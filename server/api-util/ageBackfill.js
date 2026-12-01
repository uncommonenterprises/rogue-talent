/**
 * server/api-util/ageBackfill.js
 * ---------------------------------------------------------------------------
 * RT-FB-03 Fable finding 8: ONE-OFF backfill of the model 18+ check for profiles that were
 * published before the check existed. Run by hand through POST /api/cron/age-backfill (CRON_SECRET),
 * which is a dry run unless called with ?confirm=true. Not scheduled.
 *
 * WHY IT ALSO SCANS CLOSED PROFILES (RT-FB-03 recheck, N1): the 10-minute invariant sweep closes
 * every published model not yet confirmed 18+ (reviewInvariants.js). After this branch is
 * merged the sweep will almost certainly run before anyone runs this backfill, so by then the
 * profiles it was written for are CLOSED, not published. The sweep marks each listing it closes
 * for the 18+ reason with operator-only listing metadata `ageCheckClosedAt`
 * (modelVisibility.LISTING_AGE_CLOSED_AT_METADATA_KEY), which the model cannot write or clear.
 *
 * For every PUBLISHED or CLOSED model profile, one author at a time, inside the per-user lock:
 *   1. re-read the author with their OWN Stripe relationship (getOwnStripeAccountId; the listing
 *      stamp is never used, Fable finding 1);
 *   2. read that account FRESH from Stripe (readFreshStripeFlags; the DOB is reduced to a status
 *      word inside stripeConnectStatus.js and never leaves it);
 *   3. record the derived outcome (recordModelAgeOutcome: age_verified_18plus, or the under-18
 *      flags + safety@ alert; booleans and timestamps only, never the DOB);
 *   4. NOT a confirmed adult (no own Stripe account, Stripe unreadable, DOB unavailable, KYC
 *      unverified, under 18 verified or self-declared, or already flagged under 18): close a
 *      published profile and mark it `ageCheckClosedAt`. Fails closed.
 *   5. A CONFIRMED ADULT (from their own Stripe account):
 *        - a published profile is left as it is;
 *        - a closed profile carrying the `ageCheckClosedAt` marker is RE-OPENED only if the normal
 *          assessment (modelVisibility.assessModelForReconcile: Gate A approved and not held,
 *          Stripe complete, adult, not flagged, 18+ flag recorded) says Verified. The listing is
 *          re-read in the lock first and must still be closed and still marked;
 *        - a closed profile WITHOUT the marker is never re-opened: it was closed by the model, a
 *          reviewer, a Stripe lapse, or before the marker existed, and this job cannot tell which.
 *          It is only counted (`closedNotByAgeCheck`) so the operator can look.
 *
 * Serial (one Stripe call at a time), idempotent (re-running only repeats no-op checks), never
 * rejects, logs COUNTS ONLY (no ids, no names). Dry run: reads only; counts what it would do and
 * writes nothing (no flags, no alerts, no closes, no re-opens).
 *
 * ⚠️ TEST MARKETPLACE ONLY (ndstealth1-test) until Neil decides otherwise.
 */

const { getIntegrationSdk, scanPages } = require('./reviewQueue');
const {
  getOwnStripeAccountId,
  readFreshStripeFlags,
  recordModelAgeOutcome,
  reconcileModelListingVisibility,
  assessModelForReconcile,
  assessModelVerified,
  hasFailedAgeCheck,
  isListingAgeClosed,
  setListingAgeClosedMarker,
  MODEL_LISTING_TYPE,
} = require('./modelVisibility');
const { getReviewDecision } = require('./reviewDecision');
const {
  AGE_STATUS_ADULT,
  AGE_STATUS_UNDER_18,
  AGE_STATUS_UNDER_18_UNVERIFIED,
  AGE_STATUS_KYC_UNVERIFIED,
  AGE_STATUS_DOB_UNAVAILABLE,
} = require('./ageCheck');
const { withUserLock } = require('./userLock');
const log = require('../log');

