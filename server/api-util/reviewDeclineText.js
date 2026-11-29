/**
 * server/api-util/reviewDeclineText.js
 * ---------------------------------------------------------------------------
 * Review tool: what a declined person is told, and proof that it is what the reviewer wrote.
 *
 * THE TEXT: the approved sentence for the decline reason (decision 7, 07/11/2026), then the
 * reviewer's optional note. It is stored in the person's privateData.rejectionReason (where the
 * account status page reads it), which the person can also WRITE through the Marketplace API.
 *
 * THE PROBLEM (Fable review 29/11/2026, finding 10): the decision-email job sends that text from
 * our own address, and the review panel shows it to reviewers as "what they were told". A person
 * could rewrite it before the email goes (e.g. to put a phishing link in an email from us).
 *
 * THE FIX: at decline time the server stores, in operator-only metadata `rejectionReasonMac`, an
 * HMAC of the full text and an HMAC of the approved sentence alone, both bound to the user id
 * and keyed from REVIEW_CASE_KEY (reviewCaseStore.js; separate HKDF info, rotation via
 * REVIEW_CASE_KEY_PREVIOUS). getVerifiedRejectionReason then returns:
 *   - the stored text, when its HMAC matches (unchanged since the decline);
 *   - otherwise the approved sentence alone, found by its HMAC (so a tampered note never leaves
 *     our server, but the person still learns the reason);
 *   - otherwise nothing (e.g. a note typed by hand in Console, which has no HMAC): the email then
 *     uses its general "no specific note" lines.
 * An HMAC reveals nothing about the text to anyone without the server key.
 *
 * ⚠️ TEST MARKETPLACE ONLY (ndstealth1-test).
 */

const crypto = require('crypto');
const { getSealingKey, getOpeningKeys } = require('./reviewCaseStore');
const { REJECTION_REASON_PRIVATE_DATA_KEY } = require('./reviewDecision');

// Decline wording approved by Neil 07/11/2026 (decision 7; "Contact details or social handles"
// removed). The server builds the stored text from the reason CODE, so a browser can never put
// arbitrary words in front of the note. The same sentences are in en.json
// (ReviewDecline.sentence.<kind>.<code>) for the preview; the test checks they match.
const DECLINE_SENTENCES = {
  model: {
    'photo-quality':
      'Some of your photos are too small, dark or blurry for us to review properly. Please add clear, well-lit photos that show your face and your full look.',
    'photos-mismatch':
      "We couldn't confirm that the photos in your portfolio are all of the same person. Please remove any that aren't you, and add a clear, recent photo of your face.",
    'missing-info':
      'Some details on your profile are missing or incomplete. Please fill in the gaps and resubmit.',
    'display-name':
      "Your display name looks like a business name or contact detail. Please use your own name, as you'd like clients to see it.",
    'not-suitable': "Your profile isn't a fit for Rogue Talent at the moment.",
  },
  client: {
    'company-not-found':
      "We couldn't match the company registration number to an active company on Companies House. Please check the number and resubmit.",
    'company-name-mismatch':
      "The company name you entered doesn't match the company registered under that number. Please check both and resubmit.",
    'missing-info':
      'Some of your business details are missing or incomplete. Please fill in the gaps and resubmit.',
    'cannot-confirm-business':
      "We couldn't confirm your business from the website or social link you gave. Please add a link that shows your work and resubmit.",
    'not-suitable': "Your business isn't a fit for Rogue Talent at the moment.",
  },
};

// The reason codes, as plain lists (finding 13): a reason is valid only if it is IN this list, so
// an inherited object key such as "constructor" or "__proto__" can never pass as a reason.
const DECLINE_REASONS = {
  model: Object.keys(DECLINE_SENTENCES.model),
  client: Object.keys(DECLINE_SENTENCES.client),
};

const REJECTION_REASON_MAC_METADATA_KEY = 'rejectionReasonMac';
const MAC_PREFIX = 'rtm1';
const MAC_HKDF_INFO = 'decline-note-v1';

/**
 * Is this a known decline reason for this kind of person?
 * @param {string} kind - 'model' | 'client'
 * @param {string} reason
 * @returns {boolean}
 */
const isDeclineReason = (kind, reason) =>
  typeof reason === 'string' &&
  Array.isArray(DECLINE_REASONS[kind]) &&
  DECLINE_REASONS[kind].includes(reason);

/**
 * The exact text the declined person is told (email + account status page): the approved
 * sentence for the reason, then the reviewer's note.
 *
 * @param {string} kind
 * @param {string} reasonCode
 * @param {string} [note]
 * @returns {string|null} null for an unknown reason
 */
