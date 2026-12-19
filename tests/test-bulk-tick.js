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
    for (const n of ['MILITARY 2', 'MILITARY 3', 'SMOKE']) await row(n).click();
    check('Tapping 3 camos picks them (outlined, not saved yet)', /3 camos picked/.test(await barText())
        && (await row('SMOKE').getAttribute('class')).includes('picked') && !(await row('SMOKE').getAttribute('class')).includes(' done')
        && !(await saved()).camos.track[G].sp1 && (await page.locator('.select-tick').textContent()) === 'TICK 3');
    await row('MILITARY 3').click();
    check('Tapping one again unpicks it', /2 camos picked/.test(await barText()));
    await row('MILITARY 3').click();
    await page.click('.select-tick');
    await page.waitForTimeout(150);
    let s = (await saved()).camos.track[G];
    check('TICK saves all 3 at once and SELECT ends', s.mil2 && s.mil3 && s.sp1 && s.mil1 && !s.mil4
        && await page.locator('.select-bar').count() === 0 && (await row('SMOKE').getAttribute('class')).includes('done'));
    const toast = (await page.locator('.toast').first().textContent()) || '';
    check('A message says what was ticked', /3 CAMOS TICKED/.test(toast) && /MILITARY 2, 3/.test(toast) && /SMOKE/.test(toast), toast);
    check('The weapon list count updates', /4\/15/.test(await page.locator('.gun-list-item.selected').textContent()));

    await page.click('.select-btn');
    await page.click('.select-all');
    check('PICK ALL picks every camo it can (8: 7 Military and Special, and the Gold they open; Platinum and Harmonic Break stay locked)', /8 camos picked/.test(await barText())
        && (await row('GOLD').getAttribute('class')).includes('picked') && (await row('PLATINUM').getAttribute('class')).includes('locked'), await barText());
    await row('STORMWAVE').click();
    check('Unpicking a Special drops the Gold that needed it, and locks it', /6 camos picked/.test(await barText())
        && (await row('GOLD').getAttribute('class')).includes('locked') && await row('GOLD').locator('input').isDisabled(), await barText());
    await row('STORMWAVE').click();
    check('Picking it again opens Gold to pick (not picked by itself)', /7 camos picked/.test(await barText()) && await row('GOLD').locator('input').isEnabled()
        && (await row('GOLD').getAttribute('class')).includes('pickable'), await barText());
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
    console.log('\n1b. SELECT in reverse: UNTICK');
    await open({ camos: { track: { [G]: { mil1: true, mil2: true, mil3: true, gold: true } } }, ui: trackUi() });
    await page.click('.select-btn');
    const smode = (m) => page.locator(`.select-bar .qt-mode-${m}`);
    const ssp = (sec) => page.locator(`.section-pick[data-section="${sec}"]`);
    const rowBox = (name) => row(name).locator('input');
    check('SELECT has a TICK / UNTICK switch, on TICK to start', (await smode('tick').getAttribute('aria-pressed')) === 'true'
        && (await smode('untick').getAttribute('aria-pressed')) === 'false');
    await row('MILITARY 5').click();
    await smode('untick').click();
    check('Switching to UNTICK drops the picks; the bar turns to UNTICK', /^UNTICK: tap the ticked camos/.test(await barText())
        && (await page.locator('.select-tick').textContent()) === 'UNTICK' && await page.locator('.select-tick').isDisabled()
        && /\bunticking\b/.test(await page.locator('#rightPanel').getAttribute('class')));
    check('UNTICK: ticked camos can be picked, ones not ticked can\'t', await rowBox('MILITARY 1').isEnabled() && await rowBox('MILITARY 1').isChecked()
        && (await row('MILITARY 1').getAttribute('class')).includes('pickable') && await rowBox('MILITARY 4').isDisabled()
        && (await row('MILITARY 4').getAttribute('class')).includes('pick-done'));
    await row('MILITARY 2').click();
    check('Tapping a ticked camo picks it to untick: its box clears, outlined, not saved yet', !(await rowBox('MILITARY 2').isChecked())
        && (await row('MILITARY 2').getAttribute('class')).includes('picked') && /1 camo picked to untick/.test(await barText())
        && (await page.locator('.select-tick').textContent()) === 'UNTICK 1' && (await saved()).camos.track[G].mil2 === true);
    await row('MILITARY 2').click();
    check('Tapping it again unpicks it (ticked again)', await rowBox('MILITARY 2').isChecked() && /^UNTICK: tap/.test(await barText()));
    check('Section PICK ALL counts the ticked camos (MILITARY 3, COMPLETIONIST 1, none for SPECIAL)', (await ssp('MILITARY').textContent()) === 'PICK ALL 3'
        && (await ssp('COMPLETIONIST').textContent()) === 'PICK ALL 1' && await ssp('SPECIAL').count() === 0);
    await ssp('MILITARY').click();
    check('A section PICK ALL picks them all to untick, and turns into UNPICK ALL', /3 camos picked to untick/.test(await barText())
        && /UNPICK ALL/.test(await ssp('MILITARY').textContent()));
    await page.click('.select-clear');
    check('CLEAR with some picked drops them', /^UNTICK: tap/.test(await barText()) && await page.locator('.camo-row.picked').count() === 0);
    await page.click('.select-all');
    check('PICK ALL picks every ticked camo (4)', /4 camos picked to untick/.test(await barText()));
    await page.click('.select-clear');
    check('CLEAR with everything picked drops them all too', /^UNTICK: tap/.test(await barText()) && await page.locator('.camo-row.picked').count() === 0
        && await page.locator('.select-clear').isDisabled());
    await row('MILITARY 3').click();
    await row('GOLD').click();
    await page.mouse.move(5, 5);
    await page.waitForTimeout(600); // let the colours finish fading
    await page.screenshot({ path: path.join(outDir, 'select-untick.png') });
    await page.keyboard.press('Escape');
    check('Esc ends it without unticking anything', await page.locator('.select-bar').count() === 0 && (await saved()).camos.track[G].mil3 === true);
    await page.click('.select-btn');
    check('SELECT opens on TICK again next time', (await smode('tick').getAttribute('aria-pressed')) === 'true');
    await smode('untick').click();
    await row('MILITARY 3').click();
    await row('GOLD').click();
    await page.click('.select-tick');
    await page.waitForTimeout(200);
    s = (await saved()).camos.track[G];
    check('UNTICK 2 takes them off at once and SELECT ends', await page.locator('.select-bar').count() === 0
        && s.mil1 && s.mil2 && !s.mil3 && !s.gold);
    const stoast = await page.locator('.toast').first().textContent();
    check('A message says what was unticked', /✕ 2 CAMOS UNTICKED/.test(stoast) && /GOLD/.test(stoast), stoast);
    check('The rows show them unticked', !(await row('GOLD').getAttribute('class')).includes('done') && !(await rowBox('MILITARY 3').isChecked()));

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
    check('A gun\'s name picks its whole row (the 10 open camos here: Platinum and Harmonic Break are locked)', await dlg.locator(`tr[data-gun="${G}"] .qt-cell.picked`).count() === 10);
    await dlg.locator(`tr[data-gun="${G}"] .qt-gun`).click();
    check('…tapping it again unpicks the row', await dlg.locator(`tr[data-gun="${G}"] .qt-cell.picked`).count() === 0);
    await dlg.locator('.qt-chip', { hasText: data.types[0] }).click();
    check(`The class filter shows only ${data.types[0]} (${data.byType[data.types[0]].length})`, await dlg.locator('.qt-gun').count() === data.byType[data.types[0]].length);
    check('PLAT can\'t be picked yet: no class has its Golds', await dlg.locator('.qt-col', { hasText: /^PLAT$/ }).isDisabled());
    await dlg.locator('.qt-col', { hasText: /^S1$/ }).click();
    check('A camo at the top picks its column for the guns shown', await dlg.locator('.qt-cell.picked[data-key="sp1"]').count() === data.byType[data.types[0]].length);
    await page.mouse.move(5, 5);
    await page.screenshot({ path: path.join(outDir, 'quick-tick.png') });
    await dlg.locator('.qt-chip', { hasText: /^ALL$/ }).click();
    check('Picks stay when you change the filter', /10 camos picked on 9 weapons/.test(await dlg.locator('.qt-count').textContent()),
        await dlg.locator('.qt-count').textContent());
    await dlg.locator('.qt-tick').click();
    await page.waitForTimeout(200);
    s = (await saved()).camos.track;
    check('TICK saves every pick at once and closes', await page.locator('dialog.quick-tick').count() === 0
        && data.byType[data.types[0]].every(g => s[g]?.sp1) && s[G2]?.mil1 && s[G].gold && s[G].mil1);
    check('The gun page and message update', (await row('SMOKE').getAttribute('class')).includes('done')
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

    // Everything on every gun at once: Divergence fills in by itself
    await open({ camos: { track: {} }, ui: trackUi() });
    await page.click('.quick-tick-btn');
    check('A new save: HB and COMPLETIONIST are locked until what they need is picked', await page.locator('dialog.quick-tick .qt-col', { hasText: /^HB$/ }).isDisabled()
        && await page.locator('dialog.quick-tick [data-qt="band:COMPLETIONIST"]').isDisabled());
    await page.locator('dialog.quick-tick .qt-all').click();
    check(`PICK ALL SHOWN with every weapon picks all of it in one go (${data.all.length * 14}), each camo's prerequisites included`,
        await page.locator('dialog.quick-tick .qt-cell.picked').count() === data.all.length * 14);
    await page.locator('dialog.quick-tick .qt-tick').click();
    await page.waitForTimeout(200);
    s = (await saved()).camos.track;
    check('…and TICK saves all of it', data.all.every(g => Object.keys(s[g] || {}).length === 14));
    check(`Harmonic Break on all ${data.all.length} guns: Divergence fills in on this gun`, (await row('DIVERGENCE').getAttribute('class')).includes('done'));

    // ---------------------------------------------------------------
    // ---------------------------------------------------------------
    console.log('\n2b. Picking many faster (all boxes, group bands, classes, Military in order, SELECT sections)');
    const ALL14 = { mil1: true, mil2: true, mil3: true, mil4: true, mil5: true, mil6: true, mil7: true, mil8: true, sp1: true, sp2: true, sp3: true, gold: true, platinum: true, harmonic: true };
    const G3 = data.all[2];
    const AR = data.byType[data.types[0]];
    await open({ camos: { track: { [G]: { mil1: true, gold: true }, [G3]: ALL14 } }, ui: trackUi() });
    await page.click('.quick-tick-btn');
    const q = page.locator('dialog.quick-tick');
    const picks = () => q.locator('.qt-cell.picked').count();
    const pickedKeys = (gun) => q.locator(`tr[data-gun="${gun}"] .qt-cell.picked`).evaluateAll(ns => ns.map(n => n.dataset.key));
    const qcell = (gun, key) => q.locator(`tr[data-gun="${gun}"] .qt-cell[data-key="${key}"]`);
    const stateOf = (sel) => q.locator(sel).getAttribute('class');
    check('Group bands across the top: MILITARY, SPECIAL, COMPLETIONIST', (await q.locator('.qt-band').allTextContents()).join(',') === 'MILITARY,SPECIAL,COMPLETIONIST');
    check('Every camo column, class and gun name has a ☐ box', await q.locator('.qt-col .qt-box').count() === 14
        && await q.locator('.qt-class .qt-box').count() === data.types.length && await q.locator('.qt-gun .qt-box').count() === data.all.length);
    check('A gun with every camo ticked: its box shows a faint ✓ and can\'t be pressed', await q.locator(`[data-qt="gun:${G3}"]`).isDisabled()
        && /done/.test(await stateOf(`[data-qt="gun:${G3}"]`)));
    check('"Military in order" is on by default', await q.locator('.qt-military-order').isChecked());
    await qcell(G2, 'mil5').click();
    check('Picking M5 also picks M1–M4', (await pickedKeys(G2)).join(',') === 'mil1,mil2,mil3,mil4,mil5');
    await qcell(G2, 'mil3').click();
    check('Unpicking M3 also unpicks M4–M5 (M1–M2 stay)', (await pickedKeys(G2)).join(',') === 'mil1,mil2');
    await qcell(G, 'mil4').click();
    check('Already-ticked Military camos are skipped (HAN 86 has M1: M2–M4 picked)', (await pickedKeys(G)).join(',') === 'mil2,mil3,mil4');
    check('Partly picked: the gun\'s box shows –', /\bsome\b/.test(await stateOf(`[data-qt="gun:${G2}"]`)) && (await q.locator(`[data-qt="gun:${G2}"] .qt-box`).textContent()) === '–');
    await q.locator('.qt-clear').click();
    await q.locator('.qt-military-order').uncheck();
    await qcell(G2, 'mil5').click();
    check('With it off, M5 is picked on its own, and the choice is saved', (await pickedKeys(G2)).join(',') === 'mil5' && (await saved()).ui.qtMilitaryInOrder === false);
    await q.locator('.qt-clear').click();
    await q.locator('.qt-military-order').check();

    await q.locator('[data-qt="band:SPECIAL"]').click();
    check(`The SPECIAL band picks S1–S3 on every gun shown (${(data.all.length - 1) * 3}, not the one already done)`, await picks() === (data.all.length - 1) * 3
        && /\ball\b/.test(await stateOf('[data-qt="band:SPECIAL"]')) && /\ball\b/.test(await stateOf('[data-qt="col:sp2"]')));
    check('…and the boxes of every class and gun show –', /\bsome\b/.test(await stateOf('[data-qt="class:0"]')) && /\bsome\b/.test(await stateOf(`[data-qt="gun:${G2}"]`)));
    await q.locator('[data-qt="band:SPECIAL"]').click();
    check('Tapping the band again unpicks them', await picks() === 0);
    await q.locator('.qt-chip', { hasText: data.types[0] }).click();
    await q.locator('[data-qt="band:MILITARY"]').click();
    const arMil = AR.reduce((n, g) => n + ['mil1', 'mil2', 'mil3', 'mil4', 'mil5', 'mil6', 'mil7', 'mil8'].filter(k => !(g === G ? ['mil1'] : g === G3 ? Object.keys(ALL14) : []).includes(k)).length, 0);
    check(`Class filter + MILITARY band = Military on every ${data.types[0]} (${arMil})`, await picks() === arMil);
    await q.locator('.qt-clear').click();
    await q.locator('.qt-chip', { hasText: /^ALL$/ }).click();
    await q.locator('[data-qt="class:1"]').click();
    const smgs = data.byType[data.types[1]];
    check(`A class heading picks every camo it can on every gun in it (${data.types[1]}: ${smgs.length * 13}, Gold and Platinum included; Harmonic Break is locked)`, await picks() === smgs.length * 13
        && (await stateOf('tr[data-gun="' + smgs[0] + '"] .qt-cell[data-key="harmonic"]')).includes('locked')
        && /\ball\b/.test(await stateOf('[data-qt="class:1"]')));
    await q.locator('[data-qt="class:1"]').click();
    check('…and tapping it again unpicks the class', await picks() === 0);
    await q.locator('.qt-scroll').evaluate(n => { n.scrollTop = 900; });
    const pin = await q.evaluate(d => {
        const top = d.querySelector('.qt-scroll').getBoundingClientRect().top;
        const band = d.querySelector('.qt-bandrow th:nth-child(2)').getBoundingClientRect();
        const col = d.querySelector('.qt-colrow th:nth-child(2)').getBoundingClientRect();
        return { band: Math.round(band.top - top), gap: Math.round(col.top - band.bottom) };
    });
    check('Scrolling down: the band row and the camo row stay pinned, one under the other', pin.band <= 2 && Math.abs(pin.gap) <= 1, JSON.stringify(pin));
    await q.locator('.qt-scroll').evaluate(n => { n.scrollTop = 0; });
    // Locked boxes: what a gun's picks open
    check('A locked box shows a padlock, can\'t be pressed, and says why', await qcell(G2, 'gold').isDisabled() && (await stateOf(`tr[data-gun="${G2}"] .qt-cell[data-key="gold"]`)).includes('locked')
        && /GOLD \(LOCKED · 0\/8 Military \+ 0\/3 Special done\)/.test(await qcell(G2, 'gold').getAttribute('title')), await qcell(G2, 'gold').getAttribute('title'));
    await qcell(G2, 'mil8').click();
    for (const k of ['sp1', 'sp2']) await qcell(G2, k).click();
    check('10 of 11 picked: Gold is still locked', await qcell(G2, 'gold').isDisabled() && /8\/8 Military \+ 2\/3 Special/.test(await qcell(G2, 'gold').getAttribute('title')));
    await qcell(G2, 'sp3').click();
    check('The 11th pick opens Gold', await qcell(G2, 'gold').isEnabled());
    await qcell(G2, 'gold').click();
    await qcell(G2, 'sp3').click();
    check('Unpicking one of them drops that Gold', !(await pickedKeys(G2)).includes('gold') && (await pickedKeys(G2)).length === 10);
    await page.mouse.move(5, 5);
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(outDir, 'quick-tick-locked.png') });
    await q.locator('.qt-clear').click();
    for (const b of ['MILITARY', 'SPECIAL', 'COMPLETIONIST']) await q.locator(`[data-qt="band:${b}"]`).click();
    check(`MILITARY, then SPECIAL, then COMPLETIONIST picks everything (${(data.all.length - 1) * 14 - 2})`, await picks() === (data.all.length - 1) * 14 - 2, String(await picks()));
    await qcell(G2, 'sp3').click();
    check('Unpicking one Special takes that gun\'s Gold, Platinum and Harmonic Break with it', (await pickedKeys(G2)).join() === 'mil1,mil2,mil3,mil4,mil5,mil6,mil7,mil8,sp1,sp2', (await pickedKeys(G2)).join());
    await page.mouse.move(5, 5);
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(outDir, 'quick-tick-groups.png') });
    await q.locator('.qt-tick').click();
    await page.waitForTimeout(200);
    s = (await saved()).camos.track;
    check('TICK saves the group picks (everything, but no third Special or anything after it on the M4)', data.all.every(g => s[g]?.mil8)
        && ['gold', 'platinum', 'harmonic', 'sp3'].every(k => data.all.filter(g => !s[g][k]).join() === G2));

    // Prestige tab: no Military, so no bands and no Military option
    await open({ camos: {}, ui: { mode: 'prestige', view: 'detail', gun: G } });
    await page.click('.quick-tick-btn');
    check('Prestige tab: no group bands or Military option, the ☐ boxes still work', await page.locator('dialog.quick-tick .qt-band').count() === 0
        && await page.locator('.qt-military-order').count() === 0 && await page.locator('dialog.quick-tick .qt-col .qt-box').count() === 4);
    await page.keyboard.press('Escape');

    // SELECT on a gun page: PICK ALL on each section heading
    await open({ camos: { track: { [G]: { mil1: true, gold: true } } }, ui: trackUi() });
    check('No PICK ALL on the headings until SELECT is on', await page.locator('.section-pick').count() === 0);
    await page.click('.select-btn');
    const sp = (sec) => page.locator(`.section-pick[data-section="${sec}"]`);
    check('SELECT: the MILITARY and SPECIAL headings get PICK ALL; COMPLETIONIST doesn\'t (what\'s left of it is locked)', (await sp('MILITARY').textContent()) === 'PICK ALL 7'
        && (await sp('SPECIAL').textContent()) === 'PICK ALL 3' && await sp('COMPLETIONIST').count() === 0);
    await sp('MILITARY').click();
    check('PICK ALL picks the whole section and turns into UNPICK ALL', /7 camos picked/.test(await barText()) && /UNPICK ALL/.test(await sp('MILITARY').textContent()));
    await row('SMOKE').click();
    check('Tapping one row updates its heading straight away (–)', /\bsome\b/.test(await sp('SPECIAL').getAttribute('class')) && (await sp('SPECIAL').locator('.qt-box').textContent()) === '–');
    await sp('MILITARY').click();
    check('UNPICK ALL drops just that section', /1 camo picked/.test(await barText()));
    await page.click('.select-tick');
    await page.waitForTimeout(150);
    s = (await saved()).camos.track[G];
    check('TICK saves it (Smoke)', s.sp1 && !s.platinum && !s.mil2);
    await open({ camos: { track: {} }, ui: trackUi() });
    await page.click('.select-btn');
    await sp('MILITARY').click();
    check('Military picked: Gold still needs the Specials', await sp('COMPLETIONIST').count() === 0);
    await sp('SPECIAL').click();
    check('Military and Special picked: COMPLETIONIST offers Gold', (await sp('COMPLETIONIST').textContent()) === 'PICK ALL 1');
    await sp('COMPLETIONIST').click();
    await page.click('.select-tick');
    await page.waitForTimeout(150);
    check('TICK saves the 11 and their Gold together', Object.keys((await saved()).camos.track[G]).length === 12 && (await saved()).camos.track[G].gold === true);

    // ---------------------------------------------------------------
    console.log('\n2c. QUICK TICK in reverse: UNTICK, and CLEAR');
    const SOME = { mil1: true, mil2: true, mil3: true, mil4: true, mil5: true, gold: true };
    await open({ camos: { track: { [G]: ALL14, [G2]: SOME } }, ui: trackUi() });
    await page.click('.quick-tick-btn');
    const u = page.locator('dialog.quick-tick');
    const ucell = (gun, key) => u.locator(`tr[data-gun="${gun}"] .qt-cell[data-key="${key}"]`);
    const upicked = (gun) => u.locator(`tr[data-gun="${gun}"] .qt-cell.picked`).evaluateAll(ns => ns.map(n => n.dataset.key));
    const ucount = () => u.locator('.qt-count').textContent();
    const upicks = () => u.locator('.qt-cell.picked').count();
    check('QUICK TICK opens on TICK, with a TICK / UNTICK switch', (await u.locator('.qt-mode-tick').getAttribute('aria-pressed')) === 'true'
        && (await u.locator('.qt-mode-untick').getAttribute('aria-pressed')) === 'false' && !(await u.getAttribute('class')).includes('untick'));
    await ucell(data.all[3], 'mil1').click();
    await u.locator('.qt-mode-untick').click();
    check('Switching to UNTICK drops the TICK picks; the button reads UNTICK', /Nothing picked yet/.test(await ucount())
        && (await u.locator('.qt-tick').textContent()) === 'UNTICK' && await u.locator('.qt-tick').isDisabled() && (await u.getAttribute('class')).includes('untick'));
    check('UNTICK: ticked boxes can be picked, boxes not ticked can\'t', await ucell(G2, 'gold').isEnabled() && (await ucell(G2, 'gold').getAttribute('class')).includes('ticked')
        && await ucell(G2, 'mil6').isDisabled() && (await ucell(G2, 'mil6').getAttribute('class')).includes('off'));
    check('The help line and the Military option explain the reverse', /UNTICK takes them all off/.test(await u.locator('.qt-sub').textContent())
        && /picking M3 to untick also picks M4–M8/.test(await u.locator('.qt-option').textContent()));
    await ucell(G2, 'gold').click();
    check('Tapping a ticked box picks it to untick (✕); the footer counts', (await ucell(G2, 'gold').textContent()) === '✕'
        && /1 camo picked to untick on 1 weapon/.test(await ucount()) && (await u.locator('.qt-tick').textContent()) === 'UNTICK 1');
    await ucell(G2, 'gold').click();
    check('Tapping it again unpicks it', /Nothing picked yet/.test(await ucount()) && (await ucell(G2, 'gold').textContent()) === '✓');
    await ucell(G2, 'mil3').click();
    check('Military in order, reversed: picking M3 to untick also picks M4–M5 (M1–M2 stay)', (await upicked(G2)).join(',') === 'mil3,mil4,mil5');
    await ucell(G2, 'mil4').click();
    check('…unpicking M4 also unpicks M3 (you keep M4, so you keep M1–M3)', (await upicked(G2)).join(',') === 'mil5');
    await u.locator('.qt-clear').click();
    await u.locator(`[data-qt="gun:${G}"]`).click();
    check('A gun\'s name picks its whole row to untick (all 14)', (await upicked(G)).length === 14 && /\ball\b/.test(await u.locator(`[data-qt="gun:${G}"]`).getAttribute('class')));
    await u.locator(`[data-qt="gun:${G}"]`).click();
    check('…and tapping it again unpicks the row', await upicks() === 0);
    await u.locator('[data-qt="col:mil1"]').click();
    check('A camo at the top picks it on every gun that has it ticked, plus the Military above it (M1–M8 + M1–M5 = 13)', await upicks() === 13
        && (await upicked(G2)).join(',') === 'mil1,mil2,mil3,mil4,mil5');
    await u.locator('.qt-clear').click();
    await u.locator('.qt-military-order').uncheck();
    await u.locator('[data-qt="col:mil1"]').click();
    check('…with Military in order off, just M1 on both guns (2)', await upicks() === 2);
    await u.locator('.qt-clear').click();
    await u.locator('.qt-military-order').check();
    await u.locator('[data-qt="band:COMPLETIONIST"]').click();
    check('A group band picks that group\'s ticked camos (Gold/Plat/HB on one gun, Gold on the other: 4)', await upicks() === 4);
    check('A class with nothing ticked can\'t be pressed, and its box is empty', await u.locator('[data-qt="class:1"]').isDisabled()
        && (await u.locator('[data-qt="class:1"] .qt-box').textContent()) === '');
    // CLEAR with some picked
    check('CLEAR is ready as soon as something is picked', await u.locator('.qt-clear').isEnabled());
    await u.locator('.qt-clear').click();
    check('CLEAR with some picked drops them all', await upicks() === 0 && await u.locator('.qt-clear').isDisabled() && /Nothing picked yet/.test(await ucount()));
    // CLEAR with everything picked
    await u.locator('[data-qt="class:0"]').click();
    check('A class heading picks everything ticked in it (14 + 6 = 20)', await upicks() === 20 && /\ball\b/.test(await u.locator('[data-qt="class:0"]').getAttribute('class')));
    await u.locator('.qt-clear').click();
    check('CLEAR with everything picked drops them all too', await upicks() === 0 && /\bnone\b/.test(await u.locator('[data-qt="class:0"]').getAttribute('class')));
    // CLEAR works the same in TICK mode, with everything picked
    await u.locator('.qt-mode-tick').click();
    for (const g of ['MILITARY', 'SPECIAL', 'COMPLETIONIST']) await u.locator(`[data-qt="band:${g}"]`).click();
    const allOpen = await upicks();
    await u.locator('.qt-clear').click();
    check(`TICK mode: CLEAR with every open camo picked (${allOpen}) drops them all`, allOpen > 100 && await upicks() === 0);
    // UNTICK saves
    await u.locator('.qt-mode-untick').click();
    await u.locator('[data-qt="band:COMPLETIONIST"]').click();
    await ucell(G2, 'mil5').click();
    await page.mouse.move(5, 5);
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(outDir, 'quick-tick-untick.png') });
    await u.locator('.qt-tick').click();
    await page.waitForTimeout(200);
    s = (await saved()).camos.track;
    check('UNTICK 5 takes them all off at once and closes', await page.locator('dialog.quick-tick').count() === 0
        && !s[G].gold && !s[G].platinum && !s[G].harmonic && s[G].mil1 && s[G].sp3
        && !s[G2].gold && !s[G2].mil5 && s[G2].mil4 && s[G2].mil1);
    const utoast = await page.locator('.toast').first().textContent();
    check('A message says what was unticked', /✕ 5 CAMOS UNTICKED/.test(utoast) && /on 2 weapons/.test(utoast), utoast);
    check('The gun page updates (Gold no longer ticked)', !(await row('GOLD').getAttribute('class')).includes('done'));
    await page.click('.quick-tick-btn');
    check('QUICK TICK opens on TICK again next time', (await page.locator('dialog.quick-tick .qt-mode-tick').getAttribute('aria-pressed')) === 'true');
    await page.locator('dialog.quick-tick .qt-mode-untick').click();
    await page.locator('dialog.quick-tick [data-qt="class:0"]').click();
    await page.locator('dialog.quick-tick .qt-tick').click();
    await page.waitForTimeout(200);
    s = (await saved()).camos.track;
    check('Untick everything in one go: nothing ticked is left', Object.keys(s[G] || {}).length === 0 && Object.keys(s[G2] || {}).length === 0);
    await page.click('.quick-tick-btn');
    await page.locator('dialog.quick-tick .qt-mode-untick').click();
    check('With nothing ticked, UNTICK has nothing to pick', await page.locator('dialog.quick-tick .qt-cell:not(:disabled)').count() === 0
        && await page.locator('dialog.quick-tick .qt-tick').isDisabled());
    await page.keyboard.press('Escape');
    // Divergence follows: untick one gun's Harmonic Break and its Divergence goes
    await open({ camos: { track: Object.fromEntries(data.all.map(g => [g, { harmonic: true }])) }, ui: trackUi() });
    check('(Harmonic Break on every gun: Divergence is on)', (await row('DIVERGENCE').getAttribute('class')).includes('done'));
    await page.click('.quick-tick-btn');
    await page.locator('dialog.quick-tick .qt-mode-untick').click();
    await page.locator(`dialog.quick-tick tr[data-gun="${G}"] .qt-cell[data-key="harmonic"]`).click();
    await page.locator('dialog.quick-tick .qt-tick').click();
    await page.waitForTimeout(200);
    check('Unticking this gun\'s Harmonic Break takes its Divergence off', !(await row('DIVERGENCE').getAttribute('class')).includes('done'));
    await page.click('.quick-tick-btn');
    await page.locator('dialog.quick-tick .qt-mode-untick').click();
    check('Divergence has no box to untick (it\'s automatic)', await page.locator('dialog.quick-tick .qt-cell[data-key="divergence"]').count() === 0);
    await page.keyboard.press('Escape');

    console.log('\n2d. QUICK TICK: drag to pick, PICK ALL SHOWN, UNDO');
    const SMG = data.byType[data.types[1]];
    await open({ camos: { track: { [AR[1]]: { sp2: true } } }, ui: trackUi() });
    await page.click('.quick-tick-btn');
    const qpicks = () => q.locator('.qt-cell.picked').evaluateAll(ns => ns.map(n => `${n.closest('tr').dataset.gun}:${n.dataset.key}`).sort().join());
    const block = (guns, keys) => guns.flatMap(g => keys.map(k => `${g}:${k}`)).sort().join();
    const mid = async (loc) => { const b = await loc.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const dragTo = async (...stops) => { // press on the first box, move over the rest (still held)
        await page.mouse.move(...await mid(stops[0]));
        await page.mouse.down();
        for (const stop of stops.slice(1)) await page.mouse.move(...await mid(stop), { steps: 4 });
    };
    const undoBtn = q.locator('.qt-undo'), allBtn = q.locator('.qt-all');
    check('UNDO starts off (nothing to undo); PICK ALL SHOWN is ready', await undoBtn.isDisabled() && await allBtn.isEnabled() && /PICK ALL SHOWN/.test(await allBtn.textContent()));
    check('The help line mentions dragging', /drag across boxes/.test(await q.locator('.qt-sub').textContent()));
    await dragTo(qcell(AR[0], 'sp1'), qcell(AR[2], 'gold'));
    const want = block(AR.slice(0, 3), ['sp1', 'sp2', 'sp3']).split(',').filter(x => x !== `${AR[1]}:sp2`).join();
    check('Dragging from S1 to GOLD over 3 guns picks the block while you drag (8: the ticked one and the locked Golds are skipped)', (await qpicks()) === want
        && /8 camos picked on 3 weapons/.test(await q.locator('.qt-count').textContent()), await qpicks());
    await page.screenshot({ path: path.join(outDir, 'quick-tick-drag.png') });
    await page.mouse.move(...await mid(qcell(AR[1], 'sp1')), { steps: 4 });
    check('Dragging back shrinks the block', (await qpicks()) === block(AR.slice(0, 2), ['sp1']), await qpicks());
    await page.mouse.up();
    check('Letting go keeps it (no stray click on the last box)', (await qpicks()) === block(AR.slice(0, 2), ['sp1']));
    await qcell(AR[4], 'sp3').click();
    check('A plain click still works right after a drag', (await qpicks()).includes(`${AR[4]}:sp3`));
    await qcell(AR[4], 'sp3').click();
    await dragTo(qcell(AR[0], 'sp1'), qcell(AR[1], 'gold'));
    await page.mouse.up();
    check('Starting on a picked box, the drag unpicks', (await qpicks()) === '', await qpicks());
    await dragTo(qcell(AR[1], 'sp2'), qcell(AR[1], 'gold'));
    await page.mouse.up();
    check('You can start on a ticked box: it stays ticked, the rest get picked', (await qpicks()) === block([AR[1]], ['sp3']), await qpicks());
    await q.locator('.qt-clear').click();
    await dragTo(qcell(AR[3], 'mil1'), qcell(AR[3], 'platinum'));
    await page.mouse.up();
    check('Dragging along a whole row picks its Gold too (its 11 are in the drag), not the locked Platinum', (await qpicks()).split(',').length === 12 && (await qpicks()).includes(`${AR[3]}:gold`)
        && !(await qpicks()).includes('platinum'), await qpicks());
    await q.locator('.qt-clear').click();
    await dragTo(qcell(AR[0], 'mil3'), qcell(AR[1], 'mil3'));
    await page.mouse.up();
    check('Military in order works on a drag: M3 on two guns picks M1–M3 on both', (await qpicks()) === block(AR.slice(0, 2), ['mil1', 'mil2', 'mil3']), await qpicks());
    const before = await qpicks();
    await dragTo(qcell(AR[0], 'sp1'), qcell(AR[3], 'sp3'));
    await page.keyboard.press('Escape');
    check('Esc while dragging drops the drag, not the dialog or the other picks', await q.isVisible() && (await qpicks()) === before);
    await page.mouse.up();
    check('…and letting go after Esc changes nothing', (await qpicks()) === before);
    await q.locator('.qt-clear').click();
    await dragTo(qcell(AR[AR.length - 1], 'sp3'), qcell(SMG[0], 'sp3'));
    await page.mouse.up();
    check('A drag carries on over a class heading', (await qpicks()) === block([AR[AR.length - 1], SMG[0]], ['sp3']), await qpicks());
    await q.locator('.qt-clear').click();
    await dragTo(qcell(AR[0], 'sp1'), qcell(AR[1], 'sp1'));
    const sb = await q.locator('.qt-scroll').boundingBox();
    await page.mouse.move((await mid(qcell(AR[1], 'sp1')))[0], sb.y + sb.height + 30, { steps: 3 });
    await page.waitForFunction(() => { const n = document.querySelector('.qt-scroll'); return n.scrollTop + n.clientHeight >= n.scrollHeight - 1; }, null, { timeout: 8000 });
    await page.mouse.up();
    check(`Held below the grid, it scrolls along and picks to the last gun (${data.all.length})`, (await qpicks()) === block(data.all, ['sp1']), `${(await qpicks()).split(',').length}`);
    await undoBtn.click();
    check('UNDO takes back the whole drag', (await qpicks()) === '');

    // PICK ALL SHOWN
    await q.locator('.qt-chip', { hasText: new RegExp(`^${data.types[0]}$`) }).click();
    await allBtn.click();
    const everyAr = AR.length * 13 - 1; // Harmonic Break is locked (needs 33 Platinums)
    check(`PICK ALL SHOWN with the ${data.types[0]} filter picks every box it can in that class (${everyAr})`, (await qpicks()).split(',').length === everyAr
        && new RegExp(`^${everyAr} camos picked on ${AR.length} weapons`).test(await q.locator('.qt-count').textContent()), await q.locator('.qt-count').textContent());
    check('…and it now reads UNPICK ALL SHOWN', /UNPICK ALL SHOWN/.test(await allBtn.textContent()) && (await allBtn.locator('.qt-box').textContent()) === '✓');
    await page.mouse.move(5, 5);
    await page.screenshot({ path: path.join(outDir, 'quick-tick-all.png') });
    await q.locator('.qt-chip', { hasText: new RegExp(`^${data.types[1]}$`) }).click();
    check('Another class: nothing of it is picked yet, the first class keeps its picks', /^\W*PICK ALL SHOWN/.test(await allBtn.textContent())
        && new RegExp(`^${everyAr} camos`).test(await q.locator('.qt-count').textContent()));
    await q.locator('.qt-chip', { hasText: new RegExp(`^${data.types[0]}$`) }).click();
    await allBtn.click();
    check('UNPICK ALL SHOWN unpicks them', (await qpicks()) === '');

    // UNDO, step by step
    await q.locator('.qt-chip', { hasText: /^ALL$/ }).click();
    await page.keyboard.press('Control+z');
    check('Ctrl+Z undoes too (UNPICK ALL comes back)', (await qpicks()).split(',').length === everyAr);
    await q.locator('.qt-clear').click();
    await undoBtn.click();
    check('UNDO brings back what CLEAR dropped', (await qpicks()).split(',').length === everyAr);
    await q.locator('.qt-mode-untick').click();
    check('(Switching to UNTICK drops the picks)', (await qpicks()) === '');
    await qcell(AR[1], 'sp2').click();
    await undoBtn.click();
    await undoBtn.click();
    check('UNDO past the switch goes back to TICK with the picks', (await q.locator('.qt-mode-tick').getAttribute('aria-pressed')) === 'true'
        && !(await q.getAttribute('class')).includes('untick') && (await qpicks()).split(',').length === everyAr);
    for (let i = 0; i < 60 && await undoBtn.isEnabled(); i++) await undoBtn.click();
    check('UNDO all the way back: nothing picked, the button turns off', (await qpicks()) === '' && await undoBtn.isDisabled());
    check('Nothing was saved by any of it', JSON.stringify((await saved()).camos.track) === JSON.stringify({ [AR[1]]: { sp2: true } }));
    await dragTo(qcell(AR[2], 'sp1'), qcell(AR[3], 'sp2'));
    await page.mouse.up();
    await q.locator('.qt-tick').click();
    await page.waitForTimeout(200);
    s = (await saved()).camos.track;
    check('TICK 4 saves a dragged block', [AR[2], AR[3]].every(g => Object.keys(s[g] || {}).sort().join() === 'sp1,sp2') && Object.keys(s).length === 3, JSON.stringify(s));
    await page.click('.quick-tick-btn');
    check('A new QUICK TICK starts with nothing to undo', await undoBtn.isDisabled());
    await q.locator('.qt-mode-untick').click();
    await dragTo(qcell(AR[1], 'sp1'), qcell(AR[3], 'sp3'));
    await page.mouse.up();
    check('UNTICK mode: a drag picks only the ticked camos (5)', (await qpicks()) === [`${AR[1]}:sp2`, ...block(AR.slice(2, 4), ['sp1', 'sp2']).split(',')].sort().join(), await qpicks());
    await page.keyboard.press('Escape');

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
    const footFits = await page.locator('.qt-foot button').evaluateAll(bs => bs.every(b => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }));
    check('Phone: every footer button fits', footFits);
    await page.keyboard.press('Escape');

    // Real touch events: a swipe scrolls, hold then drag picks
    const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const tp = await phone.newPage();
    tp.on('pageerror', e => errors.push(e.message));
    await tp.goto(url);
    await tp.evaluate(([KEY, seed]) => localStorage.setItem(KEY, JSON.stringify(seed)), [KEY, { ui: trackUi() }]);
    await tp.reload();
    await tp.locator('.quick-tick-btn').tap();
    const cdp = await phone.newCDPSession(tp);
    const touch = (type, pt) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pt ? [{ x: pt[0], y: pt[1] }] : [] });
    const tcell = (gun, key) => tp.locator(`dialog.quick-tick tr[data-gun="${gun}"] .qt-cell[data-key="${key}"]`);
    const tpicks = () => tp.locator('.qt-cell.picked').evaluateAll(ns => ns.map(n => `${n.closest('tr').dataset.gun}:${n.dataset.key}`).sort().join());
    const glide = async (a, b) => { for (let i = 1; i <= 8; i++) { await touch('touchMove', [a[0] + (b[0] - a[0]) * i / 8, a[1] + (b[1] - a[1]) * i / 8]); await tp.waitForTimeout(16); } };
    const scrollTop = () => tp.locator('.qt-scroll').evaluate(n => n.scrollTop);
    await tp.locator('.qt-military-order').uncheck();
    const from = await mid(tcell(AR[5], 'mil2')), up = await mid(tcell(AR[1], 'mil2'));
    await touch('touchStart', from);
    await glide(from, up);
    await touch('touchEnd');
    await tp.waitForTimeout(400);
    check('Touch: a plain swipe scrolls the grid and picks nothing', await scrollTop() > 40 && (await tpicks()) === '', `${await scrollTop()} ${await tpicks()}`);
    await tp.locator('.qt-scroll').evaluate(n => { n.scrollTop = 0; });
    await tp.waitForTimeout(100);
    const a = await mid(tcell(AR[1], 'mil1')), z = await mid(tcell(AR[3], 'mil3'));
    await touch('touchStart', a);
    await tp.waitForTimeout(450);
    check('Touch: holding a box picks it and starts the drag', (await tpicks()) === `${AR[1]}:mil1`, await tpicks());
    await glide(a, z);
    check('Touch: dragging on picks the block, and the grid doesn\'t scroll away', (await tpicks()) === block(AR.slice(1, 4), ['mil1', 'mil2', 'mil3']) && await scrollTop() === 0, `${await scrollTop()} ${await tpicks()}`);
    await tp.screenshot({ path: path.join(outDir, 'quick-tick-touch.png') });
    await touch('touchEnd');
    await tp.waitForTimeout(500);
    check('Touch: lifting the finger keeps the block', (await tpicks()) === block(AR.slice(1, 4), ['mil1', 'mil2', 'mil3']));
    await tcell(AR[0], 'mil1').tap();
    check('Touch: a tap still picks one box', (await tpicks()).split(',').length === 10);
    await phone.close();

    console.log('\nJS errors on the page: ' + (errors.length ? '\n  ' + errors.join('\n  ') : 'none'));
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
