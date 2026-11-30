**Superseded by v2** (`2026-11-30-international-plan-and-fcf-v2-DRAFT.md`, 30/11/2026). Kept for history.

# DRAFT - International plan and the path to GBP 1m free cash flow

Status: **DRAFT for advisor (Fable) review, then the board.** Not a decision. Not a forecast.
Written: 30/11/2026 by the product manager for the CEO. Web facts checked 30/11/2026.
Board direction this answers (29/11/2026, `docs/ceo/operating-file.md`): models only; rapid international
expansion to become the leading global platform for booking models; free cash flow is the key metric,
first milestone GBP 1m a year; must not need Neil to run it.

Labels used throughout: **[K]** = known (sourced or already decided, with where it comes from);
**[A]** = assumption (our estimate, to be challenged).

---

## 0. The answer in one page

1. **GBP 1m free cash flow needs roughly GBP 15m to GBP 24m of model bookings a year, central case about
   GBP 19m.** That is about 47,000 bookings a year (about 900 a week) at a GBP 400 average, from roughly
   5,800 active clients and 3,900 active models. Revenue (our 15% fee) is about GBP 2.8m in the central case.
   This is a much more reachable target than the old GBP 10m revenue goal (which needed about GBP 67m of
   bookings), but it is still around 40 times what one invite-only London launch will do in its first year.
   **[A]** throughout; workings in section 1.
2. **Each booking keeps about 11 to 12 pence of every pound of the model's rate** after Stripe costs and
   losses, if the fee is priced as "15% + VAT". If VAT has to come out of the 15%, that drops to about
   9 pence and the bookings needed go up by about a quarter. **Price as "+ VAT" (board item B18).**
3. **London alone will not get there.** No single city plausibly gives 47,000 bookings a year to a new
   platform. The milestone needs London plus at least 3 or 4 more cities at scale.
4. **Recommended order:** London, then Manchester (same law, currency and product, so nearly free), then
   **New York** as the first international city, then **Berlin**, then Amsterdam and Sydney. **Paris, Milan
   and Los Angeles go last**, not because the markets are small but because local law there treats model
   booking as employment or licensed agency work, which breaks our "model is self-employed, keeps 100%"
   structure. Confidence: medium on the order, high on putting Paris and LA last.
5. **The product is close to multi-country ready but not there.** The big open technical question is
   whether one UK Stripe platform can take payments for models in the US and Australia, or whether we need a
   separate marketplace (and probably a separate company) per region. Stripe's own documents point both
   ways (section 2.3). A one-day test-mode check settles it and should happen before we commit to New York.
6. **Neil-free means paid people, and they are the biggest cost line.** One central operations and safety
   team in the UK running every city remotely, a part-time local city lead per city for growth, and no
   local offices. The first hire (an operations and trust and safety lead, replacing Neil or Felix) should
   happen before public launch, not after (section 3).
7. **The questions for the board** are in section 5: how much cash the board will put in before free cash
   flow turns positive, the city order, the first two hires, and the company structure abroad.

---

## 1. Unit economics to GBP 1m free cash flow

### 1.1 What "free cash flow" means here

Free cash flow = cash profit after corporation tax, less any investment spending. For us:
- **Capital spending is near zero [A].** The product is built by AI agents and expensed; no offices, no kit.
- **Working capital helps us slightly [K].** The client's money sits in the model's own Stripe account
  (destination charges with `on_behalf_of`, `docs/spikes/payout-deferral-feasibility.md`); our fee reaches
  us when the booking is captured, before the shoot. But refunds and chargebacks are taken from **our**
  Stripe balance [K, Stripe docs "Understand how charges work in a Connect integration", checked
  30/11/2026], so we need a small cash reserve (board item B19).
- **Corporation tax at 25% [K, UK main rate].** So GBP 1m free cash flow needs about **GBP 1.33m profit
  before tax**. Early losses carried forward would lower the tax bill in the first profitable year, so this
  slightly overstates what is needed the first time we cross the line.

### 1.2 What one booking earns (per booking)

