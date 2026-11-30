# Fable review - international plan and FCF model DRAFT (30/11/2026)

Reviewer: advisor agent (Fable). Saved by the CEO (the advisor is read-only).
Document: docs/ceo/strategy/2026-11-30-international-plan-and-fcf-DRAFT.md

**Verdict: agree with changes. Not ready for the board as drafted.** Arithmetic sound; shape right (about GBP 20m of bookings, international required, Paris last). Fix: headline range and costs; New York legal analysis; the Stripe question; three board questions that reopen 29/11 decisions.

## Unit economics
- **F1 (High)** Headline range wrong: the doc's own VAT-inclusive rows reach GBP 31.0m. The spread is driven by the cost line, not booking size (net take barely moves, 10.7p-12.4p). Say "about GBP 21m central, range GBP 15m-31m, about 53,000 bookings" ((1.33 + 1.1) / 0.115).
- **F2 (High)** Mid running costs GBP 0.82m light; plan on about GBP 1.1m: GM not in the people line (+GBP 110k-130k); engineer only in low case; marketing GBP 43 per active client implausible; identity checks GBP 30k-40k with non-converting sign-ups; US legal GBP 40k-80k year one.
- **F3 (Medium)** UK-only economics: US domestic about 10.6p per dollar; cross-border 7p-8p. Add an international column; charge in the model's local currency.
- **F4 (Medium)** Stripe keeps its fee on refunds (about GBP 0.50 a booking at 5% refunds); GBP 20 dispute fee missing (confirmed on Stripe UK price list 30/11/2026); "40 times London year one" unsupported, label assumption; calibrate GBP 400 with LGDG's own model spend.
- **F5 (Medium)** Group relief: early losses can probably be surrendered to LGDG (both 100% under Uncommon Capital), about 25p per GBP 1 of loss; any new company must stay 75%+ group-owned. Accountant to confirm.
- "+ VAT" is right; VAT-inclusive risk is mainly UK.

## City order and law
- **F6 (Critical for the order)** New York: General Business Law Article 11, s.171 defines an employment agency as anyone who "for a fee, procures or attempts to procure" engagements; "artist" includes models; fee not limited to worker-paid (s.171 text checked 30/11/2026). s.172 licence required; Fashion Workers Act and Article 11 are alternatives. USD 50,000 bond, private right of action, six-year limitation. NY and LA are the same kind of problem (licensable at a cost); Paris is structural. Treat the US as one launch with two licences and a US company. Neil's UK reg. 8 risk acceptance does not carry over.
- **F7** France and California stated correctly; California is "licensable, cost to be priced", not parked.
- **F8 (Medium)** Milan: models usually self-employed but under the entertainment workers' social security fund (client contribution duties). Desk check needed (unverified).
- **F9 (High, cheap)** Legal exposure follows where the shoot happens and where the model lives. Terms and product need a rule that bookings are only for shoots in launched countries (not checked whether it exists).
- **F10 (Medium)** Germany or the Netherlands as the low-cost "open a country" proof (Amsterdam needs no translation); start US legal work in parallel; Swipecast is the NY incumbent.

## Stripe and per-region company
- **F11 (High)** Three separate questions. Stripe: with `on_behalf_of` one UK platform probably works (Sharetribe lists US and Australia as supported payout countries; only Mexico domestic-only), medium-high confidence; run the test-mode spike anyway. Currency is the real constraint (Sharetribe). A local company is driven by law and ring-fencing, not payments. Cost the per-listing-currency option before defaulting to one marketplace per region.

## Hires and outside developers
- **F12 (High)** The doc reopens B6 (ops lead), changes governance (GM, uncosted) and reopens B5 (engineer) one day after the board's answers, without saying so. Ask for triggers, not hires; drop the GM; move engineering to the risk register with a trigger (an incident review missed, or an insurer, Stripe or regulator requiring a named human). Merge Q4 into B21.

## Missing
- **F13 (High)** Freelance supply per city (agency-signed models usually exclusive); liquidity per category; market size; CAC and payback (contribution about GBP 368 per active client a year); leakage; year-by-year cash need (Fable guess GBP 0.5m-1.5m before group relief if hires are trigger-gated); dates; US trade mark clearance; fee sensitivity (each point about 9% of bookings needed, information only).
- **F14 (Safety)** Live incident cover in local hours before any non-UK launch; foreign equivalent of the private-residence rule; US state biometric laws for selfie checks (unchecked); city leads paid only on completed bookings, never on sign-ups, and kept out of approvals.

## Revised board questions
| # | Question | Recommendation |
| --- | --- | --- |
| Q1 | Accept GBP 1m FCF needs about GBP 21m bookings a year (GBP 15m-31m), a year 4-6 outcome? | Accept; CEO brings a year-by-year cash model |
| Q2 | Approve a 2027 spending ceiling rather than a total envelope? | Yes, about GBP 100k for 2027 with no hires (CEO to firm up) |
| Q3 | No foreign launch until London shows agreed evidence? | Yes: 40% of clients rebooking within 90 days plus a measured leakage rate |
| Q4 | Desk reviews (no spend) of the US (NY + California licensing) and of Germany and the Netherlands, then choose? | Yes; do not commit to New York now |
| Q5 | Agree the trigger for a paid ops and safety lead, and whether paid Felix is the route? | Earlier of reviewer load over about 5 hours a week for 4 weeks, or opening outside UK hours; B6 stands until then |

Fact request: LGDG's actual average model booking value and bookings a year.

Biggest risk: committing to New York on a legal reading that missed the statute most likely to catch us.
