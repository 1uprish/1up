// Build 1UP into dist/: static HTML, sitemap, manifest, service worker, budget report.
// Usage: node scripts/build.mjs
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE, CATEGORIES, GAMES, LIVE_GAMES, PLANNED_GAMES } from '../src/site.config.mjs';
import {
  pageHome,
  pageCatalog,
  pageCategory,
  pageGame,
  pageScores,
  pageLeaderboard,
  pageAbout,
  pagePrivacy,
  pageStats,
  pageRandom,
  page404,
} from '../src/templates.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');

// Budgets (bytes). Keep in sync with docs/ui-contract.md §9.
const KB = 1024;
const BUDGET = {
  fonts: 60 * KB,
  sharedCss: { raw: 74 * KB, gz: 13.5 * KB },
  sharedJs: { raw: 37 * KB, gz: 10.5 * KB },
  gameAsset: { raw: 56 * KB, gz: 16 * KB },
  gameHtml: 56 * KB,
  dataFile: 240 * KB,
  searchData: 40 * KB,
  precache: 12 * 1024 * KB,
  corePrecache: { raw: 1600 * KB, gz: 340 * KB },
};

const gz = (buf) => gzipSync(buf, { level: 9 }).length;
const fmtKB = (n) => `${(n / 1024).toFixed(1)} KB`;

// Conservative CSS minifier (comments, redundant whitespace). Shipped CSS only; sources stay readable.
function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};,])\s*/g, '$1')
    .replace(/:\s+/g, ':')
    .replace(/;}/g, '}')
    .trim();
}

function write(rel, data) {
  const file = join(dist, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data);
}

function walk(dir, base = dir) {
  let out = [];
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) out = out.concat(walk(full, base));
    else out.push({ file: full, rel: relative(base, full).split('\\').join('/'), size: st.size });
  }
  return out;
}

function urlFor(rel) {
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return '/' + rel.slice(0, -'index.html'.length);
  return '/' + rel;
}

/* 1. Clean + copy static assets ------------------------------------------------ */
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync(join(root, 'assets'), join(dist, 'assets'), {
  recursive: true,
  filter: (src) => !src.endsWith('.DS_Store'),
});
for (const f of walk(join(dist, 'assets')).filter((x) => x.rel.endsWith('.css'))) {
  writeFileSync(f.file, minifyCss(readFileSync(f.file, 'utf8')));
}

/* 2. Pages ---------------------------------------------------------------------- */
const pages = [
  ['index.html', pageHome()],
  ['games/index.html', pageCatalog()],
  ...CATEGORIES.map((c) => [`${c.slug}/index.html`, pageCategory(c)]),
  ...LIVE_GAMES.map((g) => [`games/${g.slug}/index.html`, pageGame(g)]),
  ['scores/index.html', pageScores()],
  ['leaderboard/index.html', pageLeaderboard()],
  ['about/index.html', pageAbout()],
  ['privacy/index.html', pagePrivacy()],
  ['stats/index.html', pageStats()],
  ['random/index.html', pageRandom(LIVE_GAMES.map((g) => g.url))],
  ['404.html', page404()],
];
for (const [rel, html] of pages) write(rel, html);

