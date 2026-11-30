document.addEventListener('DOMContentLoaded', () => {
    // =========================
    // APP CONFIG
    // =========================
    // All weapons, camos, and challenge text live in mw4-data.js.
    const appData = window.MW4_TRACKER_DATA || {};

    const gunTypeArray = appData.gunTypes || [];
    const weapons = appData.weapons || {};
    const weaponsByType = appData.weaponsByType || {};
    const gunsArray = gunTypeArray.map(type => weaponsByType[type] || []);
    const allGuns = gunsArray.flat();
    const modeOrder = appData.modeOrder || ['track'];
    const modeLabels = appData.modeLabels || {};
    const trackViews = appData.trackViews || { mp: 'MULTIPLAYER', dmz: 'DMZ' };
    const trackViewKeys = Object.keys(trackViews);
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
    const LOADOUT_LABEL = 'DMZ LOADOUT';
    const CHALLENGE_MODE = 'challenges';
    const CHALLENGE_LABEL = 'CHALLENGES';
    const MASTERY_MODE = 'mastery';
    const MASTERY_LABEL = 'MASTERY';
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
        if (mode === 'track' && view) return entries.filter(e => (e.camo.modes || trackViewKeys).includes(view));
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

    // Materials tracker: { craftFor, custom: [{ name, rarity }] added in the app, tracked: [{ name, have, need }] }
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
                : []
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
    //   2 = Prestige Master (level keeps counting, 1-250).
    const PRESTIGE_STAGES = [
        { label: 'NO', name: 'Not prestiged', levelLabel: 'Weapon level', max: 150,
            help: 'Your current weapon level.' },
        { label: 'PRESTIGE 1', name: 'Prestige 1', levelLabel: 'Level in Prestige 1', max: 150,
            help: 'Prestiging restarts the weapon at level 1. Type the level it\'s on now.' },
        { label: 'PRESTIGE MASTER', name: 'Prestige Master', levelLabel: 'Prestige Master level', max: 250,
            help: 'Reaching max level again in Prestige 1 starts Prestige Master. Type the level shown (up to 250).' }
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

    const defaultState = () => ({
        camos: {},   // camos[mode][gun] = { [camoKey]: true }
        mastery: {}, // mastery[camoId] = { done, progress }
        divergence: false, // Divergence is account-wide: one flag for every weapon
        camoOrder: CAMO_ORDER, // camo order the save uses (see the Type 73 migration below)
        levels: {},  // levels[gun] = current weapon level (ticks Military camos up to it)
        bosses: {},  // bosses[bossId] = { tags, kills }: Boss Board counters you update yourself
        dmz: {},     // dmz[gun] = { manuals: 0-3, blueprints: [{ name, claimed, rarity }] }
        gear: [],    // 3D Printer recipes: [{ category, name, rarity, obtained }]
        seededRecipes: [], // starter recipes already added once (so deleted ones stay deleted)
        upgrades: [],      // 3D Printer upgrades: [{ name, built, maxed, maxTier? }]
        seededUpgrades: [],
        notes: '',         // DMZ notepad text
        materials: normMaterials(),
        challenges: [],
        ui: {
            challengeType: 'money',     // last type picked in the add-challenge form
            challengeFilter: 'all',     // 'all' | 'active' | 'done'
            mode: 'track',
            view: 'detail',
            gun: null,
            dmzGun: null,
            bossId: null,           // Boss Board: the boss page that's open (null = the board)
            keyId: null,            // KEYS: the key page that's open (null = the list)
            keySearch: '',          // KEYS: what's typed in the search bar
            keyMap: 'all',          // KEYS: 'all' | 'hajin' | 'x01'
            dmzView: 'weapons',     // 'weapons' | 'blueprints' | 'notes' | 'bosses' | 'keys'
            trackMode: null,        // 'mp' | 'dmz' | 'wz': camo track view, shared by every gun
            bpType: UPGRADE_TYPE,   // last type picked in the blueprint form
            bpFilter: 'all',        // 'all' | 'need' | 'obtained'
            openTypes: [0]
        }
    });

    const loadState = () => {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return defaultState();
            const parsed = JSON.parse(raw);
            const base = defaultState();
            return {
                camos: parsed.camos || {},
                // null = a save from before the MASTERY tab: converted from per-weapon checks below
                mastery: parsed.mastery && typeof parsed.mastery === 'object' ? normMastery(parsed.mastery) : null,
                // null = a save from when Divergence was ticked per weapon: converted below
                divergence: typeof parsed.divergence === 'boolean' ? parsed.divergence : null,
                camoOrder: Number(parsed.camoOrder) || 1, // saves from before 27 Nov 2026 have none
                levels: normLevels(parsed.levels),
                bosses: normBosses(parsed.bosses),
                dmz: parsed.dmz || {},
                gear: Array.isArray(parsed.gear) ? parsed.gear : [],
                seededRecipes: Array.isArray(parsed.seededRecipes) ? parsed.seededRecipes : [],
                catalogVersion: parsed.catalogVersion || 1,
                upgrades: Array.isArray(parsed.upgrades) ? parsed.upgrades : [],
                seededUpgrades: Array.isArray(parsed.seededUpgrades) ? parsed.seededUpgrades : [],
                notes: typeof parsed.notes === 'string' ? parsed.notes : '',
                materials: normMaterials(parsed.materials),
                challenges: normChallenges(parsed.challenges),
                ui: { ...base.ui, ...(parsed.ui || {}) }
            };
        } catch (err) {
            console.warn('Could not read saved MW4 progress, starting fresh.', err);
            return defaultState();
        }
    };

    let state = loadState();

    const saveState = () => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (err) {
            console.warn('Could not save MW4 progress.', err);
        }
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
    // Divergence used to be a per-weapon checkbox. It's one account-wide camo in game, so a
    // Divergence ticked on ANY weapon counts for all of them. (Old per-weapon ticks stay in
    // the save, unused.)
    if (typeof state.divergence !== 'boolean') {
        state.divergence = Object.values(state.camos.track || {}).some(gun => Boolean(gun && gun.divergence));
        migrated = true;
    }

    // Validate restored UI state against current data
    const validModes = [...modeOrder, MASTERY_MODE, LOADOUT_MODE, CHALLENGE_MODE];
    if (!CHALLENGE_TYPES.includes(state.ui.challengeType)) state.ui.challengeType = 'money';
    if (!['all', 'active', 'done'].includes(state.ui.challengeFilter)) state.ui.challengeFilter = 'all';
    if (!validModes.includes(state.ui.mode)) state.ui.mode = 'track';
    if (!['detail', 'stats'].includes(state.ui.view)) state.ui.view = 'detail';
    if (!['weapons', 'blueprints', 'notes', 'bosses', 'keys'].includes(state.ui.dmzView)) state.ui.dmzView = 'weapons';
    if (state.ui.keyId && !(dmzSettings.keys || []).some(k => k.id === state.ui.keyId)) state.ui.keyId = null;
    if (!['all', 'hajin', 'x01'].includes(state.ui.keyMap)) state.ui.keyMap = 'all';
    if (typeof state.ui.keySearch !== 'string') state.ui.keySearch = '';
    if (state.ui.bossId && !(dmzSettings.bosses || []).some(b => b.id === state.ui.bossId)) state.ui.bossId = null;
    if (!['all', 'need', 'obtained'].includes(state.ui.bpFilter)) state.ui.bpFilter = 'all';
    if (state.ui.gun && !weaponLookup[state.ui.gun]) state.ui.gun = null;
    if (state.ui.dmzGun && !weaponLookup[state.ui.dmzGun]) state.ui.dmzGun = null;
    if (!Array.isArray(state.ui.openTypes)) state.ui.openTypes = [0];
    // The MP/DMZ toggle used to be saved per gun; it's one setting for all guns now.
    if (!trackViewKeys.includes(state.ui.trackMode)) {
        const old = state.ui.trackView && typeof state.ui.trackView === 'object' ? state.ui.trackView : {};
        const lastPicked = state.ui.gun && old[state.ui.gun];
        state.ui.trackMode = trackViewKeys.includes(lastPicked) ? lastPicked : trackViewKeys[0];
    }
    delete state.ui.trackView;
    if (migrated) saveState();

    // =========================
    // CAMO HELPERS
    // =========================
    // How many weapons have a Camo Track camo ticked (e.g. 'platinum', 'harmonic').
    // Counts every weapon listed, Season 1 guns included.
    const countTrackChecked = (key) => allGuns.filter(g => Boolean(state.camos?.track?.[g]?.[key])).length;

    // Divergence is account-wide: done if you ticked it, or once 33 Harmonic Breaks are ticked.
    const isDivergenceEarned = () => countTrackChecked('harmonic') >= masteryGate.harmonicNeeded;
    const isDivergenceDone = () => Boolean(state.divergence) || isDivergenceEarned();

    const isChecked = (mode, gunName, key) => {
        if (mode === 'track' && key === 'divergence') return isDivergenceDone();
        return Boolean(state.camos?.[mode]?.[gunName]?.[key]);
    };

    const setChecked = (mode, gunName, key, value) => {
        if (mode === 'track' && key === 'divergence') {
            state.divergence = Boolean(value);
            saveState();
            return;
        }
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
        return trackViewKeys.includes(v) ? v : trackViewKeys[0];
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
            'Reset ALL MW4 progress?\n\nThis clears every camo checkbox, DMZ manual, blueprint, note, tracked material, and challenge.\nTip: hit Export first if you want a backup.'
        );
        if (!confirmed) return;
        localStorage.removeItem(STORAGE_KEY);
        window.location.reload();
    });

    document.getElementById('exportBtn').addEventListener('click', () => {
        const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const date = new Date().toISOString().slice(0, 10);
        a.href = url;
        a.download = `mw4-tracker-backup-${date}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    });

    const importFile = document.getElementById('importFile');
    document.getElementById('importBtn').addEventListener('click', () => importFile.click());
    importFile.addEventListener('change', () => {
        const file = importFile.files && importFile.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const parsed = JSON.parse(reader.result);
                if (!parsed || typeof parsed !== 'object' || (!parsed.camos && !parsed.dmz && !parsed.gear)) {
                    throw new Error('Not an MW4 tracker backup');
                }
                if (!window.confirm('Replace your current progress with this backup?')) return;
                localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
                window.location.reload();
            } catch (err) {
                window.alert('That file could not be imported. Make sure it is an MW4 tracker backup (.json).');
            } finally {
                importFile.value = '';
            }
        };
        reader.readAsText(file);
    });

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
        tabsContainer.appendChild(el('span', 'tab-divider'));
        makeTab(LOADOUT_MODE, LOADOUT_LABEL, 'loadout-toggle');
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
    };

    const renderLegend = () => {
        legendEl.innerHTML = '';
        if (state.ui.mode === LOADOUT_MODE) {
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
        if ([CHALLENGE_MODE, MASTERY_MODE].includes(state.ui.mode) && state.ui.view === 'detail') return;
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
    // Pure information from the boxes already ticked; it never stops you ticking a camo.
    const gunTypeOf = Object.fromEntries(gunTypeArray.flatMap(t => (weaponsByType[t] || []).map(g => [g, t])));
    const listGuns = (guns, max = 5) => guns.length > max
        ? `${guns.slice(0, max).join(', ')} +${guns.length - max} more`
        : guns.join(', ');

    // -> { open, text, detail?, note? } or null for camos without a gate
    const getLockStatus = (gunName, camo) => {
        const gate = camo.gate;
        if (!gate) return null;
        const tag = (open) => (open ? '✓ OPEN' : 'LOCKED');
        if (gate.kind === 'weapon') {
            const before = getEntries('track', gunName).filter(e => e.camo.section === 'MILITARY' || e.camo.section === 'SPECIAL');
            const done = before.filter(e => isChecked('track', gunName, e.key)).length;
            const open = done === before.length;
            return { open, text: `${tag(open)} · ${done}/${before.length} Military + Special done` };
        }
        if (gate.kind === 'classGold') {
            const guns = weaponsByType[gunTypeOf[gunName]] || [];
            const golds = guns.filter(g => isChecked('track', g, 'gold')).length;
            const open = golds >= gate.need;
            const status = { open, text: `${tag(open)} · ${Math.min(golds, gate.need)}/${gate.need} ${gate.label} Golds` };
            if (!open) {
                const missing = guns.filter(g => !isChecked('track', g, 'gold'));
                status.detail = `Need ${gate.need - golds} more · no Gold yet: ${listGuns(missing)}`;
            }
            return status;
        }
        if (gate.kind === 'platinumTotal') {
            const n = countTrackChecked('platinum');
            const open = n >= gate.need;
            return {
                open,
                text: `${tag(open)} · ${Math.min(n, gate.need)}/${gate.need} Platinum camos (any weapon)`,
                note: 'Counts every weapon here, Season 1 guns included (not officially confirmed).'
            };
        }
        if (gate.kind === 'harmonicTotal') {
            const n = countTrackChecked('harmonic');
            const earned = n >= gate.need;
            const open = earned || Boolean(state.divergence);
            let text = `LOCKED · ${n}/${gate.need} Harmonic Breaks (account-wide)`;
            if (earned) text = `✓ EARNED · ${n}/${gate.need} Harmonic Breaks`;
            else if (open) text = `✓ TICKED (account-wide) · ${n}/${gate.need} Harmonic Breaks`;
            return { open, text, note: 'Counts every weapon here, Season 1 guns included (not officially confirmed).' };
        }
        return null;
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
        const scrollBefore = rightPanel.scrollTop;
        renderCamoPanel(gunName);
        rightPanel.scrollTop = scrollBefore;
        updateGunAndType(gunName);
        if (ticked.length) {
            showToast({
                label: `✓ ${ticked.length} CAMO${ticked.length === 1 ? '' : 'S'} TICKED`,
                name: describeTicked(ticked),
                detail: `${gunName} · ${levelSummary(entry)}`
            });
        }
        const btn = rightPanel.querySelector('.weapon-level-btn');
        if (btn) btn.focus();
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
                error.textContent = `Enter a level from 1 to ${max}.`;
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
    const buildWeaponLevelCard = (gunName) => {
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
        top.appendChild(btn);
        box.appendChild(top);
        return box;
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
                trackViewKeys.map(k => [k, trackViews[k]]),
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

        const subtitle = isTrack ? `${trackViews[view]} camo track` : `${modeLabels[mode]} camos`;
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
        if (showsLevel) header.appendChild(buildWeaponLevelCard(gunName));
        rightPanel.appendChild(header);

        const listEl = el('div', 'camo-list');
        let lastSection = null;
        const lockUpdaters = []; // refresh every lock line after any tick on this page

        entries.forEach(({ camo, key }) => {
            if (camo.section && camo.section !== lastSection) {
                listEl.appendChild(el('h3', 'camo-section', camo.section));
                lastSection = camo.section;
            }

            const row = el('label', 'camo-row');
            if (camo.tier) row.classList.add('milestone', `tier-${camo.tier}`);

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.checked = isChecked(mode, gunName, key);

            const info = el('div', 'camo-info');
            const nameLine = el('div', 'camo-name-line');
            nameLine.appendChild(el('span', 'camo-name', camo.name));
            if (isTrack && !allShared && (camo.modes || []).length > 1) {
                nameLine.appendChild(el('span', 'shared-tag', 'SHARED'));
            }
            info.appendChild(nameLine);
            const challenge = getChallenge(camo, view);
            if (challenge) info.appendChild(el('p', 'camo-challenge', challenge));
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
                    if (camo.account) {
                        // Divergence: earned automatically at 33 Harmonic Breaks (box locked on)
                        checkbox.checked = isChecked(mode, gunName, key);
                        checkbox.disabled = isDivergenceEarned();
                        checkbox.title = checkbox.disabled ? `Earned automatically: ${masteryGate.harmonicNeeded} Harmonic Breaks are ticked` : '';
                        row.classList.toggle('done', checkbox.checked);
                        row.classList.toggle('auto', checkbox.disabled);
                    }
                });
            }

            checkbox.addEventListener('change', () => {
                setChecked(mode, gunName, key, checkbox.checked);
                row.classList.toggle('done', checkbox.checked);
                // Harmonic Break and Divergence are account-wide: recolour every weapon
                if (isTrack && (key === 'harmonic' || camo.account)) updateAllColors();
                else updateGunAndType(gunName);
                lockUpdaters.forEach(update => update());
                updateProgress();
            });

            row.classList.toggle('done', checkbox.checked);
            row.appendChild(checkbox);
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
                ? `${done}/${total} ${trackViews[view]} camos completed`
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

    // pinned-header: stays at the top while you scroll (styles.css), like the gun pages.
    // Each DMZ view adds its summary (stat tiles, add form, filter) into this header.
    const buildDmzHeader = () => {
        const header = el('div', 'right-panel-header pinned-header');
        const titleRow = el('div', 'title-row');
        titleRow.appendChild(el('h2', null, 'DMZ LOADOUT'));
        titleRow.appendChild(buildSegmented(
            [['weapons', 'WEAPONS & MANUALS'], ['blueprints', 'BLUEPRINTS & RECIPES'], ['notes', 'NOTES & MATERIALS'], ['bosses', 'BOSS BOARD'], ['keys', 'KEYS']],
            state.ui.dmzView,
            (picked) => {
                state.ui.dmzView = picked;
                state.ui.bossId = null; // a tab always opens its main page
                state.ui.keyId = null;
                saveState();
                render();
            },
            'view-toggle'
        ));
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
        const filterRow = el('div', 'bp-filter-row');
        filterRow.appendChild(el('span', 'legend-title', 'Show:'));
        filterRow.appendChild(buildSegmented(
            [['all', 'ALL'], ['need', 'STILL NEED'], ['obtained', 'OBTAINED']],
            filter,
            (picked) => {
                state.ui.bpFilter = picked;
                saveState();
                rerender();
            }
        ));
        header.appendChild(filterRow);

        const matchesFilter = (obtained) => filter === 'all' || (filter === 'need' ? !obtained : obtained);

        // ----- 3D Printer recipes by category -----
        // Include any saved category that isn't in the settings list at the end so nothing is lost.
        const extraCats = [...new Set(state.gear.map(g => g.category))].filter(c => !recipeCategories.includes(c));
        [...recipeCategories, ...extraCats].forEach(category => {
            const all = state.gear.map((item, index) => ({ item, index })).filter(x => x.item.category === category);
            const have = all.filter(x => x.item.obtained).length;
            const shown = all.filter(x => matchesFilter(x.item.obtained));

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

                const bottom = el('div', 'bp-card-bottom');
                bottom.appendChild(buildRarityTag(item.rarity, () => {
                    state.gear[index].rarity = nextRarity(item.rarity);
                    saveState();
                    rerender();
                }));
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
        : { name: matKey((m && m.name) || ''), rarity: (m && m.rarity) || '' });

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

    // Small messages in the top right corner (e.g. "Added to shopping list").
    // Newest on top, at most 3, each fades after a few seconds. onClick makes it a button.
    const TOAST_MS = 3000;
    const TOAST_MAX = 3;
    let toastStack = null;
    const showToast = ({ label, name, rarity = '', detail = '', kind = 'add', onClick = null }) => {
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
            toast.title = 'Show the shopping list';
            head.appendChild(el('span', 'toast-view', 'VIEW ↑'));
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
        setTimeout(dismiss, TOAST_MS);
    };

    // Shopping list messages: "VIEW ↑" scrolls up to the list.
    const showShopToast = (added, name, rarity, detail = '') => showToast({
        label: added ? '✓ ADDED TO SHOPPING LIST' : 'REMOVED FROM SHOPPING LIST',
        name,
        rarity,
        detail,
        kind: added ? 'add' : 'remove',
        onClick: () => {
            const shopSection = rightPanel.querySelector('.shop-section');
            if (shopSection) shopSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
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

    const buildUpgradesSection = (rarityOf, rerender) => {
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
                    const isMaterial = Object.prototype.hasOwnProperty.call(rarityOf, name);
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
                        chip.title = 'Found in raids (not a printer ingredient)';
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
            pill.title = recipe ? `Each one costs: ${costText(recipe)}` : 'No recipe cost for this item yet';
            pill.appendChild(el('span', 'craft-pill-name', c.name));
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
        clearBtn.disabled = !tracked.length && !mats.crafting.length;
        clearBtn.addEventListener('click', () => {
            if (!window.confirm('Stop tracking every material and clear the items you picked?')) return;
            tracked.splice(0, tracked.length);
            mats.crafting.splice(0, mats.crafting.length);
            saveState();
            rerender();
        });
        const listButtons = el('div', 'craft-buttons');
        listButtons.appendChild(resetBtn);
        listButtons.appendChild(clearBtn);
        craftBar.appendChild(listButtons);
        shopSection.appendChild(craftBar);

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
                needInput.title = 'Worked out from the items you picked to craft';
            }
            needGroup.appendChild(needInput);
            row.appendChild(needGroup);

            const status = el('span', 'mat-status');
            row.appendChild(status);

            const remove = el('button', 'icon-button', '×');
            remove.type = 'button';
            remove.title = fromCraft ? 'Needed for an item you picked: remove that item to drop this' : 'Stop tracking';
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
            };
            minus.addEventListener('click', step(-1));
            plus.addEventListener('click', step(1));
            haveInput.addEventListener('input', () => {
                t.have = toCount(haveInput.value);
                saveState();
                sync();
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
        if (!tracked.length) list.appendChild(el('p', 'bp-empty', 'Nothing on the list yet. Pick items to craft or materials below.'));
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

        // ----- Material picker -----
        const trackedSet = new Set(tracked.map(t => matKey(t.name)));
        const toggleMaterial = (name) => {
            const i = tracked.findIndex(t => matKey(t.name) === name);
            if (i >= 0) {
                const t = tracked[i];
                if (recipeNeed(t)) {
                    window.alert(`${t.name} is needed for an item you picked to craft. Remove that item to stop tracking it.`);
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

        const picker = el('div', 'mat-picker');
        picker.appendChild(el('p', 'panel-hint', 'Click a material to track it. Click it again to stop tracking.'));
        materialGroups.forEach(([group, items, isCustom]) => {
            picker.appendChild(el('h4', 'mat-group-label', group));
            const chips = el('div', 'mat-chips');
            items.forEach(({ name, rarity }) => {
                const on = trackedSet.has(name);
                const chip = el('button', `mat-chip${on ? ' tracked' : ''}${rarityClass(rarity)}`, name);
                chip.type = 'button';
                if (rarity) chip.title = rarityLabel[rarity] || rarity.toUpperCase();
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
        rightPanel.appendChild(buildUpgradesSection(rarityOf, rerender));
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
    const keySearchText = (k) => [k.name, ...(k.aka || []), k.area, k.floor, ...(k.grids || []), k.opens, k.directions, k.source, keyMapLabel(k.map)]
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
    const gridChips = (grids) => {
        const wrap = el('span', 'key-grids');
        (grids || []).forEach(g => wrap.appendChild(el('span', 'key-grid', g)));
        return wrap;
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
        header.appendChild(el('p', 'panel-subtitle', 'Search any key by name, place or grid square. Click a key to see exactly where its door is and how to get the key.'));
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
                    top.appendChild(gridChips(k.grids));
                    row.appendChild(top);
                    row.appendChild(el('p', 'key-row-opens', k.opens));
                    const meta = el('div', 'key-row-meta');
                    meta.appendChild(rarityBadge(k.rarity));
                    if (k.floor) meta.appendChild(el('span', 'key-floor', k.floor));
                    if (k.verify) meta.appendChild(el('span', 'key-flag', '⚠ unconfirmed details'));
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
            gridLine.appendChild(gridChips(k.grids));
            where.appendChild(gridLine);
        }
        section('WHERE TO GO',
            where,
            k.gridNote ? el('p', 'boss-note', `Other sites: ${k.gridNote}.`) : null,
            el('p', 'boss-text', k.directions));
        section('WHAT IT OPENS', el('p', 'boss-text', k.opens));
        section('HOW TO GET THE KEY', el('p', 'boss-text', k.source),
            el('p', 'boss-note', `Uses: ${k.uses || 'single use: the key is gone once the door opens'}.`));
        if ((k.aka || []).length) section('ALSO CALLED', el('p', 'boss-text', k.aka.join(' · ')));
        if (k.verify) rightPanel.appendChild(el('p', 'boss-verify', `⚠ ${k.verify}`));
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
                if (boss.location) card.appendChild(el('p', 'boss-card-where', boss.location));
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
        where.appendChild(el('p', 'boss-text', boss.location || 'Not published yet.'));
        (boss.findNotes || []).forEach(t => where.appendChild(el('p', 'boss-note', t)));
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
        // Same rule as the Camo Track: earned at 33 Harmonic Breaks, or ticked yourself
        const gateReady = isDivergenceDone();
        const gate = el('div', `mastery-gate${gateReady ? ' ready' : ''}`);
        const gateTop = el('div', 'mastery-gate-top');
        gateTop.appendChild(el('span', 'mastery-gate-name', masteryGate.name));
        let gateCount = `${hb} / ${need} HARMONIC BREAKS`;
        if (hb >= need) gateCount = `✓ ${hb} HARMONIC BREAKS`;
        else if (gateReady) gateCount = `✓ TICKED · ${hb} / ${need} HARMONIC BREAKS`;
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
                const open = prev ? getMastery(prev.id).done : true; // the first one opens with Divergence
                const target = toCount(c.target);

                const card = el('div', 'mastery-card');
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
                    const plus = el('button', 'step-button', '+');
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
                    card.className = `mastery-card ${m.done ? `done tier-${c.tier || 'm1'}` : (open ? 'current' : 'locked')}`;
                    if (!target) return;
                    if (document.activeElement !== input) input.value = m.progress;
                    minus.disabled = m.progress <= 0;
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
        // These tabs aren't per weapon (or have their own weapon cards), so the weapons sidebar is hidden.
        leftPanel.hidden = state.ui.view === 'detail' && [LOADOUT_MODE, CHALLENGE_MODE, MASTERY_MODE].includes(state.ui.mode);
        updateTabs();
        renderLegend();
        updateAllColors();
        updateSelectedHighlight();

        if (state.ui.view === 'stats') {
            renderStatsPanel();
        } else if (state.ui.mode === CHALLENGE_MODE) {
            renderChallenges();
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
            else renderDmzOverview();
        } else {
            if (!state.ui.gun) state.ui.gun = allGuns[0] || null;
            renderCamoPanel(state.ui.gun);
        }
        rightPanel.scrollTop = keepScroll ? scrollBefore : 0;
    };

    // =========================
    // INITIALIZE
    // =========================
    buildLeftPanel();
    buildTabs();
    render();
});
