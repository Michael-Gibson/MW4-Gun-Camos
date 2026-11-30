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
// the end of their class. JAK 12 and ZLR TALONHAWK (unreleased) are placed last for now.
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
    "JAK 12":               [0, 0, 0, 0, 0, 0, 0, 0],           // unreleased event weapon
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
    "ZLR TALONHAWK":        [0, 0, 0, 0, 0, 0, 0, 0]            // unreleased event weapon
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
//   Sheet only, not cross-checked (verify in game if you can): ODEN,
//   MOJAVE .357, the launchers, FSS CARBON EDGE 1095, and sp2/sp3 of
//   WZ.55 STRIGA, ISO NIGHTSHADE, KRAIT P68, MAR-9 sp3, FINN LMG sp3, .50 GS sp3.
//   JAK 12 and ZLR TALONHAWK: unreleased, so not published yet.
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
    "WZ.55 STRIGA":         [20, 41, 60],
    "X-58 NYX":             [17, 35, 53],
    "CSG-35":               [16, 29, 43],   // Season 1; checked in game
    "ISO NIGHTSHADE":       [22, 44, 64],
    "PPSH-41":              [20, 41, 62],
    "VEL 46":               [20, 40, 60],
    // SHOTGUNS
    "REZI 12":              [22, 42, 60],
    "JAK 12":               [0, 0, 0],      // unreleased event weapon
    "WARLORD":              [21, 41, 60],
    // LMGS
    "FINN LMG":             [18, 39, 60],
    "TYPE 73":              [23, 45, 65],
    "APOC-338":             [14, 35, 55],   // checked in game (the sheet said 15/36/56)
    // MARKSMAN RIFLES
    "MAR-9":                [26, 49, 73],
    "ORIS 8.6":             [26, 48, 69],   // checked in game (the sheet said 27/49/70)
    "MOSIN-NAGANT":         [24, 46, 68],   // checked in game (the sheet said 25 for sp1)
    // SNIPER RIFLES
    "SIGNAL 50":            [28, 52, 74],
    "KG-7 VULCAN":          [22, 47, 75],
    "ASTAROTH .57":         [20, 37, 54],
    // PISTOLS
    "SANG 9MM":             [13, 25, 38],   // official
    "KRAIT P68":            [13, 25, 38],
    ".50 GS":               [18, 34, 50],
    "MOJAVE .357":          [16, 30, 44],
    // LAUNCHERS
    "RPG-8":                [16, 31, 46],
    "PILA":                 [16, 31, 46],
    "JOKR":                 [16, 31, 46],
    "PM-40 ANVIL":          [16, 31, 46],
    // MELEE
    "FSS CARBON EDGE 1095": [16, 31, 46],
    "ZLR TALONHAWK":        [0, 0, 0]       // unreleased event weapon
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
        ["SAMNIM", ch("3 kills without dying 10 times", "5 kills without taking damage 25 times")],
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
    "WARLORD": ["10 player kills while moving", "2 kills within 10 seconds 5 times", "25 player kills while prone"],
    // LMGS
    // FINN LMG Green Tiger: codmunity + bosslobbies say "without reloading"; gamerant says "2 kills within 10 seconds 5 times" (verify)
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
    "FSS CARBON EDGE 1095": ["15 player kills while jumping", "15 player kills using the heavy melee finisher", "2 kills within 5 seconds 15 times against players"]
};
// "DESTROY:..." = a Destroy challenge (shown as "Destroy ..." instead of "Get ...")
const wzText = (t) => (t.startsWith("DESTROY:") ? `Destroy ${t.slice(8)}` : `Get ${t}`);

// ---- WARZONE challenge text for the Completionist camos, per class ----
// Unlock rules are the same as MP/DMZ. Gold is "8 player kills in a single match" for
// every class (launchers too). Divergence has no Warzone challenge (account-wide unlock).
// Sources (27 Nov 2026): codmunity, bosslobbies, gamerant, metaradar (+ timesaver for
// launchers); 3-5 agree on each. Pistol Harmonic Break: 20 on 3 sites, 10 on gamerant (verify).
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