| Line | Low (harder) | Mid | High (easier) | Known or assumption |
| --- | --- | --- | --- | --- |
| Model's rate per booking (can be several days) | GBP 300 | GBP 400 | GBP 600 | **[A]** GBP 400 is the planning figure already used in the accountant brief (`docs/ceo/packs/accountant-brief.md`: "An average booking of about £400"). Test bookings ran GBP 150 to GBP 690. We have **no market data**; this is the single most important number to test with live bookings |
| Our fee, 15% of the rate | GBP 45 | GBP 60 | GBP 90 | **[K]** board decision; client pays it, model keeps 100% |
| VAT on our fee (20%), collected and paid to HMRC | GBP 9 | GBP 12 | GBP 18 | **[K]** rate; **[A]** that we price "+ VAT" (B18, not yet decided). Passes through us; business clients reclaim it |
| What the client's card is charged | GBP 354 | GBP 472 | GBP 708 | Calculated |
| Stripe card fee on the whole charge | GBP 8.70 (2.4% + 20p) | GBP 9.64 (2.0% + 20p) | GBP 11.53 (1.6% + 20p) | **[K]** Stripe UK price list, checked 30/11/2026: standard UK cards 1.5% + 20p, premium UK cards 2.8% + 20p, EEA cards 2.5% + 20p, international cards 3.15% + 20p, plus 2% if currency conversion is needed. We pay these, not the model (Terms draft, `docs/legal/drafts/terms-of-service-v2-DRAFT.md`). **[A]** the blend: business clients use more premium and company cards |
| Stripe Connect payout fee | GBP 0.85 | GBP 1.10 | GBP 1.60 | **[K]** Stripe UK Connect pricing, checked 30/11/2026: where the platform handles pricing (our case, Custom accounts via Sharetribe), 0.25% + 10p per payout. **[A]** one payout per booking |
| Stripe Connect active account fee | GBP 2.00 | GBP 2.00 | GBP 1.20 | **[K]** GBP 2 per model per month in which they are paid. **[A]** spread over each model's bookings |
| Chargebacks, fraud and bad debt | GBP 1.42 (0.4%) | GBP 1.18 (0.25%) | GBP 1.06 (0.15%) | **[A]** no data yet. The advisor's example: one fraudulent GBP 460 booking paid out costs about eight bookings' margin |
| **What we keep per booking** | **GBP 32** | **GBP 46** | **GBP 75** | Calculated |
| **As pence per GBP 1 of model rate** | **10.7p** | **11.5p** | **12.4p** | Calculated |

**If VAT has to come out of the 15% instead of on top** (the "VAT-inclusive" outcome in
`docs/compliance-open-items.md`), we keep 12.5% of the rate before costs, and what we keep per booking drops
to about GBP 25 / GBP 36 / GBP 60. Bookings needed rise by about 25% to 30% (table 1.4).

**If the VAT agent-or-principal question goes the wrong way** (VAT due on the whole booking, not just our
fee), the model does not work at 15% at all. Fable rates "agent" as medium-high confidence
(`docs/ceo/advisor-2026-11-29-legal-accounting.md`). This is a risk to close, not a case to model.

### 1.3 Running costs a year, at the point we reach GBP 1m free cash flow

Assumes about 4 to 6 live cities, run centrally from the UK (section 3).

| Line | Low (harder) | Mid | High (easier) | Known or assumption |
| --- | --- | --- | --- | --- |
| People: operations and trust and safety lead, 2 to 4 safety and review staff across time zones, 1 to 2 support, part-time city leads; all with employer costs | GBP 520k | GBP 380k | GBP 280k | **[A]** UK salary levels; city leads part-paid on commission. Low case includes one in-house engineer (see risk R7) |
| Safety checks (Stripe Identity for every model and client, B16) and screening tools | GBP 20k | GBP 12k | GBP 8k | **[K]** about GBP 1.25 per check (decision log 20/09/2026). **[A]** volumes |
| Legal: ongoing UK, plus a legal pack per new country | GBP 120k | GBP 70k | GBP 40k | **[A]** GBP 15k to 30k per country for local review of Terms, model agreement, privacy and employment-status advice. Fable drafts first to keep this down (board 29/11/2026) |
| Accounting and tax filings (VAT, platform reporting in each country, US forms) | GBP 50k | GBP 30k | GBP 20k | **[A]** |
| Insurance (public liability, professional indemnity, cyber; NY requires clients to hold cover too) | GBP 30k | GBP 20k | GBP 15k | **[A]** no quote yet |
| Technology: Sharetribe, hosting, email, maps, AI tools | GBP 40k | GBP 25k | GBP 15k | **[K]** Sharetribe Live USD 259 a month (about GBP 2.5k a year **[A]** at USD 1 = GBP 0.79) per marketplace (B10). **[A]** a higher Sharetribe tier or more API credits at volume; several marketplaces if we go one per region |
| Marketing and city launches | GBP 400k | GBP 250k | GBP 150k | **[A]** the least certain line. Model-to-client referral ("invite your client") should do most of the work; paid spend tops it up |
| Contingency | GBP 50k | GBP 30k | GBP 20k | **[A]** |
| **Total running costs** | **GBP 1.23m** | **GBP 0.82m** | **GBP 0.55m** | |

