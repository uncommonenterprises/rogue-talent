/**
 * server/api-util/reviewCaseStore.js
 * ---------------------------------------------------------------------------
 * Review tool stage 2: the PRIVATE record of a safety concern raised at review ("Flag a safety
 * concern", decision 1 of 07/11/2026; case record fields from R08).
 *
 * THE PROBLEM: Sharetribe has no operator-only place to keep data on a user.
 *   - profile.metadata    operator-only to WRITE, but readable by anyone through the public
 *                         Marketplace API (including the person themselves).
 *   - privateData         readable AND writable by the person themselves.
 *   - protected/public    readable by the person (and public by everyone).
 * We have no database of our own. So a flag's details (category such as "suspected under 18",
 * the note, who flagged, the state before the flag) cannot be stored in plain form anywhere on
 * the user without the person, or the public, being able to read them.
 *
 * WHAT THIS DOES (interim, until a server-side store exists): the case record is SEALED with
 * AES-256-GCM using a key only this server holds, and the opaque result is kept in metadata under
 * a neutral key (`reviewCase`). Anyone reading metadata sees `reviewHold: true` (the neutral
 * boolean the gates need) and a string of random-looking characters: nothing about what the
 * concern is, who raised it, or when. Metadata is operator-only to write, so the person cannot
 * remove or change it, and GCM detects any tampering (an altered record will not open). The user
 * id is bound into the seal, so a record cannot be copied onto another account.
 *
 * KEY: REVIEW_CASE_KEY (Railway / gitignored .env only; a random string of at least 32
 * characters; see KEY RULES below for the minimum and REVIEW_CASE_KEY_PREVIOUS). Until Neil sets
 * it, the key is derived from SHARETRIBE_INTEGRATION_CLIENT_SECRET, which the tool needs anyway
 * (with a warning in the log), and records say which key sealed them. If that secret is ever rotated, records sealed
 * with the derived key no longer open (the review page then says the details are unavailable
 * and points to the safety@ email, which carries the same details). The hold itself keeps
 * working either way, because it is the plain boolean, not the sealed record.
 *
 * Stage 2b (closing a case, reviewCaseClose.js) opens the record, adds the outcome, re-seals it
 * into the closed-case history (`reviewCaseHistory`) and removes `reviewCase` in the same write. A
 * proper server-side case store can replace this module later without changing its callers.
 *
 * ⚠️ TEST MARKETPLACE ONLY (ndstealth1-test). Never logs a record's content.
 */

const crypto = require('crypto');
const log = require('../log');

const { REVIEW_CASE_METADATA_KEY: CASE_METADATA_KEY } = require('./reviewDecision');
const CASE_FORMAT_PREFIX = 'rtc1';
const KEY_ID_DEDICATED = 'k';
const KEY_ID_DERIVED = 'i';
const HKDF_SALT = 'rogue-talent-review-case';
const HKDF_INFO = 'v1';
const IV_BYTES = 12;

const CASE_STATUS_OPEN = 'open';
const CASE_STATUS_CLOSED = 'closed';

// Stage 2b: closed cases. A closed record cannot stay under `reviewCase` (its presence is a hold,
// finding 15), so on close it is re-sealed and appended here: an array of sealed strings, newest
// last, capped. Append-only from code: entries are never edited, only added.
const CASE_HISTORY_METADATA_KEY = 'reviewCaseHistory';
const CASE_HISTORY_MAX = 10;

const b64url = buf => Buffer.from(buf).toString('base64url');
const fromB64url = str => Buffer.from(str, 'base64url');

// KEY RULES (Fable review 29/11/2026, finding 8):
//   - REVIEW_CASE_KEY must be at least 32 characters. A shorter one is REFUSED (fail closed):
//     nothing new is sealed or signed with it and nothing sealed under kid "k" opens with it, so
//     flags and declines answer 503 not-configured until it is fixed. Never silently weaker.
//   - REVIEW_CASE_KEY_PREVIOUS (same rule) opens records sealed before a rotation. To rotate:
//     move the old value to _PREVIOUS, set a new REVIEW_CASE_KEY. New records use the new key.
//   - Without REVIEW_CASE_KEY the key is still derived from SHARETRIBE_INTEGRATION_CLIENT_SECRET
//     (kept for the test site) with a warning in the log. Set REVIEW_CASE_KEY before real users
//     and before the B12 secret rotation, or every derived record stops opening.
const MIN_KEY_LENGTH = 32;

const KEY_STATUS_DEDICATED = 'dedicated';
const KEY_STATUS_TOO_SHORT = 'too-short';
const KEY_STATUS_DERIVED = 'derived';
const KEY_STATUS_NONE = 'none';

const strongEnough = value => typeof value === 'string' && value.length >= MIN_KEY_LENGTH;

const deriveKey = (ikm, info = HKDF_INFO) =>
  Buffer.from(crypto.hkdfSync('sha256', Buffer.from(ikm, 'utf8'), HKDF_SALT, info, 32));

