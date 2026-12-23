// Per-game test module for Spider Solitaire. Runs inside the WIP harness.
// Rules are checked on crafted positions written straight to the game's own persisted store keys;
// every interaction is a real mouse/keyboard event on the rendered DOM.
export default async function ({ page, ok, shot }) {
  const SU = { S: 0, H: 1, C: 2, D: 3 };
  const RN = ['A', '2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K'];
  const SUL = 'SHCD';
  const KEY = '1up:v1:spider-solitaire:';

  function cd(name) {
    const suit = SU[name.slice(-1)];
    const r = name.slice(0, -1);
    const rank = r === '10' ? 9 : RN.indexOf(r);
    if (suit === undefined || rank < 0 || rank > 12) throw new Error('test bug: bad card ' + name);
    return suit * 13 + rank;
  }
  function cn(id) { const r = RN[id % 13]; return (r === 'T' ? '10' : r) + '♠♥♣♦'[Math.floor(id / 13)]; }

  /* ---------- generic helpers ---------- */
  const top = () => page.evaluate(() => window.scrollTo(0, 0));
  async function reload() { await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(90); }
  const getLocal = (k) => page.evaluate((kk) => JSON.parse(localStorage.getItem(kk) || 'null'), KEY + k);
  const toSec = (t) => { const p = String(t).split(':'); return Number(p[0]) * 60 + Number(p[1]); };

  async function colCards() {
    return page.evaluate(() => {
      const out = [];
      for (let c = 0; c < 10; c++) {
        const els = Array.from(document.querySelectorAll('.sp-card[data-pile="c"][data-col="' + c + '"]'));
        els.sort((a, b) => Number(a.dataset.i) - Number(b.dataset.i));
        out.push(els.map((e) => ({ id: Number(e.dataset.c), down: e.classList.contains('is-down') })));
      }
      return out;
    });
  }
  async function colNames() { return (await colCards()).map((c) => c.map((x) => (x.down ? '-' : '') + cn(x.id)).join(' ')); }
  async function hud() {
    return page.evaluate(() => ({
      score: document.querySelector('[data-score]').textContent.trim(),
      time: document.querySelector('[data-time]').textContent.trim(),
      moves: document.querySelector('[data-moves]').textContent.trim(),
      stock: document.querySelector('[data-stock]').textContent.trim(),
    }));
  }
  async function selCount() { return page.locator('.sp-card.is-sel').count(); }
  async function okSlots() { return page.locator('.sp-slot--col.is-ok').count(); }
  async function msgText() { return (await page.locator('[data-msg]').textContent()).trim(); }
  async function statsText() { return (await page.locator('[data-stats]').textContent()).trim(); }
  async function lastToast() { return (await page.locator('.toast').count()) ? (await page.locator('.toast').last().textContent()).trim() : ''; }

  async function clickAt(locator, fx = 0.5, fy = 0.5) {
    const b = await locator.boundingBox();
    if (!b) throw new Error('element not visible');
    await page.mouse.click(b.x + b.width * fx, b.y + b.height * fy);
    await page.waitForTimeout(50);
  }
  // Column cards overlap, so selection clicks land on the exposed top strip of the card.
  async function clickCard(c, i, fy = 0.14) {
    await clickAt(page.locator(`.sp-card[data-pile="c"][data-col="${c}"][data-i="${i}"]`), 0.5, fy);
  }
  async function clickColumnDest(dc) {
    const n = await page.locator(`.sp-card[data-pile="c"][data-col="${dc}"]`).count();
    if (n) await clickCard(dc, n - 1, 0.5);
    else await clickAt(page.locator(`.sp-slot--col[data-col="${dc}"]`), 0.5, 0.16);
  }
  async function clickStock() { await clickAt(page.locator('.sp-slot--stock'), 0.5, 0.5); }
  async function dragCard(c, i, dc) {
    const b = await page.locator(`.sp-card[data-pile="c"][data-col="${c}"][data-i="${i}"]`).boundingBox();
    const sx = b.x + b.width * 0.5, sy = b.y + Math.min(b.height * 0.12, 10);
    let tx, ty;
    const n = await page.locator(`.sp-card[data-pile="c"][data-col="${dc}"]`).count();
    if (n) {
      const t = await page.locator(`.sp-card[data-pile="c"][data-col="${dc}"][data-i="${n - 1}"]`).boundingBox();
      tx = t.x + t.width * 0.5; ty = t.y + t.height * 0.6;
    } else {
      const s = await page.locator(`.sp-slot--col[data-col="${dc}"]`).boundingBox();
      tx = s.x + s.width * 0.5; ty = s.y + s.height * 0.5;
    }
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    await page.mouse.move(sx + 8, sy + 8, { steps: 2 });
    await page.mouse.move(tx, ty, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(100);
  }

  // Build a valid Spider position. Cards still unplaced go to '...' placeholder columns; stock length
  // must be a multiple of 10. `done` complete runs (one of each suit in rotation) are removed first.
  function mk(o) {
    o = o || {};
    const m = o.mode || 1, doneN = o.done || 0, stockN = o.stock === undefined ? 50 : o.stock;
    const suits = m === 1 ? [0] : m === 2 ? [0, 1] : [0, 1, 2, 3];
    const per = 8 / m;
    const pool = new Map();
    for (const s of suits) for (let r = 0; r < 13; r++) pool.set(s * 13 + r, per);
    for (let i = 0; i < doneN; i++) {
      const s = suits[i % suits.length];
      for (let r = 0; r < 13; r++) { const id = s * 13 + r; pool.set(id, pool.get(id) - 1); if (pool.get(id) < 0) throw new Error('test bug: too many completed runs'); }
    }
    function take(id) {
      const n = pool.get(id);
      if (n === undefined || n <= 0) throw new Error('test bug: card ' + cn(id) + ' not available');
      pool.set(id, n - 1);
    }
    const colsIn = o.cols || [];
    if (colsIn.length > 10) throw new Error('test bug: too many columns');
    let slotsLeft = 0;
    const cols = colsIn.map((c) => c.map((x) => {
      if (x === '...') { slotsLeft++; return '...'; }
      const down = typeof x === 'string' && x[0] === '-';
      const id = cd(down ? x.slice(1) : x);
      take(id);
      return down ? -(id + 1) : id;
    }));
    if (stockN % 10 !== 0 || stockN < 0 || stockN > 50) throw new Error('test bug: bad stock count');
    const stock = [];
    for (const x of (o.stockTop || [])) { const id = cd(x); take(id); stock.push(id); }
    if (stock.length > stockN) throw new Error('test bug: stockTop longer than stock');
    let left = 0;
    for (const n of pool.values()) left += n;
    const fillerN = left - (stockN - stock.length);
    if (slotsLeft === 0) {
      if (fillerN !== 0) throw new Error('test bug: ' + fillerN + ' cards left but no "..." placeholder');
    } else if (fillerN < slotsLeft) {
      throw new Error('test bug: only ' + fillerN + ' filler cards for ' + slotsLeft + ' placeholders');
    }
    for (let id = 51; id >= 0 && stock.length < stockN; id--) {
      while (pool.get(id) > 0 && stock.length < stockN) { take(id); stock.push(id); }
    }
    if (stock.length < stockN) throw new Error('test bug: not enough cards for stock');
    const fill = [];
    for (const [id, n] of pool) for (let k = 0; k < n; k++) fill.push(id);
    const fillers = Array.from({ length: slotsLeft }, () => []);
    fill.forEach((id, k) => fillers[k % slotsLeft].push(id));
    let fi = 0;
    const outCols = cols.map((arr) => {
      const out = [];
      for (const x of arr) {
        if (x === '...') { for (const id of fillers[fi++]) out.push(id); } else out.push(x);
      }
      return out;
    });
    while (outCols.length < 10) outCols.push(fillers[fi++]);
    if (fi !== fillers.length) throw new Error('test bug: unused fillers');
    const placed = outCols.reduce((a, c) => a + c.length, 0);
    if (placed !== 104 - 13 * doneN - stockN) throw new Error('test bug: placed ' + placed + ' cards; fill=' + fill.length + ' slotsLeft=' + slotsLeft + ' stock=' + stock.length + ' stockN=' + stockN + ' lens=' + JSON.stringify(outCols.map((c) => c.length)));
    return {
      v: 1, mode: m, cols: outCols, stock, done: doneN, runs: [],
      moves: o.moves || 0, ms: o.ms || 0, started: !!o.started, won: !!o.won, counted: !!o.counted, at: 0
    };
  }
  async function apply(state, opts = {}) {
    await page.evaluate(({ state, hist, stats }) => {
      localStorage.setItem('1up:v1:spider-solitaire:state', JSON.stringify(state));
      localStorage.setItem('1up:v1:spider-solitaire:hist', JSON.stringify(hist));
      if (stats) localStorage.setItem('1up:v1:spider-solitaire:stats', JSON.stringify(stats));
    }, { state, hist: opts.hist || [], stats: opts.stats || null });
    await reload();
  }
  function comp(state) {
    const cnt = {}, perSuit = {};
    let total = 0;
    const add = (id) => { const s = Math.floor(id / 13), r = id % 13; cnt[s] = cnt[s] || {}; cnt[s][r] = (cnt[s][r] || 0) + 1; perSuit[s] = (perSuit[s] || 0) + 1; total++; };
    for (const col of state.cols) for (const v of col) add(v >= 0 ? v : -v - 1);
    for (const id of state.stock) add(id);
    return { cnt, perSuit, total };
  }
  function uniform(state, suits, perRank) {
    const c = comp(state);
    const keys = Object.keys(c.cnt).map(Number).sort();
    if (keys.join() !== suits.slice().sort().join() || c.total !== 104) return false;
    for (const s of suits) {
      if (c.perSuit[s] !== 13 * perRank) return false;
      for (let r = 0; r < 13; r++) if (c.cnt[s][r] !== perRank) return false;
    }
    return true;
  }

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(150);

  /* ============================================================
     1. Fresh load: 1-suit game, layout, fold
     ============================================================ */
  ok((await page.locator('.sp.game[data-game="spider-solitaire"]').count()) === 1, 'root renders');
  const dealt = await colCards();
  ok(dealt.length === 10 && dealt.map((c) => c.length).join(',') === '6,6,6,6,5,5,5,5,5,5', 'ten columns hold 6,6,6,6,5,5,5,5,5,5 cards (54 dealt)');
  ok(dealt.every((c) => !c[c.length - 1].down && c.slice(0, -1).every((x) => x.down)), 'every column has its top card face up and all cards below face down');
  ok((await page.locator('.sp-card[data-pile="c"]').count()) === 54 && (await page.locator('.sp-card[data-pile="c"].is-down').count()) === 44, '44 face-down and 10 face-up cards on the tableau');
  ok(dealt.every((c) => c[c.length - 1].id < 13), '1-suit mode: every face-up card is a spade');
  ok((await page.locator('.sp-card--stock').count()) === 5, 'stock shows five deal layers (50 cards)');
  let h = await hud();
  ok(h.score === '500' && h.time === '0:00' && h.moves === '0' && h.stock === '50', `HUD starts at 500 points / 0:00 / 0 moves / 50 stock (${JSON.stringify(h)})`);
  ok(await page.locator('[data-undo]').isDisabled(), 'undo is disabled at the start');
  ok((await page.locator('[data-mode="1"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('[data-mode="2"]').getAttribute('aria-pressed')) === 'false' && (await page.locator('[data-mode="4"]').getAttribute('aria-pressed')) === 'false', '1 suit is the default and selected mode');
  ok((await page.locator('.sp-slot--f').count()) === 8 && (await page.locator('.sp-slot--f.is-on').count()) === 0, 'eight empty foundation slots');
  let st = await getLocal('state');
  ok(st && st.v === 1 && st.mode === 1 && st.moves === 0 && st.done === 0 && st.stock.length === 50 && st.won === false, 'fresh game persisted (mode 1, 50 in stock)');
  ok(uniform(st, [0], 8), '1-suit deck: 104 cards, eight copies of every spade rank');
  ok((await topText('[data-stats]')).startsWith('Won 0/0'), 'footer stats start at Won 0/0');

  let fit = await page.evaluate(() => {
    const g = document.querySelector('.g-spider-solitaire').getBoundingClientRect();
    const b = document.querySelector('.sp__board').getBoundingClientRect();
    const c = document.querySelector('.sp-card').getBoundingClientRect();
    return { sw: document.documentElement.scrollWidth, iw: window.innerWidth, gb: Math.round(g.bottom), bw: Math.round(b.width), cw: +c.width.toFixed(1), ch: +c.height.toFixed(1) };
  });
  ok(fit.sw <= fit.iw, `no horizontal overflow at 1280×800 (${fit.sw} ≤ ${fit.iw})`);
  ok(fit.gb <= 800, `whole game fits above the fold at 1280×800 (bottom ${fit.gb})`);
  ok(fit.cw >= 62 && fit.cw <= 74, `desktop cards are ~70px wide (${fit.cw})`);
  const fx = await page.evaluate(() => { const out = []; for (let c = 0; c < 10; c++) { const e = document.querySelector('.sp-card[data-pile="c"][data-col="' + c + '"]'); if (e) out.push(Math.round(e.getBoundingClientRect().x)); } return out; });
  ok(fx.length === 10 && fx.every((x, i) => i === 0 || x > fx[i - 1] + 50), `all ten columns visible side by side (${fx.join(',')})`);
  await top();
  await shot('initial');

  async function topText(sel) { return (await page.locator(sel).textContent()).trim(); }

  /* ============================================================
     2. Suit modes: 2 suits, 4 suits, composition, new game, persistence
     ============================================================ */
  await page.click('[data-mode="2"]');
  await page.waitForTimeout(90);
  st = await getLocal('state');
  h = await hud();
  ok(st.mode === 2 && (await page.locator('[data-mode="2"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('[data-mode="4"]').getAttribute('aria-pressed')) === 'false', '2 suits mode: button pressed and state saved with mode 2');
  ok(uniform(st, [0, 1], 4), '2-suit deal: 52 spades and 52 hearts, four copies of each card');
  ok(st.stock.length === 50 && h.score === '500' && h.moves === '0' && h.stock === '50' && h.time === '0:00', 'changing mode starts a new game at 500 points with 50 in stock');
  let domSuits = await page.evaluate(() => Array.from(document.querySelectorAll('.sp-card[data-pile="c"]')).map((e) => Math.floor(Number(e.dataset.c) / 13)));
  ok(domSuits.every((s) => s === 0 || s === 1), '2-suit board shows only spades and hearts');
  await page.click('[data-mode="4"]');
  await page.waitForTimeout(90);
  st = await getLocal('state');
  ok(st.mode === 4 && uniform(st, [0, 1, 2, 3], 2), '4-suit deal: two full decks, two copies of every card, all four suits present');
  ok((await page.locator('[data-mode="4"]').getAttribute('aria-pressed')) === 'true' && (await getLocal('mode')) === 4, '4 suits button pressed and mode 4 saved');
  const cols4 = st.cols.map((c) => c.join(',')).join('|');
  await reload();
  st = await getLocal('state');
  h = await hud();
  ok(st.mode === 4 && st.cols.map((c) => c.join(',')).join('|') === cols4 && h.stock === '50' && h.moves === '0' && (await page.locator('[data-mode="4"]').getAttribute('aria-pressed')) === 'true', 'reload keeps the 4-suit game and mode');
  await page.click('[data-new]');
  await page.waitForTimeout(90);
  st = await getLocal('state');
  ok(st.mode === 4 && uniform(st, [0, 1, 2, 3], 2) && st.cols.map((c) => c.join(',')).join('|') !== cols4, 'New game reshuffles within the current 4-suit mode');
  await page.click('[data-mode="1"]');
  await page.waitForTimeout(90);
  st = await getLocal('state');
  ok(st.mode === 1 && uniform(st, [0], 8) && st.moves === 0 && (await colCards()).map((c) => c.length).join(',') === '6,6,6,6,5,5,5,5,5,5', 'switching back to 1 suit deals eight spade decks again');
  const cols1 = st.cols.map((c) => c.join(',')).join('|');
  await page.click('[data-mode="1"]');
  await page.waitForTimeout(70);
  ok((await getLocal('state')).cols.map((c) => c.join(',')).join('|') === cols1 && (await page.locator('.sp-card[data-pile="c"].is-down').count()) === 44, 'clicking the active mode button does not restart the game');
  ok(((await getLocal('stats')) || { played: 0 }).played === 0, 'mode switching without moves does not count as games played');

  /* ============================================================
     3. 2-suit crafted table: mixed-suit rejection, any-suit placement, same-suit runs, drag, undo
     ============================================================ */
  const mixState = () => mk({ mode: 2, stock: 50, cols: [
    ['9S', '8H', '7S'], ['TS'], ['TH'], ['8S'], ['9H', '8H', '7H'], ['...'], ['...'], ['...'], ['...'], ['...'],
  ] });
  await apply(mixState());
  let c3 = await colNames();
  ok(c3.slice(0, 5).join('|') === '9♠ 8♥ 7♠|10♠|10♥|8♠|9♥ 8♥ 7♥' && c3.slice(5).every((s) => s.length > 0), 'crafted 2-suit table loaded (mixed and same-suit runs, 2-suit cards only)');
  ok((await page.locator('.sp-card[data-pile="c"].is-down').count()) === 0, 'crafted table has no face-down cards');
  await top();
  await clickCard(0, 0);
  ok((await selCount()) === 0 && (await msgText()).includes('same-suit'), 'mixed-suit run 9♠ 8♥ 7♠ cannot be picked up as a group: clicking 9♠ selects nothing');
  await clickCard(0, 1);
  ok((await selCount()) === 0 && (await msgText()).includes('same-suit'), 'clicking 8♥ in 9♠ 8♥ 7♠ selects nothing either (8♥ 7♠ is mixed-suit)');
  await clickCard(0, 2);
  ok((await selCount()) === 1 && (await okSlots()) === 1 && (await page.locator('.sp-card.is-ok').count()) === 1, 'the top card 7♠ selects alone and only 8♠ is marked as a legal destination');
  await clickCard(1, 0, 0.5);
  ok((await hud()).moves === '0' && (await hud()).score === '500' && (await colNames())[0] === '9♠ 8♥ 7♠', '7♠ onto 10♠ is rejected (must go on an 8)');
  ok((await msgText()).includes('cannot go on 10♠') && (await selCount()) === 1, 'the rejection names the card and keeps 7♠ selected');
  await clickCard(3, 0, 0.5);
  c3 = await colNames();
  ok(c3[0] === '9♠ 8♥' && c3[3] === '8♠ 7♠' && (await hud()).moves === '1' && (await hud()).score === '499' && (await msgText()) === '', '7♠ onto 8♠ is legal: moves 1, score 499');
  await clickCard(0, 0);
  ok((await selCount()) === 0 && (await msgText()).includes('same-suit'), 'the mixed-suit pair 9♠ 8♥ cannot move together either');
  await clickCard(0, 1);
  ok((await selCount()) === 1 && (await okSlots()) === 0, '8♥ selects alone (9♠ 8♥ is mixed-suit), with no legal destination on this table');
  await clickCard(0, 1);
  ok((await selCount()) === 0 && (await msgText()) === '', 'clicking the selected card again clears the selection');
  await clickCard(4, 0);
  ok((await selCount()) === 3 && (await okSlots()) === 2 && (await page.locator('.sp-card.is-ok').count()) === 2, 'same-suit run 9♥ 8♥ 7♥ selects all three cards; both tens are marked as destinations');
  await clickCard(1, 0, 0.5);
  c3 = await colNames();
  ok(c3[1] === '10♠ 9♥ 8♥ 7♥' && c3[4] === '' && (await hud()).moves === '2' && (await hud()).score === '498', 'the same-suit run moves as one unit onto 10♠ (different suit allowed) and empties column 5');
  ok((await getLocal('state')).moves === 2 && (await getLocal('state')).counted === true, 'run move and games-played flag persisted');
  // run into an empty column
  await clickCard(1, 1);
  ok((await selCount()) === 3, 'the 9♥ 8♥ 7♥ run can be picked out of the middle of 10♠ 9♥ 8♥ 7♥');
  await clickColumnDest(4);
  c3 = await colNames();
  ok(c3[1] === '10♠' && c3[4] === '9♥ 8♥ 7♥' && (await hud()).moves === '3' && (await hud()).score === '497', 'an empty column accepts the whole same-suit run as one move');
  // multi-step undo
  for (let k = 0; k < 3; k++) { await page.click('[data-undo]'); await page.waitForTimeout(60); }
  c3 = await colNames();
  ok(c3.slice(0, 5).join('|') === '9♠ 8♥ 7♠|10♠|10♥|8♠|9♥ 8♥ 7♥' && (await hud()).moves === '0' && (await hud()).score === '500' && (await page.locator('[data-undo]').isDisabled()), 'three undos step back through all three moves to the crafted position');
  ok((await getLocal('hist')).length === 0, 'undo history is empty after stepping all the way back');
  ok(await page.locator('[data-undo]').isDisabled() && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '0', '3 undos exhaust the budget');
  await apply(mixState());
  // drag and drop
  await top();
  await dragCard(4, 0, 1);
  c3 = await colNames();
  ok(c3[1] === '10♠ 9♥ 8♥ 7♥' && c3[4] === '' && (await hud()).moves === '1' && (await hud()).score === '499', 'dragging 9♥ onto 10♠ moves the 3-card same-suit run by pointer');
  await page.click('[data-undo]');
  await page.waitForTimeout(60);
  await dragCard(4, 0, 2);
  ok((await colNames())[2] === '10♥ 9♥ 8♥ 7♥' && (await colNames())[4] === '' && (await hud()).moves === '1', 'dragging the run onto the other ten (10♥) also works');
  const beforeR = await colNames();
  await reload();
  ok((await colNames()).join('|') === beforeR.join('|') && (await hud()).moves === '1' && (await hud()).score === '499', 'a run move survives a reload');
  ok(await page.locator('[data-undo]').isEnabled(), 'undo history survives reload');
  await page.click('[data-undo]');
  await page.waitForTimeout(60);
  ok((await colNames())[4] === '9♥ 8♥ 7♥' && (await colNames())[2] === '10♥' && (await hud()).moves === '0' && (await hud()).score === '500', 'Undo after reload restores the run, moves and score');
  // a drag that starts on a non-selectable card does not move anything
  await dragCard(0, 0, 1);
  ok((await hud()).moves === '0' && (await colNames())[0] === '9♠ 8♥ 7♠', 'dragging the head of a mixed-suit run does not move cards');

  /* ============================================================
     4. Completed K→A run: automatic removal, +100, auto flip, undo, persistence; stock deal completing a run
     ============================================================ */
  const crState = () => mk({ mode: 1, stock: 50, cols: [
    ['-5S', 'KS', 'QS', 'JS', 'TS', '9S', '8S', '7S', '6S', '5S', '4S', '3S', '2S'], ['AS'],
    ['...'], ['...'], ['...'], ['...'], ['...'], ['...'], ['...'], ['...'],
  ] });
  await apply(crState());
  c3 = await colNames();
  ok(c3[0] === '-5♠ K♠ Q♠ J♠ 10♠ 9♠ 8♠ 7♠ 6♠ 5♠ 4♠ 3♠ 2♠' && c3[1] === 'A♠' && (await page.locator('.sp-slot--f.is-on').count()) === 0, 'crafted position: K♠→2♠ on column 1 over one face-down card, A♠ on column 2');
  await top();
  await clickCard(1, 0, 0.5);
  ok((await selCount()) === 1 && (await okSlots()) === 1 && (await page.locator('.sp-slot--col[data-col="0"].is-ok').count()) === 1, 'A♠ selects; only column 1 (2♠) is a legal destination');
  await clickCard(0, 12, 0.5);
  await page.waitForTimeout(80);
  c3 = await colNames();
  ok(c3[0] === '5♠' && c3[1] === '' && (await page.locator('.sp-card[data-pile="c"].is-down').count()) === 0 && (await page.locator('.sp-card--stock').count()) === 5, 'K♠→A♠ is removed automatically to the foundation, and the face-down 5♠ flips face up');
  ok((await hud()).score === '599' && (await hud()).moves === '1' && (await page.locator('.sp-slot--f.is-on').count()) === 1 && (await page.locator('.sp-slot--f.is-on').textContent()) === 'K♠', 'completed run scores +100 (500 − 1 + 100 = 599) and fills one foundation slot with K♠');
  st = await getLocal('state');
  ok(st.done === 1 && st.cols[0].join() === String(cd('5S')) && st.cols[1].length === 0 && st.runs.join() === '0', 'state saves the removed run, the flipped card and the completed suit');
  ok((await page.locator('.sp-card[data-pile="c"]').count()) === 41, '13 fewer face-up cards remain on the tableau');
  await reload();
  c3 = await colNames();
  ok(c3[0] === '5♠' && c3[1] === '' && (await hud()).score === '599' && (await hud()).moves === '1' && (await page.locator('.sp-slot--f.is-on').count()) === 1, 'removed run and flipped card survive a reload');
  await page.click('[data-undo]');
  await page.waitForTimeout(70);
  c3 = await colNames();
  ok(c3[0].startsWith('-5♠ K♠') && c3[0].endsWith('3♠ 2♠') && c3[1] === 'A♠' && (await hud()).score === '500' && (await hud()).moves === '0' && (await page.locator('.sp-slot--f.is-on').count()) === 0 && (await page.locator('[data-undo]').isDisabled()), 'Undo restores the 13-card run, the face-down 5♠, A♠, score 500 and an empty foundation');

  // stock deal completes the run, then the empty column blocks the next deal
  const sdState = () => mk({ mode: 1, stock: 20, stockTop: ['AS'], cols: [
    ['KS', 'QS', 'JS', 'TS', '9S', '8S', '7S', '6S', '5S', '4S', '3S', '2S'], ['...'], ['...'], ['...'], ['...'], ['...'], ['...'], ['...'], ['...'], ['...'],
  ] });
  await apply(sdState());
  ok((await colNames())[0] === 'K♠ Q♠ J♠ 10♠ 9♠ 8♠ 7♠ 6♠ 5♠ 4♠ 3♠ 2♠' && (await hud()).stock === '20' && (await page.locator('.sp-card--stock').count()) === 2, 'crafted position: K♠→2♠ waiting, A♠ on top of a 20-card stock (two deals)');
  const lenBefore = (await colCards()).map((c) => c.length);
  await top();
  await clickStock();
  await page.waitForTimeout(80);
  c3 = await colNames();
  ok(c3[0] === '' && (await hud()).stock === '10' && (await hud()).moves === '1' && (await hud()).score === '599' && (await page.locator('.sp-slot--f.is-on').count()) === 1, 'dealing the top stock card puts A♠ on 2♠: the run clears for 599 points, stock drops to 10');
  const lenAfter = (await colCards()).map((c) => c.length);
  ok(lenAfter.slice(1).every((n, i) => n === lenBefore.slice(1)[i] + 1) && lenAfter[0] === 0 && (await page.locator('.sp-card--stock').count()) === 1, 'every column received exactly one card in the deal and column 1 is now empty');
  ok((await getLocal('state')).done === 1 && (await getLocal('state')).stock.length === 10, 'deal and completed run saved');
  await clickStock();
  await page.waitForTimeout(80);
  ok((await hud()).stock === '10' && (await hud()).moves === '1' && (await colNames())[0] === '', 'the next deal is refused because column 1 is empty');
  ok((await msgText()).includes('Fill the empty column') && (await lastToast()).includes('empty column'), 'the empty-column refusal is visible in the message line and as a toast');
  await page.click('[data-undo]');
  await page.waitForTimeout(70);
  ok((await hud()).stock === '20' && (await hud()).moves === '0' && (await hud()).score === '500' && (await colNames())[0].startsWith('K♠') && (await page.locator('.sp-slot--f.is-on').count()) === 0, 'Undo reverses the deal, the completed run and the score');

  /* ============================================================
     5. No dealing with an empty column; filling it; five deals; stock runs out
     ============================================================ */
  const ecState = () => mk({ mode: 1, stock: 50, cols: [
    [], ['QS', 'KS'], ['...'], ['...'], ['...'], ['...'], ['...'], ['...'], ['...'], ['...'],
  ] });
  await apply(ecState());
  c3 = await colNames();
  ok(c3[0] === '' && c3[1] === 'Q♠ K♠' && c3.slice(2).every((s) => s.length > 0) && (await hud()).stock === '50', 'crafted position: column 1 empty, K♠ on column 2, 50 cards in the stock');
  const ecBefore = c3.join('|');
  await top();
  await clickStock();
  await page.waitForTimeout(70);
  c3 = await colNames();
  ok((await hud()).stock === '50' && (await hud()).moves === '0' && (await hud()).score === '500' && c3.join('|') === ecBefore, 'clicking the stock with an empty column deals nothing and costs nothing');
  ok((await msgText()).includes('Fill the empty column') && (await msgText()).includes('needs a card') && (await lastToast()).includes('empty column'), 'the refusal explains that every column needs a card');
  ok(await page.locator('[data-undo]').isDisabled(), 'a refused deal creates no undo step');
  await clickCard(1, 1, 0.5);
  ok((await selCount()) === 1 && (await okSlots()) === 1 && (await page.locator('.sp-slot--col[data-col="0"].is-ok').count()) === 1, 'K♠ selects, with the empty column marked as its only destination');
  await clickColumnDest(0);
  c3 = await colNames();
  ok(c3[0] === 'K♠' && c3[1] === 'Q♠' && (await hud()).moves === '1' && (await hud()).score === '499' && c3.slice(2).every((s) => s.length > 0), 'any card (K♠) can fill an empty column');
  await clickStock();
  await page.waitForTimeout(80);
  c3 = await colNames();
  ok((await hud()).stock === '40' && (await hud()).moves === '2' && (await hud()).score === '498' && c3[0].startsWith('K♠ ') && c3[1].startsWith('Q♠ ') && (await page.locator('.sp-card--stock').count()) === 4, 'with every column filled, the stock deals one card to each column (stock 50 → 40)');
  for (let k = 0; k < 4; k++) { await clickStock(); await page.waitForTimeout(80); }
  st = await getLocal('state');
  const doneNow = st.done;
  ok((await hud()).stock === '0' && st.stock.length === 0 && (await hud()).moves === '6' && (await page.locator('.sp-card--stock').count()) === 0 && (await page.locator('.sp-slot--stock.is-empty').count()) === 1, 'five deals exhaust the stock (60 moves in total incl. the fill move)');
  ok((await hud()).score === String(500 - 6 + 100 * doneNow).replace(/\B(?=(\d{3})+(?!\d))/g, ','), `score follows 500 − moves + 100 × runs (${(await hud()).score})`);
  ok((await colCards()).reduce((a, c) => a + c.length, 0) === 104 - 13 * doneNow && (await colCards()).every((c) => c.length > 0), 'after all five deals every tableau card is in play and no column is empty');
  await clickStock();
  await page.waitForTimeout(70);
  ok((await hud()).stock === '0' && (await hud()).moves === '6' && (await msgText()).includes('No deals left') && (await lastToast()).includes('stock is empty'), 'a sixth deal is refused: the stock is empty');

  /* ============================================================
     6. Auto flip, timer, moves and score across reloads
     ============================================================ */
  const flipState = () => mk({ mode: 1, stock: 20, ms: 61000, started: true, counted: true, moves: 3, cols: [
    ['-AS', '2S'], ['3S'], ['...'], ['...'], ['...'], ['...'], ['...'], ['...'], ['...'], ['...'],
  ] });
  await apply(flipState());
  c3 = await colNames();
  h = await hud();
  ok(c3[0] === '-A♠ 2♠' && c3[1] === '3♠' && h.moves === '3' && h.score === '497' && (await page.locator('.sp-card[data-pile="c"][data-col="0"][data-i="0"]').evaluate((e) => e.classList.contains('is-down'))), 'crafted position: face-down A♠ under 2♠, 3♠ next door, 3 moves and 61 s elapsed');
  ok(toSec(h.time) >= 61 && toSec(h.time) <= 62, `timer resumes from the saved 61 seconds (${h.time})`);
  await top();
  await clickCard(0, 1);
  await clickCard(1, 0, 0.5);
  c3 = await colNames();
  ok(c3[0] === 'A♠' && c3[1] === '3♠ 2♠' && (await hud()).moves === '4' && (await hud()).score === '496', '2♠ moves onto 3♠ and the face-down A♠ flips face up automatically');
  const flipCols = c3.join('|');
  await reload();
  c3 = await colNames();
  h = await hud();
  ok(c3.join('|') === flipCols && h.moves === '4' && h.score === '496' && toSec(h.time) >= 61, `reload keeps the flipped card, moves, score and elapsed time (${h.time})`);
  ok((await page.locator('[data-undo]').isEnabled()) && (await getLocal('hist')).length === 1, 'undo history survives reload (1 step)');
  await page.click('[data-undo]');
  await page.waitForTimeout(70);
  c3 = await colNames();
  ok(c3[0] === '-A♠ 2♠' && c3[1] === '3♠' && (await hud()).moves === '3' && (await hud()).score === '497' && (await page.locator('[data-undo]').isDisabled()), 'Undo after reload restores the face-down A♠, moves and score');
  const timeBefore = toSec((await hud()).time);
  await page.waitForTimeout(1150);
  ok(toSec((await hud()).time) >= timeBefore + 1, 'timer keeps running while the page stays open');

  /* ============================================================
     7. Keyboard: Space deals, U undoes, N restarts, focused buttons keep Space, Alt combo ignored
     ============================================================ */
  const dealState = () => mk({ mode: 1, stock: 50, cols: [['...'], ['...'], ['...'], ['...'], ['...'], ['...'], ['...'], ['...'], ['...'], ['...']] });
  await apply(dealState());
  ok((await hud()).stock === '50' && (await page.locator('.sp-card[data-pile="c"]').count()) === 54 && (await colNames()).every((s) => s.length > 0), 'crafted position: ten non-empty columns and a full stock');
  await top();
  await page.keyboard.press('Space');
  await page.waitForTimeout(80);
  ok((await hud()).stock === '40' && (await hud()).moves === '1' && (await hud()).score === '499' && (await page.locator('.sp-card[data-pile="c"]').count()) === 64, 'Space deals ten cards from the stock');
  await page.keyboard.press('u');
  await page.waitForTimeout(70);
  ok((await hud()).stock === '50' && (await hud()).moves === '0' && (await hud()).score === '500' && (await page.locator('.sp-card[data-pile="c"]').count()) === 54, 'U undoes the deal');
  await page.keyboard.press('Space');
  await page.waitForTimeout(80);
  await page.keyboard.press('Alt+u');
  await page.waitForTimeout(60);
  ok((await hud()).stock === '40' && (await hud()).moves === '1', 'Alt+U is ignored (modifier combinations do nothing)');
  await page.keyboard.press('n');
  await page.waitForTimeout(90);
  ok((await hud()).stock === '50' && (await hud()).moves === '0' && (await hud()).score === '500' && (await page.locator('.sp-card[data-pile="c"].is-down').count()) === 44 && (await page.locator('[data-undo]').isDisabled()), 'N starts a new game (54 cards, 44 face down, 50 in stock)');
  await page.locator('[data-new]').focus();
  await page.keyboard.press('Space');
  await page.waitForTimeout(90);
  ok((await hud()).stock === '50' && (await hud()).moves === '0' && (await page.locator('.sp-card[data-pile="c"].is-down').count()) === 44, 'Space on a focused button activates the button only (no stock deal)');
  await page.keyboard.press('Escape');

  /* ============================================================
     8. Win overlay, stats, per-mode best, replay, reload
     ============================================================ */
  const win1 = () => mk({ mode: 1, done: 7, stock: 0, cols: [
    ['KS', 'QS', 'JS', 'TS', '9S', '8S', '7S', '6S', '5S', '4S', '3S', '2S'], ['AS'], [], [], [], [], [], [], [], [],
  ] });
  await apply(win1(), { stats: { played: 0, won: 0, best: { 1: null, 2: null, 4: null } } });
  ok((await page.locator('.sp-slot--f.is-on').count()) === 7 && (await page.locator('.sp-slot--f.is-on').first().textContent()) === 'K♠' && (await hud()).stock === '0' && (await page.locator('.result__title').count()) === 0, 'crafted near-win: seven K♠ runs home, K♠→2♠ and A♠ left on the table');
  await top();
  await clickCard(1, 0, 0.5);
  await clickCard(0, 11, 0.5);
  await page.waitForTimeout(110);
  ok((await page.locator('.result__title').isVisible()) && (await page.locator('.result__title').textContent()) === 'Spider solved.', 'win overlay appears when the eighth run completes');
  ok((await page.locator('.sp-slot--f.is-on').count()) === 8 && (await colNames()).every((s) => s === '') && (await hud()).score === '1,299' && (await hud()).moves === '1', 'all eight foundations filled, table clear, score 500 − 1 + 800 = 1,299');
  st = await getLocal('state');
  let statsNow = await getLocal('stats');
  ok(st.done === 8 && st.won === true && st.stock.length === 0 && statsNow.played === 1 && statsNow.won === 1 && statsNow.best['1'].score === 1299, `win state and stats saved (${JSON.stringify(statsNow)})`);
  ok((await statsText()) === 'Won 1/1 · Best 1,299 (1 suit)', `footer shows the new best ("${await statsText()}")`);
  const ovMap = Object.fromEntries(await page.evaluate(() => Array.from(document.querySelectorAll('.result__stat')).map((r) => [r.querySelector('dt').textContent, r.querySelector('dd').textContent])));
  ok(ovMap.Score === '1,299' && ovMap.Time === '0:01' && ovMap.Moves === '1' && ovMap['Best (1 suit)'] === '1,299', `win overlay stats are correct (${JSON.stringify(ovMap)})`);
  await shot('win');
  ok(await page.locator('[data-undo]').isDisabled(), 'undo is disabled after the win');
  await reload();
  statsNow = await getLocal('stats');
  ok((await page.locator('.result__title').count()) === 1 && statsNow.won === 1 && statsNow.played === 1 && statsNow.best['1'].score === 1299, 'reload on a won game shows the overlay again without double-counting');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(100);
  ok((await page.locator('.result').count()) === 0 && (await hud()).score === '500' && (await hud()).moves === '0' && (await hud()).stock === '50' && (await page.locator('.sp-card[data-pile="c"].is-down').count()) === 44 && (await getLocal('state')).mode === 1, 'Play again starts a fresh 1-suit game');

  // a 2-suit win updates only the 2-suit best
  const win2 = () => mk({ mode: 2, done: 7, stock: 0, cols: [
    ['KH', 'QH', 'JH', 'TH', '9H', '8H', '7H', '6H', '5H', '4H', '3H', '2H'], ['AH'], [], [], [], [], [], [], [], [],
  ] });
  await apply(win2());
  ok((await colNames())[0] === 'K♥ Q♥ J♥ 10♥ 9♥ 8♥ 7♥ 6♥ 5♥ 4♥ 3♥ 2♥' && (await colNames())[1] === 'A♥' && (await page.locator('[data-mode="2"]').getAttribute('aria-pressed')) === 'true', 'crafted 2-suit near-win: hearts K→2 and A♥ remain, 2 suits mode active');
  await top();
  await clickCard(1, 0, 0.5);
  await clickCard(0, 11, 0.5);
  await page.waitForTimeout(110);
  statsNow = await getLocal('stats');
  ok((await page.locator('.result__title').isVisible()) && statsNow.won === 2 && statsNow.best['2'].score === 1299 && statsNow.best['1'].score === 1299, '2-suit win records a 2-suit best and keeps the 1-suit best');
  const ov2 = Object.fromEntries(await page.evaluate(() => Array.from(document.querySelectorAll('.result__stat')).map((r) => [r.querySelector('dt').textContent, r.querySelector('dd').textContent])));
  ok(ov2['Best (2 suits)'] === '1,299' && (await statsText()) === 'Won 2/2 · Best 1,299 (2 suits)', `2-suit overlay and footer show the 2-suit best (${JSON.stringify(ov2)})`);
  await page.click('.result .btn--ghost');
  await page.waitForTimeout(80);
  ok((await page.locator('.result').count()) === 0 && (await page.locator('.sp-slot--f.is-on').count()) === 8, 'View board closes the overlay and leaves the finished table visible');

  /* ============================================================
     9. Mid-game + dark theme screenshots (desktop)
     ============================================================ */
  await apply(mixState());
  await top();
  await clickCard(4, 0);
  ok((await selCount()) === 3 && (await okSlots()) === 2, 'mid-game: 9♥ 8♥ 7♥ selected with both tens highlighted');
  await shot('mid');
  await top();
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(300);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  const cb = await page.evaluate(() => ({
    front: getComputedStyle(document.querySelector('.sp-card__front')).backgroundColor,
    back: getComputedStyle(document.querySelector('.sp-card__back')).backgroundColor,
  }));
  ok(cb.front === 'rgb(235, 231, 220)', `card faces stay bone in dark mode (${cb.front}), backs stay charcoal (${cb.back})`);
  await top();
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);
  ok(!(await page.evaluate(() => document.documentElement.classList.contains('dark'))), 'light theme toggles back on');

  /* ============================================================
     10. Mobile 390×844: fit, tap-to-move, no-deal rule, dark
     ============================================================ */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(350);
  await top();
  await page.click('[data-mode="1"]');
  await page.waitForTimeout(120);
  st = await getLocal('state');
  ok(st.mode === 1 && (await page.locator('.sp-card[data-pile="c"]').count()) === 54, 'mobile: switching to 1 suit starts a fresh 1-suit game');
  const m = await page.evaluate(() => {
    const g = document.querySelector('.g-spider-solitaire').getBoundingClientRect();
    const b = document.querySelector('.sp__board').getBoundingClientRect();
    const c = document.querySelector('.sp-card[data-pile="c"]').getBoundingClientRect();
    return { sw: document.documentElement.scrollWidth, iw: window.innerWidth, gb: Math.round(g.bottom), bw: Math.round(b.width), cw: +c.width.toFixed(1), ch: +c.height.toFixed(1) };
  });
  ok(m.sw <= m.iw, `no horizontal overflow at 390×844 (${m.sw} ≤ ${m.iw})`);
  ok(m.gb <= 844, `whole game fits above the fold at 390×844 (bottom ${m.gb})`);
  ok(m.cw >= 31 && m.cw <= 36, `mobile cards are ~33px wide (${m.cw})`);
  const mxs = await page.evaluate(() => { const out = []; for (let c = 0; c < 10; c++) { const e = document.querySelector('.sp-card[data-pile="c"][data-col="' + c + '"]'); if (e) out.push(Math.round(e.getBoundingClientRect().x)); } return out; });
  ok(mxs.length === 10 && mxs.every((x, i) => i === 0 || x > mxs[i - 1] + 28), `all ten columns sit side by side on mobile (${mxs.join(',')})`);
  ok(await page.locator('[data-mode="1"]').isVisible() && await page.locator('[data-mode="2"]').isVisible() && await page.locator('[data-mode="4"]').isVisible() && await page.locator('[data-undo]').isVisible() && await page.locator('[data-new]').isVisible(), 'mode buttons, Undo and New game stay visible on mobile');
  await top();
  await shot('mobile');

  const tapState = () => mk({ mode: 1, stock: 50, cols: [
    ['9S', '8S', '7S'], ['TS'], ['...'], ['...'], ['...'], ['...'], ['...'], ['...'], ['...'], ['...'],
  ] });
  await apply(tapState());
  await top();
  await clickCard(0, 0);
  ok((await selCount()) === 3 && (await okSlots()) === 1, 'mobile: tapping 9♠ selects the 3-card run and marks 10♠');
  await clickCard(1, 0, 0.5);
  c3 = await colNames();
  ok(c3[0] === '' && c3[1] === '10♠ 9♠ 8♠ 7♠' && (await hud()).moves === '1' && (await hud()).score === '499', 'mobile tap-to-move: tap 9♠, tap 10♠ moves the same-suit run');
  await clickCard(1, 1);
  await clickColumnDest(0);
  c3 = await colNames();
  ok(c3[0] === '9♠ 8♠ 7♠' && c3[1] === '10♠' && (await hud()).moves === '2' && (await hud()).score === '498', 'mobile: the run moves back into the empty column, refilling every column');
  await clickStock();
  await page.waitForTimeout(80);
  ok((await hud()).stock === '40' && (await hud()).moves === '3' && (await hud()).score === '497' && (await colNames())[0].startsWith('9♠ 8♠ 7♠ '), 'mobile: tapping the stock deals ten cards once no column is empty');
  const ov = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, sy: window.scrollY }));
  ok(ov.sw <= ov.iw && ov.sy === 0, 'tapping on mobile does not scroll the page or overflow horizontally');
  // empty column blocks the stock on mobile, message is visible
  await apply(mk({ mode: 1, stock: 50, cols: [['9S', '8S', '7S'], [], ['...'], ['...'], ['...'], ['...'], ['...'], ['...'], ['...'], ['...']] }));
  await top();
  await clickStock();
  await page.waitForTimeout(80);
  ok((await hud()).stock === '50' && (await hud()).moves === '0' && (await msgText()).includes('Fill the empty column') && await page.locator('[data-msg]').isVisible(), 'mobile: dealing with an empty column is refused with a visible message');
  const m2 = await page.evaluate(() => Math.round(document.querySelector('.g-spider-solitaire').getBoundingClientRect().bottom));
  ok(m2 <= 844 && (await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)), `mobile layout still fits with the message line visible (bottom ${m2})`);
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(280);
  await top();
  await shot('mobile-dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);
}
