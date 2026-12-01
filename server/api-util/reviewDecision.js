/**
 * server/api-util/reviewDecision.js
 * ---------------------------------------------------------------------------
 * Gate A (manual review) on the SERVER, after the account-status amendment of 30/09/2026
 * (docs/specs/account-status-lifecycle.md, "Amendment 30/09/2026").
 *
 * Gate A is the operator-set user METADATA key `reviewDecision`:
 *   'approved'  the operator approved the account at review
 *   'declined'  the operator declined it (the user may resubmit, which clears the decision)
 *   anything else (missing, null, a typo) = no decision = NOT approved
 * Only the operator (Console) or this server (Integration API) can write metadata, so a user can
 * never approve themselves. Sharetribe user approval stays OFF, so every user is 'active' from
 * sign-up and the user state on its own no longer means "approved". A ban (state 'banned') is
 * still the separate Suspended path.
 *
 * FLAG: the new requirement is behind the same switch as the rest of the lifecycle,
 * REACT_APP_ACCOUNT_STATUS_FLOW_ENABLED === 'true' (read at runtime from the server's env; the
 * same Railway variable that is baked into the client bundle). With the flag OFF every server
 * gate keeps today's exact behaviour (Gate A = user state 'active'), so nothing changes on the
 * test env until the cutover. With the flag ON, Gate A = 'active' AND reviewDecision ===
 * 'approved': strictly narrower than before, never wider.
 *
 * Mirrors src/util/accountStatus.js getReviewDecision (frontend ES module, which this CommonJS
 * runtime cannot require). Keep the two in lockstep.
 */

const REVIEW_DECISION_METADATA_KEY = 'reviewDecision';
const REVIEW_DECISION_APPROVED = 'approved';
const REVIEW_DECISION_DECLINED = 'declined';

// Which decision the decision-email job last emailed (metadata; see decisionEmails.js).
const REVIEW_DECISION_EMAILED_METADATA_KEY = 'reviewDecisionEmailed';

// The operator's optional decline note (PRIVATE data: visible to the user and operator only).
const REJECTION_REASON_PRIVATE_DATA_KEY = 'rejectionReason';

// Review tool stage 2: a NEUTRAL boolean set while a safety concern raised at review is open
// (metadata `reviewHold: true`). It is deliberately the only public trace of a flag: no category,
// note or flagger is ever put in public data (the details are in the sealed case record, see
// api-util/reviewCaseStore.js). While it is set, the person counts as having NO decision
// everywhere (getReviewDecision below), so every Gate A check fails, the profile stays hidden and
// the decision-email job cannot email them, even if a decision is set by hand in Console.
const REVIEW_HOLD_METADATA_KEY = 'reviewHold';

// The sealed case record of a flag (api-util/reviewCaseStore.js). Its presence ALSO counts as a
// hold (Fable review 29/11/2026, finding 15), so a hold typed by hand in Console as the string
// "true", or a hold removed by hand while the case record is still there, fails CLOSED.
// Stage 2b (closing a case) must therefore move a closed record out of this key (or remove it)
// AND write reviewDecision explicitly in the same write (finding 1; see
// reviewActions.buildClearHoldMetadata).
const REVIEW_CASE_METADATA_KEY = 'reviewCase';

// Review tool stage 2b (R08, board decision B13(1)-(2)): set when a safety lead closes a flagged
// case as "Decline - no email". While set, the decline is FINAL: no decision email is ever sent
// for it, the person cannot resubmit, and their account page shows a neutral message with no
// reason and a contact route. Neutral on purpose (metadata is public): it says nothing about why.
// Only an admin "Reopen review" clears it.
const REVIEW_DECLINE_FINAL_METADATA_KEY = 'reviewDeclineFinal';

const USER_STATE_ACTIVE = 'active';

/**
 * Is the account-status lifecycle switched on for this server process?
 * @returns {boolean}
 */
const isAccountStatusFlowEnabled = () =>
  process.env.REACT_APP_ACCOUNT_STATUS_FLOW_ENABLED === 'true';

