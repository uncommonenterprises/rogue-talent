/**
 * server/api-util/reviewInvariants.js
 * ---------------------------------------------------------------------------
 * The review invariant sweep (Fable review 29/11/2026, finding 2): background enforcement of the
 * two rules a failed or raced review step could leave broken. Runs from the existing 10-minute
 * cron (server/api/review-decision-emails.js), after the email and stamp sweeps, separately, and
 * never on a dry run.
 *
 *   1. No published model profile whose author fails Gate A (active AND reviewDecision
 *      'approved'; a hold or a reviewCase means no decision), or (RT-FB-03 Fable finding 5) has
 *      not been confirmed 18+ (age_verified_18plus !== true, or age_check_failed). Such a
 *      profile is CLOSED (hidden) through the normal reconcile. A close for the 18+ reason also
 *      stamps the listing's operator-only metadata `ageCheckClosedAt` (RT-FB-03 recheck, N1), so
 *      the age backfill can later re-open it, and only it, once the model is confirmed 18+.
 *   2. No client holding initiateTransactions without an approved decision. Their right is set
 *      to DENY. (Enquiries are not privileged, so this permission is the only thing that stops
 *      an unapproved client starting one.)
 *   3. (finding 9) No open safety case whose safety@ alert was never sent: for a held person
 *      whose sealed case record has no alertSentAt, the alert is sent again (marked as delayed,
 *      with the bookings in progress) and alertSentAt is recorded. A record the server cannot
 *      open is counted (alertsUnreadable) and logged, never guessed at.
 *   4. (RT-FB-03 Fable finding 6) No under-18 flag (age_check_failed, Stripe-verified) whose
 *      safety@ alert was never recorded (no age_alert_sent_at): the alert is re-sent, marked as
 *      delayed, and age_alert_sent_at is recorded.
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
const { reconcileModelListingVisibility, setListingAgeClosedMarker } = require('./modelVisibility');
const { withUserLock } = require('./userLock');
const { readCase, buildAlertSentUpdate, CASE_STATUS_OPEN } = require('./reviewCaseStore');
const { sendSafeguardingAlert, ALERT_REVIEW_FLAG, ALERT_UNDER_18 } = require('./safeguardingAlert');
const { listOpenTransactions } = require('./openTransactions');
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

/**
 * RT-FB-03 Fable finding 5: has this author NOT been confirmed 18+? A published model needs
 * metadata age_verified_18plus === true (written only after a fresh Stripe read shows a
 * Stripe-verified adult) and no sticky age_check_failed. Pure; fails closed (null author).
 * @param {Object} author - Integration API user
 * @returns {boolean}
 */
const authorFailsAgeCheck = author => {
  const metadata = author?.attributes?.profile?.metadata || {};
  return metadata.age_verified_18plus !== true || metadata.age_check_failed === true;
};

/**
 * RT-FB-03 Fable finding 6: is this person flagged under 18 (sticky, Stripe-verified) but the
 * safety@ alert was never recorded as sent? Pure.
 * @param {Object} user
 * @returns {boolean}
 */
const needsAgeAlert = user => {
  const metadata = user?.attributes?.profile?.metadata || {};
  return metadata.age_check_failed === true && !metadata.age_alert_sent_at;
};

/**
 * Should a published model profile by this author be hidden? Gate A or the 18+ check failing.
 * @param {Object} author
 * @returns {boolean}
 */
