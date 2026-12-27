// Smoke tests + screenshots for 1UP. Uses local Chrome via playwright-core.
// Usage: node scripts/test.mjs
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { startServer } from './serve.mjs';
import { LIVE_GAMES, CATEGORIES } from '../src/site.config.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const shots = join(root, 'docs/screenshots');
mkdirSync(shots, { recursive: true });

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

let failures = 0;
const ok = (cond, label) => {
  if (!cond) failures++;
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${label}`);
};

const PAGES = ['/', '/games/', ...CATEGORIES.map((c) => '/' + c.slug + '/'), '/games/2048/', '/scores/', '/leaderboard/', '/about/', '/privacy/', '/stats/', '/random/', '/this-page-does-not-exist/'];

const { server, url } = await startServer(0);
const browser = await chromium.launch({ executablePath: CHROME, headless: true });

/* ------------------------------------------------------------------ */
/* 1. Every page: status, one h1, no overflow, no console errors       */
/* ------------------------------------------------------------------ */
async function auditPages(viewport, name) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));

  for (const path of PAGES) {
    errors.length = 0;
    const resp = await page.goto(url + path, { waitUntil: 'networkidle' });
    const status = resp ? resp.status() : 0;
    const expect = path === '/this-page-does-not-exist/' ? 404 : 200;
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const h1s = await page.locator('h1').count();
    const a11y = await page.evaluate(() => {
      const bad = [];
      const hidden = (el) => el.hidden || !!el.closest('[hidden], [aria-hidden="true"]');
      document.querySelectorAll('button').forEach((b) => {
        if (!hidden(b) && !(b.getAttribute('aria-label') || b.textContent.trim())) bad.push('button');
      });
      document.querySelectorAll('a').forEach((a) => {
        if (!hidden(a) && !(a.getAttribute('aria-label') || a.textContent.trim())) bad.push('a:' + a.getAttribute('href'));
      });
      const ids = new Set();
      document.querySelectorAll('[id]').forEach((el) => {
        if (ids.has(el.id)) bad.push('dup-id:' + el.id);
        ids.add(el.id);
      });
      return bad;
    });
    ok(status === expect, `${name} ${path} → ${status}`);
    ok(h1s === 1, `${name} ${path} → one h1 (${h1s})`);
    ok(overflow <= 0, `${name} ${path} → no horizontal overflow (${overflow}px)`);
    const realErrors = expect === 404 ? errors.filter((e) => !/Failed to load resource/i.test(e)) : errors;
    ok(realErrors.length === 0, `${name} ${path} → no console errors${realErrors.length ? ': ' + realErrors.slice(0, 2).join(' | ') : ''}`);
    ok(a11y.length === 0, `${name} ${path} → controls named, ids unique${a11y.length ? ': ' + a11y.slice(0, 3).join(', ') : ''}`);
  }
  await ctx.close();
}

await auditPages({ width: 1360, height: 900 }, 'desktop');
await auditPages({ width: 390, height: 844 }, 'mobile');

/* ------------------------------------------------------------------ */
/* 2. Desktop screenshots + interactions (light)                       */
/* ------------------------------------------------------------------ */
const desk = await browser.newContext({ viewport: { width: 1360, height: 900 }, colorScheme: 'light', reducedMotion: 'no-preference' });
const home = await desk.newPage();
const homeErrors = [];
home.on('pageerror', (e) => homeErrors.push(String(e)));

await home.goto(url + '/', { waitUntil: 'networkidle' });
await home.evaluate(() => document.fonts.ready);
await home.waitForTimeout(150);
await home.screenshot({ path: join(shots, 'home-light.png') });
await home.screenshot({ path: join(shots, 'home-light-full.png'), fullPage: true });

await home.goto(url + '/games/2048/', { waitUntil: 'networkidle' });
await home.evaluate(() => document.fonts.ready);
await home.waitForTimeout(150);
await home.screenshot({ path: join(shots, 'game-2048-light.png') });

// Board must be visible without scrolling on a 1280×800 laptop.
{
  const lap = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
  const lp = await lap.newPage();
  await lp.goto(url + '/games/2048/', { waitUntil: 'networkidle' });
  await lp.evaluate(() => document.fonts.ready);
  await lp.waitForTimeout(120);
  const box = await lp.locator('.b2048').boundingBox();
  ok(!!box && box.y + box.height <= 800, `1280×800 laptop: 2048 board fits above the fold (bottom at ${Math.round(box ? box.y + box.height : -1)}px of 800)`);
  await lp.screenshot({ path: join(shots, 'game-2048-laptop.png') });
  await lap.close();
}

// Local font check: Geist must be the rendered face.
const fontOk = await home.evaluate(async () => {
  await document.fonts.ready;
  return document.fonts.check('600 16px Geist') && document.fonts.check('500 12px "Geist Mono"');
});
ok(fontOk, 'self-hosted Geist + Geist Mono load');

// Palette
await home.goto(url + '/', { waitUntil: 'networkidle' });
await home.click('.hdr [data-search-open]');
ok(await home.locator('[data-palette]').evaluate((d) => d.open), 'palette opens from header search');
await home.waitForTimeout(280);
await home.screenshot({ path: join(shots, 'palette-open.png') });
const soonGame = await home.evaluate(() => {
  const gs = window.__UP_GAMES || [];
  return gs.find((g) => !g.live && gs.filter((o) => (o.name + ' ' + o.blurb + ' ' + o.catName + ' ' + o.slug).toLowerCase().includes(g.name.toLowerCase())).length === 1) || null;
});
if (soonGame) {
  await home.keyboard.type(soonGame.name);
  ok((await home.locator('.palette__row').count()) === 1, 'palette search “' + soonGame.name + '” → 1 result');
  ok((await home.locator('.palette__row.is-soon').count()) === 1, 'palette marks queued games as Soon');
  await home.keyboard.press('Enter');
  ok(home.url() === url + '/', 'Enter on a Soon game does nothing');
} else {
  console.log('ok   (all games live — skipping Soon palette checks)');
}
await home.locator('[data-palette-input]').fill('zzzz');
ok((await home.locator('.palette__empty').count()) === 1, 'palette empty state');
await home.keyboard.press('Escape');
ok(!(await home.locator('[data-palette]').evaluate((d) => d.open)), 'Escape closes palette');
await home.keyboard.press('Control+k');
ok(await home.locator('[data-palette]').evaluate((d) => d.open), 'Ctrl/⌘K opens palette');
await home.keyboard.type('2048');
await home.keyboard.press('Enter');
await home.waitForURL('**/games/2048/');
ok(home.url() === url + '/games/2048/', 'palette Enter on 2048 navigates to the game');

// Mobile nav
const mob = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'light' });
const mp = await mob.newPage();
await mp.goto(url + '/', { waitUntil: 'networkidle' });
await mp.evaluate(() => document.fonts.ready);
await mp.waitForTimeout(120);
await mp.screenshot({ path: join(shots, 'home-mobile.png') });
await mp.screenshot({ path: join(shots, 'home-mobile-full.png'), fullPage: true });
await mp.click('[data-menu-toggle]');
ok(!(await mp.locator('[data-mobile-nav]').getAttribute('hidden') !== null), 'mobile menu opens');
await mp.screenshot({ path: join(shots, 'mobile-menu.png') });
await mp.click('[data-mobile-nav] a[href="/games/"]');
await mp.waitForURL('**/games/');
ok(mp.url() === url + '/games/', 'mobile menu link navigates and closes');
await mp.screenshot({ path: join(shots, 'catalog-mobile.png') });
await mp.screenshot({ path: join(shots, 'catalog-mobile-full.png'), fullPage: true });

// Mobile menu: toggle reachable, close paths, short/landscape and narrow screens
const menuState = () => mp.evaluate(() => ({
  hidden: document.querySelector('[data-mobile-nav]').hidden,
  expanded: document.querySelector('[data-menu-toggle]').getAttribute('aria-expanded'),
  label: document.querySelector('[data-menu-toggle]').getAttribute('aria-label'),
  focused: !!(document.activeElement && document.activeElement.matches('[data-menu-toggle]')),
}));
await mp.goto(url + '/', { waitUntil: 'networkidle' });
ok(await mp.evaluate(() => { const n = document.querySelector('[data-mobile-nav]'); return getComputedStyle(n).position === 'fixed' && !n.closest('.hdr'); }), 'mobile menu is a fixed root-level sheet (not inside the sticky header)');
await mp.locator('[data-menu-toggle]').tap();
let ms = await menuState();
ok(!ms.hidden && ms.expanded === 'true' && ms.label === 'Close menu', 'mobile menu button announces its open state');
await mp.locator('[data-menu-toggle]').tap();
ms = await menuState();
ok(ms.hidden && ms.expanded === 'false' && ms.label === 'Open menu', 'tapping the menu button again closes the menu');
await mp.locator('[data-menu-toggle]').tap();
// iOS WebKit ghost clicks: a synthetic click on <html> or an un-pressed click on the button must not shut the sheet
await mp.evaluate(() => {
  document.documentElement.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
  document.querySelector('[data-menu-toggle]').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
});
ms = await menuState();
ok(!ms.hidden && ms.expanded === 'true', 'iOS ghost clicks on the page or the button do not close the open menu');
await mp.keyboard.press('Escape');
ms = await menuState();
ok(ms.hidden && ms.expanded === 'false' && ms.focused, 'Escape closes the mobile menu and returns focus to the menu button');
await mp.keyboard.press('Enter');
ms = await menuState();
ok(!ms.hidden && ms.expanded === 'true', 'keyboard activation (click without a pointer press) opens the menu');
await mp.keyboard.press('Escape');
await mp.locator('[data-menu-toggle]').tap();
await mp.touchscreen.tap(6, 620);
ms = await menuState();
ok(ms.hidden && mp.url() === url + '/', 'pressing outside the header closes the mobile menu');
await mp.locator('[data-menu-toggle]').tap();
await mp.locator('[data-search-open]').tap();
await mp.waitForTimeout(150);
ok(await mp.locator('[data-palette]').evaluate((d) => d.open) && await mp.locator('[data-mobile-nav]').isHidden(), 'opening search closes the mobile menu');
await mp.keyboard.press('Escape');
await mp.locator('[data-menu-toggle]').tap();
await mp.setViewportSize({ width: 1200, height: 800 });
await mp.waitForTimeout(150);
ms = await menuState();
ok(ms.hidden && ms.expanded === 'false', 'resizing into the desktop header closes the mobile menu and resets aria-expanded');
await mp.setViewportSize({ width: 390, height: 844 });

// Short/landscape phone: menu stays on screen and scrolls to its last link
const land = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'light', reducedMotion: 'reduce' });
const lp = await land.newPage();
await lp.goto(url + '/', { waitUntil: 'networkidle' });
const landBtn = await lp.evaluate(() => { const r = document.querySelector('[data-menu-toggle]').getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, vw: innerWidth }; });
ok(landBtn.left >= 0 && landBtn.right <= landBtn.vw && landBtn.top >= 0, '844×390 landscape phone keeps the menu button on screen');
await lp.locator('[data-menu-toggle]').tap();
await lp.waitForTimeout(100);
const landMenu = await lp.evaluate(() => {
  const n = document.querySelector('[data-mobile-nav]'); const r = n.getBoundingClientRect(); const s = getComputedStyle(n);
  return { hidden: n.hidden, bottom: r.bottom, vh: innerHeight, overflowY: s.overflowY, scrollable: n.scrollHeight > n.clientHeight };
});
ok(!landMenu.hidden && landMenu.bottom <= landMenu.vh + 1 && landMenu.overflowY === 'auto' && landMenu.scrollable, 'landscape menu fits the viewport and scrolls');
await lp.screenshot({ path: join(shots, 'mobile-menu-landscape.png') });
await lp.locator('[data-mobile-nav] a[href="/scores/"]').tap();
await lp.waitForURL('**/scores/');
ok(lp.url() === url + '/scores/', 'last link in the landscape menu is reachable and navigates');
await land.close();

const big = await browser.newContext({ viewport: { width: 932, height: 430 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
const bp = await big.newPage();
await bp.goto(url + '/', { waitUntil: 'networkidle' });
const bigHdr = await bp.evaluate(() => ({ menu: getComputedStyle(document.querySelector('[data-menu-toggle]')).display, nav: getComputedStyle(document.querySelector('.nav')).display }));
ok(bigHdr.menu !== 'none' && bigHdr.nav === 'none', '932px landscape phone keeps the menu button (desktop nav starts at 940px)');
await big.close();

const narrow = await browser.newContext({ viewport: { width: 280, height: 653 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const np = await narrow.newPage();
await np.goto(url + '/', { waitUntil: 'networkidle' });
const nar = await np.evaluate(() => { const r = document.querySelector('[data-menu-toggle]').getBoundingClientRect(); return { sw: document.documentElement.scrollWidth, iw: innerWidth, left: r.left, right: r.right }; });
ok(nar.sw <= nar.iw && nar.left >= 0 && nar.right <= nar.iw, '280px narrow phone: no horizontal overflow and the menu button is on screen');
await np.locator('[data-menu-toggle]').tap();
await np.waitForTimeout(100);
ok(await np.locator('[data-mobile-nav]').isVisible(), '280px narrow phone: menu opens');
await narrow.close();

// Touch controls audit: every page + live game at phone width with a coarse pointer.
// Toolbar buttons, tabs, selects, chips and header controls keep a ≥40px hit area
// (44px by CSS, 2px bleed counts). Board cells and letter keys are grid-sized and exempt.
{
  const tc = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, colorScheme: 'light', reducedMotion: 'reduce', serviceWorkers: 'block' });
  const tp = await tc.newPage();
  const exempt = '[role="gridcell"], .mj-tile, .ms-cell, .bs-cell, .go-pt, .ot-cell, .chk-sq, .dab-edge, .ll-edge, .bg-pt, .bg-barz, .bg-tray, .rm-card, .tp-card, .gsu__c, .gki__c, .wdl-key, .qdl-key, .sc-info, .stats-bars__col';
  const small = [], over = [], stuck = [];
  let checked = 0;
  const paths = [...new Set([...PAGES.filter((p) => p !== '/random/' && p !== '/this-page-does-not-exist/'), ...LIVE_GAMES.map((g) => g.url)])];
  for (const path of paths) {
    let loaded = false;
    for (let attempt = 0; attempt < 2 && !loaded; attempt++) {
      try { await tp.goto(url + path, { waitUntil: 'domcontentloaded', timeout: 20000 }); loaded = true; }
      catch (e) { /* retry once: 100+ back-to-back navigations can stall a dev-server socket */ }
    }
    if (!loaded) { stuck.push(path); continue; }
    await tp.waitForTimeout(35);
    const res = await tp.evaluate((exemptSel) => {
      const out = []; let n = 0;
      const vis = (el) => { const s = getComputedStyle(el), r = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && parseFloat(s.opacity || 1) > 0 && r.width > 1 && r.height > 1 && !el.closest('[hidden]') && !el.closest('dialog:not([open])'); };
      for (const el of document.querySelectorAll('button, select, input:not([type="hidden"]), textarea, a.btn, a.icon-btn, a.chip, a.game-pill')) {
        if (!vis(el) || el.matches(exemptSel) || el.closest(exemptSel) || el.closest('.skip')) continue;
        n++;
        let bleed = 0; const af = getComputedStyle(el, '::after');
        if (af.content && af.content !== 'none') { const inset = Math.min(parseFloat(af.top) || 0, parseFloat(af.left) || 0); if (inset < 0) bleed = -inset; }
        const r = el.getBoundingClientRect();
        const w = r.width + bleed * 2, h = r.height + bleed * 2;
        if (w < 40 || h < 40) out.push(`${(el.getAttribute('aria-label') || el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 24)} ${Math.round(w)}×${Math.round(h)}`);
      }
      return { n, out, overflow: document.documentElement.scrollWidth - innerWidth };
    }, exempt);
    checked += res.n;
    for (const x of res.out) small.push(path + ' ' + x);
    if (res.overflow > 0) over.push(`${path} +${res.overflow}px`);
  }
  ok(checked > 1500, `touch audit visited every page and game (${checked} controls checked)`);
  ok(small.length === 0, `touch targets: every toolbar control is ≥40px${small.length ? ' → ' + small.slice(0, 8).join(' | ') : ''}`);
  ok(over.length === 0, `touch layouts: no horizontal overflow with coarse-pointer controls${over.length ? ' → ' + over.slice(0, 8).join(' | ') : ''}`);
  ok(stuck.length === 0, `touch audit loaded every page${stuck.length ? ' → stuck on ' + stuck.slice(0, 6).join(', ') : ''}`);
  await tc.close();
}

/* ------------------------------------------------------------------ */
/* 3. Catalog sort and cards                                            */
/* ------------------------------------------------------------------ */
await home.goto(url + '/games/', { waitUntil: 'networkidle' });
await home.screenshot({ path: join(shots, 'catalog-light.png') });
await home.screenshot({ path: join(shots, 'catalog-light-full.png'), fullPage: true });
ok((await home.locator('[data-game-card]:visible').count()) === LIVE_GAMES.length, `catalog shows ${LIVE_GAMES.length} cards`);
ok((await home.locator('[data-catalog-sort]').count()) === 1, 'catalog has a sort control');
await home.selectOption('[data-catalog-sort]', 'az');
const azNames = await home.locator('[data-game-card]:visible .gcard__title').allTextContents();
const azSorted = [...azNames].sort((a, b) => a.localeCompare(b));
ok(azNames.length === LIVE_GAMES.length && azNames.every((n, i) => n === azSorted[i]), 'sort A to Z orders every catalog card by name');
await home.selectOption('[data-catalog-sort]', 'short');
const firstShort = await home.locator('[data-game-card]:visible').first().getAttribute('data-tmin');
const minT = Math.min(...LIVE_GAMES.map((g) => {
  const t = String(g.meta.time || '');
  const m = t.match(/(\d+)\D+(\d+)/) || t.match(/(\d+)/);
  return m ? (/sec/i.test(t) ? Math.round(Number(m[1]) / 60 * 100) / 100 : Number(m[1])) : 0;
}));
ok(Number(firstShort) === minT, 'sort Shortest puts a quick game first');
await home.selectOption('[data-catalog-sort]', 'default');

// Category page
await home.goto(url + '/puzzle/', { waitUntil: 'networkidle' });
await home.screenshot({ path: join(shots, 'shelf-puzzle.png'), fullPage: true });

/* ------------------------------------------------------------------ */
/* 4. 2048 gameplay                                                    */
/* ------------------------------------------------------------------ */
await home.goto(url + '/games/2048/', { waitUntil: 'networkidle' });
await home.evaluate(() => { try { localStorage.removeItem('1up:v1:2048:state'); localStorage.removeItem('1up:v1:2048:best'); } catch (e) {} });
await home.reload({ waitUntil: 'networkidle' });
await home.evaluate(() => document.fonts.ready);

const tileValues = () => home.locator('.tile').allTextContents();
const readScore = async () => Number((await home.locator('[data-score]').textContent()).replace(/[^\d]/g, '') || 0);

ok((await tileValues()).length === 2, 'new game starts with 2 tiles');
ok(await home.locator('[data-undo]').isDisabled(), 'undo disabled at start');

// Natural moves
const seq = ['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'];
for (let round = 0; round < 3; round++) {
  for (const k of seq) {
    await home.keyboard.press(k);
    await home.waitForTimeout(135);
  }
}
const scoreAfter = await readScore();
ok(scoreAfter > 0, `score rises after moves (${scoreAfter})`);
await home.screenshot({ path: join(shots, 'game-2048-midgame.png') });

// Keyboard arrow keys must not scroll the page
const scrollY = await home.evaluate(() => window.scrollY);
ok(scrollY === 0, 'arrow keys do not scroll the page at top');

// Best score persisted
const saved = await home.evaluate(() => ({
  best: JSON.parse(localStorage.getItem('1up:v1:2048:best') || '0'),
  state: JSON.parse(localStorage.getItem('1up:v1:2048:state') || 'null'),
  recent: JSON.parse(localStorage.getItem('1up:recent') || '[]'),
}));
ok(saved.best === scoreAfter, `best saved to localStorage (${saved.best})`);
ok(saved.state && saved.state.score === scoreAfter, 'board state saved to localStorage');
ok(saved.recent[0] === '2048', '2048 recorded in recently played');
ok(Number((await home.locator('[data-best]').textContent()).replace(/[^\d]/g, '')) === scoreAfter, 'best shown in HUD');

// Reload restores the board
const beforeReload = (await tileValues()).sort().join(',');
await home.reload({ waitUntil: 'networkidle' });
ok((await tileValues()).sort().join(',') === beforeReload && (await readScore()) === scoreAfter, 'reload restores board + score');

// Undo
await home.keyboard.press('n'); // no-op, N is not bound
await home.keyboard.press('ArrowLeft');
await home.waitForTimeout(150);
const afterMoveTiles = (await tileValues()).length;
await home.keyboard.press('u');
await home.waitForTimeout(120);
ok((await tileValues()).sort().join(',') === beforeReload && (await readScore()) === scoreAfter, 'undo restores previous position');
ok(afterMoveTiles >= 2, 'move spawned/kept tiles before undo');

// Swipe (pointer events)
await home.locator('.b2048').scrollIntoViewIfNeeded();
const box = await home.locator('.b2048').boundingBox();
const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
const preSwipe = (await tileValues()).sort().join(',');
await home.mouse.move(cx, cy);
await home.mouse.down();
await home.mouse.move(cx - 90, cy + 4, { steps: 4 });
await home.mouse.up();
await home.waitForTimeout(160);
let swipeMoved = (await tileValues()).sort().join(',') !== preSwipe || (await readScore()) > scoreAfter;
if (!swipeMoved) {
  const pre2 = (await tileValues()).sort().join(',');
  await home.mouse.move(cx, cy);
  await home.mouse.down();
  await home.mouse.move(cx + 90, cy + 4, { steps: 4 });
  await home.mouse.up();
  await home.waitForTimeout(160);
  swipeMoved = (await tileValues()).sort().join(',') !== pre2;
}
ok(swipeMoved, 'pointer swipe makes a move');

// Deterministic merge rules via crafted boards
async function crafted(cells, score) {
  await home.evaluate(({ cells, score }) => {
    localStorage.setItem('1up:v1:2048:state', JSON.stringify({ cells, score, won: false, keepGoing: false, over: false }));
  }, { cells, score });
  await home.reload({ waitUntil: 'networkidle' });
}
async function mergeCase(label, cells, key, expect, gain) {
  await crafted(cells, 0);
  await home.keyboard.press(key);
  await home.waitForTimeout(180);
  const vals = (await tileValues()).map(Number);
  const have = {};
  vals.forEach((v) => { have[v] = (have[v] || 0) + 1; });
  const need = {};
  expect.forEach((v) => { need[v] = (need[v] || 0) + 1; });
  const subset = Object.keys(need).every((v) => (have[v] || 0) >= need[v]);
  const sc = await readScore();
  ok(subset && sc === gain && vals.length === expect.length + 1, `${label} → score ${sc}, tiles [${vals.join(', ')}]`);
}
const row = (r) => [r, [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
await mergeCase('[2,2,4,0] ← merges once, no chain', row([2, 2, 4, 0]), 'ArrowLeft', [4, 4], 4);
await mergeCase('[2,2,2,2] ← → [4,4]', row([2, 2, 2, 2]), 'ArrowLeft', [4, 4], 8);
await mergeCase('[0,2,0,2] → → [4]', row([0, 2, 0, 2]), 'ArrowRight', [4], 4);
await mergeCase('[4,4,8,8] ← → [8,16]', row([4, 4, 8, 8]), 'ArrowLeft', [8, 16], 24);
await mergeCase('column [4,4,4,4] ↑ → [8,8]', [[4, 0, 0, 0], [4, 0, 0, 0], [4, 0, 0, 0], [4, 0, 0, 0]], 'ArrowUp', [8, 8], 16);
await crafted(row([2, 4, 8, 16]), 64);
await home.keyboard.press('ArrowLeft');
await home.waitForTimeout(180);
ok((await tileValues()).length === 4 && (await readScore()) === 64, 'invalid move does nothing (no spawn, no score)');
await home.keyboard.press('w');
await home.waitForTimeout(180);
ok((await tileValues()).length === 4 && (await readScore()) === 64, 'WASD keys work and blocked move does nothing');

// Win overlay via crafted state
await home.evaluate(() => {
  localStorage.setItem('1up:v1:2048:state', JSON.stringify({
    cells: [[1024, 1024, 2, 4], [8, 16, 32, 64], [0, 0, 0, 0], [0, 0, 0, 0]],
    score: 500, won: false, keepGoing: false, over: false,
  }));
  localStorage.setItem('1up:v1:2048:best', '500');
});
await home.reload({ waitUntil: 'networkidle' });
await home.keyboard.press('ArrowLeft');
await home.waitForTimeout(450);
ok(await home.locator('.result__title').isVisible(), 'win overlay appears at 2048');
ok((await home.locator('.result__title').textContent()).includes('2048'), 'win overlay title mentions 2048');
await home.screenshot({ path: join(shots, 'game-2048-win.png') });
await home.keyboard.press('ArrowRight'); // blocked while overlay is open
{
  const panelBox = await home.locator('.game__panel').boundingBox();
  await home.mouse.click(panelBox.x + 8, panelBox.y + 8);
}
await home.waitForTimeout(200);
ok((await home.locator('.result').count()) === 0, 'tapping the game closes the result and shows the board');
await home.keyboard.press('ArrowRight');
await home.waitForTimeout(150);
ok((await home.locator('.tile', { hasText: '2048' }).count()) >= 1, 'board still plays after closing the result');

// Lose overlay via crafted full board (move into a dead board opens it)
await home.evaluate(() => {
  localStorage.setItem('1up:v1:2048:state', JSON.stringify({
    cells: [[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 4]],
    score: 1234, won: true, keepGoing: true, over: false,
  }));
});
await home.reload({ waitUntil: 'networkidle' });
await home.evaluate(() => { Math.random = () => 0; });
await home.keyboard.press('ArrowLeft');
await home.waitForTimeout(450);
ok(await home.locator('.result__title').isVisible(), 'lose overlay appears for a finished board');
await home.screenshot({ path: join(shots, 'game-2048-lose.png') });
await home.click('.result .btn--primary'); // Try again
await home.waitForTimeout(250);
ok((await home.locator('.result').count()) === 0 && (await readScore()) === 0 && (await tileValues()).length === 2, 'Try again starts a fresh game');

// A finished saved board reloads into a fresh game; an in-progress board resumes.
await home.evaluate(() => {
  localStorage.setItem('1up:v1:2048:state', JSON.stringify({
    cells: [[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]],
    score: 1234, won: true, keepGoing: true, over: true,
  }));
});
await home.reload({ waitUntil: 'networkidle' });
await home.waitForTimeout(200);
ok((await home.locator('.result').count()) === 0 && (await readScore()) === 0 && (await tileValues()).length === 2, 'finished 2048 reloads fresh instead of reopening the old result');
await home.keyboard.press('ArrowLeft'); await home.waitForTimeout(140);
const midAfterFresh = await home.evaluate(() => localStorage.getItem('1up:v1:2048:state'));
await home.reload({ waitUntil: 'networkidle' }); await home.waitForTimeout(160);
ok((await home.evaluate(() => localStorage.getItem('1up:v1:2048:state'))) === midAfterFresh && (await home.locator('.result').count()) === 0, 'unfinished 2048 still resumes after reload');

// Favorite + sound + fullscreen buttons
await home.click('.play-head__act [data-fav="2048"]');
ok((await home.locator('.play-head__act [data-fav="2048"]').getAttribute('aria-pressed')) === 'true', 'favorite toggles on');
ok((await home.locator('.play-head__act [data-fav="2048"]').textContent()).includes('Saved'), 'favorite label updates');
ok(await home.evaluate(() => JSON.parse(localStorage.getItem('1up:favs') || '[]').includes('2048')), 'favorite saved');
ok(await home.locator('[data-fullscreen]').isVisible(), 'fullscreen button available');
await home.click('[data-sound-toggle]');
ok((await home.evaluate(() => JSON.parse(localStorage.getItem('1up:sound') || 'true'))) === false, 'sound toggle persists mute');
await home.click('[data-sound-toggle]');

// Continue playing cards on home
await home.goto(url + '/', { waitUntil: 'networkidle' });
ok(await home.locator('[data-continue]').isVisible(), 'home shows continue playing after a game');
ok((await home.locator('[data-continue] a.resume-card').count()) === 1 && (await home.locator('[data-continue] a.resume-card').first().getAttribute('href')) === '/games/2048/', 'continue card links to 2048');

/* ------------------------------------------------------------------ */
/* 4b. Result juice + challenge links                                  */
/* ------------------------------------------------------------------ */
{
  const cctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  const cp = await cctx.newPage();
  const cerrs = [];
  cp.on('pageerror', (e) => cerrs.push(String(e)));
  cp.on('console', (m) => { if (m.type() === 'error') cerrs.push(m.text()); });
  const loseState = (score) => ({ cells: [[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 4]], score, won: true, keepGoing: true, over: false });
  const finish2048 = async (pg, score) => {
    await pg.evaluate((st) => localStorage.setItem('1up:v1:2048:state', JSON.stringify(st)), loseState(score - 8));
    await pg.reload({ waitUntil: 'networkidle' });
    await pg.evaluate(() => { Math.random = () => 0; });
    await pg.keyboard.press('ArrowLeft');
    await pg.waitForSelector('.result__panel');
  };
  await cp.goto(url + '/games/2048/', { waitUntil: 'networkidle' });
  await finish2048(cp, 2000);
  ok(await cp.locator('.result__panel').evaluate((el) => el.classList.contains('is-loss')), 'result juice marks a loss outcome');
  ok(await cp.locator('.result-scrim').isVisible(), 'result overlay dims the page behind the card');
  ok(await cp.locator('.result__topbar [data-lb-add]').isVisible() && (await cp.locator('.result__topbar [data-lb-add]').textContent()).includes('Add to leaderboard'), 'result overlay topbar shows the Add to leaderboard opt-in');
  {
    const pb = await cp.locator('.result__panel').boundingBox(), tb = await cp.locator('.result__topbar').boundingBox();
    ok(pb && tb && tb.y >= pb.y && tb.y + tb.height <= pb.y + pb.height, 'result pills and leaderboard CTA sit inside the result panel');
  }
  await cp.click('.result .btn--primary');
  await cp.waitForTimeout(150);
  ok((await cp.locator('.result-scrim').count()) === 0, 'closing the result removes the scrim');
  ok(await cp.locator('.game-share-fab').isVisible() && (await cp.locator('.game-share-fab').textContent()).includes('Challenge a friend'), 'dismissing the result keeps a visible Challenge a friend button');
  ok(await cp.locator('.game-share-fab').evaluate((el) => el.classList.contains('is-compact')), 'share FAB collapses to its icon while the game panel is on screen');
  await cp.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await cp.waitForTimeout(240);
  ok(!(await cp.locator('.game-share-fab').evaluate((el) => el.classList.contains('is-compact'))), 'share FAB shows its label once the game panel scrolls away');
  await cp.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await cp.waitForTimeout(240);
  ok(await cp.locator('.game-share-fab').evaluate((el) => el.classList.contains('is-compact')), 'share FAB collapses again when the game panel returns');
  await cp.click('.game-share-fab');
  await cp.waitForSelector('.challenge-sheet');
  await cp.fill('.challenge-sheet__field input', 'Alex');
  const shareLink = await cp.locator('.challenge-sheet__link').inputValue();
  ok(shareLink.includes('#c=v1.') && (await cp.locator('.challenge-sheet__preview').textContent()).includes('I scored 2,000 in 2048.'), 'challenge sheet builds a personal seeded link and preview');
  await cp.click('.challenge-sheet__actions .btn--ghost');
  await cp.waitForSelector('.challenge-sheet', { state: 'detached' });
  await finish2048(cp, 1500);
  ok((await cp.locator('.result__pill').allTextContents()).some((t) => t.includes('500 off your best')), 'second result shows the real gap to the previous best');
  ok(!(await cp.locator('.result__panel').evaluate((el) => el.classList.contains('is-best'))), 'non-best result does not claim a new personal best');

  const rctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const rp2 = await rctx.newPage();
  rp2.on('pageerror', (e) => cerrs.push(String(e)));
  await rp2.goto(shareLink, { waitUntil: 'networkidle' });
  ok((await rp2.locator('.challenge-bar__txt').textContent()).includes('Alex challenged you') && (await rp2.locator('.challenge-bar__txt').textContent()).includes('Beat their 2,000 score'), 'incoming challenge banner names the challenger and target');
  ok((await rp2.locator('.tile').count()) === 2 && (await rp2.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:2048:state') || 'null').score)) === 0, 'incoming challenge starts a fresh seeded run without the saved board');
  // Finish the challenge with a higher score; first completion compares on the result overlay.
  await finish2048(rp2, 2500);
  await rp2.waitForSelector('.result__vs');
  ok((await rp2.locator('.result__vs').getAttribute('class')).includes('result__vs--win') && (await rp2.locator('.result__vs-head').textContent()) === 'You beat Alex!', 'challenge result announces a win against the challenger');
  const vsBox = await rp2.locator('.result__panel').boundingBox();
  ok(vsBox && vsBox.x >= 0 && vsBox.x + vsBox.width <= 390 && vsBox.y >= 0 && vsBox.y + vsBox.height <= 844, `mobile challenge result fits the viewport (${vsBox && Math.round(vsBox.height)}px)`);
  await rp2.click('.result__vs-btn');
  await rp2.waitForSelector('.challenge-sheet');
  const replyLink = await rp2.locator('.challenge-sheet__link').inputValue();
  ok(replyLink.includes('#c=v1.') && replyLink !== shareLink, 'challenge reply creates a fresh link with the new target');
  await rp2.click('.challenge-sheet__actions .btn--ghost');
  await rp2.waitForSelector('.challenge-sheet', { state: 'detached' });
  await rp2.click('.result__actions .btn--primary');
  await rp2.waitForSelector('.result__panel', { state: 'detached' });
  ok((await rp2.locator('.result-scrim').count()) === 0, 'dismissing the challenge result removes its scrim');
  await rp2.click('.challenge-bar__exit');
  await rp2.waitForLoadState('networkidle');
  ok((await rp2.evaluate(() => location.hash)) === '' && (await rp2.locator('.challenge-bar').count()) === 0, 'Play normal game exits challenge mode cleanly');
  ok(cerrs.length === 0, 'result juice and challenge flow had no console/page errors' + (cerrs.length ? ' → ' + cerrs.slice(0, 2).join(' | ') : ''));
  await cctx.close();
  await rctx.close();
}

/* ------------------------------------------------------------------ */
/* 4b-2. Phone sheets keep the keyboard closed until the field is tapped */
/* ------------------------------------------------------------------ */
{
  const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce' });
  const pp = await pctx.newPage();
  const perrs = [];
  pp.on('pageerror', (e) => perrs.push(String(e)));
  await pp.goto(url + '/games/2048/', { waitUntil: 'networkidle' });
  await pp.evaluate(() => localStorage.setItem('1up:v1:2048:state', JSON.stringify({ cells: [[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 4]], score: 1908, won: true, keepGoing: true, over: false })));
  await pp.reload({ waitUntil: 'networkidle' });
  await pp.evaluate(() => { Math.random = () => 0; });
  await pp.keyboard.press('ArrowLeft');
  await pp.waitForSelector('.result__panel');
  {
    const sb = await pp.locator('[data-search-open]').boundingBox();
    await pp.touchscreen.tap(sb.x + sb.width / 2, sb.y + sb.height / 2);
    await pp.waitForTimeout(120);
    ok(!(await pp.locator('[data-palette]').evaluate((d) => d.open)) && (await pp.locator('.result__panel').count()) === 1, 'phone result scrim swallows taps on controls behind the card');
  }
  await pp.locator('.result__topbar [data-lb-add]').tap();
  await pp.waitForSelector('.lb-sheet');
  await pp.waitForTimeout(140);
  ok(await pp.evaluate(() => !(document.activeElement && document.activeElement.matches('[data-lb-handle]'))), 'phone leaderboard sheet opens without autofocusing the handle field (no keyboard jump)');
  await pp.keyboard.press('Escape');
  await pp.waitForTimeout(120);
  ok((await pp.locator('.lb-sheet').count()) === 0 && (await pp.locator('.result__panel').count()) === 1, 'Escape closes the leaderboard sheet and keeps the result card');
  await pp.locator('.result__actions .btn--primary').tap();
  await pp.waitForSelector('.game-share-fab:not([hidden])');
  await pp.locator('.game-share-fab').tap();
  await pp.waitForSelector('.challenge-sheet');
  await pp.waitForTimeout(140);
  ok(await pp.evaluate(() => !(document.activeElement && document.activeElement.matches('.challenge-sheet__field input'))), 'phone challenge sheet opens without autofocusing the name field');
  await pp.keyboard.press('Escape');
  ok(perrs.length === 0, 'phone sheet flow had no page errors' + (perrs.length ? ' → ' + perrs[0] : ''));
  await pctx.close();
}

/* ------------------------------------------------------------------ */
/* 4c. Global leaderboard: opt-in sheet, auto-post, board page         */
/* ------------------------------------------------------------------ */
{
  const lctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  const lp = await lctx.newPage();
  const lerrs = [];
  lp.on('pageerror', (e) => lerrs.push(String(e)));
  lp.on('console', (m) => { if (m.type() === 'error') lerrs.push(m.text()); });
  const lbState = (score) => ({ cells: [[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 4]], score: score - 8, won: true, keepGoing: true, over: false });
  const finish = async (score) => {
    await lp.evaluate((st) => localStorage.setItem('1up:v1:2048:state', JSON.stringify(st)), lbState(score));
    await lp.reload({ waitUntil: 'networkidle' });
    await lp.evaluate(() => { Math.random = () => 0; });
    await lp.keyboard.press('ArrowLeft');
    await lp.waitForSelector('.result__panel');
  };
  await lp.goto(url + '/games/2048/', { waitUntil: 'networkidle' });
  await finish(1000);
  ok(await lp.locator('[data-lb-add]').isVisible() && (await lp.locator('[data-lb-add]').textContent()).includes('Add to leaderboard'), 'result card offers Add to leaderboard before opt-in');
  ok((await lp.locator('.result__challenge-btn').count()) === 0 && (await lp.locator('.result__topbar [data-lb-add]').count()) === 1, 'leaderboard uses the single social CTA slot in the result topbar');
  await lp.click('[data-lb-add]');
  await lp.waitForSelector('.lb-sheet');
  ok(await lp.locator('.lb-pick__b[data-lb-platform="x"]').getAttribute('aria-pressed') === 'true' && await lp.locator('.lb-pick__b[data-lb-platform="ig"]').isVisible(), 'leaderboard sheet has an X / Instagram picker');
  await lp.fill('[data-lb-handle]', 'bad handle!');
  await lp.click('.lb-sheet button[type="submit"]');
  await lp.waitForTimeout(60);
  ok(await lp.locator('.lb-error').isVisible() && (await lp.locator('.lb-error').textContent()).includes('Use letters'), 'invalid username shows an inline error');
  await lp.click('.lb-pick__b[data-lb-platform="ig"]');
  await lp.fill('[data-lb-handle]', '@leader_e2e');
  ok((await lp.locator('.lb-preview').count()) === 0 && (await lp.locator('.lb-sheet legend').count()) === 0, 'handle sheet omits the platform legend and live preview');
  await lp.click('.lb-sheet button[type="submit"]');
  await lp.waitForSelector('.lb-sheet', { state: 'detached' });
  await lp.waitForSelector('.result__lb.is-joined .result__lb-rank');
  ok((await lp.locator('.result__lb-who').textContent()).includes('@leader_e2e') && (await lp.locator('.result__lb-rank').textContent()).startsWith('#'), 'after adding, result card shows handle and global rank');
  const lprof = await lp.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:leaderboard:profile') || 'null'));
  ok(lprof && lprof.platform === 'ig' && lprof.handle === 'leader_e2e' && typeof lprof.token === 'string' && lprof.token.length >= 32, 'leaderboard profile and anonymous token are saved locally');
  // Next finished game auto-posts and keeps only the better score.
  await finish(1500);
  await lp.waitForSelector('.result__lb.is-joined .result__lb-rank');
  ok((await lp.locator('[data-lb-add]').count()) === 0 && (await lp.locator('.result__lb-rank').textContent()).startsWith('#1'), 'later results auto-post silently and show rank');
  const board1 = await lp.evaluate(async () => (await fetch('/api/leaderboard?game=2048&variant=')).json());
  ok(board1.ok && board1.entries.length === 1 && board1.entries[0].handle === 'leader_e2e' && board1.entries[0].display === '1,500', 'global board stores the best score for the game');
  await lp.click('.result__lb-link');
  await lp.waitForSelector('.lb-row.is-me');
  ok((await lp.locator('.lb-board__meta').textContent()).trim() === '1 player' && (await lp.locator('.lb-row.is-me .lb-score').textContent()) === '1,500' && (await lp.locator('.lb-row.is-me .lb-rank').textContent()) === '#1', 'leaderboard page shows rank, handle link and best score');
  ok((await lp.locator('.lb-row.is-me .lb-who a').getAttribute('href')) === 'https://instagram.com/leader_e2e' && (await lp.locator('.lb-row.is-me .lb-who a').getAttribute('rel')).includes('noopener'), 'leaderboard handle links to the typed Instagram profile safely');
  // Change handle from the page.
  await lp.click('[data-lb-change]');
  await lp.waitForSelector('.lb-sheet');
  await lp.click('.lb-pick__b[data-lb-platform="x"]');
  await lp.fill('[data-lb-handle]', 'leader_x');
  await lp.click('.lb-sheet button[type="submit"]');
  await lp.waitForSelector('.lb-sheet', { state: 'detached' });
  await lp.waitForFunction(() => { const a = document.querySelector('.lb-row.is-me .lb-who a'); return a && a.textContent === '@leader_x'; });
  ok((await lp.locator('.lb-row.is-me .lb-who a').getAttribute('href')) === 'https://x.com/leader_x' && (await lp.locator('.lb-me').textContent()).includes('@leader_x'), 'changing handle updates the board row and profile strip');
  const prof2 = await lp.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:leaderboard:profile') || 'null'));
  ok(prof2 && prof2.platform === 'x' && prof2.handle === 'leader_x' && prof2.token === lprof.token, 'handle edit keeps the same anonymous player token');
  ok(lerrs.length === 0, 'leaderboard flow had no console/page errors' + (lerrs.length ? ' → ' + lerrs.slice(0, 2).join(' | ') : ''));
  await lp.screenshot({ path: join(shots, 'leaderboard-page.png') });
  await lctx.close();
}

/* ------------------------------------------------------------------ */
/* 4d. Per-game boards: Othello Wins by difficulty + details           */
/* ------------------------------------------------------------------ */
{
  const octx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce' });
  const op = await octx.newPage();
  const oerrs = [];
  op.on('pageerror', (e) => oerrs.push(String(e)));
  const OKEY = '1up:v1:othello:';
  const idleOthello = () => op.waitForFunction(() => typeof window.__otIdle !== 'function' || window.__otIdle(), null, { timeout: 8000 });
  await op.goto(url + '/games/othello/', { waitUntil: 'networkidle' });
  await idleOthello();
  await op.evaluate(({ KEY, board }) => {
    ['lb', 'state', 'scores', 'hints'].forEach((k) => localStorage.removeItem(KEY + k));
    localStorage.setItem(KEY + 'state', JSON.stringify({ mode: 'cpu', level: 'hard', board, turn: 1 }));
    localStorage.setItem(KEY + 'scores', JSON.stringify({ cpu: { w: 0, d: 0, l: 0 }, pvp: { w: 0, d: 0, l: 0 } }));
  }, { KEY: OKEY, board: [...'0221000000000000000000000000000000000000000001000000200010000000'].map(Number) });
  await op.reload({ waitUntil: 'networkidle' });
  await idleOthello();
  await op.waitForTimeout(80);
  await op.locator('[data-game="othello"] .ot-cell[data-i="0"]').tap();
  await op.waitForSelector('.result__panel');
  ok(await op.locator('.result__topbar [data-lb-add]').isVisible(), 'Othello result offers Add to leaderboard');
  await op.locator('.result__topbar [data-lb-add]').tap();
  await op.waitForSelector('.lb-sheet');
  await op.fill('[data-lb-handle]', 'othello_e2e');
  await op.locator('.lb-sheet button[type="submit"]').tap();
  await op.waitForSelector('.result__lb.is-joined .result__lb-rank');
  ok((await op.locator('.result__lb-who').textContent()).includes('@othello_e2e'), 'Othello score joins the Hard board');
  await op.goto(url + '/leaderboard/?game=othello&variant=' + encodeURIComponent('vs Computer · Hard'), { waitUntil: 'networkidle' });
  await op.waitForSelector('.lb-row.is-me');
  ok((await op.locator('.lb-row.is-me .lb-score').textContent()) === '1' && (await op.locator('.lb-row.is-me .lb-detail').textContent()).includes('Record: 1W · 0D · 0L'), 'Othello board shows Wins, record and last-game details');
  ok((await op.locator('[data-lb-note]').textContent()).includes('Ranked by Wins') && (await op.locator('.lb-chip').first().textContent()) === 'vs Computer · Hard', 'Othello board is ranked by Wins with a Hard variant chip');
  await op.goto(url + '/games/othello/', { waitUntil: 'networkidle' });
  await op.evaluate(({ KEY, board }) => localStorage.setItem(KEY + 'state', JSON.stringify({ mode: 'pvp', level: 'medium', board, turn: 1 })), { KEY: OKEY, board: [...'2111111111111211111111101122212212121222121122221222222212222222'].map(Number) });
  await op.reload({ waitUntil: 'networkidle' });
  await op.waitForSelector('.result__panel');
  ok((await op.locator('.result__lb, [data-lb-add]').count()) === 0, 'Othello 2 Players result is excluded from the global board');
  ok(oerrs.length === 0, 'Othello leaderboard flow had no page errors' + (oerrs.length ? ' → ' + oerrs[0] : ''));
  await octx.close();
}

/* ------------------------------------------------------------------ */
/* 5. Dark mode screenshots                                            */
/* ------------------------------------------------------------------ */
const dark = await browser.newContext({ viewport: { width: 1360, height: 900 }, colorScheme: 'dark', reducedMotion: 'no-preference' });
const dp = await dark.newPage();
await dp.goto(url + '/', { waitUntil: 'networkidle' });
await dp.evaluate(() => document.fonts.ready);
await dp.waitForTimeout(150);
ok(await dp.evaluate(() => document.documentElement.classList.contains('dark')), 'dark follows system preference');
await dp.screenshot({ path: join(shots, 'home-dark.png') });
await dp.screenshot({ path: join(shots, 'home-dark-full.png'), fullPage: true });
await dp.goto(url + '/games/2048/', { waitUntil: 'networkidle' });
await dp.evaluate(() => document.fonts.ready);
await dp.waitForTimeout(150);
await dp.screenshot({ path: join(shots, 'game-2048-dark.png') });
// theme toggle persists
await dp.click('[data-theme-toggle]');
ok(await dp.evaluate(() => JSON.parse(localStorage.getItem('1up:theme') || 'null')) === 'light', 'theme toggle stores light');
ok(!(await dp.evaluate(() => document.documentElement.classList.contains('dark'))), 'theme toggle removes dark class');
await dp.screenshot({ path: join(shots, 'game-2048-dark-toggled-light.png') });

/* ------------------------------------------------------------------ */
/* 6. Mobile 2048 + swipe-style check + above the fold                 */
/* ------------------------------------------------------------------ */
await mp.goto(url + '/games/2048/', { waitUntil: 'networkidle' });
await mp.evaluate(() => document.fonts.ready);
await mp.waitForTimeout(150);
const mBox = await mp.locator('.b2048').boundingBox();
ok(!!mBox && mBox.y + mBox.height <= 844, `mobile 2048 board fits above the fold (bottom at ${Math.round(mBox ? mBox.y + mBox.height : -1)}px of 844)`);
await mp.screenshot({ path: join(shots, 'game-2048-mobile.png') });
await mp.screenshot({ path: join(shots, 'game-2048-mobile-full.png'), fullPage: true });

/* ------------------------------------------------------------------ */
/* 7. Reduced motion                                                   */
/* ------------------------------------------------------------------ */
const rm = await browser.newContext({ viewport: { width: 1280, height: 860 }, reducedMotion: 'reduce' });
const rp = await rm.newPage();
const rmErrors = [];
rp.on('pageerror', (e) => rmErrors.push(String(e)));
await rp.goto(url + '/games/2048/', { waitUntil: 'networkidle' });
const dur = await rp.evaluate(() => getComputedStyle(document.querySelector('.tile')).transitionDuration);
ok(parseFloat(dur) < 0.01, `reduced motion collapses tile transition (${dur})`);
const rmBefore = (await rp.locator('.tile').allTextContents()).sort().join(',');
for (const k of ['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft']) {
  await rp.keyboard.press(k);
  await rp.waitForTimeout(25);
}
ok(rmErrors.length === 0, 'reduced-motion game runs without errors');
ok((await rp.locator('.tile').allTextContents()).length >= 2, 'reduced-motion moves still work');
ok((await rp.locator('.tile').allTextContents()).sort().join(',') !== rmBefore || Number((await rp.locator('[data-score]').textContent()).replace(/[^\d]/g, '') || 0) > 0, 'reduced-motion board changes after moves');

/* ------------------------------------------------------------------ */
/* 8. More contrast preference                                         */
/* ------------------------------------------------------------------ */
const hc = await browser.newContext({ viewport: { width: 1280, height: 860 }, contrast: 'more' });
const hp = await hc.newPage();
await hp.goto(url + '/', { waitUntil: 'networkidle' });
const lineColor = await hp.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ui-line').trim());
ok(lineColor.includes('28%'), `prefers-contrast: more raises hairline contrast (${lineColor})`);

/* ------------------------------------------------------------------ */
/* 9. Offline (service worker)                                         */
/* ------------------------------------------------------------------ */
const off = await browser.newContext({ viewport: { width: 1280, height: 860 }, colorScheme: 'light' });
const op = await off.newPage();
const offErrors = [];
op.on('pageerror', (e) => offErrors.push(String(e)));
await op.goto(url + '/games/2048/', { waitUntil: 'networkidle' });
await op.evaluate(async () => { await navigator.serviceWorker.ready; });
await op.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 8000 }).catch(() => {});
ok(await op.evaluate(() => !!navigator.serviceWorker.controller), 'service worker takes control');
await op.waitForTimeout(300);
ok(await op.locator('footer .ftr__pills .tag').first().isVisible(), 'footer shows offline facts row');
// Version guard: saved offline assets (stored without ?v=) only answer requests for this build;
// a different build's ?v= must go to the network instead of mixing old JS/CSS with new HTML.
const swProbe = await op.evaluate(async () => {
  const name = (await caches.keys()).find((k) => k.startsWith('1up-'));
  const ver = name.replace(/^1up-/, '');
  const c = await caches.open(name);
  const put = (u, body) => c.put(u, new Response(body, { headers: { 'content-type': 'text/javascript' } }));
  await put('/assets/sw-probe.js?v=other-build', 'STALE');
  const other = await fetch('/assets/sw-probe.js?v=' + ver).then(async (r) => ({ status: r.status, text: await r.text() })).catch(() => ({ status: 0, text: '' }));
  await c.delete('/assets/sw-probe.js?v=other-build');
  await put('/assets/sw-probe.js', 'SAME');
  const same = await fetch('/assets/sw-probe.js?v=' + ver).then(async (r) => ({ status: r.status, text: await r.text() })).catch(() => ({ status: 0, text: '' }));
  await c.delete('/assets/sw-probe.js');
  return { ver, other, same };
});
ok(!!swProbe.ver && swProbe.other.status === 404 && swProbe.other.text !== 'STALE', 'service worker never answers a different build’s ?v= asset from the cache');
ok(swProbe.same.status === 200 && swProbe.same.text === 'SAME', 'service worker still serves same-build saved assets by their ?v= URL');
// Make sure the catalog and fonts are cached too: visit them once.
await op.goto(url + '/games/', { waitUntil: 'networkidle' });
await op.goto(url + '/games/2048/', { waitUntil: 'networkidle' });
await off.setOffline(true);
const offTilesBefore = (await op.locator('.tile').allTextContents()).length;
await op.reload({ waitUntil: 'domcontentloaded' });
await op.waitForTimeout(500);
ok((await op.title()).includes('2048'), 'offline reload: 2048 page renders from cache');
ok((await op.locator('.tile').count()) === offTilesBefore && offTilesBefore >= 2, 'offline reload: board rendered');
await op.keyboard.press('ArrowLeft');
await op.waitForTimeout(160);
ok(offErrors.length === 0, 'offline play: no errors');
await op.screenshot({ path: join(shots, 'game-2048-offline.png') });
await op.goto(url + '/games/', { waitUntil: 'domcontentloaded' });
await op.waitForTimeout(300);
ok((await op.locator('[data-game-card]').count()) === LIVE_GAMES.length, 'offline: catalog renders from cache');
await off.setOffline(false);

/* ------------------------------------------------------------------ */
/* ------------------------------------------------------------------ */
/* 10. Per-game test modules (scripts/tests/<slug>.mjs)                */
/* ------------------------------------------------------------------ */
{
  const testsDir = join(root, 'scripts/tests');
  const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
  const files = existsSync(testsDir) ? readdirSync(testsDir).filter((f) => f.endsWith('.mjs') && !f.startsWith('_')).sort() : [];
  for (const f of files) {
    const gslug = f.replace(/\.mjs$/, '');
    if (only && !only.includes(gslug)) continue;
    console.log('\n— game test: ' + gslug);
    const gctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, colorScheme: 'light', reducedMotion: 'no-preference', serviceWorkers: 'block' });
    const gp = await gctx.newPage();
    const gerrs = [];
    gp.on('pageerror', (e) => gerrs.push(String(e)));
    gp.on('console', (m) => { if (m.type() === 'error') gerrs.push(m.text()); });
    try {
      await gp.goto(url + '/games/' + gslug + '/', { waitUntil: 'networkidle' });
      await gp.bringToFront();
      await gp.evaluate(() => document.fonts.ready);
      const mod = await import(pathToFileURL(join(testsDir, f)).href);
      await mod.default({
        page: gp, url, slug: gslug,
        ok: (cond, label) => { if (!cond) failures++; console.log((cond ? 'ok   ' : 'FAIL ') + gslug + ': ' + label); },
        shot: async (name, fullPage = false) => { await gp.screenshot({ path: join(shots, gslug + '-' + name + '.png'), fullPage }); },
      });
    } catch (e) {
      failures++;
      console.log('FAIL ' + gslug + ': test threw → ' + String(e).split('\n')[0]);
    }
    const realErrs = gerrs.filter((e) => !/Failed to load resource/i.test(e));
    ok(realErrs.length === 0, gslug + ': no console/page errors' + (realErrs.length ? ' → ' + realErrs.slice(0, 2).join(' | ') : ''));
    await gctx.close();
  }
}

await desk.close(); await mob.close(); await dark.close(); await rm.close(); await hc.close(); await off.close();
await browser.close();
server.close();

console.log('\n' + (failures ? `${failures} check(s) FAILED` : 'All checks passed.'));
console.log(`Screenshots → docs/screenshots/`);
process.exit(failures ? 1 : 0);
