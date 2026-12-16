// Serves the app on this computer only, at http://127.0.0.1:8123/ (no dependencies).
// usage (from the project folder): node tools/serve.js [port]
//
// For the Playwright MCP server in .mcp.json, which lets Claude open the app in a live
// browser: that server blocks file:// pages, so the app is opened through this instead.
// Read-only: it serves the files in this folder and nothing outside it, and only answers
// requests from this computer (127.0.0.1). Stop it with Ctrl+C.
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const port = Number(process.argv[2]) || 8123;
const types = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
    '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
    '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2'
};

const server = http.createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return; }
    let rel;
    try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); res.end(); return; }
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.resolve(root, '.' + rel);
    // nothing outside the project folder, and none of git's or the tests' installed files
    const inside = file === root || file.startsWith(root + path.sep);
    const hidden = /[\\/](\.git|\.claude|node_modules)([\\/]|$)/.test(file.slice(root.length));
    if (!inside || hidden) { res.writeHead(404); res.end('Not found'); return; }
    fs.stat(file, (err, st) => {
        if (err || !st.isFile()) { res.writeHead(404); res.end('Not found'); return; }
        res.writeHead(200, { 'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        if (req.method === 'HEAD') { res.end(); return; }
        fs.createReadStream(file).pipe(res);
    });
});
server.on('error', (e) => {
    if (e.code === 'EADDRINUSE') console.log(`Port ${port} is already in use: the app is probably already being served at http://127.0.0.1:${port}/`);
    else console.error(e.message);
    process.exit(1);
});
server.listen(port, '127.0.0.1', () => console.log(`MW4 Camo Tracker: http://127.0.0.1:${port}/  (Ctrl+C to stop)`));
