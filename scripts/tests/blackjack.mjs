// Per-game test module for Blackjack. Runs inside the WIP harness and inside `npm run test`.
// Rigged hands are crafted through the same persisted state the game reads:
// localStorage "1up:v1:blackjack:state" = { bankroll, bet, stats, seed, shoe: [cards in draw order] }.
const KEY = '1up:v1:blackjack:state';
const FILL = [];
for (const s of ['S', 'H', 'D', 'C']) for (const r of ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A']) FILL.push(r + s);
// Scripted cards first, then filler up to n cards. n >= 78 keeps the crafted shoe (no reshuffle).
const pad = (script, n = 90) => {
  const out = script.slice();
  let i = 0;
  while (out.length < n) out.push(FILL[i++ % 52]);
  return out;
};

export default async function ({ page, ok, shot }) {
  const txt = async (sel) => ((await page.locator(sel).first().textContent()) || '').trim();
  const numOf = (s) => Number(String(s).replace(/[^0-9.\-−]/g, '').replace('−', '-'));
  const hud = async () => ({
    bankroll: numOf(await txt('[data-bankroll]')),
    bet: numOf(await txt('[data-bet]')),
    played: numOf(await txt('[data-played]')),
    won: numOf(await txt('[data-won]')),
  });
  const phase = () => page.locator('[data-game="blackjack"]').getAttribute('data-phase');
  const hand = (i = 0) =>
    page.evaluate((i) => {
      const e = document.querySelector(`.bj-hand[data-hand="${i}"]`);
      return e ? { total: +e.dataset.total, outcome: e.dataset.outcome, net: +e.dataset.net, bet: +e.dataset.bet } : null;
    }, i);
  const handCount = () => page.locator('.bj-hand[data-hand]').count();
  const st = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
  const rig = async (state) => {
    await page.evaluate(({ k, state }) => localStorage.setItem(k, JSON.stringify(state)), { k: KEY, state });
    await page.reload({ waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => window.scrollTo(0, 0));
  };
  const snap = async (name) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(50);
    await shot(name);
  };
  const rigShoe = (shoe, extra = {}) => rig({ bankroll: 1000, bet: 25, stats: { played: 0, won: 0 }, seed: 7, shoe, ...extra });
  const deal = page.locator('[data-deal]');
  const act = (name) => page.locator(`[data-act="${name}"]`);
  const chip = (v) => page.locator(`[data-chip="${v}"]`);
  const inViewport = async () => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(40);
    return page.evaluate(() => {
      const g = document.querySelector('[data-game="blackjack"]').getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth <= window.innerWidth,
        bottom: Math.round(g.top + window.scrollY + g.height),
        vh: window.innerHeight,
      };
    });
  };

  /* ---------- A. fresh start ---------- */
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);

  ok((await page.locator('[data-game="blackjack"]').count()) === 1, 'root renders once');
  let h = await hud();
  ok(h.bankroll === 1000 && h.bet === 25 && h.played === 0 && h.won === 0, `fresh table: bankroll 1000, bet 25, stats 0 (${JSON.stringify(h)})`);
  ok((await phase()) === 'bet', 'starts in bet phase');
  ok(await deal.isEnabled(), 'Deal enabled with default 25 bet');
  ok(await page.locator('[data-actions]').isHidden(), 'action buttons hidden before the deal');
  ok((await page.locator('.bj-card--ghost').count()) === 4, 'empty table shows four placeholder cards');
  await snap('initial');

  /* ---------- B. chips, clear, persistence ---------- */
  await chip(50).click();
  ok((await hud()).bet === 75, 'chip 50 adds to 25 → 75');
  await chip(25).click();
  await chip(100).click();
  await chip(10).click();
  ok((await hud()).bet === 210, 'chips stack (25+50+25+100+10 = 210)');
  await page.locator('[data-clear]').click();
  ok((await hud()).bet === 0 && (await deal.isDisabled()), 'Clear empties bet and disables Deal');
  ok(await page.locator('[data-clear]').isDisabled(), 'Clear disabled at bet 0');
  await chip(10).click();
  ok((await hud()).bet === 10 && (await deal.isEnabled()), 'chip 10 sets a bet of 10');
  await page.reload({ waitUntil: 'networkidle' });
  ok((await hud()).bet === 10 && (await hud()).bankroll === 1000, 'pending bet persists across reload');
  await page.locator('[data-reset]').click();
  h = await hud();
  ok(h.bankroll === 1000 && h.bet === 25 && h.played === 0, 'Reset restores 1000 credits, 25 bet and zero stats');

  /* ---------- C. stand: player 19 beats dealer 17 ---------- */
  await rigShoe(pad(['KS', '9D', '9H', '8C']));
  await deal.click();
  ok((await phase()) === 'player', 'deal → player turn');
  h = await hud();
  ok(h.bankroll === 975 && h.bet === 25, 'bet debited on deal (bankroll 975)');
  ok((await txt('[data-dealer-total]')) === '9' && (await page.locator('[data-dealer-cards] .bj-card--back').count()) === 1, 'hole card hidden, dealer shows 9');
  ok((await hand(0)).total === 19, 'player total 19');
  ok((await page.locator('.bj-hand[data-hand="0"]').getAttribute('aria-label')) === 'Your hand: King of spades, 9 of hearts. Total 19. Your turn.', `player hand has a spoken label ("${await page.locator('.bj-hand[data-hand="0"]').getAttribute('aria-label')}")`);
  ok((await page.locator('[data-dealer-cards]').getAttribute('aria-label')) === 'Dealer hand: 9 of diamonds, hole card face down. Showing 9.', 'dealer label names the up card and hidden hole card');
  ok(await page.locator('[data-actions]').isVisible() && (await deal.isHidden()), 'action bar replaces Deal during the turn');
  ok(await act('double').isEnabled() && (await act('split').isDisabled()), 'double enabled, split disabled on K-9');
  await snap('turn');
  await act('stand').click();
  ok((await phase()) === 'done', 'stand → dealer plays → done');
  ok((await txt('[data-dealer-total]')) === '17' && (await page.locator('.bj-card--back').count()) === 0, 'hole card revealed, dealer stands on 17');
  ok(JSON.stringify(await hand(0)) === JSON.stringify({ total: 19, outcome: 'win', net: 25, bet: 25 }), 'hand result: win +25');
  h = await hud();
  ok(h.bankroll === 1025 && h.played === 1 && h.won === 1, 'win pays even money: bankroll 1025, 1 played / 1 won');
  ok((await txt('[data-msg]')) === 'Dealer stands on 17. You win 25 credits.', `message reports the win ("${await txt('[data-msg]')}")`);
  ok((await txt('[data-deal]')) === 'Next hand' && (await deal.isEnabled()), 'Next hand offered after payout');
  ok((await txt('.bj-res')).toUpperCase().includes('WIN') && (await txt('.bj-res')).includes('+25'), 'result badge reads Win +25');
  await snap('done');
  await deal.click();
  ok((await phase()) === 'bet' && (await hud()).bet === 25 && (await hud()).bankroll === 1025, 'Next hand returns to betting with the old stake ready');
  await page.reload({ waitUntil: 'networkidle' });
  h = await hud();
  ok(h.bankroll === 1025 && h.played === 1 && h.won === 1, 'bankroll and stats persist across reload');

  /* ---------- D. natural blackjack pays 3:2 ---------- */
  await rigShoe(pad(['AS', '9D', 'KH', '8C']));
  await deal.click();
  ok((await phase()) === 'done' && (await hand(0)).outcome === 'blackjack', 'natural blackjack resolves at once');
  ok((await hand(0)).net === 37.5, 'natural pays 3:2 (net +37.5 on a 25 bet)');
  h = await hud();
  ok(h.bankroll === 1037.5 && h.won === 1 && h.played === 1, `bankroll 1037.5 after natural (${h.bankroll})`);
  ok((await txt('[data-bankroll]')) === '1,037.5', 'half credits shown in HUD (1,037.5)');
  ok((await txt('[data-dealer-total]')) === '17' && (await page.locator('.bj-card--back').count()) === 0, 'dealer hand revealed against a natural');
  ok((await txt('.bj-res')).toUpperCase().includes('BLACKJACK') && (await txt('[data-msg]')).includes('37.5'), 'Blackjack badge and message show 37.5');
  await deal.click();
  ok((await phase()) === 'bet' && (await hud()).bet === 25 && (await hud()).bankroll === 1037.5, 'next hand keeps 1037.5 bankroll and 25 bet');

  /* ---------- E. natural vs natural is a push ---------- */
  await rigShoe(pad(['AS', 'AD', 'KH', 'QC']));
  await deal.click();
  ok((await phase()) === 'done' && (await hand(0)).outcome === 'push' && (await hand(0)).net === 0, 'both blackjack → push');
  h = await hud();
  ok(h.bankroll === 1000 && h.played === 1 && h.won === 0, 'push refunds stake, counts played but not won');
  ok((await txt('[data-msg]')).includes('Push') && (await txt('[data-dealer-total]')) === '21', 'push message and dealer 21 shown');

  /* ---------- F. dealer natural beats player 20 (peek) ---------- */
  await rigShoe(pad(['KS', 'AD', 'QH', 'TC']));
  await deal.click();
  ok((await phase()) === 'done', 'dealer natural ends the round before the player acts');
  ok((await page.locator('[data-actions]').isHidden()) && (await page.locator('.bj-card--back').count()) === 0, 'no player actions, hole card revealed');
  ok((await hand(0)).outcome === 'lose' && (await hand(0)).net === -25, 'player 20 loses to dealer blackjack');
  h = await hud();
  ok(h.bankroll === 975 && h.played === 1 && h.won === 0, 'dealer natural takes the bet (bankroll 975)');
  ok((await txt('[data-msg]')).toLowerCase().includes('dealer has blackjack'), 'message names the dealer blackjack');

  /* ---------- G. hit and bust; dealer does not draw ---------- */
  await rigShoe(pad(['KS', '9D', 'QH', 'TC', '6S']));
  await deal.click();
  await act('hit').click();
  ok((await phase()) === 'done' && (await hand(0)).total === 26 && (await hand(0)).outcome === 'bust', 'hit to 26 → bust');
  ok((await hand(0)).net === -25 && (await hud()).bankroll === 975, 'bust loses the bet (bankroll 975)');
  ok((await page.locator('[data-dealer-cards] .bj-card:not(.bj-card--ghost)').count()) === 2, 'dealer does not draw when the player busts');
  ok((await txt('[data-msg]')).includes('Bust') && (await txt('[data-dealer-total]')) === '19', 'bust message with dealer total revealed');
  ok((await txt('.bj-res')).toUpperCase().includes('BUST') && (await txt('.bj-res')).includes('−25'), 'result badge reads Bust −25');

  /* ---------- H. hit to 21 stands automatically ---------- */
  await rigShoe(pad(['KS', '9D', '5H', 'TC', '6S']));
  await deal.click();
  ok((await hand(0)).total === 15, 'K-5 totals 15');
  await act('hit').click();
  ok((await phase()) === 'done' && (await hand(0)).total === 21 && (await hand(0)).outcome === 'win', 'hit to 21 stands and beats dealer 19');
  ok((await hud()).bankroll === 1025, '21 pays even money (bankroll 1025)');

  /* ---------- I. double down ---------- */
  await rigShoe(pad(['6S', '9D', '5H', 'TC', 'TS']));
  await deal.click();
  ok(await act('double').isEnabled(), 'double enabled on first two cards (11)');
  await act('double').click();
  let h0 = await hand(0);
  ok((await phase()) === 'done' && h0.total === 21 && h0.bet === 50 && h0.outcome === 'win' && h0.net === 50, 'double takes one card (T → 21), doubles the stake, wins +50');
  h = await hud();
  ok(h.bankroll === 1050 && h.played === 1 && h.won === 1, 'double win returns 100 on 50 staked (bankroll 1050)');
  ok((await txt('.bj-bet')).toUpperCase().includes('DOUBLE 50'), 'wager label shows the doubled stake');

  /* ---------- I2. a double that busts loses the whole doubled stake ---------- */
  await rigShoe(pad(['KS', '9D', '2H', 'TC', 'QD']));
  await deal.click();
  await act('double').click();
  h0 = await hand(0);
  ok((await phase()) === 'done' && h0.total === 22 && h0.outcome === 'bust' && h0.net === -50 && h0.bet === 50, 'double to 22 busts and loses the 50-credit stake');
  ok((await hud()).bankroll === 950 && (await page.locator('[data-dealer-cards] .bj-card:not(.bj-card--ghost)').count()) === 2, 'busted double costs 50 (bankroll 950) and the dealer does not draw');

  /* ---------- J. double is only for the first two cards ---------- */
  await rigShoe(pad(['6S', '9D', '5H', 'TC', '2D', '3S']));
  await deal.click();
  ok(await act('double').isEnabled(), 'double enabled before hitting');
  await act('hit').click();
  ok((await hand(0)).total === 13 && (await phase()) === 'player', 'hit to 13 keeps the turn');
  ok(await act('double').isDisabled() && (await act('split').isDisabled()), 'double and split disabled after a hit');
  await act('hit').click();
  ok((await hand(0)).total === 16, 'second hit → 16');
  await act('stand').click();
  ok((await phase()) === 'done' && (await hand(0)).outcome === 'lose' && (await hud()).bankroll === 975, 'stand on 16 loses to 19');

  /* ---------- K. dealer stands on soft 17 ---------- */
  await rigShoe(pad(['KS', 'AD', '8H', '6D']));
  await deal.click();
  await act('stand').click();
  ok((await txt('[data-dealer-total]')) === 'Soft 17', 'dealer A-6 stands on soft 17');
  ok((await page.locator('[data-dealer-cards] .bj-card:not(.bj-card--ghost)').count()) === 2, 'dealer drew no card to soft 17 (S17)');
  ok((await hand(0)).outcome === 'win' && (await hand(0)).net === 25, 'player 18 beats dealer soft 17');

  /* ---------- L. dealer hits soft 16 ---------- */
  await rigShoe(pad(['KS', 'AD', '7H', '5D', '3S']));
  await deal.click();
  await act('stand').click();
  ok((await txt('[data-dealer-total]')) === 'Soft 19' && (await page.locator('[data-dealer-cards] .bj-card:not(.bj-card--ghost)').count()) === 3, 'dealer hits soft 16 (A-5) with 3 → soft 19');
  ok((await hand(0)).outcome === 'lose' && (await hand(0)).net === -25, 'player 17 loses to dealer 19');

  /* ---------- M. dealer busts ---------- */
  await rigShoe(pad(['KS', 'TD', '5H', '6D', 'QD']));
  await deal.click();
  await act('stand').click();
  ok((await txt('[data-dealer-total]')) === '26 bust', 'dealer 16 draws Q and busts (26 bust)');
  ok((await hand(0)).outcome === 'win' && (await hand(0)).net === 25 && (await hud()).bankroll === 1025, 'player 15 wins when the dealer busts');
  ok((await txt('[data-msg]')).includes('Dealer busts with 26'), 'message reports the dealer bust');

  /* ---------- N. player busts, dealer stands pat ---------- */
  await rigShoe(pad(['KS', '6D', '6H', 'TC', 'QD']));
  await deal.click();
  await act('hit').click();
  ok((await phase()) === 'done' && (await hand(0)).outcome === 'bust', 'hit 16 → 26 bust');
  ok((await page.locator('[data-dealer-cards] .bj-card:not(.bj-card--ghost)').count()) === 2 && (await txt('[data-dealer-total]')) === '16', 'dealer with 16 stays pat after a player bust');

  /* ---------- O. split, double after split, push and lose ---------- */
  await rigShoe(pad(['8S', '6D', '8H', 'TC', '3C', '9D', 'TH', '5S']));
  await deal.click();
  ok(await act('split').isEnabled(), 'split enabled on pair of eights');
  await act('split').click();
  h = await hud();
  ok((await handCount()) === 2 && h.bankroll === 950 && h.bet === 50, 'split posts a second bet (bankroll 950, 50 at risk)');
  ok((await hand(0)).total === 11 && (await hand(1)).total === 17, 'one card dealt to each split hand (11 and 17)');
  ok((await page.locator('.bj-hand.is-active').getAttribute('data-hand')) === '0' && (await page.locator('.bj-hand.is-idle').getAttribute('data-hand')) === '1', 'first split hand is active, second waits');
  ok(await act('split').isDisabled(), 'split is disabled once two hands exist');
  await snap('split');
  await act('double').click();
  h0 = await hand(0);
  ok(h0.total === 21 && h0.bet === 50 && h0.outcome === '', 'double after split: one card (T → 21), stake 50, awaiting dealer');
  ok((await hud()).bankroll === 925 && (await page.locator('.bj-hand.is-active').getAttribute('data-hand')) === '1', 'double debits 25 more and moves to hand 2');
  await act('stand').click();
  ok((await phase()) === 'done', 'second hand stands → dealer plays');
  h0 = await hand(0);
  const h1 = await hand(1);
  ok(h0.outcome === 'push' && h0.net === 0, 'doubled 21 pushes against dealer 21');
  ok(h1.outcome === 'lose' && h1.net === -25, '17 loses to dealer 21');
  ok((await txt('[data-dealer-total]')) === '21', 'dealer made 21 (6-10 + 5)');
  h = await hud();
  ok(h.bankroll === 975 && h.played === 2 && h.won === 0, 'split round: bankroll 975, 2 hands played, 0 won');
  ok((await txt('[data-msg]')).includes('You lose 25 credits'), 'round message nets the two hands (−25)');
  await snap('split-done');

  /* ---------- O2. reload mid-turn restores hand, wagers and the active hand ---------- */
  await rigShoe(pad(['8S', '6D', '8H', 'TC', '3C', '9D', 'TH', '5S']));
  await deal.click();
  await act('split').click();
  await act('double').click();
  await page.reload({ waitUntil: 'networkidle' });
  h = await hud();
  h0 = await hand(0);
  ok((await phase()) === 'player' && h.bankroll === 925 && h.bet === 75, 'reload mid-turn keeps bankroll 925 and 75 at risk');
  ok(h0.total === 21 && h0.bet === 50 && h0.outcome === '' && (await handCount()) === 2 && (await hand(1)).total === 17, 'reload keeps the doubled 21 and both hands');
  ok((await page.locator('.bj-hand.is-active').getAttribute('data-hand')) === '1' && (await page.locator('[data-dealer-cards] .bj-card--back').count()) === 1, 'second hand is active and the hole card stays hidden after reload');
  await act('stand').click();
  ok((await phase()) === 'done' && (await hand(0)).outcome === 'push' && (await hand(1)).outcome === 'lose' && (await hud()).bankroll === 975, 'finishing after reload resolves push and lose (bankroll 975)');

  /* ---------- P. resplitting is not allowed ---------- */
  await rigShoe(pad(['8S', '6D', '8H', 'TC', '8C', '9D', '5S']));
  await deal.click();
  await act('split').click();
  ok((await hand(0)).total === 16 && (await hand(1)).total === 17, 'split eights, first hand receives another 8');
  ok(await act('split').isDisabled(), 'resplitting the 8s is disabled with two hands on the table');
  await page.keyboard.press('p');
  ok((await handCount()) === 2 && (await phase()) === 'player', 'P key cannot resplit either');
  await act('stand').click();
  await act('stand').click();
  ok((await phase()) === 'done' && (await hand(0)).outcome === 'lose' && (await hand(1)).outcome === 'lose', 'both hands lose to dealer 21');

  /* ---------- Q. split aces: one card each, 21 pays even money ---------- */
  await rigShoe(pad(['AS', '9D', 'AH', '8C', 'KD', '7S']));
  await deal.click();
  await act('split').click();
  ok((await phase()) === 'done' && (await handCount()) === 2, 'split aces stand automatically after one card each');
  h0 = await hand(0);
  const hA1 = await hand(1);
  ok(h0.total === 21 && h0.outcome === 'win' && h0.net === 25, 'A-K after split counts as 21 and pays 1:1 (+25, not 3:2)');
  ok(hA1.total === 18 && hA1.outcome === 'win' && hA1.net === 25, 'second split ace (A-7 = 18) also beats dealer 17');
  h = await hud();
  ok(h.bankroll === 1050 && h.played === 2 && h.won === 2, 'split aces both won: bankroll 1050, 2 played, 2 won');
  ok((await txt('[data-msg]')) === 'Dealer has 17. You win 50 credits.', `message reports both winning hands ("${await txt('[data-msg]')}")`);

  /* ---------- R. any two ten-value cards can be split ---------- */
  await rigShoe(pad(['KS', '6D', 'QH', 'TC']));
  await deal.click();
  ok(await act('split').isEnabled(), 'king and queen count as a splittable pair');

  /* ---------- S. keyboard controls ---------- */
  await rigShoe(pad(['KS', '6D', '5H', 'TC', '5S']));
  await deal.click();
  await page.keyboard.press('h');
  ok((await hand(0)).total === 20 && (await phase()) === 'player', 'H key hits (15 → 20)');
  await page.keyboard.press('s');
  ok((await phase()) === 'done' && (await hand(0)).outcome === 'win' && (await hud()).bankroll === 1025, 'S key stands; player 20 beats dealer 18 and pays 25');
  ok((await txt('[data-dealer-total]')) === '18' && (await page.locator('[data-dealer-cards] .bj-card:not(.bj-card--ghost)').count()) === 3, 'dealer drew one card (16 → 18) after the keyboard stand');
  await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await page.keyboard.press('Enter');
  ok((await phase()) === 'bet', 'Enter on the done screen starts the next hand');
  await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await page.keyboard.press('Enter');
  ok((await phase()) === 'player' && (await hud()).bankroll === 1000, 'Enter deals from the bet screen (bankroll 1000)');

  /* ---------- T. bet capped at bankroll, fractional bankroll ---------- */
  await rig({ bankroll: 30, bet: 0, seed: 5, shoe: pad([]) });
  await chip(25).click();
  ok((await hud()).bet === 25, 'bet 25 of a 30 bankroll');
  await chip(50).click();
  ok((await hud()).bet === 30, 'chip larger than the remainder clamps the bet to the bankroll (30)');
  ok(await chip(10).isDisabled() && (await deal.isEnabled()), 'chips disabled at max bet, Deal still available');
  await page.locator('[data-clear]').click();
  await chip(10).click();
  await deal.click();
  ok((await hud()).bankroll === 20 && (await phase()) === 'player', 'deal debits the clamped 10 bet (bankroll 20)');

  await rig({ bankroll: 7.5, bet: 0, seed: 5, shoe: pad(['KS', '9D', 'QH', 'TC']) });
  await chip(25).click();
  ok((await hud()).bet === 7, 'with a 7.5 bankroll a chip adds only the whole-credit maximum (7)');
  await deal.click();
  ok((await phase()) === 'player' && (await hud()).bankroll === 0.5, 'all-in deal leaves 0.5 credit');
  ok(await act('double').isDisabled(), 'double disabled when the bankroll cannot match the stake');
  await act('stand').click();
  ok((await hand(0)).outcome === 'win' && (await hud()).bankroll === 14.5, 'half credit preserved: 0.5 + 7 stake + 7 win = 14.5');
  await deal.click();
  ok((await phase()) === 'bet' && (await hud()).bet === 7, 'next hand re-clamps the ready bet to 7');

  /* ---------- U. broke overlay and reset ---------- */
  await rig({ bankroll: 10, bet: 10, stats: { played: 3, won: 1 }, seed: 5, shoe: pad(['KS', '9D', '5H', 'TC']) });
  await deal.click();
  await act('stand').click();
  ok((await phase()) === 'done' && (await hud()).bankroll === 0 && (await hand(0)).outcome === 'lose', 'last 10 credits lost: bankroll 0');
  await deal.click();
  ok((await phase()) === 'bet' && (await page.locator('.result__title').isVisible()), 'broke after Next hand → result overlay opens');
  ok((await txt('.result__title')) === 'Bankroll empty.', 'overlay title reads Bankroll empty.');
  ok((await deal.isDisabled()) && (await chip(10).isDisabled()), 'Deal and chips disabled while broke');
  await snap('broke');
  await page.locator('.result .btn--primary').click();
  h = await hud();
  ok((await page.locator('.result').count()) === 0 && h.bankroll === 1000 && h.bet === 25 && h.played === 0 && h.won === 0, 'overlay reset restores 1000 credits and clears stats');
  ok((await phase()) === 'bet' && (await deal.isEnabled()), 'table is ready to deal again after reset');

  await rig({ bankroll: 0.5, bet: 0, seed: 5, shoe: pad([]) });
  ok((await page.locator('.result__title').isVisible()) && (await txt('.result__title')) === 'Bankroll empty.', 'less than one credit on load is treated as broke');
  await page.locator('.result .btn--primary').click();
  ok((await hud()).bankroll === 1000 && (await page.locator('.result').count()) === 0, 'broke overlay reset works from a fresh load');

  /* ---------- V. shoe cut: reshuffle below 25%, deterministic from seed ---------- */
  await rigShoe(pad(['KS', '9D', 'QH', 'TC'], 78));
  await deal.click();
  let s = await st();
  ok(s.shoe.length === 74 && s.hands[0].cards.join() === 'KS,QH' && s.dealer.join() === '9D,TC', 'at 78 cards the crafted shoe is kept (74 left after dealing)');

  await rig({ bankroll: 1000, bet: 25, seed: 1234567, shoe: pad([], 77) });
  await deal.click();
  const s1 = await st();
  ok(s1.shoe.length === 308, `at 77 cards the shoe reshuffles to 312 and 4 are dealt (${s1.shoe.length} left)`);
  const all = s1.shoe.concat(s1.dealer, s1.hands[0].cards);
  ok(all.length === 312 && FILL.every((c) => all.filter((x) => x === c).length === 6), 'reshuffled shoe is a complete six-deck shoe (each card ×6)');
  ok(s1.seed !== 1234567 && Number.isInteger(s1.seed), 'reshuffle advances the persisted seed');

  await rig({ bankroll: 1000, bet: 25, seed: 1234567, shoe: pad([], 77) });
  await deal.click();
  const s2 = await st();
  ok(s1.shoe.join() === s2.shoe.join() && s1.hands[0].cards.join() === s2.hands[0].cards.join() && s1.dealer.join() === s2.dealer.join(), 'same persisted seed deals the same shoe');

  /* ---------- W. mobile 390×844 ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await rigShoe(pad(['8S', '6D', '8H', 'TC', '3C', '9D', 'TH', '5S']));
  let v = await inViewport();
  ok(v.overflow && v.bottom <= v.vh, `mobile bet screen fits above the fold (bottom ${v.bottom} ≤ ${v.vh})`);
  await snap('mobile-bet');
  const dealBox = await deal.boundingBox();
  ok(dealBox.height >= 44, `mobile Deal target is ${Math.round(dealBox.height)}px tall`);
  const chipBox = await chip(25).boundingBox();
  ok(chipBox.width >= 44 && chipBox.height >= 44, `mobile chip target is ${Math.round(chipBox.width)}×${Math.round(chipBox.height)}px`);
  await deal.click();
  await act('split').click();
  const cardBox = await page.locator('.bj-hand[data-hand="0"] .bj-card:not(.bj-card--ghost)').first().boundingBox();
  ok(cardBox.width >= 44 && cardBox.width <= 56, `mobile card width ${Math.round(cardBox.width)}px is within 44–56px`);
  v = await inViewport();
  ok(v.overflow && v.bottom <= v.vh, `mobile split turn fits above the fold (bottom ${v.bottom} ≤ ${v.vh})`);
  const actBoxes = await page.locator('.bj-actions .btn').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
  ok(actBoxes.every(([w, hh]) => hh >= 44 && w >= 44), `mobile action targets are ≥44px (${JSON.stringify(actBoxes)})`);
  await snap('mobile-split');
  await act('double').click();
  await act('stand').click();
  await page.waitForTimeout(60);
  v = await inViewport();
  ok((await phase()) === 'done' && v.overflow && v.bottom <= v.vh, `mobile result fits above the fold (bottom ${v.bottom} ≤ ${v.vh})`);
  ok(await page.evaluate(() => [...document.querySelectorAll('.bj-hand')].every((el) => el.getBoundingClientRect().right <= window.innerWidth)), 'both split hands stay inside the viewport');
  await snap('mobile-done');
  await deal.click();
  v = await inViewport();
  ok((await phase()) === 'bet' && v.bottom <= v.vh, `mobile bet screen after a round still fits (bottom ${v.bottom} ≤ ${v.vh})`);

  /* ---------- X. desktop 1280×800 + dark theme ---------- */
  await page.setViewportSize({ width: 1280, height: 800 });
  const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  if (!isDark) await page.click('[data-theme-toggle]');
  await page.waitForTimeout(220);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme active');
  await rigShoe(pad(['8S', '6D', '8H', 'TC', '3C', '9D', 'TH', '5S']));
  v = await inViewport();
  ok(v.overflow && v.bottom <= v.vh, `desktop dark bet screen fits above the fold (bottom ${v.bottom} ≤ ${v.vh})`);
  await deal.click();
  await act('split').click();
  await act('double').click();
  await snap('dark');
  await act('stand').click();
  await page.waitForTimeout(60);
  v = await inViewport();
  ok((await phase()) === 'done' && v.overflow && v.bottom <= v.vh, `desktop dark result fits above the fold (bottom ${v.bottom} ≤ ${v.vh})`);
  await snap('dark-done');
}
