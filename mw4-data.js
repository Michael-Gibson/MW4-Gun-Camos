 // =========================
// MW4 TRACKER DATA
// =========================
// Edit this file to add/rename weapons, rename camos, or fill in challenge text.
// The app logic lives in script.js and reads everything from window.MW4_TRACKER_DATA.
//
// HOW CAMO COLORS WORK
// Any camo with a `tier` key is a color milestone. When every camo up to and
// including that one is checked (in order), the gun in the left list turns that
// tier's color. A gun type header takes the LOWEST tier reached by all of its
// guns, so it only lights up once every gun in the class hits Gold (or higher).
// Tier colors are defined in styles.css under "TIER COLORS".

const gunTypes = [
    "ASSAULT RIFLES",
    "SMGS",
    "SHOTGUNS",
    "LMGS",
    "MARKSMAN RIFLES",
    "SNIPER RIFLES",
    "PISTOLS",
    "LAUNCHERS",
    "MELEE"
];

// VERIFY against your in-game list. MW4 launched with 33 weapons; this list has
// 37 names, so a few are probably seasonal / post-launch. Delete or rename freely.
// Progress is saved by weapon name, so renaming a gun resets that gun's checkboxes.
// In the in-game order (DMZ Gunsmith weapon list; checked 27 Nov 2026 from in-game
// screenshots of the Assault Rifle and Launcher lists plus 6 guides that follow the
// game's order). The order is fixed, not by unlock level, and Season 1 guns are added at
// the end of their class. JAK 12 and ZLR TALONHAWK (Season 1 Reloaded event weapons, 2 Dec 2026)
// are placed last for now (their in-game position isn't checked yet).
// Progress is saved by these names: to rename a gun, add it to weaponRenames below.
const weaponsByType = {
    "ASSAULT RIFLES": ["HAN 86", "M4", "HYEON BURST", "KASTOV 762", "PATRIOT XMR", "ODEN", "AXION", "CRONEN SQUALL", "CRONEN OSPREY"],
    "SMGS": ["ISO NIGHTSHADE", "VEL 46", "WZ.55 STRIGA", "PPSH-41", "X-58 NYX", "CSG-35"],
    "SHOTGUNS": ["REZI 12", "WARLORD", "JAK 12"],
    "LMGS": ["FINN LMG", "TYPE 73", "APOC-338"],
    "MARKSMAN RIFLES": ["MAR-9", "ORIS 8.6", "MOSIN-NAGANT"],
    "SNIPER RIFLES": ["KG-7 VULCAN", "ASTAROTH .57", "SIGNAL 50"], // "SIGNAL 50" vs "SIGNAL .50": sources split (verify)
    "PISTOLS": ["SANG 9MM", "KRAIT P68", ".50 GS", "MOJAVE .357"],
    "LAUNCHERS": ["PILA", "RPG-8", "JOKR", "PM-40 ANVIL"],
    "MELEE": ["FSS CARBON EDGE 1095", "ZLR TALONHAWK"]
};

// Guns renamed to match the game: old saved name -> new name. script.js moves saved
// progress (camos, DMZ loadout, weapon level) over to the new name once.
const weaponRenames = {
    "REZI-12": "REZI 12" // the game writes "Rezi 12" (27 Nov 2026)
};

// =========================
// MODES (tabs, in display order)
// =========================
// track    = the camo track every gun has (Military -> Special -> Gold ... Divergence)
// prestige = Weapon Prestige camos
// These are tracked per weapon. Mastery camos are account-wide and have their own
// MASTERY tab (see masteryModes below).
const modeOrder = ["track", "prestige"];

const modeLabels = {
    track: "CAMO TRACK",
    prestige: "PRESTIGE"
};

// Views for the per-gun toggle on the Camo Track tab.
const trackViews = {
    mp: "MULTIPLAYER",
    dmz: "DMZ",
    wz: "WARZONE"
};
// Shown when a camo's Warzone target hasn't been published yet
const WZ_NOT_PUBLISHED = "Warzone challenge not published yet";

// =========================
// CAMO TRACK (MP + DMZ + WARZONE)
// =========================
// Every camo has:
//   id        - what progress is saved under (don't change once you've started tracking)
//   modes     - which toggle views show it, e.g. ["mp", "dmz", "wz"]
//   challenge - { mp: "...", dmz: "...", wz: "..." } text for each view
//   unlock    - optional small note about when the challenge opens
//
// A camo listed in several modes is the same camo: check it in any view and it
// shows as done in all of them. Military, Special, and Gold..Divergence can all be earned
// in MP, DMZ or Warzone, so they are all shared. The views differ only in challenge text.
//
// Challenge text sources: Infinity Ward's MW4 progression blog (Han 86 example),
// Destructoid / codmunity / ConquestCapped camo guides (launch week, Oct 2026).
// Anything marked "(verify)" looked like a typo in the source - check it in game.

// Shorthand: both views get a "Get ..." sentence.
const ch = (mp, dmz) => ({ mp: `Get ${mp}`, dmz: `Get ${dmz}` });

// ---- MILITARY ----
// Military camos unlock by levelling the weapon (no kill challenge). Each one shows
// "Reach weapon level N" (the in-game wording).
// 0 = level not confirmed yet (that camo shows "Unlock level not confirmed yet").
// Sources (checked 27 Nov 2026): codmunity.gg weapon pages, warzoneloadout.games,
// upblazed.com, gamerant, mw4camo.com (ARs, patch 1.005.001), bosslobbies.com. Most guns:
// 4-6 sites agree.
// M4 Military 5-8 changed 27 Nov 2026 from 39/44/51/59 (the sites) to 44/51/59/64
// (codcentral.net in-game screenshots, countdown + 1); the owner confirmed all 8 in game (27 Nov 2026).
// Checked in game by the owner (27 Nov 2026): M4 Military 1 = 10 (matches the sites);
// CSG-35 all 8 = 11/15/19/23/27/31/35/39; Cronen Osprey all 8 = 12/19/25/33/40/48/55/63. Every site
// had both Season 1 guns wrong. (An earlier reading of CSG-35 Military 8 = 62 was replaced by 39.)
// HYEON BURST: all 8 confirmed in game by the owner (Military 8 = 62; 2 sites said 63).
//
// GAME ONLY SHOWS A COUNTDOWN? ("Earn 22 more weapon unlocks using the ...")
// That number counts from the gun's CURRENT weapon level, so:
//     unlock level = current weapon level + the number shown
// Instead of doing the math, use fromRemaining(currentLevel, [8 countdown numbers]).
// Put 0 for any camo with no countdown (already unlocked, or you didn't check it).
//     "FINN LMG": fromRemaining(31, [0, 0, 0, 0, 6, 11, 17, 22]),
// This works best when the gun is at a low level, before any camos have unlocked.
const fromRemaining = (currentLevel, remaining) =>
    remaining.map(n => (n ? currentLevel + n : 0));

const militaryLevels = {
    // ASSAULT RIFLES
    "HAN 86":               [10, 18, 25, 34, 42, 50, 57, 65],
    "M4":                   [10, 18, 26, 35, 44, 51, 59, 64],   // all 8 checked in game
    "KASTOV 762":           [10, 19, 27, 37, 45, 54, 61, 67],
    "AXION":                [10, 19, 26, 34, 41, 48, 55, 62],
    "CRONEN SQUALL":        [10, 17, 24, 31, 39, 45, 54, 60],
    "CRONEN OSPREY":        [12, 19, 25, 33, 40, 48, 55, 63],   // Season 1; all 8 checked in game
    "PATRIOT XMR":          [11, 20, 28, 36, 43, 52, 59, 66],
    "ODEN":                 [12, 21, 25, 33, 39, 46, 53, 59],
    "HYEON BURST":          [10, 17, 26, 32, 40, 49, 55, 62],   // all 8 checked in game
    // SMGS
    "WZ.55 STRIGA":         [12, 18, 23, 29, 36, 41, 47, 54],
    "X-58 NYX":             [9, 15, 20, 25, 29, 35, 42, 47],
    "CSG-35":               [11, 15, 19, 23, 27, 31, 35, 39],   // Season 1; all 8 checked in game
    "ISO NIGHTSHADE":       [12, 19, 25, 31, 38, 44, 50, 57],
    "PPSH-41":              [11, 17, 23, 31, 38, 44, 51, 57],
    "VEL 46":               [9, 15, 22, 28, 33, 40, 47, 54],
    // SHOTGUNS
    "REZI 12":              [11, 18, 26, 30, 38, 42, 47, 54],
    "JAK 12":               [10, 17, 24, 31, 38, 44, 51, 57],   // Season 1 Reloaded; max level 60. 6 sites agree (12 Dec 2026)
    "WARLORD":              [13, 19, 25, 30, 37, 43, 49, 55],
    // LMGS
    "FINN LMG":             [12, 18, 24, 31, 37, 42, 48, 53],
    "TYPE 73":              [12, 19, 26, 34, 41, 48, 55, 61],
    "APOC-338":             [9, 15, 22, 26, 33, 40, 44, 51],
    // MARKSMAN RIFLES
    "MAR-9":                [10, 19, 29, 38, 45, 52, 58, 69],
    "ORIS 8.6":             [11, 18, 27, 33, 42, 49, 55, 61],
    "MOSIN-NAGANT":         [10, 17, 25, 31, 38, 47, 55, 61],
    // SNIPER RIFLES
    "SIGNAL 50":            [10, 18, 28, 35, 43, 52, 57, 67],
    "KG-7 VULCAN":          [13, 22, 31, 38, 47, 54, 61, 69],
    "ASTAROTH .57":         [10, 15, 20, 26, 32, 37, 42, 48],
    // PISTOLS
    "SANG 9MM":             [9, 13, 17, 21, 25, 28, 31, 35],
    "KRAIT P68":            [10, 14, 18, 22, 25, 28, 32, 35],
    ".50 GS":               [10, 16, 22, 28, 32, 36, 40, 46],
    "MOJAVE .357":          [9, 13, 18, 22, 26, 30, 35, 40],
    // LAUNCHERS (all four share one ladder, as do most sites' launcher pages)
    "RPG-8":                [6, 11, 16, 21, 26, 31, 36, 41],
    "PILA":                 [6, 11, 16, 21, 26, 31, 36, 41],
    "JOKR":                 [6, 11, 16, 21, 26, 31, 36, 41],
    "PM-40 ANVIL":          [6, 11, 16, 21, 26, 31, 36, 41],
    // MELEE
    "FSS CARBON EDGE 1095": [6, 11, 16, 21, 26, 31, 36, 41],
    "ZLR TALONHAWK":        [6, 11, 16, 21, 26, 31, 36, 41]     // Season 1 Reloaded; max level 46. 4 sites incl. codcentral in-game text (12 Dec 2026)
};

const buildMilitary = (gun) => Array.from({ length: 8 }, (_, i) => {
    const level = (militaryLevels[gun] || [])[i];
    const text = level ? `Reach weapon level ${level}` : "Unlock level not confirmed yet (level up this weapon)";
    return {
        id: `mil${i + 1}`,
        name: `MILITARY ${i + 1}`,
        modes: ["mp", "dmz", "wz"],
        challenge: { mp: text, dmz: text, wz: text }, // weapon level counts in every mode
        level: level || 0, // weapon level that unlocks it (0 = unknown); used by the weapon level box
        levelUnsure: (levelsUnsure[gun] || []).includes(`mil${i + 1}`), // shown, but never locks the box
        section: "MILITARY"
    };
});

// ---- SPECIAL ----
// Weapon level that opens each Special camo, in the same order as specialCamos below.
// Each one shows "Opens at weapon level N" under the challenge.
// 0 = level not confirmed yet (that camo shows "Unlock level not confirmed yet").
// Sources (checked 27 Nov 2026):
//   Official (callofduty.com progression blog): HAN 86 and SANG 9MM.
//   Most guns: a community sheet (bosslobbies.com + mypandaplay.com, one origin) that
//   matches the official guns, cross-checked with codcentral.net in-game screenshots
//   (its "Earn N more weapon unlocks" countdowns were taken at level 1, so level = N + 1)
//   and upblazed.com.
//   Checked in game by the owner (27 Nov 2026): CRONEN OSPREY, CSG-35, KASTOV 762,
//   AXION, MOSIN-NAGANT, APOC-338, ORIS 8.6. The sheet was 1 too high on Mosin sp1 and on all
//   three APOC-338 and Oris 8.6 Specials, so sheet-only values can be off by one.
//   Confirmed by codcentral's in-game text (re-checked 12 Dec 2026): the four launchers and
//   FSS CARBON EDGE 1095 ("Reach Weapon Level 16 / 31 / 46", also their official max level),
//   and from "Earn N more" countdowns sp1 of WZ.55 STRIGA (20), ISO NIGHTSHADE (22),
//   KRAIT P68 (13) and MAR-9 (26, plus sp2 49).
//   Not cross-checked yet (verify in game if you can): ODEN (25 / 44 likely by one guide's
//   countdowns), MOJAVE .357 (max level 44; countdowns 15 / 29 / 43 = levels 16 / 30 / 44),
//   sp2/sp3 of WZ.55 STRIGA, ISO NIGHTSHADE and KRAIT P68, MAR-9 sp3.
//   Likely wrong (12 Dec 2026): FINN LMG sp3 60 is above its official max level 59, and the
//   .50 GS's official max is 37 (codcentral: Specials 13 / 25 / 37). Check in game.
//   Checked in game by the owner (12 Dec 2026): JAK 12 (12 / 21 / 30, which no site had: codcentral's
//   "Earn 20 / 40 / 60 more weapon unlocks" countdown doesn't follow level = N + 1 here) and
//   ZLR TALONHAWK (16 / 31 / 46, as codcentral's in-game text said).
const specialLevels = {
    // ASSAULT RIFLES
    "HAN 86":               [25, 46, 72],   // official
    "M4":                   [26, 51, 72],
    "KASTOV 762":           [23, 48, 68],   // checked in game
    "AXION":                [23, 45, 69],   // checked in game
    "CRONEN SQUALL":        [24, 45, 67],
    "CRONEN OSPREY":        [24, 49, 70],   // Season 1; checked in game
    "PATRIOT XMR":          [24, 49, 72],
    "ODEN":                 [25, 44, 65],
    "HYEON BURST":          [23, 46, 68],
    // SMGS
    "WZ.55 STRIGA":         [20, 41, 60],   // sp1 confirmed (codcentral countdown)
    "X-58 NYX":             [17, 35, 53],
    "CSG-35":               [16, 29, 43],   // Season 1; checked in game
    "ISO NIGHTSHADE":       [22, 44, 64],   // sp1 confirmed (codcentral countdown)
    "PPSH-41":              [20, 41, 62],
    "VEL 46":               [20, 40, 60],
    // SHOTGUNS
    "REZI 12":              [22, 42, 60],
    "JAK 12":               [12, 21, 30],   // checked in game (12 Dec 2026)
    "WARLORD":              [21, 41, 60],
    // LMGS
    "FINN LMG":             [18, 39, 60],   // sp3 60 > official max 59: likely wrong, check in game
    "TYPE 73":              [23, 45, 65],
    "APOC-338":             [14, 35, 55],   // checked in game (the sheet said 15/36/56)
    // MARKSMAN RIFLES
    "MAR-9":                [26, 49, 73],   // sp1 + sp2 confirmed (codcentral countdowns)
    "ORIS 8.6":             [26, 48, 69],   // checked in game (the sheet said 27/49/70)
    "MOSIN-NAGANT":         [24, 46, 68],   // checked in game (the sheet said 25 for sp1)
    // SNIPER RIFLES
    "SIGNAL 50":            [28, 52, 74],
    "KG-7 VULCAN":          [22, 47, 75],
    "ASTAROTH .57":         [20, 37, 54],
    // PISTOLS
    "SANG 9MM":             [13, 25, 38],   // official
    "KRAIT P68":            [13, 25, 38],   // sp1 confirmed (codcentral countdown)
    ".50 GS":               [18, 34, 50],   // official max is 37: likely 13/25/37 (codcentral), check in game
    "MOJAVE .357":          [16, 30, 44],
    // LAUNCHERS (confirmed: codcentral's in-game text + official max 46)
    "RPG-8":                [16, 31, 46],
    "PILA":                 [16, 31, 46],
    "JOKR":                 [16, 31, 46],
    "PM-40 ANVIL":          [16, 31, 46],
    // MELEE
    "FSS CARBON EDGE 1095": [16, 31, 46],   // confirmed (codcentral's in-game text)
    "ZLR TALONHAWK":        [16, 31, 46]    // checked in game (12 Dec 2026); same ladder as the FSS
};

// Camos whose level above is likely wrong: the app still shows the level but doesn't lock the box on it,
// or Gold could never open (the FINN's Special 3 is at 60 with a max level of 59; the .50 GS's max is 37,
// but its lists run to 46 and 50). Take a gun out once its levels are checked in game.
const levelsUnsure = {
    "FINN LMG": ["sp3"],
    ".50 GS": ["mil1", "mil2", "mil3", "mil4", "mil5", "mil6", "mil7", "mil8", "sp1", "sp2", "sp3"]
};

// Three weapon-specific camos per gun, in in-game order.
// [name, challenge]
const specialCamos = {
    // ASSAULT RIFLES
    "HAN 86": [
        ["SMOKE", ch("20 mounted player kills", "75 mounted enemy kills")],
        ["STORMWAVE", ch("50 player kills while using a suppressor", "125 enemy kills while using a suppressor")],
        ["RED", ch("3 player kills without dying 15 times", "3 enemy kills without taking damage 50 times")]
    ],
    "M4": [
        ["MYRIAD", ch("20 point blank kills", "75 point blank kills")],
        ["NIGHT OPS", ch("20 mounted kills", "75 mounted kills")],
        ["GREEN", ch("25 kills from behind", "100 kills from behind")]
    ],
    "KASTOV 762": [
        ["SAMNIM", ch("3 kills without dying 10 times", "5 kills without taking damage 25 times")], // MP 3 kills: codmunity, gamerant, upblazed (12 Dec 2026)
        ["RASTER AUX", ch("20 longshot kills", "75 longshot kills")],
        ["YELLOW", ch("30 hipfire kills", "100 hipfire kills")]
    ],
    "AXION": [
        ["SPLINTER ROCK", ch("20 longshot kills", "75 longshot kills")],
        ["SUNSET TROPIC", ch("25 kills with the Miri 40mm Grenade Launcher", "75 kills with the Miri 40mm Grenade Launcher")],
        ["CYAN", ch("2 kills without reloading 25 times", "2 kills without reloading 50 times")]
    ],
    "CRONEN SQUALL": [
        ["ONI", ch("20 point blank kills", "75 point blank kills")],
        ["URBAN SMOKE", ch("20 mounted kills", "75 mounted kills")],
        ["OPTICAL REVERB", ch("3 kills without dying 15 times", "3 enemy kills without taking damage 50 times")]
    ],
    // Season 1 DLC weapon (Battle Pass, free tier). Source: bosslobbies.gg + codcentral.net (Nov 2026).
    "CRONEN OSPREY": [
        ["IN THE WEEDS", ch("20 hipfire kills", "75 hipfire kills")],
        ["DARK ICHOR", ch("50 kills while ADS", "125 kills while ADS")],
        ["CHAINED", ch("2 kills without reloading 25 times", "2 kills without reloading 100 times")]
    ],
    "PATRIOT XMR": [
        ["DUNE SEA", ch("20 hipfire kills", "75 hipfire kills")],
        ["SCORCH", ch("50 kills while using a suppressor", "125 kills while using a suppressor")],
        ["DISPERSE", ch("30 longshot kills", "100 longshot kills")]
    ],
    "ODEN": [
        ["DARK MOSS", ch("25 kills with the Miri 40mm Grenade Launcher", "75 kills with the Miri 40mm Grenade Launcher")],
        ["SHALE", ch("2 kills without reloading 10 times", "2 kills without reloading 30 times")],
        ["HOT ROD", ch("100 kills while ADS", "250 kills while ADS")]
    ],
    "HYEON BURST": [
        ["PONDEROSA", ch("2 kills without reloading 10 times", "2 kills without reloading 30 times")],
        ["RED RAIN", ch("20 longshot kills", "75 longshot kills")],
        ["KITTY KAOS", ch("100 kills while using a suppressor", "250 kills while using a suppressor")]
    ],
    // SMGS
    "WZ.55 STRIGA": [
        ["STELLATION", ch("50 kills while using a suppressor", "125 kills while using a suppressor")],
        ["RATTLESNAKE", ch("20 kills while jumping", "50 kills while jumping")],
        ["DARK TAN", ch("40 point blank kills", "100 point blank kills")]
    ],
    "X-58 NYX": [
        ["SNIPER VEIL", ch("20 kills while moving", "75 kills while moving")],
        ["CARBONATED", ch("20 longshot kills", "75 longshot kills")],
        ["LIME", ch("40 headshot kills", "100 headshot kills")]
    ],
    // Season 1 DLC weapon (Battle Pass, free tier). Source: bosslobbies.gg + metaradar.gg + codcentral.net (Nov 2026).
    "CSG-35": [
        ["POLYHEDRON", ch("3 player kills without dying 20 times", "3 enemy kills without taking damage 30 times")],
        ["RIND", ch("50 kills while using a suppressor", "125 kills while using a suppressor")],
        ["BLACK GRIP", ch("50 kills while moving", "100 kills while moving")]
    ],
    "ISO NIGHTSHADE": [
        ["ASPHALT", ch("50 kills while ADS", "125 kills while ADS")],
        ["BLACK TOPO", ch("10 double kills", "30 double kills")],
        ["BROWN", ch("3 kills without dying 15 times", "3 kills without taking damage 50 times")]
    ],
    "PPSH-41": [
        ["BLACKWELL", ch("10 double kills", "30 double kills")],
        ["IRON", ch("20 longshot kills", "75 longshot kills")],
        ["CURRENTS", ch("100 kills while ADS", "250 kills while ADS")]
    ],
    "VEL 46": [
        ["JUNGLE SHADOW", ch("50 kills while ADS", "125 kills while ADS")],
        ["GHAST", ch("20 kills while prone", "100 kills while prone")],
        ["GUNMETAL", ch("20 headshots", "75 headshots")]
    ],
    // SHOTGUNS
    "REZI 12": [
        ["STRUCK OIL", ch("20 point blank kills", "75 point blank kills")],
        ["BRUSHSTROKE", ch("10 longshot kills", "50 longshot kills")],
        ["WHITE PINE", ch("40 kills while jumping", "100 kills while jumping")]
    ],
    // Season 1 Reloaded event weapon (War on Christmas Event Pass, 2 Dec 2026). Sources (12 Dec 2026):
    // codmunity, codcentral (in-game DMZ text), gamerant, gamelevate, timesaver, warzoneloadout.
    // LOWTAC checked in game by the owner (12 Dec 2026): MP 40 sliding kills (the official guide written
    // before release said 50), DMZ "100 enemy kills while jumping" (3 sites said sliding).
    "JAK 12": [
        ["LANDFALL", ch("20 kills while jumping", "75 kills while jumping")],
        ["HIGH WOODS", ch("30 kills while not moving", "150 kills while not moving")],
        ["LOWTAC", ch("40 kills while sliding", "100 kills while jumping")]
    ],
    "WARLORD": [
        ["REDSHIFT", ch("20 kills while moving", "75 kills while moving")],
        ["CORRUPTED CLAY", ch("10 double kills", "30 double kills")],
        ["MAGMA IRE", ch("50 kills while prone", "125 kills while prone")]
    ],
    // LMGS
    "FINN LMG": [
        ["DESERT TACTICS", ch("20 point blank kills", "75 point blank kills")],
        ["GREEN TIGER", ch("2 kills without reloading 10 times", "2 kills without reloading 30 times")],
        ["THUNDERHEAD", ch("30 longshot kills", "100 longshot kills")]
    ],
    // In-game order (6 sites agree). Before 27 Nov 2026 this was Outcrop, Foxtrail, Ash Pine;
    // script.js moves saved ticks over (camoOrder 2).
    "TYPE 73": [
        ["ASH PINE", ch("20 mounted kills", "75 mounted kills")],
        ["OUTCROP", ch("10 double kills", "30 double kills")],
        ["FOXTRAIL", ch("40 headshots", "100 headshots")]
    ],
    "APOC-338": [
        ["PHANTOM FLUX", ch("20 hipfire kills", "75 hipfire kills")],
        ["MINERAL", ch("20 longshot kills", "75 longshot kills")],
        ["TIGER SWIPE", ch("100 kills while prone", "250 kills while prone")]
    ],
    // MARKSMAN RIFLES
    "MAR-9": [
        ["MANGROVE", ch("20 mounted kills", "75 mounted kills")],
        ["FUNGAL GRID", ch("25 kills while crouched", "75 kills while crouched")],
        ["WHITE", ch("30 longshot kills", "100 longshot kills")]
    ],
    "ORIS 8.6": [
        ["HIBISCUS", ch("10 quickscope kills", "50 quickscope kills")],
        ["FIRE TOPO", ch("20 double kills", "50 double kills")],
        ["DEEP SPACE", ch("3 kills without dying 15 times", "3 kills without taking damage 50 times")]
    ],
    "MOSIN-NAGANT": [
        ["ICE SHEER", ch("25 headshots", "75 headshots")],
        ["FRACTAL SNOW", ch("2 kills without reloading 10 times", "2 kills without reloading 30 times")],
        ["STICKER SHOCK", ch("100 kills while focused", "250 kills while focused")]
    ],
    // SNIPER RIFLES
    "SIGNAL 50": [
        ["ANACONDA", ch("2 kills within 5 seconds 10 times", "2 kills within 5 seconds 25 times")],
        ["RIPPLEWAVE", ch("20 quickscope kills", "30 quickscope kills")],
        ["SUNBURN", ch("40 longshot kills", "100 longshot kills")]
    ],
    "KG-7 VULCAN": [
        ["TREELINE", ch("10 hipfire kills", "25 hipfire kills")],
        ["SPIDERSILK", ch("20 headshots", "75 headshots")],
        ["TENSION", ch("2 kills without taking damage 20 times", "2 kills without taking damage 30 times")]
    ],
    "ASTAROTH .57": [
        ["DRY BRUSH", ch("3 kills without dying 10 times", "3 kills without taking damage 25 times")],
        ["BACKCOUNTRY", ch("20 mounted kills", "75 mounted kills")],
        ["DREAD PLAGUE", ch("2 kills within 5 seconds 20 times", "2 kills within 5 seconds 50 times")]
    ],
    // PISTOLS
    "SANG 9MM": [
        ["AUTUMN", ch("25 kills while ADS", "75 kills while ADS")],
        ["SNAKESKIN", ch("3 kills without dying 5 times", "3 kills without taking damage 15 times")],
        ["SPACE TIME", ch("50 kills while using akimbo", "125 kills while using akimbo")]
    ],
    "KRAIT P68": [
        ["OFF GRID", ch("15 kills while ledge hanging", "50 kills while ledge hanging")],
        ["URBAN FLAMINGO", ch("15 point blank kills", "50 point blank kills")],
        ["SMOKESCREEN", ch("50 kills while using a suppressor", "125 kills while using a suppressor")]
    ],
    ".50 GS": [
        ["FROSTED", ch("20 headshot kills", "75 headshot kills")],
        ["SPLATTER OPS", ch("7 double kills", "20 double kills")],
        ["RED TIGER", ch("30 point blank kills", "75 point blank kills")]
    ],
    "MOJAVE .357": [
        ["MIAMI", ch("15 one shot kills", "50 one shot kills")],
        ["WALLPAPER", ch("2 kills without reloading 10 times", "2 kills without reloading 20 times")],
        ["GARLAND", ch("30 point blank kills", "75 point blank kills")]
    ],
    // LAUNCHERS
    "RPG-8": [
        ["DIGI BARK", ch("10 kills while prone", "25 kills while prone")],
        ["STONE BITS", ch("10 longshot kills", "25 longshot kills")],
        ["BUBBLEGUM OPS", { mp: "Destroy 30 killstreaks or vehicles", dmz: "Destroy 50 killstreaks or vehicles" }]
    ],
    "PILA": [
        ["FRONTIER", ch("10 direct shot kills", "25 direct shot kills")],
        ["SANDWASH", ch("5 double kills", "100 double kills")],
        ["DIGITAL FALL", { mp: "Destroy 30 killstreaks or vehicles", dmz: "Destroy 50 killstreaks or vehicles" }]
    ],
    "JOKR": [
        ["THICKET", ch("5 double kills", "15 double kills")],
        ["TECTONIC", ch("10 longshot kills", "25 longshot kills")],
        ["BLUE TIGER", { mp: "Destroy 30 killstreaks or vehicles", dmz: "Destroy 50 killstreaks or vehicles" }]
    ],
    "PM-40 ANVIL": [
        ["NIGHT SNOW", ch("25 direct shot kills", "25 direct shot kills")],
        ["RECURSIVE", ch("2 kills without reloading 5 times", "2 kills without reloading 20 times")],
        ["URBAN STANDARD", ch("40 kills while moving", "100 kills while moving")]
    ],
    // MELEE
    "FSS CARBON EDGE 1095": [
        ["RASTER LITE", ch("25 kills while jumping", "100 kills while jumping")],
        ["STOCKPILE", ch("25 kills with a heavy melee finisher", "75 kills with a heavy melee finisher")],
        ["DEATHBED", ch("2 kills within 5 seconds 25 times", "2 kills within 5 seconds 50 times")]
    ],
    // Season 1 Reloaded event weapon (War on Christmas Event Pass, 2 Dec 2026). Sources (12 Dec 2026):
    // codmunity, codcentral (in-game DMZ text), gamerant, warzoneloadout. PEAT MP: 25, checked in game by
    // the owner (12 Dec 2026); the official guide written before release said 30.
    "ZLR TALONHAWK": [
        ["CHEMICAL REMIX", ch("25 kills while jumping", "100 kills while jumping")],
        ["PEAT", ch("25 kills with a heavy melee finisher", "75 kills with a heavy melee finisher")],
        ["REEF WASH", ch("2 kills within 5 seconds 25 times", "2 kills within 5 seconds 50 times")]
    ]
};

// ---- WARZONE challenge text for the Special camos (same order as specialCamos) ----
// MW4 weapons came to Warzone in Season 1 (6 Nov 2026). Camo progress is shared with
// every other mode ("Camo unlocks will be shared between Warzone and all other modes",
// Season 1 patch notes), so these are the same camos with Warzone targets.
// Sources (checked 27 Nov 2026): codmunity.gg weapon pages, gamerant mastery checklist,
// bosslobbies.com weapon pages; all three agree unless noted. "Silencer" in the sources
// is written "suppressor" here to match the MP/DMZ text. "" = not published yet.
const specialWarzone = {
    // ASSAULT RIFLES
    "HAN 86": ["10 mounted kills against players", "25 player kills while using a suppressor", "3 player kills without dying 8 times"],
    "M4": ["10 point blank kills against players", "10 mounted kills against players", "15 kills from behind players"],
    "KASTOV 762": ["3 kills without dying 5 times", "10 longshot kills against players", "15 hipfire kills against players"],
    "AXION": ["10 longshot kills against players", "10 player kills with the Miri 40mm Grenade Launcher", "2 kills without reloading 15 times against players"],
    "CRONEN SQUALL": ["10 point blank kills against players", "10 mounted kills against players", "3 kills without dying 10 times against players"],
    "CRONEN OSPREY": ["10 hipfire kills against players", "30 kills while ADS against players", "2 kills without reloading 20 times against players"],
    "PATRIOT XMR": ["10 hipfire kills against players", "25 player kills while using a suppressor", "15 longshot kills against players"],
    "ODEN": ["15 player kills with the Miri 40mm Grenade Launcher", "2 kills without reloading 5 times against players", "45 kills while ADS against players"],
    "HYEON BURST": ["2 kills without reloading 5 times against players", "10 longshot kills against players", "45 player kills while using a suppressor"],
    // SMGS
    "WZ.55 STRIGA": ["25 player kills while using a suppressor", "10 player kills while jumping", "20 point blank kills against players"],
    "X-58 NYX": ["10 player kills while moving", "10 longshot kills against players", "20 headshot kills against players"],
    "CSG-35": ["3 player kills without dying 5 times", "30 player kills while using a suppressor", "20 player kills while moving"],
    // ISO NIGHTSHADE Brown: all 3 sites say longshots in Warzone (MP/DMZ are "kills without dying"); check in game
    "ISO NIGHTSHADE": ["25 player kills while ADS", "2 kills within 10 seconds 5 times", "10 longshot kills against players"],
    "PPSH-41": ["2 kills within 10 seconds 5 times", "10 longshot kills against players", "45 player kills while ADS"],
    "VEL 46": ["25 player kills while ADS", "10 player kills while prone", "10 headshots against players"],
    // SHOTGUNS
    "REZI 12": ["10 point blank kills against players", "5 longshot kills against players", "20 player kills while jumping"],
    // JAK 12 LOWTAC: 3 sites say sliding, codmunity says jumping (DMZ is "jumping" in game, so Warzone may be too)
    "JAK 12": ["15 player kills while jumping", "15 kills while not moving against players", "20 player kills while sliding (one site says jumping)"],
    "WARLORD": ["10 player kills while moving", "2 kills within 10 seconds 5 times", "25 player kills while prone"],
    // LMGS
    // FINN LMG Green Tiger: "without reloading" on codmunity, bosslobbies and metaradar (12 Dec 2026); gamerant's "2 kills within 10 seconds" looks like a paste error
    "FINN LMG": ["10 point blank kills against players", "2 kills without reloading 5 times against players", "15 longshot kills against players"],
    "TYPE 73": ["10 mounted kills against players", "2 kills within 10 seconds 5 times", "20 headshot kills against players"],
    "APOC-338": ["10 hipfire kills against players", "10 longshot kills against players", "45 player kills while prone"],
    // MARKSMAN RIFLES (MAR-9: bosslobbies, metaradar, gamerant; codmunity has no camo section)
    "MAR-9": ["10 mounted kills against players", "15 player kills while crouched", "15 longshot kills against players"],
    "ORIS 8.6": ["5 quickscope kills against players", "2 player kills within 10 seconds 10 times", "3 kills without dying 10 times against players"],
    "MOSIN-NAGANT": ["15 headshots against players", "2 player kills without reloading 5 times", "45 player kills while focused"],
    // SNIPER RIFLES
    "SIGNAL 50": ["2 player kills within 5 seconds 5 times", "10 quickscope kills against players", "20 longshot kills against players"],
    "KG-7 VULCAN": ["5 hipfire kills against players", "10 headshot kills against players", "2 player kills without taking damage 10 times"],
    "ASTAROTH .57": ["3 player kills without dying 5 times", "10 mounted kills against players", "2 player kills within 5 seconds 10 times"],
    // PISTOLS
    "SANG 9MM": ["15 player kills while ADS", "3 player kills without dying 3 times", "25 player kills while using Akimbo"],
    "KRAIT P68": ["10 sliding kills", "10 point blank kills against players", "25 player kills while using a suppressor"],
    ".50 GS": ["10 headshot kills against players", "2 kills within 10 seconds 5 times", "15 point blank kills against players"],
    "MOJAVE .357": ["10 player kills without taking damage from the target", "2 player kills without reloading 5 times", "15 point blank kills against players"],
    // LAUNCHERS (5 sites incl. timesaver)
    "RPG-8": ["5 player kills while prone", "5 longshot kills against players", "DESTROY:15 killstreaks or enemy vehicles"],
    "PILA": ["5 direct shot kills against players", "2 kills within 10 seconds 3 times", "DESTROY:15 killstreaks or enemy vehicles"],
    "JOKR": ["2 kills within 10 seconds 3 times", "5 longshot kills against players", "DESTROY:15 killstreaks or vehicles"],
    "PM-40 ANVIL": ["10 direct shot kills against players", "2 kills without reloading 3 times against players", "20 player kills while moving"],
    // MELEE
    "FSS CARBON EDGE 1095": ["15 player kills while jumping", "15 player kills using the heavy melee finisher", "2 kills within 5 seconds 15 times against players"],
    "ZLR TALONHAWK": ["15 player kills while jumping", "15 player kills using the heavy melee finisher", "2 kills within 5 seconds 15 times against players"] // codmunity + gamerant
};
// "DESTROY:..." = a Destroy challenge (shown as "Destroy ..." instead of "Get ...")
const wzText = (t) => (t.startsWith("DESTROY:") ? `Destroy ${t.slice(8)}` : `Get ${t}`);

