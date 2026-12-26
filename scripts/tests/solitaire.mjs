// Per-game test module for Solitaire. Runs inside the WIP harness and inside `npm run test`.
// Contract: export default async function ({ page, ok, shot, url, slug }) — page is already on the game.
// Deterministic: rule checks load crafted deals through the persisted UP.store('solitaire') state key.
export default async function ({ page, ok, shot }) {
  const KEY = '1up:v1:solitaire:state';
  const SP = 0, HR = 1, DI = 2, CL = 3;
  const cd = (s, r) => s * 13 + r - 1;
  const dn = (c) => -(c + 1);
  const seq = (s, from, to) => { const out = []; for (let r = from; r <= to; r++) out.push(cd(s, r)); return out; };
  const fmtT = (sec) => Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');

  /* ---------- helpers ---------- */
  const count = (sel) => page.locator(sel).count();
  const pile = (p, col) => page.evaluate(({ p, col }) => Array.from(document.querySelectorAll('.sol-card'))
    .filter((e) => e.dataset.pile === p && (col === null || Number(e.dataset.col) === col))
    .sort((a, b) => Number(a.dataset.i) - Number(b.dataset.i))
    .map((e) => ({ c: Number(e.dataset.c), down: e.classList.contains('is-down') })), { p, col: col === undefined ? null : col });
  const ids = async (p, col) => (await pile(p, col)).map((x) => (p === 't' && x.down ? -(x.c + 1) : x.c)).join(',');
  const settle = (ms = 190) => page.waitForTimeout(ms);
  const getState = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
  const getStats = () => page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:solitaire:stats') || 'null'));
  const setStats = (s) => page.evaluate((v) => localStorage.setItem('1up:v1:solitaire:stats', JSON.stringify(v)), s);
  const hud = async () => ({
    time: (await page.locator('[data-time]').textContent()).trim(),
    moves: (await page.locator('[data-moves]').textContent()).trim(),
    stock: (await page.locator('[data-stock]').textContent()).trim(),
    waste: (await page.locator('[data-waste]').textContent()).trim(),
  });

  function craft(o = {}) {
    const t = (o.t || [[], [], [], [], [], [], []]).map((col) => col.slice());
    const f = (o.f || [[], [], [], []]).map((col) => col.slice());
    const w = (o.w || []).slice();
    const s = (o.s || []).slice();
    if (o.fill !== false) {
      const used = new Set();
      [...t.flat(), ...f.flat(), ...w, ...s].forEach((v) => used.add(v < 0 ? -v - 1 : v));
      for (let i = 0; i < 52; i++) if (!used.has(i)) s.push(i);
    }
    return { v: 1, t, f, s, w, mode: o.mode || 1, moves: o.moves || 0, ms: o.ms || 0, started: o.started !== false, won: !!o.won, hist: o.hist || [] };
  }
  async function load(st) {
    await page.evaluate(({ k, x }) => localStorage.setItem(k, JSON.stringify(x)), { k: KEY, x: st });
    await page.reload({ waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(80);
  }
  async function box(sel) {
    const b = await page.locator(sel).first().boundingBox();
    if (!b) throw new Error('no box for ' + sel);
    return b;
  }
  async function clickCard(id, fy = 0.5, fx = 0.5) {
    const b = await box(`.sol-card[data-c="${id}"]`);
    await page.mouse.click(b.x + b.width * fx, b.y + b.height * fy);
  }
  async function clickSlot(p, col) {
    const b = await box(`.sol-slot[data-pile="${p}"][data-col="${col}"]`);
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  }
  async function dblCard(id) {
    const b = await box(`.sol-card[data-c="${id}"]`);
    await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
  }
  async function drag(fromSel, fy, toX, toY, opts = {}) {
    const b = await box(fromSel);
    const sx = b.x + b.width * (opts.fx === undefined ? 0.5 : opts.fx);
    const sy = b.y + b.height * fy;
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    await page.mouse.move(sx + 12, sy + 6, { steps: 3 });
    await page.mouse.move(toX, toY, { steps: 10 });
    if (opts.mid) await opts.mid();
    await page.mouse.up();
  }
  async function cardCenter(id, fy = 0.5) {
    const b = await box(`.sol-card[data-c="${id}"]`);
    return [b.x + b.width / 2, b.y + b.height * fy];
  }
  async function overlayStats() {
    return page.evaluate(() => Array.from(document.querySelectorAll('.result__stat')).map((r) => [r.querySelector('dt').textContent, r.querySelector('dd').textContent]));
  }
  const selCount = () => count('.sol-card.is-sel');
  const top = () => page.evaluate(() => window.scrollTo(0, 0));
  const waitResult = async () => {
    await page.waitForSelector('.result__title', { timeout: 5000 });
    await page.waitForTimeout(120);
  };

  /* ============================================================
     1. Initial deal + layout at 1280×800
     ============================================================ */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(100);

  ok((await count('[data-game="solitaire"]')) === 1, 'root [data-game="solitaire"] renders');
  ok((await count('.sol-card')) === 52, '52 card elements are dealt');
  ok((await count('.sol-card[data-pile="t"]')) === 28, 'tableau holds 28 cards');
  ok((await count('.sol-card[data-pile="t"].is-down')) === 21, '21 tableau cards start face down');
  ok((await count('.sol-card[data-pile="t"]:not(.is-down)')) === 7, 'one face-up card per column');
  ok((await count('.sol-card[data-pile="s"]')) === 24, 'stock holds 24 cards');
  ok((await count('.sol-card[data-pile="w"]')) === 0, 'waste starts empty');
  let colSizes = [];
  for (let c = 0; c < 7; c++) colSizes.push(await count(`.sol-card[data-pile="t"][data-col="${c}"]`));
  ok(colSizes.join(',') === '1,2,3,4,5,6,7', `columns hold 1..7 cards (${colSizes.join(',')})`);
  for (let c = 0; c < 7; c++) {
    const p = await pile('t', c);
    if (p[p.length - 1].down || p.slice(0, -1).some((x) => !x.down)) { ok(false, `column ${c + 1} has top face up, rest face down`); break; }
    if (c === 6) ok(true, 'every column has its top card face up and the rest face down');
  }
  let h = await hud();
  ok(h.time === '0:00' && h.moves === '0' && h.stock === '24' && h.waste === '0', `HUD starts at 0:00 / 0 moves / 24 stock / 0 waste (${JSON.stringify(h)})`);
  ok(await page.locator('[data-undo]').isDisabled(), 'undo is disabled at the start');
  ok((await page.locator('[data-mode="1"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('[data-mode="3"]').getAttribute('aria-pressed')) === 'false', 'Draw 1 is the default mode');
  ok(await page.locator('[data-auto]').isHidden(), 'auto-finish is hidden on a fresh deal');
  let st0 = await getState();
  ok(st0 && st0.v === 1 && st0.moves === 0 && st0.won === false, 'fresh state is persisted');
  let stats0 = await getStats();
  ok(stats0 && stats0.played === 1 && stats0.won === 0, 'games played starts at 1');
  ok((await page.locator('[data-stats]').textContent()).includes('Played 1'), 'footer shows played count');
  ok((await page.evaluate(() => getComputedStyle(document.querySelector('.sol__board')).userSelect)) === 'none', 'board disables text selection');

  // Layout at 1280×800: no horizontal scroll, whole game above the fold.
  let fit = await page.evaluate(() => {
    const g = document.querySelector('.g-solitaire').getBoundingClientRect();
    const b = document.querySelector('.sol__board').getBoundingClientRect();
    const c = document.querySelector('.sol-card').getBoundingClientRect();
    return { sw: document.documentElement.scrollWidth, iw: window.innerWidth, gb: Math.round(g.bottom), gr: Math.round(g.right), bb: Math.round(b.bottom), bw: Math.round(b.width), bh: Math.round(b.height), cw: +c.width.toFixed(1), ch: +c.height.toFixed(1) };
  });
  ok(fit.sw <= fit.iw, 'no horizontal overflow at 1280×800');
  ok(fit.gb <= 800, `whole game fits above the fold at 1280×800 (bottom ${fit.gb})`);
  ok(fit.cw >= 80 && fit.cw <= 96, `desktop cards are ~86–92px wide (${fit.cw})`);
  await top();
  await shot('initial');

  /* ============================================================
     2. Draw 1, stock click, undo, reload persistence
     ============================================================ */
  await page.keyboard.press('Space');
  ok((await count('.sol-card[data-pile="w"]')) === 1 && (await count('.sol-card[data-pile="s"]')) === 23, 'Space draws one card in Draw 1');
  h = await hud();
  ok(h.moves === '1' && h.stock === '23' && h.waste === '1', 'HUD tracks the draw');
  ok(!(await page.locator('[data-undo]').isDisabled()), 'undo enables after a move');
  const drawn1 = (await pile('w'))[0].c;
  await clickSlot('s', 0);
  ok((await count('.sol-card[data-pile="w"]')) === 2 && (await count('.sol-card[data-pile="s"]')) === 22, 'clicking the stock draws another card');
  ok((await hud()).moves === '2', 'moves counter reaches 2');

  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(100);
  ok((await count('.sol-card[data-pile="w"]')) === 2 && (await count('.sol-card[data-pile="s"]')) === 22, 'reload restores the drawn waste and stock');
  ok((await hud()).moves === '2' && !(await page.locator('[data-undo]').isDisabled()), 'reload restores moves and undo history');
  ok((await pile('w'))[0].c === drawn1, 'waste order survives reload');
  await page.click('[data-undo]');
  ok((await count('.sol-card[data-pile="w"]')) === 1 && (await count('.sol-card[data-pile="s"]')) === 23 && (await hud()).moves === '1', 'Undo button reverses a draw');
  await page.keyboard.press('u');
  ok((await count('.sol-card[data-pile="w"]')) === 0 && (await count('.sol-card[data-pile="s"]')) === 24 && (await hud()).moves === '0', 'U reverses the first draw');
  ok(await page.locator('[data-undo]').isDisabled(), 'undo disables when history is empty');
  // modifier keys are ignored
  await page.keyboard.press('Meta+u');
  ok((await count('.sol-card[data-pile="w"]')) === 0, 'modified key combos are ignored');

  /* ============================================================
     3. Draw 3, fan, recycle, mode switching
     ============================================================ */
  await page.click('[data-mode="3"]');
  ok((await page.locator('[data-mode="3"]').getAttribute('aria-pressed')) === 'true', 'Draw 3 toggles on');
  ok((await hud()).stock === '24' && (await hud()).moves === '0' && (await getStats()).played === 1, 'switching mode before any move keeps the same deal');
  await page.keyboard.press('Space');
  ok((await count('.sol-card[data-pile="w"]')) === 3 && (await count('.sol-card[data-pile="s"]')) === 21, 'Draw 3 turns three cards');
  await settle();
  let fanX = await page.evaluate(() => Array.from(document.querySelectorAll('.sol-card[data-pile="w"]')).sort((a, b) => a.dataset.i - b.dataset.i).map((e) => Math.round(e.getBoundingClientRect().x)));
  ok(fanX[0] < fanX[1] && fanX[1] < fanX[2], `waste cards fan out in Draw 3 (${fanX.join(' < ')})`);
  const buriedW = (await pile('w'))[0].c;
  await clickCard(buriedW, 0.5, 0.08);
  ok((await selCount()) === 0, 'a buried waste card in Draw 3 cannot be selected');
  for (let i = 0; i < 7; i++) await clickSlot('s', 0);
  h = await hud();
  ok(h.stock === '0' && h.waste === '24' && h.moves === '8', `eight Draw 3 draws empty the stock into the waste (${JSON.stringify(h)})`);
  ok(await page.locator('.sol-slot--stock.is-empty').count() === 1, 'empty stock shows the recycle slot');
  ok(await page.evaluate(() => getComputedStyle(document.querySelector('.sol-slot--stock svg')).display) !== 'none', 'recycle icon is visible when the waste can be recycled');
  await clickSlot('s', 0);
  h = await hud();
  ok(h.stock === '24' && h.waste === '0' && h.moves === '9', `clicking the empty stock recycles the waste (${JSON.stringify(h)})`);
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(80);
  ok((await page.locator('[data-mode="3"]').getAttribute('aria-pressed')) === 'true', 'Draw 3 preference survives reload');
  await page.keyboard.press('Space');
  ok((await count('.sol-card[data-pile="w"]')) === 3 && (await count('.sol-card[data-pile="s"]')) === 21, 'recycled stock deals three cards again');
  await page.click('[data-mode="1"]');
  h = await hud();
  ok((await page.locator('[data-mode="1"]').getAttribute('aria-pressed')) === 'true' && h.moves === '0' && h.stock === '24' && h.waste === '0', 'switching mode mid-game starts a new deal in that mode');
  ok((await count('.sol-card[data-pile="t"]')) === 28, 'new deal after mode switch has 28 tableau cards');
  ok((await getStats()).played === 2, 'mode-switch deal counts as a game played');

  // Draw 3 order and recycle order with a known stock (top = last).
  const stock5 = [cd(SP, 2), cd(SP, 3), cd(SP, 4), cd(SP, 5), cd(SP, 6)];
  const usedS = new Set([cd(SP, 1), ...stock5]);
  const rest46 = []; for (let i = 0; i < 52; i++) if (!usedS.has(i)) rest46.push(dn(i));
  const cols46 = [[], [], [], [], [], [], []];
  rest46.forEach((v, i) => cols46[i % 7].push(v));
  await load(craft({ t: cols46, f: [[cd(SP, 1)], [], [], []], s: stock5, mode: 3, started: false }));
  await page.keyboard.press('Space');
  ok((await ids('w')) === [cd(SP, 6), cd(SP, 5), cd(SP, 4)].join(','), 'Draw 3 puts the last card drawn on top (6♠,5♠,4♠ drawn -> 4♠ on top)');
  ok((await ids('s')) === [cd(SP, 2), cd(SP, 3)].join(','), 'Draw 3 leaves the undrawn stock in order');
  await page.keyboard.press('Space');
  ok((await ids('w')) === [cd(SP, 6), cd(SP, 5), cd(SP, 4), cd(SP, 3), cd(SP, 2)].join(',') && (await count('.sol-card[data-pile="s"]')) === 0, 'Draw 3 with two cards left turns both');
  await page.keyboard.press('Space');
  ok((await count('.sol-card[data-pile="w"]')) === 0 && (await ids('s')) === [cd(SP, 2), cd(SP, 3), cd(SP, 4), cd(SP, 5), cd(SP, 6)].join(','), 'recycle reverses the waste without shuffling');
  await page.keyboard.press('Space');
  ok((await ids('w')) === [cd(SP, 6), cd(SP, 5), cd(SP, 4)].join(','), 'the second pass repeats the same three cards');

  /* ============================================================
     4. Tableau rules: runs, alternating colours, auto-flip, King-only empty columns
     ============================================================ */
  const stateA = craft({
    t: [
      [dn(cd(SP, 8)), cd(HR, 7), cd(SP, 6), cd(DI, 5)],
      [dn(cd(CL, 9)), cd(CL, 8)],
      [dn(cd(CL, 3)), cd(DI, 8)],
      [],
      [dn(cd(DI, 2)), cd(CL, 13), cd(HR, 12), cd(CL, 11)],
      [], []
    ],
    moves: 5, ms: 4000, started: false
  });
  await load(stateA);
  ok((await ids('t', 0)) === [dn(cd(SP, 8)), cd(HR, 7), cd(SP, 6), cd(DI, 5)].join(','), 'crafted deal loads column 0');
  ok((await hud()).time === '0:04' && (await hud()).moves === '5', 'restored timer and move count show in the HUD');
  ok((await count('.sol-card[data-pile="t"].is-down')) === 4, 'crafted face-down cards render face down');

  await clickCard(cd(HR, 7), 0.1);
  ok((await selCount()) === 3, 'clicking 7♥ selects the whole 7♥ 6♠ 5♦ run');
  ok((await page.locator('[data-status]').textContent()).includes('7♥ and 2 more'), 'status announces the selected run');
  ok((await page.locator(`.sol-card[data-c="${cd(CL, 8)}"].is-ok`).count()) === 1, '8♣ is highlighted as a legal destination');
  ok((await page.locator('.sol-slot[data-pile="t"][data-col="3"].is-ok').count()) === 0, 'empty column is not offered for a non-King run');
  ok((await page.locator(`.sol-card[data-c="${cd(DI, 8)}"].is-ok`).count()) === 0, 'same-colour 8♦ is not offered');

  await clickCard(cd(DI, 8), 0.5);
  ok((await ids('t', 0)) === [dn(cd(SP, 8)), cd(HR, 7), cd(SP, 6), cd(DI, 5)].join(',') && (await ids('t', 2)) === [dn(cd(CL, 3)), cd(DI, 8)].join(','), 'red 7♥ cannot be placed on red 8♦');
  ok((await selCount()) === 1 && (await page.locator(`.sol-card[data-c="${cd(DI, 8)}"].is-sel`).count()) === 1, 'clicking another card switches the selection');
  await page.keyboard.press('Escape');
  ok((await selCount()) === 0, 'Escape clears the selection');

  await clickCard(cd(HR, 7), 0.1);
  await clickCard(cd(CL, 8), 0.5);
  ok((await ids('t', 1)) === [dn(cd(CL, 9)), cd(CL, 8), cd(HR, 7), cd(SP, 6), cd(DI, 5)].join(','), 'red 7♥ run moves onto black 8♣ as a group of three');
  ok((await ids('t', 0)) === String(cd(SP, 8)), 'source column keeps its face-down card');
  ok((await count(`.sol-card[data-c="${cd(SP, 8)}"].is-down`)) === 0, 'newly exposed 8♠ flips face up automatically');
  h = await hud();
  ok(h.moves === '6', 'moves counter increments once for a run move');

  await page.click('[data-undo]');
  ok((await ids('t', 0)) === [dn(cd(SP, 8)), cd(HR, 7), cd(SP, 6), cd(DI, 5)].join(',') && (await ids('t', 1)) === [dn(cd(CL, 9)), cd(CL, 8)].join(','), 'undo restores the moved run');
  ok((await count(`.sol-card[data-c="${cd(SP, 8)}"].is-down`)) === 1 && (await hud()).moves === '5', 'undo flips the card back down and restores moves');

  await clickCard(cd(DI, 8), 0.5);
  await clickSlot('t', 3);
  ok((await ids('t', 2)) === [dn(cd(CL, 3)), cd(DI, 8)].join(',') && (await count('.sol-card[data-pile="t"][data-col="3"]')) === 0, 'a non-King (8♦) cannot move to an empty column');

  await clickCard(cd(CL, 13), 0.1);
  ok((await selCount()) === 3, 'clicking K♣ selects the K♣ Q♥ J♣ run');
  ok((await page.locator('.sol-slot[data-pile="t"][data-col="3"].is-ok').count()) === 1, 'empty column is offered for a King-led run');
  await clickSlot('t', 3);
  ok((await ids('t', 3)) === [cd(CL, 13), cd(HR, 12), cd(CL, 11)].join(','), 'a run led by a King moves to an empty column');
  ok((await ids('t', 4)) === String(cd(DI, 2)) && (await count(`.sol-card[data-c="${cd(DI, 2)}"].is-down`)) === 0, 'card under the King run flips face up');
  ok((await hud()).moves === '6', 'King run move counts as one move');

  await settle();
  await clickCard(cd(HR, 12), 0.1);
  ok((await selCount()) === 2, 'Q♥ J♣ run can be selected');
  await clickSlot('t', 5);
  ok((await ids('t', 3)) === [cd(CL, 13), cd(HR, 12), cd(CL, 11)].join(',') && (await count('.sol-card[data-pile="t"][data-col="5"]')) === 0, 'a Queen-led run cannot move to an empty column');
  await page.keyboard.press('Escape');

  // Undo history survives reload.
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(80);
  ok((await ids('t', 3)) === [cd(CL, 13), cd(HR, 12), cd(CL, 11)].join(',') && (await ids('t', 0)) === [dn(cd(SP, 8)), cd(HR, 7), cd(SP, 6), cd(DI, 5)].join(','), 'reload restores the crafted mid-game');
  ok(!(await page.locator('[data-undo]').isDisabled()), 'undo history survives reload');
  await page.click('[data-undo]');
  ok((await count('.sol-card[data-pile="t"][data-col="3"]')) === 0 && (await ids('t', 4)) === [dn(cd(DI, 2)), cd(CL, 13), cd(HR, 12), cd(CL, 11)].join(','), 'undo after reload reverses the King move');

  /* ============================================================
     5. Foundation rules: build up by suit, double-click, Enter, foundation → tableau, King-only
     ============================================================ */
  const stateB = craft({
    t: [
      [dn(cd(CL, 5)), cd(SP, 2)],
      [cd(CL, 2)],
      [cd(HR, 3)],
      [cd(CL, 4)],
      [dn(cd(CL, 9)), cd(SP, 5)],
      [], []
    ],
    f: [[cd(SP, 1)], [cd(HR, 1), cd(HR, 2)], seq(DI, 1, 13), []],
    w: [cd(HR, 4)],
    moves: 0, ms: 2000, started: true
  });
  await load(stateB);
  ok((await ids('f', 2)) === seq(DI, 1, 13).join(','), 'crafted foundations load in suit order');

  await clickCard(cd(SP, 2), 0.5);
  ok((await page.locator('.sol-slot[data-pile="f"][data-col="0"].is-ok').count()) === 1, 'A♠ foundation is offered for 2♠');
  ok((await page.locator('.sol-slot[data-pile="f"][data-col="1"].is-ok').count()) === 0, 'other foundations are not offered for 2♠');
  await clickCard(cd(SP, 1), 0.5); // the A♠ currently sits on top of foundation 0
  ok((await ids('f', 0)) === [cd(SP, 1), cd(SP, 2)].join(','), '2♠ moves onto A♠');
  ok((await ids('t', 0)) === String(cd(CL, 5)) && (await count(`.sol-card[data-c="${cd(CL, 5)}"].is-down`)) === 0, '5♣ under 2♠ flips face up');
  ok((await hud()).moves === '1', 'foundation move increments moves');

  await clickCard(cd(CL, 2), 0.5);
  await clickCard(cd(SP, 2), 0.5);
  ok((await ids('f', 0)) === [cd(SP, 1), cd(SP, 2)].join(',') && (await ids('t', 1)) === String(cd(CL, 2)), '2♣ cannot go onto the spade foundation');
  await clickSlot('f', 3);
  ok((await ids('f', 3)) === '' && (await ids('t', 1)) === String(cd(CL, 2)), '2♣ cannot start an empty foundation (Ace only)');

  await dblCard(cd(HR, 3));
  await settle();
  ok((await ids('f', 1)) === [cd(HR, 1), cd(HR, 2), cd(HR, 3)].join(','), 'double-click sends 3♥ home to the heart foundation');
  ok((await count('.sol-card[data-pile="t"][data-col="2"]')) === 0 && (await hud()).moves === '2', 'double-click move empties the column and counts once');

  await clickCard(cd(HR, 3), 0.5);
  ok((await page.locator(`.sol-card[data-c="${cd(CL, 4)}"].is-ok`).count()) === 1, 'black 4♣ is offered for the 3♥ on the foundation');
  await clickCard(cd(CL, 4), 0.5);
  ok((await ids('t', 3)) === [cd(CL, 4), cd(HR, 3)].join(',') && (await ids('f', 1)) === [cd(HR, 1), cd(HR, 2)].join(','), 'top foundation card 3♥ moves back onto 4♣');
  ok((await hud()).moves === '3', 'foundation-to-tableau move increments moves');

  await clickCard(cd(DI, 13), 0.5);
  ok((await page.locator('.sol-slot[data-pile="t"][data-col="5"].is-ok').count()) === 1 && (await page.locator('.sol-slot[data-pile="t"][data-col="6"].is-ok').count()) === 1, 'empty columns are offered for K♦ from the foundation');
  await clickSlot('t', 5);
  ok((await ids('t', 5)) === String(cd(DI, 13)) && (await ids('f', 2)) === seq(DI, 1, 12).join(','), 'King moves from foundation to an empty column');
  ok((await hud()).moves === '4', 'moves reaches 4');

  await settle();
  await clickCard(cd(DI, 12), 0.5);
  await settle();
  await clickSlot('t', 6);
  await settle();
  ok((await ids('t', 6)) === '' && (await ids('f', 2)) === seq(DI, 1, 12).join(','), 'Queen cannot move from foundation to an empty column');
  await page.keyboard.press('Escape');
  await settle();

  await page.keyboard.press('Enter');
  await settle();
  ok((await ids('f', 1)) === [cd(HR, 1), cd(HR, 2)].join(',') && (await ids('w')) === String(cd(HR, 4)), 'Enter does nothing when the waste card does not fit a foundation yet');
  await clickCard(cd(HR, 3), 0.5);
  await settle();
  ok((await selCount()) === 1, '3♥ on the tableau is selected for Enter');
  await page.keyboard.press('Enter');
  await settle();
  ok((await ids('f', 1)) === [cd(HR, 1), cd(HR, 2), cd(HR, 3)].join(',') && (await ids('t', 3)) === String(cd(CL, 4)), 'Enter sends the selected tableau card (3♥) home');
  await settle();
  await page.keyboard.press('Enter');
  ok((await ids('f', 1)) === [cd(HR, 1), cd(HR, 2), cd(HR, 3), cd(HR, 4)].join(',') && (await count('.sol-card[data-pile="w"]')) === 0, 'Enter sends the top waste card (4♥) home');
  await settle();
  await clickCard(cd(HR, 4), 0.5);
  await settle();
  await clickCard(cd(SP, 5), 0.5);
  await settle();
  ok((await ids('t', 4)) === [dn(cd(CL, 9)), cd(SP, 5), cd(HR, 4)].join(',') && (await ids('f', 1)) === [cd(HR, 1), cd(HR, 2), cd(HR, 3)].join(','), '4♥ comes off the foundation onto black 5♠');
  await settle();
  await clickCard(cd(HR, 4), 0.5);
  await settle();
  await page.keyboard.press('Enter');
  await settle();
  ok((await ids('f', 1)) === [cd(HR, 1), cd(HR, 2), cd(HR, 3), cd(HR, 4)].join(','), 'Enter sends the selected tableau card (4♥) home');
  await page.keyboard.press('u');
  await settle();
  ok((await ids('f', 1)) === [cd(HR, 1), cd(HR, 2), cd(HR, 3)].join(',') && (await ids('t', 4)) === [dn(cd(CL, 9)), cd(SP, 5), cd(HR, 4)].join(','), 'U undoes the Enter move');

  // An Ace starts an empty foundation.
  await load(craft({ t: [[cd(SP, 2)], [], [], [], [], [], []], w: [cd(CL, 1)] }));
  await clickCard(cd(CL, 1), 0.5);
  ok((await page.locator('.sol-slot[data-pile="f"][data-col="3"].is-ok').count()) === 1 && (await page.locator('.sol-slot[data-pile="f"][data-col="0"].is-ok').count()) === 0, 'empty club foundation is offered for A♣ only');
  await clickSlot('f', 3);
  ok((await ids('f', 3)) === String(cd(CL, 1)) && (await count('.sol-card[data-pile="w"]')) === 0, 'Ace from the waste starts an empty foundation');

  /* ============================================================
     6. Real pointer drag and drop (run, waste, foundation, illegal snap-back)
     ============================================================ */
  const stateC = craft({
    t: [
      [dn(cd(DI, 4)), cd(HR, 9), cd(SP, 8), cd(HR, 7)],
      [dn(cd(CL, 3)), cd(SP, 10)],
      [cd(CL, 7)],
      [cd(CL, 4)],
      [cd(SP, 9)],
      [], []
    ],
    f: [[], [cd(HR, 1), cd(HR, 2), cd(HR, 3)], [], []],
    w: [cd(DI, 6)],
    moves: 0, ms: 0, started: true
  });
  await load(stateC);
  let target = await cardCenter(cd(SP, 10), 0.5);
  await drag(`.sol-card[data-c="${cd(HR, 9)}"]`, 0.08, target[0], target[1], {
    mid: async () => {
      ok((await count('.sol-card.is-drag')) === 3, 'dragging 9♥ lifts the three-card run');
      const tr = await page.evaluate((id) => document.querySelector(`.sol-card[data-c="${id}"]`).style.transform, cd(HR, 9));
      ok(/translate3d/.test(tr), 'drag uses transforms');
    }
  });
  ok((await ids('t', 1)) === [dn(cd(CL, 3)), cd(SP, 10), cd(HR, 9), cd(SP, 8), cd(HR, 7)].join(','), 'drag moves the 9♥ 8♠ 7♥ run onto 10♠');
  ok((await ids('t', 0)) === String(cd(DI, 4)) && (await count(`.sol-card[data-c="${cd(DI, 4)}"].is-down`)) === 0, 'drag flips the exposed 4♦ face up');
  ok((await count('.sol-card.is-drag')) === 0 && (await selCount()) === 0, 'drag ends with no stuck classes');
  ok((await hud()).moves === '1', 'drag move counts once');

  target = await cardCenter(cd(CL, 7), 0.5);
  await drag(`.sol-card[data-c="${cd(DI, 6)}"]`, 0.5, target[0], target[1]);
  ok((await ids('t', 2)) === [cd(CL, 7), cd(DI, 6)].join(',') && (await count('.sol-card[data-pile="w"]')) === 0, 'waste top card 6♦ drags onto 7♣');

  target = await cardCenter(cd(CL, 4), 0.5);
  await drag(`.sol-card[data-c="${cd(HR, 3)}"]`, 0.5, target[0], target[1]);
  ok((await ids('t', 3)) === [cd(CL, 4), cd(HR, 3)].join(',') && (await ids('f', 1)) === [cd(HR, 1), cd(HR, 2)].join(','), 'top foundation card 3♥ drags onto 4♣');
  ok((await hud()).moves === '3', 'three real moves are counted');

  await settle();
  target = await cardCenter(cd(SP, 9), 0.5);
  await drag(`.sol-card[data-c="${cd(HR, 3)}"]`, 0.5, target[0], target[1]);
  ok((await ids('t', 3)) === [cd(CL, 4), cd(HR, 3)].join(',') && (await ids('t', 4)) === String(cd(SP, 9)) && (await hud()).moves === '3', 'illegal drag snaps back without changing state');
  await page.click('[data-undo]');
  ok((await ids('f', 1)) === [cd(HR, 1), cd(HR, 2), cd(HR, 3)].join(',') && (await ids('t', 3)) === String(cd(CL, 4)), 'undo reverses the dragged foundation move');

  /* ============================================================
     7. Win detection, overlay, stats, Play again
     ============================================================ */
  const upToQ = [seq(SP, 1, 12), seq(HR, 1, 12), seq(DI, 1, 12), seq(CL, 1, 12)];
  const stateD = craft({
    t: [[cd(HR, 13)], [], [], [], [], [], []],
    f: upToQ,
    w: [cd(SP, 13)],
    s: [cd(DI, 13), cd(CL, 13)],
    fill: false, mode: 1, moves: 10, ms: 65000, started: false
  });
  await setStats({ played: 4, won: 2, bestTime: 120, bestMoves: 90, streak: 2 });
  await load(stateD);
  ok(await page.locator('[data-auto]').isHidden(), 'auto-finish stays hidden while the stock holds cards');
  await clickCard(cd(SP, 13), 0.5);
  await clickCard(cd(SP, 12), 0.5);
  ok((await ids('f', 0)) === seq(SP, 1, 13).join(','), 'K♠ moves from the waste onto the spade foundation');
  await dblCard(cd(HR, 13));
  await settle();
  ok((await ids('f', 1)) === seq(HR, 1, 13).join(','), 'double-click sends K♥ home');
  await clickSlot('s', 0);
  await settle();
  ok((await ids('w')) === String(cd(CL, 13)), 'Draw 1 turns up K♣');
  await dblCard(cd(CL, 13));
  await settle();
  ok((await ids('f', 3)) === seq(CL, 1, 13).join(','), 'double-click sends K♣ home');
  ok((await count('.result__title')) === 0, 'no win overlay with 51 cards home');
  await clickSlot('s', 0);
  await settle();
  ok((await ids('w')) === String(cd(DI, 13)), 'Draw 1 turns up the last King (K♦)');
  await dblCard(cd(DI, 13));
  await waitResult();
  ok((await count('.result__title')) === 1, 'win overlay appears when all 52 cards reach the foundations');
  ok((await page.locator('.result__title').textContent()).includes('All 52 cards home'), 'win overlay title is correct');
  const winState = await getState();
  const winSecs = Math.max(1, Math.round(winState.ms / 1000));
  const winStats = await overlayStats();
  const statMap = Object.fromEntries(winStats);
  ok(winState.won === true && winState.moves === 16, `winning state is saved with 16 moves (ms ${winState.ms})`);
  ok(winState.ms >= 65000 && winState.ms < 66500, `timer kept running from the crafted 65s (ms ${winState.ms})`);
  ok(statMap.Time === fmtT(winSecs) && statMap.Moves === '16', `overlay shows time ${statMap.Time} (from ${winState.ms}ms) and 16 moves`);
  ok(statMap['Best time'] === fmtT(winSecs) && statMap['Fewest moves'] === '16' && statMap['Win streak'] === '3', `overlay shows new bests and streak 3 (${JSON.stringify(winStats)})`);
  let st = await getStats();
  ok(st.played === 4 && st.won === 3 && st.bestTime === winSecs && st.bestMoves === 16 && st.streak === 3, `win stats saved (${JSON.stringify(st)})`);
  ok(await page.locator('[data-undo]').isDisabled(), 'undo is disabled after the win');
  ok((await page.locator('[data-stats]').textContent()).includes('Won 3') && (await page.locator('[data-stats]').textContent()).includes('Streak 3'), 'footer stats update after the win');
  await top();
  await shot('win');

  // Reloading a won deal shows the overlay again without counting the win twice.
  await page.reload({ waitUntil: 'networkidle' });
  await waitResult();
  st = await getStats();
  ok((await count('.result__title')) === 1 && st.won === 3 && st.played === 4 && st.streak === 3 && st.bestMoves === 16, 'reload keeps the win overlay and does not double-count stats');
  await page.click('.result .btn--primary');
  await page.waitForFunction(() => !document.querySelector('.result'));
  h = await hud();
  ok((await count('.sol-card[data-pile="t"]')) === 28 && h.moves === '0' && h.stock === '24' && h.waste === '0' && h.time === '0:00', 'Play again deals a fresh game and resets HUD');
  st = await getStats();
  ok(st.played === 5 && st.streak === 3 && st.won === 3, 'Play again keeps the win streak and counts a new game');

  // A slower, longer win does not overwrite better bests.
  await setStats({ played: 9, won: 5, bestTime: 30, bestMoves: 8, streak: 4 });
  await load(craft({
    t: [[], [], [], [], [], [], []],
    f: [seq(SP, 1, 12), seq(HR, 1, 13), seq(DI, 1, 13), seq(CL, 1, 13)],
    w: [cd(SP, 13)], fill: false, moves: 20, ms: 65000, started: false
  }));
  ok(await page.locator('[data-auto]').isHidden(), 'auto-finish is not offered while the waste holds a card');
  await dblCard(cd(SP, 13));
  await waitResult();
  st = await getStats();
  ok(st.bestTime === 30 && st.bestMoves === 8, `a slower win keeps earlier bests (${JSON.stringify(st)})`);
  ok(st.played === 9 && st.won === 6 && st.streak === 5, `a slower win still counts the win and streak (${JSON.stringify(st)})`);
  await page.click('.result .btn--primary');
  await page.waitForFunction(() => !document.querySelector('.result'));

  /* ============================================================
     8. Auto-finish
     ============================================================ */
  const stateE = craft({
    t: [[cd(SP, 13)], [cd(HR, 13)], [cd(DI, 13)], [cd(CL, 13)], [], [], []],
    f: upToQ, fill: false, moves: 20, ms: 10000, started: false
  });
  await setStats({ played: 1, won: 0, bestTime: 0, bestMoves: 0, streak: 0 });
  await load(stateE);
  ok(await page.locator('[data-auto]').isVisible(), 'Auto-finish appears when stock+waste are empty and all tableau cards are face up');
  ok((await count('.sol-card[data-pile="t"].is-down')) === 0 && (await count('.sol-card[data-pile="s"]')) === 0, 'auto-finish position is fully face up with an empty stock');
  await top();
  await shot('auto');
  await clickSlot('s', 0);
  ok((await hud()).moves === '20' && (await count('.result__title')) === 0, 'clicking the stock when stock and waste are empty does nothing');
  await page.click('[data-auto]');
  await waitResult();
  let fCounts = [];
  for (let i = 0; i < 4; i++) fCounts.push(await count(`.sol-card[data-pile="f"][data-col="${i}"]`));
  ok(fCounts.join(',') === '13,13,13,13', `Auto-finish sends every card home (${fCounts.join(',')})`);
  st = await getStats();
  const autoState = await getState();
  const autoSecs = Math.max(1, Math.round(autoState.ms / 1000));
  const autoMap = Object.fromEntries(await overlayStats());
  ok(autoState.moves === 24 && autoMap.Moves === '24', 'Auto-finish counts one move per card (24)');
  ok(autoSecs >= 10 && autoSecs <= 12 && autoMap.Time === fmtT(autoSecs) && st.bestTime === autoSecs, `Auto-finish keeps the timer (${autoMap.Time} from ${autoState.ms}ms, best ${st.bestTime})`);
  ok(st.won === 1 && st.streak === 1 && st.bestMoves === 24, `Auto-finish win is recorded (${JSON.stringify(st)})`);
  await page.click('.result .btn--primary');
  await page.waitForFunction(() => !document.querySelector('.result'));

  // Streak resets when a deal in progress is abandoned.
  await page.keyboard.press('Space');
  await page.click('[data-new]');
  st = await getStats();
  ok(st.streak === 0 && st.played === 3 && st.won === 1, `New deal after a move resets the streak (${JSON.stringify(st)})`);
  ok(!(await page.locator('[data-stats]').textContent()).includes('Streak'), 'footer drops the streak after it resets');

  // Reduced motion: auto-finish completes instantly from the keyboard shortcut.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await setStats({ played: 1, won: 0, bestTime: 0, bestMoves: 0, streak: 0 });
  await load(stateE);
  await page.keyboard.press('a');
  await waitResult();
  st = await getStats();
  ok((await count('.sol-card[data-pile="f"]')) === 52 && st.won === 1 && st.streak === 1, 'reduced-motion Auto-finish (A key) sends all cards home and records the win');
  await page.click('.result .btn--primary');
  await page.waitForFunction(() => !document.querySelector('.result'));
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  /* ============================================================
     9. Invalid saved state falls back to a fresh deal
     ============================================================ */
  await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ v: 1, t: [[1, 2]], f: [], s: [], w: [], moves: 3 })), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(80);
  ok((await count('.sol-card')) === 52 && (await count('.sol-card[data-pile="t"]')) === 28 && (await hud()).stock === '24', 'corrupt saved state is rejected and a fresh deal is dealt');

  /* ============================================================
     10. Screenshots: mid-game, dark, mobile
     ============================================================ */
  const showcase = craft({
    t: [
      [dn(cd(CL, 10)), dn(cd(HR, 4)), cd(SP, 13), cd(DI, 12), cd(CL, 11)],
      [dn(cd(DI, 8)), dn(cd(SP, 3)), cd(SP, 9), cd(HR, 8), cd(CL, 7)],
      [dn(cd(HR, 6)), cd(DI, 10)],
      [dn(cd(CL, 5)), cd(SP, 6), cd(HR, 5)],
      [dn(cd(DI, 4)), dn(cd(CL, 2)), cd(HR, 13)],
      [dn(cd(DI, 7)), cd(CL, 8)],
      [dn(cd(DI, 6)), dn(cd(DI, 5)), cd(CL, 4), cd(DI, 3)]
    ],
    f: [[cd(SP, 1), cd(SP, 2)], [cd(HR, 1), cd(HR, 2), cd(HR, 3)], [cd(DI, 1)], []],
    w: [cd(HR, 9), cd(HR, 10), cd(HR, 11)],
    moves: 23, ms: 134000, started: true
  });
  await setStats({ played: 6, won: 2, bestTime: 132, bestMoves: 96, streak: 1 });
  await load(showcase);
  ok((await count('.sol-card[data-pile="s"]')) === 19, 'showcase deal is complete (19 cards in stock)');
  ok((await page.locator('[data-auto]').isHidden()), 'auto-finish hidden while stock is not empty');
  await clickCard(cd(SP, 9), 0.1);
  ok((await selCount()) === 3 && (await page.locator(`.sol-card[data-c="${cd(DI, 10)}"].is-ok`).count()) === 1, 'showcase: 9♠ 8♥ 7♣ selects and highlights 10♦');
  await top();
  await shot('mid');

  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(300);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  await top();
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  let m = await page.evaluate(() => {
    const g = document.querySelector('.g-solitaire').getBoundingClientRect();
    const b = document.querySelector('.sol__board').getBoundingClientRect();
    const c = document.querySelector('.sol-card').getBoundingClientRect();
    const s = document.querySelector('.sol-slot').getBoundingClientRect();
    return { sw: document.documentElement.scrollWidth, iw: window.innerWidth, gb: Math.round(g.bottom), gr: Math.round(g.right), bb: Math.round(b.bottom), bw: Math.round(b.width), cw: +c.width.toFixed(1), ch: +c.height.toFixed(1), sw2: +s.width.toFixed(1) };
  });
  ok(m.sw <= m.iw, 'no horizontal overflow at 390×844');
  ok(m.gb <= 844, `whole game fits above the fold at 390×844 (bottom ${m.gb})`);
  ok(m.cw >= 38 && m.cw <= 50, `mobile cards stay readable at ~40px wide (${m.cw})`);
  let colXs = await page.evaluate(() => {
    const xs = [];
    for (let c = 0; c < 7; c++) {
      const els = Array.from(document.querySelectorAll(`.sol-card[data-pile="t"][data-col="${c}"]`));
      if (els.length) xs.push(Math.round(els[0].getBoundingClientRect().x));
    }
    return xs;
  });
  ok(colXs.length === 7 && colXs.every((x, i) => i === 0 || x > colXs[i - 1] + 30), `seven columns are visible side by side on mobile (${colXs.join(',')})`);
  ok(await page.locator('[data-new]').isVisible() && await page.locator('[data-undo]').isVisible() && await page.locator('[data-mode="3"]').isVisible(), 'HUD controls remain visible on mobile');
  await top();
  await shot('mobile');

  // Tap-to-move on mobile: tap 9♠ run head, then tap 10♦ destination.
  await page.keyboard.press('Escape');
  await clickCard(cd(SP, 9), 0.12);
  await clickCard(cd(DI, 10), 0.5);
  ok((await ids('t', 2)) === [dn(cd(HR, 6)), cd(DI, 10), cd(SP, 9), cd(HR, 8), cd(CL, 7)].join(','), 'tap-select then tap-destination moves the run on mobile');
  ok((await count('.sol-card[data-pile="t"][data-col="1"]')) === 2, 'mobile move exposes the next card in the source column');

  // Dark theme on a phone-sized screen.
  await top();
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(260);
  await shot('mobile-dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(180);

  // Real touch drag and tap through CDP (pointerType "touch").
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  await load(stateC);
  let tt = await cardCenter(cd(SP, 10), 0.5);
  let tb = await box(`.sol-card[data-c="${cd(HR, 9)}"]`);
  await touch('touchStart', tb.x + tb.width / 2, tb.y + tb.height * 0.1);
  for (let i = 1; i <= 8; i++) {
    await touch('touchMove', tb.x + tb.width / 2 + (tt[0] - tb.x - tb.width / 2) * i / 8, tb.y + tb.height * 0.1 + (tt[1] - tb.y - tb.height * 0.1) * i / 8);
    await page.waitForTimeout(16);
  }
  await touch('touchEnd', 0, 0);
  await settle();
  ok((await ids('t', 1)) === [dn(cd(CL, 3)), cd(SP, 10), cd(HR, 9), cd(SP, 8), cd(HR, 7)].join(','), 'touch drag moves the 9♥ run onto 10♠ on mobile');
  ok((await ids('t', 0)) === String(cd(DI, 4)) && (await count(`.sol-card[data-c="${cd(DI, 4)}"].is-down`)) === 0, 'touch drag flips the exposed card face up');
  let sb = await box('.sol-slot[data-pile="s"][data-col="0"]');
  await touch('touchStart', sb.x + sb.width / 2, sb.y + sb.height / 2);
  await touch('touchEnd', 0, 0);
  await settle();
  ok((await count('.sol-card[data-pile="w"]')) === 2 && (await count('.sol-card[data-pile="s"]')) === 38, 'touch tap on the stock draws a card');
  const overflow = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, sy: window.scrollY }));
  ok(overflow.sw <= overflow.iw && overflow.sy === 0, 'touch dragging does not scroll the page');

  // Auto-finish button on mobile keeps the whole game above the fold.
  await load(stateE);
  let ma = await page.evaluate(() => {
    const g = document.querySelector('.g-solitaire').getBoundingClientRect();
    const a = document.querySelector('[data-auto]').getBoundingClientRect();
    return { gb: Math.round(g.bottom), auto: a.width > 0 && a.height > 0, sw: document.documentElement.scrollWidth, iw: window.innerWidth };
  });
  ok(ma.auto && ma.gb <= 844 && ma.sw <= ma.iw, `mobile layout with Auto-finish visible still fits above the fold (bottom ${ma.gb})`);
  await top();
  await shot('mobile-auto');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(200);

  /* ============================================================
     11. Long column compression + keyboard New deal
     ============================================================ */
  const longCol = [cd(SP, 13), cd(HR, 12), cd(SP, 11), cd(HR, 10), cd(SP, 9), cd(HR, 8), cd(SP, 7), cd(HR, 6), cd(SP, 5), cd(HR, 4), cd(SP, 3), cd(HR, 2), cd(SP, 1)];
  await load(craft({ t: [longCol, [], [], [], [], [], []], started: false }));
  let tall = await page.evaluate(() => {
    const b = document.querySelector('.sol__board').getBoundingClientRect();
    const cards = Array.from(document.querySelectorAll('.sol-card[data-pile="t"][data-col="0"]')).sort((a, c) => Number(a.dataset.i) - Number(c.dataset.i));
    const first = cards[0].getBoundingClientRect();
    const last = cards[cards.length - 1].getBoundingClientRect();
    const second = cards[1].getBoundingClientRect();
    let rankCut = -99;
    for (let i = 0; i < cards.length - 1; i++) {
      const ix = cards[i].querySelector('.sol-card__ix').getBoundingClientRect();
      const nextTop = cards[i + 1].getBoundingClientRect().top;
      rankCut = Math.max(rankCut, ix.bottom - nextTop);
    }
    return { boardBottom: Math.round(b.bottom), lastBottom: Math.round(last.bottom), n: cards.length, step: +(second.y - first.y).toFixed(1), lastH: Math.round(last.height), rankCut: +rankCut.toFixed(1) };
  });
  ok(tall.n === 13 && tall.lastBottom <= tall.boardBottom - 4, `a 13-card column still fits inside the board (bottom ${tall.lastBottom} vs ${tall.boardBottom})`);
  ok(tall.step > 6, `a 13-card column compresses its overlap but keeps cards distinguishable (step ${tall.step}px)`);
  ok(tall.rankCut <= 0.5, `stacked face-up cards show their full rank and suit strip (worst overlap ${tall.rankCut}px)`);
  await clickCard(cd(HR, 10), 0.05);
  ok((await selCount()) === 10, 'clicking a buried card in a long column selects the 10-card run from there');
  await page.keyboard.press('Escape');

  const before = await getState();
  await page.keyboard.press('n');
  const after = await getState();
  ok(after.moves === 0 && after.won === false && (await count('.sol-card[data-pile="t"]')) === 28, 'N starts a new deal');
  ok(after.t[0].join(',') !== before.t[0].join(',') || after.t[6].join(',') !== before.t[6].join(','), 'new deal is a fresh shuffle');

  /* ============================================================
     12. End-to-end greedy play-through with real clicks on a mid-game deal
     ============================================================ */
  await load(showcase);
  const startMoves = Number((await hud()).moves);
  let played = 0;
  for (let step = 0; step < 18; step++) {
    if (await count('.result__title')) break;
    const cands = [];
    const wt = (await pile('w')).pop();
    if (wt) cands.push(wt.c);
    for (let c = 0; c < 7; c++) { const p = await pile('t', c); if (p.length && !p[p.length - 1].down) cands.push(p[p.length - 1].c); }
    for (let c = 0; c < 4; c++) { const p = await pile('f', c); if (p.length) cands.push(p[p.length - 1].c); }
    let moved = false;
    for (const id of cands) {
      await page.keyboard.press('Escape');
      await clickCard(id, 0.5);
      const okInfo = await page.evaluate(() => Array.from(document.querySelectorAll('.sol-card.is-ok')).map((e) => ({ c: Number(e.dataset.c), pile: e.dataset.pile })));
      if (!okInfo.length) continue;
      const dest = okInfo.find((x) => x.pile === 'f') || okInfo[0];
      const db = await box(`.sol-card[data-c="${dest.c}"]`);
      await page.mouse.click(db.x + db.width / 2, db.y + db.height / 2);
      moved = true; played++;
      await settle(170);
      break;
    }
    if (!moved) {
      await page.keyboard.press('Escape');
      await clickSlot('s', 0);
      await settle(170);
      played++;
    }
  }
  const endState = await getState();
  const allCards = [...endState.t.flat().map((v) => (v < 0 ? -v - 1 : v)), ...endState.f.flat(), ...endState.s, ...endState.w];
  const faceDownUp = endState.t.some((col) => { let seenUp = false; return col.some((v) => { if (v >= 0) { seenUp = true; return false; } return seenUp; }); });
  ok(played >= 8 && Number((await hud()).moves) === startMoves + played, `greedy click play-through made ${played} moves (${startMoves} -> ${(await hud()).moves})`);
  ok(new Set(allCards).size === 52 && allCards.length === 52 && !faceDownUp, 'all 52 cards are still accounted for and face-down cards never sit above face-up cards');
  ok(JSON.parse(await page.evaluate(() => localStorage.getItem('1up:v1:solitaire:stats'))).played >= 6, 'stats survive the play-through');
  await page.click('[data-undo]');
  ok(Number((await hud()).moves) === startMoves + played - 1, 'undo works after the play-through');
}
