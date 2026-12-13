// Headless browser test: KEYS BY BUILDING on the Hajin map: the building data (every key's building,
// positions inside their grid square), key pins on their building, FIND KEY (search, area and rarity
// filters, which also apply to ALL KEYS), the key card on the map, the building on the KEYS pages,
// the saved settings, and the phone layout.
// usage: npm test (all suites) or: node tests/test-keys-by-building.js
const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');

const projectDir = process.argv[2] || path.resolve(__dirname, '..'); // the app folder (tests/ lives inside it)
const outDir = path.join(__dirname, 'output'); // screenshots and test files (not committed)
fs.mkdirSync(outDir, { recursive: true });
const url = 'file:///' + path.join(projectDir, 'index.html').split(path.sep).join('/');
const KEY = 'mw4-tracker-v1';

let pass = 0, fail = 0;
const check = (label, ok, detail = '') => {
    if (ok) { pass++; console.log('  PASS ' + label); }
    else { fail++; console.log('  FAIL ' + label + (detail ? '  -> ' + detail : '')); }
};

(async () => {
    const browser = await chromium.launch({ channel: 'msedge', headless: true });
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(m.text()); });

    const open = async (seed) => {
        await page.evaluate(([KEY, seed]) => localStorage.setItem(KEY, JSON.stringify(seed)), [KEY, seed]);
        await page.reload();
        await page.waitForTimeout(200);
    };
    const saved = () => page.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)), KEY);
    const mapPage = (ui = {}) => ({ ui: { mode: 'loadout', view: 'detail', dmzView: 'map', dmzGun: null, ...ui } });
    const view = () => page.evaluate(() => document.querySelector('.map-view').mapApi.state());
    const settle = async () => {
        let last = null;
        for (let i = 0; i < 60; i++) {
            await page.waitForTimeout(80);
            const s = await view();
            if (last && s.s === last.s && s.tx === last.tx && s.ty === last.ty) return s;
            last = s;
        }
        return last;
    };
    const pinXY = (sel) => page.evaluate(sel => [...document.querySelectorAll(sel)].map(n => ({ grid: n.dataset.grid, x: +n.dataset.x, y: +n.dataset.y })), sel);
    const findPanel = () => page.locator('.map-key-find');
    const results = () => page.locator('.map-find-result');
    const keyCard = () => page.locator('.map-key-card');

    await page.goto(url);
    const data = await page.evaluate(() => window.MW4_TRACKER_DATA.dmzSettings);
    const map = data.maps.hajin;
    const sq = map.size / map.rows;
    const buildings = map.buildings || [];
    const hajinKeys = data.keys.filter(k => k.map === 'hajin' && (k.grids || []).length);
    const bOf = (k, g) => { const id = typeof k.building === 'string' ? k.building : (k.building || {})[g]; return buildings.find(b => b.id === id); };
    const sqOf = (x, y) => map.columns[Math.floor(x / sq)] + Math.floor(y / sq);

    // ---------------------------------------------------------------
    console.log('\n1. Building data');
    const ids = buildings.map(b => b.id);
    check(`Buildings: ${buildings.length}, each with a unique id, a name and a grid square`, buildings.length >= 30 && new Set(ids).size === ids.length
        && buildings.every(b => b.name && /^[A-J][0-9]$/.test(b.grid)));
    const outside = buildings.filter(b => typeof b.x === 'number' && sqOf(b.x, b.y) !== b.grid);
    check('Every building position sits inside its own grid square', outside.length === 0, outside.map(b => `${b.id} ${sqOf(b.x, b.y)}`).join(', '));
    check('Positions are either both x and y or neither, and say where they come from',
        buildings.every(b => (typeof b.x === 'number') === (typeof b.y === 'number') && (typeof b.x !== 'number' || b.posNote)));
    const bad = data.keys.filter(k => k.building && (k.grids || []).some(g => (typeof k.building === 'string' || k.building[g]) && !bOf(k, g)));
    check('Every key\'s building exists', bad.length === 0, bad.map(k => k.id).join(', '));
    const gridMismatch = [];
    data.keys.filter(k => k.building).forEach(k => k.grids.forEach(g => { const b = bOf(k, g); if (b && ![b.grid, ...(b.otherGrids || [])].includes(g)) gridMismatch.push(`${k.id} ${g}≠${b.grid}`); }));
    check('A key\'s building is in the key\'s grid square (or one sites also give for it)', gridMismatch.length === 0, gridMismatch.join(', '));
    const multi = data.keys.filter(k => k.building && typeof k.building === 'object');
    check('Keys with several doors name a building per grid square (police stations, fire stations, gun stores, black markets, bank branches)',
        multi.length >= 5 && multi.every(k => Object.keys(k.building).every(g => k.grids.includes(g))));
    const withB = hajinKeys.filter(k => k.building);
    const confirmedNoB = hajinKeys.filter(k => !k.building && k.area !== 'Unconfirmed');
    check(`Every confirmed Hajin key has a building (${withB.length} of ${hajinKeys.length} keys)`, confirmedNoB.length === 0, confirmedNoB.map(k => k.id).join(', '));
    check('No X01 key has a Hajin building', data.keys.filter(k => k.map === 'x01').every(k => !k.building));

    // ---------------------------------------------------------------
    console.log('\n2. Key pins sit on their building');
    const placed = buildings.find(b => typeof b.x === 'number' && withB.some(k => k.building === b.id));
    const placedKey = withB.find(k => k.building === placed.id);
    await open(mapPage({ mapKey: placedKey.id }));
    const [pk] = await pinXY('.map-pin.selected');
    check(`${placedKey.name}: its pin is at ${placed.name}, not the middle of ${placedKey.grids[0]}`,
        Math.hypot(pk.x - placed.x, pk.y - placed.y) < sq * 0.25 && sqOf(pk.x, pk.y) === placed.grid);
    await open(mapPage({ mapAllKeys: true }));
    const all = await pinXY('.map-pin.other');
    const spots = all.map(p => `${Math.round(p.x)},${Math.round(p.y)}`);
    check('ALL KEYS: no two key dots on the same spot (keys in one building are spread round it)', new Set(spots).size === spots.length);
    const homes = new Set(buildings.filter(b => typeof b.x === 'number').map(b => b.grid));
    const strays = all.filter(p => sqOf(p.x, p.y) !== p.grid && !homes.has(sqOf(p.x, p.y)));
    check('…and every dot is in its own grid square or its building\'s', strays.length === 0, strays.map(p => p.grid).join(' '));
    // MOVE PIN still wins over the building
    await open({ ...mapPage({ mapKey: placedKey.id }), keyPins: { [placedKey.id]: { [placedKey.grids[0]]: [Math.round(placed.x) + 40, Math.round(placed.y) + 30] } } });
    const [mv] = await pinXY('.map-pin.selected');
    check('A pin you moved stays where you put it', Math.round(mv.x) === Math.round(placed.x) + 40 && Math.round(mv.y) === Math.round(placed.y) + 30
        && /MOVE PIN/.test(await keyCard().locator('.map-spot-pos').textContent()));

    // ---------------------------------------------------------------
    console.log('\n3. FIND KEY');
    await open(mapPage());
    check('The map bar has FIND KEY; the panel starts shut', await page.locator('.map-find-btn').count() === 1 && await findPanel().isHidden()
        && /FIND KEY/.test(await page.locator('.map-bar-hint').textContent()));
    await page.locator('.map-find-btn').click();
    check('FIND KEY opens the panel (saved) with the search box focused', await findPanel().isVisible() && (await saved()).ui.mapFindOpen === true
        && await page.evaluate(() => document.activeElement.classList.contains('map-find-input')));
    check(`It lists every Hajin key on the map (${hajinKeys.length})`, await results().count() === hajinKeys.length
        && (await page.locator('.map-find-count').textContent()) === `${hajinKeys.length} keys`);
    await page.keyboard.type('casino');
    check('Typing "casino" narrows the list to the casino keys', (await results().count()) >= 3 && (await results().count()) < 10
        && (await results().allTextContents()).some(t => /Counting Room Vault/.test(t)));
    check('…and the map didn\'t react to the typing (no zoom, no keys)', (await saved()).ui.mapKey == null);
    await page.screenshot({ path: path.join(outDir, 'keys-building-find.png') });
    // search by building name: a key whose directions don't say the building's name the same way
    const bKey = withB.find(k => { const n = bOf(k, k.grids[0]).name.toLowerCase(); return !(`${k.name} ${k.directions}`).toLowerCase().includes(n); });
    if (bKey) {
        await page.locator('.map-find-input').fill(bOf(bKey, bKey.grids[0]).name);
        check(`Searching a building name finds its keys ("${bOf(bKey, bKey.grids[0]).name}" finds ${bKey.name})`,
            (await page.locator(`.map-find-result[data-key="${bKey.id}"]`).count()) === 1);
    }
    await page.locator('.map-find-input').fill('zzqx');
    check('No match says so', await results().count() === 0 && /No key matches/.test(await findPanel().textContent()));
    await page.locator('.map-find-input').fill('counting room');
    await page.locator('.map-find-input').press('Enter');
    let st = await settle();
    check('Enter pins the first result, flies to it and opens its card', (await saved()).ui.mapKey === 'counting-room-vault' && st.s > st.fit * 1.5
        && await keyCard().isVisible() && (await keyCard().locator('.map-spot-title').textContent()) === 'Counting Room Vault');
    check('…the result is marked, and the search is still there', (await page.locator('.map-find-result.active').getAttribute('data-key')) === 'counting-room-vault'
        && (await page.locator('.map-find-input').inputValue()) === 'counting room');

    // ---------------------------------------------------------------
    console.log('\n4. The key card');
    const card = keyCard();
    const casinoB = bOf(data.keys.find(k => k.id === 'counting-room-vault'), 'F4');
    check(`It shows the rarity, grid, building (${casinoB ? casinoB.name : 'none'}), directions and what it opens`,
        (await card.locator('.rarity-tag').textContent()) === 'EPIC' && (await card.locator('.key-grid').textContent()) === 'F4'
        && (!casinoB || (await card.textContent()).includes(`Building: ${casinoB.name}`))
        && (await card.textContent()).includes('staff area behind the gaming floor') && /^Opens: /.test(await card.locator('.map-key-opens').textContent()));
    await page.screenshot({ path: path.join(outDir, 'keys-building-card.png') });
    await card.locator('.map-key-card-close').click();
    check('✕ closes the card but the pin stays', await card.isHidden() && (await saved()).ui.mapKey === 'counting-room-vault' && await page.locator('.map-pin.selected').count() === 1);
    await page.locator('.map-find-input').fill('casino');
    await results().filter({ hasText: 'Vault Armory' }).first().click();
    check('Picking another key opens its card again', await card.isVisible() && (await card.locator('.map-spot-title').textContent()) === 'Vault Armory');
    await card.locator('.map-key-card-page').click();
    check('KEY PAGE opens the key on KEYS', (await saved()).ui.dmzView === 'keys' && (await saved()).ui.keyId === 'vault-armory');
    // a key with several doors: one line per building, each flies there
    const police = data.keys.find(k => k.id === 'police-station-armory');
    await open(mapPage({ mapKey: 'police-station-armory' }));
    check(`Police Station Armory: one line per police station (${police.grids.length})`, await card.locator('button.map-key-building').count() === police.grids.length);
    await card.locator('button.map-key-building').last().click();
    st = await settle();
    const lastG = police.grids[police.grids.length - 1];
    check(`…and its last line flies to ${lastG}`, st.square === lastG, st.square);
    // a layer pin's card takes the place of the key card, and gives it back when closed
    await open(mapPage({ mapKey: 'counting-room-vault', mapLayers: ['uav'] }));
    const ub = await page.locator('.map-pin.spot[data-spot="uav-nurigo"] .map-spot-mark').boundingBox();
    await page.mouse.click(ub.x + ub.width / 2, ub.y + ub.height / 2);
    await page.waitForTimeout(100);
    check('A layer pin\'s card replaces the key card', await page.locator('.map-spot-card').isVisible() && await card.isHidden());
    await page.locator('.map-spot-close').click();
    check('…and closing it brings the key card back', await card.isVisible());

    // ---------------------------------------------------------------
    console.log('\n5. Filters (FIND KEY and ALL KEYS)');
    await open(mapPage({ mapAllKeys: true, mapFindOpen: true }));
    const allDots = await page.locator('.map-pin.other').count();
    await page.locator('.map-find-area').selectOption('Mirae General Hospital');
    const dotsOf = (ks) => ks.reduce((n, k) => n + k.grids.length, 0); // one dot per grid square
    const hospK = hajinKeys.filter(k => k.area === 'Mirae General Hospital'), hosp = hospK.length;
    check(`Area "Mirae General Hospital": ${hosp} results and dots (saved)`, await results().count() === hosp
        && await page.locator('.map-pin.other').count() === dotsOf(hospK) && (await saved()).ui.mapKeyArea === 'Mirae General Hospital');
    await page.locator('.map-find-area').selectOption('all');
    await page.locator('.map-find-rarity').selectOption('legendary');
    const legK = hajinKeys.filter(k => k.rarity === 'legendary'), leg = legK.length;
    check(`Rarity LEGENDARY: ${leg} results and dots`, await results().count() === leg && await page.locator('.map-pin.other').count() === dotsOf(legK)
        && (await saved()).ui.mapKeyRarity === 'legendary');
    await open(mapPage({ mapAllKeys: true, mapKeyRarity: 'legendary' }));
    check('The filter stays after a reload, even with the panel shut', await page.locator('.map-pin.other').count() === dotsOf(legK));
    await open(mapPage({ mapAllKeys: true }));
    check('ALL / ALL shows every dot again', await page.locator('.map-pin.other').count() === allDots && allDots === dotsOf(hajinKeys));

    // ---------------------------------------------------------------
    console.log('\n6. The KEYS pages');
    await open({ ui: { mode: 'loadout', view: 'detail', dmzView: 'keys', dmzGun: null, keyId: 'counting-room-vault' } });
    check('A key page shows its building under WHERE TO GO', !casinoB || (await page.locator('.key-where-building').textContent()).includes(casinoB.name));
    await open({ ui: { mode: 'loadout', view: 'detail', dmzView: 'keys', dmzGun: null, keyId: 'police-station-armory' } });
    check('A key with several doors lists each building with its grid', await page.locator('.key-building-name').count() === police.grids.length
        && (await page.locator('.key-where-building .key-grid').allTextContents()).join() === police.grids.join());
    await open({ ui: { mode: 'loadout', view: 'detail', dmzView: 'keys', dmzGun: null } });
    check('Key list rows show the building', await page.locator('.key-row[data-key="counting-room-vault"] .key-building').count() === (casinoB ? 1 : 0));
    if (bKey) {
        await page.locator('.key-search').fill(bOf(bKey, bKey.grids[0]).name);
        await page.waitForTimeout(150);
        check('The KEYS search finds keys by building name too', await page.locator(`.key-row[data-key="${bKey.id}"]`).count() === 1);
    }

    // ---------------------------------------------------------------
    console.log('\n7. Saved settings are checked on load');
    await open(mapPage({ mapFindOpen: 'yes', mapKeyArea: 'Atlantis', mapKeyRarity: 'mythic' }));
    const sv = await saved();
    check('A bad panel flag, unknown area or unknown rarity go back to shut / ALL / ALL',
        sv.ui.mapFindOpen === false && sv.ui.mapKeyArea === 'all' && sv.ui.mapKeyRarity === 'all');

    // ---------------------------------------------------------------
    console.log('\n8. Phone');
    await page.setViewportSize({ width: 390, height: 844 });
    await open(mapPage({ mapLayersOpen: true }));
    await page.locator('.map-find-btn').click();
    const vb = await page.locator('.map-view').boundingBox(), fb = await findPanel().boundingBox();
    check('FIND KEY fits inside the map and closes LAYERS', fb.x >= vb.x && fb.x + fb.width <= vb.x + vb.width + 1
        && fb.y + fb.height <= vb.y + vb.height + 1 && await page.locator('.map-layers-panel').isHidden());
    check('No sideways page scroll', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await page.screenshot({ path: path.join(outDir, 'keys-building-phone.png') });
    await page.locator('.map-find-input').fill('reactor 02');
    await results().first().click();
    await settle();
    check('Picking a result on a phone shuts the panel so the map shows, and opens the card', await findPanel().isHidden() && await keyCard().isVisible());
    const kc = await keyCard().boundingBox();
    check('The key card fits inside the map', kc.x >= vb.x && kc.x + kc.width <= vb.x + vb.width + 1);
    await page.screenshot({ path: path.join(outDir, 'keys-building-phone-card.png') });

    console.log('\nJS errors on the page: ' + (errors.length ? '\n  ' + errors.join('\n  ') : 'none'));
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