// ---- WARZONE challenge text for the Completionist camos, per class ----
// Unlock rules are the same as MP/DMZ. Gold is "8 player kills in a single match" for
// every class (launchers too). Divergence has no Warzone challenge (account-wide unlock).
// Sources (27 Nov 2026): codmunity, bosslobbies, gamerant, metaradar (+ timesaver for
// launchers); 3-5 agree on each. Pistol Harmonic Break: 20 on 6 sources incl. skipgrind (re-checked
// 12 Dec 2026); gamerant alone says 10.
const classWarzone = {
    "ASSAULT RIFLES":  { platinum: "25 headshots against players", harmonic: "2 player kills within 10 seconds 15 times" },
    "SMGS":            { platinum: "15 player kills from behind", harmonic: "25 hipfire kills against players" },
    "SHOTGUNS":        { platinum: "25 hipfire kills against players", harmonic: "2 player kills without reloading 15 times" },
    "LMGS":            { platinum: "3 player kills without dying 10 times", harmonic: "2 player kills without releasing the trigger 15 times" },
    "MARKSMAN RIFLES": { platinum: "35 player kills while prone", harmonic: "45 player kills without taking damage from the target" },
    "SNIPER RIFLES":   { platinum: "35 player kills while prone", harmonic: "35 one shot kills against players" },
    "PISTOLS":         { platinum: "10 player kills from behind", harmonic: "20 hipfire kills against players" },
    "LAUNCHERS":       { platinum: "2 player kills without taking damage 8 times", harmonic: "10 player kills in a match 5 times" },
    "MELEE":           { platinum: "3 kills without dying 10 times against players", harmonic: "15 player kills from behind" }
};

const buildSpecial = (gun) => Array.from({ length: 3 }, (_, i) => {
    const [name, challenge] = (specialCamos[gun] || [])[i] || [];
    const level = (specialLevels[gun] || [])[i];
    const wz = (specialWarzone[gun] || [])[i];
    return {
        id: `sp${i + 1}`,
        name: name || `SPECIAL ${i + 1}`,
        modes: ["mp", "dmz", "wz"],
        challenge: { ...(challenge || { mp: "", dmz: "" }), wz: wz ? wzText(wz) : (name ? WZ_NOT_PUBLISHED : "") },
        unlock: !name ? "Not published yet for this weapon"
            : level ? `Opens at weapon level ${level}` : "Unlock level not confirmed yet",
        level: (name && level) || 0, // weapon level that opens it (0 = unknown)
        levelUnsure: (levelsUnsure[gun] || []).includes(`sp${i + 1}`), // shown, but never locks the box
        section: "SPECIAL"
    };
});

// ---- COMPLETIONIST (Gold -> Platinum -> Harmonic Break -> Divergence) ----
// Gold is the same for every gun (launchers need fewer in DMZ).
// Platinum and Harmonic Break challenges depend on the weapon class.
//
// UNLOCK RULES (in-game wording via codcentral.net, 10 Nov 2026; 6+ guides agree):
//   Gold           - per weapon: after its 8 Military and 3 Special camos.
//   Platinum       - "Complete N Gold Camo Challenges using <class>": goldNeeded below.
//                    N is the launch count and did NOT go up when Season 1 added the
//                    Cronen Osprey (AR) and CSG-35 (SMG), so any 8 of the 9 ARs will do.
//   Harmonic Break - "Complete 33 Platinum Camo Challenges": account-wide, any weapons.
//   Divergence     - ONE account-wide camo, awarded for 33 Harmonic Break challenges; it
//                    unlocks on every weapon at once (see masteryGate below).
//                    The tracker (the owner's rule, 13 Dec 2026) shows it on a weapon only once
//                    that weapon has Harmonic Break and at least 33 weapons have Harmonic Break:
//                    automatic, no box to tick.
// Whether Season 1 guns count toward the 33s isn't officially confirmed (guides say they
// can stand in); the app counts every weapon listed.
const platinumNeededForHarmonic = 33;
const harmonicNeededForDivergence = 33;

const classLabels = {
    "ASSAULT RIFLES": "Assault Rifle",
    "SMGS": "SMG",
    "SHOTGUNS": "Shotgun",
    "LMGS": "LMG",
    "MARKSMAN RIFLES": "Marksman Rifle",
    "SNIPER RIFLES": "Sniper Rifle",
    "PISTOLS": "Pistol",
    "LAUNCHERS": "Launcher",
    "MELEE": "Melee"
};

const classChallenges = {
    "ASSAULT RIFLES": {
        goldNeeded: 8,
        platinum: ch("50 headshots against players", "100 headshots against enemies"),
        harmonic: ch("25 double kills against players", "50 double kills against enemies")
    },
    "SMGS": {
        goldNeeded: 5,
        platinum: ch("25 player kills from behind", "75 enemy kills from behind"),
        harmonic: ch("50 hipfire kills against players", "100 hipfire kills against enemies")
    },
    "SHOTGUNS": {
        goldNeeded: 2,
        platinum: ch("50 hipfire kills against players", "125 hipfire kills against enemies"),
        harmonic: ch("2 player kills without reloading 25 times", "2 enemy kills without reloading 50 times")
    },
    "LMGS": {
        goldNeeded: 3,
        platinum: ch("3 player kills without dying 15 times", "3 enemy kills without taking damage 50 times"),
        harmonic: ch("2 player kills without releasing the trigger 25 times", "2 enemy kills without releasing the trigger 75 times")
    },
    "MARKSMAN RIFLES": {
        goldNeeded: 3,
        platinum: ch("75 player kills while prone", "150 enemy kills while prone"),
        harmonic: ch("75 one shot kills against players", "150 one shot kills against enemies")
    },
    "SNIPER RIFLES": {
        goldNeeded: 3,
        platinum: ch("75 player kills while prone", "150 enemy kills while prone"),
        harmonic: ch("75 one shot kills against players", "150 one shot kills against enemies")
    },
    "PISTOLS": {
        goldNeeded: 4,
        platinum: ch("20 player kills from behind", "75 enemy kills from behind"),
        harmonic: ch("40 hipfire kills against players", "100 hipfire kills against enemies")
    },
    "LAUNCHERS": {
        goldNeeded: 4,
        platinum: ch("2 player kills without taking damage 15 times", "2 enemy kills without taking damage 50 times"),
        harmonic: ch("10 player kills in a single match 7 times", "10 enemy kills in a single match 15 times")
    },
    "MELEE": {
        goldNeeded: 1,
        platinum: ch("3 player kills without dying 15 times", "3 enemy kills without taking damage 50 times"),
        harmonic: ch("25 player kills from behind", "75 enemy kills from behind")
    }
};

// Per-gun exceptions to the class text above: only the modes that differ.
// SIGNAL 50 DMZ: 200 / 200 on codcentral, codmunity, metaradar and upblazed (bosslobbies says 150);
// the KG-7 VULCAN and ASTAROTH .57 stay at 150 (codcentral, upblazed). Checked 12 Dec 2026.
const gunCompletionist = {
    "SIGNAL 50": {
        platinum: { dmz: "Get 200 enemy kills while prone" },
        harmonic: { dmz: "Get 200 one shot kills against enemies" }
    }
};

const buildCompletionist = (type, gun) => {
    const label = classLabels[type] || "class";
    const over = gunCompletionist[gun] || {};
    const c = classChallenges[type] || {};
    const empty = { mp: "", dmz: "" };
    const goldNeeded = c.goldNeeded || 0;
    const wz = { gold: "8 player kills in a single match", ...(classWarzone[type] || {}) }; // Warzone text (no "Get")
    const withWz = (text, wzText) => ({ ...text, wz: wzText ? `Get ${wzText}` : WZ_NOT_PUBLISHED });
    const divergence = `Earned once for your account after ${harmonicNeededForDivergence} Harmonic Break challenges. Shown here once this weapon has Harmonic Break and at least ${harmonicNeededForDivergence} weapons do`;
    // gate = what the app counts for the live "LOCKED / OPEN" line under each camo. The box can't be
    // ticked until its gate is open (script.js, lockedWhy).
    return [
        {
            id: "gold", name: "GOLD", tier: "gold",
            challenge: withWz(ch("15 player kills in a single match",
                type === "LAUNCHERS" ? "50 enemy kills in a single DMZ match" : "100 enemy kills in a single DMZ match"), wz.gold),
            unlock: "Opens after all 8 Military and 3 Special camos on this weapon",
            gate: { kind: "weapon" }
        },
        {
            id: "platinum", name: "PLATINUM", tier: "platinum",
            challenge: withWz({ ...(c.platinum || empty), ...(over.platinum || {}) }, wz.platinum),
            unlock: goldNeeded === 1 ? "Opens after this weapon's Gold camo"
                : `Opens after ${goldNeeded} Gold camos on ${label} weapons, including this one`,
            gate: { kind: "classGold", need: goldNeeded, label }
        },
        {
            id: "harmonic", name: "HARMONIC BREAK", tier: "harmonic",
            challenge: withWz({ ...(c.harmonic || empty), ...(over.harmonic || {}) }, wz.harmonic),
            unlock: `Opens after ${platinumNeededForHarmonic} Platinum camos on any weapons, including this one`,
            gate: { kind: "platinumTotal", need: platinumNeededForHarmonic }
        },
        {
            // Automatic (no box to tick): this weapon's Harmonic Break + 33 Harmonic Breaks in total
            id: "divergence", name: "DIVERGENCE", tier: "divergence",
            challenge: { mp: divergence, dmz: divergence, wz: divergence },
            unlock: "Automatic: fills in by itself, no box to tick",
            account: true,
            gate: { kind: "harmonicTotal", need: harmonicNeededForDivergence }
        }
    ].map(camo => ({ ...camo, modes: ["mp", "dmz", "wz"], section: "COMPLETIONIST" }));
};

const buildTrack = (gun, type) => [
    ...buildMilitary(gun),
    ...buildSpecial(gun),
    ...buildCompletionist(type, gun)
];

// =========================
// MASTERY CAMOS (account-wide: MASTERY tab)
// =========================
// Mastery is tracked once for your account, not per weapon: any weapon counts toward
// the challenge, and each camo unlocks on every weapon at once. Divergence (earned once,
// for 33 Harmonic Break challenges) opens the first camo in every mode; after that each
// camo needs the one before it in the same mode.
//   id        - what progress is saved under (don't change once you've started tracking)
//   challenge - the in-game challenge
//   target    - the number to reach (the app shows a progress counter toward it)
//   unit      - what's being counted ("times", "kills")
// Sources (Nov 2026): xboosty.com (updated 19 Nov), unplayed.gg (24 Nov), neuralboost.gg
// (22 Nov), timesaver.gg (Warzone, citing Activision's 2 Nov reveal).
const masteryGate = {
    name: "DIVERGENCE",
    harmonicNeeded: 33,
    text: "Earned once for your account by completing 33 Harmonic Break challenges. It opens the first Mastery camo in every mode."
};

const masteryModes = [
    {
        id: "mp",
        label: "MULTIPLAYER",
        camos: [
            { id: "mercurial-drift", name: "MERCURIAL DRIFT", challenge: "Get 10 kills in a match 250 times", target: 250, unit: "times", tier: "m1" },
            { id: "polyatomic-reforged", name: "POLYATOMIC REFORGED", challenge: "Get 3 kills without taking damage 300 times", target: 300, unit: "times", tier: "m2" },
            { id: "orion-reforged", name: "ORION REFORGED", challenge: "Get 5 kills without dying 500 times", target: 500, unit: "times", tier: "m3" }
        ]
    },
    {
        id: "dmz",
        label: "DMZ",
        camos: [
            { id: "chiral", name: "CHIRAL", challenge: "Get 2,500 kills on Tier 3+ enemies", target: 2500, unit: "kills", tier: "m1" },
            { id: "ripple-tide", name: "RIPPLE TIDE", challenge: "Extract 2 Lieutenant dog tags in a single deployment 50 times", target: 50, unit: "times", tier: "m2" },
            { id: "helio", name: "HELIO", challenge: "Get 25,000 kills with Legendary weapons on a max-level Operator", target: 25000, unit: "kills", tier: "m3" }
        ]
    },
    {
        id: "wz",
        label: "WARZONE",
        camos: [
            { id: "parallax", name: "PARALLAX", challenge: "Get 5 kills in a match 300 times", target: 300, unit: "times", tier: "m1" },
            { id: "damascus-reforged", name: "DAMASCUS REFORGED", challenge: "Get 2 kills without plating 200 times", target: 200, unit: "times", tier: "m2" },
            { id: "empyros", name: "EMPYROS", challenge: "Finish top 5 with at least 6 kills 75 times", target: 75, unit: "times", tier: "m3" }
        ]
    }
];

// =========================
// PRESTIGE CAMOS (per weapon)
// =========================
// WEAPON PRESTIGE (official progression blog, 19 Oct 2026; ~8 guides agree):
//   - Each gun can be prestiged ONCE, after reaching its max level. Its level restarts at 1.
//   - Reaching max level again in Prestige 1 moves the gun into Prestige Master
//     automatically. The level carries on counting from there, past the last reward at 250.
//   - A prestiged gun has passed every Military level, so all Military camos are done.
// `req` is what the WEAPON LEVEL menu checks: stage 1 = Prestige 1, stage 2 = Prestige Master,
// plus an optional Prestige Master level. Positions are the saved keys: don't reorder.
// `look` is the picture the box gets once earned: camo-swatches/<look>.svg (tools/make-pyroclast-looks.js).
// Scatter: 150 (official blog, codcentral in-game text, 7 guides); codmunity's 160 is wrong.
const modeCamos = {
    prestige: [
        { name: "PYROCLAST", challenge: "Reach Weapon Prestige 1", req: { stage: 1 }, tier: "p1", look: "pyroclast" },
        { name: "PYROCLAST TERMINUS", challenge: "Reach Weapon Prestige 1 Max Level (this moves the gun into Prestige Master)", req: { stage: 2 }, tier: "p2", look: "pyroclast-terminus" },
        { name: "PYROCLAST SCATTER", challenge: "Reach Weapon Prestige Master Level 150", req: { stage: 2, level: 150 }, tier: "p3", look: "pyroclast-scatter" },
        { name: "PYROCLAST CASCADE", challenge: "Reach Weapon Prestige Master Level 250", req: { stage: 2, level: 250 }, tier: "p4", look: "pyroclast-cascade" }
    ]
};

// A DMZ valuable (materialCatalog below): found in raids, worth cash, some needed for printer upgrades.
// value = what one sells for ($, 0 = nothing); note = shown when you point at it
const valuable = (name, rarity, value, note = "") => ({ name, rarity, value, note, valuable: true });

