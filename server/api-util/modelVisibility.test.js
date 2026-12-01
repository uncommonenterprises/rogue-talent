// Account-status Step 2 — reconcile core tests.
//
// Covers: the Verified predicate, the idempotent transition decision, the fail-safe
// reconcile (env-gated + never-throws), the Connect account→user mapping, and the
// end-to-end reconcileFromConnectEvent path. The Integration SDK is mocked.

const mockSdk = {
  listings: {
    query: jest.fn(),
    approve: jest.fn(),
    open: jest.fn(),
    close: jest.fn(),
    update: jest.fn(),
  },
  users: {
    show: jest.fn(),
    updateProfile: jest.fn(),
  },
};
const mockAlert = jest.fn();

jest.mock('sharetribe-flex-integration-sdk', () => ({
  createInstance: () => mockSdk,
}));
jest.mock('../log', () => ({ error: jest.fn(), info: jest.fn(), warn: jest.fn() }));
jest.mock('./safeguardingAlert', () => ({
  ...jest.requireActual('./safeguardingAlert'),
  sendSafeguardingAlert: (...args) => mockAlert(...args),
}));
// Fable finding 4: the fresh Stripe read every publish depends on. Default: complete + adult.
const mockReadFlags = jest.fn();
jest.mock('./stripeConnectStatus', () => ({
  ...jest.requireActual('./stripeConnectStatus'),
  getStripeAccountFlags: (...args) => mockReadFlags(...args),
}));
const FRESH_ADULT = { charges_enabled: true, payouts_enabled: true, ageStatus: 'adult' };

// RT-FB-03 Fable 1: a users.show response (include stripeAccount) for a user whose OWN connected
// account is `accountId`, from a plain { data: { data: user } } response.
const withOwnAccount = (res, accountId = 'acct_1') => ({
  data: {
    data: {
      ...res.data.data,
      relationships: { stripeAccount: { data: { id: { uuid: 'sa-1' } } } },
    },
    included: [
      { type: 'stripeAccount', id: { uuid: 'sa-1' }, attributes: { stripeAccountId: accountId } },
    ],
  },
});

// RT-FB-03: a Stripe-verified individual well over 18 (what a Verified model's account has).
const ADULT_KYC = {
  individual: { dob: { day: 1, month: 1, year: 1990 }, verification: { status: 'verified' } },
};

// Creds must be present before the first getIntegrationSdk() call (lazy + cached).
beforeAll(() => {
  process.env.SHARETRIBE_INTEGRATION_CLIENT_ID = 'test-id';
  process.env.SHARETRIBE_INTEGRATION_CLIENT_SECRET = 'test-secret';
});

const {
  computeModelVerified,
  assessModelForReconcile,
  recordModelAgeOutcome,
  decideTransition,
  reconcileModelListingVisibility,
  reconcileFromConnectEvent,
  resolveUserIdFromConnectEvent,
  resolveUserForConnectAccount,
  findListingByStripeAccountId,
  STRIPE_ACCOUNT_ID_PUBLIC_DATA_KEY,
} = require('./modelVisibility');

// A listings.query response wrapping one model-profile listing. `publicData` and
// `authorId` are optional overrides (authorId adds the author relationship the webhook
// listing-lookup path reads).
const modelListing = (state, { publicData = {}, authorId = null } = {}) => ({
  data: {
    data: [
      {
        id: { uuid: 'listing-1' },
        attributes: {
          state,
          publicData: { listingType: 'model-profile', ...publicData },
        },
        ...(authorId ? { relationships: { author: { data: { id: { uuid: authorId } } } } } : {}),
      },
    ],
  },
});

beforeEach(() => {
  mockSdk.listings.query.mockReset();
  mockSdk.listings.approve.mockReset().mockResolvedValue({});
  mockSdk.listings.open.mockReset().mockResolvedValue({});
  mockSdk.listings.close.mockReset().mockResolvedValue({});
  mockSdk.listings.update.mockReset().mockResolvedValue({});
  mockSdk.users.show.mockReset();
  mockSdk.users.updateProfile.mockReset().mockResolvedValue({});
  mockAlert.mockReset().mockResolvedValue(true);
  mockReadFlags.mockReset().mockResolvedValue(FRESH_ADULT);
});

// ---- computeModelVerified ----------------------------------------------------

describe('computeModelVerified', () => {
  it('is true only when active AND both Stripe flags are true (and confirmed 18+)', () => {
    expect(
      computeModelVerified({
        userState: 'active',
        stripeAccountData: { charges_enabled: true, payouts_enabled: true, ...ADULT_KYC },
      })
    ).toBe(true);
  });
  it('is false when either Stripe flag is missing', () => {
    expect(
      computeModelVerified({
        userState: 'active',
        stripeAccountData: { charges_enabled: true, payouts_enabled: false },
      })
    ).toBe(false);
  });
  it('is false when the user is not active (Gate A not passed)', () => {
    expect(
      computeModelVerified({
        userState: 'pending-approval',
        stripeAccountData: { charges_enabled: true, payouts_enabled: true },
      })
    ).toBe(false);
  });
  it('is false with missing inputs', () => {
    expect(computeModelVerified()).toBe(false);
    expect(computeModelVerified({ userState: 'active' })).toBe(false);
  });
});

// ---- decideTransition (idempotent) -------------------------------------------

describe('decideTransition', () => {
  it('verified: pendingApproval → approve, closed → open, else no-op', () => {
    expect(decideTransition('pendingApproval', true)).toBe('approve');
    expect(decideTransition('closed', true)).toBe('open');
    expect(decideTransition('published', true)).toBe(null);
    expect(decideTransition('draft', true)).toBe(null);
  });
  it('not verified: published → close, else no-op', () => {
    expect(decideTransition('published', false)).toBe('close');
    expect(decideTransition('pendingApproval', false)).toBe(null);
    expect(decideTransition('closed', false)).toBe(null);
    expect(decideTransition('draft', false)).toBe(null);
  });
});

// ---- reconcileModelListingVisibility -----------------------------------------

