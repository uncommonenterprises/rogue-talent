/**
 * server/api-util/reviewCaseClose.js
 * ---------------------------------------------------------------------------
 * Review tool STAGE 2b: closing a flagged safety case (design R08). SAFETY-CRITICAL.
 * Board safety policy B13, approved 30/11/2026:
 *
 *   (1) Outcomes on close:
 *         clear             "Clear - no concern". Restores the person to where they were before
 *                           the flag: back to the waiting queue (their place kept), or Approved
 *                           again if they were approved when flagged. No email.
 *         decline-no-email  "Decline - no email". For suspected under-18 and coercion (and any
 *                           other category). Final: no email, no resubmit, no reason shown.
 *         decline-email     "Decline - standard email". ONLY when the concern was stolen photos.
 *                           The normal decline (approved reason + optional note, emailed by the
 *                           existing decision-email job; they may resubmit).
 *   (2) After a no-email decline the person sees a neutral message with a contact route
 *       (reviewDecision.REVIEW_DECLINE_FINAL_METADATA_KEY; the account page reads it).
 *   (3) Only safety leads may close a case (reviewerRoles.isSafetyLeadUserId: the env allow-list
 *       REVIEW_SAFETY_LEAD_USER_IDS plus every admin). Checked from the session on every request.
 *   (5) Clearing a suspected under-18 flag needs EITHER Stripe identity Verified (read server-side
 *       now, never from the browser) OR a note of what the lead checked, kept in the audit trail.
 *       A person whose verified ID showed them under 18 (age_check_failed) can never be cleared.
 *   (6) A flag after approval with live bookings: this module NEVER cancels, refunds or
 *       transitions any transaction. It only reads what is open (state and dates), returns it to
 *       the page and records the count in the audit trail. Handling them is by hand, in Console.
 *
 * AUDIT: every close re-seals the case record with the outcome, who, when, the note and the
 * before/after state, and appends it to the sealed closed-case history (reviewCaseStore.js) in the
 * SAME write that removes the hold and writes the decision explicitly (finding 1: never clear a
 * hold without an explicit decision). Declines also add the usual public review-log entry
 * ('declined', reviewer id and time only), exactly like a normal decline. A clear adds nothing
 * public.
 *
 * WRITE ORDER (as reviewActions.js): for a decline, booking rights are revoked FIRST and the close
 * fails closed if that fails; after the write the person is re-read and access is enforced from
 * the fresh read. For a clear back to Approved, rights / going live are granted only after the
 * write, from a fresh read that still shows Approved. Everything runs inside the per-user lock
 * the other review actions use, so a close and an approve / flag / sweep never interleave.
 *
 * FIRST DECISION WINS: the browser sends the caseId it was shown. If the case was closed or
 * replaced since, the close is refused (409). Re-sending the SAME close for the same case is
 * idempotent (it skips the write and re-runs the follow-on steps), which is the retry.
 *
 * WHAT IS TRUSTED FROM THE BROWSER: the target id, the caseId, the outcome, the note, and (for
 * decline-email) the decline reason and the note sent to the person. Everything else is re-read.
 *
 * Does NOT change any booking-process logic, money, fees or payouts. Writes only the user's
 * profile (metadata / privateData) and booking rights, through the Integration API, at runtime.
 *
 * ⚠️ TEST MARKETPLACE ONLY (ndstealth1-test).
 */

