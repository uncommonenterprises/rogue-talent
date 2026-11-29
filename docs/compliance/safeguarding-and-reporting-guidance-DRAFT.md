# Safeguarding and reporting guidance - reviewers and safety leads (DRAFT)

| | |
| --- | --- |
| **Status** | **DRAFT** - not approved. Sections 9 and 10 are **proposals for the board** (safety policy is reserved to the board). Nothing here is published. |
| **Covers** | "Flag a safety concern" in the review tool; the flagged-case outcome screen (R08, `docs/design/review-tool/R08-flagged-case.html`); safety reports from `/report-concern` |
| **Owner** | [NAME], safety lead. Approved by [NAME], accountable person for online safety |
| **Drafted by** | CEO (Claude), 29/11/2026 |
| **Date** | 29/11/2026 |
| **Review date** | Before go-live (once the board has decided section 9); after the first 6 weeks of invite-only; then by **29/11/2027** |
| **Source** | Fable L10 and L15 (`docs/ceo/advisor-2026-11-29-legal-accounting.md`); Fable "missed" item 5 |

AI-drafted; not legal advice. Phone numbers were checked on 29/11/2026 (section 11). Check them again before go-live and at every review.

---

## 1. Who this is for, and the five rules

**Reviewers** check new accounts and press "Flag a safety concern" when something is wrong. **Safety leads** (and admins) decide flagged cases on the R08 screen, handle safety reports, and make any external report.

**The five rules:**
1. **Someone in immediate danger: call 999 first.** Then flag or record it.
2. **Don't contact the person about a concern**, and don't ask them to email ID documents.
3. **Never download, screenshot, copy, forward or email an image you think may show a child in a sexual or indecent way.** Doing so can itself be a criminal offence. Describe it in words instead ("photo 3"), flag it, and leave it where it is.
4. **Write facts, not opinions.** What you saw, where, and when. Your note may be read by the police, or by the person in an access request.
5. **Don't decide alone what you are unsure about.** Flag it. A flag hides the profile at once, alerts the safety inbox and sends the person nothing. That is the safe default.

---

## 2. What happens when you press "Flag a safety concern" (as built, 29/11/2026)

- The profile is hidden and cannot be approved, declined or reopened by anyone until a safety lead decides it.
- Clients lose booking and enquiry rights.
- The person is **not** emailed. Their status page still says their profile is under review.
- An alert goes to safety@roguetalent.co with:
  - the category;
  - your note;
  - the user id;
  - who flagged;
  - a case id.
- The details are sealed so that only the server can read them.

**Known limits of the current build. Safety leads must know these:**
- A flag does not cancel bookings or conversations already in progress. A flagged model can still accept a paid request (Fable finding 3; fix in hand, PC-05). **Check open bookings by hand in Console after every flag on an approved person.**
- A flagged case cannot yet be closed in the tool. The R08 screen is designed but not built (PC-04). Until it is, record the decision in the interim case log (section 6) and act through Console.
- If the alert email fails to send, it is not re-sent automatically (Fable finding 9). After every flag, check that the alert has arrived.

---

## 3. What counts as a concern

Flag it if you see any of the following. You do not need to be sure. "I am not certain, but ..." is a good note.

### 3.1 Suspected under 18 (category: "Suspected under 18")

- They look under 18 in any photo.
- School uniform, school or college references, GCSEs or A levels, "sixth form", birthdays that don't add up.
- The bio or messages mention parents' permission, curfews or school hours.
- The 18+ check has failed (`age_check_failed`). The tool already alerts on this, but flag it if you see an account that has failed and is still active.

### 3.2 Signs of coercion, control or trafficking (category: "Signs of coercion or pressure")

- Someone else appears to run the account: "my manager will reply", messages written about the model in the third person, or a third party's contact details.
- The same phone number, email pattern, photos, backgrounds or bio wording across several model accounts.
- The model does not seem to control her own money: payout details in another person's name, or talk of "giving the fee to" someone.
- Signs she is not free to come and go: someone drives her and waits; she cannot travel alone; her ID is held by someone else.
- Scripted, very similar bios; recent arrival in the UK combined with any of the above.
- Rates far below market, or "any shoot, any time".