// =========================
// DMZ LOADOUT SETTINGS
// =========================
const dmzSettings = {
    // DMZ "War Spoils" camo: extract 3 Weapon Manuals for a weapon while that weapon
    // is equipped. Available since launch (not a seasonal camo).
    manualsForCamo: 3,
    lootCamoName: "WAR SPOILS",

    // Sections on the Blueprints page, matching the in-game 3D Printer menu.
    // Add, rename, or reorder freely. Entries saved under a category that's no longer
    // listed still show at the bottom of the page so nothing gets lost.
    recipeCategories: [
        "CONSUMABLES",
        "PLATE CARRIERS",
        "BACKPACKS",
        "TACTICALS",
        "LETHALS",
        "FIELD UPGRADES",
        "FIRE SUPPORT",
        "GEAR",
        "X01 PRINTER", // recipes only the 3D Printer inside X01 can make (Season 1, Nov 2026)
        "INGREDIENTS", // print ingredients: needs the Uncommon / Epic Ingredient Printing upgrades
        "SPECIAL" // Season 1 Reloaded (Dec 2026): paid with Seasonal Contraband only
    ],

    // Starter recipes from your 3D Printer screenshots (Nov 2026). Each is added to the
    // checklist once. obtained: true = unlocked in game (no lock icon). rarity comes from
    // the colored strip on the item icon: common / uncommon / rare / epic / legendary / ultra.
    // Add more here any time: new entries are added the next time you open the app.
    // Deleting one in the app keeps it deleted.
    // note (optional) is shown under the item on the Blueprints page (how to unlock it etc.).
    // Bump catalogVersion after editing rarity/obtained on items already in your list:
    // the app then fills in missing rarities and marks newly-obtained items (it never
    // un-checks anything or overwrites a rarity you set yourself).
    catalogVersion: 2,
    recipeCatalog: {
        "CONSUMABLES": [
            { name: "Energy Drink", rarity: "common", obtained: true },
            { name: "Bandage", rarity: "uncommon", obtained: true },
            { name: "Sedative Inhaler", rarity: "uncommon", obtained: true },
            { name: "Radiation Blockers", rarity: "rare", obtained: true },
            { name: "Medkit", rarity: "epic", obtained: true },
            { name: "Self-Revive Kit", rarity: "legendary", obtained: true },
            { name: "Pain Killers", rarity: "uncommon" },
            { name: "Smelling Salts", rarity: "rare" },
            { name: "Door Breacher Charge", rarity: "ultra" },
            // Season 1 (X01). The FOB version exists: the owner saw it in game (1 Dec 2026), unlocked
            // through DMZ Orders. The page number (4) is from 3 sites.
            { name: "Staff Emergency Exfil Keycard", rarity: "epic", note: "Unlock: DMZ Orders (X01 Orders page 4). Opens the X01 Emergency Egress shafts" }
        ],
        "PLATE CARRIERS": [
            { name: "1-Plate Armor Vest", rarity: "uncommon", obtained: true },
            { name: "2-Plate Armor Vest", rarity: "rare", obtained: true },
            { name: "2-Plate Ballistic Gel Vest", rarity: "epic", obtained: true },
            { name: "2-Plate Helmet Armor Vest", rarity: "epic", obtained: true },
            { name: "3-Plate Ballistic Gel Vest", rarity: "ultra", obtained: true },
            { name: "Tempered Armor Vest", rarity: "ultra", obtained: true },
            { name: "3-Plate Armor Vest", rarity: "legendary" },
            { name: "3-Plate Helmet Armor Vest", rarity: "ultra" }
        ],
        "BACKPACKS": [
            { name: "Small Backpack", rarity: "uncommon", obtained: true },
            { name: "Medium Backpack", rarity: "rare", obtained: true },
            { name: "Small Secure Backpack", rarity: "epic", obtained: true },
            { name: "Large Backpack", rarity: "legendary", obtained: true },
            { name: "Medium Secure Backpack", rarity: "legendary", obtained: true },
            { name: "Medium Scavenger Backpack", rarity: "epic" },
            { name: "Medium Weapon Backpack", rarity: "epic" },
            { name: "Large Scavenger Backpack", rarity: "legendary" },
            { name: "Large Secure Backpack", rarity: "ultra" },
            { name: "Secure Scavenger Backpack", rarity: "ultra" }
        ],
        "TACTICALS": [
            { name: "Concussion Grenade", rarity: "common", obtained: true },
            { name: "Snapshot Grenade", rarity: "common", obtained: true },
            { name: "Smoke Grenade", rarity: "common", obtained: true },
            { name: "Shock Stick", rarity: "common", obtained: true },
            { name: "Screamer Mine", rarity: "common", obtained: true },
            { name: "Flash", rarity: "common", obtained: true },
            { name: "Decoy Grenade", rarity: "common", obtained: true },
            { name: "Stim", rarity: "uncommon", obtained: true },
            { name: "Heartbeat Sensor", rarity: "uncommon", obtained: true },
            { name: "Spotter Scope", rarity: "rare", obtained: true }
        ],
        "LETHALS": [
            { name: "Frag Grenade", rarity: "common", obtained: true },
            { name: "Molotov Cocktail", rarity: "common", obtained: true },
            { name: "Zip Gun", rarity: "common", obtained: true },
            { name: "Proximity Mine", rarity: "common", obtained: true },
            { name: "Semtex", rarity: "common", obtained: true },
            { name: "Thermite", rarity: "common", obtained: true },
            { name: "Drill Charge", rarity: "uncommon", obtained: true },
            { name: "Trip Wire", rarity: "uncommon", obtained: true },
            { name: "Throwing Knife", rarity: "uncommon", obtained: true },
            { name: "C4", rarity: "common" },
            { name: "Claymore", rarity: "common" }
        ],
        "FIELD UPGRADES": [
            { name: "Inflatable Decoy", rarity: "uncommon", obtained: true },
            { name: "Ammo Box", rarity: "uncommon", obtained: true },
            { name: "Armor Box", rarity: "rare", obtained: true },
            { name: "Defibrillator", rarity: "rare", obtained: true },
            { name: "DDOS", rarity: "rare", obtained: true },
            { name: "Recon Drone", rarity: "rare", obtained: true },
            { name: "Portable Radar", rarity: "uncommon" },
            { name: "Razor Wire Trap", rarity: "uncommon" },
            { name: "Rebreather", rarity: "uncommon" },
            { name: "Riot Shield", rarity: "uncommon" },
            { name: "Seeker Drone", rarity: "uncommon" },
            { name: "Smoke Wall", rarity: "uncommon" },
            { name: "Trophy System", rarity: "rare" },
            { name: "SAM Airburst Turret", rarity: "rare" },
            { name: "Revive Pistol", rarity: "legendary" },
            { name: "Fulton Drop Marker", rarity: "ultra" },
            // Season 1 (X01) supply boxes. Sources (Nov 2026): codcentral, ggclan, dmztracker.com,
            // dmzcodex, nomaddmzhub (4-5 agree on each, except the FOB Survivor Box)
            { name: "Consumable Box", rarity: "epic", note: "Unlock: X01 Orders page 2. Drops enhancement items for the squad" },
            { name: "Medical Box", rarity: "legendary", note: "Unlock: X01 Orders page 2. Drops medical supplies for the squad" },
            { name: "Hazmat Box", rarity: "legendary", note: "Unlock: X01 Orders page 3. Drops radiation protection for the squad" },
            // Survivor Box and Utility Box: the game says the recipe is found in game (owner, 1 Dec 2026).
            // FOB Survivor Box cost: codcentral + missionkey.io agree (1 Dec 2026)
            { name: "Survivor Box", rarity: "ultra", note: "Unlock: recipe found in game (loot). Drops survival items (e.g. Self-Revive Kit)" },
            { name: "Utility Box", rarity: "ultra", note: "Unlock: recipe found in game (loot; sites say in Hajin). Drops ammo, equipment and armor plates" }
        ],
        "FIRE SUPPORT": [
            { name: "Care Package", rarity: "rare", obtained: true },
            { name: "Bombing Run", rarity: "epic", obtained: true },
            { name: "Combat Drone", rarity: "epic", obtained: true },
            { name: "UAV", rarity: "epic", obtained: true },
            { name: "Artillery Beacon", rarity: "legendary", obtained: true },
            { name: "Impact Warhead", rarity: "legendary", obtained: true },
            { name: "Bomb Glider", rarity: "epic" },
            { name: "Advanced UAV", rarity: "legendary" },
            { name: "Railgun Sentry", rarity: "legendary" },
            { name: "Crossfire", rarity: "ultra" }
        ],
        "GEAR": [
            { name: "Gas Mask", rarity: "rare", obtained: true },
            { name: "Disposable Parachute", rarity: "rare", obtained: true },
            { name: "Night Vision Goggles", rarity: "rare", obtained: true },
            { name: "Weak Night Vision Goggles", rarity: "uncommon" },
            { name: "Durable Gas Mask", rarity: "epic" },
            { name: "Elite Night Vision Goggles", rarity: "legendary" },
            { name: "Parachute", rarity: "legendary" }
        ],
        // Only the 3D Printer inside X01 (Production Assembly office, grid E5, Data Center
        // floor) makes these; bring the materials in with you. Sources (Nov 2026): dmzcodex,
        // gamerant, mmoexp, codcentral, dmztracker.com (4-6 agree on every recipe).
        "X01 PRINTER": [
            { name: "3.5-Plate Armor Vest", rarity: "ultra", note: "X01 printer only. Armor of three and a half plates" },
            { name: "Argonaut Armor", rarity: "ultra", note: "X01 printer only. Heavy armor: big protection, but slower and enemies are warned. Also a reward on X01 Orders page 5" },
            { name: "Survivor Box (X01)", rarity: "ultra", note: "X01 printer only. Drops survival items for the squad" },
            { name: "Encodable Blank Keycard", rarity: "epic", note: "X01 printer only. Encode it at a Keycard Encoder Station to open locked X01 rooms" },
            { name: "Staff Emergency Exfil Keycard (X01)", rarity: "epic", note: "X01 printer only. Opens the Emergency Egress (exfil) shafts" },
            { name: "Experimental Compounds", rarity: "legendary", note: "X01 printer only. Prints this Legendary ingredient" },
            { name: "Military Composites", rarity: "legendary", note: "X01 printer only. Prints this Legendary ingredient" },
            { name: "Nano-Structured Alloy", rarity: "legendary", note: "X01 printer only. Prints this Legendary ingredient" },
            { name: "Prototype RF Module", rarity: "legendary", note: "X01 printer only. Prints this Legendary ingredient" }
        ],
        // The printer's Ingredients tab. Sources (audit 12 Dec 2026): dmzmap, dmztracker.com,
        // metaradar.gg, gamingpromax, gamerant, dmzcodex (+ codcentral for some); all agree except
        // Detonators (dmzcodex: Electronics + Metals).
        "INGREDIENTS": [
            { name: "Biomaterials", rarity: "uncommon", note: "Needs the Uncommon Ingredient Printing upgrade" },
            { name: "Control Unit", rarity: "uncommon", note: "Needs the Uncommon Ingredient Printing upgrade" },
            { name: "Detonators", rarity: "uncommon", note: "Needs the Uncommon Ingredient Printing upgrade" },
            { name: "Electronic Sensors", rarity: "uncommon", note: "Needs the Uncommon Ingredient Printing upgrade" },
            { name: "Reactive Metals", rarity: "uncommon", note: "Needs the Uncommon Ingredient Printing upgrade" },
            { name: "Rigid Synthetics", rarity: "uncommon", note: "Needs the Uncommon Ingredient Printing upgrade" },
            { name: "Alloyed Plating", rarity: "epic", note: "Needs the Epic Ingredient Printing upgrade" },
            { name: "Ballistic Fabric", rarity: "epic", note: "Needs the Epic Ingredient Printing upgrade" },
            { name: "Comms Module", rarity: "epic", note: "Needs the Epic Ingredient Printing upgrade" },
            { name: "Nylon Laminate", rarity: "epic", note: "Needs the Epic Ingredient Printing upgrade" },
            { name: "Power Regulator", rarity: "epic", note: "Needs the Epic Ingredient Printing upgrade" },
            { name: "Stabilized Reagents", rarity: "epic", note: "Needs the Epic Ingredient Printing upgrade" },
            { name: "Turned Components", rarity: "epic", note: "Needs the Epic Ingredient Printing upgrade" },
            { name: "Volatile Explosives", rarity: "epic", note: "Needs the Epic Ingredient Printing upgrade" }
        ],
        // Season 1 Reloaded: the printer's Special tab, paid only with Seasonal Contraband (a Rare
        // valuable found in DMZ from 11 Dec 2026). Sources: codcentral (4 Dec, screenshots) and
        // dmzcodex (11 Dec), which says to check the amounts on your printer. dmzmap and
        // dmztracker don't list the tab yet. "(Special)" keeps them apart from the regular recipes.
        "SPECIAL": [
            { name: "Self-Revive Kit (Special)", rarity: "legendary", note: "Special tab: 2 Seasonal Contraband (2 sites, check the printer)" },
            { name: "Revive Pistol (Special)", rarity: "legendary", note: "Special tab: 3 Seasonal Contraband (2 sites, check the printer)" },
            { name: "Large Backpack (Special)", rarity: "legendary", note: "Special tab: 5 Seasonal Contraband (2 sites, check the printer)" },
            { name: "3-Plate Armor Vest (Special)", rarity: "legendary", note: "Special tab: 5 Seasonal Contraband (2 sites, check the printer)" },
            { name: "Advanced UAV (Special)", rarity: "legendary", note: "Special tab: 5 Seasonal Contraband (2 sites, check the printer)" },
            { name: "Parachute (Special)", rarity: "legendary", note: "Special tab: 8 Seasonal Contraband (2 sites, check the printer)" }
        ]
    },

    // ---- KEYS (DMZ Loadout > KEYS: search + a page per key) ----
    // Sources (checked 30 Nov 2026): dmzmap.com/keys + /x01, dmzcodex, dmztracker.com/.gg,
    // hajindmzkeys, dmzinteractivemap, dmzt.app, metaradar, mw4map, codcentral.net key pages,
    // gamerant, gamingpromax, allthings.how. Sites list 19 to 96 keys; these are the ones at
    // least two sites agree on, plus a short "unconfirmed" list. No site publishes map
    // coordinates, only grid squares. Keys are single use unless noted; every key sells for
    // $100 and opening a door gives about 300 XP. X01 floors use codcentral's names (dmzmap:
    // "Floor 1" = Data Center floor, "Floor 2" = Main Warehouse floor).
    // Fields: id (don't rename), name, map ("hajin" | "x01"), area, floor (X01), grids,
    // gridNote (other grids sites give), rarity, opens, directions, source, uses, aka (other
    // spellings, searched too), verify, building (the building on the map: an id from
    // maps.hajin.buildings, or { grid: id } for keys with doors in several places).
    keyAreas: [
        { id: "hajin", label: "HAJIN" },
        { id: "x01", label: "X01" }
    ],
    keys: [
        // ===== HAJIN: Chang-san Air Base =====
        { id: "air-base-access-card", name: "Air Base Access Card - Multi Use", map: "hajin", area: "Chang-san Air Base", grids: ["B5"], building: "admin-complex-2", gridNote: "one site says B6", rarity: "epic",
            opens: "Locked doors around the air base, and the Admin Complex No. 2 server room terminal", directions: "Chang-san Air Base, Admin Complex No. 2", source: "Picked up during Operation Iron Citadel", uses: "Multi use" },
        { id: "air-base-armory-card", name: "Air Base Armory Card - Single Use", map: "hajin", area: "Chang-san Air Base", grids: ["B5"], building: "air-base-bunker-armory", gridNote: "two sites say B6", rarity: "legendary",
            opens: "The bunker armory, together with the 6-digit code from the three Transfer Slips (you need both: see the Air Base Armory page)", directions: "Chang-san Air Base bunker", source: "Upgrade the Multi Use card at the Admin Complex No. 2 server room terminal",
            aka: ["Airbase Armory Keycard - Single Use", "Air Base Armory Keycard (Single Use)", "Air Base Armory Access Card"],
            verify: "Whether it works outside Operation Iron Citadel is disputed: codcentral says yes; conquestcapped and gamingpromax say mission only." },
        { id: "air-base-drc-locker", name: "Air Base DRC Weapons Locker", map: "hajin", area: "Chang-san Air Base", grids: ["B6"], building: "air-base-bunker-armory", rarity: "ultra",
            opens: "The DRC (Elite) Weapons Locker in the secure armory deep in the bunker", directions: "Deep inside the Chang-san bunker (the Operation Iron Citadel area), inside the armory that takes the armory card plus the Transfer Slip code", source: "Rare loot" },
        { id: "supreme-leaders-bunker", name: "Supreme Leader's Bunker Access Card", map: "hajin", area: "Chang-san Air Base", grids: ["B6"], building: "admin-complex-2", rarity: "legendary",
            opens: "The Supreme Leader's Bunker: private rooms, a locker corridor and a Lieutenant crate",
            directions: "Admin Complex No. 2: take the \"02\" stairwell down to the basement, to the white blast doors with red star crests. The card reader is on the right.",
            source: "Operation Iron Citadel reward; Lt. Bale can also drop it", aka: ["Supreme Leader Access Card"] },
        { id: "commandant-office", name: "Commandant Office", map: "hajin", area: "Chang-san Air Base", grids: ["B5"], building: "admin-complex-2", gridNote: "the building sits on the B5/B6 line", rarity: "epic",
            opens: "The commandant's office (12 containers)",
            directions: "Admin Complex No. 2, 2nd floor: in by the north door, take the stairs at the back and turn left. First door on the left, under the \"Conference Room\" sign.", source: "Loot (found in a jacket and a duffel)" },
        { id: "field-depot", name: "Field Depot", map: "hajin", area: "Chang-san Air Base", grids: ["B5"], building: "air-base-supply-warehouse", rarity: "epic",
            opens: "The gear maintenance room", directions: "Off the big supply warehouse, NE of the base clinic, ground floor: white door with a red panel.", source: "Loot",
            aka: ["Field Depot - B5"], verify: "Rarity: Epic on 4 sites, Rare on 3." },
        { id: "weapons-mod-workshop", name: "Weapons Mod Workshop", map: "hajin", area: "Chang-san Air Base", grids: ["B5"], building: "air-base-repair-garage", rarity: "rare",
            opens: "A weapons workshop", directions: "2nd floor of the military repair garage, west of the base clinic.", source: "Loot" },

        // ===== HAJIN: Cheongun Village =====
        { id: "counting-room-vault", name: "Counting Room Vault", map: "hajin", area: "Cheongun Village", grids: ["F4"], building: "heavenly-luck-casino", rarity: "epic",
            opens: "The Heavenly Luck Casino counting room: a weapons room plus a vault with safe-deposit boxes and a safe (Nuclear Program Files, Encrypted Archive and a Gold Skull have been found)",
            directions: "Heavenly Luck Casino main floor: in the front doors, turn right down the hallway to the staff area behind the gaming floor. Dark wooden door with a keypad and fingerprint reader. The key also opens the inner door (its keypad does nothing). The casino security room keypad nearby is a different door, with no key (see its page).",
            source: "Operation Silent Ledger reward; also loot (a Rice Mill industrial locker or a Haksan School military locker)" },
        { id: "vault-armory", name: "Vault Armory", map: "hajin", area: "Cheongun Village", grids: ["F4"], building: "heavenly-luck-casino", rarity: "epic",
            opens: "A caged armory under the casino",
            directions: "Casino underground garage: take the north entrance, then the west wing, then the stairs down. Caged mesh door at the foot of the NW stairs. (The nearby vault gate opens through the security system, not a key.)", source: "Loot" },
        { id: "jin-tae-private-lounge", name: "Jin-Tae's Private Lounge", map: "hajin", area: "Cheongun Village", grids: ["F4"], building: "heavenly-luck-casino", rarity: "legendary",
            opens: "Jin-Tae's lounge in the casino penthouse", directions: "Activate the casino's basement elevator, ride it to the penthouse, then go east.", source: "Lt. Jin-Tae (not every kill)" },
        { id: "rail-depot-storage", name: "Rail Depot Storage", map: "hajin", area: "Cheongun Village", grids: ["E5"], building: "cheongun-train-depot", rarity: "rare",
            opens: "The basement storeroom of the train station", directions: "Cheongun train station basement, near the fire station.", source: "Loot",
            aka: ["Train Depot Storageroom", "Train Depot Storage Room"] },
        { id: "mechanics-shack", name: "Mechanic's Shack", map: "hajin", area: "Cheongun Village", grids: ["F5"], building: "cheongun-mechanics-shack", rarity: "rare",
            opens: "A standalone hut", directions: "Single white door, south of the Cheongun clinic.", source: "Loot" },

        // ===== HAJIN: Mirae General Hospital =====
        { id: "mirae-electrical-room", name: "Mirae Electrical Room", map: "hajin", area: "Mirae General Hospital", grids: ["F5"], building: "mirae-hospital", rarity: "rare",
            opens: "The hospital's electrical room", directions: "NW basement parking, level B2: grey double door in the purple wall, under a \"Danger\" sign.", source: "Operation Critical Extraction reward; also loot" },
        { id: "doctors-command-office", name: "The Doctor's Command Office", map: "hajin", area: "Mirae General Hospital", grids: ["F5"], building: "mirae-hospital", rarity: "legendary",
            opens: "An office with a Lieutenant crate (it has held the Tempered Armor Vest recipe)", directions: "Hospital floor 7, offices 701-712: pale wooden double doors.", source: "The Doctor (not every kill)" },
        { id: "hospital-chemical-lab", name: "Hospital Chemical Lab", map: "hajin", area: "Mirae General Hospital", grids: ["F5"], building: "mirae-hospital", rarity: "rare",
            opens: "The basement chemical lab", directions: "Hospital basement: brown wooden door near the morgue.", source: "Loot", aka: ["Hospital Chemistry Lab"] },
        { id: "hospital-chemical-lockers", name: "Hospital Chemical Lockers", map: "hajin", area: "Mirae General Hospital", grids: ["F5"], building: "mirae-hospital", rarity: "rare",
            opens: "One yellow chemical locker per key, inside the chemical lab", directions: "Inside the Hospital Chemical Lab (basement, near the morgue).", source: "Loot near the lab" },

        // ===== HAJIN: The Grid =====
        { id: "executive-arms-auction", name: "Executive Arms Auction", map: "hajin", area: "The Grid", grids: ["G6"], building: "dbn-hq", rarity: "epic",
            opens: "The arms auction room", directions: "Top of DBN Headquarters: dark teal door.", source: "Loot" },
        { id: "hanex-guard-station", name: "Hanex Guard Station", map: "hajin", area: "The Grid", grids: ["G6"], building: "hanex-bank-tower", rarity: "epic",
            opens: "A guard room: 2 weapon lockers, a safe and an equipment case", directions: "Hanex Bank tower, the vault floor (17): the door between the two vault rooms.", source: "Loot" },
        { id: "netshin-it-room", name: "Netshin IT Room", map: "hajin", area: "The Grid", grids: ["G6"], building: "netshin-tech", rarity: "epic",
            opens: "An upper-floor server room", directions: "Netshin Tech Complex, 14th floor, east side.", source: "Loot" },
        { id: "roze-highrise-armory", name: "Roze's Highrise Armory", map: "hajin", area: "The Grid", grids: ["G6"], building: "netshin-tech", rarity: "legendary",
            opens: "Roze's armory", directions: "Netshin Tech Complex, floor 14, east side (the exact door isn't confirmed yet).", source: "Operation Grid Assault reward; Lt. Roze",
            aka: ["Roze's High-Rise Armory"] },
        { id: "netshin-security-office", name: "Netshin Security Office", map: "hajin", area: "The Grid", grids: ["G6"], building: "netshin-tech", rarity: "rare",
            opens: "The office with the 6-digit code note for the RIGHT Hanex Bank tower vault (the code changes each match)",
            directions: "Netshin Tech Complex floor 14, server-room side: turn left, left again, first door on the right.",
            source: "Hotel Lucera (H7) top floor: guest rooms 702 / 703 by the cafeteria, or the Conference Room (not every match)",
            verify: "Two sites say to go down one floor from the elevator instead, and one run found it on floor 15." },
        { id: "design-center-directors-office", name: "Design Center Director's Office", map: "hajin", area: "The Grid", grids: ["G7"], building: "hanwoori-design", rarity: "rare",
            opens: "The office with the 6-digit code note for the LEFT Hanex Bank tower vault (the code changes each match)",
            directions: "Hanwoori Design Complex, top floor: the locked office directly under the skylight (one site: floor 7).",
            source: "Minsok Art School (The Grid): the roof or the floor below (not every match)",
            verify: "Only 2 sites give its rarity, and one site says the key is random loot instead." },
        { id: "hanwoori-art-records-room", name: "Hanwoori Art Records Room", map: "hajin", area: "The Grid", grids: ["G7"], building: "hanwoori-design", rarity: "rare",
            opens: "A records room", directions: "Hanwoori Design Complex, ground floor, east side.", source: "Loot" },
        { id: "downtown-branch-lobby-main", name: "Downtown Branch Lobby Main", map: "hajin", area: "The Grid", grids: ["G6"], building: "hanex-downtown-branch", rarity: "uncommon",
            opens: "The glass doors of a Hanex Bank branch", directions: "North edge of The Grid.", source: "Loot" },
        { id: "lucera-suite-703", name: "Lucera Suite 703 Bedroom", map: "hajin", area: "The Grid", grids: ["H7"], building: "hotel-lucera", gridNote: "one site says G7", rarity: "epic",
            opens: "The bedroom of Suite 703", directions: "Hotel Lucera, Suite 703 (one site: 12th floor).", source: "Loot" },
        { id: "hotel-lucera-lobby", name: "Hotel Lucera Lobby", map: "hajin", area: "The Grid", grids: ["H7"], building: "hotel-lucera", rarity: "",
            opens: "The hotel's glass street door", directions: "Hotel Lucera, street level.", source: "Loot", verify: "Few details published." },
        { id: "gas-station-electrical-room", name: "Gas Station Electrical Room", map: "hajin", area: "The Grid", grids: ["H7"], building: "construction-gas-station", gridNote: "three sites say H6", rarity: "rare",
            opens: "A basement electrical room", directions: "Construction Zone gas station basement: grey door by a noticeboard.", source: "Loot" },

        // ===== HAJIN: NuriGO Mall =====
        { id: "coin-mining-den", name: "Coin Mining Den", map: "hajin", area: "NuriGO Mall", grids: ["G6"], building: "nurigo-west", gridNote: "one site also says G5", rarity: "rare",
            opens: "A crypto mining room", directions: "NuriGO West, stairwell landing \"3\": grey door under an \"OFFICE\" sign.", source: "Operation Shopping Hacks reward",
            aka: ["Coin Mining Den Key"] },
        { id: "jang-ui-power-room", name: "Jang-ui's Converted Power Room", map: "hajin", area: "NuriGO Mall", grids: ["H6"], building: "nurigo-mall", rarity: "legendary",
            opens: "Jang-ui's converted generator room", directions: "NuriGO Mall bottom floor: the generator room by the robot dog course.", source: "Lt. Jang-ui" },
        { id: "shopping-drc-locker", name: "Shopping DRC Locker", map: "hajin", area: "NuriGO Mall", grids: ["H6"], building: "nurigo-mall", gridNote: "one site says H5", rarity: "ultra",
            opens: "A DRC weapons locker", directions: "DRC Labs in the lower parking garage under NuriGO Mall.", source: "Loot" },

        // ===== HAJIN: Wolves Stadium / Hajin River Heights / Songdo Wharf =====
        { id: "shop-records-room", name: "Shop Records Room", map: "hajin", area: "Wolves Stadium / Songdo Wharf", grids: ["F7"], building: "goh24-supermarket", rarity: "rare",
            opens: "A records room", directions: "Frosted-glass door above the Goh24 supermarket (Wolves Stadium).", source: "Loot" },
        { id: "police-weapon-depository", name: "Police Weapon Depository", map: "hajin", area: "Wolves Stadium / Songdo Wharf", grids: ["G7"], building: "wolves-police-garage", rarity: "epic",
            opens: "A garage armory", directions: "White garage with a green door, by the Wolves Stadium police station.", source: "Loot" },
        { id: "militia-arms-depot", name: "Militia Arms Depot", map: "hajin", area: "Wolves Stadium / Songdo Wharf", grids: ["G7"], building: "compound-echo", rarity: "rare",
            opens: "An armory", directions: "Lower floor of Gangbyeon Apartment B, Compound Echo.", source: "A duffel in the Citadel East Wing, or loot" },
        { id: "gangbyeon-apartment-b", name: "Gangbyeon Apartment B", map: "hajin", area: "Wolves Stadium / Songdo Wharf", grids: ["G7"], building: "compound-echo", rarity: "uncommon",
            opens: "Apartment B", directions: "Compound Echo.", source: "Loot (often in the same compound)" },
        { id: "gangbyeon-apartment-a", name: "Gangbyeon Apartment A", map: "hajin", area: "Wolves Stadium / Songdo Wharf", grids: ["G7"], building: "compound-echo", gridNote: "one site says G8", rarity: "",
            opens: "Apartment A (glass double doors)", directions: "Compound Echo.", source: "Loot", verify: "Few details published." },
        { id: "old-barber-shop", name: "Old Barber Shop", map: "hajin", area: "Wolves Stadium / Songdo Wharf", grids: ["I7"], building: "songdo-crab-shack", rarity: "rare",
            opens: "A barber shop", directions: "South Songdo Wharf, by the crab shack.", source: "Loot" },

        // ===== HAJIN: Imjin Farmland / Rice Mill / Cheonwang Peak =====
        { id: "imjin-mill-foremans-office", name: "Imjin Mill Foreman's Office", map: "hajin", area: "Imjin Farmland / Rice Mill", grids: ["D8"], building: "rice-mill", rarity: "rare",
            opens: "The foreman's office", directions: "Rice Mill, 1st floor.", source: "Loot" },
        { id: "hoesik-supply-room", name: "Hoesik Supply Room", map: "hajin", area: "Imjin Farmland / Rice Mill", grids: ["D8"], building: "rice-mill", rarity: "epic",
            opens: "A supply closet", directions: "Upstairs in the southernmost Rice Mill office building.", source: "Loot" },
        { id: "mill-explosives-lab", name: "Mill Explosives Lab", map: "hajin", area: "Imjin Farmland / Rice Mill", grids: ["D8"], building: "rice-mill", gridNote: "one site says D7", rarity: "uncommon",
            opens: "An explosives lab", directions: "Rice Mill, top floor.", source: "Loot", verify: "Two sites say the door opened without a key in Season 1." },
        { id: "gorani-scout-overlook", name: "Gorani's Scout Overlook", map: "hajin", area: "Imjin Farmland / Rice Mill", grids: ["D8"], building: "rice-mill", rarity: "legendary",
            opens: "Gorani's lookout room", directions: "Top of the Rice Mill: grey steel door with a red hazard sign, reached by parkour.", source: "Lt. Gorani (not always)" },
        { id: "rice-mill-bunker", name: "Rice Mill Bunker", map: "hajin", area: "Imjin Farmland / Rice Mill", grids: ["D8"], building: "rice-mill", rarity: "rare", aka: ["Mill Bunker"],
            opens: "A bunker with a safe and 3 Military Lockers (green metal door, round knob)", directions: "Rice Mill, the long building with the Grain Silo sign, between the big silos: up the steps, in through the top door, across the dark hall to the back, then a short lit corridor.", source: "Loot", verify: "The route and the loot come from one site (codcentral, 18 Dec), which also says the game calls it the Mill Bunker key and that a Door Breacher Charge opens the door too." },
        { id: "haejeok-radio-station", name: "Haejeok Radio Station", map: "hajin", area: "Imjin Farmland / Rice Mill", grids: ["D6"], building: "imjin-radio-station", rarity: "rare",
            opens: "The broadcast room", directions: "Imjin Suburb: white transmitter building under the red radio mast.", source: "Loot" },
        { id: "iskra-control-room", name: "Iskra's Control Room", map: "hajin", area: "Cheonwang Peak Array", grids: ["F7"], building: "cheonwang-broadcast", rarity: "legendary", // F7 checked in game (12 Dec 2026)
            opens: "Iskra's control room", directions: "Top floor of the Cheonwang Peak Array broadcast building.", source: "Lt. Iskra" },

        // ===== HAJIN: Haneul Nuclear Reactor (bring radiation protection) =====
        { id: "reactor-02-control-room", name: "Reactor 02 Control Room", map: "hajin", area: "Haneul Nuclear Reactor", grids: ["H4"], building: "reactor-02", gridNote: "two sites say I4; it's H4 in game (checked 12 Dec 2026)", rarity: "rare",
            opens: "A control room", directions: "Upper catwalk inside Reactor 02. Bring radiation protection.", source: "Loot" },
        { id: "reactor-drc-locker", name: "Reactor DRC Locker", map: "hajin", area: "Haneul Nuclear Reactor", grids: ["H4"], building: "reactor-02", rarity: "ultra",
            opens: "A DRC weapons locker", directions: "In the irradiated pool inside Reactor 02: swim to it. Bring radiation protection.", source: "Operation Fallen Ember reward (one site: also found in a greenhouse industrial locker)" },
        { id: "utility-maintenance-storage", name: "Utility Maintenance Storage", map: "hajin", area: "Haneul Nuclear Reactor", grids: ["H4"], building: "haneul-transformer-yard", rarity: "rare",
            opens: "A storeroom", directions: "Under the transformer yard south of Reactor 01.", source: "Loot" },
        { id: "hazard-storehouse", name: "Hazard Storehouse", map: "hajin", area: "Haneul Nuclear Reactor", grids: ["I5"], building: "haneul-south-shed", gridNote: "one site says I4", rarity: "rare",
            opens: "A shed", directions: "Light-blue door on the white shed on the south shore, south of the cooling towers.", source: "Loot" },
        { id: "chemist-secure-armory", name: "The Chemist's Secure Armory", map: "hajin", area: "Haneul Nuclear Reactor", grids: ["I4"], building: "haneul-ne-shore", rarity: "legendary",
            opens: "The Chemist's bunker", directions: "NE bunker opposite the north boathouse.", source: "The Chemist" },
        { id: "boathouse-key", name: "Boathouse Key", map: "hajin", area: "Haneul Nuclear Reactor", grids: ["I4"], building: "haneul-ne-shore", rarity: "",
            opens: "The boathouse garage with the Operation Fallen Ember escape boat", directions: "Haneul NE shore.", source: "A mission item: the Colossus drops it during Operation Fallen Ember (fixed 23 Nov)",
            uses: "Mission item" },

        // ===== HAJIN: 14th Political Prison (The Citadel) =====
        { id: "kangs-arms-incinerator", name: "Kang's Arms Incinerator", map: "hajin", area: "14th Political Prison", grids: ["B3"], building: "citadel", rarity: "legendary",
            opens: "A room in the Citadel's NW wing", directions: "The Citadel, NW wing.", source: "The Warden (Kang)", verify: "The source is unconfirmed; one site lists a different \"Warden's Key\"." },
        { id: "south-block-armory", name: "South Block Armory", map: "hajin", area: "14th Political Prison", grids: ["B3"], building: "citadel", rarity: "legendary",
            opens: "An armory (has held a Gold Skull)", directions: "The Citadel.", source: "On the counter in the Citadel Main Control Room (not guaranteed)" },
        { id: "citadel-main-control-room", name: "The Citadel Main Control Room", map: "hajin", area: "14th Political Prison", grids: ["B3"], building: "citadel", rarity: "uncommon",
            opens: "The main control room", directions: "Citadel East Wing, by the \"Officers Only\" sign.", source: "The room behind the K9 Core Terminal: feed it four K9 Battery Cores" },
        { id: "citadel-secondary-control-room", name: "The Citadel Secondary Control Room", map: "hajin", area: "14th Political Prison", grids: ["B3"], building: "citadel", rarity: "uncommon",
            opens: "The secondary control room (its cameras open two fences to the northern loot rooms)", directions: "Citadel South Wing, floor 2.",
            source: "South Wing, past the cells keypad: a lever opens a red side door, and the key is on a desk by two monitors (5 sites; see the South Wing cells page)",
            verify: "Where the room is is disputed: South Wing floor 2, the landing marked 2 in the middle of the Citadel (dmztracker.com), up the centre stairs two flights to a balcony (quoramarketing), or one floor above the main control room (dmzradar)." },
        { id: "citadel-south-wing", name: "The Citadel South Wing", map: "hajin", area: "14th Political Prison", grids: ["B3"], building: "citadel", rarity: "uncommon",
            opens: "The exterior door of the south wing. The cells inside take a separate 4-digit keypad code from 2 notes (see the South Wing cells page).",
            directions: "The Citadel: the street-side exterior door on the south-west arm of the Y-shaped building.", source: "Loot",
            verify: "One site (conquestcapped) says this key alone gets you past the cells keypad; dmzmap and dmzcodex say it opens only the outer door." },
        { id: "citadel-east-wing", name: "The Citadel East Wing", map: "hajin", area: "14th Political Prison", grids: ["C3"], building: "citadel", rarity: "uncommon",
            opens: "The East Wing office", directions: "The Citadel.", source: "Unknown", aka: ["The Citadel East Wing Office"] },
        { id: "prison-encampment-storage", name: "Prison Encampment Storage", map: "hajin", area: "14th Political Prison", grids: ["C3"], building: "prison-camp", rarity: "rare",
            opens: "A storage room (double doors)", directions: "SE of the prison camp.", source: "Loot", aka: ["Prison Encampment Storage - C3"] },

        // ===== HAJIN: Deadtown =====
        { id: "re-education-center-annex", name: "Re-Education Center Annex", map: "hajin", area: "Deadtown", grids: ["B7"], building: "re-education-center", rarity: "epic",
            opens: "The annex", directions: "Re-Education Center: wooden door on the ground floor near a \"NO PUBLIC ACCESS\" sign.", source: "Loot" },
        { id: "underground-propaganda-store-room", name: "Underground Propaganda Store Room", map: "hajin", area: "Deadtown", grids: ["B7"], building: "re-education-center", gridNote: "one site says B6", rarity: "rare",
            opens: "A storeroom", directions: "The cell block / tunnels under the Re-Education Center.", source: "Loot" },
        { id: "haksan-school-armory", name: "Haksan School Armory", map: "hajin", area: "Deadtown", grids: ["B7"], building: "haksan-school", rarity: "rare",
            opens: "A classroom armory", directions: "2nd-floor classroom of the school NE of the Re-Education Center: red wooden door.", source: "Loot" },
        { id: "underground-equipment-storage", name: "Underground Equipment Storage", map: "hajin", area: "Deadtown", grids: ["B7"], building: "re-education-center", rarity: "",
            opens: "A storeroom", directions: "Under the Re-Education Center.", source: "Loot", verify: "Few details published." },

        // ===== HAJIN: keys that open doors in several places =====
        { id: "police-station-armory", name: "Police Station Armory", map: "hajin", area: "Several locations", grids: ["F4", "H5", "D3", "C5", "G7"], building: { F4: "police-cheongun", H5: "police-nurigo", D3: "police-revolution-dam", C5: "police-pyonghwa", G7: "police-wolves" }, gridNote: "other sites give D2, C4 or H6 for the stations that sit on grid lines", rarity: "uncommon",
            opens: "The armory by the holding cells in a police station", directions: "The armory in each of the five police stations: Cheongun Village (F4), NuriGO Mall (H5), Revolution Dam (D3), Pyonghwa Village (C5) and Wolves Stadium (G7). Sites disagree on the floor: a barred cage on the ground floor (dmzmap, dmzt) or the basement (xboxplay; dmzt says basement at Pyonghwa).",
            source: "Spawns loose in the same stations", verify: "May be the same item as the \"Police Station Key\" from the Recon Equipment Kit (DMZ level 19); sites disagree." },
        { id: "fire-station-storage", name: "Fire Station Storage", map: "hajin", area: "Several locations", grids: ["E4", "H6", "D8"], building: { E4: "fire-cheongun", H6: "fire-nurigo", D8: "fire-imjin" }, rarity: "rare",
            opens: "The storage room in a fire station", directions: "Up two floors in the fire stations: brown wooden door. (One site only confirms the doors at E4 and H6.)",
            source: "Spawns loose in those fire stations", verify: "Rarity: Rare on 4 sites, Uncommon on 2." },
        { id: "gun-store-weapons-locker", name: "Gun Store Weapons Locker Key", map: "hajin", area: "Several locations", grids: ["E4", "I6"], building: { E4: "gun-store-cheongun", I6: "gun-store-songdo" }, rarity: "rare",
            opens: "One weapons locker per key, inside a gun store", directions: "Gun stores in west Cheongun Village (E4) and north Songdo Wharf (I6).",
            source: "Explosives Equipment Kit (DMZ level 16), Trap Equipment Kit (level 42), or loot" },
        { id: "black-market-weapons-locker", name: "Black Market Weapons Locker Key", map: "hajin", area: "Several locations", grids: ["C2", "B7"], building: { C2: "black-market-hanrim", B7: "black-market-deadtown" }, gridNote: "one site adds C5 (Pyeonghwa Village)", rarity: "rare",
            opens: "A weapons locker in a black market basement", directions: "Black market basements in Hanrim Village (C2) and Deadtown (B7).",
            source: "Recon Equipment Kit (DMZ level 46), or loot", aka: ["Blackmarket Weapons Locker"] },
        { id: "bank-branch-vault-access", name: "Bank Branch Vault Access", map: "hajin", area: "Several locations", grids: ["F4", "G6", "G7", "G8", "I7"], building: { F4: "hanex-branch-cheongun", G6: "hanex-downtown-branch", G7: "hanex-branch-wolves-north", G8: "hanex-branch-wolves-south", I7: "hanex-branch-songdo" }, gridNote: "one site gives F4, I7, F8", rarity: "rare",
            opens: "The vault of a Hanex Bank branch", directions: "Hanex Bank branches.", source: "Found inside the bank it opens" },

        // ===== HAJIN: unconfirmed (only 1-3 sites list them; doors not all found) =====
        { id: "hajin-art-center", name: "Hajin Art Center", map: "hajin", area: "Unconfirmed", grids: ["G6"], opens: "Unknown", directions: "The Grid.", source: "Unknown", verify: "Only 3 sites list it, with no details." },
        { id: "casino-ground-floor", name: "Heavenly Luck Casino Ground Floor", map: "hajin", area: "Unconfirmed", grids: ["F4"], opens: "Unknown", directions: "Heavenly Luck Casino.", source: "Unknown", verify: "Only 2 sites list it." },
        { id: "grid-side-access", name: "The Grid Side Access", map: "hajin", area: "Unconfirmed", grids: ["G6"], opens: "Unknown", directions: "The Grid.", source: "Unknown", verify: "Only 2 sites list it." },
        { id: "prison-main-atrium", name: "Prison Main Atrium", map: "hajin", area: "Unconfirmed", grids: ["B3"], opens: "Unknown", directions: "14th Political Prison.", source: "Unknown", verify: "Only 2 sites list it." },
        { id: "silo-control-room", name: "Silo Control Room", map: "hajin", area: "Unconfirmed", grids: ["A6"], opens: "Unknown (one site says 6 doors)", directions: "Unknown.", source: "Unknown", verify: "Only 3 sites; one says the door hasn't been found." },
        { id: "helicopter-key", name: "Helicopter Key", map: "hajin", area: "Unconfirmed", grids: ["H6"], opens: "A helicopter (Sky Heist mission item)", directions: "Unknown.", source: "Sky Heist mission", uses: "Mission item", verify: "One site only." },
        { id: "auxiliary-weapon-vault", name: "Auxiliary Weapon Vault", map: "hajin", area: "Unconfirmed", grids: [], opens: "Unknown", directions: "Door not found yet.", source: "Unknown", verify: "Only 2 sites list it." },
        { id: "black-keycard", name: "Black Keycard", map: "hajin", area: "Unconfirmed", grids: [], opens: "Unknown", directions: "Door not found yet.", source: "Unknown", verify: "Only 2 sites list it." },
        { id: "wardens-key", name: "Warden's Key", map: "hajin", area: "Unconfirmed", grids: ["H6"], opens: "A sealed room under NuriGO Mall", directions: "Under NuriGO Mall.", source: "Unknown", verify: "Conflicts with Kang's Arms Incinerator (the Warden's key on other sites)." },

        // ===== X01 =====
        { id: "deep-vault-301", name: "Deep Vault 301", map: "x01", area: "Deep Vault", floor: "Data Center floor", grids: ["C2"], rarity: "legendary",
            opens: "The Deep Vault gate (not used up) and Room 301 (used up)",
            directions: "Through the round vault gate, take the elevator down to rooms 101-106, then the stairs to level 3. Room 301 is the last door, past 303 and 302.",
            source: "The Captain (8 of 8 kills on one site); also loot", uses: "Gate: not used up. Room: used up." },
        { id: "deep-vault-106", name: "Deep Vault 106", map: "x01", area: "Deep Vault", floor: "Data Center floor", grids: ["C2"], gridNote: "some sites say D2", rarity: "legendary",
            opens: "The Deep Vault gate and Room 106", directions: "Elevator down to the lab level, then the corridor past the stairwell painted \"1\".",
            source: "Lt. Tae-Hyun (7 of 7 kills on one site); also loot", uses: "Gate: not used up. Room: used up." },
        { id: "deep-vault-406", name: "Deep Vault 406", map: "x01", area: "Deep Vault", floor: "Data Center floor", grids: ["C2"], gridNote: "one site says D2", rarity: "legendary",
            opens: "The Deep Vault gate and Room 406 (has held 4 safes and an SR-16 Bio Agent Sample)", directions: "Down the stairs painted \"4\", then the railing corridor.",
            source: "On the Executive Room desk (one site: every time; another: not guaranteed)", uses: "Gate: not used up. Room: used up." },
        { id: "x01-vault-access-keycard", name: "X01 Vault Access Keycard", map: "x01", area: "Deep Vault", floor: "Data Center floor", grids: ["C2"], rarity: "",
            opens: "The Deep Vault gate", directions: "The round vault gate on the Data Center floor.", source: "The Captain's body (X01 Orders page 4, \"The Vault\")",
            verify: "Possibly the same item as Deep Vault 301: check in game." },
        { id: "x01-vault-drc-locker", name: "X01 Vault DRC Locker Key", map: "x01", area: "Deep Vault", floor: "Data Center floor", grids: ["C2"], rarity: "ultra",
            opens: "The DRC Weapons Locker in the Deep Vault Core Room (Hajin DRC keys don't work on it)", directions: "The Deep Vault Core Room.", source: "Rare random loot" },
        { id: "executive-room", name: "Executive Room", map: "x01", area: "Admin Offices", floor: "Main Warehouse floor", grids: ["C5"], gridNote: "one site says C4", rarity: "legendary",
            opens: "The Executive Room", directions: "Admin Offices 2nd floor: take the west stairs of the statue atrium into the office with the water cooler. Green double door on its west wall.",
            source: "Encode a Blank Keycard as \"Executive Access\" at the Supply Depot encoder (F2)", aka: ["Executive Access", "Executive Room Keycard", "Executive Access Card"] },
        { id: "maintenance-room", name: "Maintenance Room", map: "x01", area: "Production Assembly", floor: "Data Center floor", grids: ["E5"], rarity: "rare",
            opens: "The Maintenance Room (14 containers)", directions: "Production Assembly top level, by the 3D Printer: SW metal stairs, catwalk, yellow ladder, then concrete stairs. Red no-entry sign.",
            source: "Encode a Blank Keycard as \"Maintenance Access\" at the Supply Depot encoder (F2), or loot", aka: ["Maintenance Access"] },
        { id: "small-test-chamber", name: "Small Test Chamber", map: "x01", area: "Tech Lab", floor: "Data Center floor", grids: ["F4"], gridNote: "one site says E4", rarity: "epic",
            opens: "The Small Test Chamber (its safe has held a Gold Bar or Gold Skull)", directions: "Tech Lab: in from the east side of the Logistics Tunnel, past the reception counter, in front of the security checkpoints.",
            source: "Encode a Blank Keycard as \"Engineering Access\" at the Data Center encoder (I5); Lt. Blix can drop it", aka: ["Engineering Access"] },
        { id: "audit-room", name: "Audit Room", map: "x01", area: "Main Warehouse", floor: "Main Warehouse floor", grids: ["G5"], gridNote: "one site says G4", rarity: "epic",
            opens: "The Audit Room", directions: "Main Warehouse east stairwell: up 2 flights, then down the dark corridor. Red no-entry sign.",
            source: "Encode a Blank Keycard as \"Audit Officer Access\" at the Data Center encoder (I5), or loot", aka: ["Audit Officer Access"] },
        { id: "superintendents-office", name: "Superintendent's Office", map: "x01", area: "Main Warehouse", floor: "Main Warehouse floor", grids: ["E4"], gridNote: "sites also say F4 or E3", rarity: "epic",
            opens: "An office (14 containers)", directions: "The walkway above the Tech Lab: metal door.", source: "Loot; Lt. Blix dropped it once" },
        { id: "chol-min-stash-room", name: "Lt. Chol-Min's Stash Room", map: "x01", area: "Motor Pool", floor: "Main Warehouse floor", grids: ["E7"], gridNote: "one site says D7", rarity: "legendary",
            opens: "Chol-Min's stash room", directions: "Motor Pool: climb the rope in the NW cage, go through the control room, then south along the catwalk to a blue door.",
            source: "Disputed: Lt. Chol-Min (0 of 5 kills on one site), Lt. Tae-Hyun, or loot", verify: "Where it drops is disputed." },
        { id: "archive-closet", name: "Archive Closet", map: "x01", area: "Data Center", floor: "Data Center floor", grids: ["H5"], rarity: "epic",
            opens: "A closet in the server room", directions: "The server room on the Data Center's 2nd storey: red no-entry sign.", source: "Unknown", verify: "Not on codcentral or dmztracker." },
        { id: "encodable-blank-keycard", name: "Encodable Blank Keycard", map: "x01", area: "Keycard Encoder Stations", floor: "Data Center floor", grids: ["F2", "I5"], rarity: "epic",
            opens: "No door of its own: encode it first (about 20 seconds)",
            directions: "Supply Depot encoder (F2): Maintenance or Executive Access. Data Center east edge encoder (I5): Engineering or Audit Officer Access.",
            source: "X01 loot; X01 3D Printer (6 Printed Circuit Board, 8 Control Unit); X01 Orders page 1 (x2)" },
        { id: "staff-emergency-exfil-keycard", name: "Staff Emergency Exfil Keycard", map: "x01", area: "Emergency Egress Shafts", floor: "Both floors", grids: ["E2", "C4"], rarity: "epic",
            opens: "An Emergency Egress shaft: your squad exfils at once (prompt \"Emergency Exfil - Unlock\")",
            directions: "Cargo Bay (E2, Main Warehouse floor) or Medical Wing (C4, Data Center floor).",
            source: "X01 loot; X01 3D Printer; FOB printer recipe from X01 Orders page 4" },
        { id: "super-user-data-access", name: "Super User Data Access Keycard", map: "x01", area: "Supply Depot", floor: "Data Center floor", grids: ["F2"], rarity: "",
            opens: "No door: an Orders item (Water Wading, X01 Orders page 5). Extract with it.",
            directions: "Flooded barracks under the Supply Depot (the bunk room on the left), reachable after the power or lasers are cut in Power Generators.",
            source: "X01 Orders page 5 task", uses: "Orders item" }
    ],

    // ----- Operator traits (DMZ > TRAIT PLANNER) -----
    // From the 19 Dec 2026 research (community sites; the effects are in our own words, not the game's text).
    //   points   - most trait points an Operator can have: one per Dog Tag level, 1 point per row
    //   trees    - the 3 Trait Trees, 9 rows each, filled from the bottom (row 1) up. Row 1 is one random
    //              Minor, rows 2, 4, 5, 7, 8 a choice of 3 random Minors, rows 3, 6, 9 a choice of 2 Majors
    //   majors   - the same for everyone: tree + row (two per row, taking one locks the other out)
    //   minors   - roll at random per Operator; `tree` is only where sites usually list them
    //   prestige - permanent, given at random by Operator Prestige, `prestigeMax` at most
    //   verify   - unconfirmed or single-sourced (shown with a ⚠)
    // Builds are saved by these ids: don't rename them.
    traits: {
        points: 18,
        prestigeMax: 3,
        trees: [
            { id: "warfighter", label: "WARFIGHTER" },
            { id: "scout", label: "SCOUT" },
            { id: "survivalist", label: "SURVIVALIST" }
        ],
        majors: [
            { id: "equipment-professional", name: "Equipment Professional", tree: "warfighter", row: 3, text: "The Lethals and Tacticals you have equipped slowly recharge." },
            { id: "combat-resistance", name: "Combat Resistance", tree: "warfighter", row: 3, text: "Explosives hurt you less and enemy Tacticals are weaker on you." },
            { id: "viper-sense", name: "Viper Sense", tree: "warfighter", row: 6, text: "Hidden from thermal optics and AI targeting." },
            { id: "quick-fix", name: "Quick Fix", tree: "warfighter", row: 6, text: "Health starts coming back sooner after a kill." },
            { id: "possum", name: "Possum", tree: "warfighter", row: 9, text: "Once per match, revive yourself into Last Stand with full health. Not while the squad that killed you is near, until 5 minutes have passed." },
            { id: "adaptive-restock", name: "Adaptive Restock", tree: "warfighter", row: 9, text: "Hostiles drop one more item." },
            { id: "hostile-looter", name: "Hostile Looter", tree: "scout", row: 3, text: "Hostiles sometimes drop an Uncommon ingredient, with a tiny chance of a Rare one." },
            { id: "container-looter", name: "Container Looter", tree: "scout", row: 3, text: "A chance of an extra item in containers." },
            { id: "field-crafting", name: "Field Crafting", tree: "scout", row: 6, text: "Craft from Common printer resources while deployed." },
            { id: "uav-upgrade", name: "UAV Upgrade", tree: "scout", row: 6, text: "Your UAVs reach farther, last longer and become Advanced UAVs." },
            { id: "overwatch", name: "Overwatch", tree: "scout", row: 9, text: "UAV Towers you activate never run out." },
            { id: "thermal-padding", name: "Thermal Padding", tree: "scout", row: 9, text: "Hidden from UAVs. Advanced UAVs see you the way a normal one would." },
            { id: "faster-revive", name: "Faster Revive", tree: "survivalist", row: 3, text: "You revive teammates faster." },
            { id: "consumable-duration", name: "Consumable Duration", tree: "survivalist", row: 3, text: "Consumables last longer." },
            { id: "impact-smokes", name: "Impact Smokes", tree: "survivalist", row: 6, text: "You drop smoke when you're downed." },
            { id: "free-revive", name: "Free Revive", tree: "survivalist", row: 6, text: "Your first Wound is repaired by itself." },
            { id: "numb-the-pain", name: "Numb the Pain", tree: "survivalist", row: 9, text: "Your revives also give Painkiller and Smelling Salts." },
            { id: "die-hard", name: "Die Hard", tree: "survivalist", row: 9, text: "You never bleed out in Last Stand, and getting near an exfil calls it in." }
        ],
        minors: [
            { id: "killing-spree", name: "Killing Spree", tree: "warfighter", text: "Kills extend your active effects, up to twice as long." },
            { id: "free-prep", name: "Free Prep", tree: "warfighter", text: "The Free Loadout comes with a random consumable." },
            { id: "plate-pouch", name: "Plate Pouch", tree: "warfighter", text: "Carry 2 more armor plates. Adds up with Plate Organization." },
            { id: "supplied-drops", name: "Supplied Drops", tree: "warfighter", text: "50% chance of one more container in supply drops, for the whole squad. Adds up.", verify: "One site that has seen 47 of the 48 Minors in game hasn't seen this one yet." },
            { id: "adrenaline-burst", name: "Adrenaline Burst", tree: "warfighter", text: "A kill gives you Tac Sprint back." },
            { id: "lt-hunter", name: "LT Hunter", tree: "warfighter", text: "A Lieutenant Tower shows one more Lieutenant." },
            { id: "final-intel", name: "Final Intel", tree: "warfighter", text: "The final exfil is on your Tac Map from the start." },
            { id: "bounty-intel", name: "Bounty Intel", tree: "warfighter", text: "Buying Bounty Intel costs less." },
            { id: "bounty-hunter", name: "Bounty Hunter", tree: "warfighter", text: "Bounties pay more." },
            { id: "quick-regen", name: "Quick Regen", tree: "warfighter", text: "Health starts coming back slightly sooner." },
            { id: "combat-scanner", name: "Combat Scanner", tree: "warfighter", text: "Downing an Operator sends out one UAV pulse from there." },
            { id: "plate-speed", name: "Plate Speed", tree: "warfighter", text: "Put in armor plates faster." },
            { id: "popcorn-lethals", name: "Popcorn Lethals", tree: "warfighter", text: "Hostiles you hit with a Lethal are more likely to drop Lethals." },
            { id: "popcorn-tacticals", name: "Popcorn Tacticals", tree: "warfighter", text: "Hostiles you hit with a Tactical are more likely to drop Tacticals." },
            { id: "hostile-ammo", name: "Hostile Ammo", tree: "warfighter", text: "Ammo packs from your kills hold twice as much." },
            { id: "quick-knife", name: "Quick Knife", tree: "warfighter", text: "Your gun bash becomes a knife." },
            { id: "cash-ops", name: "Cash Ops", tree: "scout", text: "20% more cash from Ops." },
            { id: "resource-pockets", name: "Resource Pockets", tree: "scout", text: "20% more resources from scrapping." },
            { id: "stealthy", name: "Stealthy", tree: "scout", text: "It takes more kills before a Hunt Squad comes for you." },
            { id: "fast-learner", name: "Fast Learner", tree: "scout", text: "Slightly more Operator XP." },
            { id: "mini-tracker", name: "Mini Tracker", tree: "scout", text: "50% chance of a radar pulse when you loot an unopened container." },
            { id: "key-cash", name: "Key Cash", tree: "scout", text: "Opening a door with a key pays cash, more for rarer keys." },
            { id: "auto-fill", name: "Auto Fill", tree: "scout", text: "Lethals and Tacticals refill from your backpack." },
            { id: "ammo-reserves", name: "Ammo Reserves", tree: "scout", text: "Carry more reserve ammo." },
            { id: "ammo-scavenger", name: "Ammo Scavenger", tree: "scout", text: "Ammo packs give twice as much." },
            { id: "combat-scavenger", name: "Combat Scavenger", tree: "scout", text: "A small chance that hostiles drop an ingredient or a valuable." },
            { id: "field-medic", name: "Field Medic", tree: "scout", text: "Revive allies faster." },
            { id: "investor", name: "Investor", tree: "scout", text: "Slightly more cash when you extract." },
            { id: "pack-rat", name: "Pack Rat", tree: "scout", text: "Hold 20% more resources." },
            { id: "resource-hoarder", name: "Resource Hoarder", tree: "scout", text: "Hold 20% more resources. Adds up with Pack Rat.", verify: "Six sites say 20%; two say the amount isn't known." },
            { id: "resource-management", name: "Resource Management", tree: "scout", text: "Resources over the limit go to the one you have least of." },
            { id: "operator-tracker", name: "Operator Tracker", tree: "scout", text: "See enemy Operators' footprints.", verify: "Maybe seen only once, its tree isn't confirmed, and several sites don't list it." },
            { id: "rescuer", name: "Rescuer", tree: "survivalist", text: "Drag a teammate faster." },
            { id: "consumable-stacker", name: "Consumable Stacker", tree: "survivalist", text: "Using a consumable again adds to its time, up to twice as long." },
            { id: "rad-blocker", name: "Rad Blocker", tree: "survivalist", text: "Less radiation damage." },
            { id: "resupply", name: "Resupply", tree: "survivalist", text: "More ammo from restocks, and 2 more plates from armor boxes." },
            { id: "expedited-extraction", name: "Expedited Extraction", tree: "survivalist", text: "Exfils arrive much faster." },
            { id: "air-superiority", name: "Air Superiority", tree: "survivalist", text: "UAV Towers and SAM Sites last longer." },
            { id: "lucky", name: "Lucky", tree: "survivalist", text: "Better odds of finding something useful when you're short on supplies or under a negative effect." },
            { id: "objective-oriented", name: "Objective Oriented", tree: "survivalist", text: "Op crates are one rarity higher, up to Rare." },
            { id: "fuel-economy", name: "Fuel Economy", tree: "survivalist", text: "Vehicles use less fuel." },
            { id: "faster-learner", name: "Faster Learner", tree: "survivalist", text: "Slightly more Operator XP. Adds up with Fast Learner." },
            { id: "mechanic", name: "Mechanic", tree: "survivalist", text: "Refuel and repair vehicles twice as fast." },
            { id: "metabolism", name: "Metabolism", tree: "survivalist", text: "Slowly get back the health a tourniquet cost you." },
            { id: "deep-breath", name: "Deep Breath", tree: "survivalist", text: "Hold your breath longer underwater." },
            { id: "plate-organization", name: "Plate Organization", tree: "survivalist", text: "Carry 2 more armor plates. With Plate Pouch that makes 10." },
            { id: "strong-arm", name: "Strong Arm", tree: "survivalist", text: "Throw farther, and see where it lands." },
            { id: "rampage", name: "Rampage", tree: "survivalist", text: "Killing an Operator gives you a short Painkiller." }
        ],
        prestige: [
            { id: "viper-sense-pro", name: "Viper Sense Pro", tree: "warfighter", text: "Viper Sense, plus a warning when someone aims at you." },
            { id: "quick-fix-pro", name: "Quick Fix Pro", tree: "warfighter", text: "Health starts coming back at once after a kill." },
            { id: "possum-pro", name: "Possum Pro", tree: "warfighter", text: "Possum, without the tourniquet's health penalty. It doesn't add a second revive to Possum." },
            { id: "adaptive-restock-pro", name: "Adaptive Restock Pro", tree: "warfighter", text: "Adaptive Restock, and the extra item is rarer." },
            { id: "field-crafting-pro", name: "Field Crafting Pro", tree: "scout", text: "Field Crafting at half the cost." },
            { id: "uav-upgrade-pro", name: "UAV Upgrade Pro", tree: "scout", text: "UAV Upgrade, and your minimap shows 1.5 times as much." },
            { id: "overwatch-pro", name: "Overwatch Pro", tree: "scout", text: "Overwatch, and the towers cover a larger area." },
            { id: "thermal-padding-pro", name: "Thermal Padding Pro", tree: "scout", text: "Thermal Padding, and it hides your vehicle too." },
            { id: "impact-smokes-pro", name: "Impact Smokes Pro", tree: "survivalist", text: "The smoke is larger and lasts longer." },
            { id: "free-revive-pro", name: "Free Revive Pro", tree: "survivalist", text: "Your first Wound is repaired by itself, and you can tourniquet while Wounded." },
            { id: "numb-the-pain-pro", name: "Numb the Pain Pro", tree: "survivalist", text: "The effects from your revives last longer." },
            { id: "die-hard-pro", name: "Die Hard Pro", tree: "survivalist", text: "Die Hard, and you move faster in Last Stand." }
        ],
        rules: [
            "18 trait points at most, one for each Dog Tag level. Every row costs 1 point, and a row opens once the one below it is filled, so row 9 costs 9.",
            "Row 1 is one random Minor. Rows 2, 4, 5, 7 and 8 let you choose 1 of 3 random Minors, rows 3, 6 and 9 one of 2 Majors. There's no way to change a pick later.",
            "Majors are the same for every Operator. Minors are random: the same one can turn up in another tree on another Operator, so treat your Minor picks as a wish list.",
            "Operator Prestige needs all 18 points earned. It wipes the regular traits and gives 1 random Prestige trait for good, 3 at most; from the 4th time you can swap one or decline.",
            "Operator Prestige costs $200,000 the 1st time, $300,000 the 2nd and $500,000 after that, plus 2 weapons (3 attachments each the 1st time, then 4), a plate carrier and backpack, and 4 ingredients: Rare the 1st time, Epic the 2nd, Legendary after that. You lose whatever else is in the loadout.",
            "⚠ Not known: whether the same Minor can turn up twice on one Operator. The planner uses each one once."
        ],
        checked: "2026-12-19",
        source: "dmzmap, codcentral, dmztracker.gg, dmztracker.com, codmunity, metaradar, dmzcodex, portalspin, games.gg"
    },

    // ---- REFERENCE (DMZ > REFERENCE): pictures and confirmed notes for things inside DMZ ----
    // For a quick look on a second screen mid-raid. Each page:
    //   id       - stable id (the page and your own notes on it are saved by it: don't rename)
    //   title, summary (one line on the card), map ("hajin" | "x01" | "all"), category (below)
    //   area, floor, grids - where it is (optional)
    //   codes    - [{ code, note }] shown big; codesNote - a line under them
    //   steps    - how to do it, in order (shown numbered), under stepsTitle (default "HOW TO OPEN IT")
    //   spots    - [{ name, grids, floor, lines: [...], verify }]: places (where a code can be, each
    //              bank branch...), under spotsTitle (default "WHERE")
    //   notes    - confirmed notes (one per line)
    //   images   - [{ src, caption, alt }]; the files go in reference/<map>/
    //   keys     - related key ids (each key page links back here)
    //   tags     - extra search words; source, checked, verify - as for keys
    referenceCategories: [
        { id: "codes", label: "DOOR CODES" },
        { id: "rooms", label: "ROOMS & LOOT" },
        { id: "tips", label: "TIPS" }
    ],
    references: [
        { id: "x01-room-202-codes", title: "Room 202 door codes", map: "x01", category: "codes", area: "Deep Vault",
            floor: "Data Center floor (Deep Vault level 2)", grids: ["C2"],
            summary: "A 4-digit keypad door inside the Deep Vault: 1602, 4927, 392?, 856? (8569 opened it in tested runs)",
            codes: [
                { code: "1602", note: "has opened the door (dmzmap)" },
                { code: "4927", note: "reported, not tested" },
                { code: "392?", note: "last digit random: 3922 and 3925 have worked" },
                { code: "856?", note: "last digit random: 8568 and 8569 have worked" }
            ],
            codesNote: "Start with 856?: the guards say \"eight, five, six\" and forget the last digit, so try 0-9. A wrong code turns the keypad red, the right one blue.",
            notes: [
                "No key for this door: it's a keypad (\"Enter Access Code\"). You need to get through the round Deep Vault gate first, with Deep Vault 106, 301 or 406 (or a gate someone already opened).",
                "Where: Deep Vault level 2. Take the stairwell to the landing with a big 2 painted on it, then go past Room 203 to the door with 202 on the wall. Grid C2.",
                "The code: two guards in the small security room just before the Deep Vault gate talk about it. Turn on subtitles. They stop talking once they're alerted or shot.",
                "Codes that have opened it: 1602, 3922, 3925, 8568 and 8569 (dmzmap, 10 Dec). 8569 worked in codcentral's and dmztracker's tested runs.",
                "Inside: 2 safes and 2 chemical storage lockers, plus 2 EMT bags; sometimes an Ultra or Legendary item on a shelf. The safes have paid out an Encrypted Archive and Infantry Invasion Plans, and one run had a $25,000 Gold Bar.",
                "No try limit or alarm for wrong codes is reported (sites don't mention one)."
            ],
            images: [{ src: "reference/x01/room-202-door-codes.jpg", caption: "Your screenshot of gamerant's Vault 202 code list (13 Nov 2026)", alt: "List of codes: 1602, 4927, 392 with a random last digit, 856 with a random last digit" }],
            keys: ["deep-vault-106", "deep-vault-301", "deep-vault-406"],
            tags: ["keypad", "code", "deep vault", "vault 202", "202", "safe", "guards"],
            source: "gamerant (13 Nov 2026, the list in your screenshot), dmzmap (10 Dec), codcentral (22 Nov), dmztracker (12 Dec), cris.ventures; 4-6 sites agree on each note", checked: "12 Dec 2026",
            verify: "Whether the code changes between matches is disputed: dmzmap says it's one of these codes and a code that worked can fail next match; codcentral and others call 8569 the main code." },
        { id: "x01-cargo-bay-keypad", title: "Cargo Bay keypad room", map: "x01", category: "codes", area: "Cargo Bay",
            floor: "Main Warehouse floor", grids: ["E2"],
            summary: "A 4-digit keypad door at the north end of the Cargo Bay: the code is new each match, written in red ink in one of 3 spots",
            codes: [{ code: "????", note: "new every match: read it off the wall" }],
            codesNote: "Sometimes none of the 3 spots has a code that match: then try again next match.",
            steps: [
                "Check the 3 spots below for a 4-digit code written in red ink. No site says how to tell which spot has it, so check them all.",
                "Go to the north end of the Cargo Bay, up the stairs, and look west: the locked keypad door.",
                "Enter the code. No key is needed."
            ],
            spotsTitle: "WHERE THE CODE CAN BE",
            spots: [
                { name: "South bathrooms", lines: ["From the Cargo Bay head south to the bathrooms: on the wall by the urinals (gamerant), \"above the toilets\" (xboxplay)."],
                    verify: "No site gives a floor or grid square." },
                { name: "Control Room whiteboard", floor: "Main Warehouse floor", grids: ["G3", "H2"],
                    lines: ["On the whiteboard. The real Control Room is next to the Power Generators, with the banner \"North Korea Control Room\".",
                        "Not the office with a red \"Control Room\" sign in the Logistics Tunnel: that one's a decoy (gamerfuzion)."],
                    verify: "Grid disputed: G3 (dmzmap) or H2 (dmztracker.com)." },
                { name: "Supply Depot: west office, upstairs", grids: ["F2"],
                    lines: ["Go upstairs in the Supply Depot into the west office. Open the cupboard on the south wall: the code is inside, in red ink."],
                    verify: "The Supply Depot is on the Data Center floor of the tac map; which floor its upstairs office shows on isn't published." }
            ],
            notes: [
                "The code is different every match. If none of the 3 spots has one, the game hasn't generated it that match (gamerant, xboxplay).",
                "Inside: random loot crates. gamerant calls it \"not too impressive\"; cris.ventures says high-tier stash and weapon crates.",
                "A wrong code: no site says what happens. Write it in YOUR NOTES if you find out."
            ],
            tags: ["keypad", "code", "red ink", "cargo bay", "bathroom", "toilets", "urinals", "control room", "whiteboard", "supply depot", "cupboard", "main warehouse"],
            source: "gamerant (12 Nov 2026), xboxplay.games (12 Nov), fanboydestroy (search snippets only), dmzmap X01 map (9 Dec), dmztracker.com (12 Dec), gamerfuzion, cris.ventures", checked: "12 Dec 2026",
            verify: "Only 2 sites give the steps (they agree). The door's grid square is disputed: E2 (ours), F2 (dmzmap's area label, cris.ventures) or E1 (dmztracker.com). One site (cris.ventures) says the code comes from a nearby terminal instead." },
        { id: "hajin-hanex-branch-vaults", title: "Hanex Bank branch vaults", map: "hajin", category: "codes", area: "Hanex Bank branches",
            grids: ["F4", "G6", "G7", "G8", "I7"],
            summary: "A card door, then a 4-digit vault keypad: a note in the same bank gives the first 3 digits, guess the last",
            codes: [{ code: "###?", note: "first 3 digits from the note in the bank, in the order written; guess the last" }],
            codesNote: "The code changes every match. Most sites say the last digit is 0-9 (three say 1-9). dmzradar alone says it's never one of the first three, so try the other digits first. A wrong code turns the keypad red, the right one green; no lockout is reported.",
            steps: [
                "Bring a Car Battery: gas stations (back rooms too), underground garages, UAV trucks, or your Stash. Since Season 1 banks rarely have one inside (dmzmap).",
                "Find the Bank Branch Vault Access card: it spawns in the same bank, often on the teller counter or behind the teller windows.",
                "Put the battery in the sparking power panel (often near the stairs, or in the basement garage).",
                "Swipe the card at the security door (often a red office with a \"No Public Access\" sign), then go down the stairs to the vault.",
                "Find the note with 3 digits somewhere in the bank and enter them plus a guess for the last digit at the vault keypad."
            ],
            spotsTitle: "THE BRANCHES",
            spots: [
                { name: "Cheongun Village", grids: ["F4"],
                    lines: ["South of the main road, east of the roundabout and the clinic.",
                        "Power panel: take the stairs down to the basement garage, the panel is on the left.",
                        "Card door: through the back office. The card has been on the floor behind the teller windows, among loose cash (codcentral).",
                        "Seen in the vault: Cipher Code Ledger, Nuclear Program Files."] },
                { name: "Wolves Stadium (north)", grids: ["G7"],
                    lines: ["North-east of the stadium, on the south edge of The Grid (dmzmap, codcentral, showgamer)."] },
                { name: "Wolves Stadium (south)", grids: ["G8"],
                    lines: ["Just south of the stadium, next to a gas station and a UAV tower (codcentral, dmzradar)."],
                    verify: "Some sites list only one Wolves Stadium branch, and showgamer calls this one unconfirmed. One site also puts a vault at F8." },
                { name: "The Grid (north edge)", grids: ["G6"],
                    lines: ["Across from NuriGO West. The front glass doors take the Downtown Branch Lobby Main key; its back door has been open (dmzmap)."],
                    verify: "dmzmap's home page lists only 3 branches, and one site says neither the card nor the battery spawns here." },
                { name: "North Songdo Wharf", grids: ["I7"],
                    lines: ["At the north end of the wharf. Gas stations nearby for a battery.",
                        "Card: on the teller counters (finalboss, dmzmap; it may move between matches)."],
                    verify: "No site gives the power panel or vault door spots here." }
            ],
            notes: [
                "Where the 3-digit note spawns: somewhere random inside the same bank, a different place each match. No site lists every spot. Seen so far: the lobby desk, the floor near the stairs, the manager's notepad, shelves and tables. Write where you find it in YOUR NOTES.",
                "⚠ At a Wolves Stadium branch: the power panel is on the wall through the doors behind reception, the card door is to the right of reception, and the card has been on the teller counter. Sites don't agree which of the two Wolves Stadium branches this is (it's \"beside a gas station\", which fits the south one).",
                "Inside a vault: two or three safes and loose cash, sometimes a Gold Bar or Gold Skull, and documents such as the Cipher Code Ledger. One Wolves Stadium run (codcentral) came to at least $15,600.",
                "The DMZ Order \"The Vault\" (Orders page 20) needs the Cheongun or a Wolves Stadium branch.",
                "Not the same as the Hanex Bank tower in The Grid (G6): that has two 6-digit vaults on floor 17 (its own page)."
            ],
            keys: ["bank-branch-vault-access", "downtown-branch-lobby-main"],
            tags: ["hanex", "bank", "branch", "vault", "keypad", "code", "note", "car battery", "battery", "power panel", "fuse box", "cheongun", "wolves stadium", "songdo", "wharf", "the grid", "nurigo", "gas station", "safe", "gold"],
            source: "dmzmap (22 Nov, 25 Nov, 4 Dec), codcentral (11 Nov), dmztracker.gg (22 Nov), gamerant (29 Oct, 20 Nov), finalboss (11 Nov), nomaddmzhub (7 Nov), dmzcodex (7 Nov), dmzradar, dmzinteractivemap (16 Nov), showgamer (21 Nov), buymmog (21 Nov), gamersextra (9 Nov), games.gg, mw4field, dexerto (25 Oct)", checked: "12 Dec 2026",
            verify: "Sites list 3 to 5 branches, so the list isn't settled; no site lists every note spot; the last digit is 0-9 on most sites but 1-9 on three." },
        { id: "hajin-hanex-tower-vaults", title: "Hanex Bank tower vaults", map: "hajin", category: "codes", area: "The Grid",
            floor: "Hanex Bank tower, floor 17", grids: ["G6"],
            summary: "Two vaults with 6-digit codes from notes in two locked offices; inside, notes 1/2 + 2/2 make a code for a rooftop supply drop",
            codes: [
                { code: "######", note: "LEFT vault: the note in the Design Center Director's Office" },
                { code: "######", note: "RIGHT vault: the note in the Netshin Security Office" },
                { code: "### ###", note: "Split Authorization Code: note 1/2, then note 2/2" }
            ],
            codesNote: "The vault codes change each match (two runs on gamerfuzion got different codes). Keep any leading zero in the split code.",
            steps: [
                "Get the Design Center Director's Office key and the Netshin Security Office key (one key opens one vault's code).",
                "Open the office and read the \"Vault Access Code\" note on the desk.",
                "Hanex Bank tower: elevator to the top, out to the roof, down the stairs past the \"18\" sign, through the green double doors, one more flight down to floor 17.",
                "Left vault: the Design Center code. Right vault: the Netshin code. 5 safes between them, plus cash.",
                "In the vaults are notes 1/2 and 2/2, 3 digits each. Enter 1/2 then 2/2 at the computer by the helipad on the DBN Headquarters roof (across the street): a plane flies over and drops a supply crate."
            ],
            spotsTitle: "WHERE THE NOTES AND KEYS ARE",
            spots: [
                { name: "Design Center Director's Office (left vault's note)", grids: ["G7"],
                    lines: ["Hanwoori Design Complex, top floor: the locked office directly under the skylight; dmzmap takes the elevator.",
                        "The note is on the desk."],
                    verify: "One site says floor 7, by the staircase on your left from the main doors." },
                { name: "…its key: Minsok Art School",
                    lines: ["The Grid. Go in by the lower entrance and take the zipline up; search the roof and the floor below. Seen on a desk, once next to a laptop. Not every match."],
                    verify: "No grid square published for the school, and one site says the key is random loot instead." },
                { name: "Netshin Security Office (right vault's note)", grids: ["G6"],
                    lines: ["Netshin Tech Complex floor 14, server-room side: turn left, left again, first door on the right.",
                        "The note is the only thing inside."],
                    verify: "Two sites say to go down one floor from the elevator, and one run found it on floor 15." },
                { name: "…its key: Hotel Lucera", grids: ["H7"],
                    lines: ["Top floor: guest rooms 702 / 703 by the cafeteria (703: on the bed or the kitchen table), or the Conference Room past the elevators. Not every match."] },
                { name: "The vaults", grids: ["G6"], floor: "Hanex Bank tower, floor 17",
                    lines: ["Left vault: 2 safes; right vault: 3 (gamerfuzion). The Hanex Guard Station door is between them."] },
                { name: "Rooftop computer (split code)", grids: ["G6"],
                    lines: ["DBN Headquarters roof, by the helipad."] }
            ],
            notes: [
                "Loot seen in the vaults: a $25,000 Gold Bar, Nuclear Program Files, an Encrypted Archive, Ballistic Flight Logs, Regional Combat Notes; another run had a Sanctioned Assassination List and an Air Base Access Card.",
                "The supply drop is called Legendary on 4 sites; one run's crate was \"mostly smelling salts\", and dmzcodex says there's no confirmed special reward.",
                "Hanex Guard Station (Epic key): the door between the vault rooms; 2 weapon lockers, a safe and an equipment case. Not part of the code chain."
            ],
            keys: ["design-center-directors-office", "netshin-security-office", "hanex-guard-station"],
            tags: ["hanex", "bank", "tower", "vault", "floor 17", "6-digit", "code", "note", "split authorization", "supply drop", "dbn", "helipad", "hanwoori", "minsok", "art school", "netshin", "hotel lucera", "703", "gold bar"],
            source: "dmzmap grid-vaults (22 Nov 2026), gamerant (20 Nov, 12 Nov), showgamer (21 Nov), buymmog (21 Nov), gamerfuzion (two runs), dmzcodex, hajindmzkeys (10 Nov), dmzinteractivemap (16 Nov), finalboss (11 Nov), tcno videos (30 Oct, 1 Nov), dexerto (24 Oct)", checked: "12 Dec 2026",
            verify: "Whether the rooftop split code changes each match isn't confirmed (one run got 490351). Where the Design Center key drops is disputed (one site: random loot)." },
        { id: "hajin-casino-security-room", title: "Casino security room", map: "hajin", category: "codes", area: "Cheongun Village",
            floor: "Heavenly Luck Casino, main floor", grids: ["F4"],
            summary: "A 4-digit keypad room on the casino floor with no key: the code is on a small red display on a desk inside, new each match",
            codes: [{ code: "????", note: "new every match: read it off the red display inside" }],
            codesNote: "Every code seen so far was different (7133, 6994, 5584, 6086), so don't try old ones.",
            steps: [
                "Go in the south main doors under the Heavenly Luck sign, cross the lobby past the concierge desk, then go right through the glass double doors into the cashier hall (codcentral). dmzmap puts the door in the hallway beside the counting room vault.",
                "Read the code off the small red display on the desk inside: through the window blinds from the hallway (dmzmap's quick way; codcentral says the blinds hide most of it), or on the cameras.",
                "Cameras: the security station on the upper level (prompt \"Use Security Station - Upper Levels\"). codcentral says it's Camera 08.",
                "Enter the 4 digits at the keypad on the wall at the far end of the glass front. No key is needed."
            ],
            notes: [
                "No key opens this room (codcentral). The Heavenly Luck Casino Ground Floor key isn't for it.",
                "Not the counting room vault next to it: that takes the Counting Room Vault key, and its inner keypad and fingerprint reader do nothing (4 sites).",
                "Inside: filing cabinets, a yellow staff locker, a computer and a wall First Aid Kit. Mostly crafting parts (Binding Catalyst, Nylon Laminate, Biomaterials, Battery, Lightbulb, a Smelling Salts recipe); codcentral puts a run at $2,100 or more.",
                "A wrong code: no site says what happens. Write it in YOUR NOTES if you find out."
            ],
            tags: ["keypad", "code", "casino", "heavenly luck", "security room", "hidden room", "red display", "camera", "camera 08", "security station", "blinds", "cashier", "counting room", "cheongun"],
            source: "dmzmap (casino guide 1 Dec 2026, door codes 4 Dec), codcentral (27 Nov, updated 4 Dec)", checked: "12 Dec 2026",
            verify: "Only 2 written sites, and they place the door differently (the hallway by the counting room, or the cashier hall's glass office: maybe the same room). Camera 08, reading it with the power off, and the loot are each from one site." },
        { id: "hajin-citadel-south-wing-cells", title: "Citadel South Wing cells", map: "hajin", category: "codes", area: "14th Political Prison",
            floor: "The Citadel, South Wing", grids: ["B3"],
            summary: "A 4-digit keypad inside the South Wing: two notes in the open cells give 2 digits each; behind it is the Secondary Control Room key",
            codes: [{ code: "## ##", note: "2 digits from each note: the first pair, then the last pair" }],
            codesNote: "The code, and which cells hold the notes, change every match. Read each note for whether it's the first or last two digits; if it doesn't say, try the downstairs pair first (a community guess, not a rule).",
            steps: [
                "Open the South Wing's outer door with The Citadel South Wing key: the street-side door on the south-west arm of the Y-shaped building.",
                "Search the open cells for two glowing notes with 2 digits each. One can be in a cell you can't open yet; no way around that is confirmed.",
                "Put them in order: each note should say whether it's the first or last pair (2 sites). Some guides say the first pair is downstairs and the second upstairs.",
                "The keypad is under the stairs at the far end of the South Wing, next to the \"Officer's Only\" door. Enter the 4 digits.",
                "Inside: pull the lever to open the red side door. The Citadel Secondary Control Room key is on a desk by two monitors."
            ],
            notes: [
                "The South Wing key opens only the outer door, and another South Wing key won't open the cells keypad (dmzmap, dmzcodex). One site (conquestcapped) says otherwise.",
                "Cell loot is generally poor: the prize is the Secondary Control Room key. That room's cameras open two fences to the northern loot rooms.",
                "Not a code door: the East Wing cells open with 8 K9 Battery Cores.",
                "Ignore posted \"codes\" such as 53 (a fragment) or 72948531 (8 digits, flagged unverified by its own site): the code is new each match.",
                "A wrong code: no site says what happens."
            ],
            keys: ["citadel-south-wing", "citadel-secondary-control-room"],
            tags: ["keypad", "code", "citadel", "prison", "14th political prison", "south wing", "cells", "notes", "lever", "red door", "secondary control room", "officer's only", "y-shaped"],
            source: "dmzmap (4 Dec 2026), dmzcodex (25 Oct, 7 Nov), damnmodz (18 Nov), finalboss (29 Oct), patchcrazy (27 Oct), gamingdeputy (27 Oct), quoramarketing (28 Oct), conquestcapped (28 Oct), codcentral (1 Dec), dmzradar, dexerto (24 Oct), mw4field", checked: "12 Dec 2026",
            verify: "No site quotes the notes' wording or gives the keypad's floor. The downstairs-first order is a community guess. One site says the South Wing key alone gets you past the keypad." },
        { id: "hajin-air-base-armory", title: "Air Base Armory (Transfer Slips)", map: "hajin", category: "codes", area: "Chang-san Air Base",
            floor: "Underground bunker", grids: ["B5"],
            summary: "Operation Iron Citadel: the bunker armory takes the single-use armory card AND a 6-digit code from three Transfer Slips",
            codes: [{ code: "## ## ##", note: "First, Second, Third Segment, in that order" }],
            codesNote: "New every match. Enter the segments in order (First, Second, Third), not the order you found them. The HUD's \"Known Digits\" counter (1/3, 2/3, 3/3) puts them in order for you.",
            steps: [
                "During Operation Iron Citadel, get the Air Base Access Card (Multi Use) and upgrade it to the Air Base Armory Card (Single Use) at the Admin Complex No. 2 server room terminal.",
                "Find the three notes titled \"TRANSFER SLIP – DO NOT FILE\" (\"Item: Armory access code fragment\", \"Authority: Lt. Bale\"). Each is labelled First, Second or Third Segment.",
                "Go into the Air Base Bunker (THREAT: EXTREME): the big doors in the hillside on the south of the base, in through the Entrance Garage, then follow the corridors down. gamerfuzion: down the stairs and drop down twice; about 3 bots wait at the bottom.",
                "At the heavy red-trimmed \"OFFICERS ONLY\" vault door, enter the 6 digits at the keypad (\"ENTER ACCESS CODE\") and swipe the card at the reader on the right. You need both."
            ],
            spotsTitle: "WHERE THE SLIPS HAVE BEEN",
            spots: [
                { name: "Administration: Conference Room",
                    lines: ["On the central (long) meeting table. Both sites that name it found the First Segment here (dtgre, codcentral)."] },
                { name: "Medical wing",
                    lines: ["A desk in the lab near the test tubes (dtgre), or a chair in the waiting room (codcentral): the Second Segment for both. allthings also found \"Second Segment: 28\" on a desk."] },
                { name: "Control Room workstations",
                    lines: ["The Third Segment (dtgre, codcentral). allthings and gamerfuzion found one here too."] },
                { name: "Other spots reported",
                    lines: ["The Recovery Room reception desk, the Administrative Wing Dining Room (east side) and the downstairs Security Wing (gamerant)."],
                    verify: "Second-hand: quoted by dmztracker.gg and itechguides; we couldn't read gamerant's page." }
            ],
            notes: [
                "Inside: the Armory Manifest (mission item), munitions crates, weapon lockers (6 or more on gamerant), a footlocker, a rifle case and the DRC Weapons Locker (needs the Air Base DRC Weapons Locker key).",
                "Seen inside over codcentral's 4 runs: Epic Kastov 762, M4 and Han 86, Rare APOC-338, a 2-plate vest, 3D printer recipes (3-Plate Ballistic Gel Vest, Advanced UAV, Zip Gun), a W.M.D. Manifest ($5,000) and Nuclear Program Files.",
                "Watch for a Colossus: sites say it waits behind the door or comes down the corridor when it opens; one says not reliably.",
                "Patch 23 Nov: the keycard step no longer gets stuck when another team picks up the keycard.",
                "Not the Supreme Leader's Bunker: that's a different door."
            ],
            keys: ["air-base-access-card", "air-base-armory-card", "air-base-drc-locker"],
            tags: ["keypad", "code", "air base", "chang-san", "armory", "bunker", "iron citadel", "transfer slip", "segment", "lt. bale", "bale", "officers only", "colossus", "drc", "6-digit"],
            source: "allthings (21 Oct 2026), dtgre (24 Oct), itechguides (3 Nov), vgkami (30 Oct, 5 Nov), dmztracker.gg (27 Oct, 23 Nov), dmzmap (22 Nov), codcentral (12 Nov, 17 Nov), conquestcapped, gamerfuzion, gamingroute, mw4dmz.site", checked: "12 Dec 2026",
            verify: "Grid B5 (dmzmap, itechguides) or B6 (codcentral), and the floor isn't settled. Whether the slips always spawn in the same rooms is disputed (one site says they no longer do), and so is whether the card and code work outside Operation Iron Citadel (codcentral: yes; conquestcapped, gamingpromax: no)." },
        { id: "hajin-nurigo-mall-security", title: "NuriGO Mall Security (Shopping Hacks)", map: "hajin", category: "codes", area: "NuriGO Mall",
            floor: "Underground parking, \"ENTRANCE 36\"",
            summary: "Operation Shopping Hacks: hack a laptop near Lt. Jang-ui's camp for the 4-digit code, then open the keypad door in the underground parking",
            codes: [{ code: "####", note: "shown in your objective after the laptop hack" }],
            codesNote: "The objective reads \"Use Code #### to Unlock Mall Security\". New every match (codes seen: 1438, 4937, 3129, 7813).",
            steps: [
                "Clear the shops around Lt. Jang-ui's encampment in NuriGO Mall.",
                "Find the laptop on the counter beside a window (dmzcodex), hold to hack it, and wait for Overlord's analysis.",
                "Your objective now reads \"Use Code #### to Unlock Mall Security\".",
                "Go outside and down the underground parking ramp to \"ENTRANCE 36\": the door says \"UNLOCKS VIA KEYPAD – LOCKED\". Enter the code.",
                "Inside, \"Explore the Security Annex\": restart the portable generator (a timing minigame) and decrypt the laptop note on the workbench."
            ],
            notes: [
                "The code only seems to exist during the mission: no site covers opening this door outside Shopping Hacks.",
                "A note nearby says the door is locked for \"bot core v2 testing\" (codcentral). One working K9 Battery Core has been found in a container inside (dmztracker.gg only).",
                "The mission rewards the Coin Mining Den key (NuriGO West). The mall's other keys, Shopping DRC Locker and Jang-ui's Converted Power Room, aren't code doors.",
                "One route (gamerant, second-hand) mentions a second laptop behind the security room."
            ],
            keys: ["coin-mining-den"],
            tags: ["keypad", "code", "nurigo", "mall", "mall security", "shopping hacks", "laptop", "hack", "jang-ui", "entrance 36", "parking", "garage", "security annex", "generator", "k9 battery core"],
            source: "allthings (21 Oct 2026), codcentral (updated 16 Nov), dmzmap (22 Nov), gamingroute (24 Oct), dmzcodex (7 Nov), dmztracker.gg (16 Nov)", checked: "12 Dec 2026",
            verify: "No site gives a grid square (the mall is H6 on dmzmap, the NuriGO police station H5) or the parking level." },
        { id: "hajin-dynamic-op-keypads", title: "Dynamic Op keypads", map: "hajin", category: "tips", area: "Changes each match",
            summary: "Most locked keypad doors around Hajin belong to a Dynamic Op: hold the op and the code shows in your objective",
            codes: [{ code: "####", note: "in your objective once you reach the keypad step" }],
            codesNote: "Every source agrees the code is random each match, so codes posted online won't work.",
            stepsTitle: "HOW IT WORKS",
            steps: [
                "Take the Dynamic Op: from a Dynamic Op phone in the match, or pick it at Deploy. Without it the code doesn't show (dmzmap).",
                "Do the op's steps until the objective reads \"Use Code #### to Unlock ...\". For Broken Resupply you find the code in a safe first.",
                "Go to the marked door (dmzmap: an industrial metal door with a keypad and fingerprint panel, prompt \"ENTER ACCESS CODE\") and enter the code."
            ],
            spotsTitle: "THE OPS",
            spots: [
                { name: "Viral Reckoning",
                    lines: ["Kill the HVT carrying an enemy radio to learn where the scientist is, open the keypad door (\"Use Code #### to Unlock Keypad\"), carry the scientist to the chopper, then plant the explosive on the bio-WMD (or exfil for partial credit).",
                        "Doors seen: Cheongun Outskirts (west Cheongun), DBN HQ, Songdo Wharf (a locker room), Deadtown (one player)."] },
                { name: "Broken Resupply",
                    lines: ["Hack the Comms Server, defend it, loot the marked item from the trunk, find the keypad code in the safe, use the code, then plant the bomb on the WMD (red barrels behind the door).",
                        "Seen: a green safe in a NuriGO West back office; a Compound Charlie safe with a Cheongun Village keypad."] },
                { name: "Dead Man's Cache",
                    lines: ["\"Use Code #### to Unlock the HVT's Room\": behind the door a laptop lets you \"Download HVT Cache Location\".",
                        "Doors seen: Songdo Wharf; Imjin Farmland, a yellow door \"Dr. Sung's Office\" (one site)."],
                    verify: "dmzcodex's page for this op doesn't mention a keypad." }
            ],
            notes: [
                "Official fix (20 Oct Early Access notes): some ops could put the code safe in a locked space. If you can't reach the safe, that's this old bug.",
                "One site (dtgre) gives 1957 for Broken Resupply as if it were fixed; every other site says the code changes.",
                "A wrong code: no site says what happens."
            ],
            tags: ["keypad", "code", "dynamic op", "dynamic ops", "viral reckoning", "broken resupply", "dead man's cache", "scientist", "safe", "wmd", "hvt", "objective", "phone", "deploy"],
            source: "dmzmap (dynamic ops 6 Dec 2026, door codes 4 Dec, Cheongun Outskirts 27 Oct), codcentral (7 Dec), dmzradar, dmzcodex (22 Oct, 1 Nov), dtgre (21, 24 Oct), gamerfuzion, dmztracker.gg (3 Nov), mw4.gg patch notes (21 Oct)", checked: "12 Dec 2026",
            verify: "Where each op's door is changes: the places listed are only ones players have reported." },
        { id: "all-campaign-codes-warning", title: "Campaign codes don't work in DMZ", map: "all", category: "tips",
            summary: "Codes from the campaign mission Stranded (0024, 8609...) are campaign-only: they open nothing in DMZ",
            notes: [
                "The Stranded mission's codes are fixed and campaign-only: 0024, 8609, 0078, 0600, 1234, 6789, 0330, 0008. They do nothing in DMZ (dmzradar, mw4field, conquestcapped, mw4dmz.site, gamingroute).",
                "Other campaign codes, such as the Escape safe's 8410, don't apply either.",
                "DMZ keypad codes are new every match (X01 Room 202 may be the one exception): get them in the raid, from a note, a display or your objective. The other DOOR CODES pages say where."
            ],
            tags: ["campaign", "stranded", "escape", "keypad", "code", "0024", "8609", "0078", "0600", "1234", "6789", "0330", "0008", "8410"],
            source: "dmzradar, mw4field, conquestcapped, mw4dmz.site, gamingroute (24 Oct 2026)", checked: "12 Dec 2026" }
    ],

    // ---- MAP (DMZ Loadout > MAP) ----
    // Hajin, stitched from the owner's own in-game map screenshots (30 Nov 2026) with match
    // icons cleaned off. The image is in maps/hajin/ as zoom-level tiles; rebuild them with
    // tools/build-map-tiles.js (see the README). Map pixels: x right, y down, (0, 0) = top-left
    // corner of A0. The game grid is 10 x 10 (A-J, 0-9), each square size / 10 px.
    // Names (x, y = centre of the name as the game prints it, read off the screenshots):
    //   regions: shown fully zoomed out; pois: the main places, shown one zoom step in.
    //   Smaller places' names are part of the image itself and appear as you zoom in, as in game.
    // X01 has no map yet (no screenshots).
    maps: {
        hajin: {
            label: "HAJIN",
            dir: "maps/hajin", size: 4456, tileSize: 512, levels: 5,
            columns: "ABCDEFGHIJ", rows: 10,
            regions: [
                { name: "NORTH KOREA", x: 979, y: 2030 },
                { name: "RUSSIA", x: 2341, y: 1062 }
            ],
            pois: [
                { name: "14TH POLITICAL PRISON", x: 889, y: 1675 },
                { name: "CHANG-SAN AIR BASE", x: 610, y: 2495 },
                { name: "CHEONGUN VILLAGE", x: 2530, y: 2095 },
                { name: "HANEUL NUCLEAR REACTOR", x: 3616, y: 1979 },
                { name: "MIRAE GENERAL HOSPITAL", x: 2610, y: 2432 },
                { name: "NURIGO MALL", x: 3254, y: 2697 },
                { name: "CHEONWANG PEAK ARRAY", x: 2250, y: 3014 },
                { name: "THE GRID", x: 3014, y: 3041 },
                { name: "SONGDO WHARF", x: 3727, y: 3225 },
                { name: "DEADTOWN", x: 820, y: 3143 },
                { name: "IMJIN FARMLAND", x: 1521, y: 3465 },
                { name: "WOLVES STADIUM", x: 2746, y: 3463 },
                { name: "HAJIN RIVER HEIGHTS", x: 2900, y: 3641 }
            ],
            // LAYERS (the LAYERS button on the map): things you can switch on and off.
            //   layers: { group (heading in the panel), id, short (one line on a pin's card), posNote (how exact the
            //             positions are, if not codmunity's), label, icon (1-3 characters on the pin),
            //             note (what to know), source }
            //   spots:  { id (don't rename), layer, name, grid, x, y, notes, verify, spawn,
            //             bossId (Lieutenants, Commanders: opens the Boss Board page), refId (opens a REFERENCE page),
            //             routeId (Commanders: the area it highlights),
            //             extra (only some sites list it) }
            // x, y given (20 Dec 2026): read off the icon in the owner's own Tac Map screenshots
            //   (map-screenshots/<square>.png) where it shows: the supplies, gas, compounds, fortresses, most
            //   UAV and hunt towers, 3 SAM sites, 3 exfils. The rest are converted from codmunity.gg's map
            //   with x = cx * 0.43906 + 89.9, y = cy * 0.41202 + 31.8, fitted on the 11 police and fire
            //   stations; it lands within about 15 px of the icons (3% of a square). (The 12 Dec conversion
            //   was 40 to 85 px off.) The Commanders' areas are placed by hand on the map's own names.
            //   A pin that lands up to about 30 px over a grid line is kept just inside the square the
            //   sites agree on.
            // No x, y: only the grid square is known, so the pin goes in the middle of the square.
            // Research: mw4-researcher map-layers run, 12 Dec 2026 (codmunity, gamerant, metaradar 8 Dec,
            // codcentral 4 Dec, dmzmap 5-12 Dec, dmztracker.com, dmzinteractivemap, hajindmzkeys, conquestcapped).
            layers: [
                { group: "GET OUT", id: "exfil", label: "EXFILS", icon: "EX",
                    note: "A fixed pool of exfil spots: only 3 (maybe 4) are open each match, and only the open ones show on your Tac Map (green smoke). Late in the match the FINAL EXFIL appears once the others close, usually in the far north-west by the North Fork river. Radiation starts spreading at about 30 minutes and closes exfils inside it.",
                    source: "dmzmap (22-23 named spots, 5 Dec 2026), codcentral (4 Dec, 12 deployments), hajindmzkeys (10 Nov), conquestcapped; positions from codmunity's pin in the same square" },
                { group: "THREATS", id: "fortress", label: "FORTRESSES", icon: "F",
                    note: "The 7 strongholds on the Tac Map's fortress layer: heavy AI, and most are a Lieutenant's home.",
                    source: "metaradar (8 Dec 2026), codmunity, dmzmap; codcentral counts 8 \"Strongholds\"" },
                { group: "THREATS", id: "compound", short: "A fortified military position: better loot, intel and armoured vehicles, and at least one safe.", posNote: "the official Tac Map marker in your own screenshots (30 Nov 2026)", label: "COMPOUNDS", icon: "C",
                    note: "6 fortified military positions (Compound Alpha to Foxtrot on the Tac Map): better loot, intel and armoured vehicles (often an LTV), and going loud pulls the whole garrison. Every compound has at least one safe (codcentral).",
                    source: "the official Tac Map markers (StevenChristie/DMZ official-markers.json, 21 Oct 2026, the data codmunity shows), converted to our map; allthings.how (21 Oct 2026), mw4.gg (5 Oct), metaradar (8 Dec), codcentral (4 Dec), dmzmap (12 Dec). dmzcodex counts 7" },
                { group: "THREATS", id: "lieutenant", label: "LIEUTENANTS", icon: "LT",
                    note: "Home areas, not exact spawns: no site has a spawn list. A Lieutenant may not be on the map every match; Boss Board intel ($25,000) guarantees one and pings it. Click a pin to open the Lieutenant's Boss Board page.",
                    source: "codcentral (4 Dec 2026), dmztracker.com (map 26 Nov, bosses 9 Nov), dmzinteractivemap (17 Nov), gamerant (15 Nov), conquestcapped (28 Oct), dmzcodex (2 Dec), dmzmap, hajindmzkeys" },
                { group: "THREATS", id: "lt-tower", label: "HUNT TOWERS", icon: "☠",
                    note: "Lieutenant Hunt Towers (skull icon, free): climb it and use the terminal at the top to mark the area of the NEAREST living Lieutenant. Counts for the Hunter Order. Most sites list 5; two list 7 (the 2 extras are marked).",
                    source: "codmunity, gamerant (24 Oct 2026), metaradar (8 Dec), dmzmap, dmztracker.com, codcentral, dmzinteractivemap, allthings.how (21 Oct)" },
                { group: "COMMANDERS", id: "cmd-tank", posNote: "the middle of an area, placed by hand on the place sites name (not a spawn point or a route)", short: "Drives local road loops in a few areas: the shading is where sites find it, not an exact route. Shows on the Tac Map only when you're near.", label: "TANK", icon: "TK",
                    note: "The Main NK Battle Tank patrols the roads in a few parts of the map, looping locally (no site publishes its route or a fixed spawn). dmzmap names 4 route areas; the shading is each area, not the road it takes. It shows on the Tac Map (a gold tank in a black diamond) only once you're close. Some matches have more than one (codcentral: one to five).",
                    source: "dmzmap Battle Tank guide (30 Nov 2026), codcentral (20 Nov, map 4 Dec), dmztracker.com (26 Nov), dmzinteractivemap (17 Nov), gamerfuzion, conquestcapped (28 Oct), allthings.how (21 Oct), dmzcodex (13 Nov)" },
                { group: "COMMANDERS", id: "cmd-colossus", posNote: "the middle of an area, placed by hand on the place sites name (not a spawn point or a route)", short: "Walks around with no fixed route or spawn: the shading is where sites have found him. Shows on the Tac Map only when you're near.", label: "COLOSSUS", icon: "CO",
                    note: "Colossus walks around Hajin with no route and no fixed spawn in free roam; he shows on the Tac Map (with a banner naming the area) only when you're close. Solid areas are on 3+ sites, dashed ones on one site. Two fixed spots are mission-only: the Chang-san Air Base bunker armory (Operation Iron Citadel) and the reactor boathouse (Operation Fallen Ember).",
                    source: "codcentral (19 Nov 2026, map 4 Dec), dmztracker.com (26 Nov), dmztracker.gg (2 Dec), dmzcodex (31 Oct), allthings.how (21 Oct), metaradar (3 Dec), dmzmap (12 Dec), dmzinteractivemap (17 Nov), theclick (5 Dec), conquestcapped (28 Oct), gamerant (15 Nov), games.gg (2 Dec), official 5 Nov and 23 Nov patch notes" },
                { group: "COMMANDERS", id: "cmd-deathstalker", posNote: "the middle of an area, placed by hand on the place sites name (not a spawn point or a route)", short: "Flies; it's sent after squads whose threat level climbs. The shading is where it's seen most.", label: "DEATHSTALKER", icon: "DS",
                    note: "Deathstalker has no route or fixed spot: it's sent after a squad whose threat level has climbed, so it can come to you anywhere. It's seen most over the east of the city (The Grid / DBN HQ, NuriGO Mall, Songdo Wharf). There can be more than one; codcentral says another comes about 7-8 minutes after one is destroyed.",
                    source: "dmzmap (7 Dec 2026), dmzinteractivemap (17 Nov), dmztracker.gg (1 Dec), codcentral (3 Dec), dmzcodex (23 Oct), dmztracker.com (26 Nov), allthings.how (21 Oct), gamerant (15 Nov), metaradar, conquestcapped, finalfantasyxivhelp (28 Nov)" },
                { group: "INTEL & SIDE OPS", id: "uav", label: "UAV TOWERS", icon: "UAV",
                    note: "15 possible spots (the sites list 14; your own screenshot shows another south of The Grid), but only some get a tower each match (2 Nov patch: randomised and cut by 40%). Deadtown always has one. A tower pings AI and players on the Tac Map and pays DMZ cash (about $2,000 per one site); enemies can steal it back.",
                    source: "official 2 Nov 2026 patch notes (metaradar's copy), codmunity, gamerant (24 Oct), metaradar (8 Dec), dmzmap, codcentral" },
                { group: "INTEL & SIDE OPS", id: "sam", short: "Capture it through its Side Op and it shoots at enemy aircraft.", posNote: "on the SAM icon in your own Tac Map screenshots (30 Nov 2026), except The Grid (west): one site only, not in your screenshots", label: "SAM SITES", icon: "SAM",
                    note: "Capture one through its Side Op (hack the control computer, then defend it): it then fires on enemy aircraft, handy against Deathstalkers. Enemies can take it back if you move too far away. Not on the official marker list. Your own Tac Map screenshots show 8 (dmzmap counts 8 too; other sites say 14 or 17). A 9th, The Grid (west), comes from one site only and doesn't show in your screenshots.",
                    source: "your own Tac Map screenshots (30 Nov 2026, positions); portalspin (20 Oct 2026); what they do: allthings.how, mw4.gg, metaradar, dmzcodex (12 Dec). Counts: dmzmap 8, codcentral 14, dmzcodex 17" },
                { group: "INTEL & SIDE OPS", id: "bounty", short: "See Wanted players, buy intel on them, or pay down your own bounty.", label: "BOUNTY STATIONS", icon: "$",
                    note: "A field radio terminal (rugged laptop): see Wanted players, buy intel on one (shows their area on the Tac Map), or pay DMZ cash from your bank to cut or clear your own bounty (one site: each Reduce Bounty costs half your current bounty). Grid squares only.",
                    source: "codcentral (map 4 Dec 2026, bounty guide 7 Nov), dmzcodex (12 Dec), allthings.how (21 Oct), mw4.gg, metaradar. codcentral counts 5, dmzcodex 4" },
                { group: "SUPPLIES", id: "ammo-cache", short: "Restock ammo and armour plates, then it has a cooldown.", posNote: "the official Tac Map marker in your own screenshots (30 Nov 2026)", label: "AMMO & ARMOR", icon: "AC",
                    note: "Ammo & Armor Caches: restock ammo and armour plates, then wait out a cooldown (no site gives its length). Often inside enemy compounds.",
                    source: "the official Tac Map markers (StevenChristie/DMZ official-markers.json, 21 Oct 2026, the data codmunity shows), converted to our map; metaradar (8 Dec 2026), allthings.how, mw4.gg, codcentral (4 Dec), dmzmap. Counts: 28 official, dmzcodex 29, codcentral 30" },
                { group: "SUPPLIES", id: "clinic", short: "Medical loot. Injured players get ambushed here.", posNote: "the official Tac Map marker in your own screenshots (30 Nov 2026)", label: "CLINICS", icon: "+",
                    note: "Green on the Tac Map: medical loot. Injured players get ambushed here. 7 official markers; Deadtown's clinic (2 sites) is marked extra.",
                    source: "the official Tac Map markers (StevenChristie/DMZ official-markers.json, 21 Oct 2026, the data codmunity shows), converted to our map; allthings.how (21 Oct 2026), mw4.gg, metaradar (8 Dec), codcentral (4 Dec), dmzcodex (12 Dec). Counts: 7 official and dmzmap, metaradar 8, codcentral 9, dmzcodex 10" },
                { group: "SUPPLIES", id: "police-station", short: "Military gear and a locked Armory.", posNote: "on the station: the official Tac Map marker in your own screenshots (30 Nov 2026), not the exact door", label: "POLICE STATIONS", icon: "PD",
                    note: "Blue on the Tac Map: military gear and a locked Armory (the Police Station Armory key); some have roof access.",
                    source: "the official Tac Map markers (StevenChristie/DMZ official-markers.json, 21 Oct 2026, the data codmunity shows), converted to our map; allthings.how (21 Oct 2026), mw4.gg, metaradar (8 Dec), codcentral (4 Dec), dmzcodex (12 Dec)" },
                { group: "SUPPLIES", id: "fire-station", short: "Radiation gear (for the reactor) and parachutes.", posNote: "on the station: the official Tac Map marker in your own screenshots (30 Nov 2026), not the exact door", label: "FIRE STATIONS", icon: "FS",
                    note: "Red on the Tac Map: radiation gear (needed for the Haneul reactor) and parachutes. Expect a garrison.",
                    source: "the official Tac Map markers (StevenChristie/DMZ official-markers.json, 21 Oct 2026, the data codmunity shows), converted to our map; allthings.how (21 Oct 2026), mw4.gg, metaradar (8 Dec), codcentral (4 Dec), dmzcodex (12 Dec)" },
                { group: "VEHICLES", id: "gas", short: "Repair and refuel vehicles and helicopters, refill gas cans. Car Batteries often spawn here.", posNote: "the official Tac Map marker in your own screenshots (30 Nov 2026)", label: "GAS STATIONS", icon: "⛽",
                    note: "Repair and refuel ground vehicles and helicopters, and refill gas cans you carry. Car Batteries spawn mostly at gas stations (back rooms too) and in UAV trucks, but not every time; you need them for the Hanex Bank vault fuse box and the Mechanic Order's radar trucks.",
                    source: "the official Tac Map markers (StevenChristie/DMZ official-markers.json, 21 Oct 2026, the data codmunity shows), converted to our map; allthings.how (21 Oct 2026), mw4.gg (5 Oct), metaradar (8 Dec), portalspin (19 Oct), dmzcodex (12 Dec: same 18 squares); Car Batteries: dmzinteractivemap (16 Nov), dmzradar (20 Oct), dmzcodex (24 Oct). codcentral counts 24" },
                { group: "VEHICLES", id: "marine-gas", short: "Repair and refuel boats.", posNote: "the official Tac Map marker in your own screenshots (30 Nov 2026)", label: "MARINE GAS", icon: "⚓",
                    note: "Small jetties with two pumps: repair and refuel boats (Armored Patrol Boats, RHIBs). Two sites say a carefully parked car or helicopter can use them too.",
                    source: "the official Tac Map markers (StevenChristie/DMZ official-markers.json, 21 Oct 2026, the data codmunity shows), converted to our map; allthings.how (21 Oct 2026), mw4.gg, metaradar (8 Dec), dmzcodex (12 Dec)" },
                { group: "DOORS", id: "code-door", label: "CODE DOORS", icon: "#",
                    note: "Keypad doors that have a REFERENCE page (how to get the code). Grid squares only: the pin sits in the middle of the square.",
                    source: "The REFERENCE pages (12 Dec 2026)" }
            ],
            spots: [
                // ----- Exfils (dmzmap's named list) -----
                { id: "exfil-jayon-warehouses", layer: "exfil", name: "Jayon Warehouses", grid: "B2", x: 596, y: 1153,
                    notes: "Not on dmzmap's home-page list of 22, so it may be the final exfil's spot (hajindmzkeys marks a final exfil in B2)." },
                { id: "exfil-revolution-dam", layer: "exfil", name: "Revolution Dam", grid: "D3", x: 1585, y: 1427 },
                { id: "exfil-tong-il-1", layer: "exfil", name: "Tong-il Village · 1", grid: "D4", x: 1700, y: 1820 },
                { id: "exfil-tong-il-2", layer: "exfil", name: "Tong-il Village · 2", grid: "D4", x: 1536, y: 1915 },
                { id: "exfil-russian-border-east", layer: "exfil", name: "Russian Border Crossing (East)", grid: "G4",
                    verify: "codmunity has no pin here, so it sits in the middle of G4." },
                { id: "exfil-pyonghwa", layer: "exfil", name: "Pyonghwa Village", grid: "C4", x: 1324, y: 2164 },
                { id: "exfil-cheongun-outskirts", layer: "exfil", name: "Cheongun Outskirts", grid: "E4", x: 2066, y: 2193 },
                { id: "exfil-cheongun-village", layer: "exfil", name: "Cheongun Village", grid: "E5", x: 2226, y: 2229,
                    verify: "On the corner of E4, F4, E5 and F5: codmunity's pin lands just inside F4." },
                { id: "exfil-air-base-north", layer: "exfil", name: "Chang-san Air Base (north)", grid: "B5", x: 624, y: 2277 },
                { id: "exfil-air-base-east", layer: "exfil", name: "Chang-san Air Base (east)", grid: "C5", x: 1055, y: 2606,
                    verify: "Where your own screenshot (30 Nov 2026) shows an exfil; codmunity's pin in C5 is about a third of a square further north." },
                { id: "exfil-air-base-southeast", layer: "exfil", name: "Chang-san Air Base (south-east)", grid: "B6", x: 842, y: 2675 },
                { id: "exfil-air-base-south", layer: "exfil", name: "Chang-san Air Base (south)", grid: "B6", x: 545, y: 2757 },
                { id: "exfil-imjin-suburb-c6", layer: "exfil", name: "Imjin Suburb (C6)", grid: "C6", x: 1190, y: 2794,
                    verify: "codmunity has two pins in C6; this is the southern one." },
                { id: "exfil-imjin-suburb-d6", layer: "exfil", name: "Imjin Suburb (D6)", grid: "D6",
                    verify: "codmunity has no pin in D6, so it sits in the middle of the square." },
                { id: "exfil-construction-zone", layer: "exfil", name: "Construction Zone (near Hanex Bank)", grid: "H6", x: 3310, y: 3025 },
                { id: "exfil-deadtown", layer: "exfil", name: "Deadtown", grid: "B7", x: 727, y: 3349,
                    verify: "codmunity has two pins in B7; this is one of them." },
                { id: "exfil-wolves-ne", layer: "exfil", name: "Wolves Stadium (north-east)", grid: "G7", x: 2846, y: 3243 },
                { id: "exfil-wolves-beside", layer: "exfil", name: "Wolves Stadium (beside)", grid: "G7", x: 2748, y: 3362 },
                { id: "exfil-wolves-south", layer: "exfil", name: "Wolves Stadium (south)", grid: "G7", x: 2787, y: 3528,
                    verify: "Position from the nearest codmunity pin." },
                { id: "exfil-wolves-sw", layer: "exfil", name: "Wolves Stadium (south-west)", grid: "F8", x: 2603, y: 3733 },
                { id: "exfil-songdo-pier-1", layer: "exfil", name: "Songdo Pier · 1", grid: "I7", x: 4009, y: 3289 },
                { id: "exfil-songdo-pier-2", layer: "exfil", name: "Songdo Pier · 2", grid: "I7", x: 3923, y: 3333 },
                { id: "exfil-river-heights", layer: "exfil", name: "Hajin River Heights", grid: "F8", x: 2609, y: 3923,
                    verify: "Your own screenshot (30 Nov 2026) shows an exfil here, and dmzmap puts this one in F8, though River Heights' towers are in H8." },

                // ----- Commanders: roaming areas and pins (13 Dec research: no site publishes a route) -----
                { id: "tank-grid-nurigo-pin", layer: "cmd-tank", bossId: "tank", routeId: "tank-grid-nurigo", name: "Tank: The Grid / NuriGO Mall", grid: "H6", x: 3150, y: 2800,
                    notes: "Downtown roads along the north and east sides (dmzmap). Reported: the street by City Hall south of the mall, the road by the police station north of it, between City Hall and DBN HQ, and under the trees in NuriGO West (codcentral). The most-reported area (7+ sites)." },
                { id: "tank-songdo-pin", layer: "cmd-tank", bossId: "tank", routeId: "tank-songdo", name: "Tank: Songdo Wharf / Construction Zone", grid: "H7", x: 3550, y: 3300,
                    notes: "Driving in circles at the wharf, east of The Grid (dmzmap); the beach side of Songdo Wharf and by the excavator in the Construction Zone (codcentral). 5 sites.",
                    verify: "The Construction Zone is H6 on codcentral, H7 on dmzinteractivemap." },
                { id: "tank-imjin-pin", layer: "cmd-tank", bossId: "tank", routeId: "tank-imjin", name: "Tank: Imjin Farmland", grid: "D8", x: 1450, y: 3720,
                    notes: "Usually just south of the rice silos (dmzmap); on the road just west of the Rice Mill, then further west (codcentral). 3 sites.",
                    verify: "D8 on codcentral, D7 on dmztracker.com." },
                { id: "tank-casino-pin", layer: "cmd-tank", bossId: "tank", routeId: "tank-casino", name: "Tank: south of Heavenly Luck Casino", grid: "F4", x: 2420, y: 2180,
                    notes: "Back and forth on the main road south of the casino (dmzmap); in front of the casino in Cheongun Village (codcentral). 4 sites.",
                    verify: "F4 on codcentral, E4 / F4 on dmzinteractivemap." },
                { id: "tank-wolves-pin", layer: "cmd-tank", bossId: "tank", routeId: "tank-wolves", name: "Tank: Wolves Stadium", grid: "G7", x: 2746, y: 3463, extra: true,
                    verify: "Only gamerfuzion (usually found here on its earlier runs) and one dmzinteractivemap report." },
                { id: "colossus-citadel-pin", layer: "cmd-colossus", bossId: "colossus", routeId: "colossus-citadel", name: "Colossus: The Citadel", grid: "B3", x: 863, y: 1578,
                    notes: "The Citadel / 14th Political Prison (6 sites)." },
                { id: "colossus-cheonwang-pin", layer: "cmd-colossus", bossId: "colossus", routeId: "colossus-cheonwang", name: "Colossus: Cheonwang Peak Array", grid: "F6", x: 2300, y: 3000,
                    notes: "At the gate (7 sites)." },
                { id: "colossus-cheongun-pin", layer: "cmd-colossus", bossId: "colossus", routeId: "colossus-cheongun", name: "Colossus: Cheongun Village", grid: "F4", x: 2400, y: 2100,
                    notes: "Patrolling the village (5 sites).",
                    verify: "F4 on codcentral, E4 on dmztracker.com." },
                { id: "colossus-songdo-pin", layer: "cmd-colossus", bossId: "colossus", routeId: "colossus-songdo", name: "Colossus: Songdo Wharf", grid: "I7", x: 3727, y: 3225,
                    notes: "Patrolling the wharf (5 sites); dmzinteractivemap: the construction site (H7)." },
                { id: "colossus-grid-pin", layer: "cmd-colossus", bossId: "colossus", routeId: "colossus-grid", name: "Colossus: The Grid", grid: "G6", x: 2980, y: 3080,
                    notes: "In most matches south of the central crossroads (dmztracker.com); near Netshin and the south edge (codcentral); near Donpyeong Gate (conquestcapped).",
                    verify: "G6 or G7: sites differ." },
                { id: "colossus-reactor-pin", layer: "cmd-colossus", bossId: "colossus", routeId: "colossus-reactor", name: "Colossus: Haneul Nuclear Reactor", grid: "I4", x: 3616, y: 1979,
                    notes: "The reactor yard (codcentral, metaradar, dmzinteractivemap)." },
                { id: "colossus-wolves-pin", layer: "cmd-colossus", bossId: "colossus", routeId: "colossus-wolves", name: "Colossus: Wolves Stadium", grid: "G7", x: 2746, y: 3463,
                    notes: "codcentral, conquestcapped." },
                { id: "colossus-re-education-pin", layer: "cmd-colossus", bossId: "colossus", routeId: "colossus-re-education", name: "Colossus: Re-Education Center", grid: "B7", x: 795, y: 3265, extra: true,
                    verify: "codcentral only." },
                { id: "colossus-imjin-c8", layer: "cmd-colossus", bossId: "colossus", name: "Colossus: Imjin Farmland (C8)", grid: "C8", extra: true,
                    verify: "codcentral only." },
                { id: "colossus-nurigo-south", layer: "cmd-colossus", bossId: "colossus", name: "Colossus: south of NuriGO Mall (H7)", grid: "H7", extra: true,
                    verify: "codcentral only." },
                { id: "colossus-iron-citadel", layer: "cmd-colossus", bossId: "colossus", name: "Colossus: Air Base bunker armory (Operation Iron Citadel)", grid: "B6",
                    notes: "Always behind the armory door in Operation Iron Citadel (5+ sites). Mission only: not a free-roam spawn.",
                    verify: "B6 on codcentral's guide and dmzinteractivemap; B5 on codcentral's map." },
                { id: "colossus-fallen-ember", layer: "cmd-colossus", bossId: "colossus", name: "Colossus: reactor boathouse (Operation Fallen Ember)", grid: "I4", x: 3732, y: 1837,
                    notes: "A final boss of Operation Fallen Ember, near the Haneul Nuclear Reactor's boathouse (official 23 Nov patch notes). Carries the Boathouse Key. Mission only." },
                { id: "deathstalker-dbn", layer: "cmd-deathstalker", bossId: "deathstalker", routeId: "deathstalker-east", name: "Deathstalker: The Grid / DBN Headquarters", grid: "G6", x: 3068, y: 2917,
                    notes: "Over DBN HQ, its roof and helipad (8+ sites); also over Hanex Bank (2 sites)." },
                { id: "deathstalker-nurigo", layer: "cmd-deathstalker", bossId: "deathstalker", routeId: "deathstalker-east", name: "Deathstalker: NuriGO Mall", grid: "H6", x: 3254, y: 2697,
                    notes: "Over NuriGO Mall / NuriGO West (7 sites); one site gives a flight path over Compound Delta / Expressway No. 1 (H5)." },
                { id: "deathstalker-songdo", layer: "cmd-deathstalker", bossId: "deathstalker", routeId: "deathstalker-east", name: "Deathstalker: Songdo Wharf", grid: "I7", x: 3727, y: 3225,
                    notes: "Often hovers over the wharf (dmztracker.com; one more site)." },
                { id: "deathstalker-anywhere", layer: "cmd-deathstalker", bossId: "deathstalker", name: "Deathstalker: anywhere at high threat", grid: "F4",
                    notes: "Sent after a squad whose threat level has climbed (dmzmap, dmzinteractivemap, dmztracker.gg), so it can turn up anywhere. Also seen over Cheongun Village (F4), and once each over the Construction Zone, The Citadel, Imjin Farmland, Deadtown and Wolves Stadium (codcentral, gamerfuzion)." },

                // ----- UAV towers (14 candidate spots) -----
                { id: "uav-prison", layer: "uav", name: "14th Political Prison", grid: "B3", x: 788, y: 1588, spawn: "random" },
                { id: "uav-air-base", layer: "uav", name: "Chang-san Air Base", grid: "B5", x: 705, y: 2438, spawn: "random",
                    verify: "Your own screenshot shows a tower here, in B5 (codcentral and dmzcodex say B5 too; metaradar and codmunity say A5)." },
                { id: "uav-deadtown", layer: "uav", name: "Deadtown", grid: "B7", x: 890, y: 3121, spawn: "always",
                    notes: "Always spawns: the DMZ Orders need it (2 Nov patch notes)." },
                { id: "uav-imjin-north", layer: "uav", name: "Imjin Farmland (north)", grid: "D7", x: 1595, y: 3140, spawn: "random" },
                { id: "uav-imjin-south", layer: "uav", name: "Imjin Farmland (south)", grid: "D8", x: 1638, y: 3814, spawn: "random",
                    verify: "codmunity says D9." },
                { id: "uav-cheonwang", layer: "uav", name: "Cheonwang Peak Array", grid: "E6", x: 2222, y: 3012, spawn: "random",
                    verify: "On the E6 / E7 line." },
                { id: "uav-mirae", layer: "uav", name: "Mirae General Hospital", grid: "G5", x: 2726, y: 2567, spawn: "random",
                    verify: "codmunity says G6." },
                { id: "uav-cheongun", layer: "uav", name: "Cheongun Village", grid: "E4", x: 2226, y: 2021, spawn: "random" },
                { id: "uav-cheongun-mirae", layer: "uav", name: "Cheongun Village / Mirae", grid: "G4", x: 2783, y: 2022, spawn: "random",
                    verify: "Sites name it differently (gamerant: Cheongun Village; codmunity: Mirae)." },
                { id: "uav-reactor", layer: "uav", name: "Haneul Nuclear Reactor", grid: "H4", x: 3310, y: 2016, spawn: "random" },
                { id: "uav-nurigo", layer: "uav", name: "NuriGO Mall", grid: "H5", x: 3297, y: 2654, spawn: "random",
                    verify: "Just above the H5/H6 line: H5 on codcentral and dmzcodex, H6 on metaradar and codmunity." },
                { id: "uav-songdo", layer: "uav", name: "Songdo Wharf", grid: "I7", x: 3673, y: 3310, spawn: "random" },
                { id: "uav-wolves", layer: "uav", name: "Wolves Stadium", grid: "F8", x: 2672, y: 3566, spawn: "random",
                    verify: "F8 on codcentral, dmzcodex and codmunity; G8 on metaradar." },
                { id: "uav-river-heights", layer: "uav", name: "Hajin River Heights", grid: "H8", x: 3230, y: 3634, spawn: "random" },
                { id: "uav-grid-south", layer: "uav", name: "South of The Grid", grid: "G7", x: 2922, y: 3220, spawn: "random",
                    verify: "Only your own screenshot (30 Nov 2026) shows it (beside an Ammo & Armor cache): none of the sites' 14 spots is here." },

                // ----- Lieutenant Hunt Towers -----
                { id: "lt-tower-tong-il", layer: "lt-tower", name: "Tong-il Village", grid: "D3", x: 1693, y: 1607 },
                { id: "lt-tower-russian-border", layer: "lt-tower", name: "Russian Border Crossing (East)", grid: "G4", x: 3070, y: 2167,
                    verify: "codmunity calls it \"near Mirae General Hospital\"." },
                { id: "lt-tower-deadtown", layer: "lt-tower", name: "South Deadtown", grid: "B7", x: 732, y: 3489,
                    verify: "Your own screenshot shows it here, in B7 (codcentral and dmzinteractivemap too); metaradar and codmunity say B8." },
                { id: "lt-tower-wolves", layer: "lt-tower", name: "Wolves Stadium", grid: "F7", x: 2587, y: 3229,
                    notes: "One run: it marked Iskra at Cheonwang (allthings.how)." },
                { id: "lt-tower-river-heights", layer: "lt-tower", name: "Hajin River Heights (South Island)", grid: "H8", x: 3451, y: 3626 },
                { id: "lt-tower-river-heights-south", layer: "lt-tower", name: "Hajin River Heights South", grid: "G8", extra: true,
                    verify: "Only 2 sites list it (codcentral, dmzinteractivemap). One site says only 5 of the 7 towers are active each match." },
                { id: "lt-tower-shoreline", layer: "lt-tower", name: "Shoreline Station (south of the reactor)", grid: "I5", extra: true,
                    verify: "Only 2 sites list it (codcentral, dmzinteractivemap). One site says only 5 of the 7 towers are active each match." },

                // ----- Lieutenants' home areas -----
                { id: "lt-warden-citadel", layer: "lieutenant", bossId: "warden", name: "The Warden: the Citadel", grid: "B3", x: 863, y: 1578,
                    notes: "The Citadel / mess hall, 14th Political Prison (6+ sites)." },
                { id: "lt-warden-yard", layer: "lieutenant", bossId: "warden", name: "The Warden: east of the prison", grid: "C3",
                    notes: "The container yard or the forest east of the prison.", verify: "2 sites (codcentral, dmztracker.com)." },
                { id: "lt-warden-b4", layer: "lieutenant", bossId: "warden", name: "The Warden: B4", grid: "B4", verify: "codcentral only." },
                { id: "lt-bale-re-education", layer: "lieutenant", bossId: "bale", name: "Bale: Re-Education Center", grid: "B7", x: 795, y: 3265,
                    notes: "Deadtown, upper floor (every site)." },
                { id: "lt-bale-bunker", layer: "lieutenant", bossId: "bale", name: "Bale: Air Base bunker", grid: "B6",
                    notes: "Chang-san Air Base underground bunker (4 sites)." },
                { id: "lt-jin-tae-casino", layer: "lieutenant", bossId: "jin-tae", name: "Jin-tae: Heavenly Luck Casino", grid: "F4", x: 2531, y: 2001,
                    notes: "The first floor or either side of the ground floor (codcentral); conquestcapped says the upper floors." },
                { id: "lt-doctor-hospital", layer: "lieutenant", bossId: "doctor", name: "The Doctor: Mirae General Hospital", grid: "F5", x: 2630, y: 2514,
                    notes: "Floor 1, the parking garage or the wards (3 sites); one site says the roof." },
                { id: "lt-doctor-front-lot", layer: "lieutenant", bossId: "doctor", name: "The Doctor: the hospital's front lot", grid: "G5",
                    verify: "2 sites (codcentral, dmztracker.com)." },
                { id: "lt-chemist-reactor", layer: "lieutenant", bossId: "chemist", name: "The Chemist: Haneul Nuclear Reactor", grid: "H4",
                    notes: "The warehouse by the reactor tanks, at the edge of the red zone (3+ sites)." },
                { id: "lt-iskra-array", layer: "lieutenant", bossId: "iskra", name: "Iskra: Cheonwang Peak Array", grid: "F6",
                    notes: "The main building's staircase (3 sites). dmztracker.com: also through the Chemical Denial dynamic op." },
                { id: "lt-gorani-camps", layer: "lieutenant", bossId: "gorani", name: "Gorani: forest camps", grid: "F7",
                    notes: "The forest camps south of Cheonwang Peak Array, \"Daesong Ridge\" (3 sites)." },
                { id: "lt-gorani-mujin", layer: "lieutenant", bossId: "gorani", name: "Gorani: Mujin Pass", grid: "E5",
                    notes: "Mujin Pass (5 sites).", verify: "E5 on codcentral and dmzcodex; E6 on dmztracker.com and hajindmzkeys." },
                { id: "lt-gorani-imjin", layer: "lieutenant", bossId: "gorani", name: "Gorani: Imjin Farmland woods", grid: "E8", verify: "dmztracker.com only." },
                { id: "lt-jang-ui-netshin", layer: "lieutenant", bossId: "jang-ui", name: "Jang-ui: Netshin Tech Complex", grid: "G6",
                    notes: "The 15th-floor server hall (6+ sites)." },
                { id: "lt-jang-ui-nurigo", layer: "lieutenant", bossId: "jang-ui", name: "Jang-ui: NuriGO Mall encampment", grid: "H6", x: 3234, y: 2801,
                    notes: "His encampment in Operation Shopping Hacks.", verify: "Not confirmed as a spawn outside the mission." },
                { id: "lt-roze-dbn", layer: "lieutenant", bossId: "roze", name: "Roze: DBN Headquarters roof", grid: "G6",
                    notes: "The DBN Headquarters roof (6+ sites); dmztracker.com also names a top-floor machine room reached by elevator." },
                { id: "lt-scavenger-g7", layer: "lieutenant", bossId: "scavenger", name: "The Scavenger: G7", grid: "G7",
                    verify: "How he appears is disputed: near dead players, driving an LTV loop, or where another Lieutenant died. Spots from codcentral." },
                { id: "lt-scavenger-h5", layer: "lieutenant", bossId: "scavenger", name: "The Scavenger: H5", grid: "H5",
                    verify: "How he appears is disputed: near dead players, driving an LTV loop, or where another Lieutenant died. Spots from codcentral." },
                { id: "lt-scavenger-d3", layer: "lieutenant", bossId: "scavenger", name: "The Scavenger: D3", grid: "D3",
                    verify: "How he appears is disputed: near dead players, driving an LTV loop, or where another Lieutenant died. Spots from codcentral." },
                { id: "lt-scavenger-b7", layer: "lieutenant", bossId: "scavenger", name: "The Scavenger: B7", grid: "B7",
                    verify: "How he appears is disputed: near dead players, driving an LTV loop, or where another Lieutenant died. Spots from codcentral." },

                // ----- Fortresses -----
                { id: "fortress-citadel", layer: "fortress", name: "The Citadel", grid: "B3", x: 863, y: 1578 },
                { id: "fortress-admin-complex", layer: "fortress", name: "Admin Complex No. 2 (Chang-san Air Base)", grid: "B5", x: 615, y: 2651,
                    verify: "B5 on most sites (7), B6 on dmzinteractivemap: the building sits on the B5/B6 line." },
                { id: "fortress-re-education", layer: "fortress", name: "Re-Education Center", grid: "B7", x: 795, y: 3265 },
                { id: "fortress-rice-mill", layer: "fortress", name: "Rice Mill", grid: "D8", x: 1656, y: 3659 },
                { id: "fortress-casino", layer: "fortress", name: "Heavenly Luck Casino", grid: "F4", x: 2531, y: 2001 },
                { id: "fortress-hospital", layer: "fortress", name: "Mirae General Hospital", grid: "F5", x: 2630, y: 2514 },
                { id: "fortress-nurigo", layer: "fortress", name: "NuriGO Mall", grid: "H6", x: 3234, y: 2801 },

                // ----- Compounds (official markers: Compound Alpha to Foxtrot) -----
                { id: "compound-alpha", layer: "compound", name: "Compound Alpha", grid: "E7", x: 2034, y: 3517,
                    verify: "metaradar says E8; your own screenshot and codcentral say E7." },
                { id: "compound-bravo", layer: "compound", name: "Compound Bravo", grid: "F8", x: 2371, y: 3798 },
                { id: "compound-charlie", layer: "compound", name: "Compound Charlie", grid: "D5", x: 1654, y: 2281 },
                { id: "compound-delta", layer: "compound", name: "Compound Delta", grid: "H5", x: 3459, y: 2409 },
                { id: "compound-echo", layer: "compound", name: "Compound Echo", grid: "G7", x: 3064, y: 3506,
                    verify: "metaradar says G8; your own screenshot and codcentral say G7." },
                { id: "compound-foxtrot", layer: "compound", name: "Compound Foxtrot", grid: "B4", x: 717, y: 2109 },

                // ----- SAM sites: placed on the icons in the owner's own screenshots (30 Nov 2026), checked 20 Dec 2026.
                // sam-grid-west is portalspin's only (20 Oct 2026) and doesn't show in them. -----
                { id: "sam-nurigo-nw", layer: "sam", name: "North of NuriGO Mall", grid: "H5", x: 3204, y: 2633,
                    notes: "Placed on the SAM icon in your own screenshot (30 Nov 2026). portalspin put it about a third of a square further west, in G5." },
                { id: "sam-grid-west", layer: "sam", name: "The Grid (west)", grid: "G7", x: 2927, y: 3121,
                    verify: "Only one site gives it (portalspin; dmzcodex lists the grid square), and your own screenshots (30 Nov 2026) show no SAM site here: it may not exist." },
                { id: "sam-grid-east", layer: "sam", name: "The Grid (east)", grid: "H6", x: 3184, y: 3090,
                    verify: "On the SAM icon in your own screenshot (30 Nov 2026). It sits on the G/H and 6/7 corner." },
                { id: "sam-wolves-north", layer: "sam", name: "North of Wolves Stadium", grid: "G7", x: 2739, y: 3275 },
                { id: "sam-songdo-east", layer: "sam", name: "East of Songdo Wharf", grid: "I7", x: 3776, y: 3227 },
                { id: "sam-air-base-west", layer: "sam", name: "Chang-san Air Base (west)", grid: "B5", x: 478, y: 2462 },
                { id: "sam-air-base-southeast", layer: "sam", name: "Chang-san Air Base (south-east)", grid: "B5", x: 842, y: 2648,
                    notes: "Just above the B5/B6 line." },
                { id: "sam-deadtown", layer: "sam", name: "Deadtown", grid: "B7", x: 600, y: 3348 },
                { id: "sam-compound-echo", layer: "sam", name: "Compound Echo", grid: "G7", x: 3100, y: 3543,
                    notes: "Right beside Compound Echo, just above the G7/G8 line." },

                // ----- Bounty stations (grid squares only) -----
                { id: "bounty-cheongun", layer: "bounty", name: "Cheongun Village (west rooftop)", grid: "F4",
                    notes: "On a rooftop (codcentral, dmzcodex)." },
                { id: "bounty-nurigo-east", layer: "bounty", name: "NuriGO East (rooftop)", grid: "H6",
                    notes: "On a rooftop (codcentral; allthings.how names the NuriGO East rooftop).",
                    verify: "dmzcodex gives D2 for a \"NuriGO East rooftop\" station, which can't be right: NuriGO is in H5-H6." },
                { id: "bounty-deadtown", layer: "bounty", name: "Deadtown", grid: "B7", extra: true,
                    verify: "Only codcentral lists it." },
                { id: "bounty-d8", layer: "bounty", name: "D8 (no place name)", grid: "D8", extra: true,
                    verify: "Only dmzcodex lists it, with no place name." },

                // ----- Ammo & Armor Caches (28 official markers; names: the nearest Tac Map place) -----
                { id: "ammo-prison", layer: "ammo-cache", name: "14th Political Prison", grid: "B3", x: 888, y: 1646 },
                { id: "ammo-compound-foxtrot", layer: "ammo-cache", name: "Compound Foxtrot", grid: "B4", x: 696, y: 2115 },
                { id: "ammo-air-base-ne", layer: "ammo-cache", name: "Chang-san Air Base (north-east)", grid: "B5", x: 732, y: 2493 },
                { id: "ammo-air-base-sw", layer: "ammo-cache", name: "Chang-san Air Base (south-west)", grid: "B6", x: 500, y: 2796 },
                { id: "ammo-re-education", layer: "ammo-cache", name: "Re-Education Center", grid: "B7", x: 845, y: 3270 },
                { id: "ammo-compound-charlie", layer: "ammo-cache", name: "Compound Charlie", grid: "D5", x: 1677, y: 2272 },
                { id: "ammo-imjin-suburb-north", layer: "ammo-cache", name: "North of Imjin Suburb", grid: "D5", x: 1769, y: 2536 },
                { id: "ammo-cheongun", layer: "ammo-cache", name: "Cheongun Village", grid: "F4", x: 2328, y: 2077 },
                { id: "ammo-casino-west", layer: "ammo-cache", name: "Heavenly Luck Casino (west)", grid: "F4", x: 2444, y: 2012 },
                { id: "ammo-casino", layer: "ammo-cache", name: "Heavenly Luck Casino", grid: "F4", x: 2508, y: 1993 },
                { id: "ammo-cheongun-east", layer: "ammo-cache", name: "Cheongun Village (east)", grid: "F4", x: 2525, y: 2182 },
                { id: "ammo-hospital", layer: "ammo-cache", name: "Mirae General Hospital", grid: "F5", x: 2563, y: 2483 },
                { id: "ammo-reactor-east", layer: "ammo-cache", name: "Haneul Nuclear Reactor (east)", grid: "I4", x: 3722, y: 1870 },
                { id: "ammo-reactor", layer: "ammo-cache", name: "Haneul Nuclear Reactor", grid: "I4", x: 3567, y: 1941,
                    verify: "On the H4/I4 line: metaradar says I4 too." },
                { id: "ammo-compound-delta", layer: "ammo-cache", name: "Compound Delta", grid: "H5", x: 3482, y: 2380 },
                { id: "ammo-nurigo", layer: "ammo-cache", name: "NuriGO Mall", grid: "H6", x: 3241, y: 2718 },
                { id: "ammo-hanex-east", layer: "ammo-cache", name: "East of Hanex Bank", grid: "H6", x: 3250, y: 3017 },
                { id: "ammo-the-grid", layer: "ammo-cache", name: "The Grid / Hanex Bank", grid: "G7", x: 3054, y: 3121 },
                { id: "ammo-grid-south", layer: "ammo-cache", name: "South of The Grid", grid: "G7", x: 2909, y: 3196 },
                { id: "ammo-construction-south", layer: "ammo-cache", name: "South of the Construction Zone", grid: "H7", x: 3331, y: 3358 },
                { id: "ammo-songdo", layer: "ammo-cache", name: "Songdo Wharf", grid: "I7", x: 3721, y: 3291 },
                { id: "ammo-wolves", layer: "ammo-cache", name: "Wolves Stadium", grid: "G7", x: 2769, y: 3470 },
                { id: "ammo-river-heights", layer: "ammo-cache", name: "Hajin River Heights", grid: "G8", x: 3104, y: 3738,
                    verify: "metaradar has a cache in H8 instead of this one." },
                { id: "ammo-imjin-north", layer: "ammo-cache", name: "North of Imjin Farmland", grid: "D7", x: 1543, y: 3186 },
                { id: "ammo-compound-alpha", layer: "ammo-cache", name: "Compound Alpha", grid: "E7", x: 2061, y: 3504,
                    verify: "metaradar says E8." },
                { id: "ammo-compound-bravo", layer: "ammo-cache", name: "Compound Bravo", grid: "F8", x: 2389, y: 3775 },
                { id: "ammo-imjin-sw", layer: "ammo-cache", name: "Imjin Farmland (south-west)", grid: "D8", x: 1393, y: 3589 },
                { id: "ammo-rice-mill", layer: "ammo-cache", name: "Rice Mill", grid: "D8", x: 1697, y: 3624 },

                // ----- Clinics (7 official markers + Deadtown) -----
                { id: "clinic-tong-il", layer: "clinic", name: "Tong-il Village", grid: "D3", x: 1602, y: 1769 },
                { id: "clinic-pyonghwa", layer: "clinic", name: "Pyonghwa Village", grid: "C4", x: 1326, y: 2113 },
                { id: "clinic-air-base", layer: "clinic", name: "Chang-san Air Base", grid: "B5", x: 659, y: 2547 },
                { id: "clinic-cheongun", layer: "clinic", name: "Cheongun Village", grid: "F4", x: 2323, y: 2186 },
                { id: "clinic-imjin-suburb-north", layer: "clinic", name: "North of Imjin Suburb", grid: "D5", x: 1781, y: 2408 },
                { id: "clinic-daesong-west", layer: "clinic", name: "West of Daesong Ridge", grid: "E7", x: 1956, y: 3232 },
                { id: "clinic-wolves", layer: "clinic", name: "Wolves Stadium", grid: "F7", x: 2585, y: 3419 },
                { id: "clinic-deadtown", layer: "clinic", name: "Deadtown", grid: "B7", extra: true,
                    verify: "Not an official marker: codcentral and dmzcodex list a Deadtown clinic, and allthings.how says Deadtown has one. Grid square only." },

                // Police and fire stations: placed on the marker in the owner's own screenshots (30 Nov 2026,
                // map-screenshots/<square>.png), checked 20 Dec 2026. Pyonghwa police (marker at 1226, 2213) and
                // Cheongun fire (2228, 2182) are on a grid line: kept on the building, just inside the square
                // the sites agree on.
                // ----- Police stations (official markers; the Police Station Armory key opens each Armory) -----
                { id: "police-station-revolution-dam", layer: "police-station", name: "Revolution Dam", grid: "D3", x: 1595, y: 1341,
                    notes: "The Police Station Armory key opens its Armory.",
                    verify: "On the D2/D3 line: metaradar says D2." },
                { id: "police-station-pyonghwa", layer: "police-station", name: "Pyonghwa Village", grid: "C5", x: 1232, y: 2229,
                    notes: "The Police Station Armory key opens its Armory." },
                { id: "police-station-cheongun", layer: "police-station", name: "Cheongun Village", grid: "F4", x: 2312, y: 1981,
                    notes: "The Police Station Armory key opens its Armory." },
                { id: "police-station-nurigo", layer: "police-station", name: "NuriGO Mall", grid: "H5", x: 3279, y: 2642,
                    notes: "The Police Station Armory key opens its Armory.",
                    verify: "metaradar says H6; your own screenshot shows it in H5, just above the line." },
                { id: "police-station-wolves", layer: "police-station", name: "Wolves Stadium", grid: "G7", x: 2897, y: 3430,
                    notes: "The Police Station Armory key opens its Armory." },

                // ----- Fire stations (official markers) -----
                { id: "fire-station-hanrim", layer: "fire-station", name: "Hanrim Village", grid: "C2", x: 1034, y: 1055 },
                { id: "fire-station-pyonghwa", layer: "fire-station", name: "Pyonghwa Village", grid: "C5", x: 1194, y: 2287 },
                { id: "fire-station-deadtown-ne", layer: "fire-station", name: "North-east of Deadtown", grid: "C6", x: 1009, y: 2871 },
                { id: "fire-station-cheongun", layer: "fire-station", name: "Cheongun Village", grid: "E4", x: 2227, y: 2182,
                    notes: "One of the 3 fire stations sites give for the Fire Station Storage key." },
                { id: "fire-station-nurigo-east", layer: "fire-station", name: "NuriGO East", grid: "H6", x: 3388, y: 2849,
                    notes: "One of the 3 fire stations sites give for the Fire Station Storage key." },
                { id: "fire-station-imjin", layer: "fire-station", name: "Imjin Farmland (south)", grid: "D8", x: 1525, y: 3901,
                    notes: "One of the 3 fire stations sites give for the Fire Station Storage key.",
                    verify: "metaradar says D9; your own screenshot, codcentral and dmzcodex say D8." },

                // ----- Gas stations (18 official markers; names: the nearest Tac Map place) -----
                { id: "gas-revolution-dam", layer: "gas", name: "Revolution Dam (west)", grid: "D2", x: 1470, y: 1266 },
                { id: "gas-pyonghwa-north", layer: "gas", name: "Pyonghwa Village (north)", grid: "D4", x: 1477, y: 2041 },
                { id: "gas-pyonghwa-west", layer: "gas", name: "Pyonghwa Village (west)", grid: "C5", x: 1215, y: 2339 },
                { id: "gas-deadtown-north", layer: "gas", name: "Deadtown (north)", grid: "C6", x: 913, y: 3004,
                    verify: "Sites list it in B6; your own screenshot shows it just inside C6." },
                { id: "gas-deadtown-west", layer: "gas", name: "Deadtown (west)", grid: "B7", x: 644, y: 3410 },
                { id: "gas-namjin-west", layer: "gas", name: "Namjin Riverside (west)", grid: "D8", x: 1593, y: 3913,
                    verify: "metaradar says D9." },
                { id: "gas-namjin-east", layer: "gas", name: "Namjin Riverside (east)", grid: "E9", x: 2072, y: 4152 },
                { id: "gas-cheongun-outskirts", layer: "gas", name: "Cheongun Outskirts", grid: "E4", x: 2108, y: 2168 },
                { id: "gas-cheongun-border", layer: "gas", name: "Between Cheongun Village and the Russian Border Crossing (East)", grid: "G4", x: 2843, y: 2102 },
                { id: "gas-border-south", layer: "gas", name: "South of the Russian Border Crossing (East)", grid: "H5", x: 3198, y: 2271 },
                { id: "gas-imjin-suburb", layer: "gas", name: "Imjin Suburb", grid: "D6", x: 1732, y: 2778 },
                { id: "gas-mujin-pass", layer: "gas", name: "Mujin Pass / Cheonwang Peak Array", grid: "F6", x: 2469, y: 2840 },
                { id: "gas-nurigo-west", layer: "gas", name: "NuriGO West", grid: "G6", x: 2910, y: 2717 },
                { id: "gas-nurigo-mall", layer: "gas", name: "NuriGO Mall (north-east)", grid: "H5", x: 3351, y: 2636,
                    verify: "metaradar says H6; your own screenshot shows it in H5, just above the line." },
                { id: "gas-daesong-ridge", layer: "gas", name: "Daesong Ridge (south)", grid: "F7", x: 2302, y: 3472,
                    verify: "metaradar says F8." },
                { id: "gas-wolves-sw", layer: "gas", name: "Wolves Stadium (south-west)", grid: "G7", x: 2679, y: 3546,
                    verify: "On the corner of F7, F8, G7 and G8: metaradar says G8, dmzcodex F8." },
                { id: "gas-construction-zone", layer: "gas", name: "Construction Zone", grid: "H7", x: 3343, y: 3276 },
                { id: "gas-songdo-wharf", layer: "gas", name: "Songdo Wharf (north-east)", grid: "I6", x: 3750, y: 3045,
                    verify: "metaradar says I7." },

                // ----- Marine gas stations (6 official markers) -----
                { id: "marine-gas-border-west", layer: "marine-gas", name: "Russian Border Crossing (West)", grid: "C2", x: 1111, y: 995 },
                { id: "marine-gas-cheongun-north", layer: "marine-gas", name: "North of Cheongun Village", grid: "F3", x: 2554, y: 1762,
                    verify: "Just above the F4 line: dmzcodex says F4, metaradar F3." },
                { id: "marine-gas-reactor-east", layer: "marine-gas", name: "East of Haneul Nuclear Reactor", grid: "I4", x: 3943, y: 2110,
                    verify: "metaradar says J4." },
                { id: "marine-gas-songdo-pier", layer: "marine-gas", name: "Songdo Pier", grid: "I7", x: 3979, y: 3265,
                    verify: "metaradar says J7." },
                { id: "marine-gas-river-heights-west", layer: "marine-gas", name: "West of Hajin River Heights", grid: "G8", x: 2857, y: 3854 },
                { id: "marine-gas-south-island", layer: "marine-gas", name: "South river (South Island)", grid: "G9", x: 2973, y: 4248 },

                // ----- Code doors (each opens its REFERENCE page) -----
                { id: "door-casino-security-room", layer: "code-door", name: "Casino security room", grid: "F4", refId: "hajin-casino-security-room" },
                { id: "door-citadel-cells", layer: "code-door", name: "Citadel South Wing cells", grid: "B3", refId: "hajin-citadel-south-wing-cells" },
                { id: "door-air-base-armory", layer: "code-door", name: "Air Base Armory", grid: "B5", refId: "hajin-air-base-armory",
                    verify: "B5 or B6: sites disagree." },
                { id: "door-nurigo-security", layer: "code-door", name: "NuriGO Mall Security", grid: "H6", refId: "hajin-nurigo-mall-security",
                    verify: "No site gives its grid square: the mall is H6 on dmzmap." },
                { id: "door-hanex-tower", layer: "code-door", name: "Hanex Bank tower vaults", grid: "G6", refId: "hajin-hanex-tower-vaults" },
                { id: "door-hanex-cheongun", layer: "code-door", name: "Hanex Bank branch: Cheongun Village", grid: "F4", refId: "hajin-hanex-branch-vaults" },
                { id: "door-hanex-wolves-north", layer: "code-door", name: "Hanex Bank branch: Wolves Stadium (north)", grid: "G7", refId: "hajin-hanex-branch-vaults" },
                { id: "door-hanex-wolves-south", layer: "code-door", name: "Hanex Bank branch: Wolves Stadium (south)", grid: "G8", refId: "hajin-hanex-branch-vaults" },
                { id: "door-hanex-grid", layer: "code-door", name: "Hanex Bank branch: The Grid", grid: "G6", refId: "hajin-hanex-branch-vaults" },
                { id: "door-hanex-songdo", layer: "code-door", name: "Hanex Bank branch: North Songdo Wharf", grid: "I7", refId: "hajin-hanex-branch-vaults" }
            ],
            // ROUTES (drawn under the pins while their layer is on): { id (don't rename), layer, kind:
            //   "area" (a roaming area, shaded) or "line" / "loop" (a road route), circle: [x, y, r] or
            //   points: [[x, y], ...], unsure (dashed: one site, or sites disagree) }. A spot with
            //   routeId highlights its route when it's clicked. No site publishes a Commander's real
            //   route (13 Dec 2026), so these are areas; a traced route would be a "line" / "loop".
            routes: [
                { id: "tank-grid-nurigo", layer: "cmd-tank", kind: "area", circle: [3150, 2800, 330] },
                { id: "tank-songdo", layer: "cmd-tank", kind: "area", circle: [3550, 3300, 300] },
                { id: "tank-imjin", layer: "cmd-tank", kind: "area", circle: [1450, 3720, 260] },
                { id: "tank-casino", layer: "cmd-tank", kind: "area", circle: [2420, 2180, 230] },
                { id: "tank-wolves", layer: "cmd-tank", kind: "area", circle: [2746, 3463, 200], unsure: true },
                { id: "colossus-citadel", layer: "cmd-colossus", kind: "area", circle: [863, 1578, 230] },
                { id: "colossus-cheonwang", layer: "cmd-colossus", kind: "area", circle: [2300, 3000, 230] },
                { id: "colossus-cheongun", layer: "cmd-colossus", kind: "area", circle: [2400, 2100, 240] },
                { id: "colossus-songdo", layer: "cmd-colossus", kind: "area", circle: [3727, 3225, 240] },
                { id: "colossus-grid", layer: "cmd-colossus", kind: "area", circle: [2980, 3080, 240] },
                { id: "colossus-reactor", layer: "cmd-colossus", kind: "area", circle: [3616, 1979, 230] },
                { id: "colossus-wolves", layer: "cmd-colossus", kind: "area", circle: [2746, 3463, 200] },
                { id: "colossus-re-education", layer: "cmd-colossus", kind: "area", circle: [795, 3265, 180], unsure: true },
                { id: "deathstalker-east", layer: "cmd-deathstalker", kind: "area", points: [[2700, 2480], [3300, 2330], [3720, 2600], [4000, 3150], [3870, 3520], [3200, 3470], [2720, 3220]] }
            ],
            // BUILDINGS (keys by building): the building each key's door is in. Keys name one with
            //   building: "id" (or { grid: "id" } for keys with doors in several places).
            //   { id (don't rename), name, grid, otherGrids (other grids sites give), x, y, posNote,
            //     notes, verify }
            // x, y: the building, approximate, converted like the LAYERS spots above. They come from
            //   the official Tac Map markers and labels (via codmunity), codmunity's community bank-vault
            //   pins, or one of codmunity's 63 unnamed "locked door" pins that fits the published
            //   directions (posNote says which). No site names its key pins, so these are the building,
            //   not the door: MOVE PIN still puts a key on its door. No x, y: the pin stays in the middle
            //   of the key's grid square. Research: mw4-researcher keys-by-building run, 12 Dec 2026
            //   (codmunity, the official marker file in StevenChristie/DMZ on GitHub, dmzinteractivemap,
            //   dmzt.app, codcentral 4 Dec, damnmodz, dmzmap, dmztracker, mw4map, gamerant, xboxplay).
            buildings: [
                { id: "admin-complex-2", name: "Admin Complex No. 2", grid: "B5", otherGrids: ["B6"], x: 615, y: 2651, posNote: "from the official Tac Map marker in your own screenshots (30 Nov 2026)", verify: "The building sits on the B5/B6 line: most sites say B5, one says B6." },
                { id: "air-base-bunker-armory", name: "Chang-san bunker armory", grid: "B5", otherGrids: ["B6"], notes: "Deep in the bunker (the Operation Iron Citadel area).", verify: "Sites split between B5 and B6; no site has a position." },
                { id: "air-base-supply-warehouse", name: "Air base supply warehouse", grid: "B5", x: 729, y: 2497, posNote: "approximate: a codmunity locked-door pin that fits the directions (the pin doesn't say which key it is)", notes: "North-east of the base clinic." },
                { id: "air-base-repair-garage", name: "Military repair garage", grid: "B5", x: 549, y: 2562, posNote: "approximate: a codmunity locked-door pin that fits the directions (the pin doesn't say which key it is)", notes: "West of the base clinic." },
                { id: "heavenly-luck-casino", name: "Heavenly Luck Casino", grid: "F4", x: 2531, y: 2001, posNote: "from the official Tac Map marker in your own screenshots (30 Nov 2026)" },
                { id: "cheongun-train-depot", name: "Cheongun train depot", grid: "E5", x: 2167, y: 2229, posNote: "approximate: a codmunity locked-door pin that fits the directions (the pin doesn't say which key it is)", notes: "Between the gas station and the fire station." },
                { id: "cheongun-mechanics-shack", name: "Shed south of the Cheongun clinic", grid: "F5", x: 2303, y: 2307, posNote: "approximate: a codmunity locked-door pin that fits the directions (the pin doesn't say which key it is)" },
                { id: "mirae-hospital", name: "Mirae General Hospital", grid: "F5", x: 2630, y: 2514, posNote: "from the official Tac Map marker in your own screenshots (30 Nov 2026)" },
                { id: "dbn-hq", name: "DBN Headquarters", grid: "G6", x: 3068, y: 2917, posNote: "approximate, from the official Tac Map label for it (via codmunity)" },
                { id: "hanex-bank-tower", name: "Hanex Bank tower", grid: "G6", x: 3116, y: 2992, posNote: "approximate, from the official Tac Map label for it (via codmunity)", notes: "The vault floor is 17 (its own REFERENCE page)." },
                { id: "netshin-tech", name: "Netshin Tech Complex", grid: "G6", notes: "The official map spells it \"Nenshin\"." },
                { id: "hanwoori-design", name: "Hanwoori Design Complex", grid: "G7", x: 3118, y: 3235, posNote: "approximate: a codmunity locked-door pin that fits the directions (the pin doesn't say which key it is)", notes: "The southernmost building of The Grid.", verify: "Weak match: the only locked-door pin in the G7 part of The Grid." },
                { id: "hanex-downtown-branch", name: "Hanex Bank branch (The Grid, north edge)", grid: "G6", notes: "Across from NuriGO West." },
                { id: "hotel-lucera", name: "Hotel Lucera", grid: "H7", otherGrids: ["G7"], x: 3174, y: 3121, posNote: "approximate: a codmunity locked-door pin that fits the directions (the pin doesn't say which key it is)", verify: "Sits on the G/H line, so one site says G7." },
                { id: "construction-gas-station", name: "Construction Zone gas station (south)", grid: "H7", x: 3343, y: 3276, posNote: "from the official Tac Map marker in your own screenshots (30 Nov 2026)" },
                { id: "nurigo-west", name: "NuriGO West block", grid: "G6", x: 3004, y: 2748, posNote: "approximate: a codmunity locked-door pin that fits the directions (the pin doesn't say which key it is)", notes: "East of the NuriGO Mall gas station." },
                { id: "nurigo-mall", name: "NuriGO Mall", grid: "H6", x: 3234, y: 2801, posNote: "from the official Tac Map marker in your own screenshots (30 Nov 2026)" },
                { id: "goh24-supermarket", name: "Goh24 supermarket (south of the Wolves clinic)", grid: "F7", x: 2603, y: 3471, posNote: "approximate: a codmunity locked-door pin that fits the directions (the pin doesn't say which key it is)" },
                { id: "wolves-police-garage", name: "Garage by the Wolves Stadium police station", grid: "G7", x: 2890, y: 3387, posNote: "approximate: a codmunity locked-door pin that fits the directions (the pin doesn't say which key it is)", verify: "Sites disagree: east of the police station (gamerant) or north of it (xboxplay)." },
                { id: "compound-echo", name: "Gangbyeon Apartments (Compound Echo)", grid: "G7", otherGrids: ["G8"], x: 3064, y: 3506, posNote: "from the official Tac Map marker in your own screenshots (30 Nov 2026)", verify: "Sits on the G7/G8 line: most sites say G7." },
                { id: "songdo-crab-shack", name: "South Songdo Wharf, by the crab shack", grid: "I7", x: 3666, y: 3407, posNote: "approximate: a codmunity locked-door pin that fits the directions (the pin doesn't say which key it is)" },
                { id: "rice-mill", name: "Rice Mill", grid: "D8", x: 1656, y: 3659, posNote: "from the official Tac Map marker in your own screenshots (30 Nov 2026)" },
                { id: "imjin-radio-station", name: "Imjin Suburb radio station", grid: "D6", x: 1628, y: 3014, posNote: "approximate: a codmunity locked-door pin that fits the directions (the pin doesn't say which key it is)", notes: "The white transmitter building under the red radio mast." },
                { id: "cheonwang-broadcast", name: "Cheonwang Peak Array broadcast building", grid: "F7", verify: "codmunity's nearest locked-door pin sits on the E7/F7 line, so it isn't used." },
                { id: "reactor-02", name: "Reactor 02", grid: "I4", otherGrids: ["H4"], x: 3593, y: 1868, posNote: "approximate: a codmunity locked-door pin that fits the directions (the pin doesn't say which key it is)", verify: "Sits on the H/I line, so some sites say I4." },
                { id: "haneul-transformer-yard", name: "Transformer yard south of Reactor 01", grid: "H4", x: 3548, y: 2051, posNote: "approximate: a codmunity locked-door pin that fits the directions (the pin doesn't say which key it is)" },
                { id: "haneul-south-shed", name: "South-shore shed (Haneul)", grid: "I5", x: 3696, y: 2292, posNote: "approximate: a codmunity locked-door pin that fits the directions (the pin doesn't say which key it is)", notes: "South of the cooling towers." },
                { id: "haneul-ne-shore", name: "Haneul north-east shore (bunker and boathouse)", grid: "I4", x: 3732, y: 1837, posNote: "approximate: a codmunity locked-door pin that fits the directions (the pin doesn't say which key it is)", notes: "Two locked-door pins here; the pin sits between them." },
                { id: "citadel", name: "The Citadel", grid: "B3", otherGrids: ["C3"], x: 863, y: 1578, posNote: "from the official Tac Map marker in your own screenshots (30 Nov 2026)", notes: "Y-shaped prison block." },
                { id: "prison-camp", name: "Prison camp (14th Political Prison)", grid: "C3" },
                { id: "re-education-center", name: "Re-Education Center", grid: "B7", x: 795, y: 3265, posNote: "from the official Tac Map marker in your own screenshots (30 Nov 2026)" },
                { id: "haksan-school", name: "Haksan School", grid: "B7", x: 881, y: 3160, posNote: "approximate: a codmunity locked-door pin that fits the directions (the pin doesn't say which key it is)", notes: "North-east of the Re-Education Center." },
                { id: "black-market-deadtown", name: "Deadtown black market", grid: "B7", x: 717, y: 3399, posNote: "approximate: a codmunity locked-door pin that fits the directions (the pin doesn't say which key it is)" },
                { id: "police-revolution-dam", name: "Revolution Dam police station", grid: "D3", otherGrids: ["D2"], x: 1595, y: 1341, posNote: "from the official Tac Map marker in your own screenshots (30 Nov 2026)", verify: "Sits on the D2/D3 line: most sites say D3." },
                { id: "police-pyonghwa", name: "Pyonghwa Village police station", grid: "C5", otherGrids: ["C4"], x: 1232, y: 2229, posNote: "from the official Tac Map marker in your own screenshots (30 Nov 2026)" },
                { id: "police-cheongun", name: "Cheongun police station", grid: "F4", x: 2312, y: 1981, posNote: "from the official Tac Map marker in your own screenshots (30 Nov 2026)" },
                { id: "police-nurigo", name: "NuriGO police station", grid: "H5", otherGrids: ["H6"], x: 3279, y: 2642, posNote: "from the official Tac Map marker in your own screenshots (30 Nov 2026)", verify: "Just above the H5/H6 line: sites split, your own screenshot shows H5." },
                { id: "police-wolves", name: "Wolves Stadium police station", grid: "G7", x: 2897, y: 3430, posNote: "from the official Tac Map marker in your own screenshots (30 Nov 2026)" },
                { id: "fire-cheongun", name: "Cheongun fire station", grid: "E4", x: 2227, y: 2182, posNote: "from the official Tac Map marker in your own screenshots (30 Nov 2026)" },
                { id: "fire-nurigo", name: "NuriGO fire station", grid: "H6", x: 3388, y: 2849, posNote: "from the official Tac Map marker in your own screenshots (30 Nov 2026)" },
                { id: "fire-imjin", name: "Imjin fire station", grid: "D8", x: 1525, y: 3901, posNote: "from the official Tac Map marker in your own screenshots (30 Nov 2026)" },
                { id: "gun-store-cheongun", name: "Cheongun gun store", grid: "E4", x: 2221, y: 1958, posNote: "approximate: a codmunity locked-door pin that fits the directions (the pin doesn't say which key it is)", notes: "West of the police station." },
                { id: "gun-store-songdo", name: "Songdo Wharf gun store", grid: "I6", notes: "East of the gas station." },
                { id: "black-market-hanrim", name: "Hanrim Village black market", grid: "C2", x: 1298, y: 1152, posNote: "approximate: a codmunity locked-door pin that fits the directions (the pin doesn't say which key it is)" },
                { id: "hanex-branch-cheongun", name: "Hanex Bank branch, Cheongun Village", grid: "F4", x: 2423, y: 2165, posNote: "approximate, from codmunity's community bank-vault pins" },
                { id: "hanex-branch-wolves-north", name: "Hanex Bank branch, Wolves Stadium (north)", grid: "G7", x: 2944, y: 3257, posNote: "approximate, from codmunity's community bank-vault pins" },
                { id: "hanex-branch-wolves-south", name: "Hanex Bank branch, Wolves Stadium (south)", grid: "G8", otherGrids: ["F8"], x: 2694, y: 3570, posNote: "approximate, from codmunity's community bank-vault pins", notes: "Next to a gas station and a UAV tower.", verify: "On the F8/G8 line: G8 on codcentral and dmztracker, F8 on dmzinteractivemap and dmzt." },
                { id: "hanex-branch-songdo", name: "Hanex Bank branch, North Songdo Wharf", grid: "I7", x: 3685, y: 3125, posNote: "approximate, from codmunity's community bank-vault pins" }
            ]
        }
    },

    // ---- BOSS BOARD (DMZ Loadout > BOSS BOARD) ----
    // Every DMZ Lieutenant and Commander, Hajin and X01 kept apart. Your dog tag and kill
    // counts are saved under each boss id (don't rename ids once you've counted).
    // Sources (checked 30 Nov 2026): codcentral.net boss pages (19-24 Nov; drop counts like
    // "5/7" are from its own kills), dmzmap.com (26 Nov), allthings.how, dmzcodex,
    // fanboydestroy, gamerant, dmztracker, metaradar, conquestcapped. No official drop rates.
    // Every Lieutenant drops a dog tag case with a Legendary "[Name]'s Dog Tag": extract it for
    // $25,000 + 1,000 XP (paid to the whole squad since 16 Nov). Commanders drop no dog tag.
    // First kill on the Boss Board: $10,000 per Lieutenant, $50,000 per Commander (one site
    // says $25-50k). Lieutenant intel costs $25,000 at the Boss Board (Hajin; X01 unknown).
    // drops: type "signature" = what they're known for, "possible" = can also drop.
    bossGroups: [
        { id: "hajin-lieutenants", label: "HAJIN LIEUTENANTS" },
        { id: "hajin-commanders", label: "HAJIN COMMANDERS" },
        { id: "x01-lieutenants", label: "X01 LIEUTENANTS" },
        { id: "x01-commanders", label: "X01 COMMANDERS" }
    ],
    bosses: [
        // ===== HAJIN LIEUTENANTS =====
        {
            id: "warden", name: "THE WARDEN", rank: "lieutenant", group: "hajin-lieutenants",
            location: "14th Political Prison (The Citadel), grids B3 / C3",
            findNotes: [
                "Mess hall, the container yard, or the forest just east of the prison. Always around the prison.",
                "Riot shield + SMG/shotgun: two Thermites, a Drill Charge or an RPG breaks the shield.",
                "Real name Kang."
            ],
            dogTag: "Kang's Dog Tag",
            drops: [
                { name: "Incarcerator", type: "signature", rarity: "ultra", note: "X-58 NYX variant (rare drop)" },
                { name: "X-58 NYX", type: "signature", note: "the plain version, more common" },
                { name: "Kang's Arms Incinerator (key)", type: "signature", note: "his key room; not guaranteed (one site names it)" },
                { name: "Kang's Dog Tag", type: "signature", rarity: "legendary", note: "extract for $25,000" },
                { name: "Type 73", type: "possible", note: "reported by 2 sites" }
            ],
            verify: "Gamerant lists an X-58 NYX Legendary Blueprint instead; the key name comes from one site."
        },
        {
            id: "bale", name: "BALE", rank: "lieutenant", group: "hajin-lieutenants",
            location: "Re-Education Center, Deadtown (B7). Sometimes the Chang-san Air Base bunker / Tank Depot (B6)",
            findNotes: [
                "LMG with constant smoke and green gas: bring a gas mask.",
                "Intel at the Boss Board needs the Underground, Counterfeit and Human Intel Order chapters."
            ],
            dogTag: "Bale's Dog Tag",
            drops: [
                { name: "Dreadnought", type: "signature", rarity: "legendary", note: "LMG (rare drop)" },
                { name: "Type 73", type: "signature", rarity: "rare", note: "the plain version, more common" },
                { name: "Supreme Leader's Bunker Access Card (key)", type: "signature", note: "not guaranteed" },
                { name: "Bale's Dog Tag", type: "signature", rarity: "legendary", note: "extract for $25,000" }
            ]
        },
        {
            id: "jin-tae", name: "JIN-TAE", rank: "lieutenant", group: "hajin-lieutenants",
            location: "Heavenly Luck Casino, Cheongun Village (F4): penthouse, first floor or ground floor",
            findNotes: [
                "SMG, lots of bodyguards.",
                "Also met in the Silent Ledger story mission. Intel needs the Counterfeit and Human Intel chapters."
            ],
            dogTag: "Jin-Tae's Dog Tag",
            drops: [
                { name: "High Roller's Fortune", type: "signature", rarity: "legendary", note: "ISO Nightshade variant (rare drop)" },
                { name: "ISO Nightshade", type: "signature", note: "the plain version, more common" },
                { name: "Jin-Tae's Private Lounge (key)", type: "signature", note: "not guaranteed" },
                { name: "Jin-Tae's Dog Tag", type: "signature", rarity: "legendary", note: "extract for $25,000" }
            ],
            verify: "The weapon name is spelled several ways (High Roller's / High-roller's / Highroller's Fortune)."
        },
        {
            id: "doctor", name: "THE DOCTOR", rank: "lieutenant", group: "hajin-lieutenants",
            location: "Mirae General Hospital (F5): parking garage, floor 1, or the front lot (G5)",
            findNotes: [
                "White hazmat suit and gas mask. The easiest Lieutenant.",
                "Linked to the Critical Extraction mission."
            ],
            dogTag: "The Doctor's Dog Tag",
            drops: [
                { name: "Doctor's Salve", type: "signature", rarity: "legendary", note: "Patriot XMR variant (rare drop; some sites spell it \"Salvo\")" },
                { name: "Patriot XMR", type: "signature", rarity: "rare", note: "the plain version, more common" },
                { name: "The Doctor's Command Office (key)", type: "signature", note: "7th floor, offices 701-712; one site says it always drops" },
                { name: "The Doctor's Dog Tag", type: "signature", rarity: "legendary", note: "extract for $25,000" }
            ]
        },
        {
            id: "chemist", name: "THE CHEMIST", rank: "lieutenant", group: "hajin-lieutenants",
            location: "Haneul Nuclear Reactor (H4): warehouse by the reactor tanks, in or at the edge of the red radiation zone",
            findNotes: [
                "Hazmat guards. A gas mask covers the yellow zone; you need a hazmat suit for the red zone."
            ],
            dogTag: "Chemist's Dog Tag",
            drops: [
                { name: "Chemical Reaction", type: "signature", note: "Kastov 762 variant (name from 2 sites)" },
                { name: "Kastov 762", type: "signature", rarity: "epic", note: "the plain version" },
                { name: "The Chemist's Secure Armory (key)", type: "signature", note: "bunker by the boathouse (I4); not guaranteed" },
                { name: "Chemist's Dog Tag", type: "signature", rarity: "legendary", note: "extract for $25,000 (tag name from one site)" },
                { name: "Revenant", type: "possible", rarity: "legendary", note: "claimed by 2 sites; others give it to the Scavenger" }
            ],
            verify: "His weapon is disputed: Kastov 762 (4 sites), Revenant (2 sites) or an Oris 8.6 blueprint (Gamerant)."
        },
        {
            id: "iskra", name: "ISKRA", rank: "lieutenant", group: "hajin-lieutenants",
            location: "Cheonwang Peak Array (F6): staircase in the main or broadcast building",
            findNotes: [
                "Screamer Mines and sensors on the stairs. Weak shotgun: one of the easier fights."
            ],
            dogTag: "Iskra's Dog Tag",
            drops: [
                { name: "Widow Maker", type: "signature", rarity: "legendary", note: "shotgun (rare drop)" },
                { name: "Warlord", type: "signature", rarity: "rare", note: "the plain version, more common" },
                { name: "Iskra's Control Room (key)", type: "signature", note: "not guaranteed" },
                { name: "Iskra's Dog Tag", type: "signature", rarity: "legendary", note: "extract for $25,000" }
            ]
        },
        {
            id: "gorani", name: "GORANI", rank: "lieutenant", group: "hajin-lieutenants",
            location: "Roams the forest camps south of Cheonwang Peak Array toward Mujin Pass (F7 / E5 / E6); also reported in the Imjin Farmland south woods (E8)",
            findNotes: [
                "Ghillie suit, decoy dummies and smoke.",
                "Intel needs the Underground, Counterfeit and Human Intel chapters."
            ],
            dogTag: "Gorani's Dog Tag",
            drops: [
                { name: "Incisor", type: "signature", rarity: "legendary", note: "MAR-9 variant (rare drop)" },
                { name: "MAR-9", type: "signature", rarity: "rare", note: "the plain version, more common" },
                { name: "Gorani's Scout Overlook (key)", type: "signature", note: "top of the Rice Mill (D8); not guaranteed" },
                { name: "Gorani's Dog Tag", type: "signature", rarity: "legendary", note: "extract for $25,000" },
                { name: "Infantry Invasion Plans", type: "possible", note: "seen once in his backpack (one site)" }
            ]
        },
        {
            id: "jang-ui", name: "JANG-UI", rank: "lieutenant", group: "hajin-lieutenants",
            location: "Netshin Tech Complex, 15th floor server hall, The Grid (G6). Extreme threat",
            findNotes: [
                "Robot dogs, laser and sentry turrets, exploding drones.",
                "Also met at NuriGO Mall in Operation Shopping Hacks."
            ],
            dogTag: "",
            drops: [
                { name: "Paektu", type: "signature", rarity: "ultra", note: "Hyeon Burst variant (rare drop)" },
                { name: "Hyeon Burst", type: "signature", rarity: "epic", note: "the plain version, more common" },
                { name: "Jang-ui's Converted Power Room (key)", type: "signature", note: "NuriGO Mall, bottom floor (H6); not guaranteed" },
                { name: "Dog tag", type: "signature", rarity: "legendary", note: "extract for $25,000 (no site names it yet)" }
            ]
        },
        {
            id: "roze", name: "ROZE", rank: "lieutenant", group: "hajin-lieutenants",
            location: "DBN Headquarters roof, The Grid (G6). Extreme threat",
            findNotes: [
                "Sniper who can knock you back or one-shot you, but she has low health."
            ],
            dogTag: "Roze's Dog Tag",
            drops: [
                { name: "Astaroth .57", type: "signature", rarity: "rare", note: "always drops her sniper: usually this one" },
                { name: "The Kraken", type: "signature", rarity: "legendary", note: "sometimes instead of the Astaroth" },
                { name: "Roze's Highrise Armory (key)", type: "signature", note: "Netshin floor 14 (G6); not guaranteed" },
                { name: "Roze's Dog Tag", type: "signature", rarity: "legendary", note: "extract for $25,000" }
            ]
        },
        {
            id: "scavenger", name: "THE SCAVENGER", rank: "lieutenant", group: "hajin-lieutenants",
            location: "No fixed spot: drives an LTV in loops around Hajin River Heights (G7 / G8), Expressway No. 1 (H5), Tong-il Village (D3) and Deadtown (B7)",
            findNotes: [
                "Shoot the LTV once and he gets out. The weakest Lieutenant.",
                "Some sites call him Krueger. One site says he shows up where another Lieutenant just died (unconfirmed)."
            ],
            dogTag: "Scavenger's Dog Tag",
            drops: [
                { name: "Revenant", type: "signature", rarity: "legendary", note: "Oris 8.6 variant (2 in 6 kills on one site)" },
                { name: "Oris 8.6", type: "signature", rarity: "rare", note: "the plain version, more common" },
                { name: "Scavenger's Dog Tag", type: "signature", rarity: "legendary", note: "extract for $25,000" },
                { name: "Other Lieutenants' keys", type: "possible", note: "he has no key of his own, but his backpack can hold others'" }
            ]
        },

        // ===== HAJIN COMMANDERS (no dog tags; no intel to buy; always on the map) =====
        {
            id: "colossus", name: "COLOSSUS", rank: "commander", group: "hajin-commanders",
            location: "Roams with no route or fixed spawn. Most reported (3+ sites): The Citadel (B3), Cheonwang Peak Array (F6), Cheongun Village (F4), Songdo Wharf (I7) and The Grid (G6 / G7); also the reactor (I4) and Wolves Stadium (G7). codcentral alone adds B7, C8 and H7. Shows on the Tac Map with a banner when you're close",
            findNotes: [
                "Seven-foot armored minigunner. Fires in bursts: shoot in the pauses. About 6-7 Thermites solo; a Shock Stick stuns him.",
                "Always behind the Chang-san armory door in Operation Iron Citadel, and a final boss of Operation Fallen Ember (carries the Boathouse Key, fixed 23 Nov)."
            ],
            dogTag: null,
            drops: [
                { name: "Military Composites", type: "signature", rarity: "legendary", note: "5 of 7 kills on one site" },
                { name: "Experimental Compounds", type: "signature", rarity: "legendary", note: "2 of 7 kills" },
                { name: "Boathouse Key", type: "signature", note: "only in Operation Fallen Ember" },
                { name: "Ballistic Fabric", type: "possible", rarity: "epic" },
                { name: "Control Unit", type: "possible", rarity: "uncommon" }
            ]
        },
        {
            id: "deathstalker", name: "DEATHSTALKER", rank: "commander", group: "hajin-commanders",
            // 12 Dec 2026: dmzcodex gives G6 (DBN HQ) and H6 (NuriGO Mall); no site gives I7 any more.
            location: "Sent after squads whose threat level climbs, so it can come anywhere; seen most over the east of the map: The Grid / DBN HQ, NuriGO Mall, Songdo Wharf (around G6 / H6). Also seen over Cheongun Village, and once each (codcentral) over The Citadel, Imjin Farmland and Deadtown",
            findNotes: [
                "A helicopter-sized drone with two MG turrets. It drops flares against homing missiles (SAM sites, SAM Airburst Turret, JOKR), so a captured SAM site may need several. Launchers work: one site says a single RPG-8 hit, about 10 JOKR shots.",
                "Comes back about 7-8 minutes after it's destroyed (codcentral only), and there can be more than one. Its loot can be pinged since 16 Nov.",
                "Threat Briefing: Deathstalker (3-15 Dec 2026): every wreck has at least one Agentic Targeting Core in a Helicopter Piece container; the whole squad gets credit. Exfil cores for: 1 = 2x Fulton Drop Marker, 3 = 2x Medkit, 5 = 3-Plate Ballistic Gel Vest (some sites say 2), 7 = 2x Medium Secure Backpack, 10 = Advanced SERE Kit."
            ],
            dogTag: null,
            drops: [
                { name: "Prototype RF Module", type: "signature", rarity: "legendary", note: "in one of the \"helicopter piece\" wreck containers (not every wreck)" },
                { name: "Agentic Targeting Core", type: "signature", rarity: "ultra", note: "during the Threat Briefing only (3-15 Dec 2026); at least one per wreck" },
                { name: "Experimental Compounds", type: "possible", rarity: "legendary" }
            ]
        },
        {
            id: "tank", name: "TANK", rank: "commander", group: "hajin-commanders",
            location: "Drives local road loops in 4 areas (dmzmap): The Grid / NuriGO Mall (H6), Songdo Wharf / Construction Zone (H7 / I7), Imjin Farmland by the Rice Mill (D8) and the road south of Heavenly Luck Casino (F4). Shows on the Tac Map only when you're near",
            findNotes: [
                "The Main NK Battle Tank. Bullets do nothing: 6-9 JOKR hits, or one Impact Warhead.",
                "Loot points at the front, back and top. Some matches have more than one: codcentral saw one to five."
            ],
            dogTag: null,
            drops: [
                { name: "Nano-Structured Alloy", type: "signature", rarity: "legendary", note: "the only enemy that drops it" },
                { name: "Experimental Compounds", type: "possible", rarity: "legendary" }
            ]
        },

        // ===== X01 LIEUTENANTS (Season 1) =====
        {
            id: "tae-hyun", name: "TAE-HYUN", rank: "lieutenant", group: "x01-lieutenants",
            location: "X01 Data Center floor: middle of the dark server hall (H5)",
            findNotes: [
                "Nicknamed \"Knuckle\". Riot shield + Rezi 12: Semtex, Shock Charge, Thermite or a Drill Charge breaks the shield."
            ],
            dogTag: "Tae-Hyun's Dog Tag",
            drops: [
                { name: "Deep Vault 106 (keycard)", type: "signature", rarity: "legendary", note: "7 of 7 kills" },
                { name: "Tae-Hyun's Dog Tag", type: "signature", rarity: "legendary", note: "7 of 7 kills" },
                { name: "Jeogyeom", type: "signature", rarity: "legendary", note: "Rezi 12 variant, 1 of 7 kills" },
                { name: "Rezi 12", type: "signature", note: "Epic or Rare, the rest of the time" },
                { name: "Weak Night Vision Goggles", type: "possible", rarity: "uncommon", note: "7 of 7" },
                { name: "1-Plate Armor Vest", type: "possible", rarity: "uncommon", note: "5 of 7" }
            ]
        },
        {
            id: "chol-min", name: "CHOL-MIN", rank: "lieutenant", group: "x01-lieutenants",
            location: "X01 Main Warehouse floor: back of the lower Motor Pool hall (E7)",
            findNotes: [
                "Nicknamed \"The Wrench\". Hides among tanks bullets can't hurt: destroy them all with an RPG, Thermite or Drill Charges.",
                "His Boss Board intel opens after X01 Orders page 1."
            ],
            dogTag: "Chol-Min's Dog Tag",
            drops: [
                { name: "Chol-Min's Dog Tag", type: "signature", rarity: "legendary", note: "7 of 7 kills; $25,000 bounty" },
                { name: "Swaegolja", type: "signature", rarity: "legendary", note: "Type 73 variant, 1 of 7 kills" },
                { name: "Type 73", type: "signature", rarity: "rare", note: "the rest of the time" },
                { name: "Lt. Chol-Min's Stash Room (keycard)", type: "possible", note: "rare (0 of 7 on one site)" },
                { name: "Backpack with a killstreak and an armor vest", type: "possible" }
            ]
        },
        {
            id: "blix", name: "BLIX", rank: "lieutenant", group: "x01-lieutenants",
            location: "X01 Data Center floor: inside the Deep Vault only (C2 / C3)",
            findNotes: [
                "Get in with Deep Vault 301 (from The Captain). He doesn't spawn every match: no banner means no Blix that match.",
                "Teleports through red smoke (mines in it) and comes back with fresh elite guards.",
                "Target of X01 Orders page 4 (\"Complete Defusal\")."
            ],
            dogTag: "",
            drops: [
                { name: "Dog tag", type: "signature", rarity: "legendary", note: "$25,000 bounty (no site names it yet)" },
                { name: "Small Test Chamber (keycard)", type: "signature", note: "from his backpack" },
                { name: "Superintendent's Office (keycard)", type: "signature", note: "from his backpack" },
                { name: "Rezi 12", type: "possible", note: "3 sites (one gives a Legendary Blueprint)" }
            ],
            verify: "One site says Blix isn't on the Season 1 Boss Board (unverified)."
        },

        // ===== X01 COMMANDERS (Season 1; no dog tags) =====
        {
            id: "captain", name: "THE CAPTAIN", rank: "commander", group: "x01-commanders",
            location: "Roams all of X01: Logistics Tunnel, Cargo Bay, Main Warehouse, Admin Offices, Tech Lab, Power Generators, Bio Lab",
            findNotes: [
                "Minigun juggernaut with about six elite guards. You can hear his loud music from a distance.",
                "A stuck Drill Charge stuns him (about 6 needed), or about 8 Thermites; Shock Stick hits make his armor glitch.",
                "Threat Briefing: The Captain (last ran 24 Nov - 2 Dec 2026; it comes back and keeps your progress, no date yet): Prototype Helmets drop from him and in X01 loot. Exfil helmets for: 1 = 2x Large Backpack, 3 = 2x Self-Revive Kit, 5 = 2x Tempered Armor Vest, 7 = Argonaut Armor, 10 = Advanced SERE Kit."
            ],
            dogTag: null,
            drops: [
                { name: "Deep Vault 301 (keycard)", type: "signature", rarity: "legendary", note: "8 of 8 kills; not used up. Opens Blix's Deep Vault" },
                { name: "Specter Fabric Sample", type: "signature", rarity: "legendary", note: "2 of 8 kills" },
                { name: "Prototype Helmet", type: "signature", note: "during his Threat Briefing only (not live now)" },
                { name: "2-Plate Ballistic Gel Vest", type: "possible", rarity: "epic", note: "4 of 8" },
                { name: "Medium Backpack", type: "possible", rarity: "rare", note: "2 of 8" },
                { name: "Reactive Metals, Detonators, Weak Night Vision Goggles", type: "possible" }
            ]
        },
        {
            id: "wheelson", name: "WHEELSON", rank: "commander", group: "x01-commanders",
            location: "Loops the X01 Logistics Tunnel on the Data Center floor, often near the Tech Lab (E4); may appear about 5 minutes in",
            findNotes: [
                "Armed robot with an accurate minigun turret. An RPG is best; a DDOS or Shock Stick disables the turret.",
                "Its Remote Module starts the \"Shut Down the Local Console\" side op and opens the emergency exfil gate (X01 Orders page 5)."
            ],
            dogTag: null,
            drops: [
                { name: "Remote Module", type: "signature", note: "3 of 3 kills; an Orders item" },
                { name: "Volatile Explosives", type: "possible", rarity: "epic", note: "2 of 3" },
                { name: "Nylon Laminate", type: "possible", rarity: "epic", note: "2 of 3" },
                { name: "Alloyed Plating, Comms Module, Ballistic Fabric, Stabilized Reagents", type: "possible", rarity: "epic" }
            ]
        }
    ],

    // 3D Printer UPGRADES are tracked by tier instead of one checkbox per tier.
    // In game, the numeral on an upgrade is the NEXT tier to build, and a big
    // checkmark means it's maxed. So: built = tiers you've finished.
    // Starting values come from your 3D Printer screenshot (Nov 2026). They're only
    // applied once; after that the app's saved values win. maxTier is optional:
    // fill it in if you learn how many tiers an upgrade has.
    upgradeCatalog: [
        { name: "Dog Tag Case Upgrade", built: 0 },
        { name: "Stash Item Upgrade", built: 1 },
        { name: "Stash Weapon Upgrade", built: 0 },
        { name: "MIA Recovery Discount", built: 2 },
        { name: "Gunsmith Upgrade", built: 1 },
        { name: "Vendor Item Upgrade", built: 1 },
        { name: "Bank Upgrade", built: 4 },
        { name: "Uncommon Ingredient Printing", built: 1, maxed: true },
        { name: "Epic Ingredient Printing", built: 2, maxed: true }
    ],

    // What each 3D Printer upgrade tier costs. Shown on NOTES & MATERIALS next to the
    // tier you're on. One entry per tier, in order (tier I first):
    //   cash   - $ cost, 0 if it costs no cash, or null if no site has confirmed it
    //   items  - { "Item": amount }. Printer ingredients use the materialCatalog names and
    //            craftable items the recipeCatalog names; anything else (intel documents,
    //            Gold Bar/Skull, DRC lockers) shows as a raid item.
    //   gives  - what the tier does
    //   verify - optional note when sites disagree or only one site lists the tier
    // Upgrade names must match upgradeCatalog. Sources (Nov 2026): dmzmap.com/upgrades
    // (updated 26 Nov), codcentral.net, dmzcodex.com, dmztracker.gg, nomaddmzhub.com,
    // metaradar.gg, fanboydestroy.com. Many later tiers are community-reported: check the
    // printer in game.
    upgradeCosts: {
        "Dog Tag Case Upgrade": [
            { cash: 10000, items: { "Rigid Synthetics": 10, "Biomaterials": 10 }, gives: "+20 dog tag slots" },
            { cash: 50000, items: { "Detonators": 20, "Nylon Cloth": 10, "Power Regulator": 5 }, gives: "+20 dog tag slots" },
            { cash: 100000, items: { "Printed Circuit Board": 10, "Structural Alloy": 10, "Power Regulator": 5 }, gives: "+20 dog tag slots" },
            { cash: 200000, items: { "CPU": 20, "Stabilized Reagents": 10, "Experimental Compounds": 5 }, gives: "+20 dog tag slots" }
        ],
        "Stash Item Upgrade": [
            { cash: 10000, items: { "Rigid Synthetics": 10, "Electronic Sensors": 10 }, gives: "+18 item slots" },
            { cash: 50000, items: { "Detonators": 20, "Nylon Cloth": 10, "Power Regulator": 5 }, gives: "+18 item slots" },
            { cash: 100000, items: { "Binding Catalyst": 20, "Stock Rod": 20, "Alloyed Plating": 10 }, gives: "+18 item slots" },
            { cash: 0, items: { "Gold Skull": 5, "Alloyed Plating": 30, "Turned Components": 30, "Experimental Compounds": 10 }, gives: "+18 item slots", verify: "No cash per one site; others don't list cash" }
        ],
        "Stash Weapon Upgrade": [
            { cash: 50000, items: { "Reactive Metals": 20, "Stock Rod": 10, "Comms Module": 5 }, gives: "+6 weapon slots" },
            { cash: 100000, items: { "Structural Alloy": 20, "High-Tenacity Fibers": 20, "Turned Components": 10 }, gives: "+6 weapon slots" },
            { cash: 0, items: { "Gold Bar": 5, "Stabilized Reagents": 30, "Volatile Explosives": 30, "Nano-Structured Alloy": 10 }, gives: "+6 weapon slots", verify: "No cash per 2 sites (dmztracker.gg, metaradar.gg); others don't list cash" }
        ],
        "MIA Recovery Discount": [
            { cash: 0, items: { "Regional Combat Notes": 5, "Control Unit": 10, "Rigid Synthetics": 10 }, gives: "Rescues 5% cheaper" },
            { cash: 0, items: { "Nuclear Program Files": 5, "Degraded Execution Footage": 5, "Binding Catalyst": 10, "Nitro Compounds": 10 }, gives: "Rescues 5% cheaper", verify: "No cash per 2 sites (dmztracker.gg, metaradar.gg); others don't list cash" },
            // Tier III: no cash confirmed in game (27 Nov 2026)
            { cash: 0, items: { "W.M.D. Manifest": 5, "Foreign Intelligence Targets": 5, "Power Regulator": 10, "Comms Module": 10 }, gives: "Rescues 5% cheaper" },
            // Tier IV: only metaradar says no cash ("reported"); still unconfirmed (12 Dec 2026)
            { cash: null, items: { "Sanctioned Assassination List": 5, "Ballistic Fabric": 30, "Nylon Laminate": 30, "Prototype RF Module": 10 }, gives: "Rescues 5% cheaper" }
        ],
        "Gunsmith Upgrade": [
            { cash: 50000, items: { "Reactive Metals": 20, "CPU": 10, "Power Regulator": 5 }, gives: "Gunsmith 5% cheaper" },
            { cash: 100000, items: { "Nitro Compounds": 20, "Comms Module": 10, "Military Composites": 10 }, gives: "Gunsmith 5% cheaper" }
        ],
        "Vendor Item Upgrade": [
            { cash: 0, items: { "Electronic Sensors": 20, "CPU": 10, "Printed Circuit Board": 10, "Prototype RF Module": 2 }, gives: "More items for sale", verify: "No cash per 2 sites (dmztracker.gg, metaradar.gg); others don't list cash" },
            // Tier II: no cash confirmed in game (27 Nov 2026)
            { cash: 0, items: { "Control Unit": 20, "High-Tenacity Fibers": 10, "Nylon Cloth": 10, "Nano-Structured Alloy": 2 }, gives: "More items for sale" }
        ],
        "Bank Upgrade": [
            { cash: 20000, items: {}, gives: "Bank holds $250,000" },
            { cash: 50000, items: {}, gives: "Bank holds $500,000" },
            { cash: 100000, items: { "Infantry Invasion Plans": 5 }, gives: "Bank holds $1,000,000" },
            { cash: 200000, items: { "Ballistic Flight Logs": 5, "Regional Combat Notes": 5 }, gives: "Bank holds $2,000,000" },
            { cash: 500000, items: { "Degraded Execution Footage": 10 }, gives: "Bank holds $5,000,000" },
            { cash: 500000, items: { "Nuclear Program Files": 10, "Encrypted Archive": 10 }, gives: "Bank holds $10,000,000" },
            { cash: 500000, items: { "W.M.D. Manifest": 10 }, gives: "Bank holds $25,000,000" },
            { cash: 500000, items: { "Foreign Intelligence Targets": 10, "Cipher Code Ledger": 10 }, gives: "Bank holds $50,000,000", verify: "Community-reported (4 sites; one copies another)" },
            { cash: 500000, items: { "Sanctioned Assassination List": 10 }, gives: "Bank holds $100,000,000", verify: "Community-reported (4 sites; one copies another)" },
            { cash: 500000, items: { "Gold Bar": 10 }, gives: "Bank holds $250,000,000", verify: "Community-reported (4 sites; one copies another)" },
            { cash: 500000, items: { "Gold Skull": 10 }, gives: "Bank holds $500,000,000", verify: "Community-reported (4 sites; one copies another)" },
            { cash: null, items: { "Gold Bar": 20, "Gold Skull": 20, "Irradiated Container": 3, "Fulton Drop Marker": 3 }, gives: "Bank holds $1,000,000,000", verify: "4 sites list the items; none gives the cash cost" },
            { cash: null, items: { "Reactor DRC Locker": 1, "Shopping DRC Locker": 1, "Air Base DRC Weapons Locker": 1, "Door Breacher Charge": 5 }, gives: "Bank holds $2,000,000,000", verify: "4 sites list the items; none gives the cash cost" }
        ],
        "Uncommon Ingredient Printing": [
            { cash: 50000, items: { "Biomaterials": 20, "High-Tenacity Fibers": 10, "Comms Module": 5 }, gives: "Print Uncommon ingredients" }
        ],
        "Epic Ingredient Printing": [
            { cash: 100000, items: { "Binding Catalyst": 10, "Printed Circuit Board": 10, "Military Composites": 5 }, gives: "Print Epic ingredients" }
        ]
    },

    // Optional rarity tag for any blueprint. Colors are in styles.css under "RARITY COLORS".
    rarities: [
        { id: "common", label: "COMMON" },
        { id: "uncommon", label: "UNCOMMON" },
        { id: "rare", label: "RARE" },
        { id: "epic", label: "EPIC" },
        { id: "legendary", label: "LEGENDARY" },
        { id: "ultra", label: "ULTRA" }
    ],

    // Materials for the NOTES & MATERIALS view: click one in the app to track how many
    // you have vs. need. Each entry is a name, or { name, rarity } to color it
    // (rarity ids are listed in `rarities` above).
    // Ingredients + rarities: the CODMunity DMZ item database (24 Oct 2026), every
    // printer ingredient (KEEP) item. Other databases disagree on some rarities.
    // Add, rename, or regroup freely; you can also add materials in the app.
    materialCatalog: {
        "BASE RESOURCES": ["Synthetics", "Electronics", "Chemicals", "Metals"],
        "INGREDIENTS": [
            // Legendary
            { name: "Military Composites", rarity: "legendary" },
            { name: "Nano-Structured Alloy", rarity: "legendary" },
            { name: "Prototype RF Module", rarity: "legendary" },
            { name: "Experimental Compounds", rarity: "legendary" }, // from the 3-Plate Ballistic Gel Vest screen (orange icon)
            // Season 1 (X01), can't be printed. Sources: codcentral, dmztracker.com, dmzmap (Nov 2026)
            { name: "Specter Fabric Sample", rarity: "legendary" }, // The Captain (X01), X01 Orders page 3, X01 loot
            { name: "SR-16 Bio Agent Sample", rarity: "legendary" }, // X01 Orders page 4, Deep Vault, flooded barracks
            // Epic
            { name: "Alloyed Plating", rarity: "epic" },
            { name: "Ballistic Fabric", rarity: "epic" },
            { name: "Nylon Laminate", rarity: "epic" },
            { name: "Power Regulator", rarity: "epic" },
            { name: "Stabilized Reagents", rarity: "epic" },
            { name: "Volatile Explosives", rarity: "epic" },
            { name: "Comms Module", rarity: "epic" },
            { name: "Turned Components", rarity: "epic" },
            // Rare
            { name: "Stock Rod", rarity: "rare" },
            { name: "CPU", rarity: "rare" },
            { name: "Binding Catalyst", rarity: "rare" },
            { name: "Structural Alloy", rarity: "rare" },
            { name: "Nitro Compounds", rarity: "rare" },
            { name: "High-Tenacity Fibers", rarity: "rare" },
            { name: "Printed Circuit Board", rarity: "rare" },
            { name: "Nylon Cloth", rarity: "rare" },
            // Uncommon
            { name: "Biomaterials", rarity: "uncommon" },
            { name: "Electronic Sensors", rarity: "uncommon" },
            { name: "Rigid Synthetics", rarity: "uncommon" },
            { name: "Reactive Metals", rarity: "uncommon" },
            { name: "Detonators", rarity: "uncommon" },
            { name: "Control Unit", rarity: "uncommon" }
        ],
        // Valuables (researched 19 Dec 2026; community databases, nothing official): codmunity, codcentral,
        // ggranked, dmztracker.gg, dmzcodex, codstats, dmzinteractivemap, dmzmap, metaradar, missionkey.
        // At least 2 sites agree on every rarity and value. Left out: Genesis Vial and Quantum Archive
        // (one site only), Cash Bag (a side op item), dog tags.
        "VALUABLES": [
            valuable("Gold Bar", "ultra", 25000),
            valuable("Gold Skull", "ultra", 25000),
            valuable("Irradiated Container", "ultra", 0, "Sells for nothing as it is. Needed for a late Bank Upgrade, or decontaminate it in Reactor 02 and open it"),
            valuable("Sanctioned Assassination List", "legendary", 10000),
            valuable("W.M.D. Manifest", "epic", 5000),
            valuable("Foreign Intelligence Targets", "epic", 5000),
            valuable("Cipher Code Ledger", "epic", 5000),
            valuable("Degraded Execution Footage", "rare", 2000),
            valuable("Encrypted Archive", "rare", 2000, "One site says $4,000"),
            valuable("Nuclear Program Files", "rare", 2000),
            valuable("Ballistic Flight Logs", "uncommon", 1000),
            valuable("Infantry Invasion Plans", "uncommon", 1000),
            valuable("Regional Combat Notes", "uncommon", 1000),
            // Fixed spots on Hajin, one per match (codcentral, ggranked)
            valuable("North Korean Bayonet", "uncommon", 1000, "Hajin, fixed spot"),
            valuable("Rex's Goggles", "uncommon", 1000, "Hajin, fixed spot"),
            valuable("Dud Mortar Round", "uncommon", 1000, "Hajin, fixed spot"),
            valuable("Ju-Kwon's Glasses", "uncommon", 1000, "Hajin, fixed spot"),
            valuable("Reed's Helmet", "uncommon", 1000, "Hajin, fixed spot")
        ],
        // Only found in X01. Several pay for the Resupply Run: X01 trades (live-events/events.js)
        "VALUABLES: X01": [
            valuable("R-18: Grade 3 Bio-Toxin", "ultra", 50000),
            valuable("Gilded Guardian of Allegiance", "ultra", 30000),
            valuable("Gilded Medal of Absolute Loyalty", "legendary", 15000),
            valuable("Weapons Grade Isotope", "legendary", 12000, "One site says $24,000 since 2 Dec (7 say $12,000): check in game"),
            valuable("Human Trial Records: R-18", "epic", 8000),
            valuable("Gilded Maritime Relic", "epic", 7000),
            valuable("Ceramic Pup of Loyalty", "epic", 6000),
            valuable("Animal Trial Records: R-4", "rare", 3000),
            valuable("R-4 Bio-Compound", "rare", 3000),
            valuable("Medal of Unquestioning Service", "rare", 2500)
        ],
        // Season 1 Reloaded (Dec 2026): a Rare valuable ($2,500) spent on the printer's Special tab.
        // Found in lockers, rifle cases and safes (codcentral; dmzcodex)
        "SEASONAL": [
            valuable("Seasonal Contraband", "rare", 2500, "Spend it on the printer's Special tab")
        ]
    },

    // What each 3D Printer item costs to craft: "Item": { "Material": amount, ... }.
    // Picking items under "Crafting for" adds these up into a shopping list.
    // Item names should match the printer recipe names above; material names should
    // match materialCatalog. Sources: in-game 3D Printer screens (marked "in game"),
    // the rest from codmunity.gg's DMZ crafting planner (Nov 2026).
    // Items not listed here can't be picked yet: add them the same way.
    craftingRecipes: {
        // ---- Season 1 (X01), Nov 2026: see recipeCatalog for sources ----
        // FOB printer
        "Consumable Box":                      { "Synthetics": 120, "High-Tenacity Fibers": 2, "Biomaterials": 4 },
        "Medical Box":                         { "Metals": 100, "Stabilized Reagents": 1, "Binding Catalyst": 4 },
        "Hazmat Box":                          { "Synthetics": 120, "Alloyed Plating": 1, "Nylon Cloth": 4 },
        "Survivor Box":                        { "SR-16 Bio Agent Sample": 1, "Stabilized Reagents": 3, "Nitro Compounds": 6 }, // codcentral + missionkey.io
        "Utility Box":                         { "Nano-Structured Alloy": 1, "Comms Module": 2, "Printed Circuit Board": 6 },
        "Staff Emergency Exfil Keycard":       { "Electronics": 80, "Printed Circuit Board": 6, "Control Unit": 10 }, // codcentral + nomaddmzhub; the FOB version exists (seen in game)
        // X01 printer
        "3.5-Plate Armor Vest":                { "Specter Fabric Sample": 1, "Power Regulator": 2, "Structural Alloy": 5 },
        "Argonaut Armor":                      { "Specter Fabric Sample": 1, "Alloyed Plating": 2, "High-Tenacity Fibers": 5 },
        "Survivor Box (X01)":                  { "SR-16 Bio Agent Sample": 1, "Ballistic Fabric": 2, "High-Tenacity Fibers": 3 },
        "Encodable Blank Keycard":             { "Printed Circuit Board": 6, "Control Unit": 8 },
        "Staff Emergency Exfil Keycard (X01)": { "CPU": 2, "Printed Circuit Board": 4, "Control Unit": 8 },
        "Experimental Compounds":              { "Volatile Explosives": 2, "Binding Catalyst": 5 },
        "Military Composites":                 { "Nylon Laminate": 2, "Nylon Cloth": 5 },
        "Nano-Structured Alloy":               { "Turned Components": 2, "Structural Alloy": 5 },
        "Prototype RF Module":                 { "Power Regulator": 2, "CPU": 5 },

        // ---- From in-game screenshots ----
        "Smelling Salts":             { "Chemicals": 30, "Detonators": 3 },
        "2-Plate Ballistic Gel Vest": { "Synthetics": 50, "Binding Catalyst": 3, "Reactive Metals": 10 },
        "2-Plate Helmet Armor Vest":  { "Synthetics": 50, "Structural Alloy": 3, "Reactive Metals": 10 },
        "3-Plate Armor Vest":         { "Ballistic Fabric": 2, "Nylon Cloth": 5, "Reactive Metals": 10 },
        "3-Plate Ballistic Gel Vest": { "Experimental Compounds": 2, "Stabilized Reagents": 4, "Biomaterials": 10 },
        "3-Plate Helmet Armor Vest":  { "Nano-Structured Alloy": 2, "Alloyed Plating": 4, "Reactive Metals": 10 },
        "Medium Scavenger Backpack":  { "Metals": 50, "Nylon Cloth": 3, "Rigid Synthetics": 10 },
        "Medium Weapon Backpack":     { "Synthetics": 50, "High-Tenacity Fibers": 3, "Rigid Synthetics": 10 },
        "Medium Secure Backpack":     { "Alloyed Plating": 2, "Nylon Cloth": 5, "Reactive Metals": 10 },
        "Large Backpack":             { "Nylon Laminate": 2, "Structural Alloy": 5, "Rigid Synthetics": 10 },
        "Large Scavenger Backpack":   { "Nylon Laminate": 2, "High-Tenacity Fibers": 5, "Rigid Synthetics": 10 },
        "Large Secure Backpack":      { "Prototype RF Module": 2, "Alloyed Plating": 4, "Rigid Synthetics": 10 },
        // Field upgrades
        "Inflatable Decoy":           { "Synthetics": 15, "Electronics": 15 },
        "Ammo Box":                   { "Synthetics": 15, "Metals": 15 },
        "Portable Radar":             { "Synthetics": 15, "Electronics": 15 },
        "Razor Wire Trap":            { "Electronics": 15, "Metals": 15 },
        "Rebreather":                 { "Synthetics": 15, "Chemicals": 15 },
        "Riot Shield":                { "Synthetics": 15, "Metals": 15 },
        "Seeker Drone":               { "Synthetics": 15, "Electronics": 15 },
        "Smoke Wall":                 { "Electronics": 15, "Chemicals": 15 },
        "Defibrillator":              { "Electronics": 30, "Control Unit": 3 },
        "DDOS":                       { "Electronics": 30, "Detonators": 3 },
        "Recon Drone":                { "Metals": 30, "Electronic Sensors": 3 },
        "Trophy System":              { "Electronics": 15, "Control Unit": 3 },
        "SAM Airburst Turret":        { "Metals": 30, "Detonators": 3 },
        "Fulton Drop Marker":         { "Prototype RF Module": 1, "Comms Module": 3, "Control Unit": 5 },
        // Fire support
        "Care Package":               { "Electronics": 20, "Control Unit": 2, "Rigid Synthetics": 2 },
        "Combat Drone":               { "Electronics": 30, "CPU": 2, "Control Unit": 5 },
        "UAV":                        { "Electronics": 30, "Structural Alloy": 2, "Electronic Sensors": 5 },
        "Bomb Glider":                { "Chemicals": 30, "Stock Rod": 2, "Control Unit": 5 },
        "Bombing Run":                { "Chemicals": 30, "Nitro Compounds": 2, "Control Unit": 5 },
        "Artillery Beacon":           { "Volatile Explosives": 2, "Nitro Compounds": 3, "Detonators": 5 },
        "Impact Warhead":             { "Turned Components": 2, "Nitro Compounds": 3, "Detonators": 5 },
        "Advanced UAV":               { "Comms Module": 2, "Nitro Compounds": 3, "Electronic Sensors": 5 },
        "Railgun Sentry":             { "Power Regulator": 2, "Nitro Compounds": 3, "Control Unit": 5 },
        "Crossfire":                  { "Prototype RF Module": 2, "Volatile Explosives": 3, "Electronic Sensors": 5 },
        // Gear
        "Gas Mask":                   { "Chemicals": 30, "Rigid Synthetics": 3 },
        "Durable Gas Mask":           { "Chemicals": 30, "High-Tenacity Fibers": 1, "Biomaterials": 5 },
        "Weak Night Vision Goggles":  { "Metals": 25, "Control Unit": 5 },
        "Night Vision Goggles":       { "Metals": 50, "Printed Circuit Board": 3, "Control Unit": 10 },
        "Elite Night Vision Goggles": { "Power Regulator": 2, "CPU": 3, "Electronic Sensors": 5 },
        "Parachute":                  { "Turned Components": 2, "Nylon Cloth": 5, "Rigid Synthetics": 10 },

        // ---- Tacticals & lethals: criticalhits.com.br and gamingpromax.com (both agree) ----
        // Tacticals
        "Concussion Grenade":   { "Synthetics": 10, "Chemicals": 10 },
        "Snapshot Grenade":     { "Synthetics": 10, "Chemicals": 10 },
        "Smoke Grenade":        { "Synthetics": 10, "Chemicals": 10 },
        "Shock Stick":          { "Synthetics": 10, "Chemicals": 10 },
        "Screamer Mine":        { "Synthetics": 10, "Chemicals": 10 },
        "Flash":                { "Synthetics": 10, "Chemicals": 10 },
        "Decoy Grenade":        { "Synthetics": 10, "Chemicals": 10 },
        "Stim":                 { "Synthetics": 15, "Chemicals": 15 },
        "Heartbeat Sensor":     { "Synthetics": 25, "Chemicals": 25 },
        "Spotter Scope":        { "Synthetics": 50, "Electronic Sensors": 5 },
        // Lethals
        "C4":                   { "Chemicals": 10, "Metals": 10 },
        "Claymore":             { "Chemicals": 10, "Metals": 10 },
        "Frag Grenade":         { "Chemicals": 10, "Metals": 10 },
        "Molotov Cocktail":     { "Chemicals": 10, "Metals": 10 },
        "Zip Gun":              { "Chemicals": 10, "Metals": 10 },
        "Proximity Mine":       { "Chemicals": 10, "Metals": 10 },
        "Semtex":               { "Chemicals": 10, "Metals": 10 },
        "Thermite":             { "Chemicals": 10, "Metals": 10 },
        "Drill Charge":         { "Chemicals": 15, "Metals": 15 },
        "Trip Wire":            { "Chemicals": 15, "Metals": 15 },
        "Throwing Knife":       { "Chemicals": 25, "Metals": 25 },

        // ---- First from gamingpromax.com; 5+ sites agree (audit 12 Dec 2026) ----
        "Door Breacher Charge": { "Experimental Compounds": 1, "Stock Rod": 5, "Volatile Explosives": 3 },
        "Armor Box":            { "Metals": 30, "Reactive Metals": 3 },
        "Disposable Parachute": { "Chemicals": 30, "Rigid Synthetics": 3 },

        // ---- From codmunity.gg; 5+ sites agree (audit 12 Dec 2026), not checked in game ----
        // Consumables
        "Energy Drink":         { "Chemicals": 10, "Metals": 10 },
        "Bandage":              { "Synthetics": 15, "Chemicals": 15 },
        "Pain Killers":         { "Electronics": 15, "Chemicals": 15 },
        "Sedative Inhaler":     { "Synthetics": 15, "Chemicals": 15 },
        "Radiation Blockers":   { "Chemicals": 30, "Biomaterials": 3 }, // was Electronics 15 + Chemicals 15 (codmunity); 2 newer sites agree
        "Medkit":               { "Chemicals": 30, "Binding Catalyst": 1, "Biomaterials": 5 },
        "Self-Revive Kit":      { "Biomaterials": 5, "Binding Catalyst": 3, "Stabilized Reagents": 1 }, // 6 of 7 sites (12 Dec 2026); gamerant (25 Oct) says 5 Binding Catalyst
        // Plate carriers
        "1-Plate Armor Vest":   { "Synthetics": 25, "Metals": 25 },
        "2-Plate Armor Vest":   { "Synthetics": 50, "Reactive Metals": 5 },
        "Tempered Armor Vest":  { "Military Composites": 2, "Ballistic Fabric": 4, "Rigid Synthetics": 10 },
        // Backpacks
        "Small Backpack":            { "Synthetics": 25, "Metals": 25 },
        "Medium Backpack":           { "Synthetics": 50, "Rigid Synthetics": 5 },
        "Small Secure Backpack":     { "Metals": 50, "Rigid Synthetics": 10, "Structural Alloy": 3 },
        "Secure Scavenger Backpack": { "Military Composites": 2, "Nylon Laminate": 4, "Reactive Metals": 10 },
        // Field upgrades
        "Revive Pistol":        { "Power Regulator": 2, "Binding Catalyst": 3, "Detonators": 5 },

        // ---- Ingredients tab (audit 12 Dec 2026, 5-6 sites; see recipeCatalog) ----
        "Biomaterials":         { "Synthetics": 20, "Chemicals": 20 },
        "Control Unit":         { "Electronics": 20, "Metals": 20 },
        "Detonators":           { "Electronics": 20, "Chemicals": 20 }, // dmzcodex: Electronics + Metals
        "Electronic Sensors":   { "Synthetics": 20, "Electronics": 20 },
        "Reactive Metals":      { "Chemicals": 20, "Metals": 20 },
        "Rigid Synthetics":     { "Synthetics": 20, "Metals": 20 },
        "Alloyed Plating":      { "Metals": 100, "Structural Alloy": 3 },
        "Ballistic Fabric":     { "Synthetics": 100, "High-Tenacity Fibers": 3 },
        "Comms Module":         { "Electronics": 100, "CPU": 3 },
        "Nylon Laminate":       { "Synthetics": 100, "Nylon Cloth": 3 },
        "Power Regulator":      { "Electronics": 100, "Printed Circuit Board": 3 },
        "Stabilized Reagents":  { "Chemicals": 100, "Binding Catalyst": 3 },
        "Turned Components":    { "Metals": 100, "Stock Rod": 3 },
        "Volatile Explosives":  { "Chemicals": 100, "Nitro Compounds": 3 },

        // ---- Special tab, Season 1 Reloaded (codcentral + dmzcodex; check the printer) ----
        "Self-Revive Kit (Special)":    { "Seasonal Contraband": 2 },
        "Revive Pistol (Special)":      { "Seasonal Contraband": 3 },
        "Large Backpack (Special)":     { "Seasonal Contraband": 5 },
        "3-Plate Armor Vest (Special)": { "Seasonal Contraband": 5 },
        "Advanced UAV (Special)":       { "Seasonal Contraband": 5 },
        "Parachute (Special)":          { "Seasonal Contraband": 8 }
    },

    // If you rename a material above, map OLD -> NEW here so tracked counts follow it.
    materialRenames: {
        "PCB": "Printed Circuit Board"
    },

    // CHALLENGES tab: the "Quick start" buttons. Clicking one fills in the add form.
    //   type: "money" (target in $), "count" (target number + unit), or "list" (items to check off)
    // Add your own regular goals here.
    challengeTemplates: [
        { title: "Bank $1,000,000", type: "money", target: 1000000 },
        { title: "Loot compounds", type: "count", target: 5, unit: "compounds" },
        { title: "Kill lieutenants", type: "list", items: [] },
        { title: "Successful extracts", type: "count", target: 10, unit: "extracts" },
        { title: "Finish contracts", type: "count", target: 5, unit: "contracts" },
        { title: "Open key rooms", type: "list", items: [] },
        { title: "Extract with Legendary loot", type: "count", target: 3, unit: "times" }
    ]
};

