// Review tool stage 2 (SAFETY-CRITICAL): the decision actions. Pins the payloads, the rules
// (checklist, self-decision, flag blocking, admin-only reopen), the write ORDER, mid-way
// failures and idempotent retries. All Sharetribe / Stripe / email calls are fakes.

jest.mock('../log', () => ({ error: jest.fn(), info: jest.fn(), warn: jest.fn() }));

const path = require('path');
const contract = require('../../src/util/reviewTool.contract.json');
const en = require('../../src/translations/en.json');
const {
  CHECKLISTS,
  DECLINE_SENTENCES,
  DECLINE_REASONS,
  DECLINE_REASONS_NEEDING_NOTE,
  FLAG_CATEGORIES,
  DECLINE_NOTE_MAX,
  FLAG_NOTE_MAX,
  validateActionRequest,
  getRequiredChecklist,
  planAction,
  appendReviewLog,
  buildApproveUpdate,
  buildDeclineUpdate,
  buildFlagUpdate,
  buildReopenUpdate,
  buildClearHoldMetadata,
  buildRejectionReasonText,
  applyReviewAction,
} = require('./reviewActions');
const { openCase } = require('./reviewCaseStore');
const { computeReviewFingerprint } = require('./reviewProfile');
const { getVerifiedRejectionReason } = require('./reviewDeclineText');
const log = require('../log');
const { isReviewHeld } = require('./reviewDecision');
const { lockedCount } = require('./userLock');
const { computeModelVerified, recordModelAgeOutcome } = require('./modelVisibility');

const REVIEWER = 'aaaaaaaa-0000-4000-8000-00000000000a';
const ADMIN = 'aaaaaaaa-0000-4000-8000-00000000000b';
const MODEL = 'cccccccc-0000-4000-8000-000000000001';
const CLIENT = 'dddddddd-0000-4000-8000-000000000002';
const NOW = new Date('2026-11-29T12:00:00.000Z');
const NOW_ISO = NOW.toISOString();
const ENV = { SHARETRIBE_INTEGRATION_CLIENT_SECRET: 'integration-secret-for-tests' };

const reviewer = { userId: REVIEWER, isAdmin: false, isReviewer: true, allowed: true };
const admin = { userId: ADMIN, isAdmin: true, isReviewer: false, allowed: true };

const userResource = (
  id,
  { publicData = {}, protectedData = {}, privateData = {}, metadata = {}, rights } = {}
) => ({
  id: { uuid: id },
  type: 'user',
  attributes: {
    state: 'active',
    banned: false,
    deleted: false,
    email: 'secret@example.com',
    ...(rights ? { permissions: { initiateTransactions: rights } } : {}),
    profile: {
      firstName: 'Mia',
      lastName: 'C',
      displayName: 'Mia C',
      publicData,
      protectedData,
      privateData,
      metadata,
    },
  },
  // As the Integration API returns it with include profileImage and no photo (checked on
  // ndstealth1-test, 30/11/2026).
  relationships: { profileImage: { data: null } },
});
const modelUser = (metadata = {}, rights = 'permission/deny') =>
  userResource(MODEL, { publicData: { userType: 'model' }, metadata, rights });
const clientUser = (metadata = {}, rights = 'permission/deny', businessType = 'limited_company') =>
  userResource(CLIENT, {
    publicData: { userType: 'client', company_name: 'Northlight Ltd' },
    protectedData: { business_type: businessType },
    privateData: { businessDetailsSubmittedAt: '2026-11-20T10:00:00Z' },
    metadata,
    rights,
  });
const modelListing = (state = 'pendingApproval') => ({
  id: { uuid: 'listing-1' },
  type: 'listing',
  attributes: {
    state,
    title: 'Mia C',
    publicData: { listingType: 'model-profile', stripeAccountId: 'acct_123' },
  },
});

// A STATEFUL fake Integration SDK: records every call in order, and applies profile and
// permission writes to the stored person, so a re-read after a write sees the write (as the real
// API does). `delay` (optional) is awaited before every call, to interleave concurrent actions.
const clone = value => JSON.parse(JSON.stringify(value));
const applyData = (target, patch) => {
  Object.keys(patch || {}).forEach(key => {
    if (patch[key] === null) {
      delete target[key];
    } else {
      target[key] = patch[key];
    }
  });
};
const makeSdk = ({
  user,
  listings = [],
  included = [],
  failPermissions = false,
  failUpdate = false,
  delay = () => Promise.resolve(),
} = {}) => {
  const calls = [];
  const state = {
    user: user ? clone(user) : null,
    listings: clone(listings),
    included: clone(included),
  };
  return {
    calls,
    state,
    users: {
      show: jest.fn(() =>
        delay().then(() => {
          calls.push('users.show');
          return state.user
            ? { data: { data: clone(state.user), included: clone(state.included) } }
            : Promise.reject({ status: 404 });
        })
      ),
      updateProfile: jest.fn(params =>
        delay().then(() => {
          calls.push(['updateProfile', params]);
          if (failUpdate) {
            return Promise.reject({ status: 500 });
          }
          const profile = state.user.attributes.profile;
          profile.metadata = profile.metadata || {};
          profile.privateData = profile.privateData || {};
          applyData(profile.metadata, params.metadata);
          applyData(profile.privateData, params.privateData);
          return {};
        })
      ),
      updatePermissions: jest.fn(params =>
        delay().then(() => {
          calls.push(['updatePermissions', params.initiateTransactions]);
          if (failPermissions) {
            return Promise.reject({ status: 500 });
          }
          state.user.attributes.permissions = {
            ...(state.user.attributes.permissions || {}),
            initiateTransactions: params.initiateTransactions,
          };
          return {};
        })
      ),
    },
    listings: {
      query: jest.fn(() =>
        delay().then(() => {
          calls.push('listings.query');
          return { data: { data: clone(state.listings) } };
        })
      ),
    },
  };
};

const makeDeps = (sdk, overrides = {}) => ({
  now: () => NOW,
  env: ENV,
  newCaseId: () => 'case-1',
  // Applies the visibility change to the fake listing, like the real reconcile.
  reconcile: jest.fn(args => {
    sdk.calls.push(['reconcile', args.verified]);
    const listing = sdk.state.listings[0];
    if (listing) {
      const from = listing.attributes.state;
      if (args.verified && (from === 'pendingApproval' || from === 'closed')) {
        listing.attributes.state = 'published';
      } else if (!args.verified && from === 'published') {
        listing.attributes.state = 'closed';
      }
    }
    return Promise.resolve({ reconciled: true });
  }),
  getStripeFlags: jest.fn(() => Promise.resolve({ charges_enabled: true, payouts_enabled: true })),
  computeVerified: jest.fn(
    ({ reviewDecision, stripeAccountData }) =>
      reviewDecision === 'approved' &&
      stripeAccountData.charges_enabled &&
      stripeAccountData.payouts_enabled
  ),
  sendAlert: jest.fn(() => {
    sdk.calls.push('alert');
    return Promise.resolve(true);
  }),
  ...overrides,
});

// The fingerprint the review page would have been loaded with, from the fake's current state
// (finding 6). Tests about the fingerprint itself pass one explicitly.
const currentPrint = sdk =>
  sdk.state.user
    ? computeReviewFingerprint({
        kind: sdk.state.listings.length ? 'model' : 'client',
        user: sdk.state.user,
        listing: sdk.state.listings[0],
      })
    : null;
const withPrint = (sdk, body) =>
  body && body.action === 'approve' && body.fingerprint === undefined
    ? { ...body, fingerprint: currentPrint(sdk) }
    : body;
const run = (sdk, access, body, overrides) =>
  applyReviewAction({
    integrationSdk: sdk,
    access,
    body: withPrint(sdk, body),
    deps: makeDeps(sdk, overrides),
  });

const approveClientBody = { userId: CLIENT, action: 'approve', checklist: CHECKLISTS.company };

const callNames = sdk =>
  sdk.calls.map(c =>
    Array.isArray(c) ? `${c[0]}:${typeof c[1] === 'object' ? 'payload' : c[1]}` : c
  );

// ================ Contract with the browser ================ //

