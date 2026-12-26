// Per-game test module for Merge Drop. Runs inside the WIP harness.
export default async function ({ page, ok, shot }) {
  const KEY = '1up:v1:merge-drop:state';
  const BKEY = '1up:v1:merge-drop:best';
  const state = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
  const best = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '0'), BKEY);
  const num = async (sel) => Number((await page.locator(sel).textContent()).replace(/[^\d]/g, '') || 0);
  const base = (o = {}) => ({ v: 1, pieces: [], current: 1, next: 2, dropX: 180, score: 0, rng: 12345, overTimer: 0, over: false, ...o });
  async function craft(s) {
    await page.evaluate(({ k, st }) => {
      if (st === null) localStorage.removeItem(k);
      else localStorage.setItem(k, JSON.stringify(st));
    }, { k: KEY, st: s });
    await page.reload({ waitUntil: 'load' });
  }
  async function canvasBox() { return page.locator('[data-canvas]').boundingBox(); }
  async function clickAt(frac) {
    const b = await canvasBox();
    await page.mouse.click(b.x + b.width * frac, b.y + b.height * 0.5);
  }
  // mirror of the game's mulberry32 tier draw
  function rngNext(s) {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return [s, ((t ^ (t >>> 14)) >>> 0) / 4294967296];
  }
  const tierOf = (r) => (r < 0.4 ? 1 : r < 0.75 ? 2 : 3);
  const tiers = (s) => s.pieces.map((p) => p[0]).sort((a, b) => a - b);

  /* ---- A. fresh start ---- */
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  ok((await page.locator('[data-game="merge-drop"]').count()) === 1, 'root renders once');
  let s = await state();
  ok(!!s && s.pieces.length === 0 && [1, 2, 3].includes(s.current) && [1, 2, 3].includes(s.next) && s.score === 0, 'fresh game: empty box, valid current/next tier, score 0');
  ok((await num('[data-score]')) === 0, 'HUD score starts at 0');
  ok(await page.evaluate(() => { const c = document.querySelector('[data-canvas]'); return c.width > 200 && c.height > 260 && c.height > c.width; }), 'game canvas has a DPR-scaled backing store');
  await shot('initial');

  /* ---- B. deterministic seeded drops, drop cooldown, next preview ---- */
  {
    await craft(base({ rng: 12345, current: 1, next: 2 }));
    const [rs1, r1] = rngNext(12345);
    const exp1 = tierOf(r1);
    const [rs2, r2] = rngNext(rs1);
    const exp2 = tierOf(r2);
    await page.keyboard.press('Space');
    await page.waitForTimeout(70);
    s = await state();
    ok(s.pieces.length === 1 && s.pieces[0][0] === 1 && Math.abs(s.pieces[0][1] - 180) < 1, `Space drops the current tier-1 token at the centre (x ${s.pieces[0] && s.pieces[0][1]})`);
    ok(s.current === 2 && s.next === exp1 && s.rng === rs1, `next tier is promoted and a seeded tier is drawn (current ${s.current}, next ${s.next} vs ${exp1})`);
    await page.keyboard.press('Space');
    await page.waitForTimeout(60);
    s = await state();
    ok(s.pieces.length === 1, 'a second drop inside the 400ms cooldown is ignored');
    await page.waitForTimeout(400);
    await page.keyboard.press('Space');
    await page.waitForTimeout(70);
    s = await state();
    ok(s.pieces.length === 2 && s.pieces[1][0] === 2 && s.current === exp1 && s.next === exp2 && s.rng === rs2, `after the cooldown the next seeded token drops (current ${s.current} vs ${exp1}, next ${s.next} vs ${exp2})`);
  }

  /* ---- C. pointer aim, click drop and drag drop ---- */
  {
    await craft(base({ current: 2, next: 3, rng: 777 }));
    await clickAt(0.25);
    await page.waitForTimeout(70);
    s = await state();
    ok(s.pieces.length === 1 && s.pieces[0][0] === 2 && Math.abs(s.pieces[0][1] - 90) < 3, `click at a quarter width drops a tier-2 token at x ~ 90 (x ${s.pieces[0] && s.pieces[0][1]})`);
    await clickAt(0.75);
    await page.waitForTimeout(60);
    ok((await state()).pieces.length === 1, 'click during cooldown does not drop');
    await page.waitForTimeout(430);
    const b = await canvasBox();
    await page.mouse.move(b.x + b.width * 0.75, b.y + b.height * 0.45);
    await page.waitForTimeout(40);
    await page.mouse.click(b.x + b.width * 0.75, b.y + b.height * 0.45);
    await page.waitForTimeout(70);
    s = await state();
    ok(s.pieces.length === 2 && Math.abs(s.pieces[1][1] - 270) < 3, `hovering then clicking at three-quarter width drops at x ~ 270 (x ${s.pieces[1] && s.pieces[1][1]})`);
    await page.waitForTimeout(430);
    await page.mouse.move(b.x + b.width * 0.3, b.y + b.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width * 0.5, b.y + b.height * 0.5, { steps: 4 });
    await page.mouse.move(b.x + b.width * 0.62, b.y + b.height * 0.5, { steps: 4 });
    await page.mouse.up();
    await page.waitForTimeout(70);
    s = await state();
    ok(s.pieces.length === 3 && Math.abs(s.pieces[2][1] - 223) < 4, `pressing, dragging and releasing drops at the release point x ~ 223 (x ${s.pieces[2] && s.pieces[2][1]})`);
  }

  /* ---- D. keyboard aim and drop ---- */
  {
    await craft(base({ current: 1, next: 1, rng: 999, dropX: 180 }));
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(260);
    await page.keyboard.up('ArrowRight');
    await page.keyboard.press('Space');
    await page.waitForTimeout(70);
    s = await state();
    const x1 = s.pieces[0][1];
    ok(s.pieces.length === 1 && x1 > 218 && x1 < 272, `holding ArrowRight moves the dropper right, Space drops there (x ${x1})`);
    await page.keyboard.press('Space');
    await page.waitForTimeout(50);
    ok((await state()).pieces.length === 1, 'Space inside the cooldown is ignored');
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(430);
    await page.keyboard.up('ArrowLeft');
    await page.keyboard.press('Space');
    await page.waitForTimeout(70);
    s = await state();
    const x2 = s.pieces[1][1];
    ok(s.pieces.length === 2 && x2 < x1 - 60 && x2 > 100 && x2 < 180, `holding ArrowLeft moves back left and drops there (x ${x2} vs ${x1})`);
    const keys = await page.evaluate(() => {
      const game = document.querySelector('[data-game="merge-drop"]');
      const plain = game.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowLeft' }));
      const ctrl = game.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', ctrlKey: true, bubbles: true, cancelable: true }));
      return { plain, ctrl };
    });
    ok(keys.plain === false && keys.ctrl === true, 'arrow keys call preventDefault; Ctrl+Arrow is ignored');
  }

  /* ---- E. equal tiers merge into the next tier and score ---- */
  {
    await craft(base({ pieces: [[1, 112, 200, 0, 0], [1, 134, 200, 0, 0]], current: 2, next: 3, rng: 5 }));
    await page.waitForTimeout(1300);
    s = await state();
    ok(s.pieces.length === 1 && s.pieces[0][0] === 2, `two touching tier-1 tokens merge into one tier-2 token (${tiers(s).join(',')})`);
    ok(Math.abs(s.pieces[0][1] - 123) < 3, `merged token appears at the midpoint and settles (x ${s.pieces[0][1]})`);
    ok(s.score === 1, `merging two tier-1 tokens scores 1 (score ${s.score})`);
    ok(Math.abs(s.pieces[0][2] - 464) < 2, `tier-2 token rests on the floor at y = 480 - 16 (y ${s.pieces[0][2]})`);
    ok((await best()) === 1 && (await num('[data-best]')) === 1, 'best score saved after the merge');
    ok((await page.locator('.result').count()) === 0, 'no overflow overlay from a normal merge');
  }

  /* ---- F. unequal tiers do not merge ---- */
  {
    await craft(base({ pieces: [[2, 16, 420, 0, 0], [1, 12, 390, 0, 0]], current: 3, next: 1, rng: 5 }));
    await page.waitForTimeout(1200);
    await page.keyboard.press('Space'); // dropping flushes the settled pile to storage
    await page.waitForTimeout(60);
    s = await state();
    const pile = s.pieces.slice(0, 2);
    ok(pile.length === 2 && pile.map((p) => p[0]).sort().join(',') === '1,2' && s.score === 0, `touching tokens of different tiers do not merge (tiers ${pile.map((p) => p[0]).join(',')}, score ${s.score})`);
    ok(Math.abs(pile[0][2] - 464) < 2 && Math.abs(pile[1][2] - 436) < 3, `tier-2 rests on the floor at y 464 and tier-1 stacks on it at y 436 (y ${pile[0][2]}, ${pile[1][2]})`);
  }

  /* ---- G. chain merge: pair, pair, then the results fuse again ---- */
  {
    await craft(base({ pieces: [[1, 170, 460, 0, 0], [1, 190, 460, 0, 0], [1, 170, 424, 0, 0], [1, 190, 424, 0, 0]], current: 1, next: 1, rng: 5 }));
    await page.waitForTimeout(1400);
    s = await state();
    ok(s.pieces.length === 1 && s.pieces[0][0] === 3, `chain merge resolves to one tier-3 token (tiers ${tiers(s).join(',')})`);
    ok(s.score === 5, `chain merge scores 1 + 1 + 3 = 5 (score ${s.score})`);
    ok(Math.abs(s.pieces[0][2] - 459) < 3, `tier-3 token settles on the floor at y = 459 (y ${s.pieces[0][2]})`);
  }

  /* ---- H. two tier-11 tokens vanish for 66; tier 10 + tier 10 makes tier 11 for 55 ---- */
  {
    await craft(base({ pieces: [[11, 90, 394, 0, 0], [11, 260, 394, 0, 0]], current: 1, next: 1, rng: 5, score: 100 }));
    await page.waitForTimeout(900);
    s = await state();
    ok(s.pieces.length === 0 && s.score === 166, `two tier-11 tokens vanish and add 66 points (pieces ${s.pieces.length}, score ${s.score})`);
    ok(s.over === false && (await page.locator('.result').count()) === 0, 'vanishing tier-11 tokens do not end the game');
    await craft(base({ pieces: [[10, 80, 400, 0, 0], [10, 220, 400, 0, 0]], current: 1, next: 1, rng: 5 }));
    await page.waitForTimeout(900);
    s = await state();
    ok(s.pieces.length === 1 && s.pieces[0][0] === 11 && Math.abs(s.pieces[0][2] - 394) < 2, `two tier-10 tokens merge into a tier-11 token resting on the floor (tier ${s.pieces[0] && s.pieces[0][0]}, y ${s.pieces[0] && s.pieces[0][2]})`);
    ok(s.score === 55, `merging tier-10 tokens scores 55 (score ${s.score})`);
  }

  /* ---- I. stable pile: resolves overlaps, stays inside the box, no drift at rest ---- */
  {
    await craft(base({ pieces: [[4, 34, 440, 0, 0], [5, 110, 430, 0, 0], [6, 47, 390, 0, 0]], current: 1, next: 1, rng: 5 }));
    await page.waitForTimeout(1600);
    await page.keyboard.press('Space'); // dropping flushes the live pile positions to storage
    await page.waitForTimeout(60);
    const a = await state();
    const inBounds = a.pieces.slice(0, 3).every((p) => {
      const r = [12, 16, 21, 27, 34, 41, 48, 56, 65, 75, 86][p[0] - 1];
      return p[1] - r >= -1 && p[1] + r <= 361 && p[2] - r >= -1 && p[2] + r <= 481;
    });
    ok(a.pieces.length === 4 && a.pieces.slice(0, 3).map((p) => p[0]).sort().join(',') === '4,5,6' && inBounds, `three different tiers settle inside the walls without merging (${JSON.stringify(a.pieces.slice(0, 3).map((p) => [p[0], p[1], p[2]]))})`);
    ok(a.pieces.slice(0, 3).every((p) => p[2] > 300), `settled pile dropped to the lower part of the box (y ${a.pieces.slice(0, 3).map((p) => p[2]).join(', ')})`);
    await page.waitForTimeout(1000);
    await page.keyboard.press('Space');
    await page.waitForTimeout(60);
    const b = await state();
    const drift = Math.max(...a.pieces.slice(0, 3).map((p, i) => Math.max(Math.abs(p[1] - b.pieces[i][1]), Math.abs(p[2] - b.pieces[i][2]))));
    ok(drift < 1.5, `pile does not drift or jitter while at rest (max drift ${drift.toFixed(2)}px over 1s)`);
  }

  /* ---- J. overflow after the 2 second danger timer ---- */
  {
    const stack = [[11, 86, 394, 0, 0], [10, 75, 233.38, 0, 0], [9, 65, 93.74, 0, 0]];
    await craft(base({ pieces: stack, current: 1, next: 2, rng: 42, score: 100, overTimer: 0 }));
    ok((await page.locator('.result').count()) === 0, 'overflow stack does not end the game immediately');
    await page.waitForTimeout(1050);
    ok((await page.locator('.result__title').count()) === 0, 'timer is still running after 1.05s above the danger line');
    await shot('warning');
    await page.locator('.result__title').waitFor({ state: 'visible', timeout: 3500 }).catch(() => {});
    s = await state();
    ok(s.over === true, 'game over after a token rests above the danger line for 2 seconds');
    ok(await page.locator('.result__title').isVisible(), 'overflow overlay appears');
    ok((await page.locator('.result__title').textContent()).includes('box is full'), 'overlay title names the overflow');
    ok((await page.locator('.result').textContent()).includes('100'), 'overlay shows the final score');
    ok((await page.locator('.result').textContent()).includes('Tier 11'), 'overlay shows the top tier on the board');
    await shot('gameover');
    await page.click('.result .btn--primary');
    await page.waitForTimeout(200);
    s = await state();
    ok((await page.locator('.result').count()) === 0 && s.score === 0 && s.pieces.length === 0 && s.over === false, 'Play again resets the box and score');
    ok(s.current >= 1 && s.current <= 3 && s.next >= 1 && s.next <= 3, 'Play again deals a new current and next tier');
  }

  /* ---- K. danger timer drains when the line is clear ---- */
  {
    await craft(base({ pieces: [[11, 86, 394, 0, 0], [8, 56, 255.2, 0, 0]], current: 1, next: 1, rng: 5, overTimer: 1900 }));
    await page.waitForTimeout(520);
    await page.keyboard.press('Space'); // drop() saves the live overTimer
    await page.waitForTimeout(70);
    s = await state();
    ok(s.over === false && (await page.locator('.result').count()) === 0, 'no overflow while every token is below the line');
    ok(s.overTimer < 950, `overflow timer drains at 2.5x when the line is clear (1900 -> ${s.overTimer} after ~0.6s)`);
  }

  /* ---- L. reload persistence and live drop save ---- */
  {
    await craft(base({ pieces: [[4, 80, 400, 0, 0], [2, 300, 300, 0, 0]], current: 3, next: 1, dropX: 120, score: 12, rng: 4242 }));
    s = await state();
    const saved = JSON.stringify({ pieces: s.pieces, current: s.current, next: s.next, score: s.score, dropX: s.dropX, rng: s.rng });
    ok(s.current === 3 && s.next === 1 && Math.abs(s.dropX - 120) < 0.1 && s.score === 12 && s.pieces.length === 2, 'crafted mid-game state loads');
    ok((await num('[data-score]')) === 12, 'HUD shows the restored score');
    await page.reload({ waitUntil: 'load' });
    s = await state();
    ok(JSON.stringify({ pieces: s.pieces, current: s.current, next: s.next, score: s.score, dropX: s.dropX, rng: s.rng }) === saved, 'reload restores pieces, tiers, score, aim and RNG without drift');
    // live flow: drop, settle, then reload
    await page.waitForTimeout(300);
    await page.mouse.click((await canvasBox()).x + (await canvasBox()).width * 0.5, (await canvasBox()).y + (await canvasBox()).height * 0.4);
    await page.waitForTimeout(1400);
    const live = await state();
    ok(live.pieces.length === 3 && Math.abs(live.pieces[2][1] - 180) < 4 && live.pieces[2][2] > 100, `dropped token is persisted at its settled position (x ${live.pieces[2][1]}, y ${live.pieces[2][2]})`);
    await page.reload({ waitUntil: 'load' });
    const after = await state();
    ok(after.pieces.length === 3 && JSON.stringify(after.pieces) === JSON.stringify(live.pieces) && after.score === live.score && (await num('[data-score]')) === live.score, 'reload keeps the settled pile and score');
  }

  /* ---- M. mid-game, dark theme and desktop 1280x800 fit ---- */
  await page.setViewportSize({ width: 1280, height: 800 });
  {
    const pile = [
      [6, 45, 439, 0, 0], [5, 122, 446, 0, 0], [4, 190, 453, 0, 0], [3, 322, 459, 0, 0],
      [2, 236, 464, 0, 0], [1, 270, 468, 0, 0], [3, 45, 377, 0, 0], [2, 118, 396, 0, 0], [5, 290, 380, 0, 0],
    ];
    await craft(base({ pieces: pile, current: 2, next: 3, score: 42, rng: 2024, dropX: 240 }));
    await page.waitForTimeout(900);
    const d = await page.evaluate(() => {
      const g = document.querySelector('.g-merge-drop').getBoundingClientRect();
      const c = document.querySelector('[data-canvas]').getBoundingClientRect();
      const p = document.querySelector('.game__panel').getBoundingClientRect();
      return { sw: document.documentElement.scrollWidth, iw: window.innerWidth, bottom: Math.round(g.bottom), panel: Math.round(p.bottom), cw: Math.round(c.width), ch: Math.round(c.height) };
    });
    ok(d.sw <= d.iw, `desktop 1280x800: no horizontal overflow (${d.sw} <= ${d.iw})`);
    ok(d.bottom <= 800, `desktop 1280x800: game fits above the fold (bottom ${d.bottom}, panel bottom ${d.panel})`);
    ok(Math.abs(d.cw / d.ch - 0.75) < 0.02 && d.ch >= 380, `desktop: box keeps its 3:4 aspect and is large enough (${d.cw}x${d.ch})`);
    ok((await page.locator('.result').count()) === 0, 'mid-game pile does not trigger overflow');
    await shot('midgame');
    await page.click('[data-theme-toggle]');
    await page.waitForTimeout(250);
    ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggled');
    await shot('dark');
    await page.click('[data-theme-toggle]');
    await page.waitForTimeout(150);
    const bestBefore = await best();
    await page.click('[data-new]');
    await page.waitForTimeout(150);
    s = await state();
    ok(s.score === 0 && s.pieces.length === 0 && s.over === false && (await num('[data-score]')) === 0, 'New game button restarts with an empty box');
    ok((await num('[data-best]')) === bestBefore && bestBefore > 0, `New game keeps the best score (${bestBefore})`);
    ok(await page.evaluate(() => document.activeElement === document.querySelector('[data-canvas]')), 'New game moves focus from the HUD button to the game canvas');
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(180);
    await page.keyboard.up('ArrowLeft');
    await page.keyboard.press('Space');
    await page.waitForTimeout(80);
    s = await state();
    ok(s.pieces.length === 1 && s.score === 0 && s.over === false, 'keyboard aim and Space drop work straight after clicking New game (Space drops instead of restarting)');
    await page.click('[data-new]');
    await page.waitForTimeout(120);
  }

  /* ---- N. mobile fit at 390x844 ---- */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  {
    const m = await page.evaluate(() => {
      const g = document.querySelector('.g-merge-drop').getBoundingClientRect();
      const c = document.querySelector('[data-canvas]').getBoundingClientRect();
      return { sw: document.documentElement.scrollWidth, iw: window.innerWidth, bottom: Math.round(g.bottom), cw: Math.round(c.width), ch: Math.round(c.height), ct: Math.round(c.top), cb: Math.round(c.bottom) };
    });
    ok(m.sw <= m.iw, `mobile: no horizontal overflow (${m.sw} <= ${m.iw})`);
    ok(m.bottom <= 844, `mobile: game fits above the fold (bottom ${m.bottom} <= 844)`);
    ok(Math.abs(m.cw / m.ch - 0.75) < 0.02 && m.cw >= 300 && m.cw <= 345, `mobile: canvas scales to the panel width with a 3:4 aspect (${m.cw}x${m.ch})`);
    await clickAt(0.4);
    await page.waitForTimeout(80);
    const sm = await state();
    ok(sm.pieces.length === 1 && Math.abs(sm.pieces[0][1] - 144) < 4, `mobile: tapping the canvas drops a token at the tap position (x ${sm.pieces[0] && sm.pieces[0][1]})`);
    await page.waitForTimeout(500);
    await clickAt(0.6);
    await page.waitForTimeout(500);
    await shot('mobile');
    await page.setViewportSize({ width: 1360, height: 900 });
  }
}
