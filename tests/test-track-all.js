// Headless browser test: track many materials at once on Notes & Materials
// (+ ALL PRINTER MATERIALS, + FOR MY RECIPES, the button on the empty shopping list, UNDO).
// usage: npm test (all suites) or: node tests/test-track-all.js
const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');
const vm = require('vm');

const projectDir = process.argv[2] || path.resolve(__dirname, '..'); // the app folder (tests/ lives inside it)
const outDir = path.join(__dirname, 'output'); // screenshots (not committed)
fs.mkdirSync(outDir, { recursive: true });
const url = 'file:///' + path.join(projectDir, 'index.html').split(path.sep).join('/');
const KEY = 'mw4-tracker-v1';

let pass = 0, fail = 0;
const check = (label, ok, detail = '') => {
    if (ok) { pass++; console.log('  PASS ' + label); }
    else { fail++; console.log('  FAIL ' + label + (detail ? '  -> ' + detail : '')); }
};

// What the buttons should add, worked out from the data file itself
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(projectDir, 'mw4-data.js'), 'utf8') + ';this.__d = dmzSettings;', ctx);
const recipes = ctx.__d.craftingRecipes;
const up = (s) => s.trim().toUpperCase();
const usedBy = (names) => [...new Set(Object.entries(recipes).filter(([n]) => !names || names.includes(up(n)))
    .flatMap(([, mats]) => Object.keys(mats).map(up)))].sort();
const ALL = usedBy();

