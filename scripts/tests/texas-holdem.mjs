import { fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="texas-holdem"]', KEY = '1up:v1:texas-holdem:state';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__th.state);
  const setSt = async (st) => { await page.evaluate(({ k, st }) => { localStorage.setItem(k, JSON.stringify(st)); }, { k: KEY, st }); await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('.th-table'); await page.waitForTimeout(50); };
  const base = (o) => Object.assign({ chips: 990, aiChips: 980, dealer: 0, handNo: 1, phase: 'play', message: '', deck: ['2H', '3H', '4D', '5D', '6S', '7S', '8C', '9C', 'TC', 'JC', 'QC', 'KC', 'AC', '2S', '3S', '4S', '5S', '6D', '7D', '8D', '9D', 'TD', 'JD', 'QD', 'KD', 'AD', '2C', '3C', '4C', '5C', '6C', '7C', '8C'], player: ['AS', 'KS'], ai: ['7C', '2D'], board: [], street: 0, pot: 30, pBet: 10, aBet: 20, bet: 20, raises: 0, acted: [false, false], turn: 0, result: null, showAi: false }, o);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('1up:v1:texas-holdem:')).forEach((k) => localStorage.removeItem(k)));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.th-table');
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.th-card').count()) >= 4, 'Hold’em table renders hole cards and board slots');
  ok((await txt('[data-th-chips]')) === '990' && (await txt('[data-th-ai]')) === '980' && (await txt('[data-th-pot]')) === '30' && (await txt('[data-th-hand]')) === '1', 'fresh match posts blinds: you 990, AI 980, 30 in the pot, hand 1');
  let s = await S();
  ok(s.player.length === 2 && s.ai.length === 2 && s.board.length === 0 && new Set([...s.player, ...s.ai, ...s.deck]).size === 52, 'deck is a full 52 cards, two hole cards each');
  ok((await page.locator('[data-th-aihand] .th-card.is-back').count()) === 2 && (await page.locator('[data-th-youhand] .th-card').count()) === 2, 'AI cards are face down and yours are face up');
  ok((await txt('[data-th-call]')) === 'Call 10' && (await txt('[data-th-raise]')) === 'Raise 30' && !(await page.locator('[data-th-fold]').isDisabled()), 'your turn shows Call 10 and Raise 30');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no overflow`);
  await shot('initial');
  // hand evaluator
  const ev = await page.evaluate(() => { const h = window.__th; const c = (a) => a.split(' '); return { sf: h.eval5(c('AS KS QS JS TS'))[0], quads: h.eval5(c('7C 7D 7H 7S 2C'))[0], full: h.eval5(c('4C 4D 4H 9S 9C'))[0], flush: h.eval5(c('2H 6H 9H JH KH'))[0], straight: h.eval5(c('5C 6D 7H 8S 9C'))[0], wheel: h.eval5(c('AC 2D 3H 4S 5C'))[1], trips: h.eval5(c('8C 8D 8H KC 2S'))[0], two: h.eval5(c('8C 8D KC KS 2S'))[0], pair: h.eval5(c('8C 8D KC QS 2S'))[0], high: h.eval5(c('8C 3D KC QS 2S'))[0], pairBeats: h.cmp(h.eval5(c('8C 8D KC QS 2S')), h.eval5(c('8C 8D KC JS 2S'))), best7: h.best7(c('AS KS QS JS TS 2C 3D'))[0] }; });
  ok(ev.sf === 8 && ev.quads === 7 && ev.full === 6 && ev.flush === 5 && ev.straight === 4 && ev.wheel === 5 && ev.trips === 3 && ev.two === 2 && ev.pair === 1 && ev.high === 0, 'hand evaluator ranks all nine categories, including the A-5 wheel straight');
  ok(ev.pairBeats === 1 && ev.best7 === 8, 'kickers break ties and the best five of seven are chosen');
  // fold ends the hand and Next hand rotates the dealer
  await page.click('[data-th-fold]');
  await page.waitForTimeout(40);
  s = await S();
  ok(s.phase === 'handover' && s.result && s.result.winner === 1 && s.chips === 990 && s.aiChips === 1010, 'folding gives the pot to the AI and keeps your remaining chips');
  ok((await txt('[data-th-next]')) === 'Next hand' && await page.locator('[data-th-next]').isVisible(), 'Next hand button appears after the hand');
  const afterNext = await page.evaluate(() => { window.__th.next(); const st = window.__th.state; return { handNo: st.handNo, dealer: st.dealer, chips: st.chips, aiChips: st.aiChips, pot: st.pot }; });
  ok(afterNext.handNo === 2 && afterNext.dealer === 1 && afterNext.chips === 970 && afterNext.aiChips === 1000 && afterNext.pot === 30, 'Next hand rotates the dealer and posts the blinds (you post the big blind)');
  await page.waitForTimeout(80);
  ok((await txt('[data-th-hand]')) === '2', 'HUD shows hand 2');
  // crafted postflop state: raise with a strong hand; AI either folds or calls
  const flop = base({ chips: 960, aiChips: 960, pot: 80, pBet: 0, aBet: 0, bet: 0, street: 1, board: ['AH', 'KD', '7S'], player: ['AS', 'KS'], ai: ['7C', '2D'], turn: 0, acted: [false, false], handNo: 3 });
  await setSt(flop);
  ok((await txt('[data-th-call]')) === 'Check' && (await txt('[data-th-raise]')) === 'Bet 20', 'postflop with no bet the buttons read Check and Bet 20');
  await page.click('[data-th-raise]');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.pot >= 120 && (s.result || s.street >= 2 || s.turn === 0), `betting 20 adds it to the pot and the AI responds (pot ${s.pot}, result ${s.result ? s.result.winner : 'none'})`);
  await page.waitForFunction(() => { const st = window.__th.state; return st.phase === 'handover' || st.street === 2 || st.turn === 0; }, null, { timeout: 3000 });
  s = await S();
  ok(s.result ? (s.result.winner === 0 || s.chips >= 980) : (s.street >= 2 || s.turn === 0), 'the AI responds to the bet legally (fold or continue)');
  await shot('flop');
  // showdown with a royal flush: check the river and win
  const river = base({ chips: 1000, aiChips: 0, pot: 20, pBet: 0, aBet: 0, bet: 0, street: 3, board: ['QS', 'JS', 'TS', '4H', '5C'], player: ['AS', 'KS'], ai: ['2C', '3D'], turn: 0, acted: [true, true], handNo: 4 });
  await setSt(river);
  await page.click('[data-th-call]');
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.phase === 'over' && s.result.winner === 0 && s.showAi === true, 'checking the river triggers the showdown and you win with the royal flush');
  ok((await page.locator('[data-th-aihand] .th-card.is-back').count()) === 0, 'AI hole cards are revealed at showdown');
  ok((await txt('[data-th-status]')).includes('Straight flush') && (await txt('[data-th-chips]')) === '1020' && (await txt('[data-th-ai]')) === '0', 'status names the winning hand and the AI is out of chips');
  ok((await txt('.result__kicker')) === 'Match over · hand 4' && (await txt('.result__title')) === 'You win the match.', 'taking every chip opens the match win overlay');
  await shot('win');
  await page.locator('.result__actions button', { hasText: 'New match' }).click();
  await page.waitForTimeout(60);
  s = await S();
  ok(s.chips === 990 && s.aiChips === 980 && s.handNo === 1 && s.phase === 'play' && (await page.locator(`${ROOT} .result`).count()) === 0, 'New match resets both stacks and the hand count');
  // reload restores a hand in progress
  await setSt(flop);
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('.th-table');
  s = await S();
  ok(s.chips === 960 && s.board.join() === 'AH,KD,7S' && s.player.join() === 'AS,KS' && s.handNo === 3, 'chips, board and hole cards survive a reload');
  // calling passes the turn to the AI and the hand advances
  await setSt(base({ handNo: 5 }));
  await page.click('[data-th-call]');
  await page.waitForFunction(() => { const st = window.__th.state; return st.result || st.street >= 1 || st.turn === 0; }, null, { timeout: 3000 });
  s = await S();
  ok(s.result || s.street >= 1 || s.turn === 0, 'calling passes the turn to the AI and advances the hand');
  // short all-in call runs out the board to showdown instead of deadlocking
  const allIn = base({ chips: 5, aiChips: 980, pot: 35, pBet: 15, aBet: 20, bet: 20, acted: [false, true], turn: 0, handNo: 6 });
  await setSt(allIn);
  ok((await txt('[data-th-call]')) === 'Call all-in', 'short stack shows Call all-in');
  await page.click('[data-th-call]');
  await page.waitForFunction(() => { const st = window.__th.state; return st.phase === 'handover' || st.phase === 'over'; }, null, { timeout: 3000 });
  s = await S();
  ok(!!s.result && s.pBet === s.aBet && s.pot === 0, 'all-in call matches the bet, refunds excess and reaches a result');
  // mobile + dark
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(180);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
}