/* 2b. Redirects for merged shelves and retired games ---------------------------- */
const redirectHtml = (to) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex">
<link rel="canonical" href="${SITE.url}${to}">
<meta http-equiv="refresh" content="0;url=${to}">
<title>Redirecting… · ${SITE.name}</title>
<script>location.replace(${JSON.stringify(to)});</script>
</head>
<body><p>This shelf moved. <a href="${to}">Continue</a>.</p></body>
</html>`;
const MERGED_SHELVES = {
  number: '/puzzle/',
  card: '/board/',
  typing: '/word/',
  action: '/arcade/',
  sports: '/racing/',
  trivia: '/strategy/',
  dungeon: '/games/',
  escape: '/games/',
  music: '/games/',
  tycoon: '/games/',
  idle: '/games/',
};
const RETIRED_GAMES = [
  'theme-park', 'coffee-shop', 'stock-trader', 'farm-tycoon', 'city-builder', 'idle-foundry', 'lemonade-stand',
  'drum-kit', 'key-tiles', 'rhythm-tap', 'beat-maker', 'melody-repeat', 'melody-quiz',
  'loot-keep', 'dungeon-crawl', 'deck-delve', 'dungeon-dash', 'boss-rush',
  'room-escape', 'hidden-object', 'maze-escape', 'laser-vault', 'logic-grid',
];
const redirects = [
  ...Object.entries(MERGED_SHELVES).map(([slug, to]) => [`${slug}/index.html`, to]),
  ...RETIRED_GAMES.map((slug) => [`games/${slug}/index.html`, '/games/']),
];
for (const [rel, to] of redirects) write(rel, redirectHtml(to));

/* 3. Search data ------------------------------------------------------------------ */
const gamesData = LIVE_GAMES.concat(PLANNED_GAMES).map((g) => ({
  slug: g.slug,
  name: g.name,
  cat: g.category,
  catName: g.categoryName,
  blurb: g.blurb,
  code: g.code,
  live: g.live,
  url: g.live ? g.url : null,
}));
write(
  'assets/js/games-data.js',
  `/* Generated by scripts/build.mjs */\nwindow.__UP_GAMES=${JSON.stringify(gamesData)};\n`,
);

/* 4. Manifest, robots, sitemap --------------------------------------------------- */
write(
  'manifest.webmanifest',
  JSON.stringify(
    {
      name: `${SITE.name} · ${SITE.tagline}`,
      short_name: SITE.name,
      description: SITE.description,
      id: '/',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      orientation: 'any',
      background_color: '#f2f1ec',
      theme_color: '#121211',
      icons: [
        { src: '/assets/img/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/assets/img/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: '/assets/img/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
      shortcuts: [
        ...LIVE_GAMES.slice(0, 3).map((g) => ({ name: `Play ${g.name}`, url: g.url })),
        { name: 'All games', url: '/games/' },
        { name: 'Random game', url: '/random/' },
      ],
      categories: ['games', 'entertainment'],
    },
    null,
    2,
  ) + '\n',
);

write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE.url}/sitemap.xml\n`);
write('_headers', readFileSync(join(root, 'src/headers.txt'), 'utf8'));
const INDEXNOW_KEY = readFileSync(join(root, 'src/indexnow-key.txt'), 'utf8').trim();
write(`${INDEXNOW_KEY}.txt`, `${INDEXNOW_KEY}\n`);

const srcDate = (files) => {
  let t = 0;
  for (const f of files) { try { t = Math.max(t, statSync(join(root, f)).mtimeMs); } catch {} }
  return new Date(t || Date.now()).toISOString().slice(0, 10);
};
const staticDate = srcDate(['src/templates.mjs', 'assets/js/site.js', 'assets/js/footer.js']);
const categoryDate = srcDate(['src/site.config.mjs', 'src/templates.mjs']);
const gameDate = (slug) => srcDate([
  `src/content/${slug}.mjs`, `src/views/${slug}.mjs`, `assets/js/games/${slug}.js`, `assets/css/games/${slug}.css`,
]);
const sitemapPaths = [
  { path: '/', priority: '1.0', freq: 'daily', lastmod: srcDate(['src/templates.mjs', 'assets/js/home.js', 'assets/css/site.css']) },
  { path: '/games/', priority: '0.9', freq: 'weekly', lastmod: staticDate },
  ...CATEGORIES.map((c) => ({ path: `/${c.slug}/`, priority: '0.8', freq: 'weekly', lastmod: categoryDate })),
  ...LIVE_GAMES.map((g) => ({ path: g.url, priority: '0.9', freq: 'weekly', lastmod: gameDate(g.slug) })),
  { path: '/scores/', priority: '0.5', freq: 'monthly', lastmod: staticDate },
  { path: '/leaderboard/', priority: '0.7', freq: 'daily', lastmod: staticDate },
  { path: '/stats/', priority: '0.4', freq: 'daily', lastmod: staticDate },
  { path: '/about/', priority: '0.3', freq: 'monthly', lastmod: staticDate },
  { path: '/privacy/', priority: '0.2', freq: 'yearly', lastmod: staticDate },
];
write(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapPaths
    .map((p) => `  <url><loc>${SITE.url}${p.path}</loc><lastmod>${p.lastmod}</lastmod><changefreq>${p.freq}</changefreq><priority>${p.priority}</priority></url>`)
    .join('\n')}\n</urlset>\n`,
);

/* 5. Service worker (generated from the actual dist contents) ------------------- */
const imageAssets = ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'og.png'];
const files0 = walk(dist);
const missingIcons = imageAssets.filter((f) => !existsSync(join(root, 'assets/img', f)));
if (missingIcons.length) console.warn(`! Missing images (run "npm run icons"): ${missingIcons.join(', ')}`);
/* First visit downloads only the shell + one starter game (about 200 KB gzipped).
   Every game you open is cached as you go; the footer button can save the whole shelf on demand. */
const skipUrls = new Set(['/404.html', '/_headers', '/assets/img/og.png']);
files0.forEach((f) => { if (f.rel.startsWith('assets/img/og/') || f.rel.startsWith('assets/img/games/')) skipUrls.add(urlFor(f.rel)); });
const allUrls = files0.map((f) => urlFor(f.rel)).filter((u) => !skipUrls.has(u));
const assetQ = '?v=' + SITE.version;
const coreWanted = [
  '/', '/games/', '/random/', ...CATEGORIES.map((c) => `/${c.slug}/`), '/scores/', '/about/', '/privacy/',
  '/manifest.webmanifest',
  '/assets/css/site.css' + assetQ, '/assets/css/scores.css' + assetQ, '/assets/js/site.js' + assetQ, '/assets/js/counts.js' + assetQ, '/assets/js/presence.js' + assetQ, '/assets/js/footer.js' + assetQ, '/assets/js/games-data.js' + assetQ, '/assets/js/home.js' + assetQ, '/assets/js/catalog.js' + assetQ,
  '/assets/fonts/geist.woff2', '/assets/fonts/geist-mono.woff2',
  '/assets/img/favicon.svg', '/assets/img/favicon-32.png', '/assets/img/apple-touch-icon.png', '/assets/img/icon-192.png',
  '/games/2048/', '/assets/css/result.css' + assetQ, '/assets/css/leaderboard.css' + assetQ, '/assets/css/timed-run.css' + assetQ, '/assets/css/games/2048.css' + assetQ, '/assets/js/result.js' + assetQ, '/assets/js/leaderboard.js' + assetQ, '/assets/js/timed-run.js' + assetQ, '/assets/js/challenge.js' + assetQ, '/assets/js/games/2048.js' + assetQ,
];
const allUrlSet = new Set(allUrls);
const coreSet = new Set(coreWanted.filter((u) => allUrlSet.has(u) || allUrlSet.has(u.split('?')[0])));
const core = coreWanted.filter((u) => coreSet.has(u));
const hash = createHash('sha1');
for (const f of files0) hash.update(f.rel).update(readFileSync(f.file));
const version = hash.digest('hex').slice(0, 10);

const sw = `/* Generated by scripts/build.mjs. Do not edit. */
const VERSION = '${version}';
const CACHE = '1up-' + VERSION;
/* Core shell, precached on install so the site and 2048 work offline right away. */
const CORE = ${JSON.stringify(core, null, 0)};
/* Every offline-capable URL. Others are cached on visit or by "Save all games for offline". */
const ALL = ${JSON.stringify(allUrls, null, 0)};

