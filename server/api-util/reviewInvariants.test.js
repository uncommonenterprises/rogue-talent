// The review invariant sweep (Fable review 29/11/2026, finding 2). All Sharetribe calls are fakes.

jest.mock('../log', () => ({ error: jest.fn(), info: jest.fn(), warn: jest.fn() }));
jest.mock('sharetribe-flex-integration-sdk', () => ({ createInstance: () => ({}) }));

const log = require('../log');
const { sealCase, buildOpenCaseRecord, openCase } = require('./reviewCaseStore');
const {
  runInvariantSweep,
  clientHasRightsWithoutApproval,
  authorFailsGateA,
} = require('./reviewInvariants');

const ALLOW = 'permission/allow';
const DENY = 'permission/deny';

const person = (
  id,
  { userType = 'client', metadata = {}, rights = DENY, state = 'active' } = {}
) => ({
  id: { uuid: id },
  type: 'user',
  attributes: {
    state,
    permissions: { initiateTransactions: rights },
    profile: { displayName: `Name ${id}`, publicData: { userType }, metadata },
  },
});
const published = (id, authorId) => ({
  id: { uuid: id },
  type: 'listing',
  attributes: { state: 'published', publicData: { listingType: 'model-profile' } },
  relationships: { author: { data: { id: { uuid: authorId } } } },
});

// A stateful fake: people by id (the scans and the re-reads read the same store).
const makeSdk = ({ people = [], listings = [], failDeny = false } = {}) => {
  const byId = new Map(people.map(p => [p.id.uuid, p]));
  return {
    byId,
    listings: {
      query: jest.fn(() =>
        Promise.resolve({
          data: { data: listings, included: [...byId.values()], meta: { totalPages: 1 } },
        })
      ),
    },
    users: {
      query: jest.fn(() =>
        Promise.resolve({
          data: {
            data: [...byId.values()].filter(
              p => p.attributes.profile.publicData.userType === 'client'
            ),
            meta: { totalPages: 1 },
          },
        })
      ),
      show: jest.fn(({ id }) =>
        byId.has(id)
          ? Promise.resolve({ data: { data: byId.get(id) } })
          : Promise.reject({ status: 404 })
      ),
      updateProfile: jest.fn(({ id, metadata }) => {
        Object.assign(byId.get(id).attributes.profile.metadata, metadata);
        return Promise.resolve({});
      }),
      updatePermissions: jest.fn(({ id, initiateTransactions }) => {
        if (failDeny) {
          return Promise.reject({ status: 500 });
        }
        byId.get(id).attributes.permissions.initiateTransactions = initiateTransactions;
        return Promise.resolve({});
      }),
    },
  };
};
const okReconcile = () =>
  jest.fn(() => Promise.resolve({ reconciled: true, action: 'close', to: 'closed' }));

describe('rules (pure)', () => {
  it('a client holding rights without an approved decision breaks the rule', () => {
    expect(clientHasRightsWithoutApproval(person('a', { rights: ALLOW }))).toBe(true);
    expect(
      clientHasRightsWithoutApproval(
        person('b', { rights: ALLOW, metadata: { reviewDecision: 'declined' } })
      )
    ).toBe(true);
    expect(
      clientHasRightsWithoutApproval(
        person('c', { rights: ALLOW, metadata: { reviewDecision: 'approved', reviewHold: true } })
      )
    ).toBe(true);
    expect(
      clientHasRightsWithoutApproval(
        person('d', { rights: ALLOW, metadata: { reviewDecision: 'approved' } })
      )
    ).toBe(false);
    expect(clientHasRightsWithoutApproval(person('e', { rights: DENY }))).toBe(false);
    expect(clientHasRightsWithoutApproval(person('f', { userType: 'model', rights: ALLOW }))).toBe(
      false
    );
  });

  it('a published model fails Gate A without approval, when held, banned or unreadable', () => {
    const approved = { reviewDecision: 'approved' };
    expect(authorFailsGateA(person('m', { userType: 'model', metadata: approved }))).toBe(false);
    expect(authorFailsGateA(person('m', { userType: 'model' }))).toBe(true);
    expect(
      authorFailsGateA(
        person('m', { userType: 'model', metadata: { ...approved, reviewCase: 'x' } })
      )
    ).toBe(true);
    expect(
      authorFailsGateA(person('m', { userType: 'model', metadata: approved, state: 'banned' }))
    ).toBe(true);
    expect(authorFailsGateA(null)).toBe(true);
  });
});

