import { fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="dungeon-dash"]', KEY = '1up:v1:dungeon-dash:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__gd.state);
  const until = async (fn, ms = 1600) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn)) return true; await page.waitForTimeout(30); } return false; };
  const quiet = () => page.evaluate(() => { const st = window.__gd.state; st.toSpawn = 999; st.spawnT = 999; st.enemies = []; st.waveGap = 0; });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .gd-canvas`);
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator(`${ROOT} canvas`).isVisible()), 'root and arena canvas render');
  let s = await S();
  ok(s.wave === 1 && s.level === 1 && s.hp === 100 && s.maxHp === 100 && s.phase === 'play' && s.t < 5 && s.upgrades === null, 'fresh run starts at wave 1, level 1, 100 health');
  ok((await txt('[data-gd-wave]')) === '1' && (await txt('[data-gd-level]')) === '1' && (await txt('[data-gd-hp]')) === '100/100' && (await txt('[data-gd-besttime]')) === '0:00' && (await txt('[data-gd-bestlevel]')) === '–', 'HUD shows fresh stats and an empty best');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no overflow`);
  await shot('initial');
  await quiet();

  // keyboard movement
  let p0 = (await S()).p;
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(260); await page.keyboard.up('ArrowRight');
  s = await S();
  ok(s.p.x > p0.x + 15 && Math.abs(s.p.y - p0.y) < 2, 'ArrowRight moves the player right');
  const px1 = s.p.x;
  await page.keyboard.down('w'); await page.waitForTimeout(220); await page.keyboard.up('w');
  s = await S();
  ok(s.p.y < p0.y - 10 && Math.abs(s.p.x - px1) < 2, 'W moves the player up');
  await page.keyboard.down('a'); await page.waitForTimeout(180); await page.keyboard.up('a');
  s = await S();
  ok(s.p.x < px1 - 10, 'A moves the player left');

  // drag movement (pointer)
  await quiet();
  const box = await page.locator(`${ROOT} canvas`).boundingBox();
  const sx = box.x + box.width * 0.3, sy = box.y + box.height * 0.6;
  const dragX0 = (await S()).p.x;
  await page.mouse.move(sx, sy); await page.mouse.down(); await page.mouse.move(sx + 45, sy, { steps: 4 });
  await page.waitForTimeout(280);
  await page.mouse.up();
  s = await S();
  ok(s.p.x > dragX0 + 12, 'dragging on the arena moves the player right');
  const dragY0 = s.p.y;
  await page.mouse.move(sx, sy); await page.mouse.down(); await page.mouse.move(sx, sy - 45, { steps: 4 });
  await page.waitForTimeout(240);
  await page.mouse.up();
  s = await S();
  ok(s.p.y < dragY0 - 10, 'dragging upward moves the player up');

  // auto-attack kills a monster and levels up
  await quiet();
  await page.evaluate(() => {
    const st = window.__gd.state, p = st.p;
    st.xp = 4; st.nextXp = 5; st.p.cd = 0; st.enemies = [{ id: 900, t: 'bat', x: p.x + 60, y: p.y, r: 8, hp: 10, mhp: 10, dmg: 5, speed: 0, xp: 1, hitCd: 0, flash: 0 }];
  });
  const killed = await until(() => window.__gd.state.kills === 1 && window.__gd.state.phase === 'level');
  s = await S();
  ok(killed && s.level === 2 && s.xp === 0 && s.enemies.length === 0, 'auto-attack kills a monster in range and the kill triggers level 2');
  ok((await page.locator('[data-gd-up]').count()) === 3 && (await page.locator('[data-gd-upgrades]').isVisible()), 'level up pauses the arena and offers three upgrades');
  const upIds = await page.evaluate(() => window.__gd.state.upgrades.slice());
  ok(new Set(upIds).size === 3 && (await txt('[data-gd-level]')) === '2', 'three distinct upgrades are offered and the HUD shows level 2');
  ok((await txt('.gd-pick__h')).includes('Level 2'), 'upgrade panel is labelled with the new level');
  const tFreeze = s.t;
  await page.waitForTimeout(260);
  ok((await S()).t === tFreeze, 'the arena clock is frozen while choosing an upgrade');
  await shot('levelup');
  const first = upIds[0];
  await page.keyboard.press('1');
  await page.waitForTimeout(80);
  const applied = await page.evaluate((id) => {
    const st = window.__gd.state, x = st.stats;
    if (id === 'dmg') return x.dmg === 13;
    if (id === 'rate') return x.rate < 0.55;
    if (id === 'range') return x.range === 160;
    if (id === 'hp') return st.maxHp === 125 && st.hp >= 100;
    if (id === 'speed') return x.speed === 168;
    if (id === 'pierce') return x.pierce === 1;
    if (id === 'leech') return x.leech === 3;
    return false;
  }, first);
  s = await S();
  ok(applied && s.phase === 'play' && s.upgrades === null && (await page.locator('[data-gd-up]').count()) === 0, `choosing ${first} by number key applies it and resumes play`);
  await page.waitForTimeout(160);
  ok((await S()).t > tFreeze, 'the clock runs again after the upgrade is chosen');

  // second level up chosen by click; piercing bolts let a bolt hit two monsters
  await page.evaluate(() => { const st = window.__gd.state; st.stats.pierce = 0; st.p.cd = 0; window.__gd.gainXp(st.nextXp); });
  await page.waitForTimeout(60);
  ok((await S()).phase === 'level', 'a second level up opens the upgrade panel again');
  const second = await page.evaluate(() => window.__gd.state.upgrades[1]);
  const b = await page.evaluate(() => { const st = window.__gd.state; return { dmg: st.stats.dmg, rate: st.stats.rate, range: st.stats.range, speed: st.stats.speed, maxHp: st.maxHp, pierce: st.stats.pierce, leech: st.stats.leech }; });
  await page.click('[data-gd-up="1"]');
  await page.waitForTimeout(60);
  const secondOk = await page.evaluate(({ id, b }) => {
    const st = window.__gd.state, x = st.stats;
    if (id === 'dmg') return x.dmg === Math.round(b.dmg * 1.3);
    if (id === 'rate') return x.rate < b.rate;
    if (id === 'range') return x.range === b.range + 30;
    if (id === 'hp') return st.maxHp === b.maxHp + 25;
    if (id === 'speed') return x.speed > b.speed;
    if (id === 'pierce') return x.pierce === b.pierce + 1;
    if (id === 'leech') return x.leech === b.leech + 3;
    return false;
  }, { id: second, b });
  ok(secondOk && (await S()).phase === 'play', `clicking the second upgrade (${second}) applies it and resumes`);
  await quiet();
  await page.evaluate(() => {
    const st = window.__gd.state, p = st.p;
    st.level = 30; // stop further level ups from interfering
    st.stats.pierce = 1; st.stats.rate = 0.55; st.stats.dmg = 10; st.stats.range = 200; st.p.cd = 0; st.bolts = []; st.kills = 0;
    p.x = 100; p.y = 300;
    st.enemies = [
      { id: 901, t: 'slime', x: 190, y: 300, r: 11, hp: 20, mhp: 20, dmg: 7, speed: 0, xp: 1, hitCd: 0, flash: 0 },
      { id: 902, t: 'slime', x: 230, y: 300, r: 11, hp: 20, mhp: 20, dmg: 7, speed: 0, xp: 1, hitCd: 0, flash: 0 }
    ];
  });
  const pierced = await until(() => { const st = window.__gd.state; return st.enemies.length === 0 && st.kills === 2; });
  s = await S();
  ok(pierced && s.enemies[0] === undefined, 'a piercing bolt hits both slimes in a line and both die');

  // contact damage and immunity window
  await quiet();
  await page.evaluate(() => {
    const st = window.__gd.state, p = st.p; st.hp = 100; st.maxHp = 100; p.iframe = 0; st.kills = 3;
    st.enemies = [{ id: 903, t: 'slime', x: p.x, y: p.y, r: 11, hp: 500, mhp: 500, dmg: 7, speed: 0, xp: 1, hitCd: 0, flash: 0 }];
  });
  const hit1 = await until(() => window.__gd.state.hp === 93, 700);
  s = await S();
  ok(hit1 && (await txt('[data-gd-hp]')) === '93/100' && (await txt('[data-gd-status]')).includes('hits you for 7'), 'touching a slime costs 7 health and updates the HUD');
  await page.waitForTimeout(160);
  ok((await S()).hp === 93, 'the brief immunity window stops a second hit straight away');
  await quiet();

  // pause with P freezes the clock and the button toggles it
  await page.keyboard.press('p');
  await page.waitForTimeout(60);
  s = await S();
  const tPause = s.t;
  ok(s.paused === true && (await txt('[data-gd-pause]')) === 'Resume' && (await page.locator('[data-gd-pause]').getAttribute('aria-pressed')) === 'true', 'P pauses and the button switches to Resume');
  await page.waitForTimeout(260);
  ok((await S()).t === tPause, 'the clock is frozen while paused');
  await shot('paused');
  await page.click('[data-gd-pause]');
  await page.waitForTimeout(180);
  s = await S();
  ok(s.paused === false && s.t > tPause && (await txt('[data-gd-pause]')) === 'Pause', 'the Pause button resumes the run');

  // mid-run action shot
  await page.evaluate(() => {
    const st = window.__gd.state, p = st.p;
    st.toSpawn = 999; st.spawnT = 999; st.wave = 3; p.x = 200; p.y = 230; st.hp = 78; st.stats.rate = 0.4; st.stats.dmg = 13; st.xp = 12; st.nextXp = 19; st.p.cd = 0.05;
    st.enemies = [
      { id: 921, t: 'slime', x: 290, y: 150, r: 12, hp: 26, mhp: 26, dmg: 7, speed: 30, xp: 1, hitCd: 0, flash: 0 },
      { id: 922, t: 'bat', x: 110, y: 150, r: 9, hp: 16, mhp: 16, dmg: 5, speed: 55, xp: 1, hitCd: 0, flash: 0 },
      { id: 923, t: 'bat', x: 330, y: 240, r: 9, hp: 16, mhp: 16, dmg: 5, speed: 55, xp: 1, hitCd: 0, flash: 0 },
      { id: 924, t: 'brute', x: 240, y: 110, r: 17, hp: 54, mhp: 70, dmg: 14, speed: 22, xp: 3, hitCd: 0, flash: 0 }
    ];
  });
  await page.waitForTimeout(420);
  await shot('mid');

  // death -> result overlay, best time and best level saved
  await page.evaluate(() => { const st = window.__gd.state; window.__gd.damage(999); });
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.phase === 'over' && s.hp === 0 && (await txt('.result__title')) === 'You fell on wave 3.', 'losing all health ends the run with the death overlay');
  ok((await txt('.result__sub, .result__text')).includes('Level 30'), 'death overlay reports the level reached');
  const saved = await page.evaluate((k) => ({ t: Number(localStorage.getItem(k + 'bestTime')), l: localStorage.getItem(k + 'bestLevel') }), KEY);
  ok(saved.t === s.t && saved.l === '30', 'best time and best level are persisted');
  await page.waitForTimeout(300);
  await shot('result');
  await page.locator('.result__actions button', { hasText: 'View arena' }).click();
  await page.waitForTimeout(60);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await S()).phase === 'over' && await page.locator('[data-gd-pause]').isDisabled(), 'View arena closes the overlay and leaves the run finished');
  const deadT = (await S()).t;
  await page.waitForTimeout(200);
  ok((await S()).t === deadT, 'the clock stays stopped after the run ends');

  // reload keeps bests and starts a fresh run
  await page.reload({ waitUntil: 'networkidle' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForSelector(`${ROOT} .gd-canvas`);
  s = await S();
  ok(s.phase === 'play' && s.hp === 100 && s.wave === 1 && s.level === 1 && s.t < 0.6, 'reload starts a fresh run');
  ok((await txt('[data-gd-bestlevel]')) === '30' && (await txt('[data-gd-besttime]')) !== '0:00', 'reload keeps the saved best time and level');
  ok((await page.locator(`${ROOT} .result`).count()) === 0, 'no stale overlay after reload');

  // Play again from the result overlay
  await page.evaluate(() => { const st = window.__gd.state; st.hp = 4; st.enemies = [{ id: 910, t: 'brute', x: st.p.x, y: st.p.y, r: 16, hp: 500, mhp: 500, dmg: 14, speed: 0, xp: 3, hitCd: 0, flash: 0 }]; });
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'You fell on wave 1.', 'a brute ends a fresh run on wave 1');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(80);
  s = await S();
  ok(s.phase === 'play' && s.hp === 100 && s.wave === 1 && s.level === 1 && s.t < 0.6 && (await page.locator(`${ROOT} .result`).count()) === 0, 'Play again resets the arena');
  ok((await txt('[data-gd-bestlevel]')) === '30', 'best level survives Play again');

  // New run button mid-run
  await quiet();
  await page.evaluate(() => { window.__gd.state.wave = 5; window.__gd.gainXp(window.__gd.state.nextXp); });
  await page.waitForTimeout(60);
  await page.keyboard.press('n');
  await page.waitForTimeout(60);
  s = await S();
  ok(s.wave === 1 && s.phase === 'play' && s.upgrades === null && (await page.locator('[data-gd-up]').count()) === 0, 'N clears an open upgrade offer and resets to wave 1');
  await quiet();
  await page.evaluate(() => { window.__gd.state.wave = 4; });
  await page.click('[data-gd-new]');
  await page.waitForTimeout(60);
  s = await S();
  ok(s.wave === 1 && s.phase === 'play' && (await page.locator('[data-gd-new]').isEnabled()), 'New run button resets the wave during play');

  // mobile fit, touch drag, upgrade overlay and dark mode
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(180);
  await quiet();
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and fits the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  const mbox = await page.locator(`${ROOT} canvas`).boundingBox();
  const mx0 = (await S()).p.x;
  await page.mouse.move(mbox.x + mbox.width * 0.5, mbox.y + mbox.height * 0.6);
  await page.mouse.down(); await page.mouse.move(mbox.x + mbox.width * 0.5 + 40, mbox.y + mbox.height * 0.6, { steps: 3 });
  await page.waitForTimeout(220);
  await page.mouse.up();
  ok((await S()).p.x > mx0 + 8, 'pointer drag moves the player on the mobile layout');
  await page.evaluate(() => { const st = window.__gd.state; st.xp = 0; window.__gd.gainXp(st.nextXp); });
  await page.waitForTimeout(80);
  const upBox = await page.locator('[data-gd-up]').first().boundingBox();
  ok(upBox && upBox.height >= 44 && upBox.width >= 200, 'upgrade buttons are large tap targets');
  f = await fit(page, ROOT);
  ok(f.bottom <= 844, `level-up overlay fits the mobile screen (bottom ${f.bottom})`);
  await shot('mobile-levelup');
  await page.locator('[data-gd-up]').first().click();
  await page.waitForTimeout(80);
  ok((await S()).phase === 'play', 'tapping an upgrade resumes play on mobile');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(180);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
}
