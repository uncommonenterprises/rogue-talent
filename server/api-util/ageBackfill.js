/**
 * server/api-util/ageBackfill.js
 * ---------------------------------------------------------------------------
 * RT-FB-03 Fable finding 8: ONE-OFF backfill of the model 18+ check for profiles that were
 * published before the check existed. Run by hand through POST /api/cron/age-backfill (CRON_SECRET),
 * which is a dry run unless called with ?confirm=true. Not scheduled.
 *
 * For every PUBLISHED model profile, one author at a time, inside the per-user lock:
 *   1. re-read the author with their OWN Stripe relationship (getOwnStripeAccountId; the listing
 *      stamp is never used, Fable finding 1);
 *   2. read that account FRESH from Stripe (readFreshStripeFlags; the DOB is reduced to a status
 *      word inside stripeConnectStatus.js and never leaves it);
 *   3. record the derived outcome (recordModelAgeOutcome: age_verified_18plus, or the under-18
 *      flags + safety@ alert; booleans and timestamps only, never the DOB);
 *   4. close the profile of anyone who is not a confirmed adult: no own Stripe account, Stripe
 *      unreadable, DOB unavailable, KYC unverified, under 18 (verified or self-declared), or
 *      already flagged under 18. Fails closed.
 * An adult's profile is left as it is (this job never publishes anything).
 *
 * Serial (one Stripe call at a time), idempotent (re-running only repeats no-op checks), never
 * rejects, logs COUNTS ONLY (no ids, no names). Dry run: reads only; counts what it would do and
 * writes nothing (no flags, no alerts, no closes).
 *
 * ⚠️ TEST MARKETPLACE ONLY (ndstealth1-test) until Neil decides otherwise.
 */

const { getIntegrationSdk, scanPages } = require('./reviewQueue');
const {
  getOwnStripeAccountId,
  readFreshStripeFlags,
  recordModelAgeOutcome,
  reconcileModelListingVisibility,
  hasFailedAgeCheck,
  MODEL_LISTING_TYPE,
} = require('./modelVisibility');
const {
  AGE_STATUS_ADULT,
  AGE_STATUS_UNDER_18,
  AGE_STATUS_UNDER_18_UNVERIFIED,
  AGE_STATUS_KYC_UNVERIFIED,
  AGE_STATUS_DOB_UNAVAILABLE,
} = require('./ageCheck');
const { withUserLock } = require('./userLock');
const log = require('../log');

const OUTCOME_COUNTERS = {
  [AGE_STATUS_ADULT]: 'adult',
  [AGE_STATUS_UNDER_18]: 'under18',
  [AGE_STATUS_UNDER_18_UNVERIFIED]: 'under18Unverified',
  [AGE_STATUS_KYC_UNVERIFIED]: 'kycUnverified',
  [AGE_STATUS_DOB_UNAVAILABLE]: 'dobUnavailable',
};

let backfillInProgress = false;

/**
 * Run the backfill. Never rejects; resolves a counts-only summary.
 *
 * @param {Object} [params]
 * @param {boolean} [params.dryRun] - read and count only; write nothing. DEFAULTS TO TRUE
 *   (RT-FB-03 recheck): only an explicit `dryRun: false` writes.
 * @param {Object} [params.integrationSdk]
 * @param {Function} [params.readFlags] - stripeConnectStatus.getStripeAccountFlags (tests)
 * @param {Function} [params.recordAge] - recordModelAgeOutcome (tests)
 * @param {Function} [params.reconcile] - reconcileModelListingVisibility (tests)
 * @param {Function} [params.lock] - withUserLock (tests)
 * @returns {Promise<Object>}
 */
