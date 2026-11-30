# DRAFT v2 - International plan and the path to GBP 1m free cash flow

Status: **DRAFT v2 for the CEO, then the board.** Not a decision. Not a forecast.
Written: 30/11/2026 by the product manager for the CEO. Replaces v1
(`2026-11-30-international-plan-and-fcf-DRAFT.md`, kept for history).
Changes: every finding F1 to F14 in Fable's review (`docs/ceo/reviews/2026-11-30-international-plan-fable.md`)
applied. Fable's verdict on v1 was "agree with changes, not ready for the board".
Board direction this answers (29/11/2026, `docs/ceo/operating-file.md`): models only; rapid international
expansion to become the leading global platform for booking models; free cash flow is the key metric,
first milestone GBP 1m a year; must not need Neil to run it.

Labels used throughout: **[K]** = known (sourced or already decided, with where it comes from);
**[A]** = assumption (our estimate, to be challenged). Any number without a source is an assumption.

---

## 0. The answer in one page

1. **GBP 1m free cash flow needs about GBP 21m of model bookings a year (central case), range GBP 15m to
   GBP 31m. That is about 53,000 bookings a year (about 1,000 a week) at a GBP 400 average.** Workings:
   GBP 1.33m profit before tax plus about GBP 1.1m running costs, divided by about 11.4p kept per GBP 1 of
   model rate. Our 15% fee revenue would be about GBP 3.2m. **[A]** throughout; section 1.
2. **The spread is driven by running costs, not booking size.** What we keep per pound barely moves
   (10.4p to 12.3p across the cases). Getting costs right matters more than guessing the average booking.
3. **Most bookings abroad earn less.** A US model booked by a US client earns us about 10.6p per dollar; a
   cross-border booking 7p to 8p. With a realistic mix the central case rises to about GBP 23m (section 1.5).
4. **Cash needed before it turns positive: roughly GBP 0.5m in the central case, up to about GBP 1.2m if
   London is slow, before group tax relief** [A, low confidence]. Group relief against LGDG's profits could
   cut that by about a quarter, if the accountant confirms (section 1.6). GBP 1m free cash flow arrives
   around 2032 in the central case, year six from launch.
5. **City order:** London, then Manchester, then **Germany or the Netherlands** as the cheap proof that we
   can open a country, then **the US as one launch (New York and California together)**, which needs two
   licences and probably a US company. Paris goes last. v1 recommended New York third; that was based on
   a legal reading that missed New York's employment agency law (section 2). **Do not commit to New York
   now.**
6. **No new hires are proposed.** Board decisions B5 (no outside developers) and B6 (Neil or Felix runs
   safety review at launch) **stand**. Instead we ask the board to agree the trigger that would bring a
   paid operations and safety lead (Q5). The general manager idea from v1 is dropped.
7. **One fact we need from Neil:** LGDG's actual average model booking value and number of bookings a
   year. It is the only real-world calibration we have for the GBP 400 planning figure.

---

## 1. Unit economics to GBP 1m free cash flow

### 1.1 What "free cash flow" means here

Free cash flow = cash profit after corporation tax, less any investment spending.
- **Capital spending is near zero [A].** The product is built by AI agents and expensed.
- **Working capital helps slightly [K].** Our fee reaches us when the booking is captured, before the
  shoot (`docs/spikes/payout-deferral-feasibility.md`). But refunds and chargebacks come out of **our**
  Stripe balance [K, Stripe docs, checked 30/11/2026], so we hold a small reserve (B19).
- **Corporation tax at 25% [K, UK main rate].** GBP 1m after tax needs about **GBP 1.33m profit before
  tax**.

### 1.2 What one UK booking earns

