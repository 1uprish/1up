import { fit } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="blade-duel"]';
  const txt = (sel) => page.locator(sel).first().textContent();
  const S = () => page.evaluate(() => {
    const s = window.__bd.state;
    return { opp: s.opp, cycle: s.cycle, streak: s.streak, done: s.done, paused: s.paused, php: s.p.hp, pst: s.p.st, plock: s.p.lock, pblock: s.p.block, pwindow: s.p.window, fhp: s.foe.hp, fmax: s.foe.max, fdmg: s.foe.dmg, ftele: s.foe.tele, fname: s.foe.name, phase: s.a.phase, at: s.a.t, at0: s.a.t0, ast: s.a.st, msg: s.msg };
  });
  const step = (n = 1) => page.evaluate((n) => { for (let i = 0; i < n; i++) window.__bd.step(1 / 60); }, n);
  const stepUntil = (cond, max = 900) => page.evaluate(({ cond, max }) => {
    const J = window.__bd, f = new Function('s', 'return ' + cond);
    let i = 0; while (i++ < max && !f(J.state) && !J.state.done) J.step(1 / 60);
    return i;
  }, { cond, max });
  const calm = (opts = {}) => page.evaluate((opts) => {
    const s = window.__bd.state;
    s.foe.guard = 0; s.foe.feint = 0; s.foe.tele = 0.6; s.foe.wMin = 0.6; s.foe.wMax = 0.6;
    s.a.phase = 'wait'; s.a.t = opts.t == null ? 0.1 : opts.t; s.a.st = 100;
    if (opts.p) Object.assign(s.p, opts.p);
  }, opts);
  const panelInRoot = () => page.evaluate((r) => {
    const root = document.querySelector(r).getBoundingClientRect();
    const p = document.querySelector(r + ' .result__panel').getBoundingClientRect();
    return { inside: p.top >= 0 && p.bottom <= window.innerHeight && p.left >= root.left - 1 && p.right <= root.right + 1, ph: Math.round(p.height), rh: Math.round(root.height) };
  }, ROOT);
  const tap = async (sel) => { const bx = await page.locator(sel).boundingBox(); await page.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await page.mouse.down(); await page.waitForTimeout(40); await page.mouse.up(); };

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('1up:v1:blade-duel:')).forEach((k) => localStorage.removeItem(k)));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(170);

  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.bd-canvas').isVisible()), 'root and canvas render');
  let s = await S();
  ok(s.opp === 0 && s.cycle === 1 && s.streak === 0 && s.fname === 'The Apprentice' && s.fhp === 70 && s.php === 100, 'first bout is The Apprentice with 70 health against 100 player health');
  ok((await page.evaluate(() => window.__bd.state.ready)) === true && s.phase === 'wait', 'the bout waits in a ready state until the first action');
  ok((await txt('[data-bd-opp]')) === '1/5' && (await txt('[data-bd-streak]')) === '0' && (await txt('[data-bd-best]')) === '0', 'HUD starts at opponent 1/5, streak 0, best 0');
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

  // pause / resume
  await page.keyboard.press('p');
  await page.waitForTimeout(70);
  s = await S();
  ok(s.paused === true && (await txt('[data-bd-pause]')) === 'Resume', 'P pauses and the button reads Resume');
  await page.keyboard.press('p');
  await page.waitForTimeout(70);
  ok((await S()).paused === false, 'P resumes');

  await page.evaluate(() => { window.__bd.freeze(true); });

  // 1. clean strike with real keyboard
  await calm({ t: 0.4 });
  await page.keyboard.press('j');
  await step(3);
  s = await S();
  ok(s.fhp === 58 && s.pst > 78 && s.pst < 82 && s.plock > 0, 'J strikes for 12 damage and costs 20 stamina');
  ok((await txt('[data-bd-status]')).includes('Clean strike for 12'), 'status announces the clean strike');

  // 2. block: guard raised before impact, chip damage, cannot act while guarding
  await calm({ t: 0.05, p: { lock: 0, block: 0, window: 0 } });
  await stepUntil('s.a.phase === "windup"');
  const hpBefore = (await S()).php;
  await stepUntil('s.a.phase === "windup" && s.a.t <= 0.12');
  await page.keyboard.press('k');
  await step(1);
  s = await S();
  ok(s.pblock > 0 && s.plock > 0, 'K raises the guard');
  await page.keyboard.press('j');
  await step(1);
  ok((await S()).fhp === 58, 'cannot strike while guarding');
  await stepUntil('s.a.phase === "recover"');
  s = await S();
  ok(s.php === hpBefore - 5 && s.phase === 'recover', 'a blocked hit lets 5 chip damage through and moves the rival to recovery');

  // 3. parry at the mark, then riposte
  await calm({ t: 0.05, p: { lock: 0, block: 0, window: 0, st: 100 } });
  await stepUntil('s.a.phase === "windup"');
  await stepUntil('s.a.phase === "windup" && s.a.t <= 0.16');
  const hpP = (await S()).php, astBefore = (await S()).ast;
  await page.keyboard.press('l');
  await stepUntil('s.a.phase !== "windup"');
  s = await S();
  ok(s.phase === 'stagger' && s.php === hpP, 'parry at the mark takes no damage and staggers the rival');
  ok(s.ast <= astBefore - 18 && s.msg.includes('Parried'), 'parry drains rival stamina and announces the opening');
  const fhpBefore = s.fhp;
  await page.keyboard.press('j');
  await step(2);
  s = await S();
  ok(s.fhp === fhpBefore - 24 && s.phase === 'recover', 'riposte on a staggered rival deals 24 damage');

  // 4. mistimed parry leaves the player open
  await calm({ t: 0.05, p: { lock: 0, block: 0, window: 0, st: 100 } });
  await stepUntil('s.a.phase === "windup"');
  await page.evaluate(() => { const st = window.__bd.state; st.a.t = 0.55; st.a.t0 = 0.6; });
  const hpP2 = (await S()).php;
  await page.keyboard.press('l');
  await stepUntil('s.a.phase !== "windup"');
  s = await S();
  ok(s.php <= hpP2 - 12 && s.phase === 'recover', 'an early parry expires and the hit lands in full');

  // 5. feint cancels into recovery without damage, then a clean strike punishes it
  await calm({ t: 0.05, p: { lock: 0, block: 0, window: 0, st: 100 } });
  await page.evaluate(() => { window.__bd.state.foe.feint = 1; });
  await stepUntil('s.a.phase === "windup"');
  const hpP3 = (await S()).php;
  await stepUntil('s.a.phase === "recover"');
  s = await S();
  ok(s.php === hpP3 && s.phase === 'recover' && s.msg.includes('Feint'), 'a feint cancels into recovery without damage');
  const fh2 = s.fhp;
  await page.evaluate(() => { window.__bd.state.foe.feint = 0; });
  await page.keyboard.press('j');
  await step(2);
  ok((await S()).fhp === fh2 - 12, 'a clean strike lands during the feint recovery');

  // 6. strike into a guard is deflected
  await calm({ t: 0.05, p: { lock: 0, block: 0, window: 0, st: 100 } });
  await page.evaluate(() => { const st = window.__bd.state; st.a.phase = 'guard'; st.a.t = 1.2; });
  const stG = (await S()).pst, hpG = (await S()).fhp;
  await page.keyboard.press('j');
  await step(1);
  s = await S();
  ok(s.fhp === hpG - 5 && s.pst < stG - 24, 'a strike into a guard is deflected for 5 damage and costs extra stamina');

  // 7. stamina gate
  await calm({ t: 5, p: { lock: 0, block: 0, window: 0, st: 5 } });
  await page.evaluate(() => { window.__bd.state.foe.hp = 40; });
  await page.keyboard.press('j');
  await step(1);
  const msg1 = (await S()).msg;
  await page.keyboard.press('k');
  await step(1);
  s = await S();
  ok(msg1.includes('Too tired') && s.msg.includes('Too tired') && s.fhp === 40 && s.pst < 12, 'actions fail when stamina is too low and stamina never goes negative');

  // 8. win the bout
  await calm({ t: 5, p: { lock: 0, block: 0, window: 0, st: 100, hp: 60 } });
  await page.evaluate(() => { window.__bd.state.foe.hp = 8; });
  await page.keyboard.press('j');
  await step(2);
  await page.waitForTimeout(140);
  s = await S();
  ok(s.done === 'win' && s.streak === 1 && s.php === 88, 'knocking the rival to 0 wins the bout, adds 1 to the streak and heals 28');
  ok((await page.locator(ROOT + ' .result').count()) === 1 && (await txt('.result__kicker')) === 'Bout 1 won' && (await txt('.result__title')) === 'The Apprentice is down.', 'bout win overlay appears');
  const pr = await page.evaluate(() => ({ st: JSON.parse(localStorage.getItem('1up:v1:blade-duel:state')), best: JSON.parse(localStorage.getItem('1up:v1:blade-duel:best')), wins: JSON.parse(localStorage.getItem('1up:v1:blade-duel:wins')) }));
  ok(pr.st.opp === 1 && pr.st.streak === 1 && pr.st.hp === 88 && pr.best === 1 && pr.wins === 1, 'bout win saves next opponent, streak, health, best and total wins');
  let b = await panelInRoot();
  ok(b.inside, `result panel stays on screen within the game root width (${b.ph}px)`);
  await shot('result');
  await page.locator(ROOT + ' .result__actions button', { hasText: 'Next opponent' }).click();
  await page.waitForTimeout(160);
  s = await S();
  ok(s.opp === 1 && s.fname === 'The Duelist' && s.fmax === 85 && s.streak === 1 && s.php === 88 && (await txt('[data-bd-opp]')) === '2/5' && (await page.locator(ROOT + ' .result').count()) === 0, 'Next opponent loads The Duelist with 85 health and keeps the streak');
  ok((await txt('[data-bd-best]')) === '1', 'HUD best streak reads 1');

  // 9. reload persistence
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(170);
  s = await S();
  ok(s.opp === 1 && s.fname === 'The Duelist' && s.streak === 1 && s.php === 88, 'reload restores opponent, streak and bout-start health');
  ok((await txt('[data-bd-opp]')) === '2/5' && (await txt('[data-bd-streak]')) === '1' && (await txt('[data-bd-best]')) === '1', 'HUD restores opponent 2/5, streak 1, best 1');

  // 10. lose the bout
  await page.evaluate(() => { window.__bd.freeze(true); window.__bd.begin(); });
  await calm({ t: 0.05, p: { lock: 0, block: 0, window: 0, hp: 6, st: 100 } });
  await page.evaluate(() => { const st = window.__bd.state; st.foe.dmg = 15; st.foe.tele = 0.4; });
  await stepUntil('s.a.phase === "windup"');
  await stepUntil('s.a.phase !== "windup"');
  await page.waitForTimeout(140);
  s = await S();
  ok(s.done === 'lose' && s.php <= 0 && s.streak === 0, 'an unguarded hit at low health loses the bout and resets the streak');
  ok((await txt('.result__title')) === 'Beaten by The Duelist.' && (await txt('.result__kicker')) === 'Duel lost', 'loss overlay names the rival');
  ok((await txt('[data-bd-streak]')) === '0' && (await txt('[data-bd-best]')) === '1', 'HUD shows streak reset and best streak kept');
  const pr2 = await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:blade-duel:state')));
  ok(pr2.opp === 1 && pr2.streak === 0 && pr2.hp === 100, 'loss saves the same opponent, zero streak and full health for the retry');
  await shot('lose');
  await page.locator(ROOT + ' .result__actions button', { hasText: 'Try again' }).click();
  await page.waitForTimeout(160);
  s = await S();
  ok(s.opp === 1 && s.streak === 0 && s.php === 100 && s.done === null && (await page.locator(ROOT + ' .result').count()) === 0, 'Try again restarts the same bout with full health and an empty streak');

  // 11. view arena, then new run
  await page.evaluate(() => window.__bd.begin());
  await calm({ t: 0.05, p: { lock: 0, block: 0, window: 0, hp: 4, st: 100 } });
  await stepUntil('s.a.phase === "windup"');
  await stepUntil('s.a.phase !== "windup"');
  await page.waitForTimeout(140);
  ok((await page.locator(ROOT + ' .result').count()) === 1, 'a second loss opens the overlay again');
  await page.locator(ROOT + ' .result__actions button', { hasText: 'View arena' }).click();
  await page.waitForTimeout(130);
  s = await S();
  ok((await page.locator(ROOT + ' .result').count()) === 0 && s.done === 'lose', 'View arena closes the overlay and leaves the frozen arena');
  await page.keyboard.press('n');
  await page.waitForTimeout(140);
  s = await S();
  ok(s.opp === 0 && s.cycle === 1 && s.streak === 0 && s.php === 100 && s.done === null && (await txt('[data-bd-opp]')) === '1/5', 'N starts a new run from The Apprentice');

  // 12. clear the gauntlet, next gauntlet scales up and keeps the streak
  await calm({ t: 5, p: { lock: 0, block: 0, window: 0, st: 100, hp: 70 } });
  await page.evaluate(() => {
    const st = window.__bd.state;
    st.opp = 4; st.cycle = 1; st.streak = 4; st.wins = 4;
    st.foe.name = 'The Grandmaster'; st.foe.hp = 8; st.foe.max = 130; st.foe.dmg = 24;
    st.p.lock = 0; st.p.st = 100; st.a.phase = 'wait'; st.a.t = 5;
  });
  await page.keyboard.press('j');
  await step(2);
  await page.waitForTimeout(140);
  s = await S();
  ok(s.done === 'win' && s.streak === 5 && s.php === 98, 'beating the fifth opponent clears the gauntlet, heals 28 and extends the streak to 5');
  ok((await txt('.result__kicker')) === 'Gauntlet cleared' && (await txt('.result__title')) === 'Five for five.', 'gauntlet cleared overlay appears');
  const pr3 = await page.evaluate(() => ({ best: JSON.parse(localStorage.getItem('1up:v1:blade-duel:best')), wins: JSON.parse(localStorage.getItem('1up:v1:blade-duel:wins')), st: JSON.parse(localStorage.getItem('1up:v1:blade-duel:state')) }));
  ok(pr3.best === 5 && pr3.wins === 2 && pr3.st.streak === 5, 'streak 5 is saved as best, with the win counted in the running total');
  await page.locator(ROOT + ' .result__actions button', { hasText: 'Next gauntlet' }).click();
  await page.waitForTimeout(160);
  s = await S();
  ok(s.opp === 0 && s.cycle === 2 && s.streak === 5 && s.fname === 'The Apprentice' && s.fmax === 81 && s.fdmg === 14 && s.ftele < 0.8, 'Next gauntlet keeps the streak and scales rival health, damage and speed');
  await page.click('[data-bd-new]');
  await page.waitForTimeout(160);
  s = await S();
  ok(s.opp === 0 && s.cycle === 1 && s.streak === 0 && s.php === 100 && (await txt('[data-bd-streak]')) === '0' && (await txt('[data-bd-best]')) === '5', 'New run resets the streak and gauntlet but keeps the best streak');
  ok((await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:blade-duel:state')))).streak === 0, 'New run saves the reset state');

  // 13. mobile 390x844 with on-screen buttons
  await page.evaluate(() => { window.__bd.freeze(false); });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(180);
  const fm = await fit(page, ROOT);
  ok(fm.sw <= fm.iw && fm.bottom <= 844, `390x844: no horizontal overflow and root above the fold (bottom ${fm.bottom})`);
  const bb = await page.locator('[data-bd-block]').boundingBox(), pb = await page.locator('[data-bd-parry]').boundingBox(), sb = await page.locator('[data-bd-strike]').boundingBox();
  ok(bb && pb && sb && bb.height >= 44 && pb.height >= 44 && sb.height >= 44 && sb.width >= 44, 'on-screen Block, Parry and Strike buttons are at least 44px');
  await page.evaluate(() => { window.__bd.freeze(true); });
  await calm({ t: 0.5, p: { lock: 0, block: 0, window: 0, st: 100 } });
  const hpM = (await S()).fhp;
  await tap('[data-bd-strike]');
  await step(2);
  ok((await S()).fhp === hpM - 12, 'tapping the on-screen Strike button attacks');
  await calm({ t: 0.05, p: { lock: 0, block: 0, window: 0, st: 100 } });
  await stepUntil('s.a.phase === "windup"');
  await stepUntil('s.a.phase === "windup" && s.a.t <= 0.16');
  await tap('[data-bd-parry]');
  await stepUntil('s.a.phase !== "windup"');
  ok((await S()).phase === 'stagger', 'tapping the on-screen Parry button at the mark staggers the rival');
  await shot('mobile');
  await page.evaluate(() => { const st = window.__bd.state; st.foe.hp = 6; st.p.lock = 0; st.p.st = 100; st.a.phase = 'wait'; st.a.t = 5; });
  await tap('[data-bd-strike]');
  await step(2);
  await page.waitForTimeout(140);
  ok((await txt('.result__kicker')) === 'Bout 1 won' && (await page.locator(ROOT + ' .result').count()) === 1, 'mobile win opens the result overlay');
  b = await panelInRoot();
  ok(b.inside, `mobile result panel stays on screen within the game root width (${b.ph}px)`);
  await shot('result-mobile');
  await page.locator(ROOT + ' .result__actions button', { hasText: 'Next opponent' }).click();
  await page.waitForTimeout(160);
  ok((await S()).opp === 1 && (await txt('[data-bd-opp]')) === '2/5' && (await page.locator(ROOT + ' .result').count()) === 0, 'mobile Next opponent advances to The Duelist');
}
