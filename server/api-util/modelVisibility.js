/**
 * server/api-util/modelVisibility.js
 * ---------------------------------------------------------------------------
 * Account-status Step 2 — model listing visibility reconcile (SAFETY CORE).
 *
 * A model profile is DISCOVERABLE (in search) and BOOKABLE only when the account is
 * **Verified**, i.e. Gate A (manual review) is passed AND their Stripe Connect account can
 * both take charges and pay out (`charges_enabled` && `payouts_enabled`, Gate B). See
 * docs/specs/account-status-lifecycle.md §4/§6 and
 * account-status-step2-onboarding-and-visibility.md §3.
 *
 * GATE A (amendment 30/09/2026, see api-util/reviewDecision.js): with the account-status flag
 * ON, Gate A = user `active` AND the operator-set metadata `reviewDecision === 'approved'`.
 * With the flag OFF it stays the pre-amendment `active` check, unchanged.
 *
 * This module owns the mapping "Verified ⟺ listing published (visible)":
 *   - Verified   → publish the profile (pendingApproval → published, or reopen closed).
 *   - Not Verified → hide it (published → closed). The "drops out of Verified"
 *                    live-lapse guarantee (lifecycle §4).
 * The reconcile is IDEMPOTENT: it only issues a state transition when the current
 * listing state disagrees with the computed target; otherwise it is a no-op.
 *
 * WHY A SERVER RECONCILE (not manual Console publish): Sharetribe has no native
 * "quality-approved but hidden pending verification" listing state. So the operator
 * approves the USER (Gate A: metadata reviewDecision) and this function, not a human, owns
 * listing publish state, driven by the live Verified computation.
 *
 * ACCT → MODEL MAPPING (Connect webhook): the connected Stripe account id is stamped onto
 * the model's listing publicData (`pub_stripeAccountId`) during the own-session reconcile,
 * where the model is authenticated and we can read their account id. The Connect webhook
 * then resolves `acct_…` → model by querying that listing via the Integration API (which,
 * unlike the Marketplace API, can filter listings by publicData in any state). This removes
 * the earlier reliance on unconfirmed Stripe metadata (kept only as a last-resort fallback
 * for the narrow window before a model has ever loaded their dashboard).
 * RT-FB-03 Fable finding 1: the stamp is author-writable, so it only NOMINATES candidates. A
 * decision is taken only for the user whose own `stripeAccount` relationship equals the
 * event's account id (getOwnStripeAccountId); otherwise the webhook does nothing.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * ENV VARS NEIL MUST PROVIDE TO ACTIVATE (Railway + gitignored .env only — never
 * committed; this repo is public):
 *
 *   SHARETRIBE_INTEGRATION_CLIENT_ID / SHARETRIBE_INTEGRATION_CLIENT_SECRET
 *       Operator Integration API creds (already used by SAF-14/SAF-03). Presence of
 *       BOTH ACTIVATES the reconcile. Absent → the function is INACTIVE and fail-safe
 *       (returns a "not-configured" result + logs loudly, like residenceBoundary.js).
 *       It never crashes and never blocks the surrounding request.
 *
 *   STRIPE_CONNECT_WEBHOOK_SECRET
 *       Signing secret (whsec_...) for the Stripe Connect `account.updated` webhook
 *       endpoint (server/api/stripe-connect-webhook.js). Distinct from the Identity
 *       webhook secret. Absent → that webhook refuses every call (cannot verify
 *       authenticity); the authenticated own-session reconcile still works.
 *
 * RT-FB-03 18+ CONDITION: Verified additionally requires the model's age status to be 'adult':
 * the Connect account's individual has been VERIFIED by Stripe
 * (`individual.verification.status === 'verified'`) and `individual.dob` shows 18+ on today's
 * UK date (ageCheck.getConnectAccountAgeStatus). FAILS CLOSED: no `individual` (e.g. a
 * company account), no/invalid DOB, KYC not verified, under 18, or Stripe unreadable => not
 * Verified => never published. A model already flagged `age_check_failed` (sticky) stays not
 * Verified even if a later read looks adult (held for the operator, as for clients).
 * SNAPSHOTS MAY ONLY HIDE (Fable finding 4): the signed Connect `account.updated` event and
 * Sharetribe's denormalised `stripeAccountData` can be stale or arrive out of order, so they
 * only decide whether to read; any publish or derived-flag write follows a FRESH read of the
 * user's own account (stripeConnectStatus.getStripeAccountFlags; assessModelForReconcile).
 *
 * DOB HANDLING (DPIA): the DOB is read in memory only and reduced to a status word. Only
 * derived booleans are stored on the user's metadata (recordModelAgeOutcome):
 *   age_verified_18plus  true once a Stripe-verified DOB has shown 18+ (age only increases);
 *                        set false only by an under-18 result. providerVerifiedGate requires it.
 *   age_check_failed     true (sticky, never cleared by code) once a DOB has shown under 18.
 *                        The review tool refuses to approve; safety@ is emailed once.
 *   age_checked_at       when either of the above was written.
 *
 * NOTE ON THE VERIFIED PREDICATE: the client computes the same thing via
 * src/util/accountStatus.js (isStripeAccountComplete + the age flag + the review decision).
 * That module is ES-module frontend code and cannot be `require`d from this CommonJS server
 * runtime, so the Stripe check is mirrored here and Gate A comes from
 * api-util/reviewDecision.js. Keep them in lockstep if the definition ever changes.
 *
 * ⚠️ TEST MARKETPLACE ONLY (ndstealth1-test). Reconcile issues Integration-API writes
 * at runtime — that is the feature; no manual flex-cli/Console writes are involved.
 */

const flexIntegrationSdk = require('sharetribe-flex-integration-sdk');
const stripeIdentity = require('./stripeIdentity');
const { isGateAPassed, getReviewDecision } = require('./reviewDecision');
const {
  getConnectAccountAgeStatus,
  AGE_STATUS_ADULT,
  AGE_STATUS_UNDER_18,
  AGE_STATUS_UNDER_18_UNVERIFIED,
  AGE_STATUS_STRIPE_ERROR,
  isUnder18Status,
} = require('./ageCheck');
const { getStripeAccountFlags } = require('./stripeConnectStatus');
const {
  sendSafeguardingAlert,
  ALERT_UNDER_18,
  ALERT_UNDER_18_UNVERIFIED,
  ALERT_HELD,
} = require('./safeguardingAlert');
const log = require('../log');

