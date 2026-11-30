// Cuts a big map image into zoom-level tiles for the MAP tab (DMZ Loadout).
// usage (from the project folder; needs `npm install` in tests/ once):
//   node tools/build-map-tiles.js <map image> <output folder> [quality 0-1]
//   e.g. node tools/build-map-tiles.js map-screenshots/Hajin-clean-map-v2/Hajin-base-map.webp maps/hajin
//
// Level 0 is full size, level 1 half size, and so on until the whole map fits in one
// 512 px tile or less. Each tile is <level>/<column>_<row>.webp, 512 px square (edge tiles
// smaller) plus 1 px of the next tile on the right and bottom, so no seams show while
// zooming. The image is decoded and encoded in headless Microsoft Edge, like the tests.
const { chromium } = require('../tests/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');

const [input, outDir, quality = '0.82'] = process.argv.slice(2);
if (!input || !outDir) {
    console.error('usage: node tools/build-map-tiles.js <map image> <output folder> [quality 0-1]');
    process.exit(1);
}
const TILE = 512;
const mime = { '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' }[path.extname(input).toLowerCase()];

(async () => {
    const browser = await chromium.launch({ channel: 'msedge', headless: true });
    const page = await browser.newPage();
    // Hand the image to the page in one piece, then pull tiles back one level at a time
    await page.exposeFunction('saveTile', (name, b64) => {
        const file = path.join(outDir, name);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, Buffer.from(b64, 'base64'));
    });
    const data = fs.readFileSync(input).toString('base64');
    const info = await page.evaluate(async ([data, mime, TILE, quality]) => {
        const src = await createImageBitmap(await (await fetch(`data:${mime};base64,${data}`)).blob());
        const size = { width: src.width, height: src.height };
        const toB64 = (canvas) => new Promise(res => canvas.toBlob(b => {
            const r = new FileReader();
            r.onload = () => res(r.result.split(',')[1]);
            r.readAsDataURL(b);
        }, 'image/webp', quality));
        // Each level is drawn from the one before at half size (sharper than one big jump)
        let level = document.createElement('canvas');
        level.width = src.width; level.height = src.height;
        level.getContext('2d').drawImage(src, 0, 0);
        const levels = [];
        for (let z = 0; ; z++) {
            const w = level.width, h = level.height;
            const cols = Math.ceil(w / TILE), rows = Math.ceil(h / TILE);
            for (let ty = 0; ty < rows; ty++) {
                for (let tx = 0; tx < cols; tx++) {
                    const sx = tx * TILE, sy = ty * TILE;
                    const tw = Math.min(TILE + 1, w - sx), th = Math.min(TILE + 1, h - sy);
                    const c = document.createElement('canvas');
                    c.width = tw; c.height = th;
                    c.getContext('2d').drawImage(level, sx, sy, tw, th, 0, 0, tw, th);
                    await window.saveTile(`${z}/${tx}_${ty}.webp`, await toB64(c));
                }
            }
            levels.push({ width: w, height: h, cols, rows });
            if (w <= TILE && h <= TILE) break;
            const next = document.createElement('canvas');
            next.width = Math.ceil(w / 2); next.height = Math.ceil(h / 2);
            const g = next.getContext('2d');
            g.imageSmoothingQuality = 'high';
            g.drawImage(level, 0, 0, next.width, next.height);
            level = next;
        }
        return { size, levels };
    }, [data, mime, TILE, Number(quality)]);
    await browser.close();

    let bytes = 0, files = 0;
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach(e => {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p); else if (e.name.endsWith('.webp')) { bytes += fs.statSync(p).size; files++; }
    });
    walk(outDir);
    console.log(`Map ${info.size.width} x ${info.size.height}: ${info.levels.length} levels, ${files} tiles, ${(bytes / 1048576).toFixed(1)} MB`);
    info.levels.forEach((l, z) => console.log(`  level ${z}: ${l.width} x ${l.height} (${l.cols} x ${l.rows} tiles)`));
    console.log(`For mw4-data.js: { size: ${info.size.width}, tileSize: ${TILE}, levels: ${info.levels.length} }`);
})().catch(e => { console.error(e); process.exit(2); });
