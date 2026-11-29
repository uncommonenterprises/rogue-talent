# Fable-first legal and accounting pass (29/11/2026)

Commissioned under the board decision of 29/11/2026: legal and accounting questions go to Fable
before any outside brief. Advisor agent (Fable). This is AI advice. Fable is not insured and cannot
be sued. Points it marked "from memory" were not re-checked against sources (Conduct Regulations
16-22, cookie rule changes, payment services, foreign regimes).

**Verdict:** most of both briefs can be settled in-house.
- **Professional still needed:**
  - L12 (employment agency status), in full;
  - a light-touch wording review of the licence (L1/L2) and the Terms of Service;
  - the accountant, for one VAT confirmation and one narrow PAYE reporting question.
- **Biggest risk:** L12. Rogue Talent is more likely than not an "employment agency" under the
  Employment Agencies Act 1973.
  - The draft Terms say the opposite.
  - Contraventions are criminal offences, and prohibition orders attach to the person (Neil as director).

## Solicitor list - answers

| # | Fable's answer (summary) | Confidence | Professional? |
| --- | --- | --- | --- |
| L1 | v3 licence enforceable B2B but has five defects. (1) Wrong object: the model owns no copyright and the UK has no image right, so reframe clause 2 as a release plus usage permission (performers' consents for video). (2) The portfolio right (2A) must be granted or procured by the client, for images it released. (3) "Booking fee" in clause 3 and the Schedule clashes with our 15%; use "the Model's rate". (4) The clause 10 cap limits deepfake or porn misuse claims to one day's rate; carve out 2A, 5, 5A and injunctions. (5) Moral rights waiver: keep only as a performers' waiver "so far as any exist". Consumer Rights Act doesn't protect a model working in her trade; the buyout is commercial risk, not an enforceability risk. Client should rely on contract or legitimate interests, not consent; "irrevocable" can't remove UK GDPR rights. Clickwrap valid if text shown first; model should tick a box at acceptance | Medium-high | Light-touch review of v4 |
| L2 | Summary boxes match v3; the in-app full text is the old draft and contradicts them (misrepresentation risk today). Replace with v4; fix "booking fee" in `StripePaymentForm.licenceTermsBody` | High | Covered by L1 |
| L3 | Build task: store version id, timestamp and user id for both parties per transaction and for Terms acceptance; archive every version | High | No |
| L4 | Draftable in-house. Terms fixes: delete "escrow" (say held by Stripe in the model's Stripe account until released); fix the nil liability cap (unlikely to pass UCTA reasonableness); business-clients-only warranty; chargeback recovery rights; assignment to a group company; our dispute decision governs the platform payment only; delete "we do not act as an agency". Privacy: name the controller, correct the DOB and ID statements, add safety review and law-enforcement sharing, real retention periods (5 years for platform-reporting records). Cookies: launch with no non-essential cookies (cookieless analytics), so no banner; self-host fonts. DPAs: accept the processors' standard DPAs | Medium-high | Light-touch on Terms only |
| L5 | No UK law requires age verification here; the approach is proportionate. Weak points: model Stripe Connect checks are often a database match, so put models through Stripe Identity (document plus selfie); tick-box-only accounts must see no other user's content and no messaging (L13). Write a DPIA | Medium-high | No |
| L6 | Removing the ethnicity filter is right (special category data; Equality Act 2010 risk). Keep the profile field optional with its own explicit-consent tick; keep it out of keyword search | Medium-high | No |
| L7 | `SearchPage.trustLine` ("reviewed by our team and ID verified") is untrue until RT-FB-03 is live, and "ID verified" overstates a database match. Say exactly what was checked; say on the Safety page we do not run criminal record checks | High | No |
| L8 | One-page undertaking drafted in-house (purpose limitation, no off-platform contact, no copying, return on exit, act on instructions). Felix signs before access | High | No |
| L9 | Use: "Every account is reviewed by a member of the Rogue Talent team before it is approved. Reviewers see your profile, photos, city, business details and the result of your identity check, not your ID document." | High | No |
| L10 | Operational document; draft in-house with L15 | High | No |
| L11 | Free/busy days are low-sensitivity personal data; lawful if truthful. Tell models "not shown on your public profile, but not secret"; record in the DPIA | Medium-high | No |
| L12 | **Probably an employment agency.** s.13 EAA 1973 ("providing services (whether by the provision of information or otherwise) for the purpose of finding persons employment with employers"; "employment" includes a contract for services). Government guidance names online platforms. Spotlight [2025] EWHC 2254 (KB) para 53 turned on no middleman, no vetting, no managing of money, no passing on of profiles: we do all four. No licence or registration; the charging-work-seekers ban is already met (models pay nothing). Live issue: Conduct Regs reg. 25 (money received on a work-seeker's behalf: client accounts, held no more than 10 days unless the model asks). We capture at acceptance, possibly weeks before the shoot. Strategic consequence: model-side fees closed off (reg. 26(3) removes the modelling exception where the hirer is also charged). Enforcement: Fair Work Agency since 07/04/2026; criminal offences; prohibition orders up to 10 years | Medium (agency); low (reg. 25) | **Yes**: 2-3 hours of a recruitment-regulation specialist |
| L13 | Regulated user-to-user service; no exemption. Before launch: written illegal content risk assessment and children's access assessment; named accountable person; moderation, reporting and complaints routes; terms explaining them; annual review; report detected CSAM to the NCA (from 07/04/2026). Weak spot: children's access (tick box is not highly effective age assurance). Gate all user content and messaging behind the ID-verified 18+ check, or document why children are unlikely users. Cover sexual exploitation, trafficking and coercion, intimate image abuse, fraud | Medium-high | No |
| L14 | Product and pricing decision, not legal. Launch with one licence, show models "your rate includes full usage", test tiers after launch | Medium-high | No (remove from brief) |
| L15 | No general legal duty to report (except the NCA CSAM duty). Policy: immediate risk 999; suspected child or trafficking: police 101 and the Modern Slavery Helpline; the safety lead reports. Sharing lawful under DPA 2018 crime-prevention and safeguarding conditions; write an appropriate policy document. Retention (judgement): 6 years upheld, 12 months cleared; state in the privacy notice | Medium-high (duties); medium (retention) | No |

## Accountant brief - answers

| Question | Fable's answer (summary) | Confidence | Professional? |
| --- | --- | --- | --- |
| VAT agent or principal | Disclosed agent: the model contracts with the client, sets her price and bears delivery risk; with on_behalf_of she is Stripe's settlement merchant. Our turnover is the 15%. Counter-indicators: our standard contract, refund and dispute control, and the charge being created on our account. Terms should say we act as the model's disclosed agent for collecting payment only | Medium-high | Light-touch: if wrong, VAT is due on the whole booking value. One hour on the final Terms, or a free HMRC non-statutory clearance |
| What VAT applies to | The fee only; standard-rated to UK business clients; reverse charge for overseas business clients | High | No |
| Registration | Depends on whether Uncommon Enterprises is registered or in a VAT group with LGDG (Neil to confirm). Otherwise the threshold is GBP 90,000 of fees in 12 months (about GBP 600,000 of bookings); reverse-charged purchases (Sharetribe) count | High | No |
| Pricing claim | Recommend "15% booking fee + VAT" from day one with voluntary registration (clients are businesses and mostly recover it) | High (law) | No (CFO decision) |
| VAT-registered models | Must charge VAT on their rate; the product can't add it, so "keep 100%" is false for them. Ask at onboarding; build a VAT line (invoice in the model's name) before public launch | Medium-high | No |
| Invoices | We invoice the client for the fee; the platform generates the model's invoice "on behalf of [Model]" | High | No |
| Cancellations | Full refund: credit note, VAT reversed. Retained late-cancellation fee stays VATable (Notice 700 para 8.13) | High | No |
| Platform reporting (DAC7-equivalent) | Uncommon Enterprises is the reporting platform operator. First period calendar 2027, report due 31/01/2028 with a copy to each model. No de minimis for services. Collect name, address, DOB and NI number or UTR at payout onboarding; keep 5 years. Stripe holds most; collect NI ourselves | Medium-high | No |
| Entity | Uncommon Enterprises works for tax. Dissent: an in-person-shoot business shares one balance sheet with every other venture; later migration of Stripe accounts and contracts is costly. Revisit a separate company before public launch | Medium | No (board) |
| LGDG bookings | Ordinary intercompany trading on standard terms; disregarded for VAT if in one VAT group; tell models these clients are group companies | Medium-high | No |
| PAYE agency rules (new) | s.47 ITEPA 2003 excludes "a fashion, photographic or artist's model", so agency PAYE rules probably don't bite; quarterly employment intermediary reporting unconfirmed | Low | Yes, one question |

## Minimum residual scope (new briefs)
- **Solicitor:**
  - L12, assuming we are an employment agency for models: confirm the Conduct Regulations compliance map, especially whether the Stripe flow breaches reg. 25, and what the Terms must say;
  - a fixed-fee wording review of the final licence (v4) and Terms of Service. No drafting.
- **Accountant** (the group's existing one):
  - confirm agent treatment on the final Terms;
  - confirm whether employment intermediary reporting applies;
  - confirm Uncommon Enterprises' VAT status (a fact).

## Contracting company wording (placeholders for number and office)
- **Terms opening:** "Rogue Talent is a trading name of Uncommon Enterprises Ltd, a company registered in England and Wales (company number [NUMBER]), whose registered office is at [REGISTERED OFFICE] ("Rogue Talent", "we", "us", "our"). These Terms are a contract between you and Uncommon Enterprises Ltd."
- **Footer, emails, invoices:** "Rogue Talent is a trading name of Uncommon Enterprises Ltd. Registered in England and Wales, company number [NUMBER]. Registered office: [REGISTERED OFFICE]. [VAT number GB [NUMBER].]"
- **In-app contract, clause 1:** "'Platform' means the Rogue Talent service, operated by Uncommon Enterprises Ltd (company number [NUMBER]), trading as Rogue Talent."
- **In-app contract, clause 9:** "Uncommon Enterprises Ltd, trading as Rogue Talent, provides the platform and this standard form. It is not a party to this agreement and gives no advice on it. Its role is governed by the Rogue Talent Terms of Service."
- **Privacy:** "The data controller is Uncommon Enterprises Ltd, trading as Rogue Talent (company number [NUMBER], [REGISTERED OFFICE])."

## What we missed (Fable)
1. **Chargebacks** debit our Stripe balance. One fraudulent GBP 460 booking, paid out, costs about eight bookings' margin. Needs Terms, a reserve and a policy for new clients.
2. **Global expansion is a legal project per country** (from memory: France licenses model agencies and presumes models are employees; New York and California regulate model management and talent agencies). Order markets by legal friction as well as demand.
3. **Trade mark:** search and register "Rogue Talent" before any public push.
4. **Insurance:** public liability and professional indemnity matter more than any solicitor sign-off.
5. **Adult content and private-residence shoots:** no stated policy; the risk assessment needs one.
6. **Public repo and the unrotated secret:** a live security failing under UK GDPR.
7. **The briefs still say "Rogue Talent Ltd"** and the old dates. Rewrite them to the minimum scope.

## Sources
legislation.gov.uk: EAA 1973 s.13; Conduct Regulations 2003 regs 25 and 26; OSA 2023 Sch 3; ITEPA 2003 s.47. GOV.UK: Conduct Regulations overview; digital platform reporting guidance; VAT Notice 700. Ofcom: guide for services; important dates. National Archives: Equity v Talent Systems Europe [2025] EWHC 2254 (KB). Stripe: destination charges and on_behalf_of.

## CEO response (29/11/2026)
Drafting started tonight, all on test and in docs, nothing published:
- licence v4;
- Terms and privacy redrafts with the entity wording;
- OSA illegal content and children's access assessments;
- DPIA;
- appropriate policy document;
- reviewer undertaking;
- safeguarding guidance;
- new minimum-scope solicitor and accountant briefs.

Product changes queued:
- correct the trust lines;
- agreement version storage;
- a model tick box at acceptance;
- an ethnicity consent tick.

Board items (money, safety policy, legal exposure) queued as B15 to B21 in the operating file.
