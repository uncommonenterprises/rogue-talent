# B12 - Rotate the leaked Sharetribe secret, then take the repo private

Prepared 29/11/2026 for Neil, on the CEO's brief. Board item B12 in `docs/ceo/operating-file.md`
("Yes, this week"). It follows `docs/repo-migration-checklist.md` and adds the click-by-click detail.

Nothing in this pack has been done yet. No setting or secret has been changed, and nobody has been
contacted.

## In one minute

- **What this does:**
  1. Replaces the key our website server uses to talk to Sharetribe. The old key is readable in our
     public GitHub history, so the old one gets switched off.
  2. Moves the code into a private GitHub repository.
- **Your time:** about **30 to 35 minutes, in two sittings**.
  - **Part A, rotate:** about 15 minutes. Five of those are waiting for Railway to rebuild.
  - **Part B, private repo:** about 15 to 20 minutes.
  - In between, the CEO runs a test booking (about 10 minutes). You may need to sign two test accounts
    back in for it.
- **Risk to the test site:** low if you keep to the order. Every step before A7 can be undone in one
  click.
- **The one-way steps:**
  - **A7**, deleting the old Sharetribe app. This is the step that actually fixes the leak.
  - **B12**, deleting the old public repo. It is optional but recommended (see B12 for why).
- **What this does NOT touch:** the Integration API credentials (the review tool, the scheduled email
  jobs, sealed flag records), `CRON_SECRET`, Stripe, Postmark, the Google Maps key, the domain, or any
  other Console setting.

## The rule for secrets

