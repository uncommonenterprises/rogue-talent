import React, { act } from 'react';
import '@testing-library/jest-dom';
import Decimal from 'decimal.js';

import { types as sdkTypes } from '../../util/sdkLoader';
import {
  LINE_ITEM_DAY,
  LINE_ITEM_HOUR,
  LINE_ITEM_ITEM,
  LINE_ITEM_PROVIDER_COMMISSION,
} from '../../util/types';
import {
  createUser,
  createCurrentUser,
  createListing,
  fakeIntl,
  createTransaction,
  createBooking,
  createMessage,
} from '../../util/testData';
import {
  getHostedConfiguration,
  getRouteConfiguration,
  renderWithProviders as render,
  testingLibrary,
} from '../../util/testHelpers';

import {
  TX_TRANSITION_ACTOR_CUSTOMER,
  TX_TRANSITION_ACTOR_PROVIDER,
  getProcess,
} from '../../transactions/transaction';

import { getBannerMessageIds, getBookingStatus, getNextSteps } from '../../util/bookingStatus';

import { getStateData } from './TransactionPage.stateData';
import { TransactionPageComponent } from './TransactionPage';

const { Money, UUID } = sdkTypes;
const { screen, waitFor, within } = testingLibrary;
const noop = () => null;

const bookingTransitions = getProcess('default-booking')?.transitions;
const purchaseTransitions = getProcess('default-purchase')?.transitions;

