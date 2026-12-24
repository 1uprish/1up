// Tiny static server for dist/. Usage: node scripts/serve.mjs [port]
import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

export function startServer(port = 4173) {
  const server = createServer((req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      if (pathname.includes('..') || pathname.includes('\0')) throw new Error('bad path');
      if (pathname === '/api/presence') {
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
        res.end('{"ok":true,"playing":0}');
        return;
      }
      if (pathname === '/api/visit' || pathname === '/api/play' || pathname === '/api/pageview' || pathname === '/api/heat') {
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
        res.end(pathname === '/api/heat' && req.method === 'GET' ? '{"ok":true,"views":0,"totalClicks":0,"clicks":[],"scroll":[]}' : '{"ok":true}');
        return;
      }
      if (pathname === '/api/stats') {
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
        res.end('{"ok":true,"totalVisits":0,"todayVisits":0,"totalPlays":0,"games":[],"days":[]}');
        return;
      }
      let file = join(root, normalize(pathname));
      if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
      if (!existsSync(file)) {
        res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
        res.end(readFileSync(join(root, '404.html')));
        return;
      }
      res.writeHead(200, {
        'content-type': MIME[extname(file).toLowerCase()] || 'application/octet-stream',
        'cache-control': 'no-cache',
      });
      const stream = createReadStream(file);
      stream.on('error', () => { if (!res.writableEnded) res.end(); });
      stream.pipe(res);
    } catch {
      if (!res.headersSent) res.writeHead(400, { 'content-type': 'text/plain' });
      if (!res.writableEnded) res.end('Bad request');
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const p = server.address().port;
      resolve({ server, port: p, url: `http://127.0.0.1:${p}` });
    });
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const arg = process.argv[2];
  const { url } = await startServer(arg ? Number(arg) : 4173);
  console.log(`1UP running at ${url}`);
}