| Line | Low (harder) | Mid | High (easier) | Known or assumption |
| --- | --- | --- | --- | --- |
| Model's rate per booking | GBP 300 | GBP 400 | GBP 600 | **[A]** GBP 400 is the planning figure in the accountant brief. Test bookings ran GBP 150 to GBP 690. No market data. **Calibrate against LGDG's own model spend** (fact request to Neil) |
| Our fee, 15% of the rate | GBP 45 | GBP 60 | GBP 90 | **[K]** board decision |
| VAT on our fee (20%), passed to HMRC | GBP 9 | GBP 12 | GBP 18 | **[K]** rate; "+ VAT" pricing agreed in B18 |
| Client's card charged | GBP 354 | GBP 472 | GBP 708 | Calculated |
| Stripe card fee on the whole charge | GBP 8.70 | GBP 9.64 | GBP 11.53 | **[K]** Stripe UK price list, checked 30/11/2026 (standard UK 1.5% + 20p, premium UK 2.8% + 20p, EEA 2.5% + 20p, international 3.15% + 20p, +2% for conversion). **[A]** the blend |
| Stripe Connect payout fee | GBP 0.85 | GBP 1.10 | GBP 1.60 | **[K]** 0.25% + 10p per payout. **[A]** one payout per booking |
| Stripe Connect active account fee | GBP 2.00 | GBP 2.00 | GBP 1.20 | **[K]** GBP 2 per paid model per month. **[A]** spread over bookings |
| Chargebacks, fraud and bad debt | GBP 1.42 | GBP 1.18 | GBP 1.06 | **[A]** 0.4% / 0.25% / 0.15% of the charge |
| **New: card fee lost on refunds** | GBP 0.70 | GBP 0.48 | GBP 0.35 | **[K]** Stripe keeps its card fee when we refund. **[A]** refund rate 8% / 5% / 3% |
| **New: GBP 20 dispute fee** | GBP 0.08 | GBP 0.05 | GBP 0.03 | **[K]** GBP 20 per dispute, Stripe UK price list (confirmed by Fable 30/11/2026). **[A]** dispute rate as chargebacks above |
| **What we keep per booking** | **GBP 31.30** | **GBP 45.50** | **GBP 74.00** | Calculated |
| **Pence per GBP 1 of model rate** | **10.4p** | **11.4p** | **12.3p** | Calculated |

**If VAT ends up coming out of the 15%** (the risk in `docs/compliance-open-items.md`), we keep about
8.0p / 8.9p / 9.9p. The board has already chosen "+ VAT" (B18), so this is a tail risk, not the plan.
**If VAT is due on the whole booking** (the agent-or-principal question), 15% does not work at all; a
risk to close with the accountant, not a case to model.

### 1.3 Running costs a year, at the point we reach GBP 1m free cash flow

Assumes 4 to 6 live cities run centrally from the UK. **These are costs at that future scale, not hires
proposed now** (section 3 sets the triggers).

| Line | Low (harder) | Mid | High (easier) | Known or assumption |
| --- | --- | --- | --- | --- |
| Operations and safety: lead, 2 to 4 reviewers across time zones, 1 to 2 support, part-time city leads | GBP 410k | GBP 380k | GBP 280k | **[A]** UK salary levels with employer costs; city leads paid on completed bookings |
| **New: senior operating manager at scale** (someone accountable for running the business day to day; not a hire proposed now) | GBP 130k | GBP 120k | GBP 0 | **[A]** Fable F2: v1 left this out of the people line. Lean case assumes the ops lead covers it |
| **New: engineer at scale** (only if the risk-register trigger in R7 fires) | GBP 100k | GBP 90k | GBP 0 | **[A]** v1 had this in the low case only |
| Identity checks and screening (Stripe Identity for every model and client, B16, including sign-ups who never book) | GBP 40k | GBP 35k | GBP 8k | **[K]** about GBP 1.25 per check (decision log 20/09/2026). **[A]** volumes, raised per Fable F2 |
| Legal: ongoing UK, plus a pack per new country | GBP 120k | GBP 70k | GBP 40k | **[A]** GBP 15k to 30k per country; Fable drafts first |
| **New: US licensing and legal** (New York and California licences, bond, US company advice) | GBP 80k | GBP 60k | GBP 0 | **[A]** Fable F2: GBP 40k to 80k in the first US year. Lean case = no US |
| Accounting and tax filings | GBP 50k | GBP 30k | GBP 20k | **[A]** |
| Insurance | GBP 30k | GBP 20k | GBP 15k | **[A]** no quote yet |
| Technology: Sharetribe, hosting, email, maps, AI tools | GBP 40k | GBP 25k | GBP 15k | **[K]** Sharetribe Live USD 259 a month per marketplace (B10). **[A]** the rest |
| Marketing and city launches | GBP 400k | GBP 250k | GBP 150k | **[A]** least certain line. Mid is about GBP 37 per active client a year, which Fable rightly calls implausibly low. **Most likely to rise:** each extra GBP 100k needs about 2,200 more bookings to pay for it |
| Contingency | GBP 50k | GBP 30k | GBP 20k | **[A]** |
| **Total running costs** | **GBP 1.45m** | **GBP 1.11m** | **GBP 0.55m** | v1 mid was GBP 0.82m |

