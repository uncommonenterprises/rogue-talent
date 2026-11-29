> **SUPERSEDED 29/11/2026** by `docs/ceo/packs/solicitor-brief-v2.md` (minimum residual scope after Fable's legal pass, `docs/ceo/advisor-2026-11-29-legal-accounting.md`). Do not send this version. Kept for the record.

# Solicitor brief - Rogue Talent launch legal work (tranche A, with tranche B as a follow-on)

Prepared 29/11/2026 for Neil to send. Status: DRAFT, not sent.

**Neil, before you send:** check the three items marked "to be confirmed by Neil" in section 1. The covering
email is at the end (section 9). Section 8 covers how to choose a firm. It is for you only: delete it before
you send the brief.

**A note on quotes:** wording in "quote marks" is copied from our own documents, and the source is named.
Long dashes in our source documents are shown as normal dashes. Nothing else is changed.

---

## 1. Who we are

- **Rogue Talent** (roguetalent.co) is a new online marketplace where businesses book professional models
  directly, without an agency in between.
- It is a venture of **Uncommon Enterprises Ltd**, a company registered in England and Wales, which is
  wholly owned by **Uncommon Capital Ltd**, the group holding company. Neil Dobbins is a director of
  Uncommon Enterprises Ltd and is the person instructing you.
- **To be confirmed by Neil:**
  1. Uncommon Enterprises Ltd's company number and registered office.
  2. **Which company will contract with users and receive the booking fee.** Our draft Terms of Service
     say the platform is "operated by Rogue Talent Ltd". We have no record that Rogue Talent Ltd exists. If it
     doesn't, the operator is Uncommon Enterprises Ltd. Neil to confirm before the brief goes out.
  3. Whether Uncommon Enterprises Ltd is VAT-registered (this also goes to our accountant).
- **Stage:** the platform is built and running on a private test site with test accounts only. No real
  users have joined, and there is no live site yet. We plan an **invite-only launch in London between
  15/02/2027 and 31/03/2027**, then a public launch after four to six clean weeks.

## 2. What the platform does

**Users.** Two types of account:
- **Models** (mostly freelance, self-employed UK models) create a profile with photos, measurements, rates
  and availability.
- **Clients** are businesses (limited companies and sole traders, for example fashion and e-commerce brands,
  photographers and small studios). They search for models and book them.

**How an account gets onto the platform.**
1. Everyone ticks "I confirm I'm 18 or over" at sign-up.
2. Every account is reviewed by a member of our team before it can be seen or can book.
3. **Models** verify their identity and bank details with Stripe when they set up payouts. **Clients**
   verify their identity with Stripe Identity (a photo ID and a selfie) and give their business details.
4. Both sides must pass an 18+ check against the date of birth on their Stripe-verified ID before they
   can book or be booked (see attachment 4).

**How a booking works.**
1. The client picks dates and sends a booking request. The request includes the shoot type, the location
   and a description. The client also ticks to accept our standard content licence. The client's card is
   authorised at this point.
2. The model accepts or declines. When the model accepts, the payment is taken and the booking is
   confirmed. The content licence takes effect between the client and the model.
3. After the shoot, we release the model's payment. Our standard wording for this is "Usually the next
   working day, always within five working days" (`docs/compliance-open-items.md`, "Canonical
   customer/model-facing line"). The five-day limit is an automatic backstop.
4. Cancellations. From our draft Terms, clause 5:

   > "If you cancel a confirmed booking 48 hours or more before the shoot start time, you receive a full
   > refund of everything you paid (the model's rate and the booking fee). If you cancel less than 48 hours
   > before the shoot start time, the booking is non-refundable and the model is paid in full. If the model
   > cancels a confirmed booking, you receive a full refund regardless of timing."

5. Either side can raise a dispute. Our team then decides whether to release the payment or refund it.
6. Either side can report a safety concern. Reports go to our safety inbox, and our draft wording says
   this is not an emergency service.

## 3. The money flow

- **The model keeps 100% of their rate.** We charge models nothing.
- **The client pays a 15% booking fee** on top of the model's rate. Example: a £400 day rate means the
  client pays £460, the model receives £400 and the platform keeps £60. Our accountant is advising on
  whether VAT applies to the fee.
- **Payments run through Stripe Connect.** The platform is built on **Sharetribe**, a marketplace software
  provider. Sharetribe's documentation describes its standard payment set-up as:
  - "Destination charges with the `on_behalf_of` parameter";
  - "the money goes directly to the provider's Custom Connect account in Stripe";
  - "Commissions are collected as application fees";
  - "the Sharetribe integration uses manual payouts".

  (Sharetribe, "Payments overview", sharetribe.com/docs, read 29/11/2026.)
- **What this means in practice (our understanding, please check):** the client's money goes to the
  model's own Stripe account and is held there until we release it. Our fee is taken as a Stripe
  application fee. Rogue Talent does not hold client money in its own bank account. Our draft Terms say the
  money is "held in escrow by our payment processor (Stripe)". Please tell us if that wording is wrong.

## 4. Tranche A: the questions we need answered before launch

These come from our legal list (`docs/legal/solicitor-list.md`). Each item gives our wording from that list
first, then what we need from you.

### L1 - Content licence wording

> **L1** "Content licence wording (contract v3)" - "Hard launch gate: in-app contract copy stays DRAFT until
> signed off"

**What we need:** your review of the v3 draft (attachment 1), answers to the 11 questions in its section
"For the solicitor - please review / confirm", and final wording we can put into the app.

### L2 - Licence summary boxes against the contract

> **L2** "Licence summary boxes vs the contract" - "The short summaries say clients can't pass content on;
> the contract allows sharing with their own clients and partners. The "No AI" point may not be in the
> contract at all. Both are marked DRAFT"

**Update since that was written:** v3 (attachment 1) now includes the no-transfer rule (clause 2A) and the
AI rule (clause 5A). The summary boxes in the app follow v3. The full agreement text in the app is still an
**older** draft. Its clause 2 lets the client sub-license to "group companies, clients and production
partners", and it has no AI clause. Both versions are in attachment 5.

**What we need:** confirm the plain-English summaries are accurate and safe to show next to the binding
clauses.

### L4 - The standard launch legal pack

> **L4** "Terms, Privacy/GDPR, DPAs, cookie policy + consent banner, content-moderation policy" - "Standard
> launch legal pack"

**What we need:** Terms of Service, a Privacy Policy, a cookie policy (and what the consent banner must do),
a content moderation policy, and a check of the processor agreements we need. Our current Terms and Privacy
text are placeholders written before any legal advice (attachments 2 and 3). Known problems with them:
- The Terms name "Rogue Talent Ltd" as operator (see section 1).
- The Privacy Policy says we collect "date of birth" and "identity verification data (photo ID)". We no
  longer collect date of birth, and Stripe holds the ID documents. We keep only the result.
- The Privacy Policy mentions analytics cookies, but there is no consent banner yet.
- The Terms clause 3 says "we do not act as an agency". That depends on your answer to L12.

The processors we use: Stripe (payments and identity checks), Sharetribe (marketplace software and data),
Railway (hosting), Postmark (email), Google Maps (location search) and Sentry (error monitoring).

### L5 - Age assurance

> **L5** "Age assurance approach" - "Tick box at sign-up plus 18+ from the Stripe-verified ID; is this
> enough?"

**What we need:** is this enough for an adults-only platform, including under the Online Safety Act? Is the
leftover risk acceptable (an ID-plus-selfie check proves an adult was present, not that the account holder
is that adult)? Attachment 4 sets out the approach and the exact question.

### L11 - Model availability visible through Sharetribe's public interface

> **L11** "Model availability visible through the public API" - "The profile shows free dates only to
> approved clients, but Sharetribe's public API still lets anyone technical fetch a model's free/busy days
> (no times, locations or client details). Is that acceptable under UK GDPR and our privacy notice, and does
> the privacy notice need to say so?"

**What we need:** yes or no, and any wording the privacy notice needs.

### L12 - Employment agency status

> **L12** "Employment agency status" - "Is Rogue Talent an "employment agency" or "employment business"
> under the Employment Agencies Act 1973 and the Conduct of Employment Agencies and Employment Businesses
> Regulations 2003? GOV.UK has specific rules for fashion and photographic model agencies (fees, client
> vetting, records). If yes, what must change before launch?"

**Facts that may be relevant:**
- We review and approve every model and every client.
- Models set their own rates and availability. Clients choose and book models themselves. We do not match
  or put forward models.
- Models pay us nothing. Clients pay a 15% fee per booking.
- Payment for the model's work passes through Stripe to the model's own Stripe account, and we release it
  after the shoot.
- The content licence is between client and model, and we are not a party to it.

**For context only (found by our own search, not legal advice):** *Equity & Ors v Talent Systems Europe
Ltd (t/a Spotlight)* [2025] EWHC 2254 (KB), 03/09/2025, held that the Spotlight performer directory was not
an employment agency. We understand that part of the reasoning was that Spotlight did not vet, manage or
match profiles, or handle performers' earnings. We do some of those things, which is why we are asking.

**What we need:** your view, and if we are caught, exactly what must change before launch. Because this
could change how we take fees or vet clients, **this is the answer we need first.**

### L13 - Online Safety Act duties

> **L13** "Online Safety Act duties" - "As a user-to-user service (profiles, messaging, bios), which Online
> Safety Act duties apply to us (illegal content risk assessment, reporting, children's access assessment)?
> Wider than L5 (age assurance)"

**Facts:**
- Users can post a public profile with photos and a short bio.
- Clients and models can message each other.
- Reviews can be left after a booking.
- There is a "Report a safety concern" form.
- Our team reviews every account before it goes live.

**What we need:** which duties apply, what documents we must have (for example risk assessments), and what
we must do before launch.

### L14 - Usage licence tiers (drafting request)

> **L14** "Usage licence tiers" - "The current licence gives clients a perpetual worldwide buyout inside the
> day rate. Draft a tiered option too (standard term, paid extended buyout) so the board can choose; check
> unfair-terms risk of the current buyout"

**What we need:** your view on the unfair-terms risk of the current full buyout (this overlaps with question
10 in the licence draft). We also need a drafted alternative: a standard licence with a set term or scope,
plus a paid extended buyout. Our board will choose between the two. Please price this separately within
tranche A.

### Anything else you would flag

If you see a launch risk we have not asked about, please flag it in one line. Do not do the work on it
without agreeing a price first. Examples might include the contracting company (section 1), whether our
payment set-up raises any payment-services question, or connected-party bookings (some early clients may be
brands owned by our wider group).

## 5. Tranche B: follow-on work (please quote separately)

This can start after tranche A, before launch or soon after it. From `docs/legal/solicitor-list.md`:

| # | Item (our wording) |
| --- | --- |
| L3 | "Model agreement version" - "No stored version of the agreement a model accepted" |
| L6 | "Ethnicity search filter" - "Special-category data used as a filter". (We have decided to remove this filter for launch. Models can still list ethnicity on their profile.) |
| L7 | "B08 request-screen trust sentence" - "Public verification claim wording" |
| L8 | "Reviewer confidentiality agreement" - "Reviewers other than Neil see photos, ID-check status, city and client company details. Short agreement: use only for reviewing, no off-platform contact with anyone reviewed, don't copy or keep anything" |
| L9 | "Privacy notice line on review" - "Tell users their submission is reviewed by members of the Rogue Talent team" |
| L10 | "Reviewer safeguarding guidance for "Flag a safety concern"" - "What counts as a concern (suspected under-18, stolen photos, coercion), what the reviewer does, who decides next" |

L9 may fit naturally into the Privacy Policy under L4. If so, please fold it in.

## 6. Documents we will send

| # | Document | Where it is |
| --- | --- | --- |
| 1 | Content Licence and Model Release, DRAFT v3, including our 11 questions for you | `docs/legal/rogue-talent-content-licence-DRAFT.md` |
| 2 | Current Terms of Service (placeholder), copied word for word on 29/11/2026 | `docs/ceo/packs/attachments/terms-of-service-snapshot-2026-11-29.md` |
| 3 | Current Privacy Policy (placeholder), copied word for word on 29/11/2026 | `docs/ceo/packs/attachments/privacy-policy-snapshot-2026-11-29.md` |
| 4 | Age assurance approach | `docs/ceo/packs/attachments/age-assurance-approach.md` |
| 5 | In-app licence wording (summary boxes, checkout text and the older full agreement text) | `docs/ceo/packs/attachments/in-app-licence-text-2026-11-29.md` |

On request, we can also give you access to the test site, so you can see the sign-up, booking and licence
screens as a model or a client.

## 7. What we want back, and when

**First, within five working days (by 07/12/2026):**
- A **fixed-fee quote for tranche A**, with L14 priced as a separate line, and a separate quote for
  tranche B.
- The named lawyer who will do the work, and anything excluded.
- Your proposed timeline and your **Christmas closure dates**.

**Then, once instructed:**

| By | What |
| --- | --- |
| 11/12/2026 | We instruct you and send the documents. |
| 08/01/2027 | **A short advice note on L12, L13, L5 and L11.** These could change the product, so we need them first. If you can give an early view on L12 before Christmas, that would help most. |
| 29/01/2027 | Marked-up licence and summaries (L1, L2), the tiered licence option (L14), and drafts of the launch pack (L4). |
| 12/02/2027 | Final signed-off wording for everything in tranche A. Our launch window opens on 15/02/2027. |

**Format:** plain English. For each point, tell us what we **must** do before launch, what we **should**
do, and what can wait. A 30-minute call to walk through the advice note would be welcome.

## 8. For Neil only: how to choose a firm (delete before sending)

**What kind of firm.** A commercial or technology firm that has done all three of these:
1. terms for online marketplaces or platforms;
2. employment status and recruitment regulation (the Employment Agencies Act and the Conduct Regulations);
3. online safety and data protection.

One mid-sized firm that covers all three is simpler than a big firm plus specialists. Ask whether they have
advised a marketplace on agency status before.

**Three ways to find candidates:**
1. **Law Society "Find a Solicitor"** (solicitors.lawsociety.org.uk). Search by area of law (business and
   commercial, employment, data protection) and look for platform clients on firms' websites.
2. **Legal directories:** Chambers UK and The Legal 500 rank firms by region for technology and media, and
   for employment. The Recruitment and Employment Confederation (rec.uk.com) has a supplier directory that
   lists law firms which advise on recruitment regulation.
3. **Quote platforms and referrals:** Lexoo (lexoo.co.uk) collects competing quotes from vetted lawyers.
   You could also ask your accountant or other founders who run UK marketplaces.

**Firms that came up in our search (found by search, not vetted, no recommendation):**
- **Doyle Clayton** (London, Bristol, Reading). Its recruitment-sector page lists "Digital marketplaces and
  tutoring platforms" among its clients, and offers "Contract reviews and drafting for digital platforms and
  innovative marketplace models".
- **Kingsley Napley.** It has published "Is your online business caught by the Online Safety Act?"
  (16/11/2023).
- **Mishcon de Reya.** It runs an online safety hub and has written about recruitment regulation of tutor
  platforms. It is a large firm and may be above the budget range.
- **Sprintlaw.** An online firm that advertises fixed-fee marketplace platform terms. It may be lighter on
  the regulatory questions (L12, L13).

**The fixed-fee ask.** Get three quotes (board item B4; the advisor's guess was GBP 3k to 8k for tranche A).
Ask each firm for:
- a fixed fee per tranche;
- what triggers extra cost;
- the named lawyer;
- confirmation they have no conflict;
- their Christmas cover.

Engaging a firm means accepting their terms of engagement. That is your decision as a legal commitment.

## 9. Covering email (from Neil, sent from hi@roguetalent.co)

**Subject:** Fixed-fee quote request: launch legal work for a UK model booking marketplace

> Hello,
>
> I'm launching Rogue Talent, a UK marketplace where businesses book professional models directly. Models
> keep 100% of their rate and clients pay a 15% booking fee. Payments run through Stripe Connect.
>
> We plan an invite-only London launch between 15/02/2027 and 31/03/2027, so the timing matters, including
> over Christmas.
>
> The attached brief explains who we are and how the platform and money flow work. It sets out our priority
> questions: employment agency status, Online Safety Act duties, age assurance, our content licence, and our
> terms and privacy pack. It also lists the documents we will share.
>
> Could you send a fixed-fee quote for tranche A, a separate quote for tranche B, your proposed timeline and
> your Christmas closure dates by 07/12/2026?
>
> I'm happy to have a short call this week.
>
> Best wishes,
> Neil Dobbins
> Director, Uncommon Enterprises Ltd (Rogue Talent)
> hi@roguetalent.co
