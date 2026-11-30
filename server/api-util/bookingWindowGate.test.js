// Server-side booking window gate (CEO decision 30/11/2026). The window must equal the browser's
// date-picker window (src/config/configStripe.js dayCountAvailableForBooking), so this suite
// reads that file and pins the two numbers together.

const fs = require('fs');
const path = require('path');
const moment = require('moment-timezone');

jest.mock('../log', () => ({ error: jest.fn(), info: jest.fn(), warn: jest.fn() }));

const {
  enforceBookingWindow,
  isBookingStartBeyondWindow,
  MAX_DAYS_AHEAD_FOR_BOOKING,
} = require('./bookingWindowGate');

// The start of a calendar day in a time zone: what the date picker sends as bookingStart.
const dayStart = (day, timeZone = 'Europe/London') =>
  moment.tz(day, 'YYYY-MM-DD', timeZone).toDate();

const NOW = new Date('2026-11-01T16:20:00Z'); // Sun 1 Nov, 16:20 UK time
// 75 days from 1 Nov (counting 1 Nov as day 1): the last bookable start day is 14 Jan 2027.
const LAST_BOOKABLE = '2027-01-14';
const FIRST_REFUSED = '2027-01-15';

const listing = ({ unitType = 'day', timeZone = 'Europe/London' } = {}) => ({
  id: { uuid: 'listing-1' },
  attributes: {
    publicData: { unitType },
    availabilityPlan: timeZone ? { timezone: timeZone } : null,
  },
});

const request = day => ({
  bodyParams: { params: { bookingStart: dayStart(day) } },
  orderData: {},
});

const NOT_AVAILABLE = { status: 409, data: { errors: [{ code: 'booking-not-available' }] } };

describe('booking window constant', () => {
  it('is 75 days (Stripe 90-day hold minus the 5-day auto-payout and room for a dispute)', () => {
    expect(MAX_DAYS_AHEAD_FOR_BOOKING).toBe(75);
  });

  it('equals the browser window in src/config/configStripe.js', () => {
    const source = fs.readFileSync(
      path.join(__dirname, '../../src/config/configStripe.js'),
      'utf8'
    );
    const match = source.match(/export const dayCountAvailableForBooking = (\d+);/);
    expect(match).not.toBeNull();
    expect(Number(match[1])).toBe(MAX_DAYS_AHEAD_FOR_BOOKING);
  });
});

describe('isBookingStartBeyondWindow', () => {
  const beyond = (day, timeZone = 'Europe/London', now = NOW) =>
    isBookingStartBeyondWindow({ bookingStart: dayStart(day, timeZone), timeZone, now });

  it('allows the last bookable day and refuses the day after (same edge as the picker)', () => {
    expect(beyond('2026-11-02')).toBe(false);
    expect(beyond(LAST_BOOKABLE)).toBe(false);
    expect(beyond(FIRST_REFUSED)).toBe(true);
    expect(beyond('2027-01-30')).toBe(true); // the old 90-day window's last day
  });

  it('judges the booking by its first day, whatever time on that day it starts', () => {
    const lateOnLastDay = moment.tz(`${LAST_BOOKABLE} 23:00`, 'Europe/London').toDate();
    expect(
      isBookingStartBeyondWindow({
        bookingStart: lateOnLastDay,
        timeZone: 'Europe/London',
        now: NOW,
      })
    ).toBe(false);
  });

  it('uses the listing time zone, not UTC', () => {
    // 04:30 UTC on 2 Nov: still 1 Nov in New York, so the window there ends a day earlier
    // than in London.
    const now = new Date('2026-11-02T04:30:00Z');
    expect(beyond('2027-01-15', 'America/New_York', now)).toBe(true);
    expect(beyond('2027-01-15', 'Europe/London', now)).toBe(false);
  });

  it('ignores an invalid date (the request is refused elsewhere)', () => {
    expect(
      isBookingStartBeyondWindow({
        bookingStart: new Date('nope'),
        timeZone: 'Europe/London',
        now: NOW,
      })
    ).toBe(false);
  });
});

describe('enforceBookingWindow (booking gate)', () => {
  it('allows a start inside the window', async () => {
    await expect(
      enforceBookingWindow({ listing: listing(), ...request(LAST_BOOKABLE), now: NOW })
    ).resolves.toBeUndefined();
  });

  it('refuses a start beyond the window with the generic not-available code', async () => {
    await expect(
      enforceBookingWindow({ listing: listing(), ...request(FIRST_REFUSED), now: NOW })
    ).rejects.toMatchObject(NOT_AVAILABLE);
  });

  it('applies to every bookable unit type, not only daily', async () => {
    await expect(
      enforceBookingWindow({
        listing: listing({ unitType: 'hour' }),
        ...request(FIRST_REFUSED),
        now: NOW,
      })
    ).rejects.toMatchObject(NOT_AVAILABLE);
  });

  it('checks the orderData start too, so the two cannot disagree', async () => {
    await expect(
      enforceBookingWindow({
        listing: listing(),
        bodyParams: { params: { bookingStart: dayStart('2026-11-10') } },
        orderData: { bookingStart: dayStart(FIRST_REFUSED) },
        now: NOW,
      })
    ).rejects.toMatchObject(NOT_AVAILABLE);
  });

  it('fails closed: no listing, or no time zone, refuses', async () => {
    await expect(
      enforceBookingWindow({ listing: null, ...request('2026-11-10'), now: NOW })
    ).rejects.toMatchObject(NOT_AVAILABLE);
    await expect(
      enforceBookingWindow({
        listing: listing({ timeZone: null }),
        ...request('2026-11-10'),
        now: NOW,
      })
    ).rejects.toMatchObject(NOT_AVAILABLE);
  });

  it('leaves requests without dates alone', async () => {
    await expect(
      enforceBookingWindow({
        listing: listing(),
        bodyParams: { params: {} },
        orderData: {},
        now: NOW,
      })
    ).resolves.toBeUndefined();
  });
});
