// Per-game test module for Hearts. Runs inside the WIP harness and inside `npm run test`.
// Contract: export default async function ({ page, ok, shot, url, slug }) — page is already on the game.
export default async function ({ page, ok, shot }) {
  const KEY = '1up:v1:hearts:state';
  const STATS = '1up:v1:hearts:stats';
  const RANKS = '23456789TJQKA';
  const SUITS = 'CDSH';
  const DECK = [];
  for (const s of SUITS) for (const r of RANKS) DECK.push(r + s);

  const getState = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
  const getStats = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), STATS);
  const waitState = (src, timeout = 8000) =>
    page.waitForFunction(({ KEY, src }) => {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      // eslint-disable-next-line no-new-func
      return !!s && new Function('s', 'return (' + src + ')')(s);
    }, { KEY, src }, { timeout });

  async function craft(state, stats) {
    await page.evaluate(({ KEY, STATS, state, stats }) => {
      localStorage.setItem(KEY, JSON.stringify(state));
      if (stats) localStorage.setItem(STATS, JSON.stringify(stats));
    }, { KEY, STATS, state, stats });
    await page.reload({ waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
  }
  // exact You hand + optional pinned AI cards + cards already in the trick; other seats fill from the deck
  function makeHands(h0, otherFixed, taken) {
    const used = new Set([...h0, ...(taken || [])]);
    const hands = [h0.slice(), [], [], []];
    for (let s = 1; s < 4; s++) {
      for (const c of (otherFixed && otherFixed[s]) || []) { hands[s].push(c); used.add(c); }
    }
    const pool = DECK.filter((c) => !used.has(c));
    for (let s = 1; s < 4; s++) while (hands[s].length < 13 && pool.length) hands[s].push(pool.shift());
    return hands;
  }
  function mk(over) {
    return Object.assign({
      v: 1, seed: 12345, handNo: 1, phase: 'pass', scores: [0, 0, 0, 0], hands: makeHands([]),
      trick: [], trickNo: 0, turn: 0, heartsBroken: false, handPts: [0, 0, 0, 0], tricks: [0, 0, 0, 0],
      sel: [], lastHand: null,
    }, over);
  }
  const cardBtn = (name) => page.locator(`.hrt-hand .hrt-card[aria-label="${name}"]`);
  const enabledCards = () => page.locator('.hrt-hand .hrt-card:not([disabled])').evaluateAll((ns) => ns.map((n) => n.getAttribute('data-card')).sort());
  const countBacks = () => page.locator('.hrt-back').count();
  const sorted = (a) => a.slice().sort();
  const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
  const missingFrom = (oldH, newH) => oldH.filter((c) => !newH.includes(c));
  const gainedIn = (oldH, newH) => newH.filter((c) => !oldH.includes(c));
  // checks a pass exchange: every seat sends 3 and receives 3; seat s's three arrive at s+step
  function passOk(oldH, newH, step) {
    for (let s = 0; s < 4; s++) {
      const to = (s + step + 4) % 4;
      if (missingFrom(oldH[s], newH[s]).length !== 3) return false;
      if (!same(gainedIn(oldH[to], newH[to]), missingFrom(oldH[s], newH[s]))) return false;
    }
    return newH.every((h) => h.length === 13) && new Set(newH.flat()).size === 52;
  }

  /* ---------- 1. fresh deal ---------- */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  ok(await page.locator('[data-game="hearts"]').count() === 1, 'root renders');
  ok(await page.locator('.hrt-hand .hrt-card').count() === 13, 'fresh hand deals 13 card buttons');
  ok((await countBacks()) === 39, 'three opponents show 39 card backs (13 each)');
  ok(await page.locator('[data-pass]').isDisabled(), 'Pass is disabled before three cards are chosen');
  ok((await page.locator('[data-hand]').textContent()) === '1', 'HUD shows hand 1');
  ok((await page.locator('[data-passflag]').textContent()) === 'Pass left', 'hand 1 pass flag says Pass left');
  ok((await page.locator('[data-msg]').textContent()).includes('left to West'), 'status line explains the pass direction');
  ok((await page.locator('[data-broken-text]').textContent()) === 'Hearts intact', 'hearts start intact');
  {
    const bb = await page.locator('.g-hearts').boundingBox();
    ok(bb && bb.y + bb.height <= 800, `desktop 1280x800: game fits above the fold (bottom ${Math.round(bb.y + bb.height)})`);
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'desktop: no horizontal overflow');
  }
  await shot('initial');

  /* ---------- 2. pass left, real clicks, reload keeps choices ---------- */
  {
    const hands = makeHands(['2C', '3C', '4C', '5C', '6D', '7D', '8D', '9D', 'TS', 'JS', 'QS', 'KS', 'AS']);
    await craft(mk({ handNo: 1, phase: 'pass', hands }), { played: 0, won: 0 });
    const oldH = (await getState()).hands;
    await cardBtn('2 of Clubs').click();
    await cardBtn('3 of Clubs').click();
    ok((await cardBtn('2 of Clubs').getAttribute('aria-pressed')) === 'true', 'selected pass card is pressed');
    await page.reload({ waitUntil: 'networkidle' });
    ok((await cardBtn('2 of Clubs').getAttribute('aria-pressed')) === 'true' && (await cardBtn('3 of Clubs').getAttribute('aria-pressed')) === 'true', 'reload keeps pass selections');
    ok((await page.locator('[data-selcount]').textContent()) === '2 of 3 selected', 'selection counter survives reload');
    await cardBtn('4 of Clubs').click();
    ok(!(await page.locator('[data-pass]').isDisabled()), 'Pass enabled with 3 chosen');
    await shot('pass-picked');
    await cardBtn('Jack of Spades').click();
    ok((await cardBtn('Jack of Spades').getAttribute('aria-pressed')) === 'false', 'a fourth card cannot be added to the pass');
    ok((await page.locator('[data-msg]').textContent()).includes('exactly 3'), 'message explains the three-card limit');
    ok((await page.locator('[data-selcount]').textContent()) === '3 of 3 selected', 'still 3 selected');
    await page.locator('[data-pass]').click();
    const s = await getState();
    ok(s.phase === 'play' && s.sel.length === 0, 'Pass moves to play phase');
    ok(passOk(oldH, s.hands, 1), 'pass left exchanges 3 cards from each seat to the seat on its left');
    ok(['2C', '3C', '4C'].every((c) => s.hands[1].includes(c)), 'pass left: your three cards arrive with West (screen left)');
    ok(same(gainedIn(oldH[0], s.hands[0]), missingFrom(oldH[3], s.hands[3])), 'pass left: you receive exactly the three cards East sent');
    ok(!s.hands[0].some((c) => ['2C', '3C', '4C'].includes(c)), 'passed cards leave your hand');
    ok(s.turn === s.hands.findIndex((h) => h.includes('2C')), 'the new holder of the 2♣ leads trick one');
    await waitState("s.trick.length >= 1 && s.trick[0].card === '2C' && s.trick[0].seat === 1");
    ok(true, 'AI holding 2♣ leads it to trick one');
  }

  /* ---------- 3. pass right and across directions ---------- */
  {
    const hands = makeHands(['AC', 'KC', 'QC', '2D', '3D', '4D', '5D', '6D', '7D', '8D', '9D', 'TD', 'JD']);
    await craft(mk({ handNo: 2, phase: 'pass', hands }), { played: 0, won: 0 });
    ok((await page.locator('[data-passflag]').textContent()) === 'Pass right', 'hand 2 pass flag says Pass right');
    const oldH = (await getState()).hands;
    for (const n of ['Ace of Clubs', 'King of Clubs', 'Queen of Clubs']) await cardBtn(n).click();
    await page.locator('[data-pass]').click();
    const s = await getState();
    ok(passOk(oldH, s.hands, -1), 'pass right exchanges 3 cards from each seat to the seat on its right');
    ok(['AC', 'KC', 'QC'].every((c) => s.hands[3].includes(c)), 'pass right: your three cards arrive with East (screen right)');
    ok(same(gainedIn(oldH[0], s.hands[0]), missingFrom(oldH[1], s.hands[1])), 'pass right: you receive exactly the three cards West sent');
  }
  {
    const hands = makeHands(['5H', '6H', '7H', '2D', '3D', '4D', '5D', '6D', '7D', '8D', '9D', 'TD', 'JD']);
    await craft(mk({ handNo: 3, phase: 'pass', hands }), { played: 0, won: 0 });
    ok((await page.locator('[data-passflag]').textContent()) === 'Pass across', 'hand 3 pass flag says Pass across');
    const oldH = (await getState()).hands;
    for (const n of ['5 of Hearts', '6 of Hearts', '7 of Hearts']) await cardBtn(n).click();
    await page.locator('[data-pass]').click();
    const s = await getState();
    ok(passOk(oldH, s.hands, 2), 'pass across exchanges 3 cards with the opposite seat');
    ok(['5H', '6H', '7H'].every((c) => s.hands[2].includes(c)), 'pass across: your three cards arrive with North');
    ok(same(gainedIn(oldH[0], s.hands[0]), missingFrom(oldH[2], s.hands[2])), 'pass across: you receive exactly the three cards North sent');
  }

  /* ---------- 4. forced follow suit, hearts not broken, first-trick rule ---------- */
  await craft(mk({
    handNo: 2, phase: 'play', trickNo: 2, heartsBroken: true, turn: 0,
    trick: [{ seat: 1, card: '5H' }],
    hands: makeHands(['2H', '3H', '4H', '6H', '2C', '3C', '4C', '5C', '6C', '7C', '2D', '3D', '4D'], null, ['5H']),
  }));
  ok(same(await enabledCards(), ['2H', '3H', '4H', '6H']), 'follow suit: holding hearts, only hearts are legal');
  ok((await page.locator('[data-msg]').textContent()).includes('Follow hearts'), 'status says to follow hearts');
  ok(await cardBtn('2 of Clubs').isDisabled(), 'off-suit card is disabled when able to follow');

  await craft(mk({
    handNo: 2, phase: 'play', trickNo: 2, heartsBroken: true, turn: 0,
    trick: [{ seat: 1, card: '5H' }],
    hands: makeHands(['2C', '3C', '4C', '5C', 'AS', 'KS', '2D', '3D', '4D', '5D', '6D', '6S', '7S'], null, ['5H']),
  }));
  ok((await enabledCards()).length === 13, 'void in the led suit: every card in hand is legal');
  ok((await page.locator('[data-msg]').textContent()).includes('Play any card'), 'status notes you are void');

  await craft(mk({
    handNo: 1, phase: 'play', trickNo: 0, heartsBroken: false, turn: 0, trick: [],
    hands: makeHands(['2C', '3C', '4C', 'AC', 'AH', 'KH', 'QS', '3D', '4D', '5D', '6S', '7S', '8S']),
  }));
  ok((await enabledCards()).join(',') === '2C', 'first lead must be the 2 of Clubs');
  ok((await page.locator('[data-msg]').textContent()).includes('2♣'), 'status says you must lead the 2♣');
  await cardBtn('2 of Clubs').focus();
  await page.keyboard.press('Enter');
  {
    const s = await getState();
    ok(s.phase === 'play' && s.trick.length === 1 && s.trick[0].card === '2C' && s.turn === 1, 'keyboard Enter leads the forced 2♣');
  }

  await craft(mk({
    handNo: 1, phase: 'play', trickNo: 0, heartsBroken: false, turn: 0,
    trick: [{ seat: 1, card: '2C' }],
    hands: makeHands(['QS', 'AH', '2H', '3D', '4D', '5D', '6D', '7D', '8D', '9D', 'TD', 'JD', 'QD'], null, ['2C']),
  }));
  {
    const en = await enabledCards();
    ok(same(en, ['3D', '4D', '5D', '6D', '7D', '8D', '9D', 'TD', 'JD', 'QD']), 'first trick, void in clubs: Q♠ and hearts are barred while other suits remain');
    ok(await cardBtn('Queen of Spades').isDisabled() && await cardBtn('Ace of Hearts').isDisabled(), 'Q♠ and A♥ are individually disabled');
    ok((await page.locator('[data-msg]').textContent()).includes('No points on trick one'), 'status explains the first-trick rule');
  }
  await craft(mk({
    handNo: 1, phase: 'play', trickNo: 0, heartsBroken: false, turn: 0,
    trick: [{ seat: 1, card: '2C' }],
    hands: makeHands(['QS', '2H', '3H', '4H', '5H', '6H', '7H', '8H', '9H', 'TH', 'JH', 'QH', 'KH'], null, ['2C']),
  }));
  ok((await enabledCards()).length === 13, 'first trick, void in clubs: points are allowed when nothing else is held');

  await craft(mk({
    handNo: 2, phase: 'play', trickNo: 1, heartsBroken: false, turn: 0,
    trick: [{ seat: 1, card: '5C' }, { seat: 2, card: '6C' }, { seat: 3, card: '7C' }],
    hands: makeHands(['QS', 'AH', '2H', '3D', '4D', '5D', '6D', '7D', '8D', '9D', 'TD', 'JD', 'QD'], null, ['5C', '6C', '7C']),
  }));
  ok((await enabledCards()).length === 13, 'after trick one, void in clubs: Q♠ and hearts may be discarded');
  await cardBtn('Ace of Hearts').click();
  {
    const s = await getState();
    ok(s.phase === 'trick' && s.heartsBroken === true, 'discarding a heart on another suit breaks hearts');
    ok(s.lastTrick.winner === 3 && s.lastTrick.pts === 1 && s.handPts[3] === 1, 'the discarded heart gives 1 point to East, who wins with 7♣');
    ok((await page.locator('[data-broken-text]').textContent()) === 'Hearts broken', 'hearts-broken indicator updates');
    ok(await page.locator('[data-broken]').evaluate((n) => n.classList.contains('is-broken')), 'broken indicator carries a state class');
  }

  /* ---------- 5. hearts cannot be led until broken (unless only hearts) ---------- */
  await craft(mk({
    handNo: 2, phase: 'play', trickNo: 3, heartsBroken: false, turn: 0, trick: [],
    hands: makeHands(['2H', '3D', '4C', '5C', '6C', '7C', '8C', '9C', 'TC', 'JC', 'QC', 'KC', '2D']),
  }));
  {
    const en = await enabledCards();
    ok(!en.some((c) => c[1] === 'H') && en.length === 12, 'hearts not broken: heart leads are disabled');
    ok(await cardBtn('2 of Hearts').isDisabled(), '2 of Hearts is disabled as a lead');
    ok((await page.locator('[data-msg]').textContent()).includes('Hearts not broken'), 'status explains hearts are not broken');
  }
  await craft(mk({
    handNo: 2, phase: 'play', trickNo: 6, heartsBroken: false, turn: 0, trick: [],
    hands: [['2H', '3H'], ['4C', '5D', '6C', '7D'], ['8C', '9C', 'TC'], ['8D', '9D', 'TD']],
  }));
  ok(same(await enabledCards(), ['2H', '3H']), 'holding only hearts: a heart may be led while intact');
  await cardBtn('2 of Hearts').click();
  {
    const s = await getState();
    ok(s.heartsBroken === true && s.phase === 'play' && s.trick[0].card === '2H' && s.trick[0].seat === 0, 'leading a heart when holding only hearts breaks hearts');
  }

  /* ---------- 6. trick resolution: no trump, winner leads, points collected ---------- */
  await craft(mk({
    handNo: 2, phase: 'play', trickNo: 5, heartsBroken: true, scores: [11, 22, 33, 44], turn: 0,
    trick: [{ seat: 1, card: 'AC' }, { seat: 2, card: '5C' }, { seat: 3, card: 'KS' }],
    hands: makeHands(['2C', '3D', '4D', '5D', '6D', '7D', '8D', '9D', 'TD', 'JD', 'QD', 'KD', '3S'], null, ['AC', '5C', 'KS']),
  }));
  await cardBtn('2 of Clubs').click();
  {
    const s = await getState();
    ok(s.phase === 'trick' && s.lastTrick.winner === 1 && s.lastTrick.pts === 0, 'highest card of the led suit wins; an off-suit king cannot win');
    ok((await page.locator('.hrt-slot.is-winner .hrt-slot__who').textContent()) === '✓ West', 'completed trick highlights West as winner');
    ok((await page.locator('[data-msg]').textContent()).includes('West won the trick'), 'status announces the trick winner');
    ok((await page.locator('[data-score="1"]').textContent()) === '22', 'scores do not move until the hand is scored');
  }
  await waitState('s.trickNo === 6 && s.phase === "play" && s.trick.length === 0');
  {
    const s = await getState();
    ok(s.turn === 1 && s.tricks[1] === 1, 'trick winner leads next and the trick count is recorded');
  }

  await craft(mk({
    handNo: 2, phase: 'play', trickNo: 4, heartsBroken: true, turn: 0,
    trick: [{ seat: 1, card: '5H' }, { seat: 2, card: 'QH' }, { seat: 3, card: '2H' }],
    hands: makeHands(['KH', '3D', '4D', '5D', '6D', '7D', '8D', '9D', 'TD', 'JD', 'QD', 'KD', '3C'], null, ['5H', 'QH', '2H']),
  }));
  await cardBtn('King of Hearts').focus();
  await page.keyboard.press('Enter');
  {
    const s = await getState();
    ok(s.phase === 'trick' && s.lastTrick.winner === 0 && s.lastTrick.pts === 4, 'keyboard Enter plays a legal card; four hearts are taken');
    ok(s.handPts[0] === 4, 'four hearts add 4 penalty points to the winner');
    ok(s.tricks[0] === 1, 'trick count goes to the winner');
    ok((await page.locator('[data-msg]').textContent()) === 'You won the trick (+4 points).', 'status reports the points taken');
    ok(await page.locator('.hrt-slot[data-slot="0"]').evaluate((n) => n.classList.contains('is-winner')), 'your slot is highlighted as the winner');
    await shot('trick');
  }
  await waitState('s.trickNo === 5 && s.phase === "play" && s.trick.length === 0');
  ok((await getState()).turn === 0, 'winning the trick gives you the next lead');

  await craft(mk({
    handNo: 2, phase: 'play', trickNo: 6, heartsBroken: true, turn: 0,
    trick: [{ seat: 1, card: '2S' }, { seat: 2, card: 'QS' }, { seat: 3, card: '3S' }],
    hands: makeHands(['4S', '3D', '4D', '5D', '6D', '7D', '8D', '9D', 'TD', 'JD', 'QD', 'KD', '3C'], null, ['2S', 'QS', '3S']),
  }));
  await cardBtn('4 of Spades').click();
  {
    const s = await getState();
    ok(s.phase === 'trick' && s.lastTrick.winner === 2 && s.lastTrick.pts === 13, 'queen of spades costs 13 to the winning North');
    ok(s.handPts[2] === 13, '13 points land on North');
    ok((await page.locator('[data-msg]').textContent()) === 'North won the trick (+13 points).', 'status reports the queen');
  }
  await waitState('s.trickNo === 7 && s.phase === "play" && s.turn === 2 && s.trick.length === 0');
  ok(true, 'North, the trick winner, now leads');

  /* ---------- 7. AI moves are legal: follow suit, lead the 2C, lead low ---------- */
  await craft(mk({
    phase: 'play', trickNo: 3, heartsBroken: true, turn: 1,
    trick: [{ seat: 0, card: '2H' }],
    hands: makeHands(['3D', '4D', '5D', '6D', '7D', '8D', '9D', 'TD', 'JD', 'QD', 'KD', '3C', '4C'], { 1: ['5H'] }, ['2H']),
  }));
  await waitState('s.trick.length >= 2 && s.trick[1].seat === 1');
  ok((await getState()).trick[1].card[1] === 'H', 'AI West follows the led heart suit when able');

  await craft(mk({
    handNo: 4, phase: 'play', trickNo: 0, heartsBroken: false, turn: 2, trick: [],
    hands: makeHands(['3D', '4D', '5D', '6D', '7D', '8D', '9D', 'TD', 'JD', 'QD', 'KD', '3C', '4C'], { 2: ['2C'] }),
  }));
  await waitState('s.trick.length >= 1 && s.trick[0].seat === 2');
  ok((await getState()).trick[0].card === '2C', 'AI holding 2♣ leads it on trick one');

  await craft(mk({
    phase: 'play', trickNo: 4, heartsBroken: false, turn: 1, trick: [],
    hands: makeHands(['3D', '4D', '5D', '6D', '7D', '8D', '9D', 'TD', 'JD', 'QD', 'KD', '3C', '4C'], { 1: ['2S', '3S', '4S', 'AH', 'KH', 'QH'] }),
  }));
  await waitState('s.trick.length >= 1 && s.trick[0].seat === 1');
  {
    const c = (await getState()).trick[0].card;
    ok(c[1] !== 'H' && c !== '2S' && c !== '3S' && c !== '4S', `AI leads a low non-heart while hearts are intact (led ${c})`);
  }

  /* ---------- 8. hand end: scoring, summary overlay, next hand ---------- */
  await craft(mk({
    handNo: 1, phase: 'play', trickNo: 12, turn: 0,
    scores: [10, 20, 30, 40], handPts: [5, 10, 6, 5], tricks: [3, 3, 3, 3],
    trick: [{ seat: 1, card: '5C' }, { seat: 2, card: '2C' }, { seat: 3, card: '3C' }],
    hands: [['4C'], [], [], []],
  }));
  await cardBtn('4 of Clubs').click();
  await waitState('s.phase === "hand"', 5000);
  {
    const s = await getState();
    ok(JSON.stringify(s.scores) === JSON.stringify([15, 30, 36, 45]), 'hand points are added to running totals');
    ok(s.lastHand.moon === -1 && JSON.stringify(s.lastHand.pts) === JSON.stringify([5, 10, 6, 5]), 'no moon: hand points stay as taken');
    ok(await page.locator('.hrt-summary').isVisible(), 'hand summary panel appears after the hand');
    ok((await page.locator('.hrt-summary__title').textContent()) === 'You took 5 points.', 'summary title reports your points');
    const rows = await page.locator('.hrt-summary__tbl tbody tr').allTextContents();
    ok(rows.length === 4 && rows[0].includes('You') && rows[0].includes('15') && rows[1].includes('30'), 'summary table lists hand points and totals');
    await shot('summary');
  }
  await page.locator('.hrt-summary [data-fk="next"]').click();
  await page.waitForTimeout(90);
  {
    const s = await getState();
    ok(s.handNo === 2 && s.phase === 'pass' && s.hands[0].length === 13 && s.scores.join(',') === '15,30,36,45', 'Next hand deals hand 2 and keeps scores');
    ok((await page.locator('[data-passflag]').textContent()) === 'Pass right', 'hand 2 passes right');
    ok((await page.locator('.hrt-summary').count()) === 0, 'summary closes on Next hand');
  }

  /* ---------- 9. shooting the moon (also: leading hearts with only hearts) ---------- */
  await craft(mk({
    handNo: 3, phase: 'play', trickNo: 12, turn: 0, heartsBroken: false, trick: [],
    scores: [40, 50, 60, 70], handPts: [25, 0, 0, 0], tricks: [12, 0, 0, 0],
    hands: [['2H'], ['3D'], ['4D'], ['5D']],
  }));
  ok(JSON.stringify(await enabledCards()) === JSON.stringify(['2H']), 'only hearts left: the final heart can be led');
  await cardBtn('2 of Hearts').click();
  await waitState('s.phase === "hand"', 9000);
  {
    const s = await getState();
    ok(s.lastHand.moon === 0, 'taking every heart and the queen shoots the moon');
    ok(JSON.stringify(s.lastHand.pts) === JSON.stringify([0, 26, 26, 26]), 'shooter scores 0, everyone else 26');
    ok(JSON.stringify(s.scores) === JSON.stringify([40, 76, 86, 96]), 'moon points are added to totals');
    ok((await page.locator('.hrt-summary__title').textContent()) === 'You shot the moon.', 'summary announces the moon shot');
    await shot('moon');
  }

  /* ---------- 10. game over at 100+, lowest wins, stats, play again ---------- */
  await craft(mk({
    handNo: 6, phase: 'play', trickNo: 12, turn: 0,
    scores: [70, 90, 95, 99], handPts: [0, 10, 8, 8], tricks: [4, 3, 2, 3],
    trick: [{ seat: 1, card: '5C' }, { seat: 2, card: '2C' }, { seat: 3, card: '3C' }],
    hands: [['AC'], [], [], []],
  }), { played: 4, won: 2 });
  ok((await page.locator('[data-wins]').textContent()) === '2/4', 'HUD shows persisted games won / played');
  await cardBtn('Ace of Clubs').click();
  await waitState('s.phase === "over"', 5000);
  await page.locator('.result .result__title').waitFor({ state: 'visible' });
  {
    const s = await getState();
    ok(JSON.stringify(s.scores) === JSON.stringify([70, 100, 103, 107]), 'final hand is scored in full before the game ends');
    ok(JSON.stringify(s.winners) === JSON.stringify([0]), 'lowest total wins');
    const st = await getStats();
    ok(st.played === 5 && st.won === 3, 'stats: one more game played and won');
    const title = await page.locator('.result .result__title').textContent();
    ok(title.includes('You win'), `result overlay announces the win (${title})`);
    const stats = await page.locator('.result__stat').allTextContents();
    ok(stats.length === 5 && stats[0].includes('70') && stats[3].includes('107'), 'result overlay lists all four totals');
    await shot('gameover');
  }
  await page.locator('.result .btn--primary').click();
  await page.waitForTimeout(130);
  {
    const s = await getState();
    ok(s.handNo === 1 && s.phase === 'pass' && s.scores.join(',') === '0,0,0,0' && s.hands[0].length === 13, 'Play again starts a fresh game');
    ok((await page.locator('.result').count()) === 0, 'result overlay closes on Play again');
    ok((await page.locator('[data-wins]').textContent()) === '3/5', 'stats survive the restart');
    ok((await page.locator('.hrt-hand .hrt-card').count()) === 13, 'new game shows 13 cards');
  }

  /* ---------- 11. saved game-over state reopens the result overlay ---------- */
  await craft(mk({
    phase: 'over', handNo: 9, scores: [110, 80, 90, 85], winners: [1],
    hands: [[], [], [], []],
    lastHand: { no: 9, moon: -1, raw: [10, 0, 0, 16], pts: [10, 0, 0, 16], totals: [110, 80, 90, 85], tricks: [3, 4, 4, 2] },
  }), { played: 9, won: 3 });
  await page.locator('.result .result__title').waitFor({ state: 'visible' });
  ok((await page.locator('.result .result__title').textContent()).includes('West wins'), 'reload during game over restores the result overlay');
  await page.locator('.result .btn--primary').click();
  await page.waitForTimeout(120);
  ok((await getState()).phase === 'pass' && (await page.locator('.result').count()) === 0, 'Play again works from a restored game over');

  /* ---------- 12. Hold hand (no pass) ---------- */
  await craft(mk({
    handNo: 3, phase: 'play', trickNo: 12, turn: 0,
    scores: [5, 6, 7, 8], handPts: [1, 2, 3, 20], tricks: [2, 4, 3, 3],
    trick: [{ seat: 1, card: '5C' }, { seat: 2, card: '2C' }, { seat: 3, card: '3C' }],
    hands: [['AC'], [], [], []],
  }));
  await cardBtn('Ace of Clubs').click();
  await waitState('s.phase === "hand"', 5000);
  await page.locator('.hrt-summary [data-fk="next"]').click();
  await page.waitForTimeout(100);
  {
    const s = await getState();
    ok(s.handNo === 4 && s.phase === 'play', 'hand 4 starts straight into play with no pass');
    ok((await page.locator('[data-passflag]').textContent()) === 'Hold (no pass)', 'hand 4 flag says Hold (no pass)');
    ok(await page.locator('[data-bar]').isHidden(), 'pass bar is hidden when holding');
    ok(s.turn === s.hands.findIndex((h) => h.includes('2C')), 'the holder of the 2C is on lead');
    ok((await page.locator('.hrt-hand .hrt-card').count()) === 13, 'hold hand deals 13 cards');
  }

  /* ---------- 13. mobile fit, dark mode ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await craft(mk({
    handNo: 1, phase: 'pass',
    hands: makeHands(['2C', 'QC', '7D', 'KS', 'AH', '3H', '9S', '4D', '5C', '6S', 'TH', '8D', 'JS']),
  }), { played: 2, won: 1 });
  await page.evaluate(() => document.fonts.ready);
  {
    const fit = await page.evaluate(() => {
      const g = document.querySelector('.g-hearts').getBoundingClientRect();
      const cards = [...document.querySelectorAll('.hrt-hand .hrt-card')].map((n) => n.getBoundingClientRect());
      return {
        noOverflow: document.documentElement.scrollWidth <= window.innerWidth,
        bottom: g.bottom, vh: window.innerHeight,
        minW: Math.min(...cards.map((c) => c.width)), maxW: Math.max(...cards.map((c) => c.width)),
        rows: new Set(cards.map((c) => Math.round(c.top))).size,
        handH: Math.max(...cards.map((c) => c.height)),
      };
    });
    ok(fit.noOverflow, 'mobile 390: no horizontal overflow');
    ok(fit.bottom <= fit.vh, `mobile 390: pass phase fits above the fold (bottom ${Math.round(fit.bottom)} of ${fit.vh})`);
    ok(fit.minW >= 40 && fit.maxW <= 56, `mobile hand cards are 40–56px wide (${fit.minW.toFixed(1)}–${fit.maxW.toFixed(1)}px)`);
    ok(fit.rows === 2 && fit.handH <= 70, `mobile hand wraps onto two compact rows (${fit.rows} rows, ${fit.handH.toFixed(0)}px tall)`);
    await shot('mobile-pass');
  }
  await craft(mk({
    handNo: 2, phase: 'play', trickNo: 3, heartsBroken: true, turn: 0,
    scores: [12, 4, 9, 1],
    trick: [{ seat: 1, card: '5H' }, { seat: 2, card: 'QS' }, { seat: 3, card: '3H' }],
    hands: makeHands(['2H', '9H', '2C', 'AS', '7D', 'TC', 'JD', 'KH', '4S', '8C', '6D', 'KS', '5D'], null, ['5H', 'QS', '3H']),
  }), { played: 2, won: 1 });
  await page.evaluate(() => document.fonts.ready);
  {
    const fit = await page.evaluate(() => {
      const g = document.querySelector('.g-hearts').getBoundingClientRect();
      return { noOverflow: document.documentElement.scrollWidth <= window.innerWidth, bottom: g.bottom, vh: window.innerHeight };
    });
    ok(fit.noOverflow, 'mobile 390: no horizontal overflow during play');
    ok(fit.bottom <= fit.vh, `mobile 390: play phase fits above the fold (bottom ${Math.round(fit.bottom)} of ${fit.vh})`);
    ok(same(await enabledCards(), ['2H', '9H', 'KH']), 'mobile state: only hearts are legal when following hearts');
    await shot('mobile-play');
  }
  await page.locator('[data-theme-toggle]').click();
  await page.waitForTimeout(220);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(150);
  await shot('dark');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(150);
  await shot('dark-mobile');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'dark mobile: no horizontal overflow');
}
