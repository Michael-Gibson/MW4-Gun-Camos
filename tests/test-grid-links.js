// Headless browser test: clickable grid squares: a square on the Boss Board, Keys and Reference pages
// opens on the Hajin map with everything in it, and "← page" goes back to where you were. X01 has no
// map, so its squares stay plain; "level B2" in a key's directions is a basement, not a square.
// usage: npm test (all suites) or: node tests/test-grid-links.js
const { chromium } = require('playwright-core');
const { openSeed, mapSettle } = require('./map-settle.js');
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
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(m.text()); });

    await page.goto(url);
    const open = async (ui) => {
        await openSeed(page, KEY, { ui: { mode: 'loadout', view: 'detail', dmzGun: null, ...ui } });
        await page.waitForTimeout(250);
    };
    const saved = () => page.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)), KEY);
    const settle = mapSettle(page, () => page.evaluate(() => document.querySelector('.map-view').mapApi.state()));
    const card = page.locator('.map-square-card');
    const back = page.locator('.map-square-from');
    const square = () => page.evaluate(() => { const r = document.querySelector('.map-square'); return !r || r.style.display === 'none' ? '' : r.dataset.square; });
    const onMap = async (q) => {
        await page.locator('.map-view').waitFor();
        await settle();
        const st = await page.evaluate((q) => {
            const s = document.querySelector('.map-view').mapApi.state(), sq = 445.6;
            const x = s.tx + ('ABCDEFGHIJ'.indexOf(q[0]) + 0.5) * sq * s.s, y = s.ty + (Number(q[1]) + 0.5) * sq * s.s;
            return x > 0 && x < s.vw && y > 0 && y < s.vh;
        }, q);
        return st && await square() === q && await card.isVisible() && (await page.locator('.map-square-name').textContent()) === q;
    };
    const links = (scope) => page.locator(`${scope} .grid-go`).allTextContents();
    const data = await page.evaluate(() => ({
        bosses: dmzSettings.bosses.map(b => ({ id: b.id, name: b.name, hajin: b.group.startsWith('hajin'), squares: (b.location || '').match(/\b[A-J]\d\b/g) || [] })),
        keys: dmzSettings.keys.map(k => ({ id: k.id, name: k.name, map: k.map, grids: k.grids || [] })),
        refs: dmzSettings.references.map(r => ({ id: r.id, title: r.title, map: r.map, grids: r.grids || [] }))
    }));

    // ---------------------------------------------------------------
    console.log('\n1. Boss Board');
    await open({ dmzView: 'bosses' });
    const wrongBoss = [];
    for (const b of data.bosses) {
        const got = await links(`.boss-card[data-boss="${b.id}"]`);
        if (got.join() !== (b.hajin ? b.squares : []).join()) wrongBoss.push(`${b.id}: ${got}`);
    }
    check('Every square in a Hajin boss\'s location can be clicked; X01\'s can\'t (no map)', !wrongBoss.length, wrongBoss.join(' | '));
    const warden = data.bosses.find(b => b.id === 'warden');
    const where = await page.locator('.boss-card[data-boss="warden"] .boss-card-where').textContent();
    check('The text itself reads the same as before', /14th Political Prison \(The Citadel\), grids B3 \/ C3$/.test(where), where);
    await page.screenshot({ path: path.join(outDir, 'grid-links-bosses.png') });
    await page.locator('.boss-card[data-boss="warden"] .grid-go', { hasText: 'C3' }).click();
    check('Clicking C3 on the Warden\'s card opens the map there, with the square\'s list (not the boss\'s page)', await onMap('C3')
        && (await saved()).ui.dmzView === 'map' && !(await saved()).ui.bossId);
    check('The list offers the way back: "← Boss Board"', (await back.textContent()) === '← Boss Board');
    await page.mouse.move(5, 5);
    await page.screenshot({ path: path.join(outDir, 'grid-links-map.png') });
    await back.click();
    check('…which goes back to the board', (await saved()).ui.dmzView === 'bosses' && await page.locator('.boss-card').count() === data.bosses.length);
    const tank = page.locator('.boss-card[data-boss="tank"]');
    await tank.scrollIntoViewIfNeeded();
    const scroll = await page.evaluate(() => document.querySelector('#rightPanel').scrollTop);
    await tank.locator('.grid-go').first().click();
    await onMap('H6');
    await back.click();
    const scroll2 = await page.evaluate(() => document.querySelector('#rightPanel').scrollTop);
    check('…and to where you had scrolled', scroll > 0 && Math.abs(scroll - scroll2) < 3, `${scroll} ${scroll2}`);
    await page.locator('.boss-card[data-boss="warden"] .boss-card-name').click();
    check('The rest of the card still opens the boss', (await saved()).ui.bossId === 'warden');
    check('Its page has the squares too', (await links('#rightPanel')).join() === warden.squares.join());
    await page.locator('#rightPanel .grid-go', { hasText: 'B3' }).click();
    check('From there the way back is the boss\'s page', await onMap('B3') && (await back.textContent()) === `← ${warden.name}`, await back.textContent());
    await back.click();
    check('…and it goes there', (await saved()).ui.bossId === 'warden' && (await page.locator('#rightPanel h2').textContent()) === warden.name);
    await page.locator('.back-button').click();
    check('…with its own "← Boss Board" still working', await page.locator('.boss-card').count() === data.bosses.length);

    // ---------------------------------------------------------------
    console.log('\n2. Keys');
    await open({ dmzView: 'keys' });
    const wrongKey = [];
    for (const k of data.keys) {
        const got = await links(`.key-row[data-key="${k.id}"]`);
        if (got.join() !== (k.map === 'hajin' ? k.grids : []).join()) wrongKey.push(`${k.id}: ${got}`);
    }
    check('Every Hajin key\'s squares can be clicked, X01\'s can\'t', !wrongKey.length, wrongKey.join(' | '));
    await page.locator('#rightPanel input[type="search"]').fill('counting room');
    await page.locator('.key-row[data-key="counting-room-vault"] .grid-go').click();
    check('F4 on a key row opens F4, where that key is in the list', await onMap('F4') && await page.locator('.map-square-item[data-key="counting-room-vault"]').count() === 1 && !(await saved()).ui.keyId);
    await back.click();
    check('Back: the search is still there', await page.locator('.key-row').count() < 5 && await page.locator('.key-row[data-key="counting-room-vault"]').isVisible());
    const row = page.locator('.key-row[data-key="counting-room-vault"]');
    await row.focus();
    await page.keyboard.press('Enter');
    check('Enter on the row still opens the key', (await saved()).ui.keyId === 'counting-room-vault');
    await page.locator('.key-where-grid .grid-go').focus();
    await page.keyboard.press('Enter');
    check('Enter on a square opens the map', await onMap('F4') && (await back.textContent()) === '← Counting Room Vault');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    check('Esc closes the list', await square() === '' && !await card.isVisible());
    await open({ dmzView: 'keys', keyId: 'police-station-armory' });
    const police = await page.locator('#rightPanel .boss-note .grid-link').allTextContents();
    check('Squares in the text ("other sites give D2, C4 or H6") work too', police.join() === 'D2,C4,H6', police.join());
    await page.screenshot({ path: path.join(outDir, 'grid-links-key.png') });
    await page.locator('#rightPanel .boss-note .grid-link', { hasText: 'D2' }).click();
    check('…D2 opens', await onMap('D2'));
    await open({ dmzView: 'keys', keyId: 'mirae-electrical-room' });
    check('"level B2" in a hospital key\'s directions is a basement, not a link', /level B2/.test(await page.locator('#rightPanel').innerText())
        && !(await links('#rightPanel')).includes('B2'), (await links('#rightPanel')).join());

    // ---------------------------------------------------------------
    console.log('\n3. Reference');
    await open({ dmzView: 'reference' });
    const wrongRef = [];
    for (const r of data.refs) {
        const got = await links(`.ref-card[data-ref="${r.id}"]`);
        if (got.join() !== (r.map === 'hajin' ? r.grids : []).join()) wrongRef.push(`${r.id}: ${got}`);
    }
    check('Reference cards: Hajin squares can be clicked, X01\'s can\'t', !wrongRef.length, wrongRef.join(' | '));
    const bank = data.refs.find(r => r.id === 'hajin-hanex-branch-vaults');
    await page.locator(`.ref-card[data-ref="${bank.id}"] .key-name`).click();
    await page.locator('.ref-spot .grid-go').first().click();
    const first = await page.locator('.map-square-name').textContent();
    check('A bank branch\'s square opens, with the way back to its page', await onMap(first) && (await back.textContent()) === `← ${bank.title}`);
    await page.keyboard.type('H6');
    check('Going to another square from there drops the way back', await onMap('H6') && await back.count() === 0);

    // ---------------------------------------------------------------
    console.log('\n4. Around it');
    await open({ dmzView: 'map', mapKey: 'counting-room-vault', mapExpanded: true });
    check('Opening the map the normal way opens no square', await square() === '' && await back.count() === 0);
    await open({ dmzView: 'bosses', mapKey: 'counting-room-vault', mapExpanded: true });
    await page.locator('.boss-card[data-boss="bale"] .grid-go').first().click();
    check('With a key pinned and the map EXPANDed last time, the square still opens', await onMap('B7'));

    console.log('\n5. Phone');
    await page.setViewportSize({ width: 390, height: 844 });
    await open({ dmzView: 'bosses' });
    const chip = page.locator('.boss-card[data-boss="gorani"] .grid-go').first();
    await chip.scrollIntoViewIfNeeded();
    const tall = await chip.evaluate(n => n.getBoundingClientRect().height + 16);
    check('A square has a finger-sized tap area (30 px or more tall)', tall >= 30, String(tall));
    await chip.click();
    check('It opens on the phone map, which is in view', await onMap('F7') && await page.evaluate(() => {
        const r = document.querySelector('.map-square-card').getBoundingClientRect();
        return r.top >= -1 && r.bottom <= innerHeight + 1 && document.documentElement.scrollWidth <= document.documentElement.clientWidth;
    }));
    await page.screenshot({ path: path.join(outDir, 'grid-links-phone.png') });
    await back.click();
    check('And back', await page.locator('.boss-card[data-boss="gorani"]').isVisible());

    console.log('\nJS errors on the page: ' + (errors.length ? '\n  ' + errors.join('\n  ') : 'none'));
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
