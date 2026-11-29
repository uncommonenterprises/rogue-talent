/**
 * server/api-util/providerAcceptGate.js
 * ---------------------------------------------------------------------------
 * A model may not ACCEPT a booking request while a safety concern about them is open (Fable
 * review 29/11/2026, finding 3). Accepting captures the client's card hold, so a flagged model
 * accepting a paid request is the case that matters most.
 *
 * HOW: `transition/accept` is privileged in the booking process (default-booking, from process
 * version 6 on ndstealth1-test), so it can only be performed through our server, by
 * server/api/transition-privileged.js, which runs this gate first. The caller is the model; we
 * read their own account (currentUser) and refuse when isReviewHeld is true (any hold value or
 * any reviewCase record: reviewDecision.js). The model is not told why (a flag is never disclosed
 * to the person): they get a neutral "can't be accepted right now" error. If their account cannot
 * be read, the accept is refused (fail closed); they can try again.
 *
 * MONEY: this gate only decides WHO may call accept. The transition itself is sent with no
 * params: no line items, no metadata. Its actions (accept-booking, stripe-capture-payment-intent)
 * are unchanged, so the amount captured is exactly the payment intent created at request time.
 *
 * Transactions created on an earlier process version (accept not privileged) can still be
 * accepted directly by the browser; the invariant sweep and the safety alert's list of
 * bookings in progress cover those.
 *
 * ⚠️ TEST MARKETPLACE ONLY (ndstealth1-test).
 */

const { isReviewHeld } = require('./reviewDecision');
const log = require('../log');

const ACCEPT_TRANSITION = 'transition/accept';
const ACCEPT_REFUSED_CODE = 'booking-accept-unavailable';

const acceptRefusedError = (status = 409) => {
  const error = new Error('This booking request cannot be accepted right now.');
  error.status = status;
  error.statusText = status === 409 ? 'Accept not available' : 'Try again';
  error.data = { errors: [{ code: ACCEPT_REFUSED_CODE }] };
  return error;
};

/**
 * Is this the provider's accept transition?
 * @param {string} transitionName
 * @returns {boolean}
 */
const isProviderAcceptTransition = transitionName => transitionName === ACCEPT_TRANSITION;

/**
 * Resolve when the calling model may accept; reject (409, neutral) while a safety concern about
 * them is open, or (503) when their account cannot be read.
 *
 * @param {Object} params
 * @param {Object} params.sdk - the caller's own Marketplace SDK (getSdk(req, res))
 * @returns {Promise<void>}
 */
const enforceProviderMayAccept = ({ sdk }) =>
  Promise.resolve()
    .then(() => sdk.currentUser.show())
    .then(
      res => {
        const user = res?.data?.data;
        if (!user) {
          throw acceptRefusedError(503);
        }
        if (isReviewHeld(user)) {
          log.error(
            new Error('[SAFETY] Accept refused: a safety concern is open on this model'),
            'provider-accept-refused-held',
            { userId: user?.id?.uuid }
          );
          throw acceptRefusedError(409);
        }
      },
      err => {
        log.error(err, 'provider-accept-check-failed');
        throw acceptRefusedError(503);
      }
    );

module.exports = {
  ACCEPT_TRANSITION,
  ACCEPT_REFUSED_CODE,
  isProviderAcceptTransition,
  enforceProviderMayAccept,
};
