/**
 * server/api-util/reviewActions.js
 * ---------------------------------------------------------------------------
 * Review tool STAGE 2: the decision actions (SAFETY-CRITICAL). See
 * docs/specs/review-tool-spike.md §2 and §5, and Neil's decisions of 04-07/11/2026.
 *
 *   approve  every checklist item ticked (decision 4); write the decision, THEN grant booking
 *            rights (clients) or reconcile visibility (models: goes live only if Stripe is done).
 *   decline  one of the approved reasons (decision 7) + optional note, stored as the text the
 *            person is told in privateData.rejectionReason. Revoke booking rights FIRST, then
 *            write the decision, then hide a model's profile. The email comes from the existing
 *            decision-email job (decisionEmails.js), unchanged.
 *   flag     "Flag a safety concern" (decision 1): revoke rights, set the neutral hold + the
 *            sealed case record (reviewCaseStore.js), hide the profile, alert safety@. No email to
 *            the person. Not offered on declined people.
 *   reopen   admins only (decision 5): revoke rights, clear the decision (back to the queue, no
 *            email), hide the profile.
 *
 * WRITE ORDER (why): every step that REMOVES access (revoke rights) runs before the main write,
 * and the main write fails closed: if revoking fails, nothing is decided. A step that GRANTS
 * access (rights, going live) runs only after the decision is written. Hiding a model runs after
 * the write because, once the decision is no longer 'approved', every other reconcile trigger
 * (the model's own page load, the Stripe webhook) also hides the profile, so a failed hide heals
 * itself as well as being retryable. If a follow-on step fails after the main write, the response
 * is 200 with complete: false and the failed steps in `pending`; re-sending the same action is
 * IDEMPOTENT (it skips the write and re-runs the follow-on steps), which is the retry.
 *
 * WHAT IS TRUSTED FROM THE BROWSER: only the target id, the action, the checklist ticks, the
 * reason (decline reason or flag category) and the note. Everything else (who the reviewer is,
 * whether they are an admin, the person's type, decision, hold, permissions, listing) is read
 * server-side immediately before writing.
 *
 * PUBLIC DATA: metadata is readable by anyone, so it only ever gets the decision, reviewer ids,
 * times, the approved profile photo id (already public on the user), the neutral `reviewHold`
 * boolean and the sealed (unreadable) case record. A flag adds
 * NOTHING else to public data (no log entry, no reviewedBy/At change). Decline notes go to
 * privateData (the person's own) only.
 *
 * ⚠️ TEST MARKETPLACE ONLY (ndstealth1-test).
 */

const {
  getReviewDecision,
  isReviewHeld,
  REVIEW_DECISION_METADATA_KEY,
  REVIEW_DECISION_APPROVED,
  REVIEW_DECISION_DECLINED,
  REVIEW_DECISION_EMAILED_METADATA_KEY,
  REJECTION_REASON_PRIVATE_DATA_KEY,
  REVIEW_HOLD_METADATA_KEY,
} = require('./reviewDecision');
const { isStaffUser } = require('./reviewerRoles');
const { isBlockedUser, hasSubmittedBusinessDetails, indexIncluded } = require('./reviewQueue');
const {
  isValidUserId,
  pickSubmittedModelListing,
  computeReviewFingerprint,
  getProfileImageId,
  getProfilePhoto,
  REVIEW_USER_INCLUDE,
  REVIEW_USER_IMAGE_FIELDS,
  PROFILE_PHOTO_NONE,
  PROFILE_PHOTO_SHOWN,
} = require('./reviewProfile');
const {
  CASE_METADATA_KEY,
  isCaseStoreConfigured,
  sealCase,
  buildOpenCaseRecord,
  buildAlertSentUpdate,
} = require('./reviewCaseStore');
const {
  reconcileModelListingVisibility,
  computeModelVerified,
  recordModelAgeOutcome,
  hasFailedAgeCheck: hasModelAgeFlag,
  getOwnStripeAccountId,
  AGE_VERIFIED_METADATA_KEY,
} = require('./modelVisibility');
const { getStripeAccountFlags } = require('./stripeConnectStatus');
const { isUnder18Status, AGE_STATUS_ADULT } = require('./ageCheck');
const { sendSafeguardingAlert } = require('./safeguardingAlert');
const { withUserLock } = require('./userLock');
const { listOpenTransactions } = require('./openTransactions');
const {
  DECLINE_SENTENCES,
  DECLINE_REASONS,
  REJECTION_REASON_MAC_METADATA_KEY,
  isDeclineReason,
  buildRejectionReasonText,
  buildDeclineSeal,
} = require('./reviewDeclineText');
const log = require('../log');

const ACTION_APPROVE = 'approve';
const ACTION_DECLINE = 'decline';
const ACTION_FLAG = 'flag';
const ACTION_REOPEN = 'reopen';
const ACTIONS = [ACTION_APPROVE, ACTION_DECLINE, ACTION_FLAG, ACTION_REOPEN];

