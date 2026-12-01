// Review tool stage 2b (R08, SAFETY-CRITICAL): closing a flagged safety case under board policy
// B13 (30/11/2026). One block per rule: (3) safety leads only, (5) the under-18 clear rule,
// (1)-(2) the no-email path and the stolen-photos-only email path, (6) no automatic cancel or
// refund, plus the audit trail, first-decision-wins and fail-closed behaviour.
// Every Sharetribe / Stripe call is a fake; nothing touches any marketplace.

jest.mock('../log', () => ({ error: jest.fn(), info: jest.fn(), warn: jest.fn() }));

const {
  validateCloseRequest,
  planCaseClose,
  applyCaseClose,
  isIdentityVerifiedForClose,
  EMAIL_DECLINE_CATEGORIES,
} = require('./reviewCaseClose');
const {
  sealCase,
  buildOpenCaseRecord,
  readCaseHistory,
  CASE_HISTORY_MAX,
  appendCaseHistory,
} = require('./reviewCaseStore');
const { isReviewHeld, getReviewDecision, isReviewDeclineFinal } = require('./reviewDecision');
const { decideDecisionEmail } = require('./decisionEmails');
const { getVerifiedRejectionReason } = require('./reviewDeclineText');

const LEAD = 'aaaaaaaa-0000-4000-8000-00000000001e';
const ADMIN = 'aaaaaaaa-0000-4000-8000-00000000000b';
const REVIEWER = 'aaaaaaaa-0000-4000-8000-00000000000a';
const MODEL = 'cccccccc-0000-4000-8000-000000000001';
const CLIENT = 'dddddddd-0000-4000-8000-000000000002';
const NOW = new Date('2026-12-01T10:42:00.000Z');
const ENV = { SHARETRIBE_INTEGRATION_CLIENT_SECRET: 'integration-secret-for-tests' };

const lead = { userId: LEAD, allowed: true, isAdmin: false, isReviewer: true, isSafetyLead: true };
const admin = {
  userId: ADMIN,
  allowed: true,
  isAdmin: true,
  isReviewer: false,
  isSafetyLead: true,
};
const reviewer = {
  userId: REVIEWER,
  allowed: true,
  isAdmin: false,
  isReviewer: true,
  isSafetyLead: false,
};

const ORIGINAL_ENV = { ...process.env };
beforeEach(() => {
  process.env.REVIEW_SAFETY_LEAD_USER_IDS = LEAD;
  process.env.REVIEW_ADMIN_USER_IDS = ADMIN;
});
afterAll(() => {
  process.env = ORIGINAL_ENV;
});

// ---- Fixtures --------------------------------------------------------------------------------

const caseRecord = (userId, userType, category, decisionBefore = null, extra = {}) => ({
  ...buildOpenCaseRecord({
    userId,
    userType,
    category,
    note: 'School uniform in photo 2.',
    flaggedBy: REVIEWER,
    flaggedAt: '2026-11-30T09:00:00.000Z',
    decisionBefore,
    newId: () => 'case-1',
  }),
  alertSentAt: '2026-11-30T09:00:05.000Z',
  ...extra,
});

const flaggedMetadata = (userId, userType, category, decisionBefore, extraMeta = {}) => ({
  reviewHold: true,
  reviewCase: sealCase(caseRecord(userId, userType, category, decisionBefore), userId, ENV),
  reviewQueuedAt: '2026-11-28T10:00:00.000Z',
  ...(decisionBefore === 'approved' ? { reviewDecisionEmailed: 'approved' } : {}),
  ...extraMeta,
});

const userResource = (
  id,
  { publicData, protectedData = {}, privateData = {}, metadata, rights }
) => ({
  id: { uuid: id },
  type: 'user',
  attributes: {
    state: 'active',
    banned: false,
    deleted: false,
    email: 'person@example.com',
    permissions: { initiateTransactions: rights },
    profile: {
      firstName: 'Zara',
      lastName: 'Q',
      displayName: 'Zara Q',
      publicData,
      protectedData,
      privateData,
      metadata,
    },
  },
  relationships: { profileImage: { data: null } },
});