(async () => {
    const browser = await chromium.launch({ channel: 'msedge', headless: true });
    const context = await browser.newContext({ viewport: { width: 1400, height: 900 }, timezoneId: 'America/Los_Angeles' });
    const sample = JSON.parse(fs.readFileSync(path.join(__dirname, 'samples', 'live-events.json'), 'utf8'));
    await context.addInitScript((sample) => {
        Object.defineProperty(window, 'MW4_LIVE_EVENTS', { get: () => sample, set: () => {}, configurable: true });
    }, sample);
    const page = await context.newPage();
    await page.clock.install({ time: new Date('2026-12-21T12:00:00-08:00') });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(m.text()); });

    const saved = () => page.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)), KEY);
    await page.goto(url);
    const fresh = await saved();
    // tracked: [[name, have, need?, auto?]]; recipes: names you have; crafting: [[name, qty]]
    const open = async ({ tracked = [], have = [], crafting = [] } = {}) => {
        const seed = {
            ...fresh,
            gear: fresh.gear.map(g => ({ ...g, obtained: have.includes(g.name) })),
            materials: {
                tracked: tracked.map(([name, n, need = 0, auto = false]) => ({ name, have: n, need, ...(auto ? { auto: true } : {}) })),
                custom: [], crafting: crafting.map(([name, qty]) => ({ name, qty })), trades: []
            },
            ui: { ...fresh.ui, mode: 'loadout', view: 'detail', dmzView: 'notes' }
        };
        await page.evaluate(([KEY, seed]) => localStorage.setItem(KEY, JSON.stringify(seed)), [KEY, seed]);
        await page.reload();
    };
    const bulk = (id) => page.locator(`.mat-bulk-button[data-bulk="${id}"]`);
    const names = async () => (await saved()).materials.tracked.map(t => up(t.name)).sort();
    const toast = () => page.locator('.toast').first();

    console.log(`\n1. The empty shopping list (${ALL.length} printer materials in the data)`);
    check('The data has printer materials to add', ALL.length > 20, String(ALL.length));
    await open();
    check('The empty list offers + ALL PRINTER MATERIALS with a count', (await bulk('empty').textContent()) === `+ ALL PRINTER MATERIALS (${ALL.length})`);
    check('The picker has both buttons', (await bulk('all').textContent()) === `+ ALL PRINTER MATERIALS (${ALL.length})`
        && (await bulk('mine').textContent()) === '+ FOR MY RECIPES (0)');
    check('No recipes ticked: FOR MY RECIPES is off and says why', await bulk('mine').isDisabled() && /Tick the recipes/.test(await bulk('mine').getAttribute('title')));
    await page.screenshot({ path: path.join(outDir, 'track-all-empty.png') });
    await bulk('empty').click();
    check('One click tracks every printer material', (await names()).join() === ALL.join(), (await names()).join());
    check('All start at 0, with no target', (await saved()).materials.tracked.every(t => t.have === 0 && t.need === 0 && !t.auto));
    check('They show as rows on the list', await page.locator('.shop-section .mat-row').count() === ALL.length);
    check('...and as tracked in the picker', await page.locator('.mat-picker .mat-chip.tracked').count() === ALL.length);
    check('The button now says (0) and is off', (await bulk('all').textContent()) === '+ ALL PRINTER MATERIALS (0)' && await bulk('all').isDisabled()
        && /already/.test(await bulk('all').getAttribute('title')));
    check('A message says how many', (await toast().locator('.toast-label').textContent()) === `✓ ${ALL.length} ADDED TO SHOPPING LIST`);
    await page.screenshot({ path: path.join(outDir, 'track-all-added.png') });

    console.log('\n2. UNDO');
    const chem = page.locator('.shop-section .mat-row', { has: page.locator('.mat-name', { hasText: /^CHEMICALS$/ }) });
    await chem.locator('.mat-have input').fill('5');
    await toast().click();
    check('UNDO takes them off again, but keeps one you typed a count into', (await names()).join() === 'CHEMICALS'
        && (await saved()).materials.tracked[0].have === 5, (await names()).join());

    console.log('\n3. With rows already on the list');
    await open({ tracked: [['CHEMICALS', 7], ['GOLD BAR', 2, 4]] });
    check('The count leaves out what\'s on the list already', (await bulk('all').textContent()) === `+ ALL PRINTER MATERIALS (${ALL.length - 1})`);
    check('No empty-list button when the list has rows', await bulk('empty').count() === 0);
    await bulk('all').click();
    let s = await saved();
    check('No double rows', s.materials.tracked.length === ALL.length + 1 && new Set(s.materials.tracked.map(t => up(t.name))).size === s.materials.tracked.length);
    check('Your counts stay (Chemicals 7, Gold Bar 2 of 4)', s.materials.tracked.find(t => t.name === 'CHEMICALS').have === 7
        && JSON.stringify(s.materials.tracked.find(t => t.name === 'GOLD BAR')) === '{"name":"GOLD BAR","have":2,"need":4}');
    await toast().click();
    check('UNDO leaves the rows you had before', (await names()).join() === 'CHEMICALS,GOLD BAR');

    console.log('\n4. FOR MY RECIPES');
    const medkit = usedBy(['MEDKIT']);
    await open({ have: ['MEDKIT'] });
    check(`Medkit ticked: FOR MY RECIPES (${medkit.length})`, (await bulk('mine').textContent()) === `+ FOR MY RECIPES (${medkit.length})`);
    await bulk('mine').click();
    check('It adds what the Medkit costs, nothing else', (await names()).join() === medkit.join(), (await names()).join());
    check('The message says what for', (await toast().locator('.toast-name').textContent()) === 'FOR YOUR RECIPES');
    const both = usedBy(['MEDKIT', 'BIOMATERIALS']);
    await open({ have: ['MEDKIT', 'BIOMATERIALS'] });
    await bulk('mine').click();
    check('With the Biomaterials recipe too, its materials come along', (await names()).join() === both.join() && both.length > medkit.length, (await names()).join());

    console.log('\n5. Next to "Crafting for"');
    await open({ crafting: [['MEDKIT', 1]] });
    const autoRows = (await saved()).materials.tracked.filter(t => t.auto).map(t => t.name).sort();
    check('A picked item adds its rows by itself', autoRows.join() === medkit.join(), autoRows.join());
    check('...so the button counts only the rest', (await bulk('all').textContent()) === `+ ALL PRINTER MATERIALS (${ALL.length - medkit.length})`);
    await bulk('all').click();
    s = await saved();
    check('No double rows, and the picked item\'s rows stay its own', s.materials.tracked.length === ALL.length
        && s.materials.tracked.filter(t => t.auto).map(t => t.name).sort().join() === medkit.join());
    await toast().click();
    check('UNDO keeps the rows the picked item needs', (await names()).join() === medkit.join());

    console.log('\n6. Phone');
    await page.setViewportSize({ width: 390, height: 844 });
    await open();
    check('The page fits the width', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    const fits = await page.locator('.mat-bulk-button').evaluateAll(bs => bs.every(b => b.getBoundingClientRect().right <= window.innerWidth));
    check('Every button fits', fits);
    await bulk('all').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(outDir, 'track-all-phone.png') });

    check('No JS errors', errors.length === 0, errors.join(' | '));
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
