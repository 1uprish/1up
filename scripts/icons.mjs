// Generates raster brand assets (PWA icons, favicon PNG, OG card) with headless Chrome.
// Usage: node scripts/icons.mjs
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { SITE, LIVE_GAMES, CATEGORY_BY_SLUG, CATEGORIES } from '../src/site.config.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'assets/img');
mkdirSync(outDir, { recursive: true });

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
  process.exit(1);
}

const monoUrl = pathToFileURL(join(root, 'assets/fonts/geist-mono.woff2')).href;
const sansUrl = pathToFileURL(join(root, 'assets/fonts/geist.woff2')).href;

function fontFaces() {
  return `
  @font-face{font-family:'Geist Mono';src:url('${monoUrl}') format('woff2');font-weight:100 900;font-style:normal}
  @font-face{font-family:'Geist';src:url('${sansUrl}') format('woff2');font-weight:100 900;font-style:normal}`;
}

/* 1. App icons (full-bleed ink, orange tile, ink 1UP) --------------------------- */
function iconHtml(variant) {
  const isFav = variant === 'fav';
  const bg = isFav ? '#ff4d1a' : '#121211';
  const markBg = isFav ? 'transparent' : '#ff4d1a';
  const fg = '#121211';
  const markSize = isFav ? 100 : 62.5;
  const font = isFav ? 36 : 25;
  const radius = isFav ? 0 : 12.5;
  return `<!doctype html><html><head><style>${fontFaces()}
    html,body{margin:0;height:100%;background:${bg}}
    .tile{width:100vmin;height:100vmin;background:${bg};display:grid;place-items:center;overflow:hidden}
    .mark{width:${isFav ? 100 : markSize}vmin;height:${isFav ? 100 : markSize}vmin;border-radius:${isFav ? 20 : radius}vmin;background:${markBg};display:grid;place-items:center;color:${fg};font-family:'Geist Mono',ui-monospace,monospace;font-weight:800;font-size:${font}vmin;letter-spacing:-0.055em;line-height:1;box-sizing:border-box;padding-right:.055em}
  </style></head><body><div class="tile"><div class="mark">1UP</div></div></body></html>`;
}

/* 2. OG card 1200×630 ------------------------------------------------------------ */
function tile(v, cls) {
  return `<b class="t ${cls}">${v}</b>`;
}
function emptyTile() {
  return '<b class="t e"></b>';
}
const board = [
  tile(2, 'a2'), tile(4, 'a4'), tile(8, 'a8'), tile(16, 'a16'),
  tile(32, 'a32'), tile(64, 'a64'), tile(128, 'a128'), tile(256, 'a256'),
  emptyTile(), emptyTile(), tile(512, 'a512'), tile(1024, 'a1024'),
  emptyTile(), emptyTile(), emptyTile(), tile(2048, 'a2048'),
].join('');

