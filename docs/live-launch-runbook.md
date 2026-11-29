# Live launch runbook - path to the first £1 (v3, 29/11/2026)

The single plan for getting Rogue Talent from "built on test" to "first real booking". v3 replaces v2
(24/09/2026). It is written for the CEO (who owns delivery) and for Neil (board, CFO, and the hands for steps
only a human can do). Who decides what: `docs/governance.md`.

Companion documents:
- `docs/cutover-activation-test.md`: the activation steps, already done on test, to repeat on live;
- `docs/config-as-code-hand-list.md`: what is code, what is scripted, what is manual;
- `docs/repo-migration-checklist.md`: moving the repo from public to private;
- `docs/pre-launch-human-review.md`: the review gate;
- `docs/ceo/packs/`: the external packs (solicitor, accountant, reviewer, Stripe).

**Non-negotiable:** live credentials never enter the dev environment. No agent or browser automation is ever
pointed at live. All agent testing stays on `ndstealth1-test`. Going live is a board decision (reserved
matter 2).

## What changed from v2

- **D2 is now consistent.** v2 recorded "cut over before launch" but its last line said "D2=fast-follow".
  Neil decided on 24/09/2026 to cut over **before** launch, and the cutover has been live on test since
  01/11/2026. Every "fast-follow" reference to D2 is removed.
- **Access control follows Gate A.** v2 said "user-approval ON". Since Neil's decision of 30/09/2026, the
  approval gate is the operator-set metadata `reviewDecision`. Sharetribe's user approval stays **OFF**, and
  listing approval stays **ON**.
- **The Sharetribe plan wording is updated.** v2 said live needs the "Extend plan". Sharetribe's pricing page
  (read 29/11/2026) now shows **Build** (USD 39 a month), **Live** (USD 199 a month billed yearly, or 259
  billed monthly) and **Hold** (a pause option). Only Live allows real users and transactions. **To confirm
  in Console:** which plan the account is on now, what the live cost is, and how the legacy pricing
  transition (reportedly ending 01/12/2026) affects us. Board item B10.
- **Commission correction (money, Neil as CFO).** v2 said "confirm NO Console commission (15% is in code)".
  That is wrong. Our server reads the commission from the Console commission setting at every booking
  (`server/api/initiate-privileged.js`, `transition-privileged.js`, `transaction-line-items.js`). On live,
  the Console commission must be set to **customer 15%, provider 0%**, or no fee is charged. The same
  mistake is in `docs/config-as-code-hand-list.md` section C item 3.
- **The advisor's critical path, owners and dates are folded in** (`docs/ceo/advisor-2026-11-29-launch-and-gtm.md`),
  with a target **invite-only London launch between 15/02/2027 and 31/03/2027**.
- **Launch scope (CEO decision, 29/11/2026):** the ethnicity search filter is removed. Google sign-in, the
  Team page and the casting board are out of launch scope.
- **New items:** the model 18+ check, review tool stage 2, ICO registration, insurance, a part-time
  operations and safety reviewer, and Stripe tax reporting (DAC7).

---

## 1. Where we are (29/11/2026)

**Built and verified on test (test.roguetalent.co, `ndstealth1-test`):**
- model onboarding and the profile wizard;
- client discovery and search;
- booking-v2 (request, accept, cancel, dispute, withdraw, operator release and a five-day payout
  backstop), pushed as `default-booking` v5 behind alias `release-1`;
- the safety framework;
- the content licence clickwrap (wording still DRAFT);
- the design system;
- tester feedback F1 to F6 and F8;
- review tool stage 1 (read-only).

**Activated on test (the D1 and D2 cutovers):**
- Client identity verification (Stripe Identity) since 29/09/2026.
- The account-status lifecycle since 01/11/2026. This means: Gate A `reviewDecision`, Verified-only
  visibility, decision emails and verify reminders, and scheduled jobs on cron-job.org. The Console
  transaction-rights restriction is kept on as a second safety net.

