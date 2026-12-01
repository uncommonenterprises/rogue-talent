# Accountant brief v2.1 - Rogue Talent: three confirmations

Prepared 29/11/2026; taken off hold the same day, after the board confirmed the payment structure. v2.1
(30/11/2026) applies Fable's review (`docs/ceo/reviews/2026-11-30-payment-clauses-fable.md`, finding 12).
Status: DRAFT, not sent. Supersedes `docs/ceo/packs/accountant-brief.md`.

## Change log (v2 to v2.1, 30/11/2026)

| # | Where | Change | Why |
| --- | --- | --- | --- |
| 1 | Question 1 | Says invoices are not yet built. The clause 14 quote updated to Terms v2.2 (invoice issued on the model's behalf, showing her display name; VAT-registered details only where the law requires). | Fable finding 12; Terms v2.2 (Fable finding 4). |
| 2 | Question 2 | Replaced with Fable's wording. The line "We may be an employment agency ..." is removed. | Fable finding 12. |
| 3 | Internal box | Attach only Terms v2.2 clauses 3, 13 to 18, 22, 23 and 28, not Part C. Question 3: ask Neil first (B18); drop it if he knows. B12 before sending. | Fable findings 12 and 3. |

## Change log (v2)

| # | Where | Change | Why |
| --- | --- | --- | --- |
| 1 | Top | **ON HOLD** box added. | Fable: "Accountant brief v2: hold until the payment structure is decided". |
| 2 | Question 1 | **Chargeback point** added as a fourth counter-indicator: chargebacks and Stripe's dispute fees are debited from our Stripe balance, not the model's, and we bear them. | Fable: "add the chargeback point". |
| 3 | Question 1 | Note that Terms clauses 17 and 22, quoted in the question, are on hold pending reg. 8 advice. | Consequential on the Terms v2.1 on-hold boxes. |
| 4 | Top; question 1 | **Off hold.** Question 1 rewritten for the final payment structure: quotes the redrafted Terms v2.1 clauses 22 and 14 (we arrange the booking contract; the model supplies her services to the client; the model's rate is invoiced in her name). The "disclosed agent for collecting payment" wording no longer exists, so the question asks whether the new wording is enough. Chargeback point kept and sharpened (a chargeback can take back the model's rate after she has been paid, and we bear it). Background payment line updated. | Board decision, 29/11/2026: proceed with the current payment structure. |

**Scope:** the minimum residual scope from Fable's accounting pass
(`docs/ceo/advisor-2026-11-29-legal-accounting.md`, "Minimum residual scope"). For the group's existing
accountant. Everything else in the old brief (VAT on the fee, registration threshold, invoices,
cancellations, platform reporting, which entity, group bookings) has been settled in-house.

**For the CEO and Neil, before this is sent (delete this box and the change log before sending):**
1. **Question 3: ask Neil first (B18).** If he knows whether Uncommon Enterprises Ltd is VAT-registered or
   in a VAT group, record it and drop the question (and item 3 of the covering email).
2. Attach a clean copy of **only** Terms of Service v2.2 clauses 3, 13 to 18, 22, 23 and 28 (agreement
   text only; no status block, change logs or internal brackets). Do not attach Part C as a whole. Fable
   reviewed the redrafted payment clauses on 30/11/2026.
3. **B12 (make the repo private) before this is sent** (Fable, 30/11/2026, finding 3; Neil's item).
4. Send from hi@roguetalent.co only with Neil's yes. Any fee is a CFO decision.
5. B18 (board, 30/11/2026): Uncommon Enterprises Ltd is not VAT-registered yet. Registration timing,
   including voluntary registration before trading, is a question for Fable first, before it goes to the
   accountant.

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
- **Payments:** one Stripe Connect destination charge with `on_behalf_of`, created on our Stripe account,
  so the model is Stripe's settlement merchant. It is taken when the model accepts the booking. The
  model's rate goes to the model's own Stripe account and is held there until we release it after the
  shoot and the dispute window; our 15% is taken as a Stripe application fee.
- **Stage:** no real users or revenue yet. Invite-only London launch planned for early 2027. Look Good Do
  Good brands will be the first clients, on standard terms.

## 2. Questions

### 1. Agent treatment on the final Terms

Our view (from our own adviser) is that we act as the model's agent for VAT: the model contracts with the
client, sets her price and bears the delivery risk, so our VAT turnover is the 15% fee only. Our adviser
noted four counter-indicators: we provide the standard contract; we control refunds and decide disputes;
the charge is created on our Stripe account; and **we bear chargebacks**. A chargeback can take back the
whole payment, including the model's rate, even after she has been paid; Stripe debits it, with its
dispute fee, from our balance, not the model's, and under our Terms we do not ask the model to repay it
(except for non-attendance or fraud).

Our Terms of Service v2.2 (extracts attached), in the form we intend to use, do not use the word "agent".
They say, in clause 22:

> "Each booking is a contract between you and the client. We arrange that contract: we pass the client's
> booking request to you, provide the standard booking terms (the Model Release and Content Permission) and
> record your acceptance. You supply your modelling services to the client, not to us, and the client pays
> for them. We do not buy your services or sell them on."

and, in clause 14: "We send you an invoice for our booking fee, which is our charge to you for using the
Platform. The model's rate is for the model's services, which the model supplies to you, not to us. You
receive an invoice for it, issued on the model's behalf. It shows the model's display name and the
booking reference. If the model is VAT-registered, it also shows the name, address and VAT number under
which the model is registered for VAT, as the law requires." Clause 3 says: "Each booking is a contract
between the client and the model. We are not a party to it". Invoices are not yet built.

**Please confirm** that, on these Terms, only the 15% fee is our supply for VAT, or tell us what must
change. If you think it is close, should we ask HMRC for a non-statutory clearance?

### 2. Employment intermediary reporting

We introduce self-employed models to business clients, and the client's card payment for the model's rate
passes through Stripe Connect. Section 47 ITEPA 2003 excludes models from the agency rules. **Please
confirm whether we must make quarterly employment intermediary returns.**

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
> 1. That, on our final Terms, VAT is due only on our 15% fee, not the model's rate.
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
