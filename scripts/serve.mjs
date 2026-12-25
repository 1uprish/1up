// Tiny static server for dist/. Usage: node scripts/serve.mjs [port]
import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { onRequestGet as leaderboardBoard } from '../functions/api/leaderboard/index.js';
import { onRequestGet as leaderboardMeta } from '../functions/api/leaderboard/meta.js';
import { onRequestPost as leaderboardSubmit } from '../functions/api/leaderboard/submit.js';
import { onRequestPatch as leaderboardProfile } from '../functions/api/leaderboard/profile.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', 'dist');

/* Local D1-shaped adapter backed by in-memory SQLite so dev/tests exercise the
   real Pages Functions and the real leaderboard schema. */
function localLeaderboardDb() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(join(here, 'leaderboard.sql'), 'utf8'));
  return {
    prepare(sql) {
      const stmt = db.prepare(sql);
      let args = [];
      const api = {
        bind(...a) { args = a.map((v) => (v === undefined ? null : v)); return api; },
        async first(col) {
          const row = stmt.get(...args);
          if (!row) return null;
          return col ? row[col] : row;
        },
        async all() { return { results: stmt.all(...args) }; },
        async run() {
          const r = stmt.run(...args);
          const id = Number(r.lastInsertRowid) || 0;
          return { success: true, meta: { changes: Number(r.changes) || 0, last_row_id: id, lastRowid: id } };
        },
      };
      return api;
    },
  };
}

async function handleLeaderboardApi(req, res, pathname, db) {
  const result = {
    status: 404,
    body: JSON.stringify({ ok: false, error: 'not_found' }),
    headers: { 'content-type': 'application/json; charset=utf-8' },
  };
  const chunks = [];
  if (req.method !== 'GET' && req.method !== 'HEAD') for await (const c of req) chunks.push(c);
  const headers = {};
  for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) headers[k] = Array.isArray(v) ? v.join(', ') : v;
  const request = new Request('http://localhost' + req.url, {
    method: req.method,
    headers,
    body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks),
  });
  const env = { LEADERBOARD_DB: db };
  let response = null;
  if (pathname === '/api/leaderboard' && req.method === 'GET') response = await leaderboardBoard({ request, env });
  else if (pathname === '/api/leaderboard/meta' && req.method === 'GET') response = await leaderboardMeta({ request, env });
  else if (pathname === '/api/leaderboard/submit' && req.method === 'POST') response = await leaderboardSubmit({ request, env });
  else if (pathname === '/api/leaderboard/profile' && req.method === 'PATCH') response = await leaderboardProfile({ request, env });
  if (response) {
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
    return;
  }
  res.writeHead(404, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ ok: false, error: 'not_found' }));
}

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
  const leaderboardDb = localLeaderboardDb();
  const server = createServer((req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      if (pathname.includes('..') || pathname.includes('\0')) throw new Error('bad path');
      if (pathname.startsWith('/api/leaderboard')) {
        handleLeaderboardApi(req, res, pathname, leaderboardDb).catch(() => {
          if (!res.headersSent) res.writeHead(500, { 'content-type': 'application/json; charset=utf-8' });
          if (!res.writableEnded) res.end('{"ok":false,"error":"server_error"}');
        });
        return;
      }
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
