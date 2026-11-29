# Online Safety Act - children's access assessment (DRAFT)

| | |
| --- | --- |
| **Status** | **DRAFT** - not approved. For advisor (Fable) review, then a board decision (B17). Nothing here is published. |
| **Service** | Rogue Talent (roguetalent.co), a trading name of Uncommon Enterprises Ltd |
| **Owner** | [NAME], the individual accountable for online safety (board to appoint) |
| **Drafted by** | CEO (Claude), 29/11/2026 |
| **Date of assessment** | 29/11/2026 (pre-launch; facts as built on the test site) |
| **Next review** | Before the invite-only go-live decision (to confirm that the gates in section 6 are live); then within 12 months, by **29/11/2027**, or sooner if anything in section 8 happens |
| **Method** | Ofcom's two-stage test (Children's Access Assessments Guidance; Guidance on Highly Effective Age Assurance for Part 3 services) |

AI-drafted; not legal advice. Companion to `osa-illegal-content-risk-assessment-DRAFT.md`. Product changes use the same **PC-xx** numbers as that document's summary table.

---

## 1. The answer first

- **A required "I confirm I'm 18 or over" tick box is not highly effective age assurance.** Ofcom says so in terms: a statement in the terms that the service is for over-18s, and self-declaration, do not count. Today we cannot honestly conclude at Stage 1 that children are unable to reach the service.
- **Recommendation to the board: option (a) for messaging and enquiries.** Put everything interactive behind the ID-verified 18+ check, failing closed:
  - sending an enquiry or message;
  - booking;
  - seeing free dates;
  - a model's profile going live.

  For those parts, Stage 1 can then honestly conclude "not possible for children to access".
- **What stays public:** model profiles and search, for logged-out visitors, as today. For that read-only part we use option (b): we document, with evidence, why it is not of a kind likely to attract a significant number of children, and we commit to the evidence checks in section 7.
- **The result, if the board agrees:** the protection of children duties are not triggered for any part of the service. That conclusion depends on PC-06, PC-07 and PC-08 being live before real users. If they are not, this assessment must say the child user condition may be met, and we would owe a children's risk assessment.

---

## 2. The parts of the service

Both stages can be applied to "the service or part of it". We assess five parts separately because they carry different risks.

| Part | What a visitor can do | Account needed? | Age check today (test, 29/11/2026) |
| --- | --- | --- | --- |
| P1 Public browsing | Search models; view profiles (photos, display name, city, attributes, rates, bio, reviews) | No | None |
| P2 Sign-up and own account | Create an account; build a model profile (unpublished); fill in client business details | Yes | Required 18+ tick box on email and Google sign-up, recorded with a timestamp (`protectedData.ageConfirmed18Plus`) |
| P3 Model profile going live | The profile becomes visible to everyone and bookable | Yes | Manual review (Gate A) plus Stripe Connect onboarding. The 18+ check against Stripe's verified date of birth (RT-FB-03) is built but held on a branch |
| P4 Enquiries, messages and booking | A client messages or books a model; the model replies | Yes | Client: manual approval. Client Stripe Identity (document plus selfie, with an 18+ check) is built but switched off, so the gate fails open today |
| P5 Free dates on a profile | See which days a model is free | Yes | Shown only to clients the app would let book now, so it inherits P4's check |

---

## 3. Stage 1 - is it possible for children to access the service, or part of it?

Ofcom's test: you can conclude children cannot access a part **only** if you use highly effective age assurance together with access controls that keep out anyone not identified as an adult.

What counts:
- **May count:** photo-ID matching, facial age estimation, reusable digital identity services. It must be technically accurate, robust, reliable and fair.
- **Does not count:** self-declaration; payment methods that do not require the user to be 18; a statement in the terms that the service is for over-18s.

