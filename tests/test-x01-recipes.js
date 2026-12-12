// Headless browser test: Season 1 X01 3D Printer recipes (the X01-only printer, the new
// FOB supply boxes and keycard, the new materials) on the Blueprints and Notes pages.
// usage: npm test (all suites) or: node tests/test-x01-recipes.js
const { chromium } = require('playwright-core');
const path = require('path');

const projectDir = process.argv[2] || path.resolve(__dirname, '..'); // the app folder (tests/ lives inside it)
const outDir = path.join(__dirname, 'output'); // screenshots and test files (not committed)
require('fs').mkdirSync(outDir, { recursive: true });
const url = 'file:///' + path.join(projectDir, 'index.html').split(path.sep).join('/');
const KEY = 'mw4-tracker-v1';

// The approved recipes (researched 28 Nov 2026). Kept here on purpose, separate from
// mw4-data.js, so a wrong edit to the data is caught.
const X01 = {
    '3.5-Plate Armor Vest': ['ultra', { 'Specter Fabric Sample': 1, 'Power Regulator': 2, 'Structural Alloy': 5 }],
    'Argonaut Armor': ['ultra', { 'Specter Fabric Sample': 1, 'Alloyed Plating': 2, 'High-Tenacity Fibers': 5 }],
    'Survivor Box (X01)': ['ultra', { 'SR-16 Bio Agent Sample': 1, 'Ballistic Fabric': 2, 'High-Tenacity Fibers': 3 }],
    'Encodable Blank Keycard': ['epic', { 'Printed Circuit Board': 6, 'Control Unit': 8 }],
    'Staff Emergency Exfil Keycard (X01)': ['epic', { 'CPU': 2, 'Printed Circuit Board': 4, 'Control Unit': 8 }],
    'Experimental Compounds': ['legendary', { 'Volatile Explosives': 2, 'Binding Catalyst': 5 }],
    'Military Composites': ['legendary', { 'Nylon Laminate': 2, 'Nylon Cloth': 5 }],
    'Nano-Structured Alloy': ['legendary', { 'Turned Components': 2, 'Structural Alloy': 5 }],
    'Prototype RF Module': ['legendary', { 'Power Regulator': 2, 'CPU': 5 }]
};
const FOB = { // [category, rarity, recipe]
    'Consumable Box': ['FIELD UPGRADES', 'epic', { 'Synthetics': 120, 'High-Tenacity Fibers': 2, 'Biomaterials': 4 }],
    'Medical Box': ['FIELD UPGRADES', 'legendary', { 'Metals': 100, 'Stabilized Reagents': 1, 'Binding Catalyst': 4 }],
    'Hazmat Box': ['FIELD UPGRADES', 'legendary', { 'Synthetics': 120, 'Alloyed Plating': 1, 'Nylon Cloth': 4 }],
    'Survivor Box': ['FIELD UPGRADES', 'ultra', { 'SR-16 Bio Agent Sample': 1, 'Stabilized Reagents': 3, 'Nitro Compounds': 6 }],
    'Utility Box': ['FIELD UPGRADES', 'ultra', { 'Nano-Structured Alloy': 1, 'Comms Module': 2, 'Printed Circuit Board': 6 }],
    'Staff Emergency Exfil Keycard': ['CONSUMABLES', 'epic', { 'Electronics': 80, 'Printed Circuit Board': 6, 'Control Unit': 10 }]
};

