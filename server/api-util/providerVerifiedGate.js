/**
 * server/api-util/providerVerifiedGate.js
 * ---------------------------------------------------------------------------
 * Account-status Step 2 — booking gate: a model (PROVIDER) must be Verified before a
 * real booking against them can initiate. Runs inside the privileged initiate
 * chokepoint (server/api/initiate-privileged.js) ALONGSIDE the SAF-14 residence filter
 * and the SAF-03 client-identity gate; all run before getTrustedSdk.
 *
 * WHY AN EXPLICIT CHECK: today a Stripe-incomplete provider's booking fails implicitly
 * at payment (destination charges require the provider's charges_enabled), which is an
 * opaque error. This gate blocks earlier with a clean, generic "not available" message.
 *
 * WHAT THIS GATE CAN ASSERT SERVER-SIDE (and what it layers with):
 *   - Gate A, read via the Integration API (api-util/reviewDecision.js isGateAPassed): with
 *     the account-status flag ON, provider user.state === 'active' AND the operator-set
 *     metadata reviewDecision === 'approved' (amendment 30/09/2026); with the flag OFF,
 *     user.state === 'active' only (unchanged).
 *   - RT-FB-03: metadata `age_verified_18plus === true` and `age_check_failed !== true`
 *     (derived booleans written by modelVisibility.recordModelAgeOutcome from the
 *     Stripe-verified DOB; the DOB itself is never stored). Absent => blocked (fail closed).
 *   - The listing is 'published' (visible) — the reconcile function maintains
 *     published ⟺ Verified, so a published listing is the reconcile's assertion that
 *     Gate B (Stripe) is complete too.
 *   The Integration API exposes NO Stripe-account endpoint, so this gate cannot read the
 *   provider's charges_enabled/payouts_enabled directly. Gate B is therefore enforced by
 *   two other layers: (1) the reconcile function keeping the listing hidden unless
 *   Verified, and (2) Stripe's own destination-charge requirement at capture — the
 *   ultimate money-time backstop. This gate closes the "clean early rejection" + Gate-A
 *   parts; it is defence-in-depth, not the sole Gate-B enforcement.
 *
 * FAIL-SAFE (mirrors SAF-14/SAF-03): engages only when configured (Integration creds
 * present). Unconfigured → fails OPEN (resolves) + logs loudly, so bookings are never
 * blocked on the test env before provisioning. Speculative (price preview) calls are
 * always allowed. Surfaces the existing neutral `booking-not-available` code so no new
 * client-side error plumbing is needed.
 */

const flexIntegrationSdk = require('sharetribe-flex-integration-sdk');
const { BOOKING_UNAVAILABLE_CODE } = require('./residenceBoundary');
const { isGateAPassed, getReviewDecision } = require('./reviewDecision');
const log = require('../log');

const LISTING_STATE_PUBLISHED = 'published';

let cachedIntegrationSdk = null;
const getIntegrationSdk = () => {
  const clientId = process.env.SHARETRIBE_INTEGRATION_CLIENT_ID;
  const clientSecret = process.env.SHARETRIBE_INTEGRATION_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return null;
  }
  if (!cachedIntegrationSdk) {
    cachedIntegrationSdk = flexIntegrationSdk.createInstance({ clientId, clientSecret });
  }
  return cachedIntegrationSdk;
};

// Reuse the existing neutral "not available" code so the checkout renders the same
// reason-free message (see src/util/errors.js + CheckoutPage/ErrorMessages.js).
const providerUnavailableError = () => {
  const error = new Error('Booking is not available for the selected options.');
  error.status = 409;
  error.statusText = 'Booking not available';
  error.data = { errors: [{ code: BOOKING_UNAVAILABLE_CODE }] };
  return error;
};

/**
 * RT-FB-03: has this provider been confirmed 18+ (and never flagged under 18)? Pure.
 * @param {Object} user - Integration API user
 * @returns {boolean}
 */
const isProviderAgeConfirmed = user => {
  const metadata = user?.attributes?.profile?.metadata || {};
  return metadata.age_verified_18plus === true && metadata.age_check_failed !== true;
};

const isProviderUnavailableError = e =>
  Array.isArray(e?.data?.errors) &&
  e.data.errors.some(err => err.code === BOOKING_UNAVAILABLE_CODE);

/**
 * Enforce that a booking's provider (model) is Verified before a real initiate.
 * Resolves when the booking may proceed; rejects with a neutral booking-not-available
 * error (409) when a configured feature finds the provider not Verified.
 *
 * @param {Object} params
 * @param {Object} params.listing - the listing resource (from sdk.listings.show)
 * @param {string} [params.providerId] - the provider's user id resolved server-side from an
 *   existing transaction; takes precedence over the listing author when given
 * @param {boolean} params.isSpeculative - whether this is a speculative (preview) call
 * @returns {Promise<void>}
 */