const REVIEWED_AT_METADATA_KEY = 'reviewedAt';
const REVIEWED_BY_METADATA_KEY = 'reviewedBy';
const REVIEW_LOG_METADATA_KEY = 'reviewLog';
const REVIEW_QUEUED_AT_METADATA_KEY = 'reviewQueuedAt';
// PC-19 Fable 1(b): the profile photo id the approve was given on (image id only, null for no
// photo), so a later photo change can be found by comparing ids. Nothing reads it yet: the
// re-review of a changed photo (B24c) waits on a board decision.
const REVIEW_APPROVED_PHOTO_ID_METADATA_KEY = 'reviewApprovedPhotoId';
const REVIEW_LOG_MAX = 20;

const LOG_APPROVED = 'approved';
const LOG_DECLINED = 'declined';
const LOG_REOPENED = 'reopened';
const LOG_ACTIONS = [LOG_APPROVED, LOG_DECLINED, LOG_REOPENED];

const KIND_MODEL = 'model';
const KIND_CLIENT = 'client';
const BUSINESS_TYPE_SOLE_TRADER = 'sole_trader';

const PERMISSION_ALLOW = 'permission/allow';
const PERMISSION_DENY = 'permission/deny';

const STEP_TRANSACTION_RIGHTS = 'transaction-rights';
const STEP_PROFILE_VISIBILITY = 'profile-visibility';

// Pinned to src/util/reviewTool.contract.json by the tests.
const CHECKLISTS = {
  model: ['samePerson', 'over18', 'noNudity', 'realName', 'ratesPlausible'],
  company: [
    'companyFound',
    'companyNameMatches',
    'companyActive',
    'companyBooksModels',
    'contactRealPerson',
    'profilePhotoAppropriate',
  ],
  soleTrader: [
    'linkShowsBusiness',
    'tradingNameMatches',
    'addressGenuine',
    'soleTraderBooksModels',
    'contactRealPerson',
    'profilePhotoAppropriate',
  ],
};

// The decline sentences, reason codes and the text builder live in reviewDeclineText.js (with
// the HMAC that proves a stored decline note is what the reviewer wrote, finding 10).
const DECLINE_REASONS_NEEDING_NOTE = ['not-suitable'];
const FLAG_CATEGORIES = ['under-18', 'stolen-photos', 'coercion', 'other'];
const DECLINE_NOTE_MAX = 300;
const FINGERPRINT_MAX = 128;
const FLAG_NOTE_MAX = 500;

// ================ Request validation (pure) ================ //

const fail = (status, error, extra = {}) => ({
  ok: false,
  status,
  body: { error, status, ...extra },
});

const cleanText = value =>
  typeof value === 'string'
    ? value
        .replace(/\r\n?/g, '\n')
        // Control characters other than line breaks and tabs never belong in a note, nor do
        // the C1 controls or the invisible direction overrides that can make a note read
        // differently from what was typed (finding 18).
        // eslint-disable-next-line no-control-regex
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, '')
        .replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '')
        .trim()
    : '';

/**
 * Validate the request body. Only the trusted fields are read (id, action, checklist, reason,
 * note, and the review-page fingerprint for approve); anything else is ignored.
 *
 * @param {Object} body
 * @returns {{ok: true, request: Object}|{ok: false, status: number, body: Object}}
 */
const validateActionRequest = body => {
  const b = body && typeof body === 'object' ? body : {};
  const { userId, action } = b;
  if (!isValidUserId(userId) || !ACTIONS.includes(action)) {
    return fail(400, 'invalid-request');
  }
  if (b.checklist !== undefined && !Array.isArray(b.checklist)) {
    return fail(400, 'invalid-request');
  }
  if (b.reason !== undefined && b.reason !== null && typeof b.reason !== 'string') {
    return fail(400, 'invalid-request');
  }
  if (b.note !== undefined && b.note !== null && typeof b.note !== 'string') {
    return fail(400, 'invalid-request');
  }
  if (
    b.fingerprint !== undefined &&
    b.fingerprint !== null &&
    (typeof b.fingerprint !== 'string' || b.fingerprint.length > FINGERPRINT_MAX)
  ) {
    return fail(400, 'invalid-request');
  }
  const checklist = Array.from(
    new Set((b.checklist || []).filter(v => typeof v === 'string' && v.length <= 64))
  );
  return {
    ok: true,
    request: {
      userId: userId.toLowerCase(),
      action,
      checklist,
      reason: typeof b.reason === 'string' ? b.reason : null,
      note: cleanText(b.note),
      fingerprint: typeof b.fingerprint === 'string' ? b.fingerprint : null,
    },
  };
};

/**
 * The checklist a person must pass, by kind (company vs sole trader for clients).
 * @param {string} kind
 * @param {string|null} businessType
 * @returns {Array<string>}
 */
const getRequiredChecklist = (kind, businessType) =>
  kind === KIND_CLIENT
    ? businessType === BUSINESS_TYPE_SOLE_TRADER
      ? CHECKLISTS.soleTrader
      : CHECKLISTS.company
    : CHECKLISTS.model;

/**
 * Is every required item ticked?
 * @param {Array<string>} ticked
 * @param {Array<string>} required
 * @returns {boolean}
 */
const isChecklistComplete = (ticked, required) =>
  required.length > 0 && required.every(id => (ticked || []).includes(id));

// ================ Reading the target (server-side, immediately before writing) ================ //

