// The review invariant sweep (Fable review 29/11/2026, finding 2). All Sharetribe calls are fakes.

jest.mock('../log', () => ({ error: jest.fn(), info: jest.fn(), warn: jest.fn() }));
jest.mock('sharetribe-flex-integration-sdk', () => ({ createInstance: () => ({}) }));

const log = require('../log');
const { sealCase, buildOpenCaseRecord, openCase } = require('./reviewCaseStore');
const {
  runInvariantSweep,
  clientHasRightsWithoutApproval,
  authorFailsGateA,
  authorFailsAgeCheck,
  needsAgeAlert,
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
        person('m-ok', {
          userType: 'model',
          metadata: { reviewDecision: 'approved', age_verified_18plus: true },
        }),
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

  // RT-FB-03 Fable finding 5: the sweep enforces the 18+ check too.
  it('hides published profiles of approved models not confirmed 18+, or flagged under 18', async () => {
    const approved = { reviewDecision: 'approved' };
    const sdk = makeSdk({
      people: [
        person('m-adult', {
          userType: 'model',
          metadata: { ...approved, age_verified_18plus: true },
        }),
        person('m-noflag', { userType: 'model', metadata: approved }),
        person('m-string', {
          userType: 'model',
          metadata: { ...approved, age_verified_18plus: 'true' },
        }),
        person('m-flagged', {
          userType: 'model',
          metadata: { ...approved, age_verified_18plus: true, age_check_failed: true },
        }),
      ],
      listings: [
        published('l1', 'm-adult'),
        published('l2', 'm-noflag'),
        published('l3', 'm-string'),
        published('l4', 'm-flagged'),
      ],
    });
    const reconcile = okReconcile();
    const summary = await runInvariantSweep({ integrationSdk: sdk, flowEnabled: true, reconcile });
    expect(reconcile.mock.calls.map(c => c[0].userId)).toEqual([
      'm-noflag',
      'm-string',
      'm-flagged',
    ]);
    expect(summary).toMatchObject({ listingsClosed: 3, listingsClosedAge: 3 });
    expect(authorFailsAgeCheck(null)).toBe(true);
  });

  // RT-FB-03 recheck (N1): an age close is marked on the listing so the backfill can re-open it.
  it('marks a listing closed for the 18+ reason, and only for that reason', async () => {
    const sdk = makeSdk({
      people: [
        person('m-noflag', { userType: 'model', metadata: { reviewDecision: 'approved' } }),
        person('m-unapproved', { userType: 'model', metadata: { age_verified_18plus: true } }),
      ],
      listings: [published('l1', 'm-noflag'), published('l2', 'm-unapproved')],
    });
    sdk.listings.update = jest.fn(() => Promise.resolve({}));
    const listingFor = { 'm-noflag': 'l1', 'm-unapproved': 'l2' };
    const reconcile = jest.fn(({ userId }) =>
      Promise.resolve({ reconciled: true, action: 'close', listingId: listingFor[userId] })
    );
    const summary = await runInvariantSweep({
      integrationSdk: sdk,
      flowEnabled: true,
      reconcile,
      now: () => new Date('2026-12-01T09:00:00Z'),
    });
    expect(sdk.listings.update.mock.calls).toEqual([
      [{ id: 'l1', metadata: { ageCheckClosedAt: '2026-12-01T09:00:00.000Z' } }],
    ]);
    expect(summary).toMatchObject({ listingsClosed: 2, ageClosedMarked: 1 });
  });

  it('a failed marker write is counted and never undoes the close', async () => {
    const sdk = makeSdk({
      people: [person('m-noflag', { userType: 'model', metadata: { reviewDecision: 'approved' } })],
      listings: [published('l1', 'm-noflag')],
    });
    sdk.listings.update = jest.fn(() => Promise.reject(new Error('write failed')));
    const reconcile = jest.fn(() =>
      Promise.resolve({ reconciled: true, action: 'close', listingId: 'l1' })
    );
    const summary = await runInvariantSweep({ integrationSdk: sdk, flowEnabled: true, reconcile });
    expect(summary).toMatchObject({
      listingsClosed: 1,
      ageClosedMarked: 0,
      ageClosedMarkFailed: 1,
    });
  });

  // RT-FB-03 Fable finding 6: a failed under-18 alert is re-sent and then recorded.
  it('re-sends under-18 alerts that were never recorded as sent, clients and models', async () => {
    const flagged = { age_check_failed: true };
    const sdk = makeSdk({
      people: [
        person('c-flag', { metadata: { ...flagged } }),
        person('c-sent', { metadata: { ...flagged, age_alert_sent_at: 'earlier' } }),
        person('m-flag', { userType: 'model', metadata: { ...flagged } }),
        person('m-ok', { userType: 'model', metadata: { age_verified_18plus: true } }),
      ],
    });
    const sendAlert = jest.fn(() => Promise.resolve(true));
    const summary = await runInvariantSweep({
      integrationSdk: sdk,
      flowEnabled: true,
      reconcile: okReconcile(),
      sendAlert,
      now: () => new Date('2026-11-30T10:00:00Z'),
    });
    expect(sendAlert.mock.calls.map(c => [c[0].userId, c[0].kind, c[0].userType])).toEqual([
      ['c-flag', 'under-18', 'client'],
      ['m-flag', 'under-18', 'model'],
    ]);
    expect(sdk.byId.get('c-flag').attributes.profile.metadata.age_alert_sent_at).toBe(
      '2026-11-30T10:00:00.000Z'
    );
    expect(summary).toMatchObject({ ageAlertsMissing: 2, ageAlertsResent: 2 });

    // A failed send is not recorded, so the next sweep tries again.
    const again = makeSdk({ people: [person('c2', { metadata: { ...flagged } })] });
    const failed = await runInvariantSweep({
      integrationSdk: again,
      flowEnabled: true,
      reconcile: okReconcile(),
      sendAlert: jest.fn(() => Promise.resolve(false)),
    });
    expect(failed).toMatchObject({ ageAlertsResendFailed: 1, ageAlertsResent: 0 });
    expect(needsAgeAlert(again.byId.get('c2'))).toBe(true);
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
      p.attributes.profile.metadata = { reviewDecision: 'approved', age_verified_18plus: true };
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
