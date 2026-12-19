// Headless browser test: PICKED KEYS, several keys on the Hajin map at once. Ticking them in FIND KEY and
// on the KEYS pages, their pins and names, SHOW ALL, PICKED (only those), CLEAR and UNDO, unticking, the
// key card, what's saved, and the phone layout.
// usage: npm test (all suites) or: node tests/test-picked-keys.js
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
    const screen = (dmzView, ui = {}) => ({ ui: { mode: 'loadout', view: 'detail', dmzView, dmzGun: null, ...ui } });
    const settle = mapSettle(page, () => page.evaluate(() => document.querySelector('.map-view').mapApi.state()));
    const picks = async () => (await saved()).ui.mapKeys;
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const kept = () => page.evaluate(() => [...new Set([...document.querySelectorAll('.map-pin.kept')].map(n => n.dataset.key))]);
    const tick = (id) => page.locator(`.map-find-row .key-tick[data-pick="${id}"]`);
    const findBtn = page.locator('.map-find-btn'), panel = page.locator('.map-key-find'), input = page.locator('.map-find-input');
    const keyCard = page.locator('.map-key-card');
    const rects = (sel) => page.evaluate(sel => [...document.querySelectorAll(sel)].map(n => { const r = n.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, text: n.textContent }; }), sel);
    const overlaps = (list) => list.flatMap((a, i) => list.slice(i + 1).filter(b => a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1).map(b => `${a.text} / ${b.text}`));

    await page.goto(url);
    const data = await page.evaluate(() => window.MW4_TRACKER_DATA.dmzSettings);
    const keyOf = (id) => data.keys.find(k => k.id === id);
    const A = 'counting-room-vault', B = 'rice-mill-bunker', C = 'air-base-access-card';
    const casino = data.keys.filter(k => k.map === 'hajin' && k.building && k.building === keyOf(A).building).map(k => k.id);

    // ---------------------------------------------------------------
    console.log('\n1. Ticking keys in FIND KEY');
    await open(screen('map', { mapFindOpen: true }));
    check('Nothing picked: a hint, no SHOW ALL, and the button says FIND KEY', await page.locator('.map-picked-hint').isVisible()
        && await page.locator('.map-picked-show').count() === 0 && (await findBtn.textContent()) === 'FIND KEY');
    const before = await settle();
    await input.fill('counting room');
    await tick(A).click();
    check('Ticking a key puts its pin on the map with its name', same(await kept(), [A]) && (await page.locator('.map-pin.kept .map-pin-name').textContent()) === keyOf(A).name);
    const after = await settle();
    check('…without moving the map, pinning it or opening a card', before.s === after.s && before.tx === after.tx && !(await saved()).ui.mapKey && await keyCard.isHidden());
    check('…and the box is ticked, for screen readers too', await tick(A).getAttribute('aria-checked') === 'true' && (await tick(A).textContent()) === '✓'
        && await page.evaluate(() => document.activeElement.dataset.pick) === A);
    await input.fill('rice mill bunker');
    await tick(B).click();
    await input.fill('air base');
    await tick(C).click();
    check('Searching again keeps the earlier picks: all 3 are on the map at once', same((await kept()).sort(), [A, B, C].sort()) && same(await picks(), [A, B, C]));
    check('The bar and the panel count them', (await findBtn.textContent()) === 'FIND KEY · 3' && (await page.locator('.map-picked-only').textContent()) === 'PICKED · 3');
    await input.fill('');
    const list = page.locator('.map-find-results');
    await list.evaluate(n => { n.scrollTop = 900; });
    const row = await page.evaluate(() => { const box = document.querySelector('.map-find-results').getBoundingClientRect(); return [...document.querySelectorAll('.map-find-row .key-tick')].find(n => n.getBoundingClientRect().top > box.top + 60).dataset.pick; });
    await tick(row).click();
    check('Ticking far down the list doesn\'t jump back to the top', Math.abs(await list.evaluate(n => n.scrollTop) - 900) < 3);
    await tick(row).press('Space');
    check('The keyboard (Space) unticks it, and its pin goes', same(await picks(), [A, B, C]) && !(await kept()).includes(row));

    // ---------------------------------------------------------------
    console.log('\n2. PICKED and SHOW ALL');
    await input.fill('zzqx');
    await page.locator('.map-picked-only').click();
    check('PICKED lists only the picked keys, whatever the search says', same(await page.locator('.map-find-result').evaluateAll(ns => ns.map(n => n.dataset.key)), [A, B, C]));
    await page.screenshot({ path: path.join(outDir, 'picked-keys-panel.png') });
    await input.fill('casino');
    check('Typing goes back to searching', await page.locator('.map-picked-only.active').count() === 0 && await page.locator('.map-find-result').count() >= 3);
    await page.locator('.map-picked-show').click();
    await settle();
    const v = await page.locator('.map-view').boundingBox();
    const inView = (r) => r.l >= v.x && r.r <= v.x + v.width && r.t >= v.y && r.b <= v.y + v.height;
    const marks = await rects('.map-pin.kept .map-pin-mark');
    check('SHOW ALL fits every picked pin on screen and shuts the panel', marks.length === 3 && marks.every(inView) && await panel.isHidden());
    await page.screenshot({ path: path.join(outDir, 'picked-keys-map.png') });

    // ---------------------------------------------------------------
    console.log('\n3. Clicking a picked pin');
    const clickPin = async (id) => { const m = await page.locator(`.map-pin.kept[data-key="${id}"] .map-pin-mark`).first().boundingBox(); await page.mouse.click(m.x + m.width / 2, m.y + m.height / 2); await page.waitForTimeout(80); };
    await clickPin(B);
    check('It opens that key\'s card, and the others stay', await keyCard.isVisible() && (await keyCard.locator('.map-spot-title').textContent()) === keyOf(B).name
        && same((await kept()).sort(), [A, C].sort()) && await page.locator('.map-pin.selected').count() === keyOf(B).grids.length);
    await clickPin(A);
    check('Clicking another swaps the card; the first goes back to being a picked pin', (await keyCard.locator('.map-spot-title').textContent()) === keyOf(A).name && (await kept()).includes(B));
    check('The card shows it\'s picked', (await keyCard.locator('.key-tick').textContent()) === '✓ PICKED');
    await keyCard.locator('.key-tick').click();
    check('Unpicking it there leaves the card open', same(await picks(), [B, C]) && await keyCard.isVisible() && (await keyCard.locator('.key-tick').textContent()) === 'PICK');
    await keyCard.locator('.key-tick').click();
    await page.locator('.map-clear').click();
    check('✕ in the bar takes the key off the map, pick and all', same(await picks(), [B, C]) && !(await saved()).ui.mapKey && same((await kept()).sort(), [B, C].sort()));
    await open(screen('map', { mapFindOpen: true, mapKey: A, mapKeys: [A, B] }));
    await tick(A).click();
    check('Unticking the key whose card is open takes its pin off too', !(await saved()).ui.mapKey && same(await picks(), [B]) && await page.locator(`.map-pin[data-key="${A}"]`).count() === 0);

    // ---------------------------------------------------------------
    console.log('\n4. CLEAR and UNDO, ALL KEYS, filters');
    await open(screen('map', { mapFindOpen: true, mapKeys: [A, B, C], mapAllKeys: true, mapKeyRarity: 'legendary' }));
    check('Picked keys show whatever the filters say, and aren\'t drawn twice with ALL KEYS on', same((await kept()).sort(), [A, B, C].sort())
        && await page.locator(`.map-pin[data-key="${A}"]`).count() === keyOf(A).grids.length);
    await page.locator('.map-picked-clear').click();
    check('CLEAR takes them all off', same(await picks(), []) && await page.locator('.map-pin.kept').count() === 0 && (await findBtn.textContent()) === 'FIND KEY');
    await page.locator('.toast', { hasText: 'PICKED KEYS CLEARED' }).click();
    check('UNDO puts them back', same(await picks(), [A, B, C]) && (await kept()).length === 3);

    // ---------------------------------------------------------------
    console.log('\n5. Names don\'t cover each other');
    check(`(the casino has ${casino.length} keys in one building)`, casino.length >= 3);
    await open(screen('map', { mapKeys: [...casino, B, C] }));
    await settle();
    let clash = overlaps(await rects('.map-pin.kept .map-pin-name'));
    check('Zoomed out: no name on top of another', clash.length === 0, clash.join(', '));
    await page.screenshot({ path: path.join(outDir, 'picked-keys-names.png') });
    await open(screen('map', { mapKeys: casino, mapFindOpen: true }));
    await page.locator('.map-picked-show').click();
    await settle();
    clash = overlaps(await rects('.map-pin.kept .map-pin-name'));
    check('Zoomed in on the casino: the same', clash.length === 0, clash.join(', '));
    await page.screenshot({ path: path.join(outDir, 'picked-keys-casino.png') });

    // ---------------------------------------------------------------
    console.log('\n6. The KEYS pages');
    await open(screen('keys'));
    const rowTick = (id) => page.locator(`.key-row[data-key="${id}"] .key-tick`);
    const hajin = data.keys.filter(k => k.map === 'hajin' && (k.grids || []).length).length;
    check(`Every Hajin key on the map has a PICK button (${hajin}); X01 keys don't (no map yet)`, await page.locator('.key-row .key-tick').count() === hajin
        && await rowTick(data.keys.find(k => k.map === 'x01').id).count() === 0 && await page.locator('.key-pick-bar').isHidden());
    await rowTick(A).click();
    await rowTick(B).press('Enter');
    check('PICK ticks it without opening the key (mouse and keyboard)', same(await picks(), [A, B]) && !(await saved()).ui.keyId && (await rowTick(A).textContent()) === '✓ PICKED');
    check('The title row counts them', (await page.locator('.key-pick-count').textContent()) === '2 keys picked');
    await page.screenshot({ path: path.join(outDir, 'picked-keys-list.png') });
    await page.locator('.key-pick-show').click();
    await settle();
    const v2 = await page.locator('.map-view').boundingBox();
    check('SHOW ON MAP opens the map with all of them on screen', (await saved()).ui.dmzView === 'map' && (await rects('.map-pin.kept .map-pin-mark')).length === 2
        && (await rects('.map-pin.kept .map-pin-mark')).every(r => r.l >= v2.x && r.r <= v2.x + v2.width && r.t >= v2.y && r.b <= v2.y + v2.height));
    await open(screen('keys', { keyId: C, mapKeys: [A] }));
    await page.locator('.key-where-grid .key-tick').click();
    check('A key\'s own page has PICK FOR MAP', same(await picks(), [A, C]) && (await page.locator('.key-where-grid .key-tick').textContent()) === '✓ PICKED FOR MAP');
    await open(screen('keys', { mapKeys: [A, B] }));
    await page.locator('.key-pick-clear').click();
    check('CLEAR on the KEYS page unpicks them', same(await picks(), []) && await page.locator('.key-pick-bar').isHidden() && (await rowTick(A).textContent()) === 'PICK');

    // ---------------------------------------------------------------
    console.log('\n7. Saved');
    await open(screen('map', { mapKeys: [A, 'no-such-key', A, data.keys.find(k => k.map === 'x01').id, B] }));
    check('Picks are remembered after a reload; unknown, double and X01 ones are dropped', same(await picks(), [A, B]) && (await kept()).length === 2);
    await open(screen('map', { mapKeys: 'oops' }));
    check('A damaged value goes back to none', same(await picks(), []));

    // ---------------------------------------------------------------
    console.log('\n8. Phone');
    await page.setViewportSize({ width: 390, height: 844 });
    await open(screen('map', { mapFindOpen: true }));
    await input.fill('casino');
    await page.locator('.map-find-row .key-tick').nth(0).click();
    await page.locator('.map-find-row .key-tick').nth(1).click();
    check('Ticking several keeps the panel open', await panel.isVisible() && (await picks()).length === 2);
    const box = await page.locator('.map-find-row .key-tick').nth(0).boundingBox();
    check('The boxes are big enough to tap', box.width >= 32 && box.height >= 32, `${box.width}x${box.height}`);
    await page.screenshot({ path: path.join(outDir, 'picked-keys-phone.png') });
    await page.locator('.map-picked-show').click();
    await settle();
    check('SHOW ALL shuts it so the map shows', await panel.isHidden() && (await kept()).length === 2);
    await page.screenshot({ path: path.join(outDir, 'picked-keys-phone-map.png') });
    const noSideways = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
    const mapOk = await noSideways();
    await open(screen('keys', { mapKeys: [A, B] }));
    check('No sideways page scroll on the map or the KEYS page', mapOk && await noSideways());
    await page.screenshot({ path: path.join(outDir, 'picked-keys-phone-list.png') });

    console.log('\nJS errors on the page: ' + (errors.length ? '\n  ' + errors.join('\n  ') : 'none'));
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