/**
 * Which key would seal a new record right now.
 * @param {Object} [env]
 * @returns {'dedicated'|'too-short'|'derived'|'none'}
 */
const getCaseKeyStatus = (env = process.env) => {
  const dedicated = env.REVIEW_CASE_KEY;
  if (typeof dedicated === 'string' && dedicated.length > 0) {
    return strongEnough(dedicated) ? KEY_STATUS_DEDICATED : KEY_STATUS_TOO_SHORT;
  }
  return env.SHARETRIBE_INTEGRATION_CLIENT_SECRET ? KEY_STATUS_DERIVED : KEY_STATUS_NONE;
};

// Each warning once per process, so the log is not flooded on every request.
const warned = new Set();
const warnOnce = (code, message) => {
  if (!warned.has(code)) {
    warned.add(code);
    log.warn(message, code);
  }
};

/**
 * The key to seal (or sign) NEW data with. `info` separates uses of the same secret (HKDF), so
 * the case-record key and the decline-note key are different keys.
 * @param {Object} [env]
 * @param {string} [info]
 * @returns {{kid: string, key: Buffer}|null} null = refused or no secret (fail closed)
 */
const getSealingKey = (env = process.env, info = HKDF_INFO) => {
  const status = getCaseKeyStatus(env);
  if (status === KEY_STATUS_DEDICATED) {
    return { kid: KEY_ID_DEDICATED, key: deriveKey(env.REVIEW_CASE_KEY, info) };
  }
  if (status === KEY_STATUS_TOO_SHORT) {
    warnOnce(
      'review-case-key-too-short',
      `REVIEW_CASE_KEY is shorter than ${MIN_KEY_LENGTH} characters, so it is refused: flags and declines are switched off until it is replaced with a long random value.`
    );
    return null;
  }
  if (status === KEY_STATUS_DERIVED) {
    warnOnce(
      'review-case-key-fallback',
      'REVIEW_CASE_KEY is not set, so the review case key is derived from the Integration secret. Fine on test; set REVIEW_CASE_KEY before real users or any Integration secret rotation.'
    );
    return {
      kid: KEY_ID_DERIVED,
      key: deriveKey(env.SHARETRIBE_INTEGRATION_CLIENT_SECRET, info),
    };
  }
  return null;
};

/**
 * Every key that may open data stamped with this key id, newest first.
 * @param {string} kid
 * @param {Object} [env]
 * @param {string} [info]
 * @returns {Array<Buffer>}
 */
const getOpeningKeys = (kid, env = process.env, info = HKDF_INFO) => {
  if (kid === KEY_ID_DEDICATED) {
    return [env.REVIEW_CASE_KEY, env.REVIEW_CASE_KEY_PREVIOUS]
      .filter(strongEnough)
      .map(k => deriveKey(k, info));
  }
  if (kid === KEY_ID_DERIVED && env.SHARETRIBE_INTEGRATION_CLIENT_SECRET) {
    return [deriveKey(env.SHARETRIBE_INTEGRATION_CLIENT_SECRET, info)];
  }
  return [];
};

const aadFor = userId => Buffer.from(`rogue-talent-review-case:${userId}`, 'utf8');

/**
 * Can records be sealed right now?
 * @param {Object} [env]
 * @returns {boolean}
 */
const isCaseStoreConfigured = (env = process.env) => getSealingKey(env) !== null;

/**
 * Seal a case record for one user. Throws when no key is available (callers check
 * isCaseStoreConfigured first).
 *
 * @param {Object} record - plain JSON-able object
 * @param {string} userId - the person the case is about (bound into the seal)
 * @param {Object} [env]
 * @returns {string} opaque string safe to store in public metadata
 */