const runAgeBackfill = ({
  dryRun: dryRunParam = true,
  integrationSdk = getIntegrationSdk(),
  readFlags,
  recordAge = recordModelAgeOutcome,
  reconcile = reconcileModelListingVisibility,
  lock = withUserLock,
} = {}) => {
  // Anything other than an explicit false is a dry run.
  const dryRun = dryRunParam !== false;
  const summary = {
    configured: !!integrationSdk,
    dryRun,
    publishedListings: 0,
    modelsChecked: 0,
    adult: 0,
    under18: 0,
    under18Unverified: 0,
    kycUnverified: 0,
    dobUnavailable: 0,
    stripeUnreadable: 0,
    noOwnStripeAccount: 0,
    alreadyFlagged: 0,
    authorMissing: 0,
    recorded: 0,
    closed: 0,
    wouldClose: 0,
    closeFailed: 0,
    errors: 0,
  };
  if (!integrationSdk) {
    summary.reason = 'not-configured';
    return Promise.resolve(summary);
  }
  if (backfillInProgress) {
    summary.reason = 'already-running';
    return Promise.resolve(summary);
  }
  backfillInProgress = true;

  const close = userId => {
    if (dryRun) {
      summary.wouldClose += 1;
      return Promise.resolve();
    }
    return reconcile({ userId, verified: false, reason: 'age-backfill' }).then(r => {
      if (r?.reconciled && r.action === 'close') {
        summary.closed += 1;
      } else if (r?.why === 'error' || r?.why === 'not-configured') {
        summary.closeFailed += 1;
      }
    });
  };

  const checkOne = userId =>
    lock(userId, () =>
      integrationSdk.users
        .show({ id: userId, include: ['stripeAccount'] })
        .then(
          res => res?.data || null,
          e => {
            if ((e?.status || e?.statusCode) === 404) {
              return null;
            }
            throw e;
          }
        )
        .then(body => {
          const user = body?.data;
          summary.modelsChecked += 1;
          if (!user) {
            summary.authorMissing += 1;
            return close(userId);
          }
          if (hasFailedAgeCheck(user)) {
            summary.alreadyFlagged += 1;
            return close(userId);
          }
          const stripeAccountId = getOwnStripeAccountId(user, body.included);
          if (!stripeAccountId) {
            summary.noOwnStripeAccount += 1;
            return close(userId);
          }
          return readFreshStripeFlags({
            stripeAccountId,
            ...(readFlags ? { readFlags } : {}),
          }).then(flags => {
            if (!flags) {
              summary.stripeUnreadable += 1;
              return close(userId);
            }
            const { ageStatus } = flags;
            const counter = OUTCOME_COUNTERS[ageStatus];
            if (counter) {
              summary[counter] += 1;
            }
            const record = dryRun
              ? Promise.resolve()
              : Promise.resolve()
                  .then(() => recordAge({ userId, user, ageStatus, integrationSdk }))
                  .then(r => {
                    if (r?.written) {
                      summary.recorded += 1;
                    }
                  });
            return record.then(() => (ageStatus === AGE_STATUS_ADULT ? null : close(userId)));
          });
        })
    ).catch(err => {
      summary.errors += 1;
      log.error(err, 'rtfb03-age-backfill-model-failed');
    });

  return scanPages(params => integrationSdk.listings.query(params), {
    pub_listingType: MODEL_LISTING_TYPE,
    states: 'published',
    include: ['author'],
  })
    .then(scan => {
      const authorIds = [];
      (scan.data || []).forEach(listing => {
        summary.publishedListings += 1;
        const authorId = listing?.relationships?.author?.data?.id?.uuid;
        if (authorId && !authorIds.includes(authorId)) {
          authorIds.push(authorId);
        }
      });
      return authorIds.reduce(
        (chain, userId) => chain.then(() => checkOne(userId)),
        Promise.resolve()
      );
    })
    .catch(err => {
      summary.scanFailed = true;
      log.error(err, 'rtfb03-age-backfill-scan-failed');
    })
    .then(() => {
      log.info('RT-FB-03 age backfill finished', 'rtfb03-age-backfill', summary);
      return summary;
    })
    .finally(() => {
      backfillInProgress = false;
    });
};

module.exports = { runAgeBackfill };