const getEffectiveRights = (user, permissionSet) =>
  permissionSet?.attributes?.initiateTransactions ||
  user?.attributes?.permissions?.initiateTransactions ||
  null;

/**
 * Re-read the person through the Integration API. Resolves null when they do not exist.
 *
 * @param {Object} integrationSdk
 * @param {string} userId
 * @returns {Promise<Object|null>} { user, kind, listing, businessType, rights, stripeAccountId }
 */
const loadTarget = (integrationSdk, userId) =>
  integrationSdk.users
    // The same include and photo variants as the review page, so the fingerprint sees the
    // profile photo (PC-19) and the approve can tell whether it could be loaded (Fable 2).
    .show({ id: userId, include: REVIEW_USER_INCLUDE, 'fields.image': REVIEW_USER_IMAGE_FIELDS })
    .catch(e => {
      if ((e?.status || e?.statusCode) === 404) {
        return null;
      }
      throw e;
    })
    .then(userRes => {
      const user = userRes?.data?.data;
      if (!user) {
        return null;
      }
      const included = indexIncluded(userRes?.data?.included);
      const permissionSetId = user.relationships?.effectivePermissionSet?.data?.id?.uuid;
      const permissionSet = permissionSetId
        ? included.get(`permissionSet/${permissionSetId}`)
        : null;
      // Images included so the approve fingerprint sees the photos (finding 6).
      return integrationSdk.listings
        .query({ authorId: userId, include: ['images'] })
        .then(listingRes => {
          const listing = pickSubmittedModelListing(listingRes?.data?.data);
          const profile = user.attributes?.profile || {};
          const isClient = profile.publicData?.userType === KIND_CLIENT;
          const kind = listing
            ? KIND_MODEL
            : isClient && hasSubmittedBusinessDetails(user)
            ? KIND_CLIENT
            : null;
          return {
            user,
            kind,
            listing,
            businessType: profile.protectedData?.business_type || null,
            rights: getEffectiveRights(user, permissionSet),
            // RT-FB-03 Fable 1: ONLY the user's own Stripe relationship, never the listing
            // stamp (author-writable). This id drives the age check and going live.
            stripeAccountId: listing ? getOwnStripeAccountId(user, included) : null,
            // PC-19 Fable 2: none | shown | unreadable | not-read
            photoState: getProfilePhoto(user, included).state,
          };
        });
    });

// ================ The rules (pure) ================ //

// Finding 4: a verified ID showing the person is UNDER 18 means they can never be approved. The
// metadata flag is sticky and never cleared by code; it is written by stripeIdentity.js
// (clients) and modelVisibility.recordModelAgeOutcome (models, RT-FB-03).
const AGE_CHECK_FAILED_METADATA_KEY = 'age_check_failed';

/**
 * RT-FB-03: the model 18+ check at approve time. `target.modelAgeStatus` is read fresh from the
 * model's Stripe Connect account immediately before planning (attachModelAgeStatus in
 * applyReviewAction; the DOB is reduced to a status word and never leaves
 * stripeConnectStatus.js). Under 18 refuses approve, as for clients: Stripe-verified
 * ('under-18', also flagged permanently) or self-declared ('under-18-unverified', not flagged,
 * so the refusal lasts only while the account shows under 18; Fable finding 2).
 *
 * A model whose age cannot be read yet (no Stripe account, KYC unfinished, Stripe unreadable)
 * is NOT refused here: approve is Gate A, and they cannot go live until the 18+ check passes
 * (computeModelVerified fails closed), so the approval alone grants nothing.
 *
 * @param {Object} target - from loadTarget (+ modelAgeStatus)
 * @returns {boolean}
 */
const modelAgeCheckFailed = target => isUnder18Status(target?.modelAgeStatus);

/**
 * Has an ID check shown this person is under 18?
 * @param {Object} target - from loadTarget
 * @returns {boolean}
 */
const hasFailedAgeCheck = target => {
  const metadata = target?.user?.attributes?.profile?.metadata || {};
  if (metadata[AGE_CHECK_FAILED_METADATA_KEY] === true) {
    return true;
  }
  return target?.kind === KIND_MODEL ? modelAgeCheckFailed(target) : false;
};

/**
 * Can the profile photo be approved as read: either there is none, or there is one the review
 * page could show? A photo that could not be loaded, or a read without the relationship, cannot.
 * @param {Object} target - from loadTarget
 * @returns {boolean}
 */
const isProfilePhotoApprovable = target =>
  target?.photoState === PROFILE_PHOTO_NONE || target?.photoState === PROFILE_PHOTO_SHOWN;

/**
 * Decide what to do. Pure: no I/O.
 *
 * @param {Object} params
 * @param {Object} params.request - from validateActionRequest
 * @param {Object} params.access - { userId, isAdmin }
 * @param {Object|null} params.target - from loadTarget
 * @param {boolean} [params.caseStoreReady]
 * @returns {{ok: true, already: boolean, rejectionReason?: string}|{ok: false, status, body}}
 */
