// Headless browser test: WHAT'S NEXT (the NEXT tab): DO NOW (open challenges, ticking, UNDO),
// LEVEL UP (levels to go, guesses without a level, SET LEVEL), BIG UNLOCKS (class Golds, 33 Platinum,
// 33 Harmonic Break, Mastery), PRESTIGE, the class and mode filters, the sidebar and the phone layout.
// usage: npm test (all suites) or: node tests/test-whats-next.js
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

const t = (...keys) => Object.fromEntries(keys.map(k => [k, true]));
const mil = (n) => Array.from({ length: n }, (_, i) => `mil${i + 1}`);
const eleven = [...mil(8), 'sp1', 'sp2', 'sp3'];
const AR = ['HAN 86', 'M4', 'HYEON BURST', 'KASTOV 762', 'PATRIOT XMR', 'ODEN', 'AXION', 'CRONEN SQUALL', 'CRONEN OSPREY'];

(async () => {
    const browser = await chromium.launch({ channel: 'msedge', headless: true });
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(m.text()); });

    await page.goto(url);
    const open = async (seed) => {
        await page.evaluate(([KEY, seed]) => localStorage.setItem(KEY, JSON.stringify(seed)), [KEY, seed]);
        await page.reload();
        await page.waitForTimeout(200);
    };
    const saved = () => page.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)), KEY);
    const next = (track = {}, levels = {}, ui = {}, extra = {}) => ({
        camos: { track, prestige: extra.prestige || {} }, levels, mastery: extra.mastery || {},
        ui: { mode: 'next', view: 'detail', trackMode: 'mp', ...ui }
    });
    const card = (gun) => page.locator(`[data-list="ready"] .next-card[data-gun="${gun}"]`);
    const line = (gun, list = 'level') => page.locator(`[data-list="${list}"] .next-line[data-gun="${gun}"]`);
    const gate = (id) => page.locator(`.next-gate[data-gate="${id}"]`);
    const guns = (list) => page.locator(`[data-list="${list}"] > [data-gun]`).evaluateAll(ns => ns.map(n => n.dataset.gun));
    const nav = (id) => page.locator(`#nextNav [data-view="${id}"]`);
    const meta = (id) => nav(id).locator('.side-nav-meta').textContent();
    const h2 = () => page.locator('#rightPanel h2').textContent();
    const allGuns = await page.evaluate(() => Object.values(window.MW4_TRACKER_DATA.weaponsByType).flat());

    // ---------------------------------------------------------------
    console.log('\n1. A new save');
    await open({});
    await page.locator('#tabsContainer .toggle-button', { hasText: /^NEXT$/ }).click();
    check('NEXT is a tab of its own, without the weapon list or the colour key', await h2() === 'WHAT\'S NEXT' && await page.locator('.left-panel').isHidden()
        && await page.locator('#legend').isHidden() && await page.locator('#nextNav').isVisible());
    check('DO NOW says nothing is open yet', /No challenge is open yet/.test(await page.locator('#rightPanel').innerText()) && await meta('ready') === 'Nothing open');
    await nav('level').click();
    let want = await page.evaluate(() => {
        const w = Object.values(window.MW4_TRACKER_DATA.weapons).reduce((a, g) => Object.assign(a, g), {});
        return Object.fromEntries(Object.entries(w).map(([g, d]) => [g, Math.min(...d.track.filter(c => c.level).map(c => c.level)) - 1]));
    });
    let got = await page.locator('[data-list="level"] .next-line').evaluateAll(ns => ns.map(n => [n.dataset.gun, Number(n.querySelector('.next-left strong').textContent.replace(/\D/g, ''))]));
    check('LEVEL UP lists every weapon, with the levels from 1 to its first camo', got.length === allGuns.length && got.every(([g, n]) => want[g] === n),
        JSON.stringify(got.filter(([g, n]) => want[g] !== n)));
    check('…the fewest first', got.every(([, n], i) => !i || got[i - 1][1] <= n));
    check('…all marked ≤, as no level is set', await page.locator('.next-left.guess').count() === allGuns.length && /no level set/.test(await page.locator('.next-unset').textContent()));
    await nav('prestige').click();
    check('PRESTIGE is empty and says when weapons show', /Nothing yet/.test(await page.locator('#rightPanel').innerText()));

    // ---------------------------------------------------------------
    console.log('\n2. DO NOW');
    const track = {
        'M4': t(...eleven),                         // Gold is open
        'ODEN': t(...mil(8), 'sp1', 'sp2'),         // HOT ROD opens at 65, its ticks prove 59 or so
        'KRAIT P68': t(...mil(8), 'sp1'),           // prestiged: 2 Specials open
        'PPSH-41': t(...mil(5), 'sp1'),             // level 45
        'AXION': t(...eleven, 'gold'),              // Platinum locked: not enough AR Golds
        'FSS CARBON EDGE 1095': t(...eleven, 'gold'), // Platinum open: 1 melee Gold is enough
        'ZLR TALONHAWK': t(...eleven, 'gold', 'platinum') // Harmonic Break locked: 1/33
    };
    const levels = { 'KRAIT P68': { stage: 1, level: 12 }, 'PPSH-41': { stage: 0, level: 45 }, 'SIGNAL 50': { stage: 0, level: 51 } };
    await open(next(track, levels));
    check('Weapons closest to their next Completionist camo come first', (await guns('ready')).join() === 'FSS CARBON EDGE 1095,M4,KRAIT P68,PPSH-41,SIGNAL 50', (await guns('ready')).join());
    check('M4: "1 TO GOLD", with the Gold challenge for the mode', /1 TO GOLD/.test(await card('M4').innerText()) && /15 player kills in a single match/.test(await card('M4').innerText()));
    check('Melee: Platinum is open with one melee Gold', /1 TO PLATINUM/.test(await card('FSS CARBON EDGE 1095').innerText()));
    check('A Platinum or Harmonic Break that\'s still locked isn\'t listed', await card('AXION').count() === 0 && await card('ZLR TALONHAWK').count() === 0);
    check('A prestiged weapon has every Special open', await card('KRAIT P68').locator('.next-challenge').count() === 2);
    check('A Special past the level your ticks prove isn\'t listed', await card('ODEN').count() === 0);
    check('A weapon with a level: its open Specials, and what opens next', await card('PPSH-41').locator('.next-challenge[data-key="sp2"]').count() === 1
        && /Then: MILITARY 7 at level 51/.test(await card('PPSH-41').innerText()), await card('PPSH-41').innerText());
    check('Reached Military camos share one box', await card('SIGNAL 50').locator('.next-challenge').first().getAttribute('data-key') === 'mil1 mil2 mil3 mil4 mil5'
        && /MILITARY 1, 2, 3, 4, 5/.test(await card('SIGNAL 50').innerText()), await card('SIGNAL 50').innerText());
    check('The sidebar counts challenges and weapons', await meta('ready') === '6 challenges · 5 weapons', await meta('ready'));
    await page.screenshot({ path: path.join(outDir, 'whats-next.png') });

    await page.locator('.next-header .segment', { hasText: /^DMZ$/ }).click();
    check('DMZ shows the DMZ challenge (the Camo Track\'s own switch)', /100 enemy kills in a single DMZ match/.test(await card('M4').innerText()) && (await saved()).ui.trackMode === 'dmz');
    await page.locator('.next-header .segment', { hasText: /^ALL$/ }).click();
    check('ALL shows the three side by side', await card('M4').locator('.camo-mode-line').count() === 3);
    await page.locator('.next-header .segment', { hasText: /^MULTIPLAYER$/ }).click();

    await card('KRAIT P68').locator('[data-key="sp2"] input').click();
    check('Ticking a challenge saves it and takes it off the list', (await saved()).camos.track['KRAIT P68'].sp2 === true && await card('KRAIT P68').locator('.next-challenge').count() === 1
        && /2 TO GOLD/.test(await card('KRAIT P68').innerText()));
    check('The focus stays on that weapon\'s card', await page.evaluate(() => document.activeElement.closest('.next-card')?.dataset.gun) === 'KRAIT P68');
    await page.locator('.toast', { hasText: 'UNDO' }).click();
    check('UNDO on the message unticks it', !(await saved()).camos.track['KRAIT P68'].sp2 && await card('KRAIT P68').locator('.next-challenge').count() === 2);
    await card('SIGNAL 50').locator('.next-challenge input').first().click();
    check('The Military box ticks all five', Object.keys((await saved()).camos.track['SIGNAL 50']).sort().join() === mil(5).join()
        && /5 CAMOS TICKED/.test(await page.locator('.toast').first().innerText()));
    await card('M4').locator('input').click();
    check('M4 Gold: its card goes (Platinum is locked), and the class count goes up', await card('M4').count() === 0 && (await saved()).camos.track.M4.gold === true);
    await nav('gates').click();
    check('…2/8 Assault Rifle Golds in BIG UNLOCKS', /2\/8 GOLD/.test(await gate('gold-ASSAULT RIFLES').innerText()), await gate('gold-ASSAULT RIFLES').innerText());

    // ---------------------------------------------------------------
    console.log('\n3. LEVEL UP');
    await open(next(track, levels, { nextFilter: 'level' }));
    check('The weapon with a level and the fewest to go is first, exact', (await guns('level'))[0] === 'SIGNAL 50' && await line('SIGNAL 50').locator('.next-left').innerText() === '1 LEVEL'
        && await line('SIGNAL 50').locator('.next-left.guess').count() === 0);
    check('Two camos at the same level show together', /MILITARY 6 \+ RIPPLEWAVE at level 52/.test(await line('SIGNAL 50').innerText()), await line('SIGNAL 50').innerText());
    check('It shows the level now and what follows', /LV 45/.test(await line('PPSH-41').innerText()) && /6 LEVELS/.test(await line('PPSH-41').innerText()) && /Then MILITARY 8 at 57/.test(await line('PPSH-41').innerText()));
    check('No level set: ≤ from the highest level its ticks prove', /HOT ROD opens at level 65/.test(await line('ODEN').innerText()) && await line('ODEN').locator('.next-left.guess').count() === 1);
    check('Prestiged weapons and those with everything open aren\'t listed', await line('KRAIT P68').count() === 0 && await line('M4').count() === 0);
    check('The mode switch is only where challenges are', await page.locator('.next-header .segmented').count() === 0);
    await line('ODEN').locator('.next-set-level').click();
    await page.locator('.level-menu-input').fill('62');
    await page.locator('.level-menu-save').click();
    check('SET LEVEL works from here and the line turns exact', await line('ODEN').locator('.next-left').innerText() === '3 LEVELS' && (await saved()).levels.ODEN.level === 62 && await h2() === 'LEVEL UP');
    check('…with the focus back on its button', await page.evaluate(() => document.activeElement.dataset.gun) === 'ODEN');
    await page.locator('.next-unset .next-gun').click();
    check('QUICK TICK opens from the note', await page.locator('dialog[open]').count() === 1);
    await page.keyboard.press('Escape');
    await line('PPSH-41').locator('.next-gun').click();
    check('A weapon\'s name opens it on the Camo Track', await h2() === 'PPSH-41' && (await saved()).ui.mode === 'track' && await page.locator('#nextNav').isHidden());

    // ---------------------------------------------------------------
    console.log('\n4. BIG UNLOCKS');
    await open(next(track, levels, { nextFilter: 'gates' }));
    const gates = await page.evaluate(() => [...document.querySelectorAll('.next-gate')].map(n => n.dataset.gate));
    check('Every class short of Golds, then the 33 Platinum and 33 Harmonic Break', !gates.includes('gold-MELEE') && gates.filter(g => g.startsWith('gold-')).length === 8
        && gates.slice(-2).join() === 'platinumTotal,harmonicTotal', gates.join());
    check('It says the weapon needs its own Gold / Platinum too', /Opens Platinum on every Assault Rifle weapon that has its Gold\./.test(await gate('gold-ASSAULT RIFLES').innerText())
        && /Opens Harmonic Break on every weapon that has its Platinum\./.test(await gate('platinumTotal').innerText()));
    check('It names the closest weapons with the camos left', /Closest: M4 \(1 camo\), ODEN \(2 camos\)/.test((await gate('gold-ASSAULT RIFLES').innerText()).replace(/\s+/g, ' ')), await gate('gold-ASSAULT RIFLES').innerText());
    check('33 Platinum: one done; a weapon whose class is short of Golds says so', /1\/33 PLATINUM/.test(await gate('platinumTotal').innerText())
        && /FSS CARBON EDGE 1095 \(1 camo\), AXION \(1 camo, needs class Golds\)/.test((await gate('platinumTotal').innerText()).replace(/\s+/g, ' ')), await gate('platinumTotal').innerText());
    const full = Object.fromEntries(allGuns.slice(0, 33).map(g => [g, t(...eleven, 'gold', 'platinum', 'harmonic')]));
    await open(next(full, {}, { nextFilter: 'gates' }, { mastery: { 'mercurial-drift': { done: true, progress: 250 }, chiral: { done: false, progress: 700 } } }));
    check('With 33 Harmonic Breaks: the next Mastery camo in each mode, with your count', await gate('mastery-mp').locator('.next-gate-name').textContent() === 'POLYATOMIC REFORGED'
        && /700\/2,500/.test(await gate('mastery-dmz').innerText()) && await gate('harmonicTotal').count() === 0);
    await gate('mastery-mp').locator('.next-mastery').click();
    check('OPEN MASTERY goes there', await h2() === 'MASTERY');

    // ---------------------------------------------------------------
    console.log('\n5. PRESTIGE');
    await open(next(
        { 'M4': t(...eleven), 'HAN 86': t(...eleven), 'ODEN': t(...eleven), 'AXION': t(...eleven), 'VEL 46': t(...mil(8)) },
        { 'M4': { stage: 2, level: 132 }, 'HAN 86': { stage: 1, level: 30 }, 'AXION': { stage: 2, level: 200 } }, { nextFilter: 'prestige' },
        { prestige: { 'M4': t('0', '1'), 'HAN 86': t('0'), 'AXION': t('0', '1', '2') } }));
    check('Prestige Master levels first (fewest to go), then not prestiged, then Prestige 1', (await guns('prestige')).join() === 'M4,AXION,ODEN,HAN 86', (await guns('prestige')).join());
    check('M4: SCATTER, 18 levels to 150', /PYROCLAST SCATTER: Prestige Master level 150/.test(await line('M4', 'prestige').innerText()) && /18 LEVELS/.test(await line('M4', 'prestige').innerText()));
    check('The others say what to do', /PYROCLAST: prestige this weapon at max level/.test(await line('ODEN', 'prestige').innerText())
        && /PYROCLAST TERMINUS: reach max level again in Prestige 1/.test(await line('HAN 86', 'prestige').innerText()));
    await line('M4', 'prestige').locator('.next-gun').click();
    check('The name opens the Prestige tab', await h2() === 'M4' && (await saved()).ui.mode === 'prestige');

    // ---------------------------------------------------------------
    console.log('\n6. EVERYTHING, the class filter and the sidebar');
    await open(next(track, levels));
    check('EVERYTHING shows the closest 8 to level, and SHOW ALL for the rest', await page.locator('[data-list="level"] .next-line').count() === 8);
    check('…and 3 big unlocks, the account-wide one among them', await page.locator('.next-gate').count() === 3 && await gate('platinumTotal').count() === 1);
    await page.locator('.next-more[data-list="level"]').click();
    check('SHOW ALL opens that list', await h2() === 'LEVEL UP' && await page.locator('.next-line').count() > 8 && await nav('level').getAttribute('aria-current') === 'true');
    await page.locator('.next-class').selectOption('ASSAULT RIFLES');
    check('The class filter narrows the list', (await guns('level')).every(g => AR.includes(g)) && (await guns('level')).length > 0);
    await nav('gates').click();
    check('…and BIG UNLOCKS to that class', (await page.locator('.next-gate').count()) === 1 && await gate('gold-ASSAULT RIFLES').count() === 1);
    await page.reload();
    await page.waitForTimeout(200);
    check('The list and class are remembered', await h2() === 'BIG UNLOCKS' && await page.locator('.next-class').inputValue() === 'ASSAULT RIFLES');
    await page.locator('#nextNav .side-nav-toggle').click();
    check('« folds this sidebar only', (await saved()).ui.nextNavCollapsed === true && (await page.locator('#nextNav').boundingBox()).width < 70 && !(await saved()).ui.eventsNavCollapsed);
    await open(next({}, {}, { nextFilter: 'nonsense', nextClass: 'SWORDS' }));
    check('Odd saved filters fall back to everything', await h2() === 'WHAT\'S NEXT' && await page.locator('.next-class').inputValue() === 'all');
    await open(next(Object.fromEntries(allGuns.map(g => [g, t(...eleven, 'gold', 'platinum', 'harmonic')])), Object.fromEntries(allGuns.map(g => [g, { stage: 2, level: 250 }])), {},
        { prestige: Object.fromEntries(allGuns.map(g => [g, t('0', '1', '2', '3')])) }));
    check('Everything earned: only Mastery is left', await meta('all') === 'Every weapon done' && await page.locator('.next-gate').count() === 3 && await page.locator('.next-line').count() === 0);

    // ---------------------------------------------------------------
    console.log('\n7. Window sizes');
    for (const w of [1366, 1440, 1920]) {
        await page.setViewportSize({ width: w, height: 768 });
        await open(next(track, levels));
        const tops = await page.locator('#tabsContainer .toggle-button').evaluateAll(bs => bs.map(b => Math.round(b.getBoundingClientRect().top)));
        const hdr = await page.locator('.app-header').boundingBox();
        check(`${w}px: the eight tabs still fit one slim row`, new Set(tops).size === 1 && hdr.height <= 70, `${hdr.height} ${tops}`);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await open(next(track, levels));
    check('Phone: nothing is wider than the screen', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth
        && document.getElementById('rightPanel').scrollWidth <= document.getElementById('rightPanel').clientWidth));
    check('Phone: the first challenge shows without scrolling', (await page.locator('.next-challenge').first().boundingBox()).y < 800);
    await page.screenshot({ path: path.join(outDir, 'whats-next-phone.png') });

    console.log('\nJS errors on the page: ' + (errors.length ? errors.join(' | ') : 'none'));
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail || errors.length ? 1 : 0);
})();
