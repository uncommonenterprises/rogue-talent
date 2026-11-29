# In-app licence wording - snapshot (29/11/2026)

Copied word for word from the app's text file (`src/translations/en.json`) on 29/11/2026. Only change: long dashes shown as normal dashes. Every piece is marked DRAFT in the app. Real users have not seen it.

**Why this matters (question L2):** the plain-English summary boxes (section 1) follow the v3 draft licence. The full agreement text the app shows (section 3) is an earlier draft. It differs from v3: clause 2 lets the client sub-license to "group companies, clients and production partners", and it has no AI clause and no revocation clause. We will replace all in-app wording with the version you sign off.

## 1. Summary boxes (booking screens)

### Client sees

- **Use it freely.** You can use the photos and video from this shoot for any lawful commercial purpose, in any media, worldwide, with no time limit.  (`LicenceSummary.client.point1`)
- **One price.** The total you pay for the booking covers the content too. There are no usage fees later.  (`LicenceSummary.client.point2`)
- **For you only.** You can't sell the content on or pass it to another company for their own use.  (`LicenceSummary.client.point3`)
- **No AI.** You can't use it to train AI or to create synthetic versions of the model without their separate consent.  (`LicenceSummary.client.point4`)
- **Limits protect the model.** If these limits are broken, the model can withdraw the licence for that use.  (`LicenceSummary.client.point5`)

### Model sees

- **One fee, no usage fees.** Your day rate is your whole payment for the shoot and the licence. The licence doesn't expire.  (`LicenceSummary.model.point1`)
- **The client can use the content** for any lawful commercial purpose, in any media, worldwide. They can't sell it on or pass it to another company for their own use.  (`LicenceSummary.model.point2`)
- **You're protected.** No unlawful, demeaning or misleading use, no AI training and no synthetic versions of you without your separate consent.  (`LicenceSummary.model.point3`)
- **You keep your portfolio rights** and can ask to be credited.  (`LicenceSummary.model.point4`)

## 2. Checkout licence text

- I agree to the standard Rogue Talent Content Licence & Model Release for this booking.  (`StripePaymentForm.licenceCheckboxLabel`)
- DRAFT. Pending legal review. Final wording will be supplied by our legal team.  (`StripePaymentForm.licenceDraftNotice`)
- Content Licence & Model Release  (`StripePaymentForm.licenceHeading`)
- Preview the standard content licence terms  (`StripePaymentForm.licencePreviewToggle`)
- Please agree to the content licence to continue.  (`StripePaymentForm.licenceRequired`)
- One standard licence applies to every booking. You (the Client) get a worldwide, perpetual, royalty-free licence to use the photos and video from this shoot for any lawful commercial or marketing purpose, on any media - the booking fee is the whole cost, with no separate or future usage fees. Common-sense limits protect the model (no unlawful, defamatory or pornographic use, and no implied endorsement of sensitive categories). The model agrees these terms by accepting the booking. This summary is DRAFT pending legal review and does not yet reflect the final licence terms.  (`StripePaymentForm.licenceTermsBody`)

## 3. Full agreement page (`/contract/:id`, the per-booking contract)

