// WIP harness for building one game in isolation (no shared build needed).
// Usage: node scripts/wip.mjs <slug> [--check]
//   --check   validate content + view + assets and print budgets, don't launch Chrome.
// Without --check it renders the game inside the real page chrome, runs scripts/tests/<slug>.mjs
// (default export async ({ page, ok, shot, url, slug }) => {}), and reports console/page errors.
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright-core';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const slug = (process.argv[2] || '').trim();
const checkOnly = process.argv.includes('--check');
const CATS = ['number', 'word', 'board', 'card', 'typing', 'arcade', 'puzzle', 'racing', 'action', 'escape', 'dungeon', 'music', 'tycoon', 'strategy', 'sports', 'idle', 'trivia'];
const LIMIT = { raw: 56 * 1024, gz: 15 * 1024 };

if (!slug) {
  console.error('Usage: node scripts/wip.mjs <slug> [--check]');
  process.exit(2);
}

const errs = [];
const contentPath = join(root, 'src/content', `${slug}.mjs`);
const viewPath = join(root, 'src/views', `${slug}.mjs`);
const testPath = join(root, 'scripts/tests', `${slug}.mjs`);
if (!existsSync(contentPath)) errs.push(`missing src/content/${slug}.mjs`);
if (!existsSync(viewPath)) errs.push(`missing src/views/${slug}.mjs`);

let g = null;
let view = null;
if (!errs.length) {
  try {
    g = (await import(pathToFileURL(contentPath).href)).default;
  } catch (e) {
    errs.push('content import failed: ' + e.message);
  }
  try {
    view = (await import(pathToFileURL(viewPath).href)).default;
  } catch (e) {
    errs.push('view import failed: ' + e.message);
  }
}

let html = '';
if (g && view) {
  const need = ['slug', 'category', 'name', 'tagline', 'blurb', 'intro', 'howTo', 'tips', 'faq', 'controls', 'meta', 'js', 'css'];
  for (const k of need) if (g[k] === undefined || g[k] === null || g[k] === '') errs.push(`content.${k} is missing`);
  if (g.slug !== slug) errs.push(`content.slug "${g.slug}" must equal "${slug}"`);
  if (g.status !== 'live') errs.push('content.status must be "live"');
  if (!CATS.includes(g.category)) errs.push(`content.category must be one of: ${CATS.join(', ')}`);
  if (Array.isArray(g.howTo) && (g.howTo.length < 3 || g.howTo.length > 5)) errs.push('content.howTo should have 3–5 steps');
  if (Array.isArray(g.tips) && g.tips.length < 3) errs.push('content.tips should have at least 3 items');
  if (Array.isArray(g.faq) && g.faq.length < 3) errs.push('content.faq should have at least 3 Q&As');
  if (Array.isArray(g.faq) && g.faq.some((f) => !f || !f.q || !f.a)) errs.push('every faq item needs { q, a }');
  if (Array.isArray(g.controls) && (g.controls.length < 1 || g.controls.some((c) => !Array.isArray(c) || typeof c[0] !== 'string' || !Array.isArray(c[1])))) {
    errs.push('content.controls rows must be [label, [keys], optionalNote]');
  }
  if (!g.meta || !g.meta.players || !g.meta.time) errs.push('content.meta needs { players, time, offline }');
  if (typeof g.js !== 'string' || !g.js.startsWith('games/') || !g.js.endsWith('.js')) errs.push('content.js must look like "games/<slug>.js"');
  if (typeof g.css !== 'string' || !g.css.startsWith('games/') || !g.css.endsWith('.css')) errs.push('content.css must look like "games/<slug>.css"');
}

