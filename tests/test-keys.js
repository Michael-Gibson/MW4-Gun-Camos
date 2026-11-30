// Headless browser test: the KEYS tab on DMZ Loadout (search every DMZ key; a page per key
// with exactly where its door is and how to get the key).
// usage: npm test (all suites) or: node tests/test-keys.js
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
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(m.text()); });

    const open = async (seed) => {
        await page.evaluate(([KEY, seed]) => localStorage.setItem(KEY, JSON.stringify(seed)), [KEY, seed]);
        await page.reload();
    };
    const saved = () => page.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)), KEY);
    const keysPage = (ui = {}) => ({ ui: { mode: 'loadout', view: 'detail', dmzView: 'keys', dmzGun: null, keyId: null, keySearch: '', keyMap: 'all', ...ui } });
    const search = () => page.locator('.key-search');
    const type = async (text) => { await search().fill(text); };
    const names = () => page.locator('.key-row .key-name').allTextContents();
    const count = () => page.locator('.key-count').textContent();
    const row = (name) => page.locator('.key-row', { has: page.locator('.key-name', { hasText: new RegExp(`^${name.replace(/[.()'-]/g, '\\$&')}$`) }) });
    const sectionText = (title) => page.locator('.key-section', { has: page.locator('.camo-section', { hasText: title }) }).innerText();

    await page.goto(url);

    // ---------------------------------------------------------------
    console.log('\n1. Data file');
    const keys = await page.evaluate(() => window.MW4_TRACKER_DATA.dmzSettings.keys);
    check('89 keys (74 Hajin, 15 X01), unique ids', keys.length === 89 && new Set(keys.map(k => k.id)).size === 89
        && keys.filter(k => k.map === 'hajin').length === 74 && keys.filter(k => k.map === 'x01').length === 15);
    const get = (id) => keys.find(k => k.id === id) || {};
    check('Counting Room Vault: F4, Epic, Operation Silent Ledger', get('counting-room-vault').grids.join() === 'F4' && get('counting-room-vault').rarity === 'epic'
        && get('counting-room-vault').source.includes('Silent Ledger'));
    check('Every X01 key says which floor', keys.filter(k => k.map === 'x01').every(k => k.floor));
    check('Every key has a door/use, directions and a source', keys.every(k => k.opens && k.directions && k.source));

    // ---------------------------------------------------------------
    console.log('\n2. The KEYS tab and list');
    await open({ ui: { mode: 'loadout', view: 'detail', dmzView: 'weapons', dmzGun: null } });
    await page.locator('.pinned-header .view-toggle .segment', { hasText: /^KEYS$/ }).click();
    check('KEYS is the 5th DMZ Loadout tab', (await page.locator('.pinned-header .view-toggle .segment').allTextContents()).join() ===
        'WEAPONS & MANUALS,BLUEPRINTS & RECIPES,NOTES & MATERIALS,BOSS BOARD,KEYS,MAP' && (await saved()).ui.dmzView === 'keys');
    check('All 89 keys listed', (await names()).length === 89 && (await count()) === '89 keys');
    const headings = await page.locator('.key-group-heading').evaluateAll(hs => hs.map(h => h.firstChild.textContent));
    check('Grouped by map and area (Hajin first, X01 after)', headings[0] === 'HAJIN · Chang-san Air Base' && headings.some(h => h === 'X01 · Deep Vault')
        && headings.findIndex(h => h.startsWith('X01')) > headings.findLastIndex(h => h.startsWith('HAJIN')), headings.join(' | '));
    check('A row shows name, grid, what it opens and rarity', (await row('Counting Room Vault').locator('.key-grid').textContent()) === 'F4'
        && (await row('Counting Room Vault').locator('.key-row-opens').textContent()).startsWith('The Heavenly Luck Casino counting room')
        && (await row('Counting Room Vault').locator('.rarity-tag').textContent()) === 'EPIC');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(outDir, 'keys-list.png') });

    // ---------------------------------------------------------------
    console.log('\n3. Search');
    await search().click();
    await page.keyboard.type('counting');
    check('"counting" → just the Counting Room Vault', (await names()).join() === 'Counting Room Vault', (await names()).join());
    check('Count says "1 of 89 keys match "counting""', (await count()) === '1 of 89 keys match "counting"', await count());
    check('The search box keeps focus while typing', await page.evaluate(() => document.activeElement.classList.contains('key-search')));
    await type('casino');
    const casino = await names();
    check('"casino" finds the casino keys (Counting Room Vault, Vault Armory, Jin-Tae\'s lounge)', ['Counting Room Vault', 'Vault Armory', 'Jin-Tae\'s Private Lounge'].every(n => casino.includes(n)), casino.join(', '));
    await type('F4');
    const f4 = await names();
    check('A grid square ("F4") finds keys in that square', f4.length >= 5 && f4.includes('Counting Room Vault') && f4.includes('Small Test Chamber'), f4.join(', '));
    await type('train depot');
    check('Other spellings are searched ("train depot" → Rail Depot Storage)', (await names()).includes('Rail Depot Storage'));
    await type('DEEP VAULT');
    const dv = await names();
    check('Not case-sensitive ("DEEP VAULT" → Deep Vault 301, 106, 406)', ['Deep Vault 301', 'Deep Vault 106', 'Deep Vault 406'].every(n => dv.includes(n)), dv.join(', '));
    await type('casino vault');
    check('Several words narrow it down ("casino vault")', (await names()).includes('Counting Room Vault') && !(await names()).includes('Jin-Tae\'s Private Lounge'));
    await type('zzzzqq');
    check('No match → a helpful message', (await names()).length === 0 && (await page.locator('.key-results .bp-empty').textContent()).startsWith('No keys match'));
    await type('');
    check('Clearing the search shows all 89 again', (await names()).length === 89);

    // ---------------------------------------------------------------
    console.log('\n4. HAJIN / X01 filter');
    await page.locator('.key-map-toggle .segment', { hasText: /^X01$/ }).click();
    check('X01 → 15 keys, all X01', (await names()).length === 15 && (await count()) === '15 keys');
    await type('vault');
    const x01vault = await names();
    check('X01 + "vault" → only X01 vault keys', x01vault.length >= 4 && x01vault.every(n => keys.find(k => k.name === n).map === 'x01'), x01vault.join(', '));
    await page.locator('.key-map-toggle .segment', { hasText: /^HAJIN$/ }).click();
    check('HAJIN + "vault" → only Hajin keys, and the search box keeps its text', (await search().inputValue()) === 'vault'
        && (await names()).every(n => keys.find(k => k.name === n).map === 'hajin') && (await names()).includes('Counting Room Vault'));
    await page.locator('.key-map-toggle .segment', { hasText: /^ALL$/ }).click();
    await type('');

    // ---------------------------------------------------------------
    console.log('\n5. A key\'s page (Counting Room Vault)');
    await row('Counting Room Vault').scrollIntoViewIfNeeded();
    const listScroll = await page.evaluate(() => document.getElementById('rightPanel').scrollTop);
    await row('Counting Room Vault').click();
    check('Opens with back button, name, rarity and "HAJIN · Cheongun Village"', (await page.locator('.pinned-header .back-button').textContent()) === '← All keys'
        && (await page.locator('.pinned-header h2').textContent()) === 'Counting Room Vault' && (await page.locator('.pinned-header .rarity-tag').textContent()) === 'EPIC'
        && (await page.locator('.pinned-header .panel-subtitle').textContent()) === 'HAJIN · Cheongun Village');
    const whereText = await sectionText('WHERE TO GO');
    check('Where to go: grid F4 + step-by-step directions', whereText.includes('Grid square') && whereText.includes('F4') && whereText.includes('Heavenly Luck Casino main floor'), whereText);
    check('What it opens', (await sectionText('WHAT IT OPENS')).includes('counting room'));
    const getText = await sectionText('HOW TO GET THE KEY');
    check('How to get the key + "single use" note', getText.includes('Operation Silent Ledger') && getText.includes('single use'), getText);
    await page.screenshot({ path: path.join(outDir, 'keys-detail.png') });
    await page.reload();
    check('Reload keeps you on the key\'s page', (await page.locator('.pinned-header h2').textContent()) === 'Counting Room Vault');
    await open(keysPage({ keySearch: 'casino' }));
    await row('Counting Room Vault').click();
    await page.locator('.pinned-header .back-button').click();
    check('"← All keys" goes back with your search still in the box', (await search().inputValue()) === 'casino' && (await names()).includes('Counting Room Vault'));
    await type('');
    await row('Counting Room Vault').scrollIntoViewIfNeeded();
    const s1 = await page.evaluate(() => document.getElementById('rightPanel').scrollTop);
    await row('Counting Room Vault').click();
    await page.locator('.pinned-header .back-button').click();
    const s2 = await page.evaluate(() => document.getElementById('rightPanel').scrollTop);
    check('…and to the same spot in the list', Math.abs(s2 - s1) <= 5, `${s1} → ${s2} (first visit ${listScroll})`);

    // ---------------------------------------------------------------
    console.log('\n6. Other key pages');
    await open(keysPage({ keyId: 'deep-vault-301' }));
    check('Deep Vault 301 (X01): subtitle shows the floor, custom uses line', (await page.locator('.pinned-header .panel-subtitle').textContent()) === 'X01 · Deep Vault · Data Center floor'
        && (await sectionText('HOW TO GET THE KEY')).includes('Gate: not used up'));
    await open(keysPage({ keyId: 'field-depot' }));
    check('Field Depot: "Also called" and a ⚠ note', (await sectionText('ALSO CALLED')).includes('Field Depot - B5') && (await page.locator('.boss-verify').textContent()).startsWith('⚠ Rarity'));
    await open(keysPage({ keyId: 'police-station-armory' }));
    check('Police Station Armory: several grid squares + "Other sites" note', (await page.locator('.key-where .key-grid').allTextContents()).join() === 'F4,H5,D3,C5'
        && (await sectionText('WHERE TO GO')).includes('Other sites:'));
    await open(keysPage({ keyId: 'hotel-lucera-lobby' }));
    check('A key with no known rarity says "RARITY ?"', (await page.locator('.pinned-header .rarity-tag').textContent()) === 'RARITY ?');
    await open(keysPage());
    await row('Iskra\'s Control Room').focus();
    await page.keyboard.press('Enter');
    check('Keyboard: Enter on a key opens it', (await page.locator('.pinned-header h2').textContent()) === 'Iskra\'s Control Room');

    // ---------------------------------------------------------------
    console.log('\n7. Saved, other tabs, bad values');
    await open(keysPage({ keySearch: 'reactor', keyMap: 'hajin' }));
    check('Search text and HAJIN filter are remembered after a reload', (await search().inputValue()) === 'reactor'
        && await page.locator('.key-map-toggle .segment.active', { hasText: /^HAJIN$/ }).count() === 1 && (await names()).includes('Reactor DRC Locker'));
    await open(keysPage({ keyId: 'no-such-key', keyMap: 'moon', keySearch: 5 }));
    const sv = await saved();
    check('Unknown key, filter or search fall back safely', sv.ui.keyId === null && sv.ui.keyMap === 'all' && sv.ui.keySearch === '' && (await names()).length === 89);
    await page.locator('.pinned-header .view-toggle .segment', { hasText: /^BOSS BOARD$/ }).click();
    await page.locator('.pinned-header .view-toggle .segment', { hasText: /^KEYS$/ }).click();
    check('Switching tabs and back opens the list', await page.locator('.key-results').count() === 1);

    // ---------------------------------------------------------------
    console.log('\n8. Pinned search bar and phone width');
    await page.evaluate(() => { const p = document.getElementById('rightPanel'); p.scrollTop = p.scrollHeight; });
    await page.waitForTimeout(100);
    const pinned = await page.evaluate(() => {
        const h = document.querySelector('.pinned-header').getBoundingClientRect(), p = document.getElementById('rightPanel').getBoundingClientRect();
        const s = document.querySelector('.pinned-header .key-search').getBoundingClientRect();
        return Math.abs(h.top - p.top) <= 2 && s.top >= p.top && s.bottom <= p.bottom;
    });
    check('The search bar stays at the top while you scroll the list', pinned);
    await page.setViewportSize({ width: 390, height: 844 });
    await open(keysPage({ keySearch: 'vault' }));
    check('Phone: search works, no sideways scrolling', (await names()).length > 3 && await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await page.screenshot({ path: path.join(outDir, 'keys-phone.png') });

    console.log('\nJS errors on the page: ' + (errors.length ? '\n  ' + errors.join('\n  ') : 'none'));
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
