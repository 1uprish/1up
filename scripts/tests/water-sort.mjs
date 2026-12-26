import { fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="water-sort"]', KEY = '1up:v1:water-sort:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__ws.state);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .ws-tube`);
  ok((await page.locator('.ws-tube').count()) === 6, 'six tubes render');
  ok(await page.evaluate(() => {
    const st = window.__ws.state, G = ['◆', '●', '▲', '■', '★', '✦'];
    return [...document.querySelectorAll('.ws-tube')].every((b, i) => {
      const t = st.tubes[i], on = [...b.querySelectorAll('.ws-unit.is-on')];
      return on.length === t.length && on.every((u, k) => u.textContent === G[t[t.length - 1 - k]]);
    });
  }), 'tubes render top-to-bottom matching state and aria-label (the top unit is the pourable end)');
  let s = await S();
  ok(s && s.tubes.length === 6 && s.tubes.flat().length === 16 && s.moves === 0 && !s.done, 'fresh puzzle deals 16 units across 6 tubes');
  ok(await page.evaluate(() => window.__ws.solvable(window.__ws.state.tubes)), 'fresh shuffle is solvable');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom})`);
  await shot('initial');
  // illegal pour: full onto full different colour
  const full = s.tubes.map((t, i) => ({ t, i })).filter((x) => x.t.length === 4);
  if (full.length >= 2) {
    await page.click(`.ws-tube[data-tube="${full[0].i}"]`);
    ok((await page.locator('.ws-tube.is-sel').count()) === 1, 'first tap selects a tube');
    await page.click(`.ws-tube[data-tube="${full[1].i}"]`);
    s = await S();
    ok(s.moves === 0 && s.tubes[full[0].i].length === 4, 'pouring onto a full tube is refused');
  }
  await page.click('.ws-tube.is-sel');
  ok((await page.locator('.ws-tube.is-sel').count()) === 0, 'tapping the selected tube clears the selection');
  // crafted near-solved state: one unit of colour 0 sits on top of tube 2
  const craft = { v: 1, start: [[0,0,0],[0],[1,1,1,1],[2,2,2,2],[3,3,3,3],[]], tubes: [[0,0,0],[0],[1,1,1,1],[2,2,2,2],[3,3,3,3],[]], moves: 0, hist: [], undos: 3, done: false, seed: 1 };
  await page.evaluate(({ k, v }) => localStorage.setItem(k, JSON.stringify(v)), { k: KEY + 'state', v: craft });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .ws-tube`);
  await page.click('.ws-tube[data-tube="1"]');
  await page.click('.ws-tube[data-tube="0"]');
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.done && s.moves === 1 && (await txt('.result__title')) === 'All sorted.', 'pouring the last unit clears the puzzle and opens the result overlay');
  ok((await txt('[data-ws-solved]')) === '1' && (await txt('[data-ws-best]')) === '1', 'solved count and best moves update');
  await page.locator('.result__actions button', { hasText: 'New puzzle' }).click();
  await page.waitForTimeout(80);
  s = await S();
  ok(!s.done && s.moves === 0 && (await page.locator(`${ROOT} .result`).count()) === 0, 'New puzzle deals a fresh board');
  // A dismissed result stays closed after reload; a fresh solve still opens it.
  const solvedTubes = [[0, 0, 0, 0], [1, 1, 1, 1], [2, 2, 2, 2], [3, 3, 3, 3], [], []];
  const solvedState = { v: 1, start: solvedTubes, tubes: solvedTubes, moves: 4, hist: [], undos: 3, done: true, seed: 3, dismissed: false };
  await page.evaluate(({ k, v }) => localStorage.setItem(k, JSON.stringify(v)), { k: KEY + 'state', v: solvedState });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .ws-tube`);
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'All sorted.', 'reloading a solved puzzle reopens the result when it was not dismissed');
  await page.locator('.result__actions button', { hasText: 'View tubes' }).click();
  await page.waitForTimeout(80);
  s = await S();
  ok(s.dismissed === true && (await page.locator(`${ROOT} .result`).count()) === 0, 'View tubes dismisses the result and saves the dismissed flag');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .ws-tube`);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await S()).dismissed === true, 'a dismissed result stays closed after reload');
  // undo limit
  const c2 = { v: 1, start: [[0,0,0,1],[1,1,1],[2,2,0],[3,3,3,3],[2,2],[]], tubes: [[0,0,0,1],[1,1,1],[2,2,0],[3,3,3,3],[2,2],[]], moves: 0, hist: [], undos: 3, done: false, seed: 2 };
  await page.evaluate(({ k, v }) => localStorage.setItem(k, JSON.stringify(v)), { k: KEY + 'state', v: c2 });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .ws-tube`);
  await page.click('.ws-tube[data-tube="0"]'); await page.click('.ws-tube[data-tube="1"]');
  await page.click('.ws-tube[data-tube="0"]'); await page.click('.ws-tube[data-tube="2"]');
  await page.click('.ws-tube[data-tube="0"]'); await page.click('.ws-tube[data-tube="5"]');
  s = await S();
  ok(s.moves === 3 && s.hist.length === 3, 'three legal pours build three undo steps');
  for (let i = 0; i < 3; i++) await page.click('[data-undo]');
  s = await S();
  ok(s.moves === 0 && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '0', 'three undos restore the start and exhaust the budget');
  ok(await page.locator('[data-undo]').isDisabled(), 'undo button disables at the limit');
  await page.keyboard.press('u');
  ok((await txt('[data-status]')).includes('No undos left'), 'keyboard U explains the 3-undo limit');
  await page.keyboard.press('n');
  await page.waitForTimeout(60);
  ok((await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3', 'new puzzle resets the undo count');
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(180);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
}
