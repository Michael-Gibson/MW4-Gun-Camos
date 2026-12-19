// Headless browser test: the EVENTS tab (live countdowns in local time, Live / Upcoming / Every
// week / Ended sections, filters, reward counters, event camos with an automatic mastery camo,
// trade lists with costs and an automatic reward for doing them all).
// The clock is frozen with Playwright's fake clock so countdowns are predictable.
// The live events come from a fixed sample (tests/samples/live-events.json, a copy from 16 Dec), not from
// live-events/events.js: the daily agent may correct a cost or drop an old event there, and that mustn't
// fail these checks. test-live-events.js checks the real file.
// usage: npm test (all suites) or: node tests/test-events.js
const { chromium } = require('playwright-core');
const path = require('path');

const projectDir = process.argv[2] || path.resolve(__dirname, '..'); // the app folder (tests/ lives inside it)
const outDir = path.join(__dirname, 'output'); // screenshots (not committed)
require('fs').mkdirSync(outDir, { recursive: true });
const url = 'file:///' + path.join(projectDir, 'index.html').split(path.sep).join('/');
const KEY = 'mw4-tracker-v1';
const TZ = 'America/Los_Angeles';
const NOW = '2026-12-12T12:00:00-08:00'; // Saturday noon PT

let pass = 0, fail = 0;
const check = (label, ok, detail = '') => {
    if (ok) { pass++; console.log('  PASS ' + label); }
    else { fail++; console.log('  FAIL ' + label + (detail ? '  -> ' + detail : '')); }
};

// The same countdown rules as the app, worked out here from the data on its own
const HOUR = 3600000, DAY = 24 * HOUR, WEEK = 7 * DAY;
const times = (ev, now) => {
    let start, end;
    if (ev.weekly) {
        const first = Date.parse(ev.weekly.first), length = (ev.weekly.hours || 24) * HOUR;
        const k = Math.max(0, Math.floor((now - first) / WEEK));
        start = first + k * WEEK;
        if (now >= start + length) start += WEEK;
        end = start + length;
    } else { start = Date.parse(ev.start); end = ev.end ? Date.parse(ev.end) : null; }
    return { start, end, status: now < start ? 'upcoming' : (end === null || now < end) ? 'live' : 'ended' };
};
const about = (ev) => (ev.timeUnknown ? '~' : ''); // no time announced: the app counts from 10 AM PT
const span = (ms) => {
    const m = Math.max(1, Math.round(ms / 60000));
    const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), min = m % 60;
    return d ? `${d}D ${h}H` : h ? `${h}H ${min}M` : `${min}M`;
};