const publishedModelMustHide = author => authorFailsGateA(author) || authorFailsAgeCheck(author);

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
    listingsClosedAge: 0,
    ageClosedMarked: 0,
    ageClosedMarkFailed: 0,
    listingsCloseFailed: 0,
    clientsChecked: 0,
    rightsDenied: 0,
    rightsDenyFailed: 0,
    alertsMissing: 0,
    alertsResent: 0,
    alertsResendFailed: 0,
    alertsUnreadable: 0,
    ageAlertsMissing: 0,
    ageAlertsResent: 0,
    ageAlertsResendFailed: 0,
  };
  const heldSeen = new Map(); // id -> user, for step 3
  const ageAlertSeen = new Set(); // ids flagged under 18 with no alert recorded, for step 4
  const noteAgeAlert = user => {
    if (needsAgeAlert(user)) {
      ageAlertSeen.add(getId(user));
    }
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
        if (authorId && publishedModelMustHide(author) && !authorIds.includes(authorId)) {
          authorIds.push(authorId);
        }
      });
      return authorIds.reduce(
        (chain, userId) =>
          chain.then(() =>
            lock(userId, () =>
              showUser(integrationSdk, userId).then(fresh => {
                if (fresh && !publishedModelMustHide(fresh)) {
                  return null; // approved / confirmed 18+ since the scan: leave it
                }
                const ageReason = !fresh || authorFailsAgeCheck(fresh);
                return reconcile({ userId, verified: false, reason: 'invariant-sweep' }).then(r => {
                  if (r?.reconciled && r.action === 'close') {
                    summary.listingsClosed += 1;
                    if (ageReason) {
                      summary.listingsClosedAge += 1;
                    }
                    // RT-FB-03 recheck (N1): record on the listing (operator-only metadata) that
                    // the 18+ check closed it, so the backfill can tell it apart from a close by
                    // the model or a reviewer and re-open it once the model is confirmed 18+.
                    if (fresh && authorFailsAgeCheck(fresh) && r.listingId) {
                      return setListingAgeClosedMarker(
                        integrationSdk,
                        r.listingId,
                        now().toISOString(),
                        {
                          reason: 'invariant-sweep',
                        }
                      ).then(ok => {
                        summary[ok ? 'ageClosedMarked' : 'ageClosedMarkFailed'] += 1;
                      });
                    }
                  } else if (r?.why === 'error' || r?.why === 'not-configured') {
                    summary.listingsCloseFailed += 1;
                  }
                  return null;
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
        noteAgeAlert(user);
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
        if (!record || record.status !== CASE_STATUS_OPEN || record.alertSentAt) {
          return null;
        }
        summary.alertsMissing += 1;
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
              isRetry: true,
            })
          )
          .then(sent => {
            if (!sent) {
              summary.alertsResendFailed += 1;
              return null;
            }
            summary.alertsResent += 1;
            return integrationSdk.users
              .updateProfile(
                buildAlertSentUpdate({ userId, record, sentAt: now().toISOString(), env })
              )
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
          if (r?.type === 'user') {
            noteAgeAlert(r);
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

  // 4. (RT-FB-03 Fable finding 6) Under-18 flags whose safety@ alert was never recorded as sent:
  // re-read in the lock, re-send (marked delayed), then stamp age_alert_sent_at. Clients come
  // from step 2's scan, models from step 3's.
  const resendAgeAlert = userId =>
    lock(userId, () =>
      showUser(integrationSdk, userId).then(fresh => {
        if (!fresh || !needsAgeAlert(fresh)) {
          return null;
        }
        summary.ageAlertsMissing += 1;
        return sendAlert({
          kind: ALERT_UNDER_18,
          userId,
          userType: fresh.attributes?.profile?.publicData?.userType || null,
          source: 'Stripe ID check (delayed alert, re-sent by the 10-minute check)',
        }).then(sent => {
          if (!sent) {
            summary.ageAlertsResendFailed += 1;
            return null;
          }
          summary.ageAlertsResent += 1;
          return integrationSdk.users
            .updateProfile({ id: userId, metadata: { age_alert_sent_at: now().toISOString() } })
            .catch(err => log.error(err, 'review-invariant-age-alert-stamp-failed'));
        });
      })
    ).catch(err => {
      summary.ageAlertsResendFailed += 1;
      log.error(err, 'review-invariant-age-alert-failed');
    });

  const resendMissingAgeAlerts = () =>
    [...ageAlertSeen].reduce(
      (chain, userId) => chain.then(() => resendAgeAlert(userId)),
      Promise.resolve()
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
    .then(() => resendMissingAgeAlerts())
    .catch(err => {
      log.error(err, 'review-invariant-age-alert-step-failed');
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
  authorFailsAgeCheck,
  needsAgeAlert,
  publishedModelMustHide,
  runInvariantSweep,
};
