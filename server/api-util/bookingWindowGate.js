/**
 * server/api-util/bookingWindowGate.js
 * ---------------------------------------------------------------------------
 * Server-side check of how far ahead a booking may start (CEO decision 30/11/2026, from the
 * payment-clauses review, docs/ceo/reviews/2026-11-30-payment-clauses-fable.md finding 7).
 *
 * WHY: Stripe can hold a charged payment for at most 90 days. The model's rate is held until
 * the shoot ends plus the 5-day automatic payout, and longer if the client raises a dispute in
 * that time. A booking that starts too far ahead could outlive the hold. The browser's date
 * pickers stop at the window (config.stripe.dayCountAvailableForBooking); this stops a request
 * that skips the browser.
 *
 * THE RULE mirrors the date pickers (src/components/OrderPanel/booking.shared.js endOfRange):
 *   - take the START OF THE BOOKING'S FIRST DAY in the listing's time zone;
 *   - the last day a booking may start is today + (MAX_DAYS_AHEAD_FOR_BOOKING - 1) days, in
 *     the listing's time zone; anything later is refused.
 * MAX_DAYS_AHEAD_FOR_BOOKING must equal src/config/configStripe.js dayCountAvailableForBooking
 * (the client code is an ES module, this is plain Node CommonJS, so it is mirrored rather than
 * imported). bookingWindowGate.test.js reads configStripe.js and pins the two equal.
 *
 * Applies to every booking request that carries a start (all bookable unit types: the Stripe
 * hold limit is the same however the booking is priced). Runs for both speculative and real
 * calls, so the checkout explains the problem before payment.
 * FAIL-CLOSED: a missing listing, or a missing time zone when a start is present, refuses the
 * request with the generic "not available" code the checkout already handles.
 * No transaction-process change and no money logic: it only refuses a request, inside the
 * existing booking gate sequence (api-util/bookingGates.js), before any trusted SDK call.
 */

const moment = require('moment-timezone');
const log = require('../log');

// Must match src/config/configStripe.js dayCountAvailableForBooking.
const MAX_DAYS_AHEAD_FOR_BOOKING = 75;

// Client-detectable error code (src/util/errors.js isBookingUnavailableError +
// CheckoutPage/ErrorMessages.js): "This booking isn't available. Please try different dates..."
const BOOKING_UNAVAILABLE_CODE = 'booking-not-available';

const isValidDate = d => d instanceof Date && !isNaN(d);

/**
 * Does a booking that starts at `bookingStart` start beyond the bookable window?
 *
 * @param {Object} params
 * @param {Date} params.bookingStart requested booking start
 * @param {string} params.timeZone the listing's availability plan time zone
 * @param {number} [params.maxDaysAhead]
 * @param {Date} [params.now]
 * @returns {boolean} true when the start is too far ahead
 */
const isBookingStartBeyondWindow = ({
  bookingStart,
  timeZone,
  maxDaysAhead = MAX_DAYS_AHEAD_FOR_BOOKING,
  now = new Date(),
}) => {
  if (!isValidDate(bookingStart)) {
    return false;
  }
  const dayStart = moment.tz(bookingStart, timeZone).startOf('day');
  // The first day that is NOT bookable: today + maxDaysAhead days (so today + maxDaysAhead - 1
  // is the last bookable start day, as in the pickers).
  const firstDayOutside = moment
    .tz(now, timeZone)
    .startOf('day')
    .add(maxDaysAhead, 'days');
  return dayStart.valueOf() >= firstDayOutside.valueOf();
};

const unavailableError = () => {
  const error = new Error('Booking is not available for the selected options.');
  error.status = 409;
  error.statusText = 'Booking not available';
  // Shaped so the client's storableError() exposes it as apiErrors with our code.
  error.data = { errors: [{ code: BOOKING_UNAVAILABLE_CODE }] };
  return error;
};

// The booking start can arrive in the Marketplace API params (what Sharetribe books) and in
// orderData (what our line items are priced from). Check every one that is present.
const getRequestedStarts = (orderData, bodyParams) =>
  [bodyParams?.params?.bookingStart, orderData?.bookingStart].filter(isValidDate);

/**
 * Refuse a booking request whose start is beyond the bookable window.
 * Resolves when the booking may proceed.
 *
 * @param {Object} params
 * @param {Object} params.listing the listing being booked, resolved server-side
 * @param {Object} [params.orderData] order data from the request body
 * @param {Object} [params.bodyParams] body params from the request body
 * @param {Date} [params.now]
 * @returns {Promise<void>}
 */
const enforceBookingWindow = ({ listing, orderData, bodyParams, now = new Date() }) => {
  if (!listing?.attributes) {
    log.error(new Error('Booking window: listing not available'), 'booking-window-listing-missing');
    return Promise.reject(unavailableError());
  }
  const starts = getRequestedStarts(orderData, bodyParams);
  if (starts.length === 0) {
    // Nothing to check (no booking dates, e.g. an item purchase; Sharetribe itself refuses a
    // booking request without dates).
    return Promise.resolve();
  }
  const timeZone = listing.attributes.availabilityPlan?.timezone;
  if (!timeZone || !moment.tz.zone(timeZone)) {
    log.error(new Error('Booking window: listing has no valid time zone'), 'booking-window-no-tz', {
      listingId: listing.id?.uuid,
    });
    return Promise.reject(unavailableError());
  }
  const beyond = starts.some(bookingStart =>
    isBookingStartBeyondWindow({ bookingStart, timeZone, now })
  );
  return beyond ? Promise.reject(unavailableError()) : Promise.resolve();
};

module.exports = {
  enforceBookingWindow,
  isBookingStartBeyondWindow,
  MAX_DAYS_AHEAD_FOR_BOOKING,
};