async function fetchFresh(u) {
  const res = await fetch(u, { credentials: 'same-origin', cache: 'no-cache' });
  return res && res.ok ? res : null;
}

/* Match exact URLs first. "Save all games" stores assets without ?v=, so an
   unversioned entry may stand in for a versioned request from this same build.
   A stored ?v= from another build is never a fallback: an older worker must
   not answer a fresh page's ?v= request with the previous release's JS/CSS. */
async function cacheMatch(req) {
  const c = await caches.open(CACHE);
  const exact = await c.match(req);
  if (exact) return exact;
  const reqUrl = new URL(req.url);
  const v = reqUrl.searchParams.get('v');
  if (v && v !== VERSION) return undefined;
  const keys = await c.keys();
  for (const k of keys) {
    const ku = new URL(k.url);
    if (ku.origin === reqUrl.origin && ku.pathname === reqUrl.pathname && !ku.search) return c.match(k);
  }
  return undefined;
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(CORE.map(async (u) => {
      try { const res = await fetchFresh(u); if (res) await c.put(u, res); } catch (err) {}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.indexOf('1up-') === 0 && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !/^https?:$/.test(url.protocol)) return;
  /* API responses (stats, heat, counters) must always come from the network, never the cache. */
  if (url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('/games/'))
        )
    );
    return;
  }

  e.respondWith(
    cacheMatch(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});

