import { readFileSync } from 'node:fs';
import { fit } from './_lib.mjs';

const ROUNDS = JSON.parse(readFileSync(new URL('../../assets/data/word-tiles.json', import.meta.url), 'utf8')).rounds;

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

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await ready();

  /* ---- initial state ---- */
  let s = await S();
  const r0 = await activeRound();
  ok(ROUNDS.length >= 200 && new Set(ROUNDS.map((r) => r.tiles.split('').sort().join(''))).size === ROUNDS.length, `round pool has at least 200 unique racks (${ROUNDS.length})`);
  ok(s.r === 0 && s.undos === 3 && !s.doneAll && (await txt('[data-wt-round]')) === '1/30', 'run starts at round 1 of 30 with 3 undos');
  ok(Array.isArray(s.deck) && s.deck.length === 30 && new Set(s.deck).size === 30 && s.deck[0] === 0 && s.deck.every((i, k) => i === k), 'fresh first run deals 30 rounds in data order');
  ok((await txt('[data-wt-clue]')) === r0.clue, 'round 1 clue is shown');
  ok((await page.locator('.wt-tile:not([hidden])').count()) === r0.tiles.length, 'rack shows the round tiles');
  ok((await page.locator('.wt-slot').count()) === r0.answers.length && (await txt('.wt-slot.is-next')) === '·'.repeat(r0.answers[0].length), 'answer slot shows blanks for the first answer');
  ok((await txt('[data-wt-word]')) === 'Your word' && (await txt('[data-wt-words]')) === '0' && (await txt('[data-wt-best]')) === '0', 'word line and counters start empty');
  ok(await page.locator('[data-undo]').isDisabled(), 'undo disabled at start');
  ok(await page.evaluate(() => window.__wt.has('ACTOR') && window.__wt.has('STEAL') && !window.__wt.has('QWXYZ')), 'word list loaded (80,000-word dictionary)');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom})`);
  await shot('initial');

  /* ---- keyboard: bonus word, then the answer clears round 1 ---- */
  await type('act');
  ok((await txt('[data-wt-word]')) === 'A C T', 'typing letters fills the word line');
  await page.keyboard.press('Backspace');
  ok((await txt('[data-wt-word]')) === 'A C', 'Backspace removes the last letter');
  await page.keyboard.press('Escape');
  ok((await txt('[data-wt-word]')) === 'Your word', 'Escape clears the word');
  await type('act');
  await page.keyboard.press('Enter');
  s = await S();
  ok(s.r === 0 && s.bonus.join() === 'act' && (await txt('[data-wt-words]')) === '1', 'valid word that is not an answer is kept as a bonus');
  ok((await txt('[data-status]')).includes('Bonus: ACT'), 'bonus result is announced');
  await type('zz');
  ok((await txt('[data-status]')).includes('no Z tile') && (await S()).r === 0, 'letters not on the rack are refused');
  await type('actor');
  await page.keyboard.press('Enter');
  s = await S();
  ok(s.r === 1 && (await txt('[data-wt-round]')) === '2/30', 'answer clears round 1 and deals round 2');
  ok((await txt('[data-wt-best]')) === '1' && (await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'best')), KEY)) === 1, 'best rounds cleared is saved');
  ok((await txt('[data-wt-clue]')) === (await roundAt(1)).clue && (await txt('[data-wt-words]')) === '0', 'next round resets Words and shows its clue');
  ok((await txt('[data-status]')).includes('Round 1 cleared: ACTOR'), 'round clear is announced');

  /* ---- round 2: bonus word does not clear, both answers needed ---- */
  await type('stale');
  await page.keyboard.press('Enter');
  s = await S();
  ok(s.r === 1 && s.bonus.join() === 'stale' && s.found.join() === 'false,false', 'bonus word does not fill a clue slot');
  await type('steal');
  await page.keyboard.press('Enter');
  s = await S();
  ok(s.r === 1 && s.found.join() === 'true,false' && (await txt('.wt-slot.is-found')) === '✓ STEAL', 'first answer fills its slot');
  ok((await txt('[data-wt-words]')) === '2', 'Words counts found answers and bonus words');
  await type('steal');
  await page.keyboard.press('Enter');
  ok((await txt('[data-status]')).includes('already found') && (await S()).r === 1, 'repeating a found answer is refused');
  await type('slate');
  await page.keyboard.press('Enter');
  s = await S();
  ok(s.r === 2 && (await txt('[data-wt-round]')) === '3/30', 'second answer clears round 2');

  /* ---- undo restores the previous round ---- */
  await page.click('[data-undo]');
  s = await S();
  ok(s.r === 1 && s.found.join() === 'true,false' && s.undos === 2 && s.hist.length === 2, 'undo reopens round 2 one answer short');
  ok((await page.locator('[data-undo]').getAttribute('data-undo-left')) === '2', 'undo button shows 2 left');
  ok((await txt('.wt-slot.is-next')) === '·····' && (await txt('.wt-slot.is-found')) === '✓ STEAL', 'reopened round shows the found word and the remaining blanks');
  await page.click('[data-undo]');
  s = await S();
  ok(s.r === 1 && s.found.join() === 'false,false' && s.undos === 1, 'second undo goes back before STEAL');
  await type('steal'); await page.keyboard.press('Enter');
  await type('slate'); await page.keyboard.press('Enter');
  s = await S();
  ok(s.r === 2 && s.undos === 1, 'clearing round 2 again advances with the remaining undo budget');

  /* ---- round 3: hint + reload persistence ---- */
  await type('bread');
  await page.keyboard.press('Enter');
  await page.click('[data-wt-hint]');
  s = await S();
  ok(s.r === 2 && s.found.join() === 'true,false' && s.rev[1] === 1 && s.hintsRun === 1 && s.hintsRound === 1, 'answer found and a hint reveals the next answer');
  ok((await txt('.wt-slot.is-next')) === 'B····', 'hinted letter is shown in the slot');
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  s = await S();
  ok(s.r === 2 && s.found.join() === 'true,false' && s.rev[1] === 1 && s.hintsRun === 1 && s.hintsRound === 1 && s.bonus.length === 0, 'reload restores round, found words, hints and reveals');
  ok((await txt('[data-wt-round]')) === '3/30' && (await txt('[data-wt-words]')) === '1' && (await txt('[data-wt-best]')) === '2', 'reload repaints round, words and best');
  ok((await page.locator('[data-undo]').getAttribute('data-undo-left')) === '1' && !(await page.locator('[data-undo]').isDisabled()), 'reload keeps the undo count and history');

  /* ---- undo budget of 3 ---- */
  await page.click('[data-undo]');
  s = await S();
  ok(s.r === 2 && s.undos === 0 && s.found.join() === 'false,false', 'last undo restores round 3 start');
  ok(await page.locator('[data-undo]').isDisabled() && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '0', 'undo disables at the 3-undo limit');
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  ok(await page.locator('[data-undo]').isDisabled() && (await S()).undos === 0, 'spent undo budget survives reload');
  const prevDeck = (await S()).deck.slice();
  await page.click('[data-new]');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.r === 0 && s.undos === 3 && s.bonus.length === 0 && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3', 'New run resets the round and undo budget');
  ok((await txt('[data-wt-best]')) === '2', 'New run keeps the best run');
  ok(s.deck.length === 30 && new Set(s.deck).size === 30 && s.deck[0] !== prevDeck[0] && s.deck.every((i) => prevDeck.indexOf(i) < 0), 'New run deals 30 fresh rounds avoiding the previous run');
  const runDeck = s.deck.slice();
  let runRound = await activeRound();
  ok((await txt('[data-wt-clue]')) === runRound.clue && (await page.locator('.wt-tile:not([hidden])').count()) === runRound.tiles.length, 'new run deals round 1 from the shuffled deck');
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  ok((await S()).deck.join(',') === runDeck.join(',') && (await txt('[data-wt-clue]')) === runRound.clue, 'shuffled deck order survives reload');

  /* ---- hints: limited to 3 per round ---- */
  const hintAns = runRound.answers[0];
  for (let i = 0; i < 3; i++) await page.click('[data-wt-hint]');
  s = await S();
  ok(s.rev[0] === 3 && s.found[0] === false && s.hintsRun === 3 && s.hintsRound === 3 && (await txt('[data-status]')).includes('Hint: letter 3 of the ' + hintAns.length + '-letter answer is ' + hintAns.charAt(2).toUpperCase() + '.'), 'three hints reveal three letters of the first answer');
  ok(await page.locator('[data-wt-hint]').isDisabled() && (await txt('[data-wt-hint]')) === 'Hint (0)' && (await page.locator('[data-wt-hint]').getAttribute('aria-label')).includes('no hints left'), 'Hint shows its limit and disables after 3 per round');
  await page.evaluate(() => document.querySelector('[data-wt-hint]').click());
  s = await S();
  ok(s.rev[0] === 3 && s.hintsRun === 3 && s.hintsRound === 3 && s.r === 0 && s.found[0] === false, 'extra hint clicks are refused');
  ok((await txt('[data-wt-hint]')) === 'Hint (0)', 'Hint remains disabled when the limit is spent');
  await typeAll(runRound);
  s = await S();
  ok(s.r === 1 && s.hintsRound === 0 && !(await page.locator('[data-wt-hint]').isDisabled()) && (await txt('[data-wt-hint]')) === 'Hint (3)', 'new round resets the hint allowance to 3');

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
  if (bonus && bonus !== r2.answers[0].toLowerCase()) {
    // clear the partial word, then type a valid bonus word for this rack
    await page.keyboard.press('Escape');
    await tapTiles(bonus);
    await page.click('[data-wt-enter]');
    s = await S();
    ok(s.bonus.indexOf(bonus) !== -1 && s.r === 2 && (await txt('[data-wt-words]')) === '1', `a bonus word (${bonus}) is accepted from the rack`);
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

  /* ---- crafted last round: run-complete overlay ---- */
  const craft = { r: 29, found: [true, false], bonus: ['sin'], rev: [7, 1], hintsRun: 4, hist: [{ r: 28, found: [true, false], bonus: [], rev: [6, 0], hintsRun: 4 }], undos: 2, doneAll: false };
  await page.evaluate(({ k, v }) => localStorage.setItem(k, JSON.stringify(v)), { k: KEY + 'state', v: craft });
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  s = await S();
  ok(s.r === 29 && (await txt('[data-wt-round]')) === '30/30' && (await txt('.wt-slot.is-found')) === '✓ SILENCE', 'crafted round 30 restores with one answer left');
  await type('license');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.doneAll && (await txt('.result__title')) === 'All 30 rounds cleared.', 'clearing round 30 opens the run-complete overlay');
  ok((await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'best')), KEY)) === 30 && (await txt('[data-wt-best]')) === '30', 'best run updates to 30 rounds');
  ok((await page.locator('.result__stat').count()) === 4, 'result overlay lists four stats');
  await page.waitForTimeout(200);
  await shot('result');
  const craftDeck = (await S()).deck.slice();
  await page.locator('.result__actions button', { hasText: 'New run' }).click();
  await page.waitForTimeout(100);
  s = await S();
  ok(s.r === 0 && !s.doneAll && s.undos === 3 && (await page.locator(`${ROOT} .result`).count()) === 0, 'New run from the overlay starts a fresh run');
  ok(s.deck.length === 30 && s.deck.every((i) => craftDeck.indexOf(i) < 0) && s.deck.join() !== craftDeck.join() && (await txt('[data-wt-clue]')) === (await activeRound()).clue, 'New run from the overlay deals 30 fresh rounds from the pool');
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
}
