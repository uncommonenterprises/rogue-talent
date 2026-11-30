/**
 * server/api-util/safeguardingAlert.js
 * ---------------------------------------------------------------------------
 * RT-FB-03 / SAF-38 - email the safety inbox when the 18+ check blocks someone, so the
 * operator (Neil, at launch volume) doesn't have to watch the logs. Decided 28/09/2026.
 *
 * Best-effort and fail-safe: never throws, never blocks the caller (the account is
 * already blocked by the age gate itself; this is only the notification). Uses the
 * Postmark transport (inactive without POSTMARK_SERVER_TOKEN).
 *
 * DATA MINIMISATION: the email carries the Sharetribe user id, user type and which check
 * raised it - never the date of birth or any ID document detail.
 */

const { sendMail } = require('./mailer');
const log = require('../log');

const SAFETY_ALERT_EMAIL = process.env.SAFETY_ALERT_EMAIL || 'safety@roguetalent.co';

const ALERT_UNDER_18 = 'under-18';
const ALERT_HELD = 'held';
// RT-FB-03 Fable finding 2: a model's SELF-DECLARED (not Stripe-verified) DOB shows under 18.
const ALERT_UNDER_18_UNVERIFIED = 'under-18-unverified';
// Review tool stage 2: a reviewer pressed "Flag a safety concern" (decision 1, 07/11/2026).
const ALERT_REVIEW_FLAG = 'review-flag';

const REVIEW_FLAG_CATEGORY_LABELS = {
  'under-18': 'Suspected under 18',
  'stolen-photos': 'Photos may not be theirs',
  coercion: 'Signs of coercion or pressure',
  other: 'Other',
};

// Plain words for each open transaction state (api-util/openTransactions.js).
const OPEN_STATE_LABELS = {
  inquiry: 'Enquiry (messages only)',
  'free-inquiry': 'Enquiry (messages only)',
  'pending-payment': 'Booking request, payment not yet confirmed',
  preauthorized: "Booking request waiting for the model's reply (card on hold)",
  accepted: 'Accepted booking',
  'accepted-late': 'Accepted booking (inside 48 hours)',
  completed: 'Booking finished, payout not yet made',
  'disputed-hold': 'Disputed, payout on hold',
};

// Finding 3: what is already under way, with state and dates only.
const openTransactionLines = openTransactions => {
  if (!openTransactions || openTransactions.ok !== true) {
    return [
      'Bookings and enquiries already in progress: COULD NOT BE CHECKED. Look the person up in',
      'Sharetribe Console > Transactions.',
    ];
  }
  const items = openTransactions.items || [];
  if (items.length === 0) {
    return ['Bookings and enquiries already in progress: none.'];
  }
  return [
    `Bookings and enquiries already in progress (${items.length}${
      openTransactions.truncated ? ' or more' : ''
    }). These are NOT stopped by the flag:`,
    ...items.map(t => {
      const label = OPEN_STATE_LABELS[t.state] || t.state || '(unknown)';
      const dates = t.firstDay ? `, ${t.firstDay} to ${t.lastDay || t.firstDay}` : '';
      return `  - ${label}${dates}`;
    }),
  ];
};

const getRootUrl = () =>
  (process.env.REACT_APP_MARKETPLACE_ROOT_URL || 'https://roguetalent.co').replace(/\/+$/, '');

// The reviewer's note goes to the safety inbox only (internal), like the SAF-29 report text.
const buildReviewFlagBody = ({
  userId,
  userType,
  category,
  note,
  flaggedBy,
  caseId,
  openTransactions,
}) =>
  [
    'Rogue Talent safeguarding alert - a reviewer has flagged a safety concern.',
    '',
    'What the flag has done: the profile is hidden from search, they cannot be approved while',
    'this is open, and no NEW booking requests or enquiries can be started with them or by them.',
    'The person has NOT been emailed and their status page still says it is under review.',
    '',
    'What the flag has NOT done: bookings and conversations already in progress carry on.',
    'Messages can still be exchanged, and an accepted booking goes ahead unless an operator',
    'cancels it in Console. If the flagged person is a model, they cannot accept a waiting',
    'booking request; it stays open until it expires or an operator declines it in Console.',
    '',
    ...openTransactionLines(openTransactions),
    '',
    `Concern:     ${REVIEW_FLAG_CATEGORY_LABELS[category] || category || '(unknown)'}`,
    `User ID:     ${userId || '(unknown)'}`,
    `User type:   ${userType || '(unknown)'}`,
    `Flagged by:  reviewer ${flaggedBy || '(unknown)'}`,
    `Case ID:     ${caseId || '(unknown)'}`,
    `Time (UTC):  ${new Date().toISOString()}`,
    '',
    "Reviewer's note:",
    note ? `"${note}"` : '(none)',
    '',
    'What to do:',
    `1. Open the review page (staff login needed): ${getRootUrl()}/review/${userId || ''}`,
    '2. Do not contact the person about the flag, and do not ask them to send ID documents by email.',
    '3. The case stays open until Neil or a named safety lead decides the outcome.',
  ].join('\n');

