# Solicitor brief v2 - Rogue Talent: employment agency compliance (L12) and a wording review

Prepared 29/11/2026. Status: DRAFT, not sent. Supersedes `docs/ceo/packs/solicitor-brief-tranche-a.md`.

**Scope:** the minimum residual scope from Fable's legal pass (`docs/ceo/advisor-2026-11-29-legal-accounting.md`,
"Minimum residual scope"). Everything else from the old brief (tranche A and B) has been settled
in-house and is not in this brief.

**For the CEO and Neil, before this is sent (delete this box before sending):**
1. **Board approval to seek quotes.** B4 is "Not yet" (Neil, 29/11/2026). This brief is ready for when the
   board says yes. Sending it, and engaging a firm, are Neil's decisions.
2. **Governance: put the new points to Fable first.** Question 1 (regulation 8) and the compliance map rows
   marked "CEO addition" came from reading the Regulations on legislation.gov.uk on 29/11/2026. Fable has
   not seen them. Under the board rule of 29/11/2026 they go to Fable before this brief goes out.
3. Fill in [NUMBER] and [REGISTERED OFFICE].
4. Attach the final licence v4 and Terms v2 after Fable has reviewed them.
5. Send from hi@roguetalent.co only with Neil's yes.

**A note on quotes:** wording in "quote marks" is copied from our own documents or from legislation, and
the source is named.

---

## 1. Who we are

- **Rogue Talent** (roguetalent.co) is a new online marketplace where businesses book professional models
  directly. Rogue Talent is a trading name of Uncommon Enterprises Ltd, a company registered in England and
  Wales (company number [NUMBER]), whose registered office is at [REGISTERED OFFICE]. Uncommon Enterprises
  Ltd contracts with users and receives the booking fee.
- **Clients are businesses only.** Models are mostly freelance, self-employed UK individuals.
- **Stage:** built and tested on a private test site with test accounts. No real users. We plan an
  **invite-only launch in London** in early 2027.

## 2. What we need (two pieces of work, fixed fee for each)

**A. Employment agency compliance (about 2 to 3 hours of a recruitment regulation specialist).** We are
building on the basis that we are an "employment agency" under the Employment Agencies Act 1973 for models,
and must comply with the Conduct of Employment Agencies and Employment Businesses Regulations 2003. We do
not need a long opinion on status. We need:
1. your answers to questions 1 to 6 in section 4, especially whether our Stripe payment flow breaches
   regulation 8 or regulation 25;
2. confirmation or correction of our compliance map (section 5); and
3. what our Terms of Service must say for models and clients (we have drafted Part C of our Terms for this;
   attachment 2).

**B. A light-touch wording review (no drafting)** of two final drafts:
1. the Model Release and Content Permission, v4 (attachment 1), which forms between client and model on
   every booking. Our review points are listed at its end;
2. our Terms of Service, v2 (attachment 2).

**Not in scope:** our privacy notice, Online Safety Act documents, age assurance, data protection
assessments and policies. We have settled these in-house.

## 3. The facts that matter

**Why we think we are an agency.** We review and approve every model and every client; we show model
profiles to clients; and we handle the booking payment. *Equity & Ors v Talent Systems Europe Ltd (t/a
Spotlight)* [2025] EWHC 2254 (KB) found Spotlight was not an agency, and we understand that turned on there
being no middleman, no vetting, no managing of money and no passing on of profiles. We do all four.

**Money.**
- Models set their own rate and keep 100% of it. **Models pay us nothing.**
- The client pays a booking fee of 15% of the model's rate on top. Example: a GBP 400 day rate; the client
  pays GBP 460; the model receives GBP 400; we keep GBP 60.
- Payments run on Stripe Connect through Sharetribe, our marketplace software. Sharetribe describes its
  set-up as "Destination charges with the `on_behalf_of` parameter"; "the money goes directly to the
  provider's Custom Connect account in Stripe"; "Commissions are collected as application fees"; "the
  Sharetribe integration uses manual payouts" (Sharetribe, "Payments overview", sharetribe.com/docs, read
  29/11/2026).

**Timing (this is the regulation 25 point).**
1. The client's card is authorised when the client sends a booking request.
2. The payment is taken when the model accepts. This can be weeks before the shoot.
3. The model's rate then sits in the model's own Stripe account until we release it after the shoot:
   "Usually the next working day, always within five working days" (our standard wording).
