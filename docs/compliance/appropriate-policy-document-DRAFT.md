# Appropriate policy document - safeguarding and crime prevention (DRAFT)

| | |
| --- | --- |
| **Status** | **DRAFT** - not approved. For advisor (Fable) review, then adoption by the controller. |
| **Controller** | Uncommon Enterprises Ltd, trading as Rogue Talent (company number [NUMBER], [REGISTERED OFFICE]) |
| **Owner** | [NAME], data protection lead |
| **Drafted by** | CEO (Claude), 29/11/2026 |
| **Date** | 29/11/2026. In force from the first processing of real users' data (go-live), once adopted |
| **Review date** | Before go-live; then by **29/11/2027**, and whenever the processing it covers changes |
| **Legal basis for this document** | Data Protection Act 2018, Schedule 1, Part 4 (paras 38-41) |

AI-drafted; not legal advice. Fable's L15 says sharing for safeguarding and crime prevention is lawful under the DPA 2018 conditions, and that we should write an appropriate policy document. This is it. It sits alongside `dpia-DRAFT.md` and `safeguarding-and-reporting-guidance-DRAFT.md`.

---

## 1. What this document is for

Schedule 1 of the DPA 2018 lets us process special category data and criminal offence data under certain conditions. For most of the conditions in Part 2, we must have an "appropriate policy document" in place. It must explain:
- how we comply with the data protection principles (Article 5 UK GDPR);
- our policies on keeping and deleting the data.

This document covers only the safeguarding and crime-prevention processing described in section 2. It does **not** cover:
- **ethnicity on model profiles**, which relies on explicit consent (Article 9(2)(a)) and needs no appropriate policy document;
- **biometric selfie matching by Stripe Identity**, which relies on explicit consent collected in Stripe's flow (see the DPIA, Step 4).

---

## 2. Description of the data processed

| Processing | Special category or criminal offence data involved |
| --- | --- |
| **Account review and flagged cases.** A reviewer flags a concern about a model or client (suspected under 18, photos may not be theirs, signs of coercion or pressure, other). The safety lead decides the outcome, may record an external report, and keeps notes | **Criminal offence data:** allegations or suspicions of offences (child sexual exploitation, trafficking, coercive control, fraud, intimate image abuse). **Special category data** that can appear in notes: sex life, health, racial or ethnic origin (from photos or descriptions) |
| **Safety reports** (`/report-concern`) from users and visitors | As above; free text about the reporter and about third parties |
| **Age-check outcomes.** A sticky `age_check_failed` flag when a verified ID shows someone is under 18, and a safeguarding alert to the safety inbox (user id and category only) | Not special category in itself. It is treated with the same care because it identifies a probable child |
| **Reports and disclosures** to the National Crime Agency (CSEA content, a legal duty), the police (999 or 101), the Modern Slavery and Exploitation Helpline, and responses to police requests | Criminal offence data; sometimes special category data |

---

## 3. Schedule 1 conditions relied on

