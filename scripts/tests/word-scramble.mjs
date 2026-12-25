// Word Scramble — per-game test module (WIP harness + `npm run test`).
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../../assets/js/games/word-scramble.js', import.meta.url), 'utf8');
const WORDS = eval(src.match(/var WORDS = (\[[\s\S]*?\n  \]);/)[1]);
const CATS = eval(src.match(/var CATS = (\[[^\]]+\]);/)[1]);

export default async function ({ page, ok, shot }) {
  const get = (k) => page.evaluate((k) => JSON.parse(localStorage.getItem('1up:v1:word-scramble:' + k) || 'null'), k);
  const state = () => get('state');
  const best = async () => (await get('best')) || 0;
  const wordOf = (s) => WORDS[s.order[s.round]][0];
  const text = async (sel) => (await page.locator(sel).textContent()).trim();
  const inputVal = () => page.locator('[data-input]').inputValue();
  const tiles = () => page.locator('[data-tiles] .wsc-tile').allTextContents();
  const tileClasses = () => page.locator('[data-tiles] .wsc-tile').evaluateAll((els) => els.map((e) => e.className));
  const hintCells = () => page.locator('[data-hint-cells] .wsc-hc').allTextContents();
  const steps = () => page.locator('[data-steps] .wsc-step').allTextContents();
  const msg = () => text('[data-msg]');
  const pointsFromMsg = async () => {
    const m = (await msg()).match(/\+(\d+)/);
    return m ? Number(m[1]) : NaN;
  };
  const fmt = (n) => Number(n).toLocaleString('en-US');
  const allowed = (streakBefore, hints) => {
    const out = new Set();
    const mult = 1 + 0.25 * Math.min(streakBefore, 4);
    for (let speed = 0; speed <= 50; speed += 2) out.add(Math.max(0, Math.round((100 + speed) * mult) - 25 * hints));
    return out;
  };
  const isScrambled = (arr, word) => arr.length === word.length && arr.join('') !== word && arr.slice().sort().join('') === word.split('').sort().join('');
  const waitRound = async (n) => {
    await page.waitForFunction((n) => {
      try {
        const st = JSON.parse(localStorage.getItem('1up:v1:word-scramble:state') || 'null');
        return !!st && st.round === n && st.phase === 'playing';
      } catch (e) { return false; }
    }, n, { timeout: 5000 });
    await page.waitForTimeout(70);
  };

  /* ---------- pool integrity (read from the shipped JS) ---------- */
  ok(WORDS.length >= 300, `word pool has ${WORDS.length} words (300+)`);
  const uniq = new Set(WORDS.map((w) => w[0]));
  ok(uniq.size === WORDS.length, 'no duplicate answers in the pool');
  ok(WORDS.every((w) => /^[A-Z]{4,9}$/.test(w[0])), 'every word is A–Z only, 4–9 letters');
  ok(WORDS.every((w) => typeof w[1] === 'string' && w[1].length >= 12 && !/[!]/.test(w[1])), 'every word has a real clue');
  const catCounts = CATS.map((_, i) => WORDS.filter((w) => w[2] === i).length);
  ok(catCounts.every((n) => n >= 15), `every category is populated (${catCounts.join(' / ')})`);

  /* ---------- initial state ---------- */
  await page.evaluate(() => {
    Object.keys(localStorage).filter((k) => k.startsWith('1up:v1:word-scramble:')).forEach((k) => localStorage.removeItem(k));
  });
  await page.reload({ waitUntil: 'networkidle' });
  ok((await page.locator('[data-game="word-scramble"]').count()) === 1, 'root element renders');
  ok((await page.locator('[data-steps] .wsc-step').count()) === 10, 'ten round steps render');
  ok((await steps()).join('|') === '1|||||||||', 'round 1 is marked as now, the rest pending');
  ok((await page.locator('[data-steps] .is-now').count()) === 1, 'exactly one current step');
  ok((await text('[data-round]')) === '1/10' && (await text('[data-score]')) === '0' && (await text('[data-streak]')) === '0' && (await text('[data-best]')) === '0', 'HUD starts at round 1/10, score 0, streak 0, best 0');

  let s = await state();
  ok(s && s.round === 0 && s.phase === 'playing' && s.order.length === 10 && new Set(s.order).size === 10, 'saved state holds 10 distinct words for the game');
  const w1 = wordOf(s);
  ok((await text('[data-clue]')) === WORDS[s.order[0]][1], 'clue matches the current word');
  ok((await text('[data-cat]')) === CATS[WORDS[s.order[0]][2]], `category tag shows the word category (${await text('[data-cat]')})`);
  ok(isScrambled(await tiles(), w1), `tiles are the word's letters in a different order (${(await tiles()).join('')} ≠ ${w1})`);
  ok((await hintCells()).length === w1.length && (await hintCells()).every((c) => c === '·'), 'hint strip starts blank for every letter');
  ok(!(await page.locator('[data-hint-btn]').isDisabled()) && (await text('[data-hints-left]')) === '3 left', 'hint button starts enabled with 3 hints');
  ok(!(await page.locator('[data-skip]').isDisabled()) && !(await page.locator('[data-input]').isDisabled()) && !(await page.locator('[data-check]').isDisabled()), 'Skip, answer box and Check are enabled');
  ok((await msg()) === '', 'feedback line starts empty');
  await shot('initial');

  /* ---------- round 1: physical keyboard, Backspace, Enter ---------- */
  ok(await page.evaluate(() => document.activeElement === document.body), 'nothing is focused on first load (no mobile keyboard pop-up)');
  await page.keyboard.type(w1.toLowerCase());
  ok((await inputVal()) === w1, `typing anywhere feeds the answer box in capitals (${await inputVal()})`);
  await page.keyboard.press('Backspace');
  ok((await inputVal()) === w1.slice(0, -1), 'Backspace deletes the last letter');
  await page.keyboard.press(w1.slice(-1).toLowerCase());
  ok((await inputVal()) === w1, 'retyping the letter restores the answer');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(140);
  const pts1 = await pointsFromMsg();
  ok((await msg()) === `Correct! +${pts1} points`, `correct feedback shows the points (${await msg()})`);
  s = await state();
  ok(allowed(0, 0).has(pts1) && pts1 > 100, `round 1 score = 100 + speed bonus with ×1 multiplier (${pts1})`);
  ok(s.score === pts1 && s.streak === 1 && s.results[0] === 'ok' && s.phase === 'solved', 'solved state: score, streak and result saved');
  ok((await best()) === pts1 && (await text('[data-best]')) === fmt(pts1), 'best score follows the first solve and is saved');
  ok((await text('[data-score]')) === fmt(pts1) && (await text('[data-streak]')) === '1', 'HUD score and streak update');
  ok((await tiles()).join('') === w1 && (await tileClasses()).every((c) => c.includes('is-ok')), 'tiles snap into the correct order and mark solved');
  ok((await hintCells()).join('') === w1, 'hint strip reveals the full word after solving');
  ok(await page.locator('[data-input]').isDisabled() && await page.locator('[data-check]').isDisabled() && await page.locator('[data-hint-btn]').isDisabled() && await page.locator('[data-skip]').isDisabled(), 'controls lock during the solved feedback');
  await shot('solved');
  await page.keyboard.press('z');
  ok((await inputVal()) === w1, 'letters are ignored while the round is locked');
  await waitRound(1);

  /* ---------- round 2: wrong guess, retry, Check button ---------- */
  s = await state();
  ok(s.round === 1 && (await text('[data-round]')) === '2/10' && (await steps())[0] === '✓', 'round 2 starts and round 1 is ticked');
  ok((await page.locator('[data-steps] .wsc-step').nth(0).getAttribute('class')).includes('is-done'), 'solved step carries the done class');
  ok((await inputVal()) === 'Z' && !(await page.locator('[data-input]').isDisabled()), 'answer box enables for round 2 with the buffered key');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.matches('[data-input]')), 'answer box is focused for the new round on desktop');
  const w2 = wordOf(s);
  ok(w2 !== w1 && isScrambled(await tiles(), w2), `round 2 word differs and is scrambled (${w2})`);
  ok((await inputVal()) === 'Z', 'a key typed during the solved feedback is buffered into the next round, not dropped');
  await page.keyboard.press('Backspace');
  ok((await inputVal()) === '', 'Backspace clears the buffered letter');
  const shuffled2 = s.shuffled;
  await page.keyboard.type(shuffled2.toLowerCase());
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  ok((await msg()) === 'Not quite. Try again.', 'wrong answer gets visible feedback');
  ok((await page.locator('[data-input]').getAttribute('class')).includes('is-bad'), 'answer box marks the wrong attempt');
  ok((await text('[data-status]')).includes('Not quite'), 'wrong answer is announced to screen readers');
  s = await state();
  ok(s.score === pts1 && s.streak === 1 && s.results[1] === '' && s.phase === 'playing', 'wrong answer keeps score, streak and round alive');
  ok((await inputVal()) === shuffled2, 'wrong answer stays in the box so it can be edited');
  await page.fill('[data-input]', w2.toLowerCase());
  ok((await inputVal()) === w2, 'filling the box lower-case is converted to capitals');
  await page.click('[data-check]');
  await page.waitForTimeout(140);
  const pts2 = await pointsFromMsg();
  ok(allowed(1, 0).has(pts2), `round 2 score uses the ×1.25 streak multiplier (${pts2})`);
  ok(!allowed(0, 0).has(pts2) || pts2 > 150, 'streak multiplier pays more than the clean ×1 maximum when applicable');
  s = await state();
  ok(s.score === pts1 + pts2 && s.streak === 2 && s.results[1] === 'ok', 'score adds up and streak reaches 2');
  ok((await best()) === s.score, 'best score tracks the new total');
  await waitRound(2);

  /* ---------- round 3: 3 hints for the whole run, −25 per hint on that word ---------- */
  s = await state();
  ok(s.round === 2 && s.hintsRun === 0 && (await text('[data-round]')) === '3/10' && (await steps())[1] === '✓', 'round 3 starts with two rounds ticked and 3 run hints');
  const w3 = wordOf(s);
  const score3 = s.score;
  await page.click('[data-hint-btn]');
  await page.waitForTimeout(60);
  await page.click('[data-hint-btn]');
  await page.waitForTimeout(60);
  let hc = await hintCells();
  ok(hc[0] === w3[0] && hc[1] === w3[1] && hc.slice(2).every((c) => c === '·'), `two hints reveal the first two letters (${hc.join('')})`);
  s = await state();
  ok(s.hintsUsed === 2 && s.hintsRun === 2 && (await text('[data-hints-left]')) === '1 left', 'hint counter tracks 1 left for the game after two hints');
  ok((await text('[data-msg]')).startsWith('Hint: ' + w3[0] + ' ' + w3[1]), 'hint feedback is shown in the feedback line');
  ok(s.score === score3, 'hint cost is not deducted from the running score');
  await page.keyboard.type(w3.toLowerCase());
  ok((await inputVal()) === w3, 'typing continues after using hints');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(140);
  const pts3 = await pointsFromMsg();
  ok(allowed(2, 2).has(pts3), `two hints and a ×1.5 streak give the expected score (${pts3})`);
  ok(pts3 <= Math.round(150 * 1.5) - 50 && pts3 >= 100, `hint deduction of 25 × 2 is applied (${pts3})`);
  s = await state();
  ok(s.score === score3 + pts3 && s.streak === 3 && s.hintsRun === 2 && s.results[2] === 'ok', 'hinted solve adds points and moves the streak to 3');
  await waitRound(3);
  s = await state();
  ok(s.round === 3 && s.hintsUsed === 0 && s.hintsRun === 2 && (await text('[data-hints-left]')) === '1 left', 'a new round resets per-word reveals but not the run hint budget');

  /* ---------- round 4: Skip costs the round and resets the streak ---------- */
  s = await state();
  ok(s.round === 3 && (await text('[data-round]')) === '4/10', 'round 4 starts');
  const w4 = wordOf(s);
  const score4 = s.score;
  await page.click('[data-skip]');
  await page.waitForTimeout(120);
  ok((await msg()) === `Skipped. The word was ${w4}.`, 'skip feedback reveals the skipped word');
  s = await state();
  ok(s.results[3] === 'skip' && s.phase === 'skipped' && s.streak === 0 && s.score === score4, 'skip records a miss, resets streak, scores nothing');
  ok((await tiles()).join('') === w4 && (await tileClasses()).every((c) => c.includes('is-miss')), 'skipped tiles show the answer marked as missed');
  ok((await hintCells()).join('') === w4 && (await steps())[3] === '✕', 'hint strip and round step show the skipped word');
  ok((await text('[data-streak]')) === '0', 'HUD streak drops to 0 on skip');
  await waitRound(4);

  /* ---------- round 5: hint, reload persistence, then solve ---------- */
  s = await state();
  ok(s.round === 4 && (await text('[data-round]')) === '5/10' && (await steps())[3] === '✕', 'round 5 starts and round 4 is marked skipped');
  const w5 = wordOf(s);
  const score5 = s.score;
  const scoreStep4 = (await steps()).filter((t) => t === '✓').length;
  ok(scoreStep4 === 3, 'three solved steps after the skip');
  await page.click('[data-hint-btn]');
  await page.waitForTimeout(120);
  const saved5 = await state();
  ok(saved5.round === 4 && saved5.hintsUsed === 1 && saved5.hintsRun === 3 && saved5.shuffled === s.shuffled && saved5.elapsed >= 0, 'third run hint persists the round with elapsed time');
  ok(await page.locator('[data-hint-btn]').isDisabled() && (await text('[data-hints-left]')) === '0 left', 'hint button disables once all 3 run hints are spent');
  await page.reload({ waitUntil: 'networkidle' });
  s = await state();
  ok(s.round === 4 && wordOf(s) === w5 && s.hintsUsed === 1 && s.hintsRun === 3 && s.score === score5 && s.streak === 0, 'reload restores the same round, hint counts, score and streak');
  ok((await tiles()).join('') === saved5.shuffled && isScrambled(await tiles(), w5), 'reload keeps the same shuffled tile order');
  let hc5 = await hintCells();
  ok(hc5[0] === w5[0] && hc5.slice(1).every((c) => c === '·') && (await text('[data-hints-left]')) === '0 left' && await page.locator('[data-hint-btn]').isDisabled(), 'reload restores the revealed hint letter and keeps hints exhausted');
  await page.evaluate(() => document.querySelector('[data-hint-btn]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  ok((await state()).hintsRun === 3 && (await state()).hintsUsed === 1 && (await hintCells())[1] === '·', 'extra hint clicks are refused after the run budget is spent');
  ok((await page.locator('[data-steps] .is-done').count()) === 3 && (await steps())[4] === '5', 'reload restores round progress (steps and current marker)');
  ok((await best()) === saved5.score || (await best()) > 0, 'reload keeps the best score');
  ok((await text('[data-score]')) === fmt(score5), 'reload keeps the HUD score');
  await page.keyboard.type(w5.toLowerCase());
  ok((await inputVal()) === w5, 'typing works after a reload (box starts unfocused)');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(140);
  const pts5 = await pointsFromMsg();
  ok(allowed(0, 1).has(pts5), `post-reload solve with one hint scores base + speed − 25 at ×1 (${pts5})`);
  s = await state();
  ok(s.score === score5 + pts5 && s.streak === 1 && s.results[4] === 'ok', 'post-reload solve adds to the saved score');
  await waitRound(5);

  /* ---------- New game resets the run but keeps the best ---------- */
  const bestBefore = await best();
  s = await state();
  ok(s.round === 5 && (await text('[data-round]')) === '6/10', 'round 6 reached');
  await page.click('[data-new]');
  await page.waitForTimeout(120);
  s = await state();
  ok(s.round === 0 && s.score === 0 && s.streak === 0 && s.hintsRun === 0 && s.hintsUsed === 0 && s.phase === 'playing' && s.results.every((r) => r === ''), 'New game resets round, score, streak, hints and progress');
  ok((await text('[data-hints-left]')) === '3 left' && !(await page.locator('[data-hint-btn]').isDisabled()), 'New game restores the 3-hint run budget');
  ok(s.order.length === 10 && new Set(s.order).size === 10, 'New game draws ten distinct words');
  ok((await best()) === bestBefore && bestBefore > 0 && (await text('[data-best]')) === fmt(bestBefore), 'New game keeps the saved best score');
  ok((await text('[data-score]')) === '0' && (await text('[data-round]')) === '1/10' && (await steps()).join('|') === '1|||||||||', 'HUD and steps reset cleanly');
  ok((await msg()) === '' && (await inputVal()) === '', 'feedback and answer box are cleared');
  ok(isScrambled(await tiles(), wordOf(s)), 'fresh tiles are scrambled');

  /* ---------- 1280×800 fold, dark theme ---------- */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(200);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(80);
  const lap = await page.evaluate(() => {
    const root = document.querySelector('[data-game="word-scramble"]');
    const r = root.getBoundingClientRect();
    return { overflow: document.documentElement.scrollWidth - window.innerWidth, bottom: Math.round(r.bottom + window.scrollY), vh: window.innerHeight };
  });
  ok(lap.overflow <= 0, `no horizontal overflow at 1280×800 (${lap.overflow})`);
  ok(lap.bottom <= lap.vh, `whole game is above the fold at 1280×800 (bottom ${lap.bottom} / ${lap.vh})`);
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(260);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  await page.click('[data-hint-btn]');
  await page.waitForTimeout(100);
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);

  /* ---------- mobile layout ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(160);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(80);
  await page.click('[data-new]');
  await page.waitForTimeout(150);
  const mob = await page.evaluate(() => {
    const root = document.querySelector('[data-game="word-scramble"]');
    const r = root.getBoundingClientRect();
    const tiles = [...root.querySelectorAll('.wsc-tile')].map((e) => e.getBoundingClientRect());
    const ctrls = [...root.querySelectorAll('.wsc-input, .wsc-check, .wsc-actions .btn')].map((e) => e.getBoundingClientRect());
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      bottom: Math.round(r.bottom + window.scrollY),
      vh: window.innerHeight,
      minCtrl: Math.round(Math.min(...ctrls.map((b) => b.height))),
      tileOverflow: Math.max(...tiles.map((t) => Math.round(t.right - r.right))),
      tileRows: new Set(tiles.map((t) => Math.round(t.top))).size,
      tileCount: tiles.length,
    };
  });
  ok(mob.overflow <= 0, `no horizontal overflow at 390px (${mob.overflow})`);
  ok(mob.bottom <= mob.vh, `whole game is above the fold at 390×844 (bottom ${mob.bottom} / ${mob.vh})`);
  ok(mob.minCtrl >= 38, `inputs and buttons stay tappable on mobile (min height ${mob.minCtrl})`);
  ok(mob.tileOverflow <= 0 && mob.tileRows === 1, `shuffled tiles fit on one row on mobile (${mob.tileCount} tiles, ${mob.tileRows} row)`);
  await shot('mobile');

  /* ---------- play all ten rounds on mobile → result overlay ---------- */
  let guard = 0;
  while (guard++ < 30 && (await page.locator('.result__title').count()) === 0) {
    const st = await state();
    if (st.phase === 'playing') {
      const w = wordOf(st);
      await page.keyboard.type(w.toLowerCase());
      await page.keyboard.press('Enter');
      await page.waitForTimeout(140);
      const t = await tileClasses();
      ok(t.length === w.length && t.every((c) => c.includes('is-ok')), `round ${st.round + 1} solved on mobile (${w})`);
    }
    await page.waitForTimeout(960);
  }
  ok((await page.locator('.result__title').count()) === 1, 'ten solved rounds open the final overlay');
  s = await state();
  const okN = s.results.filter((r) => r === 'ok').length;
  ok(okN === 10 && (await text('.result__title')) === 'Clean sweep.', `all-correct game is titled Clean sweep (${okN}/10)`);
  ok((await text('.result__kicker')).toLowerCase().includes('10 of 10'), `overlay kicker counts 10 of 10 (${await text('.result__kicker')})`);
  ok((await text('.result__text')).includes('You solved 10 of 10 words') && (await text('.result__text')).includes('new best score'), `overlay text reports the clean game and new best (${await text('.result__text')})`);
  const statRows = (await page.locator('.result__stat').allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim());
  ok(statRows.some((t) => t.includes(fmt(s.score))) && statRows.some((t) => t.includes('10 / 10')) && statRows.some((t) => t.includes(fmt(s.score))) && statRows.some((t) => /Hints used\s*0/.test(t)), `overlay stats list score, correct count, best and hints used (${statRows.join(' / ')})`);
  ok((await best()) === s.score && s.phase === 'done' && (await text('[data-round]')) === '10/10', 'final score is saved as best and round shows 10/10');
  ok((await page.locator('.result .btn--primary').textContent()).trim() === 'Play again', 'overlay offers Play again');
  await shot('result');

  const finalScore = s.score;
  await page.keyboard.press('a');
  await page.keyboard.press('z');
  await page.waitForTimeout(60);
  ok((await state()).score === finalScore && (await page.locator('.result__title').count()) === 1 && (await state()).round === 9, 'letters are ignored while the result overlay is open');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('btn--primary')), 'result overlay focuses its primary action');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(160);
  s = await state();
  ok((await page.locator('.result').count()) === 0 && s.round === 0 && s.score === 0 && s.phase === 'playing', 'Play again starts a fresh ten-round game');
  ok((await best()) === finalScore && (await text('[data-best]')) === fmt(finalScore), 'Play again keeps the best score');
  ok((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, 'no horizontal overflow after replaying on mobile');
}
