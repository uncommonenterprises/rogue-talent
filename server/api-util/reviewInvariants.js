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
 *   3. (finding 9) No open safety case whose safety@ alert was never sent: for a held person
 *      whose sealed case record has no alertSentAt, the alert is sent again (marked as delayed,
 *      with the bookings in progress) and alertSentAt is recorded. A record the server cannot
 *      open is counted (alertsUnreadable) and logged, never guessed at.
 *   4. (R08 stage 2b, board decision B13(3)) No open safety case left undecided for more than
 *      24 hours without a reminder: for an open case flagged more than 24 hours ago, the same
 *      safety@ alert is sent again marked "open more than 24 hours", and overdueAlertSentAt is
 *      recorded in the sealed record. It repeats every 24 hours while the case stays open.
 *      Calendar hours: weekends count (R08: a safeguarding concern does not wait for Monday).
 *      Same email path and template as the flag alert; no new sending service.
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
  isReviewHeld,
  isUserGateAPassed,
  REVIEW_DECISION_APPROVED,
} = require('./reviewDecision');
const { getIntegrationSdk, scanPages, scanModelListings, indexIncluded } = require('./reviewQueue');
const { reconcileModelListingVisibility } = require('./modelVisibility');
const { withUserLock } = require('./userLock');
const { readCase, buildCaseRecordUpdate, CASE_STATUS_OPEN } = require('./reviewCaseStore');
const { sendSafeguardingAlert, ALERT_REVIEW_FLAG } = require('./safeguardingAlert');
const { listOpenTransactions } = require('./openTransactions');
const log = require('../log');

const MODEL_LISTING_TYPE = 'model-profile';
const CLIENT_USER_TYPE = 'client';
const PERMISSION_ALLOW = 'permission/allow';
const PERMISSION_DENY = 'permission/deny';

// B13(3): a reminder when a case has been open longer than this, repeated at the same interval.
const CASE_OVERDUE_MS = 24 * 60 * 60 * 1000;

const getId = resource => resource?.id?.uuid || null;

const timeOf = value => {
  const t = typeof value === 'string' ? Date.parse(value) : NaN;
  return Number.isFinite(t) ? t : null;
};

/**
 * Is an open case owed its "open more than 24 hours" reminder now? Pure.
 *   - flagged more than 24 hours ago, and
 *   - no reminder yet, or the last one was 24 hours or more ago.
 * A record with no readable flaggedAt is treated as overdue (fail closed: better a reminder
 * than a case nobody hears about).
 *
 * @param {Object} record - an opened case record
 * @param {Date} now
 * @returns {boolean}
 */
const isCaseReminderDue = (record, now) => {
  if (!record || record.status !== CASE_STATUS_OPEN) {
    return false;
  }
  const nowMs = now.getTime();
  const flaggedMs = timeOf(record.flaggedAt);
  if (flaggedMs !== null && nowMs - flaggedMs <= CASE_OVERDUE_MS) {
    return false;
  }
  const lastReminderMs = timeOf(record.overdueAlertSentAt);
  return lastReminderMs === null || nowMs - lastReminderMs >= CASE_OVERDUE_MS;
};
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
 * @param {Function} [params.sendAlert] - sendSafeguardingAlert (tests)
 * @param {Function} [params.listOpenTx] - listOpenTransactions (tests)
 * @param {Function} [params.now] - () => Date
 * @param {Object} [params.env]
 * @returns {Promise<Object>}
 */