const enforceProviderVerified = ({ listing, providerId: providerIdParam, isSpeculative }) => {
  // Never block a price preview.
  if (isSpeculative) {
    return Promise.resolve();
  }

  const sdk = getIntegrationSdk();
  if (!sdk) {
    // Fail OPEN + loud log (mirrors SAF-14) so the operator knows the gate is not active.
    log.error(
      new Error('Provider-Verified gate not enforced: Integration credentials missing'),
      'provider-verified-not-enforced'
    );
    return Promise.resolve();
  }

  // Defensive: a booking should only reach here for a visible (published) listing. If the
  // listing is not published, treat it as unavailable rather than trusting a stale fetch.
  const listingState = listing?.attributes?.state;
  if (listingState && listingState !== LISTING_STATE_PUBLISHED) {
    log.error(
      new Error('Provider-Verified gate blocked: listing not published'),
      'provider-verified-blocked-listing-state',
      { listingState }
    );
    return Promise.reject(providerUnavailableError());
  }

  const providerId = providerIdParam || listing?.relationships?.author?.data?.id?.uuid;
  if (!providerId) {
    // With creds present, an unresolved provider is anomalous. Fail CLOSED: a safety gate
    // must not be bypassed by a lookup gap.
    log.error(
      new Error('Provider-Verified gate could not resolve provider id from listing'),
      'provider-verified-no-provider'
    );
    return Promise.reject(providerUnavailableError());
  }

  return sdk.users
    .show({ id: providerId })
    .then(res => {
      const user = res?.data?.data;
      const userState = user?.attributes?.state;

      // Every provider of a booking is gated, whatever their profile publicData.userType says:
      // userType is user-writable, so a model must not be able to step outside this gate by
      // changing it. Only models post bookable listings, so this never blocks a legitimate
      // non-model provider.

      // Gate A: flag ON = provider active AND reviewDecision 'approved' (amendment
      // 30/09/2026); flag OFF = active only. A Stripe-verified provider without an approved
      // review decision is refused here even if their listing is somehow published. (Gate B /
      // Stripe is enforced by reconcile keeping the listing hidden unless Verified, and by
      // Stripe at capture; see module header.)
      const reviewDecision = getReviewDecision(user);
      if (!isGateAPassed({ userState, reviewDecision })) {
        log.error(
          new Error('Provider-Verified gate blocked: provider has not passed Gate A'),
          'provider-verified-blocked',
          { providerId, userState, reviewDecision }
        );
        return Promise.reject(providerUnavailableError());
      }

      // RT-FB-03: the provider must have been confirmed 18+ from a Stripe-verified DOB
      // (age_verified_18plus, written by modelVisibility.recordModelAgeOutcome before the
      // profile goes live) and must never have been flagged under 18 (sticky). Operator-only
      // metadata; fails closed when absent.
      if (!isProviderAgeConfirmed(user)) {
        log.error(
          new Error('Provider-Verified gate blocked: provider not confirmed 18+'),
          'provider-verified-blocked-age',
          { providerId }
        );
        return Promise.reject(providerUnavailableError());
      }
      return undefined;
    })
    .catch(e => {
      if (isProviderUnavailableError(e)) {
        // Our own block — rethrow unchanged.
        throw e;
      }
      // Lookup failed with creds present → fail CLOSED so an infra error cannot bypass the gate.
      log.error(e, 'provider-verified-lookup-failed', { providerId });
      throw providerUnavailableError();
    });
};

/**
 * RT-FB-03 Fable finding 9: boot check. This gate (and the 18+ provider check inside it) fails
 * OPEN without the Integration credentials, so say so loudly once at start-up instead of only
 * on the first booking. Returns whether the gate is enforced.
 *
 * @param {Object} [env] - process.env (tests)
 * @returns {boolean}
 */
const warnIfGateNotEnforced = (env = process.env) => {
  const enforced = !!(
    env.SHARETRIBE_INTEGRATION_CLIENT_ID && env.SHARETRIBE_INTEGRATION_CLIENT_SECRET
  );
  if (!enforced) {
    log.error(
      new Error(
        'BOOT: Provider-Verified booking gate (incl. the RT-FB-03 18+ check) is NOT enforced: ' +
          'Integration credentials missing. Must be set before any live use.'
      ),
      'provider-verified-not-enforced-at-boot',
      { env: env.REACT_APP_ENV || null }
    );
  }
  return enforced;
};

module.exports = {
  enforceProviderVerified,
  warnIfGateNotEnforced,
  isProviderUnavailableError,
  isProviderAgeConfirmed,
};