// RT-FB-03 derived metadata (booleans + a timestamp only; never the DOB).
const AGE_VERIFIED_METADATA_KEY = 'age_verified_18plus';
const AGE_CHECK_FAILED_METADATA_KEY = 'age_check_failed';
const AGE_CHECKED_AT_METADATA_KEY = 'age_checked_at';
// When the safety@ alert for a sticky (Stripe-verified) under-18 flag was accepted (Fable
// finding 6). Missing while age_check_failed is true = the alert is re-sent (any trigger, and
// the 10-minute invariant sweep). Shared with clients (stripeIdentity.js).
const AGE_ALERT_SENT_AT_METADATA_KEY = 'age_alert_sent_at';
// When the "self-declared, unverified under 18" alert was sent (dedupes it; not a block).
const AGE_UNVERIFIED_ALERT_AT_METADATA_KEY = 'age_unverified_under18_alerted_at';
// RT-FB-03 recheck (Fable finding 7, code half): when the safety@ "held" alert was accepted for a
// model flagged under 18 whose Stripe account now shows an adult. Sent once per model; missing =
// the next trigger tries again.
const AGE_HELD_ALERT_SENT_AT_METADATA_KEY = 'age_held_alert_sent_at';
// RT-FB-03 recheck (N1): LISTING metadata (operator-only; the model cannot write or clear it)
// stamped when the 18+ check closes a published profile (the invariant sweep or the backfill).
// It is the only evidence that a closed listing was closed BY THE AGE CHECK rather than by the
// model, a reviewer or a Stripe lapse, so the backfill re-opens only listings that carry it (and
// then only if the model is otherwise eligible). Cleared whenever a reconcile publishes the
// listing again.
const LISTING_AGE_CLOSED_AT_METADATA_KEY = 'ageCheckClosedAt';

const MODEL_LISTING_TYPE = 'model-profile';
const MODEL_USER_TYPE = 'model';

// Sharetribe listing states (mirrors src/util/types.js — kept local to avoid importing
// frontend ESM into this CJS runtime).
const LISTING_STATE_DRAFT = 'draft';
const LISTING_STATE_PENDING_APPROVAL = 'pendingApproval';
const LISTING_STATE_PUBLISHED = 'published';
const LISTING_STATE_CLOSED = 'closed';

const getConnectWebhookSecret = () => process.env.STRIPE_CONNECT_WEBHOOK_SECRET;

/**
 * Whether the reconcile feature is configured (operator Integration creds present).
 * When false the whole reconcile is inactive and fail-safe.
 * @returns {boolean}
 */
const isConfigured = () =>
  !!(
    process.env.SHARETRIBE_INTEGRATION_CLIENT_ID && process.env.SHARETRIBE_INTEGRATION_CLIENT_SECRET
  );

/**
 * Whether the Connect webhook can verify signatures (signing secret present).
 * @returns {boolean}
 */
const isConnectWebhookConfigured = () => !!getConnectWebhookSecret();

// Lazily create a single Integration SDK instance (only if operator creds exist).
let integrationSdkInstance = null;
let integrationSdkResolved = false;
const getIntegrationSdk = () => {
  if (integrationSdkResolved) {
    return integrationSdkInstance;
  }
  integrationSdkResolved = true;
  const clientId = process.env.SHARETRIBE_INTEGRATION_CLIENT_ID;
  const clientSecret = process.env.SHARETRIBE_INTEGRATION_CLIENT_SECRET;
  if (clientId && clientSecret) {
    integrationSdkInstance = flexIntegrationSdk.createInstance({ clientId, clientSecret });
  }
  return integrationSdkInstance;
};

const getMetadata = user => user?.attributes?.profile?.metadata || {};

/**
 * RT-FB-03: has this user been flagged under 18 before (sticky metadata)?
 * @param {Object} user - a Sharetribe user entity
 * @returns {boolean}
 */
const hasFailedAgeCheck = user => getMetadata(user)[AGE_CHECK_FAILED_METADATA_KEY] === true;

/**
 * The Verified assessment for a model, with its parts (for logging). See computeModelVerified.
 *
 * @param {Object} params - as computeModelVerified
 * @returns {{verified: boolean, gateA: boolean, stripeComplete: boolean, ageStatus: string,
 *   held: boolean}}
 */
const assessModelVerified = ({
  userState,
  reviewDecision,
  stripeAccountData,
  flowEnabled,
  ageStatus,
  ageCheckFailed = false,
  now,
} = {}) => {
  const gateA = isGateAPassed({
    userState,
    reviewDecision,
    ...(flowEnabled === undefined ? {} : { flowEnabled }),
  });
  const stripeComplete = !!(
    stripeAccountData &&
    stripeAccountData.charges_enabled === true &&
    stripeAccountData.payouts_enabled === true
  );
  const resolvedAgeStatus =
    ageStatus === undefined ? getConnectAccountAgeStatus(stripeAccountData, { now }) : ageStatus;
  const held = ageCheckFailed === true;
  const verified = gateA && stripeComplete && resolvedAgeStatus === AGE_STATUS_ADULT && !held;
  return { verified, gateA, stripeComplete, ageStatus: resolvedAgeStatus, held };
};

/**
 * The Verified predicate for a model (Gate A + Gate B + RT-FB-03 18+), from raw fields.
 * Mirrors src/util/accountStatus.js; see the module header note on why it is not shared.
 *
 * SAFETY: this decides whether a model is published (discoverable + bookable). Gate A comes
 * from reviewDecision.isGateAPassed: flag ON requires `active` AND reviewDecision ===
 * 'approved' (a Stripe-verified model with no decision, or a declined one, stays hidden);
 * flag OFF keeps the pre-amendment `active` check. Gate B: charges + payouts enabled. 18+:
 * the age status must be exactly 'adult' and the user must not carry `age_check_failed`.
 *
 * @param {Object} params
 * @param {string} [params.userState] - the Sharetribe user's state
 * @param {string|null} [params.reviewDecision] - the operator's review decision
 *   (reviewDecision.getReviewDecision(user)); required for Gate A when the flag is ON
 * @param {Object} [params.stripeAccountData] - the raw Stripe Account object
 *   (charges_enabled / payouts_enabled, and individual.dob / verification when ageStatus is
 *   not given)
 * @param {string} [params.ageStatus] - an age status already derived (readFreshStripeFlags or
 *   getStripeAccountFlags). When omitted it is derived from stripeAccountData. Anything other
 *   than 'adult' (including null) is not Verified.
 * @param {boolean} [params.ageCheckFailed] - the user's sticky under-18 flag
 * @param {boolean} [params.flowEnabled] - override the account-status flag (tests)
 * @param {Date} [params.now] - evaluation instant for the age check (tests)
 * @returns {boolean}
 */
