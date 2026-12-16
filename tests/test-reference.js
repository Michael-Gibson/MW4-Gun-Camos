// Headless browser test: DMZ > REFERENCE (pictures and confirmed notes for things inside DMZ,
// door codes, keypad rooms and tips): the list, search and map filter, a page with its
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
    // waits (up to 5 s) for the picture to finish loading, so a slow disk doesn't fail the check
    const imgLoaded = (sel) => page.waitForFunction(s => { const i = document.querySelector(s); return i && i.complete && i.naturalWidth > 0; }, sel, { timeout: 5000 })
        .then(() => true, () => false);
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
    await search.fill('vault 202');
    check('Search "vault 202" finds it', await cards().count() === 1 && /1 of \d+ pages? match "vault 202"/.test(await page.locator('.key-count').textContent()));
    await search.fill('4927');
    check('Search by a code ("4927") finds it', await cards().count() === 1);
    await search.fill('deep vault x01');
    check('Every word has to match ("deep vault x01")', await cards().count() === 1);
    await search.fill('zzqx');
    check('No match: says so', await cards().count() === 0 && (await page.locator('.ref-results .bp-empty').textContent()).startsWith('Nothing matches'));
    check('Typing keeps focus in the search box and is saved', await search.evaluate(e => e === document.activeElement) && (await saved()).ui.refSearch === 'zzqx');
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
    console.log('\n8. Cargo Bay and Hanex Bank pages (steps and places)');
    const cargo = refs.find(r => r.id === 'x01-cargo-bay-keypad');
    const branch = refs.find(r => r.id === 'hajin-hanex-branch-vaults');
    const tower = refs.find(r => r.id === 'hajin-hanex-tower-vaults');
    check('Cargo Bay keypad: X01, 3 places the code can be (bathrooms, Control Room, Supply Depot), ⚠ grid dispute',
        cargo && cargo.map === 'x01' && cargo.spots.map(p => p.name.split(/[ :]/)[0]).join() === 'South,Control,Supply' && /E2.*F2.*E1/.test(cargo.verify));
    check('Hanex branches: 5 branches with their grids (F4, G7, G8, G6, I7)', branch && branch.spots.map(p => p.grids.join()).join() === 'F4,G7,G8,G6,I7'
        && branch.spots.every(p => p.lines.length));
    check('…where the note can spawn is noted (and that no site lists every spot)', branch && branch.notes.some(n => /lobby desk/.test(n) && /No site lists every spot/.test(n)));
    check('…the 0-9 / 1-9 last-digit dispute is flagged', branch && /0-9/.test(branch.codesNote) && /1-9/.test(branch.verify));
    check('Hanex tower: left and right vault codes plus the split code; both offices and their keys', tower && tower.codes.length === 3
        && /LEFT.*Design Center/.test(tower.codes[0].note) && /RIGHT.*Netshin/.test(tower.codes[1].note)
        && ['Minsok', 'Hotel Lucera', 'floor 17'].every(w => tower.spots.some(p => (p.name + p.lines.join() + (p.floor || '')).includes(w))));
    const keyBy = (id) => data.keys.find(k => k.id === id);
    check('Key fixes: Netshin Security Office (floor 14, Hotel Lucera, right vault) and Design Center (The Grid, rare, Minsok, left vault)',
        /floor 14/.test(keyBy('netshin-security-office').directions) && /Hotel Lucera/.test(keyBy('netshin-security-office').source) && /RIGHT/.test(keyBy('netshin-security-office').opens)
        && keyBy('design-center-directors-office').area === 'The Grid' && keyBy('design-center-directors-office').rarity === 'rare'
        && /Minsok/.test(keyBy('design-center-directors-office').source) && /LEFT/.test(keyBy('design-center-directors-office').opens));
    check('Every place has a name and at least one line', refs.every(r => (r.spots || []).every(p => p.name && (p.lines || []).length)));

    await page.setViewportSize({ width: 1400, height: 900 });
    await open(ref({ refId: 'hajin-hanex-branch-vaults' }));
    check('The branch page opens', (await h2()) === 'Hanex Bank branch vaults');
    check('HOW TO OPEN IT: the 5 steps, numbered', await page.locator('ol.ref-steps li').count() === 5
        && await page.locator('.key-section', { has: page.locator('ol.ref-steps') }).locator('.camo-section').textContent() === 'HOW TO OPEN IT');
    const spots = page.locator('.ref-spot');
    check('THE BRANCHES: 5 places, each with its grid chips', await spots.count() === 5
        && (await spots.first().locator('.key-name').textContent()) === 'Cheongun Village' && (await spots.first().locator('.key-grid').textContent()) === 'F4');
    check('…the unsettled ones carry a ⚠ line', await page.locator('.ref-spot-verify').count() === branch.spots.filter(p => p.verify).length);
    check('The CODES chip shows ###? (guess the last digit)', (await page.locator('.ref-code-value').first().textContent()) === '###?');
    await page.screenshot({ path: path.join(outDir, 'reference-hanex-branches.png'), fullPage: false });
    await page.locator('.key-section', { has: spots.first() }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(outDir, 'reference-hanex-branches-places.png'), fullPage: false });

    await open(ref({ refId: null, refSearch: '' }));
    await page.locator('.ref-search').fill('car battery cheongun');
    check('Search finds words in the steps and places ("car battery cheongun")', await cards().count() === 1 && await page.locator('.ref-card[data-ref="hajin-hanex-branch-vaults"]').count() === 1);
    await page.locator('.ref-search').fill('minsok');
    check('…and in a place\'s lines ("minsok": the tower page)', await cards().count() === 1 && await page.locator('.ref-card[data-ref="hajin-hanex-tower-vaults"]').count() === 1);
    await page.locator('.ref-search').fill('');
    await page.screenshot({ path: path.join(outDir, 'reference-list-search-cleared.png'), fullPage: false });

    await open(ref({ refId: 'x01-cargo-bay-keypad' }));
    check('Cargo Bay page: WHERE THE CODE CAN BE with 3 places', await page.locator('.ref-spot').count() === 3
        && await page.locator('.key-section', { has: page.locator('.ref-spots') }).locator('.camo-section').textContent() === 'WHERE THE CODE CAN BE');
    await page.screenshot({ path: path.join(outDir, 'reference-cargo-bay.png'), fullPage: true });

    await open({ ui: { mode: 'loadout', view: 'detail', dmzView: 'keys', keyId: 'design-center-directors-office' } });
    const towerLink = page.locator('.ref-link', { hasText: 'Hanex Bank tower vaults' });
    check('The Design Center key page links to the tower vaults page', await towerLink.count() === 1);
    await towerLink.click();
    check('…which opens it, with 6 places', (await h2()) === 'Hanex Bank tower vaults' && await page.locator('.ref-spot').count() === 6);
    await page.screenshot({ path: path.join(outDir, 'reference-hanex-tower.png'), fullPage: true });

    // ---------------------------------------------------------------
    console.log('\n9. Code-door pages (casino, Citadel cells, Air Base Armory, NuriGO, Dynamic Ops, campaign codes)');
    const byId = (id) => refs.find(r => r.id === id);
    const casino = byId('hajin-casino-security-room'), cells = byId('hajin-citadel-south-wing-cells'), armory = byId('hajin-air-base-armory');
    const mall = byId('hajin-nurigo-mall-security'), ops = byId('hajin-dynamic-op-keypads'), camp = byId('all-campaign-codes-warning');
    check('All 6 new pages are there (10 pages in all)', [casino, cells, armory, mall, ops, camp].every(Boolean) && refs.length === 10);
    check('Casino security room: Hajin F4, no key, code new each match (????), 4 steps, ⚠ only 2 sites', casino && casino.map === 'hajin'
        && casino.grids.join() === 'F4' && !(casino.keys || []).length && casino.codes[0].code === '????' && casino.steps.length === 4
        && casino.notes.some(n => /No key opens this room/.test(n)) && /Only 2 written sites/.test(casino.verify));
    check('Citadel cells: B3, two 2-digit notes (## ##), the South Wing and Secondary Control Room keys, 5 steps ending at that key',
        cells && cells.grids.join() === 'B3' && cells.codes[0].code === '## ##' && cells.keys.join() === 'citadel-south-wing,citadel-secondary-control-room'
        && cells.steps.length === 5 && /Secondary Control Room key/.test(cells.steps[4]));
    check('Air Base Armory: card AND 6-digit code (## ## ##), 3 keys, 4 slip spots, ⚠ B5/B6 and outside-the-mission disputes',
        armory && armory.codes[0].code === '## ## ##' && armory.keys.join() === 'air-base-access-card,air-base-armory-card,air-base-drc-locker'
        && armory.spots.length === 4 && /B6/.test(armory.verify) && /outside Operation Iron Citadel/.test(armory.verify)
        && armory.steps.some(s => /TRANSFER SLIP/.test(s)) && armory.steps.some(s => /You need both/.test(s)));
    check('NuriGO Mall Security: no grid (⚠ H5/H6), ENTRANCE 36, the Coin Mining Den key', mall && !(mall.grids || []).length
        && /H5/.test(mall.verify) && /H6/.test(mall.verify) && mall.steps.some(s => /ENTRANCE 36/.test(s)) && mall.keys.join() === 'coin-mining-den');
    check('Dynamic Op keypads: a TIPS page, "HOW IT WORKS", the 3 ops', ops && ops.category === 'tips' && ops.stepsTitle === 'HOW IT WORKS'
        && ops.spots.map(p => p.name).join() === "Viral Reckoning,Broken Resupply,Dead Man's Cache");
    check('Campaign codes warning: every map, TIPS, the Stranded codes and Escape 8410', camp && camp.map === 'all' && camp.category === 'tips'
        && camp.notes.some(n => /0024/.test(n) && /do nothing in DMZ/.test(n)) && camp.notes.some(n => /8410/.test(n)));
    const k = (id) => data.keys.find(x => x.id === id);
    check('Key fix: Citadel South Wing (cells need their own code, SW arm of the Y, ⚠ conquestcapped)',
        /4-digit keypad code/.test(k('citadel-south-wing').opens) && /south-west arm/.test(k('citadel-south-wing').directions) && /conquestcapped/.test(k('citadel-south-wing').verify));
    check('Key fix: Secondary Control Room (behind the red side door, ⚠ where the room is)',
        /red side door/.test(k('citadel-secondary-control-room').source) && /disputed/.test(k('citadel-secondary-control-room').verify));
    check('Key fix: Air Base Armory Card (needs the Transfer Slip code too, reader name, ⚠ outside the mission)',
        /Transfer Slips/.test(k('air-base-armory-card').opens) && k('air-base-armory-card').aka.includes('Air Base Armory Access Card')
        && /outside Operation Iron Citadel/.test(k('air-base-armory-card').verify));
    check('The Casino Ground Floor key is not linked to the security room', !refs.some(r => (r.keys || []).includes('casino-ground-floor')));

    await open(ref({ refId: null, refSearch: '' }));
    const tipsHead = page.locator('.ref-results .key-group-heading', { hasText: 'TIPS' });
    check('The list has a TIPS group with 2 pages', await tipsHead.count() === 1 && (await tipsHead.locator('.recipe-count').textContent()) === '2');
    await page.screenshot({ path: path.join(outDir, 'reference-list-full.png'), fullPage: true });
    await page.locator('.ref-search').fill('0024');
    check('Search "0024" finds the campaign codes warning', await cards().count() === 1 && await page.locator('.ref-card[data-ref="all-campaign-codes-warning"]').count() === 1);
    await page.locator('.ref-search').fill('transfer slip');
    check('Search "transfer slip" finds the Air Base Armory page', await cards().count() === 1 && await page.locator('.ref-card[data-ref="hajin-air-base-armory"]').count() === 1);
    await page.locator('.ref-search').fill('');
    await page.locator('.ref-map-toggle .segment', { hasText: /^X01$/ }).click();
    check('X01 shows the campaign warning too (it\'s for every map)', await page.locator('.ref-card[data-ref="all-campaign-codes-warning"]').count() === 1);
    await page.locator('.ref-map-toggle .segment', { hasText: /^ALL$/ }).click();

    await open(ref({ refId: 'hajin-dynamic-op-keypads' }));
    check('Dynamic Op page: HOW IT WORKS (3 steps) and THE OPS (3 places)',
        await page.locator('.key-section', { has: page.locator('ol.ref-steps') }).locator('.camo-section').textContent() === 'HOW IT WORKS'
        && await page.locator('ol.ref-steps li').count() === 3 && await page.locator('.ref-spot').count() === 3
        && await page.locator('.key-section', { has: page.locator('.ref-spots') }).locator('.camo-section').textContent() === 'THE OPS');
    check('…subtitle: Hajin · Changes each match · TIPS', (await page.locator('.pinned-header .panel-subtitle').textContent()) === 'HAJIN · Changes each match · TIPS');
    await page.screenshot({ path: path.join(outDir, 'reference-dynamic-ops.png'), fullPage: true });

    await open(ref({ refId: 'hajin-nurigo-mall-security' }));
    check('NuriGO page: no grid chip in the header (grid not published), 5 steps', await page.locator('.pinned-header .key-grid').count() === 0
        && await page.locator('ol.ref-steps li').count() === 5);

    await open(ref({ refId: 'hajin-air-base-armory' }));
    check('Armory page: WHERE THE SLIPS HAVE BEEN (4 places, 1 ⚠), 3 related keys', await page.locator('.ref-spot').count() === 4
        && await page.locator('.ref-spot-verify').count() === 1 && await page.locator('.ref-link').count() === 3);
    await page.screenshot({ path: path.join(outDir, 'reference-air-base-armory.png'), fullPage: true });

    await open({ ui: { mode: 'loadout', view: 'detail', dmzView: 'keys', keyId: 'citadel-south-wing' } });
    const cellsLink = page.locator('.ref-link', { hasText: 'Citadel South Wing cells' });
    check('The Citadel South Wing key page links to the cells page', await cellsLink.count() === 1);
    await cellsLink.click();
    check('…which opens it, with the code chip ## ##', (await h2()) === 'Citadel South Wing cells' && (await page.locator('.ref-code-value').first().textContent()) === '## ##');
    await page.screenshot({ path: path.join(outDir, 'reference-citadel-cells.png'), fullPage: true });

    // ---------------------------------------------------------------
    console.log('\n10. Phone');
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