describe('runInvariantSweep', () => {
  it('hides published profiles of unapproved or held models, and only those', async () => {
    const sdk = makeSdk({
      people: [
        person('m-ok', { userType: 'model', metadata: { reviewDecision: 'approved' } }),
        person('m-held', {
          userType: 'model',
          metadata: { reviewDecision: 'approved', reviewHold: true },
        }),
        person('m-none', { userType: 'model' }),
      ],
      listings: [published('l1', 'm-ok'), published('l2', 'm-held'), published('l3', 'm-none')],
    });
    const reconcile = okReconcile();
    const summary = await runInvariantSweep({ integrationSdk: sdk, flowEnabled: true, reconcile });
    expect(reconcile.mock.calls.map(c => c[0])).toEqual([
      { userId: 'm-held', verified: false, reason: 'invariant-sweep' },
      { userId: 'm-none', verified: false, reason: 'invariant-sweep' },
    ]);
    expect(summary).toMatchObject({
      publishedChecked: 3,
      listingsClosed: 2,
      listingsCloseFailed: 0,
    });
    expect(sdk.listings.query).toHaveBeenCalledWith(
      expect.objectContaining({ pub_listingType: 'model-profile', states: 'published' })
    );
  });

  it('removes booking rights from clients without an approved decision, and only those', async () => {
    const sdk = makeSdk({
      people: [
        person('c-ok', { rights: ALLOW, metadata: { reviewDecision: 'approved' } }),
        person('c-pending', { rights: ALLOW }),
        person('c-held', {
          rights: ALLOW,
          metadata: { reviewDecision: 'approved', reviewHold: true },
        }),
        person('c-denied', { rights: DENY }),
      ],
    });
    const summary = await runInvariantSweep({
      integrationSdk: sdk,
      flowEnabled: true,
      reconcile: okReconcile(),
    });
    expect(sdk.users.updatePermissions.mock.calls.map(c => c[0])).toEqual([
      { id: 'c-pending', initiateTransactions: DENY },
      { id: 'c-held', initiateTransactions: DENY },
    ]);
    expect(summary).toMatchObject({ clientsChecked: 4, rightsDenied: 2, rightsDenyFailed: 0 });
  });

  it('re-reads each one first: an approval that landed after the scan is left alone', async () => {
    const pending = person('c-late', { rights: ALLOW });
    const model = person('m-late', { userType: 'model' });
    const sdk = makeSdk({ people: [pending, model], listings: [published('l', 'm-late')] });
    // Approved between the scan and the fix.
    sdk.users.show.mockImplementation(({ id }) => {
      const p = sdk.byId.get(id);
      p.attributes.profile.metadata = { reviewDecision: 'approved' };
      return Promise.resolve({ data: { data: p } });
    });
    const reconcile = okReconcile();
    const summary = await runInvariantSweep({ integrationSdk: sdk, flowEnabled: true, reconcile });
    expect(reconcile).not.toHaveBeenCalled();
    expect(sdk.users.updatePermissions).not.toHaveBeenCalled();
    expect(summary).toMatchObject({ listingsClosed: 0, rightsDenied: 0 });
  });

  it('runs each fix inside the per-user lock', async () => {
    const sdk = makeSdk({ people: [person('c1', { rights: ALLOW })] });
    const lock = jest.fn((key, fn) => fn());
    await runInvariantSweep({
      integrationSdk: sdk,
      flowEnabled: true,
      reconcile: okReconcile(),
      lock,
    });
    expect(lock).toHaveBeenCalledWith('c1', expect.any(Function));
  });

  it('a failure is counted and never stops the rest; one part failing does not skip the other', async () => {
    const sdk = makeSdk({
      people: [person('c1', { rights: ALLOW }), person('c2', { rights: ALLOW })],
      failDeny: true,
    });
    sdk.listings.query.mockImplementation(() => Promise.reject({ status: 500 }));
    const summary = await runInvariantSweep({
      integrationSdk: sdk,
      flowEnabled: true,
      reconcile: okReconcile(),
    });
    expect(summary).toMatchObject({ listingsScanFailed: true, rightsDenyFailed: 2 });
    expect(sdk.users.updatePermissions).toHaveBeenCalledTimes(2);
  });

  it('logs counts only, never names or ids', async () => {
    log.info.mockClear();
    const sdk = makeSdk({ people: [person('secret-id', { rights: ALLOW })] });
    await runInvariantSweep({ integrationSdk: sdk, flowEnabled: true, reconcile: okReconcile() });
    const logged = JSON.stringify(log.info.mock.calls);
    expect(logged).toMatch(/review-invariant-sweep/);
    expect(logged).not.toMatch(/secret-id|Name /);
  });

  it('is dormant with the flow off or without credentials', async () => {
    const sdk = makeSdk();
    expect(await runInvariantSweep({ integrationSdk: sdk, flowEnabled: false })).toMatchObject({
      configured: false,
      reason: 'account-status-flow-disabled',
    });
    expect(await runInvariantSweep({ integrationSdk: null, flowEnabled: true })).toMatchObject({
      configured: false,
      reason: 'not-configured',
    });
    expect(sdk.listings.query).not.toHaveBeenCalled();
  });
});

