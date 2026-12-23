// Room Escape — per-game test module (WIP harness + `npm run test`).
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="room-escape"]';
  const txt = async (s) => ((await page.locator(s).first().textContent()) || '').trim();
  const get = (k) => page.evaluate((k) => JSON.parse(localStorage.getItem('1up:v1:room-escape:' + k) || 'null'), k);
  const state = () => get('state');
  const hot = (id) => `${ROOT} .re-hot[data-hot="${id}"]`;
  const clickHot = async (id) => { await page.click(hot(id)); await page.waitForTimeout(70); };
  const clickItem = async (id) => { await page.click(`${ROOT} .re-item[data-item="${id}"]`); await page.waitForTimeout(50); };
  const view = () => page.evaluate((r) => {
    const g = document.querySelector(r).getBoundingClientRect();
    const hs = [...document.querySelectorAll(r + ' .re-hot')].map((e) => e.getBoundingClientRect());
    return {
      bottom: Math.round(g.bottom + window.scrollY), sw: document.documentElement.scrollWidth, iw: innerWidth, vh: innerHeight,
      hot: hs.length, minHot: hs.length ? Math.round(Math.min(...hs.map((b) => Math.min(b.width, b.height)))) : 0,
      panelRight: Math.round(document.querySelector('.game__panel').getBoundingClientRect().right),
    };
  }, ROOT);
  const lockOpen = () => page.locator(`${ROOT} [data-lock]`).isVisible();

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('1up:v1:room-escape:')).forEach((k) => localStorage.removeItem(k)));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(ROOT);

  /* ---------- initial state ---------- */
  ok((await page.locator(ROOT).count()) === 1, 'root renders once');
  ok((await txt('[data-room]')) === '1/3' && (await txt('[data-best]')) === '–' && /^0:0[01]$/.test(await txt('[data-time]')), 'HUD starts at room 1/3, no best, timer near zero');
  ok((await page.locator(`${ROOT} .re-hot`).count()) === 4 && (await page.locator(hot('painting')).count()) === 1, 'study shows four hotspots');
  ok((await page.locator(`${ROOT} .re-tab`).count()) === 3 && (await page.locator(`${ROOT} .re-tab:disabled`).count()) === 2, 'three room tabs, two locked');
  ok((await page.locator(`${ROOT} .re-item`).count()) === 0 && (await txt('[data-inv]')).includes('bag is empty'), 'bag starts empty');
  ok((await page.locator(`${ROOT} [data-notes] li`).count()) === 1 && (await txt('[data-notes]')).includes('written here'), 'notes start empty');
  let v = await view();
  ok(v.sw <= v.iw && v.bottom <= 800, `1280x800: no overflow and game above the fold (bottom ${v.bottom})`);
  ok(v.minHot >= 44, `hotspots are at least 44px on desktop (${v.minHot}px)`);
  await shot('initial');

  /* ---------- study: clue, locked drawer, key ---------- */
  await clickHot('painting');
  ok((await txt('[data-notes]')).includes('4 9 2') && (await state()).flags.painting === true, 'painting reveals the three digit door code in notes');
  ok((await txt('[data-status]')).includes('4 9 2'), 'aria-live status announces the clue');
  await clickHot('drawer');
  ok(!(await state()).flags.drawer && (await txt('[data-msg]')).includes('locked'), 'drawer refuses to open without the key');
  await clickHot('rug');
  ok((await page.locator(`${ROOT} .re-item[data-item="smallkey"]`).count()) === 1 && (await state()).inv.includes('smallkey'), 'rug gives the small key');
  ok((await txt('[data-msg]')).includes('small brass key'), 'message names the found item');
  await clickItem('smallkey');
  ok((await page.locator(`${ROOT} .re-item[data-item="smallkey"]`).getAttribute('aria-pressed')) === 'true', 'clicking a bag item selects it');
  ok((await page.locator(`${ROOT} .re-hot.is-near`).count()) === 1, 'matching hotspot highlights while the item is selected');
  await clickHot('drawer');
  let s = await state();
  ok(s.flags.drawer && s.inv.includes('silverkey') && s.inv.includes('smallkey') && s.notes.includes('n73'), 'small key opens the drawer: silver key and second note');
  ok((await txt('[data-notes]')).includes('begins 7 3'), 'drawer note joins the notes strip');
  ok((await page.locator(`${ROOT} .re-item[aria-pressed="true"]`).count()) === 0, 'selection clears after using the item');
  ok((await page.locator(hot('painting')).getAttribute('aria-label')).includes('done'), 'visited hotspot is marked done for assistive tech');

  /* ---------- study door keypad ---------- */
  await clickHot('door1');
  ok(await lockOpen(), 'door opens the keypad overlay');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-lock-in')), 'keypad input takes focus');
  await page.fill(`${ROOT} [data-lock-in]`, '111');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(70);
  ok((await txt('[data-lock-err]')).includes('did not work') && (await txt('[data-room]')) === '1/3' && (await state()).flags.door1 !== true, 'wrong code is rejected and stays in the study');
  await page.fill(`${ROOT} [data-lock-in]`, '');
  await page.type(`${ROOT} [data-lock-in]`, '4a9b2c');
  ok((await page.inputValue(`${ROOT} [data-lock-in]`)) === '492', `keypad strips non-digits (${await page.inputValue(`${ROOT} [data-lock-in]`)})`);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  s = await state();
  ok(s.room === 1 && s.unlocked === 2 && s.flags.door1 === true, 'code 492 unlocks the study door and enters the kitchen');
  ok((await txt('[data-room]')) === '2/3' && (await page.locator(`${ROOT} .re-hot[data-hot="clock"]`).count()) === 1, 'kitchen scene and HUD room 2/3 render');
  ok((await page.locator(`${ROOT} .re-tab`).nth(1).getAttribute('aria-pressed')) === 'true' && (await page.locator(`${ROOT} .re-tab`).nth(2).isDisabled()), 'kitchen tab is active and the cellar is still locked');
  ok(!(await lockOpen()), 'keypad closes after a correct code');

  /* ---------- hint, reload persistence, room tabs ---------- */
  await page.click(`${ROOT} [data-hint]`);
  await page.waitForTimeout(50);
  ok((await txt('[data-msg]')).startsWith('Hint:') && (await state()).hints === 1, 'Hint gives a contextual nudge and counts it');
  await page.waitForTimeout(1150);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(ROOT);
  s = await state();
  ok(s.room === 1 && s.inv.includes('smallkey') && s.inv.includes('silverkey') && s.notes.includes('n492'), 'reload restores room, bag and notes');
  ok((await txt('[data-room]')) === '2/3' && (await txt('[data-notes]')).includes('begins 7 3'), 'reload repaints HUD and notes');
  ok((await txt('[data-time]')) !== '0:00', `timer resumes from saved elapsed time after reload (${await txt('[data-time]')})`);
  await page.click(`${ROOT} .re-tab[data-tab="0"]`);
  await page.waitForTimeout(80);
  ok((await txt('[data-room]')) === '1/3' && (await page.locator(hot('drawer')).getAttribute('class')).includes('is-done'), 'study tab walks back and keeps hotspot done state');
  await page.click(`${ROOT} .re-tab[data-tab="1"]`);
  await page.waitForTimeout(80);

  /* ---------- kitchen ---------- */
  await clickItem('smallkey');
  await clickHot('clock');
  ok((await txt('[data-msg]')).includes('does not fit') && (await state()).flags.clock !== true, 'wrong item is refused with spoken feedback');
  await clickItem('smallkey');
  ok((await page.locator(`${ROOT} .re-item[aria-pressed="true"]`).count()) === 0, 'clicking a selected item puts it away');
  await clickHot('clock');
  ok((await state()).notes.includes('n715') && (await txt('[data-msg]')).includes('7:15'), 'clock gives the 7:15 clue');
  await clickHot('fridge');
  ok((await state()).notes.includes('n08') && (await txt('[data-notes]')).includes('ends 0 8'), 'fridge gives the second half of the vault code');
  await clickHot('cupboard');
  ok(!(await state()).flags.cupboard && (await txt('[data-msg]')).includes('silver'), 'cupboard needs the silver key');
  await clickItem('silverkey');
  await clickHot('cupboard');
  ok((await state()).inv.includes('cellarkey') && (await state()).flags.cupboard, 'silver key opens the cupboard for the cellar key');
  await clickHot('hatch');
  await page.fill(`${ROOT} [data-lock-in]`, '715');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  s = await state();
  ok(s.room === 2 && s.unlocked === 3 && (await txt('[data-room]')) === '3/3', 'trapdoor code 715 opens the cellar');
  ok((await page.locator(`${ROOT} .re-tab:disabled`).count()) === 0, 'all three room tabs are available');
  await page.click(`${ROOT} .re-tab[data-tab="0"]`);
  await page.waitForTimeout(80);
  ok((await txt('[data-room]')) === '1/3', 'can revisit the study from the cellar route');
  await page.click(`${ROOT} .re-tab[data-tab="2"]`);
  await page.waitForTimeout(80);
  ok((await page.locator(hot('vault')).count()) === 1, 'cellar tab returns to the vault scene');

  /* ---------- cellar and vault ---------- */
  await clickHot('vault');
  ok(!(await lockOpen()) && (await txt('[data-msg]')).includes('dead'), 'vault keypad is dead before the power is on');
  await clickHot('bench');
  ok(!(await state()).flags.bench && (await txt('[data-msg]')).includes('Select the cellar key'), 'workbench asks for the cellar key to be selected');
  await clickItem('cellarkey');
  await clickHot('bench');
  ok((await state()).inv.includes('fuse') && (await state()).flags.bench, 'cellar key opens the workbench for the fuse');
  await clickItem('fuse');
  await clickHot('fusebox');
  s = await state();
  ok(s.flags.power === true && !s.inv.includes('fuse'), 'fuse is consumed fitting the fuse box and the power comes on');
  await clickHot('vault');
  ok(await lockOpen(), 'powered vault opens the four digit keypad');
  await page.fill(`${ROOT} [data-lock-in]`, '7307');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(70);
  ok(!(await state()).flags.vault && (await txt('[data-lock-err]')).includes('did not work'), 'wrong vault code is rejected');
  await page.fill(`${ROOT} [data-lock-in]`, '7308');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${ROOT} .result`);
  await page.waitForTimeout(150);
  ok((await txt('.result__title')) === 'You escaped.' && (await txt('.result__kicker')) === 'All three rooms cleared', 'correct vault code shows the escape overlay');
  ok((await page.locator('.result__stat').count()) === 3, 'overlay lists time, best and hints');
  s = await state();
  const best = await get('best');
  ok(s.done === true && typeof best === 'number' && best >= 0, `win saves finished state and best time (${best}s)`);
  ok((await txt('[data-best]')) !== '–', 'HUD best time appears after escaping');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('btn--primary')), 'overlay focuses its primary action');
  await shot('result');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(140);
  s = await state();
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && s.done === false && s.room === 0 && s.inv.length === 0 && Object.keys(s.flags).length === 0 && s.notes.length === 0, 'Play again resets rooms, bag, flags and notes');
  ok((await get('best')) === best && (await txt('[data-best]')) !== '–', 'best time survives a restart');
  ok((await txt('[data-time]')) === '0:00' || (await txt('[data-time]')) === '0:01', 'run timer restarts from zero');

  /* ---------- keyboard run-through ---------- */
  await page.locator(hot('painting')).focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(60);
  ok((await txt('[data-notes]')).includes('4 9 2'), 'keyboard Enter on a hotspot inspects the painting');
  await page.locator(hot('rug')).focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(60);
  ok((await state()).inv.includes('smallkey'), 'keyboard Enter collects the small key');
  await page.locator(`${ROOT} .re-item[data-item="smallkey"]`).focus();
  await page.keyboard.press(' ');
  await page.waitForTimeout(40);
  await page.locator(hot('drawer')).focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(60);
  ok((await state()).flags.drawer === true, 'keyboard selects and uses the key on the drawer');
  await page.locator(hot('door1')).focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(60);
  ok(await lockOpen(), 'keyboard opens the door keypad');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(50);
  ok(!(await lockOpen()) && (await txt('[data-msg]')).includes('leave the keypad'), 'Escape closes the keypad');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(60);
  await page.keyboard.type('492');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(90);
  ok((await txt('[data-room]')) === '2/3', 'keyboard typing 492 unlocks the study door');

  /* ---------- mobile 390x844 ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(60);
  v = await view();
  ok(v.sw <= v.iw, `390x844: no horizontal overflow (${v.sw - v.iw})`);
  ok(v.bottom <= v.vh, `390x844: whole game above the fold (bottom ${v.bottom} / ${v.vh})`);
  ok(v.minHot >= 44, `hotspots keep 44px touch targets on mobile (${v.minHot}px)`);
  const invH = await page.evaluate((r) => Math.round(document.querySelector(r + ' .re-item').getBoundingClientRect().height), ROOT);
  ok(invH >= 38, `bag item is tappable on mobile (${invH}px)`);
  await shot('mobile');

  /* taps on mobile: keypad + item + hotspot */
  await clickItem('smallkey');
  await clickHot('clock');
  ok((await txt('[data-msg]')).includes('does not fit'), 'touch tap on a wrong hotspot is refused');
  await clickItem('smallkey');
  await clickHot('clock');
  ok((await page.locator(hot('clock')).getAttribute('class')).includes('is-done'), 'touch tap inspects the clock');
  v = await view();
  ok(v.bottom <= v.vh && v.sw <= v.iw, 'layout stays inside the fold after new notes appear');

  /* ---------- dark mode ---------- */
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(260);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);

  /* ---------- corrupt saved state falls back ---------- */
  await page.evaluate(() => sessionStorage.setItem('re-corrupt-next', '1'));
  await page.addInitScript(() => {
    if (sessionStorage.getItem('re-corrupt-next') !== '1') return;
    sessionStorage.removeItem('re-corrupt-next');
    localStorage.setItem('1up:v1:room-escape:state', JSON.stringify({ room: 9, unlocked: 'x', inv: 'nope' }));
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(ROOT);
  s = await state();
  ok(s.room === 0 && s.unlocked === 1 && Array.isArray(s.inv) && s.inv.length === 0 && (await txt('[data-room]')) === '1/3', 'corrupt saved state falls back to a fresh study');
  ok((await get('best')) === best, 'best time is kept when state resets');
}