const buildCompletionist = (type) => {
    const label = classLabels[type] || "class";
    const c = classChallenges[type] || {};
    const empty = { mp: "", dmz: "" };
    const goldNeeded = c.goldNeeded || 0;
    const wz = { gold: "8 player kills in a single match", ...(classWarzone[type] || {}) }; // Warzone text (no "Get")
    const withWz = (text, wzText) => ({ ...text, wz: wzText ? `Get ${wzText}` : WZ_NOT_PUBLISHED });
    const divergence = `Earned once for your account after ${harmonicNeededForDivergence} Harmonic Break challenges; it unlocks on every weapon at once`;
    // gate = what the app counts for the live "LOCKED / OPEN" line under each camo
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
            challenge: withWz(c.platinum || empty, wz.platinum),
            unlock: `Opens after ${goldNeeded} Gold camo${goldNeeded === 1 ? "" : "s"} on ${label} weapons`,
            gate: { kind: "classGold", need: goldNeeded, label }
        },
        {
            id: "harmonic", name: "HARMONIC BREAK", tier: "harmonic",
            challenge: withWz(c.harmonic || empty, wz.harmonic),
            unlock: `Opens after ${platinumNeededForHarmonic} Platinum camos on any weapons (account-wide)`,
            gate: { kind: "platinumTotal", need: platinumNeededForHarmonic }
        },
        {
            // Account-wide: ticking it on one weapon ticks it on all (script.js keeps one flag)
            id: "divergence", name: "DIVERGENCE", tier: "divergence",
            challenge: { mp: divergence, dmz: divergence, wz: divergence },
            unlock: "Account-wide: tick it on any weapon and it's done on every weapon",
            account: true,
            gate: { kind: "harmonicTotal", need: harmonicNeededForDivergence }
        }
    ].map(camo => ({ ...camo, modes: ["mp", "dmz", "wz"], section: "COMPLETIONIST" }));
};

