import { fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="air-hockey"]', KEY = '1up:v1:air-hockey:';
  const txt = (s) => page.locator(s).first().textContent();
  const H = (n) => txt(`${ROOT} [data-${n}]`);
  const state = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY + 'state');
  async function cpt(p) {
    const r = await page.locator(`${ROOT} canvas`).boundingBox();
    return { x: r.x + p.x / 640 * r.width, y: r.y + p.y / 360 * r.height };
  }
  async function craft(v) {
    await page.evaluate(({ k, v }) => localStorage.setItem(k, JSON.stringify(v)), { k: KEY + 'state', v });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector(`${ROOT} canvas`);
  }
  const base = (o) => Object.assign({ v: 1, diff: 'normal', p: 0, a: 0, over: false, winner: null, px: 160, py: 200, ax: 500, ay: 140, puck: { x: 320, y: 180, vx: 0, vy: 0 }, phase: 'play', pauseT: 0, serveDir: 1 }, o);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} canvas`);
  ok((await H('p')) === '0' && (await H('a')) === '0' && (await H('wins')) === '0', 'fresh page: 0 – 0 with no wins');
  ok((await page.locator(`${ROOT} [data-diff="normal"]`).getAttribute('aria-pressed')) === 'true', 'Normal difficulty is the default');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold with no overflow (bottom ${f.bottom})`);
  await shot('initial');

  // pointer moves the mallet and position is saved on pointerup
  const a = await cpt({ x: 150, y: 140 }), b = await cpt({ x: 118, y: 96 });
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 5 }); await page.mouse.up();
  let s = await state();
  ok(Math.abs(s.px - 118) <= 2 && Math.abs(s.py - 96) <= 2, `pointer drag moves the player mallet (${s.px}, ${s.py})`);

  // keyboard moves the mallet and saves on keyup
  await page.keyboard.down('ArrowDown'); await page.waitForTimeout(300); await page.keyboard.up('ArrowDown');
  s = await state();
  ok(s.py > 180 && s.py <= 291 && Math.abs(s.px - 118) <= 3, `holding ArrowDown moves the mallet down and saves (${s.px}, ${s.py})`);
  await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(160); await page.keyboard.up('ArrowLeft');
  const s2 = await state();
  ok(s2.px < s.px - 25, `holding ArrowLeft moves the mallet left (${s.px} to ${s2.px})`);

  // aim a real goal at the AI end: puck already crossing the goal line
  await craft(base({ p: 3, a: 3, puck: { x: 618, y: 180, vx: 250, vy: 0 }, ax: 420, ay: 100 }));
  await page.waitForFunction((k) => { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && v.p === 4 && v.phase === 'pause'; }, KEY + 'state', { timeout: 3000 });
  ok((await H('p')) === '4' && (await H('a')) === '3', 'puck across the right goal line scores for you, 4 – 3');
  ok(/You score\. 4 – 3\./.test(await txt(`${ROOT} [data-status]`)), 'goal is announced in the live status');
  await page.waitForFunction((k) => { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && v.phase === 'play' && v.puck.vx > 100; }, KEY + 'state', { timeout: 4000 });
  ok(/served to the AI/.test(await txt(`${ROOT} [data-status]`)), 'after the pause the puck is served toward the AI');
  let returned = false;
  for (let i = 0; i < 24 && !returned; i++) {
    await page.waitForTimeout(150);
    await page.keyboard.down('s'); await page.keyboard.up('s');
    const v = await state();
    if (v && v.phase === 'play' && v.puck.vx < 40) returned = true;
  }
  ok(returned, 'AI receives the served puck and sends it back toward the player');

  // win the match 7 – 2
  await craft(base({ p: 6, a: 2, puck: { x: 634, y: 180, vx: 300, vy: 0 }, ax: 560, ay: 250 }));
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'You win.' && /Match won/.test(await txt('.result__kicker')), 'seventh goal opens the You win overlay');
  ok((await H('p')) === '7' && (await H('wins')) === '1' && (await page.evaluate((k) => localStorage.getItem(k), KEY + 'wins')) === '1', 'match win updates the HUD and saves wins as 1');
  ok((await txt('.result__stats')).indexOf('7 – 2') >= 0, 'overlay stats show the final score');
  await shot('result');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(140);
  s = await state();
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && s.p === 0 && s.a === 0 && !s.over && (await H('wins')) === '1', 'Play again starts a fresh match and keeps the wins total');
  ok((await H('p')) === '0' && (await H('a')) === '0', 'HUD score resets for the rematch');

  // lose a match 2 – 7
  await craft(base({ p: 2, a: 6, puck: { x: 6, y: 180, vx: -300, vy: 0 }, px: 150, py: 250 }));
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'AI wins.' && /Match lost/.test(await txt('.result__kicker')), 'AI seventh goal shows the AI wins overlay');
  ok((await H('a')) === '7' && (await H('wins')) === '1' && (await page.evaluate((k) => localStorage.getItem(k), KEY + 'losses')) === '1', 'a loss is recorded without changing wins');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(140);

  // difficulty buttons start a new match at that level
  await page.click(`${ROOT} [data-diff="hard"]`); await page.waitForTimeout(140);
  s = await state();
  ok(s.diff === 'hard' && s.p === 0 && s.a === 0 && (await page.locator(`${ROOT} [data-diff="hard"]`).getAttribute('aria-pressed')) === 'true', 'Hard starts a new match at hard difficulty');
  ok(/New match on Hard/.test(await txt(`${ROOT} [data-status]`)), 'status names the new difficulty');

  // reload resumes score and difficulty
  await craft(base({ diff: 'hard', p: 2, a: 1, phase: 'pause', pauseT: 1, serveDir: -1 }));
  ok((await H('p')) === '2' && (await H('a')) === '1' && (await page.locator(`${ROOT} [data-diff="hard"]`).getAttribute('aria-pressed')) === 'true', 'reload resumes the hard match at 2 – 1');
  ok(/Match resumed at 2 – 1/.test(await txt(`${ROOT} [data-status]`)), 'resume status confirms the score');

  // mobile + dark
  await craft(base({ diff: 'normal', p: 4, a: 3, px: 180, py: 220, ax: 500, ay: 150, puck: { x: 400, y: 160, vx: 90, vy: 60 } }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(280);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and the game fits the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(240);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('dark');
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw, 'no horizontal overflow in dark mode');
}
