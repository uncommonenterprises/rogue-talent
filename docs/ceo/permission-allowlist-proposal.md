# Permission allowlist - proposal for Neil (29/11/2026)

**Why:** scheduled CEO sessions run while you're away. If one hits an "Allow?" prompt, it stops
until you answer. I can't change my own permission settings, so you review this list and switch it on.

**What it covers:** routine, reversible work in this repo and on the TEST site only. **Not included,
on purpose:**
- sending email or messages;
- anything involving money;
- deleting files outside the repo;
- live environments;
- changing settings;
- the Gmail send or draft tools.

Those keep prompting.

## How to switch it on

1. Open `.claude/settings.json` in this repo (it is committed and shared).
2. Under `"permissions"` > `"allow"`, add the lines below.
3. Save the file.

Or tell me "apply the allowlist proposal". I will then make exactly this edit, and nothing else, in
the same conversation.

```json
"Bash(git status*)",
"Bash(git diff*)",
"Bash(git log*)",
"Bash(git show*)",
"Bash(git add *)",
"Bash(git commit *)",
"Bash(git push origin main*)",
"Bash(git pull*)",
"Bash(git fetch*)",
"Bash(git worktree *)",
"Bash(git merge *)",
"Bash(git checkout *)",
"Bash(git branch*)",
"Bash(CI=true node scripts/build.js*)",
"Bash(node scripts/build-server.js*)",
"Bash(CI=true node scripts/test.js*)",
"Bash(npx jest *)",
"Bash(node *)",
"Bash(python3 *)",
"Bash(curl -s https://test.roguetalent.co*)",
"Bash(ls *)",
"Bash(cat *)",
"Bash(grep *)",
"Bash(sed -n *)",
"Bash(head *)",
"Bash(tail *)",
"Bash(wc *)",
"Bash(mkdir *)",
"Read(//Users/neildobbins/Desktop/ClaudeOS/**)",
"Edit(//Users/neildobbins/Desktop/ClaudeOS/Claude_Uncommon Enterprises/Projects/Rogue Talent/rogue-talent/**)",
"Write(//Users/neildobbins/Desktop/ClaudeOS/Claude_Uncommon Enterprises/Projects/Rogue Talent/rogue-talent/**)",
"WebSearch",
"WebFetch",
"Agent",
"mcp__playwright__*",
"mcp__Claude_Browser__*"
```

**Points to weigh:**
- `node *` and `python3 *` are broad. They let me run any script, which is how live checks on the test
  site work. If you'd rather keep them prompting, remove those two lines. Live checks will then
  wait for you.
- The built-in browser line lets sessions use the Console while you are signed in there. The
  governance and CLAUDE.md test-only rules still apply.
- The approval-gate hook (`.claude/hooks/guard-approval-gate.sh`) stays in place either way.
