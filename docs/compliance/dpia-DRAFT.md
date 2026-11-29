# Data protection impact assessment - safety, identity and safeguarding processing (DRAFT)

| | |
| --- | --- |
| **Status** | **DRAFT** - not approved. For advisor (Fable) review, then sign-off by the controller (section 7). |
| **Controller** | Uncommon Enterprises Ltd, trading as Rogue Talent (company number [NUMBER], [REGISTERED OFFICE]) |
| **Owner** | [NAME], data protection lead (no statutory DPO; see 7.2) |
| **Drafted by** | CEO (Claude), 29/11/2026 |
| **Date** | 29/11/2026. No real personal data is processed yet: test marketplace only |
| **Review date** | Before the invite-only go-live decision; then before public launch; then by **29/11/2027** at the latest |
| **Structure** | ICO DPIA template: Steps 1-7 |

AI-drafted; not legal advice. Fable's L5 says "write a DPIA"; L6, L11 and L15 feed in. The appropriate policy document (`appropriate-policy-document-DRAFT.md`) covers the Schedule 1 conditions relied on here. Product changes use the **PC-xx** numbers from `osa-illegal-content-risk-assessment-DRAFT.md`, section 8.

---

## Step 1 - Identify the need for a DPIA

**What the project aims to achieve.** Keeping a marketplace that arranges in-person shoots safe:
- checking that everyone is a real, adult person or business;
- letting a person review every account before it can act;
- taking and acting on safety concerns, including about possible children, trafficking and coercion;
- showing models' free days only to clients who can book;
- letting models show their ethnicity for casting if they choose;
- sharing information with the police and the National Crime Agency when needed.

**Why a DPIA is needed.** The processing involves several of the ICO's "likely high risk" indicators:
- biometric data (selfie matching through Stripe Identity);
- special category data (ethnicity; and health or sex life, which can appear in safety reports);
- criminal offence data (allegations in safety reports and flagged cases);
- data about people who may be children (suspected under-18 sign-ups);
- decisions that deny someone access to a service (declines, suspensions and bans, including without telling them why);
- data that, if it leaked, could put people at physical risk (where a model will be and when; who raised a concern about whom).

The ICO's screening criteria are met several times over, so the DPIA is mandatory, not optional.

---

## Step 2 - Describe the processing

### 2.1 Nature of the processing

