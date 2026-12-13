// Headless browser test: MY PINS on the Hajin map: ADD PIN (click the map to drop a pin), the pin's
// card (type, note, MOVE, DELETE), the MY PINS row and list in LAYERS, saving, the checks on load,
// and the phone layout.
// usage: npm test (all suites) or: node tests/test-my-pins.js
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
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(m.text()); });

    await page.goto(url);
    const open = async (seed) => {
        await page.evaluate(([KEY, seed]) => localStorage.setItem(KEY, JSON.stringify(seed)), [KEY, seed]);
        await page.reload();
        await page.waitForTimeout(200);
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
    // click the map at a map pixel
    const clickMap = async (mx, my) => {
        const st = await view();
        const b = await page.locator('.map-view').boundingBox();
        const edge = await page.evaluate(() => document.querySelector('.map-view').clientLeft); // the map's border
        await page.mouse.click(b.x + edge + st.tx + mx * st.s, b.y + edge + st.ty + my * st.s);
        await page.waitForTimeout(150);
    };
    const mine = (sel = '') => page.locator(`.map-pin.spot.mine${sel}`);
    const card = page.locator('.map-spot-card');
    const addBtn = () => page.locator('.map-add-pin');
    const near = (a, b, d = 4) => Math.abs(a - b) <= d;

    // ---------------------------------------------------------------
    console.log('\n1. ADD PIN');
    await open(mapPage({ mapLayersOpen: true }));
    check('LAYERS has a YOURS group with a MY PINS row (on, 0) that says how to add one',
        (await page.locator('.map-layer-group').allTextContents()).pop() === 'YOURS'
        && await page.locator('.map-layer-row[data-layer="mine"] input:checked').count() === 1
        && (await page.locator('.map-layer-row[data-layer="mine"] .recipe-count').textContent()) === '0'
        && /press ADD PIN/.test(await page.locator('.map-my-empty').textContent()));
    await page.locator('.map-layers-close').click();
    check('The map bar has ADD PIN', await addBtn().count() === 1 && (await addBtn().textContent()) === 'ADD PIN');
    await addBtn().click();
    check('ADD PIN: the button says CANCEL PIN, a hint shows and the cursor is a crosshair',
        (await addBtn().textContent()) === 'CANCEL PIN' && /Click the map where you want your pin/.test(await page.locator('.map-move-hint').textContent())
        && (await page.locator('.map-view').getAttribute('class')).includes('placing-pin'));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    check('Esc cancels it (and doesn\'t close anything else)', (await addBtn().textContent()) === 'ADD PIN'
        && await page.locator('.map-move-hint').isHidden() && await page.locator('.map-view').count() === 1);
    await addBtn().click();
    await clickMap(2481, 2009);
    let sv = await saved();
    check('Clicking the map drops a pin there (saved: Hajin, a note pin, no text yet)', sv.myPins.length === 1
        && sv.myPins[0].map === 'hajin' && near(sv.myPins[0].x, 2481) && near(sv.myPins[0].y, 2009)
        && sv.myPins[0].type === 'note' && sv.myPins[0].note === '' && await mine().count() === 1);
    check('…its card opens (MY PIN, F4) with the note box focused, and add mode ends',
        await card.isVisible() && (await card.locator('.map-spot-tag').textContent()).includes('MY PIN')
        && (await card.locator('.key-grid').textContent()) === 'F4'
        && await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('map-my-note'))
        && (await addBtn().textContent()) === 'ADD PIN' && await mine('.picked').count() === 1);
    const pid = sv.myPins[0].id;

    // ---------------------------------------------------------------
    console.log('\n2. The pin\'s card');
    await page.keyboard.type('Good loot on the roof\nSafe behind the bar');
    sv = await saved();
    check('Typing saves the note', sv.myPins[0].note === 'Good loot on the roof\nSafe behind the bar');
    check('…the card title and the pin\'s label are its first line', (await card.locator('.map-spot-title').textContent()) === 'Good loot on the roof'
        && (await mine('.picked .map-spot-name').textContent()) === 'Good loot on the roof');
    await card.locator('.map-my-type[data-type="loot"]').click();
    sv = await saved();
    check('LOOT: saved, the button is pressed, the pin turns into a loot pin (◆)', sv.myPins[0].type === 'loot'
        && (await card.locator('.map-my-type.active').getAttribute('data-type')) === 'loot'
        && await mine('.my-loot').count() === 1 && (await mine('.my-loot .map-spot-mark').textContent()) === '◆');
    await page.screenshot({ path: path.join(outDir, 'my-pins-card.png') });
    await card.locator('.map-my-move').click();
    check('MOVE: "CLICK THE MAP…" and the move hint', (await card.locator('.map-my-move').textContent()) === 'CLICK THE MAP…'
        && /where your pin should go/.test(await page.locator('.map-move-hint').textContent()));
    await clickMap(3201, 2820);
    sv = await saved();
    check('…clicking the map moves it there (H6), keeping its note and type', near(sv.myPins[0].x, 3201) && near(sv.myPins[0].y, 2820)
        && sv.myPins[0].note.startsWith('Good loot') && sv.myPins[0].type === 'loot'
        && (await card.locator('.key-grid').textContent()) === 'H6' && (await card.locator('.map-my-move').textContent()) === 'MOVE');
    await card.locator('.map-spot-close').click();
    check('✕ closes the card; the pin stays', await card.isHidden() && await mine().count() === 1);
    const pb = await page.locator(`.map-pin.spot[data-spot="mine-${pid}"] .map-spot-mark`).boundingBox();
    await page.mouse.click(pb.x + pb.width / 2, pb.y + pb.height / 2);
    await page.waitForTimeout(100);
    check('Clicking the pin opens its card again, with the note', await card.isVisible()
        && (await card.locator('.map-my-note').inputValue()).startsWith('Good loot on the roof'));

    // ---------------------------------------------------------------
    console.log('\n3. Several pins and the MY PINS list');
    await card.locator('.map-spot-close').click();
    await addBtn().click();
    await clickMap(785, 1589);
    await page.keyboard.type('Camper at the Citadel gate');
    await card.locator('.map-my-type[data-type="danger"]').click();
    sv = await saved();
    check('A second pin (danger, B3)', sv.myPins.length === 2 && sv.myPins[1].type === 'danger' && await mine().count() === 2
        && (await card.locator('.key-grid').textContent()) === 'B3');
    await page.locator('.map-layers-btn').click();
    const lp = await page.locator('.map-layers-panel').boundingBox(), cp = await card.boundingBox();
    check('With LAYERS open, the card sits beside the panel, not over it', cp.x >= lp.x + lp.width);
    check('LAYERS lists both pins with their icon, title and grid', (await page.locator('.map-layer-row[data-layer="mine"] .recipe-count').textContent()) === '2'
        && (await page.locator('.map-my-item').allTextContents()).join('|') === '◆Good loot on the roofH6|!Camper at the Citadel gateB3');
    await page.screenshot({ path: path.join(outDir, 'my-pins-list.png') });
    await page.locator(`.map-my-item[data-pin="${pid}"]`).click();
    const st = await settle();
    check('Clicking one in the list opens its card and flies to it', (await card.locator('.map-spot-title').textContent()) === 'Good loot on the roof'
        && st.s > st.fit * 1.5);
    await page.locator('.map-layer-row[data-layer="mine"] input').uncheck();
    check('Unticking MY PINS hides them and the card (saved)', await mine().count() === 0 && await card.isHidden()
        && (await saved()).ui.mapMyPins === false);
    await page.locator('.map-layer-row[data-layer="mine"] input').check();
    check('…ticking shows them again', await mine().count() === 2 && (await saved()).ui.mapMyPins === true);
    await page.locator('.map-layers-none').click();
    check('NONE hides your pins too; ALL shows them', await mine().count() === 0
        && (await page.locator('.map-layers-all').click(), await mine().count()) === 2);
    await page.locator('.map-layers-none').click();
    await page.locator('.map-layer-row[data-layer="mine"] input').check();

    // ---------------------------------------------------------------
    console.log('\n4. DELETE');
    await page.locator(`.map-my-item[data-pin="${sv.myPins[1].id}"]`).click();
    await page.locator('.map-layers-close').click();
    await card.locator('.map-my-delete').click();
    check('DELETE asks first ("SURE? DELETE"); nothing is deleted yet', (await card.locator('.map-my-delete').textContent()) === 'SURE? DELETE'
        && (await saved()).myPins.length === 2);
    await card.locator('.map-my-delete').click();
    sv = await saved();
    check('…pressing again deletes it (saved) and closes the card', sv.myPins.length === 1 && sv.myPins[0].id === pid
        && await mine().count() === 1 && await card.isHidden());

    // ---------------------------------------------------------------
    console.log('\n5. Saved and checked on load');
    await page.reload();
    await page.waitForTimeout(200);
    check('Pins stay after a reload', await mine().count() === 1 && (await saved()).myPins[0].note.startsWith('Good loot'));
    const exported = await page.evaluate(() => new Promise(resolve => {
        const orig = URL.createObjectURL;
        URL.createObjectURL = (blob) => { blob.text().then(resolve); URL.createObjectURL = orig; return 'data:text/plain,'; };
        document.getElementById('exportBtn').click();
    }));
    check('Export includes your pins', JSON.parse(exported).myPins.length === 1);
    await open(mapPage({ mapMyPins: 'yes' }, { myPins: [
        { id: 'a', x: '5', y: 5 }, null,
        { id: 'b', map: 'hajin', x: 10.4, y: 20, type: 'bogus', note: 5 },
        { id: 'b', x: 1, y: 1 },
        { id: 'c', map: 'hajin', x: 99999, y: -50, type: 'stash', note: 'x'.repeat(400) }
    ] }));
    sv = await saved();
    check('Bad pins are dropped, repeats kept once, odd types become notes, long notes cut, positions kept on the map',
        sv.myPins.map(p => p.id).join() === 'b,c' && sv.myPins[0].type === 'note' && sv.myPins[0].note === '' && sv.myPins[0].x === 10
        && sv.myPins[1].x === 4456 && sv.myPins[1].y === 0 && sv.myPins[1].note.length === 300 && sv.myPins[1].type === 'stash');
    check('A MY PINS setting that isn\'t false means on', sv.ui.mapMyPins === true);
    await open(mapPage({}, { myPins: 'nope' }));
    check('Pins that aren\'t a list become none', JSON.stringify((await saved()).myPins) === '[]');

    // ---------------------------------------------------------------
    console.log('\n6. Phone');
    await page.setViewportSize({ width: 390, height: 844 });
    await open(mapPage());
    await addBtn().click();
    const vb = await page.locator('.map-view').boundingBox();
    await page.mouse.click(vb.x + vb.width / 2, vb.y + vb.height / 3);
    await page.waitForTimeout(150);
    check('On a phone: ADD PIN, then a tap drops a pin and opens its card (no keyboard pop-up)', (await saved()).myPins.length === 1
        && await card.isVisible() && !(await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('map-my-note'))));
    const cb = await card.boundingBox();
    check('…the card fits inside the map', cb.x >= vb.x && cb.x + cb.width <= vb.x + vb.width + 1);
    check('No sideways page scroll', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await page.screenshot({ path: path.join(outDir, 'my-pins-phone.png') });

    console.log('\nJS errors on the page: ' + (errors.length ? '\n  ' + errors.join('\n  ') : 'none'));
    console.log(`\n${pass} passed, ${fail} failed`);
    await browser.close();
    process.exit(fail || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