describe('reconcileModelListingVisibility', () => {
  it('publishes a pendingApproval listing when Verified (approve)', async () => {
    mockSdk.listings.query.mockResolvedValue(modelListing('pendingApproval'));
    const result = await reconcileModelListingVisibility({ userId: 'u1', verified: true });
    expect(mockSdk.listings.approve).toHaveBeenCalledWith({ id: 'listing-1' });
    expect(result).toMatchObject({ reconciled: true, action: 'approve', to: 'published' });
  });

  it('reopens a closed listing when re-Verified (open)', async () => {
    mockSdk.listings.query.mockResolvedValue(modelListing('closed'));
    const result = await reconcileModelListingVisibility({ userId: 'u1', verified: true });
    expect(mockSdk.listings.open).toHaveBeenCalledWith({ id: 'listing-1' });
    expect(result).toMatchObject({ reconciled: true, action: 'open' });
  });

  it('RT-FB-03 recheck (N1): re-opening clears the "closed by the 18+ check" marker', async () => {
    const closed = modelListing('closed');
    closed.data.data[0].attributes.metadata = { ageCheckClosedAt: '2026-12-01T09:00:00.000Z' };
    mockSdk.listings.query.mockResolvedValue(closed);
    const result = await reconcileModelListingVisibility({ userId: 'u1', verified: true });
    expect(result).toMatchObject({ reconciled: true, action: 'open' });
    expect(mockSdk.listings.update).toHaveBeenCalledWith({
      id: 'listing-1',
      metadata: { ageCheckClosedAt: null },
    });
  });

  it('RT-FB-03 recheck (N1): a close or an unmarked open writes no marker', async () => {
    mockSdk.listings.query.mockResolvedValue(modelListing('closed'));
    await reconcileModelListingVisibility({ userId: 'u1', verified: true });
    mockSdk.listings.query.mockResolvedValue(modelListing('published'));
    await reconcileModelListingVisibility({ userId: 'u1', verified: false });
    expect(mockSdk.listings.update).not.toHaveBeenCalled();
  });

  it('hides a published listing on the live-lapse (close)', async () => {
    mockSdk.listings.query.mockResolvedValue(modelListing('published'));
    const result = await reconcileModelListingVisibility({ userId: 'u1', verified: false });
    expect(mockSdk.listings.close).toHaveBeenCalledWith({ id: 'listing-1' });
    expect(result).toMatchObject({ reconciled: true, action: 'close', to: 'closed' });
  });

  it('is idempotent: no write when already in the correct state', async () => {
    mockSdk.listings.query.mockResolvedValue(modelListing('published'));
    const result = await reconcileModelListingVisibility({ userId: 'u1', verified: true });
    expect(mockSdk.listings.approve).not.toHaveBeenCalled();
    expect(mockSdk.listings.open).not.toHaveBeenCalled();
    expect(mockSdk.listings.close).not.toHaveBeenCalled();
    expect(result).toMatchObject({ reconciled: false, action: null });
  });

  it('never publishes a still-not-verified pendingApproval listing', async () => {
    mockSdk.listings.query.mockResolvedValue(modelListing('pendingApproval'));
    const result = await reconcileModelListingVisibility({ userId: 'u1', verified: false });
    expect(mockSdk.listings.approve).not.toHaveBeenCalled();
    expect(result.reconciled).toBe(false);
  });

  it('skips when the model has no listing', async () => {
    mockSdk.listings.query.mockResolvedValue({ data: { data: [] } });
    const result = await reconcileModelListingVisibility({ userId: 'u1', verified: true });
    expect(result).toMatchObject({ skipped: true, why: 'no-listing' });
  });

  it('skips when no userId is provided', async () => {
    const result = await reconcileModelListingVisibility({ verified: true });
    expect(result).toMatchObject({ skipped: true, why: 'no-user-id' });
    expect(mockSdk.listings.query).not.toHaveBeenCalled();
  });

  it('is fail-safe: a query error resolves (never throws) with why=error', async () => {
    mockSdk.listings.query.mockRejectedValue(new Error('integration down'));
    const result = await reconcileModelListingVisibility({ userId: 'u1', verified: true });
    expect(result).toMatchObject({ reconciled: false, why: 'error' });
  });
});

// ---- stamping the acct→listing link (idempotent) -----------------------------

describe('reconcileModelListingVisibility — Stripe account id stamping', () => {
  it('stamps stripeAccountId onto the listing when missing', async () => {
    mockSdk.listings.query.mockResolvedValue(modelListing('published'));
    const result = await reconcileModelListingVisibility({
      userId: 'u1',
      verified: true,
      stripeAccountId: 'acct_123',
    });
    expect(mockSdk.listings.update).toHaveBeenCalledWith({
      id: 'listing-1',
      publicData: { [STRIPE_ACCOUNT_ID_PUBLIC_DATA_KEY]: 'acct_123' },
    });
    expect(result.stamped).toBe(true);
  });

  it('re-stamps when the stored id has changed', async () => {
    mockSdk.listings.query.mockResolvedValue(
      modelListing('published', { publicData: { stripeAccountId: 'acct_OLD' } })
    );
    const result = await reconcileModelListingVisibility({
      userId: 'u1',
      verified: true,
      stripeAccountId: 'acct_NEW',
    });
    expect(mockSdk.listings.update).toHaveBeenCalledWith({
      id: 'listing-1',
      publicData: { [STRIPE_ACCOUNT_ID_PUBLIC_DATA_KEY]: 'acct_NEW' },
    });
    expect(result.stamped).toBe(true);
  });

  it('is idempotent: no update when the id is already stamped', async () => {
    mockSdk.listings.query.mockResolvedValue(
      modelListing('published', { publicData: { stripeAccountId: 'acct_123' } })
    );
    const result = await reconcileModelListingVisibility({
      userId: 'u1',
      verified: true,
      stripeAccountId: 'acct_123',
    });
    expect(mockSdk.listings.update).not.toHaveBeenCalled();
    expect(result.stamped).toBe(false);
  });

  it('does not stamp when no stripeAccountId is supplied', async () => {
    mockSdk.listings.query.mockResolvedValue(modelListing('published'));
    await reconcileModelListingVisibility({ userId: 'u1', verified: true });
    expect(mockSdk.listings.update).not.toHaveBeenCalled();
  });

  it('still applies the visibility transition even if stamping fails', async () => {
    mockSdk.listings.query.mockResolvedValue(modelListing('published'));
    mockSdk.listings.update.mockRejectedValue(new Error('update failed'));
    const result = await reconcileModelListingVisibility({
      userId: 'u1',
      verified: false, // published + not verified → must still close
      stripeAccountId: 'acct_123',
    });
    expect(mockSdk.listings.close).toHaveBeenCalledWith({ id: 'listing-1' });
    expect(result).toMatchObject({ reconciled: true, action: 'close', stamped: false });
  });
});

// ---- acct → user resolution via the listing link -----------------------------