self.addEventListener('message', (e) => {
  const data = e.data || {};
  if (data.type === 'cache-urls' && Array.isArray(data.urls)) {
    e.waitUntil((async () => {
      const c = await caches.open(CACHE);
      await Promise.all(data.urls.map(async (u) => {
        try {
          if (await c.match(u)) return;
          const res = await fetch(u, { credentials: 'same-origin' });
          if (res && res.ok) await c.put(u, res);
        } catch (err) {}
      }));
    })());
  } else if (data.type === 'status') {
    e.waitUntil((async () => {
      const c = await caches.open(CACHE);
      let saved = 0;
      for (const u of ALL) { if (await c.match(u)) saved++; }
      const msg = { type: 'status', saved: saved, total: ALL.length };
      if (e.ports && e.ports[0]) e.ports[0].postMessage(msg);
      else if (e.source) e.source.postMessage(msg);
    })());
  } else if (data.type === 'save-all') {
    e.waitUntil((async () => {
      const c = await caches.open(CACHE);
      const queue = ALL.slice();
      const total = queue.length;
      let done = 0, failed = 0;
      const post = (type) => {
        if (e.source) e.source.postMessage({ type: type, done: done, total: total, failed: failed });
      };
      async function worker() {
        while (queue.length) {
          const u = queue.shift();
          try {
            if (!(await c.match(u))) {
              const res = await fetch(u, { credentials: 'same-origin' });
              if (res && res.ok) await c.put(u, res); else failed++;
            }
          } catch (err) { failed++; }
          done++;
          if (done % 4 === 0 || done === total) post('save-progress');
        }
      }
      post('save-progress');
      await Promise.all(Array.from({ length: 6 }, worker));
      post('save-done');
    })());
  }
});
`;
write('sw.js', sw);

/* 6. Budgets --------------------------------------------------------------------- */
const files = walk(dist);
const sizeOf = (rel) => {
  const f = files.find((x) => x.rel === rel);
  return f ? f.size : 0;
};
const gzOf = (rel) => {
  const f = files.find((x) => x.rel === rel);
  return f ? gz(readFileSync(f.file)) : 0;
};

const checks = [];
function check(label, actual, limit, detail) {
  checks.push({ label, actual, limit, detail, ok: actual <= limit });
}

const fontFiles = files.filter((f) => f.rel.startsWith('assets/fonts/') && f.rel.endsWith('.woff2'));
check('Fonts (2 woff2)', fontFiles.reduce((a, f) => a + f.size, 0), BUDGET.fonts, `${fontFiles.length} files`);
check('Shared CSS raw', sizeOf('assets/css/site.css'), BUDGET.sharedCss.raw, `gz ${fmtKB(gzOf('assets/css/site.css'))}`);
check('Shared CSS gzip', gzOf('assets/css/site.css'), BUDGET.sharedCss.gz);
check('Shared JS raw', sizeOf('assets/js/site.js'), BUDGET.sharedJs.raw, `gz ${fmtKB(gzOf('assets/js/site.js'))}`);
check('Shared JS gzip', gzOf('assets/js/site.js'), BUDGET.sharedJs.gz);
check('Search data raw', sizeOf('assets/js/games-data.js'), BUDGET.searchData, `gz ${fmtKB(gzOf('assets/js/games-data.js'))}`);

for (const g of LIVE_GAMES) {
  const js = `assets/js/${g.js}`, css = `assets/css/${g.css}`;
  const raw = sizeOf(js) + sizeOf(css), gzipped = gzOf(js) + gzOf(css);
  check(`${g.name} JS+CSS raw`, raw, BUDGET.gameAsset.raw, `JS ${fmtKB(sizeOf(js))} + CSS ${fmtKB(sizeOf(css))}`);
  check(`${g.name} JS+CSS gzip`, gzipped, BUDGET.gameAsset.gz);
}
for (const [rel] of pages) {
  if (rel.startsWith('games/') && rel !== 'games/index.html') check(`${rel} raw`, sizeOf(rel), BUDGET.gameHtml, `gz ${fmtKB(gzOf(rel))}`);
}
for (const f of files.filter((x) => x.rel.startsWith('assets/data/'))) check(`${f.rel} raw`, f.size, BUDGET.dataFile);

const precachedFiles = files.filter((f) => allUrls.includes(urlFor(f.rel)));
const totalPrecache = precachedFiles.reduce((a, f) => a + f.size, 0);
check(`${GAMES.length}-game offline total`, totalPrecache, BUDGET.precache, `${precachedFiles.length} files`);
const pageRel = (u) => { const p = u.split('?')[0].replace(/^\//, ''); return p === '' || p.endsWith('/') ? p + 'index.html' : p; };
const coreFileSet = new Set(core.map(pageRel));
const coreFiles = files.filter((f) => coreFileSet.has(f.rel));
const coreRaw = coreFiles.reduce((a, f) => a + f.size, 0);
const coreGz = coreFiles.reduce((a, f) => a + gzOf(f.rel), 0);
check('First-visit core precache raw', coreRaw, BUDGET.corePrecache.raw, `${coreFiles.length} files, gz ${fmtKB(coreGz)}`);
check('First-visit core precache gzip', coreGz, BUDGET.corePrecache.gz);

console.log('\n1UP build: dist/');
console.log('─'.repeat(64));
let failed = 0;
for (const c of checks) {
  if (!c.ok) failed++;
  const status = c.ok ? 'ok  ' : 'FAIL';
  console.log(
    `${status} ${c.label.padEnd(28)} ${fmtKB(c.actual).padStart(9)} / ${fmtKB(c.limit).padEnd(9)}${c.detail ? '  ' + c.detail : ''}`,
  );
}
console.log('─'.repeat(64));
console.log(`Offline ${allUrls.length} URLs (${core.length} core) · version ${version}`);
console.log(`Pages: ${pages.length} · Live games: ${LIVE_GAMES.length} · Planned: ${PLANNED_GAMES.length} · dist files: ${files.length}`);
if (failed) {
  console.error(`\n${failed} budget check(s) failed.`);
  process.exit(1);
}
