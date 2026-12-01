// These helpers are calling this template's own server-side routes
// so, they are not directly calling Marketplace API or Integration API.
// You can find these api endpoints from 'server/api/...' directory

import appSettings from '../config/settings';
import { types as sdkTypes, transit } from './sdkLoader';
import Decimal from 'decimal.js';

export const apiBaseUrl = marketplaceRootURL => {
  const port = process.env.REACT_APP_DEV_API_SERVER_PORT;
  const useDevApiServer = process.env.NODE_ENV === 'development' && !!port;

  // In development, the dev API server is running in a different port
  if (useDevApiServer) {
    return `http://localhost:${port}`;
  }

  // Otherwise, use the given marketplaceRootURL parameter or the same domain and port as the frontend
  return marketplaceRootURL ? marketplaceRootURL.replace(/\/$/, '') : `${window.location.origin}`;
};

// Application type handlers for JS SDK.
//
// NOTE: keep in sync with `typeHandlers` in `server/api-util/sdk.js`
export const typeHandlers = [
  // Use Decimal type instead of SDK's BigDecimal.
  {
    type: sdkTypes.BigDecimal,
    customType: Decimal,
    writer: v => new sdkTypes.BigDecimal(v.toString()),
    reader: v => new Decimal(v.value),
  },
];

const serialize = data => {
  return transit.write(data, { typeHandlers, verbose: appSettings.sdk.transitVerbose });
};

const deserialize = str => {
  return transit.read(str, { typeHandlers });
};

const methods = {
  POST: 'POST',
  GET: 'GET',
  PUT: 'PUT',
  PATCH: 'PATCH',
  DELETE: 'DELETE',
};

// If server/api returns data from SDK, you should set Content-Type to 'application/transit+json'
const request = (path, options = {}) => {
  const url = `${apiBaseUrl()}${path}`;
  const { credentials, headers, body, ...rest } = options;

  // If headers are not set, we assume that the body should be serialized as transit format.
  const shouldSerializeBody =
    (!headers || headers['Content-Type'] === 'application/transit+json') && body;
  const bodyMaybe = shouldSerializeBody ? { body: serialize(body) } : {};

  const fetchOptions = {
    credentials: credentials || 'include',
    // Since server/api mostly talks to Marketplace API using SDK,
    // we default to 'application/transit+json' as content type (as SDK uses transit).
    headers: headers || { 'Content-Type': 'application/transit+json' },
    ...bodyMaybe,
    ...rest,
  };

  return window.fetch(url, fetchOptions).then(res => {
    const contentTypeHeader = res.headers.get('Content-Type');
    const contentType = contentTypeHeader ? contentTypeHeader.split(';')[0] : null;

    if (res.status >= 400) {
      return res.json().then(data => {
        let e = new Error();
        e = Object.assign(e, data);

        throw e;
      });
    }
    if (contentType === 'application/transit+json') {
      return res.text().then(deserialize);
    } else if (contentType === 'application/json') {
      return res.json();
    }
    return res.text();
  });
};

// Keep the previous parameter order for the post method.
// For now, only POST has own specific function, but you can create more or use request directly.
const post = (path, body, options = {}) => {
  const requestOptions = {
    ...options,
    method: methods.POST,
    body,
  };

  return request(path, requestOptions);
};

// Fetch transaction line items from the local API endpoint.
//
// See `server/api/transaction-line-items.js` to see what data should
// be sent in the body.
export const transactionLineItems = body => {
  return post('/api/transaction-line-items', body);
};

// Initiate a privileged transaction.
//
// With privileged transitions, the transactions need to be created
// from the backend. This endpoint enables sending the order data to
// the local backend, and passing that to the Marketplace API.
//
// See `server/api/initiate-privileged.js` to see what data should be
// sent in the body.
export const initiatePrivileged = body => {
  return post('/api/initiate-privileged', body);
};

// Transition a transaction with a privileged transition.
//
// This is similar to the `initiatePrivileged` above. It will use the
// backend for the transition. The backend endpoint will add the
// payment line items to the transition params.
//
// See `server/api/transition-privileged.js` to see what data should
// be sent in the body.
export const transitionPrivileged = body => {
  return post('/api/transition-privileged', body);
};

