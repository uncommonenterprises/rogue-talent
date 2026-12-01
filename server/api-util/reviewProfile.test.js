// Review page payloads: allow-listed copies only. The Integration SDK is a read-only double
// (write methods throw); nothing touches a real marketplace.

jest.mock('./sdk', () => ({ getSdk: jest.fn() }));
jest.mock('../log', () => ({ error: jest.fn(), info: jest.fn(), warn: jest.fn() }));

const {
  buildModelReviewPayload,
  buildClientReviewPayload,
  getTransactionRights,
  pickListingPublicData,
  isValidUserId,
  loadReviewProfile,
  computeReviewFingerprint,
} = require('./reviewProfile');

const NOW = new Date('2026-11-04T15:00:00Z');
const MODEL_ID = '11111111-0000-4000-8000-000000000001';
const CLIENT_ID = '22222222-0000-4000-8000-000000000002';

// Values that must never appear in any payload.
const SECRETS = {
  email: 'person@example.com',
  phone: '+447700900123',
  dob: '1999-04-01',
  note: 'Private decline note',
  session: 'vs_secret_session',
  acct: 'acct_secret',
  listingPrivate: 'listing-private-value',
};
const FORBIDDEN = new RegExp(
  [
    'person@example\\.com',
    '7700900123',
    '1999-04-01',
    'Private decline note',
    'vs_secret_session',
    'acct_secret',
    'listing-private-value',
    'date_of_birth',
    'business_phone',
    'phoneNumber',
    '"email"',
  ].join('|')
);

const fullUser = (
  id,
  { publicData = {}, protectedData = {}, privateData = {}, metadata = {} } = {}
) => ({
  id: { uuid: id },
  type: 'user',
  attributes: {
    state: 'active',
    banned: false,
    deleted: false,
    email: SECRETS.email,
    emailVerified: true,
    createdAt: new Date('2026-11-01T09:00:00Z'),
    profile: {
      firstName: 'Hannah',
      lastName: 'Reeve',
      displayName: 'Hannah R',
      bio: 'Bio text',
      publicData,
      protectedData: { phoneNumber: SECRETS.phone, ...protectedData },
      privateData: {
        date_of_birth: SECRETS.dob,
        rejectionReason: SECRETS.note,
        business_phone: SECRETS.phone,
        ...privateData,
      },
      metadata: { identity_verification_session_id: SECRETS.session, ...metadata },
    },
  },
  // As the Integration API returns it with include profileImage and no photo (checked on
  // ndstealth1-test, 30/11/2026).
  relationships: { profileImage: { data: null } },
});

const modelListing = (state = 'pendingApproval') => ({
  id: { uuid: 'listing-1' },
  type: 'listing',
  attributes: {
    title: 'Imogen Hart',
    description: 'About me',
    state,
    createdAt: new Date('2026-11-01T10:00:00Z'),
    price: { amount: 38000, currency: 'GBP' },
    publicData: {
      listingType: 'model-profile',
      height_cm: 175,
      location: { address: 'Manchester, UK' },
      stripeAccountId: SECRETS.acct,
    },
    privateData: { accuracyConfirmedAt: '2026-11-02T12:00:00Z', other: SECRETS.listingPrivate },
  },
  relationships: { images: { data: [{ id: { uuid: 'img-1' }, type: 'image' }] } },
});

const image = {
  id: { uuid: 'img-1' },
  type: 'image',
  attributes: {
    variants: {
      'scaled-small': { name: 'scaled-small', url: 'https://img/1-s.jpg', width: 320, height: 400 },
    },
  },
};

