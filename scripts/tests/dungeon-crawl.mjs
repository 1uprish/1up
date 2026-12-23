import { fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="dungeon-crawl"]', KEY = '1up:v1:dungeon-crawl:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__dc.state);
  const key = async (k) => { await page.keyboard.press(k); await page.waitForTimeout(30); };
  const clearWall = () => page.evaluate(() => {
    const s = window.__dc.state, p = s.p;
    s.floor.rows = Array.from({ length: 10 }, (_, y) => y === p.y ? '###############'.slice(0, p.x) + '.' + '###############'.slice(p.x + 1) : '###############');
    s.floor.enemies = []; s.floor.potions = []; s.floor.stairs = [14, 9];
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .dc-key`);
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator(`${ROOT} canvas`).isVisible()), 'root and canvas render');
  let s = await S();
  ok(s.depth === 1 && s.hp === 14 && s.potions === 0 && s.floor.rows.length === 10 && s.floor.rows.every((r) => r.length === 15), 'fresh run starts on depth 1 with 14 health on a 15x10 map');
  ok(s.floor.enemies.length >= 2 && s.floor.enemies.every((e) => e.hp >= 2 && e.mhp === e.hp) && s.floor.potions.length === 1, 'floor 1 spawns rats and one potion');
  ok((await txt('[data-dc-depth]')) === '1/10' && (await txt('[data-dc-hp]')) === '14/14' && (await txt('[data-dc-potions]')) === '0' && (await txt('[data-dc-best]')) === '1', 'HUD starts at depth 1, 14/14 HP, 0 potions, best 1');
  ok(await page.locator('[data-dc-potion]').isDisabled(), 'potion button is disabled with no potions');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no overflow`);
  await shot('initial');

  // keyboard movement, turn cost and wall block
  const p0 = { ...s.p };
  await key('ArrowRight');
  s = await S();
  ok(s.p.x === p0.x + 1 && s.p.y === p0.y && s.turns === 1, 'ArrowRight moves the player one tile and uses one turn');
  await key('a');
  s = await S();
  ok(s.p.x === p0.x && s.turns === 2, 'A moves back left');
  await key(' ');
  s = await S();
  ok(s.turns === 3 && s.p.x === p0.x, 'Space waits one turn');
  await clearWall();
  await key('ArrowUp');
  s = await S();
  ok(s.turns === 3 && (await txt('[data-dc-status]')).includes('wall'), 'walking into a wall is refused and costs no turn');
  // restore a real floor from the saved run
  await page.reload({ waitUntil: 'networkidle' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForSelector(`${ROOT} .dc-key`);
  s = await S();
  const px = s.p.x, py = s.p.y;
  // potion pickup, drink, and empty-potion refusal
  await page.evaluate(({ px, py }) => { const st = window.__dc.state; st.floor.enemies = []; st.floor.potions = [[px + 1, py]]; st.floor.rows[py] = st.floor.rows[py].slice(0, px + 1) + '.' + st.floor.rows[py].slice(px + 2); }, { px, py });
  await key('d');
  s = await S();
  ok(s.p.x === px + 1 && s.potions === 1 && s.floor.potions.length === 0, 'walking over a potion picks it up');
  await key('q');
  s = await S();
  ok(s.potions === 1 && (await txt('[data-dc-status]')).includes('full'), 'drinking at full health is refused and keeps the potion');
  await page.evaluate(() => { window.__dc.state.hp = 6; });
  await key('q');
  s = await S();
  ok(s.hp === 11 && s.potions === 0, 'drinking a potion heals 5 health and uses it');
  await key('q');
  s = await S();
  ok(s.potions === 0 && (await txt('[data-dc-status]')).includes('No potions'), 'drinking with no potions is refused');

  // combat: bump attack, enemy counterattack, kill
  await page.evaluate(({ px, py }) => { const st = window.__dc.state; st.hp = 14; st.p = { x: px, y: py }; st.floor.enemies = [{ t: 'goblin', x: px + 1, y: py, hp: 6, mhp: 6, atk: 2 }]; st.floor.potions = []; st.turns = 10; }, { px, py });
  await key('ArrowRight');
  s = await S();
  ok(s.floor.enemies.length === 1 && s.floor.enemies[0].hp === 3 && s.hp === 12 && s.p.x === px, 'bumping a monster deals 3 damage and it hits back for 2');
  await key('ArrowRight');
  s = await S();
  ok(s.floor.enemies.length === 0 && s.hp === 12 && s.turns === 12 && (await txt('[data-dc-status]')).includes('falls'), 'a second hit kills the goblin before it can strike again (2 damage taken in total)');

  // stairs descend, floor rebuilt, best depth saved
  await page.evaluate(({ px, py }) => { const st = window.__dc.state; st.floor.enemies = []; st.floor.stairs = [px + 1, py]; st.floor.rows[py] = st.floor.rows[py].slice(0, px + 1) + '.' + st.floor.rows[py].slice(px + 2); }, { px, py });
  const seed0 = s.seed;
  await key('d');
  s = await S();
  ok(s.depth === 2 && s.seed === seed0 && s.p.x === s.floor.start[0] && s.p.y === s.floor.start[1] && s.floor.enemies.length >= 2, 'taking the stairs descends to depth 2 and rebuilds the floor from the same seed');
  ok((await txt('[data-dc-depth]')) === '2/10' && (await txt('[data-dc-best]')) === '2', 'HUD shows depth 2 and the new best depth of 2');
  ok((await page.evaluate((k) => localStorage.getItem(k + 'best'), KEY)) === '2', 'best depth is persisted');
  const same = await page.evaluate(() => JSON.stringify(window.__dc.buildFloor(4, 98765)) === JSON.stringify(window.__dc.buildFloor(4, 98765)) && JSON.stringify(window.__dc.buildFloor(4, 98765)) !== JSON.stringify(window.__dc.buildFloor(4, 98766)));
  ok(same, 'seeded floors are deterministic and differ between seeds');

  const genBad = await page.evaluate(() => {
    const out = [], W = 15, H = 10;
    for (let d = 1; d <= 10; d++) for (let k = 0; k < 20; k++) {
      const seed = 100000 + k * 7919 + d * 131, f = window.__dc.buildFloor(d, seed);
      const seen = new Set([f.start.join(',')]), q = [f.start];
      while (q.length) {
        const [x, y] = q.shift();
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy, key = nx + ',' + ny;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen.has(key) || f.rows[ny].charAt(nx) === '#') continue;
          seen.add(key); q.push([nx, ny]);
        }
      }
      if (!seen.has(f.stairs.join(','))) out.push('unreachable stairs d' + d + ' ' + seed);
      const open = (x, y) => f.rows[y].charAt(x) === '.';
      if (!open(f.start[0], f.start[1]) || !open(f.stairs[0], f.stairs[1])) out.push('start or stairs on a wall d' + d + ' ' + seed);
      const wantE = 2 + Math.min(5, Math.floor((d - 1) / 2)) + (d === 10 ? 1 : 0), wantP = 1 + (d >= 5 ? 1 : 0);
      if (f.enemies.length !== wantE) out.push('enemy count ' + f.enemies.length + ' d' + d + ' ' + seed);
      if (f.potions.length !== wantP) out.push('potion count ' + f.potions.length + ' d' + d + ' ' + seed);
      const occ = new Set([f.start.join(','), f.stairs.join(',')]);
      for (const e of f.enemies) {
        const key = e.x + ',' + e.y;
        if (!open(e.x, e.y) || occ.has(key)) out.push('enemy placement d' + d + ' ' + seed);
        if (Math.abs(e.x - f.start[0]) + Math.abs(e.y - f.start[1]) < 2) out.push('enemy adjacent to start d' + d + ' ' + seed);
        occ.add(key);
      }
      for (const p of f.potions) {
        const key = p[0] + ',' + p[1];
        if (!open(p[0], p[1]) || occ.has(key)) out.push('potion placement d' + d + ' ' + seed);
        occ.add(key);
      }
    }
    return out.slice(0, 4);
  });
  ok(genBad.length === 0, '200 generated floors (depths 1 to 10) have reachable stairs, the right monster and potion counts and no overlaps' + (genBad.length ? ' [' + genBad.join('; ') + ']' : ''));

  // reload persistence mid-run
  const before = await S();
  await page.reload({ waitUntil: 'networkidle' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForSelector(`${ROOT} .dc-key`);
  s = await S();
  ok(s.depth === 2 && s.turns === before.turns && s.p.x === before.p.x && s.hp === before.hp && s.seed === seed0, 'reload restores the run in progress');
  await key('d');
  await key('a');
  await shot('mid');

  // death: wait next to a wraith on 2 health
  await page.evaluate(() => { const st = window.__dc.state; st.hp = 2; st.floor.enemies = [{ t: 'wraith', x: st.p.x + 1, y: st.p.y, hp: 20, mhp: 20, atk: 3 }]; st.floor.potions = []; st.floor.rows[st.p.y] = st.floor.rows[st.p.y].slice(0, st.p.x + 2) + '.' + st.floor.rows[st.p.y].slice(st.p.x + 3); });
  await key(' ');
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.over && !s.won && s.hp === 0 && (await txt('.result__title')) === 'The dungeon keeps you.', 'losing the last health ends the run with the death overlay');
  ok((await txt('.result__text')).includes('Best depth 2'), 'death overlay reports the best depth');
  await page.waitForTimeout(280);
  await shot('result');
  await page.locator('.result__actions button', { hasText: 'Retry seed' }).click();
  await page.waitForTimeout(60);
  s = await S();
  ok(s.depth === 1 && s.hp === 14 && s.seed === seed0 && !s.over && (await page.locator(`${ROOT} .result`).count()) === 0, 'Retry seed starts a fresh run with the same seed');
  ok(!(await page.locator('[data-dc-move="up"]').isDisabled()) && (await txt('[data-dc-seed]')) === String(seed0), 'controls re-enable and the seed is shown under the board');

  // point-and-click pad and font: move with the on-screen buttons
  const pPad = s.p;
  await page.click('[data-dc-move="right"]');
  await page.waitForTimeout(40);
  s = await S();
  ok(s.p.x === pPad.x + 1, 'on-screen pad moves the player');

  // win: stairs on depth 10
  await page.evaluate(() => { const st = window.__dc.state; const f = window.__dc.buildFloor(10, st.seed); st.depth = 10; st.floor = f; st.p = { x: f.start[0], y: f.start[1] }; st.hp = 14; st.over = false; st.won = false; f.enemies = []; f.potions = []; f.stairs = [f.start[0] + 1, f.start[1]]; f.rows[f.start[1]] = f.rows[f.start[1]].slice(0, f.start[0] + 1) + '.' + f.rows[f.start[1]].slice(f.start[0] + 2); });
  await key('d');
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.over && s.won && (await txt('.result__title')) === 'You escaped.' && (await txt('[data-dc-depth]')) === '10/10' && (await txt('[data-dc-best]')) === '10', 'stairs on depth 10 win the run and set best depth to 10');
  await shot('win');
  await page.locator('.result__actions button', { hasText: 'New run' }).click();
  await page.waitForTimeout(60);
  s = await S();
  ok(s.depth === 1 && s.hp === 14 && !s.over && s.seed !== seed0 && (await txt('[data-dc-best]')) === '10', 'New run starts fresh on depth 1 with a new seed while best depth stays 10');

  // a finished run stays finished after reload
  await page.evaluate(() => { const st = window.__dc.state; st.over = true; st.won = false; st.hp = 0; localStorage.setItem('1up:v1:dungeon-crawl:state', JSON.stringify(st)); });
  await page.reload({ waitUntil: 'networkidle' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'The dungeon keeps you.', 'a finished run stays finished after reload');
  await page.locator('.result__actions button', { hasText: 'New run' }).click();
  await page.waitForTimeout(60);

  // mobile fit + dark
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(180);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and fits the first screen (bottom ${f.bottom})`);
  const tap = await page.locator('[data-dc-move="up"]').boundingBox();
  ok(tap && tap.width >= 44 && tap.height >= 44, 'D-pad targets are at least 44px');
  await shot('mobile');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(180);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
}
