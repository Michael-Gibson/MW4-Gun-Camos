// Headless browser test: on a gun's page, the row with the gun name and the
// MULTIPLAYER / DMZ / WARZONE toggle stays pinned to the top while you scroll.
// usage: npm test (all suites) or: node tests/test-sticky-header.js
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
        await page.waitForTimeout(100);
    };
    const bar = () => page.locator('.camo-header');
    const viewBtn = (label) => page.locator('.view-toggle .segment', { hasText: new RegExp(`^${label}$`) });
    // Where the bar is, and whether it's the thing actually on top at its centre
    // sel: '.camo-header' (the whole pinned header) or ROW (phones pin just the gun row)
    const ROW = '.camo-header > .title-row';
    const barState = (sel = '.camo-header') => page.evaluate((sel) => {
        const b = document.querySelector(sel);
        const r = b.getBoundingClientRect();
        const panel = document.getElementById('rightPanel').getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), panelTop: Math.round(panel.top), onTop: b.contains(hit) };
    }, sel);
    const panelScroll = () => page.evaluate(() => document.getElementById('rightPanel').scrollTop);
    const saved = () => page.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)), KEY);
    const scrollPanelToBottom = () => page.evaluate(() => { const p = document.getElementById('rightPanel'); p.scrollTop = p.scrollHeight; });

    await page.goto(url);

    // ---------------------------------------------------------------
    console.log('\n1. Desktop: the camo panel scrolls, the gun row stays');
    await open({ ui: { mode: 'track', view: 'detail', gun: 'M4', trackMode: 'mp' } });
    let s0 = await barState();
    check('Gun row (name + MULTIPLAYER / DMZ / WARZONE) sits at the top of the panel', Math.abs(s0.top - s0.panelTop) <= 2 && s0.onTop, JSON.stringify(s0));
    await scrollPanelToBottom();
    await page.waitForTimeout(100);
    const scrolled = await panelScroll();
    let s1 = await barState();
    check('After scrolling to the bottom (Completionist camos), it is still at the top and on top of the camos',
        scrolled > 500 && Math.abs(s1.top - s1.panelTop) <= 2 && s1.onTop, JSON.stringify({ scrolled, ...s1 }));
    check('Gun name visible in it', (await bar().locator('h2').textContent()) === 'M4' && await bar().locator('h2').isVisible());
    const inView = (loc) => loc.evaluate(e => {
        const r = e.getBoundingClientRect(), p = document.getElementById('rightPanel').getBoundingClientRect();
        return r.height > 0 && r.top >= p.top - 1 && r.bottom <= p.bottom + 1;
    });
    check('The "MULTIPLAYER CAMO TRACK" line and the shared line stay visible too',
        await inView(bar().locator('.panel-subtitle')) && await inView(bar().locator('.panel-hint'))
        && (await bar().locator('.panel-hint').textContent()).startsWith('Every camo here is shared'));
    check('The WEAPON LEVEL bar stays visible too (level, Next, SET LEVEL)', await inView(bar().locator('.weapon-level'))
        && await inView(bar().locator('.weapon-level-btn')) && await inView(bar().locator('.weapon-level-hint')));
    const oneRow = await bar().locator('.weapon-level').evaluate(box => {
        const mid = (sel) => { const r = box.querySelector(sel).getBoundingClientRect(); return r.top + r.height / 2; };
        const ys = ['.weapon-level-title', '.weapon-level-value', '.weapon-level-hint', '.weapon-level-btn'].map(mid);
        return Math.max(...ys) - Math.min(...ys) < 12;
    });
    check('Level, "Next:" text and SET LEVEL are on one row', oneRow);
    const headerHeight = await bar().evaluate(e => Math.round(e.getBoundingClientRect().height));
    check(`The pinned block stays compact (${headerHeight}px)`, headerHeight <= 200, String(headerHeight));
    await page.screenshot({ path: path.join(outDir, 'sticky-desktop-scrolled.png') });
    await viewBtn('WARZONE').click();
    check('Clicking WARZONE down there switches the view', /^WARZONE camo track$/i.test(await page.locator('.panel-subtitle').first().textContent()));
    check('…and keeps your place (no jump back to the top)', Math.abs((await panelScroll()) - scrolled) <= 5, `${await panelScroll()} vs ${scrolled}`);
    s1 = await barState();
    check('…with the row still pinned', Math.abs(s1.top - s1.panelTop) <= 2 && s1.onTop);
    await viewBtn('DMZ').click();
    check('DMZ works from there too', /^DMZ camo track$/i.test(await page.locator('.panel-subtitle').first().textContent()) && Math.abs((await panelScroll()) - scrolled) <= 5);
    const rowUnderBar = await page.evaluate(() => {
        // The first camo row below the bar should be fully visible (not hidden under the bar)
        const b = document.querySelector('.camo-header').getBoundingClientRect();
        const rows = [...document.querySelectorAll('.camo-row')].map(r => r.getBoundingClientRect()).filter(r => r.bottom > b.bottom + 5);
        return rows.length > 0;
    });
    check('Camos below the row stay visible', rowUnderBar);

    // ---------------------------------------------------------------
    console.log('\n2. Prestige tab and short screens');
    await page.setViewportSize({ width: 1400, height: 560 });
    await open({ ui: { mode: 'prestige', view: 'detail', gun: 'M4' } });
    await scrollPanelToBottom();
    await page.waitForTimeout(100);
    const sp = await barState();
    check('Prestige tab: gun row pinned too', (await panelScroll()) > 0 && Math.abs(sp.top - sp.panelTop) <= 2 && sp.onTop, JSON.stringify(sp));
    await page.setViewportSize({ width: 1400, height: 900 });

    // ---------------------------------------------------------------
    console.log('\n3. Phone: the camo panel is short, so only the gun row (name + MP / DMZ / WARZONE) is pinned');
    await page.setViewportSize({ width: 390, height: 844 });
    await open({ ui: { mode: 'track', view: 'detail', gun: 'KG-7 VULCAN', trackMode: 'mp' } });
    await page.locator('#rightPanel').scrollIntoViewIfNeeded();
    await scrollPanelToBottom();
    await page.waitForTimeout(150);
    const phScroll = await panelScroll();
    const ph = await barState(ROW);
    check('Scrolled to the bottom of the camos: the row is at the top of the panel', phScroll > 500 && Math.abs(ph.top - ph.panelTop) <= 2 && ph.onTop, JSON.stringify({ phScroll, ...ph }));
    check('All three buttons are visible', await viewBtn('MULTIPLAYER').isVisible() && await viewBtn('DMZ').isVisible() && await viewBtn('WARZONE').isVisible());
    await page.screenshot({ path: path.join(outDir, 'sticky-phone-scrolled.png') });
    await viewBtn('WARZONE').click();
    await page.waitForTimeout(150);
    check('Clicking WARZONE switches the view and keeps your place', /^WARZONE camo track$/i.test(await page.locator('.panel-subtitle').first().textContent())
        && Math.abs((await panelScroll()) - phScroll) <= 5, `${await panelScroll()} vs ${phScroll}`);
    const ph2 = await barState(ROW);
    check('…row still at the top', Math.abs(ph2.top - ph2.panelTop) <= 2 && ph2.onTop);
    check('No sideways scrolling', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    check('The shared line and WEAPON LEVEL bar scroll away on phones (room for the camos)', !(await page.locator('.weapon-level-btn').evaluate(e => {
        const r = e.getBoundingClientRect(), p = document.getElementById('rightPanel').getBoundingClientRect();
        return r.bottom > p.top && r.top < p.bottom;
    })));

    // ---------------------------------------------------------------
    console.log('\n4. DMZ: the header (section title, subtitle, stat tiles) stays at the top too; the sections stay in the sidebar');
    await page.setViewportSize({ width: 1400, height: 900 });
    const PIN = '.pinned-header';
    const pinnedAfterScroll = async (label, shot, minScroll = 300) => {
        await scrollPanelToBottom();
        await page.waitForTimeout(100);
        const st = await barState(PIN);
        const ok = (await panelScroll()) > minScroll && Math.abs(st.top - st.panelTop) <= 2 && st.onTop;
        check(`${label}: still at the top after scrolling down`, ok, JSON.stringify({ scroll: await panelScroll(), ...st }));
        if (shot) await page.screenshot({ path: path.join(outDir, shot) });
    };
    const inPin = async (sel) => (await page.locator(`${PIN} ${sel}`).count()) > 0 && await page.locator(`${PIN} ${sel}`).first().isVisible();

    await open({ ui: { mode: 'loadout', view: 'detail', dmzView: 'weapons', dmzGun: null } });
    check('Weapons & Manuals: section title, subtitle and the 4 stat tiles are in the pinned header',
        (await page.locator(`${PIN} h2`).textContent()) === 'WEAPONS & MANUALS' && await inPin('.panel-subtitle') && await page.locator(`${PIN} .stat-card`).count() === 4);
    check('…and no sub-tab row in it any more (the sections are in the DMZ sidebar)', await page.locator(`${PIN} .view-toggle`).count() === 0 && await page.locator('#dmzNav').isVisible());
    await pinnedAfterScroll('Weapons & Manuals', 'sticky-dmz-weapons.png');
    check('…the DMZ sidebar is still on screen after scrolling', await page.locator('#dmzNav').evaluate(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }));
    await page.locator('#dmzNav .side-nav-label', { hasText: /^BLUEPRINTS & RECIPES$/ }).click();
    check('…the sidebar works from down there (Blueprints opens)', (await page.locator(`${PIN} .panel-subtitle`).textContent()).startsWith('Check off the 3D Printer recipes'));

    await open({ ui: { mode: 'loadout', view: 'detail', dmzView: 'blueprints', dmzGun: null } });
    check('Blueprints: title, subtitle, 2 stat tiles and the Show filter are pinned',
        await inPin('h2') && await page.locator(`${PIN} .stat-card`).count() === 2 && await inPin('.bp-filter-row'));
    check('Blueprints: the add-recipe form is gone', await page.locator('#rightPanel .bp-add-form').count() === 0);
    await pinnedAfterScroll('Blueprints & Recipes', 'sticky-dmz-blueprints.png');
    await page.locator(`${PIN} .bp-filter-row .segment`, { hasText: /^OBTAINED$/ }).click();
    check('…the Show filter works from down there', (await saved()).ui.bpFilter === 'obtained');

    await open({ ui: { mode: 'loadout', view: 'detail', dmzView: 'notes', dmzGun: null } });
    check('Notes & Materials: title and subtitle are pinned', (await page.locator(`${PIN} h2`).textContent()) === 'NOTES & MATERIALS' && await inPin('.panel-subtitle'));
    await pinnedAfterScroll('Notes & Materials', 'sticky-dmz-notes.png');

    await open({ ui: { mode: 'loadout', view: 'detail', dmzView: 'weapons', dmzGun: 'M4' } });
    check('A weapon\'s DMZ page: back button + gun name are pinned', await inPin('.back-button') && (await page.locator(`${PIN} h2`).textContent()) === 'M4');
    await page.setViewportSize({ width: 1400, height: 520 });
    await pinnedAfterScroll('A weapon\'s DMZ page', 'sticky-dmz-gun.png', 100); // a short page
    await page.locator(`${PIN} .back-button`).click();
    check('…"← All weapons" works from down there', await page.locator('.dmz-card').count() > 30);
    await page.setViewportSize({ width: 1400, height: 900 });

    console.log('\n5. DMZ on a phone: only the title row is pinned; the sections are a row above the page');
    await page.setViewportSize({ width: 390, height: 844 });
    await open({ ui: { mode: 'loadout', view: 'detail', dmzView: 'blueprints', dmzGun: null } });
    await page.locator('#rightPanel').scrollIntoViewIfNeeded();
    await scrollPanelToBottom();
    await page.waitForTimeout(150);
    const pr = await barState(`${PIN} > .title-row`);
    check('Title row at the top of the panel', Math.abs(pr.top - pr.panelTop) <= 2 && pr.onTop, JSON.stringify(pr));
    check('Phone: the DMZ sections sit in one row above the page', await page.locator('#dmzNav').evaluate(n => {
        const tops = [...n.querySelectorAll('.side-nav-item')].map(b => Math.round(b.getBoundingClientRect().top));
        return tops.length === 6 && new Set(tops).size === 1 && n.getBoundingClientRect().bottom <= document.getElementById('rightPanel').getBoundingClientRect().top;
    }));
    check('No sideways scrolling', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await page.screenshot({ path: path.join(outDir, 'sticky-dmz-phone.png') });

    console.log('\nJS errors on the page: ' + (errors.length ? '\n  ' + errors.join('\n  ') : 'none'));
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