describe('buildModelReviewPayload', () => {
  it('returns the profile as clients see it plus the review facts, and nothing private', () => {
    const payload = buildModelReviewPayload({
      user: fullUser(MODEL_ID, { publicData: { userType: 'model' } }),
      listing: modelListing(),
      images: [image],
      stripeStatus: { identity: 'verified', bank: 'in-progress' },
      now: NOW,
    });
    expect(payload).toMatchObject({
      kind: 'model',
      userId: MODEL_ID,
      status: { decision: null, waiting: true },
      submittedAt: '2026-11-02T12:00:00.000Z',
      submittedAtSource: 'accuracyConfirmedAt',
      overdue: true,
      resubmission: false,
      stripe: { identity: 'verified', bank: 'in-progress' },
      listing: {
        title: 'Imogen Hart',
        state: 'pendingApproval',
        price: { amount: 38000, currency: 'GBP' },
        publicData: { listingType: 'model-profile', height_cm: 175 },
        images: [{ id: 'img-1', variants: { 'scaled-small': { url: 'https://img/1-s.jpg' } } }],
      },
      author: { displayName: 'Hannah R', bio: 'Bio text' },
      account: { emailVerified: true },
    });
    expect(payload.listing.publicData.stripeAccountId).toBeUndefined();
    expect(JSON.stringify(payload)).not.toMatch(FORBIDDEN);
  });
});

describe('buildClientReviewPayload', () => {
  it('returns R04 facts only: no email, phone, date of birth or decline note', () => {
    const payload = buildClientReviewPayload({
      user: fullUser(CLIENT_ID, {
        publicData: {
          userType: 'client',
          company_name: 'Northlight Studio Ltd',
          company_registration_number: '01234567',
          industry: 'fashion',
          client_website_url: 'northlight.example',
        },
        protectedData: { business_type: 'limited_company', ageConfirmed18Plus: true },
        privateData: {
          business_address: 'Unit 4, Mill Lane, Leeds',
          businessDetailsSubmittedAt: '2026-11-01T17:42:00Z',
        },
        metadata: { identity_verified: true, age_verified_18plus: true },
      }),
      permissionSet: { attributes: { initiateTransactions: 'permission/deny' } },
      now: NOW,
    });
    expect(payload).toEqual({
      kind: 'client',
      userId: CLIENT_ID,
      fingerprint: expect.stringMatching(/^v3\.[A-Za-z0-9_-]{43}$/),
      status: { decision: null, waiting: true },
      submittedAt: '2026-11-01T17:42:00.000Z',
      submittedAtSource: 'businessDetailsSubmittedAt',
      overdue: true,
      resubmission: false,
      person: {
        name: 'Hannah Reeve',
        initials: 'HR',
        hasPhoto: false,
        photo: null,
        bio: 'Bio text',
      },
      business: {
        businessType: 'limited_company',
        companyName: 'Northlight Studio Ltd',
        companyNumber: '01234567',
        industry: 'fashion',
        website: 'northlight.example',
        address: 'Unit 4, Mill Lane, Leeds',
      },
      identity: {
        status: 'verified',
        verified18Plus: true,
        ageCheckFailed: false,
        declared18Plus: true,
      },
      transactionRights: 'denied',
      account: { createdAt: '2026-11-01T09:00:00.000Z', emailVerified: true },
    });
    expect(JSON.stringify(payload)).not.toMatch(FORBIDDEN);
  });
});

