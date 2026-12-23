// Hangman — per-game test module (WIP harness + `npm run test`).
const COUNTRIES = ['PORTUGAL', 'ARGENTINA', 'AUSTRALIA', 'MOROCCO', 'NORWAY', 'VIETNAM', 'MEXICO', 'ICELAND', 'KENYA', 'CANADA', 'BRAZIL', 'EGYPT', 'POLAND', 'SWEDEN', 'JAPAN', 'GREECE'];
const SCIENCE = ['GRAVITY', 'OXYGEN', 'VOLCANO', 'ELECTRON', 'MAGNET', 'MERCURY', 'PHOTOSYNTHESIS', 'LABORATORY', 'SKELETON', 'TELESCOPE', 'BACTERIA', 'ENERGY', 'CRYSTAL', 'ORBIT', 'FOSSIL', 'HYDROGEN'];
const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export default async function ({ page, ok, shot }) {
  const get = (k) => page.evaluate((k) => JSON.parse(localStorage.getItem('1up:v1:hangman:' + k) || 'null'), k);
  const state = () => get('state');
  const best = async () => (await get('best')) || 0;
  const text = async (sel) => (await page.locator(sel).textContent()).trim();
  const lives = () => text('[data-lives]');
  const stage = () => page.locator('[data-gallows]').getAttribute('data-stage');
  const cells = () => page.locator('[data-word] .hng-cell').allTextContents();
  const key = (ch) => page.evaluate((ch) => {
    const b = document.querySelector('[data-game="hangman"] [data-kb] [data-letter="' + ch + '"]');
    return { ok: b.classList.contains('is-ok'), wrong: b.classList.contains('is-wrong'), disabled: b.disabled, label: b.getAttribute('aria-label') };
  }, ch);
  const strokesOn = () => page.locator('[data-gallows] [data-stroke].is-on').count();
  const overlayTitle = async () => (await page.locator('.result__title').count()) ? (await text('.result__title')) : '';
  async function craft(saved, bestVal) {
    await page.evaluate(({ saved, bestVal }) => {
      localStorage.setItem('1up:v1:hangman:state', JSON.stringify(saved));
      if (bestVal !== undefined) localStorage.setItem('1up:v1:hangman:best', JSON.stringify(bestVal));
    }, { saved, bestVal });
    await page.reload({ waitUntil: 'networkidle' });
  }

  /* ---------- initial state ---------- */
  await page.evaluate(() => {
    Object.keys(localStorage).filter((k) => k.startsWith('1up:v1:hangman:')).forEach((k) => localStorage.removeItem(k));
  });
  await page.reload({ waitUntil: 'networkidle' });
  ok((await page.locator('[data-game="hangman"]').count()) === 1, 'root element renders');
  const packNames = (await page.locator('[data-packs] .hng-pack').allTextContents()).map((s) => s.trim());
  ok(packNames.join('|') === 'Animals|Countries|Food & Drink|Science|Sports', `five word packs in order (${packNames.join(', ')})`);
  ok((await page.locator('[data-packs] .hng-pack.is-on').textContent()).trim() === 'Animals', 'Animals pack active by default');
  ok((await page.locator('[data-packs] .hng-pack').first().getAttribute('aria-pressed')) === 'true', 'active pack exposes aria-pressed');
  ok((await page.locator('[data-kb] .hng-key').count()) === 26, 'on-screen keyboard has 26 letters');
  ok((await strokesOn()) === 0 && (await stage()) === '0', 'no gallows strokes drawn at start');
  ok((await lives()) === '5', 'five lives shown at start');

  let s = await state();
  ok(s && /^[A-Z]+$/.test(s.word) && s.word.length >= 3, `initial word is A–Z only (${s && s.word && s.word.length} letters)`);
  const word1 = s.word;
  ok((await cells()).length === word1.length, 'blanks match the word length');
  ok((await cells()).every((c) => c === ''), 'all blanks start empty');
  const clue1 = await text('[data-clue]');
  ok(clue1.length > 8, `clue is shown (${clue1.slice(0, 32)}…)`);
  ok((await text('[data-score]')) === '0' && (await text('[data-streak]')) === '0' && (await best()) === 0, 'score, streak and best start at 0');
  await shot('initial');

  /* ---------- correct guesses: physical keyboard + on-screen keys ---------- */
  const distinct = [...new Set(word1.split(''))];
  const hitLetter = distinct[0];
  await page.keyboard.press(hitLetter.toLowerCase());
  await page.waitForTimeout(80);
  let shown = await cells();
  ok(shown.filter((c) => c === hitLetter).length === word1.split('').filter((c) => c === hitLetter).length, `correct letter ${hitLetter} fills every matching blank`);
  let ks = await key(hitLetter);
  ok(ks.ok && ks.disabled && ks.wrong === false && ks.label === hitLetter + ', correct', `guessed key ${hitLetter} is disabled and marked correct with a symbol`);
  ok(!(await page.evaluate(() => document.querySelector('[data-gallows] [data-stroke="1"]').classList.contains('is-on'))), 'no stroke is drawn for a correct letter');

  const guessedBefore = (await state()).guessed.length;
  await page.keyboard.press(hitLetter.toLowerCase());
  await page.waitForTimeout(60);
  ok((await state()).guessed.length === guessedBefore, 'guessing the same letter again is ignored');

  if (distinct.length > 1) {
    await page.keyboard.press(distinct[1].toLowerCase());
    await page.waitForTimeout(60);
    ok((await cells()).includes(distinct[1]), `second correct letter ${distinct[1]} fills its blanks`);
  }

  /* ---------- one extra on-screen click: craft a clean round to test the pointer keys ---------- */
  await craft({ pack: 'animals', word: 'ELEPHANT', guessed: [], idle: false, score: 0, streak: 0 }, 0);
  ok((await cells()).length === 8 && (await cells()).every((c) => c === ''), 'crafted round ELEPHANT restores 8 empty blanks');
  const wrong1 = 'Q';
  await page.click(`[data-kb] [data-letter="${wrong1}"]`);
  await page.waitForTimeout(80);
  ks = await key(wrong1);
  ok(ks.wrong && ks.disabled && ks.label === wrong1 + ', wrong', 'on-screen click registers a wrong letter with symbol + disabled state');
  ok((await lives()) === '4' && (await stage()) === '1' && (await strokesOn()) === 1, 'first wrong letter costs one life and draws one stroke');
  ok((await cells()).every((c) => c === ''), 'wrong letter leaves the blanks untouched');
  const statusWrong = await text('[data-status]');
  ok(/Wrong\. Q is not in the word\. 4 lives left\./.test(statusWrong), `aria-live announces the wrong guess (${statusWrong})`);

  await page.keyboard.press('e');
  await page.click(`[data-kb] [data-letter="L"]`);
  await page.waitForTimeout(60);
  shown = await cells();
  ok(shown[0] === 'E' && shown[1] === 'L' && shown[2] === 'E' && shown[3] === '' && shown[7] === '' && shown.filter((c) => c === 'L').length === 1, `E and L reveal the right blanks (${shown.map((c) => c || '_').join(' ')})`);
  await page.click(`[data-kb] [data-letter="Z"]`);
  await page.waitForTimeout(60);
  ok((await lives()) === '3' && (await stage()) === '2', 'two wrong letters leave 3 lives and 2 strokes');
  ok((await state()).score === 0 && (await state()).streak === 0, 'score unchanged while unsolved');
  await shot('mid');

  /* ---------- loss at the sixth wrong letter ---------- */
  await page.keyboard.press('x');
  await page.keyboard.press('j');
  await page.waitForTimeout(60);
  ok((await lives()) === '1' && (await stage()) === '4' && (await page.locator('.result').count()) === 0, 'four wrong letters: 1 life left, no overlay yet');
  await page.keyboard.press('k');
  await page.waitForTimeout(60);
  ok((await lives()) === 'Last' && (await stage()) === '5' && (await page.locator('.result').count()) === 0, 'fifth wrong letter is allowed: last chance, still playing');
  ok((await strokesOn()) === 5 && !(await page.locator('[data-gallows]').getAttribute('class') || '').includes('is-full'), 'stage 5 shows five strokes without the full face');
  await page.keyboard.press('v');
  await page.waitForTimeout(140);
  ok((await stage()) === '6' && (await strokesOn()) === 6, 'sixth wrong letter completes all six stages');
  ok((await page.locator('[data-gallows]').getAttribute('class')).includes('is-full'), 'full drawing gets is-full (face visible)');
  ok((await lives()) === '0' && (await page.locator('[data-game="hangman"]').getAttribute('data-state')) === 'lost', 'game state is lost with 0 lives');
  ok((await overlayTitle()) === 'The word was ELEPHANT.', `loss overlay shows the word (${await overlayTitle()})`);
  let rtext = await text('.result__text');
  ok(rtext.includes('Largest land animal, known for its trunk'), `loss overlay repeats the clue (${rtext})`);
  ok(rtext.includes('sixth wrong letter') || rtext.includes('sixth wrong letter finished'), 'loss overlay explains the sixth wrong letter');
  ok((await cells()).join('') === 'ELEPHANT', 'loss reveals the whole word');
  ok((await cells()).filter((c) => ['H', 'P', 'N', 'T'].includes(c)).length >= 1, 'un-guessed letters are revealed on loss');
  ok((await page.locator('.result .result__stat').allTextContents()).some((t) => t.includes('Best streak')), 'loss overlay lists best streak');
  const lostState = await state();
  ok(lostState.streak === 0 && lostState.word === null && lostState.score === 0, 'loss resets streak and saves state');
  await shot('loss');

  const lostGuessed = lostState.guessed.length;
  await page.keyboard.press('a');
  await page.waitForTimeout(60);
  ok((await state()).guessed.length === lostGuessed && (await page.locator('.result').count()) === 1, 'keyboard letters are ignored while the overlay is open');

  /* ---------- overlay actions: change pack → idle → pick a pack ---------- */
  await page.click('.result .btn--secondary');
  await page.waitForTimeout(100);
  ok((await page.locator('.result').count()) === 0 && (await page.locator('[data-game="hangman"]').getAttribute('data-state')) === 'idle', 'Change pack closes the overlay into an idle state');
  ok(await page.locator('[data-new-word]').isDisabled(), 'New word is disabled while idle');
  const focusedPack = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-pack'));
  ok(focusedPack === 'animals', 'Change pack moves focus to the active pack chip');
  await page.click('[data-packs] [data-pack="countries"]');
  await page.waitForTimeout(100);
  s = await state();
  ok(s.pack === 'countries' && COUNTRIES.includes(s.word), `Countries chip starts a word from the Countries pack (${s.word})`);
  ok((await lives()) === '5' && (await stage()) === '0' && (await cells()).every((c) => c === ''), 'new pack starts fresh with 5 lives and empty blanks');
  ok(!(await page.locator('[data-new-word]').isDisabled()), 'New word is enabled once a word is in play');
  ok((await page.locator('[data-packs] [data-pack="countries"]').getAttribute('aria-pressed')) === 'true', 'Countries chip is now the pressed one');

  /* ---------- win flow with crafted state: scoring + streak/best ---------- */
  await craft({ pack: 'countries', word: 'KENYA', guessed: ['K', 'E', 'N', 'Y'], idle: false, score: 100, streak: 2 }, 2);
  ok((await cells()).join('') === 'KENY', 'reload restores partial KENYA blanks from saved state');
  ok((await lives()) === '5' && (await stage()) === '0', 'restored round keeps correct lives/stage');
  ok(await page.evaluate(() => { const b = document.querySelector('[data-kb] [data-letter="K"]'); return b.disabled && b.classList.contains('is-ok'); }), 'restored round re-marks correct keys');
  await page.keyboard.press('a');
  await page.waitForTimeout(140);
  ok((await overlayTitle()) === 'You got KENYA.', `win overlay names the word (${await overlayTitle()})`);
  rtext = await text('.result__text');
  ok(rtext.includes('East African country famous for safaris'), 'win overlay repeats the clue');
  s = await state();
  ok(s.score === 120, `clean solve scores 20 points (score ${s.score})`);
  ok(s.streak === 3 && (await best()) === 3, 'streak and best streak advance to 3 and are saved');
  const statTexts = (await page.locator('.result .result__stat').allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim());
  ok(statTexts.some((t) => t.includes('+20')) && statTexts.some((t) => t.includes('120')) && statTexts.some((t) => t.includes('Best streak')), `win overlay lists points, score and best streak (${statTexts.join(' / ')})`);
  ok((await lives()) === '5' && (await strokesOn()) === 0, 'win keeps the clean gallows');
  await shot('win');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(120);
  s = await state();
  ok((await page.locator('.result').count()) === 0 && s.pack === 'countries' && s.word && s.word !== 'KENYA' && COUNTRIES.includes(s.word), `Next word starts a different Countries word (${s.word})`);
  ok(s.score === 120 && s.streak === 3 && (await lives()) === '5', 'score and streak carry into the next word');
  ok((await cells()).every((c) => c === ''), 'next word blanks are empty');
  const focusAfter = await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-stage'));
  ok(focusAfter, 'focus moves to the stage after Next word');

  /* ---------- New word during a round resets the streak ---------- */
  const beforeNew = await state();
  await page.click('[data-new-word]');
  await page.waitForTimeout(100);
  s = await state();
  ok(s.word !== beforeNew.word && COUNTRIES.includes(s.word), 'New word swaps in a different word from the same pack');
  ok(s.streak === 0 && s.score === 120 && (await best()) === 3, 'skipping with New word resets the streak, keeps score and best');

  /* ---------- scoring with wrong letters + persisted wrong guesses ---------- */
  await craft({ pack: 'animals', word: 'ZEBRA', guessed: ['Z', 'E', 'Q', 'X', 'B', 'V'], idle: false, score: 120, streak: 0 }, 3);
  ok((await cells()).join('') === 'ZEB', 'crafted ZEBRA round restores revealed letters');
  ok((await lives()) === '2' && (await stage()) === '3', 'restored wrong guesses count toward lives (2 left) and strokes (3)');
  ok((await key('Q')).wrong && (await key('Z')).ok, 'restored keys keep correct/wrong marks');
  await page.keyboard.press('r');
  await page.waitForTimeout(60);
  ok((await page.locator('.result').count()) === 0 && (await cells()).join('') === 'ZEBR', 'one letter short: R fills in without winning yet');
  await page.keyboard.press('a');
  await page.waitForTimeout(140);
  s = await state();
  ok((await overlayTitle()) === 'You got ZEBRA.', 'ZEBRA solved after two more letters');
  ok(s.score === 134, `solve with 3 wrong letters scores 14 points (score ${s.score})`);
  ok(s.streak === 1 && (await best()) === 3, 'streak restarts at 1, best stays 3');
  ok((await page.locator('.result .result__stat').allTextContents()).some((t) => t.includes('+14')), 'overlay shows +14 points');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(120);

  /* ---------- reload keeps a round in progress ---------- */
  s = await state();
  const keepWord = s.word;
  const liveLetter = keepWord[0];
  const wrongLetter = ALPHA.find((c) => !keepWord.includes(c));
  await page.keyboard.press(liveLetter.toLowerCase());
  await page.keyboard.press(wrongLetter.toLowerCase());
  await page.waitForTimeout(80);
  const beforeReload = await state();
  await page.reload({ waitUntil: 'networkidle' });
  s = await state();
  ok(s.word === keepWord && s.guessed.join(',') === beforeReload.guessed.join(','), 'reload mid-round restores word and guessed letters');
  ok((await lives()) === '4' && (await stage()) === '1', 'reload mid-round restores lives and gallows stage');
  ok((await cells())[0] === keepWord[0], 'reload mid-round shows the revealed letter');
  ok((await key(wrongLetter)).wrong && (await key(liveLetter)).ok, 'reload mid-round restores keyboard marks');
  ok((await text('[data-score]')) === String(beforeReload.score) && (await text('[data-streak]')) === String(beforeReload.streak), 'reload keeps score and streak HUD');

  /* ---------- switching pack mid-round resets streak but keeps score ---------- */
  await craft({ pack: 'animals', word: 'ELEPHANT', guessed: ['E', 'T'], idle: false, score: 50, streak: 4 }, 6);
  ok((await text('[data-streak]')) === '4' && (await best()) === 6, 'crafted streak 4 / best 6 restored');
  await page.click('[data-packs] [data-pack="science"]');
  await page.waitForTimeout(120);
  s = await state();
  ok(s.pack === 'science' && SCIENCE.includes(s.word), `Science chip starts a Science word (${s.word})`);
  ok(s.streak === 0 && s.score === 50 && (await best()) === 6, 'switching pack mid-word resets streak, keeps score and best');
  ok((await stage()) === '0' && (await lives()) === '5', 'switched round starts with a clean gallows');

  /* ---------- 1280×800 fold, dark + mobile screenshots and layout checks ---------- */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(200);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(80);
  const lap = await page.evaluate(() => {
    const root = document.querySelector('[data-game="hangman"]');
    const r = root.getBoundingClientRect();
    const kb = root.querySelector('.hng-kb').getBoundingClientRect();
    return { overflow: document.documentElement.scrollWidth - window.innerWidth, bottom: Math.round(r.bottom + window.scrollY), kbBottom: Math.round(kb.bottom + window.scrollY), vh: window.innerHeight };
  });
  ok(lap.overflow <= 0, `no horizontal overflow at 1280×800 (${lap.overflow})`);
  ok(lap.bottom <= lap.vh && lap.kbBottom <= lap.vh, `whole game including keyboard is above the fold at 1280×800 (bottom ${lap.bottom} / ${lap.vh})`);
  await page.keyboard.press(s.word.split('').find((c) => 'AEIOU'.includes(c)) || s.word[0]);
  const wl = ALPHA.find((c) => !s.word.includes(c));
  await page.keyboard.press(wl.toLowerCase());
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(260);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(160);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(80);
  const mob = await page.evaluate(() => {
    const root = document.querySelector('[data-game="hangman"]');
    const keys = [...root.querySelectorAll('.hng-key')].map((b) => b.getBoundingClientRect());
    const chips = [...root.querySelectorAll('.hng-pack')].map((b) => b.getBoundingClientRect());
    const r = root.getBoundingClientRect();
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      bottom: Math.round(r.bottom + window.scrollY),
      vh: window.innerHeight,
      minKeyW: Math.round(Math.min(...keys.map((k) => k.width))),
      minKeyH: Math.round(Math.min(...keys.map((k) => k.height))),
      minChipH: Math.round(Math.min(...chips.map((k) => k.height))),
    };
  });
  ok(mob.overflow <= 0, `no horizontal overflow at 390px (${mob.overflow})`);
  ok(mob.bottom <= mob.vh, `whole game including keyboard is above the fold at 390×844 (bottom ${mob.bottom} / ${mob.vh})`);
  ok(mob.minKeyW >= 36 && mob.minKeyH >= 36, `letter keys are tappable on mobile (${mob.minKeyW}×${mob.minKeyH})`);
  ok(mob.minChipH >= 32, `pack chips keep a usable height (${mob.minChipH})`);
  await shot('mobile');

  // Mobile win overlay fits and is usable
  const mstate = await state();
  for (const ch of [...new Set(mstate.word.split(''))]) {
    if (mstate.guessed.includes(ch)) continue;
    if ((await page.locator('.result').count()) > 0) break;
    await page.keyboard.press(ch.toLowerCase());
    await page.waitForTimeout(40);
  }
  await page.waitForTimeout(140);
  ok((await page.locator('.result__title').count()) === 1, 'word can be solved on the mobile viewport');
  const fit = await page.evaluate(() => {
    const p = document.querySelector('.result__panel').getBoundingClientRect();
    const g = document.querySelector('[data-game="hangman"]').getBoundingClientRect();
    return { top: Math.round(p.top - g.top), bottomGap: Math.round(g.bottom - p.bottom), vh: window.innerHeight, pb: Math.round(p.bottom) };
  });
  ok(fit.top >= -1 && fit.bottomGap >= -1 && fit.pb <= fit.vh, `result panel fits inside the game on mobile (${JSON.stringify(fit)})`);
  await shot('mobile-win');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(100);
  ok((await page.locator('.result').count()) === 0 && (await page.locator('[data-game="hangman"]').getAttribute('data-state')) === 'playing', 'Next word works after the mobile overlay');
  ok((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, 'still no horizontal overflow after the mobile round');
}
