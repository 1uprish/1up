// Per-game test module for Typing Shooter. Runs inside the WIP harness and inside `npm run test`.
export default async function ({ page, ok, shot }) {
  const rootSel = '[data-game="typing-shooter"]';
  const T = (sel) => page.locator(sel).first().textContent().then((s) => (s || '').trim());
  const num = (s) => Number(String(s).replace(/[^\d]/g, '') || 0);
  const state = () => page.locator(rootSel).getAttribute('data-state');
  const words = () => page.locator('[data-enemies] li').allTextContents();
  const locked = () => page.locator('[data-enemies] li.is-locked').allTextContents();
  const storeVal = (k) => page.evaluate((key) => JSON.parse(localStorage.getItem('1up:v1:typing-shooter:' + key) || 'null'), k);
  const clickAt = async (sel) => {
    const b = await page.locator(sel).first().boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  };
  const wrongKey = (ws, avoid) => {
    const firsts = ws.map((w) => w.charAt(0));
    const pool = 'zxqjvkw'.split('').filter((c) => firsts.indexOf(c) < 0 && c !== avoid);
    return pool[0] || 'x';
  };

  ok((await page.locator(rootSel).count()) === 1, 'root renders once');
  ok((await state()) === 'ready', 'starts on the ready screen');
  ok((await T('[data-score]')) === '0' && (await T('[data-wave]')) === '1' && (await T('[data-best]')) === '–', 'HUD starts at 0 points, wave 1, no best');
  ok((await page.locator('[data-lives]').getAttribute('aria-label')) === '3 lives' && (await page.locator('.ts-life:not(.is-lost)').count()) === 3, 'three lives shown as filled pips');
  ok(await page.locator('[data-pause]').isDisabled(), 'pause is disabled on the ready screen');
  const cv = await page.evaluate(() => {
    const c = document.querySelector('.ts-canvas');
    const r = c.getBoundingClientRect();
    return { w: r.width, h: r.height, bw: c.width, bh: c.height, dpr: Math.min(2, window.devicePixelRatio || 1) };
  });
  ok(cv.w > 300 && cv.bw >= Math.round(cv.w * cv.dpr) - 1 && cv.bh >= Math.round(cv.h * cv.dpr) - 1, `canvas is DPR-aware (${cv.bw}x${cv.bh} backing for ${Math.round(cv.w)}x${Math.round(cv.h)} css)`);
  ok(Math.abs(cv.w / cv.h - 1.6) < 0.03, `desktop field is 16:10 (${(cv.w / cv.h).toFixed(2)})`);
  ok((await page.locator('.ts-overlay .result').count()) === 0, 'no result overlay at start');
  await shot('initial');

  /* Launch with a letter that starts no word in the list: the key launches only. */
  await page.keyboard.press('x');
  await page.waitForTimeout(120);
  ok((await state()) === 'playing', 'typing a letter launches the run without clicking');
  let ws = await words();
  ok(ws.length === 2, `two enemies spawn at launch (${ws.join(', ')})`);
  ok(ws.every((w) => /^[a-z]{3,4}$/.test(w)), 'wave 1 words are 3–4 lowercase letters');
  ok(new Set(ws.map((w) => w.charAt(0))).size === ws.length, 'initial enemies have different first letters');
  ok((await T('[data-score]')) === '0' && (await locked()).length === 0, 'launch letter scores nothing and locks nothing');

  /* Lock-on, wrong letter, and a full word. */
  const w1 = ws[0];
  await page.keyboard.press(w1.charAt(0));
  await page.waitForTimeout(60);
  ok((await locked()).length === 1 && (await locked())[0] === w1, `first letter locks the matching enemy (${w1})`);
  await page.keyboard.press(wrongKey(ws, w1.charAt(1)));
  await page.waitForTimeout(60);
  ok((await locked()).length === 0, 'wrong letter breaks the lock');
  ok((await T('[data-score]')) === '0', 'wrong letter scores nothing');
  await page.keyboard.type(w1, { delay: 25 });
  await page.waitForTimeout(90);
  ok(num(await T('[data-score]')) === w1.length * 10, `typing the whole word destroys it and scores length × 10 (${await T('[data-score]')} for ${w1})`);
  ok(!(await words()).includes(w1), 'destroyed word leaves the field');
  const best1 = await storeVal('best');
  ok(best1 === w1.length * 10, 'best score is saved as soon as it rises');
  ok(Number(await T('[data-best]')) === best1, 'HUD best follows the saved best');

  ws = await words();
  ok(ws.length >= 1, 'another word is still on the field');
  const w2 = ws[0];
  const before2 = num(await T('[data-score]'));
  await page.keyboard.type(w2, { delay: 25 });
  await page.waitForTimeout(90);
  ok(num(await T('[data-score]')) === before2 + w2.length * 10, `second clean word adds ${w2.length * 10} points (${w2})`);
  ok(!(await words()).includes(w2), 'second word destroyed');

  /* Backspace drops a lock without touching the combo. */
  await page.waitForFunction(() => document.querySelectorAll('[data-enemies] li').length > 0, null, { timeout: 9000 });
  ws = await words();
  await page.keyboard.press(ws[0].charAt(0));
  await page.waitForTimeout(50);
  ok((await locked()).length === 1, 'a first letter locks a new target');
  await page.keyboard.press('Backspace');
  await page.waitForTimeout(50);
  ok((await locked()).length === 0, 'Backspace drops the lock');

  /* Pause and resume. */
  await page.keyboard.press('Escape');
  ok((await state()) === 'paused', 'Esc pauses a running game');
  ok((await T('[data-pause-t]')) === 'Resume', 'pause button offers Resume while paused');
  const scoreP = num(await T('[data-score]'));
  const wsP = await words();
  /* Letters other than P (which resumes a paused game) must be ignored. */
  for (const ch of wsP[0]) if (ch !== 'p') await page.keyboard.press(ch);
  await page.keyboard.press('x');
  await page.waitForTimeout(450);
  ok((await state()) === 'paused' && num(await T('[data-score]')) === scoreP, 'typing is ignored while paused');
  await page.waitForTimeout(250);
  await shot('paused');
  await page.keyboard.press('p');
  ok((await state()) === 'playing', 'P resumes a paused game');
  await page.keyboard.press('P');
  ok((await state()) === 'paused', 'Shift+P pauses a running game');
  await page.keyboard.press('Escape');
  ok((await state()) === 'playing', 'Esc resumes again');

  /* Mid-play screenshot with a live lock, then finish that word. */
  await page.waitForFunction(() => document.querySelectorAll('[data-enemies] li').length >= 2, null, { timeout: 14000 });
  ws = await words();
  await page.keyboard.press(ws[0].charAt(0));
  await page.waitForTimeout(90);
  ok((await locked()).length === 1 && (await locked())[0] === ws[0], 'lock is shown for the mid-game screenshot');
  await shot('play');
  const before3 = num(await T('[data-score]'));
  await page.keyboard.type(ws[0].slice(1), { delay: 20 });
  await page.waitForTimeout(90);
  ok(num(await T('[data-score]')) === before3 + ws[0].length * 10, `locked word is destroyed (${ws[0]})`);
  ok((await page.locator('[data-lives]').getAttribute('aria-label')) === '3 lives', 'no lives lost while typing');

  /* Stop typing: enemies reach the line, lives drop, then game over. */
  await page.waitForFunction(() => document.querySelector('[data-lives]').getAttribute('aria-label') === '2 lives', null, { timeout: 28000 });
  ok((await page.locator('.ts-life:not(.is-lost)').count()) === 2 && (await page.locator('.ts-life.is-lost').count()) === 1, 'a word reaching the line costs one life (one hollow pip)');
  ok((await state()) === 'playing', 'the run continues while lives remain');
  await page.locator('.ts-overlay .result__title').waitFor({ state: 'visible', timeout: 32000 });
  ok((await state()) === 'over', 'losing the last life ends the run');
  const title = await T('.ts-overlay .result__title');
  ok(/points$/.test(title) && num(title) > 0, `game-over overlay shows the score (${title})`);
  const finalScore = num(title);
  const stats = (await page.locator('.ts-overlay .result__stat').allTextContents()).join(' | ');
  ok(/Best/.test(stats) && /Words cleared\s*3/.test(stats) && /Accuracy\s*\d+%/.test(stats) && /Wave reached\s*1/.test(stats), `game-over stats list best, words, accuracy and wave (${stats})`);
  ok((await T('.ts-overlay .result__kicker')).indexOf('New best') === 0, 'game-over overlay marks the new best');
  ok((await storeVal('best')) === finalScore, 'best score saved at game over');
  const fit = await page.evaluate(() => {
    const g = document.querySelector('[data-game="typing-shooter"]').getBoundingClientRect();
    const p = document.querySelector('.ts-overlay .result__panel').getBoundingClientRect();
    return { top: Math.round(p.top), bottom: Math.round(p.bottom), left: Math.round(p.left - g.left), right: Math.round(g.right - p.right), vh: window.innerHeight };
  });
  ok(fit.top >= 0 && fit.bottom <= fit.vh && fit.left >= -1 && fit.right >= -1, `result panel stays on screen within the game width (${JSON.stringify(fit)})`);
  await page.waitForTimeout(320);
  await shot('over');

  /* Play again, restart, persistence. */
  await clickAt('.ts-overlay .btn--primary');
  await page.waitForTimeout(160);
  ok((await page.locator('.ts-overlay .result').count()) === 0 && (await state()) === 'ready', 'Play again closes the overlay and returns to ready');
  ok((await T('[data-score]')) === '0' && (await T('[data-wave]')) === '1' && (await page.locator('.ts-life:not(.is-lost)').count()) === 3, 'Play again resets score, wave and lives');
  ok(Number(await T('[data-best]')) === finalScore, 'best stays on the HUD after restarting');
  await page.keyboard.press('x');
  await page.waitForTimeout(110);
  ok((await state()) === 'playing' && (await words()).length === 2, 'a letter launches the next run');
  await clickAt('[data-restart]');
  await page.waitForTimeout(130);
  ok((await state()) === 'ready' && (await words()).length === 0 && (await T('[data-score]')) === '0', 'Restart button resets to the ready screen');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(200);
  ok((await state()) === 'ready', 'reload returns to the ready screen');
  ok(Number(await T('[data-best]')) === finalScore, 'best score survives a reload');

  /* Mobile 390x844. */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(260);
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  ok(m.sw <= m.iw, `no horizontal overflow on mobile (${m.sw} <= ${m.iw})`);
  let boxM = await page.locator(rootSel).boundingBox();
  ok(boxM && boxM.y + boxM.height <= 844, `game fits above the fold at 390x844 (bottom ${Math.round(boxM.y + boxM.height)})`);
  const ar = await page.evaluate(() => { const r = document.querySelector('.ts-canvas').getBoundingClientRect(); return r.width / r.height; });
  ok(Math.abs(ar - 4 / 3) < 0.03, `mobile field switches to 4:3 (${ar.toFixed(2)})`);
  await shot('mobile');
  await page.keyboard.press('x');
  await page.waitForTimeout(110);
  const mws = await words();
  await page.keyboard.type(mws[0], { delay: 25 });
  await page.waitForTimeout(110);
  ok(num(await T('[data-score]')) === mws[0].length * 10, `word can be destroyed on the mobile-sized field (${mws[0]})`);
  boxM = await page.locator(rootSel).boundingBox();
  ok(boxM && boxM.y + boxM.height <= 844, 'game stays above the fold while playing on mobile');
  await shot('mobile-play');

  /* Dark mode at 1280x800. */
  await page.setViewportSize({ width: 1280, height: 800 });
  await clickAt('[data-theme-toggle]');
  await page.waitForTimeout(250);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  await clickAt('[data-restart]');
  await page.waitForTimeout(160);
  const boxD = await page.locator(rootSel).boundingBox();
  ok(boxD && boxD.y + boxD.height <= 800, `game fits above the fold at 1280x800 (bottom ${Math.round(boxD.y + boxD.height)})`);
  await page.keyboard.press('x');
  await page.waitForFunction(() => document.querySelectorAll('[data-enemies] li').length >= 2, null, { timeout: 9000 });
  const dws = await words();
  await page.keyboard.press(dws[0].charAt(0));
  await page.waitForTimeout(140);
  await shot('dark');
}