const {
  getReviewDecision,
  isReviewHeld,
  REVIEW_DECISION_APPROVED,
  REVIEW_DECISION_DECLINED,
  REVIEW_DECISION_EMAILED_METADATA_KEY,
  REJECTION_REASON_PRIVATE_DATA_KEY,
  REVIEW_DECLINE_FINAL_METADATA_KEY,
} = require('./reviewDecision');
const { isSafetyLeadUserId } = require('./reviewerRoles');
const { isBlockedUser } = require('./reviewQueue');
const { isValidUserId } = require('./reviewProfile');
const {
  CASE_STATUS_OPEN,
  CASE_STATUS_CLOSED,
  CASE_HISTORY_METADATA_KEY,
  isCaseStoreConfigured,
  sealCase,
  readCase,
  readCaseHistory,
  appendCaseHistory,
} = require('./reviewCaseStore');
const {
  loadTarget,
  hasFailedAgeCheck,
  isApprovedNow,
  buildClearHoldMetadata,
  appendReviewLog,
  REVIEWED_AT_METADATA_KEY,
  REVIEWED_BY_METADATA_KEY,
  REVIEW_LOG_METADATA_KEY,
  DECLINE_NOTE_MAX,
  DECLINE_REASONS_NEEDING_NOTE,
  PERMISSION_ALLOW,
  PERMISSION_DENY,
  STEP_TRANSACTION_RIGHTS,
  STEP_PROFILE_VISIBILITY,
} = require('./reviewActions');
const {
  REJECTION_REASON_MAC_METADATA_KEY,
  isDeclineReason,
  buildRejectionReasonText,
  buildDeclineSeal,
} = require('./reviewDeclineText');
const { reconcileModelListingVisibility, computeModelVerified } = require('./modelVisibility');
const {
  getStripeAccountFlags,
  getStripeAccountStatus,
  STATUS_VERIFIED,
} = require('./stripeConnectStatus');
const { withUserLock } = require('./userLock');
const { listOpenTransactions } = require('./openTransactions');
const log = require('../log');

const ACTION_CLOSE_CASE = 'close-case';

const OUTCOME_CLEAR = 'clear';
const OUTCOME_DECLINE_NO_EMAIL = 'decline-no-email';
const OUTCOME_DECLINE_EMAIL = 'decline-email';
const CLOSE_OUTCOMES = [OUTCOME_CLEAR, OUTCOME_DECLINE_NO_EMAIL, OUTCOME_DECLINE_EMAIL];

// B13(1): the standard (emailed) decline is allowed ONLY for this flag category.
const CATEGORY_UNDER_18 = 'under-18';
const CATEGORY_STOLEN_PHOTOS = 'stolen-photos';
const EMAIL_DECLINE_CATEGORIES = [CATEGORY_STOLEN_PHOTOS];

const CLOSE_NOTE_MAX = 1000;
const CASE_ID_MAX = 64;

const KIND_MODEL = 'model';
const KIND_CLIENT = 'client';

const STATE_PENDING = 'pending';
const STATE_APPROVED = 'approved';
const STATE_DECLINED = 'declined';

const LOG_DECLINED = 'declined';

// ================ Request validation (pure) ================ //

const fail = (status, error, extra = {}) => ({
  ok: false,
  status,
  body: { error, status, ...extra },
});

// The same cleaning as the other review notes (reviewActions.cleanText): no control characters,
// no invisible direction overrides.
const cleanText = value =>
  typeof value === 'string'
    ? value
        .replace(/\r\n?/g, '\n')
        // eslint-disable-next-line no-control-regex
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, '')
        .replace(/[‎‏‪-‮⁦-⁩]/g, '')
        .trim()
    : '';

const optionalString = v => v === undefined || v === null || typeof v === 'string';

/**
 * Validate a close request. Only the trusted fields are read.
 *
 * @param {Object} body
 * @returns {{ok: true, request: Object}|{ok: false, status: number, body: Object}}
 */
const validateCloseRequest = body => {
  const b = body && typeof body === 'object' ? body : {};
  if (
    b.action !== ACTION_CLOSE_CASE ||
    !isValidUserId(b.userId) ||
    typeof b.caseId !== 'string' ||
    b.caseId.length === 0 ||
    b.caseId.length > CASE_ID_MAX ||
    !CLOSE_OUTCOMES.includes(b.outcome) ||
    !optionalString(b.note) ||
    !optionalString(b.declineReason) ||
    !optionalString(b.declineNote)
  ) {
    return fail(400, 'invalid-request');
  }
  return {
    ok: true,
    request: {
      userId: b.userId.toLowerCase(),
      caseId: b.caseId,
      outcome: b.outcome,
      note: cleanText(b.note),
      declineReason: typeof b.declineReason === 'string' ? b.declineReason : null,
      declineNote: cleanText(b.declineNote),
    },
  };
};

// ================ The rules (pure) ================ //

