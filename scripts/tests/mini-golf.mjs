import { fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="mini-golf"]', KEY = '1up:v1:mini-golf:';
  const txt = (s) => page.locator(s).first().textContent();
  const H = (n) => txt(`${ROOT} [data-${n}]`);
  async function cpt(p) {
    const r = await page.locator(`${ROOT} canvas`).boundingBox();
    return { x: r.x + p.x / 640 * r.width, y: r.y + p.y / 400 * r.height };
  }
  async function drag(from, to) {
    const a = await cpt(from), b = await cpt(to);
    await page.mouse.move(a.x, a.y); await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 8 }); await page.mouse.up();
  }
  async function craft(v) {
    await page.evaluate(({ k, v }) => localStorage.setItem(k, JSON.stringify(v)), { k: KEY + 'state', v });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector(`${ROOT} canvas`);
  }

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} canvas`);
  ok((await H('hole')) === '1/9', 'fresh page starts on hole 1 of 9');
  ok((await H('par')) === '2' && (await H('strokes')) === '0' && (await H('total')) === '0', 'par, strokes and total start clean');
  ok((await H('best')) === '–', 'best is empty before any round');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold with no overflow (bottom ${f.bottom})`);
  await shot('initial');

  // pointer putt: full-power straight putt on hole 1 is a hole in one
  await drag({ x: 84, y: 200 }, { x: 224, y: 200 });
  await page.waitForTimeout(1900);
  ok((await H('strokes')) === '1', 'drag-putt counts one stroke');
  await page.waitForTimeout(1250);
  ok((await H('hole')) === '2/9', 'sinking the putt advances to hole 2');
  ok((await H('total')) === '1', 'stroke total carries into the next hole');
  ok((await H('strokes')) === '0', 'hole strokes reset on the new hole');

  // keyboard: power, aim, putt
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp');
  let st = await txt(`${ROOT} [data-status]`);
  ok(/power 70%/.test(st), `keyboard Up raises power (${st})`);
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  st = await txt(`${ROOT} [data-status]`);
  ok(/down 8°/.test(st), `keyboard Right turns aim (${st})`);
  await page.keyboard.press('Space');
  await page.waitForTimeout(120);
  ok((await H('strokes')) === '1' && (await H('total')) === '2', 'Space putts with keyboard aim and power');

  // water hazard on hole 3
  await craft({ v: 1, hole: 2, total: 4, holeStrokes: 0, ball: { x: 230, y: 160 }, angle: 0, power: 0.5, done: false });
  ok((await H('hole')) === '3/9' && (await H('par')) === '3', 'saved state resumes on hole 3');
  await drag({ x: 230, y: 160 }, { x: 300, y: 160 });
  await page.waitForTimeout(260);
  ok((await H('strokes')) === '2' && (await H('total')) === '6', 'water hazard adds the putt plus a one-stroke penalty');
  let saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY + 'state');
  ok(saved && saved.ball.x === 230 && saved.ball.y === 160 && saved.total === 6, 'ball is replaced where the putt started after water');
  ok(/Water hazard/.test(await txt(`${ROOT} [data-status]`)), 'water hazard is announced in the live status');

  // final hole: sink -> result overlay, best saved
  await craft({ v: 1, hole: 8, total: 26, holeStrokes: 0, ball: { x: 280, y: 132 }, angle: 0, power: 0.3, done: false });
  ok((await H('hole')) === '9/9' && (await H('total')) === '26', 'saved round resumes on hole 9 with its total');
  await drag({ x: 280, y: 132 }, { x: 330, y: 132 });
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'Under par.', 'sinking the last putt with 27 under par 28 shows the result overlay');
  ok((await H('best')) === '27', 'best round is saved as 27');
  await shot('result');

  await page.locator('.result__actions button', { hasText: 'New round' }).click();
  await page.waitForTimeout(120);
  ok((await H('hole')) === '1/9' && (await H('total')) === '0' && (await page.locator(`${ROOT} .result`).count()) === 0, 'New round resets to hole 1 and clears the overlay');
  ok((await H('best')) === '27', 'best survives a new round');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} canvas`);
  ok((await H('hole')) === '1/9' && (await H('total')) === '0' && (await H('best')) === '27', 'reload keeps the new round and the saved best');

  // mobile fit + dark
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(260);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and the game fits the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(220);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('dark');
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw, 'no horizontal overflow in dark mode');
}
