// Per-game test module for TriPeaks Solitaire. Runs inside the WIP harness and inside `npm run test`.
// Contract: export default async function ({ page, ok, shot, url, slug }) — page is already on the game.
// Deterministic: rule checks load crafted deals through the persisted UP.store('tripeaks') state keys.
export default async function ({ page, ok, shot }) {
  const KEY = '1up:v1:tripeaks:state';
  const SKEY = '1up:v1:tripeaks:stats';
  const SP = 0, HR = 1, DI = 2, CL = 3;
  const cd = (s, r) => s * 13 + (r - 1);
  const rk = (c) => (c % 13) + 1;
  const RN = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const SN = ['♠', '♥', '♦', '♣'];
  const cn = (c) => RN[rk(c)] + SN[Math.floor(c / 13)];

  /* ---------- rule model (kept independent from the game code) ---------- */
  const COVER = [];
  for (let i = 0; i < 28; i++) {
    if (i < 3) COVER[i] = [3 + 2 * i, 4 + 2 * i];
    else if (i < 9) { const k = i - 3, p = Math.floor(k / 2), u = k % 2; COVER[i] = [9 + 3 * p + u, 10 + 3 * p + u]; }
    else if (i < 18) COVER[i] = [i + 9, i + 10];
    else COVER[i] = [];
  }
  const isOpenM = (st, i) => st.t[i] >= 0 && COVER[i].every((j) => st.t[j] < 0);
  const fitsM = (a, b) => { const d = Math.abs(rk(a) - rk(b)); return d === 1 || d === 12; };
  const playableM = (st) => {
    const wt = st.w.length ? st.w[st.w.length - 1] : -1, out = [];
    for (let i = 0; i < 28; i++) if (isOpenM(st, i) && (wt < 0 || fitsM(st.t[i], wt))) out.push(i);
    return out;
  };
  const openM = (st) => { const out = []; for (let i = 0; i < 28; i++) if (isOpenM(st, i)) out.push(i); return out; };

  /* ---------- state crafting + helpers ---------- */
  function fillTab(spec, w = [], s = []) {
    const used = new Set([...Object.values(spec).filter((v) => v >= 0), ...w, ...s]);
    const pool = [];
    for (let i = 0; i < 52; i++) if (!used.has(i)) pool.push(i);
    const t = new Array(28);
    for (let i = 0; i < 28; i++) t[i] = spec[i] !== undefined ? spec[i] : pool.pop();
    if (pool.length) throw new Error('crafted deal does not add up to 52 (' + pool.length + ' left)');
    return t;
  }
  function craft(o = {}) {
    const spec = o.tab || {};
    const t = new Array(28).fill(undefined);
    for (const k of Object.keys(spec)) t[Number(k)] = spec[k];
    const w = (o.w || []).slice();
    const s = (o.s || []).slice();
    const used = new Set();
    [...t.filter((v) => v !== undefined && v >= 0), ...w, ...s].forEach((v) => used.add(v));
    const pool = [];
    for (let i = 0; i < 52; i++) if (!used.has(i)) pool.push(i);
    for (let i = 0; i < 28; i++) if (t[i] === undefined) t[i] = pool.pop();
    while (pool.length) s.push(pool.pop());
    if (t.some((v) => v === undefined) || [...t, ...w, ...s].filter((v) => v >= 0).length !== 52 || used.size > 52) throw new Error('crafted deal is invalid');
    return {
      v: 1, t, s, w,
      r: o.redeals === undefined ? 2 : o.redeals,
      k: o.streak || 0, sc: o.score || 0, ms: o.ms || 0, bs: o.bs || 0,
      started: o.started !== false, won: false, over: false, hist: o.hist || [],
    };
  }
  const getState = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
  const getStats = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), SKEY);
  const setStats = (v) => page.evaluate(({ k, v }) => localStorage.setItem(k, JSON.stringify(v)), { k: SKEY, v });
  async function load(st) {
    await page.evaluate(({ k, x }) => localStorage.setItem(k, JSON.stringify(x)), { k: KEY, x: st });
    await page.reload({ waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(70);
  }
  const hud = async () => ({
    score: (await page.locator('[data-score]').textContent()).trim(),
    best: (await page.locator('[data-best]').textContent()).trim(),
    time: (await page.locator('[data-time]').textContent()).trim(),
    redeals: (await page.locator('[data-redeals]').textContent()).trim(),
    stats: (await page.locator('[data-stats]').textContent()).trim(),
    stockBadge: (await page.locator('.tp-stock__n').textContent()).trim(),
  });
  const box = async (sel) => {
    // Coordinate clicks use viewport boxes; keep the page at the top so the sticky site header never sits over the table or HUD.
    if (await page.evaluate(() => window.scrollY > 0)) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(40);
    }
    const b = await page.locator(sel).first().boundingBox();
    if (!b) throw new Error('no bounding box for ' + sel);
    return b;
  };
  async function clickIdx(i, fy = 0.5, fx = 0.3) {
    const b = await box(`.tp-tab[data-i="${i}"]`);
    await page.mouse.click(b.x + b.width * fx, b.y + b.height * fy);
  }
  async function clickSel(sel, fx = 0.5, fy = 0.5) {
    const b = await box(sel);
    await page.mouse.click(b.x + b.width * fx, b.y + b.height * fy);
  }
  const clickStock = () => clickSel('.tp-stock', 0.25, 0.35);
  const domOk = () => page.evaluate(() => Array.from(document.querySelectorAll('.tp-tab.is-ok')).map((e) => Number(e.dataset.i)).sort((a, b) => a - b));
  const domDown = () => page.evaluate(() => Array.from(document.querySelectorAll('.tp-tab.is-down')).map((e) => Number(e.dataset.i)).sort((a, b) => a - b));
  const top = () => page.evaluate(() => window.scrollTo(0, 0));
  const status = () => page.locator('[data-status]').textContent();
  const totalIn = (st) => [...st.t.filter((v) => v >= 0), ...st.s, ...st.w];
  async function checkModel(st, label) {
    const dom = await page.evaluate(() => ({
      ok: Array.from(document.querySelectorAll('.tp-tab.is-ok')).map((e) => Number(e.dataset.i)).sort((a, b) => a - b),
      open: Array.from(document.querySelectorAll('.tp-tab:not(.is-gone):not(.is-down)')).map((e) => Number(e.dataset.i)).sort((a, b) => a - b),
      down: Array.from(document.querySelectorAll('.tp-tab.is-down')).map((e) => Number(e.dataset.i)).sort((a, b) => a - b),
    }));
    const expOk = playableM(st).sort((a, b) => a - b);
    const expOpen = openM(st).sort((a, b) => a - b);
    const expDown = [];
    for (let i = 0; i < 28; i++) if (st.t[i] >= 0 && !isOpenM(st, i)) expDown.push(i);
    ok(JSON.stringify(dom.ok) === JSON.stringify(expOk) && JSON.stringify(dom.open) === JSON.stringify(expOpen) && JSON.stringify(dom.down) === JSON.stringify(expDown),
      `${label}: highlights and face-up cards match the rules (playable ${expOk.join(',') || 'none'}; open ${expOpen.length}; face down ${expDown.length})`);
  }
  const overlayTitle = () => page.locator('.result__title').textContent();
  const overlayStats = () => page.evaluate(() => Object.fromEntries(Array.from(document.querySelectorAll('.result__stat')).map((r) => [r.querySelector('dt').textContent, r.querySelector('dd').textContent])));

  /* ============================================================
     1. Fresh deal + layout at 1280×800
     ============================================================ */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(90);

  ok((await page.locator('[data-game="tripeaks"]').count()) === 1, 'root [data-game="tripeaks"] renders');
  ok((await page.locator('.tp-tab').count()) === 28, '28 tableau card buttons exist');
  ok((await page.locator('.tp-tab .tp-card__back').count()) === 28 && (await page.locator('.tp-stock .tp-stock__pile').count()) === 1, 'every tableau card carries a card back and the stock shows a stacked back');
  ok((await page.locator('.tp-tab.is-down').count()) === 18, '18 upper cards start face down');
  ok((await page.locator('.tp-tab:not(.is-down):not(.is-gone)').count()) === 10, 'the bottom row of 10 cards starts face up');
  ok((await page.locator('.tp-tab.is-down:not([disabled])').count()) === 0, 'covered cards are disabled');
  let okList = await domOk();
  ok(JSON.stringify(okList) === JSON.stringify([18, 19, 20, 21, 22, 23, 24, 25, 26, 27]), 'empty waste: all ten base cards are offered (head start)');
  let h = await hud();
  ok(h.score === '0' && h.best === '0' && h.time === '0:00' && h.redeals === '2' && h.stockBadge === '24', `HUD starts at 0 / best 0 / 0:00 / 2 redeals / 24 stock (${JSON.stringify(h)})`);
  ok((await page.locator('.tp-waste.is-empty').count()) === 1 && (await page.locator('.tp-waste').getAttribute('aria-label')) === 'Waste pile, empty', 'waste starts empty with a placeholder');
  ok(await page.locator('[data-undo]').isDisabled(), 'undo is disabled at the start');
  ok(h.stats === 'Played 1 · Won 0', `footer shows played 1, won 0 (${h.stats})`);
  let st0 = await getState();
  const all0 = totalIn(st0);
  ok(st0 && st0.v === 1 && st0.t.length === 28 && st0.s.length === 24 && st0.w.length === 0 && st0.r === 2 && st0.sc === 0 && st0.k === 0, 'fresh deal is persisted (28 / 24 / 0, 2 redeals, score 0)');
  ok(all0.length === 52 && new Set(all0).size === 52, 'all 52 cards are unique in the saved deal');
  const stats0 = await getStats();
  ok(stats0.played === 1 && stats0.won === 0 && stats0.best === 0, 'stats start at played 1, won 0, best 0');
  ok((await page.evaluate(() => getComputedStyle(document.querySelector('.tp__board')).userSelect)) === 'none', 'board disables text selection');

  const fit = await page.evaluate(() => {
    const g = document.querySelector('.g-tripeaks').getBoundingClientRect();
    const b = document.querySelector('.tp__board').getBoundingClientRect();
    const c = document.querySelector('.tp-tab').getBoundingClientRect();
    const rows = [];
    for (let i = 0; i < 28; i++) {
      const r = document.querySelector(`.tp-tab[data-i="${i}"]`).getBoundingClientRect();
      rows.push({ i, l: +r.left.toFixed(1), r: +r.right.toFixed(1), t: +r.top.toFixed(1), b: +r.bottom.toFixed(1) });
    }
    const s = document.querySelector('.tp-stock').getBoundingClientRect();
    const w = document.querySelector('.tp-waste').getBoundingClientRect();
    return { sw: document.documentElement.scrollWidth, iw: window.innerWidth, gb: Math.round(g.bottom), bb: Math.round(b.bottom), bl: b.left, br: b.right, bt: b.top, cw: +c.width.toFixed(1), ch: +c.height.toFixed(1), rows, stock: { l: s.left, r: s.right, b: s.bottom }, waste: { l: w.left, r: w.right, b: w.bottom } };
  });
  ok(fit.sw <= fit.iw, 'no horizontal overflow at 1280×800');
  ok(fit.gb <= 800, `whole game fits above the fold at 1280×800 (bottom ${fit.gb})`);
  ok(fit.cw >= 56 && fit.cw <= 65, `desktop cards are ~60px wide (${fit.cw}×${fit.ch})`);
  ok(fit.ch >= fit.cw * 1.28 && fit.ch <= fit.cw * 1.4, 'desktop cards keep a card-like aspect ratio');
  const baseRow = fit.rows.filter((r) => r.i >= 18);
  ok(new Set(baseRow.map((r) => Math.round(r.t))).size === 1 && baseRow.every((r, k) => k === 0 || r.l > baseRow[k - 1].l), 'ten base cards share one row and step left to right');
  ok(baseRow[0].l >= fit.bl && baseRow[9].r <= fit.br && baseRow[9].r - baseRow[0].l > (fit.br - fit.bl) * 0.94, 'the ten cards span the full board width');
  ok(fit.rows.filter((r) => r.i >= 3 && r.i < 9).every((r) => r.t < baseRow[0].t) && fit.rows.filter((r) => r.i < 3).every((r) => r.t < fit.rows[3].t), 'rows stack upwards: base, then 9, 6 and the 3 tips');
  ok(fit.stock.b <= fit.bb && fit.waste.b <= fit.bb && fit.stock.l >= fit.bl && fit.waste.r <= fit.br, 'stock and waste sit inside the board');
  await top();
  await shot('initial');

  /* ============================================================
     2. Real clicks on a random deal: head start, chain, draw, undo, reload
     ============================================================ */
  let st = await getState();
  const firstIdx = 18, firstCard = st.t[firstIdx];
  await clickIdx(firstIdx);
  st = await getState();
  ok(st.t[firstIdx] === -1 && st.w.join(',') === String(firstCard), `clicking base card 18 (${cn(firstCard)}) moves it to the waste`);
  ok(st.sc === 1 && st.k === 1 && st.hist.length === 1, 'first card of the chain scores 1 and records undo history');
  ok((await hud()).score === '1' && !(await page.locator('[data-undo]').isDisabled()), 'HUD score rises to 1 and undo enables');
  ok((await page.locator('.tp-waste .tp-face__ix b').textContent()) === RN[rk(firstCard)] && (await status()).includes('to the waste'), 'waste shows the played card and status announces the move');
  await checkModel(st, 'after first play');

  let nextOk = playableM(st);
  let made = 1;
  if (nextOk.length) {
    const nxt = nextOk[0];
    await clickIdx(nxt);
    made = 2;
    const s2 = await getState();
    ok(s2.t[nxt] === -1 && s2.k === 2 && s2.sc === 3, `second fitting card in the chain (index ${nxt}) scores 2 more for a total of 3`);
    await checkModel(s2, 'after chain of two');
  } else {
    await clickStock();
    made = 2;
    const s2 = await getState();
    ok(s2.s.length === 23 && s2.w.length === 2 && s2.k === 0 && s2.sc === 1, 'no fit: drawing the top stock resets the chain and keeps the score');
  }
  // Undo back to the very start.
  for (let k = 0; k < made; k++) await page.click('[data-undo]');
  let su = await getState();
  ok(su.w.length === 0 && su.sc === 0 && su.k === 0 && su.t[firstIdx] === firstCard && su.s.length === 24, 'undoing the plies returns to the initial state (score 0, empty waste, 24 in stock)');
  ok(await page.locator('[data-undo]').isDisabled(), 'undo disables after stepping back to the first move');
  ok((await hud()).time === '0:00' && (await hud()).score === '0', 'undoing the first move stops the timer at 0:00');

  // Play, wait for the clock, reload → deal + history + timer survive.
  await clickIdx(firstIdx);
  await page.waitForTimeout(1150);
  const beforeReload = await getState();
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(90);
  const afterReload = await getState();
  ok(afterReload.t.join() === beforeReload.t.join() && afterReload.w.join() === beforeReload.w.join() && afterReload.s.join() === beforeReload.s.join(), 'reload restores the tableau, waste and stock exactly');
  ok(afterReload.sc === 1 && afterReload.k === 1 && afterReload.hist.length === 1 && (await hud()).score === '1', 'reload restores score, chain and undo history');
  ok((await page.locator('.tp-tab.is-gone').count()) === 1 && (await page.locator('.tp-waste .tp-face__ix b').textContent()) === RN[rk(firstCard)], 'reload redraws the removed space and waste card');
  const tReload = (await hud()).time;
  await page.waitForTimeout(1250);
  const tLater = (await hud()).time;
  ok(tLater !== tReload && (await getState()).started === true, `timer resumes after reload (${tReload} → ${tLater})`);
  ok(!(await page.locator('[data-undo]').isDisabled()), 'undo button is enabled again after reload (history restored)');
  await clickSel('[data-undo]', 0.4, 0.5);
  su = await getState();
  ok(su.t[firstIdx] === firstCard && su.w.length === 0 && su.sc === 0, `undo after reload reverses the played card (t[18]=${cn(su.t[firstIdx])} want ${cn(firstCard)}, w=${su.w.length}, sc=${su.sc}, k=${su.k})`);
  ok(await page.locator('[data-undo]').isDisabled(), 'undo button is disabled again after emptying history');

  /* ============================================================
     3. Crafted chain: exact coverage of the 3-6-9-10 layout, face-up flips, peak scoring
     ============================================================ */
  const topCards = { 0: cd(SP, 13), 1: cd(SP, 12), 2: cd(SP, 11), 3: cd(CL, 9), 4: cd(HR, 9), 5: cd(HR, 8), 6: cd(HR, 7), 7: cd(HR, 6), 8: cd(HR, 5) };
  const row2 = { 9: cd(HR, 2), 10: cd(HR, 13), 11: cd(HR, 11), 12: cd(CL, 11), 13: cd(DI, 11), 14: cd(CL, 13), 15: cd(DI, 13), 16: cd(CL, 12), 17: cd(DI, 12) };
  const base = { 18: cd(SP, 3), 19: cd(SP, 6), 20: cd(SP, 7), 21: cd(DI, 6), 22: cd(DI, 5), 23: cd(DI, 4), 24: cd(CL, 2), 25: cd(CL, 3), 26: cd(CL, 10), 27: cd(DI, 10) };
  const chainDeal = craft({ tab: { ...topCards, ...row2, ...base }, w: [cd(SP, 5)], score: 0, streak: 0, redeals: 2, started: false });
  await setStats({ played: 2, won: 1, best: 50, bestStreak: 4 });
  await load(chainDeal);
  ok((await domOk()).join(',') === '19,21,23', 'crafted deal: waste 5♠ offers only the base 6s and 4 (indices 19, 21, 23)');
  ok((await domDown()).join(',') === '0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17', 'all 18 upper cards are face down');
  await checkModel(chainDeal, 'crafted deal start');
  ok((await page.locator('.tp-tab[data-i="19"]').getAttribute('aria-label')) === '6 of spades, can be played', 'playable card has a descriptive accessible name');
  ok((await page.locator('.tp-tab[data-i="9"]').getAttribute('aria-label')) === '2 of hearts, covered', 'covered card is announced as covered');

  // Wrong rank is rejected, covered card ignores clicks.
  await clickIdx(18);
  ok((await getState()).sc === 0 && (await getState()).t[18] === cd(SP, 3) && (await status()).includes('does not fit'), '3♠ on 5♠ is rejected with a status message');
  await clickIdx(9, 0.1);
  ok((await getState()).t[9] === cd(HR, 2) && (await getState()).w.join(',') === String(cd(SP, 5)), 'clicking a covered card (2♥) does nothing');

  const chain = [
    [19, 1, 1], [20, 2, 3], [21, 3, 6], [22, 4, 10], [23, 5, 15], [18, 6, 21], [9, 7, 28],
  ];
  for (const [idx, k, sc] of chain) {
    const before = await getState();
    const card = before.t[idx];
    const expOk = playableM(before).sort((a, b) => a - b);
    if (idx === 9) ok((await domOk()).join(',') === '9,24' && (await page.locator('.tp-tab[data-i="9"].is-down').count()) === 0,
      'after 3♠ is played, 2♥ (index 9) flips face up and becomes playable; 10♣ is still covered');
    if (idx === 18) ok((await page.locator('.tp-tab[data-i="9"].is-down').count()) === 1 && (await page.locator('.tp-tab[data-i="9"]').isDisabled()),
      'while either covering card remains, 2♥ stays face down and disabled');
    await clickIdx(idx);
    const after = await getState();
    ok(after.t[idx] === -1 && after.w[after.w.length - 1] === card && after.k === k && after.sc === sc && expOk.includes(idx),
      `play ${cn(card)} at index ${idx}: chain ${k}, score ${sc} (got chain ${after.k}, score ${after.sc})`);
    await checkModel(after, `after ${cn(card)}`);
  }
  ok((await hud()).time !== undefined && (await getState()).bs === 7 && (await getStats()).bestStreak === 7, 'longest chain 7 is recorded live in stats');
  ok((await hud()).best === '50', 'best score stays at the earlier 50 while the live score is 28');
  ok((await hud()).stats === 'Played 2 · Won 1 · Best chain 7', `footer stats update (${(await hud()).stats})`);

  // Multi-step undo: reverse 3 plies.
  await page.click('[data-undo]');
  let u1 = await getState();
  ok(u1.t[9] === cd(HR, 2) && u1.w[u1.w.length - 1] === cd(SP, 3) && u1.sc === 21 && u1.k === 6 && (await page.locator('.tp-tab[data-i="9"].is-down').count()) === 0, 'undo 1: 2♥ returns face up on waste 3♠ (score 21, chain 6)');
  await page.click('[data-undo]');
  let u2 = await getState();
  ok(u2.t[18] === cd(SP, 3) && u2.w[u2.w.length - 1] === cd(DI, 4) && u2.sc === 15 && u2.k === 5 && (await page.locator('.tp-tab[data-i="9"].is-down').count()) === 1, 'undo 2: 3♠ returns and covers 2♥ again (score 15, chain 5)');
  await checkModel(u2, 'after two undos');
  await page.click('[data-undo]');
  let u3 = await getState();
  ok(u3.t[23] === cd(DI, 4) && u3.w[u3.w.length - 1] === cd(DI, 5) && u3.sc === 10 && u3.k === 4, 'undo 3: 4♦ returns to the base (score 10, chain 4)');
  await checkModel(u3, 'after three undos');

  // Space turns a stock card and resets the chain.
  const stockTop = u3.s[u3.s.length - 1];
  await page.keyboard.press('Space');
  const dr = await getState();
  ok(dr.w[dr.w.length - 1] === stockTop && dr.s.length === u3.s.length - 1 && dr.k === 0 && dr.sc === 10, `Space turns ${cn(stockTop)} from the stock, resets the chain and keeps the score`);
  ok((await status()).includes('Chain reset'), 'status announces the chain reset');
  await checkModel(dr, 'after stock draw');
  await page.keyboard.press('Meta+u');
  const afterMeta = await getState();
  ok(afterMeta.s.length === dr.s.length && afterMeta.w.length === dr.w.length && afterMeta.t[23] === cd(DI, 4) && afterMeta.sc === 10, 'modified key combos (Meta+U) are ignored');

  /* ============================================================
     4. Wrap-around: King ↔ Ace, and no Queen on Ace
     ============================================================ */
  const wrapBase = { 18: cd(HR, 13), 19: cd(DI, 1), 20: cd(CL, 11), 21: cd(CL, 12), 22: cd(DI, 12), 23: cd(CL, 3), 24: cd(CL, 4), 25: cd(CL, 5), 26: cd(CL, 6), 27: cd(CL, 7) };
  const wrapDeal = craft({ tab: wrapBase, w: [cd(SP, 1)], score: 0, streak: 0, redeals: 2, started: false });
  await load(wrapDeal);
  ok((await domOk()).join(',') === '18', 'waste A♠: only K♥ is playable (2♠ absent; Q♣ is not a wrap)');
  await checkModel(wrapDeal, 'wrap deal start');
  await clickIdx(18);
  let sw = await getState();
  ok(sw.w[sw.w.length - 1] === cd(HR, 13) && sw.sc === 1 && (await domOk()).join(',') === '19,21,22', 'K♥ plays on A♠, then A♦ (wrap back) and the Qs are offered on K♥');
  await clickIdx(19);
  sw = await getState();
  ok(sw.w[sw.w.length - 1] === cd(DI, 1) && sw.sc === 3 && sw.k === 2 && (await domOk()).length === 0, 'A♦ plays on K♥ for +2, and no base card fits the new Ace');
  await clickIdx(23);
  ok((await getState()).sc === 3 && (await getState()).w[2] === cd(DI, 1) && (await status()).includes('does not fit'), '3♣ does not fit A♦ and leaves the deal unchanged');
  await clickIdx(21);
  ok((await getState()).sc === 3 && (await getState()).t[21] === cd(CL, 12), 'Q♣ cannot follow A♦ (wrap is only King ↔ Ace)');
  await page.keyboard.press('Space');
  sw = await getState();
  const wrapStockTop = wrapDeal.s[wrapDeal.s.length - 1];
  ok(sw.w[sw.w.length - 1] === wrapStockTop && sw.k === 0 && sw.sc === 3, `Space turns ${cn(wrapStockTop)} and resets the chain`);
  ok((await domOk()).join(',') === playableM(sw).sort((a, b) => a - b).join(','), 'freshly drawn waste card re-evaluates every face-up card');
  // Undo back through the draw and the plays.
  await page.keyboard.press('u');
  ok((await getState()).w[(await getState()).w.length - 1] === cd(DI, 1) && (await getState()).w.length === 3 && (await getState()).sc === 3 && (await getState()).k === 2, 'U undoes the stock draw');
  await page.keyboard.press('u');
  await page.keyboard.press('u');
  sw = await getState();
  ok(sw.sc === 0 && sw.k === 0 && sw.w.join(',') === String(cd(SP, 1)) && sw.s.length === 23 && (await page.locator('[data-undo]').isDisabled()), 'two more undos return the wrap deal to its crafted start');

  /* ============================================================
     5. Stock, recycling (via stock and waste), redeal limit, lose overlay, undo after loss
     ============================================================ */
  const fillerPool = () => { const out = []; for (let i = 0; i < 52; i++) out.push(i); return out; };
  const takeUnused = (used, n) => { const out = []; for (const c of fillerPool()) { if (used.has(c)) continue; out.push(c); used.add(c); if (out.length === n) break; } return out; };

  // 5a. Exact recycle order: stock empty, 26-card waste, two redeals.
  const base8 = { 18: cd(SP, 9), 19: cd(HR, 9), 20: cd(DI, 9), 21: cd(CL, 9), 22: cd(SP, 11), 23: cd(HR, 11), 24: cd(DI, 11), 25: cd(CL, 11), 26: -1, 27: -1 };
  const wFill = [];
  for (const s of [SP, HR]) for (const r of [1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 13]) wFill.push(cd(s, r));
  wFill.push(cd(CL, 12));
  const usedExact = new Set([...Object.values(base8).filter((v) => v >= 0), ...wFill, cd(CL, 2), cd(CL, 3), cd(CL, 4)]);
  if (wFill.length !== 23 || usedExact.size !== 34) throw new Error('test deck accounting');
  const exactW = [...wFill, cd(CL, 2), cd(CL, 3), cd(CL, 4)];
  const exactDeal = craft({ tab: base8, w: exactW, s: [], score: 0, streak: 0, redeals: 2, started: false });
  ok(exactDeal.t.filter((v) => v >= 0).length === 26 && exactDeal.w.length === 26 && exactDeal.s.length === 0, 'crafted recycle deal: 26 tableau cards, empty stock, 26-card waste');
  await load(exactDeal);
  ok((await domOk()).length === 0 && (await page.locator('.tp-stock.is-recycle').count()) === 1 && (await page.locator('.tp-waste.is-recycle').count()) === 1, 'stock empty with redeals left: both stock and waste offer recycling');
  ok((await hud()).stockBadge === '×2' && !(await page.locator('.tp-stock').isDisabled()) && !(await page.locator('.tp-waste').isDisabled()), 'recycle targets are enabled and the stock badge shows ×2');
  ok((await page.locator('.tp-stock').getAttribute('aria-label')).includes('recycle the waste, 2 redeals left'), 'recycle control has an explanatory accessible name');
  await clickSel('.tp-waste');
  let rc = await getState();
  ok(rc.s.length === 26 && rc.w.length === 0 && rc.r === 1 && rc.sc === 0 && rc.t.filter((v) => v >= 0).length === 26, 'clicking the waste turns all 26 waste cards back into the stock and uses one redeal');
  ok(rc.s[0] === cd(CL, 4) && rc.s[24] === cd(SP, 2) && rc.s[25] === cd(SP, 1), 'recycled stock keeps the pass order: first-discarded A♠ is on top, 4♣ at the bottom');
  ok((await hud()).redeals === '1' && (await hud()).stockBadge === '26' && (await page.locator('.tp-waste.is-empty').count()) === 1, 'HUD shows 1 redeal left, 26 in stock and an empty waste');
  let openAfterRecycle = await domOk();
  ok(openAfterRecycle.join(',') === '17,18,19,20,21,22,23,24,25' && openAfterRecycle.length === openM(rc).length,
    `with the waste empty again every face-up card can start it, including the uncovered 2-row card 17 (${openAfterRecycle.join(',')})`);
  await clickStock();
  rc = await getState();
  ok(rc.w.length === 1 && rc.w[0] === cd(SP, 1) && rc.s.length === 25 && rc.s[rc.s.length - 1] === cd(SP, 2), 'after recycling, the first draw is the first-discarded card A♠, then 2♠');
  ok((await domOk()).length === 0, 'the 9s and Jacks do not fit A♠');
  await clickStock();
  rc = await getState();
  ok(rc.w[1] === cd(SP, 2) && rc.s.length === 24, 'second draw after recycle is 2♠');
  await page.keyboard.press('u');
  await page.keyboard.press('u');
  await page.keyboard.press('u');
  rc = await getState();
  ok(rc.s.length === 0 && rc.w.length === 26 && rc.r === 2 && rc.w[25] === cd(CL, 4) && rc.over === false, 'undo reverses draws and recycle (back to empty stock, 26-card waste, 2 redeals)');
  await clickStock();
  rc = await getState();
  ok(rc.s.length === 26 && rc.w.length === 0 && rc.r === 1 && rc.s[25] === cd(SP, 1), 'clicking the empty stock recycles identically');
  // Pass 2: draw all 26, then recycle again; pass 3: draw all 26 → stock empty, 0 redeals, no fit → lost.
  await clickStock();
  ok((await getState()).s.length === 25 && (await getState()).w.length === 1, 'first draw of pass 2 takes A♠');
  for (let k = 0; k < 25; k++) await clickSel('.tp-stock', 0.25, 0.35);
  rc = await getState();
  ok(rc.s.length === 0 && rc.r === 1 && rc.w.length === 26 && rc.w[25] === cd(CL, 4) && rc.over === false && (await page.locator('.tp-stock.is-recycle').count()) === 1,
    'drawing all 26 cards empties the stock again after one recycle (still one redeal, so not lost)');
  await clickStock(); // recycle #2
  rc = await getState();
  ok(rc.s.length === 26 && rc.w.length === 0 && rc.r === 0 && rc.s[25] === cd(SP, 1), 'second recycle works and leaves 0 redeals');
  for (let k = 0; k < 26; k++) await clickSel('.tp-stock', 0.25, 0.35);
  await page.waitForSelector('.result__title', { timeout: 4000 });
  await page.waitForTimeout(140);
  rc = await getState();
  ok(rc.s.length === 0 && rc.r === 0 && rc.over === true && rc.w[rc.w.length - 1] === cd(CL, 4) && (await overlayTitle()) === 'Stuck in the peaks.',
    'third pass empties the stock with no redeals left: no fit means the deal is lost');
  ok((await page.locator('.tp-stock.is-empty').count()) === 1 && await page.locator('.tp-stock').isDisabled() && (await page.locator('.tp-waste.is-recycle').count()) === 0,
    'with no redeals left the stock is empty/disabled and the waste no longer offers recycling');

  // 5b. Lose condition: last stock card turns, no fit, no redeals.
  const loseBase = { 18: cd(SP, 9), 19: cd(HR, 9), 20: cd(DI, 9), 21: cd(CL, 9), 22: cd(SP, 10), 23: cd(HR, 10), 24: cd(DI, 10), 25: cd(CL, 10), 26: cd(SP, 11), 27: cd(HR, 11) };
  const usedL = new Set([...Object.values(loseBase), cd(CL, 2), cd(CL, 3), cd(CL, 4), cd(CL, 5), cd(CL, 6)]);
  const loseFill = takeUnused(usedL, 37);
  const loseTab = {}; for (let i = 0; i < 18; i++) loseTab[i] = -1; Object.assign(loseTab, loseBase);
  const loseDeal = craft({ tab: loseTab, w: [...loseFill, cd(CL, 2), cd(CL, 3), cd(CL, 4), cd(CL, 5)], s: [cd(CL, 6)], score: 0, streak: 0, redeals: 0, started: false });
  await setStats({ played: 5, won: 2, best: 120, bestStreak: 6 });
  await load(loseDeal);
  ok((await page.locator('.result__title').count()) === 0 && (await hud()).stockBadge === '1' && (await domOk()).length === 0, 'lose setup: one stock card (6♣), no fits, no redeals yet (stock not empty so the deal continues)');
  await page.keyboard.press('Space');
  await page.waitForSelector('.result__title', { timeout: 4000 });
  await page.waitForTimeout(140);
  let ls = await getState();
  ok(ls.over === true && ls.won === false && ls.s.length === 0 && ls.w[ls.w.length - 1] === cd(CL, 6), 'turning the last stock card leaves no moves and marks the deal lost');
  ok((await overlayTitle()) === 'Stuck in the peaks.', 'lose overlay title is shown');
  const loseText = await page.locator('.result__text').textContent();
  ok(loseText.includes('no face-up card fits 6♣') && loseText.includes('both redeals are gone'), `lose overlay explains why (${loseText})`);
  let lStats = await overlayStats();
  ok(lStats.Score === '0' && lStats.Best === '120' && lStats['Cards left'] === '10' && /^\d+:\d\d$/.test(lStats.Time), `lose overlay stats show score, best, 10 cards left and time (${JSON.stringify(lStats)})`);
  ok((await getStats()).played === 5 && (await getStats()).won === 2 && (await getStats()).best === 120, 'losing does not change wins or best');
  ok(await page.locator('[data-undo]').isEnabled(), 'undo stays available after a loss');
  await top();
  await shot('lose');
  // Undo from the overlay's secondary action.
  await page.click('.result .btn--secondary');
  await page.waitForFunction(() => !document.querySelector('.result'));
  ls = await getState();
  ok(ls.over === false && ls.s.length === 1 && ls.t[18] === cd(SP, 9) && (await page.locator('.tp-stock.is-has').count()) === 1 && (await page.locator('.result__title').count()) === 0, 'Undo last move closes the overlay and returns the drawn card to the stock');
  // Draw again → lose again; then the primary action deals a fresh game.
  await clickStock();
  await page.waitForSelector('.result__title', { timeout: 4000 });
  await page.waitForTimeout(120);
  ok((await overlayTitle()) === 'Stuck in the peaks.' && (await getState()).over === true, 'drawing the last card again triggers the loss again');
  await page.click('.result .btn--primary');
  await page.waitForFunction(() => !document.querySelector('.result'));
  const fresh = await getState();
  ok(fresh.t.filter((v) => v >= 0).length === 28 && fresh.s.length === 24 && fresh.w.length === 0 && fresh.r === 2 && fresh.sc === 0 && fresh.started === false && (await hud()).stockBadge === '24', 'New deal from the lose overlay deals a fresh 28 + 24 game with 2 redeals');
  ok((await getStats()).played === 6 && (await getStats()).won === 2 && (await hud()).stats === 'Played 6 · Won 2 · Best chain 6', 'an abandoned/lost deal counts as played and keeps stats');

  // 5c. Stock empty with a redeal left is never a loss: even with no fit, recycling is offered.
  const usedC = new Set([...Object.values(loseBase), cd(CL, 2), cd(CL, 3), cd(CL, 4), cd(CL, 5), cd(CL, 6)]);
  const stuckWithRedeal = craft({ tab: loseTab, w: [...takeUnused(usedC, 37), cd(CL, 2), cd(CL, 3), cd(CL, 4), cd(CL, 5), cd(CL, 6)], s: [], score: 0, streak: 0, redeals: 1, started: false });
  ok(stuckWithRedeal.w.length === 42 && stuckWithRedeal.s.length === 0, 'crafted 42-card waste with empty stock and one redeal');
  await load(stuckWithRedeal);
  ok((await page.locator('.result__title').count()) === 0 && (await page.locator('.tp-stock.is-recycle').count()) === 1 && (await hud()).redeals === '1', 'stock empty with a redeal left is not a loss: the stock offers the recycle instead');
  await page.keyboard.press('Space');
  ok((await getState()).s.length === 42 && (await getState()).r === 0 && (await page.locator('.result__title').count()) === 0, 'Space recycles the 42-card waste into the stock; the deal continues with 0 redeals');

  /* ============================================================
     6. Peak bonuses (15 / 15 / 30), board-clear +50, win overlay, stats, reload
     ============================================================ */
  const winBase = { 0: cd(SP, 6), 1: cd(HR, 7), 2: cd(DI, 8) };
  const usedW6 = new Set([...Object.values(winBase), cd(SP, 5), cd(CL, 6), cd(DI, 2)]);
  const winFill = takeUnused(usedW6, 46);
  const winSpec = {}; for (let i = 0; i < 28; i++) winSpec[i] = -1; Object.assign(winSpec, winBase);
  const winDeal = craft({ tab: winSpec, w: [...winFill, cd(SP, 5)], s: [cd(CL, 6), cd(DI, 2)], score: 0, streak: 0, bs: 0, redeals: 2, started: true, ms: 63000 });
  await setStats({ played: 3, won: 1, best: 40, bestStreak: 5 });
  await load(winDeal);
  ok((await domOk()).join(',') === '0' && (await page.locator('.tp-tab:not(.is-gone)').count()) === 3, 'win setup: three peak tips remain, only 6♠ on 5♠ fits');
  await checkModel(winDeal, 'win setup');
  await clickIdx(0);
  let ws = await getState();
  ok(ws.sc === 16 && ws.k === 1 && ws.bs === 1 && (await domOk()).join(',') === '1', 'playing the first peak tip scores 1 + 15 bonus; 7♥ becomes playable');
  ok((await status()).includes('Peak cleared, +15'), 'status announces the peak bonus');
  await clickIdx(1);
  ws = await getState();
  ok(ws.sc === 33 && ws.k === 2 && (await domOk()).join(',') === '2', 'second peak tip scores 2 + 15 bonus (total 33); 8♦ becomes playable');
  await page.waitForTimeout(1100); // let the clock tick past the crafted 63 s
  await clickIdx(2);
  await page.waitForSelector('.result__title', { timeout: 4000 });
  await page.waitForTimeout(140);
  ws = await getState();
  ok(ws.sc === 116 && ws.k === 3 && ws.bs === 3 && ws.won === true && ws.over === true, 'third tip scores 3 + 30, board clear adds 50 → final score 116');
  ok(ws.hist.length === 0 && await page.locator('[data-undo]').isDisabled() && (await hud()).score === '116', 'win locks undo and shows 116 in the HUD');
  ok((await overlayTitle()) === 'All three peaks cleared.', 'win overlay title is shown');
  const wText = await page.locator('.result__text').textContent();
  ok(wText.includes('116') && wText.includes('50'), `win overlay text mentions the final score and clear bonus (${wText})`);
  const winStatsMap = await overlayStats();
  const winSecs = Math.round(ws.ms / 1000);
  ok(winStatsMap.Score === '116' && winStatsMap.Best === '116' && winStatsMap['Longest chain'] === '3' && winStatsMap.Time === Math.floor(winSecs / 60) + ':' + String(winSecs % 60).padStart(2, '0'),
    `win overlay stats: score 116, best 116, chain 3, time ${winStatsMap.Time} (ms ${ws.ms})`);
  ok(ws.ms >= 64000 && ws.ms < 66000, 'timer kept counting from the crafted 63 s');
  let wst = await getStats();
  ok(wst.played === 3 && wst.won === 2 && wst.best === 116 && wst.bestStreak === 5, `win stats saved: played 3, won 2, best 116, bestStreak stays 5 (${JSON.stringify(wst)})`);
  ok((await hud()).stats === 'Played 3 · Won 2 · Best chain 5' && (await hud()).best === '116', 'HUD and footer reflect the new best after the win');
  await top();
  await shot('win');

  // Reloading a won deal shows the overlay again without counting twice.
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.result__title', { timeout: 4000 });
  await page.waitForTimeout(140);
  wst = await getStats();
  ok((await overlayTitle()) === 'All three peaks cleared.' && wst.played === 3 && wst.won === 2 && wst.best === 116, 'reload keeps the win overlay and does not double-count the win');
  ok((await getState()).sc === 116 && await page.locator('[data-undo]').isDisabled(), 'won state keeps score 116 and locked undo after reload');
  await page.click('.result .btn--ghost'); // View board
  await page.waitForFunction(() => !document.querySelector('.result'));
  ok((await page.locator('.tp-tab:not(.is-gone)').count()) === 0 && (await page.locator('.tp-tab.is-ok').count()) === 0, 'View board closes the overlay on a cleared table with no playable cards');
  await page.click('[data-new]');
  const afterWinNew = await getState();
  ok(afterWinNew.t.filter((v) => v >= 0).length === 28 && afterWinNew.s.length === 24 && afterWinNew.sc === 0 && afterWinNew.won === false && (await page.locator('.result__title').count()) === 0, 'New deal after a win starts a fresh game');
  ok((await getStats()).played === 4 && (await getStats()).won === 2, 'New deal counts one more game played without adding a win');

  // A shorter chain must not overwrite a better best chain; clearing without peak tips adds only +50.
  const miniSpec = {}; for (let i = 0; i < 28; i++) miniSpec[i] = -1;
  Object.assign(miniSpec, { 18: cd(SP, 6), 19: cd(HR, 7), 20: cd(DI, 8) });
  const usedM = new Set([cd(SP, 6), cd(HR, 7), cd(DI, 8), cd(SP, 5)]);
  const mFill = takeUnused(usedM, 21);
  const miniDeal = craft({ tab: miniSpec, w: [...mFill, cd(SP, 5)], s: [], score: 0, streak: 0, bs: 0, redeals: 2, started: false });
  await setStats({ played: 4, won: 2, best: 116, bestStreak: 5 });
  await load(miniDeal);
  ok((await domOk()).join(',') === '18', 'mini deal: waste 5♠ offers only the base 6♠');
  await clickIdx(18);
  await page.waitForTimeout(20);
  await clickIdx(19);
  await page.waitForTimeout(20);
  wst = await getStats();
  ok((await getState()).bs === 2 && wst.bestStreak === 5, 'a chain of 2 does not lower the recorded best chain of 5');
  await clickIdx(20);
  await page.waitForSelector('.result__title', { timeout: 4000 });
  await page.waitForTimeout(140);
  ws = await getState();
  ok(ws.sc === 56 && ws.won === true && (await overlayStats()).Score === '56', 'clearing base cards only: 1 + 2 + 3 + 50 = 56');
  wst = await getStats();
  ok(wst.best === 116 && wst.won === 3 && wst.played === 4 && wst.bestStreak === 5, `a lower-scoring win keeps best 116 and records the win (${JSON.stringify(wst)})`);
  await page.click('.result .btn--primary'); // Deal again
  await page.waitForFunction(() => !document.querySelector('.result'));
  ok((await getState()).t.filter((v) => v >= 0).length === 28 && (await getState()).s.length === 24 && (await getStats()).played === 5 && (await page.locator('.tp-stock.is-has').count()) === 1, 'Deal again from the win overlay starts a fresh deal and counts it');

  /* ============================================================
     7. Hints, keyboard parity, focus + aria
     ============================================================ */
  await setStats({ played: 5, won: 3, best: 116, bestStreak: 5 });
  await load(chainDeal);
  await page.keyboard.press('h');
  let hints = await page.evaluate(() => Array.from(document.querySelectorAll('.tp-tab.is-hint')).map((e) => Number(e.dataset.i)));
  ok(hints.length === 1 && [19, 21, 23].includes(hints[0]) && (await status()).startsWith('Hint: play ' + cn(chainDeal.t[hints[0]])), `H highlights one playable card (${hints.join(',')}) and explains it`);
  ok((await getState()).hints === 1 && (await page.locator('[data-hint]').textContent()).trim() === 'Hint (2)', 'one hint spent leaves 2 for this deal');
  await page.waitForTimeout(2300);
  ok((await page.locator('.tp-tab.is-hint').count()) === 0, 'the hint clears itself after a couple of seconds');
  await page.click('[data-hint]');
  ok((await page.locator('.tp-tab.is-hint').count()) === 1 && (await getState()).hints === 2 && (await page.locator('[data-hint]').textContent()).trim() === 'Hint (1)', 'the Hint button works the same way and uses the second hint');
  await page.click('[data-hint]');
  ok((await getState()).hints === 3 && (await page.locator('[data-hint]').textContent()).trim() === 'Hint (0)' && await page.locator('[data-hint]').isDisabled(), 'third hint exhausts the deal budget and disables the button');
  ok((await page.locator('.tp-tab.is-hint').count()) === 1 && (await status()).startsWith('Hint: play '), 'the third hint still highlights a playable card');
  await page.evaluate(() => document.querySelector('[data-hint]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  ok((await getState()).hints === 3 && (await page.locator('.tp-tab.is-hint').count()) === 0 && (await status()).includes('No hints left for this deal'), 'a fourth hint click is refused without changing the budget');

  // Hint when no peak card fits → stock, then recycle.
  const hintStockDeal = craft({ tab: loseTab, w: [...loseFill, cd(CL, 2), cd(CL, 3), cd(CL, 4), cd(CL, 5)], s: [cd(CL, 6)], score: 0, streak: 0, redeals: 2, started: false });
  await load(hintStockDeal);
  await page.keyboard.press('h');
  ok((await page.locator('.tp-stock.is-hint').count()) === 1 && (await status()).includes('Turn the top stock card'), 'with no fit and cards in stock, Hint points at the stock');
  await clickStock();
  await page.keyboard.press('h');
  ok((await page.locator('.tp-stock.is-recycle.is-hint').count()) === 1 && (await status()).includes('recycle'), 'with the stock empty, Hint points at the recycle');

  // Keyboard: Enter/Space on a focused card plays it; stock Space only from the page.
  await load(chainDeal);
  await page.locator('.tp-tab[data-i="19"]').focus();
  await page.keyboard.press('Enter');
  let kb = await getState();
  ok(kb.t[19] === -1 && kb.w[kb.w.length - 1] === cd(SP, 6) && kb.sc === 1, 'Enter on a focused card button plays it');
  await page.locator('.tp-tab[data-i="20"]').focus();
  await page.keyboard.press('Space');
  kb = await getState();
  ok(kb.t[20] === -1 && kb.w[kb.w.length - 1] === cd(SP, 7) && kb.sc === 3 && kb.s.length === 23, 'Space on a focused card button activates that card instead of drawing from the stock');
  await page.keyboard.press('Escape');
  await page.keyboard.press('u');
  await page.keyboard.press('u');
  ok((await getState()).sc === 0 && (await getState()).t[19] === cd(SP, 6), 'U undoes two keyboard plays');
  await page.locator('.tp-tab[data-i="19"]').focus();
  ok((await page.evaluate(() => document.activeElement && document.activeElement.dataset.i)) === '19' && (await page.locator('.tp-tab[data-i="19"]').getAttribute('tabindex')) === '0', 'open card buttons are keyboard focusable (tabindex 0)');
  await page.keyboard.press('n');
  const kbNew = await getState();
  ok(kbNew.t.filter((v) => v >= 0).length === 28 && kbNew.s.length === 24 && kbNew.w.length === 0 && kbNew.sc === 0 && (await page.locator('[data-undo]').isDisabled()), 'N starts a new deal from the keyboard');

  /* ============================================================
     8. Tab-hidden pause, invalid state fallback
     ============================================================ */
  const pauseDeal = craft({ tab: { ...topCards, ...row2, ...base }, w: [cd(SP, 5)], score: 4, streak: 2, ms: 5000, redeals: 2, started: true });
  await load(pauseDeal);
  const tp1 = (await hud()).time;
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(1300);
  const tp2 = (await hud()).time;
  ok(tp2 === tp1, `timer pauses while the tab is hidden (${tp1} → ${tp2})`);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(1300);
  const tp3 = (await hud()).time;
  ok(tp3 !== tp2, `timer resumes when the tab is visible again (${tp2} → ${tp3})`);

  await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ v: 1, t: [1, 2], s: [], w: [], r: 9, sc: -4 })), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(80);
  const recovered = await getState();
  ok(recovered.t.length === 28 && recovered.t.filter((v) => v >= 0).length === 28 && recovered.s.length === 24 && recovered.r === 2 && recovered.sc === 0 && (await page.locator('.tp-tab:not(.is-gone)').count()) === 28, 'a corrupt saved state is rejected and a fresh deal is dealt');
  ok((await page.locator('.result__title').count()) === 0, 'no overlay appears for a recovered deal');

  /* ============================================================
     9. Showcase (mid-game), dark theme and mobile layout (390×844)
     ============================================================ */
  const showSpec = {
    0: cd(DI, 12), 1: cd(DI, 1), 2: cd(HR, 3),
    3: cd(CL, 3), 4: cd(HR, 1), 5: cd(HR, 11), 6: cd(CL, 11), 7: cd(SP, 1), 8: cd(HR, 4),
    9: cd(DI, 5), 10: cd(DI, 11), 11: cd(CL, 4), 12: cd(DI, 7), 13: cd(SP, 11), 14: cd(HR, 12), 15: cd(CL, 13), 16: cd(CL, 12), 17: cd(HR, 10),
    18: -1, 19: cd(HR, 6), 20: cd(CL, 7), 21: -1, 22: -1, 23: -1, 24: cd(SP, 9), 25: -1, 26: -1, 27: cd(DI, 13),
  };
  const showWaste = [cd(CL, 1), cd(CL, 2), cd(SP, 3), cd(SP, 4), cd(SP, 5), cd(SP, 6), cd(CL, 8), cd(SP, 7), cd(HR, 7), cd(SP, 8), cd(DI, 8), cd(HR, 9), cd(DI, 9), cd(CL, 10), cd(SP, 10), cd(CL, 6), cd(HR, 8)];
  const showDeal = craft({ tab: showSpec, w: showWaste, score: 132, streak: 2, bs: 4, ms: 74000, redeals: 2, started: true });
  await setStats({ played: 7, won: 3, best: 210, bestStreak: 9 });
  await load(showDeal);
  ok((await domOk()).join(',') === '12,20,24' && (await page.locator('.tp-tab.is-down').count()) === 15 && (await page.locator('.tp-tab:not(.is-gone):not(.is-down)').count()) === 7, 'showcase mid-game: 7 open cards, 15 still covered, waste 8♥ offers 7♣, 7♦ and 9♠');
  await checkModel(showDeal, 'showcase');
  const showFit = await page.evaluate(() => { const g = document.querySelector('.g-tripeaks').getBoundingClientRect(); const f = document.querySelector('.tp__foot').getBoundingClientRect(); return { gb: Math.round(g.bottom), fh: Math.round(f.height) }; });
  ok(showFit.gb <= 800 && showFit.fh <= 26, `showcase game stays above the fold with a single-line footer (bottom ${showFit.gb}, footer ${showFit.fh}px)`);
  h = await hud();
  ok(h.score === '132' && h.best === '210' && h.redeals === '2' && h.stockBadge === '13' && h.stats === 'Played 7 · Won 3 · Best chain 9', `showcase HUD matches the crafted state (${JSON.stringify(h)})`);
  await top();
  await shot('mid');

  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(320);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  await top();
  await shot('dark');
  const darkColors = await page.evaluate(() => {
    const b = getComputedStyle(document.querySelector('.tp__board')).backgroundColor;
    const f = getComputedStyle(document.querySelector('.tp-tab.is-ok .tp-card__front')).backgroundColor;
    return { board: b, card: f };
  });
  ok(darkColors.board === 'rgb(18, 18, 17)' && darkColors.card === 'rgb(235, 231, 220)', `dark theme keeps bone cards on a charcoal table (${darkColors.board} / ${darkColors.card})`);
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(250);

  // Mobile 390×844.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(350);
  let m = await page.evaluate(() => {
    const g = document.querySelector('.g-tripeaks').getBoundingClientRect();
    const b = document.querySelector('.tp__board').getBoundingClientRect();
    const c = document.querySelector('.tp-tab').getBoundingClientRect();
    const base = Array.from(document.querySelectorAll('.tp-tab')).filter((e) => Number(e.dataset.i) >= 18).map((e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; });
    const b9 = document.querySelector('.tp-tab[data-i="9"]').getBoundingClientRect();
    const st = document.querySelector('.tp-stock').getBoundingClientRect();
    const ws = document.querySelector('.tp-waste').getBoundingClientRect();
    const font = parseFloat(getComputedStyle(document.querySelector('.tp-face__ix b')).fontSize);
    const cardFont = parseFloat(getComputedStyle(document.querySelector('.tp-face__ix i')).fontSize);
    return {
      sw: document.documentElement.scrollWidth, iw: window.innerWidth, gb: Math.round(g.bottom), bb: Math.round(b.bottom), bl: b.left, br: b.right, bt: b.top, bb2: b.bottom,
      cw: +c.width.toFixed(1), ch: +c.height.toFixed(1), font, cardFont, base: base.map((r) => ({ ...r, l: +r.l.toFixed(1), r: +r.r.toFixed(1), t: Math.round(r.t) })),
      stockL: st.left, stockR: st.right, stockB: st.bottom, wasteL: ws.left, wasteR: ws.right, wasteB: ws.bottom, b9t: b9.top, b9r: b9.right,
    };
  });
  ok(m.sw <= m.iw, 'no horizontal overflow at 390×844');
  ok(m.gb <= 844, `whole game fits above the fold at 390×844 (bottom ${m.gb})`);
  ok(m.cw >= 36 && m.cw <= 42, `mobile cards stay readable at ~36–42px wide (${m.cw}×${m.ch})`);
  ok(m.font >= 11 && m.cardFont >= 8.5, `card rank and suit corner stay legible on mobile (${m.font.toFixed(1)}px / ${m.cardFont.toFixed(1)}px)`);
  ok(m.base[0].l >= m.bl - 0.5 && m.base[9].r <= m.br + 0.5 && m.base.every((r, k) => k === 0 || (r.l > m.base[k - 1].l && r.l < m.base[k - 1].r)), 'all ten base cards fit across the board and overlap slightly on mobile');
  ok(m.stockL >= m.bl && m.stockR <= m.br && m.wasteR <= m.br && m.stockB <= m.bb2 && m.wasteB <= m.bb2, 'stock and waste stay inside the mobile board');
  ok(await page.locator('[data-new]').isVisible() && await page.locator('[data-undo]').isVisible() && await page.locator('[data-hint]').isVisible(), 'HUD controls stay visible on mobile');
  await top();
  await shot('mobile');

  // Tap a card and the stock on mobile.
  await clickIdx(12, 0.5, 0.3);
  let ms1 = await getState();
  ok(ms1.t[12] === -1 && ms1.w[ms1.w.length - 1] === cd(DI, 7) && ms1.sc === 135 && ms1.k === 3, 'tapping 7♦ on 8♥ on mobile plays it: score 132 + 3 (chain) = 135');
  await checkModel(ms1, 'mobile after tap');
  h = await hud();
  await clickStock();
  const ms2 = await getState();
  ok(ms2.s.length === 12 && ms2.w.length === 19 && ms2.k === 0 && ms2.sc === 135 && (await hud()).stockBadge === '12', `tapping the stock turns a card and resets the chain (stock ${ms2.s.length}, waste ${ms2.w.length})`);
  await top();
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(300);
  await top();
  await shot('mobile-dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);

  // Overlay on a phone: a cleared board shows the result panel fully inside the viewport and the game area.
  await setStats({ played: 12, won: 4, best: 210, bestStreak: 9 });
  await load(winDeal);
  for (const i of [0, 1, 2]) { await clickIdx(i, 0.5, 0.3); await page.waitForTimeout(25); }
  await page.waitForSelector('.result__title', { timeout: 4000 });
  await page.waitForTimeout(160);
  const mOv = await page.evaluate(() => {
    const p = document.querySelector('.result__panel').getBoundingClientRect();
    const g = document.querySelector('.g-tripeaks').getBoundingClientRect();
    const o = document.querySelector('.tp__overlay').getBoundingClientRect();
    return { pl: Math.round(p.left), pr: Math.round(p.right), pt: Math.round(p.top), pb: Math.round(p.bottom), gl: Math.round(g.left), gr: Math.round(g.right), gt: Math.round(g.top), gb: Math.round(g.bottom), ol: Math.round(o.left), ot: Math.round(o.top), ob: Math.round(o.bottom) };
  });
  ok(mOv.pt >= 0 && mOv.pb <= 844 && mOv.pl >= 0 && mOv.pr <= 390 && mOv.pl >= mOv.gl - 1 && mOv.pr <= mOv.gr + 1, `mobile result panel fits the viewport and stays within the game width (${JSON.stringify(mOv)})`);
  ok(mOv.ol <= mOv.gl + 1 && mOv.ot <= mOv.gt + 1 && mOv.ob >= mOv.gb - 1 && mOv.ob <= 844, 'mobile overlay backdrop covers the HUD, table and foot and stays above the fold');
  await top();
  await shot('mobile-win');
  await page.click('.result .btn--ghost');
  await page.waitForFunction(() => !document.querySelector('.result'));
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(300);

  /* ============================================================
     10. Real-click greedy play-through to an end state + New deal button
     ============================================================ */
  await setStats({ played: 7, won: 3, best: 210, bestStreak: 9 });
  await load(showDeal);
  let steps = 0, conserved = true, badState = '';
  while (steps < 160 && (await page.locator('.result__title').count()) === 0) {
    const okIdx = await domOk();
    if (okIdx.length) {
      const b = await box(`.tp-tab[data-i="${okIdx[0]}"]`);
      await page.mouse.click(b.x + b.width * 0.3, b.y + b.height * 0.5);
    } else {
      const stBtn = page.locator('.tp-stock');
      if (await stBtn.isDisabled()) break;
      const b = await box('.tp-stock');
      await page.mouse.click(b.x + b.width * 0.25, b.y + b.height * 0.3);
    }
    steps++;
    await page.waitForTimeout(20);
    const s = await getState();
    const cards = totalIn(s);
    if (cards.length !== 52 || new Set(cards).size !== 52) { conserved = false; badState = 'cards not unique at step ' + steps; break; }
    if (s.k < 0 || s.r < 0 || s.r > 2 || s.sc < 0 || s.s.length + s.w.length + s.t.filter((v) => v >= 0).length !== 52) { conserved = false; badState = 'inconsistent totals at step ' + steps; break; }
  }
  ok(conserved, 'greedy real-click play-through keeps 52 unique cards and consistent piles at every step' + (badState ? ' — ' + badState : ''));
  await page.waitForSelector('.result__title', { timeout: 4000 });
  await page.waitForTimeout(160);
  const endSt = await getState();
  const endTitle = await overlayTitle();
  ok(steps >= 10 && endSt.over === true && (endTitle === 'All three peaks cleared.' || endTitle === 'Stuck in the peaks.'),
    `greedy play-through reached an end state after ${steps} real clicks: "${endTitle}" (score ${endSt.sc}, ${endSt.t.filter((v) => v >= 0).length} cards left)`);
  ok(endSt.won === (endTitle === 'All three peaks cleared.') && endSt.t.filter((v) => v >= 0).length === (endSt.won ? 0 : endSt.t.filter((v) => v >= 0).length), 'win overlay matches the cleared board; otherwise cards remain');
  const endStats = await getStats();
  ok(endStats.played === 7 && endStats.won === 3 + (endSt.won ? 1 : 0), `stats after the play-through: played 7, won ${endStats.won}`);
  await page.click('.result .btn--primary');
  await page.waitForFunction(() => !document.querySelector('.result'));
  const post = await getState();
  ok(post.t.filter((v) => v >= 0).length === 28 && post.s.length === 24 && post.sc === 0 && post.won === false && (await getStats()).played === 8, 'primary overlay action deals a fresh game and counts it');

  // New deal button mid-game.
  await clickIdx(18);
  await page.waitForTimeout(30);
  ok((await getState()).w.length === 1, 'a card has been played before New deal');
  await page.click('[data-new]');
  const nd = await getState();
  const ndh = await hud();
  ok(nd.t.filter((v) => v >= 0).length === 28 && nd.s.length === 24 && nd.w.length === 0 && nd.sc === 0 && nd.ms === 0 && nd.r === 2 && (await page.locator('[data-undo]').isDisabled()) && ndh.stockBadge === '24',
    `New deal button resets the table, HUD and undo history (t ${nd.t.filter((v) => v >= 0).length}, s ${nd.s.length}, w ${nd.w.length}, sc ${nd.sc}, ms ${nd.ms}, r ${nd.r}, badge ${ndh.stockBadge}, undo ${await page.locator('[data-undo]').isDisabled()})`);
  const ndStats = await getStats();
  ok(ndStats.played === 9 && ndStats.best === endStats.best && ndStats.best === Math.max(210, endSt.sc) && ndStats.bestStreak === Math.max(9, endSt.bs),
    `New deal keeps best score and best chain (${JSON.stringify(ndStats)})`);
}
