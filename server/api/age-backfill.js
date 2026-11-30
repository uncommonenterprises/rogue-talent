/**
 * server/api/age-backfill.js
 * ---------------------------------------------------------------------------
 * POST /api/cron/age-backfill (RT-FB-03 Fable finding 8). A PROTECTED, ONE-OFF endpoint: it runs
 * api-util/ageBackfill.js, which re-checks every published model against a fresh read of their
 * own Stripe account, records the derived 18+ flags, and hides anyone who is not a confirmed
 * adult. NOT scheduled: run by hand, dry run first.
 *
 * AUTH: CRON_SECRET (constant-time compare, api-util/cronAuth.js), same as the other cron
 * endpoints. Send it as the `X-Cron-Secret` header (or `Authorization: Bearer …`).
 *   - CRON_SECRET unset              → 200 { ok:true, configured:false, reason:'cron-secret-not-set' }
 *   - CRON_SECRET set, bad/no secret → 401 { error:'unauthorized' }
 *   - authorised                     → 200 with the counts-only summary
 *
 * OPTIONS: `?dryRun=true` reads and counts only; writes nothing (no flags, alerts or closes).
 *
 * TO RUN (CEO / Neil, test env only):
 *   1. POST {ROOT_URL}/api/cron/age-backfill?dryRun=true   header  X-Cron-Secret: <CRON_SECRET>
 *   2. Check the counts, then the same call without dryRun.
 *
 * ⚠️ TEST MARKETPLACE ONLY (ndstealth1-test).
 */

const { runAgeBackfill } = require('../api-util/ageBackfill');
const {
  getCronSecret,
  extractProvidedSecret,
  secretsMatch,
  isDryRun,
} = require('../api-util/cronAuth');
const log = require('../log');

module.exports = (req, res) => {
  const respond = (status, payload) => {
    if (res.headersSent) {
      return;
    }
    res
      .status(status)
      .set('Content-Type', 'application/json')
      .send(JSON.stringify(payload))
      .end();
  };

  const cronSecret = getCronSecret();
  if (!cronSecret) {
    return respond(200, { ok: true, configured: false, reason: 'cron-secret-not-set' });
  }
  const provided = extractProvidedSecret(req);
  if (!provided || !secretsMatch(provided, cronSecret)) {
    return respond(401, { error: 'unauthorized' });
  }

  return runAgeBackfill({ dryRun: isDryRun(req) })
    .then(summary => respond(200, { ok: true, ...summary }))
    .catch(err => {
      // The backfill never rejects, but guarantee a clean response.
      log.error(err, 'rtfb03-age-backfill-endpoint-failed');
      return respond(200, { ok: true, configured: false, reason: 'error' });
    });
};
