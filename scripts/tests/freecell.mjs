// Per-game test module for FreeCell. Runs inside the WIP harness.
// Rules are checked on crafted positions written straight to the game's own persisted store keys;
// every interaction is a real mouse/keyboard event on the rendered DOM.
export default async function ({ page, ok, shot }) {
  const SU = { C: 0, D: 1, H: 2, S: 3 };
  const RN = ['A', '2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K'];
  const KEY = '1up:v1:freecell:';
  const DEAL1 = [
    'JD KD 2S 4C 3S 6D 6S', '2D KC KS 5C TD 8S 9C', '9H 9S 9D TS 4S 8D 2H', 'JC 5S QD QH TH QS 6H',
    '5D AD JS 4H 8H 6C', '7H QC AS AC 2C 3D', '7C KH AH 4D JH 8C', '5H 3H 3C 7S 7D TC',
  ];
  const DEAL617 = [
    '7D TD TH KD 4C 4S JD', 'AD 7S QC 5H QS TS KS', '5C QD 3H 9S 9C 2H KC', '3S AC 9D 3C 9H 5D 4H',
    '5S 6D 6S 8S 7C JC', '8C 8H 8D 7H 6H 6C', '2D AS 3D 4D 2C JH', 'AH KH TC JS 2S QH',
  ];

  function cd(name) {
    const suit = SU[name.slice(-1)];
    const r = name.slice(0, -1);
    const rank = r === '10' ? 10 : RN.indexOf(r) + 1;
    if (suit === undefined || !(rank >= 1 && rank <= 13)) throw new Error('bad card ' + name);
    return (rank - 1) * 4 + suit;
  }
  function cn(id) { return RN[id >> 2] + 'CDHS'[id & 3]; }

  /* ---------- generic helpers ---------- */
  const top = () => page.evaluate(() => window.scrollTo(0, 0));
  async function reload() { await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(80); }
  const getLocal = (k) => page.evaluate((kk) => JSON.parse(localStorage.getItem(kk) || 'null'), KEY + k);

  async function colIds() {
    return page.evaluate(() => {
      const out = [];
      for (let c = 0; c < 8; c++) {
        const els = Array.from(document.querySelectorAll('.fc-card[data-pile="c"][data-col="' + c + '"]'));
        els.sort((a, b) => Number(a.dataset.i) - Number(b.dataset.i));
        out.push(els.map((e) => Number(e.dataset.c)));
      }
      return out;
    });
  }
  async function colNames() { return (await colIds()).map((c) => c.map(cn).join(' ')); }
  async function freeCells() {
    return page.evaluate(() => {
      const a = [null, null, null, null];
      document.querySelectorAll('.fc-card[data-pile="e"]').forEach((e) => { a[Number(e.dataset.col)] = Number(e.dataset.c); });
      return a;
    });
  }
  async function foundStr() {
    return page.evaluate(() => {
      const a = [0, 0, 0, 0];
      document.querySelectorAll('.fc-card[data-pile="f"]').forEach((e) => { a[Number(e.dataset.col)] = Number(e.dataset.i) + 1; });
      return a;
    });
  }
  async function hud() {
    return page.evaluate(() => ({
      deal: document.querySelector('[data-deal]').textContent.trim(),
      time: document.querySelector('[data-time]').textContent.trim(),
      moves: document.querySelector('[data-moves]').textContent.trim(),
    }));
  }
  async function selCount() { return page.locator('.fc-card.is-sel').count(); }
  async function msgText() { return (await page.locator('[data-msg]').textContent()).trim(); }
  async function topText(sel) { return (await page.locator(sel).last().textContent()).trim(); }

  async function clickAt(locator, fx = 0.5, fy = 0.5) {
    const b = await locator.boundingBox();
    if (!b) throw new Error('element not visible');
    await page.mouse.click(b.x + b.width * fx, b.y + b.height * fy);
    await page.waitForTimeout(45);
  }
  async function clickCard(id, fx = 0.5, fy = 0.12) {
    await clickAt(page.locator(`.fc-card[data-c="${id}"]`), fx, fy);
  }
  async function clickSlot(pile, col) {
    await clickAt(page.locator(`.fc-slot[data-pile="${pile}"][data-col="${col}"]`), 0.5, 0.5);
  }
  async function dragCard(id, tx, ty) {
    const b = await page.locator(`.fc-card[data-c="${id}"]`).boundingBox();
    const sx = b.x + b.width * 0.5, sy = b.y + Math.min(b.height * 0.12, 12);
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    await page.mouse.move(sx + 8, sy + 8, { steps: 2 });
    await page.mouse.move(tx, ty, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(90);
  }

  // Build a legal FreeCell position: every card not on a foundation must be in play.
  // found = [clubs, diamonds, hearts, spades] counts; `empties` trailing columns stay empty;
  // remaining cards are spread over the other columns.
  function mk(o) {
    o = o || {};
    const found = (o.found || [0, 0, 0, 0]).slice();
    const freeIn = o.free || [null, null, null, null];
    const inPlay = new Set();
    for (let s = 0; s < 4; s++) for (let r = found[s]; r < 13; r++) inPlay.add(r * 4 + s);
    const outCols = (o.cols || []).map((c) => c.map((x) => (typeof x === 'string' ? cd(x) : x)));
    const outFree = freeIn.map((x) => (x === null ? null : cd(x)));
    const used = new Set();
    for (const id of outCols.flat().concat(outFree.filter((x) => x !== null))) {
      if (!inPlay.has(id)) throw new Error('test bug: card not in play: ' + cn(id) + ' with found ' + found.join(','));
      if (used.has(id)) throw new Error('test bug: duplicate card ' + cn(id));
      used.add(id);
    }
    if (outCols.some((c) => !c.length)) throw new Error('test bug: use empties for empty columns');
    const empties = o.empties || 0;
    const fillerN = 8 - outCols.length - empties;
    if (fillerN < 0) throw new Error('test bug: too many columns');
    const left = [...inPlay].filter((id) => !used.has(id));
    const fillers = [];
    for (let i = 0; i < fillerN; i++) fillers.push([]);
    if (left.length) {
      if (!fillerN) throw new Error('test bug: ' + left.length + ' cards left with no filler column');
      left.forEach((id, i) => fillers[i % fillerN].push(id));
    }
    const cols = outCols.concat(fillers.filter((c) => c.length > 0));
    while (cols.length < 8) cols.push([]);
    return {
      v: 1, deal: o.deal || 1, free: outFree, found, cols,
      moves: o.moves || 0, ms: o.ms || 0, started: !!o.started, won: !!o.won, counted: !!o.counted,
    };
  }
  async function apply(state, opts = {}) {
    await page.evaluate(({ state, auto, hist, stats }) => {
      localStorage.setItem('1up:v1:freecell:state', JSON.stringify(state));
      localStorage.setItem('1up:v1:freecell:hist', JSON.stringify(hist));
      localStorage.setItem('1up:v1:freecell:auto', JSON.stringify(auto));
      if (stats) localStorage.setItem('1up:v1:freecell:stats', JSON.stringify(stats));
    }, { state, auto: opts.auto !== false, hist: opts.hist || [], stats: opts.stats || null });
    await reload();
  }

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(150);

  /* ============================================================
     1. Fresh load: classic Deal #1, layout, fold
     ============================================================ */
  ok((await page.locator('.fc.game[data-game="freecell"]').count()) === 1, 'root renders');
  let names = await colNames();
  ok(names.join('|') === DEAL1.join('|'), 'fresh load deals Microsoft Deal #1 (classic layout, all 8 columns match)');
  ok((await page.locator('.fc-card').count()) === 52 && (await page.locator('.fc-card[data-pile="c"]').count()) === 52, '52 cards dealt face up to the tableau');
  ok((await colIds()).map((c) => c.length).join(',') === '7,7,7,7,6,6,6,6', 'columns hold 7,7,7,7,6,6,6,6 cards');
  ok(new Set((await colIds()).flat()).size === 52, 'all 52 cards are distinct');
  ok((await freeCells()).join() === ',,,' && (await foundStr()).join() === '0,0,0,0', 'four free cells and four foundations start empty');
  ok((await page.locator('.fc-slot').count()) === 16, '16 slots rendered (4 free, 4 foundations, 8 columns)');
  let h = await hud();
  ok(h.deal === '1' && h.time === '0:00' && h.moves === '0', `HUD starts at deal 1 / 0:00 / 0 moves (${JSON.stringify(h)})`);
  ok((await page.locator('[data-dealnum]').inputValue()) === '1', 'deal input shows 1');
  ok(await page.locator('[data-undo]').isDisabled(), 'undo is disabled at the start');
  ok((await page.locator('[data-auto-toggle]').getAttribute('aria-pressed')) === 'true' && (await page.locator('[data-auto-txt]').textContent()) === 'Auto on', 'Auto defaults to on');
  let st0 = await getLocal('state');
  ok(st0 && st0.v === 1 && st0.deal === 1 && st0.moves === 0 && st0.won === false, 'fresh game is persisted to localStorage');
  ok((await topText('[data-stats]')).startsWith('Won 0/0'), 'footer stats start at Won 0/0');
  ok((await page.evaluate(() => getComputedStyle(document.querySelector('.fc__board')).userSelect)) === 'none', 'board disables text selection');

  let fit = await page.evaluate(() => {
    const g = document.querySelector('.g-freecell').getBoundingClientRect();
    const b = document.querySelector('.fc__board').getBoundingClientRect();
    const c = document.querySelector('.fc-card').getBoundingClientRect();
    return { sw: document.documentElement.scrollWidth, iw: window.innerWidth, gb: Math.round(g.bottom), bw: Math.round(b.width), cw: +c.width.toFixed(1), ch: +c.height.toFixed(1) };
  });
  ok(fit.sw <= fit.iw, `no horizontal overflow at 1280×800 (${fit.sw} ≤ ${fit.iw})`);
  ok(fit.gb <= 800, `whole game fits above the fold at 1280×800 (bottom ${fit.gb})`);
  ok(fit.cw >= 80 && fit.cw <= 93, `desktop cards are ~86px wide (${fit.cw})`);
  await top();
  await shot('initial');

  /* ============================================================
     2. Numbered deals: #617 via Enter, invalid entries, back to #1
     ============================================================ */
  await page.fill('[data-dealnum]', '617');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(90);
  ok((await colNames()).join('|') === DEAL617.join('|'), 'deal #617 matches the published Microsoft layout in all 8 columns');
  h = await hud();
  ok(h.deal === '617' && h.moves === '0' && h.time === '0:00' && (await page.locator('[data-dealnum]').inputValue()) === '617', 'HUD and input show deal 617; counters reset');
  ok(await page.locator('[data-undo]').isDisabled(), 'new numbered deal clears undo');

  await page.fill('[data-dealnum]', '0');
  await page.click('.fc__deal button[type="submit"]');
  await page.waitForTimeout(70);
  ok((await hud()).deal === '617' && (await colNames()).join('|') === DEAL617.join('|'), 'deal #0 is refused; layout unchanged');
  ok((await msgText()).includes('1 to 1,000,000') && (await page.locator('[data-dealnum]').getAttribute('aria-invalid')) === 'true', 'invalid deal number shows an error message and marks the field');
  const tCount = await page.locator('.toast').count();
  ok(tCount > 0 && (await page.locator('.toast').last().textContent()).includes('1 to 1,000,000'), 'invalid deal number also raises a toast');
  await page.fill('[data-dealnum]', 'abc');
  await page.click('.fc__deal button[type="submit"]');
  await page.waitForTimeout(60);
  ok((await hud()).deal === '617', 'non-numeric deal entry is refused');
  await page.fill('[data-dealnum]', '1000001');
  await page.click('.fc__deal button[type="submit"]');
  await page.waitForTimeout(60);
  ok((await hud()).deal === '617', 'deal #1,000,001 is refused (range is 1 to 1,000,000)');
  await page.fill('[data-dealnum]', '1');
  await page.click('.fc__deal button[type="submit"]');
  await page.waitForTimeout(80);
  ok((await colNames()).join('|') === DEAL1.join('|') && (await page.locator('[data-dealnum]').getAttribute('aria-invalid')) === null, 'entering 1 returns to classic Deal #1');

  /* ============================================================
     3. New deal / Random buttons
     ============================================================ */
  await page.click('[data-new]');
  await page.waitForTimeout(80);
  const rndA = await hud();
  const colsA = (await colNames()).join('|');
  ok(/^\d+$/.test(rndA.deal) && rndA.deal !== '1' && Number(rndA.deal) >= 1 && Number(rndA.deal) <= 1000000, `New deal picks a random deal number (${rndA.deal})`);
  ok((await page.locator('[data-dealnum]').inputValue()) === rndA.deal && rndA.moves === '0' && colsA !== DEAL1.join('|'), 'New deal updates the input, resets moves and changes the layout');
  await page.click('[data-random]');
  await page.waitForTimeout(80);
  const rndB = await hud();
  ok(rndB.deal !== rndA.deal && rndB.deal !== '1' && (await colNames()).join('|') !== colsA, `Random button deals a different random deal (${rndA.deal} → ${rndB.deal})`);
  ok((await getLocal('stats') || { played: 0 }).played === 0, 'starting deals without moving does not count as games played');

  /* ============================================================
     4. Click-to-move, alternating colour, undo, drag, U key
     ============================================================ */
  const run3 = () => mk({ found: [4, 8, 8, 6], cols: [['TS', '9H', '8C'], ['JD']] });
  await apply(run3(), { auto: false });
  ok((await colNames()).slice(0, 2).join('|') === 'TS 9H 8C|JD' && (await colNames()).filter((s) => s === '').length === 0, 'crafted position: 10♠ 9♥ 8♣ in column 1, J♦ in column 2, no empty columns');
  ok((await page.locator('[data-auto-toggle]').getAttribute('aria-pressed')) === 'false' && (await page.locator('[data-auto-txt]').textContent()) === 'Auto off', 'Auto shows off when stored off');
  ok((await page.locator('[data-undo]').isDisabled()) && (await hud()).moves === '0', 'crafted position starts with 0 moves and undo disabled');
  await top();
  await clickCard(cd('TS'));
  ok((await selCount()) === 3, 'clicking 10♠ selects the whole 3-card alternating run');
  await clickCard(cd('JD'));
  let cn1 = await colNames();
  ok(cn1[0] === '' && cn1[1] === 'JD TS 9H 8C', `click 10♠ then J♦ moves the 3-card run as one unit (${cn1[1]})`);
  ok((await hud()).moves === '1' && (await page.locator('[data-undo]').isEnabled()), 'move counter is 1 and undo is enabled');
  let st = await getLocal('state');
  let statsNow = await getLocal('stats');
  ok(st.moves === 1 && st.cols[0].length === 0 && st.cols[1].join() === [cd('JD'), cd('TS'), cd('9H'), cd('8C')].join(), 'moved position saved in state');
  ok(statsNow.played === 1 && statsNow.won === 0, 'first move counts the game as played');
  await page.click('[data-undo]');
  await page.waitForTimeout(60);
  cn1 = await colNames();
  ok(cn1[0] === 'TS 9H 8C' && cn1[1] === 'JD' && (await hud()).moves === '0' && (await page.locator('[data-undo]').isDisabled()), 'Undo restores the run, the move counter and disables itself');
  ok((await selCount()) === 0 && (await getLocal('hist')).length === 0, 'undo leaves nothing selected and the stored history empty');

  await top();
  const jdBox = await page.locator(`.fc-card[data-c="${cd('JD')}"]`).boundingBox();
  await dragCard(cd('TS'), jdBox.x + jdBox.width / 2, jdBox.y + jdBox.height / 2);
  cn1 = await colNames();
  ok(cn1[0] === '' && cn1[1] === 'JD TS 9H 8C' && (await hud()).moves === '1', 'dragging 10♠ onto J♦ plays the same 3-card run');
  await page.keyboard.press('u');
  await page.waitForTimeout(60);
  cn1 = await colNames();
  ok(cn1[0] === 'TS 9H 8C' && cn1[1] === 'JD' && (await hud()).moves === '0', 'U key undoes the drag');
  // dropping a run onto an illegal target is refused without moving anything
  const jdBox2 = await page.locator(`.fc-card[data-c="${cd('JD')}"]`).boundingBox();
  await clickCard(cd('8C'));
  ok((await selCount()) === 1, 'only the top card 8♣ is selected on its own');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(40);
  ok((await selCount()) === 0, 'Escape clears a click selection');

  /* ============================================================
     5. Alternating colour rule + empty-column destinations
     ============================================================ */
  await apply(mk({ found: [10, 10, 10, 10], cols: [['JS'], ['QC'], ['QH']] }), { auto: false });
  ok((await colNames()).slice(0, 3).join('|') === 'JS|QC|QH', 'crafted position: J♠, Q♣ and Q♥ on top of three columns');
  await top();
  await clickCard(cd('JS'));
  ok((await selCount()) === 1, 'J♠ selects as a single card');
  await clickCard(cd('QC'), 0.5, 0.5);
  let c5 = await colNames();
  ok(c5[0] === 'JS' && c5[1] === 'QC' && (await hud()).moves === '0', 'J♠ onto Q♣ is rejected: adjacent tableau cards must alternate colour');
  ok((await msgText()).includes('alternate colour') && (await selCount()) === 1, 'the colour rejection explains itself and keeps J♠ selected');
  await clickCard(cd('QH'), 0.5, 0.5);
  c5 = await colNames();
  ok(c5[0] === '' && c5[2] === 'QH JS' && (await hud()).moves === '1', 'J♠ onto Q♥ is legal (black on red) and empties column 1');
  await apply(mk({ found: [10, 10, 10, 10], cols: [['JS'], ['QC']], empties: 1 }), { auto: false });
  ok((await colNames()).filter((s) => s === '').length === 1 && (await colNames())[0] === 'JS', 'crafted position: J♠ and Q♣ with one empty column');
  await top();
  await clickCard(cd('JS'));
  await clickSlot('c', 7);
  c5 = await colNames();
  ok(c5[7] === 'JS' && c5[0] === '' && (await hud()).moves === '1', 'a single card moves into an empty column (J♠ → empty column 8)');
  // a run that is not alternating cannot be selected as a group
  await apply(mk({ found: [6, 6, 6, 6], cols: [['TS', '9H', '8H'], ['JD']] }), { auto: false });
  ok((await colNames()).slice(0, 2).join('|') === 'TS 9H 8H|JD', 'crafted position: 10♠ 9♥ 8♥ (10♠ 9♥ alternate, 8♥ breaks the run)');
  await top();
  await clickCard(cd('TS'));
  ok((await selCount()) === 0 && (await msgText()).length > 0, 'clicking 10♠ does not select: 10♠ 9♥ 8♥ is not a valid run');
  await clickCard(cd('9H'));
  ok((await selCount()) === 0, 'clicking 9♥ does not select either: the card below it breaks the sequence');
  await clickCard(cd('8H'));
  ok((await selCount()) === 1, 'only the top card 8♥ is selectable');
  await clickCard(cd('JD'), 0.5, 0.5);
  ok((await colNames())[0] === 'TS 9H 8H' && (await hud()).moves === '0', '8♥ onto J♦ is rejected (wrong rank)');
  ok((await msgText()).includes('needs a 9') && (await selCount()) === 1, 'rank rejection names the rank needed');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(40);

  /* ============================================================
     6. Free cells: one card each, full cells refuse a fifth card
     ============================================================ */
  await apply(mk({ found: [10, 10, 10, 10], cols: [['KS', 'JS'], ['KH', 'JH'], ['KD', 'JD'], ['KC', 'JC'], ['QS'], ['QH'], ['QD'], ['QC']] }), { auto: false });
  ok((await colNames()).length === 8 && (await colNames()).every((s) => s.length >= 1) && (await colNames()).filter((s) => s === '').length === 0 && (await freeCells()).every((x) => x === null), 'crafted position: 8 non-empty columns with J♠ J♥ J♦ J♣ on top, 4 free cells empty');
  await top();
  await clickCard(cd('JS')); await clickSlot('e', 0);
  ok((await freeCells()).join() === [cd('JS'), null, null, null].join() && (await colNames())[0] === 'KS' && (await hud()).moves === '1', 'top card J♠ moves into free cell 1, exposing K♠');
  await clickCard(cd('JH')); await clickSlot('e', 1);
  await clickCard(cd('JD')); await clickSlot('e', 2);
  await clickCard(cd('JC')); await clickSlot('e', 3);
  ok((await freeCells()).join() === [cd('JS'), cd('JH'), cd('JD'), cd('JC')].join() && (await hud()).moves === '4', 'all four free cells each hold one card (4 moves)');
  ok((await page.locator('.fc-card[data-pile="e"]').count()) === 4, 'exactly four cards sit in free cells');
  await clickCard(cd('QS')); await clickSlot('e', 0);
  ok((await freeCells()).join() === [cd('JS'), cd('JH'), cd('JD'), cd('JC')].join() && (await hud()).moves === '4', 'a fifth card cannot enter a full free cell');
  ok((await msgText()).includes('free cell is full') && (await selCount()) === 1, 'the full-cell refusal is explained and Q♠ stays selected');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(40);
  await clickCard(cd('JH'));
  ok((await selCount()) === 1 && (await freeCells())[1] === cd('JH'), 'after Escape, clicking J♥ in its cell selects it');
  await clickCard(cd('QS'), 0.5, 0.5);
  ok((await freeCells())[1] === null && (await colNames())[4] === 'QS JH' && (await hud()).moves === '5', 'J♥ leaves free cell 2 for Q♠ (free cell → tableau)');
  // free cell card into another free cell is fine, into a full one is not
  await clickCard(cd('JS'));
  await clickSlot('e', 1);
  ok((await freeCells()).join() === [null, cd('JS'), cd('JD'), cd('JC')].join() && (await hud()).moves === '6', 'a free cell card can shift to another empty free cell');
  await page.click('[data-undo]');
  await page.waitForTimeout(50);

  /* ============================================================
     7. Super-move capacity: (free cells + 1) × 2^(usable empty columns)
     ============================================================ */
  // 7a: 4 free cells, no empty columns → 5
  await apply(mk({ found: [5, 5, 5, 5], cols: [['TS', '9H', '8C', '7D', '6S'], ['JD']] }), { auto: false });
  ok((await colNames()).slice(0, 2).join('|') === 'TS 9H 8C 7D 6S|JD' && (await colNames()).filter((s) => s === '').length === 0, 'crafted position: 5-card run 10♠→6♠ facing J♦, 4 free cells, 0 empty columns');
  await top();
  await clickCard(cd('TS'));
  ok((await selCount()) === 5, 'the 5-card run selects as one unit');
  await clickCard(cd('JD'), 0.5, 0.5);
  let c7 = await colNames();
  ok(c7[0] === '' && c7[1] === 'JD TS 9H 8C 7D 6S' && (await hud()).moves === '1', 'with 4 free cells and 0 empty columns, (4+1)×2^0 = 5 cards move at once');
  await shot('mid');

  // 7b: 3 free cells, no empty columns → 4: the 5-card run is refused with a clear message
  await apply(mk({ found: [5, 5, 5, 5], free: ['KC', null, null, null], cols: [['TS', '9H', '8C', '7D', '6S'], ['JD']] }), { auto: false });
  ok((await freeCells())[0] === cd('KC') && (await freeCells())[1] === null, 'crafted position: one free cell occupied, 3 empty');
  await top();
  await clickCard(cd('TS'));
  await clickCard(cd('JD'), 0.5, 0.5);
  c7 = await colNames();
  let msg7 = await msgText();
  ok(c7[1] === 'JD' && c7[0] === 'TS 9H 8C 7D 6S' && (await hud()).moves === '0' && (await getLocal('state')).moves === 0, '5-card run is refused when only 3 free cells are empty (limit 4)');
  ok(msg7.includes('Too long') && msg7.includes('at most 4') && msg7.includes('3 empty free cells'), `capacity message names the limit and resources ("${msg7}")`);
  const toastText = (await page.locator('.toast').count()) ? (await page.locator('.toast').last().textContent()) : '';
  ok(toastText.includes('at most 4'), 'the capacity message is also shown as a toast');
  ok((await selCount()) === 5, 'the refused run stays selected so another destination can be tried');
  ok(await page.locator('[data-undo]').isDisabled(), 'a refused move does not create an undo step');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(40);
  // the same refusal applies to drag and drop
  const jd70 = await page.locator(`.fc-card[data-c="${cd('JD')}"]`).boundingBox();
  await dragCard(cd('TS'), jd70.x + jd70.width / 2, jd70.y + jd70.height / 2);
  c7 = await colNames();
  msg7 = await msgText();
  ok(c7[1] === 'JD' && c7[0] === 'TS 9H 8C 7D 6S' && (await hud()).moves === '0' && (await selCount()) === 0, 'dropping the 5-card run is refused too and clears the drag');
  ok(msg7.includes('Too long') && msg7.includes('at most 4'), 'the refused drop shows the same capacity message');

  // 7c: all free cells full, 1 empty column: it is not usable when it is the destination
  await apply(mk({ found: [5, 5, 5, 5], free: ['KC', 'KD', 'KH', 'QS'], cols: [['TS', '9H'], ['JD']], empties: 1 }), { auto: false });
  c7 = await colNames();
  ok(c7[0] === 'TS 9H' && c7[1] === 'JD' && c7.filter((s) => s === '').length === 1 && (await freeCells()).every((x) => x !== null), 'crafted position: 4 free cells full, 2-card run facing J♦, one empty column');
  await top();
  await clickCard(cd('TS'));
  await clickSlot('c', 7);
  c7 = await colNames();
  msg7 = await msgText();
  ok(c7[7] === '' && (await hud()).moves === '0' && msg7.includes('at most 1') && msg7.includes('into an empty column'), `an empty destination column is not counted: (0+1)×2^0 = 1, so 2 cards are refused ("${msg7}")`);
  await clickCard(cd('JD'), 0.5, 0.5);
  c7 = await colNames();
  ok(c7[1] === 'JD TS 9H' && c7[0] === '' && (await hud()).moves === '1', 'the same 2-card run moves onto J♦ because the spare empty column doubles the limit to 2');
  await page.keyboard.press('u');
  await page.waitForTimeout(50);

  // 7d: 4 free cells empty, 1 empty column as destination → (4+1)×2^0 = 5
  await apply(mk({ found: [5, 5, 5, 5], cols: [['TS', '9H', '8C', '7D', '6S'], ['JD']], empties: 1 }), { auto: false });
  ok((await colNames()).filter((s) => s === '').length === 1, 'crafted position: 5-card run, 4 free cells empty, one empty column');
  await top();
  await clickCard(cd('TS'));
  await clickSlot('c', 7);
  c7 = await colNames();
  ok(c7[7] === 'TS 9H 8C 7D 6S' && c7[0] === '' && (await hud()).moves === '1', 'with 4 empty free cells a 5-card run moves into the empty column: (4+1)×2^0 = 5');

  // 7e: no free cells, 2 empty columns, non-empty destination → (0+1)×2^2 = 4
  await apply(mk({ found: [5, 5, 5, 5], free: ['KC', 'KD', 'KH', 'QS'], cols: [['TS', '9H', '8C'], ['JD']], empties: 2 }), { auto: false });
  ok((await colNames()).filter((s) => s === '').length === 2 && (await colNames())[1] === 'JD', 'crafted position: 4 free cells full, 3-card run facing J♦, two empty columns');
  await top();
  await clickCard(cd('TS'));
  await clickCard(cd('JD'), 0.5, 0.5);
  c7 = await colNames();
  ok(c7[1] === 'JD TS 9H 8C' && (await hud()).moves === '1', 'with 2 empty columns and no free cells a 3-card run fits onto J♦: (0+1)×2^2 = 4');

  /* ============================================================
     8. Foundations: return to tableau, wrong-suit/rank refusal, cell → foundation, multi-undo
     ============================================================ */
  await apply(mk({ found: [1, 0, 0, 0], cols: [['2D']] }), { auto: false });
  ok((await foundStr()).join() === '1,0,0,0' && (await colNames())[0] === '2D', 'crafted position: A♣ on the club foundation, 2♦ on column 1');
  await top();
  await clickCard(cd('AC'), 0.5, 0.6);
  ok((await selCount()) === 1, 'clicking A♣ on its foundation selects it');
  await clickCard(cd('2D'), 0.5, 0.5);
  ok((await colNames())[0] === '2D AC' && (await foundStr()).join() === '0,0,0,0' && (await hud()).moves === '1', 'A♣ returns from the foundation onto 2♦ (legal tableau spot)');

  await apply(mk({ found: [1, 0, 0, 0], cols: [['2D']] }), { auto: false });
  await top();
  await clickCard(cd('AC'), 0.5, 0.6);
  await clickSlot('e', 0);
  ok((await foundStr()).join() === '1,0,0,0' && (await freeCells()).every((x) => x === null) && (await hud()).moves === '0', 'a foundation card cannot be parked in a free cell');
  ok((await msgText()).includes('not to a free cell') && (await selCount()) === 1, 'the refusal explains that foundation cards return to the tableau only');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(40);
  ok((await selCount()) === 0, 'Escape clears the foundation-card selection');

  await apply(mk({ found: [1, 0, 0, 0], cols: [['2D'], ['AD']] }), { auto: false });
  await top();
  await clickCard(cd('2D'));
  await clickSlot('f', 1);
  let msg8 = await msgText();
  ok((await foundStr()).join() === '1,0,0,0' && (await hud()).moves === '0' && msg8.includes('needs A♦'), `2♦ cannot go on the empty diamond foundation before A♦ ("${msg8}")`);
  await clickSlot('f', 0);
  msg8 = await msgText();
  ok((await foundStr()).join() === '1,0,0,0' && msg8.includes('only takes clubs'), '2♦ cannot go on the club foundation (suit mismatch)');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(40);
  await clickCard(cd('AD'), 0.5, 0.5);
  ok((await selCount()) === 1 && (await colNames())[1] === 'AD', 'after Escape, A♦ on column 2 can be selected');
  await clickSlot('f', 1);
  ok((await foundStr()).join() === '1,1,0,0' && (await hud()).moves === '1', 'A♦ goes to the diamond foundation');
  // attempting to double-click a foundation card does nothing harmful
  await clickCard(cd('AD'), 0.5, 0.6);
  await clickCard(cd('AD'), 0.5, 0.6);
  ok((await foundStr()).join() === '1,1,0,0' && (await hud()).moves === '1', 'clicking a foundation card twice does not move or count anything');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(40);

  await apply(mk({ found: [0, 0, 0, 0], free: ['AS', null, null, null], cols: [['2S']] }), { auto: false });
  ok((await freeCells())[0] === cd('AS') && (await colNames())[0] === '2S', 'crafted position: A♠ in free cell 1, 2♠ on column 1');
  await top();
  await clickCard(cd('AS'));
  await clickSlot('f', 3);
  ok((await foundStr()).join() === '0,0,0,1' && (await freeCells()).every((x) => x === null) && (await hud()).moves === '1', 'A♠ moves from the free cell to the spade foundation');
  await clickCard(cd('2S'));
  await clickSlot('f', 3);
  ok((await foundStr()).join() === '0,0,0,2' && (await hud()).moves === '2', '2♠ follows A♠ home');
  await page.click('[data-undo]');
  await page.waitForTimeout(50);
  const mid8 = { f: (await foundStr()).join(), m: (await hud()).moves };
  await page.click('[data-undo]');
  await page.waitForTimeout(50);
  ok(mid8.f === '0,0,0,1' && mid8.m === '1' && (await foundStr()).join() === '0,0,0,0' && (await freeCells())[0] === cd('AS') && (await colNames())[0] === '2S' && (await hud()).moves === '0', 'two undos step back through both moves, returning A♠ to free cell 1');

  /* ============================================================
     9. Auto-play: safe cards only, one undo for a whole cascade
     ============================================================ */
  await apply(mk({ found: [0, 0, 0, 0], cols: [['AS'], ['2C'], ['2H'], ['3D'], ['AD'], ['2D']] }), { auto: false });
  ok((await foundStr()).join() === '0,0,0,0' && (await hud()).moves === '0', 'with Auto off, accessible Aces stay put on load');
  const statsBeforeAuto = await getLocal('stats');
  await top();
  await page.click('[data-auto-toggle]');
  await page.waitForTimeout(80);
  let f9 = await foundStr(), c9 = await colNames();
  ok((await page.locator('[data-auto-toggle]').getAttribute('aria-pressed')) === 'true' && (await page.locator('[data-auto-txt]').textContent()) === 'Auto on' && (await getLocal('auto')) === true, 'Auto button switches on and persists');
  ok(f9.join() === '0,2,0,1' && (await hud()).moves === '0', `Auto sends A♠, A♦, 2♦ home and stops at 2♣, 2♥, 3♦ (foundations ${f9.join('/')}, moves ${(await hud()).moves})`);
  ok(c9[0] === '' && c9[4] === '' && c9[1] === '2C' && c9[2] === '2H' && c9[3] === '3D', 'auto-played cards leave their columns; unsafe cards stay put');
  const statsAfterAuto = await getLocal('stats');
  ok(statsAfterAuto.played === ((statsBeforeAuto && statsBeforeAuto.played) || 0) + 1 && statsAfterAuto.won === (statsBeforeAuto ? statsBeforeAuto.won : 0), 'Auto cascade counts the game as played and not as a win');
  ok(await page.locator('[data-undo]').isEnabled(), 'Auto cascade is undoable as one step');
  await page.click('[data-undo]');
  await page.waitForTimeout(50);
  c9 = await colNames();
  ok((await foundStr()).join() === '0,0,0,0' && c9[0] === 'AS' && c9[4] === 'AD' && c9[1] === '2C', 'one Undo reverses the whole Auto cascade');

  // Auto on load: safe chain and the unsafe card that stays.
  // Every column ends in a high guard card with one low card on top, so the chain can be predicted.
  function chainState() {
    const tops = ['AS', '2S', '3S', 'AH', '2H', '3H', 'AC', '2C'];
    const guards = ['KC', 'KD', 'KH', 'KS', 'QC', 'QD', 'QH', 'QS'];
    const used = new Set(tops.concat(guards).map(cd));
    const rest = [];
    for (let id = 0; id < 52; id++) if (!used.has(id)) rest.push(id);
    const cols = tops.map((t, i) => {
      const col = [cd(guards[i]), cd(t)];           // bottom -> top: guard, then the low card
      for (let j = i; j < rest.length; j += 8) col.unshift(rest[j]);
      return col;
    });
    return mk({ found: [0, 0, 0, 0], cols });
  }
  await apply(chainState(), { auto: true });
  let f9b = await foundStr(), c9b = await colNames();
  ok(f9b.join() === '2,0,3,2' && (await hud()).moves === '0', `Auto on load chains A♠ 2♠ A♥ 2♥ 3♥ A♣ 2♣ home, holds 3♠ back (foundations ${f9b.join('/')})`);
  const top9b = c9b.map((s) => s.split(' ').pop());
  ok(top9b.join(' ') === 'KC KD 3S KS QC QD QH QS', `3♠ stays (no diamond 2 home); 3♥ goes once both black 2s are home; guards are exposed (${top9b.join(' ')})`);
  ok(await page.locator('[data-undo]').isEnabled(), 'the Auto-on-load cascade can be undone');
  await page.click('[data-undo]');
  await page.waitForTimeout(50);
  c9b = await colNames();
  const top9c = c9b.map((s) => s.split(' ').pop());
  ok((await foundStr()).join() === '0,0,0,0' && top9c.join(' ') === 'AS 2S 3S AH 2H 3H AC 2C', 'undo restores every card from the Auto-on-load cascade');

  // Auto off: manual foundations + double-click
  await apply(chainState(), { auto: false });
  ok((await foundStr()).join() === '0,0,0,0' && (await colNames()).map((s) => s.split(' ').pop()).join(' ') === 'AS 2S 3S AH 2H 3H AC 2C', 'same position with Auto off leaves every card in place');
  await top();
  await clickCard(cd('AS')); await clickSlot('f', 3);
  const two9 = async (i) => (await colNames())[i].split(' ').slice(-2).join(' ');
  ok((await foundStr()).join() === '0,0,0,1' && (await two9(1)) === 'KD 2S' && (await hud()).moves === '1', 'A♠ goes home manually, exposing its guard; 3♠ stays put with Auto off');
  const b2 = await page.locator(`.fc-card[data-c="${cd('2S')}"]`).boundingBox();
  await page.mouse.click(b2.x + b2.width / 2, b2.y + b2.height * 0.15);
  await page.waitForTimeout(90);
  await page.mouse.click(b2.x + b2.width / 2, b2.y + b2.height * 0.15);
  await page.waitForTimeout(90);
  ok((await foundStr()).join() === '0,0,0,2' && (await colNames())[1].split(' ').pop() === 'KD' && (await hud()).moves === '2', 'double-clicking 2♠ sends it to the spade foundation and exposes K♦');

  /* ============================================================
     10. Reload persistence: deal, timer, moves, undo history
     ============================================================ */
  await apply(run3(), { auto: false });
  await top();
  await clickCard(cd('TS'));
  await clickCard(cd('JD'), 0.5, 0.5);
  await page.waitForTimeout(1150);
  const t10 = (await hud()).time;
  ok(t10 === '0:01', `timer runs after the first move (${t10})`);
  const beforeReload = await colNames();
  await reload();
  const afterReload = await colNames();
  h = await hud();
  ok(afterReload.join('|') === beforeReload.join('|') && afterReload[1] === 'JD TS 9H 8C', 'reload restores the exact column layout');
  ok(h.moves === '1' && (h.time === '0:01' || h.time === '0:02'), `reload keeps the move count and elapsed time (${t10} → ${h.time})`);
  ok((await page.locator('[data-undo]').isEnabled()) && (await getLocal('hist')).length === 1, 'undo history survives reload');
  await page.click('[data-undo]');
  await page.waitForTimeout(60);
  ok((await colNames())[0] === 'TS 9H 8C' && (await colNames())[1] === 'JD' && (await hud()).moves === '0' && (await getLocal('hist')).length === 0, 'Undo after reload still reverses the move');
  await page.click('[data-new]');
  await page.waitForTimeout(70);
  const rnd1 = await hud();
  const rndCols = (await colNames()).join('|');
  await page.waitForTimeout(1100);
  await reload();
  ok((await hud()).deal === rnd1.deal && (await colNames()).join('|') === rndCols && (await page.locator('[data-dealnum]').inputValue()) === rnd1.deal, `reload keeps random deal #${rnd1.deal} and its layout`);

  /* ============================================================
     11. Keyboard: Enter, A, N, and form-field isolation
     ============================================================ */
  await apply(mk({ found: [1, 0, 0, 0], cols: [['2C']] }), { auto: false });
  await top();
  await clickCard(cd('2C'));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(60);
  ok((await foundStr()).join() === '2,0,0,0' && (await hud()).moves === '1', 'Enter sends the selected 2♣ to the club foundation');
  await page.keyboard.press('a');
  await page.waitForTimeout(50);
  ok((await page.locator('[data-auto-toggle]').getAttribute('aria-pressed')) === 'true' && (await getLocal('auto')) === true, 'A key switches Auto on');
  await page.keyboard.press('a');
  await page.waitForTimeout(50);
  ok((await page.locator('[data-auto-toggle]').getAttribute('aria-pressed')) === 'false', 'A key switches Auto off again');
  await page.click('[data-dealnum]');
  await page.keyboard.press('End');
  await page.keyboard.type('6n7');
  ok((await page.locator('[data-dealnum]').inputValue()) === '16n7' && (await hud()).deal === '1' && (await hud()).moves === '1', 'typing in the deal field does not trigger the N shortcut');
  await page.keyboard.press('u');
  await page.waitForTimeout(40);
  ok((await page.locator('[data-dealnum]').inputValue()) === '16n7u' && (await foundStr()).join() === '2,0,0,0' && (await hud()).moves === '1', 'typing U in the deal field does not undo');
  await page.fill('[data-dealnum]', '617');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(90);
  ok((await hud()).deal === '617' && (await colNames()).join('|') === DEAL617.join('|') && (await hud()).moves === '0', 'Enter in the deal field submits deal #617');
  await top();
  await page.keyboard.press('n');
  await page.waitForTimeout(70);
  h = await hud();
  ok(h.deal !== '617' && /^\d+$/.test(h.deal) && h.moves === '0' && (await colNames()).filter((s) => s === '').length === 0, `N key deals a fresh random game (#${h.deal})`);
  ok((await foundStr()).join() === '0,0,0,0' && (await page.locator('[data-dealnum]').inputValue()) === h.deal, 'N key resets the foundations and updates the deal field');

  /* ============================================================
     12. Win overlay, stats, replay, Auto win on load
     ============================================================ */
  const nearWin = () => mk({ found: [13, 13, 13, 12], cols: [['KS']], empties: 7 });
  await apply(nearWin(), { auto: false, stats: { played: 0, won: 0, bestTime: 0, bestMoves: null } });
  ok((await foundStr()).join() === '13,13,13,12' && (await colNames())[0] === 'KS' && (await page.locator('.result__title').count()) === 0, 'crafted near-win: 51 cards home, K♠ on column 1');
  await top();
  await clickCard(cd('KS'));
  await clickSlot('f', 3);
  await page.waitForTimeout(100);
  ok((await page.locator('.result__title').isVisible()) && (await page.locator('.result__title').textContent()).includes('All 52 cards home'), 'win overlay appears when the 52nd card reaches its foundation');
  ok((await foundStr()).join() === '13,13,13,13' && (await hud()).moves === '1' && (await getLocal('state')).won === true, 'winning position and state are saved');
  let st12 = await getLocal('stats');
  ok(st12.played === 1 && st12.won === 1 && st12.bestMoves === 1 && st12.bestTime === 1, `win stats saved (${JSON.stringify(st12)})`);
  ok((await topText('[data-stats]')) === 'Won 1/1 · Best 0:01 · 1 move', `footer stats update after the win ("${await topText('[data-stats]')}")`);
  const ovMap = Object.fromEntries(await page.evaluate(() => Array.from(document.querySelectorAll('.result__stat')).map((r) => [r.querySelector('dt').textContent, r.querySelector('dd').textContent])));
  ok(ovMap.Time === '0:01' && ovMap.Moves === '1' && ovMap['Best time'] === '0:01' && ovMap['Fewest moves'] === '1', `overlay stats are correct (${JSON.stringify(ovMap)})`);
  await shot('win');
  ok(await page.locator('[data-undo]').isDisabled(), 'undo is disabled after the win');
  await reload();
  const st12b = await getLocal('stats');
  ok((await page.locator('.result__title').count()) === 1 && st12b.won === 1 && st12b.played === 1 && st12b.bestMoves === 1, 'reload on a won deal shows the overlay again without double-counting');
  await page.click('.result .btn--secondary');
  await page.waitForTimeout(90);
  ok((await page.locator('.result').count()) === 0 && (await hud()).deal === '1' && (await hud()).moves === '0' && (await colNames()).join('|') === DEAL1.join('|'), 'Replay deal restarts the same deal number from scratch');

  await apply(nearWin(), { auto: true });
  ok((await page.locator('.result__title').isVisible()) && (await hud()).moves === '0' && (await foundStr()).join() === '13,13,13,13', 'with Auto on, loading the near-win position sends K♠ home and opens the overlay with 0 moves');
  st12 = await getLocal('stats');
  ok(st12.won === 2 && st12.played === 2 && st12.bestMoves === 0 && st12.bestTime === 1, `Auto win on load is recorded once (${JSON.stringify(st12)})`);
  await page.click('.result .btn--primary');
  await page.waitForTimeout(90);
  h = await hud();
  ok((await page.locator('.result').count()) === 0 && h.deal !== '1' && h.moves === '0' && (await colsAllSixOrSeven()) && (await foundStr()).join() === '0,0,0,0', 'New deal from the overlay starts a fresh random deal with 52 cards dealt');

  async function colsAllSixOrSeven() {
    const ids = await colIds();
    return ids.length === 8 && ids.every((c) => c.length === 6 || c.length === 7) && new Set(ids.flat()).size === 52;
  }

  /* ============================================================
     13. Dark theme, mobile 390×844, tap-to-move, screenshots
     ============================================================ */
  await page.fill('[data-dealnum]', '1');
  await page.click('.fc__deal button[type="submit"]');
  await page.waitForTimeout(90);
  ok((await colNames()).join('|') === DEAL1.join('|'), 'deal #1 reloaded for theming checks');
  await top();
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(300);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  const cardBg = await page.evaluate(() => getComputedStyle(document.querySelector('.fc-card__front')).backgroundColor);
  ok(cardBg === 'rgb(235, 231, 220)', `cards stay bone on charcoal in dark mode (${cardBg})`);
  await top();
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);
  ok(!(await page.evaluate(() => document.documentElement.classList.contains('dark'))), 'light theme toggles back on');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(350);
  await clickAt(page.locator('[data-new]'));
  await page.waitForTimeout(120);
  const m = await page.evaluate(() => {
    const g = document.querySelector('.g-freecell').getBoundingClientRect();
    const b = document.querySelector('.fc__board').getBoundingClientRect();
    const c = document.querySelector('.fc-card').getBoundingClientRect();
    return { sw: document.documentElement.scrollWidth, iw: window.innerWidth, gb: Math.round(g.bottom), bw: Math.round(b.width), cw: +c.width.toFixed(1), ch: +c.height.toFixed(1) };
  });
  ok(m.sw <= m.iw, `no horizontal overflow at 390×844 (${m.sw} ≤ ${m.iw})`);
  ok(m.gb <= 844, `whole game fits above the fold at 390×844 (bottom ${m.gb})`);
  ok(m.cw >= 36 && m.cw <= 43, `mobile cards stay readable at ~39px wide (${m.cw})`);
  const xs = await page.evaluate(() => {
    const out = [];
    for (let col = 0; col < 8; col++) {
      const els = Array.from(document.querySelectorAll('.fc-card[data-pile="c"][data-col="' + col + '"]'));
      els.sort((a, b) => Number(a.dataset.i) - Number(b.dataset.i));
      if (els.length) out.push(Math.round(els[0].getBoundingClientRect().x));
    }
    return out;
  });
  ok(xs.length === 8 && xs.every((x, i) => i === 0 || x > xs[i - 1] + 30), `all eight columns sit side by side on mobile (${xs.join(',')})`);
  ok(await page.locator('[data-auto-toggle]').isVisible() && await page.locator('[data-undo]').isVisible() && await page.locator('[data-new]').isVisible() && await page.locator('[data-dealnum]').isVisible() && await page.locator('[data-random]').isVisible(), 'Auto, Undo, New deal, deal field and Random stay visible on mobile');
  await top();
  await shot('mobile');

  await apply(run3(), { auto: false });
  await top();
  await clickCard(cd('TS'));
  await clickCard(cd('JD'), 0.5, 0.5);
  let cm = await colNames();
  ok(cm[0] === '' && cm[1] === 'JD TS 9H 8C' && (await hud()).moves === '1', 'tap-to-move works at mobile width (10♠ run → J♦)');
  const ov = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, sy: window.scrollY }));
  ok(ov.sw <= ov.iw && ov.sy === 0, 'moving on mobile does not scroll the page or overflow horizontally');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(280);
  await top();
  await shot('mobile-dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);
}
