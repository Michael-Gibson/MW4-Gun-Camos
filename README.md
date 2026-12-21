# MW4 Camo Tracker

A browser-based tracker for the Call of Duty: Modern Warfare 4 camo grind. You can tick off camos for every weapon, track Mastery and Prestige progress, and manage a DMZ loadout: weapon manuals, 3D Printer blueprints, crafting materials and your own goals.

It's plain HTML, CSS and JavaScript. There's no build step, no dependencies and no server. Progress is saved in your browser.

## Getting started

1. Clone or download this repository.
2. Open `index.html` in any modern browser.

That's it. If you'd rather serve it locally (for example, to use it on a second monitor or another device on your network), any static file server works:

```bash
npx serve .
# or
python -m http.server
```

## Features

The tabs sit in the header bar, between the title and Export / Import / Reset: **CAMO TRACK, PRESTIGE, MASTERY, NEXT | DMZ, EVENTS, CHALLENGES** and **STATS**. In narrower windows they get a row of their own under the title. The colour key under the header only shows where it means something (the camo tabs, and DMZ Weapons & Manuals), and every panel reaches down to the bottom of the window.

### Camo tabs

| Tab | What it tracks |
| --- | --- |
| **Camo Track** | The full per-weapon track: 8 Military camos (each shows the weapon level that unlocks it, e.g. "Reach weapon level 26"), 3 weapon-specific Special camos (each shows the weapon level that opens it, e.g. "Opens at weapon level 46"), then Gold → Platinum → Harmonic Break → Divergence. An **ALL / Multiplayer / DMZ / Warzone** toggle switches the challenge text for each view. **ALL** shows every mode's challenge side by side on each camo (MP, DMZ, WZ), so you can pick the mode where it's easiest. Text that's the same in every mode, such as the Military levels, shows once as "MP · DMZ · WZ". The top of each gun page stays pinned while you scroll: the gun name and this toggle, the "shared between Multiplayer, DMZ and Warzone" line, and the WEAPON LEVEL bar. That way you can switch views or set your level from anywhere on the page (on phones, where the panel is short, just the name and toggle row is pinned) (Warzone has its own, usually smaller, targets for the Special and Completionist camos). Every camo is shared across the three modes, as in game, so checking one in any view marks it done in all of them. Gold, Platinum, Harmonic Break and Divergence each show a live **LOCKED / ✓ OPEN** line built from what you've ticked, for example "LOCKED · 6/8 Assault Rifle Golds" plus the weapons that still need Gold, or "12/33 Platinum camos (any weapon)". **Divergence is automatic:** it has no box to tick. A gun's Divergence box fills with the Divergence colour (background and border) once that gun has Harmonic Break **and** at least 33 guns have Harmonic Break; a gun without its own Harmonic Break stays locked however many others have it. **SET LEVEL:** a button at the top of each gun opens a menu that asks whether you've prestiged the gun (No / Prestige 1 / Prestige Master) and its level (Prestige Master goes up to 1000). Saving ticks every Military camo the gun has reached (all 8 once it's prestiged) and every Prestige camo it qualifies for, and a message says which. Each Military, Special and Prestige camo you haven't ticked then shows **✓ OPEN** or what's still needed ("LOCKED · 11 levels to go"), the card says what's next ("Next: MILITARY 5 at level 44 (4 levels away)"), and the weapon list shows a badge (**LV 40**, **P1 · LV 5**, **PM 160**). Nothing is ever unticked, and Specials are never ticked for you, because they also need their challenge. **Tick many at once:** two buttons beside SET LEVEL. **SELECT** lets you tap every camo you've done on that gun (they show with an amber dashed outline), then **TICK** saves them together; **PICK ALL**, **CLEAR** and **CANCEL** (or Esc) are on the bar, each section heading (MILITARY, SPECIAL, COMPLETIONIST) gets its own **PICK ALL**, and nothing is saved until you press TICK. SELECT has the same **TICK / UNTICK** switch as QUICK TICK: in UNTICK mode you tap the camos you've ticked (the box clears and gets a red dashed outline), the PICK ALL buttons pick ticked camos, and **UNTICK n** takes them all off together; camos not ticked are left alone, and SELECT always starts on TICK. **QUICK TICK** opens a grid of every gun (down the side) and every camo (across the top). Tap single boxes, or use a ☐ box to pick a whole set: a **group band** at the top (MILITARY, SPECIAL, COMPLETIONIST), a camo's **column**, a **class** heading or a **gun's row** (tap it again to unpick; – means some are picked). **Drag across boxes** to pick a whole block, like cells in a spreadsheet: dragging back shrinks it, starting on a picked box unpicks, and the grid scrolls along at its edges (on a touch screen, hold a box first, then drag; a plain swipe still scrolls). **PICK ALL SHOWN** picks every open box the class filter shows, and **UNDO** (or Ctrl+Z) steps back through your picks, CLEAR included. The class filter narrows the grid, so a filter plus a band gives, say, Military on every Assault Rifle. With **Military in order** on (the default, remembered), picking M5 also picks M1–M4, and unpicking M3 unpicks M4–M8. TICK then saves them all at once. Camos already ticked show a faint ✓ and are left alone, and Divergence still fills in by itself. **UNTICK** (the switch beside the QUICK TICK title) works the same way in reverse: the camos you've ticked become the ones you pick (✓, a red ✕ once picked), with the same single boxes, bands, columns, classes and rows; with Military in order, picking M3 to untick also picks M4–M8 (you can't keep M4 without M3). **UNTICK n** then takes them all off at once (a message says how many); nothing changes before you press it, switching modes drops the picks, and QUICK TICK always opens on TICK. **CLEAR** drops every pick in either mode, whether you've picked one box, some, or everything. Both also work on the Prestige tab. **Camo colours:** everywhere a gun's tier shows (the weapon list, class headers, the pill by the gun's name, the colour key), Harmonic Break is metallic red like the camo, and Divergence is a rainbow mirror: a slowly flowing rainbow border with a silver sheen. **Camo looks:** once earned, the Gold, Platinum, Harmonic Break and Divergence boxes take on a look-alike of the camo as their background (Harmonic Break and Divergence move slowly, like the animated camos in game; this stops if your system is set to reduce motion). An earned Divergence box is the rainbow mirror all over: the same flowing rainbow as its border, under silver mirror diamonds, with its text on dark backings so it stays readable. |
| **Prestige** | Weapon Prestige camos (the Pyroclast set), per weapon, each with how to get it: Pyroclast at Prestige 1, Terminus at max level again in Prestige 1 (which starts Prestige Master), Scatter at Prestige Master level 150, Cascade at 250. The same **SET LEVEL** card is here, and ticks the ones you've reached. Each one you've earned shows a drawing of the camo on its box: black scales with more and more neon green. |
| **Mastery** | The account-wide Mastery camos, with **Multiplayer**, **DMZ** and **Warzone** side by side. Each camo shows its challenge, the camo it needs first, and a progress counter (e.g. 112 / 300) that ticks the camo done when you reach the target. A **Divergence** box at the top counts your Harmonic Breaks toward the 33 that open Mastery. Each Mastery camo you've earned shows **its real in-game swatch** on its card: the tile from the game's MASTERY menu sits sharp on the right, with a stretched copy of it across the rest of the card, and the animated ones get a slow sheen. |

Camo Track and Prestige are tracked per weapon. Mastery isn't: in game any weapon counts toward it, and each Mastery camo unlocks on every weapon at once.

The weapon list on the left is grouped by class and searchable. Each weapon is colored by the highest tier it has reached (all camos up to that tier must be checked in order). A class header only lights up once **every** weapon in that class reaches the tier.

**Locked camos can't be ticked.** A camo's box has a padlock until what it needs is done, on the weapon's page, in SELECT and in QUICK TICK:

| Camo | Opens once you've ticked |
| --- | --- |
| **Gold** | all 8 Military and 3 Special camos on that weapon |
| **Platinum** | that weapon's Gold, and as many Golds in its class as it had weapons at launch (AR 8, SMG 5, Shotgun 2, LMG 3, Marksman 3, Sniper 3, Pistol 4, Launcher 4, Melee 1) |
| **Harmonic Break** | that weapon's Platinum, and 33 Platinums on any weapons |
| **Military, Special, Prestige** | the weapon level or prestige, once you've used SET LEVEL on that weapon. With no level set the tracker can't know, so the box stays open |
| **Mastery** (its tab) | Divergence (33 Harmonic Breaks) for the first camo in each mode, then the camo before it. The counter is locked too |

In SELECT and QUICK TICK your picks count as you go: pick a gun's 8 Military and 3 Special camos and its Gold opens, so you can still tick everything in one go. Ticks you already have are never removed, and you can always untick.

### What's next (the NEXT tab)

The closest unlocks across every weapon, to plan a session at a glance. It's worked out from your ticks and weapon levels, so there's nothing extra to fill in. The tracker can't see how far along a challenge is in game, so "closest" means the fewest camos or levels left.

The lists are in a sidebar on the left (it folds to icons, like the DMZ one). **EVERYTHING** shows the closest few of each, with **SHOW ALL** for the rest:

- **DO NOW:** every challenge you can do right now: open Special camos, and Gold, Platinum or Harmonic Break once nothing else holds them back. Each weapon's card says how far it is from its next one (e.g. **3 TO GOLD**), closest first. Tick a camo right there; the message has an **UNDO**. Military camos whose level you've passed but haven't ticked share one box. The **ALL / MULTIPLAYER / DMZ / WARZONE** switch is the Camo Track's own.
- **LEVEL UP:** the levels left to each weapon's next Military camo, or to opening its next Special, fewest first, with what follows. **SET LEVEL** is on every line. Without a level set, the distance is a guess from your ticks, marked **≤** in amber.
- **BIG UNLOCKS:** what several weapons open together: the Golds each class needs for Platinum, 33 Platinum for Harmonic Break, and 33 Harmonic Breaks for Divergence and Mastery. Each names the weapons closest to helping, and says when a weapon's Platinum still needs its class's Golds. Once Mastery is open, the next Mastery camo in each mode shows here with your count.
- **PRESTIGE:** weapons that have passed every Military and Special level, with their next Pyroclast camo and, in Prestige Master, the levels to go.

The **class** menu narrows every list to one weapon class. Click a weapon's name to open it on the Camo Track (or the Prestige tab). The list, class and folding are remembered.

### DMZ

DMZ is its own screen. Its eight sections are in a sidebar on the left: **WEAPONS & MANUALS, BLUEPRINTS & RECIPES, NOTES & MATERIALS, BOSS BOARD, KEYS, MAP, TRAIT PLANNER** and **REFERENCE**, each with an icon and a status line (e.g. "0/37 unlocked", "51/116 recipes", "0/18 killed", "89 keys"). The open section is highlighted, and clicking a section always opens its main page, also from a weapon, boss or key page.

- **Fold the sidebar:** the **«** button next to the DMZ title folds it down to its icons (about 60px wide), so the page gets the room: 5 weapon cards per row instead of 4, and a wider map. Hover an icon to see its name and status; **»** opens it again. The tracker remembers your choice.
- **Smaller windows and phones:** the sections become one row above the page (on a phone you swipe along it, and it scrolls to the open section), so the page keeps its full width. There's no folding there.

The top of every DMZ page stays pinned while you scroll: the section title, the subtitle and the stat tiles (plus the **Show** filter on Blueprints). On a weapon's own page, the **← All weapons** button and the gun name stay pinned. On phones, only the title row is pinned.

- **Weapons & Manuals:** mark which weapons are unlocked at the Gunsmith (click a card's **LOCKED / ✓ GUNSMITH** button) and, separately, how many Weapon Manuals you've extracted toward the *War Spoils* camo (click the diamonds, 3 needed), plus per-weapon blueprints. Click anywhere else on a card to open that weapon; **← All weapons** takes you back to the same spot in the list. The overview works well on a second monitor.
- **Blueprints & Recipes:** a checklist of 3D Printer recipes grouped like the in-game menu, with rarity tags. Every recipe comes from the data file, so new ones appear automatically after an update. An **X01 PRINTER** section lists the recipes only the 3D Printer inside X01 can make, an **INGREDIENTS** section the ingredients you can print once you have the Uncommon / Epic Ingredient Printing upgrades, and a **SPECIAL** section the Season 1 Reloaded recipes paid only with Seasonal Contraband. Newer recipes show a short note on how to unlock them (e.g. "Unlock: X01 Orders page 2") or what they cost.
  - **Can I print it now?** Using the HAVE counts on your shopping list, a recipe says **READY** when you have everything it costs, **PRINT PARTS FIRST** when you're short of an ingredient you can print (the card says which, in order), and **MATERIALS ✓** when only the recipe is missing. The **CAN PRINT** filter lists everything you can print now. Hover a card to see its cost and what you're still short of. The same badges are on the item picker and on the items and trades in your shopping list, and follow your counts as you type.
  - Each item is checked on its own, so two READY items can need the same materials. Printing is counted as one ingredient at a time.
  - **✓ PRINTED:** press it on a recipe you can print now when you've printed one. What it cost comes off your HAVE counts, including the materials of any part it printed first. The print is counted (**PRINTED ×3** on the card, kept in your save), and a message lists what came off, with **UNDO**. The same button is on the "Crafting for" items on your shopping list, where it also takes one off the ×count (the item leaves the list after the last one). Printing an ingredient that's on your shopping list (e.g. Biomaterials) adds 1 to its HAVE count. One per print hasn't been checked in game yet.
- **Notes & Materials:** a notepad (left) next to your shopping list (right). Pick the items you're crafting, or click base resources, ingredients and valuables (with what each sells for), in the section below, and the shopping list fills in the materials you need with have/need counts, sorted rarest first (Ultra at the top, base resources at the bottom). Long lists scroll inside the shopping list so the notepad stays beside it; on narrow screens the two stack. A message pops up in the top right corner whenever something is added to or removed from the list (click it to jump up to the list). Below that, **3D Printer Upgrades** shows every upgrade with its tier (I, II, III…) and the cash and materials the next tier needs, including raid items like intel documents and Gold Bars, kept separate from the shopping list. Press **+** when you build a tier.
  - **Track many at once:** **+ ALL PRINTER MATERIALS** (at the top of the materials picker, and on an empty shopping list) puts every material a 3D Printer recipe costs on the list in one click: the base resources, the ingredients and Seasonal Contraband. **+ FOR MY RECIPES** adds only what the recipes you've ticked on Blueprints & Recipes cost. Each button says how many it would add, leaving out rows already on the list, and your counts are kept. Type in what you have and the READY badges and PRINTED buttons work from there. The message that pops up has **UNDO**, which takes them off again except any you've typed a count into.
  - **Trading for:** event trades you put on the list from the EVENTS page show under "Crafting for", and their costs add up with everything else. Click one to open its event. When you tick the trade as done, it leaves the list and what it cost comes off your HAVE counts (with UNDO). Trades also leave the list when their event ends.
- **Boss Board:** every DMZ boss, with Hajin and X01 kept separate: the 10 Hajin Lieutenants, 3 Hajin Commanders (Colossus, Deathstalker, Tank), 3 X01 Lieutenants (Tae-Hyun, Chol-Min, Blix) and 2 X01 Commanders (The Captain, Wheelson). Each card shows where to find the boss and your counts. Click one to open its page: where to find them (grid squares and tips), every known drop (signature drops first, coloured by rarity), and two counters you update yourself with − / + or by typing a number: **dog tags exfiled** and **times killed**. Commanders don't drop dog tags, so they only have a kill counter. The stat tiles total your kills and dog tags.
- **Keys:** a searchable list of every DMZ key and keycard: 74 on Hajin, 15 in X01, plus a short list of unconfirmed ones. Type any part of a key's name, a place or building (e.g. "casino", "reactor", "Rice Mill") or a grid square (e.g. "F4") and the list filters as you type; other spellings are searched too. **ALL / HAJIN / X01** narrows it to one map. Click a key to see exactly where to go: the grid square, the building the door is in, step-by-step directions to the door (and the floor in X01), what it opens, how to get the key, and how many uses it has. Your search stays put when you go back. A Hajin key's page has **SHOW ON MAP**, and **PICK** puts several keys on the map together.
- **Map:** a zoomable map of Hajin, made from your own in-game screenshots, that works like the in-game map.
  - **Moving around:** scroll to zoom smoothly in and out around the mouse, drag to move, pinch on a phone. Double-click, **+ / −** or the keyboard (+, −, arrow keys, 0) work too; **⤢** goes back to the whole map.
  - **Names by zoom, as in game:** fully zoomed out shows only NORTH KOREA and RUSSIA; one step in names the 13 big places; zoom further and the map's own smaller place names come into view.
  - **Sharpness:** close up you see every building at full screenshot detail (up to 2× the in-game close-up). Only the part you're looking at loads, at the detail your zoom needs. The game's grid lines and A–J / 0–9 letters are on the edges.
  - **Key pins:** **SHOW ON MAP** on a key's page flies to its pin, with one pin per grid square. A pin sits on the key's **building** where its position is known (48 buildings for 65 Hajin keys: the casino, the hospital, the Citadel, every police and fire station, the bank branches and more); keys in the same building sit in a small ring round it. Without a known position it starts in the middle of the grid square. **MOVE PIN** lets you click or drag the pin onto the door once you've found it; the spot is saved, and **RESET PIN** puts it back. **ALL KEYS** shows a dot for every Hajin key; click one to pin it. **KEY PAGE** goes back to the key's details.
  - **Find a key:** **FIND KEY** opens a search box on the map. Type a key's name, building, area or grid square and pick a result (or press Enter for the first) to fly to it. Two filters, **area** and **rarity**, narrow the list and also the **ALL KEYS** dots, and they're saved.
  - **Several keys at once:** tick the box next to a key in **FIND KEY** and its pin and name stay on the map while you search for the next one. **PICKED** lists only your picks, **SHOW ALL** zooms so they're all on screen, and **CLEAR** takes them off (with an UNDO). Click a pin for its card. You can also **PICK** keys on the Keys page and press **SHOW ON MAP** there. Your picks are remembered until you clear them, and the area and rarity filters don't hide them. Hajin only, as X01 has no map yet.
  - **Key card:** a pinned key shows a card on the map with its rarity, grid, building (keys with several doors list each building; click one to fly there), directions, what it opens, how exact the pin is, and **KEY PAGE**. ✕ hides the card and leaves the pin.
  - **Go to grid:** type a square in the **GO TO** box (or just type it on the map), e.g. **F4**, and the map flies there and outlines it; *4F* and *f4* work too.
    - **What's in a square:** the list shows everything on record there, whether its layer is on or not: exfils, fortresses, Lieutenants, Commander areas, towers, caches, stations, code doors, keys and your own pins. Their pins show on the map while the list is open. **Click any square** to list it, and click it again (or press Esc) to close it.
    - Click a line to open that pin's or key's card; **← F4** goes back to the list. ⚠ marks things the sites disagree on.
  - **Layers:** **LAYERS** opens a panel with 18 layers in groups, like the Tac Map's own layer list:
    - **GET OUT:** **EXFILS** (23).
    - **THREATS:** **FORTRESSES** (7), **COMPOUNDS** (6, Alpha to Foxtrot), **LIEUTENANTS** (20 home areas, with a chip per Lieutenant to show just one; the map flies to them), **HUNT TOWERS** (7, the 2 that only some sites list are dashed).
    - **COMMANDERS:** **TANK** (5 road-loop areas), **COLOSSUS** (8 roaming areas, plus his 2 mission-only spots), **DEATHSTALKER** (one air zone over the east of the city, 4 pins). No site publishes a Commander's route, so these are shaded **areas** where sites find them, not routes; dashed ones come from one site. Click a pin to highlight its area, and **BOSS PAGE** opens the Commander.
    - **INTEL & SIDE OPS:** **UAV TOWERS** (15 possible spots; Deadtown always has one), **SAM SITES** (9: 8 from your own Tac Map screenshots, 1 from one site only), **BOUNTY STATIONS** (4, grid squares only).
    - **SUPPLIES:** **AMMO & ARMOR** caches (28), **CLINICS** (8), **POLICE STATIONS** (5), **FIRE STATIONS** (6).
    - **VEHICLES:** **GAS STATIONS** (18, where Car Batteries often spawn), **MARINE GAS** (6).
    - **DOORS:** **CODE DOORS** (10).

    Each layer has its own colour and icon, a count, and an ⓘ note (e.g. only 3 or 4 exfils are open each match). **ALL** / **NONE** switch everything at once. Click a pin for its card: the place, grid square, what it's for, notes, a ⚠ line where sites disagree, how exact its position is, and **BOSS PAGE** (Lieutenants) or **REFERENCE PAGE** (code doors). Positions are approximate (about a quarter of a grid square) until they're checked against the in-game Tac Map; pins with only a grid square sit in its middle.
  - **Bigger map:** the map fills the panel down to the bottom of the window, and the key bar (**ALL KEYS**, **EXPAND**, the pinned key) sits on the MAP title row. **EXPAND** hides the header and the DMZ sidebar so the map fills the whole window; **EXIT EXPAND** or **Esc** brings them back.
  - **Your own pins:** press **ADD PIN**, then click the map to drop a pin (Esc cancels). Its card lets you mark it **LOOT**, **STASH**, **DANGER** or **NOTE**, write a note (its first line becomes the pin's name), **MOVE** it (press, then click the new spot) or **DELETE** it (press twice). Your pins are round, coloured by type, and listed under **YOURS → MY PINS** in LAYERS: tick the row to show or hide them, and click one in the list to fly to it. They're saved in this browser and included in Export.
  - **Saved:** the map remembers where you were, whether it's expanded, which layers are on, the Lieutenant filter, the FIND KEY filters, your picked keys, and your own pins.
  - **Not yet:** X01 has no map.
- **Trait Planner:** plan the traits you want on an Operator, and keep the page open while you pick them in game.
  - **The three trees** (Warfighter, Scout, Survivalist) with their 9 rows, the top row first. Rows 3, 6 and 9 are the **Majors**: pick one of the two. The other rows are **Minors**: click one for the list of all 48, searchable by name or effect (e.g. "plates").
  - **Any Minor fits any Minor row**, because they roll at random in game. The ones sites usually see in that tree come first. Each Minor is in a build once; picking it again moves it.
  - **18 points:** a tree costs as many points as its highest pick, as the rows below have to be filled first. Those say **ANY MINOR** until you choose. What you can't afford is locked, and clicking it says how many points are missing.
  - **Prestige traits:** mark up to 3 that you have or hope for; they don't cost points.
  - **Builds:** keep up to 50, e.g. one per Operator, each with a name and notes. **+ NEW BUILD**, **DUPLICATE** and **DELETE** (with UNDO). They're part of Export.
  - The rules and the Operator Prestige costs are at the bottom of the page. ⚠ marks traits the sites aren't sure about.
- **Reference:** pictures and confirmed notes for things inside DMZ, for a quick look on your second screen mid-raid. Ten pages so far.
  - **Door codes (8):** the **X01 Room 202 door codes**, the **X01 Cargo Bay keypad room**, the **Hanex Bank branch vaults**, the **Hanex Bank tower vaults**, the **casino security room**, the **Citadel South Wing cells**, the **Air Base Armory** (Transfer Slips) and **NuriGO Mall Security** (Shopping Hacks).
  - **Tips (2):** **Dynamic Op keypads** (how the code shows in your objective, for Viral Reckoning, Broken Resupply and Dead Man's Cache) and **Campaign codes don't work in DMZ** (the Stranded codes; shown on every map, so searching a code like 0024 finds it).
  - **The list** groups pages by kind (Door codes, Rooms & loot, Tips), with the same search and **ALL / HAJIN / X01** filter as Keys. The search also covers codes, steps, places and your own notes.
  - **A page** shows any codes in large type, with what's known about each (e.g. "last digit random: 8568 and 8569 have worked"), then **HOW TO OPEN IT** (numbered steps; a tips page can name them differently, e.g. HOW IT WORKS), the **places** with their grid squares (e.g. the 3 spots the Cargo Bay code can be, or each Hanex Bank branch with its power panel, card and note spots, each with a ⚠ line where sites disagree), confirmed notes (where it is, how to get the code, what's inside), the pictures (click one to see it full size; Esc or a click closes it), and links to related keys.
  - **Linked both ways:** a key's page links back to any reference page about it (e.g. Deep Vault 106 / 301 / 406 → Room 202, Design Center Director's Office → Hanex Bank tower vaults, The Citadel South Wing → Citadel South Wing cells).
  - **YOUR NOTES:** a box on every page for what you find in game (which digit worked, what was inside). It saves as you type and is part of your backup.
  - Each page names its sources and the date it was checked. A ⚠ line flags anything sites disagree on.

### Events

Everything on in MW4 right now and what's coming, across Multiplayer, DMZ and Warzone. The tab shows how many events are live (e.g. **EVENTS 8 LIVE**).

- **Sections:** **LIVE NOW** (ending soonest first), **UPCOMING** (starting soonest first), **EVERY WEEK** (e.g. Joint Fire, every Friday) and **ENDED** (kept for 3 weeks, dimmed). The filters are in a **sidebar on the left**, like on the DMZ screen: **ALL EVENTS / LIVE / UPCOMING / ENDED**, then the **MODE** (all, Multiplayer, DMZ, Warzone). Each shows how many events it has, and LIVE says how many end within 48 hours. **«** folds the sidebar down to icons for more room (remembered). On smaller windows and phones it becomes two rows above the page. The header is one slim line with the season and your event camo count.
- **Countdowns in your local time:** each card says "LIVE · ENDS IN 2D 22H" or "STARTS IN 3D 4H" and ticks by itself. A bar shows how much of the event has gone by, and the card turns amber with under 48 hours left. When an event starts or ends it moves section on its own. Most events don't publish a time, only dates: those count from 10 AM PT (the usual reset), show a "~" in the countdown, and say so on the card.
- **Reward counters:** events with reward tiers (Threat Briefing cores and helmets, the Event Pass's free tiers, Joint Fire XP, Grinding for Royalty) have a − / + counter. Each reward lights up when you reach it, and "Next: 5 → 3-Plate Ballistic Gel Vest (2 to go)" says what's next.
- **Event camos:** tick each one as you earn it, with its Multiplayer, DMZ and Warzone challenge. A mastery camo (e.g. Woodfall) ticks itself once the rest are done. Your counts and ticks are saved, so a returning event (like Natural Concealment round 2) keeps them.
- **Trade lists:** events where you trade items in (like **Resupply Run: X01**) list every trade with its costs as coloured chips (by rarity, like the 3D Printer). Tick each trade when you've done it; the reward for doing them all (the Advanced SERE Kit) ticks itself. **+ SHOPPING LIST** on a trade adds what it costs to your shopping list, and **+ ALL TO SHOPPING LIST** does it for every trade you still have to do.
- Each card lists its rewards, notes, sources, and a ⚠ note where sites disagree or a fact comes from one site only.
- **Live updates (the `live-events/` folder):** events can also come from `live-events/events.js`, written in one standard format (see [live-events/README.md](live-events/README.md)) so a daily agent can keep them up to date. A live event replaces the built-in event with the same id (your ticks and counts carry over) or is added; its card says **LIVE UPDATE · checked (date)**, and anything from one source only shows as the ⚠ line by itself. Resupply Run: X01 is the first one. `node tools/check-live-events.js` checks the file: it must be data only, with times in a time zone, sources, unconfirmed facts listed, and no camo or trade id removed. Entries that don't fit are skipped, so a bad update can't break the app. On GitHub, a pull request that changes only `live-events/events.js` is merged automatically once the checker and every test pass (`.github/workflows/checks.yml`); every other pull request is only checked, and waits for you.

### Challenges

Set your own DMZ goals: money targets (accepts `250k`, `1.5m`, `$1,000,000`), counters (extracts, contracts, compounds…) or checklists. Quick-start templates fill in the form for common goals.

### Stats

Overall completion for the Camo Track, Prestige and Mastery, plus DMZ manual and recipe totals.

## Saving, backup and reset

- Progress is stored in `localStorage` under the key `mw4-tracker-v1`. It stays in the browser you use. Clearing site data or switching browsers or devices starts you fresh.
- **Export** downloads a `mw4-tracker-backup-YYYY-MM-DD.json` file with all your progress.
- **Import** opens **RESTORE PROGRESS**: **CHOOSE A FILE** for a backup you exported, or pick one of the **AUTOMATIC COPIES**. Either one replaces your current progress, so it asks you to confirm first.
- **Automatic copies:** the tracker keeps a copy while you play (at most one an hour: the newest 3, plus the last one of each day for 7 days) and one just before every import, reset and restore (the last 5 of each), so any of those can be undone. They're in the same browser, so clearing its data removes them too: Export now and then for a copy outside it. The menu shows when you last exported.
- **Reset** clears everything, after keeping a copy.
- **A damaged save** isn't thrown away: the tracker loads the newest copy it can read, tells you, and keeps the damaged one (**SAVE FILE** in the same list).
- **Two tabs or windows** share your progress: a tick in one shows in the other, and nothing from either is lost. Each stays on its own page. Import, Reset and RESTORE in one reload the other.
- If the browser's storage is full, the oldest automatic copies make room. If your progress still can't be saved, a message says so.

## Running the tests

The `tests/` folder has browser tests that drive the real app in headless Microsoft Edge, which is installed on Windows by default. They cover:
- DMZ weapon cards and the Season 1 camos;
- Camo Track lock status and automatic Divergence;
- the camo looks (earned Completionist and Mastery boxes);
- ticking many at once (SELECT on a gun, the QUICK TICK grid);
- Military unlock levels for every gun;
- Special camo unlock levels for every gun;
- the SET LEVEL menu (level + prestige, auto-ticking Military and Prestige camos);
- the Warzone and ALL views (Warzone text for every gun, every mode side by side, shared ticks);
- weapons in the in-game order, and moving progress when a gun is renamed;
- the navigation: the tabs in the header bar, the colour key only where needed, the DMZ sidebar (sections, status lines, folding to icons), panels reaching the bottom of the window, MAP > EXPAND, and smaller windows and phones;
- the pinned gun header (name + MP / DMZ / WARZONE, shared line, WEAPON LEVEL bar) and the pinned DMZ headers while scrolling;
- the Boss Board, the key finder and the Hajin map (zoom, place names, key pins, MOVE PIN, the LAYERS panel, pin cards and their links, keys by building, FIND KEY and its filters, several picked keys at once, the key card, your own pins, going to a grid square and listing what's in it);
- the Trait Planner (the trait data, picking, the 18 points, the Minor list, Prestige traits, several builds, broken saves);
- DMZ Reference (the list, search and filter, codes, steps and places, pictures full size, your notes, links with key pages);
- Notes & Materials (layout, shopping list, messages, sorting);
- 3D Printer upgrades and costs;
- event trades on the shopping list;
- "Can I print it now?" (the badges, printing parts first, the CAN PRINT filter);
- tracking many materials at once (all printer materials, for my recipes, UNDO);
- the PRINTED button (counts taken off, parts included, the print count, "Crafting for", ingredients, UNDO, phones);
- the EVENTS tab, and live events (the `live-events/` checker, and merging them over the built-in events);
- the Mastery tab;
- the NEXT tab (open challenges, levels to go, big unlocks, prestige, ticking and UNDO, the class filter);
- Export, Reset and Import, including old backups.
- Safe saves: the automatic copies, a damaged save, two tabs at once, and a full browser storage.

You need [Node.js](https://nodejs.org) to run them:

```bash
cd tests
npm install   # first time only: installs playwright-core
npm test      # runs every suite and prints a summary
```

You can also run one suite on its own, for example `node tests/test-mastery.js`. Screenshots and files the tests create go to `tests/output/`, which isn't committed. The app itself still has no dependencies.

### A live browser for Claude (Playwright MCP)

The tests check the app by script. Claude Code can also open the app in a live browser while you work together, to click around, look at a design or reproduce a bug you describe. This uses the [Playwright MCP server](https://github.com/microsoft/playwright-mcp), set up in `.mcp.json`:
- It runs Microsoft Edge in the background (headless, 1400 × 1000), so no window pops up over your game, and with a fresh profile each time (`--isolated`), so it never touches your real browser or its saved progress.
- It's pinned to version 0.0.87 and downloaded by `npx` the first time it starts. To update, change the version in `.mcp.json`.
- Screenshots it takes go to `tests/output/playwright-mcp/` (not committed).
- It blocks `file://` pages, so the app is opened through a small local server: `node tools/serve.js` serves this folder at `http://127.0.0.1:8123/`, only to this computer, read-only, and nothing outside the folder. Claude starts it when needed; stop it with Ctrl+C.
- Claude Code asks once whether to allow the project's MCP server: say yes. It loads when Claude Code starts, so restart it (or reload the VS Code window) after the first setup.
- To check the setup: `node tests/check-playwright-mcp.js` (12 checks; not part of `npm test`, because the first run needs the internet).

## Customizing the data

All game data is in [`mw4-data.js`](mw4-data.js), and the app logic in [`script.js`](script.js) reads it from `window.MW4_TRACKER_DATA`. Comments throughout the data file explain each section. Common edits:

| To change… | Edit |
| --- | --- |
| Weapons or classes (in-game order) | `gunTypes` and `weaponsByType` |
| Renaming a gun (moves saved progress) | `weaponRenames` |
| Military camo unlock levels | `militaryLevels` (use `0` if unknown). If the game only shows a countdown, use `fromRemaining(currentLevel, [...])` |
| Special camo unlock levels | `specialLevels` (use `0` if unknown) |
| Special camo names and challenges | `specialCamos` |
| Special camo Warzone challenges | `specialWarzone` |
| Gold / Platinum / Harmonic Break challenges | `classChallenges` (Warzone: `classWarzone`) |
| Mastery camos (challenges, targets, order) | `masteryModes`, and `masteryGate` for Divergence |
| Prestige camos | `modeCamos` |
| Keys (key finder) | `dmzSettings.keyAreas` and `dmzSettings.keys` |
| Map place names and settings | `dmzSettings.maps` (positions are map pixels, (0, 0) = top-left of A0) |
| Map layers (exfils, Lieutenants, caches, stations...) | `dmzSettings.maps.hajin.layers` (a `group` heading, `short` card line, `posNote`) and `.spots` (a spot with `x`, `y` has an approximate position; without them it sits in the middle of its `grid`) |
| Commander areas | `dmzSettings.maps.hajin.routes` (`kind: "area"` with a `circle` or `points`; `unsure` = dashed); a spot's `routeId` highlights its area |
| Buildings (keys by building) | `dmzSettings.maps.hajin.buildings` (`id`, `name`, `grid`, `otherGrids`, approximate `x`, `y` with a `posNote` saying where they come from); a key names its building with `building: "id"`, or `{ grid: "id" }` for keys with doors in several places |
| Reference pages (pictures, codes, notes) | `dmzSettings.referenceCategories` + `dmzSettings.references`; the pictures go in `reference/<map>/` |
| The map image | Re-cut the tiles: `node tools/build-map-tiles.js <map image> maps/hajin 1` (needs `npm install` in `tests/` once; the `1` is the quality: 1 keeps every pixel like the current tiles, leaving it out makes smaller, softer ones), then update `size` / `levels` in `dmzSettings.maps` if they changed |
| Boss Board bosses, locations and drops | `dmzSettings.bossGroups` and `dmzSettings.bosses` (don't rename a boss `id` once you've counted) |
| 3D Printer categories and recipes | `dmzSettings.recipeCategories`, `recipeCatalog` (optional `note` shows on the card) and `upgradeCatalog` (bump `catalogVersion` after changing rarity or obtained flags on existing items) |
| Materials and crafting costs | `dmzSettings.materialCatalog` and `craftingRecipes` (add a `materialRenames` entry when you rename a material) |
| 3D Printer upgrade costs per tier | `dmzSettings.upgradeCosts` (cash, items, what the tier gives, and an optional `verify` note) |
| Live and upcoming events kept up to date | `live-events/events.js` (format in `live-events/README.md`; check with `node tools/check-live-events.js`). Built-in events stay in `events` in `mw4-data.js`; a live event with the same id replaces one |
| Challenge quick-start buttons | `dmzSettings.challengeTemplates` |

Tier and rarity colors are defined in [`styles.css`](styles.css) under **TIER COLORS** and **RARITY COLORS**. Harmonic Break and Divergence also have a block at the end, **CAMO-LIKE TIER COLOURS**: Harmonic Break is metallic red with angled lines, and Divergence is a rainbow mirror (the `--prism` gradient on its borders, bars and swatches, because one colour can't be a rainbow).

> **Heads-up:** progress is saved by weapon name and camo id. Renaming a weapon resets that weapon's checkboxes, and changing a camo's `id` drops its saved state.

### Data accuracy

Challenge text comes from Infinity Ward's progression blog and community camo guides from launch week. Season 1 weapons (Cronen Osprey, CSG-35) come from community guides published after they released. Military unlock levels were checked across 4–6 community sites for every gun (Nov 2026), plus some in game: the M4's Military 1 matched the sites, but the sites had both Season 1 guns wrong. The M4's Military 5–8 are 44, 51, 59, 64 in game, which matches codcentral.net's screenshots, not the other sites (39, 44, 51, 59). All eight M4 and Hyeon Burst levels were checked in game, and the Hyeon Burst's Military 8 is 62. The Cronen Osprey's eight Military levels (12, 19, 25, 33, 40, 48, 55, 63) were all checked in game. So were the CSG-35's (11, 15, 19, 23, 27, 31, 35, 39). Special camo unlock levels (Nov 2026) are official for the Han 86 and Sang 9mm. For most other guns they come from a community sheet that matches the official guns, cross-checked with in-game screenshots on codcentral.net. The Cronen Osprey, CSG-35, Kastov 762, Axion and Mosin-Nagant were checked in game, because the sites disagreed or had nothing. So were the APOC-338 and Oris 8.6. The sheet was 1 too high on the Mosin-Nagant's first Special and on all three APOC-338 and Oris 8.6 Specials, so values from the sheet alone could be off by one: the Oden, Mojave .357 and some later Specials. A re-check on 12 Dec 2026 confirmed, from codcentral.net's in-game text, the launchers and FSS Carbon Edge 1095 (16, 31, 46, also their official max level) and the first Special of the WZ.55 Striga, ISO Nightshade, Krait P68 and MAR-9 (and the MAR-9's second). The Mojave .357 (16, 30, 44) isn't checked in game, but it fits: its max level is 44, and one guide's "15 / 29 / 43 more unlocks" countdowns give the same levels. Two look wrong and need an in-game check: the FiNN LMG's third Special (60, above its official max level of 59) and the .50 GS (official max level 37, so our levels up to 50 can't all be right; codcentral gives Military 8–33 and Specials 13, 25, 37). Weapon Prestige rules and the Prestige camo requirements come from the official progression blog (Oct 2026) and about eight guides. Scatter is Prestige Master level 150; codmunity's 160 is the only source that disagrees. The JAK 12 and ZLR Talonhawk (Season 1 Reloaded event weapons, 2 Dec 2026) come from codmunity, codcentral's in-game captures, gamerant, gamelevate, timesaver and warzoneloadout (checked 12 Dec 2026): 4–6 sites agree on their Military levels and most Special challenges. Checked in game by the owner (12 Dec 2026): the JAK 12's Special levels (12, 21, 30, which no site had), its Lowtac (MP 40 kills while sliding, DMZ 100 kills while jumping), and the Talonhawk's Peat (25 heavy melee finisher kills) and Special levels (16, 31, 46). The JAK 12's Warzone Lowtac is still "sliding" on three sites and "jumping" on one, and says so. 3D Printer upgrade costs come from community sites (Nov 2026), and a full audit on 12 Dec 2026 (every recipe, material and upgrade tier against 7+ sites) found no amount or rarity the majority disagrees with. Several later tiers are community-reported or have no confirmed cash cost, and those show a ⚠ note or "$ ?" in the app. MIA Recovery IV and Bank XII–XIII still have no confirmed cash cost. The Ingredients tab recipes come from the same audit (5–6 sites; dmzcodex alone gives Detonators as Electronics + Metals). The Special tab's Seasonal Contraband recipes come from codcentral (4 Dec) and dmzcodex (11 Dec), which both say to check the amounts on your printer. Boss Board data (Nov 2026) comes from codcentral.net's boss pages, dmzmap, allthings.how, dmzcodex, fanboydestroy, gamerant and others. There are no official drop rates: counts like "5 of 7 kills" are from one site's own kills. A few things are disputed and marked on the boss page, such as the Chemist's weapon and some key names. Key data (Nov 2026) comes from dmzmap, dmzcodex, dmztracker, hajindmzkeys, dmzinteractivemap, codcentral and others. Sites list anywhere from 19 to 96 keys; the tracker has the ones at least two sites agree on, plus an "Unconfirmed" group. No site publishes exact map positions, only grid squares, and where sites disagree on a grid it shows under "Other sites". That's why a key's map pin starts on its building, or in the middle of its grid square, until you move it. Building positions (12 Dec 2026) come from a researcher run over about 25 sites: no site names its key pins, so a pin sits on the building, not the door. Most come from the official Tac Map markers and labels (via codmunity and an early-access marker file on GitHub, which count as one source); the rest are one of codmunity's 63 unnamed locked-door pins that fits the published directions, or its community bank-vault pins, and each pin's card says which. The same run found the Police Station Armory's fifth station (Wolves Stadium, G7; 6 sources) and a better conversion of codmunity's positions, which moved the LAYERS pins too (by up to about a quarter of a grid square north or south). Reference pages name their own sources. The X01 Room 202 page (12 Dec 2026) starts from your screenshot of gamerant's code list and is cross-checked with dmzmap, codcentral, dmztracker and cris.ventures, which agree on where the room is, how to get the code and what's inside. They disagree on whether the code changes between matches. The Cargo Bay keypad and Hanex Bank pages (12 Dec 2026) come from a researcher run over about 20 sites. The Cargo Bay steps are on only 2 sites (gamerant, xboxplay), which agree; its door's grid square is disputed (E2, F2 or E1). Sites list 3 to 5 Hanex Bank branches, and none lists every spot where a branch's code note can spawn, so the page gives the spots seen so far. The tower vaults are the best covered (8+ sites). The same run updated the Netshin Security Office and Design Center Director's Office keys (now in The Grid, no longer Unconfirmed) and the Hanex Guard Station door. The casino security room, Citadel South Wing cells, Air Base Armory, NuriGO Mall Security, Dynamic Op and campaign-codes pages (12 Dec 2026) come from a second researcher run over about 40 sites. Every keypad code on them is new each match, so the pages say where to find the code, not a code. The casino page rests on only 2 written sites, NuriGO Mall Security has no published grid square, and the Air Base Armory's grid (B5 or B6) is disputed. The map layers (12 Dec 2026) come from a researcher run over about 25 sites. Compounds, caches, clinics and police, fire, gas and marine gas stations are the official Tac Map markers (the StevenChristie/DMZ data that codmunity shows, 21 Oct 2026), converted to our map; dmzcodex (12 Dec) gives the same grid squares for all of them but one marine station. Where metaradar puts one in the next square (it's usually a few px from a grid line) the card says so. SAM sites: 8 are placed on the icons in your own Tac Map screenshots (20 Dec 2026; dmzmap also counts 8), and a 9th, The Grid (west), comes from one site only and doesn't show in them. Bounty stations only have grid squares. The Commander areas (13 Dec 2026) come from about 30 pages: no site publishes a route (dmzmap draws 4 tank routes on its map but gives no coordinates), so each area is placed by hand on the places sites name. No site publishes exact positions except codmunity, whose pins are converted with an inferred formula (about a quarter of a square off): the pins need checking against Tac Map screenshots with the icons on. Lieutenant pins are home areas, not spawn points (no site has a spawn list), and exfils and UAV towers are pools: only some are active each match. The Hajin map (30 Nov 2026) was stitched from the owner's in-game map screenshots (115 views, close-ups at the game's nearest zoom), with match icons cleaned off by an AI image tool. About 0.03% of the image (small patches under icons near the reactor approach, Nurigo Mall and the dam shore) was filled in rather than captured, and some spots where icons were removed look smudged. Place names and their positions come from the same screenshots. The Season 1 X01 recipes (Nov 2026) come from dmzcodex, gamerant, mmoexp, codcentral and dmztracker.com (4–6 sites agree on each X01 printer recipe and supply box). A re-check on 1 Dec 2026 found no other X01 printer recipes (every site lists the same 9) and no other Season 1 FOB recipes. In game (1 Dec): the FOB Staff Emergency Exfil Keycard exists and is unlocked through DMZ Orders (page 4 per three sites), and the game says the Survivor Box and Utility Box recipes are found in game. The FOB Survivor Box cost now has two sites (codcentral, missionkey.io). The Self-Revive Kit's extra Stabilized Reagents is confirmed by 6 of 7 sites (12 Dec 2026). The weapon order follows the in-game DMZ Gunsmith list (in-game screenshots of the Assault Rifle and Launcher lists, plus six guides that follow the game's order, Nov 2026). Season 1 guns sit at the end of their class. Whether the Sniper Rifle is "Signal 50" or "Signal .50" in game is still unconfirmed, because sources are split. Warzone challenges (MW4 weapons joined Warzone in Season 1, 6 Nov 2026) come from codmunity.gg, bosslobbies.com, gamerant and metaradar (Nov 2026); 3–5 sites agree on almost every one. A re-check on 12 Dec 2026 confirmed the FiNN LMG's Green Tiger ("2 kills without reloading 5 times": codmunity, bosslobbies and metaradar against gamerant) and the Pistol Harmonic Break (20 hipfire kills: six sources against gamerant). The ISO Nightshade's Brown is a longshot challenge in Warzone on every site, unlike MP and DMZ. The same re-check found that the Signal 50's DMZ Platinum and Harmonic Break are 200 kills (codcentral, codmunity, metaradar, upblazed; bosslobbies says 150), not the class's 150 that the KG-7 Vulcan and Astaroth .57 keep. Still split three sites against three, so worth checking in game: the Signal 50's Sunburn in DMZ (100 longshot or 100 one-shot kills; the tracker has longshot) and the Mosin-Nagant's Fractal Snow in DMZ ("2 kills without reloading 30 times" or "without dying"; the tracker has reloading). The Kastov 762's Military levels also differ on codcentral (10, 17, 26, 33, 40, 49, 57, 64) from ours (10, 19, 27, 37, 45, 54, 61, 67). Unlock rules for the Completionist camos follow the in-game wording (Nov 2026):
- **Platinum** needs a fixed number of Golds per class, set at launch (AR 8, SMG 5, Shotgun 2, LMG 3, Marksman 3, Sniper 3, Pistol 4, Launcher 4, Melee 1). Season 1 guns can count toward it but didn't raise it.
- **Harmonic Break** needs 33 Platinum camos on any weapons.
- **Divergence** is one account-wide camo in game, earned after 33 Harmonic Breaks. The tracker shows it on a gun once that gun has Harmonic Break and at least 33 guns do (the owner's rule, 13 Dec 2026).

The camo looks (13 Dec 2026) are look-alikes drawn in CSS from the official camo descriptions (the Activision blog's image text, via unplayed and timesaver), not the real artwork, and the colours are estimates. Gold has no published description, so its polished-gold look is a guess. The 9 Mastery camos now use real in-game swatches instead (16 Dec 2026): [`camo-swatches/`](camo-swatches/) holds each camo's tile, cropped from a screenshot of the in-game MASTERY menu (124 × 124 px, the lock icon covered with a mirrored patch of the camo beside it), made by [`tools/crop-mastery-swatches.ps1`](tools/crop-mastery-swatches.ps1). The CSS look-alikes stay in `styles.css` as the fallback. The Camo Track looks (Gold, Platinum, Harmonic Break, Divergence) are still drawn in CSS.

Events (checked 12 Dec 2026) come from codcentral, timesaver, unplayed, lfcarry, theclick, gamerant, gamer.org, games.gg, dmzmap, metaradar and the official patch notes (via patchbot.io; callofduty.com wouldn't load). Most events only publish dates, not times. The Resupply Run: X01 trades (checked 18 Dec) come from codcentral, gamerfuzion and the Call of Duty Wiki, plus a screenshot of the in-game trade menu; only the Deep Vault 406 keycard's second cost is still disputed. Its dates and rewards are confirmed by the official blog. Most Resolution: Kill details come from codcentral only. Disputed details (the Natural Concealment DMZ sniper challenge, the Event Pass end date, the Resolution: Kill points and end date, the Christmas Truce dog tag rule) are marked on their cards. Whether Season 1 guns count toward the 33s isn't officially confirmed (guides say they can stand in). The tracker counts every weapon it lists. Check entries against the game and update `mw4-data.js` as needed.

## Project structure

```
index.html    Page shell: header bar with the tabs, DMZ sidebar, weapon list, detail panel
styles.css    All styling, including tier and rarity colors
mw4-data.js   Weapons, camos, challenges and DMZ data (edit this one)
script.js     App logic: state, rendering, tabs, DMZ tools, import/export
CLAUDE.md     Working notes for Claude Code (change routine, research agents)
.claude/agents/
  mw4-researcher.md     Looks up and cross-checks MW4 game data online
  mw4-update-scout.md   Checks for new MW4 updates against mw4-data.js
  mw4-feature-scout.md  Suggests features other trackers/players find useful
  mw4-dmz-auditor.md    Checks every 3D Printer recipe and printer upgrade tier
reference/    Pictures for DMZ > REFERENCE, one folder per map (e.g. reference/x01/)
maps/hajin/   The Hajin map as zoom-level tiles (<level>/<column>_<row>.webp, level 0 = full size)
tools/        build-map-tiles.js: cuts a map image into those tiles; serve.js: serves the app at http://127.0.0.1:8123/
tests/        Browser tests (npm test), one file per area, plus run-all.js; check-playwright-mcp.js
.mcp.json     The Playwright MCP server: a live browser for Claude Code
```

Your raw map screenshots go in `map-screenshots/`, which isn't committed (only the tiles are). Your own `cod-pics/` (in-game pictures) and `in-game-checks/` folders aren't committed either: pictures the app uses are copied into `reference/`.

## Changelog

Newest first. Your saved progress carries over through every change listed here.

### 2026-12-21

- **Track all printer materials in one click:** **+ ALL PRINTER MATERIALS** and **+ FOR MY RECIPES** on Notes & Materials (top of the materials picker; the first also on an empty shopping list). Each says how many it adds, skips rows already on the list, keeps your counts, and has UNDO.
- **Tests:** new `tests/test-track-all.js`.
- **✓ PRINTED button** on 3D Printer recipes you can print now, on the Blueprints & Recipes cards and on the "Crafting for" items in your shopping list. It takes what the print cost off your HAVE counts, parts printed first included, and counts the print (**PRINTED ×N** on the card). On the shopping list it also takes one off the item's ×count. A message lists what came off, with **UNDO**. Printing an ingredient that's on your list adds 1 to it.
- **Save:** a new `prints` field (how many of each item you've printed). Older saves load with none.
- **Tests:** new `tests/test-printed.js`.

### 2026-12-20

- **Resolution: Kill:** a second site (unplayed.gg, from a gameplay video) lists the same five placement rewards, so the card no longer says they come from one site only. It still says no start or end time has been announced.
- **Tests:** `tests/test-live-events.js` checks that the rewards have two sources while the event is listed.
- **4 more SAM sites and a 15th UAV tower spot, from your own Tac Map screenshots.**
  - **New SAM sites:** Chang-san Air Base (west and south-east), Deadtown and Compound Echo.
  - **North of NuriGO Mall:** the SAM site that was north-west of the mall (G5) moved about a third of a square east, onto the icon in your screenshot (H5).
  - **The Grid (west):** this SAM site comes from one site only and doesn't show in your screenshots, so its card now says it may not exist.
  - **New UAV tower spot:** south of The Grid (G7), beside an Ammo & Armor cache. The sites list 14 spots and none of them is here.
- **Tests:** `tests/test-map-layers.js` counts 9 SAM sites and 15 UAV spots, and checks the 6 new or moved pins against your screenshots.
- **Map pins sit where the game shows them.** Pins converted from a community map were 40 to 85 px off (up to a fifth of a grid square). They're now lined up with the icons in your own Tac Map screenshots.
  - **Read straight off your screenshots:** gas stations, marine gas, ammo & armor caches, clinics, compounds, fortresses, and most UAV and hunt towers.
  - **Corrected to match (usually within 15 px):** the other exfils, UAV towers and SAM sites, and the key buildings. Key pins now sit on their building, but still not on the exact door.
  - **3 exfils moved to where your screenshots show one:** Construction Zone (near Hanex Bank), Chang-san Air Base (east) and Hajin River Heights.
  - **10 pins changed grid square**, because your screenshots settle it or the old one was wrong: the Air Base and NuriGO UAV towers (B5, H5), the South Deadtown hunt tower (B7), Compound Alpha (E7), two gas stations (C6, G7) and three caches (B6, D8, I4). The Wolves Stadium (south) exfil is in G7, as dmzmap says.
  - A fortress now stays on its building when its Lieutenant or Colossus is at the same place; those sit close beside it.
  - The Tank, Colossus and Deathstalker areas were placed by hand, so only the ones drawn round a converted spot moved.
  - Pins you moved or added yourself stay where you put them.
- **Tests:** `tests/test-map-layers.js` checks 19 pins against your screenshots, and that fortress and key building pins match.
- **Police and fire station pins are on their buildings now.** They sat beside them (40 to 85 px off, e.g. in a river at Imjin). All 11 now use the station icons in your own Tac Map screenshots.
  - That covers the POLICE STATIONS and FIRE STATIONS layers, and the Police Station Armory and Fire Station Storage keys (8 pins). They mark the building, not the exact door.
  - Key pins you moved yourself stay where you put them.
- **Tests:** `tests/test-map-layers.js` checks the 11 positions.
- **Cleaner Hajin map (v4):** the smudges left where icons used to be are redrawn, e.g. the prison's centre, the casino roof, the Peak Array, the Rice Mill and Deadtown.
  - The redrawn roofs and yards are Perplexity's estimates, made to be readable. Don't use them to find an exact door: check in game.
  - One road in Deadtown (B7) was drawn out of line in v4. It now runs where your screenshots show it.
  - Same size and position as v3, so every pin stays where it was. Still 28 MB.
- **Sharper Hajin map (v3):** the MAP tab has a cleaned-up map image, made with Perplexity from your own screenshots.
  - **Place names:** Hanrim Village, 14th Political Prison, NuriGO Mall, Cheonwang Peak Array and Wolves Stadium are whole again (icon removal had cut into them).
  - **Fewer blurry patches:** the casino roof and many other spots that icons used to cover are clearer, and leftover bits of icons are gone. Some roofs are still a best guess, e.g. at the Peak Array.
  - Same size and position as the old map, so every pin stays where it was, including ones you moved.
  - The tiles are lossless now: 28 MB instead of 4.7 MB. Only the ones in view load.
- **Tests:** `tests/test-map.js` also opens every map tile and checks its size.

### 2026-12-19

- **Can I print it now?** 3D Printer recipes say **READY** when the HAVE counts on your shopping list cover their cost, on the Blueprints & Recipes cards, in the item picker and on the items and event trades in your shopping list. They change as you type your counts.
  - **PRINT PARTS FIRST:** you're short of an ingredient, but you can print it (and have its recipe). The card lists what to print, in order. **MATERIALS ✓:** you have the materials, but not the recipe yet.
  - **CAN PRINT** filter on Blueprints & Recipes: only what you can print now, with a count.
  - Hover a card to see what it costs and what you're still short of.
- **Tests:** new `tests/test-print-ready.js` (29 checks); 33 suites.
- **Event trades on your shopping list:** each trade on the EVENTS page (e.g. Resupply Run: X01, until 5 Jan) has a **+ SHOPPING LIST** button, and **+ ALL TO SHOPPING LIST** adds every trade you still have to do. The costs join your shopping list in DMZ > NOTES & MATERIALS, added up with what you're crafting.
  - **Ticking a trade** that's on the list takes it off, and takes what it cost off your HAVE counts. **UNDO** (or unticking it) puts them back; after a reload, unticking no longer does.
  - A corrected cost in an event update reaches your list by itself, and trades leave the list when their event ends.
  - Saved as `materials.trades` in your progress; older saves just start without any.
- **Shopping list on phones:** the rows were wider than the screen, which cut off "6 LEFT" and the × button.
- **Tests:** new `tests/test-trade-list.js` (37 checks); 32 suites.
- **DMZ > TRAIT PLANNER:** build the Operator you want from all 66 traits (18 Majors, 48 Minors) and the 12 Prestige traits, within 18 points, and save as many builds as you need. Majors are fixed to their tree and row; any Minor can go in any Minor row, as in game.
  - The traits and rules come from community sites (19 Dec 2026), in our own words. Operator Tracker, Resource Hoarder's amount and Supplied Drops are marked as unconfirmed.
  - Builds are saved as `traitBuilds` in your progress, and older saves just start without any.
- **Tests:** new `tests/test-traits.js` (42 checks); 31 suites.
- **Several keys on the map at once.** Tick the keys you want in **FIND KEY** (or press **PICK** on the Keys page) and they all show on the map together, each with its name. Until now it was one key at a time, or every key with ALL KEYS.
  - **PICKED** lists only your picks, **SHOW ALL** zooms to fit them, **CLEAR** takes them off (with UNDO). They're remembered until you clear them.
  - Names move aside so they don't cover each other, e.g. for keys in the same building.
- **Joint Fire was a day late:** its countdown ran from Saturday instead of Friday. The test now checks that it's a Friday.
- **Events ending soon:** with the EVENTS page left open, a card now turns amber when it gets to its last 48 hours. It used to wait until you opened the page again.
- **Rice Mill Bunker key:** Rare, with the way to its door and what's inside (from one site, marked as unconfirmed).
- **Events:** a second site backs up the points and 4-hour boards of Resolution: Kill, and the Free Trial has a note for Steam players who can't get into DMZ.
- **Tests:** new `tests/test-picked-keys.js` (35 checks); 30 suites.
- **Safe saves: your progress can't get lost any more.** Two problems fixed: a damaged save was replaced by an empty one, and with the tracker open in two tabs, the last one to save wiped the other's ticks.
  - **Automatic copies** while you play and before every import, reset and restore. **Import** now lists them, with the time and what's in them, next to choosing a backup file.
  - **A damaged save** is kept, and the newest good copy loads instead, with a message.
  - **Two tabs** share your progress live, without interrupting what you're typing.
  - A message when the browser can't save (storage full).
- **Tests:** new `tests/test-safe-saves.js` (48 checks); 29 suites.
- **Click a grid square to see it on the map.** Every Hajin square on the Boss Board, Keys and Reference pages (such as **F4**), in the chips and in the text, opens the map at that square with everything in it.
  - **The way back:** the square's list has a button to the page you came from ("← The Warden"), and puts you back where you had scrolled.
  - The rest of a card still opens its own page. X01 squares stay plain, as there's no X01 map yet.
- **Tests:** new `tests/test-grid-links.js` (28 checks); 28 suites.
- **Platinum needs the weapon's own Gold, and Harmonic Break its own Platinum**, on top of the class Golds and the 33 Platinums. The lock line says which one is missing: "LOCKED · needs this weapon's Gold · 8/8 Assault Rifle Golds ✓". Melee only needs the weapon's own Gold. The NEXT tab's big unlocks say it too.
- **Mastery camos are locked until the one before is done:** the first in each mode waits for Divergence (33 Harmonic Breaks), the others for the camo before them. The Done box shows a padlock and the counter is locked with it. Camos and progress you already have stay.
- **Prestige camos look like the camos in game:** an earned Pyroclast, Terminus, Scatter or Cascade box shows its own pattern. They're black metal scales that get greener each time: thin green lines, then glowing shards, flying sparks and streams of neon green. Terminus moves and the last two move faster, as in game. The Prestige colours (weapon list, colour key, badges) went from orange to silver and green to match.
  - They're our own drawings, made from pictures of the camos (`tools/make-pyroclast-looks.js` draws `camo-swatches/pyroclast*.svg`), not the game's artwork. A screenshot of the in-game tiles could replace them, like on the MASTERY tab.
- **SET LEVEL goes up to 1000 in Prestige Master** (it stopped at 250, the last camo's level). Typing a level above 150 under NO or PRESTIGE 1 now points you to PRESTIGE MASTER.
- **Tests: the map checks no longer fail now and then.** The main cause: the app saves the map's position a moment after it stops, and that could land on top of the save a test had just put in, so the page opened somewhere else. Also, a slow frame could make a moving map look still, and web fonts arriving late shift the map by 3 pixels. The five map suites now share one helper (`tests/map-settle.js`) that takes care of all three. Nothing in the app changed.
- **Camos with missing prerequisites can't be ticked:** their boxes show a padlock and say what's missing.
  - **Gold** needs the weapon's 8 Military and 3 Special camos, **Platinum** the class's launch number of Golds (AR 8, SMG 5, ...), **Harmonic Break** 33 Platinums on any weapons. The same counts as before; until now they were only shown.
  - **Military, Special and Prestige** camos are locked by weapon level once you've set that weapon's level. The .50 GS and the FINN LMG's third Special aren't, because their recorded levels are above the weapon's max level and need a check in game.
  - **SELECT and QUICK TICK** count your picks as you go: picking a gun's 11 camos opens its Gold, and unpicking one drops the Gold again. PICK ALL and dragging skip what's locked.
  - Gold's line counts them apart: "LOCKED · 8/8 Military + 2/3 Special done" instead of "10/11 Military + Special done".
  - Ticks you already had stay, even without their prerequisites, and can be unticked.
- **Valuables in the shopping list picker (DMZ > Notes & Materials):** 28 more items in two groups, **VALUABLES** (Gold Bar, Gold Skull, the intel documents, the Hajin finds) and **VALUABLES: X01**, with their rarity and what one sells for. Everything the 3D Printer upgrades ask for can now go on the list, apart from the DRC lockers.
  - The rarities and prices come from community sites (19 Dec 2026), at least two per item. One site says the Weapons Grade Isotope sells for $24,000 instead of $12,000: its chip says so.
- **Tests:** `test-camo-locks.js` (locked boxes, every class, weapon levels, older saves), `test-bulk-tick.js` (locks in SELECT, QUICK TICK and dragging) and `test-notes.js` (valuables).

### 2026-12-18

- **New NEXT tab, "What's next":** your closest unlocks across every weapon, in four lists down the left.
  - **DO NOW:** challenges that are open right now, closest to the next Gold, Platinum or Harmonic Break first. Tick them there, with UNDO.
  - **LEVEL UP:** the fewest levels to the next Military camo or Special, with SET LEVEL on every line. Weapons without a level show a guess (≤) from your ticks.
  - **BIG UNLOCKS:** class Golds, 33 Platinum, 33 Harmonic Breaks and the next Mastery camos, with the weapons closest to helping.
  - **PRESTIGE:** the next Pyroclast camo on weapons that have passed every level.
  - A class menu narrows all four, and a weapon's name opens its page.
- **Header:** the tabs are a little tighter on laptop screens, so all eight still fit one row.
- **Tests:** new `tests/test-whats-next.js` (56 checks); the nav and Mastery tests expect the new tab; 27 suites.
- **Map: go to grid.** Type a square such as **F4** in the new **GO TO** box, or just type it on the map, and the map flies there and outlines it. A square that isn't on the map turns the box red and shows the range (A0–J9).
- **Map: what's in a square.** Going to a square, or clicking one, lists everything on record in it: layer pins (even with their layer off), Commander areas that reach into it, keys and your own pins. Click a line for its card, and **← F4** to go back. The list sits beside the square (above or below it on a phone). Your layer choices don't change.
- **Phones:** the hint line above the map is gone, so the map starts higher.
- **Fixed:** pressing EXPAND right after the map moved put you back where you were before the move.
- **Tests:** new `tests/test-map-grid.js` (56 checks), which also compares the list for all 100 squares with the data; 26 suites.
- **EVENTS: much more room for the events.** The header took up almost half the screen; now it's one slim line (70 px instead of 243) with the season and your event camo count.
  - The filters moved to a **sidebar on the left**, like on the DMZ screen: ALL EVENTS, LIVE, UPCOMING, ENDED, and the mode. The number tiles became the small counts under each name, which follow the other filter (with WARZONE on, LIVE counts Warzone events).
  - **«** folds the sidebar down to icons (remembered, separately from the DMZ one).
  - Phones: the filters are two rows above the page, and the first event shows without scrolling.
- **Tests:** `test-events.js` checks the sidebar, its counts, folding, the slim header, and the layout on small windows and phones (80 checks).
- **QUICK TICK: drag to pick:** press on a box and drag to pick a block of guns and camos at once. Dragging back shrinks it, starting on a picked box unpicks, Esc drops the drag, and the grid scrolls when you hold at an edge. On a phone, hold a box and then drag; a plain swipe still scrolls. Military in order applies, ticked camos are skipped, and it works in UNTICK too.
- **PICK ALL SHOWN:** picks every open box the class filter shows (then it reads UNPICK ALL SHOWN).
- **UNDO (or Ctrl+Z):** steps back through every pick since you opened QUICK TICK: single boxes, sets, drags, PICK ALL SHOWN, CLEAR, and switching between TICK and UNTICK. As before, nothing is saved until you press TICK or UNTICK.
- **Tests:** `test-bulk-tick.js` has 33 new checks (132), using real mouse drags and touch events.
- **Resupply Run: X01 trades updated:** the backpack trade now gives the **Large Secure Backpack** (Ultra), which replaced the Large Weapon Backpack around 16 Dec at the same cost (your tick is kept). The Deep Vault 406 keycard's second cost is now **6 Electronic Sensors** instead of Nano-Structured Alloy. The other costs, "each trade gives 2" and the vendor are now confirmed by several sources and a screenshot of the trade menu.
  - ⚠ **Disputed:** codcentral still lists Nano-Structured Alloy for the keycard. The menu shows icons without names, so check in game.
- **Resolution: Kill (leaderboard, from 17 Dec)** now lists its five placement rewards, points per kill and 1 Jan end date. ⚠ Nearly all of it comes from one site (codcentral), and the card says so.
- **Slay Drop:** the 3 crates count across matches, and crates are marked on the Tac Map when "Gifts From Santa" appears.
- **SHRANSIT (Multiplayer, back since 16 Dec):** the card no longer presents the November maps as confirmed for this return.
- **Season 2 note:** estimates now range from 6 Jan to early February. There's still no official date.
- **Tests that can't block a correct daily update:** `test-events.js` runs on a fixed sample of events (`tests/samples/live-events.json`), and `test-live-events.js` checks every event in the real file against the file itself (51 checks). Before, correcting an X01 cost or removing an ended event would have failed the checks.
- **Fix: daily live event updates can merge again.** `test-live-events.js` checked `live-events/events.js` as if the date were always 2026-12-16, so any update checked after 17 Dec failed as "in the future" and wasn't merged (PR #5, 18 Dec). It now uses the real date, as the checker itself does on GitHub.
- **Tests:** `test-live-events.js` also checks that an event checked today passes and one dated 3 days ahead is refused (48 checks).

### 2026-12-16

- **Sharper Mastery cards:** the stretched copy of the camo behind each earned Mastery card is no longer blurred, so the pattern shows more clearly. The real tile on the right is unchanged.
- **Tests:** `test-camo-looks.js` checks the copy behind the card has no blur (43 checks).
- **Mastery camos look like the game:** each earned Mastery card now shows the camo's real in-game swatch, cropped from a screenshot of the game's MASTERY menu, instead of a look-alike drawn from descriptions. The tile sits sharp on the right of the card and a soft copy fills the rest; the animated camos keep their slow sheen, without the colour shift. The drawn looks stay as the fallback.
- **Tests:** `test-camo-looks.js` checks every card shows its own swatch, sharp tile on the right, all 9 pictures load, and nothing shows before a camo is earned, on desktop and phone (42 checks).
- **SELECT works in reverse too (UNTICK):** the same TICK / UNTICK switch on the SELECT bar of a gun page. In UNTICK mode you tap ticked camos (or use PICK ALL on the bar or a section heading), then **UNTICK n** takes them off together. CLEAR drops the picks with one, some or everything picked.
- **Tests:** `test-bulk-tick.js` checks SELECT's UNTICK (99 checks).
- **QUICK TICK works in reverse (UNTICK):** a TICK / UNTICK switch beside the title. In UNTICK mode you pick ticked camos the exact same ways (single boxes, group bands, columns, classes, a gun's row, Military in order reversed), then **UNTICK n** takes them all off at once. Unticking a Harmonic Break takes Divergence off by itself.
- **CLEAR** drops every pick in both modes, with one, some or everything picked.
- **Tests:** `test-bulk-tick.js` checks UNTICK and CLEAR (84 checks).

- **Fix: daily live event updates can merge again.** `test-live-events.js` expected the dates in `live-events/events.js` to stay at 2026-12-15, so the first real daily update (PR #3, 16 Dec: Slay Drop crates) failed the checks and wasn't merged. The test now reads the expected dates, sources and ⚠ line from the file itself.

### 2026-12-15

- **Automatic checks on GitHub, and auto-merge for live event updates (step 2):** a new GitHub workflow (`.github/workflows/checks.yml`) runs on every pull request to `main`, on a Windows machine with Edge: the live-events checker (against the version on `main`, so no ids can vanish), a syntax check and all the browser tests.
  - A pull request that changes **only** `live-events/events.js`, from a branch in this repository, is then **merged by itself**, and only the exact commit that was checked. Anything else is only checked and waits for you.
  - CLAUDE.md has the owner-approved exception for this one file; everything else still waits for your go-ahead.
- **Tests:** `test-live-events.js` also checks the workflow keeps those limits (47 checks).

- **Live events folder (step 1 of automatic event updates):** a new `live-events/` folder holds events in one standard format ([live-events/README.md](live-events/README.md)), ready for a daily live event data agent.
  - The app reads `live-events/events.js` on start: each event replaces the built-in event with the same id (saved ticks carry over) or is added. Its card says **LIVE UPDATE · checked (date)**, the footnote says when the folder was last checked, and its `unconfirmed` list (or a single source) becomes the ⚠ line. Broken entries are skipped.
  - **Resupply Run: X01 moved there** from `mw4-data.js` (same id, so ticks are kept).
  - **Checker:** `node tools/check-live-events.js [file] [--base <version on main>]` refuses anything that isn't plain data, times without a time zone, single-source facts not marked unconfirmed, HTML, unknown keys, and removed camo, trade or event ids.
- **Tests:** new `tests/test-live-events.js` (42 checks): the checker accepts the real file and refuses 20+ kinds of bad update; the app loads the file, replaces and adds events, keeps your ticks and skips broken entries without errors.

- **The earned Divergence box is the rainbow all over:** it used to be silver with a faint tint inside the rainbow border. Now the whole box is the same flowing rainbow as the border (slowly moving, still if your system is set to reduce motion), with silver mirror diamonds on top and a lighter dark fade so the colours show right across. The EARNED badge and the small note get a dark backing, and the description and AUTOMATIC line are brighter, so the text stays readable over the bright colours.
- **Tests:** `test-camo-looks.js` checks that the box uses the same rainbow colours as its border, the lighter fade and the EARNED badge's backing (36 checks).
- **Resupply Run: X01 (DMZ, 15 Dec – 5 Jan) is filled in:** the six trades (Gilded Guardian of Allegiance, Survivor Box, Deep Vault 406 Keycard, Large Weapon Backpack, Door Breacher Charge, 3.5-Plate Armor Vest), each with its 3 costs, plus the Advanced SERE Kit for doing all six. A note says where the X01 valuables are found and what they're worth. It's live now (it was listed as upcoming).
  - ⚠ **Unconfirmed:** the trade costs, the vendor (Grigori), "each trade gives 2" and the 2 keycards come from one site only (codcentral). The dates, the rewards and the SERE Kit are confirmed by the official blog and 8+ sites. Check the costs on the in-game Events screen.
- **Trade lists on event cards:** tick each trade, see its costs as rarity-coloured chips, with a done count; an "all done" reward ticks itself. Saved per event (older saves load fine).
- **Tests:** the EVENTS suite checks the trade list (rows, chips, colours, ticking, the automatic SERE Kit, saving and cleaning bad saves). The DMZ Reference picture check now waits for the picture to load, so it no longer fails now and then on a slow load.

- **QUICK TICK: pick many at once:** fewer single taps.
  - **☐ boxes** on every camo column, class heading and gun name show what's picked (empty, – some, ✓ all, faint ✓ = nothing left to tick); tap one to pick the whole set, again to unpick.
  - **Group bands** across the top: MILITARY, SPECIAL and COMPLETIONIST pick that whole group for every gun shown (with the class filter: just that class).
  - **Class headings** (ASSAULT RIFLES...) pick every camo on every gun in the class.
  - **Military in order** (on by default, remembered): picking M5 also picks M1–M4, unpicking M3 unpicks M4–M8. Camos already ticked are skipped.
  - Both header rows stay pinned while you scroll the grid.
- **SELECT on a gun page:** each section heading gets **PICK ALL** (it turns into UNPICK ALL, and shows – when some are picked).
- **Tests:** `test-bulk-tick.js` has 24 new checks (56).
- **Harmonic Break and Divergence colours look like the camos:** everywhere they show (weapon list borders, class headers, the pill next to the gun's name, the colour key, progress bars, the selected-gun ring and side bar, the earned Divergence box and the MASTERY tab's Divergence box).
  - **Harmonic Break:** metallic red instead of teal, with a dark red metal background and faint angled lines, like the camo's shattered red metal.
  - **Divergence:** a prismatic rainbow mirror instead of purple: a rainbow border that slowly flows (still if your system is set to reduce motion), a mirror-silver sheen inside, a pink-and-cyan glow and rainbow progress bars. Before it's earned, its name on the Camo Track is in rainbow letters.
- **Tests:** `test-camo-looks.js` checks the new colours in every place (33 checks); `test-camo-locks.js` checks the earned Divergence box's rainbow border.
- **A live browser for Claude (Playwright MCP):** `.mcp.json` sets up the Playwright MCP server (version 0.0.87, Microsoft Edge, headless, a fresh profile each time) so Claude Code can open the app, click around and take screenshots while you work. New `tools/serve.js` serves the app at `http://127.0.0.1:8123/` (this computer only, read-only, this folder only), because the server blocks `file://` pages. No app changes.
- **Tests:** new `tests/check-playwright-mcp.js` (12 checks: the local server's limits, and the MCP server starting, opening the app, reading it, clicking a tab and taking a screenshot). Run on its own, not part of `npm test`.
- **TODO.md:** the Playwright MCP item is done.
- **TODO.md:** added a to-do list file at the root of the repo, starting with configuring the Playwright MCP server. No app changes.

### 2026-12-13

- **Tick many camos at once:** two new buttons next to SET LEVEL on the Camo Track and Prestige tabs.
  - **SELECT:** tap the camos you've done on this gun, then TICK saves them together. Picked camos show with an amber dashed outline until then; PICK ALL, CLEAR and CANCEL (or Esc) are on the bar, and leaving the gun cancels it.
  - **QUICK TICK:** a grid of every gun and camo. Tap boxes, a gun's name (its whole row) or a camo (its whole column, for the guns shown), filter by weapon class, then TICK. Already-ticked camos show a faint ✓. A message says how many were ticked and on which guns.
  - Nothing is ever unticked, Divergence still fills in by itself (ticking Harmonic Break on enough guns here fills it in), and everything is saved in one go.
- **Tests:** new `tests/test-bulk-tick.js` (32 checks); 24 suites.
- **Better Platinum and Harmonic Break looks:** Platinum is now plain polished silver with two light reflection streaks; the black band (meant as the camo's black grips) looked like a fault and is gone. Harmonic Break is now shattered red metal: big angular shards in different reds with bright break lines and finer cracks, closer to the official "metallic red with intricate angular patterns" than the old diamond grid.
- **Tests:** `test-camo-looks.js` also checks the new Platinum and Harmonic Break looks, hovering a box, and the ALL and Warzone views (20 checks).
- **Camo looks:** an earned camo's box now looks like the camo. On the Camo Track, Gold, Platinum, Harmonic Break and Divergence get a look-alike background and a matching border once earned. On the Mastery tab, all 9 Mastery camos do (Mercurial Drift, Polyatomic Reforged, Orion Reforged, Chiral, Ripple Tide, Helio, Parallax, Damascus Reforged, Empyros). The camos that are animated in game get a slow sheen or colour shift, which stops if your system is set to reduce motion. Divergence keeps the tracker's purple border, so it still fills in its own colour. A dark fade keeps the text readable. The looks are drawn from the official descriptions, not the real artwork; Gold's is a guess. Other camos keep their plain boxes for now.
- **Tests:** new `tests/test-camo-looks.js` (15 checks); `test-camo-locks.js` now checks Divergence's look and purple border; 23 suites, 1040 checks.
- **Divergence is automatic, per gun:** the checkbox is gone. A gun's Divergence box fills with the Divergence colour (a purple background and border) once that gun has Harmonic Break and at least 33 guns have Harmonic Break; more than 33 is fine as guns are added, and a gun without its own Harmonic Break stays locked. Its LOCKED line says what's missing ("needs this weapon's Harmonic Break (33/33 ✓)"). The Mastery tab opens at 33 Harmonic Breaks as before. Older saves: Divergence ticks made by hand are dropped.
- Tests: `tests/test-camo-locks.js` checks the new rule (47 checks).
- **Your own map pins:** ADD PIN on the Hajin map, then click to drop a pin. Give it a type (loot, stash, danger, note) and a note, move it or delete it. They show in LAYERS under YOURS → MY PINS (show / hide, and a list that flies to each pin), and they're saved and exported (`myPins`, checked on load).
- With LAYERS open on a wide screen, a pin's card now sits beside the panel instead of over it. A saved Lieutenant filter can no longer name a Commander.
- Tests: new `tests/test-my-pins.js` (30 checks); 22 suites.
- **Commanders on the map:** a new COMMANDERS group in LAYERS with the Tank (its 4 road-loop areas from dmzmap, plus Wolves Stadium from one site), Colossus (8 roaming areas and his Iron Citadel and Fallen Ember mission spots) and Deathstalker (an air zone over The Grid, NuriGO Mall and Songdo Wharf). They're shaded areas, not routes, because no site publishes a route; a pin's card says what the sites report there and opens the Boss Board.
- **Boss Board:** the Commanders' locations now say how each one moves. The Tank's text lists its 4 separate loop areas instead of one long loop. Colossus' grid list is marked as mostly one site's (codcentral), with the 5 places 3+ sites agree on first. Deathstalker is sent after high-threat squads, and its respawn time is now credited to one site (it said 2).
- Tests: `tests/test-map-layers.js` checks the 3 Commander layers, their areas, highlighting and cards (66 checks).
- **More map layers:** 9 new layers on the Hajin map: compounds (6), SAM sites (5), bounty stations (4), Ammo & Armor caches (28), clinics (8), police stations (5), fire stations (6), gas stations (18) and marine gas stations (6), most from the official Tac Map markers. The LAYERS panel now has group headings (GET OUT, THREATS, INTEL & SIDE OPS, SUPPLIES, VEHICLES, DOORS), and a pin's card says in one line what the place is for (e.g. gas stations: refuel, Car Batteries).
- Tests: `tests/test-map-layers.js` now checks the 15 layers, their groups, counts, positions and cards (53 checks).

### 2026-12-12

- **Keys by building:** every confirmed Hajin key now names the building its door is in (48 buildings for 65 keys), on the KEYS list, on each key's page and in the KEYS search. On the map a key's pin sits on its building where its position is known, with keys in the same building in a small ring round it; MOVE PIN still puts a pin on the door.
- **FIND KEY** on the map: search keys by name, building, area or grid, with **area** and **rarity** filters that also apply to ALL KEYS (saved). A pinned key now has a **card** on the map: building, directions, what it opens, how exact the pin is, and KEY PAGE.
- **Police Station Armory:** added the fifth station, Wolves Stadium (G7), which 6 sources list; the floor (ground-floor cage or basement) is disputed and says so.
- **Map positions:** codmunity's pins turned out to be the official Tac Map markers on a square frame, so the conversion's north–south part is corrected (it fits the grids most sites give, and sits closer to the buildings on our map). The LAYERS pins moved with it, by up to about a quarter of a grid square; Admin Complex No. 2's fortress pin is now B5 (most sites), with a ⚠ note.
- Tests: new `tests/test-keys-by-building.js` (42 checks); the key and map suites expect the fifth police station; 21 suites.
- **Map LAYERS:** a new **LAYERS** button on the Hajin map opens a panel with 6 layers you can switch on and off: exfils (23), UAV tower spots (14), Lieutenant Hunt Towers (7), Lieutenants' home areas (20, filter by Lieutenant), fortresses (7) and code doors (10). Click a pin for its card, with links to the Boss Board or the REFERENCE page. Your layer choices are saved.
- Positions come from the map-layer research (12 Dec): converted from codmunity's map where it has a pin (about a quarter of a square off), otherwise the middle of the grid square. Each card says which, and disputed spots carry a ⚠ line.
- Tests: new `tests/test-map-layers.js` (41 checks); 20 suites.
- **Six new DMZ > REFERENCE pages:** the **casino security room** (no key; the code is on a red display inside, new each match), the **Citadel South Wing cells** (two notes of 2 digits; behind them the Secondary Control Room key), the **Air Base Armory** (the armory card AND a 6-digit code from three Transfer Slips, with the rooms the slips have been in), **NuriGO Mall Security** (the Shopping Hacks laptop code and the ENTRANCE 36 door), **Dynamic Op keypads** (a tips page for Viral Reckoning, Broken Resupply and Dead Man's Cache) and **Campaign codes don't work in DMZ**. Disputed points carry a ⚠ line.
- **Keys:** The Citadel South Wing (opens only the outer door; the cells take their own code; the door is on the south-west arm of the Y), the Citadel Secondary Control Room (where the key is: behind the red side door past the cells keypad; ⚠ where the room is), the Air Base Armory Card (needs the Transfer Slip code too; ⚠ whether it works outside Operation Iron Citadel), plus a line each on the Air Base DRC Weapons Locker and the Counting Room Vault.
- Tests: 21 new checks in test-reference.js (91 in all).
- **ALL view on the Camo Track:** the toggle is now **ALL / MULTIPLAYER / DMZ / WARZONE**. ALL lists each camo once with its Multiplayer, DMZ and Warzone challenges side by side, so you can pick the easiest mode. Text that's the same in every mode (e.g. "Reach weapon level 26") shows once, labelled "MP · DMZ · WZ". Ticks are shared with the other views, as before.
- Phones: the four view buttons share one full-width row, so none is cut off.
- Tests: 11 new checks in test-warzone.js (37 in all).
- **Three new DMZ > REFERENCE pages:** the **X01 Cargo Bay keypad room** (the code is new each match, in red ink in one of 3 spots), the **Hanex Bank branch vaults** (5 branches with their power panel, card and note spots; the 3 digits on the note plus a guessed last digit) and the **Hanex Bank tower vaults** (two 6-digit codes from the Design Center and Netshin offices, and the rooftop split code). Disputed points carry a ⚠ line.
- Reference pages can now show **HOW TO OPEN IT** (numbered steps) and a list of **places**, each with its grid squares, floor and a ⚠ line where sites disagree. The search covers both.
- **Keys:** the Netshin Security Office (floor 14 directions, found in Hotel Lucera rooms 702 / 703), the Design Center Director's Office (moved from Unconfirmed to The Grid: Rare, Hanwoori Design Complex top floor, key from Minsok Art School) and the Hanex Guard Station (between the vault rooms on floor 17), from the same research. Each links to the tower vaults page.
- Tests: 17 new checks in test-reference.js (70 in all).

- `.gitignore`: your own `cod-pics/` (in-game pictures) and `in-game-checks/` folders are no longer tracked. Pictures the app uses are copied into `reference/`.

- **CLAUDE.md: session routine.**
  - At every logon Claude lists everything in its notes that hasn't been covered: to-dos, data to change, in-game checks and open questions.
  - At every logoff it makes sure everything is noted for next time. It also checks git and asks whether to commit finished work or save the branch of unfinished work (nothing is committed without your answer).

- **New DMZ > REFERENCE section** (7th in the DMZ sidebar): pictures and confirmed notes for things inside DMZ. It has a searchable list with an ALL / HAJIN / X01 filter, and each page shows its codes in large type, confirmed notes, pictures you can open full size, related keys, sources and a ⚠ line for anything disputed.
- **First page: X01 Room 202 door codes**, built on your screenshot (gamerant's list).
  - The codes 1602, 4927, 392? and 856?, with which ones have opened the door (1602, 3922, 3925, 8568, 8569).
  - Notes: where it is (Deep Vault level 2, past Room 203, C2), how to hear the code from the guards, what's inside (2 safes, 2 chemical lockers, 2 EMT bags).
  - Cross-checked with dmzmap, codcentral, dmztracker and cris.ventures (12 Dec 2026). Whether the code changes between matches is disputed and flagged.
- **Key pages link to reference pages:** Deep Vault 106, 301 and 406 (the gate keys) now link to Room 202.
- **YOUR NOTES** on every reference page, saved as you type (`refNotes` in your progress, kept through Export / Import).
- **Tests:** new `tests/test-reference.js` (53 checks). The nav, sticky header, boss board, keys and map tests expect 7 DMZ sections. There are now 19 suites with 838 checks.
- **Your in-game checks (12 Dec):**
  - JAK 12 Special levels 12, 21, 30 (no site had them).
  - JAK 12 Lowtac: MP "40 kills while sliding", DMZ "100 kills while jumping".
  - ZLR Talonhawk Peat: 25.
  - Talonhawk Special levels 16, 31, 46 confirmed.
  - Iskra's Control Room (F7) and Reactor 02 Control Room (H4) confirmed.
  - The Slay Drop event camo is its own camo, not the Christmas Truce one (that's Printed).
- **Signal 50 DMZ Platinum and Harmonic Break: 150 → 200 kills** (4 sites to 1). The KG-7 Vulcan and Astaroth .57 stay at 150. A new `gunCompletionist` table in `mw4-data.js` holds per-gun exceptions to a class's text.
- **Confirmed by a re-check, so the "verify" notes are gone:**
  - FiNN LMG Green Tiger and the Pistol Harmonic Break in Warzone.
  - Kastov 762 Samnim MP (3 kills).
  - The launchers' and FSS Carbon Edge 1095's Special levels (16, 31, 46).
  - The first Special of the WZ.55 Striga, ISO Nightshade, Krait P68 and MAR-9.
  - The Self-Revive Kit's Stabilized Reagents.
- **Flagged for an in-game check** (comments in the data, and Data accuracy above):
  - The .50 GS levels (its official max level is 37).
  - The FiNN LMG's third Special (60, above its max level of 59).
  - The Kastov 762's Military levels.
  - Signal 50 Sunburn and Mosin-Nagant Fractal Snow in DMZ (sites split 3 to 3).
- **Tests:** `tests/test-special-levels.js` checks the JAK 12 levels and Lowtac text. `tests/test-warzone.js` checks the Signal 50's DMZ Platinum / Harmonic Break against the KG-7 Vulcan and Astaroth .57.

- **Slimmer header:** the tabs moved into the header bar, so the pages start about 60px higher. The DMZ LOADOUT tab is now just **DMZ**. In narrower windows the tabs get their own row under the title.
- **DMZ is its own screen:** a sidebar on the left lists its six sections, each with an icon and a status line, in place of the row of sub-tabs at the top of the page. Each page's title is now its section's name (e.g. BOSS BOARD). Clicking a section from a weapon, boss or key page opens that section's main page.
- **Fold the DMZ sidebar:** **«** folds it down to icons (names and status on hover) for more room, and **»** opens it again. The choice is saved (`ui.dmzNavCollapsed`).
- **Smaller windows (up to 1100px) and phones:** the DMZ sections become a row above the page. On phones it scrolls to the open section.
- **Colour key only where it's used:** it shows on the camo tabs and DMZ Weapons & Manuals (and a weapon's DMZ page), and it's hidden on the other DMZ sections, Events and Challenges, with no empty gap left.
- **Panels reach the bottom of the window:** their height now follows the header, colour key and DMZ row as they change (window size, fonts loading), so nothing runs off the bottom of the window.
- **Bigger map:** about 700px tall instead of 560px in a 1400 × 900 window, and wider still with the sidebar folded. The key bar moved up next to the MAP title. **EXPAND** lets the map fill the whole window (**Esc** or **EXIT EXPAND** to leave), and it's saved (`ui.mapExpanded`).
- **Map fix:** a click or drop on the map landed 1px off (the map's border wasn't counted). MOVE PIN now puts the pin exactly where you click.
- **Tests:** new `tests/test-nav.js` (62 checks). The DMZ tests (sticky header, weapons, boss board, keys, map, events, mastery) now use the sidebar and the new DMZ tab name. There are now 18 suites with 779 checks.
- **New EVENTS tab** (between DMZ Loadout and Challenges): every live, upcoming, weekly and recently ended MW4 event, with countdowns in your local time, mode and status filters, reward counters and tickable event camos. The tab shows how many events are live. See Features > Events.
- **Events in the data:**
  - Natural Concealment round 2 (7 Forest Dusk camos + Woodfall).
  - Threat Briefing: Deathstalker.
  - War on Christmas Event Pass (all 10 free tiers).
  - Christmas Truce (Printed camo), Seasonal Contraband, Stay Frosty + Snowball Fight, Grinding for Royalty.
  - Resupply Run: X01, Seasonal Supply Crates (Slay Drop camo), Resolution: Kill, the free trial weekend.
  - Joint Fire (every Friday).
  - Ended: The Captain's briefing and the Thanksgiving Duty Roster.
- `tests/test-events.js` (51 checks) freezes the clock to check the countdowns, the sections, events moving section when they end, the filters, counters and event camos. There are now seventeen suites with 714 checks.

- **JAK 12 and ZLR Talonhawk are out** (Season 1 Reloaded, War on Christmas Event Pass), so both guns now have their data:
  - **JAK 12:** Military levels 10, 17, 24, 31, 38, 44, 51, 57. Specials: Landfall (jumping kills), High Woods (kills while not moving) and Lowtac (sliding kills), with MP, DMZ and Warzone text. Its Special unlock levels aren't published yet, so they say "Unlock level not confirmed yet".
  - **ZLR Talonhawk:** Military levels 6–41, Special levels 16, 31, 46. Specials: Chemical Remix, Peat and Reef Wash, with MP, DMZ and Warzone text.
  - Disputed targets say so in the challenge text (JAK 12 Lowtac, Talonhawk Peat). No gun says "Not published yet" any more.
- **Boss Board:**
  - **Deathstalker:** the Threat Briefing (3–15 Dec) with all five Agentic Targeting Core rewards and the core as a drop. The "take a SAM site (one missile)" tip is replaced: it flares homing missiles, and one site says one RPG-8 hit brings it down. Location is now around G6 / H6.
  - **The Captain:** his briefing ended 2 Dec. The note now lists all five Prototype Helmet rewards and says it comes back later.
- **3D Printer:**
  - **New INGREDIENTS section:** the 14 ingredients you can print (6 Uncommon, 8 Epic) with their costs.
  - **New SPECIAL section:** the 6 Season 1 Reloaded recipes paid with Seasonal Contraband (2 sites; check the amounts on your printer). Seasonal Contraband is a new Rare material on Notes & Materials.
  - Both appear in your recipe list automatically, as NEED.
- **Upgrade notes after a full audit:** Stash Item II gives +18 item slots (its ⚠ note is gone). Vendor I, Stash Weapon III and MIA II now say "No cash per 2 sites". Bank VIII–XIII notes are updated (Bank XII–XIII: 4 sites list the items, none gives the cash).
- **Tests:** the military, special-level, Warzone, SET LEVEL, recipe, upgrade and Boss Board suites check all of this. There are now sixteen suites with 663 checks.

### 2026-12-01

- **3D Printer recipe notes, checked in game:**
  - **Staff Emergency Exfil Keycard (FOB):** now says it's unlocked through DMZ Orders (X01 Orders page 4). The "one site says X01 printer only" warning is gone.
  - **Survivor Box and Utility Box:** now say "recipe found in game (loot)".
  - **FOB Survivor Box cost:** a second site agrees, so its "check in game" warning is gone.
- **No other X01 recipes:** a re-check found none missing; every site lists the same 9 X01 printer recipes.
- `tests/test-x01-recipes.js` checks the new notes (25 checks). There are now sixteen suites with 648 checks.

### 2026-11-30

- **Hajin map:** a new **MAP** tab on DMZ Loadout, built from your own in-game screenshots (stitched into one 4456 × 4456 map, cut into 120 tiles across 5 zoom levels, 4.7 MB).
  - **Zoom:** smooth scroll-wheel zoom anchored on the mouse (about 1.2× per click, like the game), drag to move, pinch on phones, double-click, + / − buttons and keys, and **⤢** for the whole map. The map can't be dragged off screen.
  - **Names by zoom:** region names zoomed out, the 13 big places one step in, then the map's own names close up.
  - **Grid:** grid lines and the A–J / 0–9 letters on the edges.
  - **Loading:** only the tiles in view load, sharpest where you're zoomed in, with a blurry stand-in underneath so the map is never blank.
  - **Key pins:** **SHOW ON MAP** on a Hajin key's page; **MOVE PIN** (click or drag), saved in your progress (`keyPins`) and kept through Export / Import; **RESET PIN**; **ALL KEYS** dots (keys in the same square are spread out); **KEY PAGE** and **✕**.
  - **Remembered:** where you were on the map, which key is pinned and the ALL KEYS setting.
  - **X01:** keys say there's no X01 map yet.
- `tools/build-map-tiles.js` cuts any map image into tiles; `map-screenshots/` (the raw screenshots) is no longer tracked by git.
- New test suite `tests/test-map.js` (57 checks); `tests/test-keys.js` and `tests/test-boss-board.js` updated for the new tab. There are now sixteen suites with 646 checks.

- **Key finder:** a new **KEYS** tab on DMZ Loadout.
  - **The list:** 89 keys and keycards: 74 on Hajin (grouped by area, e.g. Chang-san Air Base, Cheongun Village, Haneul Nuclear Reactor, with 10 marked unconfirmed) and 15 in X01 (Deep Vault, Admin Offices, Tech Lab…).
  - **Search:** type any part of a key's name, a place or a grid square, and the list filters as you type. Every word you type has to match, so "casino vault" works; other spellings like "Train Depot Storageroom" are searched too. **ALL / HAJIN / X01** narrows it to one map. The search bar stays pinned at the top.
  - **A key's page:** the grid square (plus any other grids sites give), step-by-step directions to the door, what it opens, how to get the key (loot, a boss, a Story Mission, Orders, encoding in X01) and how many uses it has. Disputed details get a ⚠ note.
  - **Going back:** **← All keys** returns to the same spot with your search still in the box. Your search and filter are remembered.
- New test suite `tests/test-keys.js` (38 checks); `tests/test-boss-board.js` updated for the new tab. There are now fifteen suites with 589 checks.
- **Boss Board:** a new **BOSS BOARD** tab on DMZ Loadout, with the same pinned header as the other tabs.
  - **Sections:** four separate ones: Hajin Lieutenants (10), Hajin Commanders (3), X01 Lieutenants (3) and X01 Commanders (2).
  - **Cards:** each shows the boss's name, rank, where to find them, and your counts.
  - **Boss pages:** click a boss (or press Enter) to open its page. It has where to find them (grid squares and tips, e.g. "bring a gas mask") and every known drop: signature weapons and their rare variants, keys, keycards, Legendary ingredients and dog tags, coloured by rarity. **← Boss Board** takes you back to the same spot.
  - **Your counters:** **dog tags exfiled** and **times killed**, each with − / + or a number you type (never below 0). Commanders don't drop dog tags, so they only have a kill counter.
  - **Stat tiles:** bosses killed (e.g. 4/18), total kills and total dog tags exfiled.
  - **Saving:** counts are saved per boss and included in Export/Import.
  - **No Ripple Tide link,** at the owner's request.
- New test suite `tests/test-boss-board.js` (35 checks). There are now fourteen suites with 551 checks.
- **DMZ Loadout header stays at the top while you scroll**, like the gun pages:
  - **All three tabs:** the DMZ LOADOUT title with the WEAPONS & MANUALS / BLUEPRINTS & RECIPES / NOTES & MATERIALS tabs and the subtitle, so you can switch tabs from anywhere.
  - **Weapons & Manuals:** also the 4 stat tiles (Unlocked at Gunsmith, War Spoils, Weapon blueprints, Recipes obtained).
  - **Blueprints & Recipes:** also the 2 stat tiles and the **Show: ALL / STILL NEED / OBTAINED** filter.
  - **A weapon's DMZ page:** the **← All weapons** button and the gun name.
  - **On phones:** only the title and tabs row is pinned, since the panel is short there.
- **Removed the add-recipe form** (category, recipe name, rarity, Add) from Blueprints & Recipes, at the owner's request. Every recipe now comes from the data file, and new ones are added there after game updates. Recipes you added by hand before stay on your list and in backups. The page subtitle now reads "Check off the 3D Printer recipes you have."
- `tests/test-sticky-header.js` now covers the DMZ Loadout pages (33 checks). `tests/test-upgrades.js` and `tests/test-backup.js` were updated for the removed form. There are now thirteen suites with 516 checks.

### 2026-11-28

- **Season 1 X01 3D Printer recipes.** "XO1" is **X01** (with a zero), the underground GRANIT Arms black site under Hajin, added in Season 1 (5–6 Nov). Its own 3D Printer makes recipes the FOB can't, and its Orders unlock new FOB recipes.
  - **New "X01 PRINTER" section (9 recipes):**
    - 3.5-Plate Armor Vest (Ultra).
    - Argonaut Armor (Ultra).
    - Survivor Box (X01) (Ultra).
    - Encodable Blank Keycard (Epic).
    - Staff Emergency Exfil Keycard (X01) (Epic).
    - The four Legendary ingredients: Experimental Compounds, Military Composites, Nano-Structured Alloy and Prototype RF Module.
  - **New FOB recipes:**
    - Field Upgrades: Consumable Box (Epic, X01 Orders page 2), Medical Box (Legendary, page 2), Hazmat Box (Legendary, page 3), Survivor Box (Ultra, looted recipe) and Utility Box (Ultra, looted in Hajin; it was missing before).
    - Consumables: Staff Emergency Exfil Keycard (Epic, X01 Orders page 4).
  - **Recipes:** every new item has its full cost, so it works in "Crafting for" and the shopping list.
  - **New materials:** Specter Fabric Sample and SR-16 Bio Agent Sample (both Legendary, from X01; they can't be printed).
  - **Notes on cards:** blueprint cards now show a short note on how to unlock the item or what it does.
  - **Saved progress:** the new recipes appear in your list automatically as NEED, your ticks stay as they were, and recipes you deleted stay deleted.
- **Corrected recipes** (two newer sites agree; the old values came from one site in October):
  - Radiation Blockers: now Chemicals 30 + Biomaterials 3 (was Electronics 15 + Chemicals 15).
  - Self-Revive Kit: now also needs 1 Stabilized Reagents.
- New test suite `tests/test-x01-recipes.js` (23 checks); `tests/test-notes.js` updated for the Self-Revive Kit change. There are now thirteen suites with 505 checks.

### 2026-11-27

- **More of the gun page stays pinned:** besides the gun name and the MULTIPLAYER / DMZ / WARZONE buttons, the "MULTIPLAYER CAMO TRACK" line, the "Every camo here is shared between Multiplayer, DMZ and Warzone…" line and the WEAPON LEVEL bar now stay at the top while you scroll. The pinned block is about 160px tall.
  - On phones the gun panel is short, so there only the name and buttons row is pinned (as before); the rest scrolls away to leave room for the camos.
- **WEAPON LEVEL bar on one row:** the level (e.g. "LV 40 · Not prestiged"), the "Next: …" text and the **SET LEVEL** button now sit side by side instead of on two lines.
- `tests/test-sticky-header.js` now also checks the shared line, the WEAPON LEVEL bar and the one-row layout (21 checks). There are now twelve suites with 482 checks.
- **Working notes:** `CLAUDE.md` now says to check for MW4 updates at most once a day (at the owner's request), and again after a known game update.
- **Gun row stays at the top while you scroll:** on every gun's Camo Track and Prestige page, the row with the gun's name and the **MULTIPLAYER / DMZ / WARZONE** buttons stays pinned to the top of the panel. You can switch views from the Completionist camos without scrolling back up, and switching keeps your place on the page. The rest of the header (subtitle, hint, WEAPON LEVEL card) scrolls away as before. It works the same on phones.
- New test suite `tests/test-sticky-header.js` (16 checks). There are now twelve suites with 477 checks.
- **Weapons in the in-game order:** the weapon list, the DMZ Loadout cards and the "no Gold yet" lists now follow the game's weapon list.
  - **Assault Rifles:** Han 86, M4, Hyeon Burst, Kastov 762, Patriot XMR, Oden, Axion, Cronen Squall, Cronen Osprey.
  - **SMGs:** ISO Nightshade, VEL 46, WZ.55 Striga, PPSh-41, X-58 NYX, CSG-35.
  - **Shotguns:** Rezi 12, Warlord, JAK 12.
  - **Sniper Rifles:** KG-7 Vulcan, Astaroth .57, Signal 50.
  - **Launchers:** PILA, RPG-8, JOKR, PM-40 Anvil.
  - LMGs, Marksman Rifles, Pistols, Melee and the class order were already right.
- **"REZI-12" is now "REZI 12"**, as in game. Everything saved under the old name moves over automatically, once: camo ticks (all three views and Prestige), DMZ manuals, Gunsmith and blueprints, and the weapon level. It works for imported backups too. Renames are listed in a new `weaponRenames` table in `mw4-data.js`.
- New test suite `tests/test-weapon-order.js` (16 checks). There are now eleven suites with 461 checks.
- **Warzone view on the Camo Track:** the toggle is now **MULTIPLAYER / DMZ / WARZONE**. MW4 weapons joined Warzone in Season 1 (6 Nov 2026), and Special and Completionist camos have their own Warzone targets.
  - **Special camos:** Warzone challenges for all 105 Special camos on the 35 released guns, e.g. M4 Myriad "Get 10 point blank kills against players" and RPG-8 Bubblegum Ops "Destroy 15 killstreaks or enemy vehicles".
  - **Completionist camos:** Gold is "Get 8 player kills in a single match" for every class. Platinum and Harmonic Break have Warzone text per class, e.g. Assault Rifles "Get 25 headshots against players" and "Get 2 player kills within 10 seconds 15 times". Divergence is the same account-wide unlock.
  - **Military camos** read "Reach weapon level N" in Warzone too, since weapon level counts in every mode.
  - **Shared progress:** camo unlocks are shared between Warzone and every other mode in game, so a camo ticked in any view counts in all three, under the same saved ids. Ticks you made before this update show up in the Warzone view too.
  - The page hint now reads "Every camo here is shared between Multiplayer, DMZ and Warzone".
- New test suite `tests/test-warzone.js` checks the Warzone text on all 37 guns, the shared ticks, and phone width. There are now ten suites with 445 checks.
- **SET LEVEL menu on every gun (Camo Track and Prestige tabs):** a WEAPON LEVEL card at the top shows the gun's level ("LV 40 · Not prestiged", "Prestige 1 · LV 5", "Prestige Master · LV 160"), with a **SET LEVEL** button.
  - **The menu** asks "Have you prestiged this gun?" (**No / Prestige 1 / Prestige Master**) and then the level: weapon level, level in Prestige 1 (it restarts at 1), or Prestige Master level (up to 250). It checks what you type ("Enter a level from 1 to 150.").
  - **Saving ticks what the gun has reached.** Military camos up to the level are ticked, or all 8 once the gun is prestiged. Prestige camos are ticked too: Pyroclast at Prestige 1, Terminus at Prestige Master, Scatter at PM 150 and Cascade at PM 250.
  - A message says what was ticked, e.g. "✓ 5 CAMOS TICKED · MILITARY 5, 6, 7, 8 · PYROCLAST".
  - **Every camo you haven't ticked** shows a green **✓ OPEN** / **✓ REACHED** line, or what's still needed: "LOCKED · 11 levels to go", "LOCKED · reach max level again in Prestige 1", "LOCKED · 90 Prestige Master levels to go".
  - The card says what's next ("Next: PYROCLAST CASCADE at Prestige Master level 250 (90 levels away)"), and the weapon list shows a badge: **LV 40**, **P1 · LV 5** or **PM 160**.
  - Nothing is ever unticked: lowering the level or pressing **CLEAR** keeps your ticks, and you can still untick by hand. Special camos are never ticked for you, because they need their challenge too.
  - The level is saved per gun and is included in Export/Import.
- **Prestige tab:** each Prestige camo now shows how to get it: "Reach Weapon Prestige 1", "Reach Weapon Prestige 1 Max Level", "Reach Weapon Prestige Master Level 150" and "… 250".
- **APOC-338 and Oris 8.6 Special levels checked in game:** each is 1 lower than before. APOC-338 is now 14, 35, 55 (was 15, 36, 56), and Oris 8.6 is now 26, 48, 69 (was 27, 49, 70). The Mojave .357 couldn't be confirmed online and stays at 16, 30, 44 for now.
- **M4 and Hyeon Burst Military levels confirmed in game:** M4 10, 18, 26, 35, 44, 51, 59, 64; Hyeon Burst 10, 17, 26, 32, 40, 49, 55, 62. Nothing changed in the app; the "check in game" notes are gone.
- **Phone fix:** on narrow phones (about 390px) the Export / Import / Reset buttons ran off the right edge. They now wrap under the title.
- New test suite `tests/test-weapon-level.js` (61 checks). There are now nine suites with 423 checks.
- **Special camo unlock levels for every gun:** each Special camo now shows the weapon level that opens it, e.g. "Opens at weapon level 46". Before, only the Han 86 had them.
  - **All 35 released guns are filled in.** The Han 86 and Sang 9mm levels are official, and most others come from community sources (see "Data accuracy").
  - **Checked in game** (the sites disagreed or had nothing):
    - Cronen Osprey: 24, 49, 70.
    - CSG-35: 16, 29, 43.
    - Kastov 762: 23, 48, 68.
    - Axion: 23, 45, 69.
    - Mosin-Nagant: 24, 46, 68. The sites had its first Special at 25.
  - The unreleased JAK 12 and ZLR Talonhawk still say "Not published yet for this weapon".
  - The levels are kept in a new `specialLevels` table in `mw4-data.js`, next to `militaryLevels`. Camo ids haven't changed, so saved progress carries over.
- **Type 73 Special camos in the in-game order:** Ash Pine, Outcrop, Foxtrail. Six sites agree; the tracker had Outcrop, Foxtrail, Ash Pine. Your ticks move with their camo, including when you import an older backup.
- **Rezi-12:** "Brush Stroke" is now spelled "Brushstroke", as in game. Progress is unaffected.
- **M4 Military 5–8** changed from 39, 44, 51, 59 to 44, 51, 59, 64, from codcentral.net's in-game screenshots. Not checked in game yet.
- New test suite `tests/test-special-levels.js` checks all 37 guns in both views, plus the Type 73 move. There are now eight suites with 362 checks.
- **All Season 1 Military levels from the game:** the Cronen Osprey (levels 12, 19, 25, 33, 40, 48, 55, 63) and CSG-35 (levels 11, 15, 19, 23, 27, 31, 35, 39) now have all eight, so neither says "not confirmed yet" any more. The CSG-35's Military 8 changed from 62 to 39 after a recheck in game. Only the unreleased JAK 12 and ZLR Talonhawk are still unconfirmed. The military test checks both guns level by level.

- **Season 1 Military levels from the game:** every community site had the Cronen Osprey and CSG-35 wrong. They now use the levels checked in game: Cronen Osprey Military 1 = level 12; CSG-35 Military 1 = level 11 and Military 8 = level 62. Their other Military camos say "Unlock level not confirmed yet" instead of showing wrong numbers.
- The wording for unknown Military levels changed from "not published yet" to "not confirmed yet" (also used for the unreleased JAK 12 and ZLR Talonhawk).
- **Military unlock levels for every gun:** Military 1–8 now show "Reach weapon level N" on all 35 released guns. JAK 12 and ZLR Talonhawk (unreleased) say "Unlock level not published yet".
  - **Corrected:** M4, Kastov 762, Axion, Cronen Squall, Patriot XMR and Hyeon Burst (mostly 1 level too low before; the M4's Military 1 = level 10 was confirmed in game), WZ.55 Striga, and X-58 NYX (its levels were scrambled).
  - **Filled in:** Cronen Osprey, CSG-35, PPSh-41, Vel 46, Warlord, Type 73, APOC-338, Oris 8.6, Mosin-Nagant, Signal 50, Astaroth .57, Krait P68, .50 GS, Mojave .357, the four launchers and the FSS Carbon Edge 1095.
  - **Unchanged (already right):** Han 86, Oden, ISO Nightshade, Rezi-12, FiNN LMG, MAR-9, KG-7 Vulcan, SANG 9mm.
- New test suite `tests/test-military.js` checks all 37 guns in both views. There are now seven suites with 334 checks.
- **"Why is this locked?" on the Camo Track:** Gold, Platinum, Harmonic Break and Divergence each show a live **LOCKED / ✓ OPEN** line under the challenge, which updates as you tick boxes. It's information only and never stops you ticking a camo.
  - **Gold:** "LOCKED · 6/11 Military + Special done".
  - **Platinum:** "LOCKED · 6/8 Assault Rifle Golds", with how many more are needed and which weapons in the class have no Gold yet.
  - **Harmonic Break:** "12/33 Platinum camos (any weapon)".
  - **Divergence:** "x/33 Harmonic Breaks".
- **Unlock rules fixed:**
  - **Platinum:** now "Opens after N Gold camos on <class> weapons", using the launch counts (AR 8, SMG 5, Shotgun 2, LMG 3, Marksman 3, Sniper 3, Pistol 4, Launcher 4, Melee 1). It used to say "Gold on every weapon", which was wrong once Season 1 added a 9th AR.
  - **Harmonic Break:** now "Opens after 33 Platinum camos on any weapons (account-wide)". It used to say "Opens after Platinum".
- **Divergence is account-wide:** it's earned once for your account after 33 Harmonic Breaks and unlocks on every weapon.
  - Ticking it on any weapon ticks it on all of them, and it's ticked automatically (box locked on) once 33 Harmonic Breaks are ticked.
  - The Mastery tab's Divergence box follows the same rule.
  - Older saves convert: a Divergence ticked on any weapon counts for all.
- New test suite `tests/test-camo-locks.js` (47 checks). There are now six suites with 321 checks.
- **One account-wide Mastery tab:** the MP Mastery, DMZ Mastery and Warzone Mastery tabs (which tracked per weapon) are replaced by a single **Mastery** tab, because in game Mastery counts any weapon and unlocks on every weapon at once. It shows Multiplayer, DMZ and Warzone side by side, each camo in unlock order with its challenge and what it needs first:
  - Multiplayer: Mercurial Drift (10 kills in a match ×250), Polyatomic Reforged (3 kills without taking damage ×300), Orion Reforged (5 kills without dying ×500).
  - DMZ: Chiral (2,500 Tier 3+ enemy kills), Ripple Tide (extract 2 Lieutenant dog tags in one deployment ×50), Helio (25,000 kills with Legendary weapons on a max-level Operator).
  - Warzone: Parallax (5 kills in a match ×300), Damascus Reforged (2 kills without plating ×200), Empyros (top 5 with 6+ kills ×75).
- Each camo has a **progress counter** (type it, or use −/+; Shift = 10) that ticks **Done** when you reach the target, and a Done box to tick yourself. Done camos take the Mastery color; the next one in each mode is outlined green and later ones are dimmed.
- **Divergence box:** counts the Harmonic Break boxes ticked on your Camo Track toward the 33 that open Mastery.
- Stats show Mastery as one total (e.g. 2/9). Older saves convert automatically: a Mastery camo you'd checked on any weapon counts as done.
- Added Claude Code project files: `CLAUDE.md` (change routine, and picking up where you left off each session) and three MW4 research agents in `.claude/agents/` (researcher, update scout, feature scout).
- **Browser tests are now part of the project:** `tests/` holds five test suites (274 checks) plus `run-all.js`. Run them with `npm test`; see "Running the tests". Also added a `.gitignore` for the test tooling and output.
- **Vendor Item Upgrade II confirmed in game:** it costs no cash (items only), so its card shows **NO CASH** instead of "$ ?".
- **MIA Recovery Discount III confirmed in game:** it costs no cash (items only), so its card no longer shows the "⚠ No cash per one site" warning.
- **Shopping list sorted by rarity:** material rows are listed rarest first (Ultra → Legendary → Epic → Rare → Uncommon → Common), with base resources (no rarity) at the bottom. Materials of the same rarity stay in the order they were added. The list re-sorts itself as you add items.
- **"Crafting for" items sorted by rarity** the same way (e.g. Tempered Armor Vest before Medkit).
- **3D Printer upgrades moved to Notes & Materials, with costs:** a new **3D Printer Upgrades** section (between the notepad/shopping list and the pickers) shows all 9 upgrades. Each card has its tier boxes, the next tier to build, what that tier gives, and its cost: cash plus every material in its rarity color. Raid items that aren't printer ingredients (intel documents, Gold Bar, Gold Skull, DRC lockers) are marked **RAID**, and printable items (Fulton Drop Marker, Door Breacher Charge) are marked **CRAFT**. Tiers paid only in items say **NO CASH**, unconfirmed cash shows as "$ ?", and uncertain tiers have a ⚠ note. Upgrades in progress are listed first, maxed ones (gold) last. The −/+/Maxed controls moved here too; nothing here touches the shopping list.
- **Blueprints & Recipes** no longer shows upgrades (or the "Upgrades maxed" stat or the UPGRADES add option). Your saved tiers carry over, and any upgrade missing from an older save is added at tier 0.
- New `upgradeCosts` table in `mw4-data.js` with every tier's cost for Dog Tag Case (4 tiers), Stash Item (4), Stash Weapon (3), MIA Recovery Discount (4), Gunsmith (2), Vendor Item (2), Bank (13, up to a $2,000,000,000 cap) and Uncommon/Epic Ingredient Printing (1 each), cross-checked across seven community sites.
- **Notes & Materials layout:** the notepad now takes the left half of the top row, with a new **Shopping List** on the right half. The shopping list holds the "Crafting for" items, Reset counts / Clear list, the READY counter and the material rows. The item picker, base resources, ingredients and "Material not listed?" box moved to a full-width **Add to the shopping list** section underneath.
- The notepad stretches to match the shopping list's height. Long shopping lists scroll inside their own box (keeping their scroll spot when the list updates). On narrower windows each material row switches to two lines; on phone-sized screens the notepad and list stack.
- **Shopping list messages:** picking or un-picking an item, clicking a material chip, or adding your own material shows a short message in the top right corner ("✓ Added to shopping list" in green, "Removed from shopping list" in amber, or "Already on the shopping list"), with the item's name in its rarity color and, for crafted items, what they need. Messages fade after 3 seconds (at most 3 at once); clicking one scrolls up to the shopping list.
- **Clickable War Spoils diamonds on the overview:** the manual diamonds on each Weapons & Manuals card can be clicked to set the count without opening the weapon. The rest of the card still opens it.
- **Back button keeps your place:** "← All weapons" returns to where you were scrolled in the weapon list instead of the top.
- **Fix:** adding manuals to a gun no longer marks it unlocked at the Gunsmith; the two are fully separate.
- **Gunsmith unlock tracked separately from War Spoils:** each weapon card (and the weapon page) has a **LOCKED / ✓ GUNSMITH** toggle, so a gun can be unlocked with 0 manuals. Older saves keep guns with 1+ manual marked unlocked. Legend, class headers, stat cards and the Stats page use the new flag.
- **Fix:** Cronen Squall *Optical Reverb* DMZ challenge read "Get Get 3 enemy kills…".

### 2026-11-22

- **Season 1 weapons:** added the three Special camos with Multiplayer and DMZ challenges for the **Cronen Osprey** (In the Weeds, Dark Ichor, Chained) and **CSG-35** (Polyhedron, Rind, Black Grip). Their Military unlock levels are left as "level up this weapon" because guides disagree.

### 2026-11-10

- First version: camo track, Prestige and Mastery tabs, DMZ Loadout (weapons & manuals, blueprints & recipes, notes & materials), Challenges, Stats, and export / import / reset.

## Disclaimer

This is an unofficial fan project and isn't affiliated with or endorsed by Activision or Infinity Ward. Call of Duty and Modern Warfare are trademarks of Activision Publishing, Inc.
