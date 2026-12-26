import { fit } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="jump-quest"]';
  const txt = (sel) => page.locator(sel).first().textContent();
  const S = () => page.evaluate(() => {
    const s = window.__jq.state, p = s.p;
    return { level: s.level, x: p.x, y: p.y, vx: p.vx, vy: p.vy, onGround: p.onGround, dead: s.dead, won: s.won, paused: s.paused, got: s.got, total: s.coins.length, plats: s.plats.length };
  });
  const put = (props) => page.evaluate((props) => { Object.assign(window.__jq.state.p, props); }, props);
  const panelInRoot = () => page.evaluate((r) => {
    const root = document.querySelector(r).getBoundingClientRect();
    const p = document.querySelector(r + ' .result__panel').getBoundingClientRect();
    return { inside: p.top >= 0 && p.bottom <= window.innerHeight && p.left >= root.left - 1 && p.right <= root.right + 1, ph: Math.round(p.height), rh: Math.round(root.height) };
  }, ROOT);

  // Greedy jump/walk planner that plays a moving-platform level through the real physics.
  async function solveLevel(idx) {
    return page.evaluate((idx) => {
      const J = window.__jq, DT = 1 / 60;
      J.freeze(true);
      const S = () => J.state, P = () => J.state.p;
      const M = () => S().plats.find((q) => q.horiz), V = () => S().plats.find((q) => !q.horiz);
      const act = (l, r) => { J.keys.left = !!l; J.keys.right = !!r; };
      const step = (n) => { for (let i = 0; i < n && !S().won && !S().dead; i++) J.step(DT); };
      const runDir = (d, cond, max = 700) => { act(d < 0, d > 0); let i = 0; while (i++ < max && !cond() && !S().won && !S().dead) J.step(DT); act(0, 0); return cond(); };
      const wait = (cond, max = 1500) => { act(0, 0); let i = 0; while (i++ < max && !cond() && !S().won && !S().dead) J.step(DT); return cond(); };
      function tryJump(valid) {
        const base = J.snap();
        for (const dir of [1, 0, -1]) for (const runUp of [0, 6, 12, 20, 32]) for (const holdDir of [8, 14, 20, 26, 34, 44, 60, 200]) {
          J.restore(base); act(dir < 0, dir > 0);
          for (let i = 0; i < runUp && !S().dead; i++) J.step(DT);
          if (S().dead) continue;
          J.jumpPress();
          for (let i = 0; i < 170 && !S().dead; i++) {
            J.step(DT);
            if (S().won) { act(0, 0); return true; }
            if (i + 1 >= 28) J.jumpRelease();
            if (i + 1 >= holdDir) act(0, 0);
            if (i > 5 && P().onGround) { if (valid()) { act(0, 0); return true; } break; }
          }
        }
        J.restore(base); act(0, 0); return false;
      }
      function tryWalk(valid) {
        const base = J.snap();
        for (const dir of [1, -1]) {
          J.restore(base); act(dir < 0, dir > 0);
          let left = false;
          for (let i = 0; i < 170 && !S().dead && !S().won; i++) {
            J.step(DT);
            if (!P().onGround) left = true;
            else if (left || i > 10) { if (valid()) { act(0, 0); return true; } if (left) break; }
          }
          if (S().won) { act(0, 0); return true; }
        }
        J.restore(base); act(0, 0); return false;
      }
      const done = (tag) => { const r = { won: S().won, dead: S().dead, tag, x: Math.round(P().x), t: +S().t.toFixed(1) }; act(0, 0); J.freeze(false); return r; };
      J.goLevel(idx); act(0, 0); step(8);
      if (idx === 3) {
        runDir(1, () => P().x >= 100); step(2);
        wait(() => M().x <= 196);
        if (!tryJump(() => P().ground === M())) return done('board M');
        wait(() => M().x >= 228);
        if (!tryJump(() => P().onGround && !P().ground && P().x >= 384 && P().x <= 430)) return done('island');
        runDir(1, () => P().x >= 424);
        if (!tryJump(() => P().onGround && !P().ground && P().x >= 512)) return done('ground');
        runDir(1, () => S().won, 300);
      } else if (idx === 6) {
        runDir(1, () => P().x >= 98); step(2);
        wait(() => M().x <= 172);
        if (!tryJump(() => P().ground === M())) return done('board M');
        wait(() => M().x >= 220);
        if (!tryWalk(() => P().onGround && P().y === 262 && !P().ground)) return done('strip');
        runDir(1, () => P().x >= 336); step(4);
        wait(() => V().y >= 266.4);
        if (!tryJump(() => P().ground === V())) return done('board V');
        wait(() => V().y <= 198);
        if (!tryWalk(() => P().onGround && !P().ground && P().y <= 167)) return done('girder');
        runDir(1, () => S().won, 400);
      } else if (idx === 8) {
        const M1 = () => S().plats[0], M2 = () => S().plats[1];
        runDir(1, () => P().x >= 80); step(8);
        wait(() => S().t > 1.5 && M1().x <= 100);
        if (!tryJump(() => P().ground === M1())) return done('board M1');
        wait(() => M1().x >= 150);
        if (!tryJump(() => P().onGround && !P().ground && P().x >= 256 && P().x <= 296)) return done('island');
        runDir(1, () => P().x >= 272); step(6);
        wait(() => S().t > 1.5 && M2().x <= 324);
        if (!tryJump(() => P().ground === M2())) return done('board M2');
        wait(() => M2().x >= 380);
        if (!tryJump(() => P().onGround && !P().ground && P().x >= 512)) return done('ground');
        runDir(1, () => S().won, 300);
      } else if (idx === 11) {
        runDir(1, () => P().x >= 106); step(8);
        wait(() => S().t > 1.5 && M().x <= 130);
        if (!tryJump(() => P().ground === M())) return done('board M');
        wait(() => M().x >= 194);
        if (!tryJump(() => P().onGround && !P().ground && P().x >= 288 && P().x <= 350)) return done('block');
        runDir(1, () => P().x >= 336); step(6);
        wait(() => V().y >= 266.4);
        if (!tryJump(() => P().ground === V())) return done('board V');
        wait(() => V().y <= 198);
        if (!tryWalk(() => P().onGround && !P().ground && P().y <= 167)) return done('girder');
        runDir(1, () => S().won, 300);
      }
      return done('end');
    }, idx);
  }

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('1up:v1:jump-quest:')).forEach((k) => localStorage.removeItem(k)));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(180);

  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.jq-canvas').isVisible()), 'root and canvas render');
  let s = await S();
  ok(s.level === 0 && s.got === 0 && s.total === 4 && s.plats === 0, 'starts on level 1 with 4 coins and no moving platforms');
  ok((await txt('[data-jq-level]')) === '1/12' && (await txt('[data-jq-coins]')) === '0/4' && (await txt('[data-jq-best]')) === '1/12', 'HUD starts at level 1/12, 0/4 coins, unlocked 1/12');
  const f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no horizontal overflow`);
  await shot('initial');

  // dark theme
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(220);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(220);

  // real keyboard: run, jump, land
  const x0 = (await S()).x;
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(300);
  await page.keyboard.up('ArrowRight');
  s = await S();
  ok(s.x > x0 + 30, `holding Right runs right (${x0.toFixed(0)} to ${s.x.toFixed(0)})`);
  await page.waitForTimeout(160);
  const yGround = (await S()).y;
  await page.keyboard.down('Space');
  await page.waitForTimeout(200);
  s = await S();
  ok(!s.onGround && s.y < yGround - 40, 'holding Space jumps and gains height while held');
  await page.keyboard.up('Space');
  await page.waitForTimeout(650);
  s = await S();
  ok(s.onGround && Math.abs(s.y - yGround) < 0.6, 'runner lands back on the floor');

  // pause / resume
  await page.keyboard.press('p');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.paused === true && (await txt('[data-jq-pause]')) === 'Resume', 'P pauses and the Pause button reads Resume');
  await page.keyboard.press('p');
  await page.waitForTimeout(80);
  ok((await S()).paused === false, 'P resumes');

  // coin pickup, pit death, respawn
  await put({ x: 134, y: 264, vx: 0, vy: 0 });
  await page.waitForTimeout(120);
  s = await S();
  ok(s.got === 1 && (await txt('[data-jq-coins]')) === '1/4', 'touching a coin collects it and updates the HUD');
  await put({ x: 208, y: 372, vx: 0, vy: 0 });
  await page.waitForTimeout(320);
  ok((await S()).dead === true, 'falling into the gap starts a restart');
  await page.waitForTimeout(650);
  s = await S();
  ok(s.dead === false && s.x < 60 && s.y < 300 && s.got === 0 && (await txt('[data-jq-coins]')) === '0/4', 'the level restarts at the spawn and coins reset');

  // patrol enemy hit
  const en = await page.evaluate(() => { const e = window.__jq.state.enemies[0]; return { x: e.x, y: e.y }; });
  await put({ x: en.x, y: en.y, vx: 0, vy: 0 });
  await page.waitForTimeout(100);
  ok((await S()).dead === true, 'touching a patrol enemy restarts the level');
  await page.waitForTimeout(700);
  ok((await S()).dead === false, 'respawn after an enemy hit');

  // collect a coin, then clear the level
  await put({ x: 134, y: 264, vx: 0, vy: 0 });
  await page.waitForTimeout(110);
  await put({ x: 560, y: 294, vx: 0, vy: 0 });
  await page.waitForTimeout(240);
  ok((await page.locator(ROOT + ' .result').count()) === 1, 'touching the flag opens the level cleared overlay');
  ok((await txt('.result__kicker')) === 'Level 1 cleared' && (await txt('.result__title')) === 'Level cleared.', 'overlay names the cleared level');
  ok((await txt('.result__text')).includes('1 of 4 coins'), 'overlay reports coins banked');
  let pr = await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:jump-quest:progress')));
  ok(pr && pr.level === 1 && pr.unlocked === 2 && pr.bank === 1, 'progress saved: level 2 unlocked, 1 coin banked');
  let b = await panelInRoot();
  ok(b.inside, `result panel stays on screen within the game root width (${b.ph}px)`);
  await shot('result');
  await page.locator(ROOT + ' .result__actions button', { hasText: 'Replay level' }).click();
  await page.waitForTimeout(160);
  await put({ x: 134, y: 264, vx: 0, vy: 0 });
  await page.waitForTimeout(110);
  await put({ x: 560, y: 294, vx: 0, vy: 0 });
  await page.waitForTimeout(240);
  pr = await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:jump-quest:progress')));
  ok(pr && pr.bank === 1 && pr.cleared && pr.cleared[0] === 1, `replaying a cleared level does not re-bank the same coins (${JSON.stringify(pr)})`);
  ok((await txt('.result__text')).includes('no new coins to bank'), 'replay overlay says no new coins were banked');
  await page.locator(ROOT + ' .result__actions button', { hasText: 'Next level' }).click();
  await page.waitForTimeout(160);
  s = await S();
  ok(s.level === 1 && (await txt('[data-jq-level]')) === '2/12' && (await txt('[data-jq-coins]')) === '0/6' && (await page.locator(ROOT + ' .result').count()) === 0, 'Next level loads level 2 with 6 coins');
  ok((await txt('[data-jq-best]')) === '2/12', 'Unlocked shows 2/12 after clearing level 1');

  // reload persistence
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(180);
  s = await S();
  ok(s.level === 1 && s.dead === false && s.won === false, 'reload resumes on the saved level (level 2)');
  ok((await txt('[data-jq-level]')) === '2/12' && (await txt('[data-jq-best]')) === '2/12', 'reload restores level and unlocked progress in the HUD');

  // spikes on level 8 (Spike alley)
  await page.evaluate(() => window.__jq.goLevel(7));
  await page.waitForTimeout(80);
  await put({ x: 196, y: 300, vx: 0, vy: 0 });
  await page.waitForTimeout(120);
  ok((await S()).dead === true && (await page.locator(ROOT + ' .result').count()) === 0, 'touching spikes restarts the level without a game-over screen');
  await page.waitForTimeout(700);
  s = await S();
  ok(s.dead === false && s.level === 7 && s.x < 60, 'spike death respawns on the same level');

  // moving-platform levels can be played to the flag through the real physics
  for (const [idx, name, action] of [[3, 'Lift service', 'Next level'], [6, 'Twin lifts', 'Next level'], [8, 'Bridge work', 'Next level'], [11, 'Last light', 'Play again']]) {
    const res = await solveLevel(idx);
    ok(res.won, `${name} (level ${idx + 1}) cleared by the platform planner (${res.tag}, x=${res.x}, t=${res.t}s)`);
    await page.waitForTimeout(160);
    if (idx === 11) {
      ok((await txt('.result__kicker')) === 'Quest complete' && (await txt('.result__title')) === 'All 12 levels cleared.', 'finale shows the quest complete overlay');
      await shot('finale');
    }
    await page.locator(ROOT + ' .result__actions button', { hasText: action }).click();
    await page.waitForTimeout(180);
    s = await S();
    if (idx === 11) ok(s.level === 0 && (await txt('[data-jq-best]')) === '12/12' && (await page.locator(ROOT + ' .result').count()) === 0, 'Play again returns to level 1 and keeps 12/12 unlocked');
    else ok(s.level === idx + 1 && (await page.locator(ROOT + ' .result').count()) === 0, `${action} opens level ${idx + 2}`);
  }
  pr = await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:jump-quest:progress')));
  ok(pr && pr.level === 0 && pr.unlocked === 12 && pr.bank >= 1, 'final progress saved: level 1, 12/12 unlocked, coins banked');

  // mobile 390x844 with on-screen controls
  await page.evaluate(() => { localStorage.setItem('1up:v1:jump-quest:progress', JSON.stringify({ level: 0, unlocked: 12, bank: 7 })); });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(200);
  const fm = await fit(page, ROOT);
  ok(fm.sw <= fm.iw && fm.bottom <= 844, `390x844: no horizontal overflow and root above the fold (bottom ${fm.bottom})`);
  const lb = await page.locator('[data-jq-left]').boundingBox(), rb = await page.locator('[data-jq-right]').boundingBox(), jb = await page.locator('[data-jq-jump]').boundingBox();
  ok(lb && rb && jb && lb.height >= 44 && rb.height >= 44 && jb.height >= 44 && jb.width >= 44, 'on-screen Left, Right and Jump buttons are at least 44px');
  const mx = (await S()).x;
  await page.mouse.move(rb.x + rb.width / 2, rb.y + rb.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(320);
  await page.mouse.up();
  s = await S();
  ok(s.x > mx + 25, 'holding the on-screen Right button runs right');
  const gy = (await S()).y;
  await page.mouse.move(jb.x + jb.width / 2, jb.y + jb.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(180);
  s = await S();
  ok(!s.onGround && s.y < gy - 30, 'holding the on-screen Jump button jumps');
  await shot('mobile');
  await page.mouse.up();
  await page.waitForTimeout(700);
  ok((await S()).onGround, 'runner lands after the on-screen jump');

  // mobile result overlay fits
  await put({ x: 560, y: 294, vx: 0, vy: 0 });
  await page.waitForTimeout(260);
  ok((await page.locator(ROOT + ' .result').count()) === 1 && (await txt('.result__title')) === 'Level cleared.', 'mobile win opens the result overlay');
  b = await panelInRoot();
  ok(b.inside, `mobile result panel stays on screen within the game root width (${b.ph}px)`);
  await shot('result-mobile');
  await page.locator(ROOT + ' .result__actions button', { hasText: 'Next level' }).click();
  await page.waitForTimeout(160);
  ok((await S()).level === 1 && (await txt('[data-jq-level]')) === '2/12', 'mobile Next level advances to level 2');
}