describe('findListingByStripeAccountId / resolveUserForConnectAccount', () => {
  it('queries listings by pub_stripeAccountId', async () => {
    mockSdk.listings.query.mockResolvedValue(modelListing('published', { authorId: 'u1' }));
    await findListingByStripeAccountId(mockSdk, 'acct_123');
    expect(mockSdk.listings.query).toHaveBeenCalledWith({ pub_stripeAccountId: 'acct_123' });
  });

  // RT-FB-03 Fable finding 1: candidates are confirmed against the user's OWN Stripe account.
  const userOwning = (id, accountId) =>
    withOwnAccount(
      { data: { data: { id: { uuid: id }, attributes: { state: 'active' } } } },
      accountId
    );

  it('resolves the listing author when their own Stripe account is the event account', async () => {
    mockSdk.listings.query.mockResolvedValue(modelListing('published', { authorId: 'u1' }));
    mockSdk.users.show.mockResolvedValue(userOwning('u1', 'acct_123'));
    const result = await resolveUserForConnectAccount(
      mockSdk,
      { data: { object: { metadata: {} } } },
      'acct_123'
    );
    expect(mockSdk.listings.query).toHaveBeenCalledWith({
      pub_stripeAccountId: 'acct_123',
      include: ['author'],
    });
    expect(mockSdk.users.show).toHaveBeenCalledWith({ id: 'u1', include: ['stripeAccount'] });
    expect(result).toMatchObject({ userId: 'u1', via: 'listing' });
  });

  it('a spoofed stamp (author owns a different account, or none) resolves to nobody', async () => {
    mockSdk.listings.query.mockResolvedValue(modelListing('published', { authorId: 'attacker' }));
    mockSdk.users.show.mockResolvedValueOnce(userOwning('attacker', 'acct_attacker'));
    const differentAccount = await resolveUserForConnectAccount(
      mockSdk,
      { data: { object: { metadata: {} } } },
      'acct_victim'
    );
    expect(differentAccount).toMatchObject({ userId: null, rejected: 1 });

    mockSdk.users.show.mockResolvedValueOnce({
      data: { data: { id: { uuid: 'attacker' }, attributes: {} }, included: [] },
    });
    const noAccount = await resolveUserForConnectAccount(
      mockSdk,
      { data: { object: { metadata: {} } } },
      'acct_victim'
    );
    expect(noAccount).toMatchObject({ userId: null, rejected: 1 });
  });

  it('two listings claim one account: only the real owner is chosen', async () => {
    mockSdk.listings.query.mockResolvedValue({
      data: {
        data: [
          {
            id: { uuid: 'l-a' },
            relationships: { author: { data: { id: { uuid: 'attacker' } } } },
          },
          { id: { uuid: 'l-v' }, relationships: { author: { data: { id: { uuid: 'victim' } } } } },
        ],
      },
    });
    mockSdk.users.show.mockImplementation(({ id }) =>
      Promise.resolve(
        id === 'victim' ? userOwning('victim', 'acct_v') : userOwning('attacker', 'acct_a')
      )
    );
    const result = await resolveUserForConnectAccount(
      mockSdk,
      { data: { object: { metadata: {} } } },
      'acct_v'
    );
    expect(result).toMatchObject({ userId: 'victim', via: 'listing', rejected: 1 });
  });

  it('falls back to the metadata candidate, still checked against their own account', async () => {
    mockSdk.listings.query.mockResolvedValue({ data: { data: [] } });
    mockSdk.users.show.mockResolvedValue(userOwning('u9', 'acct_123'));
    const result = await resolveUserForConnectAccount(
      mockSdk,
      { data: { object: { metadata: { 'sharetribe-user-id': 'u9' } } } },
      'acct_123'
    );
    expect(result).toMatchObject({ userId: 'u9', via: 'metadata' });
  });

  it('a listing query error still tries the metadata candidate', async () => {
    mockSdk.listings.query.mockRejectedValue(new Error('integration down'));
    mockSdk.users.show.mockResolvedValue(userOwning('u7', 'acct_other'));
    const result = await resolveUserForConnectAccount(
      mockSdk,
      { data: { object: { metadata: { user_id: 'u7' } } } },
      'acct_123'
    );
    expect(result).toMatchObject({ userId: null, rejected: 1 });
  });
});

// ---- Connect event mapping + end-to-end --------------------------------------

describe('resolveUserIdFromConnectEvent', () => {
  it('reads a user id from known metadata keys', () => {
    expect(
      resolveUserIdFromConnectEvent({
        data: { object: { metadata: { 'sharetribe-user-id': 'u9' } } },
      })
    ).toBe('u9');
    expect(
      resolveUserIdFromConnectEvent({ data: { object: { metadata: { user_id: 'u7' } } } })
    ).toBe('u7');
  });
  it('returns null when no known key is present', () => {
    expect(resolveUserIdFromConnectEvent({ data: { object: { metadata: {} } } })).toBe(null);
    expect(resolveUserIdFromConnectEvent({})).toBe(null);
  });
});