const planAction = ({ request, access, target, caseStoreReady = true }) => {
  const { action, checklist, reason, note } = request;
  if (request.userId === String(access?.userId || '').toLowerCase()) {
    return fail(403, 'own-account');
  }
  if (action === ACTION_REOPEN && access?.isAdmin !== true) {
    return fail(403, 'admin-only');
  }
  const user = target?.user;
  if (!user || !target.kind || isBlockedUser(user) || isStaffUser(user)) {
    return fail(409, 'not-reviewable');
  }
  const held = isReviewHeld(user);
  const decision = getReviewDecision(user); // null while held

  if (action === ACTION_APPROVE) {
    if (held) {
      return fail(409, 'flag-open');
    }
    if (decision === REVIEW_DECISION_DECLINED) {
      return fail(409, 'already-decided', { decision });
    }
    // Before the idempotent retry too, so a re-sent approve never grants rights to them either.
    if (hasFailedAgeCheck(target)) {
      return fail(409, 'age-check-failed');
    }
    // PC-19 Fable 2: "Profile photo is appropriate" means nothing if the photo could not be
    // loaded, or if the read could not say whether there is one. Only "no photo" and "a photo
    // the page could show" can be approved; anything else (missing included) fails closed.
    // Fable 5: the same for a model's avatar, which the model review page now shows.
    if (!isProfilePhotoApprovable(target)) {
      return fail(409, 'photo-unreadable');
    }
    // Finding 14: the whole checklist, ticked afresh, even for a re-sent approve on someone
    // already approved (which re-grants booking rights / re-runs going live).
    if (!isChecklistComplete(checklist, getRequiredChecklist(target.kind, target.businessType))) {
      return fail(400, 'checklist-incomplete');
    }
    // Finding 6, "approve what you saw": the fingerprint the review page was loaded with must
    // match the profile as it is now, re-read immediately before writing. Missing = mismatch.
    const current = computeReviewFingerprint({
      kind: target.kind,
      user,
      listing: target.listing,
    });
    if (!request.fingerprint || request.fingerprint !== current) {
      return fail(409, 'profile-changed');
    }
    if (decision === REVIEW_DECISION_APPROVED) {
      return { ok: true, already: true };
    }
    return { ok: true, already: false };
  }

  if (action === ACTION_DECLINE) {
    if (held) {
      return fail(409, 'flag-open');
    }
    if (decision === REVIEW_DECISION_APPROVED) {
      return fail(409, 'already-decided', { decision });
    }
    if (decision === REVIEW_DECISION_DECLINED) {
      return { ok: true, already: true };
    }
    if (!isDeclineReason(target.kind, reason)) {
      return fail(400, 'invalid-reason');
    }
    if (note.length > DECLINE_NOTE_MAX) {
      return fail(400, 'note-too-long');
    }
    if (DECLINE_REASONS_NEEDING_NOTE.includes(reason) && !note) {
      return fail(400, 'note-required');
    }
    // The decline text is signed (finding 10); without a usable key, decline nothing.
    if (!caseStoreReady) {
      return fail(503, 'not-configured');
    }
    return {
      ok: true,
      already: false,
      rejectionReason: buildRejectionReasonText(target.kind, reason, note),
    };
  }

  if (action === ACTION_FLAG) {
    if (decision === REVIEW_DECISION_DECLINED) {
      return fail(409, 'declined');
    }
    if (held) {
      return { ok: true, already: true };
    }
    if (!FLAG_CATEGORIES.includes(reason)) {
      return fail(400, 'invalid-reason');
    }
    if (!note) {
      return fail(400, 'note-required');
    }
    if (note.length > FLAG_NOTE_MAX) {
      return fail(400, 'note-too-long');
    }
    if (!caseStoreReady) {
      return fail(503, 'not-configured');
    }
    return { ok: true, already: false };
  }

  // Reopen (admins only, checked above).
  if (held) {
    return fail(409, 'flag-open');
  }
  return { ok: true, already: decision === null };
};

// ================ Payloads (pure; pinned by tests) ================ //

const sanitiseLog = existing =>
  (Array.isArray(existing) ? existing : []).filter(
    e =>
      e &&
      typeof e === 'object' &&
      typeof e.at === 'string' &&
      (LOG_ACTIONS.includes(e.action) || LOG_ACTIONS.includes(e.decision))
  );

/**
 * The public history with one more entry (ids and times only, never a note), newest last,
 * capped at 20.
 * @param {Array} existing
 * @param {{action: string, at: string, by: string}} entry
 * @returns {Array}
 */
const appendReviewLog = (existing, entry) =>
  [...sanitiseLog(existing), entry].slice(-REVIEW_LOG_MAX);

const existingLogOf = user => user?.attributes?.profile?.metadata?.[REVIEW_LOG_METADATA_KEY];

const auditFields = ({ user, reviewerId, nowIso, logAction }) => ({
  [REVIEWED_AT_METADATA_KEY]: nowIso,
  [REVIEWED_BY_METADATA_KEY]: reviewerId,
  [REVIEW_LOG_METADATA_KEY]: appendReviewLog(existingLogOf(user), {
    action: logAction,
    at: nowIso,
    by: reviewerId,
  }),
});

/**
 * The approve write. `user` is the approve re-read (REVIEW_USER_INCLUDE), so the stored photo id
 * is the one the fingerprint and the photo check just accepted.
 * @param {Object} params - { user, reviewerId, nowIso }
 * @returns {Object} users.updateProfile params
 */
