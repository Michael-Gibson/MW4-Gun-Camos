// Headless browser test: Camo Track lock status (Gold / Platinum / Harmonic Break / Divergence)
// and automatic per-weapon Divergence (no checkbox).
// usage: npm test (all suites) or: node tests/test-camo-locks.js
const { chromium } = require('playwright-core');
const path = require('path');

const projectDir = process.argv[2] || path.resolve(__dirname, '..'); // the app folder (tests/ lives inside it)
const outDir = path.join(__dirname, 'output'); // screenshots and test files (not committed)
require('fs').mkdirSync(outDir, { recursive: true });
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

    const data = await (async () => {
        await page.goto(url);
        return page.evaluate(() => ({
            byType: window.MW4_TRACKER_DATA.weaponsByType,
            all: Object.values(window.MW4_TRACKER_DATA.weaponsByType).flat()
        }));
    })();
    const ARS = data.byType['ASSAULT RIFLES'];          // 9 incl. Cronen Osprey
    const MELEE = data.byType['MELEE'];

    const open = async (seed) => {
        await page.evaluate(([KEY, seed]) => localStorage.setItem(KEY, JSON.stringify(seed)), [KEY, seed]);
        await page.reload();
    };
    const saved = () => page.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)), KEY);
    const track = (map) => Object.fromEntries(Object.entries(map));
    const ui = (gun, view = 'mp') => ({ mode: 'track', view: 'detail', gun, trackMode: view });
    const row = (name) => page.locator('.camo-row', { has: page.locator('.camo-name', { hasText: new RegExp(`^${name}$`) }) });
    const lock = async (name) => (await row(name).locator('.camo-lock').textContent()).trim();
    const lockOpen = async (name) => (await row(name).locator('.camo-lock').getAttribute('class')).includes('open');
    const detail = async (name) => (await row(name).locator('.camo-lock-detail').textContent()).trim();
    const tick = async (name) => row(name).locator('input[type=checkbox]').check();
    const untick = async (name) => row(name).locator('input[type=checkbox]').uncheck();
    const ELEVEN = { mil1: true, mil2: true, mil3: true, mil4: true, mil5: true, mil6: true, mil7: true, mil8: true, sp1: true, sp2: true, sp3: true }; // Gold's prerequisites
    const nGuns = (n, camos) => Object.fromEntries(data.all.slice(0, n).map(g => [g, Object.fromEntries(camos.map(c => [c, true]))]));

    // ---------------------------------------------------------------
    console.log('\n1. Text fixes');
    await open({ camos: {}, ui: ui('M4') });
    const unlocks = await page.locator('.camo-row .camo-unlock').allTextContents();
    check('Platinum: "Opens after 8 Gold camos on Assault Rifle weapons, including this one"', (await row('PLATINUM').locator('.camo-unlock').textContent()) === 'Opens after 8 Gold camos on Assault Rifle weapons, including this one');
    check('Harmonic Break: "Opens after 33 Platinum camos on any weapons, including this one"',
        (await row('HARMONIC BREAK').locator('.camo-unlock').textContent()) === 'Opens after 33 Platinum camos on any weapons, including this one');
    check('No more "Opens after Platinum" or "every … weapon" wording', !unlocks.some(t => t === 'Opens after Platinum' || /Gold on every/.test(t))
        && !/Harmonic Break challenge on every/.test(await page.locator('#rightPanel').innerText()));
    check('Divergence challenge is account-wide', /Earned once for your account after 33 Harmonic Break challenges/.test(await row('DIVERGENCE').locator('.camo-challenge').textContent()));
    await open({ camos: {}, ui: ui('FSS CARBON EDGE 1095') });
    check('Melee needs 1: "Opens after this weapon\'s Gold camo"', (await row('PLATINUM').locator('.camo-unlock').textContent()) === 'Opens after this weapon\'s Gold camo');
    const perClass = { 'SMGS': 5, 'SHOTGUNS': 2, 'LMGS': 3, 'MARKSMAN RIFLES': 3, 'SNIPER RIFLES': 3, 'PISTOLS': 4, 'LAUNCHERS': 4 };
    const bad = [];
    for (const [type, n] of Object.entries(perClass)) {
        await open({ camos: {}, ui: ui(data.byType[type][0]) });
        const t = await row('PLATINUM').locator('.camo-unlock').textContent();
        if (!t.startsWith(`Opens after ${n} Gold camos`)) bad.push(`${type}: ${t}`);
        const l = await lock('PLATINUM');
        if (!l.includes(`this weapon's Gold · 0/${n} `)) bad.push(`${type} lock: ${l}`);
    }
    check('Launch Gold counts per class (SMG 5, Shotgun 2, LMG 3, Marksman 3, Sniper 3, Pistol 4, Launcher 4)', !bad.length, bad.join(' | '));

    // ---------------------------------------------------------------
    console.log('\n2. Gold lock (this weapon\'s Military + Special)');
    await open({ camos: { track: { 'M4': { mil1: true, mil2: true, mil3: true, mil4: true, mil5: true, mil6: true } } }, ui: ui('M4') });
    check('Military and Special counted apart: "LOCKED · 6/8 Military + 0/3 Special done"', (await lock('GOLD')) === 'LOCKED · 6/8 Military + 0/3 Special done' && !(await lockOpen('GOLD')));
    for (const n of ['MILITARY 7', 'MILITARY 8', 'MYRIAD', 'NIGHT OPS']) await tick(n);
    check('Updates live as boxes are ticked (8/8 + 2/3)', (await lock('GOLD')) === 'LOCKED · 8/8 Military + 2/3 Special done');
    await tick('GREEN');
    check('All 11 → "✓ OPEN" in green', (await lock('GOLD')) === '✓ OPEN · 8/8 Military + 3/3 Special done' && await lockOpen('GOLD'));
    await untick('GREEN');
    check('Unticking locks it again', (await lock('GOLD')) === 'LOCKED · 8/8 Military + 2/3 Special done');

    // ---------------------------------------------------------------
    console.log('\n3. Platinum lock (N Golds in the class)');
    const sixAR = Object.fromEntries(ARS.slice(0, 6).map(g => [g, { gold: true }]));
    check('Test setup: the M4 is one of the six', ARS.slice(0, 6).includes('M4'));
    await open({ camos: { track: sixAR }, ui: ui('M4') });
    check('6 AR Golds → "LOCKED · 6/8 Assault Rifle Golds"', (await lock('PLATINUM')) === 'LOCKED · 6/8 Assault Rifle Golds');
    const d = await detail('PLATINUM');
    check('Says how many more and which ARs have no Gold', d.startsWith('Need 2 more · no Gold yet: ') && ARS.slice(6).every(g => d.includes(g)), d);
    await open({ camos: { track: { ...sixAR, [ARS[6]]: { gold: true } } }, ui: ui('M4') });
    check('7 Golds → 7/8, need 1 more', (await lock('PLATINUM')) === 'LOCKED · 7/8 Assault Rifle Golds' && (await detail('PLATINUM')).startsWith('Need 1 more'));
    // The 8th Gold is the Cronen Osprey (Season 1 gun) → any 8 of the 9 ARs opens Platinum
    const eightWithOsprey = Object.fromEntries([...ARS.filter(g => g !== 'CRONEN OSPREY').slice(0, 7), 'CRONEN OSPREY'].map(g => [g, { gold: true }]));
    check('Test setup: the 8 include the Season 1 Cronen Osprey', ARS.includes('CRONEN OSPREY') && ARS.length === 9);
    await open({ camos: { track: eightWithOsprey }, ui: ui('M4') });
    check('Any 8 of the 9 ARs (incl. Osprey) → "✓ OPEN · 8/8 Assault Rifle Golds"', (await lock('PLATINUM')) === '✓ OPEN · 8/8 Assault Rifle Golds'
        && await lockOpen('PLATINUM') && await row('PLATINUM').locator('.camo-lock-detail').isHidden());
    await open({ camos: { track: Object.fromEntries(ARS.map(g => [g, { gold: true }])) }, ui: ui('M4') });
    check('All 9 still shows 8/8 (capped)', (await lock('PLATINUM')) === '✓ OPEN · 8/8 Assault Rifle Golds');
    // Live: ticking Gold on this gun's page updates its own Platinum line
    await open({ camos: { track: { M4: ELEVEN, ...Object.fromEntries(ARS.filter(g => g !== 'M4').slice(0, 7).map(g => [g, { gold: true }])) } }, ui: ui('M4') });
    check('7 others + M4 not yet → its own Gold and 7/8', (await lock('PLATINUM')) === 'LOCKED · needs this weapon\'s Gold · 7/8 Assault Rifle Golds');
    await tick('GOLD');
    check('Ticking M4 Gold opens Platinum live', (await lock('PLATINUM')) === '✓ OPEN · 8/8 Assault Rifle Golds');
    await open({ camos: { track: { 'FSS CARBON EDGE 1095': { gold: true } } }, ui: ui('ZLR TALONHAWK') });
    check('Melee: a Gold on the other melee weapon isn\'t enough, it needs its own', (await lock('PLATINUM')) === 'LOCKED · needs this weapon\'s Gold'
        && await row('PLATINUM').locator('.camo-lock-detail').isHidden());
    await page.screenshot({ path: path.join(outDir, 'locks-melee.png'), fullPage: false });

    // ---------------------------------------------------------------
    console.log('\n4. Harmonic Break lock (33 Platinum, any weapons)');
    await open({ camos: { track: nGuns(12, ['platinum']) }, ui: ui('M4') });
    check('12 Platinums → "LOCKED · 12/33 Platinum camos (any weapon)"', (await lock('HARMONIC BREAK')) === 'LOCKED · 12/33 Platinum camos (any weapon)');
    check('Notes that Season 1 guns are counted', /Season 1 guns included/.test(await row('HARMONIC BREAK').locator('.camo-lock-note').textContent()));
    await open({ camos: { track: { ...nGuns(32, ['platinum']), [MELEE[0]]: { gold: true } } }, ui: ui(MELEE[0]) }); // (its Gold opens Platinum here)
    check('32, none here → needs both', (await lock('HARMONIC BREAK')) === 'LOCKED · needs this weapon\'s Platinum · 32/33 Platinum camos (any weapon)');
    await tick('PLATINUM');
    check('Ticking the 33rd Platinum here opens it live', (await lock('HARMONIC BREAK')) === '✓ OPEN · 33/33 Platinum camos (any weapon)' && await lockOpen('HARMONIC BREAK'));

    // ---------------------------------------------------------------
    console.log('\n5. Divergence: automatic, per weapon (no checkbox)');
    const isDone = async (name) => (await row(name).getAttribute('class')).includes('done');
    const M4 = data.all[0], NEW = data.all[34], OTHER = data.all[35];
    await open({ camos: { track: nGuns(5, ['harmonic']) }, ui: ui(M4) });
    check('Divergence has no checkbox; its box says it fills in by itself', await row('DIVERGENCE').locator('input').count() === 0
        && (await row('DIVERGENCE').locator('.camo-unlock').textContent()) === 'Automatic: fills in by itself, no box to tick');
    check(`${M4} has Harmonic Break, 5 in total: "LOCKED · 5/33 Harmonic Breaks (this weapon's counts)", not filled`,
        (await lock('DIVERGENCE')) === "LOCKED · 5/33 Harmonic Breaks (this weapon's counts)" && !(await isDone('DIVERGENCE')));
    await row('DIVERGENCE').click();
    check('Clicking the box does nothing (nothing saved)', !(await isDone('DIVERGENCE')) && (await saved()).divergence === undefined
        && !('divergence' in ((await saved()).camos.track[M4] || {})));

    await open({ camos: { track: Object.fromEntries(data.all.map((g, i) => [g, i < 32 ? { platinum: true, harmonic: true } : { platinum: true }])) }, ui: ui(NEW) });
    check('32 Harmonic Breaks, none on this weapon: LOCKED and says both are needed',
        (await lock('DIVERGENCE')) === "LOCKED · 32/33 Harmonic Breaks, and this weapon's Harmonic Break" && !(await isDone('DIVERGENCE')));
    await tick('HARMONIC BREAK');
    check('Ticking Harmonic Break here (the 33rd) fills Divergence in its colour: "✓ EARNED"', await isDone('DIVERGENCE')
        && (await row('DIVERGENCE').getAttribute('class')).includes('tier-divergence')
        && (await lock('DIVERGENCE')) === "✓ EARNED · 33/33 Harmonic Breaks + this weapon's");
    await page.mouse.move(5, 5);
    await page.waitForTimeout(300); // let the colour fade finish
    const look = await row('DIVERGENCE').evaluate(n => { const c = getComputedStyle(n); return { img: getComputedStyle(n, '::before').backgroundImage, border: c.borderTopColor, frame: c.backgroundImage, cls: n.className }; });
    check('…the box fills in: the Divergence camo look inside a rainbow mirror border', look.cls.includes('look-divergence') && /gradient/.test(look.img)
        && look.border === 'rgba(0, 0, 0, 0)' && /rgb\(255, 95, 162\)/.test(look.frame) && /rgb\(95, 212, 255\)/.test(look.frame));
    await page.screenshot({ path: path.join(outDir, 'locks-divergence-earned.png'), fullPage: true });
    await open({ ...(await saved()), ui: ui(M4) });
    check(`${M4} (Harmonic Break, 33 in total) shows it too`, await isDone('DIVERGENCE'));
    await open({ ...(await saved()), ui: ui(OTHER) });
    check('A weapon WITHOUT Harmonic Break doesn\'t, even at 33: "needs this weapon\'s Harmonic Break (33/33 ✓)"', !(await isDone('DIVERGENCE'))
        && (await lock('DIVERGENCE')) === "LOCKED · needs this weapon's Harmonic Break (33/33 ✓)");
    await tick('HARMONIC BREAK');
    check('…until it gets its own Harmonic Break (34 in total: more than 33 is fine)', await isDone('DIVERGENCE')
        && (await lock('DIVERGENCE')) === "✓ EARNED · 34/33 Harmonic Breaks + this weapon's");
    await open({ camos: { track: nGuns(32, ['harmonic']) }, ui: ui(M4) });
    check('Back to 32: no weapon has it', !(await isDone('DIVERGENCE')));

    await open({ camos: { track: nGuns(33, ['harmonic']) }, ui: { mode: 'mastery', view: 'detail' } });
    check('Mastery tab: 33 Harmonic Breaks opens it ("✓ 33 HARMONIC BREAKS")', (await page.locator('.mastery-gate').getAttribute('class')).includes('ready')
        && (await page.locator('.mastery-gate-count').textContent()) === '✓ 33 HARMONIC BREAKS');
    await open({ camos: { track: nGuns(4, ['harmonic']) }, divergence: true, ui: { mode: 'mastery', view: 'detail' } });
    check('…an old hand-ticked Divergence doesn\'t count any more (4 / 33, not ready)', !(await page.locator('.mastery-gate').getAttribute('class')).includes('ready')
        && (await page.locator('.mastery-gate-count').textContent()) === '4 / 33 HARMONIC BREAKS');

    // Full track on one gun reaches the Divergence tier color once that gun has Divergence
    const fullM4 = { mil1: true, mil2: true, mil3: true, mil4: true, mil5: true, mil6: true, mil7: true, mil8: true, sp1: true, sp2: true, sp3: true, gold: true, platinum: true, harmonic: true };
    const plus32 = Object.fromEntries(data.all.slice(1, 33).map(g => [g, { harmonic: true }]));
    await open({ camos: { track: { [M4]: fullM4, ...plus32 } }, ui: ui(M4) });
    const m4Item = page.locator('.gun-list-item', { hasText: new RegExp(`^${M4}`) }).first();
    check(`${M4} with every camo + 33 Harmonic Breaks → Divergence colour in the list`, (await m4Item.getAttribute('class')).includes('tier-divergence'));
    check('…and 15/15 on its page', /15\/15/.test(await page.locator('.progress-text').textContent()));
    await open({ camos: { track: { [M4]: fullM4 } }, ui: ui(M4) });
    check('With only its own Harmonic Break it stops at Harmonic Break (14/15)', (await m4Item.getAttribute('class')).includes('tier-harmonic')
        && /14\/15/.test(await page.locator('.progress-text').textContent()));

    // ---------------------------------------------------------------
    console.log('\n6. Older saves (Divergence ticked by hand)');
    await open({ camos: { track: { 'ODEN': { divergence: true }, [M4]: { mil1: true } } }, divergence: true, ui: ui('ODEN') });
    const s = await saved();
    check('The old ticks are dropped (the account flag and per-weapon ticks)', s.divergence === undefined && !('divergence' in s.camos.track.ODEN));
    check('…Divergence isn\'t shown without the Harmonic Breaks', !(await isDone('DIVERGENCE')));
    check('Other progress untouched', s.camos.track[M4].mil1 === true);

    // ---------------------------------------------------------------
    console.log('\n7. Both views and phone width');
    await open({ camos: { track: { ...sixAR } }, ui: ui('M4', 'dmz') });
    check('DMZ view shows the same lock lines', (await lock('PLATINUM')) === 'LOCKED · 6/8 Assault Rifle Golds' && (await lock('GOLD')).startsWith('LOCKED · 0/8 Military + 0/3 Special'));
    await page.locator('.view-toggle button', { hasText: 'MULTIPLAYER' }).click();
    check('Switching to MP keeps them', (await lock('PLATINUM')) === 'LOCKED · 6/8 Assault Rifle Golds');
    check('Military / Special rows have no lock line', await row('MILITARY 1').locator('.camo-lock').count() === 0);
    check('Prestige tab has no lock lines', await (async () => {
        await page.getByRole('button', { name: 'PRESTIGE', exact: true }).click();
        return await page.locator('.camo-lock').count() === 0;
    })());
    await page.getByRole('button', { name: 'CAMO TRACK', exact: true }).click();
    await page.setViewportSize({ width: 600, height: 900 });
    await row('PLATINUM').scrollIntoViewIfNeeded();
    const lb = await row('PLATINUM').locator('.camo-lock').boundingBox();
    const rb = await row('PLATINUM').boundingBox();
    check('Phone width: lock line fits inside its row', lb.x >= rb.x && lb.x + lb.width <= rb.x + rb.width + 1, JSON.stringify({ lb, rb }));
    check('No sideways scrolling', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await row('PLATINUM').screenshot({ path: path.join(outDir, 'locks-platinum-phone.png') });
    await page.setViewportSize({ width: 1400, height: 1000 });
    await page.locator('.camo-section', { hasText: 'COMPLETIONIST' }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(outDir, 'locks-completionist.png') });

    // ---------------------------------------------------------------
    console.log('\n8. Locked boxes can\'t be ticked (gun page)');
    const box = (name) => row(name).locator('input[type=checkbox]');
    const isLocked = async (name) => await box(name).isDisabled() && (await row(name).getAttribute('class')).includes('locked');
    const ten = { ...ELEVEN }; delete ten.sp3;
    await open({ camos: { track: { M4: ten } }, ui: ui('M4') });
    check('Gold, Platinum and Harmonic Break are locked; Military and Special aren\'t (no level set)', await isLocked('GOLD') && await isLocked('PLATINUM')
        && await isLocked('HARMONIC BREAK') && await box('GREEN').isEnabled());
    await row('GOLD').click({ force: true });
    await row('PLATINUM').click({ force: true });
    let t = (await saved()).camos.track.M4;
    check('Clicking a locked camo does nothing', !t.gold && !t.platinum && !(await box('GOLD').isChecked()));
    check('Pointing at it says why', (await row('GOLD').getAttribute('title')) === 'LOCKED · 8/8 Military + 2/3 Special done');
    await page.mouse.move(5, 5);
    await page.screenshot({ path: path.join(outDir, 'locked-boxes.png'), fullPage: true });
    await tick('GREEN');
    check('The last Special opens Gold straight away', await box('GOLD').isEnabled() && !(await isLocked('GOLD')) && (await row('GOLD').getAttribute('title')) === '');
    await tick('GOLD');
    check('…and Gold can be ticked; Platinum still waits for the class Golds', (await saved()).camos.track.M4.gold === true && await isLocked('PLATINUM'));
    await untick('GREEN');
    check('Unticking a Special keeps the Gold you ticked', (await saved()).camos.track.M4.gold === true && await box('GOLD').isChecked() && await box('GOLD').isEnabled());
    await untick('GOLD');
    check('…it can be unticked, and then it\'s locked again', !(await saved()).camos.track.M4.gold && await isLocked('GOLD'));

    const wrong = [];
    for (const [type, guns] of Object.entries(data.byType)) {
        const need = await page.evaluate(g => Object.assign({}, ...Object.values(window.MW4_TRACKER_DATA.weapons))[g].track.find(c => c.id === 'platinum').gate.need, guns[0]);
        const golds = (n) => Object.fromEntries(guns.slice(0, n).map(g => [g, { gold: true }]));
        await open({ camos: { track: golds(need - 1) }, ui: ui(guns[0]) });
        if (!await isLocked('PLATINUM')) wrong.push(`${type}: open at ${need - 1}`);
        await open({ camos: { track: golds(need) }, ui: ui(guns[0]) });
        if (await isLocked('PLATINUM')) wrong.push(`${type}: locked at ${need}`);
        // enough Golds in the class, but not on this weapon
        const last = guns[guns.length - 1];
        await open({ camos: { track: golds(need) }, ui: ui(last) });
        if (guns.length > need && !(await isLocked('PLATINUM') && /^LOCKED · needs this weapon's Gold( · .* ✓)?$/.test(await lock('PLATINUM')))) wrong.push(`${type}: open without its own Gold`);
    }
    check('Every class: Platinum is locked one Gold short of the launch count, opens at it, and always needs the weapon\'s own Gold', !wrong.length, wrong.join(', '));
    const launch = await page.evaluate(() => Object.values(window.MW4_TRACKER_DATA.weapons).map(w => Object.values(w)[0].track.find(c => c.id === 'platinum').gate.need));
    check('The launch counts add up to the 33 launch weapons', launch.reduce((a, b) => a + b, 0) === 33, launch.join());
    await open({ camos: { track: nGuns(32, ['platinum']) }, ui: ui(data.all[0]) });
    check('Harmonic Break: locked at 32 Platinums', await isLocked('HARMONIC BREAK'));
    await open({ camos: { track: nGuns(33, ['platinum']) }, ui: ui(data.all[36]) });
    check('…at 33 a weapon without its own Platinum stays locked, and says so', await isLocked('HARMONIC BREAK')
        && (await lock('HARMONIC BREAK')) === 'LOCKED · needs this weapon\'s Platinum · 33/33 Platinum camos (any weapon) ✓', await lock('HARMONIC BREAK'));
    await page.evaluate(() => document.querySelector('.camo-row[data-key="harmonic"]').scrollIntoView({ block: 'end' }));
    await page.screenshot({ path: path.join(outDir, 'locks-own-platinum.png') });
    await open({ camos: { track: nGuns(33, ['platinum']) }, ui: ui(data.all[0]) });
    check('…and opens on one that has it', await box('HARMONIC BREAK').isEnabled());
    await untick('PLATINUM');
    check('Unticking that Platinum locks it again', await isLocked('HARMONIC BREAK'));

    console.log('\n9. Weapon levels lock Military, Special and Prestige once a level is set');
    await open({ camos: { track: {} }, levels: { M4: { stage: 0, level: 30 } }, ui: ui('M4') });
    check('M4 at level 30: Military 3 (26) and Myriad (26) are open, Military 4 (35) and Night Ops (51) are locked', await box('MILITARY 3').isEnabled()
        && await box('MYRIAD').isEnabled() && await isLocked('MILITARY 4') && await isLocked('NIGHT OPS'));
    check('…and say how far it is', (await row('MILITARY 4').getAttribute('title')) === 'LOCKED · 5 levels to go');
    await page.getByRole('button', { name: 'PRESTIGE', exact: true }).click();
    check('Prestige tab: Pyroclast is locked until the weapon is prestiged', await isLocked('PYROCLAST'));
    await open({ camos: { track: {} }, ui: { mode: 'prestige', view: 'detail', gun: 'M4' } });
    check('No level set: the tracker can\'t know, so the boxes stay open', await box('PYROCLAST').isEnabled());
    await open({ camos: { track: {} }, levels: { '.50 GS': { stage: 0, level: 37 }, 'FINN LMG': { stage: 0, level: 59 } }, ui: ui('.50 GS') });
    check('.50 GS at its max level 37: its levels aren\'t confirmed, so nothing is locked by level', await box('MILITARY 8').isEnabled()
        && /LEVEL 46 NOT CONFIRMED/.test(await lock('MILITARY 8')));
    await open({ camos: { track: {} }, levels: { 'FINN LMG': { stage: 0, level: 59 } }, ui: ui('FINN LMG') });
    check('FINN LMG at its max level 59: the third Special isn\'t locked', await page.locator('.camo-row[data-key="sp3"] input').isEnabled());

    console.log('\n10. Saves from before this rule');
    const odd = { M4: { gold: true, platinum: true }, AXION: { harmonic: true } };
    await open({ camos: { track: odd }, ui: ui('M4') });
    check('Ticks without their prerequisites are kept', JSON.stringify((await saved()).camos.track) === JSON.stringify(odd)
        && await box('GOLD').isChecked() && await box('PLATINUM').isChecked());
    check('…and can still be unticked', await box('PLATINUM').isEnabled());

    console.log('\nJS errors on the page: ' + (errors.length ? '\n  ' + errors.join('\n  ') : 'none'));
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