/**
 * B13(5): is the person's identity verified by Stripe, as the review page shows it?
 *   clients  metadata.identity_verified === true (Stripe Identity, written only by
 *            stripeIdentity.js) and no failed age check
 *   models   their Stripe Connect identity status is 'verified' (stripeConnectStatus.js, read
 *            from Stripe now), or the Stripe Identity flag above, and no failed age check
 * Anything else, including Stripe being unreadable ('unknown'), is NOT verified (fail closed).
 *
 * @param {Object} target - from loadTarget
 * @param {string|null} connectIdentityStatus - models: the Connect identity status word
 * @returns {boolean}
 */
const isIdentityVerifiedForClose = (target, connectIdentityStatus) => {
  if (!target?.user || hasFailedAgeCheck(target)) {
    return false;
  }
  const metadata = target.user.attributes?.profile?.metadata || {};
  if (metadata.identity_verified === true) {
    return true;
  }
  return target.kind === KIND_MODEL && connectIdentityStatus === STATUS_VERIFIED;
};

/**
 * Where a clear returns the person: the decision recorded on the case when it was flagged. Only
 * 'approved' restores an approval; anything else (null, a typo, a tampered value) is the queue.
 * @param {Object} record
 * @returns {('approved'|null)}
 */
const getRestoreDecision = record =>
  record?.decisionBefore === REVIEW_DECISION_APPROVED ? REVIEW_DECISION_APPROVED : null;

/**
 * The most recent closed record for this case id, if any.
 * @param {Array<Object>} history
 * @param {string} caseId
 * @returns {Object|null}
 */
const findClosedCase = (history, caseId) =>
  [...(history || [])].reverse().find(r => r && r.caseId === caseId) || null;

/**
 * Decide what to do. Pure: no I/O.
 *
 * @param {Object} params
 * @param {Object} params.request - from validateCloseRequest
 * @param {Object} params.access - { userId, isSafetyLead }
 * @param {Object|null} params.target - from loadTarget
 * @param {Object} [params.caseState] - { readable, record } from readCase
 * @param {Array<Object>} [params.history] - opened closed-case records
 * @param {boolean} [params.identityVerified] - B13(5), read server-side
 * @param {boolean} [params.caseStoreReady]
 * @returns {{ok: true, already: boolean, record: Object, restoreDecision?: string,
 *   rejectionReason?: string}|{ok: false, status: number, body: Object}}
 */
const planCaseClose = ({
  request,
  access,
  target,
  caseState = { readable: true, record: null },
  history = [],
  identityVerified = false,
  caseStoreReady = true,
}) => {
  // B13(3): safety leads only. Re-derived from the caller's id as well as the access flag, so a
  // stale or hand-built access object can never close a case.
  if (access?.isSafetyLead !== true || !isSafetyLeadUserId(access?.userId)) {
    return fail(403, 'safety-lead-only');
  }
  if (request.userId === String(access.userId).toLowerCase()) {
    return fail(403, 'own-account');
  }
  const user = target?.user;
  if (!user || !target.kind || isBlockedUser(user)) {
    return fail(409, 'not-reviewable');
  }

  if (!isReviewHeld(user)) {
    // No open case. A re-sent close of the SAME case with the SAME outcome is the retry; anything
    // else lost the race (first decision wins, R07).
    const closed = findClosedCase(history, request.caseId);
    if (closed && closed.outcome === request.outcome) {
      return { ok: true, already: true, record: closed };
    }
    return fail(409, 'case-closed', closed ? { closedAt: closed.closedAt || null } : {});
  }

  // Held: the open case must be readable and be the one the lead was shown.
  if (!caseState.readable || !caseState.record) {
    return fail(409, 'case-unreadable');
  }
  const { record } = caseState;
  if (record.status !== CASE_STATUS_OPEN) {
    return fail(409, 'case-unreadable');
  }
  if (record.caseId !== request.caseId) {
    return fail(409, 'case-changed');
  }
  if (request.note.length > CLOSE_NOTE_MAX) {
    return fail(400, 'note-too-long');
  }
  // Every close is sealed into the audit trail; without a usable key, close nothing.
  if (!caseStoreReady) {
    return fail(503, 'not-configured');
  }

  if (request.outcome === OUTCOME_CLEAR) {
    // A verified ID showing they are under 18 can never be cleared (fail closed).
    if (hasFailedAgeCheck(target)) {
      return fail(409, 'age-check-failed');
    }
    // B13(5): a suspected under-18 is cleared only with Stripe identity Verified, or a note of
    // what the lead checked.
    if (record.category === CATEGORY_UNDER_18 && !identityVerified && !request.note) {
      return fail(400, 'under-18-check-required');
    }
    return { ok: true, already: false, record, restoreDecision: getRestoreDecision(record) };
  }

  if (request.outcome === OUTCOME_DECLINE_NO_EMAIL) {
    // R08: the internal reason is required ("Why decline, without an email?").
    if (!request.note) {
      return fail(400, 'note-required');
    }
    return { ok: true, already: false, record };
  }

  // decline-email. B13(1): only for stolen photos.
  if (!EMAIL_DECLINE_CATEGORIES.includes(record.category)) {
    return fail(409, 'email-not-allowed');
  }
  if (!isDeclineReason(target.kind, request.declineReason)) {
    return fail(400, 'invalid-reason');
  }
  if (request.declineNote.length > DECLINE_NOTE_MAX) {
    return fail(400, 'note-too-long');
  }
  if (DECLINE_REASONS_NEEDING_NOTE.includes(request.declineReason) && !request.declineNote) {
    return fail(400, 'note-required');
  }
  return {
    ok: true,
    already: false,
    record,
    rejectionReason: buildRejectionReasonText(
      target.kind,
      request.declineReason,
      request.declineNote
    ),
  };
};

