/**
 * server/api-util/reviewInvariants.js
 * ---------------------------------------------------------------------------
 * The review invariant sweep (Fable review 29/11/2026, finding 2): background enforcement of the
 * two rules a failed or raced review step could leave broken. Runs from the existing 10-minute
 * cron (server/api/review-decision-emails.js), after the email and stamp sweeps, separately, and
 * never on a dry run.
 *
 *   1. No published model profile whose author fails Gate A (active AND reviewDecision
 *      'approved'; a hold or a reviewCase means no decision). Such a profile is CLOSED (hidden)
 *      through the normal reconcile.
 *   2. No client holding initiateTransactions without an approved decision. Their right is set
 *      to DENY. (Enquiries are not privileged, so this permission is the only thing that stops
 *      an unapproved client starting one.)
 *
 * Each candidate is RE-READ inside the same per-user lock the review actions use (userLock.js),
 * immediately before anything is changed, so the sweep never undoes an approval that landed
 * after its scan. Sequential, one Integration call at a time; never rejects; one failure never
 * stops the sweep. Logs counts only (no names or ids).
 *
 * ⚠️ TEST MARKETPLACE ONLY (ndstealth1-test).
 */

const {
  isAccountStatusFlowEnabled,
  getReviewDecision,
  isUserGateAPassed,
  REVIEW_DECISION_APPROVED,
} = require('./reviewDecision');
const { getIntegrationSdk, scanPages, indexIncluded } = require('./reviewQueue');
const { reconcileModelListingVisibility } = require('./modelVisibility');
const { withUserLock } = require('./userLock');
const log = require('../log');

const MODEL_LISTING_TYPE = 'model-profile';
const CLIENT_USER_TYPE = 'client';
const PERMISSION_ALLOW = 'permission/allow';
const PERMISSION_DENY = 'permission/deny';

const getId = resource => resource?.id?.uuid || null;
const rightsOf = user => user?.attributes?.permissions?.initiateTransactions || null;

/**
 * Does this client hold booking rights without an approved decision? Pure.
 * @param {Object} user - Integration API user
 * @returns {boolean}
 */
const clientHasRightsWithoutApproval = user =>
  user?.attributes?.profile?.publicData?.userType === CLIENT_USER_TYPE &&
  rightsOf(user) === PERMISSION_ALLOW &&
  getReviewDecision(user) !== REVIEW_DECISION_APPROVED;

/**
 * Should a published model profile by this author be hidden? Pure. (The sweep only runs with
 * the account-status flow on, so Gate A is the full rule: active AND approved, no hold.)
 * @param {Object} author - Integration API user (null when the author could not be read)
 * @returns {boolean}
 */
const authorFailsGateA = author => !isUserGateAPassed(author, { flowEnabled: true });

const showUser = (integrationSdk, userId) =>
  integrationSdk.users
    .show({ id: userId })
    .then(res => res?.data?.data || null)
    .catch(e => {
      if ((e?.status || e?.statusCode) === 404) {
        return null;
      }
      throw e;
    });

let sweepInProgress = false;

/**
 * Run the invariant sweep. Never rejects; resolves a counts-only summary.
 *
 * @param {Object} [params]
 * @param {Object} [params.integrationSdk]
 * @param {boolean} [params.flowEnabled]
 * @param {Function} [params.reconcile] - reconcileModelListingVisibility (tests)
 * @param {Function} [params.lock] - withUserLock (tests)
 * @returns {Promise<Object>}
 */
const runInvariantSweep = ({
  integrationSdk = getIntegrationSdk(),
  flowEnabled = isAccountStatusFlowEnabled(),
  reconcile = reconcileModelListingVisibility,
  lock = withUserLock,
} = {}) => {
  const summary = {
    configured: false,
    publishedChecked: 0,
    listingsClosed: 0,
    listingsCloseFailed: 0,
    clientsChecked: 0,
    rightsDenied: 0,
    rightsDenyFailed: 0,
  };
  if (!flowEnabled || !integrationSdk) {
    summary.reason = !flowEnabled ? 'account-status-flow-disabled' : 'not-configured';
    return Promise.resolve(summary);
  }
  summary.configured = true;
  if (sweepInProgress) {
    summary.reason = 'already-running';
    return Promise.resolve(summary);
  }
  sweepInProgress = true;

  // 1. Published model profiles whose author fails Gate A.
  const closeUnapprovedListings = () =>
    scanPages(params => integrationSdk.listings.query(params), {
      pub_listingType: MODEL_LISTING_TYPE,
      states: 'published',
      include: ['author'],
    }).then(scan => {
      const included = indexIncluded(scan.included);
      const authorIds = [];
      (scan.data || []).forEach(listing => {
        summary.publishedChecked += 1;
        const authorId = listing?.relationships?.author?.data?.id?.uuid;
        const author = authorId ? included.get(`user/${authorId}`) : null;
        if (authorId && authorFailsGateA(author) && !authorIds.includes(authorId)) {
          authorIds.push(authorId);
        }
      });
      return authorIds.reduce(
        (chain, userId) =>
          chain.then(() =>
            lock(userId, () =>
              showUser(integrationSdk, userId).then(fresh => {
                if (fresh && !authorFailsGateA(fresh)) {
                  return null; // approved since the scan: leave it
                }
                return reconcile({ userId, verified: false, reason: 'invariant-sweep' }).then(r => {
                  if (r?.reconciled && r.action === 'close') {
                    summary.listingsClosed += 1;
                  } else if (r?.why === 'error' || r?.why === 'not-configured') {
                    summary.listingsCloseFailed += 1;
                  }
                });
              })
            ).catch(err => {
              summary.listingsCloseFailed += 1;
              log.error(err, 'review-invariant-close-failed');
            })
          ),
        Promise.resolve()
      );
    });

  // 2. Clients holding booking rights without an approved decision.
  const denyUnapprovedClients = () =>
    scanPages(params => integrationSdk.users.query(params), {
      pub_userType: CLIENT_USER_TYPE,
    }).then(scan => {
      const candidates = (scan.data || []).filter(user => {
        summary.clientsChecked += 1;
        return clientHasRightsWithoutApproval(user);
      });
      return candidates.reduce(
        (chain, user) =>
          chain.then(() => {
            const userId = getId(user);
            return lock(userId, () =>
              showUser(integrationSdk, userId).then(fresh => {
                if (!fresh || !clientHasRightsWithoutApproval(fresh)) {
                  return null; // approved, or rights already gone, since the scan
                }
                return integrationSdk.users
                  .updatePermissions({ id: userId, initiateTransactions: PERMISSION_DENY })
                  .then(() => {
                    summary.rightsDenied += 1;
                  });
              })
            ).catch(err => {
              summary.rightsDenyFailed += 1;
              log.error(err, 'review-invariant-deny-failed');
            });
          }),
        Promise.resolve()
      );
    });

  // Each part runs even if the other failed.
  return closeUnapprovedListings()
    .catch(err => {
      summary.listingsScanFailed = true;
      log.error(err, 'review-invariant-listing-scan-failed');
    })
    .then(() => denyUnapprovedClients())
    .catch(err => {
      summary.clientsScanFailed = true;
      log.error(err, 'review-invariant-client-scan-failed');
    })
    .then(() => {
      log.info('Review invariant sweep finished', 'review-invariant-sweep', summary);
      return summary;
    })
    .finally(() => {
      sweepInProgress = false;
    });
};

module.exports = {
  clientHasRightsWithoutApproval,
  authorFailsGateA,
  runInvariantSweep,
};
