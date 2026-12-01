/**
 * server/api/review-close-case.js
 * ---------------------------------------------------------------------------
 * POST /api/review/close-case (review tool STAGE 2b, design R08, board policy B13). Close a
 * flagged safety case: clear it, decline without an email, or (stolen photos only) decline with
 * the standard email. All rules and the write order live in api-util/reviewCaseClose.js.
 *
 * AUTH, in this order (as /api/review/action):
 *   1. Reviewer, admin or safety lead, resolved from the caller's OWN session on every request
 *      (api-util/reviewerRoles.js). Everyone else gets the identical 404 every review endpoint
 *      uses, and nothing about the target is read.
 *   2. Same-origin only (CSRF belt and braces).
 *   3. Body must be the web app's Transit body.
 *   4. In reviewCaseClose: safety leads only (403 safety-lead-only for reviewers), never your own
 *      account, the case re-read immediately before writing.
 *
 * Body: { userId, action: 'close-case', caseId, outcome, note?, declineReason?, declineNote? }
 * Responses: 200 { ok, action, outcome, complete, pending, already, stateAfter, email,
 *   openTransactions } | 400 | 403 | 404 | 409 | 502 | 503
 *
 * ⚠️ TEST MARKETPLACE ONLY (ndstealth1-test).
 */

const { withReviewerAccess, sendReviewJson } = require('../api-util/reviewerRoles');
const { getIntegrationSdk, resetQueueCache } = require('../api-util/reviewQueue');
const { applyCaseClose } = require('../api-util/reviewCaseClose');
const { isSameOriginRequest } = require('./review-action');
const log = require('../log');

const handler = (req, res, access) => {
  if (!isSameOriginRequest(req)) {
    log.error(new Error('Review case close refused: cross-origin'), 'review-close-bad-origin', {
      reviewerId: access.userId,
    });
    return sendReviewJson(res, 403, { error: 'bad-origin', status: 403 });
  }
  if (req.get('Content-Type') !== 'application/transit+json') {
    return sendReviewJson(res, 400, { error: 'invalid-request', status: 400 });
  }
  // Safety leads only. Refused before anything about the target is read (the module checks it
  // again).
  if (access.isSafetyLead !== true) {
    return sendReviewJson(res, 403, { error: 'safety-lead-only', status: 403 });
  }
  const integrationSdk = getIntegrationSdk();
  if (!integrationSdk) {
    return sendReviewJson(res, 503, { error: 'not-configured', status: 503 });
  }
  let wrote = false;
  return applyCaseClose({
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
      resetQueueCache();
    }
    return sendReviewJson(res, status, body);
  });
};

module.exports = withReviewerAccess(handler);
