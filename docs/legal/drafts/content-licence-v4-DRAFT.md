# Rogue Talent - Model Release and Content Permission - DRAFT v4

**Status:** DRAFT v4, prepared 29/11/2026. Not in use with real users. Not legal advice.
For Fable's review first, then a fixed-fee light-touch wording review by a solicitor
(`docs/ceo/packs/solicitor-brief-v2.md`). Nothing here goes live until the board approves it.

**Supersedes:** v3, `docs/legal/rogue-talent-content-licence-DRAFT.md`.

**Source of the changes:** Fable's L1 answer and the contracting company wording in
`docs/ceo/advisor-2026-11-29-legal-accounting.md`. Where v3 wording is carried over unchanged it is
quoted as it stands, except that long dashes are shown as normal dashes and v3's inline solicitor notes
are moved to the review list at the end.

---

## Change log (v3 to v4)

| # | Where | Change | Why |
| --- | --- | --- | --- |
| 1 | Title | "Content Licence & Model Release" becomes "Model Release and Content Permission". | Fable L1 fix 1. The model owns no copyright in the photos and the UK has no image right, so this is a release plus a permission to use, not a copyright licence. The in-app name will need the same change. |
| 2 | Header note | v3 header note replaced with this status block and change log. | Housekeeping. |
| 3 | Plain-English summary | Rewritten to match the clauses: "licence" becomes "permission"; "The booking fee is the whole cost" becomes "The Model's rate is the whole cost of the content"; the portfolio point now says the Client lets the Model use published images; a data protection point added. | Fable L1 fixes 1, 2 and 3; L2 (summaries must match the binding text). |
| 4 | Schedule | "Fee" becomes "The Model's rate". | Fable L1 fix 3. "Booking fee" clashes with our 15% client fee. |
| 5 | Clause 1 | "Platform" definition replaced with Fable's entity wording. New definition of "Released Content". | Board decision B14 (Uncommon Enterprises Ltd contracts); Fable L1 fix 2. |
| 6 | Clause 2 | "Licence granted" replaced by "Release and permission to use": (a) consent and release, (b) permission to use, (c) performers' consents for video and audio. States that no copyright is transferred. | Fable L1 fix 1. |
| 7 | Clause 2A | First paragraph carried over with "licence" replaced by "release and permission". The Model's portfolio right is now **granted or procured by the Client**, and only for Released Content. The credit request is kept. | Fable L1 fix 2. The Client (or its photographer) owns the copyright, so only the Client can give the Model a portfolio right. |
| 8 | Clause 3 | "The booking fee stated in the Schedule" becomes "The Model's rate stated in the Schedule"; "licence" becomes "release and permission" / "permission". New last sentence: the Client's booking fee to Rogue Talent is for the Platform and is not consideration under this agreement. | Fable L1 fix 3. |
| 9 | Clause 4 | The consent to use of image, likeness and performance moves into clause 2(a). The general moral rights waiver is replaced by a **performers' moral rights waiver only, "so far as any exist"**. The endorsement sentence is kept word for word. Heading changed. | Fable L1 fix 5. |
| 10 | New clause 4A | UK GDPR note: the Client relies on contract or legitimate interests, not consent; "irrevocable" does not remove data protection rights. | Fable L1 (data protection point). |
| 11 | Clause 5 | Wording unchanged. Inline solicitor note removed (now review point 6). | Housekeeping. |
| 12 | Clause 5A | Wording unchanged. Inline solicitor note removed. | Housekeeping. |
| 13 | Clause 5B | "licence" becomes "permission"; "revoke" becomes "withdraw" (consequential on clause 2). Inline solicitor note moved to review point 4. | Consequential on Fable L1 fix 1. |
| 14 | Clause 6 | "free to grant this licence" becomes "free to give this release and permission". | Consequential on Fable L1 fix 1. |
| 15 | Clause 9 | v3 text replaced with Fable's clause 9 entity wording, word for word. | Board decision B14; Fable contracting company wording. |
| 16 | Clause 10 | "limited to the booking fee" becomes "limited to the Model's rate stated in the Schedule". New carve-outs: clauses 2A, 5 and 5A, and injunctions or other non-money remedies, are outside the cap. | Fable L1 fixes 3 and 4. v3 capped a deepfake or pornographic misuse claim at one day's rate. |
| 17 | Clause 12 | Both parties see the full text before accepting; the Model now **ticks a box** when accepting the booking; the record covers both parties and every version is archived. | Fable L1 (clickwrap point) and L3 (version storage). |
| 18 | "For the solicitor" section | v3's 11 questions replaced by a record of Fable's answers and a short list of points for the light-touch wording review. | Fable L1; board rule that legal questions go to Fable first. |
| 19 | "Post-launch" section | Carried over unchanged. | - |