describe('TransactionPage', () => {
  const lineItemUnitTypeItem = {
    code: LINE_ITEM_ITEM,
    includeFor: ['customer', 'provider'],
    quantity: new Decimal(1),
    unitPrice: new Money(1000, 'USD'),
    lineTotal: new Money(1000, 'USD'),
    reversal: false,
  };
  const lineItemUnitTypeItemReversal = {
    code: LINE_ITEM_ITEM,
    includeFor: ['customer', 'provider'],
    quantity: new Decimal(1),
    unitPrice: new Money(1000 * -1, 'USD'),
    lineTotal: new Money(1000 * -1, 'USD'),
    reversal: true,
  };
  const lineItemProviderCommission = {
    code: LINE_ITEM_PROVIDER_COMMISSION,
    includeFor: ['provider'],
    unitPrice: new Money(100 * -1, 'USD'),
    lineTotal: new Money(100 * -1, 'USD'),
    reversal: false,
  };
  const lineItemProviderCommissionReversal = {
    code: LINE_ITEM_PROVIDER_COMMISSION,
    includeFor: ['provider'],
    unitPrice: new Money(100, 'USD'),
    lineTotal: new Money(100, 'USD'),
    reversal: true,
  };

  const providerId = 'provider';
  const customerId = 'customer';
  const provider = createUser(providerId);
  const customer = createUser(customerId);

  const panelBaseProps = {
    currentUser: createCurrentUser(providerId),
    transactionRole: TX_TRANSITION_ACTOR_PROVIDER,
    totalMessagePages: 1,
    oldestMessagePageFetched: 1,
    fetchTransactionError: null,
    history: {
      push: noop,
    },
    location: {
      search: null,
    },
    intl: fakeIntl,
    messages: [
      createMessage('msg1', {}, { sender: provider }),
      createMessage('msg2', {}, { sender: customer }),
    ],
    params: {
      id: 'tx-id',
    },
    scrollingDisabled: false,
    sendMessageInProgress: false,
    fetchLineItemsInProgress: false,
    fetchMessagesInProgress: false,
    onManageDisableScrolling: noop,
    onSendMessage: noop,
    onSendReview: noop,
    onShowMoreMessages: noop,
    onTransition: noop,
    onFetchTimeSlots: noop,
    callSetInitialValues: noop,
    onInitializeCardPaymentData: noop,
    onFetchTransactionLineItems: noop,
    nextTransitions: null,
    monthlyTimeSlots: {},
    timeSlotsForDate: {},
    showListingImage: true,
    //transaction,
    //lineItems,
  };

  // PURCHASE SALE
  describe('default-purchase process with "item" (Sale)', () => {
    const processName = 'default-purchase';
    const process = getProcess(processName);

    const purchases = Object.keys(purchaseTransitions).map(trKey => {
      const isReversal = process.isRefunded(purchaseTransitions[trKey]);
      const isReceived = process.isCompleted(purchaseTransitions[trKey]);
      const lineItemsMaybe =
        trKey == 'INQUIRE'
          ? []
          : isReversal
          ? [
              lineItemUnitTypeItem,
              lineItemUnitTypeItemReversal,
              lineItemProviderCommission,
              lineItemProviderCommissionReversal,
            ]
          : [lineItemUnitTypeItem, lineItemProviderCommission];
      return {
        tr: purchaseTransitions[trKey],
        tx: createTransaction({
          id: `id-purchase-${trKey}-sale`,
          customer,
          provider,
          listing: createListing('listing-item', {
            publicData: {
              listingType: 'sell-bikes',
              transactionProcessAlias: 'default-purchase/release-1',
              unitType: 'item',
            },
          }),
          processName,
          lastTransition: purchaseTransitions[trKey],
          lastTransitionedAt: new Date(Date.UTC(2022, 0, 15)),
          lineItems: lineItemsMaybe,
        }),
        isReversal,
        isReceived,
      };
    });

    test.each(purchases)('check purchase: $tr', async ({ tr, tx, isReversal, isReceived }) => {
      const transactionRole = TX_TRANSITION_ACTOR_PROVIDER;

      const stateData = getStateData(
        {
          transaction: tx,
          transactionRole,
          intl: fakeIntl,
          transitionInProgress: false,
          transitionError: null,
          onTransition: noop,
          sendReviewInProgress: false,
          sendReviewError: null,
          onOpenReviewModal: noop,
        },
        process
      );

      const props = {
        ...panelBaseProps,
        currentUser: createCurrentUser(providerId),
        transaction: tx,
        transactionRole,
        params: {
          id: tx.id?.uuid,
        },
      };
      await act(async () => {
        render(<TransactionPageComponent {...props} />);
      });

      const state = stateData.processState;
      const providerTitle = `TransactionPage.${processName}.${transactionRole}.${state}.title`;
      expect(screen.getByText(providerTitle)).toBeInTheDocument();

      expect(screen.getByText('TransactionPage.listingTitleMobile')).toBeInTheDocument();

      // Order breakdown
      const expectedLength = tr !== 'transition/inquire' ? 2 : 0;
      expect(
        screen.queryAllByText(`TransactionPanel.${processName}.orderBreakdownTitle`)
      ).toHaveLength(expectedLength);
      expect(screen.queryAllByText('OrderBreakdown.baseUnitQuantity')).toHaveLength(expectedLength);
      expect(screen.queryAllByText('OrderBreakdown.subTotal')).toHaveLength(expectedLength);
      expect(screen.queryAllByText('$10.00')).toHaveLength(expectedLength * 2);

      // Order breakdown: refund?
      const expectedLengthReversal = isReversal ? 2 : 0;
      expect(screen.queryAllByText('OrderBreakdown.refund')).toHaveLength(expectedLengthReversal);
      expect(screen.queryAllByText('-$10.00')).toHaveLength(expectedLengthReversal);

      // Order breakdown: commission
      expect(screen.queryAllByText('OrderBreakdown.commission')).toHaveLength(expectedLength);
      expect(screen.queryAllByText('-$1.00')).toHaveLength(expectedLength);

      // Order breakdown: commission refund?
      expect(screen.queryAllByText('OrderBreakdown.refundProviderFee')).toHaveLength(
        expectedLengthReversal
      );

      // Order breakdown: total (with multiple translation keys)
      const total = isReversal
        ? 'OrderBreakdown.providerTotalRefunded'
        : isReceived
        ? 'OrderBreakdown.providerTotalReceived'
        : 'OrderBreakdown.providerTotalDefault';
      const expectedTotal = isReversal ? expectedLengthReversal : expectedLength;
      expect(screen.queryAllByText(total)).toHaveLength(expectedTotal);

      // A note about commission (customer should no see this)
      expect(screen.queryAllByText('OrderBreakdown.commissionFeeNote')).toHaveLength(
        expectedLength
      );

      // Activity feed (here we just check the heading)
      expect(screen.getByText('TransactionPanel.activityHeading')).toBeInTheDocument();

      // Listing's title (side card)
      expect(screen.getByText('listing-item title')).toBeInTheDocument();

      // Primary action button
      // E.g.
      // TransactionPage.default-purchase.provider.transition-mark-delivered.actionButton
      // TransactionPage.leaveReview.actionButton (twice)
      const primaryButtonText = stateData.primaryButtonProps?.buttonText || 'no-button';
      // length == 2 => mobile & desktop are rendered separately
      const expectedLengthPrimary = stateData.primaryButtonProps?.buttonText ? 2 : 0;
      expect(screen.queryAllByText(primaryButtonText)).toHaveLength(expectedLengthPrimary);

      // Messaging
      const sendMsg = screen.getByPlaceholderText('TransactionPanel.sendMessagePlaceholder');
      expect(sendMsg).toBeInTheDocument();
      const sendMsgButton = screen.queryByRole('button', { name: 'SendMessageForm.sendMessage' });
      expect(sendMsgButton).toBeInTheDocument();
      // PC-14: the "keep it on Rogue Talent" reminder sits above the message box.
      expect(screen.getByText('SendMessageForm.keepOnPlatform')).toBeInTheDocument();
    });
  });

  // PURCHASE ORDER
  describe('default-purchase process with "item" (Order)', () => {
    const processName = 'default-purchase';
    const process = getProcess(processName);

    // { EXPIRE_PAYMENT: purchaseTransitions.EXPIRE_PAYMENT }
    const purchases = Object.keys(purchaseTransitions).map(trKey => {
      const isReversal = process.isRefunded(purchaseTransitions[trKey]);
      const isReceived = process.isCompleted(purchaseTransitions[trKey]);
      const lineItemsMaybe =
        trKey == 'INQUIRE'
          ? []
          : isReversal
          ? [
              lineItemUnitTypeItem,
              lineItemUnitTypeItemReversal,
              lineItemProviderCommission,
              lineItemProviderCommissionReversal,
            ]
          : [lineItemUnitTypeItem, lineItemProviderCommission];
      return {
        tr: purchaseTransitions[trKey],
        tx: createTransaction({
          id: `id-purchase-${trKey}-order`,
          customer,
          provider,
          listing: createListing('listing-item', {
            publicData: {
              listingType: 'sell-bikes',
              transactionProcessAlias: 'default-purchase/release-1',
              unitType: 'item',
            },
          }),
          processName,
          lastTransition: purchaseTransitions[trKey],
          lastTransitionedAt: new Date(Date.UTC(2022, 0, 15)),
          lineItems: lineItemsMaybe,
        }),
        isReversal,
        isReceived,
      };
    });

    test.each(purchases)('check purchase: $tr', async ({ tr, tx, isReversal, isReceived }) => {
      const transactionRole = TX_TRANSITION_ACTOR_CUSTOMER;
      const isInquiry = tr === 'transition/inquire';

      const stateData = getStateData(
        {
          transaction: tx,
          transactionRole,
          intl: fakeIntl,
          transitionInProgress: false,
          transitionError: null,
          onTransition: noop,
          sendReviewInProgress: false,
          sendReviewError: null,
          onOpenReviewModal: noop,
        },
        process
      );

      const props = {
        ...panelBaseProps,
        currentUser: createCurrentUser(customerId),
        transaction: tx,
        transactionRole,
        params: {
          id: tx.id?.uuid,
        },
      };

      await act(async () => {
        render(<TransactionPageComponent {...props} />);
      });

      const state = stateData.processState;
      const providerTitle = `TransactionPage.${processName}.${transactionRole}.${state}.title`;
      expect(screen.getByText(providerTitle)).toBeInTheDocument();

      expect(screen.getByText('TransactionPage.listingTitleMobile')).toBeInTheDocument();

      // Order breakdown
      const expectedLength = isInquiry ? 0 : 2;
      expect(
        screen.queryAllByText(`TransactionPanel.${processName}.orderBreakdownTitle`)
      ).toHaveLength(expectedLength);
      expect(screen.queryAllByText('OrderBreakdown.baseUnitQuantity')).toHaveLength(expectedLength);
      expect(screen.queryAllByText('OrderBreakdown.subTotal')).toHaveLength(
        isReversal ? expectedLength : 0
      );
      expect(screen.queryAllByText('$10.00')).toHaveLength(
        isReversal ? expectedLength * 3 : expectedLength * 2
      ); // base, subtotal, total

      // Order breakdown: refund?
      const expectedLengthReversal = isReversal ? 2 : 0;
      expect(screen.queryAllByText('OrderBreakdown.refund')).toHaveLength(expectedLengthReversal);
      expect(screen.queryAllByText('-$10.00')).toHaveLength(expectedLengthReversal);

      // Order breakdown: commission (customer should no see this)
      expect(screen.queryAllByText('OrderBreakdown.commission')).toHaveLength(0);
      expect(screen.queryAllByText('-$1.00')).toHaveLength(0);

      // Order breakdown: commission refund? (customer should no see this)
      expect(screen.queryAllByText('OrderBreakdown.refundProviderFee')).toHaveLength(0);

      // Order breakdown: total (with multiple translation keys)
      const total = 'OrderBreakdown.total';
      const expectedTotal = isReversal ? expectedLengthReversal : expectedLength;
      expect(screen.queryAllByText(total)).toHaveLength(expectedTotal);

      // A note about commission (customer should no see this)
      expect(screen.queryAllByText('OrderBreakdown.commissionFeeNote')).toHaveLength(0);

      // Activity feed (here we just check the heading)
      expect(screen.getByText('TransactionPanel.activityHeading')).toBeInTheDocument();

      // Listing's title (side card)
      // NOTE: OrderPanel is codes-plitted and "test.each" don't work with async setup

      expect(screen.queryAllByText('listing-item title')).toHaveLength(isInquiry ? 0 : 1);

      // Primary action button
      // E.g.
      // TransactionPage.default-purchase.customer.transition-mark-received-from-purchased.actionButton
      // TransactionPage.default-purchase.customer.transition-mark-received.actionButton
      // TransactionPage.leaveReview.actionButton (twice)
      const primaryButtonText = stateData.primaryButtonProps?.buttonText || 'no-button';
      // length == 2 => mobile & desktop are rendered separately
      const expectedLengthPrimary = stateData.primaryButtonProps?.buttonText ? 2 : 0;
      expect(screen.queryAllByText(primaryButtonText)).toHaveLength(expectedLengthPrimary);

      // Messaging
      const sendMsg = screen.getByPlaceholderText('TransactionPanel.sendMessagePlaceholder');
      expect(sendMsg).toBeInTheDocument();
      const sendMsgButton = screen.queryByRole('button', { name: 'SendMessageForm.sendMessage' });
      expect(sendMsgButton).toBeInTheDocument();
    });
  });

  // BOOKING SALE
  describe('default-booking process with "day" (Sale)', () => {
    const processName = 'default-booking';
    const process = getProcess(processName);
    const lineItemUnitTypeDay = {
      code: LINE_ITEM_DAY,
      includeFor: ['customer', 'provider'],
      quantity: new Decimal(1), // 1 day
      unitPrice: new Money(1000, 'USD'),
      lineTotal: new Money(1000, 'USD'),
      reversal: false,
    };
    const lineItemUnitTypeDayReversal = {
      code: LINE_ITEM_DAY,
      includeFor: ['customer', 'provider'],
      quantity: new Decimal(1), // 1 day
      unitPrice: new Money(1000 * -1, 'USD'),
      lineTotal: new Money(1000 * -1, 'USD'),
      reversal: true,
    };

    const bookings = Object.keys(bookingTransitions).map(trKey => {
      const isReversal = process.isRefunded(bookingTransitions[trKey]);
      const isReceived = process.isCompleted(bookingTransitions[trKey]);
      const lineItemsMaybe =
        trKey == 'INQUIRE'
          ? []
          : isReversal
          ? [
              lineItemUnitTypeDay,
              lineItemUnitTypeDayReversal,
              lineItemProviderCommission,
              lineItemProviderCommissionReversal,
            ]
          : [lineItemUnitTypeDay, lineItemProviderCommission];
      return {
        tr: bookingTransitions[trKey],
        tx: createTransaction({
          id: `id-booking-${trKey}-sale`,
          customer,
          provider,
          listing: createListing('listing-item', {
            publicData: {
              listingType: 'rent-bikes',
              transactionProcessAlias: 'default-booking/release-1',
              unitType: 'day',
            },
          }),
          booking: createBooking('booking-id', {
            start: new Date(Date.UTC(2022, 5, 14)),
            end: new Date(Date.UTC(2022, 5, 15)),
          }),
          processName,
          lastTransition: bookingTransitions[trKey],
          lastTransitionedAt: new Date(Date.UTC(2022, 0, 15)),
          lineItems: lineItemsMaybe,
        }),
        isReversal,
        isReceived,
      };
    });

    test.each(bookings)('check booking: $tr', async ({ tr, tx, isReversal, isReceived }) => {
      const transactionRole = TX_TRANSITION_ACTOR_PROVIDER;
      const isInquiry = tr === 'transition/inquire';

      const stateData = getStateData(
        {
          transaction: tx,
          transactionRole,
          intl: fakeIntl,
          transitionInProgress: false,
          transitionError: null,
          onTransition: noop,
          sendReviewInProgress: false,
          sendReviewError: null,
          onOpenReviewModal: noop,
        },
        process
      );

      const props = {
        ...panelBaseProps,
        currentUser: createCurrentUser(providerId),
        transaction: tx,
        transactionRole,
        params: {
          id: tx.id?.uuid,
        },
      };

      await act(async () => {
        render(<TransactionPageComponent {...props} />);
      });

      // B08: while Requested, the model sees the request page: deadline, earnings (phone and
      // desktop cards), the shoot, who is booking, the draft licence summary, and one reply card
      // per layout with Accept and Decline (no template action buttons, no template heading).
      if (tr === 'transition/confirm-payment') {
        expect(screen.getByText('ModelRequest.title')).toBeInTheDocument();
        expect(screen.getByText('BookingStatus.requested')).toBeInTheDocument();
        expect(screen.getByText('ModelRequest.replyBy')).toBeInTheDocument();
        expect(screen.getAllByText('ModelRequest.earnEyebrow')).toHaveLength(2);
        expect(screen.getByText('ModelRequest.shootTitle')).toBeInTheDocument();
        expect(screen.getByText('ModelRequest.whoTitle')).toBeInTheDocument();
        expect(screen.getByText('ModelRequest.trustLine')).toBeInTheDocument();
        expect(screen.getByText('ModelRequest.licenceTitle')).toBeInTheDocument();
        expect(screen.getAllByText(/LicenceSummary\.model\.point/)).toHaveLength(4);
        expect(screen.getByText('StripePaymentForm.licenceDraftNotice')).toBeInTheDocument();
        expect(screen.getAllByText('ModelRequest.acceptAgreesLicence')).toHaveLength(2);
        expect(screen.getAllByRole('button', { name: 'ModelRequest.accept' })).toHaveLength(2);
        expect(screen.getAllByRole('button', { name: 'ModelRequest.decline' })).toHaveLength(2);
        expect(screen.getAllByText('TransactionPanel.reportSafetyConcern')).toHaveLength(2);
        expect(
          screen.queryByText(
            'TransactionPage.default-booking.provider.transition-accept.actionButton'
          )
        ).not.toBeInTheDocument();
        expect(screen.getByText('TransactionPanel.activityHeading')).toBeInTheDocument();
        return;
      }

      // B09: daily bookings show the status banner (one label for both sides), the dates in the
      // booking summary and the B05 breakdown. Refunds keep the detailed receipt.
      const state = stateData.processState;
      const bookingStatus = getBookingStatus({ state, role: transactionRole, lastTransition: tr });
      const banner = getBannerMessageIds(bookingStatus, transactionRole);
      if (banner) {
        expect(screen.getByText(banner.titleId)).toBeInTheDocument();
        expect(screen.getByText(banner.bodyId)).toBeInTheDocument();
        expect(screen.getByText(bookingStatus.labelId)).toBeInTheDocument();
      } else {
        const txTitle = `TransactionPage.${processName}.${transactionRole}.${state}.title`;
        expect(screen.getByText(txTitle)).toBeInTheDocument();
      }

      const expectedLength = isInquiry ? 0 : 2;
      expect(screen.queryAllByText('BookingCheckout.datesLabel')).toHaveLength(
        bookingStatus ? 2 : 0
      );
      if (isReversal) {
        expect(screen.queryAllByText('OrderBreakdown.refund')).toHaveLength(2);
        expect(screen.queryAllByText('OrderBreakdown.providerTotalRefunded')).toHaveLength(2);
      } else {
        expect(screen.queryAllByText('OrderBreakdown.providerTotalDefault')).toHaveLength(
          expectedLength
        );
        expect(screen.queryAllByText('PriceBreakdown.feeTakenFromYou')).toHaveLength(
          expectedLength
        );
      }
      // The old licence block gives way to the summary row on daily bookings.
      expect(screen.queryByText('UsageLicenceSection.heading')).not.toBeInTheDocument();

      // Activity feed (here we just check the heading)
      expect(screen.getByText('TransactionPanel.activityHeading')).toBeInTheDocument();

      // Listing's title (side card)
      expect(screen.getByText('listing-item title')).toBeInTheDocument();

      // Primary action button
      // E.g.
      // TransactionPage.default-purchase.provider.transition-mark-delivered.actionButton
      // TransactionPage.leaveReview.actionButton (twice)
      const primaryButtonText = stateData.primaryButtonProps?.buttonText || 'no-button';
      // length == 2 => mobile & desktop are rendered separately
      const expectedLengthPrimary = stateData.primaryButtonProps?.buttonText ? 2 : 0;
      expect(screen.queryAllByText(primaryButtonText)).toHaveLength(expectedLengthPrimary);

      // Messaging
      const sendMsg = screen.getByPlaceholderText('TransactionPanel.sendMessagePlaceholder');
      expect(sendMsg).toBeInTheDocument();
      const sendMsgButton = screen.queryByRole('button', { name: 'SendMessageForm.sendMessage' });
      expect(sendMsgButton).toBeInTheDocument();
    });
  });

  // BOOKING ORDER
  describe('default-booking process with "day" (Order)', () => {
    const processName = 'default-booking';
    const process = getProcess(processName);
    const lineItemUnitTypeDay = {
      code: LINE_ITEM_DAY,
      includeFor: ['customer', 'provider'],
      quantity: new Decimal(1), // 1 day
      unitPrice: new Money(1000, 'USD'),
      lineTotal: new Money(1000, 'USD'),
      reversal: false,
    };
    const lineItemUnitTypeDayReversal = {
      code: LINE_ITEM_DAY,
      includeFor: ['customer', 'provider'],
      quantity: new Decimal(1), // 1 day
      unitPrice: new Money(1000 * -1, 'USD'),
      lineTotal: new Money(1000 * -1, 'USD'),
      reversal: true,
    };

    const bookings = Object.keys(bookingTransitions).map(trKey => {
      const isReversal = process.isRefunded(bookingTransitions[trKey]);
      const isReceived = process.isCompleted(bookingTransitions[trKey]);
      const lineItemsMaybe =
        trKey == 'INQUIRE'
          ? []
          : isReversal
          ? [
              lineItemUnitTypeDay,
              lineItemUnitTypeDayReversal,
              lineItemProviderCommission,
              lineItemProviderCommissionReversal,
            ]
          : [lineItemUnitTypeDay, lineItemProviderCommission];
      return {
        tr: bookingTransitions[trKey],
        tx: createTransaction({
          id: `id-booking-${trKey}-order`,
          customer,
          provider,
          listing: createListing('listing-item', {
            publicData: {
              listingType: 'rent-bikes',
              transactionProcessAlias: 'default-booking/release-1',
              unitType: 'day',
            },
          }),
          booking: createBooking('booking-id', {
            start: new Date(Date.UTC(2022, 5, 14)),
            end: new Date(Date.UTC(2022, 5, 15)),
          }),
          processName,
          lastTransition: bookingTransitions[trKey],
          lastTransitionedAt: new Date(Date.UTC(2022, 0, 15)),
          lineItems: lineItemsMaybe,
        }),
        isReversal,
        isReceived,
      };
    });

    test.each(bookings)('check booking: $tr', async ({ tr, tx, isReversal, isReceived }) => {
      const transactionRole = TX_TRANSITION_ACTOR_CUSTOMER;
      const isInquiry = tr === 'transition/inquire';

      const stateData = getStateData(
        {
          transaction: tx,
          transactionRole,
          intl: fakeIntl,
          transitionInProgress: false,
          transitionError: null,
          onTransition: noop,
          sendReviewInProgress: false,
          sendReviewError: null,
          onOpenReviewModal: noop,
        },
        process
      );

      const props = {
        ...panelBaseProps,
        currentUser: createCurrentUser(customerId),
        transaction: tx,
        transactionRole,
        params: {
          id: tx.id?.uuid,
        },
      };

      await act(async () => {
        render(<TransactionPageComponent {...props} />);
      });

      // B07: while a booking is Requested, the client sees the "request sent" card (with the
      // reply-by deadline and the B05 price breakdown) instead of the generic heading.
      if (tr === 'transition/confirm-payment' && processName === 'default-booking') {
        expect(screen.getByText('RequestSent.title')).toBeInTheDocument();
        expect(screen.getByText('RequestSent.lede')).toBeInTheDocument();
        expect(screen.queryAllByText('PriceBreakdown.total').length).toBeGreaterThan(0);
        return;
      }

      // B09: daily bookings show the status banner (one label for both sides), the dates in the
      // booking summary and the B05 breakdown. Refunds keep the detailed receipt.
      const state = stateData.processState;
      const bookingStatus = getBookingStatus({ state, role: transactionRole, lastTransition: tr });
      const banner = getBannerMessageIds(bookingStatus, transactionRole);
      if (banner) {
        expect(screen.getByText(banner.titleId)).toBeInTheDocument();
        expect(screen.getByText(banner.bodyId)).toBeInTheDocument();
        expect(screen.getByText(bookingStatus.labelId)).toBeInTheDocument();
      } else {
        const txTitle = `TransactionPage.${processName}.${transactionRole}.${state}.title`;
        expect(screen.getByText(txTitle)).toBeInTheDocument();
      }

      const expectedLength = isInquiry ? 0 : 2;
      expect(screen.queryAllByText('BookingCheckout.datesLabel')).toHaveLength(
        bookingStatus ? 2 : 0
      );
      if (isReversal) {
        expect(screen.queryAllByText('OrderBreakdown.refund')).toHaveLength(2);
        expect(screen.queryAllByText('OrderBreakdown.total')).toHaveLength(2);
      } else {
        expect(screen.queryAllByText('PriceBreakdown.total')).toHaveLength(expectedLength);
      }
      // The client never sees the model's fee lines.
      expect(screen.queryAllByText('OrderBreakdown.commission')).toHaveLength(0);
      expect(screen.queryAllByText('PriceBreakdown.feeTakenFromYou')).toHaveLength(0);
      expect(screen.queryByText('UsageLicenceSection.heading')).not.toBeInTheDocument();

      // Ended requests offer the next step: find another model.
      const { findAnother } = getNextSteps(bookingStatus, transactionRole);
      expect(screen.queryAllByText('BookingStatus.findAnotherModel')).toHaveLength(
        banner && findAnother ? 1 : 0
      );

      // Activity feed (here we just check the heading)
      expect(screen.getByText('TransactionPanel.activityHeading')).toBeInTheDocument();

      // Listing's title (side card)
      // NOTE: OrderPanel is codes-plitted and "test.each" don't work with async setup
      expect(screen.queryAllByText('listing-item title')).toHaveLength(isInquiry ? 0 : 1);

      // Primary action button
      // E.g.
      // TransactionPage.default-purchase.provider.transition-mark-delivered.actionButton
      // TransactionPage.leaveReview.actionButton (twice)
      const primaryButtonText = stateData.primaryButtonProps?.buttonText || 'no-button';
      // length == 2 => mobile & desktop are rendered separately
      const expectedLengthPrimary = stateData.primaryButtonProps?.buttonText ? 2 : 0;
      expect(screen.queryAllByText(primaryButtonText)).toHaveLength(expectedLengthPrimary);

      // Messaging
      const sendMsg = screen.getByPlaceholderText('TransactionPanel.sendMessagePlaceholder');
      expect(sendMsg).toBeInTheDocument();
      const sendMsgButton = screen.queryByRole('button', { name: 'SendMessageForm.sendMessage' });
      expect(sendMsgButton).toBeInTheDocument();
    });
  });

  // BOOKING SALE (hour)
  describe('default-booking process with "hour" (Sale)', () => {
    const processName = 'default-booking';
    const process = getProcess(processName);
    const lineItemUnitTypeHour = {
      code: LINE_ITEM_HOUR,
      includeFor: ['customer', 'provider'],
      quantity: new Decimal(3), // 3 hours
      unitPrice: new Money(1000, 'USD'),
      lineTotal: new Money(3000, 'USD'),
      reversal: false,
    };
    const lineItemUnitTypeHourReversal = {
      code: LINE_ITEM_HOUR,
      includeFor: ['customer', 'provider'],
      quantity: new Decimal(3), // 3 hours
      unitPrice: new Money(1000 * -1, 'USD'),
      lineTotal: new Money(3000 * -1, 'USD'),
      reversal: true,
    };

    const bookings = Object.keys(bookingTransitions).map(trKey => {
      const isReversal = process.isRefunded(bookingTransitions[trKey]);
      const isReceived = process.isCompleted(bookingTransitions[trKey]);
      const lineItemsMaybe =
        trKey == 'INQUIRE'
          ? []
          : isReversal
          ? [
              lineItemUnitTypeHour,
              lineItemUnitTypeHourReversal,
              lineItemProviderCommission,
              lineItemProviderCommissionReversal,
            ]
          : [lineItemUnitTypeHour, lineItemProviderCommission];
      return {
        tr: bookingTransitions[trKey],
        tx: createTransaction({
          id: `id-booking-${trKey}-sale`,
          customer,
          provider,
          listing: createListing('listing-item', {
            publicData: {
              listingType: 'rent-bikes',
              transactionProcessAlias: 'default-booking/release-1',
              unitType: 'hour',
            },
          }),
          booking: createBooking('booking-id', {
            start: new Date(Date.UTC(2022, 5, 14, 10, 0, 0)),
            end: new Date(Date.UTC(2022, 5, 14, 13, 0, 0)),
          }),
          processName,
          lastTransition: bookingTransitions[trKey],
          lastTransitionedAt: new Date(Date.UTC(2022, 0, 15)),
          lineItems: lineItemsMaybe,
        }),
        isReversal,
        isReceived,
      };
    });

    test.each(bookings)('check booking: $tr', async ({ tr, tx, isReversal, isReceived }) => {
      const transactionRole = TX_TRANSITION_ACTOR_PROVIDER;
      const isInquiry = tr === 'transition/inquire';

      const stateData = getStateData(
        {
          transaction: tx,
          transactionRole,
          intl: fakeIntl,
          transitionInProgress: false,
          transitionError: null,
          onTransition: noop,
          sendReviewInProgress: false,
          sendReviewError: null,
          onOpenReviewModal: noop,
        },
        process
      );

      const props = {
        ...panelBaseProps,
        currentUser: createCurrentUser(providerId),
        transaction: tx,
        transactionRole,
        params: {
          id: tx.id?.uuid,
        },
      };

      await act(async () => {
        render(<TransactionPageComponent {...props} />);
      });

      const state = stateData.processState;
      const txTitle = `TransactionPage.${processName}.${transactionRole}.${state}.title`;
      expect(screen.getByText(txTitle)).toBeInTheDocument();

      expect(screen.getByText('TransactionPage.listingTitleMobile')).toBeInTheDocument();

      // Order breakdown
      const expectedLength = isInquiry ? 0 : 2;
      expect(
        screen.queryAllByText(`TransactionPanel.${processName}.orderBreakdownTitle`)
      ).toHaveLength(expectedLength);

      expect(screen.queryAllByText('OrderBreakdown.bookingStart')).toHaveLength(expectedLength);
      expect(screen.queryAllByText('Tue 10:00 AM')).toHaveLength(expectedLength);
      expect(screen.queryAllByText('Tue 1:00 PM')).toHaveLength(expectedLength);
      expect(screen.queryAllByText('Jun 14')).toHaveLength(expectedLength * 2);
      expect(screen.queryAllByText('OrderBreakdown.bookingEnd')).toHaveLength(expectedLength);

      expect(screen.queryAllByText('OrderBreakdown.baseUnitHour')).toHaveLength(expectedLength);
      expect(screen.queryAllByText('OrderBreakdown.subTotal')).toHaveLength(expectedLength);
      expect(screen.queryAllByText('$30.00')).toHaveLength(expectedLength * 2);

      // Order breakdown: refund?
      const expectedLengthReversal = isReversal ? 2 : 0;
      expect(screen.queryAllByText('OrderBreakdown.refund')).toHaveLength(expectedLengthReversal);
      expect(screen.queryAllByText('-$30.00')).toHaveLength(expectedLengthReversal);

      // Order breakdown: commission
      expect(screen.queryAllByText('OrderBreakdown.commission')).toHaveLength(expectedLength);
      expect(screen.queryAllByText('-$1.00')).toHaveLength(expectedLength);

      // Order breakdown: commission refund?
      expect(screen.queryAllByText('OrderBreakdown.refundProviderFee')).toHaveLength(
        expectedLengthReversal
      );

      // Order breakdown: total (with multiple translation keys)
      const total = isReversal
        ? 'OrderBreakdown.providerTotalRefunded'
        : isReceived
        ? 'OrderBreakdown.providerTotalReceived'
        : 'OrderBreakdown.providerTotalDefault';
      const expectedTotal = isReversal ? expectedLengthReversal : expectedLength;
      expect(screen.queryAllByText(total)).toHaveLength(expectedTotal);
      expect(screen.queryAllByText('$9.00')).toHaveLength(expectedTotal);

      // A note about commission (customer should no see this)
      expect(screen.queryAllByText('OrderBreakdown.commissionFeeNote')).toHaveLength(
        expectedLength
      );

      // Activity feed (here we just check the heading)
      expect(screen.getByText('TransactionPanel.activityHeading')).toBeInTheDocument();

      // Listing's title (side card)
      expect(screen.getByText('listing-item title')).toBeInTheDocument();

      // Primary action button
      // E.g.
      // TransactionPage.default-purchase.provider.transition-mark-delivered.actionButton
      // TransactionPage.leaveReview.actionButton (twice)
      const primaryButtonText = stateData.primaryButtonProps?.buttonText || 'no-button';
      // length == 2 => mobile & desktop are rendered separately
      const expectedLengthPrimary = stateData.primaryButtonProps?.buttonText ? 2 : 0;
      expect(screen.queryAllByText(primaryButtonText)).toHaveLength(expectedLengthPrimary);

      // Messaging
      const sendMsg = screen.getByPlaceholderText('TransactionPanel.sendMessagePlaceholder');
      expect(sendMsg).toBeInTheDocument();
      const sendMsgButton = screen.queryByRole('button', { name: 'SendMessageForm.sendMessage' });
      expect(sendMsgButton).toBeInTheDocument();
    });
  });

  // BOOKING SALE (hour)
  describe('default-booking process with "hour" (Order)', () => {
    const processName = 'default-booking';
    const process = getProcess(processName);
    const lineItemUnitTypeHour = {
      code: LINE_ITEM_HOUR,
      includeFor: ['customer', 'provider'],
      quantity: new Decimal(3), // 3 hours
      unitPrice: new Money(1000, 'USD'),
      lineTotal: new Money(3000, 'USD'),
      reversal: false,
    };
    const lineItemUnitTypeHourReversal = {
      code: LINE_ITEM_HOUR,
      includeFor: ['customer', 'provider'],
      quantity: new Decimal(3), // 3 hours
      unitPrice: new Money(1000 * -1, 'USD'),
      lineTotal: new Money(3000 * -1, 'USD'),
      reversal: true,
    };

    const bookings = Object.keys(bookingTransitions).map(trKey => {
      const isReversal = process.isRefunded(bookingTransitions[trKey]);
      const isReceived = process.isCompleted(bookingTransitions[trKey]);
      const lineItemsMaybe =
        trKey == 'INQUIRE'
          ? []
          : isReversal
          ? [
              lineItemUnitTypeHour,
              lineItemUnitTypeHourReversal,
              lineItemProviderCommission,
              lineItemProviderCommissionReversal,
            ]
          : [lineItemUnitTypeHour, lineItemProviderCommission];
      return {
        tr: bookingTransitions[trKey],
        tx: createTransaction({
          id: `id-booking-${trKey}-order`,
          customer,
          provider,
          listing: createListing('listing-item', {
            publicData: {
              listingType: 'rent-bikes',
              transactionProcessAlias: 'default-booking/release-1',
              unitType: 'hour',
            },
          }),
          booking: createBooking('booking-id', {
            start: new Date(Date.UTC(2022, 5, 14, 10, 0, 0)),
            end: new Date(Date.UTC(2022, 5, 14, 13, 0, 0)),
          }),
          processName,
          lastTransition: bookingTransitions[trKey],
          lastTransitionedAt: new Date(Date.UTC(2022, 0, 15)),
          lineItems: lineItemsMaybe,
        }),
        isReversal,
        isReceived,
      };
    });

    test.each(bookings)('check purchase: $tr', async ({ tr, tx, isReversal, isReceived }) => {
      const transactionRole = TX_TRANSITION_ACTOR_CUSTOMER;
      const isInquiry = tr === 'transition/inquire';

      const stateData = getStateData(
        {
          transaction: tx,
          transactionRole,
          intl: fakeIntl,
          transitionInProgress: false,
          transitionError: null,
          onTransition: noop,
          sendReviewInProgress: false,
          sendReviewError: null,
          onOpenReviewModal: noop,
        },
        process
      );

      const props = {
        ...panelBaseProps,
        currentUser: createCurrentUser(customerId),
        transaction: tx,
        transactionRole,
        params: {
          id: tx.id?.uuid,
        },
      };

      await act(async () => {
        render(<TransactionPageComponent {...props} />);
      });

      // B07: while a booking is Requested, the client sees the "request sent" card (with the
      // reply-by deadline and the B05 price breakdown) instead of the generic heading.
      if (tr === 'transition/confirm-payment' && processName === 'default-booking') {
        expect(screen.getByText('RequestSent.title')).toBeInTheDocument();
        expect(screen.getByText('RequestSent.lede')).toBeInTheDocument();
        expect(screen.queryAllByText('PriceBreakdown.total').length).toBeGreaterThan(0);
        return;
      }

      const state = stateData.processState;
      const txTitle = `TransactionPage.${processName}.${transactionRole}.${state}.title`;
      expect(screen.getByText(txTitle)).toBeInTheDocument();

      expect(screen.getByText('TransactionPage.listingTitleMobile')).toBeInTheDocument();

      // Order breakdown
      const expectedLength = isInquiry ? 0 : 2;
      expect(
        screen.queryAllByText(`TransactionPanel.${processName}.orderBreakdownTitle`)
      ).toHaveLength(expectedLength);

      expect(screen.queryAllByText('OrderBreakdown.bookingStart')).toHaveLength(expectedLength);
      expect(screen.queryAllByText('Tue 10:00 AM')).toHaveLength(expectedLength);
      expect(screen.queryAllByText('Tue 1:00 PM')).toHaveLength(expectedLength);
      expect(screen.queryAllByText('Jun 14')).toHaveLength(expectedLength * 2);
      expect(screen.queryAllByText('OrderBreakdown.bookingEnd')).toHaveLength(expectedLength);

      expect(screen.queryAllByText('OrderBreakdown.baseUnitHour')).toHaveLength(expectedLength);
      // expect(screen.queryAllByText('OrderBreakdown.subTotal')).toHaveLength(expectedLength);
      // expect(screen.queryAllByText('OrderBreakdown.subTotal')).toHaveLength(
      //   isReversal ? expectedLength : 0
      // );
      // expect(screen.queryAllByText('$30.00')).toHaveLength(
      //   isReversal ? expectedLength * 3 : expectedLength * 2
      // ); // base, subtotal, total

      // Order breakdown: refund?
      const expectedLengthReversal = isReversal ? 2 : 0;
      expect(screen.queryAllByText('OrderBreakdown.refund')).toHaveLength(expectedLengthReversal);
      expect(screen.queryAllByText('-$30.00')).toHaveLength(expectedLengthReversal);

      // Order breakdown: commission (customer should no see this)
      expect(screen.queryAllByText('OrderBreakdown.commission')).toHaveLength(0);
      expect(screen.queryAllByText('-$1.00')).toHaveLength(0);

      // Order breakdown: commission refund? (customer should no see this)
      expect(screen.queryAllByText('OrderBreakdown.refundProviderFee')).toHaveLength(0);

      // Order breakdown: total (with multiple translation keys)
      const total = 'OrderBreakdown.total';
      const expectedTotal = isReversal ? expectedLengthReversal : expectedLength;
      expect(screen.queryAllByText(total)).toHaveLength(expectedTotal);

      // A note about commission (customer should no see this)
      expect(screen.queryAllByText('OrderBreakdown.commissionFeeNote')).toHaveLength(0);

      // Activity feed (here we just check the heading)
      expect(screen.getByText('TransactionPanel.activityHeading')).toBeInTheDocument();

      // Listing's title (side card)
      // NOTE: OrderPanel is codes-plitted and "test.each" don't work with async setup
      expect(screen.queryAllByText('listing-item title')).toHaveLength(isInquiry ? 0 : 1);

      // Primary action button
      // E.g.
      // TransactionPage.default-purchase.provider.transition-mark-delivered.actionButton
      // TransactionPage.leaveReview.actionButton (twice)
      const primaryButtonText = stateData.primaryButtonProps?.buttonText || 'no-button';
      // length == 2 => mobile & desktop are rendered separately
      const expectedLengthPrimary = stateData.primaryButtonProps?.buttonText ? 2 : 0;
      expect(screen.queryAllByText(primaryButtonText)).toHaveLength(expectedLengthPrimary);

      // Messaging
      const sendMsg = screen.getByPlaceholderText('TransactionPanel.sendMessagePlaceholder');
      expect(sendMsg).toBeInTheDocument();
      const sendMsgButton = screen.queryByRole('button', { name: 'SendMessageForm.sendMessage' });
      expect(sendMsgButton).toBeInTheDocument();
    });
  });

  // With OrderPanel
  // NOTE: OrderPanel is code-splitted away. Due to async nature, it can't be tested with "test.each()"
  describe('Transaction process with OrderPanel', () => {
    const createInquiry = (processName, unitType, lastTransition) =>
      createTransaction({
        id: `id-${processName}-inquiry-order`,
        customer,
        provider,
        listing: createListing('listing-item', {
          publicData: {
            listingType: `${processName}-bikes`,
            transactionProcessAlias: `${processName}/release-1`,
            unitType,
          },
        }),
        processName,
        lastTransition,
        lastTransitionedAt: new Date(Date.UTC(2022, 0, 15)),
        lineItems: [],
      });

    it('Inquiry with OrderPanel - hour unit', async () => {
      const config = getHostedConfiguration();
      const routeConfiguration = getRouteConfiguration(config.layout);
      const processName = 'default-booking';
      const bookingInquiry = createInquiry(processName, 'hour', bookingTransitions.INQUIRE);
      const transactionRole = TX_TRANSITION_ACTOR_CUSTOMER;
      const nextTransitions = [
        {
          id: new UUID('next-transition'),
          type: 'processTransition',
          attributes: {
            name: 'transition/request-payment-after-inquiry',
            actor: [transactionRole],
            actions: [],
            params: {},
          },
        },
      ];

      const stateData = getStateData(
        {
          transaction: bookingInquiry,
          transactionRole,
          nextTransitions,
          intl: fakeIntl,
          transitionInProgress: false,
          transitionError: null,
          onTransition: noop,
          sendReviewInProgress: false,
          sendReviewError: null,
          onOpenReviewModal: noop,
        },
        getProcess(processName)
      );

      const props = {
        ...panelBaseProps,
        currentUser: createCurrentUser(customerId),
        transaction: bookingInquiry,
        transactionRole,
        nextTransitions,
        params: {
          id: bookingInquiry.id?.uuid,
        },
        lineItems: [],
        monthlyTimeSlots: {
          ['2022-06']: {
            fetchTimeSlotsError: null,
            fetchTimeSlotsInProgress: false,
            timeSlots: [],
          },
        },
      };

      const { getByText, getAllByText } = render(<TransactionPageComponent {...props} />, {
        config,
        routeConfiguration,
      });

      await waitFor(() => {
        const state = stateData.processState;
        const txTitle = `TransactionPage.${processName}.${transactionRole}.${state}.title`;
        expect(screen.getByText(txTitle)).toBeInTheDocument();

        expect(screen.getByText('TransactionPage.listingTitleMobile')).toBeInTheDocument();

        // Activity feed (here we just check the heading)
        expect(screen.getByText('TransactionPanel.activityHeading')).toBeInTheDocument();

        // Listing's title (side card)
        expect(getAllByText('listing-item title')).toHaveLength(2);
        // Default unit price is $55
        expect(getAllByText('OrderPanel.price')).toHaveLength(1);
        expect(getAllByText('OrderPanel.priceInMobileCTA')).toHaveLength(1);
        expect(getAllByText('OrderPanel.perUnit')).toHaveLength(1);

        // BookingTimeForm inputs
        expect(getByText('BookingTimeForm.bookingStartTitle')).toBeInTheDocument();
        expect(getByText('FieldDateAndTimeInput.startTime')).toBeInTheDocument();
        expect(getByText('FieldDateAndTimeInput.endTime')).toBeInTheDocument();
        expect(getByText('BookingTimeForm.requestToBook')).toBeInTheDocument();
      });
    });

    it('Inquiry with restricted view rights should not show OrderPanel - hour unit', async () => {
      const config = {
        ...getHostedConfiguration(),
        accessControl: { marketplace: { private: true } },
      };

      const routeConfiguration = getRouteConfiguration(config.layout);
      const processName = 'default-booking';
      const bookingInquiry = createInquiry(processName, 'hour', bookingTransitions.INQUIRE);
      const transactionRole = TX_TRANSITION_ACTOR_CUSTOMER;
      const nextTransitions = [
        {
          id: new UUID('next-transition'),
          type: 'processTransition',
          attributes: {
            name: 'transition/request-payment-after-inquiry',
            actor: [transactionRole],
            actions: [],
            params: {},
          },
        },
      ];

      const stateData = getStateData(
        {
          transaction: bookingInquiry,
          transactionRole,
          nextTransitions,
          intl: fakeIntl,
          transitionInProgress: false,
          transitionError: null,
          onTransition: noop,
          sendReviewInProgress: false,
          sendReviewError: null,
          onOpenReviewModal: noop,
        },
        getProcess(processName)
      );

      const currentUser = createCurrentUser(customerId);
      currentUser.effectivePermissionSet.attributes.read = 'permissions/deny';

      const props = {
        ...panelBaseProps,
        currentUser,
        transaction: bookingInquiry,
        transactionRole,
        nextTransitions,
        params: {
          id: bookingInquiry.id?.uuid,
        },
        lineItems: [],
      };

      const { getAllByText } = render(<TransactionPageComponent {...props} />, {
        config,
        routeConfiguration,
      });

      await waitFor(() => {
        const state = stateData.processState;
        const txTitle = `TransactionPage.${processName}.${transactionRole}.${state}.title`;
        expect(screen.getByText(txTitle)).toBeInTheDocument();

        expect(screen.getByText('TransactionPage.listingTitleMobile')).toBeInTheDocument();

        // Activity feed (here we just check the heading)
        expect(screen.getByText('TransactionPanel.activityHeading')).toBeInTheDocument();

        // Show listing's title only (side card)
        expect(getAllByText('listing-item title')).toHaveLength(1);

        // Don't show listing pricing
        expect(screen.queryByText('OrderPanel.price')).toBeNull();
        expect(screen.queryByText('OrderPanel.priceInMobileCTA')).toBeNull();
        expect(screen.queryByText('OrderPanel.perUnit')).toBeNull();

        // Don't show BookingTimeForm inputs
        expect(screen.queryByText('BookingTimeForm.bookingStartTitle')).toBeNull();
        expect(screen.queryByText('FieldDateAndTimeInput.startTime')).toBeNull();
        expect(screen.queryByText('FieldDateAndTimeInput.endTime')).toBeNull();
        expect(screen.queryByText('BookingTimeForm.requestToBook')).toBeNull();
      });
    });

    it('Inquiry with OrderPanel - day unit', async () => {
      const config = getHostedConfiguration();
      const routeConfiguration = getRouteConfiguration(config.layout);
      const processName = 'default-booking';
      const bookingInquiry = createInquiry(processName, 'day', bookingTransitions.INQUIRE);
      const transactionRole = TX_TRANSITION_ACTOR_CUSTOMER;
      const nextTransitions = [
        {
          id: new UUID('next-transition'),
          type: 'processTransition',
          attributes: {
            name: 'transition/request-payment-after-inquiry',
            actor: [transactionRole],
            actions: [],
            params: {},
          },
        },
      ];

      const stateData = getStateData(
        {
          transaction: bookingInquiry,
          transactionRole,
          nextTransitions,
          intl: fakeIntl,
          transitionInProgress: false,
          transitionError: null,
          onTransition: noop,
          sendReviewInProgress: false,
          sendReviewError: null,
          onOpenReviewModal: noop,
        },
        getProcess(processName)
      );

      const props = {
        ...panelBaseProps,
        currentUser: createCurrentUser(customerId),
        transaction: bookingInquiry,
        transactionRole,
        nextTransitions,
        params: {
          id: bookingInquiry.id?.uuid,
        },
        lineItems: [],
        monthlyTimeSlots: {
          ['2022-06']: {
            fetchTimeSlotsError: null,
            fetchTimeSlotsInProgress: false,
            timeSlots: [],
          },
        },
      };

      // Desktop layout for the booking panel (B03)
      const originalMatchMedia = window.matchMedia;
      window.matchMedia = query => ({
        matches: false,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      });

      const { getByText, getAllByText } = render(<TransactionPageComponent {...props} />, {
        config,
        routeConfiguration,
      });

      await waitFor(() => {
        const state = stateData.processState;
        const txTitle = `TransactionPage.${processName}.${transactionRole}.${state}.title`;
        expect(screen.getByText(txTitle)).toBeInTheDocument();

        expect(screen.getByText('TransactionPage.listingTitleMobile')).toBeInTheDocument();

        // Activity feed (here we just check the heading)
        expect(screen.getByText('TransactionPanel.activityHeading')).toBeInTheDocument();

        // The booking panel no longer repeats the model's name (B03, run-through M12)
        expect(screen.queryAllByText('listing-item title')).toHaveLength(0);
        // Day rate in the panel and in the phone bar
        expect(getAllByText('OrderPanel.perDayShort')).toHaveLength(1);
        expect(getAllByText('OrderPanel.perDayLong')).toHaveLength(1);

        // Booking dates (B04) and "Select dates" until a range exists (panel + phone bar)
        expect(getByText('BookingDatesForm.startLabel')).toBeInTheDocument();
        expect(getByText('BookingDatesForm.endLabel')).toBeInTheDocument();
        expect(getAllByText('BookingDatesForm.selectDates')).toHaveLength(2);
      });
      window.matchMedia = originalMatchMedia;
    });

    it('Inquiry with restricted view rights should not show OrderPanel - day unit', async () => {
      const config = {
        ...getHostedConfiguration(),
        accessControl: { marketplace: { private: true } },
      };

      const routeConfiguration = getRouteConfiguration(config.layout);
      const processName = 'default-booking';
      const bookingInquiry = createInquiry(processName, 'day', bookingTransitions.INQUIRE);
      const transactionRole = TX_TRANSITION_ACTOR_CUSTOMER;
      const nextTransitions = [
        {
          id: new UUID('next-transition'),
          type: 'processTransition',
          attributes: {
            name: 'transition/request-payment-after-inquiry',
            actor: [transactionRole],
            actions: [],
            params: {},
          },
        },
      ];

      const stateData = getStateData(
        {
          transaction: bookingInquiry,
          transactionRole,
          nextTransitions,
          intl: fakeIntl,
          transitionInProgress: false,
          transitionError: null,
          onTransition: noop,
          sendReviewInProgress: false,
          sendReviewError: null,
          onOpenReviewModal: noop,
        },
        getProcess(processName)
      );

      const currentUser = createCurrentUser(customerId);
      currentUser.effectivePermissionSet.attributes.read = 'permissions/deny';

      const props = {
        ...panelBaseProps,
        currentUser,
        transaction: bookingInquiry,
        transactionRole,
        nextTransitions,
        params: {
          id: bookingInquiry.id?.uuid,
        },
        lineItems: [],
      };

      const { getAllByText } = render(<TransactionPageComponent {...props} />, {
        config,
        routeConfiguration,
      });

      await waitFor(() => {
        const state = stateData.processState;
        const txTitle = `TransactionPage.${processName}.${transactionRole}.${state}.title`;
        expect(screen.getByText(txTitle)).toBeInTheDocument();

        expect(screen.getByText('TransactionPage.listingTitleMobile')).toBeInTheDocument();

        // Activity feed (here we just check the heading)
        expect(screen.getByText('TransactionPanel.activityHeading')).toBeInTheDocument();

        // Show listing's title only (side card)
        expect(getAllByText('listing-item title')).toHaveLength(1);

        // Don't show listing pricing
        expect(screen.queryByText('OrderPanel.price')).toBeNull();
        expect(screen.queryByText('OrderPanel.priceInMobileCTA')).toBeNull();
        expect(screen.queryByText('OrderPanel.perUnit')).toBeNull();

        // Don't show BookingDatesForm inputs
        expect(screen.queryByText('BookingDatesForm.bookingStartTitle')).toBeNull();
        expect(screen.queryByText('BookingDatesForm.bookingEndTitle')).toBeNull();
        expect(screen.queryByText('BookingDatesForm.requestToBook')).toBeNull();
      });
    });

    it('Inquiry with OrderPanel - item unit', async () => {
      const config = getHostedConfiguration();
      const routeConfiguration = getRouteConfiguration(config.layout);
      const processName = 'default-purchase';
      const inquiry = createInquiry(processName, 'item', purchaseTransitions.INQUIRE);
      const transactionRole = TX_TRANSITION_ACTOR_CUSTOMER;
      const nextTransitions = [
        {
          id: new UUID('next-transition'),
          type: 'processTransition',
          attributes: {
            name: 'transition/request-payment-after-inquiry',
            actor: [transactionRole],
            actions: [],
            params: {},
          },
        },
      ];

      const stateData = getStateData(
        {
          transaction: inquiry,
          transactionRole,
          nextTransitions,
          intl: fakeIntl,
          transitionInProgress: false,
          transitionError: null,
          onTransition: noop,
          sendReviewInProgress: false,
          sendReviewError: null,
          onOpenReviewModal: noop,
        },
        getProcess(processName)
      );

      const props = {
        ...panelBaseProps,
        currentUser: createCurrentUser(customerId),
        transaction: inquiry,
        transactionRole,
        nextTransitions,
        params: {
          id: inquiry.id?.uuid,
        },
        lineItems: [],
        monthlyTimeSlots: {
          ['2022-06']: {
            fetchTimeSlotsError: null,
            fetchTimeSlotsInProgress: false,
            timeSlots: [],
          },
        },
      };

      const { getByText, getAllByText } = render(<TransactionPageComponent {...props} />, {
        config,
        routeConfiguration,
      });

      await waitFor(() => {
        const state = stateData.processState;
        const txTitle = `TransactionPage.${processName}.${transactionRole}.${state}.title`;
        expect(screen.getByText(txTitle)).toBeInTheDocument();

        expect(screen.getByText('TransactionPage.listingTitleMobile')).toBeInTheDocument();

        // Activity feed (here we just check the heading)
        expect(screen.getByText('TransactionPanel.activityHeading')).toBeInTheDocument();

        // Listing's title (side card)
        expect(getAllByText('listing-item title')).toHaveLength(2);
        // Default unit price is $55
        expect(getAllByText('OrderPanel.price')).toHaveLength(1);
        expect(getAllByText('OrderPanel.priceInMobileCTA')).toHaveLength(1);
        expect(getAllByText('OrderPanel.perUnit')).toHaveLength(1);

        // Order purchase CTA
        expect(getByText('OrderPanel.ctaButtonMessagePurchase')).toBeInTheDocument();
      });
    });

    it('Inquiry with restricted view rights should not show OrderPanel - item unit', async () => {
      const config = {
        ...getHostedConfiguration(),
        accessControl: { marketplace: { private: true } },
      };

      const routeConfiguration = getRouteConfiguration(config.layout);
      const processName = 'default-purchase';
      const inquiry = createInquiry(processName, 'item', purchaseTransitions.INQUIRE);
      const transactionRole = TX_TRANSITION_ACTOR_CUSTOMER;
      const nextTransitions = [
        {
          id: new UUID('next-transition'),
          type: 'processTransition',
          attributes: {
            name: 'transition/request-payment-after-inquiry',
            actor: [transactionRole],
            actions: [],
            params: {},
          },
        },
      ];

      const stateData = getStateData(
        {
          transaction: inquiry,
          transactionRole,
          nextTransitions,
          intl: fakeIntl,
          transitionInProgress: false,
          transitionError: null,
          onTransition: noop,
          sendReviewInProgress: false,
          sendReviewError: null,
          onOpenReviewModal: noop,
        },
        getProcess(processName)
      );

      const currentUser = createCurrentUser(customerId);
      currentUser.effectivePermissionSet.attributes.read = 'permissions/deny';

      const props = {
        ...panelBaseProps,
        currentUser,
        transaction: inquiry,
        transactionRole,
        nextTransitions,
        params: {
          id: inquiry.id?.uuid,
        },
        lineItems: [],
      };

      const { getAllByText } = render(<TransactionPageComponent {...props} />, {
        config,
        routeConfiguration,
      });

      await waitFor(() => {
        const state = stateData.processState;
        const txTitle = `TransactionPage.${processName}.${transactionRole}.${state}.title`;
        expect(screen.getByText(txTitle)).toBeInTheDocument();

        expect(screen.getByText('TransactionPage.listingTitleMobile')).toBeInTheDocument();

        // Activity feed (here we just check the heading)
        expect(screen.getByText('TransactionPanel.activityHeading')).toBeInTheDocument();

        // Show listing's title only (side card)
        expect(getAllByText('listing-item title')).toHaveLength(1);

        // Don't show listing pricing
        expect(screen.queryByText('OrderPanel.price')).toBeNull();
        expect(screen.queryByText('OrderPanel.priceInMobileCTA')).toBeNull();
        expect(screen.queryByText('OrderPanel.perUnit')).toBeNull();

        // Don't show order purchase CTA
        expect(screen.queryByText('OrderPanel.ctaButtonMessagePurchase')).toBeNull();
      });
    });
  });
});