const computeModelVerified = params => assessModelVerified(params).verified;

/**
 * RT-FB-03 Fable finding 4: a FRESH read of the model's own Connect account from Stripe (platform
 * key), reduced to { charges_enabled, payouts_enabled, ageStatus } by
 * stripeConnectStatus.getStripeAccountFlags. Resolves null on any failure (not configured,
 * network, 4xx/5xx), so the caller never publishes or records on a guess. Never throws.
 *
 * @param {Object} params
 * @param {string} [params.stripeAccountId] - the user's OWN acct_... (getOwnStripeAccountId)
 * @param {Function} [params.readFlags] - inject stripeConnectStatus.getStripeAccountFlags (tests)
 * @param {Date} [params.now]
 * @returns {Promise<{charges_enabled: boolean, payouts_enabled: boolean, ageStatus: string}|null>}
 */
const readFreshStripeFlags = ({ stripeAccountId, readFlags = getStripeAccountFlags, now } = {}) =>
  !stripeAccountId
    ? Promise.resolve(null)
    : Promise.resolve()
        .then(() => readFlags(stripeAccountId, { now }))
        .then(
          flags => (flags && typeof flags === 'object' && flags.ageStatus ? flags : null),
          () => null
        );

/**
 * RT-FB-03: log loudly when a model is held back by the 18+ check. "Age unconfirmed" is logged
 * only when everything else is in place, i.e. the age check is the sole reason they are hidden.
 * (Under 18 is logged by recordModelAgeOutcome.) Never logs the DOB.
 *
 * @param {Object} assessment - the result of assessModelVerified
 * @param {Object} ctx - log context ({ userId, reason })
 */
const logModelAgeBlock = (assessment, ctx = {}) => {
  const { ageStatus, gateA, stripeComplete, verified, held } = assessment || {};
  if (verified || !gateA || !stripeComplete) {
    return;
  }
  if (held) {
    log.error(
      new Error(
        'RT-FB-03 SAFEGUARDING: model previously flagged under 18 - HELD, NOT Verified. ' +
          'Operator review required (SAF-38).'
      ),
      'rtfb03-model-age-check-held',
      { ...ctx, ageStatus }
    );
    return;
  }
  if (!isUnder18Status(ageStatus)) {
    log.error(
      new Error('RT-FB-03: model could not be confirmed 18+ from Stripe - NOT Verified.'),
      'rtfb03-model-age-unconfirmed',
      { ...ctx, ageStatus }
    );
  }
};

/**
 * RT-FB-03: store the derived outcome of a model age check on the user's metadata (booleans and
 * a timestamp only; NEVER the DOB) and email safety@ the first time a model shows under 18.
 * Idempotent: writes only when something changes. Best-effort: never throws, never blocks.
 *
 *   'under-18' (Stripe-verified) → age_check_failed: true (sticky), age_verified_18plus: false;
 *                                  "verified" alert once
 *   'under-18-unverified'        → NO sticky flag; age_verified_18plus: false if it was true;
 *                                  "self-declared, unverified" alert once
 *                                  (age_unverified_under18_alerted_at stamped after it is sent)
 *   'adult'     → age_verified_18plus: true, unless the user is already flagged (held)
 *   anything else (dob-unavailable, kyc-unverified, stripe-error) → no write
 *
 * @param {Object} params
 * @param {string} params.userId
 * @param {Object} [params.user] - the user entity just read (its metadata decides "changed")
 * @param {string} params.ageStatus
 * @param {string} [params.source] - for the alert, e.g. 'Stripe Connect (model KYC)'
 * @param {Object} [params.integrationSdk] - inject (tests)
 * @param {Function} [params.alert] - inject sendSafeguardingAlert (tests)
 * @param {Date} [params.now]
 * @returns {Promise<{written: boolean, alerted: boolean}>}
 */
