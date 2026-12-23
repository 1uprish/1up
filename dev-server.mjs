#!/usr/bin/env node
// Local dev server for 1UP (static site, no build step).
// Usage: node dev-server.mjs [port]   (default 8000)
// Differences from production:
//   - sends Cache-Control: no-store so edits show up on refresh
//   - serves a self-unregistering /sw.js so the offline cache never hides edits
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || process.env.PORT || 8000);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

// Dev-only service worker: nukes any previously cached 1up shell and unregisters itself.
const DEV_SW = `
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('1up-')).map((k) => caches.delete(k)));
    await self.registration.unregister();
  })());
});
`;

function send(res, status, headers, body) {
  res.writeHead(status, { 'Cache-Control': 'no-store', ...headers });
  res.end(body);
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return send(res, 405, { 'Content-Type': 'text/plain' }, 'Method Not Allowed');
  }

  let urlPath;
  try {
    urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    return send(res, 400, { 'Content-Type': 'text/plain' }, 'Bad Request');
  }

  if (urlPath === '/sw.js') {
    return send(res, 200, { 'Content-Type': 'text/javascript; charset=utf-8' }, DEV_SW);
  }

  // Resolve safely inside ROOT.
  const filePath = path.normalize(path.join(ROOT, urlPath));
  if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
    return send(res, 403, { 'Content-Type': 'text/plain' }, 'Forbidden');
  }

  fs.stat(filePath, (err, st) => {
    if (!err && st.isDirectory()) {
      // Redirect /dir -> /dir/ so relative links resolve like on production.
      if (!urlPath.endsWith('/')) {
        return send(res, 301, { Location: urlPath + '/' }, '');
      }
      return serveFile(path.join(filePath, 'index.html'));
    }
    if (err) return notFound();
    return serveFile(filePath);
  });

  function serveFile(fp) {
    fs.stat(fp, (err, st) => {
      if (err || !st.isFile()) return notFound();
      const type = MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream';
      res.writeHead(200, {
        'Content-Type': type,
        'Content-Length': st.size,
        'Cache-Control': 'no-store',
      });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(fp).pipe(res);
    });
  }

  function notFound() {
    const fp = path.join(ROOT, '404.html');
    fs.readFile(fp, (err, buf) => {
      if (err) return send(res, 404, { 'Content-Type': 'text/plain' }, 'Not Found');
      return send(res, 404, { 'Content-Type': MIME['.html'] }, buf);
    });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`1UP dev server running at http://localhost:${PORT}`);
});
