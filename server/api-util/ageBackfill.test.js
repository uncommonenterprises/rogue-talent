// RT-FB-03 Fable finding 8: one-off 18+ backfill for already-published models. All Sharetribe and
// Stripe calls are fakes; the DOB never appears (Stripe is reduced to a status word upstream).

jest.mock('../log', () => ({ error: jest.fn(), info: jest.fn(), warn: jest.fn() }));

const log = require('../log');
const { runAgeBackfill } = require('./ageBackfill');

const listing = (id, authorId) => ({
  id: { uuid: id },
  type: 'listing',
  attributes: { state: 'published', publicData: { listingType: 'model-profile' } },
  relationships: { author: { data: { id: { uuid: authorId } } } },
});

// A model whose OWN Stripe relationship is `account` (null = none). `stampedAccount` sits on the
// listing only and must never be used.
const model = (id, { account = `acct_${id}`, metadata = {} } = {}) => ({
  user: {
    id: { uuid: id },
    type: 'user',
    attributes: { state: 'active', profile: { publicData: { userType: 'model' }, metadata } },
    ...(account
      ? { relationships: { stripeAccount: { data: { id: { uuid: `sa-${id}` } } } } }
      : {}),
  },
  included: account
    ? [
        {
          type: 'stripeAccount',
          id: { uuid: `sa-${id}` },
          attributes: { stripeAccountId: account },
        },
      ]
    : [],
});

const makeSdk = (models, listings) => {
  const byId = new Map(models.map(m => [m.user.id.uuid, m]));
  return {
    listings: {
      query: jest.fn(() => Promise.resolve({ data: { data: listings, meta: { totalPages: 1 } } })),
    },
    users: {
      show: jest.fn(({ id }) =>
        byId.has(id)
          ? Promise.resolve({ data: { data: byId.get(id).user, included: byId.get(id).included } })
          : Promise.reject({ status: 404 })
      ),
      updateProfile: jest.fn(() => Promise.resolve({})),
    },
  };
};

const flagsFor = statuses =>
  jest.fn(acct =>
    Promise.resolve(
      statuses[acct] === null
        ? null
        : { charges_enabled: true, payouts_enabled: true, ageStatus: statuses[acct] }
    )
  );

const closeReconcile = () => jest.fn(() => Promise.resolve({ reconciled: true, action: 'close' }));

const setup = () => {
  const models = [
    model('adult'),
    model('minor'),
    model('selfminor'),
    model('nokyc'),
    model('noacct', { account: null }),
    model('down'),
    model('flagged', { metadata: { age_check_failed: true } }),
  ];
  const listings = [
    listing('l1', 'adult'),
    listing('l2', 'minor'),
    listing('l3', 'selfminor'),
    listing('l4', 'nokyc'),
    listing('l5', 'noacct'),
    listing('l6', 'down'),
    listing('l7', 'flagged'),
    listing('l8', 'adult'), // a second listing by the same author is checked once
  ];
  const readFlags = flagsFor({
    acct_adult: 'adult',
    acct_minor: 'under-18',
    acct_selfminor: 'under-18-unverified',
    acct_nokyc: 'kyc-unverified',
    acct_down: null,
  });
  return { sdk: makeSdk(models, listings), readFlags };
};