### 1.4 What it takes to reach GBP 1m free cash flow

| Measure | Low (harder) | Mid | High (easier) |
| --- | --- | --- | --- |
| Profit before tax needed | GBP 1.33m | GBP 1.33m | GBP 1.33m |
| Plus running costs | GBP 1.23m | GBP 0.82m | GBP 0.55m |
| = Booking margin needed | GBP 2.56m | GBP 2.15m | GBP 1.88m |
| **Bookings a year** | **80,000** | **46,700** | **25,200** |
| Bookings a week | 1,540 | 900 | 490 |
| **Model bookings (GMV, model rates)** | **GBP 24.0m** | **GBP 18.7m** | **GBP 15.1m** |
| What clients spend incl. our fee (ex VAT) | GBP 27.6m | GBP 21.5m | GBP 17.4m |
| Our fee revenue (15%) | GBP 3.6m | GBP 2.8m | GBP 2.3m |
| Bookings per active client a year **[A]** | 6 | 8 | 12 |
| **Active clients needed** | **13,300** | **5,800** | **2,100** |
| Bookings per active model a year through us **[A]** | 8 | 12 | 20 |
| **Active models needed** | **10,000** | **3,900** | **1,300** |
| If VAT comes out of the 15%: bookings a year | 103,400 | 59,200 | 31,400 |
| If VAT comes out of the 15%: GMV | GBP 31.0m | GBP 23.7m | GBP 18.8m |

How to read it:
- **The mid case is the planning case.** The gap between low and high is mostly average booking value and
  how often clients come back. Both are unknown until we have live data.
- **Repeat booking matters more than anything we can control in the product.** A client who books 12 times
  a year through us instead of 6 halves the number of clients we need. The biggest threat to that is
  leakage: a client books a model once through us, then books them directly to avoid the fee.
- **Sense check against the advisor.** Fable thought models-only in the UK reaches GBP 0.5m to 1.2m of
  revenue by year three (estimate). The mid case needs GBP 2.8m. So **the milestone depends on
  international working**; it is not a three-year UK outcome. A realistic horizon is year four to six
  **[A]**, which is the board's call to accept or push on (question Q1).
- **Losses before then.** Running costs build ahead of bookings. Until the advisor has stress-tested this,
  assume a cumulative cash need **in the order of GBP 1m to GBP 2m** before free cash flow turns positive
  **[A, low confidence]**. A year-by-year model is the next piece of work if the board wants it.

---

## 2. International

### 2.1 How we judge a city

| Criterion | Why it matters |
| --- | --- |
| Size of the commercial and e-commerce model market | Our clients are brands shooting product and campaign images, not catwalk. E-commerce hubs matter more than fashion-week prestige |
| Can models be self-employed there? | Our structure only works if the model contracts with the client as a self-employed person and we are a booking platform, not an employer or a licensed agency |
| Agency and model-pay rules | Some places license anyone who "procures" work for a model, or cap commission, or put duties on clients |
| Age and child rules | We are 18+ everywhere. Keeping that global rule means we avoid every country's child-performer licensing regime |
| Stripe support and currency | Stripe must support the model's country, and the client should be charged in local currency to avoid the 2% conversion fee |
| Language | Each new language means translating every screen, email and legal text |
| Tax and platform reporting | VAT or sales tax on our fee, and the rules that make platforms report what sellers earn (the UK rules, the EU's DAC7, US tax forms, Australia's reporting regime) |
| Distance and time zone | Affects whether the UK central team can cover safety and support |

### 2.2 Recommended order

