# Fable code review - review tool stage 2 (29/11/2026)

Reviewer: advisor agent (Fable), in place of an outside developer (board decision 29/11/2026). Target: commits 7ba7c6740 (server) and 137aa3667 (UI).

**Verdict:** safe to keep on test and proceed; **must fix before real users**. No critical findings: no way for a non-reviewer to act, no readable leak of flag details.

## High
1. **Race between two reviewers** (reviewActions.js ~485-644): no re-read after write, so concurrent approve + flag can publish a held model or leave a held client with initiateTransactions (enquiries are not privileged, so they bypass our gates). Fix: per-user in-process lock; re-read after the main write and compute grant/publish from getReviewDecision(fresh); any hold-clearing code writes reviewDecision explicitly.
2. **No retry or background enforcement** of a failed hide/revoke. Fix: invariant sweep on the 10-minute cron (close published model listings whose author fails Gate A; deny rights for clients without an approved decision).
3. **A flag does not touch bookings or conversations in flight**; transition/accept is not privileged, so a flagged model can accept a paid request. The safety alert wrongly says "cannot be approved or booked". Fix: list open transactions in the alert and panel; correct the wording; consider making accept privileged so the server gate applies.
4. **Approve does not refuse a client whose 18+ check failed** (planAction ~322-336). Fix: 409 when metadata.age_check_failed is true (models too once RT-FB-03 merges). Board question: grant messaging rights only once approved AND identity verified?

## Medium
5. reviewQueuedAt sweep stamps "now" (reviewQueue.js ~820-837) - confirmed cause of Felix showing "Just now". Fix: stamp best-known date, clamped; clear wrong stamps on test.
6. No "approve what you saw" fingerprint (spike 5.3 rule 2 not built).
7. Public traces: reviewHold/reviewCase visible to the person; reviewedBy resolves to the reviewer's name. Acceptable for invite-only only if Neil accepts it knowingly; generic staff display names now; server-side store before public launch (spend).
8. REVIEW_CASE_KEY: no minimum strength; fallback ties to the Integration secret (rotation breaks old records). Fix: min 32 chars, previous-key support; check before B12 rotation.
9. Failed safety alert never re-sent. Fix: alertSentAt in the sealed record; cron re-send; red banner.
10. Person can rewrite privateData.rejectionReason before the email job sends it from our address. Fix: HMAC in metadata, send/display only if it matches.
11. Console "log in as" still acts as the reviewer. Fix: authInfo().isLoggedInAs -> refuse.
12. No in-tool case close (stage 2b) - required before real users.

## Low
13. Reason codes match inherited object keys ("constructor"). 14. Re-sent approve re-grants rights with no checklist. 15. A hand-typed hold ("true" string) fails open; treat any reviewCase as held. 16. Every success logged as an error to Sentry. 17. Email sweep snapshot window (seconds). 18. Notes allow control characters. 19. Session cookie SameSite unconfirmed (Origin + Transit check is the real CSRF defence and is sound).

## Checked and sound
Role resolution and identical 404; own-account, reopen and staff-target refusals; UUID validation and server-side re-reads; CSRF Origin check; every gate reads getReviewDecision so the hold blocks them; resubmit only clears exact "declined"; crypto (random 96-bit nonce, user id as AAD, openCase never throws); sequential write order; allow-listed browser payloads; input validation.

## CEO actions (29/11/2026)
- Developer briefed to fix 1-6, 8-11, 13-17 now (stage 2 hardening), with 3 including a proposal to make transition/accept privileged on TEST.
- To the board (safety policy / money): finding 4's question (messaging rights only after identity verified), finding 7 (accept public traces for invite-only; server-side store before public launch), re-review when an approved model swaps photos.