const recordModelAgeOutcome = ({
  userId,
  user,
  ageStatus,
  source = 'Stripe Connect (model KYC)',
  integrationSdk,
  alert = sendSafeguardingAlert,
  now,
} = {}) => {
  const metadata = getMetadata(user);
  const alreadyFailed = metadata[AGE_CHECK_FAILED_METADATA_KEY] === true;
  const alreadyAdult = metadata[AGE_VERIFIED_METADATA_KEY] === true;
  const nowIso = (now || new Date()).toISOString();

  let update = null;
  let alertKind = null;
  // Metadata key stamped once the alert has been accepted (so it is sent once, and retried
  // on the next trigger if it failed).
  let alertStampKey = null;
  const revokeAdult = () =>
    alreadyAdult
      ? { [AGE_VERIFIED_METADATA_KEY]: false, [AGE_CHECKED_AT_METADATA_KEY]: nowIso }
      : null;

  if (ageStatus === AGE_STATUS_UNDER_18) {
    // Stripe-VERIFIED under 18: sticky flag + "verified" alert (Fable finding 2).
    if (!alreadyFailed) {
      update = {
        [AGE_CHECK_FAILED_METADATA_KEY]: true,
        [AGE_VERIFIED_METADATA_KEY]: false,
        [AGE_CHECKED_AT_METADATA_KEY]: nowIso,
      };
      alertKind = ALERT_UNDER_18;
      alertStampKey = AGE_ALERT_SENT_AT_METADATA_KEY;
      log.error(
        new Error(
          'RT-FB-03 SAFEGUARDING: Stripe-verified Connect account shows this model is UNDER 18 ' +
            '- NOT Verified, profile kept hidden. Operator action required (SAF-38).'
        ),
        'rtfb03-model-under-18',
        { userId }
      );
    } else {
      update = revokeAdult();
      // Fable finding 6: flagged earlier but the alert never went - send it now.
      if (!metadata[AGE_ALERT_SENT_AT_METADATA_KEY]) {
        alertKind = ALERT_UNDER_18;
        alertStampKey = AGE_ALERT_SENT_AT_METADATA_KEY;
      }
    }
  } else if (ageStatus === AGE_STATUS_UNDER_18_UNVERIFIED) {
    // SELF-DECLARED under 18 (Stripe has not verified it): blocks (not 'adult'), but it is not
    // proof, so NO sticky flag. A "self-declared, unverified" alert, once per account.
    update = revokeAdult();
    if (!metadata[AGE_UNVERIFIED_ALERT_AT_METADATA_KEY]) {
      alertKind = ALERT_UNDER_18_UNVERIFIED;
      alertStampKey = AGE_UNVERIFIED_ALERT_AT_METADATA_KEY;
      log.error(
        new Error(
          'RT-FB-03: the self-declared (unverified) DOB on a model Stripe account shows under 18 ' +
            '- NOT Verified, profile kept hidden. Operator review (SAF-38).'
        ),
        'rtfb03-model-under-18-unverified',
        { userId }
      );
    }
  } else if (ageStatus === AGE_STATUS_ADULT && !alreadyFailed && !alreadyAdult) {
    update = { [AGE_VERIFIED_METADATA_KEY]: true, [AGE_CHECKED_AT_METADATA_KEY]: nowIso };
  }

  if (!userId || (!update && !alertKind)) {
    return Promise.resolve({ written: false, alerted: false });
  }
  const sdk = integrationSdk || getIntegrationSdk();
  const writeMetadata = (metadataUpdate, code) =>
    sdk
      ? Promise.resolve()
          .then(() => sdk.users.updateProfile({ id: userId, metadata: metadataUpdate }))
          .then(
            () => true,
            err => {
              log.error(err, code, { userId });
              return false;
            }
          )
      : Promise.resolve(false);
  // Order: the blocking flags first, then the alert, then the "alert sent" stamp.
  const write = update
    ? writeMetadata(update, 'rtfb03-model-age-write-failed')
    : Promise.resolve(false);
  return write.then(written => {
    if (!alertKind) {
      return { written, alerted: false };
    }
    return Promise.resolve()
      .then(() => alert({ kind: alertKind, userId, userType: MODEL_USER_TYPE, source }))
      .then(r => r !== false, () => false)
      .then(alerted =>
        alerted && alertStampKey
          ? writeMetadata({ [alertStampKey]: nowIso }, 'rtfb03-model-alert-stamp-failed').then(
              () => ({ written, alerted })
            )
          : { written, alerted }
      );
  });
};

/**
 * RT-FB-03 recheck (Fable finding 7, code half): a model flagged under 18 (sticky
 * age_check_failed) whose Stripe account now shows a VERIFIED ADULT is HELD (never Verified,
 * never published). Until now that was only logged. Email safety@ the existing "held" alert
 * (safeguardingAlert ALERT_HELD, as for clients in stripeIdentity.js), ONCE per model: the
 * `age_held_alert_sent_at` stamp is written only after Postmark accepts it, so a failed send is
 * retried on the next trigger.
 *
 * "Now shows an adult" comes from the snapshot the caller holds when it says so; otherwise from a
 * fresh read of the model's OWN account (only while no alert has been recorded, so a held model
 * costs at most one Stripe call per trigger until the alert is sent). This is a notification
 * only: it never changes Verified or the listing. Best-effort: never throws.
 *
 * @param {Object} params
 * @param {string} params.userId
 * @param {Object} params.user
 * @param {string} [params.snapshotAgeStatus] - the age status derived from the snapshot
 * @param {string} [params.stripeAccountId] - the user's OWN account id
 * @param {string} [params.reason] - log tag
 * @param {Object} [params.deps] - { readFlags, integrationSdk, alert, now } (tests)
 * @returns {Promise<{alerted: boolean, why?: string}>}
 */
const alertHeldModelOnce = ({
  userId,
  user,
  snapshotAgeStatus,
  stripeAccountId,
  reason,
  deps = {},
} = {}) => {
  const { readFlags, integrationSdk, alert = sendSafeguardingAlert, now } = deps;
  if (!userId || !hasFailedAgeCheck(user)) {
    return Promise.resolve({ alerted: false, why: 'not-held' });
  }
  if (getMetadata(user)[AGE_HELD_ALERT_SENT_AT_METADATA_KEY]) {
    return Promise.resolve({ alerted: false, why: 'already-sent' });
  }
  const adultNow =
    snapshotAgeStatus === AGE_STATUS_ADULT
      ? Promise.resolve(true)
      : readFreshStripeFlags({ stripeAccountId, ...(readFlags ? { readFlags } : {}), now }).then(
          flags => flags?.ageStatus === AGE_STATUS_ADULT
        );
  return adultNow
    .then(adult => {
      if (!adult) {
        return { alerted: false, why: 'not-adult' };
      }
      log.error(
        new Error(
          'RT-FB-03 SAFEGUARDING: a model flagged under 18 now shows a verified adult on Stripe - ' +
            'HELD, NOT Verified. safety@ alerted. Operator review required (SAF-38).'
        ),
        'rtfb03-model-held-adult',
        { userId, reason }
      );
      return Promise.resolve()
        .then(() =>
          alert({
            kind: ALERT_HELD,
            userId,
            userType: MODEL_USER_TYPE,
            source: 'Stripe Connect (model KYC)',
          })
        )
        .then(r => r !== false, () => false)
        .then(alerted => {
          if (!alerted) {
            return { alerted: false, why: 'send-failed' };
          }
          const sdk = integrationSdk || getIntegrationSdk();
          const stamp = sdk
            ? Promise.resolve()
                .then(() =>
                  sdk.users.updateProfile({
                    id: userId,
                    metadata: {
                      [AGE_HELD_ALERT_SENT_AT_METADATA_KEY]: (now || new Date()).toISOString(),
                    },
                  })
                )
                .catch(err => log.error(err, 'rtfb03-model-held-alert-stamp-failed', { userId }))
            : Promise.resolve();
          return stamp.then(() => ({ alerted: true }));
        });
    })
    .catch(err => {
      log.error(err, 'rtfb03-model-held-alert-failed', { userId });
      return { alerted: false, why: 'error' };
    });
};

