// Account-status Step 2 — provider-Verified booking gate tests.

const mockSdk = {
  users: { show: jest.fn() },
};

jest.mock('sharetribe-flex-integration-sdk', () => ({
  createInstance: () => mockSdk,
}));
jest.mock('../log', () => ({ error: jest.fn(), info: jest.fn(), warn: jest.fn() }));

const listing = (state, authorId = 'provider-1') => ({
  attributes: { state },
  relationships: { author: { data: { id: { uuid: authorId } } } },
});

// RT-FB-03: a provider confirmed 18+ from their Stripe-verified DOB (server-written flag).
const ADULT = { age_verified_18plus: true };

const providerUser = (state, userType = 'model') => ({
  data: {
    data: { attributes: { state, profile: { publicData: { userType }, metadata: ADULT } } },
  },
});

beforeEach(() => {
  mockSdk.users.show.mockReset();
});

describe('enforceProviderVerified (configured)', () => {
  let enforceProviderVerified;

  beforeAll(() => {
    process.env.SHARETRIBE_INTEGRATION_CLIENT_ID = 'test-id';
    process.env.SHARETRIBE_INTEGRATION_CLIENT_SECRET = 'test-secret';
    ({ enforceProviderVerified } = require('./providerVerifiedGate'));
  });

  it('allows a booking when the provider is active + listing published', async () => {
    mockSdk.users.show.mockResolvedValue(providerUser('active'));
    await expect(
      enforceProviderVerified({ listing: listing('published'), isSpeculative: false })
    ).resolves.toBeUndefined();
  });

  it('blocks when the provider user is not active', async () => {
    mockSdk.users.show.mockResolvedValue(providerUser('pending-approval'));
    await expect(
      enforceProviderVerified({ listing: listing('published'), isSpeculative: false })
    ).rejects.toMatchObject({ status: 409, data: { errors: [{ code: 'booking-not-available' }] } });
  });

  it('blocks when the listing is not published (defensive)', async () => {
    await expect(
      enforceProviderVerified({ listing: listing('closed'), isSpeculative: false })
    ).rejects.toMatchObject({ status: 409, data: { errors: [{ code: 'booking-not-available' }] } });
    expect(mockSdk.users.show).not.toHaveBeenCalled();
  });

  it('always allows speculative (price preview) calls', async () => {
    await expect(
      enforceProviderVerified({ listing: listing('published'), isSpeculative: true })
    ).resolves.toBeUndefined();
    expect(mockSdk.users.show).not.toHaveBeenCalled();
  });

  // userType is user-writable: a model must not escape the gate by changing it.
  it.each(['client', 'foo', ''])(
    'still gates an author whose self-set userType is %p',
    async userType => {
      mockSdk.users.show.mockResolvedValue(providerUser('pending-approval', userType));
      await expect(
        enforceProviderVerified({ listing: listing('published'), isSpeculative: false })
      ).rejects.toMatchObject({
        status: 409,
        data: { errors: [{ code: 'booking-not-available' }] },
      });
    }
  );

  it('uses a server-resolved providerId in preference to the listing author', async () => {
    mockSdk.users.show.mockResolvedValue(providerUser('active'));
    await expect(
      enforceProviderVerified({
        listing: listing('published', 'author-x'),
        providerId: 'tx-provider-1',
        isSpeculative: false,
      })
    ).resolves.toBeUndefined();
    expect(mockSdk.users.show).toHaveBeenCalledWith({ id: 'tx-provider-1' });
  });

  it('fails CLOSED when no provider can be resolved (no author, no providerId)', async () => {
    await expect(
      enforceProviderVerified({ listing: { attributes: {} }, isSpeculative: false })
    ).rejects.toMatchObject({ status: 409, data: { errors: [{ code: 'booking-not-available' }] } });
    expect(mockSdk.users.show).not.toHaveBeenCalled();
  });

  it('fails CLOSED when the provider lookup errors (with creds present)', async () => {
    mockSdk.users.show.mockRejectedValue(new Error('integration down'));
    await expect(
      enforceProviderVerified({ listing: listing('published'), isSpeculative: false })
    ).rejects.toMatchObject({ status: 409, data: { errors: [{ code: 'booking-not-available' }] } });
  });
});