| # | City | Why here | Main blockers | Confidence |
| --- | --- | --- | --- | --- |
| 1 | **London** | Board decision. Invite-only early 2027 | Legal pack, review tool, live environment (operating file critical path) | [K] decided |
| 2 | **Manchester** (then other UK cities) | Same law, currency, language and product. Advisor's suggested second city. Proves we can open a city without new build | Supply density only | High |
| 3 | **New York** | Largest English-speaking commercial and e-commerce model market [A]. New York's Fashion Workers Act (in force 19/06/2025) caps agency commission at 20% and imposes duties on agencies, so a "model keeps 100%" pitch should land well | We may count as a "model management company" under the Act, which would mean registering and taking on duties of good faith [K that the Act exists and its main rules, NY Department of Labor pages, checked 30/11/2026; **[A]** whether it catches us]. Clients booking in New York must carry liability insurance covering models, allow a representative, and pay 1.5 times the hourly rate after 8 hours [K, same source]. Needs USD, US tax forms for models, sales tax check on our fee, and probably a US company (2.3) | Medium |
| 4 | **Berlin** (with Hamburg) | Germany is a large e-commerce photography market [A]. EUR, same Stripe region as the UK for payouts [K]. Business English is common [A] | German language for consumer and model-facing text. False self-employment rules [A, not checked]. Whether the artists' social insurance levy applies to model fees [A, not checked]. EU platform reporting (DAC7) registration in one EU country [K that DAC7 exists] | Medium |
| 5 | **Amsterdam** | E-commerce production hub, English widely used [A]. EUR | Dutch false self-employment enforcement [A, not checked]. DAC7 | Low-medium |
| 6 | **Sydney** | English, a real commercial market, opposite time zone from the UK lets the safety team cover nights [A] | Australia is **outside** Stripe's cross-border payout regions (US, UK, EEA, Canada, Switzerland) [K, Stripe "Connect cross-border payouts", checked 30/11/2026], so it probably needs its own platform account or an `on_behalf_of` route we have not tested. AUD. 10% GST on our fee [A]. Australia's platform reporting regime [A] | Medium-low |
| 7 | **Milan** | A fashion capital | Italian language. We found no clear source on whether models are treated as self-employed or need a licensed agency [K: not found, 30/11/2026]. Needs Italian legal advice before any decision | Low |
| 8 | **Los Angeles** | Large market | California's Talent Agencies Act requires a licence for anyone "procuring" engagements for artists, and its scope expressly includes models; unlicensed contracts can be void [K, California DIR pages, checked 30/11/2026]. Whether a self-serve platform "procures" is untested [A]. California's worker classification law adds risk [A] | Low |
| 9 | **Paris** | The prestige fashion market | French labour law presumes that any contract to obtain a model's services for pay **is an employment contract** (Code du travail L7123-3), and the presumption holds even if the model keeps full freedom in how they work (L7123-4) [K, Legifrance and French law commentary, checked 30/11/2026]. Model agencies there need a licence. Our structure does not fit; Paris would need a payroll partner or a licensed agency arm, which is a material change to the product | High that it goes last |

**Alternative worth the board's view:** Berlin before New York. Berlin is cheaper and quicker to open
(same Stripe region, no new company, EU-wide DAC7 registration once covers later EU cities), but the
prize is smaller and it needs German. New York is the bigger prize and English, but needs a US company,
US tax and the Fashion Workers Act answered. I lean New York because the board's aim is to be the global
leader and New York is where that is won; I would run Fable's legal desk review on both and decide on the
result (question Q2).

### 2.3 What the product needs per country

