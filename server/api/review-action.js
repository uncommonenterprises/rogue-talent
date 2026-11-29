/**
 * server/api/review-action.js
 * ---------------------------------------------------------------------------
 * POST /api/review/action (review tool STAGE 2, safety-critical). Approve, decline, flag a safety
 * concern, or (admins only) reopen a review. All rules and the write order live in
 * api-util/reviewActions.js.
 *
 * AUTH, in this order:
 *   1. Reviewer or admin, resolved from the caller's OWN session on every request
 *      (api-util/reviewerRoles.js). Everyone else gets the identical 404 every review endpoint
 *      uses, and nothing about the target is read.
 *   2. Same-origin only (CSRF belt and braces, spike §1.5): the Origin header must match this
 *      site (REACT_APP_MARKETPLACE_ROOT_URL or the request's own host). Missing = refused.
 *   3. Body must be the web app's Transit body (the API router only parses that content type).
 *   4. In reviewActions: never on your own account; reopen is admin-only; the person is re-read
 *      immediately before writing.
 *
 * Body: { userId, action: 'approve'|'decline'|'flag'|'reopen', checklist?, reason?, note? }
 * Responses: 200 { ok, action, complete, pending, already, ... } | 400 | 403 | 404 | 409 | 502 | 503
 *
 * ⚠️ TEST MARKETPLACE ONLY (ndstealth1-test).
 */

const { withReviewerAccess, sendReviewJson } = require('../api-util/reviewerRoles');
const { getIntegrationSdk, resetQueueCache } = require('../api-util/reviewQueue');
const { applyReviewAction } = require('../api-util/reviewActions');
const log = require('../log');

const originOf = value => {
  try {
    return new URL(value).origin.toLowerCase();
  } catch (e) {
    return null;
  }
};

/**
 * Is this request from our own site? Pure apart from reading the root URL from env.
 * @param {Object} req
 * @param {Object} [env]
 * @returns {boolean}
 */
const isSameOriginRequest = (req, env = process.env) => {
  const origin = originOf(req.get ? req.get('Origin') : null);
  if (!origin) {
    return false;
  }
  const allowed = new Set();
  const root = originOf(env.REACT_APP_MARKETPLACE_ROOT_URL);
  if (root) {
    allowed.add(root);
  }
  const host = req.get ? req.get('host') : null;
  if (host) {
    allowed.add(`https://${host}`.toLowerCase());
    if (env.NODE_ENV !== 'production') {
      allowed.add(`http://${host}`.toLowerCase());
    }
  }
  return allowed.has(origin);
};

const handler = (req, res, access) => {
  if (!isSameOriginRequest(req)) {
    log.error(new Error('Review action refused: cross-origin'), 'review-action-bad-origin', {
      reviewerId: access.userId,
    });
    return sendReviewJson(res, 403, { error: 'bad-origin', status: 403 });
  }
  if (req.get('Content-Type') !== 'application/transit+json') {
    return sendReviewJson(res, 400, { error: 'invalid-request', status: 400 });
  }
  const integrationSdk = getIntegrationSdk();
  if (!integrationSdk) {
    return sendReviewJson(res, 503, { error: 'not-configured', status: 503 });
  }
  let wrote = false;
  return applyReviewAction({
    integrationSdk,
    access,
    body: req.body,
    deps: {
      onWritten: () => {
        wrote = true;
      },
    },
  }).then(({ status, body }) => {
    if (wrote) {
      // The queue is cached for 30 seconds; never show a stale row after a decision.
      resetQueueCache();
    }
    return sendReviewJson(res, status, body);
  });
};

module.exports = withReviewerAccess(handler);
module.exports.isSameOriginRequest = isSameOriginRequest;