const buildBody = ({ kind, userId, userType, source }) => {
  const what =
    kind === ALERT_HELD
      ? 'An account that was previously blocked as under 18 has now passed an ID check showing an adult. It has been HELD (not verified), because the adult ID may belong to someone else, for example a parent.'
      : kind === ALERT_UNDER_18_UNVERIFIED
      ? 'The date of birth this person typed into Stripe (self-declared, NOT yet verified by Stripe) shows they are UNDER 18. The profile is kept hidden and cannot be booked while it shows under 18. This may be a typing mistake; it is not proof of age.'
      : 'A Stripe-verified ID shows this person is UNDER 18. The account has been blocked automatically: it cannot book or be booked.';
  return [
    'Rogue Talent safeguarding alert - action needed.',
    '',
    what,
    '',
    `User ID:     ${userId || '(unknown)'}`,
    `User type:   ${userType || '(unknown)'}`,
    `Raised by:   ${source}`,
    `Time (UTC):  ${new Date().toISOString()}`,
    '',
    'What to do:',
    '1. Find the user in Sharetribe Console > Users (search by the user ID above).',
    '2. Review the account. Do not ask the person to send ID documents by email.',
    kind === ALERT_HELD
      ? '3. Decide whether to keep the account blocked or delete it, per the safeguarding policy (SAF-38).'
      : '3. Review the account and decide the next step, per the safeguarding policy (SAF-38).',
    '',
    'This alert contains no date of birth or ID details by design.',
  ].join('\n');
};

/**
 * Send a safeguarding alert. Resolves true if Postmark accepted it, false otherwise.
 * @param {Object} args
 * @param {'under-18'|'held'|'review-flag'} args.kind
 * @param {string} args.userId
 * @param {'client'|'model'} args.userType
 * @param {string} [args.source] - e.g. 'Stripe Identity (client ID check)' (age alerts)
 * @param {string} [args.category] - review-flag only: the flag category
 * @param {string} [args.note] - review-flag only: the reviewer's note (safety inbox only)
 * @param {string} [args.flaggedBy] - review-flag only: reviewer user id
 * @param {string} [args.caseId] - review-flag only
 * @param {Object} [args.openTransactions] - review-flag only: listOpenTransactions result
 * @param {boolean} [args.isRetry] - review-flag only: re-sent by the cron (finding 9)
 * @returns {Promise<boolean>}
 */
const sendSafeguardingAlert = ({
  kind = ALERT_UNDER_18,
  userId,
  userType,
  source,
  category,
  note,
  flaggedBy,
  caseId,
  openTransactions,
  isRetry = false,
} = {}) => {
  if (kind === ALERT_REVIEW_FLAG) {
    return sendMail({
      to: SAFETY_ALERT_EMAIL,
      subject: `[Safeguarding] Safety concern flagged at review (${userType || 'user'})${
        isRetry ? ' - delayed alert' : ''
      }`,
      textBody: buildReviewFlagBody({
        userId,
        userType,
        category,
        note,
        flaggedBy,
        caseId,
        openTransactions,
      }),
      tag: 'safeguarding-review-flag',
    })
      .then(result => !!result?.sent)
      .catch(err => {
        log.error(err, 'safeguarding-alert-failed', { userId, kind });
        return false;
      });
  }
  const subject =
    kind === ALERT_HELD
      ? `[Safeguarding] Previously under-18 account held for review (${userType || 'user'})`
      : kind === ALERT_UNDER_18_UNVERIFIED
      ? `[Safeguarding] Possible under-18 ${userType ||
          'user'} (self-declared, unverified) - please review`
      : `[Safeguarding] Under-18 ${userType || 'user'} blocked - action needed`;
  return sendMail({
    to: SAFETY_ALERT_EMAIL,
    subject,
    textBody: buildBody({ kind, userId, userType, source }),
    tag: 'safeguarding-age-check',
  })
    .then(result => !!result?.sent)
    .catch(err => {
      log.error(err, 'safeguarding-alert-failed', { userId, kind });
      return false;
    });
};

module.exports = {
  sendSafeguardingAlert,
  ALERT_UNDER_18,
  ALERT_HELD,
  ALERT_UNDER_18_UNVERIFIED,
  ALERT_REVIEW_FLAG,
  REVIEW_FLAG_CATEGORY_LABELS,
  OPEN_STATE_LABELS,
  buildReviewFlagBody,
};
