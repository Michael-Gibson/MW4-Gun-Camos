// Shared by the map tests (not a suite): what keeps them from failing now and then.

// Opens the page on a save of the test's own (seed). The app saves the map's position a quarter of a
// second after it stops, so the page being left can write its old save over the seed just before the
// reload: it isn't allowed to save any more once the seed is in. (The reload gives saving back.)
const openSeed = async (page, KEY, seed) => {
    await page.evaluate(([KEY, seed]) => {
        localStorage.setItem(KEY, JSON.stringify(seed));
        Storage.prototype.setItem = () => {};
    }, [KEY, seed]);
    await page.reload();
    await fontsReady(page);
};

// Waits until the map has stopped moving, then returns its view. Two equal readings aren't enough: on
// a busy computer the browser can go longer than that without drawing, and a map that's about to fly
// looks still. So each reading first waits for two drawn frames (a moving map moves on every one), and
// the view must be the same 4 readings in a row.
const STILL = 4;
const mapSettle = (page, view) => async () => {
    let last = null, same = 0;
    for (let i = 0; i < 80; i++) {
        await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
        await page.waitForTimeout(50);
        const s = await view();
        same = last && s.s === last.s && s.tx === last.tx && s.ty === last.ty ? same + 1 : 1;
        if (same >= STILL) return s;
        last = s;
    }
    throw new Error(`The map never stopped moving: ${JSON.stringify(last)}`);
};

// Waits for the web fonts (or 5 seconds, when offline). They change the header's height, and the map
// under it shifts about 3 pixels: enough for a click worked out just before to land on the next square.
const fontsReady = (page) => page.evaluate(() => Promise.race([document.fonts.ready, new Promise(done => setTimeout(done, 5000))]).then(() => {}));

module.exports = { openSeed, mapSettle };
