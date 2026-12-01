/**
 * server/api-util/cronAuth.js
 * ---------------------------------------------------------------------------
 * Shared CRON_SECRET check for the protected cron endpoints (verify-nudge, review-decision
 * emails). Moved here unchanged from server/api/verify-nudge.js so every cron endpoint uses
 * the same constant-time comparison.
 *
 * The secret may be supplied as the `X-Cron-Secret` header or an `Authorization: Bearer …`
 * header. HEADERS ONLY (RT-FB-03 recheck): the `?secret=` query form was removed because a
 * secret in a URL ends up in access logs, proxy logs and browser history. Every documented caller
 * (cron-job.org jobs, the GitHub workflow) sends the X-Cron-Secret header. CRON_SECRET lives in
 * Railway / .env only.
 */

const crypto = require('crypto');

const getCronSecret = () => process.env.CRON_SECRET;

// Extract the caller-supplied secret from the accepted headers (never the query string).
const extractProvidedSecret = req => {
  const header = req.get ? req.get('X-Cron-Secret') : req.headers?.['x-cron-secret'];
  if (header) {
    return header;
  }
  const auth = req.get ? req.get('Authorization') : req.headers?.authorization;
  if (auth && /^Bearer\s+/i.test(auth)) {
    return auth.replace(/^Bearer\s+/i, '').trim();
  }
  return null;
};

// Constant-time comparison that is also safe when the two strings differ in length
// (timingSafeEqual throws on unequal-length buffers). Returns false on any mismatch.
const secretsMatch = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string') {
    return false;
  }
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
};

/**
 * Is `?dryRun=true` (or `=1`) set?
 * @param {Object} req
 * @returns {boolean}
 */
const isDryRun = req => req.query?.dryRun === 'true' || req.query?.dryRun === '1';

/**
 * RT-FB-03 recheck: for endpoints that write by default only on explicit confirmation. Is
 * `?confirm=true` set? Anything else (missing, 'false', '1', 'yes', an array) is not confirmed.
 * @param {Object} req
 * @returns {boolean}
 */
const isConfirmed = req => req.query?.confirm === 'true';

module.exports = {
  getCronSecret,
  extractProvidedSecret,
  secretsMatch,
  isDryRun,
  isConfirmed,
};
