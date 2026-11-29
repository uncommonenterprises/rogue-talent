import React from 'react';
import '@testing-library/jest-dom';

import { types as sdkTypes } from '../../util/sdkLoader';
import {
  createCurrentUser,
  createListing,
  createStock,
  createUser,
  fakeIntl,
} from '../../util/testData';
import { renderToString } from 'react-dom/server';
import { hydrateRoot } from 'react-dom/client';
import { act } from 'react';
import {
  renderWithProviders as render,
  testingLibrary,
  getRouteConfiguration,
  getHostedConfiguration,
  TestProvider,
} from '../../util/testHelpers';
import { TIME_SLOT_TIME } from '../../util/types';

import OrderPanel from './OrderPanel';

const { screen, waitFor } = testingLibrary;

const { Money, UUID } = sdkTypes;
const noop = () => null;

const today = new Date();
const currentYear = today.getUTCFullYear();
const m = today.getUTCMonth() + 1;
const currentMonth = m < 10 ? `0${m}` : m;
const currentDay = today.getUTCDate();

const listingTypes = [
  {
    id: 'rent-bicycles-daily',
    transactionProcess: {
      name: 'default-booking',
      alias: 'default-booking/release-1',
    },
    unitType: 'day',
  },
  {
    id: 'rent-bicycles-nightly',
    transactionProcess: {
      name: 'default-booking',
      alias: 'default-booking/release-1',
    },
    unitType: 'night',
  },
  {
    id: 'rent-bicycles-hourly',
    transactionProcess: {
      name: 'default-booking',
      alias: 'default-booking/release-1',
    },
    unitType: 'hour',
  },
  {
    id: 'sell-bicycles',
    transactionProcess: {
      name: 'default-purchase',
      alias: 'default-purchase/release-1',
    },
    unitType: 'item',
    stockType: 'multipleItems',
  },
];

const listingFields = [
  {
    key: 'cat',
    scope: 'public',
    listingTypeConfig: {
      limitToListingTypeIds: true,
      listingTypeIds: ['sell-bicycles'],
    },
    schemaType: 'enum',
    enumOptions: [{ option: 'cat_1', label: 'Cat 1' }, { option: 'cat_2', label: 'Cat 2' }],
    filterConfig: {
      showFilter: true,
      label: 'Cat',
      group: 'primary',
    },
    showConfig: {
      label: 'Cat',
    },
    saveConfig: {
      label: 'Cat',
    },
  },
  {
    key: 'amenities',
    scope: 'public',
    listingTypeConfig: {
      limitToListingTypeIds: true,
      listingTypeIds: ['rent-bicycles-daily', 'rent-bicycles-nightly', 'rent-bicycles-hourly'],
    },
    schemaType: 'multi-enum',
    enumOptions: [{ option: 'dog_1', label: 'Dog 1' }, { option: 'dog_2', label: 'Dog 2' }],
    filterConfig: {
      showFilter: true,
      label: 'Amenities',
      //searchMode: 'has_all',
      group: 'secondary',
    },
    showConfig: {
      label: 'Category',
    },
    saveConfig: {
      label: 'Category',
    },
  },
];

const timeSlots = [
  {
    id: new UUID(1),
    type: 'timeSlot',
    attributes: {
      start: new Date(`${currentYear}-${currentMonth}-14T09:00:00Z`),
      end: new Date(`${currentYear}-${currentMonth}-14T10:00:00Z`),
      type: TIME_SLOT_TIME,
    },
  },
  {
    id: new UUID(2),
    type: 'timeSlot',
    attributes: {
      start: new Date(`${currentYear}-${currentMonth}-14T16:00:00Z`),
      end: new Date(`${currentYear}-${currentMonth}-14T20:00:00Z`),
      type: TIME_SLOT_TIME,
    },
  },
  {
    id: new UUID(3),
    type: 'timeSlot',
    attributes: {
      start: new Date(`${currentYear}-${currentMonth}-20T09:00:00Z`),
      end: new Date(`${currentYear}-${currentMonth}-22T18:00:00Z`),
      type: TIME_SLOT_TIME,
    },
  },
  {
    id: new UUID(4),
    type: 'timeSlot',
    attributes: {
      start: new Date(`${currentYear}-${currentMonth}-17T09:00:00Z`),
      end: new Date(`${currentYear}-${currentMonth}-17T18:00:00Z`),
      type: TIME_SLOT_TIME,
    },
  },
  {
    id: new UUID(5),
    type: 'timeSlot',
    attributes: {
      start: new Date(`${currentYear}-${currentMonth}-28T09:00:00Z`),
      end: new Date(`${currentYear}-${currentMonth + 1}-03T18:00:00Z`),
      type: TIME_SLOT_TIME,
    },
  },
];