### 1.4 What it takes to reach GBP 1m free cash flow (UK economics)

| Measure | Low (harder) | Mid | High (easier) |
| --- | --- | --- | --- |
| Profit before tax needed | GBP 1.33m | GBP 1.33m | GBP 1.33m |
| Plus running costs | GBP 1.45m | GBP 1.11m | GBP 0.55m |
| = Booking margin needed | GBP 2.78m | GBP 2.44m | GBP 1.88m |
| Pence kept per GBP 1 | 10.4p | 11.4p | 12.3p |
| **Model bookings a year (GMV)** | **GBP 26.8m** | **GBP 21.4m** | **GBP 15.3m** |
| **Bookings a year** | **89,300** | **53,600** | **25,500** |
| Bookings a week | 1,720 | 1,030 | 490 |
| Our fee revenue (15%) | GBP 4.0m | GBP 3.2m | GBP 2.3m |
| Bookings per active client a year **[A]** | 6 | 8 | 12 |
| **Active clients needed** | **14,900** | **6,700** | **2,100** |
| Bookings per active model a year **[A]** | 8 | 12 | 20 |
| **Active models needed** | **11,200** | **4,500** | **1,300** |
| If VAT comes out of the 15%: GMV | GBP 34.8m | GBP 27.3m | GBP 18.9m |

**Headline for the board: about GBP 21m central, range GBP 15m to GBP 31m, about 53,000 bookings.**
Being straight about the edges: with "+ VAT" as decided the range is GBP 15m to GBP 27m; the very worst
corner (high costs and VAT out of the fee) is about GBP 35m. GBP 31m is Fable's planning upper bound and is
a fair figure to quote.

How to read it:
- **Costs drive the range.** Each GBP 100k of running costs adds about GBP 0.9m of bookings needed.
- **Repeat booking is the biggest lever we control.** A client booking 12 times a year instead of 6 halves
  the clients we need. The threat is leakage (R1).
- **Fee sensitivity (information only, the fee is decided):** each percentage point of fee changes the
  bookings needed by about 9%.
- **Value of a client:** at the mid case one active client contributes about GBP 365 a year (8 bookings x
  GBP 45.50) before running costs. That caps what we can sensibly pay to acquire one (section 5).
- **Horizon:** Fable thought models-only UK reaches GBP 0.5m to GBP 1.2m of revenue by year three
  (estimate). The mid case needs GBP 3.2m, so **the milestone depends on international working**. It is a
  year four to six outcome, not year three. "London alone is about 40 times short in its first year" in v1
  was unsupported and is withdrawn; section 1.6 replaces it with a stated assumption.

### 1.5 International column

| Booking type | Pence kept per GBP 1 (or cents per USD 1) | GMV needed if all bookings were this type | Source |
| --- | --- | --- | --- |
| UK domestic (mid) | 11.4p | GBP 21.4m | Table 1.2 |
| US domestic (US client, US model, USD) | about 10.6c | about GBP 23m equivalent | **[A]** Fable F3; US card pricing is higher than UK and sales tax handling varies by state |
| Cross-border (client and model in different currencies or regions) | 7p to 8p | about GBP 33m | **[A]** Fable F3; international card fee plus 2% conversion |
| **Planning blend** (50% UK, 35% US domestic, 15% cross-border) | **about 10.5p** | **about GBP 23m** | **[A]** our mix guess |

Product rule that follows: **charge the client in the model's local currency** so a US booking is a USD
booking. That keeps most bookings domestic and avoids the conversion fee (section 2.3, currency).

### 1.6 Year-by-year cash need, 2027 to 2031 (first cut, rough)

Built because Fable asked for it (F13) and Q1 depends on it. **Every figure is an assumption.** Spending
in each stage only starts if the gate before it is passed. Booking margin uses 11.4p for UK-only years,
falling to about 10.9p as US and cross-border bookings arrive.