const buildApproveUpdate = ({ user, reviewerId, nowIso }) => ({
  id: user.id.uuid,
  metadata: {
    [REVIEW_DECISION_METADATA_KEY]: REVIEW_DECISION_APPROVED,
    [REJECTION_REASON_MAC_METADATA_KEY]: null,
    [REVIEW_APPROVED_PHOTO_ID_METADATA_KEY]: getProfileImageId(user),
    ...auditFields({ user, reviewerId, nowIso, logAction: LOG_APPROVED }),
  },
  privateData: { [REJECTION_REASON_PRIVATE_DATA_KEY]: null },
});

/**
 * The text goes to privateData (where the person's status page reads it); the HMACs that prove
 * it is what the reviewer wrote go to operator-only metadata (finding 10).
 * @param {Object} params - { user, reviewerId, nowIso, rejectionReason, rejectionReasonMac }
 * @returns {Object} users.updateProfile params
 */
const buildDeclineUpdate = ({ user, reviewerId, nowIso, rejectionReason, rejectionReasonMac }) => ({
  id: user.id.uuid,
  metadata: {
    [REVIEW_DECISION_METADATA_KEY]: REVIEW_DECISION_DECLINED,
    [REJECTION_REASON_MAC_METADATA_KEY]: rejectionReasonMac,
    ...auditFields({ user, reviewerId, nowIso, logAction: LOG_DECLINED }),
  },
  privateData: { [REJECTION_REASON_PRIVATE_DATA_KEY]: rejectionReason },
});

/**
 * A flag writes only the neutral hold, the sealed case record, and clears the decision (the
 * case record keeps what it was). No reviewer id, time or log entry goes into public data.
 * @param {Object} params - { user, sealedCase }
 * @returns {Object} users.updateProfile params
 */
const buildFlagUpdate = ({ user, sealedCase }) => ({
  id: user.id.uuid,
  metadata: {
    [REVIEW_HOLD_METADATA_KEY]: true,
    [CASE_METADATA_KEY]: sealedCase,
    [REVIEW_DECISION_METADATA_KEY]: null,
  },
});

/**
 * Reopen: no decision (back to the queue), re-stamped as queued now, and the emailed stamp
 * cleared so the next decision is emailed. No email is sent by the reopen itself.
 * @param {Object} params - { user, reviewerId, nowIso }
 * @returns {Object} users.updateProfile params
 */
const buildReopenUpdate = ({ user, reviewerId, nowIso }) => ({
  id: user.id.uuid,
  metadata: {
    [REVIEW_DECISION_METADATA_KEY]: null,
    [REVIEW_DECISION_EMAILED_METADATA_KEY]: null,
    [REVIEW_QUEUED_AT_METADATA_KEY]: nowIso,
    [REJECTION_REASON_MAC_METADATA_KEY]: null,
    ...auditFields({ user, reviewerId, nowIso, logAction: LOG_REOPENED }),
  },
});

// ================ Clearing a hold (finding 1) ================ //

/**
 * The metadata to write when a hold is cleared. The ONLY way code may clear a hold (stage 2b's
 * case close will use it): it insists on an EXPLICIT review decision in the same write, because
 * a decision written while the person was held (e.g. an approve that raced a flag) is hidden by
 * the hold and would otherwise silently reappear the moment the hold is removed.
 *
 * @param {('approved'|'declined'|null)} decision - required; null = back to the queue
 * @returns {Object} metadata for users.updateProfile
 * @throws {Error} when the decision is missing or not one of the three values
 */
const buildClearHoldMetadata = decision => {
  if (
    decision !== null &&
    decision !== REVIEW_DECISION_APPROVED &&
    decision !== REVIEW_DECISION_DECLINED
  ) {
    throw new Error('Clearing a review hold needs an explicit reviewDecision');
  }
  return {
    [REVIEW_HOLD_METADATA_KEY]: null,
    [CASE_METADATA_KEY]: null,
    [REVIEW_DECISION_METADATA_KEY]: decision,
  };
};

// ================ Steps ================ //

const setRights = (integrationSdk, target, value) => {
  if (target.rights === value) {
    return Promise.resolve({ changed: false });
  }
  return integrationSdk.users
    .updatePermissions({ id: target.user.id.uuid, initiateTransactions: value })
    .then(() => ({ changed: true }));
};

const reconcileOk = result => result && result.why !== 'error' && result.why !== 'not-configured';

/**
 * Does this (freshly read) person hold an approval right now? A hold, a ban or a deletion means
 * no, whatever is stored (getReviewDecision is null while held).
 * @param {Object} user
 * @returns {boolean}
 */
const isApprovedNow = user =>
  !!user && !isBlockedUser(user) && getReviewDecision(user) === REVIEW_DECISION_APPROVED;

const changedDuringAction = () => ({
  status: 409,
  body: { error: 'changed-during-action', status: 409, written: true },
});

