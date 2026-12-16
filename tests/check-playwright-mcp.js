// Checks the live-browser setup for Claude: the Playwright MCP server in .mcp.json, and
// tools/serve.js that serves the app to it. Not part of `npm test` (the first run downloads
// the server with npx, which needs the internet).
// usage (from the project folder): node tests/check-playwright-mcp.js
//
// It starts tools/serve.js, starts the MCP server exactly as .mcp.json says, talks to it the
// way Claude Code does (JSON-RPC over stdin/stdout), opens the app, reads the page and
// clicks a tab. It also checks that serve.js keeps to the project folder.
const { spawn } = require('child_process');
const http = require('http');
const path = require('path');
const fs = require('fs');

const root = path.resolve(__dirname, '..');
const PORT = 8123;
const cfg = JSON.parse(fs.readFileSync(path.join(root, '.mcp.json'), 'utf8')).mcpServers.playwright;

let pass = 0, fail = 0;
const check = (label, ok, detail = '') => {
    if (ok) { pass++; console.log('  PASS ' + label); }
    else { fail++; console.log('  FAIL ' + label + (detail ? '  -> ' + detail : '')); }
};
const get = (p, method = 'GET') => new Promise((resolve) => {
    const req = http.request({ host: '127.0.0.1', port: PORT, path: p, method }, (res) => {
        let body = '';
        res.on('data', d => { body += d; });
        res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'] || '', body }));
    });
    req.on('error', (e) => resolve({ status: 0, body: e.message }));
    req.end();
});
const wait = (ms) => new Promise(r => setTimeout(r, ms));

(async () => {
    console.log('\n1. tools/serve.js');
    const server = spawn(process.execPath, [path.join(root, 'tools', 'serve.js'), String(PORT)], { cwd: root });
    let up = false;
    for (let i = 0; i < 40 && !up; i++) { await wait(100); up = (await get('/')).status === 200; }
    const home = await get('/');
    check('Serves the app at http://127.0.0.1:8123/', home.status === 200 && /text\/html/.test(home.type) && /mw4-data\.js/.test(home.body));
    check('Serves the scripts and styles with the right types', /javascript/.test((await get('/script.js')).type) && /css/.test((await get('/styles.css')).type));
    check('Nothing outside the project folder (../ tricks)', (await get('/../../Windows/win.ini')).status === 404
        && (await get('/%2e%2e/%2e%2e/Windows/win.ini')).status === 404 && (await get('/..%5c..%5cWindows%5cwin.ini')).status === 404);
    check("Not git's or the tests' installed files", (await get('/.git/config')).status === 404 && (await get('/tests/node_modules/playwright-core/package.json')).status === 404);
    check('Read-only (no POST)', (await get('/', 'POST')).status === 405);

    console.log('\n2. The Playwright MCP server from .mcp.json');
    const mcp = spawn(cfg.command, cfg.args, { cwd: root, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    let buf = '';
    const waiting = new Map();
    mcp.stdout.on('data', (d) => {
        buf += d;
        let i;
        while ((i = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, i).trim();
            buf = buf.slice(i + 1);
            if (!line) continue;
            let msg;
            try { msg = JSON.parse(line); } catch { continue; }
            if (msg.id !== undefined && waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id); }
            else if (msg.method === 'roots/list' && msg.id !== undefined) {
                mcp.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result: { roots: [{ uri: 'file:///' + root.split(path.sep).join('/'), name: 'project' }] } }) + '\n');
            }
        }
    });
    let stderr = '';
    mcp.stderr.on('data', d => { stderr += d; });
    let nextId = 1;
    const rpc = (method, params, timeout = 180000) => new Promise((resolve) => {
        const id = nextId++;
        const t = setTimeout(() => { waiting.delete(id); resolve({ error: { message: `timeout on ${method}` } }); }, timeout);
        waiting.set(id, (m) => { clearTimeout(t); resolve(m); });
        mcp.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });
    const text = (r) => (r.result?.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n');

    const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: { roots: { listChanged: false } }, clientInfo: { name: 'mcp-check', version: '1.0' } });
    check('Starts and answers (version ' + (init.result?.serverInfo?.version || '?') + ')', Boolean(init.result?.serverInfo), init.error?.message || stderr.slice(0, 300));
    mcp.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    const tools = await rpc('tools/list', {});
    const names = (tools.result?.tools || []).map(t => t.name);
    check(`Offers its browser tools (${names.length})`, ['browser_navigate', 'browser_snapshot', 'browser_click', 'browser_take_screenshot'].every(n => names.includes(n)), names.join(', '));

    const nav = await rpc('tools/call', { name: 'browser_navigate', arguments: { url: `http://127.0.0.1:${PORT}/` } });
    const navText = text(nav);
    check('Opens the app in Edge (headless) through serve.js', !nav.result?.isError && /MW4 CAMO TRACKER|MW4 Camo Tracker/i.test(navText), (nav.error?.message || navText).slice(0, 300));
    const snap = text(await rpc('tools/call', { name: 'browser_snapshot', arguments: {} }));
    check('Reads the page (tabs and weapons are in the snapshot)', /CAMO TRACK/.test(snap) && /HAN 86/.test(snap));
    const ref = (snap.match(/button "MASTERY"[^\n]*\[ref=([^\]]+)\]/) || [])[1];
    const click = ref ? await rpc('tools/call', { name: 'browser_click', arguments: { element: 'MASTERY tab', target: ref } }) : null;
    const after = click ? text(click) + text(await rpc('tools/call', { name: 'browser_snapshot', arguments: {} })) : '';
    check('Clicks a tab (MASTERY) and sees the new page', Boolean(click) && !click.result?.isError && /heading "Mastery"/i.test(after) && /multiplayer/i.test(after),
        ref ? (JSON.stringify(click?.error || '') + after.slice(0, 400)) : 'no MASTERY button ref');
    const shot = await rpc('tools/call', { name: 'browser_take_screenshot', arguments: { filename: 'tests/output/playwright-mcp/check.png' } });
    check('Takes a screenshot (tests/output/playwright-mcp/check.png)', !shot.result?.isError && fs.existsSync(path.join(root, 'tests', 'output', 'playwright-mcp', 'check.png')),
        (text(shot) || JSON.stringify(shot.error || '')).slice(0, 300));
    const fileNav = await rpc('tools/call', { name: 'browser_navigate', arguments: { url: 'file:///' + path.join(root, 'index.html').split(path.sep).join('/') } });
    check('file:// pages stay blocked (why serve.js is needed)', Boolean(fileNav.result?.isError) || /not allowed|blocked/i.test(text(fileNav)), text(fileNav).slice(0, 200));

    await rpc('tools/call', { name: 'browser_close', arguments: {} }, 20000);
    mcp.stdin.end();
    mcp.kill();
    server.kill();
    console.log(`\n${pass} passed, ${fail} failed`);
    setTimeout(() => process.exit(fail ? 1 : 0), 500);
})().catch(e => { console.error(e); process.exit(2); });
