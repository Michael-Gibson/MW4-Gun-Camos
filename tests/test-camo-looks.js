// Headless browser test: CAMO LOOKS: an earned Completionist camo (Camo Track) or Mastery camo
// (MASTERY tab) shows a look-alike of the camo as its box's background; unearned ones don't;
// animated camos move (and stop when the system asks for reduced motion).
// usage: npm test (all suites) or: node tests/test-camo-looks.js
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
        all: Object.values(window.MW4_TRACKER_DATA.weaponsByType).flat(),
        mastery: window.MW4_TRACKER_DATA.masteryModes.map(m => ({ id: m.id, camos: m.camos.map(c => c.id) }))
    }));
    const open = async (seed) => {
        await page.evaluate(([KEY, seed]) => localStorage.setItem(KEY, JSON.stringify(seed)), [KEY, seed]);
        await page.reload();
        await page.waitForTimeout(250);
    };
    const row = (name) => page.locator('.camo-row', { has: page.locator('.camo-name', { hasText: new RegExp(`^${name}$`) }) });
    const look = (loc, pseudo = '::before') => loc.evaluate((n, pseudo) => {
        const c = getComputedStyle(n, pseudo);
        return { img: c.backgroundImage, anim: c.animationName, edge: getComputedStyle(n).borderTopColor };
    }, pseudo);

    // ---------------------------------------------------------------
    console.log('\n1. Camo Track: Completionist camos');
    const M4 = data.all[0];
    const full = { mil1: true, mil2: true, mil3: true, mil4: true, mil5: true, mil6: true, mil7: true, mil8: true, sp1: true, sp2: true, sp3: true, gold: true, platinum: true, harmonic: true };
    const others = Object.fromEntries(data.all.slice(1, 33).map(g => [g, { harmonic: true }]));
    await open({ camos: { track: { [M4]: full, ...others } }, ui: { mode: 'track', view: 'detail', gun: M4, trackMode: 'mp' } });
    for (const [name, id] of [['GOLD', 'gold'], ['PLATINUM', 'platinum'], ['HARMONIC BREAK', 'harmonic'], ['DIVERGENCE', 'divergence']]) {
        const cls = await row(name).getAttribute('class');
        const l = await look(row(name));
        check(`${name} earned: its look (look-${id}) is the box's background`, cls.includes(`look-${id}`) && cls.includes('done') && /gradient/.test(l.img));
    }
    check('Gold and Platinum are still (not animated in game); Harmonic Break and Divergence move',
        (await look(row('GOLD'), '::after')).anim === 'none' && (await look(row('PLATINUM'), '::after')).anim === 'none'
        && (await look(row('HARMONIC BREAK'), '::after')).anim === 'camo-sheen' && (await look(row('DIVERGENCE'), '::before')).anim === 'camo-shift');
    check('Military camos get no camo look', !(await row('MILITARY 1').getAttribute('class')).includes('camo-look'));
    check('The camo names stay white over the pattern', (await row('GOLD').locator('.camo-name').evaluate(n => getComputedStyle(n).color)) === 'rgb(255, 255, 255)');
    const plat = (await look(row('PLATINUM'))).img;
    check('Platinum is polished silver with no dark band across it', /gradient/.test(plat) && !/rgb\(26, 26, 26\)/.test(plat));
    const harm = (await look(row('HARMONIC BREAK'))).img;
    check('Harmonic Break is shattered red metal (angular shards and bright break lines)', (harm.match(/linear-gradient/g) || []).length >= 14 && /rgb\(255, 106, 85\)/.test(harm));
    await row('HARMONIC BREAK').hover();
    await page.waitForTimeout(250);
    const hov = await look(row('HARMONIC BREAK'));
    check('Hovering a box keeps its look and border', /gradient/.test(hov.img) && hov.edge === 'rgb(255, 74, 61)');
    for (const tm of ['all', 'wz']) {
        await page.evaluate((tm) => { const s = JSON.parse(localStorage.getItem('mw4-tracker-v1')); s.ui.trackMode = tm; localStorage.setItem('mw4-tracker-v1', JSON.stringify(s)); }, tm);
        await page.reload(); await page.waitForTimeout(250);
        const n = await page.locator('.camo-row.camo-look.done').count();
        const inView = tm === 'all' ? await page.locator('.camo-mode-label').count() > 0 : await page.evaluate(() => JSON.parse(localStorage.getItem('mw4-tracker-v1')).ui.trackMode === 'wz');
        check(`${tm === 'all' ? 'ALL' : 'Warzone'} view: the 4 earned Completionist boxes show their looks too`, n === 4 && inView, `${n} ${inView}`);
    }
    await open({ camos: { track: { [M4]: full, ...others } }, ui: { mode: 'track', view: 'detail', gun: M4, trackMode: 'mp' } });
    await row('GOLD').scrollIntoViewIfNeeded();
    await page.mouse.move(5, 5);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(outDir, 'camo-looks-track.png') });

    await open({ camos: { track: { [M4]: { gold: true } } }, ui: { mode: 'track', view: 'detail', gun: M4, trackMode: 'mp' } });
    check('Not earned: no look (Platinum unticked, Divergence locked)', !/gradient/.test((await look(row('PLATINUM'))).img)
        && !(await row('DIVERGENCE').getAttribute('class')).includes('done') && !/gradient/.test((await look(row('DIVERGENCE'))).img)
        && /gradient/.test((await look(row('GOLD'))).img));
    await row('PLATINUM').locator('input').check();
    await page.waitForTimeout(100);
    check('Ticking Platinum shows its look straight away', /gradient/.test((await look(row('PLATINUM'))).img));
    await row('PLATINUM').locator('input').uncheck();
    await page.waitForTimeout(100);
    check('…and unticking takes it away', !/gradient/.test((await look(row('PLATINUM'))).img));

    // ---------------------------------------------------------------
    console.log('\n2. MASTERY tab: all 9 Mastery camos');
    const mastery = Object.fromEntries(data.mastery.flatMap(m => m.camos).map(id => [id, { done: true, progress: 0 }]));
    await open({ camos: { track: others }, mastery, ui: { mode: 'mastery', view: 'detail' } });
    const cards = page.locator('.mastery-card');
    const ids = data.mastery.flatMap(m => m.camos);
    const classes = await cards.evaluateAll(ns => ns.map(n => n.className));
    check(`All ${ids.length} earned Mastery cards show their own look`, ids.length === 9 && ids.every(id => classes.some(c => c.includes(`look-${id}`) && c.includes('done'))));
    const imgs = await cards.evaluateAll(ns => ns.map(n => getComputedStyle(n, '::before').backgroundImage));
    check('…each one different', new Set(imgs).size === 9 && imgs.every(i => /gradient/.test(i)));
    await page.mouse.move(5, 5);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(outDir, 'camo-looks-mastery.png'), fullPage: true });
    await open({ camos: { track: others }, mastery: { 'mercurial-drift': { done: false, progress: 10 } }, ui: { mode: 'mastery', view: 'detail' } });
    check('Not earned: no look on any Mastery card', await page.locator('.mastery-card.camo-look').count() === 0);

    // ---------------------------------------------------------------
    console.log('\n3. Reduced motion');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open({ camos: { track: { [M4]: full, ...others } }, ui: { mode: 'track', view: 'detail', gun: M4, trackMode: 'mp' } });
    check('With reduced motion asked for, nothing moves', (await look(row('HARMONIC BREAK'), '::after')).anim === 'none'
        && (await look(row('DIVERGENCE'), '::before')).anim === 'none');
    await page.emulateMedia({ reducedMotion: 'no-preference' });

    // ---------------------------------------------------------------
    console.log('\n4. Phone');
    await page.setViewportSize({ width: 390, height: 844 });
    await open({ camos: { track: { [M4]: full, ...others } }, ui: { mode: 'track', view: 'detail', gun: M4, trackMode: 'mp' } });
    check('No sideways page scroll', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await row('HARMONIC BREAK').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(outDir, 'camo-looks-phone.png') });

    console.log('\nJS errors on the page: ' + (errors.length ? '\n  ' + errors.join('\n  ') : 'none'));
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
