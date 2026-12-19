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
        && (await look(row('HARMONIC BREAK'), '::after')).anim === 'camo-sheen' && (await look(row('DIVERGENCE'), '::before')).anim === 'divergence-flow');
    const divFill = await look(row('DIVERGENCE'));
    const divBorder = await row('DIVERGENCE').evaluate(n => getComputedStyle(n).backgroundImage);
    check('Divergence: the whole box is the rainbow mirror, the same colours as its border (pink to cyan under silver diamonds)',
        ['rgb(255, 95, 162)', 'rgb(255, 242, 122)', 'rgb(95, 212, 255)', 'rgb(155, 123, 255)'].every(c => divFill.img.includes(c) && divBorder.includes(c))
        && (divFill.img.match(/linear-gradient/g) || []).length >= 4, divFill.img.slice(0, 120));
    check('Divergence: a lighter dark fade than the other looks, so the colours show across the box',
        /rgba\(6, 8, 7, 0\.55\)/.test((await look(row('DIVERGENCE'), '::after')).img) && /rgba\(6, 8, 7, 0\.78\)/.test((await look(row('GOLD'), '::after')).img));
    const badgeBg = await row('DIVERGENCE').locator('.camo-lock.open').evaluate(n => getComputedStyle(n).backgroundColor);
    check('Divergence: the EARNED badge has a dark backing over the rainbow', badgeBg === 'rgba(6, 8, 7, 0.78)', badgeBg);
    await row('DIVERGENCE').scrollIntoViewIfNeeded();
    await row('DIVERGENCE').screenshot({ path: path.join(outDir, 'looks-divergence-card.png') });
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

    const arGolds = await page.evaluate(() => Object.fromEntries(window.MW4_TRACKER_DATA.weaponsByType['ASSAULT RIFLES'].slice(1, 8).map(g => [g, { gold: true }]))); // opens Platinum
    await open({ camos: { track: { ...arGolds, [M4]: { gold: true } } }, ui: { mode: 'track', view: 'detail', gun: M4, trackMode: 'mp' } });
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
    console.log('\n1b. PRESTIGE tab: the four Pyroclast camos');
    const PYRO = [['PYROCLAST', 'pyroclast'], ['PYROCLAST TERMINUS', 'pyroclast-terminus'], ['PYROCLAST SCATTER', 'pyroclast-scatter'], ['PYROCLAST CASCADE', 'pyroclast-cascade']];
    const prestigeUi = { mode: 'prestige', view: 'detail', gun: M4 };
    await open({ camos: { prestige: { [M4]: { 0: true, 1: true, 2: true, 3: true } } }, ui: prestigeUi });
    for (const [name, id] of PYRO) {
        const l = await look(row(name));
        check(`${name} earned: its own picture is the box's background`, l.img.includes(`camo-swatches/${id}.svg`) && (await row(name).getAttribute('class')).includes('done'), l.img);
    }
    const pics = await page.evaluate(ids => Promise.all(ids.map(id => new Promise(res => {
        const im = new Image();
        im.onload = () => res(im.naturalWidth === 420);
        im.onerror = () => res(false);
        im.src = `camo-swatches/${id}.svg`;
    }))), PYRO.map(p => p[1]));
    check('All 4 pictures load', pics.every(Boolean), pics.join());
    const moves = [];
    for (const [name] of PYRO) moves.push(await row(name).evaluate(n => { const c = getComputedStyle(n, '::after'); return `${c.animationName} ${c.animationDuration}`; }));
    check('As in game: Pyroclast is still, Terminus moves, Scatter and Cascade move faster', /^none/.test(moves[0]) && moves[1] === 'camo-sheen 5s'
        && moves[2] === 'camo-sheen 2.6s' && moves[3] === 'camo-sheen 2.6s', moves.join());
    await page.mouse.move(5, 5);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(outDir, 'camo-looks-prestige.png') });
    await open({ camos: { prestige: { [M4]: { 0: true } } }, ui: prestigeUi });
    check('Not earned: no picture', /svg/.test((await look(row('PYROCLAST'))).img) && !/svg/.test((await look(row('PYROCLAST TERMINUS'))).img));
    await row('PYROCLAST TERMINUS').locator('input').check();
    await page.waitForTimeout(100);
    check('Ticking one shows it straight away', /pyroclast-terminus/.test((await look(row('PYROCLAST TERMINUS'))).img));

    // ---------------------------------------------------------------
    console.log('\n2. MASTERY tab: all 9 Mastery camos');
    const mastery = Object.fromEntries(data.mastery.flatMap(m => m.camos).map(id => [id, { done: true, progress: 0 }]));
    await open({ camos: { track: others }, mastery, ui: { mode: 'mastery', view: 'detail' } });
    const cards = page.locator('.mastery-card');
    const ids = data.mastery.flatMap(m => m.camos);
    const classes = await cards.evaluateAll(ns => ns.map(n => n.className));
    check(`All ${ids.length} earned Mastery cards show their own look`, ids.length === 9 && ids.every(id => classes.some(c => c.includes(`look-${id}`) && c.includes('done'))));
    const imgs = await cards.evaluateAll(ns => ns.map(n => getComputedStyle(n, '::before').backgroundImage));
    check('…each one different', new Set(imgs).size === 9);
    check('…each one is its real in-game swatch (camo-swatches/<id>.png), stretched behind the card',
        ids.every((id, i) => imgs[i].includes(`camo-swatches/${id}.png`)));
    const tiles = await cards.evaluateAll(ns => ns.map(n => {
        const s = n.querySelector('.mastery-swatch');
        const r = s && s.getBoundingClientRect();
        const card = n.getBoundingClientRect();
        return s ? { img: getComputedStyle(s).backgroundImage, w: r.width, h: r.height, right: Math.round(card.right - r.right), cardH: card.height } : null;
    }));
    check('…and the sharp tile sits on the right of every card, as tall as the card and square',
        tiles.every((t, i) => t && t.img.includes(`camo-swatches/${ids[i]}.png`) && t.h > 100 && Math.abs(t.w - t.h) < 2 && t.right <= 2 && t.h >= t.cardH - 4));
    const filters = await cards.evaluateAll(ns => ns.map(n => getComputedStyle(n, '::before').filter));
    check('…with no blur on the copy behind the card (owner asked for sharper, 16 Dec)', filters.every(f => !/blur/.test(f)));
    const loaded = await page.evaluate(list => Promise.all(list.map(id => new Promise(res => {
        const im = new Image();
        im.onload = () => res(im.naturalWidth === 124 && im.naturalHeight === 124);
        im.onerror = () => res(false);
        im.src = `camo-swatches/${id}.png`;
    }))), ids);
    check('All 9 swatch pictures load (124 x 124)', loaded.every(Boolean));
    const mercurial = classes[ids.indexOf('mercurial-drift')];
    check('A real picture keeps the sheen but isn\'t colour-shifted', mercurial.includes('anim') && !mercurial.includes('shift') && mercurial.includes('has-swatch'));
    await page.mouse.move(5, 5);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(outDir, 'camo-looks-mastery.png'), fullPage: true });
    await open({ camos: { track: others }, mastery: { 'mercurial-drift': { done: false, progress: 10 } }, ui: { mode: 'mastery', view: 'detail' } });
    check('Not earned: no look on any Mastery card', await page.locator('.mastery-card.camo-look').count() === 0);
    check('…and no swatch shows', await page.locator('.mastery-swatch').evaluateAll(ns => ns.length === 9 && ns.every(n => getComputedStyle(n).display === 'none')));
    await page.locator('.mastery-card').first().screenshot({ path: path.join(outDir, 'camo-looks-mastery-unearned.png') });

    // ---------------------------------------------------------------
    console.log('\n2b. Camo-like tier colours: Harmonic Break red, Divergence rainbow mirror');
    const fullGuns = (n) => Object.fromEntries(data.all.slice(0, n).map(g => [g, { ...full }]));
    const item = (g) => page.locator('.gun-list-item', { hasText: g }).first();
    const css = (loc, pseudo) => loc.evaluate((n, pseudo) => { const c = getComputedStyle(n, pseudo || null); return { border: c.borderTopColor, left: c.borderLeftColor, bottom: c.borderBottomColor, img: c.backgroundImage, color: c.color, shadow: c.boxShadow }; }, pseudo);
    const PINK = /rgb\(255, 95, 162\)/, CYAN = /rgb\(95, 212, 255\)/;
    // 32 guns with Harmonic Break: Harmonic Break is their tier, Divergence not open yet
    await open({ camos: { track: fullGuns(32) }, ui: { mode: 'track', view: 'detail', gun: M4, trackMode: 'mp' } });
    let it = await css(item(M4));
    check('Harmonic Break guns: metallic red border (not teal)', (await item(M4).getAttribute('class')).includes('tier-harmonic') && it.border === 'rgb(255, 74, 61)' && it.left === 'rgb(255, 74, 61)');
    check('…with a dark red metal background and angular lines', /rgb\(106, 18, 26\)/.test(it.img) && (it.img.match(/linear-gradient/g) || []).length >= 4);
    const pill = await css(page.locator('.tier-pill.tiered'));
    check('The pill next to the gun name is red too', (await page.locator('.tier-pill').textContent()) === 'HARMONIC BREAK' && pill.border === 'rgb(255, 74, 61)');
    const swH = await css(page.locator('.legend-swatch.tier-harmonic'));
    const swD = await css(page.locator('.legend-swatch.tier-divergence'));
    check('The colour key: Harmonic Break red metal, Divergence a rainbow frame', /rgb\(212, 42, 52\)/.test(swH.img) && swD.border === 'rgba(0, 0, 0, 0)' && PINK.test(swD.img) && CYAN.test(swD.img));
    const sum = await css(page.locator('.gun-type-summary.tier-harmonic').first());
    check('A class where every gun has Harmonic Break: red header', sum.bottom === 'rgb(255, 74, 61)');
    const divName = await row('DIVERGENCE').locator('.camo-name').evaluate(n => { const c = getComputedStyle(n); return { color: c.color, img: c.backgroundImage, clip: c.backgroundClip || c.webkitBackgroundClip }; });
    check('Divergence not earned yet: its name is in rainbow letters', divName.color === 'rgba(0, 0, 0, 0)' && PINK.test(divName.img) && /text/.test(divName.clip));
    await page.mouse.move(5, 5);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(outDir, 'tier-colors-harmonic.png') });

    // 33 guns: Divergence opens, and every gun with Harmonic Break has it
    await open({ camos: { track: fullGuns(33) }, ui: { mode: 'track', view: 'detail', gun: M4, trackMode: 'mp' } });
    it = await css(item(M4));
    check('Divergence guns: a rainbow mirror border (pink to cyan), not purple', (await item(M4).getAttribute('class')).includes('tier-divergence')
        && it.border === 'rgba(0, 0, 0, 0)' && PINK.test(it.img) && CYAN.test(it.img));
    check('…a mirror-silver sheen inside and a two-colour glow', /rgb\(58, 65, 82\)/.test(it.img) && /rgba\(255, 95, 162/.test(it.shadow) && /rgba\(95, 212, 255/.test(it.shadow));
    check('…the selected gun\'s side bar is a rainbow too', PINK.test((await css(item(M4), '::before')).img));
    const pillD = await css(page.locator('.tier-pill.tiered'));
    check('The DIVERGENCE pill has a rainbow frame', (await page.locator('.tier-pill').textContent()) === 'DIVERGENCE' && pillD.border === 'rgba(0, 0, 0, 0)' && PINK.test(pillD.img));
    const sumD = await css(page.locator('.gun-type-summary.tier-divergence').first());
    check('A class where every gun has Divergence: a rainbow header line', sumD.bottom === 'rgba(0, 0, 0, 0)' && PINK.test(sumD.img));
    const fill = await page.locator('.gun-list-item.tier-divergence .gun-progress-fill').first().evaluate(n => getComputedStyle(n).backgroundImage);
    check('Its progress bar is a rainbow', PINK.test(fill));
    await row('DIVERGENCE').scrollIntoViewIfNeeded();
    await page.mouse.move(5, 5);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(outDir, 'tier-colors-divergence.png') });
    await open({ camos: { track: fullGuns(33) }, ui: { mode: 'mastery', view: 'detail' } });
    const gate = await css(page.locator('.mastery-gate.ready'));
    check('MASTERY tab: the Divergence box gets the rainbow frame once 33 are in', gate.border === 'rgba(0, 0, 0, 0)' && PINK.test(gate.img));

    console.log('\n3. Reduced motion');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open({ camos: { track: { [M4]: full, ...others } }, ui: { mode: 'track', view: 'detail', gun: M4, trackMode: 'mp' } });
    check('With reduced motion asked for, nothing moves', (await look(row('HARMONIC BREAK'), '::after')).anim === 'none'
        && (await look(row('DIVERGENCE'), '::before')).anim === 'none');
    await open({ camos: { prestige: { [M4]: { 0: true, 1: true, 2: true, 3: true } } }, ui: prestigeUi });
    check('…nor on the Prestige tab', (await look(row('PYROCLAST CASCADE'), '::after')).anim === 'none');
    await page.emulateMedia({ reducedMotion: 'no-preference' });

    // ---------------------------------------------------------------
    console.log('\n4. Phone');
    await page.setViewportSize({ width: 390, height: 844 });
    await open({ camos: { track: { [M4]: full, ...others } }, ui: { mode: 'track', view: 'detail', gun: M4, trackMode: 'mp' } });
    check('No sideways page scroll', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await row('HARMONIC BREAK').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(outDir, 'camo-looks-phone.png') });
    await open({ camos: { prestige: { [M4]: { 0: true, 1: true, 2: true, 3: true } } }, ui: prestigeUi });
    await row('PYROCLAST SCATTER').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(outDir, 'camo-looks-prestige-phone.png') });
    await open({ camos: { track: others }, mastery, ui: { mode: 'mastery', view: 'detail' } });
    check('Phone MASTERY: no sideways scroll, and each swatch stays inside its card', await page.evaluate(() =>
        document.documentElement.scrollWidth <= document.documentElement.clientWidth
        && [...document.querySelectorAll('.mastery-card')].every(c => {
            const s = c.querySelector('.mastery-swatch').getBoundingClientRect(), r = c.getBoundingClientRect();
            return s.width > 0 && s.left >= r.left && s.right <= r.right + 1;
        })));
    await page.screenshot({ path: path.join(outDir, 'camo-looks-mastery-phone.png') });

    console.log('\nJS errors on the page: ' + (errors.length ? '\n  ' + errors.join('\n  ') : 'none'));
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