describe('enforceProviderVerified: Gate A review decision (amendment 30/09/2026)', () => {
  const FLAG = 'REACT_APP_ACCOUNT_STATUS_FLOW_ENABLED';
  const original = process.env[FLAG];
  let enforceProviderVerified;

  const providerWith = (metadata, state = 'active') => ({
    data: {
      data: {
        attributes: {
          state,
          profile: { publicData: { userType: 'model' }, metadata: { ...ADULT, ...metadata } },
        },
      },
    },
  });
  const blocked = { status: 409, data: { errors: [{ code: 'booking-not-available' }] } };

  beforeAll(() => {
    process.env.SHARETRIBE_INTEGRATION_CLIENT_ID = 'test-id';
    process.env.SHARETRIBE_INTEGRATION_CLIENT_SECRET = 'test-secret';
    ({ enforceProviderVerified } = require('./providerVerifiedGate'));
  });
  afterEach(() => {
    if (original === undefined) {
      delete process.env[FLAG];
    } else {
      process.env[FLAG] = original;
    }
  });

  describe('flag ON', () => {
    beforeEach(() => {
      process.env[FLAG] = 'true';
    });

    it('blocks an active provider with a published listing but NO review decision', async () => {
      mockSdk.users.show.mockResolvedValue(providerWith({}));
      await expect(
        enforceProviderVerified({ listing: listing('published'), isSpeculative: false })
      ).rejects.toMatchObject(blocked);
    });

    it('blocks a declined provider, even with a published listing', async () => {
      mockSdk.users.show.mockResolvedValue(providerWith({ reviewDecision: 'declined' }));
      await expect(
        enforceProviderVerified({ listing: listing('published'), isSpeculative: false })
      ).rejects.toMatchObject(blocked);
    });

    it('blocks an unrecognised decision value (a typo is never approved)', async () => {
      mockSdk.users.show.mockResolvedValue(providerWith({ reviewDecision: 'Approved' }));
      await expect(
        enforceProviderVerified({ listing: listing('published'), isSpeculative: false })
      ).rejects.toMatchObject(blocked);
    });

    it('blocks an approved provider who is banned', async () => {
      mockSdk.users.show.mockResolvedValue(providerWith({ reviewDecision: 'approved' }, 'banned'));
      await expect(
        enforceProviderVerified({ listing: listing('published'), isSpeculative: false })
      ).rejects.toMatchObject(blocked);
    });

    it('allows an approved, active provider with a published listing', async () => {
      mockSdk.users.show.mockResolvedValue(providerWith({ reviewDecision: 'approved' }));
      await expect(
        enforceProviderVerified({ listing: listing('published'), isSpeculative: false })
      ).resolves.toBeUndefined();
    });

    // RT-FB-03: the 18+ check, from the derived flags (the DOB is never stored).
    it('blocks an approved provider who is not confirmed 18+ (no flag: fail closed)', async () => {
      mockSdk.users.show.mockResolvedValue(
        providerWith({ reviewDecision: 'approved', age_verified_18plus: undefined })
      );
      await expect(
        enforceProviderVerified({ listing: listing('published'), isSpeculative: false })
      ).rejects.toMatchObject(blocked);
    });

    it('blocks an approved provider flagged under 18, even with the 18+ flag set', async () => {
      mockSdk.users.show.mockResolvedValue(
        providerWith({ reviewDecision: 'approved', age_check_failed: true })
      );
      await expect(
        enforceProviderVerified({ listing: listing('published'), isSpeculative: false })
      ).rejects.toMatchObject(blocked);
    });

    it('blocks a non-boolean 18+ flag (only exactly true counts)', async () => {
      mockSdk.users.show.mockResolvedValue(
        providerWith({ reviewDecision: 'approved', age_verified_18plus: 'true' })
      );
      await expect(
        enforceProviderVerified({ listing: listing('published'), isSpeculative: false })
      ).rejects.toMatchObject(blocked);
    });

    it('still fails CLOSED when the provider lookup errors', async () => {
      mockSdk.users.show.mockRejectedValue(new Error('integration down'));
      await expect(
        enforceProviderVerified({ listing: listing('published'), isSpeculative: false })
      ).rejects.toMatchObject(blocked);
    });

    it('still allows speculative (price preview) calls', async () => {
      await expect(
        enforceProviderVerified({ listing: listing('published'), isSpeculative: true })
      ).resolves.toBeUndefined();
      expect(mockSdk.users.show).not.toHaveBeenCalled();
    });
  });

  describe('flag OFF (unchanged behaviour)', () => {
    it('allows an active provider with no review decision', async () => {
      delete process.env[FLAG];
      mockSdk.users.show.mockResolvedValue(providerWith({}));
      await expect(
        enforceProviderVerified({ listing: listing('published'), isSpeculative: false })
      ).resolves.toBeUndefined();
    });
  });
});

describe('enforceProviderVerified (unconfigured)', () => {
  it('fails OPEN (resolves) when Integration creds are absent', async () => {
    await jest.isolateModulesAsync(async () => {
      delete process.env.SHARETRIBE_INTEGRATION_CLIENT_ID;
      delete process.env.SHARETRIBE_INTEGRATION_CLIENT_SECRET;
      const { enforceProviderVerified } = require('./providerVerifiedGate');
      await expect(
        enforceProviderVerified({ listing: listing('published'), isSpeculative: false })
      ).resolves.toBeUndefined();
    });
    process.env.SHARETRIBE_INTEGRATION_CLIENT_ID = 'test-id';
    process.env.SHARETRIBE_INTEGRATION_CLIENT_SECRET = 'test-secret';
  });

  // RT-FB-03 Fable finding 9: say so at boot, not only on the first booking.
  it('warnIfGateNotEnforced logs loudly once at boot when creds are missing', () => {
    const log = require('../log');
    const { warnIfGateNotEnforced } = require('./providerVerifiedGate');
    log.error.mockClear();
    expect(warnIfGateNotEnforced({})).toBe(false);
    expect(log.error.mock.calls[0][1]).toBe('provider-verified-not-enforced-at-boot');
    log.error.mockClear();
    expect(
      warnIfGateNotEnforced({
        SHARETRIBE_INTEGRATION_CLIENT_ID: 'id',
        SHARETRIBE_INTEGRATION_CLIENT_SECRET: 'secret',
      })
    ).toBe(true);
    expect(log.error).not.toHaveBeenCalled();
  });
});
