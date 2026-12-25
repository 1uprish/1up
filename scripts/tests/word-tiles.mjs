import { readFileSync } from 'node:fs';
import { fit } from './_lib.mjs';

const ROUNDS = JSON.parse(readFileSync(new URL('../../assets/data/word-tiles.json', import.meta.url), 'utf8')).rounds;
const ID_DECK = Array.from({ length: 30 }, (_, i) => i);

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="word-tiles"]', KEY = '1up:v1:word-tiles:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__wt.state);
  const ready = async () => {
    await page.waitForFunction(() => window.__wt && window.__wt.ready && document.querySelectorAll('.wt-tile:not([hidden])').length >= 5);
  };
  const type = async (word) => { for (const ch of word) await page.keyboard.press(ch); };
  const roundAt = (i) => page.evaluate((n) => { const w = window.__wt; return w.rounds[w.state.deck[n]]; }, i);
  const activeRound = () => page.evaluate(() => { const w = window.__wt; return w.rounds[w.state.deck[w.state.r]]; });
  const tapTiles = async (word) => {
    const letters = await page.evaluate(() => { const w = window.__wt; return w.rounds[w.state.deck[w.state.r]].tiles; });
    const used = [];
    for (const ch of word.toUpperCase()) {
      let ti = -1;
      for (let i = 0; i < letters.length; i++) { if (letters[i] === ch && used.indexOf(i) < 0) { ti = i; break; } }
      used.push(ti);
      await page.click(`.wt-tile[data-tile="${ti}"]`);
    }
  };
  const typeAll = async (round) => { for (const ans of round.answers) { await type(ans); await page.keyboard.press('Enter'); } };
  const saveCraft = async (state) => {
    const gameUrl = page.url();
    /* Leave the game first so its pagehide handler cannot overwrite the crafted save. */
    await page.goto(new URL(gameUrl).origin + '/', { waitUntil: 'domcontentloaded' });
    await page.evaluate(({ k, v }) => { localStorage.setItem(k + 'state', JSON.stringify(v)); localStorage.setItem(k + 'mode', v.d); }, { k: KEY, v: state });
    await page.goto(gameUrl, { waitUntil: 'networkidle' });
  };

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await ready();

  /* ---- initial state: easy timed run, 30 rounds, 3 hints for the whole run ---- */
  let s = await S();
  const r0 = await activeRound();
  ok(ROUNDS.length >= 200 && new Set(ROUNDS.map((r) => r.tiles.split('').sort().join(''))).size === ROUNDS.length, `round pool has at least 200 unique racks (${ROUNDS.length})`);
  ok(s.r === 0 && s.d === 'easy' && s.undos === 3 && s.hintsRun === 0 && s.score === 0 && s.nil === 0 && !s.doneAll && (await txt('[data-wt-round]')) === '1/30', 'run starts at round 1 of 30, Easy, with 3 undos and 3 hints');
  ok(Array.isArray(s.deck) && s.deck.length === 30 && new Set(s.deck).size === 30 && s.deck[0] === 0 && s.deck.every((i, k) => i === k), 'fresh first run deals 30 rounds in data order');
  ok((await txt('[data-wt-clue]')) === r0.clue, 'round 1 clue is shown');
  ok((await page.locator('.wt-tile:not([hidden])').count()) === r0.tiles.length, 'rack shows the round tiles');
  ok((await page.locator('.wt-slot').count()) === r0.answers.length && (await txt('.wt-slot.is-next')) === '·'.repeat(r0.answers[0].length), 'answer slot shows blanks for the first answer');
  ok((await txt('[data-wt-word]')) === 'Your word' && (await txt('[data-wt-score]')) === '0' && (await txt('[data-wt-best]')) === '–', 'word line and counters start empty, with no completed-run best yet');
  ok(/^1:(2[5-9]|30)$/.test(await txt('[data-wt-time]')) && (await txt('[data-wt-hint]')) === 'Hint (3)', 'Easy shows a 1:30 round clock and a 3-hint run budget');
  ok((await page.locator('[data-wt-mode="easy"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('[data-wt-mode="medium"]').getAttribute('aria-pressed')) === 'false' && (await page.locator('[data-wt-mode="hard"]').getAttribute('aria-pressed')) === 'false', 'difficulty picker starts on Easy');
  ok(await page.locator('[data-undo]').isDisabled(), 'undo disabled at start');
  ok(await page.evaluate(() => window.__wt.has('ACTOR') && window.__wt.has('STEAL') && !window.__wt.has('QWXYZ')), 'word list loaded (80,000-word dictionary)');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom})`);
  await shot('initial');

  /* ---- keyboard: bonus word, then the answer clears round 1 for 1 point ---- */
  await type('act');
  ok((await txt('[data-wt-word]')) === 'A C T', 'typing letters fills the word line');
  await page.keyboard.press('Backspace');
  ok((await txt('[data-wt-word]')) === 'A C', 'Backspace removes the last letter');
  await page.keyboard.press('Escape');
  ok((await txt('[data-wt-word]')) === 'Your word', 'Escape clears the word');
  await type('act');
  await page.keyboard.press('Enter');
  s = await S();
  ok(s.r === 0 && s.bonus.join() === 'act' && s.score === 0 && (await txt('[data-wt-score]')) === '0', 'valid bonus word is kept but does not score');
  ok((await txt('[data-status]')).includes('Bonus: ACT'), 'bonus result is announced');
  await type('zz');
  ok((await txt('[data-status]')).includes('no Z tile') && (await S()).r === 0, 'letters not on the rack are refused');
  await type('actor');
  await page.keyboard.press('Enter');
  s = await S();
  ok(s.r === 1 && s.score === 1 && (await txt('[data-wt-round]')) === '2/30' && (await txt('[data-wt-score]')) === '1', 'one-answer round scores 1 point and deals round 2');
  ok((await txt('[data-wt-clue]')) === (await roundAt(1)).clue, 'next round shows its clue');
  ok((await txt('[data-status]')).includes('Round 1 cleared: ACTOR') && (await txt('[data-status]')).includes('Round 2 of 30'), 'round clear is announced with the next round number');
  ok(await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'state')).score === 1, KEY), 'current round score survives a reload snapshot');

  /* ---- round 2: bonus word does not clear, two answers are 0.5 each ---- */
  await type('stale');
  await page.keyboard.press('Enter');
  s = await S();
  ok(s.r === 1 && s.bonus.join() === 'stale' && s.found.join() === 'false,false' && s.score === 1, 'bonus word does not fill a clue slot or score');
  await type('steal');
  await page.keyboard.press('Enter');
  s = await S();
  ok(s.r === 1 && s.found.join() === 'true,false' && s.score === 1.5 && (await txt('[data-wt-score]')) === '1.5' && (await txt('.wt-slot.is-found')) === '✓ STEAL', 'first of two answers fills its slot and scores 0.5');
  await type('steal');
  await page.keyboard.press('Enter');
  ok((await txt('[data-status]')).includes('already found') && (await S()).r === 1 && (await S()).score === 1.5, 'repeating a found answer is refused without extra points');
  await type('slate');
  await page.keyboard.press('Enter');
  s = await S();
  ok(s.r === 2 && s.score === 2 && (await txt('[data-wt-round]')) === '3/30', 'second answer adds 0.5 and clears round 2');

  /* ---- undo restores the previous round and its partial score ---- */
  await page.click('[data-undo]');
  s = await S();
  ok(s.r === 1 && s.found.join() === 'true,false' && s.score === 1.5 && s.undos === 2 && s.hist.length === 2, 'undo reopens round 2 one answer short and restores the score');
  ok((await page.locator('[data-undo]').getAttribute('data-undo-left')) === '2', 'undo button shows 2 left');
  ok((await txt('.wt-slot.is-next')) === '·····' && (await txt('.wt-slot.is-found')) === '✓ STEAL', 'reopened round shows the found word and the remaining blanks');
  await page.click('[data-undo]');
  s = await S();
  ok(s.r === 1 && s.found.join() === 'false,false' && s.score === 1 && s.undos === 1, 'second undo goes back before STEAL and restores 1 point');
  await type('steal'); await page.keyboard.press('Enter');
  await type('slate'); await page.keyboard.press('Enter');
  s = await S();
  ok(s.r === 2 && s.score === 2 && s.undos === 1, 'clearing round 2 again advances with the remaining undo budget');

  /* ---- round 3: hint + reload persistence; hints are per run ---- */
  await type('bread');
  await page.keyboard.press('Enter');
  await page.click('[data-wt-hint]');
  s = await S();
  ok(s.r === 2 && s.found.join() === 'true,false' && s.rev[1] === 1 && s.hintsRun === 1 && s.score === 2.5, 'answer found (0.5) and a hint reveals the next answer');
  ok((await txt('.wt-slot.is-next')) === 'B····' && (await txt('[data-wt-hint]')) === 'Hint (2)', 'hinted letter is shown in the slot and 2 run hints remain');
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  s = await S();
  ok(s.r === 2 && s.found.join() === 'true,false' && s.rev[1] === 1 && s.hintsRun === 1 && s.score === 2.5 && s.bonus.length === 0, 'reload restores round, found words, score, hints and reveals');
  ok((await txt('[data-wt-round]')) === '3/30' && (await txt('[data-wt-score]')) === '2.5' && (await txt('[data-wt-time]')) !== '0:00', 'reload repaints round, score and running timer');
  ok((await page.locator('[data-undo]').getAttribute('data-undo-left')) === '1' && !(await page.locator('[data-undo]').isDisabled()), 'reload keeps the undo count and history');

  /* ---- undo budget of 3; hints are not refunded ---- */
  await page.click('[data-undo]');
  s = await S();
  ok(s.r === 2 && s.undos === 0 && s.found.join() === 'false,false' && s.score === 2 && s.hintsRun === 1, 'last undo restores round 3 start without refunding hints');
  ok(await page.locator('[data-undo]').isDisabled() && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '0', 'undo disables at the 3-undo limit');
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  ok(await page.locator('[data-undo]').isDisabled() && (await S()).undos === 0, 'spent undo budget survives reload');
  const prevDeck = (await S()).deck.slice();
  await page.click('[data-new]');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.r === 0 && s.undos === 3 && s.bonus.length === 0 && s.score === 0 && s.nil === 0 && s.hintsRun === 0 && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3', 'New run resets round, score, nil rounds, hints and undo budget');
  ok((await txt('[data-wt-hint]')) === 'Hint (3)' && (await txt('[data-wt-best]')) === '–', 'New run restores 3 hints and keeps no false completed-run best');
  ok(s.deck.length === 30 && new Set(s.deck).size === 30 && s.deck[0] !== prevDeck[0] && s.deck.every((i) => prevDeck.indexOf(i) < 0), 'New run deals 30 fresh rounds avoiding the previous run');
  const runDeck = s.deck.slice();
  let runRound = await activeRound();
  ok((await txt('[data-wt-clue]')) === runRound.clue && (await page.locator('.wt-tile:not([hidden])').count()) === runRound.tiles.length, 'new run deals round 1 from the shuffled deck');
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  ok((await S()).deck.join(',') === runDeck.join(',') && (await txt('[data-wt-clue]')) === runRound.clue, 'shuffled deck order survives reload');

  /* ---- hints: 3 for the entire 30-round run, never reset by a new round ---- */
  const hintAns = runRound.answers[0];
  for (let i = 0; i < 3; i++) await page.click('[data-wt-hint]');
  s = await S();
  ok(s.rev[0] === 3 && s.found[0] === false && s.hintsRun === 3 && !('hintsRound' in s) && (await txt('[data-status]')).includes('Hint: letter 3 of the ' + hintAns.length + '-letter answer is ' + hintAns.charAt(2).toUpperCase() + '.'), 'three hints reveal three letters of the first answer');
  ok(await page.locator('[data-wt-hint]').isDisabled() && (await txt('[data-wt-hint]')) === 'Hint (0)' && (await page.locator('[data-wt-hint]').getAttribute('aria-label')).includes('no hints left'), 'Hint shows 0 and disables after the 3-hint run budget');
  await page.evaluate(() => document.querySelector('[data-wt-hint]').click());
  s = await S();
  ok(s.rev[0] === 3 && s.hintsRun === 3 && s.r === 0 && s.found[0] === false, 'extra hint clicks are refused');
  await typeAll(runRound);
  s = await S();
  ok(s.r === 1 && s.hintsRun === 3 && (await page.locator('[data-wt-hint]').isDisabled()) && (await txt('[data-wt-hint]')) === 'Hint (0)', 'new round does not reset the run hint budget');
  ok(s.score === runRound.answers.length * (runRound.answers.length > 1 ? 0.5 : 1), 'round score equals points for the answers found');
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  ok((await S()).hintsRun === 3 && (await page.locator('[data-wt-hint]').isDisabled()), 'spent run hints survive reload');

  /* ---- pointer-only play at 390x844 ---- */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(180);
  let r1 = await activeRound();
  await tapTiles(r1.answers[0]);
  ok((await txt('[data-wt-word]')) === r1.answers[0].toUpperCase().split('').join(' '), 'tapping tiles builds a word');
  await page.click('[data-wt-enter]');
  s = await S();
  if (r1.answers.length > 1) {
    ok(s.found[0] === true && s.r === 1, 'Enter word button checks the tapped word');
    for (let i = 1; i < r1.answers.length; i++) { await tapTiles(r1.answers[i]); await page.click('[data-wt-enter]'); }
    s = await S();
  }
  ok(s.r === 2, 'tap-only play clears the round');
  let r2 = await activeRound();
  const partial = r2.answers[0].slice(0, 2);
  await tapTiles(partial);
  ok((await txt('[data-wt-word]')) === partial.toUpperCase().split('').join(' '), 'tiles build a partial word');
  await page.locator('.wt-tile[aria-pressed="true"]', { hasText: partial.charAt(1).toUpperCase() }).first().click();
  ok((await txt('[data-wt-word]')) === partial.charAt(0).toUpperCase(), 'tapping a used tile takes that letter back');
  await tapTiles(partial.slice(1));
  const bonus = await page.evaluate(() => {
    const w = window.__wt, r = w.rounds[w.state.deck[w.state.r]], L = r.tiles.toUpperCase().split('').sort();
    const answers = r.answers.map((a) => a.toUpperCase());
    function* walk(prefix, avail, n) {
      if (prefix.length === n) { if (!answers.includes(prefix) && w.has(prefix)) yield prefix; return; }
      for (let i = 0; i < avail.length; i++) {
        if (i > 0 && avail[i] === avail[i - 1]) continue;
        const next = avail.slice();
        const ch = next.splice(i, 1)[0];
        yield* walk(prefix + ch, next, n);
      }
    }
    for (const n of [3, 4, 5]) for (const p of walk('', L, n)) return p.toLowerCase();
    return '';
  });
  const scoreBeforeBonus = (await S()).score;
  if (bonus && bonus !== r2.answers[0].toLowerCase()) {
    await page.keyboard.press('Escape');
    await tapTiles(bonus);
    await page.click('[data-wt-enter]');
    s = await S();
    ok(s.bonus.indexOf(bonus) !== -1 && s.r === 2 && s.score === scoreBeforeBonus, `a bonus word (${bonus}) is accepted from the rack without changing score`);
  } else {
    ok(true, 'bonus word search skipped for this rack');
  }
  await page.click('[data-wt-shuffle]');
  await page.waitForTimeout(60);
  ok((await page.locator('.wt-tile:not([hidden])').count()) === r2.tiles.length && (await S()).r === 2, 'Shuffle keeps the rack and round intact');
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);

  /* ---- dark mode ---- */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(150);

  /* ---- difficulty modes: 90 / 60 / 30 second rounds, each a fresh run ---- */
  const beforeMedium = (await S()).deck.slice();
  await page.click('[data-wt-mode="medium"]');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.d === 'medium' && s.r === 0 && s.score === 0 && s.hintsRun === 0 && s.left > 58000 && s.left <= 60000, 'Medium starts a fresh run with a 60-second round');
  ok((await txt('[data-wt-time]')) === '1:00' && (await page.locator('[data-wt-mode="medium"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('[data-wt-mode="easy"]').getAttribute('aria-pressed')) === 'false', 'Medium shows 1:00 and is pressed');
  ok(s.deck.every((i) => beforeMedium.indexOf(i) < 0), 'switching difficulty deals fresh rounds');
  await page.click('[data-wt-mode="hard"]');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.d === 'hard' && s.left > 28000 && s.left <= 30000 && (await txt('[data-wt-time]')) === '0:30', 'Hard starts a fresh run with a 30-second round');
  ok((await page.locator('[data-wt-clock]').getAttribute('aria-label')).startsWith('Round time left: 0:30'), 'timer exposes its remaining time to assistive tech');
  await page.click('[data-wt-mode="easy"]');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.d === 'easy' && s.left > 88000 && (await txt('[data-wt-time]')) === '1:30', 'Easy starts a fresh run with a 90-second round');
  await page.click('[data-wt-mode="hard"]');
  await page.waitForTimeout(1120);
  s = await S();
  ok(s.d === 'hard' && s.left < 30000 && s.left > 27000 && (await txt('[data-wt-time]')) !== '0:30', 'Hard round clock ticks down');
  const leftBefore = s.left, hardDeck = s.deck.join();
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  s = await S();
  ok(s.d === 'hard' && s.deck.join() === hardDeck && s.left <= leftBefore && s.left > leftBefore - 3000 && (await page.locator('[data-wt-mode="hard"]').getAttribute('aria-pressed')) === 'true', 'reload keeps Hard, the deck and resumes the remaining round time');
  const craftMid = {
    d: 'hard', r: 0, deck: [1, 0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29],
    found: [true, false], bonus: [], rev: [5, 0], hintsRun: 1, score: 0.5, nil: 0, left: 300, hist: [], undos: 3, doneAll: false,
  };
  await saveCraft(craftMid);
  await page.waitForFunction(() => window.__wt && window.__wt.ready && window.__wt.state.nil === 1);
  s = await S();
  ok(s.r === 1 && s.nil === 1 && s.score === 0.5 && s.left > 28000 && s.left <= 30000 && s.found.join() === 'false', 'timeout nils the round, keeps partial points and starts the next round clock');
  ok((await txt('[data-status]')).includes('Time up — round 1 was nil') && (await txt('[data-wt-score]')) === '0.5' && (await txt('[data-wt-round]')) === '2/30', 'timeout is announced, partial score stays and the next round is dealt');
  ok(s.hintsRun === 1 && (await txt('[data-wt-hint]')) === 'Hint (2)', 'a timed-out round does not refund or consume hints');
  ok((await txt('[data-wt-clue]')) === (await roundAt(1)).clue, 'timeout deals the next round from the saved deck');

  /* ---- solve the final round: run completes, best score is per difficulty and leaderboard attaches ---- */
  const craftLast = { d: 'hard', r: 29, deck: ID_DECK, found: [true, false], bonus: ['sin'], rev: [7, 2], hintsRun: 2, score: 12, nil: 1, left: 25000, hist: [], undos: 2, doneAll: false };
  await saveCraft(craftLast);
  await ready();
  s = await S();
  ok(s.r === 29 && s.hintsRun === 2 && (await txt('[data-wt-round]')) === '30/30' && (await txt('.wt-slot.is-found')) === '✓ SILENCE' && (await txt('[data-wt-time]')) === '0:25', 'crafted round 30 restores with one answer left, score, hints and clock');
  await type('license');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.doneAll && s.score === 12.5 && (await txt('.result__title')) === 'Score 12.5 / 30.', 'clearing round 30 opens a score summary out of 30');
  ok(await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'best')).hard === 12.5, KEY) && (await txt('[data-wt-best]')) === '12.5', 'best score updates for Hard only');
  ok((await page.locator('.result__stat').count()) === 5 && (await txt('.result__stats')).includes('DifficultyHard') && (await txt('.result__stats')).includes('Hints used2') && (await txt('.result__stats')).includes('Nil rounds1') && (await txt('.result__stats')).includes('Rounds cleared29 of 30'), 'summary lists score, difficulty, cleared rounds, nil rounds and hints used');
  ok(await page.locator('.result__topbar [data-lb-add]').isVisible() && (await page.locator('.result__topbar [data-lb-add]').textContent()).includes('Add to leaderboard'), 'Hard run offers Add to leaderboard in the result topbar');
  ok(await page.evaluate(() => window.UP && window.UP.leaderboard && window.UP.leaderboard.variantFor({ stats: [['Score', '12.5 / 30'], ['Difficulty', 'Hard']] }) === 'Hard'), 'leaderboard variant is the selected difficulty');
  await page.waitForTimeout(200);
  await shot('result');
  await page.locator('.result__actions button', { hasText: 'New run' }).click();
  await page.waitForTimeout(100);
  s = await S();
  const afterResultDeck = s.deck.slice();
  ok(s.r === 0 && s.d === 'hard' && !s.doneAll && s.score === 0 && s.nil === 0 && s.hintsRun === 0 && s.undos === 3 && (await page.locator(`${ROOT} .result`).count()) === 0, 'New run from the overlay starts a fresh Hard run');
  ok((await txt('[data-wt-best]')) === '12.5' && (await txt('[data-wt-hint]')) === 'Hint (3)' && (await txt('[data-wt-time]')) === '0:30', 'New run keeps Hard best, restores hints and resets the clock');
  ok(afterResultDeck.every((i) => craftLast.deck.indexOf(i) < 0) && (await txt('[data-wt-clue]')) === (await activeRound()).clue, 'New run from the overlay deals fresh rounds from the pool');
  await page.click('[data-wt-mode="easy"]');
  await page.waitForTimeout(80);
  ok((await txt('[data-wt-best]')) === '–' && (await S()).d === 'easy', 'Easy board has its own best score');
  await page.click('[data-wt-mode="hard"]');
  await page.waitForTimeout(80);
  ok((await txt('[data-wt-best]')) === '12.5' && (await S()).d === 'hard', 'returning to Hard restores its best score');

  /* ---- timeout on the final round: nil counts, lower score does not replace best ---- */
  const craftTimeOut = { d: 'hard', r: 29, deck: ID_DECK, found: [true, false], bonus: [], rev: [7, 1], hintsRun: 3, score: 5, nil: 0, left: 300, hist: [], undos: 2, doneAll: false };
  await saveCraft(craftTimeOut);
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.doneAll && s.nil === 1 && s.score === 5 && (await txt('.result__title')) === 'Score 5 / 30.', 'final-round timeout ends the run with nil counted and the partial score kept');
  ok(await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'best')).hard === 12.5, KEY) && (await txt('[data-wt-best]')) === '12.5', 'a lower timed-out score keeps the previous Hard best');
  await page.waitForTimeout(100);
  await shot('timeout-result');
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
}
