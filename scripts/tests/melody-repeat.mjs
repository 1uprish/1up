import { fit } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="melody-repeat"]', KEY = '1up:v1:melody-repeat:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__mr.state);
  const KB = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k'];
  const ls = (k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), KEY + k);
  const waitPhase = (phase, timeout = 8000) => page.waitForFunction((p) => window.__mr.state.phase === p, phase, { polling: 'raf', timeout });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .mr-key`);

  // initial state
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.mr-key').count()) === 8 && (await page.locator('.mr-lvl').count()) === 3, 'root renders with eight keys and three levels');
  ok((await txt('[data-mr-round]')) === '–' && (await txt('[data-mr-len]')) === '–' && (await txt('[data-mr-best]')) === '0' && (await txt('[data-mr-start]')) === 'Start', 'HUD starts idle with no round, no notes and best 0');
  ok((await page.locator('.mr-lvl[data-mr-level="0"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('.mr-pip').count()) === 3, 'Easy is selected and shows three empty pips');
  ok((await page.locator('.mr-key__n').allTextContents()).join(' ') === 'C D E F G A B C5', 'keys are labelled C through C5');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no horizontal overflow`);
  await shot('initial');

  // free play with pointer and keyboard
  await page.click('.mr-key[data-mr-key="0"]');
  ok((await txt('[data-mr-status]')) === 'Free play: C.' && (await page.locator('.mr-key[data-mr-key="0"]').getAttribute('class')).includes('is-down'), 'clicking C plays it and shows the pressed mark');
  await page.keyboard.press('s');
  ok((await txt('[data-mr-status]')) === 'Free play: D.' && (await page.locator('.mr-key[data-mr-key="1"]').getAttribute('class')).includes('is-down'), 'keyboard S plays D');

  // start round 1 on Easy, real keyboard replay
  await page.click('[data-mr-start]');
  let s = await S();
  ok(s.phase === 'watch' && s.round === 1 && s.seq.length === 3 && (await txt('[data-mr-round]')) === '1' && (await txt('[data-mr-len]')) === '3' && (await txt('[data-mr-start]')) === 'Restart', 'Start begins round 1 with a 3-note melody');
  ok((await txt('[data-mr-status]')) === 'Round 1. Listen: 3 notes.', 'status asks the player to listen');
  await page.keyboard.press('a');
  ok((await S()).phase === 'watch' && (await S()).idx === 0 && (await txt('[data-mr-status]')) === 'Watch the melody first.', 'keys pressed during playback are ignored with a hint');
  let lit = false;
  for (let i = 0; i < 12 && !lit; i++) { lit = (await page.locator('.mr-key.is-lit').count()) > 0; if (!lit) await page.waitForTimeout(120); }
  ok(lit, 'keys light up one at a time while the melody plays');
  await waitPhase('repeat');
  s = await S();
  const seq1 = s.seq;
  ok(s.idx === 0 && (await txt('[data-mr-status]')) === 'Your turn. Repeat 3 notes.', 'playback hands over to the player');
  await page.keyboard.press(KB[seq1[0]]);
  await page.keyboard.press(KB[seq1[1]]);
  ok((await S()).phase === 'repeat' && (await page.locator('.mr-pip.is-on').count()) === 2 && (await page.locator('.mr-key[data-mr-key="' + seq1[1] + '"]').getAttribute('class')).includes('is-down'), 'two correct keys fill two pips and flash the key');
  await page.keyboard.press(KB[seq1[2]]);
  s = await S();
  ok(s.phase === 'wait' && (await txt('[data-mr-status]')).startsWith('Round 1 complete: 3 notes') && (await page.locator('.mr-pip.is-on').count()) === 3, 'completing the melody finishes round 1');
  ok((await txt('[data-mr-best]')) === '3' && (await ls('bests')).easy === 3 && (await ls('best')) === 3, 'best streak 3 is shown and saved');
  await waitPhase('watch');
  s = await S();
  ok(s.round === 2 && s.seq.length === 4 && s.seq.slice(0, 3).join(',') === seq1.join(',') && (await txt('[data-mr-len]')) === '4', 'round 2 grows the same melody by one note at the end');
  await waitPhase('repeat');
  s = await S();
  await page.keyboard.press(KB[s.seq[0]]);
  await page.keyboard.press(KB[s.seq[1]]);
  ok((await S()).idx === 2 && (await S()).phase === 'repeat', 'round 2 replays its first two notes from memory');
  const want = s.seq[2], wrong = (want + 2) % 8;
  await page.keyboard.press(KB[wrong]);
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.phase === 'over' && (await ls('bests')).easy === 3, 'a wrong key ends the run and leaves the best at 3');
  ok((await txt('.result__title')) === 'Streak of 3', 'result title reports the streak of 3');
  ok((await txt('.result__text')) === `You pressed ${s.names[wrong]} instead of ${s.names[want]}. New best for Easy.`, 'result text names the wrong and expected keys and the new best');
  const dl = await page.locator('.result__stat').allTextContents();
  ok(dl.length === 4 && dl[0].includes('Longest streak') && dl[0].includes('3') && dl[1].includes('Best on Easy') && dl[2].includes('Overall best') && dl[3].includes('Round reached') && dl[3].includes('2'), 'result stats show streak, per-level best, overall best and round reached');
  ok((await page.locator('.mr-key[data-mr-key="' + wrong + '"]').getAttribute('class')).includes('is-bad') && (await page.locator('.mr-key[data-mr-key="' + wrong + '"] .mr-key__d').textContent()) === '✕', 'the wrong key keeps a cross mark as a non-colour cue');
  await page.waitForTimeout(400);
  await shot('result');

  // Play again resets to round 1; failing a first note gives a zero streak
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(80);
  s = await S();
  ok(s.phase === 'watch' && s.round === 1 && s.seq.length === 3 && (await page.locator(`${ROOT} .result`).count()) === 0, 'Play again restarts at round 1 with a fresh 3-note melody');
  await waitPhase('repeat');
  s = await S();
  await page.keyboard.press(KB[(s.seq[0] + 1) % 8]);
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'Melody got away' && (await txt('.result__text')) === `You pressed ${s.names[(s.seq[0] + 1) % 8]} instead of ${s.names[s.seq[0]]}.`, 'missing the first note shows a zero-streak result without a new best');
  const dl2 = await page.locator('.result__stat').allTextContents();
  ok(dl2[0].includes('Longest streak') && dl2[0].includes('0') && dl2[2].includes('Overall best') && dl2[2].includes('3'), 'zero-streak result keeps the saved best of 3');
  await page.locator('.result__actions button', { hasText: 'Change level' }).click();
  await page.waitForTimeout(80);
  ok((await S()).phase === 'idle' && (await txt('[data-mr-round]')) === '–' && (await txt('[data-mr-start]')) === 'Start' && (await txt('[data-mr-best]')) === '3', 'Change level returns to idle and keeps the best');

  // levels
  await page.click('.mr-lvl[data-mr-level="2"]');
  ok((await page.locator('.mr-lvl[data-mr-level="2"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('.mr-pip').count()) === 5 && (await txt('[data-mr-best]')) === '0', 'Hard starts at five notes and has its own best');
  ok((await ls('level')) === 2 && (await txt('[data-mr-status]')).startsWith('Hard level. Melodies start at 5 notes.'), 'level choice is saved and described in the status');
  await page.click('.mr-lvl[data-mr-level="0"]');
  ok((await txt('[data-mr-best]')) === '3' && (await page.locator('.mr-pip').count()) === 3, 'returning to Easy shows its saved best of 3');

  // sound off path + Space start, then reload persistence
  await page.evaluate(() => { window.UP.prefs.sound = false; if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await page.keyboard.press('Space');
  s = await S();
  ok(s.phase === 'watch' && s.round === 1 && (await txt('[data-mr-status]')) === 'Round 1. Sound is off. Watch the keys: 3 notes.', 'Space starts a round and the status notes that sound is off');
  await waitPhase('repeat');
  s = await S();
  await page.keyboard.press(KB[(s.seq[0] + 3) % 8]);
  await page.waitForSelector(`${ROOT} .result`);
  ok((await S()).phase === 'over', 'the round still plays and judges with sound off');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .mr-key`);
  await page.evaluate(() => { window.UP.prefs.sound = true; });
  ok((await txt('[data-mr-best]')) === '3' && (await page.locator('.mr-lvl[data-mr-level="0"]').getAttribute('aria-pressed')) === 'true' && (await S()).phase === 'idle', 'reload restores the Easy level, best streak 3 and an idle board');

  // dark theme
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);

  // mobile: layout, tap targets, pointer replay
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(220);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and fits the first screen (bottom ${f.bottom})`);
  const boxes = await page.locator('.mr-key').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), Math.round(r.top)]; }));
  ok(boxes.every((b) => b[0] >= 60 && b[1] >= 60) && new Set(boxes.map((b) => b[2])).size === 2, `mobile keys sit in two rows of four, each at least ${Math.min(...boxes.map((b) => b[0]))}x${Math.min(...boxes.map((b) => b[1]))}`);
  await shot('mobile');
  await page.click('.mr-key[data-mr-key="2"]');
  ok((await txt('[data-mr-status]')) === 'Free play: E.', 'tapping E on mobile plays the note');
  await page.click('[data-mr-start]');
  await waitPhase('repeat');
  s = await S();
  for (const n of s.seq) await page.click('.mr-key[data-mr-key="' + n + '"]');
  ok((await S()).phase === 'wait' && (await txt('[data-mr-status]')).startsWith('Round 1 complete: 3 notes') && (await txt('[data-mr-best]')) === '3', 'tapping the three lit keys repeats the melody on mobile');
  await waitPhase('watch');
  ok((await S()).round === 2 && (await page.locator('.mr-pip').count()) === 4, 'mobile round 2 shows four pips');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .mr-key`);
  await page.waitForTimeout(150);
  f = await fit(page, ROOT);
  ok(f.bottom <= 844 && (await S()).phase === 'idle', 'reload on mobile returns to the idle board above the fold');
}
