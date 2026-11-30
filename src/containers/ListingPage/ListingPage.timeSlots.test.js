// F8 (CEO decision 29/11/2026): the profile page loads a model's time slots only for a viewer who
// would see the free dates (availabilityViewer.js): an approved client who may book now, or the
// model on their own profile. Never for logged-out visitors, clients still in review, declined or
// not yet identity-verified, or models looking at someone else.

// Pins "now" to Tue 10 Nov 2026 (loadData asks for this month and next from today). Keep first.
import '../../util/testClock';

import configureStore from '../../store';
import { types as sdkTypes } from '../../util/sdkLoader';
import { createCurrentUser } from '../../util/testData';
import { addMarketplaceEntities } from '../../ducks/marketplaceData.duck';

import { fetchTimeSlots, fetchTimeSlotsForViewer, loadData } from './ListingPage.duck';

const { UUID } = sdkTypes;

const LISTING_ID = 'listing-model-1';
const AUTHOR_ID = 'model-author';

const listingResource = ({ state = 'published' } = {}) => ({
  id: new UUID(LISTING_ID),
  type: 'listing',
  attributes: {
    title: 'Ava',
    description: 'Model',
    state,
    deleted: false,
    availabilityPlan: { type: 'availability-plan/day', timezone: 'Europe/London', entries: [] },
    publicData: {
      listingType: 'model-profile',
      transactionProcessAlias: 'default-booking/release-1',
      unitType: 'day',
    },
  },
  relationships: {
    author: { data: { id: new UUID(AUTHOR_ID), type: 'user' } },
  },
});

const authorResource = {
  id: new UUID(AUTHOR_ID),
  type: 'user',
  attributes: {
    banned: false,
    deleted: false,
    profile: { displayName: 'Ava M', abbreviatedName: 'AM', publicData: { userType: 'model' } },
  },
};

const listingResponse = opts => ({
  data: { data: listingResource(opts), included: [authorResource] },
});

const user = ({ id = 'viewer', userType = 'client', metadata = {}, state = 'active' } = {}) =>
  createCurrentUser(id, {
    state,
    profile: {
      displayName: 'Ben C',
      abbreviatedName: 'BC',
      publicData: userType ? { userType } : {},
      metadata,
      privateData: {},
    },
  });

// Client business details submitted, so "no decision yet" reads as pending review.
const submittedClient = metadata =>
  createCurrentUser('viewer', {
    state: 'active',
    profile: {
      displayName: 'Ben C',
      abbreviatedName: 'BC',
      publicData: { userType: 'client' },
      metadata,
      privateData: { businessDetailsSubmittedAt: '2026-11-20T10:00:00.000Z' },
    },
  });

const APPROVED_VERIFIED = {
  reviewDecision: 'approved',
  identity_verified: true,
  age_verified_18plus: true,
};

const config = {
  layout: { listingImage: { aspectWidth: 4, aspectHeight: 5, variantPrefix: 'listing-card' } },
  listing: { listingFields: [] },
  accessControl: { marketplace: { private: false } },
};

const makeSdk = ({ currentUser = null, listingState } = {}) => ({
  listings: { show: jest.fn(() => Promise.resolve(listingResponse({ state: listingState }))) },
  reviews: { query: jest.fn(() => Promise.resolve({ data: { data: [], included: [] } })) },
  timeslots: { query: jest.fn(() => Promise.resolve({ data: { data: [], included: [] } })) },
  currentUser: {
    show: jest.fn(() =>
      currentUser
        ? Promise.resolve({ data: { data: currentUser, included: [] } })
        : Promise.reject(new Error('not logged in'))
    ),
  },
  authInfo: jest.fn(() => Promise.resolve({})),
});

const makeStore = ({ isAuthenticated, currentUser, sdk }) =>
  configureStore({
    initialState: {
      auth: { isAuthenticated, authInfoLoaded: true },
      user: {
        currentUser: currentUser || null,
        // The review-tool link check would call our own server; not under test here.
        currentUserReviewAccessFor: currentUser?.id?.uuid || 'viewer',
      },
    },
    sdk,
  });

// Let the fire-and-forget time slot fetch from loadData run to completion.
const flush = () => new Promise(resolve => setTimeout(resolve, 0));

const runLoadData = async ({ isAuthenticated, currentUser, listingState }) => {
  const sdk = makeSdk({ currentUser, listingState });
  const store = makeStore({ isAuthenticated, currentUser, sdk });
  await loadData({ id: LISTING_ID }, null, config)(store.dispatch, store.getState, sdk);
  await flush();
  await flush();
  return { sdk, store };
};