const flaggedClient = ({ category = 'under-18', decisionBefore = null, extraMeta = {} } = {}) =>
  userResource(CLIENT, {
    publicData: { userType: 'client', company_name: 'Northlight Ltd' },
    protectedData: { business_type: 'limited_company' },
    privateData: { businessDetailsSubmittedAt: '2026-11-28T10:00:00Z' },
    metadata: flaggedMetadata(CLIENT, 'client', category, decisionBefore, extraMeta),
    rights: 'permission/deny',
  });

const flaggedModel = ({ category = 'under-18', decisionBefore = null, extraMeta = {} } = {}) =>
  userResource(MODEL, {
    publicData: { userType: 'model' },
    metadata: flaggedMetadata(MODEL, 'model', category, decisionBefore, extraMeta),
    rights: 'permission/deny',
  });

const modelListing = (state = 'closed') => ({
  id: { uuid: 'listing-1' },
  type: 'listing',
  attributes: {
    state,
    title: 'Zara Q',
    publicData: { listingType: 'model-profile', stripeAccountId: 'acct_123' },
  },
});

// A STATEFUL fake Integration SDK (as reviewActions.test.js): applies profile and permission
// writes so a re-read sees them, and records every call. It also has a transactions API whose
// WRITE methods must never be called (B13(6)).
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
const makeSdk = ({ user, listings = [], failPermissions = false, failUpdate = false }) => {
  const calls = [];
  const state = { user: clone(user), listings: clone(listings) };
  return {
    calls,
    state,
    users: {
      show: jest.fn(() => {
        calls.push('users.show');
        return Promise.resolve({ data: { data: clone(state.user), included: [] } });
      }),
      updateProfile: jest.fn(params => {
        calls.push(['updateProfile', params]);
        if (failUpdate) {
          return Promise.reject({ status: 500 });
        }
        const profile = state.user.attributes.profile;
        applyData(profile.metadata, params.metadata);
        applyData(profile.privateData, params.privateData);
        return Promise.resolve({});
      }),
      updatePermissions: jest.fn(params => {
        calls.push(['updatePermissions', params.initiateTransactions]);
        if (failPermissions) {
          return Promise.reject({ status: 500 });
        }
        state.user.attributes.permissions = { initiateTransactions: params.initiateTransactions };
        return Promise.resolve({});
      }),
    },
    listings: {
      query: jest.fn(() => {
        calls.push('listings.query');
        return Promise.resolve({ data: { data: clone(state.listings) } });
      }),
    },
    transactions: {
      transition: jest.fn(() => Promise.reject(new Error('must never be called'))),
      transitionSpeculative: jest.fn(() => Promise.reject(new Error('must never be called'))),
    },
  };
};

const NO_OPEN_TX = { ok: true, items: [], truncated: false };

const makeDeps = (sdk, overrides = {}) => ({
  now: () => NOW,
  env: ENV,
  reconcile: jest.fn(args => {
    sdk.calls.push(['reconcile', args.verified]);
    return Promise.resolve({ reconciled: true });
  }),
  getStripeFlags: jest.fn(() => Promise.resolve({ charges_enabled: true, payouts_enabled: true })),
  computeVerified: jest.fn(({ reviewDecision }) => reviewDecision === 'approved'),
  listOpenTx: jest.fn(() => Promise.resolve(NO_OPEN_TX)),
  ...overrides,
});

const close = (sdk, access, body, overrides) => {
  const deps = makeDeps(sdk, overrides);
  return applyCaseClose({
    integrationSdk: sdk,
    access,
    body: { action: 'close-case', caseId: 'case-1', ...body },
    deps,
  }).then(result => ({ ...result, deps }));
};

const writes = sdk => sdk.calls.filter(c => Array.isArray(c) && c[0] === 'updateProfile');
const lastHistory = sdk => {
  const { records } = readCaseHistory(sdk.state.user, ENV);
  return records[records.length - 1];
};

// ---- Contract with the browser ---------------------------------------------------------------

describe('contract with the browser', () => {
  it('outcomes, the email-decline categories and the note limit match reviewTool.contract.json', () => {
    const contract = require('../../src/util/reviewTool.contract.json');
    const { CLOSE_OUTCOMES, CLOSE_NOTE_MAX } = require('./reviewCaseClose');
    expect(CLOSE_OUTCOMES).toEqual(contract.closeOutcomes);
    expect(EMAIL_DECLINE_CATEGORIES).toEqual(contract.emailDeclineCategories);
    expect(CLOSE_NOTE_MAX).toBe(contract.limits.closeNote);
  });
});

