# Fable follow-up: Conduct Regulations reg. 8, draft reviews, residual scope (29/11/2026)

AI advice, not insured. Fable read legislation.gov.uk today through a tool that returns short quotes and summaries; regs 8, 25(1)-(2) and 26(3) should be read in full before reliance.

## Verdict
The drafter was right and Fable missed it. **If we are an employment agency, the current Stripe flow is probably unlawful for any client outside the group; probably lawful for LGDG bookings** (reg. 8(2)(b), connected hirer; Uncommon Enterprises and LGDG are both controlled by Uncommon Capital, reg. 3). Do not rebuild payments yet. Launch invite-only with **group clients only**, make reg. 8 the specialist's core question, and gate the first outside client on the answer.

## Reg. 8 in brief
- 8(1): an agency shall not pay, "make arrangements for the payment to", or refer the hirer to a connected person for paying, the work-seeker's remuneration.
- 8(2)(a) exception needs the agency to be "permitted by regulation 26(1) to charge a fee to that work-seeker" and to comply with reg. 25 and Sch. 2; 26(3) removes 26(1) where the agency charges the hirer (no model exception). 8(2)(b): hirer and agency connected.
- Reg. 25(1): money received "directly or indirectly from a hirer"; client account = an account at a credit institution operated by the agency. A Stripe balance is not that.
- Regulator guidance (GOV.UK tutoring guidance and Fair Work Agency direct-engagement note, both updated 07/04/2026): agencies are prohibited from "paying or being involved with paying work-seekers"; third-party payment only if separate invoices, each bears own costs, money into an independent account belonging to neither.
- Our flow: one charge on our account, we decide payout timing and control refunds: "making arrangements" on an ordinary reading. Draft Terms clause 22 ("disclosed agent... collection of your rate") would be a written admission.
- Counter-argument (weak to moderate): 26(3) bites on a fee "charged to a work-seeker"; we charge none, so 26(1) might still "permit". The client-account condition would still need meeting.
- **Confidence:** agency about 60-65%; breach if agency about 70-75%; combined roughly even odds of a criminal contravention for outside clients, personal to the director. Unexplained: established UK model agencies charge both sides and pay models - the specialist should explain how they comply.

## Options
| Option | Reg. 8 | Commercial | Technical |
| --- | --- | --- | --- |
| 0. Group clients only + timing fix (save card at request, charge no more than about 7 days before the shoot) | Probably lawful | None for invite-only; not a business | Small |
| A. Two separate payments: our 15% our own charge and invoice; model's rate charged directly on her own Stripe account near the shoot | Best fit to guidance; still arguably "arrangements" | Model bears Stripe fees and chargebacks unless priced in; "keep 100%" needs rewording; weaker disputes; our chargeback exposure largely goes | Large: own Stripe integration outside Sharetribe's destination-charge actions; guess 3-6 weeks |
| B. Direct charge with our fee as an application fee | Worse (looks like a fee charged to the model) | As A | As A |
| C. Client pays model off-platform; we charge only our fee | Cleanest | Guts the product | Small |
| D. Charge the model commission, not the client | Opens 8(2)(a) but needs a bank client account and reg. 16 terms | Kills "keep 100%" | Medium |
| E. Independent regulated escrow provider | Closest to guidance | Extra fees, new supplier | Large |

Recommendation: option 0 now; A or E as the specialist directs, built before the first outside client.

## Records (Sch. 4 para 2)
Relying on Stripe is arguable but not good enough. Copy legal name, address and date of birth into our own private record at verification; keep at least a year after last service (5 years for platform reporting). Privacy notice must then say so. Settled in-house.

## Draft verdicts
- **Terms v2: fix first.** Clause 3: don't publish "we comply with the Conduct Regulations" while reg. 8 is open; delete "disclosed agent" collecting wording. Clauses 14, 17, 22, 23 on hold pending reg. 8. Clause 22 VAT: agent position needs us to arrange the contract, not collect payment. 6.3 floor: GBP 5,000 or match insurance; narrow 6.2's exclusion of loss of earnings. Clause 12 gap: put short booking terms (incl. 48-hour cancellation) into the client-model agreement so the model can enforce them. 17: chargebacks not an "other lawful route"; group-client dispute conflict rule. 18: add late-payment interest. 19: list what we show; three months from first contact. 24: wrong (reg. 28 exceptions narrow; get express prior consent to safety and police sharing). 2, 29, 31: describe checks not yet live. 32: "aim to, within one working day"; confirm a deputy. 9: buyer takes on obligations.
- **Conduct Regs items:** 6 right (slightly cautious); 13 right ("free to models" notice at sign-up); 16 overreaching unless we run the 8(2)(a) argument; 18 right (booking form: hours, H&S risks, private-home flag, expenses, experience); 19 right for willingness only; 20 right and mandatory (tell the hirer of unsuitability "without delay" for three months; review-tool flag on a model with a booking in the last three months); 21 right; 26(4) overreaching but keep as disclosure (group-client label); 27 right plus 27A (full agency name on all adverts and outreach); 28 partly wrong; 29 right (own record store). Regs 9 and 11 revoked in 2016.
- **Release v4: ready after four fixes:** 5B immediate withdrawal for 5(b)/5A breaches (deepfake, porn); 10 cap covers content terms only; add booking terms from the booking; 14 days in 5B for other breaches.
- **Privacy v2: fix first (small):** own copy of name, address, DOB; align agency wording with the Terms; disclosure of unsuitability info to clients; Stripe (mostly) and Google Maps are independent controllers; Stripe selfie = biometric data; ICO line true only once paid; cookies line only after the font audit; sources of data not from the person.
- **Reviewer undertaking: ready after three fixes:** carve-out for reporting crime/emergency/legal disclosures; acts only on our instructions; DPA 2018 s.170 offence; allow declared pre-existing relationships. Board: basic DBS check for non-director reviewers; whether Felix is paid.
- **Solicitor brief v2: fix first:** lead with reg. 8 (full Stripe facts, regulator conditions, options, "no fee charged" argument, how established agencies comply, confirm group-only launch under 8(2)(b) and reg. 25); drop records, process, regs 9 and 11; wording review after piece A; expect 4-6 hours.
- **Accountant brief v2: hold** until the payment structure is decided; add the chargeback point.

## Residual professional scope (updated)
Recruitment-regulation specialist, about 4-6 hours: agency? reg. 8 for outside clients and whether 8(2)(a) survives 26(3); which of A, C or E is lawful and its shape; group-only launch under 8(2)(b) and reg. 25; check the compliance table. Then the wording review. Accountant after the payment structure is set.

Sources: legislation.gov.uk Conduct Regulations 2003 regs 2, 3, 8, 25, 26, 29, Parts II-IV and VII, Schedules 3-4; EAA 1973 s.13; GOV.UK tutoring services guidance; Fair Work Agency direct engagement note; GOV.UK Conduct Regulations overview.