describe('B08 model request: the reply', () => {
  const provider = createUser('provider');
  const customer = createUser('customer', {
    profile: { publicData: { company_name: 'Northside Test Studio' } },
  });
  const transitions = getProcess('default-booking').transitions;
  const dayItem = {
    code: LINE_ITEM_DAY,
    includeFor: ['customer', 'provider'],
    quantity: new Decimal(2),
    unitPrice: new Money(45000, 'GBP'),
    lineTotal: new Money(90000, 'GBP'),
    reversal: false,
  };
  const requestTx = createTransaction({
    id: 'tx-b08',
    customer,
    provider,
    listing: createListing('listing-b08', {
      publicData: {
        listingType: 'rent-bikes',
        transactionProcessAlias: 'default-booking/release-1',
        unitType: 'day',
      },
    }),
    booking: createBooking('booking-b08', {
      start: new Date(Date.UTC(2026, 10, 25)),
      end: new Date(Date.UTC(2026, 10, 27)),
    }),
    processName: 'default-booking',
    lastTransition: transitions.CONFIRM_PAYMENT,
    lineItems: [dayItem],
  });

  const renderRequest = onTransition =>
    render(
      <TransactionPageComponent
        currentUser={createCurrentUser('provider')}
        transactionRole={TX_TRANSITION_ACTOR_PROVIDER}
        transaction={requestTx}
        params={{ id: 'tx-b08' }}
        totalMessagePages={1}
        oldestMessagePageFetched={1}
        messages={[
          createMessage(
            'note',
            { content: 'Call time is 9am.', createdAt: new Date(Date.UTC(2026, 10, 1)) },
            { sender: customer }
          ),
        ]}
        history={{ push: noop, block: () => noop }}
        location={{ search: '' }}
        scrollingDisabled={false}
        onManageDisableScrolling={noop}
        onSendMessage={noop}
        onSendReview={noop}
        onShowMoreMessages={noop}
        onTransition={onTransition}
        onFetchTimeSlots={noop}
        callSetInitialValues={noop}
        onInitializeCardPaymentData={noop}
        onFetchTransactionLineItems={noop}
        monthlyTimeSlots={{}}
        timeSlotsForDate={{}}
      />,
      { withPortals: true }
    );

  it('shows the client, their company and their note before the model decides', async () => {
    await act(async () => {
      renderRequest(jest.fn());
    });
    expect(screen.getAllByText('Northside Test Studio').length).toBeGreaterThan(0);
    expect(screen.getByText('ModelRequest.clientNoteLabel')).toBeInTheDocument();
    expect(screen.getAllByText('Call time is 9am.').length).toBeGreaterThan(0);
  });

  it('SAF-11: the residence note shows from the address type checkout saved', async () => {
    requestTx.attributes.protectedData = {
      customer_location_type: 'private-residence',
      customer_shoot_address: '12 Alder Close, Altrincham WA14 2PQ',
    };
    await act(async () => {
      renderRequest(jest.fn());
    });
    expect(screen.getByText('TransactionPanel.residenceAdvisoryHeading')).toBeInTheDocument();
    expect(screen.getByText('12 Alder Close, Altrincham WA14 2PQ')).toBeInTheDocument();
    requestTx.attributes.protectedData = {};
  });

  it('accept fires straight away; decline asks first, then fires', async () => {
    const onTransition = jest.fn(() => Promise.resolve({ meta: { requestStatus: 'fulfilled' } }));
    await act(async () => {
      renderRequest(onTransition);
    });
    const { userEvent } = testingLibrary;

    await userEvent.click(screen.getAllByRole('button', { name: 'ModelRequest.decline' })[0]);
    // Nothing happens until the model confirms.
    expect(onTransition).not.toHaveBeenCalled();
    const title = await screen.findByText('ModelRequest.declineTitle');
    expect(screen.getByText('ModelRequest.declineBody')).toBeInTheDocument();

    const dialog = title.closest('h2').parentElement;
    await userEvent.click(within(dialog).getByRole('button', { name: 'ModelRequest.decline' }));
    expect(onTransition).toHaveBeenCalledWith(requestTx.id, transitions.DECLINE, {});

    onTransition.mockClear();
    await userEvent.click(screen.getAllByRole('button', { name: 'ModelRequest.accept' })[0]);
    expect(onTransition).toHaveBeenCalledWith(requestTx.id, transitions.ACCEPT, {});
  });
});

