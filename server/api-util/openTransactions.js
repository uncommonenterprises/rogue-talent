/**
 * server/api-util/openTransactions.js
 * ---------------------------------------------------------------------------
 * The bookings and enquiries already in progress for one person (Fable review 29/11/2026,
 * finding 3). A flag stops anything NEW (rights revoked, profile hidden), but it does not touch
 * what is already under way: enquiry threads stay open, a paid request can still be answered and
 * an accepted booking still goes ahead unless an operator acts in Console. So the safety alert
 * and the review panel list them, for the safety lead to decide.
 *
 * DATA MINIMISATION: only the state and the booking dates. No names, messages, amounts,
 * addresses or the other party.
 *
 * Reads only (Integration API transactions.query, filtered to the open states, one page at a
 * time). Never rejects.
 *
 * ⚠️ TEST MARKETPLACE ONLY (ndstealth1-test).
 */

const log = require('../log');

// Every state in which something can still happen: booking-v2 (default-booking) and the stock
// inquiry process. Ended states (declined, expired, cancelled, delivered, reviewed...) are left
// out: nothing more happens in them.
const OPEN_TRANSACTION_STATES = [
  'state/inquiry',
  'state/free-inquiry',
  'state/pending-payment',
  'state/preauthorized',
  'state/accepted',
  'state/accepted-late',
  'state/completed',
  'state/disputed-hold',
];

const PER_PAGE = 50;
const MAX_PAGES = 4; // 200 transactions; more than that is reported as "and more"

const londonDay = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const toDate = value => {
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

/**
 * The first and last booked day, as DD/MM/YYYY in London time. Bookings are day-based and the
 * end is exclusive, so the last day is the day before the end.
 * @param {Object} booking - booking resource attributes ({ start, end })
 * @returns {{firstDay: (string|null), lastDay: (string|null)}}
 */
const bookingDays = booking => {
  const start = toDate(booking?.start);
  const end = toDate(booking?.end);
  return {
    firstDay: start ? londonDay.format(start) : null,
    lastDay: end ? londonDay.format(new Date(end.getTime() - 60 * 1000)) : null,
  };
};

const shortState = state => String(state || '').replace(/^state\//, '');

/**
 * One transaction reduced to what the safety lead needs. Pure.
 * @param {Object} tx - Integration API transaction
 * @param {Map} included - type/id -> resource
 * @returns {{state: string, firstDay: (string|null), lastDay: (string|null)}}
 */
const pickOpenTransaction = (tx, included) => {
  const bookingId = tx?.relationships?.booking?.data?.id?.uuid;
  const booking = bookingId ? included.get(`booking/${bookingId}`) : null;
  return { state: shortState(tx?.attributes?.state), ...bookingDays(booking?.attributes) };
};

/**
 * The person's open transactions, as customer or provider.
 *
 * @param {Object} params
 * @param {Object} params.integrationSdk
 * @param {string} params.userId
 * @returns {Promise<{ok: boolean, items: Array, truncated: boolean}>} ok false = could not read
 */
const listOpenTransactions = ({ integrationSdk, userId }) => {
  const items = [];
  const step = page =>
    integrationSdk.transactions
      .query({
        userId,
        states: OPEN_TRANSACTION_STATES.join(','),
        include: ['booking'],
        page,
        perPage: PER_PAGE,
      })
      .then(res => {
        const body = res?.data || {};
        const included = new Map((body.included || []).map(r => [`${r.type}/${r?.id?.uuid}`, r]));
        (body.data || []).forEach(tx => {
          // Belt and braces: keep only open states even if the filter were ignored.
          if (OPEN_TRANSACTION_STATES.includes(tx?.attributes?.state)) {
            items.push(pickOpenTransaction(tx, included));
          }
        });
        const totalPages = body.meta?.totalPages || 1;
        if (page < totalPages && page < MAX_PAGES) {
          return step(page + 1);
        }
        return { ok: true, items, truncated: page < totalPages };
      });
  if (!integrationSdk?.transactions?.query || !userId) {
    return Promise.resolve({ ok: false, items: [], truncated: false });
  }
  // Promise.resolve().then: even a synchronous throw inside the SDK call becomes ok:false.
  return Promise.resolve()
    .then(() => step(1))
    .catch(err => {
      log.error(err, 'open-transactions-read-failed', { userId });
      return { ok: false, items: [], truncated: false };
    });
};

module.exports = {
  OPEN_TRANSACTION_STATES,
  bookingDays,
  pickOpenTransaction,
  listOpenTransactions,
};