The new **client secret** goes straight from the Sharetribe Console screen into **Railway** and your
local **`.env`** file, and nowhere else. You can also save it in your password manager if you use one.
Never paste it into a Claude chat, an email, a note or a document. If the CEO asks how a step went,
answer "done" or describe what you see; never send the value. The client ID is not secret (every
visitor's browser receives it), but there is no need to send that either.

## What leaked, and what this rotation touches

- On 07/06/2026, commit `8eda350f6` put the **Marketplace API client secret** (it begins `882a`) into
  `CLAUDE.md`, next to its client ID (it begins `5b1ca222-2626`).
  - The secret was removed from the file later, in commit `02b7d5c4b`, but it is still in the public
    history.
  - A check of the live site on 29/11/2026 confirmed the site still uses client ID `5b1ca222`, the
    leaked app.
- **Only the Marketplace API app is affected.** The Integration API credentials were never committed.
  - On 29/11/2026 I searched the full git history for committed values of
    `SHARETRIBE_INTEGRATION_CLIENT_SECRET`, `CRON_SECRET` and `REVIEW_CASE_KEY`, and found none.
- **This rotation therefore touches only these two Railway variables:**
  - `SHARETRIBE_SDK_CLIENT_SECRET`
  - `REACT_APP_SHARETRIBE_SDK_CLIENT_ID`. This one changes because we are creating a new app (see
    below).
- **Unaffected, because they use the Integration API credentials:**
  - the review tool;
  - the decision-email and verify-reminder jobs;
  - the model visibility reconcile;
  - the identity and booking gates.
- **Sealed flag records are also unaffected.** They are locked with `REVIEW_CASE_KEY`, or with a key
  derived from the Integration secret. Neither changes, so older records stay readable.
- **Fable finding 8** said to "check before B12 rotation". Checked: B12 is safe. The fix is still
  needed before anyone ever rotates the Integration secret.
- **Do not touch the Integration API application in Console.** Deleting or rotating it would stop the
  review tool and both scheduled jobs. It would also make older flag records unreadable if
  `REVIEW_CASE_KEY` is not set.

## Why we create a new app instead of "regenerating" the secret

Sharetribe shows a client secret only once, when the app is created, and its documentation does not
describe a regenerate button. So we create a second Marketplace API app, switch the site over to it,
check it works, and only then delete the old one.

- **This avoids an outage.** The old app keeps working while the switch happens.
- **It gives a one-click way back** until the old app is deleted.
- **If you do see a "regenerate secret" button on the old app, do not use it.** It would cut the site
  off from Sharetribe the moment you click, until Railway is updated and rebuilt, and there would be no
  way back.

**Side effects of a new client ID:**
- Railway has to rebuild the site, which takes about 5 minutes.
- **Everyone signed in to the test site is signed out once**, because the sign-in cookie is tied to the
  client ID. That includes the agents' browsers.

## Why we duplicate the repo instead of flipping it to private

`uncommonenterprises/rogue-talent` is a fork of `sharetribe/web-template` (confirmed 29/11/2026), and
GitHub does not let a fork become private. So we copy the full history into a new private repo.

**We keep the same address** (`github.com/uncommonenterprises/rogue-talent`):
- First we rename the old repo out of the way.
- Then we create the new private repo under the original name.
- That way your local copy, `CLAUDE.md` and the docs all stay correct without edits.

`uncommonenterprises` is a personal GitHub account, not an organisation. Private repos are free on it,
and `creatoros` is already private there.

## Before you start (2 minutes)

- **Pick the time.** Choose a time away from the CEO's scheduled sessions at 09:00, 13:00 and 16:00.
  Those sessions push code, and Part B must not overlap a push. An evening is ideal.
- **Tell the CEO in chat:** "Starting B12 Part A".
- **Open these, signed in:**
  - Sharetribe Console;
  - Railway;
  - GitHub (Part B only);
  - the **Terminal** app on your Mac.
- **How to run commands.** Each command below is complete. Copy one block, paste it into Terminal,
  press Enter, and wait for it to finish before the next.

---

## The order of steps (safest first)

**Part A - rotate the secret (one sitting, about 15 minutes)**

| Step | What | Can it be undone? |
| --- | --- | --- |
| A1 | Re-arm the secret-blocking check on your Mac | Nothing to undo (harmless) |
| A2 | Create a new Sharetribe app (adds, changes nothing) | Yes, delete it |
| A3 | Put the new ID and secret into Railway and deploy | Yes, one-click Rollback |
| A4 | Put the new ID and secret into your local `.env` | Yes |
| A5 | Wait for the deploy, then have a quick look | - |
| A6 | CEO checks, including a test booking. **Stop here until the CEO says it is green.** | - |
| A7 | **Delete the old Sharetribe app. One-way. This fixes the leak.** | No |

**Part B - take the repo private (a separate sitting after A7, about 15 to 20 minutes; the same day is fine)**

| Step | What | Can it be undone? |
| --- | --- | --- |
| B1 | Confirm everything is pushed | - |
| B2 | Rename the old repo | Yes, rename back (before B4) |
| B3 | Take a full copy of it | Nothing to undo |
| B4 | Create the new private repo | Yes, delete it (it is only a copy) |
| B5 | Push the copy into it | Yes, with B4 |
| B6 | Check your local copy points at the new repo | Yes |
| B7 | Reconnect Railway to the new repo | Yes, reconnect the old one |
| B8 | Deploy check (the CEO pushes, you watch) | - |
| B9 | Archive the old repo | Yes, unarchive |
| B10 | Check the GitHub security settings | - |
| B11 | Re-check the secret-blocking check, tidy up | - |
| B12 | **Delete the old public repo. One-way. Optional, recommended.** | No |

**Why two sittings:** the checklist says one Railway change at a time. The secret swap (A3) and the repo
switch (B7) must not happen in the same window, so that if something breaks we know which change caused
it.

---

## Part A - rotate the secret

### A1. Re-arm the secret-blocking check (1 minute)

**Where:** Terminal.

**Do:** run these two commands, one at a time.

```bash
git -C "/Users/neildobbins/Desktop/ClaudeOS/Claude_Uncommon Enterprises/Projects/Rogue Talent/rogue-talent" config core.hooksPath .githooks
```

```bash
git -C "/Users/neildobbins/Desktop/ClaudeOS/Claude_Uncommon Enterprises/Projects/Rogue Talent/rogue-talent" config core.hooksPath
```

**Expect:**
- The first command prints nothing.
- The second prints exactly `.githooks`.

Today the setting holds the full folder path. That works, but it breaks silently if the folder moves
again, as it did on 27/09/2026. The short form does not.

**Undo:** not needed. This only switches on a check that stops secrets being committed.

**CEO verifies:** runs check V1 below, which includes a deliberate test that the check blocks a fake key.

### A2. Create a new Sharetribe app (3 minutes)

**Where:** Sharetribe Console.

**Do:**
1. Go to https://console.sharetribe.com/o/ndstealth1/m/ndstealth1-test/
2. **Check the marketplace switcher at the top shows the test marketplace (`ndstealth1-test`).** There
   is no live marketplace yet, but check anyway.
3. In the left menu, open **Build**, then **Advanced**, then **Applications**.
   - Older notes call it "Advanced, then Applications". If your menu looks different, look for the
     page called **Applications**.
4. **Expect a list of applications:**
   - one **Marketplace API** app whose Client ID begins `5b1ca222`. This is the leaked one, and the site
     uses it today. **Note its name for step A7.**
   - at least one **Integration API** app (our "Ops" app). **Leave it alone.**
5. Click **Add new application** (the wording may differ slightly).
   - Name: `Rogue Talent web - test - 11-2026`
   - Type: **Marketplace API**
6. Click **Create**.

**Expect:**
- A screen showing a **Client ID** and a **Client secret**, with a warning that the secret is shown only
  once.
- **Leave this tab open until you have finished A4.** Most screens have a copy button next to each value.

**If it goes wrong:**
- If you closed the screen before copying the secret, you cannot see it again.
- Delete that new app and create another.

**Undo:** in Applications, delete the new app. Do this only before A3, or after rolling A3 back.

**CEO verifies:** there is nothing the CEO can see here. Say "A2 done" in chat.

### A3. Put the new ID and secret into Railway (3 minutes, then about 5 minutes of building)

**Where:** Railway.

**Do:**
1. Go to https://railway.com/dashboard and open the Rogue Talent project.
   - Its environment is called "production". That is only Railway's default name; this is the test
     site.
2. Click the **web service** box (the one with the `test.roguetalent.co` domain), then open the
   **Variables** tab.
3. Update the client ID:
   1. Find `REACT_APP_SHARETRIBE_SDK_CLIENT_ID`.
   2. Click the three dots next to it, then **Edit**.
   3. Select the whole old value and paste the **new Client ID** from the Console tab.
   4. Save with the tick.
4. Update the secret the same way:
   1. Find `SHARETRIBE_SDK_CLIENT_SECRET`.
   2. Click the three dots, then **Edit**.
   3. Select the whole old value and paste the **new Client secret** from the Console tab.
   4. Save.
5. Paste each value exactly: no spaces before or after, and no quote marks.
6. **Expect a banner showing 2 staged changes.** Click **Details** to review them if you like, then click
   **Deploy**.

**If the variables are not on the service's Variables tab:**
- Check the project's **Shared Variables** and edit them there.
- If more than one service has these variables, stop and tell the CEO before deploying.

**Undo (works fully until A7):**
1. Open the **Deployments** tab.
2. Find the deployment that was **Active** before this one.
3. Click the three dots, then **Rollback**.

Railway's documentation says rollback restores "both the Docker image and custom variables". The old app
still works until A7, so rollback puts the site back exactly as it was.

**CEO verifies:** check V2 below. It confirms the new build is live and no longer carries the old client
ID.

### A4. Put the new ID and secret into your local `.env` (2 minutes)

**Where:** Terminal, then TextEdit.

**Do:**
1. Open the file with this command:

   ```bash
   open -e "/Users/neildobbins/Desktop/ClaudeOS/Claude_Uncommon Enterprises/Projects/Rogue Talent/rogue-talent/.env"
   ```

2. In TextEdit, find the line starting `REACT_APP_SHARETRIBE_SDK_CLIENT_ID=` and replace everything after
   the `=` with the new Client ID.
3. Find the line starting `SHARETRIBE_SDK_CLIENT_SECRET=` and replace everything after the `=` with the
   new Client secret.
4. Save with Cmd+S, then close TextEdit.
5. You can now close the Console tab that shows the secret.

This file is excluded from git (checked 29/11/2026), so it never goes to GitHub.

**Undo:**
- Put the old values back.
- After a Railway rollback, you can view them in Railway's Variables tab (the eye icon).

**CEO verifies:** check V3 below. It answers yes or no without showing any value.

### A5. Wait for the deploy, then have a quick look (about 5 minutes)

**Where:** Railway, then your browser.

**Do:**
1. Watch the **Deployments** tab. The new deployment goes from Building to Deploying to Active (or
   Success), in about 5 minutes. The site keeps running on the old deployment until then.
2. Open https://test.roguetalent.co in a private browser window. Check the homepage and the search page
   load.
3. Sign in to a test account. You will have been signed out; signing in should work as normal.

**Pages loading is not proof.** The secret is only used for booking steps and for Google sign-in. A wrong
or mismatched secret would only show up at booking, which is why A6 exists.

**If it goes wrong:**
- If the deployment shows **Failed** or **Crashed**, roll back straight away (see A3, Undo).
- Then tell the CEO.

### A6. CEO checks, including a test booking (about 10 minutes; your part is small)

**Do:** tell the CEO "A5 done". The CEO runs checks V2 and V4 below, including a real test booking on
the test site. The checklist requires this before the repo move.

**What you may need to do:** the CEO's browser will have been signed out of the test accounts. You may
need to sign it back in, because passwords are typed by you, not the CEO.

**Stop here until the CEO says A6 is green.**
- **If it is red:** roll back (see A3, Undo). The site returns to the old app straight away, and the CEO
  works out what went wrong before trying again.

### A7. Delete the old Sharetribe app (1 minute) - ONE-WAY, this fixes the leak

**Where:** Sharetribe Console, **Build**, then **Advanced**, then **Applications**.

**Do:**
1. Open the **Marketplace API** app whose Client ID begins `5b1ca222`.
2. **Check three things before you click:**
   - the Client ID begins `5b1ca222`;
   - the type is Marketplace API;
   - it is not the app you made today, and not the Integration API app.
3. Click **Delete** and confirm.

**Expect:** the list now shows the new app and the Integration API app or apps.

**What it does:** anyone holding the leaked secret is locked out for good. Until this step, the leak is
still open.

**Undo:**
- There is none. From here, a Railway rollback would **not** help, because the old app is gone.
- If something breaks after this, the fix is forward: create another app and repeat A2 to A5. Tell the
  CEO before rolling anything back.

**When:** in the same sitting, as soon as A6 is green.

**CEO verifies:** re-runs V2, and V4 step 1 (a booking request).

---

## Part B - take the repo private

Do this after A7, in a separate sitting. The same day is fine. Keep away from 09:00, 13:00 and 16:00, and
tell the CEO in chat: "Starting B12 Part B, please do not push". Agents must not push between B2 and B7.

### B1. Confirm everything is pushed (1 minute)

**Where:** Terminal.

```bash
git -C "/Users/neildobbins/Desktop/ClaudeOS/Claude_Uncommon Enterprises/Projects/Rogue Talent/rogue-talent" status -sb
```

**Expect:** the first line reads `## main...origin/main`, with nothing after it in square brackets.

**If it says `[ahead ...]`:** there is unpushed work. Ask the CEO to push it, then start again.

### B2. Rename the old repo (1 minute)

**Where:** GitHub, https://github.com/uncommonenterprises/rogue-talent/settings

**Do:**
1. On the **General** page, in **Repository name**, type `rogue-talent-public-archive`.
2. Click **Rename**.

**Expect:**
- The page reloads at https://github.com/uncommonenterprises/rogue-talent-public-archive
- Railway and the site carry on as normal. Nothing new is pushed to this repo from now on.

**Undo:** rename it back to `rogue-talent`. This is only possible before B4 takes the name.

### B3. Take a full copy (about 1 minute)

**Where:** Terminal.

```bash
git clone --mirror https://github.com/uncommonenterprises/rogue-talent-public-archive.git /tmp/rt-mirror
```

**Expect:**
- `Cloning into bare repository '/tmp/rt-mirror'...`, then `done.`
- It is about 43 MB.

**If it goes wrong:**
- If it says the folder already exists, run `rm -rf /tmp/rt-mirror` and try again.
- If it asks for a username or password, run `gh auth setup-git`, then try again.

**Undo:** nothing to undo. It is a copy in a temporary folder.

### B4. Create the new private repo (1 minute)

**Where:** GitHub, https://github.com/new

**Do:**
1. Owner: `uncommonenterprises`.
2. Repository name: `rogue-talent`.
3. Choose **Private**.
4. Leave the README, .gitignore and licence options all off or None (GitHub spells it "license").
5. Click **Create repository**.

**Expect:** an empty repo page with "Quick setup" instructions.

**Undo:**
1. In the new repo, go to **Settings**, then **Danger Zone**, then **Delete**. It is only an empty copy,
   and nothing depends on it before B7.
2. Then rename the old repo back (see B2, Undo).

### B5. Push the copy into the new repo (about 1 minute)

**Where:** Terminal.

```bash
git -C /tmp/rt-mirror push --mirror https://github.com/uncommonenterprises/rogue-talent.git
```

**Expect:** about six lines reading `* [new branch]`, and no line containing `error` or `rejected`.

**If GitHub refuses the push because it found a secret in the old history:**
- Stop and tell the CEO. Do not bypass it in a hurry.
- It is unlikely, because these checks do not normally run on private repos on personal accounts.
- The CEO will advise. The values in that history are already public, and the Sharetribe one is dead
  after A7.

Then check the new repo:

```bash
gh repo view uncommonenterprises/rogue-talent --json visibility,isFork
```

**Expect:** `{"isFork":false,"visibility":"PRIVATE"}`

**CEO verifies:** check V5 below. It compares every branch in the old and new repos.

### B6. Check your local copy points at the new repo (1 minute)

**Where:** Terminal.

The address has not changed, because the new repo took the old name, so no change is needed. Confirm with
these two commands:

```bash
git -C "/Users/neildobbins/Desktop/ClaudeOS/Claude_Uncommon Enterprises/Projects/Rogue Talent/rogue-talent" fetch origin
```

```bash
git -C "/Users/neildobbins/Desktop/ClaudeOS/Claude_Uncommon Enterprises/Projects/Rogue Talent/rogue-talent" status -sb
```

**Expect:** `## main...origin/main`, with no `[ahead` or `[behind`.

**If either command errors:** set the address explicitly, then repeat both commands.

```bash
git -C "/Users/neildobbins/Desktop/ClaudeOS/Claude_Uncommon Enterprises/Projects/Rogue Talent/rogue-talent" remote set-url origin https://github.com/uncommonenterprises/rogue-talent.git
```

**Other machines:** if you have a copy of this repo on another computer, it needs the same check plus A1.
Tell the CEO if so.

### B7. Reconnect Railway to the new repo (3 minutes)

**Where:** GitHub, then Railway.

**Do:**
1. **Give Railway access to the new repo:**
   1. On GitHub, click your avatar, then **Settings**, then **Applications**, then **Installed GitHub
      Apps**, then **Railway**, then **Configure**.
   2. Look at **Repository access**:
      - if it says **All repositories**, there is nothing to do;
      - if it says **Only select repositories**, add `rogue-talent` (the new one) and click **Save**.
2. **Switch Railway over:**
   1. In Railway, open the Rogue Talent project, then the web service, then **Settings**, then
      **Source**.
   2. It shows the old repo, possibly as `rogue-talent-public-archive`. Click **Disconnect**.
   3. Click **Connect Repo** and choose `uncommonenterprises/rogue-talent`, **not**
      `-public-archive`.
   4. Branch: `main`. Check that automatic deploys on push to `main` are on.

**Expect:**
- Railway may start a deploy straight away. The site keeps serving the current deployment meanwhile.
- The variables, the domain and test.roguetalent.co are unchanged. They belong to the service, not the
  repo.

**Undo:**
- Disconnect, then reconnect `rogue-talent-public-archive`.
- If you have already done B9, unarchive that repo first.

### B8. Deploy check (about 5 minutes; the CEO pushes, you watch)

**Do:**
1. Tell the CEO "B7 done".
2. The CEO pushes a tiny commit, "B12: deploy check from private repo". It adds a one-line file the site
   will serve.
3. In Railway's **Deployments** tab, watch that commit go to Active.

**Expect:** the CEO confirms the file is live (check V6). This proves Railway now builds from the private
repo. The CEO also re-runs the smoke test.

**If the deploy does not appear within 2 minutes:** recheck B7, especially the GitHub access in B7
step 1.

### B9. Archive the old repo (1 minute)

**Where:** GitHub, https://github.com/uncommonenterprises/rogue-talent-public-archive/settings

**Do:**
1. Scroll to **Danger Zone** and click **Archive this repository**.
2. Confirm by typing the name.

**Expect:** a banner saying the repository is archived and read-only.

**Important:** it is still **public**, because an archived fork cannot be made private. See B12.

**Undo:** **Settings**, then **Unarchive this repository**.

### B10. Check the GitHub security settings (1 minute)

**Where:** https://github.com/uncommonenterprises/rogue-talent/settings/security_analysis (in Settings
it is called "Code security" or "Advanced Security").

