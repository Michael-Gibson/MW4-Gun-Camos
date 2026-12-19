// Headless browser test: "Can I print it now?" (the READY badge on recipes, the item picker, the
// shopping list pills and the CAN PRINT filter, worked out from the HAVE counts).
// usage: npm test (all suites) or: node tests/test-print-ready.js
const { chromium } = require('playwright-core');
const path = require('path');

const projectDir = process.argv[2] || path.resolve(__dirname, '..'); // the app folder (tests/ lives inside it)
const outDir = path.join(__dirname, 'output'); // screenshots (not committed)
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
    const context = await browser.newContext({ viewport: { width: 1400, height: 900 }, timezoneId: 'America/Los_Angeles' });
    const sample = JSON.parse(require('fs').readFileSync(path.join(__dirname, 'samples', 'live-events.json'), 'utf8'));
    await context.addInitScript((sample) => {
        Object.defineProperty(window, 'MW4_LIVE_EVENTS', { get: () => sample, set: () => {}, configurable: true });
    }, sample);
    const page = await context.newPage();
    await page.clock.install({ time: new Date('2026-12-19T12:00:00-08:00') });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(m.text()); });

    const saved = () => page.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)), KEY);
    await page.goto(url);
    const fresh = await saved();
    // have: { MATERIAL: count }; recipes: names you have (all others not); crafting: [[name, qty]]
    const open = async ({ have = {}, recipes = [], crafting = [], trades = [], view = 'blueprints', filter = 'all' }) => {
        const seed = {
            ...fresh,
            gear: fresh.gear.map(g => ({ ...g, obtained: recipes.includes(g.name) })),
            materials: {
                tracked: Object.entries(have).map(([name, n]) => ({ name, have: n, need: 0 })), custom: [],
                crafting: crafting.map(([name, qty]) => ({ name, qty })), trades
            },
            ui: { ...fresh.ui, mode: 'loadout', view: 'detail', dmzView: view, bpFilter: filter }
        };
        await page.evaluate(([KEY, seed]) => localStorage.setItem(KEY, JSON.stringify(seed)), [KEY, seed]);
        await page.reload();
    };
    const exact = (name) => new RegExp(`^${name.replace(/[.()]/g, '\\$&')}$`, 'i');
    const card = (name) => page.locator('.recipe-card', { has: page.locator('.bp-card-name', { hasText: exact(name) }) });
    const chip = (name) => page.locator('.craft-chip', { has: page.locator('.craft-chip-name', { hasText: exact(name) }) });
    const pill = (name) => page.locator('.craft-pill', { has: page.locator('.craft-pill-name', { hasText: exact(name) }) });
    const row = (name) => page.locator('.shop-section .mat-row', { has: page.locator('.mat-name', { hasText: exact(name) }) });
    const badge = async (where) => { // '' when hidden
        const b = where.locator('.print-badge');
        return await b.count() && await b.isVisible() ? b.textContent() : '';
    };
    const tip = (where) => where.getAttribute('title');

    console.log('\n1. On the recipe cards');
    // Medkit = 30 Chemicals + 1 Binding Catalyst + 5 Biomaterials
    const medkit = { CHEMICALS: 30, 'BINDING CATALYST': 1, BIOMATERIALS: 5 };
    await open({ recipes: ['MEDKIT'] });
    check('No counts: no badges at all', await page.locator('.print-badge:visible').count() === 0);
    check('Every recipe card has a badge to fill in', await page.locator('.recipe-card .print-badge').count() === fresh.gear.length);
    check('The tip says the cost and what you\'re short of', /Costs 30 CHEMICALS · 1 BINDING CATALYST · 5 BIOMATERIALS/.test(await tip(card('Medkit')))
        && /Still short: 30 CHEMICALS/.test(await tip(card('Medkit'))), await tip(card('Medkit')));
    await open({ have: medkit, recipes: ['MEDKIT'] });
    check('Exactly enough, and you have the recipe → READY', await badge(card('Medkit')) === 'READY' && /everything to print it/.test(await tip(card('Medkit'))));
    await open({ have: { ...medkit, BIOMATERIALS: 4 }, recipes: ['MEDKIT'] });
    check('One short → no badge, "Still short: 1 BIOMATERIALS"', await badge(card('Medkit')) === '' && /Still short: 1 BIOMATERIALS$/.test(await tip(card('Medkit'))), await tip(card('Medkit')));
    await open({ have: medkit });
    check('Without the recipe → MATERIALS ✓', await badge(card('Medkit')) === 'MATERIALS ✓' && /not the recipe/.test(await tip(card('Medkit'))));
    await card('Medkit').locator('.recipe-check').check();
    check('Ticking the recipe turns it into READY', await badge(card('Medkit')) === 'READY');

    await open({ have: { SYNTHETICS: 200, CHEMICALS: 200, METALS: 200, ELECTRONICS: 200 } });
    const spill = await page.locator('.recipe-card').evaluateAll(cs => cs.filter(c => [...c.querySelectorAll('.bp-card-bottom > *')].some(x => x.getBoundingClientRect().right > c.getBoundingClientRect().right)).length);
    check('The badge never pushes anything out of a card', await page.locator('.print-badge:visible').count() > 20 && spill === 0, `${spill} cards`);

    console.log('\n2. Printing a part first');
    // Biomaterials = 20 Synthetics + 20 Chemicals
    const parts = { CHEMICALS: 70, SYNTHETICS: 40, 'BINDING CATALYST': 1, BIOMATERIALS: 3 };
    await open({ have: parts, recipes: ['MEDKIT', 'BIOMATERIALS'] });
    check('2 Biomaterials short, but you can print them → PRINT PARTS FIRST', await badge(card('Medkit')) === 'PRINT PARTS FIRST');
    check('The card says which', (await card('Medkit').locator('.print-first').textContent()) === 'Print first: 2 BIOMATERIALS');
    await page.locator('.right-panel, #rightPanel').first().screenshot({ path: path.join(outDir, 'print-recipes.png') });
    await open({ have: { ...parts, CHEMICALS: 69 }, recipes: ['MEDKIT', 'BIOMATERIALS'] });
    check('The Chemicals the Medkit needs itself are kept aside (69: only 1 can be printed)', await badge(card('Medkit')) === '' && /Still short: 1 BIOMATERIALS$/.test(await tip(card('Medkit'))), await tip(card('Medkit')));
    await open({ have: parts, recipes: ['MEDKIT'] });
    check('Not without the Biomaterials recipe', await badge(card('Medkit')) === '');
    // 3-Plate Helmet Armor Vest = 2 Nano-Structured Alloy (2 Turned Components + 5 Structural Alloy each) + 4 Alloyed Plating + 10 Reactive Metals
    await open({
        have: { 'TURNED COMPONENTS': 3, 'STRUCTURAL ALLOY': 10, METALS: 100, 'STOCK ROD': 3, 'ALLOYED PLATING': 4, 'REACTIVE METALS': 10 },
        recipes: ['3-PLATE HELMET ARMOR VEST', 'NANO-STRUCTURED ALLOY', 'TURNED COMPONENTS']
    });
    check('Parts of parts work too, in printing order', (await card('3-Plate Helmet Armor Vest').locator('.print-first').textContent()) === 'Print first: 1 TURNED COMPONENTS · 2 NANO-STRUCTURED ALLOY',
        await card('3-Plate Helmet Armor Vest').locator('.print-first').allTextContents().then(t => t.join()));
    await open({ have: { 'PRINTED CIRCUIT BOARD': 6, 'CONTROL UNIT': 8 }, recipes: ['ENCODABLE BLANK KEYCARD'] });
    check('An X01 recipe says to print it at the X01 printer', await badge(card('Encodable Blank Keycard')) === 'READY' && /at the X01 printer/.test(await tip(card('Encodable Blank Keycard'))));

    console.log('\n3. CAN PRINT filter');
    await open({ have: { CHEMICALS: 10, METALS: 10 }, recipes: ['C4', 'MOLOTOV COCKTAIL', 'MEDKIT'] });
    const seg = page.locator('.bp-filter-row .segment').last();
    check('It counts what you can print', (await seg.textContent()) === 'CAN PRINT (2)');
    await seg.click();
    check('It lists only those (recipes you don\'t have are left out)', (await page.locator('.recipe-card .bp-card-name').allTextContents()).sort().join() === 'C4,MOLOTOV COCKTAIL');
    check('Empty groups are hidden', await page.locator('.recipe-heading').count() === 1);
    check('The filter is remembered', (await saved()).ui.bpFilter === 'ready');
    await open({ recipes: ['C4'], filter: 'ready' });
    check('Nothing to print: it says where the counts come from', /Nothing you can print yet.*HAVE counts/.test(await page.locator('.print-hint').textContent()));
    await page.locator('.print-hint button').click();
    check('SHOPPING LIST → opens it', await page.locator('.shop-section').count() === 1);

    console.log('\n4. On Notes & Materials');
    await open({ have: { ...medkit, CHEMICALS: 29 }, recipes: ['MEDKIT'], crafting: [['MEDKIT', 1]], view: 'notes' });
    check('1 Chemical short: no badge on the pill or in the picker', await badge(pill('Medkit')) === '' && await badge(chip('Medkit')) === '');
    await row('Chemicals').locator('.mat-have .step-button').last().click();
    check('+ to 30 → both say READY right away', await badge(pill('Medkit')) === 'READY' && await badge(chip('Medkit')) === 'READY');
    await row('Chemicals').locator('.mat-have input').fill('12');
    check('Typing a lower count takes them off', await badge(pill('Medkit')) === '' && await badge(chip('Medkit')) === '' && await row('Chemicals').locator('.mat-have input').evaluate(n => n === document.activeElement));
    await row('Chemicals').locator('.mat-have input').fill('30');
    await pill('Medkit').locator('.step-button').last().click();
    check('Crafting ×2 needs twice as much: the pill isn\'t READY, the picker (one) is', await badge(pill('Medkit')) === '' && await badge(chip('Medkit')) === 'READY');
    check('The pill\'s tip says what\'s short', /Still short: 30 CHEMICALS · 1 BINDING CATALYST · 5 BIOMATERIALS/.test(await tip(pill('Medkit'))), await tip(pill('Medkit')));
    await open({ have: { 'BINDING CATALYST': 6, BIOMATERIALS: 8, 'ANIMAL TRIAL RECORDS: R-4': 10, CHEMICALS: 30 }, recipes: ['MEDKIT'], crafting: [['MEDKIT', 1]], trades: ['resupply-run-x01/survivor-box'], view: 'notes' });
    check('A trade on the list gets READY too', await badge(page.locator('.trade-pill')) === 'READY' && /everything to trade for it.*this one alone/.test(await page.locator('.trade-pill .craft-pill-name').getAttribute('title')));
    await page.screenshot({ path: path.join(outDir, 'print-notes.png') });
    await chip('Medkit').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(outDir, 'print-picker.png') });

    console.log('\n5. Phone');
    await page.setViewportSize({ width: 390, height: 844 });
    await open({ have: parts, recipes: ['MEDKIT', 'BIOMATERIALS', 'SMOKE GRENADE'], filter: 'ready' });
    check('The page fits the width', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    const bar = await page.locator('.bp-filter-row').evaluate(n => [...n.querySelectorAll('.segment')].every(s => s.getBoundingClientRect().right <= n.getBoundingClientRect().right + 1));
    check('All four filters fit in the panel', bar);
    await page.screenshot({ path: path.join(outDir, 'print-phone.png') });

    check('No JS errors', errors.length === 0, errors.join(' | '));
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
