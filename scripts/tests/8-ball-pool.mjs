import { fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="8-ball-pool"]', KEY = '1up:v1:8-ball-pool:';
  const txt = (s) => page.locator(s).first().textContent();
  const H = (n) => txt(`${ROOT} [data-${n}]`);
  const state = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY + 'state');
  async function cpt(p) {
    const r = await page.locator(`${ROOT} canvas`).boundingBox();
    return { x: r.x + p.x / 640 * r.width, y: r.y + p.y / 376 * r.height };
  }
  async function drag(from, to) {
    const a = await cpt(from), b = await cpt(to);
    await page.mouse.move(a.x, a.y); await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 6 }); await page.mouse.up();
  }
  async function craft(v) {
    await page.evaluate(({ k, v }) => localStorage.setItem(k, JSON.stringify(v)), { k: KEY + 'state', v });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector(`${ROOT} canvas`);
  }
  const base = (o) => Object.assign({ v: 1, mode: 'ai', turn: 0, groups: ['solid', 'stripe'], open: false, breakDone: true, over: false, winner: null }, o);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} canvas`);
  ok((await H('turn')) === 'You' && (await H('group')) === 'Break' && (await H('wins')) === '0', 'fresh page: You break, table open, 0 wins');
  let s = await state();
  ok(s && s.balls.length === 16 && s.turn === 0 && !s.breakDone, 'fresh rack holds 16 balls with the cue on the head spot');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold with no overflow (bottom ${f.bottom})`);
  await shot('initial');

  // pointer break: full power straight at the rack
  await drag({ x: 170, y: 190 }, { x: 310, y: 190 });
  await page.waitForFunction((k) => { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && v.breakDone; }, KEY + 'state', { timeout: 15000 });
  s = await state();
  ok(s.breakDone && s.groups[0] === null && s.groups[1] === null, 'after the break the table stays open with no group assigned');
  ok(!s.over && s.balls.some((b) => b.id === 0), 'break keeps the cue ball on the table and the game live');
  ok((await H('group')) !== 'Break', 'HUD stops showing Break once the break is done');

  // crafted finish: pot the 8-ball legally with a pointer drag -> win overlay, wins saved
  await craft(base({ balls: [{ id: 0, x: 500, y: 224 }, { id: 8, x: 560, y: 284 }, { id: 10, x: 130, y: 120 }, { id: 11, x: 250, y: 280 }] }));
  ok((await H('group')) === '8-ball' && (await H('turn')) === 'You', 'restored table knows solids are cleared and it is your turn');
  await drag({ x: 500, y: 224 }, { x: 534.6, y: 258.6 });
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'You win.', 'legal 8-ball pot shows the You win overlay');
  ok(/8-ball potted/.test(await txt('.result__kicker')), 'result kicker names the 8-ball pot');
  ok((await H('wins')) === '1', 'HUD wins increments to 1');
  s = await state();
  ok(s.over && s.winner === 0 && (await page.evaluate((k) => localStorage.getItem(k), KEY + 'wins')) === '1', 'win state and wins total persist');
  await shot('result');

  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(120);
  s = await state();
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && s.balls.length === 16 && !s.breakDone && (await H('turn')) === 'You', 'Play again racks a fresh game and clears the overlay');
  ok((await H('wins')) === '1', 'wins survive a rematch');

  // foul: no contact in 2-player mode passes the turn
  await craft(base({ mode: '2p', balls: [{ id: 0, x: 300, y: 190 }, { id: 1, x: 130, y: 90 }, { id: 10, x: 150, y: 280 }, { id: 8, x: 430, y: 170 }] }));
  ok((await H('turn')) === 'Player 1', '2-player mode labels the first player');
  await drag({ x: 300, y: 190 }, { x: 328, y: 190 });
  await page.waitForFunction((k) => { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && v.turn === 1; }, KEY + 'state', { timeout: 8000 });
  ok(/Foul: no ball hit/.test(await txt(`${ROOT} [data-status]`)), 'missing every ball is called as a foul');
  ok((await H('turn')) === 'Player 2', 'foul passes the turn to Player 2');

  // foul: wrong group first
  await craft(base({ mode: '2p', balls: [{ id: 0, x: 300, y: 190 }, { id: 10, x: 352, y: 190 }, { id: 1, x: 200, y: 100 }, { id: 8, x: 420, y: 280 }] }));
  await drag({ x: 300, y: 190 }, { x: 342, y: 190 });
  await page.waitForFunction((k) => { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && v.turn === 1; }, KEY + 'state', { timeout: 8000 });
  s = await state();
  ok(/Foul: wrong ball first/.test(await txt(`${ROOT} [data-status]`)), 'hitting a stripe first while on solids is a foul');
  ok(s.balls.find((b) => b.id === 10).x > 352, 'the wrongly hit ball was still struck');
  ok((await page.evaluate((k) => localStorage.getItem(k), KEY + 'wins')) === '1', 'a 2-player game does not touch the wins count');

  // foul: scratch on the 8-ball shot loses, and a scratch re-spots the cue
  await craft(base({ mode: '2p', turn: 0, groups: ['solid', 'stripe'], balls: [{ id: 0, x: 560, y: 284 }, { id: 1, x: 130, y: 90 }, { id: 10, x: 150, y: 280 }, { id: 8, x: 420, y: 190 }] }));
  await drag({ x: 560, y: 284 }, { x: 595, y: 319 });
  await page.waitForFunction((k) => { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && v.turn === 1; }, KEY + 'state', { timeout: 8000 });
  s = await state();
  const cue = s.balls.find((b) => b.id === 0);
  ok(/Foul: scratch/.test(await txt(`${ROOT} [data-status]`)), 'potting the cue ball is reported as a scratch foul');
  ok(cue && Math.abs(cue.x - 170) < 12 && Math.abs(cue.y - 190) < 12, 'scratched cue ball is re-spotted on the head spot');

  // scratch on the break: break ends, turn passes, table stays open
  await craft(base({ mode: '2p', turn: 0, groups: [null, null], open: true, breakDone: false, balls: [{ id: 0, x: 560, y: 290 }, { id: 1, x: 130, y: 90 }, { id: 10, x: 150, y: 280 }, { id: 8, x: 420, y: 190 }, { id: 2, x: 300, y: 120 }] }));
  await drag({ x: 560, y: 290 }, { x: 592, y: 324 });
  await page.waitForFunction((k) => { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && v.breakDone && v.turn === 1; }, KEY + 'state', { timeout: 8000 });
  s = await state();
  const cueBreak = s.balls.find((b) => b.id === 0);
  ok(s.breakDone && s.turn === 1 && s.groups[0] === null && s.groups[1] === null, 'scratch on the break ends the break and passes the turn without assigning groups');
  ok(/Foul on the break \(scratch\)/.test(await txt(`${ROOT} [data-status]`)), 'break scratch is reported as a break foul');
  ok(cueBreak && Math.abs(cueBreak.x - 170) < 12 && Math.abs(cueBreak.y - 190) < 12, 'cue ball is re-spotted after a break scratch');

  // 2-player result panel labels the winner and avoids AI win/loss metrics
  await craft(base({ mode: '2p', turn: 0, groups: ['solid', 'stripe'], balls: [{ id: 0, x: 500, y: 224 }, { id: 8, x: 560, y: 284 }, { id: 10, x: 130, y: 120 }, { id: 11, x: 250, y: 280 }] }));
  await drag({ x: 500, y: 224 }, { x: 534.6, y: 258.6 });
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'Player 1 wins.', '2-player 8-ball win is labelled for Player 1');
  const rs = await txt(`${ROOT} .result__stats`);
  ok(/2 players/.test(rs) && /Player 1/.test(rs) && !/AI|Wins vs/.test(rs), `2-player result stats avoid AI win/loss labels (${rs})`);
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(100);

  // AI opponent: easy pot, then continues its turn
  await craft(base({ mode: 'ai', turn: 1, balls: [{ id: 0, x: 480, y: 170 }, { id: 12, x: 560, y: 90 }, { id: 9, x: 120, y: 300 }, { id: 1, x: 130, y: 100 }, { id: 8, x: 300, y: 150 }] }));
  await page.evaluate(() => { window.__origRandom = Math.random; Math.random = () => 0.5; });
  await page.waitForFunction((k) => { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && !v.balls.some((b) => b.id === 12) && v.turn === 1 && !v.over; }, KEY + 'state', { timeout: 12000 });
  await page.evaluate(() => { if (window.__origRandom) Math.random = window.__origRandom; });
  s = await state();
  ok(s.turn === 1 && !s.balls.some((b) => b.id === 12), 'AI pots the 12-ball into the corner and keeps its turn');
  ok(s.groups[1] === 'stripe' && s.balls.some((b) => b.id === 9), 'AI group stays stripes with one ball left');

  // keyboard aim, power, and shot
  await craft(base({ mode: 'ai', turn: 0, balls: [{ id: 0, x: 170, y: 190 }, { id: 1, x: 330, y: 190 }, { id: 10, x: 500, y: 280 }, { id: 8, x: 500, y: 110 }] }));
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowLeft');
  let st = await txt(`${ROOT} [data-status]`);
  ok(/Aim up 3°, power 60%/.test(st), `keyboard changes aim and power (${st})`);
  await page.keyboard.press('Space');
  await page.waitForFunction((k) => { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && Math.abs(v.balls.find((b) => b.id === 0).x - 170) > 30; }, KEY + 'state', { timeout: 10000 });
  ok(true, 'Space shoots and the shot resolves');

  // calm mid-game table for the mobile + dark screenshots
  await craft(base({ mode: 'ai', turn: 0, balls: [{ id: 0, x: 170, y: 190 }, { id: 1, x: 250, y: 140 }, { id: 2, x: 420, y: 250 }, { id: 3, x: 510, y: 110 }, { id: 9, x: 280, y: 270 }, { id: 10, x: 390, y: 120 }, { id: 11, x: 520, y: 285 }, { id: 8, x: 330, y: 200 }] }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(280);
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