**Expect:** secret scanning and push protection are **probably not offered** on a private repo owned by a
personal account. They need a paid organisation plan.

- **If they are not offered:** that is expected. **Do not buy anything.** Our committed secret-blocking
  check (A1 and B11) is the backstop, which is why it is not optional.
- **If they are offered free:** switch on secret scanning and push protection.

**Also expected:**
- The old repo's GitHub Actions secret (`CRON_SECRET`) did not come across.
- **Leave it that way.** The scheduled emails run on cron-job.org, and the GitHub schedule is switched
  off in the code. Re-enabling it would send every email twice.

### B11. Re-check the secret-blocking check, then tidy up (1 minute)

```bash
git -C "/Users/neildobbins/Desktop/ClaudeOS/Claude_Uncommon Enterprises/Projects/Rogue Talent/rogue-talent" config core.hooksPath
```

**Expect:** `.githooks`. If it shows anything else, re-run the first command in A1.

Then delete the temporary copy:

```bash
rm -rf /tmp/rt-mirror
```

**When to delete it:** if you plan to do B12 later rather than now, keep this copy until B12 is done.

### B12. Delete the old public repo (1 minute) - ONE-WAY, optional, recommended

**Why it matters:**
- After B9 the old repo is read-only, but it is **still public**.
- It contains everything up to today: the board pack, legal drafts, compliance documents and the
  external briefs.
