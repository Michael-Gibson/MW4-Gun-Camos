// Checks live-events/events.js (the file the live event data agent writes) before it goes in.
// The format is described in live-events/README.md.
//
// usage: node tools/check-live-events.js [file] [--base <older copy of the file>]
//   file    defaults to live-events/events.js
//   --base  the version already on main: ids in it must not disappear or change (saved ticks hang on them)
// Exit code 0 = fine (warnings are only printed), 1 = errors, so a bad update is never merged.
//
// It never runs the file: the text must be comments plus "window.MW4_LIVE_EVENTS = {JSON};",
// which also guarantees the app only ever gets data from it, never code.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const MODES = ['mp', 'dmz', 'wz'];
const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'ultra'];
const EVENT_KEYS = ['id', 'name', 'modes', 'kind', 'start', 'end', 'endNote', 'weekly', 'timeUnknown', 'timeNote', 'summary',
    'counter', 'rewards', 'camos', 'tasks', 'tasksLabel', 'notes', 'checked', 'sources', 'unconfirmed'];
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ZONED = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})$/; // a time with its time zone
const MAX_EVENTS = 100, MAX_TEXT = 2000;

// Reads the file's text into { data } or { error } without running it
function parseLiveFile(text) {
    const body = String(text).replace(/^﻿/, '').split(/\r?\n/)
        .filter(line => !/^\s*\/\//.test(line)).join('\n').trim(); // drop whole-line // comments
    const m = body.match(/^window\.MW4_LIVE_EVENTS\s*=\s*([\s\S]*?);?$/);
    if (!m) return { error: 'The file must be only comments plus "window.MW4_LIVE_EVENTS = { ... };" (data, no code).' };
    try { return { data: JSON.parse(m[1]) }; }
    catch (e) { return { error: `The object after "window.MW4_LIVE_EVENTS =" isn't valid JSON: ${e.message}` }; }
}

// Built-in events from mw4-data.js (run in a sandbox: it's our own file)
function loadBuiltInEvents(projectDir) {
    const sandbox = { window: {} };
    vm.runInNewContext(fs.readFileSync(path.join(projectDir, 'mw4-data.js'), 'utf8'), sandbox);
    return (sandbox.window.MW4_TRACKER_DATA || {}).events || [];
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isText = (v) => typeof v === 'string' && v.trim().length > 0;

// Returns { errors: [], warnings: [], data }
function checkLiveEvents(text, { builtIn = [], baseText = null, today = new Date() } = {}) {
    const errors = [], warnings = [];
    const parsed = parseLiveFile(text);
    if (parsed.error) return { errors: [parsed.error], warnings, data: null };
    const data = parsed.data;
    if (!isObj(data)) return { errors: ['MW4_LIVE_EVENTS must be an object { format, updated, events }.'], warnings, data };
    Object.keys(data).filter(k => !['format', 'updated', 'events'].includes(k)).forEach(k => errors.push(`Unknown top-level key "${k}".`));
    if (data.format !== 1) errors.push('"format" must be 1.');
    if (!DAY.test(data.updated || '') || isNaN(Date.parse(data.updated))) errors.push('"updated" must be a date like "2026-12-15".');
    if (!Array.isArray(data.events)) return { errors: errors.concat('"events" must be a list.'), warnings, data };
    if (data.events.length > MAX_EVENTS) errors.push(`Too many events (${data.events.length}, at most ${MAX_EVENTS}).`);

    // every string anywhere: not too long, no HTML
    const walk = (v, where) => {
        if (typeof v === 'string') {
            if (v.length > MAX_TEXT) errors.push(`${where}: text longer than ${MAX_TEXT} characters.`);
            if (/<\s*\/?\s*[a-z!]/i.test(v)) errors.push(`${where}: no HTML tags in the text.`);
        } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${where}[${i}]`));
        else if (isObj(v)) Object.entries(v).forEach(([k, x]) => walk(x, `${where}.${k}`));
    };
    walk(data.events, 'events');

    const tomorrow = today.getTime() + 86400000;
    const builtInById = Object.fromEntries(builtIn.map(e => [e.id, e]));
    const seen = new Set();
    data.events.forEach((ev, n) => {
        const at = `Event ${n + 1}${ev && ev.id ? ` (${ev.id})` : ''}`;
        const err = (msg) => errors.push(`${at}: ${msg}`);
        if (!isObj(ev)) return err('must be an object.');
        Object.keys(ev).filter(k => !EVENT_KEYS.includes(k)).forEach(k => err(`unknown key "${k}"${k === 'verify' ? ' (use "unconfirmed": [...] instead)' : ''}.`));
        if (!ID.test(ev.id || '')) err('"id" must be lowercase words joined by dashes, e.g. "resupply-run-x01".');
        else if (seen.has(ev.id)) err('the same id is used twice.');
        seen.add(ev.id);
        if (!isText(ev.name)) err('"name" is missing.');
        if (!isText(ev.kind)) err('"kind" is missing (e.g. "Event camos", "Trades", "Threat Briefing").');
        if (!isText(ev.summary)) err('"summary" is missing.');
        if (!Array.isArray(ev.modes) || !ev.modes.length || !ev.modes.every(m => MODES.includes(m)) || new Set(ev.modes).size !== ev.modes.length) err('"modes" must list "mp", "dmz" and/or "wz".');

        // when
        if (ev.weekly !== undefined) {
            const w = ev.weekly;
            if (!isObj(w) || !ZONED.test(w.first || '') || isNaN(Date.parse(w.first))) err('"weekly.first" must be a time with its time zone, e.g. "2026-11-20T10:00:00-08:00".');
            else if (w.hours !== undefined && !(typeof w.hours === 'number' && w.hours > 0 && w.hours <= 168)) err('"weekly.hours" must be 1-168.');
            if (ev.start !== undefined || ev.end !== undefined) err('a weekly event has no "start" / "end".');
        } else {
            if (!ZONED.test(ev.start || '') || isNaN(Date.parse(ev.start))) err('"start" must be a time with its time zone, e.g. "2026-12-15T10:00:00-08:00".');
            if (ev.end === null) { if (!isText(ev.endNote)) err('"end" is null, so "endNote" must say why (e.g. "not announced").'); }
            else if (!ZONED.test(ev.end || '') || isNaN(Date.parse(ev.end))) err('"end" must be a time with its time zone, or null with an "endNote".');
            else if (Date.parse(ev.end) <= Date.parse(ev.start)) err('"end" must be after "start".');
        }
        if (ev.timeUnknown !== undefined && typeof ev.timeUnknown !== 'boolean') err('"timeUnknown" must be true or false.');
        if (ev.timeUnknown === true && !isText(ev.timeNote)) err('"timeUnknown" is true, so "timeNote" must explain the assumed time.');

        // where it came from
        if (!DAY.test(ev.checked || '') || isNaN(Date.parse(ev.checked))) err('"checked" must be the date it was checked, e.g. "2026-12-15".');
        else if (Date.parse(ev.checked) > tomorrow) err('"checked" is in the future.');
        if (!Array.isArray(ev.sources) || !ev.sources.length || !ev.sources.every(isText)) err('"sources" must list at least one source.');
        if (ev.unconfirmed !== undefined && (!Array.isArray(ev.unconfirmed) || !ev.unconfirmed.every(isText))) err('"unconfirmed" must be a list of sentences.');
        if (Array.isArray(ev.sources) && ev.sources.length < 2 && !(Array.isArray(ev.unconfirmed) && ev.unconfirmed.length)) {
            err('only one source: say what is unconfirmed in "unconfirmed".');
        }

        // rewards
        if (ev.counter !== undefined && typeof ev.counter !== 'boolean') err('"counter" must be true or false.');
        if (ev.rewards !== undefined) {
            if (!Array.isArray(ev.rewards) || !ev.rewards.every(r => isObj(r) && isText(r.text) && Object.keys(r).every(k => ['at', 'text'].includes(k)))) err('"rewards" must be a list of { "text" } or { "at": number, "text" }.');
            else if (ev.counter && !ev.rewards.every((r, i, a) => typeof r.at === 'number' && r.at > 0 && (!i || r.at > a[i - 1].at))) err('with "counter", every reward needs an "at" number, going up.');
        } else if (ev.counter) err('"counter" needs "rewards".');

        // camos
        if (ev.camos !== undefined) {
            if (!Array.isArray(ev.camos)) err('"camos" must be a list.');
            else {
                const ids = new Set();
                ev.camos.forEach((c, i) => {
                    const cat = `camo ${i + 1}${c && c.id ? ` (${c.id})` : ''}`;
                    if (!isObj(c)) return err(`${cat} must be an object.`);
                    Object.keys(c).filter(k => !['id', 'name', 'group', 'challenge', 'note', 'auto'].includes(k)).forEach(k => err(`${cat}: unknown key "${k}".`));
                    if (!ID.test(c.id || '')) err(`${cat}: "id" must be lowercase words joined by dashes.`);
                    else if (ids.has(c.id)) err(`${cat}: the same camo id is used twice.`);
                    ids.add(c.id);
                    if (!isText(c.name)) err(`${cat}: "name" is missing.`);
                    if (c.auto !== undefined && c.auto !== 'all') err(`${cat}: "auto" can only be "all".`);
                    if (c.challenge !== undefined && (!isObj(c.challenge) || !Object.entries(c.challenge).every(([m, t]) => MODES.includes(m) && isText(t)))) err(`${cat}: "challenge" must be { "mp" / "dmz" / "wz": text }.`);
                });
                if (ev.camos.filter(c => c && c.auto).length > 1) err('only one camo can be "auto".');
            }
        }

        // tasks (trades and other things to tick)
        if (ev.tasks !== undefined) {
            if (!Array.isArray(ev.tasks)) err('"tasks" must be a list.');
            else {
                const ids = new Set();
                ev.tasks.forEach((t, i) => {
                    const tat = `task ${i + 1}${t && t.id ? ` (${t.id})` : ''}`;
                    if (!isObj(t)) return err(`${tat} must be an object.`);
                    Object.keys(t).filter(k => !['id', 'name', 'type', 'rarity', 'cost', 'note', 'auto'].includes(k)).forEach(k => err(`${tat}: unknown key "${k}".`));
                    if (!ID.test(t.id || '')) err(`${tat}: "id" must be lowercase words joined by dashes.`);
                    else if (ids.has(t.id)) err(`${tat}: the same task id is used twice.`);
                    ids.add(t.id);
                    if (!isText(t.name)) err(`${tat}: "name" is missing.`);
                    if (t.rarity !== undefined && !RARITIES.includes(t.rarity)) err(`${tat}: "rarity" must be one of ${RARITIES.join(', ')}.`);
                    if (t.auto !== undefined && t.auto !== 'all') err(`${tat}: "auto" can only be "all".`);
                    if (t.cost !== undefined && (!Array.isArray(t.cost) || !t.cost.every(c => Array.isArray(c) && (c.length === 2 || c.length === 3)
                        && isText(c[0]) && Number.isInteger(c[1]) && c[1] > 0 && (c.length === 2 || RARITIES.includes(c[2]))))) {
                        err(`${tat}: "cost" must be a list of ["material", amount] or ["material", amount, "rarity"].`);
                    }
                });
                if (ev.tasks.filter(t => t && t.auto).length > 1) err('only one task can be "auto".');
            }
        } else if (ev.tasksLabel !== undefined) err('"tasksLabel" without "tasks".');
        if (ev.tasksLabel !== undefined && !isText(ev.tasksLabel)) err('"tasksLabel" must be text.');
        if (ev.notes !== undefined && (!Array.isArray(ev.notes) || !ev.notes.every(isText))) err('"notes" must be a list of sentences.');

        // saved progress hangs on ids: replacing an event must keep its camo and task ids
        const keepIds = (old, label) => {
            if (!old) return;
            ['camos', 'tasks'].forEach((k) => {
                const now = new Set((Array.isArray(ev[k]) ? ev[k] : []).map(x => x && x.id));
                (old[k] || []).filter(x => !x.auto && !now.has(x.id)).forEach(x => err(`${label} has ${k === 'camos' ? 'camo' : 'task'} "${x.id}", which is gone: keep every id (saved ticks use them).`));
            });
            if (old.counter && !ev.counter) err(`${label} has a counter, which is gone (saved counts use it).`);
        };
        if (builtInById[ev.id]) {
            warnings.push(`${at}: replaces the built-in event "${ev.id}" in mw4-data.js.`);
            keepIds(builtInById[ev.id], 'the built-in event');
        }
        ev._keepIds = keepIds;
    });

    // compared with the version on main: nothing may vanish that people may have ticks on
    if (baseText) {
        const base = parseLiveFile(baseText);
        if (base.error) warnings.push(`The base file couldn't be read (${base.error}); skipped the id check.`);
        else {
            const nowById = Object.fromEntries(data.events.filter(isObj).map(e => [e.id, e]));
            (base.data.events || []).filter(isObj).forEach((old) => {
                const ev = nowById[old.id];
                if (ev && ev._keepIds) return ev._keepIds(old, `the version on main of "${old.id}"`);
                const ended = old.end && Date.parse(old.end) < today.getTime() - 30 * 86400000;
                if (!ended && !builtInById[old.id]) errors.push(`Event "${old.id}" was removed, but it hasn't been over for 30 days: keep it (people may have ticks on it).`);
            });
        }
    }
    data.events.forEach(e => { if (isObj(e)) delete e._keepIds; });
    return { errors, warnings, data };
}

module.exports = { checkLiveEvents, parseLiveFile, loadBuiltInEvents };

if (require.main === module) {
    const projectDir = path.resolve(__dirname, '..');
    const args = process.argv.slice(2);
    const b = args.indexOf('--base');
    const baseFile = b >= 0 ? args.splice(b, 2)[1] : null;
    const file = path.resolve(args[0] || path.join(projectDir, 'live-events', 'events.js'));
    const { errors, warnings, data } = checkLiveEvents(fs.readFileSync(file, 'utf8'), {
        builtIn: loadBuiltInEvents(projectDir),
        baseText: baseFile && fs.existsSync(baseFile) ? fs.readFileSync(baseFile, 'utf8') : null
    });
    warnings.forEach(w => console.log('  note  ' + w));
    errors.forEach(e => console.log('  ERROR ' + e));
    const count = data && Array.isArray(data.events) ? data.events.length : 0;
    console.log(errors.length ? `\n${errors.length} error(s): fix them before this goes in.` : `\nOK: ${count} live event(s), format 1.`);
    process.exit(errors.length ? 1 : 0);
}