### 3.3 Photos that may not be theirs (category: "Photos may not be theirs")

- Photos look like a known model, celebrity or stock imagery.
- Different people across the photos; professional campaign images with watermarks or credits from other people.
- A model reports that her photos are being used on another profile.

### 3.4 Sexual exploitation, adult content and intimate images (category: "Other", say which in the note, until the categories are added: PC-02)

- Nude or implied-nude images; images that look sexual rather than commercial.
- A bio or messages offering "private", "discreet", "companionship" or "extras".
- A client asking for nudity, sexual content, "private shoots", "content for my page", or for the model to come alone or drink.
- Someone saying intimate images of them are on the platform, or were taken or shared without consent.

### 3.5 Client red flags

- Business details that don't check out; a residential address given as a business; a website that doesn't match.
- Pushing to move to WhatsApp or personal email early; offering to pay outside the platform.
- Asking a model to pay for anything (a test shoot, portfolio, registration). We never charge models, and no genuine client does either.
- "TFP" (unpaid) offers, especially at a private residence.
- Repeated enquiries to a model who has declined; questions about where she lives or when she's free that have nothing to do with the job.

### 3.6 Fraud

- Fake identity, stolen photos (see 3.3), stolen cards, chargebacks, phishing links in messages, impersonating Rogue Talent.

---

## 4. What to do

### 4.1 Reviewers

1. **Immediate danger?** Call 999. Then continue.
2. Open the profile in the review tool and press **Flag a safety concern**.
3. Choose the category. If none fits, choose "Other" and name the concern in the first line of your note.
4. Write a factual note: what you saw, which photo or field, and anything that made you uncertain. No guesses about someone's private life.
5. Do not approve, decline or contact the person. Do not save copies of anything.
6. If you learn something more later, email safety@roguetalent.co with the case id. Do not reply on the platform.

### 4.2 Safety leads: for every new flag or safety report

1. **Within the same working day** (the published promise for reports). For flagged cases, aim for 24 hours, weekends included (section 9.3).
2. Check that the alert arrived. Open the case.
3. **Triage.** Put it in one of the priorities in 4.3 and act on it in that order.
4. Check for **open bookings or conversations** involving the person (Console). Where a model may be at risk at an upcoming shoot, contact her by phone on her own number, and do not mention the concern to the client.
5. **External report**, if section 5 requires one. Make the report yourself first, then record it ("Escalate externally" on R08, or the interim log). An external report does not close the case.
6. **Decide the outcome** on R08 (or the interim log, with the Console actions):
   - **Clear the flag:** choose the reason (over 18 confirmed; photos confirmed as hers; no sign of coercion after checking; raised in error; other) and say what you checked. For a suspected under 18, clear only if Stripe identity shows Verified, or you record exactly what you checked (B13(5) proposal).
   - **Decline:**
     - default **no email** for suspected under 18, coercion and other (the person sees a neutral message, no reason, no resubmit, and a contact route: B13(1)-(2) proposal);
     - the standard decline email only where the concern was stolen photos and nobody looks at risk.
   - **Suspend or ban:** no email. Suspend can be lifted by an admin; ban is permanent.
7. If you raised the flag yourself, ask the other safety lead to decide where possible. If you decide anyway, it is recorded.
8. Record the outcome (section 6).

### 4.3 Priorities

| Priority | What | Act |
| --- | --- | --- |
| 1 | Someone in immediate danger; a child at risk of serious harm now; suspected CSAM with signs of ongoing abuse | 999 now. NCA Priority 1 report immediately (section 5.3) |
| 2 | Suspected child on the platform; suspected CSAM imagery; grooming; trafficking or coercion; a model at risk at an upcoming shoot | Same day, weekends included |
| 3 | Intimate image abuse; sexual exploitation without immediate risk; harassment or stalking | Same working day |
| 4 | Stolen photos, fraud, other | Same working day |