const ogHtml = `<!doctype html><html><head><style>${fontFaces()}
  :root{
    --ink:#121211; --bg:#f2f1ec; --surface:#fbfaf6; --inset:#e8e6df; --accent:#ff4d1a;
    --t2:#e7e4dc; --t4:#dbd6ca; --t8:#cbc4b4; --t16:#b8ae9b; --t32:#9a8e78; --t64:#776b57; --t128:#5f5545; --t256:#494235; --t512:#2e2a24; --t1024:#121211; --t2048:#ff4d1a;
  }
  *{box-sizing:border-box}
  html,body{margin:0;width:1200px;height:630px;overflow:hidden}
  body{position:relative;background:var(--bg);color:var(--ink);font-family:'Geist',system-ui,sans-serif;
    background-image:linear-gradient(rgba(18,18,17,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(18,18,17,.05) 1px,transparent 1px);
    background-size:40px 40px}
  .top{position:absolute;left:64px;right:64px;top:44px;display:flex;justify-content:space-between;align-items:center}
  .brand{display:flex;align-items:center;gap:14px}
  .mark{font-family:'Geist Mono',monospace;font-weight:800;font-size:19px;letter-spacing:.02em;line-height:1;padding:9px 10px 8px;border:2px solid var(--ink);border-radius:6px}
  .domain{font-family:'Geist Mono',monospace;font-size:17px;color:#55534c;letter-spacing:.01em}
  .meta{font-family:'Geist Mono',monospace;font-size:14px;letter-spacing:.1em;text-transform:uppercase;color:#55534c}
  h1{position:absolute;left:60px;top:142px;margin:0;font-size:112px;font-weight:650;letter-spacing:-.048em;line-height:.94}
  h1 span{color:var(--accent)}
  p.sub{position:absolute;left:64px;top:386px;margin:0;width:620px;font-size:25px;line-height:1.42;color:#4a4841;letter-spacing:-.012em}
  .foot{position:absolute;left:64px;bottom:50px;font-family:'Geist Mono',monospace;font-size:14px;letter-spacing:.1em;text-transform:uppercase;color:#55534c;display:flex;gap:22px}
  .foot i{display:inline-block;width:7px;height:7px;background:var(--accent);margin-right:8px;vertical-align:1px}
  .panel{position:absolute;right:64px;top:142px;width:392px;height:392px;background:var(--surface);border:1px solid rgba(18,18,17,.14);border-radius:22px;
    background-image:linear-gradient(rgba(18,18,17,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(18,18,17,.05) 1px,transparent 1px),linear-gradient(var(--surface),var(--surface));
    background-size:24px 24px,24px 24px,auto;display:grid;place-items:center}
  .board{width:292px;display:grid;grid-template-columns:repeat(4,1fr);gap:9px}
  .t{display:grid;place-items:center;aspect-ratio:1;border-radius:10px;font-family:'Geist Mono',monospace;font-weight:700;font-size:24px;letter-spacing:-.045em;line-height:1;padding-top:2px}
  .e{background:rgba(18,18,17,.055)}
  .a2{background:var(--t2);color:var(--ink)} .a4{background:var(--t4);color:var(--ink)} .a8{background:var(--t8);color:var(--ink)} .a16{background:var(--t16);color:var(--ink)}
  .a32{background:var(--t32);color:var(--ink)} .a64{background:var(--t64);color:#f6f4ee} .a128{background:var(--t128);color:#f6f4ee} .a256{background:var(--t256);color:#f6f4ee}
  .a512{background:var(--t512);color:#f6f4ee} .a1024{background:var(--t1024);color:#f0eee7} .a2048{background:var(--t2048);color:var(--ink);font-weight:800}
  .strip{position:absolute;left:0;right:0;bottom:0;height:10px;background:var(--accent)}
  .tag{position:absolute;right:64px;top:96px;font-family:'Geist Mono',monospace;font-size:13px;letter-spacing:.1em;text-transform:uppercase;color:#55534c}
</style></head><body>
  <div class="top">
    <div class="brand"><span class="mark">1UP</span><span class="domain">${SITE.domain}</span></div>
    <div class="meta">${LIVE_GAMES.length} games · no install · offline</div>
  </div>
  <div class="tag">Shelf N · Live</div>
  <h1>Play anything.<br>Install nothing<span>.</span></h1>
  <p class="sub">2048, Daily Word, Wall Go, Solitaire and the rest of the classics, rebuilt to open in a blink and keep working with no Wi-Fi.</p>
  <div class="panel"><div class="board">${board}</div></div>
  <div class="foot"><span><i></i>No accounts</span><span><i></i>No trackers</span><span><i></i>Works offline</span></div>
  <div class="strip"></div>
</body></html>`;

