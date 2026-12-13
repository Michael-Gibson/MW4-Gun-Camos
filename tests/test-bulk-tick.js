// Headless browser test: TICK MANY AT ONCE.
// SELECT on a gun page (pick camos, then TICK them together) and the QUICK TICK grid
// (every gun x every camo, pick boxes / rows / columns, then TICK).
// usage: npm test (all suites) or: node tests/test-bulk-tick.js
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

    await page.goto(url);
    const data = await page.evaluate(() => ({
        types: window.MW4_TRACKER_DATA.gunTypes,
        byType: window.MW4_TRACKER_DATA.weaponsByType,
        all: Object.values(window.MW4_TRACKER_DATA.weaponsByType).flat()
    }));
    const G = data.all[0], G2 = data.all[1];
    const open = async (seed) => {
        await page.evaluate(([KEY, seed]) => localStorage.setItem(KEY, JSON.stringify(seed)), [KEY, seed]);
        await page.reload();
        await page.waitForTimeout(250);
    };
    const saved = () => page.evaluate((KEY) => JSON.parse(localStorage.getItem(KEY)), KEY);
    const row = (name) => page.locator('.camo-row', { has: page.locator('.camo-name', { hasText: new RegExp(`^${name}$`) }) });
    const barText = () => page.locator('.select-bar-info').textContent();
    const trackUi = (gun = G) => ({ mode: 'track', view: 'detail', gun, trackMode: 'mp' });

    // ---------------------------------------------------------------
    console.log('\n1. SELECT on one gun');
    await open({ camos: { track: { [G]: { mil1: true } } }, ui: trackUi() });
    check('SELECT and QUICK TICK buttons sit next to SET LEVEL', await page.locator('.weapon-level .select-btn').isVisible()
        && await page.locator('.weapon-level .quick-tick-btn').isVisible());
    await page.click('.select-btn');
    check('SELECT turns on: a bar explains it, the button shows it is on', await page.locator('.select-bar').isVisible()
        && /tap the camos you've done/.test(await barText()) && (await page.getAttribute('.select-btn', 'aria-pressed')) === 'true'
        && await page.locator('.select-tick').isDisabled());
    check('An already-ticked camo can\'t be picked; Divergence has no box', await row('MILITARY 1').locator('input').isDisabled()
        && (await row('MILITARY 1').getAttribute('class')).includes('pick-done') && await row('DIVERGENCE').locator('input').count() === 0);
    for (const n of ['MILITARY 2', 'MILITARY 3', 'GOLD']) await row(n).click();
    check('Tapping 3 camos picks them (outlined, not saved yet)', /3 camos picked/.test(await barText())
        && (await row('GOLD').getAttribute('class')).includes('picked') && !(await row('GOLD').getAttribute('class')).includes(' done')
        && !(await saved()).camos.track[G].gold && (await page.locator('.select-tick').textContent()) === 'TICK 3');
    await row('MILITARY 3').click();
    check('Tapping one again unpicks it', /2 camos picked/.test(await barText()));
    await row('MILITARY 3').click();
    await page.click('.select-tick');
    await page.waitForTimeout(150);
    let s = (await saved()).camos.track[G];
    check('TICK saves all 3 at once and SELECT ends', s.mil2 && s.mil3 && s.gold && s.mil1 && !s.mil4
        && await page.locator('.select-bar').count() === 0 && (await row('GOLD').getAttribute('class')).includes('done'));
    const toast = (await page.locator('.toast').first().textContent()) || '';
    check('A message says what was ticked', /3 CAMOS TICKED/.test(toast) && /MILITARY 2, 3/.test(toast) && /GOLD/.test(toast), toast);
    check('The weapon list count updates', /4\/15/.test(await page.locator('.gun-list-item.selected').textContent()));

    await page.click('.select-btn');
    await page.click('.select-all');
    check('PICK ALL picks every camo not ticked yet (10 here, not Divergence)', /10 camos picked/.test(await barText()));
    await page.click('.select-clear');
    check('CLEAR drops the picks', /tap the camos/.test(await barText()) && await page.locator('.camo-row.picked').count() === 0);
    await page.locator('.camo-row.pickable').nth(0).click();
    await page.click('.select-cancel');
    check('CANCEL ends SELECT and saves nothing', await page.locator('.select-bar').count() === 0
        && Object.keys((await saved()).camos.track[G]).length === 4);
    await page.click('.select-btn');
    await page.locator('.camo-row.pickable').nth(0).click();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    check('Esc ends SELECT too, without saving', await page.locator('.select-bar').count() === 0
        && Object.keys((await saved()).camos.track[G]).length === 4);
    await page.click('.select-btn');
    await page.locator('.gun-list-item', { hasText: G2 }).first().click();
    await page.waitForTimeout(150);
    check('Opening another gun ends SELECT', await page.locator('.select-bar').count() === 0
        && (await page.getAttribute('.select-btn', 'aria-pressed')) === 'false');
    await page.screenshot({ path: path.join(outDir, 'bulk-select-off.png') });

    // Prestige tab works the same way
    await open({ camos: {}, ui: { mode: 'prestige', view: 'detail', gun: G } });
    await page.click('.select-btn');
    await page.locator('.camo-row.pickable').nth(0).click();
    await page.locator('.camo-row.pickable').nth(1).click();
    await page.click('.select-tick');
    await page.waitForTimeout(100);
    const pr = (await saved()).camos.prestige?.[G] || {};
    check('Prestige tab: SELECT ticks Prestige camos the same way', pr['0'] && pr['1'] && !pr['2']);

    // screenshot with picks showing
    await open({ camos: { track: { [G]: { mil1: true, mil2: true } } }, ui: trackUi() });
    await page.click('.select-btn');
    for (const n of ['MILITARY 3', 'MILITARY 4', 'MILITARY 5']) await row(n).click();
    await page.mouse.move(5, 5);
    await page.waitForTimeout(400); // let the box colour fade finish
    await page.screenshot({ path: path.join(outDir, 'bulk-select.png') });

    // ---------------------------------------------------------------
    console.log('\n2. QUICK TICK grid (every gun)');
    await open({ camos: { track: { [G]: { mil1: true, gold: true } } }, ui: trackUi() });
    await page.click('.quick-tick-btn');
    const dlg = page.locator('dialog.quick-tick');
    check('QUICK TICK opens a dialog', await dlg.isVisible());
    check(`14 camo columns (M1–M8, S1–S3, GOLD, PLAT, HB; no Divergence) and all ${data.all.length} guns`,
        await dlg.locator('.qt-col').count() === 14 && await dlg.locator('.qt-gun').count() === data.all.length
        && (await dlg.locator('.qt-col').allTextContents()).join(',') === 'M1,M2,M3,M4,M5,M6,M7,M8,S1,S2,S3,GOLD,PLAT,HB');
    const cell = (gun, key) => dlg.locator(`tr[data-gun="${gun}"] .qt-cell[data-key="${key}"]`);
    check('Ticked camos show a faint ✓ and can\'t be picked', await cell(G, 'gold').isDisabled() && (await cell(G, 'gold').getAttribute('class')).includes('done'));
    check('Each box names its gun and camo (Specials differ per gun)', /· /.test(await cell(G, 'sp1').getAttribute('title')));
    await cell(G2, 'mil1').click();
    await cell(G2, 'mil2').click();
    check('Tapping boxes picks them; the footer counts', (await cell(G2, 'mil1').getAttribute('class')).includes('picked')
        && /2 camos picked on 1 weapon/.test(await dlg.locator('.qt-count').textContent()));
    await cell(G2, 'mil2').click();
    check('Tapping again unpicks', !(await cell(G2, 'mil2').getAttribute('class')).includes('picked'));
    await dlg.locator(`tr[data-gun="${G}"] .qt-gun`).click();
    check('A gun\'s name picks its whole row (12 open camos here)', await dlg.locator(`tr[data-gun="${G}"] .qt-cell.picked`).count() === 12);
    await dlg.locator(`tr[data-gun="${G}"] .qt-gun`).click();
    check('…tapping it again unpicks the row', await dlg.locator(`tr[data-gun="${G}"] .qt-cell.picked`).count() === 0);
    await dlg.locator('.qt-chip', { hasText: data.types[0] }).click();
    check(`The class filter shows only ${data.types[0]} (${data.byType[data.types[0]].length})`, await dlg.locator('.qt-gun').count() === data.byType[data.types[0]].length);
    await dlg.locator('.qt-col', { hasText: /^PLAT$/ }).click();
    check('A camo at the top picks its column for the guns shown', await dlg.locator('.qt-cell.picked[data-key="platinum"]').count() === data.byType[data.types[0]].length);
    await page.mouse.move(5, 5);
    await page.screenshot({ path: path.join(outDir, 'quick-tick.png') });
    await dlg.locator('.qt-chip', { hasText: /^ALL$/ }).click();
    check('Picks stay when you change the filter', /10 camos picked on 9 weapons/.test(await dlg.locator('.qt-count').textContent()),
        await dlg.locator('.qt-count').textContent());
    await dlg.locator('.qt-tick').click();
    await page.waitForTimeout(200);
    s = (await saved()).camos.track;
    check('TICK saves every pick at once and closes', await page.locator('dialog.quick-tick').count() === 0
        && data.byType[data.types[0]].every(g => s[g]?.platinum) && s[G2]?.mil1 && s[G].gold && s[G].mil1);
    check('The gun page and message update', (await row('PLATINUM').getAttribute('class')).includes('done')
        && /10 CAMOS TICKED/.test(await page.locator('.toast').first().textContent()) && /on 9 weapons/.test(await page.locator('.toast').first().textContent()));

    await page.click('.quick-tick-btn');
    await page.locator('dialog.quick-tick .qt-cell:not(.done)').first().click();
    await page.locator('dialog.quick-tick .qt-cancel').click();
    await page.waitForTimeout(100);
    check('CANCEL closes and saves nothing', await page.locator('dialog.quick-tick').count() === 0
        && JSON.stringify((await saved()).camos.track) === JSON.stringify(s));
    await page.click('.quick-tick-btn');
    await page.locator('dialog.quick-tick .qt-cell:not(.done)').first().click();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    check('Esc closes too, saving nothing', await page.locator('dialog.quick-tick').count() === 0
        && JSON.stringify((await saved()).camos.track) === JSON.stringify(s));

    // Harmonic Break on every gun at once: Divergence fills in by itself
    await open({ camos: { track: {} }, ui: trackUi() });
    await page.click('.quick-tick-btn');
    await page.locator('dialog.quick-tick .qt-col', { hasText: /^HB$/ }).click();
    await page.locator('dialog.quick-tick .qt-tick').click();
    await page.waitForTimeout(200);
    check(`Harmonic Break on all ${data.all.length} guns: Divergence fills in on this gun`, (await row('DIVERGENCE').getAttribute('class')).includes('done'));

    // ---------------------------------------------------------------
    console.log('\n3. Phone');
    await page.setViewportSize({ width: 390, height: 844 });
    await open({ camos: { track: { [G]: { mil1: true } } }, ui: trackUi() });
    check('Phone: the buttons fit, no sideways page scroll', await page.locator('.select-btn').isVisible()
        && await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await page.click('.quick-tick-btn');
    const box = await page.locator('dialog.quick-tick').boundingBox();
    const sc = await page.locator('.qt-scroll').evaluate(n => ({ sw: n.scrollWidth, cw: n.clientWidth }));
    check('Phone: QUICK TICK fits the screen, the grid scrolls sideways inside it', box.width <= 390 && box.x >= 0 && sc.sw > sc.cw);
    await page.locator('dialog.quick-tick .qt-cell:not(.done)').nth(2).click();
    await page.screenshot({ path: path.join(outDir, 'quick-tick-phone.png') });
    await page.keyboard.press('Escape');

    console.log('\nJS errors on the page: ' + (errors.length ? '\n  ' + errors.join('\n  ') : 'none'));
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
