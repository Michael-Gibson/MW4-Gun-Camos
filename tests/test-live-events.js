// Live events: the checker (tools/check-live-events.js) refuses bad updates, and the app merges
// live-events/events.js over the built-in events (replace by id, add new, skip broken entries).
// usage: npm test (all suites) or: node tests/test-live-events.js
const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');

const projectDir = process.argv[2] || path.resolve(__dirname, '..');
const outDir = path.join(__dirname, 'output');
fs.mkdirSync(outDir, { recursive: true });
const url = 'file:///' + path.join(projectDir, 'index.html').split(path.sep).join('/');
const KEY = 'mw4-tracker-v1';
const NOW = '2026-12-16T12:00:00-08:00'; // X01 is live
const { checkLiveEvents, loadBuiltInEvents } = require(path.join(projectDir, 'tools', 'check-live-events.js'));

let pass = 0, fail = 0;
const check = (label, ok, detail = '') => {
    if (ok) { pass++; console.log('  PASS ' + label); }
    else { fail++; console.log('  FAIL ' + label + (detail ? '  -> ' + detail : '')); }
};

const shippedText = fs.readFileSync(path.join(projectDir, 'live-events', 'events.js'), 'utf8');
const builtIn = loadBuiltInEvents(projectDir);
const today = new Date(NOW);
const asFile = (obj) => `// test\nwindow.MW4_LIVE_EVENTS = ${JSON.stringify(obj, null, 2)};\n`;
const good = () => ({
    id: 'test-event', name: 'TEST EVENT', modes: ['dmz'], kind: 'Trades', start: '2026-12-15T10:00:00-08:00', end: '2027-01-05T10:00:00-08:00',
    summary: 'A test.', checked: '2026-12-15', sources: ['site one', 'site two'],
    tasks: [{ id: 'trade-a', name: 'TRADE A', rarity: 'epic', cost: [['CPU', 6], ['Gilded Maritime Relic', 5, 'epic']] }, { id: 'all-done', name: 'ALL', auto: 'all' }]
});
const run = (events, opts = {}) => checkLiveEvents(asFile({ format: 1, updated: '2026-12-15', events }), { builtIn, today, ...opts });
const has = (res, re) => res.errors.some(e => re.test(e));

