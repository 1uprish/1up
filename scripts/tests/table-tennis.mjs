import { fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="table-tennis"]', KEY = '1up:v1:table-tennis:';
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
  const base = (o) => Object.assign({ v: 1, diff: 'normal', p: 0, a: 0, server: 0, over: false, winner: null, py: 244, ay: 244, phase: 'rally', ball: { x: 400, y: 120, vx: 40, vy: -30, spin: 0 }, lastHitter: 0, bounces: 0 }, o);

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

  // automatic serve launches, AI returns it: real rally physics with no crafted state
  await page.waitForFunction((k) => { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && v.phase === 'rally' && v.lastHitter === 0; }, KEY + 'state', { timeout: 4000 });
  ok(/You serve\. 0 – 0\./.test(await txt(`${ROOT} [data-status]`)), 'opening serve launches automatically and is announced');
  await page.waitForFunction((k) => { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && ((v.phase === 'rally' && v.lastHitter === 1 && v.ball && v.ball.vx < 0) || v.p + v.a > 0); }, KEY + 'state', { timeout: 8000 });
  ok(true, 'opening rally resolves (AI return or ace)');

  // pointer moves the paddle and position is saved on pointerup
  const a = await cpt({ x: 150, y: 120 }), b = await cpt({ x: 150, y: 202 });
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 4 }); await page.mouse.up();
  let s = await state();
  ok(Math.abs(s.py - 202) <= 3, `pointer drag moves the player paddle (py ${s.py})`);

  // keyboard: hold ArrowDown, saved on keyup
  await page.keyboard.down('ArrowDown'); await page.waitForTimeout(260); await page.keyboard.up('ArrowDown');
  s = await state();
  ok(s.py > 190 && s.py <= 292, `holding ArrowDown moves the paddle down and saves (py ${s.py})`);

  // crafted rally: striker's shot has bounced on the AI half, AI cannot reach -> player wins 11 – 9
  await craft(base({ p: 10, a: 9, server: 1, ay: 285, ball: { x: 600, y: 120, vx: 70, vy: 0, spin: 0 }, lastHitter: 0, bounces: 1 }));
  ok((await H('p')) === '10' && (await H('a')) === '9', 'reload resumes a rally at 10 – 9');
  await page.waitForSelector(`${ROOT} .result`, { timeout: 5000 });
  ok((await txt('.result__title')) === 'You win.' && /Match won/.test(await txt('.result__kicker')), '11 – 9 with a two-point lead opens the You win overlay');
  ok((await H('p')) === '11' && (await H('wins')) === '1' && (await page.evaluate((k) => localStorage.getItem(k), KEY + 'wins')) === '1', 'match win updates the HUD and saves wins as 1');
  ok((await txt('.result__stats')).indexOf('11 – 9') >= 0, 'overlay stats show the final score');
  s = await state();
  ok(s.over && s.winner === 0, 'finished match is saved as over');
  await shot('result');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(160);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await H('p')) === '0' && (await H('a')) === '0' && (await H('wins')) === '1', 'Play again starts a fresh match and keeps the wins total');

  // lose 9 – 11 when the AI's shot dies past the player paddle
  await craft(base({ p: 9, a: 10, server: 0, ball: { x: 40, y: 200, vx: -250, vy: 40, spin: 0 }, lastHitter: 1, bounces: 1 }));
  await page.waitForSelector(`${ROOT} .result`, { timeout: 5000 });
  ok((await txt('.result__title')) === 'AI wins.' && /Match lost/.test(await txt('.result__kicker')), 'a missed return at 9 – 10 loses the match');
  ok((await H('a')) === '11' && (await H('wins')) === '1' && (await page.evaluate((k) => localStorage.getItem(k), KEY + 'losses')) === '1', 'loss is recorded without changing wins');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(160);

  // deuce: 10 – 10 (total 20 means player serves), player takes the point for 11 – 10 (no win by two), serve passes to AI
  await craft(base({ p: 10, a: 10, server: 0, ball: { x: 600, y: 200, vx: 250, vy: 60, spin: 0 }, lastHitter: 0, bounces: 1 }));
  await page.waitForFunction((k) => { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && v.p === 11 && v.a === 10 && !v.over; }, KEY + 'state', { timeout: 4000 });
  ok((await page.locator(`${ROOT} .result`).count()) === 0, '11 – 10 does not end the match because the lead is one');
  s = await state();
  ok(s.server === 1 && /deuce/.test(await txt(`${ROOT} [data-status]`)), 'at 11 – 10 deuce serve alternates to the other side and status says deuce');
  await page.waitForFunction((k) => { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && v.phase === 'rally' && v.lastHitter === 1 && v.p === 11 && v.a === 10; }, KEY + 'state', { timeout: 5000 });
  ok(/AI serves\. 11 – 10\./.test(await txt(`${ROOT} [data-status]`)), 'deuce serve is taken by AI (alternating each point)');

  // difficulty buttons start a new match at that level
  await page.click(`${ROOT} [data-diff="hard"]`); await page.waitForTimeout(140);
  s = await state();
  ok(s.diff === 'hard' && s.p === 0 && s.a === 0 && (await page.locator(`${ROOT} [data-diff="hard"]`).getAttribute('aria-pressed')) === 'true', 'Hard starts a new 0 – 0 match at hard difficulty');
  ok(/New match on Hard/.test(await txt(`${ROOT} [data-status]`)), 'status names the new difficulty');

  // mobile + dark from a calm mid-match rally
  await craft(base({ diff: 'normal', p: 7, a: 5, server: 0, py: 232, ay: 210 }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(260);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and the game fits the first screen (bottom ${f.bottom})`);
  ok((await H('p')) === '7' && (await H('a')) === '5', 'reload keeps the 7 – 5 score');
  await shot('mobile');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(220);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('dark');
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw, 'no horizontal overflow in dark mode');
}
