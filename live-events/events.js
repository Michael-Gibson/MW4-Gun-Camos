// MW4 LIVE EVENTS: kept up to date by the live event data agent. The format is in live-events/README.md.
// DATA ONLY: one JSON object after "window.MW4_LIVE_EVENTS =". tools/check-live-events.js refuses
// anything else, so this file can never run code in the app. Each event replaces the built-in event
// with the same id in mw4-data.js (saved ticks carry over) or is added to the EVENTS tab.
// Updates arrive as pull requests that change only this file: GitHub merges them once every check passes.
window.MW4_LIVE_EVENTS = {
  "format": 1,
  "updated": "2027-01-02",
  "events": [
    {
      "id": "resupply-run-x01",
      "name": "RESUPPLY RUN: X01",
      "modes": [
        "dmz"
      ],
      "kind": "Trades",
      "start": "2026-12-15T10:00:00-08:00",
      "end": "2027-01-05T10:00:00-08:00",
      "timeUnknown": true,
      "timeNote": "No start or end time announced: the countdown assumes 10 AM PT, the usual reset.",
      "summary": "Trade X01 loot for high-value items (X01 is always PvP). Get the items out to your Stash (items already there count, and every squad member needs their own), then trade in the Events menu. Each trade gives 2. Do all six for an Advanced SERE Kit.",
      "tasksLabel": "TRADES (EACH GIVES 2)",
      "tasks": [
        {
          "id": "gilded-guardian",
          "name": "GILDED GUARDIAN OF ALLEGIANCE",
          "type": "ULTRA VALUABLE · $30,000 EACH",
          "rarity": "ultra",
          "cost": [
            [
              "High-Tenacity Fibers",
              6
            ],
            [
              "Reactive Metals",
              8
            ],
            [
              "Medal of Unquestioning Service",
              10,
              "rare"
            ]
          ]
        },
        {
          "id": "survivor-box",
          "name": "SURVIVOR BOX",
          "type": "ULTRA FIELD UPGRADE",
          "rarity": "ultra",
          "cost": [
            [
              "Binding Catalyst",
              6
            ],
            [
              "Biomaterials",
              8
            ],
            [
              "Animal Trial Records: R-4",
              10,
              "rare"
            ]
          ]
        },
        {
          "id": "deep-vault-keycard",
          "name": "DEEP VAULT 406 KEYCARD",
          "type": "LEGENDARY KEY",
          "rarity": "legendary",
          "cost": [
            [
              "CPU",
              6
            ],
            [
              "Electronic Sensors",
              6
            ],
            [
              "R-4 Bio-Compound",
              10,
              "rare"
            ]
          ],
          "note": "The second cost is disputed: Electronic Sensors (most guides: gamerfuzion, the Call of Duty Wiki, dmzmap, unplayed, Boosting Factory, and its icon in a screenshot of the menu) or Nano-Structured Alloy (codcentral, MMOPIXEL). Check the menu before you spend either."
        },
        {
          "id": "large-weapon-backpack",
          "name": "LARGE SECURE BACKPACK",
          "type": "ULTRA BACKPACK",
          "rarity": "ultra",
          "cost": [
            [
              "Nylon Cloth",
              6
            ],
            [
              "Rigid Synthetics",
              8
            ],
            [
              "Gilded Maritime Relic",
              5,
              "epic"
            ]
          ],
          "note": "Replaced the Large Weapon Backpack around 16 Dec, at the same cost. 1 weapon slot + 4 secure slots. It is also a 3D Printer recipe."
        },
        {
          "id": "door-breacher",
          "name": "DOOR BREACHER CHARGE",
          "type": "ULTRA KEY",
          "rarity": "ultra",
          "cost": [
            [
              "Stock Rod",
              6
            ],
            [
              "Detonators",
              8
            ],
            [
              "Ceramic Pup of Loyalty",
              5,
              "epic"
            ]
          ]
        },
        {
          "id": "plate-vest",
          "name": "3.5-PLATE ARMOR VEST",
          "type": "ULTRA PLATE CARRIER",
          "rarity": "ultra",
          "cost": [
            [
              "Structural Alloy",
              6
            ],
            [
              "Reactive Metals",
              10
            ],
            [
              "Weapons Grade Isotope",
              2,
              "legendary"
            ]
          ]
        },
        {
          "id": "sere-kit",
          "name": "ADVANCED SERE KIT",
          "type": "LEGENDARY · ALL SIX TRADES",
          "rarity": "legendary",
          "auto": "all",
          "note": "Ticks itself when all six trades are done. Usually 3 Medkits, 3 Self-Revive Kits, 1 Weapon Insurance Contract and 1 Operator Rescue Beacon (contents can vary)."
        }
      ],
      "notes": [
        "The trade valuables are only found in X01, mostly in safes and weapons lockers in the key rooms: Medal of Unquestioning Service (Rare, $2,500), Animal Trial Records: R-4 (Rare, $3,000), R-4 Bio-Compound (Rare, $3,000; common: the flooded barracks, Deep Vault, Executive Room), Gilded Maritime Relic (Epic, $7,000; key-room safes, most often the Tech Lab), Ceramic Pup of Loyalty (Epic, $6,000; key rooms and hidden rooms), Weapons Grade Isotope (Legendary, $12,000, dmzmap says $24,000; behind keycard doors only). Keep them for the trades instead of selling."
      ],
      "checked": "2027-01-02",
      "sources": [
        "official blog (via GamesBeat, GamingTrend): dates, rewards, SERE Kit",
        "codcentral: trades, costs, valuables, and a screenshot of the in-game trade menu (18 Dec): amounts, 2 per trade, Large Secure Backpack, Grigori",
        "gamerfuzion (17 Dec, from its own game) and the Call of Duty Wiki: costs",
        "dmzmap",
        "dmzcodex",
        "theclick",
        "metaradar",
        "dmztracker",
        "ggranked",
        "unplayed, Boosting Factory, MMOPIXEL (checked 25 Dec): Deep Vault 406 keycard costs",
        "dotesports and dlcompare (seen in search results on 1 Jan; the pages would not load): still ends 5 Jan, per the Season 1 Reloaded blog",
        "unplayed and neoteo (seen in search results on 2 Jan; pages would not load): still ends 5 Jan, no closing hour published"
      ],
      "unconfirmed": [
        "the Deep Vault 406 keycard's second cost (Electronic Sensors per most guides, including gamerfuzion, the Call of Duty Wiki, dmzmap, unplayed and Boosting Factory; Nano-Structured Alloy per codcentral and MMOPIXEL; the menu shows icons without names)",
        "whether Large Weapon Backpacks claimed before the swap were changed too (the Call of Duty Wiki only)"
      ]
    },
    {
      "id": "seasonal-supply-crates",
      "name": "SEASONAL SUPPLY CRATES",
      "modes": [
        "wz"
      ],
      "kind": "Warzone",
      "start": "2026-12-16T10:00:00-08:00",
      "end": null,
      "endNote": "not announced (gamerant expects it to run until Season 1 ends)",
      "timeUnknown": true,
      "timeNote": "No start or end time announced: the countdown assumes 10 AM PT, the usual reset.",
      "summary": "Slay Drop, a holiday public event in Warzone Battle Royale and Resurgence: a festive aircraft drops several Holiday Gift Crates into the match. Open 3 Slay Drop crates for the Slay Drop camo, but watch out: some gifts explode.",
      "camos": [
        {
          "id": "slay-drop",
          "name": "SLAY DROP",
          "group": "WEAPON CAMO",
          "challenge": {
            "wz": "Open 3 Slay Drop Crates in Warzone"
          }
        }
      ],
      "notes": [
        "The 3 crates count across matches, so you don't need them all in one.",
        "When \"Gifts From Santa\" appears, the crates are marked on the Tac Map. gamerant saw it twice in one Resurgence match, with about 5 crates each time.",
        "Crates can hold Specialist or Classified Weapons (or, per some reports, a weapon camo), but not every crate has one. Some hold an explosive \"surprise\" instead. No drop odds have been published.",
        "In game (12 Dec) Slay Drop was already listed with the event camos, locked: \"Open 3 Slay Drop Crates\". It isn't the Christmas Truce camo (that one is Printed)."
      ],
      "checked": "2026-12-25",
      "sources": [
        "official Season 1 Reloaded announcement (quoted by theclick, ksgamingmedia, theloadout, dotesports): Slay Drop public event, gift crates, explosive surprises, 16 Dec, Core Battle Royale and Resurgence maps",
        "gamerant (16 Dec, tested), xboxplay, DETONATED (X), ksgamingmedia: open 3 crates, counted across matches",
        "Warzone Season 1 Reloaded patch notes (Steam News), bestloadout: event live from 16 Dec",
        "codcentral, mmoexp, gfuel, games.gg, unplayed"
      ],
      "unconfirmed": [
        "which maps have it: the announcement, as quoted by two sites, says all Core Battle Royale and Resurgence maps, but the 16 Dec calendar entry names only Hajin",
        "no end date or start time has been published; \"until Season 1 ends\" is one site's reading (gamerant)"
      ]
    },
    {
      "id": "shransit",
      "name": "SHRANSIT",
      "modes": [
        "mp"
      ],
      "kind": "Limited modes",
      "start": "2026-12-16T10:00:00-08:00",
      "end": null,
      "endNote": "not announced",
      "timeUnknown": true,
      "timeNote": "No start or end time announced: the countdown assumes 10 AM PT, the usual reset.",
      "summary": "The SHRANSIT playlist is back in Multiplayer, with a holiday twist: a rotation of small maps. Good for fast kills and weapon XP while it lasts.",
      "notes": [
        "Returned in the 16 Dec playlist update, alongside Kill Block 24/7, Frontline, Snow Day, Face Off and 10v10 Moshpit.",
        "In November the rotation was Shipment, Shoot House and Transit 213.",
        "First added with the Season 1 refresh in early November. Infinity Ward hasn't said whether standalone Shipment 24/7 will return."
      ],
      "checked": "2026-12-19",
      "sources": [
        "Infinity Ward on X (16 Dec): \"SHRANSIT is back on the menu\", holiday twist",
        "happygamer, gamerant, opencritic: return on 16 Dec, playlist",
        "theclick (Season 1 patch notes), timesaver: the November maps"
      ],
      "unconfirmed": [
        "what the \"holiday chaos\" twist is (no source describes it)",
        "the maps for this return: Infinity Ward didn't name them, so the November line-up may have changed",
        "the other playlists in the 16 Dec update come from one report (happygamer)",
        "no end date has been announced"
      ]
    },
    {
      "id": "resolution-kill",
      "name": "RESOLUTION: KILL",
      "modes": [
        "mp",
        "dmz",
        "wz"
      ],
      "kind": "Leaderboard",
      "start": "2026-12-17T10:00:00-08:00",
      "end": "2027-01-01T10:00:00-08:00",
      "timeUnknown": true,
      "timeNote": "No start or end time announced: the countdown assumes 10 AM PT, the usual reset.",
      "summary": "A kills leaderboard across every mode. Place high on a board to earn its reward; each reward can be earned once.",
      "rewards": [
        {
          "text": "1st: Rogue Life calling card (Epic)"
        },
        {
          "text": "Top 5: Decretum weapon blueprint (APOC-338)"
        },
        {
          "text": "Top 10: Crackle vehicle camo (Rare)"
        },
        {
          "text": "Top 15: Tactically Grim emblem (Legendary)"
        },
        {
          "text": "Top 30: Delivery Notice loading screen (Epic)"
        }
      ],
      "notes": [
        "Points per kill: DMZ 2, Multiplayer 10, Warzone 20. Boards reset about every 4 hours, and your final place counts."
      ],
      "checked": "2027-01-02",
      "sources": [
        "official Season 1 Reloaded announcement (quoted): a leaderboard with an LMG weapon blueprint, a vehicle camo and more",
        "codcentral (18 Dec): end date, points, boards, placements",
        "dmztracker.com (19 Dec), quoting timesaver and TheSpazo: the same points and 4-hour boards",
        "Call of Duty Wiki (Season One page): the 17 Dec to 1 Jan dates, Crackle for the top 10",
        "unplayed.gg (20 Dec, from a 17 Dec gameplay video): the same five rewards and placements",
        "timesaver (checked 25 Dec): 17 Dec start, 4-hour boards, kills in every mode",
        "earlyloot (31 Dec, seen in search results): final hours, ending 1 Jan"
      ],
      "unconfirmed": [
        "no start or end time has been published",
        "the 1 Jan end: timesaver says Activision hasn't announced an end date (the date comes from codcentral and the Call of Duty Wiki)",
        "on 2 Jan no source had published an extension or an exact end time; earlyloot (31 Dec) and the Call of Duty Wiki still give 1 Jan, so it should now be over. Check the in-game Events menu"
      ]
    },
    {
      "id": "holiday-double-xp",
      "name": "DOUBLE XP",
      "modes": [
        "mp",
        "wz"
      ],
      "kind": "Double XP",
      "start": "2026-12-18T10:00:00-08:00",
      "end": null,
      "endNote": "not announced",
      "timeUnknown": true,
      "timeNote": "No start or end time announced: the countdown assumes 10 AM PT, the usual reset.",
      "summary": "Double XP in Modern Warfare 4 and Warzone: Level, Weapon and Battle Pass XP are all doubled. A good time to level weapons for camo challenges.",
      "notes": [
        "Unlike the Thanksgiving Double XP (which ended 30 Nov), this one also doubles Battle Pass XP.",
        "No end time has been published, so check the in-game announcement before planning around it.",
        "A new Double XP run started on 30 Dec: see the DOUBLE XP (FROM 30 DEC) card."
      ],
      "checked": "2027-01-02",
      "sources": [
        "codcentral (in-game announcement, about 18 Dec): live since 18 Dec, Level, Weapon and Battle Pass XP",
        "timesaver (updated 22 Dec): the same start date and XP types, end not published"
      ],
      "unconfirmed": [
        "no end date or time has been announced; timesaver says the Call of Duty Wiki gives 5 Jan, but no second source confirms it",
        "no official blog post or Infinity Ward post was found; both sources point to the in-game announcement",
        "whether DMZ is included: the sources only say Modern Warfare 4 and Warzone",
        "whether it has already ended: leprestore (seen in search results on 29 Dec; the page would not load) says one tracker reports it was over by 23 Dec, and another tracker lists 21 Dec as the end, while codcentral says no end was announced. The card keeps no end date until two sources agree, so check the in-game banner",
        "when this run ended: mobstersdaily (31 Dec) says it was over by 23 Dec and a newer run began 30 Dec (now also reported by timesaver), but no source gives an end date for this one"
      ]
    },
    {
      "id": "new-year-double-xp",
      "name": "DOUBLE XP (FROM 30 DEC)",
      "modes": [
        "mp",
        "wz"
      ],
      "kind": "Double XP",
      "start": "2026-12-30T10:00:00-08:00",
      "end": null,
      "endNote": "not announced (timesaver says community accounts give Monday 4 Jan)",
      "timeUnknown": true,
      "timeNote": "No start or end time announced: the countdown assumes 10 AM PT, the usual reset.",
      "summary": "Double XP in Modern Warfare 4 and Warzone from Wednesday 30 Dec: Level, Weapon and Battle Pass XP are all doubled. A good time to level weapons for camo challenges before Season 1 ends.",
      "notes": [
        "No end time has been published. Check the 2XP icons in the game menus before planning around it."
      ],
      "checked": "2027-01-02",
      "sources": [
        "mobstersdaily (31 Dec): started Wednesday 30 Dec, Level, Weapon and Battle Pass XP, MW4 and Warzone, no end time",
        "timesaver (seen in search results on 2 Jan; the page would not load): started Wednesday 30 Dec, Level, Weapon and Battle Pass XP, no official end time"
      ],
      "unconfirmed": [
        "no official blog or Infinity Ward post was found; both sources point to the game",
        "the end: only timesaver gives one (Monday 4 Jan, from community accounts, estimated at 10 AM PT), and another estimate says about 6 Jan from a store countdown, so the card shows no end date",
        "whether DMZ is included: the sources only say Modern Warfare 4 and Warzone",
        "codcentral's Double XP page still describes the 18 Dec run as live, which conflicts with the other sites"
      ]
    },
    {
      "id": "free-trial",
      "name": "FREE TRIAL WEEKEND",
      "modes": [
        "mp",
        "dmz"
      ],
      "kind": "Free access",
      "start": "2026-12-18T10:00:00-08:00",
      "end": "2026-12-21T10:00:00-08:00",
      "summary": "Free to play: the first two Campaign missions, a Multiplayer playlist and all of DMZ (PvE included). Good for bringing in a squad.",
      "notes": [
        "Most sources give 10 AM PT on Monday 21 Dec for the end (1 PM ET, 6 PM UK). Steam's store page says 9 AM PST, so on Steam it may close an hour earlier.",
        "Can't get into DMZ on Steam? Activision is looking into it. Reported fix: uninstall both trials, then install DMZ first and Multiplayer second."
      ],
      "checked": "2026-12-19",
      "sources": [
        "official blog (Season 1 Reloaded announcement, as quoted): 18 to 21 Dec, two Campaign missions, a Multiplayer playlist, full DMZ",
        "timesaver, Xbox Wire (Free Play Days, 17 Dec), player.one, hotukdeals: 10 AM PT start and end",
        "Steam News: 9 AM PST end",
        "happygamer, games.gg, gamertagmythras",
        "neuralboost (19 Dec): Activision's known-issues card for DMZ in the trial",
        "dmztracker.com (19 Dec): the install-order fix"
      ],
      "unconfirmed": [
        "the Steam install-order fix comes from one site (dmztracker.com)",
        "the end time: Steam's store page says 9 AM PST, while Xbox Wire, timesaver and others say 10 AM PT (the countdown uses 10 AM PT)"
      ]
    }
  ]
};
