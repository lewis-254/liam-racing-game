// Tiny zero-dependency dev server.  `node tools/serve.mjs [port]`
// Serves /public at the root (exactly like the deployed site) and /dev for test pages that never ship.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { write } from './files.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = +(process.argv[2] || process.env.PORT || 4173);
const host = process.env.HOST || '127.0.0.1'; // this computer only. HOST=0.0.0.0 lets a phone on the same Wi-Fi in
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.wav': 'audio/wav',
};
try {
  write();
} catch (e) {
  console.warn('The file lists were not written:', e.message);
} // see files.mjs
http
  .createServer((req, res) => {
    let p;
    try {
      p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    } catch {
      res.writeHead(400).end();
      return;
    }
    const dev = p.startsWith('/dev/'),
      base = path.join(root, dev ? 'dev' : 'public');
    let f = path.normalize(path.join(base, dev ? p.slice(4) : p));
    if (f !== base && !f.startsWith(base + path.sep)) {
      res.writeHead(403).end();
      return;
    } // nothing outside the two folders, however the address is written
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) {
      if (!p.endsWith('/')) {
        res.writeHead(301, { Location: p + '/' }).end();
        return;
      }
      f = path.join(f, 'index.html');
    }
    fs.readFile(f, (err, data) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found: ' + p);
        return;
      }
      res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(data);
    });
  })
  .listen(port, host, () => console.log(`Turbo Dash running at http://localhost:${port}`));
