// Headless browser test: DMZ > TRAIT PLANNER. The trait data (66 traits, rows, trees), picking Majors and
// Minors, what a tree costs, the 18 point limit, the Minor list and its search, Prestige traits, several
// builds (new, duplicate, rename, delete, undo), what's saved, and the phone layout.
// usage: npm test (all suites) or: node tests/test-traits.js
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

    const open = async (builds, ui = {}) => {
        await page.evaluate(([KEY, seed]) => localStorage.setItem(KEY, JSON.stringify(seed)),
            [KEY, { ...(builds ? { traitBuilds: builds } : {}), ui: { mode: 'loadout', view: 'detail', dmzView: 'traits', dmzGun: null, ...ui } }]);
        await page.reload();
        await page.waitForTimeout(150);
    };
    const saved = () => page.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)), KEY);
    const builds = async () => (await saved()).traitBuilds || [];
    const slot = (id) => page.locator(`[data-slot="${id}"]`);
    const points = () => page.locator('.trait-points-n').textContent();
    const treePts = (t) => page.locator(`.trait-tree.tree-${t} .trait-tree-points`).textContent();
    const menu = page.locator('.trait-menu');
    const pickMinor = async (where, id) => { await slot(where).click(); await menu.locator(`[data-trait="${id}"]`).click(); };
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

    await page.goto(url);
    const data = await page.evaluate(() => window.MW4_TRACKER_DATA.dmzSettings.traits);

    // ---------------------------------------------------------------
    console.log('\n1. Trait data');
    const trees = data.trees.map(t => t.id);
    const ids = [...data.majors, ...data.minors, ...data.prestige].map(t => t.id);
    check('18 Majors, 48 Minors, 12 Prestige traits, each with its own id, a name, a tree and what it does', data.majors.length === 18 && data.minors.length === 48 && data.prestige.length === 12
        && new Set(ids).size === ids.length && [...data.majors, ...data.minors, ...data.prestige].every(t => t.name && t.text && trees.includes(t.tree)));
    check('Each tree has 2 Majors on rows 3, 6 and 9, and 16 usual Minors', trees.every(t => [3, 6, 9].every(r => data.majors.filter(m => m.tree === t && m.row === r).length === 2)
        && data.minors.filter(m => m.tree === t).length === 16));

    // ---------------------------------------------------------------
    console.log('\n2. The page');
    await open(null);
    check('TRAIT PLANNER is a DMZ section', (await page.locator('#rightPanel h2').textContent()) === 'TRAIT PLANNER' && await page.locator('#dmzNav .active').getAttribute('data-view') === 'traits');
    check('3 trees of 9 rows, row 9 on top', same(await page.locator('.trait-tree').evaluateAll(ts => ts.map(t => [...t.querySelectorAll('.trait-row')].map(r => r.dataset.row).join(''))), Array(3).fill('987654321')));
    check('Nothing picked: 0 of 18 points, and looking saves no build', (await points()) === '0 / 18' && (await builds()).length === 0);

    // ---------------------------------------------------------------
    console.log('\n3. Majors');
    await slot('equipment-professional').click();
    check('A row 3 Major costs 3 points (the 2 rows under it count)', (await points()) === '3 / 18' && (await treePts('warfighter')) === '3 points');
    check('…the rows under it say ANY MINOR', same(await page.locator('.tree-warfighter .trait-row.paid .trait-empty').allTextContents(), ['ANY MINOR', 'ANY MINOR']));
    check('…and the build is saved with the first pick', same((await builds()).map(b => b.picks), [{ warfighter: { 3: 'equipment-professional' } }]));
    await slot('combat-resistance').click();
    check('Only one Major per row: the other takes its place', same((await builds())[0].picks, { warfighter: { 3: 'combat-resistance' } }) && (await slot('equipment-professional').getAttribute('aria-pressed')) === 'false');
    check('…and the keyboard stays on what you picked', await page.evaluate(() => document.activeElement.dataset.slot) === 'combat-resistance');
    await slot('combat-resistance').click();
    check('Clicking it again takes it off', (await points()) === '0 / 18' && same((await builds())[0].picks, {}));

    // ---------------------------------------------------------------
    console.log('\n4. Minors');
    await slot('scout-2').click();
    const heads = await menu.locator('h4').evaluateAll(hs => hs.map(h => h.firstChild.textContent));
    check('A Minor row lists all 48 Minors, this tree\'s usual ones first', await menu.locator('.trait-option').count() === 48
        && same(heads, ['USUALLY IN SCOUT', 'USUALLY IN WARFIGHTER', 'USUALLY IN SURVIVALIST']), heads.join());
    await page.screenshot({ path: path.join(outDir, 'traits-menu.png') });
    await menu.locator('.trait-search').fill('armor plates');
    const n = await menu.locator('.trait-option').count();
    check('Searching looks at what a trait does too', n >= 3 && n < 8 && await menu.locator('[data-trait="plate-pouch"]').count() === 1, String(n));
    await menu.locator('.trait-search').fill('zzqx');
    check('No match says so', /No Minor matches/.test(await menu.textContent()));
    await menu.locator('.trait-search').fill('plate pouch');
    await menu.locator('[data-trait="plate-pouch"]').click();
    check('Any Minor can go in any tree: Plate Pouch in Scout row 2', same((await builds())[0].picks, { scout: { 2: 'plate-pouch' } }) && (await points()) === '2 / 18'
        && (await slot('scout-2').textContent()).includes('Plate Pouch') && await menu.count() === 0);
    await slot('survivalist-4').click();
    check('A Minor already in the build says where it is', (await menu.locator('[data-trait="plate-pouch"] .trait-where').textContent()) === 'in SCOUT row 2: moves here');
    await menu.locator('[data-trait="plate-pouch"]').click();
    check('…and moves, so it\'s in the build once', same((await builds())[0].picks, { survivalist: { 4: 'plate-pouch' } }));
    await slot('survivalist-4').click();
    await menu.locator('.trait-remove').click();
    check('REMOVE PICK empties the row', same((await builds())[0].picks, {}));
    await slot('survivalist-4').click();
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'detached' });
    check('Esc shuts the list without a pick', await menu.count() === 0 && same((await builds())[0].picks, {}));

    // ---------------------------------------------------------------
    console.log('\n5. 18 points');
    await slot('possum').click();
    await slot('overwatch').click();
    check('Two full trees use all 18 points', (await points()) === '18 / 18' && await page.locator('.trait-points.full').count() === 1);
    check('The third tree is locked', await page.locator('.tree-survivalist .trait-row.locked').count() === 9);
    await slot('faster-revive').click({ force: true }); // (marked as disabled, but it still explains why)
    check('…a pick there says why, and changes nothing', /needs 3 more points; you have 0 left/.test(await page.locator('.toast').first().textContent()) && (await points()) === '18 / 18');
    await pickMinor('scout-8', 'cash-ops');
    check('Rows already paid for stay open', (await points()) === '18 / 18' && (await builds())[0].picks.scout[8] === 'cash-ops');
    await slot('overwatch').click();
    check('Taking the top pick off gives its points back', (await points()) === '17 / 18' && await page.locator('.tree-survivalist .trait-row.locked').count() === 8);
    await page.screenshot({ path: path.join(outDir, 'traits-page.png') });

    // ---------------------------------------------------------------
    console.log('\n6. Prestige traits');
    for (const id of ['possum-pro', 'overwatch-pro', 'die-hard-pro']) await slot(id).click();
    check('They cost no points', (await points()) === '17 / 18' && (await builds())[0].prestige.length === 3);
    await slot('quick-fix-pro').click();
    check('3 at most', (await builds())[0].prestige.length === 3 && /3 AT MOST/.test(await page.locator('.toast').first().textContent()));
    await slot('possum-pro').click();
    check('Clicking one again takes it off', same((await builds())[0].prestige, ['overwatch-pro', 'die-hard-pro']));

    // ---------------------------------------------------------------
    console.log('\n7. Several builds');
    await page.locator('.trait-name').fill('Key runner');
    check('Renaming shows in the list of builds', (await page.locator('.trait-build-name').textContent()) === 'Key runner' && (await builds())[0].name === 'Key runner');
    await page.locator('.trait-notes').fill('solo');
    await page.locator('.trait-copy').click();
    let bs = await builds();
    check('DUPLICATE copies the picks, traits and notes into a new build', bs.length === 2 && bs[1].name === 'Key runner copy' && bs[1].id !== bs[0].id
        && same([bs[1].picks, bs[1].prestige, bs[1].notes], [bs[0].picks, bs[0].prestige, 'solo']));
    await slot('possum').click();
    bs = await builds();
    check('…and changing the copy leaves the first alone', !(bs[1].picks.warfighter || {})[9] && bs[0].picks.warfighter[9] === 'possum');
    await page.locator('.trait-new').click();
    check('+ NEW BUILD starts empty, with its name ready to type', (await builds()).length === 3 && (await points()) === '0 / 18'
        && await page.evaluate(() => document.activeElement.classList.contains('trait-name')));
    check('The sidebar counts them', (await page.locator('#dmzNav [data-view="traits"] .side-nav-meta').textContent()) === '3 builds');
    await page.locator('.trait-build').first().click();
    await page.reload();
    await page.waitForTimeout(150);
    check('The build you had open is open after a reload', (await page.locator('.trait-name').inputValue()) === 'Key runner' && await slot('possum').getAttribute('aria-pressed') === 'true');
    await page.locator('.trait-delete').click();
    check('DELETE takes it out and opens the next', (await builds()).length === 2 && (await page.locator('.trait-name').inputValue()) === 'Key runner copy');
    await page.locator('.toast', { hasText: 'BUILD DELETED' }).click();
    check('UNDO puts it back where it was', (await builds())[0].name === 'Key runner' && (await page.locator('.trait-name').inputValue()) === 'Key runner');
    await open(null);
    await page.locator('.trait-name').click();
    await page.keyboard.press('End');
    await page.keyboard.type(' solo');
    check('Typing a name on the first page saves it without losing your place', (await builds())[0].name === 'Build 1 solo', JSON.stringify((await builds()).map(b => b.name)));

    // ---------------------------------------------------------------
    console.log('\n8. Saves');
    await open([
        { id: 'a', name: 'Odd', picks: { warfighter: { 3: 'overwatch', 6: 'quick-fix', 2: 'possum', 4: 'cash-ops', 5: 'cash-ops', 12: 'lucky' }, moon: { 1: 'lucky' } }, prestige: ['nope', 'possum-pro'], notes: 5 },
        { id: 'a', name: 'Same id' }, 'junk', { name: 'no id' }
    ]);
    check('Picks that don\'t fit, unknown traits and broken builds are dropped; the rest stays', same(await page.evaluate(() => document.querySelectorAll('.trait-build').length), 1)
        && (await points()) === '6 / 18' && await slot('quick-fix').getAttribute('aria-pressed') === 'true' && (await slot('warfighter-4').textContent()).includes('Cash Ops') && (await slot('warfighter-5').textContent()) === 'ANY MINOR');
    await page.locator('.trait-notes').fill('x');
    check('…and what\'s saved is clean', same((await builds())[0], { id: 'a', name: 'Odd', picks: { warfighter: { 4: 'cash-ops', 6: 'quick-fix' } }, prestige: ['possum-pro'], notes: 'x' }), JSON.stringify(await builds()));

    // ---------------------------------------------------------------
    console.log('\n9. Phone');
    await page.setViewportSize({ width: 390, height: 844 });
    await open([{ id: 'a', name: 'Phone', picks: { warfighter: { 9: 'possum', 8: 'cash-ops' } }, prestige: [], notes: '' }]);
    check('No sideways page scroll', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    const cols = await page.locator('.trait-tree').evaluateAll(ts => ts.map(t => Math.round(t.getBoundingClientRect().left)));
    check('The trees are one under the other', new Set(cols).size === 1);
    await page.screenshot({ path: path.join(outDir, 'traits-phone.png'), fullPage: true });
    await slot('warfighter-7').scrollIntoViewIfNeeded();
    const y = await page.evaluate(() => window.scrollY);
    await slot('warfighter-7').click();
    const mb = await menu.boundingBox();
    check('The list of Minors fits the screen', mb.x >= 0 && mb.x + mb.width <= 390 && mb.y >= 0 && mb.y + mb.height <= 844, JSON.stringify(mb));
    await page.screenshot({ path: path.join(outDir, 'traits-phone-menu.png') });
    await menu.locator('[data-trait="lucky"]').click();
    check('Picking keeps your place on the page', Math.abs(await page.evaluate(() => window.scrollY) - y) < 4 && (await slot('warfighter-7').textContent()).includes('Lucky'));

    console.log('\nJS errors on the page: ' + (errors.length ? '\n  ' + errors.join('\n  ') : 'none'));
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
