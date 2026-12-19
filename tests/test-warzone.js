// Headless browser test: the WARZONE and ALL views on the Camo Track.
// Every released gun shows Warzone text for its Special and Completionist camos, and
// ticks are shared with Multiplayer and DMZ. The ALL view shows every mode's challenge side by side.
// usage: npm test (all suites) or: node tests/test-warzone.js
const { chromium } = require('playwright-core');
const path = require('path');

const projectDir = process.argv[2] || path.resolve(__dirname, '..'); // the app folder (tests/ lives inside it)
const outDir = path.join(__dirname, 'output'); // screenshots and test files (not committed)
require('fs').mkdirSync(outDir, { recursive: true });
const url = 'file:///' + path.join(projectDir, 'index.html').split(path.sep).join('/');
const KEY = 'mw4-tracker-v1';
const NOT_PUBLISHED = 'Warzone challenge not published yet';

// The approved Warzone text (researched 27 Nov 2026), kept here on purpose, separate from
// mw4-data.js, so a wrong edit to the data is caught. Special camos in specialCamos order.
const SPECIAL = {
    'HAN 86': ['Get 10 mounted kills against players', 'Get 25 player kills while using a suppressor', 'Get 3 player kills without dying 8 times'],
    'M4': ['Get 10 point blank kills against players', 'Get 10 mounted kills against players', 'Get 15 kills from behind players'],
    'KASTOV 762': ['Get 3 kills without dying 5 times', 'Get 10 longshot kills against players', 'Get 15 hipfire kills against players'],
    'AXION': ['Get 10 longshot kills against players', 'Get 10 player kills with the Miri 40mm Grenade Launcher', 'Get 2 kills without reloading 15 times against players'],
    'CRONEN SQUALL': ['Get 10 point blank kills against players', 'Get 10 mounted kills against players', 'Get 3 kills without dying 10 times against players'],
    'CRONEN OSPREY': ['Get 10 hipfire kills against players', 'Get 30 kills while ADS against players', 'Get 2 kills without reloading 20 times against players'],
    'PATRIOT XMR': ['Get 10 hipfire kills against players', 'Get 25 player kills while using a suppressor', 'Get 15 longshot kills against players'],
    'ODEN': ['Get 15 player kills with the Miri 40mm Grenade Launcher', 'Get 2 kills without reloading 5 times against players', 'Get 45 kills while ADS against players'],
    'HYEON BURST': ['Get 2 kills without reloading 5 times against players', 'Get 10 longshot kills against players', 'Get 45 player kills while using a suppressor'],
    'WZ.55 STRIGA': ['Get 25 player kills while using a suppressor', 'Get 10 player kills while jumping', 'Get 20 point blank kills against players'],
    'X-58 NYX': ['Get 10 player kills while moving', 'Get 10 longshot kills against players', 'Get 20 headshot kills against players'],
    'CSG-35': ['Get 3 player kills without dying 5 times', 'Get 30 player kills while using a suppressor', 'Get 20 player kills while moving'],
    'ISO NIGHTSHADE': ['Get 25 player kills while ADS', 'Get 2 kills within 10 seconds 5 times', 'Get 10 longshot kills against players'],
    'PPSH-41': ['Get 2 kills within 10 seconds 5 times', 'Get 10 longshot kills against players', 'Get 45 player kills while ADS'],
    'VEL 46': ['Get 25 player kills while ADS', 'Get 10 player kills while prone', 'Get 10 headshots against players'],
    'REZI 12': ['Get 10 point blank kills against players', 'Get 5 longshot kills against players', 'Get 20 player kills while jumping'],
    'JAK 12': ['Get 15 player kills while jumping', 'Get 15 kills while not moving against players', 'Get 20 player kills while sliding (one site says jumping)'],
    'WARLORD': ['Get 10 player kills while moving', 'Get 2 kills within 10 seconds 5 times', 'Get 25 player kills while prone'],
    'FINN LMG': ['Get 10 point blank kills against players', 'Get 2 kills without reloading 5 times against players', 'Get 15 longshot kills against players'],
    'TYPE 73': ['Get 10 mounted kills against players', 'Get 2 kills within 10 seconds 5 times', 'Get 20 headshot kills against players'],
    'APOC-338': ['Get 10 hipfire kills against players', 'Get 10 longshot kills against players', 'Get 45 player kills while prone'],
    'MAR-9': ['Get 10 mounted kills against players', 'Get 15 player kills while crouched', 'Get 15 longshot kills against players'],
    'ORIS 8.6': ['Get 5 quickscope kills against players', 'Get 2 player kills within 10 seconds 10 times', 'Get 3 kills without dying 10 times against players'],
    'MOSIN-NAGANT': ['Get 15 headshots against players', 'Get 2 player kills without reloading 5 times', 'Get 45 player kills while focused'],
    'SIGNAL 50': ['Get 2 player kills within 5 seconds 5 times', 'Get 10 quickscope kills against players', 'Get 20 longshot kills against players'],
    'KG-7 VULCAN': ['Get 5 hipfire kills against players', 'Get 10 headshot kills against players', 'Get 2 player kills without taking damage 10 times'],
    'ASTAROTH .57': ['Get 3 player kills without dying 5 times', 'Get 10 mounted kills against players', 'Get 2 player kills within 5 seconds 10 times'],
    'SANG 9MM': ['Get 15 player kills while ADS', 'Get 3 player kills without dying 3 times', 'Get 25 player kills while using Akimbo'],
    'KRAIT P68': ['Get 10 sliding kills', 'Get 10 point blank kills against players', 'Get 25 player kills while using a suppressor'],
    '.50 GS': ['Get 10 headshot kills against players', 'Get 2 kills within 10 seconds 5 times', 'Get 15 point blank kills against players'],
    'MOJAVE .357': ['Get 10 player kills without taking damage from the target', 'Get 2 player kills without reloading 5 times', 'Get 15 point blank kills against players'],
    'RPG-8': ['Get 5 player kills while prone', 'Get 5 longshot kills against players', 'Destroy 15 killstreaks or enemy vehicles'],
    'PILA': ['Get 5 direct shot kills against players', 'Get 2 kills within 10 seconds 3 times', 'Destroy 15 killstreaks or enemy vehicles'],
    'JOKR': ['Get 2 kills within 10 seconds 3 times', 'Get 5 longshot kills against players', 'Destroy 15 killstreaks or vehicles'],
    'PM-40 ANVIL': ['Get 10 direct shot kills against players', 'Get 2 kills without reloading 3 times against players', 'Get 20 player kills while moving'],
    'FSS CARBON EDGE 1095': ['Get 15 player kills while jumping', 'Get 15 player kills using the heavy melee finisher', 'Get 2 kills within 5 seconds 15 times against players'],
    'ZLR TALONHAWK': ['Get 15 player kills while jumping', 'Get 15 player kills using the heavy melee finisher', 'Get 2 kills within 5 seconds 15 times against players']
};
const CLASS = { // [platinum, harmonic]; Gold is the same for every class
    'ASSAULT RIFLES': ['Get 25 headshots against players', 'Get 2 player kills within 10 seconds 15 times'],
    'SMGS': ['Get 15 player kills from behind', 'Get 25 hipfire kills against players'],
    'SHOTGUNS': ['Get 25 hipfire kills against players', 'Get 2 player kills without reloading 15 times'],
    'LMGS': ['Get 3 player kills without dying 10 times', 'Get 2 player kills without releasing the trigger 15 times'],
    'MARKSMAN RIFLES': ['Get 35 player kills while prone', 'Get 45 player kills without taking damage from the target'],
    'SNIPER RIFLES': ['Get 35 player kills while prone', 'Get 35 one shot kills against players'],
    'PISTOLS': ['Get 10 player kills from behind', 'Get 20 hipfire kills against players'],
    'LAUNCHERS': ['Get 2 player kills without taking damage 8 times', 'Get 10 player kills in a match 5 times'],
    'MELEE': ['Get 3 kills without dying 10 times against players', 'Get 15 player kills from behind']
};
const GOLD = 'Get 8 player kills in a single match';