const LISTING_STATE_PUBLISHED = 'published';
const LISTING_STATE_CLOSED = 'closed';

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
 * @param {Function} [params.assess] - assessModelForReconcile (tests)
 * @param {Function} [params.lock] - withUserLock (tests)
 * @param {Function} [params.now] - () => Date
 * @returns {Promise<Object>}
 */
const runAgeBackfill = ({
  dryRun: dryRunParam = true,
  integrationSdk = getIntegrationSdk(),
  readFlags,
  recordAge = recordModelAgeOutcome,
  reconcile = reconcileModelListingVisibility,
  assess = assessModelForReconcile,
  lock = withUserLock,
  now = () => new Date(),
} = {}) => {
  // Anything other than an explicit false is a dry run.
  const dryRun = dryRunParam !== false;
  const summary = {
    configured: !!integrationSdk,
    dryRun,
    publishedListings: 0,
    closedListings: 0,
    ageClosedListings: 0,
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
    ageClosedMarked: 0,
    reopened: 0,
    wouldReopen: 0,
    reopenFailed: 0,
    reopenNotEligible: 0,
    closedNotByAgeCheck: 0,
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

  // Hide a not-confirmed-adult's PUBLISHED profile (a closed one is already hidden). `mark`: the
  // close is for the 18+ reason, so stamp the listing (lets a later run re-open it once the
  // model is confirmed 18+ and otherwise eligible).
  const close = (userId, authorListings, { mark = true } = {}) => {
    if (!authorListings.some(l => l.state === LISTING_STATE_PUBLISHED)) {
      return Promise.resolve();
    }
    if (dryRun) {
      summary.wouldClose += 1;
      return Promise.resolve();
    }
    return reconcile({ userId, verified: false, reason: 'age-backfill' }).then(r => {
      if (r?.reconciled && r.action === 'close') {
        summary.closed += 1;
        if (mark && r.listingId) {
          return setListingAgeClosedMarker(integrationSdk, r.listingId, now().toISOString(), {
            reason: 'age-backfill',
          }).then(ok => {
            if (ok) {
              summary.ageClosedMarked += 1;
            }
          });
        }
      } else if (r?.why === 'error' || r?.why === 'not-configured') {
        summary.closeFailed += 1;
      }
      return null;
    });
  };

  const recordOutcome = (userId, user, ageStatus) =>
    dryRun
      ? Promise.resolve()
      : Promise.resolve()
          .then(() => recordAge({ userId, user, ageStatus, integrationSdk }))
          .then(r => {
            if (r?.written) {
              summary.recorded += 1;
            }
          });

  // Re-open one marked listing: re-read it in the lock; it must still be closed and still carry
  // the marker (the model or a reviewer may have acted since the scan). Then clear the marker.
  const reopenOne = listingId =>
    integrationSdk.listings
      .show({ id: listingId })
      .then(res => {
        const listing = res?.data?.data;
        if (listing?.attributes?.state !== LISTING_STATE_CLOSED || !isListingAgeClosed(listing)) {
          summary.reopenNotEligible += 1;
          return null;
        }
        return integrationSdk.listings.open({ id: listingId }).then(() => {
          summary.reopened += 1;
          return setListingAgeClosedMarker(integrationSdk, listingId, null, {
            reason: 'age-backfill',
          });
        });
      })
      .catch(err => {
        summary.reopenFailed += 1;
        log.error(err, 'rtfb03-age-backfill-reopen-failed');
      });

  // A confirmed adult (fresh read of their OWN account). Published: leave it. Closed by the age
  // check: re-open only if the normal assessment says Verified. Closed otherwise: count only.
  const handleAdult = ({ userId, user, flags, stripeAccountId, authorListings }) => {
    const ageClosed = authorListings.filter(l => l.state === LISTING_STATE_CLOSED && l.ageClosed);
    summary.closedNotByAgeCheck += authorListings.filter(
      l => l.state === LISTING_STATE_CLOSED && !l.ageClosed
    ).length;

    if (ageClosed.length === 0) {
      return recordOutcome(userId, user, AGE_STATUS_ADULT);
    }
    if (dryRun) {
      // The same rule as assessModelForReconcile, without its write. (A real run can still
      // decline if the 18+ flag cannot be recorded, N2.)
      const { verified } = assessModelVerified({
        userState: user?.attributes?.state,
        reviewDecision: getReviewDecision(user),
        ageCheckFailed: hasFailedAgeCheck(user),
        stripeAccountData: flags,
        ageStatus: AGE_STATUS_ADULT,
      });
      summary[verified ? 'wouldReopen' : 'reopenNotEligible'] += ageClosed.length;
      return Promise.resolve();
    }
    // The normal assessment: records the 18+ flag (and refuses if that write fails, N2), then
    // decides Verified (Gate A approved and not held, Stripe complete, adult, not flagged). The
    // Stripe flags just read are handed over, so Stripe is not called twice.
    return assess({
      userId,
      user,
      stripeAccountData: flags,
      stripeAccountId,
      reason: 'age-backfill',
      deps: { readFlags: () => Promise.resolve(flags), integrationSdk },
    }).then(assessment => {
      // The assessment only records the flag when Stripe is complete; still record the adult
      // outcome otherwise (as before), so providerVerifiedGate sees it.
      const recordMaybe = assessment?.fresh
        ? Promise.resolve()
        : recordOutcome(userId, user, AGE_STATUS_ADULT);
      return recordMaybe.then(() => {
        if (!assessment?.verified) {
          summary.reopenNotEligible += ageClosed.length;
          return null;
        }
        return ageClosed.reduce((chain, l) => chain.then(() => reopenOne(l.id)), Promise.resolve());
      });
    });
  };

  const checkOne = (userId, authorListings) =>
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
            return close(userId, authorListings, { mark: false });
          }
          if (hasFailedAgeCheck(user)) {
            summary.alreadyFlagged += 1;
            return close(userId, authorListings);
          }
          const stripeAccountId = getOwnStripeAccountId(user, body.included);
          if (!stripeAccountId) {
            summary.noOwnStripeAccount += 1;
            return close(userId, authorListings);
          }
          return readFreshStripeFlags({
            stripeAccountId,
            ...(readFlags ? { readFlags } : {}),
          }).then(flags => {
            if (!flags) {
              summary.stripeUnreadable += 1;
              return close(userId, authorListings);
            }
            const { ageStatus } = flags;
            const counter = OUTCOME_COUNTERS[ageStatus];
            if (counter) {
              summary[counter] += 1;
            }
            if (ageStatus === AGE_STATUS_ADULT) {
              return handleAdult({ userId, user, flags, stripeAccountId, authorListings });
            }
            return recordOutcome(userId, user, ageStatus).then(() => close(userId, authorListings));
          });
        })
    ).catch(err => {
      summary.errors += 1;
      log.error(err, 'rtfb03-age-backfill-model-failed');
    });

  return scanPages(params => integrationSdk.listings.query(params), {
    pub_listingType: MODEL_LISTING_TYPE,
    states: `${LISTING_STATE_PUBLISHED},${LISTING_STATE_CLOSED}`,
    include: ['author'],
  })
    .then(scan => {
      const byAuthor = new Map();
      (scan.data || []).forEach(listing => {
        const state = listing?.attributes?.state;
        if (state === LISTING_STATE_PUBLISHED) {
          summary.publishedListings += 1;
        } else if (state === LISTING_STATE_CLOSED) {
          summary.closedListings += 1;
        } else {
          return;
        }
        const ageClosed = state === LISTING_STATE_CLOSED && isListingAgeClosed(listing);
        if (ageClosed) {
          summary.ageClosedListings += 1;
        }
        const authorId = listing?.relationships?.author?.data?.id?.uuid;
        const id = listing?.id?.uuid;
        if (!authorId || !id) {
          return;
        }
        if (!byAuthor.has(authorId)) {
          byAuthor.set(authorId, []);
        }
        byAuthor.get(authorId).push({ id, state, ageClosed });
      });
      return [...byAuthor.entries()].reduce(
        (chain, [userId, authorListings]) => chain.then(() => checkOne(userId, authorListings)),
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