// ---- Validation ------------------------------------------------------------------------------

describe('validateCloseRequest', () => {
  it('accepts only the three B13 outcomes, a case id and string notes', () => {
    const base = { action: 'close-case', userId: CLIENT, caseId: 'case-1' };
    ['clear', 'decline-no-email', 'decline-email'].forEach(outcome => {
      expect(validateCloseRequest({ ...base, outcome }).ok).toBe(true);
    });
    ['suspend', 'ban', 'approve', '', undefined].forEach(outcome => {
      expect(validateCloseRequest({ ...base, outcome }).ok).toBe(false);
    });
    expect(validateCloseRequest({ ...base, outcome: 'clear', caseId: '' }).ok).toBe(false);
    expect(validateCloseRequest({ ...base, outcome: 'clear', note: 5 }).ok).toBe(false);
    expect(validateCloseRequest({ ...base, action: 'flag', outcome: 'clear' }).ok).toBe(false);
  });
});

// ---- B13(3): safety leads only ---------------------------------------------------------------

describe('B13(3) role check: only safety leads may close a case', () => {
  it('a reviewer who is not a safety lead is refused (403) and the person is never read', async () => {
    const sdk = makeSdk({ user: flaggedClient() });
    const result = await close(sdk, reviewer, {
      userId: CLIENT,
      outcome: 'decline-no-email',
      note: 'x',
    });
    expect(result.status).toBe(403);
    expect(result.body.error).toBe('safety-lead-only');
    expect(sdk.calls).toEqual([]);
  });

  it('an access object claiming isSafetyLead for an id not on the list is refused', async () => {
    const sdk = makeSdk({ user: flaggedClient() });
    const forged = { ...reviewer, isSafetyLead: true };
    const result = await close(sdk, forged, { userId: CLIENT, outcome: 'clear', note: 'x' });
    expect(result.status).toBe(403);
    expect(sdk.calls).toEqual([]);
  });

  it('a named safety lead and an admin may close', async () => {
    const sdkA = makeSdk({ user: flaggedClient({ category: 'other' }) });
    expect((await close(sdkA, lead, { userId: CLIENT, outcome: 'clear' })).status).toBe(200);
    const sdkB = makeSdk({ user: flaggedClient({ category: 'other' }) });
    expect((await close(sdkB, admin, { userId: CLIENT, outcome: 'clear' })).status).toBe(200);
  });

  it('a safety lead cannot close a case on their own account', () => {
    const request = validateCloseRequest({
      action: 'close-case',
      userId: LEAD,
      caseId: 'case-1',
      outcome: 'clear',
    }).request;
    expect(planCaseClose({ request, access: lead, target: { user: null } }).body.error).toBe(
      'own-account'
    );
  });
});

// ---- B13(5): clearing a suspected under-18 ---------------------------------------------------