| Condition | DPA 2018 Schedule 1 | When we rely on it |
| --- | --- | --- |
| **Preventing or detecting unlawful acts** | Part 2, para 10 | Flagging, investigating and acting on suspected offences; refusing, suspending or banning accounts; reporting to the police. Consent is not sought, because asking would prejudice the purpose (for example, asking a suspected trafficker's account for consent). The processing is necessary for reasons of substantial public interest |
| **Safeguarding of children and of individuals at risk** | Part 2, para 18 | Protecting a person under 18, or an adult at risk of neglect or of physical, mental or emotional harm (for example, a model who may be controlled or coerced). Used where consent cannot be given, we cannot reasonably be expected to get it, or getting it would prejudice the protection. Substantial public interest |
| **Regulatory requirements** (to be confirmed by Fable) | Part 2, para 12 | Our Online Safety Act 2023 illegal content duties require us to judge whether content or conduct on the service is illegal, and to act on it. The processing helps us comply with that requirement |
| **Extension to criminal offence data** | Part 3, para 36 | Applies the Part 2 conditions above to criminal offence data (Article 10 UK GDPR; DPA 2018 s.10(5)) |

Related bases that do not need this document, recorded for completeness:
- **Reporting CSEA content to the NCA.** A legal obligation: Online Safety Act 2023 s.66, and the Online Safety (CSEA Content Reporting by Regulated User-to-User Service Providers) Regulations 2026, SI 2026/268. Article 6(1)(c). The Schedule 1 conditions above cover the special category and criminal offence aspects.
- **Calling 999 where someone is in immediate danger.** Vital interests: Article 6(1)(d) and Article 9(2)(c).
- **Disclosing to the police on request.** The Schedule 2, Part 1, para 2 exemption (crime and taxation), so far as telling the person would be likely to prejudice the prevention or detection of crime.

---

## 4. How we comply with the data protection principles

### (a) Lawfulness, fairness and transparency

- We process this data only under the conditions in section 3.
- The privacy notice will say, in plain English (Fable L4):
  - that every account is reviewed by a person;
  - that we act on safety concerns;
  - that we may share information with the police and the NCA;
  - that we may not tell someone why an account was declined where telling them could put someone at risk;
  - how long we keep safety records.
- Fairness:
  - clearing a flag is the first outcome the safety lead considers;
  - a person declined, suspended or banned after a flag sees a neutral message and a contact route, and can ask for the decision to be reviewed (PC-16);
  - before a permanent ban for conduct, a person is told the reason and can respond (SAF-34), unless doing so would put someone at risk.

### (b) Purpose limitation

- Safety data is used only for:
  - keeping users and others safe;
  - preventing and detecting crime;
  - meeting our Online Safety Act duties.
- It is never used for marketing, ranking or pricing.
- It is not shared with clients or models, except where a model needs to know something to stay safe, and then only the minimum.

### (c) Data minimisation

- **Built:**
  - reviewers see an allow-listed view (no email, phone, date of birth, decline note, identity session id or Stripe details);
  - flag details are sealed so that only the server can read them;
  - safeguarding alerts carry a user id and category, never a date of birth or document detail;
  - we never hold ID documents.
- **To do:** stop writing safety report text, names and emails to server logs (PC-03).
- **Rules for people:**
  - case notes record facts that are relevant to the decision, not opinions or speculation about unrelated matters;
  - disclosures to the police contain only what the request needs.

### (d) Accuracy

- Notes are append-only: a correction is a new entry, so the record shows what was known when.
- A cleared flag is recorded as cleared, with what was checked.
- External reports record what was said, to whom, when and any reference number.

### (e) Storage limitation

See section 5.

### (f) Integrity and confidentiality (security)

- **Access:**
  - case details are visible only to named safety leads and admins (roles held in operator-only metadata, checked on the server on every request);
  - reviewers see the category and note of an open flag, but not the safety lead's notes, the escalation record or the reason for closure.
- **Encryption:** the flag record is encrypted (AES-256-GCM) with a server key (`REVIEW_CASE_KEY`). The key is held only in the hosting environment, never in the repository (the repository is public).
- **Suspected child sexual abuse material** is never downloaded, copied, screenshotted, emailed or forwarded. It is hidden in place and reported to the NCA (safeguarding guidance, section 7).
- **Access to the safety inbox** is limited to the safety leads.
- **Staff:**
  - everyone with access signs the reviewer undertaking (L8) and is trained before access;
  - "log in as" sessions are refused for review actions (PC-05, Fable finding 11);
  - an access log records who opened a flagged case (PC-04).

### Accountability

- Each disclosure, and each decision to withhold information from an access request, is recorded on the case.
- The DPIA records the risks and measures.
- This document is reviewed at least annually.

---

## 5. Retention and erasure

| Record | Kept for | Then |
| --- | --- | --- |
| Flagged case or safety report where action was taken (decline, suspension, ban, external report) | **6 years** from case closure | Deleted, or anonymised for statistics |
| Flagged case or safety report cleared with no action | **12 months** from case closure | Deleted |
| NCA report reference number | **5 years** from issue (SI 2026/268 reg 8(1)(a)) | Deleted |
| CSEA content, the information sent to the NCA, and the associated user data | **1 year** from the report (reg 8(1)(b)) | The content is deleted. The case record follows the 6-year rule |
| Record of a disclosure to the police or a helpline | With the case | As the case |
| `age_check_failed` flag | Life of the account, plus 6 years | Deleted |

- The data protection lead runs a deletion check each month until deletion is automated.
- Where a record must be kept longer, the reason is recorded on the case: for example, a live police investigation, a legal claim, or a request from the NCA.

---

## 6. Keeping and reviewing this document

- This document is kept for as long as we process data under these conditions, and for at least **6 months after that processing ends** (Schedule 1, para 40).
- It is reviewed by **29/11/2027**, and sooner if the processing changes.
- It is made available to the Information Commissioner on request.

**Additional records (Schedule 1, para 41).** Our record of processing activities will note, for this processing:
- the Schedule 1 condition relied on;
- the Article 6 basis;
- whether the data is kept and erased in line with section 5, and if not, why not.

| Adopted by | Date |
| --- | --- |
| [NAME], for Uncommon Enterprises Ltd | [DD/MM/YYYY] |