/**
 * Is a safety concern open on this person? FAILS CLOSED (finding 15): held when metadata
 * `reviewHold` holds ANY value other than false/null (true, "true", "yes", 1 ...) OR any
 * `reviewCase` record is present (readable or not). Only "no hold key, false or null, and no
 * case record" is "not held".
 *
 * @param {Object} user - a user / currentUser resource
 * @returns {boolean}
 */
const isReviewHeld = user => {
  const metadata = user?.attributes?.profile?.metadata || {};
  const hold = metadata[REVIEW_HOLD_METADATA_KEY];
  const holdSet = hold !== undefined && hold !== null && hold !== false && hold !== 'false';
  const caseRecord = metadata[REVIEW_CASE_METADATA_KEY];
  const casePresent = caseRecord !== undefined && caseRecord !== null && caseRecord !== '';
  return holdSet || casePresent;
};

/**
 * Is this a final, no-email decline (R08 stage 2b)? FAILS CLOSED like the hold: any value other
 * than missing, null, false or "false" counts as set.
 *
 * @param {Object} user - a user / currentUser resource
 * @returns {boolean}
 */
const isReviewDeclineFinal = user => {
  const value = user?.attributes?.profile?.metadata?.[REVIEW_DECLINE_FINAL_METADATA_KEY];
  return value !== undefined && value !== null && value !== false && value !== 'false';
};

/**
 * The review decision on a Sharetribe user resource (Marketplace or Integration API shape).
 * Unrecognised values are treated as no decision, so a typo can never read as approved.
 * While a review hold is open (a safety concern) there is NO decision, whatever is stored.
 *
 * @param {Object} user - a user / currentUser resource
 * @returns {'approved'|'declined'|null}
 */
const getReviewDecision = user => {
  if (isReviewHeld(user)) {
    return null;
  }
  const decision = user?.attributes?.profile?.metadata?.[REVIEW_DECISION_METADATA_KEY];
  return decision === REVIEW_DECISION_APPROVED || decision === REVIEW_DECISION_DECLINED
    ? decision
    : null;
};

/**
 * THE server Gate A predicate, from raw fields. Pure when `flowEnabled` is passed explicitly.
 *   flag OFF: userState === 'active'                                   (unchanged, pre-amendment)
 *   flag ON:  userState === 'active' AND reviewDecision === 'approved'  (amendment 30/09/2026)
 *
 * @param {Object} params
 * @param {string} [params.userState] - the Sharetribe user state
 * @param {string|null} [params.reviewDecision] - getReviewDecision(user)
 * @param {boolean} [params.flowEnabled] - defaults to isAccountStatusFlowEnabled()
 * @returns {boolean}
 */
const isGateAPassed = ({
  userState,
  reviewDecision,
  flowEnabled = isAccountStatusFlowEnabled(),
} = {}) => {
  const active = userState === USER_STATE_ACTIVE;
  if (!flowEnabled) {
    return active;
  }
  return active && reviewDecision === REVIEW_DECISION_APPROVED;
};

/**
 * Convenience wrapper: Gate A for a whole user resource.
 * @param {Object} user - a user / currentUser resource
 * @param {Object} [options] - { flowEnabled }
 * @returns {boolean}
 */
const isUserGateAPassed = (user, { flowEnabled } = {}) =>
  isGateAPassed({
    userState: user?.attributes?.state,
    reviewDecision: getReviewDecision(user),
    ...(flowEnabled === undefined ? {} : { flowEnabled }),
  });

module.exports = {
  isAccountStatusFlowEnabled,
  isReviewHeld,
  isReviewDeclineFinal,
  getReviewDecision,
  isGateAPassed,
  isUserGateAPassed,
  REVIEW_DECISION_METADATA_KEY,
  REVIEW_DECISION_APPROVED,
  REVIEW_DECISION_DECLINED,
  REVIEW_DECISION_EMAILED_METADATA_KEY,
  REJECTION_REASON_PRIVATE_DATA_KEY,
  REVIEW_HOLD_METADATA_KEY,
  REVIEW_CASE_METADATA_KEY,
  REVIEW_DECLINE_FINAL_METADATA_KEY,
  USER_STATE_ACTIVE,
};