describe('reconcileFromConnectEvent', () => {
  const activeModel = {
    data: {
      data: { attributes: { state: 'active', profile: { publicData: { userType: 'model' } } } },
    },
  };

  it('skips when no stamped listing exists and metadata has no user id', async () => {
    mockSdk.listings.query.mockResolvedValue({ data: { data: [] } });
    const result = await reconcileFromConnectEvent({
      account: 'acct_1',
      data: { object: { metadata: {}, charges_enabled: true, payouts_enabled: true } },
    });
    expect(result).toMatchObject({ skipped: true, why: 'no-user-mapping' });
  });

  it('resolves the model via the listing link (primary) and publishes when Verified', async () => {
    // The listing carries the author (u1) and its stamped account id; no metadata needed.
    mockSdk.listings.query.mockResolvedValue(
      modelListing('pendingApproval', {
        authorId: 'u1',
        publicData: { stripeAccountId: 'acct_1' },
      })
    );
    mockSdk.users.show.mockResolvedValue(withOwnAccount(activeModel));
    const result = await reconcileFromConnectEvent({
      account: 'acct_1',
      data: {
        object: { metadata: {}, charges_enabled: true, payouts_enabled: true, ...ADULT_KYC },
      },
    });
    // Resolved without any Stripe metadata: the listing nominated u1 and u1's own Stripe
    // relationship confirmed they own acct_1.
    expect(mockSdk.listings.query).toHaveBeenCalledWith({
      pub_stripeAccountId: 'acct_1',
      include: ['author'],
    });
    expect(mockSdk.users.show).toHaveBeenCalledWith({ id: 'u1', include: ['stripeAccount'] });
    expect(mockSdk.listings.approve).toHaveBeenCalledWith({ id: 'listing-1' });
    expect(result).toMatchObject({ reconciled: true, action: 'approve' });
  });

  it('hides a published listing when the event shows Stripe lapsed', async () => {
    mockSdk.listings.query.mockResolvedValue(
      modelListing('published', { authorId: 'u1', publicData: { stripeAccountId: 'acct_1' } })
    );
    mockSdk.users.show.mockResolvedValue(withOwnAccount(activeModel));
    const result = await reconcileFromConnectEvent({
      account: 'acct_1',
      data: { object: { metadata: {}, charges_enabled: false, payouts_enabled: false } },
    });
    expect(mockSdk.listings.close).toHaveBeenCalledWith({ id: 'listing-1' });
    expect(result).toMatchObject({ reconciled: true, action: 'close' });
  });

  it('falls back to metadata when the listing is not yet stamped', async () => {
    // No listing matches the account id → metadata carries the user id (legacy fallback).
    mockSdk.listings.query
      .mockResolvedValueOnce({ data: { data: [] } }) // findListingByStripeAccountId → miss
      .mockResolvedValueOnce(modelListing('pendingApproval', { authorId: 'u1' })); // findModelListing
    mockSdk.users.show.mockResolvedValue(withOwnAccount(activeModel));
    const result = await reconcileFromConnectEvent({
      account: 'acct_1',
      data: {
        object: {
          metadata: { 'sharetribe-user-id': 'u1' },
          charges_enabled: true,
          payouts_enabled: true,
          ...ADULT_KYC,
        },
      },
    });
    expect(mockSdk.listings.approve).toHaveBeenCalledWith({ id: 'listing-1' });
    expect(result).toMatchObject({ reconciled: true, action: 'approve' });
  });

  const userWithType = userType => ({
    data: { data: { attributes: { state: 'active', profile: { publicData: { userType } } } } },
  });

  it('is a no-op for a user with no model listing (e.g. a client)', async () => {
    mockSdk.listings.query.mockResolvedValue({ data: { data: [] } });
    mockSdk.users.show.mockResolvedValue(withOwnAccount(userWithType('client')));
    const result = await reconcileFromConnectEvent({
      account: 'acct_1',
      data: {
        object: { metadata: { user_id: 'c1' }, charges_enabled: true, payouts_enabled: true },
      },
    });
    expect(result).toMatchObject({ skipped: true, why: 'no-listing' });
    expect(mockSdk.listings.approve).not.toHaveBeenCalled();
    expect(mockSdk.listings.open).not.toHaveBeenCalled();
    expect(mockSdk.listings.close).not.toHaveBeenCalled();
  });

  it('still hides the listing of a model who set their userType to something else', async () => {
    // userType is user-writable: it must not stop a Stripe lapse from hiding the profile.
    mockSdk.listings.query.mockResolvedValue(
      modelListing('published', { authorId: 'u1', publicData: { stripeAccountId: 'acct_1' } })
    );
    mockSdk.users.show.mockResolvedValue(withOwnAccount(userWithType('client')));
    const result = await reconcileFromConnectEvent({
      account: 'acct_1',
      data: { object: { metadata: {}, charges_enabled: false, payouts_enabled: false } },
    });
    expect(mockSdk.listings.close).toHaveBeenCalledWith({ id: 'listing-1' });
    expect(result).toMatchObject({ reconciled: true, action: 'close' });
  });
});

// ---- Gate A amendment 30/09/2026: review decision ----------------------------
//
// With REACT_APP_ACCOUNT_STATUS_FLOW_ENABLED on, Gate A is the operator-set metadata
// reviewDecision === 'approved' (plus user state active). An unapproved but fully
// Stripe-verified model must never be published.

describe('Gate A review decision (flag ON)', () => {
  const FLAG = 'REACT_APP_ACCOUNT_STATUS_FLOW_ENABLED';
  const original = process.env[FLAG];
  beforeEach(() => {
    process.env[FLAG] = 'true';
  });
  afterEach(() => {
    if (original === undefined) {
      delete process.env[FLAG];
    } else {
      process.env[FLAG] = original;
    }
  });

  const stripeComplete = { charges_enabled: true, payouts_enabled: true, ...ADULT_KYC };
  const modelUser = metadata => ({
    data: {
      data: {
        attributes: { state: 'active', profile: { publicData: { userType: 'model' }, metadata } },
      },
    },
  });

  it('computeModelVerified: active + Stripe complete but NO decision is not Verified', () => {
    expect(computeModelVerified({ userState: 'active', stripeAccountData: stripeComplete })).toBe(
      false
    );
    expect(
      computeModelVerified({
        userState: 'active',
        reviewDecision: null,
        stripeAccountData: stripeComplete,
      })
    ).toBe(false);
  });

  it('computeModelVerified: declined is not Verified, even with Stripe complete', () => {
    expect(
      computeModelVerified({
        userState: 'active',
        reviewDecision: 'declined',
        stripeAccountData: stripeComplete,
      })
    ).toBe(false);
  });

  it('computeModelVerified: approved + active + Stripe complete is Verified', () => {
    expect(
      computeModelVerified({
        userState: 'active',
        reviewDecision: 'approved',
        stripeAccountData: stripeComplete,
      })
    ).toBe(true);
  });

  it('computeModelVerified: approved but Stripe incomplete, or banned, is not Verified', () => {
    expect(
      computeModelVerified({
        userState: 'active',
        reviewDecision: 'approved',
        stripeAccountData: { charges_enabled: true, payouts_enabled: false },
      })
    ).toBe(false);
    expect(
      computeModelVerified({
        userState: 'banned',
        reviewDecision: 'approved',
        stripeAccountData: stripeComplete,
      })
    ).toBe(false);
  });

  it('flag OFF keeps the pre-amendment rule (active + Stripe), decision ignored', () => {
    expect(
      computeModelVerified({
        userState: 'active',
        stripeAccountData: stripeComplete,
        flowEnabled: false,
      })
    ).toBe(true);
  });

  it('Connect webhook: an unapproved, Stripe-verified model is NOT published', async () => {
    mockSdk.listings.query.mockResolvedValue(
      modelListing('pendingApproval', {
        authorId: 'u1',
        publicData: { stripeAccountId: 'acct_1' },
      })
    );
    mockSdk.users.show.mockResolvedValue(withOwnAccount(modelUser({})));
    const result = await reconcileFromConnectEvent({
      account: 'acct_1',
      data: { object: { metadata: {}, ...stripeComplete } },
    });
    expect(mockSdk.listings.approve).not.toHaveBeenCalled();
    expect(mockSdk.listings.open).not.toHaveBeenCalled();
    expect(result).toMatchObject({ reconciled: false, verified: false });
  });

  it('Connect webhook: a declined model that was published is hidden (closed)', async () => {
    mockSdk.listings.query.mockResolvedValue(
      modelListing('published', { authorId: 'u1', publicData: { stripeAccountId: 'acct_1' } })
    );
    mockSdk.users.show.mockResolvedValue(withOwnAccount(modelUser({ reviewDecision: 'declined' })));
    const result = await reconcileFromConnectEvent({
      account: 'acct_1',
      data: { object: { metadata: {}, ...stripeComplete } },
    });
    expect(mockSdk.listings.close).toHaveBeenCalledWith({ id: 'listing-1' });
    expect(result).toMatchObject({ reconciled: true, action: 'close' });
  });

  it('Connect webhook: an approved, Stripe-verified model is published', async () => {
    mockSdk.listings.query.mockResolvedValue(
      modelListing('pendingApproval', {
        authorId: 'u1',
        publicData: { stripeAccountId: 'acct_1' },
      })
    );
    mockSdk.users.show.mockResolvedValue(withOwnAccount(modelUser({ reviewDecision: 'approved' })));
    const result = await reconcileFromConnectEvent({
      account: 'acct_1',
      data: { object: { metadata: {}, ...stripeComplete } },
    });
    expect(mockSdk.listings.approve).toHaveBeenCalledWith({ id: 'listing-1' });
    expect(result).toMatchObject({ reconciled: true, action: 'approve' });
  });
});