**Long-lead items already cleared:**
- the Stripe live account and business verification (KYB);
- Postmark live, with `roguetalent.co` DKIM, Return-Path and DMARC set up.

**Not done:**
- solicitor sign-off (nothing has been sent yet);
- the accountant's answers;
- the human developer review;
- review tool stage 2 (in progress);
- the model 18+ check (branch `rt-fb-03-verified-id-age-check`, commit 74e480c9a, held);
- the live marketplace;
- the domain;
- the secret rotation and moving the repo to private.

## 2. Launch decisions

| # | Decision | Status |
| --- | --- | --- |
| D1 | Client identity verification (SAF-03) live for launch | Decided, Neil 24/09/2026. Active on test. |
| D2 | Account-status lifecycle cut over **before** launch | Decided, Neil 24/09/2026. Active on test since 01/11/2026. |
| D3 | Solicitor signs off the licence wording before launch; in-app wording stays DRAFT until then | Hard gate. Brief ready (`docs/ceo/packs/solicitor-brief-tranche-a.md`), not yet sent. |
| Gate A | Approval = operator-set metadata `reviewDecision` (`approved` / `declined`). Sharetribe user approval OFF. | Decided, Neil 30/09/2026. |
| Scope | No ethnicity filter, no Google sign-in, no Team page, no casting board at launch | CEO decision 29/11/2026 |
| Free dates | Accept that time slots can be fetched through Sharetribe's public API; our site loads them only for viewers who are allowed to see them; question L11 goes to the solicitor | CEO decision 29/11/2026 |
| B7 | Launch shape: invite-only London, public after 4 to 6 clean weeks | With the board (CEO recommends yes) |

**How invite-only works (CEO to confirm):** the site is public, but only invited models and clients are
given `reviewDecision: approved`. Everyone else stays Pending and cannot be seen, book or be booked. The
waitlist page collects everyone else. No "private marketplace" switch is needed.

## 3. Critical path (from the advisor, with owners and dates)

"This week" means 30/11/2026 to 04/12/2026.

| # | Item | Owner | Lead time | Target | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | Solicitor, tranche A (launch gate) then B | CEO drafts, Neil sends and approves spend (B4) | 6 to 10 weeks | Send this week; first advice 08/01/2027; final wording 12/02/2027 | Pack ready 29/11 |
| 2 | Accountant: VAT agent or principal, DAC7, which entity invoices | CEO drafts, Neil sends | 2 to 4 weeks | Send this week; answer 08/01/2027 | Pack ready 29/11 |
| 3 | Stripe tax reporting (DAC7) preview request | Neil pastes the message | Stripe's timing | This week. Fallback trigger 18/01/2027 (four weeks before launch). | Pack ready 29/11 |
| 4 | Human developer reviewer: scope, fixed price, shortlist | CEO prepares, Neil approves spend (B5) | 2 to 3 weeks to find, 1 week to review, 1 to 2 weeks for fixes | Engaged 18/12/2026; review 04/01 to 15/01/2027; closing statement 05/02/2027 | Pack ready 29/11 |
| 5 | Rotate the leaked Sharetribe secret, then take the repo private | Neil (about 15 minutes, with the script) | Same day | This week (B12) | Not started |
| 6 | Confirm the Sharetribe plan and live cost | Neil (about 5 minutes, Console) | Same day | This week (B10) | Not started |
| 7 | Review tool stage 2; model 18+ check merged; test cutover verified end to end; this runbook | CEO (developer builds) | 2 to 3 weeks | By 18/12/2026, so the reviewer sees final code | Stage 2 in progress; runbook done 29/11 |
| 8 | Waitlist page on roguetalent.co; 15 interviews | CEO; Neil approves publishing | 2 to 4 weeks | Waitlist live in December | Not started |
| 9 | Part-time operations and safety reviewer before go-live | Board decision (B6) | 3 to 4 weeks | In place and trained by 05/02/2027 | With the board |
| 10 | Live marketplace build (steps 2 and 3 below) | One scripted 90-minute sitting, Neil with the CEO guiding | 1 sitting | Week of 01/02/2027, after items 4 and 6 | Not started |
| 11 | Live verification with real money, then the go-live gates | Neil (real money), CEO prepares | 1 week | Week of 08/02/2027; open from 15/02/2027 at the earliest | Not started |