// ================ Payloads (pure; pinned by tests) ================ //

const stateAfterFor = (outcome, restoreDecision) =>
  outcome === OUTCOME_CLEAR
    ? restoreDecision === REVIEW_DECISION_APPROVED
      ? STATE_APPROVED
      : STATE_PENDING
    : STATE_DECLINED;

/**
 * The closed case record (the audit entry): the open record plus who closed it, when, the
 * outcome, the note and what changed. Sealed; only safety leads ever see it.
 *
 * @param {Object} params
 * @returns {Object}
 */
const buildClosedCaseRecord = ({
  record,
  outcome,
  closedBy,
  closedAt,
  note,
  restoreDecision = null,
  declineReason = null,
  declineNoteSent = false,
  identityVerified = false,
  openTransactions = null,
}) => ({
  ...record,
  status: CASE_STATUS_CLOSED,
  outcome,
  closedBy,
  closedAt,
  closeNote: note || null,
  closedByFlagger: !!closedBy && closedBy === record.flaggedBy,
  stateBefore: 'flagged',
  stateAfter: stateAfterFor(outcome, restoreDecision),
  email: outcome === OUTCOME_DECLINE_EMAIL ? 'standard-decline-queued' : 'none',
  resubmission: outcome === OUTCOME_DECLINE_NO_EMAIL ? 'blocked' : 'allowed',
  declineReason: outcome === OUTCOME_DECLINE_EMAIL ? declineReason : null,
  declineNoteSent: outcome === OUTCOME_DECLINE_EMAIL ? !!declineNoteSent : false,
  // B13(5): what the clear relied on.
  identityVerifiedAtClose: !!identityVerified,
  // B13(6): how many bookings / enquiries were open at the moment of closing (null = could not
  // be checked). Nothing was cancelled or refunded.
  openTransactionsAtClose:
    openTransactions && openTransactions.ok === true ? (openTransactions.items || []).length : null,
});

const publicDeclineAudit = ({ user, reviewerId, nowIso }) => ({
  [REVIEWED_AT_METADATA_KEY]: nowIso,
  [REVIEWED_BY_METADATA_KEY]: reviewerId,
  [REVIEW_LOG_METADATA_KEY]: appendReviewLog(
    user?.attributes?.profile?.metadata?.[REVIEW_LOG_METADATA_KEY],
    { action: LOG_DECLINED, at: nowIso, by: reviewerId }
  ),
});

/**
 * The single write that closes a case: the hold and open case removed, the decision written
 * EXPLICITLY (buildClearHoldMetadata), the sealed closed record appended to the history, plus
 * the outcome's own fields.
 *
 * @param {Object} params
 * @returns {Object} users.updateProfile params
 */
