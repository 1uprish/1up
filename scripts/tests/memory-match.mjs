import { installCraft, craft, fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="memory-match"]', KEY = '1up:v1:memory-match:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__mm.state);
  await installCraft(page, KEY);
  await page.setViewportSize({ width: 1280, height: 800 });
  await craft(page, 't-craft', { state: null, best4: null, best6: null });
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator('.mm-card').count()) === 16, '4x4 board renders 16 face-down cards');
  ok((await txt('[data-mm-moves]')) === '0' && (await txt('[data-mm-pairs]')) === '0/8' && (await txt('[data-mm-time]')) === '0:00' && (await txt('[data-mm-best]')) === '–', 'HUD starts 0 moves, 0/8 pairs, 0:00, no best');
  let s = await S();
  ok(s.cards.every((v, i, a) => a.filter((x) => x === v).length === 2), 'every symbol appears exactly twice');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no overflow`);
  await shot('initial');
  // pick a mismatched pair from the actual layout
  const mism = await page.evaluate(() => { const a = window.__mm.state.cards; const i = 0; for (let j = 1; j < a.length; j++) if (a[j] !== a[i]) return [i, j]; return null; });
  await page.click(`.mm-card[data-mm-i="${mism[0]}"]`);
  ok((await page.locator('.mm-card.is-open').count()) === 1 && (await S()).open.length === 1, 'first flip turns a card face up');
  await page.click(`.mm-card[data-mm-i="${mism[1]}"]`);
  await page.waitForTimeout(60);
  s = await S();
  ok(s.moves === 1 && s.open.length === 2 && (await page.locator('.mm-card.is-open').count()) === 2, 'second flip spends a move and shows both cards');
  await page.waitForTimeout(560);
  ok((await page.locator('.mm-card.is-open').count()) === 0 && (await txt('[data-mm-status]')).includes('Pick a card'), 'a mismatch flips back after the pause');
  // matching pair
  const match = await page.evaluate(() => { const a = window.__mm.state.cards; const i = 0; for (let j = 1; j < a.length; j++) if (a[j] === a[i]) return [i, j]; return null; });
  await page.click(`.mm-card[data-mm-i="${match[0]}"]`);
  await page.click(`.mm-card[data-mm-i="${match[1]}"]`);
  await page.waitForTimeout(60);
  s = await S();
  ok(s.matched.length === 2 && (await page.locator('.mm-card.is-done').count()) === 2 && (await txt('[data-mm-pairs]')) === '1/8', 'a matching pair stays face up and counts as 1/8');
  ok((await txt('[data-mm-status]')).includes('Match!'), 'status confirms the match');
  // reload restores matched pairs and moves
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('.mm-card');
  ok((await txt('[data-mm-moves]')) === '2' && (await txt('[data-mm-pairs]')) === '1/8' && (await page.locator('.mm-card.is-done').count()) === 2, 'moves and matched pairs survive a reload');
  // craft a near-finished board: all pairs matched except one
  const near = await page.evaluate(() => {
    const cards = [0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7];
    return { size: 4, cards, open: [], matched: [0,1,2,3,4,5,6,7,8,9,10,11,12,13], moves: 14, elapsed: 5200, started: true, done: false };
  });
  await craft(page, 't-craft', { state: near, best4: null, best6: null });
  ok((await txt('[data-mm-pairs]')) === '7/8' && (await page.locator('.mm-card.is-done').count()) === 14, 'crafted near-complete board restores 7/8 pairs');
  await page.click('.mm-card[data-mm-i="14"]');
  await page.click('.mm-card[data-mm-i="15"]');
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'All matched.' && (await txt('.result__text')).includes('New best'), 'clearing the last pair wins and sets a new best');
  ok((await page.evaluate((k) => localStorage.getItem(k), KEY + 'best4')) === '15', 'best moves for 4x4 is saved (15)');
  ok((await page.locator('.result__stat').count()) === 4, 'overlay lists moves, time, best and board');
  await shot('win');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(80);
  ok((await txt('[data-mm-moves]')) === '0' && (await txt('[data-mm-pairs]')) === '0/8' && (await page.locator(`${ROOT} .result`).count()) === 0, 'Play again deals a fresh 4x4 board');
  // 6x6 mode
  await page.click('[data-mm-size="6"]');
  await page.waitForTimeout(60);
  ok((await page.locator('.mm-card').count()) === 36 && (await txt('[data-mm-pairs]')) === '0/18' && (await S()).size === 6, '6x6 mode deals 36 cards and 18 pairs');
  f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `6x6 still fits above the fold (bottom ${f.bottom})`);
  await page.click('[data-mm-size="4"]'); await page.waitForTimeout(50);
  ok((await page.locator('.mm-card').count()) === 16, 'switching back to 4x4 starts a fresh 16-card board');
  // mobile + dark
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(180);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no overflow and fits the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  await page.click('[data-theme-toggle]'); await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
  // Interruptible mismatch: the 500ms pause ends as soon as a third card is tapped.
  await page.click('[data-mm-new]'); await page.waitForTimeout(60);
  const trip = await page.evaluate(() => {
    const a = window.__mm.state.cards;
    let i = 0, j = -1;
    for (let k = 1; k < a.length; k++) if (a[k] !== a[i]) { j = k; break; }
    let t = 0; while (t === i || t === j) t++;
    return [i, j, t];
  });
  await page.click(`.mm-card[data-mm-i="${trip[0]}"]`);
  await page.click(`.mm-card[data-mm-i="${trip[1]}"]`);
  await page.waitForTimeout(40);
  ok((await S()).open.length === 2 && (await page.locator('.mm-card.is-bad').count()) === 2, 'a mismatched pair is shown before it resolves');
  await page.click(`.mm-card[data-mm-i="${trip[2]}"]`);
  await page.waitForTimeout(40);
  s = await S();
  ok(s.open.length === 1 && s.open[0] === trip[2] && (await page.locator('.mm-card.is-bad').count()) === 0 && (await page.locator('.mm-card.is-open').count()) === 1, 'tapping a third card resolves the mismatch immediately');
}
