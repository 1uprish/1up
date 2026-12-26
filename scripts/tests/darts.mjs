import { fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="darts"]', KEY = '1up:v1:darts:';
  const txt = (s) => page.locator(s).first().textContent();
  const H = (n) => txt(`${ROOT} [data-${n}]`);
  const state = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY + 'state');
  const stat = async () => ({
    p: await H('score'), ai: await H('ai'), darts: await H('darts'), best: await H('best'),
    label: await txt(`${ROOT} [data-you-label]`), status: await txt(`${ROOT} [data-status]`)
  });
  async function cpt(p) {
    const r = await page.locator(`${ROOT} canvas`).boundingBox();
    return { x: r.x + p.x / 500 * r.width, y: r.y + p.y / 354 * r.height };
  }
  async function craft(v) {
    await page.evaluate(({ k, v }) => localStorage.setItem(k, JSON.stringify(v)), { k: KEY + 'state', v });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector(`${ROOT} canvas`);
  }
  async function throwBulls(max) {
    for (let i = 0; i < max; i++) {
      if ((await page.locator(`${ROOT} .result`).count()) > 0) return i;
      await page.keyboard.press('Space');
      await page.evaluate(() => { window.__darts.state.phaseT = 1.97; });
      await page.keyboard.press('Space');
      await page.waitForTimeout(80);
    }
    return (await page.locator(`${ROOT} .result`).count()) > 0 ? max : -1;
  }
  const base = (o) => Object.assign({ v: 1, mode: 'solo', start: 501, doubleOut: true, p: 501, ai: 501, turn: 0, left: 3, turnStart: 501, dartsThrown: 0, aiDarts: 0, marks: [], over: false, winner: null }, o);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} canvas`);
  let s = await stat();
  ok(s.p === '501' && s.ai === '–' && s.darts === '0' && s.best === '–' && s.label === 'Score', 'fresh page: solo 501, 0 darts, empty best');
  ok(/No finish yet\. Aim for T20\./.test(s.status), `opening status points at T20 from 501 (${s.status})`);
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold with no overflow (bottom ${f.bottom})`);
  await shot('initial');

  // pointer/tap: two clicks on the board lock angle then power
  const c = await cpt({ x: 250, y: 177 });
  await page.mouse.click(c.x, c.y);
  await page.evaluate(() => { window.__darts.state.phaseT = 0.5; });
  await page.mouse.click(c.x, c.y);
  await page.waitForFunction((k) => { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && v.dartsThrown === 1; }, KEY + 'state', { timeout: 3000 });
  s = await stat();
  ok(s.darts === '1' && Number(s.p) < 501 && Number(s.p) >= 441, `two board taps throw one scoring dart (score ${s.p})`);
  ok(/You hit (S|D|T|Bull|25)/.test(s.status) && s.status.indexOf('dart') > 0, `throw result and darts left are announced (${s.status})`);

  // keyboard: Space twice throws the second dart, state persists across reload
  await page.keyboard.press('Space'); await page.keyboard.press('Space');
  await page.waitForFunction((k) => { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && v.dartsThrown === 2; }, KEY + 'state', { timeout: 3000 });
  s = await stat();
  ok(s.darts === '2', 'Space twice throws a second dart');
  const before = s;
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} canvas`);
  s = await stat();
  ok(s.darts === '2' && s.p === before.p && s.status.indexOf('Your throw') > 0, 'reload resumes the leg with score and dart count');

  // bust: from 2 with double out, any single busts; score returns to the turn start and is called out visibly
  await craft(base({ p: 2, turnStart: 2 }));
  await page.keyboard.press('Space');
  await page.evaluate(() => { window.__darts.state.phaseT = 1; });
  await page.keyboard.press('Space');
  await page.waitForFunction((k) => { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && v.dartsThrown === 1; }, KEY + 'state', { timeout: 3000 });
  s = await stat();
  ok(s.p === '2' && s.darts === '1' && /Bust\./.test(s.status) && /Your throw/.test(s.status), `a bust restores the score and is announced in the status (${s.status})`);
  ok((await page.locator(`${ROOT} [data-status]`).getAttribute('aria-live')) === 'polite' && await page.locator(`${ROOT} [data-status]`).isVisible(), 'bust status sits in a visible aria-live region');
  ok(/Bust\./.test(await page.locator('[data-toasts] .toast').last().textContent().catch(() => '')), 'a bust also raises a visible toast');

  // crafted checkout on 50, double out: inner bull completes the leg
  await craft(base({ p: 50, turnStart: 50 }));
  s = await stat();
  ok(s.p === '50' && /Checkout: Bull\./.test(s.status), `checkout suggestion on 50 is the inner bull (${s.status})`);
  let tries = await throwBulls(40);
  ok(tries >= 0, `timed double-Space throws check out 50 on the inner bull within ${tries + 1} darts`);
  const n1 = Number(await H('darts'));
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'Leg won.' && /Checked out/.test(await txt('.result__kicker')), 'solo checkout shows the Leg won overlay');
  ok((await H('best')) === String(n1) && (await page.evaluate((k) => localStorage.getItem(k), KEY + 'best_501_do')) === String(n1), `best finish for 501 double out is saved as ${n1} darts`);
  ok((await txt('.result__stats')).indexOf(String(n1)) >= 0, 'overlay stats list the darts used');
  await shot('result');

  await page.locator('.result__actions button', { hasText: 'New leg' }).click();
  await page.waitForTimeout(140);
  s = await stat();
  ok(s.p === '501' && s.darts === '0' && s.best === String(n1) && (await page.locator(`${ROOT} .result`).count()) === 0, 'New leg resets to 501 and keeps the best');

  // rules buttons: 301 and straight out start fresh legs with their own best
  await page.click(`${ROOT} [data-start="301"]`); await page.waitForTimeout(100);
  s = await stat();
  ok(s.p === '301' && s.best === '–' && (await page.locator(`${ROOT} [data-start="301"]`).getAttribute('aria-pressed')) === 'true', '301 button starts a 301 leg with its own empty best');
  await page.click(`${ROOT} [data-finish="straight"]`); await page.waitForTimeout(100);
  await craft(base({ start: 301, doubleOut: false, p: 50, ai: 301, turnStart: 50, dartsThrown: 4 }));
  s = await stat();
  ok(s.p === '50' && s.darts === '4' && /Checkout: Bull\./.test(s.status), `straight-out 301 leg resumes with 4 darts thrown and a checkout hint (${JSON.stringify(s)})`);
  tries = await throwBulls(40);
  await page.waitForSelector(`${ROOT} .result`);
  const n2 = Number(await H('darts'));
  ok(tries >= 0 && n2 > 4 && /straight out/.test(await txt('.result__text')), `straight-out leg checks out with ${n2} darts in the leg (4 crafted plus ${n2 - 4} thrown now)`);
  ok((await H('best')) === String(n2) && (await page.evaluate((k) => localStorage.getItem(k), KEY + 'best_301_so')) === String(n2), `best for 301 straight out is saved separately as ${n2}`);
  ok((await page.evaluate((k) => localStorage.getItem(k), KEY + 'best_501_do')) === String(n1), 'the 501 double-out best is untouched');
  await page.locator('.result__actions button', { hasText: 'New leg' }).click();
  await page.waitForTimeout(140);
  ok((await H('score')) === '301' && (await H('darts')) === '0' && (await H('best')) === String(n2), 'New leg keeps 301 straight out and its best');

  // vs AI: AI plays its visit and hands the turn back
  await page.click(`${ROOT} [data-mode="ai"]`); await page.waitForTimeout(120);
  await page.evaluate(({ k, v }) => localStorage.setItem(k, JSON.stringify(v)), { k: KEY + 'state', v: base({ mode: 'ai', p: 301, ai: 301, turn: 1, turnStart: 301, dartsThrown: 5 }) });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector(`${ROOT} canvas`);
  s = await stat();
  ok(s.label === 'You' && s.p === '301' && s.ai === '301' && s.darts === '5', 'AI leg restores both scores and relabels the first stat to You');
  await page.waitForFunction((k) => { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && v.turn === 0 && v.aiDarts >= 3 && !v.over; }, KEY + 'state', { timeout: 12000 });
  s = await stat();
  const st = await state();
  ok(Number(s.ai) === st.ai && st.ai < 301 && st.ai > 100, `AI threw three darts and scored ${301 - st.ai} (AI now ${st.ai})`);
  ok(s.status.indexOf('Your throw') > 0 && st.left === 3 && st.marks.length === 0, 'turn returns to the player with three darts');
  await page.keyboard.press('Space'); await page.keyboard.press('Space');
  await page.waitForFunction((k) => { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && v.dartsThrown === 6; }, KEY + 'state', { timeout: 4000 });
  ok((await H('darts')) === '6', 'player throws again after the AI visit');

  // mobile + dark from a readable checkout position
  await craft(base({ p: 164, turnStart: 164, dartsThrown: 12, marks: [{ a: -1.2, r: 76, t: 0 }, { a: 0.3, r: 122, t: 0 }, { a: 1.5, r: 44, t: 0 }] }));
  s = await stat();
  ok(/Checkout: /.test(s.status) && /Your throw/.test(s.status), `164 shows a three-dart checkout (${s.status})`);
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