const assetInfo = [];
if (g) {
  for (const [key, dirName] of [['js', 'js'], ['css', 'css']]) {
    const rel = `assets/${dirName}/${g[key]}`;
    const file = join(root, rel);
    if (!existsSync(file)) {
      errs.push(`missing ${rel}`);
      continue;
    }
    const buf = readFileSync(file);
    assetInfo.push({ rel, raw: buf.length, gz: gzipSync(buf, { level: 9 }).length });
  }
  if (assetInfo.length === 2) {
    const raw = assetInfo.reduce((a, b) => a + b.raw, 0);
    const gz = assetInfo.reduce((a, b) => a + b.gz, 0);
    if (raw > LIMIT.raw) errs.push(`JS+CSS raw ${(raw / 1024).toFixed(1)} KB exceeds ${LIMIT.raw / 1024} KB`);
    if (gz > LIMIT.gz) errs.push(`JS+CSS gzip ${(gz / 1024).toFixed(1)} KB exceeds ${LIMIT.gz / 1024} KB`);
  }
  let markup = '';
  try {
    markup = view(g);
  } catch (e) {
    errs.push('view(g) threw: ' + e.message);
  }
  if (typeof markup !== 'string' || !markup.includes(`data-game="${slug}"`)) {
    errs.push(`view(g) must return HTML containing an element with data-game="${slug}"`);
  }
  if (typeof markup === 'string' && /<script/i.test(markup)) errs.push('view markup must not contain <script> tags (logic goes in assets/js)');

  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>WIP · ${esc(g.name)} · 1UP</title>
<link rel="icon" href="data:,">
<link rel="preload" href="/assets/fonts/geist.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/geist-mono.woff2" as="font" type="font/woff2" crossorigin>
<script>(function(){try{var t=JSON.parse(localStorage.getItem('1up:theme')||'null');if(t==='dark'||(t!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}})();</script>
<link rel="stylesheet" href="/assets/css/site.css">
<link rel="stylesheet" href="/assets/css/${g.css}">
</head>
<body class="page-game" data-page="game">
<a class="skip" href="#main">Skip to content</a>
<header class="hdr"><div class="container hdr__in"><a class="brand" href="/"><span class="brand__mark" aria-hidden="true">1UP</span><span class="brand__domain">wip · ${esc(g.name)}</span></a><div class="hdr__act"><button class="icon-btn" type="button" data-theme-toggle aria-label="Switch theme" aria-pressed="false"><span class="i-sun">☀</span><span class="i-moon">☾</span></button></div></div></header>
<main id="main">
<section class="play-head pig-${g.category}">
  <div class="container">
    <nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li class="crumbs__sep" aria-hidden="true">/</li><li><a href="/${g.category}/">${esc(g.category)}</a></li><li class="crumbs__sep" aria-hidden="true">/</li><li><span aria-current="page">${esc(g.name)}</span></li></ol></nav>
    <div class="play-head__row">
      <div class="play-head__titles"><p class="kicker"><i class="dot dot--pig"></i> ${esc(g.category)} shelf · WIP</p><h1 class="t-display play-head__title">${esc(g.name)}</h1><p class="play-head__tag">${esc(g.tagline)}</p></div>
      <div class="play-head__act"><button class="btn btn--secondary btn--sm" type="button" data-fav="${slug}" aria-pressed="false">Save</button><button class="btn btn--secondary btn--sm" type="button" data-fullscreen hidden>Fullscreen</button></div>
    </div>
    <ul class="play-meta"><li>${esc(g.meta.players)}</li><li>${esc(g.meta.time)}</li><li><i class="dot dot--accent"></i><span>Works offline</span></li></ul>
  </div>
</section>
<section class="play" aria-label="Play ${esc(g.name)}">
  <div class="container">
    <div class="play-grid">
      <div class="game__panel" data-game-panel>${markup}</div>
      <aside class="side" aria-label="How to play ${esc(g.name)}">
        <section class="panel"><h2 class="t-label panel__h">How to play</h2><ol class="steps">${g.howTo.map((s, i) => `<li><span class="t-num steps__n">${String(i + 1).padStart(2, '0')}</span><p>${esc(s)}</p></li>`).join('')}</ol></section>
        <section class="panel"><h2 class="t-label panel__h">Tips</h2><ul class="ticks">${g.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>
      </aside>
    </div>
  </div>
</section>
<section class="sec sec--rule"><div class="container about-game"><div><p class="kicker">WIP preview</p><h2 class="t-h2">${esc(g.tagline)}</h2></div><div class="about-game__copy"><p class="t-body">${esc(g.intro)}</p></div></div></section>
</main>
<footer class="ftr"><div class="container"><div class="ftr__base"><span>© 2026 1upgames.xyz</span><span class="t-label">wip harness · ${slug}</span></div></div></footer>
<div class="toasts" data-toasts role="status" aria-live="polite"></div>
<script defer src="/assets/js/site.js"></script>
<script defer src="/assets/js/${g.js}"></script>
</body>
</html>`;
}

console.log(`\nWIP ${slug}`);
for (const a of assetInfo) console.log(`  ${a.rel.padEnd(38)} ${(a.raw / 1024).toFixed(1)} KB raw · ${(a.gz / 1024).toFixed(1)} KB gz`);
if (assetInfo.length === 2) {
  const raw = assetInfo.reduce((a, b) => a + b.raw, 0);
  const gz = assetInfo.reduce((a, b) => a + b.gz, 0);
  console.log(`  ${'total JS+CSS'.padEnd(38)} ${(raw / 1024).toFixed(1)} KB raw · ${(gz / 1024).toFixed(1)} KB gz (limit ${LIMIT.raw / 1024} / ${LIMIT.gz / 1024})`);
}
console.log(`  test file: ${existsSync(testPath) ? 'scripts/tests/' + slug + '.mjs' : 'none yet (smoke check only)'}`);
if (errs.length) {
  console.error('\nProblems:');
  for (const e of errs) console.error('  - ' + e);
  process.exit(1);
}
if (checkOnly) {
  console.log('  content + view + assets OK');
  process.exit(0);
}

/* ---- serve harness ---------------------------------------------------------- */
const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
};
const assetsRoot = join(root, 'assets');
const server = createServer((req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (pathname === '/' || pathname === '/__wip__/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }
    if (pathname === '/sw.js') {
      res.writeHead(200, { 'content-type': 'text/javascript' });
      res.end('/* wip */');
      return;
    }
    if (pathname.startsWith('/assets/')) {
      const file = join(assetsRoot, normalize(pathname.slice('/assets/'.length)));
      if (file.startsWith(assetsRoot) && existsSync(file) && statSync(file).isFile()) {
        res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
        res.end(readFileSync(file));
        return;
      }
    }
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
  } catch {
    res.writeHead(500);
    res.end('error');
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}`;

const CHROME = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].find((p) => p && existsSync(p));
if (!CHROME) {
  console.error('No Chrome/Chromium found. Set CHROME_PATH.');
  server.close();
  process.exit(1);
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const context = await browser.newContext({ viewport: { width: 1360, height: 900 }, colorScheme: 'light', reducedMotion: 'no-preference' });
const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error') pageErrors.push(m.text());
});

let failures = 0;
const ok = (cond, label) => {
  if (!cond) failures++;
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${label}`);
};
const shotsDir = join(root, 'docs/screenshots/wip');
mkdirSync(shotsDir, { recursive: true });
const shot = async (name, fullPage = false) => {
  const p = join(shotsDir, `${slug}-${name}.png`);
  await page.screenshot({ path: p, fullPage });
  console.log(`  shot → docs/screenshots/wip/${slug}-${name}.png`);
};

console.log(`  serving ${url}`);
await page.goto(url + '/', { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);

if (existsSync(testPath)) {
  try {
    const mod = await import(pathToFileURL(testPath).href + '?t=' + Date.now());
    if (typeof mod.default === 'function') await mod.default({ page, ok, shot, url, slug });
    else console.log('  (test module has no default export function)');
  } catch (e) {
    failures++;
    console.error('  FAIL test module threw: ' + (e && e.stack ? e.stack : e));
  }
} else {
  const hasRoot = await page.locator(`[data-game="${slug}"]`).count();
  ok(hasRoot === 1, `root element [data-game="${slug}"] renders`);
  await shot('smoke');
}

if (pageErrors.length) {
  failures++;
  console.error('  FAIL console/page errors:');
  for (const e of pageErrors.slice(0, 8)) console.error('    · ' + e);
}
await browser.close();
server.close();
console.log(failures ? `\n${slug}: ${failures} failure(s).` : `\n${slug}: harness checks passed.`);
process.exit(failures ? 1 : 0);
