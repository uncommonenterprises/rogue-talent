# Rogue Talent Terms of Service - DRAFT v2.3

**Changes in v2.3 (01/12/2026, Board 30/11/2026):** the B26 booking-terms decisions written in and their
brackets removed: 48-hour dispute window before release (clauses 14, 17 and 23); our fee refunded in
proportion on an agreed split (17); dispute decision within 5 working days where we can, and always within
20 (17); disputes on bookings by group companies decided by an independent person (17); if we cancel a
confirmed booking, full refund and the model is not paid (16); 14 days to repay and interest at 4% a year
above Bank of England base rate (18(e)). B18: the fee clause in 14 now reads "plus VAT where we are
required to charge it", true before and after VAT registration. The "Version" line is now 2.3. Nothing
else changed.

**Status:** DRAFT v2.3, 01/12/2026 (v2.2 was 30/11/2026). v2.1 was prepared 29/11/2026 and revised the same day: first with the
fixes in Fable's review (`docs/ceo/advisor-2026-11-29-reg8-and-draft-review.md`, "Terms v2: fix first"),
then with the payment clauses (14, 17, 22 and 23) taken off hold and redrafted for the current payment
structure, which the board confirmed on 29/11/2026. v2.2 applies Fable's review of the redrafted payment
clauses (`docs/ceo/reviews/2026-11-30-payment-clauses-fable.md`). Not in use with real users. Not legal
advice. Next: the board answers B23 (B26 answered 30/11/2026), then a fixed-fee light-touch wording review by a
solicitor (`docs/ceo/packs/solicitor-brief-v2.md`). It may also go onto the **test** site only. Nothing
goes live, and nothing is published, until the board approves it.

**Starts from:** the v1 placeholder, copied word for word from the test site on 29/11/2026
(`docs/ceo/packs/attachments/terms-of-service-snapshot-2026-11-29.md`). Wording carried over from v1 is
quoted unchanged unless the change log says otherwise.

**Built on these board positions:** Uncommon Enterprises Ltd is the contracting company and trades as
Rogue Talent; business clients only; a 15% client-paid booking fee and the model keeps 100% of their
rate; Stripe Connect destination charges with `on_behalf_of`; invite-only London launch; build as if we
are an employment agency under the Employment Agencies Act 1973 and the Conduct Regulations 2003 (Fable,
L12). **Payment structure (board, 29/11/2026):** the current one. The client pays the model's rate plus
our booking fee in one card payment, taken when the model accepts; the model's rate is held by Stripe in
the model's own Stripe account and released after the shoot and the dispute window; the model pays us
nothing.

**Drafting approach for the payment clauses:** they say what happens, in plain English, and do not put
legal labels on our role (for example, they do not call us the model's agent for collecting payment, and
they make no statement about the Conduct Regulations). For VAT, they describe us as arranging the
booking contract between the model and the client (Fable).

**Square brackets** mark a placeholder or a point for the board or the solicitor. They must all be
resolved before this text is used.

---

## Change log (v2.1 to v2.2, 30/11/2026: Fable's review of the payment clauses)

Source: `docs/ceo/reviews/2026-11-30-payment-clauses-fable.md`. Findings 3 (B12), 6 first bullet and 7
are not applied here (board item and product/process changes, handled separately).

| # | Where | Change | Why |
| --- | --- | --- | --- |
| 1 | 24 | "This consent is what the Conduct Regulations require ..." replaced with Fable's wording: we ask separately so the consent is clear and recorded; the data protection lawful basis is separate. [FOR SOLICITOR] bracket deleted; [DEVELOPER] note kept. | Fable finding 1 (the clause said the Conduct Regulations apply to us); finding 11 (Fable settles the reg. 28(2) point: the consent can be a condition of use, medium confidence). |
| 2 | 20, 21, 3 | Clause 20 now "Our services to you are free ..." (no "work-finding"). Clause 21 rewritten in Fable's words: clause 23 explains how the client's payment reaches the model. Clause 3 third bullet: we run the booking and payment pages, through which the client pays Stripe by card. | Fable finding 2: payment handling was framed as a service we give the model. |
| 3 | 14, 19, 27 | Invoice for the model's rate is issued on the model's behalf and shows the model's display name and booking reference; for a VAT-registered model, also the VAT-registered name, address and VAT number. Clause 19 adds that exception. Clause 27 tells VAT-registered models to use a business address if they can. Invoices marked as a launch gate. | Fable finding 4 (safety): invoice wording conflicted with the promise not to show a model's legal name or home address. |
| 4 | 17, 23 | Part refunds removed: a dispute ends in release or full refund; an agreed split is arranged. Clause 23 aligned. | Fable finding 5: part refunds are unproven on Stripe. |
| 5 | 16 | Adds a [BOARD] line: if we cancel a confirmed booking, full refund and the model is not paid. | Fable finding 6, second bullet. |
| 6 | 14, 17, 23 | Dispute window bracketed as B26(a): clause 17 "You can raise a dispute for [48 hours] after the shoot ends ..."; release timing in 14 and 23 bracketed. Fee on an agreed split is B26(b). Decision time: "We aim to decide within [5] working days, and will always decide within [20] working days" (B26(c)). Group-client decider: Felix (B26(d)). | Fable finding 8 (a) to (d). |
| 7 | 18(e) | [14] days marked B26(h). Interest now at a contractual 4% a year above the Bank of England base rate; [FOR SOLICITOR] bracket deleted; board to confirm. | Fable finding 8 (orphan brackets) and finding 11 (point 14: use the contractual rate). |
| 8 | 17, 8 | Clause 17: we decide fairly and in good faith, and each side can respond. Clause 8: a change does not apply to a booking accepted before it took effect. | Fable finding 9 (UCTA s3 fairness edits). |
| 9 | 14 | The client can withdraw a request before the model accepts. A booking accepted inside 48 hours of the shoot is non-refundable from acceptance. [DEVELOPER] note: no email to the client when a hold is released. | Fable finding 10. |
| 10 | 4 | [FOR SOLICITOR] bracket deleted. | Fable finding 11: clause 4 fine as drafted. |
| 11 | Part C note | Row 6 updated (clause 4 bracket removed). | Consequential. |

