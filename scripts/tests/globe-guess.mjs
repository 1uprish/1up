import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { installCraft, craft, fit } from './_lib.mjs';
const BANK = JSON.parse(readFileSync(fileURLToPath(new URL('../../assets/data/globe-guess.json', import.meta.url)), 'utf8'));
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="globe-guess"]', KEY = '1up:v1:globe-guess:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__gg.state);
  const target = () => page.evaluate(() => window.__gg.target());
  await installCraft(page, KEY);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await craft(page, 't-craft', { state: null, stats: null, statsDay: null });
  await page.waitForFunction(() => window.__gg && window.__gg.countries().length > 100);
  ok((await page.locator(ROOT).count()) === 1 && BANK.countries.length >= 200, `country bank loads (${BANK.countries.length} countries)`);
  ok(BANK.countries.every((c) => typeof c.n === 'string' && Math.abs(c.lat) <= 90 && Math.abs(c.lng) <= 180), 'every country has a name and valid coordinates');
  ok((await page.locator('#gg-list option').count()) === BANK.countries.length, 'datalist offers every country as a suggestion');
  ok(((await page.locator('[data-gg-land]').getAttribute('d')) || '').length > 1000, 'world map land path is embedded and drawn');
  ok((await page.locator('.gg-map__pin').count()) === 0 && (await page.locator('.gg-map__target').count()) === 0, 'map starts with no pins and no target revealed');
  ok((await txt('[data-gg-left]')) === '6' && (await txt('[data-gg-solved]')) === '0' && (await txt('[data-gg-streak]')) === '0' && (await txt('[data-gg-best]')) === '–', 'HUD starts 6 guesses left, 0 solved, 0 streak, no best');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no overflow`);
  await shot('initial');
  const T = await target();
  ok(T && T.n && BANK.countries.some((c) => c.n === T.n), `daily target is a valid country (${T.n})`);
  // unknown country is refused
  await page.fill('[data-gg-input]', 'Atlantis');
  await page.click('[data-gg-guess]');
  await page.waitForTimeout(30);
  ok((await txt('[data-gg-msg]')).includes('not in the country list') && (await S()).daily.guesses.length === 0, 'an unknown name is refused without spending a guess');
  // wrong guess gives distance, direction and bar
  const wrong = BANK.countries.find((c) => c.n !== T.n && c.n.length > 4);
  await page.fill('[data-gg-input]', wrong.n);
  await page.click('[data-gg-guess]');
  await page.waitForTimeout(40);
  ok((await page.locator('.gg-row').count()) === 1 && (await txt('.gg-row__name')) === wrong.n, 'a wrong guess adds a row to the list');
  ok((await page.locator('.gg-map__pin').count()) === 1 && (await page.locator('.gg-map__arrow').count()) === 1 && (await page.locator('.gg-map__target').count()) === 0, 'a wrong guess pins the country and draws an arrow toward the hidden target');
  const dTxt = await txt('.gg-row__dist');
  ok(/\d[\d,]* km/.test(dTxt) && !dTxt.startsWith('0 km'), `the row shows the distance in km (${dTxt})`);
  ok(['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'].includes(await txt('.gg-row__dir')), 'the row shows a compass arrow towards the target');
  ok(Number(await page.locator('.gg-bar').getAttribute('aria-valuenow')) > 0, 'the proximity bar reports a value');
  ok((await txt('[data-gg-left]')) === '5' && (await txt('[data-gg-msg]')).includes('left'), 'guess counter drops to 5 and the status names the direction');
  // duplicate is refused
  await page.fill('[data-gg-input]', wrong.n);
  await page.click('[data-gg-guess]');
  await page.waitForTimeout(30);
  ok((await txt('[data-gg-msg]')).includes('already guessed') && (await S()).daily.guesses.length === 1, 'guessing the same country again is refused');
  // correct guess wins
  await page.fill('[data-gg-input]', T.n);
  await page.click('[data-gg-guess]');
  await page.waitForSelector(`${ROOT} .result`);
  let s = await S();
  ok(s.daily.done === true && s.daily.won === true && (await txt('.result__title')) === 'Found it!', 'guessing the target wins and opens the result overlay');
  ok((await page.locator('.gg-row.is-win').count()) === 1 && (await page.locator('.gg-row.is-win .gg-row__dist').textContent()) === 'Found!', 'the winning row is marked Found!');
  ok((await page.locator('.gg-map__target').count()) === 1 && (await page.locator('.gg-map__pin').count()) === 2, 'winning reveals the target marker on the map');
  ok((await page.locator('.result__stat').count()) === 4, 'overlay lists country, guesses, solved and streak');
  let all = await page.evaluate((k) => ({ stats: JSON.parse(localStorage.getItem(k + 'stats')), statsDay: JSON.parse(localStorage.getItem(k + 'statsDay')) }), KEY);
  ok(all.stats.solved === 1 && all.stats.streak === 1 && all.stats.best === 2 && all.statsDay !== null, 'win records solved, streak and best guesses (2)');
  await shot('win');
  await page.locator('.result__actions button', { hasText: 'Play practice' }).click();
  await page.waitForTimeout(60);
  s = await S();
  ok(s.mode === 'practice' && s.practice && !s.practice.done && (await page.locator(`${ROOT} .result`).count()) === 0 && (await page.locator('.gg-row').count()) === 0, 'Play practice starts a fresh practice target');
  ok((await page.locator('.gg-map__pin').count()) === 0 && (await page.locator('.gg-map__target').count()) === 0, 'a fresh target clears the map pins and hides the target again');
  const PT = await target();
  const statsBeforePracticeWin = await page.evaluate((k) => localStorage.getItem(k + 'stats'), KEY);
  await page.fill('[data-gg-input]', PT.n);
  await page.click('[data-gg-guess]');
  await page.waitForSelector(`${ROOT} .result`);
  ok((await page.evaluate((k) => localStorage.getItem(k + 'stats'), KEY)) === statsBeforePracticeWin, 'a practice win does not change daily solved, streak or best stats');
  await page.locator('.result__actions button', { hasText: 'New target' }).click();
  await page.waitForTimeout(60);
  const PT2 = await target();
  // six wrong guesses lose
  const wrongs = BANK.countries.filter((c) => c.n !== PT2.n).slice(0, 6);
  for (let i = 0; i < 6; i++) { await page.fill('[data-gg-input]', wrongs[i].n); await page.click('[data-gg-guess]'); await page.waitForTimeout(30); }
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'Out of guesses' && (await txt('.result__text')).includes(PT2.n), 'six wrong guesses end the round and reveal the country');
  ok((await page.locator('.gg-row').count()) === 6 && (await txt('[data-gg-left]')) === '0', 'six rows are shown and guesses left reads 0');
  // reload restores the daily solved state
  await craft(page, 't-craft', { state: null, stats: null, statsDay: null });
  await page.waitForFunction(() => window.__gg && window.__gg.countries().length > 100);
  await page.fill('[data-gg-input]', (await target()).n);
  await page.click('[data-gg-guess]');
  await page.waitForSelector(`${ROOT} .result`);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__gg && window.__gg.countries().length > 100);
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'Found it!' && (await page.locator('.gg-row').count()) === 1, 'reloading a finished daily reopens the result with its guess row');
  await page.locator('.result__actions button', { hasText: 'View board' }).click();
  await page.waitForTimeout(40);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && await page.locator('[data-gg-input]').isDisabled(), 'View board closes the overlay and locks the finished daily');
  // mobile + dark
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(180);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
}