describe('Q9 withdraw request (client, while Requested)', () => {
  const provider = createUser('provider');
  const customer = createUser('customer');
  const transitions = getProcess('default-booking').transitions;
  const requestTx = createTransaction({
    id: 'tx-q9',
    customer,
    provider,
    listing: createListing('listing-q9', {
      publicData: {
        listingType: 'rent-bikes',
        transactionProcessAlias: 'default-booking/release-1',
        unitType: 'day',
      },
    }),
    booking: createBooking('booking-q9', {
      start: new Date(Date.UTC(2026, 10, 25)),
      end: new Date(Date.UTC(2026, 10, 27)),
    }),
    processName: 'default-booking',
    lastTransition: transitions.CONFIRM_PAYMENT,
    lineItems: [
      {
        code: LINE_ITEM_DAY,
        includeFor: ['customer', 'provider'],
        quantity: new Decimal(2),
        unitPrice: new Money(45000, 'GBP'),
        lineTotal: new Money(90000, 'GBP'),
        reversal: false,
      },
    ],
  });
  const next = names => names.map(name => ({ id: new UUID(name), attributes: { name } }));

  const renderRequested = (onTransition, nextTransitions) =>
    render(
      <TransactionPageComponent
        currentUser={createCurrentUser('customer')}
        transactionRole={TX_TRANSITION_ACTOR_CUSTOMER}
        transaction={requestTx}
        params={{ id: 'tx-q9' }}
        totalMessagePages={1}
        oldestMessagePageFetched={1}
        messages={[]}
        nextTransitions={nextTransitions}
        history={{ push: noop, block: () => noop }}
        location={{ search: '' }}
        scrollingDisabled={false}
        onManageDisableScrolling={noop}
        onSendMessage={noop}
        onSendReview={noop}
        onShowMoreMessages={noop}
        onTransition={onTransition}
        onFetchTimeSlots={noop}
        callSetInitialValues={noop}
        onInitializeCardPaymentData={noop}
        onFetchTransactionLineItems={noop}
        monthlyTimeSlots={{}}
        timeSlotsForDate={{}}
      />,
      { withPortals: true }
    );

  it('is hidden until the booking’s process version has the withdraw transition', async () => {
    await act(async () => {
      renderRequested(jest.fn(), next([transitions.EXPIRE]));
    });
    expect(screen.getByText('RequestSent.title')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'RequestSent.withdraw' })).not.toBeInTheDocument();
  });

  it('asks first, then withdraws (full release of the card hold)', async () => {
    const onTransition = jest.fn(() => Promise.resolve({ meta: { requestStatus: 'fulfilled' } }));
    await act(async () => {
      renderRequested(onTransition, next([transitions.CUSTOMER_WITHDRAW, transitions.EXPIRE]));
    });
    const { userEvent } = testingLibrary;

    // The dialog is mounted (closed) from the start, so the card's button is the first one.
    await userEvent.click(screen.getAllByRole('button', { name: 'RequestSent.withdraw' })[0]);
    expect(onTransition).not.toHaveBeenCalled();
    const title = await screen.findByText('RequestSent.withdrawTitle');
    expect(screen.getByText('RequestSent.withdrawBody')).toBeInTheDocument();

    const dialog = title.closest('h2').parentElement;
    await userEvent.click(within(dialog).getByRole('button', { name: 'RequestSent.withdraw' }));
    expect(onTransition).toHaveBeenCalledWith(requestTx.id, transitions.CUSTOMER_WITHDRAW, {});
  });

  it('a withdrawn request reads Cancelled on both sides, with who withdrew and no charge', async () => {
    const withdrawnTx = { ...requestTx, attributes: { ...requestTx.attributes } };
    withdrawnTx.attributes.lastTransition = transitions.CUSTOMER_WITHDRAW;
    await act(async () => {
      render(
        <TransactionPageComponent
          currentUser={createCurrentUser('provider')}
          transactionRole={TX_TRANSITION_ACTOR_PROVIDER}
          transaction={withdrawnTx}
          params={{ id: 'tx-q9' }}
          totalMessagePages={1}
          oldestMessagePageFetched={1}
          messages={[]}
          history={{ push: noop, block: () => noop }}
          location={{ search: '' }}
          scrollingDisabled={false}
          onManageDisableScrolling={noop}
          onSendMessage={noop}
          onSendReview={noop}
          onShowMoreMessages={noop}
          onTransition={noop}
          onFetchTimeSlots={noop}
          callSetInitialValues={noop}
          onInitializeCardPaymentData={noop}
          onFetchTransactionLineItems={noop}
          monthlyTimeSlots={{}}
          timeSlotsForDate={{}}
        />
      );
    });
    expect(screen.getByText('BookingStatus.cancelled')).toBeInTheDocument();
    expect(screen.getByText('BookingStatus.banner.provider.withdrawn.title')).toBeInTheDocument();
    expect(screen.getByText('BookingStatus.banner.provider.withdrawn.body')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'ModelRequest.accept' })).not.toBeInTheDocument();
  });
});
