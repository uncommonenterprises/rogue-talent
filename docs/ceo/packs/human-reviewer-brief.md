> **SUPERSEDED 29/11/2026.** Board decision: no outside developers; Fable reviews the code. Do not send. Kept for reference only.

# Human developer review - fixed-price brief (safety, money and identity flows)

Prepared 29/11/2026 for Neil to send. Status: DRAFT, not sent. Board item B5 (spend) needs Neil's yes before
anyone is engaged.

**Neil, before you send:** sections 1 to 7 are the brief for candidates. Section 8 (how to find candidates)
and section 9 (questions to ask) are for you. The covering email is in section 10.

---

## 1. Background

Rogue Talent (roguetalent.co) is a UK marketplace where businesses book professional models directly. It is
a venture of Uncommon Enterprises Ltd. It is built on the **Sharetribe Web Template** (React and a Node.js /
Express server) on top of a **Sharetribe** marketplace, with **Stripe Connect** for payments and **Stripe
Identity** for identity checks. Hosting is on Railway, and email goes through Postmark.

Most of the code was written by an AI agent team under human direction. Our rule is that **every flow
touching safety, money, identity or personal data gets an independent human developer review before real
users join.** That review is what we are hiring for. We plan an invite-only launch between 15/02/2027 and
31/03/2027.

## 2. What to review

The full checklist is `docs/pre-launch-human-review.md` in the repo. For each flow it lists what was built,
the key things to check and the files. In summary:

**A. Money**
1. **Booking and payments (booking-v2).** A custom Sharetribe transaction process covering request, accept,
   complete, a two-tier cancel, dispute, operator release and a five-day automatic payout backstop. It uses
   a 15% customer fee and destination charges. Check the money maths at every transition, the refund and hold
   paths, and the dispute window. (`ext/transaction-processes/booking-v2/`,
   `src/transactions/transactionProcessBooking.js`, `server/api-util/lineItems.js`)
2. **Booking gates on every booking path.** One shared gate chain on `initiate-privileged` and on the
   booking-request transitions: the residence boundary, client approval and identity, model verified, and
   minimum notice. Includes "userType never trusted". (`server/api-util/bookingGates.js` and the gate files)
3. **Minimum notice enforced on the server.** (`server/api-util/minimumNoticeGate.js`)

**B. Identity and age**

4. **Client identity verification (SAF-03).** Covers the Stripe Identity session route, the signed webhook,
   the write-back and the booking gate. Check signature and replay handling, and fail-open versus fail-closed
   behaviour. (`server/api-util/stripeIdentity.js`, `server/api/stripe-identity-webhook.js`)
5. **Age gate (SAF-38).** An 18+ tick box on both sign-up paths, plus an 18+ check against the date of birth
   on the Stripe-verified ID, which fails closed, with a safeguarding alert. (`server/api-util/ageCheck.js`)
   The **model** side of the 18+ check is on a branch that will be merged before your review starts.
6. **Account review decision (Gate A).** An operator-set review decision gates visibility and booking. It
   includes the resubmit endpoint and the decision-email job. (`server/api-util/reviewDecision.js`,
   `modelVisibility.js`, `resubmitForReview.js`, `decisionEmails.js`)
7. **Email verification flow.** Tokens are single-use, there is no personal data in URLs, and there is no
   open redirect.

**C. Safety and personal data**

8. **Residence boundary (SAF-14).** A silent server-side block on private-residence bookings.
9. **Safety reporting (SAF-29).** An open form, server capture and a Postmark alert. Is rate limiting needed?
10. **Residence advisory and shoot summary (SAF-11 and SAF-17).**
11. **Review tool**, stage 1 (read-only) and stage 2 (approve, decline, flag, reopen, audit trail), which is
    being built now. Checks: access control on every request, one identical 404 for everyone without access,
    and allow-listed data only.
12. **Profile availability calendar (F8).** Who can see a model's free dates, plus a known public-API
    limitation that we have accepted.
13. **Cover photo copied to profile picture, model bio, and safety settings (SAF-13).** Automatic writes of
    personal data, user-written public text, and the safety boundary saving correctly.
14. **Contracts and usage licence.** The clickwrap at checkout and acceptance by the model. Does the agreed
    version freeze onto the transaction correctly? (The legal wording is with a solicitor separately and is
    out of scope.)

**D. Cross-cutting (across all of the above)**
- Every server endpoint authenticates the caller from their own session and never trusts user-editable data.
- Secrets come only from environment variables. Nothing secret reaches the browser bundle or the logs.
- Webhooks verify signatures. Scheduled-job endpoints check their shared secret in constant time.
- Personal data is not over-exposed in API responses, logs or error messages.
- Each flow is clear about whether it fails closed or fails open, and the choice is deliberate and safe.

**Size.** About 8,400 lines of our own server code, excluding tests, plus the related React screens and a
446-line transaction process file. There are around 30 server test files.

**Out of scope:**
- the legal wording;
- visual design;
- load testing;
- automated scanning or penetration testing of Sharetribe's or Stripe's own services (they are not our code,
  and testing them needs their permission);
- anything on a live marketplace.

## 3. Access

