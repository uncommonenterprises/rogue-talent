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
// Review tool stage 2: a reviewer pressed "Flag a safety concern" (decision 1, 07/11/2026).
const ALERT_REVIEW_FLAG = 'review-flag';

const REVIEW_FLAG_CATEGORY_LABELS = {
  'under-18': 'Suspected under 18',
  'stolen-photos': 'Photos may not be theirs',
  coercion: 'Signs of coercion or pressure',
  other: 'Other',
};

const getRootUrl = () =>
  (process.env.REACT_APP_MARKETPLACE_ROOT_URL || 'https://roguetalent.co').replace(/\/+$/, '');

// The reviewer's note goes to the safety inbox only (internal), like the SAF-29 report text.
const buildReviewFlagBody = ({ userId, userType, category, note, flaggedBy, caseId }) =>
  [
    'Rogue Talent safeguarding alert - a reviewer has flagged a safety concern.',
    '',
    'The profile is hidden and cannot be approved or booked. The person has NOT been emailed and',
    'their status page still says their profile is under review.',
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
      : '3. Delete the account and its data promptly, per the safeguarding policy (SAF-38).',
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
} = {}) => {
  if (kind === ALERT_REVIEW_FLAG) {
    return sendMail({
      to: SAFETY_ALERT_EMAIL,
      subject: `[Safeguarding] Safety concern flagged at review (${userType || 'user'})`,
      textBody: buildReviewFlagBody({ userId, userType, category, note, flaggedBy, caseId }),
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
  ALERT_REVIEW_FLAG,
  REVIEW_FLAG_CATEGORY_LABELS,
};