const buildCloseUpdate = ({
  user,
  outcome,
  sealedClosed,
  reviewerId,
  nowIso,
  restoreDecision = null,
  rejectionReason = null,
  rejectionReasonMac = null,
}) => {
  const history = appendCaseHistory(
    user?.attributes?.profile?.metadata?.[CASE_HISTORY_METADATA_KEY],
    sealedClosed
  );
  const id = user.id.uuid;
  if (outcome === OUTCOME_CLEAR) {
    return {
      id,
      metadata: {
        ...buildClearHoldMetadata(restoreDecision),
        [CASE_HISTORY_METADATA_KEY]: history,
      },
    };
  }
  if (outcome === OUTCOME_DECLINE_NO_EMAIL) {
    return {
      id,
      metadata: {
        ...buildClearHoldMetadata(REVIEW_DECISION_DECLINED),
        [CASE_HISTORY_METADATA_KEY]: history,
        // Final: never emailed (pre-stamped, and the email job also checks the marker), no
        // resubmit, a neutral account page.
        [REVIEW_DECLINE_FINAL_METADATA_KEY]: true,
        [REVIEW_DECISION_EMAILED_METADATA_KEY]: REVIEW_DECISION_DECLINED,
        [REJECTION_REASON_MAC_METADATA_KEY]: null,
        ...publicDeclineAudit({ user, reviewerId, nowIso }),
      },
      // No reason is ever shown to them (B13(2)).
      privateData: { [REJECTION_REASON_PRIVATE_DATA_KEY]: null },
    };
  }
  return {
    id,
    metadata: {
      ...buildClearHoldMetadata(REVIEW_DECISION_DECLINED),
      [CASE_HISTORY_METADATA_KEY]: history,
      [REVIEW_DECLINE_FINAL_METADATA_KEY]: null,
      // Cleared so the existing decision-email job sends the standard decline email.
      [REVIEW_DECISION_EMAILED_METADATA_KEY]: null,
      [REJECTION_REASON_MAC_METADATA_KEY]: rejectionReasonMac,
      ...publicDeclineAudit({ user, reviewerId, nowIso }),
    },
    privateData: { [REJECTION_REASON_PRIVATE_DATA_KEY]: rejectionReason },
  };
};

// ================ Applying a close ================ //

const reconcileOk = result => result && result.why !== 'error' && result.why !== 'not-configured';

const setRights = (integrationSdk, target, value) => {
  if (target.rights === value) {
    return Promise.resolve({ changed: false });
  }
  return integrationSdk.users
    .updatePermissions({ id: target.user.id.uuid, initiateTransactions: value })
    .then(() => ({ changed: true }));
};

/**
 * Close one flagged case. Never throws; resolves { status, body } for the endpoint.
 *
 * @param {Object} params
 * @param {Object} params.integrationSdk
 * @param {Object} params.access - from resolveReviewer ({ userId, isSafetyLead, ... })
 * @param {Object} params.body - the request body
 * @param {Object} [params.deps] - injectable: reconcile, getStripeFlags, getStripeStatus,
 *   computeVerified, now, env, onWritten, lock, listOpenTx
 * @returns {Promise<{status: number, body: Object}>}
 */
