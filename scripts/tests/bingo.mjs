import { installCraft, craft, fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="bingo"]', KEY = '1up:v1:bingo:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__bg.state);
  await installCraft(page, KEY);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await craft(page, 't-craft', { state: null, best: null });
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.bg-cell').count()) === 25 && (await page.locator('.bg-head').count()) === 5, 'bingo card renders 25 squares under B I N G O headers');
  ok((await txt('[data-bg-calls]')) === '0' && (await txt('[data-bg-best]')) === '–' && (await txt('[data-bg-left]')) === '75', 'HUD starts 0 called, no best, 75 left');
  let s = await S();
  ok(s.card[12] === 0 && s.daubed[12] === true && s.card.every((v, i) => i === 12 ? v === 0 : v >= Math.floor(i % 5) * 15 + 1 && v <= Math.floor(i % 5) * 15 + 15), 'card follows B/I/N/G/O column ranges with a free centre');
  ok(new Set(s.card.filter((v) => v > 0)).size === 24, '24 distinct numbers on the card');
  ok(await page.locator('.bg-cell.is-free').isDisabled(), 'the free centre square is pre-marked and locked');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no overflow`);
  await shot('initial');
  // call a number
  await page.click('[data-bg-call]');
  await page.waitForTimeout(40);
  s = await S();
  const first = s.called[0];
  ok(s.calls === 1 && s.called.length === 1 && first >= 1 && first <= 75, 'Call next draws one number');
  ok((await txt('[data-bg-num]')) === String(first) && ['B', 'I', 'N', 'G', 'O'].includes(await txt('[data-bg-letter]')), 'the called ball shows the letter and number');
  ok((await txt('[data-bg-left]')) === '74' && (await txt('[data-bg-calls]')) === '1', 'call count and numbers left update');
  // daub the called number if it is on the card
  const idx = s.card.indexOf(first);
  if (idx >= 0) {
    await page.click(`.bg-cell[data-bg-i="${idx}"]`);
    await page.waitForTimeout(40);
    s = await S();
    ok(s.daubed[idx] === true && (await page.locator(`.bg-cell[data-bg-i="${idx}"]`).getAttribute('aria-pressed')) === 'true', 'tapping a called number daubs it');
  } else {
    const other = s.card.findIndex((v, i) => i !== 12 && v > 0 && v !== first);
    await page.click(`.bg-cell[data-bg-i="${other}"]`);
    await page.waitForTimeout(40);
    s = await S();
    ok(s.daubed[other] === false && (await txt('[data-bg-status]')).includes('has not been called yet'), 'tapping an uncalled square is refused with a message');
  }
  // uncalled square is refused
  s = await S();
  const un = s.card.findIndex((v, i) => i !== 12 && v > 0 && s.called.indexOf(v) === -1 && !s.daubed[i]);
  await page.click(`.bg-cell[data-bg-i="${un}"]`);
  await page.waitForTimeout(30);
  ok((await S()).daubed[un] === false && (await txt('[data-bg-status]')).includes('has not been called yet'), 'a square whose number has not been called cannot be daubed');
  // Space calls the next number
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  const before = (await S()).calls;
  await page.keyboard.press('Space');
  await page.waitForTimeout(40);
  ok((await S()).calls === before + 1, 'Space calls the next number');
  // auto calling
  await page.click('[data-bg-auto]');
  ok((await S()).auto === true && (await txt('[data-bg-auto]')) === 'Auto: on', 'Auto switches hands-free calling on');
  const c1 = (await S()).calls;
  await page.waitForTimeout(2200);
  ok((await S()).calls > c1, 'Auto calls numbers on a timer');
  await page.click('[data-bg-auto]');
  ok((await S()).auto === false, 'Auto can be switched off again');
  // craft a card one square from a line and win with a real click
  const card = [1, 16, 31, 46, 61, 2, 17, 32, 47, 62, 3, 18, 0, 48, 63, 4, 19, 34, 49, 64, 5, 20, 35, 50, 65];
  const daubed = card.map((v, i) => i === 12 || [0, 1, 2, 3].includes(i));
  const near = { card, called: [1, 16, 31, 46, 2, 17, 32], daubed, calls: 7, done: false, auto: false };
  await craft(page, 't-craft', { state: near, best: null });
  ok((await txt('[data-bg-calls]')) === '7' && (await page.locator('.bg-cell.is-daubed').count()) === 5, 'crafted near-win card restores four daubed squares plus the free centre');
  await page.evaluate(() => window.__bg.callNumber(61));
  await page.waitForTimeout(40);
  await page.click('.bg-cell[data-bg-i="4"]');
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__kicker')) === 'Bingo!' && (await txt('.result__title')) === '8 calls', 'completing the top row with a called number wins in 8 calls');
  ok((await txt('.result__text')).includes('New best') && (await page.evaluate((k) => localStorage.getItem(k), KEY + 'best')) === '8', 'best call count is saved');
  await shot('win');
  await page.locator('.result__actions button', { hasText: 'View card' }).click();
  await page.waitForTimeout(80);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await S()).done === true && (await S()).dismissed === true, 'View card closes the result and marks it dismissed');
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('.bg-cell'); await page.waitForTimeout(80);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await S()).dismissed === true && (await txt('[data-bg-status]')).includes('Bingo in 8 calls'), 'a dismissed result does not return after reload');
  await page.click('[data-bg-new]');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.done === false && s.calls === 0 && s.called.length === 0 && (await page.locator(`${ROOT} .result`).count()) === 0, 'New card deals a fresh card and clears the calls');
  // reload persistence
  await page.click('[data-bg-call]'); await page.waitForTimeout(30);
  s = await S(); const calledSaved = s.called[0];
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('.bg-cell');
  const s2 = await S();
  ok(s2.calls === 1 && s2.called[0] === calledSaved && (await txt('[data-bg-calls]')) === '1' && (await txt('[data-bg-num]')) === String(calledSaved), 'card and calls survive a reload');
  // mobile + dark
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(180);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
}
