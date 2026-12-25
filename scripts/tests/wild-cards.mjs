import { fit } from './_lib.mjs';

/* Crafted positions use the game's own saved-state shape (1up:v1:wild-cards:state = { g, m }).
   Card ids: colour * 16 + value; 0-9 numbers, 10 Skip, 11 Reverse, 12 Draw Two; 77 Wild.
   Teal hands (values other than the top card) never match Red, Blue or Gold play, so bot turns
   are deterministic in these positions while reduced motion keeps their delay at 25ms. */
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="wild-cards"]', KEY = '1up:v1:wild-cards:';
  const txt = (s) => page.locator(s).textContent();
  const G = () => page.evaluate(() => window.__wc.g);
  const M = () => page.evaluate(() => window.__wc.m);
  const G_ = (patch) => Object.assign({
    botCount: 2,
    hands: [[5, 25, 42, 3, 50, 55, 77], [33, 34, 36, 38, 40], [32, 33, 34, 36, 38]],
    deck: [33, 34, 36, 38, 40, 32, 36, 38],
    discard: [7], color: 0, dir: 1, turn: 0, pending: null, over: false, winner: -1,
    log: 'Your turn: play a card or draw.'
  }, patch);
  const M_ = (patch) => Object.assign({ undos: 3, stack: [], snapTaken: false }, patch);
  const craft = async (gPatch, mPatch) => {
    await page.evaluate(({ k, v }) => { localStorage.setItem(k, JSON.stringify(v)); }, { k: KEY + 'state', v: { g: G_(gPatch), m: M_(mPatch) } });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__wc && window.__wc.g);
    await page.waitForTimeout(40);
  };
  const waitHuman = async () => {
    await page.waitForFunction(() => { const w = window.__wc; return w && w.g && !w.wild && (w.g.over || w.g.turn === 0); }, null, { timeout: 15000 });
    await page.waitForTimeout(30);
  };
  const play = (id) => page.click(`.wc-hand .wc-card[data-card="${id}"]`);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__wc && window.__wc.g);
  await page.waitForTimeout(120);

  /* ---- initial state ---- */
  let g = await G();
  const initialHand = await page.locator('.wc-hand .wc-card').count();
  ok(initialHand >= 7 && initialHand === g.hands[0].length && initialHand <= 11, `new game deals your opening hand (${initialHand} cards; opening Draw Two adds 2)`);
  ok(g.hands.length === 3 && (await page.locator('.wc-opp').count()) === 2, 'two bots sit across the table by default');
  ok(g.hands.flat().length + g.deck.length + g.discard.length === 104, '104 cards are in play, hands, deck and discard');
  ok(g.botCount === 2 && g.over === false, 'game starts live');
  ok(await page.locator('[data-undo]').isDisabled(), 'undo disabled at start');
  ok((await txt('[data-wc-wins]')) === '0', 'wins counter starts at zero');
  ok(await page.evaluate(() => window.__wc.cardLabel(77) === 'Wild' && window.__wc.cardLabel(12) === 'Red Draw 2' && window.__wc.cardLabel(28) === 'Gold Draw 2' && window.__wc.cardLabel(59) === 'Blue Reverse'), 'card names cover Wild and action cards');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom})`);
  await shot('initial');

  /* ---- crafted position A: playable cards, Blue 7, bots, undo ---- */
  await craft({});
  ok((await page.locator('.wc-hand .wc-card.is-play').count()) === 4, 'four cards are playable on Red 7 (Red 5, Red 3, Blue 7, Wild)');
  ok((await page.locator('.wc-hand .wc-card:disabled').count()) === 3, 'three non-matching cards are disabled');
  ok((await page.locator('.wc-hand .wc-card.is-off').count()) === 3, 'non-matching cards are dimmed as well as disabled');
  ok((await txt('[data-wc-color]')) === 'Colour: ◆ Red' && (await txt('[data-wc-dir]')) === 'Order: clockwise →', 'table shows current colour and order');
  ok((await txt('[data-wc-msg]')).includes('Your turn'), 'message line says it is your turn');
  await play(55); /* Blue 7 */
  await waitHuman();
  g = await G();
  ok(g.color === 3 && g.discard[g.discard.length - 1] === 55 && g.hands[0].length === 6, 'Blue 7 is played and Blue becomes the current colour');
  ok(g.hands[1].length === 6 && g.hands[2].length === 6, 'each bot drew one unplayable card and passed');
  ok((await txt('[data-wc-msg]')).includes('Your turn'), 'turn returns to you after the bots');
  ok(!(await page.locator('[data-undo]').isDisabled()) && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3', 'undo available with 3 left once you have acted');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__wc && window.__wc.g && window.__wc.g.turn === 0);
  g = await G();
  ok(g.hands[0].length === 6 && g.color === 3 && g.discard[g.discard.length - 1] === 55, 'reload restores the game in progress');
  ok((await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3' && !(await page.locator('[data-undo]').isDisabled()), 'reload keeps undo history and budget');
  await page.click('[data-undo]');
  await page.waitForTimeout(40);
  g = await G();
  ok(g.hands[0].length === 7 && g.color === 0 && g.discard.join() === '7' && g.hands[1].length === 5 && g.hands[2].length === 5 && g.turn === 0, 'undo rewinds your play and the bot replies');
  ok((await page.locator('[data-undo]').getAttribute('data-undo-left')) === '2', 'undo count drops to 2');
  ok((await page.locator('.wc-hand .wc-card.is-play').count()) === 4, 'restored hand shows the same playable cards');

  /* ---- Wild: choosing a colour by click, cancel, then by keyboard ---- */
  await play(77);
  ok((await page.evaluate(() => window.__wc.wild)) === 77 && await page.locator('[data-wc-pick]').isVisible(), 'clicking a Wild opens the colour chooser');
  ok(!(await page.locator('[data-wc-actions]').isVisible()), 'draw and pass are hidden while choosing a colour');
  ok((await page.locator('.wc-pickbtn').count()) === 5, 'four colours and Cancel are offered');
  await page.keyboard.press('Escape');
  ok((await page.evaluate(() => window.__wc.wild)) === null && (await G()).hands[0].length === 7, 'Escape cancels the Wild with the card still in hand');
  await play(77);
  await page.click('.wc-pickbtn[data-color="1"]');
  await waitHuman();
  g = await G();
  ok(g.color === 1 && g.discard[g.discard.length - 1] === 77 && g.hands[0].length === 6, 'Wild is played and the chosen colour (Gold) takes effect');
  ok((await txt('[data-wc-color]')) === 'Colour: ● Gold', 'colour chip shows the new colour with its symbol');
  await page.click('[data-undo]');
  await page.waitForTimeout(40);
  ok((await G()).color === 0 && (await G()).hands[0].length === 7 && (await M()).undos === 1, 'undo takes back the Wild play');
  await play(77);
  await page.keyboard.press('2');
  await waitHuman();
  g = await G();
  ok(g.color === 1 && g.hands[0].length === 6, 'number keys choose a Wild colour (2 = Gold)');
  await page.click('[data-undo]');
  await page.waitForTimeout(40);
  ok((await M()).undos === 0 && await page.locator('[data-undo]').isDisabled(), 'third undo exhausts the 3-undo budget');
  ok((await page.locator('[data-undo]').getAttribute('data-undo-left')) === '0', 'undo button reports zero left');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__wc && window.__wc.g);
  ok(await page.locator('[data-undo]').isDisabled() && (await M()).undos === 0, 'spent undo budget survives reload');

  /* ---- draw a playable card: play it straight away ---- */
  await craft({ hands: [[5, 25, 42, 3, 50, 55], [33, 34, 36, 38, 40], [32, 33, 34, 36, 38]], deck: [33, 34, 36, 38, 40, 32, 9], log: 'Your turn: play a card or draw.' });
  await page.click('[data-wc-draw]');
  g = await G();
  ok(g.pending && g.pending.card === 9 && g.hands[0].length === 7, 'Draw card adds the top deck card to your hand');
  ok(await page.locator('[data-wc-pass]').isVisible() && !(await page.locator('[data-wc-pass]').isDisabled()), 'Pass is offered after drawing a playable card');
  ok(await page.locator('[data-wc-draw]').isDisabled(), 'Draw is disabled until the drawn card is played or passed');
  ok(await page.locator('.wc-hand .wc-card[data-card="9"].is-play').count() === 1 && await page.locator('.wc-hand .wc-card.is-play').count() === 1, 'only the drawn Red 9 is playable now');
  await play(9);
  await waitHuman();
  g = await G();
  ok(g.discard[g.discard.length - 1] === 9 && g.hands[0].length === 6 && g.pending === null && g.color === 0, 'the drawn card can be played at once');
  await page.click('[data-undo]');
  await page.waitForTimeout(40);
  g = await G();
  ok(g.hands[0].length === 6 && g.deck.length === 7 && g.pending === null && g.discard.join() === '7', 'undo returns to before the draw');

  /* ---- draw a playable card, then pass ---- */
  await page.click('[data-wc-draw]');
  await page.click('[data-wc-pass]');
  await waitHuman();
  g = await G();
  ok(g.hands[0].length === 7 && g.pending === null && g.discard.join() === '7' && g.hands[0].indexOf(9) >= 0, 'Pass keeps the drawn card and hands the turn to the bots');
  ok(!(await page.locator('[data-wc-pass]').isVisible()) && (await page.locator('.wc-hand .wc-card[data-card="9"].is-play').count()) === 1, 'Pass hides again; the kept Red 9 is playable on your next turn');

  /* ---- draw an unplayable card: turn ends automatically ---- */
  await craft({ hands: [[5, 25, 42, 3, 50, 55], [33, 34, 36, 38, 40], [32, 33, 34, 36, 38]], deck: [33, 34, 36, 38, 40, 32, 44], log: 'Your turn: play a card or draw.' });
  await page.click('[data-wc-draw]');
  await waitHuman();
  g = await G();
  ok(g.hands[0].length === 7 && g.hands[0].indexOf(44) >= 0 && g.pending === null && g.turn === 0, 'drawing an unplayable card ends the turn automatically');
  ok((await page.locator('[data-wc-pass]').isHidden()), 'Pass is not shown for an unplayable draw');

  /* ---- action cards: Draw Two, Skip, Reverse ---- */
  const actionHands = [[10, 11, 12, 5, 3, 25], [33, 34, 36, 38, 40], [32, 33, 34, 36, 38]];
  await craft({ hands: actionHands, deck: [33, 34, 36, 38, 40, 32, 36, 38] });
  await play(12); /* Red Draw Two */
  await waitHuman();
  g = await G();
  ok(g.discard[g.discard.length - 1] === 12 && g.hands[0].length === 5, 'Draw Two is played');
  ok(g.hands[1].length === 7 && g.hands[2].length === 6, 'next bot draws two and is skipped; the other bot then draws one');
  ok(g.turn === 0 && g.color === 0, 'turn returns to you after the skipped bot');
  await craft({ hands: actionHands, deck: [33, 34, 36, 38, 40, 32, 36, 38] });
  await play(10); /* Red Skip */
  await waitHuman();
  g = await G();
  ok(g.discard[g.discard.length - 1] === 10 && g.hands[1].length === 5 && g.hands[2].length === 6, 'Skip skips the next bot, so only the second bot draws');
  await craft({ hands: actionHands, deck: [33, 34, 36, 38, 40, 32, 36, 38] });
  await play(11); /* Red Reverse */
  await waitHuman();
  g = await G();
  ok(g.dir === -1 && (await txt('[data-wc-dir]')) === 'Order: anticlockwise ←', 'Reverse flips the order of play and the table shows it');
  ok(g.hands[1].length === 6 && g.hands[2].length === 6 && g.hands[0].length === 5 && g.turn === 0, 'after Reverse the bots act in the opposite order and both draw');

  /* ---- bot plays a matching card; last-card badge; bot win ---- */
  await craft({ turn: 1, hands: [[25, 26, 27, 28, 50, 5, 77], [3, 17, 18, 19, 20], [33, 34, 36, 37, 40]], deck: [35, 38, 42, 44], log: 'Bot 1 is thinking.' });
  await waitHuman();
  g = await G();
  ok(g.discard[g.discard.length - 1] === 3 && g.color === 0 && g.hands[1].length === 4, 'bot plays a matching card on its turn');
  ok((await txt('[data-wc-msg]')).includes('Your turn'), 'turn returns to you after the bot plays');
  await craft({ turn: 1, hands: [[25, 42, 50], [5], [17, 18, 19]], deck: [34, 35], log: 'Bot 1 is thinking.' });
  await page.waitForSelector(`${ROOT} .result`);
  g = await G();
  ok(g.over && g.winner === 1 && (await txt('.result__title')) === 'Bot 1 wins.', 'a bot emptying its hand wins and opens the result overlay');
  ok((await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'played')), KEY)) === 1 && (await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'wins')), KEY)) === 0, 'loss is counted without adding a win');
  ok(await page.locator('[data-undo]').isDisabled(), 'undo is disabled once the round is over');
  await page.waitForTimeout(200);
  await shot('loss');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForFunction(() => { const w = window.__wc; return w && w.g && !w.g.over && w.g.turn === 0; }, null, { timeout: 5000 });
  await page.waitForTimeout(40);
  g = await G();
  ok(!g.over && g.hands.length === 3 && g.hands[0].length >= 7 && g.hands.flat().length + g.deck.length + g.discard.length === 104, `Play again deals a fresh 104-card game (hand ${g.hands[0].length})`);
  ok((await M()).undos === 3 && (await page.locator(`${ROOT} .result`).count()) === 0, 'Play again resets undos and closes the overlay');

  /* ---- human win with the last card and the Wild colour chooser ---- */
  await craft({ hands: [[9, 77], [17, 18, 19, 20, 21], [22, 23, 24, 26, 27]], deck: [34, 35, 36, 37, 38, 40], log: 'Your turn: play a card or draw.' });
  const warnMsg = await page.evaluate(() => {
    const btn = document.querySelector('.wc-hand .wc-card[data-card="9"]');
    if (!btn) return '';
    btn.click();
    return document.querySelector('[data-wc-msg]').textContent;
  });
  ok(warnMsg.includes('one card left'), 'message warns when you are down to one card');
  await waitHuman();
  if ((await G()).turn === 0) await waitHuman();
  g = await G();
  ok(g.turn === 0 && g.hands[0].join() === '77' && g.discard[g.discard.length - 1] === 9, 'after the bots pass you hold only the Wild');
  await page.waitForFunction(() => window.__wc.g.turn === 0);
  await play(77);
  await page.click('.wc-pickbtn[data-color="3"]');
  await page.waitForSelector(`${ROOT} .result`);
  g = await G();
  ok(g.over && g.winner === 0 && (await txt('.result__title')) === 'You win.', 'playing your last card wins the game');
  ok((await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'wins')), KEY)) === 1 && (await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'played')), KEY)) === 2, 'win is saved in localStorage');
  ok((await txt('[data-wc-wins]')) === '1' && (await page.locator('.result__stat').count()) === 4, 'HUD wins and four result stats update');
  await page.waitForTimeout(200);
  await shot('result');
  await page.locator('.result__actions button', { hasText: 'View table' }).click();
  await page.waitForTimeout(100);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await G()).over, 'View table closes the overlay and leaves the finished table');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'You win.' && (await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'played')), KEY)) === 2, 'reload after a win shows the overlay again without double counting');
  await page.locator('.result__actions button', { hasText: 'View table' }).click();
  await page.waitForTimeout(80);

  /* ---- 3 bots: selector starts a new game ---- */
  await page.selectOption('[data-wc-bots]', '3');
  await page.waitForTimeout(160);
  g = await G();
  ok(g.botCount === 3 && g.hands.length === 4 && (await page.locator('.wc-opp').count()) === 3, 'choosing 3 bots starts a four-player game');
  ok(g.hands.flat().length + g.deck.length + g.discard.length === 104 && (await page.locator('.wc-hand .wc-card').count()) === 7, 'the four-player game deals 7 cards each from a full deck');
  ok((await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'bots')), KEY)) === 3, 'bot count preference is saved');
  await page.selectOption('[data-wc-bots]', '2');
  await page.waitForTimeout(160);
  ok((await G()).botCount === 2, 'back to two bots');

  /* ---- mobile: nine-card hand scrolls inside itself, tap to play ---- */
  await craft({ hands: [[5, 25, 42, 3, 50, 55, 26, 58, 77], [33, 34, 36, 38, 40], [32, 33, 34, 36, 38]], deck: [33, 34, 36, 38, 40, 32, 36, 38], log: 'Your turn: play a card or draw.' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw, `390x844: no horizontal page overflow (${f.sw} <= ${f.iw})`);
  ok(f.bottom <= 844, `390x844: game fits the first screen (bottom ${f.bottom})`);
  const handMetrics = await page.evaluate(() => { const h = document.querySelector('[data-wc-handrail]'); const cards = [...h.querySelectorAll('.wc-card')].map((c) => c.getBoundingClientRect()); return { sw: h.scrollWidth, cw: h.clientWidth, maxRight: Math.max(...cards.map((c) => c.right)), minLeft: Math.min(...cards.map((c) => c.left)) }; });
  ok(handMetrics.sw <= handMetrics.cw + 1 && handMetrics.minLeft >= 0 && handMetrics.maxRight <= 390, `nine cards wrap inside the hand rail, all visible (${Math.round(handMetrics.maxRight)} ≤ 390)`);
  await shot('mobile');
  await play(5); /* Red 5, first card in the rail */
  await waitHuman();
  g = await G();
  ok(g.hands[0].length === 8 && g.discard[g.discard.length - 1] === 5 && g.color === 0, 'tapping a raised card on a phone plays it');
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, 'layout still fits after the turn');

  /* ---- dark mode ---- */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(220);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('dark');
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
}
