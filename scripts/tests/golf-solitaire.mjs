import { fit } from './_lib.mjs';

/* Card ids are rank * 4 + suit with ranks A=0, 2=1 ... 10=9, J=10, Q=11, K=12 and suits
   spades=0, hearts=1, diamonds=2, clubs=3. Crafted positions are written in the game's own
   saved-state shape (1up:v1:golf-solitaire:state) so each rule can be tested on a known table. */
const RANKS = { A: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6, 8: 7, 9: 8, 10: 9, J: 10, Q: 11, K: 12 };
const SUITS = { s: 0, h: 1, d: 2, c: 3 };
const C = (s) => RANKS[s.slice(0, -1)] * 4 + SUITS[s.slice(-1)];
/* 35-card win chain: ranks climb A, 2 ... K, A, 2 ... K, A ... 9 (K wraps to A twice). The cards
   are dealt round-robin into the five columns so column 0, 1, 2, 3, 4 repeated clears all 35. */
const WIN_COLS = (() => {
  const p = [];
  for (let s = 0; s < 35; s++) p.push((s % 13) * 4 + (s % 4));
  return [0, 1, 2, 3, 4].map((i) => [p[i + 30], p[i + 25], p[i + 20], p[i + 15], p[i + 10], p[i + 5], p[i]]);
})();
const FILLER = [C('8s'), C('7d'), C('9c'), C('2h'), C('4s'), C('6d'), C('10c'), C('Jh'), C('3s'), C('5d'), C('Qc'), C('Kh'), C('2s'), C('4d'), C('6c'), C('8h')];

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="golf-solitaire"]', KEY = '1up:v1:golf-solitaire:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__gs.state);
  const ready = async () => {
    await page.waitForFunction(() => window.__gs && window.__gs.ready && window.__gs.state && document.querySelectorAll('.gs-col').length === 5);
  };
  const craft = async (patch) => {
    await page.evaluate(({ k, patch }) => {
      const base = { v: 1, mode: '7', seed: 4242, dealNo: 1, runScore: 0, cols: [[], [], [], [], []], stock: [], waste: [], cleared: 0, over: false, won: false, final: null, runDone: false, redeals: 1, undos: 3, hist: [] };
      localStorage.setItem(k, JSON.stringify(Object.assign(base, patch)));
    }, { k: KEY + 'state', patch });
    await page.reload({ waitUntil: 'networkidle' });
    await ready();
    await page.waitForTimeout(60);
  };
  const col = (i) => `.gs-col[data-colwrap="${i}"] .gs-face`;
  const clickStock = () => page.click('[data-gs-stock]');
  const PLAYABLE = {
    waste: [C('5c')],
    cols: [[C('Ks'), C('4h')], [C('Qd'), C('6s')], [C('Jc'), C('9h')], [C('10s'), C('3d')], [C('Ah'), C('2c')]],
    stock: [C('8s'), C('7d')]
  };

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await ready();

  /* ---- initial deal ---- */
  let s = await S();
  ok(s.cols.length === 5 && s.cols.every((c) => c.length === 7), 'fresh deal puts 7 cards in each of 5 columns');
  ok(s.stock.length === 16 && s.waste.length === 1 && s.cleared === 0, '17 cards start in the stock and waste (16 + 1)');
  ok((await page.locator('.gs-col .gs-face').count()) === 5 && (await page.locator('.gs-card--back').count()) === 30, 'only the foot card of each column is face up');
  ok(s.mode === '7' && (await txt('[data-gs-deal]')) === '1/7' && (await txt('[data-gs-score]')) === '0', 'run starts at deal 1 of 7 with score 0');
  ok((await txt('[data-gs-stockn]')) === '16' && (await page.locator('[data-gs-mode="7"]').getAttribute('aria-pressed')) === 'true', 'stock count and 7-deal mode are shown');
  ok(await page.locator('[data-undo]').isDisabled(), 'undo disabled at start');
  ok((await page.locator('.gs-col .gs-face.is-play').count()) === s.cols.filter((c) => { const a = Math.abs((c[6] >> 2) - (s.waste[0] >> 2)); return a === 1 || a === 12; }).length, 'playable cards are highlighted');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom})`);
  await shot('initial');

  /* ---- crafted table: play, undo, draw, natural loss, redeal ---- */
  await craft(PLAYABLE);
  ok((await page.locator('.gs-col .gs-face.is-play').count()) === 2, 'two foot cards are one rank from the 5 (4 and 6)');
  ok((await page.locator('.gs-col .gs-face.is-off').count()) === 3, 'unplayable foot cards are dimmed and disabled');
  await page.keyboard.press('1');
  s = await S();
  ok(s.cleared === 1 && s.waste[s.waste.length - 1] === C('4h') && s.cols[0].length === 1, 'key 1 plays the 4 onto the 5');
  ok((await txt('[data-gs-score]')) === '2' && (await txt('[data-gs-left]')) === 'Cards left: 34', 'score shows +2 per cleared card');
  ok(!(await page.locator('[data-undo]').isDisabled()) && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3', 'undo becomes available with 3 left');
  await page.keyboard.press('u');
  s = await S();
  ok(s.cleared === 0 && s.waste.join() === String(C('5c')) && s.cols[0].join() === [C('Ks'), C('4h')].join(), 'U takes back the play');
  ok((await page.locator('[data-undo]').getAttribute('data-undo-left')) === '2' && (await txt('[data-gs-score]')) === '0', 'undo count and score drop back');
  await page.keyboard.press('u');
  ok((await txt('[data-gs-msg]')).includes('Nothing to undo') && (await S()).undos === 2, 'undo with empty history wastes nothing');
  await page.click(col(1));
  s = await S();
  ok(s.cleared === 1 && s.waste[s.waste.length - 1] === C('6s'), 'clicking a foot card plays the 6 onto the 5');
  await clickStock();
  s = await S();
  ok(s.waste[s.waste.length - 1] === C('7d') && s.stock.length === 1 && s.cleared === 1, 'clicking the stock turns the next card (7) onto the waste');
  ok((await txt('[data-gs-stockn]')) === '1' && (await page.locator('.gs-col .gs-face.is-play').count()) === 0, 'no column card fits the 7, so none is playable');
  await clickStock();
  s = await S();
  ok(s.waste[s.waste.length - 1] === C('8s') && s.stock.length === 0 && s.over === false, 'the last stock card (8) is drawn and the deal continues while a move exists');
  ok((await page.locator('.gs-col .gs-face.is-play').count()) === 1, 'the 9 becomes playable on the 8');
  await page.keyboard.press('3');
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.over && s.won === false && s.cleared === 2 && s.final === -62, 'playing the 9 leaves no stock and no move, so the deal is lost');
  ok((await txt('.result__title')) === 'No moves left.', 'loss overlay opens');
  const statVals = await page.locator('.result__stat dd').allTextContents();
  ok(statVals.join('|') === '-62|2 of 35|-62|0', `loss stats show deal score, cleared, run total and best (${statVals.join('|')})`);
  ok((await page.locator('.result__actions button').allTextContents()).join('|') === 'Next deal|Redeal deal (1 left)', 'loss overlay offers Next deal and the single redeal');
  await page.waitForTimeout(200);
  await shot('loss');
  await page.locator('.result__actions button', { hasText: 'Redeal deal' }).click();
  await page.waitForTimeout(100);
  s = await S();
  const seedDeal = await page.evaluate(() => window.__gs.dealFromSeed(4242));
  ok(!s.over && s.cleared === 0 && s.redeals === 0 && s.undos === 3 && s.hist.length === 0, 'redeal restarts the deal with no redeal left and resets undo');
  ok(JSON.stringify(s.cols) === JSON.stringify(seedDeal.cols) && JSON.stringify(s.stock) === JSON.stringify(seedDeal.stock) && JSON.stringify(s.waste) === JSON.stringify(seedDeal.waste), 'redeal replays the same shuffle from the start');
  ok(s.cols.every((c) => c.length === 7) && s.stock.length === 16 && (await page.locator(`${ROOT} .result`).count()) === 0 && s.runScore === 0, 'redealt table has 35 column cards, 16 stock and no committed score');
  ok(await page.locator('[data-gs-redeal]').isDisabled() && (await txt('[data-gs-redeals]')) === 'Redeal: used', 'HUD redeal button is spent for this deal');
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  s = await S();
  ok(s.cleared === 0 && s.redeals === 0 && s.undos === 3 && (await page.locator('[data-gs-redeal]').isDisabled()), 'redealt deal and spent redeal survive a reload');

  /* ---- undo cap of 3, reset on redeal ---- */
  const P2 = { waste: [C('5c')], cols: [[C('4h')], [C('6s')], [C('Ks')], [C('Qd')], [C('Jc')]], stock: [C('9s')] };
  await craft(P2);
  await page.keyboard.press('1'); await page.keyboard.press('u');
  await page.keyboard.press('2'); await page.keyboard.press('u');
  await page.keyboard.press('1'); await page.keyboard.press('u');
  s = await S();
  ok(s.undos === 0 && s.cleared === 0 && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '0', 'three undos restore the table and exhaust the budget');
  ok(await page.locator('[data-undo]').isDisabled(), 'undo button disables at the limit');
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  ok(await page.locator('[data-undo]').isDisabled() && (await S()).undos === 0, 'spent undo budget survives reload');
  await page.keyboard.press('1');
  ok((await S()).cleared === 1, 'a new move is allowed after the budget is spent');
  await page.keyboard.press('u');
  ok((await txt('[data-gs-msg]')).includes('No undos left') && (await S()).cleared === 1, 'U explains the 3-undo limit and leaves the move in place');
  await page.keyboard.press('r');
  s = await S();
  ok(s.undos === 3 && s.redeals === 0 && s.cleared === 0 && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3', 'redeal resets the undo count');
  ok(!(await txt('[data-gs-msg]')).includes('No undos'), 'redeal is announced');

  /* ---- rank wrap K-A and A-K ---- */
  await craft({ waste: [C('Ac')], cols: [[C('Kh')], [C('2d')], [C('6s')], [C('8c')], [C('10h')]], stock: [C('5d'), C('3c')] });
  ok((await page.locator('.gs-col .gs-face.is-play').count()) === 2, 'on an Ace both the King (wrap) and the 2 are playable');
  await page.keyboard.press('1');
  s = await S();
  ok(s.cleared === 1 && s.waste[s.waste.length - 1] === C('Kh') && (await page.locator('.gs-col .gs-face.is-play').count()) === 0, 'a King can be played on an Ace, and nothing fits the King here');
  await page.keyboard.press('2');
  ok((await S()).cleared === 1 && (await txt('[data-gs-msg]')).includes('cannot go on'), 'a non-adjacent card is refused with a reason');
  await page.keyboard.press('d');
  s = await S();
  ok(s.waste[s.waste.length - 1] === C('3c') && s.stock.length === 1 && (await page.locator('.gs-col .gs-face.is-play').count()) === 1, 'drawing the 3 makes the 2 playable');

  /* ---- full 35-card win on deal 1, Next deal, reload ---- */
  await craft({ waste: [C('Ks')], cols: WIN_COLS, stock: [] });
  for (let step = 0; step < 35; step++) await page.click(col(step % 5));
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.cleared === 35 && s.over && s.won && s.final === 80, 'a 35-card chain (two K-A wraps) clears the deal for the maximum 80');
  ok((await txt('.result__title')) === 'All 35 cards cleared.', 'win overlay opens');
  const winStats = await page.locator('.result__stat dd').allTextContents();
  ok(winStats.join('|') === '80|35 of 35|80|80', `win stats show 80, 35 of 35, run total 80 and best 80 (${winStats.join('|')})`);
  ok((await page.locator('.result__actions button').allTextContents()).join('|') === 'Next deal|View board', 'win overlay offers Next deal and View board');
  ok((await txt('[data-gs-deal]')) === '1/7' && (await page.locator('[data-undo]').isDisabled()), 'HUD shows deal 1 of 7 and undo is disabled once the deal is over');
  await page.waitForTimeout(200);
  await shot('result');
  await page.locator('.result__actions button', { hasText: 'View board' }).click();
  await page.waitForTimeout(100);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await page.locator('[data-gs-next]').isVisible()) && (await txt('[data-gs-next]')) === 'Next deal', 'View board closes the result and keeps a Next deal control on the panel');
  await page.locator('[data-gs-next]').click();
  await page.waitForTimeout(100);
  s = await S();
  ok(s.dealNo === 2 && s.runScore === 80 && s.over === false && s.cleared === 0 && s.redeals === 1 && s.undos === 3, 'Next deal commits the score and deals the next shuffle');
  ok(s.cols.every((c) => c.length === 7) && s.stock.length === 16 && s.waste.length === 1 && (await txt('[data-gs-deal]')) === '2/7', 'deal 2 is a full 35 + 17 layout');
  ok((await txt('[data-gs-best]')) === '80' && (await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'best')), KEY)) === 80, 'best deal score is saved');
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  s = await S();
  ok(s.dealNo === 2 && s.runScore === 80 && s.undos === 3 && (await txt('[data-gs-deal]')) === '2/7' && (await txt('[data-gs-best]')) === '80', 'reload restores deal 2, run total and best');

  /* ---- seventh deal finishes the seven-deal run ---- */
  await craft({ mode: '7', dealNo: 7, runScore: 20, waste: [C('Ks')], cols: WIN_COLS, stock: [] });
  ok((await txt('[data-gs-deal]')) === '7/7', 'seventh deal is labelled 7/7');
  for (let step = 0; step < 35; step++) await page.click(col(step % 5));
  await page.waitForSelector(`${ROOT} .result`);
  ok((await page.locator('.result__actions button').first().textContent()) === 'Finish run', 'seventh deal offers Finish run');
  ok((await page.locator('.result__stat dd').allTextContents()).join('|') === '80|35 of 35|100|80', 'seventh deal result shows the projected run total of 100');
  await page.locator('.result__actions button', { hasText: 'Finish run' }).click();
  await page.waitForTimeout(120);
  s = await S();
  ok(s.runDone && s.runScore === 100 && (await txt('.result__title')) === 'Seven deals done.', 'Finish run opens the run summary');
  ok((await page.locator('.result__stat dd').allTextContents()).join('|') === '100|80|100|7 of 7', 'run summary shows total 100, best deal 80 and best run 100');
  ok((await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'bestRun')), KEY)) === 100, 'best seven-deal run is saved');
  await page.waitForTimeout(200);
  await shot('run');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.runDone && s.runScore === 100 && (await txt('.result__title')) === 'Seven deals done.' && (await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'bestRun')), KEY)) === 100, 'run summary returns after reload without double counting');
  await page.locator('.result__actions button', { hasText: 'New run' }).click();
  await page.waitForTimeout(100);
  s = await S();
  ok(s.dealNo === 1 && s.runScore === 0 && !s.runDone && !s.over && s.cols.every((c) => c.length === 7) && (await page.locator(`${ROOT} .result`).count()) === 0, 'New run starts again at deal 1 of 7 with a full table');
  ok((await txt('[data-gs-deal]')) === '1/7' && (await page.locator('[data-undo]').isDisabled()), 'HUD resets for the new run');

  /* ---- endless mode: mode switch and Next deal numbering ---- */
  await page.click('[data-gs-mode="endless"]');
  await page.waitForTimeout(100);
  s = await S();
  ok(s.mode === 'endless' && s.dealNo === 1 && s.runScore === 0 && (await txt('[data-gs-deal]')) === '#1', 'Endless mode starts a new run numbered #1');
  ok((await page.locator('[data-gs-mode="endless"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('[data-gs-mode="7"]').getAttribute('aria-pressed')) === 'false', 'mode buttons expose the pressed state');
  await craft({ mode: 'endless', dealNo: 14, runScore: 12, waste: [C('5c')], cols: [[C('Ks'), C('2d')], [C('Qh'), C('9s')], [C('Jc'), C('8d')], [C('10h'), C('3s')], [C('Ac'), C('7s')]], stock: [] });
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.over && !s.won && s.final === -70 && (await txt('.result__title')) === 'No moves left.', 'a deal with an empty stock and no playable card ends on load');
  await page.locator('.result__actions button', { hasText: 'Next deal' }).click();
  await page.waitForTimeout(100);
  s = await S();
  ok(s.mode === 'endless' && s.dealNo === 15 && s.runScore === -58 && s.over === false && (await txt('[data-gs-deal]')) === '#15', 'Next deal in Endless commits -70 and deals #15');
  await page.click('[data-gs-mode="7"]');
  await page.waitForTimeout(100);
  s = await S();
  ok(s.mode === '7' && s.dealNo === 1 && s.runScore === 0 && (await txt('[data-gs-deal]')) === '1/7', 'switching back to 7 deals starts a fresh seven-deal run');

  /* ---- mobile: full table fits, tap to play, tap stock to draw ---- */
  await craft({
    waste: [C('5c')],
    cols: [
      [C('Ks'), C('2s'), C('3d'), C('4s'), C('6d'), C('7s'), C('4h')],
      [C('Qd'), C('2d'), C('3h'), C('4d'), C('6s'), C('7d'), C('6s')],
      [C('Jc'), C('2c'), C('3c'), C('4c'), C('5s'), C('7c'), C('9h')],
      [C('10s'), C('As'), C('Ah'), C('Ad'), C('Ac'), C('8h'), C('3d')],
      [C('Ah'), C('Ks'), C('Kh'), C('Kd'), C('Kc'), C('Qh'), C('2c')]
    ],
    stock: FILLER.slice()
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw, `390x844: no horizontal page overflow (${f.sw} <= ${f.iw})`);
  ok(f.bottom <= 844, `390x844: full 35-card table fits the first screen (bottom ${f.bottom})`);
  ok((await page.locator('.gs-col .gs-face.is-play').count()) === 2 && (await page.locator('.gs-col[data-colwrap="0"] .gs-card').count()) === 7, 'mobile table shows seven cards per column and two playable cards');
  await shot('mobile');
  await page.click(col(0));
  s = await S();
  ok(s.cleared === 1 && s.waste[s.waste.length - 1] === C('4h') && s.cols[0].length === 6, 'tapping a raised card on a phone plays it');
  await clickStock();
  s = await S();
  ok(s.cleared === 1 && s.waste.length === 3 && s.stock.length === FILLER.length - 1, 'tapping the stock pile draws a card');
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, 'layout still fits after playing and drawing');

  /* ---- dark mode ---- */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(220);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('dark');
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
}