describe('computeReviewFingerprint (finding 6, approve what you saw)', () => {
  const user = (profile = {}) => ({
    id: { uuid: MODEL_ID },
    attributes: {
      state: 'active',
      profile: { firstName: 'Mia', lastName: 'C', displayName: 'Mia C', bio: 'Bio', ...profile },
    },
  });
  const listing = (attrs = {}, imageIds = ['img-1', 'img-2']) => ({
    id: { uuid: 'l1' },
    attributes: {
      title: 'Mia C',
      description: 'Editorial model',
      price: { amount: 38000, currency: 'GBP' },
      publicData: { listingType: 'model-profile', height_cm: 175, hair: 'brown' },
      ...attrs,
    },
    relationships: { images: { data: imageIds.map(id => ({ id: { uuid: id } })) } },
  });
  const print = (u, l) => computeReviewFingerprint({ kind: 'model', user: u, listing: l });

  it('is stable for the same content, whatever the key order', () => {
    const a = print(user(), listing());
    const reordered = listing({
      publicData: { hair: 'brown', height_cm: 175, listingType: 'model-profile' },
    });
    expect(print(user(), reordered)).toBe(a);
    expect(a).toMatch(/^v3\.[A-Za-z0-9_-]{43}$/);
  });

  it('changes when anything the reviewer judges changes', () => {
    const base = print(user(), listing());
    [
      print(user(), listing({ title: 'Mia Carter' })),
      print(user(), listing({ description: 'Changed' })),
      print(user(), listing({ price: { amount: 99000, currency: 'GBP' } })),
      print(user(), listing({ publicData: { listingType: 'model-profile', height_cm: 160 } })),
      print(user(), listing({}, ['img-2', 'img-1'])), // photos reordered
      print(user(), listing({}, ['img-1', 'img-2', 'img-3'])), // a photo added
      print(user(), listing({}, ['img-1', 'img-9'])), // a photo swapped
      print(user({ bio: 'New bio' }), listing()),
      print(user({ displayName: 'Mia X' }), listing()),
    ].forEach(changed => expect(changed).not.toBe(base));
  });

  it('model: changes when the profile picture (avatar) is added or replaced (PC-19 Fable 5)', () => {
    const withAvatar = imageId => ({
      ...user(),
      relationships: {
        profileImage: { data: imageId ? { id: { uuid: imageId }, type: 'image' } : null },
      },
    });
    const base = print(withAvatar(null), listing());
    expect(print(withAvatar('avatar-a'), listing())).not.toBe(base);
    expect(print(withAvatar('avatar-a'), listing())).not.toBe(
      print(withAvatar('avatar-b'), listing())
    );
    expect(print(withAvatar('avatar-a'), listing())).toBe(print(withAvatar('avatar-a'), listing()));
  });

  it('ignores what the checklist does not judge (status, the Stripe id stamp, other users)', () => {
    const base = print(user(), listing());
    const stamped = listing({
      publicData: {
        listingType: 'model-profile',
        height_cm: 175,
        hair: 'brown',
        stripeAccountId: 'acct_1',
      },
      state: 'published',
    });
    expect(print(user(), stamped)).toBe(base);
    const otherUser = user();
    otherUser.id.uuid = CLIENT_ID;
    expect(print(otherUser, listing())).not.toBe(base);
  });

  it('client: changes with the business details, not with identity status', () => {
    const client = (pub = {}, meta = {}) => ({
      id: { uuid: CLIENT_ID },
      attributes: {
        profile: {
          firstName: 'Hannah',
          publicData: { userType: 'client', company_name: 'Northlight Ltd', ...pub },
          protectedData: { business_type: 'limited_company' },
          privateData: { business_address: 'Leeds' },
          metadata: meta,
        },
      },
    });
    const base = computeReviewFingerprint({ kind: 'client', user: client() });
    expect(
      computeReviewFingerprint({ kind: 'client', user: client({}, { identity_verified: true }) })
    ).toBe(base);
    expect(
      computeReviewFingerprint({ kind: 'client', user: client({ company_name: 'Other Ltd' }) })
    ).not.toBe(base);
  });

  it('client: changes when the bio is added or edited (PC-19 Fable 4)', () => {
    const client = bio => ({
      id: { uuid: CLIENT_ID },
      attributes: { profile: { firstName: 'Hannah', bio, publicData: { userType: 'client' } } },
      relationships: { profileImage: { data: null } },
    });
    const print = bio => computeReviewFingerprint({ kind: 'client', user: client(bio) });
    expect(print('We shoot lookbooks')).toBe(print('We shoot lookbooks'));
    expect(print('We shoot lookbooks')).not.toBe(print(undefined));
    expect(print('We shoot lookbooks')).not.toBe(print('Call me on 07700 900123'));
  });

  it('client: changes when the profile photo is added or replaced (PC-19)', () => {
    const client = imageId => ({
      id: { uuid: CLIENT_ID },
      attributes: {
        profile: { firstName: 'Hannah', publicData: { userType: 'client' }, protectedData: {} },
      },
      relationships: imageId
        ? { profileImage: { data: { id: { uuid: imageId }, type: 'image' } } }
        : {},
    });
    const print = imageId => computeReviewFingerprint({ kind: 'client', user: client(imageId) });
    expect(print('img-a')).toBe(print('img-a'));
    expect(print('img-a')).not.toBe(print(null));
    expect(print('img-a')).not.toBe(print('img-b'));
  });
});

