// Draws the four Pyroclast (Weapon Prestige) camo looks: camo-swatches/pyroclast*.svg.
// Our own drawings, made to resemble the camos in game (reference pictures checked 19 Dec 2026):
//   pyroclast - smooth black and silver scales, thin dull green lines in the gaps (not animated in game)
//   terminus  - jagged black and grey shards, some with glowing green edges
//   scatter   - rough mauve-grey scales, green sparks flying between them
//   cascade   - dark scales under wide streams of neon green, emerald and mint white
// Each one is a seamless tile. The random numbers are seeded, so a rerun gives the same files.
// usage: node tools/make-pyroclast-looks.js
const fs = require('fs');
const path = require('path');

const outDir = path.join(__dirname, '..', 'camo-swatches');
const W = 420, H = 260; // tile size
const TILT = -50;       // scales lean from lower left (tip) to upper right
const rad = (TILT * Math.PI) / 180;
const n = (v) => String(Math.round(v * 10) / 10);

const rng = (seed) => () => { // mulberry32
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// Everything near an edge is drawn again on the other side, so the tile repeats without a seam
const wrapped = (items, reach) => items.flatMap(it => [-W, 0, W].flatMap(dx => [-H, 0, H].map(dy => ({ ...it, x: it.x + dx, y: it.y + dy }))))
    .filter(it => it.x > -reach && it.x < W + reach && it.y > -reach && it.y < H + reach);
// Scales overlap the ones to their lower left, so those are drawn first
const depth = (it) => it.x * Math.cos(rad) + it.y * Math.sin(rad);
const use = (it) => `<use href="#${it.id}" transform="translate(${n(it.x)} ${n(it.y)}) rotate(${n(TILT + it.turn)}) scale(${n(it.size * 10) / 10} ${n(it.size * it.wide * 10) / 10})"/>`;

// A staggered grid of scales with a bit of randomness
const grid = (r, cols, rows, pick, jitter) => {
    const items = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        items.push({
            x: ((i + (j % 2) / 2) / cols) * W + (r() - 0.5) * jitter,
            y: (j / rows) * H + (r() - 0.5) * jitter,
            id: pick(r), turn: (r() - 0.5) * 14, size: 0.9 + r() * 0.3, wide: 0.85 + r() * 0.35
        });
    }
    return items;
};

// Shapes lie along the x axis: the tip at 0, the tail at 74
const SCALE = 'M0 0C9 -13 28 -19 50 -15C64 -12 72 -6 74 0C70 8 60 14 46 15C26 17 9 11 0 0Z';
const SHARDS = ['M0 0L22 -13L60 -15L78 -4L56 10L20 9Z', 'M0 2L16 -10L44 -9L82 -14L60 4L30 12Z', 'M0 -2L30 -11L70 -6L84 2L48 13L14 8Z'];
const STREAMS = ['M0 0L18 -5L46 -4L70 -10L98 -7L150 -14L118 -3L84 2L60 2L30 7Z', 'M0 0L30 -8L62 -5L88 -8L132 -5L96 1L70 6L40 4L14 5Z'];
const SPARK = 'M0 0L26 -1.6L60 0L24 1.4Z';

