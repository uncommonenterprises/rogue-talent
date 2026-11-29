# Rogue Talent — Claude Code Briefing

## What this project is
Rogue Talent (roguetalent.co) is a two-sided marketplace for professional models and clients. It disrupts the traditional agency model by letting models book directly with clients — no agency taking 30%. Built on the Sharetribe Web Template (React/Node.js), connected to a Sharetribe Extend marketplace backend.

## Architecture
- **Frontend/server:** This repo — Sharetribe Web Template (React + Express SSR)
- **Marketplace backend:** Sharetribe Extend — https://console.sharetribe.com/o/ndstealth1/m/ndstealth1-test/
- **Test site URL:** https://test.roguetalent.co (Railway, auto-deploys from main; moved here 01/11/2026). It points at the **test** marketplace (`ndstealth1-test`, `REACT_APP_ENV=development`). There is currently **no live environment at all**; live will be roguetalent.co.
  - The old Railway address `rogue-talent-production.up.railway.app` still reaches the same test site (fallback only; its "production" name was misleading). Use test.roguetalent.co everywhere.
- **Payments:** Stripe Connect (GBP)
- **Maps:** Google Maps (key in env as `REACT_APP_GOOGLE_MAPS_API_KEY`; restrict by HTTP referrer)

## Environments & agent boundaries — non-negotiable
- **Write ONLY to the test marketplace `ndstealth1-test`.** Never write to a live/production marketplace (none exists yet — keep this rule so it's already in force the day one does).
- test.roguetalent.co is the **test** env. "Never touch live" is currently vacuous because there is no live env; that is not a reason to relax the rule.
- When a live environment is created: its credentials stay OUT of the dev environment, no browser automation is ever pointed at it, and any agent (incl. the future PM agent) tests the test env only.
- This repo is **PUBLIC** — no secret values in any committed file (see Environment variables below).
- **Test-marketplace changes by the team (Neil approved in chat 05/11/2026: "Yes, happy to do both").** On `ndstealth1-test` ONLY, the team may:
  - run `flex-cli process push` / `update-alias` itself, e.g. booking-email wording;
  - edit test Console settings through the browser while Neil is signed in, e.g. built-in email texts.
  - Conditions: tell Neil afterwards what changed and how to undo it, and log it in `docs/team-decision-log.md`.
  - Changes to booking-process *logic* (`process.edn` states, transitions, actions) on TEST are the CEO's call since 29/11/2026 (`docs/governance.md`), unless they touch money (fees, payouts, refunds), which stays with Neil as CFO. Log every change and its undo.
  - Never on a live marketplace.
- **Own emails over built-in ones:** where Sharetribe lets a built-in email be switched off, replace it with our own email, sent from our server and kept in the repo. Only the unavoidable ones (verify email, reset password) stay in Console.

## Governance - Claude is CEO (from 29/11/2026)
**Read [`docs/governance.md`](docs/governance.md) and `docs/ceo/operating-file.md` at the start of every session.**
- **Claude is CEO** of Rogue Talent. It runs day-to-day development and commercialisation, decides
  without waiting for feedback, may revise the plan and strategy, and briefs sub-agents as needed.
- **Neil is the board and the CFO.** He decides the reserved matters: money (all of it), going live,
  legal commitments, safety policy, and irreversible actions. He is also the "arms and legs" for
  tasks Claude cannot do.
- **Advisor:** `.claude/agents/advisor.md` (latest Fable). Use it for strategy, the launch go/no-go,
  safety-critical reviews and anything going to the board.
- **Daily rhythm:** work sessions at 09:00 and 13:00, and a report at 16:00 saved in `docs/ceo/reports/`.
- **Still needs Neil's yes each time:** messages or emails sent on the company's behalf, spending,
  creating accounts, accepting terms, passwords, and publishing. Batch these in the daily report.
- **Team:** developer, ux-designer, ux-tester and product-manager in `.claude/agents/` report to the
  CEO (`docs/agent-team-charter.md` for ways of working; `docs/governance.md` wins where they differ).

## UX proposal approval gate — non-negotiable
The `ux-tester` subagent (`.claude/agents/ux-tester.md`) walks journeys on the
test site and writes numbered proposals to `ux-reports/proposals/`. It proposes; the PM triages;
Neil signs off the escalation categories. Full flow: `ux-reports/README.md`.

- Implement a UX proposal ONLY if its `Status:` line reads exactly `APPROVED`. PENDING,
  DEFERRED, REJECTED and anything unrecognised mean do nothing.
- **Who decides vs who types.** The decision is Neil's, always. You (Claude Code) MAY type a
  `Status:` line into a proposal file, but ONLY as a faithful transcription of an explicit
  instruction Neil gave **in the same conversation**. You may NEVER decide a status yourself,
  NEVER infer one from context, and NEVER carry one over from a previous session without Neil
  repeating it in the current conversation.
- **Provenance is mandatory.** Every status you set must record its provenance on the `Note:`
  line: the date and Neil's verbatim instruction. e.g.
  `Note: APPROVED by Neil in chat 2026-08-02 — "approve 1 to 10".`
- **Echo before you set.** Before applying, echo back the full list of what you are about to set
  (ID → status) so Neil can catch a mis-transcription.
- The **ux-tester subagent** may NEVER set or change a `Status:`/`Note:` line — every
  proposal it writes is `PENDING` with an empty `Note:`. This is enforced two ways: it has no
  Edit tool (Write-only), and the PreToolUse hook `.claude/hooks/guard-approval-gate.sh` blocks
  any Write that introduces a non-PENDING Status or a non-empty Note, and blocks the tester agent
  from any Status/Note edit. The hook allows *your* transcription Edits.
- NEVER implement a proposal that does not exist in a proposals file. No "while I was in there"
  changes.
- One commit per proposal ID. Put the ID in the commit message
  (`RT-20260804-03: add rationale to measurements block`) so any single approved change can be
  reverted on its own.
- After implementing, append `Implemented: <sha> <date>` below the `Note:` line and move the file
  to `ux-reports/done/` once every item in it is resolved.
- If an approved proposal is ambiguous, ask before interpreting. An approval covers the change as
  written, not your extension of it.

### UX-tester agent boundaries
- The `ux-tester` agent writes to `ux-reports/**` and nowhere else. It has **no Edit tool,
  no Bash, no git access** — it cannot touch `src/` or open a PR (enforced by its `tools:`
  frontmatter, not just instruction).
- It tests `ndstealth1-test` / the Railway dev URL only. Never live.

## User types
- **Model** (userType: `model`) — provider role. Posts their profile as a listing. Sets rates, availability, portfolio.
- **Client** (userType: `client`) — customer role. Searches and books models.

## Key decisions already made
- Models CREATE A PROFILE (not "post a listing") — all listing/profile terminology has been updated in en.json
- The listing type is `model-profile` with calendar booking (daily unit)
- Commission: **15% customer booking fee only** (0% provider — the model keeps 100% of their rate). Updated 2026-07-19 in Console (was 10% provider + 5% customer). Marketing copy leans on "keep 100% / one flat 15% fee".
- All users require manual admin approval before full access
- Brand accent: **electric cobalt `#2B57FF`** (design-system `--accent-500`). Red is danger only. (Superseded the old crimson.) NOTE: the live `--marketplaceColor` is set from the Sharetribe Console branding asset — it must be set to `#2B57FF` in Console or it overrides the code default.

## Design system — USE FOR ALL UI WORK
The canonical reference is **[`design-system/DESIGN_SYSTEM.md`](design-system/DESIGN_SYSTEM.md)** (brand rules, every token with exact hex/px, component specs, full CSS). **Read it before building any UI.**
- **Tokens:** use the design-system CSS custom properties — colours (`--ink-*`, `--accent-*`, semantic aliases like `--text-primary`/`--surface-*`/`--border-hairline`), type (`--font-display` Bricolage, `--font-sans` Hanken, `--font-mono`, `--text-*` scale, `--weight-*`, `--leading-*`, `--tracking-*`), spacing (`--space-*`), radii/borders/shadows (`--radius-*`, `--border-*`, `--shadow-*`), motion (`--dur-*`, `--ease-*`). Defined in `src/styles/designTokens.css` (mirrors `design-system/tokens/`), imported by `marketplaceDefaults.css`. **Never invent new colours, fonts, spacing, or radii** — pull from these tokens.
- **Components:** match the `rt-*` specs (§9 + `design-system/components.css`) — `rt-btn`, `rt-field`/`rt-input`/`rt-select`/`rt-textarea`, `rt-check`/`rt-toggle`, `rt-tag`/`rt-chip`, `rt-badge`/`rt-dot`, `rt-avatar`, `rt-talent` (marketplace card), `rt-nav`, `rt-tabs`/`rt-segmented`. Rebuild them with the repo's patterns (React + CSS Modules on the tokens), preserving exact colours/type/spacing/radii/**states** (hover/active/focus rings). Fonts load via the Google Fonts `<link>` in `public/index.html`.
- **Rollout:** bridge-and-incremental — tokens/fonts are mapped globally (Sharetribe's `--fontFamily`/`--marketplaceColor`/`--colorPrimaryButton`/status colours now point at the DS tokens in `marketplaceDefaults.css`); rebuild/adopt components per screen as we touch them. Reference `design-system/reference/*.html` for the visual target.
- **Brand rules to respect:** one cobalt action per view; red = danger only; hairlines over shadows; no gradients; no emoji; Bricolage never italic (accent words in cobalt); green (not red) for availability.
- **Rollout status — components adopted (all verified live):**
  - ✅ **Foundation** — `designTokens.css` added + imported; global bridges in `marketplaceDefaults.css` (`--fontFamily`, `--marketplaceColor`, `--colorPrimaryButton`, status colours); Google Fonts `<link>` in `public/index.html`. Greys deliberately NOT bridged (near-identical, regression risk); `--borderRadiusMedium` stays 4px (= DS `radius-md`) — buttons/inputs set `radius-lg` (8px) explicitly.
  - ✅ **`rt-btn`** — global button classes in `marketplaceDefaults.css` (`buttonDefault`/`buttonPrimary`/`buttonPrimaryInline`/`buttonSecondary`/`buttonSecondaryInline`/`buttonSmall`): Hanken 700, `radius-lg`, `:active` translateY, focus-visible cobalt ring; secondary = white + ink-900 keyline. `Button.module.css` composes these. (`.socialButtonRoot` SSO buttons left as-is.)
  - ✅ **`rt-field`** — global `input`/`select`/`textarea` element rules + `.marketplaceInputStyles`: 16px Hanken, ink-200 border, `radius-lg`, 12×14 pad, ink-400 placeholder, focus = accent-500 border + 3px accent-100 ring. `--borderErrorField` already → `--colorFail`.
  - ✅ **`rt-check` / `rt-radio`** — `FieldCheckbox`/`FieldRadioButton` (SVG-based): checked = accent-500, unchecked box = ink-300, labels = DS text tokens. (Fixed a live `stroke: pink` radio-hover bug.) `FieldBoolean` renders a *select* (Yes/No), not a toggle — `rt-toggle` is unused.
  - ✅ **`rt-nav`** — `TopbarDesktop.module.css`: hairline bottom border (no shadow), links Hanken 600 secondary→primary (dropped the cobalt underline bars), notification dot recoloured cobalt.
  - ✅ **`rt-tab`** — `TabNavHorizontal.module.css` (also the auth Sign up/Log in tabs via `LinkTabNavHorizontal`): active = cobalt underline + primary text.
  - ✅ **`rt-chip`** — `SearchPage/PopupOpenerButton.module.css`: pill, Hanken 600, ink-200 border; **selected = ink-900** (not cobalt). NOTE: this marketplace uses the sidebar filter layout, so these popup chips may not be visible on `/s`.
  - ✅ **`rt-talent`** — `ListingCard` (search cards). ✅ **`rt-badge--verified`** — `VerifiedBadge`. ✅ **`rt-avatar`** — `Avatar.module.css`: flat ink-100 circle + Bricolage ink-600 monogram (gradient removed).
  - ⬜ **Not adopted (low-value/not wired):** `rt-segmented` (view/role toggles — may be disabled in config), `rt-badge--available`/`rt-dot` (net-new "available now" UI, not surfaced), `rt-toggle` (would require converting `FieldBoolean` select → switch).
- **Deploy/verify loop:** CSS-only DS edits don't change component snapshots (classNames unchanged). Gate with `CI=true node scripts/build.js`; push to `main` → Railway (~5 min); verify computed styles via the browser against the Railway URL.

## Translation changes already made (en.json)
- "Post a new listing" → "Create your profile" (nav, topbar, manage page)
- Wizard tabs: Details→"Your details", Photos→"Your portfolio", Pricing→"Your rates", Location→"Your location", Availability→"Your availability"
- "Publish listing" → "Submit for review"
- "Manage your listings" → "Your profile"
- "Listing title" field → "Your display name", placeholder → "e.g. Fashion & Editorial Model"

## Phase 2 development — what's been done
1. ✅ Terminology/language changes (en.json commit b82fb2c3d1)
2. ✅ Post-signup redirect for models — models (userType = 'model') are redirected to `/l/new` (Create your profile) after signup instead of the default landing page (commit 0ad369239). Follow-ups: email-verification 'Later' link points models to profile creation (ccd65f868); own-profile banners use profile-first wording (272dac672).
3. ✅ Wizard step guidance copy — each Create-your-profile panel (details, portfolio, rates, location, availability) now shows a model-specific guidance paragraph beneath its heading (commit 147547baf). Adds a `.guidance` style per panel CSS module + five `*.guidance` keys in en.json.
4. ✅ Unified onboarding wizard — "About you" tab is now the FIRST step of the Create-your-profile wizard (before "Your details"). It renders the model's user-profile custom fields (`config.user.userFields`, from Console) and saves them to the user profile via `updateProfile`; fields remain editable in Account Settings too. New `EditListingProfilePanel/` (panel + form + CSS); wired through `EditListingWizardTab.js`, `EditListingWizard.js` (tab order, label/save keys, `hasRequiredProfileFields` gating, `currentUser` threaded into `tabCompleted`/`tabsActive`), and `EditListingPage.js` (`onUpdateProfile` dispatch + profile update state). Model fields themselves live in Sharetribe Console, not the repo — surfaced at runtime via `mergeUserConfig` in configHelpers.js.
   - **Location merged into "About you":** the standalone LOCATION tab is removed from the booking flow. The "About you" step has a city-level Google Places autocomplete (`FieldLocationAutocompleteInput`) which saves to the LISTING's `geolocation` + `publicData.location` (so location search keeps working). The old Console "City" user field was deleted, so location lives solely on the listing.
   - **"About you" is first and creates the draft:** it owns the **display name** (listing title) — moved out of "Your details" (whose title field is hidden when a title already exists, via `hasExistingTitle`). Because it's the first tab, in the new-listing flow "About you" CREATES the draft (`onCreateListingDraft`) using the display name + city + the single resolved listing type (`getListingTypeValues`, assumes one listing type: model-profile) and saves profile fields to the user — a dual save. `/l/new` now redirects to `tab: 'profile'` (routeConfiguration.js). PROFILE gating requires title + city + required profile fields.
   - Also fixed in this round: 72 mojibake strings in en.json (corrupted `…`/`•`/curly-quotes from an earlier hosted-microcopy import); and a tab-gating bug where the step after "About you" unlocked prematurely.
5. ✅ Profile-flow polish (review round 2):
   - **Optional fields** now show "(optional)" after the label — `getLabel` in `CustomExtendedDataField.js` appends it for any non-required custom field (app-wide).
   - **Portfolio** copy (`EditListingPhotosForm.addImagesTip`) now encourages a full portfolio (uploads are uncapped).
   - **"ID verified" → Verified badge:** the Console `id_verified` user field was changed to **metadata** scope (admin-only, removed from forms). New `VerifiedBadge` component (`src/components/VerifiedBadge/`, exported + `isUserVerified` helper) reads `profile.metadata.id_verified === 'verified'` and renders in `UserCard` (listing page "about the provider"). Operator sets it in Console.
   - **"Studio access"** field deleted in Console (was nonsensical for models).
   - **Rates consolidated on "Your rates":** half-day/hourly are Console listing fields (`half_day_rate`, `hourly_rate`) — now rendered on the Pricing tab beside the day rate (native price), not on Details. Shared keys in `EditListingWizard/rateFields.js`; excluded from the Details form/submit and the Details completion check; rendered + saved by `EditListingPricingPanel`/`Form`. Day-rate label changed to "Day rate".

## Phase 3 — Client discovery (in progress)
**Model attributes moved from USER fields → LISTING fields** so they're searchable and display natively (Sharetribe search/CustomListingFields read listings, not user profiles). The operator converted 14 public model-attribute fields to listing fields in Console and deleted the old user fields; `date_of_birth` (private) + `id_verified` (metadata badge) stay as user fields.
- **Wizard split:** "About you" (first tab) now collects only the **display name + city** (creates the draft + geolocation). All model attribute fields are standard listing fields collected on **"Your profile"** (the renamed Details tab, `tabLabelDetails` = "Your profile"). Rates stay on "Your rates". `EditListingProfilePanel`/`Form` stripped back to name+city; Details panel renders all listing fields except rates (`isRateListingField` filter); `EditListingWizard` gating: PROFILE = title+city, DETAILS = all-except-rates. (There is no `profileFields.js` — attributes are just normal Details listing fields.)
- **Profile-page display:** `ListingPage/CustomListingFields.js` detail gate changed from `isDetail` (opt-in) to `isDetail !== false` (opt-out), because the no-code Console doesn't set `isDetail` — otherwise enum/number attributes wouldn't show.
- **Search filters:** fields are `limitToListingTypeIds: ['model-profile']`, so `pickListingFieldFilters` (SearchPage.shared.js) hid them on `/s` when no type was selected. Fixed: falls back to all active listing types when none selected (single-type marketplace has no type selector).
- **Rates as currency:** half-day/hourly rate listing fields (`long`) are rendered as `FieldCurrencyInput` on "Your rates" and **stored as subunits** (like price); displayed via `formatMoney` in `CustomListingFields` (rate keys from `EditListingWizard/rateFields.js`).
- **Search result cards (rt-talent):** `ListingCard` rebuilt to the design-system talent card — portrait 4:5 photo with the Verified badge overlay, Bricolage name + rate, location eyebrow, meta line (gender · height · experience), category tags, "View" CTA. Attributes/tags read from `listing.publicData` via `getTalentCardData` (ListingCard.helpers.js); the search query now includes `profile.metadata` for the badge. This is the first design-system component build (see Design system section above).

## Phase 2 — done
_(Phase 2 onboarding tasks complete — see "Phase 2 development" above.)_

## Environment variables
**⚠️ This repo is PUBLIC — never paste secret values into any committed file (this one included).**
Real values live ONLY in **Railway env vars** and a local **gitignored `.env`**. The full list of
variable names is in `.env-template`; copy it to `.env` and fill in real values for local dev.

- `SHARETRIBE_SDK_CLIENT_SECRET` — **secret** (server-side Marketplace API). Rotate immediately if it ever appears in a commit.
- `REACT_APP_GOOGLE_MAPS_API_KEY` — sensitive; restrict by HTTP referrer in Google Cloud Console.
- `REACT_APP_STRIPE_PUBLISHABLE_KEY` — publishable (safe in the client bundle by design).
- `REACT_APP_SHARETRIBE_SDK_CLIENT_ID` — public (a `REACT_APP_*` var is embedded in the client bundle).
- `REACT_APP_MARKETPLACE_NAME`, `REACT_APP_MARKETPLACE_ROOT_URL`, `REACT_APP_ENV=development` — non-secret.

Marketplace: **`ndstealth1-test`** (the test environment — see the test-only rule below).

## Key files to know
- `src/translations/en.json` — all user-facing strings
- `src/config/configBranding.js` — brand colour, logo (overridden by Sharetribe Console branding asset)
- `src/styles/marketplaceDefaults.css` — CSS variables
- `src/containers/EditListingPage/` — the "Create your profile" wizard
- `src/containers/AuthenticationPage/` — signup/login flow
- `src/routeConfiguration.js` — app routing

## Deployment
Every push to `main` automatically deploys to Railway. Build takes ~5 minutes. Check https://test.roguetalent.co after pushing.

## GitHub
Repo: https://github.com/uncommonenterprises/rogue-talent
Push directly to main for now (no PR review process yet).
GitHub secret scanning + push protection are enabled on the repo.

## Secret hygiene — local setup
A committed pre-commit hook (`.githooks/pre-commit`) blocks any commit that introduces a
credential-shaped string (Stripe/Twilio/GitHub/Google/Slack keys, PEM blocks, the Sharetribe
client secret). It is version-controlled but git needs one command per clone to activate it:

```
git config core.hooksPath .githooks
```

Bypass only for a genuine false positive: `git commit --no-verify`. Never disable the hook to
push a real secret — put the value in `.env` / Railway instead.

⚠️ `core.hooksPath` is **local git config** — it does NOT survive a fresh clone or a repo
migration. Re-run the command above on every new clone/machine, and it is a required step in the
public→private duplicate (`docs/repo-migration-checklist.md`, step 4). Verify with
`git config core.hooksPath` (must print `.githooks`).