/**
 * RT-FB-03: the one-stop model assessment used by every reconcile trigger. Never throws.
 *
 * SNAPSHOTS MAY ONLY HIDE (Fable finding 4). The account object the caller holds (a webhook
 * event, possibly stale or out of order, or Sharetribe's cached stripeAccountData) is used only
 * to decide whether a fresh read is worth making. Every publish and every derived-flag write is
 * based on a FRESH read of the user's OWN account from Stripe (readFreshStripeFlags):
 *   - snapshot shows Stripe incomplete (and not under 18), the user is held, or there is no own
 *     account id → not Verified (hide), no Stripe call, nothing recorded;
 *   - otherwise read Stripe now. Unreadable → not Verified, nothing recorded. Readable → record
 *     the outcome (adult flag / under-18 flags + alerts) and decide Verified from the fresh
 *     charges/payouts flags and age status.
 *
 * @param {Object} params
 * @param {string} params.userId
 * @param {Object} params.user - the user entity (state, metadata)
 * @param {Object} [params.stripeAccountData] - the raw Stripe Account object we hold (snapshot)
 * @param {string} [params.stripeAccountId] - the user's OWN account id (never a listing stamp)
 * @param {string} params.reason - log tag
 * @param {Object} [params.deps] - { readFlags, integrationSdk, alert, now } (tests)
 * @returns {Promise<Object>} an assessModelVerified result (+ fresh: boolean)
 */
const assessModelForReconcile = ({
  userId,
  user,
  stripeAccountData,
  stripeAccountId,
  reason,
  deps = {},
} = {}) => {
  const { readFlags, integrationSdk, alert, now } = deps;
  const base = {
    userState: user?.attributes?.state,
    reviewDecision: getReviewDecision(user),
    ageCheckFailed: hasFailedAgeCheck(user),
    now,
  };
  const snapshot = assessModelVerified({ ...base, stripeAccountData });
  const worthReading =
    !!stripeAccountId &&
    !snapshot.held &&
    (snapshot.stripeComplete || isUnder18Status(snapshot.ageStatus));

  const finish = assessment => {
    logModelAgeBlock(assessment, { userId, reason });
    return assessment;
  };

  if (!worthReading) {
    // The snapshot can only hide.
    const hidden = finish({ ...snapshot, verified: false, fresh: false });
    if (!snapshot.held) {
      return Promise.resolve(hidden);
    }
    // Fable finding 7 (code half): a held model now showing an adult alerts safety@, once.
    return alertHeldModelOnce({
      userId,
      user,
      snapshotAgeStatus: snapshot.ageStatus,
      stripeAccountId,
      reason,
      deps,
    }).then(({ alerted }) => ({ ...hidden, heldAlerted: alerted }));
  }
  return readFreshStripeFlags({ stripeAccountId, ...(readFlags ? { readFlags } : {}), now }).then(
    flags => {
      if (!flags) {
        return finish({
          ...snapshot,
          ageStatus: AGE_STATUS_STRIPE_ERROR,
          verified: false,
          fresh: false,
        });
      }
      const { ageStatus } = flags;
      // RT-FB-03 recheck (N2): the publish rule everywhere else (providerVerifiedGate, the
      // invariant sweep) needs age_verified_18plus === true. If that flag is not already set
      // and the write that sets it fails, publishing now would only be undone by the next
      // sweep, so treat it as not verified until a later trigger records the flag.
      const adultWriteNeeded =
        ageStatus === AGE_STATUS_ADULT &&
        !base.ageCheckFailed &&
        getMetadata(user)[AGE_VERIFIED_METADATA_KEY] !== true;
      return recordModelAgeOutcome({ userId, user, ageStatus, integrationSdk, alert, now }).then(
        recorded => {
          const assessment = assessModelVerified({ ...base, stripeAccountData: flags, ageStatus });
          if (adultWriteNeeded && recorded?.written !== true) {
            log.error(
              new Error(
                'RT-FB-03: could not record the 18+ flag for a model - NOT Verified this time.'
              ),
              'rtfb03-model-adult-flag-not-written',
              { userId, reason }
            );
            return finish({
              ...assessment,
              verified: false,
              adultFlagWriteFailed: true,
              fresh: true,
            });
          }
          return finish({ ...assessment, fresh: true });
        }
      );
    }
  );
};

// The listing publicData key that stores the connected Stripe account id. This is the
// DURABLE acct→listing link the Connect webhook uses to map an `acct_…` back to a model
// (queryable via the Integration API as `pub_stripeAccountId`), replacing the earlier
// unconfirmed Stripe-metadata guess. Stamped on the own-session reconcile (see
// stampStripeAccountId): the model is authenticated there and we can read their account id.
const STRIPE_ACCOUNT_ID_PUBLIC_DATA_KEY = 'stripeAccountId';

const pickModelListing = listings => {
  const arr = listings || [];
  // A model has a single model-profile listing; prefer that type, else the first.
  const modelListing = arr.find(l => l?.attributes?.publicData?.listingType === MODEL_LISTING_TYPE);
  return modelListing || arr[0] || null;
};

const getListingId = listing => listing?.id?.uuid || listing?.id || null;

/**
 * RT-FB-03 recheck (N1): was this listing closed by the 18+ check (marker present)?
 * @param {Object} listing - an Integration API listing (metadata is returned there)
 * @returns {boolean}
 */
const isListingAgeClosed = listing =>
  !!listing?.attributes?.metadata?.[LISTING_AGE_CLOSED_AT_METADATA_KEY];

/**
 * RT-FB-03 recheck (N1): stamp (or clear, with `at: null`) the "closed by the 18+ check" marker on
 * a listing's operator-only metadata. Best-effort: logs and resolves false on failure, never
 * throws. Failing to stamp leaves the listing closed with no marker, so it is simply never
 * re-opened by the backfill (the safe direction).
 * @param {Object} integrationSdk
 * @param {string} listingId
 * @param {string|null} at - ISO time, or null to clear
 * @param {Object} [ctx] - log context
 * @returns {Promise<boolean>}
 */
const setListingAgeClosedMarker = (integrationSdk, listingId, at, ctx = {}) =>
  !integrationSdk || !listingId
    ? Promise.resolve(false)
    : Promise.resolve()
        .then(() =>
          integrationSdk.listings.update({
            id: listingId,
            metadata: { [LISTING_AGE_CLOSED_AT_METADATA_KEY]: at },
          })
        )
        .then(
          () => true,
          err => {
            log.error(
              err,
              at ? 'rtfb03-age-closed-marker-failed' : 'rtfb03-age-closed-marker-clear-failed',
              { ...ctx, listingId }
            );
            return false;
          }
        );