- `neil-this-week.md` says "everything in these packs is publicly readable in the repo". That stays true
  until this repo is deleted.
- Going private only protects what comes next. Anyone who already copied the public repo keeps their
  copy.

**My recommendation:** delete it in this sitting, once three things are true:
- the CEO reports V5 (every branch matches) and V6 (Railway builds from the new repo) green;
- nothing else uses the old repo (nobody else has forked it, and it has no pull requests; both checked
  29/11/2026);
- the private repo holds the full history.

The checklist says "archive first, delete once confident". With V5 and V6 green, that confidence is
there. If you would rather wait, archive now (B9) and delete within a few days.

**Where:** https://github.com/uncommonenterprises/rogue-talent-public-archive/settings

**Do:**
1. Scroll to **Danger Zone**. If the repo is archived, the delete button is still there.
2. Click **Delete this repository** and confirm by typing the name.

**Undo:** none. The full history remains in the private repo and on your Mac.

**CEO verifies:** check V7 below.

---

## CEO verification checks

These are run by the CEO after each step. The commands use real values and print no secrets.

**V1 - after A1 (and again after B11): the secret-blocking check is armed and works**

```bash
git -C "/Users/neildobbins/Desktop/ClaudeOS/Claude_Uncommon Enterprises/Projects/Rogue Talent/rogue-talent" config core.hooksPath
```