const svg = (defs, body, base) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs><rect width="${W}" height="${H}" fill="${base}"/>${body}</svg>\n`;
const grad = (id, stops, dir = 'x1="0" y1="0" x2="1" y2=".25"') => `<linearGradient id="${id}" ${dir}>${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const draw = (items, reach = 130) => wrapped(items, reach).sort((a, b) => depth(a) - depth(b)).map(use).join('');
const pickFrom = (list) => (r) => list[Math.floor(r() * list.length)];
const scatterOf = (r, count, pick, size, wide = [0.8, 1.2]) => Array.from({ length: count }, () => ({
    x: r() * W, y: r() * H, id: pick(r), turn: (r() - 0.5) * 16, size: size[0] + r() * (size[1] - size[0]), wide: wide[0] + r() * (wide[1] - wide[0])
}));

// A scale: its fill, a lit edge along the top and a soft shade along the bottom
const LIT = 'M1 -1C10 -13 28 -19 50 -15';
const SHADE = 'M6 5C18 12 32 15 46 14C60 12 69 7 74 0L70 3C58 8 44 10 30 8C20 7 12 6 6 5Z';

const looks = {
    pyroclast: () => {
        const r = rng(11);
        const defs = grad('a', [[0, '#f4f6f5'], [0.1, '#b4bab7'], [0.28, '#454a48'], [0.6, '#151716'], [1, '#050606']])
            + grad('b', [[0, '#7d8380'], [0.14, '#3f4442'], [0.45, '#161817'], [1, '#050606']])
            + grad('c', [[0, '#2f3331'], [0.5, '#101211'], [1, '#050606']])
            + [['a', '70 22', 0.9], ['b', '46 60', 0.75], ['c', '90 40', 0.55]].map(([g, dash, o]) => `<g id="s${g}"><path d="${SCALE}" fill="none" stroke="#020302" stroke-width="4"/><path d="${SCALE}" fill="none" stroke="#76b81f" stroke-width="2.6" stroke-dasharray="${dash}" stroke-opacity="${o}"/><path d="${SCALE}" fill="url(#${g})"/><path d="${SHADE}" fill="#000" fill-opacity=".45"/><path d="${LIT}" fill="none" stroke="#fff" stroke-opacity="${g === 'a' ? 0.4 : 0.14}"/></g>`).join('');
        return svg(defs, draw(grid(r, 8, 8, pickFrom(['sa', 'sb', 'sc', 'sa', 'sb']), 20)), '#040504');
    },
    'pyroclast-terminus': () => {
        const r = rng(23);
        const defs = grad('a', [[0, '#b5aba5'], [0.12, '#5d5651'], [0.5, '#24211f'], [1, '#080808']])
            + grad('b', [[0, '#35312f'], [0.5, '#121110'], [1, '#050505']])
            + grad('g', [[0, '#f0ffd2'], [0.35, '#8fe01a'], [1, '#2a5406']])
            + SHARDS.map((d, i) => `<g id="d${i}"><path d="${d}" fill="url(#${i === 1 ? 'b' : 'a'})" stroke="#020202" stroke-width="1.4"/></g>`
                + `<g id="e${i}"><path d="${d}" fill="url(#b)" stroke="#020202"/><path d="${d}" fill="none" stroke="#6cc112" stroke-width="5" stroke-opacity=".22" stroke-dasharray="${[80, 110, 64][i]} 300"/><path d="${d}" fill="none" stroke="#a6ee35" stroke-width="1.4" stroke-dasharray="${[80, 110, 64][i]} 300"/></g>`).join('')
            + `<path id="f" d="${SHARDS[1]}" fill="url(#g)"/>`;
        const shards = grid(r, 8, 9, (q) => (q() < 0.3 ? 'e' : 'd') + Math.floor(q() * 3), 26).map(it => ({ ...it, wide: it.wide * 0.8, size: it.size * 1.15, turn: it.turn * 1.8 }));
        return svg(defs, draw(shards) + draw(scatterOf(r, 8, () => 'f', [0.35, 0.65], [0.4, 0.8])), '#030303');
    },
    'pyroclast-scatter': () => {
        const r = rng(37);
        const defs = grad('a', [[0, '#c9b4ad'], [0.14, '#7d6a66'], [0.45, '#352b2a'], [1, '#080606']])
            + grad('b', [[0, '#5d514b'], [0.3, '#2c2522'], [1, '#060505']])
            + ['a', 'b'].map(g => `<g id="s${g}"><path d="${SCALE}" fill="url(#${g})" stroke="#020202" stroke-width="2.4"/><path d="${SHADE}" fill="#000" fill-opacity=".5"/><path d="M8 -6L14 -9M18 -8L27 -12M30 -10L36 -13M12 -2L22 -5M28 -5L40 -8M44 -9L54 -11" stroke="#e6cfc6" stroke-opacity="${g === 'a' ? 0.16 : 0.07}" stroke-width="1.2"/></g>`).join('')
            + `<g id="k"><path d="${SPARK}" fill="#63c414" stroke="#4fae0c" stroke-width="3" stroke-opacity=".3"/></g>`
            + `<g id="h"><path d="${SPARK}" fill="#fbffee" stroke="#8fe01a" stroke-width="3.4" stroke-opacity=".7"/></g>`;
        const sparks = (count, size, hot) => scatterOf(r, count, (q) => (q() < hot ? 'h' : 'k'), size, [0.6, 1.5]);
        return svg(defs, draw(sparks(90, [0.5, 1.4], 0.3)) + draw(grid(r, 6, 6, pickFrom(['sa', 'sb', 'sb']), 24)) + draw(sparks(60, [0.15, 0.75], 0.35)), '#020302');
    },
    'pyroclast-cascade': () => {
        const r = rng(53);
        const defs = grad('a', [[0, '#8e8077'], [0.16, '#4a3f39'], [0.6, '#191513'], [1, '#060505']])
            + grad('g', [[0, '#e6ffc6'], [0.25, '#95f024'], [0.7, '#3ea50f'], [1, '#0f4208']])
            + grad('m', [[0, '#ffffff'], [0.55, '#d8f5dc'], [1, '#59dd5f']])
            + grad('t', [[0, '#7df5a0'], [0.4, '#1f9a3a'], [1, '#082e13']])
            + `<g id="s"><path d="${SCALE}" fill="url(#a)" stroke="#020202" stroke-width="2"/><path d="${SHADE}" fill="#000" fill-opacity=".45"/></g>`
            + ['g', 'm', 't'].map((g, i) => `<g id="v${g}"><path d="${STREAMS[i % 2]}" fill="none" stroke="#58c510" stroke-width="4" stroke-opacity=".25"/><path d="${STREAMS[i % 2]}" fill="url(#${g})"/></g>`).join('')
            + `<path id="k" d="${SPARK}" fill="#b6ff4a"/><path id="h" d="${SPARK}" fill="#f2ffe4"/>`;
        return svg(defs, draw(scatterOf(r, 70, pickFrom(['vg', 'vt', 'vg', 'vm']), [0.5, 1.2], [0.5, 1.4]), 190)
            + draw(grid(r, 6, 5, () => 's', 24))
            + draw(scatterOf(r, 20, pickFrom(['vg', 'vm', 'vt', 'vg', 'vm']), [0.5, 1.2], [0.5, 1.7]), 190)
            + draw(scatterOf(r, 60, (q) => (q() < 0.35 ? 'h' : 'k'), [0.2, 0.7], [0.6, 1.3])), '#030602');
    }
};

Object.entries(looks).forEach(([name, make]) => {
    const text = make();
    fs.writeFileSync(path.join(outDir, `${name}.svg`), text);
    console.log(`${name}.svg  ${(text.length / 1024).toFixed(1)} KB`);
});