**Other pre-launch items, outside the advisor's list:**
- ICO data protection fee (Neil as CFO; the CEO prepares the answers).
- Insurance: public liability, professional indemnity and cyber (Neil as CFO; the CEO prepares a broker
  brief).
- Rogue Talent's own social accounts, and the footer links fixed (Neil).
- Replacing the built-in Sharetribe emails that say "listing" (ListingApproved, UserPermissionsChanged) with
  our own (developer).
- Putting the solicitor's final wording into the app and the Console pages (developer and Neil, 1 to 3 days
  after item 1).

**The schedule risk:** the solicitor drives the date. If final wording arrives on 12/02/2027, the in-app
wording update pushes the opening into the second half of February. That is still inside the window.

---

## 4. The steps in detail

### Step 1 - Before the live build (Neil and external, start now)

- **Legal:** send tranche A (critical path item 1). The age-assurance question is in the pack
  (`docs/ceo/packs/attachments/age-assurance-approach.md`).
- **Accountant and Stripe DAC7:** items 2 and 3. If Stripe preview access is not granted by 18/01/2027,
  build the fallback described in `docs/compliance-open-items.md` section 1: collect the tax details
  ourselves, gated before payout.
- **Stripe Identity in LIVE mode.** The Sandbox settings may not carry over (noted 29/09/2026). Set up:
  - Identity **branding** (accent `#2B57FF` and the Rogue Talent icon);
  - **Synthetic Identity Protection** (Identity > Enable product enhancements);
  - a live **restricted key** with only Identity "Verification Results" and "Recent Detailed Verification
    Results" set to Read. Without it no client can become verified, because the 18+ check fails closed.
- **Social accounts:** create Rogue Talent's own accounts, then update the footer links in Console >
  Content > Footer. Today they point at Sharetribe's own Facebook, X and YouTube (RT-FB-05). They must not go
  live like that. Remove the icons if the accounts aren't ready.
- **Google sign-in: out of launch scope.** Leave `REACT_APP_GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`
  unset on live, so the button stays hidden.
- **Scheduled jobs for live:** create new cron-job.org jobs pointing at roguetalent.co, using a **new
  live-only `CRON_SECRET`** (never reuse the test one):
  - decision emails every 10 minutes (`/api/cron/review-decision-emails`);
  - the verify reminder daily at 09:00 Europe/London (`/api/cron/verify-nudge`).

  If the repo has become a private standalone repo by then, GitHub Actions schedules are an alternative.
  Use one scheduler only.
- **Sharetribe plan (B10):** confirm the plan in Console before creating the live marketplace. Plan names:
  Build, Live and Hold. Only Live allows real users and transactions. **To confirm in Console.**
- **Model 18+ check:** with a test model that has finished Stripe onboarding, confirm that
  `stripeAccountData.individual.dob` and `individual.verification.status` come through. Check presence only:
  never read the value. Then merge 74e480c9a. Add `sendSafeguardingAlert` on the model under-18 path
  (userType `model`, source "Stripe Connect (model KYC)"). Details: `docs/cutover-activation-test.md`
  Stage B.

### Step 2 - Create the live marketplace and apply config (the 90-minute sitting; Neil runs every write, the CEO prepares and guides)

1. **Create the live Sharetribe marketplace** (separate from `ndstealth1-test`). How the live environment is
   created under the Live plan: **to confirm in Console**. Create and note, for the live environment only:
   - the Marketplace API app client ID and secret;
   - the Integration API app ID and secret.

   Store them only in the live Railway service.
2. **Bucket A (code)** applies itself when the app is deployed to the live service. This covers listing and
   user types and fields, categories, the search display, `en.json`, the landing pages and the booking-v2
   client map. The ethnicity filter removal ships here.
