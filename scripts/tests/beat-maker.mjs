import { fit } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="beat-maker"]', KEY = '1up:v1:beat-maker:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__bm.state);
  const ls = (k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), KEY + k);
  const pad2 = (n) => (n < 10 ? '0' + n : String(n));

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .bm-cell`);

  // initial state
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.bm-cell').count()) === 64, 'root renders with 64 step cells');
  ok((await txt('[data-bm-bpm-hud]')) === '100' && (await txt('[data-bm-step]')) === '–' && (await txt('[data-bm-count]')) === '19', 'starter pattern loads: 100 BPM, no step, 19 steps on');
  ok((await page.locator('.bm-slot[data-bm-slot="0"]').getAttribute('aria-pressed')) === 'true' && (await txt('[data-bm-slotc="0"]')) === '19' && (await txt('[data-bm-slotc="1"]')) === '0', 'pattern A is active with 19 steps and B is empty');
  ok((await page.locator('.bm-grid').getAttribute('data-layout')) === 'wide' && (await S()).narrow === false, 'wide layout is chosen on desktop');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no horizontal overflow`);
  await shot('initial');

  // toggling cells with pointer, keyboard and persistence
  await page.click('[data-bm-cell="0:1"]');
  ok((await page.locator('[data-bm-cell="0:1"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('[data-bm-cell="0:1"]').textContent()) === '●', 'clicking Kick step 2 turns it on and shows the circle mark');
  ok((await txt('[data-bm-count]')) === '20' && (await txt('[data-bm-slotc="0"]')) === '20' && (await ls('slots'))[0].steps[0][1] === true, 'step count, slot badge and saved slot all update');
  await page.click('[data-bm-cell="0:1"]');
  ok((await page.locator('[data-bm-cell="0:1"]').getAttribute('aria-pressed')) === 'false' && (await txt('[data-bm-count]')) === '19', 'clicking it again turns the step off');
  await page.click('[data-bm-cell="1:2"]');
  await page.locator('[data-bm-cell="2:5"]').focus();
  await page.keyboard.press('Space');
  await page.waitForTimeout(60);
  let s = await S();
  ok(s.playing === false && (await page.locator('[data-bm-cell="2:5"]').getAttribute('aria-pressed')) === 'true' && (await txt('[data-bm-count]')) === '21', 'Space on a focused cell toggles that hat step without starting playback');
  ok((await page.evaluate(() => window.scrollY)) === 0, 'key handling does not scroll the page');

  // tempo controls
  await page.click('[data-bm-plus]');
  await page.click('[data-bm-plus]');
  ok((await txt('[data-bm-bpm-hud]')) === '110' && (await txt('[data-bm-bpm]')) === '110' && (await page.locator('[data-bm-range]').inputValue()) === '110', '+ adds 5 BPM to the HUD, output and slider');
  await page.click('[data-bm-minus]');
  ok((await txt('[data-bm-bpm-hud]')) === '105', '− takes 5 BPM off');
  await page.locator('[data-bm-range]').fill('60');
  ok((await txt('[data-bm-bpm-hud]')) === '60' && (await page.locator('[data-bm-minus]').isDisabled()) && !(await page.locator('[data-bm-plus]').isDisabled()), '60 BPM is the lower limit and disables the minus button');
  await page.locator('[data-bm-range]').fill('180');
  ok((await page.locator('[data-bm-plus]').isDisabled()) && (await txt('[data-bm-bpm-hud]')) === '180', '180 BPM is the upper limit and disables the plus button');
  await page.locator('[data-bm-range]').fill('140');
  ok((await txt('[data-bm-bpm-hud]')) === '140' && (await ls('slots'))[0].bpm === 140, 'slider sets 140 BPM and saves it with pattern A');
  ok((await page.locator('.bm-trk__n').first().textContent()) === 'Kick' && (await page.locator('[data-bm-cell="2:5"]').textContent()) === '▲', 'track labels name each sound and active cells carry their own glyph');

  // pattern B, reload persistence
  await page.click('[data-bm-slot="1"]');
  ok((await page.locator('.bm-slot[data-bm-slot="1"]').getAttribute('aria-pressed')) === 'true' && (await txt('[data-bm-count]')) === '0' && (await page.locator('.bm-cell[aria-pressed="true"]').count()) === 0, 'pattern B starts empty');
  await page.click('[data-bm-cell="0:0"]');
  await page.click('[data-bm-cell="2:8"]');
  ok((await txt('[data-bm-count]')) === '2' && (await txt('[data-bm-slotc="1"]')) === '2', 'two steps are switched on in pattern B');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .bm-cell`);
  s = await S();
  ok(s.active === 1 && (await txt('[data-bm-count]')) === '2' && (await page.locator('[data-bm-cell="0:0"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('[data-bm-cell="2:8"]').getAttribute('aria-pressed')) === 'true', 'reload restores pattern B and its two steps');
  await page.click('[data-bm-slot="0"]');
  ok((await txt('[data-bm-count]')) === '21' && (await txt('[data-bm-bpm-hud]')) === '140' && (await txt('[data-bm-slotc="0"]')) === '21', 'pattern A keeps its own steps and 140 BPM');
  await page.click('[data-bm-slot="1"]');

  // playback: real button, step clock, playhead, tempo respected
  await page.click('[data-bm-play]');
  s = await S();
  ok(s.playing === true && (await txt('[data-bm-play]')) === 'Stop' && (await txt('[data-bm-status]')).includes('Playing pattern B'), 'Play starts the loop and the button reads Stop');
  const samples = await page.evaluate(() => new Promise((resolve) => {
    const out = [], t0 = performance.now();
    const iv = setInterval(() => {
      const st = window.__bm.state;
      out.push({ step: st.step, played: st.played, now: document.querySelectorAll('.bm-cell.is-now').length, hud: document.querySelector('[data-bm-step]').textContent, numNow: document.querySelectorAll('.bm-num.is-now').length });
      if (performance.now() - t0 > 2800) { clearInterval(iv); resolve(out); }
    }, 25);
  }));
  const stepsSeen = new Set(samples.map((x) => x.step).filter((x) => x >= 0));
  let wrapped = false, hudOk = true, nowOk = true, prev = -1;
  for (const x of samples) {
    if (x.step >= 0) {
      if (prev >= 0 && x.step < prev) wrapped = true;
      prev = x.step;
      if (x.hud !== pad2(x.step + 1) + '/16') hudOk = false;
      if (x.now !== 4 || x.numNow !== 1) nowOk = false;
    }
  }
  ok(samples[samples.length - 1].played >= 16, `the loop advances about four steps per second at 100 BPM (${samples[samples.length - 1].played} steps in 2.8s)`);
  ok(stepsSeen.size >= 15 && wrapped, `the playhead visits every step and wraps around (${stepsSeen.size} distinct steps seen)`);
  ok(hudOk, 'the HUD step counter matches the highlighted column at every sample');
  ok(nowOk, 'exactly one cell per track and one step number are marked as now');
  await shot('playing');

  // live pattern switch keeps playing
  await page.click('[data-bm-slot="0"]');
  s = await S();
  ok(s.playing === true && s.active === 0 && (await txt('[data-bm-bpm-hud]')) === '140', 'switching to pattern A while playing keeps the loop running and loads its 140 BPM tempo');

  // keyboard stop/start
  await page.keyboard.press('p');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.playing === false && (await txt('[data-bm-play]')) === 'Play' && (await txt('[data-bm-step]')) === '–' && (await page.locator('.bm-cell.is-now').count()) === 0, 'P stops playback and clears the playhead');
  await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await page.keyboard.press('Space');
  await page.waitForTimeout(160);
  ok((await S()).playing === true, 'Space starts playback when focus is not on a control');
  await page.keyboard.press('Space');
  await page.waitForTimeout(80);
  ok((await S()).playing === false, 'Space stops playback again');

  // clear + preset
  await page.click('[data-bm-slot="2"]');
  await page.click('[data-bm-clear]');
  ok((await txt('[data-bm-count]')) === '0' && (await page.locator('.bm-cell[aria-pressed="true"]').count()) === 0, 'Clear empties the active pattern');
  await page.click('[data-bm-preset]');
  ok((await txt('[data-bm-count]')) === '19' && (await txt('[data-bm-slotc="2"]')) === '19' && (await page.locator('[data-bm-cell="1:4"]').textContent()) === '◆', 'Starter beat restores the 19-step groove with its glyphs');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .bm-cell`);
  ok((await S()).active === 2 && (await txt('[data-bm-count]')) === '19', 'active slot and restored groove survive a reload');

  // dark theme
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);

  // mobile layout + touch
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  s = await S();
  ok(s.narrow === true && (await page.locator('.bm-grid').getAttribute('data-layout')) === 'narrow', 'narrow step-major layout engages on mobile');
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and fits the first screen (bottom ${f.bottom})`);
  const cellBox = await page.locator('[data-bm-cell="0:0"]').boundingBox();
  const visLabels = await page.locator('.bm-trk:visible').count();
  ok(cellBox && cellBox.width >= 28 && cellBox.height >= 30 && visLabels === 8, `mobile cells are ${Math.round(cellBox.width)}x${Math.round(cellBox.height)} with all eight track labels visible`);
  await shot('mobile');
  await page.click('[data-bm-slot="1"]');
  await page.click('[data-bm-cell="3:12"]');
  ok((await page.locator('[data-bm-cell="3:12"]').getAttribute('aria-pressed')) === 'true' && (await txt('[data-bm-count]')) === '3' && (await ls('slots'))[1].steps[3][12] === true, 'tapping a Bass cell on mobile toggles the step and saves it');
  await page.locator('.bm-trk--a[data-bm-trk="0:0"]').click();
  ok((await txt('[data-bm-status]')) === 'Kick preview.', 'tapping a track name previews its sound');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .bm-cell`);
  ok((await S()).active === 1 && (await S()).narrow === true && (await txt('[data-bm-count]')) === '3', 'mobile reload restores pattern B in the narrow layout');
  f = await fit(page, ROOT);
  ok(f.bottom <= 844 && f.sw <= f.iw, `mobile reload still fits above the fold (bottom ${f.bottom})`);
}