| Year | Gate to start this stage | What happens | Bookings | GMV | Booking margin | Running costs and one-offs | Cash flow before tax |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2027 | Go-live decision (board) | London invite-only, then public; Manchester late in the year. No hires (Q2 ceiling) | 1,200 | GBP 0.5m | GBP 55k | GBP 100k | **-GBP 45k** |
| 2028 | **Gate 1:** London evidence (40% of clients rebook within 90 days, leakage measured) | Paid ops lead only if the Q5 trigger fires. Germany or the Netherlands opens in the second half. US desk review and licence applications start | 5,000 | GBP 2.0m | GBP 225k | GBP 340k running + GBP 50k US set-up | **-GBP 165k** |
| 2029 | **Gate 2:** first country abroad repeats like London | US launch (New York and California together), US company, licences and bond. Second reviewer for US hours | 14,000 | GBP 5.6m | GBP 615k | GBP 830k running + GBP 40k one-off | **-GBP 255k** |
| 2030 | **Gate 3:** US bookings repeat; licences in place | 4 to 5 cities live | 30,000 | GBP 12.0m | GBP 1.31m | GBP 1.0m | **+GBP 310k** |
| 2031 | none new | 5 to 6 cities | 48,000 | GBP 19.2m | GBP 2.09m | GBP 1.1m | **+GBP 990k** (about GBP 0.75m after tax) |

Also hold a chargeback reserve (B19) of about GBP 25k from 2027 [A]; it is cash set aside, not spent.

**What the board would be putting in:**

| Case | Peak cumulative cash need (before group relief) | After group relief (if available) |
| --- | --- | --- |
| Central (table above) | **about GBP 0.5m**, reached at the end of 2029 | about GBP 0.4m |
| Slow (each gate a year late, bookings at about 60% of central) | **about GBP 1.2m**, reached around 2030 to 2031 | about GBP 0.9m |

This sits inside Fable's own estimate of GBP 0.5m to GBP 1.5m, which assumes hires are trigger-gated.
In the central case GBP 1m free cash flow after tax arrives in 2032.

**Group relief (Fable F5, accountant to confirm).** Rogue Talent's early UK losses can probably be
surrendered to LGDG, because both companies are 100% owned under Uncommon Capital. That is worth about
25p per GBP 1 of loss, if LGDG has the taxable profit to absorb it. Three conditions: (1) any new Rogue
Talent company (B21) must stay at least 75% group-owned or the relief is lost; (2) losses of a US company
are very unlikely to be usable against UK profits; (3) losses surrendered cannot also be carried forward,
so the first profitable years pay full tax. Added to the accountant brief as a question, not assumed.

---

## 2. International

### 2.1 How we judge a country

Unchanged from v1: market size for commercial and e-commerce work, whether models can be self-employed,
agency and model-pay rules, 18+ only everywhere, Stripe and currency, language, tax and platform
reporting, time zone for central safety cover. **Added after Fable:** how many freelance (not
agency-signed) models are there, because agency-signed models are usually exclusive and cannot book with us.

### 2.2 The law that changes the order

**New York - General Business Law Article 11 (Fable F6, critical).** [K, s.171 text checked by Fable
30/11/2026]
- s.171 defines an employment agency as anyone who **"for a fee, procures or attempts to procure"**
  engagements; "artist" includes models; and the fee is **not limited to one the worker pays**, so our
  client-paid 15% fee does not take us outside it.
- s.172 requires a **licence** to operate as one. The Fashion Workers Act (in force 19/06/2025) and
  Article 11 are alternatives: a business is regulated under one or the other.
- Consequences of getting it wrong: a **USD 50,000 bond**, a **private right of action** (models and
  clients can sue directly) and a **six-year limitation period**.
- **Neil's acceptance of the UK reg. 8 risk (29/11/2026) does not carry over.** That was a judgement about
  UK law that is being changed. New York would need its own board decision.

**California - Talent Agencies Act (F7).** Anyone procuring engagements for artists, models expressly
included, needs a licence; unlicensed contracts can be void [K, DIR pages, checked 30/11/2026].
Status: **licensable, cost to be priced.** Not parked.

**So New York and California are the same kind of problem:** licensable, at a cost. Treat **the US as one
launch** with two licences and, probably, a US company. **Paris is a different kind of problem:** French
law presumes a paid model is an employee (Code du travail L7123-3 and L7123-4) [K], which is structural.
It goes last.

**Milan (F8, unverified).** Models there are usually self-employed but fall under the entertainment
workers' social security fund, which puts contribution duties on the client. Needs a desk check before
any view.

