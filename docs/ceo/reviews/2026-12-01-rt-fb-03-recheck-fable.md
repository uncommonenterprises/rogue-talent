# Fable re-check - RT-FB-03 fixes (01/12/2026)

Reviewer: advisor agent (Fable), read-only. Read the worktree on `rt-fb-03-rebased` at `fce7aea34`; code read only, no tests run. Paths are relative to `server/`.

**Verdict: OK to merge to test.** The critical finding is closed on every automated path. Do not mark SAF-38 / Gate A as passed: one piece of finding 1 remains on the reviewer's screen, the backfill will not do its job unless it is sequenced against the 10-minute sweep, and findings 7 and 9 are still open.

## Finding by finding

| # | Severity | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Critical | FIXED on all decision paths; PARTLY on display | below |
| 2 | High | FIXED | `api-util/ageCheck.js:169-177`, `api-util/modelVisibility.js:330-371`, `api-util/safeguardingAlert.js:117-119, :135` |
| 3 | High | FIXED in code (on main); Sentry check still owed | `log.js:33-40, :56-59`, `api/stripe-connect-webhook.js:64` |
| 4 | High | FIXED | `api-util/modelVisibility.js:435-485`, `api-util/reviewActions.js:855-884` |
| 5 | Medium | FIXED | `api-util/reviewInvariants.js:80-83, :101, :196-201`, `api-util/reviewActions.js:737-745` |
| 6 | Medium | FIXED | `api-util/modelVisibility.js:351-354, :403-408`, `api-util/reviewInvariants.js:91-94, :338-370` |
| 7 | Medium | NOT FIXED | `api-util/modelVisibility.js:263-272` |
| 8 | Medium | PARTLY FIXED | `api-util/ageBackfill.js`, `api/age-backfill.js`; see N1 |
| 9 | Low | PARTLY FIXED | below |

**Finding 1 (borrowed Stripe account id).** Review path, webhook path, own-session path and backfill all use only the user's own Stripe relationship; tests exist for the spoofed stamp. Still open: `getStripeAccountIdFor` falls back to the listing stamp (`api-util/reviewQueue.js:330-334`), feeding the queue chip and the review page (`api-util/reviewProfile.js:606-607`). An applicant who copies another model's id would show the reviewer "Identity: verified". No code decision uses it, but B13(5) makes that chip a safety input. Fix: delete the fallback.

**Finding 2.** Fixed. The client-side HELD alert still says "keep the account blocked or delete it" (`safeguardingAlert.js:134`), pre-existing; align with B13 in the reviewer guide.

**Finding 3.** Fixed in code. Neil's Sentry check is outstanding. `cronAuth.js:26` still accepts `?secret=` in the URL; remove it.

**Finding 4.** Fixed. Accepted cost: a stale "incomplete" event hides a valid model until their next visit (fails closed).

**Finding 7.** Reviewer-guide procedure is a CEO doc task. Code half open: a held model only logs; no safety@ alert.

**Finding 9.** Unparsable date fixed. Boot check only logs; the booking gate fails open without Integration credentials (`providerVerifiedGate.js:101-108`). `api/reconcile-own-listing.js:70-75` still trusts user-writable `userType`.

## Backfill endpoint (POST /api/cron/age-backfill)

Auth sound (constant-time CRON_SECRET, 401, dormant if unset). Writes sound (flags on user, listing close only, never publishes). Idempotent and serial. Dry run is opt-in (`dryRun=true`/`1` only; a typo is a real run) - invert it. Fails closed if STRIPE_SECRET_KEY is missing (a real run closes every published model); do not proceed if `stripeUnreadable` or `noOwnStripeAccount` is unexpectedly high.

## New issues from the fixes

- **N1 (medium, test only): the sweep beats the backfill.** The 10-minute sweep closes every published model without `age_verified_18plus === true`; the backfill only scans published listings. After merge every test model is closed and the backfill reports 0. Fix: pause the cron-job.org job around the merge (Neil), or (preferred) scan published and closed and re-open confirmed adults.
- **N2 (low):** a failed adult-flag write still publishes (`modelVisibility.js:476-482`). Treat `written: false` as not verified.
- **N3 (design, before B16):** two writers for `age_verified_18plus` (`stripeIdentity.js:402` and `recordModelAgeOutcome`). Decide the authoritative source before building B16.
- **N4 (safety policy, for the board with B16):** a person who types an under-18 DOB, is blocked, then retypes an adult DOB and passes KYC goes live unattended with one "self-declared" alert. Recommend holding any account with `age_unverified_under18_alerted_at` for safety-lead sign-off until document and selfie checks exist. Neil's call.

## Before merge to test

1. Neil confirms STRIPE_SECRET_KEY is set on Railway.
2. Choose the N1 route; otherwise the backfill is a no-op.
3. Recommended: delete the display fallback at `reviewQueue.js:332`.

## Before any real model

1. Remove the stamp fallback from the review tool.
2. Finding 7: flag-clearing procedure and held-model alert.
3. Provider gate fails closed (or refuses to boot) on live without Integration credentials.
4. Sentry: confirm no DOB held; delete old events.
5. Resolve N3; put N4 to the board with B16.
6. Remove `?secret=`; default the backfill to dry run.
7. Fix N2 and the `userType` check.
8. Do not describe models as "ID verified" until B16 is live.

## What would change my mind

A dry run where `noOwnStripeAccount` equals `modelsChecked` would mean the Integration API is not returning the Stripe relationship: safe, but the feature would not work.