/**
 * Find a user's model-profile listing via the Integration API (any state).
 * @param {Object} integrationSdk
 * @param {string} userId
 * @returns {Promise<Object|null>} the listing resource, or null if none
 */
const findModelListing = (integrationSdk, userId) =>
  integrationSdk.listings
    .query({ authorId: userId })
    .then(res => pickModelListing(res?.data?.data));

/**
 * RT-FB-03 recheck (Fable finding 9): does this user own a model-profile listing (any state)?
 * Read through the operator Integration API, so it does not depend on the user-writable
 * publicData.userType. This is the same test the review tool uses to treat someone as a model
 * (a submitted model-profile listing), and it is what a reconcile would act on anyway.
 *
 * @param {string} userId
 * @param {Object} [options]
 * @param {Object} [options.integrationSdk] - inject (tests)
 * @returns {Promise<boolean|null>} null when the Integration API is not configured; rejects on
 *   an API error (the caller decides)
 */
const hasModelProfileListing = (userId, { integrationSdk } = {}) => {
  const sdk = integrationSdk || getIntegrationSdk();
  if (!sdk || !userId) {
    return Promise.resolve(sdk ? false : null);
  }
  return sdk.listings
    .query({ authorId: userId })
    .then(res =>
      (res?.data?.data || []).some(
        l => l?.attributes?.publicData?.listingType === MODEL_LISTING_TYPE
      )
    );
};

/**
 * Find the model-profile listing carrying a given Stripe connected account id, via the
 * Integration API publicData filter (`pub_stripeAccountId`). The Integration API returns
 * listings in ALL states (draft/pendingApproval/published/closed), so this resolves the
 * model even while their listing is hidden. The author relationship id is present without
 * an `include`, so the caller can read `relationships.author.data.id.uuid`.
 *
 * @param {Object} integrationSdk
 * @param {string} stripeAccountId - the connected account id (acct_…)
 * @returns {Promise<Object|null>} the listing resource, or null if none
 */
const findListingByStripeAccountId = (integrationSdk, stripeAccountId) =>
  integrationSdk.listings
    .query({ [`pub_${STRIPE_ACCOUNT_ID_PUBLIC_DATA_KEY}`]: stripeAccountId })
    .then(res => pickModelListing(res?.data?.data));

/**
 * Idempotently stamp the connected Stripe account id onto a model's listing publicData —
 * the durable acct→listing link the Connect webhook resolves against. Only writes when the
 * id is missing or has changed; a match is a no-op. Best-effort: a stamp failure is logged
 * but never propagated (it must not block the visibility transition, e.g. hiding a lapse).
 *
 * @param {Object} integrationSdk
 * @param {Object} listing - the model's listing resource (already fetched)
 * @param {string} stripeAccountId - the connected account id (acct_…)
 * @param {Object} ctx - log context ({ userId, reason })
 * @returns {Promise<{stamped: boolean, why?: string}>}
 */
const stampStripeAccountId = (integrationSdk, listing, stripeAccountId, ctx = {}) => {
  if (!stripeAccountId) {
    return Promise.resolve({ stamped: false, why: 'no-acct-id' });
  }
  const listingId = getListingId(listing);
  const current = listing?.attributes?.publicData?.[STRIPE_ACCOUNT_ID_PUBLIC_DATA_KEY] || null;
  if (current === stripeAccountId) {
    return Promise.resolve({ stamped: false, why: 'already-stamped' });
  }
  return integrationSdk.listings
    .update({ id: listingId, publicData: { [STRIPE_ACCOUNT_ID_PUBLIC_DATA_KEY]: stripeAccountId } })
    .then(() => {
      log.info(
        'Account-status reconcile stamped stripeAccountId on listing',
        'acct-status-stamp-applied',
        { ...ctx, listingId, stripeAccountId }
      );
      return { stamped: true };
    })
    .catch(err => {
      log.error(err, 'acct-status-stamp-failed', { ...ctx, listingId });
      return { stamped: false, why: 'error' };
    });
};

/**
 * Decide the transition needed to make a listing's visibility match the Verified state.
 * Pure + idempotent: returns one of 'approve' | 'open' | 'close' | null (no-op).
 *
 * @param {string} listingState - current listing state
 * @param {boolean} verified - the computed Verified state
 * @returns {('approve'|'open'|'close'|null)}
 */
const decideTransition = (listingState, verified) => {
  if (verified) {
    if (listingState === LISTING_STATE_PENDING_APPROVAL) {
      return 'approve'; // quality-approved-and-verified → make visible
    }
    if (listingState === LISTING_STATE_CLOSED) {
      return 'open'; // was hidden by an earlier lapse → re-verified, restore
    }
    return null; // already published, or still a draft (nothing to publish yet)
  }
  // Not verified → must be hidden.
  if (listingState === LISTING_STATE_PUBLISHED) {
    return 'close'; // live-lapse guarantee: hide a no-longer-verified profile
  }
  return null; // pendingApproval/closed/draft are already not-visible
};

/**
 * Reconcile a model's listing visibility to their computed Verified state. Fail-safe,
 * env-gated, idempotent. NEVER throws — resolves to a result object the caller can log.
 *
 * @param {Object} params
 * @param {string} params.userId - the model's Sharetribe user id
 * @param {boolean} params.verified - the computed Verified state (caller computes it
 *   from an authoritative source: the model's own Stripe account on their session, or
 *   the Connect webhook's account object + a user-state lookup)
 * @param {string} [params.reason] - a short trigger tag for logs (e.g. 'own-session')
 * @param {string} [params.stripeAccountId] - the model's connected Stripe account id. When
 *   present it is stamped onto the listing's publicData (idempotently) so the Connect
 *   webhook can later map the account back to this model. Typically supplied by the
 *   own-session reconcile (the model is authenticated → we can read their account id).
 * @returns {Promise<Object>} { reconciled, action, listingId, from, to, reason, skipped, stamped }
 */