---

## 5. Who to call, and who reports

**Who reports:** the **safety lead** makes every external report, except that anyone (reviewer, safety lead or admin) who believes someone is in immediate danger calls 999 themselves without waiting. Reviewers do not report to the police or helplines themselves for anything else. They flag, and the safety lead reports.

There is **no general legal duty** on us to report crime. The exception is the duty to report CSEA content to the NCA (Fable L15). The reporting rules below are our policy, so that a non-specialist never has to judge alone whether to report.

### 5.1 Immediate risk: 999

Anyone in danger now, a crime in progress, or a child at immediate risk.

### 5.2 Suspected child, or trafficking or coercion: police 101, and the Modern Slavery and Exploitation Helpline

- **Suspected child on the platform:**
  - report to the police on **101**, giving the case details and what was seen;
  - for advice on a concern that is not an emergency, the **NSPCC Helpline (0808 800 5000)** advises adults worried about a child;
  - if there are sexual images, grooming or a sexual request, also make the NCA report (5.3).
- **Suspected trafficking, forced work or coercion:**
  - report to the police on **101**;
  - call the **Modern Slavery and Exploitation Helpline on 08000 121 700** (free, confidential, 24 hours, 365 days; phone or webform, not text or WhatsApp) for advice and to pass on information.
- In both cases, record who you spoke to, when, what you said and any reference number.

### 5.3 Child sexual exploitation and abuse content: the National Crime Agency (legal duty)