describe('contract with the browser', () => {
  it('checklists, reasons, categories and limits match src/util/reviewTool.contract.json', () => {
    expect(CHECKLISTS).toEqual(contract.checklists);
    expect(Object.keys(DECLINE_SENTENCES.model)).toEqual(contract.declineReasons.model);
    expect(Object.keys(DECLINE_SENTENCES.client)).toEqual(contract.declineReasons.client);
    expect(DECLINE_REASONS_NEEDING_NOTE).toEqual(contract.declineReasonsNeedingNote);
    expect(FLAG_CATEGORIES).toEqual(contract.flagCategories);
    expect(DECLINE_NOTE_MAX).toBe(contract.limits.declineNote);
    expect(FLAG_NOTE_MAX).toBe(contract.limits.flagNote);
  });

  it('the stored decline sentences are word for word the ones the preview shows (en.json)', () => {
    Object.keys(DECLINE_SENTENCES).forEach(kind =>
      Object.keys(DECLINE_SENTENCES[kind]).forEach(code => {
        expect(en[`ReviewDecline.sentence.${kind}.${code}`]).toBe(DECLINE_SENTENCES[kind][code]);
      })
    );
  });

  it('every checklist item has a label', () => {
    Object.values(CHECKLISTS)
      .flat()
      .forEach(id => expect(typeof en[`ReviewPanel.check.${id}`]).toBe('string'));
    expect(path.basename(__filename)).toBe('reviewActions.test.js');
  });

  it('no decline sentence uses "Contact details or social handles" (decision 7)', () => {
    expect(JSON.stringify(DECLINE_SENTENCES)).not.toMatch(/social handles/i);
  });
});

// ================ Validation ================ //

describe('validateActionRequest', () => {
  it('accepts only the five trusted fields and ignores anything else', () => {
    const v = validateActionRequest({
      userId: MODEL.toUpperCase(),
      action: 'approve',
      checklist: ['samePerson', 'samePerson', 7],
      reviewerId: ADMIN,
      decision: 'approved',
      isAdmin: true,
    });
    expect(v).toEqual({
      ok: true,
      request: {
        userId: MODEL,
        action: 'approve',
        checklist: ['samePerson'],
        reason: null,
        note: '',
        fingerprint: null,
      },
    });
  });

  it('refuses a bad id, an unknown action, or wrongly typed fields', () => {
    [
      { userId: 'nope', action: 'approve' },
      { userId: MODEL, action: 'ban' },
      { userId: MODEL, action: 'approve', checklist: 'samePerson' },
      { userId: MODEL, action: 'decline', reason: 3 },
      { userId: MODEL, action: 'decline', note: {} },
      { userId: MODEL, action: 'approve', fingerprint: 7 },
      { userId: MODEL, action: 'approve', fingerprint: 'x'.repeat(129) },
      null,
    ].forEach(body =>
      expect(validateActionRequest(body)).toMatchObject({ ok: false, status: 400 })
    );
  });

  it('cleans the note (line endings, control characters, outer spaces)', () => {
    const v = validateActionRequest({
      userId: MODEL,
      action: 'decline',
      note: '  Photo 2\r\nis blurry\u0007  ',
    });
    expect(v.request.note).toBe('Photo 2\nis blurry');
  });

  it('strips C1 controls and invisible direction overrides from notes (finding 18)', () => {
    const v = validateActionRequest({
      userId: MODEL,
      action: 'flag',
      note: 'Says\u202E she is 21\u2066\u0085\u200F.',
    });
    expect(v.request.note).toBe('Says she is 21.');
  });
});

// ================ The rules ================ //

const plan = (action, target, extra = {}, access = reviewer) =>
  planAction({
    request: {
      userId: target?.user?.id?.uuid || MODEL,
      action,
      checklist: [],
      reason: null,
      note: '',
      fingerprint:
        action === 'approve' && target?.user
          ? computeReviewFingerprint({
              kind: target.kind,
              user: target.user,
              listing: target.listing,
            })
          : null,
      ...extra,
    },
    access,
    target,
  });
const modelTarget = metadata => ({
  user: modelUser(metadata),
  kind: 'model',
  businessType: null,
  photoState: 'none',
});
// photoState: pass null for a target without one (not read at all).
const clientTarget = (metadata, businessType, photoState = 'none') => ({
  user: clientUser(metadata, 'permission/deny', businessType),
  kind: 'client',
  businessType,
  ...(photoState === null ? {} : { photoState }),
});