Expect `.githooks`. Then try to commit a fake Stripe-style key. It is built in pieces so that this pack
itself does not trip the check.

```bash
cd "/Users/neildobbins/Desktop/ClaudeOS/Claude_Uncommon Enterprises/Projects/Rogue Talent/rogue-talent" && printf 'test_key=sk_%s_%s\n' live abcdefghijklmnopqrstuvwxyz0123 > hook-test.txt && git add hook-test.txt && git commit -m "hook test - must be blocked"
```

Expect a message containing `COMMIT BLOCKED` and naming `hook-test.txt`. Then clean up:

```bash
cd "/Users/neildobbins/Desktop/ClaudeOS/Claude_Uncommon Enterprises/Projects/Rogue Talent/rogue-talent" && git rm --cached -q hook-test.txt && rm hook-test.txt
```

If the commit went through instead, the check is not armed. Undo the commit (never push it), then re-run
A1:

```bash
cd "/Users/neildobbins/Desktop/ClaudeOS/Claude_Uncommon Enterprises/Projects/Rogue Talent/rogue-talent" && git reset -q HEAD~1 && rm hook-test.txt
```

**V2 - after A5 (and again after A7): the new build is live without the old client ID**

```bash
js=$(curl -sS https://test.roguetalent.co/ | grep -o '/static/js/main\.[a-z0-9]*\.js' | head -1); echo "$js"; curl -sS "https://test.roguetalent.co$js" | grep -c "5b1ca222-2626"
```