describe('B13(5) clearing a suspected under-18 flag', () => {
  it('is refused without Stripe identity Verified and without a note; nothing is written', async () => {
    const sdk = makeSdk({ user: flaggedClient({ category: 'under-18' }) });
    const result = await close(sdk, lead, { userId: CLIENT, outcome: 'clear', note: '   ' });
    expect(result.status).toBe(400);
    expect(result.body.error).toBe('under-18-check-required');
    expect(writes(sdk)).toEqual([]);
    expect(isReviewHeld(sdk.state.user)).toBe(true);
  });

  it('is allowed with a note of what was checked, and the note is in the audit trail', async () => {
    const sdk = makeSdk({ user: flaggedClient({ category: 'under-18' }) });
    const note = 'Video call with her and her passport: date of birth 14/03/2001.';
    const result = await close(sdk, lead, { userId: CLIENT, outcome: 'clear', note });
    expect(result.status).toBe(200);
    const audit = lastHistory(sdk);
    expect(audit.closeNote).toBe(note);
    expect(audit.identityVerifiedAtClose).toBe(false);
  });

  it('is allowed without a note when the client is Stripe identity verified', async () => {
    const sdk = makeSdk({
      user: flaggedClient({ category: 'under-18', extraMeta: { identity_verified: true } }),
    });
    const result = await close(sdk, lead, { userId: CLIENT, outcome: 'clear' });
    expect(result.status).toBe(200);
    expect(lastHistory(sdk).identityVerifiedAtClose).toBe(true);
  });

  it('models ALWAYS need the note (CEO 01/12/2026): Stripe "verified" does not prove age', async () => {
    const getStripeStatus = jest.fn(() =>
      Promise.resolve({ identity: 'verified', bank: 'verified' })
    );
    // Even with Stripe Connect verified AND the Stripe Identity flag set: refused without a note.
    const sdk = makeSdk({
      user: flaggedModel({ category: 'under-18', extraMeta: { identity_verified: true } }),
      listings: [modelListing()],
    });
    const refused = await close(
      sdk,
      lead,
      { userId: MODEL, outcome: 'clear' },
      { getStripeStatus }
    );
    expect(refused.status).toBe(400);
    expect(refused.body.error).toBe('under-18-check-required');
    expect(writes(sdk)).toEqual([]);
    expect(isReviewHeld(sdk.state.user)).toBe(true);
    // Stripe is not consulted for this rule at all.
    expect(getStripeStatus).not.toHaveBeenCalled();
    expect(isIdentityVerifiedForClose({ user: sdk.state.user, kind: 'model' })).toBe(false);

    // With the note it is allowed, and the audit records that identity was not relied on.
    const ok = await close(sdk, lead, {
      userId: MODEL,
      outcome: 'clear',
      note: 'Video call with her and her passport: date of birth 14/03/2001.',
    });
    expect(ok.status).toBe(200);
    expect(lastHistory(sdk)).toEqual(
      expect.objectContaining({ identityVerifiedAtClose: false, closeNote: expect.any(String) })
    );
  });

  it('other categories on a model can still be cleared without a note', async () => {
    const sdk = makeSdk({
      user: flaggedModel({ category: 'coercion' }),
      listings: [modelListing()],
    });
    expect((await close(sdk, lead, { userId: MODEL, outcome: 'clear' })).status).toBe(200);
  });

  it('a verified ID showing they ARE under 18 can never be cleared, even with a note', async () => {
    const sdk = makeSdk({
      user: flaggedClient({
        category: 'under-18',
        extraMeta: { identity_verified: true, age_check_failed: true },
      }),
    });
    const result = await close(sdk, lead, {
      userId: CLIENT,
      outcome: 'clear',
      note: 'I checked.',
    });
    expect(result.status).toBe(409);
    expect(result.body.error).toBe('age-check-failed');
    expect(writes(sdk)).toEqual([]);
    expect(isIdentityVerifiedForClose({ user: sdk.state.user, kind: 'client' })).toBe(false);
  });

  it('other categories can be cleared without a note', async () => {
    const sdk = makeSdk({ user: flaggedClient({ category: 'coercion' }) });
    expect((await close(sdk, lead, { userId: CLIENT, outcome: 'clear' })).status).toBe(200);
  });
});

// ---- B13(1): clear restores the prior state --------------------------------------------------