3. **Bucket B (flex-cli, against live):**
   - Push `ext/transaction-processes/booking-v2` as `default-booking`, then `update-alias` `release-1` to
     the new version. Confirm the version numbers on live: they will not match test's v5.
   - Apply the search schema (`flex-cli search set`, from `config/assets/SEARCH-SCHEMA.snapshot.txt`). This
     is easy to forget: a field shows in the app but cannot be filtered until it runs.

   The CEO prepares the exact commands with real values, one at a time.
4. **Hosting mode = Custom code** (Console > Build > Advanced > Hosting mode). Then set the **Marketplace
   URL** (Build > General > Domain) to `https://roguetalent.co`. Without this, Sharetribe hosts its own stock
   copy of the site, and every email link points there (found on test, RT-FB-07).
5. **Bucket C (manual Console, per environment).** Reproduce from `docs/config-as-code-hand-list.md`
   section C, then compare against test:
   - **Access control:**
     - "approve users who want to join" **OFF** (Gate A, 30/09/2026);
     - **listing approval ON** (a submitted profile stays hidden until the reconcile publishes it as
       Verified);
     - private marketplace **OFF**;
     - **transaction-rights restriction ON** at launch, as a second safety net. Approving a client then means
       setting `reviewDecision` **and** granting transaction rights. CEO recommendation; the board confirms
       at go-live.
   - **Stripe Connect:** the live platform account and live secret key.
   - **Commission (CFO): customer 15%, provider 0%.** Our server reads this setting at every booking. Neil
     sets it, and the CEO checks the first live booking's line items. Correction to v2, which said to leave
     it empty.
   - **Branding asset = `#2B57FF`.** The Console value overrides the code default.
   - **Social login:** none (Google is out of scope).
   - **Redo the Console copy pass on live.** Pages, footer and built-in email texts are per marketplace, so
     the test fixes do not carry over:
     - the solicitor-approved Terms and Privacy;
     - the Safety page and FAQ, including the Bucket B verification wording in
       `docs/console-copy-corrections-2026-09-22.md` (true on live, because D1 is live);
     - the built-in emails that say "listing", unless they have already been replaced with our own.
   - **Staff accounts:** set up reviewer accounts with metadata `roles: ["reviewer"]`, and set admins in
     `REVIEW_ADMIN_USER_IDS` (env only).

### Step 3 - Environment, domain and security (Neil sets values; the CEO prepares the list)

- **Live Railway service environment variables** (names only; values never go in chat or the repo):
  - **Sharetribe:**
    - `REACT_APP_SHARETRIBE_SDK_CLIENT_ID`
    - `SHARETRIBE_SDK_CLIENT_SECRET`
    - `SHARETRIBE_INTEGRATION_CLIENT_ID`
    - `SHARETRIBE_INTEGRATION_CLIENT_SECRET`
  - **Stripe, all live mode:**
    - `REACT_APP_STRIPE_PUBLISHABLE_KEY`
    - `STRIPE_SECRET_KEY`
    - `STRIPE_IDENTITY_RESTRICTED_KEY`
    - `STRIPE_IDENTITY_WEBHOOK_SECRET`
    - `STRIPE_CONNECT_WEBHOOK_SECRET`
  - **Feature switches:**
    - `REACT_APP_IDENTITY_VERIFICATION_ENABLED=true`
    - `REACT_APP_ACCOUNT_STATUS_FLOW_ENABLED=true`. Set this last, after listing approval is on and the
      staff accounts exist.
  - **Jobs and staff:**
    - `CRON_SECRET` (new, live only)
    - `REVIEW_ADMIN_USER_IDS`
  - **Email:**
    - `POSTMARK_SERVER_TOKEN`
    - `POSTMARK_FROM_EMAIL`
    - `SAFETY_ALERT_EMAIL`
  - **Site:**
    - `REACT_APP_GOOGLE_MAPS_API_KEY` (restricted to the live domain)
    - `REACT_APP_MARKETPLACE_ROOT_URL=https://roguetalent.co`
    - `REACT_APP_ENV=production`
    - `REACT_APP_SENTRY_DSN` (a separate live Sentry project)
