// Per-game test module for Falling Words. Runs inside the WIP harness and inside `npm run test`.
export default async function ({ page, ok, shot }) {
  const rootSel = '[data-game="falling-words"]';
  const T = (sel) => page.locator(sel).first().textContent().then((s) => (s || '').trim());
  const num = (s) => Number(String(s).replace(/[^\d]/g, '') || 0);
  const state = () => page.locator(rootSel).getAttribute('data-state');
  const words = () => page.locator('[data-words] .fw-word').allTextContents();
  const locked = () => page.locator('[data-words] .fw-word.is-locked').allTextContents();
  const storeVal = (k) => page.evaluate((key) => JSON.parse(localStorage.getItem('1up:v1:falling-words:' + key) || 'null'), k);
  const clickAt = async (sel) => {
    const b = await page.locator(sel).first().boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  };
  const wrongKey = (ws, avoid) => {
    const firsts = ws.map((w) => w.charAt(0));
    const pool = 'zxqjvkw'.split('').filter((c) => firsts.indexOf(c) < 0 && c !== avoid);
    return pool[0] || 'x';
  };
  const unlock = async () => { if ((await locked()).length) await page.keyboard.press('Backspace'); };
  const firstWordY = () => page.locator('[data-words] .fw-word').first().boundingBox().then((b) => (b ? b.y : -1));
  const waitWords = (n, timeout = 9000) =>
    page.waitForFunction((k) => document.querySelectorAll('[data-words] .fw-word').length >= k, n, { timeout });

  ok((await page.locator(rootSel).count()) === 1, 'root renders once');
  ok((await state()) === 'ready', 'starts on the start screen');
  ok((await T('[data-score]')) === '0' && (await T('[data-level]')) === '1' && (await T('[data-best]')) === '–', 'HUD starts at 0 points, level 1, no best');
  ok((await page.locator('[data-lives]').getAttribute('aria-label')) === '3 lives' && (await page.locator('.fw-life:not(.is-lost)').count()) === 3, 'three lives shown as filled pips');
  ok(await page.locator('[data-start]').isVisible() && (await page.locator('[data-begin]').isVisible()), 'start overlay and Start button are visible');
  ok(await page.locator('[data-pause]').isDisabled(), 'pause is disabled on the start screen');
  const fieldBox = await page.locator('[data-field]').boundingBox();
  ok(fieldBox && fieldBox.height >= 360 && fieldBox.height <= 420, `desktop field height is 360–420px (${Math.round(fieldBox.height)})`);
  ok((await words()).length === 0 && (await page.locator('.fw-overlay .result').count()) === 0, 'no words or overlay before the start');
  await shot('initial');

  /* Start by typing a letter (no click): the launch key does not count as a keystroke. */
  await page.keyboard.press('x');
  await page.waitForTimeout(140);
  ok((await state()) === 'playing', 'typing a letter starts the run without clicking');
  ok(!(await page.locator('[data-start]').isVisible()), 'start overlay hides when playing');
  ok(await page.evaluate(() => document.activeElement === document.querySelector('.fw-input')), 'typing input receives focus on start');
  await waitWords(1, 3000);
  let ws = await words();
  ok(ws.length === 1 && /^[a-z]{3,4}$/.test(ws[0]), `first word drops straight away at level 1 (${ws[0]})`);
  ok((await T('[data-acc]')) === '100%', 'launch key does not count as a miss');
  const y1 = await firstWordY();
  await page.waitForTimeout(500);
  const y2 = await firstWordY();
  ok(y2 > y1 + 4, `word falls over time (${Math.round(y1)} → ${Math.round(y2)})`);
  await waitWords(2, 5000);
  ws = await words();
  ok(new Set(ws.map((w) => w.charAt(0))).size === ws.length, 'active words start with different letters');
  ok((await page.evaluate(() => window.scrollY)) === 0, 'typing does not scroll the page');

  /* A wrong letter with nothing locked is a miss: no lock, no score, accuracy drops. */
  const wk = wrongKey(ws, '');
  await page.keyboard.press(wk);
  await page.waitForTimeout(60);
  ok((await locked()).length === 0 && (await words()).length === ws.length, 'wrong letter with no lock changes nothing on the field');
  ok((await T('[data-score]')) === '0' && (await T('[data-acc]')) === '0%', `miss scores nothing and lowers accuracy (${await T('[data-acc]')})`);

  /* Clear the first word: it bursts, scores length × 10, best is saved live. */
  const w1 = ws[0];
  await page.keyboard.type(w1, { delay: 20 });
  await page.waitForTimeout(90);
  ok(!(await words()).includes(w1), `typing a word clears it from the field (${w1})`);
  ok(num(await T('[data-score]')) === w1.length * 10, `cleared word scores length × 10 (${await T('[data-score]')} for ${w1})`);
  ok((await storeVal('best')) === w1.length * 10 && Number(await T('[data-best]')) === w1.length * 10, 'best score saved and shown in the HUD');
  ok((await T('[data-combo]')).indexOf('Streak') === 0 && /1$/.test(await T('[data-combo]')), `combo readout shows streak 1 (${await T('[data-combo]')})`);

  /* Lock-on, prefix highlight, wrong letter breaks the lock. */
  await waitWords(1, 6000);
  ws = await words();
  const wA = ws[0];
  const accBefore = await T('[data-acc]');
  await page.keyboard.press(wA.charAt(0));
  await page.waitForTimeout(60);
  ok((await locked()).length === 1 && (await locked())[0] === wA, `first letter locks the matching word (${wA})`);
  ok((await page.locator('[data-words] .fw-word.is-locked .fw-c.is-typed').count()) === 1, 'locked word highlights the typed prefix');
  await page.keyboard.press(wrongKey(ws, wA.charAt(1)));
  await page.waitForTimeout(60);
  ok((await locked()).length === 0 && (await page.locator('[data-words] .fw-c.is-typed').count()) === 0, 'wrong letter breaks the lock and clears the prefix');
  ok((await T('[data-acc]')) !== accBefore, 'wrong letter is counted as a miss');
  const beforeA = num(await T('[data-score]'));
  await page.keyboard.type(wA, { delay: 20 });
  await page.waitForTimeout(90);
  ok(!(await words()).includes(wA) && num(await T('[data-score]')) === beforeA + wA.length * 10, `word is cleared after the lock broke (${wA})`);

  /* Backspace drops a lock with no penalty. */
  await waitWords(1, 6000);
  ws = await words();
  await page.keyboard.press(ws[0].charAt(0));
  await page.waitForTimeout(50);
  ok((await locked()).length === 1 && (await page.locator('[data-words] .fw-c.is-typed').count()) === 1, 'letter locks a word again');
  const accC = await T('[data-acc]');
  await page.keyboard.press('Backspace');
  await page.waitForTimeout(50);
  ok((await locked()).length === 0 && (await page.locator('[data-words] .fw-c.is-typed').count()) === 0 && (await T('[data-acc]')) === accC, 'Backspace drops the lock without changing accuracy');

  /* Pause and resume. */
  await waitWords(1, 6000);
  await page.keyboard.press('Escape');
  ok((await state()) === 'paused' && (await page.locator('[data-pausebox]').isVisible()), 'Esc pauses and shows the pause overlay');
  ok((await T('[data-pause-t]')) === 'Resume', 'pause button offers Resume while paused');
  const yP = await firstWordY();
  const accP = await T('[data-acc]');
  const wsP = await words();
  for (const ch of wsP[0]) if (ch !== 'p') await page.keyboard.press(ch);
  await page.waitForTimeout(500);
  ok((await state()) === 'paused' && (await T('[data-acc]')) === accP, 'typing is ignored while paused');
  const yP2 = await firstWordY();
  ok(Math.abs(yP2 - yP) < 0.6, `words stop falling while paused (${Math.round(yP)} → ${Math.round(yP2)})`);
  await shot('paused');
  await page.keyboard.press('p');
  ok((await state()) === 'playing', 'P resumes a paused game');
  await page.keyboard.press('P');
  ok((await state()) === 'paused', 'Shift+P pauses a running game');
  await page.keyboard.press('Escape');
  ok((await state()) === 'playing', 'Esc resumes again');
  await page.waitForTimeout(350);
  ok((await firstWordY()) > yP2 + 2, 'words fall again after resuming');

  /* Clear words until level 2 (6 words per level). */
  await unlock();
  let guard = 0;
  while (Number(await T('[data-level]')) < 2 && guard++ < 8) {
    await waitWords(1, 8000);
    await unlock();
    const list = await words();
    await page.keyboard.type(list[0], { delay: 16 });
    await page.waitForTimeout(50);
  }
  ok((await T('[data-level]')) === '2' && (await state()) === 'playing', `six cleared words reach level 2 (level ${await T('[data-level]')})`);
  ok((await page.locator('[data-lives]').getAttribute('aria-label')) === '3 lives', 'no lives lost while clearing words');
  const comboText = await T('[data-combo]');
  ok(/×2 combo/.test(comboText), `combo of six raises the multiplier to ×2 (${comboText})`);

  /* Stop typing: words hit the danger line, lives drop, then game over. */
  await page.waitForFunction(() => document.querySelector('[data-lives]').getAttribute('aria-label') === '2 lives', null, { timeout: 30000 });
  ok((await page.locator('.fw-life:not(.is-lost)').count()) === 2 && (await page.locator('.fw-life.is-lost').count()) === 1, 'a word touching the danger line costs one life (one hollow pip)');
  ok((await state()) === 'playing' && (await T('[data-combo]')) === '', 'losing a life resets the combo and the run continues');
  await page.locator('.fw-overlay .result__title').waitFor({ state: 'visible', timeout: 40000 });
  ok((await state()) === 'over', 'losing the last life ends the run');
  const title = await T('.fw-overlay .result__title');
  const finalScore = num(title);
  ok(/points$/.test(title) && finalScore > 0, `game-over overlay shows the score (${title})`);
  const stats = (await page.locator('.fw-overlay .result__stat').allTextContents()).join(' | ');
  ok(/Best/.test(stats) && /Words cleared\s*6/.test(stats) && /WPM\s*\d+/.test(stats) && /Accuracy\s*\d+%/.test(stats) && /Level reached\s*2/.test(stats), `game-over stats list best, words, WPM, accuracy and level (${stats})`);
  ok((await T('.fw-overlay .result__kicker')).indexOf('New best') === 0, 'game-over overlay marks the new best');
  ok((await storeVal('best')) === finalScore, 'best score saved at game over');
  const fit = await page.evaluate(() => {
    const g = document.querySelector('[data-game="falling-words"]').getBoundingClientRect();
    const p = document.querySelector('.fw-overlay .result__panel').getBoundingClientRect();
    return { top: Math.round(p.top), bottom: Math.round(p.bottom), left: Math.round(p.left - g.left), right: Math.round(g.right - p.right), vh: window.innerHeight };
  });
  ok(fit.top >= 0 && fit.bottom <= fit.vh && fit.left >= -1 && fit.right >= -1, `result panel stays on screen within the game width (${JSON.stringify(fit)})`);
  await page.waitForTimeout(320);
  await shot('over');

  /* Play again, restart button, reload persistence. */
  await clickAt('.fw-overlay .btn--primary');
  await page.waitForTimeout(160);
  ok((await page.locator('.fw-overlay .result').count()) === 0 && (await state()) === 'ready', 'Play again closes the overlay and returns to the start screen');
  ok((await T('[data-score]')) === '0' && (await T('[data-level]')) === '1' && (await page.locator('.fw-life:not(.is-lost)').count()) === 3 && (await words()).length === 0, 'Play again resets score, level, lives and the field');
  ok(Number(await T('[data-best]')) === finalScore, 'best stays on the HUD after restarting');
  await clickAt('[data-restart]');
  await page.waitForTimeout(130);
  ok((await state()) === 'ready' && (await words()).length === 0, 'Restart button resets to the start screen');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(220);
  ok((await state()) === 'ready' && Number(await T('[data-best]')) === finalScore, 'best score and start screen survive a reload');
  await clickAt('[data-begin]');
  await page.waitForTimeout(120);
  ok((await state()) === 'playing', 'Start button begins a run');
  await waitWords(1, 3000);
  ok((await words()).length >= 1, 'a word drops after pressing Start');
  await clickAt('[data-restart]');
  await page.waitForTimeout(120);
  ok((await state()) === 'ready' && (await words()).length === 0, 'Restart clears the field mid-run');

  /* Mobile 390x844. */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(260);
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  ok(m.sw <= m.iw, `no horizontal overflow on mobile (${m.sw} <= ${m.iw})`);
  let boxM = await page.locator(rootSel).boundingBox();
  ok(boxM && boxM.y + boxM.height <= 844, `game fits above the fold at 390x844 (bottom ${Math.round(boxM.y + boxM.height)})`);
  const fM = await page.locator('[data-field]').boundingBox();
  ok(fM && fM.height >= 360 && fM.width >= 310, `mobile field is a tall play field (${Math.round(fM.width)}×${Math.round(fM.height)})`);
  await shot('mobile');
  await page.keyboard.press('x');
  await waitWords(2, 6000);
  await page.waitForTimeout(750);
  const mws = await words();
  await page.keyboard.type(mws[0], { delay: 22 });
  await page.waitForTimeout(100);
  ok(num(await T('[data-score]')) === mws[0].length * 10, `word can be cleared on the mobile-sized field (${mws[0]})`);
  boxM = await page.locator(rootSel).boundingBox();
  ok(boxM && boxM.y + boxM.height <= 844, 'game stays above the fold while playing on mobile');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no horizontal overflow while playing on mobile');
  await shot('mobile-play');

  /* Dark mode at 1280x800. */
  await page.setViewportSize({ width: 1280, height: 800 });
  await clickAt('[data-theme-toggle]');
  await page.waitForTimeout(250);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  await clickAt('[data-restart]');
  await page.waitForTimeout(150);
  const boxD = await page.locator(rootSel).boundingBox();
  ok(boxD && boxD.y + boxD.height <= 800, `game fits above the fold at 1280x800 (bottom ${Math.round(boxD.y + boxD.height)})`);
  await page.keyboard.press('x');
  await waitWords(2, 7000);
  await page.waitForTimeout(650);
  const dws = await words();
  await page.keyboard.press(dws[0].charAt(0));
  await page.waitForTimeout(130);
  await shot('dark');
}
