// Own-session reconcile: Gate A amendment 30/09/2026. The model's own session must compute
// Verified from the operator's review decision, not from the user state alone.

const mockCurrentUserShow = jest.fn();
const mockReconcile = jest.fn();
// RT-FB-03 recheck (N2): the operator Integration SDK that records the 18+ flag. Without a
// successful flag write a model is not Verified, so the tests need a working one.
const mockIntegrationSdk = {
  users: { updateProfile: jest.fn() },
  listings: { query: jest.fn() },
};
jest.mock('sharetribe-flex-integration-sdk', () => ({
  createInstance: () => mockIntegrationSdk,
}));
process.env.SHARETRIBE_INTEGRATION_CLIENT_ID = 'test-id';
process.env.SHARETRIBE_INTEGRATION_CLIENT_SECRET = 'test-secret';

jest.mock('../api-util/sdk', () => ({
  getSdk: () => ({ currentUser: { show: mockCurrentUserShow } }),
}));
jest.mock('../api-util/modelVisibility', () => {
  const actual = jest.requireActual('../api-util/modelVisibility');
  return {
    ...actual,
    reconcileModelListingVisibility: (...args) => mockReconcile(...args),
  };
});
jest.mock('../log', () => ({ error: jest.fn(), info: jest.fn(), warn: jest.fn() }));
const mockReadFlags = jest.fn();
jest.mock('../api-util/stripeConnectStatus', () => ({
  ...jest.requireActual('../api-util/stripeConnectStatus'),
  getStripeAccountFlags: (...args) => mockReadFlags(...args),
}));
const mockAlert = jest.fn();
jest.mock('../api-util/safeguardingAlert', () => ({
  ...jest.requireActual('../api-util/safeguardingAlert'),
  sendSafeguardingAlert: (...args) => mockAlert(...args),
}));

const reconcileOwnListing = require('./reconcile-own-listing');

// RT-FB-03: what Stripe holds for a verified adult (read in memory, never stored).
const ADULT_INDIVIDUAL = {
  dob: { day: 1, month: 1, year: 1990 },
  verification: { status: 'verified' },
};

const OWNS_MODEL_LISTING = {
  data: {
    data: [{ id: { uuid: 'l1' }, attributes: { publicData: { listingType: 'model-profile' } } }],
  },
};

const FLAG = 'REACT_APP_ACCOUNT_STATUS_FLOW_ENABLED';
const originalFlag = process.env[FLAG];

const showResponse = ({
  metadata = {},
  state = 'active',
  userType = 'model',
  stripeComplete = true,
  individual = ADULT_INDIVIDUAL,
} = {}) => ({
  data: {
    data: {
      id: { uuid: 'model-1' },
      attributes: { state, profile: { publicData: { userType }, metadata } },
    },
    included: [
      {
        type: 'stripeAccount',
        attributes: {
          stripeAccountId: 'acct_1',
          stripeAccountData: {
            charges_enabled: stripeComplete,
            payouts_enabled: stripeComplete,
            ...(individual ? { individual } : {}),
          },
        },
      },
    ],
  },
});

// Minimal Express response double; resolves once the handler has sent its payload.
const run = () =>
  new Promise(resolve => {
    const res = {
      headersSent: false,
      status() {
        return this;
      },
      set() {
        return this;
      },
      send(body) {
        resolve(JSON.parse(body));
        return this;
      },
      end() {
        return this;
      },
    };
    reconcileOwnListing({ body: {} }, res);
  });

beforeEach(() => {
  mockCurrentUserShow.mockReset();
  mockReconcile.mockReset().mockResolvedValue({ reconciled: false });
  // Fable finding 4: Verified needs a fresh Stripe read. Default: complete + adult.
  mockReadFlags
    .mockReset()
    .mockResolvedValue({ charges_enabled: true, payouts_enabled: true, ageStatus: 'adult' });
  mockAlert.mockReset().mockResolvedValue(true);
  mockIntegrationSdk.users.updateProfile.mockReset().mockResolvedValue({});
  // Finding 9: "is a model" = owns a model-profile listing (Integration API). Default: yes.
  mockIntegrationSdk.listings.query.mockReset().mockResolvedValue(OWNS_MODEL_LISTING);
  process.env[FLAG] = 'true';
});
afterAll(() => {
  if (originalFlag === undefined) {
    delete process.env[FLAG];
  } else {
    process.env[FLAG] = originalFlag;
  }
});

