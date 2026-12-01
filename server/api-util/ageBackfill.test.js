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

// RT-FB-03 recheck (N1): the sweep closes unconfirmed models every 10 minutes, so by the time the
// backfill runs their profiles are CLOSED. The backfill scans closed profiles too and re-opens
// only those the 18+ check closed (operator-only marker), only for a confirmed adult who is
// otherwise eligible.
describe('runAgeBackfill: closed profiles (N1)', () => {
  const FLAG = 'REACT_APP_ACCOUNT_STATUS_FLOW_ENABLED';
  const original = process.env[FLAG];
  beforeEach(() => {
    process.env[FLAG] = 'true';
  });
  afterAll(() => {
    if (original === undefined) {
      delete process.env[FLAG];
    } else {
      process.env[FLAG] = original;
    }
  });

  const MARK = { ageCheckClosedAt: '2026-12-01T09:00:00.000Z' };
  const closedListing = (id, authorId, metadata = {}) => ({
    id: { uuid: id },
    type: 'listing',
    attributes: { state: 'closed', publicData: { listingType: 'model-profile' }, metadata },
    relationships: { author: { data: { id: { uuid: authorId } } } },
  });
  const APPROVED = { reviewDecision: 'approved' };
  const COMPLETE_ADULT = { charges_enabled: true, payouts_enabled: true, ageStatus: 'adult' };

  // A stateful listings fake for show/open/update, on top of makeSdk.
  const withListingStore = (sdk, listings) => {
    const store = new Map(listings.map(l => [l.id.uuid, JSON.parse(JSON.stringify(l))]));
    sdk.store = store;
    sdk.listings.show = jest.fn(({ id }) => Promise.resolve({ data: { data: store.get(id) } }));
    sdk.listings.open = jest.fn(({ id }) => {
      store.get(id).attributes.state = 'published';
      return Promise.resolve({});
    });
    sdk.listings.update = jest.fn(({ id, metadata }) => {
      const attrs = store.get(id).attributes;
      attrs.metadata = { ...(attrs.metadata || {}), ...metadata };
      return Promise.resolve({});
    });
    return sdk;
  };

  const runReal = (sdk, readFlags, extra = {}) =>
    runAgeBackfill({
      dryRun: false,
      integrationSdk: sdk,
      readFlags,
      reconcile: closeReconcile(),
      recordAge: jest.fn(() => Promise.resolve({ written: true })),
      ...extra,
    });

  it('scans published AND closed model profiles', async () => {
    const sdk = makeSdk([], []);
    await runAgeBackfill({ integrationSdk: sdk });
    expect(sdk.listings.query).toHaveBeenCalledWith(
      expect.objectContaining({ pub_listingType: 'model-profile', states: 'published,closed' })
    );
  });

  it('re-opens a profile the age check closed, for an approved, complete, confirmed adult', async () => {
    const listings = [closedListing('l1', 'adult', MARK)];
    const sdk = withListingStore(
      makeSdk([model('adult', { metadata: APPROVED })], listings),
      listings
    );
    const readFlags = jest.fn(() => Promise.resolve(COMPLETE_ADULT));
    const summary = await runReal(sdk, readFlags);

    expect(readFlags).toHaveBeenCalledTimes(1); // the assessment reuses the read
    // The 18+ flag is recorded BEFORE the re-open (the normal assessment).
    expect(sdk.users.updateProfile).toHaveBeenCalledWith({
      id: 'adult',
      metadata: expect.objectContaining({ age_verified_18plus: true }),
    });
    expect(sdk.listings.open).toHaveBeenCalledWith({ id: 'l1' });
    expect(sdk.store.get('l1').attributes.state).toBe('published');
    expect(sdk.store.get('l1').attributes.metadata.ageCheckClosedAt).toBeNull();
    expect(summary).toMatchObject({
      closedListings: 1,
      ageClosedListings: 1,
      adult: 1,
      reopened: 1,
      reopenNotEligible: 0,
      closedNotByAgeCheck: 0,
    });
  });

  it('never re-opens a closed profile WITHOUT the marker (closed by the model or a reviewer); counts it', async () => {
    const listings = [closedListing('l1', 'adult')];
    const sdk = withListingStore(
      makeSdk([model('adult', { metadata: APPROVED })], listings),
      listings
    );
    const summary = await runReal(sdk, jest.fn(() => Promise.resolve(COMPLETE_ADULT)));
    expect(sdk.listings.open).not.toHaveBeenCalled();
    expect(sdk.store.get('l1').attributes.state).toBe('closed');
    expect(summary).toMatchObject({ closedNotByAgeCheck: 1, reopened: 0 });
  });

  it('does not re-open for an adult who is otherwise not eligible', async () => {
    const cases = [
      ['no decision', {}, COMPLETE_ADULT],
      ['declined', { reviewDecision: 'declined' }, COMPLETE_ADULT],
      ['held', { ...APPROVED, reviewHold: true }, COMPLETE_ADULT],
      ['Stripe incomplete', APPROVED, { ...COMPLETE_ADULT, payouts_enabled: false }],
    ];
    for (const [, metadata, flags] of cases) {
      const listings = [closedListing('l1', 'adult', MARK)];
      const sdk = withListingStore(makeSdk([model('adult', { metadata })], listings), listings);
      const summary = await runReal(sdk, jest.fn(() => Promise.resolve(flags)));
      expect(sdk.listings.open).not.toHaveBeenCalled();
      expect(summary).toMatchObject({ reopened: 0, reopenNotEligible: 1 });
    }
  });

  it('does not re-open when the 18+ flag cannot be recorded (N2)', async () => {
    const listings = [closedListing('l1', 'adult', MARK)];
    const sdk = withListingStore(
      makeSdk([model('adult', { metadata: APPROVED })], listings),
      listings
    );
    sdk.users.updateProfile.mockImplementation(() => Promise.reject(new Error('write failed')));
    const summary = await runReal(sdk, jest.fn(() => Promise.resolve(COMPLETE_ADULT)));
    expect(sdk.listings.open).not.toHaveBeenCalled();
    expect(summary).toMatchObject({ reopened: 0, reopenNotEligible: 1 });
  });

  it('re-reads the listing in the lock: no re-open if it is no longer closed or no longer marked', async () => {
    for (const change of [
      l => {
        l.attributes.state = 'published';
      },
      l => {
        l.attributes.metadata = {};
      },
    ]) {
      const listings = [closedListing('l1', 'adult', MARK)];
      const sdk = withListingStore(
        makeSdk([model('adult', { metadata: APPROVED })], listings),
        listings
      );
      change(sdk.store.get('l1'));
      const summary = await runReal(sdk, jest.fn(() => Promise.resolve(COMPLETE_ADULT)));
      expect(sdk.listings.open).not.toHaveBeenCalled();
      expect(summary.reopened).toBe(0);
    }
  });

  it('a marked closed profile of someone not confirmed adult stays closed; flags and alerts still recorded', async () => {
    const listings = [closedListing('l1', 'minor', MARK)];
    const sdk = withListingStore(
      makeSdk([model('minor', { metadata: APPROVED })], listings),
      listings
    );
    const recordAge = jest.fn(() => Promise.resolve({ written: true }));
    const reconcile = closeReconcile();
    const summary = await runReal(
      sdk,
      jest.fn(() => Promise.resolve({ ...COMPLETE_ADULT, ageStatus: 'under-18' })),
      { recordAge, reconcile }
    );
    expect(recordAge).toHaveBeenCalledWith(expect.objectContaining({ ageStatus: 'under-18' }));
    expect(reconcile).not.toHaveBeenCalled(); // nothing published to close
    expect(sdk.listings.open).not.toHaveBeenCalled();
    expect(summary).toMatchObject({ under18: 1, reopened: 0, closed: 0 });
  });

  it('a close by the backfill marks the listing as closed by the age check', async () => {
    const listings = [listing('l1', 'nokyc')];
    const sdk = withListingStore(makeSdk([model('nokyc')], listings), listings);
    const reconcile = jest.fn(() =>
      Promise.resolve({ reconciled: true, action: 'close', listingId: 'l1' })
    );
    const summary = await runReal(
      sdk,
      jest.fn(() => Promise.resolve({ ...COMPLETE_ADULT, ageStatus: 'kyc-unverified' })),
      { reconcile, now: () => new Date('2026-12-01T10:00:00Z') }
    );
    expect(sdk.listings.update).toHaveBeenCalledWith({
      id: 'l1',
      metadata: { ageCheckClosedAt: '2026-12-01T10:00:00.000Z' },
    });
    expect(summary).toMatchObject({ closed: 1, ageClosedMarked: 1 });
  });

  it('dry run: counts what it would re-open and writes nothing', async () => {
    const listings = [
      closedListing('l1', 'adult', MARK),
      closedListing('l2', 'other', MARK),
      closedListing('l3', 'third'),
    ];
    const sdk = withListingStore(
      makeSdk(
        [
          model('adult', { metadata: APPROVED }),
          model('other'),
          model('third', { metadata: APPROVED }),
        ],
        listings
      ),
      listings
    );
    const summary = await runAgeBackfill({
      integrationSdk: sdk,
      readFlags: jest.fn(() => Promise.resolve(COMPLETE_ADULT)),
      reconcile: closeReconcile(),
    });
    expect(sdk.listings.open).not.toHaveBeenCalled();
    expect(sdk.listings.update).not.toHaveBeenCalled();
    expect(sdk.users.updateProfile).not.toHaveBeenCalled();
    expect(summary).toMatchObject({
      dryRun: true,
      wouldReopen: 1,
      reopenNotEligible: 1,
      closedNotByAgeCheck: 1,
      reopened: 0,
    });
  });
});