/**
 * Apply one review action. Never throws; resolves { status, body } for the endpoint.
 *
 * CONCURRENCY (finding 1): the whole action runs inside a per-user in-process lock
 * (userLock.js), so two reviewers acting on the same person run one after the other and the
 * second starts from a fresh read (e.g. an approve after a flag is refused with flag-open). We
 * run ONE Railway instance, so the lock covers every review action today. As a second line,
 * after every main write the person is RE-READ and access is decided from that fresh read:
 *   - approve grants rights / goes live only if getReviewDecision(fresh) is still 'approved',
 *     then re-reads once more; if the person is no longer approved at either read (a flag,
 *     reopen or Console change landed in between), it revokes rights and hides the profile
 *     and answers 409 changed-during-action.
 *   - decline, flag and reopen re-read after their write and make sure rights are denied and the
 *     profile hidden (unless the fresh read shows an approval made since, which they leave).
 * The 10-minute invariant sweep (reviewInvariants.js) is the third line.
 *
 * @param {Object} params
 * @param {Object} params.integrationSdk
 * @param {Object} params.access - from resolveReviewer ({ userId, isAdmin })
 * @param {Object} params.body - the request body
 * @param {Object} [params.deps] - injectable: reconcile, getStripeFlags, computeVerified,
 *   sendAlert, now (() => Date), env, newCaseId, onWritten, lock, listOpenTx
 * @returns {Promise<{status: number, body: Object}>}
 */
