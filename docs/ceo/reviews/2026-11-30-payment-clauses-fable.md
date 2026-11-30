# Fable review - redrafted payment clauses and briefs (30/11/2026)

Reviewer: advisor agent (Fable). Saved by the CEO (the advisor is read-only).
Scope: Terms of Service v2 clauses 14, 17, 22, 23 and knock-ons; content licence v4 clause 1A(e); solicitor brief v2.2; accountant brief v2.

**Verdict: agree with changes. Close, but nothing should go out yet.** The core payment description matches the test process.

## Verdict per item

| # | Item | Verdict |
| --- | --- | --- |
| 1 | Clauses match the test booking process | Fix first (small) |
| 2 | Unwise statements given the reg. 8 decision | Fix first |
| 3 | Consumer law / UCTA fairness | Ready after two small edits |
| 4 | Consistency with release 1A(e) and privacy notice | Fix first (one real conflict) |
| 5 | B26 brackets | Fix first (incomplete) |
| 6a | Solicitor brief v2.2 | Fix first (small) |
| 6b | Accountant brief v2 | Fix first (small) |

## Verified against `ext/transaction-processes/booking-v2/process.edn`

Match: card hold at request, one capture at `transition/accept`; accept window 48 hours or shoot start, whichever is sooner (`transition/expire`); release by `operator-complete` by hand, with `auto-payout` at booking end plus 5 days; disputes client-only, only from `completed`, `disputed-hold` has no timer; late cancellation pays the model at planned end plus 5 days (`payout-cancelled-charged`); every refund action is `calculate-full-refund` (includes our fee); no part-refund transition exists.

Not verified: Stripe behaviour for a hand-made part refund (finding 5); that we bear Stripe's fees (bracketed in clause 23).

## Findings

**1. High. Clause 24 says the Conduct Regulations apply to us.** Replace with: "We ask for this consent separately so that it is clear and recorded. Our lawful basis under data protection law is separate, and our Privacy Notice has the detail."

**2. High. Clauses 20, 21 and 3 frame payment handling as a service we give the model** (same problem as the deleted "disclosed agent" wording).
- Clause 20: "Our services to you are free. We do not, and will not, charge you any fee for using the Platform or for any booking, and you keep 100% of your rate."
- Clause 21: "We show your approved profile to approved clients, pass their booking requests to you with the information in clause 15, provide the standard booking terms and the booking page, decide disputes about the booking payment (clause 17) and keep the Platform safe (Part D). Clause 23 explains how the client's payment reaches you."
- Clause 3, third bullet: "running the booking and payment pages, through which the client pays by card using our payment provider, Stripe (clauses 14 and 23);"

**3. High. The repo is public and holds the reg. 8 advice and the board's acceptance of risk.** Do B12 (go private, delete the old repo) before either brief goes out.

**4. High, safety. Invoice wording conflicts with the promise not to show a model's legal name or home address.**
- Clause 14: "You receive an invoice for it, issued on the model's behalf. It shows the model's display name and the booking reference. If the model is VAT-registered, it also shows the name, address and VAT number under which the model is registered for VAT, as the law requires."
- Clause 19, after "ID document": ", except on a VAT invoice for a VAT-registered model (clause 14)".
- Clause 27, add: "If you are VAT-registered, your VAT invoice must show your VAT-registered name and address. Use a business address, not your home address, if you can."
- Privacy notice sections 2 and 6: the same exception.
- Invoices are not built: make them a launch gate or cut the promise.

**5. High. Part refunds are promised but unproven.** After a manual part reversal in Stripe, `operator-hold-release` may try to pay out the full amount and fail (assumption, untested). Test it on test Stripe. Until it works, clause 17: "decide whether the money held for that booking is released to the model or refunded to you in full. Where you and the model both agree a split, we will arrange it."

**6. Medium. The process lets us do things clause 22 says we do not.**
- `transition/operator-accept` exists, but clause 22 says we do not "accept bookings for you". Remove it from the test process (no money effect) or log a never-use rule.
- `operator-cancel` / `operator-cancel-late` give a full refund with the model unpaid; clause 16 is silent. Add: "[BOARD: If we cancel a confirmed booking, for example for a safety reason (clause 31), you receive a full refund and the model is not paid.]"

**7. Medium. The 90-day Stripe hold limit can defeat the hold.** `src/config/configStripe.js` allows bookings 90 days ahead; plus 5 days and a dispute passes Stripe's 90-day limit. Cut the booking window to about 75 days.

**8. Medium. B26 brackets are incomplete.**
- (a) Dispute window: also bracket "we aim to release it the next working day" in clauses 14 and 23, the release summary and solicitor brief section 3. Clause 17: "You can raise a dispute for [48 hours] after the shoot ends. We do not release the model's rate during that time." Nothing enforces this today (release is a hand action); a guard touches payouts, so Neil's call.
- (b) Fee on part refunds: proportional is right; depends on finding 5.
- (c) Decision time: "We aim to decide within [5] working days, and will always decide within [20] working days."
- (d) LGDG disputes: Felix, not "the CEO with Felix sign-off" (the CEO is an AI; refunds are money, reserved to Neil).
- Orphan brackets: release 1A(b) overtime, 1A(c) materially different work, 1A(d) client no-show, the [14] days in clause 18(e). Add to B26 as (e) to (h).

**9. Medium. Two fairness edits** (UCTA s3 applies; CRA very unlikely).
- Clause 17, add: "We decide fairly and in good faith, on the booking terms and what each of you shows us, and each of you can respond to what the other says."
- Clause 8, add: "A change does not apply to a booking that was accepted before the change took effect."

**10. Low.** Clause 14: the client can withdraw a request before acceptance (`customer-withdraw`). Say a booking accepted inside 48 hours of the shoot is non-refundable from acceptance. Privacy section 6: dispute statements go to the other party; booking evidence goes to Stripe and the card issuer for chargebacks. The client gets no email when a hold is released.

**11. Solicitor brief.**
- Scope line: "Not in scope: our regulatory status and payment structure. We are not asking for advice on these."
- Delete the [FOR SOLICITOR] brackets in clauses 4 and 24 (Fable settles: reg. 28(2) bars conditional consent only for disclosure to a current employer, so clause 24 consent can be a condition of use, medium confidence; clause 4 fine as drafted).
- Drop point 11 first half, point 13; point 14 rate question: use contractual 4% above base. Keep 1 to 10, 12, 15 and second halves of 11 and 14; 16 optional.
- B26 and B23 must be answered before sending.

**12. Accountant brief.**
- Question 2: "We introduce self-employed models to business clients, and the client's card payment for the model's rate passes through Stripe Connect. Section 47 ITEPA 2003 excludes models from the agency rules. Please confirm whether we must make quarterly employment intermediary returns."
- Attach only Terms clauses 3, 13 to 18, 22, 23 and 28, not Part C.
- Question 1: say invoices are not yet built.
- Question 3: ask Neil first (B18); drop if he knows.

## Biggest risk

Finding 3, then finding 4. Confidence: high on the process match, medium on the reg. 28 and Late Payment Act points.

## Must-fix before anything is sent

1. B12 (private repo). 2. Clause 24. 3. Clauses 20, 21, 3. 4. Invoice name/address conflict. 5. Prove or remove part refunds. 6. Complete B26 brackets and get the board's answers. 7. Edit both briefs.
