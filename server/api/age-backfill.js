/**
 * server/api/age-backfill.js
 * ---------------------------------------------------------------------------
 * POST /api/cron/age-backfill (RT-FB-03 Fable finding 8). A PROTECTED, ONE-OFF endpoint: it runs
 * api-util/ageBackfill.js, which re-checks every published AND closed model against a fresh read
 * of their own Stripe account, records the derived 18+ flags, hides anyone who is not a confirmed
 * adult, and re-opens a profile only if the 18+ check itself closed it (operator-only listing
 * marker) and the model is now a confirmed adult who is otherwise eligible. NOT scheduled: run by
 * hand, dry run first.
 *
 * AUTH: CRON_SECRET (constant-time compare, api-util/cronAuth.js), same as the other cron
 * endpoints. Send it as the `X-Cron-Secret` header (or `Authorization: Bearer …`); headers only,
 * never a `?secret=` query param.
 *   - CRON_SECRET unset              → 200 { ok:true, configured:false, reason:'cron-secret-not-set' }
 *   - CRON_SECRET set, bad/no secret → 401 { error:'unauthorized' }
 *   - authorised                     → 200 with the counts-only summary
 *
 * DRY RUN BY DEFAULT (RT-FB-03 recheck): it writes ONLY with an explicit `?confirm=true`. Any other
 * call (no query, `confirm=false`, `confirm=1`, `dryRun=…`) is a dry run: it reads and counts
 * only, and writes nothing (no flags, alerts, closes or re-opens). The summary says which ran
 * (`dryRun: true|false`).
 *
 * TO RUN (CEO / Neil, test env only):
 *   1. POST {ROOT_URL}/api/cron/age-backfill                header  X-Cron-Secret: <CRON_SECRET>
 *      (a dry run: check the counts)
 *   2. POST {ROOT_URL}/api/cron/age-backfill?confirm=true   same header (writes)
 *
 * ⚠️ TEST MARKETPLACE ONLY (ndstealth1-test).
 */

const { runAgeBackfill } = require('../api-util/ageBackfill');
const {
  getCronSecret,
  extractProvidedSecret,
  secretsMatch,
  isConfirmed,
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

  // Writes only on an explicit ?confirm=true; everything else is a dry run.
  return runAgeBackfill({ dryRun: !isConfirmed(req) })
    .then(summary => respond(200, { ok: true, ...summary }))
    .catch(err => {
      // The backfill never rejects, but guarantee a clean response.
      log.error(err, 'rtfb03-age-backfill-endpoint-failed');
      return respond(200, { ok: true, configured: false, reason: 'error' });
    });
};