- **Before (measured 29/11/2026):** `/static/js/main.c15b0f3c.js`, then `1`.
- **After:** a different file name, then `0`.
- **If it still shows `1`:** Railway reused the old build, and the browser is still using the old client
  ID.
  - **Do not let Neil do A7.**
  - Force a fresh build by pushing a commit to `main`, or have Neil click **Redeploy** on the latest
    deployment.
  - Re-run until it shows `0`.

Also confirm the homepage and search return 200:

```bash
curl -sS -o /dev/null -w '%{http_code}\n' https://test.roguetalent.co/
```

```bash
curl -sS -o /dev/null -w '%{http_code}\n' https://test.roguetalent.co/s
```

**V3 - after A4: the old values are gone from `.env` (yes or no answers, no values shown)**

```bash
grep -q '^REACT_APP_SHARETRIBE_SDK_CLIENT_ID=5b1ca222' "/Users/neildobbins/Desktop/ClaudeOS/Claude_Uncommon Enterprises/Projects/Rogue Talent/rogue-talent/.env" && echo "OLD client ID still in .env" || echo "OK: old client ID gone from .env"
```

```bash
grep -q '^SHARETRIBE_SDK_CLIENT_SECRET=882a' "/Users/neildobbins/Desktop/ClaudeOS/Claude_Uncommon Enterprises/Projects/Rogue Talent/rogue-talent/.env" && echo "OLD secret still in .env" || echo "OK: old secret gone from .env"
```