describe('runAgeBackfill', () => {
  beforeEach(() => log.info.mockClear());

  it('records the outcome and closes everyone who is not a confirmed adult, serially', async () => {
    const { sdk, readFlags } = setup();
    const reconcile = closeReconcile();
    const recordAge = jest.fn(() => Promise.resolve({ written: true }));
    const summary = await runAgeBackfill({
      dryRun: false,
      integrationSdk: sdk,
      readFlags,
      reconcile,
      recordAge,
    });

    expect(reconcile.mock.calls.map(c => c[0].userId)).toEqual([
      'minor',
      'selfminor',
      'nokyc',
      'noacct',
      'down',
      'flagged',
    ]);
    reconcile.mock.calls.forEach(c => expect(c[0]).toMatchObject({ verified: false }));
    // The own account id only; never a Stripe read for someone without one.
    expect(readFlags.mock.calls.map(c => c[0])).toEqual([
      'acct_adult',
      'acct_minor',
      'acct_selfminor',
      'acct_nokyc',
      'acct_down',
    ]);
    expect(recordAge.mock.calls.map(c => [c[0].userId, c[0].ageStatus])).toEqual([
      ['adult', 'adult'],
      ['minor', 'under-18'],
      ['selfminor', 'under-18-unverified'],
      ['nokyc', 'kyc-unverified'],
    ]);
    expect(summary).toMatchObject({
      publishedListings: 8,
      modelsChecked: 7,
      adult: 1,
      under18: 1,
      under18Unverified: 1,
      kycUnverified: 1,
      noOwnStripeAccount: 1,
      stripeUnreadable: 1,
      alreadyFlagged: 1,
      recorded: 4,
      closed: 6,
      wouldClose: 0,
    });
    // Counts only in the log line.
    expect(JSON.stringify(log.info.mock.calls)).not.toMatch(/acct_|selfminor|noacct|flagged/);
  });

  it('dry run: reads and counts, writes nothing', async () => {
    const { sdk, readFlags } = setup();
    const reconcile = closeReconcile();
    const recordAge = jest.fn();
    const summary = await runAgeBackfill({
      dryRun: true,
      integrationSdk: sdk,
      readFlags,
      reconcile,
      recordAge,
    });
    expect(reconcile).not.toHaveBeenCalled();
    expect(recordAge).not.toHaveBeenCalled();
    expect(sdk.users.updateProfile).not.toHaveBeenCalled();
    expect(summary).toMatchObject({ dryRun: true, wouldClose: 6, closed: 0, recorded: 0 });
  });

  it('is idempotent: a second run repeats only no-op closes', async () => {
    const { sdk, readFlags } = setup();
    const noop = jest.fn(() => Promise.resolve({ reconciled: false, action: null }));
    const summary = await runAgeBackfill({
      dryRun: false,
      integrationSdk: sdk,
      readFlags,
      reconcile: noop,
      recordAge: jest.fn(() => Promise.resolve({ written: false })),
    });
    expect(summary).toMatchObject({ closed: 0, closeFailed: 0, recorded: 0 });
  });

  it('runs each model inside the per-user lock, and one failure never stops the run', async () => {
    const { sdk, readFlags } = setup();
    sdk.users.show.mockImplementationOnce(() => Promise.reject({ status: 500 }));
    const lock = jest.fn((key, fn) => fn());
    const summary = await runAgeBackfill({
      dryRun: false,
      integrationSdk: sdk,
      readFlags,
      reconcile: closeReconcile(),
      recordAge: jest.fn(() => Promise.resolve({})),
      lock,
    });
    expect(lock).toHaveBeenCalledTimes(7);
    expect(summary.errors).toBe(1);
    expect(summary.modelsChecked).toBe(6);
  });

  it('RT-FB-03 recheck: defaults to a dry run; only an explicit dryRun: false writes', async () => {
    for (const dryRun of [undefined, 'false', 0, null]) {
      const { sdk, readFlags } = setup();
      const reconcile = closeReconcile();
      const recordAge = jest.fn();
      const summary = await runAgeBackfill({
        ...(dryRun === undefined ? {} : { dryRun }),
        integrationSdk: sdk,
        readFlags,
        reconcile,
        recordAge,
      });
      expect(summary.dryRun).toBe(true);
      expect(reconcile).not.toHaveBeenCalled();
      expect(recordAge).not.toHaveBeenCalled();
      expect(sdk.users.updateProfile).not.toHaveBeenCalled();
    }
  });

  it('is inactive without Integration credentials', async () => {
    const summary = await runAgeBackfill({ integrationSdk: null });
    expect(summary).toMatchObject({ configured: false, reason: 'not-configured' });
  });
});