- **When:** we detect content that appears to be CSEA. That means sexual or indecent images of someone who may be under 18, or grooming (an adult trying to get a child into sexual contact or to share images), found by a reviewer flag, a user report or any other way. Fable to confirm the test the safety lead should apply ("reasonable grounds to infer", Ofcom's illegal content judgements guidance).
- **How:** the NCA CSEA Industry Reporting Portal. Only a registered organisation administrator, deputy or authorised person may use it.
- **Registration:** we must register before we can report. Do it before go-live (risk assessment action A3).
- **Priority 1:** an immediate threat to a child's life or of serious harm. Report **immediately**, after calling 999.
- **Priority 2:** a risk of serious harm in the near future. As soon as reasonably practicable.
- **Priority 3:** everything else. Without undue delay.
- **Information:** what the portal asks for. If something is not yet available, send an initial report and a supplementary one later.
- **Keep:** the NCA reference for 5 years; the content and the data sent for 1 year (section 7).

### 5.4 Intimate image abuse

1. Hide the content (flag or Console).
2. Tell the affected person what we have done, if they are the one who reported it.
3. Point them to the **Revenge Porn Helpline (0345 6000 459, adults)** and **StopNCII.org**.
4. If a crime is alleged, they can report it to the police on 101, and we will co-operate. If the person may be under 18, it is CSEA: see 5.3.

### 5.5 Fraud

- Suspend the account if there is clear evidence.
- The affected person can report to **Report Fraud (0300 123 2040, reportfraud.police.uk)**. Report Fraud replaced Action Fraud on 04/12/2025 and covers England, Wales and Northern Ireland; in Scotland, police on 101.
- Payment disputes go through Stripe.

### 5.6 Proscribed organisations

Ban the account, record it and tell the police on 101.

### 5.7 Requests from the police

- Disclose only on a written request: a police data protection request form, or an email from a police address that you verify by calling the force back on a number you look up yourself.
- In an emergency, a phone request is enough, but record it at once.
- Disclose the minimum. Record what, to whom, why and when on the case. See the appropriate policy document.

---

## 6. How to record it

**The R08 record (once PC-04 is built)** captures each event, append-only:
- flag raised;
- safety alert sent (and whether it succeeded);
- notes;
- outcome, with reason and what was checked;
- the email decision;
- an external escalation record (to whom, what, when, reference);
- reopening.

Design change for PC-04: add "Modern Slavery and Exploitation Helpline" to the "Reported to" list, which currently offers police, NSPCC, CEOP or the National Crime Agency, local authority children's services, and someone else.

**Until PC-04 is live, use an interim case log.** It is a restricted document that only safety leads can open; the accountable person sets where it lives. It must **not** be on the person's Sharetribe record, in a shared folder, or forwarded by email. One row per event, with:
- case id;
- user id;
- date and time;
- who;
- the event (flag, note, outcome, external report);
- the category;
- what was checked or said;
- external body and reference;
- the email decision;
- open bookings, and what was done about them.

**Never record:**
- copies of images;
- ID document details;
- dates of birth (write "over 18 confirmed by Stripe" instead);
- opinions unrelated to the concern.

---

## 7. Retention and handling

| Record | Kept for |
| --- | --- |
| Case upheld (any action: decline, suspend, ban, external report) | **6 years** from closure |
| Case cleared (no action) | **12 months** from closure |
| NCA report reference | **5 years** from issue |
| CSEA content and the data sent to the NCA | **1 year** from the report, then deleted. The case record follows the 6-year rule |

**How to handle suspected CSEA content.**
- Leave it where it is, hidden (flag or Console).
- Do not download it.
- Restrict access to safety leads.
- Report it to the NCA.
- At the end of the one-year period, delete it in Console and record the deletion.

Open point: how Sharetribe stores and deletes images on hidden or closed listings (risk assessment action A4).

The privacy notice will state these periods. The data protection lead runs a monthly deletion check.

---

## 8. Looking after yourself

Reviewing safety concerns can be upsetting.
- You can stop and hand a case to the other safety lead at any time.
- If you see something distressing, tell the accountable person.
- No reviewer should be expected to look at suspected abuse material more than is needed to flag it.

---

## 9. PROPOSALS FOR THE BOARD - safety policy (not in force until decided)

Fable flagged (missed item 5) that we have no stated policy on adult content or private-residence shoots, and that the risk assessment needs one. These are the CEO's recommendations.

### 9.1 Adult content policy - PROPOSAL

**Recommendation: no nudity and no sexual content anywhere on Rogue Talent at launch.**
- **Portfolios:** no nude or implied-nude images; nothing sexual in pose or context. Lingerie and swimwear are allowed as normal commercial categories, which the model chooses on her profile. This is already the reviewer check "No nudity in photos"; the policy makes it a written rule.
- **Shoots booked through Rogue Talent:**
  - no nudity (including implied or "artistic" nude);
  - no sexual content;
  - no adult or subscription-site content;
  - no glamour work involving nudity;
  - no companionship or escorting.

  The client confirms this at checkout (PC-12).
- **Remove "TFP" from the shoot types** (PC-12). Unpaid "time for prints" shoots are a known way to approach models for exploitation, and they make no sense on a paid platform.
- **Breach:** a client who asks for nudity or sexual content is suspended pending review. A model can cancel with no penalty, and the cancellation reason already exists ("I received inappropriate or explicit messages").
- **Why:**
  - it is the simplest rule a one-person safety team can enforce;
  - it removes the riskiest category of booking;
  - it matches the licence's existing ban on pornographic use;
  - it keeps us clear of Ofcom's separate pornography duties.

  Artistic or implied nude for verified, established clients can be considered after launch, with evidence.
- **Alternative:** allow implied nude where the model opts in and the client is an identity-verified limited company. Not recommended for launch: it needs new controls (opt-in, a chaperone right, a closed set) that we have not built.

### 9.2 Private-residence shoot policy - PROPOSAL

What exists today (built on test):
- the client must say if the shoot is at a private residence and give the exact address (SAF-10);
- the model sees a safety note (SAF-11);
- she can switch off residence shoots, and clients get a generic "not available" (SAF-13/14);
- she can share a shoot summary through her own apps (SAF-17);
- she can decline any request.

**Recommendation for invite-only:**
1. **Model opt-in, not opt-out.** Change the switch to "I accept private-residence shoots", **off by default** (PC-11c). The model chooses to accept these; she is not asked to remember to refuse them.
2. **Only identity-verified limited-company clients can book residence shoots** at launch.
   - Sole traders cannot, until the SAF-06 rule is built (completed bookings with positive reviews: PC-11b).
   - At invite-only this can be enforced by the safety lead checking each residence request, because the clients are hand-picked.
3. **The client says who will be present** for residence shoots (PC-11d). If that question is not built, remove the claim from the Console Safety and FAQ pages.
4. **The model may bring a companion** to any shoot, at no cost to the client, and the client may not object. This goes in the Terms.
5. **The server-side residence block must fail closed on live** (PC-11a).
- **Why:** residence shoots have legitimate uses (small brands, interiors, lifestyle), so a ban would cost bookings. But they are the highest-risk setting on the platform (the safety scope noted "consider simply not allowing residence shoots in v1"). These five rules keep the legitimate cases and put the model in control.
- **Alternative: ban residence shoots during invite-only.** Simplest, no build needed. Reasonable if the board wants zero residence risk for the first 4-6 weeks. Recommended only if PC-11a and PC-11c cannot be ready for go-live.

### 9.3 Related decisions the board should make with these

| # | Decision | Recommendation |
| --- | --- | --- |
| a | **Safety leads** (B13(3)) | [NAME] as lead, plus one named deputy [NAME]; a reminder to the safety inbox and the accountable person if a case is open more than 24 hours (PC-21) |
| b | **Weekend cover** | Keep the published promise (same working day, weekdays). During invite-only, add one daily check of the safety inbox at weekends for priority 1 and 2 matters (about 2 minutes a day at this volume). The R08 design already counts weekends for flagged cases |
| c | **Mandatory external reporting** (R08 open question 7) | Always report: any suspected child on the platform (police 101); any suspected CSEA content or grooming (NCA, legal duty); any suspected trafficking or coercion (police 101, plus the Modern Slavery and Exploitation Helpline). The safety lead reports, within the priority timings in 4.3 |
| d | **Retention** | 6 years upheld, 12 months cleared (Fable L15), stated in the privacy notice |
| e | **B13 items 1, 2, 5 and 6** | As already recommended: no email for under-18 and coercion; a neutral message with a contact route; the standard for clearing a suspected under-18; a flag after approval with live bookings handled by hand |
| f | **Access log** (R08 open question 9) | Yes: record who opened each flagged case |

---

## 10. Product changes this guidance depends on

PC-01 (report links), PC-02 (report categories and opt-out), PC-04 (R08 stage 2b, plus the helpline in "Reported to"), PC-05 (stage 2 hardening), PC-11 (private residence), PC-12 (adult content), PC-21 (24-hour reminder). Full table: `osa-illegal-content-risk-assessment-DRAFT.md`, section 8.

---

## 11. Contacts (checked 29/11/2026 unless marked)

| Who | Number / route | Notes |
| --- | --- | --- |
| Emergency | **999** | Immediate danger |
| Police, non-emergency | **101** | Suspected child, trafficking, coercion; crimes not in progress |
| Modern Slavery and Exploitation Helpline (Unseen) | **08000 121 700** | Free, confidential, 24 hours, 365 days. Phone or webform; not text or WhatsApp |
| NSPCC Helpline | **0808 800 5000**, help@nspcc.org.uk | For adults worried about a child. Phone hours vary (weekdays); email 24/7 |
| National Crime Agency | CSEA Industry Reporting Portal | Legal duty for CSEA content. Register first |
| Revenge Porn Helpline | **0345 6000 459** | Adults only; weekdays about 10:00-16:00. Older material shows 0845, which is out of date |
| StopNCII | stopncii.org | Helps adults stop intimate images being shared (not re-checked this session) |
| Report Fraud (City of London Police) | **0300 123 2040**, reportfraud.police.uk | Replaced Action Fraud 04/12/2025. England, Wales and Northern Ireland |
| Childline | 0800 1111 | For a child to call themselves (not re-checked this session) |
| Our safety inbox | safety@roguetalent.co | Alerts from flags and reports. Make sure it is monitored and not bouncing (the Console still shows .com addresses: action A6) |