// Create user with identity provider (e.g. Facebook or Google)
//
// If loginWithIdp api call fails and user can't authenticate to Marketplace API with idp
// we will show option to create a new user with idp.
// For that user needs to confirm data fetched from the idp.
// After the confirmation, this endpoint is called to create a new user with confirmed data.
//
// See `server/api/auth/createUserWithIdp.js` to see what data should
// be sent in the body.
export const createUserWithIdp = body => {
  return post('/api/auth/create-user-with-idp', body);
};

// Check if user can be deleted and then delete the user. Endpoint logic
// must be modified to accommodate the transaction processes used in
// the marketplace.
export const deleteUserAccount = body => {
  return post('/api/delete-account', body);
};

// SAF-29: submit an in-app safety concern report. This is SEPARATE from the
// booking dispute flow. The report is captured server-side so the operator can
// triage it the same working day.
//
// See `server/api/safety-report.js` for the accepted body and capture behaviour.
export const submitSafetyReport = body => {
  return post('/api/safety-report', body);
};

// SAF-03: create a Stripe Identity VerificationSession for the logged-in client.
// Returns { clientSecret, sessionId, url, status } (or { alreadyVerified: true }).
// The server resolves the user from the session cookie; no body is required.
//
// See `server/api/create-identity-session.js`. Fails with a 503
// `identity-verification-not-configured` error until Neil provisions the Stripe keys.
export const createIdentitySession = () => {
  return post('/api/create-identity-session', {});
};

// Account-status Step 2: ask the server to reconcile the logged-in model's listing
// visibility to their live Verified state (operator approval / return-from-Stripe take
// effect on next dashboard load). Fire-and-forget from the UI — the server resolves the
// user from the session cookie, is fail-safe, and never blocks. No body required.
//
// See `server/api/reconcile-own-listing.js`.
export const reconcileOwnListing = () => {
  return post('/api/reconcile-own-listing', {});
};

// Account-status Gate A (amendment 30/09/2026): a declined user resubmits for review. The server
// resolves the user from the session cookie and can only clear their own 'declined' review
// decision (back to Pending approval), never approve. Resolves with
// { ok, resubmitted, reviewDecision: null }; rejects on 401/409/5xx. No body required.
//
// See `server/api/resubmit-for-review.js`.
export const resubmitForReview = () => {
  return post('/api/resubmit-for-review', {});
};

// Review tool stage 1 (read-only). GET requests to the server's review endpoints; the server
// resolves the caller from the session cookie and checks the reviewer role / admin list itself.
// Callers without access get one identical 404 ({ error: 'not-found', status: 404 }).
const get = (path, options = {}) =>
  request(path, { ...options, method: methods.GET, headers: { Accept: 'application/json' } });

// Can the logged-in user use the review tool? Resolves { canReview, isAdmin }; rejects (404) for
// everyone else. Display only (the nav link). See `server/api/review-access.js`.
export const fetchReviewAccess = () => {
  return get('/api/review/access');
};

// The review queue (people waiting for a decision, oldest first).
// See `server/api/review-queue.js`.
export const fetchReviewQueue = () => {
  return get('/api/review/queue');
};

// One person's review page data ({ kind: 'model' | 'client' | 'not-waiting', ... }).
// See `server/api/review-profile.js`.
export const fetchReviewProfile = userId => {
  return get(`/api/review/user/${encodeURIComponent(userId)}`);
};

// Review tool stage 2: approve / decline / flag a safety concern / reopen (admins). The server
// resolves the reviewer from the session cookie, re-checks the role, refuses your own account and
// re-reads the person before writing. Body: { userId, action, checklist?, reason?, note? }.
// Resolves { ok, action, complete, pending, already, ... }; rejects with { error, status }.
// See `server/api/review-action.js`.
export const postReviewAction = body => {
  return post('/api/review/action', body);
};

// Review tool stage 2b (R08): a safety lead closes a flagged case ({ userId, action:
// 'close-case', caseId, outcome, note?, declineReason?, declineNote? }). The server re-checks the
// safety-lead role from the session; reviewers get 403. See `server/api/review-close-case.js`.
export const postReviewCloseCase = body => {
  return post('/api/review/close-case', body);
};
