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
  buildRejectionReasonText,
  applyReviewAction,
} = require('./reviewActions');
const { openCase } = require('./reviewCaseStore');
const log = require('../log');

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

// A fake Integration SDK that records every call in order.
const makeSdk = ({ user, listings = [], failPermissions = false, failUpdate = false } = {}) => {
  const calls = [];
  return {
    calls,
    users: {
      show: jest.fn(() => {
        calls.push('users.show');
        return user
          ? Promise.resolve({ data: { data: user, included: [] } })
          : Promise.reject({ status: 404 });
      }),
      updateProfile: jest.fn(params => {
        calls.push(['updateProfile', params]);
        return failUpdate ? Promise.reject({ status: 500 }) : Promise.resolve({});
      }),
      updatePermissions: jest.fn(params => {
        calls.push(['updatePermissions', params.initiateTransactions]);
        return failPermissions ? Promise.reject({ status: 500 }) : Promise.resolve({});
      }),
    },
    listings: {
      query: jest.fn(() => {
        calls.push('listings.query');
        return Promise.resolve({ data: { data: listings } });
      }),
    },
  };
};

const makeDeps = (sdk, overrides = {}) => ({
  now: () => NOW,
  env: ENV,
  newCaseId: () => 'case-1',
  reconcile: jest.fn(args => {
    sdk.calls.push(['reconcile', args.verified]);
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

const run = (sdk, access, body, overrides) =>
  applyReviewAction({ integrationSdk: sdk, access, body, deps: makeDeps(sdk, overrides) });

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
      note: 'Says‮ she is 21⁦\u0085‏.',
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
      ...extra,
    },
    access,
    target,
  });
const modelTarget = metadata => ({ user: modelUser(metadata), kind: 'model', businessType: null });
const clientTarget = (metadata, businessType) => ({
  user: clientUser(metadata, 'permission/deny', businessType),
  kind: 'client',
  businessType,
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
    expect(plan('approve', modelTarget({ reviewDecision: 'approved' }))).toEqual({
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

  it('decline: the note goes to privateData only, never to metadata', () => {
    const update = buildDeclineUpdate({
      user,
      reviewerId: REVIEWER,
      nowIso: NOW_ISO,
      rejectionReason: 'Secret note text',
    });
    expect(update.metadata.reviewDecision).toBe('declined');
    expect(update.privateData).toEqual({ rejectionReason: 'Secret note text' });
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
    expect(callNames(sdk)).toEqual([
      'users.show',
      'listings.query',
      'updateProfile:payload',
      'updatePermissions:permission/allow',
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
    const retrySdk = makeSdk({ user: clientUser({ reviewDecision: 'approved' }) });
    const retry = await run(retrySdk, reviewer, { userId: CLIENT, action: 'approve' });
    expect(retry.body).toMatchObject({ complete: true, already: true });
    expect(callNames(retrySdk)).toEqual([
      'users.show',
      'listings.query',
      'updatePermissions:permission/allow',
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
      'reconcile:true',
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
      'reconcile:false',
    ]);
    const written = sdk.calls.find(c => c[0] === 'updateProfile')[1];
    expect(written.privateData.rejectionReason).toBe(
      `${DECLINE_SENTENCES.model['missing-info']} Add a height.`
    );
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
    expect(callNames(retrySdk)).toEqual(['users.show', 'listings.query', 'reconcile:false']);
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
      'reconcile:false',
      'alert',
    ]);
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

  it('flag: an alert failure is reported (the flag itself stands)', async () => {
    const sdk = makeSdk({ user: clientUser() });
    const res = await run(
      sdk,
      reviewer,
      { userId: CLIENT, action: 'flag', reason: 'other', note: 'Odd.' },
      { sendAlert: () => Promise.resolve(false) }
    );
    expect(res.body).toMatchObject({ ok: true, alertSent: false });
    expect(sdk.users.updateProfile).toHaveBeenCalledTimes(1);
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