(async () => {
    const browser = await chromium.launch({ channel: 'msedge', headless: true });
    const context = await browser.newContext({ viewport: { width: 1400, height: 900 }, timezoneId: TZ });
    const sample = JSON.parse(require('fs').readFileSync(path.join(__dirname, 'samples', 'live-events.json'), 'utf8'));
    await context.addInitScript((sample) => {
        Object.defineProperty(window, 'MW4_LIVE_EVENTS', { get: () => sample, set: () => {}, configurable: true });
    }, sample);
    const page = await context.newPage();
    await page.clock.install({ time: new Date(NOW) });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(m.text()); });

    const open = async (seed) => {
        await page.evaluate(([KEY, seed]) => localStorage.setItem(KEY, JSON.stringify(seed)), [KEY, seed]);
        await page.reload();
    };
    const saved = () => page.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)), KEY);
    const eventsUi = (ui = {}) => ({ ui: { mode: 'events', view: 'detail', eventFilter: 'all', eventMode: 'all', ...ui } });
    const card = (id) => page.locator(`.event-card[data-event="${id}"]`);
    const sectionIds = (key) => page.locator(`.event-heading-${key} + .event-list .event-card`).evaluateAll(cs => cs.map(c => c.dataset.event));
    const clockOf = async (id) => card(id).locator('.event-clock').textContent();

    await page.goto(url);

    // ---------------------------------------------------------------
    console.log('\n1. Data file');
    const d = await page.evaluate(() => ({ events: window.MW4_TRACKER_DATA.events, season: window.MW4_TRACKER_DATA.seasonInfo }));
    const evs = d.events;
    const ev = (id) => evs.find(e => e.id === id) || {};
    check('Events listed, unique ids', evs.length >= 8 && new Set(evs.map(e => e.id)).size === evs.length, `${evs.length}`);
    check('Every event has a name, known modes, and a start (or a weekly rule) that parses',
        evs.every(e => e.name && (e.modes || []).length && e.modes.every(m => ['mp', 'dmz', 'wz'].includes(m))
            && (e.weekly ? !isNaN(Date.parse(e.weekly.first)) : !isNaN(Date.parse(e.start)) && (e.end === null || !isNaN(Date.parse(e.end))))));
    check('Every time carries a time zone (no floating times)', evs.every(e => [e.start, e.end, e.weekly && e.weekly.first].filter(Boolean)
        .every(t => /([+-]\d\d:\d\d|Z)$/.test(t))));
    check('An event with no end date says why (endNote)', evs.filter(e => !e.weekly && e.end === null).every(e => e.endNote));
    check('Counter rewards go up in order', evs.filter(e => e.counter).every(e => e.rewards.every((r, i, a) => typeof r.at === 'number' && (!i || r.at > a[i - 1].at))));
    check('Event camo ids are unique per event', evs.every(e => !e.camos || new Set(e.camos.map(c => c.id)).size === e.camos.length));
    const nc = ev('natural-concealment');
    check('Natural Concealment: 7 class camos + an automatic mastery camo, MP/DMZ/WZ text on each class camo',
        (nc.camos || []).filter(c => !c.auto).length === 7 && (nc.camos || []).filter(c => c.auto === 'all').length === 1
        && nc.camos.filter(c => !c.auto).every(c => c.challenge.mp && c.challenge.dmz && c.challenge.wz));
    check('Deathstalker briefing: counter with 1 / 3 / 5 / 7 / 10 rewards', (ev('threat-briefing-deathstalker').rewards || []).map(r => r.at).join() === '1,3,5,7,10');
    check('Season line is there', !!(d.season && d.season.name));

    // ---------------------------------------------------------------
    console.log('\n2. The EVENTS tab');
    const now = Date.parse(NOW);
    const liveCount = evs.filter(e => times(e, now).status === 'live').length;
    await open({ ui: { mode: 'track', view: 'detail' } });
    const tabs = await page.locator('#tabsContainer .toggle-button').evaluateAll(bs => bs.map(b => b.firstChild.textContent.trim()));
    check('EVENTS tab sits between DMZ and CHALLENGES', tabs.indexOf('EVENTS') === tabs.indexOf('DMZ') + 1 && tabs.indexOf('CHALLENGES') === tabs.indexOf('EVENTS') + 1, tabs.join(','));
    check(`The tab shows how many are live ("${liveCount} LIVE")`, (await page.locator('.events-toggle .tab-badge').textContent()) === `${liveCount} LIVE`);
    await page.locator('#tabsContainer .events-toggle').click();
    check('Clicking it opens EVENTS (saved), weapon list hidden', (await saved()).ui.mode === 'events' && await page.locator('.left-panel').isHidden()
        && (await page.locator('.right-panel-header h2').textContent()) === 'ALL EVENTS');
    check('Season line in the header', (await page.locator('.event-season').textContent()).startsWith(d.season.name));

    // ---------------------------------------------------------------
    console.log('\n3. Sections and countdowns (Sat 12 Dec, noon PT)');
    const expectIds = (status) => evs.filter(e => !e.weekly && times(e, now).status === status && (status !== 'ended' || now - times(e, now).end < 21 * DAY));
    const liveIds = expectIds('live').sort((a, b) => (times(a, now).end ?? Infinity) - (times(b, now).end ?? Infinity)).map(e => e.id);
    check('LIVE NOW: every live event, ending soonest first', (await sectionIds('live')).join() === liveIds.join(), `${(await sectionIds('live')).join()} vs ${liveIds.join()}`);
    check('Natural Concealment and the Deathstalker briefing are live', liveIds.includes('natural-concealment') && liveIds.includes('threat-briefing-deathstalker'));
    const upIds = expectIds('upcoming').sort((a, b) => times(a, now).start - times(b, now).start).map(e => e.id);
    check('UPCOMING: soonest first (Resupply Run: X01 among them)', (await sectionIds('upcoming')).join() === upIds.join() && upIds.includes('resupply-run-x01'), (await sectionIds('upcoming')).join());
    check('EVERY WEEK: Joint Fire', (await sectionIds('weekly')).includes('joint-fire'));
    check('ENDED: The Captain\'s briefing (ended 2 Dec), dimmed', (await sectionIds('ended')).includes('threat-briefing-captain')
        && (await card('threat-briefing-captain').getAttribute('class')).includes('event-ended'));
    const ds = ev('threat-briefing-deathstalker');
    check(`Deathstalker clock: "LIVE · ENDS IN ${about(ds)}${span(times(ds, now).end - now)}" (~ = no time announced)`, (await clockOf(ds.id)) === `LIVE · ENDS IN ${about(ds)}${span(times(ds, now).end - now)}`, await clockOf(ds.id));
    const rr = ev('resupply-run-x01');
    check(`Resupply Run clock: "STARTS IN ${about(rr)}${span(times(rr, now).start - now)}"`, (await clockOf(rr.id)) === `STARTS IN ${about(rr)}${span(times(rr, now).start - now)}`, await clockOf(rr.id));
    const woc = ev('war-on-christmas');
    check('Event Pass has a published time: no "~" (ENDS IN 23D 21H on 12 Dec noon PT)', !woc.timeUnknown && (await clockOf(woc.id)) === `LIVE · ENDS IN ${span(times(woc, now).end - now)}`, await clockOf(woc.id));
    check('No time announced → the card says so', (await card(ds.id).locator('.event-time-note').count()) === 1 && await card(woc.id).locator('.event-time-note').count() === 0);
    const jf = ev('joint-fire'), jt = times(jf, now);
    check('Joint Fire: next Friday occurrence, right status', (await clockOf('joint-fire')) === (jt.status === 'live' ? `LIVE · ENDS IN ${about(jf)}${span(jt.end - now)}` : `STARTS IN ${about(jf)}${span(jt.start - now)}`)
        && new Date(jt.start).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'America/Los_Angeles' }) === 'Friday', await clockOf('joint-fire'));
    check('A published time is shown in your local time ("(your time)")', (await card('war-on-christmas').locator('.event-when').textContent()).endsWith('(your time)'),
        await card('war-on-christmas').locator('.event-when').textContent());
    check('Free trial in LA time: Fri 18 Dec, 10:00 AM → Mon 21 Dec', /Fri, Dec 18.*10:00\sAM.*Mon, Dec 21/.test(await card('free-trial').locator('.event-when').textContent()), await card('free-trial').locator('.event-when').textContent());
    check('A live event has a progress bar; an upcoming one doesn\'t', await card('natural-concealment').locator('.event-progress').count() === 1
        && await card('resupply-run-x01').locator('.event-progress').count() === 0);
    // The sidebar's filters and their status lines (the old stat tiles)
    const side = (view) => page.locator(`#eventsNav [data-view="${view}"]`);
    const metaOf = (view) => side(view).locator('.side-nav-meta').textContent();
    const within = evs.map(e => ({ e, t: times(e, now) })).filter(x => x.t.status !== 'ended' || now - x.t.end < 21 * DAY);
    const soonCount = within.filter(x => x.t.status === 'live' && x.t.end !== null && x.t.end - now < 48 * HOUR).length;
    const upCount = within.filter(x => x.t.status === 'upcoming').length;
    check(`Sidebar: ${within.length} events, ${liveCount} on now (${soonCount} ending within 48h), ${upCount} coming up`, (await metaOf('all')) === `${within.length} events`
        && (await metaOf('live')) === `${liveCount} on now${soonCount ? ` · ${soonCount} ending within 48h` : ''}` && (await metaOf('upcoming')) === `${upCount} coming up`, `${await metaOf('all')} | ${await metaOf('live')} | ${await metaOf('upcoming')}`);
    check('Sidebar: each mode says how many events it has', (await Promise.all(['mp', 'dmz', 'wz'].map(m => metaOf(`mode-${m}`)))).join()
        === ['mp', 'dmz', 'wz'].map(m => within.filter(x => x.e.modes.includes(m)).length).map(n => `${n} event${n === 1 ? '' : 's'}`).join());
    check('Event camos 0/N in the header', /^EVENT CAMOS 0\/\d+$/.test(await page.locator('.event-camo-total').textContent()), await page.locator('.event-camo-total').textContent());
    const headBox = await page.locator('.events-header').boundingBox(), firstCard = await page.locator('.event-card').first().boundingBox();
    check(`The header is one slim line (${Math.round(headBox.height)}px), and the first card starts in the top quarter of the window`, headBox.height <= 80 && firstCard.y <= 900 / 4, `card at ${firstCard.y}`);
    await page.screenshot({ path: path.join(outDir, 'events.png') });

    // ---------------------------------------------------------------
    console.log('\n4. Filters');
    await side('live').click();
    check('LIVE is highlighted, and the title says LIVE', (await side('live').getAttribute('aria-current')) === 'true' && await page.locator('#eventsNav .side-nav-item.active').count() === 2
        && (await page.locator('.events-header h2').textContent()) === 'LIVE');
    check('LIVE filter: only live sections (plus weekly events that are live)', await page.locator('.event-heading-upcoming').count() === 0
        && await page.locator('.event-heading-ended').count() === 0 && (await saved()).ui.eventFilter === 'live');
    await side('ended').click();
    check('ENDED filter: only ended events', await page.locator('.event-heading-live').count() === 0 && await page.locator('.event-heading-ended').count() === 1);
    await side('all').click();
    await side('mode-wz').click();
    const shown = await page.locator('.event-card').evaluateAll(cs => cs.map(c => c.dataset.event));
    check('WARZONE: DMZ-only events are hidden (Deathstalker briefing), Warzone ones stay', !shown.includes('threat-briefing-deathstalker')
        && shown.every(id => ev(id).modes.includes('wz')) && (await saved()).ui.eventMode === 'wz', shown.join(','));
    check('WARZONE: the title says so, and the sidebar counts only Warzone events', (await page.locator('.events-header h2').textContent()) === 'ALL EVENTSWARZONE'
        && (await metaOf('all')) === `${shown.length} events`, `${await metaOf('all')} / ${shown.length}`);
    check('WARZONE: event camos show only the Warzone text', (await card('natural-concealment').locator('.event-camo').first().locator('.event-mode-tag').allTextContents()).join() === 'WZ');
    await side('mode-all').click();

    // Folding the sidebar (its own setting, apart from the DMZ one)
    const wide = (await page.locator('#eventsNav').boundingBox()).width;
    await page.locator('#eventsNav .side-nav-toggle').click();
    const slim = (await page.locator('#eventsNav').boundingBox()).width;
    check(`« folds the filters down to icons (${Math.round(wide)} → ${Math.round(slim)}px), saved, the DMZ sidebar isn't touched`, slim <= 64 && (await saved()).ui.eventsNavCollapsed === true && (await saved()).ui.dmzNavCollapsed === false);
    check('…8 icons, each with its name and count on hover', await page.locator('#eventsNav .side-nav-icon').count() === 8 && /^WARZONE · \d+ events?$/.test(await side('mode-wz').getAttribute('title')));
    await side('upcoming').click();
    check('…an icon still filters', (await page.locator('.events-header h2').textContent()) === 'UPCOMING' && await page.locator('#eventsNav.collapsed').count() === 1);
    await page.screenshot({ path: path.join(outDir, 'events-folded.png') });
    await side('all').click();
    await page.locator('#eventsNav .side-nav-toggle').click();
    check('» opens it again', (await saved()).ui.eventsNavCollapsed === false && await side('all').locator('.side-nav-label').isVisible());
    await page.locator('#tabsContainer .toggle-button', { hasText: /^DMZ$/ }).click();
    check('On DMZ its own sidebar shows, not this one', await page.locator('#dmzNav').isVisible() && await page.locator('#eventsNav').isHidden());
    await page.locator('#tabsContainer .events-toggle').click();
    check('Back on EVENTS: the other way round', await page.locator('#eventsNav').isVisible() && await page.locator('#dmzNav').isHidden());

    // ---------------------------------------------------------------
    console.log('\n5. Reward counter (Deathstalker cores)');
    const plus = card(ds.id).getByRole('button', { name: /one more/ });
    await plus.click(); await plus.click(); await plus.click();
    check('+ three times → 3, saved', (await card(ds.id).locator('.event-counter-input').inputValue()) === '3' && (await saved()).events[ds.id].count === 3);
    check('Rewards at 1 and 3 light up; 5 doesn\'t', await card(ds.id).locator('.event-reward.reached').count() === 2);
    check(`"Next: 5 → ${ds.rewards[2].text} (2 to go)"`, (await card(ds.id).locator('.event-next').textContent()) === `Next: 5 → ${ds.rewards[2].text} (2 to go)`);
    await card(ds.id).locator('.event-counter-input').fill('12');
    await card(ds.id).locator('.event-counter-input').press('Enter');
    check('Typing 12 → every reward reached', (await card(ds.id).locator('.event-next').textContent()) === 'Every reward reached' && await card(ds.id).locator('.event-reward.reached').count() === 5);
    await card(ds.id).getByRole('button', { name: /one less/ }).click();
    check('− works (11)', (await saved()).events[ds.id].count === 11);

    // ---------------------------------------------------------------
    console.log('\n6. Event camos (Natural Concealment)');
    const ncCard = card('natural-concealment');
    const classCamos = nc.camos.filter(c => !c.auto), auto = nc.camos.find(c => c.auto);
    check(`${nc.camos.length} camos listed, 0/${nc.camos.length}`, await ncCard.locator('.event-camo').count() === nc.camos.length
        && (await ncCard.locator('.event-camo-label .recipe-count').textContent()) === `0/${nc.camos.length}`);
    check('Each class camo shows MP, DMZ and WZ text', (await ncCard.locator('.event-camo').first().locator('.event-mode-tag').allTextContents()).join() === 'MP,DMZ,WZ');
    check(`${auto.name} can't be ticked by hand`, await ncCard.locator('.event-camo.auto input').isDisabled());
    for (let i = 0; i < classCamos.length; i++) await ncCard.locator('.event-camo:not(.auto) input').nth(i).check();
    check(`Ticking all 7 class camos → ${auto.name} done by itself, ${nc.camos.length}/${nc.camos.length}`, await ncCard.locator('.event-camo.auto input').isChecked()
        && (await ncCard.locator('.event-camo-label .recipe-count').textContent()) === `${nc.camos.length}/${nc.camos.length}`);
    check('Ticks saved by camo id', Object.keys((await saved()).events['natural-concealment'].camos).sort().join() === classCamos.map(c => c.id).sort().join());
    await ncCard.locator('.event-camo:not(.auto) input').first().uncheck();
    check(`Unticking one → ${auto.name} not done`, !(await ncCard.locator('.event-camo.auto input').isChecked()));
    const camoTile = await page.locator('.event-camo-total strong').textContent();
    check('The header counts event camos', camoTile.startsWith(`${classCamos.length - 1}/`), camoTile);
    await ncCard.scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(outDir, 'events-camos.png') });

    // ---------------------------------------------------------------
    console.log('\n6b. Trade list (Resupply Run: X01)');
    const x01 = ev('resupply-run-x01'), xCard = card('resupply-run-x01');
    const trades = x01.tasks.filter(t => !t.auto), sere = x01.tasks.find(t => t.auto);
    check('Data: 6 trades + the SERE Kit for doing all of them, unique ids, every trade has 3 costs',
        trades.length === 6 && sere && sere.auto === 'all' && new Set(x01.tasks.map(t => t.id)).size === x01.tasks.length
        && trades.every(t => Array.isArray(t.cost) && t.cost.length === 3 && t.cost.every(([n, q]) => n && q > 0)));
    check('Data: the unconfirmed costs are flagged (verify note names codcentral)', /codcentral/.test(x01.verify || ''));
    await xCard.scrollIntoViewIfNeeded();
    check(`Card shows "${x01.tasksLabel}" with 0/${x01.tasks.length}`, (await xCard.locator('.event-camo-label').first().textContent()).startsWith(x01.tasksLabel)
        && (await xCard.locator('.event-camo-label .recipe-count').first().textContent()) === `0/${x01.tasks.length}`);
    check(`${x01.tasks.length} rows, each trade lists its 3 costs`, await xCard.locator('.event-task').count() === x01.tasks.length
        && (await xCard.locator('.event-task:not(.auto)').evaluateAll(rs => rs.map(r => r.querySelectorAll('.event-task-chip').length))).every(n => n === 3));
    const chipText = await xCard.locator('.event-task-chip').allTextContents();
    check('Cost chips read "amount name" (6 High-Tenacity Fibers, 2 Weapons Grade Isotope)', chipText.includes('6 High-Tenacity Fibers') && chipText.includes('2 Weapons Grade Isotope'), chipText.slice(0, 4).join(' | '));
    const isotope = xCard.locator('.event-task-chip', { hasText: 'Weapons Grade Isotope' });
    check('A valuable that isn\'t a printer material takes its rarity from the data (Isotope = legendary)', (await isotope.getAttribute('class')).includes('rarity-legendary'));
    check('Every cost chip is coloured by rarity', (await xCard.locator('.event-task-chip').evaluateAll(cs => cs.every(c => /rarity-/.test(c.className)))));
    const gg = xCard.locator('.event-task', { hasText: 'GILDED GUARDIAN' }).locator('.event-camo-name');
    check('Trade names coloured by rarity (Gilded Guardian = ultra red)', (await gg.getAttribute('class')).includes('rarity-ultra')
        && await gg.evaluate(n => getComputedStyle(n).color) === 'rgb(255, 77, 94)', await gg.evaluate(n => getComputedStyle(n).color));
    check('The ⚠ unconfirmed line shows on the card', (await xCard.textContent()).includes('Unconfirmed'));
    check(`${sere.name} can't be ticked by hand`, await xCard.locator('.event-task.auto input').isDisabled());
    for (let i = 0; i < trades.length; i++) await xCard.locator('.event-task:not(.auto) input').nth(i).check();
    check(`All six trades → ${sere.name} ticks itself, ${x01.tasks.length}/${x01.tasks.length}`, await xCard.locator('.event-task.auto input').isChecked()
        && (await xCard.locator('.event-camo-label .recipe-count').first().textContent()) === `${x01.tasks.length}/${x01.tasks.length}`);
    check('Ticks saved by trade id (the auto one isn\'t saved)', Object.keys((await saved()).events['resupply-run-x01'].tasks).sort().join() === trades.map(t => t.id).sort().join());
    check('Done trades are dimmed', await xCard.locator('.event-task.done').count() === x01.tasks.length);
    await xCard.locator('.event-task:not(.auto) input').first().uncheck();
    check(`Untick one → ${sere.name} not done, ${trades.length - 1}/${x01.tasks.length}`, !(await xCard.locator('.event-task.auto input').isChecked())
        && (await xCard.locator('.event-camo-label .recipe-count').first().textContent()) === `${trades.length - 1}/${x01.tasks.length}`);
    check('Trade ticks don\'t touch the event camo ticks', JSON.stringify((await saved()).events['resupply-run-x01'].camos) === '{}');
    await page.setViewportSize({ width: 1400, height: 2000 }); // the whole card in one shot
    await xCard.scrollIntoViewIfNeeded();
    await xCard.screenshot({ path: path.join(outDir, 'events-trades.png') });
    await page.setViewportSize({ width: 1400, height: 900 });

    // ---------------------------------------------------------------
    console.log('\n7. Time moves on');
    const before = await clockOf(ds.id);
    await page.clock.fastForward('01:00:00');
    const after = await clockOf(ds.id);
    check('An hour later the countdown has ticked (no reload)', after !== before && after === `LIVE · ENDS IN ${about(ds)}${span(times(ds, now + HOUR).end - (now + HOUR))}`, `${before} → ${after}`);
    const msToEnd = times(ds, now + HOUR).end - (now + HOUR);
    await page.clock.fastForward(msToEnd - DAY);
    check('Under 48 hours left → amber "ending soon"', (await card(ds.id).getAttribute('class')).includes('ending-soon'));
    await page.clock.fastForward(DAY + 60000);
    check('Past its end the briefing moves to ENDED by itself', (await sectionIds('ended')).includes(ds.id) && !(await sectionIds('live')).includes(ds.id), (await sectionIds('live')).join());
    check('Your counter is kept after it ends', (await saved()).events[ds.id].count === 11);

    // ---------------------------------------------------------------
    console.log('\n8. Older saves, backup, phone');
    await open({ camos: { track: { M4: { mil1: true } } }, ui: { mode: 'events', view: 'detail' } });
    check('A save from before EVENTS opens fine (filters default to ALL)', (await saved()).ui.eventFilter === 'all' && (await saved()).ui.eventMode === 'all'
        && await page.locator('.event-card').count() > 0);
    await open({ events: { 'natural-concealment': { count: 'x', camos: { 'nc-ar': true, junk: 'yes' } }, 'resupply-run-x01': { count: 2, tasks: { 'survivor-box': true, junk: 1 } } }, ...eventsUi() });
    check('Bad saved values are cleaned (count 0, only true ticks kept)', JSON.stringify((await saved()).events['natural-concealment']) === JSON.stringify({ count: 0, camos: { 'nc-ar': true }, tasks: {} }));
    check('Trade ticks are cleaned the same way', JSON.stringify((await saved()).events['resupply-run-x01'].tasks) === JSON.stringify({ 'survivor-box': true })
        && await card('resupply-run-x01').locator('.event-task input:checked').count() === 1);
    await page.setViewportSize({ width: 1050, height: 800 });
    await page.waitForTimeout(200);
    const navBox = await page.locator('#eventsNav').boundingBox(), pageBox = await page.locator('#rightPanel').boundingBox();
    check('1050px: the filters sit in rows above the page, which gets the full width', navBox.y + navBox.height <= pageBox.y && Math.abs(navBox.width - pageBox.width) <= 2);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);
    check('Phone: no sideways page scroll, and the first card is on the first screen', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
        && (await page.locator('.event-card').first().boundingBox()).y < 844 * 0.75, JSON.stringify(await page.locator('.event-card').first().boundingBox()));
    check('Phone width: cards fit the screen', await page.locator('.event-card').first().evaluate(c => c.getBoundingClientRect().right <= window.innerWidth + 1));
    await page.screenshot({ path: path.join(outDir, 'events-phone.png') });

    console.log('\nJS errors on the page: ' + (errors.length ? '\n  ' + errors.join('\n  ') : 'none'));
    check('No JS errors', errors.length === 0);
    await browser.close();
    console.log(`\n${pass} passed, ${fail} failed`);
    process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