const buildRejectionReasonText = (kind, reasonCode, note) => {
  if (!isDeclineReason(kind, reasonCode)) {
    return null;
  }
  const sentence = DECLINE_SENTENCES[kind][reasonCode];
  return note ? `${sentence} ${note}` : sentence;
};

const macInput = (userId, text) => `rogue-talent-decline:${userId}:${text}`;
const hmac = (key, userId, text) =>
  crypto
    .createHmac('sha256', key)
    .update(macInput(userId, text), 'utf8')
    .digest();

/**
 * Sign a text for one user. Null when no usable key (fail closed: the caller refuses to decline).
 * @param {string} userId
 * @param {string} text
 * @param {Object} [env]
 * @returns {string|null} 'rtm1.<kid>.<mac>'
 */
const signText = (userId, text, env = process.env) => {
  const sealing = getSealingKey(env, MAC_HKDF_INFO);
  if (!sealing || typeof text !== 'string' || typeof userId !== 'string') {
    return null;
  }
  return [MAC_PREFIX, sealing.kid, hmac(sealing.key, userId, text).toString('base64url')].join('.');
};

/**
 * Does this signature match this text for this user? Never throws.
 * @param {string} userId
 * @param {string} text
 * @param {string} signed
 * @param {Object} [env]
 * @returns {boolean}
 */
const verifyText = (userId, text, signed, env = process.env) => {
  if (typeof signed !== 'string' || typeof text !== 'string' || typeof userId !== 'string') {
    return false;
  }
  const parts = signed.split('.');
  if (parts.length !== 3 || parts[0] !== MAC_PREFIX) {
    return false;
  }
  const given = Buffer.from(parts[2], 'base64url');
  return getOpeningKeys(parts[1], env, MAC_HKDF_INFO).some(key => {
    const expected = hmac(key, userId, text);
    return given.length === expected.length && crypto.timingSafeEqual(given, expected);
  });
};

/**
 * The metadata value stored at decline time: HMACs of the full text and of the sentence alone.
 * @param {Object} params - { userId, kind, reasonCode, text, env }
 * @returns {{text: string, sentence: string}|null} null when no usable key
 */
const buildDeclineSeal = ({ userId, kind, reasonCode, text, env = process.env }) => {
  if (!isDeclineReason(kind, reasonCode) || typeof text !== 'string') {
    return null;
  }
  const textMac = signText(userId, text, env);
  const sentenceMac = signText(userId, DECLINE_SENTENCES[kind][reasonCode], env);
  return textMac && sentenceMac ? { text: textMac, sentence: sentenceMac } : null;
};

const ALL_SENTENCES = [
  ...Object.values(DECLINE_SENTENCES.model),
  ...Object.values(DECLINE_SENTENCES.client),
];

/**
 * What the declined person may be told, from a user resource, and how we know.
 *   source 'verified'       the stored text, unchanged since the decline
 *   source 'sentence-only'  the stored text was changed (or removed): the approved sentence only
 *   source 'none'           nothing we can vouch for (no HMAC, e.g. a Console note)
 *
 * @param {Object} user - Integration API user (privateData + metadata needed)
 * @param {Object} [env]
 * @returns {{text: (string|null), source: 'verified'|'sentence-only'|'none'}}
 */
const getVerifiedRejectionReason = (user, env = process.env) => {
  const userId = user?.id?.uuid;
  const profile = user?.attributes?.profile || {};
  const seal = profile.metadata?.[REJECTION_REASON_MAC_METADATA_KEY];
  const raw = profile.privateData?.[REJECTION_REASON_PRIVATE_DATA_KEY];
  const stored = typeof raw === 'string' ? raw.trim() : '';
  if (!userId || !seal || typeof seal !== 'object') {
    return { text: null, source: 'none' };
  }
  if (stored && verifyText(userId, stored, seal.text, env)) {
    return { text: stored, source: 'verified' };
  }
  const sentence = ALL_SENTENCES.find(s => verifyText(userId, s, seal.sentence, env));
  return sentence ? { text: sentence, source: 'sentence-only' } : { text: null, source: 'none' };
};

module.exports = {
  DECLINE_SENTENCES,
  DECLINE_REASONS,
  REJECTION_REASON_MAC_METADATA_KEY,
  isDeclineReason,
  buildRejectionReasonText,
  signText,
  verifyText,
  buildDeclineSeal,
  getVerifiedRejectionReason,
};