**The shoot-location rule (F9, high, cheap).** Legal exposure follows **where the shoot happens and where
the model lives**, not where we are. So the product and Terms need a rule: **bookings are only for shoots
in countries we have launched, by models living in those countries.** A search of the Terms draft
(`docs/legal/drafts/terms-of-service-v2-DRAFT.md`, 30/11/2026) found no such rule. Treat as missing and
add before London goes live (a UK-only rule at launch). Product side: the shoot location at booking must
be in a launched country. Owner: PM writes the requirement; Developer builds on test; the Terms wording
goes into the legal drafts for Fable and the solicitor.

### 2.3 Recommended order

| # | Where | Why | Main blockers | Confidence |
| --- | --- | --- | --- | --- |
| 1 | **London** | Board decision; invite-only early 2027 | Legal pack, review tool, live environment | [K] decided |
| 2 | **Manchester** and other UK cities | Same law, currency, language and product | Freelance supply density | High |
| 3 | **Germany (Berlin, Hamburg) or the Netherlands (Amsterdam)**, chosen after a desk review | The low-cost proof that we can open a country: EUR, same Stripe region, one EU platform-reporting (DAC7) registration covers later EU countries. **Amsterdam needs no translation** for a business audience [A] | Germany: German language, false self-employment rules and the artists' social insurance levy [A, not checked]. Netherlands: false self-employment enforcement [A, not checked] | Medium |
| 4 | **US: New York and California together** | The largest English-speaking commercial market [A] | Article 11 licence (NY), Talent Agencies Act licence (CA), USD 50k bond, probably a US company, US tax forms, state sales tax on our fee, US biometric laws for selfie checks (F14). **Swipecast** is the established New York incumbent. Start the US legal work in parallel with step 3 so it is ready when Gate 2 is passed | Medium on the US, low on timing |
| 5 | **Sydney** | English, real market, its time zone covers UK nights | AUD (currency, section 2.4), GST on our fee, platform reporting [A] | Medium-low |
| 6 | **Milan** | Fashion capital | Italian; the client social security point (F8) | Low until desk-checked |
| 7 | **Paris** | Prestige market | Employment presumption; would need a payroll partner or licensed agency arm, a material product change | High that it goes last |

### 2.4 Stripe, currency and company: three separate questions (Fable F11)

v1 blurred these. They have different answers.

1. **Can one UK Stripe platform pay models in the US or Australia?** Probably yes. With `on_behalf_of`,
   the charge settles in the model's country; Sharetribe lists the US and Australia as supported payout
   countries, and only Mexico as domestic-only [K per Fable, checked 30/11/2026]. v1 wrongly said
   Australia was outside our route. Confidence medium-high. **CEO action, no board input needed:** a
   one-day test-mode spike on `ndstealth1-test` (Developer) creating a US and an Australian connected
   account and running a booking end to end.
2. **Currency is the real constraint.** Sharetribe allows one currency per marketplace without custom code
   [K, Sharetribe Help Center, checked 30/11/2026]. Two options: (a) one marketplace per region, or (b)
   custom code so each listing carries its own currency in one global marketplace. v1 defaulted to (a).
   **Cost option (b) first** (Developer estimate, Fable review): a brand booking in London and New York
   should not need two accounts if we can avoid it.
3. **Whether we need a local company is driven by law and ring-fencing, not payments.** The US licences may
   need a US entity; keeping a US legal claim off the UK balance sheet is a ring-fencing choice. **Folded
   into B21** (separate company), not a new board question.

### 2.5 What else the product needs per country (unchanged from v1, summarised)

Model onboarding for the country (identity and age checks with local documents, bank formats); translation
of every screen, email and legal text where needed (about 2 to 4 weeks of agent work plus a paid native
check per language [A]); local units and sizes; local legal pack and privacy law; local reporting routes
for child safety (US: NCMEC [A]); local tax on our fee and platform reporting.

---

## 3. Keeping it Neil-free without new hires now

**No new hires are proposed in this plan. B5 and B6 stand.**
- **B5 (29/11/2026):** no outside developers; Fable reviews code, starting with every flow in
  `docs/pre-launch-human-review.md` before go-live. Unchanged.
- **B6 (29/11/2026):** no contractor; Neil, or possibly Felix, is reviewer and safety lead at launch.
  Unchanged.

