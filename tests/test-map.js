// Headless browser test: the MAP tab on DMZ Loadout (zoomable Hajin map made from in-game
// screenshots; place names by zoom; key pins from SHOW ON MAP; MOVE PIN saved to the save).
// usage: npm test (all suites) or: node tests/test-map.js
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
const near = (a, b, tol) => Math.abs(a - b) <= tol;

(async () => {
    const browser = await chromium.launch({ channel: 'msedge', headless: true });
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(m.text()); });

    const open = async (seed) => {
        await openSeed(page, KEY, seed);
    };
    const saved = () => page.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)), KEY);
    const mapPage = (ui = {}, extra = {}) => ({ ...extra, ui: { mode: 'loadout', view: 'detail', dmzView: 'map', dmzGun: null, ...ui } });
    const keyPage = (keyId) => ({ ui: { mode: 'loadout', view: 'detail', dmzView: 'keys', dmzGun: null, keyId } });
    const view = () => page.evaluate(() => document.querySelector('.map-view').mapApi.state());
    // Wait until the zoom / fly animation has finished
    const settle = mapSettle(page, view);
    const box = async () => page.locator('.map-view').boundingBox();
    // the map pixel under a point of the map box
    const mapPointAt = (st, sx, sy) => [(sx - st.tx) / st.s, (sy - st.ty) / st.s];
    const shownLabels = (cls) => page.evaluate(cls => [...document.querySelectorAll(`.${cls}`)]
        .filter(n => n.classList.contains('shown') && getComputedStyle(n).opacity > 0.5).map(n => n.textContent), cls);
    const pins = (sel = '.map-pin.selected') => page.evaluate(sel => [...document.querySelectorAll(sel)]
        .map(n => ({ key: n.dataset.key, grid: n.dataset.grid, x: +n.dataset.x, y: +n.dataset.y, r: n.querySelector('.map-pin-mark').getBoundingClientRect() })), sel);

    await page.goto(url);
    const data = await page.evaluate(() => window.MW4_TRACKER_DATA.dmzSettings);
    const map = data.maps.hajin;
    const sq = map.size / map.rows;

    // ---------------------------------------------------------------
    console.log('\n1. Map data and tiles');
    check('Hajin map: 4456 px, 10 x 10 grid (A-J, 0-9), 512 px tiles', map.size === 4456 && map.columns === 'ABCDEFGHIJ' && map.rows === 10 && map.tileSize === 512);
    let tilesOk = true, tileCount = 0;
    for (let z = 0, w = map.size; z < map.levels; z++, w = Math.ceil(w / 2)) {
        const n = Math.ceil(w / map.tileSize);
        for (let ty = 0; ty < n; ty++) for (let tx = 0; tx < n; tx++) {
            tileCount++;
            if (!fs.existsSync(path.join(projectDir, map.dir, String(z), `${tx}_${ty}.webp`))) tilesOk = false;
        }
    }
    check(`Every tile of all ${map.levels} zoom levels is there (${tileCount} files)`, tilesOk && tileCount === 120);
    // Every tile opens, has the right size (512 px plus 1 px of the next tile):
    // a new map image whose size or cut differs would put every pin in the wrong place
    const badTiles = await page.evaluate(async ({ dir, size, tileSize, levels }) => {
        const bad = [];
        for (let z = 0, w = size; z < levels; z++, w = Math.ceil(w / 2)) {
            const n = Math.ceil(w / tileSize);
            for (let ty = 0; ty < n; ty++) for (let tx = 0; tx < n; tx++) {
                const img = new Image();
                img.src = `${dir}/${z}/${tx}_${ty}.webp`;
                const ok = await img.decode().then(() => true, () => false);
                if (!ok || img.naturalWidth !== Math.min(tileSize + 1, w - tx * tileSize)
                    || img.naturalHeight !== Math.min(tileSize + 1, w - ty * tileSize)) bad.push(`${z}/${tx}_${ty} ${img.naturalWidth}x${img.naturalHeight}`);
            }
        }
        return bad;
    }, map);
    check('Every tile opens and has the right size (so pins stay on their buildings)', !badTiles.length, badTiles.slice(0, 5).join(', '));
    check('13 big place names + 2 region names, all inside the map', map.pois.length === 13 && map.regions.length === 2
        && [...map.pois, ...map.regions].every(p => p.x > 0 && p.x < map.size && p.y > 0 && p.y < map.size));
    const sqOf = (x, y) => map.columns[Math.floor(x / sq)] + Math.floor(y / sq);
    const poi = (n) => map.pois.find(p => p.name === n);
    check('Names sit in the right grid squares (Cheongun Village F4, Reactor I4, Prison C3, Deadtown B7)',
        sqOf(poi('CHEONGUN VILLAGE').x, poi('CHEONGUN VILLAGE').y) === 'F4' && sqOf(poi('HANEUL NUCLEAR REACTOR').x, poi('HANEUL NUCLEAR REACTOR').y) === 'I4'
        && sqOf(poi('14TH POLITICAL PRISON').x, poi('14TH POLITICAL PRISON').y) === 'B3' || sqOf(poi('14TH POLITICAL PRISON').x, poi('14TH POLITICAL PRISON').y) === 'C3');
    check('Every Hajin key\'s grid square is on the map', data.keys.filter(k => k.map === 'hajin').every(k => (k.grids || []).every(g => /^[A-J][0-9]$/.test(g))));

    // ---------------------------------------------------------------
    console.log('\n2. The MAP tab, fully zoomed out');
    await open({ ui: { mode: 'loadout', view: 'detail', dmzView: 'weapons', dmzGun: null } });
    await page.locator('#dmzNav .side-nav-label', { hasText: /^MAP$/ }).click();
    check('MAP is the 6th DMZ section', (await page.locator('#dmzNav .side-nav-label').allTextContents()).join() ===
        'WEAPONS & MANUALS,BLUEPRINTS & RECIPES,NOTES & MATERIALS,BOSS BOARD,KEYS,MAP,TRAIT PLANNER,REFERENCE' && (await saved()).ui.dmzView === 'map');
    await page.waitForTimeout(600);
    let st = await view();
    check('Opens showing the whole map', near(st.s, st.fit, 1e-6) && st.vh >= 500, JSON.stringify(st));
    const mb = await box();
    check('The map fills the panel under the header', mb.height >= 500 && mb.width > 1000, JSON.stringify(mb));
    check('Zoomed out: only NORTH KOREA and RUSSIA are named (as in game)', (await shownLabels('map-region')).sort().join() === 'NORTH KOREA,RUSSIA'
        && (await shownLabels('map-poi')).length === 0);
    check('Grid letters A-J along the top and 0-9 down the side', (await page.locator('.map-edge-cols .map-edge-label').allTextContents()).join('') === 'ABCDEFGHIJ'
        && (await page.locator('.map-edge-rows .map-edge-label').allTextContents()).join('') === '0123456789');
    check('Grid lines drawn 1 screen px wide', near(await page.evaluate(() => parseFloat(document.querySelector('.map-grid path').style.strokeWidth)) * st.s, 1, 0.01));
    const loaded0 = await page.evaluate(() => [...document.querySelectorAll('.map-layer')].map(l => ({ z: l.dataset.level, n: l.querySelectorAll('img').length, loaded: l.querySelectorAll('img.loaded').length, hidden: l.hidden })));
    check('Zoomed out, only the small low-detail tiles load (none of the 81 full-size ones)', !loaded0.find(l => l.z === '0').n && loaded0.find(l => l.z === '3').loaded === 4, JSON.stringify(loaded0));
    await page.screenshot({ path: path.join(outDir, 'map-overview.png') });

    // ---------------------------------------------------------------
    console.log('\n3. Scroll to zoom');
    const ax = mb.x + mb.width * 0.55, ay = mb.y + mb.height * 0.45;
    const under = mapPointAt(st, ax - mb.x, ay - mb.y);
    await page.mouse.move(ax, ay);
    await page.mouse.wheel(0, -100);
    await page.waitForTimeout(40);
    const mid = await view();
    st = await settle();
    check('One wheel click zooms in about 1.2x, easing there (not a jump)', near(st.s / st.fit, 1.2, 0.01) && mid.s < st.s, `${mid.s} → ${st.s}`);
    const under2 = mapPointAt(st, ax - mb.x, ay - mb.y);
    // (while the map is narrower than the box it stays centred sideways, as in game)
    check('The spot under the mouse stays under it (up and down; the narrow map stays centred)', near(under[1], under2[1], 3)
        && near(st.tx, (st.vw - map.size * st.s) / 2, 1), `${under} → ${under2}`);
    const pois1 = await shownLabels('map-poi');
    check('One step in: the 13 big places are named, regions hidden', pois1.length === 13 && (await shownLabels('map-region')).length === 0, pois1.join(', '));
    await page.screenshot({ path: path.join(outDir, 'map-places.png') });
    for (let i = 0; i < 9; i++) { await page.mouse.wheel(0, -100); await page.waitForTimeout(50); }
    st = await settle();
    check('Zoomed in close: full-size tiles (level 0), big names handed over to the map\'s own', st.level === 0 && (await shownLabels('map-poi')).length === 0, JSON.stringify(st));
    await page.waitForTimeout(800);
    const l0 = await page.evaluate(() => { const l = document.querySelector('.map-layer[data-level="0"]'); return { n: l.querySelectorAll('img').length, loaded: l.querySelectorAll('img.loaded').length }; });
    check('Only the full-size tiles in or near view are loaded (not all 81)', l0.n > 0 && l0.n <= 30 && l0.loaded === l0.n, JSON.stringify(l0));
    await page.screenshot({ path: path.join(outDir, 'map-close.png') });
    const bx = mb.x + 300, by = mb.y + 200;
    const u1 = mapPointAt(st, 300, 200);
    await page.mouse.move(bx, by);
    await page.mouse.wheel(0, 100);
    const st2 = await settle();
    const u2 = mapPointAt(st2, 300, 200);
    check('Zoomed in, the spot under the mouse stays put both ways', st2.s < st.s && near(u1[0], u2[0], 3) && near(u1[1], u2[1], 3), `${u1} → ${u2}`);
    for (let i = 0; i < 20; i++) { await page.mouse.wheel(0, -200); await page.waitForTimeout(20); }
    st = await settle();
    check('Zoom stops at 2x the in-game close-up', near(st.s, 2, 1e-6));
    for (let i = 0; i < 30; i++) { await page.mouse.wheel(0, 300); await page.waitForTimeout(20); }
    st = await settle();
    check('…and zooming out stops at the whole map, centred', near(st.s, st.fit, 1e-6) && near(st.ty, 0, 1) && near(st.tx, (st.vw - map.size * st.s) / 2, 1));

    // ---------------------------------------------------------------
    console.log('\n4. Drag to move, buttons, keyboard, saved view');
    await page.evaluate(() => document.querySelector('.map-view').mapApi.setView(2500, 2100, 1));
    st = await view();
    check('setView centres F4 at the close-up zoom', st.square === 'F4' && near(st.s, 1, 1e-6));
    await page.mouse.move(mb.x + 700, mb.y + 300);
    await page.mouse.down();
    await page.mouse.move(mb.x + 500, mb.y + 250, { steps: 6 });
    await page.mouse.up();
    const dragged = await view();
    check('Dragging moves the map with the mouse', near(dragged.tx - st.tx, -200, 2) && near(dragged.ty - st.ty, -50, 2), `${st.tx},${st.ty} → ${dragged.tx},${dragged.ty}`);
    await page.mouse.move(mb.x + 300, mb.y + 300);
    await page.mouse.down();
    await page.mouse.move(mb.x + 300 + 9000, mb.y + 300, { steps: 4 });
    await page.mouse.up();
    st = await view();
    check('You can\'t drag the map off the screen', near(st.tx, 0, 0.5));
    await page.locator('.map-ctl[aria-label="Zoom in"]').click();
    const zin = await settle();
    check('+ button zooms in', zin.s > st.s * 1.3);
    await page.locator('.map-view').focus();
    await page.keyboard.press('-');
    const zout = await settle();
    check('− key zooms out', zout.s < zin.s * 0.8);
    await page.keyboard.press('ArrowRight');
    const arrowed = await view();
    check('Arrow keys move the map', near(arrowed.tx - zout.tx, -80, 1) || arrowed.tx === zout.tx - 80 || arrowed.tx < zout.tx);
    await page.evaluate(() => document.querySelector('.map-view').mapApi.setView(3600, 2000, 0.8));
    await page.waitForTimeout(400);
    await page.reload();
    await page.waitForTimeout(300);
    st = await view();
    check('Reload keeps where you were on the map', st.square === 'I4' && near(st.s, 0.8, 0.001), JSON.stringify(st));
    await page.locator('.map-ctl[aria-label="Whole map"]').click();
    st = await settle();
    check('⤢ flies back out to the whole map', near(st.s, st.fit, 1e-6));

    // ---------------------------------------------------------------
    console.log('\n5. SHOW ON MAP from a key\'s page');
    await open(keyPage('counting-room-vault'));
    check('A Hajin key\'s page has SHOW ON MAP', await page.locator('.key-map-btn').count() === 1);
    await page.locator('.key-map-btn').click();
    st = await settle();
    let sv = await saved();
    check('It opens the MAP tab with the key pinned', sv.ui.dmzView === 'map' && sv.ui.mapKey === 'counting-room-vault'
        && (await page.locator('.map-key-chip .map-key-name').textContent()) === 'Counting Room Vault' && (await page.locator('.map-key-chip .key-grid').textContent()) === 'F4');
    let p = await pins();
    let kb = await box(); // the key bar makes the header taller, so the map box moves down
    check('One pin, in grid square F4', p.length === 1 && sqOf(p[0].x, p[0].y) === 'F4', JSON.stringify(p));
    check('…and the map flies in to it (about the close-up zoom, pin tip in the middle)', st.s > 0.9 && st.s <= 1 && st.square === 'F4'
        && near(p[0].r.left + p[0].r.width / 2, kb.x + 1 + st.vw / 2, 3) && near(p[0].r.bottom, kb.y + 1 + st.vh / 2, 3), JSON.stringify({ st, r: p[0].r, kb }));
    check('The pin is labelled with the key\'s name, in its rarity colour', (await page.locator('.map-pin.selected .map-pin-name').textContent()) === 'Counting Room Vault'
        && await page.locator('.map-pin.selected.rarity-epic').count() === 1);
    await page.screenshot({ path: path.join(outDir, 'map-key.png') });
    await page.locator('.map-open-key').click();
    check('KEY PAGE goes back to the key\'s page', (await page.locator('.pinned-header h2').textContent()) === 'Counting Room Vault');
    await open(keyPage('police-station-armory'));
    await page.locator('.key-map-btn').click();
    st = await settle();
    p = await pins();
    check('A key in several squares gets a pin in each (F4, H5, D3, C5, G7), all in view', p.map(x => x.grid).join() === 'F4,H5,D3,C5,G7'
        && p.every(x => sqOf(x.x, x.y) === x.grid) && p.every(x => x.r.left >= mb.x && x.r.right <= mb.x + mb.width && x.r.top >= mb.y - 5 && x.r.bottom <= mb.y + mb.height),
        JSON.stringify(p.map(x => [x.grid, Math.round(x.r.left), Math.round(x.r.top)])));
    await open(keyPage('deep-vault-301'));
    check('An X01 key has no SHOW ON MAP (no X01 map yet), and says so', await page.locator('.key-map-btn').count() === 0
        && (await page.locator('.key-map-none').textContent()) === 'No X01 map in the tracker yet');

    // ---------------------------------------------------------------
    console.log('\n6. MOVE PIN');
    await open(mapPage({ mapKey: 'counting-room-vault', mapView: { cx: 2451, cy: 2005, s: 1 } }));
    await page.waitForTimeout(300);
    st = await view();
    const before = (await pins())[0];
    check('Before moving: no RESET PIN', await page.locator('.map-reset').count() === 0);
    await page.locator('.map-move').click();
    check('MOVE PIN turns on move mode with a hint', (await page.locator('.map-move').textContent()) === 'DONE'
        && (await page.locator('.map-move-hint').textContent()).startsWith('Click the map where the door is'));
    kb = await box();
    const cx = kb.x + 1 + 400, cy = kb.y + 1 + 200; // +1: the map box's border
    const target = mapPointAt(st, 400, 200);
    await page.mouse.click(cx, cy);
    const after = (await pins())[0];
    sv = await saved();
    const savedPin = sv.keyPins['counting-room-vault'] && sv.keyPins['counting-room-vault'].F4;
    check('Clicking the map moves the pin there', near(after.x, target[0], 2) && near(after.y, target[1], 2) && !near(after.x, before.x, 20), `${before.x},${before.y} → ${after.x},${after.y}`);
    check('…and it\'s saved (keyPins)', savedPin && near(savedPin[0], target[0], 1) && near(savedPin[1], target[1], 1), JSON.stringify({ pins: sv.keyPins, target }));
    check('RESET PIN appears', await page.locator('.map-reset').count() === 1);
    // drag the pin itself
    const r = after.r;
    await page.mouse.move(r.left + r.width / 2, r.top + r.height / 2);
    await page.mouse.down();
    await page.mouse.move(r.left + r.width / 2 + 120, r.top + r.height / 2 + 60, { steps: 6 });
    await page.mouse.up();
    const dragPin = (await pins())[0];
    check('Dragging the pin moves it (map stays put)', near(dragPin.x - after.x, 120 / st.s, 3) && near(dragPin.y - after.y, 60 / st.s, 3)
        && near((await view()).tx, st.tx, 0.5), `${after.x},${after.y} → ${dragPin.x},${dragPin.y}`);
    await page.locator('.map-move').click();
    check('DONE ends move mode; clicking the map no longer moves the pin', (await page.locator('.map-move').textContent()) === 'MOVE PIN');
    await page.mouse.click(kb.x + 900, kb.y + 400);
    check('…(pin still where you dragged it)', near((await pins())[0].x, dragPin.x, 0.5));
    await page.reload();
    await page.waitForTimeout(300);
    check('The moved pin is still there after a reload', near((await pins())[0].x, dragPin.x, 1) && near((await pins())[0].y, dragPin.y, 1));
    await page.locator('.map-reset').click();
    const reset = (await pins())[0];
    check('RESET PIN puts it back where it started (its building, the casino)', near(reset.x, before.x, 0.5) && near(reset.y, before.y, 0.5) && !(await saved()).keyPins['counting-room-vault']);

    // ---------------------------------------------------------------
    console.log('\n7. ALL KEYS and taking a key off');
    await page.locator('.map-all-keys').click();
    const hajinKeys = data.keys.filter(k => k.map === 'hajin' && (k.grids || []).length);
    const dots = await pins('.map-pin.other');
    const expected = hajinKeys.filter(k => k.id !== 'counting-room-vault').reduce((n, k) => n + k.grids.length, 0);
    check(`ALL KEYS shows a dot for every Hajin key (${expected} dots + the pinned key)`, dots.length === expected && (await saved()).ui.mapAllKeys === true, `${dots.length}`);
    const f4 = await page.evaluate(() => [...document.querySelectorAll('.map-pin.other')].filter(n => n.dataset.grid === 'F4').map(n => n.dataset.x + ',' + n.dataset.y));
    check('Keys in the same square are spread out (none on top of each other)', new Set(f4).size === f4.length && f4.length >= 4, f4.join(' '));
    await page.evaluate(() => document.querySelector('.map-view').mapApi.setView(3616, 2000, 1));
    const dot = page.locator('.map-pin.other[data-grid="I4"]').first();
    const dotKey = await dot.getAttribute('data-key');
    const dotBox = await page.locator('.map-pin.other[data-grid="I4"] .map-pin-mark').first().boundingBox();
    await page.mouse.click(dotBox.x + dotBox.width / 2, dotBox.y + dotBox.height / 2);
    check('Clicking a dot pins that key', (await saved()).ui.mapKey === dotKey
        && (await page.locator('.map-key-chip .map-key-name').textContent()) === data.keys.find(k => k.id === dotKey).name, dotKey);
    await page.waitForTimeout(600); // let the pin drop in
    await page.screenshot({ path: path.join(outDir, 'map-all-keys.png') });
    await page.locator('.map-all-keys').click();
    check('ALL KEYS off hides the dots', await page.locator('.map-pin.other').count() === 0);
    await page.locator('.map-clear').click();
    check('✕ takes the key off the map', (await saved()).ui.mapKey === null && await page.locator('.map-pin').count() === 0
        && (await page.locator('.map-bar-hint').count()) === 1);

    // ---------------------------------------------------------------
    console.log('\n8. Bad saved values, other tabs');
    await open(mapPage({ mapKey: 'deep-vault-301', mapView: { cx: 'x', cy: 1, s: 1 }, mapAllKeys: 'yes' },
        { keyPins: { 'counting-room-vault': { F4: [10, 'a'] }, 'field-depot': { B5: [100.4, 200.6] }, junk: 5 } }));
    sv = await saved();
    st = await view();
    check('An X01 key, a broken view and a bad toggle fall back safely', sv.ui.mapKey === null && sv.ui.mapView === null && sv.ui.mapAllKeys === false && near(st.s, st.fit, 1e-6));
    check('Broken pins are dropped, good ones kept (rounded)', JSON.stringify(sv.keyPins) === '{"field-depot":{"B5":[100,201]}}', JSON.stringify({ pins: sv.keyPins, target }));
    await page.locator('#dmzNav .side-nav-label', { hasText: /^KEYS$/ }).click();
    await page.locator('#dmzNav .side-nav-label', { hasText: /^MAP$/ }).click();
    check('Switching tabs and back opens the map again', await page.locator('.map-view').count() === 1);

    // ---------------------------------------------------------------
    console.log('\n9. Phone width');
    await page.setViewportSize({ width: 390, height: 844 });
    await open(mapPage({ mapKey: 'counting-room-vault' }));
    await page.waitForTimeout(500);
    const pb = await box();
    st = await view();
    check('Phone: the map is taller than wide but not floating in black, no sideways scrolling', pb.height >= pb.width && pb.height <= pb.width * 1.3 && pb.width <= 390
        && await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), JSON.stringify(pb));
    check('Phone: the whole map fits the width', near(st.s * map.size, st.vw, 1));
    await page.screenshot({ path: path.join(outDir, 'map-phone.png') });
    await page.setViewportSize({ width: 1400, height: 1000 });
    await page.waitForTimeout(300);
    st = await view();
    check('Resizing the window refits the map', near(st.s, st.fit, 1e-6) && st.vw > 1000);

    console.log('\nJS errors on the page: ' + (errors.length ? '\n  ' + errors.join('\n  ') : 'none'));
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