const getConfig = () => {
  const hostedConfig = getHostedConfiguration();
  return {
    ...hostedConfig,
    listingFields: {
      listingFields,
    },
    listingTypes: {
      listingTypes,
    },
  };
};

const monthlyId = `${currentYear}-${currentMonth}`;
const monthlyTimeSlots = {
  [monthlyId]: {
    timeSlots,
    fetchTimeSlotsError: null,
    fetchTimeSlotsInProgress: null,
  },
};

const dayId = `${currentYear}-${currentMonth}-${currentDay}`;
const timeSlotsForDate = {
  [dayId]: {
    timeSlots,
    fetchTimeSlotsError: null,
    fetchTimeSlotsInProgress: null,
    fetchedAt: new Date().getTime(),
  },
};

const commonProps = {
  author: createUser('john-author'),
  authorLink: null,
  onSubmit: noop,
  title: 'title!',
  titleDesktop: null,
  subTitle: 'subtitle!',
  onManageDisableScrolling: noop,

  onFetchTimeSlots: noop,
  monthlyTimeSlots,
  onFetchTransactionLineItems: noop,
  onContactUser: noop,
  lineItems: [],
  fetchLineItemsInProgress: false,
  fetchLineItemsError: null,
  marketplaceCurrency: 'USD',
  dayCountAvailableForBooking: 90,
  marketplaceName: 'Test marketplace',
  showListingImage: true,

  history: {
    push: noop,
  },
  location: {
    search: '',
  },
  intl: fakeIntl,
};

