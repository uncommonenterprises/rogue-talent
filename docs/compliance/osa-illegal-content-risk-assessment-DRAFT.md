# Online Safety Act - illegal content risk assessment (DRAFT)

| | |
| --- | --- |
| **Status** | **DRAFT** - not approved. For advisor (Fable) review, then board sign-off. Nothing here is published. |
| **Service** | Rogue Talent (roguetalent.co), a trading name of Uncommon Enterprises Ltd |
| **Owner** | [NAME], the individual accountable for online safety (Ofcom Code measure ICU A2) - board to appoint |
| **Drafted by** | CEO (Claude), 29/11/2026 |
| **Date of assessment** | 29/11/2026 (pre-launch; facts as built on the test site, `ndstealth1-test`) |
| **Next review** | Before the invite-only go-live decision; then before public launch; and in any case by **29/11/2027** (annual) |
| **Method** | Ofcom's four-step method: Risk Assessment Guidance and Risk Profiles, General and CSEA Risk Level Tables, Illegal Content Codes of Practice for user-to-user services |

This is AI-drafted and is not legal advice. It follows Fable's answer to L13 (`docs/ceo/advisor-2026-11-29-legal-accounting.md`): Rogue Talent is a regulated user-to-user service with no exemption, and needs a written illegal content risk assessment before launch. Changes the product needs are marked **PC-xx** and collected in one table at the end (section 8).

---

## 1. The service in scope

**Why the Act applies.** Users generate content that other users see:
- model profiles: photos, display name, city, physical attributes, rates and a short bio;
- reviews after a booking;
- enquiry and booking messages between a client and a model.

The service has UK users, and users do not need an account to see content. The "internal business service" exemption does not fit, because the users are outside businesses and self-employed models, not our own staff.

**What users can do (as built on test, 29/11/2026):**

| Feature | Who | Visible to | Notes |
| --- | --- | --- | --- |
| Model profile (photos, display name, city, attributes, rates, bio) | Models | Anyone, including logged-out visitors, once the profile is live | Goes live only after manual review (Gate A) and Stripe onboarding. Bio is plain text, with no links |
| Search and filters | Anyone | n/a | Filters on model attributes. Ethnicity is currently a required field and a filter (see PC-10) |
| Availability calendar (free and busy days) | Models set it | Only clients the app would let book now (active, approved, identity-verified if that check is on) | Since 638afc78a, our site loads free dates only for those viewers. Dates can still be fetched through Sharetribe's public API: the CEO accepted this on 29/11/2026 (L11) |
| Enquiry and booking messages | Started by clients; models reply | Only the two parties, plus the operator | Text only: message attachments are off (`messagingOptions.fileAttachments: false` in `src/config/configListing.js`). Not end-to-end encrypted. Models cannot start a conversation |
| Booking request | Clients | The model | Collects shoot type, location type (including "private residence"), description and exact address (SAF-10) |
| Reviews, two-sided, revealed at the same time | Both parties after a booking | Public on profiles | Includes a "Safety & respect" rating (SAF-25). Sharetribe cannot delete a review; the operator can edit it to neutral text (SAF-26) |
| Client profile | Clients | Models they contact | Display name, optional profile photo, company details visible to reviewers |
| Report a safety concern (`/report-concern`) | Anyone, logged in or out | Safety inbox | Linked from the footer, the booking page and the model request view (SAF-29) |

**Who uses it.** Professional models (self-employed individuals) and business clients: brands, agencies, photographers. Sole traders are allowed as clients. Business clients only; no consumers.

**Launch shape (board, 29/11/2026).**
- Invite-only London launch: about 25 hand-picked models and 10 clients, the first clients being Look Good Do Good brands.
- Public launch after 4-6 clean weeks.
- Then rapid international expansion.

**Nothing is live.** There is no live marketplace. This assessment describes the test build and has to be refreshed against the live configuration before go-live.

---

## 2. Step 1 - Understand the kinds of illegal content

### 2.1 Kinds of illegal content assessed

All 18 kinds of priority illegal content in Ofcom's Table 4 are assessed (section 3.2), with CSEA split into image-based CSAM, CSAM URLs and grooming as the guidance requires for user-to-user services.

Other (non-priority) illegal content considered:
- threatening and false communications offences (assessed with harassment);
- voyeurism or non-consensual recording at a shoot (offline, but arranged through the service; assessed with intimate image abuse).

### 2.2 Ofcom U2U Risk Profile - our answers (Figure 1)

Record that Ofcom's Risk Profiles were consulted: **yes, 29/11/2026** (Risk Assessment Guidance and Risk Profiles, Part 3 Table 9).