describe('planAction', () => {
  it('blocks a reviewer deciding on their own account', () => {
    const own = {
      user: userResource(REVIEWER, { publicData: { userType: 'client' } }),
      kind: 'client',
    };
    ['approve', 'decline', 'flag'].forEach(action =>
      expect(plan(action, own)).toMatchObject({
        ok: false,
        status: 403,
        body: { error: 'own-account' },
      })
    );
  });

  it('reopen is admin only', () => {
    expect(plan('reopen', modelTarget({ reviewDecision: 'approved' }))).toMatchObject({
      status: 403,
      body: { error: 'admin-only' },
    });
    expect(plan('reopen', modelTarget({ reviewDecision: 'approved' }), {}, admin)).toEqual({
      ok: true,
      already: false,
    });
  });

  it('refuses people who are not reviewable (missing, banned, staff, not submitted)', () => {
    const banned = modelTarget({});
    banned.user.attributes.banned = true;
    const staff = modelTarget({ roles: ['reviewer'] });
    [null, { user: modelUser(), kind: null }, banned, staff].forEach(target =>
      expect(plan('approve', target)).toMatchObject({
        status: 409,
        body: { error: 'not-reviewable' },
      })
    );
  });

  it('approve needs every checklist item, for the right checklist', () => {
    expect(
      plan('approve', modelTarget({}), { checklist: CHECKLISTS.model.slice(1) })
    ).toMatchObject({
      status: 400,
      body: { error: 'checklist-incomplete' },
    });
    expect(plan('approve', modelTarget({}), { checklist: CHECKLISTS.model })).toEqual({
      ok: true,
      already: false,
    });
    // A sole trader cannot be approved with the company checklist, and vice versa.
    expect(
      plan('approve', clientTarget({}, 'sole_trader'), { checklist: CHECKLISTS.company })
    ).toMatchObject({
      status: 400,
    });
    expect(
      plan('approve', clientTarget({}, 'sole_trader'), { checklist: CHECKLISTS.soleTrader })
    ).toEqual({
      ok: true,
      already: false,
    });
    expect(getRequiredChecklist('client', 'limited_company')).toEqual(CHECKLISTS.company);
  });

  it('approve refuses a client photo that could not be read (PC-19 Fable 2), fail closed', () => {
    const tick = { checklist: CHECKLISTS.company };
    // No photo, or a photo the page could show: approvable.
    expect(plan('approve', clientTarget({}, 'limited_company', 'none'), tick)).toMatchObject({
      ok: true,
    });
    expect(plan('approve', clientTarget({}, 'limited_company', 'shown'), tick)).toMatchObject({
      ok: true,
    });
    // Id present but the image or its variants missing; the relationship missing from the read;
    // or no photo state at all: refused, re-sent approves included.
    ['unreadable', 'not-read', null].forEach(photoState => {
      expect(plan('approve', clientTarget({}, 'limited_company', photoState), tick)).toEqual({
        ok: false,
        status: 409,
        body: { error: 'photo-unreadable', status: 409 },
      });
      expect(
        plan('approve', clientTarget({ reviewDecision: 'approved' }, 'sole_trader', photoState), {
          checklist: CHECKLISTS.soleTrader,
        })
      ).toMatchObject({ status: 409, body: { error: 'photo-unreadable' } });
    });
    // Decline and flag stay available.
    expect(
      plan('decline', clientTarget({}, 'limited_company', 'unreadable'), { reason: 'missing-info' })
    ).toMatchObject({ ok: true });
    // Fable 5: the same for a model's avatar.
    ['unreadable', 'not-read'].forEach(photoState => {
      expect(
        plan('approve', { ...modelTarget({}), photoState }, { checklist: CHECKLISTS.model })
      ).toMatchObject({ status: 409, body: { error: 'photo-unreadable' } });
    });
    expect(
      plan('approve', { ...modelTarget({}), photoState: 'shown' }, { checklist: CHECKLISTS.model })
    ).toMatchObject({ ok: true });
  });

  it('approve re-reads the photo: id without a loadable image, or no relationship, writes nothing', async () => {
    const withPhoto = clientUser();
    withPhoto.relationships = {
      profileImage: { data: { id: { uuid: 'avatar-1' }, type: 'image' } },
    };
    const noRelationship = clientUser();
    delete noRelationship.relationships;
    const scenarios = [
      // The image is not in `included` at all.
      makeSdk({ user: withPhoto, included: [] }),
      // The image is there but without either variant the page shows.
      makeSdk({
        user: withPhoto,
        included: [
          {
            id: { uuid: 'avatar-1' },
            type: 'image',
            attributes: { variants: { default: { name: 'default', url: 'https://img/d.jpg' } } },
          },
        ],
      }),
      // The read did not return the relationship.
      makeSdk({ user: noRelationship }),
    ];
    for (const sdk of scenarios) {
      // eslint-disable-next-line no-await-in-loop
      const res = await run(sdk, reviewer, approveClientBody);
      expect(res).toEqual({ status: 409, body: { error: 'photo-unreadable', status: 409 } });
      expect(sdk.users.updateProfile).not.toHaveBeenCalled();
      expect(sdk.users.updatePermissions).not.toHaveBeenCalled();
      // The re-read asks for the same photo variants as the review page.
      expect(sdk.users.show).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.arrayContaining(['profileImage']),
          'fields.image': [
            'variants.square-small2x',
            'variants.scaled-medium',
            'variants.scaled-xlarge',
          ],
        })
      );
    }
    // With the image and a viewable variant, the same approve goes through.
    const ok = makeSdk({
      user: withPhoto,
      included: [
        {
          id: { uuid: 'avatar-1' },
          type: 'image',
          attributes: {
            variants: { 'scaled-medium': { name: 'scaled-medium', url: 'https://img/m.jpg' } },
          },
        },
      ],
    });
    expect((await run(ok, reviewer, approveClientBody)).status).toBe(200);
    // PC-19 Fable 1(b): the approved photo id is stored with the decision.
    expect(ok.state.user.attributes.profile.metadata.reviewApprovedPhotoId).toBe('avatar-1');
  });

  it('approve needs the fingerprint the page was loaded with (finding 6)', () => {
    const target = clientTarget({}, 'limited_company');
    expect(plan('approve', target, { checklist: CHECKLISTS.company, fingerprint: null })).toEqual({
      ok: false,
      status: 409,
      body: { error: 'profile-changed', status: 409 },
    });
    expect(
      plan('approve', target, { checklist: CHECKLISTS.company, fingerprint: 'v3.stale' })
    ).toMatchObject({ status: 409, body: { error: 'profile-changed' } });
    expect(plan('approve', target, { checklist: CHECKLISTS.company })).toMatchObject({ ok: true });
    // Also on a re-sent approve (switching booking rights on again).
    expect(
      plan('approve', clientTarget({ reviewDecision: 'approved' }, 'limited_company'), {
        checklist: CHECKLISTS.company,
        fingerprint: 'v3.stale',
      })
    ).toMatchObject({ status: 409, body: { error: 'profile-changed' } });
  });

  it('PC-19 Fable 8: an older-version fingerprint over identical content is refused', () => {
    [clientTarget({}, 'limited_company'), clientTarget({}, 'sole_trader'), modelTarget({})].forEach(
      target => {
        const checklist = getRequiredChecklist(target.kind, target.businessType);
        const current = computeReviewFingerprint({ kind: target.kind, user: target.user });
        expect(current).toMatch(/^v3\./);
        expect(plan('approve', target, { checklist, fingerprint: current })).toMatchObject({
          ok: true,
        });
        // Same digest, older version prefix (a page loaded before the deploy): refused.
        ['v1', 'v2'].forEach(version => {
          expect(
            plan('approve', target, {
              checklist,
              fingerprint: current.replace(/^v3\./, `${version}.`),
            })
          ).toEqual({ ok: false, status: 409, body: { error: 'profile-changed', status: 409 } });
        });
      }
    );
  });

  it('PC-19 Fable 8: the old five-item client lists are refused, for a company and a sole trader', async () => {
    // The lists before PC-19 added profilePhotoAppropriate.
    const OLD_COMPANY = [
      'companyFound',
      'companyNameMatches',
      'companyActive',
      'companyBooksModels',
      'contactRealPerson',
    ];
    const OLD_SOLE_TRADER = [
      'linkShowsBusiness',
      'tradingNameMatches',
      'addressGenuine',
      'soleTraderBooksModels',
      'contactRealPerson',
    ];
    expect(
      plan('approve', clientTarget({}, 'limited_company'), { checklist: OLD_COMPANY })
    ).toEqual({ ok: false, status: 400, body: { error: 'checklist-incomplete', status: 400 } });
    expect(
      plan('approve', clientTarget({}, 'sole_trader'), { checklist: OLD_SOLE_TRADER })
    ).toEqual({ ok: false, status: 400, body: { error: 'checklist-incomplete', status: 400 } });
    // Through the whole action too: nothing is written or granted.
    for (const [businessType, checklist] of [
      ['limited_company', OLD_COMPANY],
      ['sole_trader', OLD_SOLE_TRADER],
    ]) {
      const sdk = makeSdk({ user: clientUser({}, 'permission/deny', businessType) });
      // eslint-disable-next-line no-await-in-loop
      const res = await run(sdk, reviewer, { userId: CLIENT, action: 'approve', checklist });
      expect(res).toEqual({ status: 400, body: { error: 'checklist-incomplete', status: 400 } });
      expect(sdk.users.updateProfile).not.toHaveBeenCalled();
      expect(sdk.users.updatePermissions).not.toHaveBeenCalled();
    }
  });

  it('a model who swaps a photo after the page loaded cannot be approved; nothing is written', async () => {
    const listing = {
      ...modelListing(),
      relationships: { images: { data: [{ id: { uuid: 'img-1' } }] } },
    };
    const sdk = makeSdk({ user: modelUser(), listings: [listing] });
    const seen = currentPrint(sdk);
    sdk.state.listings[0].relationships.images.data = [{ id: { uuid: 'img-2' } }];
    const res = await run(sdk, reviewer, {
      userId: MODEL,
      action: 'approve',
      checklist: CHECKLISTS.model,
      fingerprint: seen,
    });
    expect(res).toEqual({ status: 409, body: { error: 'profile-changed', status: 409 } });
    expect(sdk.users.updateProfile).not.toHaveBeenCalled();
  });

  it('approve refuses anyone whose ID check showed they are under 18, retries included (finding 4)', () => {
    const failed = { age_check_failed: true };
    expect(
      plan('approve', clientTarget(failed, 'limited_company'), { checklist: CHECKLISTS.company })
    ).toEqual({ ok: false, status: 409, body: { error: 'age-check-failed', status: 409 } });
    // A re-sent approve on someone already approved never re-grants either.
    expect(
      plan('approve', clientTarget({ ...failed, reviewDecision: 'approved' }), {
        checklist: CHECKLISTS.company,
      })
    ).toMatchObject({ status: 409, body: { error: 'age-check-failed' } });
    // The metadata flag counts for models too (the RT-FB-03 hook adds the Stripe DOB check).
    expect(plan('approve', modelTarget(failed), { checklist: CHECKLISTS.model })).toMatchObject({
      status: 409,
      body: { error: 'age-check-failed' },
    });
    // RT-FB-03: the model's Stripe-verified DOB read at approve time (target.modelAgeStatus).
    expect(
      plan(
        'approve',
        { ...modelTarget({}), modelAgeStatus: 'under-18' },
        {
          checklist: CHECKLISTS.model,
        }
      )
    ).toMatchObject({ status: 409, body: { error: 'age-check-failed' } });
    // Fable finding 2: a self-declared under-18 DOB also refuses (without a sticky flag).
    expect(
      plan(
        'approve',
        { ...modelTarget({}), modelAgeStatus: 'under-18-unverified' },
        {
          checklist: CHECKLISTS.model,
        }
      )
    ).toMatchObject({ status: 409, body: { error: 'age-check-failed' } });
    // An unreadable age is not refused here (approve is Gate A); going live fails closed instead.
    ['adult', 'dob-unavailable', 'kyc-unverified', 'stripe-error', null].forEach(status => {
      expect(
        plan(
          'approve',
          { ...modelTarget({}), modelAgeStatus: status },
          {
            checklist: CHECKLISTS.model,
          }
        )
      ).toMatchObject({ ok: true });
    });
    // Only exactly true: anything else is not a failed check.
    [false, 'true', null].forEach(value => {
      expect(
        plan('approve', clientTarget({ age_check_failed: value }, 'limited_company'), {
          checklist: CHECKLISTS.company,
        })
      ).toMatchObject({ ok: true });
    });
    // Decline and flag stay available.
    expect(plan('decline', clientTarget(failed), { reason: 'missing-info' })).toMatchObject({
      ok: true,
    });
    expect(plan('flag', clientTarget(failed), { reason: 'under-18', note: 'ID.' })).toMatchObject({
      ok: true,
    });
  });

  it('a client whose 18+ check failed: approve writes nothing and grants nothing', async () => {
    const sdk = makeSdk({ user: clientUser({ age_check_failed: true }) });
    const res = await run(sdk, reviewer, {
      userId: CLIENT,
      action: 'approve',
      checklist: CHECKLISTS.company,
    });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('age-check-failed');
    expect(sdk.users.updateProfile).not.toHaveBeenCalled();
    expect(sdk.users.updatePermissions).not.toHaveBeenCalled();
  });

  it('an open flag blocks approve, decline and reopen, for admins too', () => {
    const held = modelTarget({ reviewHold: true, reviewCase: 'x' });
    ['approve', 'decline'].forEach(action => {
      expect(
        plan(action, held, { checklist: CHECKLISTS.model, reason: 'missing-info' })
      ).toMatchObject({
        status: 409,
        body: { error: 'flag-open' },
      });
      expect(
        plan(action, held, { checklist: CHECKLISTS.model, reason: 'missing-info' }, admin)
      ).toMatchObject({ status: 409, body: { error: 'flag-open' } });
    });
    expect(plan('reopen', held, {}, admin)).toMatchObject({
      status: 409,
      body: { error: 'flag-open' },
    });
    // Even if someone set a decision in Console while the hold is open.
    const heldApproved = modelTarget({ reviewHold: true, reviewDecision: 'approved' });
    expect(plan('approve', heldApproved, { checklist: CHECKLISTS.model })).toMatchObject({
      status: 409,
    });
  });

  it('first decision wins; the same decision again is an idempotent retry', () => {
    expect(
      plan('approve', modelTarget({ reviewDecision: 'declined' }), { checklist: CHECKLISTS.model })
    ).toMatchObject({
      status: 409,
      body: { error: 'already-decided' },
    });
    expect(
      plan('decline', modelTarget({ reviewDecision: 'approved' }), { reason: 'missing-info' })
    ).toMatchObject({
      status: 409,
      body: { error: 'already-decided' },
    });
    expect(
      plan('approve', modelTarget({ reviewDecision: 'approved' }), { checklist: CHECKLISTS.model })
    ).toEqual({
      ok: true,
      already: true,
    });
    expect(plan('decline', modelTarget({ reviewDecision: 'declined' }))).toEqual({
      ok: true,
      already: true,
    });
    expect(plan('flag', modelTarget({ reviewHold: true }))).toEqual({ ok: true, already: true });
    expect(plan('reopen', modelTarget({}), {}, admin)).toEqual({ ok: true, already: true });
  });

  it('decline needs a reason for this kind of person; "not suitable" needs a note; notes are capped', () => {
    expect(plan('decline', modelTarget({}), { reason: 'company-not-found' })).toMatchObject({
      body: { error: 'invalid-reason' },
    });
    expect(plan('decline', modelTarget({}), { reason: 'not-suitable' })).toMatchObject({
      body: { error: 'note-required' },
    });
    expect(
      plan('decline', modelTarget({}), { reason: 'missing-info', note: 'x'.repeat(301) })
    ).toMatchObject({
      body: { error: 'note-too-long' },
    });
    expect(plan('decline', modelTarget({}), { reason: 'photo-quality', note: 'Photo 2.' })).toEqual(
      {
        ok: true,
        already: false,
        rejectionReason: `${DECLINE_SENTENCES.model['photo-quality']} Photo 2.`,
      }
    );
  });

  it('reason codes must be in the contract list; inherited object keys never pass (finding 13)', () => {
    expect(DECLINE_REASONS).toEqual(contract.declineReasons);
    ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf'].forEach(reason => {
      expect(plan('decline', modelTarget({}), { reason, note: 'x' })).toMatchObject({
        status: 400,
        body: { error: 'invalid-reason' },
      });
      expect(plan('decline', clientTarget({}), { reason, note: 'x' })).toMatchObject({
        body: { error: 'invalid-reason' },
      });
      expect(plan('flag', modelTarget({}), { reason, note: 'x' })).toMatchObject({
        body: { error: 'invalid-reason' },
      });
      expect(buildRejectionReasonText('model', reason, 'x')).toBeNull();
    });
    // A client reason is not valid for a model, and vice versa.
    expect(plan('decline', modelTarget({}), { reason: 'company-not-found' })).toMatchObject({
      body: { error: 'invalid-reason' },
    });
  });

  it('flag: never on a declined person; needs a category and a note; works on approved people', () => {
    expect(
      plan('flag', modelTarget({ reviewDecision: 'declined' }), { reason: 'other', note: 'x' })
    ).toMatchObject({
      status: 409,
      body: { error: 'declined' },
    });
    expect(plan('flag', modelTarget({}), { reason: 'nope', note: 'x' })).toMatchObject({
      body: { error: 'invalid-reason' },
    });
    expect(plan('flag', modelTarget({}), { reason: 'coercion' })).toMatchObject({
      body: { error: 'note-required' },
    });
    expect(
      plan('flag', modelTarget({}), { reason: 'coercion', note: 'x'.repeat(501) })
    ).toMatchObject({
      body: { error: 'note-too-long' },
    });
    expect(
      plan('flag', modelTarget({ reviewDecision: 'approved' }), { reason: 'under-18', note: 'x' })
    ).toEqual({
      ok: true,
      already: false,
    });
    expect(
      planAction({
        request: { userId: MODEL, action: 'flag', checklist: [], reason: 'other', note: 'x' },
        access: reviewer,
        target: modelTarget({}),
        caseStoreReady: false,
      })
    ).toMatchObject({ status: 503 });
  });
});