describe('OrderPanel', () => {
  const config = getConfig();
  const routeConfiguration = getRouteConfiguration(config.layout);
  const stockTypeMaybe = stockType => (stockType ? { stockType } : {});
  const validListingTypes = config.listingTypes.listingTypes.map(({ id, ...rest }) => ({
    listingType: id,
    transactionType: {
      process: rest?.transactionProcess?.name,
      alias: rest?.transactionProcess?.alias,
      unitType: rest.unitType,
    },
    ...stockTypeMaybe(rest?.stockType),
  }));

  it('Booking: daily', async () => {
    const listing = createListing('listing-day', {
      title: 'the listing',
      description: 'Lorem ipsum',
      price: new Money(1000, 'USD'),
      availabilityPlan: {
        type: 'availability-plan/time',
        timezone: 'Etc/UTC',
        entries: [
          { dayOfWeek: 'mon', startTime: '00:00', endTime: '00:00', seats: 1 },
          { dayOfWeek: 'tue', startTime: '00:00', endTime: '00:00', seats: 1 },
          { dayOfWeek: 'wed', startTime: '00:00', endTime: '00:00', seats: 1 },
          { dayOfWeek: 'thu', startTime: '00:00', endTime: '00:00', seats: 1 },
          { dayOfWeek: 'fri', startTime: '00:00', endTime: '00:00', seats: 1 },
          { dayOfWeek: 'sat', startTime: '00:00', endTime: '00:00', seats: 1 },
          { dayOfWeek: 'sun', startTime: '00:00', endTime: '00:00', seats: 0 },
        ],
      },

      publicData: {
        listingType: 'rent-bicycles-daily',
        transactionProcessAlias: 'default-booking/release-1',
        unitType: 'day',
        amenities: ['dog_1'],
        location: {
          address: 'Main Street 123',
          building: 'A 1',
        },
      },
    });

    const props = { ...commonProps, listing, isOwnListing: false, validListingTypes };
    const { getByText, queryAllByText } = render(<OrderPanel {...props} />, {
      config,
      routeConfiguration,
    });
    await waitFor(() => {
      // B03: logged out, the panel and the phone bar both offer "Log in to book"
      expect(queryAllByText('OrderPanel.perDayShort')).toHaveLength(1);
      expect(queryAllByText('OrderPanel.perDayLong')).toHaveLength(1);
      // B03b: daily bookings show the availability area, with no dates for a logged-out
      // visitor; its line replaces the old lede (nightly, below, keeps the lede)
      expect(getByText('ProfileAvailability.lockedLoggedOut')).toBeInTheDocument();
      expect(queryAllByText('OrderPanel.loggedOutLede')).toHaveLength(0);
      expect(queryAllByText('OrderPanel.logInToBook')).toHaveLength(2);
      expect(getByText('OrderPanel.createClientAccount')).toBeInTheDocument();
      // No author line or contact before a request exists (open question 7)
      expect(queryAllByText('OrderPanel.author')).toHaveLength(0);
    });
  });

  it('Booking: daily, logged-in client on desktop sees the dates and "Select dates"', async () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = query => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    const listing = createListing('listing-day-2', {
      title: 'the listing',
      price: new Money(1000, 'USD'),
      availabilityPlan: { type: 'availability-plan/day', timezone: 'Etc/UTC', entries: [] },
      publicData: {
        listingType: 'rent-bicycles-daily',
        transactionProcessAlias: 'default-booking/release-1',
        unitType: 'day',
      },
    });
    const currentUser = createCurrentUser('client', {
      profile: {
        displayName: 'Ben C',
        abbreviatedName: 'BC',
        publicData: { userType: 'client' },
      },
    });
    const props = {
      ...commonProps,
      listing,
      isOwnListing: false,
      validListingTypes,
      isAuthenticated: true,
      currentUser,
    };
    const { getByText, queryAllByText } = render(<OrderPanel {...props} />, {
      config,
      routeConfiguration,
    });
    await waitFor(() => {
      expect(getByText('BookingDatesForm.startLabel')).toBeInTheDocument();
      expect(getByText('BookingDatesForm.endLabel')).toBeInTheDocument();
      // Panel CTA + phone bar CTA
      expect(queryAllByText('BookingDatesForm.selectDates')).toHaveLength(2);
      expect(getByText('BookingDatesForm.finePrint')).toBeInTheDocument();
      expect(queryAllByText('OrderPanel.logInToBook')).toHaveLength(0);
    });
    window.matchMedia = originalMatchMedia;
  });

  it('Booking: daily, an account the date gate refuses gets the account-status link, not an empty picker', async () => {
    // F8: time slots load only for viewers who see the free dates. An account that is not a
    // client (no account type here) would otherwise get a date picker with no free days.
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = query => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    const listing = createListing('listing-day-3', {
      title: 'the listing',
      price: new Money(1000, 'USD'),
      availabilityPlan: { type: 'availability-plan/day', timezone: 'Etc/UTC', entries: [] },
      publicData: {
        listingType: 'rent-bicycles-daily',
        transactionProcessAlias: 'default-booking/release-1',
        unitType: 'day',
      },
    });
    const currentUser = createCurrentUser('no-type', {
      profile: { displayName: 'Sam N', abbreviatedName: 'SN', publicData: {} },
    });
    const onFetchTimeSlots = jest.fn(() => Promise.resolve([]));
    const props = {
      ...commonProps,
      listing,
      isOwnListing: false,
      validListingTypes,
      isAuthenticated: true,
      currentUser,
      onFetchTimeSlots,
      timeSlotsViewerGated: true,
    };
    const { getByText, queryAllByText, queryByText } = render(<OrderPanel {...props} />, {
      config,
      routeConfiguration,
    });
    await waitFor(() => {
      expect(getByText('ProfileAvailability.lockedCheckStatus')).toBeInTheDocument();
      // Panel link + phone bar link
      expect(queryAllByText('OrderPanel.checkAccountStatus')).toHaveLength(2);
    });
    expect(queryByText('BookingDatesForm.startLabel')).not.toBeInTheDocument();
    expect(queryAllByText('BookingDatesForm.selectDates')).toHaveLength(0);
    expect(onFetchTimeSlots).not.toHaveBeenCalled();
    window.matchMedia = originalMatchMedia;
  });

  it('Booking: no hydration mismatch when the user loads only in the browser', async () => {
    // The server renders logged out (no auth info, no user in the server store); the browser
    // hydrates with both loaded. The panel must match the server HTML first.
    const listing = createListing('listing-day-hydrate', {
      title: 'the listing',
      price: new Money(1000, 'USD'),
      availabilityPlan: { type: 'availability-plan/day', timezone: 'Etc/UTC', entries: [] },
      publicData: {
        listingType: 'rent-bicycles-daily',
        transactionProcessAlias: 'default-booking/release-1',
        unitType: 'day',
      },
    });
    const model = createCurrentUser('model', {
      profile: { displayName: 'Mia C', abbreviatedName: 'MC', publicData: { userType: 'model' } },
    });
    const base = { ...commonProps, listing, isOwnListing: false, validListingTypes };
    const tree = currentUser => (
      <TestProvider config={config} routeConfiguration={routeConfiguration}>
        <OrderPanel {...base} isAuthenticated={!!currentUser} currentUser={currentUser} />
      </TestProvider>
    );

    const container = document.createElement('div');
    container.innerHTML = renderToString(tree(null));
    document.body.appendChild(container);
    const recoverable = [];
    await act(async () => {
      hydrateRoot(container, tree(model), { onRecoverableError: e => recoverable.push(e) });
    });
    expect(recoverable).toHaveLength(0);
    // After mounting, the real state shows: models can't book
    expect(container.textContent).toContain('OrderPanel.modelAccountLede');
    document.body.removeChild(container);
  });

  it('Booking: nightly', async () => {
    const listing = createListing('listing-night', {
      title: 'the listing',
      description: 'Lorem ipsum',
      price: new Money(1000, 'USD'),
      availabilityPlan: {
        type: 'availability-plan/time',
        timezone: 'Etc/UTC',
        entries: [
          { dayOfWeek: 'mon', startTime: '00:00', endTime: '00:00', seats: 1 },
          { dayOfWeek: 'tue', startTime: '00:00', endTime: '00:00', seats: 1 },
          { dayOfWeek: 'wed', startTime: '00:00', endTime: '00:00', seats: 1 },
          { dayOfWeek: 'thu', startTime: '00:00', endTime: '00:00', seats: 1 },
          { dayOfWeek: 'fri', startTime: '00:00', endTime: '00:00', seats: 1 },
          { dayOfWeek: 'sat', startTime: '00:00', endTime: '00:00', seats: 1 },
          { dayOfWeek: 'sun', startTime: '00:00', endTime: '00:00', seats: 0 },
        ],
      },

      publicData: {
        listingType: 'rent-bicycles-nighlty',
        transactionProcessAlias: 'default-booking/release-1',
        unitType: 'night',
        amenities: ['dog_1'],
        location: {
          address: 'Main Street 123',
          building: 'A 1',
        },
      },
    });

    const props = { ...commonProps, listing, isOwnListing: false, validListingTypes };
    const { getByText, queryAllByText } = render(<OrderPanel {...props} />, {
      config,
      routeConfiguration,
    });
    await waitFor(() => {
      // B03: logged out, the panel and the phone bar both offer "Log in to book"
      expect(queryAllByText('OrderPanel.perDayShort')).toHaveLength(1);
      expect(queryAllByText('OrderPanel.perDayLong')).toHaveLength(1);
      expect(getByText('OrderPanel.loggedOutLede')).toBeInTheDocument();
      expect(queryAllByText('OrderPanel.logInToBook')).toHaveLength(2);
      expect(getByText('OrderPanel.createClientAccount')).toBeInTheDocument();
      // No author line or contact before a request exists (open question 7)
      expect(queryAllByText('OrderPanel.author')).toHaveLength(0);
    });
  });

  it('Booking: hourly', async () => {
    const listing = createListing('listing-hourly', {
      title: 'the listing',
      description: 'Lorem ipsum',
      price: new Money(1000, 'USD'),
      availabilityPlan: {
        type: 'availability-plan/time',
        timezone: 'Etc/UTC',
        entries: [
          { dayOfWeek: 'mon', startTime: '00:00', endTime: '00:00', seats: 1 },
          { dayOfWeek: 'tue', startTime: '00:00', endTime: '00:00', seats: 1 },
          { dayOfWeek: 'wed', startTime: '00:00', endTime: '00:00', seats: 1 },
          { dayOfWeek: 'thu', startTime: '00:00', endTime: '00:00', seats: 1 },
          { dayOfWeek: 'fri', startTime: '00:00', endTime: '00:00', seats: 1 },
          { dayOfWeek: 'sat', startTime: '00:00', endTime: '00:00', seats: 1 },
          { dayOfWeek: 'sun', startTime: '00:00', endTime: '00:00', seats: 0 },
        ],
      },

      publicData: {
        listingType: 'rent-bicycles-hourly',
        transactionProcessAlias: 'default-booking/release-1',
        unitType: 'hour',
        amenities: ['dog_1'],
        location: {
          address: 'Main Street 123',
          building: 'A 1',
        },
      },
    });

    const props = {
      ...commonProps,
      timeSlotsForDate,
      listing,
      isOwnListing: false,
      validListingTypes,
    };
    const { getByText, queryAllByText } = render(<OrderPanel {...props} />, {
      config,
      routeConfiguration,
    });

    await waitFor(() => {
      expect(queryAllByText('title!')).toHaveLength(2);
      expect(queryAllByText('OrderPanel.price')).toHaveLength(1);
      expect(queryAllByText('OrderPanel.priceInMobileCTA')).toHaveLength(1);
      expect(queryAllByText('OrderPanel.perUnit')).toHaveLength(1);
      expect(queryAllByText('OrderPanel.author')).toHaveLength(2);
      expect(getByText('BookingTimeForm.bookingStartTitle')).toBeInTheDocument();
      expect(getByText('FieldDateAndTimeInput.startTime')).toBeInTheDocument();
      expect(getByText('FieldDateAndTimeInput.endTime')).toBeInTheDocument();
      expect(getByText('BookingTimeForm.requestToBook')).toBeInTheDocument();
      expect(getByText('OrderPanel.youWontBeChargedInfo')).toBeInTheDocument();
      expect(getByText('OrderPanel.ctaButtonMessageBooking')).toBeInTheDocument();
    });
  });

  it('Booking: fixed', async () => {
    const listing = createListing('listing-fixed', {
      title: 'the listing',
      description: 'Lorem ipsum',
      price: new Money(1000, 'USD'),
      availabilityPlan: {
        type: 'availability-plan/time',
        timezone: 'Etc/UTC',
        entries: [
          { dayOfWeek: 'mon', startTime: '00:00', endTime: '00:00', seats: 1 },
          { dayOfWeek: 'tue', startTime: '00:00', endTime: '00:00', seats: 1 },
          { dayOfWeek: 'wed', startTime: '00:00', endTime: '00:00', seats: 1 },
          { dayOfWeek: 'thu', startTime: '00:00', endTime: '00:00', seats: 1 },
          { dayOfWeek: 'fri', startTime: '00:00', endTime: '00:00', seats: 1 },
          { dayOfWeek: 'sat', startTime: '00:00', endTime: '00:00', seats: 1 },
          { dayOfWeek: 'sun', startTime: '00:00', endTime: '00:00', seats: 0 },
        ],
      },

      publicData: {
        listingType: 'rent-bicycles-fixed',
        transactionProcessAlias: 'default-booking/release-1',
        unitType: 'fixed',
        amenities: ['dog_1'],
        location: {
          address: 'Main Street 123',
          building: 'A 1',
        },
        priceVariants: [
          {
            price: new Money(1000, 'USD'),
            bookingLengthInMinutes: 30,
          },
        ],
        startTimeInterval: 'quarterHour',
      },
    });

    const props = {
      ...commonProps,
      timeSlotsForDate,
      listing,
      isOwnListing: false,
      validListingTypes,
    };
    const { getByText, queryAllByText, queryByText } = render(<OrderPanel {...props} />, {
      config,
      routeConfiguration,
    });

    await waitFor(() => {
      expect(queryAllByText('title!')).toHaveLength(2);
      expect(queryAllByText('OrderPanel.price')).toHaveLength(1);
      expect(queryAllByText('OrderPanel.priceInMobileCTA')).toHaveLength(1);
      expect(queryAllByText('OrderPanel.perUnit')).toHaveLength(1);
      expect(queryAllByText('OrderPanel.author')).toHaveLength(2);
      expect(getByText('BookingFixedDurationForm.bookingStartTitle')).toBeInTheDocument();
      expect(getByText('FieldDateAndTimeInput.startTime')).toBeInTheDocument();
      expect(queryByText('FieldDateAndTimeInput.endTime')).not.toBeInTheDocument();
      expect(getByText('BookingFixedDurationForm.requestToBook')).toBeInTheDocument();
      expect(getByText('OrderPanel.youWontBeChargedInfo')).toBeInTheDocument();
      expect(getByText('OrderPanel.ctaButtonMessageBooking')).toBeInTheDocument();
    });
  });

  it('Purchase: item ', async () => {
    const listing = createListing(
      'listing-product',
      {
        title: 'the listing',
        description: 'Lorem ipsum',
        price: new Money(1000, 'USD'),

        publicData: {
          listingType: 'sell-bicycles',
          transactionProcessAlias: 'default-purchase/release-1',
          unitType: 'item',
          amenities: ['dog_1'],
          location: {
            address: 'Main Street 123',
            building: 'A 1',
          },
          pickupEnabled: true,
        },
      },
      {
        currentStock: createStock('stock-id', { quantity: 5 }),
      }
    );

    const props = { ...commonProps, listing, isOwnListing: false, validListingTypes };
    const { getByText, queryAllByText } = render(<OrderPanel {...props} />, {
      config,
      routeConfiguration,
    });

    await waitFor(() => {
      expect(queryAllByText('title!')).toHaveLength(2);
      expect(queryAllByText('OrderPanel.price')).toHaveLength(1);
      expect(queryAllByText('OrderPanel.priceInMobileCTA')).toHaveLength(1);
      expect(queryAllByText('OrderPanel.perUnit')).toHaveLength(1);
      expect(queryAllByText('OrderPanel.author')).toHaveLength(2);
      expect(getByText('ProductOrderForm.quantityLabel')).toBeInTheDocument();
      expect(getByText('ProductOrderForm.deliveryMethodLabel')).toBeInTheDocument();
      expect(getByText('ProductOrderForm.pickupOption')).toBeInTheDocument();
      expect(getByText('ProductOrderForm.breakdownTitle')).toBeInTheDocument();
      expect(getByText('ProductOrderForm.ctaButton')).toBeInTheDocument();
      expect(getByText('ProductOrderForm.finePrint')).toBeInTheDocument();
      expect(getByText('OrderPanel.ctaButtonMessagePurchase')).toBeInTheDocument();
    });
  });

  it('Purchase: item (no delivery method set)', async () => {
    const listing = createListing(
      'listing-product',
      {
        title: 'the listing',
        description: 'Lorem ipsum',
        price: new Money(1000, 'USD'),

        publicData: {
          listingType: 'sell-bicycles',
          transactionProcessAlias: 'default-purchase/release-1',
          unitType: 'item',
          amenities: ['dog_1'],
          location: {
            address: 'Main Street 123',
            building: 'A 1',
          },
        },
      },
      {
        currentStock: createStock('stock-id', { quantity: 5 }),
      }
    );

    const props = { ...commonProps, listing, isOwnListing: false, validListingTypes };
    const { getByText, queryAllByText } = render(<OrderPanel {...props} />, {
      config,
      routeConfiguration,
    });

    await waitFor(() => {
      expect(queryAllByText('title!')).toHaveLength(2);
      expect(queryAllByText('OrderPanel.price')).toHaveLength(1);
      expect(queryAllByText('OrderPanel.priceInMobileCTA')).toHaveLength(1);
      expect(queryAllByText('OrderPanel.perUnit')).toHaveLength(1);
      expect(queryAllByText('OrderPanel.author')).toHaveLength(2);
      expect(getByText('ProductOrderForm.noDeliveryMethodSet')).toBeInTheDocument();
      expect(getByText('OrderPanel.ctaButtonMessagePurchase')).toBeInTheDocument();
    });
  });

  it('Inquiry: inquiry ', async () => {
    const listing = createListing('listing-inquiry', {
      title: 'the listing',
      description: 'Lorem ipsum',
      price: new Money(1000, 'USD'),

      publicData: {
        listingType: 'inquiry',
        transactionProcessAlias: 'default-inquiry/release-1',
        unitType: 'inquiry',
        amenities: ['dog_1'],
        location: {
          address: 'Main Street 123',
          building: 'A 1',
        },
      },
    });

    const props = { ...commonProps, listing, isOwnListing: false, validListingTypes };
    const { getByText, queryAllByText } = render(<OrderPanel {...props} />, {
      config,
      routeConfiguration,
    });

    await waitFor(() => {
      expect(queryAllByText('title!')).toHaveLength(2);
      expect(queryAllByText('OrderPanel.price')).toHaveLength(1);
      expect(queryAllByText('OrderPanel.priceInMobileCTA')).toHaveLength(1);
      expect(queryAllByText('OrderPanel.perUnit')).toHaveLength(1);
      expect(queryAllByText('OrderPanel.author')).toHaveLength(2);
      expect(getByText('InquiryWithoutPaymentForm.ctaButton')).toBeInTheDocument();
      expect(getByText('OrderPanel.ctaButtonMessageInquiry')).toBeInTheDocument();
    });
  });
});