const applyReviewAction = ({ integrationSdk, access, body, deps = {} }) => {
  const {
    reconcile = reconcileModelListingVisibility,
    getStripeFlags = getStripeAccountFlags,
    computeVerified = computeModelVerified,
    sendAlert = sendSafeguardingAlert,
    now = () => new Date(),
    env = process.env,
    newCaseId,
    onWritten = () => {},
    lock = withUserLock,
    listOpenTx = listOpenTransactions,
    recordAge = recordModelAgeOutcome,
  } = deps;

  const validated = validateActionRequest(body);
  if (!validated.ok) {
    return Promise.resolve({ status: validated.status, body: validated.body });
  }
  const { request } = validated;
  const reviewerId = access?.userId;
  const ctx = { action: request.action, userId: request.userId, reviewerId };

  // Refusals that need nothing about the target: never read it for them.
  const early = planAction({ request, access, target: { user: null } });
  if (early.status === 403) {
    return Promise.resolve({ status: early.status, body: early.body });
  }

  const pending = [];
  const done = extra => {
    const complete = pending.length === 0;
    log.info('Review action applied', 'review-action-applied', {
      ...ctx,
      complete,
      pending,
    });
    return {
      status: 200,
      body: { ok: true, action: request.action, complete, pending, ...extra },
    };
  };

  const reload = () => loadTarget(integrationSdk, request.userId);

  // RT-FB-03: store the derived age outcome (booleans only; under 18 also alerts safety@ once).
  // Best-effort: recordModelAgeOutcome never rejects, but guard anyway so it cannot block.
  const recordModelAge = (target, ageStatus) =>
    Promise.resolve()
      .then(() =>
        recordAge({ userId: target.user.id.uuid, user: target.user, ageStatus, integrationSdk })
      )
      .then(
        r => {
          if (r?.written) {
            onWritten();
          }
          return r || null;
        },
        err => {
          log.error(err, 'review-action-age-record-failed', ctx);
          return null;
        }
      );

  // RT-FB-03: before planning a MODEL approve, read their age status fresh from Stripe so
  // planAction can refuse an under-18 model (modelAgeCheckFailed). null = could not read.
  const attachModelAgeStatus = target => {
    if (request.action !== ACTION_APPROVE || target?.kind !== KIND_MODEL || !target.user) {
      return Promise.resolve(target);
    }
    return Promise.resolve()
      .then(() => getStripeFlags(target.stripeAccountId))
      .then(flags => flags?.ageStatus || null, () => null)
      .then(modelAgeStatus =>
        recordModelAge(target, modelAgeStatus).then(() => ({ ...target, modelAgeStatus }))
      );
  };

  const reloadForPlan = () => reload().then(attachModelAgeStatus);

  const runLocked = () =>
    reloadForPlan().then(target => {
      const plan = planAction({
        request,
        access,
        target,
        caseStoreReady: isCaseStoreConfigured(env),
      });
      if (!plan.ok) {
        // RT-FB-03 Fable finding 5: an age refusal on a model also hides their profile (it may
        // be published from before the check existed). Best-effort; the sweep retries.
        if (plan.body?.error === 'age-check-failed' && target?.kind === KIND_MODEL) {
          return reconcile({
            userId: target.user.id.uuid,
            verified: false,
            reason: 'review-approve-age-refused',
          })
            .catch(err => log.error(err, 'review-age-refused-hide-failed', ctx))
            .then(() => ({ status: plan.status, body: plan.body }));
        }
        return { status: plan.status, body: plan.body };
      }
      const { user, kind } = target;
      const userId = user.id.uuid;
      const nowIso = now().toISOString();
      const { already } = plan;

      const writeProfile = params =>
        integrationSdk.users.updateProfile(params).then(res => {
          onWritten();
          return res;
        });

      // Fail-closed first step for every action that removes access.
      const revokeFirst = () =>
        setRights(integrationSdk, target, PERMISSION_DENY).then(
          r => {
            if (r.changed) {
              onWritten();
            }
            return true;
          },
          err => {
            log.error(err, 'review-action-revoke-failed', ctx);
            return false;
          }
        );

      const hideModel = () =>
        kind !== KIND_MODEL
          ? Promise.resolve()
          : reconcile({ userId, verified: false, reason: `review-${request.action}` }).then(r => {
              if (!reconcileOk(r)) {
                pending.push(STEP_PROFILE_VISIBILITY);
              }
            });

      // From a FRESH read: booking rights denied and (models) the profile hidden. A failed step
      // is reported in `pending` (and the invariant sweep retries it).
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
              log.error(err, 'review-action-revoke-failed', ctx);
              if (!pending.includes(STEP_TRANSACTION_RIGHTS)) {
                pending.push(STEP_TRANSACTION_RIGHTS);
              }
            }
          )
          .then(() => hideModel());
      };

      // After decline / flag / reopen: re-read, then make sure access is really gone.
      const settleRemoval = () =>
        reload().then(
          fresh => {
            if (fresh && isApprovedNow(fresh.user)) {
              // Approved again since our write (only possible from Console or another
              // instance): leave their decision alone, but say so loudly.
              log.error(
                new Error('Review state changed during a review action'),
                'review-action-state-changed',
                ctx
              );
              return null;
            }
            return enforceNoAccess(fresh);
          },
          err => {
            log.error(err, 'review-action-reread-failed', ctx);
            // Rights were already revoked before the write; hiding reads the listing itself.
            return hideModel();
          }
        );

      const mainWriteFailed = err => {
        log.error(err, 'review-action-write-failed', ctx);
        return {
          status: (err?.status || err?.statusCode) === 429 ? 503 : 502,
          body: { error: 'write-failed', status: 502, written: false },
        };
      };

      if (request.action === ACTION_APPROVE) {
        // Grant rights (clients) or reconcile visibility (models) from a FRESH read.
        const grant = fresh => {
          if (kind === KIND_CLIENT) {
            return setRights(integrationSdk, fresh, PERMISSION_ALLOW)
              .then(r => {
                if (r.changed) {
                  onWritten();
                }
              })
              .catch(err => {
                log.error(err, 'review-action-grant-failed', ctx);
                pending.push(STEP_TRANSACTION_RIGHTS);
              })
              .then(() => ({}));
          }
          // Model: goes live now only if Stripe is already complete AND (RT-FB-03) the
          // Stripe-verified DOB shows 18+ and they are not flagged under 18. Fails closed.
          const readFlags = Promise.resolve()
            .then(() => getStripeFlags(fresh.stripeAccountId))
            .catch(() => null); // a Stripe error never puts anyone live
          return readFlags.then(flags => {
            if (!flags) {
              return { live: false };
            }
            const ageStatus = flags.ageStatus || null;
            const computed = computeVerified({
              userState: fresh.user.attributes?.state,
              reviewDecision: getReviewDecision(fresh.user),
              stripeAccountData: flags,
              ageStatus,
              ageCheckFailed: hasModelAgeFlag(fresh.user),
            });
            // RT-FB-03 recheck (N2): the adult flag is needed if it is not already recorded.
            const adultWriteNeeded =
              ageStatus === AGE_STATUS_ADULT &&
              !hasModelAgeFlag(fresh.user) &&
              fresh.user.attributes?.profile?.metadata?.[AGE_VERIFIED_METADATA_KEY] !== true;
            // Record the adult flag BEFORE going live: providerVerifiedGate requires it. If a
            // needed write fails, the profile does not go live now (a later trigger retries).
            return recordModelAge(fresh, ageStatus).then(recorded => {
              const verified = computed && !(adultWriteNeeded && recorded?.written !== true);
              return reconcile({
                userId,
                verified,
                reason: 'review-approve',
                stripeAccountId: fresh.stripeAccountId,
              }).then(r => {
                if (!reconcileOk(r)) {
                  pending.push(STEP_PROFILE_VISIBILITY);
                }
                return { live: verified && reconcileOk(r) };
              });
            });
          });
        };

        const superseded = fresh => {
          log.error(
            new Error('Approve superseded: the person is no longer approved'),
            'review-approve-superseded',
            ctx
          );
          return enforceNoAccess(fresh).then(changedDuringAction);
        };

        const write = already
          ? Promise.resolve(true)
          : writeProfile(buildApproveUpdate({ user, reviewerId, nowIso })).then(() => true);
        return write.then(
          () =>
            reload().then(
              fresh => {
                if (!fresh || !isApprovedNow(fresh.user)) {
                  return superseded(fresh);
                }
                return grant(fresh).then(extra =>
                  reload().then(
                    verify => {
                      if (!verify || !isApprovedNow(verify.user)) {
                        return superseded(verify);
                      }
                      return done({ already, ...extra });
                    },
                    err => {
                      // Could not confirm; the invariant sweep re-checks within 10 minutes.
                      log.error(err, 'review-action-reread-failed', ctx);
                      return done({ already, ...extra });
                    }
                  )
                );
              },
              err => {
                // Fail closed: without a fresh read nothing is granted. Re-sending retries.
                log.error(err, 'review-action-reread-failed', ctx);
                pending.push(
                  kind === KIND_CLIENT ? STEP_TRANSACTION_RIGHTS : STEP_PROFILE_VISIBILITY
                );
                return done({ already });
              }
            ),
          err => mainWriteFailed(err)
        );
      }

      return revokeFirst().then(revoked => {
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

        if (request.action === ACTION_DECLINE) {
          const rejectionReasonMac = already
            ? null
            : buildDeclineSeal({
                userId,
                kind,
                reasonCode: request.reason,
                text: plan.rejectionReason,
                env,
              });
          if (!already && !rejectionReasonMac) {
            return { status: 503, body: { error: 'not-configured', status: 503 } };
          }
          const write = already
            ? Promise.resolve()
            : writeProfile(
                buildDeclineUpdate({
                  user,
                  reviewerId,
                  nowIso,
                  rejectionReason: plan.rejectionReason,
                  rejectionReasonMac,
                })
              );
          return write.then(() => settleRemoval().then(() => done({ already })), mainWriteFailed);
        }

        if (request.action === ACTION_REOPEN) {
          const write = already
            ? Promise.resolve()
            : writeProfile(buildReopenUpdate({ user, reviewerId, nowIso }));
          return write.then(() => settleRemoval().then(() => done({ already })), mainWriteFailed);
        }

        // Flag.
        if (already) {
          return settleRemoval().then(() => done({ already }));
        }
        let record;
        let sealedCase;
        try {
          record = buildOpenCaseRecord({
            userId,
            userType: kind,
            category: request.reason,
            note: request.note,
            flaggedBy: reviewerId,
            flaggedAt: nowIso,
            decisionBefore: getReviewDecision(user),
            ...(newCaseId ? { newId: newCaseId } : {}),
          });
          sealedCase = sealCase(record, userId, env);
        } catch (e) {
          log.error(e, 'review-action-seal-failed', ctx);
          return { status: 503, body: { error: 'not-configured', status: 503 } };
        }
        return writeProfile(buildFlagUpdate({ user, sealedCase })).then(
          () =>
            settleRemoval()
              // Finding 3: what is already under way (state and dates only) goes in the alert.
              .then(() => listOpenTx({ integrationSdk, userId }))
              .then(openTransactions =>
                sendAlert({
                  kind: 'review-flag',
                  userId,
                  userType: kind,
                  category: record.category,
                  note: record.note,
                  flaggedBy: reviewerId,
                  caseId: record.caseId,
                  openTransactions,
                })
              )
              .then(alertSent => {
                if (!alertSent) {
                  // Finding 9: the record has no alertSentAt, so the 10-minute cron re-sends it,
                  // and the review panel shows a red banner until then.
                  log.error(
                    new Error('[SAFETY] Review flag recorded but the safety@ alert was not sent'),
                    'review-flag-alert-not-sent',
                    { ...ctx, caseId: record.caseId }
                  );
                  return done({ already, alertSent: false });
                }
                // Record it in the sealed case. If this write fails, the cron re-sends (a
                // duplicate alert is better than none).
                return writeProfile(
                  buildAlertSentUpdate({ userId, record, sentAt: now().toISOString(), env })
                )
                  .catch(err => {
                    log.error(err, 'review-flag-alert-stamp-failed', {
                      ...ctx,
                      caseId: record.caseId,
                    });
                  })
                  .then(() => done({ already, alertSent: true }));
              }),
          mainWriteFailed
        );
      });
    });

  return lock(request.userId, runLocked).catch(err => {
    log.error(err, 'review-action-failed', ctx);
    const rateLimited = (err?.status || err?.statusCode) === 429;
    return {
      status: rateLimited ? 503 : 500,
      body: rateLimited
        ? { error: 'busy', status: 503 }
        : { error: 'review-action-failed', status: 500 },
    };
  });
};