describe('B13(1) "Clear - no concern" restores the person', () => {
  it('flagged while pending: back to the queue, place kept, no email, still no booking rights', async () => {
    const sdk = makeSdk({ user: flaggedClient({ category: 'other' }) });
    const result = await close(sdk, lead, { userId: CLIENT, outcome: 'clear' });
    expect(result.body).toEqual(
      expect.objectContaining({ ok: true, stateAfter: 'pending', email: 'none', complete: true })
    );
    const meta = sdk.state.user.attributes.profile.metadata;
    expect(isReviewHeld(sdk.state.user)).toBe(false);
    expect(meta.reviewCase).toBeUndefined();
    expect(meta.reviewHold).toBeUndefined();
    expect(getReviewDecision(sdk.state.user)).toBeNull();
    expect(meta.reviewQueuedAt).toBe('2026-11-28T10:00:00.000Z');
    // Nothing public about the case: no review-log entry for a clear.
    expect(meta.reviewLog).toBeUndefined();
    expect(decideDecisionEmail(sdk.state.user).send).toBe(false);
    expect(sdk.state.user.attributes.permissions.initiateTransactions).toBe('permission/deny');
  });

  it('flagged after approval: Approved again, and booking rights come back only after the write', async () => {
    const sdk = makeSdk({ user: flaggedClient({ category: 'other', decisionBefore: 'approved' }) });
    const result = await close(sdk, lead, { userId: CLIENT, outcome: 'clear' });
    expect(result.body.stateAfter).toBe('approved');
    expect(getReviewDecision(sdk.state.user)).toBe('approved');
    expect(sdk.state.user.attributes.permissions.initiateTransactions).toBe('permission/allow');
    const order = sdk.calls
      .filter(Array.isArray)
      .map(c => c[0] + (c[0] === 'updatePermissions' ? `:${c[1]}` : ''));
    expect(order).toEqual(['updateProfile', 'updatePermissions:permission/allow']);
    // Already emailed when first approved: no second approval email.
    expect(decideDecisionEmail(sdk.state.user).send).toBe(false);
  });

  it('a model flagged after approval goes back through the normal visibility reconcile', async () => {
    const sdk = makeSdk({
      user: flaggedModel({ category: 'stolen-photos', decisionBefore: 'approved' }),
      listings: [modelListing()],
    });
    const result = await close(sdk, lead, { userId: MODEL, outcome: 'clear' });
    expect(result.status).toBe(200);
    expect(result.deps.reconcile).toHaveBeenCalledWith(
      expect.objectContaining({ userId: MODEL, verified: true })
    );
  });

  it('a tampered decisionBefore never restores an approval', () => {
    const { getRestoreDecision } = require('./reviewCaseClose');
    expect(getRestoreDecision({ decisionBefore: 'approved' })).toBe('approved');
    expect(getRestoreDecision({ decisionBefore: 'APPROVED' })).toBeNull();
    expect(getRestoreDecision({ decisionBefore: 'declined' })).toBeNull();
    expect(getRestoreDecision({})).toBeNull();
  });
});

// ---- B13(1)-(2): the no-email path -----------------------------------------------------------

describe('B13(1)-(2) "Decline - no email"', () => {
  ['under-18', 'coercion', 'other', 'stolen-photos'].forEach(category => {
    it(`is final, silent and reason-free (${category})`, async () => {
      const sdk = makeSdk({ user: flaggedClient({ category }) });
      const result = await close(sdk, lead, {
        userId: CLIENT,
        outcome: 'decline-no-email',
        note: 'Could not confirm age. Not emailing because of the concern.',
      });
      expect(result.status).toBe(200);
      expect(result.body.email).toBe('none');
      const user = sdk.state.user;
      const meta = user.attributes.profile.metadata;
      expect(getReviewDecision(user)).toBe('declined');
      expect(isReviewDeclineFinal(user)).toBe(true);
      expect(meta.reviewDecisionEmailed).toBe('declined');
      expect(user.attributes.profile.privateData.rejectionReason).toBeUndefined();
      expect(decideDecisionEmail(user)).toEqual({ send: false, reason: 'no-email-by-design' });
      expect(isReviewHeld(user)).toBe(false);
      // The public log looks like any decline: action, time and reviewer id only.
      expect(meta.reviewLog).toEqual([{ action: 'declined', at: NOW.toISOString(), by: LEAD }]);
    });
  });

  it('needs the internal reason (note) and writes nothing without it', async () => {
    const sdk = makeSdk({ user: flaggedClient() });
    const result = await close(sdk, lead, { userId: CLIENT, outcome: 'decline-no-email' });
    expect(result.status).toBe(400);
    expect(result.body.error).toBe('note-required');
    expect(sdk.calls.filter(Array.isArray)).toEqual([]);
  });

  it('revokes booking rights FIRST and fails closed if that fails', async () => {
    const user = flaggedClient({ decisionBefore: 'approved' });
    user.attributes.permissions.initiateTransactions = 'permission/allow';
    const sdk = makeSdk({ user, failPermissions: true });
    const result = await close(sdk, lead, {
      userId: CLIENT,
      outcome: 'decline-no-email',
      note: 'x',
    });
    expect(result.status).toBe(502);
    expect(result.body).toEqual(expect.objectContaining({ written: false }));
    expect(writes(sdk)).toEqual([]);
    expect(isReviewHeld(sdk.state.user)).toBe(true);
  });
});