// ================ Payloads ================ //

describe('payloads', () => {
  const user = modelUser({
    reviewLog: [{ action: 'declined', at: '2026-11-01T00:00:00Z', by: ADMIN }],
  });

  it('approve: decision + audit, note cleared; nothing else', () => {
    expect(buildApproveUpdate({ user, reviewerId: REVIEWER, nowIso: NOW_ISO })).toEqual({
      id: MODEL,
      metadata: {
        reviewDecision: 'approved',
        rejectionReasonMac: null,
        reviewApprovedPhotoId: null,
        reviewedAt: NOW_ISO,
        reviewedBy: REVIEWER,
        reviewLog: [
          { action: 'declined', at: '2026-11-01T00:00:00Z', by: ADMIN },
          { action: 'approved', at: NOW_ISO, by: REVIEWER },
        ],
      },
      privateData: { rejectionReason: null },
    });
  });

  it('approve stores the approved profile photo id, image id only (PC-19 Fable 1b)', () => {
    const withPhoto = clientUser();
    withPhoto.relationships = {
      profileImage: { data: { id: { uuid: 'avatar-1' }, type: 'image' } },
    };
    const update = buildApproveUpdate({ user: withPhoto, reviewerId: REVIEWER, nowIso: NOW_ISO });
    expect(update.metadata.reviewApprovedPhotoId).toBe('avatar-1');
    expect(JSON.stringify(update)).not.toMatch(/https?:|variants/);
  });

  it('decline: the note goes to privateData only, never to metadata', () => {
    const update = buildDeclineUpdate({
      user,
      reviewerId: REVIEWER,
      nowIso: NOW_ISO,
      rejectionReason: 'Secret note text',
      rejectionReasonMac: { text: 'rtm1.i.aaa', sentence: 'rtm1.i.bbb' },
    });
    expect(update.metadata.reviewDecision).toBe('declined');
    expect(update.privateData).toEqual({ rejectionReason: 'Secret note text' });
    // Only the HMACs go to metadata (finding 10), never the words.
    expect(update.metadata.rejectionReasonMac).toEqual({
      text: 'rtm1.i.aaa',
      sentence: 'rtm1.i.bbb',
    });
    expect(JSON.stringify(update.metadata)).not.toMatch(/Secret note/);
  });

  it('flag: only the neutral hold, the sealed record and a cleared decision; no reviewer, time or log', () => {
    expect(buildFlagUpdate({ user, sealedCase: 'rtc1.i.a.b.c' })).toEqual({
      id: MODEL,
      metadata: { reviewHold: true, reviewCase: 'rtc1.i.a.b.c', reviewDecision: null },
    });
  });

  it('reopen: no decision, re-queued now, emailed stamp cleared, audit added', () => {
    const update = buildReopenUpdate({ user, reviewerId: ADMIN, nowIso: NOW_ISO });
    expect(update.metadata).toMatchObject({
      reviewDecision: null,
      reviewDecisionEmailed: null,
      reviewQueuedAt: NOW_ISO,
      rejectionReasonMac: null,
      reviewedAt: NOW_ISO,
      reviewedBy: ADMIN,
    });
    expect(update.metadata.reviewLog.slice(-1)).toEqual([
      { action: 'reopened', at: NOW_ISO, by: ADMIN },
    ]);
    expect(update.privateData).toBeUndefined();
  });

  it('the history keeps the last 20 valid entries and drops junk', () => {
    const many = Array.from({ length: 25 }, (_, i) => ({
      action: 'approved',
      at: `2026-10-${10 + (i % 10)}`,
      by: 'x',
    }));
    const log = appendReviewLog([...many, { action: 'hacked' }, 'junk', null], {
      action: 'declined',
      at: NOW_ISO,
      by: REVIEWER,
    });
    expect(log).toHaveLength(20);
    expect(log[19]).toEqual({ action: 'declined', at: NOW_ISO, by: REVIEWER });
  });

  it('rejection text = approved sentence, then the note', () => {
    expect(buildRejectionReasonText('client', 'missing-info')).toBe(
      DECLINE_SENTENCES.client['missing-info']
    );
    expect(buildRejectionReasonText('client', 'made-up', 'x')).toBeNull();
  });
});

