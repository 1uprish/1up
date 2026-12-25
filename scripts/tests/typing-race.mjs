// Per-game test module for Typing Race. Runs inside the WIP harness and inside `npm run test`.
export default async function ({ page, ok, shot }) {
  const T = (sel) => page.locator(sel).first().textContent().then((s) => (s || '').trim());
  const num = (s) => Number(String(s).replace(/[^\d]/g, '') || 0);
  const passage = () => page.locator('[data-passage]').getAttribute('data-text');
  const storeVal = (key) => page.evaluate((k) => JSON.parse(localStorage.getItem('1up:v1:typing-race:' + k) || 'null'), key);
  const overlayTitle = () => T('.tr-overlay .result__title');
  const statRows = () => page.locator('.tr-overlay .result__stat').allTextContents();
  const clickAt = async (sel) => {
    const b = await page.locator(sel).first().boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  };

  ok((await page.locator('[data-game="typing-race"]').count()) === 1, 'root renders once');
  ok((await T('[data-wpm]')) === '0' && (await T('[data-acc]')) === '100%' && (await T('[data-prog]')) === '0%', 'HUD starts at 0 WPM, 100%, 0%');
  ok((await page.locator('[data-diff="commuter"]').getAttribute('aria-pressed')) === 'true', 'default bot pace is Commuter');
  ok((await T('[data-bot-tag]')) === '40', 'bot tag shows 40 WPM');
  ok((await T('[data-best]')) === '–', 'no best WPM before the first race');
  const p0 = await passage();
  ok(typeof p0 === 'string' && p0.length >= 45 && p0.length <= 90, `passage is a short sentence (${p0.length} chars)`);
  ok(/^[A-Z][A-Za-z ,.;:]+\.$/.test(p0), 'passage uses only plain typable characters');
  ok((await T('[data-you-pct]')) === '0%' && (await T('[data-bot-pct]')) === '0%', 'both cars start at 0%');
  ok((await page.locator('.tr-overlay .result').count()) === 0, 'no overlay at start');
  await shot('initial');

  /* Focus by tapping the passage, then hit a wrong key: blocked, marked, counted. */
  await clickAt('[data-view]');
  ok((await page.locator('.tr-view.is-focus').count()) === 1, 'tapping the passage focuses the typing input');
  const first = p0.charAt(0);
  const wrongKey = first === 'x' ? 'q' : 'x';
  await page.keyboard.press(wrongKey);
  await page.waitForTimeout(120);
  ok((await page.locator('[data-passage] .tr-c.is-wrong').count()) === 1, 'wrong key marks the blocked character (danger + ×)');
  ok((await T('[data-prog]')) === '0%' && (await T('[data-you-pct]')) === '0%', 'wrong key does not advance progress');
  ok((await T('[data-acc]')) === '0%', 'wrong key counts as a miss (accuracy 0%)');
  await page.waitForTimeout(700);
  const botPct = num(await T('[data-bot-pct]'));
  ok(botPct > 0 && botPct < 40, `bot advances on its own after the first key (${botPct}%)`);
  ok((await T('[data-you-pct]')) === '0%', 'player car stays put while the wrong key is unresolved');
  ok((await page.evaluate(() => window.scrollY)) === 0, 'typing does not scroll the page');

  await page.keyboard.type(first);
  await page.waitForTimeout(80);
  ok((await page.locator('[data-passage] .tr-c.is-wrong').count()) === 0, 'typing the right character clears the mark');
  ok(num(await T('[data-prog]')) > 0, 'typing the right character advances progress');
  ok(num(await T('[data-acc]')) === 50, `accuracy is 1 of 2 keystrokes (${await T('[data-acc]')})`);

  /* Finish the passage on Commuter: win, stats saved. */
  await page.keyboard.type(p0.slice(1), { delay: 8 });
  await page.locator('.tr-overlay .result__title').waitFor({ state: 'visible', timeout: 6000 });
  ok((await overlayTitle()) === 'You win.', 'finishing before the bot wins the race');
  const winKicker = await T('.tr-overlay .result__kicker');
  ok(/Race won|New best/.test(winKicker), `win overlay kicker (${winKicker})`);
  const winStats = (await statRows()).join(' | ');
  ok(/Your WPM/.test(winStats) && /Accuracy/.test(winStats) && /Bot pace\s*40 WPM/.test(winStats), 'win overlay lists WPM, accuracy and bot pace');
  const winText = await T('.tr-overlay .result__text');
  ok(/Races won: 1 of 1/.test(winText), `win overlay reports the record (${winText})`);
  const best1 = await storeVal('best');
  const rec1 = await storeVal('record');
  ok(best1 && best1.commuter > 0, `best WPM saved for Commuter (${best1 && best1.commuter})`);
  ok(rec1 && rec1.wins === 1 && rec1.played === 1, 'record saved: 1 win of 1 race');
  ok(Number(await T('[data-best]')) === best1.commuter, 'HUD best matches the saved best');
  ok((await T('[data-rec]')) === '1/1', 'HUD record shows 1/1');
  await page.waitForTimeout(320);
  await shot('win');

  /* Next race: new passage, reset HUD, input focused. (Real mouse click at the button's
     coordinates: a plain Playwright locator click scrolls the page before clicking.) */
  const bb = await page.locator('.tr-overlay .btn--primary').boundingBox();
  await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.waitForTimeout(150);
  ok((await page.locator('.tr-overlay .result').count()) === 0, 'Next race closes the overlay');
  const p1 = await passage();
  ok(p1 !== p0 && p1.length > 0, 'next race serves a different passage');
  ok((await T('[data-wpm]')) === '0' && (await T('[data-prog]')) === '0%' && (await T('[data-you-pct]')) === '0%', 'next race resets HUD and track');
  ok((await page.locator('.tr-view.is-focus').count()) === 1, 'typing input is focused for the next race');
  ok((await page.evaluate(() => window.scrollY)) === 0, 'page stays at the top after Next race');

  /* Mid-race: type half, hit a wrong key, check live stats and a screenshot. */
  const half = Math.floor(p1.length / 2);
  await page.keyboard.type(p1.slice(0, half), { delay: 14 });
  ok((await page.evaluate(() => window.scrollY)) === 0, 'page stays at the top while typing mid-race');
  const wrong2 = p1.charAt(half) === 'z' ? 'x' : 'z';
  await page.keyboard.press(wrong2);
  await page.waitForTimeout(120);
  ok(num(await T('[data-prog]')) >= 40 && num(await T('[data-wpm]')) > 0, `live WPM (${await T('[data-wpm]')}) and progress (${await T('[data-prog]')}) update mid-race`);
  ok((await page.locator('[data-passage] .tr-c.is-wrong').count()) === 1, 'mid-race wrong key is marked');
  await shot('mid');
  await page.keyboard.press('Backspace');
  ok((await page.locator('[data-passage] .tr-c.is-wrong').count()) === 0, 'Backspace clears the miss mark');
  await page.keyboard.type(p1.slice(half), { delay: 8 });
  await page.locator('.tr-overlay .result__title').waitFor({ state: 'visible', timeout: 6000 });
  ok((await overlayTitle()) === 'You win.', 'second race also won');
  const rec2 = await storeVal('record');
  ok(rec2.wins === 2 && rec2.played === 2, 'record saved: 2 wins of 2 races');

  /* Change difficulty from the overlay: cycles Commuter -> Pro and starts fresh. */
  await clickAt('.tr-overlay .btn--secondary');
  await page.waitForTimeout(150);
  ok((await page.locator('.tr-overlay .result').count()) === 0, 'Change difficulty closes the overlay');
  ok((await page.locator('[data-diff="pro"]').getAttribute('aria-pressed')) === 'true' && (await T('[data-bot-tag]')) === '65', 'difficulty cycles to Pro (65 WPM)');
  ok((await T('[data-best]')) === '–', 'Pro has no saved best yet');

  /* Lose: start with one correct key on Pro, then let the bot finish. */
  const p2 = await passage();
  await clickAt('[data-view]');
  await page.keyboard.type(p2.charAt(0));
  await page.waitForTimeout(400);
  ok(num(await T('[data-wpm]')) > 0, 'race clock and WPM run after the first correct key');
  await page.locator('.tr-overlay .result__title').waitFor({ state: 'visible', timeout: 26000 });
  ok((await overlayTitle()) === 'Bot wins.', 'bot finishing first ends the race as a loss');
  const loseKicker = await T('.tr-overlay .result__kicker');
  ok(/Race lost · Pro/.test(loseKicker), `lose overlay kicker (${loseKicker})`);
  const loseStats = (await statRows()).join(' | ');
  ok(/Progress\s*\d+%/.test(loseStats) && /Bot time/.test(loseStats) && /Best · Pro/.test(loseStats), 'lose overlay lists progress, bot time and best');
  const loseText = await T('.tr-overlay .result__text');
  ok(/Races won: 2 of 3/.test(loseText), `lose overlay reports the record (${loseText})`);
  const rec3 = await storeVal('record');
  ok(rec3.wins === 2 && rec3.played === 3, 'record saved: 2 wins of 3 races');
  ok((await T('[data-rec]')) === '2/3', 'HUD record shows 2/3');
  await page.waitForTimeout(320);
  await shot('lose');

  /* Reload: pace, best and record persist. */
  await page.reload({ waitUntil: 'networkidle' });
  ok((await page.locator('[data-diff="pro"]').getAttribute('aria-pressed')) === 'true', 'reload keeps the chosen pace (Pro)');
  ok((await T('[data-rec]')) === '2/3', 'reload keeps the record (2/3)');
  ok((await T('[data-wpm]')) === '0' && (await T('[data-prog]')) === '0%', 'reload starts a fresh race');
  await clickAt('[data-diff="commuter"]');
  await page.waitForTimeout(120);
  const bestAfter = await storeVal('best');
  ok((await page.locator('[data-diff="commuter"]').getAttribute('aria-pressed')) === 'true', 'clicking a pace switches to it');
  ok(Number(await T('[data-best]')) === bestAfter.commuter && bestAfter.commuter > 0, 'best WPM survives a reload');
  ok((await T('[data-bot-tag]')) === '40', 'bot pace label follows the chosen pace');

  /* 1280x800 desktop: game fits above the fold. */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(150);
  const boxD = await page.locator('.gtr').boundingBox();
  ok(boxD && boxD.y + boxD.height <= 800, `game fits above the fold at 1280x800 (bottom ${Math.round(boxD.y + boxD.height)})`);

  /* Mobile 390x844: no overflow, fits above the fold, playable with the soft-keyboard path. */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  const m0 = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  ok(m0.sw <= m0.iw, `no horizontal overflow on mobile (${m0.sw} <= ${m0.iw})`);
  let boxM = await page.locator('.gtr').boundingBox();
  ok(boxM && boxM.y + boxM.height <= 844, `game fits above the fold at 390x844 (bottom ${Math.round(boxM.y + boxM.height)})`);
  await shot('mobile');
  await clickAt('[data-view]');
  const p3 = await passage();
  await page.keyboard.type(p3.slice(0, Math.floor(p3.length * 0.45)), { delay: 12 });
  await page.keyboard.press(p3.charAt(0) === 'x' ? 'q' : 'x');
  await page.waitForTimeout(100);
  boxM = await page.locator('.gtr').boundingBox();
  ok(boxM && boxM.y + boxM.height <= 844, `game stays above the fold mid-race on mobile (bottom ${Math.round(boxM.y + boxM.height)})`);
  const m1 = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  ok(m1, 'no horizontal overflow mid-race on mobile');
  await shot('mobile-mid');

  /* Finish on mobile: the result overlay fits inside the game and Next race works by tap. */
  await page.keyboard.press('Backspace');
  await page.keyboard.type(p3.slice(Math.floor(p3.length * 0.45)), { delay: 8 });
  await page.locator('.tr-overlay .result__title').waitFor({ state: 'visible', timeout: 6000 });
  ok((await overlayTitle()) === 'You win.', 'race can be finished on mobile');
  const fit = await page.evaluate(() => {
    const g = document.querySelector('.gtr').getBoundingClientRect();
    const p = document.querySelector('.tr-overlay .result__panel').getBoundingClientRect();
    return { top: Math.round(p.top), bottom: Math.round(p.bottom), left: Math.round(p.left - g.left), right: Math.round(g.right - p.right), vh: window.innerHeight };
  });
  ok(fit.top >= 0 && fit.bottom <= fit.vh && fit.left >= -1 && fit.right >= -1, `mobile result panel stays on screen within the game width (${JSON.stringify(fit)})`);
  await page.waitForTimeout(320);
  await shot('mobile-win');
  await clickAt('.tr-overlay .btn--primary');
  await page.waitForTimeout(150);
  ok((await page.locator('.tr-overlay .result').count()) === 0 && (await T('[data-prog]')) === '0%', 'tapping Next race on mobile starts a fresh race');

  /* Dark mode at desktop size. */
  await page.setViewportSize({ width: 1280, height: 800 });
  await clickAt('[data-theme-toggle]');
  await page.waitForTimeout(250);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  await shot('dark');
}