/* 3. Per-game OG cards 1200×630 --------------------------------------------------- */
const PIG_HEX = { number: '#55702a', word: '#2f5c88', board: '#8a5f10', card: '#a13a26', typing: '#256a63', arcade: '#8a3a6a', puzzle: '#5d4b8c', racing: '#8a3a4a', action: '#8a3a2a', escape: '#3a5a4a', dungeon: '#5a3a6a', music: '#4a3a7a', tycoon: '#7a5a3a', strategy: '#3f5a6e', sports: '#566b1f', idle: '#6e4a52', trivia: '#2f6070' };
function escHtml(v) {
  return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function ogGameHtml(g) {
  const cat = CATEGORY_BY_SLUG[g.category];
  const pig = PIG_HEX[g.category] || '#121211';
  const len = g.name.length;
  const size = len <= 9 ? 132 : len <= 14 ? 108 : len <= 20 ? 88 : 72;
  return `<!doctype html><html><head><style>${fontFaces()}
    :root{--ink:#121211;--bg:#f2f1ec;--muted:#55534c;--accent:#ff4d1a;--pig:${pig}}
    *{box-sizing:border-box}
    html,body{margin:0;width:1200px;height:630px;overflow:hidden}
    body{position:relative;background:var(--bg);color:var(--ink);font-family:'Geist',system-ui,sans-serif;display:flex;flex-direction:column;padding:56px 64px 64px}
    .top{display:flex;justify-content:space-between;align-items:center}
    .brand{display:flex;align-items:center;gap:14px}
    .mark{font-family:'Geist Mono',monospace;font-weight:800;font-size:19px;letter-spacing:.02em;line-height:1;padding:9px 10px 8px;border:2px solid var(--ink);border-radius:6px}
    .domain{font-family:'Geist Mono',monospace;font-size:17px;color:var(--muted)}
    .meta{display:flex;align-items:center;gap:10px;font-family:'Geist Mono',monospace;font-size:14px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
    .meta i{width:8px;height:8px;border-radius:50%;background:var(--pig)}
    .body{flex:1;display:flex;flex-direction:column;justify-content:center;gap:18px;padding-top:10px}
    h1{margin:0;font-size:${size}px;font-weight:650;letter-spacing:-.045em;line-height:.96}
    p{margin:0;font-size:30px;line-height:1.3;color:#3f3d37;letter-spacing:-.015em;max-width:940px}
    .foot{display:flex;justify-content:space-between;align-items:center;font-family:'Geist Mono',monospace;font-size:14px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
    .foot span{display:inline-flex;align-items:center;gap:22px}
    .foot b{font-weight:500}
    .strip{position:absolute;left:0;right:0;bottom:0;height:10px;background:var(--accent)}
  </style></head><body>
    <div class="top">
      <div class="brand"><span class="mark">1UP</span><span class="domain">${SITE.domain}</span></div>
      <div class="meta"><i></i>${escHtml(cat.name)} · ${escHtml(g.code)}</div>
    </div>
    <div class="body"><h1>${escHtml(g.name)}</h1><p>${escHtml(g.tagline)}</p></div>
    <div class="foot"><span><b>Works offline</b><b>No sign-up</b><b>Free</b></span><span>${escHtml(g.code)} / ${LIVE_GAMES.length}</span></div>
    <div class="strip"></div>
  </body></html>`;
}

/* 4. Render --------------------------------------------------------------------- */
const browser = await chromium.launch({ executablePath: CHROME, headless: true });

async function shoot(html, w, h, outPath, transparent = false) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: outPath, omitBackground: transparent });
  await page.close();
  console.log('wrote', outPath.replace(root + '/', ''));
}

await shoot(iconHtml('app'), 512, 512, join(outDir, 'icon-512.png'));
await shoot(iconHtml('app'), 192, 192, join(outDir, 'icon-192.png'));
await shoot(iconHtml('app'), 512, 512, join(outDir, 'icon-maskable-512.png'));
await shoot(iconHtml('app'), 180, 180, join(outDir, 'apple-touch-icon.png'));
await shoot(iconHtml('fav'), 32, 32, join(outDir, 'favicon-32.png'));
await shoot(ogHtml, 1200, 630, join(outDir, 'og.png'));
const ogDir = join(outDir, 'og');
mkdirSync(ogDir, { recursive: true });
for (const g of LIVE_GAMES) await shoot(ogGameHtml(g), 1200, 630, join(ogDir, g.slug + '.png'));

await browser.close();
