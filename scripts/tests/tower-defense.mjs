// Per-game test module for Tower Defense. Runs inside the WIP harness.
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="tower-defense"]', KEY = '1up:v1:tower-defense:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => { const s = window.__td.state; return { coins: s.coins, lives: s.lives, cleared: s.cleared, phase: s.phase, speed: s.speed, paused: s.paused, towers: s.towers.map((t) => ({ c: t.c, r: t.r, t: t.t, lvl: t.lvl, spent: t.spent })), enemies: s.enemies.length, selType: s.selType, selTower: s.selTower, cursor: s.cursor }; });
  const advance = (sec) => page.evaluate((s) => window.__td.advance(s), sec);
  const reload = async () => { await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(60); };
  const cellXY = async (c, r) => { const b = await page.locator(`${ROOT} canvas`).boundingBox(); return { x: b.x + (c + 0.5) * b.width / 12, y: b.y + (r + 0.5) * b.height / 8 }; };
  const clickCell = async (c, r) => { const p = await cellXY(c, r); await page.mouse.click(p.x, p.y); };
  const fit = () => page.evaluate((root) => { const g = document.querySelector(root).getBoundingClientRect(); return { bottom: Math.round(g.bottom), sw: document.documentElement.scrollWidth, iw: innerWidth }; }, ROOT);
  const craft = async (state) => { await page.evaluate(({ k, state }) => localStorage.setItem(k + 'state', JSON.stringify(state)), { k: KEY, state }); await reload(); };
  const tw = (c, r, t, lvl = 0, spent = 40) => ({ c, r, t, lvl, spent, cd: 0 });
  const best = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'best') || '0'), KEY);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await reload();

  /* 1. initial state */
  ok((await page.locator(ROOT).count()) === 1, 'root [data-game="tower-defense"] renders once');
  ok((await page.locator(`${ROOT} canvas`).count()) === 1 && (await page.locator(`${ROOT} [data-td-pick]`).count()) === 3, 'canvas and three tower buttons render');
  let s = await S();
  ok(s.coins === 140 && s.lives === 20 && s.cleared === 0 && s.phase === 'build' && s.towers.length === 0, 'fresh game starts with 140 coins, 20 lives, no towers');
  ok((await txt('[data-td-wave]')) === '1/12' && (await txt('[data-td-coins]')) === '140' && (await txt('[data-td-lives]')) === '20' && (await txt('[data-td-best]')) === '0', 'HUD shows wave 1/12, 140 coins, 20 lives, best 0');
  ok(await page.locator('[data-td-start]').isVisible() && (await txt('[data-td-start]')) === 'Start wave 1', 'Start wave button is offered before wave 1');
  ok(await page.locator('[data-td-pause]').isDisabled(), 'pause is disabled outside a running wave');
  let f = await fit();
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold with no overflow (bottom ${f.bottom})`);
  await shot('initial');

  /* 2. pointer build + illegal placement */
  await page.click('[data-td-pick="0"]');
  ok((await page.locator('[data-td-pick="0"]').getAttribute('aria-pressed')) === 'true', 'Dart button shows pressed state');
  await clickCell(2, 2);
  s = await S();
  ok(s.towers.length === 1 && s.towers[0].c === 2 && s.towers[0].r === 2 && s.towers[0].t === 0 && s.coins === 100, 'tap on grass builds a Dart tower for 40 coins');
  await clickCell(1, 1);
  s = await S();
  ok(s.towers.length === 1 && (await txt('[data-td-status]')).includes('cannot build on the road'), 'tapping the road is refused with a reason');
  ok(await page.locator('[data-td-status]').isVisible(), 'build error status is visible, not screen-reader-only');
  await clickCell(2, 2);
  s = await S();
  ok(s.towers.length === 1 && s.selTower === 0 && (await txt('[data-td-info]')).includes('Dart L1'), 'tapping a tower selects it and shows its stats');
  await shot('mid');

  /* 3. keyboard: pick Frost, move the cursor, build with Enter, upgrade via crafted coins */
  await page.keyboard.press('3');
  ok((await page.locator('[data-td-pick="2"]').getAttribute('aria-pressed')) === 'true', 'key 3 picks Frost and clears the tower selection');
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  s = await S();
  ok(s.towers.length === 2 && s.towers[1].c === 4 && s.towers[1].r === 4 && s.towers[1].t === 2 && s.coins === 50, 'arrow keys move the cursor and Enter builds the Frost tower at the aimed cell');
  ok((await txt('[data-td-status]')).includes('Not enough coins') === false, 'status reports the build');
  await page.keyboard.press('Escape');
  await page.click('[data-td-pick="1"]');
  await page.keyboard.press('1'); // switches to Dart
  await page.keyboard.press('Enter'); // cursor is still at (4,4): occupied by a tower, so this selects it
  s = await S();
  ok(s.selTower === 1 && s.towers.length === 2, 'Enter on an occupied cell selects the tower there');
  await page.keyboard.press('Escape');

  /* 4. first wave: start, run, bonus, persistence */
  await page.click('[data-td-start]');
  s = await S();
  ok(s.phase === 'wave' && (await txt('[data-td-status]')) === 'Wave 1 started.', 'Start wave begins wave 1');
  ok(await page.locator('[data-td-pause]').isEnabled(), 'pause enables during a wave');
  await advance(60);
  s = await S();
  ok(s.phase === 'build' && s.cleared === 1 && s.lives === 20 && s.coins > 50, `wave 1 clears with two towers (coins ${s.coins}, lives ${s.lives})`);
  ok((await txt('[data-td-wave]')) === '2/12' && (await txt('[data-td-best]')) === '1' && (await best()) === 1, 'HUD and storage record best wave 1');
  ok((await txt('[data-td-status]')).includes('Bonus 20 coins'), 'wave-clear message includes the coin bonus');

  await reload();
  s = await S();
  ok(s.cleared === 1 && s.towers.length === 2 && s.phase === 'build' && (await txt('[data-td-best]')) === '1', 'reload restores cleared wave, coins, towers and best');

  /* 5. reload during a wave restarts that wave from its snapshot */
  const beforeWave = await S();
  await page.click('[data-td-start]');
  await advance(2);
  s = await S();
  ok(s.phase === 'wave' && s.enemies > 0, 'wave 2 is running with enemies on the road');
  await reload();
  s = await S();
  ok(s.phase === 'build' && s.cleared === 1 && s.coins === beforeWave.coins && s.lives === beforeWave.lives && s.towers.length === 2, 'reloading mid-wave returns to the start of that wave');

  /* 6. speed toggle, pause and resume */
  await page.keyboard.press('f');
  s = await S();
  ok(s.speed === 2 && (await txt('[data-td-speed]')) === '2×' && (await page.locator('[data-td-speed]').getAttribute('aria-pressed')) === 'true', 'F toggles double speed');
  await page.keyboard.press('f');
  ok((await S()).speed === 1 && (await page.locator('[data-td-speed]').getAttribute('aria-pressed')) === 'false', 'F toggles back to normal speed');
  await page.click('[data-td-start]');
  await page.waitForTimeout(150);
  await page.click('[data-td-speed]');
  ok((await S()).speed === 2, 'clicking the speed button switches to double speed');
  await page.keyboard.press(' ');
  s = await S();
  ok(s.paused === true && s.speed === 2 && (await txt('[data-td-pause]')) === 'Resume', 'Space pauses a running wave right after clicking speed instead of toggling speed');
  const tw1 = await page.evaluate(() => window.__td.state.waveT);
  await page.waitForTimeout(200);
  const tw2 = await page.evaluate(() => window.__td.state.waveT);
  ok(tw1 === tw2, 'game time stands still while paused');
  await page.click('[data-td-pause]');
  ok((await S()).paused === false, 'Resume continues the wave');
  await advance(90);
  s = await S();
  ok(s.cleared === 2 && s.phase === 'build', 'wave 2 clears after resuming');

  /* 7. upgrade and sell (60% refund) on a crafted position */
  await craft({ v: 1, coins: 500, lives: 20, cleared: 3, phase: 'build', speed: 1, towers: [tw(2, 2, 0, 0, 40), tw(5, 4, 1, 1, 135)] });
  ok((await txt('[data-td-wave]')) === '4/12' && (await txt('[data-td-coins]')) === '500', 'crafted save loads with wave 4 and 500 coins');
  await clickCell(2, 2);
  ok((await txt('[data-td-up]')) === 'Upgrade 45' && (await txt('[data-td-sell]')) === 'Sell +24', 'selected level 1 tower offers Upgrade 45 and Sell +24');
  await page.click('[data-td-up]');
  s = await S();
  ok(s.towers[0].lvl === 1 && s.towers[0].spent === 85 && s.coins === 455 && (await txt('[data-td-up]')) === 'Upgrade 75', 'upgrade raises level, spend and the next price');
  await page.keyboard.press('u');
  s = await S();
  ok(s.towers[0].lvl === 2 && s.coins === 380 && (await page.locator('[data-td-up]').isHidden()), 'keyboard U upgrades to level 3 and hides Upgrade at max level');
  await page.keyboard.press('s');
  s = await S();
  ok(s.towers.length === 1 && s.towers[0].t === 1 && s.coins === 380 + Math.floor(160 * 0.6), `S sells the tower for 60% of its 160 spend (coins ${s.coins})`);
  await clickCell(5, 4);
  ok((await txt('[data-td-info]')).includes('Cannon L2 · 50 dmg · splash'), 'info row describes Cannon level 2 with splash');

  /* 8. lose state on the final wave */
  await craft({ v: 1, coins: 0, lives: 1, cleared: 11, phase: 'build', speed: 2, towers: [] });
  await page.click('[data-td-start]');
  await advance(90);
  s = await S();
  ok(s.phase === 'lost' && s.lives === 0, 'leaking the boss on wave 12 costs 5 lives and ends the game');
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt(`${ROOT} .result__title`)) === 'The line broke.' && (await txt(`${ROOT} .result__kicker`)) === 'Base overrun', 'lose overlay explains the overrun');
  await page.locator(`${ROOT} .result__actions button`, { hasText: 'Try again' }).click();
  await page.waitForTimeout(80);
  s = await S();
  ok(s.phase === 'build' && s.cleared === 0 && s.coins === 140 && s.lives === 20 && (await page.locator(`${ROOT} .result`).count()) === 0, 'Try again starts a clean game');

  /* 9. full 12-wave campaign with a scripted build order (balance check) */
  const plan = [[2, 2, 0], [4, 4, 0], [4, 2, 1], [7, 3, 0], [5, 3, 2], [8, 4, 1], [10, 5, 0], [7, 1, 0]];
  let built = 0, guard = 0;
  const spend = async () => {
    // upgrade existing towers first (cheapest next level), then build from the plan
    let again = true;
    while (again && guard++ < 200) {
      again = false;
      s = await S();
      const order = s.towers.map((t, i) => ({ i, t })).filter((x) => x.t.lvl < 2);
      for (const x of order) {
        const cost = x.t.t === 0 ? [0, 45, 75][x.t.lvl + 1] : x.t.t === 1 ? [0, 65, 100][x.t.lvl + 1] : [0, 45, 75][x.t.lvl + 1];
        if (s.coins >= cost) {
          if (s.selTower !== x.i) { const p = await cellXY(x.t.c, x.t.r); await page.mouse.click(p.x, p.y); }
          await page.click('[data-td-up]'); again = true; break;
        }
      }
      if (again) continue;
      if (built < plan.length) {
        const nb = plan[built];
        const cost = [40, 70, 50][nb[2]];
        if ((await S()).coins >= cost) {
          await page.click(`[data-td-pick="${nb[2]}"]`);
          await clickCell(nb[0], nb[1]);
          await page.click(`[data-td-pick="${nb[2]}"]`);
          built++; again = true;
        }
      }
    }
  };
  for (let w = 0; w < 12; w++) {
    await spend();
    await page.keyboard.press('Escape');
    s = await S();
    if (s.phase !== 'build') break;
    await page.click('[data-td-start]');
    await advance(150);
    s = await S();
    console.log(`    campaign wave ${w + 1}: ${s.phase} lives ${s.lives} coins ${s.coins} towers ${s.towers.length}`);
  }
  s = await S();
  ok(s.phase === 'won' && s.cleared === 12 && s.lives > 0, `scripted build order clears all 12 waves (lives ${s.lives}, coins ${s.coins}, towers ${s.towers.map((t) => t.lvl + 1).join('/')})`);
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt(`${ROOT} .result__title`)) === 'All 12 waves cleared.' && (await best()) === 12 && (await txt('[data-td-best]')) === '12', 'win overlay appears and best wave 12 is saved');
  await page.waitForTimeout(350);
  await shot('result');
  await page.locator(`${ROOT} .result__actions button`, { hasText: 'Play again' }).click();
  await page.waitForTimeout(80);
  s = await S();
  ok(s.phase === 'build' && s.cleared === 0 && s.towers.length === 0 && s.coins === 140 && (await best()) === 12, 'Play again resets the game but keeps the best wave');

  /* 10. dark theme + mobile fit */
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(150);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await page.click('[data-td-pick="0"]'); await clickCell(2, 2); await clickCell(4, 4); await clickCell(7, 3);
  await page.click('[data-td-pick="0"]');
  await page.waitForTimeout(80);
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(150);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(220);
  f = await fit();
  ok(f.sw <= f.iw, `390x844: no horizontal overflow (${f.sw} <= ${f.iw})`);
  ok(f.bottom <= 844, `390x844: game fits in the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);
  await shot('mobile-dark');
}