v1 reopened both, and added a general manager, one day after the board decided. Fable was right that it
should not have done so without saying so. v2 replaces hires with **triggers** the board can agree now:

| Role | Trigger (the earlier of) | Board question |
| --- | --- | --- |
| **Paid operations and safety lead** | Reviewer load above about 5 hours a week for 4 weeks in a row; or opening any country outside UK hours | Q5. Includes whether paying Felix is the route |
| **Engineer** | Moved to the risk register (R7): an incident review missed; or an insurer, Stripe or a regulator requires a named human | None now; the CEO reports if it fires |
| **General manager** | Dropped. The running-cost model carries a senior manager at scale (table 1.3) but nothing is proposed | None |

Operating shape at scale (for information): one central UK safety and support team running every city
remotely, part-time city leads for supply and demand, local counsel and accountants paid per piece of work,
the AI team for product and drafting, Neil on the board and the reserved matters only. Still not Neil-free:
Neil is the named accountable person for online safety (B25) until a paid lead exists.

---

## 4. Safety before any non-UK launch (Fable F14)

Each of these is a precondition, not a nice-to-have:
1. **Live incident cover in the country's local hours** before it opens. UK-hours cover by Neil or Felix
   does not cover New York evenings. This is also half of the Q5 trigger.
2. **A local equivalent of the private-residence rule** (B25 item 3: model opts in, only ID-verified
   companies, "who will be present", companion allowed), checked against local law.
3. **US state biometric privacy laws for selfie checks** (Stripe Identity takes a selfie). Unchecked;
   Illinois-style laws can carry per-person damages. Desk check in the US review.
4. **City leads are paid only on completed bookings, never on sign-ups, and have no part in approvals.**
   Paying for sign-ups rewards pushing people through the safety gate.

**Human review flag.** Every country launch changes safety-critical flows (identity checks with new
documents, payments in a new currency, safety reporting routes, personal data under new law). Each must go
through the pre-launch review in `docs/pre-launch-human-review.md` (by Fable, per B5) before real users in
that country. No country skips it.

---

## 5. Missing and next work (Fable F13)

| Item | Why it matters | Owner | When |
| --- | --- | --- | --- |
| **LGDG booking data** (average model booking value, bookings a year) | Only real calibration for GBP 400 | Neil (fact request) | Next board pack |
| **Freelance supply per city** | Agency-signed models are usually exclusive; our market is freelancers only | PM desk research | Before Gate 1 |
| **Liquidity per category** (e-commerce, campaign, fit, etc.) | A city can be "live" but empty in the category a client needs | PM, from London data | From first bookings |
| **Market size per city** | Not checked in v1 or v2 | PM desk research | Before the first-abroad choice |
| **Acquisition cost and payback** | Contribution is about GBP 365 per active client a year; we need acquisition cost well under that | CEO with live data | From London public launch |
| **Leakage rate** | The biggest threat to repeat bookings; part of Gate 1 | Developer builds the measure; CEO reports | Before London public launch |
| **Year-by-year cash model** | First cut in 1.6; needs a proper version and Fable's review | PM, then Fable | Before Q1 is finalised |
| **Dates** for each gate | v2 gives years only | CEO | After Q1 to Q4 |
| **US trade mark clearance** for "Rogue Talent" | A clash could force a US rename | Fable desk check | With the US desk review |
| **Shoot-location rule** (F9) | Legal exposure follows the shoot | PM requirement, Developer, legal drafts | Before London go-live |
| **Stripe test-mode spike** (2.4) | Settles question 1 | Developer, CEO sign-off | December 2026 |
| **Per-listing currency estimate** (2.4) | Decides one marketplace or several | Developer, Fable review | Before the first-abroad choice |
| **Group relief question** to the accountant | Up to a quarter off the cash need | CEO adds to accountant brief | Next accountant contact |
| **Fee sensitivity** | Information only: each point is about 9% of bookings needed | Done (1.4) | n/a |

---

## 6. Key risks