const reconcileModelListingVisibility = ({
  userId,
  verified,
  reason = 'unspecified',
  stripeAccountId = null,
} = {}) => {
  if (!userId) {
    return Promise.resolve({ reconciled: false, skipped: true, why: 'no-user-id', reason });
  }
  const integrationSdk = getIntegrationSdk();
  if (!integrationSdk) {
    // Inactive until provisioned. Fail-safe + loud log (mirrors SAF-14). We do NOT block
    // anything; the model simply stays hidden until reconcile is live — never the reverse.
    log.error(
      new Error('Account-status reconcile inactive: Integration credentials missing'),
      'acct-status-reconcile-inactive',
      { userId, reason }
    );
    return Promise.resolve({ reconciled: false, skipped: true, why: 'not-configured', reason });
  }

  return findModelListing(integrationSdk, userId)
    .then(listing => {
      if (!listing) {
        return { reconciled: false, skipped: true, why: 'no-listing', reason };
      }
      const listingId = getListingId(listing);
      const from = listing.attributes?.state;

      // Stamp the durable acct→listing link first (idempotent, best-effort). Doing it
      // before the transition means the mapping is in place even if the transition
      // errors — the webhook can then still resolve this model on a later event.
      return stampStripeAccountId(integrationSdk, listing, stripeAccountId, {
        userId,
        reason,
      }).then(stampResult => {
        const stamped = stampResult.stamped === true;
        const action = decideTransition(from, verified);

        if (!action) {
          // Already in the correct visibility state — idempotent no-op.
          return {
            reconciled: false,
            skipped: false,
            action: null,
            listingId,
            from,
            verified,
            reason,
            stamped,
          };
        }

        const opById = { id: listingId };
        const op =
          action === 'approve'
            ? integrationSdk.listings.approve(opById)
            : action === 'open'
            ? integrationSdk.listings.open(opById)
            : integrationSdk.listings.close(opById);

        return op.then(() => {
          const to = action === 'close' ? LISTING_STATE_CLOSED : LISTING_STATE_PUBLISHED;
          log.info(
            'Account-status reconcile applied a visibility change',
            'acct-status-reconcile-applied',
            { userId, listingId, action, from, to, verified, reason }
          );
          const result = {
            reconciled: true,
            action,
            listingId,
            from,
            to,
            verified,
            reason,
            stamped,
          };
          // RT-FB-03 recheck (N1): published again, so the "closed by the 18+ check" marker no
          // longer describes this listing. Clear it (best-effort) so a later close by the model
          // or a reviewer is never mistaken for an age close.
          return action !== 'close' && isListingAgeClosed(listing)
            ? setListingAgeClosedMarker(integrationSdk, listingId, null, { userId, reason }).then(
                () => result
              )
            : result;
        });
      });
    })
    .catch(err => {
      // Never let reconcile break the caller. Log loudly for the operator.
      log.error(err, 'acct-status-reconcile-failed', { userId, reason });
      return { reconciled: false, skipped: false, why: 'error', reason };
    });
};

/**
 * Verify a Stripe Connect webhook event using this module's OWN signing secret
 * (STRIPE_CONNECT_WEBHOOK_SECRET). Reuses the shared, tested signature verifier.
 *
 * @param {Buffer|string} rawBody
 * @param {string} signatureHeader
 * @returns {Object} the parsed Stripe event
 * @throws {Error} if the secret is missing or the signature is invalid
 */
const constructConnectWebhookEvent = (rawBody, signatureHeader) =>
  stripeIdentity.verifyStripeWebhookSignature(rawBody, signatureHeader, getConnectWebhookSecret());

// LAST-RESORT FALLBACK ONLY. The primary acct→user mapping is now the durable listing link
// (findListingByStripeAccountId, keyed on pub_stripeAccountId — stamped on the own-session
// reconcile). These candidate metadata keys are where a Sharetribe user id MIGHT ALSO live
// on the connected Stripe account, but it is NOT confirmed Sharetribe sets any of them; the
// listing lookup is authoritative. Kept only to cover the narrow window before a model has
// ever loaded their dashboard (so the listing is not yet stamped). On a miss the webhook
// logs loudly and acknowledges WITHOUT a write.
const USER_ID_METADATA_KEYS = ['sharetribe-user-id', 'sharetribeUserId', 'user_id', 'userId'];

/**
 * Best-effort resolution of a Sharetribe user id from a Connect `account.updated` event's
 * Stripe metadata. Fallback only — see resolveUserIdFromConnectEvent's callers.
 * @param {Object} event - the parsed Stripe event
 * @returns {string|null}
 */
const resolveUserIdFromConnectEvent = event => {
  const metadata = event?.data?.object?.metadata || {};
  for (const key of USER_ID_METADATA_KEYS) {
    if (metadata[key]) {
      return metadata[key];
    }
  }
  return null;
};

/**
 * The user's OWN connected Stripe account id, from their `stripeAccount` relationship in an
 * Integration API users.show/query response made with `include: ['stripeAccount']`. This is the
 * only account id trusted for an age or publish decision (RT-FB-03 Fable finding 1): the listing
 * stamp (`publicData.stripeAccountId`) is author-writable and publicly readable, so anyone could
 * copy another model's id onto their own listing.
 *
 * @param {Object} user - the user resource
 * @param {Array|Map} included - the response's `included` array (or an indexIncluded map)
 * @returns {string|null}
 */
const getOwnStripeAccountId = (user, included) => {
  const relId = user?.relationships?.stripeAccount?.data?.id?.uuid;
  if (!relId) {
    return null;
  }
  const entry =
    included instanceof Map
      ? included.get(`stripeAccount/${relId}`)
      : (included || []).find(e => e?.type === 'stripeAccount' && e?.id?.uuid === relId);
  return entry?.attributes?.stripeAccountId || null;
};

/**
 * Candidate user ids for a Connect account id: the authors of EVERY listing stamped with it
 * (two listings may claim one account), then the Stripe-metadata guess. Candidates only: each is
 * confirmed against the user's own Stripe relationship before anything is decided.
 *
 * @param {Object} integrationSdk
 * @param {Object} event - the parsed Stripe event
 * @param {string} accountId
 * @returns {Promise<Array<{userId: string, via: string}>>}
 */