If the permission system blocks reading `.env`, take Neil's word for A4. Local `.env` only affects
running the site on the Mac, not the test site.

**V4 - after A5 (gate for A7): the booking path works with the new secret**

1. As a test client, request a booking on a test model's profile, through to submitting the request.
   - This uses a privileged step, which needs the new secret to match the new client ID.
   - **Pass:** the request goes through with no error at checkout.
2. As the test model, accept the request. Then cancel or decline it, to leave test data tidy.
3. If Google sign-in is switched on for the test site, try it. It also uses the secret.
4. As a reviewer, open https://test.roguetalent.co/review. It should load the queue as before.
   - It uses the Integration credentials, which are unchanged, so this is a sanity check only.
5. **Scheduled jobs:**
   - For the next hour, watch Neil's inboxes (the hourly service-alert watch) for any cron-job.org
     failure email. None is expected, because `CRON_SECRET` and the site address have not changed.
   - If one arrives during the deploy minutes only, the next run catches up. Both jobs send each email
     once.

**V5 - after B5: the new repo matches the old one, branch for branch**

```bash
diff <(git ls-remote https://github.com/uncommonenterprises/rogue-talent-public-archive.git | sort) <(git ls-remote https://github.com/uncommonenterprises/rogue-talent.git | sort) && echo "IDENTICAL"
```

Expect `IDENTICAL`. Run this before B8, because the B8 commit makes `main` differ on purpose.

Then check the repo is private and no longer a fork:

```bash
gh repo view uncommonenterprises/rogue-talent --json visibility,isFork
```