| Area | What is true today | What each new country needs |
| --- | --- | --- |
| **Currency** | One marketplace currency (GBP). Sharetribe: "only one currency can be used across the marketplace at a time" without custom code; listings in an old currency cannot be bought after a switch [K, Sharetribe Help Center "How currency works", checked 30/11/2026] | Either (a) one marketplace per region, each with its own currency, or (b) custom code so listings carry their own currency in one global marketplace. **[A] recommend (a)** as the default: simpler, keeps each region's legal and tax set-up separate, and our config-as-code lets agents copy a marketplace. Downside: a brand booking in London and New York needs two accounts |
| **Payments** | UK Stripe platform; destination charges with `on_behalf_of`; Custom connected accounts; GBP | Stripe says that with `on_behalf_of` the charge settles in the model's country using that country's fees, and that platform and model must be in the same region "unless using `on_behalf_of`"; but its cross-border payouts product only supports destination charges **without** `on_behalf_of` [K, both Stripe docs pages, checked 30/11/2026]. So it is **unclear** whether our exact set-up works for a US or Australian model from a UK platform. **Action: a one-day test-mode spike on `ndstealth1-test` before committing to New York.** If it fails, each region needs its own Stripe platform account and probably its own company |
| **Model onboarding** | Template already lists Stripe countries and bank formats (`src/config/configStripe.js`) | Turn on the country, check identity and age checks work with that country's documents, local bank formats |
| **Language** | English only; we have rewritten most of `en.json` | Translate every screen, every email we send from our server and every legal text. The template ships German, French and Spanish base files, but they do not include our changes. **[A]** about 2 to 4 weeks of agent work plus a paid native-speaker check per language |
| **Units and sizes** | UK units in model attributes | Height in feet and inches for the US; EU and US clothing and shoe sizes; searchable filters per region |
| **Legal pack** | UK Terms, privacy, model agreement, licence, Online Safety Act assessments (drafts) | Local review of Terms and model agreement; local privacy law (US state laws; GDPR is already covered for the EU); employment-status advice; local safety reporting routes (in the US, child abuse material reports go to NCMEC [A], not the NCA) |
| **Tax** | UK VAT on our fee (B18 open); UK platform reporting rules | EU: VAT on our fee and DAC7 registration in one EU country. US: sales tax on our fee varies by state [A]; tax forms for models (Stripe offers this for Connect [A]). Australia: GST and its platform reporting regime [A] |
| **Safety and support cover** | Neil or Felix, UK hours | Cover in the city's hours (section 3) |

---

## 3. Keeping it Neil-free

**Recommended operating model: one central team, many cities, no local offices.**

| Role | Where | What they do | When |
| --- | --- | --- | --- |
| **Operations and trust and safety lead** (paid) | UK, central | Owns approvals, safety cases, disputes, the reviewer team, and the Online Safety Act duties. Replaces Neil and Felix as safety lead | **Before public launch in London** [A, recommended]. Today the board has decided Neil or Felix does this at launch (B6); that is fine for invite-only, but it is the single biggest obstacle to Neil-free |
| **Reviewers and support** (paid, part-time or contract) | Remote, spread across time zones | Approve models and clients, run the 18+ and ID checks, answer support. One UK and one US or Australia-based reviewer gives near round-the-clock cover | Add one per 2 to 3 cities [A] |
| **City lead** (part-time, partly commission) | In each city | Recruits models, signs up brands and photographers, runs a launch event. No safety decisions | From each city's launch |
| **General manager** (paid) | UK | Runs the business day to day against the plan; the board's counterpart. Claude CEO and agents support them | Before the first international city [A] |
| **AI agents** (Claude CEO and team) | n/a | Product, engineering, copy, translation drafts, outreach drafts, reporting, first-pass legal drafting with Fable | Now |
| **Local counsel and accountants** | Per country | Paid per piece of work, not retained | Before each country launch |
| **Neil** | Board | Monthly board, the reserved matters (money, going live, legal, safety policy, irreversible actions) | Always |

Why this shape: safety review is mostly checking documents and photos on screen, which does not need
someone in the city. What does need local presence is supply and demand building, which a part-time city
lead does better than ads. Keeping one central safety team also means one policy, one audit trail, and one
person accountable under the Online Safety Act.

What is still not Neil-free after this plan: the reserved matters (by design), and **the accountable
person for online safety** while Neil holds that role (B25). That role should move to the operations and
trust and safety lead once hired.

---

## 4. Key risks

