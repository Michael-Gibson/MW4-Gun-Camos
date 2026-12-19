// Headless browser test: the navigation layout. The tabs sit in the header bar, the colour key
// only shows where it means something, DMZ is its own screen with its sections down the left,
// the panels reach the bottom of the window, and MAP > EXPAND lets the map fill the window.
// usage: npm test (all suites) or: node tests/test-nav.js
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
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(m.text()); });

    const open = async (ui) => {
        await page.evaluate(([KEY, ui]) => localStorage.setItem(KEY, JSON.stringify({ ui })), [KEY, ui]);
        await page.reload();
        await page.waitForTimeout(150);
    };
    const saved = () => page.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)), KEY);
    const rect = (sel) => page.locator(sel).first().evaluate(e => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height }; });
    const visible = (sel) => page.locator(sel).first().isVisible();
    const navItems = () => page.locator('#dmzNav .side-nav-item');
    const navLabel = (label) => page.locator('#dmzNav .side-nav-label', { hasText: new RegExp(`^${label}$`) });
    const h2 = () => page.locator('#rightPanel .pinned-header h2').first().textContent();
    const DMZ = (ui = {}) => ({ mode: 'loadout', view: 'detail', dmzGun: null, ...ui });

    await page.goto(url);

    // ---------------------------------------------------------------
    console.log('\n1. Header: title, tabs and Export / Import / Reset in one bar');
    await open({ mode: 'track', view: 'detail', gun: 'M4' });
    check('The tabs are inside the header bar', await page.locator('.app-header #tabsContainer').count() === 1);
    const tabs = await page.locator('#tabsContainer .toggle-button').evaluateAll(bs => bs.map(b => b.firstChild.textContent.trim()));
    check('Tabs: CAMO TRACK, PRESTIGE, MASTERY, NEXT, DMZ, EVENTS, CHALLENGES, STATS', tabs.join() === 'CAMO TRACK,PRESTIGE,MASTERY,NEXT,DMZ,EVENTS,CHALLENGES,STATS', tabs.join());
    const hdr = await rect('.app-header');
    const tabTops = await page.locator('#tabsContainer .toggle-button').evaluateAll(bs => bs.map(b => Math.round(b.getBoundingClientRect().top)));
    check(`1400px window: one slim bar (${Math.round(hdr.height)}px), all tabs on one row`, hdr.height <= 70 && new Set(tabTops).size === 1, `${hdr.height} ${tabTops}`);
    const title = await rect('.app-title'), first = await rect('#tabsContainer .toggle-button'), exp = await rect('#exportBtn');
    check('…title on the left, then the tabs, then Export', title.right < first.left && first.right < exp.left);
    await page.screenshot({ path: path.join(outDir, 'nav-header.png'), clip: { x: 0, y: 0, width: 1400, height: 120 } });

    // ---------------------------------------------------------------
    console.log('\n2. The colour key only shows where it means something');
    check('Camo Track: the tier colours are shown', await visible('#legend') && (await page.locator('#legend').textContent()).startsWith('Colors:'));
    await open(DMZ({ dmzView: 'weapons' }));
    check('DMZ Weapons & Manuals: the Gunsmith / War Spoils key is shown', await visible('#legend') && /Locked at Gunsmith/.test(await page.locator('#legend').textContent()));
    for (const v of ['blueprints', 'notes', 'bosses', 'keys', 'map']) {
        await open(DMZ({ dmzView: v }));
        check(`DMZ ${v}: no colour key (and no empty gap for it)`, !(await visible('#legend')));
    }
    await open(DMZ({ dmzView: 'blueprints', dmzGun: 'M4' }));
    check('A weapon\'s DMZ page (opened from Blueprints): the key is shown', await visible('#legend'));
    await open({ mode: 'events', view: 'detail' });
    check('EVENTS: no colour key', !(await visible('#legend')));

    // ---------------------------------------------------------------
    console.log('\n3. DMZ is its own screen: the sections are down the left');
    await open({ mode: 'track', view: 'detail', gun: 'M4' });
    check('Not on DMZ: no DMZ sections, the weapon list is shown', !(await visible('#dmzNav')) && await visible('.left-panel'));
    await page.locator('#tabsContainer .loadout-toggle', { hasText: /^DMZ$/ }).click();
    check('DMZ tab: the sections are shown and the weapon list is hidden', await visible('#dmzNav') && !(await visible('.left-panel')));
    const labels = await page.locator('#dmzNav .side-nav-label').allTextContents();
    check('8 sections in order', labels.join() === 'WEAPONS & MANUALS,BLUEPRINTS & RECIPES,NOTES & MATERIALS,BOSS BOARD,KEYS,MAP,TRAIT PLANNER,REFERENCE', labels.join());
    const tops = await navItems().evaluateAll(bs => bs.map(b => Math.round(b.getBoundingClientRect().top)));
    check('…stacked one under the other', tops.every((t, i) => i === 0 || t > tops[i - 1]));
    const nav = await rect('#dmzNav'), panel = await rect('#rightPanel');
    check('Sidebar on the left of the page, page next to it', nav.right < panel.left && Math.abs(nav.top - panel.top) <= 2);
    check('Only the open section is highlighted (aria-current too)', await page.locator('#dmzNav .side-nav-item.active').count() === 1
        && await page.locator('#dmzNav .side-nav-item.active').getAttribute('data-view') === 'weapons'
        && await page.locator('#dmzNav [aria-current="page"]').getAttribute('data-view') === 'weapons');
    check('Page title is the section name', (await h2()) === 'WEAPONS & MANUALS');
    check('The page has no sub-tab row any more', await page.locator('#rightPanel .view-toggle').count() === 0);
    const metas = await page.locator('#dmzNav .side-nav-meta').allTextContents();
    check('Each section has a status line (0/37 unlocked, recipes, 0/18 killed, keys)', /^0\/\d+ unlocked$/.test(metas[0]) && /^\d+\/\d+ recipes$/.test(metas[1])
        && /^0\/\d+ killed$/.test(metas[3]) && /^\d+ keys$/.test(metas[4]) && metas.every(Boolean), metas.join(' | '));

    await navLabel('BOSS BOARD').click();
    check('Clicking BOSS BOARD opens it and saves it', (await h2()) === 'BOSS BOARD' && (await saved()).ui.dmzView === 'bosses'
        && await page.locator('#dmzNav .side-nav-item.active').getAttribute('data-view') === 'bosses');
    await page.locator('.boss-card').first().click();
    check('A boss page keeps the sidebar', (await saved()).ui.bossId && await visible('#dmzNav'));
    await navLabel('BOSS BOARD').click();
    check('Clicking BOSS BOARD again from a boss page goes back to the board', !(await saved()).ui.bossId && (await h2()) === 'BOSS BOARD');

    await open(DMZ({ dmzView: 'weapons', dmzGun: 'M4' }));
    check('A weapon\'s DMZ page keeps the sidebar (Weapons highlighted)', await visible('#dmzNav')
        && await page.locator('#dmzNav .side-nav-item.active').getAttribute('data-view') === 'weapons');
    await navLabel('KEYS').click();
    const svK = (await saved()).ui;
    check('Clicking KEYS from a weapon page opens the key list', svK.dmzView === 'keys' && svK.dmzGun === null && (await h2()) === 'KEYS');
    await page.screenshot({ path: path.join(outDir, 'nav-dmz-keys.png') });

    // ---------------------------------------------------------------
    console.log('\n4. The panels reach the bottom of the window');
    await open(DMZ({ dmzView: 'bosses' }));
    let pr = await rect('#rightPanel');
    check('Boss Board: the page ends 20px above the window\'s bottom edge (no page scroll)', Math.abs(pr.bottom - (900 - 20)) <= 2
        && await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1), JSON.stringify(pr));
    await open({ mode: 'track', view: 'detail', gun: 'M4' });
    pr = await rect('#rightPanel');
    const lp = await rect('.left-panel');
    check('Camo Track: both panels end at the same spot near the bottom', Math.abs(pr.bottom - (900 - 20)) <= 2 && Math.abs(lp.bottom - pr.bottom) <= 2, `${lp.bottom} ${pr.bottom}`);

    // ---------------------------------------------------------------
    console.log('\n5. MAP: bigger, and EXPAND fills the window');
    await open(DMZ({ dmzView: 'map' }));
    await page.waitForTimeout(300);
    let mv = await rect('.map-view');
    check(`The map is tall (${Math.round(mv.height)}px at 900px high) and ends inside the window`, mv.height >= 650 && mv.bottom <= 900, JSON.stringify(mv));
    check('The key bar (ALL KEYS, EXPAND) sits on the MAP title row', await page.locator('.pinned-header .title-row .map-bar .map-expand').count() === 1
        && (await page.locator('.map-expand').textContent()) === 'EXPAND');
    await page.screenshot({ path: path.join(outDir, 'nav-map.png') });
    const normalH = mv.height;
    await page.locator('.map-expand').click();
    await page.waitForTimeout(300);
    mv = await rect('.map-view');
    check('EXPAND: header, colour key and DMZ sections are hidden', await page.evaluate(() => document.body.classList.contains('map-expanded'))
        && !(await visible('.app-header')) && !(await visible('#dmzNav')));
    check(`…the map gets taller (${Math.round(normalH)} → ${Math.round(mv.height)}px) and wider, still inside the window`, mv.height > normalH + 50 && mv.bottom <= 900 && mv.left < nav.right, JSON.stringify(mv));
    check('…saved, and the button now says EXIT EXPAND', (await saved()).ui.mapExpanded === true && (await page.locator('.map-expand').textContent()) === 'EXIT EXPAND');
    const api = await page.evaluate(() => document.querySelector('.map-view').mapApi.state());
    check('…the map viewer was resized to the new size', Math.abs(api.vh - (mv.height - 2)) <= 2 && Math.abs(api.vw - (mv.width - 2)) <= 2, JSON.stringify(api));
    await page.screenshot({ path: path.join(outDir, 'nav-map-expanded.png') });
    await page.reload();
    await page.waitForTimeout(300);
    check('Reload: still expanded', await page.evaluate(() => document.body.classList.contains('map-expanded')));
    await page.locator('.map-view').focus();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    check('Esc leaves EXPAND (header back, saved off)', !(await page.evaluate(() => document.body.classList.contains('map-expanded')))
        && await visible('.app-header') && (await saved()).ui.mapExpanded === false);
    await page.locator('.map-expand').click();
    await page.locator('.map-expand').click();
    check('EXIT EXPAND button leaves it too', !(await page.evaluate(() => document.body.classList.contains('map-expanded'))));
    await open(DMZ({ dmzView: 'keys', mapExpanded: true }));
    check('Expanded is only for the map: other sections show the header', !(await page.evaluate(() => document.body.classList.contains('map-expanded'))) && await visible('.app-header'));
    await open(DMZ({ dmzView: 'map', mapExpanded: 'yes' }));
    check('A broken saved value is read as "not expanded"', !(await page.evaluate(() => document.body.classList.contains('map-expanded'))) && (await saved()).ui.mapExpanded === false);

    // ---------------------------------------------------------------
    console.log('\n6. The DMZ sidebar folds down to icons');
    await open(DMZ({ dmzView: 'map' }));
    await page.waitForTimeout(300);
    const toggle = page.locator('#dmzNav .side-nav-toggle');
    check('A fold button (« ) sits next to the DMZ title, sidebar open', await toggle.isVisible() && (await toggle.textContent()) === '«'
        && await toggle.getAttribute('aria-expanded') === 'true');
    check('Every section has an icon', await page.locator('#dmzNav .side-nav-item svg.side-nav-icon').count() === 8);
    const wideNav = await rect('#dmzNav'), mapBefore = await rect('.map-view');
    const apiBefore = await page.evaluate(() => document.querySelector('.map-view').mapApi.state());
    await toggle.click();
    await page.waitForTimeout(300);
    const slimNav = await rect('#dmzNav'), mapAfter = await rect('.map-view');
    check(`Folded: the sidebar is slim (${Math.round(wideNav.width)} → ${Math.round(slimNav.width)}px)`, slimNav.width <= 64 && await page.locator('#dmzNav.collapsed').count() === 1, JSON.stringify(slimNav));
    check('…names, status lines and the DMZ title are hidden; icons stay', !(await visible('#dmzNav .side-nav-label')) && !(await visible('#dmzNav .side-nav-meta'))
        && !(await visible('#dmzNav .side-nav-title')) && await visible('#dmzNav .side-nav-icon'));
    check('…the button flips to » and says the sidebar is folded', (await page.locator('#dmzNav .side-nav-toggle').textContent()) === '»'
        && await page.locator('#dmzNav .side-nav-toggle').getAttribute('aria-expanded') === 'false');
    check('…hovering a section shows its name and status; screen readers get the name', (await page.locator('#dmzNav [data-view="bosses"]').getAttribute('title')).startsWith('BOSS BOARD · ')
        && await page.locator('#dmzNav [data-view="bosses"]').getAttribute('aria-label') === 'BOSS BOARD');
    check(`…the map gets the room (${Math.round(mapBefore.width)} → ${Math.round(mapAfter.width)}px wide) and its viewer follows`,
        mapAfter.width > mapBefore.width + 140 && (await page.evaluate(() => document.querySelector('.map-view').mapApi.state())).vw > apiBefore.vw + 140);
    check('…the page itself was not rebuilt (map kept its place), and the fold is saved', (await saved()).ui.dmzNavCollapsed === true && (await saved()).ui.dmzView === 'map');
    await page.screenshot({ path: path.join(outDir, 'nav-collapsed-map.png') });
    await page.locator('#dmzNav [data-view="weapons"]').click();
    check('Folded: clicking an icon opens that section', (await h2()) === 'WEAPONS & MANUALS' && await page.locator('#dmzNav.collapsed').count() === 1);
    await page.screenshot({ path: path.join(outDir, 'nav-collapsed-weapons.png') });
    await page.reload();
    await page.waitForTimeout(200);
    check('Reload: still folded', await page.locator('#dmzNav.collapsed').count() === 1);
    await page.locator('#dmzNav .side-nav-toggle').click();
    check('» opens it again (names back, saved)', await visible('#dmzNav .side-nav-label') && (await saved()).ui.dmzNavCollapsed === false
        && Math.abs((await rect('#dmzNav')).width - wideNav.width) <= 2);
    await open(DMZ({ dmzView: 'weapons', dmzNavCollapsed: 'yes' }));
    check('A broken saved value is read as "open"', await page.locator('#dmzNav.collapsed').count() === 0 && (await saved()).ui.dmzNavCollapsed === false);

    // ---------------------------------------------------------------
    console.log('\n7. Smaller windows and phones');
    await page.setViewportSize({ width: 1050, height: 800 });
    await open(DMZ({ dmzView: 'notes' }));
    const navS = await rect('#dmzNav'), panelS = await rect('#rightPanel');
    const rowTops = await navItems().evaluateAll(bs => bs.map(b => Math.round(b.getBoundingClientRect().top)));
    check('1050px: the sections become one row above the page', new Set(rowTops).size === 1 && navS.bottom <= panelS.top, `${rowTops}`);
    check('…and the page gets the full width', Math.abs(panelS.width - navS.width) <= 2);
    check('…the page fits inside the window', panelS.bottom <= 800 - 18, JSON.stringify(panelS));
    await open(DMZ({ dmzView: 'bosses' }));
    const panelB = await rect('#rightPanel');
    check('…a long page (Boss Board) reaches down to near the bottom, under the section row', Math.abs(panelB.bottom - (800 - 20)) <= 2
        && panelB.top >= (await rect('#dmzNav')).bottom, JSON.stringify(panelB));
    await open(DMZ({ dmzView: 'notes' }));
    check('1050px: the tabs get their own row under the title', (await rect('#tabsContainer')).top > (await rect('.app-title')).bottom);
    await open(DMZ({ dmzView: 'notes', dmzNavCollapsed: true }));
    check('1050px: no folding in the row (names shown, no fold button) even if it was folded', await visible('#dmzNav .side-nav-label')
        && !(await visible('#dmzNav .side-nav-toggle')) && !(await visible('#dmzNav .side-nav-icon')));
    await open(DMZ({ dmzView: 'notes' }));
    await page.screenshot({ path: path.join(outDir, 'nav-1050.png') });
    await page.setViewportSize({ width: 390, height: 844 });
    await open(DMZ({ dmzView: 'bosses' }));
    check('Phone: no sideways page scroll', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    check('Phone: the section row scrolls sideways inside itself', await page.locator('#dmzNav .side-nav-list').evaluate(l => l.scrollWidth > l.clientWidth && getComputedStyle(l).overflowX === 'auto'));
    await navLabel('MAP').click();
    check('Phone: tapping MAP opens the map', await page.locator('.map-view').count() === 1 && (await saved()).ui.dmzView === 'map');
    check('Phone: the open section (MAP, last) is scrolled into view in the row', await page.locator('#dmzNav [data-view="map"]').evaluate(b => {
        const r = b.getBoundingClientRect(), l = b.parentElement.getBoundingClientRect();
        return r.left >= l.left - 1 && r.right <= l.right + 1;
    }));
    await page.screenshot({ path: path.join(outDir, 'nav-phone.png') });

    console.log('\nJS errors on the page: ' + (errors.length ? '\n  ' + errors.join('\n  ') : 'none'));
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