**Product changes this draft implies (not done here; for the developer once v4 is approved):** the
in-app name and the `Contract.*` clause strings; `Contract.scheduleFee` ("Fee (incl. booking fee)") to
"The Model's rate"; `StripePaymentForm.licenceTermsBody` (still says "the booking fee is the whole
cost"); `LicenceSummary.model.point4` ("You keep your portfolio rights") to match clause 2A; a tick box
for the model at acceptance; storing the version accepted by each party (L3).

---

## The key terms, in plain English (this box is a summary; the clauses below are what's binding)
- **You (the Client) can use the photos and video from this shoot however you reasonably want - for
  any commercial or marketing purpose, on any media, worldwide, forever.** No usage period, no
  re-licensing fees, no coming back to re-clear.
- **The Model's rate is the whole cost of the content.** There is no separate or future "usage fee".
  (Rogue Talent's booking fee is for using the platform; it is not a usage fee.)
- **You can edit, crop and adapt the content freely**, and use your own agency/printer/platform to put
  it out **on your behalf**.
- **The content is yours to use, but not to sell on.** You can't transfer, re-sell or hand the images
  to another company for *their* use - the permission is for *you*, the booker.
- **A few common-sense limits protect the Model** - you can't use the content unlawfully, in a
  defamatory or pornographic way, or to falsely imply the Model endorses certain sensitive things.
- **No AI training or synthetic "deepfake" likenesses** - you can't feed the content into AI models or
  generate synthetic versions of the Model without their separate consent.
- **If you break these limits, the Model can withdraw the permission** (and ask for the content to be
  taken down) - otherwise it runs forever. Using the content normally is never affected.
- **The Model just does the shoot and gets paid** - no ongoing rights to manage, no expiry to track.
  Once you have published images, you let the Model show them in their own portfolio, and they can ask
  to be credited.
- **The Model keeps their data protection rights.** Nothing in this agreement takes them away.

---

## Agreement

**Schedule (auto-filled per booking):** Client name/company · Model name · Shoot date(s) · Location ·
Booking reference · The Model's rate. *(Rogue Talent inserts these from the booking.)*

**1. Definitions.** "**Content**" means all photographs, video and other material featuring the Model
created during the booked shoot. "**Client**" and "**Model**" are the parties named in the Schedule.
"**Released Content**" means Content that the Client, or anyone acting with the Client's permission, has
published or otherwise made available to the public. "**Platform**" means the Rogue Talent service,
operated by Uncommon Enterprises Ltd (company number [NUMBER]), trading as Rogue Talent.

**2. Release and permission to use.** The Model:

(a) **consents** to the use of their image, likeness, appearance and performance as captured in the
Content, on the terms of this agreement, and **releases** the Client from any claim based on the
Model's image, likeness or privacy arising from use of the Content in line with this agreement (this
does not affect the Model's data protection rights: see clause 4A);

(b) **permits** the Client to use, reproduce, edit, adapt, crop, distribute, publish and display the
Content for any lawful **commercial, advertising, marketing, editorial and internal purpose, across all
media now known or later devised** (including websites, social media, paid / performance media, print,
broadcast, out-of-home and packaging), **worldwide, without time limit and without further payment**;
and

(c) gives **every consent required under Part II of the Copyright, Designs and Patents Act 1988** for
the recording of any performance by the Model in the Content (including video and audio) and for the
use of those recordings as permitted in (b), and, so far as the Model has any performer's property
rights in those recordings, permits the Client to exercise them for those purposes.

This release and permission are **non-exclusive, royalty-free, and irrevocable except as set out in
clause 5B**. They do not transfer any copyright. Copyright in the Content belongs to whoever owns it
(usually the Client or the Client's photographer).

**2A. For the Client only - no transfer or re-sale (model protection); the Model's portfolio.**

This release and permission are given to the **Client named in the Schedule for the Client's own use**
only. The Client may **not sell, transfer, assign, or sub-license the Content** to any third party for
that third party's own use. The Client **may** allow its own service providers (e.g. its agency,
printer, hosting or media platform) to handle the Content **on the Client's behalf, solely for the
Client's own permitted use** - this is not a transfer or re-sale.

**Portfolio.** The Client **grants** the Model (or, where the Client does not own the copyright in the
Released Content, will **procure** for the Model) a non-exclusive, royalty-free, worldwide and perpetual
permission to use **Released Content only** in the Model's own **portfolio, show-reel and
self-promotion** (including the Model's own website and social media), provided the Model does not use
it in a way that suggests the Client endorses anyone else. The Model may not use any Content before it
becomes Released Content. The Model may **ask to be credited** where reasonably practical (a credit is
requested, not required of the Client).

**3. Consideration - one rate, no usage charges.** The Model's rate stated in the Schedule is the
Model's **full and only** payment for the shoot **and** this release and permission. **No further,
recurring or usage-based fees** are or will be payable, and the permission **does not expire**. The
Model **acknowledges that this rate is agreed as full and fair consideration for a perpetual, all-media
permission** (a "full buyout"), that they understand the permission is broad and lasting, and that they
enter into it freely. The booking fee the Client pays to Rogue Talent is for use of the Platform; it is
not paid to the Model and is not consideration under this agreement.

**4. Performers' moral rights and endorsement.** So far as any exist, the Model **waives the moral
rights they have as a performer** under the Copyright, Designs and Patents Act 1988 (the right to be
identified as the performer and the right to object to derogatory treatment of a performance) in
relation to the Content, for the uses permitted by this agreement. This waiver does not affect the
protections in clauses 5 and 5A. The Model's **name is not used to imply endorsement** except as
permitted in clause 5.

**4A. Personal data.** The Content shows the Model and is the Model's personal data. The Client is
responsible, as a controller, for its own use of the Content under UK data protection law, and relies on
the **performance of this agreement and its legitimate interests**, not on the Model's consent, as its
lawful basis for that use. **Nothing in this agreement, including the word "irrevocable", removes or
limits any right the Model has under UK data protection law.** If the Model exercises such a right, the
Client will deal with the request as that law requires.

**5. Protections (limits on use).** The Client will **not** use the Content: (a) unlawfully, or in
breach of any third-party rights; (b) in a **defamatory, obscene or pornographic** manner, or in a way
that a reasonable person would find seriously demeaning to the Model; (c) so as to imply the Model's
**personal endorsement** of political parties or candidates, adult services, tobacco/vaping, firearms,
or gambling, **without the Model's separate written consent**; or (d) materially altered so as to
present the Model in a **false or misleading** light.

**5A. AI, machine learning & synthetic likeness (model protection).** The Client will **not**, without the
Model's **separate, specific written consent**: (a) use the Content to **train, fine-tune or develop any
artificial-intelligence or machine-learning model**; or (b) use the Content to **create synthetic,
AI-generated or "deepfake" imagery, video or audio of the Model**, or a digital replica of the Model's
likeness or voice. Ordinary editing, retouching and adaptation of the actual Content under clause 2
remain permitted.

**5B. Withdrawal on material breach + takedown.** The permission in clause 2 is irrevocable **except**
that, if the Client **materially breaches** clauses 2A (transfer/re-sale), 5 (limits on use) or 5A (AI),
and does **not remedy** the breach within a reasonable period after written notice, the Model may
**withdraw the permission in respect of the infringing use** and require the Client to **stop that use
and take down the affected Content**. Withdrawal applies only to the breaching use; the Client's other
lawful, compliant uses continue.

**6. Model warranties.** The Model confirms they are **18 or over**, are **free to give this release and
permission**, and are under no conflicting obligation that would prevent it.

**7. Client warranties.** The Client will use the Content **lawfully** and holds all rights needed for
any brands, products, sets or third-party materials appearing in the shoot.

**8. No exclusivity.** Nothing here restricts the Model from working with anyone else.

**9. Platform's role.** Uncommon Enterprises Ltd, trading as Rogue Talent, provides the platform and
this standard form. It is not a party to this agreement and gives no advice on it. Its role is governed
by the Rogue Talent Terms of Service.

**10. Liability.** Each party's liability under this agreement is limited to the Model's rate stated in
the Schedule. This limit does **not** apply to: (a) a breach of clause 2A, 5 or 5A; (b) any claim for
an injunction or other remedy that is not a payment of money; or (c) liability that cannot be limited or
excluded by law.

**11. Governing law.** England & Wales; the courts of England & Wales have exclusive jurisdiction.

**12. Acceptance.** Each party is shown the full text of this agreement before accepting it. The Client
accepts these terms by ticking the acceptance box at checkout; the Model accepts by ticking the
acceptance box when accepting the booking. Rogue Talent records, for each party, the date and time, the
user account and the agreement version accepted, and keeps a copy of every version.

---

## Record: Fable's answers to v3's 11 solicitor questions (29/11/2026)

| v3 question | Fable's answer, as applied in v4 |
| --- | --- |
| 1. Moral rights waiver (cl. 4) | The model has no authorial moral rights. Keep only a performers' waiver, "so far as any exist" (v4 clause 4). |
| 2. Protections list (cl. 5) | No change proposed. Left for the wording review (point 6 below). |
| 2A. No-transfer carve-out (cl. 2A) | Kept. The portfolio right must be granted or procured by the Client, for released images (v4 clause 2A). |
| 2B. Licence vs Terms split (cl. 9) | Kept; clause 9 now uses Fable's entity wording. |
| 3. Clickwrap | Valid if the text is shown first; the model should tick a box at acceptance (v4 clause 12). |
| 4. Agent vs principal | Handled in the Terms of Service v2 (disclosed agent for collecting payment only). |
| 5. Liability and consumer law | Cap at the Model's rate, with 2A, 5, 5A and injunctions carved out (v4 clause 10). Clients are businesses only (Terms v2). |
| 6. Data protection | Client relies on contract or legitimate interests, not consent; "irrevocable" cannot remove UK GDPR rights (v4 clause 4A). |
| 7. As short as it can be | No change proposed. |
| 8. AI carve-out (cl. 5A) | No change proposed. |
| 9. Revocation on breach (cl. 5B) | No change proposed; notice period left for the wording review (point 4). |
| 10. Consumer fairness of the buyout | The Consumer Rights Act does not protect a model working in her trade; the buyout is commercial risk, not an enforceability risk. No change. |
| 11. Category / competitor conflict | Board decision L14: launch with one licence; test tiers after launch. No change. |

## For the light-touch wording review (solicitor, fixed fee, no drafting)
1. **Clause 2** - does the release plus permission framing, with the Part II performers' consents, work
   for both stills and video?
2. **Clause 2A** - is "grant or procure" a fair and workable obligation on the Client where a
   third-party photographer owns the copyright?
3. **Clause 4** - is the performers' moral rights waiver correctly expressed?
4. **Clause 5B** - should "a reasonable period after written notice" become a fixed period? We would
   suggest 14 days.
5. **Clause 10** - is leaving clauses 2A, 5 and 5A uncapped reasonable for both sides?
6. **Clause 5** - is the protections list the right minimum set?
7. **Clause 4A** - is the data protection wording accurate?
8. **Plain-English summary** - is it accurate and safe to show next to the binding clauses (L2)?

## Post-launch (NOT v1)
A future "model boundary toggle" letting a Model switch specific provisions on/off. Out of scope for
launch - one standard contract for all bookings is v1.
