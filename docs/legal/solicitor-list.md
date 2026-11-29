# Solicitor list - Rogue Talent

One place for everything waiting on the solicitor. Started 07/11/2026; until now the items were
spread across the decision log, `docs/compliance-open-items.md` and `docs/live-launch-runbook.md`.
Those stay the detailed sources. This list is the brief.

Status key: **OPEN** = not yet with the solicitor. **SENT** = with the solicitor. **DONE** = signed off.

| # | Item | Why it needs a solicitor | Source | Status |
| --- | --- | --- | --- | --- |
| L1 | Content licence wording (contract v3) | Hard launch gate: in-app contract copy stays DRAFT until signed off | `docs/legal/rogue-talent-content-licence-DRAFT.md`, `docs/live-launch-runbook.md` D3 | OPEN |
| L2 | Licence summary boxes vs the contract | The short summaries say clients can't pass content on; the contract allows sharing with their own clients and partners. The "No AI" point may not be in the contract at all. Both are marked DRAFT | Decision log, booking build stage 3 | OPEN |
| L3 | Model agreement version | No stored version of the agreement a model accepted | Decision log, booking build stage 3 | OPEN |
| L4 | Terms, Privacy/GDPR, DPAs, cookie policy + consent banner, content-moderation policy | Standard launch legal pack | `docs/compliance-open-items.md` | OPEN |
| L5 | Age assurance approach | Tick box at sign-up plus 18+ from the Stripe-verified ID; is this enough? | `docs/specs/account-status-lifecycle.md` (amendment 28/09) | OPEN |
| L6 | Ethnicity search filter | Special-category data used as a filter | Decision log | OPEN |
| L7 | B08 request-screen trust sentence | Public verification claim wording | Decision log, booking build stage 3 | OPEN |
| L8 | **Reviewer confidentiality agreement** (added 07/11/2026, Neil: "Yes, do it") | Reviewers other than Neil see photos, ID-check status, city and client company details. Short agreement: use only for reviewing, no off-platform contact with anyone reviewed, don't copy or keep anything | Review tool design, decision 3 | OPEN |
| L9 | **Privacy notice line on review** (added 07/11/2026) | Tell users their submission is reviewed by members of the Rogue Talent team | Review tool design, decision 3 | OPEN |
| L10 | **Reviewer safeguarding guidance for "Flag a safety concern"** (added 07/11/2026) | What counts as a concern (suspected under-18, stolen photos, coercion), what the reviewer does, who decides next | Review tool design, decision 1 | OPEN |
| L11 | **Model availability visible through the public API** (added 29/11/2026, CEO decision) | The profile shows free dates only to approved clients, but Sharetribe's public API still lets anyone technical fetch a model's free/busy days (no times, locations or client details). Is that acceptable under UK GDPR and our privacy notice, and does the privacy notice need to say so? | Decision log 29/11/2026; F8 developer privacy check | OPEN |
| L12 | **Employment agency status** (added 29/11/2026, advisor flag) | Is Rogue Talent an "employment agency" or "employment business" under the Employment Agencies Act 1973 and the Conduct of Employment Agencies and Employment Businesses Regulations 2003? GOV.UK has specific rules for fashion and photographic model agencies (fees, client vetting, records). If yes, what must change before launch? | Advisor review 29/11/2026; gov.uk/entertainment-and-modelling-agencies | OPEN |
| L13 | **Online Safety Act duties** (added 29/11/2026, advisor flag) | As a user-to-user service (profiles, messaging, bios), which Online Safety Act duties apply to us (illegal content risk assessment, reporting, children's access assessment)? Wider than L5 (age assurance) | Advisor review 29/11/2026 | OPEN |
| L14 | **Usage licence tiers** (added 29/11/2026, advisor recommendation) | The current licence gives clients a perpetual worldwide buyout inside the day rate. Draft a tiered option too (standard term, paid extended buyout) so the board can choose; check unfair-terms risk of the current buyout | Advisor review 29/11/2026; L1 | OPEN |
| L15 | **Flagged safety cases: reporting duty and record keeping** (added 29/11/2026, from the R08 design) | When are we required to report a suspected child or coercion case externally (police, NSPCC, others), and who makes the report? How long may we keep case notes, including for people who were cleared, and what must the privacy notice say? Pairs with L10 | docs/design/review-tool/R08-flagged-case.html notes | OPEN |

**Fable-first pass done 29/11/2026** (`docs/ceo/advisor-2026-11-29-legal-accounting.md`): only L12 (in full) and a light-touch wording review of the licence v4 and Terms remain for a solicitor. Every other item is answered in-house; the Status column is updated as each answer is acted on.

Accountant items (VAT agent-vs-principal, DAC7) are tracked separately in `docs/compliance-open-items.md`.

**Proposed tranches (advisor, 29/11/2026):** A, the launch gate: L1, L2, L4, L5, L11, L12, L13 (and L14 drafting). B, can follow: L3, L6, L7, L8, L9, L10.

Also not legal-advice items but missing before launch: ICO registration (data protection fee) and business insurance (public liability, professional indemnity, cyber). Tracked in `docs/compliance-open-items.md`.
