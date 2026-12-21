// Runs every browser test suite, one after another, and prints a summary.
// usage: cd tests && npm test        (first time: npm install)
//
// The suites drive the real app (index.html) in headless Microsoft Edge through
// playwright-core, so Edge must be installed (it is on Windows by default).
// Screenshots and files the tests create go to tests/output/.
const { spawnSync } = require('child_process');
const path = require('path');

const suites = [
    ['test-weapons.js', 'DMZ weapon cards + Season 1 camos'],
    ['test-camo-locks.js', 'Camo Track lock status + automatic Divergence'],
    ['test-camo-looks.js', 'Camo looks (Completionist + Mastery backgrounds)'],
    ['test-bulk-tick.js', 'Tick many at once (SELECT on a gun, QUICK TICK grid)'],
    ['test-military.js', 'Military camo unlock levels (all guns)'],
    ['test-special-levels.js', 'Special camo unlock levels (all guns)'],
    ['test-weapon-level.js', 'SET LEVEL menu (level + prestige auto-ticks)'],
    ['test-warzone.js', 'Warzone + ALL views (all guns, shared ticks)'],
    ['test-weapon-order.js', 'In-game weapon order + renamed guns'],
    ['test-nav.js', 'Navigation (header tabs, DMZ sections, map EXPAND)'],
    ['test-sticky-header.js', 'Pinned headers (gun pages + DMZ)'],
    ['test-notes.js', 'Notes & Materials: layout, shopping list, messages, sorting'],
    ['test-x01-recipes.js', 'Season 1 3D Printer recipes (X01, Ingredients, Special)'],
    ['test-upgrades.js', '3D Printer upgrades + costs'],
    ['test-boss-board.js', 'Boss Board (Hajin + X01 bosses, counters)'],
    ['test-keys.js', 'Key finder (search + key pages)'],
    ['test-map.js', 'Hajin map (zoom, place names, key pins)'],
    ['test-map-layers.js', 'Map LAYERS (18 layers in groups, Commander areas, panel, pins, cards, Lieutenant filter)'],
    ['test-map-grid.js', 'GO TO GRID (type or click a square, what\'s in it)'],
    ['test-grid-links.js', 'Clickable grid squares (Boss Board, Keys, Reference to the map and back)'],
    ['test-keys-by-building.js', 'Keys by building (buildings, FIND KEY, filters, key card)'],
    ['test-picked-keys.js', 'PICKED KEYS (several keys on the map at once)'],
    ['test-my-pins.js', 'MY PINS (add, note, type, move, delete, list, saved)'],
    ['test-traits.js', 'TRAIT PLANNER (Operator traits, 18 points, builds)'],
    ['test-reference.js', 'DMZ Reference (pictures, codes, your notes)'],
    ['test-events.js', 'EVENTS tab (countdowns, counters, event camos)'],
    ['test-trade-list.js', 'Event trades on the shopping list (+ SHOPPING LIST, counts, UNDO)'],
    ['test-print-ready.js', 'Can I print it now? (READY badges, CAN PRINT filter)'],
    ['test-track-all.js', 'Track many materials at once (all printer materials, for my recipes, UNDO)'],
    ['test-printed.js','PRINTED button (counts off, print count, Crafting for, UNDO)'],
    ['test-live-events.js', 'Live events (live-events folder, checker, merge over built-in events)'],
    ['test-mastery.js', 'Mastery tab'],
    ['test-whats-next.js', 'WHAT\'S NEXT (do now, level up, big unlocks, prestige)'],
    ['test-backup.js', 'Export / Reset / Import'],
    ['test-safe-saves.js', 'Safe saves (automatic copies, damaged save, two tabs, storage full)']
];

let totalPass = 0;
let totalFail = 0;
const results = [];
for (const [file, label] of suites) {
    console.log(`\n=== ${label} (${file}) ===`);
    const run = spawnSync(process.execPath, [path.join(__dirname, file)], { encoding: 'utf8' });
    const out = (run.stdout || '') + (run.stderr || '');
    process.stdout.write(out);
    const m = out.match(/(\d+) passed, (\d+) failed/);
    const passed = m ? Number(m[1]) : 0;
    const failed = m ? Number(m[2]) : 0;
    const crashed = !m;
    totalPass += passed;
    totalFail += failed;
    results.push({ label, passed, failed, ok: run.status === 0, crashed });
}

console.log('\n=== SUMMARY ===');
results.forEach(r => {
    const status = r.ok ? 'OK  ' : 'FAIL';
    console.log(`${status} ${r.label}: ${r.crashed ? 'crashed (see output above)' : `${r.passed} passed, ${r.failed} failed`}`);
});
console.log(`\n${totalPass} passed, ${totalFail} failed across ${results.length} suites`);
process.exit(results.every(r => r.ok) ? 0 : 1);