describe('small helpers', () => {
  it('maps transaction rights', () => {
    expect(getTransactionRights({ attributes: { initiateTransactions: 'permission/allow' } })).toBe(
      'allowed'
    );
    expect(getTransactionRights({ attributes: { initiateTransactions: 'permission/deny' } })).toBe(
      'denied'
    );
    expect(getTransactionRights(null)).toBe('unknown');
  });

  it('drops internal listing stamps', () => {
    expect(pickListingPublicData({ a: 1, stripeAccountId: 'acct_x' })).toEqual({ a: 1 });
  });

  it('accepts only UUID-shaped ids', () => {
    expect(isValidUserId(MODEL_ID)).toBe(true);
    expect(isValidUserId('../users')).toBe(false);
    expect(isValidUserId(undefined)).toBe(false);
  });
});

// ================ loadReviewProfile ================ //

const forbidden = name => () => {
  throw new Error(`write method ${name} must never be called`);
};

const makeSdk = ({ userRes, userError, listings = [], included = [] }) => ({
  users: {
    show: jest.fn(() => (userError ? Promise.reject(userError) : Promise.resolve(userRes))),
    updateProfile: forbidden('users.updateProfile'),
    updatePermissions: forbidden('users.updatePermissions'),
  },
  listings: {
    query: jest.fn(() => Promise.resolve({ data: { data: listings, included } })),
    update: forbidden('listings.update'),
    approve: forbidden('listings.approve'),
    close: forbidden('listings.close'),
    open: forbidden('listings.open'),
  },
});

const stripe = () => Promise.resolve({ identity: 'not-started', bank: 'not-started' });