module.exports = {
  ACTION_APPROVE,
  ACTION_DECLINE,
  ACTION_FLAG,
  ACTION_REOPEN,
  ACTIONS,
  CHECKLISTS,
  DECLINE_SENTENCES,
  DECLINE_REASONS,
  DECLINE_REASONS_NEEDING_NOTE,
  FLAG_CATEGORIES,
  DECLINE_NOTE_MAX,
  FLAG_NOTE_MAX,
  REVIEWED_AT_METADATA_KEY,
  REVIEWED_BY_METADATA_KEY,
  REVIEW_LOG_METADATA_KEY,
  REVIEW_QUEUED_AT_METADATA_KEY,
  REVIEW_APPROVED_PHOTO_ID_METADATA_KEY,
  REVIEW_LOG_MAX,
  STEP_TRANSACTION_RIGHTS,
  STEP_PROFILE_VISIBILITY,
  PERMISSION_ALLOW,
  PERMISSION_DENY,
  validateActionRequest,
  getRequiredChecklist,
  isChecklistComplete,
  buildRejectionReasonText,
  loadTarget,
  planAction,
  hasFailedAgeCheck,
  appendReviewLog,
  buildApproveUpdate,
  buildDeclineUpdate,
  buildFlagUpdate,
  buildReopenUpdate,
  buildClearHoldMetadata,
  isApprovedNow,
  applyReviewAction,
};
