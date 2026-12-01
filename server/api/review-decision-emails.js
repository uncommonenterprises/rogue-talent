/**
 * server/api/review-decision-emails.js
 * ---------------------------------------------------------------------------
 * POST /api/cron/review-decision-emails (account-status amendment 30/09/2026).
 *
 * A PROTECTED cron endpoint. A scheduled job pings it (recommended every 10 minutes); it runs
 * the sweep in server/api-util/decisionEmails.js, which emails each user whose operator review
 * decision ('approved' / 'declined') has not been emailed yet, then stamps
 * metadata.reviewDecisionEmailed so it is never sent twice.
 *
 * AUTH: CRON_SECRET (constant-time compare, api-util/cronAuth.js), same as verify-nudge. Send
 * it as the `X-Cron-Secret` header (or `Authorization: Bearer …`). Headers only; no `?secret=`.
 *
 * FAIL-SAFE / DORMANT UNTIL PROVISIONED (never crashes):
 *   - CRON_SECRET unset            → 200 { ok:true, configured:false, reason:'cron-secret-not-set' }
 *   - CRON_SECRET set, bad/no secret → 401 { error:'unauthorized' }
 *   - flag off / Integration or Postmark missing → 200 with a { configured:false } summary
 *   - authorised + configured      → 200 with the sweep summary
 *
 * OPTIONS: `?dryRun=true` counts the emails that are owed but sends and stamps nothing.
 *
 * REVIEW TOOL STAGE 2: after the email sweep (and only when it is not a dry run), the same call
 * stamps `metadata.reviewQueuedAt` on newly waiting people (api-util/reviewQueue.js
 * runQueueStampSweep), reported as `queueStamps`. It runs separately and cannot change what the
 * email sweep does or reports.
 *
 * Then (also never on a dry run, also separately) the review invariant sweep
 * (api-util/reviewInvariants.js, Fable finding 2): it hides any published model profile whose
 * author fails Gate A and removes booking rights from any client without an approved decision.
 * Reported as `invariants` (counts only).
 *
 * TO ACTIVATE (Neil): every 10 minutes,
 *   POST {ROOT_URL}/api/cron/review-decision-emails   header  X-Cron-Secret: <CRON_SECRET>
 *
 * ⚠️ TEST MARKETPLACE ONLY (ndstealth1-test).
 */

const { runDecisionEmailSweep } = require('../api-util/decisionEmails');
const { runQueueStampSweep } = require('../api-util/reviewQueue');
const { runInvariantSweep } = require('../api-util/reviewInvariants');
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

  const dryRun = isDryRun(req);
  const skipped = () => Promise.resolve({ skipped: 'dry-run' });
  return runDecisionEmailSweep({ dryRun })
    .then(summary =>
      (dryRun ? skipped() : runQueueStampSweep())
        .catch(() => ({ reason: 'error' }))
        .then(queueStamps =>
          (dryRun ? skipped() : runInvariantSweep())
            .catch(() => ({ reason: 'error' }))
            .then(invariants => respond(200, { ok: true, ...summary, queueStamps, invariants }))
        )
    )
    .catch(err => {
      // The sweep never rejects, but guarantee a clean response.
      log.error(err, 'decision-email-endpoint-failed');
      return respond(200, { ok: true, configured: false, reason: 'error' });
    });
};