const sealCase = (record, userId, env = process.env) => {
  const sealing = getSealingKey(env);
  if (!sealing) {
    throw new Error('Review case store has no key');
  }
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv('aes-256-gcm', sealing.key, iv);
  cipher.setAAD(aadFor(userId));
  const ciphertext = Buffer.concat([
    cipher.update(Buffer.from(JSON.stringify(record), 'utf8')),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return [CASE_FORMAT_PREFIX, sealing.kid, b64url(iv), b64url(tag), b64url(ciphertext)].join('.');
};

/**
 * Open a sealed case record. Never throws: anything that is not a valid, untampered record for
 * this user (wrong user, wrong or missing key, altered, not a string) gives null.
 *
 * @param {string} sealed
 * @param {string} userId
 * @param {Object} [env]
 * @returns {Object|null}
 */
const openCase = (sealed, userId, env = process.env) => {
  if (typeof sealed !== 'string' || typeof userId !== 'string') {
    return null;
  }
  const parts = sealed.split('.');
  if (parts.length !== 5 || parts[0] !== CASE_FORMAT_PREFIX) {
    return null;
  }
  const [, kid, ivPart, tagPart, ctPart] = parts;
  const tryKey = key => {
    try {
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, fromB64url(ivPart));
      decipher.setAAD(aadFor(userId));
      decipher.setAuthTag(fromB64url(tagPart));
      const plain = Buffer.concat([decipher.update(fromB64url(ctPart)), decipher.final()]);
      const record = JSON.parse(plain.toString('utf8'));
      return record && typeof record === 'object' ? record : null;
    } catch (e) {
      return null;
    }
  };
  // The current key first, then the previous one (GCM rejects the wrong key, so this is safe).
  return getOpeningKeys(kid, env).reduce((found, key) => found || tryKey(key), null);
};

/**
 * A new open case record (R08 fields; outcome fields are filled in by stage 2b).
 *
 * @param {Object} params
 * @param {string} params.userId
 * @param {string} params.category - one of the flag categories
 * @param {string} params.note
 * @param {string} params.flaggedBy - reviewer user id
 * @param {string} params.flaggedAt - ISO time
 * @param {('approved'|null)} params.decisionBefore - the review decision the flag replaced
 * @param {string} params.userType - 'model' | 'client'
 * @param {Function} [params.newId]
 * @returns {Object}
 */
const buildOpenCaseRecord = ({
  userId,
  category,
  note,
  flaggedBy,
  flaggedAt,
  decisionBefore,
  userType,
  newId = () => crypto.randomUUID(),
}) => ({
  caseId: newId(),
  userId,
  userType,
  status: CASE_STATUS_OPEN,
  category,
  note,
  flaggedBy,
  flaggedAt,
  decisionBefore: decisionBefore || null,
  // When the safety@ alert was accepted for sending (finding 9). Null until then; the
  // 10-minute cron re-sends the alert for open cases where it is still null.
  alertSentAt: null,
  entries: [],
  outcome: null,
  closedBy: null,
  closedAt: null,
});

/**
 * The metadata write that records the safety@ alert as sent: the same record, re-sealed with
 * alertSentAt (finding 9). Only the case key is written.
 *
 * @param {Object} params - { userId, record, sentAt, env }
 * @returns {Object} users.updateProfile params
 */
const buildAlertSentUpdate = ({ userId, record, sentAt, env = process.env }) => ({
  id: userId,
  metadata: { [CASE_METADATA_KEY]: sealCase({ ...record, alertSentAt: sentAt }, userId, env) },
});

/**
 * Re-seal a changed case record under the open-case key (e.g. a reminder stamp). Only the case
 * key is written.
 *
 * @param {Object} params - { userId, record, env }
 * @returns {Object} users.updateProfile params
 */
const buildCaseRecordUpdate = ({ userId, record, env = process.env }) => ({
  id: userId,
  metadata: { [CASE_METADATA_KEY]: sealCase(record, userId, env) },
});

/**
 * The sealed closed-case history with one more sealed record, newest last, capped. Anything in
 * the existing value that is not a string is dropped (it could never be opened anyway).
 *
 * @param {Array} existing
 * @param {string} sealed
 * @returns {Array<string>}
 */
const appendCaseHistory = (existing, sealed) =>
  [...(Array.isArray(existing) ? existing.filter(v => typeof v === 'string') : []), sealed].slice(
    -CASE_HISTORY_MAX
  );

/**
 * The closed cases on a user resource, opened, newest last. Records that cannot be opened are
 * counted, never guessed at.
 *
 * @param {Object} user
 * @param {Object} [env]
 * @returns {{records: Array<Object>, unreadable: number}}
 */
const readCaseHistory = (user, env = process.env) => {
  const raw = user?.attributes?.profile?.metadata?.[CASE_HISTORY_METADATA_KEY];
  const list = Array.isArray(raw) ? raw : [];
  const userId = user?.id?.uuid;
  return list.reduce(
    (acc, sealed) => {
      const record = openCase(sealed, userId, env);
      if (record) {
        acc.records.push(record);
      } else {
        acc.unreadable += 1;
      }
      return acc;
    },
    { records: [], unreadable: 0 }
  );
};

/**
 * The open case on a user resource, opened, or null (no case, closed case, or unreadable).
 * @param {Object} user
 * @param {Object} [env]
 * @returns {{readable: boolean, record: (Object|null)}} readable false = a sealed value exists
 *   but cannot be opened (key changed or tampered)
 */
const readCase = (user, env = process.env) => {
  const sealed = user?.attributes?.profile?.metadata?.[CASE_METADATA_KEY];
  if (typeof sealed !== 'string' || !sealed) {
    return { readable: true, record: null };
  }
  const record = openCase(sealed, user?.id?.uuid, env);
  return record ? { readable: true, record } : { readable: false, record: null };
};

module.exports = {
  CASE_METADATA_KEY,
  CASE_STATUS_OPEN,
  CASE_STATUS_CLOSED,
  CASE_HISTORY_METADATA_KEY,
  CASE_HISTORY_MAX,
  MIN_KEY_LENGTH,
  getCaseKeyStatus,
  getSealingKey,
  getOpeningKeys,
  isCaseStoreConfigured,
  sealCase,
  openCase,
  buildOpenCaseRecord,
  buildAlertSentUpdate,
  buildCaseRecordUpdate,
  appendCaseHistory,
  readCaseHistory,
  readCase,
};