4. Cancellations, from our draft Terms: "If you cancel a confirmed booking 48 hours or more before the shoot
   start time, you receive a full refund of everything you paid (the model's rate and the booking fee). If
   you cancel less than 48 hours before the shoot start time, the booking is non-refundable and the model
   is paid in full. If the model cancels a confirmed booking, you receive a full refund regardless of
   timing."
5. Either side can raise a dispute before release. We decide whether the payment is released, refunded in
   full or refunded in part.

**Group clients.** Our first clients will be brands owned by Look Good Do Good Ltd, a sister company in
the same group. They book on standard terms and pay the standard fee.

## 4. Questions

1. **Regulation 8 (not yet reviewed by our adviser).** Reg. 8(1) stops an agency paying a work-seeker's
   remuneration from the hirer, or making arrangements for its payment, unless reg. 8(2) applies. Reg.
   8(2)(a) needs the agency to be "permitted by regulation 26(1)" to charge the work-seeker a fee, and reg.
   26(3) disapplies reg. 26(1) where the agency charges the hirer. We charge the hirer. **Does arranging the
   model's payment through Stripe, as described in section 3, breach reg. 8? If so, what is the cleanest
   fix?** Reg. 8(2)(b) (connected hirer) would seem to cover the Look Good Do Good bookings only.
2. **Regulation 25.** (a) Is money that sits in the model's own Stripe account "received" by us "on behalf
   of" the model at all? (b) If it is, can the model's Stripe account meet the client account rules in
   Schedule 2, or do we need something else? (c) Our draft Terms (clause 23) record the model's request that
   we hold the payment until after the shoot and any dispute. Does that satisfy reg. 25(9) ("unless the
   work-seeker requested a longer period")? (d) How does reg. 25(10) (pay out within two business days of
   the model asking) sit with our cancellation and dispute rules? (e) If the flow breaches reg. 25, which
   fix do you recommend? For example, taking payment no earlier than ten days before the shoot. (A card
   authorisation does not last long enough to cover bookings made weeks ahead.)
3. **Records (reg. 29 and Schedule 4).** Schedule 4 para. 2 requires the "Work-seeker's name, address and,
   if under 22, date of birth". We collect only a model's city. Stripe holds the model's address and date of
   birth from payout onboarding. Is that "readily accessible" enough under reg. 29(4), or must we hold it
   ourselves?
4. **Reg. 20(5).** For three months after an introduction we must tell the hirer "without delay" of
   information that a model "is or may be unsuitable". How should this work alongside confidential safety
   cases and UK GDPR? Our draft is Terms clause 19.
5. **Terms.** Does Part C, with clauses 3, 15 and 19, of our Terms v2 contain what the Regulations require
   for models and clients? Do reg. 16(5) to (8) apply although we charge models no fee?
6. **Anything missing.** We have not checked regs 5, 9, 11, 22 and 24. Please flag in one line anything in
   the Act or Regulations we have missed that must be done before launch.

## 5. Our compliance map (please confirm or correct)

"Fable" means our adviser has considered the point. "CEO addition" means it comes from our own reading of
the Regulations and has not yet been reviewed by our adviser.

| Reg. | What it requires (our summary) | What we do or will do | Source |
| --- | --- | --- | --- |
| 6 | No detriment for leaving the agency; no requirement to disclose a future employer | Our rule against taking bookings off the platform applies only to bookings made through it; the only consequence for a model is account action | CEO addition |
| 8 | No paying or arranging payment of a work-seeker's pay, with exceptions | See question 1 | CEO addition |
| 13 | Notice when first offering a service that work-finding services carry no fee | Terms clause 20 | CEO addition |
| 16 | Agreed written terms with work-seekers (where a fee is permitted) | Terms Part C, as good practice | CEO addition |
| 18 | Get information from the hirer: identity, business, dates, type of work, location, hours, known health and safety risks, experience required, expenses | Terms clause 15; the booking form will be extended | CEO addition |
| 19(3) | Confirm the work-seeker is willing to do the work | The model accepts each booking | CEO addition |
| 20 | Reasonable enquiries that a placement is not detrimental; pass on unsuitability information for three months | Every account reviewed before approval; Terms clause 19 | CEO addition |
| 21 | Give the hirer what we know about the work-seeker, and the work-seeker the hirer's information, confirmed in writing within three business days | Profile and identity check result for clients; booking request for models; Terms clauses 19 and 25 | CEO addition |
| 25 | Money held for a work-seeker: client account, no more than ten days unless the work-seeker asks, statements, no deductions | Terms clause 23; see question 2 | Fable (medium-low confidence) |
| 26 | Fees to work-seekers only in listed cases; none where the hirer is charged; disclose connection with a hirer | We charge models nothing (Terms clause 20); group clients disclosed (Terms clause 26) | Fable (26(3)); CEO addition (26(4)) |
| 27 | Advertisements show the agency's full name | Footer and marketing: "Rogue Talent is a trading name of Uncommon Enterprises Ltd" | CEO addition |
| 28 | Work-seekers' information kept confidential | Terms clause 24; privacy notice | CEO addition |
| 29, Sch. 4 and 5 | Records kept for at least one year | Booking records kept six years; see question 3 | CEO addition |

## 6. Documents

| # | Document | Where it is |
| --- | --- | --- |
| 1 | Model Release and Content Permission, DRAFT v4, with change log and review points | `docs/legal/drafts/content-licence-v4-DRAFT.md` |
| 2 | Terms of Service, DRAFT v2, with change log | `docs/legal/drafts/terms-of-service-v2-DRAFT.md` |

We can give you access to the test site to see the booking screens.

## 7. What we want back

- **First:** a fixed fee for A and a fixed fee for B, the named lawyer, anything excluded, and your earliest
  start date.
- **Then, for A:** a short advice note, in plain English, splitting each point into what we **must** do
  before launch, what we **should** do, and what can wait. Questions 1 and 2 first, because they could change
  how we take payment.
- **For B:** a marked-up copy of each draft, or a list of required changes. No drafting.

## 8. Covering email (from Neil, sent from hi@roguetalent.co)

**Subject:** Fixed-fee quote: employment agency compliance and a wording review

> Hello,
>
> I run Rogue Talent, a UK platform where businesses book professional models directly. Models pay nothing;
> clients pay a 15% booking fee. Payments run through Stripe Connect.
>
> We are building on the basis that we are an employment agency. I need two narrow pieces of work:
>
> 1. Advice on our Conduct Regulations compliance, especially whether our Stripe payment flow breaches
>    regulations 8 or 25. We expect two to three hours.
> 2. A wording review (no drafting) of our final content licence and Terms of Service.
>
> The attached brief has the facts and questions. Could you send a fixed fee for each and your
> earliest start date?
>
> Best wishes,
> Neil
> Director, Uncommon Enterprises Ltd (trading as Rogue Talent)
> hi@roguetalent.co