| Part | Today | Could it pass Stage 1? |
| --- | --- | --- |
| P1 Public browsing | No check at all | **No.** Anyone can view. We do not propose to change this (section 6) |
| P2 Sign-up | Tick box only | **No.** Self-declaration is expressly not highly effective. A child can create an account by ticking the box |
| P3 Model going live | Manual review, plus Stripe Connect KYC, which is often a database match of name, date of birth and address, not a document and selfie (Fable L5). Our own 18+ check on the Stripe date of birth is not merged | **Not yet.** A database match confirms that an identity exists, not that the person holding the phone is that person. A 16 or 17 year old using an older sibling's or parent's details could pass. **With PC-06** (Stripe Identity document plus matching selfie for models, and RT-FB-03's 18+ check failing closed): **yes, arguably**. That is photo-ID matching, which Ofcom names |
| P4 Messaging, enquiries, booking | Client approval by a person. The client Stripe Identity gate is off and fails open; approval today grants messaging rights before any identity check (Fable stage 2 finding 4) | **Not yet. With PC-07 and PC-08** (the identity gate on and failing closed; messaging rights granted only after approval **and** the ID-verified 18+ check; approval refused where the 18+ check failed): **yes, arguably** |
| P5 Free dates | Inherits P4 | As P4 |

**Honest caveats on "arguably":**
1. **Stripe Identity's own evidence.** We have not checked Stripe's evidence that its document and selfie matching meets Ofcom's four criteria (accuracy, robustness, reliability, fairness, including across skin tones and ages). **Action:** collect Stripe's published accuracy and fairness material and keep it with this record.
2. **The model side.** A model whose identity check passes but who later lets someone else use her account is outside what any age check can catch. The reviewer checklist ("Appears to be over 18") and the "Suspected under 18" flag remain the backstop.
3. **Fail-open settings.** Several gates fail open when their configuration is missing (the identity gate, the residence boundary). Stage 1 holds only if the live configuration is checked and the gates are confirmed to fail closed. This is a go-live check, not a one-off.

**Stage 1 conclusion:**
- **P1 and P2:** children can access them, so go to Stage 2.
- **P3, P4 and P5:** children can access them today. Once PC-06, PC-07 and PC-08 are live and checked, record "not possible for children to access", with the evidence listed in section 9.

---

## 4. Stage 2 - the child user condition, for the parts children can access (P1, P2)

The condition is met if **either**:
- there is a significant number of children who use that part; **or**
- it is of a kind likely to attract a significant number of children.

"Significant" is not defined. Ofcom says it means a number or proportion that is material in context, that even a relatively small number can be significant, and that providers should err on the side of caution. Without highly effective age assurance we cannot count child users reliably, so, as Ofcom allows, we focus on the second limb.

### 4.1 Ofcom's four factors

| Factor | Evidence that points away from children | Evidence that points towards children (stated honestly) |
| --- | --- | --- |
| Does the service benefit children? | It is a booking tool for businesses. Nothing on it is useful to a child: no content, community, games, advice or entertainment. A child can do nothing on P1 except look | Aspiring teenage models might browse to see what professional profiles look like, or to compare rates |
| Is the content appealing to children? | Profiles are professional portfolios of adults, reviewed before going live, with no nudity allowed. Rates, attributes and booking details are business information | Fashion and beauty imagery appeals to teenagers. Lingerie and swimwear categories exist (non-nude, reviewed) |
| Is the design appealing to children? | Plain, business-style design. No feed, likes, followers, chat with strangers, streaks, rewards or recommendations. Nothing to scroll for its own sake | None identified |
| Are children part of the commercial strategy? | No. 18+ only by policy (SAF-38). Clients must be businesses, checked against Companies House. We market to brands and to professional adult models. Invite-only launch with hand-picked users | Modelling is an aspirational career for under-18s. Our model marketing ("keep 100%", "no agency") could reach teenagers on social media |

### 4.2 Assessment

**P1, public browsing: condition not met.** It is a read-only directory of reviewed adult professionals, with no interaction possible without an account and an ID-verified 18+ check. It offers nothing for a child to do. Its commercial strategy excludes children. The teenage appeal of fashion imagery is real, but it is the same appeal as any brand's lookbook or an agency's public model board. Seeing reviewed, non-nude adult portfolios exposes a child to no primary priority or priority content harmful to children. We judge that the number of children who browse will not be material in the context of this service, but we cannot prove it without data, so we commit to the checks in section 7.

**P2, sign-up and own account: condition met for the model sign-up route, in our honest view.** Ofcom's factors are about attraction, and a "become a model" sign-up does attract some 16 and 17 year olds. That is the exact foreseeable route in the risk assessment (section 3.3.4). We should not argue that away. What makes it safe is not Stage 2; it is that **nothing a child can do after signing up exposes them to other users**:
- an unpublished profile is visible to nobody but reviewers;
- they cannot message or be messaged;
- they cannot go live without passing the ID-verified 18+ check (P3, after PC-06).

So the protection of children duties would attach to a part with no user-to-user exposure at all. We therefore propose to treat the account area as an extension of P3 and P4 (behind the gate as soon as the person tries to do anything that touches another user) rather than as a separate part.

**Fable should challenge this point specifically**: whether a sign-up flow with no user-to-user exposure can be treated this way, or whether it needs its own children's risk assessment. If Fable thinks it does, the children's risk assessment for that one part would be short, because there is no content from other users in it.

---

## 5. The two options for the board

### Option (a) - put other users' content and messaging behind the ID-verified 18+ check

Make the interactive parts (P3, P4, P5) available only to people who have passed a highly effective check, failing closed, and record "not possible for children to access" for them.
- **For:**
  - It is the only route to a clean Stage 1 answer.
  - It closes the grooming and exploitation route in the risk assessment.
  - Most of it is already built (client Stripe Identity, `ageCheck.js`, the RT-FB-03 branch).
  - It matches B14(a), which the CEO already recommends.
- **Against:**
  - A per-check cost for models as well as clients (B16; a money decision).
  - A little friction before a client's first enquiry. At invite-only, with hand-picked clients, that cost is small.
- **If applied to P1 too (gate all profile browsing):** a private marketplace. That kills search-engine discovery, the "invite your client" link and the waitlist funnel. It would also achieve little for children, because P1 is read-only and exposes them to nothing harmful. **Not recommended.**

### Option (b) - document why children are unlikely to be users, with evidence

Keep parts open and rely on a reasoned Stage 2 conclusion.
- **For:** no friction and no cost.
- **Against:**
  - For P4 (messaging) it is not credible. A messaging feature between adults and models, where some would-be models are teenagers, is exactly what Ofcom's grooming table calls high risk.
  - It depends on evidence we do not have before launch, and Ofcom tells providers to err on the side of caution.
  - The reasoning is fair for P1 (read-only, nothing to do). It is weak for anything interactive.

### Recommendation

**(a) for messaging, enquiries, booking, free dates and a model going live; (b) for read-only public browsing.** This is B17 as already put to the board: "Yes for messaging; profiles still public to logged-out visitors as today, with the OSA assessment documenting why".

**What stays public (P1):** model profile pages and search results:
- photos, display name, city, physical attributes, rates, bio, reviews and the Verified badge.

**What does not:**
- free dates (already gated);
- the ability to enquire, message or book;
- a model's profile, until she has passed the ID-verified 18+ check.

**One consistency point.** A logged-in but unverified account must see exactly what a logged-out visitor sees, and no more. Gating logged-in users from P1 while logged-out visitors can see it would achieve nothing, since a child could simply log out. Fable's L5 wording ("tick-box-only accounts must see no other user's content") is therefore met in substance by gating every interactive part, not by hiding public pages from logged-in users. The board should note that this departs slightly from Fable's literal wording.

---

## 6. What must be true for the recommendation to hold (go-live conditions)

| # | Condition | Product change |
| --- | --- | --- |
| 1 | Models pass Stripe Identity (document plus matching selfie) and the 18+ check on the verified date of birth before their profile goes live; any failure or missing date of birth fails closed | PC-06 (RT-FB-03 plus B16) |
| 2 | The client identity gate is switched on in live, with keys set, and confirmed to fail closed on a real client | PC-07 |
| 3 | Enquiry and messaging rights are granted only once a client is approved **and** has passed the ID-verified 18+ check; approval is refused where `age_check_failed` is true | PC-08, PC-05 |
| 4 | A model whose photos, name or bio change after approval is re-reviewed | PC-09 |
| 5 | Free dates are shown only to clients who pass condition 3 | Built (638afc78a); re-check on live |
| 6 | Public copy does not say "ID verified" for a database match, and says exactly what was checked | PC-18 |

If any condition is not met at go-live, this assessment must be changed before real users: the Stage 1 conclusion for that part becomes "children can access", and the board must decide whether to delay or to commission a children's risk assessment.

---

## 7. Evidence we will collect for the option (b) conclusion on P1

- **Under-18 signals:**
  - the count of 18+ check failures (`age_check_failed`);
  - "Suspected under 18" flags;
  - safety reports in the "Someone may be under 18" category (PC-02).

  Reviewed monthly by the accountable person.
- **Traffic and referral sources** for public pages, using cookieless analytics (Fable L4: no non-essential cookies). Look for referrals from teen-oriented sources.
- **Marketing review:** model-facing marketing is not placed on channels or with creators whose audiences are mainly under 18. Recorded for each campaign.
- **Trigger to reassess:** two or more confirmed under-18 sign-up attempts in a quarter, or any evidence of a child encountering another user. Either reopens Stage 2 for P1 and P2.

---

## 8. Reassess sooner if

- any go-live condition in section 6 is not met, or a gate is found failing open;
- we add anything interactive to the public part (comments, likes, public messaging, a client directory);
- we allow under-18 talent in any form (for example, parent-managed child models). That would be a different service needing a full children's risk assessment and a board decision;
- we launch in a new country (local law on minimum ages for modelling and online services);
- Ofcom changes its guidance on children's access or on highly effective age assurance;
- the evidence in section 7 crosses the trigger.

---

## 9. Record (to complete at go-live)

| Item | Entry |
| --- | --- |
| Outcome for P1 (public browsing) | Children can access (Stage 1). Child user condition not met (Stage 2), on the reasoning in section 4.2 |
| Outcome for P2 (sign-up and own account) | Children can access. No exposure to other users; treated with P3 and P4 behind the gate (Fable to confirm) |
| Outcome for P3, P4 and P5 | Not possible for children to access, **once** section 6 conditions 1-5 are confirmed on live on [DD/MM/YYYY] by [NAME] |
| Age assurance method relied on | Stripe Identity, document plus matching selfie, with our 18+ check on the verified date of birth (`server/api-util/ageCheck.js`) |
| Evidence filed | Stripe accuracy and fairness material; a test log showing each gate failing closed; screenshots of the gated states |
| Approved by | [NAME], accountable person, on [DD/MM/YYYY]. Board decision B17 on [DD/MM/YYYY] |
| Next review | By 29/11/2027, or sooner per section 8 |

## Sources

- Ofcom, children's access assessment duties page; Children's Access Assessments Guidance; Guidance on Highly Effective Age Assurance (Part 3 services). Read 29/11/2026.
- Ofcom Risk Level Table 13.3 (Grooming), in the Risk Assessment Guidance.
- Internal: `docs/ceo/advisor-2026-11-29-legal-accounting.md` (L5, L13), `docs/pre-launch-human-review.md` (age gate and SAF-03 rows), `docs/ceo/operating-file.md` (B14, B16, B17).