describe('runInvariantSweep: safety alerts that never went (finding 9)', () => {
  const ENV = { SHARETRIBE_INTEGRATION_CLIENT_SECRET: 'integration-secret-for-tests' };
  const NOW = new Date('2026-11-29T18:00:00.000Z');
  const sealedFor = (userId, userType, extra = {}) =>
    sealCase(
      {
        ...buildOpenCaseRecord({
          userId,
          userType,
          category: 'under-18',
          note: 'Looks young.',
          flaggedBy: 'r-1',
          flaggedAt: '2026-11-29T17:00:00.000Z',
          decisionBefore: null,
          newId: () => `case-${userId}`,
        }),
        ...extra,
      },
      userId,
      ENV
    );
  const heldClient = (id, extra) =>
    person(id, { metadata: { reviewHold: true, reviewCase: sealedFor(id, 'client', extra) } });
  const run = (sdk, overrides = {}) =>
    runInvariantSweep({
      integrationSdk: sdk,
      flowEnabled: true,
      reconcile: okReconcile(),
      env: ENV,
      now: () => NOW,
      sendAlert: jest.fn(() => Promise.resolve(true)),
      listOpenTx: jest.fn(() => Promise.resolve({ ok: true, items: [], truncated: false })),
      ...overrides,
    });

  it('re-sends the alert for an open case without alertSentAt, then records it', async () => {
    const sdk = makeSdk({ people: [heldClient('c-held')] });
    const sendAlert = jest.fn(() => Promise.resolve(true));
    const openTransactions = { ok: true, items: [{ state: 'inquiry' }], truncated: false };
    const listOpenTx = jest.fn(() => Promise.resolve(openTransactions));
    const summary = await run(sdk, { sendAlert, listOpenTx });
    expect(sendAlert).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'review-flag',
        userId: 'c-held',
        userType: 'client',
        category: 'under-18',
        note: 'Looks young.',
        caseId: 'case-c-held',
        openTransactions,
        isRetry: true,
      })
    );
    expect(summary).toMatchObject({ alertsMissing: 1, alertsResent: 1, alertsResendFailed: 0 });
    const stored = sdk.byId.get('c-held').attributes.profile.metadata.reviewCase;
    expect(openCase(stored, 'c-held', ENV)).toMatchObject({
      caseId: 'case-c-held',
      alertSentAt: NOW.toISOString(),
    });
    // Next run: nothing more to send.
    sendAlert.mockClear();
    await run(sdk, { sendAlert });
    expect(sendAlert).not.toHaveBeenCalled();
  });

  it('finds held models through the model profiles (their profile is hidden)', async () => {
    const model = person('m-held', {
      userType: 'model',
      metadata: { reviewHold: true, reviewCase: sealedFor('m-held', 'model') },
    });
    const sdk = makeSdk({ people: [model] });
    const sendAlert = jest.fn(() => Promise.resolve(true));
    await run(sdk, { sendAlert });
    expect(sendAlert).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'm-held', userType: 'model' })
    );
  });

  it('leaves alone a case already alerted, and counts one it cannot open', async () => {
    const sdk = makeSdk({
      people: [
        heldClient('c-done', { alertSentAt: '2026-11-29T17:00:05.000Z' }),
        person('c-unreadable', { metadata: { reviewHold: true, reviewCase: 'rtc1.k.a.b.c' } }),
      ],
    });
    const sendAlert = jest.fn(() => Promise.resolve(true));
    const summary = await run(sdk, { sendAlert });
    expect(sendAlert).not.toHaveBeenCalled();
    expect(summary).toMatchObject({ alertsMissing: 0, alertsUnreadable: 1 });
  });

  it('a send that fails again is counted and NOT recorded (tried again next run)', async () => {
    const sdk = makeSdk({ people: [heldClient('c-held')] });
    const summary = await run(sdk, { sendAlert: jest.fn(() => Promise.resolve(false)) });
    expect(summary).toMatchObject({ alertsMissing: 1, alertsResent: 0, alertsResendFailed: 1 });
    expect(sdk.users.updateProfile).not.toHaveBeenCalled();
  });
});