describe('reconcile-own-listing (flag ON)', () => {
  it('an active, Stripe-verified model with NO review decision reconciles as not Verified', async () => {
    mockCurrentUserShow.mockResolvedValue(showResponse());
    await run();
    expect(mockReconcile).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'model-1', verified: false })
    );
  });

  it('a declined, Stripe-verified model reconciles as not Verified', async () => {
    mockCurrentUserShow.mockResolvedValue(
      showResponse({ metadata: { reviewDecision: 'declined' } })
    );
    await run();
    expect(mockReconcile).toHaveBeenCalledWith(expect.objectContaining({ verified: false }));
  });

  it('an approved, Stripe-verified model reconciles as Verified', async () => {
    mockCurrentUserShow.mockResolvedValue(
      showResponse({ metadata: { reviewDecision: 'approved' } })
    );
    await run();
    expect(mockReconcile).toHaveBeenCalledWith(
      expect.objectContaining({ verified: true, stripeAccountId: 'acct_1' })
    );
  });

  it('an approved model without complete Stripe reconciles as not Verified', async () => {
    mockCurrentUserShow.mockResolvedValue(
      showResponse({ metadata: { reviewDecision: 'approved' }, stripeComplete: false })
    );
    await run();
    expect(mockReconcile).toHaveBeenCalledWith(expect.objectContaining({ verified: false }));
  });
});

describe('reconcile-own-listing: RT-FB-03 18+ check (flag ON)', () => {
  const approved = { metadata: { reviewDecision: 'approved' } };

  it('an approved, Stripe-complete model shown UNDER 18 reconciles as not Verified', async () => {
    mockReadFlags.mockResolvedValue({
      charges_enabled: true,
      payouts_enabled: true,
      ageStatus: 'under-18',
    });
    mockCurrentUserShow.mockResolvedValue(
      showResponse({
        ...approved,
        individual: { dob: { day: 1, month: 1, year: 2015 }, verification: { status: 'verified' } },
      })
    );
    await run();
    expect(mockReconcile).toHaveBeenCalledWith(expect.objectContaining({ verified: false }));
    expect(mockAlert).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'under-18', userType: 'model' })
    );
  });

  it("Sharetribe's cached copy looks adult but the fresh Stripe read is unreadable: not Verified", async () => {
    mockReadFlags.mockResolvedValue(null);
    mockCurrentUserShow.mockResolvedValue(showResponse(approved));
    await run();
    expect(mockReconcile).toHaveBeenCalledWith(expect.objectContaining({ verified: false }));
  });

  it('no DOB in the account and Stripe unreadable: not Verified (fail closed)', async () => {
    mockReadFlags.mockResolvedValue(null);
    mockCurrentUserShow.mockResolvedValue(showResponse({ ...approved, individual: null }));
    await run();
    expect(mockReadFlags).toHaveBeenCalledWith('acct_1', expect.anything());
    expect(mockReconcile).toHaveBeenCalledWith(expect.objectContaining({ verified: false }));
  });

  it('no DOB in the account: reads Stripe directly, and an adult result is Verified', async () => {
    mockReadFlags.mockResolvedValue({
      charges_enabled: true,
      payouts_enabled: true,
      ageStatus: 'adult',
    });
    mockCurrentUserShow.mockResolvedValue(showResponse({ ...approved, individual: null }));
    await run();
    expect(mockReconcile).toHaveBeenCalledWith(expect.objectContaining({ verified: true }));
  });

  it('N2: the 18+ flag cannot be recorded, so an adult model is not Verified this time', async () => {
    mockIntegrationSdk.users.updateProfile.mockRejectedValue(new Error('write failed'));
    mockCurrentUserShow.mockResolvedValue(showResponse(approved));
    await run();
    expect(mockIntegrationSdk.users.updateProfile).toHaveBeenCalledWith({
      id: 'model-1',
      metadata: expect.objectContaining({ age_verified_18plus: true }),
    });
    expect(mockReconcile).toHaveBeenCalledWith(expect.objectContaining({ verified: false }));
  });

  it('a model flagged under 18 before stays hidden even if Stripe now looks adult', async () => {
    mockCurrentUserShow.mockResolvedValue(
      showResponse({ metadata: { reviewDecision: 'approved', age_check_failed: true } })
    );
    await run();
    expect(mockReconcile).toHaveBeenCalledWith(expect.objectContaining({ verified: false }));
    // RT-FB-03 recheck (Fable finding 7): safety@ gets the "held" alert, once, stamped.
    expect(mockAlert).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'held', userType: 'model', userId: 'model-1' })
    );
    expect(mockIntegrationSdk.users.updateProfile).toHaveBeenCalledWith({
      id: 'model-1',
      metadata: { age_held_alert_sent_at: expect.any(String) },
    });
  });

  it('does not call Stripe for a model whose Stripe account is not complete yet', async () => {
    mockCurrentUserShow.mockResolvedValue(
      showResponse({ ...approved, stripeComplete: false, individual: null })
    );
    await run();
    expect(mockReadFlags).not.toHaveBeenCalled();
  });
});