(async () => {
    // ---------------------------------------------------------------
    console.log('\n1. The checker');
    // The shipped file is checked against the real date, as GitHub does: every daily update moves its
    // "checked" dates on, past the fixed NOW the other cases use (that failed PR #5 on 18 Dec)
    const realToday = new Date(), day = (n) => new Date(realToday.getTime() + n * 86400000).toISOString().slice(0, 10);
    const shipped = checkLiveEvents(shippedText, { builtIn, today: realToday });
    check('The shipped live-events/events.js passes (against the real date)', shipped.errors.length === 0, shipped.errors.join(' | '));
    check('An event checked today passes; one checked 3 days from now is refused', run([{ ...good(), checked: day(0) }], { today: realToday }).errors.length === 0
        && has(run([{ ...good(), checked: day(3) }], { today: realToday }), /future/));
    // Resolution: Kill (20 Dec 2026): unplayed.gg confirms codcentral's rewards, so they aren't "one site only" any more.
    // Checked only while the event is in the file (the daily agent drops it when it ends).
    const resKill = (JSON.parse(shippedText.slice(shippedText.indexOf('{'), shippedText.lastIndexOf('}') + 1)).events || []).find(e => e.id === 'resolution-kill');
    check('Resolution: Kill (while listed): its rewards have two sources and aren\'t flagged as one site only',
        !resKill || (!(resKill.unconfirmed || []).some(u => /reward/i.test(u) && /one site/i.test(u)) && (resKill.sources || []).some(s => /unplayed/i.test(s))));
    check('Resupply Run: X01 was moved out of mw4-data.js (the live file holds it while it matters)', !builtIn.some(e => e.id === 'resupply-run-x01'));
    check('A good event passes', run([good()]).errors.length === 0, run([good()]).errors.join(' | '));
    const weekly = { ...good(), id: 'weekly-test', start: undefined, end: undefined, weekly: { first: '2026-11-20T10:00:00-08:00', hours: 24, label: 'Every Friday' } };
    delete weekly.start; delete weekly.end;
    check('A weekly event passes', run([weekly]).errors.length === 0, run([weekly]).errors.join(' | '));

    const code = shippedText.replace(/;\s*$/, '; alert("hi");\n');
    check('Refuses code after the data', has(checkLiveEvents(code, { builtIn, today }), /JSON|data, no code/));
    check('Refuses a file that does something else', has(checkLiveEvents('fetch("https://example.com");', { builtIn, today }), /data, no code/));
    check('Refuses a /* */ comment (only // lines are allowed around the data)', has(checkLiveEvents(shippedText.replace(/^window\.MW4/m, '/* x */ window.MW4'), { builtIn, today }), /data, no code/));
    check('Refuses an unknown top-level key', has(checkLiveEvents(asFile({ format: 1, updated: '2026-12-15', events: [], extra: 1 }), { builtIn, today }), /Unknown top-level key/));
    check('Refuses a start with no time zone', has(run([{ ...good(), start: '2026-12-15T10:00:00' }]), /"start" must be a time with its time zone/));
    check('Refuses an end before the start', has(run([{ ...good(), end: '2026-12-01T10:00:00-08:00' }]), /after "start"/));
    check('Refuses end: null without an endNote', has(run([{ ...good(), end: null }]), /endNote/));
    check('Refuses the same id twice', has(run([good(), good()]), /same id is used twice/));
    check('Refuses an id with capitals or spaces', has(run([{ ...good(), id: 'Test Event' }]), /"id" must be lowercase/));
    check('Refuses an unknown mode', has(run([{ ...good(), modes: ['dmz', 'zombies'] }]), /"modes"/));
    check('One source → must say what is unconfirmed', has(run([{ ...good(), sources: ['codcentral'] }]), /only one source/)
        && run([{ ...good(), sources: ['codcentral'], unconfirmed: ['the costs (codcentral only)'] }]).errors.length === 0);
    check('Refuses "verify" (the agent writes "unconfirmed": [...])', has(run([{ ...good(), verify: 'x' }]), /unknown key "verify".*unconfirmed/));
    check('Refuses a misspelt key', has(run([{ ...good(), sumary: 'x' }]), /unknown key "sumary"/));
    check('Refuses a missing "checked" date, and one in the future', has(run([{ ...good(), checked: undefined }]), /"checked"/) && has(run([{ ...good(), checked: '2027-02-01' }]), /future/));
    check('Refuses a bad rarity on a cost', has(run([{ ...good(), tasks: [{ id: 'a', name: 'A', cost: [['CPU', 6, 'mythic']] }] }]), /"cost"/));
    check('Refuses an amount that isn\'t a whole number above 0', has(run([{ ...good(), tasks: [{ id: 'a', name: 'A', cost: [['CPU', 0]] }] }]), /"cost"/));
    check('Refuses two "auto" tasks', has(run([{ ...good(), tasks: [{ id: 'a', name: 'A', auto: 'all' }, { id: 'b', name: 'B', auto: 'all' }] }]), /only one task/));
    check('Refuses HTML in any text', has(run([{ ...good(), summary: 'Hi <img src=x onerror=alert(1)>' }]), /no HTML/));
    check('Refuses rewards that don\'t go up with a counter', has(run([{ ...good(), counter: true, rewards: [{ at: 5, text: 'a' }, { at: 3, text: 'b' }] }]), /going up/));
    const nc = builtIn.find(e => e.id === 'natural-concealment');
    const ncLive = { ...nc, checked: '2026-12-15', sources: ['a', 'b'] };
    delete ncLive.verify;
    check('Replacing a built-in event: allowed, with a note', run([ncLive]).errors.length === 0 && run([ncLive]).warnings.some(w => /replaces the built-in event "natural-concealment"/.test(w)), run([ncLive]).errors.join(' | '));
    check('…but it must keep every camo id (saved ticks)', has(run([{ ...ncLive, camos: ncLive.camos.slice(1) }]), new RegExp(`camo "${nc.camos[0].id}", which is gone`)));
    const base = asFile({ format: 1, updated: '2026-12-14', events: [good()] });
    check('Compared with main: a task id can\'t disappear', has(run([{ ...good(), tasks: good().tasks.slice(1) }], { baseText: base }), /task "trade-a", which is gone/));
    check('Compared with main: an event can\'t be removed while it\'s on or recently over', has(run([], { baseText: base }), /"test-event" was removed/));
    check('…but it can once it\'s been over for 30 days', run([], { baseText: base, today: new Date('2027-02-10T00:00:00Z') }).errors.length === 0);

    // ---------------------------------------------------------------
    console.log('\n1b. The auto-merge rule (.github/workflows/checks.yml)');
    const wf = fs.readFileSync(path.join(projectDir, '.github', 'workflows', 'checks.yml'), 'utf8');
    const mergeStep = wf.slice(wf.indexOf('- name: Merge'));
    check('Runs on pull requests to main, on Windows (Edge for the tests)', /pull_request:\s*\n\s*branches: \[main\]/.test(wf) && /runs-on: windows-latest/.test(wf));
    check('Runs the checker against the version on main, the syntax check and npm test', /check-live-events\.js live-events\/events\.js --base/.test(wf) && /node --check/.test(wf) && /npm test/.test(wf));
    check('"Only live-events/events.js changed" is an exact match on every changed file', wf.includes(`! grep -qvx 'live-events/events.js'`));
    check('Merges only then, only from this repository, and only the commit that was checked',
        /if: steps\.files\.outputs\.live_only == 'true' && github\.event\.pull_request\.head\.repo\.full_name == github\.repository/.test(mergeStep)
        && /--match-head-commit "\$HEAD_SHA"/.test(mergeStep));
    check('The merge is the last step (it runs only after every check passed)', (wf.match(/- name: /g) || []).length >= 5 && !/- (name|uses): /.test(mergeStep.slice(8)));

    // ---------------------------------------------------------------
    console.log('\n2. The app reads the live file');
    const browser = await chromium.launch({ channel: 'msedge', headless: true });
    const context = await browser.newContext({ viewport: { width: 1400, height: 900 }, timezoneId: 'America/Los_Angeles' });
    const page = await context.newPage();
    await page.clock.install({ time: new Date(NOW) });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(m.text()); });
    const card = (id) => page.locator(`.event-card[data-event="${id}"]`);
    const ui = { ui: { mode: 'events', view: 'detail', eventFilter: 'all', eventMode: 'all' } };
    await page.goto(url);
    await page.evaluate(([KEY, s]) => localStorage.setItem(KEY, JSON.stringify(s)), [KEY, ui]);
    await page.reload();
    // Expected values come from the shipped file itself, for every event in it: the daily live event
    // agent changes dates, costs and wording, and that mustn't fail the checks (it did on 16 and 18 Dec)
    const liveFile = await page.evaluate(() => window.MW4_LIVE_EVENTS);
    const inApp = await page.evaluate(() => window.MW4_TRACKER_DATA.events);
    const appEvent = (id) => inApp.find(e => e.id === id) || {};
    const wrong = { load: [], cards: [], sources: [], verify: [], note: [], tasks: [], camos: [] };
    for (const ev of liveFile.events) {
        const a = appEvent(ev.id), c = card(ev.id);
        if (a.live !== true || inApp.filter(e => e.id === ev.id).length !== 1) wrong.load.push(ev.id);
        if (await c.count() !== 1) { wrong.cards.push(ev.id); continue; }
        if (!ev.sources.every(s => (a.sources || '').includes(s))) wrong.sources.push(ev.id);
        const warn = c.locator('.event-verify'), first = (ev.unconfirmed || [])[0];
        if (first ? !(await warn.textContent()).startsWith(`⚠ Unconfirmed: ${first}`) : (await warn.count()) !== (ev.sources.length < 2 ? 1 : 0)) wrong.verify.push(ev.id);
        if ((await c.locator('.event-live-note').textContent()) !== `LIVE UPDATE · checked ${ev.checked}`) wrong.note.push(ev.id);
        const tasks = ev.tasks || [], chips = await c.locator('.event-task-chip').evaluateAll(cs => cs.map(x => [x.textContent, /rarity-/.test(x.className)]));
        const costs = tasks.flatMap(t => (t.cost || []).map(([name, qty]) => `${qty} ${name}`));
        if (await c.locator('.event-task').count() !== tasks.length || chips.map(x => x[0]).join('|') !== costs.join('|') || !chips.every(x => x[1])) wrong.tasks.push(ev.id);
        if (await c.locator('.event-camo:not(.event-task)').count() !== (ev.camos || []).length) wrong.camos.push(ev.id);
    }
    check(`index.html loads live-events/events.js: all ${liveFile.events.length} events are in the app, once each`, !wrong.load.length, wrong.load.join());
    check('Every one has a card', !wrong.cards.length, wrong.cards.join());
    check('Its list of sources becomes the sources line', !wrong.sources.length, wrong.sources.join());
    check('Its "unconfirmed" list becomes the ⚠ line (no list and 2+ sources: no ⚠)', !wrong.verify.length, wrong.verify.join());
    check('The card says LIVE UPDATE and when it was checked', !wrong.note.length, wrong.note.join());
    check('Every task is listed, with its costs as chips coloured by rarity', !wrong.tasks.length, wrong.tasks.join());
    check('Every event camo is listed', !wrong.camos.length, wrong.camos.join());
    check('The footnote says when the live events were last checked', (await page.locator('.event-footnote').allTextContents()).some(t => t.includes(`last checked ${liveFile.updated}`)));
    check('Built-in events don\'t say LIVE UPDATE', await page.locator('.event-live-note').count() === liveFile.events.length);
    await page.setViewportSize({ width: 1400, height: 2000 });
    for (const ev of liveFile.events) {
        await card(ev.id).scrollIntoViewIfNeeded();
        await card(ev.id).screenshot({ path: path.join(outDir, `live-event-${ev.id}.png`) });
    }
    await page.setViewportSize({ width: 1400, height: 900 });

    // ---------------------------------------------------------------
    console.log('\n3. Replace, add and skip (test data in place of the file)');
    const ncCamo = nc.camos.find(c => !c.auto).id;
    const fake = {
        format: 1, updated: '2026-12-16', events: [
            { ...ncLive, name: 'NATURAL CONCEALMENT (UPDATED)', sources: ['only-one-site'] },
            { ...good(), id: 'brand-new-event', name: 'BRAND NEW EVENT', start: '2026-12-16T10:00:00-08:00' },
            { id: 'broken-no-name', modes: ['dmz'], start: '2026-12-16T10:00:00-08:00' },
            { id: 'bad-lists', name: 'BAD LISTS', modes: ['mp'], kind: 'Test', summary: 'x', start: '2026-12-16T10:00:00-08:00', end: '2026-12-20T10:00:00-08:00',
              tasks: 'nope', camos: [null, { name: 'no id' }], notes: 'not a list', rewards: [1, { text: 'ok' }] }
        ]
    };
    await context.addInitScript((fake) => {
        Object.defineProperty(window, 'MW4_LIVE_EVENTS', { get: () => fake, set: () => {}, configurable: true });
    }, fake);
    await page.evaluate(([KEY, s]) => localStorage.setItem(KEY, JSON.stringify(s)), [KEY, { ...ui, events: { 'natural-concealment': { count: 0, camos: { [ncCamo]: true } } } }]);
    await page.reload();
    const ids = await page.evaluate(() => window.MW4_TRACKER_DATA.events.map(e => e.id));
    check('A live event with a built-in id replaces it (no duplicate)', ids.filter(i => i === 'natural-concealment').length === 1
        && (await card('natural-concealment').locator('.event-name').textContent()).includes('(UPDATED)'));
    check('…and your saved ticks on it carry over', await card('natural-concealment').locator(`.event-camo input:checked`).count() === 1);
    check('…with one source only, the ⚠ line says so by itself', (await card('natural-concealment').locator('.event-verify').textContent()) === '⚠ Unconfirmed: from one source only. Check in game.');
    check('A new event is added (BRAND NEW EVENT, live)', await card('brand-new-event').count() === 1 && await page.locator('.event-heading-live + .event-list .event-card[data-event="brand-new-event"]').count() === 1);
    check('…with its trades and costs', await card('brand-new-event').locator('.event-task').count() === 2 && await card('brand-new-event').locator('.event-task-chip').count() === 2);
    check('A broken entry (no name) is skipped', !ids.includes('broken-no-name'));
    check('Bad lists inside an entry are dropped, the card still shows', await card('bad-lists').count() === 1 && await card('bad-lists').locator('.event-task, .event-camo').count() === 0);
    check('No JS errors from any of it', errors.length === 0, errors.join(' | '));

    await browser.close();
    console.log(`\n${pass} passed, ${fail} failed`);
    process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