Expect `{"isFork":false,"visibility":"PRIVATE"}`. Then check anonymous visitors cannot see it:

```bash
curl -sS -o /dev/null -w '%{http_code}\n' https://github.com/uncommonenterprises/rogue-talent
```

Expect `404`.

**V6 - B8: Railway builds from the private repo**

Push the deploy-check commit (do not use `git add -A`):

```bash
cd "/Users/neildobbins/Desktop/ClaudeOS/Claude_Uncommon Enterprises/Projects/Rogue Talent/rogue-talent" && echo "Deployed from the private repo (B12)." > public/deploy-check.txt && git add public/deploy-check.txt && git commit -m "B12: deploy check from private repo" && git push origin main
```

After about 5 minutes:

```bash
curl -sS https://test.roguetalent.co/deploy-check.txt
```

- **Expect:** `Deployed from the private repo (B12).`
- **While it shows a 404 page:** Railway has not built the new commit yet. Wait. If it is still missing
  after 10 minutes, ask Neil to recheck B7.
- **Then smoke test:**
  - re-run V2 (the count should still be `0`);
  - load the homepage and search;
  - make one booking request as in V4 step 1, then decline it.

**V7 - after B9 and B12**

```bash
gh repo view uncommonenterprises/rogue-talent-public-archive --json isArchived,visibility
```

- **After B9:** `{"isArchived":true,"visibility":"PUBLIC"}`
- **After B12:** an error saying the repository could not be resolved. That is the pass.

---

## What could break, and what will not

| Thing | Affected? | Why, and what to watch |
| --- | --- | --- |
| test.roguetalent.co pages | Briefly rebuilt, no outage expected | Railway keeps the old deployment running until the new one is ready. If a deploy fails, Rollback (A3). |
| Bookings (request, accept and other privileged steps) | **Yes, this is the real test** | They need the new secret to match the new client ID. Checked by V4 before A7. |
| Anyone signed in to the test site | Signed out once | The sign-in cookie is tied to the client ID. Agents' browsers too, so Neil may need to sign test accounts back in. |
| Google sign-in, if switched on | Yes | It uses the secret. Covered by V4 step 3. |
| Review tool | No | It uses the Integration credentials, which this does not change. |
| cron-job.org jobs (decision emails every 10 minutes, verify reminder at 09:00) | No | `CRON_SECRET` and the site address are unchanged. A deploy minute could, at worst, fail one run; the next run catches up. |
| Sealed flag records | No | They are keyed on `REVIEW_CASE_KEY` or the Integration secret, and neither changes. |
| Stripe, Postmark, Google Maps, the domain | No | Not touched. |
| GitHub Actions manual workflow | Only if ever used | The `CRON_SECRET` Actions secret is not copied to the new repo. Schedules stay on cron-job.org. Do not re-enable the GitHub schedule. |
| GitHub secret scanning | Probably lost on private | Not offered free for private repos on personal accounts. The committed secret-blocking check is the backstop. |
| CEO's scheduled sessions | Must pause pushing during Part B | A push between B2 and B7 could land in the wrong repo. That is why Part B avoids 09:00, 13:00 and 16:00. |

## After the script (CEO housekeeping, not Neil)

- **Mark these docs done:**
  - `docs/repo-migration-checklist.md`;
  - B12 and the "Leaked Sharetribe secret" risk in `docs/ceo/operating-file.md`;
  - critical path item 5 in `docs/live-launch-runbook.md`.
- **Log it** in `docs/team-decision-log.md`.
- **Correct `CLAUDE.md`, "Secret hygiene".** It says GitHub secret scanning and push protection are on,
  which will no longer be true after B10.
- **Remove `public/deploy-check.txt`** in a follow-up commit.
- **Queue as separate items:**
  - the Google Maps key, which is also in the public history: confirm it is restricted to
    test.roguetalent.co by website address in Google Cloud, and rotate it if not;
  - Fable finding 8, which must be fixed before any future rotation of the Integration secret;
  - future Sharetribe template updates, which now need the `sharetribe/web-template` repo added as a
    second remote, because the new repo is not a fork.
