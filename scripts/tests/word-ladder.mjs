import { installCraft, craft, fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="word-ladder"]', KEY = '1up:v1:word-ladder:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__wl.state);
  await installCraft(page, KEY);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await craft(page, 't-craft', { state: null, stats: null, statsDay: null });
  await page.waitForFunction(() => window.__wl && window.__wl.state && window.__wl.state.daily && window.__wl.path && window.__wl.path().length > 2, null, { timeout: 10000 });
  let s = await S();
  ok((await page.locator(ROOT).count()) === 1 && s.daily.start.length === 4 && s.daily.target.length === 4, `daily ladder loads with 4-letter start and target (${s.daily.start} → ${s.daily.target})`);
  ok((await txt('[data-wl-start]')) === s.daily.start && (await txt('[data-wl-target]')) === s.daily.target, 'start and target words are shown');
  ok((await page.locator('.wl-rung').count()) === 1 && (await txt('[data-wl-steps]')) === '0' && (await txt('[data-wl-time]')) === '0:00', 'ladder starts with just the start word, 0 steps, 0:00');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no overflow`);
  await shot('initial');
  const path = await page.evaluate(() => window.__wl.path());
  ok(path.length >= 5 && path[0] === s.daily.start && path[path.length - 1] === s.daily.target, `a shortest route exists (${path.join(' → ')})`);
  // invalid submissions
  await page.fill('[data-wl-input]', 'ABC'); await page.press('[data-wl-input]', 'Enter'); await page.waitForTimeout(30);
  ok((await txt('[data-wl-msg]')).includes('exactly four letters') && (await S()).daily.chain.length === 1, 'a three-letter word is refused');
  await page.fill('[data-wl-input]', 'ZZZZ'); await page.press('[data-wl-input]', 'Enter'); await page.waitForTimeout(30);
  ok((await txt('[data-wl-msg]')).includes('not in the word list') && (await S()).daily.chain.length === 1, 'a non-dictionary word is refused');
  // find a word differing by 2+ letters
  const bad = await page.evaluate(() => { const st = window.__wl.state.daily; const start = st.start; const w = start.split(''); w[0] = w[0] === 'A' ? 'B' : 'A'; w[1] = w[1] === 'A' ? 'B' : 'A'; return w.join(''); });
  await page.fill('[data-wl-input]', bad); await page.press('[data-wl-input]', 'Enter'); await page.waitForTimeout(30);
  ok((await S()).daily.chain.length === 1 && ((await txt('[data-wl-msg]')).includes('Change exactly one') || (await txt('[data-wl-msg]')).includes('not in the word list')), 'a word changing two letters is refused');
  // hint fills the next word on a shortest path and counts a hint
  await page.click('[data-wl-hint]');
  await page.waitForTimeout(40);
  s = await S();
  const hinted = await page.inputValue('[data-wl-input]');
  ok(s.daily.hints === 1 && hinted === path[1] && (await txt('[data-wl-msg]')).includes('Hint'), `Hint fills the next step (${hinted}) and increments the hint count`);
  ok((await txt('[data-wl-hint]')) === 'Hint (2)', 'Hint shows two left after one is spent');
  await page.press('[data-wl-input]', 'Enter');
  await page.waitForTimeout(40);
  s = await S();
  ok(s.daily.chain.join() === [path[0], path[1]].join() && (await page.locator('.wl-rung').count()) === 2 && (await txt('[data-wl-steps]')) === '1', 'submitting the hinted word adds the first rung');
  ok(!/to go/i.test(await txt('[data-wl-msg]')) && /1 step so far/.test(await txt('[data-wl-msg]')), 'a non-winning step reports steps so far, not a false letters-to-go count');
  ok(s.daily.started === true, 'the timer starts on the first accepted step');
  // undo removes the rung
  await page.click('[data-wl-undo]');
  await page.waitForTimeout(30);
  ok((await S()).daily.chain.length === 1 && (await page.locator('.wl-rung').count()) === 1, 'Undo removes the last rung');
  // play the full shortest path via real input
  for (let i = 1; i < path.length; i++) { await page.fill('[data-wl-input]', path[i]); await page.press('[data-wl-input]', 'Enter'); await page.waitForTimeout(35); }
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.daily.done === true && (await txt('.result__title')) === 'Ladder complete.', 'reaching the target completes the ladder and opens the overlay');
  ok((await txt('.result__text')).includes('in ' + (path.length - 1) + ' steps') && (await page.locator('.result__stat').count()) === 4, 'overlay reports steps, shortest route, hints and time');
  ok(Number(await page.evaluate((k) => { const st = JSON.parse(localStorage.getItem(k) || 'null'); return st && st.best; }, KEY + 'stats')) === path.length - 1, 'best step count is saved');
  await shot('win');
  // reload a finished daily reopens overlay
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__wl && window.__wl.state && window.__wl.state.daily && window.__wl.state.daily.chain.length > 1, null, { timeout: 8000 });
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'Ladder complete.' && (await page.locator('.wl-rung').count()) === path.length, 'reloading a finished daily reopens the result with the full ladder');
  await page.locator('.result__actions button', { hasText: 'Play practice' }).click();
  await page.waitForTimeout(80);
  s = await S();
  ok(s.mode === 'practice' && s.practice && s.practice.done === false && (await page.locator(`${ROOT} .result`).count()) === 0 && (await page.locator('.wl-rung').count()) === 1, 'Play practice starts a fresh ladder');
  // reload restores practice progress
  const pp = await page.evaluate(() => window.__wl.path());
  await page.fill('[data-wl-input]', pp[1]); await page.press('[data-wl-input]', 'Enter'); await page.waitForTimeout(40);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__wl && window.__wl.state && window.__wl.state.practice && window.__wl.state.practice.chain.length === 2, null, { timeout: 8000 });
  s = await S();
  ok(s.mode === 'practice' && s.practice.chain.join() === [pp[0], pp[1]].join() && (await page.locator('.wl-rung').count()) === 2, 'practice ladder and progress survive a reload');
  // restart resets
  await page.click('[data-wl-restart]');
  await page.waitForTimeout(40);
  ok((await S()).practice.chain.length === 1 && (await txt('[data-wl-steps]')) === '0' && (await txt('[data-wl-hints]')) === '0', 'Restart resets the ladder, steps and hints');
  ok((await txt('[data-wl-hint]')) === 'Hint (3)' && !(await page.locator('[data-wl-hint]').isDisabled()), 'Hint allowance resets to three on Restart');
  // Hints are capped at 3 per ladder
  for (let i = 0; i < 3; i++) await page.click('[data-wl-hint]');
  s = await S();
  ok(s.practice.hints === 3 && (await txt('[data-wl-hints]')) === '3' && await page.locator('[data-wl-hint]').isDisabled() && (await txt('[data-wl-hint]')) === 'Hint (0)', 'Hint disables after three uses on a ladder');
  const hintedAgain = await page.inputValue('[data-wl-input]');
  await page.evaluate(() => document.querySelector('[data-wl-hint]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  s = await S();
  ok(s.practice.hints === 3 && (await page.inputValue('[data-wl-input]')) === hintedAgain, 'extra hint clicks are refused at the limit');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__wl && window.__wl.state && window.__wl.state.practice, null, { timeout: 8000 });
  ok((await S()).practice.hints === 3 && await page.locator('[data-wl-hint]').isDisabled() && (await txt('[data-wl-hint]')) === 'Hint (0)', 'spent hint allowance survives reload');
  // mobile + dark
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(180);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
}