describe('reconcile-own-listing (flag OFF keeps pre-amendment behaviour)', () => {
  it('active + Stripe complete reconciles as Verified without a decision', async () => {
    delete process.env[FLAG];
    mockCurrentUserShow.mockResolvedValue(showResponse());
    await run();
    expect(mockReconcile).toHaveBeenCalledWith(expect.objectContaining({ verified: true }));
  });
});

// RT-FB-03 recheck (Fable finding 9): publicData.userType is user-writable, so it never decides
// whether the own-session reconcile runs. Owning a model-profile listing does.
describe('reconcile-own-listing: who counts as a model (finding 9)', () => {
  const approved = { metadata: { reviewDecision: 'approved' } };

  it("a model who set their userType to 'client' is still reconciled (cannot dodge a hide)", async () => {
    mockReadFlags.mockResolvedValue({
      charges_enabled: false,
      payouts_enabled: false,
      ageStatus: 'adult',
    });
    mockCurrentUserShow.mockResolvedValue(showResponse({ ...approved, userType: 'client' }));
    await run();
    expect(mockIntegrationSdk.listings.query).toHaveBeenCalledWith({ authorId: 'model-1' });
    expect(mockReconcile).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'model-1', verified: false, reason: 'own-session' })
    );
  });

  it("someone with userType 'model' but no model-profile listing is a no-op", async () => {
    mockIntegrationSdk.listings.query.mockResolvedValue({ data: { data: [] } });
    mockCurrentUserShow.mockResolvedValue(showResponse(approved));
    const body = await run();
    expect(body).toEqual({ reconciled: false, skipped: true, why: 'not-a-model' });
    expect(mockReconcile).not.toHaveBeenCalled();
    expect(mockReadFlags).not.toHaveBeenCalled();
    expect(mockIntegrationSdk.users.updateProfile).not.toHaveBeenCalled();
  });

  it('a listing of another type does not make someone a model', async () => {
    mockIntegrationSdk.listings.query.mockResolvedValue({
      data: {
        data: [{ id: { uuid: 'l2' }, attributes: { publicData: { listingType: 'other' } } }],
      },
    });
    mockCurrentUserShow.mockResolvedValue(showResponse(approved));
    const body = await run();
    expect(body.why).toBe('not-a-model');
    expect(mockReconcile).not.toHaveBeenCalled();
  });

  it('the listing lookup failing is logged and answered as an error, with no reconcile', async () => {
    mockIntegrationSdk.listings.query.mockRejectedValue(new Error('down'));
    mockCurrentUserShow.mockResolvedValue(showResponse(approved));
    const body = await run();
    expect(body).toEqual({ reconciled: false, skipped: false, why: 'error' });
    expect(mockReconcile).not.toHaveBeenCalled();
  });
});
