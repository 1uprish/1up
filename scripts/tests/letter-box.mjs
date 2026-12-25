import { readFileSync } from 'node:fs';
import { fit } from './_lib.mjs';

const DATA = JSON.parse(readFileSync(new URL('../../assets/data/letter-box.json', import.meta.url), 'utf8'));

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="letter-box"]', KEY = '1up:v1:letter-box:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__lb.state);
  const ready = async () => {
    await page.waitForFunction(() => window.__lb && window.__lb.ready && document.querySelectorAll('.lb-tile:not([disabled])').length === 12);
  };
  const type = async (word) => { for (const ch of word) await page.keyboard.press(ch); };
  const tapWord = async (word) => {
    const ring = await page.evaluate(() => window.__lb.ring);
    for (const ch of word) {
      const i = ring.indexOf(ch.toUpperCase());
      await page.click(`.lb-tile[data-ring="${i}"]`);
    }
  };

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await ready();

  /* ---- initial state ---- */
  ok((await page.locator('.lb-tile').count()) === 12, 'twelve letter tiles sit around the box');
  ok((await page.locator('.lb-slot').count()) === 3, 'three word slots render');
  let s = await S();
  ok(s.p === 0 && s.solved.join() === 'false,false,false' && s.undos === 3 && !s.done, 'fresh box 1 with 3 undos');
  ok((await txt('[data-lb-box]')) === `1/${DATA.puzzles.length}`, `box counter shows 1/${DATA.puzzles.length}`);
  ok((await txt('[data-lb-words]')) === '0/3' && (await txt('[data-lb-solved]')) === '0', 'word and solved counters start at zero');
  ok((await txt('.lb-slot.is-active')).startsWith(DATA.puzzles[0].words[0][0].toUpperCase()), 'first slot reveals the opening letter');
  ok(await page.locator('[data-undo]').isDisabled(), 'undo disabled at start');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom})`);
  await shot('initial');

  /* ---- pointer input: tap tiles, press Enter on the keyboard ---- */
  const w1 = DATA.puzzles[0].words;
  await tapWord(w1[0]);
  ok((await txt('.lb-box__word')).replace(/ /g, '').toLowerCase() === w1[0], 'tapping tiles spells the word in the centre box');
  await page.keyboard.press('Enter');
  s = await S();
  ok(s.solved[0] === true && (await txt('[data-lb-words]')) === '1/3', 'pointer + Enter solves word one');
  ok((await txt('.lb-slot.is-solved')).includes(w1[0]), 'solved slot shows the word with a tick');
  ok((await txt('.lb-slot.is-active')).startsWith(w1[1][0].toUpperCase()) && (await txt('.lb-slot.is-active')).endsWith('·'), 'next slot opens with the chained first letter');
  ok(!(await page.locator('[data-undo]').isDisabled()) && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3', 'undo becomes available with 3 left');

  /* ---- keyboard input + refusal reasons ---- */
  await type('HELLO');
  await page.keyboard.press('Enter');
  ok((await txt('[data-status]')).includes('not all around the box'), 'word using letters outside the box is refused');
  await page.keyboard.press('Escape');
  ok((await txt('.lb-box__word')).replace(/ /g, '') === '·'.repeat(w1[1].length), 'Escape clears the typed word');
  await type('HUT');
  await page.keyboard.press('Enter');
  ok((await txt('[data-status]')).includes('not all around the box'), 'letter count limit applies (no T in the box)');
  await page.keyboard.press('Escape');
  await type('HUNG');
  await page.keyboard.press('Backspace');
  ok((await txt('.lb-box__word')).replace(/ /g, '') === 'HUN', 'Backspace deletes the last typed letter');
  await type('G');
  await page.keyboard.press('Enter');
  s = await S();
  ok(s.solved[1] === true && (await txt('[data-lb-words]')) === '2/3', 'keyboard solves word two');
  await type('DUGS');
  await page.keyboard.press('Enter');
  ok((await txt('[data-status]')).includes(`must start with ${w1[2][0].toUpperCase()}`), 'wrong chain letter is refused with the expected letter');
  await page.keyboard.press('Escape');
  await type(w1[2]);
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.done && (await txt('.result__title')) === 'Chain complete.', 'solving all three words opens the result overlay');
  ok((await txt('[data-lb-solved]')) === '1' && (await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'solved')), KEY)) === 1, 'solved total is saved');
  await page.waitForTimeout(200);
  await shot('result');

  /* ---- next box + reload persistence ---- */
  await page.locator('.result__actions button', { hasText: 'Next box' }).click();
  await page.waitForTimeout(80);
  s = await S();
  ok(s.p === 1 && !s.done && s.undos === 3 && s.hist.length === 0, 'Next box opens box 2 with fresh undos');
  ok((await page.locator(`${ROOT} .result`).count()) === 0, 'overlay closes after Next box');
  await type(DATA.puzzles[1].words[0]);
  await page.keyboard.press('Enter');
  await page.click('[data-hint]');
  s = await S();
  ok(s.solved[0] === true && s.hints === 1 && s.rev[1] === 2, 'word one solved and one hint spent on word two');
  ok((await txt('[data-hint]')) === 'Hint (2)', 'Hint shows two left after one is spent');
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  s = await S();
  ok(s.p === 1 && s.solved.join() === 'true,false,false' && s.hints === 1 && s.rev[1] === 2, 'reload restores box, solved word, hint count and revealed letters');
  ok((await txt('[data-lb-words]')) === '1/3' && (await txt('[data-hint]')) === 'Hint (2)', 'reload repaints counters and hints left');
  ok((await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3' && !(await page.locator('[data-undo]').isDisabled()), 'reload keeps the undo budget and history');

  /* ---- undo takes back the last solved word ---- */
  await page.click('[data-undo]');
  s = await S();
  ok(s.solved.join() === 'false,false,false' && s.undos === 2 && s.hist.length === 0, 'undo restores the previous word and spends one undo');
  ok((await txt('[data-lb-words]')) === '0/3' && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '2', 'HUD reflects the undo');
  await page.click('[data-hint]');
  s = await S();
  ok(s.rev[0] === 2 && s.hints === 2 && (await txt('.lb-slot.is-active')).startsWith('SU'), 'hint reveals one more letter of the active word');
  ok((await txt('[data-hint]')) === 'Hint (1)', 'Hint shows one left after two are spent');

  /* ---- hints are limited to 3 per box; fully revealed words must be typed ---- */
  const p3 = DATA.puzzles[3];
  await page.evaluate(({ KEY, state }) => {
    localStorage.setItem(KEY + 'state', JSON.stringify(state));
  }, { KEY, state: { p: 3, solved: [true, true, false], rev: [p3.words[0].length, p3.words[1].length, p3.words[2].length - 1], typed: '', hist: [{ i: 0, rev: 1 }, { i: 1, rev: 1 }], undos: 1, hints: 2, done: false } });
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  ok((await txt('[data-hint]')) === 'Hint (1)', 'saved box with two hints spent shows one left');
  await page.click('[data-hint]');
  s = await S();
  ok(s.solved.join() === 'true,true,false' && s.hints === 3 && s.rev[2] === p3.words[2].length, 'third hint reveals the final letter without filling the word');
  ok(await page.locator('[data-hint]').isDisabled() && (await txt('[data-hint]')) === 'Hint (0)' && (await page.locator('[data-hint]').getAttribute('aria-label')).includes('no hints left'), 'Hint disables at the three-hint limit');
  await page.evaluate(() => document.querySelector('[data-hint]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  s = await S();
  ok(s.solved[2] === false && s.hints === 3 && s.rev[2] === p3.words[2].length, 'extra hint clicks are refused without filling the word');
  await type(p3.words[2]);
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.solved[2] === true && s.done && s.hints === 3, 'typing the fully revealed word completes the box with three hints used');
  await page.locator('.result__actions button', { hasText: 'View box' }).click();
  await page.waitForTimeout(80);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await page.locator('[data-undo]').isDisabled()), 'View box closes the overlay and disables undo');
  await page.click('[data-new]');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.p === 4 && s.undos === 3 && s.hints === 0 && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3', 'Next box resets undos and hints');
  ok((await txt('[data-hint]')) === 'Hint (3)' && !(await page.locator('[data-hint]').isDisabled()), 'Hint allowance resets to three on a new box');

  /* ---- undo limit reached (crafted: 1 undo left, one solved word) ---- */
  const p5 = DATA.puzzles[5];
  await page.evaluate(({ KEY, state }) => localStorage.setItem(KEY + 'state', JSON.stringify(state)), { KEY, state: { p: 5, solved: [true, false, false], rev: [p5.words[0].length, 1, 0], typed: '', hist: [{ i: 0, rev: 1 }], undos: 1, hints: 0, done: false } });
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  await page.click('[data-undo]');
  ok((await page.locator('[data-undo]').getAttribute('data-undo-left')) === '0' && await page.locator('[data-undo]').isDisabled(), 'undo button disables once the budget is spent');
  ok((await S()).solved.join() === 'false,false,false' && (await S()).undos === 0, 'last undo restores the box start');
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  ok((await page.locator('[data-undo]').isDisabled()) && (await S()).undos === 0, 'spent undo budget survives reload');

  /* ---- pointer-only play on mobile, box 6 ---- */
  await page.click('[data-new]');
  await page.waitForTimeout(80);
  const p6 = DATA.puzzles[(await S()).p];
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(180);
  await tapWord(p6.words[0]);
  await page.click('[data-enter]');
  s = await S();
  ok(s.solved[0] === true && (await txt('[data-lb-words]')) === '1/3', 'on-screen Enter word button solves a word by tap only');
  await tapWord(p6.words[1]);
  await page.click('[data-enter]');
  await tapWord(p6.words[2]);
  await shot('mobile');
  await page.click('[data-enter]');
  await page.waitForSelector(`${ROOT} .result`);
  ok((await S()).done && (await txt('.result__title')) === 'Chain complete.', 'tap-only play clears the box');
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw, `390x844: no horizontal overflow (${f.sw} <= ${f.iw})`);
  await page.locator('.result__actions button', { hasText: 'View box' }).click();
  await page.waitForTimeout(100);
  f = await fit(page, ROOT);
  ok(f.bottom <= 844, `390x844: game fits the first screen (bottom ${f.bottom})`);

  /* ---- dark mode ---- */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await page.click('[data-new]');
  await page.waitForTimeout(100);
  await shot('dark');
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
}
