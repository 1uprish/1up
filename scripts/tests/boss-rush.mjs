import { fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="boss-rush"]', KEY = '1up:v1:boss-rush:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__br.state);
  const until = async (fn, ms = 3000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn)) return true; await page.waitForTimeout(30); } return false; };
  const holdSpace = async (ms) => { await page.keyboard.down('Space'); await page.waitForTimeout(ms); await page.keyboard.up('Space'); };
  const openBoss = (patch = {}) => page.evaluate((p) => {
    const st = window.__br.state;
    st.phase = 'open'; st.openT = p.openT || 30; st.bullets = []; st.zones = []; st.bolts = []; st.p.iframe = 0; st.p.x = 240; st.p.y = 282; st.p.fireCd = 0; st.paused = false;
    if (p.hp !== undefined) st.hp = p.hp;
  }, patch);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .br-canvas`);
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator(`${ROOT} canvas`).isVisible()), 'root and arena canvas render');
  let s = await S();
  ok(s.boss === 0 && s.lives === 3 && s.hp === 140 && s.phase === 'intro' && !s.paused, 'fresh run opens on boss 1 (Slime King) with 3 lives and 140 boss health');
  ok((await txt('[data-br-boss]')) === '1/5' && (await txt('[data-br-name]')) === 'Slime King' && (await txt('[data-br-state]')) === 'Incoming' && (await txt('[data-br-best]')) === '–:–', 'HUD and boss strip show the opening state');
  ok((await page.locator('[data-br-lives]').getAttribute('aria-label')) === '3 of 3 lives' && (await txt('[data-br-lives]')) === '♥♥♥', 'lives show three hearts with an accessible label');
  const names = await page.evaluate(() => window.__br.bosses);
  ok(names.length === 5 && names[1] === 'Bat Queen' && names[4] === 'Dungeon Heart', 'five bosses are defined, ending with the Dungeon Heart');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no overflow`);
  await shot('initial');

  // intro ends, pattern starts and fires bullets
  ok(await until(() => window.__br.state.phase === 'pattern', 3500), 'the intro ends and the Slime King starts its pattern');
  await page.waitForTimeout(900);
  s = await S();
  ok(s.bullets.length >= 10 && (await txt('[data-br-state]')) === 'Armoured', 'the armoured pattern phase fires a ring of bullets and is labelled Armoured');
  ok(s.t > 1.5 && s.t < 8, 'the run clock is counting');
  await shot('pattern');

  // movement: keyboard and drag, with the boss kept open so no bullets interfere
  await openBoss();
  await page.waitForTimeout(60);
  ok((await txt('[data-br-state]')) === 'Exposed' && (await page.locator('[data-br-state]').getAttribute('class')).includes('is-open'), 'the boss strip switches to Exposed during the window');
  const p0 = (await S()).p;
  await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(240); await page.keyboard.up('ArrowLeft');
  s = await S();
  ok(s.p.x < p0.x - 15 && Math.abs(s.p.y - p0.y) < 2, 'ArrowLeft moves the player left');
  const x1 = s.p.x;
  await page.keyboard.down('d'); await page.waitForTimeout(200); await page.keyboard.up('d');
  s = await S();
  ok(s.p.x > x1 + 12, 'D moves the player right');
  const y1 = s.p.y;
  await page.keyboard.down('ArrowUp'); await page.waitForTimeout(200); await page.keyboard.up('ArrowUp');
  s = await S();
  ok(s.p.y < y1 - 12 && s.p.y >= 142, 'ArrowUp moves the player up within the arena');
  const box = await page.locator(`${ROOT} canvas`).boundingBox();
  const sx = box.x + box.width * 0.3, sy = box.y + box.height * 0.55;
  const dx0 = (await S()).p.x;
  await page.mouse.move(sx, sy); await page.mouse.down(); await page.mouse.move(sx + 45, sy, { steps: 4 });
  await page.waitForTimeout(240);
  await page.mouse.up();
  s = await S();
  ok(s.p.x > dx0 + 12, 'dragging on the arena moves the player right');

  // firing while armoured only sparks
  await page.evaluate(() => { const st = window.__br.state; st.hp = 140; st.phase = 'pattern'; st.patT = -60; st.volT = 5; st.bullets = []; st.zones = []; st.bolts = []; st.p.x = 240; st.p.y = 282; st.p.fireCd = 0; });
  await holdSpace(600);
  await page.waitForTimeout(80);
  s = await S();
  ok(s.hp === 140 && (await txt('[data-br-state]')) === 'Armoured', 'shots fired during the armoured phase deal no damage');

  // firing during the exposed window lands damage
  await openBoss({ openT: 2.6, hp: 140 });
  await page.keyboard.down('Space');
  await page.waitForTimeout(760);
  await page.keyboard.up('Space');
  await page.waitForTimeout(60);
  s = await S();
  const dealt = 140 - s.hp;
  ok(dealt >= 12 && dealt % 3 === 0 && dealt <= 27, `holding Space during the Exposed window lands 3-damage hits (${dealt} damage in 0.76s)`);
  ok(s.phase === 'open' && s.openT < 2.0, 'the exposed window is still running and counting down');
  await shot('exposed');

  // window closes, boss re-armours and fires again
  await page.evaluate(() => { const st = window.__br.state; st.openT = 0.05; });
  await page.waitForTimeout(220);
  s = await S();
  ok(s.phase === 'pattern' && (await txt('[data-br-state]')) === 'Armoured', 'the exposure window closes and the boss is Armoured again');
  await page.waitForTimeout(950);
  ok((await S()).bullets.length > 0, 'the next pattern phase fires fresh bullets');

  // pause freezes the clock and bullets
  await page.keyboard.press('p');
  await page.waitForTimeout(80);
  s = await S();
  const snap = await page.evaluate(() => ({ t: window.__br.state.t, b: window.__br.state.bullets.map((x) => [x.x, x.y]).join('|') }));
  ok(s.paused === true && (await txt('[data-br-pause]')) === 'Resume' && (await page.locator('[data-br-pause]').getAttribute('aria-pressed')) === 'true', 'P pauses and the button switches to Resume');
  await page.waitForTimeout(320);
  const after = await page.evaluate(() => ({ t: window.__br.state.t, b: window.__br.state.bullets.map((x) => [x.x, x.y]).join('|') }));
  ok(after.t === snap.t && after.b === snap.b, 'the clock and every bullet are frozen while paused');
  await shot('paused');
  await page.click('[data-br-pause]');
  await page.waitForTimeout(180);
  const resumed = await page.evaluate(() => ({ t: window.__br.state.t, paused: window.__br.state.paused }));
  ok(resumed.paused === false && resumed.t > snap.t, 'the Pause button resumes the fight');

  // bullet hit costs a life, clears the screen and grants invulnerability
  await openBoss({ openT: 30, hp: 100 });
  await page.evaluate(() => { const st = window.__br.state; st.lives = 3; st.bullets = [{ x: st.p.x, y: st.p.y, vx: 0, vy: 0, r: 5 }]; st.zones = [{ x: st.p.x + 20, y: st.p.y, r: 36, t: 0.2, done: false }]; st.p.iframe = 0; });
  await page.waitForTimeout(100);
  s = await S();
  ok(s.lives === 2 && s.bullets.length === 0 && s.zones.length === 0 && s.p.iframe > 0, 'a bullet hit costs one life, clears bullets and zones and starts invulnerability');
  ok((await txt('[data-br-lives]')) === '♥♥♡' && (await page.locator('[data-br-lives]').getAttribute('aria-label')) === '2 of 3 lives' && (await txt('[data-br-status]')).includes('Hit.'), 'HUD hearts and the live status report the hit');
  await page.evaluate(() => { const st = window.__br.state; st.bullets = [{ x: st.p.x, y: st.p.y, vx: 0, vy: 0, r: 5 }]; });
  await page.waitForTimeout(100);
  ok((await S()).lives === 2, 'further hits are ignored during the invulnerability window');

  // defeating the Slime King moves on to the Bat Queen
  await page.evaluate(() => { const st = window.__br.state; st.hp = 2; st.phase = 'open'; st.openT = 2.6; st.bullets = []; st.p.x = 240; st.p.y = 240; st.p.fireCd = 0; st.p.iframe = 0; });
  await page.keyboard.down('Space');
  const downed = await until(() => window.__br.state.boss === 1, 2500);
  await page.keyboard.up('Space');
  s = await S();
  ok(downed && s.phase === 'intro' && s.hp === 160 && (await txt('[data-br-name]')) === 'Bat Queen' && (await txt('[data-br-boss]')) === '2/5', 'defeating the Slime King advances to the Bat Queen with full boss health');
  ok(await until(() => window.__br.state.phase === 'pattern', 3000), 'the second boss intro ends into its pattern');
  await page.waitForTimeout(900);
  ok((await S()).bullets.length >= 3, 'the Bat Queen fires aimed spreads');

  // death on the second boss
  await page.evaluate(() => { const st = window.__br.state; st.phase = 'pattern'; st.bullets = []; st.zones = []; st.p.iframe = 0; st.lives = 1; window.__br.hit(); });
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.lives === 0 && s.phase === 'over' && (await txt('.result__title')) === 'The rush ends at Bat Queen.' && (await txt('.result__kicker')) === 'Out of lives', 'losing the last life ends the run on the current boss');
  ok((await txt('.result__text')).includes('1 of 5'), 'defeat overlay reports one boss cleared');
  ok((await page.evaluate((k) => localStorage.getItem(k + 'bestBoss'), KEY)) === '1', 'the highest boss cleared is persisted');
  await page.waitForTimeout(300);
  await shot('result');
  await page.locator('.result__actions button', { hasText: 'View arena' }).click();
  await page.waitForTimeout(80);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await S()).phase === 'over' && await page.locator('[data-br-pause]').isDisabled(), 'View arena closes the overlay and leaves the run finished');
  const deadT = (await S()).t;
  await page.waitForTimeout(250);
  ok((await S()).t === deadT, 'the clock stays stopped after the run ends');

  // reload keeps records, starts a fresh run
  await page.reload({ waitUntil: 'networkidle' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForSelector(`${ROOT} .br-canvas`);
  s = await S();
  ok(s.boss === 0 && s.lives === 3 && s.hp === 140 && !s.over && (await page.locator(`${ROOT} .result`).count()) === 0, 'reload starts a fresh run from the Slime King');
  ok((await txt('[data-br-best]')) === '–:–', 'no best clear is shown before the first full clear');

  // fire with the mouse-drag on the arena (desktop convenience)
  await openBoss({ openT: 30, hp: 140 });
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.8);
  await page.mouse.down();
  await page.waitForTimeout(620);
  await page.mouse.up();
  await page.waitForTimeout(80);
  s = await S();
  ok(s.hp < 140 && s.hp >= 140 - 24, 'holding the mouse on the arena fires at the exposed boss');

  // full clear on the fifth boss via a hook jump
  await page.evaluate(() => { window.__br.startBoss(4); });
  await page.waitForTimeout(60);
  ok((await txt('[data-br-name]')) === 'Dungeon Heart' && (await txt('[data-br-boss]')) === '5/5', 'the fifth boss is the Dungeon Heart');
  await openBoss({ openT: 2.6, hp: 2 });
  await page.evaluate(() => { const st = window.__br.state; st.t = 42.3; st.lives = 3; st.p.x = 240; st.p.y = 250; });
  await page.keyboard.down('Space');
  const won1 = await until(() => window.__br.state.phase === 'won', 2500);
  await page.keyboard.up('Space');
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(won1 && (await txt('.result__title')) === 'Boss Rush complete.' && (await txt('.result__kicker')) === 'All five bosses cleared', 'defeating the fifth boss wins the run');
  const firstBest = await page.evaluate((k) => Number(localStorage.getItem(k + 'bestTime')), KEY);
  ok(firstBest > 42.3 && firstBest === s.t, 'the clear time is saved as the best time');
  ok((await page.evaluate((k) => localStorage.getItem(k + 'bestBoss'), KEY)) === '5', 'best boss saved as 5 of 5');
  ok((await txt('[data-br-best]')) === (await page.evaluate((t) => window.__br.fmtT(t), firstBest)) && (await txt('[data-br-state]')) === 'Cleared', 'HUD shows the saved best time and the boss strip reads Cleared');
  await page.waitForTimeout(300);
  await shot('win');

  // a slower clear does not overwrite the best time
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(80);
  ok((await S()).boss === 0 && (await S()).lives === 3 && (await page.locator(`${ROOT} .result`).count()) === 0, 'Play again starts a fresh run');
  await page.evaluate(() => { window.__br.startBoss(4); });
  await openBoss({ openT: 2.6, hp: 2 });
  await page.evaluate(() => { const st = window.__br.state; st.t = 130; st.lives = 2; st.p.x = 240; st.p.y = 250; });
  await page.keyboard.down('Space');
  const won2 = await until(() => window.__br.state.phase === 'won', 2500);
  await page.keyboard.up('Space');
  await page.waitForSelector(`${ROOT} .result`);
  ok(won2 && (await txt('.result__text')).includes('Best clear ' + (await page.evaluate((t) => window.__br.fmtT(t), firstBest))), 'a slower clear shows the existing best time and keeps it');
  ok((await page.evaluate((k) => Number(localStorage.getItem(k + 'bestTime')), KEY)) === firstBest, 'the best time is not overwritten by a slower run');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(80);

  // reload keeps the best time
  await page.reload({ waitUntil: 'networkidle' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForSelector(`${ROOT} .br-canvas`);
  ok((await txt('[data-br-best]')) === (await page.evaluate((t) => window.__br.fmtT(t), firstBest)) && (await S()).phase === 'intro', 'reload keeps the best clear time and starts a fresh run');

  // New run button mid-fight
  await page.evaluate(() => { const st = window.__br.state; st.lives = 2; st.t = 30; st.hp = 40; });
  await page.click('[data-br-new]');
  await page.waitForTimeout(60);
  s = await S();
  ok(s.lives === 3 && s.hp === 140 && s.t < 5 && s.boss === 0, 'New run resets lives, boss health and the clock');

  // Fire button hold (pointer) with the boss exposed
  await openBoss({ openT: 30, hp: 140 });
  const fb = await page.locator('[data-br-fire]').boundingBox();
  await page.mouse.move(fb.x + fb.width / 2, fb.y + fb.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(640);
  await page.mouse.up();
  await page.waitForTimeout(450);
  s = await S();
  ok(s.hp < 140 && s.hp >= 140 - 36, 'holding the Fire button fires at the exposed boss');
  const hpAfterFire = s.hp;
  await page.waitForTimeout(350);
  ok((await S()).hp === hpAfterFire, 'releasing Fire stops new shots');

  // mobile fit, drag, fire button and dark mode
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  await openBoss({ openT: 30, hp: 140 });
  await page.evaluate(() => { const st = window.__br.state; st.lives = 3; st.t = 35.2; st.paused = false; });
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and fits the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  const mbox = await page.locator(`${ROOT} canvas`).boundingBox();
  const mx0 = (await S()).p.x;
  await page.mouse.move(mbox.x + mbox.width * 0.5, mbox.y + mbox.height * 0.6);
  await page.mouse.down(); await page.mouse.move(mbox.x + mbox.width * 0.5 + 40, mbox.y + mbox.height * 0.6, { steps: 3 });
  await page.waitForTimeout(220);
  await page.mouse.up();
  ok((await S()).p.x > mx0 + 8, 'dragging moves the player on the mobile layout');
  const mfb = await page.locator('[data-br-fire]').boundingBox();
  ok(mfb && mfb.height >= 44 && mfb.width >= 120, `Fire button is at least 44px tall and 120px wide (${Math.round(mfb.width)}x${Math.round(mfb.height)})`);
  await openBoss({ openT: 30, hp: 140 });
  await page.mouse.move(mfb.x + mfb.width / 2, mfb.y + mfb.height / 2);
  await page.mouse.down(); await page.waitForTimeout(620); await page.mouse.up();
  await page.waitForTimeout(80);
  ok((await S()).hp < 140, 'holding Fire works on the mobile layout');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await openBoss({ openT: 30, hp: 110 });
  await page.evaluate(() => { window.__br.state.phase = 'open'; });
  ok(await page.locator('[data-br-fire]').isVisible(), 'controls remain visible in dark mode');
  await shot('mobile-dark');
}
