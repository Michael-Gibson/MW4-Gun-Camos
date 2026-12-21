document.addEventListener('DOMContentLoaded', () => {
    // =========================
    // APP CONFIG
    // =========================
    // All weapons, camos, and challenge text live in mw4-data.js.
    const appData = window.MW4_TRACKER_DATA || {};

    // LIVE EVENTS (live-events/events.js, format in live-events/README.md): events the live event
    // data agent keeps up to date. Each one replaces the built-in event with the same id (so saved
    // ticks carry over) or is added. An entry that doesn't look right is skipped, so a bad update
    // can't break the app. Sources come as a list; "unconfirmed" facts, or an event with only one
    // source, become the card's ⚠ line.
    const mergeLiveEvents = (live) => {
        if (!live || typeof live !== 'object' || !Array.isArray(live.events)) return;
        const list = Array.isArray(appData.events) ? appData.events : (appData.events = []);
        const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
        const strings = (v) => (Array.isArray(v) ? v.filter(t => typeof t === 'string' && t.trim()) : []);
        live.events.forEach((raw) => {
            const ok = isObj(raw) && typeof raw.id === 'string' && raw.id && typeof raw.name === 'string' && raw.name
                && Array.isArray(raw.modes) && raw.modes.length
                && (isObj(raw.weekly) ? !isNaN(Date.parse(raw.weekly.first)) : !isNaN(Date.parse(raw.start)))
                && (raw.end == null || !isNaN(Date.parse(raw.end)));
            if (!ok) { console.warn('Live event skipped (not in the expected format):', raw && raw.id); return; }
            const ev = { ...raw, live: true };
            ['rewards', 'camos', 'tasks'].forEach((k) => {
                if (k in ev) ev[k] = Array.isArray(ev[k]) ? ev[k].filter(isObj) : [];
                if (k !== 'rewards' && ev[k]) ev[k] = ev[k].filter(item => typeof item.id === 'string' && item.id);
            });
            if (ev.tasks) ev.tasks.forEach(t => { if ('cost' in t && !Array.isArray(t.cost)) delete t.cost; if (t.cost) t.cost = t.cost.filter(c => Array.isArray(c) && typeof c[0] === 'string'); });
            if ('notes' in ev) ev.notes = strings(ev.notes);
            const sources = strings(raw.sources), unconfirmed = strings(raw.unconfirmed);
            ev.sources = Array.isArray(raw.sources) ? sources.join(', ') : (typeof raw.sources === 'string' ? raw.sources : '');
            if (unconfirmed.length) ev.verify = `Unconfirmed: ${unconfirmed.join('; ')}. Check in game.`;
            else if (Array.isArray(raw.sources) && sources.length < 2) ev.verify = 'Unconfirmed: from one source only. Check in game.';
            const i = list.findIndex(e => e.id === ev.id);
            if (i >= 0) list[i] = ev; else list.push(ev);
        });
        if (typeof live.updated === 'string' && !isNaN(Date.parse(live.updated))) appData.liveEventsUpdated = live.updated;
    };
    mergeLiveEvents(window.MW4_LIVE_EVENTS);

    const gunTypeArray = appData.gunTypes || [];
    const weapons = appData.weapons || {};
    const weaponsByType = appData.weaponsByType || {};
    const gunsArray = gunTypeArray.map(type => weaponsByType[type] || []);
    const allGuns = gunsArray.flat();
    const modeOrder = appData.modeOrder || ['track'];
    const modeLabels = appData.modeLabels || {};
    const trackViews = appData.trackViews || { mp: 'MULTIPLAYER', dmz: 'DMZ' };
    const trackViewKeys = Object.keys(trackViews);
    // 'all' = the ALL view on the Camo Track: every camo once, with each mode's challenge side by side
    const TRACK_ALL = 'all';
    const trackModeShort = { mp: 'MP', dmz: 'DMZ', wz: 'WZ' };
    const trackViewLabel = (v) => (v === TRACK_ALL ? 'ALL MODES' : trackViews[v]);
    const dmzSettings = {
        manualsForCamo: 3,
        lootCamoName: 'LOOT CAMO',
        recipeCategories: [],
        recipeCatalog: {},
        rarities: [],
        ...(appData.dmzSettings || {})
    };
    const recipeCategories = dmzSettings.recipeCategories.length
        ? dmzSettings.recipeCategories
        : (dmzSettings.gearCategories || []);
    const rarityLabel = Object.fromEntries(dmzSettings.rarities.map(r => [r.id, r.label]));

    // Mastery camos are account-wide (one MASTERY tab), not per weapon
    const masteryModes = appData.masteryModes || [];
    const masteryGate = { name: 'DIVERGENCE', harmonicNeeded: 33, text: '', ...(appData.masteryGate || {}) };
    const masteryCamosAll = masteryModes.flatMap(m => m.camos);

    // Extra tabs that are not camo modes
    const LOADOUT_MODE = 'loadout';
    const LOADOUT_LABEL = 'DMZ';
    const CHALLENGE_MODE = 'challenges';
    const CHALLENGE_LABEL = 'CHALLENGES';
    const MASTERY_MODE = 'mastery';
    const MASTERY_LABEL = 'MASTERY';
    const EVENTS_MODE = 'events';
    const EVENTS_LABEL = 'EVENTS';
    const NEXT_MODE = 'next'; // WHAT'S NEXT: the closest unlocks across every gun
    const NEXT_LABEL = 'NEXT';
    const OLD_MASTERY_MODES = ['mp', 'dmz', 'wz']; // the old per-weapon MP / DMZ / Warzone Mastery tabs
    const UPGRADE_TYPE = '__upgrade__'; // "type" value for 3D Printer upgrades in the add form

    // Roman numerals for upgrade tiers (I, II, III, IV, V...)
    const ROMAN = [['M', 1000], ['CM', 900], ['D', 500], ['CD', 400], ['C', 100], ['XC', 90], ['L', 50], ['XL', 40], ['X', 10], ['IX', 9], ['V', 5], ['IV', 4], ['I', 1]];
    const toRoman = (n) => {
        let out = '';
        let left = n;
        ROMAN.forEach(([r, v]) => { while (left >= v) { out += r; left -= v; } });
        return out;
    };
    const fromRoman = (str) => {
        let total = 0;
        let i = 0;
        ROMAN.forEach(([r, v]) => { while (str.startsWith(r, i)) { total += v; i += r.length; } });
        return i === str.length ? total : 0;
    };
    // "Stash Item Upgrade III" -> { base: "STASH ITEM UPGRADE", tier: 3 }
    const splitTier = (name) => {
        const m = name.trim().match(/^(.*?)\s+([IVXLC]+)$/i);
        const tier = m ? fromRoman(m[2].toUpperCase()) : 0;
        if (m && tier) return { base: m[1].trim().toUpperCase(), tier };
        return { base: name.trim().toUpperCase(), tier: 0 };
    };

    // Fast lookup so the UI can find a gun without caring which category it is in.
    const weaponLookup = Object.values(weapons).reduce((lookup, gunsInType) => {
        Object.entries(gunsInType).forEach(([gunName, gunData]) => {
            lookup[gunName] = gunData;
        });
        return lookup;
    }, {});

    const getGunCamos = (mode, gunName) => weaponLookup?.[gunName]?.[mode] || [];

    // Every camo gets a storage key: its id if it has one, otherwise its position.
    // getEntries(mode, gun, view) -> [{ camo, key }]. For the camo track, pass a view
    // ('mp', 'dmz' or 'wz') to get only the camos shown in that view.
    const getEntries = (mode, gunName, view) => {
        const entries = getGunCamos(mode, gunName).map((camo, i) => ({ camo, key: camo.id || String(i) }));
        if (mode === 'track' && view && view !== TRACK_ALL) return entries.filter(e => (e.camo.modes || trackViewKeys).includes(view));
        return entries;
    };

    const getChallenge = (camo, view) => {
        if (!camo.challenge) return '';
        if (typeof camo.challenge === 'string') return camo.challenge;
        return camo.challenge[view] || '';
    };

    // =========================
    // SAVED STATE (one localStorage key, separate from the BO7 app)
    // =========================
    const STORAGE_KEY = 'mw4-tracker-v1';
    const CAMO_ORDER = 2; // 2 = Type 73 Specials in in-game order (Ash Pine, Outcrop, Foxtrail)

    // Materials tracker: { craftFor, custom: [{ name, rarity }] added in the app, tracked: [{ name, have, need }],
    // crafting: [{ name, qty }], trades: ["event-id/trade-id"] put on the list from the EVENTS page }
    const toCount = (v) => Math.max(0, Math.floor(Number(v) || 0));
    const normMaterials = (m) => {
        const src = m && typeof m === 'object' ? m : {};
        return {
            craftFor: typeof src.craftFor === 'string' ? src.craftFor : '',
            custom: Array.isArray(src.custom)
                ? src.custom.map(c => (typeof c === 'string' ? { name: c, rarity: '' } : c))
                    .filter(c => c && typeof c.name === 'string')
                    .map(c => ({ name: c.name, rarity: typeof c.rarity === 'string' ? c.rarity : '' }))
                : [],
            // auto: added because a picked craft item needs it (dropped again when no longer needed)
            tracked: Array.isArray(src.tracked)
                ? src.tracked.filter(t => t && typeof t.name === 'string')
                    .map(t => ({ name: t.name, have: toCount(t.have), need: toCount(t.need), ...(t.auto ? { auto: true } : {}) }))
                : [],
            // Items picked under "Crafting for": [{ name, qty }]
            crafting: Array.isArray(src.crafting)
                ? src.crafting.filter(c => c && typeof c.name === 'string')
                    .map(c => ({ name: c.name, qty: Math.max(1, toCount(c.qty)) }))
                : [],
            trades: Array.isArray(src.trades) ? [...new Set(src.trades.filter(k => typeof k === 'string'))] : []
        };
    };

    // Challenges: [{ id, title, type: 'money'|'count'|'list', target, current, unit,
    //               items: [{ name, done }], note, createdAt, completedAt }]
    const CHALLENGE_TYPES = ['money', 'count', 'list'];
    const newId = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const normChallenges = (arr) => (Array.isArray(arr) ? arr : [])
        .filter(c => c && typeof c.title === 'string' && CHALLENGE_TYPES.includes(c.type))
        .map(c => ({
            id: typeof c.id === 'string' ? c.id : newId(),
            title: c.title,
            type: c.type,
            target: toCount(c.target),
            current: toCount(c.current),
            unit: typeof c.unit === 'string' ? c.unit : '',
            items: Array.isArray(c.items)
                ? c.items.filter(i => i && typeof i.name === 'string').map(i => ({ name: i.name, done: Boolean(i.done) }))
                : [],
            note: typeof c.note === 'string' ? c.note : '',
            createdAt: Number(c.createdAt) || Date.now(),
            completedAt: Number(c.completedAt) || 0
        }));

    // Mastery progress: mastery[camoId] = { done, progress } (account-wide)
    const normMastery = (m) => Object.fromEntries(Object.entries(m && typeof m === 'object' ? m : {})
        .filter(([, v]) => v && typeof v === 'object')
        .map(([id, v]) => [id, { done: Boolean(v.done), progress: toCount(v.progress) }]));

    // Weapon level + prestige per gun (the SET LEVEL menu): levels[gun] = { stage, level }
    //   stage 0 = not prestiged (level 1-150), 1 = Prestige 1 (level restarted, 1-150),
    //   2 = Prestige Master (level keeps counting past the last camo at 250: the owner's knife is at 262).
    //       1000 is room to spare, not a known cap.
    const PRESTIGE_STAGES = [
        { label: 'NO', name: 'Not prestiged', levelLabel: 'Weapon level', max: 150,
            help: 'Your current weapon level.' },
        { label: 'PRESTIGE 1', name: 'Prestige 1', levelLabel: 'Level in Prestige 1', max: 150,
            help: 'Prestiging restarts the weapon at level 1. Type the level it\'s on now.' },
        { label: 'PRESTIGE MASTER', name: 'Prestige Master', levelLabel: 'Prestige Master level', max: 1000,
            help: 'Reaching max level again in Prestige 1 starts Prestige Master. Type the level shown (up to 1000).' }
    ];
    const normLevelEntry = (v) => {
        // A plain number is a level typed in before prestige was asked (not prestiged)
        const raw = typeof v === 'number' || typeof v === 'string' ? { stage: 0, level: v } : v;
        if (!raw || typeof raw !== 'object') return null;
        const stage = [0, 1, 2].includes(Number(raw.stage)) ? Number(raw.stage) : 0;
        const level = Math.floor(Number(raw.level));
        if (!(level >= 1 && level <= PRESTIGE_STAGES[stage].max)) return null;
        return { stage, level };
    };
    const normLevels = (m) => Object.fromEntries(Object.entries(m && typeof m === 'object' ? m : {})
        .map(([gun, v]) => [gun, normLevelEntry(v)])
        .filter(([, v]) => v));

    // Boss Board counters: bosses[id] = { tags: dog tags exfiled, kills: times killed }
    const normBosses = (m) => Object.fromEntries(Object.entries(m && typeof m === 'object' ? m : {})
        .filter(([, v]) => v && typeof v === 'object')
        .map(([id, v]) => [id, { tags: toCount(v.tags), kills: toCount(v.kills) }]));

    // MAP: pins you moved, keyPins[keyId] = { [grid square]: [x, y] } in map pixels
    const normKeyPins = (m) => Object.fromEntries(Object.entries(m && typeof m === 'object' ? m : {})
        .map(([id, v]) => [id, Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {})
            .filter(([, p]) => Array.isArray(p) && p.length === 2 && p.every(n => typeof n === 'number' && Number.isFinite(n)))
            .map(([g, p]) => [g, [Math.round(p[0]), Math.round(p[1])]]))])
        .filter(([, v]) => Object.keys(v).length));

    // MAP: your own pins, myPins = [{ id, map, x, y, type, note }] (x, y in map pixels)
    const MY_PIN_TYPES = {
        loot: { label: 'LOOT', icon: '◆' },
        stash: { label: 'STASH', icon: '▣' },
        danger: { label: 'DANGER', icon: '!' },
        note: { label: 'NOTE', icon: '✎' }
    };
    const MY_PIN_MAX = 500;
    const normMyPins = (a) => {
        const seen = new Set();
        return (Array.isArray(a) ? a : [])
            .filter(p => p && typeof p === 'object' && typeof p.id === 'string' && p.id && !seen.has(p.id)
                && [p.x, p.y].every(n => typeof n === 'number' && Number.isFinite(n)) && seen.add(p.id))
            .slice(0, MY_PIN_MAX)
            .map(p => ({
                id: p.id.slice(0, 40),
                map: typeof p.map === 'string' ? p.map : 'hajin',
                x: Math.round(p.x),
                y: Math.round(p.y),
                type: MY_PIN_TYPES[p.type] ? p.type : 'note',
                note: typeof p.note === 'string' ? p.note.slice(0, 300) : ''
            }));
    };

    // REFERENCE: refNotes[referenceId] = your own notes on that page (text)
    const normRefNotes = (m) => Object.fromEntries(Object.entries(m && typeof m === 'object' ? m : {})
        .filter(([, v]) => typeof v === 'string' && v.trim())
        .map(([id, v]) => [id, v.slice(0, 5000)]));

    // TRAIT PLANNER: traitBuilds = [{ id, name, picks: { [tree]: { [row]: trait id } }, prestige: [trait id], notes }]
    // Only picks that fit: a Major in its own tree and row, any Minor in a Minor row, each Minor once
    const traitData = dmzSettings.traits;
    const normTraitBuilds = (a) => {
        const seen = new Set();
        return (Array.isArray(a) ? a : [])
            .filter(b => b && typeof b === 'object' && typeof b.id === 'string' && b.id && !seen.has(b.id) && seen.add(b.id))
            .map(b => {
                const picks = {}, used = new Set();
                traitData.trees.forEach(({ id: tree }) => {
                    const rows = b.picks && typeof b.picks === 'object' && b.picks[tree];
                    if (!rows || typeof rows !== 'object') return;
                    for (let row = 1; row <= 9; row++) {
                        const id = rows[row];
                        const ok = traitData.majors.some(t => t.row === row) ? traitData.majors.some(t => t.id === id && t.tree === tree && t.row === row)
                            : traitData.minors.some(t => t.id === id) && !used.has(id);
                        if (!ok) continue;
                        used.add(id);
                        (picks[tree] = picks[tree] || {})[row] = id;
                    }
                });
                return {
                    id: b.id.slice(0, 40),
                    name: typeof b.name === 'string' ? b.name.slice(0, 40) : '',
                    picks,
                    prestige: traitData.prestige.map(t => t.id).filter(id => Array.isArray(b.prestige) && b.prestige.includes(id)).slice(0, traitData.prestigeMax),
                    notes: typeof b.notes === 'string' ? b.notes.slice(0, 1000) : ''
                };
            });
    };

    // EVENTS: events[eventId] = { count: reward counter, camos: { [camoId]: true } }
    const normEvents = (m) => Object.fromEntries(Object.entries(m && typeof m === 'object' ? m : {})
        .filter(([, v]) => v && typeof v === 'object')
        .map(([id, v]) => [id, {
            count: toCount(v.count),
            camos: Object.fromEntries(Object.entries(v.camos && typeof v.camos === 'object' ? v.camos : {}).filter(([, t]) => t === true)),
            tasks: Object.fromEntries(Object.entries(v.tasks && typeof v.tasks === 'object' ? v.tasks : {}).filter(([, t]) => t === true))
        }]));

    // 3D PRINTER: prints[ITEM] = how many you've printed (the PRINTED button; ITEM = upper-case recipe name)
    const normPrints = (m) => Object.fromEntries(Object.entries(isObject(m) ? m : {})
        .map(([k, v]) => [k.trim().toUpperCase(), toCount(v)]).filter(([k, v]) => k && v > 0));

    const defaultState = () => ({
        camos: {},   // camos[mode][gun] = { [camoKey]: true }
        mastery: {}, // mastery[camoId] = { done, progress }
        camoOrder: CAMO_ORDER, // camo order the save uses (see the Type 73 migration below)
        levels: {},  // levels[gun] = current weapon level (ticks Military camos up to it)
        bosses: {},  // bosses[bossId] = { tags, kills }: Boss Board counters you update yourself
        keyPins: {}, // keyPins[keyId] = { F4: [x, y] }: MAP pins you moved onto the door
        myPins: [],  // MAP: your own pins [{ id, map, x, y, type, note }]
        traitBuilds: [], // TRAIT PLANNER: [{ id, name, picks, prestige, notes }]
        refNotes: {}, // refNotes[referenceId] = your own notes on a REFERENCE page
        events: {},  // events[eventId] = { count, camos, tasks }: EVENTS reward counters, event camo ticks, task ticks (e.g. trades)
        dmz: {},   // dmz[gun] = { manuals: 0-3, blueprints: [{ name, claimed, rarity }] }
        gear: [],    // 3D Printer recipes: [{ category, name, rarity, obtained }]
        prints: {},  // prints[ITEM] = how many you've printed (PRINTED button)
        seededRecipes: [], // starter recipes already added once (so deleted ones stay deleted)
        upgrades: [],      // 3D Printer upgrades: [{ name, built, maxed, maxTier? }]
        seededUpgrades: [],
        notes: '',         // DMZ notepad text
        materials: normMaterials(),
        challenges: [],
        ui: {
            challengeType: 'money',     // last type picked in the add-challenge form
            challengeFilter: 'all',     // 'all' | 'active' | 'done'
            eventFilter: 'all',         // EVENTS: 'all' | 'live' | 'upcoming' | 'ended'
            eventMode: 'all',           // EVENTS: 'all' | 'mp' | 'dmz' | 'wz'
            mode: 'track',
            view: 'detail',
            gun: null,
            dmzGun: null,
            bossId: null,           // Boss Board: the boss page that's open (null = the board)
            keyId: null,            // KEYS: the key page that's open (null = the list)
            keySearch: '',          // KEYS: what's typed in the search bar
            keyMap: 'all',          // KEYS: 'all' | 'hajin' | 'x01'
            traitBuild: null,       // TRAIT PLANNER: the build that's open (null = the first)
            refId: null,            // REFERENCE: the page that's open (null = the list)
            refSearch: '',          // REFERENCE: what's typed in the search bar
            refMap: 'all',          // REFERENCE: 'all' | 'hajin' | 'x01'
            mapKey: null,           // MAP: the key pinned on the map (null = none)
            mapKeys: [],            // MAP: the keys you picked to see together (key ids, in the order picked)
            mapAllKeys: false,      // MAP: show a dot for every key
            mapView: null,          // MAP: where you were, { cx, cy, s } (centre in map px, zoom)
            mapExpanded: false,     // MAP: EXPAND hides the header and DMZ sections so the map fills the window
            mapLayers: [],          // MAP: the LAYERS that are on (layer ids from maps.hajin.layers)
            mapLt: 'all',           // MAP: the LIEUTENANTS layer shows 'all' or one boss id
            mapLayersOpen: false,   // MAP: the LAYERS panel is open
            mapFindOpen: false,     // MAP: the FIND KEY panel is open
            mapKeyArea: 'all',      // MAP: FIND KEY / ALL KEYS area filter ('all' or a key area)
            mapKeyRarity: 'all',    // MAP: FIND KEY / ALL KEYS rarity filter ('all', a rarity, or 'none')
            mapMyPins: true,        // MAP: show your own pins (the MY PINS row in LAYERS)
            qtMilitaryInOrder: true, // QUICK TICK: picking M5 also picks M1-M4 (Military unlocks in order)
            dmzNavCollapsed: false, // DMZ: the sections sidebar is folded down to its icons
            eventsNavCollapsed: false, // EVENTS: the same for its filters sidebar
            nextFilter: 'all',          // NEXT: 'all' | 'ready' | 'level' | 'gates' | 'prestige'
            nextClass: 'all',           // NEXT: 'all' or a weapon class
            nextNavCollapsed: false,    // NEXT: the same for its lists sidebar
            dmzView: 'weapons',     // 'weapons' | 'blueprints' | 'notes' | 'bosses' | 'keys' | 'map' | 'traits' | 'reference'
            trackMode: null,        // 'mp' | 'dmz' | 'wz' | 'all': camo track view, shared by every gun
            bpType: UPGRADE_TYPE,   // last type picked in the blueprint form
            bpFilter: 'all',        // 'all' | 'need' | 'obtained' | 'ready'
            openTypes: [0]
        }
    });

    // ----- Copies of your progress, so it can't get lost -----
    // Each copy is its own localStorage entry, "mw4-tracker-copy-<time>-<why>", holding the save exactly as
    // it was. why: 'auto' (while you play, at most one an hour), 'import' / 'reset' / 'restore' (just before
    // those), 'damaged' (a save that couldn't be read).
    const COPY_PREFIX = 'mw4-tracker-copy-';
    const COPY_EVERY = 60 * 60 * 1000;
    const COPY_KEEP = { import: 5, reset: 5, restore: 5, damaged: 2 };
    const COPY_NEWEST = 3, COPY_DAYS = 7; // 'auto': the newest 3, and the last one of each of the last 7 days
    const REPLACED_KEY = 'mw4-tracker-replaced'; // set when a whole save is swapped: other tabs reload
    const EXPORTED_KEY = 'mw4-tracker-exported'; // when you last pressed Export
    const dayOf = (time) => new Date(time).toDateString();
    const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

    // Newest first: { key, time, why }
    const listCopies = () => {
        try {
            return Object.keys(localStorage).map(key => {
                const m = key.startsWith(COPY_PREFIX) && key.slice(COPY_PREFIX.length).match(/^(\d+)-([a-z]+)$/);
                return m ? { key, time: Number(m[1]), why: m[2] } : null;
            }).filter(Boolean).sort((a, b) => b.time - a.time);
        } catch (err) {
            return [];
        }
    };
    const dropOldCopies = () => {
        const seen = {}, days = new Set();
        listCopies().forEach(({ key, time, why }) => {
            seen[why] = (seen[why] || 0) + 1;
            let keep = seen[why] <= (COPY_KEEP[why] || 0);
            if (why === 'auto') {
                keep = seen.auto <= COPY_NEWEST || (!days.has(dayOf(time)) && days.size < COPY_DAYS);
                days.add(dayOf(time));
            }
            if (!keep) localStorage.removeItem(key);
        });
    };
    // Saves a value. When the browser's storage is full, the oldest automatic copies make room.
    const storeSafely = (key, value) => {
        for (;;) {
            try {
                localStorage.setItem(key, value);
                return true;
            } catch (err) {
                const oldest = listCopies().filter(c => c.why === 'auto' && c.key !== key).pop();
                if (!oldest) return false;
                localStorage.removeItem(oldest.key);
            }
        }
    };
    const keepCopy = (why, raw) => {
        if (!raw) return true;
        let time = Date.now();
        while (listCopies().some(c => c.time === time)) time++;
        const ok = storeSafely(`${COPY_PREFIX}${time}-${why}`, raw);
        if (ok) dropOldCopies();
        return ok;
    };
    let lastAutoCopy = (listCopies().find(c => c.why === 'auto') || { time: 0 }).time;
    // Called with the save that's about to be replaced
    const copyNowAndThen = (raw) => {
        const now = Date.now();
        if (now - lastAutoCopy < COPY_EVERY && now >= lastAutoCopy) return;
        const newest = listCopies().find(c => c.why === 'auto');
        const recent = newest && now - newest.time < COPY_EVERY && now >= newest.time; // another tab's
        lastAutoCopy = recent ? newest.time : now;
        if (recent || (newest && localStorage.getItem(newest.key) === raw)) return;
        try { readSave(raw); } catch (err) { return; } // damaged
        keepCopy('auto', raw);
    };

    // Is this a save (or a backup file) of this tracker? Throws when it can't be read.
    const readSave = (raw) => {
        const parsed = JSON.parse(raw);
        if (!isObject(parsed) || ['camos', 'dmz', 'mastery', 'ui'].some(k => parsed[k] && !isObject(parsed[k]))) throw new Error('Not an MW4 tracker save');
        return parsed;
    };

    // A save -> the state the app works with. Throws when it can't be read.
    const parseSave = (raw) => {
            const parsed = readSave(raw);
            const base = defaultState();
            return {
                camos: parsed.camos || {},
                // null = a save from before the MASTERY tab: converted from per-weapon checks below
                mastery: parsed.mastery && typeof parsed.mastery === 'object' ? normMastery(parsed.mastery) : null,
                // set when the save still has the old hand-ticked Divergence flag (dropped below)
                oldDivergence: parsed.divergence !== undefined,
                camoOrder: Number(parsed.camoOrder) || 1, // saves from before 27 Nov 2026 have none
                levels: normLevels(parsed.levels),
                bosses: normBosses(parsed.bosses),
                keyPins: normKeyPins(parsed.keyPins),
                myPins: normMyPins(parsed.myPins),
                traitBuilds: normTraitBuilds(parsed.traitBuilds),
                refNotes: normRefNotes(parsed.refNotes),
                events: normEvents(parsed.events),
                dmz:parsed.dmz || {},
                gear: Array.isArray(parsed.gear) ? parsed.gear : [],
                prints: normPrints(parsed.prints),
                seededRecipes: Array.isArray(parsed.seededRecipes) ? parsed.seededRecipes : [],
                catalogVersion: parsed.catalogVersion || 1,
                upgrades: Array.isArray(parsed.upgrades) ? parsed.upgrades : [],
                seededUpgrades: Array.isArray(parsed.seededUpgrades) ? parsed.seededUpgrades : [],
                notes: typeof parsed.notes === 'string' ? parsed.notes : '',
                materials: normMaterials(parsed.materials),
                challenges: normChallenges(parsed.challenges),
                ui: { ...base.ui, ...(parsed.ui || {}) }
            };
    };

    let seenSave = null;    // the save as this tab last read or wrote it
    let damagedSave = null; // the save couldn't be read: { copy } = the copy that was loaded instead, or null
    const loadState = () => {
        try {
            seenSave = localStorage.getItem(STORAGE_KEY);
        } catch (err) {
            console.warn('This browser doesn\'t let the tracker save.', err);
        }
        if (!seenSave) return defaultState();
        try {
            return parseSave(seenSave);
        } catch (err) {
            console.warn('The saved MW4 progress is damaged: kept as a copy, loading the newest good copy.', err);
        }
        keepCopy('damaged', seenSave);
        damagedSave = { copy: null };
        for (const copy of listCopies().filter(c => c.why !== 'damaged')) {
            try {
                const good = parseSave(localStorage.getItem(copy.key));
                damagedSave.copy = copy;
                return good;
            } catch (err) { /* try the one before it */ }
        }
        return defaultState();
    };

    let state = loadState();

    // ----- The tracker open in two tabs or windows -----
    // Each one takes over what the other saves. Changes both made since they last matched are put
    // together; where both changed the same thing, this tab's wins. Each keeps its own page (ui).
    let sharedSave = JSON.stringify(state); // what this tab and the save last had in common
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    // A list of things with a name or id (recipes, challenges, pins...) as { key: item }, so two tabs can
    // change different ones. Null for other lists (e.g. a pin's [x, y]), which stay whole.
    const itemKey = (item) => typeof item === 'string' ? item : isObject(item) && (item.id || item.name) ? [item.id, item.category, item.name].join('|') : null;
    const asMap = (list) => {
        if (!Array.isArray(list)) return null;
        const map = new Map(list.map(item => [itemKey(item), item]));
        return map.size === list.length && !map.has(null) ? Object.fromEntries([...map].map(([k, v]) => ['#' + k, v])) : null;
    };
    const mergeChanges = (base, mine, theirs) => {
        if (same(mine, base)) return theirs;
        const lists = [mine, theirs].map(asMap);
        if (lists.every(Boolean)) return Object.values(mergeChanges(asMap(base) || {}, ...lists));
        if (same(theirs, base) || !isObject(mine) || !isObject(theirs)) return mine;
        const out = {};
        new Set([...Object.keys(theirs), ...Object.keys(mine)]).forEach(k => {
            const v = mergeChanges(isObject(base) ? base[k] : undefined, mine[k], theirs[k]);
            if (v !== undefined) out[k] = v;
        });
        return out;
    };
    // Puts a merged save into the objects the page already uses, so what's on screen keeps working on them
    const putInto = (target, source) => {
        if (Array.isArray(target) && Array.isArray(source)) {
            const mine = new Map(target.filter(isObject).map(item => [itemKey(item), item]));
            target.splice(0, target.length, ...source.map(item => isObject(item) && mine.has(itemKey(item)) ? putInto(mine.get(itemKey(item)), item) : item));
            return target;
        }
        if (!isObject(target) || !isObject(source)) return source;
        Object.keys(target).forEach(k => { if (!(k in source)) delete target[k]; });
        Object.keys(source).forEach(k => { target[k] = putInto(target[k], source[k]); });
        return target;
    };
    const progressOf = (s) => JSON.stringify({ ...s, ui: null });
    // Another tab saved: bring its changes in. Returns whether anything you can see changed.
    const takeOtherSave = (raw) => {
        let theirs;
        try {
            theirs = parseSave(raw);
        } catch (err) {
            return false; // damaged: this tab's progress is the good one
        }
        delete theirs.oldDivergence;
        if (!theirs.mastery) theirs.mastery = {};
        const before = progressOf(state);
        theirs.ui = state.ui;
        const base = { ...JSON.parse(sharedSave), ui: null };
        const merged = mergeChanges(base, JSON.parse(before), JSON.parse(progressOf(theirs)));
        merged.ui = state.ui;
        putInto(state, merged);
        seenSave = raw;
        sharedSave = JSON.stringify(theirs);
        return progressOf(state) !== before;
    };

    let savingOff = false;    // the whole save is being swapped (Import, Reset, RESTORE): nothing may save over it
    let saveFailed = false;
    let onOtherTab = () => {}; // redraws the page (set further down)
    let onSaveFailed = () => {};
    const readKey = (key) => {
        try { return localStorage.getItem(key); } catch (err) { return null; }
    };
    const replacedAtStart = readKey(REPLACED_KEY);
    const saveState = () => {
        if (savingOff) return;
        if (readKey(REPLACED_KEY) !== replacedAtStart) { // swapped in another tab while this one slept
            savingOff = true;
            window.location.reload();
            return;
        }
        let stored = null;
        try { stored = localStorage.getItem(STORAGE_KEY); } catch (err) { /* setItem fails too, below */ }
        if (stored && stored !== seenSave && takeOtherSave(stored)) onOtherTab();
        if (stored) copyNowAndThen(stored);
        const json = JSON.stringify(state);
        const ok = storeSafely(STORAGE_KEY, json);
        if (ok) seenSave = sharedSave = json;
        if (!ok && !saveFailed) onSaveFailed();
        saveFailed = !ok;
    };

    // Older saves stored checkboxes as arrays by position. Convert them to keyed objects.
    let migrated = false;

    // Guns renamed to match the game (mw4-data.js weaponRenames, e.g. "REZI-12" -> "REZI 12"):
    // move everything saved under the old name to the new one. If both exist (a backup
    // from before and after), camo ticks are combined and the newer entry wins otherwise.
    Object.entries(appData.weaponRenames || {}).forEach(([from, to]) => {
        const move = (store, combine) => {
            if (!store || typeof store !== 'object' || !(from in store)) return;
            const old = store[from];
            const cur = store[to];
            store[to] = cur === undefined ? old : (combine ? combine(old, cur) : cur);
            delete store[from];
            migrated = true;
        };
        const combineTicks = (old, cur) => (old && cur && typeof old === 'object' && typeof cur === 'object'
            && !Array.isArray(old) && !Array.isArray(cur) ? { ...old, ...cur } : cur);
        Object.values(state.camos || {}).forEach(guns => move(guns, combineTicks));
        move(state.dmz);
        move(state.levels);
        ['gun', 'dmzGun'].forEach(k => {
            if (state.ui[k] === from) { state.ui[k] = to; migrated = true; }
        });
    });
    Object.entries(state.camos).forEach(([mode, guns]) => {
        Object.entries(guns || {}).forEach(([gunName, value]) => {
            if (!Array.isArray(value)) return;
            const keyed = {};
            const entries = getEntries(mode, gunName);
            value.forEach((checked, i) => {
                // Modes that no longer have per-weapon camos (old Mastery tabs) keep their position as the key
                if (checked) keyed[entries[i] ? entries[i].key : String(i)] = true;
            });
            guns[gunName] = keyed;
            migrated = true;
        });
    });

    // The Type 73 Specials used to be listed as Outcrop, Foxtrail, Ash Pine (sp1-sp3). The
    // in-game order is Ash Pine, Outcrop, Foxtrail, so move saved ticks to stay with their camo.
    if (state.camoOrder < 2) {
        const t73 = state.camos.track && state.camos.track['TYPE 73'];
        if (t73 && typeof t73 === 'object') {
            const [outcrop, foxtrail, ashPine] = [t73.sp1, t73.sp2, t73.sp3];
            delete t73.sp1; delete t73.sp2; delete t73.sp3;
            if (ashPine) t73.sp1 = true;
            if (outcrop) t73.sp2 = true;
            if (foxtrail) t73.sp3 = true;
        }
        state.camoOrder = 2;
        migrated = true;
    }

    // Recipes logged before the checklist existed were things you already had: mark them
    // obtained, and move old category names onto the 3D Printer categories.
    const LEGACY_CATEGORY = { 'ARMOR PLATES': 'PLATE CARRIERS', 'ARMOR VESTS': 'PLATE CARRIERS', 'OTHER ITEMS': 'GEAR' };
    state.gear.forEach(item => {
        if (typeof item.obtained !== 'boolean') {
            item.obtained = true;
            migrated = true;
        }
        if (LEGACY_CATEGORY[item.category] && recipeCategories.includes(LEGACY_CATEGORY[item.category])) {
            item.category = LEGACY_CATEGORY[item.category];
            migrated = true;
        }
    });

    // Add starter recipes from mw4-data.js that haven't been added before.
    const recipeId = (category, name) => `${category}::${name}`.toUpperCase();
    // Optional notes from mw4-data.js (e.g. "Unlock: X01 Orders page 2"), shown on the Blueprints cards
    const recipeNotes = Object.fromEntries(Object.entries(dmzSettings.recipeCatalog || {})
        .flatMap(([category, items]) => (items || []).filter(i => i && i.note).map(i => [recipeId(category, i.name), i.note])));
    const seeded = new Set(state.seededRecipes);
    Object.entries(dmzSettings.recipeCatalog || {}).forEach(([category, items]) => {
        (items || []).forEach(item => {
            const id = recipeId(category, item.name);
            if (seeded.has(id)) return;
            seeded.add(id);
            if (!state.gear.some(g => recipeId(g.category, g.name) === id)) {
                state.gear.push({ category, name: item.name.toUpperCase(), rarity: item.rarity || '', obtained: Boolean(item.obtained) });
            }
            migrated = true;
        });
    });
    state.seededRecipes = [...seeded];

    // When the catalog version goes up, fill in rarities you haven't set and mark items
    // the catalog says are obtained. Never un-checks anything or overwrites your rarity.
    const catalogVersion = dmzSettings.catalogVersion || 1;
    if ((state.catalogVersion || 1) < catalogVersion) {
        Object.entries(dmzSettings.recipeCatalog || {}).forEach(([category, items]) => {
            (items || []).forEach(item => {
                const existing = state.gear.find(g => recipeId(g.category, g.name) === recipeId(category, item.name));
                if (!existing) return; // deleted in the app: leave it deleted
                if (!existing.rarity && item.rarity) existing.rarity = item.rarity;
                if (item.obtained) existing.obtained = true;
            });
        });
        state.catalogVersion = catalogVersion;
        migrated = true;
    }

    // 3D Printer upgrades are tracked by tier. Older saves had them as one checklist
    // card per tier ("Stash Item Upgrade II"): convert those. In game the numeral is
    // the NEXT tier to build, so an unchecked "II" means 1 tier built.
    const upgradeKey = (name) => name.trim().toUpperCase();
    const findUpgrade = (base) => state.upgrades.find(u => upgradeKey(u.name) === base);
    const mergeUpgrade = (base, built, maxed) => {
        let u = findUpgrade(base);
        if (!u) {
            u = { name: base, built: 0, maxed: false };
            state.upgrades.push(u);
        }
        u.built = Math.max(u.built || 0, built);
        if (maxed) u.maxed = true;
        return u;
    };
    state.gear = state.gear.filter(item => {
        if (item.category !== 'UPGRADES') return true;
        const { base, tier } = splitTier(item.name);
        const t = tier || 1;
        mergeUpgrade(base, item.obtained ? t : t - 1, false);
        migrated = true;
        return false;
    });
    const seededUp = new Set(state.seededUpgrades);
    (dmzSettings.upgradeCatalog || []).forEach(entry => {
        const base = upgradeKey(entry.name);
        if (seededUp.has(base)) return;
        seededUp.add(base);
        const u = mergeUpgrade(base, entry.built || 0, Boolean(entry.maxed));
        if (entry.maxTier) u.maxTier = entry.maxTier;
        migrated = true;
    });
    state.seededUpgrades = [...seededUp];
    const isMaxed = (u) => Boolean(u.maxed) || Boolean(u.maxTier && u.built >= u.maxTier);

    // Craft recipes from mw4-data.js, keyed by upper-case item name:
    // recipes[ITEM] = { name, materials: { MATERIAL: amount } }
    const craftRecipes = Object.fromEntries(Object.entries(dmzSettings.craftingRecipes || {}).map(([item, mats]) => [
        item.trim().toUpperCase(),
        {
            name: item.trim().toUpperCase(),
            materials: Object.fromEntries(Object.entries(mats || {}).map(([m, n]) => [m.trim().toUpperCase(), toCount(n)]))
        }
    ]));

    // 3D Printer upgrade costs from mw4-data.js, keyed by upper-case upgrade name:
    // upgradeCostTable[UPGRADE] = [{ cash, items: { ITEM: amount }, gives, verify }, ...] (index 0 = tier I)
    const upgradeCostTable = Object.fromEntries(Object.entries(dmzSettings.upgradeCosts || {}).map(([name, tiers]) => [
        upgradeKey(name),
        (tiers || []).map(t => ({
            cash: typeof t.cash === 'number' ? t.cash : null,
            items: Object.fromEntries(Object.entries(t.items || {}).map(([m, n]) => [m.trim().toUpperCase(), toCount(n)])),
            gives: t.gives || '',
            verify: t.verify || ''
        }))
    ]));
    // Every upgrade with known costs shows on the Notes & Materials page, even if it isn't in your list yet
    Object.keys(upgradeCostTable).forEach(base => {
        if (findUpgrade(base)) return;
        state.upgrades.push({ name: base, built: 0, maxed: false });
        migrated = true;
    });

    // The old free-text "Crafting for" box becomes a picked item when it names a known recipe
    // (anything else is kept at the end of the notepad so it isn't lost).
    if (state.materials.craftFor.trim()) {
        const key = state.materials.craftFor.trim().toUpperCase();
        if (craftRecipes[key]) {
            if (!state.materials.crafting.some(c => c.name.toUpperCase() === key)) state.materials.crafting.push({ name: key, qty: 1 });
        } else {
            state.notes = `${state.notes}${state.notes ? '\n' : ''}Crafting for: ${state.materials.craftFor.trim()}`;
        }
        state.materials.craftFor = '';
        migrated = true;
    }

    // Materials renamed in mw4-data.js: move tracked counts over to the new name.
    const materialRenames = Object.fromEntries(Object.entries(dmzSettings.materialRenames || {})
        .map(([from, to]) => [from.trim().toUpperCase(), to.trim().toUpperCase()]));
    state.materials.tracked = state.materials.tracked.filter(t => {
        const to = materialRenames[t.name.trim().toUpperCase()];
        if (!to) return true;
        migrated = true;
        const existing = state.materials.tracked.find(x => x.name.trim().toUpperCase() === to);
        if (existing) {
            existing.have = Math.max(existing.have, t.have);
            existing.need = Math.max(existing.need, t.need);
            return false;
        }
        t.name = to;
        return true;
    });

    // Mastery camos used to be checked per weapon on separate MP / DMZ / Warzone Mastery tabs.
    // In game they're account-wide, so a camo checked on ANY weapon counts as done overall.
    // (The old per-weapon checks are left in the save, unused, so nothing is lost.)
    if (!state.mastery) {
        state.mastery = {};
        masteryModes.forEach(m => {
            const oldGuns = Object.values(state.camos[m.id] || {});
            m.camos.forEach((c, i) => {
                // The old tabs saved each camo by its position ("0", "1", "2")
                if (oldGuns.some(gun => gun && (gun[String(i)] || gun[c.id]))) state.mastery[c.id] = { done: true, progress: 0 };
            });
        });
        migrated = true;
    }
    if (OLD_MASTERY_MODES.includes(state.ui.mode)) {
        state.ui.mode = MASTERY_MODE;
        migrated = true;
    }
    // Divergence used to be ticked by hand: first per weapon, then as one account-wide flag
    // (state.divergence). It's automatic now (see isDivergenceDone), so the old ticks go.
    if (state.oldDivergence) migrated = true;
    delete state.oldDivergence;
    Object.values(state.camos.track || {}).forEach(gun => {
        if (gun && 'divergence' in gun) { delete gun.divergence; migrated = true; }
    });

    // Validate restored UI state against current data
    const validModes = [...modeOrder, MASTERY_MODE, NEXT_MODE, LOADOUT_MODE, EVENTS_MODE, CHALLENGE_MODE];
    if (!['all', 'ready', 'level', 'gates', 'prestige'].includes(state.ui.nextFilter)) state.ui.nextFilter = 'all';
    if (state.ui.nextClass !== 'all' && !gunTypeArray.includes(state.ui.nextClass)) state.ui.nextClass = 'all';
    state.ui.nextNavCollapsed = state.ui.nextNavCollapsed === true;
    if (!['all', 'live', 'upcoming', 'ended'].includes(state.ui.eventFilter)) state.ui.eventFilter = 'all';
    if (!['all', 'mp', 'dmz', 'wz'].includes(state.ui.eventMode)) state.ui.eventMode = 'all';
    if (!CHALLENGE_TYPES.includes(state.ui.challengeType)) state.ui.challengeType = 'money';
    if (!['all', 'active', 'done'].includes(state.ui.challengeFilter)) state.ui.challengeFilter = 'all';
    if (!validModes.includes(state.ui.mode)) state.ui.mode = 'track';
    if (!['detail', 'stats'].includes(state.ui.view)) state.ui.view = 'detail';
    if (!['weapons', 'blueprints', 'notes', 'bosses', 'keys', 'map', 'traits', 'reference'].includes(state.ui.dmzView)) state.ui.dmzView = 'weapons';
    if (state.ui.keyId && !(dmzSettings.keys || []).some(k => k.id === state.ui.keyId)) state.ui.keyId = null;
    // MAP: only a key with a grid square on a map we have can be pinned
    if (state.ui.mapKey && !(dmzSettings.keys || []).some(k => k.id === state.ui.mapKey && (dmzSettings.maps || {})[k.map] && (k.grids || []).length)) state.ui.mapKey = null;
    // ...and the same for the picked keys, each once
    state.ui.mapKeys = Array.isArray(state.ui.mapKeys) ? [...new Set(state.ui.mapKeys)].filter(id => (dmzSettings.keys || [])
        .some(k => k.id === id && (dmzSettings.maps || {})[k.map] && (k.grids || []).length)) : [];
    state.ui.mapAllKeys = state.ui.mapAllKeys === true;
    state.ui.mapExpanded = state.ui.mapExpanded === true;
    // MAP LAYERS: only layers that exist, each once; the Lieutenant filter must be a boss with spots
    const layerIds = ((dmzSettings.maps || {}).hajin || {}).layers ? dmzSettings.maps.hajin.layers.map(l => l.id) : [];
    state.ui.mapLayers = Array.isArray(state.ui.mapLayers) ? layerIds.filter(id => state.ui.mapLayers.includes(id)) : [];
    const ltIds = (((dmzSettings.maps || {}).hajin || {}).spots || []).filter(p => p.layer === 'lieutenant').map(p => p.bossId).filter(Boolean);
    if (state.ui.mapLt !== 'all' && !ltIds.includes(state.ui.mapLt)) state.ui.mapLt = 'all';
    state.ui.mapLayersOpen = state.ui.mapLayersOpen === true;
    // MY PINS: kept inside their map; shown unless switched off
    state.ui.mapMyPins = state.ui.mapMyPins !== false;
    state.ui.qtMilitaryInOrder = state.ui.qtMilitaryInOrder !== false;
    state.myPins.forEach(p => {
        const size = ((dmzSettings.maps || {})[p.map] || {}).size || 4456;
        p.x = Math.min(size, Math.max(0, p.x));
        p.y = Math.min(size, Math.max(0, p.y));
    });
    // MAP FIND KEY: the filters must name an area / rarity some Hajin key has
    state.ui.mapFindOpen = state.ui.mapFindOpen === true;
    const hajinKeys = (dmzSettings.keys || []).filter(k => k.map === 'hajin' && (k.grids || []).length);
    if (state.ui.mapKeyArea !== 'all' && !hajinKeys.some(k => k.area === state.ui.mapKeyArea)) state.ui.mapKeyArea = 'all';
    if (state.ui.mapKeyRarity !== 'all' && !hajinKeys.some(k => (k.rarity || 'none') === state.ui.mapKeyRarity)) state.ui.mapKeyRarity = 'all';
    state.ui.dmzNavCollapsed = state.ui.dmzNavCollapsed === true;
    state.ui.eventsNavCollapsed = state.ui.eventsNavCollapsed === true;
    const mv = state.ui.mapView;
    if (!mv || typeof mv !== 'object' || !['cx', 'cy', 's'].every(p => typeof mv[p] === 'number' && Number.isFinite(mv[p])) || mv.s <= 0) state.ui.mapView = null;
    if (!['all', 'hajin', 'x01'].includes(state.ui.keyMap)) state.ui.keyMap = 'all';
    if (!['all', 'hajin', 'x01'].includes(state.ui.refMap)) state.ui.refMap = 'all';
    if (typeof state.ui.refSearch !== 'string') state.ui.refSearch = '';
    if (state.ui.refId && !(dmzSettings.references || []).some(r => r.id === state.ui.refId)) state.ui.refId = null;
    if (typeof state.ui.keySearch !== 'string') state.ui.keySearch = '';
    if (state.ui.bossId && !(dmzSettings.bosses || []).some(b => b.id === state.ui.bossId)) state.ui.bossId = null;
    if (!['all', 'need', 'obtained', 'ready'].includes(state.ui.bpFilter)) state.ui.bpFilter = 'all';
    if (state.ui.gun && !weaponLookup[state.ui.gun]) state.ui.gun = null;
    if (state.ui.dmzGun && !weaponLookup[state.ui.dmzGun]) state.ui.dmzGun = null;
    if (!Array.isArray(state.ui.openTypes)) state.ui.openTypes = [0];
    // The MP/DMZ toggle used to be saved per gun; it's one setting for all guns now.
    if (state.ui.trackMode !== TRACK_ALL && !trackViewKeys.includes(state.ui.trackMode)) {
        const old = state.ui.trackView && typeof state.ui.trackView === 'object' ? state.ui.trackView : {};
        const lastPicked = state.ui.gun && old[state.ui.gun];
        state.ui.trackMode = trackViewKeys.includes(lastPicked) ? lastPicked : trackViewKeys[0];
    }
    delete state.ui.trackView;
    if (damagedSave) seenSave = localStorage.getItem(STORAGE_KEY); // (already kept as a copy)
    if (migrated || damagedSave) saveState();

    // =========================
    // CAMO HELPERS
    // =========================
    // Camos with a look-alike background (styles.css, "CAMO LOOKS"): shown on the box once earned
    const CAMO_LOOKS = new Set(['gold', 'platinum', 'harmonic', 'divergence',
        'mercurial-drift', 'polyatomic-reforged', 'orion-reforged', 'chiral', 'ripple-tide', 'helio',
        'parallax', 'damascus-reforged', 'empyros', 'pyroclast', 'pyroclast-terminus', 'pyroclast-scatter', 'pyroclast-cascade']);
    // animated in game: 'anim' = a moving sheen, 'shift' = the colours shift too, 'fast' = "rapidly animated"
    const CAMO_MOTION = { harmonic: 'anim', divergence: 'anim shift', 'mercurial-drift': 'anim shift', 'polyatomic-reforged': 'anim',
        'orion-reforged': 'anim shift', chiral: 'anim', 'ripple-tide': 'anim', helio: 'anim', parallax: 'anim shift',
        'damascus-reforged': 'anim', empyros: 'anim',
        'pyroclast-terminus': 'anim', 'pyroclast-scatter': 'anim fast', 'pyroclast-cascade': 'anim fast' };
    // Camos with a real in-game swatch: camo-swatches/<id>.png, cropped from the owner's screenshot of the
    // in-game MASTERY menu (16 Dec 2026). They replace the CSS look-alike (which stays as the fallback);
    // a real picture isn't hue-shifted, so 'shift' is dropped and only the sheen stays.
    const CAMO_SWATCHES = new Set(['mercurial-drift', 'polyatomic-reforged', 'orion-reforged', 'chiral', 'ripple-tide', 'helio',
        'parallax', 'damascus-reforged', 'empyros']);
    const camoSwatchUrl = (id) => `camo-swatches/${id}.png`;
    const camoLookClass = (id) => {
        if (!CAMO_LOOKS.has(id)) return '';
        const motion = (CAMO_MOTION[id] || '').split(' ').filter(m => m && !(CAMO_SWATCHES.has(id) && m === 'shift'));
        return ['camo-look', `look-${id}`, ...(CAMO_SWATCHES.has(id) ? ['has-swatch'] : []), ...motion].join(' ');
    };

    // How many weapons have a Camo Track camo ticked (e.g. 'platinum', 'harmonic').
    // Counts every weapon listed, Season 1 guns included.
    const countTrackChecked = (key) => allGuns.filter(g => Boolean(state.camos?.track?.[g]?.[key])).length;

    // Divergence is automatic, per weapon (no box to tick): a weapon has it once that weapon has
    // Harmonic Break AND at least 33 weapons have Harmonic Break (the count can pass 33 as guns
    // are added; a new gun still needs its own Harmonic Break first).
    const isDivergenceUnlocked = () => countTrackChecked('harmonic') >= masteryGate.harmonicNeeded; // 33+: also opens MASTERY
    const isDivergenceDone = (gunName) => Boolean(state.camos?.track?.[gunName]?.harmonic) && isDivergenceUnlocked();

    const isChecked = (mode, gunName, key) => {
        if (mode === 'track' && key === 'divergence') return isDivergenceDone(gunName);
        return Boolean(state.camos?.[mode]?.[gunName]?.[key]);
    };

    const setChecked = (mode, gunName, key, value) => {
        if (mode === 'track' && key === 'divergence') return; // automatic: nothing to save
        if (value && lockedWhy(mode, gunName, camoOf(mode, gunName, key))) return; // its prerequisites come first
        if (!state.camos[mode]) state.camos[mode] = {};
        if (!state.camos[mode][gunName]) state.camos[mode][gunName] = {};
        if (value) state.camos[mode][gunName][key] = true;
        else delete state.camos[mode][gunName][key];
        saveState();
    };

    // ---- Weapon level + prestige (SET LEVEL menu, Camo Track and Prestige tabs) ----
    const getLevelEntry = (gunName) => state.levels[gunName] || null;
    const isLevelCamo = (camo) => camo.section === 'MILITARY' || camo.section === 'SPECIAL';
    const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

    // Has the gun reached what this camo needs? (Military / Special: its level; Prestige: camo.req)
    // A prestiged gun has passed every Military and Special level.
    const isCamoReached = (gunName, camo) => {
        const entry = getLevelEntry(gunName);
        if (!entry) return false;
        if (camo.req) {
            if (entry.stage < camo.req.stage) return false;
            return !camo.req.level || (entry.stage === 2 && entry.level >= camo.req.level);
        }
        if (!isLevelCamo(camo)) return false;
        return entry.stage > 0 || (camo.level > 0 && entry.level >= camo.level);
    };

    // Line under a camo once a level is set: { open, text }, or null when there's nothing to say
    const levelStatus = (gunName, camo) => {
        const entry = getLevelEntry(gunName);
        if (!entry || !(camo.req || isLevelCamo(camo))) return null;
        if (isCamoReached(gunName, camo)) {
            if (camo.req) return { open: true, text: '✓ REACHED' };
            return { open: true, text: entry.stage > 0 ? '✓ OPEN · weapon prestiged' : '✓ OPEN · weapon level reached' };
        }
        if (camo.req) {
            if (entry.stage === 0) return { open: false, text: camo.req.stage === 1 ? 'LOCKED · prestige this weapon at max level' : 'LOCKED · prestige, then reach max level again' };
            if (entry.stage === 1) return { open: false, text: 'LOCKED · reach max level again in Prestige 1' };
            return { open: false, text: `LOCKED · ${plural(camo.req.level - entry.level, 'Prestige Master level')} to go` };
        }
        if (!camo.level) return null; // level not confirmed yet
        if (camo.levelUnsure) return { open: false, text: `LEVEL ${camo.level} NOT CONFIRMED · tick it if it's open in game` };
        return { open: false, text: `LOCKED · ${plural(camo.level - entry.level, 'level')} to go` };
    };

    // Saves the level and prestige, then ticks every Military camo (Camo Track) and Prestige
    // camo the gun has reached. Never unticks anything, and never ticks Special camos (they
    // need their challenge too). Returns the names of the camos it ticked.
    const setLevelEntry = (gunName, entry) => {
        if (entry) state.levels[gunName] = entry;
        else delete state.levels[gunName];
        saveState();
        if (!entry) return [];
        const ticked = [];
        const tick = (mode, { camo, key }) => {
            if (isChecked(mode, gunName, key)) return;
            setChecked(mode, gunName, key, true);
            ticked.push(camo.name);
        };
        getEntries('track', gunName).forEach(e => { if (e.camo.section === 'MILITARY' && isCamoReached(gunName, e.camo)) tick('track', e); });
        getEntries('prestige', gunName).forEach(e => { if (e.camo.req && isCamoReached(gunName, e.camo)) tick('prestige', e); });
        return ticked;
    };

    // "LV 40 · Not prestiged" / "Prestige 1 · LV 12" / "Prestige Master · LV 160"
    const levelSummary = (entry) => (entry.stage === 0
        ? `LV ${entry.level} · Not prestiged`
        : `${PRESTIGE_STAGES[entry.stage].name} · LV ${entry.level}`);
    // Weapon list badge: "LV 40" / "P1 · LV 12" / "PM 160"
    const levelBadge = (entry) => (entry.stage === 0 ? `LV ${entry.level}` : entry.stage === 1 ? `P1 · LV ${entry.level}` : `PM ${entry.level}`);

    // "Next: MILITARY 6 at level 44 (4 levels away)"
    const weaponLevelHint = (gunName) => {
        const entry = getLevelEntry(gunName);
        if (!entry) return "Click SET LEVEL: Military and Prestige camos you've reached tick themselves.";
        const prestige = getEntries('prestige', gunName).filter(e => e.camo.req);
        const nextPrestige = prestige.find(e => !isCamoReached(gunName, e.camo));
        if (entry.stage === 0) {
            const gated = getEntries('track', gunName).filter(e => isLevelCamo(e.camo) && e.camo.level > entry.level)
                .sort((a, b) => a.camo.level - b.camo.level);
            if (gated.length) {
                const next = gated[0].camo;
                return `Next: ${next.name} at level ${next.level} (${plural(next.level - entry.level, 'level')} away)`;
            }
            if (!getEntries('track', gunName).some(e => isLevelCamo(e.camo) && e.camo.level)) {
                return "Military unlock levels for this weapon aren't published yet. Prestiging completes every Military camo.";
            }
            return `Every Military and Special camo is open. Next: ${nextPrestige.camo.name}, prestige this weapon at max level.`;
        }
        if (!nextPrestige) return 'Every Military and Prestige camo is unlocked.';
        if (entry.stage === 1) return `Next: ${nextPrestige.camo.name}, reach max level again in Prestige 1.`;
        const lv = nextPrestige.camo.req.level;
        return `Next: ${nextPrestige.camo.name} at Prestige Master level ${lv} (${plural(lv - entry.level, 'level')} away)`;
    };

    const countDone = (mode, gunName, entries) => entries.reduce((acc, e) => acc + (isChecked(mode, gunName, e.key) ? 1 : 0), 0);

    const getDoneCount = (mode, gunName) => countDone(mode, gunName, getEntries(mode, gunName));

    // Same MP/DMZ view for every gun
    const getTrackView = () => {
        const v = state.ui.trackMode;
        return v === TRACK_ALL || trackViewKeys.includes(v) ? v : trackViewKeys[0];
    };

    // Ordered list of tier milestones for a mode, e.g. ['gold','platinum','harmonic','divergence']
    const getTierOrder = (mode, gunName) => getGunCamos(mode, gunName).filter(c => c.tier).map(c => c.tier);

    // Highest milestone reached by checking camos in order along one list.
    const tierAlong = (mode, gunName, entries) => {
        let tier = null;
        for (const { camo, key } of entries) {
            if (!isChecked(mode, gunName, key)) break;
            if (camo.tier) tier = camo.tier;
        }
        return tier;
    };

    // Gun milestone. On the camo track, a tier counts if it's reached in order in EITHER
    // the MP view or the DMZ view, so Gold earned in DMZ lights the gun up too.
    const getGunTier = (mode, gunName) => {
        const order = getTierOrder(mode, gunName);
        const paths = mode === 'track'
            ? trackViewKeys.map(v => getEntries(mode, gunName, v))
            : [getEntries(mode, gunName)];
        let best = -1;
        paths.forEach(entries => {
            const t = tierAlong(mode, gunName, entries);
            if (t) best = Math.max(best, order.indexOf(t));
        });
        return { tier: best >= 0 ? order[best] : null, rank: best };
    };

    const getTierName = (mode, tier) => {
        const camo = getGunCamos(mode, allGuns[0]).find(c => c.tier === tier);
        return camo ? camo.name : tier;
    };

    const ALL_TIER_CLASSES = [
        'tiered', 'tier-gold', 'tier-platinum', 'tier-harmonic', 'tier-divergence',
        'tier-m1', 'tier-m2', 'tier-m3', 'tier-p1', 'tier-p2', 'tier-p3', 'tier-p4'
    ];
    const ALL_DMZ_CLASSES = ['dmz-locked', 'dmz-unlocked', 'dmz-camo'];

    // =========================
    // DMZ HELPERS
    // =========================
    const getDmz = (gunName) => {
        if (!state.dmz[gunName]) state.dmz[gunName] = { manuals: 0, blueprints: [] };
        const entry = state.dmz[gunName];
        if (typeof entry.manuals !== 'number') entry.manuals = 0;
        if (!Array.isArray(entry.blueprints)) entry.blueprints = [];
        // Lock in the Gunsmith state before any edit, so changing manuals later
        // can't flip it (old saves: 1+ manual meant unlocked; new guns: locked).
        if (typeof entry.gunsmith !== 'boolean') entry.gunsmith = entry.manuals >= 1;
        return entry;
    };

    const peekDmz = (gunName) => state.dmz[gunName] || { manuals: 0, blueprints: [] };

    // Gunsmith unlock is tracked on its own (entry.gunsmith), separate from the
    // War Spoils manual counter. Older saves didn't have the flag and treated
    // 1+ manual as unlocked, so fall back to that until the flag is set.
    const isGunsmithUnlocked = (gunName) => {
        const entry = peekDmz(gunName);
        if (typeof entry.gunsmith === 'boolean') return entry.gunsmith;
        return (entry.manuals || 0) >= 1;
    };

    const toggleGunsmith = (gunName) => {
        const entry = getDmz(gunName);
        entry.gunsmith = !isGunsmithUnlocked(gunName);
        saveState();
    };

    const getDmzStatus = (gunName) => {
        const manuals = peekDmz(gunName).manuals || 0;
        if (manuals >= dmzSettings.manualsForCamo) return 'dmz-camo';
        if (isGunsmithUnlocked(gunName)) return 'dmz-unlocked';
        return 'dmz-locked';
    };

    // Cycle a rarity: none -> common -> ... -> legendary -> none
    const nextRarity = (current) => {
        const ids = ['', ...dmzSettings.rarities.map(r => r.id)];
        return ids[(ids.indexOf(current || '') + 1) % ids.length];
    };

    // =========================
    // DOM REFERENCES
    // =========================
    const tabsContainer = document.getElementById('tabsContainer');
    const legendEl = document.getElementById('legend');
    const gunTypeList = document.getElementById('gunTypeList');
    const rightPanel = document.getElementById('rightPanel');
    // The panels reach down to the bottom of the window: --panel-top (styles.css) is where the
    // right panel starts, which moves when the header wraps, the colour key is hidden, the DMZ
    // sections sit above the page (smaller windows) or the map is expanded.
    const updatePanelTop = () => {
        document.documentElement.style.setProperty('--panel-top', `${Math.round(rightPanel.getBoundingClientRect().top + window.scrollY)}px`);
    };
    const searchInput = document.getElementById('gunSearch');

    const tabButtons = {};
    const gunNavItems = {};     // gunName -> { li, bar, count, badge }
    const gunTypeParts = [];    // index -> { details, summary, badge }

    const el = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    };

    const isCamoMode = () => modeOrder.includes(state.ui.mode);

    // =========================
    // HEADER BUTTONS: RESET / EXPORT / IMPORT
    // =========================
    document.getElementById('resetProgressBtn').addEventListener('click', () => {
        const confirmed = window.confirm(
            'Reset ALL MW4 progress?\n\nThis clears every camo checkbox, DMZ manual, blueprint, note, tracked material, and challenge.\nA copy is kept in this browser: Import > AUTOMATIC COPIES brings it back.'
        );
        if (confirmed) replaceProgress(null, 'reset');
    });

    // Swaps the whole save (Import, Reset, RESTORE), after keeping a copy of the one you have
    const SWAPPED_KEY = 'mw4-tracker-swapped'; // sessionStorage: what to say after the reload
    const replaceProgress = (raw, why) => {
        saveState(); // anything typed a moment ago goes in the copy too
        if (!keepCopy(why, localStorage.getItem(STORAGE_KEY))
            && !window.confirm('This browser has no room to keep a copy of your current progress first. Go on without one?')) return;
        savingOff = true;
        if (raw !== null && !storeSafely(STORAGE_KEY, raw)) {
            savingOff = false;
            window.alert('This browser has no room to save that. Nothing was changed.');
            return;
        }
        if (raw === null) localStorage.removeItem(STORAGE_KEY);
        try {
            localStorage.setItem(REPLACED_KEY, String(Date.now())); // other tabs reload
            sessionStorage.setItem(SWAPPED_KEY, why);
        } catch (err) { /* only the message and other tabs */ }
        window.location.reload();
    };

    const downloadText = (text, name) => {
        const blob = new Blob([text], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    };
    document.getElementById('exportBtn').addEventListener('click', () => {
        downloadText(JSON.stringify(state, null, 2), `mw4-tracker-backup-${new Date().toISOString().slice(0, 10)}.json`);
        try { localStorage.setItem(EXPORTED_KEY, String(Date.now())); } catch (err) { /* only the reminder */ }
    });

    const importFile = document.getElementById('importFile');
    document.getElementById('importBtn').addEventListener('click', () => openRestoreMenu());
    importFile.addEventListener('change', () => {
        const file = importFile.files && importFile.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const parsed = readSave(reader.result);
                if (!parsed.camos && !parsed.dmz && !parsed.gear) throw new Error('Not an MW4 tracker backup');
                if (!window.confirm('Replace your current progress with this backup?\nA copy of what you have now is kept.')) return;
                replaceProgress(JSON.stringify(parsed), 'import');
            } catch (err) {
                window.alert('That file could not be imported. Make sure it is an MW4 tracker backup (.json).');
            } finally {
                importFile.value = '';
            }
        };
        reader.readAsText(file);
    });

    // Import: a backup file, or one of the copies the tracker keeps by itself
    const COPY_WHY = { auto: 'AUTOMATIC', import: 'BEFORE AN IMPORT', reset: 'BEFORE A RESET', restore: 'BEFORE A RESTORE', damaged: 'DAMAGED SAVE' };
    const whenText = (time) => {
        const d = new Date(time), clock = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
        const days = Math.round((new Date(dayOf(Date.now())) - new Date(dayOf(time))) / 86400000);
        return `${days === 0 ? 'Today' : days === 1 ? 'Yesterday' : d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}, ${clock}`;
    };
    // "212 camos · 3 Mastery · 18 recipes"
    const saveSummary = (s) => {
        const ticks = (mode) => Object.values((s.camos || {})[mode] || {}).reduce((n, gun) => n + Object.values(gun || {}).filter(Boolean).length, 0);
        const camos = ticks('track') + ticks('prestige');
        const mastery = Object.values(s.mastery || {}).filter(m => m && m.done).length;
        const recipes = (Array.isArray(s.gear) ? s.gear : []).filter(g => g && g.obtained).length;
        return `${camos} camo${camos === 1 ? '' : 's'} · ${mastery} Mastery · ${recipes} recipe${recipes === 1 ? '' : 's'}`;
    };
    const openRestoreMenu = () => {
        const dialog = el('dialog', 'level-menu restore-menu');
        dialog.setAttribute('aria-label', 'Restore progress');
        dialog.appendChild(el('h3', 'level-menu-title', 'RESTORE PROGRESS'));
        dialog.appendChild(el('p', 'restore-text', `You have now: ${saveSummary(state)}. Whatever you pick replaces it, and a copy of it is kept first.`));

        dialog.appendChild(el('h4', 'camo-section', 'FROM A BACKUP FILE'));
        const exported = Number(readKey(EXPORTED_KEY)) || 0;
        dialog.appendChild(el('p', 'restore-text', `A file you saved with Export. ${exported ? `Last export: ${whenText(exported)}.` : 'No export yet from this browser.'}`));
        const choose = el('button', 'level-menu-save restore-file', 'CHOOSE A FILE');
        choose.type = 'button';
        choose.addEventListener('click', () => { dialog.close(); importFile.click(); });
        dialog.appendChild(choose);

        dialog.appendChild(el('h4', 'camo-section', 'AUTOMATIC COPIES'));
        const copies = listCopies();
        dialog.appendChild(el('p', 'restore-text', copies.length
            ? 'Kept by the tracker while you play and before every import, reset and restore. They\'re in this browser only: clearing its data removes them, so Export now and then too.'
            : 'None yet. The tracker keeps one while you play (at most one an hour), and one before every import, reset and restore.'));
        const list = el('div', 'restore-list');
        copies.forEach(copy => {
            const raw = localStorage.getItem(copy.key);
            let summary = null;
            try { summary = saveSummary(readSave(raw)); } catch (err) { /* damaged: can't be read */ }
            const row = el('div', `restore-row why-${copy.why}`);
            const info = el('div', 'restore-info');
            info.appendChild(el('span', 'restore-when', whenText(copy.time)));
            info.appendChild(el('span', 'restore-why', COPY_WHY[copy.why] || copy.why.toUpperCase()));
            info.appendChild(el('span', 'restore-sum', summary || 'Can\'t be read. SAVE FILE keeps it, in case someone can repair it.'));
            row.appendChild(info);
            const b = el('button', 'ghost-button', summary ? 'RESTORE' : 'SAVE FILE');
            b.type = 'button';
            b.setAttribute('aria-label', `${summary ? 'Restore' : 'Save as a file'}: ${whenText(copy.time)}`);
            b.addEventListener('click', () => {
                if (!summary) downloadText(raw, `mw4-tracker-damaged-${new Date(copy.time).toISOString().slice(0, 10)}.txt`);
                else if (window.confirm(`Replace your current progress with the copy from ${whenText(copy.time)}?\n${summary}\nA copy of what you have now is kept.`)) replaceProgress(raw, 'restore');
            });
            row.appendChild(b);
            list.appendChild(row);
        });
        if (copies.length) dialog.appendChild(list);

        const actions = el('div', 'level-menu-actions');
        const close = el('button', 'ghost-button', 'CLOSE');
        close.type = 'button';
        close.addEventListener('click', () => dialog.close());
        actions.appendChild(close);
        dialog.appendChild(actions);
        dialog.addEventListener('close', () => dialog.remove());
        document.body.appendChild(dialog);
        dialog.showModal();
    };

    // =========================
    // LEFT PANEL: COLORS + PROGRESS
    // =========================
    const updateGunItem = (gunName) => {
        const parts = gunNavItems[gunName];
        if (!parts) return;
        const { li, bar, count, badge } = parts;

        li.classList.remove(...ALL_TIER_CLASSES, ...ALL_DMZ_CLASSES);
        badge.textContent = '';
        badge.hidden = true;

        if (state.ui.mode === LOADOUT_MODE) {
            const dmz = peekDmz(gunName);
            li.classList.add(getDmzStatus(gunName));
            const manuals = Math.min(dmz.manuals || 0, dmzSettings.manualsForCamo);
            bar.style.width = `${(manuals / dmzSettings.manualsForCamo) * 100}%`;
            count.textContent = `${manuals}/${dmzSettings.manualsForCamo}`;
            const bpCount = (dmz.blueprints || []).length;
            if (bpCount > 0) {
                badge.textContent = `BP ${bpCount}`;
                badge.hidden = false;
            }
            return;
        }

        const mode = isCamoMode() ? state.ui.mode : modeOrder[0]; // e.g. Stats opened from Challenges
        const total = getEntries(mode, gunName).length;
        const done = getDoneCount(mode, gunName);
        bar.style.width = total ? `${(done / total) * 100}%` : '0%';
        count.textContent = `${done}/${total}`;
        const levelEntry = getLevelEntry(gunName);
        if ((state.ui.mode === 'track' || state.ui.mode === 'prestige') && levelEntry) {
            badge.textContent = levelBadge(levelEntry);
            badge.title = `Weapon level: ${levelSummary(levelEntry)}`;
            badge.hidden = false;
        }

        const { tier } = getGunTier(mode, gunName);
        if (tier) li.classList.add('tiered', `tier-${tier}`);
    };

    // Gun type header only upgrades when *every* gun in that type reaches that tier.
    const updateGunTypeItem = (typeIndex) => {
        const parts = gunTypeParts[typeIndex];
        if (!parts) return;
        const { summary, badge } = parts;
        const guns = gunsArray[typeIndex] || [];

        summary.classList.remove(...ALL_TIER_CLASSES, ...ALL_DMZ_CLASSES);
        if (!guns.length) {
            badge.textContent = '';
            return;
        }

        if (state.ui.mode === LOADOUT_MODE) {
            const statuses = guns.map(getDmzStatus);
            const unlocked = statuses.filter(s => s !== 'dmz-locked').length;
            badge.textContent = `${unlocked}/${guns.length}`;
            badge.title = 'Weapons unlocked at the Gunsmith';
            if (statuses.every(s => s === 'dmz-camo')) summary.classList.add('dmz-camo');
            else if (unlocked === guns.length) summary.classList.add('dmz-unlocked');
            return;
        }

        const mode = isCamoMode() ? state.ui.mode : modeOrder[0];
        const tiers = guns.map(g => getGunTier(mode, g));
        const minRank = Math.min(...tiers.map(t => t.rank));
        const firstTier = getTierOrder(mode, guns[0])[0];
        const atFirstTier = tiers.filter(t => t.rank >= 0).length;

        badge.textContent = `${atFirstTier}/${guns.length}`;
        badge.title = `Weapons at ${getTierName(mode, firstTier)} or higher`;

        if (minRank >= 0) {
            const tier = getTierOrder(mode, guns[0])[minRank];
            summary.classList.add('tiered', `tier-${tier}`);
        }
    };

    const updateGunAndType = (gunName) => {
        updateGunItem(gunName);
        gunTypeArray.forEach((_, t) => {
            if (gunsArray[t].includes(gunName)) updateGunTypeItem(t);
        });
    };

    const updateAllColors = () => {
        allGuns.forEach(updateGunItem);
        gunTypeArray.forEach((_, i) => updateGunTypeItem(i));
    };

    const updateSelectedHighlight = () => {
        const selected = state.ui.mode === LOADOUT_MODE ? state.ui.dmzGun : state.ui.gun;
        Object.entries(gunNavItems).forEach(([gunName, { li }]) => {
            li.classList.toggle('selected', state.ui.view === 'detail' && gunName === selected);
        });
    };

    // =========================
    // LEFT PANEL: BUILD
    // =========================
    const buildLeftPanel = () => {
        gunTypeList.innerHTML = '';
        gunTypeArray.forEach((gunType, typeIndex) => {
            const details = el('details', 'gun-type-panel');
            details.open = state.ui.openTypes.includes(typeIndex);
            details.addEventListener('toggle', () => {
                if (searchInput.value.trim()) return; // don't save open state while searching
                const open = new Set(state.ui.openTypes);
                if (details.open) open.add(typeIndex); else open.delete(typeIndex);
                state.ui.openTypes = [...open];
                saveState();
            });

            const summary = el('summary', 'gun-type-summary');
            summary.appendChild(el('span', 'gun-type-name', gunType));
            const badge = el('span', 'gun-type-badge');
            summary.appendChild(badge);
            details.appendChild(summary);
            gunTypeParts[typeIndex] = { details, summary, badge };

            const list = el('ul', 'gun-list');
            gunsArray[typeIndex].forEach(gunName => {
                const li = el('li', 'gun-list-item');
                li.dataset.gun = gunName;
                li.tabIndex = 0;

                const row = el('div', 'gun-row');
                row.appendChild(el('span', 'gun-name', gunName));
                const badgeEl = el('span', 'gun-badge');
                badgeEl.hidden = true;
                row.appendChild(badgeEl);
                const countEl = el('span', 'gun-count');
                row.appendChild(countEl);
                li.appendChild(row);

                const track = el('div', 'gun-progress');
                const bar = el('div', 'gun-progress-fill');
                track.appendChild(bar);
                li.appendChild(track);

                li.addEventListener('click', () => selectGun(gunName));
                li.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        selectGun(gunName);
                    }
                });

                gunNavItems[gunName] = { li, bar, count: countEl, badge: badgeEl };
                list.appendChild(li);
            });

            details.appendChild(list);
            gunTypeList.appendChild(details);
        });
    };

    // Search filter for the left list
    searchInput.addEventListener('input', () => {
        const q = searchInput.value.trim().toLowerCase();
        gunTypeArray.forEach((_, typeIndex) => {
            const { details } = gunTypeParts[typeIndex];
            let anyVisible = false;
            gunsArray[typeIndex].forEach(gunName => {
                const match = !q || gunName.toLowerCase().includes(q);
                gunNavItems[gunName].li.hidden = !match;
                if (match) anyVisible = true;
            });
            details.hidden = !anyVisible;
            details.open = q ? anyVisible : state.ui.openTypes.includes(typeIndex);
        });
    });

    // =========================
    // TABS + LEGEND
    // =========================
    const buildTabs = () => {
        tabsContainer.innerHTML = '';

        const makeTab = (key, label, extraClass) => {
            const btn = el('button', `toggle-button${extraClass ? ` ${extraClass}` : ''}`, label);
            btn.addEventListener('click', () => {
                if (key === 'stats') {
                    state.ui.view = 'stats';
                } else {
                    state.ui.mode = key;
                    state.ui.view = 'detail';
                    if (key === LOADOUT_MODE) state.ui.dmzGun = null; // open on the overview
                }
                saveState();
                render();
            });
            tabsContainer.appendChild(btn);
            tabButtons[key] = btn;
        };

        modeOrder.forEach(mode => makeTab(mode, modeLabels[mode] || mode.toUpperCase()));
        if (masteryModes.length) makeTab(MASTERY_MODE, MASTERY_LABEL);
        makeTab(NEXT_MODE, NEXT_LABEL);
        tabButtons[NEXT_MODE].title = 'What\'s next: your closest unlocks across every weapon';
        tabsContainer.appendChild(el('span', 'tab-divider'));
        makeTab(LOADOUT_MODE, LOADOUT_LABEL, 'loadout-toggle');
        makeTab(EVENTS_MODE, EVENTS_LABEL, 'loadout-toggle events-toggle');
        tabButtons[EVENTS_MODE].appendChild(el('span', 'tab-badge', ''));
        makeTab(CHALLENGE_MODE, CHALLENGE_LABEL, 'loadout-toggle');
        makeTab('stats', 'STATS', 'secondary-toggle');
    };

    const updateTabs = () => {
        Object.entries(tabButtons).forEach(([key, btn]) => {
            const active = key === 'stats'
                ? state.ui.view === 'stats'
                : state.ui.view === 'detail' && state.ui.mode === key;
            // When on stats, keep a faint marker on the mode the left list is colored by
            const context = key !== 'stats' && state.ui.view === 'stats' && state.ui.mode === key;
            btn.classList.toggle('active', active);
            btn.classList.toggle('context', context);
        });
        // EVENTS tab: how many events are live right now
        const badge = tabButtons[EVENTS_MODE] && tabButtons[EVENTS_MODE].querySelector('.tab-badge');
        if (badge) {
            const live = eventList().filter(ev => eventTimes(ev).status === 'live').length;
            badge.textContent = live ? `${live} LIVE` : '';
            badge.hidden = !live;
        }
    };

    const renderLegend = () => {
        legendEl.innerHTML = '';
        legendEl.hidden = true;
        if (state.ui.mode === LOADOUT_MODE) {
            // Only the weapon list and a weapon's page are coloured this way
            if (state.ui.view === 'detail' && !state.ui.dmzGun && state.ui.dmzView !== 'weapons') return;
            legendEl.hidden = false;
            [
                ['dmz-locked', 'Locked at Gunsmith'],
                ['dmz-unlocked', 'Unlocked at Gunsmith'],
                ['dmz-camo', `${dmzSettings.manualsForCamo} manuals: ${dmzSettings.lootCamoName}`]
            ].forEach(([cls, label]) => {
                const item = el('span', 'legend-item');
                item.appendChild(el('span', `legend-swatch ${cls}`));
                item.appendChild(el('span', null, label));
                legendEl.appendChild(item);
            });
            return;
        }

        // no color key needed on these pages
        if ([CHALLENGE_MODE, MASTERY_MODE, EVENTS_MODE, NEXT_MODE].includes(state.ui.mode) && state.ui.view === 'detail') return;
        legendEl.hidden = false;
        const legendMode = isCamoMode() ? state.ui.mode : modeOrder[0];
        const camos = getGunCamos(legendMode, allGuns[0]).filter(c => c.tier);
        legendEl.appendChild(el('span', 'legend-title', 'Colors:'));
        camos.forEach(camo => {
            const item = el('span', 'legend-item');
            item.appendChild(el('span', `legend-swatch tiered tier-${camo.tier}`));
            item.appendChild(el('span', null, camo.name));
            legendEl.appendChild(item);
        });
    };

    // =========================
    // RIGHT PANEL: CAMO DETAIL
    // =========================
    const buildSegmented = (options, current, onPick, className = '') => {
        const wrap = el('div', `segmented ${className}`.trim());
        options.forEach(([value, label]) => {
            const btn = el('button', `segment${value === current ? ' active' : ''}`, label);
            btn.type = 'button';
            btn.addEventListener('click', () => {
                if (value !== current) onPick(value);
            });
            wrap.appendChild(btn);
        });
        return wrap;
    };

    // ----- Live "LOCKED / OPEN" status for the Completionist camos -----
    // Worked out from the boxes already ticked. A locked camo can't be ticked (see lockedWhy below).
    const gunTypeOf = Object.fromEntries(gunTypeArray.flatMap(t => (weaponsByType[t] || []).map(g => [g, t])));
    const listGuns = (guns, max = 5) => guns.length > max
        ? `${guns.slice(0, max).join(', ')} +${guns.length - max} more`
        : guns.join(', ');

    // -> { open, text, detail?, note? } or null for camos without a gate
    // has(gun, key): what counts as ticked. SELECT and QUICK TICK also count the camos picked so far.
    const savedTick = (gun, key) => isChecked('track', gun, key);
    const getLockStatus = (gunName, camo, has = savedTick) => {
        const gate = camo.gate;
        if (!gate) return null;
        const tag = (open) => (open ? '✓ OPEN' : 'LOCKED');
        // Platinum and Harmonic Break: enough of the camo before it, and this weapon's own one too
        const withOwn = (own, enough, count, name) => ({
            open: own && enough,
            text: own ? `${tag(enough)} · ${count}` : [`LOCKED · needs this weapon's ${name}`, count && `${count}${enough ? ' ✓' : ''}`].filter(Boolean).join(' · ')
        });
        if (gate.kind === 'weapon') {
            // Counted apart, as the game does: "8/8 Military + 2/3 Special done"
            const counts = [['MILITARY', 'Military'], ['SPECIAL', 'Special']].map(([section, label]) => {
                const camos = getEntries('track', gunName).filter(e => e.camo.section === section);
                return { label, need: camos.length, done: camos.filter(e => has(gunName, e.key)).length };
            });
            const open = counts.every(c => c.done === c.need);
            return { open, text: `${tag(open)} · ${counts.map(c => `${c.done}/${c.need} ${c.label}`).join(' + ')} done` };
        }
        if (gate.kind === 'classGold') {
            const guns = weaponsByType[gunTypeOf[gunName]] || [];
            const golds = guns.filter(g => has(g, 'gold')).length;
            const own = has(gunName, 'gold');
            const justOwn = gate.need === 1; // Melee: the weapon's own Gold is all it takes
            const enough = justOwn || golds >= gate.need;
            const count = justOwn && !own ? '' : `${Math.min(golds, gate.need)}/${gate.need} ${gate.label} Golds`;
            const status = { ...withOwn(own, enough, count, 'Gold'), enough };
            if (!enough) {
                const missing = guns.filter(g => !has(g, 'gold'));
                status.detail = `Need ${gate.need - golds} more · no Gold yet: ${listGuns(missing)}`;
            }
            return status;
        }
        if (gate.kind === 'platinumTotal') {
            const n = allGuns.filter(g => has(g, 'platinum')).length;
            const count = `${Math.min(n, gate.need)}/${gate.need} Platinum camos (any weapon)`;
            return {
                ...withOwn(has(gunName, 'platinum'), n >= gate.need, count, 'Platinum'),
                note: 'Counts every weapon here, Season 1 guns included (not officially confirmed).'
            };
        }
        if (gate.kind === 'harmonicTotal') {
            // Automatic: this weapon's Harmonic Break + at least 33 Harmonic Breaks in total
            const n = countTrackChecked('harmonic');
            const own = isChecked('track', gunName, 'harmonic');
            const enough = n >= gate.need;
            const open = own && enough;
            let text = `✓ EARNED · ${n}/${gate.need} Harmonic Breaks + this weapon's`;
            if (!own && !enough) text = `LOCKED · ${n}/${gate.need} Harmonic Breaks, and this weapon's Harmonic Break`;
            else if (!own) text = `LOCKED · needs this weapon's Harmonic Break (${n}/${gate.need} ✓)`;
            else if (!enough) text = `LOCKED · ${n}/${gate.need} Harmonic Breaks (this weapon's counts)`;
            return { open, text, note: 'Automatic: no box to tick. Counts every weapon here, Season 1 guns included (not officially confirmed).' };
        }
        return null;
    };

    // ----- Prerequisites: a camo can't be ticked before what it needs is done -----
    //   Gold           - this weapon's 8 Military and 3 Special camos
    //   Platinum       - this weapon's Gold, and as many Golds in the class as it had weapons at launch
    //   Harmonic Break - this weapon's Platinum, and 33 Platinums on any weapons
    //   Military, Special, Prestige - the weapon level or prestige, once SET LEVEL says what it is
    //                    (no level set = not known, so the box stays open)
    // Only ticking is stopped: what's already ticked stays, and can be unticked.
    // -> '' when it's open, else the reason ("LOCKED · 6/8 Assault Rifle Golds")
    const camoOf = (mode, gunName, key) => getGunCamos(mode, gunName).find((c, i) => (c.id || String(i)) === key);
    const lockedWhy = (mode, gunName, camo, has = savedTick) => {
        if (!camo || camo.account) return '';
        if (!camo.gate && camo.levelUnsure) return '';
        const status = camo.gate ? getLockStatus(gunName, camo, has) : levelStatus(gunName, camo);
        return status && !status.open ? status.text : '';
    };
    // The { gun, key } picks that can be ticked together: each one's prerequisites must be ticked
    // already or be among the picks too (so a gun's 11 camos and its Gold can go in one go).
    const PREREQ_STEP = { gold: 1, platinum: 2, harmonic: 3 };
    const allowedPicks = (mode, picks) => {
        const step = (p) => (mode === 'track' && PREREQ_STEP[p.key]) || 0;
        const got = new Set();
        const has = (gun, key) => got.has(`${gun}|${key}`) || savedTick(gun, key);
        return [...picks].sort((a, b) => step(a) - step(b)).filter(({ gun, key }) => {
            if (lockedWhy(mode, gun, camoOf(mode, gun, key), has)) return false;
            got.add(`${gun}|${key}`);
            return true;
        });
    };

    // "MILITARY 1–8 · PYROCLAST" for the ticked message
    const describeTicked = (names) => {
        const mil = names.filter(n => n.startsWith('MILITARY ')).map(n => n.replace('MILITARY ', ''));
        const others = names.filter(n => !n.startsWith('MILITARY '));
        const parts = [];
        if (mil.length === 8) parts.push('MILITARY 1–8');
        else if (mil.length) parts.push(`MILITARY ${mil.join(', ')}`);
        return [...parts, ...others].join(' · ');
    };

    // Applies a level change, redraws the page and says what was ticked.
    const applyLevelEntry = (gunName, entry) => {
        const ticked = setLevelEntry(gunName, entry);
        const onNext = state.ui.mode === NEXT_MODE; // the NEXT page has SET LEVEL too
        if (onNext) render({ keepScroll: true });
        else {
            const scrollBefore = rightPanel.scrollTop;
            renderCamoPanel(gunName);
            rightPanel.scrollTop = scrollBefore;
            updateGunAndType(gunName);
        }
        if (ticked.length) {
            showToast({
                label: `✓ ${ticked.length} CAMO${ticked.length === 1 ? '' : 'S'} TICKED`,
                name: describeTicked(ticked),
                detail: `${gunName} · ${levelSummary(entry)}`
            });
        }
        const btn = onNext
            ? [...rightPanel.querySelectorAll('.next-set-level')].find(b => b.dataset.gun === gunName)
            : rightPanel.querySelector('.weapon-level-btn');
        if (btn) btn.focus({ preventScroll: onNext });
    };

    // =========================
    // TICK MANY AT ONCE: SELECT on one gun's page, QUICK TICK grid for every gun
    // =========================
    // Ticks every { gun, key } in one go and saves once. Never unticks, and leaves out any whose
    // prerequisites aren't done. Returns the ones that were new.
    const tickMany = (mode, picks) => {
        const added = [];
        allowedPicks(mode, picks).forEach(({ gun, key }) => {
            if (mode === 'track' && key === 'divergence') return; // automatic, nothing to tick
            if (!weaponLookup[gun] || isChecked(mode, gun, key)) return;
            if (!state.camos[mode]) state.camos[mode] = {};
            if (!state.camos[mode][gun]) state.camos[mode][gun] = {};
            state.camos[mode][gun][key] = true;
            added.push({ gun, key });
        });
        if (added.length) saveState();
        return added;
    };
    // The reverse (QUICK TICK's UNTICK mode): unticks every { gun, key } that is ticked, saves once.
    // Returns the ones that were removed.
    const untickMany = (mode, picks) => {
        const removed = [];
        picks.forEach(({ gun, key }) => {
            if (mode === 'track' && key === 'divergence') return; // automatic, nothing to untick
            if (!state.camos?.[mode]?.[gun]?.[key]) return;
            delete state.camos[mode][gun][key];
            removed.push({ gun, key });
        });
        if (removed.length) saveState();
        return removed;
    };
    // The camos you tick by hand (Divergence fills in by itself)
    const tickableEntries = (mode, gunName, view) => getEntries(mode, gunName, view).filter(e => !(mode === 'track' && e.camo.account));
    const camoNameOf = (mode, gunName, key) => (getEntries(mode, gunName).find(e => e.key === key) || {}).camo?.name || key;
    const ticksToast = (mode, added, verb = 'TICKED') => {
        const guns = [...new Set(added.map(a => a.gun))];
        showToast({
            label: `${verb === 'TICKED' ? '✓' : '✕'} ${added.length} CAMO${added.length === 1 ? '' : 'S'} ${verb}`,
            name: guns.length === 1 ? describeTicked(added.map(a => camoNameOf(mode, a.gun, a.key))) : `on ${guns.length} weapons`,
            detail: guns.length === 1 ? guns[0] : guns.slice(0, 4).join(' · ') + (guns.length > 4 ? ` +${guns.length - 4} more` : '')
        });
    };
    // Redraw the gun page where you were
    const rerenderCamoPanel = (gunName) => {
        const panelScroll = rightPanel.scrollTop;
        const pageScroll = window.scrollY;
        renderCamoPanel(gunName);
        rightPanel.scrollTop = panelScroll;
        window.scrollTo(0, pageScroll);
    };

    // SELECT mode on a gun page: tap the camos you've done, then TICK them together.
    // { gun, mode, picked: Set of camo keys } while it's on, else null. Not saved.
    let selectMode = null;
    const onSelectKey = (e) => {
        if (e.key !== 'Escape' || !selectMode || document.querySelector('dialog[open]')) return;
        e.preventDefault();
        const gun = selectMode.gun;
        endSelect();
        rerenderCamoPanel(gun);
    };
    const endSelect = () => {
        selectMode = null;
        document.removeEventListener('keydown', onSelectKey);
    };
    const startSelect = (gunName, mode) => {
        selectMode = { gun: gunName, mode, picked: new Set(), untick: false }; // untick: the reverse (UNTICK switch)
        document.addEventListener('keydown', onSelectKey);
        rerenderCamoPanel(gunName);
        const first = rightPanel.querySelector('.camo-row.pickable input');
        if (first) first.focus({ preventScroll: true });
    };
    const applySelect = () => {
        if (!selectMode) return;
        const { gun, mode, picked, untick } = selectMode;
        const picks = [...picked].map(key => ({ gun, key }));
        const changed = untick ? untickMany(mode, picks) : tickMany(mode, picks);
        endSelect();
        rerenderCamoPanel(gun);
        updateAllColors(); // Harmonic Break counts for every weapon
        if (changed.length) ticksToast(mode, changed, untick ? 'UNTICKED' : 'TICKED');
    };
    // SELECT: the ones of these camo keys you can pick now. UNTICK: the ticked ones. TICK: not ticked yet,
    // with their prerequisites ticked, picked, or among these keys too.
    const selectPickable = (mode, gunName, keys) => {
        const open = keys.filter(key => isChecked(mode, gunName, key) === selectMode.untick);
        if (selectMode.untick) return open;
        const ok = new Set(allowedPicks(mode, [...selectMode.picked, ...open].map(key => ({ gun: gunName, key }))).map(p => p.key));
        return open.filter(key => ok.has(key));
    };
    // Unpicking a camo also drops the picks that needed it (S3 unpicked: Gold goes too)
    const pruneSelect = () => {
        if (selectMode.untick) return;
        selectMode.picked = new Set(allowedPicks(selectMode.mode, [...selectMode.picked].map(key => ({ gun: selectMode.gun, key }))).map(p => p.key));
    };

    // The bar under the gun's header while SELECT is on. Returns { bar, update }.
    const buildSelectBar = (gunName, mode, view) => {
        const bar = el('div', 'select-bar');
        bar.setAttribute('role', 'region');
        bar.setAttribute('aria-label', 'Tick several camos');
        const info = el('p', 'select-bar-info');
        info.setAttribute('aria-live', 'polite');
        bar.appendChild(info);
        const btn = (text, cls, onClick, parent = bar) => {
            const b = el('button', cls, text);
            b.type = 'button';
            b.addEventListener('click', onClick);
            parent.appendChild(b);
            return b;
        };
        // TICK / UNTICK switch (same look as QUICK TICK's): switching drops the picks
        const untick = selectMode.untick;
        const modeSwitch = el('div', 'qt-mode select-mode');
        modeSwitch.setAttribute('role', 'group');
        modeSwitch.setAttribute('aria-label', 'Tick or untick');
        [['TICK', false, 'Pick camos you haven\'t ticked, then tick them'], ['UNTICK', true, 'Pick camos you ticked, then untick them']].forEach(([text, value, title]) => {
            const b = btn(text, `qt-mode-btn qt-mode-${text.toLowerCase()}${untick === value ? ' on' : ''}`, () => {
                if (selectMode.untick === value) return;
                selectMode.untick = value;
                selectMode.picked.clear(); // a pick means something else in the other mode
                rerenderCamoPanel(gunName);
                const again = rightPanel.querySelector(`.select-mode .qt-mode-${text.toLowerCase()}`);
                if (again) again.focus({ preventScroll: true });
            }, modeSwitch);
            b.title = title;
            b.setAttribute('aria-pressed', String(untick === value));
        });
        bar.insertBefore(modeSwitch, info);
        btn('PICK ALL', 'ghost-button select-all', () => {
            selectPickable(mode, gunName, tickableEntries(mode, gunName, view).map(e => e.key)).forEach(key => selectMode.picked.add(key));
            rerenderCamoPanel(gunName);
        });
        const clear = btn('CLEAR', 'ghost-button select-clear', () => {
            selectMode.picked.clear();
            rerenderCamoPanel(gunName);
        });
        btn('CANCEL', 'ghost-button select-cancel', () => {
            endSelect();
            rerenderCamoPanel(gunName);
        });
        const tick = btn('TICK', 'level-menu-save select-tick', applySelect);
        const update = () => {
            const n = selectMode ? selectMode.picked.size : 0;
            info.textContent = untick
                ? (n ? `${plural(n, 'camo')} picked to untick. Pick more, or UNTICK to take ${n === 1 ? 'it' : 'them'} off.`
                    : 'UNTICK: tap the ticked camos to take off, then UNTICK them together. Nothing changes until you do.')
                : (n ? `${plural(n, 'camo')} picked. Pick more, or TICK to save ${n === 1 ? 'it' : 'them'}.`
                    : "SELECT: tap the camos you've done, then TICK them together. Nothing is saved until you do.");
            const verb = untick ? 'UNTICK' : 'TICK';
            tick.textContent = n ? `${verb} ${n}` : verb;
            tick.disabled = !n;
            // CLEAR drops every pick, however many
            clear.disabled = !n;
        };
        update();
        return { bar, update };
    };

    // QUICK TICK: every gun down the side, the camos across the top. Pick single boxes, or whole
    // sets with their ☐ boxes: a group band (MILITARY / SPECIAL / COMPLETIONIST), a camo's column,
    // a class or a gun's row. Then TICK them all at once.
    const QUICK_SHORT = { gold: 'GOLD', platinum: 'PLAT', harmonic: 'HB' };
    const quickLabel = (camo, key) => QUICK_SHORT[key]
        || (camo.section === 'MILITARY' ? `M${camo.name.replace(/\D+/g, '')}`
            : camo.section === 'SPECIAL' ? `S${key.replace(/\D+/g, '')}`
                : camo.name.split(' ').pop());
    const openQuickTick = (mode) => {
        if (selectMode) endSelect();
        const picked = new Map(); // "gun|key" -> { gun, key }
        const pid = (gun, key) => `${gun}|${key}`;
        let typeFilter = -1; // -1 = every class
        const cols = tickableEntries(mode, allGuns[0]).map(({ camo, key }) => ({
            key,
            section: camo.section || '',
            mil: camo.section === 'MILITARY' ? Number(camo.name.replace(/\D+/g, '')) || 0 : 0,
            label: quickLabel(camo, key),
            title: camo.section === 'SPECIAL' ? `SPECIAL ${key.replace(/\D+/g, '')}: each gun has its own (hover a box for its name)` : camo.name
        }));
        // Columns side by side with the same section form a group band (MILITARY, SPECIAL, COMPLETIONIST)
        const groups = [];
        cols.forEach(c => {
            const last = groups[groups.length - 1];
            if (last && last.section === c.section) last.cols.push(c);
            else groups.push({ section: c.section, cols: [c] });
        });
        const showBands = groups.some(g => g.section);
        const milCols = cols.filter(c => c.mil).sort((a, b) => a.mil - b.mil);

        // TICK picks camos you haven't ticked; UNTICK (the reverse) picks ticked ones to take off.
        // Every way of picking works the same in both. Switching drops the picks. Always opens on TICK.
        let untick = false;
        const visibleGuns = () => gunsArray.flatMap((guns, t) => (typeFilter < 0 || typeFilter === t ? guns : []));
        // Every box once: "gun|key" -> { ticked, name }. Nothing is saved while the dialog is open, so this
        // stays right, and dragging can look boxes up fast.
        const boxes = new Map();
        allGuns.forEach(gun => getEntries(mode, gun).forEach(({ camo, key }) => {
            // levelLocked: its weapon level isn't reached, whatever you pick (gates like Gold's can open as you pick)
            boxes.set(pid(gun, key), { ticked: isChecked(mode, gun, key), name: camo.name, camo, levelLocked: camo.gate ? '' : lockedWhy(mode, gun, camo) });
        }));
        const hasCamo = (gun, key) => boxes.has(pid(gun, key));
        const isTicked = (gun, key) => Boolean((boxes.get(pid(gun, key)) || {}).ticked);
        // A box you may pick: not ticked yet and its level reached (TICK), or ticked (UNTICK)
        const isOpen = (gun, key) => hasCamo(gun, key) && isTicked(gun, key) === untick && (untick || !boxes.get(pid(gun, key)).levelLocked);
        // TICK: why a box can't be picked yet ('' = it can). The picks so far count as ticked, so picking a
        // gun's 8 Military and 3 Special camos opens its Gold.
        const hasOrPicked = (gun, key) => picked.has(pid(gun, key)) || isTicked(gun, key);
        const whyLocked = (gun, key) => {
            const b = boxes.get(pid(gun, key));
            if (!b || b.ticked) return '';
            return b.levelLocked || (b.camo.gate ? lockedWhy(mode, gun, b.camo, hasOrPicked) : '');
        };
        // The boxes of a set you can pick together: their prerequisites ticked, picked, or in the set too
        const reach = (pairs) => {
            const open = pairs.filter(([g, k]) => isOpen(g, k));
            if (untick || !open.length) return open;
            const ok = new Set(allowedPicks(mode, [...picked.values(), ...open.map(([gun, key]) => ({ gun, key }))]).map(p => pid(p.gun, p.key)));
            return open.filter(([g, k]) => ok.has(pid(g, k)));
        };
        // Drops picks whose prerequisites aren't there (a drag over a locked box; S3 unpicked after Gold)
        const prune = () => {
            if (untick) return;
            const ok = allowedPicks(mode, [...picked.values()]);
            if (ok.length !== picked.size) setPicks(new Map(ok.map(p => [pid(p.gun, p.key), p])));
        };
        const setPick = (gun, key, on) => {
            if (on) picked.set(pid(gun, key), { gun, key });
            else picked.delete(pid(gun, key));
        };
        // UNDO: every change to the picks remembers what was picked before it (and the mode, as switching
        // TICK / UNTICK drops the picks). act() runs a change and redraws; a change that did nothing isn't kept.
        const history = [];
        const samePicks = (a, b) => a.size === b.size && [...a.keys()].every(k => b.has(k));
        const setPicks = (picks) => { picked.clear(); picks.forEach((v, k) => picked.set(k, v)); };
        const remember = (before, wasUntick = untick) => {
            if (!samePicks(before, picked)) history.push({ picks: before, untick: wasUntick });
        };
        const act = (change) => {
            const before = new Map(picked);
            change();
            prune();
            remember(before);
            drawGrid();
        };
        const undo = () => {
            const last = history.pop();
            if (!last) return;
            setPicks(last.picks);
            if (untick !== last.untick) { untick = last.untick; drawMode(); }
            drawGrid();
        };
        // Military in order (an option, saved). TICK: picking M5 also picks M1-M4, unpicking M3 also
        // unpicks M4-M8. UNTICK, the other way round: picking M3 also picks M4-M8 (you can't keep M4
        // without M3), unpicking M5 also unpicks M1-M4.
        const followMilitary = (gun, key, on) => {
            const c = cols.find(x => x.key === key);
            if (!c || !c.mil || !state.ui.qtMilitaryInOrder) return;
            milCols.forEach(m => {
                if (!isOpen(gun, m.key)) return;
                const below = m.mil < c.mil, above = m.mil > c.mil;
                if (on && (untick ? above : below)) setPick(gun, m.key, true);
                if (!on && (untick ? below : above)) setPick(gun, m.key, false);
            });
        };
        // 'none' | 'some' | 'all' picked of the boxes you can pick; 'locked' when the ones left need other
        // camos or levels first; 'done' when nothing is left to pick
        const pickState = (pairs) => {
            const open = reach(pairs);
            if (!open.length) return !untick && pairs.some(([g, k]) => hasCamo(g, k) && !isTicked(g, k)) ? 'locked' : 'done';
            const n = open.filter(([g, k]) => picked.has(pid(g, k))).length;
            return n === 0 ? 'none' : n === open.length ? 'all' : 'some';
        };
        // Pick every open box in the list, or unpick them all if they're all picked already
        const toggleGroup = (pairs) => {
            const open = reach(pairs);
            const on = !(open.length && open.every(([g, k]) => picked.has(pid(g, k))));
            act(() => {
                open.forEach(([g, k]) => setPick(g, k, on));
                if (on) open.forEach(([g, k]) => followMilitary(g, k, true));
            });
        };
        const shownPairs = () => visibleGuns().flatMap(g => cols.map(c => [g, c.key]));
        const box = (st) => {
            // (UNTICK: a set with nothing ticked shows an empty faint box)
            const b = el('span', `qt-box ${st}`, st === 'all' || (st === 'done' && !untick) ? '✓' : st === 'some' ? '–' : '');
            b.setAttribute('aria-hidden', 'true');
            return b;
        };
        const stateWords = { none: 'none picked', some: 'some picked', all: 'all picked', locked: 'locked: needs other camos or weapon levels first', done: 'all ticked already' };
        const untickWords = { ...stateWords, done: 'nothing ticked to untick' };
        // A button that picks a whole set (a group, a column, a class or a gun's row)
        const setButton = (cls, text, title, pairs, extra = {}) => {
            const st = pickState(pairs);
            const b = el('button', `${cls} qt-set ${st}`);
            b.type = 'button';
            b.appendChild(box(st));
            b.appendChild(el('span', 'qt-set-label', text));
            b.title = `${title} (${(untick ? untickWords : stateWords)[st]})`;
            b.setAttribute('aria-label', b.title);
            if (st === 'done' || st === 'locked') b.disabled = true;
            else b.setAttribute('aria-pressed', st === 'all' ? 'true' : st === 'some' ? 'mixed' : 'false');
            Object.entries(extra).forEach(([k, v]) => { b.dataset[k] = v; });
            b.addEventListener('click', () => toggleGroup(pairs));
            return b;
        };

        const dialog = el('dialog', 'quick-tick');
        dialog.setAttribute('aria-label', 'Quick tick: many camos on many guns');
        const top = el('div', 'qt-top');
        const titleRow = el('div', 'qt-title-row');
        titleRow.appendChild(el('h3', 'level-menu-title', 'QUICK TICK'));
        // TICK / UNTICK switch
        const modeSwitch = el('div', 'qt-mode');
        modeSwitch.setAttribute('role', 'group');
        modeSwitch.setAttribute('aria-label', 'Tick or untick');
        const modeBtns = [['TICK', false, 'Pick camos you haven\'t ticked, then tick them'], ['UNTICK', true, 'Pick camos you ticked, then untick them']].map(([text, value, title]) => {
            const b = el('button', `qt-mode-btn qt-mode-${text.toLowerCase()}`, text);
            b.type = 'button';
            b.title = title;
            b.addEventListener('click', () => {
                if (untick === value) return;
                const before = new Map(picked);
                untick = value;
                picked.clear(); // a pick means something else in the other mode
                remember(before, !value);
                drawMode();
                drawGrid();
            });
            modeSwitch.appendChild(b);
            return [b, value];
        });
        titleRow.appendChild(modeSwitch);
        top.appendChild(titleRow);
        const sub = el('p', 'qt-sub');
        top.appendChild(sub);
        dialog.appendChild(top);

        const chips = el('div', 'qt-chips');
        dialog.appendChild(chips);
        const optText = el('span');
        if (milCols.length) {
            const opt = el('label', 'qt-option');
            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.className = 'qt-military-order';
            cb.checked = state.ui.qtMilitaryInOrder;
            cb.addEventListener('change', () => {
                state.ui.qtMilitaryInOrder = cb.checked;
                saveState();
            });
            opt.appendChild(cb);
            opt.appendChild(optText);
            dialog.appendChild(opt);
        }
        const scroll = el('div', 'qt-scroll');
        dialog.appendChild(scroll);
        const foot = el('div', 'qt-foot');
        const count = el('p', 'qt-count');
        count.setAttribute('aria-live', 'polite');
        foot.appendChild(count);
        const footBtn = (text, cls, onClick) => {
            const b = el('button', cls, text);
            b.type = 'button';
            b.addEventListener('click', onClick);
            foot.appendChild(b);
            return b;
        };
        const pickAll = footBtn('', 'ghost-button qt-all', () => toggleGroup(shownPairs()));
        const undoBtn = footBtn('UNDO', 'ghost-button qt-undo', undo);
        const clear = footBtn('CLEAR', 'ghost-button qt-clear', () => act(() => picked.clear()));
        footBtn('CANCEL', 'ghost-button qt-cancel', () => dialog.close());
        // TICK n saves the picks; in UNTICK mode the same button reads UNTICK n and takes them off
        const tick = footBtn('TICK', 'level-menu-save qt-tick', () => {
            const picks = [...picked.values()];
            const changed = untick ? untickMany(mode, picks) : tickMany(mode, picks);
            dialog.close();
            render({ keepScroll: true });
            if (changed.length) ticksToast(mode, changed, untick ? 'UNTICKED' : 'TICKED');
        });
        dialog.appendChild(foot);

        const updateFoot = () => {
            const n = picked.size;
            const guns = new Set([...picked.values()].map(p => p.gun)).size;
            const verb = untick ? 'UNTICK' : 'TICK';
            count.textContent = n ? `${plural(n, 'camo')} picked ${untick ? 'to untick ' : ''}on ${plural(guns, 'weapon')}` : 'Nothing picked yet';
            tick.textContent = n ? `${verb} ${n}` : verb;
            tick.disabled = !n;
            // CLEAR drops every pick, however many: one, some, or everything
            clear.disabled = !n;
            clear.title = n ? `Drop all ${plural(n, 'pick')} (nothing is saved)` : 'Nothing picked';
            undoBtn.disabled = !history.length;
            undoBtn.title = history.length ? 'Undo the last pick (Ctrl+Z)' : 'Nothing to undo';
            // PICK ALL SHOWN: every open box the class filter leaves in the grid
            const st = pickState(shownPairs());
            const where = typeFilter < 0 ? 'every weapon' : gunTypeArray[typeFilter];
            pickAll.innerHTML = '';
            pickAll.appendChild(box(st));
            pickAll.appendChild(el('span', null, st === 'all' ? 'UNPICK ALL SHOWN' : 'PICK ALL SHOWN'));
            pickAll.disabled = st === 'done' || st === 'locked';
            pickAll.title = `${st === 'all' ? 'Unpick' : 'Pick'} every ${untick ? 'ticked camo' : "camo you haven't ticked"} on ${where} (${(untick ? untickWords : stateWords)[st]})`;
            pickAll.setAttribute('aria-label', pickAll.title);
        };
        // The words that change with TICK / UNTICK
        const drawMode = () => {
            modeBtns.forEach(([b, value]) => {
                b.classList.toggle('on', untick === value);
                b.setAttribute('aria-pressed', String(untick === value));
            });
            dialog.classList.toggle('untick', untick);
            const sets = `${showBands ? 'a group at the top (MILITARY, SPECIAL, COMPLETIONIST), ' : ''}a camo's column, a class or a gun's row`;
            sub.textContent = untick
                ? `${modeLabels[mode] || mode}, UNTICK: pick the ticked camos to take off: single boxes, drag across boxes for a block (touch screen: hold a box, then drag), or a ☐ for a whole set: ${sets}. Do it again to unpick. Then UNTICK takes them all off at once. Empty boxes aren't ticked, so there's nothing to untick.`
                : `${modeLabels[mode] || mode}: tap single boxes, drag across boxes to pick a block (touch screen: hold a box, then drag), or use a ☐ to pick a whole set: ${sets}. Do it again to unpick. Then TICK saves them all at once. Faint ✓ = already ticked. Padlock = locked: pick or tick what it needs first (hover it to see what).`;
            optText.textContent = untick
                ? 'Military in order: picking M3 to untick also picks M4–M8 (unpicking M5 unpicks M1–M4)'
                : 'Military in order: picking M5 also picks M1–M4 (unpicking M3 unpicks M4–M8)';
        };

        const drawChips = () => {
            chips.innerHTML = '';
            [[-1, 'ALL'], ...gunTypeArray.map((t, i) => [i, t])].forEach(([i, name]) => {
                const b = el('button', `qt-chip${typeFilter === i ? ' on' : ''}`, name);
                b.type = 'button';
                b.setAttribute('aria-pressed', String(typeFilter === i));
                b.addEventListener('click', () => { typeFilter = i; drawChips(); drawGrid(); });
                chips.appendChild(b);
            });
        };
        // The two header rows stay pinned while the grid scrolls: the second sits under the first
        const pinHeader = () => {
            const band = scroll.querySelector('.qt-bandrow');
            const h = band ? band.getBoundingClientRect().height : 0;
            scroll.querySelectorAll('.qt-colrow th').forEach(th => { th.style.top = `${h}px`; });
        };
        // One box's look and words, from what's ticked and picked. TICK: ticked boxes are done (faint ✓).
        // UNTICK: they're the ones you pick (✓, ✕ once picked); boxes not ticked can't be picked (empty, faint).
        const dressCell = ({ td, b, gun, key }) => {
            const ticked = isTicked(gun, key), on = picked.has(pid(gun, key));
            const why = untick ? '' : whyLocked(gun, key), closed = !isOpen(gun, key) || Boolean(why);
            b.className = untick
                ? `qt-cell${closed ? ' off' : ' ticked'}${on ? ' picked' : ''}`
                : `qt-cell${ticked ? ' done' : why ? ' locked' : ''}${on ? ' picked' : ''}`;
            b.textContent = untick ? (on ? '✕' : ticked ? '✓' : '') : (ticked || on ? '✓' : '');
            td.title = `${gun} · ${boxes.get(pid(gun, key)).name}${untick ? (ticked ? (on ? ' (will be unticked)' : ' (ticked)') : ' (not ticked)') : ticked ? ' (already ticked)' : why ? ` (${why})` : ''}`;
            b.title = td.title;
            b.setAttribute('aria-label', td.title);
            b.disabled = closed;
            if (closed) b.removeAttribute('aria-pressed');
            else b.setAttribute('aria-pressed', String(on));
        };
        let cells = [];   // the boxes on screen: { td, b, gun, key }
        let gunRows = []; // the gun rows on screen, top to bottom: { gun, tr }
        const drawGrid = () => {
            cells = [];
            gunRows = [];
            const { scrollLeft, scrollTop } = scroll;
            const focused = document.activeElement && scroll.contains(document.activeElement) ? document.activeElement.dataset.qt : null;
            scroll.innerHTML = '';
            const guns = visibleGuns();
            const table = el('table', 'qt-grid');
            const thead = el('thead');
            if (showBands) {
                const band = el('tr', 'qt-bandrow');
                band.appendChild(el('th', 'qt-corner'));
                groups.forEach(g => {
                    const th = el('th', 'qt-bandhead');
                    th.colSpan = g.cols.length;
                    if (g.section) {
                        th.appendChild(setButton('qt-band', g.section, untick ? `Pick every ticked ${g.section} camo on the guns shown, to untick` : `Pick every ${g.section} camo for the guns shown`,
                            guns.flatMap(gun => g.cols.map(c => [gun, c.key])), { qt: `band:${g.section}` }));
                    }
                    band.appendChild(th);
                });
                thead.appendChild(band);
            }
            const head = el('tr', 'qt-colrow');
            head.appendChild(el('th', 'qt-corner', 'WEAPON'));
            cols.forEach((c, i) => {
                const th = el('th', `qt-colhead${showBands && i && cols[i - 1].section !== c.section ? ' qt-split' : ''}`);
                th.appendChild(setButton('qt-col', c.label, `${c.title}: ${untick ? 'pick it to untick on every gun shown that has it' : 'pick it on every gun shown'}`, guns.map(g => [g, c.key]), { qt: `col:${c.key}` }));
                head.appendChild(th);
            });
            thead.appendChild(head);
            table.appendChild(thead);

            const tbody = el('tbody');
            gunsArray.forEach((classGuns, t) => {
                if (typeFilter >= 0 && typeFilter !== t) return;
                const typeRow = el('tr', 'qt-type');
                const th = el('th');
                th.colSpan = cols.length + 1;
                th.appendChild(setButton('qt-class', gunTypeArray[t], untick ? `Pick every ticked camo on every gun in ${gunTypeArray[t]}, to untick` : `Pick every camo you haven't ticked on every gun in ${gunTypeArray[t]}`,
                    classGuns.flatMap(g => cols.map(c => [g, c.key])), { qt: `class:${t}` }));
                typeRow.appendChild(th);
                tbody.appendChild(typeRow);
                classGuns.forEach(gun => {
                    const tr = el('tr');
                    tr.dataset.gun = gun;
                    gunRows.push({ gun, tr });
                    const gh = el('th', 'qt-gunhead');
                    gh.appendChild(setButton('qt-gun', gun, untick ? `Pick every ticked camo on the ${gun}, to untick` : `Pick every camo you haven't ticked on the ${gun}`, cols.map(c => [gun, c.key]), { qt: `gun:${gun}` }));
                    tr.appendChild(gh);
                    cols.forEach((c, i) => {
                        const td = el('td', showBands && i && cols[i - 1].section !== c.section ? 'qt-split' : null);
                        if (hasCamo(gun, c.key)) {
                            const b = el('button');
                            b.type = 'button';
                            b.dataset.key = c.key;
                            b.dataset.qt = `cell:${gun}|${c.key}`;
                            const cell = { td, b, gun, key: c.key };
                            dressCell(cell);
                            cells.push(cell);
                            b.addEventListener('click', () => act(() => {
                                const now = !picked.has(pid(gun, c.key));
                                setPick(gun, c.key, now);
                                followMilitary(gun, c.key, now);
                            }));
                            td.appendChild(b);
                        }
                        tr.appendChild(td);
                    });
                    tbody.appendChild(tr);
                });
            });
            table.appendChild(tbody);
            scroll.appendChild(table);
            scroll.scrollLeft = scrollLeft;
            scroll.scrollTop = scrollTop;
            pinHeader();
            if (focused) {
                const again = [...scroll.querySelectorAll('[data-qt]')].find(n => n.dataset.qt === focused);
                if (again && !again.disabled) again.focus({ preventScroll: true });
            }
            updateFoot();
        };

        // ---- Drag across boxes to pick a block, like cells in a spreadsheet ----
        // The box you start on decides: picked -> the drag unpicks, anything else -> it picks. The block runs
        // from that box to the one under the pointer, worked out again from the picks before the drag each
        // time, so dragging back shrinks it. Mouse: press and move to another box. Touch: hold a box first
        // (a plain swipe still scrolls the grid). Esc drops the drag. At an edge the grid scrolls along.
        const HOLD_MS = 350, HOLD_SLIP = 10, EDGE = 24;
        let drag = null;
        let quiet = false; // swallow the click that follows a drag
        const clampTo = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
        // The part of the grid that shows boxes: under the pinned header, right of the pinned gun names
        const boxArea = () => {
            const r = scroll.getBoundingClientRect();
            const head = scroll.querySelector('.qt-colrow th').getBoundingClientRect();
            return { left: head.right, top: head.bottom, right: r.left + scroll.clientWidth, bottom: r.top + scroll.clientHeight };
        };
        // The row and column nearest a point (class headings and the space outside count as their nearest box)
        const nearest = (els, v, lo, hi) => {
            let best = 0, gap = Infinity;
            els.forEach((n, i) => {
                const r = n.getBoundingClientRect();
                const d = v < r[lo] ? r[lo] - v : v > r[hi] ? v - r[hi] : 0;
                if (d < gap) { gap = d; best = i; }
            });
            return best;
        };
        const spotAt = (x, y) => {
            const a = boxArea();
            return {
                r: nearest(gunRows.map(g => g.tr), clampTo(y, a.top + 1, a.bottom - 1), 'top', 'bottom'),
                c: nearest([...scroll.querySelectorAll('.qt-colhead')], clampTo(x, a.left + 1, a.right - 1), 'left', 'right')
            };
        };
        const paintBlock = (r, c) => {
            if (drag.r === r && drag.c === c) return;
            drag.r = r;
            drag.c = c;
            setPicks(drag.before);
            for (let i = Math.min(r, drag.r0); i <= Math.max(r, drag.r0); i++) {
                for (let j = Math.min(c, drag.c0); j <= Math.max(c, drag.c0); j++) {
                    const { gun } = gunRows[i], { key } = cols[j];
                    if (!isOpen(gun, key)) continue;
                    setPick(gun, key, drag.on);
                    followMilitary(gun, key, drag.on);
                }
            }
            prune();
            cells.forEach(dressCell); // the same buttons, new looks: a redraw would end a touch drag
            updateFoot();
        };
        // Scrolls while the pointer is held at an edge, but only the way it was dragged
        const edgeScroll = () => {
            if (!drag || !drag.active) return;
            const a = boxArea();
            const push = (v, from, lo, hi) => (v > hi - EDGE && v > from + EDGE ? Math.min(14, (v - hi + EDGE) / 3)
                : v < lo + EDGE && v < from - EDGE ? -Math.min(14, (lo + EDGE - v) / 3) : 0);
            const { scrollLeft, scrollTop } = scroll;
            scroll.scrollBy(push(drag.x, drag.x0, a.left, a.right), push(drag.y, drag.y0, a.top, a.bottom));
            if (scroll.scrollLeft !== scrollLeft || scroll.scrollTop !== scrollTop) {
                const at = spotAt(drag.x, drag.y);
                paintBlock(at.r, at.c);
            }
            drag.frame = requestAnimationFrame(edgeScroll);
        };
        const startDrag = () => {
            drag.active = true;
            drag.before = new Map(picked);
            drag.on = !picked.has(pid(gunRows[drag.r0].gun, cols[drag.c0].key));
            dialog.classList.add('dragging');
            if (!drag.touch) scroll.setPointerCapture(drag.id); // keeps following outside the dialog
            else if (navigator.vibrate) navigator.vibrate(15);
            drag.frame = requestAnimationFrame(edgeScroll);
        };
        const endDrag = (keep) => {
            const d = drag;
            drag = null;
            if (!d) return;
            clearTimeout(d.timer);
            cancelAnimationFrame(d.frame);
            if (!d.active) return;
            dialog.classList.remove('dragging');
            if (keep) remember(d.before);
            else setPicks(d.before);
            quiet = true;
            setTimeout(() => { quiet = false; }, d.touch ? 400 : 0);
            drawGrid();
        };
        scroll.addEventListener('pointerdown', (e) => {
            if (drag) return;
            const td = e.target.closest('td');
            const cell = td && e.isPrimary && e.button === 0 && cells.find(c => c.td === td);
            if (!cell) return;
            const touch = e.pointerType !== 'mouse';
            drag = {
                id: e.pointerId, touch, active: false, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY,
                r0: gunRows.findIndex(g => g.gun === cell.gun), c0: cols.findIndex(c => c.key === cell.key)
            };
            if (touch) drag.timer = setTimeout(() => { startDrag(); paintBlock(drag.r0, drag.c0); }, HOLD_MS);
        });
        scroll.addEventListener('pointermove', (e) => {
            if (!drag || e.pointerId !== drag.id) return;
            drag.x = e.clientX;
            drag.y = e.clientY;
            if (!drag.active) {
                if (drag.touch) { // moved before the hold was up: it's a scroll
                    if (Math.hypot(drag.x - drag.x0, drag.y - drag.y0) > HOLD_SLIP) endDrag(false);
                    return;
                }
                if (!(e.buttons & 1)) { endDrag(false); return; } // let go outside the grid
            }
            const at = spotAt(drag.x, drag.y);
            if (!drag.active) {
                if (at.r === drag.r0 && at.c === drag.c0) return; // still on the first box: a click
                startDrag();
            }
            paintBlock(at.r, at.c);
        });
        scroll.addEventListener('pointerup', (e) => { if (drag && e.pointerId === drag.id) endDrag(true); });
        scroll.addEventListener('pointercancel', (e) => { if (drag && e.pointerId === drag.id) endDrag(false); });
        scroll.addEventListener('touchmove', (e) => { if (drag && drag.active) e.preventDefault(); }, { passive: false });
        scroll.addEventListener('contextmenu', (e) => { if (drag && drag.touch) e.preventDefault(); });
        scroll.addEventListener('click', (e) => {
            if (!quiet) return;
            quiet = false;
            e.stopPropagation();
            e.preventDefault();
        }, true);
        // On the page, not the dialog: redrawing a tapped class filter takes the focus out of the dialog
        const onKey = (e) => {
            if (e.key === 'Escape' && drag && drag.active) {
                e.preventDefault(); // Esc drops the drag, not the whole dialog
                endDrag(false);
            } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z' && !drag) {
                e.preventDefault();
                undo();
            }
        };
        document.addEventListener('keydown', onKey);

        drawChips();
        drawMode();
        dialog.addEventListener('close', () => { document.removeEventListener('keydown', onKey); endDrag(false); dialog.remove(); });
        document.body.appendChild(dialog);
        dialog.showModal();
        drawGrid();
        const firstChip = chips.querySelector('.qt-chip');
        if (firstChip) firstChip.focus();
    };

    // The SET LEVEL menu: asks whether the gun is prestiged, then its level.
    const openLevelMenu = (gunName) => {
        const current = getLevelEntry(gunName);
        let stage = current ? current.stage : 0;

        const dialog = el('dialog', 'level-menu');
        dialog.setAttribute('aria-label', `${gunName} weapon level`);
        const form = el('form', 'level-menu-form');
        form.noValidate = true;
        form.appendChild(el('h3', 'level-menu-title', gunName));
        form.appendChild(el('p', 'level-menu-sub', "Camos you've reached get ticked for you. Nothing is ever unticked."));

        form.appendChild(el('p', 'level-menu-q', 'Have you prestiged this gun?'));
        const stageHolder = el('div', 'level-menu-stages');
        form.appendChild(stageHolder);

        const field = el('label', 'level-menu-field');
        const fieldName = el('span', 'level-menu-label');
        const input = document.createElement('input');
        input.type = 'number';
        input.min = '1';
        input.inputMode = 'numeric';
        input.className = 'level-menu-input';
        input.value = current ? current.level : '';
        field.appendChild(fieldName);
        field.appendChild(input);
        form.appendChild(field);
        const help = el('p', 'level-menu-help');
        form.appendChild(help);
        const error = el('p', 'level-menu-error');
        error.setAttribute('role', 'alert');
        error.hidden = true;
        form.appendChild(error);

        const showStage = () => {
            stageHolder.innerHTML = '';
            stageHolder.appendChild(buildSegmented(PRESTIGE_STAGES.map((s, i) => [i, s.label]), stage, (picked) => {
                stage = picked;
                showStage();
                input.focus();
            }, 'level-stage-toggle'));
            const s = PRESTIGE_STAGES[stage];
            fieldName.textContent = s.levelLabel;
            input.max = String(s.max);
            input.placeholder = `1–${s.max}`;
            help.textContent = stage === 1 || stage === 2
                ? `${s.help} Every Military camo counts as done once a gun is prestiged.`
                : s.help;
            error.hidden = true;
        };
        showStage();

        const actions = el('div', 'level-menu-actions');
        if (current) {
            const clear = el('button', 'ghost-button level-menu-clear', 'CLEAR');
            clear.type = 'button';
            clear.title = 'Forget this level (your ticks stay)';
            clear.addEventListener('click', () => {
                dialog.close();
                applyLevelEntry(gunName, null);
            });
            actions.appendChild(clear);
        }
        const cancel = el('button', 'ghost-button level-menu-cancel', 'CANCEL');
        cancel.type = 'button';
        cancel.addEventListener('click', () => dialog.close());
        const save = el('button', 'level-menu-save', 'SAVE');
        save.type = 'submit';
        actions.appendChild(cancel);
        actions.appendChild(save);
        form.appendChild(actions);

        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const max = PRESTIGE_STAGES[stage].max;
            const level = Math.floor(Number(input.value));
            if (!input.value.trim() || !(level >= 1 && level <= max)) {
                const master = PRESTIGE_STAGES[2];
                error.textContent = `Enter a level from 1 to ${max}.`
                    + (level > max && level <= master.max ? ` Above that, pick ${master.label}.` : '');
                error.hidden = false;
                input.focus();
                return;
            }
            dialog.close();
            applyLevelEntry(gunName, { stage, level });
        });

        dialog.appendChild(form);
        dialog.addEventListener('close', () => dialog.remove());
        document.body.appendChild(dialog);
        dialog.showModal();
        input.focus();
        input.select();
    };

    // WEAPON LEVEL bar at the top of the Camo Track and Prestige tabs (pinned with the header):
    // one row with the level, what's next, and the SET LEVEL button
    const buildWeaponLevelCard = (gunName, tools = []) => {
        const entry = getLevelEntry(gunName);
        const box = el('div', 'weapon-level');
        const top = el('div', 'weapon-level-top');
        top.appendChild(el('span', 'weapon-level-title', 'WEAPON LEVEL'));
        top.appendChild(el('span', `weapon-level-value${entry ? '' : ' unset'}`, entry ? levelSummary(entry) : 'Not set'));
        top.appendChild(el('p', 'weapon-level-hint', weaponLevelHint(gunName)));
        const btn = el('button', 'weapon-level-btn', 'SET LEVEL');
        btn.type = 'button';
        btn.setAttribute('aria-haspopup', 'dialog');
        btn.addEventListener('click', () => openLevelMenu(gunName));
        tools.forEach(t => top.appendChild(t)); // SELECT and QUICK TICK
        top.appendChild(btn);
        box.appendChild(top);
        return box;
    };


    // ALL view: one line per challenge, modes with the same text grouped ("MP · DMZ · WZ")
    const buildModeChallenges = (camo) => {
        const groups = [];
        (camo.modes || trackViewKeys).forEach(m => {
            const text = getChallenge(camo, m);
            if (!text) return;
            const same = groups.find(g => g.text === text);
            if (same) same.modes.push(m);
            else groups.push({ text, modes: [m] });
        });
        if (!groups.length) return null;
        const wrap = el('div', 'camo-modes');
        groups.forEach(g => {
            const line = el('p', 'camo-challenge camo-mode-line');
            line.appendChild(el('span', 'camo-mode-label', g.modes.map(m => trackModeShort[m] || m.toUpperCase()).join(' · ')));
            line.appendChild(el('span', 'camo-mode-text', g.text));
            wrap.appendChild(line);
        });
        return wrap;
    };

    const renderCamoPanel = (gunName) => {
        rightPanel.innerHTML = '';
        const mode = state.ui.mode;

        if (!gunName) {
            rightPanel.appendChild(el('p', 'placeholder-text', 'Select a weapon on the left to see its camos.'));
            return;
        }

        const isTrack = mode === 'track';
        const view = isTrack ? getTrackView() : null;
        const entries = getEntries(mode, gunName, view);
        // SELECT mode belongs to one gun and tab: going anywhere else ends it
        if (selectMode && (selectMode.gun !== gunName || selectMode.mode !== mode)) endSelect();
        const sel = selectMode;

        // camo-header: the whole header (gun name + MP / DMZ / WARZONE, subtitle, shared hint,
        // WEAPON LEVEL bar) stays pinned to the top while you scroll the camos (styles.css)
        const header = el('div', 'right-panel-header camo-header');
        const titleRow = el('div', 'title-row');
        titleRow.appendChild(el('h2', null, gunName));
        const tierPill = el('span', 'tier-pill');
        titleRow.appendChild(tierPill);

        // MP / DMZ / WARZONE toggle on the camo track (one setting for every gun)
        if (isTrack) {
            const toggle = buildSegmented(
                [[TRACK_ALL, 'ALL'], ...trackViewKeys.map(k => [k, trackViews[k]])],
                view,
                (picked) => {
                    // Keep your place: the panel scrolls on wide screens, the page on phones
                    const scrollBefore = rightPanel.scrollTop;
                    const pageScrollBefore = window.scrollY;
                    state.ui.trackMode = picked; // applies to every gun until changed back
                    saveState();
                    renderCamoPanel(gunName);
                    rightPanel.scrollTop = scrollBefore;
                    window.scrollTo(0, pageScrollBefore);
                },
                'view-toggle'
            );
            titleRow.appendChild(toggle);
        }
        header.appendChild(titleRow);

        const subtitle = !isTrack ? `${modeLabels[mode]} camos`
            : view === TRACK_ALL ? 'All modes: Multiplayer, DMZ and Warzone challenges side by side' : `${trackViews[view]} camo track`;
        header.appendChild(el('p', 'panel-subtitle', subtitle));
        // If every camo is shared, say it once instead of tagging every row
        const allShared = isTrack && getGunCamos(mode, gunName).every(c => (c.modes || []).length > 1);
        if (isTrack) {
            header.appendChild(el('p', 'panel-hint', allShared
                ? 'Every camo here is shared between Multiplayer, DMZ and Warzone: check it in any view and it counts in all of them.'
                : 'Camos marked "SHARED" count in every mode: check them in any view.'));
        }
        // Weapon level + prestige: on the Camo Track and the Prestige tab
        const showsLevel = isTrack || mode === 'prestige';
        let selectBar = null;
        if (showsLevel) {
            const tool = (text, cls, title, onClick) => {
                const b = el('button', `ghost-button tick-tool ${cls}`, text);
                b.type = 'button';
                b.title = title;
                b.addEventListener('click', onClick);
                return b;
            };
            const tools = [
                tool(sel ? 'SELECTING' : 'SELECT', 'select-btn', 'Tick or untick several camos on this gun at once', () => {
                    if (selectMode) { endSelect(); rerenderCamoPanel(gunName); } else startSelect(gunName, mode);
                }),
                tool('QUICK TICK', 'quick-tick-btn', 'Tick or untick camos on many guns at once', () => openQuickTick(mode))
            ];
            tools[0].setAttribute('aria-pressed', String(Boolean(sel)));
            tools[1].setAttribute('aria-haspopup', 'dialog');
            header.appendChild(buildWeaponLevelCard(gunName, tools));
            if (sel) {
                selectBar = buildSelectBar(gunName, mode, view);
                header.appendChild(selectBar.bar);
            }
        }
        rightPanel.classList.toggle('selecting', Boolean(sel));
        rightPanel.classList.toggle('unticking', Boolean(sel && sel.untick));
        rightPanel.appendChild(header);

        const listEl = el('div', 'camo-list');
        let lastSection = null;
        const lockUpdaters = []; // refresh every lock line (and locked box) after any tick on this page
        // SELECT: the camos that can be picked one by one right now (the picks so far count as ticked)
        const selectHas = (gun, key) => savedTick(gun, key) || (gun === gunName && Boolean(sel) && sel.picked.has(key));
        const pickableKeys = () => entries.filter(({ camo, key }) => (sel.untick ? isChecked(mode, gunName, key)
            : !isChecked(mode, gunName, key) && !lockedWhy(mode, gunName, camo, isTrack ? selectHas : savedTick))).map(e => e.key);
        const pickableNow = new Set(sel ? pickableKeys() : []);
        const sectionPainters = []; // SELECT: the PICK ALL buttons on the section headings

        entries.forEach(({ camo, key }) => {
            if (camo.section && camo.section !== lastSection) {
                const heading = el('h3', 'camo-section', camo.section);
                // SELECT: pick (or unpick) every camo in this section that isn't ticked yet (UNTICK: that is ticked)
                const sectionOpen = sel ? selectPickable(mode, gunName, entries.filter(e => e.camo.section === camo.section
                    && !(isTrack && e.camo.account)).map(e => e.key)) : [];
                if (sectionOpen.length) {
                    const b = el('button', 'section-pick');
                    b.type = 'button';
                    b.dataset.section = camo.section;
                    const mark = el('span', 'qt-box');
                    const words = el('span');
                    b.appendChild(mark);
                    b.appendChild(words);
                    const section = camo.section;
                    const paint = () => {
                        const n = sectionOpen.filter(k => selectMode && selectMode.picked.has(k)).length;
                        const st = n === 0 ? 'none' : n === sectionOpen.length ? 'all' : 'some';
                        b.className = `section-pick ${st}`;
                        mark.className = `qt-box ${st}`;
                        mark.textContent = st === 'all' ? '✓' : st === 'some' ? '–' : '';
                        words.textContent = st === 'all' ? 'UNPICK ALL' : `PICK ALL ${sectionOpen.length}`;
                        b.title = sel.untick
                            ? `${st === 'all' ? 'Unpick' : 'Pick'} every ticked ${section} camo on the ${gunName}${st === 'all' ? '' : ', to untick'}`
                            : `${st === 'all' ? 'Unpick' : 'Pick'} every ${section} camo you haven't ticked on the ${gunName}`;
                        b.setAttribute('aria-pressed', st === 'all' ? 'true' : st === 'some' ? 'mixed' : 'false');
                    };
                    paint();
                    sectionPainters.push(paint);
                    b.addEventListener('click', () => {
                        const allIn = sectionOpen.every(k => selectMode.picked.has(k));
                        sectionOpen.forEach(k => (allIn ? selectMode.picked.delete(k) : selectMode.picked.add(k)));
                        pruneSelect();
                        rerenderCamoPanel(gunName);
                        const again = rightPanel.querySelector(`.section-pick[data-section="${section}"]`);
                        if (again) again.focus({ preventScroll: true });
                    });
                    heading.classList.add('has-pick');
                    heading.appendChild(b);
                }
                listEl.appendChild(heading);
                lastSection = camo.section;
            }

            // Divergence (camo.account) is automatic: a box with no checkbox, filled once earned
            const auto = isTrack && camo.account;
            const row = el(auto ? 'div' : 'label', auto ? 'camo-row auto-camo' : 'camo-row');
            row.dataset.key = key;
            if (camo.tier) row.classList.add('milestone', `tier-${camo.tier}`);
            // Earned camos that have a look-alike pattern show it as the box's background
            const lookId = isTrack ? key : camo.look; // the Pyroclast camos name theirs in the data
            if (CAMO_LOOKS.has(lookId)) row.classList.add(...camoLookClass(lookId).split(' '));

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.checked = isChecked(mode, gunName, key);
            const saved = checkbox.checked;
            // SELECT: unticked camos can be picked (the box shows the pick); ticked ones are left alone.
            // UNTICK, the reverse: ticked camos can be picked, and a pick clears the box (red dashed
            // outline) until UNTICK takes it off; camos not ticked are left alone.
            if (sel && !auto) {
                if (!pickableNow.has(key)) {
                    checkbox.disabled = true;
                    const locked = !sel.untick && !saved;
                    row.classList.add(locked ? 'locked' : 'pick-done');
                    row.title = locked ? lockedWhy(mode, gunName, camo, selectHas) : sel.untick ? 'Not ticked: nothing to untick' : 'Already ticked';
                } else {
                    const on = sel.picked.has(key);
                    checkbox.checked = sel.untick ? !on : on;
                    row.classList.add('pickable');
                    row.classList.toggle('picked', on);
                    if (sel.untick) row.title = on ? 'Picked: UNTICK takes it off' : 'Ticked: tap to pick it to untick';
                }
            }

            const info = el('div', 'camo-info');
            const nameLine = el('div', 'camo-name-line');
            nameLine.appendChild(el('span', 'camo-name', camo.name));
            if (isTrack && !allShared && (camo.modes || []).length > 1) {
                nameLine.appendChild(el('span', 'shared-tag', 'SHARED'));
            }
            info.appendChild(nameLine);
            if (view === TRACK_ALL) {
                const modesEl = buildModeChallenges(camo);
                if (modesEl) info.appendChild(modesEl);
            } else {
                const challenge = getChallenge(camo, view);
                if (challenge) info.appendChild(el('p', 'camo-challenge', challenge));
            }
            if (camo.unlock) info.appendChild(el('p', 'camo-unlock', camo.unlock));

            // Military / Special / Prestige: open, or what's still needed (once a level is set)
            const levelState = showsLevel ? levelStatus(gunName, camo) : null;
            if (levelState) {
                const levelLine = el('p', `camo-lock level-lock${levelState.open ? ' open' : ''}`, levelState.text);
                info.appendChild(levelLine);
                lockUpdaters.push(() => { levelLine.hidden = checkbox.checked; }); // done: nothing to say
            }

            // Live lock status (Camo Track completionist camos only)
            if (isTrack && camo.gate) {
                const lockLine = el('p', 'camo-lock');
                const lockDetail = el('p', 'camo-lock-detail');
                info.appendChild(lockLine);
                info.appendChild(lockDetail);
                const status0 = getLockStatus(gunName, camo);
                if (status0 && status0.note) info.appendChild(el('p', 'camo-lock-note', status0.note));
                lockUpdaters.push(() => {
                    const status = getLockStatus(gunName, camo);
                    if (!status) return;
                    lockLine.textContent = status.text;
                    lockLine.classList.toggle('open', status.open);
                    lockDetail.textContent = status.detail || '';
                    lockDetail.hidden = !status.detail;
                    if (auto) {
                        // Divergence: earned on its own, so the whole box fills in its colour
                        checkbox.checked = isChecked(mode, gunName, key);
                        row.classList.toggle('done', checkbox.checked);
                        row.title = checkbox.checked ? 'Earned: this weapon has Harmonic Break, and enough weapons do' : '';
                    }
                });
            }

            // Prerequisites not done: the box is locked until they are (a ticked one can still be unticked)
            if (!auto && !sel) {
                lockUpdaters.push(() => {
                    const why = checkbox.checked ? '' : lockedWhy(mode, gunName, camo);
                    checkbox.disabled = Boolean(why);
                    row.classList.toggle('locked', Boolean(why));
                    row.title = why;
                });
            }

            checkbox.addEventListener('change', () => {
                if (selectMode) { // picking, not saving (UNTICK: clearing the box picks it)
                    const on = selectMode.untick ? !checkbox.checked : checkbox.checked;
                    if (on) selectMode.picked.add(key); else selectMode.picked.delete(key);
                    const size = selectMode.picked.size;
                    pruneSelect();
                    // This pick opened or locked another camo (the 11th opens Gold): draw the list again
                    if (selectMode.picked.size !== size || pickableKeys().join() !== [...pickableNow].join()) {
                        rerenderCamoPanel(gunName);
                        const again = rightPanel.querySelector(`.camo-row[data-key="${key}"] input`);
                        if (again) again.focus({ preventScroll: true });
                        return;
                    }
                    row.classList.toggle('picked', on);
                    if (selectMode.untick) row.title = on ? 'Picked: UNTICK takes it off' : 'Ticked: tap to pick it to untick';
                    if (selectBar) selectBar.update();
                    sectionPainters.forEach(paint => paint());
                    return;
                }
                setChecked(mode, gunName, key, checkbox.checked);
                row.classList.toggle('done', checkbox.checked);
                // Harmonic Break and Divergence are account-wide: recolour every weapon
                if (isTrack && (key === 'harmonic' || camo.account)) updateAllColors();
                else updateGunAndType(gunName);
                lockUpdaters.forEach(update => update());
                updateProgress();
            });

            row.classList.toggle('done', saved);
            if (!auto) row.appendChild(checkbox);
            row.appendChild(info);
            listEl.appendChild(row);
        });
        lockUpdaters.forEach(update => update());

        rightPanel.appendChild(listEl);

        const footer = el('div', 'progress-footer');
        const progressText = el('p', 'progress-text');
        const progressTrack = el('div', 'progress-track');
        const progressFill = el('div', 'progress-fill');
        progressTrack.appendChild(progressFill);
        footer.appendChild(progressText);
        footer.appendChild(progressTrack);
        rightPanel.appendChild(footer);

        const updateProgress = () => {
            const done = countDone(mode, gunName, entries);
            const total = entries.length;
            progressText.textContent = isTrack
                ? `${done}/${total} ${view === TRACK_ALL ? '' : `${trackViews[view]} `}camos completed`
                : `${done}/${total} camos completed`;
            progressFill.style.width = total ? `${(done / total) * 100}%` : '0%';

            const { tier } = getGunTier(mode, gunName);
            tierPill.className = 'tier-pill';
            if (tier) {
                tierPill.classList.add('tiered', `tier-${tier}`);
                tierPill.textContent = getTierName(mode, tier);
                tierPill.hidden = false;
            } else {
                tierPill.hidden = true;
            }
        };

        updateProgress();
    };

    // =========================
    // RIGHT PANEL: DMZ SHARED PIECES
    // =========================
    // compact = smaller clickable pips for the overview cards
    const buildManualPips = (gunName, interactive, onChange, compact = false) => {
        const wrap = el('div', `manual-pips${interactive ? ' interactive' : ''}${compact ? ' compact' : ''}`);
        const manuals = peekDmz(gunName).manuals || 0;
        for (let n = 1; n <= dmzSettings.manualsForCamo; n++) {
            const pip = el(interactive ? 'button' : 'span', 'pip');
            if (n <= manuals) pip.classList.add('filled');
            if (manuals >= dmzSettings.manualsForCamo) pip.classList.add('complete');
            if (interactive) {
                pip.type = 'button';
                pip.title = `Set manuals extracted to ${n}`;
                pip.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const entry = getDmz(gunName);
                    // Clicking the current highest pip steps back one (so you can undo)
                    entry.manuals = entry.manuals === n ? n - 1 : n;
                    saveState();
                    onChange();
                });
            }
            wrap.appendChild(pip);
        }
        return wrap;
    };

    // Gunsmith unlock toggle. `large` is the bigger version used on the weapon detail page.
    const buildGunsmithToggle = (gunName, onChange, large = false) => {
        const unlocked = isGunsmithUnlocked(gunName);
        const btn = el('button', `gunsmith-toggle${unlocked ? ' on' : ''}${large ? ' large' : ''}`,
            unlocked ? '✓ GUNSMITH' : 'LOCKED');
        btn.type = 'button';
        btn.setAttribute('aria-pressed', String(unlocked));
        btn.title = unlocked ? 'Unlocked at the Gunsmith. Click to mark as locked.' : 'Click to mark as unlocked at the Gunsmith';
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleGunsmith(gunName);
            onChange();
        });
        return btn;
    };

    const buildStatCards = (items) => {
        const cards = el('div', 'stat-cards');
        items.forEach(([label, value]) => {
            const card = el('div', 'stat-card');
            card.appendChild(el('span', 'stat-value', value));
            card.appendChild(el('span', 'stat-label', label));
            cards.appendChild(card);
        });
        return cards;
    };

    // Rarity tag. Clickable tags cycle through rarities.
    const buildRarityTag = (rarity, onCycle) => {
        const tag = el(onCycle ? 'button' : 'span', `rarity-tag${rarity ? ` rarity-${rarity}` : ' rarity-none'}`,
            rarity ? (rarityLabel[rarity] || rarity.toUpperCase()) : 'NO RARITY');
        if (onCycle) {
            tag.type = 'button';
            tag.title = 'Click to change rarity';
            tag.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                onCycle();
            });
        }
        return tag;
    };

    const buildRaritySelect = () => {
        const select = el('select', 'text-input select-input');
        select.appendChild(new Option('Rarity (optional)', ''));
        dmzSettings.rarities.forEach(r => select.appendChild(new Option(r.label, r.id)));
        return select;
    };

    // ----- The DMZ screen's sections, in the sidebar on its left (#dmzNav) -----
    const DMZ_VIEWS = [
        ['weapons', 'WEAPONS & MANUALS'], ['blueprints', 'BLUEPRINTS & RECIPES'], ['notes', 'NOTES & MATERIALS'],
        ['bosses', 'BOSS BOARD'], ['keys', 'KEYS'], ['map', 'MAP'], ['traits', 'TRAIT PLANNER'], ['reference', 'REFERENCE']
    ];
    const dmzNav = document.getElementById('dmzNav');

    // Small line icons for the sections (24 x 24, drawn in the text colour)
    const DMZ_ICONS = {
        weapons: '<path d="M2 10h13l2-2h5v3h-3l-1.5 2H13l-1.2 3.5H8.6L9.8 13H2z"/>',
        blueprints: '<path d="M6 3h12v5H6z"/><path d="M3 8h18v9H3z"/><path d="M7 14h10v7H7z"/><path d="M17 11h1"/>',
        notes: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 12h7M9 16h7"/>',
        bosses: '<path d="M12 3a7 7 0 0 0-7 7v4l2 2v4h10v-4l2-2v-4a7 7 0 0 0-7-7z"/><path d="M9 11h.01M15 11h.01" stroke-width="3"/><path d="M10 20v-2M14 20v-2"/>',
        keys: '<circle cx="8" cy="16" r="4"/><path d="M11 13l9-9M16 8l3 3M14 10l2 2"/>',
        map: '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>',
        traits: '<circle cx="12" cy="19" r="2"/><circle cx="6" cy="12" r="2"/><circle cx="18" cy="12" r="2"/><circle cx="6" cy="5" r="2"/><circle cx="18" cy="5" r="2"/><path d="M10.7 17.5L7.3 13.5M13.3 17.5l3.4-4M6 10V7M18 10V7"/>',
        reference: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>'
    };
    // ----- The sidebar down the left of a screen: the DMZ sections, the EVENTS filters -----
    // title, foldKey (the state.ui flag for "folded to icons"), what (for the fold button's words) and
    // groups: [{ label?, items: [{ id, label, meta, icon, active, warn?, onClick }] }]
    const sideIcon = (paths) => {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'side-nav-icon');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('aria-hidden', 'true');
        svg.innerHTML = paths || '';
        return svg;
    };
    const renderSideNav = (nav, opts) => {
        const { title, foldKey, what, groups, current = 'page' } = opts;
        nav.innerHTML = '';
        const collapsed = state.ui[foldKey];
        nav.classList.toggle('collapsed', collapsed);
        // Fold the sidebar down to its icons (more room for the page), or open it again
        const head = el('div', 'side-nav-head');
        head.appendChild(el('div', 'side-nav-title', title));
        const toggle = el('button', 'side-nav-toggle', collapsed ? '»' : '«');
        toggle.type = 'button';
        toggle.title = collapsed ? `Show the ${what} names` : `Fold the ${what}s down to icons`;
        toggle.setAttribute('aria-label', toggle.title);
        toggle.setAttribute('aria-expanded', String(!collapsed));
        toggle.addEventListener('click', () => {
            state.ui[foldKey] = !state.ui[foldKey];
            saveState();
            renderSideNav(nav, opts); // only the sidebar: the page keeps its place (the map resizes itself)
            nav.querySelector('.side-nav-toggle').focus();
        });
        head.appendChild(toggle);
        nav.appendChild(head);
        groups.forEach(({ label: groupLabel, items }) => {
            if (groupLabel) nav.appendChild(el('div', 'side-nav-group', groupLabel));
            const list = el('div', 'side-nav-list');
            if (groupLabel) {
                list.setAttribute('role', 'group');
                list.setAttribute('aria-label', groupLabel);
            }
            items.forEach(({ id, label, meta, icon, active, warn, onClick }) => {
                const btn = el('button', `side-nav-item${active ? ' active' : ''}`);
                btn.type = 'button';
                btn.dataset.view = id;
                if (active) btn.setAttribute('aria-current', current);
                // Folded: the name and status show on hover, and screen readers still get the name
                if (collapsed) {
                    btn.title = `${label} · ${meta}`;
                    btn.setAttribute('aria-label', label);
                }
                btn.appendChild(sideIcon(icon));
                btn.appendChild(el('span', 'side-nav-label', label));
                btn.appendChild(el('span', `side-nav-meta${warn ? ' warn' : ''}`, meta));
                btn.addEventListener('click', onClick);
                list.appendChild(btn);
            });
            nav.appendChild(list);
            // Phones: the sections are a row you swipe along; bring the open one into view
            const act = list.querySelector('.active');
            if (act && list.scrollWidth > list.clientWidth) {
                list.scrollLeft += act.getBoundingClientRect().left - list.getBoundingClientRect().left - 8;
            }
        });
    };

    // The small line under each section name: where you stand at a glance
    const dmzNavMeta = (view) => {
        if (view === 'weapons') {
            const unlocked = allGuns.filter(g => getDmzStatus(g) !== 'dmz-locked').length;
            return `${unlocked}/${allGuns.length} unlocked`;
        }
        if (view === 'blueprints') return `${state.gear.filter(g => g.obtained).length}/${state.gear.length} recipes`;
        if (view === 'notes') return 'Materials · shopping list';
        if (view === 'bosses') {
            const bosses = bossList();
            return `${bosses.filter(b => getBossCounts(b.id).kills > 0).length}/${bosses.length} killed`;
        }
        if (view === 'keys') return `${keyList().length} keys`;
        if (view === 'map') return 'Hajin · key pins';
        if (view === 'traits') {
            const n = state.traitBuilds.length;
            return n ? `${n} build${n === 1 ? '' : 's'}` : 'Operator traits';
        }
        if (view === 'reference') {
            const n = refList().length;
            return `${n} ${n === 1 ? 'page' : 'pages'} · pictures, codes`;
        }
        return '';
    };

    const renderDmzNav = () => renderSideNav(dmzNav, {
        title: 'DMZ',
        foldKey: 'dmzNavCollapsed',
        what: 'section',
        groups: [{
            items: DMZ_VIEWS.map(([view, label]) => ({
                id: view,
                label,
                meta: dmzNavMeta(view),
                icon: DMZ_ICONS[view],
                active: state.ui.dmzView === view,
                onClick: () => {
                    // A section always opens on its main page (also from a weapon, boss or key page)
                    state.ui.dmzView = view;
                    state.ui.dmzGun = null;
                    state.ui.bossId = null;
                    state.ui.keyId = null;
                    state.ui.refId = null;
                    mapMoveMode = false;
                    loadoutListScroll = null;
                    saveState();
                    render();
                }
            }))
        }]
    });

    // pinned-header: stays at the top while you scroll (styles.css), like the gun pages.
    // Each DMZ view adds its summary (stat tiles, add form, filter) into this header.
    const buildDmzHeader = () => {
        const header = el('div', 'right-panel-header pinned-header');
        const titleRow = el('div', 'title-row');
        const view = DMZ_VIEWS.find(([v]) => v === state.ui.dmzView) || DMZ_VIEWS[0];
        titleRow.appendChild(el('h2', null, view[1]));
        header.appendChild(titleRow);
        return header;
    };

    // =========================
    // RIGHT PANEL: DMZ WEAPONS OVERVIEW (second-monitor view)
    // =========================
    const renderDmzOverview = () => {
        rightPanel.innerHTML = '';
        const header = buildDmzHeader();
        header.appendChild(el('p', 'panel-subtitle', `Gunsmith unlocks and ${dmzSettings.lootCamoName} manuals per weapon. Click the diamonds or LOCKED / GUNSMITH to update, or anywhere else on a card to open it.`));
        rightPanel.appendChild(header);

        const unlocked = allGuns.filter(g => getDmzStatus(g) !== 'dmz-locked').length;
        const camos = allGuns.filter(g => getDmzStatus(g) === 'dmz-camo').length;
        const bps = allGuns.flatMap(g => peekDmz(g).blueprints || []);
        header.appendChild(buildStatCards([
            ['Unlocked at Gunsmith', `${unlocked}/${allGuns.length}`],
            [dmzSettings.lootCamoName, `${camos}/${allGuns.length}`],
            ['Weapon blueprints', `${bps.length}`],
            ['Recipes obtained', `${state.gear.filter(g => g.obtained).length}/${state.gear.length}`]
        ]));

        gunTypeArray.forEach((gunType, typeIndex) => {
            const guns = gunsArray[typeIndex];
            if (!guns.length) return;
            rightPanel.appendChild(el('h3', 'camo-section', gunType));
            const grid = el('div', 'dmz-grid');

            guns.forEach(gunName => {
                const dmz = peekDmz(gunName);
                // A div (not a button) so the Gunsmith toggle button can sit inside it.
                const card = el('div', `dmz-card ${getDmzStatus(gunName)}`);
                card.setAttribute('role', 'button');
                card.tabIndex = 0;
                card.addEventListener('click', () => selectGun(gunName));
                card.addEventListener('keydown', (e) => {
                    if (e.target !== card || (e.key !== 'Enter' && e.key !== ' ')) return;
                    e.preventDefault();
                    selectGun(gunName);
                });

                // Pips and the Gunsmith toggle edit in place; the rest of the card opens the weapon.
                const refreshOverview = () => {
                    const keepScroll = rightPanel.scrollTop;
                    updateGunAndType(gunName);
                    renderDmzOverview();
                    rightPanel.scrollTop = keepScroll;
                };

                const top = el('div', 'dmz-card-top');
                top.appendChild(el('span', 'dmz-card-name', gunName));
                top.appendChild(buildManualPips(gunName, true, refreshOverview, true));
                card.appendChild(top);

                card.appendChild(buildGunsmithToggle(gunName, refreshOverview));

                const chips = el('div', 'bp-chips');
                (dmz.blueprints || []).forEach(bp => {
                    const chip = el('span', `bp-chip${bp.claimed ? ' claimed' : ''}${bp.rarity ? ` rarity-${bp.rarity}` : ''}`, bp.name);
                    chip.title = bp.claimed ? 'Free copy already claimed' : 'Free copy available';
                    chips.appendChild(chip);
                });
                if (!(dmz.blueprints || []).length) chips.appendChild(el('span', 'bp-empty', 'No blueprints'));
                card.appendChild(chips);

                grid.appendChild(card);
            });
            rightPanel.appendChild(grid);
        });
    };

    // =========================
    // RIGHT PANEL: BLUEPRINTS & RECIPES (3D Printer recipe checklist)
    // =========================
    // (3D Printer upgrades live on NOTES & MATERIALS, next to their material costs.)
    const renderBlueprintsView = () => {
        const keepScroll = rightPanel.scrollTop;
        rightPanel.innerHTML = '';
        const rerender = () => renderBlueprintsView();

        const header = buildDmzHeader();
        header.appendChild(el('p', 'panel-subtitle', 'Check off the 3D Printer recipes you have. 3D Printer upgrades are on Notes & Materials.'));
        rightPanel.appendChild(header);

        const obtainedCount = state.gear.filter(g => g.obtained).length;
        header.appendChild(buildStatCards([
            ['Recipes obtained', `${obtainedCount}/${state.gear.length}`],
            ['Still need', `${state.gear.length - obtainedCount}`]
        ]));

        // (The add-recipe form was removed 30 Nov 2026 at the owner's request: every recipe comes
        // from recipeCatalog in mw4-data.js. Recipes added by hand before then stay on the list.)

        // ----- Filter -----
        const filter = state.ui.bpFilter;
        // Can you print it with what's on your shopping list? One badge per recipe, drawn once.
        const badges = new Map(state.gear.map(item => {
            const recipe = craftRecipes[matKey(item.name)];
            if (!recipe) return [item, null];
            const badge = printBadge(recipe.materials, { recipeOwned: Boolean(item.obtained), inX01: item.category === 'X01 PRINTER' });
            return [item, { badge, plan: badge.draw(), cost: amountsText(Object.entries(recipe.materials)) }];
        }));
        const canPrint = (item) => Boolean(item.obtained && badges.get(item) && badges.get(item).plan.ready);
        const printable = state.gear.filter(canPrint).length;
        const filterRow = el('div', 'bp-filter-row');
        filterRow.appendChild(el('span', 'legend-title', 'Show:'));
        filterRow.appendChild(buildSegmented(
            [['all', 'ALL'], ['need', 'STILL NEED'], ['obtained', 'OBTAINED'], ['ready', `CAN PRINT (${printable})`]],
            filter,
            (picked) => {
                state.ui.bpFilter = picked;
                saveState();
                rerender();
            }
        ));
        header.appendChild(filterRow);

        const matchesFilter = (item) => filter === 'all' || (filter === 'ready' ? canPrint(item) : filter === 'need' ? !item.obtained : item.obtained);
        if (filter === 'ready') {
            const hint = el('p', 'panel-hint print-hint', printable
                ? 'From the HAVE counts on your shopping list. Each one is checked on its own, so two can need the same materials. '
                : 'Nothing you can print yet. This uses the HAVE counts on your shopping list: add materials there and type in what you have. ');
            const openList = el('button', 'ghost-button', 'SHOPPING LIST →');
            openList.type = 'button';
            openList.addEventListener('click', openShoppingList);
            hint.appendChild(openList);
            rightPanel.appendChild(hint);
        }

        // ----- 3D Printer recipes by category -----
        // Include any saved category that isn't in the settings list at the end so nothing is lost.
        const extraCats = [...new Set(state.gear.map(g => g.category))].filter(c => !recipeCategories.includes(c));
        [...recipeCategories, ...extraCats].forEach(category => {
            const all = state.gear.map((item, index) => ({ item, index })).filter(x => x.item.category === category);
            const have = all.filter(x => x.item.obtained).length;
            const shown = all.filter(x => matchesFilter(x.item));
            if (filter === 'ready' && !shown.length) return;

            const heading = el('h3', 'camo-section recipe-heading', category);
            const count = el('span', `recipe-count${all.length && have === all.length ? ' complete' : ''}`, `${have}/${all.length}`);
            heading.appendChild(count);
            rightPanel.appendChild(heading);

            if (!shown.length) {
                let msg = 'Nothing added yet.';
                if (all.length && filter === 'need') msg = 'All obtained.';
                else if (all.length && filter === 'obtained') msg = 'None obtained yet.';
                rightPanel.appendChild(el('p', 'bp-empty', msg));
                return;
            }

            const grid = el('div', 'bp-grid');
            shown.forEach(({ item, index }) => {
                // The whole card is a label, so clicking anywhere on it checks it off
                const card = el('label', `bp-card recipe-card ${item.obtained ? 'obtained' : 'needed'}${item.rarity ? ` rarity-${item.rarity}` : ''}`);
                const top = el('div', 'bp-card-top');
                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.className = 'recipe-check';
                cb.checked = Boolean(item.obtained);
                cb.addEventListener('change', () => {
                    state.gear[index].obtained = cb.checked;
                    saveState();
                    rerender();
                });
                top.appendChild(cb);
                top.appendChild(el('span', 'bp-card-name', item.name));
                top.appendChild(buildRemoveButton(item.name, () => {
                    state.gear.splice(index, 1);
                }, rerender));
                card.appendChild(top);
                const note = recipeNotes[recipeId(item.category, item.name)];
                if (note) card.appendChild(el('p', 'bp-card-note', note));
                const print = badges.get(item);
                if (print) {
                    card.title = `Costs ${print.cost}\n${print.plan.text}`;
                    if (print.plan.ready && print.plan.steps.length) {
                        card.appendChild(el('p', 'bp-card-note print-first', `Print first: ${amountsText(print.plan.steps)}`));
                    }
                }
                // PRINTED: when you can print it now; the count stays once you've printed one
                const key = matKey(item.name);
                const printedSoFar = state.prints[key] || 0;
                const printNow = Boolean(print && item.obtained && print.plan.ready);
                if (printNow || printedSoFar) {
                    const printRow = el('div', 'print-row');
                    if (printNow) printRow.appendChild(printedButton(key, rerender));
                    if (printedSoFar) printRow.appendChild(el('span', 'print-count', `PRINTED ×${printedSoFar}`));
                    card.appendChild(printRow);
                }

                const bottom = el('div', 'bp-card-bottom');
                bottom.appendChild(buildRarityTag(item.rarity, () => {
                    state.gear[index].rarity = nextRarity(item.rarity);
                    saveState();
                    rerender();
                }));
                if (print) bottom.appendChild(print.badge);
                bottom.appendChild(el('span', 'recipe-status', item.obtained ? 'OBTAINED' : 'NEED'));
                card.appendChild(bottom);
                grid.appendChild(card);
            });
            rightPanel.appendChild(grid);
        });

        rightPanel.scrollTop = keepScroll;
    };

    // =========================
    // RIGHT PANEL: NOTES & MATERIALS (notepad + materials to collect for a craft)
    // =========================
    const matKey = (name) => name.trim().toUpperCase();

    // A catalog entry is "Name" or { name, rarity }.
    const toMatItem = (m) => (typeof m === 'string'
        ? { name: matKey(m), rarity: '' }
        : { name: matKey((m && m.name) || ''), rarity: (m && m.rarity) || '', ...(m && m.valuable ? { valuable: true, value: m.value || 0, note: m.note || '' } : {}) });
    // "Sells for $25,000 each" (valuables only)
    const sellText = (m) => (m.value ? `Sells for ${formatCash(m.value)} each` : 'No sell value');

    // [[group, [{ name, rarity }], isCustom], ...] from mw4-data.js, plus materials added in the app.
    const getMaterialGroups = () => {
        const groups = Object.entries(dmzSettings.materialCatalog || {})
            .map(([group, items]) => [group, (items || []).map(toMatItem).filter(i => i.name), false]);
        const known = new Set(groups.flatMap(([, items]) => items.map(i => i.name)));
        const custom = state.materials.custom.map(toMatItem).filter(i => i.name && !known.has(i.name));
        if (custom.length) groups.push(['ADDED BY YOU', custom, true]);
        return groups;
    };

    const rarityClass = (rarity) => (rarity ? ` rarity-${rarity}` : '');

    // ----- "Can I print it now?" -----
    // Works out from the HAVE counts on the shopping list whether you have what something costs.
    // An ingredient you're short of can be printed first when you have its recipe (one per print).
    // Each item is checked on its own: two READY items can need the same materials.
    const hasRecipe = (key) => state.gear.some(g => g.obtained && matKey(g.name) === key);
    // How many prints deep a part is: a part made from other printable parts comes after them
    const printDepth = (key, seen = []) => (!craftRecipes[key] || seen.includes(key) ? 0
        : 1 + Math.max(0, ...Object.keys(craftRecipes[key].materials).map(m => printDepth(m, [...seen, key]))));
    const printPlan = (materials, qty = 1) => {
        let stock = {}, steps = {}, missing = {};
        state.materials.tracked.forEach(t => { stock[matKey(t.name)] = (stock[matKey(t.name)] || 0) + t.have; });
        const take = (needs, depth) => {
            // What you already have goes first, so printing a part can't use up something else the item needs
            const short = [];
            needs.forEach(([name, amount]) => {
                const got = Math.min(stock[name] || 0, amount);
                if (got) stock[name] -= got;
                if (amount > got) short.push([name, amount - got]);
            });
            short.forEach(([name, amount]) => {
                const recipe = craftRecipes[name];
                let left = amount;
                while (left && recipe && depth < 4 && hasRecipe(name)) {
                    const before = [{ ...stock }, { ...steps }, { ...missing }];
                    const shortBefore = JSON.stringify(missing);
                    take(Object.entries(recipe.materials), depth + 1);
                    if (JSON.stringify(missing) !== shortBefore) {
                        [stock, steps, missing] = before; // can't print another one
                        break;
                    }
                    steps[name] = (steps[name] || 0) + 1;
                    left -= 1;
                }
                if (left) missing[name] = (missing[name] || 0) + left;
            });
        };
        const start = { ...stock };
        take(Object.entries(materials).map(([m, n]) => [m, n * qty]), 0);
        // used: what comes off your HAVE counts, parts' materials included (a part printed first is used straight away)
        const used = Object.keys(start).map(m => [m, start[m] - stock[m]]).filter(([, n]) => n > 0)
            .sort(([a], [b]) => a.localeCompare(b));
        return { ready: !Object.keys(missing).length, steps: Object.entries(steps).sort(([a], [b]) => printDepth(a) - printDepth(b)), missing: Object.entries(missing), used };
    };
    // PRINTED: you printed one, so its cost (and the cost of any part printed first) comes off your HAVE
    // counts, the print is counted, and one comes off "Crafting for" when it's picked there. When the
    // item is a row on your shopping list itself (an ingredient, e.g. Biomaterials), it gets +1 (one per
    // print: not checked in game yet). Returns what changed, or null when you can't print it.
    // Every material a 3D Printer recipe costs (mine: only the recipes you have), in the order of the
    // materials list in mw4-data.js (base resources, ingredients, ...), then any that aren't on it
    const printerMaterials = (mine = false) => {
        const used = new Set(Object.values(craftRecipes).filter(r => !mine || hasRecipe(r.name))
            .flatMap(r => Object.keys(r.materials)));
        const listed = Object.values(dmzSettings.materialCatalog || {}).flatMap(items => (items || []).map(i => toMatItem(i).name));
        return [...new Set([...listed.filter(n => used.has(n)), ...used])];
    };
    const canPrintOne = (key) => Boolean(craftRecipes[key]) && hasRecipe(key) && printPlan(craftRecipes[key].materials).ready;
    const printOne = (key) => {
        if (!canPrintOne(key)) return null;
        const { used, steps } = printPlan(craftRecipes[key].materials);
        const tracked = state.materials.tracked;
        used.forEach(([m, n]) => {
            let left = n; // the same material can be on two rows: take from each in turn
            tracked.filter(t => matKey(t.name) === m).forEach(t => {
                const off = Math.min(t.have, left);
                t.have -= off;
                left -= off;
            });
        });
        const made = tracked.find(t => matKey(t.name) === key);
        if (made) made.have += 1;
        state.prints[key] = (state.prints[key] || 0) + 1;
        const crafting = state.materials.crafting.find(c => matKey(c.name) === key);
        if (crafting) {
            if (crafting.qty > 1) crafting.qty -= 1;
            else state.materials.crafting.splice(state.materials.crafting.indexOf(crafting), 1);
        }
        saveState();
        return { key, used, steps, made: Boolean(made), crafting: Boolean(crafting) };
    };
    // UNDO: puts back what printOne changed (by amounts, so counts you changed since then stay)
    const unprintOne = ({ key, used, made, crafting }) => {
        const tracked = state.materials.tracked;
        used.forEach(([m, n]) => {
            const row = tracked.find(t => matKey(t.name) === m);
            if (row) row.have += n;
            else tracked.push({ name: m, have: n, need: 0, auto: true });
        });
        const row = made && tracked.find(t => matKey(t.name) === key);
        if (row) row.have = Math.max(0, row.have - 1);
        state.prints[key] = Math.max(0, (state.prints[key] || 0) - 1);
        if (!state.prints[key]) delete state.prints[key];
        if (crafting) {
            const c = state.materials.crafting.find(x => matKey(x.name) === key);
            if (c) c.qty += 1;
            else state.materials.crafting.push({ name: key, qty: 1 });
        }
        saveState();
    };
    // The PRINTED button: prints one, redraws, and shows a toast with UNDO
    const printedButton = (key, redraw) => {
        const b = el('button', 'ghost-button printed-button', '✓ PRINTED');
        b.type = 'button';
        b.dataset.item = key;
        b.title = 'You printed one: take its cost off your HAVE counts and count it';
        b.setAttribute('aria-label', `Printed one ${key}: take its cost off your HAVE counts`);
        b.addEventListener('click', (e) => {
            e.preventDefault(); // inside a recipe card (a label): don't tick the recipe box
            e.stopPropagation();
            const done = printOne(key);
            if (!done) return;
            redraw();
            const madeNote = done.made ? ` · +1 ${key} on your list` : '';
            showToast({
                label: `✓ PRINTED · ${state.prints[key]} SO FAR`,
                name: key,
                rarity: (state.gear.find(g => matKey(g.name) === key) || {}).rarity || '',
                detail: `${done.used.length ? `Taken off your counts: ${amountsText(done.used)}` : 'Nothing to take off your counts'}${madeNote}`,
                action: 'UNDO',
                actionTitle: 'Put your counts back and uncount the print',
                onClick: () => { unprintOne(done); redraw(); },
                ms: 8000
            });
        });
        return b;
    };
    const amountsText = (list) => list.map(([m, n]) => `${n} ${m}`).join(' · ');
    // The badge: READY, PRINT PARTS FIRST, or MATERIALS ✓ (no recipe yet); hidden while you're short.
    // draw() works it out again and returns the plan, with a sentence for the tip (plan.text).
    const printBadge = (materials, { recipeOwned = true, inX01 = false, verb = 'print' } = {}) => {
        const badge = el('span', 'print-badge');
        badge.draw = (qty = 1) => {
            const plan = printPlan(materials, qty);
            const kind = !plan.ready ? '' : !recipeOwned ? 'no-recipe' : plan.steps.length ? 'parts' : 'ready';
            badge.hidden = !kind;
            badge.className = `print-badge ${kind}`;
            badge.textContent = { ready: 'READY', parts: 'PRINT PARTS FIRST', 'no-recipe': 'MATERIALS ✓' }[kind] || '';
            const first = plan.steps.length ? ` Print first: ${amountsText(plan.steps)}.` : '';
            plan.text = !plan.ready ? `Still short: ${amountsText(plan.missing)}`
                : !recipeOwned ? `You have the materials, but not the recipe yet.${first}`
                    : plan.steps.length ? `You can ${verb} it.${first}`
                        : `You have everything to ${verb} it${inX01 ? ' at the X01 printer' : ''}.`;
            return plan;
        };
        return badge;
    };

    // Small messages in the top right corner (e.g. "Added to shopping list").
    // Newest on top, at most 3, each fades after a few seconds. onClick makes it a button.
    const TOAST_MS = 3000;
    const TOAST_MAX = 3;
    let toastStack = null;
    const showToast = ({ label, name, rarity = '', detail = '', kind = 'add', onClick = null, action = 'VIEW ↑', actionTitle = 'Show the shopping list', ms = TOAST_MS }) => {
        if (!toastStack) {
            toastStack = el('div', 'toast-stack');
            toastStack.setAttribute('role', 'status');
            toastStack.setAttribute('aria-live', 'polite');
            document.body.appendChild(toastStack);
        }
        const toast = el(onClick ? 'button' : 'div', `toast toast-${kind}`);
        const head = el('span', 'toast-head');
        head.appendChild(el('span', 'toast-label', label));
        if (onClick) {
            toast.type = 'button';
            toast.title = actionTitle;
            head.appendChild(el('span', 'toast-view', action));
        }
        toast.appendChild(head);
        toast.appendChild(el('span', `toast-name${rarityClass(rarity)}`, name));
        if (detail) toast.appendChild(el('span', 'toast-detail', detail));

        const dismiss = () => {
            if (!toast.isConnected || toast.classList.contains('leaving')) return;
            toast.classList.add('leaving');
            setTimeout(() => toast.remove(), 200);
        };
        toast.addEventListener('click', () => {
            if (onClick) onClick();
            dismiss();
        });
        toastStack.prepend(toast);
        while (toastStack.children.length > TOAST_MAX) toastStack.lastChild.remove();
        setTimeout(dismiss, ms);
    };

    // Open Notes & Materials at the shopping list (from another page)
    const openShoppingList = () => {
        state.ui.mode = LOADOUT_MODE;
        state.ui.dmzView = 'notes';
        state.ui.view = 'detail';
        saveState();
        render();
        const shopSection = rightPanel.querySelector('.shop-section');
        if (shopSection) shopSection.scrollIntoView({ block: 'start' });
    };

    // Shopping list messages: "VIEW ↑" scrolls up to the list ("VIEW →" opens it from another page).
    const showShopToast = (added, name, rarity, detail = '') => showToast({
        label: added ? '✓ ADDED TO SHOPPING LIST' : 'REMOVED FROM SHOPPING LIST',
        name,
        rarity,
        detail,
        kind: added ? 'add' : 'remove',
        action: rightPanel.querySelector('.shop-section') ? 'VIEW ↑' : 'VIEW →',
        onClick: () => {
            const shopSection = rightPanel.querySelector('.shop-section');
            if (shopSection) shopSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
            else openShoppingList();
        }
    });

    // Notepad saves shortly after you stop typing (and right away when you click out).
    let notesSaveTimer = null;
    const flushNotes = () => {
        if (!notesSaveTimer) return;
        clearTimeout(notesSaveTimer);
        notesSaveTimer = null;
        saveState();
    };
    window.addEventListener('beforeunload', flushNotes);

    // ----- 3D Printer upgrades (shown on NOTES & MATERIALS) -----
    // One card per upgrade: tier boxes, the tier you're on next, and what that tier costs.
    // Kept apart from the shopping list because some costs are raid items (intel, Gold Bars).
    const formatCash = (n) => `$${n.toLocaleString('en-US')}`;

    const buildUpgradesSection = (rarityOf, rerender, valuables = {}) => {
        // Items you make at the 3D Printer (e.g. Fulton Drop Marker), with their rarity
        const craftableRarity = {};
        Object.values(dmzSettings.recipeCatalog || {}).forEach(list => (list || []).forEach(it => {
            craftableRarity[matKey(it.name)] = it.rarity || '';
        }));
        state.gear.forEach(g => {
            const key = matKey(g.name);
            if (!(key in craftableRarity) || g.rarity) craftableRarity[key] = g.rarity || '';
        });

        const section = el('div', 'dmz-section upgrades-section');
        const all = state.upgrades;
        const maxedCount = all.filter(isMaxed).length;
        const heading = el('h3', 'camo-section recipe-heading', '3D PRINTER UPGRADES');
        heading.appendChild(el('span', `recipe-count${all.length && maxedCount === all.length ? ' complete' : ''}`,
            `${maxedCount}/${all.length} MAXED`));
        section.appendChild(heading);
        section.appendChild(el('p', 'panel-hint',
            'What the next tier of each upgrade costs. Press + when you build a tier. Not part of the shopping list.'));

        if (!all.length) {
            section.appendChild(el('p', 'bp-empty', 'No upgrades yet.'));
            return section;
        }

        const grid = el('div', 'upgrade-cost-grid');
        // Upgrades still in progress first, maxed ones at the end (otherwise in list order)
        [...all].sort((a, b) => Number(isMaxed(a)) - Number(isMaxed(b))).forEach(u => {
            const maxed = isMaxed(u);
            const tiers = upgradeCostTable[upgradeKey(u.name)];
            const nextTier = u.built + 1;
            const cost = tiers ? tiers[u.built] : null; // tiers[0] = tier I
            const card = el('div', `bp-card upgrade-card upgrade-cost-card${maxed ? ' maxed' : ''}`);

            const top = el('div', 'bp-card-top');
            top.appendChild(el('span', 'bp-card-name', u.name));
            // Upgrades with cost data are always listed, so only ones you added yourself can be removed
            if (!tiers) {
                top.appendChild(buildRemoveButton(u.name, () => {
                    state.upgrades.splice(state.upgrades.indexOf(u), 1);
                }, rerender));
            }
            card.appendChild(top);

            // Tier boxes: built tiers filled, the next tier dashed, later known tiers plain
            const boxes = el('div', 'tier-boxes');
            const lastShown = maxed ? u.built : Math.max(nextTier, u.maxTier || 0, tiers ? tiers.length : 0);
            for (let t = 1; t <= lastShown; t++) {
                let cls = 'tier-box';
                if (t <= u.built) cls += ' built';
                else if (t === nextTier) cls += ' next';
                boxes.appendChild(el('span', cls, toRoman(t)));
            }
            card.appendChild(boxes);

            // What the tier you're on costs
            const costBox = el('div', 'upg-cost');
            if (maxed) {
                costBox.classList.add('done');
                costBox.appendChild(el('span', 'upg-cost-head', u.built ? `MAXED AT ${toRoman(u.built)}` : 'MAXED'));
            } else if (!cost) {
                costBox.appendChild(el('span', 'upg-cost-head', `NEXT: TIER ${toRoman(nextTier)}`));
                costBox.appendChild(el('p', 'upg-unknown', tiers
                    ? `Tier ${toRoman(nextTier)} costs aren't known yet. If the game shows this upgrade as maxed, tick Maxed.`
                    : 'No cost data for this upgrade yet (add it under upgradeCosts in mw4-data.js).'));
            } else {
                const head = el('div', 'upg-cost-head-row');
                head.appendChild(el('span', 'upg-cost-head', `NEXT: TIER ${toRoman(nextTier)}`));
                if (cost.gives) head.appendChild(el('span', 'upg-gives', cost.gives));
                costBox.appendChild(head);

                const items = el('div', 'upg-items');
                let cashText = formatCash(cost.cash || 0);
                let cashClass = '';
                let cashTitle = 'DMZ cash';
                if (cost.cash === null) {
                    cashText = '$ ?';
                    cashClass = ' unknown';
                    cashTitle = 'Cash cost not confirmed';
                } else if (cost.cash === 0) {
                    cashText = 'NO CASH';
                    cashClass = ' none';
                    cashTitle = 'This tier costs no cash, only items';
                }
                const cash = el('span', `upg-chip upg-cash${cashClass}`, cashText);
                cash.title = cashTitle;
                items.appendChild(cash);
                Object.entries(cost.items).forEach(([name, n]) => {
                    // Ingredients/base resources (rarity color), printable items (CRAFT), or raid finds (RAID)
                    const found = valuables[matKey(name)]; // on the materials list, but still a raid find
                    const isMaterial = !found && Object.prototype.hasOwnProperty.call(rarityOf, name);
                    const isCraft = !isMaterial && Object.prototype.hasOwnProperty.call(craftableRarity, name);
                    let cls = ' raid';
                    if (isMaterial) cls = rarityClass(rarityOf[name]);
                    else if (isCraft) cls = ` craft${rarityClass(craftableRarity[name])}`;
                    const chip = el('span', `upg-chip${cls}`);
                    chip.appendChild(el('span', 'upg-qty', `${n}×`));
                    chip.appendChild(el('span', 'upg-name', name));
                    if (isCraft) {
                        chip.appendChild(el('span', 'upg-tag', 'CRAFT'));
                        chip.title = 'Made at the 3D Printer';
                    } else if (!isMaterial) {
                        chip.appendChild(el('span', 'upg-tag', 'RAID'));
                        chip.title = `Found in raids (not a printer ingredient)${found ? ` · ${rarityLabel[found.rarity]} · ${sellText(found)}` : ''}`;
                    } else if (rarityOf[name]) chip.title = rarityLabel[rarityOf[name]] || rarityOf[name].toUpperCase();
                    items.appendChild(chip);
                });
                costBox.appendChild(items);
                if (cost.verify) costBox.appendChild(el('p', 'upg-verify', `⚠ ${cost.verify}`));
            }
            card.appendChild(costBox);

            // Tier controls (same as the old Blueprints page)
            const bottom = el('div', 'bp-card-bottom');
            const known = tiers ? Math.max(tiers.length, u.built) : 0;
            bottom.appendChild(el('span', 'upgrade-status', known ? `${u.built} OF ${known} BUILT` : `${u.built} BUILT`));
            const controls = el('div', 'upgrade-controls');
            const minus = el('button', 'step-button', '−');
            minus.type = 'button';
            minus.title = 'One tier less';
            minus.disabled = u.built <= 0;
            minus.addEventListener('click', () => {
                u.built = Math.max(0, u.built - 1);
                u.maxed = false;
                saveState();
                rerender();
            });
            const plus = el('button', 'step-button', '+');
            plus.type = 'button';
            plus.title = 'Built the next tier';
            plus.addEventListener('click', () => {
                u.built += 1;
                // A new tier past a known max means the game added more tiers
                if (u.maxTier && u.built > u.maxTier) delete u.maxTier;
                u.maxed = false;
                saveState();
                rerender();
            });
            const maxLabel = el('label', 'bp-card-claim');
            const maxCb = document.createElement('input');
            maxCb.type = 'checkbox';
            maxCb.checked = maxed;
            maxCb.addEventListener('change', () => {
                u.maxed = maxCb.checked;
                if (maxCb.checked && u.built < 1) u.built = 1;
                if (!maxCb.checked && u.maxTier && u.built >= u.maxTier) delete u.maxTier;
                saveState();
                rerender();
            });
            maxLabel.appendChild(maxCb);
            maxLabel.appendChild(el('span', null, 'Maxed'));
            [minus, plus, maxLabel].forEach(n => controls.appendChild(n));
            bottom.appendChild(controls);
            card.appendChild(bottom);

            grid.appendChild(card);
        });
        section.appendChild(grid);
        return section;
    };

    const renderNotesView = () => {
        const keepScroll = rightPanel.scrollTop;
        // The shopping list scrolls on its own too: keep its spot when the view redraws
        const oldList = rightPanel.querySelector('.shop-list');
        const keepListScroll = oldList ? oldList.scrollTop : 0;
        rightPanel.innerHTML = '';
        const rerender = () => renderNotesView();
        const mats = state.materials;
        const tracked = mats.tracked;
        const materialGroups = getMaterialGroups();
        const rarityOf = Object.fromEntries(materialGroups.flatMap(([, items]) => items.map(i => [i.name, i.rarity])));
        const valuables = Object.fromEntries(materialGroups.flatMap(([, items]) => items.filter(i => i.valuable).map(i => [i.name, i])));

        const header = buildDmzHeader();
        header.appendChild(el('p', 'panel-subtitle', 'Jot down plans, and pick what to craft to get a shopping list of materials.'));
        rightPanel.appendChild(header);

        // Layout: [ notepad | shopping list ] side by side on top, pickers full width below.
        const topRow = el('div', 'notes-top');
        rightPanel.appendChild(topRow);

        // ----- Notepad (top left) -----
        const noteSection = el('div', 'dmz-section notes-pad-section');
        const noteHeading = el('h3', 'camo-section recipe-heading', 'NOTEPAD');
        const savedTag = el('span', 'recipe-count', 'SAVED');
        noteHeading.appendChild(savedTag);
        noteSection.appendChild(noteHeading);

        const pad = el('textarea', 'text-input notepad');
        pad.value = state.notes;
        pad.placeholder = 'Plans, extract spots, keys to grab, what to print next...';
        pad.addEventListener('input', () => {
            state.notes = pad.value;
            savedTag.textContent = 'SAVING...';
            clearTimeout(notesSaveTimer);
            notesSaveTimer = setTimeout(() => {
                flushNotes();
                savedTag.textContent = 'SAVED';
            }, 400);
        });
        pad.addEventListener('blur', () => {
            flushNotes();
            savedTag.textContent = 'SAVED';
        });
        noteSection.appendChild(pad);
        topRow.appendChild(noteSection);

        // ----- Materials tracker -----
        // Shopping list: add up the materials for every item picked under "Crafting for".
        const craftNeeds = {};    // MATERIAL -> total needed by the picked items
        const craftSources = {};  // MATERIAL -> ["MEDKIT ×2", ...]
        mats.crafting.forEach(({ name, qty }) => {
            const recipe = craftRecipes[matKey(name)];
            if (!recipe) return;
            Object.entries(recipe.materials).forEach(([m, amount]) => {
                craftNeeds[m] = (craftNeeds[m] || 0) + amount * qty;
                (craftSources[m] = craftSources[m] || []).push(`${recipe.name} ×${qty}`);
            });
        });
        // Event trades put on the list (EVENTS page), while they're still to do
        const trades = listedTrades();
        trades.forEach(({ task }) => task.cost.forEach(([name, amount, rarity]) => {
            const m = matKey(name);
            craftNeeds[m] = (craftNeeds[m] || 0) + amount;
            (craftSources[m] = craftSources[m] || []).push(`${task.name} (trade)`);
            if (!rarityOf[m]) rarityOf[m] = rarity || ''; // an item that isn't on the materials list
        }));
        // Every needed material gets a row; rows added for crafts are dropped once nothing
        // needs them (unless you've started counting them).
        let listChanged = false;
        Object.keys(craftNeeds).forEach(m => {
            if (tracked.some(t => matKey(t.name) === m)) return;
            tracked.push({ name: m, have: 0, need: 0, auto: true });
            listChanged = true;
        });
        for (let i = tracked.length - 1; i >= 0; i--) {
            const t = tracked[i];
            if (t.auto && !craftNeeds[matKey(t.name)] && !t.have && !t.need) {
                tracked.splice(i, 1);
                listChanged = true;
            }
        }
        if (listChanged) saveState();
        const recipeNeed = (t) => craftNeeds[matKey(t.name)] || 0;
        const needOf = (t) => recipeNeed(t) || t.need;

        // ----- Shopping list (top right): picked crafts + tracked material rows -----
        const shopSection = el('div', 'dmz-section shop-section');
        const shopHeading = el('h3', 'camo-section recipe-heading', 'SHOPPING LIST');
        const readyPill = el('span', 'recipe-count');
        shopHeading.appendChild(readyPill);
        shopSection.appendChild(shopHeading);
        topRow.appendChild(shopSection);

        // ----- Pickers (full width below): items to craft + base resources / ingredients -----
        const pickSection = el('div', 'dmz-section pick-section');
        pickSection.appendChild(el('h3', 'camo-section', 'ADD TO THE SHOPPING LIST'));

        const updateReadyPill = () => {
            const withTarget = tracked.filter(t => needOf(t) > 0);
            const ready = withTarget.filter(t => t.have >= needOf(t)).length;
            readyPill.textContent = withTarget.length ? `${ready}/${withTarget.length} READY` : `${tracked.length} TRACKED`;
            readyPill.classList.toggle('complete', withTarget.length > 0 && ready === withTarget.length);
        };

        // Rarity + 3D Printer category for each craftable item (your recipe list wins)
        const itemInfo = {};
        Object.entries(dmzSettings.recipeCatalog || {}).forEach(([category, items]) => (items || []).forEach(it => {
            itemInfo[matKey(it.name)] = { category, rarity: it.rarity || '' };
        }));
        state.gear.forEach(g => {
            const key = matKey(g.name);
            itemInfo[key] = { category: g.category, rarity: g.rarity || (itemInfo[key] || {}).rarity || '' };
        });
        const costText = (recipe) => Object.entries(recipe.materials).map(([m, n]) => `${n} ${m}`).join(' · ');

        // READY badges follow the HAVE counts while you type, without redrawing the page
        const printBadges = [];
        const updatePrintBadges = () => printBadges.forEach(draw => draw());
        const alone = (plan) => `${plan.text}${plan.ready && mats.crafting.length + trades.length > 1 ? ' That\'s for this one alone: the list adds up everything you picked.' : ''}`;
        const badgeFor = (recipe) => printBadge(recipe.materials, {
            recipeOwned: hasRecipe(recipe.name), inX01: (itemInfo[recipe.name] || {}).category === 'X01 PRINTER'
        });

        // "Crafting for": the picked items, each with a quantity
        const craftBar = el('div', 'mat-toolbar craft-bar');
        craftBar.appendChild(el('span', 'mat-label', 'Crafting for'));
        const picked = el('div', 'craft-picked');
        if (!mats.crafting.length) picked.appendChild(el('span', 'bp-empty', 'Nothing yet. Pick items below to build a shopping list.'));
        // Rarest first (Ultra -> Common, no rarity last); same rarity keeps the order picked
        const itemRank = (name) => {
            const i = dmzSettings.rarities.findIndex(x => x.id === (itemInfo[matKey(name)] || {}).rarity);
            return i < 0 ? -1 : i;
        };
        [...mats.crafting].sort((a, b) => itemRank(b.name) - itemRank(a.name)).forEach(c => {
            const recipe = craftRecipes[matKey(c.name)];
            const pill = el('span', `craft-pill${rarityClass((itemInfo[matKey(c.name)] || {}).rarity)}`);
            pill.title = 'No recipe cost for this item yet';
            pill.appendChild(el('span', 'craft-pill-name', c.name));
            if (recipe) {
                const badge = badgeFor(recipe);
                pill.appendChild(badge);
                // PRINTED takes one off the ×count; it shows while you can print one (even when ×2 isn't READY)
                const printed = printedButton(recipe.name, rerender);
                pill.appendChild(printed);
                printBadges.push(() => {
                    pill.title = `Each one costs: ${costText(recipe)}\n${alone(badge.draw(c.qty))}`;
                    printed.hidden = !canPrintOne(recipe.name);
                });
            }
            const minus = el('button', 'step-button', '−');
            minus.type = 'button';
            minus.title = 'Craft one less';
            minus.disabled = c.qty <= 1;
            minus.addEventListener('click', () => {
                c.qty = Math.max(1, c.qty - 1);
                saveState();
                rerender();
            });
            const plus = el('button', 'step-button', '+');
            plus.type = 'button';
            plus.title = 'Craft one more';
            plus.addEventListener('click', () => {
                c.qty += 1;
                saveState();
                rerender();
            });
            const remove = el('button', 'icon-button', '×');
            remove.type = 'button';
            remove.title = 'Stop crafting this';
            remove.addEventListener('click', () => {
                mats.crafting.splice(mats.crafting.indexOf(c), 1);
                saveState();
                rerender();
            });
            [minus, el('span', 'craft-qty', `×${c.qty}`), plus, remove].forEach(n => pill.appendChild(n));
            picked.appendChild(pill);
        });
        craftBar.appendChild(picked);

        const resetBtn = el('button', 'ghost-button', 'Reset counts');
        resetBtn.type = 'button';
        resetBtn.title = 'Set every HAVE count back to 0 (keeps the list)';
        resetBtn.disabled = !tracked.length;
        resetBtn.addEventListener('click', () => {
            if (!window.confirm('Set every HAVE count back to 0?')) return;
            tracked.forEach(t => { t.have = 0; });
            saveState();
            rerender();
        });
        const clearBtn = el('button', 'ghost-button', 'Clear list');
        clearBtn.type = 'button';
        clearBtn.disabled = !tracked.length && !mats.crafting.length && !trades.length;
        clearBtn.addEventListener('click', () => {
            if (!window.confirm('Stop tracking every material and clear the items and trades you picked?')) return;
            tracked.splice(0, tracked.length);
            mats.crafting.splice(0, mats.crafting.length);
            mats.trades.splice(0, mats.trades.length);
            saveState();
            rerender();
        });
        const listButtons = el('div', 'craft-buttons');
        listButtons.appendChild(resetBtn);
        listButtons.appendChild(clearBtn);
        craftBar.appendChild(listButtons);
        shopSection.appendChild(craftBar);

        // "Trading for": event trades put on the list. The name opens the event, where you tick it when it's done.
        if (trades.length) {
            const tradeBar = el('div', 'mat-toolbar craft-bar trade-bar');
            tradeBar.appendChild(el('span', 'mat-label', 'Trading for'));
            const tradePills = el('div', 'craft-picked');
            trades.forEach(({ ev, task }) => {
                const pill = el('span', `craft-pill trade-pill${rarityClass(task.rarity)}`);
                const name = el('button', 'craft-pill-name', task.name);
                name.type = 'button';
                const costs = {};
                task.cost.forEach(([m, n]) => { costs[matKey(m)] = (costs[matKey(m)] || 0) + n; });
                const badge = printBadge(costs, { verb: 'trade for' });
                printBadges.push(() => {
                    const text = alone(badge.draw());
                    name.title = [`${ev.name}: ${eventClockText(ev)}`, `Costs ${tradeCostText(task)}`, text, task.note, 'Click to open the event'].filter(Boolean).join('\n');
                });
                name.addEventListener('click', () => openEvent(ev.id));
                const remove = el('button', 'icon-button', '×');
                remove.type = 'button';
                remove.title = 'Take this trade off the list';
                remove.setAttribute('aria-label', `Take ${task.name} off the shopping list`);
                remove.addEventListener('click', () => {
                    setTradesListed([tradeKey(ev, task)], false);
                    rerender();
                });
                pill.append(name, badge, remove);
                tradePills.appendChild(pill);
            });
            tradeBar.appendChild(tradePills);
            shopSection.appendChild(tradeBar);
        }

        // Item picker, grouped like the 3D Printer menu and colored by rarity
        const craftPicker = document.createElement('details');
        craftPicker.className = 'craft-picker';
        craftPicker.open = state.ui.craftPickerOpen !== false;
        craftPicker.addEventListener('toggle', () => {
            state.ui.craftPickerOpen = craftPicker.open;
            saveState();
        });
        const recipeList = Object.values(craftRecipes);
        craftPicker.appendChild(el('summary', 'craft-picker-summary', `PICK ITEMS TO CRAFT (${recipeList.length})`));
        const pickedSet = new Set(mats.crafting.map(c => matKey(c.name)));
        const byCategory = {};
        recipeList.forEach(r => {
            const cat = (itemInfo[r.name] || {}).category || 'OTHER';
            (byCategory[cat] = byCategory[cat] || []).push(r);
        });
        // Rarest first inside each group (Ultra -> Common, no rarity last); ties keep data order
        const rarityRank = (name) => {
            const r = (itemInfo[name] || {}).rarity;
            const i = dmzSettings.rarities.findIndex(x => x.id === r);
            return i < 0 ? -1 : i;
        };
        Object.values(byCategory).forEach(list => list.sort((a, b) => rarityRank(b.name) - rarityRank(a.name)));
        const catOrder = [...recipeCategories, ...Object.keys(byCategory).filter(c => !recipeCategories.includes(c))];
        catOrder.filter(cat => byCategory[cat]).forEach(cat => {
            craftPicker.appendChild(el('h4', 'mat-group-label', cat));
            const chips = el('div', 'mat-chips');
            byCategory[cat].forEach(r => {
                const on = pickedSet.has(r.name);
                const chip = el('button', `mat-chip craft-chip${on ? ' tracked' : ''}${rarityClass((itemInfo[r.name] || {}).rarity)}`);
                chip.type = 'button';
                chip.setAttribute('aria-pressed', String(on));
                chip.appendChild(el('span', 'craft-chip-name', r.name));
                chip.appendChild(el('span', 'craft-chip-cost', costText(r)));
                const badge = badgeFor(r);
                chip.appendChild(badge);
                printBadges.push(() => { chip.title = badge.draw().text; });
                chip.addEventListener('click', () => {
                    const i = mats.crafting.findIndex(c => matKey(c.name) === r.name);
                    const adding = i < 0;
                    if (adding) mats.crafting.push({ name: r.name, qty: 1 });
                    else mats.crafting.splice(i, 1);
                    saveState();
                    rerender();
                    showShopToast(adding, r.name, (itemInfo[r.name] || {}).rarity, adding ? `Needs ${costText(r)}` : '');
                });
                chips.appendChild(chip);
            });
            craftPicker.appendChild(chips);
        });
        craftPicker.appendChild(el('p', 'panel-hint',
            'Only items with known costs are listed. Add more under craftingRecipes in mw4-data.js.'));
        pickSection.appendChild(craftPicker);

        // Tracked rows: HAVE (with -/+) and NEED. Typing updates in place so focus isn't lost.
        const numInput = (value, label) => {
            const input = document.createElement('input');
            input.type = 'number';
            input.min = '0';
            input.inputMode = 'numeric';
            input.className = 'text-input mat-num';
            input.value = value;
            input.setAttribute('aria-label', label);
            return input;
        };

        const buildMatRow = (t) => {
            const fromCraft = recipeNeed(t);
            const row = el('div', `mat-row${fromCraft ? ' from-craft' : ''}`);
            const nameWrap = el('div', 'mat-name-wrap');
            nameWrap.appendChild(el('span', `mat-name${rarityClass(rarityOf[matKey(t.name)])}`, t.name));
            if (fromCraft) nameWrap.appendChild(el('span', 'mat-sources', `For ${craftSources[matKey(t.name)].join(', ')}`));
            else if (valuables[matKey(t.name)]) nameWrap.appendChild(el('span', 'mat-sources', sellText(valuables[matKey(t.name)])));
            row.appendChild(nameWrap);

            const haveGroup = el('div', 'mat-counts mat-have');
            haveGroup.appendChild(el('span', 'mat-count-label', 'HAVE'));
            const minus = el('button', 'step-button', '−');
            minus.type = 'button';
            minus.title = 'One less (Shift: 10 less)';
            const haveInput = numInput(t.have, `${t.name} have`);
            const plus = el('button', 'step-button', '+');
            plus.type = 'button';
            plus.title = 'One more (Shift: 10 more)';
            [minus, haveInput, plus].forEach(n => haveGroup.appendChild(n));
            row.appendChild(haveGroup);

            const needGroup = el('div', 'mat-counts mat-need');
            needGroup.appendChild(el('span', 'mat-count-label', 'NEED'));
            const needInput = numInput(fromCraft || t.need || '', `${t.name} need`);
            needInput.placeholder = '–';
            if (fromCraft) {
                needInput.disabled = true;
                needInput.title = 'Worked out from the items and trades you picked';
            }
            needGroup.appendChild(needInput);
            row.appendChild(needGroup);

            const status = el('span', 'mat-status');
            row.appendChild(status);

            const remove = el('button', 'icon-button', '×');
            remove.type = 'button';
            remove.title = fromCraft ? 'Needed for an item or trade you picked: remove that to drop this' : 'Stop tracking';
            remove.disabled = Boolean(fromCraft);
            remove.addEventListener('click', () => {
                if (t.have > 0 && !window.confirm(`Stop tracking "${t.name}"? Your count (${t.have}) will be cleared.`)) return;
                tracked.splice(tracked.indexOf(t), 1);
                saveState();
                rerender();
            });
            row.appendChild(remove);

            const bar = el('div', 'mat-progress');
            const fill = el('div', 'mat-progress-fill');
            bar.appendChild(fill);
            row.appendChild(bar);

            const sync = () => {
                const need = needOf(t);
                const ready = need > 0 && t.have >= need;
                row.classList.toggle('ready', ready);
                row.classList.toggle('no-target', !need);
                status.classList.toggle('no-target', !need);
                minus.disabled = t.have <= 0;
                if (!need) status.textContent = 'NO TARGET';
                else status.textContent = ready ? 'READY' : `${need - t.have} LEFT`;
                fill.style.width = need ? `${Math.min(100, (t.have / need) * 100)}%` : '0%';
                updateReadyPill();
            };

            const step = (dir) => (e) => {
                t.have = Math.max(0, t.have + dir * (e.shiftKey ? 10 : 1));
                haveInput.value = t.have;
                saveState();
                sync();
                updatePrintBadges();
            };
            minus.addEventListener('click', step(-1));
            plus.addEventListener('click', step(1));
            haveInput.addEventListener('input', () => {
                t.have = toCount(haveInput.value);
                saveState();
                sync();
                updatePrintBadges();
            });
            haveInput.addEventListener('change', () => { haveInput.value = t.have; });
            needInput.addEventListener('input', () => {
                t.need = toCount(needInput.value);
                saveState();
                sync();
            });
            needInput.addEventListener('change', () => { needInput.value = t.need || ''; });

            sync();
            return row;
        };

        // The rows scroll inside the shopping list once it gets long (keeps the notepad beside it).
        const list = el('div', 'mat-list shop-list');
        if (!tracked.length) {
            const empty = el('p', 'bp-empty shop-empty', 'Nothing on the list yet. Pick items to craft or materials below, or start with every printer material: ');
            const all = el('button', 'ghost-button mat-bulk-button', `+ ALL PRINTER MATERIALS (${printerMaterials().length})`);
            all.type = 'button';
            all.dataset.bulk = 'empty';
            all.addEventListener('click', () => trackMany(printerMaterials(), 'ALL PRINTER MATERIALS'));
            empty.appendChild(all);
            list.appendChild(empty);
        }
        // Rarest at the top (Ultra -> Common), then materials with no rarity (base resources).
        // Only the display is sorted; same-rarity rows keep the order they were added.
        const materialRank = (t) => {
            const i = dmzSettings.rarities.findIndex(x => x.id === rarityOf[matKey(t.name)]);
            return i < 0 ? -1 : i;
        };
        [...tracked]
            .sort((a, b) => materialRank(b) - materialRank(a))
            .forEach(t => list.appendChild(buildMatRow(t)));
        shopSection.appendChild(list);
        updateReadyPill();
        updatePrintBadges();

        // ----- Material picker -----
        const trackedSet = new Set(tracked.map(t => matKey(t.name)));
        const toggleMaterial = (name) => {
            const i = tracked.findIndex(t => matKey(t.name) === name);
            if (i >= 0) {
                const t = tracked[i];
                if (recipeNeed(t)) {
                    window.alert(`${t.name} is needed for an item or trade you picked. Remove that to stop tracking it.`);
                    return;
                }
                if (t.have > 0 && !window.confirm(`Stop tracking "${t.name}"? Your count (${t.have}) will be cleared.`)) return;
                tracked.splice(i, 1);
            } else {
                tracked.push({ name, have: 0, need: 0 });
            }
            saveState();
            rerender();
            showShopToast(i < 0, name, rarityOf[name]);
        };

        // Adds several rows at once. UNDO takes them off again, except ones you've typed a count into.
        const trackMany = (names, what) => {
            if (!names.length) return;
            names.forEach(name => tracked.push({ name, have: 0, need: 0 }));
            saveState();
            rerender();
            showToast({
                label: `✓ ${names.length} ADDED TO SHOPPING LIST`,
                name: what,
                detail: 'Type in how many of each you have: the READY badges work from those counts.',
                action: 'UNDO',
                actionTitle: 'Take them off the list again (not the ones you\'ve typed a count into)',
                ms: 8000,
                onClick: () => {
                    const list = state.materials.tracked;
                    for (let i = list.length - 1; i >= 0; i--) {
                        const t = list[i];
                        if (names.includes(matKey(t.name)) && !t.have && !t.need && !t.auto) list.splice(i, 1);
                    }
                    saveState();
                    if (rightPanel.querySelector('.shop-section')) renderNotesView();
                }
            });
        };

        const picker = el('div', 'mat-picker');
        picker.appendChild(el('p', 'panel-hint', 'Click a material or valuable to track it. Click it again to stop tracking. The $ is what one sells for (from community sites).'));

        // Track many at once: every material a 3D Printer recipe uses, or only what your recipes use
        const bulk = el('div', 'mat-bulk');
        [
            ['all', '+ ALL PRINTER MATERIALS', 'Every material any 3D Printer recipe costs', printerMaterials()],
            ['mine', '+ FOR MY RECIPES', 'What the recipes you\'ve ticked on Blueprints & Recipes cost', printerMaterials(true)]
        ].forEach(([id, text, what, names]) => {
            const toAdd = names.filter(n => !trackedSet.has(n));
            const b = el('button', 'ghost-button mat-bulk-button', `${text} (${toAdd.length})`);
            b.type = 'button';
            b.dataset.bulk = id;
            b.disabled = !toAdd.length;
            b.title = !names.length ? 'Tick the recipes you have on Blueprints & Recipes first'
                : toAdd.length ? `${what}: adds ${toAdd.length} to your shopping list` : `${what}: all on your shopping list already`;
            b.addEventListener('click', () => trackMany(toAdd, id === 'all' ? 'ALL PRINTER MATERIALS' : 'FOR YOUR RECIPES'));
            bulk.appendChild(b);
        });
        picker.appendChild(bulk);
        materialGroups.forEach(([group, items, isCustom]) => {
            picker.appendChild(el('h4', 'mat-group-label', group));
            const chips = el('div', 'mat-chips');
            items.forEach((item) => {
                const { name, rarity } = item;
                const on = trackedSet.has(name);
                const chip = el('button', `mat-chip${on ? ' tracked' : ''}${rarityClass(rarity)}`, name);
                chip.type = 'button';
                if (rarity) chip.title = rarityLabel[rarity] || rarity.toUpperCase();
                if (item.valuable) {
                    chip.classList.add('valuable');
                    if (item.value) chip.appendChild(el('span', 'mat-chip-value', formatCash(item.value)));
                    chip.title = [chip.title, sellText(item), item.note].filter(Boolean).join(' · ');
                }
                chip.setAttribute('aria-pressed', String(on));
                chip.addEventListener('click', () => toggleMaterial(name));
                if (!isCustom) {
                    chips.appendChild(chip);
                    return;
                }
                // Materials you added can be deleted from the picker
                const wrap = el('span', 'mat-chip-wrap');
                wrap.appendChild(chip);
                wrap.appendChild(buildRemoveButton(name, () => {
                    mats.custom = mats.custom.filter(c => matKey(c.name) !== name);
                }, rerender));
                chips.appendChild(wrap);
            });
            picker.appendChild(chips);
        });

        // Add a material that isn't listed
        const form = el('form', 'bp-form mat-add-form');
        const addInput = document.createElement('input');
        addInput.type = 'text';
        addInput.maxLength = 40;
        addInput.className = 'text-input';
        addInput.placeholder = 'Material not listed? Type it here';
        const addRarity = buildRaritySelect();
        const addBtn = el('button', 'toggle-button small', 'Add & track');
        addBtn.type = 'submit';
        form.appendChild(addInput);
        form.appendChild(addRarity);
        form.appendChild(addBtn);
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const name = matKey(addInput.value);
            if (!name) {
                addInput.focus();
                return;
            }
            const listed = materialGroups.some(([, items]) => items.some(i => i.name === name));
            if (!listed) mats.custom.push({ name, rarity: addRarity.value || '' });
            const alreadyOnList = tracked.some(t => matKey(t.name) === name);
            if (!alreadyOnList) tracked.push({ name, have: 0, need: 0 });
            saveState();
            rerender();
            const rarity = listed ? rarityOf[name] : addRarity.value;
            if (alreadyOnList) {
                showToast({ label: 'ALREADY ON THE SHOPPING LIST', name, rarity, kind: 'info' });
            } else showShopToast(true, name, rarity);
            const next = rightPanel.querySelector('.mat-add-form input');
            if (next) next.focus();
        });
        picker.appendChild(form);
        pickSection.appendChild(picker);
        // Order: [notepad | shopping list], then 3D Printer upgrades, then the pickers
        rightPanel.appendChild(buildUpgradesSection(rarityOf, rerender, valuables));
        rightPanel.appendChild(pickSection);

        rightPanel.scrollTop = keepScroll;
        list.scrollTop = keepListScroll;
    };

    // =========================
    // RIGHT PANEL: CHALLENGES (your own DMZ goals: money, counters, checklists)
    // =========================
    const CHALLENGE_TYPE_LABEL = { money: 'MONEY', count: 'COUNTER', list: 'CHECKLIST' };
    const challengeTemplates = dmzSettings.challengeTemplates || [];

    // "250k", "$1,500,000", "1.5m" -> number (NaN if it can't be read)
    const parseMoney = (str) => {
        const m = String(str).trim().toLowerCase().replace(/[$,\s]/g, '').match(/^(\d+(?:\.\d+)?)([km]?)$/);
        if (!m) return NaN;
        const mult = m[2] === 'k' ? 1e3 : m[2] === 'm' ? 1e6 : 1;
        return Math.round(parseFloat(m[1]) * mult);
    };
    const fmtMoney = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
    const fmtMoneyShort = (n) => {
        if (n >= 1e6) return `$${+(n / 1e6).toFixed(2)}M`;
        if (n >= 1e3) return `$${+(n / 1e3).toFixed(1)}K`;
        return `$${n}`;
    };

    const challengeProgress = (c) => (c.type === 'list'
        ? { done: c.items.filter(i => i.done).length, total: c.items.length }
        : { done: c.current, total: c.target });
    const isChallengeDone = (c) => {
        const { done, total } = challengeProgress(c);
        return total > 0 && done >= total;
    };
    // Stamp the moment a challenge is finished (cleared again if it drops back under)
    const touchCompletion = (c) => {
        const done = isChallengeDone(c);
        if (done && !c.completedAt) c.completedAt = Date.now();
        if (!done) c.completedAt = 0;
    };

    // =========================
    // RIGHT PANEL: EVENTS (live countdowns, reward counters, event camos)
    // =========================
    // Events come from mw4-data.js (events + seasonInfo). Times are stored with their time
    // zone and shown in your own local time. A weekly event (e.g. Joint Fire) repeats from
    // its first start every 7 days.
    const eventList = () => appData.events || [];
    const EVENT_MODE_TAG = { mp: 'MP', dmz: 'DMZ', wz: 'WZ' };
    const HOUR = 3600000, DAY = 24 * HOUR, WEEK = 7 * DAY;
    const eventTimes = (ev, now = Date.now()) => {
        let start, end;
        if (ev.weekly) {
            const first = Date.parse(ev.weekly.first);
            const length = (ev.weekly.hours || 24) * HOUR;
            const k = Math.max(0, Math.floor((now - first) / WEEK));
            start = first + k * WEEK;
            if (now >= start + length) start += WEEK;
            end = start + length;
        } else {
            start = Date.parse(ev.start);
            end = ev.end ? Date.parse(ev.end) : null;
        }
        const status = now < start ? 'upcoming' : (end === null || now < end) ? 'live' : 'ended';
        return { start, end, status, endingSoon: status === 'live' && end !== null && end - now < 2 * DAY };
    };
    const fmtSpan = (ms) => {
        const m = Math.max(1, Math.round(ms / 60000));
        const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), min = m % 60;
        if (d) return `${d}D ${h}H`;
        if (h) return `${h}H ${min}M`;
        return `${min}M`;
    };
    const fmtWhen = (ms, withTime = true) => new Date(ms).toLocaleString(undefined, withTime
        ? { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }
        : { weekday: 'short', day: 'numeric', month: 'short' });
    const eventClockText = (ev, now = Date.now()) => {
        const t = eventTimes(ev, now);
        const about = ev.timeUnknown ? '~' : ''; // no time announced: counted from 10 AM PT
        if (t.status === 'upcoming') return `STARTS IN ${about}${fmtSpan(t.start - now)}`;
        if (t.status === 'live') return t.end === null ? 'LIVE · NO END DATE YET' : `LIVE · ENDS IN ${about}${fmtSpan(t.end - now)}`;
        return `ENDED ${fmtWhen(t.end, false).toUpperCase()}`;
    };
    const getEventState = (id) => ({ count: 0, camos: {}, tasks: {}, ...(state.events[id] || {}) });
    const setEventState = (id, patch) => {
        state.events[id] = { ...getEventState(id), ...patch };
        saveState();
    };
    // An "auto" camo (e.g. a mastery camo) is done once every other camo of the event is ticked
    const eventCamoDone = (ev, camo) => {
        const ticks = getEventState(ev.id).camos;
        if (camo.auto === 'all') return (ev.camos || []).filter(c => c.auto !== 'all').every(c => ticks[c.id]);
        return Boolean(ticks[camo.id]);
    };
    // Event tasks (e.g. the Resupply Run trades): tick each one; an "auto" task ticks itself when the rest are done
    const eventTaskDone = (ev, task) => {
        const ticks = getEventState(ev.id).tasks || {};
        if (task.auto === 'all') return (ev.tasks || []).filter(t => t.auto !== 'all').every(t => ticks[t.id]);
        return Boolean(ticks[task.id]);
    };
    // ----- Trades on the shopping list (DMZ > NOTES & MATERIALS) -----
    // Only the trade is saved; its costs come from the event data, so a corrected cost reaches the list.
    // A trade that's ticked, or whose event is over, needs nothing.
    const tradeKey = (ev, task) => `${ev.id}/${task.id}`;
    const tradeListed = (key) => state.materials.trades.includes(key);
    const tradeOpen = (ev, task) => task.auto !== 'all' && (task.cost || []).length > 0
        && eventTimes(ev).status !== 'ended' && !eventTaskDone(ev, task);
    const listedTrades = () => eventList().flatMap(ev => (ev.tasks || [])
        .filter(task => tradeListed(tradeKey(ev, task)) && tradeOpen(ev, task)).map(task => ({ ev, task })));
    const tradeCostText = (task) => task.cost.map(([name, qty]) => `${qty} ${name}`).join(' · ');
    const setTradesListed = (keys, on) => {
        const kept = state.materials.trades.filter(k => !keys.includes(k));
        state.materials.trades = on ? [...kept, ...keys] : kept;
        saveState();
    };
    // Ticking a trade that's on the list takes what it cost off your HAVE counts (you handed it in).
    // Unticking it, or UNDO, gives that back.
    const tradeSpent = {}; // [trade key] = { MATERIAL: how many came off } since the app was opened
    const setTaskDone = (ev, task, done) => {
        const key = tradeKey(ev, task);
        const spend = done && tradeListed(key) && tradeOpen(ev, task);
        const tasks = { ...(getEventState(ev.id).tasks || {}) };
        if (done) tasks[task.id] = true;
        else delete tasks[task.id];
        const tracked = state.materials.tracked;
        if (spend) {
            const spent = {};
            task.cost.forEach(([name, qty]) => {
                const row = tracked.find(t => matKey(t.name) === matKey(name));
                const n = row ? Math.min(row.have, qty) : 0;
                if (!n) return;
                row.have -= n;
                spent[matKey(name)] = n;
            });
            tradeSpent[key] = spent;
        } else if (!done && tradeSpent[key]) {
            Object.entries(tradeSpent[key]).forEach(([m, n]) => {
                const row = tracked.find(t => matKey(t.name) === m);
                if (row) row.have += n;
                else tracked.push({ name: m, have: n, need: 0, auto: true });
            });
            delete tradeSpent[key];
        }
        setEventState(ev.id, { tasks });
        render({ keepScroll: true });
        if (!spend) return;
        const off = Object.entries(tradeSpent[key]).map(([m, n]) => `${n} ${m}`);
        showToast({
            label: '✓ TRADE DONE · OFF THE SHOPPING LIST',
            name: task.name,
            rarity: task.rarity,
            detail: off.length ? `Taken off your counts: ${off.join(' · ')}` : '',
            action: 'UNDO',
            actionTitle: 'Untick the trade and put your counts back',
            onClick: () => { if (eventTaskDone(ev, task)) setTaskDone(ev, task, false); },
            ms: 8000
        });
    };
    // "+ SHOPPING LIST" on a trade, or "+ ALL TO SHOPPING LIST" for every trade still to do
    const tradeListButton = (ev, tasks, all = false) => {
        const keys = tasks.map(t => tradeKey(ev, t));
        const on = keys.every(tradeListed);
        const id = all ? `${ev.id}/*` : keys[0];
        const b = el('button', `ghost-button trade-list-button${on ? ' on' : ''}`,
            all ? (on ? '✓ ALL ON SHOPPING LIST' : '+ ALL TO SHOPPING LIST') : (on ? '✓ ON SHOPPING LIST' : '+ SHOPPING LIST'));
        b.type = 'button';
        b.dataset.trade = id;
        b.setAttribute('aria-pressed', String(on));
        b.setAttribute('aria-label', `${all ? 'All trades' : tasks[0].name}: on the shopping list`);
        b.title = on ? 'Take it off the shopping list' : 'Add what it costs to your shopping list (DMZ > NOTES & MATERIALS)';
        b.addEventListener('click', (e) => {
            e.preventDefault(); // it sits in the trade's own tick box label
            setTradesListed(keys, !on);
            render({ keepScroll: true });
            const again = rightPanel.querySelector(`[data-trade="${id}"]`);
            if (again) again.focus({ preventScroll: true });
            if (all) showShopToast(!on, plural(tasks.length, 'trade'), '', ev.name);
            else showShopToast(!on, tasks[0].name, tasks[0].rarity, on ? '' : `Needs ${tradeCostText(tasks[0])}`);
        });
        return b;
    };
    // Open the EVENTS page at one event
    const openEvent = (id) => {
        Object.assign(state.ui, { mode: EVENTS_MODE, view: 'detail', eventFilter: 'all', eventMode: 'all' });
        saveState();
        render();
        const card = rightPanel.querySelector(`.event-card[data-event="${id}"]`);
        if (card) card.scrollIntoView({ block: 'start' });
    };
    const ENDED_SHOWN_DAYS = 21; // ended events stay listed this long

    // The events the page can list (ended ones drop off after a while), with their times
    const listedEvents = (now) => eventList().map(ev => ({ ev, t: eventTimes(ev, now) }))
        .filter(({ t }) => t.status !== 'ended' || now - t.end < ENDED_SHOWN_DAYS * DAY);
    const eventInMode = (ev, mode) => mode === 'all' || (ev.modes || []).includes(mode);

    // ----- EVENTS: its filters, in the sidebar on its left (#eventsNav) -----
    const EVENT_FILTERS = [['all', 'ALL EVENTS'], ['live', 'LIVE'], ['upcoming', 'UPCOMING'], ['ended', 'ENDED']];
    const EVENT_MODES = [['all', 'ALL MODES'], ['mp', 'MULTIPLAYER'], ['dmz', 'DMZ'], ['wz', 'WARZONE']];
    const EVENT_ICONS = {
        all: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
        live: '<circle cx="12" cy="12" r="2.5"/><path d="M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 7.5a6.4 6.4 0 0 1 0 9M4.5 4.5a10.6 10.6 0 0 0 0 15M19.5 4.5a10.6 10.6 0 0 1 0 15"/>',
        upcoming: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
        ended: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
        'mode-all': '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 12.5l9 5 9-5M3 17l9 5 9-5"/>',
        'mode-mp': '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M15.5 4.8a3.5 3.5 0 0 1 0 6.4M18 14.5c2.2.8 3.5 2.6 3.5 5.5"/>',
        'mode-dmz': '<circle cx="12" cy="12" r="7"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>',
        'mode-wz': '<path d="M3 11a9 8 0 0 1 18 0z"/><path d="M3 11l8 8M21 11l-8 8M12 11v8"/><path d="M10.5 19h3v3h-3z"/>'
    };
    const eventsNav = document.getElementById('eventsNav');
    const nextNav = document.getElementById('nextNav');
    const renderEventsNav = () => {
        const now = Date.now(), all = listedEvents(now);
        const { eventFilter, eventMode } = state.ui;
        // Each number is how many events you'd see there, with the other filter left as it is
        const inMode = all.filter(x => eventInMode(x.ev, eventMode));
        const inFilter = all.filter(x => eventFilter === 'all' || x.t.status === eventFilter);
        const having = (status) => inMode.filter(x => x.t.status === status);
        const soon = having('live').filter(x => x.t.endingSoon).length;
        const meta = {
            all: plural(inMode.length, 'event'),
            live: `${having('live').length} on now${soon ? ` · ${soon} ending within 48h` : ''}`,
            upcoming: `${having('upcoming').length} coming up`,
            ended: `${having('ended').length} in the last ${Math.round(ENDED_SHOWN_DAYS / 7)} weeks`
        };
        const pick = (key, value) => () => { state.ui[key] = value; saveState(); render(); };
        renderSideNav(eventsNav, {
            title: EVENTS_LABEL,
            foldKey: 'eventsNavCollapsed',
            what: 'filter',
            current: 'true',
            groups: [
                {
                    items: EVENT_FILTERS.map(([id, label]) => ({
                        id, label, meta: meta[id], icon: EVENT_ICONS[id], active: eventFilter === id,
                        warn: id === 'live' && soon > 0, onClick: pick('eventFilter', id)
                    }))
                },
                {
                    label: 'MODE',
                    items: EVENT_MODES.map(([id, label]) => ({
                        id: `mode-${id}`, label, meta: plural(inFilter.filter(x => eventInMode(x.ev, id)).length, 'event'),
                        icon: EVENT_ICONS[`mode-${id}`], active: eventMode === id, onClick: pick('eventMode', id)
                    }))
                }
            ]
        });
    };

    const renderEvents = () => {
        rightPanel.innerHTML = '';
        const now = Date.now();
        const all = listedEvents(now);
        const season = appData.seasonInfo;

        // One slim line: what's shown, the season, and your event camos. The filters are in the sidebar.
        const header = el('div', 'right-panel-header pinned-header events-header');
        const titleRow = el('div', 'title-row');
        const mode = EVENT_MODES.find(([id]) => id === state.ui.eventMode);
        const title = el('h2', null, EVENT_FILTERS.find(([id]) => id === state.ui.eventFilter)[1]);
        if (mode[0] !== 'all') title.appendChild(el('span', 'event-title-mode', mode[1]));
        titleRow.appendChild(title);
        if (season) {
            const line = el('p', 'event-season');
            line.appendChild(el('strong', null, season.name));
            if (season.note) line.appendChild(document.createTextNode(` · ${season.note}`));
            titleRow.appendChild(line);
        }
        const modeOk = (ev) => eventInMode(ev, state.ui.eventMode);
        const camoEvents = all.filter(x => x.t.status !== 'ended' && (x.ev.camos || []).length);
        const camoTotal = camoEvents.reduce((n, x) => n + x.ev.camos.length, 0);
        const camoDone = camoEvents.reduce((n, x) => n + x.ev.camos.filter(c => eventCamoDone(x.ev, c)).length, 0);
        if (camoTotal) {
            const chip = el('span', `event-camo-total${camoDone === camoTotal ? ' complete' : ''}`, 'EVENT CAMOS ');
            chip.appendChild(el('strong', null, `${camoDone}/${camoTotal}`));
            chip.title = 'Camos ticked on the live and upcoming events';
            titleRow.appendChild(chip);
        }
        header.appendChild(titleRow);
        rightPanel.appendChild(header);

        const sections = [
            ['live', 'LIVE NOW', x => x.t.status === 'live' && !x.ev.weekly, (a, b) => (a.t.end ?? Infinity) - (b.t.end ?? Infinity)],
            ['upcoming', 'UPCOMING', x => x.t.status === 'upcoming' && !x.ev.weekly, (a, b) => a.t.start - b.t.start],
            ['weekly', 'EVERY WEEK', x => x.ev.weekly, (a, b) => a.t.start - b.t.start],
            ['ended', 'ENDED', x => x.t.status === 'ended' && !x.ev.weekly, (a, b) => b.t.end - a.t.end]
        ];
        const showSection = (key) => state.ui.eventFilter === 'all' || state.ui.eventFilter === key
            || (key === 'weekly' && state.ui.eventFilter !== 'ended');
        let shown = 0;
        sections.forEach(([key, label, test, sort]) => {
            if (!showSection(key)) return;
            const items = all.filter(test).filter(x => modeOk(x.ev))
                .filter(x => key !== 'weekly' || state.ui.eventFilter === 'all' || x.t.status === state.ui.eventFilter)
                .sort(sort);
            if (!items.length) return;
            shown += items.length;
            const heading = el('h3', `camo-section event-heading event-heading-${key}`, label);
            heading.appendChild(el('span', 'recipe-count', `${items.length}`));
            rightPanel.appendChild(heading);
            const list = el('div', 'event-list');
            items.forEach(({ ev, t }) => list.appendChild(buildEventCard(ev, t, now)));
            rightPanel.appendChild(list);
        });
        if (!shown) rightPanel.appendChild(el('p', 'bp-empty', 'No events match this filter.'));
        rightPanel.appendChild(el('p', 'event-footnote', 'Countdowns are in your local time. Count event rewards and tick event camos as you earn them.'));
        if (appData.eventsChecked) rightPanel.appendChild(el('p', 'event-footnote', appData.eventsChecked));
        if (appData.liveEventsUpdated) rightPanel.appendChild(el('p', 'event-footnote', `Live event updates (live-events folder) last checked ${appData.liveEventsUpdated}.`));
    };

    const buildEventCard = (ev, t, now) => {
        const card = el('article', `event-card event-${t.status}${t.endingSoon ? ' ending-soon' : ''}`);
        card.dataset.event = ev.id;
        card.dataset.status = t.status;

        const top = el('div', 'event-card-top');
        const titleWrap = el('div', 'event-title-wrap');
        titleWrap.appendChild(el('span', 'event-name', ev.name));
        const tags = el('span', 'event-tags');
        (ev.modes || []).forEach(m => tags.appendChild(el('span', `event-mode-tag mode-${m}`, EVENT_MODE_TAG[m] || m.toUpperCase())));
        if (ev.kind) tags.appendChild(el('span', 'event-kind', ev.kind.toUpperCase()));
        titleWrap.appendChild(tags);
        top.appendChild(titleWrap);
        const clock = el('span', `event-clock clock-${t.status}`, eventClockText(ev, now));
        clock.dataset.event = ev.id;
        top.appendChild(clock);
        card.appendChild(top);

        // When, in your local time, plus a bar showing how much of the event has gone by
        const when = el('p', 'event-when');
        const withTime = !ev.timeUnknown;
        if (ev.weekly) when.textContent = `${ev.weekly.label || 'Every week'} · ${t.status === 'live' ? 'now until' : 'next'} ${fmtWhen(t.status === 'live' ? t.end : t.start, withTime)}${withTime ? ' (your time)' : ''}`;
        else when.textContent = `${fmtWhen(t.start, withTime)} → ${t.end === null ? (ev.endNote || 'end not announced') : fmtWhen(t.end, withTime)}${withTime ? ' (your time)' : ''}`;
        card.appendChild(when);
        if (ev.timeNote) card.appendChild(el('p', 'event-note event-time-note', ev.timeNote));
        if (t.status === 'live' && t.end !== null) {
            const bar = el('div', 'mat-progress event-progress');
            const fill = el('div', 'mat-progress-fill');
            fill.style.width = `${Math.min(100, Math.max(0, ((now - t.start) / (t.end - t.start)) * 100)).toFixed(1)}%`;
            bar.appendChild(fill);
            card.appendChild(bar);
        }
        if (ev.summary) card.appendChild(el('p', 'event-summary', ev.summary));

        // Reward counter (e.g. cores or helmets exfilled): tiers light up as you reach them
        const rewards = ev.rewards || [];
        if (ev.counter) {
            const es = getEventState(ev.id);
            const box = el('div', 'event-counter');
            box.appendChild(el('span', 'boss-counter-label', ev.counter.label));
            const row = el('div', 'boss-counter-row');
            const set = (n) => { setEventState(ev.id, { count: toCount(n) }); render({ keepScroll: true }); };
            const minus = el('button', 'ghost-button boss-counter-btn', '−');
            minus.type = 'button';
            minus.setAttribute('aria-label', `${ev.counter.label}: one less`);
            minus.addEventListener('click', () => set(es.count - 1));
            const input = document.createElement('input');
            input.type = 'number';
            input.min = '0';
            input.className = 'boss-counter-input event-counter-input';
            input.value = String(es.count);
            input.setAttribute('aria-label', ev.counter.label);
            input.addEventListener('change', () => set(input.value));
            const plus = el('button', 'ghost-button boss-counter-btn', '+');
            plus.type = 'button';
            plus.setAttribute('aria-label', `${ev.counter.label}: one more`);
            plus.addEventListener('click', () => set(es.count + 1));
            [minus, input, plus].forEach(n => row.appendChild(n));
            box.appendChild(row);
            const next = rewards.find(r => typeof r.at === 'number' && r.at > es.count);
            box.appendChild(el('span', 'event-next', next
                ? `Next: ${next.at} → ${next.text} (${next.at - es.count} to go)`
                : 'Every reward reached'));
            card.appendChild(box);
        }
        if (rewards.length) {
            card.appendChild(el('p', 'boss-drop-label', ev.counter ? 'REWARDS' : 'REWARDS'));
            const list = el('ul', 'event-rewards');
            const count = getEventState(ev.id).count;
            rewards.forEach(r => {
                const reached = ev.counter && typeof r.at === 'number' && count >= r.at;
                const li = el('li', `event-reward${reached ? ' reached' : ''}`);
                if (typeof r.at === 'number') li.appendChild(el('span', 'event-reward-at', reached ? `✓ ${r.at}` : `${r.at}`));
                li.appendChild(el('span', 'event-reward-text', r.text));
                list.appendChild(li);
            });
            card.appendChild(list);
        }

        // Event camos: tick each one; an "auto" camo ticks itself when the rest are done
        if ((ev.camos || []).length) {
            const done = ev.camos.filter(c => eventCamoDone(ev, c)).length;
            const label = el('p', 'boss-drop-label event-camo-label', 'EVENT CAMOS');
            label.appendChild(el('span', `recipe-count${done === ev.camos.length ? ' complete' : ''}`, `${done}/${ev.camos.length}`));
            card.appendChild(label);
            const list = el('div', 'event-camos');
            ev.camos.forEach(camo => {
                const isDone = eventCamoDone(ev, camo);
                const row = el('label', `event-camo${isDone ? ' done' : ''}${camo.auto ? ' auto' : ''}`);
                const box = document.createElement('input');
                box.type = 'checkbox';
                box.checked = isDone;
                box.disabled = camo.auto === 'all';
                box.addEventListener('change', () => {
                    const camos = { ...getEventState(ev.id).camos };
                    if (box.checked) camos[camo.id] = true;
                    else delete camos[camo.id];
                    setEventState(ev.id, { camos });
                    render({ keepScroll: true });
                });
                row.appendChild(box);
                const body = el('div', 'event-camo-body');
                const nameLine = el('span', 'event-camo-name', camo.name);
                if (camo.group) nameLine.appendChild(el('span', 'event-camo-group', camo.group));
                body.appendChild(nameLine);
                const modes = state.ui.eventMode === 'all' ? Object.keys(camo.challenge || {}) : [state.ui.eventMode].filter(m => (camo.challenge || {})[m]);
                modes.forEach(m => {
                    const line = el('span', 'event-camo-text');
                    line.appendChild(el('span', `event-mode-tag mode-${m}`, EVENT_MODE_TAG[m] || m.toUpperCase()));
                    line.appendChild(document.createTextNode(` ${camo.challenge[m]}`));
                    body.appendChild(line);
                });
                if (camo.note) body.appendChild(el('span', 'event-note', camo.note));
                row.appendChild(body);
                list.appendChild(row);
            });
            card.appendChild(list);
        }

        // Event tasks: tick each (e.g. a trade); costs show as material chips, coloured by rarity when known
        if ((ev.tasks || []).length) {
            const done = ev.tasks.filter(t => eventTaskDone(ev, t)).length;
            const label = el('p', 'boss-drop-label event-camo-label', ev.tasksLabel || 'TASKS');
            label.appendChild(el('span', `recipe-count${done === ev.tasks.length ? ' complete' : ''}`, `${done}/${ev.tasks.length}`));
            const open = ev.tasks.filter(t => tradeOpen(ev, t));
            if (open.length > 1) label.appendChild(tradeListButton(ev, open, true));
            card.appendChild(label);
            const rarityOfMat = Object.fromEntries(getMaterialGroups().flatMap(([, items]) => items.map(i => [i.name, i.rarity])));
            const list = el('div', 'event-camos event-tasks');
            ev.tasks.forEach(task => {
                const isDone = eventTaskDone(ev, task);
                const row = el('label', `event-camo event-task${isDone ? ' done' : ''}${task.auto ? ' auto' : ''}`);
                const box = document.createElement('input');
                box.type = 'checkbox';
                box.checked = isDone;
                box.disabled = task.auto === 'all';
                box.setAttribute('aria-label', `${task.name}: done`);
                box.addEventListener('change', () => setTaskDone(ev, task, box.checked));
                row.appendChild(box);
                const body = el('div', 'event-camo-body');
                const nameLine = el('span', `event-camo-name${rarityClass(task.rarity)}`, task.name);
                if (task.type) nameLine.appendChild(el('span', 'event-camo-group', task.type));
                body.appendChild(nameLine);
                if ((task.cost || []).length) {
                    const costs = el('span', 'event-task-costs');
                    costs.appendChild(el('span', 'event-task-costs-label', 'COSTS'));
                    task.cost.forEach(([name, qty, rarity]) => {
                        const r = rarityOfMat[matKey(name)] || rarity;
                        costs.appendChild(el('span', `mat-chip event-task-chip${rarityClass(r)}`, `${qty} ${name}`));
                    });
                    if (tradeOpen(ev, task)) costs.appendChild(tradeListButton(ev, [task]));
                    body.appendChild(costs);
                }
                if (task.note) body.appendChild(el('span', 'event-note', task.note));
                row.appendChild(body);
                list.appendChild(row);
            });
            card.appendChild(list);
        }

        (ev.notes || []).forEach(n => card.appendChild(el('p', 'event-note', n)));
        if (ev.verify) card.appendChild(el('p', 'upg-verify event-verify', `⚠ ${ev.verify}`));
        if (ev.sources) card.appendChild(el('p', 'event-sources', `Sources: ${ev.sources}`));
        if (ev.live) card.appendChild(el('p', 'event-sources event-live-note', `LIVE UPDATE${ev.checked ? ` · checked ${ev.checked}` : ''}`));
        return card;
    };

    // Keep the countdowns ticking. If an event starts, ends or gets to its last
    // 48 hours (amber), redraw the page.
    setInterval(() => {
        updateTabs();
        if (state.ui.mode !== EVENTS_MODE || state.ui.view !== 'detail') return;
        const now = Date.now();
        let moved = false;
        rightPanel.querySelectorAll('.event-card').forEach(card => {
            const ev = eventList().find(e => e.id === card.dataset.event);
            if (!ev) return;
            const t = eventTimes(ev, now);
            if (t.status !== card.dataset.status || t.endingSoon !== card.classList.contains('ending-soon')) moved = true;
            const clock = card.querySelector('.event-clock');
            if (clock) clock.textContent = eventClockText(ev, now);
        });
        if (moved) render({ keepScroll: true });
    }, 30000);

    const renderChallenges = () => {
        const keepScroll = rightPanel.scrollTop;
        rightPanel.innerHTML = '';
        const rerender = () => renderChallenges();
        const all = state.challenges;
        const commit = (c) => {
            touchCompletion(c);
            saveState();
            rerender();
        };

        // ----- Header + stats -----
        const header = el('div', 'right-panel-header');
        header.appendChild(el('h2', null, CHALLENGE_LABEL));
        header.appendChild(el('p', 'panel-subtitle', 'Set your own DMZ goals: cash to bank, compounds to loot, lieutenants to take out.'));
        rightPanel.appendChild(header);

        const active = all.filter(c => !isChallengeDone(c));
        const finished = all.filter(isChallengeDone).sort((a, b) => b.completedAt - a.completedAt);
        const statItems = [['In progress', `${active.length}`], ['Completed', `${finished.length}`]];
        const moneyGoals = active.filter(c => c.type === 'money');
        if (moneyGoals.length) {
            const cur = moneyGoals.reduce((s, c) => s + c.current, 0);
            const tgt = moneyGoals.reduce((s, c) => s + c.target, 0);
            statItems.push(['Cash goals in progress', `${fmtMoneyShort(cur)} / ${fmtMoneyShort(tgt)}`]);
        }
        rightPanel.appendChild(buildStatCards(statItems));

        // ----- Add form -----
        const form = el('form', 'bp-add-form chal-form');
        let formType = state.ui.challengeType;

        const typeRow = el('div', 'chal-form-row');
        const typeWrap = el('div', 'segmented');
        const typeBtns = {};
        CHALLENGE_TYPES.forEach(t => {
            const b = el('button', 'segment', CHALLENGE_TYPE_LABEL[t]);
            b.type = 'button';
            b.addEventListener('click', () => setType(t));
            typeBtns[t] = b;
            typeWrap.appendChild(b);
        });
        typeRow.appendChild(typeWrap);
        const typeHint = el('span', 'chal-type-hint');
        typeRow.appendChild(typeHint);
        form.appendChild(typeRow);

        const textInput = (placeholder, maxLength = 60) => {
            const input = document.createElement('input');
            input.type = 'text';
            input.className = 'text-input';
            input.maxLength = maxLength;
            input.placeholder = placeholder;
            return input;
        };

        const mainRow = el('div', 'chal-form-row');
        const titleInput = textInput('Challenge name');
        mainRow.appendChild(titleInput);

        const moneyInput = textInput('Goal amount (e.g. 500k, 1.5m)', 20);
        moneyInput.classList.add('chal-short');
        const countInput = document.createElement('input');
        countInput.type = 'number';
        countInput.min = '1';
        countInput.className = 'text-input chal-short';
        countInput.placeholder = 'Target (e.g. 5)';
        const unitInput = textInput('Counting what? (e.g. compounds)', 30);
        unitInput.classList.add('chal-short');
        [moneyInput, countInput, unitInput].forEach(n => mainRow.appendChild(n));
        form.appendChild(mainRow);

        const itemsInput = el('textarea', 'text-input chal-items-input');
        itemsInput.rows = 3;
        itemsInput.placeholder = 'Things to check off, one per line (e.g. lieutenant names, compounds). You can add more later.';
        form.appendChild(itemsInput);

        const lastRow = el('div', 'chal-form-row');
        const noteInput = textInput('Note (optional): map, squad, reward...', 120);
        const addBtn = el('button', 'toggle-button small', 'Add challenge');
        addBtn.type = 'submit';
        lastRow.appendChild(noteInput);
        lastRow.appendChild(addBtn);
        form.appendChild(lastRow);

        const TYPE_HINTS = {
            money: 'A cash total to reach. Log what you extract with.',
            count: 'Count up to a number: compounds, extracts, contracts...',
            list: 'Specific things to check off: lieutenants, key rooms...'
        };
        const setType = (t) => {
            formType = t;
            state.ui.challengeType = t;
            saveState();
            Object.entries(typeBtns).forEach(([k, b]) => b.classList.toggle('active', k === t));
            moneyInput.hidden = t !== 'money';
            countInput.hidden = t !== 'count';
            unitInput.hidden = t !== 'count';
            itemsInput.hidden = t !== 'list';
            typeHint.textContent = TYPE_HINTS[t];
        };
        setType(formType);

        // Quick start templates (edit them in mw4-data.js -> challengeTemplates)
        if (challengeTemplates.length) {
            const tplRow = el('div', 'chal-templates');
            tplRow.appendChild(el('span', 'legend-title', 'Quick start:'));
            challengeTemplates.forEach(tpl => {
                if (!CHALLENGE_TYPES.includes(tpl.type)) return;
                const b = el('button', `chal-template chal-type-${tpl.type}`, tpl.title);
                b.type = 'button';
                b.title = `Fill in the form as a ${CHALLENGE_TYPE_LABEL[tpl.type].toLowerCase()} challenge`;
                b.addEventListener('click', () => {
                    setType(tpl.type);
                    titleInput.value = tpl.title;
                    moneyInput.value = tpl.type === 'money' && tpl.target ? fmtMoney(tpl.target) : '';
                    countInput.value = tpl.type === 'count' && tpl.target ? tpl.target : '';
                    unitInput.value = tpl.unit || '';
                    itemsInput.value = (tpl.items || []).join('\n');
                    (tpl.type === 'list' ? itemsInput : titleInput).focus();
                });
                tplRow.appendChild(b);
            });
            form.insertBefore(tplRow, form.firstChild);
        }

        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const title = titleInput.value.trim();
            if (!title) {
                titleInput.focus();
                return;
            }
            const c = {
                id: newId(), title, type: formType, target: 0, current: 0, unit: '', items: [],
                note: noteInput.value.trim(), createdAt: Date.now(), completedAt: 0
            };
            if (formType === 'money') {
                const amount = parseMoney(moneyInput.value);
                if (!(amount > 0)) {
                    window.alert('Enter a cash goal, like 500000, 500k, or 1.5m.');
                    moneyInput.focus();
                    return;
                }
                c.target = amount;
            } else if (formType === 'count') {
                const target = toCount(countInput.value);
                if (target < 1) {
                    window.alert('Enter how many you want to reach (1 or more).');
                    countInput.focus();
                    return;
                }
                c.target = target;
                c.unit = unitInput.value.trim();
            } else {
                c.items = itemsInput.value.split('\n').map(s => s.trim()).filter(Boolean).map(name => ({ name, done: false }));
            }
            state.challenges.push(c);
            saveState();
            rerender();
            const next = rightPanel.querySelector('.chal-form input[type="text"]');
            if (next) next.focus();
        });
        rightPanel.appendChild(form);

        // ----- Filter -----
        const filter = state.ui.challengeFilter;
        const filterRow = el('div', 'bp-filter-row');
        filterRow.appendChild(el('span', 'legend-title', 'Show:'));
        filterRow.appendChild(buildSegmented(
            [['all', 'ALL'], ['active', 'IN PROGRESS'], ['done', 'COMPLETED']],
            filter,
            (picked) => {
                state.ui.challengeFilter = picked;
                saveState();
                rerender();
            }
        ));
        rightPanel.appendChild(filterRow);

        // ----- One challenge card -----
        const buildCard = (c) => {
            const done = isChallengeDone(c);
            const { done: have, total } = challengeProgress(c);
            const pct = total ? Math.min(100, (have / total) * 100) : 0;
            const card = el('div', `chal-card chal-type-${c.type}${done ? ' done' : ''}`);

            const top = el('div', 'bp-card-top');
            const titleWrap = el('div', 'chal-title-wrap');
            titleWrap.appendChild(el('span', 'chal-type', CHALLENGE_TYPE_LABEL[c.type]));
            titleWrap.appendChild(el('span', 'chal-title', c.title));
            top.appendChild(titleWrap);
            top.appendChild(buildRemoveButton(c.title, () => {
                state.challenges.splice(state.challenges.indexOf(c), 1);
            }, rerender));
            card.appendChild(top);

            // Progress line
            let progressText;
            if (c.type === 'money') progressText = `${fmtMoney(c.current)} / ${fmtMoney(c.target)}`;
            else if (c.type === 'count') progressText = `${c.current} / ${c.target}${c.unit ? ` ${c.unit}` : ''}`;
            else progressText = total ? `${have} / ${total} checked off` : 'Add things to check off below';
            const progRow = el('div', 'chal-progress-row');
            progRow.appendChild(el('span', 'chal-progress-text', progressText));
            progRow.appendChild(el('span', 'chal-pct', done ? 'DONE' : `${Math.floor(pct)}%`));
            card.appendChild(progRow);
            const bar = el('div', 'chal-bar');
            const fill = el('div', 'chal-bar-fill');
            fill.style.width = `${pct}%`;
            bar.appendChild(fill);
            card.appendChild(bar);

            // Controls per type
            const controls = el('div', 'chal-controls');
            if (c.type === 'money') {
                const amountForm = el('form', 'chal-amount-form');
                const amount = textInput('Amount (e.g. 45k)', 20);
                amount.classList.add('chal-amount');
                const add = el('button', 'ghost-button', '+ Add');
                add.type = 'submit';
                add.title = 'Add this amount (e.g. what you extracted with)';
                const sub = el('button', 'ghost-button', '− Subtract');
                sub.type = 'button';
                const set = el('button', 'ghost-button', 'Set total');
                set.type = 'button';
                set.title = 'Replace the total with this amount';
                const apply = (how) => {
                    const n = parseMoney(amount.value);
                    if (!(n >= 0)) {
                        amount.focus();
                        return;
                    }
                    if (how === 'add') c.current += n;
                    else if (how === 'sub') c.current = Math.max(0, c.current - n);
                    else c.current = n;
                    commit(c);
                };
                amountForm.addEventListener('submit', (e) => {
                    e.preventDefault();
                    apply('add');
                });
                sub.addEventListener('click', () => apply('sub'));
                set.addEventListener('click', () => apply('set'));
                [amount, add, sub, set].forEach(n => amountForm.appendChild(n));
                controls.appendChild(amountForm);

                const quick = el('div', 'chal-quick');
                [10000, 50000, 100000, 250000].forEach(n => {
                    const b = el('button', 'chal-quick-btn', `+${fmtMoneyShort(n)}`);
                    b.type = 'button';
                    b.addEventListener('click', () => {
                        c.current += n;
                        commit(c);
                    });
                    quick.appendChild(b);
                });
                controls.appendChild(quick);
            } else if (c.type === 'count') {
                const minus = el('button', 'step-button', '−');
                minus.type = 'button';
                minus.title = 'One less (Shift: 5 less)';
                minus.disabled = c.current <= 0;
                const plus = el('button', 'step-button', '+');
                plus.type = 'button';
                plus.title = 'One more (Shift: 5 more)';
                const value = document.createElement('input');
                value.type = 'number';
                value.min = '0';
                value.className = 'text-input mat-num';
                value.value = c.current;
                value.setAttribute('aria-label', `${c.title} progress`);
                minus.addEventListener('click', (e) => {
                    c.current = Math.max(0, c.current - (e.shiftKey ? 5 : 1));
                    commit(c);
                });
                plus.addEventListener('click', (e) => {
                    c.current += e.shiftKey ? 5 : 1;
                    commit(c);
                });
                value.addEventListener('change', () => {
                    c.current = toCount(value.value);
                    commit(c);
                });
                const stepper = el('div', 'mat-counts');
                [minus, value, plus].forEach(n => stepper.appendChild(n));
                controls.appendChild(stepper);
                const goal = el('label', 'chal-goal');
                goal.appendChild(el('span', 'mat-count-label', 'GOAL'));
                const goalInput = document.createElement('input');
                goalInput.type = 'number';
                goalInput.min = '1';
                goalInput.className = 'text-input mat-num';
                goalInput.value = c.target;
                goalInput.addEventListener('change', () => {
                    c.target = Math.max(1, toCount(goalInput.value));
                    commit(c);
                });
                goal.appendChild(goalInput);
                controls.appendChild(goal);
            } else {
                const items = el('div', 'chal-items');
                c.items.forEach((item, i) => {
                    const row = el('div', `chal-item${item.done ? ' done' : ''}`);
                    const label = el('label', 'bp-claim');
                    const cb = document.createElement('input');
                    cb.type = 'checkbox';
                    cb.checked = item.done;
                    cb.addEventListener('change', () => {
                        item.done = cb.checked;
                        commit(c);
                    });
                    label.appendChild(cb);
                    label.appendChild(el('span', 'chal-item-name', item.name));
                    row.appendChild(label);
                    const rm = el('button', 'icon-button', '×');
                    rm.type = 'button';
                    rm.title = 'Remove from this list';
                    rm.addEventListener('click', () => {
                        c.items.splice(i, 1);
                        commit(c);
                    });
                    row.appendChild(rm);
                    items.appendChild(row);
                });
                controls.appendChild(items);

                const addItem = el('form', 'chal-amount-form');
                const itemInput = textInput('Add something to check off', 60);
                const itemBtn = el('button', 'ghost-button', '+ Add');
                itemBtn.type = 'submit';
                addItem.appendChild(itemInput);
                addItem.appendChild(itemBtn);
                addItem.addEventListener('submit', (e) => {
                    e.preventDefault();
                    const name = itemInput.value.trim();
                    if (!name) return;
                    c.items.push({ name, done: false });
                    commit(c);
                    const again = rightPanel.querySelector(`[data-chal="${c.id}"] .chal-items + .chal-amount-form input`);
                    if (again) again.focus();
                });
                controls.appendChild(addItem);
            }
            card.appendChild(controls);

            // Note (saves as you type)
            const note = textInput('Add a note...', 120);
            note.classList.add('chal-note');
            note.value = c.note;
            note.addEventListener('input', () => {
                c.note = note.value;
                saveState();
            });
            card.appendChild(note);

            // Finished: when, plus a restart for repeatable goals
            if (done) {
                const footer = el('div', 'chal-footer');
                const when = c.completedAt ? new Date(c.completedAt).toLocaleDateString() : '';
                footer.appendChild(el('span', 'chal-done-tag', `COMPLETED${when ? ` · ${when}` : ''}`));
                const restart = el('button', 'ghost-button', 'Restart');
                restart.type = 'button';
                restart.title = 'Reset progress to do it again (e.g. a weekly goal)';
                restart.addEventListener('click', () => {
                    if (!window.confirm(`Restart "${c.title}" from zero?`)) return;
                    c.current = 0;
                    c.items.forEach(item => { item.done = false; });
                    commit(c);
                });
                footer.appendChild(restart);
                card.appendChild(footer);
            }

            card.dataset.chal = c.id;
            return card;
        };

        const addSection = (title, list, emptyMsg) => {
            const heading = el('h3', 'camo-section recipe-heading', title);
            heading.appendChild(el('span', 'recipe-count', `${list.length}`));
            rightPanel.appendChild(heading);
            if (!list.length) {
                rightPanel.appendChild(el('p', 'bp-empty', emptyMsg));
                return;
            }
            const grid = el('div', 'chal-grid');
            list.forEach(c => grid.appendChild(buildCard(c)));
            rightPanel.appendChild(grid);
        };

        if (filter !== 'done') {
            addSection('IN PROGRESS', active, all.length
                ? 'Nothing in progress. Add a new challenge above.'
                : 'No challenges yet. Pick a quick start above or make your own.');
        }
        if (filter !== 'active') addSection('COMPLETED', finished, 'Nothing completed yet.');

        rightPanel.scrollTop = keepScroll;
    };

    function buildRemoveButton(name, removeFn, rerender) {
        const btn = el('button', 'icon-button', '×');
        btn.type = 'button';
        btn.title = 'Remove';
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!window.confirm(`Remove "${name}"?`)) return;
            removeFn();
            saveState();
            rerender();
        });
        return btn;
    }

    // =========================
    // RIGHT PANEL: DMZ WEAPON DETAIL
    // =========================
    // =========================
    // RIGHT PANEL: KEYS (search every DMZ key; a page per key with exactly where to go)
    // =========================
    // Key data lives in mw4-data.js (dmzSettings.keyAreas + dmzSettings.keys).
    const keyList = () => dmzSettings.keys || [];
    const keyMapLabel = (id) => ((dmzSettings.keyAreas || []).find(a => a.id === id) || {}).label || id.toUpperCase();
    let keyListScroll = null; // where you were in the list, restored by "← All keys"

    // Everything a search can match: name, other spellings, area, floor, grid squares, door, source
    const keySearchText = (k) => [k.name, ...(k.aka || []), k.area, k.floor, ...(k.grids || []), ...keyBuildingNames(k), k.opens, k.directions, k.source, keyMapLabel(k.map)]
        .filter(Boolean).join(' ').toLowerCase();
    // Every word you type has to match somewhere (so "casino vault" or "x01 f4" both work)
    const keyMatches = (k, query) => {
        const words = query.toLowerCase().split(/\s+/).filter(Boolean);
        if (!words.length) return true;
        const text = keySearchText(k);
        return words.every(w => text.includes(w));
    };

    // A rarity label you can't click (the Blueprints one cycles the rarity)
    const rarityBadge = (rarity) => el('span', `rarity-tag ${rarity ? `rarity-${rarity}` : 'rarity-none'}`, rarity ? (rarityLabel[rarity] || rarity.toUpperCase()) : 'RARITY ?');
    // Grid squares as chips. With a map we have (mapId), each one is a button that opens its square on the
    // map. inRow: the chips sit in a card that is a button itself, so Tab skips them and they don't open it.
    const gridChips = (grids, mapId, inRow = false) => {
        const wrap = el('span', 'key-grids');
        (grids || []).forEach(g => wrap.appendChild(squareButton(g, 'key-grid', mapId, inRow) || el('span', 'key-grid', g)));
        return wrap;
    };
    // null when there's no such square on a map we have (X01 has no map yet)
    const squareButton = (square, cls, mapId, inRow = false) => {
        const map = mapId && mapInfo(mapId);
        if (!map || parseSquare(map, square) !== square) return null;
        const b = el('button', `${cls} grid-go`, square);
        b.type = 'button';
        b.title = `Show ${square} on the map`;
        b.setAttribute('aria-label', b.title);
        if (inRow) b.tabIndex = -1;
        b.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            showSquareOnMap(square);
        });
        b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); });
        return b;
    };
    // A line of text whose grid squares ("... Cheongun Village (F4) ...") can be clicked the same way.
    // "level B2" is a basement, not a square. Its brackets and commas stay on the same line as the square.
    const SQUARE_IN_TEXT = /((?<!\b(?:level|floor|basement) )\(?\b[A-Z]\d\b[).,;:]*)/;
    const squaresText = (tag, cls, text, mapId, inRow = false) => {
        const node = el(tag, cls);
        String(text || '').split(SQUARE_IN_TEXT).forEach((part, i) => {
            const [, before, square, after] = (i % 2 && part.match(/^(\(?)(..)(.*)$/)) || [];
            const b = square && squareButton(square, 'grid-link', mapId, inRow);
            if (!b) return node.appendChild(document.createTextNode(part));
            const together = el('span', 'grid-link-text');
            together.append(before, b, after);
            node.appendChild(together);
        });
        return node;
    };

    const openKey = (id) => {
        keyListScroll = { panel: rightPanel.scrollTop, page: window.scrollY };
        state.ui.keyId = id;
        saveState();
        render();
    };

    const renderKeyFinder = () => {
        rightPanel.innerHTML = '';
        const header = buildDmzHeader();
        header.appendChild(el('p', 'panel-subtitle', 'Click a key to see where its door is and how to get it, or PICK several to see them on the map together.'));
        // The keys picked for the map: on the title row, which stays pinned on phones too
        const pickBar = el('div', 'key-pick-bar');
        header.querySelector('.title-row').appendChild(pickBar);
        const drawPickBar = () => {
            pickBar.innerHTML = '';
            pickBar.hidden = !state.ui.mapKeys.length;
            if (pickBar.hidden) return;
            pickBar.appendChild(el('span', 'key-pick-count', `${pickedCount()} picked`));
            const add = (text, cls, aria, fn) => {
                const b = el('button', `ghost-button map-btn ${cls}`, text);
                b.type = 'button';
                b.setAttribute('aria-label', aria);
                b.addEventListener('click', fn);
                pickBar.appendChild(b);
            };
            add('SHOW ON MAP', 'key-pick-show', 'Show every picked key on the map', showPickedOnMap);
            add('CLEAR', 'key-pick-clear', 'Unpick every key', () => clearPickedKeys(() => { drawPickBar(); drawList(); }));
        };
        rightPanel.appendChild(header);

        const bar = el('div', 'key-search-bar');
        const search = document.createElement('input');
        search.type = 'search';
        search.className = 'text-input key-search';
        search.placeholder = 'Search keys (e.g. Counting Room, casino, F4, Deep Vault)';
        search.setAttribute('aria-label', 'Search keys');
        search.value = state.ui.keySearch;
        bar.appendChild(search);
        bar.appendChild(buildSegmented([['all', 'ALL'], ['hajin', 'HAJIN'], ['x01', 'X01']], state.ui.keyMap, (picked) => {
            state.ui.keyMap = picked;
            saveState();
            renderKeyFinder();
            const again = rightPanel.querySelector('.key-search');
            if (again) again.focus();
        }, 'key-map-toggle'));
        header.appendChild(bar);
        const count = el('p', 'key-count');
        header.appendChild(count);

        const listEl = el('div', 'key-results');
        rightPanel.appendChild(listEl);

        // Only the list redraws while you type, so the search box keeps focus
        const drawList = () => {
            listEl.innerHTML = '';
            const inMap = keyList().filter(k => state.ui.keyMap === 'all' || k.map === state.ui.keyMap);
            const shown = inMap.filter(k => keyMatches(k, state.ui.keySearch));
            count.textContent = state.ui.keySearch.trim()
                ? `${shown.length} of ${inMap.length} keys match "${state.ui.keySearch.trim()}"`
                : `${inMap.length} keys`;
            if (!shown.length) {
                listEl.appendChild(el('p', 'bp-empty', 'No keys match that. Try part of the name, a place (e.g. casino, reactor) or a grid square (e.g. F4).'));
                return;
            }
            // Group by map, then by area, in data order
            const groups = [];
            shown.forEach(k => {
                const label = `${keyMapLabel(k.map)} · ${k.area}`;
                let g = groups.find(x => x.label === label);
                if (!g) groups.push(g = { label, keys: [] });
                g.keys.push(k);
            });
            groups.forEach(g => {
                const heading = el('h3', 'camo-section key-group-heading', g.label);
                heading.appendChild(el('span', 'recipe-count', `${g.keys.length}`));
                listEl.appendChild(heading);
                const list = el('div', 'key-list');
                g.keys.forEach(k => {
                    const row = el('div', `key-row${k.rarity ? ` rarity-${k.rarity}` : ''}`);
                    row.tabIndex = 0;
                    row.setAttribute('role', 'button');
                    row.setAttribute('aria-label', `${k.name}: open`);
                    row.dataset.key = k.id;
                    const top = el('div', 'key-row-top');
                    top.appendChild(el('span', 'key-name', k.name));
                    top.appendChild(gridChips(k.grids, k.map, true));
                    row.appendChild(top);
                    row.appendChild(el('p', 'key-row-opens', k.opens));
                    const meta = el('div', 'key-row-meta');
                    meta.appendChild(rarityBadge(k.rarity));
                    if (k.floor) meta.appendChild(el('span', 'key-floor', k.floor));
                    const bNames = keyBuildingNames(k);
                    if (bNames.length) meta.appendChild(el('span', 'key-building', bNames.length > 2 ? `${bNames.length} buildings` : bNames.join(' · ')));
                    if (k.verify) meta.appendChild(el('span', 'key-flag', '⚠ unconfirmed details'));
                    if (keyOnMap(k)) meta.appendChild(keyTick(k, drawPickBar, ['PICK', '✓ PICKED']));
                    row.appendChild(meta);
                    row.addEventListener('click', () => openKey(k.id));
                    row.addEventListener('keydown', (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openKey(k.id);
                        }
                    });
                    list.appendChild(row);
                });
                listEl.appendChild(list);
            });
        };
        search.addEventListener('input', () => {
            state.ui.keySearch = search.value;
            saveState();
            drawList();
        });
        drawPickBar();
        drawList();
    };

    const renderKeyDetail = (keyId) => {
        rightPanel.innerHTML = '';
        const k = keyList().find(x => x.id === keyId);
        if (!k) return renderKeyFinder();

        const header = el('div', 'right-panel-header pinned-header dmz-gun-header');
        const back = el('button', 'ghost-button back-button', '← All keys');
        back.addEventListener('click', () => {
            state.ui.keyId = null;
            saveState();
            const spot = keyListScroll;
            keyListScroll = null;
            render();
            if (spot) {
                rightPanel.scrollTop = spot.panel;
                window.scrollTo(0, spot.page);
            }
        });
        header.appendChild(back);
        const titleRow = el('div', 'title-row');
        titleRow.appendChild(el('h2', null, k.name));
        titleRow.appendChild(rarityBadge(k.rarity));
        header.appendChild(titleRow);
        header.appendChild(el('p', 'panel-subtitle', [keyMapLabel(k.map), k.area, k.floor].filter(Boolean).join(' · ')));
        rightPanel.appendChild(header);

        const section = (title, ...nodes) => {
            const s = el('div', 'dmz-section key-section');
            s.appendChild(el('h3', 'camo-section', title));
            nodes.filter(Boolean).forEach(n => s.appendChild(n));
            rightPanel.appendChild(s);
        };
        const where = el('div', 'key-where');
        if ((k.grids || []).length) {
            const gridLine = el('p', 'key-where-grid');
            gridLine.appendChild(el('span', 'key-where-label', (k.grids.length > 1 ? 'Grid squares' : 'Grid square')));
            gridLine.appendChild(gridChips(k.grids, k.map));
            if (keyOnMap(k)) {
                const show = el('button', 'ghost-button key-map-btn', 'SHOW ON MAP');
                show.type = 'button';
                show.addEventListener('click', () => showKeyOnMap(k.id));
                gridLine.appendChild(show);
                gridLine.appendChild(keyTick(k, () => {}, ['PICK FOR MAP', '✓ PICKED FOR MAP']));
            } else if (!mapInfo(k.map)) {
                gridLine.appendChild(el('span', 'key-map-none', `No ${keyMapLabel(k.map)} map in the tracker yet`));
            }
            where.appendChild(gridLine);
        }
        // The building the door is in (one line per place for keys with several doors)
        const places = (k.grids && k.grids.length ? k.grids : [null]).map(g => ({ g, b: keyBuilding(k, g) })).filter(p => p.b);
        if (places.length) {
            const bLine = el('div', 'key-where-building');
            bLine.appendChild(el('span', 'key-where-label', places.length > 1 ? 'Buildings' : 'Building'));
            const list = el('span', 'key-building-list');
            places.forEach(p => {
                const item = el('span', 'key-building-name', p.b.name);
                if (places.length > 1 && p.g) item.appendChild(gridChips([p.g], k.map));
                list.appendChild(item);
            });
            bLine.appendChild(list);
            where.appendChild(bLine);
        }
        section('WHERE TO GO',
            where,
            k.gridNote ? squaresText('p', 'boss-note', `Other sites: ${k.gridNote}.`, k.map) : null,
            squaresText('p', 'boss-text', k.directions, k.map));
        section('WHAT IT OPENS', el('p', 'boss-text', k.opens));
        section('HOW TO GET THE KEY', squaresText('p', 'boss-text', k.source, k.map),
            el('p', 'boss-note', `Uses: ${k.uses || 'single use: the key is gone once the door opens'}.`));
        if ((k.aka || []).length) section('ALSO CALLED', el('p', 'boss-text', k.aka.join(' · ')));
        const refs = refList().filter(r => (r.keys || []).includes(k.id));
        if (refs.length) {
            const links = el('div', 'ref-links');
            refs.forEach(r => links.appendChild(refLinkButton(r)));
            section('REFERENCE', links);
        }
        if (k.verify) rightPanel.appendChild(el('p', 'boss-verify', `⚠ ${k.verify}`));
    };

    // =========================
    // RIGHT PANEL: REFERENCE (pictures and confirmed notes for things in DMZ)
    // =========================
    // Pages live in mw4-data.js (dmzSettings.referenceCategories + references); their pictures in
    // reference/<map>/. Your own notes on a page are yours: state.refNotes[id].
    const refList = () => dmzSettings.references || [];
    const refCategoryLabel = (id) => ((dmzSettings.referenceCategories || []).find(c => c.id === id) || {}).label || 'Other';
    const refMapLabel = (id) => (id === 'all' ? 'All maps' : keyMapLabel(id));
    let refListScroll = null; // where you were in the list, restored by "← All reference"

    const refSearchText = (r) => [r.title, r.summary, r.area, r.floor, ...(r.grids || []), ...(r.notes || []), ...(r.steps || []),
        ...(r.spots || []).map(p => [p.name, p.floor, ...(p.grids || []), ...(p.lines || [])].join(' ')),
        ...(r.codes || []).map(c => `${c.code} ${c.note || ''}`), ...(r.tags || []), refMapLabel(r.map), refCategoryLabel(r.category), state.refNotes[r.id]]
        .filter(Boolean).join(' ').toLowerCase();
    const refMatches = (r, query) => {
        const words = query.toLowerCase().split(/\s+/).filter(Boolean);
        return !words.length || words.every(w => refSearchText(r).includes(w));
    };

    const openRef = (id) => {
        refListScroll = { panel: rightPanel.scrollTop, page: window.scrollY };
        state.ui.dmzView = 'reference';
        state.ui.refId = id;
        state.ui.keyId = null;
        saveState();
        render();
    };
    // A button that opens a reference page (used on key pages)
    const refLinkButton = (r) => {
        const b = el('button', 'ghost-button ref-link', `📷 ${r.title}`);
        b.type = 'button';
        b.addEventListener('click', () => openRef(r.id));
        return b;
    };

    // A picture, full window. Click anywhere, ✕ or Esc to close.
    const openLightbox = (img) => {
        const shade = el('div', 'ref-lightbox');
        shade.setAttribute('role', 'dialog');
        shade.setAttribute('aria-modal', 'true');
        shade.setAttribute('aria-label', img.alt || img.caption || 'Picture');
        const pic = new Image();
        pic.src = img.src;
        pic.alt = img.alt || '';
        pic.className = 'ref-lightbox-img';
        shade.appendChild(pic);
        if (img.caption) shade.appendChild(el('p', 'ref-lightbox-caption', img.caption));
        const close = el('button', 'ghost-button ref-lightbox-close', '✕');
        close.type = 'button';
        close.setAttribute('aria-label', 'Close the picture');
        shade.appendChild(close);
        const opener = document.activeElement;
        const done = () => {
            shade.remove();
            document.removeEventListener('keydown', onKey, true);
            if (opener && opener.isConnected) opener.focus();
        };
        const onKey = (e) => {
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(); }
        };
        shade.addEventListener('click', done);
        document.addEventListener('keydown', onKey, true);
        document.body.appendChild(shade);
        close.focus();
    };

    // A picture you can click to see full size. On a list card (ref-thumb) it's just a picture:
    // clicking the card opens the page.
    const refPicture = (img, cls) => {
        const fig = el('figure', `ref-figure ${cls || ''}`.trim());
        if (cls === 'ref-thumb') {
            const pic = new Image();
            pic.src = img.src;
            pic.alt = '';
            pic.loading = 'lazy';
            pic.className = 'ref-image';
            pic.addEventListener('error', () => fig.classList.add('ref-image-missing'));
            const frame = el('div', 'ref-image-btn');
            frame.appendChild(pic);
            fig.appendChild(frame);
            return fig;
        }
        const btn = el('button', 'ref-image-btn');
        btn.type = 'button';
        btn.setAttribute('aria-label', `Show bigger: ${img.alt || img.caption || 'picture'}`);
        const pic = new Image();
        pic.src = img.src;
        pic.alt = img.alt || '';
        pic.loading = 'lazy';
        pic.className = 'ref-image';
        pic.addEventListener('error', () => fig.classList.add('ref-image-missing'));
        btn.appendChild(pic);
        btn.addEventListener('click', (e) => { e.stopPropagation(); openLightbox(img); });
        fig.appendChild(btn);
        if (img.caption) fig.appendChild(el('figcaption', 'ref-caption', img.caption));
        return fig;
    };

    const renderRefList = () => {
        rightPanel.innerHTML = '';
        const header = buildDmzHeader();
        header.appendChild(el('p', 'panel-subtitle', 'Pictures and confirmed notes for things inside DMZ, for a quick look while you play. Click a page to open it.'));
        rightPanel.appendChild(header);

        const bar = el('div', 'key-search-bar');
        const search = document.createElement('input');
        search.type = 'search';
        search.className = 'text-input key-search ref-search';
        search.placeholder = 'Search reference (e.g. Room 202, code, X01, vault)';
        search.setAttribute('aria-label', 'Search reference');
        search.value = state.ui.refSearch;
        bar.appendChild(search);
        bar.appendChild(buildSegmented([['all', 'ALL'], ['hajin', 'HAJIN'], ['x01', 'X01']], state.ui.refMap, (picked) => {
            state.ui.refMap = picked;
            saveState();
            renderRefList();
            const again = rightPanel.querySelector('.ref-search');
            if (again) again.focus();
        }, 'key-map-toggle ref-map-toggle'));
        header.appendChild(bar);
        const count = el('p', 'key-count');
        header.appendChild(count);

        const listEl = el('div', 'ref-results');
        rightPanel.appendChild(listEl);
        const drawList = () => {
            listEl.innerHTML = '';
            const inMap = refList().filter(r => state.ui.refMap === 'all' || r.map === state.ui.refMap || r.map === 'all');
            const shown = inMap.filter(r => refMatches(r, state.ui.refSearch));
            const word = (n) => `${n} ${n === 1 ? 'page' : 'pages'}`;
            count.textContent = state.ui.refSearch.trim() ? `${shown.length} of ${word(inMap.length)} match "${state.ui.refSearch.trim()}"` : word(inMap.length);
            if (!shown.length) {
                listEl.appendChild(el('p', 'bp-empty', inMap.length ? 'Nothing matches that. Try a room, a place, a code or a map.' : 'No reference pages for this map yet.'));
                return;
            }
            // Grouped by category, in the order of referenceCategories
            const order = (dmzSettings.referenceCategories || []).map(c => c.id);
            const cats = [...new Set(shown.map(r => r.category))].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
            cats.forEach(cat => {
                const items = shown.filter(r => r.category === cat);
                const heading = el('h3', 'camo-section key-group-heading', refCategoryLabel(cat));
                heading.appendChild(el('span', 'recipe-count', `${items.length}`));
                listEl.appendChild(heading);
                const grid = el('div', 'ref-grid');
                items.forEach(r => {
                    const card = el('div', 'ref-card');
                    card.tabIndex = 0;
                    card.setAttribute('role', 'button');
                    card.setAttribute('aria-label', `${r.title}: open`);
                    card.dataset.ref = r.id;
                    if ((r.images || []).length) card.appendChild(refPicture(r.images[0], 'ref-thumb'));
                    const body = el('div', 'ref-card-body');
                    const top = el('div', 'key-row-top');
                    top.appendChild(el('span', 'key-name', r.title));
                    top.appendChild(gridChips(r.grids, r.map, true));
                    body.appendChild(top);
                    if (r.summary) body.appendChild(el('p', 'key-row-opens', r.summary));
                    const meta = el('div', 'key-row-meta');
                    meta.appendChild(el('span', 'key-floor', [refMapLabel(r.map), r.area].filter(Boolean).join(' · ')));
                    if ((r.images || []).length) meta.appendChild(el('span', 'ref-count', `${r.images.length} ${r.images.length === 1 ? 'picture' : 'pictures'}`));
                    if (state.refNotes[r.id]) meta.appendChild(el('span', 'ref-count', 'your notes'));
                    if (r.verify) meta.appendChild(el('span', 'key-flag', '⚠ not fully confirmed'));
                    body.appendChild(meta);
                    card.appendChild(body);
                    card.addEventListener('click', () => openRef(r.id));
                    card.addEventListener('keydown', (e) => {
                        if (e.target === card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openRef(r.id); }
                    });
                    grid.appendChild(card);
                });
                listEl.appendChild(grid);
            });
        };
        search.addEventListener('input', () => {
            state.ui.refSearch = search.value;
            saveState();
            drawList();
        });
        drawList();
    };

    const renderRefDetail = (refId) => {
        rightPanel.innerHTML = '';
        const r = refList().find(x => x.id === refId);
        if (!r) return renderRefList();

        const header = el('div', 'right-panel-header pinned-header dmz-gun-header');
        const back = el('button', 'ghost-button back-button', '← All reference');
        back.addEventListener('click', () => {
            state.ui.refId = null;
            saveState();
            const spot = refListScroll;
            refListScroll = null;
            render();
            if (spot) {
                rightPanel.scrollTop = spot.panel;
                window.scrollTo(0, spot.page);
            }
        });
        header.appendChild(back);
        const titleRow = el('div', 'title-row');
        titleRow.appendChild(el('h2', null, r.title));
        titleRow.appendChild(gridChips(r.grids, r.map));
        header.appendChild(titleRow);
        header.appendChild(el('p', 'panel-subtitle', [refMapLabel(r.map), r.area, r.floor, refCategoryLabel(r.category)].filter(Boolean).join(' · ')));
        rightPanel.appendChild(header);

        const section = (title, ...nodes) => {
            const s = el('div', 'dmz-section key-section');
            s.appendChild(el('h3', 'camo-section', title));
            nodes.filter(Boolean).forEach(n => s.appendChild(n));
            rightPanel.appendChild(s);
            return s;
        };
        if ((r.codes || []).length) {
            const codes = el('div', 'ref-codes');
            r.codes.forEach(c => {
                const chip = el('div', 'ref-code');
                chip.appendChild(el('span', 'ref-code-value', c.code));
                if (c.note) chip.appendChild(el('span', 'ref-code-note', c.note));
                codes.appendChild(chip);
            });
            section('CODES', codes, r.codesNote ? el('p', 'boss-note', r.codesNote) : null);
        }
        if ((r.steps || []).length) {
            const ol = el('ol', 'ref-notes ref-steps');
            r.steps.forEach(n => ol.appendChild(squaresText('li', null, n, r.map)));
            section(r.stepsTitle || 'HOW TO OPEN IT', ol);
        }
        if ((r.spots || []).length) {
            // Places: where a code can be, each bank branch... each with its grid squares
            const list = el('div', 'ref-spots');
            r.spots.forEach(p => {
                const spot = el('div', 'ref-spot');
                const top = el('div', 'key-row-top');
                top.appendChild(el('span', 'key-name', p.name));
                top.appendChild(gridChips(p.grids, r.map));
                spot.appendChild(top);
                if (p.floor) spot.appendChild(el('span', 'key-floor', p.floor));
                (p.lines || []).forEach(line => spot.appendChild(squaresText('p', 'ref-spot-line', line, r.map)));
                if (p.verify) spot.appendChild(squaresText('p', 'key-flag ref-spot-verify', `⚠ ${p.verify}`, r.map));
                list.appendChild(spot);
            });
            section(r.spotsTitle || 'WHERE', list);
        }
        if ((r.notes || []).length) {
            const ul = el('ul', 'ref-notes');
            r.notes.forEach(n => ul.appendChild(squaresText('li', null, n, r.map)));
            section('CONFIRMED NOTES', ul);
        }
        if ((r.images || []).length) {
            const pics = el('div', 'ref-pictures');
            r.images.forEach(img => pics.appendChild(refPicture(img)));
            section((r.images.length > 1 ? 'PICTURES' : 'PICTURE'), pics, el('p', 'boss-note', 'Click a picture to see it full size.'));
        }
        const keys = (r.keys || []).map(id => keyList().find(k => k.id === id)).filter(Boolean);
        if (keys.length) {
            const links = el('div', 'ref-links');
            keys.forEach(k => {
                const b = el('button', 'ghost-button ref-link', `🔑 ${k.name}`);
                b.type = 'button';
                b.addEventListener('click', () => {
                    state.ui.dmzView = 'keys';
                    state.ui.keyId = k.id;
                    state.ui.refId = null;
                    saveState();
                    render();
                });
                links.appendChild(b);
            });
            section('RELATED KEYS', links);
        }
        // Your own notes: saved as you type
        const mine = document.createElement('textarea');
        mine.className = 'text-input ref-my-notes';
        mine.rows = 4;
        mine.placeholder = 'Add what you find in game (which digit worked, what was inside...)';
        mine.setAttribute('aria-label', `Your notes on ${r.title}`);
        mine.value = state.refNotes[r.id] || '';
        const savedTag = el('span', 'ref-saved', state.refNotes[r.id] ? 'SAVED' : '');
        mine.addEventListener('input', () => {
            const v = mine.value.slice(0, 5000);
            if (v.trim()) state.refNotes[r.id] = v;
            else delete state.refNotes[r.id];
            saveState();
            savedTag.textContent = v.trim() ? 'SAVED' : '';
        });
        const mineSection = section('YOUR NOTES', mine);
        mineSection.querySelector('.camo-section').appendChild(savedTag);
        const src = [r.source ? `Source: ${r.source}` : '', r.checked ? `checked ${r.checked}` : ''].filter(Boolean).join(' · ');
        if (src) rightPanel.appendChild(el('p', 'boss-note ref-source', src + '.'));
        if (r.verify) rightPanel.appendChild(squaresText('p', 'boss-verify', `⚠ ${r.verify}`, r.map));
    };

    // =========================
    // RIGHT PANEL: MAP (Hajin; scroll-zoom like the in-game map, with key pins)
    // =========================
    // Map settings and place names live in mw4-data.js (dmzSettings.maps); the image is cut into
    // tiles (maps/hajin/<level>/<column>_<row>.webp, level 0 = full size) by
    // tools/build-map-tiles.js. Only the tiles you can see at your zoom are loaded.
    const mapInfo = (id) => (dmzSettings.maps || {})[id] || null;
    const keyOnMap = (k) => Boolean(k && mapInfo(k.map) && (k.grids || []).length);
    const MAP_MAX_ZOOM = 2;     // 2 screen px per map px: twice the in-game close-up
    const MAP_WHEEL_STEP = 1.2; // zoom per mouse-wheel click (about the game's)
    const MAP_POI_FADE = [0.7, 0.9]; // big names fade out here, as the map's own names get readable
    let mapFlyPending = false;  // SHOW ON MAP: fly to the key when the map opens ('picked': to all the picked keys)
    let mapMoveMode = false;    // MOVE PIN is on (not saved)
    let activeMap = null;       // the map on screen, for window resizes

    const squareOf = (map, x, y) => {
        const sq = map.size / map.rows;
        const col = Math.floor(x / sq), row = Math.floor(y / sq);
        return col >= 0 && col < map.columns.length && row >= 0 && row < map.rows ? `${map.columns[col]}${row}` : '';
    };

    // What you typed as a grid square: "F4", "f4", "4F", "F 4" or "F-4" -> "F4"; '' if it isn't one
    const parseSquare = (map, text) => {
        const t = String(text).toUpperCase().replace(/[^A-Z0-9]/g, '');
        const square = /^\d[A-Z]$/.test(t) ? t[1] + t[0] : t;
        return /^[A-Z]\d$/.test(square) && map.columns.includes(square[0]) && Number(square[1]) < map.rows ? square : '';
    };
    const squareCentre = (map, square) => {
        const sq = map.size / map.rows;
        return [(map.columns.indexOf(square[0]) + 0.5) * sq, (Number(square.slice(1)) + 0.5) * sq];
    };

    // A key's building (maps.<id>.buildings): `building` is one id, or { grid: id } for a key
    // with doors in several places. Buildings without x/y only give the name.
    const mapBuildings = (mapId) => ((mapInfo(mapId) || {}).buildings || []);
    const keyBuildingId = (k, g) => (!k.building ? null
        : typeof k.building === 'string' ? k.building : (k.building[g] || null));
    const keyBuilding = (k, g) => {
        const id = keyBuildingId(k, g);
        return id ? mapBuildings(k.map).find(b => b.id === id) || null : null;
    };
    const keyBuildingNames = (k) => [...new Set((k.grids && k.grids.length ? k.grids : [null])
        .map(g => keyBuilding(k, g)).filter(Boolean).map(b => b.name))];
    let mapBuildingKeys = null;
    const keysInBuilding = (mapId, buildingId) => {
        if (!mapBuildingKeys) {
            mapBuildingKeys = {};
            keyList().filter(keyOnMap).forEach(x => new Set(x.grids.map(g => keyBuildingId(x, g)).filter(Boolean)).forEach(id => {
                (mapBuildingKeys[`${x.map}:${id}`] = mapBuildingKeys[`${x.map}:${id}`] || []).push(x.id);
            }));
        }
        return mapBuildingKeys[`${mapId}:${buildingId}`] || [];
    };

    // Where a key's pins go: where you moved them, else its building, else the middle of the grid
    // square. Keys that share a square or a building are spread round it, so each can be clicked.
    let mapSquareKeys = null;
    const keyPinSpots = (k) => {
        const map = mapInfo(k.map);
        const sq = map.size / map.rows;
        if (!mapSquareKeys) {
            mapSquareKeys = {};
            keyList().filter(keyOnMap).forEach(x => x.grids.forEach(g => {
                const b = keyBuilding(x, g);
                if (b && Number.isFinite(b.x) && Number.isFinite(b.y)) return; // pinned at its building
                (mapSquareKeys[`${x.map}:${g}`] = mapSquareKeys[`${x.map}:${g}`] || []).push(x.id);
            }));
        }
        const moved = state.keyPins[k.id] || {};
        return k.grids.map(g => {
            if (moved[g]) return { grid: g, x: moved[g][0], y: moved[g][1], moved: true };
            const b = keyBuilding(k, g);
            if (b && Number.isFinite(b.x) && Number.isFinite(b.y)) {
                // At its building: keys in the same building sit in a small ring round it
                const there = keysInBuilding(k.map, b.id);
                if (there.length < 2) return { grid: g, x: b.x, y: b.y, moved: false, building: b };
                const r = sq * Math.min(0.2, 0.05 + there.length * 0.012);
                const a = -Math.PI / 2 + there.indexOf(k.id) * 2 * Math.PI / there.length;
                // ...kept inside the building's own grid square (some sit right by a grid line)
                const bc = map.columns.indexOf(b.grid[0]), br = Number(b.grid.slice(1)), m = sq * 0.03;
                const clamp = (v, lo) => Math.min(lo + sq - m, Math.max(lo + m, v));
                return { grid: g, x: clamp(b.x + Math.cos(a) * r, bc * sq), y: clamp(b.y + Math.sin(a) * r, br * sq), moved: false, building: b };
            }
            const col = map.columns.indexOf(g[0]), row = Number(g.slice(1));
            const cx = (col + 0.5) * sq, cy = (row + 0.5) * sq;
            const sharing = mapSquareKeys[`${k.map}:${g}`] || [k.id];
            if (sharing.length < 2) return { grid: g, x: cx, y: cy, moved: false };
            const a = -Math.PI / 2 + sharing.indexOf(k.id) * 2 * Math.PI / sharing.length;
            return { grid: g, x: cx + Math.cos(a) * sq * 0.24, y: cy + Math.sin(a) * sq * 0.24, moved: false };
        });
    };

    // PICKED KEYS: the keys you tick (FIND KEY on the map, the KEYS pages) to see on the map together
    const keyPicked = (id) => state.ui.mapKeys.includes(id);
    const pickedKeys = () => state.ui.mapKeys.map(id => keyList().find(k => k.id === id)).filter(Boolean);
    const pickedCount = () => `${state.ui.mapKeys.length} key${state.ui.mapKeys.length === 1 ? '' : 's'}`;
    const setKeyPicked = (id, on) => {
        state.ui.mapKeys = on ? [...state.ui.mapKeys.filter(x => x !== id), id] : state.ui.mapKeys.filter(x => x !== id);
        saveState();
    };
    // CLEAR, with an UNDO in the message. redraw: what the page you're on has to refresh
    const clearPickedKeys = (redraw) => {
        const { mapKeys, mapKey } = state.ui;
        const label = `${pickedCount()} taken off the map`;
        state.ui.mapKeys = [];
        if (mapKeys.includes(mapKey)) {
            state.ui.mapKey = null;
            mapMoveMode = false;
        }
        saveState();
        redraw();
        showToast({
            label: 'PICKED KEYS CLEARED', name: label, kind: 'remove', action: 'UNDO', actionTitle: 'Put them back', ms: 6000,
            onClick: () => {
                state.ui.mapKeys = [...new Set([...mapKeys, ...state.ui.mapKeys])];
                if (activeMap && activeMap.view.isConnected) activeMap.keepView();
                const panelAt = rightPanel.scrollTop, pageAt = window.scrollY;
                saveState();
                render();
                rightPanel.scrollTop = panelAt;
                window.scrollTo(0, pageAt);
            }
        });
    };
    // The tick box of a key. text: [off, on] for a worded button (the KEYS pages), else just the box
    const keyTick = (k, onChange, text = null) => {
        const b = el('button', `key-tick${text ? ' ghost-button key-tick-text' : ''}`);
        b.type = 'button';
        b.dataset.pick = k.id;
        b.setAttribute('role', 'checkbox');
        b.setAttribute('aria-label', `Pick ${k.name} for the map`);
        b.title = 'Picked keys show on the map together';
        const draw = () => {
            const on = keyPicked(k.id);
            b.classList.toggle('on', on);
            b.setAttribute('aria-checked', String(on));
            b.textContent = text ? text[on ? 1 : 0] : on ? '✓' : '';
        };
        b.addEventListener('click', (e) => {
            e.stopPropagation(); // it can sit in a card that opens the key
            setKeyPicked(k.id, !keyPicked(k.id));
            draw();
            onChange(keyPicked(k.id));
        });
        b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); });
        draw();
        return b;
    };
    // Open the map on every picked key
    const showPickedOnMap = () => {
        state.ui.dmzView = 'map';
        state.ui.mapKey = null;
        state.ui.mapFindOpen = false; // it would cover part of the map
        mapFlyPending = 'picked';
        mapMoveMode = false;
        mapSpotPicked = null;
        mapSquare = null;
        mapSquareFrom = null;
        saveState();
        render();
    };

    const showKeyOnMap = (id) => {
        state.ui.dmzView = 'map';
        state.ui.mapKey = id;
        mapFlyPending = true;
        mapMoveMode = false;
        mapKeyCardHidden = false;
        mapSpotPicked = null;
        mapSquare = null;
        saveState();
        render();
    };

    // A grid square clicked on the Boss Board, Keys or Reference pages: open it on the map, with
    // everything in it. Its list gets a "← The Warden" button back to where you were.
    const showSquareOnMap = (square) => {
        const { dmzView, bossId, keyId, refId } = state.ui;
        const named = (list, id) => ((list || []).find(x => x.id === id) || {});
        const label = dmzView === 'bosses' ? (bossId ? named(bossList(), bossId).name : 'Boss Board')
            : dmzView === 'keys' ? (keyId ? named(keyList(), keyId).name : 'All keys')
                : (refId ? named(refList(), refId).title : 'All reference');
        mapSquarePending = {
            square, label, ui: { dmzView, bossId, keyId, refId },
            panel: rightPanel.scrollTop, page: window.scrollY
        };
        state.ui.dmzView = 'map';
        mapMoveMode = false;
        mapPinMode = null;
        mapSpotPicked = null;
        saveState();
        render();
    };

    // MAP LAYERS (exfils, fortresses, compounds, Lieutenants, towers, SAM and bounty stations, caches,
    // clinics, police / fire / gas stations, code doors), in groups: data in
    // mw4-data.js (maps.<id>.layers + spots). A spot with x, y has an approximate position; one
    // without sits in the middle of its grid square. Spots that land on the same place (several
    // grid-only spots in one square, a fortress and its Lieutenant) are spread round it, so each
    // one can be clicked. Where the position is known, the first one (the fortress, if there is one)
    // stays on it and the others sit close by.
    const mapSpotCache = {};
    const mapLayerList = (mapId) => (mapInfo(mapId) || {}).layers || [];
    const mapSpots = (mapId) => {
        if (mapSpotCache[mapId]) return mapSpotCache[mapId];
        const map = mapInfo(mapId);
        const sq = map.size / map.rows;
        const icons = Object.fromEntries(mapLayerList(mapId).map(l => [l.id, l.icon]));
        const spots = (map.spots || []).map(p => {
            const approx = typeof p.x === 'number' && typeof p.y === 'number';
            const col = map.columns.indexOf(p.grid[0]), row = Number(p.grid.slice(1));
            return { ...p, approx, icon: icons[p.layer] || '•', bx: approx ? p.x : (col + 0.5) * sq, by: approx ? p.y : (row + 0.5) * sq };
        });
        const groups = {};
        spots.forEach(p => { const at = `${Math.round(p.bx)},${Math.round(p.by)}`; (groups[at] = groups[at] || []).push(p); });
        Object.values(groups).forEach(g => {
            const known = g.every(p => p.approx);
            if (known) g.sort((a, b) => (b.layer === 'fortress') - (a.layer === 'fortress'));
            g.forEach((p, i) => {
                const n = known ? g.length - 1 : g.length; // how many share the ring
                const a = (known ? -Math.PI / 4 : -Math.PI / 2) + i * 2 * Math.PI / Math.max(n, 1); // the key pins' rings start at the top
                const r = g.length < 2 || (known && i === 0) ? 0 : sq * (known ? 0.09 : 0.18);
                p.x = p.bx + Math.cos(a) * r;
                p.y = p.by + Math.sin(a) * r;
            });
        });
        return (mapSpotCache[mapId] = spots);
    };
    // Routes and roaming areas (maps.<id>.routes): shown while their layer is on
    const mapRoutes = (mapId) => (mapInfo(mapId) || {}).routes || [];
    // Your own pins as map spots (layer 'mine'); the title is the note's first line, else its type
    const myPinTitle = (p) => (p.note.split('\n')[0].trim().slice(0, 40) || `My ${MY_PIN_TYPES[p.type].label.toLowerCase()} pin`);
    const myPinSpots = (mapId) => {
        const map = mapInfo(mapId);
        if (!map) return [];
        const sq = map.size / map.rows;
        return state.myPins.filter(p => p.map === mapId).map(p => ({
            id: `mine-${p.id}`, mine: p, layer: 'mine', type: p.type, icon: MY_PIN_TYPES[p.type].icon, name: myPinTitle(p),
            grid: map.columns[Math.min(map.rows - 1, Math.floor(p.x / sq))] + Math.min(map.rows - 1, Math.floor(p.y / sq)),
            x: p.x, y: p.y, approx: true
        }));
    };
    // The spots of the layers that are on (the Lieutenants layer can show just one Lieutenant), then your pins
    const shownMapSpots = (mapId) => mapSpots(mapId).filter(p => state.ui.mapLayers.includes(p.layer)
        && (p.layer !== 'lieutenant' || state.ui.mapLt === 'all' || p.bossId === state.ui.mapLt))
        .concat(state.ui.mapMyPins ? myPinSpots(mapId) : []);
    // Everything on record in one grid square, whether its layer is on or not: layer pins, Commander
    // areas that reach into it (without a pin of their own there), keys, and your own pins
    const mapSquareInfo = (mapId, square) => {
        const map = mapInfo(mapId), sq = map.size / map.rows;
        const spots = mapSpots(mapId).filter(p => p.grid === square);
        const [cx, cy] = squareCentre(map, square);
        const inside = (r, x, y) => {
            if (r.circle) return Math.hypot(x - r.circle[0], y - r.circle[1]) <= r.circle[2];
            let hit = false;
            r.points.forEach(([x1, y1], i) => {
                const [x2, y2] = r.points[(i + 1) % r.points.length];
                if ((y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) hit = !hit;
            });
            return hit;
        };
        const reaches = (r) => { // at least a tenth of the square, so a sliver over the line doesn't count
            let n = 0;
            for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) if (inside(r, cx + ((i + 0.5) / 12 - 0.5) * sq, cy + ((j + 0.5) / 12 - 0.5) * sq)) n++;
            return n >= 14;
        };
        const areas = mapRoutes(mapId).filter(r => r.kind === 'area' && !spots.some(p => p.routeId === r.id))
            .map(r => ({ route: r, spot: mapSpots(mapId).find(p => p.routeId === r.id) })).filter(a => a.spot && reaches(a.route));
        return {
            places: (map.pois || []).filter(p => squareOf(map, p.x, p.y) === square).map(p => p.name),
            spots, areas,
            keys: keyList().filter(k => k.map === mapId && keyOnMap(k) && k.grids.includes(square)),
            mine: myPinSpots(mapId).filter(p => p.grid === square)
        };
    };
    let mapSquare = null;       // GO TO GRID: the square whose list is open, e.g. 'F4' (not saved)
    let mapSquarePending = null; // a square clicked on another page: fly there when the map opens
    let mapSquareFrom = null;    // ...and the page it was on, for the list's "← The Warden"
    let mapSquareAside = false; // ...a key picked from the list shows its card instead; "← F4" goes back
    let mapSquareSide = { right: false, top: false }; // where the cards sit, so they don't cover the square
    let mapSquareTap = null;    // the last click on a square: a double-click zooms, and undoes it
    let mapSpotPicked = null; // the layer pin whose card is open (not saved)
    let mapPinMode = null;    // MY PINS: 'add' (the next click drops a pin) or the id of the pin being moved
    let myDeleteArmed = null; // MY PINS: the pin whose DELETE was pressed once (press again to delete)
    const mapLayerInfo = new Set(); // layers whose ⓘ note is open in the LAYERS panel (not saved)
    let mapKeyQuery = '';           // what's typed in FIND KEY (not saved)
    let mapKeyCardHidden = false;   // the pinned key's card was closed with ✕ (until another key is picked)
    // The Hajin keys FIND KEY and ALL KEYS show: on the map, and passing the area / rarity filters
    const mapFilteredKeys = () => keyList().filter(k => k.map === 'hajin' && keyOnMap(k)
        && (state.ui.mapKeyArea === 'all' || k.area === state.ui.mapKeyArea)
        && (state.ui.mapKeyRarity === 'all' || (k.rarity || 'none') === state.ui.mapKeyRarity));

    window.addEventListener('resize', () => {
        updatePanelTop();
        if (activeMap && activeMap.view.isConnected) activeMap.resize();
    });

    // The header can change height after a render (the web font loading, the tabs wrapping),
    // which moves the panels: keep their height, and the map's, in step.
    if (window.ResizeObserver) {
        const chrome = new ResizeObserver(() => {
            updatePanelTop();
            if (activeMap && activeMap.view.isConnected) activeMap.resize();
        });
        [document.querySelector('.app-header'), legendEl, dmzNav, eventsNav, nextNav].forEach(n => n && chrome.observe(n));
    }

    const setMapExpanded = (on) => {
        if (activeMap && activeMap.view.isConnected) activeMap.keepView(); // the new map starts where this one is (or is flying to)
        state.ui.mapExpanded = on;
        saveState();
        render();
    };
    // Esc leaves the expanded map (unless you're typing somewhere)
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' || !document.body.classList.contains('map-expanded')) return;
        if (e.target.closest && e.target.closest('input, textarea, select')) return;
        setMapExpanded(false);
    });

    // GO TO GRID: on the map page, just typing a grid letter starts a square in the GO TO box
    document.addEventListener('keydown', (e) => {
        if (!activeMap || !activeMap.view.isConnected || !activeMap.typeLetter) return;
        if (e.ctrlKey || e.metaKey || e.altKey || !/^[a-z]$/i.test(e.key)) return;
        if (e.target.closest && e.target.closest('input, textarea, select')) return;
        if (activeMap.typeLetter(e.key.toUpperCase())) e.preventDefault();
    });

    // The zoomable map. opts: { getPins() -> { selected: {key, spots} | null, kept: [picked key], others: [key] },
    // moveMode(), onPickKey(id), onMovePin(grid, x, y) }
    const buildMapViewer = (map, opts) => {
        const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
        const sq = map.size / map.rows;
        const T = map.tileSize;
        const view = el('div', 'map-view');
        view.tabIndex = 0;
        view.setAttribute('role', 'application');
        view.setAttribute('aria-label', `${map.label} map. Scroll or press + and − to zoom; drag or use the arrow keys to move.`);
        const world = el('div', 'map-world');
        world.style.width = world.style.height = `${map.size}px`;
        view.appendChild(world);

        // Tile layers, coarse at the bottom and finer on top. The coarsest full-width level
        // (557 px for Hajin) is always shown underneath, so nothing is ever blank while loading.
        const levelW = [];
        for (let z = 0, w = map.size; z < map.levels; z++, w = Math.ceil(w / 2)) levelW[z] = w;
        const base = Math.max(0, map.levels - 2);
        const layers = [];
        for (let z = base; z >= 0; z--) {
            const layer = el('div', 'map-layer');
            layer.dataset.level = String(z);
            world.appendChild(layer);
            layers[z] = { el: layer, tiles: new Map() };
        }
        const ensureTile = (z, tx, ty) => {
            const layer = layers[z];
            const id = `${tx}_${ty}`;
            let img = layer.tiles.get(id);
            if (img) return img;
            const W = levelW[z], f = map.size / W;
            img = new Image();
            img.className = 'map-tile';
            img.alt = '';
            img.draggable = false;
            Object.assign(img.style, {
                left: `${tx * T * f}px`, top: `${ty * T * f}px`,
                width: `${Math.min(T + 1, W - tx * T) * f}px`, height: `${Math.min(T + 1, W - ty * T) * f}px`
            });
            img.addEventListener('load', () => img.classList.add('loaded'));
            img.addEventListener('error', () => img.classList.add('failed'));
            img.src = `${map.dir}/${z}/${tx}_${ty}.webp`;
            layer.el.appendChild(img);
            layer.tiles.set(id, img);
            return img;
        };
        const baseCount = Math.ceil(levelW[base] / T);
        for (let ty = 0; ty < baseCount; ty++) for (let tx = 0; tx < baseCount; tx++) ensureTile(base, tx, ty);

        // The game's grid lines (always 1 px, whatever the zoom)
        const svgNS = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(svgNS, 'svg');
        svg.setAttribute('class', 'map-grid');
        svg.setAttribute('viewBox', `0 0 ${map.size} ${map.size}`);
        svg.setAttribute('width', String(map.size));
        svg.setAttribute('height', String(map.size));
        const gridPath = document.createElementNS(svgNS, 'path');
        let d = '';
        for (let i = 1; i < map.rows; i++) d += `M${i * sq} 0V${map.size}M0 ${i * sq}H${map.size}`;
        gridPath.setAttribute('d', d);
        svg.appendChild(gridPath);
        // GO TO GRID: the square you picked
        const squareRect = document.createElementNS(svgNS, 'rect');
        squareRect.setAttribute('class', 'map-square');
        squareRect.setAttribute('width', String(sq));
        squareRect.setAttribute('height', String(sq));
        squareRect.style.display = 'none';
        svg.appendChild(squareRect);
        world.appendChild(svg);
        // Routes and roaming areas (the Commanders): drawn in map pixels, so they zoom with the map;
        // the line keeps its width on screen (vector-effect: non-scaling-stroke)
        const routeSvg = document.createElementNS(svgNS, 'svg');
        routeSvg.setAttribute('class', 'map-routes');
        routeSvg.setAttribute('viewBox', `0 0 ${map.size} ${map.size}`);
        routeSvg.setAttribute('width', String(map.size));
        routeSvg.setAttribute('height', String(map.size));
        world.appendChild(routeSvg);

        // Things that stay the same size on screen: names, pins, grid letters, buttons
        const overlay = el('div', 'map-overlay');
        view.appendChild(overlay);
        const label = (cls, text, x, y) => {
            const node = el('div', `map-label ${cls}`, text);
            node.dataset.x = String(x);
            node.dataset.y = String(y);
            overlay.appendChild(node);
            return node;
        };
        const regionLabels = (map.regions || []).map(r => label('map-region', r.name, r.x, r.y));
        const poiLabels = (map.pois || []).map(p => label('map-poi', p.name, p.x, p.y));
        const pinLayer = el('div', 'map-pins');
        overlay.appendChild(pinLayer);
        const colEdge = el('div', 'map-edge map-edge-cols');
        const rowEdge = el('div', 'map-edge map-edge-rows');
        const colLabels = [...map.columns].map(c => colEdge.appendChild(el('span', 'map-edge-label', c)));
        const rowLabels = Array.from({ length: map.rows }, (_, i) => rowEdge.appendChild(el('span', 'map-edge-label', String(i))));
        view.append(colEdge, rowEdge);

        const controls = el('div', 'map-controls');
        const ctlBtn = (text, aria, fn) => {
            const b = el('button', 'map-ctl', text);
            b.type = 'button';
            b.setAttribute('aria-label', aria);
            b.addEventListener('click', fn);
            controls.appendChild(b);
            return b;
        };
        view.appendChild(controls);

        // ---- the view: v.s = screen px per map px, (v.tx, v.ty) = where the map's corner is ----
        let vw = 1, vh = 1, fit = 0.1;
        const v = { s: 0.1, tx: 0, ty: 0 };
        let anim = null;
        let raf = 0;
        let shownLevel = base, prevLevel = null;
        const clampView = () => {
            v.s = clamp(v.s, fit, MAP_MAX_ZOOM);
            const w = map.size * v.s;
            v.tx = w <= vw ? (vw - w) / 2 : clamp(v.tx, vw - w, 0);
            v.ty = w <= vh ? (vh - w) / 2 : clamp(v.ty, vh - w, 0);
        };
        const toMap = (sx, sy) => [(sx - v.tx) / v.s, (sy - v.ty) / v.s];
        const centre = () => toMap(vw / 2, vh / 2);
        const setCentre = (cx, cy, s) => {
            v.s = clamp(s, fit, MAP_MAX_ZOOM);
            v.tx = vw / 2 - cx * v.s;
            v.ty = vh / 2 - cy * v.s;
        };

        // Load the tiles you can see at the sharpest level you need. The level you came from
        // stays up until the new one has loaded, so zooming never flashes blurry.
        const updateTiles = () => {
            const need = v.s * (window.devicePixelRatio || 1);
            const z = clamp(Math.floor(Math.log2(1 / need) + 0.15), 0, base);
            const W = levelW[z], tileMap = T * map.size / W, count = Math.ceil(W / T);
            const [x0, y0] = toMap(0, 0), [x1, y1] = toMap(vw, vh);
            const c0 = clamp(Math.floor(x0 / tileMap), 0, count - 1), c1 = clamp(Math.floor(x1 / tileMap), 0, count - 1);
            const r0 = clamp(Math.floor(y0 / tileMap), 0, count - 1), r1 = clamp(Math.floor(y1 / tileMap), 0, count - 1);
            let ready = true;
            for (let ty = r0; ty <= r1; ty++) {
                for (let tx = c0; tx <= c1; tx++) {
                    if (!ensureTile(z, tx, ty).complete) ready = false;
                }
            }
            if (z !== shownLevel) {
                if (prevLevel === null) prevLevel = shownLevel;
                shownLevel = z;
            }
            if (ready) prevLevel = null;
            else if (!ready && !layers[z].waiting) {
                // check again once something loads
                layers[z].waiting = true;
                setTimeout(() => { layers[z].waiting = false; if (view.isConnected) updateTiles(); }, 120);
            }
            layers.forEach((layer, i) => { if (layer) layer.el.hidden = !(i === base || i === z || i === prevLevel); });
            view.dataset.level = String(z);
        };

        const place = (node, x, y) => {
            // names are centred on their spot; a pin's point sits on it (see .map-pin in styles.css)
            node.style.transform = `translate(${(v.tx + x * v.s).toFixed(1)}px, ${(v.ty + y * v.s).toFixed(1)}px)${node.classList.contains('map-label') ? ' translate(-50%, -50%)' : ''}`;
        };
        // PICKED KEYS: every one shows its name, so names that would land on each other move: beside or
        // above the pin, or stacked under it (keys in the same building, seen from far away)
        const spreadNames = () => {
            if (!pinLayer.querySelector('.map-pin.kept')) return;
            const pins = [...pinLayer.querySelectorAll('.map-pin.selected'), ...pinLayer.querySelectorAll('.map-pin.kept')]
                .map(n => ({ n, name: n.querySelector('.map-pin-name'), x: v.tx + +n.dataset.x * v.s, y: v.ty + +n.dataset.y * v.s }))
                .filter(p => p.x > -200 && p.x < vw + 200 && p.y > -60 && p.y < vh + 60);
            pins.forEach(p => { p.w = p.name.offsetWidth; p.h = p.name.offsetHeight; });
            const marks = pins.map(p => ({ p, l: p.x - 11, r: p.x + 11, t: p.y - 27, b: p.y }));
            const taken = [];
            const hits = (a, b) => a.l < b.r + 2 && a.r > b.l - 2 && a.t < b.b + 2 && a.b > b.t - 2;
            pins.forEach(p => {
                // [move right, move down] from the usual place, centred under the pin
                const side = p.w / 2 + 16, line = p.h + 3;
                const places = [[0, 0], [side, -12 - p.h / 2 - 6], [-side, -12 - p.h / 2 - 6], [0, -36 - p.h - 6]];
                for (let i = 1; i <= 12; i++) places.push([0, i * line], [0, -36 - p.h - 6 - i * line]);
                const box = ([dx, dy]) => ({ l: p.x + dx - p.w / 2, r: p.x + dx + p.w / 2, t: p.y + 6 + dy, b: p.y + 6 + dy + p.h });
                const clear = places.filter(at => !taken.some(o => hits(box(at), o)));
                const at = clear.find(a => !marks.some(m => m.p !== p && hits(box(a), m))) || clear[0] || places[0];
                taken.push(box(at));
                p.name.style.transform = `translateX(-50%) translate(${at[0].toFixed(1)}px, ${at[1].toFixed(1)}px)`;
            });
        };
        // In game: fully zoomed out shows only the region names; one step in shows the big
        // places; zoom further and the map's own (smaller) names take over.
        const drawOverlay = () => {
            const zoomedOut = v.s <= fit * 1.04;
            regionLabels.forEach(n => { n.classList.toggle('shown', zoomedOut); place(n, +n.dataset.x, +n.dataset.y); });
            const poiAlpha = zoomedOut ? 0 : clamp((MAP_POI_FADE[1] - v.s) / (MAP_POI_FADE[1] - MAP_POI_FADE[0]), 0, 1);
            poiLabels.forEach(n => {
                n.style.opacity = String(poiAlpha);
                n.classList.toggle('shown', poiAlpha > 0);
                place(n, +n.dataset.x, +n.dataset.y);
            });
            pinLayer.querySelectorAll('.map-pin').forEach(n => place(n, +n.dataset.x, +n.dataset.y));
            spreadNames();
            colLabels.forEach((n, i) => {
                const x = v.tx + (i + 0.5) * sq * v.s;
                n.style.transform = `translateX(${x.toFixed(1)}px) translateX(-50%)`;
                n.hidden = x < 8 || x > vw - 8;
            });
            rowLabels.forEach((n, i) => {
                const y = v.ty + (i + 0.5) * sq * v.s;
                n.style.transform = `translateY(${y.toFixed(1)}px) translateY(-50%)`;
                n.hidden = y < 8 || y > vh - 8;
            });
            view.classList.toggle('zoomed-out', zoomedOut);
        };
        const apply = () => {
            clampView();
            world.style.transform = `translate(${v.tx.toFixed(2)}px, ${v.ty.toFixed(2)}px) scale(${v.s})`;
            gridPath.style.strokeWidth = String(1 / v.s); // 1 screen px at any zoom
            updateTiles();
            drawOverlay();
        };

        let saveTimer = 0;
        const saveView = () => {
            clearTimeout(saveTimer);
            saveTimer = setTimeout(() => {
                const [cx, cy] = centre();
                state.ui.mapView = { cx: Math.round(cx), cy: Math.round(cy), s: Number(v.s.toFixed(4)) };
                saveState();
            }, 250);
        };

        // Save the view now, not in a moment: where the map is, or where it's flying to
        const keepView = () => {
            clearTimeout(saveTimer);
            const [cx, cy] = centre();
            const to = anim && anim.type === 'fly' ? anim.to : { cx, cy, s: v.s };
            anim = null;
            state.ui.mapView = { cx: Math.round(to.cx), cy: Math.round(to.cy), s: Number(to.s.toFixed(4)) };
        };

        // ---- smooth zoom (eases toward where you scrolled to, keeping the spot under the mouse) ----
        const tick = (now) => {
            raf = 0;
            if (!anim || !view.isConnected) { anim = null; return; }
            const dt = Math.min(64, now - (anim.last || now - 16));
            anim.last = now;
            let done = false;
            if (anim.type === 'zoom') {
                const ls = Math.log(v.s), lt = Math.log(anim.target);
                const k = 1 - Math.pow(1 - 0.22, dt / 16.7);
                const nl = Math.abs(lt - ls) < 0.003 ? lt : ls + (lt - ls) * k;
                v.s = Math.exp(nl);
                v.tx = anim.ax - anim.mx * v.s;
                v.ty = anim.ay - anim.my * v.s;
                done = nl === lt;
            } else {
                const t = Math.min(1, (now - anim.t0) / anim.dur);
                const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
                const s = Math.exp(Math.log(anim.from.s) + (Math.log(anim.to.s) - Math.log(anim.from.s)) * e);
                setCentre(anim.from.cx + (anim.to.cx - anim.from.cx) * e, anim.from.cy + (anim.to.cy - anim.from.cy) * e, s);
                done = t >= 1;
            }
            apply();
            if (done) { anim = null; saveView(); }
            else raf = requestAnimationFrame(tick);
        };
        const run = () => { if (!raf) raf = requestAnimationFrame(tick); };
        const zoomAt = (factor, sx, sy) => {
            const from = anim && anim.type === 'zoom' ? anim.target : v.s;
            const [mx, my] = toMap(sx, sy);
            anim = { type: 'zoom', target: clamp(from * factor, fit, MAP_MAX_ZOOM), ax: sx, ay: sy, mx, my, last: anim && anim.last };
            run();
        };
        const flyTo = (cx, cy, s, dur = 900) => {
            const [fx, fy] = centre();
            anim = { type: 'fly', from: { cx: fx, cy: fy, s: v.s }, to: { cx, cy, s: clamp(s, fit, MAP_MAX_ZOOM) }, t0: performance.now(), dur };
            run();
        };

        ctlBtn('+', 'Zoom in', () => zoomAt(MAP_WHEEL_STEP * MAP_WHEEL_STEP, vw / 2, vh / 2));
        ctlBtn('−', 'Zoom out', () => zoomAt(1 / (MAP_WHEEL_STEP * MAP_WHEEL_STEP), vw / 2, vh / 2));
        ctlBtn('⤢', 'Whole map', () => flyTo(map.size / 2, map.size / 2, fit, 600));

        view.addEventListener('wheel', (e) => {
            if (e.target.closest('.map-ui')) return; // the LAYERS panel and a pin's card scroll as usual
            e.preventDefault();
            const r = view.getBoundingClientRect();
            let dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * vh : e.deltaY;
            if (e.ctrlKey) dy *= 3; // trackpad pinch
            dy = clamp(dy, -300, 300);
            zoomAt(Math.pow(MAP_WHEEL_STEP, -dy / 100), e.clientX - r.left - view.clientLeft, e.clientY - r.top - view.clientTop);
        }, { passive: false });

        // ---- drag to move, pinch to zoom, tap to pick a key or drop a pin ----
        const pointers = new Map();
        let drag = null, pinch = null;
        // Inside the 1 px border, where the map itself starts
        const local = (e) => { const r = view.getBoundingClientRect(); return [e.clientX - r.left - view.clientLeft, e.clientY - r.top - view.clientTop]; };
        const startPinch = () => {
            const [a, b] = [...pointers.values()];
            const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
            pinch = { dist: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, s0: v.s, m: toMap(mid[0], mid[1]) };
        };
        view.addEventListener('pointerdown', (e) => {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            if (e.target.closest('.map-controls, .map-ui')) return;
            view.focus({ preventScroll: true });
            try { view.setPointerCapture(e.pointerId); } catch (err) { /* already released */ }
            pointers.set(e.pointerId, local(e));
            anim = null;
            if (pointers.size === 1) {
                const pin = e.target.closest('.map-pin.selected');
                drag = { last: local(e), start: local(e), moved: false, target: e.target, pin: pin && opts.moveMode() ? pin : null };
            } else if (pointers.size === 2) {
                drag = null;
                startPinch();
            }
            view.classList.add('dragging');
        });
        view.addEventListener('pointermove', (e) => {
            if (!pointers.has(e.pointerId)) return;
            const p = local(e);
            pointers.set(e.pointerId, p);
            if (pinch && pointers.size >= 2) {
                const [a, b] = [...pointers.values()];
                const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
                v.s = clamp(pinch.s0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.dist, fit, MAP_MAX_ZOOM);
                v.tx = mid[0] - pinch.m[0] * v.s;
                v.ty = mid[1] - pinch.m[1] * v.s;
                apply();
                return;
            }
            if (!drag) return;
            if (!drag.moved && Math.hypot(p[0] - drag.start[0], p[1] - drag.start[1]) < 5) return;
            drag.moved = true;
            if (drag.pin) {
                // the pin moves with the pointer from wherever you grabbed it
                if (!drag.pinFrom) drag.pinFrom = [+drag.pin.dataset.x, +drag.pin.dataset.y];
                drag.pin.dataset.x = String(clamp(drag.pinFrom[0] + (p[0] - drag.start[0]) / v.s, 0, map.size));
                drag.pin.dataset.y = String(clamp(drag.pinFrom[1] + (p[1] - drag.start[1]) / v.s, 0, map.size));
                place(drag.pin, +drag.pin.dataset.x, +drag.pin.dataset.y);
            } else {
                v.tx += p[0] - drag.last[0];
                v.ty += p[1] - drag.last[1];
                apply();
            }
            drag.last = p;
        });
        const release = (e) => {
            if (!pointers.has(e.pointerId)) return;
            pointers.delete(e.pointerId);
            if (pinch) {
                if (pointers.size < 2) { pinch = null; drag = null; saveView(); }
            } else if (drag) {
                const d = drag;
                drag = null;
                if (d.pin && d.moved) opts.onMovePin(d.pin.dataset.grid, +d.pin.dataset.x, +d.pin.dataset.y);
                else if (d.moved) saveView();
                else if (e.type === 'pointerup') tap(d.target, d.start);
            }
            if (!pointers.size) view.classList.remove('dragging');
        };
        view.addEventListener('pointerup', release);
        view.addEventListener('pointercancel', release);

        const tap = (target, [sx, sy]) => {
            // MY PINS: adding or moving one takes the click
            if (opts.onTapMap) {
                const [mx, my] = toMap(sx, sy);
                if (opts.onTapMap(clamp(mx, 0, map.size), clamp(my, 0, map.size))) return;
            }
            const dot = target.closest && target.closest('.map-pin.other');
            if (dot && !opts.moveMode()) return opts.onPickKey(dot.dataset.key);
            const spot = target.closest && target.closest('.map-pin.spot');
            if (!opts.moveMode()) return opts.onPickSpot(spot ? spot.dataset.spot : null, squareOf(map, ...toMap(sx, sy)));
            const pins = [...pinLayer.querySelectorAll('.map-pin.selected')];
            if (!pins.length) return;
            const [x, y] = toMap(sx, sy);
            const nearest = pins.reduce((best, n) => (Math.hypot(+n.dataset.x - x, +n.dataset.y - y) < Math.hypot(+best.dataset.x - x, +best.dataset.y - y) ? n : best));
            opts.onMovePin(nearest.dataset.grid, clamp(x, 0, map.size), clamp(y, 0, map.size));
        };
        view.addEventListener('dblclick', (e) => {
            if (opts.moveMode() || e.target.closest('.map-controls, .map-ui')) return;
            const [sx, sy] = local(e);
            zoomAt(2, sx, sy);
        });
        view.addEventListener('keydown', (e) => {
            if (e.target.closest && e.target.closest('.map-ui')) return; // typing in the LAYERS panel or a card
            const step = 80;
            const moves = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
            if (e.key === '+' || e.key === '=') zoomAt(MAP_WHEEL_STEP * MAP_WHEEL_STEP, vw / 2, vh / 2);
            else if (e.key === '-' || e.key === '_') zoomAt(1 / (MAP_WHEEL_STEP * MAP_WHEEL_STEP), vw / 2, vh / 2);
            else if (e.key === '0') flyTo(map.size / 2, map.size / 2, fit, 600);
            else if (moves[e.key]) {
                anim = null;
                v.tx += moves[e.key][0];
                v.ty += moves[e.key][1];
                apply();
                saveView();
            } else return;
            e.preventDefault();
        });

        // ---- pins ----
        // selected: the pinned key; kept: one of your picked keys; neither: a dot (ALL KEYS)
        const pinNode = (k, spot, selected, kept = false) => {
            const n = el('div', `map-pin ${selected ? 'selected' : kept ? 'other kept' : 'other'} ${k.rarity ? `rarity-${k.rarity}` : 'no-rarity'}`);
            n.dataset.key = k.id;
            n.dataset.grid = spot.grid;
            n.dataset.x = String(spot.x);
            n.dataset.y = String(spot.y);
            n.appendChild(el('span', 'map-pin-mark'));
            if (selected || kept) n.appendChild(el('span', 'map-pin-name', k.grids.length > 1 ? `${k.name} · ${spot.grid}` : k.name));
            if (!selected) n.title = `${k.name} (${spot.grid}): click to ${kept ? 'see its card' : 'pin it'}`;
            return n;
        };
        // A layer pin: a small badge with the layer's icon; the picked one shows its name
        const spotNode = (p, picked) => {
            const n = el('div', `map-pin spot layer-${p.layer}${picked ? ' picked' : ''}${p.extra ? ' extra' : ''}${p.spawn === 'always' ? ' always' : ''}${p.mine ? ` mine my-${p.type}` : ''}`);
            n.dataset.spot = p.id;
            n.dataset.layer = p.layer;
            n.dataset.x = String(p.x);
            n.dataset.y = String(p.y);
            n.appendChild(el('span', 'map-pin-mark map-spot-mark', p.icon));
            if (picked) n.appendChild(el('span', 'map-pin-name map-spot-name', p.name));
            else n.title = `${p.name} (${p.grid})`;
            return n;
        };
        // A route: a line through its points (closed if it loops), or a shaded area
        const routeNode = (r, picked) => {
            let n;
            if (r.circle) {
                n = document.createElementNS(svgNS, 'circle');
                [['cx', 0], ['cy', 1], ['r', 2]].forEach(([k, i]) => n.setAttribute(k, String(r.circle[i])));
            } else {
                n = document.createElementNS(svgNS, 'path');
                n.setAttribute('d', r.points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('') + (r.kind === 'loop' || r.kind === 'area' ? 'Z' : ''));
            }
            n.setAttribute('class', `map-route route-${r.kind} layer-${r.layer}${picked ? ' picked' : ''}${r.unsure ? ' unsure' : ''}`);
            n.dataset.route = r.id;
            return n;
        };
        const refreshPins = () => {
            pinLayer.innerHTML = '';
            const { selected, others, kept = [], spots = [], picked = null, routes = [], pickedRoute = null, square = null } = opts.getPins();
            squareRect.style.display = square ? '' : 'none';
            if (square) {
                const [cx, cy] = squareCentre(map, square);
                squareRect.dataset.square = square;
                squareRect.setAttribute('x', String(cx - sq / 2));
                squareRect.setAttribute('y', String(cy - sq / 2));
            }
            routeSvg.innerHTML = '';
            // areas under lines, the picked route on top
            [...routes].sort((a, b) => (a.kind === 'area' ? 0 : 1) - (b.kind === 'area' ? 0 : 1) || (a.id === pickedRoute) - (b.id === pickedRoute))
                .forEach(r => routeSvg.appendChild(routeNode(r, r.id === pickedRoute)));
            spots.forEach(p => pinLayer.appendChild(spotNode(p, p.id === picked)));
            others.forEach(k => keyPinSpots(k).forEach(s => pinLayer.appendChild(pinNode(k, s, false))));
            kept.forEach(k => keyPinSpots(k).forEach(s => pinLayer.appendChild(pinNode(k, s, false, true))));
            if (selected) selected.spots.forEach(s => pinLayer.appendChild(pinNode(selected.key, s, true)));
            view.classList.toggle('moving-pin', Boolean(selected) && opts.moveMode());
            drawOverlay();
        };

        // Called once the viewer is on the page and has its size
        const measure = () => {
            vw = Math.max(1, view.clientWidth);
            vh = Math.max(1, view.clientHeight);
            fit = Math.min(vw, vh) / map.size;
        };
        const init = (saved) => {
            measure();
            if (saved) setCentre(saved.cx, saved.cy, saved.s);
            else setCentre(map.size / 2, map.size / 2, fit);
            refreshPins();
            apply();
        };
        // Zoom so every pin of the key fits, about the game's close-up zoom for one pin
        const flyToSpots = (spots) => {
            if (!spots.length) return;
            const xs = spots.map(s => s.x), ys = spots.map(s => s.y);
            const w = Math.max(...xs) - Math.min(...xs) + sq * 1.5, h = Math.max(...ys) - Math.min(...ys) + sq * 1.5;
            flyTo((Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...ys) + Math.min(...ys)) / 2, Math.min(1, vw / w, vh / h));
        };
        // GO TO GRID: fill the view with one square, keeping clear of what's on the map's edges
        // (pad, in px: the card and the panels). Returns where the square's middle ends up, as a share
        // of the view (0-1, 0-1).
        const flyToSquare = (square, pad = {}) => {
            let { left = 0, right = 0, bottom = 0 } = pad;
            if (vw - left - right < 260) left = right = 0; // no room beside them: use the whole map
            const [cx, cy] = squareCentre(map, square);
            const s = clamp(Math.min(1, (vw - left - right) / (sq * 1.1), (vh - bottom) / (sq * 1.2)), fit, MAP_MAX_ZOOM);
            const w = map.size * s;
            const tx = w <= vw ? (vw - w) / 2 : clamp((left + vw - right) / 2 - cx * s, vw - w, 0);
            const ty = w <= vh ? (vh - w) / 2 : clamp((vh - bottom) / 2 - cy * s, vh - w, 0);
            flyTo((vw / 2 - tx) / s, (vh / 2 - ty) / s, s, 700);
            return [(tx + cx * s) / vw, (ty + cy * s) / vh];
        };
        const squareOnScreen = (square) => {
            const [cx, cy] = squareCentre(map, square);
            return [(v.tx + cx * v.s) / vw, (v.ty + cy * v.s) / vh];
        };
        const resize = () => {
            const [cx, cy] = centre();
            const ratio = v.s / fit;
            sizeMapView(view);
            measure();
            setCentre(cx, cy, Math.max(fit, ratio <= 1.0001 ? fit : v.s));
            apply();
        };
        return {
            view, init, refreshPins, flyToSpots, flyToSquare, squareOnScreen, keepView, resize,
            // for tests and the overlay: the current view
            state: () => ({ s: v.s, fit, tx: v.tx, ty: v.ty, vw, vh, level: shownLevel, square: squareOf(map, ...centre()) }),
            setView: (cx, cy, s) => { anim = null; setCentre(cx, cy, s); apply(); saveView(); }
        };
    };

    // The map fills what's left of the panel under the header (phones: most of the screen)
    const sizeMapView = (view) => {
        const maxH = parseFloat(getComputedStyle(rightPanel).maxHeight);
        if (!Number.isFinite(maxH)) {
            // Phones: tall enough to explore, but not so tall the square map floats in black
            view.style.height = `${Math.max(320, Math.round(Math.min(window.innerHeight * 0.7, view.clientWidth * 1.25)))}px`;
            return;
        }
        const pr = rightPanel.getBoundingClientRect(), vr = view.getBoundingClientRect();
        const above = vr.top - pr.top + rightPanel.scrollTop;
        view.style.height = `${Math.max(360, Math.floor(maxH - above - 24))}px`;
    };

    const renderMapView = () => {
        rightPanel.innerHTML = '';
        const map = mapInfo('hajin');
        const header = buildDmzHeader();
        rightPanel.appendChild(header);
        if (!map) {
            rightPanel.appendChild(el('p', 'bp-empty', 'No map data.'));
            return;
        }
        const bar = el('div', 'map-bar');
        header.querySelector('.title-row').appendChild(bar);
        const hint = el('p', 'map-move-hint');
        header.appendChild(hint);

        const pinnedKey = () => {
            const k = state.ui.mapKey ? keyList().find(x => x.id === state.ui.mapKey) : null;
            return keyOnMap(k) && k.map === 'hajin' ? k : null;
        };
        let viewer = null;
        const button = (text, cls, aria, fn) => {
            const b = el('button', `ghost-button map-btn ${cls}`, text);
            b.type = 'button';
            if (aria) b.setAttribute('aria-label', aria);
            b.addEventListener('click', fn);
            return b;
        };
        const update = () => {
            fillBar(); fillLayers(); fillFind(); fillCards(); viewer.refreshPins();
            viewer.view.classList.toggle('placing-pin', Boolean(mapPinMode));
        };
        // MY PINS: pick one (its card opens) and fly to it
        const pickMyPin = (id, fly = true) => {
            mapSpotPicked = `mine-${id}`;
            myDeleteArmed = null;
            update();
            const sp = myPinSpots('hajin').find(x => x.mine.id === id);
            if (fly && sp) viewer.flyToSpots([sp]);
        };

        // ---- LAYERS panel (top left of the map) and the card of a clicked layer pin ----
        const layers = mapLayerList('hajin');
        const allSpots = mapSpots('hajin');
        const bossName = (id) => ((bossList().find(b => b.id === id) || {}).name || id);
        const panel = el('div', 'map-ui map-layers-panel');
        panel.setAttribute('role', 'group');
        panel.setAttribute('aria-label', 'Map layers');
        const card = el('div', 'map-ui map-spot-card');
        card.setAttribute('role', 'dialog');
        const pickedSpot = () => (mapSpotPicked && (mapSquare ? allSpots.concat(myPinSpots('hajin')) : shownMapSpots('hajin')).find(p => p.id === mapSpotPicked)) || null;
        // The pins on the map: the layers that are on, plus everything in the square whose list is open
        const visibleSpots = () => {
            const spots = shownMapSpots('hajin');
            if (!mapSquare) return spots;
            const info = mapSquareInfo('hajin', mapSquare);
            const more = [...info.spots, ...info.mine, pickedSpot()].filter(Boolean);
            return spots.concat(more.filter((p, i) => more.findIndex(x => x.id === p.id) === i && !spots.some(x => x.id === p.id)));
        };
        const keyCard = el('div', 'map-ui map-key-card');
        keyCard.setAttribute('role', 'dialog');
        const squareCard = el('div', 'map-ui map-square-card');
        squareCard.setAttribute('role', 'dialog');
        const findPanel = el('div', 'map-ui map-key-find');
        findPanel.setAttribute('role', 'search');
        findPanel.setAttribute('aria-label', 'Find a key on the map');
        const narrow = () => window.matchMedia('(max-width: 800px)').matches;

        // ---- GO TO GRID: type a square (the GO TO box, or just a letter on the map) and the map flies
        // there; click a square to list everything in it ----
        const openSquare = (square, [x, y], right = x < 0.5) => {
            mapSquare = square;
            mapSquareAside = false;
            mapSpotPicked = null;
            if (mapSquareFrom && mapSquareFrom.square !== square) mapSquareFrom = null;
            // the card goes on the other half of the map (phones: above or below)
            mapSquareSide = { right, top: y > 0.5 };
            if (narrow()) state.ui.mapFindOpen = state.ui.mapLayersOpen = false; // out of the way
            update();
        };
        const closeSquare = () => { mapSquare = null; mapSquareAside = false; mapSquareFrom = null; };
        const goToSquare = (square) => {
            if (narrow()) {
                openSquare(square, viewer.flyToSquare(square, { bottom: viewer.view.clientHeight * 0.42 }));
                viewer.view.scrollIntoView({ block: 'nearest' });
                return;
            }
            // The card goes on the side with more map beyond the square, past an open panel
            const { mapLayersOpen: layersOpen, mapFindOpen: findOpen } = state.ui;
            const right = !findOpen && (layersOpen || map.columns.indexOf(square[0]) < map.columns.length / 2);
            const pad = { left: (layersOpen ? 324 : 0) + (right ? 0 : 354), right: findOpen ? 334 : right ? 380 : 0 };
            openSquare(square, viewer.flyToSquare(square, pad), right);
        };
        const gridBox = el('label', 'map-goto');
        const gridText = el('span', 'map-goto-label', 'GO TO');
        const gridInput = document.createElement('input');
        gridInput.type = 'text';
        gridInput.className = 'map-goto-input';
        gridInput.maxLength = 4;
        gridInput.placeholder = 'F4';
        gridInput.autocomplete = 'off';
        gridInput.spellcheck = false;
        gridInput.setAttribute('autocapitalize', 'characters');
        const lastSquare = map.columns[map.columns.length - 1] + (map.rows - 1);
        gridInput.setAttribute('aria-label', `Go to a grid square (${map.columns[0]}0 to ${lastSquare})`);
        gridBox.title = 'Type a grid square, e.g. F4. You can also just start typing on the map.';
        gridBox.append(gridText, gridInput);
        const gridError = (bad) => {
            gridBox.classList.toggle('bad', bad);
            gridInput.setAttribute('aria-invalid', String(bad));
            gridText.textContent = bad ? `${map.columns[0]}0–${lastSquare}` : 'GO TO';
        };
        const tryGrid = (enter) => {
            const square = parseSquare(map, gridInput.value);
            gridError(!square && (enter ? gridInput.value.trim() !== '' : gridInput.value.replace(/[^a-z0-9]/gi, '').length > 1));
            if (!square) return;
            viewer.view.focus({ preventScroll: true }); // ready for the next square (and closes a phone's keyboard)
            goToSquare(square);
        };
        gridInput.addEventListener('focus', () => gridInput.select());
        gridInput.addEventListener('input', () => tryGrid(false));
        gridInput.addEventListener('blur', () => { gridError(false); gridInput.value = mapSquare || ''; });
        gridInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') tryGrid(true);
            else if (e.key === 'Escape') { e.stopPropagation(); viewer.view.focus({ preventScroll: true }); }
        });
        // "← F4" on a card opened from a square's list
        const squareBack = () => button(`← ${mapSquare}`, 'map-square-back', `Back to everything in ${mapSquare}`, () => {
            mapSpotPicked = null;
            mapSquareAside = false;
            mapPinMode = null;
            update();
            viewer.view.focus({ preventScroll: true });
        });
        const fillSquareCard = () => {
            squareCard.innerHTML = '';
            squareCard.hidden = !mapSquare || mapSquareAside || Boolean(pickedSpot());
            if (squareCard.hidden) return;
            const info = mapSquareInfo('hajin', mapSquare);
            const total = info.spots.length + info.areas.length + info.keys.length + info.mine.length;
            squareCard.setAttribute('aria-label', `Everything in ${mapSquare}`);
            const top = el('div', 'map-spot-card-top');
            top.appendChild(el('span', 'map-square-name', mapSquare));
            top.appendChild(el('span', 'recipe-count', `${total} thing${total === 1 ? '' : 's'}`));
            top.appendChild(button('✕', 'map-spot-close map-square-close', 'Close this square', () => {
                closeSquare();
                update();
                viewer.view.focus({ preventScroll: true });
            }));
            squareCard.appendChild(top);
            if (mapSquareFrom) {
                const from = mapSquareFrom;
                squareCard.appendChild(button(`← ${from.label}`, 'map-square-from', `Back to ${from.label}`, () => {
                    closeSquare();
                    Object.assign(state.ui, from.ui);
                    saveState();
                    render();
                    rightPanel.scrollTop = from.panel;
                    window.scrollTo(0, from.page);
                }));
            }
            if (info.places.length) squareCard.appendChild(el('h4', 'map-spot-title map-square-place', info.places.join(' · ')));
            if (!total) squareCard.appendChild(el('p', 'map-spot-line map-square-empty', 'Nothing on record in this square. It may still have loot or enemies: only marked places are listed.'));
            const row = (cls, mark, name, kind, sub, flag, aria, fn) => {
                const b = button('', `map-square-item ${cls}`, aria, () => { fn(); viewer.view.focus({ preventScroll: true }); });
                b.appendChild(mark);
                const text = el('span', 'map-square-text');
                text.appendChild(el('span', 'map-square-item-name', name));
                if (kind || sub) {
                    const line = el('span', 'map-square-sub');
                    if (kind) line.appendChild(el('span', 'map-square-kind', kind));
                    if (sub) line.appendChild(document.createTextNode(kind ? ` · ${sub}` : sub));
                    text.appendChild(line);
                }
                b.appendChild(text);
                if (flag) {
                    const f = el('span', 'map-square-flag', '⚠');
                    f.title = flag;
                    b.appendChild(f);
                }
                squareCard.appendChild(b);
                return b;
            };
            const pick = (p) => { mapSpotPicked = p.id; update(); };
            info.mine.forEach(p => { row(`my-${p.type}`, el('span', 'map-pin-mark map-spot-mark', p.icon), p.name, 'MY PIN', '', '', `Show ${p.name}`, () => pick(p)).dataset.spot = p.id; });
            layers.forEach(l => {
                const spots = info.spots.filter(p => p.layer === l.id), areas = info.areas.filter(a => a.route.layer === l.id);
                spots.forEach(p => {
                    const sub = p.extra ? 'only some sites list it' : p.spawn === 'always' ? 'always spawns' : '';
                    row(`layer-${l.id}`, el('span', 'map-pin-mark map-spot-mark', l.icon), p.name, l.label, sub, p.verify || '', `Show ${p.name}`, () => pick(p)).dataset.spot = p.id;
                });
                areas.forEach(({ route, spot }) => {
                    row(`layer-${l.id}`, el('span', 'map-pin-mark map-spot-mark', l.icon), spot.name, l.label, `area reaches here, pin in ${spot.grid}`,
                        route.unsure ? 'Only one site gives this area.' : '', `Show ${spot.name}`, () => { pick(spot); viewer.flyToSpots([spot]); }).dataset.spot = spot.id;
                });
            });
            if (info.keys.length) {
                const h = el('div', 'map-layer-group map-square-group', 'KEYS');
                h.appendChild(el('span', 'recipe-count', String(info.keys.length)));
                squareCard.appendChild(h);
                info.keys.forEach(k => {
                    const b = keyBuilding(k, mapSquare);
                    row(k.rarity ? `rarity-${k.rarity}` : 'no-rarity', el('span', 'map-key-dot'), k.name, '', b ? b.name : '', k.verify || '', `Show ${k.name}`, () => pickKey(k.id, false)).dataset.key = k.id;
                });
            }
        };
        // The three cards (a pin, the square's list, the pinned key) share one spot: one shows at a time
        const fillCards = () => {
            if (mapSquareAside && (!pinnedKey() || mapKeyCardHidden)) mapSquareAside = false;
            fillCard();
            fillSquareCard();
            fillKeyCard();
            [card, squareCard, keyCard].forEach(c => {
                c.classList.toggle('at-right', Boolean(mapSquare) && mapSquareSide.right && !state.ui.mapFindOpen);
                c.classList.toggle('at-top', Boolean(mapSquare) && mapSquareSide.top);
            });
        };
        // Pin a key, show its card and fly to it (FIND KEY results and the card's building lines)
        const pickKey = (id, fly = true) => {
            state.ui.mapKey = id;
            mapMoveMode = false;
            mapKeyCardHidden = false;
            mapSpotPicked = null;
            // A key in the open square: its card replaces the list ("← F4" goes back). Any other: the list closes
            const picked = pinnedKey();
            if (mapSquare && picked && picked.grids.includes(mapSquare)) mapSquareAside = true;
            else closeSquare();
            if (narrow()) state.ui.mapFindOpen = false; // phones: get the panel out of the way
            saveState();
            update();
            const k = pinnedKey();
            if (fly && k) viewer.flyToSpots(keyPinSpots(k));
        };
        const setLayer = (id, on) => {
            state.ui.mapLayers = layers.map(l => l.id).filter(x => (x === id ? on : state.ui.mapLayers.includes(x)));
            saveState();
            update();
        };
        const fillLayers = () => {
            panel.innerHTML = '';
            panel.hidden = !state.ui.mapLayersOpen;
            if (panel.hidden) return;
            const head = el('div', 'map-layers-head');
            head.appendChild(el('span', 'map-layers-title', 'MAP LAYERS'));
            const close = button('✕', 'map-layers-close', 'Close the layers panel', () => {
                state.ui.mapLayersOpen = false;
                saveState();
                update();
            });
            head.appendChild(close);
            panel.appendChild(head);
            const quick = el('div', 'map-layers-quick');
            quick.appendChild(button('ALL', 'map-layers-all', 'Show every layer', () => {
                state.ui.mapLayers = layers.map(l => l.id);
                state.ui.mapMyPins = true;
                saveState();
                update();
            }));
            quick.appendChild(button('NONE', 'map-layers-none', 'Hide every layer', () => {
                state.ui.mapLayers = [];
                state.ui.mapMyPins = false;
                saveState();
                update();
            }));
            panel.appendChild(quick);
            let group = null;
            layers.forEach(l => {
                // A heading per group (GET OUT, THREATS, SUPPLIES ...), like the Tac Map's own layer list
                if (l.group && l.group !== group) {
                    group = l.group;
                    panel.appendChild(el('div', 'map-layer-group', group));
                }
                const on = state.ui.mapLayers.includes(l.id);
                const row = el('div', `map-layer-row layer-${l.id}${on ? ' on' : ''}`);
                row.dataset.layer = l.id;
                const lab = el('label', 'map-layer-toggle');
                const box = document.createElement('input');
                box.type = 'checkbox';
                box.checked = on;
                box.addEventListener('change', () => setLayer(l.id, box.checked));
                lab.appendChild(box);
                lab.appendChild(el('span', 'map-pin-mark map-spot-mark', l.icon));
                lab.appendChild(el('span', 'map-layer-label', l.label));
                lab.appendChild(el('span', 'recipe-count', String(allSpots.filter(p => p.layer === l.id).length)));
                row.appendChild(lab);
                // ⓘ shows what to know about the layer (kept short so the map stays visible)
                const infoOpen = mapLayerInfo.has(l.id);
                const info = button('i', `map-layer-info${infoOpen ? ' active' : ''}`, `${infoOpen ? 'Hide' : 'Show'} what to know about ${l.label}`, () => {
                    if (infoOpen) mapLayerInfo.delete(l.id); else mapLayerInfo.add(l.id);
                    fillLayers();
                });
                info.setAttribute('aria-expanded', String(infoOpen));
                row.appendChild(info);
                panel.appendChild(row);
                if (infoOpen) panel.appendChild(el('p', 'map-layer-note', l.note));
                if (!on) return;
                if (l.id === 'lieutenant') {
                    // Show one Lieutenant's home areas, or all of them
                    const bosses = [...new Set(allSpots.filter(p => p.layer === 'lieutenant' && p.bossId).map(p => p.bossId))];
                    const chips = el('div', 'map-lt-filter');
                    [['all', 'ALL'], ...bosses.map(b => [b, bossName(b).replace(/^THE /, '')])].forEach(([id, text]) => {
                        const chip = button(text, `map-lt-chip${state.ui.mapLt === id ? ' active' : ''}`, id === 'all' ? 'Show every Lieutenant' : `Show only ${bossName(id)}`, () => {
                            state.ui.mapLt = id;
                            saveState();
                            update();
                            if (id !== 'all') viewer.flyToSpots(shownMapSpots('hajin').filter(p => p.bossId === id));
                        });
                        chip.dataset.boss = id;
                        chip.setAttribute('aria-pressed', String(state.ui.mapLt === id));
                        chips.appendChild(chip);
                    });
                    panel.appendChild(chips);
                }
            });
            // YOURS: your own pins (ADD PIN), with a list that flies to each one
            panel.appendChild(el('div', 'map-layer-group', 'YOURS'));
            const mine = myPinSpots('hajin');
            const myRow = el('div', `map-layer-row layer-mine${state.ui.mapMyPins ? ' on' : ''}`);
            myRow.dataset.layer = 'mine';
            const myLab = el('label', 'map-layer-toggle');
            const myBox = document.createElement('input');
            myBox.type = 'checkbox';
            myBox.checked = state.ui.mapMyPins;
            myBox.addEventListener('change', () => {
                state.ui.mapMyPins = myBox.checked;
                if (!myBox.checked && String(mapSpotPicked).startsWith('mine-')) mapSpotPicked = null;
                saveState();
                update();
            });
            myLab.appendChild(myBox);
            myLab.appendChild(el('span', 'map-pin-mark map-spot-mark', '✎'));
            myLab.appendChild(el('span', 'map-layer-label', 'MY PINS'));
            myLab.appendChild(el('span', 'recipe-count', String(mine.length)));
            myRow.appendChild(myLab);
            panel.appendChild(myRow);
            if (state.ui.mapMyPins) {
                if (!mine.length) panel.appendChild(el('p', 'map-layer-note map-my-empty', 'None yet: press ADD PIN, then click the map.'));
                else {
                    const list = el('div', 'map-my-list');
                    mine.forEach(sp => {
                        const item = button('', `map-my-item my-${sp.type}${mapSpotPicked === sp.id ? ' active' : ''}`, `Show ${sp.name} (${sp.grid})`, () => pickMyPin(sp.mine.id));
                        item.dataset.pin = sp.mine.id;
                        item.appendChild(el('span', 'map-pin-mark map-spot-mark', sp.icon));
                        item.appendChild(el('span', 'map-my-item-name', sp.name));
                        item.appendChild(el('span', 'key-grid', sp.grid));
                        list.appendChild(item);
                    });
                    panel.appendChild(list);
                }
            }
            panel.appendChild(el('p', 'map-layers-foot', 'Positions are approximate (about a quarter of a grid square) until they\'re checked against the in-game Tac Map. Pins with only a grid square sit in its middle.'));
        };
        // Your own pin's card: its type, your note, MOVE and DELETE
        const fillMyCard = (p) => {
            const pin = p.mine;
            const top = el('div', 'map-spot-card-top');
            if (mapSquare) top.appendChild(squareBack());
            const tag = el('span', `map-spot-tag layer-mine my-${pin.type}`);
            tag.appendChild(el('span', 'map-pin-mark map-spot-mark', MY_PIN_TYPES[pin.type].icon));
            tag.appendChild(el('span', null, 'MY PIN'));
            top.appendChild(tag);
            top.appendChild(gridChips([p.grid]));
            top.appendChild(button('✕', 'map-spot-close', 'Close', () => { mapSpotPicked = null; mapPinMode = null; closeSquare(); update(); }));
            card.appendChild(top);
            const title = el('h4', 'map-spot-title', p.name);
            card.appendChild(title);
            card.setAttribute('aria-label', p.name);
            const types = el('div', 'map-my-types');
            Object.entries(MY_PIN_TYPES).forEach(([t, info]) => {
                const b = button(`${info.icon} ${info.label}`, `map-my-type my-${t}${pin.type === t ? ' active' : ''}`, `Mark it as ${info.label.toLowerCase()}`, () => {
                    pin.type = t;
                    saveState();
                    update();
                });
                b.dataset.type = t;
                b.setAttribute('aria-pressed', String(pin.type === t));
                types.appendChild(b);
            });
            card.appendChild(types);
            const note = document.createElement('textarea');
            note.className = 'map-my-note';
            note.rows = 3;
            note.maxLength = 300;
            note.placeholder = 'What\'s here? e.g. good loot, our stash, camper on the roof';
            note.setAttribute('aria-label', 'Your note for this pin');
            note.value = pin.note;
            note.addEventListener('input', () => {
                pin.note = note.value.slice(0, 300);
                saveState();
                title.textContent = myPinTitle(pin);
                card.setAttribute('aria-label', title.textContent);
                viewer.refreshPins();
                fillLayers();
            });
            card.appendChild(note);
            const moving = mapPinMode === pin.id;
            const links = el('div', 'map-spot-links');
            links.appendChild(button(moving ? 'CLICK THE MAP…' : 'MOVE', `map-my-move${moving ? ' active' : ''}`,
                moving ? 'Click the map where it should go (Esc to cancel)' : 'Move this pin: press, then click the map', () => {
                    mapPinMode = moving ? null : pin.id;
                    mapMoveMode = false;
                    update();
                    viewer.view.focus({ preventScroll: true });
                }));
            const armed = myDeleteArmed === pin.id;
            links.appendChild(button(armed ? 'SURE? DELETE' : 'DELETE', `map-my-delete${armed ? ' armed' : ''}`,
                armed ? 'Press again to delete this pin' : 'Delete this pin', () => {
                    if (!armed) { myDeleteArmed = pin.id; fillCard(); return; }
                    state.myPins = state.myPins.filter(x => x.id !== pin.id);
                    myDeleteArmed = null;
                    mapSpotPicked = null;
                    if (mapPinMode === pin.id) mapPinMode = null;
                    saveState();
                    update();
                }));
            card.appendChild(links);
            card.appendChild(el('p', 'map-spot-pos', 'Your pin: saved in this browser, and in Export.'));
        };
        const fillCard = () => {
            card.innerHTML = '';
            const p = pickedSpot();
            card.hidden = !p;
            if (!p) return;
            if (p.mine) { fillMyCard(p); return; }
            const l = layers.find(x => x.id === p.layer) || { label: p.layer, icon: '•' };
            const top = el('div', 'map-spot-card-top');
            if (mapSquare) top.appendChild(squareBack());
            const tag = el('span', `map-spot-tag layer-${p.layer}`);
            tag.appendChild(el('span', 'map-pin-mark map-spot-mark', l.icon));
            tag.appendChild(el('span', null, l.label));
            top.appendChild(tag);
            top.appendChild(gridChips([p.grid]));
            top.appendChild(button('✕', 'map-spot-close', 'Close', () => { mapSpotPicked = null; closeSquare(); update(); }));
            card.appendChild(top);
            card.appendChild(el('h4', 'map-spot-title', p.name));
            card.setAttribute('aria-label', p.name);
            if (l.short) card.appendChild(el('p', 'map-spot-line map-spot-short', l.short));
            if (p.spawn === 'always') card.appendChild(el('p', 'map-spot-line map-spot-always', 'Always spawns.'));
            else if (p.layer === 'uav') card.appendChild(el('p', 'map-spot-line', 'A possible spot: only some get a tower each match.'));
            if (p.layer === 'exfil') card.appendChild(el('p', 'map-spot-line', 'One of the possible exfils: only 3 or 4 are open each match.'));
            if (p.notes) card.appendChild(el('p', 'map-spot-line', p.notes));
            if (p.verify) card.appendChild(el('p', 'map-spot-line key-flag', `⚠ ${p.verify}`));
            card.appendChild(el('p', 'map-spot-pos', p.approx
                ? `Position: ${l.posNote || 'approximate, converted from codmunity\'s map and lined up with your screenshots'}.`
                : `Position: only the grid square is known, so the pin sits in the middle of ${p.grid}.`));
            const links = el('div', 'map-spot-links');
            if (p.bossId) {
                links.appendChild(button('BOSS PAGE', 'map-spot-boss', `Open ${bossName(p.bossId)} on the Boss Board`, () => {
                    state.ui.dmzView = 'bosses';
                    state.ui.bossId = p.bossId;
                    mapSpotPicked = null;
                    saveState();
                    render();
                }));
            }
            const r = p.refId && refList().find(x => x.id === p.refId);
            if (r) {
                links.appendChild(button('REFERENCE PAGE', 'map-spot-ref', `Open the reference page ${r.title}`, () => {
                    mapSpotPicked = null;
                    openRef(r.id);
                }));
            }
            if (links.children.length) card.appendChild(links);
        };
        // ---- FIND KEY panel (top right): search Hajin keys by name, building, grid; filter by area / rarity ----
        // Tick keys to see them on the map together; PICKED lists only those (whatever the search and filters say)
        let findResults = null, findPicked = null, findPickedOnly = false;
        const findList = () => (findPickedOnly ? pickedKeys() : mapFilteredKeys().filter(k => keyMatches(k, mapKeyQuery)));
        const showAllPicked = () => {
            state.ui.mapFindOpen = false; // it would cover part of the map
            mapKeyCardHidden = true;
            mapSpotPicked = null;
            closeSquare();
            saveState();
            update();
            viewer.view.focus({ preventScroll: true });
            viewer.flyToSpots(pickedKeys().flatMap(keyPinSpots));
        };
        const fillPicked = () => {
            findPicked.innerHTML = '';
            const n = state.ui.mapKeys.length;
            if (!n) {
                findPicked.appendChild(el('span', 'map-picked-hint', 'Tick the keys you want on the map together.'));
                return;
            }
            const only = button(`PICKED · ${n}`, `map-picked-only${findPickedOnly ? ' active' : ''}`,
                findPickedOnly ? 'Back to the search results' : 'List only the picked keys', () => {
                    findPickedOnly = !findPickedOnly;
                    fillFindResults();
                    findPanel.querySelector('.map-picked-only').focus({ preventScroll: true });
                });
            only.setAttribute('aria-pressed', String(findPickedOnly));
            findPicked.appendChild(only);
            findPicked.appendChild(button('SHOW ALL', 'map-picked-show', 'Zoom so every picked key is on screen', showAllPicked));
            findPicked.appendChild(button('CLEAR', 'map-picked-clear', 'Take every picked key off the map', () => clearPickedKeys(update)));
        };
        const fillFindResults = () => {
            if (!findResults) return;
            if (!state.ui.mapKeys.length) findPickedOnly = false;
            fillPicked();
            // the list is drawn again: stay where you were in it, on the box you ticked
            const at = findResults.scrollTop;
            const ticked = findResults.contains(document.activeElement) ? document.activeElement.dataset.pick : null;
            findResults.innerHTML = '';
            const found = findList();
            findPanel.querySelector('.map-find-count').textContent = `${found.length} key${found.length === 1 ? '' : 's'}`;
            if (!found.length) {
                findResults.appendChild(el('p', 'map-find-empty', 'No key matches. Try fewer words, or set the filters back to ALL.'));
                return;
            }
            found.forEach(k => {
                const b = el('button', `map-find-result${k.rarity ? ` rarity-${k.rarity}` : ' no-rarity'}${state.ui.mapKey === k.id ? ' active' : ''}`);
                b.type = 'button';
                b.dataset.key = k.id;
                const top = el('span', 'map-find-top');
                top.appendChild(el('span', 'map-key-dot'));
                top.appendChild(el('span', 'map-find-name', k.name));
                top.appendChild(gridChips(k.grids));
                b.appendChild(top);
                const where = keyBuildingNames(k);
                b.appendChild(el('span', 'map-find-where', where.length ? (where.length > 2 ? `${where.length} buildings` : where.join(' · ')) : k.area));
                b.addEventListener('click', () => pickKey(k.id));
                const row = el('div', 'map-find-row');
                row.append(keyTick(k, (on) => {
                    // unticking the key that's pinned takes its pin off too
                    if (!on && state.ui.mapKey === k.id) {
                        state.ui.mapKey = null;
                        mapMoveMode = false;
                        saveState();
                    }
                    update();
                }), b);
                findResults.appendChild(row);
            });
            findResults.scrollTop = at;
            if (ticked) (findResults.querySelector(`[data-pick="${ticked}"]`) || findPanel.querySelector('.map-picked-only') || findPanel.querySelector('.map-find-input')).focus({ preventScroll: true });
        };
        const fillFind = () => {
            findPanel.hidden = !state.ui.mapFindOpen;
            if (findPanel.hidden) {
                findPanel.innerHTML = '';
                findResults = null;
                findPickedOnly = false;
                return;
            }
            if (findResults) { // already built: keep the search box (and its focus), refresh the list
                fillFindResults();
                return;
            }
            const head = el('div', 'map-layers-head');
            head.appendChild(el('span', 'map-layers-title', 'FIND A KEY'));
            head.appendChild(el('span', 'recipe-count map-find-count'));
            head.appendChild(button('✕', 'map-find-close', 'Close FIND KEY', () => {
                state.ui.mapFindOpen = false;
                saveState();
                update();
            }));
            findPanel.appendChild(head);
            const input = document.createElement('input');
            input.type = 'search';
            input.className = 'map-find-input';
            input.placeholder = 'Name, building, area or grid';
            input.setAttribute('aria-label', 'Search Hajin keys');
            input.value = mapKeyQuery;
            input.addEventListener('input', () => { mapKeyQuery = input.value; findPickedOnly = false; fillFindResults(); });
            input.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    const first = findList()[0];
                    if (first) pickKey(first.id);
                } else if (e.key === 'Escape' && input.value) {
                    e.stopPropagation();
                    input.value = mapKeyQuery = '';
                    fillFindResults();
                }
            });
            findPanel.appendChild(input);
            const filters = el('div', 'map-find-filters');
            const hajin = keyList().filter(k => k.map === 'hajin' && keyOnMap(k));
            const select = (cls, label, value, options, onChange) => {
                const sel = document.createElement('select');
                sel.className = `map-find-select ${cls}`;
                sel.setAttribute('aria-label', label);
                options.forEach(([v, t]) => {
                    const o = document.createElement('option');
                    o.value = v;
                    o.textContent = t;
                    sel.appendChild(o);
                });
                sel.value = value;
                sel.addEventListener('change', () => { onChange(sel.value); findPickedOnly = false; saveState(); fillFindResults(); viewer.refreshPins(); });
                filters.appendChild(sel);
            };
            select('map-find-area', 'Filter by area', state.ui.mapKeyArea,
                [['all', 'ALL AREAS'], ...[...new Set(hajin.map(k => k.area))].map(a => [a, a])], v => { state.ui.mapKeyArea = v; });
            const rarities = dmzSettings.rarities.map(r => r.id).filter(r => hajin.some(k => k.rarity === r));
            select('map-find-rarity', 'Filter by rarity', state.ui.mapKeyRarity,
                [['all', 'ALL RARITIES'], ...rarities.map(r => [r, rarityLabel[r] || r.toUpperCase()]),
                    ...(hajin.some(k => !k.rarity) ? [['none', 'RARITY ?']] : [])], v => { state.ui.mapKeyRarity = v; });
            findPanel.appendChild(filters);
            findPicked = el('div', 'map-picked');
            findPanel.appendChild(findPicked);
            findPanel.appendChild(el('p', 'map-find-foot', 'The filters also apply to ALL KEYS.'));
            findResults = el('div', 'map-find-results');
            findPanel.insertBefore(findResults, findPanel.lastChild);
            fillFindResults();
        };

        // ---- The pinned key's card (bottom left, when no layer pin's card is open) ----
        const fillKeyCard = () => {
            keyCard.innerHTML = '';
            const k = pinnedKey();
            keyCard.hidden = !k || mapKeyCardHidden || Boolean(pickedSpot()) || !squareCard.hidden;
            if (keyCard.hidden) return;
            keyCard.setAttribute('aria-label', k.name);
            const top = el('div', 'map-spot-card-top');
            if (mapSquare) top.appendChild(squareBack());
            top.appendChild(rarityBadge(k.rarity));
            top.appendChild(gridChips(k.grids));
            top.appendChild(button('✕', 'map-spot-close map-key-card-close', 'Close the key card (the pin stays)', () => {
                mapKeyCardHidden = true;
                closeSquare();
                update();
            }));
            keyCard.appendChild(top);
            keyCard.appendChild(el('h4', 'map-spot-title', k.name));
            const spots = keyPinSpots(k);
            const places = spots.map(sp => ({ sp, b: keyBuilding(k, sp.grid) }));
            if (places.some(p => p.b)) {
                const list = el('div', 'map-key-buildings');
                places.forEach(p => {
                    const name = p.b ? p.b.name : `Somewhere in ${p.sp.grid}`;
                    if (places.length > 1) {
                        // Several doors: each line flies to that one
                        const b = button('', 'map-key-building', `Go to ${name} (${p.sp.grid})`, () => viewer.flyToSpots([p.sp]));
                        b.appendChild(el('span', 'map-key-building-name', name));
                        b.appendChild(el('span', 'key-grid', p.sp.grid));
                        list.appendChild(b);
                    } else {
                        list.appendChild(el('p', 'map-key-building map-key-building-one', `Building: ${name}`));
                    }
                });
                keyCard.appendChild(list);
            }
            if (k.directions) keyCard.appendChild(el('p', 'map-spot-line', k.directions));
            if (k.opens) keyCard.appendChild(el('p', 'map-spot-line map-key-opens', `Opens: ${k.opens}`));
            if (k.verify) keyCard.appendChild(el('p', 'map-spot-line key-flag', `⚠ ${k.verify}`));
            const pos = spots.some(sp => sp.moved) ? 'Position: where you put it with MOVE PIN.'
                : spots.every(sp => sp.building) ? `Position: the building, ${(places[0].b.posNote || 'approximate')}. Use MOVE PIN to put it on the door.`
                    : spots.some(sp => sp.building) ? 'Position: the buildings that are known; the rest sit in the middle of their grid square.'
                        : `Position: only the grid square is known, so the pin sits in the middle of ${k.grids.join(', ')}. Use MOVE PIN once you find the door.`;
            keyCard.appendChild(el('p', 'map-spot-pos', pos));
            const links = el('div', 'map-spot-links');
            links.appendChild(button('KEY PAGE', 'map-key-card-page', `Open ${k.name}`, () => {
                state.ui.dmzView = 'keys';
                state.ui.keyId = k.id;
                mapMoveMode = false;
                saveState();
                render();
            }));
            // (unpicking here leaves the pin and this card until you pin another key)
            const pick = keyTick(k, () => { update(); const again = keyCard.querySelector('.key-tick'); if (again) again.focus({ preventScroll: true }); }, ['PICK', '✓ PICKED']);
            pick.classList.add('map-btn');
            links.appendChild(pick);
            keyCard.appendChild(links);
        };

        const fillBar = () => {
            // The GO TO box stays in place (taking it out would drop what you're typing)
            if (gridBox.parentNode !== bar) bar.appendChild(gridBox);
            while (bar.lastChild !== gridBox) bar.lastChild.remove();
            if (document.activeElement !== gridInput) gridInput.value = mapSquare || '';
            const k = pinnedKey();
            if (k) {
                const chip = el('div', `map-key-chip ${k.rarity ? `rarity-${k.rarity}` : 'no-rarity'}`);
                chip.title = k.name; // the name is cut short when the bar is tight
                chip.appendChild(el('span', 'map-key-dot'));
                chip.appendChild(el('span', 'map-key-name', k.name));
                chip.appendChild(gridChips(k.grids));
                bar.appendChild(chip);
                bar.appendChild(button('KEY PAGE', 'map-open-key', `Open ${k.name}`, () => {
                    state.ui.dmzView = 'keys';
                    state.ui.keyId = k.id;
                    mapMoveMode = false;
                    saveState();
                    render();
                }));
                bar.appendChild(button(mapMoveMode ? 'DONE' : 'MOVE PIN', `map-move${mapMoveMode ? ' active' : ''}`, null, () => {
                    mapMoveMode = !mapMoveMode;
                    update();
                }));
                if (state.keyPins[k.id]) {
                    bar.appendChild(button('RESET PIN', 'map-reset', 'Put the pin back where it started (its building, or the middle of its grid square)', () => {
                        delete state.keyPins[k.id];
                        saveState();
                        update();
                    }));
                }
                bar.appendChild(button('✕', 'map-clear', `Take ${k.name} off the map`, () => {
                    state.ui.mapKey = null;
                    mapMoveMode = false;
                    setKeyPicked(k.id, false); // (saves)
                    update();
                }));
            } else {
                bar.appendChild(el('span', 'map-bar-hint', 'Type or click a square to see what\'s in it.'));
            }
            const picks = state.ui.mapKeys.length;
            bar.appendChild(button(picks ? `FIND KEY · ${picks}` : 'FIND KEY', `map-find-btn${state.ui.mapFindOpen ? ' active' : ''}`,
                state.ui.mapFindOpen ? 'Close FIND KEY' : 'Search for a key and show it on the map', () => {
                    state.ui.mapFindOpen = !state.ui.mapFindOpen;
                    if (state.ui.mapFindOpen && narrow()) state.ui.mapLayersOpen = false;
                    saveState();
                    update();
                    const input = findPanel.querySelector('.map-find-input');
                    if (input && !narrow()) input.focus();
                }));
            const layersOn = state.ui.mapLayers.length;
            bar.appendChild(button(layersOn ? `LAYERS · ${layersOn}` : 'LAYERS', `map-layers-btn${state.ui.mapLayersOpen ? ' active' : ''}`,
                state.ui.mapLayersOpen ? 'Close the layers panel' : 'Show exfils, Lieutenants, towers, caches, stations and more on the map', () => {
                    state.ui.mapLayersOpen = !state.ui.mapLayersOpen;
                    if (state.ui.mapLayersOpen && narrow()) state.ui.mapFindOpen = false;
                    saveState();
                    update();
                }));
            bar.appendChild(button(mapPinMode === 'add' ? 'CANCEL PIN' : 'ADD PIN', `map-add-pin${mapPinMode === 'add' ? ' active' : ''}`,
                mapPinMode === 'add' ? 'Stop adding a pin (Esc)' : 'Drop your own pin with a note: press, then click the map', () => {
                    mapPinMode = mapPinMode === 'add' ? null : 'add';
                    mapMoveMode = false;
                    update();
                    viewer.view.focus({ preventScroll: true });
                }));
            bar.appendChild(button('ALL KEYS', `map-all-keys${state.ui.mapAllKeys ? ' active' : ''}`, 'Show every Hajin key', () => {
                state.ui.mapAllKeys = !state.ui.mapAllKeys;
                saveState();
                update();
            }));
            bar.appendChild(button(state.ui.mapExpanded ? 'EXIT EXPAND' : 'EXPAND', `map-expand${state.ui.mapExpanded ? ' active' : ''}`,
                state.ui.mapExpanded ? 'Show the header and DMZ sections again (Esc)' : 'Hide the header and DMZ sections so the map fills the window',
                () => setMapExpanded(!state.ui.mapExpanded)));
            hint.textContent = mapPinMode === 'add' ? 'Click the map where you want your pin (Esc to cancel).'
                : mapPinMode ? 'Click the map where your pin should go (Esc to cancel).'
                    : k && mapMoveMode
                        ? (k.grids.length > 1 ? 'Click the map to move the nearest pin there, or drag a pin. Press DONE when it sits on the door.' : 'Click the map where the door is, or drag the pin. Press DONE when it sits on the door.')
                        : '';
            hint.hidden = !hint.textContent;
        };

        viewer = buildMapViewer(map, {
            getPins: () => {
                const k = pinnedKey();
                const shownKeys = new Set(state.ui.mapAllKeys ? mapFilteredKeys().map(x => x.id) : []);
                const squareKeys = new Set(mapSquare ? mapSquareInfo('hajin', mapSquare).keys.map(x => x.id) : []);
                return {
                    selected: k ? { key: k, spots: keyPinSpots(k) } : null,
                    kept: pickedKeys().filter(x => !k || x.id !== k.id),
                    others: keyList().filter(x => (!k || x.id !== k.id) && !keyPicked(x.id) && (shownKeys.has(x.id) || squareKeys.has(x.id))),
                    spots: visibleSpots(),
                    square: mapSquare,
                    picked: pickedSpot() ? mapSpotPicked : null,
                    routes: mapRoutes('hajin').filter(r => state.ui.mapLayers.includes(r.layer) || (mapSquare && r.id === (pickedSpot() || {}).routeId)),
                    pickedRoute: (pickedSpot() || {}).routeId || null
                };
            },
            // A pin opens its card. Anywhere else: closes an open card, or lists the square you clicked
            // (click it again to close)
            onPickSpot: (id, square) => {
                if (id) {
                    mapSquareTap = null;
                    if (id === mapSpotPicked) return;
                    mapSpotPicked = id;
                    update();
                    return;
                }
                // The second click of a double-click (which zooms): back to how it was
                const now = performance.now(), last = mapSquareTap;
                if (last && now - last.at < 350) {
                    mapSquareTap = null;
                    [mapSquare, mapSquareAside, mapSpotPicked] = last.before;
                    update();
                    return;
                }
                mapSquareTap = { at: now, before: [mapSquare, mapSquareAside, mapSpotPicked] };
                if (mapSpotPicked && !mapSquare) mapSpotPicked = null;
                else if (square && (square !== mapSquare || mapSpotPicked || mapSquareAside)) { openSquare(square, viewer.squareOnScreen(square)); return; }
                else closeSquare();
                update();
            },
            moveMode: () => mapMoveMode && Boolean(pinnedKey()),
            // MY PINS: drop a new pin, or move the one being moved, where you clicked
            onTapMap: (x, y) => {
                if (!mapPinMode) return false;
                if (mapPinMode === 'add') {
                    if (state.myPins.length >= MY_PIN_MAX) { mapPinMode = null; update(); return true; }
                    const id = `p${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
                    state.myPins.push({ id, map: 'hajin', x: Math.round(x), y: Math.round(y), type: 'note', note: '' });
                    state.ui.mapMyPins = true;
                    mapPinMode = null;
                    saveState();
                    pickMyPin(id, false);
                    const note = card.querySelector('.map-my-note');
                    if (note && !narrow()) note.focus();
                } else {
                    const pin = state.myPins.find(p => p.id === mapPinMode);
                    if (pin) Object.assign(pin, { x: Math.round(x), y: Math.round(y) });
                    mapPinMode = null;
                    saveState();
                    update();
                }
                return true;
            },
            onPickKey: (id) => pickKey(id, false),
            onMovePin: (grid, x, y) => {
                const k = pinnedKey();
                if (!k) return;
                state.keyPins[k.id] = { ...(state.keyPins[k.id] || {}), [grid]: [Math.round(x), Math.round(y)] };
                saveState();
                update();
            }
        });
        fillBar();
        viewer.typeLetter = (letter) => {
            if (!map.columns.includes(letter)) return false;
            gridInput.focus({ preventScroll: true });
            gridInput.value = letter;
            gridError(false);
            return true;
        };
        viewer.view.append(panel, findPanel, card, squareCard, keyCard);
        // Esc stops adding or moving one of your pins, then closes a square's list (before EXPAND's
        // Esc closes the big map)
        viewer.view.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape' || !(mapPinMode || mapSquare)) return;
            if (!mapPinMode && e.target.closest('input, textarea, select')) return;
            e.preventDefault();
            e.stopPropagation();
            if (mapPinMode) mapPinMode = null;
            else { closeSquare(); mapSpotPicked = null; }
            update();
        });
        fillLayers();
        fillFind();
        fillCards();
        viewer.view.mapApi = viewer; // lets the browser tests read the zoom and position
        rightPanel.appendChild(viewer.view);
        rightPanel.appendChild(el('p', 'map-note', 'Map made from your own in-game screenshots (30 Nov 2026), match icons cleaned off. Key pins sit on the key\'s building where its position is known, else in the middle of its grid square: no site gives exact door spots, so use MOVE PIN to put one on the door once you find it. LAYERS pins are approximate until checked against the in-game Tac Map.'));
        sizeMapView(viewer.view);
        viewer.init(state.ui.mapView);
        activeMap = viewer;
        if (mapFlyPending) {
            const k = mapFlyPending === 'picked' ? null : pinnedKey();
            const keys = mapFlyPending === 'picked' ? pickedKeys() : k ? [k] : [];
            mapFlyPending = false;
            viewer.flyToSpots(keys.flatMap(keyPinSpots));
        }
        // (called once the page is in place: see render)
        viewer.openPending = () => {
            if (!mapSquarePending) return;
            mapSquareFrom = mapSquarePending;
            mapSquarePending = null;
            viewer.view.focus({ preventScroll: true }); // Esc closes the list
            goToSquare(mapSquareFrom.square);
        };
    };

    // =========================
    // RIGHT PANEL: TRAIT PLANNER (DMZ Operator traits: plan a build per Operator)
    // =========================
    // Trait data lives in mw4-data.js (dmzSettings.traits); your builds are state.traitBuilds (see
    // normTraitBuilds). Rows fill from the bottom, 1 point each, so a tree costs as many points as its
    // highest pick; rows you leave open below it still count (you take whatever rolls there).
    const traitById = (id) => [...traitData.majors, ...traitData.minors, ...traitData.prestige].find(t => t.id === id);
    const treeLabel = (id) => (traitData.trees.find(t => t.id === id) || {}).label || id;
    const treeTop = (build, tree) => Math.max(0, ...Object.keys(build.picks[tree] || {}).map(Number));
    const traitPoints = (build) => traitData.trees.reduce((n, t) => n + treeTop(build, t.id), 0);
    // Where a Minor sits in a build: { tree, row } or null
    const traitPlace = (build, id) => {
        for (const t of traitData.trees) {
            const row = Object.keys(build.picks[t.id] || {}).find(r => build.picks[t.id][r] === id);
            if (row) return { tree: t.id, row: Number(row) };
        }
        return null;
    };
    const TRAIT_BUILD_MAX = 50;
    const newTraitBuild = (name) => ({
        id: `t${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`,
        name, picks: {}, prestige: [], notes: ''
    });
    const freeBuildName = () => {
        for (let n = state.traitBuilds.length + 1; ; n++) {
            if (!state.traitBuilds.some(b => b.name === `Build ${n}`)) return `Build ${n}`;
        }
    };
    let traitDraft = null; // shown while there's no build yet; saved with your first change

    const renderTraitPlanner = () => {
        const keepScroll = rightPanel.scrollTop;
        rightPanel.innerHTML = '';
        const header = buildDmzHeader();
        header.appendChild(el('p', 'panel-subtitle', 'Plan the traits you want on an Operator, then keep this open while you pick them in game.'));
        rightPanel.appendChild(header);

        if (!state.traitBuilds.length) traitDraft = traitDraft || newTraitBuild('Build 1');
        else traitDraft = null;
        const build = traitDraft || state.traitBuilds.find(b => b.id === state.ui.traitBuild) || state.traitBuilds[0];
        const save = () => {
            if (build === traitDraft) {
                state.traitBuilds.push(build);
                traitDraft = null;
            }
            if (state.traitBuilds.includes(build)) state.ui.traitBuild = build.id;
            saveState();
            renderDmzNav();
        };
        // Draw the page again, keeping your place in it. focus: a selector for what you were on
        const redraw = (focus) => {
            renderTraitPlanner();
            const n = focus && rightPanel.querySelector(focus);
            if (n) n.focus({ preventScroll: true });
        };
        const button = (cls, text, aria, fn) => {
            const b = el('button', cls, text);
            b.type = 'button';
            if (aria) b.setAttribute('aria-label', aria);
            b.addEventListener('click', fn);
            return b;
        };

        // ---- your builds ----
        const tabs = el('div', 'trait-builds');
        tabs.setAttribute('role', 'group');
        tabs.setAttribute('aria-label', 'Your builds');
        state.traitBuilds.forEach(b => {
            const t = button(`ghost-button trait-build${b === build ? ' active' : ''}`, '', null, () => {
                state.ui.traitBuild = b.id;
                saveState();
                redraw(`[data-build="${b.id}"]`);
            });
            t.dataset.build = b.id;
            t.setAttribute('aria-pressed', String(b === build));
            t.appendChild(el('span', 'trait-build-name', b.name || 'No name'));
            t.appendChild(el('span', 'trait-build-points', `${traitPoints(b)}/${traitData.points}`));
            tabs.appendChild(t);
        });
        const addBuild = (b) => {
            if (state.traitBuilds.length >= TRAIT_BUILD_MAX) {
                showToast({ label: 'NO MORE BUILDS', name: `${TRAIT_BUILD_MAX} at most`, detail: 'Delete one first.', kind: 'info' });
                return;
            }
            state.traitBuilds.push(b);
            state.ui.traitBuild = b.id;
            saveState();
            renderDmzNav();
            redraw('.trait-name');
            rightPanel.querySelector('.trait-name').select();
        };
        if (state.traitBuilds.length) tabs.appendChild(button('ghost-button trait-new', '+ NEW BUILD', null, () => addBuild(newTraitBuild(freeBuildName()))));
        header.appendChild(tabs);

        const bar = el('div', 'trait-bar');
        const name = document.createElement('input');
        name.type = 'text';
        name.className = 'text-input trait-name';
        name.maxLength = 40;
        name.value = build.name;
        name.placeholder = 'Name, e.g. the Operator';
        name.setAttribute('aria-label', 'Build name');
        name.addEventListener('input', () => {
            build.name = name.value;
            const wasDraft = build === traitDraft;
            save();
            if (wasDraft) {
                const at = name.selectionStart;
                redraw('.trait-name');
                rightPanel.querySelector('.trait-name').setSelectionRange(at, at);
                return;
            }
            const label = tabs.querySelector(`[data-build="${build.id}"] .trait-build-name`);
            if (label) label.textContent = build.name || 'No name';
        });
        bar.appendChild(name);
        const used = traitPoints(build), left = traitData.points - used;
        const points = el('div', `trait-points${left === 0 ? ' full' : left < 0 ? ' over' : ''}`);
        points.appendChild(el('span', 'trait-points-n', `${used} / ${traitData.points}`));
        points.appendChild(el('span', 'trait-points-label', left < 0 ? `points: ${-left} too many` : left === 0 ? 'points: all used' : `points · ${left} left`));
        bar.appendChild(points);
        if (build !== traitDraft) {
            bar.appendChild(button('ghost-button trait-copy', 'DUPLICATE', 'Duplicate this build', () => addBuild({
                ...JSON.parse(JSON.stringify(build)), id: newTraitBuild('').id, name: `${build.name || 'Build'} copy`.slice(0, 40)
            })));
            bar.appendChild(button('ghost-button trait-delete', 'DELETE', 'Delete this build', () => {
                const at = state.traitBuilds.indexOf(build);
                state.traitBuilds.splice(at, 1);
                state.ui.traitBuild = (state.traitBuilds[at] || state.traitBuilds[at - 1] || {}).id || null;
                saveState();
                renderDmzNav();
                redraw('.trait-build.active');
                showToast({
                    label: 'BUILD DELETED', name: build.name || 'No name', kind: 'remove', action: 'UNDO', actionTitle: 'Put it back', ms: 8000,
                    onClick: () => {
                        if (state.traitBuilds.some(b => b.id === build.id)) return;
                        state.traitBuilds.splice(at, 0, build);
                        state.ui.traitBuild = build.id;
                        saveState();
                        if (rightPanel.querySelector('.trait-trees')) { renderDmzNav(); renderTraitPlanner(); }
                    }
                });
            }));
        }
        header.appendChild(bar);

        // ---- picking ----
        const setPick = (tree, row, id) => {
            const from = id && traitPlace(build, id);
            if (from) delete build.picks[from.tree][from.row]; // a Minor is in a build once: it moves here
            build.picks[tree] = build.picks[tree] || {};
            if (id) build.picks[tree][row] = id;
            else delete build.picks[tree][row];
            traitData.trees.forEach(t => { if (build.picks[t.id] && !Object.keys(build.picks[t.id]).length) delete build.picks[t.id]; });
            save();
        };
        // What a pick in this row would still cost: the rows up to it that aren't paid for yet
        const cost = (tree, row) => Math.max(0, row - treeTop(build, tree));
        const tooMany = (tree, row) => cost(tree, row) > Math.max(0, left);
        const sayTooMany = (tree, row) => showToast({
            label: 'NOT ENOUGH POINTS',
            name: `${treeLabel(tree)} row ${row}`,
            detail: `It needs ${cost(tree, row)} more point${cost(tree, row) === 1 ? '' : 's'}; you have ${Math.max(0, left)} left. Take a pick off the top of another tree first.`,
            kind: 'info', ms: 5000
        });
        const traitText = (t, cls) => {
            const box = el('span', cls);
            box.appendChild(el('span', 'trait-title', t.name));
            box.appendChild(el('span', 'trait-text', t.text));
            if (t.verify) box.appendChild(el('span', 'trait-flag', `⚠ ${t.verify}`));
            return box;
        };

        // The list of Minors for one row: the tree's usual ones first
        const openPicker = (tree, row) => {
            const now = (build.picks[tree] || {})[row] || null;
            const dialog = el('dialog', 'level-menu trait-menu');
            dialog.setAttribute('aria-label', `Pick a Minor for ${treeLabel(tree)} row ${row}`);
            dialog.appendChild(el('h3', 'level-menu-title', `${treeLabel(tree)} · ROW ${row}`));
            dialog.appendChild(el('p', 'level-menu-sub', row === 1 ? 'In game row 1 is one random Minor, with no choice. Pick one if you already know it.'
                : 'In game this row offers 3 random Minors. Any of them can turn up in any tree; the usual ones for this tree come first.'));
            const search = document.createElement('input');
            search.type = 'search';
            search.className = 'text-input trait-search';
            search.placeholder = 'Search by name or effect (e.g. plates, ammo, cash)';
            search.setAttribute('aria-label', 'Search Minor traits');
            dialog.appendChild(search);
            const list = el('div', 'trait-list');
            const done = (id) => {
                dialog.close();
                setPick(tree, row, id);
                redraw(`[data-slot="${tree}-${row}"]`);
            };
            const draw = () => {
                list.innerHTML = '';
                const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
                const order = [tree, ...traitData.trees.map(t => t.id).filter(id => id !== tree)];
                order.forEach(tid => {
                    const found = traitData.minors.filter(t => t.tree === tid && words.every(w => `${t.name} ${t.text}`.toLowerCase().includes(w)));
                    if (!found.length) return;
                    const h = el('h4', 'camo-section key-group-heading', `USUALLY IN ${treeLabel(tid)}`);
                    h.appendChild(el('span', 'recipe-count', String(found.length)));
                    list.appendChild(h);
                    found.forEach(t => {
                        const at = traitPlace(build, t.id);
                        const b = button(`trait-option tree-${tid}${t.id === now ? ' on' : ''}`, '', null, () => done(t.id));
                        b.dataset.trait = t.id;
                        b.appendChild(traitText(t, 'trait-body'));
                        if (t.id === now) b.appendChild(el('span', 'trait-where', '✓ PICKED'));
                        else if (at) b.appendChild(el('span', 'trait-where', `in ${treeLabel(at.tree)} row ${at.row}: moves here`));
                        list.appendChild(b);
                    });
                });
                if (!list.children.length) list.appendChild(el('p', 'bp-empty', 'No Minor matches that.'));
            };
            search.addEventListener('input', draw);
            draw();
            dialog.appendChild(list);
            const actions = el('div', 'level-menu-actions');
            if (now) actions.appendChild(button('ghost-button trait-remove', 'REMOVE PICK', null, () => done(null)));
            actions.appendChild(button('ghost-button', 'CLOSE', null, () => dialog.close()));
            dialog.appendChild(actions);
            dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
            dialog.addEventListener('close', () => dialog.remove());
            document.body.appendChild(dialog);
            dialog.showModal();
            if (window.matchMedia('(max-width: 800px)').matches) search.blur(); // no keyboard over the list
        };

        // ---- the 3 trees: row 9 on top, as in game ----
        const trees = el('div', 'trait-trees');
        traitData.trees.forEach(({ id: tree, label }) => {
            const col = el('section', `trait-tree tree-${tree}`);
            col.setAttribute('aria-label', label);
            const top = treeTop(build, tree);
            const h = el('h3', 'trait-tree-title', label);
            h.appendChild(el('span', 'trait-tree-points', `${top} point${top === 1 ? '' : 's'}`));
            col.appendChild(h);
            for (let row = 9; row >= 1; row--) {
                const majors = traitData.majors.filter(t => t.tree === tree && t.row === row);
                const picked = (build.picks[tree] || {})[row] || null;
                const locked = !picked && tooMany(tree, row);
                const line = el('div', `trait-row${majors.length ? ' major' : ' minor'}${row <= top ? ' paid' : ''}${locked ? ' locked' : ''}`);
                line.dataset.row = String(row);
                line.appendChild(el('span', 'trait-row-n', String(row)));
                const slots = el('div', 'trait-slots');
                if (majors.length) {
                    majors.forEach(t => {
                        const on = picked === t.id;
                        const b = button(`trait-slot${on ? ' on' : picked ? ' off' : ''}`, '', null, () => {
                            if (locked) return sayTooMany(tree, row);
                            setPick(tree, row, on ? null : t.id);
                            redraw(`[data-slot="${t.id}"]`);
                        });
                        b.dataset.slot = t.id;
                        b.setAttribute('aria-pressed', String(on));
                        if (locked) b.setAttribute('aria-disabled', 'true');
                        b.appendChild(traitText(t, 'trait-body'));
                        slots.appendChild(b);
                    });
                } else {
                    const t = picked && traitById(picked);
                    const b = button(`trait-slot${t ? ' on' : ' empty'}`, '', null, () => (locked ? sayTooMany(tree, row) : openPicker(tree, row)));
                    b.dataset.slot = `${tree}-${row}`;
                    if (locked) b.setAttribute('aria-disabled', 'true');
                    if (t) b.appendChild(traitText(t, 'trait-body'));
                    else {
                        b.appendChild(el('span', 'trait-empty', row < top ? 'ANY MINOR' : row === 1 ? '+ RANDOM MINOR' : '+ PICK A MINOR'));
                        b.setAttribute('aria-label', `${label} row ${row}: ${row < top ? 'any Minor, ' : ''}pick a Minor`);
                    }
                    slots.appendChild(b);
                }
                line.appendChild(slots);
                col.appendChild(line);
            }
            trees.appendChild(col);
        });
        rightPanel.appendChild(trees);

        // ---- Prestige traits you're hoping for ----
        const ph = el('h3', 'camo-section key-group-heading', 'PRESTIGE TRAITS');
        ph.appendChild(el('span', 'recipe-count', `${build.prestige.length}/${traitData.prestigeMax}`));
        rightPanel.appendChild(ph);
        rightPanel.appendChild(el('p', 'trait-note', `Operator Prestige gives one at random, for good, ${traitData.prestigeMax} at most. Mark the ones you have or hope for; they don't cost points.`));
        const pros = el('div', 'trait-pros');
        const full = build.prestige.length >= traitData.prestigeMax;
        traitData.prestige.forEach(t => {
            const on = build.prestige.includes(t.id);
            const b = button(`trait-slot trait-pro tree-${t.tree}${on ? ' on' : full ? ' off' : ''}`, '', null, () => {
                if (!on && full) {
                    showToast({ label: `${traitData.prestigeMax} AT MOST`, name: 'Prestige traits', detail: 'Take one off first.', kind: 'info' });
                    return;
                }
                build.prestige = on ? build.prestige.filter(x => x !== t.id) : [...build.prestige, t.id];
                save();
                redraw(`[data-slot="${t.id}"]`);
            });
            b.dataset.slot = t.id;
            b.setAttribute('aria-pressed', String(on));
            b.appendChild(traitText(t, 'trait-body'));
            pros.appendChild(b);
        });
        rightPanel.appendChild(pros);

        rightPanel.appendChild(el('h3', 'camo-section', 'NOTES'));
        const notes = document.createElement('textarea');
        notes.className = 'text-input trait-notes';
        notes.rows = 3;
        notes.maxLength = 1000;
        notes.value = build.notes;
        notes.placeholder = 'e.g. solo key runs, what already rolled on this Operator';
        notes.setAttribute('aria-label', 'Notes for this build');
        notes.addEventListener('input', () => {
            build.notes = notes.value;
            const wasDraft = build === traitDraft;
            save();
            if (wasDraft) {
                const at = notes.selectionStart;
                redraw('.trait-notes');
                rightPanel.querySelector('.trait-notes').setSelectionRange(at, at);
            }
        });
        rightPanel.appendChild(notes);

        rightPanel.appendChild(el('h3', 'camo-section', 'HOW TRAITS WORK'));
        const rules = el('ul', 'trait-rules');
        (traitData.rules || []).forEach(r => rules.appendChild(el('li', null, r)));
        rightPanel.appendChild(rules);
        rightPanel.appendChild(el('p', 'map-note', `From community sites, checked ${traitData.checked}. The effects are in our own words, not the game's text.`));
        rightPanel.scrollTop = keepScroll;
    };

    // =========================
    // RIGHT PANEL: BOSS BOARD (DMZ Lieutenants and Commanders, Hajin and X01)
    // =========================
    // Boss data lives in mw4-data.js (dmzSettings.bossGroups + dmzSettings.bosses); the two
    // counters per boss (dog tags exfiled, times killed) are yours: state.bosses[id].
    const bossList = () => dmzSettings.bosses || [];
    const getBossCounts = (id) => state.bosses[id] || { tags: 0, kills: 0 };
    const setBossCount = (id, key, value) => {
        state.bosses[id] = { ...getBossCounts(id), [key]: toCount(value) };
        saveState();
    };
    let bossBoardScroll = null; // where you were on the board, restored by "← Boss Board"
    const bossMap = (boss) => boss.group.split('-')[0]; // 'hajin-lieutenants' -> 'hajin'

    // − [ n ] +  counter you update yourself
    const buildBossCounter = (label, value, onChange) => {
        const wrap = el('div', 'boss-counter');
        wrap.appendChild(el('span', 'boss-counter-label', label));
        const row = el('div', 'boss-counter-row');
        const minus = el('button', 'ghost-button boss-counter-btn', '−');
        minus.type = 'button';
        minus.setAttribute('aria-label', `${label}: one less`);
        const input = document.createElement('input');
        input.type = 'number';
        input.min = '0';
        input.inputMode = 'numeric';
        input.className = 'boss-counter-input';
        input.value = String(value);
        input.setAttribute('aria-label', label);
        const plus = el('button', 'ghost-button boss-counter-btn', '+');
        plus.type = 'button';
        plus.setAttribute('aria-label', `${label}: one more`);
        const set = (n) => {
            const v = Math.min(99999, toCount(n));
            input.value = String(v);
            onChange(v);
        };
        minus.addEventListener('click', () => set(Number(input.value) - 1));
        plus.addEventListener('click', () => set(Number(input.value) + 1));
        input.addEventListener('change', () => set(input.value));
        [minus, input, plus].forEach(n => row.appendChild(n));
        wrap.appendChild(row);
        return wrap;
    };

    const renderBossBoard = () => {
        rightPanel.innerHTML = '';
        const header = buildDmzHeader();
        header.appendChild(el('p', 'panel-subtitle', 'Every DMZ Lieutenant and Commander. Click one to see where to find them and what they drop, and to count your dog tags and kills.'));
        rightPanel.appendChild(header);

        const bosses = bossList();
        const counts = bosses.map(b => getBossCounts(b.id));
        header.appendChild(buildStatCards([
            ['Bosses killed', `${counts.filter(c => c.kills > 0).length}/${bosses.length}`],
            ['Total kills', `${counts.reduce((n, c) => n + c.kills, 0)}`],
            ['Dog tags exfiled', `${counts.reduce((n, c) => n + c.tags, 0)}`]
        ]));

        (dmzSettings.bossGroups || []).forEach(group => {
            const inGroup = bosses.filter(b => b.group === group.id);
            const heading = el('h3', 'camo-section boss-group-heading', group.label);
            heading.appendChild(el('span', 'recipe-count', `${inGroup.filter(b => getBossCounts(b.id).kills > 0).length}/${inGroup.length} killed`));
            rightPanel.appendChild(heading);
            if (!inGroup.length) {
                rightPanel.appendChild(el('p', 'bp-empty', group.empty || 'None known yet.'));
                return;
            }
            const grid = el('div', 'boss-grid');
            inGroup.forEach(boss => {
                const c = getBossCounts(boss.id);
                const card = el('div', `boss-card boss-${boss.rank || 'lieutenant'}${c.kills > 0 ? ' killed' : ''}`);
                card.tabIndex = 0;
                card.setAttribute('role', 'button');
                card.setAttribute('aria-label', `${boss.name}: open`);
                card.dataset.boss = boss.id;
                const top = el('div', 'boss-card-top');
                top.appendChild(el('span', 'boss-card-name', boss.name));
                top.appendChild(el('span', 'boss-rank', (boss.rank || 'lieutenant').toUpperCase()));
                card.appendChild(top);
                if (boss.location) card.appendChild(squaresText('p', 'boss-card-where', boss.location, bossMap(boss), true));
                const tally = el('div', 'boss-card-tally');
                if (boss.dogTag !== null) tally.appendChild(el('span', 'boss-tally', `DOG TAGS ${c.tags}`));
                tally.appendChild(el('span', 'boss-tally', `KILLS ${c.kills}`));
                card.appendChild(tally);
                const open = () => {
                    bossBoardScroll = { panel: rightPanel.scrollTop, page: window.scrollY };
                    state.ui.bossId = boss.id;
                    saveState();
                    render();
                };
                card.addEventListener('click', open);
                card.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        open();
                    }
                });
                grid.appendChild(card);
            });
            rightPanel.appendChild(grid);
        });
    };

    const renderBossDetail = (bossId) => {
        rightPanel.innerHTML = '';
        const boss = bossList().find(b => b.id === bossId);
        if (!boss) return renderBossBoard();
        const group = (dmzSettings.bossGroups || []).find(g => g.id === boss.group) || {};

        const header = el('div', 'right-panel-header pinned-header dmz-gun-header');
        const back = el('button', 'ghost-button back-button', '← Boss Board');
        back.addEventListener('click', () => {
            state.ui.bossId = null;
            saveState();
            const spot = bossBoardScroll;
            bossBoardScroll = null;
            render();
            if (spot) {
                rightPanel.scrollTop = spot.panel;
                window.scrollTo(0, spot.page);
            }
        });
        header.appendChild(back);
        const titleRow = el('div', 'title-row');
        titleRow.appendChild(el('h2', null, boss.name));
        titleRow.appendChild(el('span', `boss-rank boss-${boss.rank || 'lieutenant'}`, (boss.rank || 'lieutenant').toUpperCase()));
        header.appendChild(titleRow);
        header.appendChild(el('p', 'panel-subtitle', group.label || 'DMZ boss'));
        rightPanel.appendChild(header);

        // Your counters
        const counters = el('div', 'dmz-section boss-counters');
        counters.appendChild(el('h3', 'camo-section', 'YOUR COUNT'));
        const counterRow = el('div', 'boss-counter-list');
        const c = getBossCounts(boss.id);
        const hasTags = boss.dogTag !== null; // Commanders don't drop dog tags (dogTag: null)
        if (hasTags) {
            counterRow.appendChild(buildBossCounter(boss.dogTag ? `Dog tags exfiled (${boss.dogTag})` : 'Dog tags exfiled', c.tags, v => setBossCount(boss.id, 'tags', v)));
        }
        counterRow.appendChild(buildBossCounter('Times killed', c.kills, v => setBossCount(boss.id, 'kills', v)));
        counters.appendChild(counterRow);
        if (!hasTags) counters.appendChild(el('p', 'boss-note', 'Commanders don\'t drop dog tags, so there\'s only a kill count.'));
        rightPanel.appendChild(counters);

        // Where to find them
        const where = el('div', 'dmz-section');
        where.appendChild(el('h3', 'camo-section', 'WHERE TO FIND THEM'));
        where.appendChild(squaresText('p', 'boss-text', boss.location || 'Not published yet.', bossMap(boss)));
        (boss.findNotes || []).forEach(t => where.appendChild(squaresText('p', 'boss-note', t, bossMap(boss))));
        rightPanel.appendChild(where);

        // Drops
        const drops = el('div', 'dmz-section');
        drops.appendChild(el('h3', 'camo-section', 'DROPS'));
        const groups = [['signature', 'Signature drops'], ['possible', 'Can also drop']];
        let any = false;
        groups.forEach(([type, label]) => {
            const items = (boss.drops || []).filter(d => (d.type || 'possible') === type);
            if (!items.length) return;
            any = true;
            drops.appendChild(el('p', 'boss-drop-label', label));
            const list = el('ul', 'boss-drop-list');
            items.forEach(d => {
                const li = el('li', `boss-drop${d.rarity ? ` rarity-${d.rarity}` : ''}`);
                li.appendChild(el('span', 'boss-drop-name', d.name));
                if (d.note) li.appendChild(el('span', 'boss-drop-note', d.note));
                list.appendChild(li);
            });
            drops.appendChild(list);
        });
        if (!any) drops.appendChild(el('p', 'boss-text', 'Drops not published yet.'));
        rightPanel.appendChild(drops);

        if (boss.verify) rightPanel.appendChild(el('p', 'boss-verify', `⚠ ${boss.verify}`));
    };

    const renderDmzDetail = (gunName) => {
        rightPanel.innerHTML = '';
        const refresh = () => {
            updateGunAndType(gunName);
            renderDmzDetail(gunName);
        };

        const backLabel = { blueprints: '← All blueprints', notes: '← Notes & materials' }[state.ui.dmzView] || '← All weapons';
        const back = el('button', 'ghost-button back-button', backLabel);
        back.addEventListener('click', () => {
            state.ui.dmzGun = null;
            saveState();
            render();
            // Return to the spot in the list where this weapon was opened.
            const spot = loadoutListScroll;
            loadoutListScroll = null;
            if (spot && spot.view === state.ui.dmzView) {
                rightPanel.scrollTop = spot.panel;
                window.scrollTo(0, spot.page);
            }
        });
        // Pinned while you scroll: the back button, the gun name and "DMZ loadout"
        const header = el('div', 'right-panel-header pinned-header dmz-gun-header');
        header.appendChild(back);
        const titleRow = el('div', 'title-row');
        titleRow.appendChild(el('h2', null, gunName));
        header.appendChild(titleRow);
        header.appendChild(el('p', 'panel-subtitle', 'DMZ loadout'));
        rightPanel.appendChild(header);

        // ----- Gunsmith -----
        const unlocked = isGunsmithUnlocked(gunName);
        const gunsmithSection = el('div', `dmz-section ${unlocked ? 'dmz-unlocked' : 'dmz-locked'}`);
        gunsmithSection.appendChild(el('h3', 'camo-section', 'GUNSMITH'));
        const gunsmithRow = el('div', 'manual-row');
        gunsmithRow.appendChild(buildGunsmithToggle(gunName, refresh, true));
        gunsmithRow.appendChild(el('p', 'manual-status', unlocked
            ? 'Unlocked at the Gunsmith.'
            : 'Locked at the Gunsmith. Click to mark it unlocked.'));
        gunsmithSection.appendChild(gunsmithRow);
        rightPanel.appendChild(gunsmithSection);

        // ----- Manuals (War Spoils progress) -----
        const dmz = peekDmz(gunName);
        const manuals = dmz.manuals || 0;
        const manualSection = el('div', `dmz-section ${getDmzStatus(gunName)}`);
        manualSection.appendChild(el('h3', 'camo-section', `WEAPON MANUALS · ${dmzSettings.lootCamoName}`));

        const manualRow = el('div', 'manual-row');
        manualRow.appendChild(buildManualPips(gunName, true, refresh));
        let statusText;
        if (manuals < dmzSettings.manualsForCamo) {
            const left = dmzSettings.manualsForCamo - manuals;
            statusText = `${manuals}/${dmzSettings.manualsForCamo} manuals extracted. ${left} more for ${dmzSettings.lootCamoName}.`;
        } else statusText = `${dmzSettings.lootCamoName} camo earned.`;
        manualRow.appendChild(el('p', 'manual-status', statusText));
        manualSection.appendChild(manualRow);
        rightPanel.appendChild(manualSection);

        // ----- Blueprints -----
        const bpSection = el('div', 'dmz-section');
        bpSection.appendChild(el('h3', 'camo-section', 'BLUEPRINTS OWNED'));
        bpSection.appendChild(el('p', 'camo-challenge', 'Your first craft of each blueprint at the FOB Gunsmith is free. Tick it once you have used it.'));

        const list = el('div', 'bp-list');
        (dmz.blueprints || []).forEach((bp, index) => {
            const row = el('div', `bp-row${bp.claimed ? ' claimed' : ''}${bp.rarity ? ` rarity-${bp.rarity}` : ''}`);

            const label = el('label', 'bp-claim');
            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.checked = Boolean(bp.claimed);
            cb.addEventListener('change', () => {
                getDmz(gunName).blueprints[index].claimed = cb.checked;
                saveState();
                refresh();
            });
            label.appendChild(cb);
            label.appendChild(el('span', 'bp-name', bp.name));
            row.appendChild(label);
            row.appendChild(buildRarityTag(bp.rarity, () => {
                getDmz(gunName).blueprints[index].rarity = nextRarity(bp.rarity);
                saveState();
                refresh();
            }));
            row.appendChild(el('span', 'bp-state', bp.claimed ? 'Free copy used' : 'Free copy available'));
            row.appendChild(buildRemoveButton(bp.name, () => {
                getDmz(gunName).blueprints.splice(index, 1);
            }, refresh));
            list.appendChild(row);
        });
        if (!(dmz.blueprints || []).length) list.appendChild(el('p', 'bp-empty', 'No blueprints added for this weapon yet.'));
        bpSection.appendChild(list);

        const form = el('form', 'bp-form');
        const input = document.createElement('input');
        input.type = 'text';
        input.placeholder = 'Blueprint name (e.g. Beta Forged)';
        input.maxLength = 60;
        input.className = 'text-input';
        const raritySelect = buildRaritySelect();
        const add = el('button', 'toggle-button small', 'Add');
        add.type = 'submit';
        form.appendChild(input);
        form.appendChild(raritySelect);
        form.appendChild(add);
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const name = input.value.trim();
            if (!name) return;
            getDmz(gunName).blueprints.push({ name: name.toUpperCase(), claimed: false, rarity: raritySelect.value || '' });
            saveState();
            refresh();
            const nextInput = rightPanel.querySelector('.bp-form .text-input');
            if (nextInput) nextInput.focus();
        });
        bpSection.appendChild(form);
        rightPanel.appendChild(bpSection);
    };

    // =========================
    // RIGHT PANEL: STATS
    // =========================
    // =========================
    // RIGHT PANEL: MASTERY (account-wide: MP / DMZ / Warzone side by side)
    // =========================
    const getMastery = (id) => state.mastery[id] || { done: false, progress: 0 };
    const setMastery = (id, patch) => {
        state.mastery[id] = { ...getMastery(id), ...patch };
        saveState();
    };
    // Divergence needs 33 Harmonic Breaks: count the ones checked on the Camo Track
    const harmonicCount = () => countTrackChecked('harmonic');
    const fmtNum = (n) => Number(n).toLocaleString('en-US');

    const renderMasteryPanel = () => {
        const keepScroll = rightPanel.scrollTop;
        rightPanel.innerHTML = '';
        const rerender = () => renderMasteryPanel();

        const doneAll = masteryCamosAll.filter(c => getMastery(c.id).done).length;
        const header = el('div', 'right-panel-header');
        const titleRow = el('div', 'title-row');
        titleRow.appendChild(el('h2', null, 'MASTERY'));
        titleRow.appendChild(el('span', `recipe-count mastery-total${doneAll === masteryCamosAll.length ? ' complete' : ''}`,
            `${doneAll}/${masteryCamosAll.length} DONE`));
        header.appendChild(titleRow);
        header.appendChild(el('p', 'panel-subtitle',
            'Account-wide: any weapon counts, and each camo unlocks on every weapon at once.'));
        rightPanel.appendChild(header);

        // ----- Divergence: opens the first camo in every mode -----
        const hb = harmonicCount();
        const need = masteryGate.harmonicNeeded;
        // Opens at 33 Harmonic Breaks on any weapons (the same count the Camo Track's Divergence uses)
        const gateReady = isDivergenceUnlocked();
        const gate = el('div', `mastery-gate${gateReady ? ' ready' : ''}`);
        const gateTop = el('div', 'mastery-gate-top');
        gateTop.appendChild(el('span', 'mastery-gate-name', masteryGate.name));
        let gateCount = `${hb} / ${need} HARMONIC BREAKS`;
        if (hb >= need) gateCount = `✓ ${hb} HARMONIC BREAKS`;
        gateTop.appendChild(el('span', 'mastery-gate-count', gateCount));
        gate.appendChild(gateTop);
        if (masteryGate.text) gate.appendChild(el('p', 'mastery-gate-text', masteryGate.text));
        const gateBar = el('div', 'mat-progress');
        const gateFill = el('div', 'mat-progress-fill');
        gateFill.style.width = `${Math.min(100, (hb / need) * 100)}%`;
        gateBar.appendChild(gateFill);
        gate.appendChild(gateBar);
        gate.appendChild(el('p', 'mastery-gate-hint',
            `Counted from the Harmonic Break boxes ticked on your Camo Track (${hb} of ${allGuns.length} weapons).`));
        rightPanel.appendChild(gate);

        // ----- One column per mode, camos in unlock order -----
        const cols = el('div', 'mastery-columns');
        masteryModes.forEach(mode => {
            const col = el('section', 'mastery-col');
            const modeDone = mode.camos.filter(c => getMastery(c.id).done).length;
            const head = el('h3', 'camo-section recipe-heading', mode.label);
            head.appendChild(el('span', `recipe-count${modeDone === mode.camos.length ? ' complete' : ''}`, `${modeDone}/${mode.camos.length}`));
            col.appendChild(head);

            mode.camos.forEach((c, i) => {
                const prev = i ? mode.camos[i - 1] : null;
                // The first one opens with Divergence, the others with the one before. Until then its box and
                // counter are locked; what's already there stays, and can be taken off.
                const open = prev ? getMastery(prev.id).done : gateReady;
                const why = prev ? `LOCKED · needs ${prev.name}` : `LOCKED · needs ${masteryGate.name} (${hb}/${need} Harmonic Breaks)`;
                const target = toCount(c.target);

                const card = el('div', 'mastery-card');
                if (CAMO_SWATCHES.has(c.id)) {
                    // the real in-game tile, sharp on the right (shown once earned); the card behind gets a stretched copy
                    card.style.setProperty('--swatch', `url("${camoSwatchUrl(c.id)}")`);
                    card.appendChild(el('span', 'mastery-swatch'));
                }
                const top = el('div', 'mastery-card-top');
                top.appendChild(el('span', 'mastery-step', String(i + 1)));
                top.appendChild(el('span', 'mastery-name', c.name));
                const doneLabel = el('label', 'bp-card-claim mastery-done');
                const doneCb = document.createElement('input');
                doneCb.type = 'checkbox';
                doneLabel.appendChild(doneCb);
                doneLabel.appendChild(el('span', null, 'Done'));
                top.appendChild(doneLabel);
                card.appendChild(top);

                card.appendChild(el('p', 'mastery-challenge', c.challenge || 'Challenge not known yet'));
                card.appendChild(el('p', 'mastery-requires', prev ? `After ${prev.name}` : `After ${masteryGate.name}`));

                // Progress toward the target (type it, or use −/+; Shift = 10)
                let input = null;
                let fill = null;
                let status = null;
                let minus = null;
                let plus = null;
                if (target) {
                    const prog = el('div', 'mastery-progress');
                    const counts = el('div', 'mat-counts');
                    minus = el('button', 'step-button', '−');
                    minus.type = 'button';
                    minus.title = 'One less (Shift: 10 less)';
                    input = document.createElement('input');
                    input.type = 'number';
                    input.min = '0';
                    input.inputMode = 'numeric';
                    input.className = 'text-input mat-num mastery-num';
                    input.setAttribute('aria-label', `${c.name} progress`);
                    plus = el('button', 'step-button', '+');
                    plus.type = 'button';
                    plus.title = 'One more (Shift: 10 more)';
                    [minus, input, plus].forEach(n => counts.appendChild(n));
                    counts.appendChild(el('span', 'mastery-target', `/ ${fmtNum(target)} ${(c.unit || '').toUpperCase()}`));
                    prog.appendChild(counts);
                    status = el('span', 'mat-status mastery-status');
                    prog.appendChild(status);
                    card.appendChild(prog);
                    const bar = el('div', 'mat-progress');
                    fill = el('div', 'mat-progress-fill');
                    bar.appendChild(fill);
                    card.appendChild(bar);

                    const step = (dir) => (e) => {
                        const p = Math.max(0, getMastery(c.id).progress + dir * (e.shiftKey ? 10 : 1));
                        setMastery(c.id, p >= target ? { progress: p, done: true } : { progress: p });
                        rerender();
                    };
                    minus.addEventListener('click', step(-1));
                    plus.addEventListener('click', step(1));
                    // Typing updates in place (keeps focus); the rest of the page catches up when you leave the box
                    input.addEventListener('input', () => {
                        const p = toCount(input.value);
                        setMastery(c.id, p >= target ? { progress: p, done: true } : { progress: p });
                        sync();
                    });
                    input.addEventListener('change', rerender);
                }

                const sync = () => {
                    const m = getMastery(c.id);
                    doneCb.checked = m.done;
                    const shut = !open && !m.done;
                    doneCb.disabled = shut;
                    card.title = shut ? why : '';
                    card.className = `mastery-card ${m.done ? `done tier-${c.tier || 'm1'}` : (open ? 'current' : 'locked')}${m.done && CAMO_LOOKS.has(c.id) ? ` ${camoLookClass(c.id)}` : ''}`;
                    if (!target) return;
                    if (document.activeElement !== input) input.value = m.progress;
                    minus.disabled = m.progress <= 0;
                    plus.disabled = input.disabled = shut;
                    const pct = m.done ? 100 : Math.min(100, (m.progress / target) * 100);
                    fill.style.width = `${pct}%`;
                    status.textContent = m.done ? '✓ DONE' : `${fmtNum(Math.max(0, target - m.progress))} LEFT`;
                };
                doneCb.addEventListener('change', () => {
                    setMastery(c.id, { done: doneCb.checked });
                    rerender();
                });
                sync();
                col.appendChild(card);
            });
            cols.appendChild(col);
        });
        rightPanel.appendChild(cols);
        rightPanel.scrollTop = keepScroll;
    };

    // =========================
    // RIGHT PANEL: WHAT'S NEXT (the closest unlocks across every weapon)
    // =========================
    // Worked out from your ticks and weapon levels; nothing extra is saved. The game's own challenge
    // counters aren't known here, so "closest" means the fewest camos or levels left.
    //   ready    = a challenge you can do now (an open Special, Gold, Platinum, Harmonic Break)
    //   level    = the next Military or Special camo behind a weapon level
    //   gates    = unlocks that need several weapons (class Golds, 33 Platinum, 33 Harmonic, Mastery)
    //   prestige = the next Pyroclast camo, once a weapon's levels are behind it
    const NEXT_FILTERS = [['all', 'EVERYTHING'], ['ready', 'DO NOW'], ['level', 'LEVEL UP'], ['gates', 'BIG UNLOCKS'], ['prestige', 'PRESTIGE']];
    const NEXT_ICONS = {
        all: '<path d="M4 6h10M4 12h16M4 18h7"/><path d="M17 3l3 3-3 3"/>',
        ready: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4"/>',
        level: '<path d="M5 13l7-7 7 7"/><path d="M5 20l7-7 7 7"/>',
        gates: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>',
        prestige: '<path d="M12 3l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9 6.6 19.8l1.1-6.1L3.2 9.4l6.1-.8z"/>'
    };
    const NEXT_TOP = { ready: 6, level: 8, gates: 3, prestige: 4 }; // how many EVERYTHING shows of each list

    // Camos still to tick on a weapon before it has this Completionist camo (that one included)
    const camosTo = (gunName, tier) => {
        const entries = tickableEntries('track', gunName);
        return entries.slice(0, entries.findIndex(e => e.key === tier) + 1).filter(e => !isChecked('track', gunName, e.key)).length;
    };

    const nextForGun = (gunName) => {
        const entries = tickableEntries('track', gunName);
        const entry = getLevelEntry(gunName);
        const done = (e) => isChecked('track', gunName, e.key);
        // No level set: the highest level your ticks prove (Military 4 ticked = at least its level)
        const floor = !entry ? Math.max(1, ...entries.filter(e => isLevelCamo(e.camo) && done(e)).map(e => e.camo.level || 0))
            : entry.stage > 0 ? Infinity : entry.level;
        const info = { gun: gunName, entry, floor, open: [], level: null, tier: null, steps: 0, prestige: null };

        // The next Completionist camo: the first one with anything before it (or itself) unticked
        const tier = entries.find((e, i) => e.camo.tier && entries.slice(0, i + 1).some(x => !done(x)));
        if (tier) {
            info.tier = tier;
            info.steps = camosTo(gunName, tier.key);
        }
        const locked = [];
        entries.filter(e => isLevelCamo(e.camo) && !done(e)).forEach(e => {
            if (e.camo.level ? floor >= e.camo.level : floor === Infinity) info.open.push(e);
            else if (e.camo.level) locked.push(e);
        });
        // Gold, Platinum, Harmonic Break: only once everything before it on this weapon is done
        if (tier && info.steps === 1 && !done(tier)) {
            const status = getLockStatus(gunName, tier.camo);
            if (!status || status.open) info.open.push(tier);
        }
        if (locked.length) {
            locked.sort((a, b) => a.camo.level - b.camo.level);
            const at = locked[0].camo.level;
            info.level = {
                at, left: at - floor, sure: Boolean(entry),
                from: Math.max(1, ...entries.map(e => e.camo.level || 0).filter(l => l <= floor)), // the last one you passed
                camos: locked.filter(e => e.camo.level === at), then: locked.find(e => e.camo.level > at) || null
            };
        } else {
            // Every weapon level is behind it: the next Prestige camo
            const p = getEntries('prestige', gunName).find(e => e.camo.req && !isChecked('prestige', gunName, e.key));
            if (p) {
                const { stage, level } = p.camo.req;
                const at = entry ? entry.stage : 0;
                const counted = stage === 2 && level && at === 2;
                info.prestige = {
                    entry: p, left: counted ? Math.max(0, level - entry.level) : null,
                    rank: counted ? 0 : at === 0 ? 1 : 2,
                    text: level ? `Prestige Master level ${level}`
                        : stage === 1 ? 'prestige this weapon at max level' : 'reach max level again in Prestige 1'
                };
            }
        }
        return info;
    };

    // Unlocks that need several weapons: { id, name, have, need, unit, text, guns (closest first), steps }
    const nextGates = () => {
        const gates = [];
        // shut: its Platinum still waits for the class's Golds (those come after the ones you can do)
        const platinumShut = (gun) => {
            const camo = getGunCamos('track', gun).find(c => c.id === 'platinum');
            const status = camo && getLockStatus(gun, camo);
            return Boolean(status && !status.enough);
        };
        const closest = (guns, tier) => guns.map(gun => ({ gun, steps: camosTo(gun, tier), shut: tier === 'platinum' && platinumShut(gun) }))
            .sort((a, b) => a.steps - b.steps || Number(a.shut) - Number(b.shut));
        const sum = (list, n) => list.slice(0, n).reduce((t, x) => t + x.steps, 0);
        const gateOf = (gun, kind) => (getGunCamos('track', gun).find(c => c.gate && c.gate.kind === kind) || {}).gate;
        gunTypeArray.forEach(type => {
            const guns = weaponsByType[type] || [];
            const gate = guns.length && gateOf(guns[0], 'classGold');
            if (!gate) return;
            const left = guns.filter(g => !isChecked('track', g, 'gold')), have = guns.length - left.length;
            if (have >= gate.need) return;
            const list = closest(left, 'gold');
            gates.push({
                id: `gold-${type}`, type, name: type, have, need: gate.need, unit: 'GOLD', word: 'Gold', tier: 'gold',
                text: `Opens Platinum on every ${gate.label} weapon that has its Gold.`, guns: list, steps: sum(list, gate.need - have)
            });
        });
        gates.sort((a, b) => a.steps - b.steps);
        // The account-wide ones that aren't open yet
        let later = false;
        [
            ['platinum', 'platinumTotal', 'PLATINUM', 'Platinum', 'HARMONIC BREAK', 'Opens Harmonic Break on every weapon that has its Platinum.'],
            ['harmonic', 'harmonicTotal', 'HARMONIC', 'Harmonic Break', 'DIVERGENCE + MASTERY', 'Earns Divergence and opens the Mastery camos.']
        ].forEach(([tier, kind, unit, word, name, text]) => {
            const gate = gateOf(allGuns[0], kind), have = countTrackChecked(tier);
            if (!gate || have >= gate.need) return;
            const list = closest(allGuns.filter(g => !isChecked('track', g, tier)), tier);
            gates.push({ id: kind, name, have, need: gate.need, unit, word, tier, text, guns: list, steps: sum(list, gate.need - have), account: true, later });
            later = true;
        });
        // Mastery is open: the next camo in each mode
        if (isDivergenceUnlocked()) {
            masteryModes.forEach(m => {
                const c = m.camos.find(x => !getMastery(x.id).done);
                if (!c) return;
                gates.push({
                    id: `mastery-${m.id}`, name: c.name, have: Math.min(getMastery(c.id).progress, c.target), need: c.target,
                    text: `${m.label} MASTERY: ${c.challenge}`, guns: [], account: true, mastery: true
                });
            });
        }
        return gates;
    };
    const gateLeft = (g) => `${fmtNum(g.need - g.have)} ${g.mastery ? 'to go' : `more ${g.word}`}`;

    const nextLists = () => {
        const { nextClass } = state.ui;
        const infos = allGuns.filter(g => nextClass === 'all' || gunTypeOf[g] === nextClass).map(nextForGun);
        const tierRank = (i) => (i.tier ? ['gold', 'platinum', 'harmonic'].indexOf(i.tier.key) : -1);
        return {
            infos,
            // closest to the weapon's next Completionist camo first; then the further along
            ready: infos.filter(i => i.open.length).sort((a, b) => a.steps - b.steps || tierRank(b) - tierRank(a)),
            level: infos.filter(i => i.level).sort((a, b) => a.level.left - b.level.left || Number(b.level.sure) - Number(a.level.sure)),
            gates: nextGates().filter(g => nextClass === 'all' || g.type === nextClass),
            prestige: infos.filter(i => i.prestige).sort((a, b) => a.prestige.rank - b.prestige.rank || (a.prestige.left || 0) - (b.prestige.left || 0))
        };
    };

    const setNext = (patch) => { Object.assign(state.ui, patch); saveState(); render(); };

    const renderNextNav = () => {
        const { infos, ready, level, gates, prestige } = nextLists();
        const challenges = ready.reduce((n, i) => n + i.open.filter(e => e.camo.section !== 'MILITARY').length, 0);
        const togo = infos.filter(i => i.tier).length;
        const meta = {
            all: togo ? `${togo} of ${plural(infos.length, 'weapon')} to go` : 'Every weapon done',
            ready: challenges ? `${plural(challenges, 'challenge')} · ${plural(ready.length, 'weapon')}` : ready.length ? `${plural(ready.length, 'weapon')} to tick` : 'Nothing open',
            level: level.length ? `Closest: ${plural(level[0].level.left, 'level')}` : 'Nothing to level',
            gates: gates.length ? `Closest: ${gateLeft(gates[0])}` : 'All open',
            prestige: prestige.length ? plural(prestige.length, 'weapon') : 'Nothing yet'
        };
        renderSideNav(nextNav, {
            title: NEXT_LABEL,
            foldKey: 'nextNavCollapsed',
            what: 'list',
            current: 'true',
            groups: [{
                items: NEXT_FILTERS.map(([id, label]) => ({
                    id, label, meta: meta[id], icon: NEXT_ICONS[id], active: state.ui.nextFilter === id,
                    onClick: () => setNext({ nextFilter: id })
                }))
            }]
        });
    };

    const renderNext = () => {
        rightPanel.innerHTML = '';
        const { nextFilter, nextClass } = state.ui;
        const view = getTrackView();
        const lists = nextLists();

        // One slim line: the list, the class filter, and the Camo Track's mode switch
        const header = el('div', 'right-panel-header pinned-header events-header next-header');
        const titleRow = el('div', 'title-row');
        titleRow.appendChild(el('h2', null, nextFilter === 'all' ? 'WHAT\'S NEXT' : NEXT_FILTERS.find(([id]) => id === nextFilter)[1]));
        const select = el('select', 'text-input select-input next-class');
        select.setAttribute('aria-label', 'Weapon class');
        select.appendChild(new Option('ALL CLASSES', 'all'));
        gunTypeArray.forEach(t => select.appendChild(new Option(t, t)));
        select.value = nextClass;
        select.addEventListener('change', () => {
            setNext({ nextClass: select.value });
            rightPanel.querySelector('.next-class').focus();
        });
        titleRow.appendChild(select);
        // (only where challenges are listed)
        if (['all', 'ready'].includes(nextFilter)) titleRow.appendChild(buildSegmented([[TRACK_ALL, 'ALL'], ...trackViewKeys.map(k => [k, trackViews[k]])], view,
            (picked) => { state.ui.trackMode = picked; saveState(); render({ keepScroll: true }); }, 'view-toggle'));
        header.appendChild(titleRow);
        rightPanel.appendChild(header);

        const gunButton = (gun, mode = 'track') => {
            const b = el('button', 'next-gun', gun);
            b.type = 'button';
            b.title = `Open ${gun} on the ${mode === 'track' ? 'Camo Track' : 'Prestige tab'}`;
            b.addEventListener('click', () => {
                Object.assign(state.ui, { mode, gun, view: 'detail' });
                saveState();
                render();
            });
            return b;
        };
        const bar = (share) => {
            const track = el('div', 'mat-progress');
            const fill = el('div', 'mat-progress-fill');
            fill.style.width = `${Math.max(0, Math.min(100, share * 100))}%`;
            track.appendChild(fill);
            return track;
        };
        // "MILITARY 5 at level 44", "NIGHT OPS opens at level 51"
        const levelText = ({ camos, at }) => [camos.map(e => e.camo.name).join(' + '),
            `${camos.every(e => e.camo.section === 'SPECIAL') ? ' opens' : ''} at level ${at}`];

        // ----- DO NOW: a card per weapon, with a box to tick for each open challenge -----
        const tick = (gun, entries) => {
            const picks = entries.map(e => ({ gun, key: e.key }));
            if (!tickMany('track', picks).length) return;
            render({ keepScroll: true });
            const next = [...rightPanel.querySelectorAll('.next-card')].find(c => c.dataset.gun === gun);
            if (next) next.querySelector('input').focus({ preventScroll: true });
            showToast({
                label: `✓ ${plural(picks.length, 'CAMO').replace('CAMOs', 'CAMOS')} TICKED`, name: describeTicked(entries.map(e => e.camo.name)), detail: gun,
                action: 'UNDO', actionTitle: 'Untick again', ms: 6000,
                onClick: () => { untickMany('track', picks); render({ keepScroll: true }); }
            });
        };
        const readyCard = (i) => {
            const card = el('div', 'next-card');
            card.dataset.gun = i.gun;
            const top = el('div', 'next-card-top');
            top.appendChild(gunButton(i.gun));
            if (i.tier) top.appendChild(el('span', `tier-pill tiered tier-${i.tier.camo.tier} next-steps`, `${i.steps} TO ${i.tier.camo.name}`));
            card.appendChild(top);
            const challengeRow = (entries, name, tier, what) => {
                const row = el('label', `next-challenge${tier ? ` tier-${tier}` : ''}`);
                row.dataset.key = entries.map(e => e.key).join(' ');
                const box = document.createElement('input');
                box.type = 'checkbox';
                box.setAttribute('aria-label', `${name} done on the ${i.gun}`);
                box.addEventListener('change', () => tick(i.gun, entries));
                row.appendChild(box);
                const text = el('div', 'next-challenge-text');
                text.appendChild(el('span', 'next-camo', name));
                text.appendChild(what);
                row.appendChild(text);
                card.appendChild(row);
            };
            // Military camos whose level is behind it (or its ticks skip them): one box for all of them
            const military = i.open.filter(e => e.camo.section === 'MILITARY');
            if (military.length) {
                challengeRow(military, describeTicked(military.map(e => e.camo.name)), null,
                    el('p', 'camo-challenge', `Level reached: just tick ${military.length === 1 ? 'it' : 'them'}`));
            }
            i.open.filter(e => e.camo.section !== 'MILITARY').forEach(entry => {
                const { camo } = entry;
                challengeRow([entry], camo.name, camo.tier, (view === TRACK_ALL && buildModeChallenges(camo))
                    || el('p', 'camo-challenge', getChallenge(camo, view === TRACK_ALL ? trackViewKeys[0] : view)));
            });
            if (i.level) card.appendChild(el('p', 'next-then', `Then: ${levelText(i.level).join('')}`));
            return card;
        };

        // ----- LEVEL UP and PRESTIGE: one line per weapon -----
        const levelsLeft = (n, sure = true) => {
            const tag = el('span', `next-left${sure ? '' : ' guess'}`);
            tag.appendChild(el('strong', null, `${sure ? '' : '≤ '}${n}`));
            tag.appendChild(document.createTextNode(n === 1 ? ' LEVEL' : ' LEVELS'));
            if (!sure) tag.title = 'No level set: worked out from the camos you\'ve ticked, so it may be closer. SET LEVEL makes it exact.';
            return tag;
        };
        // share: how full the bar is (null = no bar)
        const line = ({ i, mode, name, what, then, left, share }) => {
            const row = el('div', 'next-line');
            row.dataset.gun = i.gun;
            const text = el('div', 'next-line-text');
            const top = el('div', 'next-line-top');
            top.appendChild(gunButton(i.gun, mode));
            if (i.entry) top.appendChild(el('span', 'next-level-now', levelBadge(i.entry)));
            text.appendChild(top);
            const p = el('p', 'next-what');
            p.appendChild(el('strong', null, name));
            p.appendChild(document.createTextNode(what));
            text.appendChild(p);
            if (then) text.appendChild(el('p', 'next-then', then));
            row.appendChild(text);
            const side = el('div', 'next-line-side');
            if (left) side.appendChild(left);
            const set = el('button', 'ghost-button next-set-level', 'SET LEVEL');
            set.type = 'button';
            set.dataset.gun = i.gun;
            set.setAttribute('aria-label', `Set the ${i.gun}'s level`);
            set.setAttribute('aria-haspopup', 'dialog');
            set.addEventListener('click', () => openLevelMenu(i.gun));
            side.appendChild(set);
            row.appendChild(side);
            if (share !== null) row.appendChild(bar(share));
            return row;
        };
        const levelLine = (i) => {
            const { at, from, left, sure, then } = i.level;
            const [name, what] = levelText(i.level);
            return line({
                i, mode: 'track', name, what, left: levelsLeft(left, sure),
                then: then ? `Then ${then.camo.name}${then.camo.section === 'SPECIAL' ? ' opens' : ''} at ${then.camo.level}` : '',
                share: sure ? (i.floor - from) / Math.max(1, at - from) : null
            });
        };
        const prestigeLine = (i) => {
            const { entry, left, text } = i.prestige;
            const counted = left !== null;
            return line({
                i, mode: 'prestige', name: entry.camo.name, what: `: ${text}`, then: '',
                left: counted ? levelsLeft(left) : null, share: counted ? i.entry.level / entry.camo.req.level : null
            });
        };

        // ----- BIG UNLOCKS: what several weapons open together, and which are closest -----
        const gateCard = (g) => {
            const card = el('div', `next-card next-gate${g.later ? ' later' : ''}`);
            card.dataset.gate = g.id;
            const top = el('div', 'next-card-top');
            top.appendChild(el('span', 'next-gate-name', g.name));
            top.appendChild(el('span', `tier-pill next-steps${g.tier ? ` tiered tier-${g.tier}` : ''}`, `${fmtNum(g.have)}/${fmtNum(g.need)}${g.unit ? ` ${g.unit}` : ''}`));
            card.appendChild(top);
            card.appendChild(bar(g.have / g.need));
            card.appendChild(el('p', 'camo-challenge', g.text));
            if (g.mastery) {
                const b = el('button', 'ghost-button next-mastery', 'OPEN MASTERY');
                b.type = 'button';
                b.addEventListener('click', () => { state.ui.mode = MASTERY_MODE; saveState(); render(); });
                card.appendChild(b);
                return card;
            }
            const p = el('p', 'next-closest', `${gateLeft(g)} needed. Closest: `);
            g.guns.slice(0, 4).forEach(({ gun, steps, shut }, n) => {
                if (n) p.appendChild(document.createTextNode(', '));
                p.appendChild(gunButton(gun));
                p.appendChild(document.createTextNode(` (${plural(steps, 'camo')}${shut ? ', needs class Golds' : ''})`));
            });
            card.appendChild(p);
            return card;
        };

        const KINDS = {
            ready: { title: 'DO NOW', hint: 'Challenges you can do right now. Weapons closest to their next Gold, Platinum or Harmonic Break come first. Tick a box when it\'s done.',
                empty: 'No challenge is open yet. Level a weapon up to open its next Special camo.', cls: 'next-cards', draw: readyCard },
            level: { title: 'LEVEL UP', hint: 'The fewest levels to the next Military camo, or to opening a Special.',
                empty: 'Every Military and Special camo is open here.', cls: 'next-lines', draw: levelLine },
            gates: { title: 'BIG UNLOCKS', hint: 'What several weapons open together, and the weapons closest to helping.',
                empty: 'Everything that needs several weapons is open.', cls: 'next-cards', draw: gateCard },
            prestige: { title: 'PRESTIGE', hint: 'Weapons with every Military and Special level behind them, and their next Pyroclast camo.',
                empty: 'Nothing yet: a weapon shows here once it has passed every Military and Special level.', cls: 'next-lines', draw: prestigeLine }
        };
        const section = (id) => {
            const kind = KINDS[id], list = lists[id], whole = nextFilter === id;
            // EVERYTHING shows the closest few of each list (and always the account-wide unlock you're on)
            let shown = whole ? list : list.slice(0, NEXT_TOP[id]);
            if (!whole && id === 'gates' && !shown.some(g => g.account)) {
                const account = list.find(g => g.account);
                if (account) shown = [...shown.slice(0, NEXT_TOP.gates - 1), account];
            }
            if (!whole) { // on its own page the title already says it
                const heading = el('h3', 'camo-section next-heading', kind.title);
                heading.appendChild(el('span', 'recipe-count', String(list.length)));
                rightPanel.appendChild(heading);
            }
            if (!list.length) {
                rightPanel.appendChild(el('p', 'bp-empty', kind.empty));
                return;
            }
            rightPanel.appendChild(el('p', 'next-hint', kind.hint));
            const unset = id === 'level' ? list.filter(i => !i.level.sure).length : 0;
            if (unset) {
                const note = el('p', 'next-hint next-unset', `${unset} of ${list.length} have no level set: ≤ is a guess from your ticks. Use SET LEVEL, or `);
                const b = el('button', 'next-gun', 'QUICK TICK');
                b.type = 'button';
                b.setAttribute('aria-haspopup', 'dialog');
                b.addEventListener('click', () => openQuickTick('track'));
                note.appendChild(b);
                note.appendChild(document.createTextNode(' for what you\'ve already earned.'));
                rightPanel.appendChild(note);
            }
            const wrap = el('div', kind.cls);
            wrap.dataset.list = id;
            shown.forEach(x => wrap.appendChild(kind.draw(x)));
            rightPanel.appendChild(wrap);
            if (shown.length < list.length) {
                const more = el('button', 'ghost-button next-more', `SHOW ALL ${list.length}`);
                more.type = 'button';
                more.dataset.list = id;
                more.setAttribute('aria-label', `Show all ${list.length} in ${kind.title}`);
                more.addEventListener('click', () => setNext({ nextFilter: id }));
                rightPanel.appendChild(more);
            }
        };
        if (nextFilter === 'all') ['ready', 'level', 'gates', 'prestige'].forEach(id => { if (id !== 'prestige' || lists.prestige.length) section(id); });
        else section(nextFilter);
        rightPanel.appendChild(el('p', 'map-note next-note', 'Worked out from your ticks and weapon levels. The tracker can\'t see how far along a challenge is in game, so "closest" means the fewest camos or levels left.'));
    };

    const renderStatsPanel = () => {
        rightPanel.innerHTML = '';

        const header = el('div', 'right-panel-header');
        header.appendChild(el('h2', null, 'STATS'));
        header.appendChild(el('p', 'panel-subtitle', 'Progress across every mode'));
        rightPanel.appendChild(header);

        // Overall per mode
        const items = modeOrder.map(mode => {
            let done = 0;
            let total = 0;
            allGuns.forEach(g => {
                total += getEntries(mode, g).length;
                done += getDoneCount(mode, g);
            });
            const pct = total ? ((done / total) * 100).toFixed(1) : '0.0';
            return [`${modeLabels[mode]} · ${done}/${total}`, `${pct}%`];
        });
        if (masteryCamosAll.length) {
            const masteryDone = masteryCamosAll.filter(c => getMastery(c.id).done).length;
            items.push([`MASTERY · ${masteryDone}/${masteryCamosAll.length}`, `${((masteryDone / masteryCamosAll.length) * 100).toFixed(1)}%`]);
        }
        const dmzUnlocked = allGuns.filter(g => getDmzStatus(g) !== 'dmz-locked').length;
        items.push(['DMZ weapons unlocked', `${dmzUnlocked}/${allGuns.length}`]);
        rightPanel.appendChild(buildStatCards(items));

        // Tier breakdown by weapon class (for the mode the left list is showing)
        const statMode = isCamoMode() ? state.ui.mode : 'track';
        const tierOrder = getTierOrder(statMode, allGuns[0]);

        const tierSection = el('div', 'stats-section');
        tierSection.appendChild(el('h3', 'camo-section', `${modeLabels[statMode]}: weapons at each milestone`));
        const tierTable = el('table', 'stats-table');
        const thead = el('thead');
        const headRow = el('tr');
        headRow.appendChild(el('th', null, 'Class'));
        tierOrder.forEach(t => headRow.appendChild(el('th', null, getTierName(statMode, t))));
        thead.appendChild(headRow);
        tierTable.appendChild(thead);

        const tbody = el('tbody');
        const addTierRow = (label, guns, className) => {
            const row = el('tr', className);
            row.appendChild(el('td', null, label));
            tierOrder.forEach((t, rank) => {
                const count = guns.filter(g => getGunTier(statMode, g).rank >= rank).length;
                row.appendChild(el('td', null, `${count}/${guns.length}`));
            });
            tbody.appendChild(row);
        };
        gunTypeArray.forEach((type, i) => {
            if (gunsArray[i].length) addTierRow(type, gunsArray[i]);
        });
        addTierRow('ALL WEAPONS', allGuns, 'total-row');
        tierTable.appendChild(tbody);
        tierSection.appendChild(tierTable);
        rightPanel.appendChild(tierSection);

        // Per-camo completion (by camo slot, across all guns)
        const perCamo = el('div', 'stats-section');
        perCamo.appendChild(el('h3', 'camo-section', `${modeLabels[statMode]}: per camo across all weapons`));
        const camoTable = el('table', 'stats-table');
        const ch = el('thead');
        const chRow = el('tr');
        ['Camo', 'Weapons done', 'Completion'].forEach(h => chRow.appendChild(el('th', null, h)));
        ch.appendChild(chRow);
        camoTable.appendChild(ch);
        const cb = el('tbody');
        const slotCount = {};
        getEntries(statMode, allGuns[0]).forEach(({ camo, key }) => {
            const doneGuns = allGuns.filter(g => isChecked(statMode, g, key)).length;
            const row = el('tr');
            // Military/Special names vary by gun, so label those by slot
            let label = camo.name;
            if (camo.section === 'MILITARY' || camo.section === 'SPECIAL') {
                slotCount[camo.section] = (slotCount[camo.section] || 0) + 1;
                label = `${camo.section} ${slotCount[camo.section]}`;
            }
            row.appendChild(el('td', null, label));
            row.appendChild(el('td', null, `${doneGuns}/${allGuns.length}`));
            row.appendChild(el('td', null, `${allGuns.length ? ((doneGuns / allGuns.length) * 100).toFixed(1) : '0.0'}%`));
            cb.appendChild(row);
        });
        camoTable.appendChild(cb);
        perCamo.appendChild(camoTable);
        rightPanel.appendChild(perCamo);
    };

    // =========================
    // SELECTION + RENDER
    // =========================
    // Scroll position of the DMZ weapon list when a weapon was opened from it
    // ({ view, panel, page }). Not saved: it only matters for the back button.
    let loadoutListScroll = null;

    const selectGun = (gunName) => {
        // Switching guns on a camo tab keeps the same scroll spot, so you can flip between
        // guns and compare the same section without scrolling back down each time.
        const keepScroll = state.ui.view === 'detail' && isCamoMode();
        // Clicking a gun in the sidebar from Stats (opened from Challenges) goes to its camos
        if (!isCamoMode() && state.ui.mode !== LOADOUT_MODE) state.ui.mode = modeOrder[0];
        state.ui.view = 'detail';
        if (state.ui.mode === LOADOUT_MODE) {
            // Opening a weapon from the DMZ list: remember the scroll spot for the back button.
            if (!state.ui.dmzGun) {
                loadoutListScroll = { view: state.ui.dmzView, panel: rightPanel.scrollTop, page: window.scrollY };
            }
            state.ui.dmzGun = gunName;
        } else state.ui.gun = gunName;
        saveState();
        render({ keepScroll });
    };

    const leftPanel = document.querySelector('.left-panel');

    const render = ({ keepScroll = false } = {}) => {
        const scrollBefore = rightPanel.scrollTop;
        // SELECT (tick several on one gun) ends when you leave that gun's page
        if (selectMode && !(state.ui.view === 'detail' && state.ui.mode === selectMode.mode && state.ui.gun === selectMode.gun)) endSelect();
        if (!selectMode) rightPanel.classList.remove('selecting', 'unticking');
        // These tabs aren't per weapon (or have their own weapon cards), so the weapons sidebar is hidden.
        leftPanel.hidden = state.ui.view === 'detail' && [LOADOUT_MODE, CHALLENGE_MODE, MASTERY_MODE, EVENTS_MODE, NEXT_MODE].includes(state.ui.mode);
        // The DMZ screen has its sections down the left instead
        const onDmz = state.ui.view === 'detail' && state.ui.mode === LOADOUT_MODE;
        dmzNav.hidden = !onDmz;
        if (onDmz) renderDmzNav();
        // EVENTS has its filters there
        const onEvents = state.ui.view === 'detail' && state.ui.mode === EVENTS_MODE;
        eventsNav.hidden = !onEvents;
        if (onEvents) renderEventsNav();
        // NEXT has its lists there
        const onNext = state.ui.view === 'detail' && state.ui.mode === NEXT_MODE;
        nextNav.hidden = !onNext;
        if (onNext) renderNextNav();
        document.body.classList.toggle('map-expanded', onDmz && !state.ui.dmzGun && state.ui.dmzView === 'map' && state.ui.mapExpanded);
        updateTabs();
        renderLegend();
        updatePanelTop();
        updateAllColors();
        updateSelectedHighlight();

        if (state.ui.view === 'stats') {
            renderStatsPanel();
        } else if (state.ui.mode === CHALLENGE_MODE) {
            renderChallenges();
        } else if (state.ui.mode === EVENTS_MODE) {
            renderEvents();
        } else if (state.ui.mode === NEXT_MODE) {
            renderNext();
        } else if (state.ui.mode === MASTERY_MODE) {
            renderMasteryPanel();
        } else if (state.ui.mode === LOADOUT_MODE) {
            if (state.ui.dmzGun) renderDmzDetail(state.ui.dmzGun);
            else if (state.ui.dmzView === 'blueprints') renderBlueprintsView();
            else if (state.ui.dmzView === 'notes') renderNotesView();
            else if (state.ui.dmzView === 'bosses') {
                if (state.ui.bossId) renderBossDetail(state.ui.bossId);
                else renderBossBoard();
            }
            else if (state.ui.dmzView === 'keys') {
                if (state.ui.keyId) renderKeyDetail(state.ui.keyId);
                else renderKeyFinder();
            }
            else if (state.ui.dmzView === 'map') renderMapView();
            else if (state.ui.dmzView === 'traits') renderTraitPlanner();
            else if (state.ui.dmzView === 'reference') {
                if (state.ui.refId) renderRefDetail(state.ui.refId);
                else renderRefList();
            }
            else renderDmzOverview();
        } else {
            if (!state.ui.gun) state.ui.gun = allGuns[0] || null;
            renderCamoPanel(state.ui.gun);
        }
        rightPanel.scrollTop = keepScroll ? scrollBefore : 0;
        if (mapSquarePending && activeMap && activeMap.view.isConnected) activeMap.openPending(); // a grid square clicked on another page
    };

    // =========================
    // INITIALIZE
    // =========================
    buildLeftPanel();
    buildTabs();
    render();

    // Another tab changed your progress: redraw where you are, but not under your fingers (once you leave
    // the box you're typing in)
    const redrawInPlace = () => {
        const page = window.scrollY;
        render({ keepScroll: true });
        window.scrollTo(0, page);
    };
    let redrawWaiting = false;
    onOtherTab = () => {
        if (redrawWaiting) return;
        redrawWaiting = true;
        const go = () => {
            const box = document.activeElement;
            if (box && document.hasFocus() && box.matches('textarea, select, input:not([type="checkbox"])')) {
                box.addEventListener('blur', () => setTimeout(go, 300), { once: true }); // (a click that left the box lands first)
                return;
            }
            redrawWaiting = false;
            redrawInPlace();
        };
        setTimeout(go);
    };
    window.addEventListener('storage', (e) => {
        if (savingOff) return;
        if (e.key === REPLACED_KEY) { // Import, Reset or RESTORE in another tab: start again from it
            savingOff = true;
            window.location.reload();
        } else if (e.key === STORAGE_KEY && e.newValue) {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw && raw !== seenSave && takeOtherSave(raw)) onOtherTab();
        }
    });

    // Messages about your save
    const showSaveToast = (label, name, detail, kind = 'info') => showToast({
        label, name, detail, kind, ms: 20000, action: 'COPIES', actionTitle: 'Show the automatic copies', onClick: openRestoreMenu
    });
    onSaveFailed = () => showSaveToast('⚠ NOT SAVED', 'This browser couldn\'t save your progress', 'Its storage is full or turned off. Press Export now to keep what you have.', 'remove');
    if (saveFailed) onSaveFailed();
    if (damagedSave) {
        const { copy } = damagedSave;
        showSaveToast('⚠ YOUR SAVE WAS DAMAGED', copy ? `Loaded the copy from ${whenText(copy.time)}` : 'No copy to load, so this is a fresh start',
            copy ? 'Check your latest ticks. The damaged save is kept too.' : 'The damaged save is kept. If you have an Export file, use Import.', 'remove');
    }
    let swapped = null;
    try {
        swapped = sessionStorage.getItem(SWAPPED_KEY);
        sessionStorage.removeItem(SWAPPED_KEY);
    } catch (err) { /* only the message */ }
    const SWAPPED = { import: '✓ BACKUP IMPORTED', reset: 'PROGRESS RESET', restore: '✓ COPY RESTORED' };
    if (SWAPPED[swapped]) showSaveToast(SWAPPED[swapped], 'A copy of what you had is kept', '');
});