const runInvariantSweep = ({
  integrationSdk = getIntegrationSdk(),
  flowEnabled = isAccountStatusFlowEnabled(),
  reconcile = reconcileModelListingVisibility,
  lock = withUserLock,
  sendAlert = sendSafeguardingAlert,
  listOpenTx = listOpenTransactions,
  now = () => new Date(),
  env = process.env,
} = {}) => {
  const summary = {
    configured: false,
    publishedChecked: 0,
    listingsClosed: 0,
    listingsCloseFailed: 0,
    clientsChecked: 0,
    rightsDenied: 0,
    rightsDenyFailed: 0,
    alertsMissing: 0,
    alertsResent: 0,
    alertsResendFailed: 0,
    alertsUnreadable: 0,
    casesOverdue: 0,
    overdueAlertsSent: 0,
    overdueAlertsFailed: 0,
  };
  const heldSeen = new Map(); // id -> user, for step 3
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
        if (isReviewHeld(user)) {
          heldSeen.set(getId(user), user);
        }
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

  // 3. Open safety cases whose alert never went (finding 9). Held clients come from step 2's
  // scan; held models from the model-profile listings (a held model's profile is hidden, so it
  // is not among the published ones).
  const resendOne = userId =>
    lock(userId, () =>
      showUser(integrationSdk, userId).then(fresh => {
        if (!fresh || !isReviewHeld(fresh)) {
          return null;
        }
        const { readable, record } = readCase(fresh, env);
        if (!readable) {
          summary.alertsUnreadable += 1;
          log.error(
            new Error('[SAFETY] A held case record cannot be opened; its alert cannot be checked'),
            'review-invariant-case-unreadable'
          );
          return null;
        }
        if (!record || record.status !== CASE_STATUS_OPEN) {
          return null;
        }
        const missing = !record.alertSentAt;
        const overdue = isCaseReminderDue(record, now());
        if (!missing && !overdue) {
          return null;
        }
        if (missing) {
          summary.alertsMissing += 1;
        }
        if (overdue) {
          summary.casesOverdue += 1;
        }
        // One email covers both (a missing alert on an overdue case is sent as the reminder).
        const countFailure = () => {
          if (missing) {
            summary.alertsResendFailed += 1;
          }
          if (overdue) {
            summary.overdueAlertsFailed += 1;
          }
        };
        return listOpenTx({ integrationSdk, userId })
          .then(openTransactions =>
            sendAlert({
              kind: ALERT_REVIEW_FLAG,
              userId,
              userType: record.userType,
              category: record.category,
              note: record.note,
              flaggedBy: record.flaggedBy,
              caseId: record.caseId,
              openTransactions,
              isRetry: missing,
              isOverdue: overdue,
            })
          )
          .then(sent => {
            if (!sent) {
              countFailure();
              return null;
            }
            if (missing) {
              summary.alertsResent += 1;
            }
            if (overdue) {
              summary.overdueAlertsSent += 1;
            }
            const sentAt = now().toISOString();
            const updated = {
              ...record,
              ...(missing ? { alertSentAt: sentAt } : {}),
              ...(overdue ? { overdueAlertSentAt: sentAt } : {}),
            };
            return integrationSdk.users
              .updateProfile(buildCaseRecordUpdate({ userId, record: updated, env }))
              .catch(err => log.error(err, 'review-invariant-alert-stamp-failed'));
          });
      })
    ).catch(err => {
      summary.alertsResendFailed += 1;
      log.error(err, 'review-invariant-alert-failed');
    });

  const resendMissingAlerts = () =>
    scanModelListings(integrationSdk)
      .then(scan => {
        (scan.included || []).forEach(r => {
          if (r?.type === 'user' && isReviewHeld(r)) {
            heldSeen.set(getId(r), r);
          }
        });
      })
      .catch(err => {
        summary.modelScanFailed = true;
        log.error(err, 'review-invariant-model-scan-failed');
      })
      .then(() =>
        [...heldSeen.keys()].reduce(
          (chain, userId) => chain.then(() => resendOne(userId)),
          Promise.resolve()
        )
      );

  // Each part runs even if another failed.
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
    .then(() => resendMissingAlerts())
    .catch(err => {
      log.error(err, 'review-invariant-alert-step-failed');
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
  CASE_OVERDUE_MS,
  isCaseReminderDue,
  clientHasRightsWithoutApproval,
  authorFailsGateA,
  runInvariantSweep,
};
