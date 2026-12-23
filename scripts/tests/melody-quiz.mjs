import { fit } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="melody-quiz"]', KEY = '1up:v1:melody-quiz:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__mq.state);
  const ls = (k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), KEY + k);
  const waitPhase = (p, timeout = 6000) => page.waitForFunction((x) => window.__mq.state.phase === x, p, { polling: 'raf', timeout });
  const clickCorrect = async () => { const s = await S(); await page.click(`.mq-choice[data-mq-choice="${s.correctIdx}"]`); };

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} [data-mq-start]`);

  // initial state
  let s = await S();
  ok((await page.locator(ROOT).count()) === 1 && s.total === 15 && new Set(s.melodies).size === 15, 'root renders with 15 uniquely named melodies');
  ok((await txt('[data-mq-start]')) === 'Start quiz' && (await txt('[data-mq-q]')) === '–' && (await txt('[data-mq-streak]')) === '0' && (await txt('[data-mq-best]')) === '0', 'HUD starts idle with Start quiz, no question, streak 0 and best 0');
  ok((await page.locator('.mq-choice').count()) === 0 && (await page.locator('[data-mq-replay]').isDisabled()) && (await page.locator('[data-mq-quit]').isHidden()) && (await page.locator('[data-mq-feed]').isHidden()), 'choices, replay and feedback are inactive before the quiz starts');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no horizontal overflow`);
  await shot('initial');

  // start round
  await page.click('[data-mq-start]');
  s = await S();
  ok(s.phase === 'question' && s.qi === 0 && s.options.length === 4 && new Set(s.options).size === 4 && s.options.includes(s.current), 'Start deals question 1 with four distinct choices including the answer');
  ok((await page.locator('.mq-choice').count()) === 4 && (await page.locator('.mq-choice:enabled').count()) === 4 && (await txt('[data-mq-q]')) === '1/15', 'four enabled choice buttons appear and the HUD reads 1/15');
  ok(s.playing === true && (await page.locator('.mq-panel').getAttribute('class')).includes('is-playing') && (await txt('[data-mq-lab]')) === 'Now playing' && !(await page.locator('[data-mq-replay]').isDisabled()), 'the melody starts and the deck shows Now playing with Replay enabled');
  ok((await txt('[data-mq-status]')) === 'Question 1. Listen, then choose its name.' && !(await page.locator('[data-mq-quit]').isHidden()) && (await txt('[data-mq-start]')) === 'Restart', 'status invites listening, Quit appears and Start becomes Restart');
  const choiceNames = await page.locator('.mq-choice__t').allTextContents();
  ok(choiceNames.join('|') === s.optionNames.join('|'), 'choice labels match the dealt options');
  await shot('question');

  // replay with button and R key
  const p1 = s.plays;
  await page.click('[data-mq-replay]');
  s = await S();
  ok(s.plays === p1 + 1 && s.playing === true, 'Replay plays the melody again');
  await page.waitForTimeout(60);
  await page.keyboard.press('r');
  s = await S();
  ok(s.plays === p1 + 2 && s.playing === true, 'R replays the melody from the keyboard');

  // answer correct with a click
  s = await S();
  const q1name = s.name, q1correct = s.correctIdx;
  await clickCorrect();
  s = await S();
  ok(s.phase === 'feedback' && s.answered === true && s.chosen === q1correct && s.streak === 1 && s.correct === 1 && s.best === 1, 'a correct click raises the streak and correct count to 1');
  ok(!s.playing && (await page.locator('.mq-panel').getAttribute('class')).indexOf('is-playing') === -1, 'answering stops the melody');
  ok((await page.locator('.mq-choice:disabled').count()) === 4 && (await page.locator(`.mq-choice[data-mq-choice="${q1correct}"]`).getAttribute('class')).includes('is-right') && (await txt(`.mq-choice[data-mq-choice="${q1correct}"] .mq-choice__m`)) === '✓', 'choices lock and the right answer gets a tick mark');
  ok(!(await page.locator('[data-mq-feed]').isHidden()) && (await txt('[data-mq-kick]')) === 'Correct' && (await txt('[data-mq-feedtxt]')) === `${q1name}. Streak 1. New best.` && (await txt('[data-mq-next]')) === 'Next melody', 'feedback confirms the answer, streak and new best');
  ok((await txt('[data-mq-streak]')) === '1' && (await txt('[data-mq-best]')) === '1' && (await ls('best')) === 1, 'HUD streak, HUD best and saved best all read 1');
  ok((await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-mq-next'))) === true, 'focus moves to Next melody after answering');
  ok((await txt('[data-mq-lab]')) === 'Question 1 of 15' && (await txt('[data-mq-now]')) === `${q1name} is the answer.`, 'the deck shows the revealed answer');

  // Enter moves on
  await page.keyboard.press('Enter');
  await waitPhase('question');
  s = await S();
  ok(s.qi === 1 && (await txt('[data-mq-q]')) === '2/15' && (await page.locator('[data-mq-feed]').isHidden()) && (await page.locator('.mq-choice:enabled').count()) === 4, 'Enter on the focused Next button loads question 2');
  ok(s.options.includes(s.current) && s.streak === 1, 'question 2 is dealt and the streak carries over');

  // answer wrong with a click
  s = await S();
  const q2name = s.name, q2correct = s.correctIdx, q2wrong = (s.correctIdx + 1) % 4;
  await page.click(`.mq-choice[data-mq-choice="${q2wrong}"]`);
  s = await S();
  ok(s.phase === 'feedback' && s.streak === 0 && s.correct === 1 && s.best === 1 && s.chosen === q2wrong, 'a wrong answer resets the streak and keeps best at 1');
  ok((await txt('[data-mq-streak]')) === '0' && (await txt('[data-mq-kick]')) === 'Not quite' && (await txt('[data-mq-feedtxt]')) === `It was ${q2name}. The streak resets.` && (await ls('best')) === 1, 'feedback names the right tune and the saved best is unchanged');
  ok((await page.locator(`.mq-choice[data-mq-choice="${q2wrong}"]`).getAttribute('class')).includes('is-wrong') && (await txt(`.mq-choice[data-mq-choice="${q2wrong}"] .mq-choice__m`)) === '✕' && (await txt(`.mq-choice[data-mq-choice="${q2correct}"] .mq-choice__m`)) === '✓', 'wrong choice shows a cross and the right choice shows a tick');
  await page.click('[data-mq-next]');
  await waitPhase('question');
  ok((await S()).qi === 2 && (await txt('[data-mq-q]')) === '3/15', 'Next melody moves to question 3');

  // question 3 by keyboard digit
  await page.keyboard.press(String((await S()).correctIdx + 1));
  await waitPhase('feedback');
  s = await S();
  ok(s.streak === 1 && s.correct === 2 && (await txt('[data-mq-kick]')) === 'Correct', 'number key 1-4 answers correctly');

  // finish the round: all remaining answers correct
  for (let q = 3; q < 15; q++) {
    await page.keyboard.press('Enter');
    await waitPhase('question');
    s = await S();
    if (s.qi !== q) { ok(false, `expected question ${q + 1} but got question ${s.qi + 1}`); break; }
    await page.keyboard.press(String(s.correctIdx + 1));
    await waitPhase('feedback');
  }
  s = await S();
  ok(s.qi === 14 && s.phase === 'feedback' && s.correct === 14 && s.streak === 13 && s.best === 13, 'the last question is answered: 14 correct with a 13-answer streak');
  ok((await txt('[data-mq-next]')) === 'See results', 'the final Next button reads See results');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${ROOT} .result`);
  await page.waitForTimeout(420);
  s = await S();
  ok(s.phase === 'over' && (await txt('.result__title')) === '14 of 15 correct' && (await txt('.result__text')) === 'Best streak this round: 13. All-time best streak: 13.', 'result overlay reports 14 of 15 and the streak');
  const rows = await page.locator('.result__stat').allTextContents();
  ok(rows.length === 5 && rows[0].includes('Correct') && rows[0].includes('14 / 15') && rows[1].includes('Best streak') && rows[1].includes('13') && rows[3].includes('Best round') && rows[3].includes('14 / 15') && rows[4].includes('Rounds played') && rows[4].includes('1'), 'result stats list correct count, streaks, best round and rounds played');
  ok((await ls('best')) === 13 && (await ls('bestRound')) === 14 && (await ls('rounds')) === 1 && (await txt('[data-mq-best]')) === '13', 'best streak, best round and rounds played are saved');
  await shot('result');

  // Play again then Quit
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await waitPhase('question');
  s = await S();
  ok(s.qi === 0 && s.streak === 0 && s.correct === 0 && (await txt('[data-mq-q]')) === '1/15' && (await txt('[data-mq-streak]')) === '0' && (await txt('[data-mq-best]')) === '13' && (await page.locator(`${ROOT} .result`).count()) === 0, 'Play again deals a fresh round and keeps the saved best');
  await page.click('[data-mq-quit]');
  await page.waitForTimeout(60);
  s = await S();
  ok(s.phase === 'idle' && (await txt('[data-mq-q]')) === '–' && (await page.locator('.mq-choice').count()) === 0 && (await txt('[data-mq-start]')) === 'Start quiz' && (await page.locator('[data-mq-quit]').isHidden()), 'Quit returns to the idle board');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} [data-mq-start]`);
  ok((await txt('[data-mq-best]')) === '13' && (await S()).phase === 'idle' && (await S()).rounds === 1, 'reload restores the idle board, saved best 13 and rounds played');

  // sound off reminder, restart, quit
  await page.evaluate(() => { window.UP.prefs.sound = false; });
  await page.click('[data-mq-start]');
  s = await S();
  ok(s.phase === 'question' && (await txt('[data-mq-status]')).includes('Sound is off') && s.playing === true, 'with sound off the quiz still runs and the status reminds the player');
  await page.click('.mq-choice[data-mq-choice="' + ((s.correctIdx + 1) % 4) + '"]');
  await waitPhase('feedback');
  ok((await S()).streak === 0 && (await S()).correct === 0, 'answers are still judged with sound off');
  await page.click('[data-mq-quit]');
  await page.evaluate(() => { window.UP.prefs.sound = true; });
  ok((await S()).phase === 'idle' && (await txt('[data-mq-best]')) === '13', 'quitting after the muted round keeps the best at 13');

  // dark theme
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await page.click('[data-mq-start]');
  await waitPhase('question');
  await page.waitForTimeout(120);
  await shot('dark');
  await page.click('[data-mq-quit]');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);

  // mobile: fit in question and feedback, single-column choices, touch answer
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(220);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} [data-mq-start]`);
  await page.waitForTimeout(150);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844 idle: no horizontal overflow and fits the first screen (bottom ${f.bottom})`);
  await page.click('[data-mq-start]');
  await waitPhase('question');
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844 question: choices fit above the fold (bottom ${f.bottom})`);
  const cboxes = await page.locator('.mq-choice').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), Math.round(r.left)]; }));
  ok(cboxes.length === 4 && cboxes.every((b) => b[1] >= 44 && b[0] >= 280) && new Set(cboxes.map((b) => b[2])).size === 1, `mobile choices stack in one column at ${cboxes[0][0]}x${cboxes[0][1]} or more`);
  await page.click(`.mq-choice[data-mq-choice="${(await S()).correctIdx}"]`);
  await waitPhase('feedback');
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844 feedback: board with answer and Next still fits above the fold (bottom ${f.bottom})`);
  ok((await txt('[data-mq-kick]')) === 'Correct' && (await txt('[data-mq-streak]')) === '1', 'tapping the right choice on mobile scores');
  await shot('mobile');
  await page.click('[data-mq-quit]');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} [data-mq-start]`);
  await page.waitForTimeout(150);
  f = await fit(page, ROOT);
  ok(f.bottom <= 844 && (await txt('[data-mq-best]')) === '13' && (await S()).phase === 'idle', 'mobile reload keeps the idle board above the fold and best 13');
}
