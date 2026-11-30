/**
 * @jest-environment node
 */
// F8 (CEO decision 29/11/2026): the server render never loads a model's time slots, for anyone,
// so they are never in the server-rendered HTML or in the preloaded state sent with it. Runs
// without a browser window, like server/dataLoader.js does.

import configureStore from '../../store';
import { types as sdkTypes } from '../../util/sdkLoader';
import { createCurrentUser } from '../../util/testData';

import { fetchTimeSlots, loadData } from './ListingPage.duck';

const { UUID } = sdkTypes;

const LISTING_ID = 'listing-model-ssr';
const AUTHOR_ID = 'model-author-ssr';

const listingResponse = {
  data: {
    data: {
      id: new UUID(LISTING_ID),
      type: 'listing',
      attributes: {
        title: 'Ava',
        description: 'Model',
        state: 'published',
        deleted: false,
        availabilityPlan: { type: 'availability-plan/day', timezone: 'Europe/London', entries: [] },
        publicData: {
          listingType: 'model-profile',
          transactionProcessAlias: 'default-booking/release-1',
          unitType: 'day',
        },
      },
      relationships: { author: { data: { id: new UUID(AUTHOR_ID), type: 'user' } } },
    },
    included: [
      {
        id: new UUID(AUTHOR_ID),
        type: 'user',
        attributes: {
          banned: false,
          deleted: false,
          profile: {
            displayName: 'Ava M',
            abbreviatedName: 'AM',
            publicData: { userType: 'model' },
          },
        },
      },
    ],
  },
};

const approvedClient = createCurrentUser('client-ssr', {
  state: 'active',
  profile: {
    displayName: 'Ben C',
    abbreviatedName: 'BC',
    publicData: { userType: 'client' },
    metadata: { reviewDecision: 'approved', identity_verified: true, age_verified_18plus: true },
    privateData: {},
  },
});

const config = {
  layout: { listingImage: { aspectWidth: 4, aspectHeight: 5, variantPrefix: 'listing-card' } },
  listing: { listingFields: [] },
  accessControl: { marketplace: { private: false } },
};

const makeSdk = currentUser => ({
  listings: { show: jest.fn(() => Promise.resolve(listingResponse)) },
  reviews: { query: jest.fn(() => Promise.resolve({ data: { data: [], included: [] } })) },
  timeslots: { query: jest.fn(() => Promise.resolve({ data: { data: [], included: [] } })) },
  currentUser: {
    show: jest.fn(() => Promise.resolve({ data: { data: currentUser, included: [] } })),
  },
  authInfo: jest.fn(() => Promise.resolve({})),
});

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

describe('server render and time slots (F8)', () => {
  const originalFlow = process.env.REACT_APP_ACCOUNT_STATUS_FLOW_ENABLED;
  beforeEach(() => {
    process.env.REACT_APP_ACCOUNT_STATUS_FLOW_ENABLED = 'true';
  });
  afterEach(() => {
    if (originalFlow === undefined) {
      delete process.env.REACT_APP_ACCOUNT_STATUS_FLOW_ENABLED;
    } else {
      process.env.REACT_APP_ACCOUNT_STATUS_FLOW_ENABLED = originalFlow;
    }
  });

  it('runs without a window', () => {
    expect(typeof window).toBe('undefined');
  });

  const cases = [
    ['a logged-out visitor', { isAuthenticated: false, currentUser: null }],
    ['an approved, verified client', { isAuthenticated: true, currentUser: approvedClient }],
    [
      'the model on their own profile',
      {
        isAuthenticated: true,
        currentUser: createCurrentUser(AUTHOR_ID, {
          profile: {
            displayName: 'Ava M',
            abbreviatedName: 'AM',
            publicData: { userType: 'model' },
          },
        }),
      },
    ],
  ];

  it.each(cases)(
    'loadData never requests time slots on the server for %s, and none reach the preloaded state',
    async (_label, { isAuthenticated, currentUser }) => {
      const sdk = makeSdk(currentUser);
      const store = configureStore({
        initialState: { auth: { isAuthenticated, authInfoLoaded: true }, user: { currentUser } },
        sdk,
      });

      await loadData({ id: LISTING_ID }, null, config)(store.dispatch, store.getState, sdk);
      await flush();

      expect(sdk.listings.show).toHaveBeenCalled();
      expect(sdk.timeslots.query).not.toHaveBeenCalled();

      // What server/renderer.js serialises into the page as the preloaded state.
      const preloaded = JSON.parse(JSON.stringify(store.getState()));
      expect(preloaded.ListingPage.monthlyTimeSlots).toEqual({});
      expect(preloaded.ListingPage.timeSlotsForDate).toEqual({});
      expect(JSON.stringify(preloaded)).not.toContain('"type":"timeSlot"');
    }
  );

  it('a direct time slot fetch is refused on the server', async () => {
    const sdk = makeSdk(approvedClient);
    const store = configureStore({
      initialState: {
        auth: { isAuthenticated: true, authInfoLoaded: true },
        user: { currentUser: approvedClient },
      },
      sdk,
    });
    const result = await store.dispatch(
      fetchTimeSlots(
        new UUID(LISTING_ID),
        new Date('2027-02-01T00:00:00.000Z'),
        new Date('2027-03-01T00:00:00.000Z'),
        'Europe/London'
      )
    );
    expect(result).toEqual([]);
    expect(sdk.timeslots.query).not.toHaveBeenCalled();
  });
});
