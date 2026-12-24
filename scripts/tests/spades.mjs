// Per-game test module: Spades. Runs inside the WIP harness and the full test run.
export default async function ({ page, ok, shot }) {
  const KEY = '1up:v1:spades:state';
  const STATS = '1up:v1:spades:stats';
  const RANKS = '23456789TJQKA', SUITS = 'CDSH', DECK = [];
  for (const s of SUITS) for (const r of RANKS) DECK.push(r + s);

  const getState = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
  const getStats = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), STATS);
  const waitState = (src, timeout = 9000) =>
    page.waitForFunction(({ KEY, src }) => {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      // eslint-disable-next-line no-new-func
      return !!s && new Function('s', 'return (' + src + ')')(s);
    }, { KEY, src }, { timeout });
  async function rig(state, stats) {
    await page.evaluate(({ KEY, STATS, state, stats }) => {
      if (typeof state === 'string') localStorage.setItem(KEY, state);
      else localStorage.setItem(KEY, JSON.stringify(state));
      if (stats) localStorage.setItem(STATS, JSON.stringify(stats));
    }, { KEY, STATS, state, stats });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-game="spades"] .sp-hand');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(40);
  }
  async function rigFresh(stats) {
    await page.evaluate(({ KEY, STATS, stats }) => {
      localStorage.removeItem(KEY);
      if (stats) localStorage.setItem(STATS, JSON.stringify(stats));
    }, { KEY, STATS, stats });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-game="spades"] .sp-hand');
    await page.waitForTimeout(40);
  }

  /* ---------- locators ---------- */
  const cardBtn = (card) => page.locator(`.sp-hand .sp-card[data-sp-card="${card}"]`);
  const bidBtn = (n) => page.locator(`.sp-bidbtn[data-sp-bid-btn="${n}"]`);
  const legalCards = () => page.locator('.sp-hand .sp-card.is-legal').evaluateAll((ns) => ns.map((n) => n.getAttribute('data-sp-card')).sort());
  const handCards = () => page.locator('.sp-hand .sp-card').evaluateAll((ns) => ns.map((n) => n.getAttribute('data-sp-card')).sort());
  const backCount = (seat) => page.locator(`.sp-seat[data-sp-seat="${seat}"] .sp-back`).count();
  const txt = (sel) => page.locator(sel).textContent();
  const msg = () => txt('[data-sp-msg]');
  const teamLines = (team) => page.locator(`.sp-sc[data-sp-team="${team}"] .sp-sc__lines li`).allTextContents();
  const sorted = (a) => a.slice().sort();
  const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
  const fit = () => page.evaluate(() => {
    const g = document.querySelector('.g-spades').getBoundingClientRect();
    const c = document.querySelector('.sp-hand .sp-card').getBoundingClientRect();
    return { bottom: Math.round(g.bottom), sw: document.documentElement.scrollWidth, iw: window.innerWidth, cw: Math.round(c.width), ch: Math.round(c.height), vh: window.innerHeight };
  });

  /* ---------- state builders ---------- */
  function spare(used) { return DECK.filter((c) => !used.includes(c)); }
  function fullHands(h0, fixed) {
    if (h0.length !== 13) throw new Error('h0 must have 13 cards, got ' + h0.length);
    const used = new Set(h0), hands = [h0.slice(), [], [], []];
    for (let s = 1; s < 4; s++) for (const c of (fixed && fixed[s]) || []) { if (used.has(c)) throw new Error('duplicate ' + c); hands[s].push(c); used.add(c); }
    const pool = DECK.filter((c) => !used.has(c));
    for (let s = 1; s < 4; s++) while (hands[s].length < 13) hands[s].push(pool.shift());
    return hands;
  }
  function fillPlay(h0, fixed, trickNo, trick) {
    const tr = trick || [], n = 13 - (trickNo || 0);
    const lim = [0, 1, 2, 3].map((s) => n - (tr.some((p) => p.seat === s) ? 1 : 0));
    if (h0.length !== lim[0]) throw new Error(`h0 has ${h0.length} cards, needs ${lim[0]}`);
    const used = new Set(tr.map((p) => p.card));
    for (const c of h0) { if (used.has(c)) throw new Error('duplicate ' + c); used.add(c); }
    const hands = [h0.slice(), [], [], []];
    for (let s = 1; s < 4; s++) for (const c of (fixed && fixed[s]) || []) {
      if (hands[s].length >= lim[s]) throw new Error('seat ' + s + ' too many fixed cards');
      if (used.has(c)) throw new Error('duplicate ' + c);
      hands[s].push(c); used.add(c);
    }
    const pool = DECK.filter((c) => !used.has(c));
    for (let s = 1; s < 4; s++) while (hands[s].length < lim[s]) hands[s].push(pool.shift());
    return hands;
  }
  function mkBid(over) {
    const o = Object.assign({
      v: 1, seed: 12345, target: 500, dealer: 3, handNo: 1, phase: 'bid', scores: [0, 0], bags: [0, 0],
      bids: [null, null, null, null], trick: [], trickNo: 0, spadesBroken: false, tricks: [0, 0, 0, 0], turn: 0, winner: null,
    }, over);
    if (!o.hands) o.hands = fullHands(o.h0, o.fixed);
    delete o.h0; delete o.fixed;
    return o;
  }
  function mkPlay(over) {
    const trick = over.trick || [], trickNo = over.trickNo || 0;
    const hands = over.hands || fillPlay(over.h0, over.fixed, trickNo, trick);
    const o = Object.assign({
      v: 1, seed: 12345, target: 500, dealer: 3, handNo: 1, phase: 'play', scores: [0, 0], bags: [0, 0],
      bids: [2, 2, 2, 2], trick: [], trickNo, spadesBroken: trick.some((p) => p.card[1] === 'S'), tricks: [0, 0, 0, 0], turn: 0, winner: null,
    }, over);
    o.trick = trick; o.hands = hands; o.trickNo = trickNo;
    delete o.h0; delete o.fixed;
    return o;
  }
  // A hand about to be scored: three cards are already on the table, you hold one card.
  function finalTrick(o) {
    const trick = [{ seat: 1, card: o.opp[0] }, { seat: 2, card: o.opp[1] }, { seat: 3, card: o.opp[2] }];
    return mkPlay({
      bids: o.bids, tricks: o.tricks, scores: o.scores || [0, 0], bags: o.bags || [0, 0], target: o.target || 500,
      handNo: o.handNo || 1, dealer: o.dealer || 3, trickNo: 12, turn: 0, trick, hands: [[o.mine], [], [], []],
    });
  }

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await rigFresh({ played: 0, won: 0 });

  /* ============ A. fresh deal, HUD, fold ============ */
  ok((await page.locator('[data-game="spades"]').count()) === 1, 'root renders once');
  ok((await page.locator('.sp-hand .sp-card').count()) === 13, 'fresh deal shows 13 hand cards');
  let st = await getState();
  {
    const all = [...st.hands.flat(), ...st.trick.map((p) => p.card)];
    ok(st.phase === 'bid' && st.handNo === 1 && st.dealer === 3 && st.turn === 0, 'fresh match: hand 1, dealer East, you bid first');
    ok(st.hands.every((h) => h.length === 13) && new Set(all).size === 52, 'deal gives 13 cards each and all 52 cards are unique');
    ok(st.bids.every((b) => b === null) && st.trickNo === 0 && !st.spadesBroken && st.trick.length === 0, 'fresh bidding state has no bids, tricks or broken spades');
    ok((await backCount(1)) === 13 && (await backCount(2)) === 13 && (await backCount(3)) === 13, 'three opponents each show 13 card backs');
    ok(await page.locator('.sp-hand .sp-card:not([disabled])').count() === 0, 'hand cards are locked while bidding');
    ok((await txt('[data-sp-handno]')) === '1' && (await txt('[data-sp-score="0"]')) === '0' && (await txt('[data-sp-score="1"]')) === '0', 'HUD shows hand 1 and 0–0 scores');
    ok((await txt('[data-sp-bags]')) === '0–0' && (await txt('[data-sp-wins]')) === '0/0', 'HUD bags 0–0 and matches won 0/0');
    ok((await txt('[data-sp-broken-text]')) === 'Spades intact' && (await txt('[data-sp-bidflag]')) === 'Contract –', 'flags start with spades intact and no contract');
    ok((await msg()).includes('Your bid'), 'status prompts for your bid');
    ok(await bidBtn(0).count() === 1 && await bidBtn(13).count() === 1 && await page.locator('.sp-bidbtn').count() === 14, 'bid bar offers 14 choices from Nil to 13');
    ok((await bidBtn(0).textContent()) === 'Nil' && (await bidBtn(13).textContent()) === '13', 'bid buttons label Nil and 13');
    ok((await page.locator('[data-sp-target="500"]').getAttribute('aria-pressed')) === 'true', 'default match target is 500');
    ok((await page.locator('.sp-bubble[data-sp-bid-bubble="1"]').getAttribute('data-state')) === 'none' && (await txt('[data-sp-you]')).startsWith('Bid pending'), 'opponent bubble empty and your info line says bid pending');
  }
  let f = await fit();
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: bidding view fits above the fold (bottom ${f.bottom}) with no overflow`);
  await shot('initial');

  /* ============ B. target selector ============ */
  await page.locator('[data-sp-target="300"]').click();
  ok((await getState()).target === 300 && (await txt('[data-sp-target-note]')) === 'First to 300 wins', 'clicking 300 sets the match target and note');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.sp-bidbtn');
  ok((await getState()).target === 300 && (await page.locator('[data-sp-target="300"]').getAttribute('aria-pressed')) === 'true', 'chosen target survives a reload');
  await page.locator('[data-sp-target="500"]').click();
  ok((await getState()).target === 500, 'target can be set back to 500');

  /* ============ C. bidding with real clicks, AI completes, play begins ============ */
  await bidBtn(3).click();
  ok((await getState()).bids[0] === 3 && (await page.locator('.sp-bidbtn').count()) === 0 && (await page.locator('.sp-bidwait').count()) === 1, 'clicking 3 records your bid and swaps the buttons for a waiting note');
  await waitState('s.phase === "play"');
  {
    const s = await getState();
    ok(s.bids[0] === 3 && s.bids.slice(1).every((b) => Number.isInteger(b) && b >= 0 && b <= 13), 'AI seats complete the bidding with legal bids');
    ok(s.turn === 0 && s.trick.length === 0 && s.trickNo === 0 && s.tricks.every((t) => t === 0) && s.spadesBroken === false, 'play starts with you leading trick one');
    const c0 = s.bids[0] + Math.max(0, s.bids[1]), c1 = s.bids[2] + Math.max(0, s.bids[3]);
    ok((await txt('[data-sp-bidflag]')) === `Contract ${c0}–${c1}`, `contract flag shows team contracts (${c0}–${c1})`);
    const spades = s.hands[0].filter((c) => c[1] === 'S').length;
    const legal = await legalCards();
    ok(legal.length === (spades === 13 ? 13 : 13 - spades), 'on lead with spades intact only non-spades are legal');
    ok(!legal.some((c) => c[1] === 'S') || spades === 13, 'no spade is marked legal as a lead while spades are intact');
  }
  await page.waitForFunction(() => { const b = document.querySelector('[data-sp-bidbar]'); return b && b.classList.contains('is-off') && getComputedStyle(b).visibility === 'hidden'; }, null, { timeout: 2000 }).catch(() => {});
  ok(await page.locator('[data-sp-bidbar]').evaluate((b) => b.classList.contains('is-off') && b.getAttribute('aria-hidden') === 'true' && getComputedStyle(b).visibility === 'hidden'), 'bid bar hides once play begins');
  ok((await msg()).includes('Spades not broken') || (await msg()).includes('Your lead'), 'status explains the lead and the spade rule');
  await shot('play');

  /* ============ D. keyboard bidding ============ */
  const WEAK = ['2C', '3C', '4C', '5C', '6C', '2D', '3D', '4D', '5D', '2H', '3H', '4H', '5H'];
  await rig(mkBid({ h0: WEAK }));
  await page.keyboard.press('5');
  ok((await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-sp-bid-btn'))) === '5', 'digit key 5 moves focus to bid 5');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  ok((await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-sp-bid-btn'))) === '7', 'ArrowRight and ArrowDown step the bid cursor (5 → 7)');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  ok((await getState()).bids[0] === 6, 'ArrowLeft steps back and Enter confirms the bid of 6');
  await rig(mkBid({ h0: WEAK }));
  await page.keyboard.press('9');
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  ok((await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-sp-bid-btn'))) === '13', 'arrows reach bid 13 from 9');
  await page.keyboard.press('Enter');
  ok((await getState()).bids[0] === 13, 'Enter records a bid of 13');
  await rig(mkBid({ h0: WEAK }));
  await page.keyboard.press('0');
  ok((await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-sp-bid-btn'))) === '0', '0 selects Nil');
  await page.keyboard.press('Enter');
  ok((await getState()).bids[0] === 0, 'Enter records Nil');

  /* ============ E. AI bidding heuristic ============ */
  const WEST_STRONG = ['AS', 'KS', 'QS', 'JS', 'TS', '9S', '8S', 'AH', 'KH', 'QH', '7C', '8C', '9C'];
  const WEST_WEAK = ['2C', '3C', '4C', '2D', '3D', '4D', '5D', '2H', '3H', '4H', '5H', '6C', '7C'];
  function westCraft(west) {
    const rest = spare(west);
    return mkBid({ dealer: 0, handNo: 4, hands: [rest.slice(0, 13), west.slice(), rest.slice(13, 26), rest.slice(26, 39)] });
  }
  await rig(westCraft(WEST_STRONG));
  await waitState('s.bids[1] !== null');
  ok((await getState()).bids[1] === 8, 'AI West bids 8 from a strong spade hand with a void');
  ok((await txt('.sp-bubble[data-sp-bid-bubble="1"] b')) === '8' && (await page.locator('.sp-bubble[data-sp-bid-bubble="1"]').getAttribute('data-state')) === 'set', 'West bubble shows 8 in the set state');
  await waitState('s.bids[2] !== null && s.bids[3] !== null && s.turn === 0');
  ok((await page.locator('.sp-bidbtn').count()) === 14 && (await txt('[data-sp-you]')).startsWith('Bid pending'), 'after West, North and East bid it is your turn again');
  await rig(westCraft(WEST_STRONG));
  await waitState('s.bids[1] !== null');
  ok((await getState()).bids[1] === 8, 'AI bidding is deterministic for the same hand');
  await rig(westCraft(WEST_WEAK));
  await waitState('s.bids[1] !== null');
  ok((await getState()).bids[1] === 0 && (await txt('.sp-bubble[data-sp-bid-bubble="1"] b')) === 'Nil' && (await page.locator('.sp-bubble[data-sp-bid-bubble="1"]').getAttribute('data-state')) === 'nil', 'AI West bids Nil on a trickless hand and the bubble shows Nil');

  /* ============ F. following suit, void, spade leads, breaking spades ============ */
  await rig(mkPlay({
    bids: [2, 1, 2, 1], trickNo: 0, tricks: [0, 0, 0, 0], turn: 0, trick: [{ seat: 1, card: '5H' }, { seat: 2, card: '6H' }, { seat: 3, card: '7H' }],
    h0: ['2H', '3H', '4H', '8H', '2C', '3C', '4C', '5C', '6C', '2D', '3D', '4D', '5D'],
  }));
  ok(same(await legalCards(), ['2H', '3H', '4H', '8H']), 'follow suit: holding hearts, only hearts are legal');
  ok(await cardBtn('2C').isDisabled(), 'off-suit cards are disabled when able to follow');
  ok((await msg()).includes('Follow hearts'), 'status tells you to follow hearts');
  ok(await page.locator('.sp-hand .sp-card.is-legal').count() === 4, 'exactly the four hearts are marked legal');
  await rig(mkPlay({
    bids: [2, 1, 2, 1], trickNo: 1, tricks: [0, 1, 0, 0], turn: 0, trick: [{ seat: 1, card: '5H' }, { seat: 2, card: '6H' }, { seat: 3, card: '7H' }],
    h0: ['2C', '3C', '4C', '5C', '6C', '7C', '2D', '3D', '4D', '5D', '6D', '7D'],
  }));
  ok((await legalCards()).length === 12, 'void in the led suit: every card is legal');
  ok((await msg()).includes('void'), 'status notes you are void');
  await rig(mkPlay({
    bids: [2, 2, 2, 2], turn: 0, trick: [],
    h0: ['2S', '3S', '2C', '3C', '4C', '5C', '6C', '2D', '3D', '4D', '5D', '6D', '7D'],
  }));
  {
    const en = await legalCards();
    ok(en.length === 11 && !en.some((c) => c[1] === 'S'), 'spades intact: spade leads are disabled while other suits remain');
    ok(await cardBtn('2S').isDisabled() && await cardBtn('3S').isDisabled(), 'spade buttons are disabled as leads');
    ok((await msg()).includes('Spades not broken') && (await txt('[data-sp-broken-text]')) === 'Spades intact', 'status and flag explain spades are intact');
  }
  await rig(mkPlay({
    bids: [2, 2, 2, 2], turn: 0, trick: [],
    h0: ['2S', '3S', '4S', '5S', '6S', '7S', '8S', '9S', 'TS', 'JS', 'QS', 'KS', 'AS'],
  }));
  ok((await legalCards()).length === 13 && (await msg()).includes('Only spades left'), 'holding only spades allows a spade lead and says so');
  await cardBtn('2S').click();
  await page.waitForTimeout(30);
  {
    const s = await getState();
    ok(s.spadesBroken === true && s.trick.length === 1 && s.trick[0].card === '2S' && s.trick[0].seat === 0, 'leading a spade when holding only spades plays it and breaks spades');
    ok(s.turn === 1 && s.phase === 'play', 'turn moves to West after your lead');
    ok((await txt('[data-sp-broken-text]')) === 'Spades broken' && await page.locator('[data-sp-broken]').evaluate((n) => n.classList.contains('is-broken')), 'broken flag updates with text and state class');
  }
  // void in hearts: playing a spade breaks spades
  await rig(mkPlay({
    bids: [2, 2, 2, 2], trickNo: 1, tricks: [0, 1, 0, 0], turn: 0, trick: [{ seat: 1, card: '5H' }, { seat: 2, card: '6H' }, { seat: 3, card: '7H' }],
    h0: ['2S', '2C', '3C', '4C', '5C', '6C', '2D', '3D', '4D', '5D', '6D', '7D'],
  }));
  await cardBtn('2S').click();
  await page.waitForTimeout(40);
  ok((await getState()).spadesBroken === true && (await getState()).trick.some((p) => p.card === '2S'), 'ruffing with a spade when void marks spades broken');
  // AI opponents follow suit and play legally through a full trick
  await rig(mkPlay({
    bids: [2, 2, 2, 2], trickNo: 0, tricks: [0, 0, 0, 0], turn: 0, trick: [],
    h0: ['2C', '3C', '4C', '5C', '6C', '2D', '3D', '4D', '5D', '2H', '3H', '4H', '5H'],
  }));
  await cardBtn('2C').click();
  await waitState('s.trickNo >= 1', 9000);
  {
    const s = await getState();
    ok(s.trickNo === 1 && s.tricks.reduce((a, b) => a + b, 0) === 1, 'a full trick is played out, won and counted');
    const played = s.trick.length;
    ok(s.hands.every((h, i) => h.length === 12 - (s.trick.some((p) => p.seat === i) ? 1 : 0)), 'every seat has 12 cards after the first trick (less any card in the next trick)');
  }

  /* ============ G. trick resolution: trump beats, highest of led suit wins ============ */
  await rig(finalTrick({
    mine: '3C', opp: ['AS', '2H', 'KH'], bids: [3, 2, 3, 2], tricks: [2, 3, 2, 5], scores: [0, 0], bags: [0, 0], handNo: 9,
  }));
  await cardBtn('3C').click();
  await waitState('s.phase === "round" || s.phase === "over"', 9000);
  {
    const s = await getState();
    // pre tricks [2,3,2,4] = 11; West wins with AS → final tricks [2,4,2,5] = 13; Us contract 5 took 6 (+50+1 bag); Them contract 5 took 7 (+50+2 bags)
    ok(s.phase === 'round' && s.tricks.join() === '2,4,2,5', `trick winner takes the trick (tricks ${s.tricks.join(',')})`);
    ok(s.scores.join() === '51,52' && s.bags.join() === '1,2', `round scores add to the totals (scores ${s.scores.join(',')}, bags ${s.bags.join(',')})`);
    ok(await page.locator('.sp-summary').isVisible(), 'round summary panel appears after the final trick');
    ok((await txt('.sp-summary__title')) === 'Us +51, Them +52', 'summary headline shows both deltas');
    const us = (await teamLines(0)).join(' | '), them = (await teamLines(1)).join(' | ');
    ok(us.includes('Contract 5, took 6 (+1 bag)') && us.includes('+51'), 'Us line explains the made contract and the bag');
    ok(them.includes('Contract 5, took 7 (+2 bags)') && them.includes('+52'), 'Them line explains the made contract and the bags');
    ok((await txt('[data-sp-score="0"]')) === '51' && (await txt('[data-sp-score="1"]')) === '52', 'HUD shows the new scores');
  }
  await shot('round');
  await page.locator('[data-sp-fk="next"]').click();
  await page.waitForTimeout(60);
  {
    const s = await getState();
    ok(s.phase === 'bid' && s.handNo === 10 && s.dealer === 0 && s.scores.join() === '51,52' && s.bags.join() === '1,2', 'Next hand rotates the dealer, keeps scores and bags and deals a fresh bidding round');
    ok((await page.locator('.sp-summary').count()) === 0 && (await page.locator('.sp-bidwait').count()) === 1, 'summary closes and West is first to bid');
  }

  /* ============ H. scoring edge cases ============ */
  // 1) Nil made: +100 and partner contract scored separately
  await rig(finalTrick({
    mine: '4C', opp: ['5C', '6C', '7C'], bids: [0, 4, 3, 2], tricks: [0, 5, 4, 3], scores: [0, 0], bags: [0, 0], handNo: 1,
  }));
  await cardBtn('4C').click();
  await waitState('s.phase === "round" || s.phase === "over"', 9000);
  {
    const us = (await teamLines(0)).join(' | '), them = (await teamLines(1)).join(' | ');
    // Us: You nil made (0 tricks) +100; West contract 4 took 5 (+40, +1 bag) → +140. Them: contract 5 took 7 (+50, +2 bags) → +52? 7-5=2 → +52.
    ok(us.includes('You nil made, no tricks') && us.includes('+100'), 'made nil scores +100');
    ok(us.includes('Contract 4, took 5 (+1 bag)') && (await txt('.sp-summary__title')) === 'Us +141, Them +53', `nil and partner contract score separately (${await txt('.sp-summary__title')})`);
    ok(them.includes('+53') && (await getState()).bags.join() === '1,3', 'overtricks become bags for the other team');
  }
  // 2) Nil failed: -100, stray tricks do not help partner, each counts as +1 bag
  await rig(finalTrick({
    mine: '4C', opp: ['5C', '6C', '7C'], bids: [0, 4, 3, 2], tricks: [2, 2, 3, 5], scores: [0, 0], bags: [0, 0], handNo: 2,
  }));
  await cardBtn('4C').click();
  await waitState('s.phase === "round" || s.phase === "over"', 9000);
  {
    const us = (await teamLines(0)).join(' | ');
    // final tricks [2,2,3,6]: You nil failed 2 tricks → -100 +2 stray; West contract 4 took 2 (his own 2; your 2 do not count) → set -40; bags 2 → delta -138. Them contract 5 took 9 → +50 +4 bags = +54? wait 9-5=4 → +50+4=+54. Let's verify totals: Us -138, Them +54.
    ok(us.includes('You nil failed, 2 tricks') && us.includes('−100') && us.includes('2 tricks from nil count as bags') && us.includes('+2'), 'failed nil costs 100 and its tricks count as bags');
    ok(us.includes('Contract 4 set, took 2') && us.includes('−40'), 'partner contract is set and failed-nil tricks do not count toward it');
    ok((await getState()).scores.join() === '-138,54' && (await getState()).bags.join() === '2,4', `totals reflect failed nil and bags (${(await getState()).scores.join(',')} / ${(await getState()).bags.join(',')})`);
  }
  // 3) bag penalty at 10 bags
  await rig(finalTrick({
    mine: '8C', opp: ['9C', 'TC', 'JC'], bids: [3, 2, 3, 2], tricks: [4, 5, 3, 0], scores: [100, 50], bags: [8, 0], handNo: 3,
  }));
  await cardBtn('8C').click();
  await waitState('s.phase === "round" || s.phase === "over"', 9000);
  {
    const us = (await teamLines(0)).join(' | ');
    // final tricks [4,5,3,1]: Us contract 5 took 9 → +90 +4 bags; 8+4=12 → -100 penalty, 2 bags left → delta -10 → 90. Them contract 5 took 4 → set -50 → 0.
    ok(us.includes('Bags 8 + 4 = 12, penalty') && us.includes('−100'), 'ten bags trigger a 100-point penalty line');
    ok((await getState()).scores.join() === '54,0' && (await getState()).bags.join() === '2,0', `bag penalty applied and ten bags dropped (${(await getState()).scores.join(',')} / ${(await getState()).bags.join(',')})`);
  }
  // 4) set contract
  await rig(finalTrick({
    mine: '2D', opp: ['3D', '4D', '5D'], bids: [4, 2, 3, 2], tricks: [2, 3, 4, 3], scores: [200, 300], bags: [0, 0], handNo: 4,
  }));
  await cardBtn('2D').click();
  await waitState('s.phase === "round" || s.phase === "over"', 9000);
  {
    // final tricks [2,3,4,4]: Us contract 6 took 5 → set -60 → 140. Them contract 5 took 8 → +50+3 bags → 353.
    ok((await getState()).scores.join() === '140,353' && (await getState()).bags.join() === '0,3', 'set contract loses 10 per bid trick and the opponents score their made contract');
    ok((await teamLines(0)).join(' ').includes('Contract 6 set, took 5') && (await teamLines(0)).join(' ').includes('−60'), 'summary explains the set contract');
  }

  /* ============ I. match end: win, loss, both past target, stats, replay ============ */
  await rig(finalTrick({
    mine: '2D', opp: ['3D', '4D', '5D'], bids: [3, 2, 3, 2], tricks: [3, 3, 4, 2], scores: [490, 100], bags: [0, 0], handNo: 7,
  }), { played: 0, won: 0 });
  await cardBtn('2D').click();
  await page.waitForSelector('.sp-overlay .result');
  {
    // final tricks [3,3,4,3]: Us contract 5 took 6 → +50+1 bag → 541; Them contract 5 took 7 → +52 → 152
    ok((await txt('.result__title')) === 'You and West win the match.', 'reaching the target shows the match win overlay');
    ok((await txt('.result__text')).indexOf('reached 500 first: Us 541, Them 152') >= 0, 'overlay explains who reached the target and the scores');
    ok((await getState()).phase === 'over' && (await getState()).winner === 0, 'state moves to over with winner 0');
    const stats = await getStats();
    ok(stats.played === 1 && stats.won === 1, 'match win is recorded in stats (1 played, 1 won)');
    ok((await page.locator('.result__actions button').allTextContents()).join('|') === 'Play again', 'overlay offers Play again');
  }
  await shot('win');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(80);
  {
    const s = await getState();
    ok(s.phase === 'bid' && s.handNo === 1 && s.scores.join() === '0,0' && s.bags.join() === '0,0', 'Play again starts a fresh match');
    ok((await txt('[data-sp-wins]')) === '1/1', 'HUD keeps the saved match record after replay');
  }
  // loss
  await rig(finalTrick({
    mine: '2D', opp: ['3D', '4D', '5D'], bids: [2, 2, 3, 2], tricks: [2, 1, 3, 6], scores: [100, 480], bags: [0, 0], handNo: 5,
  }), { played: 1, won: 1 });
  await cardBtn('2D').click();
  await page.waitForSelector('.sp-overlay .result');
  {
    // final tricks [2,1,3,7]? wait opp cards 3D,4D,5D and mine 2D → East (seat3) wins with 5D → tricks [2,1,3,7]: Us contract 4 took 3 → -40 → 60; Them contract 5 took 10 → +50+5 bags → 535
    const s = await getState();
    ok(s.winner === 1 && s.scores.join() === '60,535', `opponents reaching the target first ends the match (${s.scores.join(',')})`);
    ok((await txt('.result__title')) === 'North and East win the match.', 'overlay says North and East win the match');
    const stats = await getStats();
    ok(stats.played === 2 && stats.won === 1, 'loss increments played but not won');
  }
  // both teams pass the target: higher score wins
  await rig(finalTrick({
    mine: '2D', opp: ['3D', '4D', '5D'], bids: [1, 1, 1, 1], tricks: [3, 4, 2, 3], scores: [495, 490], bags: [0, 0], handNo: 6,
  }), { played: 0, won: 0 });
  await cardBtn('2D').click();
  await page.waitForSelector('.sp-overlay .result');
  {
    const s = await getState();
    // final tricks [3,4,2,4]: Us contract 2 took 7 → 20+5=25 → 520; Them contract 2 took 6 → 20+4=24 → 514
    ok(s.winner === 0 && s.scores.join() === '520,514', `both teams past 500: the higher score wins (${s.scores.join(',')})`);
    ok((await txt('.result__text')).indexOf('Both teams passed 500, so the higher score takes it: Us 520, Them 514.') === 0, 'overlay explains the both-passed tiebreak');
  }
  // reloading an over state does not double-count stats
  await rig(finalTrick({
    mine: '2D', opp: ['3D', '4D', '5D'], bids: [3, 2, 3, 2], tricks: [3, 3, 4, 2], scores: [490, 100], bags: [0, 0], handNo: 7,
  }), { played: 5, won: 2 });
  await cardBtn('2D').click();
  await page.waitForSelector('.sp-overlay .result');
  const sAfter = await getStats();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.sp-overlay .result');
  const sReload = await getStats();
  ok(sAfter.played === 6 && sAfter.won === 3 && sReload.played === 6 && sReload.won === 3, 'reloading a finished match keeps stats unchanged');
  ok((await txt('.result__title')) === 'You and West win the match.', 'finished match reopens the result overlay after reload');

  /* ============ J. persistence, keyboard cards, corrupt state ============ */
  const MID = mkPlay({
    bids: [2, 1, 2, 1], trickNo: 2, tricks: [1, 1, 0, 0], turn: 0, trick: [{ seat: 1, card: '5H' }, { seat: 2, card: '6H' }, { seat: 3, card: '7H' }],
    h0: ['2H', '8H', '2C', '3C', '4C', '5C', '6C', '2D', '3D', '4D', '5D'],
  });
  await rig(MID, { played: 0, won: 0 });
  ok(same(await handCards(), MID.hands[0].slice().sort()), 'crafted hand renders exactly its cards');
  ok(same(await legalCards(), ['2H', '8H']) && await cardBtn('2C').isDisabled(), 'crafted trick enforces following hearts');
  // keyboard: focus a legal card, arrow moves among legal cards, Enter plays it
  await cardBtn('2H').focus();
  await page.keyboard.press('ArrowRight');
  const focused = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-sp-card'));
  ok(['2H', '8H'].includes(focused), 'arrow keys keep focus on a legal card');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(60);
  ok((await getState()).trick.length >= 1 && (await getState()).hands[0].length <= 10, 'Enter on a focused legal card plays it');
  await waitState('s.phase === "play" && s.turn === 0 && s.trickNo >= 2', 9000);
  const before = await getState();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.sp-hand .sp-card');
  const after = await getState();
  ok(after.hands[0].join() === before.hands[0].join() && after.trickNo === before.trickNo && after.tricks.join() === before.tricks.join(), 'mid-hand position survives a reload');
  await rig('{"v":1,"phase":"bogus"}', { played: 2, won: 1 });
  {
    const s = await getState();
    ok(s.phase === 'bid' && s.handNo === 1 && s.hands.every((h) => h.length === 13) && s.bids.every((b) => b === null), 'corrupt saved state falls back to a fresh deal');
    ok((await txt('[data-sp-wins]')) === '1/2', 'saved match stats still load after a corrupt save');
  }

  /* ============ K. dark theme and mobile layout ============ */
  await rig(mkPlay({
    bids: [2, 2, 2, 2], trickNo: 1, tricks: [0, 1, 0, 0], turn: 0, trick: [{ seat: 1, card: '5H' }, { seat: 2, card: '6H' }, { seat: 3, card: '7H' }],
    h0: ['2H', '8H', '2C', '3C', '4C', '5C', '6C', '2D', '3D', '4D', '5D', '6D'],
  }), { played: 0, won: 0 });
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(180);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme activates');
  await shot('dark');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(180);
  f = await fit();
  ok(f.sw <= f.iw, '390x844: no horizontal overflow');
  ok(f.bottom <= 844, `390x844: play view fits in the first screen (bottom ${f.bottom})`);
  ok(f.cw >= 30 && f.ch >= 44, `mobile hand cards are ${f.cw}x${f.ch}px targets`);
  await shot('mobile');
  // tap a legal heart on mobile
  await cardBtn('8H').click();
  await page.waitForTimeout(40);
  ok((await getState()).trick.some((p) => p.card === '8H' && p.seat === 0), 'tapping a card on mobile plays it');
  await waitState('s.phase === "play" && s.turn === 0', 9000);
  f = await fit();
  ok(f.bottom <= 844 && f.sw <= f.iw, `mobile game still fits after the trick (bottom ${f.bottom})`);
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);
  ok(await page.evaluate(() => !document.documentElement.classList.contains('dark')), 'theme toggles back to light');
}