| # | Risk | Effect | Mitigation |
| --- | --- | --- | --- |
| R1 | **Leakage** | Fewer repeat bookings | Protections only on platform; one-click rebooking; measure leakage as part of Gate 1 |
| R2 | **Thin demand** (Swipecast, Ubooker, Newbook, Contact have not broken out in a decade) | Milestone moves out | LGDG brands as anchor clients; no foreign spend before Gate 1 |
| R3 | **Licensing abroad**: New York Article 11, California Talent Agencies Act, Paris employment presumption | Unlicensed contracts void, bond claims, private lawsuits | US desk review before any commitment; licences before launch; shoot-location rule |
| R4 | **VAT** treatment | Margin falls about a fifth, or the model fails | "+ VAT" (B18); accountant confirms agent status |
| R5 | **Currency set-up** | Several marketplaces and accounts per region | Cost per-listing currency first; Stripe spike |
| R6 | **One company carries every venture's risk** (B21) | A US claim hits Uncommon Enterprises' whole balance sheet | Decide structure under B21 before public launch; keep 75%+ group-owned for relief |
| R7 | **No human engineer** while taking real money in several countries | Payments or data bug with no one to own it | Fable reviews (B5). **Trigger for an engineer:** an incident review missed, or an insurer, Stripe or regulator requires a named human |
| R8 | **Safety incident abroad** | Could end the business | Section 4 preconditions; 18+ ID checks (B16, B17) |
| R9 | **Sharetribe dependence** | Higher costs or rebuild | Track API credits; price higher tiers before country two |
| R10 | **Marketing under-costed** | Bookings needed rise about GBP 0.9m per extra GBP 100k | Measure acquisition cost in London before setting abroad budgets |

---

## 7. Questions for the board (each answerable in a minute)

| # | Question | Recommendation |
| --- | --- | --- |
| **Q1** | Do you accept that GBP 1m free cash flow needs about GBP 21m of model bookings a year (range GBP 15m to GBP 31m), a year four to six outcome? | **Accept.** The CEO brings an advisor-reviewed year-by-year cash model (first cut in 1.6: about GBP 0.5m central, up to GBP 1.2m slow, before group relief) |
| **Q2** | Do you approve a spending ceiling for 2027, rather than a total investment envelope? | **Yes: about GBP 100k for 2027, with no hires.** The CEO firms up the figure |
| **Q3** | No foreign launch until London shows evidence we agree now? | **Yes: 40% of clients rebooking within 90 days, plus a measured leakage rate** |
| **Q4** | Approve no-spend desk reviews of the US (New York and California licensing) and of Germany and the Netherlands, then choose the first country abroad? | **Yes. Do not commit to New York now** |
| **Q5** | Agree the trigger for a paid operations and safety lead, and whether paying Felix is the route? | **Trigger: the earlier of reviewer load above about 5 hours a week for 4 weeks, or opening outside UK hours. B6 stands until then.** Felix question: the CEO recommends yes in principle, terms to the board when the trigger fires |

**Fact request (not a decision):** LGDG's actual average model booking value and bookings a year.

Company structure is not a separate question: it is folded into **B21** (decide before public launch).

---

## Sources (checked 30/11/2026)

- Stripe UK pricing, including the GBP 20 dispute fee: https://stripe.com/gb/pricing
- Stripe UK Connect pricing: https://stripe.com/gb/connect/pricing
- Stripe, Connect cross-border payouts: https://docs.stripe.com/connect/cross-border-payouts
- Stripe, how charges work in Connect: https://docs.stripe.com/connect/charges
- Sharetribe, how currency works: https://www.sharetribe.com/help/en/articles/9003440-how-currency-works
- New York General Business Law Article 11, s.171 and s.172 (text checked by Fable):
  https://www.nysenate.gov/legislation/laws/GBS/171 and https://www.nysenate.gov/legislation/laws/GBS/172
- New York Fashion Workers Act: https://dol.ny.gov/fashion
- California Talent Agency licence: https://dir.ca.gov/dlse/Talent_Agency_License.html
- French Labour Code L7123-3 and L7123-4: https://code.travail.gouv.fr/code-du-travail/l7123-4
- Internal: `docs/ceo/reviews/2026-11-30-international-plan-fable.md`, `docs/ceo/operating-file.md`
  (B5, B6, B10, B16 to B19, B21, B25), `docs/ceo/packs/accountant-brief.md`,
  `docs/compliance-open-items.md`, `docs/spikes/payout-deferral-feasibility.md`,
  `docs/legal/drafts/terms-of-service-v2-DRAFT.md`.

Not checked (flagged [A] above): German, Dutch and Italian self-employment and social security rules; US
state sales tax on platform fees; US biometric laws; Australian GST and platform reporting; market size
and freelance supply per city; US trade mark clearance; whether group relief applies.
