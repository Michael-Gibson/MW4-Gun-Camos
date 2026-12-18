// MW4 LIVE EVENTS: kept up to date by the live event data agent. The format is in live-events/README.md.
// DATA ONLY: one JSON object after "window.MW4_LIVE_EVENTS =". tools/check-live-events.js refuses
// anything else, so this file can never run code in the app. Each event replaces the built-in event
// with the same id in mw4-data.js (saved ticks carry over) or is added to the EVENTS tab.
// Updates arrive as pull requests that change only this file: GitHub merges them once every check passes.
window.MW4_LIVE_EVENTS = {
  "format": 1,
  "updated": "2026-12-18",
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
              "Nano-Structured Alloy",
              6
            ],
            [
              "R-4 Bio-Compound",
              10,
              "rare"
            ]
          ],
          "note": "The official list gives no number of keycards; 2 is from codcentral's \"each trade gives 2\"."
        },
        {
          "id": "large-weapon-backpack",
          "name": "LARGE WEAPON BACKPACK",
          "type": "LEGENDARY BACKPACK",
          "rarity": "legendary",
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
          "note": "New, and only from this trade (not a 3D Printer recipe): 18 slots + 2 secure, 1 weapon slot (the tooltip says 2; one looks bugged), 200 of each resource, sells for $5,000 (codcentral only)."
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
      "checked": "2026-12-18",
      "sources": [
        "official blog (via GamesBeat, GamingTrend): dates, rewards, SERE Kit",
        "codcentral: trades, costs, valuables",
        "dmzmap",
        "dmzcodex",
        "theclick",
        "metaradar",
        "gamerfuzion",
        "dmztracker",
        "ggranked"
      ],
      "unconfirmed": [
        "the trade costs, the vendor (Grigori), \"each trade gives 2\" and the 2 keycards come from one site only (codcentral, 15 Dec)"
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
      "endNote": "not announced",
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
        "Crates can hold Specialist or Classified Weapons (or, per some reports, a weapon camo), but not every crate has one. Some hold an explosive \"surprise\" instead. No drop odds have been published.",
        "The 16 Dec Scheduled Operation names Hajin; the public event is reported for Core Battle Royale and Resurgence maps.",
        "In game (12 Dec) Slay Drop was already listed with the event camos, locked: \"Open 3 Slay Drop Crates\". It isn't the Christmas Truce camo (that one is Printed)."
      ],
      "checked": "2026-12-18",
      "sources": [
        "official Season 1 Reloaded announcement (quoted by theclick, theloadout, dotesports): Slay Drop public event, gift crates, explosive surprises, 16 Dec",
        "theclick, ksgamingmedia, gfuel, games.gg, unplayed: 16 Dec date, Hajin",
        "DETONATED (X), theclick, boostingfactory: Open 3 Slay Drop Crates for the camo",
        "codcentral, gamerant, mmoexp (built-in sources)",
        "Warzone Season 1 Reloaded patch notes (Steam News), bestloadout, ksgamingmedia: event live from 16 Dec (re-checked 18 Dec)"
      ],
      "unconfirmed": [
        "The official notes quoted by sites don't state the camo's \"Open 3 crates\" challenge; it comes from community sites and the in-game listing (12 Dec). Check the challenge in game.",
        "Which maps have Slay Drop: one site (theclick, 16 Dec) says all Core Battle Royale and Resurgence maps; the 16 Dec operation names only Hajin.",
        "No end date or start time has been published."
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
      "summary": "The SHRANSIT playlist is back in Multiplayer, with a holiday twist: a small-map rotation of Shipment, Shoot House and Transit 213. Good for fast kills and weapon XP while it lasts.",
      "notes": [
        "Returned in the 16 Dec playlist update, alongside Kill Block 24/7, Frontline, Snow Day, Face Off and 10v10 Moshpit.",
        "First added with the Season 1 refresh in early November. Infinity Ward hasn't said whether standalone Shipment 24/7 will return."
      ],
      "checked": "2026-12-18",
      "sources": [
        "Infinity Ward on X (16 Dec): \"SHRANSIT is back on the menu\", holiday twist",
        "happygamer, gamerant, opencritic: return on 16 Dec, playlist",
        "timesaver: the three maps in the rotation"
      ],
      "unconfirmed": [
        "What the \"holiday chaos\" twist is hasn't been described by any source (18 Dec).",
        "The three maps in the rotation (Shipment, Shoot House, Transit 213) come from one site only (timesaver, 18 Dec).",
        "The other playlists in the 16 Dec update are from one report (happygamer, 18 Dec).",
        "No end date has been announced."
      ]
    }
  ]
};
