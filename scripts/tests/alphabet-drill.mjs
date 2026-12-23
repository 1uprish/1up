// Per-game test module: Alphabet Drill. Real key presses via page.keyboard + pointer taps on the on-screen keyboard.
export default async function ({ page, ok, shot }) {
  const hud = () => page.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const next = q('.ad-kb__k.is-next');
    const panel = q('[data-panel="speed"]');
    return {
      time: q('[data-time]').textContent,
      err: Number(q('[data-err]').textContent),
      clean: q('[data-clean]').textContent,
      wpm: Number(q('[data-wpm]').textContent),
      acc: q('[data-acc]').textContent,
      streak: Number(q('[data-streak]').textContent),
      bestacc: q('[data-bestacc]').textContent,
      noteLabel: q('[data-note-label]').textContent,
      note: q('[data-note]').textContent,
      letter: q('[data-letter]').textContent,
      step: q('[data-step]').textContent,
      shake: q('[data-letter]').classList.contains('is-shake'),
      nextKey: next ? next.getAttribute('data-key') : null,
      prog: Number(q('[data-prog]').getAttribute('aria-valuenow')),
      stripCur: Array.from(q('[data-strip]').children).findIndex((li) => li.classList.contains('is-cur')),
      stripDone: q('[data-strip]').querySelectorAll('li.is-done').length,
      speedShown: !panel.hidden,
      homeShown: !q('[data-panel="home"]').hidden,
      phrase: q('[data-phrase]').getAttribute('data-phrase') || '',
      okCount: q('[data-phrase]').querySelectorAll('.ad-ch.is-ok').length,
      badCount: q('[data-phrase]').querySelectorAll('.ad-ch.is-bad').length,
      caretAt: q('[data-phrase]').querySelector('.ad-caret') ? Array.from(q('[data-phrase]').children).indexOf(q('[data-phrase]').querySelector('.ad-caret')) : -1,
      phraseDone: q('[data-phrase]').classList.contains('is-done'),
      ptip: q('[data-ptip]').textContent,
      status: q('[data-status]').textContent,
      pressed: (q('.ad-seg__b[aria-pressed="true"]') || {}).getAttribute ? q('.ad-seg__b[aria-pressed="true"]').getAttribute('data-mode') : null,
      overlay: !!q('.ad-overlay .result'),
      stageFocus: document.activeElement === q('[data-stage]'),
    };
  });
  const overlayText = () => page.evaluate(() => {
    if (!document.querySelector('.result')) return null;
    return {
      kicker: document.querySelector('.result__kicker').textContent,
      title: document.querySelector('.result__title').textContent,
      text: document.querySelector('.result__text') ? document.querySelector('.result__text').textContent : '',
      stats: Array.from(document.querySelectorAll('.result__stat')).map((r) => [r.querySelector('dt').textContent, r.querySelector('dd').textContent]),
      actions: Array.from(document.querySelectorAll('.result__actions .btn')).map((b) => b.textContent),
    };
  });
  const ls = (key) => page.evaluate((k) => { const v = localStorage.getItem('1up:v1:alphabet-drill:' + k); return v === null ? null : JSON.parse(v); }, key);
  const secs = (txt) => Number(String(txt).replace('s', ''));
  const wrongFor = (ch) => (ch === 'q' ? 'x' : ch === 'x' ? 'z' : 'q');

  /* ---------- 1. initial state ---------- */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => { ['mode', 'clean', 'any', 'bestAcc', 'bestStreak'].forEach((k) => localStorage.removeItem('1up:v1:alphabet-drill:' + k)); });
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);

  let h = await hud();
  ok((await page.locator('[data-game="alphabet-drill"]').count()) === 1, 'root renders once');
  ok(h.pressed === 'speed' && h.speedShown && !h.homeShown, 'speed drill is the default mode');
  ok(h.letter === 'A' && h.step === 'Letter 1 of 26' && h.nextKey === 'a' && h.prog === 0 && h.stripCur === 0, `ready state shows A, highlights the "a" key, progress 0 (next key ${h.nextKey})`);
  ok(h.time === '0.00s' && h.err === 0 && h.clean === '–' && h.note === '–' && h.noteLabel === 'Best any', 'HUD starts at 0.00s, 0 errors, empty bests');
  const geo = await page.evaluate(() => {
    const g = document.querySelector('.gad').getBoundingClientRect();
    const keys = document.querySelectorAll('.ad-kb__k').length;
    return { bottom: g.bottom, sw: document.documentElement.scrollWidth, iw: window.innerWidth, keys };
  });
  ok(geo.keys === 29, `on-screen QWERTY has 26 letters, ;, backspace and space (${geo.keys} keys)`);
  ok(geo.bottom <= 800 && geo.sw <= geo.iw, `game fits above the fold at 1280x800 (bottom ${Math.round(geo.bottom)}px, no horizontal scroll)`);
  await shot('initial');

  /* ---------- 2. wrong keys, ignored keys, timer start ---------- */
  await page.keyboard.press('b');
  h = await hud();
  ok(h.letter === 'A' && h.nextKey === 'a' && h.err === 1 && h.shake, 'wrong letter b: stays on A, adds 1 error, shakes the prompt, keeps "a" highlighted');
  ok(await page.evaluate(() => { const c = document.querySelector('[data-letter]'); return getComputedStyle(c).animationName === 'ad-shake'; }), 'shake is a real animation on the prompt letter');
  await page.waitForTimeout(360);
  h = await hud();
  ok(!h.shake && h.time !== '0.00s', `shake clears and the timer runs from the first keypress (time ${h.time})`);
  const tBefore = h.time;
  await page.keyboard.press('Shift');
  await page.keyboard.press('Control');
  await page.keyboard.press('Alt');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  h = await hud();
  ok(h.err === 1 && h.letter === 'A' && h.nextKey === 'a', 'Shift, Ctrl, Alt, arrows and Enter are ignored (no errors, no progress)');
  await page.keyboard.press('5');
  h = await hud();
  ok(h.err === 2 && h.letter === 'A' && h.shake, 'a non-letter character key counts as a wrong key too (errors 2)');
  await page.keyboard.press('a');
  h = await hud();
  ok(h.letter === 'B' && h.nextKey === 'b' && h.prog === 1 && h.stripDone === 1 && h.stripCur === 1 && h.err === 2, 'correct key a: advances to B, progress 1/26, strip and keyboard highlight move on');
  ok(await page.evaluate(() => document.querySelector('.ad-kb__k.is-next').getAttribute('aria-current') === 'true'), 'highlighted next key is exposed with aria-current');

  /* ---------- 3. finish A-Z with errors: best any only ---------- */
  await page.keyboard.type('bcdefghijklmnopqrstuvwxyz');
  await page.waitForSelector('.ad-overlay .result__title', { timeout: 2000 });
  let res = await overlayText();
  h = await hud();
  const t1 = secs(res.title);
  ok(t1 > 0 && h.time === res.title && h.err === 2 && h.letter === 'Z' && h.step.includes('complete') && h.nextKey === null && h.prog === 26, `alphabet completes at Z: ${res.title}, 2 errors, no key highlighted`);
  const sm = Object.fromEntries(res.stats);
  ok(res.actions.join('|') === 'Try again|Home row practice', 'result card offers Try again and Home row practice');
  ok(sm.Errors === '2' && sm['Best clean'] === '–' && sm['Best any'] === res.title && /Alphabet complete/.test(res.kicker), `run with errors sets best any only (${res.kicker}: ${JSON.stringify(res.stats)})`);
  ok(/2 errors/.test(res.text) && h.clean === '–' && h.note === res.title && h.noteLabel === 'Best any', 'result text explains the clean best needs zero errors; HUD shows best any');
  ok((await ls('any')) === t1 && (await ls('clean')) === 0, 'localStorage: any time saved, clean best still 0');
  await page.waitForTimeout(60);
  ok(await page.evaluate(() => document.activeElement && document.activeElement.textContent === 'Try again'), 'result card focuses Try again for keyboard users');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(50);
  h = await hud();
  ok(!h.overlay && h.letter === 'A' && h.err === 0 && h.time === '0.00s' && h.prog === 0 && h.stripCur === 0 && h.nextKey === 'a', 'Try again (Enter) resets to A with cleared clock, errors and progress');
  ok(h.stageFocus && (await page.evaluate(() => window.scrollY === 0)), 'Try again moves focus to the practice area without scrolling the page');

  /* ---------- 4. clean run: best clean + best any ---------- */
  await page.keyboard.type('abcdefghijklmnopqrstuvwxyz');
  await page.waitForSelector('.ad-overlay .result__title', { timeout: 2000 });
  res = await overlayText();
  h = await hud();
  const t2 = secs(res.title);
  const sm2 = Object.fromEntries(res.stats);
  ok(t2 > 0 && t2 < t1, `clean run is faster than the run with two extra keys (${t2}s vs ${t1}s)`);
  ok(/Clean run/.test(res.kicker) && sm2.Errors === '0' && sm2['Best clean'] === res.title && sm2['Best any'] === Math.min(t1, t2).toFixed(2) + 's', `clean run sets the clean best; best any is the faster of the two (${JSON.stringify(res.stats)})`);
  ok((await ls('clean')) === t2 && (await ls('any')) === Math.min(t1, t2), 'localStorage: clean and any bests updated');
  ok(h.clean === res.title && h.note === Math.min(t1, t2).toFixed(2) + 's' && h.prog === 26 && h.stripDone === 26, 'HUD and strip show the completed run');
  await page.waitForTimeout(260); // let the result card settle for the screenshot
  await page.mouse.move(1100, 730);
  await shot('result');

  /* ---------- 5. Home row practice via the result card action (keyboard: Tab + Enter) ---------- */
  await page.keyboard.press('Tab');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.textContent === 'Home row practice'), 'Tab moves to Home row practice on the result card');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(60);
  h = await hud();
  const P1 = h.phrase;
  ok(!h.overlay && h.pressed === 'home' && h.homeShown && !h.speedShown && (await page.evaluate(() => window.scrollY === 0)), 'Home row practice action switches mode and closes the result card without scrolling');
  ok(P1.length > 10 && /^[a-z; ]+$/.test(P1) && h.nextKey === P1[0] && h.caretAt === 0, `phrase loaded with caret at the start and first key highlighted ("${P1}")`);
  ok(h.wpm === 0 && h.acc === '100%' && h.streak === 0 && h.bestacc === '–' && h.noteLabel === 'Best streak' && h.note === '–', 'home-row HUD starts at 0 WPM, 100%, streak 0, empty bests');
  ok(/^[asdfghjkl; ]+$/.test(P1) && P1.length >= 20, 'phrase uses home-row keys only (a s d f g h j k l ; and spaces)');
  await shot('home');

  /* mistake, backspace, dirty completion */
  await page.keyboard.type(P1.slice(0, 3));
  h = await hud();
  ok(h.okCount === 3 && h.badCount === 0 && h.caretAt === 3 && h.acc === '100%', 'three correct characters: lit, caret after them, accuracy 100%');
  const w1 = wrongFor(P1[3]);
  await page.keyboard.type(w1);
  h = await hud();
  const pct = (a, b) => Math.round((a / b) * 100);
  ok(h.okCount === 3 && h.badCount === 1 && h.acc === pct(3, 4) + '%', `wrong character marks its position and drops accuracy to ${pct(3, 4)}% (${h.acc})`);
  const badInfo = await page.evaluate(() => {
    const c = document.querySelector('.ad-ch.is-bad');
    const cs = getComputedStyle(c);
    return { txt: c.textContent, line: cs.textDecorationLine, style: cs.textDecorationStyle, mark: getComputedStyle(c, '::after').content };
  });
  ok(badInfo.txt === P1[3] && /underline/.test(badInfo.line) && badInfo.style === 'wavy' && /(×|00d7)/i.test(badInfo.mark), `wrong character shows the expected letter with wavy underline + x mark (${JSON.stringify(badInfo)})`);
  await page.keyboard.press('Backspace');
  h = await hud();
  ok(h.okCount === 3 && h.badCount === 0 && h.caretAt === 3 && h.acc === pct(3, 4) + '%', 'Backspace removes the wrong character; the wrong keystroke still counts in accuracy');
  await page.keyboard.type(P1.slice(3));
  h = await hud();
  ok(h.phraseDone && h.okCount === P1.length && h.badCount === 0 && h.streak === 0 && h.acc === pct(P1.length, P1.length + 1) + '%', `phrase with a fixed slip completes: accuracy ${h.acc}, streak stays 0`);
  ok(h.wpm > 0 && h.bestacc === h.acc && h.note === '–' && /streak reset/i.test(h.ptip), `completion freezes WPM (${h.wpm}), saves best accuracy, explains the streak reset`);
  ok((await ls('bestAcc')) === pct(P1.length, P1.length + 1) && (await ls('bestStreak')) === null, 'localStorage: best accuracy saved; no best streak yet');
  await page.waitForTimeout(820);
  h = await hud();
  const P2 = h.phrase;
  ok(P2 !== P1 && h.wpm === 0 && h.acc === '100%' && h.streak === 0 && h.okCount === 0 && h.caretAt === 0, 'next phrase loads automatically after the pause, with fresh HUD values');

  /* clean phrase -> streak and bests */
  await page.keyboard.type(P2);
  h = await hud();
  ok(h.phraseDone && h.streak === 1 && h.acc === '100%' && h.bestacc === '100%' && h.note === '1' && h.wpm > 0, `clean phrase: streak 1, accuracy 100%, best accuracy 100%, best streak 1 (WPM ${h.wpm})`);
  ok((await ls('bestAcc')) === 100 && (await ls('bestStreak')) === 1, 'localStorage: best accuracy 100 and best streak 1 saved');
  await page.waitForTimeout(820);
  h = await hud();
  const P3 = h.phrase;
  ok(P3 !== P2 && h.streak === 1 && h.okCount === 0, 'after auto-advance the streak carries over to the new phrase');

  /* skip rules: clean skip keeps the streak, mistyped skip resets it */
  await page.keyboard.type(P3.slice(0, 2));
  await page.click('[data-next]');
  await page.waitForTimeout(40);
  h = await hud();
  const P4 = h.phrase;
  ok(P4 !== P3 && h.streak === 1 && h.okCount === 0 && h.stageFocus, 'Next phrase loads a new phrase; skipping before any mistake keeps the streak and returns focus to the practice area');
  await page.keyboard.type(P4[0]);
  await page.keyboard.type(wrongFor(P4[1]));
  h = await hud();
  ok(h.badCount === 1 && h.acc === '50%', 'mistyped second character shows wrong and drops accuracy to 50%');
  await page.click('[data-next]');
  await page.waitForTimeout(40);
  h = await hud();
  ok(h.streak === 0 && h.okCount === 0 && h.phrase !== P4 && /Streak reset/.test(h.status), 'skipping a phrase that already has a mistake resets the streak');
  const P5 = h.phrase;

  /* full-length wrong typing is blocked until Backspace frees a slot */
  const wrongAll = P5.split('').map((c) => (c === 'q' ? 'x' : c === 'x' ? 'z' : c === ' ' ? 'j' : 'q')).join('');
  await page.keyboard.type(wrongAll);
  h = await hud();
  ok(!h.phraseDone && h.badCount === P5.length && h.acc === '0%' && h.caretAt === P5.length, 'a phrase filled with wrong letters does not complete: every position is marked, accuracy 0%');
  ok(/Fix the marked letters with Backspace/.test(h.ptip), 'a full, wrong phrase tells the player to Backspace or skip');
  await page.keyboard.type('y');
  const hAfter = await hud();
  ok(hAfter.badCount === P5.length && hAfter.acc === '0%' && hAfter.caretAt === P5.length, 'extra keys are ignored while the phrase is full of errors (no dead-end scoring)');
  await page.keyboard.press('Backspace');
  h = await hud();
  ok(h.badCount === P5.length - 1 && h.caretAt === P5.length - 1, 'Backspace frees the last position for correction');
  await page.click('[data-next]');
  await page.waitForTimeout(40);
  h = await hud();
  const P6 = h.phrase;
  ok(h.okCount === 0 && h.badCount === 0 && h.acc === '100%' && h.streak === 0 && h.stageFocus, 'Next phrase clears a spoiled phrase and resets accuracy');

  /* reset in home mode */
  await page.keyboard.type(P6.slice(0, 2));
  await page.click('[data-reset]');
  await page.waitForTimeout(40);
  h = await hud();
  ok(h.phrase !== P6 && h.okCount === 0 && h.acc === '100%' && h.wpm === 0 && h.streak === 0 && h.bestacc === '100%' && h.note === '1', 'Reset loads a fresh phrase, keeps best accuracy and best streak');
  const P7 = h.phrase;

  /* ---------- 6. dark mode mid-phrase ---------- */
  await page.click('[data-theme-toggle]');
  await page.click('[data-mode="home"]'); // re-click active mode: resets and refocuses the practice area
  await page.waitForTimeout(120);
  h = await hud();
  const PD = h.phrase;
  await page.keyboard.type(PD.slice(0, 3) + wrongFor(PD[3]));
  await page.mouse.move(1100, 730);
  await page.waitForTimeout(900);
  h = await hud();
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')) && h.badCount === 1 && h.wpm > 0 && h.wpm < 300, `dark theme applied with a wrong character on screen (live WPM ${h.wpm})`);
  await shot('dark');
  await page.click('[data-theme-toggle]');

  /* ---------- 7. mobile layout: home row, then speed drill ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('[data-mode="home"]'); // reset + refocus in light theme
  await page.waitForTimeout(100);
  h = await hud();
  const PM = h.phrase;
  await page.keyboard.type(PM.slice(0, 4));
  await page.waitForTimeout(850);
  const mobHome = await page.evaluate(() => {
    const g = document.querySelector('.gad').getBoundingClientRect();
    const k = document.querySelector('.ad-kb__k').getBoundingClientRect();
    return { bottom: g.bottom, sw: document.documentElement.scrollWidth, iw: window.innerWidth, keyW: k.width, keyH: k.height };
  });
  ok(mobHome.sw <= mobHome.iw, `no horizontal overflow in home row at 390px (scrollWidth ${mobHome.sw})`);
  ok(mobHome.bottom <= 844, `home-row mode fits above the fold at 390x844 (bottom ${Math.round(mobHome.bottom)}px)`);
  await shot('mobile');
  await page.click('[data-mode="speed"]');
  await page.waitForTimeout(120);
  h = await hud();
  const mobSpeed = await page.evaluate(() => {
    const g = document.querySelector('.gad').getBoundingClientRect();
    const k = document.querySelector('.ad-kb__k').getBoundingClientRect();
    return { bottom: g.bottom, sw: document.documentElement.scrollWidth, iw: window.innerWidth, keyW: k.width, keyH: k.height };
  });
  ok(h.pressed === 'speed' && h.letter === 'A' && h.nextKey === 'a' && h.prog === 0 && h.err === 0 && h.time === '0.00s', 'switching back to speed drill shows a fresh A–Z drill');
  ok(h.clean === t2.toFixed(2) + 's' && h.note === Math.min(t1, t2).toFixed(2) + 's', 'switching modes keeps the saved bests on the HUD');
  ok(mobSpeed.sw <= mobSpeed.iw && mobSpeed.bottom <= 844, `speed drill fits above the fold at 390x844 (bottom ${Math.round(mobSpeed.bottom)}px, key ${Math.round(mobSpeed.keyW)}x${Math.round(mobSpeed.keyH)})`);
  await shot('mobile-speed');

  /* ---------- 8. pointer input on the on-screen keyboard ---------- */
  await page.click('.ad-kb__k[data-key="a"]');
  await page.waitForTimeout(40);
  h = await hud();
  ok(h.letter === 'B' && h.nextKey === 'b' && h.prog === 1 && h.err === 0 && h.time !== '0.00s', 'tapping the highlighted on-screen key types it and starts the clock');
  await page.click('.ad-kb__k[data-key="x"]');
  h = await hud();
  ok(h.letter === 'B' && h.err === 1 && h.shake, 'tapping a wrong on-screen key counts an error and keeps the letter');
  await page.click('.ad-kb__k[data-key="Backspace"]');
  h = await hud();
  ok(h.letter === 'B' && h.err === 1, 'Backspace on the on-screen keyboard is ignored in the speed drill');
  await page.click('[data-reset]');
  await page.waitForTimeout(40);
  h = await hud();
  ok(h.letter === 'A' && h.prog === 0 && h.err === 0 && h.time === '0.00s' && h.stageFocus, 'Reset button restarts the speed drill');

  /* ---------- 9. reload persistence + touch typing in home row ---------- */
  await page.reload({ waitUntil: 'networkidle' });
  h = await hud();
  ok(h.pressed === 'speed' && h.clean === t2.toFixed(2) + 's' && h.note === Math.min(t1, t2).toFixed(2) + 's', `reload restores the last mode and both saved times (clean ${h.clean}, any ${h.note})`);
  await page.click('[data-mode="home"]');
  await page.waitForTimeout(40);
  h = await hud();
  const PR = h.phrase;
  ok(h.bestacc === '100%' && h.note === '1' && h.noteLabel === 'Best streak' && h.streak === 0, 'reload keeps best accuracy and best streak; current streak starts fresh');
  ok(h.nextKey === PR[0] && h.caretAt === 0, `home-row phrase highlights its first key on the keyboard ("${PR[0]}")`);
  await page.click(`.ad-kb__k[data-key="${PR[0]}"]`);
  await page.click(`.ad-kb__k[data-key="${PR[1]}"]`);
  await page.click(`.ad-kb__k[data-key="${PR[2]}"]`);
  await page.waitForTimeout(40);
  h = await hud();
  ok(h.okCount === 3 && h.caretAt === 3 && h.acc === '100%' && h.nextKey === PR[3], `tapping the first three on-screen keys (including ; and space) types the phrase correctly; next key ${JSON.stringify(h.nextKey)}`);
  await page.mouse.move(185, 20);
}
