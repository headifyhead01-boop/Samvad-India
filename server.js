// Samvad India on this computer: refreshes the news every 10 minutes and serves the site.
const http = require('http');
const fs = require('fs');
const path = require('path');
const store = require('./store');

const PORT = process.env.PORT || 4750;
const HOST = process.env.HOST || '127.0.0.1';
const PUBLIC = path.join(__dirname, 'public');
const REFRESH = 10 * 60e3;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png' };

http.createServer(async (req, res) => {
  const send = (code, type, body) => {
    res.writeHead(code, { 'content-type': type, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
    res.end(body);
  };
  try {
    if (req.method !== 'GET') return send(405, 'text/plain', 'Method not allowed');
    const { pathname } = new URL(req.url, 'http://localhost');
    const api = pathname.match(/^\/api\/(?:latest|(\d{4}-\d\d-\d\d))\.json$/);
    if (api) {
      if (Date.now() - store.lastUpdate() > REFRESH) {
        const p = store.refresh();
        if (!store.lastUpdate()) await p; // nothing pulled yet this run: wait for the first news
      }
      const body = store.edition(api[1]);
      return body ? send(200, 'application/json; charset=utf-8', body) : send(404, 'application/json', '{"error":"No news saved for that day"}');
    }
    const file = path.join(PUBLIC, pathname === '/' ? 'index.html' : decodeURIComponent(pathname));
    if (!file.startsWith(PUBLIC + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return send(404, 'text/plain', 'Not found');
    send(200, TYPES[path.extname(file)] || 'application/octet-stream', fs.readFileSync(file));
  } catch (e) {
    console.error(e);
    if (!res.headersSent) send(500, 'text/plain', 'Something went wrong');
  }
}).listen(PORT, HOST, () => console.log(`Samvad India is on http://localhost:${PORT}`));

store.refresh().catch(console.error);
setInterval(() => store.refresh().catch(console.error), REFRESH);
