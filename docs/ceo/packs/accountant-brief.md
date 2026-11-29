> **SUPERSEDED 29/11/2026** by `docs/ceo/packs/accountant-brief-v2.md` (minimum residual scope after Fable's accounting pass, `docs/ceo/advisor-2026-11-29-legal-accounting.md`). Do not send this version. Kept for the record.

# Accountant brief - Rogue Talent: VAT, platform tax reporting (DAC7) and which entity invoices

Prepared 29/11/2026 for Neil to send. Status: DRAFT, not sent.

**Neil, before you send:** confirm the items marked "to be confirmed by Neil". If the group's existing
accountant already looks after Uncommon Enterprises Ltd, send it to them first. If they don't do VAT for
platforms, ask them to refer you to someone who does. The covering email is at the end.

Wording in "quote marks" is copied from our own documents, and the source is named.

---

## 1. Who we are

- **Rogue Talent** (roguetalent.co) is a new UK online marketplace where businesses book professional models
  directly. It is a venture of **Uncommon Enterprises Ltd**, which is wholly owned by **Uncommon Capital Ltd**,
  the group holding company. The group also owns Look Good Do Good Ltd (an e-commerce business).
- **To be confirmed by Neil:**
  - Uncommon Enterprises Ltd's VAT status (registered or not, and whether it is part of a VAT group);
  - its year end;
  - whether a separate Rogue Talent company is planned. Our draft Terms of Service say the platform is
    "operated by Rogue Talent Ltd", but we have no record that this company exists.
- **Stripe:** our live Stripe account has passed Stripe's business verification. When Stripe's setup screens
  were reviewed (decision log, 20/09/2026), they showed Uncommon Enterprises details as the defaults. **To be
  confirmed by Neil:** which legal entity the Stripe account is registered to.
- **Stage:** built and tested on a private test site. No real users and no revenue yet. We plan an
  invite-only London launch between 15/02/2027 and 31/03/2027.

## 2. How the money flows (the facts you need)

**The parties:**
- **Models** are mostly freelance, self-employed UK individuals. A few may trade through their own company or
  be VAT-registered.
- **Clients** are UK businesses: limited companies and sole traders. Our sign-up asks clients for their
  business type, business address and company details.
- **Location:** UK only at launch.

**The fee:**
- **The model sets their own rate and keeps 100% of it.** Models pay us nothing.
- **The client pays a booking fee of 15% of the model's rate** on top. Example: a £400 day rate means the
  client pays £460, the model receives £400 and the platform keeps £60.
- Our draft Terms, clause 4: "Rogue Talent charges the client a booking fee of 15% of the model's rate.
  Models keep 100% of their rate; no fee is charged to models."

**Who contracts with whom.** Our draft Terms, clauses 3 and 4:

> "We are not a party to any booking agreement between users. We do not employ models, and we do not act as
> an agency."
>
> "When a client submits a booking request and it is accepted by the model, a binding agreement is formed
> between those two parties."

Our draft content licence is also between the client and the model. Rogue Talent is not a party to it.

**How the payment moves.** The platform runs on Sharetribe marketplace software with Stripe Connect.
Sharetribe's documentation (sharetribe.com/docs, "Payments overview", read 29/11/2026) describes its set-up
as:
- "Destination charges with the `on_behalf_of` parameter";
- "the money goes directly to the provider's Custom Connect account in Stripe";
- "Commissions are collected as application fees";
- "the provider's information is shown on the customer's payment method receipt".

Stripe's documentation says that with `on_behalf_of` the connected account (here, the model) is the
"merchant of record". In plain terms, as we understand it:
- the client's card payment is made to the model's own Stripe account;
- our 15% is taken as a Stripe application fee;
- Rogue Talent never holds the model's money in its own bank account.

Please check this.

**Timing:**
1. The card is authorised when the client sends a booking request.
2. The payment is taken when the model accepts.
3. After the shoot we release the model's money to their bank: "Usually the next working day, always within
   five working days" (`docs/compliance-open-items.md`).

**Refunds.** Our draft Terms, clause 5:

> "If you cancel a confirmed booking 48 hours or more before the shoot start time, you receive a full refund
> of everything you paid (the model's rate and the booking fee). If you cancel less than 48 hours before the
> shoot start time, the booking is non-refundable and the model is paid in full. If the model cancels a
> confirmed booking, you receive a full refund regardless of timing."

Disputes are decided by our team, who either release the payment or refund it.

**Stripe's processing fees.** The platform pays them. Sharetribe's documentation says: "The platform is also
responsible for paying all Stripe fees related to the Custom Connect account usage". So our £60 in the
example above comes before Stripe's fees.

**Scale (planning assumption only, not a forecast).** An average booking of about £400. The longer-term
ambition is a business turning over several million pounds, so the structure needs to work at scale, not just
at launch.

## 3. VAT questions

Background: our internal note `docs/compliance-open-items.md` section 2 sets out the question. It says:
"Do not decide - this is an accountant question and it **affects the headline "one flat 15% fee" claim.**"

1. **Agent or principal.** Given the facts in section 2, is Rogue Talent an agent (only the 15% fee is our
   turnover) or a principal (the whole booking value is our turnover)? Our note says: "Almost certainly you
   want **agent** - confirm it holds."
2. **What VAT applies to.** Does VAT apply only to the 15% fee, or to the whole booking? If only to the fee,
   is the fee a standard-rated supply of services by us to the client?
3. **Registration.** When do we need to register, given the VAT threshold and the expected volumes? Does the
   answer change if Uncommon Enterprises Ltd is already registered or in a VAT group?
4. **What this does to our pricing claim.** Our note lists three outcomes for the pricing page. Please tell
   us which applies:

   > "**Not VAT-registered (below threshold):** "one flat 15% fee" stands as-is."
   >
   > "**VAT-registered, fee is VAT-able, VAT added on top:** the client effectively pays **15% + VAT**
   > (≈18% at 20% VAT)."
   >
   > "**VAT-registered, fee treated as VAT-inclusive:** client still sees "15%", but RT keeps ~12.5% and
   > remits the rest - revenue impact, copy unchanged."

   (Decisions on pricing and fees stay with Neil as CFO. We only need the tax answer.)
5. **VAT-registered models.** If a model is VAT-registered, must VAT be added to their rate? Who issues the
   VAT invoice for the model's services? Would self-billing by the platform be sensible?
6. **Invoices and receipts.** Clients are businesses and will want proper invoices. What must the platform
   issue for the fee? What should the model issue for the booking?
7. **Cancellations.** What is the VAT treatment when the fee is refunded, and when it is kept on a late
   cancellation?

## 4. Platform tax reporting (DAC7 / UK platform reporting rules)

Background: our note `docs/compliance-open-items.md` section 1 says the UK rules are "the Platform
Operators Due Diligence & Reporting Regulations, in force from Jan 2024; platforms report to HMRC
annually", and that "Models are sellers here".

**Our plan.** We plan to use Stripe's "Platform tax reporting for Connect". Stripe's documentation
(docs.stripe.com/connect/platform-tax-reporting, read 29/11/2026) says:
- the product is in private preview: "Platform tax reporting is in private preview";
- it supports "CA, UK, NZ, AU and all EU countries with the exception of PL";
- it can "Collect, validate, and verify (where applicable) information from sellers through Connect
  interfaces";
- it offers "Report generation to AU, CA, NL (for EU), and UK XML schemas".

Stripe also says the platform stays responsible: "Users remain fully responsible for the accuracy of the
information and obligation to pay any fine, penalty, or other sanction imposed by a governmental
authority." We have not yet asked Stripe for access to the preview. Neil is sending that request this week.

**Questions:**
1. Are we a reporting platform operator under the UK rules? Which entity is the operator: us, not
   Sharetribe (the software provider)?
2. Do we need to register with HMRC, and by when? We launch in February or March 2027. **Please confirm the
   first reporting period and filing deadline.** We understand reports are due by 31 January after each
   calendar year, but please confirm.
3. Is Stripe's collection (legal name, address, date of birth, tax identification number) enough for us to
   meet our due diligence duties? What must we keep, and for how long?
4. The open points from our note, quoted:

   > "the exact **verification standard** required (do we just collect, or must we validate the TIN?);
   > **retention period** for the records; **de-minimis exemptions** (there's a threshold below which a
   > seller needn't be reported - may exempt very low-volume models, but you must still have the data to
   > know); the treatment of **non-UK models**; and whether **collection can wait until first payout** vs.
   > must be at onboarding."

5. **If Stripe does not give us access before launch,** our fallback is to collect the tax details
   ourselves. The fallback trigger in our note is "Stripe preview not granted ~4 weeks before target launch".
   Is that sensible, and what is the minimum we would need?

## 5. Which entity invoices

1. Which company should operate the platform, contract with users, own the Stripe account and receive the
   15% fee: Uncommon Enterprises Ltd, or a new subsidiary? Our group policy is to keep ventures in Uncommon
   Enterprises where they may become standalone businesses. Please tell us the tax and VAT points either way.
2. **Connected-party bookings.** Some of our first clients may be brands owned by Look Good Do Good Ltd,
   booking on our standard terms and paying the standard fee. Is there any VAT, transfer pricing or reporting
   point we should handle?

## 6. What we want back, and when

- **By 07/12/2026:** your fee (a fixed fee if possible) and a timeline.
- **By 08/01/2027:** a short written answer to sections 3 to 5. Split each point into what must be in place
  before launch, what we should do, and what can wait. **The agent-or-principal answer and the VAT
  treatment of the fee are needed first,** because they decide our pricing wording.
- A 30-minute call to go through it would be welcome.

## 7. Covering email (from Neil, sent from hi@roguetalent.co)

**Subject:** VAT and platform reporting advice for Rogue Talent (new marketplace)

> Hello,
>
> We are launching Rogue Talent, a UK marketplace where businesses book models directly. It sits in
> Uncommon Enterprises Ltd. Models keep 100% of their rate. Clients pay a 15% booking fee. Payments go
> through Stripe Connect, straight to each model's own Stripe account.
>
> Before our launch in February or March 2027, I need advice on three things:
>
> 1. VAT: are we agent or principal, and does VAT apply to the 15% fee or the whole booking?
> 2. Platform tax reporting (DAC7): what are our duties, and is Stripe's reporting tool enough?
> 3. Which entity should operate the platform and invoice the fee?
>
> The attached brief sets out the facts and our questions. Could you send a fee and timeline by 07/12/2026,
> with a written answer by 08/01/2027?
>
> Thanks,
> Neil Dobbins
> Director, Uncommon Enterprises Ltd
> hi@roguetalent.co