describe('B13(1) "Decline - standard email" only for stolen photos', () => {
  it('the allow-list is exactly stolen photos', () => {
    expect(EMAIL_DECLINE_CATEGORIES).toEqual(['stolen-photos']);
  });

  ['under-18', 'coercion', 'other'].forEach(category => {
    it(`is refused for ${category} (409) and writes nothing`, async () => {
      const sdk = makeSdk({ user: flaggedClient({ category }) });
      const result = await close(sdk, lead, {
        userId: CLIENT,
        outcome: 'decline-email',
        declineReason: 'missing-info',
      });
      expect(result.status).toBe(409);
      expect(result.body.error).toBe('email-not-allowed');
      expect(writes(sdk)).toEqual([]);
    });
  });

  it('for stolen photos: the normal decline, emailed by the existing job, resubmit allowed', async () => {
    const sdk = makeSdk({
      user: flaggedModel({ category: 'stolen-photos' }),
      listings: [modelListing()],
    });
    const result = await close(sdk, lead, {
      userId: MODEL,
      outcome: 'decline-email',
      declineReason: 'photos-mismatch',
      declineNote: 'Please upload photos of yourself.',
      note: 'Reverse image search found the photos on another site.',
    });
    expect(result.status).toBe(200);
    expect(result.body.email).toBe('standard');
    const user = sdk.state.user;
    expect(getReviewDecision(user)).toBe('declined');
    expect(isReviewDeclineFinal(user)).toBe(false);
    expect(decideDecisionEmail(user)).toEqual({ send: true, decision: 'declined' });
    // The stored text is signed (finding 10) and never mentions the safety concern.
    const told = getVerifiedRejectionReason(user, ENV);
    expect(told.text).toMatch(/Please upload photos of yourself\.$/);
    expect(told.text).not.toMatch(/stolen|safety|flag/i);
    expect(lastHistory(sdk)).toEqual(
      expect.objectContaining({
        declineReason: 'photos-mismatch',
        email: 'standard-decline-queued',
      })
    );
  });

  it('needs a valid decline reason for the person type', async () => {
    const sdk = makeSdk({ user: flaggedClient({ category: 'stolen-photos' }) });
    const result = await close(sdk, lead, {
      userId: CLIENT,
      outcome: 'decline-email',
      declineReason: 'photo-quality', // a model reason
    });
    expect(result.body.error).toBe('invalid-reason');
  });
});

// ---- B13(6): no automatic cancel or refund ---------------------------------------------------

describe('B13(6) a flag after approval with live bookings', () => {
  const liveBookings = {
    ok: true,
    truncated: false,
    items: [
      { state: 'accepted', firstDay: '10/12/2026', lastDay: '11/12/2026' },
      { state: 'preauthorized', firstDay: '20/12/2026', lastDay: '20/12/2026' },
    ],
  };

  ['decline-no-email', 'clear'].forEach(outcome => {
    it(`${outcome}: shows the open bookings, cancels and refunds nothing`, async () => {
      const sdk = makeSdk({
        user: flaggedClient({ category: 'coercion', decisionBefore: 'approved' }),
      });
      const result = await close(
        sdk,
        lead,
        { userId: CLIENT, outcome, note: 'Handled by phone.' },
        { listOpenTx: jest.fn(() => Promise.resolve(liveBookings)) }
      );
      expect(result.status).toBe(200);
      expect(result.body.openTransactions).toEqual(liveBookings);
      expect(sdk.transactions.transition).not.toHaveBeenCalled();
      expect(sdk.transactions.transitionSpeculative).not.toHaveBeenCalled();
      // The only writes are the profile and booking rights.
      sdk.calls.filter(Array.isArray).forEach(([name]) => {
        expect(['updateProfile', 'updatePermissions', 'reconcile']).toContain(name);
      });
      expect(lastHistory(sdk).openTransactionsAtClose).toBe(2);
    });
  });
});

// ---- Audit trail -----------------------------------------------------------------------------

