# Stripe message - platform tax reporting (DAC7) preview access and status

Prepared 29/11/2026 for Neil to send. Status: DRAFT, not sent.

## What our docs already say

- We decided on 09/08/2026 that **Stripe collects the sellers' tax details, not us**, so we hold no National
  Insurance numbers or tax IDs (`docs/compliance-open-items.md` section 1, and
  `docs/onboarding-data-changes-design.md`).
- That plan depends on Stripe's "Platform tax reporting for Connect", which is still a **private preview**.
  Stripe's page (docs.stripe.com/connect/platform-tax-reporting, read 29/11/2026) says: "Platform tax
  reporting is in private preview." It lists UK support and "Report generation to ... UK XML schemas".
- The decision log (20/09/2026) lists "DAC7 tax_reporting preview confirm" as a remaining long-lead item.
  **Nothing in our docs records that access was ever requested.** So this message asks for access and
  status together.
- Fallback if access is not granted: we collect the tax details ourselves. The trigger in our docs is
  "Stripe preview not granted ~4 weeks before target launch". With a launch window opening on 15/02/2027,
  that point is about **18/01/2027**.

## How to send it (about 5 minutes)

1. Sign in to the Stripe Dashboard (the **live** Rogue Talent account), open **Help** (the "?" icon) and
   choose to contact support by chat or email.
2. Paste the message below as it is. Sending from inside the Dashboard means Stripe already knows which
   account it is, so no account number is needed.
3. **Optional extra (1 minute):** on the Stripe page linked above, scroll to "Request early access" and enter
   hi@roguetalent.co. This registers the same request through Stripe's own form.

When Stripe replies, forward the reply to the CEO session (or leave it in hi@roguetalent.co) so it can be
logged and the accountant brief updated.

## Message to paste

> Hello,
>
> We run a UK marketplace on Stripe Connect. Self-employed UK models are paid through Custom connected
> accounts created by our marketplace software (Sharetribe), using destination charges. We launch with real
> users in February or March 2027 and will have UK platform reporting duties to HMRC (the UK rules based on
> the OECD model rules / DAC7).
>
> Please could you:
>
> 1. Add our account to the private preview of Platform tax reporting for Connect
>    (connect_global_tax_reporting_beta_preview), including the tax_reporting additional verification for
>    connected accounts.
> 2. Confirm that UK collection and UK XML report generation are available for the 2027 calendar year.
> 3. Confirm that the tax_reporting verification works with Custom accounts onboarded through Stripe's hosted
>    Connect onboarding.
> 4. Tell us whether there is any charge for the product.
> 5. Confirm what Stripe does and what we must do ourselves to file the report with HMRC.
>
> Thank you,
> Neil Dobbins
> Rogue Talent (Uncommon Enterprises Ltd)
