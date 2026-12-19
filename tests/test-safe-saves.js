// Headless browser test: safe saves: the copies the tracker keeps (while you play, and before Import, Reset
// and RESTORE), a damaged save, the Import menu, the tracker open in two tabs, and a full browser storage.
// usage: npm test (all suites) or: node tests/test-safe-saves.js
const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');

const projectDir = process.argv[2] || path.resolve(__dirname, '..'); // the app folder (tests/ lives inside it)
const outDir = path.join(__dirname, 'output'); // screenshots and test files (not committed)
fs.mkdirSync(outDir, { recursive: true });
const url = 'file:///' + path.join(projectDir, 'index.html').split(path.sep).join('/');
const KEY = 'mw4-tracker-v1', COPY = 'mw4-tracker-copy-';
const HOUR = 3600000, DAY = 24 * HOUR;

let pass = 0, fail = 0;
const check = (label, ok, detail = '') => {
    if (ok) { pass++; console.log('  PASS ' + label); }
    else { fail++; console.log('  FAIL ' + label + (detail ? '  -> ' + detail : '')); }
};

(async () => {
    const browser = await chromium.launch({ channel: 'msedge', headless: true });
    const errors = [];
    let context, dialogs, accept;
    const tab = async () => {
        const p = await context.newPage();
        p.on('pageerror', e => errors.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(m.text()); });
        p.on('dialog', d => { dialogs.push(d.message()); return accept ? d.accept() : d.dismiss(); });
        await p.goto(url);
        await p.waitForTimeout(250);
        return p;
    };
    // A clean browser whose storage holds these entries
    const start = async (entries, viewport = { width: 1366, height: 768 }) => {
        if (context) await context.close();
        context = await browser.newContext({ viewport });
        dialogs = [];
        accept = true;
        const p = await context.newPage();
        await p.goto(url);
        await p.evaluate((entries) => {
            localStorage.clear();
            Object.entries(entries).forEach(([k, v]) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)));
            Storage.prototype.setItem = () => {};
        }, entries);
        await p.close();
        return tab();
    };
    const raw = (p) => p.evaluate(KEY => localStorage.getItem(KEY), KEY);
    const saved = async (p) => JSON.parse(await raw(p));
    const copies = (p, why = '') => p.evaluate(([COPY, why]) => Object.keys(localStorage)
        .filter(k => k.startsWith(COPY) && k.endsWith(why)).sort().reverse().map(k => ({ key: k, raw: localStorage.getItem(k) })), [COPY, why]);
    const gun = (ticks = {}, more = {}) => ({ camos: { track: { M4: ticks } }, ui: { mode: 'track', view: 'detail', gun: 'M4' }, ...more });
    const ticksOf = (save) => Object.keys((save.camos.track || {}).M4 || {}).sort().join();
    const box = (p, key) => p.locator(`.camo-row[data-key="${key}"] input`);
    const toast = (p) => p.locator('.toast').allInnerTexts().then(t => t.join(' | '));
    const menu = (p) => p.locator('.restore-menu');

    console.log('\n--- Copies while you play ---');
    let p = await start({ [KEY]: gun({ mil1: true }) });
    await box(p, 'mil2').check();
    let c = await copies(p, '-auto');
    check('The first change keeps a copy of the save from before it', c.length === 1 && ticksOf(JSON.parse(c[0].raw)) === 'mil1', JSON.stringify(c.map(x => x.raw.slice(0, 80))));
    await box(p, 'mil3').check();
    await p.reload();
    await box(p, 'mil4').check();
    check('No second copy within the hour, also after a reload', (await copies(p, '-auto')).length === 1);

    const now = Date.now();
    const old = {};
    for (let i = 0; i < 12; i++) old[`${COPY}${now - 2 * HOUR - i * DAY}-auto`] = gun({ mil1: true });
    for (let i = 0; i < 4; i++) old[`${COPY}${now - 2 * HOUR - 60000 * (i + 1)}-auto`] = gun({ mil1: true });
    for (let i = 0; i < 7; i++) old[`${COPY}${now - DAY - i * 60000}-reset`] = gun({ mil1: true });
    p = await start({ [KEY]: gun({ mil1: true, mil2: true }), ...old });
    await box(p, 'mil3').check();
    c = (await copies(p, '-auto')).map(x => Number(x.key.slice(COPY.length).split('-')[0]));
    check('After an hour there\'s a new one', c[0] >= now, String(c[0] - now));
    check('Old ones go: the newest 3 plus the last of each day, 7 days at most', c.length >= 7 && c.length <= 10 && c[c.length - 1] > now - 8 * DAY, `${c.length}, oldest ${(now - c[c.length - 1]) / DAY} days`);
    check('...and 5 from before a reset', (await copies(p, '-reset')).length === 5);

    console.log('\n--- A damaged save ---');
    const cut = JSON.stringify(gun({ mil1: true, mil2: true, mil3: true })).slice(0, 60);
    p = await start({ [KEY]: cut, [`${COPY}${now - DAY}-auto`]: gun({ mil1: true, mil2: true }), [`${COPY}${now - HOUR}-auto`]: '{"camos":[1]}' });
    check('The newest copy that can be read is loaded', ticksOf(await saved(p)) === 'mil1,mil2', await raw(p));
    check('...and shown', await box(p, 'mil2').isChecked());
    c = await copies(p, '-damaged');
    check('The damaged save itself is kept', c.length === 1 && c[0].raw === cut);
    check('...and not as a normal copy', (await copies(p, '-auto')).every(x => x.raw !== cut));
    check('A message says so', /YOUR SAVE WAS DAMAGED[\s\S]*Loaded the copy from Yesterday/i.test(await toast(p)), await toast(p));
    await p.screenshot({ path: path.join(outDir, 'safe-saves-damaged.png') });
    await p.locator('.toast').first().getByText('COPIES').click();
    check('Its COPIES button opens the list', await menu(p).isVisible());
    const damagedRow = menu(p).locator('.why-damaged');
    const [file] = await Promise.all([p.waitForEvent('download'), damagedRow.getByText('SAVE FILE', { exact: true }).click()]);
    check('The damaged one can be saved as a file, as it was', fs.readFileSync(await file.path(), 'utf8') === cut);
    await p.reload();
    await p.waitForTimeout(250);
    check('The message is gone after a reload', !/DAMAGED/.test(await toast(p)));
    for (const [name, text] of [['a list', '[1,2]'], ['a number', '5'], ['camos that are text', '{"camos":"x"}'], ['null', 'null']]) {
        p = await start({ [KEY]: text });
        c = await copies(p, '-damaged');
        check(`Damaged, no copies (${name}): starts fresh, keeps it, says so`, c.length === 1 && c[0].raw === text && /No copy to load/.test(await toast(p)) && await p.locator('#left-panel, .left-panel').first().isVisible(), await toast(p));
    }

    console.log('\n--- Reset, RESTORE and Import ---');
    p = await start({ [KEY]: gun({ mil1: true, mil2: true }) });
    await p.locator('#resetProgressBtn').click();
    await p.waitForTimeout(700);
    check('Reset says a copy is kept', /AUTOMATIC COPIES/.test(dialogs[0]), dialogs[0]);
    check('Reset clears your progress', ticksOf({ camos: {}, ...(JSON.parse(await raw(p)) || {}) }) === '');
    check('...after keeping a copy', ticksOf(JSON.parse((await copies(p, '-reset'))[0].raw)) === 'mil1,mil2');
    check('...and says so', /PROGRESS RESET[\s\S]*copy of what you had is kept/i.test(await toast(p)), await toast(p));
    await p.locator('#importBtn').click();
    const first = menu(p).locator('.why-reset').first();
    check('Import lists it with the time and what\'s in it', /Today, .*BEFORE A RESET[\s\S]*2 camos · 0 Mastery/.test((await first.innerText()).replace(/\n/g, ' ')), await first.innerText());
    check('No export yet is said', /No export yet/.test(await menu(p).innerText()));
    await p.screenshot({ path: path.join(outDir, 'safe-saves-menu.png') });
    accept = false;
    await first.getByText('RESTORE', { exact: true }).click();
    check('RESTORE asks first; No changes nothing', /Replace your current progress with the copy from Today/.test(dialogs[dialogs.length - 1]) && await menu(p).isVisible());
    accept = true;
    await first.getByText('RESTORE', { exact: true }).click();
    await p.waitForTimeout(700);
    check('RESTORE brings it back', ticksOf(await saved(p)) === 'mil1,mil2' && /COPY RESTORED/i.test(await toast(p)), await raw(p));
    check('...and keeps a copy of what was there', (await copies(p, '-restore')).length === 1);
    await p.locator('#importBtn').click();
    await p.keyboard.press('Escape');
    await p.waitForTimeout(150);
    check('Esc closes the menu', await menu(p).count() === 0);

    const backup = path.join(outDir, 'safe-backup.json');
    fs.writeFileSync(backup, JSON.stringify(gun({ mil5: true })));
    await p.evaluate(() => { document.querySelector('#importFile').click = () => { window.picked = true; }; });
    await p.locator('#importBtn').click();
    await menu(p).getByText('CHOOSE A FILE').click();
    check('CHOOSE A FILE opens the file picker', await p.evaluate(() => window.picked === true));
    await p.locator('#importFile').setInputFiles(backup);
    await p.waitForTimeout(700);
    check('Import replaces your progress, after a copy', ticksOf(await saved(p)) === 'mil5' && ticksOf(JSON.parse((await copies(p, '-import'))[0].raw)) === 'mil1,mil2');
    await Promise.all([p.waitForEvent('download'), p.locator('#exportBtn').click()]);
    await p.locator('#importBtn').click();
    check('The menu says when you last exported', /Last export: Today/.test(await menu(p).innerText()));

    console.log('\n--- Notes typed just before ---');
    p = await start({ [KEY]: gun({}, { ui: { mode: 'loadout', view: 'detail', dmzView: 'notes' } }) });
    const pad = p.locator('textarea').first();
    await pad.fill('bring the red key');
    await p.locator('#importFile').setInputFiles(backup);
    await p.waitForTimeout(1200);
    const imported = await saved(p);
    check('Notes still waiting to be saved don\'t overwrite the import', ticksOf(imported) === 'mil5' && !imported.notes, JSON.stringify(imported.notes));
    check('...but are in the copy', JSON.parse((await copies(p, '-import'))[0].raw).notes === 'bring the red key');

    console.log('\n--- Two tabs ---');
    const list = { gear: [{ category: 'Other', name: 'RECIPE A', rarity: '', obtained: false }, { category: 'Other', name: 'RECIPE B', rarity: '', obtained: false }] };
    p = await start({ [KEY]: gun({}, list) });
    const q = await tab();
    await box(p, 'mil1').check();
    await q.waitForTimeout(300);
    check('A tick in one shows in the other', await box(q, 'mil1').isChecked());
    await box(q, 'mil2').check();
    await p.waitForTimeout(300);
    check('Both ticks are kept, in both', ticksOf(await saved(p)) === 'mil1,mil2' && await box(p, 'mil2').isChecked() && await box(p, 'mil1').isChecked());
    await box(p, 'mil1').uncheck();
    await q.waitForTimeout(300);
    check('An untick comes over too', !(await box(q, 'mil1').isChecked()));
    await q.evaluate(() => window.scrollTo(0, 400));
    const y = await q.evaluate(() => window.scrollY);
    await box(p, 'mil1').check();
    await q.waitForTimeout(300);
    check('The other tab stays where it was on the page', Math.abs(await q.evaluate(() => window.scrollY) - y) < 2);

    // A sleeping tab that missed the other one's saves
    const sleep = (t) => t.evaluate(() => { window.addEventListener('storage', e => e.stopImmediatePropagation(), true); });
    p = await start({ [KEY]: gun({}, list) });
    await context.addInitScript(() => { window.addEventListener('storage', e => { if (window.asleep) e.stopImmediatePropagation(); }, true); });
    const s = await tab();
    await s.evaluate(() => { window.asleep = true; });
    await box(p, 'mil1').check();
    await p.evaluate(([KEY]) => { const v = JSON.parse(localStorage.getItem(KEY)); v.gear.find(g => g.name === 'RECIPE A').obtained = true; localStorage.setItem(KEY, JSON.stringify(v)); }, [KEY]);
    await box(p, 'mil3').check();
    check('A tab that slept doesn\'t have the ticks yet', !(await box(s, 'mil1').isChecked()));
    await box(s, 'mil2').check();
    await s.waitForTimeout(300);
    const both = await saved(s);
    check('When it saves, nothing from the other tab is lost', ticksOf(both) === 'mil1,mil2,mil3' && both.gear.find(g => g.name === 'RECIPE A').obtained, ticksOf(both));
    check('...and it shows them', await box(s, 'mil1').isChecked() && await box(s, 'mil3').isChecked());

    console.log('\n--- Two tabs: typing, pages, reset ---');
    p = await start({ [KEY]: gun({}, { ui: { mode: 'loadout', view: 'detail', dmzView: 'notes' } }) });
    const t = await tab();
    await p.bringToFront();
    await p.locator('textarea').first().click();
    await p.keyboard.type('half a ');
    await t.evaluate(() => { document.querySelectorAll('.mode-tab, .tab, [role="tab"], nav button').forEach(b => { if (/camo track/i.test(b.textContent)) b.click(); }); });
    await t.evaluate(() => { const b = document.querySelector('.camo-row input:not(:disabled)'); if (b) b.click(); });
    await p.waitForTimeout(300);
    await p.keyboard.type('sentence');
    await p.waitForTimeout(700);
    const typed = await saved(p);
    check('Typing isn\'t interrupted by the other tab', await p.locator('textarea').first().inputValue() === 'half a sentence' && typed.notes === 'half a sentence', typed.notes);
    check('...and its tick is kept', Object.values(typed.camos.track || {}).some(g => Object.values(g).some(Boolean)), JSON.stringify(typed.camos));
    check('Each tab stays on its own page', await p.locator('textarea').first().isVisible() && await t.locator('.camo-row').first().isVisible());
    await t.waitForTimeout(300);
    await p.locator('#resetProgressBtn').click();
    await p.waitForTimeout(900);
    const after = await raw(t);
    check('Reset in one tab resets the other', !after || !JSON.parse(after).notes, after && after.slice(0, 100));

    p = await start({ [KEY]: gun({ mil1: true }) });
    const z = await tab();
    await z.evaluate(() => { window.asleep = true; window.addEventListener('storage', e => e.stopImmediatePropagation(), true); });
    await p.evaluate((KEY) => { localStorage.removeItem(KEY); localStorage.setItem('mw4-tracker-replaced', '1'); }, KEY);
    await z.evaluate(() => { const b = document.querySelector('.camo-row[data-key="mil2"] input'); if (b) b.click(); });
    await z.waitForTimeout(700);
    const gone = await raw(z);
    check('A tab that slept through a reset can\'t bring the old progress back', !gone || ticksOf(JSON.parse(gone)) === '', gone && gone.slice(0, 100));

    console.log('\n--- Storage full ---');
    p = await start({ [KEY]: gun({ mil1: true }), [`${COPY}${now - 5 * HOUR}-auto`]: gun({}) });
    await p.evaluate((KEY) => {
        const real = Storage.prototype.setItem;
        window.room = false;
        Storage.prototype.setItem = function (k, v) {
            const hasCopies = Object.keys(localStorage).some(x => x.startsWith('mw4-tracker-copy-'));
            if (!window.room && (hasCopies || window.full)) throw new DOMException('full', 'QuotaExceededError');
            real.call(this, k, v);
        };
    }, KEY);
    await box(p, 'mil2').check();
    check('Full: old automatic copies make room for your progress', ticksOf(await saved(p)) === 'mil1,mil2' && !/NOT SAVED/.test(await toast(p)), await toast(p));
    await p.evaluate(() => { window.full = true; });
    await box(p, 'mil3').check();
    check('No room at all: says it isn\'t saved', /NOT SAVED[\s\S]*Export/i.test(await toast(p)), await toast(p));
    await p.evaluate(() => { window.full = false; window.room = true; });
    await box(p, 'mil4').check();
    check('Room again: everything is saved', ticksOf(await saved(p)) === 'mil1,mil2,mil3,mil4');

    console.log('\n--- Phone ---');
    p = await start({ [KEY]: gun({ mil1: true }), ...old, [`${COPY}${now - DAY}-damaged`]: cut }, { width: 390, height: 844 });
    await p.locator('#importBtn').click();
    const fit = await p.evaluate(() => {
        const m = document.querySelector('.restore-menu'), r = m.getBoundingClientRect();
        return { in: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, side: m.scrollWidth <= m.clientWidth + 1 };
    });
    check('The menu fits a phone, and only scrolls up and down', fit.in && fit.side, JSON.stringify(fit));
    await p.screenshot({ path: path.join(outDir, 'safe-saves-phone.png') });

    console.log('\nJS errors on the page: ' + (errors.length ? errors.join('\n') : 'none'));
    if (errors.length) fail++;
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail ? 1 : 0);
})();