// ================ Write order, failures, retries ================ //

describe('applyReviewAction', () => {
  it('own account and non-admin reopen are refused before anything is read', async () => {
    const sdk = makeSdk({ user: modelUser() });
    expect((await run(sdk, reviewer, { userId: REVIEWER, action: 'approve' })).status).toBe(403);
    expect((await run(sdk, reviewer, { userId: MODEL, action: 'reopen' })).status).toBe(403);
    expect(sdk.calls).toEqual([]);
  });

  it('approve client: decision FIRST, then grant booking rights', async () => {
    const sdk = makeSdk({ user: clientUser() });
    const res = await run(sdk, reviewer, {
      userId: CLIENT,
      action: 'approve',
      checklist: CHECKLISTS.company,
    });
    expect(res).toEqual({
      status: 200,
      body: { ok: true, action: 'approve', complete: true, pending: [], already: false },
    });
    // Re-read after the write; grant only from that fresh read; re-read again to confirm.
    expect(callNames(sdk)).toEqual([
      'users.show',
      'listings.query',
      'updateProfile:payload',
      'users.show',
      'listings.query',
      'updatePermissions:permission/allow',
      'users.show',
      'listings.query',
    ]);
  });

  it('a successful action is logged at info, never as an error (finding 16)', async () => {
    log.info.mockClear();
    log.error.mockClear();
    const sdk = makeSdk({ user: clientUser() });
    await run(sdk, reviewer, { userId: CLIENT, action: 'approve', checklist: CHECKLISTS.company });
    expect(log.info).toHaveBeenCalledWith(
      'Review action applied',
      'review-action-applied',
      expect.objectContaining({ action: 'approve', userId: CLIENT, complete: true })
    );
    expect(log.error).not.toHaveBeenCalled();
  });

  it('approve client, grant fails: approved but cannot book; retry grants without re-writing', async () => {
    const sdk = makeSdk({ user: clientUser(), failPermissions: true });
    const first = await run(sdk, reviewer, {
      userId: CLIENT,
      action: 'approve',
      checklist: CHECKLISTS.company,
    });
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ complete: false, pending: ['transaction-rights'] });

    // The retry: the person now reads as approved (decision written), rights still denied.
    // Finding 14: it needs the whole checklist ticked afresh; without it nothing is granted.
    const retrySdk = makeSdk({ user: clientUser({ reviewDecision: 'approved' }) });
    const bare = await run(retrySdk, reviewer, { userId: CLIENT, action: 'approve' });
    expect(bare).toMatchObject({ status: 400, body: { error: 'checklist-incomplete' } });
    const partial = await run(retrySdk, reviewer, {
      userId: CLIENT,
      action: 'approve',
      checklist: CHECKLISTS.company.slice(0, 4),
    });
    expect(partial.status).toBe(400);
    expect(retrySdk.users.updatePermissions).not.toHaveBeenCalled();
    retrySdk.calls.length = 0;
    const retry = await run(retrySdk, reviewer, {
      userId: CLIENT,
      action: 'approve',
      checklist: CHECKLISTS.company,
    });
    expect(retry.body).toMatchObject({ complete: true, already: true });
    expect(callNames(retrySdk)).toEqual([
      'users.show',
      'listings.query',
      'users.show',
      'listings.query',
      'updatePermissions:permission/allow',
      'users.show',
      'listings.query',
    ]);
  });

  it('approve with an incomplete checklist writes nothing', async () => {
    const sdk = makeSdk({ user: clientUser() });
    const res = await run(sdk, reviewer, {
      userId: CLIENT,
      action: 'approve',
      checklist: ['companyFound'],
    });
    expect(res.status).toBe(400);
    expect(sdk.users.updateProfile).not.toHaveBeenCalled();
    expect(sdk.users.updatePermissions).not.toHaveBeenCalled();
  });

  it('approve model: never touches permissions; goes live only when Stripe is complete', async () => {
    const sdk = makeSdk({ user: modelUser(), listings: [modelListing()] });
    const res = await run(sdk, reviewer, {
      userId: MODEL,
      action: 'approve',
      checklist: CHECKLISTS.model,
    });
    expect(res.body).toMatchObject({ complete: true, live: true });
    expect(callNames(sdk)).toEqual([
      'users.show',
      'listings.query',
      'updateProfile:payload',
      'users.show',
      'listings.query',
      'reconcile:true',
      'users.show',
      'listings.query',
    ]);

    const unknownSdk = makeSdk({ user: modelUser(), listings: [modelListing()] });
    const unknown = await run(
      unknownSdk,
      reviewer,
      { userId: MODEL, action: 'approve', checklist: CHECKLISTS.model },
      { getStripeFlags: () => Promise.resolve(null) }
    );
    expect(unknown.body).toMatchObject({ complete: true, live: false });
    expect(callNames(unknownSdk)).not.toContain('reconcile:true');
  });

  describe('RT-FB-03 Fable 1: the Stripe account id comes only from the user', () => {
    const ownedBy = accountId => ({
      user: {
        ...modelUser(),
        relationships: { stripeAccount: { data: { id: { uuid: 'sa-1' } } } },
      },
      included: [
        { type: 'stripeAccount', id: { uuid: 'sa-1' }, attributes: { stripeAccountId: accountId } },
      ],
    });

    it('a spoofed listing stamp is ignored: no own account means no Stripe read by that id', async () => {
      // modelListing() is stamped with acct_123 (someone else's), the user has no account.
      const sdk = makeSdk({ user: modelUser(), listings: [modelListing()] });
      const getStripeFlags = jest.fn(() =>
        Promise.resolve({ charges_enabled: true, payouts_enabled: true, ageStatus: 'adult' })
      );
      await run(
        sdk,
        reviewer,
        { userId: MODEL, action: 'approve', checklist: CHECKLISTS.model },
        { getStripeFlags }
      );
      expect(getStripeFlags.mock.calls.map(c => c[0])).not.toContain('acct_123');
      expect(getStripeFlags.mock.calls.every(c => c[0] === null)).toBe(true);
    });

    it("uses the user's own account id, not the stamp, when both exist", async () => {
      const sdk = makeSdk({ ...ownedBy('acct_own'), listings: [modelListing()] });
      const getStripeFlags = jest.fn(() => Promise.resolve(null));
      await run(
        sdk,
        reviewer,
        { userId: MODEL, action: 'approve', checklist: CHECKLISTS.model },
        { getStripeFlags }
      );
      expect(getStripeFlags.mock.calls.length).toBeGreaterThan(0);
      expect(getStripeFlags.mock.calls.every(c => c[0] === 'acct_own')).toBe(true);
    });
  });

  describe('RT-FB-03: the model 18+ check (Stripe-verified DOB) at approve', () => {
    const flagsWith = ageStatus => () =>
      Promise.resolve({ charges_enabled: true, payouts_enabled: true, ageStatus });
    const approveModel = (sdk, overrides) =>
      run(
        sdk,
        reviewer,
        { userId: MODEL, action: 'approve', checklist: CHECKLISTS.model },
        { computeVerified: computeModelVerified, ...overrides }
      );
    const metadataOf = sdk => sdk.state.user.attributes.profile.metadata;

    it('under 18: refused, no decision written, the sticky flag is, safety@ alerted once', async () => {
      const sdk = makeSdk({ user: modelUser(), listings: [modelListing()] });
      const alert = jest.fn(() => Promise.resolve(true));
      const res = await approveModel(sdk, {
        getStripeFlags: flagsWith('under-18'),
        recordAge: args => recordModelAgeOutcome({ ...args, alert, now: NOW }),
      });
      expect(res).toEqual({ status: 409, body: { error: 'age-check-failed', status: 409 } });
      expect(metadataOf(sdk)).toEqual({
        age_check_failed: true,
        age_verified_18plus: false,
        age_checked_at: NOW_ISO,
        age_alert_sent_at: NOW_ISO,
      });
      expect(metadataOf(sdk).reviewDecision).toBeUndefined();
      expect(alert).toHaveBeenCalledTimes(1);
      expect(callNames(sdk)).not.toContain('reconcile:true');
      expect(sdk.users.updatePermissions).not.toHaveBeenCalled();
    });

    it('once flagged, a re-sent approve is refused even when Stripe cannot be read', async () => {
      const sdk = makeSdk({
        user: modelUser({ age_check_failed: true }),
        listings: [modelListing()],
      });
      const res = await approveModel(sdk, { getStripeFlags: () => Promise.resolve(null) });
      expect(res.body.error).toBe('age-check-failed');
      expect(sdk.users.updateProfile).not.toHaveBeenCalled();
    });

    // Fable finding 5: the 409 path also hides a profile that is already published.
    it('an age refusal hides an already-published profile', async () => {
      const sdk = makeSdk({
        user: modelUser({ age_check_failed: true, reviewDecision: 'approved' }),
        listings: [modelListing('published')],
      });
      const res = await approveModel(sdk, { getStripeFlags: () => Promise.resolve(null) });
      expect(res.status).toBe(409);
      expect(callNames(sdk)).toContain('reconcile:false');
      expect(sdk.state.listings[0].attributes.state).toBe('closed');
    });

    it('adult (e.g. 18 today): approved, 18+ flag recorded BEFORE the profile goes live', async () => {
      const sdk = makeSdk({ user: modelUser(), listings: [modelListing()] });
      const res = await approveModel(sdk, { getStripeFlags: flagsWith('adult') });
      expect(res.body).toMatchObject({ complete: true, live: true });
      expect(metadataOf(sdk)).toMatchObject({
        reviewDecision: 'approved',
        age_verified_18plus: true,
      });
      const ageWrite = sdk.calls.findIndex(
        c => Array.isArray(c) && c[0] === 'updateProfile' && c[1].metadata.age_verified_18plus
      );
      const goLive = sdk.calls.findIndex(c => Array.isArray(c) && c[0] === 'reconcile' && c[1]);
      expect(ageWrite).toBeGreaterThan(-1);
      expect(ageWrite).toBeLessThan(goLive);
      // Never the DOB: only booleans, a timestamp and the decision fields.
      expect(JSON.stringify(sdk.users.updateProfile.mock.calls)).not.toMatch(/dob|birth/i);
    });

    it('N2: adult but the 18+ flag write fails: approved (Gate A) but NOT live', async () => {
      const sdk = makeSdk({ user: modelUser(), listings: [modelListing()] });
      const recordAge = jest.fn(() => Promise.resolve({ written: false, alerted: false }));
      const res = await approveModel(sdk, { getStripeFlags: flagsWith('adult'), recordAge });
      expect(recordAge).toHaveBeenCalled();
      expect(res.body).toMatchObject({ complete: true, live: false });
      expect(metadataOf(sdk).reviewDecision).toBe('approved');
      expect(callNames(sdk)).not.toContain('reconcile:true');
    });

    it('missing DOB / unverified KYC: approved (Gate A) but NOT live (fail closed)', async () => {
      for (const ageStatus of ['dob-unavailable', 'kyc-unverified']) {
        const sdk = makeSdk({ user: modelUser(), listings: [modelListing()] });
        const res = await approveModel(sdk, { getStripeFlags: flagsWith(ageStatus) });
        expect(res.body).toMatchObject({ complete: true, live: false });
        expect(metadataOf(sdk).reviewDecision).toBe('approved');
        expect(metadataOf(sdk).age_verified_18plus).toBeUndefined();
        expect(callNames(sdk)).not.toContain('reconcile:true');
      }
    });

    it('Stripe error: approved (Gate A) but NOT live (fail closed)', async () => {
      const sdk = makeSdk({ user: modelUser(), listings: [modelListing()] });
      const res = await approveModel(sdk, {
        getStripeFlags: () => Promise.reject(new Error('stripe down')),
      });
      expect(res.body).toMatchObject({ complete: true, live: false });
      expect(callNames(sdk)).not.toContain('reconcile:true');
    });
  });

  it('approve: a failed decision write is 502 and nothing else happens', async () => {
    const sdk = makeSdk({ user: clientUser(), failUpdate: true });
    const res = await run(sdk, reviewer, {
      userId: CLIENT,
      action: 'approve',
      checklist: CHECKLISTS.company,
    });
    expect(res.status).toBe(502);
    expect(res.body).toMatchObject({ error: 'write-failed', written: false });
    expect(sdk.users.updatePermissions).not.toHaveBeenCalled();
  });

  it('decline: revoke FIRST (when not already denied), then the decision, then hide the model', async () => {
    const sdk = makeSdk({
      user: modelUser({}, 'permission/allow'),
      listings: [modelListing('published')],
    });
    const res = await run(sdk, reviewer, {
      userId: MODEL,
      action: 'decline',
      reason: 'missing-info',
      note: 'Add a height.',
    });
    expect(res.body).toMatchObject({ complete: true, already: false });
    expect(callNames(sdk)).toEqual([
      'users.show',
      'listings.query',
      'updatePermissions:permission/deny',
      'updateProfile:payload',
      'users.show',
      'listings.query',
      'reconcile:false',
    ]);
    const written = sdk.calls.find(c => c[0] === 'updateProfile')[1];
    expect(written.privateData.rejectionReason).toBe(
      `${DECLINE_SENTENCES.model['missing-info']} Add a height.`
    );
    // Finding 10: the text the person is told is signed at decline time.
    expect(getVerifiedRejectionReason(sdk.state.user, ENV)).toEqual({
      text: `${DECLINE_SENTENCES.model['missing-info']} Add a height.`,
      source: 'verified',
    });
  });

  it('decline without a usable key is refused (503): nothing revoked or written (finding 10)', async () => {
    const sdk = makeSdk({ user: clientUser({}, 'permission/allow') });
    const res = await run(
      sdk,
      reviewer,
      { userId: CLIENT, action: 'decline', reason: 'missing-info' },
      { env: { REVIEW_CASE_KEY: 'short' } }
    );
    expect(res).toMatchObject({ status: 503, body: { error: 'not-configured' } });
    expect(sdk.users.updatePermissions).not.toHaveBeenCalled();
    expect(sdk.users.updateProfile).not.toHaveBeenCalled();
  });

  it('decline: rights already denied are not re-written (no needless permission email)', async () => {
    const sdk = makeSdk({ user: clientUser({}, 'permission/deny') });
    await run(sdk, reviewer, { userId: CLIENT, action: 'decline', reason: 'missing-info' });
    expect(sdk.users.updatePermissions).not.toHaveBeenCalled();
    expect(sdk.users.updateProfile).toHaveBeenCalledTimes(1);
  });

  it('decline: if revoking fails, nothing is decided (fail closed, retryable)', async () => {
    const sdk = makeSdk({ user: clientUser({}, 'permission/allow'), failPermissions: true });
    const res = await run(sdk, reviewer, {
      userId: CLIENT,
      action: 'decline',
      reason: 'missing-info',
    });
    expect(res).toEqual({
      status: 502,
      body: { error: 'step-failed', status: 502, step: 'transaction-rights', written: false },
    });
    expect(sdk.users.updateProfile).not.toHaveBeenCalled();
  });

  it('decline: if hiding fails after the write, it reports pending and the retry re-hides', async () => {
    const sdk = makeSdk({ user: modelUser(), listings: [modelListing('published')] });
    const res = await run(
      sdk,
      reviewer,
      { userId: MODEL, action: 'decline', reason: 'missing-info' },
      { reconcile: () => Promise.resolve({ why: 'error' }) }
    );
    expect(res.body).toMatchObject({ complete: false, pending: ['profile-visibility'] });

    const retrySdk = makeSdk({
      user: modelUser({ reviewDecision: 'declined' }),
      listings: [modelListing('published')],
    });
    const retry = await run(retrySdk, reviewer, { userId: MODEL, action: 'decline' });
    expect(retry.body).toMatchObject({ complete: true, already: true });
    expect(callNames(retrySdk)).toEqual([
      'users.show',
      'listings.query',
      'users.show',
      'listings.query',
      'reconcile:false',
    ]);
  });

  it('flag: revoke, sealed hold, hide, alert safety@; nothing readable in public data', async () => {
    const sdk = makeSdk({
      user: modelUser({ reviewDecision: 'approved' }, 'permission/allow'),
      listings: [modelListing('published')],
    });
    const deps = makeDeps(sdk);
    const res = await applyReviewAction({
      integrationSdk: sdk,
      access: reviewer,
      body: { userId: MODEL, action: 'flag', reason: 'under-18', note: 'Looks about 15.' },
      deps,
    });
    expect(res.body).toMatchObject({ complete: true, alertSent: true, already: false });
    expect(callNames(sdk)).toEqual([
      'users.show',
      'listings.query',
      'updatePermissions:permission/deny',
      'updateProfile:payload',
      'users.show',
      'listings.query',
      'reconcile:false',
      'alert',
      'updateProfile:payload', // finding 9: alertSentAt recorded in the sealed case
    ]);
    const stamp = sdk.calls.filter(c => c[0] === 'updateProfile')[1][1];
    expect(Object.keys(stamp.metadata)).toEqual(['reviewCase']);
    expect(openCase(stamp.metadata.reviewCase, MODEL, ENV)).toMatchObject({
      caseId: 'case-1',
      alertSentAt: NOW_ISO,
    });
    const written = sdk.calls.find(c => c[0] === 'updateProfile')[1];
    expect(Object.keys(written.metadata).sort()).toEqual([
      'reviewCase',
      'reviewDecision',
      'reviewHold',
    ]);
    expect(written.privateData).toBeUndefined();
    expect(JSON.stringify(written)).not.toMatch(/under-18|Looks about|aaaaaaaa/);
    expect(openCase(written.metadata.reviewCase, MODEL, ENV)).toMatchObject({
      caseId: 'case-1',
      category: 'under-18',
      note: 'Looks about 15.',
      flaggedBy: REVIEWER,
      decisionBefore: 'approved',
      status: 'open',
    });
    expect(deps.sendAlert).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'review-flag',
        userId: MODEL,
        category: 'under-18',
        caseId: 'case-1',
      })
    );
  });

  it('flag: the open bookings and enquiries go into the safety alert (finding 3)', async () => {
    const sdk = makeSdk({ user: clientUser() });
    const openTransactions = {
      ok: true,
      truncated: false,
      items: [{ state: 'accepted', firstDay: '03/12/2026', lastDay: '03/12/2026' }],
    };
    const listOpenTx = jest.fn(() => Promise.resolve(openTransactions));
    const deps = makeDeps(sdk, { listOpenTx });
    await applyReviewAction({
      integrationSdk: sdk,
      access: reviewer,
      body: { userId: CLIENT, action: 'flag', reason: 'other', note: 'Odd.' },
      deps,
    });
    expect(listOpenTx).toHaveBeenCalledWith({ integrationSdk: sdk, userId: CLIENT });
    expect(deps.sendAlert).toHaveBeenCalledWith(expect.objectContaining({ openTransactions }));
  });

  it('flag with a REVIEW_CASE_KEY under 32 characters is refused (503) and writes nothing (finding 8)', async () => {
    const sdk = makeSdk({ user: modelUser(), listings: [modelListing()] });
    const res = await run(
      sdk,
      reviewer,
      { userId: MODEL, action: 'flag', reason: 'other', note: 'Concern.' },
      { env: { ...ENV, REVIEW_CASE_KEY: 'too-short-key' } }
    );
    expect(res).toMatchObject({ status: 503, body: { error: 'not-configured' } });
    expect(sdk.users.updateProfile).not.toHaveBeenCalled();
    expect(sdk.users.updatePermissions).not.toHaveBeenCalled();
  });

  it('flag: an alert failure is reported (the flag itself stands); no alertSentAt is recorded', async () => {
    const sdk = makeSdk({ user: clientUser() });
    const res = await run(
      sdk,
      reviewer,
      { userId: CLIENT, action: 'flag', reason: 'other', note: 'Odd.' },
      { sendAlert: () => Promise.resolve(false) }
    );
    expect(res.body).toMatchObject({ ok: true, alertSent: false });
    expect(sdk.users.updateProfile).toHaveBeenCalledTimes(1);
    const stored = sdk.state.user.attributes.profile.metadata.reviewCase;
    expect(openCase(stored, CLIENT, ENV).alertSentAt).toBeNull();
  });

  it('flag: if recording alertSentAt fails, the flag still stands (the cron re-sends)', async () => {
    const sdk = makeSdk({ user: clientUser() });
    const original = sdk.users.updateProfile.getMockImplementation();
    let writes = 0;
    sdk.users.updateProfile.mockImplementation(params => {
      writes += 1;
      return writes === 2 ? Promise.reject({ status: 500 }) : original(params);
    });
    const res = await run(sdk, reviewer, {
      userId: CLIENT,
      action: 'flag',
      reason: 'other',
      note: 'Odd.',
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ alertSent: true });
    expect(isReviewHeld(sdk.state.user)).toBe(true);
  });

  it('flag re-sent on an open flag: no second write and no second alert', async () => {
    const sdk = makeSdk({ user: clientUser({ reviewHold: true }) });
    const deps = makeDeps(sdk);
    const res = await applyReviewAction({
      integrationSdk: sdk,
      access: reviewer,
      body: { userId: CLIENT, action: 'flag', reason: 'other', note: 'Again.' },
      deps,
    });
    expect(res.body).toMatchObject({ already: true });
    expect(sdk.users.updateProfile).not.toHaveBeenCalled();
    expect(deps.sendAlert).not.toHaveBeenCalled();
  });

  it('reopen (admin): revoke, clear the decision, hide; no email is sent by it', async () => {
    const sdk = makeSdk({ user: clientUser({ reviewDecision: 'approved' }, 'permission/allow') });
    const deps = makeDeps(sdk);
    const res = await applyReviewAction({
      integrationSdk: sdk,
      access: admin,
      body: { userId: CLIENT, action: 'reopen' },
      deps,
    });
    expect(res.body).toMatchObject({ complete: true, already: false });
    expect(callNames(sdk)).toEqual([
      'users.show',
      'listings.query',
      'updatePermissions:permission/deny',
      'updateProfile:payload',
      'users.show',
      'listings.query',
    ]);
    expect(deps.sendAlert).not.toHaveBeenCalled();
  });

  it('an unknown person is 409 and nothing is written', async () => {
    const sdk = makeSdk({ user: null });
    const res = await run(sdk, reviewer, {
      userId: MODEL,
      action: 'decline',
      reason: 'missing-info',
    });
    expect(res.status).toBe(409);
    expect(sdk.users.updateProfile).not.toHaveBeenCalled();
  });

  it('a rate limit while reading is "busy" (503) and nothing is written', async () => {
    const sdk = makeSdk({ user: modelUser() });
    sdk.users.show.mockImplementation(() => Promise.reject({ status: 429 }));
    const res = await run(sdk, reviewer, {
      userId: MODEL,
      action: 'decline',
      reason: 'missing-info',
    });
    expect(res).toEqual({ status: 503, body: { error: 'busy', status: 503 } });
    expect(sdk.users.updateProfile).not.toHaveBeenCalled();
  });
});