- `Contract.title`: Rogue Talent Content Licence & Model Release
- `Contract.formationIntro`: This standard agreement governs the content created when a Client books a Model through Rogue Talent. The same terms apply to every booking. It is formed when the Client accepts these terms at checkout and the Model accepts the booking - both recorded on the platform.
- `Contract.summaryHeading`: The key terms, in plain English
- `Contract.summaryNote`: This box is a summary; the numbered clauses below are what's binding.
- `Contract.summaryPoint1`: The Client can use the photos and video from this shoot however they reasonably want - for any commercial or marketing purpose, on any media, worldwide, forever. No usage period, no re-licensing fees, no coming back to re-clear.
- `Contract.summaryPoint2`: The booking fee is the whole cost. There is no separate or future 'usage fee'.
- `Contract.summaryPoint3`: The Client can edit, crop and adapt the content, and let their own clients and partners use it for the same purposes.
- `Contract.summaryPoint4`: A few common-sense limits protect the Model - the content can't be used unlawfully, in a defamatory or pornographic way, or to falsely imply the Model endorses certain sensitive things.
- `Contract.summaryPoint5`: The Model just does the shoot and gets paid - no ongoing rights to manage, no expiry to track.
- `Contract.scheduleHeading`: Schedule
- `Contract.scheduleDateRange`: {start} - {end}
- `Contract.scheduleClient`: Client
- `Contract.scheduleModel`: Model
- `Contract.scheduleDates`: Shoot date(s)
- `Contract.scheduleLocation`: Location
- `Contract.scheduleReference`: Booking reference
- `Contract.scheduleFee`: Fee (incl. booking fee)
- `Contract.scheduleMissing`: Booking details will appear here once the booking is confirmed.
- `Contract.agreementHeading`: Agreement
- `Contract.clause1Heading`: Definitions.
- `Contract.clause1Body`: 'Content' means all photographs, video and other material featuring the Model created during the booked shoot. 'Client' and 'Model' are the parties named in the Schedule. 'Platform' means Rogue Talent.
- `Contract.clause2Heading`: Licence granted.
- `Contract.clause2Body`: The Model grants the Client a worldwide, perpetual, irrevocable, non-exclusive, royalty-free, sub-licensable licence to use, reproduce, edit, adapt, crop, distribute, publish and display the Content for any lawful commercial, advertising, marketing, editorial and internal purpose, across all media now known or later devised (including websites, social media, paid/performance media, print, broadcast, out-of-home and packaging). The Client may permit its group companies, clients and production partners to use the Content for the same purposes.
- `Contract.clause3Heading`: Consideration - one fee, no usage charges.
- `Contract.clause3Body`: The booking fee stated in the Schedule is the Model's full and only payment for the shoot and this licence. No further, recurring or usage-based fees are or will be payable, and the licence does not expire.
- `Contract.clause4Heading`: Model release & likeness.
- `Contract.clause4Body`: The Model consents to the use of their image, likeness and performance as part of the Content on the terms above, and, to the fullest extent permitted by law, waives any moral rights in the Content. The Model's name is not used to imply endorsement except as permitted in clause 5.
- `Contract.clause5Heading`: Protections (limits on use).
- `Contract.clause5Body`: The Client will not use the Content: (a) unlawfully, or in breach of any third-party rights; (b) in a defamatory, obscene or pornographic manner, or in a way that a reasonable person would find seriously demeaning to the Model; (c) so as to imply the Model's personal endorsement of political parties or candidates, adult services, tobacco/vaping, firearms, or gambling, without the Model's separate written consent; or (d) materially altered so as to present the Model in a false or misleading light.
- `Contract.clause6Heading`: Model warranties.
- `Contract.clause6Body`: The Model confirms they are 18 or over, are free to grant this licence, and are under no conflicting obligation that would prevent it.
- `Contract.clause7Heading`: Client warranties.
- `Contract.clause7Body`: The Client will use the Content lawfully and holds all rights needed for any brands, products, sets or third-party materials appearing in the shoot.
- `Contract.clause8Heading`: No exclusivity.
- `Contract.clause8Body`: Nothing here restricts the Model from working with anyone else.
- `Contract.clause9Heading`: Platform's role.
- `Contract.clause9Body`: Rogue Talent facilitates the booking and payment and provides this standard agreement; the licence is between the Client and the Model. Rogue Talent is not a party to the creative work.
- `Contract.clause10Heading`: Liability.
- `Contract.clause10Body`: Each party's liability under this agreement is limited to the booking fee, save for liability that cannot be excluded by law.
- `Contract.clause11Heading`: Governing law.
- `Contract.clause11Body`: England & Wales; the courts of England & Wales have exclusive jurisdiction.
- `Contract.clause12Heading`: Acceptance.
- `Contract.clause12Body`: The Client accepts these terms by ticking the acceptance box at checkout; the Model accepts by accepting the booking. Rogue Talent records the date, parties and agreement version.
- `Contract.solicitorFootnote`: DRAFT - pending legal review. This is a starting-point agreement drafted by the Rogue Talent team; it must be reviewed and finalised by a qualified UK solicitor before use, and is not legal advice.