// =========================
// EVENTS (the EVENTS tab: live countdowns, reward counters, event camos)
// =========================
// Every time has its time zone (PT = UTC-8 in winter); the app shows it in your own local time.
// Fields: id (saved progress is kept under it: don't rename), name, modes ("mp" | "dmz" | "wz"),
// kind (a short label), start / end (ISO time; end: null = not announced, with endNote),
// timeUnknown (true = only the dates are known: shown without a time), timeNote, summary,
// counter ({ label }: a − / + counter whose rewards light up at each `at`), rewards
// ([{ at?, text }]), camos ([{ id, name, group?, challenge: { mp, dmz, wz }, note?, auto? }];
// auto: "all" = done by itself once every other camo of the event is ticked), notes, verify,
// sources. weekly: { first (first start), hours, label } repeats every 7 days.
// Ended events stay listed for 3 weeks after they end.
const seasonInfo = {
    name: "SEASON 1 RELOADED",
    note: "Started 2 Dec 2026. Season 2 has no official date yet (estimates range from 6 Jan to early February)."
};
const eventsChecked = "Event dates and rewards checked 12 Dec 2026 against community sites (callofduty.com wouldn't load). Check the game for changes.";
// Sources (12 Dec 2026): codcentral (events page 11 Dec), timesaver, unplayed, lfcarry, theclick,
// gamerant, gamer.org, games.gg, dmzmap, metaradar, dmzcodex, bosslobbies, mmoexp, and the official
// patch notes through patchbot.io. Only a few events publish a time; the rest use timeUnknown.
const events = [
    // ===== LIVE NOW =====
    {
        id: "natural-concealment", name: "NATURAL CONCEALMENT", modes: ["mp", "dmz", "wz"], kind: "Event camos",
        start: "2026-12-08T10:00:00-08:00", end: "2026-12-16T10:00:00-08:00", timeUnknown: true, timeNote: "No start or end time announced: the countdown assumes 10 AM PT, the usual reset.",
        summary: "Round 2 of November's camo event. Finish a class's challenge in any one mode for its Forest Dusk camo; all 7 unlock the animated Woodfall camo.",
        camos: [
            { id: "nc-ar", name: "FOREST DUSK", group: "ASSAULT RIFLES", challenge: { mp: "100 kills with any Assault Rifle", dmz: "300 kills with any Assault Rifle", wz: "30 kills with any Assault Rifle" } },
            { id: "nc-smg", name: "FOREST DUSK", group: "SMGS", challenge: { mp: "50 hipfire kills with any SMG", dmz: "150 hipfire kills with any SMG", wz: "15 hipfire kills with any SMG" } },
            { id: "nc-lmg", name: "FOREST DUSK", group: "LMGS", challenge: { mp: "50 mounted kills with any LMG", dmz: "150 mounted kills with any LMG", wz: "20 mounted kills with any LMG" } },
            { id: "nc-shotgun", name: "FOREST DUSK", group: "SHOTGUNS", challenge: { mp: "50 point blank kills with any Shotgun", dmz: "150 point blank kills with any Shotgun", wz: "20 point blank kills with any Shotgun" } },
            { id: "nc-marksman", name: "FOREST DUSK", group: "MARKSMAN RIFLES", challenge: { mp: "30 longshot kills with any Marksman Rifle", dmz: "75 longshot kills with any Marksman Rifle", wz: "15 longshot kills with any Marksman Rifle" } },
            { id: "nc-sniper", name: "FOREST DUSK", group: "SNIPER RIFLES", challenge: { mp: "20 one-shot kills with any Sniper Rifle", dmz: "50 headshot kills with any Sniper Rifle", wz: "10 headshot kills with any Sniper Rifle" },
                note: "DMZ: 5 sites say headshots, one says one-shot kills. Check in game." },
            { id: "nc-melee", name: "FOREST DUSK", group: "MELEE", challenge: { mp: "30 kills with any Melee weapon", dmz: "100 kills with any Melee weapon", wz: "10 kills with any Melee weapon" } },
            { id: "nc-woodfall", name: "WOODFALL", group: "MASTERY", auto: "all", challenge: { mp: "Unlock all 7 Forest Dusk camos" },
                note: "Animated, and works on every weapon (pistols and launchers too). Ticks itself when the 7 above are done." }
        ],
        notes: [
            "Each Forest Dusk works only on its own class. Pistols and Launchers have no Forest Dusk challenge.",
            "Progress from round 1 (16-23 Nov) carries over, so your ticks are kept."
        ],
        sources: "timesaver, lfcarry, unplayed, theclick, codcentral (4+ agree on every number)"
    },
    {
        id: "threat-briefing-deathstalker", name: "THREAT BRIEFING: DEATHSTALKER", modes: ["dmz"], kind: "Threat Briefing",
        start: "2026-12-03T10:00:00-08:00", end: "2026-12-15T10:00:00-08:00", timeUnknown: true, timeNote: "No start or end time announced: the countdown assumes 10 AM PT, the usual reset.",
        summary: "Shoot down the Deathstalker over Hajin and exfil Agentic Targeting Cores. Every wreck has at least one, in a Helicopter Piece container; the whole squad gets credit.",
        counter: { label: "Agentic Targeting Cores exfilled" },
        rewards: [
            { at: 1, text: "2x Fulton Drop Marker" },
            { at: 3, text: "2x Medkit" },
            { at: 5, text: "3-Plate Ballistic Gel Vest (two sites say 2)" },
            { at: 7, text: "2x Medium Secure Backpack" },
            { at: 10, text: "Advanced SERE Kit" }
        ],
        notes: ["Progress carries into the next run of this briefing (codcentral). See the Boss Board for how to bring it down."],
        sources: "codcentral, dmzmap, games.gg, gamerfuzion, dmzcodex, metaradar (8+ agree on the dates)"
    },
    {
        id: "war-on-christmas", name: "WAR ON CHRISTMAS EVENT PASS", modes: ["mp", "dmz", "wz"], kind: "Event Pass",
        start: "2026-12-02T09:00:00-08:00", end: "2027-01-05T09:00:00-08:00",
        summary: "Earn XP in any mode to unlock the free tiers. The free track ends with the JAK 12 and has the ZLR Talonhawk at tier 4. Premium costs 1,100 COD Points.",
        counter: { label: "Free tiers unlocked" },
        rewards: [
            { at: 1, text: "Black Coal Operator Skin" },
            { at: 2, text: "Joy Thief charm" },
            { at: 3, text: "Battle Pass Token" },
            { at: 4, text: "ZLR Talonhawk" },
            { at: 5, text: "DMZ Survival Kit" },
            { at: 6, text: "Deer Terror sticker" },
            { at: 7, text: "Stuffer animated emblem" },
            { at: 8, text: "M16 Burst Apex Attachment (M4)" },
            { at: 9, text: "1-Hour Double XP Token" },
            { at: 10, text: "JAK 12" }
        ],
        notes: [
            "Premium track: Klaus Operator, DMZ SERE Kit, \"Blixem\" JAK 12 blueprint, Wrap It Up calling card, Lead Elf decal, \"Fire Warning\" M4 blueprint, Mighty Pine frag skin, Snow Day gun screen, Do Not Shake loading screen, Santa's Six Operator Skin.",
            "One site says the JAK 12, M16 Burst and Talonhawk move to the Armory after the event."
        ],
        verify: "End 5 Jan 9 AM PT per gamerant, gamer.org and codcentral; other sites say no end date is published.",
        sources: "gamerant, gamer.org, codcentral, timesaver, games.gg, unplayed"
    },
    {
        id: "christmas-truce", name: "CHRISTMAS TRUCE", modes: ["dmz"], kind: "Event camo",
        start: "2026-12-07T10:00:00-08:00", end: null, endNote: "the end of Season 1 Reloaded (date not announced)", timeUnknown: true, timeNote: "No start or end time announced: the countdown assumes 10 AM PT, the usual reset.",
        summary: "Exfil on the same chopper as an enemy squad in DMZ PvP while both squads carry a Lieutenant Dog Tag case. Both squads get the Printed camo; once is enough.",
        camos: [
            { id: "printed", name: "PRINTED", group: "WEAPON CAMO", challenge: { dmz: "Exfil with an enemy squad on the same chopper in DMZ PvP (Contested or X01), both carrying a Lieutenant Dog Tag case" } }
        ],
        notes: ["Neutral (PvE) lobbies don't count."],
        verify: "Sites disagree on whether every operator or one per squad must carry a dog tag case.",
        sources: "official patch notes (7 Dec, via patchbot), bosslobbies, gamerant, gamer.org, unplayed"
    },
    {
        id: "seasonal-contraband", name: "SEASONAL CONTRABAND", modes: ["dmz"], kind: "Loot",
        start: "2026-12-11T10:00:00-08:00", end: null, endNote: "not announced", timeUnknown: true, timeNote: "No start or end time announced: the countdown assumes 10 AM PT, the usual reset.",
        summary: "A Rare valuable ($2,500) found in lockers, rifle cases and safes. Exfil it and spend it on the 3D Printer's Special tab (see Blueprints & Recipes).",
        sources: "codcentral, dmzmap, timesaver, games.gg, metaradar"
    },
    {
        id: "snowball-modes", name: "STAY FROSTY + SNOWBALL FIGHT", modes: ["mp"], kind: "Limited modes",
        start: "2026-12-09T10:00:00-08:00", end: null, endNote: "not announced", timeUnknown: true, timeNote: "No start or end time announced: the countdown assumes 10 AM PT, the usual reset.",
        summary: "Holiday limited-time modes in Multiplayer. No camo, and snowball kills don't count for gun camos.",
        sources: "7+ sites incl. unplayed, noobfeed"
    },
    {
        id: "grinding-for-royalty", name: "GRINDING FOR ROYALTY", modes: ["wz"], kind: "Event camos",
        start: "2026-11-06T09:00:00-08:00", end: null, endNote: "the end of Season 1", timeUnknown: true, timeNote: "No start or end time announced: the countdown assumes 10 AM PT, the usual reset.",
        summary: "Warzone challenges in Battle Royale and Resurgence (Casual too; limited-time modes don't count). Each gives 1,000 XP.",
        counter: { label: "Challenges completed" },
        rewards: [
            { at: 10, text: "Gold Mosaic camo" },
            { at: 25, text: "Gold Excellence camo" }
        ],
        sources: "theclick, lfcarry, gamerant"
    },

    // Resupply Run: X01 now lives in live-events/events.js (the live event file).

    // ===== UPCOMING =====
    {
        id: "seasonal-supply-crates", name: "SEASONAL SUPPLY CRATES", modes: ["wz"], kind: "Warzone",
        start: "2026-12-16T10:00:00-08:00", end: null, endNote: "not announced", timeUnknown: true, timeNote: "No start or end time announced: the countdown assumes 10 AM PT, the usual reset.",
        summary: "Holiday supply crates on Warzone Hajin (codcentral: \"Naughty or Nice\").",
        camos: [
            { id: "slay-drop", name: "SLAY DROP", group: "WEAPON CAMO", challenge: { wz: "Open 3 Slay Drop Crates in Warzone" } }
        ],
        notes: ["In game (12 Dec) Slay Drop is already listed with the event camos, locked: \"Open 3 Slay Drop Crates\". It isn't the Christmas Truce camo (that one is Printed)."],
        verify: "Sources say the crates are in Warzone; one says they've been around since 3 Dec, others say from 16 Dec.",
        sources: "7+ sites incl. codcentral, gamerant, mmoexp"
    },
    {
        id: "resolution-kill", name: "RESOLUTION: KILL", modes: ["mp", "dmz", "wz"], kind: "Leaderboard",
        start: "2026-12-17T10:00:00-08:00", end: null, endNote: "not announced", timeUnknown: true, timeNote: "No start or end time announced: the countdown assumes 10 AM PT, the usual reset.",
        summary: "A kills leaderboard across every mode. Rewards include an LMG weapon blueprint and a vehicle camo.",
        verify: "Points per kill (DMZ 2, MP 10, WZ 20) and 4-hour resets are from one site and match the Thanksgiving Duty Roster, so they may be copied. One site says it started 2 Dec.",
        sources: "official blog (quoted), codcentral, mw4.gg, unplayed, metaradar"
    },
    {
        id: "free-trial", name: "FREE TRIAL WEEKEND", modes: ["mp", "dmz"], kind: "Free access",
        start: "2026-12-18T10:00:00-08:00", end: "2026-12-21T10:00:00-08:00",
        summary: "Free to play: the first two Campaign missions, a Multiplayer playlist and all of DMZ (PvE included). Good for bringing in a squad.",
        sources: "timesaver, happygamer, games.gg, gamertagmythras"
    },

    // ===== EVERY WEEK =====
    {
        id: "joint-fire", name: "JOINT FIRE", modes: ["mp", "dmz", "wz"], kind: "Weekly",
        weekly: { first: "2026-11-20T10:00:00-08:00", hours: 24, label: "Every Friday for 24 hours" }, timeUnknown: true, timeNote: "No start or end time announced: the countdown assumes 10 AM PT, the usual reset.",
        summary: "Earn Joint Fire event XP with a squad: solo 100%, duo 300%, trio or more 500%. Progress carries from one Friday to the next.",
        counter: { label: "Joint Fire XP earned (thousands)" },
        rewards: [
            { at: 150, text: "Move On Targets calling card" },
            { at: 300, text: "Weapon XP Token (30 min)" },
            { at: 450, text: "XP Token (1 hr)" },
            { at: 600, text: "XP Token (30 min)" },
            { at: 750, text: "Fast-Rope In emblem" },
            { at: 900, text: "XP Token (1 hr)" },
            { at: 1050, text: "Teamwork charm" },
            { at: 1200, text: "Battle Pass XP Token (30 min)" },
            { at: 1350, text: "Weapon XP Token (1 hr) + \"Squad Work\" Hyeon Burst blueprint for all 9" }
        ],
        notes: ["\"Every Friday through Season 1\" (official patch notes, 16 Nov)."],
        sources: "official patch notes (via patchbot), codcentral, theclick, upblazed, timesaver"
    },

    // ===== ENDED (shown for 3 weeks) =====
    {
        id: "threat-briefing-captain", name: "THREAT BRIEFING: THE CAPTAIN", modes: ["dmz"], kind: "Threat Briefing",
        start: "2026-11-24T10:00:00-08:00", end: "2026-12-02T10:00:00-08:00", timeUnknown: true, timeNote: "No start or end time announced: the countdown assumes 10 AM PT, the usual reset.",
        summary: "X01: exfil Prototype Helmets (from The Captain and X01 loot). It comes back later and keeps your progress.",
        counter: { label: "Prototype Helmets exfilled" },
        rewards: [
            { at: 1, text: "2x Large Backpack" },
            { at: 3, text: "2x Self-Revive Kit" },
            { at: 5, text: "2x Tempered Armor Vest" },
            { at: 7, text: "Argonaut Armor" },
            { at: 10, text: "Advanced SERE Kit" }
        ],
        sources: "codcentral, metaradar, u4n"
    },
    {
        id: "thanksgiving-duty-roster", name: "THANKSGIVING DUTY ROSTER", modes: ["mp", "dmz", "wz"], kind: "Leaderboard",
        start: "2026-11-23T10:00:00-08:00", end: "2026-12-02T10:00:00-08:00",
        summary: "A kills leaderboard. Rewards: 1st Ursine emblem, top 5 \"Bird Call\" Astaroth .57 blueprint, top 10 Ictus Avium sticker, top 15 No More Hibernation calling card, top 30 Bearly Angry loading screen.",
        sources: "timesaver (in-game countdown), codcentral"
    }
];

// Build the weapon lookup: weapons[type][gun][mode] = [camos...]
const weapons = Object.fromEntries(
    gunTypes.map(type => [
        type,
        Object.fromEntries(
            (weaponsByType[type] || []).map(gun => [
                gun,
                {
                    track: buildTrack(gun, type),
                    prestige: modeCamos.prestige
                }
            ])
        )
    ])
);

// Expose one clean data object for script.js.
window.MW4_TRACKER_DATA = {
    gunTypes,
    weaponsByType,
    weaponRenames,
    modeOrder,
    modeLabels,
    trackViews,
    weapons,
    masteryGate,
    masteryModes,
    dmzSettings,
    seasonInfo,
    events,
    eventsChecked
};
