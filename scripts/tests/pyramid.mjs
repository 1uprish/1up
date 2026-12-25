// Per-game test module for Pyramid Solitaire. Runs inside the WIP harness and inside `npm run test`.
// Contract: export default async function ({ page, ok, shot, url, slug }) — page is already on the game.
// Deterministic: rule checks load crafted deals through the persisted UP.store('pyramid') state keys.
export default async function ({ page, ok, shot }) {
  const KEY = '1up:v1:pyramid:state';
  const SKEY = '1up:v1:pyramid:stats';
  const SP = 0, HR = 1, DI = 2, CL = 3;
  const cd = (s, r) => s * 13 + (r - 1);
  const rk = (c) => (c % 13) + 1;
  const RN = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const SN = ['♠', '♥', '♦', '♣'];
  const cn = (c) => RN[rk(c)] + SN[Math.floor(c / 13)];
  const fmtT = (sec) => Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');

  /* ---------- rule model (independent from the game code) ---------- */
  const ROW = [], COVER = [];
  (function () { let i = 0; for (let r = 0; r < 7; r++) for (let c = 0; c <= r; c++, i++) { ROW[i] = r; COVER[i] = r < 6 ? [i + r + 1, i + r + 2] : []; } })();
  const exposedM = (st, i) => st.t[i] >= 0 && COVER[i].every((j) => st.t[j] < 0);
  const wtM = (st) => (st.w.length ? st.w[st.w.length - 1] : -1);
  const exposedListM = (st) => { const out = []; for (let i = 0; i < 28; i++) if (exposedM(st, i)) out.push(i); return out; };
  const coveredListM = (st) => { const out = []; for (let i = 0; i < 28; i++) if (st.t[i] >= 0 && !exposedM(st, i)) out.push(i); return out; };
  function expectOk(st, sel) {
    const tabs = [], wt = wtM(st);
    let waste = false;
    if (sel) {
      if (sel.p === 't') {
        const sr = rk(st.t[sel.i]);
        for (let i = 0; i < 28; i++) if (i !== sel.i && exposedM(st, i) && rk(st.t[i]) + sr === 13) tabs.push(i);
        if (wt >= 0 && rk(wt) + sr === 13) waste = true;
      } else {
        for (let i = 0; i < 28; i++) if (exposedM(st, i) && rk(st.t[i]) + rk(wt) === 13) tabs.push(i);
      }
    } else {
      if (wt >= 0 && rk(wt) === 13) waste = true;
      const ex = exposedListM(st);
      for (const i of ex) {
        if (rk(st.t[i]) === 13 || (wt >= 0 && rk(st.t[i]) + rk(wt) === 13)) tabs.push(i);
        for (const j of ex) if (j > i && rk(st.t[i]) + rk(st.t[j]) === 13) { tabs.push(i); tabs.push(j); }
      }
    }
    return { tabs: [...new Set(tabs)].sort((a, b) => a - b), waste };
  }
  function findMoveM(st) {
    const wt = wtM(st), ex = exposedListM(st);
    if (wt >= 0 && rk(wt) === 13) return [{ p: 'w' }];
    for (const i of ex) if (rk(st.t[i]) === 13) return [{ p: 't', i }];
    for (let a = 0; a < ex.length; a++) for (let b = a + 1; b < ex.length; b++) if (rk(st.t[ex[a]]) + rk(st.t[ex[b]]) === 13) return [{ p: 't', i: ex[a] }, { p: 't', i: ex[b] }];
    if (wt >= 0) for (const i of ex) if (rk(st.t[i]) + rk(wt) === 13) return [{ p: 'w' }, { p: 't', i }];
    return [];
  }

  /* ---------- state crafting + helpers ---------- */
  function py(o = {}) {
    const spec = o.tab || {};
    const t = new Array(28).fill(undefined);
    for (const k of Object.keys(spec)) t[Number(k)] = spec[k];
    const w = (o.w || []).slice();
    const sTop = (o.s || []).slice();
    if (w.length + sTop.length > 24) throw new Error('crafted deal puts more than 24 cards in stock + waste');
    const explicit = [...t.filter((v) => v !== undefined && v >= 0), ...w, ...sTop];
    const used = new Set(explicit);
    if (used.size !== explicit.length) throw new Error('crafted deal repeats a card');
    const pool = [];
    for (let i = 0; i < 52; i++) if (!used.has(i)) pool.push(i);
    for (let i = 0; i < 28; i++) if (t[i] === undefined) t[i] = pool.pop();
    if (t.some((v) => v === undefined)) throw new Error('crafted pyramid has empty slots');
    // The 24 stock cards sit at the bottom of the stock (unused pool cards represent cards already cleared from the stock/waste).
    const room = 24 - w.length - sTop.length;
    const bottom = room > 0 ? pool.slice(-room) : [];
    const s = [...bottom, ...sTop];
    return {
      v: 1, t, s, w,
      r: o.redeals === undefined ? 2 : o.redeals,
      sc: o.score || 0, mv: o.moves || 0, ms: o.ms || 0,
      started: o.started !== false, won: !!o.won, over: !!o.over, hist: o.hist || [],
    };
  }
  function baseOnly(cards, extra = {}) {
    const o = {};
    for (let i = 0; i < 21; i++) o[i] = -1;
    for (let i = 21; i < 28; i++) o[i] = -1;
    for (const k of Object.keys(cards)) o[Number(k)] = cards[k];
    return Object.assign(o, extra);
  }
  const restCards = (usedList) => { const u = new Set(usedList); const out = []; for (let i = 0; i < 52; i++) if (!u.has(i)) out.push(i); return out; };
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
    left: (await page.locator('[data-left]').textContent()).trim(),
    moves: (await page.locator('[data-moves]').textContent()).trim(),
    redealsLabel: (await page.locator('[data-redeals-label]').textContent()).trim(),
    stats: (await page.locator('[data-stats]').textContent()).trim(),
    stockBadge: (await page.locator('.py-stock__n').textContent()).trim(),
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
  async function clickIdx(i, fx = 0.5, fy = 0.5) {
    const b = await box(`.py-tab[data-i="${i}"]`);
    await page.mouse.click(b.x + b.width * fx, b.y + b.height * fy);
  }
  async function clickSel(sel, fx = 0.5, fy = 0.5) {
    const b = await box(sel);
    await page.mouse.click(b.x + b.width * fx, b.y + b.height * fy);
  }
  const clickStock = () => clickSel('.py-stock', 0.3, 0.3);
  const clickWaste = () => clickSel('.py-waste', 0.5, 0.5);
  const domOk = () => page.evaluate(() => Array.from(document.querySelectorAll('.py-tab.is-ok')).map((e) => Number(e.dataset.i)).sort((a, b) => a - b));
  const selIdx = () => page.evaluate(() => { const e = document.querySelector('.py-tab.is-sel'); return e ? Number(e.dataset.i) : -1; });
  const wasteSel = () => page.locator('.py-waste.is-sel').count();
  const top = () => page.evaluate(() => window.scrollTo(0, 0));
  const status = () => page.locator('[data-status]').textContent();
  const overlayTitle = () => page.locator('.result__title').textContent();
  const overlayStats = () => page.evaluate(() => Object.fromEntries(Array.from(document.querySelectorAll('.result__stat')).map((r) => [r.querySelector('dt').textContent, r.querySelector('dd').textContent])));
  const allIn = (st) => [...st.t.filter((v) => v >= 0), ...st.s, ...st.w];
  async function checkModel(st, label, sel = null) {
    const dom = await page.evaluate(() => ({
      ok: Array.from(document.querySelectorAll('.py-tab.is-ok')).map((e) => Number(e.dataset.i)).sort((a, b) => a - b),
      open: Array.from(document.querySelectorAll('.py-tab:not(.is-covered):not(.is-gone)')).map((e) => Number(e.dataset.i)).sort((a, b) => a - b),
      sel: (() => { const e = document.querySelector('.py-tab.is-sel'); return e ? Number(e.dataset.i) : -1; })(),
      wasteOk: document.querySelectorAll('.py-waste.is-ok').length === 1,
      wasteSel: document.querySelectorAll('.py-waste.is-sel').length === 1,
      wasteEmpty: document.querySelectorAll('.py-waste.is-empty').length === 1,
    }));
    const exp = expectOk(st, sel);
    const expOpen = exposedListM(st).sort((a, b) => a - b);
    const expWasteSel = !!(sel && sel.p === 'w');
    ok(JSON.stringify(dom.ok) === JSON.stringify(exp.tabs) && JSON.stringify(dom.open) === JSON.stringify(expOpen) && dom.sel === (sel && sel.p === 't' ? sel.i : -1) && dom.wasteOk === exp.waste && dom.wasteSel === expWasteSel && dom.wasteEmpty === (st.w.length === 0),
      `${label}: highlights, selection and exposed cards match the rules (ok [${exp.tabs.join(',')}]${exp.waste ? ' + waste' : ''}; open ${expOpen.length})`);
  }

  /* ============================================================
     1. Fresh deal + layout at 1280×800
     ============================================================ */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(90);

  ok((await page.locator('[data-game="pyramid"]').count()) === 1, 'root [data-game="pyramid"] renders');
  ok((await page.locator('.py-tab').count()) === 28, '28 pyramid card buttons exist');
  ok((await page.locator('.py-tab:not(.is-covered):not(.is-gone)').count()) === 7, 'only the seven base cards start exposed');
  ok((await page.locator('.py-tab.is-covered').count()) === 21, 'the other 21 pyramid cards start covered');
  ok((await page.locator('.py-tab.is-covered:not([disabled])').count()) === 0, 'covered cards are disabled');
  let baseEnabled = [];
  for (let i = 21; i < 28; i++) if (!(await page.locator(`.py-tab[data-i="${i}"]`).isDisabled())) baseEnabled.push(i);
  ok(baseEnabled.join(',') === '21,22,23,24,25,26,27', 'the bottom row (indices 21–27) is enabled');
  let h = await hud();
  ok(h.score === '0' && h.best === '0' && h.time === '0:00' && h.left === '28' && h.moves === '0' && h.stats === 'Played 1 · Won 0' && h.stockBadge === '24', `HUD starts at 0 / best 0 / 0:00 / 28 left / 0 moves / 24 stock (${JSON.stringify(h)})`);
  ok(h.redealsLabel === '2 redeals left', 'centre readout shows two redeals left');
  ok((await page.locator('.py-waste.is-empty').count()) === 1 && (await page.locator('.py-waste').isDisabled()), 'waste starts empty and inactive');
  ok(!(await page.locator('.py-stock').isDisabled()) && (await page.locator('.py-stock.is-has').count()) === 1, 'stock is face down and active');
  ok(await page.locator('[data-undo]').isDisabled(), 'undo is disabled at the start');
  let st0 = await getState();
  ok(st0 && st0.v === 1 && st0.t.length === 28 && st0.t.every((v) => v >= 0) && st0.s.length === 24 && st0.w.length === 0 && st0.r === 2 && st0.sc === 0 && st0.mv === 0, 'fresh deal persisted: 28 face-up pyramid cards, 24 stock, empty waste, 2 redeals');
  ok(allIn(st0).length === 52 && new Set(allIn(st0)).size === 52, 'all 52 cards are unique in the saved deal');
  let stats0 = await getStats();
  ok(stats0.played === 1 && stats0.won === 0 && stats0.best === 0 && stats0.bestTime === 0, 'stats start at played 1, won 0, best 0, best time 0');
  await checkModel(st0, 'fresh deal');

  const fit = await page.evaluate(() => {
    const g = document.querySelector('.g-pyramid').getBoundingClientRect();
    const b = document.querySelector('.py__board').getBoundingClientRect();
    const cards = [];
    for (let i = 0; i < 28; i++) { const r = document.querySelector(`.py-tab[data-i="${i}"]`).getBoundingClientRect(); cards.push({ i, l: +r.left.toFixed(1), r: +r.right.toFixed(1), t: +r.top.toFixed(1), b: +r.bottom.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }); }
    const s = document.querySelector('.py-stock').getBoundingClientRect();
    const w = document.querySelector('.py-waste').getBoundingClientRect();
    return { sw: document.documentElement.scrollWidth, iw: window.innerWidth, gb: Math.round(g.bottom), bl: b.left, br: b.right, bt: b.top, bb: b.bottom, cards, stock: { l: s.left, r: s.right, b: s.bottom }, waste: { l: w.left, r: w.right, b: w.bottom } };
  });
  ok(fit.sw <= fit.iw, 'no horizontal overflow at 1280×800');
  ok(fit.gb <= 800, `whole game fits above the fold at 1280×800 (bottom ${fit.gb})`);
  const c0 = fit.cards[0];
  ok(c0.w >= 62 && c0.w <= 72, `desktop pyramid cards are ~67px wide (${c0.w}×${c0.h})`);
  ok(c0.h >= c0.w * 1.22 && c0.h <= c0.w * 1.34, 'cards keep a card-like aspect ratio');
  const rowsOk = (() => {
    const rows = [];
    for (let r = 0; r < 7; r++) rows.push(fit.cards.filter((c) => ROW[c.i] === r));
    return rows.every((row, r) => row.length === r + 1 && new Set(row.map((c) => Math.round(c.t))).size === 1 && row.every((c, k) => k === 0 || c.l > row[k - 1].l));
  })();
  ok(rowsOk, 'seven rows hold 1, 2, 3, 4, 5, 6 and 7 cards on distinct rows, left to right');
  ok(fit.cards.slice(1).every((c) => c.t > fit.cards[c.i - 1].t - 0.01) && fit.cards[0].t < fit.cards[21].t, 'rows descend from the apex (index 0) to the base (index 21)');
  const base = fit.cards.slice(21);
  ok(Math.abs((base[0].l + base[6].r) / 2 - (c0.l + c0.r) / 2) < 1.5, 'the base row and the apex share a centre line');
  ok(base[0].l >= fit.bl && base[6].r <= fit.br && base[6].r - base[0].l > (fit.br - fit.bl) * 0.95, 'seven base cards span the board width');
  const strip = (fit.cards[1].t - fit.cards[0].t) / c0.h;
  ok(strip >= 0.38 && strip <= 0.45 && strip < 1, `each row shows about 42% of the card height before the next row overlaps it (${(strip * 100).toFixed(0)}%)`);
  const overlap = (() => { const upper = fit.cards[0], left = fit.cards[1], right = fit.cards[2]; return left.r > upper.l && right.l < upper.r && left.t < upper.b && right.t < upper.b; })();
  ok(overlap, 'the two cards directly below the apex overlap it from the left and right');
  ok(fit.stock.b <= fit.bb && fit.waste.b <= fit.bb && fit.stock.l >= fit.bl && fit.waste.r <= fit.br, 'stock and waste sit inside the board');
  await top();
  await shot('initial');

  /* ============================================================
     2. Crafted deal: selection, deselect, Kings, pairs, undo, waste stack, draws
     ============================================================ */
  const basicsTab = {
    15: cd(HR, 10), 16: cd(CL, 12), 17: cd(DI, 4), 18: cd(DI, 13), 19: cd(CL, 8), 20: cd(SP, 5),
    21: cd(SP, 13), 22: cd(HR, 6), 23: cd(HR, 7), 24: cd(CL, 2), 25: cd(DI, 11), 26: cd(SP, 3), 27: cd(CL, 9),
  };
  const basics = py({ tab: basicsTab, w: [cd(DI, 1), cd(CL, 5)], s: [cd(HR, 4), cd(DI, 8), cd(CL, 13), cd(HR, 1)], started: false });
  await setStats({ played: 3, won: 1, best: 30, bestTime: 120 });
  await load(basics);
  ok((await domOk()).join(',') === '21,22,23,24,25', 'crafted deal: exposed K♠, the 6♥–7♥ pair and the 2♣–J♦ pair are highlighted; nothing fits 5♣ yet');
  ok((await page.locator('.py-tab[data-i="21"]').getAttribute('aria-label')) === 'K of spades, king, can be removed', 'exposed King is labelled as removable');
  ok((await page.locator('.py-tab[data-i="22"]').getAttribute('aria-label')) === '6 of hearts, pairs with an exposed card', 'exposed 6♥ is labelled as pairing with an exposed card');
  ok((await page.locator('.py-tab[data-i="19"]').getAttribute('aria-label')) === '8 of clubs, covered', 'covered 8♣ is labelled as covered');
  ok((await page.locator('.py-waste .py-face__ix b').textContent()) === '5' && (await page.locator('.py-waste .py-face__ix i').textContent()) === '♣', 'waste shows its top card 5♣');
  await checkModel(basics, 'crafted deal start');

  // Select, deselect.
  await clickIdx(22);
  ok((await selIdx()) === 22 && (await status()).includes('Selected 6♥') && (await status()).includes('7 (7)'), 'clicking 6♥ selects it and says it needs a 7');
  ok((await domOk()).join(',') === '23', 'with 6♥ selected only 7♥ is highlighted as a partner');
  await checkModel(basics, '6♥ selected', { p: 't', i: 22 });
  await clickIdx(22);
  ok((await selIdx()) === -1 && (await status()).includes('cleared') && (await domOk()).join(',') === '21,22,23,24,25', 'clicking the selected card again deselects it and restores the idle highlights');
  let bs = await getState();
  ok(bs.mv === 0 && bs.sc === 0 && bs.t[22] === cd(HR, 6), 'selecting and deselecting never changes the deal');
  await checkModel(bs, 'after deselect');

  // Clicking a King while another card is selected removes the King directly.
  await clickIdx(22);
  await clickIdx(21);
  bs = await getState();
  ok(bs.t[21] === -1 && bs.t[22] === cd(HR, 6) && bs.sc === 1 && bs.mv === 1 && (await selIdx()) === -1 && (await status()).includes('K♠ is a King'), 'clicking an exposed King removes it on its own and clears the selection (+1)');
  ok((await domOk()).join(',') === '22,23,24,25', 'after K♠ leaves, exposed pairs 6♥–7♥ and 2♣–J♦ are highlighted');
  ok(await page.locator('.py-tab[data-i="15"]').isDisabled(), '10♥ stays covered while 6♥ (its right covering card) remains');
  await checkModel(bs, 'after K♠');
  await page.click('[data-undo]');
  bs = await getState();
  ok(bs.t[21] === cd(SP, 13) && bs.sc === 0 && bs.mv === 0 && (await page.locator('[data-undo]').isDisabled()), 'undo restores the King and resets score, moves and history');

  // Wrong partner switches selection; pair 2♣ + J♦ removes both and uncovers K♦.
  await clickIdx(22);
  await clickIdx(25);
  ok((await selIdx()) === 25 && (await domOk()).join(',') === '24' && (await status()).includes('Selected J♦') && (await status()).includes('2 (2)'), 'clicking a non-matching exposed card switches the selection to it (J♦ needs a 2)');
  await clickIdx(24);
  bs = await getState();
  ok(bs.t[24] === -1 && bs.t[25] === -1 && bs.sc === 2 && bs.mv === 1 && (await selIdx()) === -1 && (await status()).includes('make 13'), '2♣ + J♦ are removed as a pair (+2 points, 1 move)');
  ok(!(await page.locator('.py-tab[data-i="18"]').isDisabled()) && (await page.locator('.py-tab[data-i="18"].is-ok').count()) === 1 && (await domOk()).join(',') === '18,21,22,23', 'removing both cards below exposes K♦ (index 18) and marks it removable');
  ok(await page.locator('.py-tab[data-i="17"]').isDisabled(), '3♦ (index 17, covered by 23 and 24) stays covered while 7♥ remains');
  await checkModel(bs, 'after J♦ + 2♣');
  await clickIdx(18);
  bs = await getState();
  ok(bs.t[18] === -1 && bs.sc === 3 && bs.mv === 2 && (await selIdx()) === -1, 'exposed K♦ is removed on its own (+1, 1 move)');
  await checkModel(bs, 'after K♦');
  await page.click('[data-undo]');
  await page.click('[data-undo]');
  bs = await getState();
  ok(bs.t[18] === cd(DI, 13) && bs.t[24] === cd(CL, 2) && bs.t[25] === cd(DI, 11) && bs.sc === 0 && bs.mv === 0 && (await page.locator('[data-undo]').isDisabled()), 'two undos restore K♦, J♦ and 2♣ and empty the history');
  ok(await page.locator('.py-tab[data-i="18"]').isDisabled() && (await page.locator('.py-tab[data-i="18"].is-covered').count()) === 1, 'K♦ is covered again after undo');
  await checkModel(bs, 'after undoing back to the start');
  await load(basics);

  // Waste selection, switching to a pyramid card, waste-first? (pyramid-first tested below), stock draw, waste top paired with Q♣, reveal under waste.
  await clickWaste();
  ok((await wasteSel()) === 1 && (await domOk()).length === 0 && (await status()).includes('Selected 5♣ from the waste'), 'clicking the waste top selects it; no exposed card makes 13 with 5♣');
  await checkModel(bs, 'waste 5♣ selected', { p: 'w' });
  await clickIdx(23); // 7♥: does not pair with 5♣ -> selection switches to it
  ok((await wasteSel()) === 0 && (await selIdx()) === 23 && (await domOk()).join(',') === '22', 'clicking 7♥ while 5♣ is selected switches the selection to 7♥ (which highlights 6♥)');
  await clickIdx(22);
  bs = await getState();
  ok(bs.t[22] === -1 && bs.t[23] === -1 && bs.sc === 2 && bs.mv === 1, '6♥ + 7♥ are removed as a pair (+2)');
  ok(!(await page.locator('.py-tab[data-i="16"]').isDisabled()) && (await page.locator('.py-tab[data-i="16"].is-covered').count()) === 0 && await page.locator('.py-tab[data-i="17"]').isDisabled(), 'Q♣ (index 16) becomes exposed; 4♦ (index 17) remains covered by 2♣');
  ok((await domOk()).join(',') === '21,24,25', 'idle highlights: K♠ plus the exposed 2♣–J♦ pair');
  await checkModel(bs, 'after 6♥ + 7♥');
  await page.keyboard.press('Space');
  bs = await getState();
  ok(bs.w[bs.w.length - 1] === cd(HR, 1) && bs.w.length === 3 && bs.s.length === 21 && bs.mv === 2 && bs.sc === 2, 'Space turns A♥ from the stock onto the waste without changing the score');
  ok((await status()).includes('Turned A♥') && (await status()).includes('Q (12)'), 'status says what the new waste card needs');
  ok((await domOk()).join(',') === '16,21,24,25', 'Q♣ is now highlighted because it pairs with the waste top A♥');
  await checkModel(bs, 'after drawing A♥');
  await clickIdx(16);
  ok((await selIdx()) === 16 && (await domOk()).length === 0 && (await page.locator('.py-waste.is-ok').count()) === 1, 'with Q♣ selected, the waste top A♥ is the highlighted partner');
  await checkModel(bs, 'Q♣ selected', { p: 't', i: 16 });
  await clickWaste();
  bs = await getState();
  ok(bs.t[16] === -1 && bs.w[bs.w.length - 1] === cd(CL, 5) && bs.w.length === 2 && bs.sc === 3 && bs.mv === 3 && (await selIdx()) === -1, 'Q♣ + waste top A♥ make 13 (+1); the card beneath (5♣) is the new waste top');
  ok((await page.locator('.py-waste .py-face__ix b').textContent()) === '5' && (await page.locator('.py-waste .py-face__ix i').textContent()) === '♣', 'waste face now shows 5♣');
  ok((await domOk()).join(',') === '21,24,25' && (await status()).includes('The waste top is now 5♣'), 'status announces the revealed waste top');
  await checkModel(bs, 'after Q♣ + A♥');
  await page.keyboard.press('Space');
  bs = await getState();
  ok(bs.w[bs.w.length - 1] === cd(CL, 13) && bs.mv === 4, 'next Space turns K♣ onto the waste');
  ok((await page.locator('.py-waste.is-ok').count()) === 1 && (await domOk()).join(',') === '21,24,25', 'a King on the waste top is highlighted as removable');
  await checkModel(bs, 'after drawing K♣');
  await clickWaste();
  bs = await getState();
  ok(bs.w[bs.w.length - 1] === cd(CL, 5) && bs.w.length === 2 && bs.sc === 3 && bs.mv === 5 && (await page.locator('.py-waste.is-ok').count()) === 0, 'clicking a waste-top King removes it alone (no score) and reveals 5♣ again');
  ok((await status()).includes('leaves the waste on its own'), 'status explains the King removal');
  await checkModel(bs, 'after removing waste King');
  await page.keyboard.press('Space');
  bs = await getState();
  ok(bs.w[bs.w.length - 1] === cd(DI, 8) && bs.mv === 6 && (await domOk()).join(',') === '21,24,25', 'drawing 8♦ leaves only the Kings and the exposed 2♣–J♦ pair highlighted (5♠ is covered)');
  ok(await page.locator('.py-tab[data-i="20"]').isDisabled(), 'covered 5♠ cannot be clicked even though it would pair with 8♦');
  await checkModel(bs, 'after drawing 8♦');
  // Covered card click is ignored.
  await clickIdx(20, 0.5, 0.1);
  const afterCov = await getState();
  ok(afterCov.mv === 6 && afterCov.t[20] === cd(SP, 5) && afterCov.w.join(',') === bs.w.join(','), 'clicking the visible strip of a covered card does nothing');
  // Keyboard undo across draws.
  await page.keyboard.press('u');
  let u1 = await getState();
  ok(u1.mv === 5 && u1.sc === 3 && u1.w[u1.w.length - 1] === cd(CL, 5) && u1.w.length === 2 && u1.s.length === 20, 'U undoes the 8♦ draw');
  await page.keyboard.press('u');
  let u2 = await getState();
  ok(u2.mv === 4 && u2.sc === 3 && u2.w[u2.w.length - 1] === cd(CL, 13) && u2.w.length === 3 && u2.s.length === 20 && u2.t[16] === -1, 'U again undoes the waste King: K♣ is back on top of the waste (8♦ is still on the stock)');
  await checkModel(u2, 'after two undos');
  await page.keyboard.press('u');
  const u3 = await getState();
  ok(u3.mv === 3 && u3.sc === 3 && u3.w[u3.w.length - 1] === cd(CL, 5) && u3.w.length === 2 && u3.s.length === 21 && u3.t[16] === -1, 'a third undo reverses the K♣ draw: 5♣ is back on top of the waste, Q♣ is still removed and K♣ is back on the stock');
  ok(await page.locator('[data-undo]').isDisabled() && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '0', 'undo disabled after 3 undos in one deal');
  await page.keyboard.press('u');
  const u4 = await getState();
  ok(u4.mv === 3 && u4.sc === 3 && u4.w[u4.w.length - 1] === cd(CL, 5), 'a fourth undo is refused');
  await checkModel(u3, 'after three undos');

  /* ============================================================
     3. Exposure ladder: every row, apex exposed only when both covering cards are gone, full win on pass 1
     ============================================================ */
  const ladder = {
    0: cd(SP, 6), 1: cd(HR, 7), 2: cd(CL, 7),
    3: cd(HR, 6), 4: cd(SP, 7), 5: cd(DI, 6),
    6: cd(CL, 5), 7: cd(CL, 8), 8: cd(HR, 5), 9: cd(HR, 8),
    10: cd(DI, 3), 11: cd(CL, 9), 12: cd(CL, 4), 13: cd(HR, 4), 14: cd(HR, 9),
    15: cd(CL, 13), 16: cd(SP, 10), 17: cd(SP, 3), 18: cd(DI, 10), 19: cd(HR, 3), 20: cd(HR, 10),
    21: cd(SP, 13), 22: cd(SP, 1), 23: cd(SP, 12), 24: cd(HR, 13), 25: cd(SP, 2), 26: cd(SP, 11), 27: cd(DI, 13),
  };
  const ladderDeal = py({ tab: ladder, w: [cd(CL, 1)], s: [cd(CL, 2), cd(DI, 2)], redeals: 2, started: false });
  await setStats({ played: 4, won: 1, best: 30, bestTime: 300 });
  await load(ladderDeal);
  ok((await page.locator('.py-tab:not(.is-covered):not(.is-gone)').count()) === 7 && (await domOk()).join(',') === '21,22,23,24,25,26,27', 'ladder start: all seven base cards are highlighted (three Kings, A♠–Q♠, 2♠–J♠ and Q♠ with the A♣ waste)');
  await checkModel(ladderDeal, 'ladder start');
  // Sequence of removals; each entry is the list of tableau indices clicked in order.
  const seq = [
    { m: [21], mv: 1, sc: 1, label: 'K♠ (King)' },
    { m: [22, 23], mv: 2, sc: 3, label: 'A♠ + Q♠' },
    { m: [15], mv: 3, sc: 4, label: 'K♣ (King)' },
    { m: [24], mv: 4, sc: 5, label: 'K♥ (King)' },
    { m: [25, 26], mv: 5, sc: 7, label: '2♠ + J♠' },
    { m: [27], mv: 6, sc: 8, label: 'K♦ (King)' },
    { m: [16, 17], mv: 7, sc: 10, label: '10♠ + 3♠' },
    { m: [18, 19], mv: 8, sc: 12, label: '10♦ + 3♥' },
    { m: [10, 20], mv: 9, sc: 14, label: '3♦ + 10♥' },
    { m: [11, 12], mv: 10, sc: 16, label: '9♣ + 4♣' },
    { m: [13, 14], mv: 11, sc: 18, label: '4♥ + 9♥' },
    { m: [6, 7], mv: 12, sc: 20, label: '5♣ + 8♣' },
    { m: [8, 9], mv: 13, sc: 22, label: '5♥ + 8♥' },
    { m: [3, 4], mv: 14, sc: 24, label: '6♥ + 7♠' },
    { m: [5, 1], mv: 15, sc: 26, label: '6♦ + 7♥' },
  ];
  for (const step of seq) {
    for (const i of step.m) await clickIdx(i);
    const s = await getState();
    ok(s.mv === step.mv && s.sc === step.sc && step.m.every((i) => s.t[i] === -1), `ladder: ${step.label} removed → moves ${step.mv}, score ${step.sc} (got ${s.mv}/${s.sc})`);
    await checkModel(s, 'ladder after ' + step.label);
  }
  let lad = await getState();
  ok(lad.t.filter((v) => v >= 0).length === 2 && lad.t[2] === cd(CL, 7) && lad.t[0] === cd(SP, 6) && lad.sc === 26 && lad.mv === 15, 'ladder: 26 of 28 cards removed in 15 moves; only 7♣ and the apex 6♠ remain');
  ok(!(await page.locator('.py-tab[data-i="2"]').isDisabled()) && await page.locator('.py-tab[data-i="0"]').isDisabled() && (await page.locator('.py-tab[data-i="0"].is-covered').count()) === 1,
    'apex (6♠) is still covered by 7♣; 7♣ (index 2) is exposed');
  ok((await domOk()).length === 0 && (await page.locator('.py-tab[data-i="2"].is-ok').count()) === 0, '7♣ is not highlighted: its partner 6♠ is covered and it does not fit the A♣ waste');
  ok((await page.locator('.result__title').count()) === 0, 'no win overlay while two pyramid cards remain');
  await clickIdx(2);
  ok((await selIdx()) === 2 && (await domOk()).length === 0 && await page.locator('.py-tab[data-i="0"]').isDisabled(), 'selecting 7♣ cannot reach the covered apex: no partner is highlighted');
  await page.keyboard.press('Escape');

  // Apex deal: two exposed cards unlock the apex King; removing it wins on pass 1.
  const apexTab = baseOnly({ 0: cd(CL, 13), 1: cd(SP, 6), 2: cd(HR, 7) });
  const apexPool = restCards([cd(CL, 13), cd(SP, 6), cd(HR, 7), cd(CL, 1)]); // 48 cards
  const apexDeal = py({ tab: apexTab, w: [...apexPool.slice(0, 23), cd(CL, 1)], s: [], redeals: 2, started: false });
  ok(apexDeal.t.filter((v) => v >= 0).length === 3 && apexDeal.w.length === 24 && apexDeal.s.length === 0 && apexDeal.w[23] === cd(CL, 1), 'crafted apex deal: 3 pyramid cards, 24-card waste topped by A♣, empty stock');
  await load(apexDeal);
  ok((await domOk()).join(',') === '1,2' && await page.locator('.py-tab[data-i="0"]').isDisabled() && (await hud()).left === '3', 'apex deal: exposed 6♠–7♥ are highlighted; the apex K♣ is covered and disabled');
  await checkModel(apexDeal, 'apex deal start');
  await clickIdx(1);
  ok((await selIdx()) === 1 && (await domOk()).join(',') === '2', 'selecting 6♠ highlights 7♥');
  await clickIdx(2);
  let lad2 = await getState();
  ok(lad2.t[1] === -1 && lad2.t[2] === -1 && lad2.sc === 2 && lad2.mv === 1 && !(await page.locator('.py-tab[data-i="0"]').isDisabled()) && (await domOk()).join(',') === '0', '6♠ + 7♥ are removed and expose the apex K♣, now highlighted as a removable King');
  await checkModel(lad2, 'apex exposed');
  await clickIdx(0);
  await page.waitForSelector('.result__title', { timeout: 4000 });
  await page.waitForTimeout(160);
  lad = await getState();
  ok(lad.t.every((v) => v === -1) && lad.mv === 2 && lad.sc === 53 && lad.won === true && lad.over === true, 'removing the apex clears the pyramid: score 3 + 50 par bonus = 53 in 2 moves');
  ok((await overlayTitle()) === 'All 28 cards cleared.', 'win overlay appears when the last pyramid card goes');
  const winText = await page.locator('.result__text').textContent();
  ok(winText.includes('pass 1 of 3') && winText.includes('bonus of 50'), `win text names the pass and par bonus (${winText})`);
  const wm = await overlayStats();
  const winSecs = Math.round(lad.ms / 1000);
  ok(wm.Score === '53' && wm.Best === '53' && wm['Pass bonus'] === '+50' && wm.Moves === '2' && wm.Time === fmtT(Math.max(1, winSecs)), `win overlay stats: 53 / best 53 / +50 / 2 moves / ${wm.Time} (ms ${lad.ms})`);
  let lstat = await getStats();
  ok(lstat.played === 4 && lstat.won === 2 && lstat.best === 53 && lstat.bestTime === Math.max(1, winSecs) && lstat.bestTime < 300, `win stats: played 4, won 2, best 53, new best time ${lstat.bestTime}s (${JSON.stringify(lstat)})`);
  h = await hud();
  ok(h.score === '53' && h.best === '53' && h.left === '0' && h.moves === '2' && (await page.locator('[data-undo]').isDisabled()), 'HUD shows 53 / best 53 / 0 left / 2 moves and undo is locked after the win');
  await top();
  await shot('win');

  // Reloading a won deal re-shows the overlay without counting the win again.
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.result__title', { timeout: 4000 });
  await page.waitForTimeout(140);
  lstat = await getStats();
  ok((await overlayTitle()) === 'All 28 cards cleared.' && lstat.played === 4 && lstat.won === 2 && lstat.best === 53 && lstat.bestTime === Math.max(1, winSecs), 'reload keeps the won overlay and stats without double-counting');
  ok((await overlayStats()).Score === '53' && await page.locator('[data-undo]').isDisabled(), 'reloaded win overlay still shows the final score and undo stays locked');
  await page.click('.result .btn--ghost'); // View board
  await page.waitForFunction(() => !document.querySelector('.result'));
  ok((await page.locator('.py-tab:not(.is-gone)').count()) === 0 && (await page.locator('.py-tab:not([disabled])').count()) === 0 && (await hud()).left === '0', 'View board closes the overlay on an empty pyramid with nothing left to select');
  await top();
  await page.click('[data-new]');
  const ndAfterWin = await getState();
  ok(ndAfterWin.t.filter((v) => v >= 0).length === 28 && ndAfterWin.s.length === 24 && ndAfterWin.w.length === 0 && ndAfterWin.sc === 0 && ndAfterWin.mv === 0 && (await hud()).left === '28' && (await page.locator('.result__title').count()) === 0, 'New deal after a win deals a fresh 28 + 24 game');
  ok((await getStats()).played === 5 && (await getStats()).won === 2, 'New deal after a win counts a game played without adding a win');

  /* ============================================================
     4. Stock recycling, redeal limit, lose overlay, pass-2 / pass-3 par bonuses
     ============================================================ */
  // 4a. Exact recycle order with a full pyramid and a 24-card waste.
  const r1tab = {}; for (let i = 0; i < 28; i++) r1tab[i] = i + 4; // ids 4..31
  const r1w = [0]; for (let i = 32; i <= 51; i++) r1w.push(i); r1w.push(1, 2, 3); // 24 cards: A♠ first, 4♣ on top
  const r1 = py({ tab: r1tab, w: r1w, s: [], redeals: 2, started: false });
  await setStats({ played: 5, won: 2, best: 78, bestTime: 12 });
  await load(r1);
  ok((await page.locator('.py-stock.is-recycle').count()) === 1 && (await page.locator('.py-stock__n').textContent()) === '×2' && !(await page.locator('.py-stock').isDisabled()), 'stock empty with redeals left offers recycling, badge ×2');
  ok((await page.locator('.py-stock').getAttribute('aria-label')).includes('turn the waste back into a stock, 2 redeals left'), 'recycle stock has an explanatory accessible name');
  h = await hud();
  ok(h.redealsLabel === 'Recycle · 2 redeals left' && h.stockBadge === '×2' && h.moves === '0' && h.left === '28', `centre readout explains the recycle (${JSON.stringify(h)})`);
  ok((await page.locator('.py-waste .py-face__ix b').textContent()) === '4' && (await domOk()).join(',') === '21', 'waste top is 4♣; only the exposed K♥ is highlighted (4♣ pairs with nothing exposed)');
  await checkModel(r1, 'recycle deal start');
  await clickWaste();
  ok((await wasteSel()) === 1, 'with the stock empty the waste still selects its top card (recycling is done from the stock)');
  await page.keyboard.press('Escape');
  ok((await wasteSel()) === 0, 'Escape clears the waste selection');
  await clickStock();
  let rc = await getState();
  ok(rc.s.length === 24 && rc.w.length === 0 && rc.r === 1 && rc.mv === 1 && rc.sc === 0, 'clicking the empty stock recycles 24 cards into the stock, uses one redeal and counts a move');
  ok(rc.s[23] === 0 && rc.s[22] === 32 && rc.s[0] === 3, 'recycled stock keeps pass order: the first-discarded A♠ is on top, then 7♦, with 4♣ at the bottom');
  ok((await hud()).stockBadge === '24' && (await hud()).redealsLabel === '1 redeal left' && (await page.locator('.py-waste.is-empty').count()) === 1, 'stock badge 24, one redeal left, waste empty again');
  await page.keyboard.press('Space');
  rc = await getState();
  ok(rc.w.length === 1 && rc.w[0] === 0 && rc.s.length === 23 && rc.s[rc.s.length - 1] === 32 && rc.mv === 2, 'after recycling the first draw is A♠, then the next card on the stock is 7♦');
  await page.keyboard.press('Space');
  rc = await getState();
  ok(rc.w[1] === 32 && rc.s.length === 22 && rc.mv === 3, 'second draw is 7♦');
  await page.keyboard.press('u'); await page.keyboard.press('u'); await page.keyboard.press('u');
  rc = await getState();
  ok(rc.s.length === 0 && rc.w.length === 24 && rc.r === 2 && rc.mv === 0 && rc.w[23] === 3 && rc.started === false && (await page.locator('[data-undo]').isDisabled()), 'three undos reverse the draws and the recycle (empty stock, 24-card waste, 2 redeals)');
  // Two passes are free; the third pass empties the stock with no redeals left.
  await clickStock(); // recycle 1
  for (let k = 0; k < 24; k++) await page.keyboard.press('Space');
  rc = await getState();
  ok(rc.s.length === 0 && rc.r === 1 && rc.w.length === 24 && rc.w[23] === 3 && rc.mv === 25 && rc.over === false && (await page.locator('.py-stock.is-recycle').count()) === 1, 'drawing all 24 cards empties the stock again with one redeal left (still recyclable, deal continues)');
  await clickStock(); // recycle 2
  rc = await getState();
  ok(rc.s.length === 24 && rc.w.length === 0 && rc.r === 0 && rc.mv === 26 && rc.s[23] === 0, 'second recycle refills the stock and leaves 0 redeals');
  for (let k = 0; k < 24; k++) await page.keyboard.press('Space');
  rc = await getState();
  ok(rc.s.length === 0 && rc.w.length === 24 && rc.r === 0 && rc.w[23] === 3 && rc.over === false, 'third pass ends with an empty stock and no redeals; the deal is not lost because K♥ is still exposed');
  ok((await page.locator('.py-stock.is-empty').count()) === 1 && (await page.locator('.py-stock').isDisabled()) && (await page.locator('.py-stock__n').textContent()) === '' && (await page.locator('.py-stock.is-recycle').count()) === 0, 'with no redeals left the stock is an empty disabled slot with no badge');
  h = await hud();
  ok(h.redealsLabel === 'no redeals left' && h.moves === '50' && h.left === '28', `readout shows no redeals left, 50 moves (${JSON.stringify(h)})`);

  // 4b. Lose condition: no pairs, no Kings, stock empty, no redeals.
  const r2Base = { 21: cd(SP, 11), 22: cd(HR, 11), 23: cd(DI, 11), 24: cd(CL, 11), 25: cd(SP, 12), 26: cd(HR, 12), 27: cd(DI, 12) };
  const r2Tab = baseOnly(r2Base);
  const r2Rest = restCards([...Object.values(r2Base), cd(CL, 5), cd(CL, 6)]); // 43 cards
  const r2W = [...r2Rest.slice(0, 22), cd(CL, 5)]; // 23 cards, top 5♣
  const r2 = py({ tab: r2Tab, w: r2W, s: [cd(CL, 6)], redeals: 0, score: 4, moves: 6, ms: 42000, started: true });
  ok(r2.t.filter((v) => v >= 0).length === 7 && r2.w.length === 23 && r2.s.length === 1 && r2.s[0] === cd(CL, 6), 'crafted lose deal: 7 J/Q base cards, 23-card waste topped by 5♣, 6♣ alone in the stock');
  await setStats({ played: 5, won: 2, best: 60, bestTime: 90 });
  await load(r2);
  ok((await page.locator('.result__title').count()) === 0 && (await hud()).stockBadge === '1' && (await domOk()).length === 0, 'lose setup: J/Q base cards, 6♣ alone in the stock, 5♣ on the waste, no highlights yet');
  ok((await page.locator('.py-tab:not(.is-covered):not(.is-gone)').count()) === 7 && (await domOk()).length === 0, 'only the seven J/Q base cards are exposed and none can pair');
  h = await hud();
  ok(h.score === '4' && h.left === '7' && h.moves === '6' && h.redealsLabel === 'no redeals left', `lose setup HUD: score 4, 7 left, 6 moves (${JSON.stringify(h)})`);
  await checkModel(r2, 'lose setup');
  await page.keyboard.press('Space');
  await page.waitForSelector('.result__title', { timeout: 4000 });
  await page.waitForTimeout(140);
  let ls = await getState();
  ok(ls.over === true && ls.won === false && ls.s.length === 0 && ls.w[ls.w.length - 1] === cd(CL, 6) && ls.mv === 7, 'turning the last stock card with no pair or King left marks the deal lost');
  ok((await overlayTitle()) === 'Out of moves.', 'lose overlay title is shown');
  const loseTxt = await page.locator('.result__text').textContent();
  ok(loseTxt.includes('6♣ on the waste') && loseTxt.includes('no exposed pair or King'), `lose overlay explains the position (${loseTxt})`);
  const lm = await overlayStats();
  ok(lm.Score === '4' && lm.Cleared === '21 of 28' && lm['Cards left'] === '7' && /^\d+:\d\d$/.test(lm.Time), `lose overlay stats: score 4, 21 of 28 cleared, 7 left (${JSON.stringify(lm)})`);
  ok((await getStats()).played === 5 && (await getStats()).won === 2 && (await getStats()).best === 60, 'losing changes neither wins nor best');
  ok(!(await page.locator('[data-undo]').isDisabled()), 'HUD undo stays available after a loss');
  await top();
  await shot('lose');
  await page.click('.result .btn--secondary'); // Undo last move
  await page.waitForFunction(() => !document.querySelector('.result'));
  ls = await getState();
  ok(ls.over === false && ls.s.length === 1 && ls.s[0] === cd(CL, 6) && ls.w[ls.w.length - 1] === cd(CL, 5) && (await hud()).stockBadge === '1' && (await page.locator('.result__title').count()) === 0, 'Undo last move from the overlay returns 6♣ to the stock and clears the loss');
  await page.keyboard.press('Space');
  await page.waitForSelector('.result__title', { timeout: 4000 });
  await page.waitForTimeout(120);
  ok((await overlayTitle()) === 'Out of moves.' && (await getState()).over === true, 'drawing the last card again loses again');
  await page.keyboard.press('u');
  await page.waitForFunction(() => !document.querySelector('.result'));
  ls = await getState();
  ok(ls.over === false && ls.s.length === 1 && ls.t[21] === cd(SP, 11) && (await page.locator('.result__title').count()) === 0, 'U on the keyboard also undoes the lost move and closes the overlay');
  await clickStock();
  await page.waitForSelector('.result__title', { timeout: 4000 });
  await page.waitForTimeout(120);
  await page.click('.result .btn--primary'); // New deal
  await page.waitForFunction(() => !document.querySelector('.result'));
  const r2fresh = await getState();
  ok(r2fresh.t.filter((v) => v >= 0).length === 28 && r2fresh.s.length === 24 && r2fresh.w.length === 0 && r2fresh.r === 2 && r2fresh.sc === 0 && r2fresh.mv === 0 && (await hud()).left === '28' && (await hud()).stockBadge === '24', 'New deal from the lose overlay deals a fresh 28 + 24 game with 2 redeals');
  ok((await getStats()).played === 6 && (await getStats()).won === 2 && (await getStats()).best === 60 && (await hud()).stats === 'Played 6 · Won 2 · Best time 1:30', 'the lost deal counts as played; footer keeps best time 1:30');

  // 4c. Win on pass 2 (+35) and pass 3 (+20) with best-score / best-time updates.
  function pairWinDeal(o) {
    // Indices 1 and 2 (row 2) are exposed because row 3 (indices 3-5) are cleared; only these two pyramid cards remain.
    const keep = { 1: cd(SP, 6), 2: cd(HR, 7) };
    const rest = restCards([...Object.values(keep), cd(CL, 5), cd(CL, 6), cd(CL, 7)]); // 47 cards
    const tab = baseOnly(keep, {});
    return py({ tab, w: [...rest.slice(0, 21), cd(CL, 5)], s: [cd(CL, 6), cd(CL, 7)], redeals: o.redeals, score: o.score, moves: o.moves, ms: o.ms, started: o.started !== false });
  }
  const pw2 = pairWinDeal({ redeals: 1, score: 4, moves: 20, ms: 30000, started: true });
  ok(pw2.t.filter((v) => v >= 0).length === 2 && pw2.w.length === 22 && pw2.s.length === 2 && pw2.s[1] === cd(CL, 7) && pw2.t[1] === cd(SP, 6) && pw2.t[2] === cd(HR, 7), 'crafted pass-2 win deal: two exposed cards 6♠ and 7♥, 22-card waste topped by 5♣, 2 cards in the stock');
  await setStats({ played: 8, won: 3, best: 90, bestTime: 20 });
  await load(pw2);
  ok((await domOk()).join(',') === '1,2' && (await hud()).left === '2' && (await page.locator('.py-tab:not(.is-gone)').count()) === 2, 'two exposed cards 6♠ and 7♥ are highlighted as a pair');
  await clickIdx(1);
  ok((await selIdx()) === 1 && (await domOk()).join(',') === '2', 'selecting 6♠ highlights 7♥');
  await clickIdx(2);
  await page.waitForSelector('.result__title', { timeout: 4000 });
  await page.waitForTimeout(140);
  let pw = await getState();
  ok(pw.won === true && pw.sc === 41 && pw.mv === 21 && (await overlayTitle()) === 'All 28 cards cleared.', 'clearing on pass 2 scores 4 + 2 cards + 35 par = 41 in 21 moves');
  let pm = await overlayStats();
  const pwSecs = Math.max(1, Math.round(pw.ms / 1000));
  ok(pm.Score === '41' && pm.Best === '90' && pm['Pass bonus'] === '+35' && pm.Moves === '21' && pm.Time === fmtT(pwSecs), `pass-2 overlay: score 41, best stays 90, +35 bonus, 21 moves, time ${pm.Time} (ms ${pw.ms})`);
  ok((await hud()).moves === '21' && (await hud()).left === '0' && (await hud()).best === '90', 'HUD shows 21 moves, 0 left and best 90 after the pass-2 win');
  let pst = await getStats();
  ok(pst.played === 8 && pst.won === 4 && pst.best === 90 && pst.bestTime === 20, `pass-2 win keeps earlier best 90 and best time 20 (${JSON.stringify(pst)})`);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.result__title', { timeout: 4000 });
  await page.waitForTimeout(140);
  ok((await overlayStats())['Pass bonus'] === '+35' && (await getStats()).won === 4, 'reloading a pass-2 win re-shows +35 without counting again');
  await page.click('.result .btn--primary'); // Play again
  await page.waitForFunction(() => !document.querySelector('.result'));
  ok((await getState()).t.filter((v) => v >= 0).length === 28 && (await getStats()).played === 9 && (await getStats()).won === 4, 'Play again after a win deals a fresh game and counts it');

  const pw3 = pairWinDeal({ redeals: 0, score: 70, moves: 30, ms: 3000, started: true });
  await setStats({ played: 9, won: 4, best: 90, bestTime: 20 });
  await load(pw3);
  await clickIdx(1);
  await clickIdx(2);
  await page.waitForSelector('.result__title', { timeout: 4000 });
  await page.waitForTimeout(140);
  pw = await getState();
  pm = await overlayStats();
  const pw3Secs = Math.max(1, Math.round(pw.ms / 1000));
  pst = await getStats();
  ok(pw.won === true && pw.sc === 92 && pw.mv === 31 && pm.Score === '92' && pm['Pass bonus'] === '+20' && pm.Best === '92' && pm.Moves === '31', 'clearing on pass 3 scores 70 + 2 + 20 par = 92 (new best) in 31 moves');
  ok(pw3Secs < 20 && pst.best === 92 && pst.bestTime === pw3Secs && pst.won === 5 && pst.played === 9, `pass-3 win sets new best 92 and best time ${pst.bestTime}s (ms ${pw.ms})`);
  ok(pm.Time === fmtT(pw3Secs) && (await hud()).best === '92' && (await hud()).stats === `Played 9 · Won 5 · Best time ${fmtT(pw3Secs)}`, 'HUD and footer pick up the new best score and best time');
  await page.click('.result .btn--primary');
  await page.waitForFunction(() => !document.querySelector('.result'));
  ok((await getStats()).played === 10, 'Play again after the pass-3 win counts another game');

  // 4d. Waste-first pair, stack reveal under the waste, pyramid pair, waste King, undo.
  const wfTab = {
    15: cd(DI, 13), 16: cd(DI, 12), 17: cd(SP, 1), 18: cd(CL, 8), 19: cd(CL, 7), 20: cd(HR, 2),
    21: cd(SP, 12), 22: cd(CL, 11), 23: cd(HR, 9), 24: cd(CL, 4), 25: cd(DI, 1), 26: cd(DI, 5), 27: cd(DI, 6),
  };
  const wf = py({ tab: wfTab, w: [cd(HR, 1), cd(CL, 1)], s: [cd(HR, 13), cd(CL, 13)], started: false });
  await load(wf);
  ok((await domOk()).join(',') === '21,23,24,25' && (await page.locator('.py-waste.is-ok').count()) === 0, 'waste-first deal: Q♠ fits the A♣ waste, 9♥–4♣ and Q♠–A♦ are exposed pairs');
  await checkModel(wf, 'waste-first deal start');
  await clickWaste();
  ok((await wasteSel()) === 1 && (await domOk()).join(',') === '21', 'selecting the waste top A♣ highlights Q♠ as its only partner');
  await checkModel(wf, 'waste A♣ selected', { p: 'w' });
  await clickIdx(21);
  let wfs = await getState();
  ok(wfs.t[21] === -1 && wfs.w.length === 1 && wfs.w[0] === cd(HR, 1) && wfs.sc === 1 && wfs.mv === 1 && (await wasteSel()) === 0, 'waste-first pair A♣ + Q♠ removes both (+1 point) and reveals A♥ beneath the waste');
  ok((await page.locator('.py-waste .py-face__ix b').textContent()) === 'A' && (await page.locator('.py-waste .py-face__ix i').textContent()) === '♥', 'waste face now shows A♥');
  ok(await page.locator('.py-tab[data-i="15"]').isDisabled() && (await domOk()).join(',') === '23,24', 'K♦ below Q♠ stays covered (J♣ remains); the exposed 9♥–4♣ pair is highlighted');
  await checkModel(wfs, 'after waste-first pair');
  await clickIdx(24);
  ok((await selIdx()) === 24 && (await domOk()).join(',') === '23', 'selecting 4♣ highlights 9♥');
  await clickIdx(23);
  wfs = await getState();
  ok(wfs.t[23] === -1 && wfs.t[24] === -1 && wfs.sc === 3 && wfs.mv === 2 && (await domOk()).length === 0 && !(await page.locator('.py-tab[data-i="17"]').isDisabled()), '4♣ + 9♥ are removed (+2) and expose A♠ (index 17) with no immediate highlights');
  await checkModel(wfs, 'after 9♥ + 4♣');
  await clickIdx(25);
  await clickWaste(); // A♦ + A♥ do not make 13 -> selection switches to the waste top
  ok((await selIdx()) === -1 && (await wasteSel()) === 1 && (await domOk()).length === 0 && (await status()).includes('It needs Q (12)'), 'clicking the waste while A♦ is selected switches the selection to the waste top A♥, which needs a Queen');
  await checkModel(wfs, 'waste A♥ selected after switch', { p: 'w' });
  await page.keyboard.press('Escape');
  ok((await wasteSel()) === 0, 'Escape clears the selection');
  await page.keyboard.press('Space');
  wfs = await getState();
  ok(wfs.w.length === 2 && wfs.w[1] === cd(CL, 13) && wfs.mv === 3 && wfs.sc === 3 && (await page.locator('.py-waste.is-ok').count()) === 1, 'drawing K♣ puts a removable King on the waste');
  await clickWaste();
  wfs = await getState();
  ok(wfs.w.length === 1 && wfs.w[0] === cd(HR, 1) && wfs.mv === 4 && wfs.sc === 3 && (await page.locator('.py-waste.is-ok').count()) === 0, 'the waste King leaves alone (+0 score), exposing A♥ again');
  await checkModel(wfs, 'after waste King');
  await page.keyboard.press('Space');
  ok((await getState()).w[1] === cd(HR, 13) && (await getState()).mv === 5, 'next stock card K♥ goes onto the waste');
  await page.keyboard.press('u'); await page.keyboard.press('u');
  wfs = await getState();
  ok(wfs.mv === 3 && wfs.sc === 3 && wfs.w.length === 2 && wfs.w[1] === cd(CL, 13) && wfs.t[23] === -1 && wfs.t[24] === -1 && wfs.over === false && (await page.locator('.py-waste.is-ok').count()) === 1,
    'two undos reverse the K♥ draw and the waste King: K♣ is back on top of the waste and highlighted as removable (moves 3)');
  await page.keyboard.press('u');
  wfs = await getState();
  ok(wfs.mv === 2 && wfs.sc === 3 && wfs.w.length === 1 && wfs.w[0] === cd(HR, 1) && wfs.t[21] === -1 && wfs.t[23] === -1 && wfs.t[24] === -1 && (await page.locator('[data-undo]').isDisabled()) && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '0', 'third undo reverses the K♣ draw and hits the 3-undo limit');
  await page.keyboard.press('u');
  ok((await getState()).mv === 2, 'a fourth undo in the same deal is refused');

  /* ============================================================
     5. Hints + keyboard parity
     ============================================================ */
  await setStats({ played: 10, won: 5, best: 92, bestTime: 8 });
  await load(basics);
  await page.keyboard.press('h');
  ok((await page.locator('.py-tab.is-hint').count()) === 1 && (await page.locator('.py-tab[data-i="21"].is-hint').count()) === 1 && (await status()) === 'Hint: K♠.', 'H highlights the exposed King K♠ and names it');
  await page.waitForTimeout(2300);
  ok((await page.locator('.py-tab.is-hint').count()) === 0, 'the hint clears itself after a couple of seconds');
  await page.click('[data-hint]');
  ok((await page.locator('.py-tab[data-i="21"].is-hint').count()) === 1 && (await getState()).hints === 2 && (await page.locator('[data-hint]').textContent()).trim() === 'Hint (1)', 'the Hint button works the same way and uses the second hint');
  await page.click('[data-hint]');
  ok((await getState()).hints === 3 && (await page.locator('[data-hint]').textContent()).trim() === 'Hint (0)' && await page.locator('[data-hint]').isDisabled(), 'third hint exhausts the deal budget and disables the button');
  await page.evaluate(() => document.querySelector('[data-hint]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  ok((await getState()).hints === 3 && (await page.locator('.py-tab.is-hint').count()) === 0 && (await status()).includes('No hints left for this deal'), 'a fourth hint click is refused without changing the budget');
  await page.keyboard.press('Escape');

  const hintDeal = py({ tab: r2Tab, w: r2W, s: [cd(CL, 6)], redeals: 2, started: false });
  await load(hintDeal);
  await page.keyboard.press('h');
  ok((await page.locator('.py-stock.is-hint').count()) === 1 && (await page.locator('.py-tab.is-hint').count()) === 0 && (await status()).includes('Turn a stock card'), 'with no pair and cards in stock, Hint points at the stock');
  const recycleHint = py({ tab: r2Tab, w: [...r2W, cd(CL, 6)], s: [], redeals: 2, started: false });
  await load(recycleHint);
  await page.keyboard.press('h');
  ok((await page.locator('.py-stock.is-recycle.is-hint').count()) === 1 && (await status()).includes('recycle the waste'), 'with the stock empty and no pair, Hint points at recycling');
  const wpBase = { 21: cd(SP, 1), 22: cd(DI, 6), 23: cd(CL, 6), 24: cd(HR, 8), 25: cd(SP, 9), 26: cd(HR, 10), 27: cd(CL, 11) };
  const wpPool = restCards([...Object.values(wpBase), cd(CL, 12)]); // 44 cards
  const wpDeal = py({ tab: baseOnly(wpBase), w: [...wpPool.slice(0, 22), cd(CL, 12)], s: [], redeals: 2, started: false });
  ok(wpDeal.w.length === 23 && wpDeal.w[22] === cd(CL, 12) && wpDeal.s.length === 1 && wpDeal.t.filter((v) => v >= 0).length === 7, 'crafted waste-pair deal: 7 exposed cards, Q♣ on the waste, one card left in the stock');
  await load(wpDeal);
  ok((await domOk()).join(',') === '21' && (await page.locator('.py-waste.is-ok').count()) === 0, 'waste-pair deal: only A♠ is highlighted (it pairs with the Q♣ waste top)');
  await page.keyboard.press('h');
  ok((await page.locator('.py-waste.is-hint').count()) === 1 && (await page.locator('.py-tab.is-hint').count()) === 1 && (await page.locator('.py-tab[data-i="21"].is-hint').count()) === 1 && (await status()) === 'Hint: Q♣ (waste top) + A♠.', 'Hint names both halves of a waste + pyramid pair');

  // Keyboard play on the basics deal.
  await load(basics);
  await page.locator('.py-tab[data-i="22"]').focus();
  await page.keyboard.press('Enter');
  ok((await selIdx()) === 22 && (await getState()).mv === 0, 'Enter on a focused exposed card selects it without changing the move count');
  await page.locator('.py-tab[data-i="23"]').focus();
  await page.keyboard.press('Enter');
  let kb = await getState();
  ok(kb.t[22] === -1 && kb.t[23] === -1 && kb.sc === 2 && kb.mv === 1 && (await selIdx()) === -1, 'Enter on the partner removes the 6♥–7♥ pair');
  await page.locator('.py-tab[data-i="24"]').focus();
  await page.keyboard.press('Space');
  kb = await getState();
  ok((await selIdx()) === 24 && kb.mv === 1 && kb.s.length === 22 && kb.w.length === 2, 'Space on a focused card button selects that card instead of turning a stock card');
  await page.keyboard.press('Escape');
  ok((await selIdx()) === -1 && (await getState()).mv === 1, 'Escape clears the selection');
  await page.keyboard.press('u');
  kb = await getState();
  ok(kb.t[22] === cd(HR, 6) && kb.t[23] === cd(HR, 7) && kb.sc === 0 && kb.mv === 0 && (await page.locator('[data-undo]').isDisabled()), 'U undoes the keyboard pair removal');
  await clickIdx(24);
  await clickIdx(25);
  ok((await getState()).mv === 1 && (await getState()).sc === 2, 'mouse pair 2♣ + J♦ is made');
  await page.keyboard.press('Meta+u');
  kb = await getState();
  ok(kb.mv === 1 && kb.t[24] === -1 && kb.t[25] === -1, 'Meta+U is ignored');
  await page.keyboard.press('u');
  ok((await getState()).mv === 0 && (await getState()).t[24] === cd(CL, 2), 'U undoes the mouse pair');
  await page.locator('.py-tab[data-i="21"]').focus();
  ok((await page.evaluate(() => document.activeElement && document.activeElement.dataset.i)) === '21' && (await page.locator('.py-tab[data-i="21"]').getAttribute('tabindex')) === '0' && (await page.locator('.py-tab[data-i="0"]').getAttribute('tabindex')) === '-1', 'exposed cards are focusable (tabindex 0) and covered cards are not (-1)');
  await page.keyboard.press('n');
  kb = await getState();
  ok(kb.t.filter((v) => v >= 0).length === 28 && kb.s.length === 24 && kb.w.length === 0 && kb.sc === 0 && kb.mv === 0 && (await hud()).left === '28' && (await page.locator('[data-undo]').isDisabled()), 'N starts a fresh deal from the keyboard');

  /* ============================================================
     6. Pause when hidden + corrupt state fallback
     ============================================================ */
  const pauseDeal = py({ tab: basicsTab, w: [cd(DI, 1), cd(CL, 5)], s: [cd(HR, 4), cd(DI, 8), cd(CL, 13), cd(HR, 1)], score: 4, moves: 2, ms: 5000, started: true });
  await load(pauseDeal);
  const tp1 = (await hud()).time;
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(1300);
  const tp2 = (await hud()).time;
  ok(tp2 === tp1 && tp1 !== '0:00', `timer pauses while the tab is hidden (${tp1} → ${tp2})`);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(1250);
  const tp3 = (await hud()).time;
  ok(tp3 !== tp2, `timer resumes when the tab is visible again (${tp2} → ${tp3})`);
  await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ v: 1, t: [1, 2], s: [], w: [], r: 9, sc: -3 })), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(80);
  const recovered = await getState();
  ok(recovered.t.length === 28 && recovered.t.every((v) => v >= 0) && recovered.s.length === 24 && recovered.w.length === 0 && recovered.r === 2 && recovered.sc === 0 && (await page.locator('.py-tab:not(.is-gone)').count()) === 28 && (await page.locator('.result__title').count()) === 0, 'a corrupt saved state is rejected and a fresh deal is dealt');

  /* ============================================================
     7. Showcase (mid-game), dark theme, mobile 390×844, mobile win overlay
     ============================================================ */
  const showTab = {
    0: cd(SP, 12), 1: cd(CL, 6), 2: cd(HR, 3), 3: cd(SP, 4), 4: cd(HR, 5), 5: cd(SP, 9), 6: cd(CL, 2), 7: cd(DI, 10), 8: cd(CL, 3), 9: cd(HR, 11),
    10: cd(HR, 4), 11: cd(CL, 9), 12: cd(CL, 4), 13: cd(HR, 12), 14: cd(SP, 3),
    15: cd(DI, 13), 16: -1, 17: -1, 18: -1, 19: -1, 20: cd(CL, 11),
    21: -1, 22: -1, 23: cd(CL, 7), 24: -1, 25: -1, 26: -1, 27: -1,
  };
  const showW = [cd(DI, 4), cd(SP, 5), cd(DI, 5), cd(CL, 5), cd(SP, 6), cd(DI, 6), cd(HR, 10), cd(SP, 7), cd(DI, 7), cd(SP, 8), cd(HR, 8), cd(CL, 8), cd(DI, 8), cd(HR, 9), cd(DI, 9), cd(SP, 10), cd(CL, 10), cd(HR, 6)];
  const showDeal = py({ tab: showTab, w: showW, s: [], score: 17, moves: 19, ms: 82000, redeals: 2, started: true });
  ok(showDeal.t.filter((v) => v >= 0).length === 18 && showDeal.w.length === 18 && showDeal.s.length === 6 && showDeal.w[17] === cd(HR, 6), 'crafted showcase: 18 pyramid cards, 18-card waste topped by 6♥, 6 cards in the stock');
  await setStats({ played: 9, won: 4, best: 120, bestTime: 96 });
  await load(showDeal);
  ok((await domOk()).join(',') === '11,12,15,23' && (await page.locator('.py-tab:not(.is-covered):not(.is-gone)').count()) === 6 && (await page.locator('.py-tab.is-covered').count()) === 12,
    'showcase: 18 pyramid cards left, 6 exposed (indices 11, 12, 13, 15, 20, 23), 12 covered; 9♣–4♣, K♦ and 7♣ are highlighted');
  await checkModel(showDeal, 'showcase');
  const showFit = await page.evaluate(() => { const g = document.querySelector('.g-pyramid').getBoundingClientRect(); const f = document.querySelector('.py__foot').getBoundingClientRect(); return { gb: Math.round(g.bottom), fh: Math.round(f.height) }; });
  ok(showFit.gb <= 800 && showFit.fh <= 26, `showcase game stays above the fold with a single-line footer (bottom ${showFit.gb}, footer ${showFit.fh}px)`);
  h = await hud();
  ok(h.score === '17' && h.best === '120' && h.left === '18' && h.moves === '19' && h.redealsLabel === '2 redeals left' && h.stockBadge === '6' && h.stats === 'Played 9 · Won 4 · Best time 1:36', `showcase HUD matches the crafted state (${JSON.stringify(h)})`);
  await top();
  await shot('mid');

  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(320);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  await top();
  await shot('dark');
  const darkColors = await page.evaluate(() => ({
    board: getComputedStyle(document.querySelector('.py__board')).backgroundColor,
    card: getComputedStyle(document.querySelector('.py-tab.is-ok .py-face')).backgroundColor,
    page: getComputedStyle(document.querySelector('.py__overlay')).backgroundColor,
  }));
  ok(darkColors.board === 'rgb(18, 18, 17)' && darkColors.card === 'rgb(235, 231, 220)', `dark theme keeps bone cards on a charcoal table (${darkColors.board} / ${darkColors.card})`);
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(250);

  // Mobile 390×844: start with a fresh deal (all 28 cards present) to measure the layout geometry.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => { localStorage.removeItem('1up:v1:pyramid:state'); localStorage.removeItem('1up:v1:pyramid:stats'); });
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(350);
  const measureMobile = () => page.evaluate(() => {
    const g = document.querySelector('.g-pyramid').getBoundingClientRect();
    const b = document.querySelector('.py__board').getBoundingClientRect();
    const card = document.querySelector('.py-tab[data-i="0"]').getBoundingClientRect();
    const cards = [];
    for (let i = 0; i < 28; i++) { const r = document.querySelector(`.py-tab[data-i="${i}"]`).getBoundingClientRect(); cards.push({ i, l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }); }
    const st = document.querySelector('.py-stock').getBoundingClientRect();
    const ws = document.querySelector('.py-waste').getBoundingClientRect();
    const rankFont = parseFloat(getComputedStyle(document.querySelector('.py-tab[data-i="0"] .py-face__ix b')).fontSize);
    const suitFont = parseFloat(getComputedStyle(document.querySelector('.py-tab[data-i="0"] .py-face__ix i')).fontSize);
    return {
      sw: document.documentElement.scrollWidth, iw: window.innerWidth, gb: Math.round(g.bottom), bl: b.left, br: b.right, bb: b.bottom,
      cw: card.width, ch: card.height, rankFont, suitFont, cards,
      stockL: st.left, stockR: st.right, stockB: st.bottom, wasteL: ws.left, wasteR: ws.right, wasteB: ws.bottom,
    };
  });
  let m = await measureMobile();
  ok(m.sw <= m.iw, 'no horizontal overflow at 390×844');
  ok(m.gb <= 844, `whole game fits above the fold at 390×844 (bottom ${m.gb})`);
  ok(m.cw >= 40 && m.cw <= 46, `mobile pyramid cards are ~42–46px wide (${m.cw.toFixed(1)}×${m.ch.toFixed(1)})`);
  ok(m.ch / m.cw >= 1.2 && m.ch / m.cw <= 1.34, 'mobile cards keep their aspect ratio');
  ok(m.rankFont >= 13 && m.suitFont >= 11, `rank and suit stay legible on mobile (${m.rankFont.toFixed(1)}px / ${m.suitFont.toFixed(1)}px)`);
  const mRows = [];
  for (let r = 0; r < 7; r++) mRows.push(m.cards.filter((c) => ROW[c.i] === r));
  ok(mRows.every((row, r) => row.length === r + 1 && new Set(row.map((c) => Math.round(c.t))).size === 1 && row.every((c, k) => k === 0 || c.l > row[k - 1].l)), 'all seven mobile rows keep their 1–7 cards left to right');
  const mBase = mRows[6];
  ok(mBase[0].l >= m.bl - 0.5 && mBase[6].r <= m.br + 0.5 && mBase[6].r - mBase[0].l > (m.br - m.bl) * 0.95 && mBase.every((c, k) => k === 0 || (c.l > mBase[k - 1].r - 0.5 && c.l - mBase[k - 1].r < 6)), 'seven base cards span the mobile board with a slim gap between them');
  const mStrip = (mRows[1][0].t - mRows[0][0].t) / m.ch;
  ok(mStrip >= 0.38 && mStrip <= 0.45, `mobile rows overlap so each shows about 42% of its height (${(mStrip * 100).toFixed(0)}%)`);
  ok(m.stockL >= m.bl && m.stockR <= m.br && m.wasteR <= m.br && m.stockB <= m.bb && m.wasteB <= m.bb, 'stock and waste stay inside the mobile board');
  ok(await page.locator('[data-new]').isVisible() && await page.locator('[data-undo]').isVisible() && await page.locator('[data-hint]').isVisible(), 'HUD controls stay visible on mobile');
  await top();
  await shot('mobile-fresh');

  // Mid-game showcase at phone size, then real taps.
  await setStats({ played: 9, won: 4, best: 120, bestTime: 96 });
  await load(showDeal);
  const m2 = await measureMobile();
  ok(m2.sw <= m2.iw && m2.gb <= 844 && m2.cw >= 40 && m2.cw <= 46 && m2.stockB <= m2.bb && (await domOk()).join(',') === '11,12,15,23', `mid-game mobile table still fits (${m2.cw.toFixed(1)}px cards, bottom ${m2.gb})`);
  await top();
  await shot('mobile');

  // Mobile taps: pair 7♣ with waste 6♥, then turn a stock card.
  await clickIdx(23);
  ok((await selIdx()) === 23 && (await page.locator('.py-waste.is-ok').count()) === 1, 'tapping 7♣ selects it and highlights the 6♥ waste top');
  await clickWaste();
  let ms1 = await getState();
  ok(ms1.t[23] === -1 && ms1.w.length === 17 && ms1.w[16] === cd(CL, 10) && ms1.sc === 18 && ms1.mv === 20, 'tapping the waste pairs 7♣ with 6♥ (+1 → 18) and reveals 10♣ as the new waste top');
  ok((await page.locator('.py-waste .py-face__ix b').textContent()) === '10' && (await page.locator('.py-waste .py-face__ix i').textContent()) === '♣', 'waste face now shows 10♣ on mobile');
  await checkModel(ms1, 'mobile after 7♣ + 6♥');
  await clickStock();
  const ms2 = await getState();
  ok(ms2.s.length === 5 && ms2.w.length === 18 && ms2.mv === 21 && ms2.sc === 18 && (await hud()).stockBadge === '5', 'tapping the stock turns a card onto the waste and advances the move count');
  await checkModel(ms2, 'mobile after stock draw');
  await top();
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(300);
  await top();
  await shot('mobile-dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);

  // Mobile win overlay with a fresh set of stats.
  await setStats({ played: 9, won: 4, best: 120, bestTime: 96 });
  const mWin = pairWinDeal({ redeals: 2, score: 12, moves: 10, ms: 8000, started: true });
  await load(mWin);
  await clickIdx(1);
  await clickIdx(2);
  await page.waitForSelector('.result__title', { timeout: 4000 });
  await page.waitForTimeout(160);
  const mOv = await page.evaluate(() => {
    const p = document.querySelector('.result__panel').getBoundingClientRect();
    const g = document.querySelector('.g-pyramid').getBoundingClientRect();
    const o = document.querySelector('.py__overlay').getBoundingClientRect();
    return { pl: Math.round(p.left), pr: Math.round(p.right), pt: Math.round(p.top), pb: Math.round(p.bottom), gl: Math.round(g.left), gr: Math.round(g.right), gt: Math.round(g.top), gb: Math.round(g.bottom), ol: Math.round(o.left), or: Math.round(o.right), ot: Math.round(o.top), ob: Math.round(o.bottom) };
  });
  const mwm = await overlayStats();
  let mws = await getState();
  const mwSecs = Math.max(1, Math.round(mws.ms / 1000));
  ok((await overlayTitle()) === 'All 28 cards cleared.' && mwm.Score === '64' && mwm.Best === '120' && mwm['Pass bonus'] === '+50' && mwm.Moves === '11' && mwm.Time === fmtT(mwSecs),
    `mobile win overlay: 12 + 2 + 50 = 64, best stays 120, 11 moves, time ${mwm.Time} (${JSON.stringify(mwm)})`);
  ok(mOv.pt >= 0 && mOv.pb <= 844 && mOv.pl >= 0 && mOv.pr <= 390 && mOv.pl >= mOv.gl - 1 && mOv.pr <= mOv.gr + 1 && mOv.ol <= mOv.gl + 1 && mOv.ot <= mOv.gt + 1 && mOv.ob >= mOv.gb - 1 && mOv.ob <= 844,
    `mobile result panel fits the viewport and its width stays inside the game while the backdrop covers the HUD and foot (${JSON.stringify(mOv)})`);
  mws = await getStats();
  ok(mws.won === 5 && mws.played === 9 && mws.best === 120 && mws.bestTime === mwSecs, `mobile win recorded one win and a new best time of ${mwSecs}s`);
  await top();
  await shot('mobile-win');
  await page.click('.result .btn--ghost');
  await page.waitForFunction(() => !document.querySelector('.result'));
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(300);

  /* ============================================================
     8. Real-click greedy play-through on a random deal, overlay action, New deal button
     ============================================================ */
  await page.evaluate(() => { localStorage.removeItem('1up:v1:pyramid:state'); localStorage.removeItem('1up:v1:pyramid:stats'); });
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(90);
  const g0 = await getState();
  ok(g0 && g0.t.filter((v) => v >= 0).length === 28 && g0.s.length === 24 && (await getStats()).played === 1, 'a fresh random deal starts the play-through (played 1)');
  let steps = 0, conserved = true, why = '';
  while (steps < 200 && (await page.locator('.result__title').count()) === 0) {
    const before = await getState();
    const cardsBefore = allIn(before);
    const beforeCleared = before.t.filter((v) => v === -1).length;
    const beforeOut = before.s.length + before.w.length;
    if (new Set(cardsBefore).size !== cardsBefore.length || before.t.length !== 28 || beforeOut > 24) { conserved = false; why = 'invalid piles at step ' + steps; break; }
    const mv = findMoveM(before);
    if (mv.length) {
      for (const cell of mv) {
        if (cell.p === 'w') await clickWaste(); else await clickIdx(cell.i);
      }
    } else if (before.s.length || (before.w.length && before.r > 0)) {
      await clickStock();
    } else {
      conserved = false; why = 'no action available at step ' + steps; break;
    }
    steps++;
    await page.waitForTimeout(20);
    const after = await getState();
    const cardsAfter = allIn(after);
    const clearedAfter = after.t.filter((v) => v === -1).length;
    const outAfter = after.s.length + after.w.length;
    if (new Set(cardsAfter).size !== cardsAfter.length) { conserved = false; why = 'duplicate card after step ' + steps; break; }
    if (after.mv !== before.mv + 1) { conserved = false; why = `move counter did not advance at step ${steps} (played ${JSON.stringify(mv.map((c) => (c.p === 'w' ? 'waste' : c.i)))}, mv ${before.mv} → ${after.mv})`; break; }
    if (clearedAfter < beforeCleared || outAfter > beforeOut || (clearedAfter - beforeCleared) + (beforeOut - outAfter) > 2 || outAfter > 24) {
      conserved = false; why = `cards changed unexpectedly at step ${steps} (pyramid cleared ${beforeCleared}→${clearedAfter}, stock+waste ${beforeOut}→${outAfter})`; break;
    }
  }
  ok(conserved, 'greedy real-click play-through keeps remaining cards unique, never adds cards and advances one move per action' + (why ? ' — ' + why : ''));
  await page.waitForSelector('.result__title', { timeout: 4000 });
  await page.waitForTimeout(160);
  const gEnd = await getState();
  const gTitle = await overlayTitle();
  const gStats = await getStats();
  const leftEnd = gEnd.t.filter((v) => v >= 0).length;
  if (gEnd.won) {
    const gm = await overlayStats();
    const bonus = gEnd.r === 2 ? 50 : gEnd.r === 1 ? 35 : 20;
    ok(gTitle === 'All 28 cards cleared.' && leftEnd === 0 && gm.Score === String(gEnd.sc) && gEnd.sc === 28 + bonus && gm['Pass bonus'] === '+' + bonus && gStats.won === 1 && gStats.played === 1,
      `greedy play-through won after ${steps} real clicks: "${gTitle}", score ${gEnd.sc} = 28 + ${bonus} on pass ${3 - gEnd.r}, overlay and stats agree`);
  } else {
    const gm = await overlayStats();
    ok(gTitle === 'Out of moves.' && gEnd.over === true && leftEnd > 0 && gm['Cards left'] === String(leftEnd) && gm.Cleared === (28 - leftEnd) + ' of 28' && gStats.won === 0 && gStats.played === 1,
      `greedy play-through ended stuck after ${steps} real clicks: "${gTitle}", ${leftEnd} cards left, ${28 - leftEnd} cleared, overlay and stats agree`);
  }
  await page.click('.result .btn--primary');
  await page.waitForFunction(() => !document.querySelector('.result'));
  const gPost = await getState();
  ok(gPost.t.filter((v) => v >= 0).length === 28 && gPost.s.length === 24 && gPost.sc === 0 && gPost.mv === 0 && (await getStats()).played === 2 && (await hud()).left === '28', 'the overlay primary action deals a fresh game and counts it');

  // New deal button mid-game: pick an exposed bottom-row card that is not a King (Kings leave on click).
  const pickIdx = [21, 22, 23, 24, 25, 26, 27].find((i) => gPost.t[i] >= 0 && ((gPost.t[i] % 13) + 1) !== 13);
  await clickIdx(pickIdx);
  await page.waitForTimeout(25);
  await clickStock();
  await page.waitForTimeout(25);
  const preNew = await getState();
  ok(preNew.mv === 1 && preNew.w.length === 1 && preNew.s.length === 23 && preNew.t[pickIdx] >= 0, 'a stock draw has been made before New deal (the selected card stays in the pyramid)');
  const preNewStats = await getStats();
  await top();
  await page.click('[data-new]');
  const nd = await getState();
  const ndh = await hud();
  ok(nd.t.filter((v) => v >= 0).length === 28 && nd.s.length === 24 && nd.w.length === 0 && nd.sc === 0 && nd.mv === 0 && nd.ms === 0 && nd.r === 2 && (await page.locator('[data-undo]').isDisabled()) && ndh.left === '28' && ndh.moves === '0' && ndh.stockBadge === '24' && (await selIdx()) === -1,
    'New deal button resets the pyramid, stock, waste, counters and undo history');
  const ndStats = await getStats();
  ok(ndStats.played === preNewStats.played + 1 && ndStats.best === preNewStats.best && ndStats.bestTime === preNewStats.bestTime && ndStats.won === preNewStats.won && ndStats.best >= 1 && (await hud()).stats.includes('Played ' + ndStats.played),
    `New deal counts one more game and keeps best score ${ndStats.best} and best time ${fmtT(ndStats.bestTime)} (${JSON.stringify(ndStats)})`);
}
