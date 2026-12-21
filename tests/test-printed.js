// Headless browser test: the PRINTED button on 3D Printer recipes (Blueprints cards and the
// "Crafting for" pills): takes the cost off the HAVE counts (parts printed first too), counts the
// print, takes one off "Crafting for", +1 to an ingredient on the list, UNDO, saved.
// usage: npm test (all suites) or: node tests/test-printed.js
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
    await page.clock.install({ time: new Date('2026-12-21T12:00:00-08:00') });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(m.text()); });

    const saved = () => page.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)), KEY);
    await page.goto(url);
    const fresh = await saved();
    // have: { MATERIAL: count }; recipes: names you have; crafting: [[name, qty]]; prints: saved counts
    const open = async ({ have = {}, recipes = [], crafting = [], prints, view = 'blueprints', filter = 'all' }) => {
        const seed = {
            ...fresh,
            gear: fresh.gear.map(g => ({ ...g, obtained: recipes.includes(g.name) })),
            materials: {
                tracked: Object.entries(have).map(([name, n]) => ({ name, have: n, need: 0 })), custom: [],
                crafting: crafting.map(([name, qty]) => ({ name, qty })), trades: []
            },
            ui: { ...fresh.ui, mode: 'loadout', view: 'detail', dmzView: view, bpFilter: filter }
        };
        if (prints === undefined) delete seed.prints;
        else seed.prints = prints;
        await page.evaluate(([KEY, seed]) => localStorage.setItem(KEY, JSON.stringify(seed)), [KEY, seed]);
        await page.reload();
    };
    const exact = (name) => new RegExp(`^${name.replace(/[.()]/g, '\\$&')}$`, 'i');
    const card = (name) => page.locator('.recipe-card', { has: page.locator('.bp-card-name', { hasText: exact(name) }) });
    const pill = (name) => page.locator('.craft-pill', { has: page.locator('.craft-pill-name', { hasText: exact(name) }) });
    const button = (where) => where.locator('.printed-button');
    const shown = async (where) => await button(where).count() > 0 && await button(where).isVisible();
    const counts = async () => Object.fromEntries((await saved()).materials.tracked.map(t => [t.name, t.have]));
    const toast = () => page.locator('.toast').first();

    console.log('\n1. On the recipe cards');
    // Medkit = 30 Chemicals + 1 Binding Catalyst + 5 Biomaterials
    const medkit = { CHEMICALS: 30, 'BINDING CATALYST': 1, BIOMATERIALS: 5 };
    await open({ recipes: ['MEDKIT'] });
    check('Nothing on your list: no PRINTED buttons', await page.locator('.printed-button').count() === 0);
    check('A save from before PRINTED loads with no prints', JSON.stringify((await saved()).prints) === '{}');
    await open({ have: medkit });
    check('Materials but no recipe: no button', !(await shown(card('Medkit'))));
    await open({ have: { ...medkit, CHEMICALS: 29 }, recipes: ['MEDKIT'] });
    check('One short: no button', !(await shown(card('Medkit'))));
    await open({ have: medkit, recipes: ['MEDKIT'] });
    check('READY: the card has ✓ PRINTED', await shown(card('Medkit')) && (await button(card('Medkit')).textContent()) === '✓ PRINTED');
    check('Only cards you can print have one', await page.locator('.printed-button').count() === 1);
    await page.locator('.right-panel, #rightPanel').first().screenshot({ path: path.join(outDir, 'printed-card.png') });
    await button(card('Medkit')).click();
    let c = await counts();
    check('The cost comes off your HAVE counts', c.CHEMICALS === 0 && c['BINDING CATALYST'] === 0 && c.BIOMATERIALS === 0, JSON.stringify(c));
    check('The print is counted and saved', (await saved()).prints.MEDKIT === 1);
    check('The card says PRINTED ×1', (await card('Medkit').locator('.print-count').textContent()) === 'PRINTED ×1');
    check('No button now (nothing left to print another)', !(await shown(card('Medkit'))));
    check('Clicking it didn\'t untick the recipe', await card('Medkit').locator('.recipe-check').isChecked() && (await saved()).gear.find(g => g.name === 'MEDKIT').obtained === true);
    check('A message says what came off', /PRINTED · 1 SO FAR/.test(await toast().locator('.toast-label').textContent())
        && (await toast().locator('.toast-detail').textContent()) === 'Taken off your counts: 1 BINDING CATALYST · 5 BIOMATERIALS · 30 CHEMICALS',
        await toast().textContent());
    await page.screenshot({ path: path.join(outDir, 'printed-toast.png') });
    await toast().click();
    c = await counts();
    check('UNDO puts the counts back', c.CHEMICALS === 30 && c['BINDING CATALYST'] === 1 && c.BIOMATERIALS === 5, JSON.stringify(c));
    check('UNDO uncounts the print', (await saved()).prints.MEDKIT === undefined && await card('Medkit').locator('.print-count').count() === 0);
    check('The button is back', await shown(card('Medkit')));

    await open({ have: { CHEMICALS: 60, 'BINDING CATALYST': 2, BIOMATERIALS: 10 }, recipes: ['MEDKIT'] });
    await button(card('Medkit')).click();
    check('Enough for two: the button stays after the first', await shown(card('Medkit')));
    await button(card('Medkit')).click();
    check('Two prints: PRINTED ×2, counts at 0', (await card('Medkit').locator('.print-count').textContent()) === 'PRINTED ×2'
        && Object.values(await counts()).every(n => n === 0));
    await page.reload();
    check('The count is kept after a reload', (await card('Medkit').locator('.print-count').textContent()) === 'PRINTED ×2');

    console.log('\n2. Parts printed first, and ingredients');
    // Biomaterials = 20 Synthetics + 20 Chemicals: 2 short, both printed first
    await open({ have: { CHEMICALS: 70, SYNTHETICS: 40, 'BINDING CATALYST': 1, BIOMATERIALS: 3 }, recipes: ['MEDKIT', 'BIOMATERIALS'] });
    check('PRINT PARTS FIRST cards have the button too', await shown(card('Medkit')));
    await button(card('Medkit')).click();
    c = await counts();
    check('The parts\' materials come off as well (all at 0)', Object.values(c).every(n => n === 0), JSON.stringify(c));
    check('Only the Medkit is counted', JSON.stringify((await saved()).prints) === '{"MEDKIT":1}');
    await open({ have: { SYNTHETICS: 20, CHEMICALS: 25, BIOMATERIALS: 2 }, recipes: ['BIOMATERIALS'] });
    await button(card('Biomaterials')).click();
    c = await counts();
    check('Printing an ingredient on your list gives +1 of it', c.BIOMATERIALS === 3 && c.SYNTHETICS === 0 && c.CHEMICALS === 5, JSON.stringify(c));
    check('The message says so', /\+1 BIOMATERIALS on your list/.test(await toast().locator('.toast-detail').textContent()));
    await toast().click();
    c = await counts();
    check('UNDO takes the +1 back too', c.BIOMATERIALS === 2 && c.SYNTHETICS === 20 && c.CHEMICALS === 25, JSON.stringify(c));
    // The same material on two rows (e.g. added by hand twice): both are used
    await open({ recipes: ['MEDKIT'] });
    await page.evaluate(([KEY]) => {
        const s = JSON.parse(localStorage.getItem(KEY));
        s.materials.tracked = [{ name: 'Chemicals', have: 20, need: 0 }, { name: 'CHEMICALS', have: 15, need: 0 }, { name: 'BINDING CATALYST', have: 1, need: 0 }, { name: 'BIOMATERIALS', have: 5, need: 0 }];
        localStorage.setItem(KEY, JSON.stringify(s));
    }, [KEY]);
    await page.reload();
    await button(card('Medkit')).click();
    const rows = (await saved()).materials.tracked.filter(t => t.name.toUpperCase() === 'CHEMICALS').map(t => t.have);
    check('A material on two rows: the cost comes off both (20+15 → 0+5)', rows.join() === '0,5', rows.join());

    console.log('\n3. Saved counts are checked');
    await open({ recipes: ['MEDKIT'], prints: { medkit: '2', 'C4': -3, '': 4, MOLOTOV: 'x' } });
    check('Odd saved counts are cleaned up', JSON.stringify((await saved()).prints) === '{"MEDKIT":2}', JSON.stringify((await saved()).prints));
    check('...and shown', (await card('Medkit').locator('.print-count').textContent()) === 'PRINTED ×2');

    console.log('\n4. CAN PRINT filter');
    await open({ have: medkit, recipes: ['MEDKIT'], filter: 'ready' });
    check('The Medkit is listed', await card('Medkit').count() === 1);
    await button(card('Medkit')).click();
    check('After printing the last one it drops off the list', await card('Medkit').count() === 0
        && (await page.locator('.bp-filter-row .segment').last().textContent()) === 'CAN PRINT (0)');

    console.log('\n5. "Crafting for" on the shopping list');
    await open({ have: { ...medkit, CHEMICALS: 29 }, recipes: ['MEDKIT'], crafting: [['MEDKIT', 2]], view: 'notes' });
    check('Short: the pill has no PRINTED button', !(await shown(pill('Medkit'))));
    const chem = page.locator('.shop-section .mat-row', { has: page.locator('.mat-name', { hasText: exact('Chemicals') }) });
    await chem.locator('.mat-have .step-button').last().click();
    check('+1 Chemical: it shows right away (enough for one of the ×2)', await shown(pill('Medkit')));
    await page.screenshot({ path: path.join(outDir, 'printed-pill.png') });
    await button(pill('Medkit')).click();
    let s = await saved();
    check('One comes off ×2 → ×1', s.materials.crafting.length === 1 && s.materials.crafting[0].qty === 1 && (await pill('Medkit').locator('.craft-qty').textContent()) === '×1');
    check('...and its cost off the counts', s.materials.tracked.every(t => t.have === 0), JSON.stringify(s.materials.tracked));
    check('...and it\'s counted', s.prints.MEDKIT === 1);
    await toast().click();
    s = await saved();
    check('UNDO: ×2 again, counts back', s.materials.crafting[0].qty === 2 && s.materials.tracked.find(t => t.name === 'CHEMICALS').have === 30);
    await open({ have: medkit, recipes: ['MEDKIT'], crafting: [['MEDKIT', 1]], view: 'notes' });
    await button(pill('Medkit')).click();
    check('The last one printed: the pill goes', await pill('Medkit').count() === 0 && (await saved()).materials.crafting.length === 0);
    await toast().click();
    check('UNDO brings the pill back', await pill('Medkit').count() === 1 && (await saved()).materials.crafting[0].qty === 1);
    await open({ have: medkit, crafting: [['MEDKIT', 1]], view: 'notes' });
    check('No recipe yet: no button on the pill', !(await shown(pill('Medkit'))));

    console.log('\n6. Phone');
    await page.setViewportSize({ width: 390, height: 844 });
    await open({ have: { CHEMICALS: 70, SYNTHETICS: 40, 'BINDING CATALYST': 1, BIOMATERIALS: 3 }, recipes: ['MEDKIT', 'BIOMATERIALS'], prints: { MEDKIT: 12 } });
    check('The page fits the width', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    const inside = await card('Medkit').evaluate(c => [...c.querySelectorAll('.print-row > *')].every(x => x.getBoundingClientRect().right <= c.getBoundingClientRect().right + 1));
    check('The button and count stay inside the card', inside);
    await card('Medkit').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(outDir, 'printed-phone.png') });
    await open({ have: medkit, recipes: ['MEDKIT'], crafting: [['MEDKIT', 3]], view: 'notes' });
    check('The pill fits on a phone', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
        && await pill('Medkit').evaluate(p => p.getBoundingClientRect().right <= window.innerWidth));
    await page.screenshot({ path: path.join(outDir, 'printed-pill-phone.png') });

    check('No JS errors', errors.length === 0, errors.join(' | '));
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
