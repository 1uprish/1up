// Per-game test module for Video Poker. Runs inside the WIP harness and inside `npm run test`.
// Rigged deals go through the same persisted state the game reads:
// localStorage "1up:v1:video-poker:state" = { credits, bet, seed, rig: [full 52-card deck in draw order] }.
const KEY = '1up:v1:video-poker:state';
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
const SUITS = ['S', 'H', 'D', 'C'];
const DECK52 = [];
for (const r of RANKS) for (const s of SUITS) DECK52.push(r + s);
// Put the scripted cards first, then every unused card from a standard deck: a full 52-card permutation.
const rigDeck = (script) => {
  const out = script.slice();
  for (const c of DECK52) if (!out.includes(c)) out.push(c);
  if (out.length !== 52) throw new Error('rig script must contain unique cards: ' + script.join(' '));
  return out;
};

export default async function ({ page, ok, shot }) {
  const txt = async (sel) => ((await page.locator(sel).first().textContent()) || '').trim();
  const numOf = (s) => Number(String(s).replace(/[^0-9.\-−]/g, '').replace('−', '-'));
  const hud = async () => ({
    credits: numOf(await txt('[data-credits]')),
    bet: numOf(await txt('[data-bet]')),
    played: numOf(await txt('[data-played]')),
    best: numOf(await txt('[data-best]')),
  });
  const root = page.locator('[data-game="video-poker"]');
  const phase = () => root.getAttribute('data-phase');
  const st = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
  const slot = (i) => page.locator(`[data-slot="${i}"]`);
  const plate = async (i) => ((await slot(i).locator('.vp-plate').textContent()) || '').trim();
  const held = async (i) => (await slot(i).getAttribute('aria-pressed')) === 'true';
  const winRow = () => page.evaluate(() => { const r = document.querySelector('.vp-pt tr.is-win'); return r ? r.dataset.row : null; });
  const winSlots = () => page.locator('.vp-slot.is-win').evaluateAll((els) => els.map((e) => +e.dataset.slot));
  const winPay = async () => ((await page.locator('.vp-pt tr.is-win td.is-bet').textContent()) || '').trim();
  const betColumn = () => page.locator('.vp-pt .is-bet').evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute('data-col')))].join(',') + ':' + els.length);
  const rig = async (state) => {
    await page.evaluate(({ k, state }) => localStorage.setItem(k, JSON.stringify(state)), { k: KEY, state });
    await page.reload({ waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => window.scrollTo(0, 0));
  };
  const rigPlay = (script, extra = {}) => rig({ credits: 200, bet: 1, stats: { played: 0, best: 0 }, seed: 11, rig: rigDeck(script), ...extra });
  const deal = page.locator('[data-deal]');
  const betOne = page.locator('[data-bet-one]');
  const betMax = page.locator('[data-bet-max]');
  const snap = async (name) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(50);
    await shot(name);
  };
  const blur = () => page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  const layout = async () => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(40);
    return page.evaluate(() => {
      const box = (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { top: Math.round(r.top + window.scrollY), bottom: Math.round(r.top + window.scrollY + r.height), left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width), height: Math.round(r.height) }; };
      return {
        overflow: document.documentElement.scrollWidth <= window.innerWidth,
        vh: window.innerHeight,
        game: box('[data-game="video-poker"]'),
        cards: box('.vp-cards'),
        table: box('.vp-ptbox'),
        msg: box('.vp-msg'),
      };
    });
  };

  /* ---------- A. fresh start: paytable + empty table ---------- */
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => window.scrollTo(0, 0));

  ok((await page.locator('[data-game="video-poker"]').count()) === 1, 'root renders once');
  let h = await hud();
  ok(h.credits === 200 && h.bet === 1 && h.played === 0 && h.best === 0, `fresh machine: 200 credits, bet 1, stats 0 (${JSON.stringify(h)})`);
  ok((await phase()) === 'bet' && (await deal.isEnabled()), 'starts ready to deal');
  ok((await txt('[data-deal]')) === 'Deal' && (await betOne.isEnabled()) && (await betMax.isEnabled()), 'Deal, Bet One and Bet Max enabled with no hand in play');
  ok((await page.locator('.vp-slot').count()) === 5 && (await page.locator('.vp-slot:disabled').count()) === 5, 'five card slots, disabled before the deal');
  ok((await page.locator('.vp-slot .vp-card--ghost').count()) === 5 && (await plate(0)) === '', 'empty slots show ghost cards and no hold plate');
  ok((await winRow()) === null, 'no winning row before the first hand');

  const pt = await page.evaluate(() => {
    const out = {};
    document.querySelectorAll('.vp-pt tbody tr').forEach((tr) => {
      out[tr.dataset.row] = [...tr.querySelectorAll('td')].map((td) => Number(td.textContent.replace(/,/g, '')));
    });
    return out;
  });
  const PT = {
    royal: [250, 500, 750, 1000, 4000],
    sf: [50, 100, 150, 200, 250],
    quads: [25, 50, 75, 100, 125],
    full: [9, 18, 27, 36, 45],
    flush: [6, 12, 18, 24, 30],
    straight: [4, 8, 12, 16, 20],
    trips: [3, 6, 9, 12, 15],
    twopair: [2, 4, 6, 8, 10],
    highpair: [1, 2, 3, 4, 5],
  };
  ok(JSON.stringify(pt) === JSON.stringify(PT), 'paytable is 9/6 Jacks or Better with the royal at 4,000 on 5 credits');
  ok((await betColumn()) === '1:10', 'bet column 1 highlighted (header + 9 rows)');
  await snap('initial');

  /* ---------- B. bet controls ---------- */
  await betOne.click();
  ok((await hud()).bet === 2 && (await betColumn()) === '2:10', 'Bet One → 2, paytable column 2 highlighted');
  await betOne.click(); await betOne.click(); await betOne.click();
  ok((await hud()).bet === 5 && (await betColumn()) === '5:10', 'Bet One → 5, column 5 highlighted');
  await betOne.click();
  ok((await hud()).bet === 1, 'Bet One wraps from 5 back to 1');
  await betOne.click(); await betOne.click();
  await page.reload({ waitUntil: 'networkidle' });
  h = await hud();
  ok(h.bet === 3 && h.credits === 200 && (await betColumn()) === '3:10', 'selected bet (3) persists across reload');
  await page.locator('[data-reset]').click();
  h = await hud();
  ok(h.bet === 1 && h.credits === 200 && h.played === 0 && h.best === 0, 'Reset restores 200 credits, bet 1 and zero stats');

  /* ---------- C. deal → hold → draw with a pair of jacks ---------- */
  await rigPlay(['JS', 'JD', '5C', '9H', '2S', 'KD', '4H', '7C', '8D']);
  await deal.click();
  h = await hud();
  let s = await st();
  ok((await phase()) === 'draw' && h.credits === 199, 'deal costs the 1-credit bet (credits 199)');
  ok(s.hand.join(' ') === 'JS JD 5C 9H 2S' && s.left.length === 47 && s.left[0] === 'KD', 'rigged deck dealt in order; 47 cards left');
  ok(s.rig === null && new Set(s.hand.concat(s.left)).size === 52, 'rig consumed after the deal; 52 unique cards in hand + stock');
  ok((await page.locator('.vp-slot:enabled').count()) === 5 && (await txt('[data-deal]')) === 'Draw', 'slots enabled and Deal becomes Draw');
  ok((await betOne.isDisabled()) && (await betMax.isDisabled()), 'bet buttons locked during the draw');
  ok((await plate(0)) === 'Hold' && (await held(0)) === false, 'every slot rests as Hold / not pressed');
  ok((await slot(0).getAttribute('aria-label')) === 'Jack of spades, not held. Press to hold.', `slot has an accessible name ("${await slot(0).getAttribute('aria-label')}")`);
  await slot(0).click();
  ok((await plate(0)) === 'Held' && (await held(0)) === true && (await slot(0).evaluate((e) => e.classList.contains('is-held'))), 'clicking a card holds it (plate reads Held, aria-pressed true)');
  await slot(1).click();
  ok((await plate(1)) === 'Held' && (await plate(2)) === 'Hold', 'second jack held, others still Hold');
  ok((await txt('[data-msg]')) === 'Holding 2 cards. Press Draw.', 'message counts held cards');
  await page.keyboard.press('3');
  ok((await held(2)) === true && (await txt('[data-msg]')) === 'Holding 3 cards. Press Draw.', 'key 3 holds the third card');
  await page.keyboard.press('3');
  ok((await held(2)) === false && (await txt('[data-msg]')) === 'Holding 2 cards. Press Draw.', 'key 3 again releases it');
  await snap('draw');
  await deal.click();
  s = await st();
  h = await hud();
  ok((await phase()) === 'bet' && s.hand.join(' ') === 'JS JD KD 4H 7C', 'Draw replaces only the three unheld cards, in slot order');
  ok(s.last.key === 'highpair' && s.last.payout === 1 && h.credits === 200, 'pair of jacks pays 1 credit (199 + 1 = 200)');
  ok(h.played === 1 && h.best === 1, 'stats: 1 hand played, best win 1');
  ok((await txt('[data-msg]')) === 'Jacks or Better pays 1 credit.', 'message reports hand and payout');
  ok((await winRow()) === 'highpair' && (await winPay()) === '1', 'paytable highlights the Jacks or Better row and its 1-credit cell');
  ok(JSON.stringify(await winSlots()) === '[0,1]', 'only the two jacks are marked as winning cards');
  ok((await plate(0)) === 'Win' && (await plate(2)) === '' && (await slot(0).getAttribute('aria-label')) === 'Jack of spades, winning card.', 'winning plates read Win, losers go blank');
  ok((await deal.textContent()) === 'Deal' && (await page.locator('.vp-slot:disabled').count()) === 5, 'after the draw: slots lock and the button reads Deal again');
  ok((await root.getAttribute('data-last')) === 'highpair' && (await root.getAttribute('data-payout')) === '1', 'result exposed on the root data attributes');
  await snap('result');

  await page.reload({ waitUntil: 'networkidle' });
  h = await hud();
  ok(h.credits === 200 && h.played === 1 && h.best === 1 && (await phase()) === 'bet', 'credits and stats persist across reload');
  ok((await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:video-poker:state')).hand.join(' '))) === 'JS JD KD 4H 7C', 'finished hand persists across reload');
  ok((await winRow()) === 'highpair' && (await winSlots()).join(',') === '0,1', 'winning row and cards are restored after reload');
  await betOne.click();
  ok((await hud()).bet === 2 && (await betColumn()) === '2:10' && (await txt('[data-msg]')) === 'Choose your bet, then deal.', 'changing the bet moves the highlighted column and returns to the ready prompt');

  /* ---------- D. mid-draw reload restores held cards and stock ---------- */
  await rigPlay(['JS', 'JD', '5C', '9H', '2S', 'KD', '4H', '7C']);
  await deal.click();
  await slot(0).click();
  await slot(1).click();
  await page.reload({ waitUntil: 'networkidle' });
  s = await st();
  ok((await phase()) === 'draw' && s.hand.join(' ') === 'JS JD 5C 9H 2S' && (await held(0)) && (await held(1)) && !(await held(2)), 'reload during the draw keeps the hand and both holds');
  ok((await plate(0)) === 'Held' && (await plate(2)) === 'Hold' && (await hud()).credits === 199, 'hold plates and debited credits restored mid-hand');
  await deal.click();
  s = await st();
  ok(s.hand.join(' ') === 'JS JD KD 4H 7C' && s.last.key === 'highpair' && (await hud()).credits === 200, 'draw after reload completes with the persisted stock');
  await snap('result-drawn');

  /* ---------- E. every hand category through rigged deals (all five held) ---------- */
  const CASES = [
    { cards: ['AS', 'KS', 'QS', 'JS', 'TS'], key: 'royal', pay: 250, wins: [0, 1, 2, 3, 4], name: 'Royal Flush' },
    { cards: ['AS', '2S', '3S', '4S', '5S'], key: 'sf', pay: 50, wins: [0, 1, 2, 3, 4], name: 'Straight Flush' },
    { cards: ['KS', 'QS', 'JS', 'TS', '9S'], key: 'sf', pay: 50, wins: [0, 1, 2, 3, 4], name: 'Straight Flush' },
    { cards: ['7S', '7H', '7D', '7C', 'KS'], key: 'quads', pay: 25, wins: [0, 1, 2, 3], name: 'Four of a Kind' },
    { cards: ['AS', 'AH', 'AD', 'AC', '2S'], key: 'quads', pay: 25, wins: [0, 1, 2, 3], name: 'Four of a Kind' },
    { cards: ['QS', 'QH', 'QD', '4C', '4S'], key: 'full', pay: 9, wins: [0, 1, 2, 3, 4], name: 'Full House' },
    { cards: ['2S', '2H', '2D', 'KS', 'KH'], key: 'full', pay: 9, wins: [0, 1, 2, 3, 4], name: 'Full House' },
    { cards: ['KS', 'TS', '7S', '4S', '2S'], key: 'flush', pay: 6, wins: [0, 1, 2, 3, 4], name: 'Flush' },
    { cards: ['AS', '2S', '3S', '4S', '6S'], key: 'flush', pay: 6, wins: [0, 1, 2, 3, 4], name: 'Flush' },
    { cards: ['8S', '9H', 'TD', 'JC', 'QS'], key: 'straight', pay: 4, wins: [0, 1, 2, 3, 4], name: 'Straight' },
    { cards: ['AS', '2H', '3D', '4C', '5S'], key: 'straight', pay: 4, wins: [0, 1, 2, 3, 4], name: 'Straight' },
    { cards: ['TS', 'JH', 'QD', 'KC', 'AS'], key: 'straight', pay: 4, wins: [0, 1, 2, 3, 4], name: 'Straight' },
    { cards: ['9S', '9H', '9D', 'AC', '3S'], key: 'trips', pay: 3, wins: [0, 1, 2], name: 'Three of a Kind' },
    { cards: ['JS', 'JH', '5D', '5C', 'KC'], key: 'twopair', pay: 2, wins: [0, 1, 2, 3], name: 'Two Pair' },
    { cards: ['2S', '2H', '3D', '3C', '4S'], key: 'twopair', pay: 2, wins: [0, 1, 2, 3], name: 'Two Pair' },
    { cards: ['QS', 'QH', '8D', '6C', '2S'], key: 'highpair', pay: 1, wins: [0, 1], name: 'Jacks or Better' },
    { cards: ['JD', 'JC', '3S', '4H', '5D'], key: 'highpair', pay: 1, wins: [0, 1], name: 'Jacks or Better' },
    { cards: ['AD', 'AH', 'KD', 'QC', 'JS'], key: 'highpair', pay: 1, wins: [0, 1], name: 'Jacks or Better' },
    { cards: ['TS', 'TH', '5C', '9H', '2S'], key: 'none', pay: 0, wins: [], name: 'No winning hand' },
    { cards: ['QH', 'JS', '8D', '6C', '2S'], key: 'none', pay: 0, wins: [], name: 'No winning hand' },
    { cards: ['AS', 'KH', 'QD', 'JC', '9S'], key: 'none', pay: 0, wins: [], name: 'No winning hand' },
    { cards: ['QS', 'KH', 'AD', '2C', '3S'], key: 'none', pay: 0, wins: [], name: 'No winning hand' },
    { cards: ['2H', '3H', '4H', '5H', '7C'], key: 'none', pay: 0, wins: [], name: 'No winning hand' },
  ];
  let casePass = 0;
  for (const c of CASES) {
    const label = `${c.cards.join(' ')} → ${c.key} (${c.pay})`;
    await rigPlay(c.cards);
    await deal.click();
    for (let i = 0; i < 5; i++) await slot(i).click();
    if (c.cards[0] === 'AS' && c.key === 'royal') {
      ok((await txt('[data-msg]')) === 'All 5 cards held. Press Draw.' && (await page.locator('.vp-slot.is-held').count()) === 5, 'holding all five cards is allowed and announced');
    }
    await deal.click();
    s = await st();
    h = await hud();
    const good =
      s.last.key === c.key &&
      s.last.name === c.name &&
      s.last.payout === c.pay &&
      h.credits === 199 + c.pay &&
      h.best === Math.max(0, c.pay) &&
      h.played === 1 &&
      JSON.stringify(s.last.wins) === JSON.stringify(c.wins) &&
      (await winRow()) === (c.key === 'none' ? null : c.key) &&
      (await winSlots()).join(',') === c.wins.join(',') &&
      (await txt('[data-msg]')) === (c.pay > 0 ? `${c.name} pays ${c.pay.toLocaleString('en-US')} credit${c.pay === 1 ? '' : 's'}.` : 'No winning hand. No payout.') &&
      (c.key === 'none' || (await winPay()) === c.pay.toLocaleString('en-US') && s.hand.join(' ') === c.cards.join(' '));
    if (good) casePass++;
    else ok(false, `evaluator case ${label} (got ${s.last.key}/${s.last.payout}, wins ${s.last.wins}, credits ${h.credits})`);
  }
  ok(casePass === CASES.length, `all ${CASES.length} rigged hand-evaluation cases pass through the real Deal/Hold/Draw UI`);

  /* ---------- F. keyboard holds + Enter draw, partial replacement ---------- */
  await rigPlay(['AS', 'KH', '7S', '4S', '2S', '3S', 'QH', 'QD'], { bet: 2 });
  await deal.click();
  h = await hud();
  ok(h.credits === 198 && h.bet === 2, 'bet 2 is debited on deal (credits 198)');
  for (const k of ['1', '3', '4', '5']) await page.keyboard.press(k);
  ok((await held(0)) && !(await held(1)) && (await held(2)) && (await held(3)) && (await held(4)), 'keys 1 3 4 5 hold four spades and leave the king of hearts out');
  await blur();
  await page.keyboard.press('Enter');
  s = await st();
  h = await hud();
  ok((await phase()) === 'bet' && s.hand.join(' ') === 'AS 3S 7S 4S 2S', 'Enter draws: only slot 2 is replaced, with the next stock card (3S)');
  ok(s.last.key === 'flush' && s.last.payout === 12 && h.credits === 210 && h.best === 12, 'flush pays 6 × 2 = 12 credits (198 + 12 = 210)');
  ok((await winPay()) === '12' && (await winSlots()).join(',') === '0,1,2,3,4', 'winning row shows 12 in the bet-2 column; all five cards marked');
  ok((await slot(1).getAttribute('aria-label')) === '3 of spades, winning card.', 'replaced card is the 3 of spades and is marked winning');

  /* ---------- G. draw with no cards held replaces all five ---------- */
  await rigPlay(['2S', '3H', '4D', '5C', '7S', '8S', '9H', 'TD', 'JC', 'QS']);
  await deal.click();
  await page.keyboard.press('1'); await page.keyboard.press('1');
  ok((await txt('[data-msg]')) === 'No cards held. Draw replaces all.', 'releasing a hold back to zero shows the no-holds message');
  await deal.click();
  s = await st();
  ok(s.hand.join(' ') === '8S 9H TD JC QS' && s.last.key === 'straight' && s.last.payout === 4 && (await hud()).credits === 203, 'no holds draws five new cards in order: 8-9-10-J-Q straight pays 4');

  /* ---------- H. payout maths at 3, 4 and 5 credits; Bet Max ---------- */
  await rigPlay(['JS', 'JH', '5D', '5C', 'KC'], { bet: 3 });
  ok((await betColumn()) === '3:10', 'rigged bet 3 highlights column 3');
  await deal.click();
  for (let i = 0; i < 5; i++) await slot(i).click();
  await deal.click();
  h = await hud();
  ok(h.credits === 203 && h.best === 6 && (await winPay()) === '6', 'two pair at 3 credits pays 6 (200 − 3 + 6 = 203)');
  await betOne.click();
  ok((await hud()).bet === 4 && (await betColumn()) === '4:10', 'Bet One moves to 4 credits after the hand');

  await rigPlay(['AS', 'KS', 'QS', 'JS', 'TS'], { bet: 4 });
  await deal.click();
  for (let i = 0; i < 5; i++) await slot(i).click();
  await deal.click();
  h = await hud();
  ok(h.credits === 1196 && h.best === 1000 && (await winPay()) === '1,000', 'royal at 4 credits pays 250 × 4 = 1,000, not 800 per credit (200 − 4 + 1000 = 1196)');

  await rigPlay(['AS', 'KS', 'QS', 'JS', 'TS'], { bet: 1 });
  await betMax.click();
  h = await hud();
  s = await st();
  ok((await phase()) === 'draw' && h.bet === 5 && h.credits === 195 && s.hand.join(' ') === 'AS KS QS JS TS', 'Bet Max sets 5 credits and deals at once (credits 195)');
  ok((await betColumn()) === '5:10', 'max bet highlights column 5 with the 4,000 royal cell');
  await page.keyboard.press('1'); await page.keyboard.press('2'); await page.keyboard.press('3'); await page.keyboard.press('4'); await page.keyboard.press('5');
  await snap('draw-max');
  await deal.click();
  h = await hud();
  ok(h.credits === 4195 && h.best === 4000, 'five-credit royal pays 4,000 credits (195 + 4,000 = 4,195)');
  ok((await winPay()) === '4,000' && (await txt('[data-msg]')) === 'Royal Flush pays 4,000 credits.', 'royal pays 800 per credit at max bet and the message shows 4,000');
  await snap('royal');

  /* ---------- I. short bankroll: Bet Max / Bet One adapt ---------- */
  await rig({ credits: 3, bet: 1, stats: { played: 0, best: 0 }, seed: 11, rig: rigDeck(['JS', 'JH', '5D', '5C', 'KC']) });
  await betOne.click();
  ok((await hud()).bet === 2, 'with 3 credits, Bet One → 2');
  await betOne.click();
  ok((await hud()).bet === 3, 'with 3 credits, Bet One → 3 (the affordable maximum)');
  await betOne.click();
  ok((await hud()).bet === 1, 'with 3 credits, Bet One wraps 3 → 1');
  await betMax.click();
  h = await hud();
  ok((await phase()) === 'draw' && h.bet === 3 && h.credits === 0, 'Bet Max with 3 credits bets all 3 and deals (credits 0)');
  for (let i = 0; i < 5; i++) await slot(i).click();
  await page.locator('[data-deal]').click();
  h = await hud();
  ok((await page.locator('.result').count()) === 0 && h.credits === 6 && h.best === 6, 'all-in two pair pays 6 and avoids the broke overlay (credits 6)');

  /* ---------- J. broke overlay and reset ---------- */
  await rig({ credits: 2, bet: 2, stats: { played: 4, best: 10 }, seed: 11, rig: rigDeck(['TS', 'TH', '5C', '9H', '2S']) });
  await deal.click();
  ok((await hud()).credits === 0 && (await page.locator('.result').count()) === 0, 'credits reach 0 on the deal; overlay waits for the draw');
  for (let i = 0; i < 5; i++) await slot(i).click();
  await deal.click();
  ok((await page.locator('.result__title').isVisible()) && (await txt('.result__title')) === 'Credits spent.', 'losing the last credits opens the result overlay');
  ok((await txt('.result__kicker')) === 'Out of credits', 'overlay kicker reads Out of credits');
  ok((await deal.isDisabled()) && (await betOne.isDisabled()) && (await page.locator('.result__stats').textContent()).includes('10'), 'machine locked behind the overlay with stats shown');
  await snap('broke');
  await page.locator('.result .btn--primary').click();
  h = await hud();
  s = await st();
  ok((await page.locator('.result').count()) === 0 && h.credits === 200 && h.bet === 1 && h.played === 0 && h.best === 0, 'overlay reset restores 200 credits, bet 1 and clears stats');
  ok((await phase()) === 'bet' && s.hand.length === 0 && (await winRow()) === null && (await deal.isEnabled()), 'reset clears the table and re-enables Deal');

  /* ---------- K. keyboard focus interplay ---------- */
  await rigPlay(['JS', 'JD', '5C', '9H', '2S', 'KD', '4H', '7C']);
  await betOne.focus();
  await page.keyboard.press('Enter');
  ok((await hud()).bet === 2 && (await phase()) === 'bet', 'Enter on a focused Bet One button presses that button, not Deal');
  await deal.click();
  await slot(0).focus();
  await page.keyboard.press('Space');
  ok((await held(0)) === true && (await phase()) === 'draw', 'Space on a focused card toggles its hold');
  await slot(1).focus();
  await page.keyboard.press('Space');
  ok((await held(1)) === true, 'Space holds the second card too');
  await slot(0).focus();
  await page.keyboard.press('Enter');
  s = await st();
  ok((await phase()) === 'bet' && s.hand.join(' ') === 'JS JD KD 4H 7C' && (await hud()).credits === 200, 'Enter on a focused card draws (it does not toggle that card); pair of jacks pays 2 on the 2-credit bet');

  /* ---------- L. deterministic shuffle from the persisted seed ---------- */
  await rig({ credits: 200, bet: 1, seed: 987654 });
  await deal.click();
  const d1 = await st();
  ok(d1.hand.length === 5 && d1.left.length === 47 && new Set(d1.hand.concat(d1.left)).size === 52, 'seeded deal uses a full 52-card deck (5 in hand, 47 in stock)');
  ok(d1.rig === null && d1.seed !== 987654, 'seed advances after the shuffle');
  const left1 = d1.left.slice(0, 6).join(' ');
  await rig({ credits: 200, bet: 1, seed: 987654 });
  await deal.click();
  const d2 = await st();
  ok(d2.hand.join(' ') === d1.hand.join(' ') && d2.seed === d1.seed && d2.left.slice(0, 6).join(' ') === left1, 'same persisted seed reproduces the same hand, stock and next seed');

  /* ---------- M2. mid-width layouts: 800px two columns, 700px stacked ---------- */
  await page.setViewportSize({ width: 800, height: 900 });
  await rigPlay(['AS', 'KH', '7S', '4S', '2S', '3S'], { bet: 2 });
  await deal.click();
  const mid = await page.evaluate(() => {
    const c = document.querySelector('.vp-cards').getBoundingClientRect();
    const b = document.querySelector('.vp-ptbox').getBoundingClientRect();
    return { overflow: document.documentElement.scrollWidth <= window.innerWidth, cardsRight: Math.round(c.right), boxLeft: Math.round(b.left), boxTop: Math.round(b.top), cardsBottom: Math.round(c.bottom) };
  });
  ok(mid.overflow && mid.cardsRight <= mid.boxLeft && mid.boxTop < mid.cardsBottom, `800px viewport keeps two columns without overflow (cards right ${mid.cardsRight} ≤ paytable left ${mid.boxLeft})`);
  await page.setViewportSize({ width: 700, height: 900 });
  const narrow = await page.evaluate(() => {
    const c = document.querySelector('.vp-cards').getBoundingClientRect();
    const b = document.querySelector('.vp-ptbox').getBoundingClientRect();
    return { overflow: document.documentElement.scrollWidth <= window.innerWidth, cardsBottom: Math.round(c.bottom), boxTop: Math.round(b.top) };
  });
  ok(narrow.overflow && narrow.boxTop > narrow.cardsBottom, '700px viewport stacks the paytable under the cards without overflow');

  /* ---------- M. mobile 390×844 ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await rig({ credits: 200, bet: 1, seed: 11 });
  let L = await layout();
  ok(L.overflow && L.game.bottom <= L.vh, `mobile ready screen fits above the fold (game bottom ${L.game.bottom} ≤ ${L.vh})`);
  ok(L.table.bottom <= L.vh, `mobile paytable is visible without scrolling (bottom ${L.table.bottom})`);
  await snap('mobile-bet');
  await rigPlay(['AS', 'KH', '7S', '4S', '2S', '3S', 'QH', 'QD']);
  await deal.click();
  for (const k of ['1', '3', '4', '5']) await page.keyboard.press(k);
  L = await layout();
  const cardBox = await slot(0).locator('.vp-card').boundingBox();
  const slotBox = await slot(0).boundingBox();
  const dealBox = await page.locator('[data-deal]').boundingBox();
  ok(cardBox.width >= 44 && cardBox.width <= 56, `mobile card width ${Math.round(cardBox.width)}px is within 44–56px`);
  ok(slotBox.width >= 44 && slotBox.height >= 44 && dealBox.height >= 44, `mobile tap targets: slot ${Math.round(slotBox.width)}×${Math.round(slotBox.height)}, Draw ${Math.round(dealBox.height)} tall`);
  ok(L.overflow && L.game.bottom <= L.vh && L.table.bottom <= L.vh, `mobile draw screen fits above the fold with the paytable (game bottom ${L.game.bottom}, paytable bottom ${L.table.bottom} ≤ ${L.vh})`);
  await snap('mobile-draw');
  await page.locator('[data-deal]').click();
  L = await layout();
  ok((await phase()) === 'bet' && L.overflow && L.game.bottom <= L.vh && L.table.bottom <= L.vh, `mobile flush result fits above the fold (game bottom ${L.game.bottom})`);
  ok((await winRow()) === 'flush' && (await winPay()) === '6', 'mobile draw completed: flush pays 6 in the highlighted column');
  await snap('mobile-result');

  /* ---------- N. desktop 1280×800 + dark theme ---------- */
  await page.setViewportSize({ width: 1280, height: 800 });
  const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  if (!isDark) await page.click('[data-theme-toggle]');
  await page.waitForTimeout(220);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme active');
  await rigPlay(['AS', 'KS', 'QS', 'JS', 'TS'], { bet: 5 });
  L = await layout();
  ok(L.overflow && L.game.bottom <= L.vh, `desktop dark ready screen fits above the fold (game bottom ${L.game.bottom} ≤ ${L.vh})`);
  ok(L.table.left >= L.cards.right && L.table.top >= L.game.top && L.table.bottom <= L.game.bottom, 'desktop paytable sits beside the cards inside the machine');
  await betMax.click();
  for (const k of ['1', '2', '3', '4', '5']) await page.keyboard.press(k);
  L = await layout();
  ok((await page.locator('.vp-slot.is-held').count()) === 5 && L.overflow && L.game.bottom <= L.vh, `desktop dark held-royal screen fits above the fold (bottom ${L.game.bottom})`);
  await snap('dark-draw');
  await page.locator('[data-deal]').click();
  L = await layout();
  ok(L.overflow && L.game.bottom <= L.vh && (await winRow()) === 'royal' && (await winPay()) === '4,000', `desktop dark royal result fits above the fold (bottom ${L.game.bottom})`);
  await snap('dark-royal');
}