| Ref | Processing | Data | Source | Where it is held | Who can see it |
| --- | --- | --- | --- | --- | --- |
| **A** | **Identity and age checks (Stripe)** | Clients: ID document image, a selfie matched to it, and the date of birth read from the document, all through Stripe Identity. Models: Stripe Connect onboarding (name, date of birth, address, bank details; often a database match, not a document); proposed Stripe Identity for models too (B16). Everyone: the 18+ tick box and its timestamp | The person, through Stripe's own flow | **Stripe** holds the documents, selfies and dates of birth. **We** hold only: `identity_verified`, `age_verified_18plus`, `age_check_failed` (booleans), the Stripe session id, and the tick-box flag and time (`protectedData`). The date of birth is read into server memory to work out 18+ and is never stored or logged (`server/api-util/ageCheck.js`, `stripeIdentity.js`) | The person (their own status); reviewers see the result only, never the document; the operator in Console |
| **B** | **Account review and flagged cases** | Profile, photos, city, attributes, bio; client business details (company name, number, address, website, contact name); the result of the identity check; reviewer decisions and reasons; for a flag: category (suspected under 18, photos may not be theirs, signs of coercion, other), the reviewer's note, who flagged and when | The person; Companies House and the client's website (looked up by the reviewer); reviewers | Sharetribe user metadata and private data. The decision audit (`reviewedAt`, `reviewedBy`, `reviewLog`) is in **public** metadata. A flag leaves `reviewHold: true` and an encrypted case record (`reviewCase`, AES-256-GCM, only the server can open it) in public metadata. The decline note is in the person's private data. The flag alert email goes to safety@roguetalent.co (Postmark) | Reviewers (role in operator-only metadata): an allow-listed view with no email, phone, date of birth, decline note, identity session id or Stripe details. Admins and safety leads: the case. The person: their own status, and the neutral `reviewHold` marker if they inspect their account data (Fable finding 7) |
| **C** | **Safety reports (SAF-29)** | Reporter's name and email; category; free-text description (can include allegations, health, sex life, and details of a third party); the related booking and party | Reporter (logged in or out) | **Today:** the full report is written to the server log in plain text (Railway); appended to the **reporter's** private data; emailed to safety@roguetalent.co | The operator (logs, Console, inbox) |
| **D** | **Availability calendar (L11)** | A model's free and busy days (day level) | The model | Sharetribe availability (time slots) | Shown on our site only to clients the app would let book now. Fetchable through Sharetribe's public API by anyone who knows the listing id (CEO accepted, 29/11/2026) |
| **E** | **Ethnicity** | One or more ethnicity options on a model profile | The model | Listing public data | **Today:** required, shown publicly and usable as a search filter (`src/config/configListing.js`). **Proposed (L6):** optional, with its own explicit-consent tick; shown on the profile only if given; no filter; not in keyword search |
| **F** | **Reviewer access** | As B; plus reviewer roles, and reviewer identity in the audit trail | Operator | Operator-only metadata for roles; public metadata for `reviewedBy` (a UUID that resolves to the reviewer's display name) | Reviewers; admins (`REVIEW_ADMIN_USER_IDS`, environment only) |
| **G** | **Law-enforcement and safeguarding sharing** | What is needed for a case: account data, the profile, messages, booking details, the case record; for an NCA report, the content, upload time, IP and login data, and the user's identifiers (SI 2026/268 Schedule 1) | Our records; Sharetribe (IP and login data, to be confirmed) | The NCA reporting portal; police; the Modern Slavery and Exploitation Helpline; the external escalation record on the case (R08, to be built) | The safety lead who makes the report |

**Processors (data processing agreements to accept, Fable L4):**
- Sharetribe: marketplace data, messages and images.
- Stripe: payments, Connect and Identity. Fable to confirm Stripe's role for Identity, which may be partly controller (see Step 5, R1).
- Postmark: email.
- Railway: hosting and logs.
- Sentry: error logs.
- Google Maps: city search.

Data locations and transfer mechanisms (the UK IDTA or Addendum, or the UK-US data bridge) are **to be confirmed** for each one. See R15.

### 2.2 Scope

- **Volume:** invite-only launch with about 25 models and 10 clients, then public launch.
- **Frequency:** an identity check once per person; review at sign-up and on resubmission; safety reports occasional.
- **Retention:** see the schedule in 2.5.
- **Geography:** UK at launch; international expansion planned. Each new country triggers a review of this DPIA.

### 2.3 Context

- **Who the people are.** Models are self-employed adults, mostly young women. Clients are business contacts. Both have a contract with us.
- **Vulnerable people.** Some people this processing touches may be vulnerable: someone under 18 who has signed up by mistake or on purpose; a person who is being trafficked or controlled; a victim of intimate image abuse.
- **What people expect.** They will expect identity and safety checks on a marketplace like this. They will not expect:
  - their free days to be readable outside the site (L11);
  - a flag to stop them being told why they were declined;
  - their data being shared with the police.

  So transparency matters.
- **Public concern.** There is public concern about age verification data and biometric data. That is why we hold no documents ourselves.
- **Novelty.** Nothing novel in the technology. The review tool and the sealed case record are our own builds, reviewed by Fable (`docs/ceo/reviews/2026-11-29-review-tool-stage2-fable.md`).
- **Codes and guidance:** the ICO's age assurance opinion and children's code (we are not likely to be accessed by children, if the children's access assessment holds); Ofcom's illegal content codes; the NCA reporting regulations.

### 2.4 Purposes

- **A:** stop under-18s and fake identities using the service; let models and clients trust who they are dealing with; meet the go-live conditions in the children's access assessment.
- **B:** decide who may use the service; stop harm before it happens; deal with concerns about children, coercion or stolen photos without alerting someone who may be causing harm.
- **C:** let anyone raise a safety concern and get it acted on.
- **D:** let approved clients see when a model is free, without publishing her schedule to the world.
- **E:** let models who wish to say how they identify, for casting briefs that ask for it, without anyone filtering people out by ethnicity.
- **F:** let a small team review accounts without seeing more than they need.
- **G:** meet our legal duty to report CSEA to the NCA; get help to people at risk; respond properly to police requests.

**Benefit to individuals and to us:** models' physical safety; a trustworthy marketplace; compliance with the Online Safety Act.

### 2.5 Retention schedule (proposed)

| Data | Period | Basis |
| --- | --- | --- |
| Identity check results (booleans, session id) | Life of the account, plus 6 years after closure | Needed to show the 18+ rule was applied; the limitation period for claims |
| Documents, selfies and dates of birth held by Stripe | Stripe's own retention (to be confirmed in Stripe's terms) | We do not hold them |
| 18+ tick box and timestamp | Life of the account, plus 6 years | As above |
| Review decisions and audit trail | Life of the account, plus 6 years | Accountability |
| Flagged cases and safety reports **upheld** (any action taken) | **6 years** from case closure | Fable L15 (judgement); limitation period |
| Flagged cases and safety reports **cleared** (no action) | **12 months** from case closure | Fable L15 (judgement) |
| NCA report reference | **5 years** from issue | SI 2026/268 reg 8(1)(a) |
| CSEA content and associated data sent to the NCA | **1 year** from the report, then deleted unless the upheld-case rule keeps the case record (not the content) | SI 2026/268 reg 8(1)(b) |
| Server logs containing safety data | Must not exist after PC-03. Until then, the Railway log retention period (to be confirmed) | Minimisation |
| Availability (free and busy days) | Rolling; past days are of no use and should be dropped as Sharetribe allows | Minimisation |
| Ethnicity | Until the model removes it or withdraws consent, then deleted at once | Consent |
| Platform-reporting records (not part of this DPIA) | 5 years | Fable, accountant answers |

The privacy notice must state these periods (Fable L4, L15).

---

## Step 3 - Consultation process

| Who | How | When |
| --- | --- | --- |
| Advisor (Fable) | Review of this draft, the appropriate policy document and the safeguarding guidance; earlier code review of review tool stage 2 | Next session |
| Reviewers and safety lead(s) | Walk-through on test; feedback on what they need to see, so the reviewer view stays minimal | Before go-live |
| Models (first 10 invite-only) | Short structured questions after onboarding: are the identity check, the free-days visibility and the ethnicity choice clear and acceptable? | First 6 weeks |
| Processors | Accept standard DPAs; confirm data locations; ask Sharetribe what IP and login data it holds (for NCA reports) | Before go-live |
| ICO | Not needed unless a high residual risk remains after measures (prior consultation, Article 36). None expected | n/a |

---

## Step 4 - Necessity and proportionality

**Lawful bases (Article 6) and conditions (Articles 9 and 10):**

| Ref | Article 6 | Article 9 / 10 and DPA 2018 | Note |
| --- | --- | --- | --- |
| A | 6(1)(b) contract (the Terms make identity and age checks a condition of booking and going live); 6(1)(f) legitimate interests (user safety, fraud prevention) | Biometric selfie matching: Article 9(2)(a) explicit consent, collected in Stripe's flow. Fable to confirm whether Stripe or we are the controller for the biometric step | No UK law requires age verification here (Fable L5). The check is our safety choice, and the children's access assessment relies on it |
| B | 6(1)(b); 6(1)(f) | Criminal offence data, and any special category data in notes: DPA 2018 s.10(5) and Schedule 1, Part 2 para 10 (preventing or detecting unlawful acts) and para 18 (safeguarding of children and of individuals at risk), extended to criminal offence data by Part 3 para 36. The appropriate policy document is required | The no-email decline is justified by para 10 and para 18 (telling the person could prejudice the purpose). It must be backed by an appeals route (PC-16) |
| C | 6(1)(f) | As B | Free text is uncontrolled. Minimise what we copy out of it |
| D | 6(1)(b) (the model chooses to offer days for booking) | n/a | Free and busy days are low-sensitivity personal data (Fable L11) |
| E | 6(1)(a) consent | Article 9(2)(a) explicit consent: its own tick, separate from the Terms, withdrawable at any time | Not required; not a filter (Fable L6; Equality Act 2010 risk) |
| F | 6(1)(f) | As B, for the case data reviewers see | Reviewers bound by the undertaking (L8) |
| G | NCA reports: 6(1)(c) legal obligation (OSA s.66; SI 2026/268). 999 calls: 6(1)(d) vital interests. Police 101, the helpline, and police requests: 6(1)(f) | Schedule 1 para 10 and para 18 (via para 36 for criminal offence data); Article 9(2)(c) vital interests where the person cannot consent. For police requests, the Schedule 2 Part 1 para 2 exemption (crime and taxation) lets us disclose without telling the person, where telling them would prejudice the purpose | Written requests only, except in an emergency; every disclosure recorded |

**Data minimisation in the design (already built):**
- We never hold ID documents or selfies.
- The date of birth is used in memory and thrown away; only booleans are stored.
- Safeguarding alerts carry a user id and category, not a date of birth or document detail.
- The reviewer view is allow-listed: no email, phone, date of birth or Stripe details.
- Flag details are sealed so only the server can read them; nothing readable about the concern is left on the person's account.
- Free dates are not shown on our site to people who cannot book.
- Profiles show city only, never an address.

**Accuracy:**
- The identity results come from Stripe.
- A wrong flag can be cleared, and clearing is the first outcome on R08.
- Notes are append-only, so corrections are new entries, not silent edits.

**Transparency (gap).** The current privacy text has wrong statements about date of birth and ID (Fable L4). The rewrite must cover:
- the safety review;
- law-enforcement sharing;
- free-days visibility ("not shown on your public profile, but not secret": PC-17);
- the ethnicity consent;
- the retention periods;
- the fact that we may not tell someone why an account was declined where telling them could put someone at risk.

**Individual rights:**
- Access requests are answered, with safety notes and reporter identities withheld where Schedule 2 exemptions apply: crime (para 2), and other people's data (Part 3 para 16). Each withholding decision is recorded.
- Rectification and erasure are honoured, except where the retention schedule requires us to keep records.
- Objection to legitimate-interests processing is considered case by case. Safety records usually override.

**Processors and transfers:** see R15.

**Function creep is prevented by:**
- the appropriate policy document's purpose limits;
- no marketing use of identity or safety data;
- ethnicity never used for search or ranking.

---

## Step 5 - Identify and assess risks

Likelihood: remote, possible or probable. Severity: minimal, significant or severe. Overall: low, medium or high.

| # | Risk to individuals | Likelihood | Severity | Overall |
| --- | --- | --- | --- | --- |
| R1 | ID documents or selfies exposed in a breach | Remote (we hold none; Stripe does) | Severe | Low |
| R2 | A date of birth leaks through logs or Sentry | Remote (never logged by design) | Significant | Low |
| R3 | A genuine adult is wrongly refused (failed document read, missing date of birth, false selfie mismatch), which may also affect some groups more than others (fairness) | Possible | Significant | **Medium** |
| R4 | Flag or case details seen by the wrong people: other reviewers beyond need, the person (public `reviewHold`/`reviewCase` markers), or anyone who can link `reviewedBy` to a reviewer's name | Possible | Severe | **High** |
| R5 | Safety report text (allegations, health, sex life, third parties) sits in plain-text server logs and in a mail inbox, without access control or retention limits | Probable (every report) | Significant | **High** |
| R6 | A wrongly flagged person is left in limbo or treated unfairly (a no-email decline with no reason and no resubmit) | Possible | Significant | **Medium** |
| R7 | Case records about cleared people are kept too long | Possible | Significant | **Medium** |
| R8 | Information is disclosed to someone pretending to be police, or more is shared than needed | Remote | Severe | **Medium** |
| R9 | A decline email tips off a trafficker or controller who reads the person's inbox, putting the person at risk | Possible | Severe | **High** |
| R10 | A model's free days are used to track or approach her (public API) | Possible | Significant | **Medium** |
| R11 | Ethnicity collected as a required field and used as a filter: special category data without explicit consent, plus discrimination | Probable (current configuration) | Significant | **High** |
| R12 | A reviewer misuses what they see (copies photos, contacts a model off-platform) | Remote | Significant | Low |
| R13 | Console "log in as" a reviewer: actions recorded under the wrong person (Fable finding 11) | Possible | Significant | **Medium** |
| R14 | Transfers to processors outside the UK without a valid mechanism | Possible | Significant | **Medium** |
| R15 | Data processors' locations and terms unknown (same as R14, plus no DPA accepted) | Possible | Significant | **Medium** |
| R16 | CSEA content kept for the NCA's one-year period is accessed, copied or kept longer than allowed | Remote | Severe | **Medium** |
| R17 | The privacy notice misdescribes the processing (date of birth and ID statements wrong today) | Probable | Significant | **High** |
| R18 | An access request reveals who reported someone, or a safety lead's notes, putting the reporter at risk | Possible | Severe | **High** |

---

## Step 6 - Identify measures to reduce risk

| # | Measure | Effect on risk | Residual risk | Measure approved |
| --- | --- | --- | --- | --- |
| R1 | Stripe holds all documents; we store only booleans. Accept Stripe's DPA. Fable to confirm Stripe's controller or processor role for biometrics | Reduced | Low | [ ] |
| R2 | Keep the "never persist, never log" rule in `ageCheck.js`; Fable checks it in the pre-launch review | Reduced | Low | [ ] |
| R3 | Allow a retry. A safety lead can record a manual check (B13(5): clear a suspected under-18 only if Stripe says Verified, or the lead records what they checked). Collect Stripe's accuracy and fairness evidence (children's access assessment). Tell the person how to get help | Reduced | Low | [ ] |
| R4 | Built: sealed case record; allow-listed reviewer view; identical 404 for non-reviewers. To do: generic staff display names now (Fable finding 7); case access log (R08 open question 9; PC-04); server-side case store before public launch (PC-22; costs money); board accepts the remaining public markers for invite-only (B14(b)) | Reduced | **Medium** (invite-only), Low after PC-22 | [ ] |
| R5 | PC-03: log only the report id and category; store reports in the safety lead's case store; limit who can access the safety inbox; delete per the retention schedule. Confirm Railway's log retention and purge existing test logs | Reduced | Low | [ ] |
| R6 | Clearing is the first R08 outcome. Neutral message with a contact route (B13(2)). Appeals recorded (PC-16). A soft rule that the flagger should not decide alone where there is a second lead | Reduced | Low | [ ] |
| R7 | Retention schedule (2.5): 12 months for cleared cases, 6 years for upheld. A monthly deletion check by the data protection lead until it is automated | Reduced | Low | [ ] |
| R8 | Disclose to police only on a written request (a police data protection request form, or an email from a police address that we verify by calling the force back on a number we look up), except in an emergency (999). Record what, to whom, why and the legal basis on the case. Disclose the minimum | Reduced | Low | [ ] |
| R9 | No email by default after a flag for suspected under-18 and coercion (B13(1)); the standard email only for stolen photos | Reduced | Low | [ ] |
| R10 | Built: the UI gate (638afc78a); day level only; city only. To do: PC-17 copy. Accept the public API residual (CEO decision 29/11/2026) | Reduced | **Medium** (accepted) | [ ] |
| R11 | PC-10: optional field, its own explicit-consent tick, no filter, not in keyword search; delete on withdrawal | Reduced | Low | [ ] |
| R12 | Reviewer undertaking (L8); allow-listed view; access log; training | Reduced | Low | [ ] |
| R13 | Refuse review actions from a "logged in as" session (`authInfo().isLoggedInAs`; Fable finding 11; PC-05) | Eliminated | Low | [ ] |
| R14, R15 | Accept each processor's standard DPA; record its location and transfer mechanism; add them to the privacy notice | Reduced | Low | [ ] |
| R16 | Never download, copy, screenshot or forward suspected CSAM. Hide it in place and restrict access. Report it to the NCA. Delete it at the end of the regulation 8 period. Ask Sharetribe how hidden images are stored and deleted (risk assessment action A4) | Reduced | Low | [ ] |
| R17 | Privacy notice rewrite (Fable L4; Terms and privacy redraft, priority 1) | Eliminated | Low | [ ] |
| R18 | Apply the Schedule 2 exemptions (crime; other people's data); never disclose a reporter's identity without their consent; record each decision | Reduced | Low | [ ] |

**Prerequisite outside this DPIA:** pay the ICO data protection fee for Uncommon Enterprises Ltd before processing real users' data (`docs/compliance-open-items.md`, added 29/11/2026).

---

## Step 7 - Sign off and record outcomes

| Item | Name / date | Notes |
| --- | --- | --- |
| Measures approved by | [NAME], [DD/MM/YYYY] | Integrate the measures into the project plan, with dates and responsibility |
| Residual risks approved by | [NAME], [DD/MM/YYYY] | Two medium residuals remain for invite-only: R4 (public case markers, until PC-22) and R10 (free days through the public API). Neither is high, so ICO prior consultation is not needed |
| DPO advice provided | n/a | No statutory DPO (see 7.2). Advisor (Fable) review in its place, [DD/MM/YYYY] |
| Summary of advisor advice | [to complete] | |
| Advisor advice accepted or overruled by | [NAME], [DD/MM/YYYY] | If overruled, give reasons |
| Consultation responses reviewed by | [NAME], [DD/MM/YYYY] | Models' feedback at 6 weeks |
| This DPIA will be kept under review by | [NAME] | Before go-live, before public launch, each new country, and by 29/11/2027 |

### 7.1 Go-live conditions from this DPIA

PC-03, PC-05 (finding 11), PC-10, PC-16 and PC-17; the privacy notice rewrite; processor DPAs accepted; the ICO fee paid; this DPIA signed.

### 7.2 Data protection officer

At launch our core activities are not processing special category or criminal offence data **on a large scale**, nor large-scale systematic monitoring, so a statutory DPO is not required (Article 37). [NAME] is the data protection lead. Revisit at public launch, and if safety processing grows.