| Q | Risk factor | Y/N | Why |
| --- | --- | --- | --- |
| 1a-e, 1g | Social media, messaging, gaming, adult, forum, file-sharing service | N | None of these is the service type |
| 1f | Marketplace or listing service | **Y** | Models offer their services for booking; payments are taken |
| 2 | Child users | **Y (possible, not intended)** | 18+ only, but logged-out visitors can view profiles, and the 18+ check is not yet highly effective for every route (see the children's access assessment) |
| 3a | User profiles | **Y** | Model profiles with photos, city and attributes. Fake profiles (stolen photos) are a known risk |
| 3b | Anonymous profiles or access without an account | Partly | Content can be viewed without an account. Nobody can post or message without an account |
| 4a, 4b | User connections, group messaging | N | No following and no groups |
| 5a | Livestreaming | N | |
| 5b | Direct messaging | **Y** | Enquiry and booking messages |
| 5c | Encrypted messaging | N | |
| 5d | Commenting on content | N | Reviews are about a completed booking, not comments on content |
| 5e | Posting images or videos | **Y** | Portfolio photos and profile pictures. Not in messages |
| 5f | Posting or sending location information | **Y** | City on profiles; exact shoot address in booking requests; free and busy days for eligible clients |
| 5g | Re-posting or forwarding | N | |
| 6 | Posting goods or services for sale | **Y** | Model services with day, half-day and hourly rates |
| 7a | Searching user-generated content | **Y** | Search and filters |
| 7b | Hyperlinking | Partly | URLs can be typed into messages and reviews as plain text. The bio allows no links |
| 8 | Recommender systems | N | Search results only; no content or network recommender |

**General risk factors (apply to all services):**
- **User base demographics.** We expect most models to be young women. We have no data yet, because we are pre-launch. Ofcom's evidence is that women are disproportionately affected by harassment and stalking, coercive control, intimate image abuse and sexual exploitation. Clients are businesses, but sole-trader photographers are a higher-risk group, which is why the sole-trader rule (SAF-06) exists.
- **Business model.**
  - We earn a 15% customer-only booking fee, so there is a commercial pull towards less friction.
  - We have chosen the opposite: manual review of every account and identity checks before booking.
  - The plan for rapid international expansion is a risk factor: each new country changes users, language and law, so each one triggers a review (section 6).
- **Commercial profile.** A very small, early-stage operator. At launch the safety lead and reviewer is one person (the director, or possibly one other person). Limited capacity is a risk in itself, and it is why every control is designed to be quick to run.

### 2.3 How the service could be used to commit or facilitate offences

The highest-risk pattern is not illegal content sitting on the site. It is the service being used to **arrange an in-person meeting**: a "shoot" that is really sexual exploitation, a trafficked or controlled person listed as a model, or a client who uses a booking to find, isolate or follow a model. That is why the assessment weights offline harm arranged through the service, not only what users post.

---

## 3. Step 2 - Assess the risk of harm

### 3.1 Evidence used

| Input (Ofcom Table 5) | What we have |
| --- | --- |
| Risk factors from the Risk Profile | Section 2.2 |
| User complaints and reports | None. Pre-launch; test accounts only |
| User data (age, groups at risk) | None yet. Assumption above on demographics |
| Retrospective analysis of incidents | None |
| Register of Risks | Consulted for the harms in section 3.3 |
| Evidence from existing controls | Test-site verification of the review tool, age gates, residence boundary and safety reporting (`docs/pre-launch-human-review.md`); Fable's code review of review tool stage 2 (`docs/ceo/reviews/2026-11-29-review-tool-stage2-fable.md`) |
| Other information | Known patterns in the modelling industry: fake castings, advance-fee scams, so-called "TFP" (unpaid) shoots used to approach models, private "test shoots", and third parties managing models |
| Enhanced inputs | Not yet. Planned: structured feedback from the first 10 invite-only models on safety (consultation with users), and Fable's code reviews of each pre-launch flow (product testing) |

Because there is no live evidence, we have followed Ofcom's instruction to **err on the side of caution and choose the higher level** where the evidence does not settle it.

### 3.2 Risk levels - summary for all 18 kinds

"Now" means the risk as the service stands on test today, with the controls actually built and switched on. "After actions" is the expected level once the product changes and actions in this document are done. The board should judge go-live against the "after actions" column being true.

| # | Kind of priority illegal content | Now | After actions | Basis |
| --- | --- | --- | --- | --- |
| 1 | Terrorism | Low | Low | Marketplace factor only; every account manually reviewed; no free posting to the public beyond reviewed profiles |
| 2 | CSEA (overall) | **Medium** | Low | Section 3.3.4 |
| 2a | Image-based CSAM | **Medium** | Low | Section 3.3.4 |
| 2b | CSAM URLs | Low | Low | Account needed to post any text; no evidence; few factors |
| 2c | Grooming | **Medium** | Low | Section 3.3.4 |
| 3 | Hate | Low | Low | Text in bios, messages and reviews only; business users; reviewed accounts |
| 4 | Harassment, stalking, threats and abuse | **Medium** | **Medium** | Section 3.3.6 |
| 5 | Controlling or coercive behaviour | **Medium** | Low | Assessed with trafficking, section 3.3.2 |
| 6 | Intimate image abuse | **Medium** | Low | Section 3.3.3 |
| 7 | Extreme pornography | Low | Low | No nudity allowed in portfolios (reviewer check); no images in messages |
| 8 | Sexual exploitation of adults | **Medium** | **Medium** | Section 3.3.1 |
| 9 | Human trafficking | **Medium** | **Medium** | Section 3.3.2 |
| 10 | Unlawful immigration | Low | Low | London-only, UK Stripe accounts; no travel or visa services offered |
| 11 | Fraud and financial offences | **Medium** | Low | Section 3.3.5 |
| 12 | Proceeds of crime | Low | Low | All money moves through Stripe with KYC; collusive bookings with stolen cards are covered under fraud |
| 13 | Drugs and psychoactive substances | Low | Low | No goods for sale; reviewed accounts |
| 14 | Firearms, knives and other weapons | Negligible | Negligible | No goods for sale; nothing about the service enables this |
| 15 | Encouraging or assisting suicide or serious self-harm | Low | Low | No community, feed or group features |
| 16 | Foreign interference | Negligible | Negligible | No public discussion features |
| 17 | Animal cruelty | Negligible | Negligible | Reviewed portfolio images only |
| 18 | Cyberflashing | Low | Low | Messages cannot carry images. Model photos are reviewed; client profile photos are not checked yet (PC-19) |
| - | Other illegal content (threatening or false communications; voyeurism at a shoot) | Low | Low | Covered by harassment and intimate image abuse controls |

**Conclusion: Rogue Talent is a multi-risk service** (medium or high risk for two or more kinds of illegal harm, not counting the CSEA sub-kinds: Codes of Practice paragraph 5.6). Even after the actions, sexual exploitation of adults, human trafficking and harassment stay at medium, because the service arranges in-person meetings between strangers. In our judgement that is honest and should not be argued down. It means the Codes measures for multi-risk services apply (section 4.1).

### 3.3 Detailed assessments

Each harm sets out:
- how it could happen here;
- likelihood and impact;
- the controls that exist today, citing real features and whether they are switched on;
- the gaps;
- the actions.

#### 3.3.1 Sexual exploitation of adults (including advertising sexual services as "modelling")

**How it could happen here.**
- A "client" books a model for a "shoot" that is really a pretext for sexual activity, or pressures her once there.
- Someone advertises sexual services behind a model profile.
- A client uses lingerie, swimwear or "TFP" shoot types to approach models for sexualised content.

Ofcom links this harm to marketplaces (1f), user profiles (3a) and posting services for sale (6): we have all three.

**Likelihood: medium.** Several specific risk factors apply, there is no live evidence either way, and these patterns are well known in the industry. **Impact: high.** Serious physical and psychological harm to individuals, even if numbers are small.

**Existing controls.**
- Every model and client is reviewed by a person before approval (review tool stage 1 and 2, Gate A). The client checklist includes Companies House checks, an active company, a genuine business address, and "a business that would book models".
- Model reviewer checklist: "No nudity in photos", "Appears to be over 18", "Photos clearly show the same person".
- "Flag a safety concern" in the review tool hides the profile at once, sends no email to the person and alerts the safety inbox (categories: suspected under 18, photos may not be theirs, signs of coercion, other).
- Booking requests must state shoot type, location type, a description and the exact address (SAF-10). The model sees all of it before accepting and can decline any request for any reason.
- Private-residence controls:
  - a safety note on residence bookings (SAF-11);
  - the model's "I don't accept private-residence shoots" switch, which blocks such requests with a generic message and never reveals the reason (SAF-13/14);
  - a shareable shoot summary the model sends through her own apps (SAF-17).
- Two-sided reviews with a "Safety & respect" rating (SAF-25); operator edit-to-neutralise of unfair reviews (SAF-26).
- Report a safety concern page, with "not a monitored emergency service, call 999" copy and same-working-day triage on weekdays (SAF-29/30).
- The content licence prohibits pornographic use of shoot images.
- Every payment runs through Stripe on the platform.

**Gaps.**
1. There is no written adult content policy. The checkout offers "Lingerie", "Swimwear" and "TFP" shoot types, and nothing says nudity or sexual content is banned on shoots (Fable "missed" item 5). **PC-12** and the board proposal in the safeguarding guidance, section 9.
2. Client identity verification (SAF-03) is built but switched off, and fails open until the live keys are set. **PC-07.**
3. The residence boundary fails open if the server's Integration API credentials are missing. **PC-11.**
4. The sole-trader rule is not built: sole traders cannot book residence shoots until they have completed bookings with positive reviews (SAF-06, decided 09/08/2026). **PC-11.**
5. A flag does not touch bookings already in progress, and a flagged model can still accept a paid request (Fable stage 2 finding 3). **PC-05.**
6. There is no report link on profiles, reviews or message threads, so reporting is not "clearly accessible in relation to that content" (Code ICU D2.2(a)). **PC-01.**

**Actions:**
- the board decides the adult content and private-residence policies;
- PC-01, PC-05, PC-07, PC-11 and PC-12;
- the safeguarding guidance in use before launch.

**Risk after actions: medium.** In-person meetings keep this at medium, and the board should accept that knowingly.

#### 3.3.2 Human trafficking, and controlling or coercive behaviour

**How it could happen here.**
- A third party (a "manager", partner or trafficker) creates and runs a model's account, answers messages and controls the money.
- One person runs several profiles.
- A controlled person is presented as a willing model.

Ofcom links trafficking to marketplaces, profiles, direct messaging, images, location and services for sale. Coercive control is linked to fake profiles, direct messaging, images and location.

**Likelihood: medium.** Many risk factors apply. Invite-only and London-only reduce it for the first weeks; public launch and international expansion raise it. **Impact: very high.**

**Existing controls.**
- Manual review of every profile, with a "Signs of coercion or pressure" flag category.
- Payouts go only to the model's own Stripe Connect account, which Stripe checks against the model's identity. This makes it harder for a third party to take the money openly, but does not stop someone who controls the model's login.
- The model must complete Stripe onboarding herself before her profile goes live.
- Models cannot start conversations, so a controller cannot use the platform to cold-approach clients.
- Two-sided reviews; safety reporting; flag alerts to the safety inbox.

**Gaps.**
1. No guidance for reviewers on trafficking and coercion indicators. Covered by the safeguarding guidance (section 3).
2. Models are not yet put through a document-and-selfie identity check. Stripe Connect checks are often a database match (Fable L5). B16 / **PC-06.**
3. No check for the same phone number, email domain or bank account across several model accounts. Low effort at invite-only volumes. The reviewer guidance asks reviewers to look; an automated check is **PC-20**, for public launch.
4. A flagged case cannot be closed in the tool, and the external escalation record (R08) is not built yet. **PC-04.**

**Actions:**
- PC-04, PC-06 and PC-20;
- the safeguarding guidance (police 101 and the Modern Slavery and Exploitation Helpline, 08000 121 700);
- re-assess before each new country.

**Risk after actions:** trafficking stays **medium**; coercive control falls to **low**.

#### 3.3.3 Intimate image abuse (including non-consensual images, and voyeurism at a shoot)

**How it could happen here.**
- Someone uploads intimate or sexualised images of another person as a "portfolio".
- A model's photos are stolen and used on a fake profile.
- After a shoot, a client shares, sexualises or deepfakes the images off the platform.
- Someone records a model without consent at a shoot.

**Likelihood: medium today, low after actions.**
- Every portfolio is reviewed by a person before it goes public, with a "No nudity in photos" check.
- But photos added or swapped **after** approval are not re-reviewed today (Fable stage 2; B14(c)). **Impact: high.**

**Existing controls.**
- Pre-publication human review of all portfolio photos.
- A "Photos may not be theirs" flag category.
- No images in messages (attachments off).
- The content licence bans pornographic and defamatory use, and gives no right to transfer or sublicense.
- Reporting route; profile hidden at once on a flag.

**Gaps.**
1. No re-review when photos change after approval. **PC-09.**
2. The safety report form has no category for "my images are being misused" or "intimate images". **PC-02.**
3. Licence clause 10 caps liability for deepfake or porn misuse at one day's rate (Fable L1 defect 4). Fixed in licence v4: carve out clauses 2A, 5, 5A and injunctions. This is a legal drafting change, not product.
4. No guidance on supporting a victim. The safeguarding guidance adds the Revenge Porn Helpline (0345 6000 459, adults) and StopNCII.

**Risk after actions: low.**

#### 3.3.4 Child sexual exploitation and abuse: CSAM imagery, CSAM URLs, grooming

**How it could happen here.**
The main route is not adults sharing abuse material; this is not a file-sharing or social service. The realistic route is **a 16 or 17 year old who wants to model signing up as an adult**, using a tick box or someone else's identity, and posting a portfolio that may include lingerie or swimwear images. Then:
- those images could be indecent images of a child in law;
- clients could message and book her: grooming, or exploitation at a shoot.

Modelling is aspirational for teenagers, so this is a foreseeable route.

**Image-based CSAM: medium today.**
- We are not a file-sharing or adult service.
- Images are uploaded only to portfolios, which are reviewed before going public.
- But two of Ofcom's listed factors apply (possible child users; direct messaging, although text-only).
- Photos added after approval are not reviewed.
- The model-side 18+ check is not yet highly effective.

Ofcom says a service may need to assess medium on functionality alone, even with no evidence. **After actions: low**, once PC-06 (model 18+ from a document-and-selfie check) and PC-09 (re-review of photo changes) are live.

**CSAM URLs: low.** An account is needed to post any text. Bios allow no links. Messages are plain text between two reviewed parties. No evidence.

**Grooming: medium today.**
- Ofcom's grooming table rates high where children can access the service, users can message them one-to-one, and profiles may show whether a user is likely to be a child.
- Models cannot start conversations, clients are reviewed businesses, and every profile is reviewed. That brings it down to medium, not low.
- Today the 18+ check for models is a tick box at sign-up plus Stripe Connect onboarding. The check against a Stripe-verified date of birth (RT-FB-03) is built on a branch but held.
- **After actions: low.** Once messaging, enquiries and going live all sit behind an ID-verified 18+ check (PC-06, PC-07, PC-08), children cannot reach the messaging part of the service. Ofcom's table would then support low, moving to negligible once there is evidence that the check works.

**Impact: very high** for all three.

**Existing controls.**
- Required "I confirm I'm 18 or over" tick box on email and Google sign-up, recorded with a timestamp. This is **not** highly effective age assurance; see the children's access assessment.
- Client side: Stripe Identity (document plus matching selfie) with an 18+ check against the verified date of birth (`server/api-util/ageCheck.js`, `stripeIdentity.js`).
  - The check fails closed for the person being checked.
  - The whole gate is switched off and fails open until the live keys are set (PC-07).
  - A failed check sets a sticky `age_check_failed` flag and alerts the safety inbox (`safeguardingAlert.js`). The date of birth is never stored or logged.
- Model side: Stripe Connect onboarding is required to go live. RT-FB-03 (18+ from the Stripe-verified date of birth) is held on branch `rt-fb-03-verified-id-age-check`.
- Reviewer checklist "Appears to be over 18". Flag category "Suspected under 18" hides the profile at once with no email.
- No images in messages.

**Gaps:**
- PC-06, PC-07, PC-08 and PC-09;
- Fable finding 4: approval does not refuse a client whose 18+ check failed (PC-05);
- no registration yet with the National Crime Agency reporting portal (section 4.2);
- no written rule on when a suspected child case must be reported (safeguarding guidance, section 5).

**Risk after actions: low** for all three.

#### 3.3.5 Fraud and financial offences

**How it could happen here.**
- Fake clients pay with stolen cards. Chargebacks debit our Stripe balance (Fable "missed" item 1).
- Fake model profiles use stolen photos.
- "Clients" pull models off the platform with fake castings, advance-fee requests (pay for a portfolio, a test shoot or a "registration fee") or phishing links in messages.
- Someone impersonates Rogue Talent staff.

**Likelihood: medium.** Marketplace, profiles, messaging, services for sale and payments all apply. **Impact: medium**: money lost by models and the company, and damage to trust.

**Existing controls.**
- Business checks on clients (Companies House, website or social link, address).
- Client Stripe Identity (built, switched off).
- Every payment through Stripe; the model is never asked to pay anything (models pay no fee at all).
- Payouts held until after the shoot, with an operator release and a 5-day backstop.
- "Photos may not be theirs" flag; reviews; safety reporting with an "Identity doesn't match the profile" category.

**Gaps:**
- PC-07;
- no "keep it on Rogue Talent" reminder in messages (**PC-14**);
- no "fraud or scam" report category (**PC-02**);
- no chargeback policy yet (board item B19: a money decision, not part of this document);
- the trust lines overstate what is checked (L7, **PC-18**).

**Risk after actions: low.**

#### 3.3.6 Harassment, stalking, threats and abuse (availability calendars, private-residence shoots)

**How it could happen here.**
- A client becomes fixated on a model and uses her profile, city and free days to find out when she is available, books her to get her to a known place, or keeps enquiring after she declines.
- A private-residence shoot puts a model alone in a stranger's home.
- After a shoot, contact moves off the platform.
- Abusive messages or retaliatory reviews.

Ofcom links this harm to profiles, direct messaging, images and location information, and says women are disproportionately affected.

**Likelihood: medium. Impact: high.**

**Existing controls.**
- **Availability calendar (L11):**
  - free days are shown only to clients the app would let book now;
  - logged-out visitors and unapproved accounts see a message, not dates;
  - our server never loads the dates for them (638afc78a);
  - only day-level free or busy, never times or places.
  - Residual: the dates can be fetched through Sharetribe's public API (CEO accepted 29/11/2026). Fable L11: lawful if we are truthful; tell models "not shown on your public profile, but not secret" (**PC-17**).
- **Location:** profiles show city only, never an address. Models never give their home address to clients. The shoot address flows from the client to the model, not the other way.
- **Private residence:** SAF-10 flag and exact address; SAF-11 safety note to the model ("tell someone you trust where you'll be ... arrange your own transport ... you're free to decline ... or to leave the shoot at any point"); SAF-13/14 opt-out switch with a silent block; SAF-17 shareable shoot summary through the model's own apps. Copy everywhere says we are not an emergency service and to call 999.
- **Messaging:** only reviewed and approved clients can start a conversation. Models cannot be cold-messaged by unreviewed accounts. Text only.
- **Reviews:** revealed at the same time (so neither side can retaliate after seeing the other's); operator edit-to-neutralise; "Safety & respect" rating.
- **Cancellations:** a model can cancel, with the reason "I received inappropriate or explicit messages".
- Safety reporting with a "Harassment or abuse" category; flag; suspension (manual, SAF-31/32).

**Gaps.**
1. Models cannot block a client; repeat enquiries can only be stopped by the operator revoking the client (SAF-16 was out of scope). **PC-13.** At invite-only, the operator revokes by hand.
2. The private-residence switch is opt-out (residence shoots are accepted unless the model turns them off), and the sole-trader residence rule is not built. **PC-11** and the board proposal.
3. No "who will be present" question for residence shoots, though the Console Safety and FAQ copy claims we collect it (safety claims audit 21/09/2026). Remove the claim, or add the question for residence shoots only (**PC-11**).
4. Safety triage is same working day, weekdays only; a weekend residence shoot has no daytime safety check. The board decides whether to add a daily weekend check of the safety inbox during invite-only (safeguarding guidance, section 9.3).

**Risk after actions: medium.** The in-person nature of the service keeps it there. The controls make the risk smaller and give models more control; they do not remove it.

---

## 4. Step 3 - Measures, implementation and record

### 4.1 Ofcom Codes of Practice (user-to-user) - which apply and where we stand

Source: Illegal Content Codes of Practice for user-to-user services, Ofcom (the version on Ofcom's site dated 24/02/2025). We are **not large** (well under 7 million monthly UK users) and **are multi-risk** (section 3.2), so the "all services" and "multi-risk" measures apply. Where we use an alternative, it is stated.

| Measure | Applies? | Our position | Status |
| --- | --- | --- | --- |
| ICU A2 Named individual accountable for illegal content safety and complaints duties | All services | [NAME], reporting to the board. Recommend the director at launch | **Action:** board to appoint (section 4.3) |
| ICU A3 Written statements of responsibilities | Multi-risk | One page: accountable person, safety lead(s), reviewers, CEO (Claude) | **Action:** add to the reviewer guide |
| ICU A5 Tracking evidence of new and increasing illegal harm | Multi-risk | Monthly count of reports, flags, age-check failures and NCA reports, by category; reviewed at each board report | **Action** (section 6) |
| ICU A6 Code of conduct for staff on protecting users | Multi-risk | Reviewer undertaking (L8) plus the safeguarding guidance | Drafting |
| ICU A7 Compliance training | Multi-risk | Walk-through of the review tool on test, plus the safeguarding guidance, before any reviewer starts | **Action** |
| ICU C1 Content moderation function to review and assess suspected illegal content | All services | Pre-publication review of every account; flag; safety reports to the safety inbox; the safety lead decides | Built (stage 2). Stage 2b to close cases: **PC-04** |
| ICU C2 Swift take-down of illegal content | All services | A flag hides a profile at once. Operator: Console close of a listing, ban of a user, edit-to-neutralise of a review (Sharetribe cannot delete reviews). Messages cannot be deleted in Sharetribe; we restrict the sender instead | Built / manual |
| ICU C3 Internal content policies | Multi-risk | Safeguarding guidance; the adult content and private-residence policies once the board decides | Draft |
| ICU C4 Performance targets | Multi-risk | Safety reports: same working day, weekdays. Flagged cases: alert if open more than 24 hours (B13 proposal). Profile approval: 1 working day | Partly decided |
| ICU C5 Prioritisation | Multi-risk | Order: immediate danger, then suspected child, trafficking or coercion, then intimate images, then everything else | In the guidance |
| ICU C6 Resourcing | Multi-risk | One safety lead plus one named deputy (B13 proposal) | Board decision |
| ICU C7 Training and materials for moderators | Multi-risk | As A7 | **Action** |
| ICU C9 / C10 Hash matching for CSAM and CSAM URLs | Large services, or high risk and over 700,000 UK users, or file-sharing | Not applicable. We use human review of every portfolio before it goes public, and re-review on photo change (PC-09) | n/a |
| ICU D1 Enabling complaints | All services | Report a safety concern page; safety@roguetalent.co | Built |
| ICU D2 Easy to find, access and use; reporting tool clearly accessible next to the content | All services | Footer, booking page and model request view only. **No link on profiles, reviews or message threads** | **Gap: PC-01** |
| ICU D4 Indicative timeframes | Multi-risk | Report page and confirmation say "the same working day (Monday to Friday)" | Built |
| ICU D6 Opt-out from communications after a complaint | Multi-risk | Not built. Simple: an "I don't want to be contacted about this" tick on the report form | **PC-02** |
| ICU D7 Appropriate action on complaints about suspected illegal content | All services | Safeguarding guidance | Draft |
| ICU D8 Appeals (multi-risk) | Multi-risk | A person whose profile is declined, suspended or banned can ask for a review through a contact route (B13(2) neutral message with a contact route); the safety lead or an admin decides and records it | **PC-16** |
| ICU D11-D13 Other complaints; manifestly unfounded | All services | Handled through the safety inbox; record the outcome | In the guidance |
| ICU G1 Terms of service: how users are protected, take-down, proactive technology, complaints handling | All services | Not in the draft Terms yet. We use no proactive technology (no automated scanning); say so | **PC-15** (Terms redraft, already queued) |
| ICU G3 Terms clear and accessible | All services | Plain-English Terms | Terms redraft |
| ICU H1 Removing accounts of proscribed organisations | All services | One line in the guidance: ban, record, and tell the police (101) | In the guidance |
| ICU J1-J3 Blocking, disabling comments, labelling | Large services | Not applicable. We still propose a model-side block (PC-13) for public launch | n/a |

### 4.2 Duty to report CSEA to the National Crime Agency

- **The duty.** Online Safety Act 2023 s.66 and the Online Safety (CSEA Content Reporting by Regulated User-to-User Service Providers) Regulations 2026 (SI 2026/268), in force for user-to-user services from **07/04/2026**. A UK provider must report all **detected and unreported** CSEA content to the NCA. This covers suspected CSAM and grooming, however we detect it: a reviewer flag, a user report, or anything else. It applies whatever our size or assessed risk.
- **How.** Through the NCA's CSEA Industry Reporting Portal, by a registered organisation administrator, deputy or authorised person (regs 4-6).
- **Registration.** We must register before the first report. Registration needs our name, business address and country, and the contact details of an organisation administrator, a deputy, an emergency contact and each authorised person (regs 4-5). **Action: register before invite-only go-live**, so we are never registering during an incident.
- **Timing (reg 6):**
  - Priority 1 (immediate threat to a child's life or of serious harm): report **immediately**;
  - Priority 2 (risk of serious harm in the near future): as soon as reasonably practicable;
  - Priority 3: without undue delay.
  - If a child is in immediate danger, call **999 first**.
- **What goes in a report (Schedule 1):** the content; how it was detected; upload date and time; IP address and port; the user's username, name, email, phone number and profile URL; registration and login IPs for the previous three months, where available.
  - **Gap:** we do not currently know what IP and login data Sharetribe can give us. **Action:** ask Sharetribe support before launch what data it holds and how fast we can get it.
- **Retention (reg 8):**
  - keep the NCA report reference for **5 years**;
  - keep the content, the information sent, and the user's relevant data (the two weeks before the upload) for **1 year** from the report.
  - This overrides our normal deletion. See the safeguarding guidance, section 7, for handling the content without copying it.

### 4.3 Accountable person and governance

- **Named individual accountable for online safety (ICU A2):** [NAME].
  - Recommendation: the director at launch. With Fable's L12 view (prohibition orders attach to the director), it is cleaner for the person with legal responsibility to hold this role.
  - Responsibilities: approving this assessment and its annual review; owning the safety lead rota; the NCA registration; reporting outcomes to the board.
- **Safety lead(s):** [NAME] (lead) and [NAME] (deputy) - board decision B13(3).
- **Governance channel:** findings are reported to the board through the daily and weekly CEO reports. This draft goes to the board with the B13-B17 items.

---

## 5. Measures recorded as not planned, and why

| Measure | Why not now |
| --- | --- |
| Automated image scanning (hash matching, classifiers) | Not recommended for a service our size and risk level (ICU C9 does not apply). Every image is seen by a person before it goes public. Revisit at public launch if volumes make full human review impractical |
| Real-time shoot check-ins, panic button, emergency contacts (SAF-19 to SAF-23) | Board decision 09/08/2026: a help alert that nobody monitors gives false confidence. We say plainly that we are not an emergency service and point people to 999 |
| Scanning message text for contact details or keywords | Disproportionate at invite-only volumes, and intrusive. A plain reminder instead (PC-14). Revisit with evidence |

---

## 6. Step 4 - Report, review and update

**Annual review:** by **29/11/2027**, owned by [NAME].

**Review earlier, before the change, if any of these happen:**
- the invite-only go-live decision (refresh against the live configuration);
- the move from invite-only to public launch;
- launch in any new country or currency;
- any new feature that changes a risk factor, such as images or files in messages, consumer clients, under-18 talent, group features, or a public client directory;
- Ofcom significantly changes its Risk Profiles or Codes;
- any serious incident, or the first NCA report.

**Monitoring (ICU A5):** each month, in the board report:
- safety reports by category;
- review flags by category, and how long each took to close;
- 18+ check failures;
- suspensions and bans;
- external escalations, including NCA reports.

Each of these needs the stage 2b case record (PC-04) to count reliably. Until then the safety lead keeps a private log (safeguarding guidance, section 6).

**Other actions (not product changes):**

| # | Action | Owner | By |
| --- | --- | --- | --- |
| A1 | Board appoints the accountable person and the safety lead and deputy | Board | Before go-live |
| A2 | Board decides the adult content and private-residence policies, and B13, B14, B16 and B17 | Board | Before go-live |
| A3 | Register with the NCA CSEA reporting portal; appoint an organisation administrator and a deputy | Accountable person | Before go-live |
| A4 | Ask Sharetribe what user, IP and login data it can provide for an NCA report, and how quickly | CEO | Before go-live |
| A5 | Reviewer training on test, plus a signed undertaking (L8) | CEO / safety lead | Before any reviewer starts |
| A6 | Correct the Console Safety and FAQ copy: remove "who will be present" and "nudity" disclosure claims, and fix the bouncing .com safety and support addresses (safety claims audit 21/09/2026) | Board (Console) | Before go-live |
| A7 | Advisor (Fable) review of this assessment | CEO | Next session |
| A8 | Ask the first 10 invite-only models for structured safety feedback after their first booking (enhanced input) | CEO | First 6 weeks |

---

## 7. Sources consulted (29/11/2026)

- Ofcom, guide for services: ofcom.org.uk/online-safety/illegal-and-harmful-content/guide-for-services
- Ofcom, illegal content duties page (updated 25/06/2026), and the Risk Assessment Guidance and Risk Profiles (Part 2 four-step method; Part 3 Table 9 U2U Risk Profile; Tables 13 to 13.3 Risk Level Tables)
- Ofcom, Illegal Content Codes of Practice for user-to-user services (index of measures; paragraph 5.6 multi-risk)
- Ofcom, duty to report CSEA content; Online Safety (CSEA Content Reporting by Regulated User-to-User Service Providers) Regulations 2026, SI 2026/268 (regs 3-8, Schedule 1)
- Internal: `docs/safety-framework-v1-scope.md`, `docs/safety-v1-build-plan.md`, `docs/safety-claims-audit-2026-09-21.md`, `docs/pre-launch-human-review.md`, `docs/ceo/advisor-2026-11-29-legal-accounting.md`, `docs/ceo/reviews/2026-11-29-review-tool-stage2-fable.md`, `docs/design/review-tool/R08-flagged-case.html`

---

## 8. Summary of product changes this assessment needs

Every gap above that needs a change to the product. "Gate" says when it must be done: **Go-live** = before invite-only real users; **Public** = before public launch. Several are already on the CEO's priority list or are board items; the reference is given.

| ID | Product change | Harms it addresses | Code / source | Gate | Already tracked |
| --- | --- | --- | --- | --- | --- |
| PC-01 | "Report" link on every model profile, every review and every message thread, opening `/report-concern` with the profile, review or booking pre-filled | All; ICU D2.2(a) | ICU D2 | Go-live | New |
| PC-02 | Add report categories: "Someone may be under 18", "Someone may be controlled or forced to work", "My images are being misused, or intimate images", "Fraud or a scam", "Asked for nudity or sexual content". Add an "I don't want to be contacted about this" opt-out tick | CSEA, trafficking, intimate image abuse, fraud | ICU D2, D6 | Go-live | New |
| PC-03 | Safety reports: stop writing the description, name and email into the plain server log (log only the report id and category); store each report in the safety lead's case store, not only on the reporter's own account and in email | All (record quality, data protection) | DPIA | Go-live | New |
| PC-04 | Review tool stage 2b (R08): safety lead role; server-side case record; close a case (clear, decline with or without email, suspend or ban, record an external escalation); append-only notes; access log | All, especially CSEA and trafficking | ICU C1, D8 | Go-live | Priority 5; Fable finding 12 |
| PC-05 | Stage 2 hardening from Fable's review: refuse approval when an 18+ check failed (finding 4); list open bookings on a flag and correct the "cannot be booked" wording, and make accept a privileged step (finding 3); background sweep of failed hides and revokes (finding 2); re-send a failed safety alert (finding 9) | CSEA, sexual exploitation, trafficking | ICU C2 | Go-live | Priority 2 (in progress) |
| PC-06 | Model 18+ check: merge RT-FB-03 (fails closed) **and** put models through Stripe Identity (document plus selfie) before going live (B16) | CSEA (all three), trafficking | Children's access | Go-live | Priority 3; B16 |
| PC-07 | Client identity and 18+ gate switched on and failing **closed** on live (keys set, `REACT_APP_IDENTITY_VERIFICATION_ENABLED=true`, confirmed on a real client) | CSEA, fraud, sexual exploitation | Children's access | Go-live | Runbook gate |
| PC-08 | Enquiry and messaging rights (`initiateTransactions`) granted only once a client is approved **and** has passed the ID-verified 18+ check (B14(a), B17) | Grooming, harassment, fraud | Children's access | Go-live | B14(a); B17 |
| PC-09 | Re-review a model automatically when photos, display name or bio change after approval; the profile stays live on the old content, or is hidden until reviewed (CEO to choose) | Image CSAM, intimate image abuse, sexual exploitation | ICU C1 | Go-live | B14(c) |
| PC-10 | Ethnicity: optional field with its own explicit-consent tick; remove the search filter; keep it out of keyword search (L6). Today it is **required** and filterable (`src/config/configListing.js`) | Hate (equality), data protection | DPIA | Go-live | Priority 9 (filter) plus L6 |
| PC-11 | Private residence: (a) the residence boundary fails closed on live (Integration credentials set); (b) the sole-trader residence rule (SAF-06); (c) the switch becomes opt-in, "I accept private-residence shoots", off by default (board proposal); (d) "Who will be at the shoot?" asked for residence bookings only, or the Console claim removed | Sexual exploitation, harassment and stalking | Board proposal | Go-live: (a), (d). (b), (c) per board | SAF-06 decided 09/08/2026; (c) new |
| PC-12 | Adult content: remove "TFP" from shoot types; the client confirms at checkout that the shoot involves no nudity or sexual content (board proposal) | Sexual exploitation, intimate image abuse | Board proposal | Go-live, if the board approves | New |
| PC-13 | Model can block a client from contacting or booking her again | Harassment and stalking | Fable; SAF-16 | Public | New (manual workaround at invite-only) |
| PC-14 | Fixed reminder above the message box: "Keep messages and payments on Rogue Talent. We will never ask you to pay to join, and a genuine client won't either." | Fraud, sexual exploitation | Our measure | Go-live | New |
| PC-15 | Terms of Service: Online Safety Act sections (how we protect users from illegal content, take-down, no proactive technology, complaints and appeals) | All | ICU G1, G3 | Go-live | Terms redraft (priority 1) |
| PC-16 | Appeals route: the neutral message after a no-email decline, suspension or ban carries a contact route; appeals are recorded on the case | All | ICU D8 | Go-live | B13(2) |
| PC-17 | Availability copy for models: "Your free days are not shown on your public profile, but they are not secret" | Stalking; transparency | L11 | Go-live | L11 |
| PC-18 | Correct the trust lines (L7): say exactly what was checked; no "ID verified" for a database match | Fraud; consumer law | L7 | Go-live | Priority 1 |
| PC-19 | Add "Profile photo is appropriate" to the client review checklist | Cyberflashing, extreme pornography | ICU C1 | Go-live | New (small) |
| PC-20 | Reviewer prompt showing other accounts that share a phone number, payout account or email domain | Trafficking, fraud | Our measure | Public | New |
| PC-21 | Flagged case open more than 24 hours: reminder to the safety inbox and the accountable person (B13(3)) | All | ICU C4 | Go-live | B13 |
| PC-22 | Replace the sealed flag record in public metadata with a server-side case store (Fable finding 7; costs money) | Data protection; CSEA | DPIA | Public | B14(b) |
