// The review invariant sweep (Fable review 29/11/2026, finding 2). All Sharetribe calls are fakes.

jest.mock('../log', () => ({ error: jest.fn(), info: jest.fn(), warn: jest.fn() }));
jest.mock('sharetribe-flex-integration-sdk', () => ({ createInstance: () => ({}) }));

const log = require('../log');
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