// ---- RT-FB-03: the 18+ check on the Stripe-verified DOB ----------------------------

describe('RT-FB-03 model 18+ check (fails closed)', () => {
  const FLAG = 'REACT_APP_ACCOUNT_STATUS_FLOW_ENABLED';
  const original = process.env[FLAG];
  beforeEach(() => {
    process.env[FLAG] = 'true';
  });
  afterEach(() => {
    if (original === undefined) {
      delete process.env[FLAG];
    } else {
      process.env[FLAG] = original;
    }
  });

  const now = new Date('2026-09-28T12:00:00Z');
  const kyc = (dob, status = 'verified') => ({
    charges_enabled: true,
    payouts_enabled: true,
    individual: { dob, verification: { status } },
  });
  const approved = { userState: 'active', reviewDecision: 'approved', now };
  const freshAdultFlags = { charges_enabled: true, payouts_enabled: true, ageStatus: 'adult' };
  const modelUser = metadata => ({
    id: { uuid: 'u1' },
    attributes: { state: 'active', profile: { publicData: { userType: 'model' }, metadata } },
  });

  describe('computeModelVerified', () => {
    it('refuses an under-18 model (18 tomorrow), even with Stripe complete and approved', () => {
      const account = kyc({ day: 29, month: 9, year: 2008 });
      expect(computeModelVerified({ ...approved, stripeAccountData: account })).toBe(false);
    });

    it('allows a model who turns 18 exactly today', () => {
      const account = kyc({ day: 28, month: 9, year: 2008 });
      expect(computeModelVerified({ ...approved, stripeAccountData: account })).toBe(true);
    });

    it('refuses a missing DOB, a company account and unverified KYC', () => {
      expect(computeModelVerified({ ...approved, stripeAccountData: kyc(undefined) })).toBe(false);
      expect(
        computeModelVerified({
          ...approved,
          stripeAccountData: { charges_enabled: true, payouts_enabled: true },
        })
      ).toBe(false);
      expect(
        computeModelVerified({
          ...approved,
          stripeAccountData: kyc({ day: 1, month: 1, year: 1990 }, 'pending'),
        })
      ).toBe(false);
    });

    it('refuses a Stripe error / unknown age status passed explicitly', () => {
      const flags = { charges_enabled: true, payouts_enabled: true };
      expect(
        computeModelVerified({ ...approved, stripeAccountData: flags, ageStatus: 'stripe-error' })
      ).toBe(false);
      expect(computeModelVerified({ ...approved, stripeAccountData: flags, ageStatus: null })).toBe(
        false
      );
      expect(
        computeModelVerified({ ...approved, stripeAccountData: flags, ageStatus: 'adult' })
      ).toBe(true);
    });

    it('holds a model already flagged under 18, even if the account now looks adult', () => {
      expect(
        computeModelVerified({
          ...approved,
          stripeAccountData: kyc({ day: 1, month: 1, year: 1990 }),
          ageCheckFailed: true,
        })
      ).toBe(false);
    });
  });

  // Fable finding 4: snapshots may only hide; publish and flag writes need a fresh Stripe read.
  describe('assessModelForReconcile (fresh read before any publish or adult-flag write)', () => {
    const freshAdult = { charges_enabled: true, payouts_enabled: true, ageStatus: 'adult' };
    const sdkWith = () => ({ users: { updateProfile: jest.fn().mockResolvedValue({}) } });
    const run = (snapshot, readFlags, metadata = {}) => {
      const integrationSdk = sdkWith();
      return assessModelForReconcile({
        userId: 'u1',
        user: modelUser({ reviewDecision: 'approved', ...metadata }),
        stripeAccountData: snapshot,
        stripeAccountId: 'acct_1',
        reason: 'test',
        deps: { readFlags, integrationSdk, alert: jest.fn().mockResolvedValue(true), now },
      }).then(a => ({ a, integrationSdk }));
    };

    it('an adult snapshot alone never publishes: the fresh read decides', async () => {
      const readFlags = jest.fn().mockResolvedValue(freshAdult);
      const { a, integrationSdk } = await run(kyc({ day: 1, month: 1, year: 1990 }), readFlags);
      expect(readFlags).toHaveBeenCalledWith('acct_1', { now });
      expect(a).toMatchObject({ verified: true, fresh: true });
      expect(integrationSdk.users.updateProfile).toHaveBeenCalledWith({
        id: 'u1',
        metadata: expect.objectContaining({ age_verified_18plus: true }),
      });
    });

    it('N2: a needed adult-flag write that fails means not Verified (no publish)', async () => {
      const readFlags = jest.fn().mockResolvedValue(freshAdult);
      const integrationSdk = {
        users: { updateProfile: jest.fn().mockRejectedValue(new Error('write failed')) },
      };
      const a = await assessModelForReconcile({
        userId: 'u1',
        user: modelUser({ reviewDecision: 'approved' }),
        stripeAccountData: kyc({ day: 1, month: 1, year: 1990 }),
        stripeAccountId: 'acct_1',
        reason: 'test',
        deps: { readFlags, integrationSdk, alert: jest.fn().mockResolvedValue(true), now },
      });
      expect(integrationSdk.users.updateProfile).toHaveBeenCalled();
      expect(a).toMatchObject({ verified: false, adultFlagWriteFailed: true, ageStatus: 'adult' });
    });

    it('N2: no Integration SDK to write the adult flag means not Verified', async () => {
      const readFlags = jest.fn().mockResolvedValue(freshAdult);
      const a = await assessModelForReconcile({
        userId: 'u1',
        user: modelUser({ reviewDecision: 'approved' }),
        stripeAccountData: kyc({ day: 1, month: 1, year: 1990 }),
        stripeAccountId: 'acct_1',
        reason: 'test',
        // An sdk with no users.updateProfile: the write rejects inside recordModelAgeOutcome.
        deps: { readFlags, integrationSdk: { users: {} }, now },
      });
      expect(a.verified).toBe(false);
    });

    it('N2: an adult flag already recorded needs no write, so a fresh adult read is Verified', async () => {
      const readFlags = jest.fn().mockResolvedValue(freshAdult);
      const { a, integrationSdk } = await run(kyc({ day: 1, month: 1, year: 1990 }), readFlags, {
        age_verified_18plus: true,
      });
      expect(integrationSdk.users.updateProfile).not.toHaveBeenCalled();
      expect(a).toMatchObject({ verified: true, fresh: true });
      expect(a.adultFlagWriteFailed).toBeUndefined();
    });

    it('stale adult snapshot, fresh read shows Stripe lapsed: hidden, no adult flag', async () => {
      const readFlags = jest
        .fn()
        .mockResolvedValue({ charges_enabled: false, payouts_enabled: false, ageStatus: 'adult' });
      const { a } = await run(kyc({ day: 1, month: 1, year: 1990 }), readFlags);
      expect(a.verified).toBe(false);
    });

    it('stale snapshot looks adult but Stripe now shows under 18: hidden and flagged', async () => {
      const readFlags = jest.fn().mockResolvedValue({ ...freshAdult, ageStatus: 'under-18' });
      const { a, integrationSdk } = await run(kyc({ day: 1, month: 1, year: 1990 }), readFlags);
      expect(a.verified).toBe(false);
      expect(integrationSdk.users.updateProfile.mock.calls[0][0].metadata.age_check_failed).toBe(
        true
      );
    });

    it('Stripe unreadable: not Verified and nothing recorded', async () => {
      for (const readFlags of [
        jest.fn().mockResolvedValue(null),
        jest.fn().mockRejectedValue(new Error('down')),
      ]) {
        const { a, integrationSdk } = await run(kyc({ day: 1, month: 1, year: 1990 }), readFlags);
        expect(a).toMatchObject({ verified: false, ageStatus: 'stripe-error' });
        expect(integrationSdk.users.updateProfile).not.toHaveBeenCalled();
      }
    });

    it('an incomplete snapshot only hides: no Stripe call, no write', async () => {
      const readFlags = jest.fn();
      const { a, integrationSdk } = await run(
        { charges_enabled: false, payouts_enabled: false },
        readFlags
      );
      expect(a.verified).toBe(false);
      expect(readFlags).not.toHaveBeenCalled();
      expect(integrationSdk.users.updateProfile).not.toHaveBeenCalled();
    });

    it('a held (flagged) model: no Stripe call, never Verified', async () => {
      const readFlags = jest.fn();
      const { a } = await run(kyc({ day: 1, month: 1, year: 1990 }), readFlags, {
        age_check_failed: true,
      });
      expect(a.verified).toBe(false);
      expect(readFlags).not.toHaveBeenCalled();
    });
  });

  // RT-FB-03 recheck (Fable finding 7, code half): a held model used only to be logged.
  describe('a held model (flagged under 18) now showing an adult alerts safety@ once', () => {
    const heldRun = ({ snapshot, readFlags = jest.fn(), metadata = {}, alert, updateProfile }) => {
      const integrationSdk = {
        users: { updateProfile: updateProfile || jest.fn().mockResolvedValue({}) },
      };
      const alertFn = alert || jest.fn().mockResolvedValue(true);
      return assessModelForReconcile({
        userId: 'u1',
        user: modelUser({ age_check_failed: true, age_alert_sent_at: 'earlier', ...metadata }),
        stripeAccountData: snapshot,
        stripeAccountId: 'acct_1',
        reason: 'test',
        deps: { readFlags, integrationSdk, alert: alertFn, now },
      }).then(a => ({ a, integrationSdk, alert: alertFn, readFlags }));
    };

    it('snapshot shows an adult: "held" alert as a model, stamped, still not Verified', async () => {
      const { a, integrationSdk, alert, readFlags } = await heldRun({
        snapshot: kyc({ day: 1, month: 1, year: 1990 }),
      });
      expect(a).toMatchObject({ verified: false, held: true, heldAlerted: true });
      expect(readFlags).not.toHaveBeenCalled();
      expect(alert).toHaveBeenCalledTimes(1);
      expect(alert).toHaveBeenCalledWith(
        expect.objectContaining({ kind: 'held', userId: 'u1', userType: 'model' })
      );
      expect(integrationSdk.users.updateProfile).toHaveBeenCalledWith({
        id: 'u1',
        metadata: { age_held_alert_sent_at: now.toISOString() },
      });
      // Notification only: no age flag is changed.
      expect(JSON.stringify(integrationSdk.users.updateProfile.mock.calls)).not.toMatch(
        /age_verified_18plus|age_check_failed/
      );
    });

    it('once per model: no alert when age_held_alert_sent_at is already recorded', async () => {
      const { a, alert, readFlags } = await heldRun({
        snapshot: kyc({ day: 1, month: 1, year: 1990 }),
        metadata: { age_held_alert_sent_at: '2026-09-01T00:00:00.000Z' },
      });
      expect(a.heldAlerted).toBe(false);
      expect(alert).not.toHaveBeenCalled();
      expect(readFlags).not.toHaveBeenCalled();
    });

    it('no adult in the snapshot: reads the own account fresh, alerts only if it shows an adult', async () => {
      const adult = await heldRun({
        snapshot: { charges_enabled: true, payouts_enabled: true },
        readFlags: jest.fn().mockResolvedValue({ ...freshAdultFlags }),
      });
      expect(adult.readFlags).toHaveBeenCalledWith('acct_1', { now });
      expect(adult.alert).toHaveBeenCalledTimes(1);

      const minor = await heldRun({
        snapshot: { charges_enabled: true, payouts_enabled: true },
        readFlags: jest.fn().mockResolvedValue({ ...freshAdultFlags, ageStatus: 'under-18' }),
      });
      expect(minor.alert).not.toHaveBeenCalled();
      expect(minor.integrationSdk.users.updateProfile).not.toHaveBeenCalled();
    });

    it('a failed send is not stamped (retried on the next trigger)', async () => {
      const { a, integrationSdk } = await heldRun({
        snapshot: kyc({ day: 1, month: 1, year: 1990 }),
        alert: jest.fn().mockResolvedValue(false),
      });
      expect(a.heldAlerted).toBe(false);
      expect(integrationSdk.users.updateProfile).not.toHaveBeenCalled();
    });

    it('a model that is not held never gets the held alert', async () => {
      const alert = jest.fn().mockResolvedValue(true);
      await assessModelForReconcile({
        userId: 'u1',
        user: modelUser({ reviewDecision: 'approved' }),
        stripeAccountData: { charges_enabled: false, payouts_enabled: false },
        stripeAccountId: 'acct_1',
        reason: 'test',
        deps: { readFlags: jest.fn(), integrationSdk: { users: {} }, alert, now },
      });
      expect(alert).not.toHaveBeenCalled();
    });
  });

  describe('recordModelAgeOutcome (derived booleans only, never the DOB)', () => {
    const sdk = () => ({ users: { updateProfile: jest.fn().mockResolvedValue({}) } });

    it('under 18: writes the sticky flag and alerts safety@ once', async () => {
      const integrationSdk = sdk();
      const alert = jest.fn().mockResolvedValue(true);
      const r = await recordModelAgeOutcome({
        userId: 'u1',
        user: modelUser({}),
        ageStatus: 'under-18',
        integrationSdk,
        alert,
        now,
      });
      expect(r).toEqual({ written: true, alerted: true });
      const { metadata } = integrationSdk.users.updateProfile.mock.calls[0][0];
      expect(metadata).toEqual({
        age_check_failed: true,
        age_verified_18plus: false,
        age_checked_at: now.toISOString(),
      });
      expect(alert).toHaveBeenCalledWith(
        expect.objectContaining({ kind: 'under-18', userId: 'u1', userType: 'model' })
      );
    });

    // Fable finding 2: a self-typed, unverified DOB is not proof.
    it('unverified under 18: NO sticky flag, a "self-declared" alert, stamped once sent', async () => {
      const integrationSdk = sdk();
      const alert = jest.fn().mockResolvedValue(true);
      const r = await recordModelAgeOutcome({
        userId: 'u1',
        user: modelUser({ age_verified_18plus: true }),
        ageStatus: 'under-18-unverified',
        integrationSdk,
        alert,
        now,
      });
      expect(r).toEqual({ written: true, alerted: true });
      const writes = integrationSdk.users.updateProfile.mock.calls.map(c => c[0].metadata);
      expect(writes).toEqual([
        { age_verified_18plus: false, age_checked_at: now.toISOString() },
        { age_unverified_under18_alerted_at: now.toISOString() },
      ]);
      expect(JSON.stringify(writes)).not.toMatch(/age_check_failed/);
      expect(alert).toHaveBeenCalledWith(
        expect.objectContaining({ kind: 'under-18-unverified', userType: 'model' })
      );
    });

    it('unverified under 18: no repeat alert once stamped; a failed alert is not stamped', async () => {
      const stamped = sdk();
      const noRepeat = jest.fn();
      await recordModelAgeOutcome({
        userId: 'u1',
        user: modelUser({ age_unverified_under18_alerted_at: 'x' }),
        ageStatus: 'under-18-unverified',
        integrationSdk: stamped,
        alert: noRepeat,
      });
      expect(noRepeat).not.toHaveBeenCalled();
      expect(stamped.users.updateProfile).not.toHaveBeenCalled();

      const failed = sdk();
      const r = await recordModelAgeOutcome({
        userId: 'u1',
        user: modelUser({}),
        ageStatus: 'under-18-unverified',
        integrationSdk: failed,
        alert: jest.fn().mockResolvedValue(false),
      });
      expect(r.alerted).toBe(false);
      expect(failed.users.updateProfile).not.toHaveBeenCalled();
    });

    it('unverified under 18 blocks Verified like under 18', () => {
      expect(
        computeModelVerified({
          ...approved,
          stripeAccountData: kyc({ day: 1, month: 1, year: 2015 }, 'unverified'),
        })
      ).toBe(false);
    });

    it('under 18 again (alert already sent): no repeat write or alert', async () => {
      const integrationSdk = sdk();
      const alert = jest.fn();
      const r = await recordModelAgeOutcome({
        userId: 'u1',
        user: modelUser({
          age_check_failed: true,
          age_verified_18plus: false,
          age_alert_sent_at: 'x',
        }),
        ageStatus: 'under-18',
        integrationSdk,
        alert,
      });
      expect(r).toEqual({ written: false, alerted: false });
      expect(integrationSdk.users.updateProfile).not.toHaveBeenCalled();
      expect(alert).not.toHaveBeenCalled();
    });

    // Fable finding 6: an alert that failed is retried and only stamped once accepted.
    it('under 18: age_alert_sent_at is stamped only after the alert is accepted', async () => {
      const failing = sdk();
      const r1 = await recordModelAgeOutcome({
        userId: 'u1',
        user: modelUser({}),
        ageStatus: 'under-18',
        integrationSdk: failing,
        alert: jest.fn().mockResolvedValue(false),
        now,
      });
      expect(r1).toEqual({ written: true, alerted: false });
      expect(failing.users.updateProfile).toHaveBeenCalledTimes(1);
      expect(failing.users.updateProfile.mock.calls[0][0].metadata.age_alert_sent_at).toBe(
        undefined
      );

      const retry = sdk();
      const alert = jest.fn().mockResolvedValue(true);
      const r2 = await recordModelAgeOutcome({
        userId: 'u1',
        user: modelUser({ age_check_failed: true, age_verified_18plus: false }),
        ageStatus: 'under-18',
        integrationSdk: retry,
        alert,
        now,
      });
      expect(r2.alerted).toBe(true);
      expect(alert).toHaveBeenCalledWith(expect.objectContaining({ kind: 'under-18' }));
      expect(retry.users.updateProfile).toHaveBeenCalledWith({
        id: 'u1',
        metadata: { age_alert_sent_at: now.toISOString() },
      });
    });

    it('adult: writes age_verified_18plus once; not for someone already flagged under 18', async () => {
      const integrationSdk = sdk();
      await recordModelAgeOutcome({
        userId: 'u1',
        user: modelUser({}),
        ageStatus: 'adult',
        integrationSdk,
        now,
      });
      expect(integrationSdk.users.updateProfile).toHaveBeenCalledWith({
        id: 'u1',
        metadata: { age_verified_18plus: true, age_checked_at: now.toISOString() },
      });
      const again = sdk();
      await recordModelAgeOutcome({
        userId: 'u1',
        user: modelUser({ age_verified_18plus: true }),
        ageStatus: 'adult',
        integrationSdk: again,
      });
      const held = sdk();
      await recordModelAgeOutcome({
        userId: 'u1',
        user: modelUser({ age_check_failed: true }),
        ageStatus: 'adult',
        integrationSdk: held,
      });
      expect(again.users.updateProfile).not.toHaveBeenCalled();
      expect(held.users.updateProfile).not.toHaveBeenCalled();
    });

    it('missing DOB / unverified KYC / Stripe error: writes nothing', async () => {
      for (const ageStatus of ['dob-unavailable', 'kyc-unverified', 'stripe-error', null]) {
        const integrationSdk = sdk();
        const r = await recordModelAgeOutcome({
          userId: 'u1',
          user: modelUser({ age_verified_18plus: true }),
          ageStatus,
          integrationSdk,
        });
        expect(r.written).toBe(false);
        expect(integrationSdk.users.updateProfile).not.toHaveBeenCalled();
      }
    });

    it('never throws when the write fails', async () => {
      const integrationSdk = {
        users: { updateProfile: jest.fn().mockRejectedValue(new Error('x')) },
      };
      await expect(
        recordModelAgeOutcome({
          userId: 'u1',
          user: modelUser({}),
          ageStatus: 'adult',
          integrationSdk,
        })
      ).resolves.toEqual({ written: false, alerted: false });
    });
  });

  describe('Connect webhook end to end', () => {
    const approvedUser = metadata => ({
      data: { data: modelUser({ reviewDecision: 'approved', ...metadata }) },
    });

    it('an under-18 approved model is hidden, flagged and reported', async () => {
      mockSdk.listings.query.mockResolvedValue(
        modelListing('published', { authorId: 'u1', publicData: { stripeAccountId: 'acct_1' } })
      );
      mockSdk.users.show.mockResolvedValue(withOwnAccount(approvedUser({})));
      mockReadFlags.mockResolvedValue({ ...FRESH_ADULT, ageStatus: 'under-18' });
      const result = await reconcileFromConnectEvent({
        account: 'acct_1',
        data: { object: { metadata: {}, ...kyc({ day: 1, month: 1, year: 2015 }) } },
      });
      // The fresh read used the user's own account id.
      expect(mockReadFlags).toHaveBeenCalledWith('acct_1', expect.anything());
      expect(mockSdk.listings.close).toHaveBeenCalledWith({ id: 'listing-1' });
      expect(result).toMatchObject({ reconciled: true, action: 'close', verified: false });
      const { metadata } = mockSdk.users.updateProfile.mock.calls[0][0];
      expect(metadata.age_check_failed).toBe(true);
      expect(JSON.stringify(mockSdk.users.updateProfile.mock.calls)).not.toMatch(/2015|dob/);
      expect(mockAlert).toHaveBeenCalledTimes(1);
    });

    it('out of order: an old "complete + adult" event after a lapse does not re-open', async () => {
      mockSdk.listings.query.mockResolvedValue(
        modelListing('closed', { authorId: 'u1', publicData: { stripeAccountId: 'acct_1' } })
      );
      mockSdk.users.show.mockResolvedValue(
        withOwnAccount(approvedUser({ age_verified_18plus: true }))
      );
      mockReadFlags.mockResolvedValue({ ...FRESH_ADULT, payouts_enabled: false });
      const result = await reconcileFromConnectEvent({
        account: 'acct_1',
        data: {
          object: { metadata: {}, charges_enabled: true, payouts_enabled: true, ...ADULT_KYC },
        },
      });
      expect(mockSdk.listings.open).not.toHaveBeenCalled();
      expect(result).toMatchObject({ verified: false });
    });

    it('an approved model whose event carries no DOB is not published when Stripe cannot be read', async () => {
      mockReadFlags.mockResolvedValue(null); // the fresh Stripe read is unavailable
      mockSdk.listings.query.mockResolvedValue(
        modelListing('pendingApproval', {
          authorId: 'u1',
          publicData: { stripeAccountId: 'acct_1' },
        })
      );
      mockSdk.users.show.mockResolvedValue(withOwnAccount(approvedUser({})));
      const result = await reconcileFromConnectEvent({
        account: 'acct_1',
        data: { object: { metadata: {}, charges_enabled: true, payouts_enabled: true } },
      });
      expect(mockSdk.listings.approve).not.toHaveBeenCalled();
      expect(result).toMatchObject({ verified: false });
      expect(mockSdk.users.updateProfile).not.toHaveBeenCalled();
    });

    it('an adult approved model is published and age_verified_18plus is recorded', async () => {
      mockSdk.listings.query.mockResolvedValue(
        modelListing('pendingApproval', {
          authorId: 'u1',
          publicData: { stripeAccountId: 'acct_1' },
        })
      );
      mockSdk.users.show.mockResolvedValue(withOwnAccount(approvedUser({})));
      await reconcileFromConnectEvent({
        account: 'acct_1',
        data: {
          object: { metadata: {}, charges_enabled: true, payouts_enabled: true, ...ADULT_KYC },
        },
      });
      expect(mockSdk.users.updateProfile).toHaveBeenCalledWith({
        id: 'u1',
        metadata: expect.objectContaining({ age_verified_18plus: true }),
      });
      expect(mockSdk.listings.approve).toHaveBeenCalledWith({ id: 'listing-1' });
    });
  });
});

// ---- fail-safe: reconcile inactive without Integration creds ------------------

describe('reconcile when Integration creds are absent', () => {
  it('is inactive + fail-safe (never throws, never writes)', async () => {
    await jest.isolateModulesAsync(async () => {
      delete process.env.SHARETRIBE_INTEGRATION_CLIENT_ID;
      delete process.env.SHARETRIBE_INTEGRATION_CLIENT_SECRET;
      const mv = require('./modelVisibility');
      expect(mv.isConfigured()).toBe(false);
      const result = await mv.reconcileModelListingVisibility({ userId: 'u1', verified: true });
      expect(result).toMatchObject({ skipped: true, why: 'not-configured' });
    });
    // Restore for any later tests.
    process.env.SHARETRIBE_INTEGRATION_CLIENT_ID = 'test-id';
    process.env.SHARETRIBE_INTEGRATION_CLIENT_SECRET = 'test-secret';
  });
});