const buildTrack = (gun, type) => [
    ...buildMilitary(gun),
    ...buildSpecial(gun),
    ...buildCompletionist(type)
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
//     automatically. The level carries on counting from there (up to 250).
//   - A prestiged gun has passed every Military level, so all Military camos are done.
// `req` is what the WEAPON LEVEL menu checks: stage 1 = Prestige 1, stage 2 = Prestige Master,
// plus an optional Prestige Master level. Positions are the saved keys: don't reorder.
// Scatter: 150 (official blog, codcentral in-game text, 7 guides); codmunity's 160 is wrong.
const modeCamos = {
    prestige: [
        { name: "PYROCLAST", challenge: "Reach Weapon Prestige 1", req: { stage: 1 }, tier: "p1" },
        { name: "PYROCLAST TERMINUS", challenge: "Reach Weapon Prestige 1 Max Level (this moves the gun into Prestige Master)", req: { stage: 2 }, tier: "p2" },
        { name: "PYROCLAST SCATTER", challenge: "Reach Weapon Prestige Master Level 150", req: { stage: 2, level: 150 }, tier: "p3" },
        { name: "PYROCLAST CASCADE", challenge: "Reach Weapon Prestige Master Level 250", req: { stage: 2, level: 250 }, tier: "p4" }
    ]
};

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
        "X01 PRINTER" // recipes only the 3D Printer inside X01 can make (Season 1, Nov 2026)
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
            // Season 1 (X01). 3 sites list a FOB version; dmztracker.com says X01 printer only (verify)
            { name: "Staff Emergency Exfil Keycard", rarity: "epic", note: "Unlock: X01 Orders page 4. Opens the X01 Emergency Egress shafts. (One site says X01 printer only: check in game)" }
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
            { name: "Survivor Box", rarity: "ultra", note: "Recipe found as loot. Drops survival items (e.g. Self-Revive Kit). FOB cost is from one site: check in game" },
            { name: "Utility Box", rarity: "ultra", note: "Recipe looted in Hajin. Drops ammo, equipment and armor plates" }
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
        ]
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
            location: "Roams: reported at B3, B6, B7, C8, F4, F6, G6, G7, H7, I4 and I7. Shows on the Tac Map with a banner when you're close",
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
            location: "In the air over The Grid, NuriGO Mall, DBN HQ and Songdo Wharf (around H6 / I7)",
            findNotes: [
                "A helicopter-sized drone with two MG turrets. Take a SAM site (one missile) or use launchers.",
                "Comes back about 8 minutes after it's destroyed (one site). Its loot can be pinged since 16 Nov."
            ],
            dogTag: null,
            drops: [
                { name: "Prototype RF Module", type: "signature", rarity: "legendary", note: "in one of the \"helicopter piece\" wreck containers (not every wreck)" },
                { name: "Experimental Compounds", type: "possible", rarity: "legendary" }
            ]
        },
        {
            id: "tank", name: "TANK", rank: "commander", group: "hajin-commanders",
            location: "Road loops through NuriGO Mall, The Grid, Songdo Wharf, Heavenly Luck Casino and Imjin Farmland (H7 / D7)",
            findNotes: [
                "The Main NK Battle Tank. Bullets do nothing: 6-9 JOKR hits, or one Impact Warhead.",
                "Loot points at the front, back and top. Some matches have more than one (one site)."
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
                "Threat Briefing (until 2 Dec): he drops Prototype Helmets; 7 extracted = Argonaut Armor."
            ],
            dogTag: null,
            drops: [
                { name: "Deep Vault 301 (keycard)", type: "signature", rarity: "legendary", note: "8 of 8 kills; not used up. Opens Blix's Deep Vault" },
                { name: "Specter Fabric Sample", type: "signature", rarity: "legendary", note: "2 of 8 kills" },
                { name: "Prototype Helmet", type: "signature", note: "during the Threat Briefing only" },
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
            { cash: 50000, items: { "Detonators": 20, "Nylon Cloth": 10, "Power Regulator": 5 }, gives: "More item slots", verify: "Slot count not confirmed" },
            { cash: 100000, items: { "Binding Catalyst": 20, "Stock Rod": 20, "Alloyed Plating": 10 }, gives: "+18 item slots" },
            { cash: 0, items: { "Gold Skull": 5, "Alloyed Plating": 30, "Turned Components": 30, "Experimental Compounds": 10 }, gives: "+18 item slots", verify: "No cash per one site; others don't list cash" }
        ],
        "Stash Weapon Upgrade": [
            { cash: 50000, items: { "Reactive Metals": 20, "Stock Rod": 10, "Comms Module": 5 }, gives: "+6 weapon slots" },
            { cash: 100000, items: { "Structural Alloy": 20, "High-Tenacity Fibers": 20, "Turned Components": 10 }, gives: "+6 weapon slots" },
            { cash: 0, items: { "Gold Bar": 5, "Stabilized Reagents": 30, "Volatile Explosives": 30, "Nano-Structured Alloy": 10 }, gives: "+6 weapon slots", verify: "No cash per one site; others don't list cash" }
        ],
        "MIA Recovery Discount": [
            { cash: 0, items: { "Regional Combat Notes": 5, "Control Unit": 10, "Rigid Synthetics": 10 }, gives: "Rescues 5% cheaper" },
            { cash: 0, items: { "Nuclear Program Files": 5, "Degraded Execution Footage": 5, "Binding Catalyst": 10, "Nitro Compounds": 10 }, gives: "Rescues 5% cheaper", verify: "No cash per one site; others don't list cash" },
            // Tier III: no cash confirmed in game (27 Nov 2026)
            { cash: 0, items: { "W.M.D. Manifest": 5, "Foreign Intelligence Targets": 5, "Power Regulator": 10, "Comms Module": 10 }, gives: "Rescues 5% cheaper" },
            { cash: null, items: { "Sanctioned Assassination List": 5, "Ballistic Fabric": 30, "Nylon Laminate": 30, "Prototype RF Module": 10 }, gives: "Rescues 5% cheaper" }
        ],
        "Gunsmith Upgrade": [
            { cash: 50000, items: { "Reactive Metals": 20, "CPU": 10, "Power Regulator": 5 }, gives: "Gunsmith 5% cheaper" },
            { cash: 100000, items: { "Nitro Compounds": 20, "Comms Module": 10, "Military Composites": 10 }, gives: "Gunsmith 5% cheaper" }
        ],
        "Vendor Item Upgrade": [
            { cash: 0, items: { "Electronic Sensors": 20, "CPU": 10, "Printed Circuit Board": 10, "Prototype RF Module": 2 }, gives: "More items for sale", verify: "No cash per one site; others don't list cash" },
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
            { cash: 500000, items: { "Foreign Intelligence Targets": 10, "Cipher Code Ledger": 10 }, gives: "Bank holds $50,000,000", verify: "Community-reported (3 sites)" },
            { cash: 500000, items: { "Sanctioned Assassination List": 10 }, gives: "Bank holds $100,000,000", verify: "Community-reported (3 sites)" },
            { cash: 500000, items: { "Gold Bar": 10 }, gives: "Bank holds $250,000,000", verify: "Community-reported (2 sites)" },
            { cash: 500000, items: { "Gold Skull": 10 }, gives: "Bank holds $500,000,000", verify: "Community-reported (2 sites)" },
            { cash: null, items: { "Gold Bar": 20, "Gold Skull": 20, "Irradiated Container": 3, "Fulton Drop Marker": 3 }, gives: "Bank holds $1,000,000,000", verify: "Only one site lists this tier" },
            { cash: null, items: { "Reactor DRC Locker": 1, "Shopping DRC Locker": 1, "Air Base DRC Weapons Locker": 1, "Door Breacher Charge": 5 }, gives: "Bank holds $2,000,000,000", verify: "Only one site lists this tier" }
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
        "Survivor Box":                        { "SR-16 Bio Agent Sample": 1, "Stabilized Reagents": 3, "Nitro Compounds": 6 }, // codcentral only (verify)
        "Utility Box":                         { "Nano-Structured Alloy": 1, "Comms Module": 2, "Printed Circuit Board": 6 },
        "Staff Emergency Exfil Keycard":       { "Electronics": 80, "Printed Circuit Board": 6, "Control Unit": 10 }, // 3 sites (verify FOB version exists)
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

        // ---- gamingpromax.com only (replaced codmunity's incomplete versions): check in game ----
        "Door Breacher Charge": { "Experimental Compounds": 1, "Stock Rod": 5, "Volatile Explosives": 3 },
        "Armor Box":            { "Metals": 30, "Reactive Metals": 3 },
        "Disposable Parachute": { "Chemicals": 30, "Rigid Synthetics": 3 },

        // ---- From codmunity.gg (not checked in game yet) ----
        // Consumables
        "Energy Drink":         { "Chemicals": 10, "Metals": 10 },
        "Bandage":              { "Synthetics": 15, "Chemicals": 15 },
        "Pain Killers":         { "Electronics": 15, "Chemicals": 15 },
        "Sedative Inhaler":     { "Synthetics": 15, "Chemicals": 15 },
        "Radiation Blockers":   { "Chemicals": 30, "Biomaterials": 3 }, // was Electronics 15 + Chemicals 15 (codmunity); 2 newer sites agree
        "Medkit":               { "Chemicals": 30, "Binding Catalyst": 1, "Biomaterials": 5 },
        "Self-Revive Kit":      { "Biomaterials": 5, "Binding Catalyst": 3, "Stabilized Reagents": 1 }, // Stabilized Reagents added: 2 newer sites (verify)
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
        "Revive Pistol":        { "Power Regulator": 2, "Binding Catalyst": 3, "Detonators": 5 }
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
    dmzSettings
};