let pass = 0, fail = 0;
const check = (label, ok, detail = '') => {
    if (ok) { pass++; console.log('  PASS ' + label); }
    else { fail++; console.log('  FAIL ' + label + (detail ? '  -> ' + detail : '')); }
};

(async () => {
    const browser = await chromium.launch({ channel: 'msedge', headless: true });
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(m.text()); });

    const open = async (seed) => {
        await page.evaluate(([KEY, seed]) => localStorage.setItem(KEY, JSON.stringify(seed)), [KEY, seed]);
        await page.reload();
    };
    const track = (gun, view) => ({ ui: { mode: 'track', view: 'detail', gun, trackMode: view } });
    const saved = () => page.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)), KEY);
    const rows = () => page.locator('.camo-row').evaluateAll(rs => rs.map(r => [r.querySelector('.camo-name').textContent, (r.querySelector('.camo-challenge') || {}).textContent || '']));
    const row = (name) => page.locator('.camo-row', { has: page.locator('.camo-name', { hasText: new RegExp(`^${name}$`) }) });
    const viewBtn = (label) => page.locator('.view-toggle .segment', { hasText: new RegExp(`^${label}$`) });

    await page.goto(url);

    // ---------------------------------------------------------------
    console.log('\n1. The toggle');
    await open(track('M4', 'mp'));
    check('Toggle has ALL / MULTIPLAYER / DMZ / WARZONE', (await page.locator('.view-toggle .segment').allTextContents()).join() === 'ALL,MULTIPLAYER,DMZ,WARZONE');
    await viewBtn('WARZONE').click();
    check('WARZONE: subtitle "WARZONE camo track", button active', /^WARZONE camo track$/i.test(await page.locator('.panel-subtitle').first().textContent())
        && await viewBtn('WARZONE').evaluate(e => e.classList.contains('active')));
    check('Choice is saved (trackMode "wz") and kept for other guns', (await saved()).ui.trackMode === 'wz');
    await page.locator('.gun-list-item', { hasText: 'HAN 86' }).first().click();
    check('…Han 86 opens in WARZONE too', await viewBtn('WARZONE').evaluate(e => e.classList.contains('active')));
    check('Hint: shared between Multiplayer, DMZ and Warzone', (await page.locator('.panel-hint').first().textContent()).includes('shared between Multiplayer, DMZ and Warzone'));
    check('Footer: "0/15 WARZONE camos completed"', /0\/15 WARZONE camos completed/i.test(await page.locator('.progress-text').textContent()));
    await page.screenshot({ path: path.join(outDir, 'warzone-han86.png') });

    // ---------------------------------------------------------------
    console.log('\n2. Every gun: Warzone text for Military, Special and Completionist');
    const types = await page.evaluate(() => window.MW4_TRACKER_DATA.weaponsByType);
    const military = await page.evaluate(() => {
        const by = Object.assign({}, ...Object.values(window.MW4_TRACKER_DATA.weapons));
        return Object.fromEntries(Object.entries(by).map(([g, w]) => [g, w.track.filter(c => c.section === 'MILITARY').map(c => c.challenge.mp)]));
    });
    const wrong = [];
    for (const [type, guns] of Object.entries(types)) {
        for (const gun of guns) {
            await open(track(gun, 'wz'));
            const r = await rows();
            const want = [
                ...military[gun],                                   // same text as MP (weapon level)
                ...(SPECIAL[gun] || ['', '', '']),                  // unreleased guns: blank
                GOLD, CLASS[type][0], CLASS[type][1],
                'Earned once for your account after 33 Harmonic Break challenges. Shown here once this weapon has Harmonic Break and at least 33 weapons do'
            ];
            const got = r.map(x => x[1]);
            if (r.length !== 15 || got.some((t, i) => t !== want[i])) wrong.push(`${gun}: ${got.map((t, i) => t === want[i] ? '·' : `[${i}] "${t}" ≠ "${want[i]}"`).filter(x => x !== '·').join('; ')}`);
        }
    }
    check('All 37 guns × 15 camos show the right Warzone text', !wrong.length, wrong.slice(0, 4).join('\n      '));
    const released = Object.values(types).flat().filter(g => SPECIAL[g]).length;
    check(`${released} guns have all 3 Special Warzone challenges (incl. JAK 12 and ZLR Talonhawk)`, released === 37);

    // ---------------------------------------------------------------
    console.log('\n3. Spot checks and placeholders');
    await open(track('RPG-8', 'wz'));
    check('Launcher Destroy challenge reads "Destroy 15 killstreaks or enemy vehicles"', (await row('BUBBLEGUM OPS').locator('.camo-challenge').textContent()) === 'Destroy 15 killstreaks or enemy vehicles');
    await open(track('M4', 'mp'));
    check('MP text unchanged (M4 Myriad "Get 20 point blank kills")', (await row('MYRIAD').locator('.camo-challenge').textContent()) === 'Get 20 point blank kills');
    await open(track('M4', 'dmz'));
    check('DMZ text unchanged (M4 Myriad "Get 75 point blank kills")', (await row('MYRIAD').locator('.camo-challenge').textContent()) === 'Get 75 point blank kills');
    // Signal 50 DMZ Platinum / Harmonic Break: 200 (per-gun exception), the other snipers keep the class's 150
    const sniperDmz = await page.evaluate(() => {
        const by = Object.assign({}, ...Object.values(window.MW4_TRACKER_DATA.weapons));
        const pick = (g) => by[g].track.filter(c => ['platinum', 'harmonic'].includes(c.id)).map(c => c.challenge);
        return { s50: pick('SIGNAL 50'), kg7: pick('KG-7 VULCAN'), ast: pick('ASTAROTH .57') };
    });
    check('Signal 50 DMZ: Platinum "200 enemy kills while prone", Harmonic Break "200 one shot kills"',
        sniperDmz.s50[0].dmz === 'Get 200 enemy kills while prone' && sniperDmz.s50[1].dmz === 'Get 200 one shot kills against enemies', JSON.stringify(sniperDmz.s50));
    check('…its MP and Warzone text stay the class\'s (75 prone / 35 prone)', sniperDmz.s50[0].mp === 'Get 75 player kills while prone' && sniperDmz.s50[0].wz === 'Get 35 player kills while prone');
    check('KG-7 Vulcan and Astaroth .57 DMZ stay at 150 / 150', [sniperDmz.kg7, sniperDmz.ast].every(t => t[0].dmz === 'Get 150 enemy kills while prone' && t[1].dmz === 'Get 150 one shot kills against enemies'));
    await open(track('SIGNAL 50', 'dmz'));
    check('Signal 50 DMZ page shows 200 on PLATINUM', (await row('PLATINUM').locator('.camo-challenge').textContent()) === 'Get 200 enemy kills while prone');
    const placeholder = await page.evaluate((NP) => {
        // A named camo with no Warzone text would say "not published yet"; none should today
        const by = Object.assign({}, ...Object.values(window.MW4_TRACKER_DATA.weapons));
        return Object.values(by).flatMap(w => w.track).filter(c => c.challenge.wz === NP).length;
    }, NOT_PUBLISHED);
    check('No released camo is missing its Warzone text', placeholder === 0);

    // ---------------------------------------------------------------
    console.log('\n4. Ticks are shared across all three views');
    const mil8 = Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map(n => [`mil${n}`, true]));
    await open({ camos: { track: { M4: { ...mil8, sp2: true, sp3: true } } }, ...track('M4', 'wz') });
    await row('MYRIAD').locator('input[type=checkbox]').check();
    await row('GOLD').locator('input[type=checkbox]').check();
    let sv = await saved();
    check('Ticked in Warzone → saved under the same ids (sp1, gold)', sv.camos.track.M4.sp1 === true && sv.camos.track.M4.gold === true);
    await viewBtn('MULTIPLAYER').click();
    check('…shows ticked in MULTIPLAYER', await row('MYRIAD').locator('input[type=checkbox]').isChecked() && await row('GOLD').locator('input[type=checkbox]').isChecked());
    await viewBtn('DMZ').click();
    check('…and in DMZ', await row('MYRIAD').locator('input[type=checkbox]').isChecked());
    check('Weapon list counts it once (12/15)', (await page.locator('.gun-list-item', { hasText: 'M4' }).first().innerText()).includes('12/15'));
    await open({ camos: { track: { M4: { mil1: true, sp2: true } } }, ...track('M4', 'wz') });
    check('Ticks saved before Warzone existed show in the Warzone view', await row('MILITARY 1').locator('input[type=checkbox]').isChecked() && await row('NIGHT OPS').locator('input[type=checkbox]').isChecked());
    check('Gold lock line works in Warzone (1/8 Military + 1/3 Special)', (await row('GOLD').locator('.camo-lock').first().textContent()).includes('1/8 Military + 1/3 Special'));

    // ---------------------------------------------------------------
    console.log('\n5. The ALL view: every mode side by side');
    await open({ camos: { track: { M4: { sp1: true } } }, ...track('M4', 'mp') });
    await viewBtn('ALL').click();
    check('ALL: button active, saved (trackMode "all"), subtitle says side by side', await viewBtn('ALL').evaluate(e => e.classList.contains('active'))
        && (await saved()).ui.trackMode === 'all' && /side by side/i.test(await page.locator('.panel-subtitle').first().textContent()));
    check('Every camo once (15 rows), footer "1/15 camos completed"', await page.locator('.camo-row').count() === 15
        && /^1\/15 camos completed$/i.test(await page.locator('.progress-text').textContent()));
    const modeLines = async (name) => row(name).locator('.camo-mode-line').evaluateAll(ls => ls.map(l => [l.querySelector('.camo-mode-label').textContent, l.querySelector('.camo-mode-text').textContent]));
    const myriad = await modeLines('MYRIAD');
    check('Myriad: three lines, MP 20 / DMZ 75 / WZ 10 point blank kills', JSON.stringify(myriad) === JSON.stringify([
        ['MP', 'Get 20 point blank kills'], ['DMZ', 'Get 75 point blank kills'], ['WZ', 'Get 10 point blank kills against players']]), JSON.stringify(myriad));
    const mil = await modeLines('MILITARY 1');
    check('Military 1: the same text in every mode shows once, as "MP · DMZ · WZ"', mil.length === 1 && mil[0][0] === 'MP · DMZ · WZ' && /^Reach weapon level \d+$/.test(mil[0][1]), JSON.stringify(mil));
    const s50 = await page.evaluate(() => {
        const by = Object.assign({}, ...Object.values(window.MW4_TRACKER_DATA.weapons));
        return by['SIGNAL 50'].track.find(c => c.id === 'platinum').challenge;
    });
    await open(track('SIGNAL 50', 'all'));
    const plat = await modeLines('PLATINUM');
    const wantPlat = [];
    ['mp', 'dmz', 'wz'].forEach(m => { const g = wantPlat.find(x => x[1] === s50[m]); if (g) g[0] += ' · ' + { mp: 'MP', dmz: 'DMZ', wz: 'WZ' }[m]; else wantPlat.push([{ mp: 'MP', dmz: 'DMZ', wz: 'WZ' }[m], s50[m]]); });
    check('Signal 50 Platinum: each mode\'s text (DMZ 200 prone), matching the data', JSON.stringify(plat) === JSON.stringify(wantPlat) && plat.some(l => l[1] === 'Get 200 enemy kills while prone'), JSON.stringify(plat));
    await open({ camos: { track: { M4: { ...mil8, sp1: true, sp2: true, sp3: true } } }, ...track('M4', 'all') });
    check('Ticks are shared: Myriad ticked in MULTIPLAYER (sp1) shows ticked in ALL', await row('MYRIAD').locator('input[type=checkbox]').isChecked());
    await row('GOLD').locator('input[type=checkbox]').check();
    check('Ticking in ALL saves under the same id (gold) and shows in WARZONE', (await saved()).camos.track.M4.gold === true
        && await (async () => { await viewBtn('WARZONE').click(); return row('GOLD').locator('input[type=checkbox]').isChecked(); })());
    await open(track('M4', 'all'));
    check('Lock and level lines still show in ALL (Gold lock line)', (await row('GOLD').locator('.camo-lock').count()) >= 1);
    await row('MYRIAD').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(outDir, 'all-modes-m4.png') });
    await open({ ui: { mode: 'track', view: 'detail', gun: 'M4', trackMode: 'nonsense' } });
    check('An unknown saved view falls back to MULTIPLAYER', (await saved()).ui.trackMode === 'mp');

    // ---------------------------------------------------------------
    console.log('\n6. Other pages');
    await open({ levels: { M4: { stage: 0, level: 40 } }, ...track('M4', 'wz') });
    check('SET LEVEL card works in Warzone (Myriad ✓ OPEN)', (await row('MYRIAD').locator('.level-lock').textContent()) === '✓ OPEN · weapon level reached');
    await open({ ui: { mode: 'track', view: 'stats', trackMode: 'wz' } });
    check('Stats page opens with Warzone picked, no errors', await page.locator('.right-panel, #rightPanel').first().isVisible() && !errors.length);

    // ---------------------------------------------------------------
    console.log('\n7. Phone width');
    await page.setViewportSize({ width: 390, height: 844 });
    await open(track('KG-7 VULCAN', 'wz'));
    check('All 4 view buttons visible', await viewBtn('ALL').isVisible() && await viewBtn('WARZONE').isVisible() && await viewBtn('MULTIPLAYER').isVisible());
    check('No sideways scrolling', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await viewBtn('WARZONE').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(outDir, 'warzone-phone.png') });
    await open(track('M4', 'all'));
    const fits = await page.locator('.view-toggle').evaluate(t => {
        const box = t.getBoundingClientRect(), panel = document.getElementById('rightPanel').getBoundingClientRect();
        return [...t.querySelectorAll('.segment')].every(b => { const r = b.getBoundingClientRect(); return r.right <= box.right + 0.5 && r.left >= box.left - 0.5; })
            && box.right <= panel.right + 0.5 && t.scrollWidth <= t.clientWidth + 1;
    });
    check('Phone: all 4 view buttons fit inside the header, none cut off', fits);
    check('Phone, ALL view: no sideways scrolling', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await row('MYRIAD').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(outDir, 'all-modes-phone.png') });

    console.log('\nJS errors on the page: ' + (errors.length ? '\n  ' + errors.join('\n  ') : 'none'));
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