describe('runInvariantSweep: 24-hour alert for an open case (R08 stage 2b, B13(3))', () => {
  const { isCaseReminderDue, CASE_OVERDUE_MS } = require('./reviewInvariants');
  const { buildReviewFlagBody } = require('./safeguardingAlert');
  const ENV = { SHARETRIBE_INTEGRATION_CLIENT_SECRET: 'integration-secret-for-tests' };
  const FLAGGED_AT = '2026-11-28T09:00:00.000Z';
  const sealedFor = (userId, extra = {}) =>
    sealCase(
      {
        ...buildOpenCaseRecord({
          userId,
          userType: 'client',
          category: 'coercion',
          note: 'Someone else answers for her.',
          flaggedBy: 'r-1',
          flaggedAt: FLAGGED_AT,
          decisionBefore: null,
          newId: () => `case-${userId}`,
        }),
        alertSentAt: '2026-11-28T09:00:05.000Z',
        ...extra,
      },
      userId,
      ENV
    );
  const heldClient = (id, extra) =>
    person(id, { metadata: { reviewHold: true, reviewCase: sealedFor(id, extra) } });
  const at = iso => () => new Date(iso);
  const run = (sdk, now, overrides = {}) =>
    runInvariantSweep({
      integrationSdk: sdk,
      flowEnabled: true,
      reconcile: okReconcile(),
      env: ENV,
      now,
      sendAlert: jest.fn(() => Promise.resolve(true)),
      listOpenTx: jest.fn(() => Promise.resolve({ ok: true, items: [], truncated: false })),
      ...overrides,
    });

  it('the rule (pure): more than 24 hours open, then again every 24 hours', () => {
    expect(CASE_OVERDUE_MS).toBe(24 * 60 * 60 * 1000);
    const open = { status: 'open', flaggedAt: FLAGGED_AT };
    expect(isCaseReminderDue(open, new Date('2026-11-29T09:00:00.000Z'))).toBe(false); // exactly 24h
    expect(isCaseReminderDue(open, new Date('2026-11-29T09:00:01.000Z'))).toBe(true);
    const reminded = { ...open, overdueAlertSentAt: '2026-11-29T09:10:00.000Z' };
    expect(isCaseReminderDue(reminded, new Date('2026-11-30T09:00:00.000Z'))).toBe(false);
    expect(isCaseReminderDue(reminded, new Date('2026-11-30T09:10:00.000Z'))).toBe(true);
    // Weekends count: Saturday 28/11 to Sunday 29/11 is overdue.
    expect(isCaseReminderDue(open, new Date('2026-11-29T10:00:00.000Z'))).toBe(true);
    // Fails closed: no readable flaggedAt means remind.
    expect(isCaseReminderDue({ status: 'open' }, new Date())).toBe(true);
    // A closed case never.
    expect(isCaseReminderDue({ status: 'closed', flaggedAt: FLAGGED_AT }, new Date())).toBe(false);
  });

  it('under 24 hours: no alert', async () => {
    const sdk = makeSdk({ people: [heldClient('c-1')] });
    const sendAlert = jest.fn(() => Promise.resolve(true));
    const summary = await run(sdk, at('2026-11-28T20:00:00.000Z'), { sendAlert });
    expect(sendAlert).not.toHaveBeenCalled();
    expect(summary.casesOverdue).toBe(0);
  });

  it('over 24 hours: the same safety@ alert, marked as overdue, once, then recorded', async () => {
    const sdk = makeSdk({ people: [heldClient('c-1')] });
    const sendAlert = jest.fn(() => Promise.resolve(true));
    const now = at('2026-11-29T10:00:00.000Z');
    const summary = await run(sdk, now, { sendAlert });
    expect(sendAlert).toHaveBeenCalledTimes(1);
    expect(sendAlert).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'review-flag',
        userId: 'c-1',
        caseId: 'case-c-1',
        isOverdue: true,
        isRetry: false,
      })
    );
    expect(summary).toMatchObject({ casesOverdue: 1, overdueAlertsSent: 1, alertsMissing: 0 });
    const stored = sdk.byId.get('c-1').attributes.profile.metadata.reviewCase;
    expect(openCase(stored, 'c-1', ENV)).toMatchObject({
      caseId: 'case-c-1',
      status: 'open',
      overdueAlertSentAt: '2026-11-29T10:00:00.000Z',
      // Everything else in the record is kept.
      alertSentAt: '2026-11-28T09:00:05.000Z',
      note: 'Someone else answers for her.',
    });
    // Ten minutes later: nothing.
    sendAlert.mockClear();
    await run(sdk, at('2026-11-29T10:10:00.000Z'), { sendAlert });
    expect(sendAlert).not.toHaveBeenCalled();
  });

  it('a failed reminder is counted and not recorded, so the next run tries again', async () => {
    const sdk = makeSdk({ people: [heldClient('c-1')] });
    const summary = await run(sdk, at('2026-11-29T10:00:00.000Z'), {
      sendAlert: jest.fn(() => Promise.resolve(false)),
    });
    expect(summary).toMatchObject({
      casesOverdue: 1,
      overdueAlertsSent: 0,
      overdueAlertsFailed: 1,
    });
    expect(sdk.users.updateProfile).not.toHaveBeenCalled();
  });

  it('the reminder uses the existing review-flag email, with a reminder line', () => {
    const body = buildReviewFlagBody({ userId: 'c-1', category: 'coercion', isOverdue: true });
    expect(body).toMatch(/^Rogue Talent safeguarding alert - a reviewer has flagged/);
    expect(body).toMatch(/REMINDER: this case has been open for more than 24 hours/);
    expect(buildReviewFlagBody({ userId: 'c-1' })).not.toMatch(/REMINDER/);
  });
});