## Change log (v2.1 second revision, 29/11/2026: payment clauses off hold)

| # | Where | Change | Why |
| --- | --- | --- | --- |
| 1 | Status and header | On-hold notes removed. Header records the payment structure confirmed by the board and the drafting approach for the payment clauses. The list of clauses awaiting consequential changes is removed (now done, rows 2 to 9). | Board decision, 29/11/2026: proceed with the current payment structure. |
| 2 | 14 | **Off hold, redrafted.** Card hold at request; one payment taken when the model accepts; 48-hour accept window, otherwise the hold is released; the model's rate held by Stripe in the model's own Stripe account until released after the shoot and the dispute window; release timing; our fee; invoices, with the model's rate described as the model's supply to the client. | Fable's pending fix: redraft to the chosen structure (the current one). Describes what the booking process on test actually does. |
| 3 | 17 | **Off hold, redrafted.** Who can raise a dispute and when (from the end of the shoot until the model's rate is released); the outcomes (release, full refund, part refund); dispute decision governs the platform payment only (kept); **a chargeback is not a way to reopen a decided dispute** (Fable fix 1); **conflict rule for group-client disputes** (Fable fix 2). | Fable's pending fixes for clause 17. |
| 4 | 22 | **Off hold, rewritten** as "Our role in your bookings". The "disclosed agent ... collection of your rate" wording is deleted. It now says we arrange the booking contract between the model and the client, the model supplies her services to the client and not to us, and we have no authority to bind the model. | Fable fix 1 (the deleted wording read as a written statement about arranging the model's pay); Fable fix 2 (VAT: we arrange the contract, not collect payment). |
| 5 | 23 | **Off hold, redrafted** as "Your payment". Says where the money is and for how long (held by Stripe in the model's own Stripe account from acceptance until released, which can be weeks); the model agrees to that; we pay Stripe's fees; statements; no deductions. The request to hold money for more than ten days and the solicitor bracket on reg. 25 are removed. | Fable: depends on the payment structure, now decided. Say what we do, without legal labels. |
| 6 | 3 | On-hold bullet replaced with our actual part in the payment and disputes. The bracket on a Conduct Regulations statement is replaced by a drafting note: no such statement is made. | Fable's knock-on list; no compliance statement. |
| 7 | 6.4 | Says where a model's money is held, matching clause 23. | Knock-on. |
| 8 | 8 | Solicitor bracket rewritten: no Part C carve-out, on Fable's view that reg. 16 is not engaged when models pay no fee. | Knock-on; the payment structure is not in the solicitor's scope. |
| 9 | 18, 21, 27, 28, 28A | 18: raise problems with us first, including after the model has been paid; a chargeback can take back the model's rate too. 21: "collect and release your payment" replaced with what we actually do. 27: VAT pointer updated; reg. 25 bracket removed. 28: points to clause 23 and the dispute route before release. 28A: money held for a completed or late-cancelled booking is still released. | Fable's knock-on list. |
| 10 | Part C note | Rows 8 and 25 updated: payment structure decided by the board 29/11/2026, not in scope. | Consequential. |

## Change log (v2 to v2.1, Fable's review of 29/11/2026)

| # | Where in v2.1 | Change | Why |
| --- | --- | --- | --- |
| 1 | Status and header | Version v2.1; on-hold note; payment structure open; list of clauses that refer to the on-hold clauses. | Fable's reg. 8 verdict. |
| 2 | 2 | Sentences describing identity checks marked **[ONLY IF LIVE AT LAUNCH]**. | Fable: clauses 2, 29 and 31 describe checks not yet live. |
| 3 | 3 | **Conduct Regulations compliance statement removed**; replaced by a board/solicitor bracket: no statement is published while reg. 8 is open. **"Collecting payment as the model's disclosed agent" bullet removed**; the payment and dispute bullets now point to the on-hold box. | Fable: don't publish "we comply with the Conduct Regulations" while reg. 8 is open; the "disclosed agent ... collection of your rate" wording would be a written admission of "making arrangements" for the model's pay. |
| 4 | 6.2 | Exclusion narrowed: it no longer excludes a model's loss of the rate for a booking, or a client's loss of money paid for a booking, caused directly by our breach. | Fable: narrow 6.2's exclusion of loss of earnings (for a model, lost earnings are the main direct loss). |
| 5 | 6.3 | Floor changed from GBP [2,500] to **GBP [5,000 or the insurance limit]**, for the board. | Fable: GBP 5,000 or match insurance. |
| 6 | 9 | Anyone we transfer to must take on our obligations to you. | Fable: "buyer takes on obligations". |
| 7 | 12 | Points to the booking terms in the Model Release and Content Permission, which the client and model can enforce against each other. | Fable: clause 12 gap (the model could not enforce the 48-hour rule, because only we and the user can enforce these Terms). |
| 8 | 14, 17, 22, 23 | Put inside clearly marked **[ON HOLD - payment structure pending regulation 8 advice]** boxes, **wording not changed**. Fable's pending fixes for each are noted inside its box for when it is rewritten. | Fable: clauses 14, 17, 22 and 23 on hold pending reg. 8. Board instruction: box them without rewriting yet. |
| 9 | 16 | Adds that the same rules are in the booking terms, so the model can enforce them. Wording of the rules unchanged. | Fable: clause 12 gap. |
| 10 | 18 | New (e): **late-payment interest**. | Fable: "18: add late-payment interest". |
| 11 | 19 | **Lists what we show** clients about a model; the three-month window now runs **from first contact** (the introduction), not from confirmation. | Fable: "19: list what we show; three months from first contact". Reg. 20(6): the period runs "from the date of introduction". |
| 12 | 20 | Developer note: the "free to models" notice at sign-up. | Fable: reg. 13 right; notice at sign-up. |
| 13 | 24 | **Rewritten** around **express prior consent** to sharing for safety and with the police, with a separate tick box at sign-up. | Fable: clause 24 was wrong; reg. 28's exceptions are narrow (work-finding, legal proceedings, professional body) and there is no general "law allows" or police exception. |
| 14 | 26 | Marked as a **disclosure** (group-client label). | Fable: reg. 26(4) overreaching but keep as disclosure. |
| 15 | 8 | Solicitor bracket marked **conditional**: reg. 16 applies only if we rely on the reg. 8(2)(a) argument. | Fable: reg. 16 overreaching unless we run the 8(2)(a) argument. |
| 16 | 29, 31 | **[ONLY IF LIVE AT LAUNCH]** markers on check descriptions. Clause 31's "B14(c)" reference corrected to B24(c) (the operating file records that this item was mislabelled B14). | Fable: describe checks not yet live. |
| 17 | 32 | "We review reports the same working day" becomes "We aim to review reports within one working day"; board bracket to confirm a deputy. | Fable: "32: 'aim to, within one working day'; confirm a deputy". |
| 18 | Part C note | Replaced with **Fable's Conduct Regulations verdicts table**: regs 9 and 11 dropped (revoked 08/05/2016, checked on legislation.gov.uk); 16 conditional; 26(4) disclosure; 27 and 27A advertising wording requirements added; 28 fixed. | Fable's "Conduct Regs items". |

## Change log (v1 to v2)

| # | Where in v2 | Change | Why |
| --- | --- | --- | --- |
| 1 | Opening | "operated by Rogue Talent Ltd ... a company registered in England and Wales" replaced by Fable's entity opening, word for word. | Board decision B14; Fable contracting company wording. |
| 2 | Structure | Reorganised into Part A (everyone), Part B (clients), Part C (models), Part D (safety, reporting, moderation and complaints). v1 clauses 1 to 12 keep their wording where carried over, under new numbers. | Clients and models need different terms under the Conduct Regulations; the Online Safety Act needs its own section. |
| 3 | 1 (v1 cl. 1) | v1 wording kept. Added: adults only; clients must be businesses; models use the Platform in their own business. | Business-clients-only position. |
| 4 | 2 (v1 cl. 2) | v1 wording kept. Added: Fable's L9 review line, word for word; what the identity check is and that we see the result, not the document; no criminal record checks. | Fable L9 and L7. |
| 5 | 3 (v1 cl. 3) | **"we do not act as an agency" deleted.** Replaced by an accurate description of our role and an employment agency compliance statement. | Fable L4 and L12. The deleted words were probably untrue and, under the Conduct Regulations, risky. |
| 6 | 4 (v1 cl. 6) | v1 wording kept. Added a pointer to the prohibited content rules in Part D. | Online Safety Act. |
| 7 | 5 (v1 cl. 7) | v1 wording kept. Added: our licence covers showing content to reviewers and approved clients; shoot content is governed by the Model Release and Content Permission. | Accuracy. |
| 8 | 6 (v1 cl. 8) | Liability rewritten: the 12-month fee cap now has a **floor of GBP [2,500]**; the cap does not reduce booking money held by Stripe that belongs to a model or is due back to a client. | Fable L4: a cap of fees paid is nil for models and probably fails the UCTA reasonableness test. Floor figure is a board decision. |
| 9 | 7 (v1 cl. 9) | v1 wording kept. Added: the right to be told the reason and respond before a permanent ban, with a safety exception. | SAF-34; Online Safety Act complaints duties. |
| 10 | 8 (v1 cl. 10) | v1 wording kept. Added a bracketed solicitor point on changes to Part C. | Conduct Regulations reg. 16(6) to (8). |
| 11 | 9 (new) | **Assignment to a group company.** | Fable L4; keeps the option of moving Rogue Talent into its own company (board item B21). |
| 12 | 10 and 11 (v1 cl. 11 and 12) | v1 wording kept. Contact list adds the safety route. | - |
| 13 | 12 (new) | Short general clause (whole agreement, third parties, severance). | Standard. |
| 14 | 13 (new) | **Business-clients-only warranty.** | Fable L4. |
| 15 | 14 (v1 cl. 4) | **"held in escrow by our payment processor (Stripe)" deleted.** Replaced with the Stripe-held wording: held by Stripe in the model's own Stripe account until released. Payment timing, invoices and [+ VAT] added. v1 fee sentences kept word for word. | Fable L4 and the VAT answers. "Escrow" implies a trust arrangement we do not have. |
| 16 | 15 (new) | Information a client must give for each booking. | Conduct Regulations reg. 18 and reg. 21(1)(b). |
| 17 | 16 (v1 cl. 5) | Cancellations kept word for word. | - |
| 18 | 17 (new) | Disputes, with **"our dispute decision governs the platform payment only"**. | Fable L4. |
| 19 | 18 (new) | **Chargeback recovery rights.** | Fable L4 and "What we missed" item 1; board item B19. |
| 20 | 19 (new) | What we tell clients about models, including the three-month duty to pass on suitability concerns. | Conduct Regulations reg. 19(3), 20(5) and 21(1)(a). |
| 21 | 20 to 28A (new, Part C) | Terms with models: free work-finding services; what we do; **disclosed agent for collecting payment only**; holding the model's payment and the model's request; statements and no deductions; confidentiality; booking information; connected clients; tax and platform reporting; chargebacks; ending the arrangement. | Fable L12 (charging ban, reg. 25), the VAT answer (disclosed agent), the DAC7 answer, LGDG bookings answer; and CEO additions from the Regulations' text (see the note at the start of Part C). |
| 22 | 29 to 35 (new, Part D) | **Online Safety Act sections:** adults only; what is not allowed; how we moderate; how to report; complaints and appeals; the named accountable person [NAME]; emergencies. | Fable L13. |
| 23 | Throughout | "Rogue Talent Ltd" removed. "Community Guidelines" kept as a reference. Long dashes shown as normal dashes. | - |

---

## Terms of Service

**Version:** 2.3 DRAFT. **Last updated:** [DATE].

Rogue Talent is a trading name of Uncommon Enterprises Ltd, a company registered in England and Wales
(company number [NUMBER]), whose registered office is at [REGISTERED OFFICE] ("Rogue Talent", "we",
"us", "our"). These Terms are a contract between you and Uncommon Enterprises Ltd.

These Terms of Service ("Terms") govern your use of the Rogue Talent platform ("Platform"). By creating
an account or using the Platform, you agree to be bound by these Terms.

Part A applies to everyone. Part B applies to clients. Part C applies to models. Part D explains how we
keep the Platform safe, how to report something and how to complain.

---

## Part A - Everyone

### 1. Eligibility

You must be at least 18 years old to use Rogue Talent. By registering, you confirm that all information
you provide is accurate and that you have the legal capacity to enter into these Terms. We reserve the
right to refuse or revoke access at our discretion.

Rogue Talent is for adults only. Clients must be businesses (clause 13). Models use the Platform in the
course of their own modelling business.

### 2. Account registration, review and verification

[ONLY IF LIVE AT LAUNCH: All users must complete identity verification before they can transact on the
Platform.] You are
responsible for maintaining the security of your account credentials. You must not share your account or
allow others to use it. We may suspend or terminate accounts that fail verification or provide false
information.

Every account is reviewed by a member of the Rogue Talent team before it is approved. Reviewers see your
profile, photos, city, business details and the result of your identity check, not your ID document.

[ONLY IF LIVE AT LAUNCH: Identity checks are carried out by our payment provider, Stripe. We receive the
result of the check, not your ID document.] We do not carry out criminal record checks on anyone, and an
identity check is not a guarantee of a person's character or conduct. [BOARD B16/B17: describe only the
checks that are live on the day these Terms are published (Fable, 29/11/2026).]

### 3. The Platform and our role

Rogue Talent provides a marketplace that connects models with business clients. Each booking is a
contract between the client and the model. We are not a party to it, or to the Model Release and Content
Permission that comes with it.

We do not employ models, and we do not supply models to clients as an employment business. Models set
their own rates and decide which bookings to accept; clients choose which models to book. Our part in a
booking is limited to:
- reviewing accounts before they are approved;
- providing the Platform and the standard booking terms;
- running the booking and payment pages, through which the client pays by card using our payment
  provider, Stripe (clauses 14 and 23);
- deciding disputes about a booking payment (clause 17); and
- keeping the Platform safe (Part D).

[DRAFTING NOTE - delete before use: these Terms make no statement about the Employment Agencies Act 1973
or the Conduct of Employment Agencies and Employment Businesses Regulations 2003. v2's "we comply with the
Conduct Regulations" was removed in v2.1 and is not reinstated. BOARD: B23's proposed statement on this
point is therefore not used; confirm.]

### 4. User conduct

You agree to use the Platform lawfully and in accordance with our Community Guidelines. You must not: use
the Platform for any unlawful purpose; harass, threaten, or discriminate against other users; post false
or misleading information; attempt to circumvent the Platform's payment system; or infringe the
intellectual property rights of others.

You must also follow the rules on prohibited content and behaviour in clause 30.

### 5. Content and intellectual property

You retain ownership of content you upload to the Platform (including portfolio images). By uploading
content, you grant Rogue Talent a non-exclusive, worldwide licence to display that content on the
Platform for the purpose of operating the service. You must not upload content you do not have the right
to share.

That licence includes showing your content to our reviewers and to approved clients, and keeping copies
we need for safety records (clause 31). It ends when you delete the content or close your account, except
for those records.

Photos and video created at a booking are governed by the Model Release and Content Permission between
the client and the model, not by this clause.

### 6. Our liability to you

6.1 Nothing in these Terms excludes or limits liability for death or personal injury caused by
negligence, for fraud or fraudulent misrepresentation, or for any other liability that cannot be excluded
or limited under English law.

6.2 Subject to clause 6.1, we are not liable for any indirect or consequential loss, or for any loss of
profit, revenue, business or goodwill, arising from your use of the Platform. This clause does not
exclude our liability for a model's loss of the rate for a booking, or a client's loss of money paid for a
booking, where that loss is caused directly by our breach of these Terms. Clause 6.3 still applies to it.

6.3 Subject to clause 6.1, our total liability to you arising out of or in connection with these Terms or
the Platform, in any period of 12 months, is limited to the greater of:
(a) the booking fees we received in the 12 months before the event giving rise to the claim, on bookings
to which you were a party; and
(b) GBP [5,000 or the insurance limit]. [BOARD: Fable recommends GBP 5,000, or matching our liability
insurance limit once cover is in place, whichever the board prefers. Was GBP 2,500 in v2.]

6.4 A model's rate for a booking is held by Stripe in the model's own Stripe account until it is released
or refunded (clauses 14 and 23). It is not our money. Clause 6.3 does not reduce any amount a model is
due to be paid, or a client is due to be refunded, under these Terms.

6.5 Each booking is arranged between the client and the model, who are responsible for their own
conduct at a shoot. This does not limit clause 6.1.

### 7. Suspension and termination

You may close your account at any time. We may suspend or terminate your account if you breach these
Terms, fail verification, or engage in conduct that we reasonably consider harmful to the Platform or its
users. Outstanding payments and obligations survive termination.

Before we permanently ban an account, we will tell you why and give you a chance to respond, unless doing
so would put someone at risk, would hinder the police or another authority, or the law does not allow it.
You can appeal any decision about your account under clause 33.

### 8. Changes to these terms

We may update these Terms from time to time. We will notify you of material changes via email or through
the Platform. Continued use of the Platform after changes take effect constitutes acceptance of the
updated Terms. A change does not apply to a booking that was accepted before the change took effect.

[DRAFTING NOTE - delete before use: no carve-out for Part C. Fable's view (29/11/2026) is that the
Conduct Regulations reg. 16 rules on changing terms with work-seekers are not engaged, because we charge
models no fee.]

### 9. Transfer of these Terms

We may transfer our rights and obligations under these Terms to another company in our group (Uncommon
Capital Ltd and any company it controls) [BOARD: or to anyone who buys the Rogue Talent business], and you
agree now to any such transfer. We will tell you before it happens. Anyone we transfer to must take on
our obligations to you under these Terms. A transfer will not reduce your rights under these Terms. You may not transfer your rights or obligations under these Terms without our written
consent.

### 10. Governing law

These Terms are governed by the laws of England and Wales. Any disputes shall be subject to the exclusive
jurisdiction of the courts of England and Wales.

### 11. Contact

For questions about these Terms, contact us at legal@roguetalent.co

To report a safety concern, use "Report a safety concern" on the Platform or email
safety@roguetalent.co (clause 32). In an emergency, call 999. [CEO: confirm both addresses exist and are
monitored before use.]

### 12. General

These Terms, together with our Privacy Notice and, for each booking, the Model Release and Content
Permission, are the whole agreement between you and us about the Platform. No one other than you and us
has any right to enforce these Terms. If a court finds part of these Terms invalid, the rest continues to
apply.

The terms of each booking between a client and a model (the date, hours, cancellation, including the
48-hour rule in clause 16, and payment) are set out in the booking terms in the Model Release and Content
Permission. That is a contract between the client and the model, and each of them can enforce it directly
against the other.

---

## Part B - Clients

### 13. Business clients only

You confirm that you use the Platform, and make every booking, for the purposes of your trade, business,
craft or profession, and not as a consumer. If you book on behalf of a company or other organisation, you
confirm that you are authorised to bind it to these Terms. You must not book a model for a personal or
household purpose.

We rely on this confirmation, including in setting our liability terms. If it is untrue, we may close
your account.

### 14. Bookings and payments

When you send a booking request and the model accepts it, a binding contract is formed between you and
the model (clause 22). Its terms are the booking terms in the Model Release and Content Permission
(clause 12).

**When you are charged.** When you send a booking request, your card is authorised for the total shown:
the model's rate plus our booking fee. Nothing is taken at that point. The model has 48 hours to accept,
or until the shoot starts if that is sooner. If the model declines, or does not accept in time, the
authorisation is cancelled and you are not charged. You can withdraw a booking request at any time before
the model accepts it, and you are not charged. When the model accepts, the total is taken from your card
in one payment, through our payment provider, Stripe. If the model accepts a booking less than 48 hours
before the shoot starts, the booking is non-refundable from the moment the model accepts (clause 16).
[DEVELOPER: you receive no email when an authorisation is cancelled and the hold is released (Fable,
30/11/2026).]

**Where the money goes.** Our booking fee is paid to us. The model's rate goes into the model's own Stripe
account, where it is held by Stripe until it is released to the model after the shoot. We release it once
the dispute window in clause 17 (48 hours after the shoot ends) has closed. If we have not released it by
then, it is released
automatically five days after the shoot ends. It is not released while a dispute is open (clause 17). If
you cancel, or a dispute is decided in your favour, you are refunded under clause 16 or 17.

**Our booking fee.** Rogue Talent charges the client a booking fee of 15% of the model's rate, plus VAT
where we are required to charge it. Models keep 100% of their rate; no fee is charged to models. Any VAT on
our booking fee is shown separately at checkout, before you pay, and on our invoice.

**Invoices.** We send you an invoice for our booking fee, which is our charge to you for using the
Platform. The model's rate is for the model's services, which the model supplies to you, not to us. You
receive an invoice for it, issued on the model's behalf. It shows the model's display name and the
booking reference. If the model is VAT-registered, it also shows the name, address and VAT number under
which the model is registered for VAT, as the law requires. VAT is then added to the model's rate and
shown on that invoice. [DEVELOPER: invoices and the VAT line for VAT-registered models are not built yet.
LAUNCH GATE (Fable, 30/11/2026): build invoices before launch, or cut this promise.]

### 15. Information you must give us for each booking

So that we can tell the model before they accept, each booking request must tell us, accurately and in
full:
- who you are and the nature of your business;
- the shoot dates and the expected hours;
- the type of work and what it involves [BOARD: adult content policy, for example whether nudity, lingerie
  or swimwear is allowed and how it must be disclosed];
- where the shoot takes place, including whether it is a private home [BOARD: private-residence shoot
  policy];
- any risks to health or safety you know of, and what you have done to control them;
- any experience you need the model to have; and
- any expenses you will pay, or expect the model to pay.

If anything changes after the model accepts, tell the model and us through the booking page straight away.
[DEVELOPER: the booking request form does not yet ask for hours, health and safety risks, private-home
location or expenses.]

### 16. Cancellations and refunds

If you cancel a confirmed booking 48 hours or more before the shoot start time, you receive a full refund
of everything you paid (the model's rate and the booking fee). If you cancel less than 48 hours before the
shoot start time, the booking is non-refundable and the model is paid in full. If the model cancels a
confirmed booking, you receive a full refund regardless of timing.

If we cancel a confirmed booking, for example for a safety reason (clause 31), you receive a full refund
of everything you paid, and the model is not paid.

The same rules are in the booking terms of the Model Release and Content Permission, so the model can
enforce them against you directly (clause 12).

### 17. Disputes

**When you can raise a dispute.** If something went wrong with a booking, you can raise a dispute through
the booking page. You can raise a dispute for 48 hours after the shoot ends. We do not release the
model's rate during that time. The model can ask us to look at a booking in the same period by contacting
us. Once the model's rate has been released, it cannot be held back. [DEVELOPER: nothing in the booking
process enforces the 48 hours yet; release is a hand action. A payout guard touches money, so it is
Neil's call (Fable, 30/11/2026).]

**What we do.** While a dispute is open, the model's rate stays where it is. We consider what both of you
tell us and decide whether the money held for that booking is released to the model or refunded to you in
full. Where you and the model both agree a split, we will arrange it. A full refund includes our booking
fee. On an agreed split, we refund the same proportion of our booking fee as of the model's rate. [CEO:
an agreed split needs a part refund, which is not yet proven on test Stripe (Fable, 30/11/2026, finding
5).] We decide fairly and in good faith, on the booking terms and what each of you shows us, and each of
you can respond to what the other says. We tell you both our decision through the booking page. We aim to
decide within 5 working days, and will always decide within 20 working days.

**Our dispute decision governs the platform payment only.** It decides what happens to the money held by
Stripe for that booking, and nothing else. It is not a decision on the legal rights between you and the
model, and it does not stop either of you from pursuing the other by any other lawful route, including the
courts.

**A chargeback is not a way to reopen a dispute.** Asking your bank or card issuer to reverse the payment
is not a way to challenge a dispute we have decided, or to avoid raising one. Clause 18 explains what
happens if you do.

**Bookings by companies in our group.** If the client is a company in our own group (clause 26), the
dispute is decided by an independent person we appoint, who has no role in the client's business.

### 18. Chargebacks and recovering payments

If you have a problem with a booking, you agree to raise it with us first, before asking your bank or card
issuer to reverse the payment (a "chargeback"). Before the model's rate is released, use the dispute
process in clause 17. After that, contact us at legal@roguetalent.co.

A chargeback can reverse the whole payment, including the model's rate, even after it has been released
to the model. Stripe takes it from our account, together with a dispute fee. If you make a chargeback
on a booking that went ahead as agreed, or where we decided the dispute in the model's favour, or where you
had no valid reason under clause 16 or 17 to get your money back:
(a) you must repay us, on demand, the amount charged back and any fee Stripe charged us;
(b) we may set off what you owe us against any refund due to you;
(c) we may suspend your account and decline new bookings until you have repaid us;
(d) we may recover the amount as a debt, together with our reasonable costs of recovery; and
(e) we may charge interest on any amount not repaid within 14 days of our demand, from the date of our
demand until you pay, at 4% a year above the Bank of England base rate.

[BOARD B19: we may also hold new clients to extra checks before their first bookings. Not drafted until
the policy is approved.]

### 19. What we tell you about models

When you view a model's profile, we show you:
- their display name and city;
- their portfolio photos;
- the profile details they add, such as height, measurements, hair and eye colour, experience and the
  kinds of work they do;
- their rates and the days they are free; and
- [ONLY IF LIVE AT LAUNCH: whether their identity check passed (the Verified badge)].

We do not show you a model's legal name, home address, date of birth or ID document, except on a VAT
invoice for a VAT-registered model (clause 14). A model's
acceptance of your booking request confirms that they are willing to do the work you described.

If, within three months after the model is introduced to you, we receive information suggesting that the
model is or may be unsuitable for the work you booked or enquired about, we will tell you without delay
(the same day or, if that is not reasonably practicable, the next business day). A model is introduced to
you when you first contact them through the Platform, for example by sending a booking request or a
message. [DEVELOPER: the review tool must flag a model who has been introduced to a client in the last
three months, so the reviewer knows to tell that client (Fable, reg. 20(5) and (6)).]

---

## Part C - Models

[NOTE FOR REVIEWERS - Conduct Regulations verdicts. Fable reviewed the CEO's Conduct Regulations items on
29/11/2026. Fable's verdicts, and where each lands in these Terms:

| Reg. | Fable's verdict | Where it lands |
| --- | --- | --- |
| 6 | Right (slightly cautious) | Clause 4 (solicitor bracket removed 30/11/2026: Fable, fine as drafted) |
| 8 | Payment structure decided by the board 29/11/2026, not in scope | Clauses 14, 17, 22 and 23 describe the payment |
| 13 | Right | Clause 20; "free to models" notice at sign-up |
| 16 | Not engaged: we charge models no fee | Clause 8 drafting note (no Part C carve-out) |
| 18 | Right | Clause 15; booking form to add hours, health and safety risks, private-home flag, expenses and experience |
| 19 | Right, for confirming willingness only | Clause 19 (acceptance confirms willingness) |
| 20 | Right and mandatory | Clause 19 (three months from introduction; review-tool flag) |
| 21 | Right | Clauses 19 and 25 |
| 25 | Payment structure decided by the board 29/11/2026, not in scope | Clause 23 describes how the model's rate is held |
| 26(3) | Right (Fable L12): no model fees while clients pay a fee; we charge models nothing | Clause 20 |
| 26(4) | **Disclosure**: overreaching, but kept as a disclosure | Clause 26 (group-client label) |
| 27 | Right | Not a Terms clause: advertising rule (below) |
| 27A | Added | Not a Terms clause: advertising rule (below) |
| 28 | Partly wrong in v2 | Clause 24 rewritten around express prior consent |
| 29 | Right | Our own record store (Privacy Notice section 2) |

Regs 9 and 11 are dropped: both were revoked on 08/05/2016 (S.I. 2016/510; checked on legislation.gov.uk,
29/11/2026).

**Advertising wording requirements (regs 27 and 27A), for every advert and outreach message, including
the site, social media and emails or messages inviting models or clients:**
- show our full name: "Rogue Talent is a trading name of Uncommon Enterprises Ltd" (reg. 27(1));
- for each position advertised, say whether it is temporary or permanent work (reg. 27(1)); for us, each
  booking is temporary work;
- advertise a specific position only with the hirer's authority to find models for it (reg. 27(2));
- where an advert gives rates of pay, also state the nature of the work, where it takes place, and the
  minimum experience needed to earn those rates (reg. 27(3)); and
- reg. 27A: an advert published in an EEA state must also be published in English in Great Britain at the
  same time, or in the 28 days before. A website advert counts as published wherever the site can be
  seen, so every advert on our site or social media must be in English and published in Great Britain.

Note: Fable's review tied the "full agency name" requirement to reg. 27A. On legislation.gov.uk (read
29/11/2026) the full-name rule is in reg. 27(1); reg. 27A is the rule on adverts in EEA states. Both are
listed above.]

### 20. Our services to you are free

Our services to you are free. We do not, and will not, charge you any fee for using the Platform or for
any booking, and you keep 100% of your rate. We do not offer models any other paid services.
[DEVELOPER: show a notice at model sign-up that our services are free to models, before the model first
uses them (reg. 13).]

### 21. What we do for you

We show your approved profile to approved clients, pass their booking requests to you with the
information in clause 15, provide the standard booking terms and the booking page, decide disputes about
the booking payment (clause 17) and keep the Platform safe (Part D). Clause 23 explains how the client's
payment reaches you.

### 22. Our role in your bookings

Each booking is a contract between you and the client. We arrange that contract: we pass the client's
booking request to you, provide the standard booking terms (the Model Release and Content Permission) and
record your acceptance. You supply your modelling services to the client, not to us, and the client pays
for them. We do not buy your services or sell them on.

You decide which bookings to accept. We do not negotiate for you, accept bookings for you or sign
contracts on your behalf, and we have no authority to bind you to anything.

The client pays our booking fee for using the Platform. It is our charge to the client. We charge you
nothing (clause 20).

### 23. Your payment

**Where your money is held.** When you accept a booking, the client is charged and your rate goes into
your own Stripe account. It is held there by Stripe until it is released to you after the shoot. If the
shoot is some weeks away, that can be some weeks. By accepting a booking, you agree to your rate being
held in this way.

**When it is released.** We release it once the dispute window in clause 17 (48 hours after the shoot
ends) has closed. If we have not released it by then, it is released automatically five days after the shoot ends. It is not released
while a dispute is open (clause 17). If a client cancels less than 48 hours before the shoot, you are
still paid in full (clause 16), and your rate is released automatically five days after the planned end
of the shoot. Once released, Stripe
pays it into your bank account; how long that takes depends on Stripe and your bank.

**When it goes back to the client.** If the client cancels 48 hours or more before the shoot, if you
cancel, or if a dispute is decided in the client's favour, the money held for that booking goes back to
the client in full, as clause 16 or 17 says. If you and the client both agree a split, we will arrange it
(clause 17).

**Fees and deductions.** We pay Stripe's processing fees, so nothing is taken off your rate for them.
[CEO: confirm on the test Stripe account before use.] Each time your rate is released, we give you a
statement showing the booking, the client, the dates and the amount. We never deduct anything from your rate, except an amount the law requires us to deduct.

### 24. Your information

We share your profile with approved clients and with our reviewers so that we can find you work. We
also share information about you for the purposes of any legal proceedings. Otherwise, we do not share
your information with anyone without your prior consent.

**Your prior consent to safety and police sharing.** When you sign up, we ask for your express consent,
given separately from accepting these Terms, to us sharing information about you:
- with the police, the National Crime Agency or another law-enforcement body, where we reasonably believe
  it is needed to prevent or detect crime or to protect someone from harm;
- with the other party to a booking, where their safety may be affected;
- with a client you have been introduced to, where clause 19 requires us to tell them that you are or may
  be unsuitable for the work;
- with HMRC, for the platform reporting in clause 27, and with a regulator or court where the law requires
  it; and
- with our professional advisers and insurers, in confidence.

We ask for this consent separately so that it is clear and recorded. Our lawful basis under data
protection law is separate, and our Privacy Notice has the detail. [DEVELOPER: a separate, unticked
consent box at model sign-up, with the date recorded.]

### 25. What we tell you about each booking

Before you accept a booking, we show you the client's name and business and the information the client
gave us under clause 15. If we pass anything on to you other than through the booking page, we will
confirm it in writing within three business days.

### 26. Clients connected with us

Some clients may be companies in our own group [for example, brands owned by Look Good Do Good Ltd]. They
book on the same terms, and pay the same booking fee, as any other client. We will tell you on the booking
request when a client is a group company. [DEVELOPER: a "group client" label on the booking request; not
built. DISCLOSURE: Fable's view is that reg. 26(4) does not strictly apply, because we charge models no
fee, but we keep this as a disclosure.]

### 27. Tax and platform reporting

You are responsible for your own tax. If you are registered for VAT, tell us when you set up payouts, so
that VAT is added to your rate and shown on the invoice issued to the client on your behalf (clause 14).
If you are VAT-registered, your VAT invoice must show your VAT-registered name and address. Use a business
address, not your home address, if you can.

The law requires us to report to HMRC each year what models earn through the Platform, and to give you a
copy of what we report. To do this we need your full name, address, date of birth and National Insurance
number or Unique Taxpayer Reference. Stripe collects most of this when you set up payouts; we may ask you
for the rest. If you do not provide it, we may have to pause the release of your payments until you do.
[CEO: check the pause wording against the platform reporting rules before use.]

### 28. Chargebacks after you have been paid

If a client reverses a payment after your rate has been released to you (clause 23), we will not ask you
to repay it, unless you did not attend the booking or the payment was obtained by fraud you were involved
in. In those cases you must repay us on request. We will never deduct the amount from other payments to
you. A problem raised before your rate is released is handled as a dispute under clause 17. [BOARD B19.]

### 28A. Ending our arrangement

You can stop using our services at any time, with no notice, by closing your account. Bookings you have
already accepted still stand unless they are cancelled under clause 16. Money held for a booking that has
taken place, or that the client cancelled late, is still released to you under clause 23. We can end our
arrangement under clause 7.

---

## Part D - Safety, reporting, moderation and complaints

This part explains how we meet our duties under the Online Safety Act 2023.

### 29. Adults only

Rogue Talent is for adults only. Everyone confirms they are 18 or over at sign-up. Every account is
reviewed before it is approved. [ONLY IF LIVE AT LAUNCH - BOARD B16/B17: once approved and built,
describe the identity and 18+ check that gates messaging and bookings for models and clients. Do not
describe a check that is not yet live.]

### 30. What is not allowed

You must not use the Platform to post, send, arrange or encourage anything illegal, including:
- any sexual content involving, or any approach to, anyone under 18;
- sexual exploitation, trafficking, forced labour or coercion of anyone;
- sharing or threatening to share intimate images without consent;
- fraud, scams, fake profiles, or photos of someone else presented as your own;
- harassment, stalking, threats, or abuse based on race, religion, sex, sexual orientation, disability or
  any other protected characteristic;
- terrorism content; and
- buying or selling illegal goods or services.

You must also not post nudity or sexual content in a profile or a message [BOARD: confirm, as part of the
adult content policy], ask anyone to move a booking or payment off the Platform, or try to contact a model
or client off the Platform before a booking is confirmed [BOARD: confirm].

### 31. How we moderate

- **Before anything is visible:** every account and every model profile is reviewed by a member of our
  team before it is approved. [ONLY IF LIVE AT LAUNCH: Changes to a model's photos after approval are
  reviewed again.] [CEO: true only once B24(c) is built.]
- **After that:** we review every report we receive (clause 32).
- **What we can do:** remove content; hide a profile; pause or cancel bookings; suspend, decline or ban an
  account; and tell the other party to a booking where their safety may be affected.
- **Tools:** we do not currently use automated scanning tools to find illegal content. Our team reviews
  accounts and reports by hand. [CEO: confirm before use.]
- **Reporting to the authorities:** we report child sexual abuse material to the National Crime Agency, as
  the law requires. If someone may be at immediate risk, we call 999. Where we suspect a child is at risk,
  or trafficking or modern slavery, we report it to the police and the Modern Slavery Helpline. We may share
  information with the police and other authorities where the law allows, to prevent or detect crime or to
  protect someone from harm.
- **Records:** we keep records of reports and the action we take, for the periods in our Privacy Notice.

### 32. How to report something

Anyone can report a profile, a message, a booking or a person, whether or not they have an account:
- use "Report a safety concern" on any profile, on any booking, or in the footer of every page; or
- email safety@roguetalent.co.

We aim to review reports within one working day, Monday to Friday. [BOARD: confirm a deputy safety lead
who covers when the safety lead is away (B25 proposes one) before this is published.] **This is not an
emergency service. If you or
anyone else is in immediate danger, call 999.**

### 33. Complaints and appeals

You can complain to us if:
- you think content on the Platform is illegal or breaks these Terms, and you are not happy with how we
  dealt with your report;
- we removed your content, restricted your account, or took other action against you, and you think we
  were wrong (an appeal); or
- you think we are not meeting our duties under the Online Safety Act 2023.

To complain, email legal@roguetalent.co with "Complaint" in the subject, saying what happened and what you
would like us to do. We will acknowledge your complaint within [2] working days and tell you our decision,
and what we have done, within [10] working days. A person who was not involved in the original decision
will look at an appeal. If we find we got it wrong, we will put it right, for example by restoring your
content or account. [BOARD: confirm the timescales.]

You can also tell Ofcom, which regulates online safety, though Ofcom does not decide individual complaints.

### 34. Who is accountable

[NAME], [ROLE], is the person accountable to the board of Uncommon Enterprises Ltd for our compliance with
our illegal content, reporting and complaints duties under the Online Safety Act 2023.

### 35. Emergencies

Rogue Talent is not an emergency service and our safety inbox is not monitored around the clock. If you or
anyone else is in immediate danger, call 999. For non-emergency police matters, call 101. To report
modern slavery, call the Modern Slavery Helpline on 08000 121 700.
