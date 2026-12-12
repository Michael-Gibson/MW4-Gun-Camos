// Headless browser test: DMZ > REFERENCE (pictures and confirmed notes for things inside DMZ,
// starting with the X01 Room 202 door codes): the list, search and map filter, a page with its
// codes, notes and pictures (full-size view), your own notes, and links with key pages.
// usage: npm test (all suites) or: node tests/test-reference.js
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

    const open = async (seed) => {
        await page.evaluate(([KEY, seed]) => localStorage.setItem(KEY, JSON.stringify(seed)), [KEY, seed]);
        await page.reload();
        await page.waitForTimeout(150);
    };
    const saved = () => page.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)), KEY);
    const ref = (ui = {}) => ({ ui: { mode: 'loadout', view: 'detail', dmzGun: null, dmzView: 'reference', ...ui } });
    const h2 = () => page.locator('#rightPanel .pinned-header h2').first().textContent();
    const cards = () => page.locator('.ref-card');
    const imgLoaded = (sel) => page.locator(sel).first().evaluate(i => i.complete && i.naturalWidth > 0);
    const data = await (async () => { await page.goto(url); return page.evaluate(() => window.MW4_TRACKER_DATA.dmzSettings); })();

    // ---------------------------------------------------------------
    console.log('\n1. Data');
    const refs = data.references || [];
    const room = refs.find(r => r.id === 'x01-room-202-codes');
    check('Reference categories: DOOR CODES, ROOMS & LOOT, TIPS', (data.referenceCategories || []).map(c => c.label).join() === 'DOOR CODES,ROOMS & LOOT,TIPS');
    check('Room 202 page: X01, Deep Vault (level 2, C2), door codes', room && room.map === 'x01' && room.area === 'Deep Vault' && room.category === 'codes'
        && room.grids.join() === 'C2' && /level 2/.test(room.floor));
    check('…linked to the three Deep Vault gate keys', room && room.keys.join() === 'deep-vault-106,deep-vault-301,deep-vault-406');
    check('…with confirmed notes (where, the guards, what\'s inside) and its sources', room && room.notes.length >= 5
        && room.notes.some(n => /Room 203/.test(n)) && room.notes.some(n => /guards/.test(n)) && room.notes.some(n => /2 safes/.test(n)) && /gamerant/.test(room.source));
    check('…the 4 codes from the screenshot (1602, 4927, 392?, 856?)', room && room.codes.map(c => c.code).join() === '1602,4927,392?,856?');
    check('…the picture file is in reference/x01/', room && room.images.length === 1 && fs.existsSync(path.join(projectDir, room.images[0].src)));
    const ids = refs.map(r => r.id);
    check('Every page has a unique id, a title, a known map and category', new Set(ids).size === ids.length && refs.every(r => r.title
        && ['hajin', 'x01', 'all'].includes(r.map) && data.referenceCategories.some(c => c.id === r.category)));
    check('Every picture file exists and has alt text', refs.every(r => (r.images || []).every(i => i.alt && fs.existsSync(path.join(projectDir, i.src)))));
    check('Every related key exists', refs.every(r => (r.keys || []).every(k => data.keys.some(x => x.id === k))));

    // ---------------------------------------------------------------
    console.log('\n2. The REFERENCE section in the DMZ sidebar');
    await open(ref({ dmzView: 'weapons' }));
    const last = page.locator('#dmzNav .side-nav-item').last();
    check('REFERENCE is the 7th DMZ section, with a picture icon', await last.getAttribute('data-view') === 'reference'
        && (await last.locator('.side-nav-label').textContent()) === 'REFERENCE' && await last.locator('svg.side-nav-icon').count() === 1);
    check(`Its status line says how many pages ("${await last.locator('.side-nav-meta').textContent()}")`,
        (await last.locator('.side-nav-meta').textContent()) === `${refs.length} ${refs.length === 1 ? 'page' : 'pages'} · pictures, codes`);
    await last.click();
    check('Clicking it opens the list (saved)', (await h2()) === 'REFERENCE' && (await saved()).ui.dmzView === 'reference');

    // ---------------------------------------------------------------
    console.log('\n3. The list: search and map filter');
    check('Subtitle explains the page', (await page.locator('.pinned-header .panel-subtitle').textContent()).startsWith('Pictures and confirmed notes'));
    check(`Count: "${refs.length} ${refs.length === 1 ? 'page' : 'pages'}"`, (await page.locator('.key-count').textContent()) === `${refs.length} ${refs.length === 1 ? 'page' : 'pages'}`);
    check('Grouped under DOOR CODES', (await page.locator('.ref-results .key-group-heading').first().textContent()).startsWith('DOOR CODES'));
    const card = page.locator('.ref-card[data-ref="x01-room-202-codes"]');
    check('Room 202 card: title, summary, "X01 · Deep Vault", C2, 1 picture, ⚠ flag', (await card.locator('.key-name').textContent()) === 'Room 202 door codes'
        && (await card.locator('.key-row-opens').textContent()).includes('1602, 4927, 392?, 856?')
        && (await card.locator('.key-floor').textContent()) === 'X01 · Deep Vault' && (await card.locator('.key-grid').textContent()) === 'C2'
        && (await card.locator('.ref-count').first().textContent()) === '1 picture' && await card.locator('.key-flag').count() === 1);
    check('…with the picture as a thumbnail (loaded)', await imgLoaded('.ref-card[data-ref="x01-room-202-codes"] .ref-image'));
    await page.screenshot({ path: path.join(outDir, 'reference-list.png') });
    const search = page.locator('.ref-search');
    await search.fill('202');
    check('Search "202" finds it', await cards().count() === 1 && /1 of \d+ pages? match "202"/.test(await page.locator('.key-count').textContent()));
    await search.fill('4927');
    check('Search by a code ("4927") finds it', await cards().count() === 1);
    await search.fill('deep vault x01');
    check('Every word has to match ("deep vault x01")', await cards().count() === 1);
    await search.fill('casino');
    check('No match: says so', await cards().count() === 0 && (await page.locator('.ref-results .bp-empty').textContent()).startsWith('Nothing matches'));
    check('Typing keeps focus in the search box and is saved', await search.evaluate(e => e === document.activeElement) && (await saved()).ui.refSearch === 'casino');
    await search.fill('');
    await page.locator('.ref-map-toggle .segment', { hasText: /^HAJIN$/ }).click();
    const hajinCount = refs.filter(r => r.map === 'hajin' || r.map === 'all').length;
    check(`HAJIN: only Hajin pages (${hajinCount})`, await cards().count() === hajinCount && (await saved()).ui.refMap === 'hajin'
        && (hajinCount > 0 || (await page.locator('.ref-results .bp-empty').textContent()) === 'No reference pages for this map yet.'));
    await page.locator('.ref-map-toggle .segment', { hasText: /^X01$/ }).click();
    check('X01: the Room 202 page is there', await card.count() === 1);
    await page.locator('.ref-map-toggle .segment', { hasText: /^ALL$/ }).click();

    // ---------------------------------------------------------------
    console.log('\n4. A page: codes, picture, notes');
    await card.click();
    check('Opens the page (saved as refId)', (await h2()) === 'Room 202 door codes' && (await saved()).ui.refId === 'x01-room-202-codes');
    check('Subtitle: X01 · Deep Vault · Data Center floor (Deep Vault level 2) · DOOR CODES', (await page.locator('.pinned-header .panel-subtitle').textContent()) === 'X01 · Deep Vault · Data Center floor (Deep Vault level 2) · DOOR CODES');
    const codes = await page.locator('.ref-code').evaluateAll(cs => cs.map(c => [c.querySelector('.ref-code-value').textContent, (c.querySelector('.ref-code-note') || {}).textContent || '']));
    check('CODES: 4 big codes, each with what\'s known (the last two: random last digit, which ones worked)', codes.map(c => c[0]).join() === '1602,4927,392?,856?'
        && /3922 and 3925/.test(codes[2][1]) && /8568 and 8569/.test(codes[3][1]) && /random/.test(codes[3][1]), JSON.stringify(codes));
    check('…with how to get the code under them (start with 856?, try 0-9)', /Start with 856\?/.test(await page.locator('.key-section', { has: page.locator('.ref-codes') }).locator('.boss-note').textContent()));
    check('CONFIRMED NOTES list', await page.locator('.ref-notes li').count() >= 5);
    const big = await page.locator('.ref-code-value').first().evaluate(e => parseFloat(getComputedStyle(e).fontSize));
    check(`…readable from across the desk (${big}px)`, big >= 28);
    check('The picture is shown (loaded) with its caption', await imgLoaded('.ref-pictures .ref-image') && (await page.locator('.ref-caption').textContent()).startsWith('Your screenshot of gamerant'));
    check('Source and the ⚠ disputed point at the bottom', (await page.locator('.ref-source').textContent()).startsWith('Source: gamerant')
        && (await page.locator('#rightPanel .boss-verify').textContent()).startsWith('⚠ Whether the code changes between matches'));
    check('RELATED KEYS: Deep Vault 106, 301, 406', (await page.locator('.ref-link').allTextContents()).join() === '🔑 Deep Vault 106,🔑 Deep Vault 301,🔑 Deep Vault 406');
    await page.screenshot({ path: path.join(outDir, 'reference-room-202.png'), fullPage: false });

    await page.locator('.ref-pictures .ref-image-btn').click();
    check('Clicking the picture opens it full size', await page.locator('.ref-lightbox').count() === 1 && await imgLoaded('.ref-lightbox-img'));
    const lb = await page.locator('.ref-lightbox-img').boundingBox();
    check('…bigger than on the page', lb.width > (await page.locator('.ref-pictures .ref-image').boundingBox()).width);
    await page.screenshot({ path: path.join(outDir, 'reference-lightbox.png') });
    await page.keyboard.press('Escape');
    check('Esc closes it, and focus goes back to the picture', await page.locator('.ref-lightbox').count() === 0
        && await page.locator('.ref-pictures .ref-image-btn').evaluate(e => e === document.activeElement));
    await page.locator('.ref-pictures .ref-image-btn').click();
    await page.locator('.ref-lightbox').click({ position: { x: 20, y: 20 } });
    check('Clicking anywhere closes it too', await page.locator('.ref-lightbox').count() === 0);
    check('Esc in the full-size view didn\'t leave the page', (await h2()) === 'Room 202 door codes');

    // ---------------------------------------------------------------
    console.log('\n5. Your notes on a page');
    const mine = page.locator('.ref-my-notes');
    await mine.fill('Tried 3925: worked on 12 Dec');
    let sv = await saved();
    check('Typing saves your notes (refNotes) and shows SAVED', sv.refNotes['x01-room-202-codes'] === 'Tried 3925: worked on 12 Dec'
        && (await page.locator('.ref-saved').textContent()) === 'SAVED');
    await page.reload();
    await page.waitForTimeout(150);
    check('Kept after a reload', (await page.locator('.ref-my-notes').inputValue()) === 'Tried 3925: worked on 12 Dec');
    await page.locator('.back-button').click();
    check('← All reference goes back to the list', (await h2()) === 'REFERENCE' && (await saved()).ui.refId === null);
    check('The card shows "your notes"', await card.locator('.ref-count', { hasText: 'your notes' }).count() === 1);
    await page.locator('.ref-search').fill('3925');
    check('Search finds your own notes too', await cards().count() === 1);
    await page.locator('.ref-search').fill('');
    await card.click();
    await page.locator('.ref-my-notes').fill('');
    check('Clearing your notes removes them from the save', !('x01-room-202-codes' in (await saved()).refNotes));
    await page.locator('#dmzNav [data-view="reference"]').click();
    check('The sidebar\'s REFERENCE goes back to the list from a page', (await h2()) === 'REFERENCE');

    // ---------------------------------------------------------------
    console.log('\n6. Saved state is checked on load');
    await open({ ui: { mode: 'loadout', view: 'detail', dmzView: 'reference', refId: 'no-such-page', refMap: 'mars', refSearch: 5 }, refNotes: { 'x01-room-202-codes': 42, other: '  ', keep: 'ok' } });
    sv = await saved();
    check('An unknown page, map or search falls back to the list, ALL, empty', (await h2()) === 'REFERENCE' && sv.ui.refId === null && sv.ui.refMap === 'all' && sv.ui.refSearch === '');
    check('Notes that aren\'t text (or are blank) are dropped', JSON.stringify(sv.refNotes) === JSON.stringify({ keep: 'ok' }), JSON.stringify(sv.refNotes));
    await open({ ui: { mode: 'loadout', view: 'detail', dmzView: 'reference', refId: 'x01-room-202-codes' } });
    check('A saved page opens straight away', (await h2()) === 'Room 202 door codes');

    // ---------------------------------------------------------------
    console.log('\n7. Key pages link to their reference pages');
    const linked = refs.filter(r => (r.keys || []).length);
    if (linked.length) {
        const r = linked[0], keyId = r.keys[0];
        await open({ ui: { mode: 'loadout', view: 'detail', dmzView: 'keys', keyId } });
        const btn = page.locator('.ref-link', { hasText: r.title });
        check(`Key page "${keyId}" has a REFERENCE link to "${r.title}"`, await btn.count() === 1);
        await btn.click();
        check('…which opens the reference page', (await h2()) === r.title && (await saved()).ui.dmzView === 'reference');
        await page.locator('.ref-link').first().click();
        check('…and RELATED KEYS goes back to the key page', (await saved()).ui.dmzView === 'keys' && (await saved()).ui.keyId === keyId);
    } else {
        await open({ ui: { mode: 'loadout', view: 'detail', dmzView: 'keys', keyId: 'deep-vault-301' } });
        check('No page names a key yet, so key pages have no REFERENCE section', await page.locator('.ref-link').count() === 0);
    }

    // ---------------------------------------------------------------
    console.log('\n8. Phone');
    await page.setViewportSize({ width: 390, height: 844 });
    await open(ref({ refId: 'x01-room-202-codes' }));
    check('Phone: no sideways page scroll on a page', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    check('Phone: REFERENCE (last section) is scrolled into view in the section row', await page.locator('#dmzNav [data-view="reference"]').evaluate(b => {
        const r = b.getBoundingClientRect(), l = b.parentElement.getBoundingClientRect();
        return r.left >= l.left - 1 && r.right <= l.right + 1;
    }));
    await page.screenshot({ path: path.join(outDir, 'reference-phone.png'), fullPage: true });

    console.log('\nJS errors on the page: ' + (errors.length ? '\n  ' + errors.join('\n  ') : 'none'));
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