describe('loadReviewProfile', () => {
  it('answers a malformed id without any API call', async () => {
    const sdk = makeSdk({});
    expect(await loadReviewProfile({ integrationSdk: sdk, userId: 'nope' })).toEqual({
      kind: 'not-waiting',
    });
    expect(sdk.users.show).not.toHaveBeenCalled();
  });

  it('answers an unknown id (404) as not waiting', async () => {
    const sdk = makeSdk({ userError: { status: 404 } });
    expect(await loadReviewProfile({ integrationSdk: sdk, userId: MODEL_ID })).toEqual({
      kind: 'not-waiting',
    });
  });

  it('loads a model with a submitted listing, images and Stripe status', async () => {
    const sdk = makeSdk({
      userRes: { data: { data: fullUser(MODEL_ID, { publicData: { userType: 'model' } }) } },
      listings: [modelListing('pendingApproval')],
      included: [image],
    });
    const payload = await loadReviewProfile({
      integrationSdk: sdk,
      userId: MODEL_ID,
      getStripeStatus: stripe,
      now: () => NOW,
    });
    expect(payload.kind).toBe('model');
    expect(payload.listing.images).toHaveLength(1);
    expect(sdk.users.show).toHaveBeenCalledWith({
      id: MODEL_ID,
      include: ['effectivePermissionSet', 'stripeAccount', 'profileImage'],
      'fields.image': [
        'variants.square-small2x',
        'variants.scaled-medium',
        'variants.scaled-xlarge',
      ],
    });
    expect(sdk.listings.query).toHaveBeenCalledWith(
      expect.objectContaining({ authorId: MODEL_ID, include: ['images'] })
    );
    expect(JSON.stringify(payload)).not.toMatch(FORBIDDEN);
  });

  it('PC-19 Fable 5: a model payload carries the avatar; a read without it fails', async () => {
    const model = fullUser(MODEL_ID, { publicData: { userType: 'model' } });
    model.relationships = { profileImage: { data: { id: { uuid: 'avatar-m' }, type: 'image' } } };
    const avatar = {
      id: { uuid: 'avatar-m' },
      type: 'image',
      attributes: {
        variants: { 'scaled-medium': { name: 'scaled-medium', url: 'https://img/avatar-m.jpg' } },
      },
    };
    const sdk = makeSdk({
      userRes: { data: { data: model, included: [avatar] } },
      listings: [modelListing('pendingApproval')],
      included: [image],
    });
    const payload = await loadReviewProfile({
      integrationSdk: sdk,
      userId: MODEL_ID,
      getStripeStatus: stripe,
      now: () => NOW,
    });
    expect(payload.author).toMatchObject({
      hasPhoto: true,
      photo: { id: 'avatar-m', variants: { 'scaled-medium': { url: 'https://img/avatar-m.jpg' } } },
    });
    // The same profile without the relationship in the read: refused, not "no photo".
    delete model.relationships;
    const blind = makeSdk({
      userRes: { data: { data: model } },
      listings: [modelListing('pendingApproval')],
    });
    await expect(
      loadReviewProfile({ integrationSdk: blind, userId: MODEL_ID, getStripeStatus: stripe })
    ).rejects.toMatchObject({ code: 'profile-photo-not-read' });
  });

  it("RT-FB-03 recheck: a copied listing stamp is never read as the applicant's Stripe account", async () => {
    // No stripeAccount relationship of their own; the listing carries someone else's acct id.
    const stripeSpy = jest.fn(stripe);
    const sdk = makeSdk({
      userRes: { data: { data: fullUser(MODEL_ID, { publicData: { userType: 'model' } }) } },
      listings: [modelListing('pendingApproval')],
      included: [image],
    });
    const payload = await loadReviewProfile({
      integrationSdk: sdk,
      userId: MODEL_ID,
      getStripeStatus: stripeSpy,
      now: () => NOW,
    });
    expect(payload.kind).toBe('model');
    expect(stripeSpy).toHaveBeenCalledWith(null);
    expect(stripeSpy).not.toHaveBeenCalledWith(SECRETS.acct);
  });

  it("RT-FB-03 recheck: the review page reads the applicant's own Stripe account", async () => {
    const stripeSpy = jest.fn(stripe);
    const model = fullUser(MODEL_ID, { publicData: { userType: 'model' } });
    model.relationships = {
      ...model.relationships,
      stripeAccount: { data: { id: { uuid: 'sa-own' }, type: 'stripeAccount' } },
    };
    const own = {
      id: { uuid: 'sa-own' },
      type: 'stripeAccount',
      attributes: { stripeAccountId: 'acct_own' },
    };
    const sdk = makeSdk({
      userRes: { data: { data: model, included: [own] } },
      listings: [modelListing('pendingApproval')],
      included: [image],
    });
    await loadReviewProfile({
      integrationSdk: sdk,
      userId: MODEL_ID,
      getStripeStatus: stripeSpy,
      now: () => NOW,
    });
    expect(stripeSpy).toHaveBeenCalledWith('acct_own');
  });

  it('a model with only a draft is not waiting', async () => {
    const sdk = makeSdk({
      userRes: { data: { data: fullUser(MODEL_ID, { publicData: { userType: 'model' } }) } },
      listings: [modelListing('draft')],
    });
    expect(
      await loadReviewProfile({ integrationSdk: sdk, userId: MODEL_ID, getStripeStatus: stripe })
    ).toEqual({ kind: 'not-waiting' });
  });

  it('loads a submitted client with their transaction rights', async () => {
    const client = fullUser(CLIENT_ID, {
      publicData: { userType: 'client' },
      privateData: { businessDetailsSubmittedAt: '2026-11-01T17:42:00Z' },
    });
    client.relationships = {
      effectivePermissionSet: { data: { id: { uuid: 'ps-1' }, type: 'permissionSet' } },
      profileImage: { data: { id: { uuid: 'avatar-1' }, type: 'image' } },
    };
    const sdk = makeSdk({
      userRes: {
        data: {
          data: client,
          included: [
            {
              id: { uuid: 'ps-1' },
              type: 'permissionSet',
              attributes: { initiateTransactions: 'permission/allow' },
            },
            {
              id: { uuid: 'avatar-1' },
              type: 'image',
              attributes: {
                variants: {
                  'scaled-medium': {
                    name: 'scaled-medium',
                    url: 'https://img/avatar-m.jpg',
                    width: 750,
                    height: 1000,
                  },
                },
              },
            },
          ],
        },
      },
    });
    const payload = await loadReviewProfile({
      integrationSdk: sdk,
      userId: CLIENT_ID,
      now: () => NOW,
    });
    expect(payload.kind).toBe('client');
    expect(payload.transactionRights).toBe('allowed');
    // PC-19: the profile photo is shown, and it is part of the fingerprint.
    expect(payload.person.hasPhoto).toBe(true);
    expect(payload.person.photo).toEqual({
      id: 'avatar-1',
      variants: {
        'scaled-medium': {
          name: 'scaled-medium',
          url: 'https://img/avatar-m.jpg',
          width: 750,
          height: 1000,
        },
      },
    });
    expect(payload.fingerprint).toBe(computeReviewFingerprint({ kind: 'client', user: client }));
    expect(JSON.stringify(payload)).not.toMatch(FORBIDDEN);
  });

  const submittedClient = relationships => {
    const client = fullUser(CLIENT_ID, {
      publicData: { userType: 'client' },
      privateData: { businessDetailsSubmittedAt: '2026-11-01T17:42:00Z' },
    });
    client.relationships = relationships;
    return client;
  };

  it('PC-19 Fable 2: a client read without the profileImage relationship fails, not "no photo"', async () => {
    for (const relationships of [undefined, {}, { profileImage: {} }]) {
      const sdk = makeSdk({ userRes: { data: { data: submittedClient(relationships) } } });
      // eslint-disable-next-line no-await-in-loop
      await expect(
        loadReviewProfile({ integrationSdk: sdk, userId: CLIENT_ID, now: () => NOW })
      ).rejects.toMatchObject({ code: 'profile-photo-not-read' });
    }
  });

  it('PC-19 Fable 2: a photo id without a loadable image is "has a photo", not "no photo"', async () => {
    const photo = { profileImage: { data: { id: { uuid: 'avatar-1' }, type: 'image' } } };
    const defaultOnly = {
      id: { uuid: 'avatar-1' },
      type: 'image',
      attributes: { variants: { default: { name: 'default', url: 'https://img/d.jpg' } } },
    };
    for (const included of [[], [defaultOnly]]) {
      const sdk = makeSdk({ userRes: { data: { data: submittedClient(photo), included } } });
      // eslint-disable-next-line no-await-in-loop
      const payload = await loadReviewProfile({
        integrationSdk: sdk,
        userId: CLIENT_ID,
        now: () => NOW,
      });
      expect(payload.person).toMatchObject({ hasPhoto: true, photo: null });
    }
    // No photo at all.
    const none = makeSdk({
      userRes: { data: { data: submittedClient({ profileImage: { data: null } }) } },
    });
    const payload = await loadReviewProfile({
      integrationSdk: none,
      userId: CLIENT_ID,
      now: () => NOW,
    });
    expect(payload.person).toMatchObject({ hasPhoto: false, photo: null });
  });

  it('a client who has not submitted, a staff account, or a banned account is not waiting', async () => {
    const notSubmitted = makeSdk({
      userRes: { data: { data: fullUser(CLIENT_ID, { publicData: { userType: 'client' } }) } },
    });
    const staff = makeSdk({
      userRes: { data: { data: fullUser(CLIENT_ID, { metadata: { roles: ['reviewer'] } }) } },
    });
    const bannedUser = fullUser(CLIENT_ID, {
      publicData: { userType: 'client' },
      privateData: { businessDetailsSubmittedAt: '2026-11-01T17:42:00Z' },
    });
    bannedUser.attributes.banned = true;
    const banned = makeSdk({ userRes: { data: { data: bannedUser } } });
    for (const sdk of [notSubmitted, staff, banned]) {
      // eslint-disable-next-line no-await-in-loop
      expect(await loadReviewProfile({ integrationSdk: sdk, userId: CLIENT_ID })).toEqual({
        kind: 'not-waiting',
      });
    }
  });

  it('passes other errors (e.g. 429) on to the endpoint', async () => {
    const sdk = makeSdk({ userError: { status: 429 } });
    await expect(loadReviewProfile({ integrationSdk: sdk, userId: MODEL_ID })).rejects.toEqual({
      status: 429,
    });
  });
});
