// Per-game test module: Typing Speed Test. Real key presses via page.keyboard.
// One real 15-second run reaches the result overlay; a mocked clock covers the 30s/Change mode paths.
export default async function ({ page, ok, shot }) {
  const hud = () => page.evaluate(() => {
    const t = document.querySelector('[data-time]').textContent.split(':');
    return {
      time: document.querySelector('[data-time]').textContent,
      timeSec: Number(t[0]) * 60 + Number(t[1]),
      wpm: Number(document.querySelector('[data-wpm]').textContent),
      acc: document.querySelector('[data-acc]').textContent,
      err: Number(document.querySelector('[data-err]').textContent),
      best: document.querySelector('[data-best]').textContent,
      bestLabel: document.querySelector('[data-best-label]').textContent,
    };
  });
  const wordTexts = () => page.evaluate(() => Array.from(document.querySelectorAll('.tt-w')).map((w) => Array.from(w.querySelectorAll('.tt-c:not(.is-extra)')).map((c) => c.textContent).join('')));
  const activeInfo = () => page.evaluate(() => {
    const all = Array.from(document.querySelectorAll('.tt-w'));
    const w = document.querySelector('.tt-w.is-active');
    return {
      index: all.indexOf(w),
      caretIndex: w ? Array.from(w.children).indexOf(w.querySelector('.tt-caret')) : -2,
      ok: w ? w.querySelectorAll('.tt-c.is-ok').length : 0,
      bad: w ? w.querySelectorAll('.tt-c.is-bad').length : 0,
      extra: w ? w.querySelectorAll('.tt-c.is-extra').length : 0,
    };
  });
  const modeOn = () => page.evaluate(() => { const b = document.querySelector('.tt-seg__b[aria-pressed="true"]'); return b ? b.getAttribute('data-mode') : null; });
  const inputFocused = () => page.evaluate(() => document.activeElement === document.querySelector('[data-input]'));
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
  const pct = (a, b) => Math.round((a / b) * 100);
  const linesFit = () => page.evaluate(() => {
    const lines = document.querySelector('.tt-lines');
    const lh = parseFloat(getComputedStyle(document.querySelector('.tt-w')).lineHeight);
    return { linesH: lines.clientHeight, lh, wordsH: document.querySelector('.tt-words').scrollHeight };
  });

  /* ---------- 1. initial state ---------- */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => { localStorage.removeItem('1up:v1:typing-test:best'); localStorage.removeItem('1up:v1:typing-test:mode'); });
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);

  ok((await page.locator('[data-game="typing-test"]').count()) === 1, 'root renders once');
  let h = await hud();
  ok((await modeOn()) === '30' && h.time === '0:30' && h.wpm === 0 && h.acc === '100%' && h.err === 0 && h.best === '–', `default 30s ready state: ${h.time}, ${h.wpm} wpm, ${h.acc}, ${h.err} errors, best ${h.best}`);
  ok((await wordTexts()).length >= 100, 'word stream is populated');
  let lf = await linesFit();
  const geo = await page.evaluate(() => {
    const g = document.querySelector('.gtt').getBoundingClientRect();
    return { bottom: g.bottom, sw: document.documentElement.scrollWidth, iw: window.innerWidth, focusHint: getComputedStyle(document.querySelector('.tt-focus')).visibility };
  });
  ok(Math.abs(lf.linesH - lf.lh * 3) <= 2, `exactly 3 lines are visible (${lf.linesH}px vs 3 x ${lf.lh}px)`);
  ok(lf.wordsH > lf.linesH + lf.lh, 'more words wait below the visible lines');
  ok(geo.focusHint === 'visible', 'click-to-focus hint shows while the input is not focused');
  ok(geo.bottom <= 800 && geo.sw <= geo.iw, `game fits above the fold at 1280x800 (bottom ${Math.round(geo.bottom)}px, no horizontal scroll)`);
  await shot('initial');

  /* ---------- 2. scripted typing: correct, wrong, backspace, extras, cross-word ---------- */
  let texts = await wordTexts();
  if (texts[0].length < 4) {
    await page.click('[data-view]');
    ok(await inputFocused(), 'clicking the typing card focuses the hidden input');
    for (let n = 0; n < 20 && texts[0].length < 4; n++) {
      await page.keyboard.press('Tab'); // Tab restarts while the input is focused
      texts = await wordTexts();
    }
  }
  ok(texts[0].length >= 4, `first word "${texts[0]}" has 4+ letters for the scripted checks`);
  await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  ok(await page.evaluate(() => getComputedStyle(document.querySelector('.tt-focus')).visibility === 'visible'), 'focus hint returns when the input is blurred');

  const a = texts[0], b = texts[1];
  let kOk = 0, kTot = 0;
  const viewH0 = await page.evaluate(() => document.querySelector('.tt-view').offsetHeight);

  // typing with no click: the window keydown path must focus the input and type the key
  await page.keyboard.type(a.slice(0, 2));
  kOk += 2; kTot += 2;
  ok(await inputFocused(), 'typing without clicking moves focus into the real input');
  let info = await activeInfo();
  ok(info.index === 0 && info.ok === 2 && info.bad === 0 && info.extra === 0 && info.caretIndex === 2, `two correct letters lit, caret after them (caret at child ${info.caretIndex})`);
  h = await hud();
  ok(h.wpm > 0 && (await page.evaluate(() => document.querySelector('.tt-view').classList.contains('is-typing'))), `WPM updates live after the first letters (${h.wpm})`);
  await page.mouse.move(1100, 720);
  await shot('typing');

  // wrong letter on position 3
  const wrong = a[2] === 'q' ? 'x' : 'q';
  await page.keyboard.type(wrong);
  kTot += 1;
  info = await activeInfo();
  h = await hud();
  ok(info.ok === 2 && info.bad === 1 && info.extra === 0, 'wrong letter marks that position wrong and keeps the caret in place');
  ok(h.acc === pct(kOk, kTot) + '%' && h.err === 1, `HUD accuracy ${pct(kOk, kTot)}% and 1 error after 3 keystrokes (got ${h.acc}, ${h.err})`);
  const badStyle = await page.evaluate(() => {
    const c = document.querySelector('.tt-w.is-active .tt-c.is-bad');
    const cs = getComputedStyle(c);
    return { line: cs.textDecorationLine, style: cs.textDecorationStyle, mark: getComputedStyle(c, '::after').content, txt: c.textContent };
  });
  ok(badStyle.txt === a[2] && /underline/.test(badStyle.line) && badStyle.style === 'wavy' && /(×|00d7)/i.test(badStyle.mark), `wrong letter shows the target in red with wavy underline + x mark, not colour alone (${JSON.stringify(badStyle)})`);

  // backspace removes the wrong mark, keeps the wrong keystroke in accuracy
  await page.keyboard.press('Backspace');
  info = await activeInfo();
  h = await hud();
  ok(info.ok === 2 && info.bad === 0 && info.caretIndex === 2, 'Backspace clears the wrong mark and moves the caret back one place');
  ok(h.acc === pct(kOk, kTot) + '%' && h.err === 1, `Backspace does not erase the earlier wrong keystroke (${h.acc})`);

  // finish the word correctly
  await page.keyboard.type(a.slice(2));
  kOk += a.length - 2; kTot += a.length - 2;
  info = await activeInfo();
  h = await hud();
  ok(info.ok === a.length && info.bad === 0 && info.extra === 0 && info.caretIndex === a.length, 'rest of the word is marked correct');
  ok(h.acc === pct(kOk, kTot) + '%' && h.err === 1, `accuracy after corrected mistake: ${pct(kOk, kTot)}% (${kOk}/${kTot})`);
  ok((await page.evaluate(() => document.querySelector('.tt-view').offsetHeight)) === viewH0, 'typing does not shift the layout (card height fixed)');

  // space advances; space at a word start is ignored
  await page.keyboard.press('Space');
  kOk += 1; kTot += 1;
  info = await activeInfo();
  ok(info.index === 1 && info.caretIndex === 0, 'Space submits a correctly typed word and puts the caret at the start of the next word');
  await page.keyboard.press('Space');
  info = await activeInfo();
  ok(info.index === 1 && info.caretIndex === 0 && (await hud()).acc === pct(kOk, kTot) + '%', 'a leading space at a word start is ignored and not counted');
  ok(await page.evaluate(() => { const w = document.querySelectorAll('.tt-w')[0]; return w.querySelectorAll('.tt-c.is-ok').length === w.querySelectorAll('.tt-c:not(.is-extra)').length; }), 'submitted word stays marked correct');

  // backspace across a word boundary: the earlier word is now incomplete
  await page.keyboard.press('Backspace');
  info = await activeInfo();
  ok(info.index === 0 && info.caretIndex === a.length - 1 && info.ok === a.length - 1, 'Backspace at the start of a word steps back into the previous word and removes its last letter');
  await page.keyboard.press('Space');
  kTot += 1; // space after an incomplete word = wrong keystroke
  info = await activeInfo();
  h = await hud();
  ok(info.index === 1 && h.err === 2 && h.acc === pct(kOk, kTot) + '%', `a space after the now-incomplete word counts as an error (${kOk}/${kTot} = ${pct(kOk, kTot)}%, ${h.err} errors)`);
  await page.keyboard.press('Backspace');
  ok((await activeInfo()).ok === a.length - 2, 'a second Backspace into the earlier word removes its next letter too');
  await page.keyboard.type(a.slice(-2));
  kOk += 2; kTot += 2;
  await page.keyboard.press('Space');
  kOk += 1; kTot += 1;
  info = await activeInfo();
  h = await hud();
  ok(info.index === 1 && info.caretIndex === 0 && h.err === 2 && h.acc === pct(kOk, kTot) + '%', `retyping the two letters and submitting again advances cleanly; keystrokes stay counted (${kOk}/${kTot} = ${pct(kOk, kTot)}%)`);

  // extra letters past the end of a word
  await page.keyboard.type(b);
  kOk += b.length; kTot += b.length;
  await page.keyboard.type('qx');
  kTot += 2;
  info = await activeInfo();
  h = await hud();
  ok(info.ok === b.length && info.extra === 2 && info.bad === 0 && info.caretIndex === b.length + 2, 'letters typed past the end of a word are shown as 2 extra wrong characters');
  ok(h.err === 4 && h.acc === pct(kOk, kTot) + '%', `extra letters count as errors (${h.acc}, ${h.err} errors)`);
  ok(await page.evaluate(() => { const e = document.querySelector('.tt-w.is-active .tt-c.is-extra'); return !!e && e.textContent === 'q' && getComputedStyle(e, '::after').content !== 'none'; }), 'extra characters carry the same underline + mark treatment');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  info = await activeInfo();
  ok(info.extra === 0 && info.caretIndex === b.length && info.ok === b.length, 'two Backspaces remove the two extra letters');
  await page.keyboard.press('Space');
  kOk += 1; kTot += 1;
  info = await activeInfo();
  h = await hud();
  ok(info.index === 2 && h.err === 4 && h.acc === pct(kOk, kTot) + '%', `Space after the fixed word advances cleanly (${kOk}/${kTot} = ${pct(kOk, kTot)}%, ${h.err} errors)`);

  /* ---------- 3. Tab restart + mode switching ---------- */
  await page.keyboard.press('Tab');
  info = await activeInfo();
  h = await hud();
  ok(h.time === '0:30' && h.wpm === 0 && h.err === 0 && h.acc === '100%', 'Tab restarts the test: clock, WPM, accuracy and errors reset');
  ok(info.index === 0 && info.ok === 0 && info.bad === 0 && info.extra === 0 && info.caretIndex === 0, 'restart clears typed characters and returns the caret to word 1');
  ok(await inputFocused(), 'restart keeps focus in the typing input');

  await page.click('[data-mode="60"]');
  h = await hud();
  ok((await modeOn()) === '60' && h.time === '1:00' && h.wpm === 0 && h.best === '–' && h.bestLabel === 'Best · 60s', `mode 60s selected: clock ${h.time}, best empty, label "${h.bestLabel}"`);
  ok((await overlayText()) === null, 'no result overlay while a mode is selected');
  ok(await inputFocused(), 'changing mode returns focus to the typing input');
  texts = await wordTexts();
  await page.keyboard.type(texts[0]);
  await page.click('[data-mode="60"]');
  h = await hud();
  ok(h.wpm === 0 && h.time === '1:00' && (await activeInfo()).ok === 0, 'clicking the active mode starts a fresh test');
  await page.click('[data-mode="15"]');
  h = await hud();
  ok((await modeOn()) === '15' && h.time === '0:15', `mode 15s selected: clock ${h.time}`);
  ok(await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:typing-test:mode')) === 15), 'chosen mode is saved');

  /* ---------- 4. real 15-second run to completion ---------- */
  texts = await wordTexts();
  const x = texts[0], y = texts[1];
  const runStart = Date.now();
  await page.keyboard.type(x);
  await page.keyboard.press('Space');
  await page.keyboard.type(y[0]);
  await page.keyboard.type(y[1] === 'q' ? 'x' : 'q'); // wrong letter...
  await page.keyboard.press('Backspace');             // ...backspaced and fixed
  await page.keyboard.type(y.slice(1));
  await page.keyboard.press('Space');
  const correctChars = x.length + y.length + 2; // two words + two spaces
  const totalKeys = x.length + y.length + 3;   // one wrong key, corrected
  const expWpm = Math.round((correctChars * 12) / 15);
  const expAcc = pct(correctChars, totalKeys);
  ok((await overlayText()) === null, 'test is still running right after typing');

  // The clock keeps running through these checks and screenshots (no extra wall-clock time).
  await page.waitForTimeout(1100);
  h = await hud();
  ok(h.timeSec >= 12 && h.timeSec <= 14 && h.wpm > 0, `countdown is live at ~1s into the 15s test (clock ${h.time}, ${h.wpm} wpm)`);
  ok((await overlayText()) === null, 'result overlay does not appear before time is up');

  // dark theme mid-test
  await page.click('[data-theme-toggle]');
  await page.click('[data-view]');
  await page.waitForTimeout(50);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')) && (await inputFocused()) && (await hud()).wpm > 0, 'dark theme applied; clicking the card refocuses the input and the test keeps running');
  await page.mouse.move(1100, 730);
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.click('[data-view]');

  // mobile layout mid-test
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(90);
  lf = await linesFit();
  const mob = await page.evaluate(() => {
    const g = document.querySelector('.gtt').getBoundingClientRect();
    const hudBox = document.querySelector('.gtt .hud').getBoundingClientRect();
    return { bottom: g.bottom, sw: document.documentElement.scrollWidth, iw: window.innerWidth, hudH: hudBox.height };
  });
  const active = await activeInfo();
  ok(mob.sw <= mob.iw, `no horizontal overflow at 390px (scrollWidth ${mob.sw})`);
  ok(mob.bottom <= 844, `game fits above the fold at 390x844 (bottom ${Math.round(mob.bottom)}px)`);
  ok(mob.hudH <= 52, `HUD stays on one compact row on mobile (${Math.round(mob.hudH)}px)`);
  ok(Math.abs(lf.linesH - lf.lh * 3) <= 2 && lf.wordsH > lf.linesH, `3 lines stay visible on mobile with more words queued (${lf.linesH}px)`);
  ok(active.index === 2 && active.caretIndex === 0, 'the test is still on word 3 with the caret at its start after the detours');
  await page.mouse.move(370, 800);
  await shot('mobile');
  await page.setViewportSize({ width: 1280, height: 800 });
  ok((await overlayText()) === null, 'still running after the theme and viewport detours');

  await page.waitForSelector('.tt-overlay .result__title', { timeout: 15500 });
  const runMs = Date.now() - runStart;
  ok(runMs >= 14800 && runMs < 17500, `result overlay appears at time-up, not before (${(runMs / 1000).toFixed(2)}s after the first key)`);
  const res = await overlayText();
  h = await hud();
  ok(h.time === '0:00' && h.wpm === expWpm && h.acc === expAcc + '%' && h.err === 1, `HUD settles on final values: ${h.time}, ${h.wpm} wpm, ${h.acc}, ${h.err} errors`);
  ok(res.title === expWpm + ' WPM', `overlay title shows net WPM: ${correctChars} correct chars / 5 / 0.25 min = ${((correctChars * 12) / 15).toFixed(1)} → "${res.title}"`);
  const statMap = Object.fromEntries(res.stats);
  ok(statMap.Accuracy === expAcc + '%', `accuracy = correct keystrokes / total keystrokes = ${correctChars}/${totalKeys} = ${statMap.Accuracy}`);
  ok(statMap['Correct characters'] === String(correctChars) && statMap['Incorrect characters'] === '0', `character rows show net counts: ${statMap['Correct characters']} correct, ${statMap['Incorrect characters']} incorrect`);
  ok(statMap['Best · 15s'] === expWpm + ' WPM' && /New best · 15s/.test(res.kicker) && /First result for 15 seconds/.test(res.text), `first result becomes the 15s best (${statMap['Best · 15s']}, "${res.kicker}", "${res.text}")`);
  ok(res.actions.join('|') === 'Try again|Change mode', 'result overlay offers Try again and Change mode');
  ok(await page.evaluate((v) => { const bst = JSON.parse(localStorage.getItem('1up:v1:typing-test:best') || '{}'); return bst['15'] === v; }, expWpm), 'best WPM for 15s is persisted in localStorage');
  await page.mouse.move(1100, 730);
  await shot('result');

  /* mobile overlay + Try again */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(90);
  const mgeo = await page.evaluate(() => {
    const p = document.querySelector('.result__panel').getBoundingClientRect();
    return { l: p.left, r: p.right, t: p.top, b: p.bottom, sw: document.documentElement.scrollWidth, iw: window.innerWidth };
  });
  ok(mgeo.sw <= mgeo.iw && mgeo.l >= 0 && mgeo.r <= 390 && mgeo.t >= 0 && mgeo.b <= 844, `result overlay fits a 390x844 screen without overflow (panel ${Math.round(mgeo.l)}–${Math.round(mgeo.r)} x ${Math.round(mgeo.t)}–${Math.round(mgeo.b)})`);
  await shot('mobile-result');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.textContent === 'Try again'), 'result overlay focuses Try again for keyboard users');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(50);
  h = await hud();
  ok((await overlayText()) === null && h.time === '0:15' && h.wpm === 0 && h.acc === '100%' && (await modeOn()) === '15', 'Try again closes the overlay and resets the same 15s mode');
  ok(await inputFocused() && (await page.evaluate(() => window.scrollY === 0)), 'Try again puts focus back in the typing input without scrolling the page');
  texts = await wordTexts();
  await page.keyboard.type(texts[0][0]);
  ok((await page.evaluate(() => document.querySelector('.tt-view').classList.contains('is-typing'))) && (await activeInfo()).ok === 1, 'typing works immediately after Try again');

  /* ---------- 5. Change mode action on a mocked clock (30s run) ---------- */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.clock.install();
  await page.click('[data-mode="30"]');
  texts = await wordTexts();
  const z = texts[0], z2 = texts[1];
  await page.keyboard.type(z);
  await page.keyboard.press('Space');
  await page.keyboard.type(z2[0] === 'q' ? 'x' : 'q'); // mis-type the next word and leave it wrong
  await page.clock.fastForward(30100);
  await page.waitForSelector('.tt-overlay .result__title', { timeout: 2000 });
  const res2 = await overlayText();
  const sm2 = Object.fromEntries(res2.stats);
  const exp30 = Math.round(((z.length + 1) * 12) / 30);
  const exp30acc = pct(z.length + 1, z.length + 2);
  ok(res2.title === exp30 + ' WPM' && /New best · 30s/.test(res2.kicker) && sm2['Best · 30s'] === exp30 + ' WPM', `30s run: ${z.length + 1} correct chars → ${res2.title}, saved as the 30s best ("${res2.kicker}")`);
  ok(sm2['Correct characters'] === String(z.length + 1) && sm2['Incorrect characters'] === '1' && sm2.Accuracy === exp30acc + '%', `an unfixed wrong letter adds 0 WPM and 1 incorrect character; accuracy ${z.length + 1}/${z.length + 2} = ${sm2.Accuracy}`);
  await page.waitForTimeout(60);
  await page.keyboard.press('Tab');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.textContent === 'Change mode'), 'Tab moves to Change mode on the result overlay');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(50);
  h = await hud();
  const info2 = await activeInfo();
  ok((await overlayText()) === null && (await modeOn()) === '60' && h.time === '1:00' && h.wpm === 0 && h.bestLabel === 'Best · 60s', 'Change mode closes the overlay and cycles to the next length (30s → 60s)');
  ok(await inputFocused() && info2.index === 0 && info2.ok === 0, 'Change mode readies a fresh test with focus in the input');

  /* ---------- 6. reload restores mode + bests ---------- */
  await page.reload({ waitUntil: 'networkidle' });
  h = await hud();
  ok((await modeOn()) === '60' && h.time === '1:00' && h.bestLabel === 'Best · 60s' && h.best === '–', 'reload restores the last mode and its (empty) best');
  await page.click('[data-mode="15"]');
  ok((await hud()).best === expWpm + ' WPM', `reload keeps the 15s best (${expWpm} WPM)`);
  await page.click('[data-mode="30"]');
  ok((await hud()).best === exp30 + ' WPM', `reload keeps the 30s best (${exp30} WPM)`);
  ok(await page.evaluate(([v15, v30]) => { const v = JSON.parse(localStorage.getItem('1up:v1:typing-test:best') || '{}'); return v['15'] === v15 && v['30'] === v30 && !('60' in v); }, [expWpm, exp30]), 'best table stores one value per mode');
  // tap/click the typing card (soft-keyboard path) after blurring
  await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await page.click('[data-view]', { position: { x: 80, y: 80 } });
  ok((await inputFocused()) && (await page.evaluate(() => document.querySelector('.tt-view').classList.contains('is-focus'))), 'clicking the typing card re-focuses the hidden input for soft keyboards');
}
