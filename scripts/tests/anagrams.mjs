import { installCraft, craft, fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="anagrams"]', KEY = '1up:v1:anagrams:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__an.state);
  const valid = () => page.evaluate(() => window.__an.validWords());
  await installCraft(page, KEY);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await craft(page, 't-craft', { state: null, stats: null, statsDay: null });
  await page.waitForFunction(() => window.__an && window.__an.state && window.__an.state.daily && window.__an.validWords().length > 5, null, { timeout: 8000 });
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.an-tile').count()) === 7, 'seven rack tiles render');
  let s = await S();
  ok(s.daily.rack.length === 7 && /^[A-Z]{7}$/.test(s.daily.rack) && (await txt('[data-an-time]')) === '1:30', 'fresh daily has a 7-letter rack and 1:30 on the clock');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no overflow`);
  await shot('initial');
  const words = await valid();
  ok(words.length >= 5 && words.every((w) => w.length >= 4 && w.length <= 8), `dictionary finds valid words on the rack (${words.length})`);
  const short = words.find((w) => w.length === 4) || words[0], longw = words[words.length - 1];
  // invalid submissions
  await page.fill('[data-an-input]', 'zzzz');
  await page.press('[data-an-input]', 'Enter');
  await page.waitForTimeout(30);
  ok((await txt('[data-an-msg]')).length > 0 && (await S()).daily.found.length === 0, 'an invalid word is refused without starting the clock');
  ok((await txt('[data-an-time]')) === '1:30', 'clock does not start until a valid word is entered');
  // valid short word
  await page.fill('[data-an-input]', short);
  await page.press('[data-an-input]', 'Enter');
  await page.waitForTimeout(50);
  s = await S();
  ok(s.daily.started === true && s.daily.found[0] === short && s.daily.score === (short.length === 4 ? 1 : short.length === 5 ? 2 : short.length === 6 ? 3 : 5), `valid word "${short}" is accepted and scored`);
  ok((await page.locator('.an-word').count()) === 1 && (await txt('[data-an-count]')) === '1', 'the word appears in the found list and the counter');
  ok(s.daily.total === words.length, 'the game counts every valid word on the rack');
  // duplicate refused
  await page.fill('[data-an-input]', short);
  await page.press('[data-an-input]', 'Enter');
  await page.waitForTimeout(30);
  ok((await txt('[data-an-msg]')).includes('already on your list') && (await S()).daily.score === s.daily.score, 'the same word cannot be scored twice');
  // long word scores more
  const target = words.filter((w) => w.length >= 6)[0] || longw;
  await page.fill('[data-an-input]', target);
  await page.press('[data-an-input]', 'Enter');
  await page.waitForTimeout(40);
  s = await S();
  const pts = target.length === 5 ? 2 : target.length === 6 ? 3 : target.length >= 7 ? 5 : 1;
  ok(s.daily.found.includes(target) && s.daily.score >= pts + 1, `longer word "${target}" scores ${pts} points`);
  await shot('playing');
  // clock runs and ending shows results
  await page.evaluate(() => window.__an.end());
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.daily.done === true && (await txt('.result__title')).startsWith('Time! '), 'running out of time opens the Time! overlay');
  ok((await txt('.result__text')).includes('You found') && (await page.locator('.result__stat').count()) === 4, 'overlay reports words found and stats');
  ok(Number(await page.evaluate((k) => localStorage.getItem(k), KEY + 'stats') ? JSON.parse(await page.evaluate((k) => localStorage.getItem(k), KEY + 'stats')).best : -1) === s.daily.score, 'best score is saved');
  await page.locator('.result__actions button', { hasText: 'Play practice' }).click();
  await page.waitForTimeout(60);
  s = await S();
  ok(s.mode === 'practice' && s.practice && s.practice.done === false && (await page.locator(`${ROOT} .result`).count()) === 0 && (await txt('[data-an-time]')) === '1:30', 'Play practice starts a fresh 90-second rack');
  // reload restores an in-progress practice round
  const pw = (await valid())[0];
  await page.fill('[data-an-input]', pw); await page.press('[data-an-input]', 'Enter'); await page.waitForTimeout(50);
  const before = await S();
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__an && window.__an.state && window.__an.state.practice && window.__an.validWords().length > 3, null, { timeout: 8000 });
  s = await S();
  ok(s.mode === 'practice' && s.practice.found.join() === before.practice.found.join() && s.practice.score === before.practice.score && (await page.locator('.an-word').count()) === 1, 'found words, score and rack survive a reload');
  // mobile + dark
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(180);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
}
