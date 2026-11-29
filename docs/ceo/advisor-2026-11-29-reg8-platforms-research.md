# Reg. 8 research: rationale, Upwork, comparable platforms (29/11/2026)

Advisor (Fable) research for the board, answering Neil's questions. AI research, not insured advice. CEO verified the key government quote on GOV.UK the same evening.

## Headline
- Our reading of the law is right, and the government says so in terms.
- **New fact:** on 14/12/2023 the government decided to change the law to permit our exact model (the "agency supplement": the agency charges the hirer and handles the talent's pay). It has not done it yet.
- So the legal risk is unchanged, and the enforcement risk is much lower than first implied.
- Group-clients-only stays right for invite-only. A payments rebuild is probably not needed.

**Verified quote** (Department for Business and Trade, consultation response, published 14/12/2023): "the government has decided to move forward with the proposal to amend the Conduct Regulations to permit the Agency Supplement. The immediate next step will be to draft the required secondary legislation, more formally consider the impact to business of the changes, and then introduce this legislation when parliamentary time allows." (https://www.gov.uk/government/consultations/payment-handling-by-employment-agencies-in-the-entertainment-sport-and-modelling-sectors/outcome/consultation-response-on-payment-handling-by-employment-agencies-in-the-entertainment-sport-and-modelling-sectors). Reg. 8 is unamended today.

## 1. Why the rule exists
- **Agencies and employment businesses.** Employment businesses engage and pay the worker; agencies only introduce, and the hirer pays.
- **Why reg. 8 came in.** Between 1976 and 2003 both kinds could handle pay. That caused "uncertainty for work seekers and hirers about the identity of the employer". Reg. 8 drew the line in 2003: whoever handles the pay carries an employer's duties.
- **The modelling exception.** Entertainment, sport and modelling agents are exempt (Schedule 3), because their ongoing relationship with the talent "justifies them handling work-seekers' pay". Safeguards: agreed terms (reg. 16), a client account and payment within 10 days (reg. 25).
- **Why charging the client switches it off.** The pay permission was drafted by cross-reference to the permission to charge the worker, so an agency that charges the client loses it. The 2022 BEIS consultation: the agency supplement "as it currently operates is not permitted under the regulations". Government: the practice is "widespread" / "reasonably common".
- **The government's concern** was mainly hidden fees and transparency. 15 of 16 respondents wanted agencies to keep handling pay.
- **Inference:** the bar looks like a drafting side effect, not a deliberate policy. The government itself calls it "a gap... between business practice and the regulations".

## 2. Upwork
- **Fees:**
  - freelancer 0-15% per contract (since 01/05/2025);
  - client 5% marketplace fee (Basic plan) plus a contract initiation fee of USD 0.99-14.99.
- **Payment holding:** money sits with a separate subsidiary, Payment Escrow Inc. (formerly Upwork Escrow Inc.), Delaware, licensed as an internet escrow company in California.
- **GOV.UK guidance** says the Act applies to "online platforms".
- **Simply Learning Tutor Agency [2020] EWHC 2461 (Admin):** "employment" includes self-employed contractors, and a "middleman" will usually be caught.
- **No guidance, enforcement or commentary found** applying the Act to Upwork, Fiverr or PeoplePerHour. PeoplePerHour (UK) charges freelancers 3.5-20% and holds the money in escrow.
- **Inference:**
  - mostly untested and unenforced (a small, complaint-led regulator);
  - definitional and jurisdiction arguments exist for foreign platforms;
  - **not a safe harbour for us:** we are UK-based, in a named Schedule 3 sector, with a specific government statement on our model.

## 3. Comparable platforms
| Platform | Fee | Payment flow |
| --- | --- | --- |
| Ubooker (London) | Client pays (App Store: 15%; older press: 10% each side) | Ubooker invoices the client, "collects the Booking Price on your behalf", releases after the job. Terms say it is not an employment agency |
| Contact (London) | 20% to the booker, 0% to creatives | Talent paid out via Contact after the job (TechCrunch 12/08/2021, USD 1.9m seed) |
| Swipecast (US) | Varies by source: 10% from the model (2015); 10% each side; 8.75% booking fee | Platform holds the money, talent paid 48 hours after the job |
| Spotlight | Performer subscription; casting side pays too | Handles no money. Held NOT an agency: a directory with no vetting, no commission, no money ([2025] EWHC 2254 (KB)) |
| Models Direct (UK agency) | Retention from the model's fee plus a model admin fee | Client account; model paid within 5 days |
| PeoplePerHour | Freelancer 3.5-20%; buyer about 10% | Escrow |
| Upwork | Freelancer 0-15%; client 5% plus fee | Separate licensed escrow company |

No regulator action found against a model or freelance platform. The only examples: the tutor agencies were threatened with prosecution in 2019, and the 2022-23 consultation.

## 4. What it means
**Three structures are in use:**
1. **Commission from the talent, with a client account.** Lawful today.
2. **Agency supplement** (fee from the client, the agency handles pay). Used by us, Ubooker, Contact and many established agencies. Not permitted today on the government's reading; slated to be legalised.
3. **Separate payments or independent escrow.** Compliant in shape, but heavy.

**Updated estimates:**
- **Agency status: 70-75%.** Spotlight escaped on exactly the features we have.
- **Breach if an agency: 85-90%.**
- **Enforcement: low,** a guess of under 10% in two years, most likely a compliance letter first.
- **Still a criminal-offence regime, personal to the director.** "Others do it" is no defence.

**Recommended structure:**
1. **Now:** group clients only.
2. **For outside clients:** don't build two separate payments. Stay on the supplement model and make it look like the rule after the amendment:
   - the fee shown to the model;
   - agreed written terms;
   - the charge taken close to the shoot, so the model is paid within 10 days.
3. **Reg. 25 client account:** whether a Stripe balance can count is the real engineering question.
4. **Lawful-today fallback:** gross up the price and take the fee as commission from the model's earnings (VAT lands on models; a weaker "keep 100%").
5. **Narrow the specialist brief to 2-3 hours:**
   - the current enforcement posture on the agency supplement and the amendment timetable;
   - whether Stripe-held funds can satisfy reg. 25;
   - whether the Employment Rights Act 2025 change to the "employment business" definition could catch us.

**Board point:** opening to outside clients on a known technical breach is a legal position reserved to the board.

**Biggest risk:** treating "to be legalised" as "legal". The amendment is three years late and has no date.

**What would change Fable's mind:** a published enforcement statement of forbearance, or the amending regulations (either makes this routine). Any enforcement against a model platform would mean building the commission flip before the first outside client.
