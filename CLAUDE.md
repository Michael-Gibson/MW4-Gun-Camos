# MW4 Camo Tracker: working notes for Claude

A plain HTML/CSS/JS tracker for Call of Duty: Modern Warfare 4. Game data is in `mw4-data.js` (live and upcoming events can also be in `live-events/events.js`, a data-only file in the format of `live-events/README.md`, checked by `node tools/check-live-events.js`), app logic in `script.js`, styles in `styles.css`. The README explains the features and data layout.

## MW4 research agents: use them every session

The owner wants these project agents (in `.claude/agents/`) used every time we work on this app:

- **mw4-update-scout:** run it at the start of a session, in the background, but **at most once a day**: skip it if it already ran that day (the last check date is kept in the `update-scout-once-a-day` memory note). Run it again after a known game update, even on the same day. It checks for new MW4 changes (patches, seasons, weapons, camos, DMZ) against `mw4-data.js`. Share what it finds and offer to add it.
- **mw4-researcher:** use it for any MW4 fact that goes into `mw4-data.js` (challenges, costs, weapons). It cross-checks several sources. Don't add game data from memory.
- **mw4-dmz-auditor:** run it after a season, mid-season update or patch, or when the owner asks, to check every 3D Printer recipe (ingredients, rarity, unlock) and every printer upgrade tier (cash, items, what it gives) in `mw4-data.js`. The owner wants these kept up to date.
- **mw4-feature-scout:** run it when planning what to build next, or at the end of a piece of work, to suggest features that would help players track MW4 progress.

Show their findings to the owner. Flag anything single-sourced or unconfirmed in the data (`verify` notes, "$ ?") instead of guessing.

## Routine for every change (approved by the owner)

1. Create a new branch before starting.
2. Make the change and test it thoroughly. Do a syntax check (`node --check`), then run the browser tests: `cd tests && npm install && npm test` (headless Microsoft Edge via `playwright-core`, `channel: 'msedge'`). Add or update checks in the matching `tests/test-*.js` file for every change, and look at the screenshots in `tests/output/`.
3. Update `README.md`: the feature text, plus a Changelog entry under "Unreleased (branch `name`)".
4. Report, then **wait for the owner's go-ahead**.
5. On go-ahead, run the usual cycle: move the Unreleased entries under today's date, commit, `git push -u origin <branch>`, `git checkout main`, `git pull`, `git merge <branch>`, `git push`, delete the branch locally and on GitHub, and confirm `main` matches `origin/main`.

### The one exception: live event updates (approved by the owner, 15 Dec 2026)

A pull request that changes **only `live-events/events.js`**, from a branch in this repository, is merged automatically by the GitHub workflow `.github/workflows/checks.yml` once the checker (`tools/check-live-events.js`), the syntax check and the tests pass. That's how the live event data agent's daily updates get in. Everything else follows the routine above and waits for the owner. Don't widen the exception (more files, skipped checks) without the owner's OK. In a session, I still ask before merging anything myself, live events included.

## Starting a session (every logon)

The owner wants the context restored every time they reopen this folder. At the start of each session:
1. Read the memory notes: `mw4-tracker-current-state` (the session handoff), `mw4-todo-list` (feature to-dos, including the map plan) and `mw4-pending-data-fixes` (data that should change, and things to check in game).
2. Check `git status`, `git branch` and `git stash list`.
3. Tell the owner where things stand: what's in progress, what's waiting on them, and any pending findings.
4. **List everything in the notes that hasn't been covered yet**, so nothing is forgotten:
   - the to-do items;
   - the data that should change;
   - the in-game checks waiting on the owner;
   - unanswered questions.

   Keep it short and grouped, and say which item is next.

Keep the notes updated as work moves on: a new branch started, a change waiting for approval, something merged, new scout or research findings, open questions. Finished work is recorded in the README changelog and git history, so the notes only need the current state and what's left to do.

## Ending a session (every logoff)

When the owner says they're logging off or done for now (e.g. "logging off", "that's it for today", "bye"):
1. **Make sure everything is noted down for next time.** Update the memory notes with the current state, new findings, requests, to-dos and open questions from this session, so the next session's list is complete.
2. **Check git** (`git status`, `git branch`, `git stash list`) for anything not committed or not merged:
   - **Work that's finished and tested** but not committed or merged: say what it is and **ask whether to commit it** (the usual go-ahead cycle in step 5 of the routine).
   - **Work that isn't finished:** **ask whether to save the branch**: commit it as work in progress and push the branch, without merging. Note in the handoff what's left to do on it.
   - Never commit, push or merge without the owner's answer.
3. End with a short summary: what got done, what's saved for next time, and what's waiting on the owner.

## Notes

- Node is in `C:\Program Files\nodejs` but not on the Git Bash PATH: use `export PATH="$PATH:/c/Program Files/nodejs"`.
- Progress is saved by weapon name and camo id. Don't rename ids, and add a migration in `script.js` when a saved format changes.