describe('every close writes the audit trail', () => {
  it('who, when, outcome, note, before/after, in the SAME write that removes the hold', async () => {
    const sdk = makeSdk({ user: flaggedClient({ category: 'coercion' }) });
    await close(sdk, lead, {
      userId: CLIENT,
      outcome: 'decline-no-email',
      note: 'Signs someone else runs the account.',
    });
    const [only] = writes(sdk);
    expect(writes(sdk)).toHaveLength(1);
    const meta = only[1].metadata;
    expect(meta.reviewHold).toBeNull();
    expect(meta.reviewCase).toBeNull();
    expect(meta.reviewDecision).toBe('declined');
    expect(Array.isArray(meta.reviewCaseHistory)).toBe(true);
    // Sealed: nothing readable in public data.
    expect(JSON.stringify(meta)).not.toMatch(/coercion|Signs someone/);
    expect(lastHistory(sdk)).toEqual(
      expect.objectContaining({
        caseId: 'case-1',
        status: 'closed',
        category: 'coercion',
        outcome: 'decline-no-email',
        closedBy: LEAD,
        closedAt: NOW.toISOString(),
        closeNote: 'Signs someone else runs the account.',
        stateBefore: 'flagged',
        stateAfter: 'declined',
        email: 'none',
        resubmission: 'blocked',
        closedByFlagger: false,
        flaggedBy: REVIEWER,
      })
    );
  });

  it('the history is capped and keeps only sealed strings', () => {
    const many = Array.from({ length: CASE_HISTORY_MAX + 3 }, (_, i) => `s${i}`);
    const out = appendCaseHistory([...many, { not: 'a string' }], 'new');
    expect(out).toHaveLength(CASE_HISTORY_MAX);
    expect(out[out.length - 1]).toBe('new');
  });
});

// ---- First decision wins, retries, fail closed -----------------------------------------------

describe('first decision wins, retries and fail-closed', () => {
  it('a close for a different case id is refused (409 case-changed)', async () => {
    const sdk = makeSdk({ user: flaggedClient({ category: 'other' }) });
    const result = await close(sdk, lead, { userId: CLIENT, outcome: 'clear', caseId: 'old' });
    expect(result.body.error).toBe('case-changed');
    expect(writes(sdk)).toEqual([]);
  });

  it('a second, different close of the same case loses (409 case-closed)', async () => {
    const sdk = makeSdk({ user: flaggedClient({ category: 'other' }) });
    await close(sdk, lead, { userId: CLIENT, outcome: 'clear' });
    const second = await close(sdk, admin, {
      userId: CLIENT,
      outcome: 'decline-no-email',
      note: 'x',
    });
    expect(second.status).toBe(409);
    expect(second.body).toEqual(
      expect.objectContaining({ error: 'case-closed', closedAt: NOW.toISOString() })
    );
    expect(writes(sdk)).toHaveLength(1);
  });

  it('re-sending the same close is idempotent: no second write', async () => {
    const sdk = makeSdk({ user: flaggedClient({ category: 'other' }) });
    await close(sdk, lead, { userId: CLIENT, outcome: 'decline-no-email', note: 'x' });
    const again = await close(sdk, lead, {
      userId: CLIENT,
      outcome: 'decline-no-email',
      note: 'x',
    });
    expect(again.status).toBe(200);
    expect(again.body.already).toBe(true);
    expect(writes(sdk)).toHaveLength(1);
  });

  it('an unreadable case record cannot be closed (409), the hold stays', async () => {
    const user = flaggedClient();
    user.attributes.profile.metadata.reviewCase = 'rtc1.k.garbage.garbage.garbage';
    const sdk = makeSdk({ user });
    const result = await close(sdk, lead, {
      userId: CLIENT,
      outcome: 'decline-no-email',
      note: 'x',
    });
    expect(result.body.error).toBe('case-unreadable');
    expect(writes(sdk)).toEqual([]);
  });

  it('without a case key nothing is closed (503)', async () => {
    const sdk = makeSdk({ user: flaggedClient({ category: 'other' }) });
    const result = await close(sdk, lead, { userId: CLIENT, outcome: 'clear' }, { env: {} });
    // With no key the record cannot even be opened, so it is unreadable: still nothing written.
    expect([409, 503]).toContain(result.status);
    expect(writes(sdk)).toEqual([]);
  });

  it('a person with no open case and no history is refused (409)', async () => {
    const user = flaggedClient();
    delete user.attributes.profile.metadata.reviewHold;
    delete user.attributes.profile.metadata.reviewCase;
    const sdk = makeSdk({ user });
    const result = await close(sdk, lead, { userId: CLIENT, outcome: 'clear' });
    expect(result.body.error).toBe('case-closed');
  });
});
