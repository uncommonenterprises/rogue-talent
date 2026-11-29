# booking-v2 — custom booking process (DESIGN, not yet live)

The custom `default-booking` version from `docs/booking-process-design.md`: 48h accept
window + two-tier cancellation + dispute/no-show path. **Not yet pushed to the real
`default-booking` alias** — do not `flex-cli process push` over the live process without
Neil's go.

**Status (2026-08-06):** the state machine **validated** — pushed to a throwaway process
`booking-v2-validation` on `ndstealth1-test` via `flex-cli process create` and it was
accepted (34 transitions, 18 states, all `:at` expressions valid). Structural gate ✅.

**Update (2026-09-18):** added a **customer-initiated `transition/dispute`**
(`completed → disputed-hold`, `update-protected-data`) so a client can raise a dispute in
the operator/payout window; the operator then resolves via the existing `operator-hold-*`
transitions. This is a **new transition — the EDN must be re-validated and pushed** (needs
Neil's go). The revised count is 35 transitions / 18 states.

**Update (01/11/2026, Q9):** added `transition/customer-withdraw` (client withdraws a
request before the model replies: `preauthorized` to new end state `withdrawn`, card hold
released in full, dates released) and the `booking-withdrawn-request` email to the model.
Validated locally (36 transitions, 19 states). **Not pushed.** Neil runs the push:
`docs/booking-v2-withdraw-push-runbook.md`.

**Still needed before it's the real process:**
- Email templates: the `templates/` dir + new dispute/cancel templates (the notifications
  here reference stock templates repointed to `auto-payout`, plus new ones to author).
- App-side wiring (`transactionProcessBooking.js`, TransactionPage cancel/dispute UI +
  reason picker, alias) — see design doc §6.
- Behavioural checks (§7 items 2–3) need a live test transaction.

**Cleanup:** the throwaway `booking-v2-validation` process is left on `ndstealth1-test`
(flex-cli has no delete; remove it in Console → Build → Transaction processes if desired —
harmless, no transactions use it).

**Update (29/11/2026, Fable finding 3):** `transition/accept` is now `:privileged? true`, so the
model's Accept only works through our server (`server/api/transition-privileged.js`), which
refuses a model with an open safety concern. Pushed to `ndstealth1-test` as default-booking
**version 6** and `release-1` moved 5 -> 6. No money change (same actions; the server sends accept
with no params). Rollback: `update-alias` to version 5. See `docs/team-decision-log.md`.
