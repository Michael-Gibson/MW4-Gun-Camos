# Live events

This folder holds MW4's live and upcoming events in one standard format. The **live event data agent** keeps it up to date, and the app reads it every time it opens: a `git pull` is all it takes to get new events.

- **`events.js`**: the events. It's the only file the app reads from here.
- **Checker:** `node tools/check-live-events.js` checks the file. An update goes in only if it passes (and the tests pass).

## How an update gets in

The agent puts its update on a new branch and opens a pull request to `main`. The GitHub workflow `.github/workflows/checks.yml` then runs the checker (against the version on `main`), a syntax check and every browser test. If the pull request changes **only `live-events/events.js`** and everything passes, the workflow merges it by itself. Anything else (another file changed, a failed check) waits for the owner. After that, `git pull` brings the update to your copy.

## How the app uses it

- An event whose `id` matches a built-in event in `mw4-data.js` **replaces** it. Your saved ticks and counts carry over, because they're saved by event id plus camo or task id.
- Any other event is **added** to the EVENTS tab.
- The app sorts events into LIVE NOW, UPCOMING and ENDED by their dates on its own, so nothing has to be moved when an event starts or ends.
- An entry that isn't in the expected format is skipped, so a bad update can't break the app.
- These cards say **LIVE UPDATE · checked (date)**, and the footnote says when the folder was last checked.

## The file

`events.js` is **data only**: `//` comment lines, then `window.MW4_LIVE_EVENTS =`, then one JSON object, then `;`. (A `.js` file and not `.json`, because a page opened straight from disk can't load JSON files.) Anything else (code, `/* */` comments, text after the object) is refused by the checker.

```js
// comments
window.MW4_LIVE_EVENTS = {
  "format": 1,
  "updated": "2026-12-15",
  "events": [ { ...event... } ]
};
```

| Key | Required | What |
|---|---|---|
| `format` | yes | Always `1`. |
| `updated` | yes | The day the agent last checked, `"YYYY-MM-DD"`. |
| `events` | yes | The list of events (at most 100). |

## An event

| Key | Required | What |
|---|---|---|
| `id` | yes | Lowercase words joined by dashes (`"resupply-run-x01"`). **Never change or remove an id** while an event is on or less than 30 days over: saved progress uses it. Use the built-in event's id to update one from `mw4-data.js`. |
| `name` | yes | As shown in game, in capitals (`"RESUPPLY RUN: X01"`). |
| `modes` | yes | Any of `"mp"`, `"dmz"`, `"wz"`. |
| `kind` | yes | A short type: `"Event camos"`, `"Trades"`, `"Threat Briefing"`, `"Event Pass"`, `"Limited modes"`, `"Warzone"`, `"Free access"`… |
| `start` | yes* | Time **with its time zone**: `"2026-12-15T10:00:00-08:00"`. |
| `end` | yes* | The same, or `null` with an `endNote` (`"not announced"`). |
| `weekly` | instead of start/end | `{ "first": "2026-11-21T10:00:00-08:00", "hours": 24, "label": "Every Friday for 24 hours" }`. |
| `timeUnknown` + `timeNote` | if no time was announced | `true`, plus a note such as `"No start or end time announced: the countdown assumes 10 AM PT, the usual reset."` (use 10 AM PT). |
| `summary` | yes | One or two plain sentences: what to do. |
| `counter` + `rewards` | for reward tiers | `"counter": true` and `"rewards": [{ "at": 1, "text": "..." }, ...]`, with `at` going up. Without a counter, `rewards` is `[{ "text": "..." }]`. |
| `camos` | for event camos | `[{ "id", "name", "group", "challenge": { "mp", "dmz", "wz" }, "note" }]`. One may be `"auto": "all"` (done by itself once the rest are). |
| `tasks` + `tasksLabel` | for trades or other things to tick | `[{ "id", "name", "type", "rarity", "cost": [["CPU", 6], ["Gilded Maritime Relic", 5, "epic"]], "note" }]`. A cost's third value is the rarity of an item that isn't a 3D Printer material. One task may be `"auto": "all"`. `tasksLabel` is the list heading (`"TRADES (EACH GIVES 2)"`). |
| `notes` | no | A list of extra sentences. |
| `checked` | yes | The day these facts were checked, `"YYYY-MM-DD"`. |
| `sources` | yes | A list of the sites used, e.g. `"official blog (via GamesBeat): dates, rewards"`, `"codcentral: costs"`. |
| `unconfirmed` | if anything is | A list of sentences saying what's unconfirmed and why: `"the trade costs come from one site only (codcentral, 15 Dec)"`. **Required when there's only one source.** The app shows it as the card's ⚠ line. |

Rarities: `common`, `uncommon`, `rare`, `epic`, `legendary`, `ultra`. Text is plain (no HTML), up to 2,000 characters per value.

## Rules for the agent

1. Check every fact against **two or more sources** (the official blog or patch notes first). Anything found on one site only goes in `unconfirmed`.
2. Keep ids as they are, and keep every camo and task id. Don't remove an event until it has been over for 30 days.
3. Update `checked` on each event you re-check, and `updated` at the top.
4. Edit only this folder. Run `node tools/check-live-events.js live-events/events.js --base <the version on main>` and the tests before opening the pull request.
