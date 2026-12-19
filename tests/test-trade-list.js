// Headless browser test: event trades on the shopping list (+ SHOPPING LIST on the EVENTS page).
// The clock is frozen, and the live events come from a fixed sample (see test-events.js).
// usage: npm test (all suites) or: node tests/test-trade-list.js
const { chromium } = require('playwright-core');
const path = require('path');

const projectDir = process.argv[2] || path.resolve(__dirname, '..'); // the app folder (tests/ lives inside it)
const outDir = path.join(__dirname, 'output'); // screenshots (not committed)
require('fs').mkdirSync(outDir, { recursive: true });
const url = 'file:///' + path.join(projectDir, 'index.html').split(path.sep).join('/');
const KEY = 'mw4-tracker-v1';
const X01 = 'resupply-run-x01';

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
    const errors = [], dialogs = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(m.text()); });
    page.on('dialog', d => { dialogs.push(d.message()); d.accept(); });

    const open = async (seed) => {
        await page.evaluate(([KEY, seed]) => localStorage.setItem(KEY, JSON.stringify(seed)), [KEY, seed]);
        await page.reload();
    };
    const events = { mode: 'events', view: 'detail', eventFilter: 'all', eventMode: 'all' };
    const notes = { mode: 'loadout', view: 'detail', dmzView: 'notes' };
    const saved = () => page.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)), KEY);
    const card = page.locator(`.event-card[data-event="${X01}"]`);
    const task = (name) => card.locator('.event-task', { hasText: name });
    const listBtn = (name) => task(name).locator('.trade-list-button');
    const allBtn = card.locator('.event-camo-label .trade-list-button');
    const toast = page.locator('.toast').first();
    const shop = page.locator('.shop-section');
    const row = (name) => shop.locator('.mat-row', { has: page.locator('.mat-name', { hasText: new RegExp(`^${name}$`) }) });
    const need = (name) => row(name).locator('.mat-need input').inputValue();
    const have = (name) => row(name).locator('.mat-have input').inputValue();
    const pills = () => shop.locator('.trade-pill .craft-pill-name').allTextContents();

    await page.goto(url);
    const x01 = await page.evaluate(id => window.MW4_TRACKER_DATA.events.find(e => e.id === id), X01);
    const trades = x01.tasks.filter(t => !t.auto);

    console.log('\n1. The button on each trade');
    await open({ ui: events });
    check('Every trade has + SHOPPING LIST, the automatic reward doesn\'t', await card.locator('.event-task:not(.auto) .trade-list-button').count() === trades.length
        && await card.locator('.event-task.auto .trade-list-button').count() === 0);
    check('+ ALL TO SHOPPING LIST next to the count', (await allBtn.textContent()) === '+ ALL TO SHOPPING LIST');
    check('Events without trades have no button', await page.locator('.trade-list-button').count() === trades.length + 1);
    await listBtn('GILDED GUARDIAN').click();
    check('Click → ✓ ON SHOPPING LIST, saved by event and trade id', (await listBtn('GILDED GUARDIAN').textContent()) === '✓ ON SHOPPING LIST'
        && (await saved()).materials.trades.join() === `${X01}/gilded-guardian`);
    check('It doesn\'t tick the trade as done', !(await task('GILDED GUARDIAN').locator('input').isChecked()));
    check('The message says what it needs', /ADDED TO SHOPPING LIST/.test(await toast.textContent()) && /Needs 6 High-Tenacity Fibers · 8 Reactive Metals · 10 Medal of Unquestioning Service/.test(await toast.textContent()), await toast.textContent());
    check('The button keeps the keyboard focus', await page.evaluate(() => (document.activeElement.dataset || {}).trade === 'resupply-run-x01/gilded-guardian'));
    await page.keyboard.press('Enter');
    check('Enter takes it off again', (await listBtn('GILDED GUARDIAN').textContent()) === '+ SHOPPING LIST' && (await saved()).materials.trades.length === 0
        && /REMOVED/.test(await toast.textContent()));
    await listBtn('GILDED GUARDIAN').click();

    console.log('\n2. In the shopping list');
    await toast.click();
    check('VIEW → opens Notes & Materials at the list', await shop.count() === 1 && (await saved()).ui.dmzView === 'notes');
    check('"Trading for" shows the trade', (await pills()).join() === 'GILDED GUARDIAN OF ALLEGIANCE' && (await shop.locator('.trade-bar .mat-label').textContent()) === 'Trading for');
    check('Its three costs are rows', await need('HIGH-TENACITY FIBERS') === '6' && await need('REACTIVE METALS') === '8' && await need('MEDAL OF UNQUESTIONING SERVICE') === '10');
    check('A row says which trade it\'s for', (await row('REACTIVE METALS').locator('.mat-sources').textContent()) === 'For GILDED GUARDIAN OF ALLEGIANCE (trade)');
    check('NEED is worked out, so it can\'t be typed over', await row('REACTIVE METALS').locator('.mat-need input').isDisabled());
    check('The pill\'s tip shows the countdown and cost', /ENDS IN ~\d+D/.test(await shop.locator('.trade-pill .craft-pill-name').getAttribute('title')));
    await shop.locator('.trade-pill .craft-pill-name').click();
    check('Clicking the pill opens the event', await card.isVisible() && (await saved()).ui.mode === 'events');

    console.log('\n3. Several trades and crafts add up');
    await listBtn('3.5-PLATE ARMOR VEST').click();
    await open({ ...(await saved()), materials: { ...(await saved()).materials, crafting: [{ name: 'MEDKIT', qty: 1 }] }, ui: notes });
    check('Reactive Metals: 8 + 10 = 18, for both trades', await need('REACTIVE METALS') === '18' && /GILDED.*\(trade\), 3\.5-PLATE.*\(trade\)/.test(await row('REACTIVE METALS').locator('.mat-sources').textContent()));
    check('A crafted item still shows next to them', await shop.locator('.craft-pill:not(.trade-pill)').count() === 1 && (await pills()).length === 2);
    check('Valuables take their rarity (Isotope = legendary)', (await row('WEAPONS GRADE ISOTOPE').locator('.mat-name').getAttribute('class')).includes('rarity-legendary'));
    await page.screenshot({ path: path.join(outDir, 'trade-shopping-list.png') });
    await row('REACTIVE METALS').locator('.mat-have input').fill('12');
    await row('HIGH-TENACITY FIBERS').locator('.mat-have input').fill('4');

    console.log('\n4. Ticking a trade on the list');
    await shop.locator('.trade-pill .craft-pill-name').first().click();
    await task('GILDED GUARDIAN').locator('input').check();
    const tracked = async (name) => ((await saved()).materials.tracked.find(t => t.name === name) || {}).have;
    check('What it cost comes off your counts (never below 0)', await tracked('REACTIVE METALS') === 4 && await tracked('HIGH-TENACITY FIBERS') === 0);
    check('A message says so, with UNDO', /TRADE DONE/.test(await toast.textContent()) && /8 REACTIVE METALS · 4 HIGH|4 HIGH-TENACITY FIBERS · 8 REACTIVE METALS/.test(await toast.textContent()) && /UNDO/.test(await toast.textContent()), await toast.textContent());
    check('A done trade has no button', await listBtn('GILDED GUARDIAN').count() === 0);
    await toast.click();
    check('UNDO unticks it and puts the counts back', !(await task('GILDED GUARDIAN').locator('input').isChecked()) && await tracked('REACTIVE METALS') === 12 && await tracked('HIGH-TENACITY FIBERS') === 4
        && (await listBtn('GILDED GUARDIAN').textContent()) === '✓ ON SHOPPING LIST');
    await task('GILDED GUARDIAN').locator('input').check();
    await task('GILDED GUARDIAN').locator('input').uncheck();
    check('Unticking the box gives them back too', await tracked('REACTIVE METALS') === 12 && await tracked('HIGH-TENACITY FIBERS') === 4);
    await task('GILDED GUARDIAN').locator('input').check();
    await open({ ...(await saved()), ui: notes });
    check('Off the list: only the vest is left, Reactive Metals 4 of 10', (await pills()).join() === '3.5-PLATE ARMOR VEST' && await need('REACTIVE METALS') === '10' && await have('REACTIVE METALS') === '4');
    check('Rows nothing needs any more are gone', await row('MEDAL OF UNQUESTIONING SERVICE').count() === 0);
    await open({ ...(await saved()), ui: events });
    await task('SURVIVOR BOX').locator('input').check();
    check('Ticking a trade that isn\'t on the list leaves your counts alone', await tracked('REACTIVE METALS') === 4 && await page.locator('.toast').count() === 0);

    console.log('\n5. All at once, and taking them off');
    await allBtn.click();
    const left = trades.filter(t => !['gilded-guardian', 'survivor-box'].includes(t.id));
    check('+ ALL adds the trades still to do', (await allBtn.textContent()) === '✓ ALL ON SHOPPING LIST'
        && await card.locator('.event-task .trade-list-button.on').count() === left.length && /4 trades/.test(await toast.textContent()));
    await card.scrollIntoViewIfNeeded();
    await page.setViewportSize({ width: 1400, height: 2000 });
    await card.screenshot({ path: path.join(outDir, 'trade-buttons.png') });
    await page.setViewportSize({ width: 1400, height: 900 });
    await open({ ...(await saved()), ui: notes });
    check('All four are in the list', (await pills()).length === 4);
    await shop.locator('.trade-pill .icon-button').first().click();
    check('× takes one off', (await pills()).length === 3);
    await shop.getByRole('button', { name: 'Clear list' }).click();
    check('Clear list takes the trades off too (after asking)', (await pills()).length === 0 && await shop.locator('.mat-row').count() === 0
        && (await saved()).materials.trades.length === 0 && /trades/.test(dialogs.join()));

    console.log('\n6. Old saves, bad values, after the event');
    await open({ materials: { tracked: [], crafting: [], custom: [] }, ui: events });
    check('A save from before this opens fine', (await allBtn.textContent()) === '+ ALL TO SHOPPING LIST');
    await open({ materials: { trades: [`${X01}/survivor-box`, `${X01}/survivor-box`, 5, 'gone-event/x', `${X01}/sere-kit`] }, ui: notes });
    check('Bad, doubled or unknown trades don\'t show or break the list', (await pills()).join() === 'SURVIVOR BOX' && await need('BIOMATERIALS') === '8');
    await page.setViewportSize({ width: 390, height: 844 });
    check('Phone: the list fits the width', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    const rowFit = await shop.locator('.mat-row').evaluateAll(rows => rows.map(r => {
        const box = r.getBoundingClientRect();
        return [...r.children].every(c => c.getBoundingClientRect().right <= box.right + 1);
    }));
    check('Phone: nothing sticks out of a row (6 LEFT and × show)', rowFit.length === 3 && rowFit.every(Boolean), rowFit.join());
    await shop.screenshot({ path: path.join(outDir, 'trade-list-phone.png') });
    await open({ ...(await saved()), ui: events });
    check('Phone: the event page fits the width', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await card.screenshot({ path: path.join(outDir, 'trade-buttons-phone.png') });
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.clock.setFixedTime(new Date('2027-01-06T12:00:00-08:00'));
    await page.reload();
    check('Once the event is over, its trades have no buttons', await card.count() === 1 && await card.locator('.trade-list-button').count() === 0);
    await open({ ...(await saved()), ui: notes });
    check('…and they\'re off the shopping list', (await pills()).length === 0 && await shop.locator('.mat-row').count() === 0);

    console.log('\nJS errors on the page: ' + (errors.length ? errors.join(' | ') : 'none'));
    if (errors.length) fail++;
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail ? 1 : 0);
})();
