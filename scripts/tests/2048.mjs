// Per-game test module. Runs inside the WIP harness and inside `npm run test`.
// Contract: export default async function ({ page, ok, shot, url, slug }) — page is already on the game.
export default async function ({ page, ok, shot }) {
  const tiles = () => page.locator('.tile').allTextContents();
  ok((await tiles()).length === 2, 'new game starts with 2 tiles');
  ok(await page.locator('[data-undo]').isDisabled(), 'undo disabled at start');

  for (const k of ['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowLeft']) {
    await page.keyboard.press(k);
    await page.waitForTimeout(140);
  }
  const score = Number((await page.locator('[data-score]').textContent()).replace(/[^\d]/g, '') || 0);
  ok(score > 0, `score rises after moves (${score})`);
  ok((await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:2048:best') || '0'))) === score, 'best score saved to localStorage');

  // Undo restores the previous board
  const before = (await tiles()).sort().join(',');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(150);
  await page.keyboard.press('u');
  await page.waitForTimeout(130);
  ok((await tiles()).sort().join(',') === before, 'undo restores previous position');

  // Reload keeps the board
  await page.reload({ waitUntil: 'networkidle' });
  ok((await tiles()).sort().join(',') === before, 'reload restores board');
  ok((await page.evaluate(() => typeof window.UP)) === 'object', 'UP runtime present');

  // Merge rules on crafted boards
  async function crafted(cells, sc = 0) {
    await page.evaluate(({ cells, sc }) => {
      localStorage.setItem('1up:v1:2048:state', JSON.stringify({ cells, score: sc, won: false, keepGoing: false, over: false }));
    }, { cells, sc });
    await page.reload({ waitUntil: 'networkidle' });
  }
  const row = (r) => [r, [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
  await crafted(row([2, 2, 4, 0]));
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(180);
  const vals = (await tiles()).map(Number);
  const fours = vals.filter((v) => v === 4).length, spawn = vals.filter((v) => v === 2 || v === 4).length;
  ok(fours >= 2 && vals.filter((v) => v !== 0).length === 3 && Number((await page.locator('[data-score]').textContent()).replace(/[^\d]/g, '')) === 4, `[2,2,4,0] ← → [4,4] + spawn, score 4 (${vals.join(',')})`);

  // Win overlay
  await page.evaluate(() => {
    localStorage.setItem('1up:v1:2048:state', JSON.stringify({ cells: [[1024, 1024, 2, 4], [8, 16, 32, 64], [0, 0, 0, 0], [0, 0, 0, 0]], score: 500, won: false, keepGoing: false, over: false }));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(450);
  ok(await page.locator('.result__title').isVisible(), 'win overlay at 2048');
  await shot('win');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(200);
  ok((await page.locator('.result').count()) === 0, 'Keep going closes overlay');
}
