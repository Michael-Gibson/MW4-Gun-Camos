// Headless browser test: GO TO GRID on the Hajin map: typing a square (the GO TO box, or just a
// letter on the map) flies there; clicking a square lists everything in it (layer pins, Commander
// areas, keys, your pins); the list's cards and "← F4"; double-click, Esc, EXPAND and the phone layout.
// usage: npm test (all suites) or: node tests/test-map-grid.js
const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');

const projectDir = process.argv[2] || path.resolve(__dirname, '..'); // the app folder (tests/ lives inside it)
const outDir = path.join(__dirname, 'output'); // screenshots and test files (not committed)
fs.mkdirSync(outDir, { recursive: true });
const url = 'file:///' + path.join(projectDir, 'index.html').split(path.sep).join('/');
const KEY = 'mw4-tracker-v1';
const SQ = 445.6;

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
    const open = async (seed) => {
        await page.evaluate(([KEY, seed]) => localStorage.setItem(KEY, JSON.stringify(seed)), [KEY, seed]);
        await page.reload();
        await page.waitForTimeout(250);
    };
    const saved = () => page.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)), KEY);
    const mapPage = (ui = {}, extra = {}) => ({ ...extra, ui: { mode: 'loadout', view: 'detail', dmzView: 'map', dmzGun: null, ...ui } });
    const view = () => page.evaluate(() => document.querySelector('.map-view').mapApi.state());
    const settle = async () => {
        let last = null;
        for (let i = 0; i < 60; i++) {
            await page.waitForTimeout(80);
            const s = await view();
            if (last && s.s === last.s && s.tx === last.tx && s.ty === last.ty) return s;
            last = s;
        }
        return last;
    };
    const wait = (ms = 420) => page.waitForTimeout(ms); // longer than a double-click
    const spotOf = async (mx, my) => {
        const st = await view();
        const b = await page.locator('.map-view').boundingBox();
        const edge = await page.evaluate(() => document.querySelector('.map-view').clientLeft);
        return [b.x + edge + st.tx + mx * st.s, b.y + edge + st.ty + my * st.s];
    };
    const clickMap = async (mx, my) => { await page.mouse.click(...await spotOf(mx, my)); await wait(); };
    // a spot in the square with no pin on it: near its top left corner
    const corner = (q, f = 0.04) => [('ABCDEFGHIJ'.indexOf(q[0]) + f) * SQ, (Number(q[1]) + f) * SQ];
    const box = page.locator('.map-goto-input');
    const card = page.locator('.map-square-card');
    const keyCard = page.locator('.map-key-card');
    const spotCard = page.locator('.map-spot-card');
    const square = () => page.evaluate(() => { const r = document.querySelector('.map-square'); return r.style.display === 'none' ? '' : r.dataset.square; });
    // is the whole square on screen, and clear of the open card?
    const clear = (q, cardSel = '.map-square-card') => page.evaluate(([q, cardSel]) => {
        const st = document.querySelector('.map-view').mapApi.state(), sq = 445.6;
        const x = st.tx + 'ABCDEFGHIJ'.indexOf(q[0]) * sq * st.s, y = st.ty + Number(q[1]) * sq * st.s, w = sq * st.s;
        const v = document.querySelector('.map-view').getBoundingClientRect(), c = document.querySelector(cardSel).getBoundingClientRect();
        const cx = c.left - v.left, cy = c.top - v.top;
        const onScreen = x > -2 && y > -2 && x + w < st.vw + 2 && y + w < st.vh + 2;
        const over = Math.max(0, Math.min(x + w, cx + c.width) - Math.max(x, cx)) * Math.max(0, Math.min(y + w, cy + c.height) - Math.max(y, cy));
        return { onScreen, covered: over / (w * w) };
    }, [q, cardSel]);

    // what the data file says is in a square
    const inData = (q) => page.evaluate((q) => {
        const m = dmzSettings.maps.hajin;
        return {
            spots: m.spots.filter(p => p.grid === q).map(p => p.id).sort(),
            keys: dmzSettings.keys.filter(k => k.map === 'hajin' && (k.grids || []).includes(q)).map(k => k.id).sort()
        };
    }, q);
    const listed = () => page.evaluate(() => ({
        spots: [...document.querySelectorAll('.map-square-item[data-spot]')].map(n => n.dataset.spot).sort(),
        keys: [...document.querySelectorAll('.map-square-item[data-key]')].map(n => n.dataset.key).sort(),
        count: Number(document.querySelector('.map-square-card .recipe-count').textContent.match(/\d+/)[0])
    }));

    // ---------------------------------------------------------------
    console.log('\n1. Typing a square');
    await open(mapPage());
    check('The map bar has a GO TO box; no square is open at the start', await box.count() === 1 && await box.inputValue() === '' && await card.isHidden() && await square() === '');
    await box.click();
    await page.keyboard.type('f');
    check('One letter does nothing yet', await card.isHidden() && await page.locator('.map-goto.bad').count() === 0);
    await page.keyboard.type('4');
    let st = await settle();
    check('f4: the map flies to F4 and outlines it', st.square !== '' && await square() === 'F4' && st.s > st.fit * 2, JSON.stringify(st));
    let c = await clear('F4');
    check('The whole square is on screen, beside the list', c.onScreen && c.covered === 0, JSON.stringify(c));
    check('The list opens, headed F4 with the place name', /^F4/.test(await card.innerText()) && /CHEONGUN VILLAGE/.test(await card.innerText()));
    check('The box shows F4, and the keyboard is back on the map', await box.inputValue() === 'F4'
        && await page.evaluate(() => document.activeElement.classList.contains('map-view')));
    await page.screenshot({ path: path.join(outDir, 'map-grid-f4.png') });

    await page.keyboard.type('b5');
    await settle();
    c = await clear('B5');
    check('Just typing b5 on the map goes to B5', await square() === 'B5' && await box.inputValue() === 'B5');
    check('A square on the left half puts the list on the right, clear of it', c.onScreen && c.covered === 0
        && await card.evaluate(n => n.classList.contains('at-right')), JSON.stringify(c));
    check('The list stays clear of the zoom buttons', await page.evaluate(() => document.querySelector('.map-square-card').getBoundingClientRect().right <= document.querySelector('.map-controls').getBoundingClientRect().left));
    for (const [typed, want] of [['4h', 'H4'], ['a0', 'A0'], ['j9', 'J9'], ['a9', 'A9'], ['J 0', 'J0'], ['g-7', 'G7']]) {
        await box.click();
        await page.keyboard.type(typed);
        await settle();
        const r = await clear(want);
        check(`"${typed}" goes to ${want}, on screen and clear of the list`, await square() === want && r.onScreen && r.covered < 0.01, `${await square()} ${JSON.stringify(r)}`);
    }
    await box.click();
    await page.keyboard.type('k4');
    check('K4 isn\'t on the map: the box says A0–J9 and the map stays', /A0–J9/.test(await page.locator('.map-goto').innerText()) && await square() === 'G7'
        && await box.getAttribute('aria-invalid') === 'true');
    await page.keyboard.press('Escape');
    check('Esc in the box puts back the open square', await box.inputValue() === 'G7' && await page.locator('.map-goto.bad').count() === 0 && await square() === 'G7');
    await page.keyboard.press('k');
    check('A letter that isn\'t on the grid does nothing', await page.evaluate(() => document.activeElement.classList.contains('map-view')));
    await page.keyboard.press('Control+c');
    check('Ctrl + a letter is left alone', await page.evaluate(() => document.activeElement.classList.contains('map-view')));

    // ---------------------------------------------------------------
    console.log('\n2. Clicking squares and what\'s listed');
    await open(mapPage());
    const before = await view();
    await clickMap(...corner('F4'));
    let after = await view();
    check('A click on F4 opens its list without moving the map', await square() === 'F4' && await card.isVisible() && after.s === before.s && after.tx === before.tx);
    let data = await inData('F4'), list = await listed();
    check('F4 lists every layer pin and key on record there', JSON.stringify(list.spots) === JSON.stringify(data.spots) && JSON.stringify(list.keys) === JSON.stringify(data.keys)
        && list.count === data.spots.length + data.keys.length, JSON.stringify([list, data]));
    check('Its pins show on the map although no layer is on', await page.locator('.map-pin.spot').count() === data.spots.length
        && await page.locator('.map-pin.other').count() >= data.keys.length && (await saved()).ui.mapLayers.length === 0);
    await clickMap(...corner('F4'));
    check('Clicking it again closes the list and takes its pins away', await card.isHidden() && await square() === '' && await page.locator('.map-pin.spot').count() === 0 && await box.inputValue() === '');
    await clickMap(...corner('F4'));
    await clickMap(...corner('H4'));
    check('Another square takes over', await square() === 'H4' && /^H4/.test(await card.innerText()));
    const all = await page.evaluate(() => {
        // every square through the box: the list must match the data
        const m = dmzSettings.maps.hajin, bad = [], areas = [];
        const input = document.querySelector('.map-goto-input');
        let empty = '';
        for (const col of m.columns) for (let r = 0; r < m.rows; r++) {
            const q = col + r;
            input.focus();
            input.value = q;
            input.dispatchEvent(new Event('input'));
            const want = m.spots.filter(p => p.grid === q).map(p => p.id), got = [...document.querySelectorAll('.map-square-item[data-spot]')].map(n => n.dataset.spot);
            const keys = dmzSettings.keys.filter(k => k.map === 'hajin' && (k.grids || []).includes(q)).length;
            if (want.some(id => !got.includes(id)) || document.querySelectorAll('.map-square-item[data-key]').length !== keys) bad.push(q);
            got.filter(id => !want.includes(id)).forEach(id => areas.push([q, id]));
            if (!got.length && !keys && !empty && document.querySelector('.map-square-empty')) empty = q;
        }
        const wrong = areas.filter(([, id]) => !m.spots.find(p => p.id === id).routeId);
        return { bad, areas, wrong, empty };
    });
    check('All 100 squares list exactly what the data has', all.bad.length === 0, all.bad.join(' '));
    check('Anything extra is a Commander area reaching into the square', all.areas.length > 0 && all.wrong.length === 0, JSON.stringify(all.wrong));
    check('A square with nothing on record says so', all.empty !== '', all.empty);
    const grow = async (q) => { await box.click(); await page.keyboard.type(q); await settle(); };
    const [aq, aid] = all.areas[0];
    await grow(aq);
    const areaRow = page.locator(`.map-square-item[data-spot="${aid}"]`);
    check(`An area row (${aq}) says where its pin is`, /area reaches here, pin in [A-J]\d/.test(await areaRow.innerText()));
    await areaRow.click();
    await settle();
    check('Clicking it opens its card and shades the area', await spotCard.isVisible() && await page.locator('.map-route.picked').count() === 1 && (await saved()).ui.mapLayers.length === 0);

    // ---------------------------------------------------------------
    console.log('\n3. Cards from the list');
    await open(mapPage());
    await grow('F4');
    await page.locator('.map-square-item[data-spot]').first().click();
    check('A pin in the list opens its card, with ← F4', await spotCard.isVisible() && await card.isHidden() && /← F4/.test(await spotCard.innerText()) && await page.locator('.map-pin.spot.picked').count() === 1);
    await spotCard.locator('.map-square-back').click();
    check('← F4 goes back to the list', await card.isVisible() && await spotCard.isHidden() && await page.locator('.map-pin.spot.picked').count() === 0);
    const kid = (await inData('F4')).keys[0];
    await page.locator(`.map-square-item[data-key="${kid}"]`).click();
    check('A key in the list gets pinned and shows its card', await keyCard.isVisible() && await card.isHidden() && (await saved()).ui.mapKey === kid && await page.locator(`.map-pin.selected[data-key="${kid}"]`).count() > 0);
    await keyCard.locator('.map-square-back').click();
    check('← F4 goes back, the key stays pinned', await card.isVisible() && await keyCard.isHidden() && (await saved()).ui.mapKey === kid);
    await page.locator('.map-square-close').click();
    check('✕ closes the list; the pinned key\'s card comes back', await card.isHidden() && await square() === '' && await keyCard.isVisible() && await keyCard.locator('.map-square-back').count() === 0);
    await grow('F4');
    await page.locator('.map-clear').click();
    check('Unpinning the key leaves the list open', await card.isVisible() && (await saved()).ui.mapKey === null);
    await page.locator('.map-square-item[data-spot]').first().click();
    await spotCard.locator('.map-spot-close').click();
    check('✕ on a pin\'s card closes the square too', await spotCard.isHidden() && await card.isHidden() && await square() === '');

    // ---------------------------------------------------------------
    console.log('\n4. Your own pins, layers, FIND KEY');
    await open(mapPage({ mapMyPins: false, mapLayers: ['exfil'] }, { myPins: [{ id: 'p1', map: 'hajin', x: Math.round(5.3 * SQ), y: Math.round(4.3 * SQ), type: 'loot', note: 'Good loot' }] }));
    const exfils = await page.locator('.map-pin.spot').count();
    await grow('F4');
    check('Your own pin is listed (and shown), even with MY PINS off', /Good loot/.test(await card.innerText()) && await page.locator('.map-pin.spot.mine').count() === 1 && (await saved()).ui.mapMyPins === false);
    await page.locator('.map-square-item[data-spot="mine-p1"]').click();
    check('Its card opens', await spotCard.locator('.map-my-note').inputValue() === 'Good loot');
    await spotCard.locator('.map-my-note').press('f');
    check('Typing in the note isn\'t taken as a grid letter', /f/.test(await spotCard.locator('.map-my-note').inputValue()) && await square() === 'F4');
    await spotCard.locator('.map-my-delete').click();
    await spotCard.locator('.map-my-delete').click();
    check('Deleting it goes back to the list', await card.isVisible() && !/Good loot/.test(await card.innerText()));
    await page.locator('.map-square-close').click();
    check('The layers you had on are untouched', await page.locator('.map-pin.spot').count() === exfils);
    await page.locator('.map-layers-btn').click();
    await grow('F4');
    c = await clear('F4');
    check('With LAYERS open, the list sits on the other side', await card.evaluate(n => n.classList.contains('at-right')), JSON.stringify(c));
    await page.locator('.map-layers-btn').click();
    await page.locator('.map-find-btn').click();
    await page.locator('.map-find-input').fill('H4');
    check('Typing a square in FIND KEY still searches keys', await square() === 'F4' && await page.locator('.map-find-result').count() > 0);
    const h4 = (await inData('H4')).keys.filter(k => !list.keys.includes(k))[0];
    await page.locator(`.map-find-result[data-key="${h4}"]`).click();
    await settle();
    check('Picking a key elsewhere closes the square', await square() === '' && await keyCard.isVisible());

    // ---------------------------------------------------------------
    console.log('\n5. Double-click, drag, Esc, ADD PIN');
    await open(mapPage());
    const s0 = await view();
    await page.mouse.dblclick(...await spotOf(...corner('E3')));
    const s1 = await settle();
    check('A double-click still zooms and leaves no list open', s1.s > s0.s * 1.8 && await card.isHidden() && await square() === '', `${s0.s} -> ${s1.s}`);
    const [dx, dy] = await spotOf(...corner('E3', 0.5));
    await page.mouse.move(dx, dy); await page.mouse.down(); await page.mouse.move(dx + 80, dy + 40, { steps: 4 }); await page.mouse.up();
    await wait();
    check('Dragging the map doesn\'t open a square', await card.isHidden());
    await page.locator('.map-expand').click();
    await grow('E6');
    check('It works in EXPAND', await square() === 'E6' && await page.evaluate(() => document.body.classList.contains('map-expanded')));
    await page.keyboard.press('Escape');
    check('Esc closes the square first', await square() === '' && await page.evaluate(() => document.body.classList.contains('map-expanded')));
    await page.keyboard.press('Escape');
    check('...and the next Esc leaves EXPAND', await page.evaluate(() => !document.body.classList.contains('map-expanded')));
    check('EXPAND keeps the place, even right after the map moved', (await view()).square === 'E6' || (await view()).square === 'D6', JSON.stringify(await view()));
    await page.locator('.map-add-pin').click();
    await clickMap(...corner('E6', 0.3));
    check('ADD PIN still takes the click', (await saved()).myPins.length === 1 && await card.isHidden() && await spotCard.isVisible());
    await page.locator('.map-expand').click();
    await page.keyboard.press('Escape');
    await open(mapPage());
    check('The open square isn\'t saved', await square() === '' && await card.isHidden());
    await page.locator('#dmzNav [data-view="keys"]').click();
    await page.keyboard.press('f');
    check('Off the map page, letters do nothing', await page.locator('.map-goto').count() === 0);

    // ---------------------------------------------------------------
    console.log('\n6. Phone');
    await page.setViewportSize({ width: 390, height: 844 });
    await open(mapPage());
    for (const q of ['F4', 'G9']) {
        await grow(q);
        const r = await clear(q);
        const inWindow = await page.evaluate(() => { const b = document.querySelector('.map-view').getBoundingClientRect(); const t = document.querySelector('.map-square-close').getBoundingClientRect(); return b.bottom <= innerHeight + 1 && t.top >= document.querySelector('.map-bar').getBoundingClientRect().bottom; });
        check(`${q}: the square is on screen above or below the list, and the map scrolls into view`, r.onScreen && r.covered < 0.1 && inWindow, JSON.stringify([r, inWindow]));
        await page.screenshot({ path: path.join(outDir, `map-grid-phone-${q}.png`) });
    }
    check('Nothing is wider than the phone', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    console.log('\nJS errors on the page: ' + (errors.length ? errors.join(' | ') : 'none'));
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail || errors.length ? 1 : 0);
})();