| # | Risk | Effect on the plan | Mitigation |
| --- | --- | --- | --- |
| R1 | **Leakage**: clients book a model directly after the first booking | Fewer repeat bookings; table 1.4 shows this is the biggest lever | Safety, contract, licence and payment protection only apply on platform; make rebooking one click; track repeat rate from day one |
| R2 | **Thin demand**: comparables (Swipecast, Ubooker, Newbook, Contact) have not broken out in a decade (advisor, 29/11/2026) | The milestone moves out or never arrives | LGDG brands as anchor clients; prove repeat rate in London before spending on a second country |
| R3 | **Legal classification abroad**: employment presumption (France), agency licensing (California), model management rules (New York) | A city is blocked, or we take on employer or agency duties | Order cities by legal fit; Fable desk review, then a short local legal check, before each launch |
| R4 | **VAT**: fee priced VAT-inclusive, or VAT due on the whole booking | Margin falls by about a fifth, or the model fails | Price "+ VAT" (B18); accountant confirms agent status |
| R5 | **Payments structure abroad**: our Stripe set-up may not work for non-European models | New company and Stripe platform per region; slower expansion | Test-mode spike before New York |
| R6 | **One company carries every venture's risk** (Fable dissent, B21) | A safety claim or chargeback run in one country hits Uncommon Enterprises' whole balance sheet | Decide the company structure before public launch and before the first foreign city |
| R7 | **No human engineer** while we take real money in several countries (board: no outside developers) | A payments or data bug at scale with no one to own it | Revisit before the second country; low case already costs one in |
| R8 | **Safety incident** (a minor or a coerced person gets through) | Reputational and legal damage that could end the business | 18+ ID check for models and clients (B16, B17); paid safety lead before public launch |
| R9 | **Sharetribe dependence**: cost or limits at scale, one currency per marketplace | Higher costs or a rebuild later | Track API credit use; price the higher tiers before country two |

## 5. Questions for the board (with the recommendation)

- **Q1. Investment envelope and horizon.** Accept that GBP 1m free cash flow needs about GBP 19m of model
  bookings a year (range GBP 15m to GBP 24m), is a year-four-to-six outcome rather than year three, and
  needs a cumulative investment in the order of GBP 1m to GBP 2m before it turns positive?
  **Recommendation:** accept the shape, and ask for a year-by-year cash model (advisor-reviewed) before
  committing to a figure. Set a gate: no second country until London shows a repeat rate we agree now
  (suggest at least 40% of clients booking again within 90 days [A]).
- **Q2. City order.** Approve London, Manchester, then **New York** as the first international city, with
  Berlin as the fallback, and Paris, Milan and Los Angeles parked until the law is answered.
  **Recommendation:** yes, with Fable's legal desk review of New York and Berlin first.
- **Q3. The first two hires.** Approve a paid operations and trust and safety lead before public launch,
  and a general manager before the first international city. **Recommendation:** yes. Without them the
  business cannot run without Neil, which the board has said it must.
- **Q4. Company structure abroad.** Decide with B21: a dedicated Rogue Talent company in the UK before
  public launch, and a local company (for example a US company) where payments or law require it.
  **Recommendation:** yes to a dedicated UK company before public launch; decide the US company after the
  payments spike.
- **Q5. Engineering at scale.** Revisit "no outside developers" before taking real money in a second
  country. **Recommendation:** keep Fable reviews for London; budget one engineer from country two.

---

## Sources (checked 30/11/2026)

- Stripe UK pricing: https://stripe.com/gb/pricing
- Stripe UK Connect pricing: https://stripe.com/gb/connect/pricing
- Stripe, Connect cross-border payouts: https://docs.stripe.com/connect/cross-border-payouts
- Stripe, how charges work in Connect (incl. `on_behalf_of`): https://docs.stripe.com/connect/charges
- Sharetribe, how currency works: https://www.sharetribe.com/help/en/articles/9003440-how-currency-works
- New York State Fashion Workers Act: https://dol.ny.gov/fashion and
  https://dol.ny.gov/responsibilities-fashion-management-and-clients
- California Talent Agency licence: https://dir.ca.gov/dlse/Talent_Agency_License.html
- French Labour Code L7123-3 and L7123-4 (presumption of employment for models):
  https://french-business-law.com/french-legislation/legiscta000006189961-legiscta000006195974-subsection-3-employment-contract
  and https://code.travail.gouv.fr/code-du-travail/l7123-4
- Internal: `docs/ceo/operating-file.md`, `docs/ceo/advisor-2026-11-29-launch-and-gtm.md`,
  `docs/ceo/advisor-2026-11-29-legal-accounting.md`, `docs/ceo/packs/accountant-brief.md`,
  `docs/compliance-open-items.md`, `docs/spikes/payout-deferral-feasibility.md`,
  `docs/team-decision-log.md` (Stripe Identity cost).

Not checked (flagged [A] above): German, Dutch and Italian self-employment rules; Germany's artists' social
insurance levy; US state sales tax on platform fees; Australia's GST and platform reporting details; model
market sizes per city. These are for Fable's review pass.
