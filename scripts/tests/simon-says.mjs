import { fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="simon-says"]', KEY = '1up:v1:simon-says:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__ss.state);
  const waitInput = () => page.waitForFunction(() => window.__ss.state.phase === 'input', null, { timeout: 6000 });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.ss-pad');
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.ss-pad').count()) === 4, 'four Simon pads render');
  ok((await txt('[data-ss-level]')) === '0' && (await txt('[data-ss-best]')) === '0' && (await txt('[data-ss-start]')) === 'Start', 'HUD starts at level 0, best 0 and a Start button');
  ok((await page.locator('.ss-pad').evaluateAll((ns) => ns.every((n) => n.querySelector('.ss-glyph').textContent.length > 0))), 'every pad carries a symbol as well as a colour');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no overflow`);
  await shot('initial');
  // start with Space and wait for the first sequence to finish
  await page.keyboard.press('Space');
  await waitInput();
  let s = await S();
  ok(s.level === 1 && s.seq.length === 1 && s.phase === 'input', 'Space starts level 1 with a one-step sequence');
  ok((await txt('[data-ss-status]')).includes('Your turn'), 'status prompts the player to repeat the sequence');
  // press pads during showing are ignored: restart and try
  const first = s.seq[0];
  await page.click(`.ss-pad[data-ss-pad="${first}"]`);
  await page.waitForFunction(() => window.__ss.state.phase === 'input' && window.__ss.state.level === 2, null, { timeout: 6000 });
  s = await S();
  ok(s.level === 2 && s.seq.length === 2 && s.seq[0] === first, 'repeating the pad correctly advances to level 2 with the sequence extended');
  ok((await txt('[data-ss-level]')) === '2' && (await txt('[data-ss-best]')) === '1' && s.completed === 1, 'level advances to 2 and best counts 1 remembered round');
  // repeat level 2 with keyboard 1-4
  const keys = ['1', '2', '3', '4'];
  await page.keyboard.press(keys[s.seq[0]]);
  await page.keyboard.press(keys[s.seq[1]]);
  await page.waitForFunction(() => window.__ss.state.phase === 'input' && window.__ss.state.level === 3, null, { timeout: 6000 });
  s = await S();
  ok(s.level === 3 && s.seq.length === 3, 'number keys 1-4 repeat the sequence and reach level 3');
  // wrong pad ends the run
  const wrong = (s.seq[0] + 1) % 4;
  await page.click(`.ss-pad[data-ss-pad="${wrong}"]`);
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__kicker')) === 'Game over' && (await txt('.result__title')) === 'Level 3', 'a wrong pad opens the Game over overlay with the level reached');
  ok((await txt('.result__text')).includes('Best 2') && (await page.evaluate((k) => localStorage.getItem(k), KEY + 'best')) === '2', 'best remembered rounds (2) is saved and shown in the overlay');
  ok((await page.locator('.result__stat').count()) === 3, 'overlay lists level, best and sequence length');
  await shot('gameover');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(60);
  await waitInput();
  s = await S();
  ok(s.level === 1 && s.seq.length === 1 && (await page.locator(`${ROOT} .result`).count()) === 0, 'Play again restarts from level 1');
  // clicks during the showing phase are ignored
  const before = await S();
  await page.click(`.ss-pad[data-ss-pad="${before.seq[0]}"]`);
  await page.waitForTimeout(40);
  ok((await S()).phase !== 'over', 'pressing a pad while the sequence is showing does not end the run');
  // mobile + dark
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(180);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);
  const pad = await page.locator('.ss-pad').first().boundingBox();
  ok(pad.width >= 120 && Math.abs(pad.width - pad.height) <= 2, `pads are large touch targets (${Math.round(pad.width)}px)`);
  await shot('mobile');
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
}