const findConnectAccountCandidates = (integrationSdk, event, accountId) => {
  const fromMetadata = resolveUserIdFromConnectEvent(event);
  const withMetadata = list =>
    fromMetadata && !list.some(c => c.userId === fromMetadata)
      ? [...list, { userId: fromMetadata, via: 'metadata' }]
      : list;
  return integrationSdk.listings
    .query({ [`pub_${STRIPE_ACCOUNT_ID_PUBLIC_DATA_KEY}`]: accountId, include: ['author'] })
    .then(res => {
      const ids = [];
      (res?.data?.data || []).forEach(l => {
        const id = l?.relationships?.author?.data?.id?.uuid;
        if (id && !ids.includes(id)) {
          ids.push(id);
        }
      });
      return withMetadata(ids.map(userId => ({ userId, via: 'listing' })));
    })
    .catch(err => {
      log.error(err, 'acct-status-connect-listing-lookup-failed', { accountId });
      return withMetadata([]);
    });
};

/**
 * Resolve the Sharetribe user (model) who OWNS a Connect account. Every candidate (stamped
 * listing authors, then the metadata guess) is read with its own `stripeAccount` relationship,
 * and only a user whose own account id equals `accountId` is returned. No match = nobody (the
 * caller does nothing). Serial; never throws.
 *
 * @param {Object} integrationSdk
 * @param {Object} event - the parsed Stripe event
 * @param {string} accountId - the connected account id (acct_...), from the signed event
 * @returns {Promise<{userId: string|null, user?: Object, via?: string, rejected: number}>}
 */
const resolveUserForConnectAccount = (integrationSdk, event, accountId) => {
  if (!accountId) {
    return Promise.resolve({ userId: null, rejected: 0 });
  }
  return findConnectAccountCandidates(integrationSdk, event, accountId).then(candidates => {
    let rejected = 0;
    const tryNext = index => {
      if (index >= candidates.length) {
        return Promise.resolve({ userId: null, rejected });
      }
      const { userId, via } = candidates[index];
      return integrationSdk.users
        .show({ id: userId, include: ['stripeAccount'] })
        .then(res => {
          const user = res?.data?.data;
          if (getOwnStripeAccountId(user, res?.data?.included) === accountId) {
            return { userId, user, via, rejected };
          }
          rejected += 1;
          return tryNext(index + 1);
        })
        .catch(err => {
          log.error(err, 'acct-status-connect-user-lookup-failed', { userId });
          rejected += 1;
          return tryNext(index + 1);
        });
    };
    return tryNext(0);
  });
};

/**
 * Reconcile from a Connect `account.updated` event: find the user who OWNS the account (their
 * own Stripe relationship equals event.account; a listing stamp alone is never trusted), confirm
 * Gate A via the Integration API, run the 18+ check, and reconcile. Fail-safe; never throws.
 *
 * @param {Object} event - the parsed, signature-verified Stripe event
 * @returns {Promise<Object>} a reconcile result (or a skipped result)
 */
const reconcileFromConnectEvent = event => {
  const account = event?.data?.object || {};
  const accountId = event?.account || account?.id || null;

  const integrationSdk = getIntegrationSdk();
  if (!integrationSdk) {
    log.error(
      new Error('Account-status reconcile inactive: Integration credentials missing'),
      'acct-status-reconcile-inactive',
      { accountId, reason: 'connect-webhook' }
    );
    return Promise.resolve({ reconciled: false, skipped: true, why: 'not-configured' });
  }

  // RT-FB-03 Fable finding 1: map acct_... to the user who OWNS it. Listing stamps and Stripe
  // metadata only nominate candidates; each is confirmed against the user's own Stripe
  // relationship (users.show include stripeAccount). Gate A (state + review decision) comes from
  // that same authoritative read.
  return resolveUserForConnectAccount(integrationSdk, event, accountId).then(
    ({ userId, user, via, rejected }) => {
      if (!userId) {
        // Nobody whose own Stripe account is this one. Log loudly and do NOTHING: a listing
        // claiming someone else's account must never trigger a publish, hide or age write.
        log.error(
          new Error('Connect webhook: no user owns this Stripe account - no action taken'),
          rejected > 0 ? 'acct-status-connect-account-mismatch' : 'acct-status-connect-no-user',
          { accountId, rejected }
        );
        return { reconciled: false, skipped: true, why: 'no-user-mapping' };
      }
      // No publicData.userType check here: it is user-writable, and skipping on it would let
      // a model stop this webhook from hiding their listing when Stripe lapses. Whether there
      // is anything to reconcile is decided by the account having a model-profile listing
      // (findModelListing); a client has none, so it is a no-op ('no-listing').
      return assessModelForReconcile({
        userId,
        user,
        stripeAccountData: account,
        stripeAccountId: accountId,
        reason: `connect-webhook:${via}`,
        deps: { integrationSdk },
      })
        .then(({ verified }) =>
          // The stamp is a lookup hint and for display only; it is never trusted for a decision.
          reconcileModelListingVisibility({
            userId,
            verified,
            reason: `connect-webhook:${via}`,
            stripeAccountId: accountId,
          })
        )
        .catch(err => {
          log.error(err, 'acct-status-connect-reconcile-failed', { userId });
          return { reconciled: false, skipped: false, why: 'error' };
        });
    }
  );
};

module.exports = {
  isConfigured,
  isConnectWebhookConfigured,
  computeModelVerified,
  assessModelVerified,
  assessModelForReconcile,
  readFreshStripeFlags,
  recordModelAgeOutcome,
  alertHeldModelOnce,
  logModelAgeBlock,
  hasFailedAgeCheck,
  decideTransition,
  reconcileModelListingVisibility,
  reconcileFromConnectEvent,
  constructConnectWebhookEvent,
  resolveUserIdFromConnectEvent,
  resolveUserForConnectAccount,
  getOwnStripeAccountId,
  findListingByStripeAccountId,
  hasModelProfileListing,
  isListingAgeClosed,
  setListingAgeClosedMarker,
  stampStripeAccountId,
  MODEL_LISTING_TYPE,
  MODEL_USER_TYPE,
  STRIPE_ACCOUNT_ID_PUBLIC_DATA_KEY,
  AGE_VERIFIED_METADATA_KEY,
  AGE_CHECK_FAILED_METADATA_KEY,
  AGE_ALERT_SENT_AT_METADATA_KEY,
  AGE_HELD_ALERT_SENT_AT_METADATA_KEY,
  LISTING_AGE_CLOSED_AT_METADATA_KEY,
};