- **Test environment only:** test.roguetalent.co, connected to our Sharetribe **test** marketplace. There is
  no live marketplace yet. You will never be given live access or live credentials.
- **Read access to the GitHub repo.** The repo is public today and will move to a private repo before your
  review. You would then be invited as a read-only collaborator.
- **Test accounts:** we will give you a test model, a test client and a reviewer account. We can set up any
  booking state you need (for example a booking awaiting payout, or a dispute) on request.
- **No secrets are shared.** You don't need them: the review is reading code, running the test suites
  (which need no credentials), and walking the flows on the test site. If you need to see Stripe test-mode
  events or the Sharetribe test Console, we will share screenshots or logs. Direct dashboard access is
  decided case by case, because a Stripe login can also reach live data.
- You may need to sign a short confidentiality agreement.

## 4. Deliverables

1. **A written findings report.** For each of the 14 flows (and the cross-cutting checks), mark it:
   **Pass**, **Pass with notes** or **Fail**. For each finding, give:
   - severity: Critical, High, Medium or Low;
   - where it is (file and line);
   - how to reproduce it on the test site;
   - a recommended fix.
2. **A 45-minute call** to walk us through the report.
3. **One retest round.** Once we have fixed the Critical and High findings, you check the fixes and update
   the report.
4. **A closing statement:** "No open Critical or High findings in the reviewed scope as of [date and commit]."

You report findings. We make the fixes, unless we agree a separate price for you to make them.

## 5. What "done" looks like

- Every flow in section 2 has a Pass, Pass with notes or Fail, with reasons.
- Every Critical and High finding is fixed by us and confirmed fixed by you.
- The closing statement is signed against a named commit.
- Medium and Low findings are listed with your view on whether they can wait until after launch.

## 6. Timeline

| By | What |
| --- | --- |
| 11/12/2026 | Quotes in |
| 18/12/2026 | Reviewer engaged; access set up |
| 04/01/2027 to 15/01/2027 | Review (about 6 to 8 working days, at your pace within this window) |
| 15/01/2027 | Report and call |
| 29/01/2027 | Our fixes done; your retest |
| 05/02/2027 | Closing statement |

## 7. Price

**Fixed price, please.** Price the review, the call and one retest round as one figure. Price any further
retest rounds or fix work separately (day rate). Tell us your availability over Christmas and New Year.

## 8. For Neil: how to find candidates

1. **Sharetribe Experts marketplace** (experts.sharetribe.com). This is Sharetribe's own network of
   developers and agencies. Sharetribe says it vets them by having them build real code with Sharetribe, and
   removes experts who give poor service. You can post your requirements and get proposals, or browse
   profiles. **Recommended first route**, because Sharetribe transaction processes and privileged
   transitions are specialist knowledge. Posting may need an account, which you would create.
2. **Ask Sharetribe directly.** Their help centre says founders who can't find a suitable developer can
   contact the Sharetribe team through the Console chat widget or at hello@sharetribe.com.
3. **Freelance platforms** such as Upwork and Arc list Sharetribe developers. They are not vetted by
   Sharetribe, so ask the questions below carefully.
4. **A security-minded senior Node.js developer** from your own network who has built Stripe Connect
   integrations, even without Sharetribe experience. This is a good second pair of eyes on the security
   side, but they would need longer on the transaction process.

**Spend.** The advisor's estimate is GBP 2.5k to 5k fixed (board item B5). Get at least two quotes.

## 9. For Neil: questions to ask candidates

1. Which Sharetribe projects have you worked on with **custom transaction processes** (process.edn) and
   **privileged transitions**? Can we see an example or speak to a client?
2. Have you built or reviewed **Stripe Connect** integrations, including destination charges, refunds and
   **webhook signature checks**? Have you worked with **Stripe Identity**?
3. Have you done a **security code review** before? What does your report look like? Can we see a sample,
   with names removed?
4. **Who will do the work?** Will it be you, a team member or a subcontractor? Do you use AI tools in
   reviews, and if so, how do you check what they produce?
5. Can you do it **inside our window** (04/01/2027 to 15/01/2027), and what is your Christmas availability?
6. Do you agree to a **fixed price** that includes one retest round?
7. Will you work on the **test environment only**, with no live access, and sign a short confidentiality
   agreement?
8. Do you have **professional indemnity insurance**?
9. Are you **independent**, with no connection to anyone who wrote this code?

## 10. Covering email (from Neil, sent from hi@roguetalent.co)

**Subject:** Fixed-price code review: Sharetribe marketplace (payments, identity, safety)

> Hello,
>
> I'm looking for an independent developer to review the safety, payment and identity flows of Rogue
> Talent, a UK marketplace for booking models, before real users join. It is built on the Sharetribe Web
> Template with a custom transaction process, Stripe Connect and Stripe Identity.
>
> The attached brief sets out the 14 flows, the access you would get (test environment and read-only repo
> only), the deliverables and what "done" looks like. We estimate 6 to 8 days of review plus one retest
> round, in early January 2027.
>
> Could you send a fixed price, your availability and an example of a previous review report by 11/12/2026?
>
> Best wishes,
> Neil Dobbins
> Director, Uncommon Enterprises Ltd (Rogue Talent)
> hi@roguetalent.co
