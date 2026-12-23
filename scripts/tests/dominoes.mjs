// Per-game test module for Dominoes. Runs inside the WIP harness.
// The computer is deterministic and replies instantly under prefers-reduced-motion, so crafted
// positions have exact answers. State is crafted only through UP.store('dominoes') keys.
export default async function ({ page, ok, shot }) {
  const KEY = '1up:v1:dominoes:';
  const ROOT = '[data-game="dominoes"]';
  const id = (a, b) => Math.min(a, b) * 7 + Math.max(a, b);
  const pairs = (list) => list.map(([a, b]) => id(a, b));
  const ch = (a, b, who = 1) => ({ t: id(a, b), a, b, who, cross: a === b });
  const allPairs = [];
  for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) allPairs.push([a, b]);
  const rest = (used) => allPairs.filter(([a, b]) => !used.some(([x, y]) => (x === a && y === b) || (x === b && y === a)));
  const mk = (o) => ({
    mode: o.mode || 'pvp', h1: pairs(o.h1 || []), h2: pairs(o.h2 || []), boneyard: pairs(o.bone || []),
    chain: o.chain || [], turn: o.turn || 1, roundOver: false, winner: 0, reason: '', recorded: false,
    hist: o.hist || [], sp: 1, last: o.last || null, ...(o.over || {}),
  });
  const read = () => page.evaluate((key) => ({
    state: JSON.parse(localStorage.getItem(key + 'state') || 'null'),
    tally: JSON.parse(localStorage.getItem(key + 'tally') || 'null'),
  }), KEY);
  const view = () => page.evaluate((root) => {
    const q = (s) => document.querySelector(root + ' ' + s);
    const all = (s) => [...document.querySelectorAll(root + ' ' + s)];
    const pips = (half) => half.querySelectorAll('.dom-pip.on').length;
    const halves = (el) => [...el.querySelectorAll('.dom-half')].map(pips);
    const btns = all('[data-btns] [data-act]').map((el) => ({ act: el.getAttribute('data-act'), label: el.textContent, aria: el.getAttribute('aria-label') }));
    return {
      chain: all('.dom-chain [data-chain-tile]').map((el) => ({ t: Number(el.getAttribute('data-chain-tile')), halves: halves(el), cross: el.classList.contains('dom-tile--cross'), last: el.classList.contains('is-last') })),
      ends: all('.dom-chain .dom-end').map((el) => ({ side: el.getAttribute('data-end'), val: Number(el.textContent.replace(/[^0-9]/g, '')) })),
      empty: q('.dom-chain .dom-empty')?.textContent || '',
      hand: all('.dom-hand .dom-pick').map((el) => ({ t: Number(el.getAttribute('data-tile')), disabled: el.disabled, sel: el.classList.contains('is-sel'), halves: halves(el) })),
      btns,
      status: q('[data-status]').textContent,
      w1: q('[data-w1]').textContent, wd: q('[data-wd]').textContent, w2: q('[data-w2]').textContent,
      lab1: q('[data-lab-1]').textContent, lab2: q('[data-lab-2]').textContent,
      handLabel: q('[data-hand-label]').textContent, endsText: q('[data-ends]').textContent,
      oppLabel: q('[data-opp-label]').textContent, oppCount: q('[data-opp-count]').textContent, boneCount: q('[data-bone-count]').textContent,
      nBacksOpp: all('[data-opp-backs] .dom-back').length, nBacksBone: all('[data-bone-backs] .dom-back').length,
      overlay: !!q('.result'), kicker: q('.result__kicker')?.textContent || '', title: q('.result__title')?.textContent || '',
      text: q('.result__text')?.textContent || '', rstats: all('.result__stat dd').map((n) => n.textContent),
      undo: q('[data-undo]').disabled,
      mode: all('[data-mode]').map((b) => b.getAttribute('aria-pressed')),
      turn1: q('.dom-stat[data-own="1"]').classList.contains('is-turn'),
      turn2: q('.dom-stat[data-own="2"]').classList.contains('is-turn'),
    };
  }, ROOT);
  const reload = async () => { await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(40); };
  const craft = async (st, tally) => {
    await page.evaluate(({ key, st, tally }) => {
      localStorage.setItem(key + 'state', JSON.stringify(st));
      localStorage.setItem(key + 'tally', JSON.stringify(tally || { p1: 0, p2: 0, d: 0 }));
    }, { key: KEY, st, tally });
    await reload();
  };
  const pick = (a, b) => `${ROOT} .dom-hand .dom-pick[data-tile="${id(a, b)}"]`;
  const act = (a) => `${ROOT} [data-btns] [data-act="${a}"]`;
  const tap = async (a, b) => { await page.click(pick(a, b)); await page.waitForTimeout(35); };
  const press = async (a) => { await page.click(act(a)); await page.waitForTimeout(35); };
  const chainStr = (v) => v.chain.map((c) => c.halves.join('-')).join(' ');
  const handStr = (v) => v.hand.map((h) => h.halves.join('-')).sort().join(' ');
  const fold = () => page.evaluate((root) => {
    const g = document.querySelector(root).getBoundingClientRect();
    const b = document.querySelector(root + ' .dom-board').getBoundingClientRect();
    const c = document.querySelector(root + ' .dom-chain');
    const pk = document.querySelector(root + ' .dom-pick');
    const pkr = pk ? pk.getBoundingClientRect() : { width: 0, height: 0 };
    return {
      bottom: Math.round(g.bottom), sw: document.documentElement.scrollWidth, iw: window.innerWidth,
      bw: Math.round(b.width), bh: Math.round(b.height), pw: Math.round(pkr.width), ph: Math.round(pkr.height),
      chainOverflowY: c.scrollHeight - c.clientHeight, chainOverflowX: c.scrollWidth - c.clientWidth,
    };
  }, ROOT);
  const tilesInside = () => page.evaluate((root) => {
    const b = document.querySelector(root + ' .dom-board').getBoundingClientRect();
    const els = [...document.querySelectorAll(root + ' .dom-chain .dom-tile, ' + root + ' .dom-chain .dom-end')];
    let worst = 0;
    els.forEach((e) => {
      const r = e.getBoundingClientRect();
      worst = Math.max(worst, b.left - r.left, r.right - b.right, b.top - r.top, r.bottom - b.bottom);
    });
    return { n: els.length, worst: Math.round(worst) };
  }, ROOT);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((key) => { localStorage.removeItem(key + 'state'); localStorage.removeItem(key + 'tally'); }, KEY);
  await page.setViewportSize({ width: 1280, height: 800 });
  await reload();

  /* ---------- 1. initial render ---------- */
  ok((await page.locator(ROOT).count()) === 1, 'root [data-game="dominoes"] renders once');
  let v = await view();
  ok(v.hand.length === 7 && v.boneCount === '14' && v.oppCount === (v.chain.length ? '6 tiles' : '7 tiles') && (v.chain.length === 0 || v.chain.length === 1), 'fresh deal: 7 tiles in hand, 14 in the boneyard, computer opened automatically if it held the opener');
  ok(v.hand.every((h) => h.halves.length === 2 && h.halves[0] >= 0 && h.halves[0] <= 6 && h.halves[1] >= 0 && h.halves[1] <= 6), 'every hand tile renders two halves of pips');
  ok(v.lab1 === 'You' && v.lab2 === 'CPU' && v.w1 === '0' && v.wd === '0' && v.w2 === '0', 'HUD defaults to You / Draws / CPU at 0');
  ok(v.mode.join('|') === 'true|false', 'default mode is vs Computer');
  ok(v.nBacksOpp === (v.chain.length ? 6 : 7) && v.nBacksBone === 5, 'face-down tile backs match the opponent hand and show a 5-tile stack for the boneyard');
  ok(!v.overlay && v.undo === true, 'no overlay and Undo disabled on a fresh round');
  let f = await fold();
  ok(f.sw <= f.iw, `1280x800: no horizontal overflow (${f.sw} <= ${f.iw})`);
  ok(f.bottom <= 800, `1280x800: game fits above the fold (bottom ${f.bottom})`);
  ok(f.pw >= 44 && f.ph >= 36, `hand tile buttons are comfortable targets (${f.pw}x${f.ph})`);
  await shot('initial');

  /* ---------- 2. highest double opens, human first ---------- */
  const used1 = [[6, 6], [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [0, 3], [6, 1], [5, 5], [0, 2], [1, 3], [2, 4], [3, 6], [4, 4]];
  await craft(mk({ mode: 'cpu', h1: used1.slice(0, 7), h2: used1.slice(7), bone: rest(used1), chain: [] }));
  v = await view();
  ok(v.status === 'Your turn. Open with 6-6.' && v.endsText === 'You open with 6-6', `human holding 6-6 must open with it (${v.status})`);
  ok(v.chain.length === 0 && v.empty.indexOf('You must open with 6-6') > 0, 'empty chain explains the opening rule');
  ok(v.hand.filter((h) => !h.disabled).length === 1 && !v.hand.find((h) => h.t === id(6, 6)).disabled, 'only the 6-6 is playable in hand');
  ok(v.hand.find((h) => h.t === id(6, 6)).halves.join('-') === '6-6' && v.hand.find((h) => h.t === id(4, 5)).halves.join('-') === '4-5', 'pips render correctly (6-6 and 4-5 faces)');
  await page.click(pick(0, 1), { force: true });
  await page.waitForTimeout(30);
  v = await view();
  ok(v.chain.length === 0 && v.status === 'Your turn. Open with 6-6.', 'clicking another tile cannot open the round');
  await tap(6, 6);
  v = await view();
  ok(v.chain.length === 2 && v.chain[0].halves.join('-') === '6-6' && v.chain[0].cross && !v.chain[0].last, 'the 6-6 opens the chain, laid crosswise');
  ok(v.chain[1].halves.join('-') === '6-3' && v.chain[1].last && !v.chain[1].cross, 'computer answers with 3-6 on the right (most pips), linked 6 to 6');
  ok(v.ends.map((e) => e.side + e.val).join(' ') === 'l6 r3' && v.endsText === 'Open ends 6 · 3', 'end caps and label show open ends 6 and 3');
  ok(v.oppCount === '6 tiles' && v.hand.length === 6 && v.status === 'Your turn. Play a tile.' && v.undo === false, 'turn returns to the human; Undo is now available');
  const usedTiles = v.hand.map((h) => h.t).concat([id(6, 6), id(3, 6)]);
  ok(new Set(usedTiles).size === 8, 'no tile appears twice on the table or in hand');
  await shot('opening');
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(v.chain.length === 0 && v.hand.length === 7 && v.status === 'Your turn. Open with 6-6.' && v.oppCount === '7 tiles' && v.undo === true, 'Undo takes back the opening and the computer reply together');

  /* ---------- 3. computer opens with the highest double; both-ends prompt ---------- */
  const used2 = [[6, 5], [0, 1], [1, 2], [2, 3], [3, 6], [0, 4], [1, 5], [4, 4], [6, 1], [5, 2], [3, 0], [2, 6], [0, 5], [1, 4]];
  await craft(mk({ mode: 'cpu', h1: used2.slice(0, 7), h2: used2.slice(7), bone: rest(used2), chain: [], turn: 2 }));
  v = await view();
  ok(v.chain.length === 1 && v.chain[0].halves.join('-') === '4-4' && v.chain[0].cross && v.chain[0].last, 'computer holding 4-4 opens with it automatically');
  ok(v.oppCount === '6 tiles' && v.hand.length === 7 && v.endsText === 'Open ends 4 · 4', 'computer hand drops to 6; human still has 7');
  ok(v.hand.filter((h) => !h.disabled).map((h) => h.t).join(',') === String(id(0, 4)), 'only 0-4 (the human\'s one tile with a 4) is playable');
  ok(v.status === 'Your turn. Play a tile.' && v.undo === true, 'human is to play; no human turn exists yet so Undo is disabled');
  await tap(0, 4);
  v = await view();
  ok(v.btns.length === 2 && v.btns[0].act === 'left' && v.btns[0].label === 'Left · 4' && v.btns[1].act === 'right' && v.btns[1].label === 'Right · 4', 'a tile fitting both ends prompts Left · 4 / Right · 4');
  ok(v.hand.find((h) => h.t === id(0, 4)).sel === true && v.status === '0-4 fits both ends. Choose left (4) or right (4).', 'the selected tile is marked and the status asks for an end');
  ok(v.chain.length === 1 && v.hand.filter((h) => h.t === id(0, 4)).length === 1, 'nothing is placed until an end is chosen');
  await press('right');
  v = await view();
  ok(v.chain.length === 3 && chainStr(v) === '4-4 4-0 0-5', `0-4 lands on the right, computer answers 0-5 on the right (${chainStr(v)})`);
  ok(v.ends.map((e) => e.side + e.val).join(' ') === 'l4 r5' && v.hand.length === 6 && v.oppCount === '5 tiles', 'chain ends 4 and 5; computer now holds 5 tiles');
  ok(v.status === 'Your turn. Play a tile.' && v.undo === false, 'turn returns to the human');
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(v.chain.length === 1 && chainStr(v) === '4-4' && v.hand.length === 7 && v.oppCount === '6 tiles' && v.undo === true, 'Undo reverts the human play and the computer reply, keeping the computer\'s opening');
  ok(v.status === 'Your turn. Play a tile.' && v.endsText === 'Open ends 4 · 4', 'after Undo the chain is back to the single 4-4');

  /* ---------- 4. no doubles: highest tile opens; single-end plays auto-place ---------- */
  const used3 = [[6, 5], [0, 1], [1, 2], [2, 4], [3, 4], [0, 2], [1, 3], [6, 4], [0, 3], [2, 5], [4, 5], [3, 5], [0, 5], [2, 6]];
  await craft(mk({ mode: 'cpu', h1: used3.slice(0, 7), h2: used3.slice(7), bone: rest(used3), chain: [] }));
  v = await view();
  ok(v.status === 'Your turn. Open with 5-6.' && v.hand.filter((h) => !h.disabled).length === 1 && !v.hand.find((h) => h.t === id(5, 6)).disabled, 'with no doubles dealt, the highest tile (5-6) must open');
  await tap(6, 5);
  v = await view();
  ok(v.chain.length === 2 && chainStr(v) === '5-6 6-4' && v.ends.map((e) => e.side + e.val).join(' ') === 'l5 r4', `5-6 opens as 5|6; computer takes the 10-pip 4-6 on the right (${chainStr(v)})`);
  ok(v.hand.find((h) => h.t === id(2, 4) && !h.disabled) && v.hand.find((h) => h.t === id(3, 4) && !h.disabled) && v.hand.find((h) => h.t === id(0, 1) && h.disabled), 'only tiles matching 5 or 4 are lit');
  await tap(2, 4);
  v = await view();
  ok(v.chain.length === 4 && chainStr(v) === '4-5 5-6 6-4 4-2', `playing 2-4 (one end only) places it at once; computer takes 4-5 on the left (${chainStr(v)})`);
  ok(v.ends.map((e) => e.side + e.val).join(' ') === 'l4 r2' && v.chain[0].last && !v.chain[3].last && v.chain[3].halves.join('-') === '4-2', 'ends are 4 and 2; the computer\'s 4-5 on the left is the last tile highlighted');
  ok(v.status === 'Your turn. Play a tile.' && v.oppCount === '5 tiles' && v.undo === false, 'computer hand is down to 5; human to play');

  /* ---------- 5. drawing from the boneyard until a tile fits ---------- */
  const h1d = [[0, 1], [1, 2], [2, 4], [4, 5], [0, 2], [1, 1], [0, 0]];
  const h2d = [[6, 1], [3, 4], [2, 5], [4, 6], [1, 3], [3, 3], [0, 5]];
  const bone5 = rest(h1d.concat(h2d, [[6, 3]])).filter(([a, b]) => !(a === 5 && b === 5) && !(a === 5 && b === 6)).concat([[6, 5], [5, 5]]); // 5-5 drawn first, then 6-5 fits
  await craft(mk({ mode: 'cpu', h1: h1d, h2: h2d, bone: bone5, chain: [ch(6, 3, 1)] }));
  v = await view();
  ok(v.hand.every((h) => h.disabled) && v.btns.length === 1 && v.btns[0].act === 'draw' && v.btns[0].label === 'Draw tile', 'with no fitting tile the hand is dimmed and a Draw tile button appears');
  ok(v.status === 'No tile fits. Draw from the boneyard.' && v.boneCount === String(bone5.length) && v.undo === true, `draw prompt and boneyard count ${bone5.length}`);
  await press('draw');
  v = await view();
  ok(v.hand.length === 8 && v.boneCount === String(bone5.length - 1) && v.hand.some((h) => h.t === id(5, 5)), 'first draw (5-5) goes into the hand and the boneyard shrinks by one');
  ok(v.status === 'You drew 5-5. Still no fit. Draw again.' && v.btns.length === 1 && v.btns[0].act === 'draw' && v.undo === false, 'still stuck: status reports the drawn tile and offers Draw again');
  ok(v.chain.length === 1, 'no tile was played yet');
  await press('draw');
  v = await view();
  ok(v.chain.length === 3 && chainStr(v) === '5-6 6-3 3-4', `drawing 6-5 plays it on the left; computer answers 3-4 on the right (${chainStr(v)})`);
  ok(v.ends.map((e) => e.side + e.val).join(' ') === 'l5 r4', 'ends are 5 and 4');
  ok(v.hand.length === 8 && v.boneCount === String(bone5.length - 2) && v.oppCount === '6 tiles', 'human keeps the drawn 5-5 and the other six tiles (8 in hand); computer has 6');
  ok(v.status === 'Your turn. Play a tile.' && v.undo === false, 'human can play again (4-5 fits both ends) and Undo is available');
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(v.chain.length === 1 && chainStr(v) === '6-3' && v.hand.length === 7 && v.boneCount === String(bone5.length) && v.oppCount === '7 tiles', 'Undo takes back both draws, the auto-played tile and the computer reply');
  ok(v.undo === true && v.status === 'No tile fits. Draw from the boneyard.', 'after Undo the original stuck position and prompt are restored');

  /* ---------- 6. both ends fit from hand: prompt, Escape cancels, Left/Right ---------- */
  const used6 = [[3, 3], [3, 5], [0, 1], [1, 2], [2, 4], [0, 4], [4, 5], [1, 4], [6, 3], [0, 5], [2, 5], [4, 6], [1, 5], [2, 6], [0, 6]];
  await craft(mk({ mode: 'cpu', h1: used6.slice(1, 8), h2: used6.slice(8), bone: rest(used6), chain: [ch(3, 3, 1)] }));
  v = await view();
  ok(v.chain.length === 1 && v.chain[0].cross && v.ends.map((e) => e.val).join(',') === '3,3' && v.status === 'Your turn. Play a tile.', 'crafted chain: a single crosswise 3-3 with equal ends');
  await tap(3, 5);
  v = await view();
  ok(v.btns.map((b) => b.act + ':' + b.label).join('|') === 'left:Left · 3|right:Right · 3', '3-5 prompts Left · 3 / Right · 3 when both ends show 3');
  ok(v.hand.find((h) => h.t === id(3, 5)).sel && v.status === '3-5 fits both ends. Choose left (3) or right (3).', 'selection and prompt text are shown');
  ok(v.btns[1].aria.indexOf('right end') > 0, 'prompt buttons carry descriptive accessible names');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(30);
  v = await view();
  ok(v.btns.length === 0 && !v.hand.find((h) => h.t === id(3, 5)).sel && v.status === 'Your turn. Play a tile.' && v.chain.length === 1, 'Escape cancels the end choice and keeps the tile in hand');
  await tap(3, 5);
  await press('right');
  v = await view();
  ok(v.chain.length === 3 && chainStr(v) === '6-3 3-3 3-5', `Right places 3|5 on the right; computer answers 6-3 on the left (${chainStr(v)})`);
  ok(v.chain[1].cross && v.chain[0].last && v.chain[0].halves.join('-') === '6-3' && v.ends.map((e) => e.side + e.val).join(' ') === 'l6 r5', 'double stays crosswise in the middle; the computer\'s 6-3 on the left is highlighted; end caps show 6 and 5');
  ok(v.status === 'Your turn. Play a tile.' && v.hand.length === 6 && v.oppCount === '6 tiles', 'human still has a fit (4-5) with 6 tiles; computer 6');

  /* ---------- 7. boneyard empty: pass, reply, undo ---------- */
  const passH1 = [[0, 1], [1, 2], [2, 4], [0, 2], [2, 2], [1, 1], [0, 0]];
  const passH2 = [[6, 1], [5, 2], [3, 5], [4, 6], [0, 6], [2, 3], [1, 5]];
  await craft(mk({ mode: 'cpu', h1: passH1, h2: passH2, bone: [], chain: [ch(6, 5, 1)] }));
  v = await view();
  ok(v.btns.length === 1 && v.btns[0].act === 'pass' && v.btns[0].label === 'Pass' && v.hand.every((h) => h.disabled), 'no fit and an empty boneyard offers a Pass button');
  ok(v.status === 'No tile fits and the boneyard is empty. Pass.' && v.boneCount === '0' && v.nBacksBone === 0 && v.undo === true, 'pass prompt with an empty boneyard');
  await press('pass');
  v = await view();
  ok(v.chain.length === 2 && chainStr(v) === '4-6 6-5' && v.ends.map((e) => e.side + e.val).join(' ') === 'l4 r5', `passing hands the turn over; computer plays 4-6 on the left (${chainStr(v)})`);
  ok(v.status === 'Your turn. Play a tile.' && v.oppCount === '6 tiles' && v.undo === false, 'human can play again (2-4 fits the 4) and Undo is enabled');
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(v.chain.length === 1 && v.oppCount === '7 tiles' && v.status === 'No tile fits and the boneyard is empty. Pass.' && v.btns[0].act === 'pass', 'Undo reverts the pass and the computer reply');
  ok(v.undo === true, 'Undo disabled again after reverting the only turn');

  /* ---------- 8. blocked round: lower pips wins, reload does not double count ---------- */
  await craft(mk({ mode: 'cpu', h1: [[0, 1], [2, 4]], h2: [[1, 2], [3, 5]], bone: [], chain: [ch(6, 6, 1)] }));
  v = await view();
  ok(v.overlay && v.kicker === 'You win the round' && v.title === 'Blocked at 7 to 11 pips.', 'blocked round with the boneyard empty ends at once; fewer pips (7 to 11) wins');
  ok(v.text === 'You had fewer pips left when the boneyard ran dry and neither player could move.', 'blocked overlay explains the ending');
  ok(v.status === 'Blocked. You win with 7 pips to 11.' && v.rstats.join('|') === '7|11|1-0 · 0 drawn', 'status and overlay stats show pips and rounds');
  ok(v.w1 === '1' && v.wd === '0' && v.w2 === '0', 'HUD tally credits the round to You');
  ok((await read()).tally.p1 === 1, 'round win saved to the tally key');
  await shot('blocked');
  await reload();
  v = await view();
  ok(v.overlay && v.kicker === 'You win the round' && v.w1 === '1' && v.rstats[2] === '1-0 · 0 drawn' && (await read()).tally.p1 === 1, 'reload restores the blocked overlay without counting the round twice');
  await page.click(`${ROOT} .result .btn--secondary`);
  v = await view();
  ok(!v.overlay && v.status === 'Blocked. You win with 7 pips to 11.' && v.undo === true, 'View table closes the overlay; no human turn exists to undo');
  await page.click(`${ROOT} [data-new]`);
  v = await view();
  ok(!v.overlay && v.hand.length === 7 && v.boneCount === '14' && v.w1 === '1', 'New round deals again and keeps the rounds-won tally');
  const freshPair = (await read()).state;
  const freshAll = [...freshPair.h1, ...freshPair.h2, ...freshPair.boneyard, ...freshPair.chain.map((c) => c.t)];
  ok(freshPair.h1.length === 7 && freshPair.boneyard.length === 14 && freshPair.h2.length + freshPair.chain.length === 7 && freshAll.length === 28 && new Set(freshAll).size === 28, 'a fresh round uses all 28 distinct tiles (7 human, 14 boneyard, 7 computer including any opening tile)');

  /* ---------- 9. blocked round level on pips is a draw (2 Players) ---------- */
  await craft(mk({ mode: 'pvp', h1: [[1, 2]], h2: [[0, 3]], bone: [], chain: [ch(6, 6, 1)] }));
  v = await view();
  ok(v.lab1 === 'Player 1' && v.lab2 === 'Player 2', '2 Players labels the HUD Player 1 / Player 2');
  ok(v.overlay && v.kicker === 'Draw round' && v.title === 'Blocked, level on 3 pips.' && v.text === 'Nobody can play and both hands total 3 pips. No round is awarded.', 'equal pips in a blocked round make it a draw');
  ok(v.status === 'Blocked round, level on 3 pips each.' && v.wd === '1' && v.rstats.join('|') === '3|3|0-0 · 1 drawn', 'tie is recorded under Draws');
  ok((await read()).tally.d === 1, 'drawn round saved to the tally key');
  await page.click(`${ROOT} .result .btn--primary`);
  v = await view();
  ok(!v.overlay && v.wd === '1' && v.hand.length === 7 && v.boneCount === '14', 'New round from the overlay keeps the draw count');

  /* ---------- 10. domino out: last tile wins the round and scores pips ---------- */
  await page.click(`${ROOT} [data-mode="cpu"]`);
  await craft(mk({ mode: 'cpu', h1: [[3, 4]], h2: [[2, 5], [1, 2], [0, 1]], bone: [], chain: [ch(6, 3, 1)] }));
  v = await view();
  ok(v.hand.length === 1 && !v.hand[0].disabled && v.status === 'Your turn. Play a tile.' && v.endsText === 'Open ends 6 · 3', 'one tile left in hand (3-4) and it fits the right end');
  await tap(3, 4);
  v = await view();
  ok(v.chain.length === 2 && chainStr(v) === '6-3 3-4' && v.chain[1].last, '3-4 is placed on the right as the last tile');
  ok(v.overlay && v.kicker === 'You win the round' && v.title === 'Domino out.' && v.text === 'You played the last tile. The opponent had 11 pips left in hand.', 'going out wins the round and scores the 11 pips left in the opponent\'s hand');
  ok(v.status === 'You win the round. Domino out.' && v.rstats.join('|') === '0|11|1-0 · 0 drawn' && v.w1 === '1', 'overlay stats, status and HUD tally agree');
  await shot('out');
  await reload();
  v = await view();
  ok(v.overlay && v.title === 'Domino out.' && v.w1 === '1' && (await read()).tally.p1 === 1, 'reload restores the round win without double counting');
  await page.click(`${ROOT} .result .btn--secondary`);
  v = await view();
  ok(!v.overlay && v.undo === false && v.hand.length === 0, 'View table closes the overlay; the empty hand and Undo stay available');
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(v.chain.length === 1 && chainStr(v) === '6-3' && v.hand.length === 1 && !v.hand[0].disabled && v.w1 === '0' && !v.overlay, 'Undo after going out restores the tile and takes the round back off the tally');
  ok(v.status === 'Your turn. Play a tile.' && v.undo === true && (await read()).tally.p1 === 0, 'saved tally is reverted too');

  /* ---------- 11. 2 Players: hand switches with the turn, undo, pass and domino out ---------- */
  await page.click(`${ROOT} [data-mode="pvp"]`);
  await craft(mk({ mode: 'pvp', h1: [[1, 2], [4, 5], [0, 1]], h2: [[3, 0], [5, 2], [6, 1], [2, 2]], bone: [], chain: [ch(6, 3, 1)], turn: 2 }));
  v = await view();
  ok(v.handLabel === "Player 2's hand" && v.oppLabel === 'Player 1' && v.oppCount === '3 tiles' && v.hand.length === 4, 'in 2 Players the current player\'s hand is shown (Player 2, 4 tiles)');
  ok(v.hand.filter((h) => !h.disabled).map((h) => h.halves.join('-')).sort().join(' ') === '0-3 1-6' && v.status === 'Player 2, play a tile.', 'Player 2 can play 3-0 or 6-1 on the open ends 6 and 3');
  await tap(3, 0);
  v = await view();
  ok(chainStr(v) === '6-3 3-0' && v.handLabel === "Player 1's hand" && v.oppLabel === 'Player 2' && v.status === 'Player 1, play a tile.', '3-0 extends the right end; the hand switches to Player 1');
  ok(v.hand.map((h) => h.t).sort().join(',') === [id(1, 2), id(4, 5), id(0, 1)].sort().join(',') && v.hand.filter((h) => !h.disabled).map((h) => h.halves.join('-')).join() === '0-1', 'Player 1 tiles shown; only 0-1 fits the open 0');
  await tap(0, 1);
  v = await view();
  ok(chainStr(v) === '6-3 3-0 0-1' && v.handLabel === "Player 2's hand" && v.hand.length === 3 && v.status === 'Player 2, play a tile.', '0-1 extends the chain and the hand switches back to Player 2');
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(chainStr(v) === '6-3 3-0' && v.handLabel === "Player 1's hand" && v.status === 'Player 1, play a tile.', 'Undo takes back Player 1\'s turn and restores Player 1\'s hand');
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(chainStr(v) === '6-3' && v.handLabel === "Player 2's hand" && v.hand.length === 4 && v.undo === true, 'second Undo returns to the crafted Player 2 turn');

  // PvP pass then win by Player 2
  await craft(mk({ mode: 'pvp', h1: [[0, 1]], h2: [[6, 1]], bone: [], chain: [ch(6, 5, 1)], turn: 1 }));
  v = await view();
  ok(v.handLabel === "Player 1's hand" && v.btns.length === 1 && v.btns[0].act === 'pass' && v.status === 'Player 1 cannot play and the boneyard is empty. Pass.', 'Player 1 has no fit and is asked to pass');
  await press('pass');
  v = await view();
  ok(v.handLabel === "Player 2's hand" && v.hand.length === 1 && !v.hand[0].disabled && v.status === 'Player 2, play a tile.', 'after the pass it is Player 2\'s turn with 6-1 lit');
  await tap(6, 1);
  v = await view();
  ok(chainStr(v) === '1-6 6-5' && v.overlay && v.kicker === 'Player 2 wins the round' && v.title === 'Domino out.', 'Player 2 lays 1|6 on the left as the last tile and wins the round');
  ok(v.text === 'Player 2 played the last tile. The opponent had 1 pip left in hand.' && v.status === 'Player 2 wins the round. Domino out.' && v.w2 === '1', 'last tile scores the single pip left in Player 1\'s hand');
  await page.click(`${ROOT} .result .btn--secondary`);
  await page.click(`${ROOT} [data-new]`);
  v = await view();
  ok(!v.overlay && v.w2 === '1' && v.w1 === '0' && v.hand.length === 7, 'New round in 2 Players keeps the tally and deals 7 tiles');

  /* ---------- 12. live timing: thinking status + locked hand ---------- */
  await page.click(`${ROOT} [data-mode="cpu"]`);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const h1l = [[3, 4], [0, 1], [6, 2]], h2l = [[6, 1], [5, 2], [2, 4], [4, 6]];
  await craft(mk({ mode: 'cpu', h1: h1l, h2: h2l, bone: rest(h1l.concat(h2l, [[6, 3]])), chain: [ch(6, 3, 1)], turn: 1 }));
  v = await view();
  ok(v.status === 'Your turn. Play a tile.' && v.hand.filter((h) => !h.disabled).length >= 1, 'live round ready: human to play');
  await tap(3, 4);
  v = await view();
  ok(chainStr(v) === '6-3 3-4' && v.status === 'Computer thinking\u2026', `human tile lands, then the computer is thinking (${v.status})`);
  ok(v.hand.every((h) => h.disabled) && v.btns.length === 0, 'hand is locked while the computer thinks');
  await page.click(pick(0, 1), { force: true });
  await page.waitForTimeout(40);
  v = await view();
  ok(v.chain.length === 2 && v.hand.length === 2, 'clicks on the hand during the computer turn are ignored');
  await page.waitForFunction((s) => document.querySelector(s).textContent === 'Your turn. Play a tile.', `${ROOT} [data-status]`, { timeout: 4000 });
  v = await view();
  ok(chainStr(v) === '6-3 3-4 4-6' && v.ends.map((e) => e.side + e.val).join(' ') === 'l6 r6', `computer answers 4-6 on the right after a delay (${chainStr(v)})`);
  ok(v.hand.filter((h) => !h.disabled).length === 1 && !v.hand.find((h) => h.t === id(2, 6)).disabled && v.undo === false, 'hand unlocks; 2-6 (fits both 6s) is playable and Undo is available');

  /* ---------- 13. dark, mobile, long chain and reload ---------- */
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const midChain = [ch(4, 4, 1), ch(4, 1, 1), ch(1, 1, 2), ch(1, 6, 2), ch(6, 3, 1), ch(3, 3, 1), ch(3, 5, 2), ch(5, 2, 2)];
  const midH1 = [[4, 5], [2, 6], [0, 3], [1, 3], [0, 2], [4, 6]];
  const midH2 = [[0, 4], [2, 4], [5, 6], [2, 2], [5, 5], [0, 6], [0, 1]];
  const usedM = [[4, 4], [4, 1], [1, 1], [1, 6], [6, 3], [3, 3], [3, 5], [5, 2]].concat(midH1, midH2);
  const mid = () => mk({ mode: 'cpu', h1: midH1, h2: midH2, bone: rest(usedM), chain: midChain, turn: 1, last: { t: id(5, 2), side: 'r', who: 2 } });
  await craft(mid());
  v = await view();
  ok(v.chain.length === 8 && chainStr(v) === '4-4 4-1 1-1 1-6 6-3 3-3 3-5 5-2', 'crafted mid-game chain of 8 tiles restores in order');
  ok(v.chain.filter((c) => c.cross).length === 3 && v.chain[2].cross && v.chain[3].cross === false && v.chain[7].last, 'doubles 4-4, 1-1 and 3-3 lie crosswise; the last tile is highlighted');
  ok(v.ends.map((e) => e.side + e.val).join(' ') === 'l4 r2' && v.status === 'Your turn. Play a tile.' && v.hand.filter((h) => !h.disabled).length === 4, 'ends 4 and 2; four of six hand tiles are playable');
  ok(v.oppCount === '7 tiles' && v.boneCount === '7' && v.nBacksBone === 5, 'computer holds 7 tiles and the boneyard holds 7');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme active via toggle');
  await shot('dark');

  await page.click('[data-theme-toggle]');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(160);
  f = await fold();
  ok(f.sw <= f.iw, `390x844: no horizontal overflow (${f.sw} <= ${f.iw})`);
  ok(f.bottom <= 844, `390x844: game fits in the first screen (bottom ${f.bottom})`);
  ok(f.pw >= 44 && f.ph >= 36, `mobile hand buttons are ${f.pw}x${f.ph}px targets`);
  ok(f.chainOverflowY <= 1 && f.chainOverflowX <= 1, `8-tile chain fits the board without overflow (${f.chainOverflowX}, ${f.chainOverflowY})`);
  await shot('mobile');
  await tap(4, 5);
  v = await view();
  ok(v.chain.length === 10 && chainStr(v).indexOf('6-5 5-4 4-4 4-1') === 0, `tapping 4-5 on mobile plays it on the left and the computer answers 5-6 on the left (${chainStr(v)})`);
  ok(v.ends.map((e) => e.side + e.val).join(' ') === 'l6 r2' && v.status === 'Your turn. Play a tile.' && v.hand.length === 5 && v.undo === false, 'mobile reply leaves ends 6 and 2 with the human to play');
  f = await fold();
  ok(f.bottom <= 844 && f.sw <= f.iw && f.chainOverflowY <= 1, `mobile layout still fits after the tiles are added (bottom ${f.bottom})`);

  // long chain: all 28 tiles, 24 on the board
  const seq = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 0, 2, 4, 6, 1, 3, 5, 0, 3, 6, 2, 5, 1, 4, 0];
  const longChain = seq.slice(0, 24).map((a, i) => ch(a, seq[i + 1], i % 4 < 2 ? 1 : 2));
  const longHand = [[2, 5], [1, 5], [1, 4], [0, 4]];
  await craft(mk({ mode: 'pvp', h1: longHand, h2: [], bone: [], chain: longChain, turn: 1, last: { t: id(6, 2), side: 'r', who: 2 } }));
  v = await view();
  ok(v.chain.length === 24 && v.chain.filter((c) => c.cross).length === 7 && v.hand.length === 4, '24-tile chain holds to 7 crosswise doubles; 4 tiles remain in hand');
  f = await fold();
  let ins = await tilesInside();
  ok(f.chainOverflowX <= 1 && f.chainOverflowY <= 1 && ins.worst <= 0, `24-tile chain wraps inside the mobile board (overflow ${f.chainOverflowX},${f.chainOverflowY}; worst ${ins.worst}px)`);
  ok(f.sw <= f.iw && f.bottom <= 844, `long chain stays inside the first mobile screen (bottom ${f.bottom})`);
  await shot('long-chain');
  await page.setViewportSize({ width: 1280, height: 800 });
  await reload();
  v = await view();
  f = await fold();
  ins = await tilesInside();
  ok(v.chain.length === 24 && v.chain[23].last && v.ends.map((e) => e.side + e.val).join(' ') === 'l0 r2', 'long chain and its open ends restore after reload on desktop');
  ok(f.chainOverflowX <= 1 && f.chainOverflowY <= 1 && ins.worst <= 0 && f.bottom <= 800, `24-tile chain wraps inside the desktop board (worst ${ins.worst}px, game bottom ${f.bottom})`);
  await shot('desktop-long');

  // reload persistence of a live turn
  await page.setViewportSize({ width: 1280, height: 800 });
  await craft(mid());
  await tap(4, 6);
  v = await view();
  ok(v.chain.length === 10 && chainStr(v).indexOf('5-6 6-4 4-4') === 0 && v.status === 'Your turn. Play a tile.', '4-6 placed on the left, computer answered 5-6 on the left');
  const before = { chain: chainStr(v), hand: handStr(v), ends: v.endsText, status: v.status, w1: v.w1 };
  await reload();
  v = await view();
  ok(chainStr(v) === before.chain && handStr(v) === before.hand && v.endsText === before.ends && v.status === before.status, 'reload restores the chain, both hands, open ends and status');
  ok(v.undo === false && before.chain.length > 0, 'Undo stays available after reload when a human turn is in history');
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(v.chain.length === 8 && chainStr(v) === '4-4 4-1 1-1 1-6 6-3 3-3 3-5 5-2' && v.hand.length === 6, 'Undo after reload still reverts the human play and computer reply');
}
