/**
 * This file contains server side endpoints that can be used to perform backend
 * tasks that can not be handled in the browser.
 *
 * The endpoints should not clash with the application routes. Therefore, the
 * endpoints are prefixed in the main server where this file is used.
 */

const express = require('express');
const bodyParser = require('body-parser');
const { deserialize } = require('./api-util/sdk');

const initiateLoginAs = require('./api/initiate-login-as');
const loginAs = require('./api/login-as');
const transactionLineItems = require('./api/transaction-line-items');
const initiatePrivileged = require('./api/initiate-privileged');
const transitionPrivileged = require('./api/transition-privileged');
const deleteAccount = require('./api/delete-account');
const safetyReport = require('./api/safety-report');
const createIdentitySession = require('./api/create-identity-session');
const reconcileOwnListing = require('./api/reconcile-own-listing');
const verifyNudge = require('./api/verify-nudge');
const resubmitForReview = require('./api/resubmit-for-review');
const reviewDecisionEmails = require('./api/review-decision-emails');
const ageBackfill = require('./api/age-backfill');
const reviewAccess = require('./api/review-access');
const reviewQueue = require('./api/review-queue');
const reviewProfile = require('./api/review-profile');
const reviewAction = require('./api/review-action');

const createUserWithIdp = require('./api/auth/createUserWithIdp');

const { authenticateFacebook, authenticateFacebookCallback } = require('./api/auth/facebook');
const { authenticateGoogle, authenticateGoogleCallback } = require('./api/auth/google');

const router = express.Router();

// ================ API router middleware: ================ //

// Parse Transit body first to a string
router.use(
  bodyParser.text({
    type: 'application/transit+json',
  })
);

// Deserialize Transit body string to JS data
router.use((req, res, next) => {
  if (req.get('Content-Type') === 'application/transit+json' && typeof req.body === 'string') {
    try {
      req.body = deserialize(req.body);
    } catch (e) {
      console.error('Failed to parse request body as Transit:');
      console.error(e);
      res.status(400).send('Invalid Transit in request body.');
      return;
    }
  }
  next();
});

// ================ API router endpoints: ================ //

router.get('/initiate-login-as', initiateLoginAs);
router.get('/login-as', loginAs);
router.post('/transaction-line-items', transactionLineItems);
router.post('/initiate-privileged', initiatePrivileged);
router.post('/transition-privileged', transitionPrivileged);
router.post('/delete-account', deleteAccount);

// SAF-29: in-app safety concern report (separate from the booking dispute flow).
router.post('/safety-report', safetyReport);

// SAF-03: create a Stripe Identity VerificationSession for the logged-in client.
// (The paired webhook — /api/stripe-identity-webhook — is mounted at the app level
// in server/index.js because it needs a raw request body for signature verification.)
router.post('/create-identity-session', createIdentitySession);

// Account-status Step 2: authenticated own-session reconcile. The model's dashboard/profile
// pings this so operator approval / return-from-Stripe takes effect on next load. Fail-safe:
// never blocks the caller (see server/api/reconcile-own-listing.js).
router.post('/reconcile-own-listing', reconcileOwnListing);

// Account-status Step 4: "Approved → please verify" email nudge (lifecycle §8). A
// scheduled cron pings this with the CRON_SECRET; it sweeps Approved-unverified accounts
// (models via listing-state, clients via metadata) and sends spaced/capped Postmark
// nudges. Dormant + fail-safe until provisioned (see server/api/verify-nudge.js).
router.post('/cron/verify-nudge', verifyNudge);

// Gate A amendment 30/09/2026: a declined user resubmits for review. Logged-in user's own
// account only; can only clear a 'declined' metadata reviewDecision, never approve
// (see server/api/resubmit-for-review.js).
router.post('/resubmit-for-review', resubmitForReview);

// Gate A amendment 30/09/2026: approved / not-approved emails, sent once per decision. A
// scheduled cron (every 10 minutes) pings this with the CRON_SECRET. Dormant + fail-safe until
// provisioned (see server/api/review-decision-emails.js).
router.post('/cron/review-decision-emails', reviewDecisionEmails);

// RT-FB-03 Fable finding 8: ONE-OFF backfill of the model 18+ check for already-published
// profiles. CRON_SECRET-protected, not scheduled, a dry run unless ?confirm=true
// (see server/api/age-backfill.js).
router.post('/cron/age-backfill', ageBackfill);

// Review tool stage 1 (READ-ONLY): reviewers' queue and review page data. Reviewers (metadata
// roles) and admins (REVIEW_ADMIN_USER_IDS) only, checked from the caller's own session on every
// request; everyone else gets one identical 404 (see server/api-util/reviewerRoles.js).
router.get('/review/access', reviewAccess);
router.get('/review/queue', reviewQueue);
router.get('/review/user/:userId', reviewProfile);
// Review tool stage 2 (SAFETY-CRITICAL): approve / decline / flag a safety concern / reopen
// (admins). Same reviewer check, plus same-origin, own-account and admin checks; the write order
// and idempotent retry are in server/api-util/reviewActions.js.
router.post('/review/action', reviewAction);

// Create user with identity provider (e.g. Facebook or Google)
// This endpoint is called to create a new user after user has confirmed
// they want to continue with the data fetched from IdP (e.g. name and email)
router.post('/auth/create-user-with-idp', createUserWithIdp);

// Facebook authentication endpoints

// This endpoint is called when user wants to initiate authenticaiton with Facebook
router.get('/auth/facebook', authenticateFacebook);

// This is the route for callback URL the user is redirected after authenticating
// with Facebook. In this route a Passport.js custom callback is used for calling
// loginWithIdp endpoint in Sharetribe Auth API to authenticate user to the marketplace
router.get('/auth/facebook/callback', authenticateFacebookCallback);

// Google authentication endpoints

// This endpoint is called when user wants to initiate authenticaiton with Google
router.get('/auth/google', authenticateGoogle);

// This is the route for callback URL the user is redirected after authenticating
// with Google. In this route a Passport.js custom callback is used for calling
// loginWithIdp endpoint in Sharetribe Auth API to authenticate user to the marketplace
router.get('/auth/google/callback', authenticateGoogleCallback);

module.exports = router;