describe('ListingPage time slots load only for viewers who see the free dates (F8)', () => {
  const originalFlow = process.env.REACT_APP_ACCOUNT_STATUS_FLOW_ENABLED;
  const originalId = process.env.REACT_APP_IDENTITY_VERIFICATION_ENABLED;
  beforeEach(() => {
    process.env.REACT_APP_ACCOUNT_STATUS_FLOW_ENABLED = 'true';
    process.env.REACT_APP_IDENTITY_VERIFICATION_ENABLED = 'true';
  });
  afterEach(() => {
    const restore = (key, value) => {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    };
    restore('REACT_APP_ACCOUNT_STATUS_FLOW_ENABLED', originalFlow);
    restore('REACT_APP_IDENTITY_VERIFICATION_ENABLED', originalId);
  });

  describe('loadData does not request time slots', () => {
    it('for a logged-out visitor', async () => {
      const { sdk, store } = await runLoadData({ isAuthenticated: false, currentUser: null });
      expect(sdk.listings.show).toHaveBeenCalled();
      expect(sdk.timeslots.query).not.toHaveBeenCalled();
      expect(store.getState().ListingPage.monthlyTimeSlots).toEqual({});
    });

    it('for a client still waiting for review', async () => {
      const { sdk } = await runLoadData({
        isAuthenticated: true,
        currentUser: submittedClient({}),
      });
      expect(sdk.timeslots.query).not.toHaveBeenCalled();
    });

    it('for a declined client', async () => {
      const { sdk } = await runLoadData({
        isAuthenticated: true,
        currentUser: user({ metadata: { reviewDecision: 'declined' } }),
      });
      expect(sdk.timeslots.query).not.toHaveBeenCalled();
    });

    it('for an approved client who has not verified their identity', async () => {
      const { sdk } = await runLoadData({
        isAuthenticated: true,
        currentUser: user({ metadata: { reviewDecision: 'approved' } }),
      });
      expect(sdk.timeslots.query).not.toHaveBeenCalled();
    });

    it('for an approved, verified client whose Sharetribe user is not active', async () => {
      const { sdk } = await runLoadData({
        isAuthenticated: true,
        currentUser: user({ metadata: APPROVED_VERIFIED, state: 'pendingApproval' }),
      });
      expect(sdk.timeslots.query).not.toHaveBeenCalled();
    });

    it('for an account that does not say it is a client', async () => {
      const { sdk } = await runLoadData({
        isAuthenticated: true,
        currentUser: user({ userType: null, metadata: APPROVED_VERIFIED }),
      });
      expect(sdk.timeslots.query).not.toHaveBeenCalled();
    });

    it("for a model viewing another model's profile", async () => {
      const { sdk } = await runLoadData({
        isAuthenticated: true,
        currentUser: user({ userType: 'model', metadata: { reviewDecision: 'approved' } }),
      });
      expect(sdk.timeslots.query).not.toHaveBeenCalled();
    });

    it('for an approved client on a closed profile', async () => {
      const { sdk } = await runLoadData({
        isAuthenticated: true,
        currentUser: user({ metadata: APPROVED_VERIFIED }),
        listingState: 'closed',
      });
      expect(sdk.timeslots.query).not.toHaveBeenCalled();
    });
  });

  describe('loadData requests time slots', () => {
    it('for an approved, verified client (the first two months, as before)', async () => {
      const { sdk, store } = await runLoadData({
        isAuthenticated: true,
        currentUser: user({ metadata: APPROVED_VERIFIED }),
      });
      expect(sdk.timeslots.query).toHaveBeenCalledTimes(2);
      expect(sdk.timeslots.query.mock.calls[0][0]).toEqual(
        expect.objectContaining({ listingId: new UUID(LISTING_ID), perPage: 500, page: 1 })
      );
      // This month and next, from the pinned "now" (10 Nov 2026)
      expect(Object.keys(store.getState().ListingPage.monthlyTimeSlots).sort()).toEqual([
        '2026-11',
        '2026-12',
      ]);
    });

    it('for the model on their own profile (the preview)', async () => {
      const { sdk } = await runLoadData({
        isAuthenticated: true,
        currentUser: user({ id: AUTHOR_ID, userType: 'model' }),
      });
      expect(sdk.timeslots.query).toHaveBeenCalledTimes(2);
    });

    it('for the owner even when their profile is closed (the preview still shows)', async () => {
      const { sdk } = await runLoadData({
        isAuthenticated: true,
        currentUser: user({ id: AUTHOR_ID, userType: 'model' }),
        listingState: 'closed',
      });
      expect(sdk.timeslots.query).toHaveBeenCalledTimes(2);
    });
  });

  describe('waiting for the current user', () => {
    it('defers the decision until the signed-in user has loaded, then fetches for an approved client', async () => {
      const approvedClient = user({ metadata: APPROVED_VERIFIED });
      const sdk = makeSdk({ currentUser: approvedClient });
      const store = makeStore({ isAuthenticated: true, currentUser: null, sdk });
      store.dispatch(addMarketplaceEntities(listingResponse(), { listingFields: [] }));

      await store.dispatch(fetchTimeSlotsForViewer(new UUID(LISTING_ID)));

      expect(sdk.currentUser.show).toHaveBeenCalled();
      expect(store.getState().user.currentUser.id.uuid).toBe('viewer');
      expect(sdk.timeslots.query).toHaveBeenCalledTimes(2);
    });

    it('defers the decision until the signed-in user has loaded, then skips a pending client', async () => {
      const sdk = makeSdk({ currentUser: submittedClient({}) });
      const store = makeStore({ isAuthenticated: true, currentUser: null, sdk });
      store.dispatch(addMarketplaceEntities(listingResponse(), { listingFields: [] }));

      await store.dispatch(fetchTimeSlotsForViewer(new UUID(LISTING_ID)));

      expect(sdk.currentUser.show).toHaveBeenCalled();
      expect(sdk.timeslots.query).not.toHaveBeenCalled();
    });

    it('fetches nothing when the signed-in user cannot be loaded', async () => {
      // Authenticated, but the user fetch fails: the viewer stays unknown, so nothing loads.
      const sdk = makeSdk({ currentUser: null });
      const store = makeStore({ isAuthenticated: true, currentUser: null, sdk });
      store.dispatch(addMarketplaceEntities(listingResponse(), { listingFields: [] }));

      const result = await store.dispatch(fetchTimeSlotsForViewer(new UUID(LISTING_ID)));

      expect(result).toEqual([]);
      expect(sdk.currentUser.show).toHaveBeenCalled();
      expect(sdk.timeslots.query).not.toHaveBeenCalled();
    });
  });

  describe('later-month fetches (calendar and date picker) use the same gate', () => {
    const start = new Date('2027-02-01T00:00:00.000Z');
    const end = new Date('2027-03-01T00:00:00.000Z');

    const storeWithListing = ({ isAuthenticated, currentUser }) => {
      const sdk = makeSdk({ currentUser });
      const store = makeStore({ isAuthenticated, currentUser, sdk });
      store.dispatch(addMarketplaceEntities(listingResponse(), { listingFields: [] }));
      return { sdk, store };
    };

    it('refuses a logged-out visitor without marking the month as loaded', async () => {
      const { sdk, store } = storeWithListing({ isAuthenticated: false, currentUser: null });
      const result = await store.dispatch(
        fetchTimeSlots(new UUID(LISTING_ID), start, end, 'Europe/London')
      );
      expect(result).toEqual([]);
      expect(sdk.timeslots.query).not.toHaveBeenCalled();
      expect(store.getState().ListingPage.monthlyTimeSlots).toEqual({});
    });

    it('refuses a pending client', async () => {
      const { sdk, store } = storeWithListing({
        isAuthenticated: true,
        currentUser: submittedClient({}),
      });
      await store.dispatch(fetchTimeSlots(new UUID(LISTING_ID), start, end, 'Europe/London'));
      expect(sdk.timeslots.query).not.toHaveBeenCalled();
    });

    it('refuses when the listing is not in the store', async () => {
      const sdk = makeSdk();
      const currentUser = user({ metadata: APPROVED_VERIFIED });
      const store = makeStore({ isAuthenticated: true, currentUser, sdk });
      await store.dispatch(fetchTimeSlots(new UUID(LISTING_ID), start, end, 'Europe/London'));
      expect(sdk.timeslots.query).not.toHaveBeenCalled();
    });

    it('allows an approved, verified client', async () => {
      const { sdk, store } = storeWithListing({
        isAuthenticated: true,
        currentUser: user({ metadata: APPROVED_VERIFIED }),
      });
      await store.dispatch(fetchTimeSlots(new UUID(LISTING_ID), start, end, 'Europe/London'));
      expect(sdk.timeslots.query).toHaveBeenCalledTimes(1);
      expect(store.getState().ListingPage.monthlyTimeSlots['2027-02']).toEqual(
        expect.objectContaining({ timeSlots: [], fetchTimeSlotsInProgress: false })
      );
    });

    it('allows the owner', async () => {
      const { sdk, store } = storeWithListing({
        isAuthenticated: true,
        currentUser: user({ id: AUTHOR_ID, userType: 'model' }),
      });
      await store.dispatch(fetchTimeSlots(new UUID(LISTING_ID), start, end, 'Europe/London'));
      expect(sdk.timeslots.query).toHaveBeenCalledTimes(1);
    });
  });

  describe('with the account-status flow switched off', () => {
    beforeEach(() => {
      process.env.REACT_APP_ACCOUNT_STATUS_FLOW_ENABLED = 'false';
      process.env.REACT_APP_IDENTITY_VERIFICATION_ENABLED = 'false';
    });

    it('requests time slots for an active client', async () => {
      const { sdk } = await runLoadData({ isAuthenticated: true, currentUser: user() });
      expect(sdk.timeslots.query).toHaveBeenCalledTimes(2);
    });

    it('still does not request them for a logged-out visitor', async () => {
      const { sdk } = await runLoadData({ isAuthenticated: false, currentUser: null });
      expect(sdk.timeslots.query).not.toHaveBeenCalled();
    });
  });
});
