# Accountant brief v2 - Rogue Talent: three confirmations

> **ON HOLD until the payment structure is decided.** Fable's review of 29/11/2026
> (`docs/ceo/advisor-2026-11-29-reg8-and-draft-review.md`, "Accountant brief v2: hold") found that our
> Stripe payment flow may breach Conduct Regulations reg. 8 for clients outside the group. The payment
> structure, and with it the VAT agent position in question 1, may change. Do not send this until the
> board has decided the structure and question 1 has been rewritten to match it.

Prepared 29/11/2026. Status: DRAFT, not sent, ON HOLD. Supersedes `docs/ceo/packs/accountant-brief.md`.

## Change log

| # | Where | Change | Why |
| --- | --- | --- | --- |
| 1 | Top | **ON HOLD** box added. | Fable: "Accountant brief v2: hold until the payment structure is decided". |
| 2 | Question 1 | **Chargeback point** added as a fourth counter-indicator: chargebacks and Stripe's dispute fees are debited from our Stripe balance, not the model's, and we bear them. | Fable: "add the chargeback point". |
| 3 | Question 1 | Note that Terms clauses 17 and 22, quoted in the question, are on hold pending reg. 8 advice. | Consequential on the Terms v2.1 on-hold boxes. |

**Scope:** the minimum residual scope from Fable's accounting pass
(`docs/ceo/advisor-2026-11-29-legal-accounting.md`, "Minimum residual scope"). For the group's existing
accountant. Everything else in the old brief (VAT on the fee, registration threshold, invoices,
cancellations, platform reporting, which entity, group bookings) has been settled in-house.

**For the CEO and Neil, before this is sent (delete this box before sending):**
1. Neil may already know the answer to question 3 (VAT status). If so, record it and drop the question.
2. Attach the Terms of Service v2 after Fable has reviewed it.
3. Send from hi@roguetalent.co only with Neil's yes. Any fee is a CFO decision.

---

## 1. Background

- **Rogue Talent** is a new UK marketplace where businesses book professional models directly. It is a
  trading name of **Uncommon Enterprises Ltd**, which contracts with users and receives the booking fee.
  Uncommon Enterprises Ltd is wholly owned by Uncommon Capital Ltd, which also owns Look Good Do Good Ltd.
- **Clients are businesses only.** Models are mostly self-employed UK individuals; a few may be
  VAT-registered.
- **Money:** the model sets their rate and keeps 100% of it. The client pays a booking fee of 15% of the
  model's rate on top. Example: a GBP 400 day rate; the client pays GBP 460; the model receives GBP 400; we
  keep GBP 60.
- **Payments:** Stripe Connect destination charges with `on_behalf_of`, so the model is Stripe's settlement
  merchant. The client's payment goes to the model's own Stripe account; our 15% is taken as a Stripe
  application fee. We release the model's money after the shoot.
- **Stage:** no real users or revenue yet. Invite-only London launch planned for early 2027. Look Good Do
  Good brands will be the first clients, on standard terms.

## 2. Questions

### 1. Agent treatment on the final Terms

Our view (from our own adviser) is that we are the model's **disclosed agent**: the model contracts with
the client, sets her price and bears the delivery risk, so our VAT turnover is the 15% fee only. Our
adviser noted four counter-indicators: we provide the standard contract, we control refunds and disputes,
the charge is created on our Stripe account, and **we bear chargebacks**: if a client reverses a payment
through their card issuer, Stripe debits the amount and its dispute fee from our Stripe balance, not the
model's, and under our draft terms we do not ask the model to repay it once she has been paid (except for
non-attendance or fraud).

Our draft Terms of Service v2 (attachment) say, in clause 22:

> "You appoint us as your disclosed agent for one purpose only: to arrange, through Stripe, the collection
> of your rate from the client and its release to you. When a client pays the amount shown for a booking
> through the Platform, the client has paid you that amount."

and, in clause 3: "Each booking is a contract between the client and the model. We are not a party to it".
Clause 17 limits our dispute decision to "the platform payment only". [CEO, before sending: clauses 17 and
22 are on hold in Terms v2.1 pending reg. 8 advice. Re-quote them from the final Terms, or rewrite this
question to the chosen payment structure.]

**Please confirm** that, on these Terms, only the 15% fee is our supply for VAT, or tell us what must
change. If you think it is close, should we ask HMRC for a non-statutory clearance?

### 2. Employment intermediary reporting

We may be an employment agency for models under the Employment Agencies Act 1973. Our adviser's view is
that the agency PAYE rules probably do not apply, because section 47 ITEPA 2003 excludes "a fashion,
photographic or artist's model". **Please confirm whether we must make quarterly employment intermediary
returns to HMRC** for the models we introduce, and if so from when. (Our adviser marked this low
confidence.)

### 3. VAT status (a fact)

**Please confirm whether Uncommon Enterprises Ltd is registered for VAT, or is part of a VAT group with
Look Good Do Good Ltd.** If it is not, we may register voluntarily before launch (a board decision), and
would welcome a note of what that involves.

## 3. What we want back

Short written answers to the three questions, and your fee if this is outside your existing engagement.

## 4. Covering email (from Neil, sent from hi@roguetalent.co)

**Subject:** Three quick tax confirmations for Rogue Talent (Uncommon Enterprises)

> Hello,
>
> Uncommon Enterprises is launching Rogue Talent, where businesses book models directly.
> Models keep 100% of their rate; clients pay a 15% booking fee through Stripe Connect.
>
> We have done most of the groundwork ourselves. I need three confirmations:
>
> 1. That, on our final Terms, we are the model's disclosed agent, so VAT is due only on our 15% fee.
> 2. Whether we must make employment intermediary returns.
> 3. Whether Uncommon Enterprises is VAT-registered or in a VAT group with Look Good Do Good.
>
> The attached brief has the detail. Could you let me know your fee, if this falls outside your current
> work, and when you could reply?
>
> Thanks,
> Neil
> Director, Uncommon Enterprises Ltd
> hi@roguetalent.co