let pass = 0, fail = 0;
const check = (label, ok, detail = '') => {
    if (ok) { pass++; console.log('  PASS ' + label); }
    else { fail++; console.log('  FAIL ' + label + (detail ? '  -> ' + detail : '')); }
};
const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());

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
    const card = (name) => page.locator('.recipe-card', { has: page.locator('.bp-card-name', { hasText: new RegExp(`^${name.replace(/[.()]/g, '\\$&')}$`, 'i') }) });
    const shop = page.locator('.shop-section');
    const rowNeed = async (name) => {
        const r = shop.locator('.mat-row', { has: page.locator('.mat-name', { hasText: new RegExp(`^${name.replace(/[.()]/g, '\\$&')}$`, 'i') }) });
        return (await r.count()) ? Number(await r.locator('.mat-need input').inputValue()) : null;
    };
    const craftChip = (name) => page.locator('.craft-chip', { has: page.locator('.craft-chip-name', { hasText: new RegExp(`^${name.replace(/[.()]/g, '\\$&')}$`, 'i') }) });

    await page.goto(url);

    // ---------------------------------------------------------------
    console.log('\n1. Data file');
    const d = await page.evaluate(() => window.MW4_TRACKER_DATA.dmzSettings);
    const catalogItem = (cat, name) => (d.recipeCatalog[cat] || []).find(i => i.name === name);
    check('Printer tabs end X01 PRINTER, INGREDIENTS, SPECIAL', d.recipeCategories.slice(-3).join() === 'X01 PRINTER,INGREDIENTS,SPECIAL', d.recipeCategories.join());
    // Ingredients tab (audit 12 Dec 2026): 6 Uncommon (20 + 20 base) and 8 Epic (100 base + 3 of a Rare)
    const ING = {
        'Biomaterials': ['uncommon', { Synthetics: 20, Chemicals: 20 }], 'Control Unit': ['uncommon', { Electronics: 20, Metals: 20 }],
        'Detonators': ['uncommon', { Electronics: 20, Chemicals: 20 }], 'Electronic Sensors': ['uncommon', { Synthetics: 20, Electronics: 20 }],
        'Reactive Metals': ['uncommon', { Chemicals: 20, Metals: 20 }], 'Rigid Synthetics': ['uncommon', { Synthetics: 20, Metals: 20 }],
        'Alloyed Plating': ['epic', { Metals: 100, 'Structural Alloy': 3 }], 'Ballistic Fabric': ['epic', { Synthetics: 100, 'High-Tenacity Fibers': 3 }],
        'Comms Module': ['epic', { Electronics: 100, CPU: 3 }], 'Nylon Laminate': ['epic', { Synthetics: 100, 'Nylon Cloth': 3 }],
        'Power Regulator': ['epic', { Electronics: 100, 'Printed Circuit Board': 3 }], 'Stabilized Reagents': ['epic', { Chemicals: 100, 'Binding Catalyst': 3 }],
        'Turned Components': ['epic', { Metals: 100, 'Stock Rod': 3 }], 'Volatile Explosives': ['epic', { Chemicals: 100, 'Nitro Compounds': 3 }]
    };
    const ingWrong = Object.entries(ING).filter(([n, [rar, rec]]) => !catalogItem('INGREDIENTS', n) || catalogItem('INGREDIENTS', n).rarity !== rar || !same(d.craftingRecipes[n] || {}, rec)).map(([n]) => n);
    check('INGREDIENTS tab: all 14 recipes, right rarity and cost', d.recipeCatalog['INGREDIENTS'].length === 14 && !ingWrong.length, ingWrong.join(', '));
    // Special tab (Season 1 Reloaded): Seasonal Contraband only, all Legendary
    const SPECIAL = { 'Self-Revive Kit (Special)': 2, 'Revive Pistol (Special)': 3, 'Large Backpack (Special)': 5, '3-Plate Armor Vest (Special)': 5, 'Advanced UAV (Special)': 5, 'Parachute (Special)': 8 };
    const spWrong = Object.entries(SPECIAL).filter(([n, c]) => !catalogItem('SPECIAL', n) || catalogItem('SPECIAL', n).rarity !== 'legendary'
        || !same(d.craftingRecipes[n] || {}, { 'Seasonal Contraband': c }) || !/check the printer/.test(catalogItem('SPECIAL', n).note)).map(([n]) => n);
    check('SPECIAL tab: 6 Seasonal Contraband recipes, Legendary, flagged "check the printer"', d.recipeCatalog['SPECIAL'].length === 6 && !spWrong.length, spWrong.join(', '));
    check('The regular Self-Revive Kit recipe is unchanged', same(d.craftingRecipes['Self-Revive Kit'], { Biomaterials: 5, 'Binding Catalyst': 3, 'Stabilized Reagents': 1 }));
    check('Seasonal Contraband is a Rare material', (d.materialCatalog.SEASONAL || []).some(m => m.name === 'Seasonal Contraband' && m.rarity === 'rare'));
    const x01Wrong = Object.entries(X01).filter(([n, [rar, rec]]) => !catalogItem('X01 PRINTER', n) || catalogItem('X01 PRINTER', n).rarity !== rar || !same(d.craftingRecipes[n] || {}, rec)).map(([n]) => n);
    check('All 9 X01 printer recipes: right rarity and cost', d.recipeCatalog['X01 PRINTER'].length === 9 && !x01Wrong.length, x01Wrong.join(', '));
    const fobWrong = Object.entries(FOB).filter(([n, [cat, rar, rec]]) => !catalogItem(cat, n) || catalogItem(cat, n).rarity !== rar || !same(d.craftingRecipes[n] || {}, rec)).map(([n]) => n);
    check('6 new FOB recipes (4 boxes + Utility Box + Exfil Keycard): right category, rarity and cost', !fobWrong.length, fobWrong.join(', '));
    const mats = Object.values(d.materialCatalog).flat().filter(m => typeof m === 'object');
    check('New materials: Specter Fabric Sample and SR-16 Bio Agent Sample (Legendary)',
        ['Specter Fabric Sample', 'SR-16 Bio Agent Sample'].every(n => (mats.find(m => m.name === n) || {}).rarity === 'legendary'));
    check('Corrected: Radiation Blockers = Chemicals 30 + Biomaterials 3', same(d.craftingRecipes['Radiation Blockers'], { 'Chemicals': 30, 'Biomaterials': 3 }));
    check('Corrected: Self-Revive Kit adds 1 Stabilized Reagents', same(d.craftingRecipes['Self-Revive Kit'], { 'Biomaterials': 5, 'Binding Catalyst': 3, 'Stabilized Reagents': 1 }));
    const allMats = new Set(Object.values(d.materialCatalog).flat().map(m => (typeof m === 'string' ? m : m.name)));
    const unknown = Object.entries(d.craftingRecipes).flatMap(([n, r]) => Object.keys(r).filter(m => !allMats.has(m)).map(m => `${n}: ${m}`));
    check('Every recipe uses known material names', !unknown.length, unknown.join(', '));

    // ---------------------------------------------------------------
    console.log('\n2. An existing save picks up the new recipes');
    await open({ ui: { mode: 'loadout', view: 'detail', dmzView: 'blueprints' } }); // fresh: everything seeded
    const fresh = await saved();
    // An older save: every recipe seeded before this update, a couple ticked, one deleted
    const oldIds = fresh.seededRecipes.filter(id => !/X01 PRINTER::|INGREDIENTS::|SPECIAL::|CONSUMABLE BOX|MEDICAL BOX|HAZMAT BOX|SURVIVOR BOX|UTILITY BOX|STAFF EMERGENCY/.test(id));
    const oldGear = fresh.gear.filter(g => oldIds.includes(`${g.category}::${g.name}`.toUpperCase()) && g.name !== 'DDOS')
        .map(g => (g.name === 'PAIN KILLERS' ? { ...g, obtained: true } : g));
    await open({ gear: oldGear, seededRecipes: oldIds, catalogVersion: 2, ui: { mode: 'loadout', view: 'detail', dmzView: 'blueprints' } });
    const sv = await saved();
    const has = (cat, name) => sv.gear.some(g => g.category === cat && g.name.toUpperCase() === name.toUpperCase());
    check('All 9 X01 printer recipes were added', Object.keys(X01).every(n => has('X01 PRINTER', n)));
    check('All 6 new FOB recipes were added', Object.entries(FOB).every(([n, [cat]]) => has(cat, n)));
    check('INGREDIENTS (14) and SPECIAL (6) recipes were added to an older save', sv.gear.filter(g => g.category === 'INGREDIENTS').length === 14
        && sv.gear.filter(g => g.category === 'SPECIAL').length === 6);
    check('New ones start as NEED (not obtained)', sv.gear.filter(g => ['X01 PRINTER', 'INGREDIENTS', 'SPECIAL'].includes(g.category)).every(g => !g.obtained));
    check('The regular Self-Revive Kit is still one entry in CONSUMABLES', sv.gear.filter(g => g.category === 'CONSUMABLES' && g.name === 'SELF-REVIVE KIT').length === 1);
    check('Your ticks are kept (Pain Killers obtained)', sv.gear.find(g => g.name === 'PAIN KILLERS').obtained === true);
    check('A recipe you deleted stays deleted (DDOS)', !sv.gear.some(g => g.name === 'DDOS'));

    // ---------------------------------------------------------------
    console.log('\n3. Blueprints page');
    const x01Heading = page.locator('.recipe-heading', { hasText: /^X01 PRINTER/ });
    check('"X01 PRINTER" section with 0/9', await x01Heading.count() === 1 && (await x01Heading.locator('.recipe-count').textContent()) === '0/9');
    const x01Cards = await x01Heading.evaluate(h => [...h.nextElementSibling.querySelectorAll('.bp-card-name')].map(n => n.textContent.toUpperCase()));
    check('Its 9 cards are there', x01Cards.length === 9 && Object.keys(X01).every(n => x01Cards.includes(n.toUpperCase())), x01Cards.join(', '));
    check('Argonaut Armor shows its note and Ultra rarity', (await card('Argonaut Armor').locator('.bp-card-note').textContent()).startsWith('X01 printer only.')
        && await card('Argonaut Armor').evaluate(e => e.classList.contains('rarity-ultra')));
    check('Consumable Box says how to unlock it ("Unlock: X01 Orders page 2")', (await card('Consumable Box').locator('.bp-card-note').textContent()).startsWith('Unlock: X01 Orders page 2'));
    check('Older recipes have no note (Medkit)', await card('Medkit').locator('.bp-card-note').count() === 0);
    // Checked in game (1 Dec 2026): the FOB keycard comes from DMZ Orders; the two boxes are found in game
    const note = async (name) => card(name).first().locator('.bp-card-note').textContent();
    const keycardNote = await note('Staff Emergency Exfil Keycard');
    check('FOB Staff Emergency Exfil Keycard: unlocked through DMZ Orders, no "check in game" warning',
        keycardNote.startsWith('Unlock: DMZ Orders (X01 Orders page 4)') && !/check in game|X01 printer only/i.test(keycardNote), keycardNote);
    const survivorNote = await note('Survivor Box'), utilityNote = await note('Utility Box');
    check('Survivor Box and Utility Box: "recipe found in game", no "one site" warning',
        survivorNote.startsWith('Unlock: recipe found in game') && utilityNote.startsWith('Unlock: recipe found in game')
        && !/one site|check in game/i.test(survivorNote), `${survivorNote} | ${utilityNote}`);
    await card('Argonaut Armor').locator('.recipe-check').check();
    check('Ticking works (X01 PRINTER 1/9)', (await x01Heading.locator('.recipe-count').textContent()) === '1/9');
    await x01Heading.scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(outDir, 'x01-blueprints.png') });
    const spHeading = page.locator('.recipe-heading', { hasText: /^SPECIAL/ });
    const ingHeading = page.locator('.recipe-heading', { hasText: /^INGREDIENTS/ });
    check('"INGREDIENTS" section with 0/14 and "SPECIAL" section with 0/6', (await ingHeading.locator('.recipe-count').textContent()) === '0/14'
        && (await spHeading.locator('.recipe-count').textContent()) === '0/6');
    const spNote = await spHeading.evaluate(h => [...h.nextElementSibling.querySelectorAll('.bp-card-note')].map(n => n.textContent));
    check('Special cards say their Seasonal Contraband cost', spNote.length === 6 && spNote.every(n => /^Special tab: \d Seasonal Contraband/.test(n)), spNote.join(' | '));
    await spHeading.scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(outDir, 'special-blueprints.png') });
    await card('Consumable Box').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(outDir, 'x01-field-upgrades.png') });

    // ---------------------------------------------------------------
    console.log('\n4. "Crafting for" adds their materials to the shopping list');
    await open({ ui: { mode: 'loadout', view: 'detail', dmzView: 'notes' } });
    check('X01 PRINTER group in the picker', await page.locator('.mat-group-label', { hasText: /^X01 PRINTER$/ }).count() === 1);
    await craftChip('Argonaut Armor').click();
    check('Argonaut Armor → Specter Fabric Sample 1, Alloyed Plating 2, High-Tenacity Fibers 5',
        (await rowNeed('Specter Fabric Sample')) === 1 && (await rowNeed('Alloyed Plating')) === 2 && (await rowNeed('High-Tenacity Fibers')) === 5);
    await craftChip('Survivor Box (X01)').click();
    await craftChip('Survivor Box').click();
    check('Both Survivor Boxes add up: SR-16 2, Ballistic Fabric 2, Stabilized Reagents 3, Nitro Compounds 6, HTF 8',
        (await rowNeed('SR-16 Bio Agent Sample')) === 2 && (await rowNeed('Ballistic Fabric')) === 2 && (await rowNeed('Stabilized Reagents')) === 3
        && (await rowNeed('Nitro Compounds')) === 6 && (await rowNeed('High-Tenacity Fibers')) === 8);
    await craftChip('Consumable Box').click();
    check('Consumable Box adds 120 Synthetics', (await rowNeed('Synthetics')) === 120);
    const top = await shop.locator('.mat-row .mat-name').first().textContent();
    check('New Legendary samples sort with the rarest at the top', /SPECTER FABRIC SAMPLE|SR-16 BIO AGENT SAMPLE/.test(top), top);
    await shop.scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(outDir, 'x01-shopping-list.png') });

    console.log('\nJS errors on the page: ' + (errors.length ? '\n  ' + errors.join('\n  ') : 'none'));
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
