// Headless browser test: MAP LAYERS on the Hajin map (exfils, UAV towers, Lieutenant Hunt Towers,
// Lieutenants' home areas, fortresses, compounds, SAM and bounty stations, caches, clinics, police / fire / gas /
// marine gas stations, code doors): the data, the LAYERS panel (groups; switch layers on and
// off, the Lieutenant filter, the notes), the pins, a pin's card and its links, and the saved settings.
// usage: npm test (all suites) or: node tests/test-map-layers.js
const { chromium } = require('playwright-core');
const { openSeed, mapSettle } = require('./map-settle.js');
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
        await openSeed(page, KEY, seed);
        await page.waitForTimeout(200);
    };
    const saved = () => page.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)), KEY);
    const mapPage = (ui = {}) => ({ ui: { mode: 'loadout', view: 'detail', dmzView: 'map', dmzGun: null, ...ui } });
    const view = () => page.evaluate(() => document.querySelector('.map-view').mapApi.state());
    const settle = mapSettle(page, view);
    const spotPins = (sel = '') => page.locator(`.map-pin.spot${sel}`);
    const layerBtn = () => page.locator('.map-layers-btn');
    const row = (id) => page.locator(`.map-layer-row[data-layer="${id}"]`);
    // click a pin's badge where it is on screen
    const clickSpot = async (id) => {
        const b = await page.locator(`.map-pin.spot[data-spot="${id}"] .map-spot-mark`).boundingBox();
        await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
        await page.waitForTimeout(100);
    };

    await page.goto(url);
    const data = await page.evaluate(() => window.MW4_TRACKER_DATA.dmzSettings);
    const map = data.maps.hajin;
    const sq = map.size / map.rows;
    const layers = map.layers || [], spots = map.spots || [];
    const byLayer = (id) => spots.filter(p => p.layer === id);

    // ---------------------------------------------------------------
    console.log('\n1. Layer data');
    const LABELS = 'EXFILS,FORTRESSES,COMPOUNDS,LIEUTENANTS,HUNT TOWERS,TANK,COLOSSUS,DEATHSTALKER,UAV TOWERS,SAM SITES,BOUNTY STATIONS,AMMO & ARMOR,CLINICS,POLICE STATIONS,FIRE STATIONS,GAS STATIONS,MARINE GAS,CODE DOORS';
    check('18 layers, in Tac Map style groups', layers.map(l => l.label).join() === LABELS, layers.map(l => l.label).join());
    check('7 groups in order: GET OUT, THREATS, COMMANDERS, INTEL & SIDE OPS, SUPPLIES, VEHICLES, DOORS',
        [...new Set(layers.map(l => l.group))].join() === 'GET OUT,THREATS,COMMANDERS,INTEL & SIDE OPS,SUPPLIES,VEHICLES,DOORS' && layers.every(l => l.group));
    const routes = map.routes || [];
    check('Commanders: 5 Tank areas, 12 Colossus pins (8 areas, 2 mission spots), 4 Deathstalker pins round 1 air zone',
        byLayer('cmd-tank').length === 5 && byLayer('cmd-colossus').length === 12 && byLayer('cmd-deathstalker').length === 4
        && routes.filter(r => r.layer === 'cmd-tank').length === 5 && routes.filter(r => r.layer === 'cmd-colossus').length === 8
        && routes.filter(r => r.layer === 'cmd-deathstalker').length === 1);
    check('Every route: a unique id, a known layer, an area (no site gives a real route) inside the map, and a pin that highlights it',
        new Set(routes.map(r => r.id)).size === routes.length && routes.every(r => layers.some(l => l.id === r.layer) && r.kind === 'area'
            && (r.circle ? r.circle[0] - r.circle[2] >= 0 && r.circle[0] + r.circle[2] <= map.size && r.circle[1] - r.circle[2] >= 0 && r.circle[1] + r.circle[2] <= map.size
                : r.points.length >= 3 && r.points.every(([x, y]) => x >= 0 && y >= 0 && x <= map.size && y <= map.size))
            && spots.some(p => p.routeId === r.id))
        && spots.filter(p => p.routeId).every(p => routes.some(r => r.id === p.routeId)));
    check('Every Commander pin opens its Boss Board page (tank, colossus, deathstalker)',
        ['tank', 'colossus', 'deathstalker'].every(b => byLayer(`cmd-${b}`).every(p => p.bossId === b) && data.bosses.some(x => x.id === b && x.rank === 'commander')));
    check('Single-site areas are dashed (unsure): Tank at Wolves Stadium, Colossus at the Re-Education Center',
        routes.filter(r => r.unsure).map(r => r.id).join() === 'tank-wolves,colossus-re-education');
    check('The new layers each have a one-line card text', layers.filter(l => !['exfil', 'fortress', 'lieutenant', 'lt-tower', 'uav', 'code-door'].includes(l.id)).every(l => l.short && l.short.length < 140));
    check('Each layer has an icon, a note and its sources', layers.every(l => l.icon && l.icon.length <= 3 && l.note.length > 40 && l.source));
    check('Counts: 23 exfils, 15 UAV spots, 7 Hunt Towers (2 marked extra), 20 Lieutenant spots, 7 fortresses, 10 code doors',
        byLayer('exfil').length === 23 && byLayer('uav').length === 15 && byLayer('lt-tower').length === 7
        && byLayer('lt-tower').filter(p => p.extra).length === 2 && byLayer('lieutenant').length === 20
        && byLayer('fortress').length === 7 && byLayer('code-door').length === 10);
    check('New layers: 6 compounds, 5 SAM sites, 4 bounty stations (2 extra), 28 caches, 8 clinics (1 extra), 5 police, 6 fire, 18 gas, 6 marine gas',
        byLayer('compound').length === 6 && byLayer('sam').length === 9 && byLayer('bounty').length === 4 && byLayer('bounty').filter(p => p.extra).length === 2
        && byLayer('ammo-cache').length === 28 && byLayer('clinic').length === 8 && byLayer('clinic').filter(p => p.extra).length === 1
        && byLayer('police-station').length === 5 && byLayer('fire-station').length === 6 && byLayer('gas').length === 18 && byLayer('marine-gas').length === 6);
    const official = ['compound', 'ammo-cache', 'clinic', 'police-station', 'fire-station', 'gas', 'marine-gas'];
    check('Official-marker layers say so (posNote), and every official spot but Deadtown\'s clinic has a position',
        official.every(id => /official Tac Map marker/.test(layers.find(l => l.id === id).posNote || ''))
        && official.every(id => byLayer(id).every(p => typeof p.x === 'number' || p.id === 'clinic-deadtown')));
    check('SAM sites: 8 from your screenshots, only The Grid (west) flagged as one site\'s; bounty stations are grid squares only',
        byLayer('sam').filter(p => /one site/i.test(p.verify || '')).map(p => p.id).join() === 'sam-grid-west' && byLayer('bounty').every(p => p.x === undefined));
    const policeOff = byLayer('police-station').filter(p => !(map.buildings || []).some(b => b.id.startsWith('police-') && b.grid === p.grid
        && Math.abs(b.x - p.x) <= 3 && Math.abs(b.y - p.y) <= 3));
    check('The 5 police stations sit where the Police Station Armory key\'s buildings are', policeOff.length === 0, policeOff.map(p => p.id).join());
    // Where the station markers are in the owner's own Tac Map screenshots (30 Nov 2026)
    const STATIONS = { 'police-station-revolution-dam': [1595, 1341], 'police-station-cheongun': [2312, 1981], 'police-station-pyonghwa': [1226, 2213],
        'police-station-nurigo': [3279, 2642], 'police-station-wolves': [2897, 3430], 'fire-station-cheongun': [2228, 2182], 'fire-station-nurigo-east': [3388, 2849],
        'fire-station-imjin': [1525, 3901], 'fire-station-hanrim': [1034, 1055], 'fire-station-pyonghwa': [1194, 2287], 'fire-station-deadtown-ne': [1009, 2871] };
    const stationOff = [...byLayer('police-station'), ...byLayer('fire-station')].filter(p => !STATIONS[p.id] || Math.hypot(p.x - STATIONS[p.id][0], p.y - STATIONS[p.id][1]) > 18);
    check('All 11 police and fire stations sit on their building (the marker in your own screenshots)', stationOff.length === 0, stationOff.map(p => p.id).join());
    // One or two icons of each layer, read off the same screenshots (within 25 px: a pin may be kept inside its square)
    const ICONS = { 'gas-pyonghwa-west': [1215, 2339], 'gas-namjin-west': [1593, 3913], 'gas-nurigo-mall': [3351, 2636], 'marine-gas-border-west': [1111, 995],
        'marine-gas-songdo-pier': [3979, 3265], 'clinic-daesong-west': [1956, 3232], 'compound-alpha': [2034, 3517], 'compound-delta': [3459, 2409], 'ammo-hospital': [2563, 2483],
        'ammo-imjin-sw': [1393, 3589], 'fortress-citadel': [863, 1578], 'fortress-nurigo': [3234, 2801], 'uav-prison': [788, 1588], 'uav-air-base': [705, 2438], 'lt-tower-deadtown': [732, 3489],
        'sam-songdo-east': [3776, 3227], 'sam-air-base-west': [478, 2462], 'sam-air-base-southeast': [842, 2648], 'sam-deadtown': [600, 3348],
        'sam-nurigo-nw': [3204, 2633], 'sam-compound-echo': [3100, 3543], 'uav-grid-south': [2922, 3220], 'exfil-air-base-east': [1055, 2606], 'exfil-construction-zone': [3310, 3025], 'exfil-river-heights': [2609, 3923] };
    const iconOff = Object.entries(ICONS).filter(([id, [x, y]]) => { const p = spots.find(q => q.id === id); return !p || Math.hypot(p.x - x, p.y - y) > 25; }).map(([id]) => id);
    check('Pins of the other layers sit on their icon in your screenshots too (25 spot checks)', iconOff.length === 0, iconOff.join());
    const SAME = { 'fortress-citadel': 'citadel', 'fortress-casino': 'heavenly-luck-casino', 'fortress-hospital': 'mirae-hospital', 'fortress-nurigo': 'nurigo-mall',
        'fortress-re-education': 're-education-center', 'fortress-rice-mill': 'rice-mill', 'fortress-admin-complex': 'admin-complex-2', 'compound-echo': 'compound-echo' };
    const apart = Object.entries(SAME).filter(([s, b]) => { const p = spots.find(q => q.id === s), k = map.buildings.find(q => q.id === b); return p.x !== k.x || p.y !== k.y; }).map(([s]) => s);
    check('Fortresses and Compound Echo: the key building is where the layer pin is', apart.length === 0, apart.join());
    const fireOff = (map.buildings || []).filter(b => b.id.startsWith('fire-') && !byLayer('fire-station').some(p => p.x === b.x && p.y === b.y));
    check('The 3 Fire Station Storage buildings match the FIRE STATIONS layer', fireOff.length === 0, fireOff.map(b => b.id).join());
    check('18 gas stations in the squares your screenshots show them in; the 5 where metaradar differs are flagged',
        byLayer('gas').map(p => p.grid).sort().join() === 'B7,C5,C6,D2,D4,D6,D8,E4,E9,F6,F7,G4,G6,G7,H5,H5,H7,I6'
        && byLayer('gas').filter(p => /metaradar/.test(p.verify || '')).length === 5);
    const ids = spots.map(p => p.id);
    check('Every spot: a unique id, a known layer, a name and a grid square', new Set(ids).size === ids.length
        && spots.every(p => layers.some(l => l.id === p.layer) && p.name && /^[A-J][0-9]$/.test(p.grid)));
    const sqOf = (x, y) => map.columns[Math.floor(x / sq)] + Math.floor(y / sq);
    const outside = spots.filter(p => typeof p.x === 'number' && sqOf(p.x, p.y) !== p.grid);
    check('Every position sits inside its own grid square', outside.length === 0, outside.map(p => `${p.id} ${sqOf(p.x, p.y)}`).join(', '));
    check('Only the Deadtown UAV tower always spawns', spots.filter(p => p.spawn === 'always').map(p => p.id).join() === 'uav-deadtown');
    const hajinLts = data.bosses.filter(b => b.group === 'hajin-lieutenants').map(b => b.id);
    check('Every Lieutenant spot names a Hajin Lieutenant, and all 10 have at least one spot',
        byLayer('lieutenant').every(p => hajinLts.includes(p.bossId)) && hajinLts.every(id => byLayer('lieutenant').some(p => p.bossId === id)));
    const hajinCodePages = data.references.filter(r => r.map === 'hajin' && r.category === 'codes').map(r => r.id);
    check('Every code door opens a REFERENCE page, and every Hajin code page has a pin',
        byLayer('code-door').every(p => data.references.some(r => r.id === p.refId)) && hajinCodePages.every(id => byLayer('code-door').some(p => p.refId === id)));
    check('Disputed spots carry a ⚠ line (Air Base UAV A5/B5, Deadtown tower B7/B8, Mujin Pass E5/E6)',
        ['uav-air-base', 'lt-tower-deadtown', 'lt-gorani-mujin'].every(id => /\b[A-J][0-9]\b.*\b[A-J][0-9]\b/.test((spots.find(p => p.id === id) || {}).verify || '')));

    // ---------------------------------------------------------------
    console.log('\n2. The LAYERS button and panel');
    await open(mapPage());
    check('The map bar has a LAYERS button; no layer pins and no panel yet', await layerBtn().count() === 1
        && (await layerBtn().textContent()) === 'LAYERS' && await spotPins().count() === 0 && await page.locator('.map-layers-panel').isHidden());
    await layerBtn().click();
    check('LAYERS opens the panel (saved)', await page.locator('.map-layers-panel').isVisible() && (await saved()).ui.mapLayersOpen === true
        && (await layerBtn().getAttribute('class')).includes('active'));
    check('18 layer rows, each with its icon and count, all off, then YOUR PINS (on, 0)', await page.locator('.map-layer-row').count() === 19
        && (await page.locator('.map-layer-row .recipe-count').allTextContents()).join() === '23,7,6,20,7,5,12,4,15,9,4,28,8,5,6,18,6,10,0'
        && await page.locator('.map-layer-row:not([data-layer="mine"]) input:checked').count() === 0
        && await page.locator('.map-layer-row[data-layer="mine"] input:checked').count() === 1);
    check('…under 8 group headings (YOURS last)', (await page.locator('.map-layer-group').allTextContents()).join() === 'GET OUT,THREATS,COMMANDERS,INTEL & SIDE OPS,SUPPLIES,VEHICLES,DOORS,YOURS');
    await row('exfil').locator('input').check();
    check('Ticking EXFILS shows its 23 pins (saved), and the button says LAYERS · 1', await spotPins('.layer-exfil').count() === 23
        && JSON.stringify((await saved()).ui.mapLayers) === '["exfil"]' && (await layerBtn().textContent()) === 'LAYERS · 1');
    check('…the row is marked on', (await row('exfil').getAttribute('class')).includes(' on'));
    await row('exfil').locator('.map-layer-info').click();
    check('ⓘ shows what to know (3 or 4 open each match, the final exfil)', /only 3 \(maybe 4\) are open/.test(await page.locator('.map-layer-note').first().textContent())
        && /FINAL EXFIL/.test(await page.locator('.map-layer-note').first().textContent()));
    await row('exfil').locator('.map-layer-info').click();
    check('…and hides it again', await page.locator('.map-layer-note:not(.map-my-empty)').count() === 0);
    await page.locator('.map-layers-all').click();
    check(`ALL: every pin (${spots.length})`, await spotPins().count() === spots.length && (await saved()).ui.mapLayers.length === 18 && await page.locator('.map-routes .map-route').count() === routes.length);
    const pos = await page.evaluate(() => [...document.querySelectorAll('.map-pin.spot')].map(n => `${Math.round(+n.dataset.x)},${Math.round(+n.dataset.y)}`));
    check('No two pins sit on the same spot (shared squares are spread out)', new Set(pos).size === pos.length);
    await page.screenshot({ path: path.join(outDir, 'map-layers-all.png') });
    const s0 = (await view()).s;
    await page.locator('.map-layers-panel').hover();
    await page.mouse.wheel(0, -400);
    await page.waitForTimeout(300);
    check('Scrolling over the panel doesn\'t zoom the map', (await view()).s === s0);
    await page.locator('.map-layers-none').click();
    check('NONE: no pins and no areas', await spotPins().count() === 0 && (await saved()).ui.mapLayers.length === 0
        && await page.locator('.map-routes .map-route').count() === 0);

    // ---------------------------------------------------------------
    console.log('\n3. The Lieutenant filter');
    await row('lieutenant').locator('input').check();
    check('LIEUTENANTS on: 20 pins and a chip per Lieutenant (ALL + 10)', await spotPins('.layer-lieutenant').count() === 20
        && await page.locator('.map-lt-chip').count() === 11 && (await page.locator('.map-lt-chip.active').textContent()) === 'ALL');
    await page.locator('.map-lt-chip[data-boss="bale"]').click();
    const st = await settle();
    check('BALE: only his 2 spots (Re-Education Center, Air Base bunker), saved', await spotPins('.layer-lieutenant').count() === 2
        && (await saved()).ui.mapLt === 'bale' && await page.locator('.map-pin.spot[data-spot="lt-bale-bunker"]').count() === 1);
    check('…and the map flies to them', st.s > st.fit * 1.5);
    await page.screenshot({ path: path.join(outDir, 'map-layers-bale.png') });
    await page.locator('.map-lt-chip[data-boss="all"]').click();
    check('ALL shows every Lieutenant again', await spotPins('.layer-lieutenant').count() === 20 && (await saved()).ui.mapLt === 'all');

    await open(mapPage({ mapLayers: ['fortress', 'lieutenant', 'cmd-colossus'] }));
    const fortAt = await page.evaluate(() => [...document.querySelectorAll('.map-pin.spot.layer-fortress')].map(n => [n.dataset.spot, +n.dataset.x, +n.dataset.y]));
    const fortOff = fortAt.filter(([id, x, y]) => { const p = spots.find(q => q.id === id); return Math.hypot(p.x - x, p.y - y) > 1; });
    check('A fortress stays on its building when its Lieutenant and Colossus are on too', fortAt.length === 7 && fortOff.length === 0, JSON.stringify(fortAt.slice(0, 2)));

    // ---------------------------------------------------------------
    console.log('\n4. A pin\'s card and its links');
    await open(mapPage({ mapLayers: ['uav', 'lieutenant', 'code-door'] }));
    check('Layers stay on after a reload, the panel stays shut', await spotPins().count() === 15 + 20 + 10 && await page.locator('.map-layers-panel').isHidden());
    await clickSpot('uav-deadtown');
    const card = page.locator('.map-spot-card');
    check('Clicking the Deadtown UAV pin opens its card: UAV TOWERS, B7, "Always spawns", approximate position',
        await card.isVisible() && (await card.locator('.map-spot-title').textContent()) === 'Deadtown'
        && (await card.locator('.map-spot-tag').textContent()).includes('UAV TOWERS') && (await card.locator('.key-grid').textContent()) === 'B7'
        && (await card.textContent()).includes('Always spawns') && /approximate/.test(await card.locator('.map-spot-pos').textContent()));
    check('…the pin is picked and shows its name', await page.locator('.map-pin.spot.picked[data-spot="uav-deadtown"] .map-spot-name').count() === 1);
    await page.screenshot({ path: path.join(outDir, 'map-layers-card.png') });
    await card.locator('.map-spot-close').click();
    check('✕ closes the card', await card.isHidden() && await page.locator('.map-pin.spot.picked').count() === 0);
    await clickSpot('uav-nurigo');
    check('A disputed spot shows its ⚠ line (H5 / H6)', /H5.*H6/.test(await card.locator('.key-flag').textContent()));
    const b = await page.locator('.map-view').boundingBox();
    await page.mouse.click(b.x + b.width - 60, b.y + 40); // empty sea in the top right
    await page.waitForTimeout(100);
    check('Clicking the map away from a pin closes the card', await card.isHidden());
    await clickSpot('lt-gorani-imjin');
    check('A grid-only spot says it sits in the middle of its square (E8)', /middle of E8/.test(await card.locator('.map-spot-pos').textContent()));
    await card.locator('.map-spot-boss').click();
    check('BOSS PAGE opens Gorani on the Boss Board', (await saved()).ui.dmzView === 'bosses' && (await saved()).ui.bossId === 'gorani'
        && /GORANI/.test(await page.locator('#rightPanel .pinned-header h2').first().textContent()));
    await open(mapPage({ mapLayers: ['code-door'] }));
    await clickSpot('door-air-base-armory');
    check('A code door\'s card has REFERENCE PAGE (and its B5/B6 ⚠)', await card.locator('.map-spot-ref').count() === 1 && /B5 or B6/.test(await card.textContent()));
    await card.locator('.map-spot-ref').click();
    check('…which opens the Air Base Armory page', (await saved()).ui.dmzView === 'reference' && (await saved()).ui.refId === 'hajin-air-base-armory');

    await open(mapPage({ mapLayers: ['gas', 'bounty', 'clinic'] }));
    await clickSpot('gas-songdo-wharf');
    check('A gas station\'s card: GAS STATIONS, I6, the official-marker position line and metaradar\'s I7 ⚠',
        (await card.locator('.map-spot-tag').textContent()).includes('GAS STATIONS') && (await card.locator('.key-grid').textContent()) === 'I6'
        && /official Tac Map marker/.test(await card.locator('.map-spot-pos').textContent()) && /I7/.test(await card.locator('.key-flag').textContent()));
    check('…and one line on what gas stations are for (Car Batteries)', /Car Batteries/.test(await card.locator('.map-spot-short').textContent()));
    await page.screenshot({ path: path.join(outDir, 'map-layers-gas-card.png') });
    await clickSpot('bounty-cheongun');
    check('A bounty station sits in the middle of its square (F4)', /middle of F4/.test(await card.locator('.map-spot-pos').textContent()));
    check('Extra spots (Deadtown clinic, 2 bounty stations) get the dashed pin', await page.locator('.map-pin.spot.extra').count() === 3);

    // ---------------------------------------------------------------
    console.log('\n4b. Commanders: roaming areas');
    await open(mapPage({ mapLayers: ['cmd-tank'] }));
    const routeEls = (sel = '') => page.locator(`.map-routes .map-route${sel}`);
    check('TANK on: 5 shaded areas and 5 pins, nothing else', await routeEls('.layer-cmd-tank').count() === 5 && await routeEls().count() === 5
        && await spotPins('.layer-cmd-tank').count() === 5);
    check('…one area is dashed (Wolves Stadium: one site)', await routeEls('.unsure').count() === 1
        && await page.locator('.map-routes [data-route="tank-wolves"].unsure').count() === 1);
    await clickSpot('tank-grid-nurigo-pin');
    check('Clicking the Grid / NuriGO pin: TANK card (H6), "not an exact route", the sites\' spots, BOSS PAGE, a hand-placed position',
        (await card.locator('.map-spot-tag').textContent()).includes('TANK') && (await card.locator('.key-grid').textContent()) === 'H6'
        && /not an exact route/.test(await card.locator('.map-spot-short').textContent()) && /City Hall/.test(await card.textContent())
        && await card.locator('.map-spot-boss').count() === 1 && /placed by hand/.test(await card.locator('.map-spot-pos').textContent()));
    check('…and its area is highlighted', await page.locator('.map-routes [data-route="tank-grid-nurigo"].picked').count() === 1
        && await routeEls('.picked').count() === 1);
    await page.screenshot({ path: path.join(outDir, 'map-commanders-tank.png') });
    await card.locator('.map-spot-boss').click();
    check('BOSS PAGE opens the Tank on the Boss Board', (await saved()).ui.dmzView === 'bosses' && (await saved()).ui.bossId === 'tank');
    await open(mapPage({ mapLayers: ['cmd-tank', 'cmd-colossus', 'cmd-deathstalker'] }));
    check('All three Commanders: 14 areas (the Deathstalker zone is one shape) and 21 pins', await routeEls().count() === 14
        && await page.locator('.map-routes path.layer-cmd-deathstalker').count() === 1 && await spotPins().count() === 21);
    await clickSpot('colossus-iron-citadel');
    check('Colossus\' Iron Citadel pin: mission only, B5/B6 ⚠, no "Always spawns" line', /Mission only/.test(await card.textContent())
        && /B5/.test(await card.locator('.key-flag').textContent()) && !(await card.textContent()).includes('Always spawns'));
    await clickSpot('deathstalker-dbn');
    check('A Deathstalker pin highlights the air zone and says it\'s sent after squads', await page.locator('.map-routes [data-route="deathstalker-east"].picked').count() === 1
        && /threat level climbs/.test(await card.locator('.map-spot-short').textContent()));
    await page.screenshot({ path: path.join(outDir, 'map-commanders-all.png') });
    const w0 = await page.evaluate(() => getComputedStyle(document.querySelector('.map-routes .map-route')).vectorEffect);
    check('Area outlines keep their width at any zoom (non-scaling stroke)', w0 === 'non-scaling-stroke');

    // ---------------------------------------------------------------
    console.log('\n5. Keys and layers together');
    await open(mapPage({ mapLayers: ['fortress'], mapAllKeys: true }));
    check('ALL KEYS and a layer show together', await spotPins().count() === 7 && await page.locator('.map-pin.other').count() > 40);
    const kb = await page.locator('.map-pin.other[data-key="air-base-access-card"] .map-pin-mark').boundingBox();
    await page.mouse.click(kb.x + kb.width / 2, kb.y + kb.height / 2);
    await page.waitForTimeout(100);
    check('Clicking a key dot still pins that key', (await saved()).ui.mapKey === 'air-base-access-card' && await page.locator('.map-pin.selected').count() >= 1);

    // ---------------------------------------------------------------
    console.log('\n6. Saved settings are checked on load');
    await open(mapPage({ mapLayers: ['bogus', 'uav', 'uav', 7], mapLt: 'nobody', mapLayersOpen: 'yes' }));
    let sv = await saved();
    check('Unknown or repeated layers are dropped, an unknown Lieutenant becomes ALL, the panel flag must be true/false',
        JSON.stringify(sv.ui.mapLayers) === '["uav"]' && sv.ui.mapLt === 'all' && sv.ui.mapLayersOpen === false);
    await open(mapPage({ mapLayers: 'exfil' }));
    check('Layers that aren\'t a list become none', JSON.stringify((await saved()).ui.mapLayers) === '[]');

    // ---------------------------------------------------------------
    console.log('\n7. Phone');
    await page.setViewportSize({ width: 390, height: 844 });
    await open(mapPage({ mapLayers: ['exfil', 'uav'], mapLayersOpen: true }));
    const vb = await page.locator('.map-view').boundingBox(), pb = await page.locator('.map-layers-panel').boundingBox();
    check('The panel fits inside the map', pb.x >= vb.x && pb.x + pb.width <= vb.x + vb.width + 1 && pb.y + pb.height <= vb.y + vb.height + 1);
    check('No sideways page scroll', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await page.screenshot({ path: path.join(outDir, 'map-layers-phone.png') });
    await page.locator('.map-layers-close').click();
    await clickSpot('uav-deadtown');
    const cb = await page.locator('.map-spot-card').boundingBox();
    check('A pin\'s card fits inside the map', cb.x >= vb.x && cb.x + cb.width <= vb.x + vb.width + 1);
    await page.screenshot({ path: path.join(outDir, 'map-layers-phone-card.png') });

    console.log('\nJS errors on the page: ' + (errors.length ? '\n  ' + errors.join('\n  ') : 'none'));
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