const applyCaseClose = ({ integrationSdk, access, body, deps = {} }) => {
  const {
    reconcile = reconcileModelListingVisibility,
    getStripeFlags = getStripeAccountFlags,
    getStripeStatus = getStripeAccountStatus,
    computeVerified = computeModelVerified,
    now = () => new Date(),
    env = process.env,
    onWritten = () => {},
    lock = withUserLock,
    listOpenTx = listOpenTransactions,
  } = deps;

  const validated = validateCloseRequest(body);
  if (!validated.ok) {
    return Promise.resolve({ status: validated.status, body: validated.body });
  }
  const { request } = validated;
  const reviewerId = access?.userId;
  const ctx = { action: ACTION_CLOSE_CASE, outcome: request.outcome, userId: request.userId };

  // The role check needs nothing about the target: never read it for a non-lead.
  const early = planCaseClose({ request, access, target: { user: null } });
  if (early.status === 403) {
    return Promise.resolve({ status: early.status, body: early.body });
  }

  const pending = [];
  const reload = () => loadTarget(integrationSdk, request.userId);

  const runLocked = () =>
    reload().then(target => {
      const caseState = target?.user ? readCase(target.user, env) : undefined;
      const { records: history } = target?.user
        ? readCaseHistory(target.user, env)
        : { records: [] };
      const needsIdentity =
        request.outcome === OUTCOME_CLEAR &&
        caseState?.record?.category === CATEGORY_UNDER_18 &&
        target?.kind === KIND_MODEL;
      // B13(5): Stripe identity, read server-side now (models from Stripe Connect). A Stripe
      // failure is "not verified" (fail closed), never an error.
      const connectStatus = needsIdentity
        ? Promise.resolve()
            .then(() => getStripeStatus(target.stripeAccountId))
            .then(s => s?.identity || null)
            .catch(err => {
              log.error(err, 'review-close-stripe-status-failed', ctx);
              return null;
            })
        : Promise.resolve(null);

      return connectStatus.then(connectIdentity => {
        const identityVerified = isIdentityVerifiedForClose(target, connectIdentity);
        const plan = planCaseClose({
          request,
          access,
          target,
          caseState,
          history,
          identityVerified,
          caseStoreReady: isCaseStoreConfigured(env),
        });
        if (!plan.ok) {
          return { status: plan.status, body: plan.body };
        }
        const { user, kind } = target;
        const userId = user.id.uuid;
        const nowIso = now().toISOString();
        const { already } = plan;
        const isDecline = request.outcome !== OUTCOME_CLEAR;

        const writeProfile = params =>
          integrationSdk.users.updateProfile(params).then(res => {
            onWritten();
            return res;
          });

        const hideModel = () =>
          kind !== KIND_MODEL
            ? Promise.resolve()
            : reconcile({ userId, verified: false, reason: `review-${ACTION_CLOSE_CASE}` }).then(
                r => {
                  if (!reconcileOk(r)) {
                    pending.push(STEP_PROFILE_VISIBILITY);
                  }
                }
              );

        const enforceNoAccess = fresh => {
          if (!fresh?.user) {
            return hideModel();
          }
          return setRights(integrationSdk, fresh, PERMISSION_DENY)
            .then(
              r => {
                if (r.changed) {
                  onWritten();
                }
              },
              err => {
                log.error(err, 'review-close-revoke-failed', ctx);
                if (!pending.includes(STEP_TRANSACTION_RIGHTS)) {
                  pending.push(STEP_TRANSACTION_RIGHTS);
                }
              }
            )
            .then(() => hideModel());
        };

        // Restoring an approval (clear of a case raised after approval): grant only from a
        // fresh read that still shows Approved; otherwise make sure access is gone.
        const grant = fresh => {
          if (kind === KIND_CLIENT) {
            return setRights(integrationSdk, fresh, PERMISSION_ALLOW)
              .then(r => {
                if (r.changed) {
                  onWritten();
                }
              })
              .catch(err => {
                log.error(err, 'review-close-grant-failed', ctx);
                pending.push(STEP_TRANSACTION_RIGHTS);
              });
          }
          return getStripeFlags(fresh.stripeAccountId).then(flags => {
            if (!flags) {
              return null;
            }
            const verified = computeVerified({
              userState: fresh.user.attributes?.state,
              reviewDecision: getReviewDecision(fresh.user),
              stripeAccountData: flags,
            });
            return reconcile({
              userId,
              verified,
              reason: `review-${ACTION_CLOSE_CASE}`,
              stripeAccountId: fresh.stripeAccountId,
            }).then(r => {
              if (!reconcileOk(r)) {
                pending.push(STEP_PROFILE_VISIBILITY);
              }
            });
          });
        };

        const followOn = () =>
          reload().then(
            fresh => {
              const restoresApproval =
                request.outcome === OUTCOME_CLEAR &&
                plan.record &&
                getRestoreDecision(plan.record) === REVIEW_DECISION_APPROVED;
              if (restoresApproval && fresh && isApprovedNow(fresh.user)) {
                return grant(fresh);
              }
              if (fresh && isApprovedNow(fresh.user)) {
                // Approved since our write (Console or another instance): leave it, say so.
                log.error(
                  new Error('Review state changed during a case close'),
                  'review-close-state-changed',
                  ctx
                );
                return null;
              }
              return enforceNoAccess(fresh);
            },
            err => {
              log.error(err, 'review-close-reread-failed', ctx);
              // Fail closed: nothing is granted without a fresh read. Hiding reads the listing.
              if (request.outcome === OUTCOME_CLEAR) {
                pending.push(
                  kind === KIND_CLIENT ? STEP_TRANSACTION_RIGHTS : STEP_PROFILE_VISIBILITY
                );
                return null;
              }
              return hideModel();
            }
          );

        // B13(6): read what is open (state and dates only). Never cancels or refunds anything.
        const openTx = listOpenTx({ integrationSdk, userId });

        const done = openTransactions => {
          const complete = pending.length === 0;
          log.info('Review case closed', 'review-case-closed', {
            ...ctx,
            already,
            complete,
            pending,
          });
          return {
            status: 200,
            body: {
              ok: true,
              action: ACTION_CLOSE_CASE,
              caseId: request.caseId,
              outcome: request.outcome,
              already,
              complete,
              pending,
              stateAfter: stateAfterFor(request.outcome, getRestoreDecision(plan.record)),
              email: request.outcome === OUTCOME_DECLINE_EMAIL ? 'standard' : 'none',
              // B13(6): shown to the lead with the "handle these by hand" reminder.
              openTransactions,
            },
          };
        };

        const revokeFirst = () =>
          !isDecline
            ? Promise.resolve(true)
            : setRights(integrationSdk, target, PERMISSION_DENY).then(
                r => {
                  if (r.changed) {
                    onWritten();
                  }
                  return true;
                },
                err => {
                  log.error(err, 'review-close-revoke-failed', ctx);
                  return false;
                }
              );

        return Promise.resolve(openTx).then(openTransactions =>
          revokeFirst().then(revoked => {
            if (!revoked) {
              return {
                status: 502,
                body: {
                  error: 'step-failed',
                  status: 502,
                  step: STEP_TRANSACTION_RIGHTS,
                  written: false,
                },
              };
            }
            if (already) {
              return followOn().then(() => done(openTransactions));
            }

            let update;
            try {
              const rejectionReasonMac =
                request.outcome === OUTCOME_DECLINE_EMAIL
                  ? buildDeclineSeal({
                      userId,
                      kind,
                      reasonCode: request.declineReason,
                      text: plan.rejectionReason,
                      env,
                    })
                  : null;
              if (request.outcome === OUTCOME_DECLINE_EMAIL && !rejectionReasonMac) {
                throw new Error('Decline seal unavailable');
              }
              const closedRecord = buildClosedCaseRecord({
                record: plan.record,
                outcome: request.outcome,
                closedBy: reviewerId,
                closedAt: nowIso,
                note: request.note,
                restoreDecision: plan.restoreDecision || null,
                declineReason: request.declineReason,
                declineNoteSent: !!request.declineNote,
                identityVerified,
                openTransactions,
              });
              update = buildCloseUpdate({
                user,
                outcome: request.outcome,
                sealedClosed: sealCase(closedRecord, userId, env),
                reviewerId,
                nowIso,
                restoreDecision: plan.restoreDecision || null,
                rejectionReason: plan.rejectionReason || null,
                rejectionReasonMac,
              });
            } catch (e) {
              log.error(e, 'review-close-seal-failed', ctx);
              return { status: 503, body: { error: 'not-configured', status: 503 } };
            }

            return writeProfile(update).then(
              () => followOn().then(() => done(openTransactions)),
              err => {
                log.error(err, 'review-close-write-failed', ctx);
                return {
                  status: (err?.status || err?.statusCode) === 429 ? 503 : 502,
                  body: { error: 'write-failed', status: 502, written: false },
                };
              }
            );
          })
        );
      });
    });

  return lock(request.userId, runLocked).catch(err => {
    log.error(err, 'review-close-failed', ctx);
    const rateLimited = (err?.status || err?.statusCode) === 429;
    return {
      status: rateLimited ? 503 : 500,
      body: rateLimited
        ? { error: 'busy', status: 503 }
        : { error: 'review-close-failed', status: 500 },
    };
  });
};

module.exports = {
  ACTION_CLOSE_CASE,
  OUTCOME_CLEAR,
  OUTCOME_DECLINE_NO_EMAIL,
  OUTCOME_DECLINE_EMAIL,
  CLOSE_OUTCOMES,
  EMAIL_DECLINE_CATEGORIES,
  CLOSE_NOTE_MAX,
  validateCloseRequest,
  isIdentityVerifiedForClose,
  getRestoreDecision,
  planCaseClose,
  buildClosedCaseRecord,
  buildCloseUpdate,
  applyCaseClose,
};
