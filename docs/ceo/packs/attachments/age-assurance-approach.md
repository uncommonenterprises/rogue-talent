# Rogue Talent - age assurance approach (for question L5)

Prepared 29/11/2026. Rogue Talent is for adults only: every model and every client must be 18 or over.
This note explains how we check that. The quotes come from our internal design documents. Where a
quote comes from, the source is named.

## 1. The rule

Our draft Terms of Service, clause 1 (attached snapshot):

> "You must be at least 18 years old to use Rogue Talent."

The draft content licence, clause 6 (`docs/legal/rogue-talent-content-licence-DRAFT.md`):

> "The Model confirms they are 18 or over, are free to grant this licence, and are under no
> conflicting obligation that would prevent it."

## 2. The two checks

**Check 1: a tick box at sign-up (self-declaration).** Every new account, on email sign-up and
Google sign-up, must tick:

> "I confirm I'm 18 or over"

If they don't tick it, they see: "You need to confirm you're 18 or over." (app text, `src/translations/en.json`).
We record that they ticked it and when. We do not ask for or store a date of birth at sign-up.

**Check 2: an 18+ check against a verified ID, before anyone can book or be booked.** From our account
lifecycle specification (`docs/specs/account-status-lifecycle.md`, amendment dated 28/09/2026):

> "the sign-up date-of-birth field is replaced by an "I confirm I'm 18 or over" tick box, so
> **Verified now also requires an 18+ check against the date of birth on the Stripe-verified ID**
> (clients: Stripe Identity - merged, dormant until client-ID goes live; models: Stripe Connect KYC -
> built, held pending a data check at cutover). Fails closed; the DOB itself is never stored. An account
> flagged under-18 stays blocked for operator review."

In plain terms:
- **Clients** verify their identity with Stripe Identity (a photo ID document and a selfie). Our server
  reads the date of birth from Stripe's result, works out whether the person is 18 or over, and keeps only
  the yes/no answer.
- **Models** verify their identity with Stripe when they set up payouts (Stripe Connect's own identity
  checks). The same 18+ check runs on the date of birth Stripe has verified.
- **"Fails closed"** means that if the check cannot be completed for any reason, the account is treated as
  not verified and cannot book or be booked.
- If a check shows someone is under 18, the account stays blocked and an alert goes to our safety inbox
  (built for clients; it will be added for models when the model check is switched on). Our reviewers also see a warning on the account: "Stripe's ID check shows this person is under 18. Do not
  approve. Tell the safety team." (app text).

**Check 3: a person reviews every account.** Every model profile and client account is reviewed by a
member of the Rogue Talent team before it can be seen or can book (our reviewer checklist is still marked
draft).

## 3. Honest status (29/11/2026)

- The tick box and the client ID check are built and working on our test site.
- The model 18+ check is built but not yet switched on. It is waiting on a final data check, planned before
  launch.
- No real users have joined yet.

## 4. The question we are asking you

From our launch runbook (`docs/live-launch-runbook.md`, step 1, "Legal"):

> "is an "I confirm I'm 18 or over" tick box at sign-up, plus an 18+ check against the Stripe-verified ID
> date of birth before anyone can book or be booked, sufficient age assurance for us (replaces the DOB
> field; SAF-38; Online Safety Act view of self-declaration)? Note: an ID-plus-selfie check proves an adult
> was present, not that the account holder is that adult (a parent could verify on a child's account) - is
> that residual risk acceptable?"

One gap to be aware of: a person can create an account and build a profile (which is not public) after
only ticking the box. The ID check happens before they can be seen by clients, book or be booked.