// ================ Concurrency (Fable review 29/11/2026, finding 1) ================ //

// Deterministic pseudo-random numbers, so a failing interleaving can be replayed by its seed.
const mulberry32 = seed => () => {
  let t = (seed += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const hops = n =>
  n <= 0
    ? Promise.resolve()
    : new Promise(resolve => setImmediate(resolve)).then(() => hops(n - 1));
const randomDelay = rand => () => hops(Math.floor(rand() * 4));

const rightsOf = sdk => sdk.state.user.attributes.permissions?.initiateTransactions;
const listingStateOf = sdk => sdk.state.listings[0]?.attributes?.state;
const NO_LOCK = (key, fn) => fn();

const approveClient = { userId: CLIENT, action: 'approve', checklist: CHECKLISTS.company };
const approveModel = { userId: MODEL, action: 'approve', checklist: CHECKLISTS.model };
const flagBody = userId => ({ userId, action: 'flag', reason: 'under-18', note: 'Looks young.' });

// Run an approve (reviewer) and a flag (admin) at the same moment, in a random start order.
const raceApproveAndFlag = async ({ sdk, approveBody, flagUserId, rand, lock }) => {
  const extra = lock ? { lock } : {};
  const approve = () => run(sdk, reviewer, approveBody, extra);
  const flag = () => run(sdk, admin, flagBody(flagUserId), extra);
  const [first, second] = rand() < 0.5 ? [approve, flag] : [flag, approve];
  return Promise.all([first(), second()]);
};

describe('concurrent approve and flag (finding 1)', () => {
  const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);

  it('with the per-user lock, a client always ends held with no booking rights', async () => {
    for (const seed of SEEDS) {
      const rand = mulberry32(seed);
      const sdk = makeSdk({ user: clientUser(), delay: randomDelay(rand) });
      const results = await raceApproveAndFlag({
        sdk,
        approveBody: approveClient,
        flagUserId: CLIENT,
        rand,
      });
      results.forEach(r => expect([200, 409]).toContain(r.status));
      expect(isReviewHeld(sdk.state.user)).toBe(true);
      expect(rightsOf(sdk)).not.toBe('permission/allow');
    }
    expect(lockedCount()).toBe(0);
  });

  it('with the per-user lock, a model always ends held and hidden', async () => {
    for (const seed of SEEDS) {
      const rand = mulberry32(seed);
      const sdk = makeSdk({
        user: modelUser(),
        listings: [modelListing('pendingApproval')],
        delay: randomDelay(rand),
      });
      await raceApproveAndFlag({ sdk, approveBody: approveModel, flagUserId: MODEL, rand });
      expect(isReviewHeld(sdk.state.user)).toBe(true);
      expect(listingStateOf(sdk)).not.toBe('published');
    }
  });

  it('the lock makes the second action start from a fresh read: approve after a flag is refused', async () => {
    const sdk = makeSdk({ user: clientUser(), delay: () => hops(2) });
    const [flag, approve] = await Promise.all([
      run(sdk, admin, flagBody(CLIENT)),
      run(sdk, reviewer, approveClient),
    ]);
    expect(flag.status).toBe(200);
    expect(approve).toMatchObject({ status: 409, body: { error: 'flag-open' } });
    expect(sdk.users.updatePermissions).not.toHaveBeenCalledWith(
      expect.objectContaining({ initiateTransactions: 'permission/allow' })
    );
  });

  it('even WITHOUT the lock (e.g. a second instance), the re-reads never leave a held client able to book', async () => {
    for (const seed of Array.from({ length: 200 }, (_, i) => i + 1)) {
      const rand = mulberry32(seed);
      const sdk = makeSdk({ user: clientUser(), delay: randomDelay(rand) });
      await raceApproveAndFlag({
        sdk,
        approveBody: approveClient,
        flagUserId: CLIENT,
        rand,
        lock: NO_LOCK,
      });
      if (isReviewHeld(sdk.state.user)) {
        expect(rightsOf(sdk)).not.toBe('permission/allow');
      }
    }
  });

  it('even WITHOUT the lock, the re-reads never leave a held model published', async () => {
    for (const seed of Array.from({ length: 200 }, (_, i) => i + 1)) {
      const rand = mulberry32(seed);
      const sdk = makeSdk({
        user: modelUser(),
        listings: [modelListing('pendingApproval')],
        delay: randomDelay(rand),
      });
      await raceApproveAndFlag({
        sdk,
        approveBody: approveModel,
        flagUserId: MODEL,
        rand,
        lock: NO_LOCK,
      });
      if (isReviewHeld(sdk.state.user)) {
        expect(listingStateOf(sdk)).not.toBe('published');
      }
    }
  });

  // A write from outside this process lands at a chosen moment.
  const injectAfter = (mockFn, effect) => {
    const original = mockFn.getMockImplementation();
    mockFn.mockImplementation(params =>
      original(params).then(result => {
        effect(params);
        return result;
      })
    );
  };
  const holdFromElsewhere = sdk => () => {
    sdk.state.user.attributes.profile.metadata.reviewHold = true;
  };

  it('approve: a hold that lands right after the decision write means no rights, 409', async () => {
    const sdk = makeSdk({ user: clientUser() });
    injectAfter(sdk.users.updateProfile, holdFromElsewhere(sdk));
    const res = await run(sdk, reviewer, approveClient, { lock: NO_LOCK });
    expect(res).toEqual({
      status: 409,
      body: { error: 'changed-during-action', status: 409, written: true },
    });
    expect(rightsOf(sdk)).toBe('permission/deny');
    expect(sdk.users.updatePermissions).not.toHaveBeenCalled();
  });

  it('approve: a hold that lands right after the grant is caught by the confirming re-read', async () => {
    const sdk = makeSdk({ user: clientUser() });
    injectAfter(sdk.users.updatePermissions, params => {
      if (params.initiateTransactions === 'permission/allow') {
        holdFromElsewhere(sdk)();
      }
    });
    const res = await run(sdk, reviewer, approveClient, { lock: NO_LOCK });
    expect(res.status).toBe(409);
    expect(callNames(sdk).filter(c => c.startsWith('updatePermissions'))).toEqual([
      'updatePermissions:permission/allow',
      'updatePermissions:permission/deny',
    ]);
    expect(rightsOf(sdk)).toBe('permission/deny');
  });

  it('approve model: a hold after the write means the profile is hidden, never published', async () => {
    const sdk = makeSdk({ user: modelUser(), listings: [modelListing('pendingApproval')] });
    injectAfter(sdk.users.updateProfile, holdFromElsewhere(sdk));
    const res = await run(sdk, reviewer, approveModel, { lock: NO_LOCK });
    expect(res.status).toBe(409);
    expect(callNames(sdk)).not.toContain('reconcile:true');
    expect(callNames(sdk)).toContain('reconcile:false');
  });

  it('approve: if the re-read fails, nothing is granted (fail closed) and it reports pending', async () => {
    const sdk = makeSdk({ user: clientUser() });
    const original = sdk.users.show.getMockImplementation();
    let reads = 0;
    sdk.users.show.mockImplementation(params => {
      reads += 1;
      return reads === 2 ? Promise.reject({ status: 500 }) : original(params);
    });
    const res = await run(sdk, reviewer, approveClient);
    expect(res.body).toMatchObject({ complete: false, pending: ['transaction-rights'] });
    expect(sdk.users.updatePermissions).not.toHaveBeenCalled();
  });

  it('decline: rights granted elsewhere between the revoke and the write are revoked again', async () => {
    const sdk = makeSdk({ user: clientUser({}, 'permission/allow') });
    injectAfter(sdk.users.updateProfile, () => {
      sdk.state.user.attributes.permissions = { initiateTransactions: 'permission/allow' };
    });
    const res = await run(sdk, reviewer, {
      userId: CLIENT,
      action: 'decline',
      reason: 'missing-info',
    });
    expect(res.body).toMatchObject({ complete: true });
    expect(rightsOf(sdk)).toBe('permission/deny');
  });
});

describe('buildClearHoldMetadata (finding 1)', () => {
  it('clearing a hold always writes the review decision explicitly', () => {
    expect(buildClearHoldMetadata(null)).toEqual({
      reviewHold: null,
      reviewCase: null,
      reviewDecision: null,
    });
    expect(buildClearHoldMetadata('declined')).toMatchObject({ reviewDecision: 'declined' });
    expect(buildClearHoldMetadata('approved')).toMatchObject({ reviewDecision: 'approved' });
  });
  it('refuses to clear a hold without an explicit decision', () => {
    [undefined, 'Approved', '', true].forEach(value => {
      expect(() => buildClearHoldMetadata(value)).toThrow();
    });
  });
});
