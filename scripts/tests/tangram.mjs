import { fit, installCraft, craft as craftStore } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="tangram"]', KEY = '1up:v1:tangram:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__tg.state);
  const T = () => page.evaluate(() => window.__tg.targets.map((t) => ({ idx: t.idx, piece: t.piece, type: t.type, k: t.k, f: t.f, cx: t.cx, cy: t.cy })));
  const wait = () => page.waitForSelector(`${ROOT} .tg-piece`);
  const boardBox = () => page.locator('.tg-board').boundingBox();

  // A screen point that really hits piece i (not covered by another piece).
  async function pointOnPiece(i) {
    return await page.evaluate((idx) => {
      const board = document.querySelector('.tg-board').getBoundingClientRect();
      const poly = document.querySelector(`[data-tg-piece="${idx}"]`);
      const m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(poly.getAttribute('transform'));
      const cx = parseFloat(m[1]), cy = parseFloat(m[2]);
      const pts = poly.getAttribute('points').trim().split(/\s+/).map((s) => s.split(',').map(Number));
      const cands = [[0, 0]];
      for (const p of pts) { cands.push([p[0] * 0.5, p[1] * 0.5]); cands.push([p[0] * 0.25, p[1] * 0.25]); }
      for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) cands.push([(pts[a][0] + pts[b][0]) * 0.28, (pts[a][1] + pts[b][1]) * 0.28]);
      for (const [dx, dy] of cands) {
        const x = cx + dx, y = cy + dy, sx = board.left + x / 100 * board.width, sy = board.top + y / 100 * board.height;
        if (document.elementFromPoint(sx, sy) === poly) return { x: sx, y: sy };
      }
      return null;
    }, i);
  }
  async function clickPiece(i) {
    const pt = await pointOnPiece(i);
    if (!pt) throw new Error('no clickable point on piece ' + i);
    await page.mouse.click(pt.x, pt.y);
    await page.waitForTimeout(40);
  }
  async function dragPiece(i, tx, ty) {
    const pt = await pointOnPiece(i);
    if (!pt) throw new Error('no clickable point on piece ' + i);
    const box = await boardBox();
    await page.mouse.move(pt.x, pt.y);
    await page.mouse.down();
    await page.mouse.move(box.x + tx / 100 * box.width, box.y + ty / 100 * box.height, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(60);
  }
  async function orientTo(i, k, f) {
    let s = await S();
    let p = s.pieces[i];
    const turns = (k - p[2] + 8) % 8;
    for (let n = 0; n < turns; n++) await page.keyboard.press('r');
    if (p[3] !== f) await page.keyboard.press('f');
  }

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await wait();
  await installCraft(page, KEY);

  // Initial state
  ok((await page.locator('.tg-piece').count()) === 7 && (await page.locator('.tg-sil polygon').count()) === 7, 'seven pieces and a seven-piece silhouette render');
  ok((await page.locator('[data-level] option').count()) === 12, 'level picker lists 12 silhouettes');
  ok((await txt('[data-tg-placed]')) === '0/7' && (await txt('[data-tg-solved]')) === '0/12', 'HUD starts at 0/7 placed and 0/12 solved');
  ok((await page.locator('[data-rotate]').isDisabled()) && (await page.locator('[data-flip]').isDisabled()), 'rotate and flip are disabled with no piece selected');
  ok((await txt('[data-hint]')) === 'Hint (3)' && !(await page.locator('[data-hint]').isDisabled()), 'Hint starts with three per silhouette');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom})`);
  await shot('initial');

  // Select a piece by pointer, rotate with R and flip with F
  await clickPiece(0);
  let s = await S();
  ok((await page.evaluate(() => window.__tg.sel)) === 0 && !(await page.locator('[data-rotate]').isDisabled()), 'clicking a piece selects it and enables the tools');
  const k0 = s.pieces[0][2], f0 = s.pieces[0][3];
  await page.keyboard.press('r');
  s = await S();
  ok(s.pieces[0][2] === (k0 + 1) % 8, 'R rotates the selected piece by 45 degrees');
  await page.keyboard.press('f');
  s = await S();
  ok(s.pieces[0][3] === (f0 ? 0 : 1), 'F flips the selected piece');
  await page.click('[data-rotate]');
  s = await S();
  ok(s.pieces[0][2] === (k0 + 2) % 8, 'Rotate button rotates the selected piece');

  // Snap piece 0 into its target with a pointer drag
  let targets = await T();
  const t0 = targets[0];
  await orientTo(0, t0.k, t0.f);
  await dragPiece(0, t0.cx, t0.cy);
  s = await S();
  ok(s.pieces[0][4] === 0 && (await page.locator('.tg-piece.is-locked').count()) === 1, 'a piece dropped on its target with the right orientation snaps and locks');
  ok((await txt('[data-tg-placed]')) === '1/7', 'placed counter updates to 1/7');
  ok(Math.abs(s.pieces[0][0] - t0.cx) < 0.01 && Math.abs(s.pieces[0][1] - t0.cy) < 0.01, 'snapped piece sits exactly on the target');

  // Wrong orientation near the target does not lock and explains why
  const t1 = targets[1];
  await clickPiece(1);
  await orientTo(1, (t1.k + 2) % 8, t1.f);
  await dragPiece(1, t1.cx, t1.cy);
  s = await S();
  ok(s.pieces[1][4] === -1 && (await txt('[data-status]')).includes('Rotate or flip'), 'a piece with the wrong orientation does not snap and the status explains why');
  await orientTo(1, t1.k, t1.f);
  s = await S();
  ok(s.pieces[1][4] === 1 && (await txt('[data-tg-placed]')) === '2/7', 'rotating the piece to the right orientation in place snaps and locks it');

  // Hint places the next piece, capped at 3 per silhouette
  await page.click('[data-hint]');
  s = await S();
  const t2 = targets.find((t) => t.piece === 2);
  ok(s.pieces[2][4] === t2.idx && s.hints === 1 && (await txt('[data-tg-placed]')) === '3/7', 'Hint places the next piece on its own target and counts the hint');
  ok((await txt('[data-hint]')) === 'Hint (2)', 'Hint shows two left after one is spent');
  await page.click('[data-hint]'); await page.click('[data-hint]');
  s = await S();
  ok(s.hints === 3 && (await txt('[data-tg-placed]')) === '5/7' && (await page.locator('.tg-piece.is-locked').count()) === 5, 'three hints place three more pieces');
  ok(await page.locator('[data-hint]').isDisabled() && (await txt('[data-hint]')) === 'Hint (0)' && (await page.locator('[data-hint]').getAttribute('aria-label')).includes('no hints left'), 'Hint disables at the three-hint limit');
  await page.evaluate(() => document.querySelector('[data-hint]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  s = await S();
  ok(s.hints === 3 && (await txt('[data-tg-placed]')) === '5/7', 'extra hint clicks are refused at the limit');
  await page.reload({ waitUntil: 'networkidle' });
  await wait();
  s = await S();
  ok(s.hints === 3 && await page.locator('[data-hint]').isDisabled() && (await txt('[data-tg-placed]')) === '5/7', 'spent hint allowance survives reload');
  // place the last two pieces by hand to finish the silhouette
  targets = await T();
  for (const i of [5, 6]) {
    const ti = targets.find((t) => t.piece === i);
    await clickPiece(i);
    await orientTo(i, ti.k, ti.f);
    await dragPiece(i, ti.cx, ti.cy);
  }
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.done === true && s.hints === 3 && (await page.locator('.tg-piece.is-locked').count()) === 7, 'placing the last two pieces by hand ends the puzzle');
  ok((await txt('.result__title')) === 'Square filled.' && (await txt('.result__kicker')).toLowerCase().includes('silhouette'), 'win overlay names the filled silhouette');
  ok((await txt('.result__text')).includes('Hints used: 3.'), 'overlay reports the three hints used');
  ok((await txt('[data-tg-solved]')) === '1/12', 'solved counter updates to 1/12');
  const savedSolved = await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:tangram:solved')));
  ok(Array.isArray(savedSolved) && savedSolved.includes(0), 'solved list is saved');
  await page.waitForTimeout(350);
  await shot('result');
  await page.locator('.result__actions button', { hasText: 'Next silhouette' }).click();
  await page.waitForTimeout(80);
  s = await S();
  ok(s.lvl === 1 && s.done === false && s.hints === 0 && (await page.locator('.tg-piece.is-locked').count()) === 0 && (await page.locator('.result').count()) === 0, 'Next silhouette loads puzzle 2 with fresh pieces');

  // Reload persistence: rotation, position and a hinted lock survive a reload
  await clickPiece(0);
  const kBefore = (await S()).pieces[0][2];
  await page.keyboard.press('r'); await page.keyboard.press('r');
  await dragPiece(0, 30, 70);
  s = await S();
  const moved = { k: s.pieces[0][2], x: s.pieces[0][0], y: s.pieces[0][1] };
  ok(moved.k === (kBefore + 2) % 8 && Math.abs(moved.x - 30) < 1 && Math.abs(moved.y - 70) < 1, `dragging moves a piece to the drop point (k ${moved.k}, at ${moved.x.toFixed(1)}, ${moved.y.toFixed(1)})`);
  await page.reload({ waitUntil: 'networkidle' });
  await wait();
  s = await S();
  ok(s.lvl === 1 && s.pieces[0][2] === moved.k && Math.abs(s.pieces[0][0] - moved.x) < 0.01 && Math.abs(s.pieces[0][1] - moved.y) < 0.01, 'reload restores the piece position and rotation');
  await page.click('[data-hint]');
  await page.waitForTimeout(60);
  const hinted = await S();
  ok(hinted.pieces[0][4] >= 0 && hinted.hints === 1, 'Hint locks the first unlocked piece on puzzle 2');
  ok(await page.evaluate(() => {
    let seenLoose = false;
    return [...document.querySelectorAll('.tg-piece')].every((el) => {
      const locked = el.classList.contains('is-locked');
      if (!locked) seenLoose = true;
      return !(locked && seenLoose);
    });
  }), 'locked pieces paint beneath loose pieces so a hint never hides loose pieces');
  await page.reload({ waitUntil: 'networkidle' });
  await wait();
  s = await S();
  ok(s.pieces[0][4] === hinted.pieces[0][4] && s.hints === 1 && (await txt('[data-tg-placed]')) === '1/7', 'reload keeps hinted pieces locked and the hint count');
  await page.click('[data-new]');
  await page.waitForTimeout(60);
  s = await S();
  ok(s.hints === 0 && s.pieces.every((p) => p[4] === -1) && (await txt('[data-tg-placed]')) === '0/7', 'Restart unlocks every piece and resets hints');

  // Level picker: jump to the last silhouette
  await page.selectOption('[data-level]', '11');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.lvl === 11 && (await page.locator('.tg-piece').count()) === 7 && (await page.locator('[data-level]').inputValue()) === '11', 'level picker loads the Diamond silhouette');
  await page.selectOption('[data-level]', '0');
  await page.waitForTimeout(80);

  // Keyboard-only solve of the square: select with Enter, rotate with R, move with arrows, snap by drag
  targets = await T();
  await page.locator('[data-tg-piece="0"]').focus();
  await page.keyboard.press('Enter');
  ok((await page.evaluate(() => window.__tg.sel)) === 0, 'focusing a piece and pressing Enter selects it');
  await orientTo(0, targets[0].k, targets[0].f);
  const before = (await S()).pieces[0];
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  const after = (await S()).pieces[0];
  ok(Math.abs(after[0] - before[0] - 2) < 0.01 && Math.abs(after[1] - before[1] - 2) < 0.01, 'arrow keys move the selected piece by two units');
  // An arrow-key step into the snap radius locks the piece exactly like a drag does.
  await page.evaluate(() => {
    const t = window.__tg.targets[0], p = window.__tg.state.pieces[0];
    p[0] = t.cx - 3; p[1] = t.cy; p[2] = t.k; p[3] = t.f;
    window.__tg.select(0);
  });
  await page.keyboard.press('ArrowRight');
  s = await S();
  ok(s.pieces[0][4] === 0 && Math.abs(s.pieces[0][0] - targets[0].cx) < 0.01 && (await page.locator('.tg-piece.is-locked').count()) === 1, 'arrow-key moves trigger snap when the piece enters its target');
  await page.keyboard.press('Escape');
  ok((await page.evaluate(() => window.__tg.sel)) === -1, 'Escape deselects the piece');

  // Dark mode
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(180);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await page.click('[data-hint]'); await page.click('[data-hint]');
  await page.waitForTimeout(150);
  await shot('dark');

  // Mobile fit
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(200);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and fits the first screen (bottom ${f.bottom}, vh ${f.vh})`);
  const board = await boardBox();
  ok(board.width >= 300 && board.height >= 300, `board stays large on mobile (${Math.round(board.width)}px)`);
  await shot('mobile');
  await page.selectOption('[data-level]', '3');
  await page.waitForTimeout(100);
  const picker = await page.evaluate(() => {
    const sel = document.querySelector('[data-level]'), cs = getComputedStyle(sel);
    const c = document.createElement('canvas').getContext('2d');
    c.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    const label = sel.options[sel.selectedIndex].textContent;
    return { label, selW: sel.getBoundingClientRect().width, textW: c.measureText(label).width, sw: document.documentElement.scrollWidth, iw: innerWidth };
  });
  ok(picker.label.startsWith('Parallelogram') && picker.selW >= picker.textW + 20, `390x844: "Parallelogram" fits the puzzle picker without truncation (${picker.selW.toFixed(0)}px for ${picker.textW.toFixed(0)}px text)`);
  ok(picker.sw <= picker.iw, '390x844: the wider picker causes no horizontal overflow');
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(150);

  // A dismissed result stays closed after reload, while a fresh solve still opens it.
  await page.setViewportSize({ width: 1280, height: 800 });
  const solvedState = await page.evaluate(() => {
    const st = window.__tg.state, pieces = new Array(7);
    window.__tg.targets.forEach((t) => { pieces[t.piece] = [t.cx, t.cy, t.k, t.f, t.idx]; });
    return { v: 1, lvl: st.lvl, pieces: pieces, hints: 0, done: true, dismissed: false };
  });
  await page.evaluate(({ k, v }) => localStorage.setItem(k, JSON.stringify(v)), { k: KEY + 'state', v: solvedState });
  await page.reload({ waitUntil: 'networkidle' });
  await wait();
  await page.waitForSelector(`${ROOT} .result`);
  ok((await page.locator(`${ROOT} .result__title`).count()) === 1, 'reloading a solved silhouette shows the result when it was not dismissed');
  await page.locator('.result__actions button', { hasText: 'View board' }).click();
  await page.waitForTimeout(80);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await S()).dismissed === true, 'View board dismisses the result and saves the dismissed flag');
  await page.reload({ waitUntil: 'networkidle' });
  await wait();
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await S()).dismissed === true, 'a dismissed result stays closed after reload');
}
