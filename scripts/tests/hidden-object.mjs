// Hidden Object — per-game test module (WIP harness + `npm run test`).
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="hidden-object"]';
  const txt = async (s) => ((await page.locator(s).first().textContent()) || '').trim();
  const get = (k) => page.evaluate((k) => JSON.parse(localStorage.getItem('1up:v1:hidden-object:' + k) || 'null'), k);
  const state = () => get('state');
  const bestMap = async () => (await get('best')) || {};
  const names = () => page.locator(`${ROOT} .ho-item .ho-item__n`).allTextContents();
  const secs = (s) => { const m = /(\d+):(\d+)/.exec(s || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : 0; };
  const sceneInfo = () => page.evaluate((r) => {
    const stage = document.querySelector(r + ' [data-stage]');
    const b = stage.getBoundingClientRect();
    const items = [...document.querySelectorAll(r + ' .ho-it')].map((g) => {
      const m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(g.getAttribute('transform'));
      return { i: Number(g.getAttribute('data-i')), x: Number(m[1]), y: Number(m[2]) };
    });
    return { left: b.left, top: b.top, width: b.width, height: b.height, items, sel: document.querySelector(r + ' [data-scene]').value };
  }, ROOT);
  const clickAt = async (x, y) => {
    const s = await sceneInfo();
    await page.mouse.click(s.left + x / 800 * s.width, s.top + y / 450 * s.height);
    await page.waitForTimeout(70);
  };
  const clickItem = async (idx, offX = 0, offY = 0) => {
    const s = await sceneInfo();
    const it = s.items.find((x) => x.i === idx);
    await clickAt(it.x + offX, it.y + offY);
  };
  const top = async () => { await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(40); };
  const syncSelect = async (i) => { await top(); await page.selectOption(`${ROOT} [data-scene]`, String(i)); await page.waitForTimeout(160); await top(); };
  const fit = () => page.evaluate((r) => {
    const g = document.querySelector(r).getBoundingClientRect();
    const st = document.querySelector(r + ' [data-stage]').getBoundingClientRect();
    const chips = [...document.querySelectorAll(r + ' .ho-item')].map((e) => e.getBoundingClientRect());
    const nav = document.querySelector(r + ' [data-scene]').getBoundingClientRect();
    return {
      bottom: Math.round(g.bottom + window.scrollY), sw: document.documentElement.scrollWidth, iw: innerWidth, vh: innerHeight,
      stageW: Math.round(st.width), stageH: Math.round(st.height), ratio: +(st.width / st.height).toFixed(3),
      minChip: chips.length ? Math.round(Math.min(...chips.map((c) => c.height))) : 0,
      rows: new Set(chips.map((c) => Math.round(c.top))).size, selH: Math.round(nav.height),
    };
  }, ROOT);
  const NAMES = {
    0: 'Brass key,Pocket watch,Candle,Red diary,Thimble,Quill,Ring,Bell,Glasses,Coin',
    1: 'Oil bottle,Scissors,Apple,Bay leaf,Pantry key,Spoon,Dinner bell,Teacup,Lost coin,Button',
    9: 'Candle,Cabin key,Stocking,Sleigh bell,Star,Mug,Mitten,Ring,Red apple,Syrup bottle',
  };

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('1up:v1:hidden-object:')).forEach((k) => localStorage.removeItem(k)));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .ho-it`);
  await page.waitForTimeout(80);

  /* ---------- initial state ---------- */
  ok((await page.locator(ROOT).count()) === 1, 'root renders once');
  ok((await page.locator(`${ROOT} [data-scene] option`).count()) === 10, 'scene menu lists ten scenes');
  ok((await page.locator(`${ROOT} .ho-item`).count()) === 10 && (await page.locator(`${ROOT} .ho-it`).count()) === 10, 'ten list entries and ten hidden items render');
  ok((await names()).join(',') === NAMES[0], 'study list shows the ten study items');
  ok((await txt('[data-found]')) === '0/10' && (await txt('[data-best]')) === '–' && /^0:0[01]$/.test(await txt('[data-time]')), 'HUD starts 0/10, no best, timer near zero');
  ok(await page.locator(`${ROOT} [data-load]`).isHidden(), 'loading placeholder hides once the scene is ready');
  ok(await page.evaluate((r) => document.querySelector(r + ' [data-scene]').value, ROOT) === '0', 'study is selected first');
  ok((await page.locator(`${ROOT} img`).count()) === 0 && (await page.locator(`${ROOT} .ho-art svg`).count()) === 1, 'scene art is inline SVG with no raster images');
  ok((await page.locator(`${ROOT} .ho-art svg`).getAttribute('viewBox')) === '0 0 800 450', 'scene uses a fixed 800x450 logical viewBox');
  ok((await txt('[data-status]')).includes('The study'), 'aria-live status introduces the scene');
  let f = await fit();
  ok(f.sw <= f.iw && f.bottom <= 800, `1280x800: no overflow and game above the fold (bottom ${f.bottom})`);
  ok(Math.abs(f.ratio - 16 / 9) < 0.02, `stage reserves a 16:9 box (${f.ratio})`);
  ok(f.rows === 2, `item list lays out in 2 rows on desktop (${f.rows})`);
  await shot('initial');

  /* ---------- miss, find, already found ---------- */
  const s0 = await sceneInfo();
  let empty = null;
  for (let y = 50; y <= 410 && !empty; y += 36) {
    for (let x = 40; x <= 760 && !empty; x += 36) {
      if (s0.items.every((it) => Math.hypot(it.x - x, it.y - y) > 72)) empty = { x, y };
    }
  }
  ok(!!empty, 'an empty patch of the scene exists for a miss test');
  await clickAt(empty.x, empty.y);
  let s = await state();
  ok(s.runs.study.misses === 1 && s.runs.study.found.length === 0 && (await txt('[data-msg]')).includes('Nothing there'), 'clicking empty space counts a miss and says so');
  await clickItem(0);
  s = await state();
  ok(s.runs.study.found.join(',') === '0' && (await txt('[data-found]')) === '1/10', 'clicking the brass key finds it and updates the HUD');
  ok((await page.locator(`${ROOT} .ho-found`).count()) === 1 && (await page.locator(`${ROOT} .ho-it.is-found`).count()) === 1, 'found item is ringed in the scene');
  ok((await page.locator(`${ROOT} .ho-item`).nth(0).getAttribute('class')).includes('is-found') && (await page.locator(`${ROOT} .ho-item`).nth(0).getAttribute('aria-label')) === 'Brass key, found', 'found item is ticked and labelled in the list');
  ok((await txt('[data-msg]')) === 'Found: Brass key. 9 items to go.' && (await txt('[data-status]')) === 'Found: Brass key. 9 items to go.', 'status names the find and the count left');
  const missesBefore = s.runs.study.misses;
  await clickItem(0, 12, 6);
  s = await state();
  ok((await txt('[data-msg]')) === 'Already found: Brass key.' && s.runs.study.found.length === 1 && s.runs.study.misses === missesBefore, 'clicking a found item again is not counted as a miss');

  /* ---------- hint ---------- */
  const tBefore = secs(await txt('[data-time]'));
  await page.click(`${ROOT} [data-hint]`);
  await page.waitForTimeout(80);
  s = await state();
  ok((await txt('[data-msg]')) === 'Hint: the Pocket watch is ringed. 5 seconds added.' && s.runs.study.hints === 1, 'Hint rings the next missing item and reports the penalty');
  ok((await page.locator(`${ROOT} .ho-hint`).count()) === 2, 'hint draws pulsing rings around the item');
  const tAfter = secs(await txt('[data-time]'));
  ok(tAfter - tBefore >= 4, `hint adds a 5 second penalty to the timer (${tBefore}s to ${tAfter}s)`);
  await page.waitForTimeout(3450);
  ok((await page.locator(`${ROOT} .ho-hint`).count()) === 0, 'hint ring clears itself after a few seconds');

  /* ---------- keyboard search ring ---------- */
  const stage = page.locator(`${ROOT} [data-stage]`);
  await stage.focus();
  const itemsNow = (await sceneInfo()).items;
  const target = itemsNow[2]; // candle at (84, 200)
  const kx = Math.round((target.x - 400) / 24), ky = Math.round((target.y - 225) / 24);
  const rx = 400 + kx * 24, ry = 225 + ky * 24;
  ok(Math.hypot(target.x - rx, target.y - ry) <= 34, `lattice ring can land within reach of the candle (${Math.hypot(target.x - rx, target.y - ry).toFixed(1)})`);
  for (let i = 0; i < Math.abs(kx); i++) await page.keyboard.press(kx < 0 ? 'ArrowLeft' : 'ArrowRight');
  for (let i = 0; i < Math.abs(ky); i++) await page.keyboard.press(ky < 0 ? 'ArrowUp' : 'ArrowDown');
  ok((await page.locator(`${ROOT} [data-ret]`).getAttribute('transform')) === `translate(${rx} ${ry})`, `arrow keys move the search ring to (${rx}, ${ry})`);
  ok(await page.evaluate((r) => document.querySelector(r + ' [data-stage]').classList.contains('is-kb'), ROOT), 'keyboard use reveals the search ring');
  ok(await page.evaluate(() => window.scrollY === 0), 'arrow keys in the scene do not scroll the page');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(80);
  s = await state();
  ok(s.runs.study.found.includes(2) && (await txt('[data-found]')) === '2/10', 'Enter searches at the ring and finds the candle');
  // Space on an empty lattice spot counts a miss
  let emptyL = null;
  for (let gy = -7; gy <= 7 && !emptyL; gy++) for (let gx = -15; gx <= 15 && !emptyL; gx++) {
    const px = 400 + gx * 24, py = 225 + gy * 24;
    if (px < 10 || px > 790 || py < 10 || py > 440) continue;
    if (itemsNow.every((it) => Math.hypot(it.x - px, it.y - py) > 64)) emptyL = { gx, gy, px, py };
  }
  const dxL = emptyL.gx - kx, dyL = emptyL.gy - ky;
  for (let i = 0; i < Math.abs(dxL); i++) await page.keyboard.press(dxL < 0 ? 'ArrowLeft' : 'ArrowRight');
  for (let i = 0; i < Math.abs(dyL); i++) await page.keyboard.press(dyL < 0 ? 'ArrowUp' : 'ArrowDown');
  const missBeforeSpace = (await state()).runs.study.misses;
  await page.keyboard.press(' ');
  await page.waitForTimeout(70);
  ok((await state()).runs.study.misses === missBeforeSpace + 1 && (await txt('[data-msg]')) === 'Nothing there. Keep looking.', 'Space searches at the ring and counts a miss on empty space');

  /* ---------- finish the study by pointer ---------- */
  for (const idx of [1, 3, 4, 5, 6, 7, 8]) {
    await clickItem(idx);
    ok((await state()).runs.study.found.includes(idx), `scene click finds item ${idx + 1}`);
  }
  await clickItem(9);
  await page.waitForSelector(`${ROOT} .result`);
  await page.waitForTimeout(160);
  s = await state();
  ok(s.runs.study.done === true && s.runs.study.found.length === 10 && (await txt('[data-found]')) === '10/10', 'tenth find completes the scene');
  ok((await txt('.result__title')) === 'All 10 items found.' && (await txt('.result__kicker')) === 'Scene cleared', 'result overlay announces the cleared scene');
  ok((await txt('.result__text')).includes('New best time for this scene'), `result text reports a new scene best (${await txt('.result__text')})`);
  const rstats = await page.locator('.result__stat').evaluateAll((els) => els.map((e) => [e.querySelector('dt').textContent, e.querySelector('dd').textContent]));
  ok(rstats.length === 4 && rstats[0][0] === 'Time' && rstats[1][0] === 'Best · The study' && rstats[2][0] === 'Hints' && rstats[2][1] === '1' && rstats[3][0] === 'Misses' && rstats[3][1] === '2', `result stats list time, best, hints and misses (${JSON.stringify(rstats)})`);
  let bm = await bestMap();
  const studyBest = bm.study;
  ok(typeof studyBest === 'number' && studyBest > 0 && (await txt('[data-best]')) !== '–', `best time for the study is saved (${studyBest}s)`);
  ok(await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('btn--primary')), 'result overlay focuses its primary action');
  await shot('result');

  /* ---------- next scene ---------- */
  await page.click('.result .btn--primary');
  await page.waitForTimeout(200);
  s = await state();
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && s.cur === 1 && (await page.locator(`${ROOT} [data-scene]`).inputValue()) === '1', 'Next scene opens the kitchen');
  ok((await names()).join(',') === NAMES[1] && (await txt('[data-found]')) === '0/10' && (await txt('[data-best]')) === '–', 'kitchen list, HUD and best reset for the new scene');
  ok(await page.evaluate((r) => document.activeElement === document.querySelector(r + ' [data-stage]'), ROOT), 'focus moves to the new scene for keyboard play');
  ok(s.runs.study.done === true, 'cleared study stays marked done in saved state');

  /* ---------- scene picker ---------- */
  await syncSelect(9);
  ok((await names()).join(',') === NAMES[9] && (await txt('[data-msg]')).includes('The winter cabin'), 'scene menu opens the winter cabin with its own ten items');
  await page.click(`${ROOT} [data-prev]`);
  await page.waitForTimeout(130);
  ok((await page.locator(`${ROOT} [data-scene]`).inputValue()) === '8', 'previous arrow steps back one scene');
  await page.click(`${ROOT} [data-next]`);
  await page.waitForTimeout(130);
  ok((await page.locator(`${ROOT} [data-scene]`).inputValue()) === '9', 'next arrow steps forward one scene');
  await page.click(`${ROOT} [data-next]`);
  await page.waitForTimeout(130);
  ok((await page.locator(`${ROOT} [data-scene]`).inputValue()) === '0' && (await txt('[data-found]')) === '10/10' && (await txt('[data-msg]')).includes('already cleared'), 'next arrow wraps to the first scene and keeps its cleared state');
  await syncSelect(1);

  /* ---------- mobile 390x844, tap tolerance, dark mode ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(260);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(80);
  f = await fit();
  ok(f.sw <= f.iw, `390x844: no horizontal overflow (${f.sw - f.iw})`);
  ok(f.bottom <= f.vh, `390x844: whole game above the fold (bottom ${f.bottom} / ${f.vh})`);
  ok(f.stageW >= 300 && f.stageH >= 170, `scene fills the mobile panel (${f.stageW}x${f.stageH})`);
  ok(f.minChip >= 30 && f.selH >= 40, `list chips and scene menu stay tappable (${f.minChip}px, ${f.selH}px)`);
  await shot('mobile');
  await clickItem(2, 15, 4);
  s = await state();
  ok(s.runs.kitchen.found.join(',') === '2' && (await txt('[data-found]')) === '1/10', 'near-edge tap on the apple still counts as a find');
  await clickItem(1);
  ok((await state()).runs.kitchen.found.length === 2 && (await page.locator(`${ROOT} .ho-found`).count()) === 2, 'second mobile find is ringed');
  await page.waitForTimeout(1150);
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(280);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  f = await fit();
  ok(f.bottom <= f.vh && f.sw <= f.iw, `mobile layout still fits in dark mode (bottom ${f.bottom})`);
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);

  /* ---------- reload persistence, restart ---------- */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .ho-it`);
  await top();
  await page.waitForTimeout(100);
  s = await state();
  ok(s.cur === 1 && s.runs.kitchen.found.length === 2 && (await page.locator(`${ROOT} [data-scene]`).inputValue()) === '1', 'reload restores scene and found items');
  ok((await txt('[data-found]')) === '2/10' && (await page.locator(`${ROOT} .ho-found`).count()) === 2 && (await page.locator(`${ROOT} .ho-item.is-found`).count()) === 2, 'reload repaints found rings and ticks');
  ok(secs(await txt('[data-time]')) >= 1, `timer resumes from saved elapsed time after reload (${await txt('[data-time]')})`);
  bm = await bestMap();
  ok(bm.study === studyBest, 'study best time survives reload');
  await clickItem(5);
  ok((await state()).runs.kitchen.found.includes(5), 'pointer finds still work after reload');
  await page.click(`${ROOT} [data-new]`);
  await page.waitForTimeout(120);
  s = await state();
  ok((await txt('[data-found]')) === '0/10' && s.runs.kitchen.found.length === 0 && s.runs.kitchen.misses === 0 && s.runs.kitchen.hints === 0 && (await page.locator(`${ROOT} .ho-found`).count()) === 0, 'Restart clears the current scene');
  ok(secs(await txt('[data-time]')) <= 1 && (await bestMap()).study === studyBest, 'Restart resets the scene timer and keeps best times');

  /* ---------- every scene is solvable by clicks; stacking + all-clear ---------- */
  let allGood = true, lastTitle = '';
  for (let idx = 0; idx < 10; idx++) {
    await syncSelect(idx);
    const st = await state();
    const sid = await page.evaluate((r) => ['study', 'kitchen', 'shed', 'attic', 'seaside', 'workshop', 'music', 'greenhouse', 'library', 'cabin'][Number(document.querySelector(r + ' [data-scene]').value)], ROOT);
    if (st.runs[sid] && st.runs[sid].done) continue;
    for (let i = 0; i < 10; i++) {
      await clickItem(i, (i % 3 - 1) * 9, (i % 2 ? 8 : -8));
      if (!(await state()).runs[sid].found.includes(i)) { allGood = false; ok(false, `scene ${sid} item ${i} was not found by clicking its position`); break; }
    }
    try { await page.waitForSelector(`${ROOT} .result`, { timeout: 3000 }); } catch (e) { allGood = false; ok(false, `scene ${sid} did not show a result overlay`); break; }
    lastTitle = await txt('.result__title');
    if (idx < 9) {
      await page.click('.result .btn--primary'); // Next scene
      await page.waitForTimeout(180);
    }
  }
  ok(allGood, 'every scene can be cleared by clicking all ten hidden items');
  s = await state();
  bm = await bestMap();
  const doneCount = Object.keys(s.runs).filter((k) => s.runs[k].done).length;
  ok(doneCount === 10 && Object.keys(bm).length === 10, `all ten scenes are cleared and every scene has a best time (${doneCount} scenes, ${Object.keys(bm).length} bests)`);
  ok(lastTitle === 'Every scene cleared.', `final scene shows the all-clear title (${lastTitle})`);
  await shot('all-clear');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(200);
  s = await state();
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && s.cur === 0 && s.runs.study.done === false && s.runs.study.found.length === 0 && (await txt('[data-found]')) === '0/10', 'Play again after the full run restarts the first scene fresh');
  ok(Object.keys(await bestMap()).length === 10, 'best times for all scenes survive the replay');

  /* ---------- corrupt saved state falls back to a fresh scene ---------- */
  await page.evaluate(() => sessionStorage.setItem('ho-corrupt-next', '1'));
  await page.addInitScript(() => {
    if (sessionStorage.getItem('ho-corrupt-next') !== '1') return;
    sessionStorage.removeItem('ho-corrupt-next');
    localStorage.setItem('1up:v1:hidden-object:state', JSON.stringify({ v: 1, cur: 77, runs: { nope: { found: [1, 2], done: true } } }));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .ho-it`);
  s = await state();
  bm = await bestMap();
  ok((await page.locator(`${ROOT} [data-scene]`).inputValue()) === '0' && !s.runs.nope && (await txt('[data-found]')) === '0/10' && Object.keys(bm).length === 10, 'corrupt saved state falls back to a fresh study while keeping best times');
  ok((await page.locator(`${ROOT} img`).count()) === 0, 'still no raster images after recovery');
}
