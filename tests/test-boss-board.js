// Headless browser test: the BOSS BOARD tab on DMZ Loadout (Hajin and X01 Lieutenants and
// Commanders, a page per boss with where to find them and their drops, and your own dog tag
// and kill counters).
// usage: npm test (all suites) or: node tests/test-boss-board.js
const { chromium } = require('playwright-core');
const path = require('path');

const projectDir = process.argv[2] || path.resolve(__dirname, '..'); // the app folder (tests/ lives inside it)
const outDir = path.join(__dirname, 'output'); // screenshots and test files (not committed)
require('fs').mkdirSync(outDir, { recursive: true });
const url = 'file:///' + path.join(projectDir, 'index.html').split(path.sep).join('/');
const KEY = 'mw4-tracker-v1';

// The approved roster (researched 30 Nov 2026), kept here on purpose so a wrong data edit is caught
const ROSTER = {
    'HAJIN LIEUTENANTS': ['THE WARDEN', 'BALE', 'JIN-TAE', 'THE DOCTOR', 'THE CHEMIST', 'ISKRA', 'GORANI', 'JANG-UI', 'ROZE', 'THE SCAVENGER'],
    'HAJIN COMMANDERS': ['COLOSSUS', 'DEATHSTALKER', 'TANK'],
    'X01 LIEUTENANTS': ['TAE-HYUN', 'CHOL-MIN', 'BLIX'],
    'X01 COMMANDERS': ['THE CAPTAIN', 'WHEELSON']
};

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
    const saved = () => page.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)), KEY);
    const board = { ui: { mode: 'loadout', view: 'detail', dmzView: 'bosses', dmzGun: null, bossId: null } };
    const card = (name) => page.locator('.boss-card', { has: page.locator('.boss-card-name', { hasText: new RegExp(`^${name}$`) }) });
    const stats = () => page.locator('.pinned-header .stat-card').allInnerTexts().then(a => a.map(t => t.replace(/\n/g, ' ')));
    const counter = (label) => page.locator('.boss-counter', { has: page.locator('.boss-counter-label', { hasText: label }) });
    const counterVal = async (label) => Number(await counter(label).locator('input').inputValue());

    await page.goto(url);

    // ---------------------------------------------------------------
    console.log('\n1. Data file');
    const d = await page.evaluate(() => ({ groups: window.MW4_TRACKER_DATA.dmzSettings.bossGroups, bosses: window.MW4_TRACKER_DATA.dmzSettings.bosses }));
    check('4 groups in order: Hajin Lieutenants, Hajin Commanders, X01 Lieutenants, X01 Commanders', d.groups.map(g => g.label).join() === Object.keys(ROSTER).join());
    const byGroup = Object.fromEntries(d.groups.map(g => [g.label, d.bosses.filter(b => b.group === g.id).map(b => b.name)]));
    check('Hajin: 10 Lieutenants + 3 Commanders; X01: 3 Lieutenants + 2 Commanders', JSON.stringify(byGroup) === JSON.stringify(ROSTER), JSON.stringify(byGroup));
    check('Unique ids; every boss has a location and drops', new Set(d.bosses.map(b => b.id)).size === 18 && d.bosses.every(b => b.location && (b.drops || []).length));
    check('Commanders have no dog tag; Lieutenants do', d.bosses.every(b => (b.rank === 'commander') === (b.dogTag === null)));
    // Season 1 Reloaded (12 Dec 2026): Threat Briefings
    const boss = (id) => d.bosses.find(b => b.id === id);
    const ds = boss('deathstalker'), cap = boss('captain');
    check('Deathstalker: no more "one missile" SAM note; flares + RPG-8 instead', !ds.findNotes.join(' ').includes('one missile')
        && /flares/.test(ds.findNotes[0]) && /RPG-8/.test(ds.findNotes[0]));
    check('Deathstalker: Threat Briefing (3-15 Dec) with all 5 core rewards, Agentic Targeting Core drop', ds.findNotes.some(n => n.includes('3-15 Dec')
        && ['1 = 2x Fulton Drop Marker', '3 = 2x Medkit', '5 = 3-Plate Ballistic Gel Vest', '7 = 2x Medium Secure Backpack', '10 = Advanced SERE Kit'].every(r => n.includes(r)))
        && ds.drops.some(x => x.name === 'Agentic Targeting Core' && x.rarity === 'ultra'));
    check('Deathstalker location: around G6 / H6 (no I7)', ds.location.includes('G6 / H6') && !ds.location.includes('I7'));
    check('The Captain: briefing no longer says "until 2 Dec"; lists all 5 helmet rewards', !cap.findNotes.join(' ').includes('until 2 Dec')
        && cap.findNotes.some(n => n.includes('last ran 24 Nov - 2 Dec') && n.includes('7 = Argonaut Armor') && n.includes('1 = 2x Large Backpack')));

    // ---------------------------------------------------------------
    console.log('\n2. The board');
    await open({ ui: { mode: 'loadout', view: 'detail', dmzView: 'weapons', dmzGun: null } });
    await page.locator('.pinned-header .view-toggle .segment', { hasText: /^BOSS BOARD$/ }).click();
    check('BOSS BOARD is a DMZ Loadout tab (4th of 6)', (await page.locator('.pinned-header .view-toggle .segment').allTextContents()).join() === 'WEAPONS & MANUALS,BLUEPRINTS & RECIPES,NOTES & MATERIALS,BOSS BOARD,KEYS,MAP'
        && (await saved()).ui.dmzView === 'bosses');
    check('Stat tiles: Bosses killed 0/18, Total kills 0, Dog tags exfiled 0', (await stats()).join(' | ') === '0/18 BOSSES KILLED | 0 TOTAL KILLS | 0 DOG TAGS EXFILED', (await stats()).join(' | '));
    const sections = await page.locator('.boss-group-heading').evaluateAll(hs => hs.map(h => [h.firstChild.textContent, [...h.nextElementSibling.querySelectorAll('.boss-card-name')].map(n => n.textContent)]));
    check('Four separate sections with the right bosses in each', JSON.stringify(Object.fromEntries(sections)) === JSON.stringify(ROSTER), JSON.stringify(sections).slice(0, 200));
    check('Cards show name, rank and where to find them', (await card('BALE').locator('.boss-rank').textContent()) === 'LIEUTENANT'
        && (await card('BALE').locator('.boss-card-where').textContent()).startsWith('Re-Education Center'));
    check('Lieutenant cards show DOG TAGS + KILLS; Commander cards only KILLS',
        (await card('BALE').locator('.boss-tally').allTextContents()).join() === 'DOG TAGS 0,KILLS 0' && (await card('COLOSSUS').locator('.boss-tally').allTextContents()).join() === 'KILLS 0');
    check('Commander cards are marked COMMANDER', (await card('THE CAPTAIN').locator('.boss-rank').textContent()) === 'COMMANDER');
    await page.waitForTimeout(500); // let the board finish painting before the screenshot
    await page.screenshot({ path: path.join(outDir, 'boss-board.png') });

    // ---------------------------------------------------------------
    console.log('\n3. A Lieutenant\'s page (Bale)');
    await card('BALE').click();
    check('Opens Bale: back button, name, rank and group', (await page.locator('.pinned-header .back-button').textContent()) === '← Boss Board'
        && (await page.locator('.pinned-header h2').textContent()) === 'BALE' && (await page.locator('.pinned-header .panel-subtitle').textContent()) === 'HAJIN LIEUTENANTS');
    const where = await page.locator('.dmz-section', { has: page.locator('.camo-section', { hasText: 'WHERE TO FIND THEM' }) }).innerText();
    check('Where to find them: location + tips', where.includes('Re-Education Center, Deadtown (B7)') && where.includes('gas mask'));
    const drops = await page.locator('.boss-drop .boss-drop-name').allTextContents();
    check('Drops: Dreadnought, Type 73, the key and the dog tag', ['Dreadnought', 'Type 73', 'Supreme Leader\'s Bunker Access Card (key)', 'Bale\'s Dog Tag'].every(n => drops.includes(n)), drops.join(', '));
    check('Drops are coloured by rarity (Dreadnought = Legendary)', await page.locator('.boss-drop', { hasText: 'Dreadnought' }).evaluate(e => e.classList.contains('rarity-legendary')));
    check('Two counters: dog tags exfiled (Bale\'s Dog Tag) and times killed', await counter('Dog tags exfiled (Bale\'s Dog Tag)').count() === 1 && await counter('Times killed').count() === 1);
    await counter('Dog tags exfiled').getByRole('button', { name: /one more/ }).click();
    await counter('Dog tags exfiled').getByRole('button', { name: /one more/ }).click();
    check('+ twice → 2 dog tags', (await counterVal('Dog tags exfiled')) === 2);
    await counter('Times killed').locator('input').fill('5');
    await counter('Times killed').locator('input').press('Enter');
    await counter('Times killed').getByRole('button', { name: /one less/ }).click();
    check('Type 5 kills, then − → 4', (await counterVal('Times killed')) === 4);
    let sv = await saved();
    check('Saved as bosses.bale = { tags: 2, kills: 4 }', JSON.stringify(sv.bosses.bale) === '{"tags":2,"kills":4}', JSON.stringify(sv.bosses));
    await counter('Dog tags exfiled').locator('input').fill('-3');
    await counter('Dog tags exfiled').locator('input').press('Enter');
    check('Can\'t go below 0', (await counterVal('Dog tags exfiled')) === 0);
    await counter('Dog tags exfiled').locator('input').fill('2');
    await counter('Dog tags exfiled').locator('input').press('Enter');
    await page.screenshot({ path: path.join(outDir, 'boss-bale.png') });
    await page.reload();
    check('Reload keeps you on Bale\'s page with the counts', (await page.locator('.pinned-header h2').textContent()) === 'BALE' && (await counterVal('Dog tags exfiled')) === 2 && (await counterVal('Times killed')) === 4);

    // ---------------------------------------------------------------
    console.log('\n4. Back to the board');
    await page.locator('.pinned-header .back-button').click();
    check('Bale\'s card shows DOG TAGS 2, KILLS 4 and is marked killed', (await card('BALE').locator('.boss-tally').allTextContents()).join() === 'DOG TAGS 2,KILLS 4'
        && await card('BALE').evaluate(e => e.classList.contains('killed')));
    check('Stat tiles update: 1/18 killed, 4 kills, 2 dog tags', (await stats()).join(' | ') === '1/18 BOSSES KILLED | 4 TOTAL KILLS | 2 DOG TAGS EXFILED', (await stats()).join(' | '));
    check('Group heading counts it (HAJIN LIEUTENANTS 1/10 killed)', (await page.locator('.boss-group-heading', { hasText: 'HAJIN LIEUTENANTS' }).locator('.recipe-count').textContent()) === '1/10 killed');
    // Scroll down, open a boss near the bottom, come back to the same spot
    await card('WHEELSON').scrollIntoViewIfNeeded();
    const before = await page.evaluate(() => document.getElementById('rightPanel').scrollTop);
    await card('WHEELSON').click();
    await page.locator('.pinned-header .back-button').click();
    const after = await page.evaluate(() => document.getElementById('rightPanel').scrollTop);
    check('"← Boss Board" brings you back to the same spot', before > 100 && Math.abs(after - before) <= 5, `${before} → ${after}`);

    // ---------------------------------------------------------------
    console.log('\n5. A Commander\'s page (Colossus) and X01');
    await card('COLOSSUS').click();
    check('Only a kill counter, with a note that Commanders drop no dog tags', await counter('Dog tags exfiled').count() === 0 && await counter('Times killed').count() === 1
        && (await page.locator('.boss-counters .boss-note').textContent()).includes('Commanders don\'t drop dog tags'));
    check('Colossus drops Military Composites', (await page.locator('.boss-drop-name').allTextContents()).includes('Military Composites'));
    await page.locator('.pinned-header .back-button').click();
    await card('THE CAPTAIN').click();
    const captainDrops = await page.locator('.boss-drop-name').allTextContents();
    check('The Captain (X01 COMMANDERS) drops Deep Vault 301 + Specter Fabric Sample', (await page.locator('.pinned-header .panel-subtitle').textContent()) === 'X01 COMMANDERS'
        && ['Deep Vault 301 (keycard)', 'Specter Fabric Sample'].every(n => captainDrops.includes(n)), captainDrops.join(', '));
    await page.locator('.pinned-header .back-button').click();
    await card('TAE-HYUN').click();
    check('Tae-Hyun (X01 LIEUTENANTS) has a dog tag counter', (await page.locator('.pinned-header .panel-subtitle').textContent()) === 'X01 LIEUTENANTS' && await counter('Dog tags exfiled').count() === 1);
    await page.locator('.pinned-header .back-button').click();
    await card('ISKRA').focus();
    await page.keyboard.press('Enter');
    check('Keyboard: Enter on a card opens it', (await page.locator('.pinned-header h2').textContent()) === 'ISKRA');

    // ---------------------------------------------------------------
    console.log('\n6. Saved, exported, other tabs');
    await page.locator('.pinned-header .back-button').click();
    await page.locator('.pinned-header .view-toggle .segment', { hasText: /^NOTES & MATERIALS$/ }).click();
    await page.locator('.pinned-header .view-toggle .segment', { hasText: /^BOSS BOARD$/ }).click();
    check('Switching tabs and back opens the board', await page.locator('.boss-grid').count() === 4);
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#exportBtn').click()]);
    const exported = JSON.parse(require('fs').readFileSync(await download.path(), 'utf8'));
    check('Export includes the boss counts', JSON.stringify(exported.bosses.bale) === '{"tags":2,"kills":4}');
    await open({ ...board, bosses: { bale: { tags: '3', kills: -2 }, nobody: 'x' }, ui: { ...board.ui, bossId: 'no-such-boss' } });
    sv = await saved();
    check('Bad saved values are cleaned up; an unknown boss page falls back to the board',
        JSON.stringify(sv.bosses.bale) === '{"tags":3,"kills":0}' && !('nobody' in sv.bosses) && sv.ui.bossId === null && await page.locator('.boss-grid').count() === 4, JSON.stringify(sv.bosses));
    await open({ ui: { mode: 'loadout', view: 'detail', dmzView: 'bosses' } });
    check('A save from before the Boss Board opens fine (all 0)', (await stats()).join(' | ').startsWith('0/18'));

    // ---------------------------------------------------------------
    console.log('\n7. Pinned header and phone width');
    await open(board);
    await page.evaluate(() => { const p = document.getElementById('rightPanel'); p.scrollTop = p.scrollHeight; });
    await page.waitForTimeout(100);
    const pin = await page.evaluate(() => {
        const h = document.querySelector('.pinned-header').getBoundingClientRect(), p = document.getElementById('rightPanel').getBoundingClientRect();
        return Math.abs(h.top - p.top) <= 2;
    });
    check('The board\'s header (tabs + stat tiles) stays at the top while scrolling', pin);
    await page.setViewportSize({ width: 390, height: 844 });
    await open({ ...board, ui: { ...board.ui, bossId: 'roze' } });
    check('Phone: boss page shows, no sideways scrolling', (await page.locator('.pinned-header h2').textContent()) === 'ROZE'
        && await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await page.screenshot({ path: path.join(outDir, 'boss-phone.png'), fullPage: true });

    console.log('\nJS errors on the page: ' + (errors.length ? '\n  ' + errors.join('\n  ') : 'none'));
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