- **Stripe live webhooks**, pointing at roguetalent.co:
  - Identity (`/api/stripe-identity-webhook`: verified, requires_input, redacted);
  - Connect `account.updated` (`/api/stripe-connect-webhook`, connected accounts).
- **Sharetribe outgoing email address** (Console, live only): a `roguetalent.co` sender. This needs
  Sharetribe's own sender-domain check, so allow lead time.
- **Domain:** point `roguetalent.co`'s web record at the live Railway service, then check SSL. Leave the
  Google Workspace MX records untouched.
- **Secret rotation and the private repo:** these should already be done in week 1 (critical path item 5).
  If not, they block live: rotate the leaked Sharetribe secret first, then migrate the repo, then re-arm
  `core.hooksPath` and reconnect Railway.
- **Monitoring:** a Sentry project for live.

### Step 4 - Review gate, then verify on live

- **Human developer review closed:** a signed statement of "no open Critical or High findings" against the
  launch commit (`docs/ceo/packs/human-reviewer-brief.md`).
- **Verification pass on live** (real money; Neil drives, the CEO guides from outside, with no automation
  on live):
  1. a model goes through onboarding, review approval, Stripe and Verified, then becomes visible;
  2. a client goes through sign-up, business details, Stripe Identity and approval;
  3. a small real booking is taken, released, and refunded or cancelled;
  4. the line items show the 15% customer fee and 0% provider fee;
  5. a dispute path is checked;
  6. the search filters work;
  7. every email arrives and does not go to spam (approval, booking, safety alert).

### Step 5 - Go-live gates (all must be true), then the invite-only launch

1. **Legal:** solicitor sign-off of tranche A. The final wording is in the app and on the live Console pages.
   No DRAFT notices remain.
2. **Tax:** the accountant's VAT answer is reflected in the pricing wording ("15%" or "15% + VAT"). The DAC7
   route is in place (Stripe preview access granted, or the fallback built).
3. **Human review** closed (step 4).
4. **Safety:**
   - the model and client 18+ checks are live;
   - SAF-29 reporting is live, and `safety@roguetalent.co` is monitored;
   - the operations and safety reviewer is in place;
   - the SLAs in `docs/compliance-open-items.md` section 4 can be honoured.
5. **Copy truth:**
   - every public claim about fees, safety and verification is true on live;
   - the "clients are ID-verified" and "every model is ID and bank verified" sign-up lines hold, because D1
     and D2 are both live;
   - there are no Sharetribe social links in the footer.
6. **Security:** the secret is rotated, the repo is private, and live credentials exist only in the live
   Railway service.
7. **Company:** the ICO fee is paid and insurance is in place.
8. **Board yes** to go live (reserved matter 2), with the CEO's go/no-go recommendation and an advisor
   review.

Then onboard the first hand-picked London models and invited clients (`docs/path-to-first-ten-models.md`,
and the advisor's first-90-days plan). The first client booking is the **first £1**. Go public after four to
six clean weeks, subject to the board (B7).

---

## Fast-follow (after the first £1, not launch-blocking)

- Solicitor tranche B (L3, L6, L7, L8, L9, L10), unless the solicitor says an item must come before launch.
  (L8 confidentiality is needed before any reviewer other than Neil starts.)
- Review tool stage 3 (reviewer emails). The Team page stays out of scope.
- Google sign-in, the casting board, and the ethnicity filter (to be revisited after the answer to L6).
- The SAF-25 behavioural test (needs a full booking-to-review cycle).
- Real photography (COS-11) and the remaining screenshot-pass areas.

## Critical path, short version

**Solicitor, then the human review, then one 90-minute live build sitting.** Everything else fits around
those three. Neil's four sends this week (solicitor, accountant, Stripe, reviewer), plus the secret rotation
and the plan check, are what keep a launch between 15/02/2027 and 31/03/2027 realistic.
