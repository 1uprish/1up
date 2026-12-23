import { fit } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="stock-trader"]', KEY = '1up:v1:stock-trader:';
  const P0 = [640, 1280, 940, 760, 1120, 480, 860, 1520];
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__st.state);
  const fresh = (o = {}) => Object.assign({
    v: 1, day: 1, cash: 100000, hold: [0, 0, 0, 0, 0, 0, 0, 0], p: P0.slice(), prev: P0.slice(), news: null, over: false,
  }, o);
  async function craft(state, extra) {
    await page.evaluate(({ k, state, extra }) => {
      Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x));
      localStorage.setItem(k + 'state', JSON.stringify(state));
      if (extra) Object.keys(extra).forEach((e) => localStorage.setItem(k + e, JSON.stringify(extra[e])));
    }, { k: KEY, state, extra });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector(`${ROOT} .st-row`);
    await page.waitForTimeout(70);
  }
  const buy = (i) => `${ROOT} .st-btn[data-buy="${i}"]`;
  const sell = (i) => `${ROOT} .st-btn[data-sell="${i}"]`;
  const row = (i) => `${ROOT} .st-row[data-row="${i}"]`;
  let s;

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .st-row`);

  ok((await page.locator(`${ROOT} .st-row`).count()) === 8, 'eight stocks render');
  ok((await txt('[data-day]')) === '1/30' && (await txt('[data-value]')) === '£1,000' && (await txt('[data-profit]')) === '+£0' && (await txt('[data-cash]')) === '£1,000', 'new game starts on day 1 with £1,000 cash and value');
  ok((await page.locator('.st-tick').allTextContents()).join(',') === 'ARB,BLU,CRN,DLT,FRN,GRV,HLM,NRD', 'tickers render in order');
  ok(!(await page.locator(buy(0)).isDisabled()) && await page.locator(sell(0)).isDisabled() && await page.locator('[data-sellall]').isDisabled(), 'Buy enabled with cash, Sell and Sell all disabled with no shares');
  ok((await txt('[data-news]')).length > 20 && (await txt('[data-next]')) === 'Next day', 'news strip has a headline and Next day is offered');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom})`);
  await shot('initial');

  // Real input: buy two Grove Retail shares, sell one, sell all
  await page.click(buy(5));
  s = await S();
  ok(s.hold[5] === 1 && s.cash === 99520 && (await txt('[data-cash]')) === '£995' && (await txt('[data-value]')) === '£1,000' && (await txt(`${row(5)} .st-hold`)) === '1 sh', 'Buy buys one share at the displayed price and value is unchanged');
  ok(!(await page.locator(sell(5)).isDisabled()) && !(await page.locator('[data-sellall]').isDisabled()), 'Sell and Sell all enable once a share is held');
  await page.click(buy(5));
  await page.click(sell(5));
  s = await S();
  ok(s.hold[5] === 1 && s.cash === 99520, 'selling one share returns its price to cash');
  await page.click('[data-sellall]');
  s = await S();
  ok(s.hold.every((h) => h === 0) && s.cash === 100000 && (await txt('[data-cash]')) === '£1,000', 'Sell all clears every holding at today\'s prices');
  const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'state')), KEY);
  ok(saved.cash === 100000 && saved.hold.every((h) => h === 0), 'trades are written to localStorage');

  // Affordability: £5 cash cannot buy ARB at £6.40
  await craft(fresh({ day: 4, cash: 500 }));
  ok(await page.locator(buy(0)).isDisabled() && !(await page.locator(buy(5)).isDisabled()), 'Buy disables when cash is below the share price');
  await page.keyboard.press('1');
  await page.keyboard.press('b');
  s = await S();
  ok(s.hold[0] === 0 && (await txt('[data-status]')).includes('Not enough cash'), 'keyboard buy with too little cash is refused with a message');
  await page.keyboard.press('s');
  ok((await txt('[data-status]')).includes('No ARB shares to sell'), 'keyboard sell with no shares explains why');

  // Keyboard trading: 2 selects BLU, B buys, S sells, A sells all, N advances
  await craft(fresh({ day: 5, cash: 100000 }));
  await page.keyboard.press('2');
  ok(!(await page.locator(row(1)).getAttribute('class')).includes('is-sel') ? false : (await page.locator(row(1)).getAttribute('aria-current')) === 'true' && (await txt('[data-status]')).includes('Bluewave Tech'), 'number key selects that stock');
  await page.keyboard.press('b');
  await page.keyboard.press('b');
  s = await S();
  ok(s.hold[1] === 2 && s.cash === 100000 - 2560, 'B buys the selected stock at £12.80 a share');
  await page.keyboard.press('s');
  s = await S();
  ok(s.hold[1] === 1 && s.cash === 100000 - 1280, 'S sells one share of the selected stock');
  await page.keyboard.press('a');
  s = await S();
  ok(s.hold.every((h) => h === 0) && s.cash === 100000, 'A sells every share');
  await page.keyboard.press('n');
  s = await S();
  ok(s.day === 6 && (await txt('[data-day]')) === '6/30', 'N advances the market one day');

  // News drives the next open: +10% on ARB with 50 shares held
  const pn = P0.slice(), pr = P0.slice();
  pn[0] = 1000; pr[0] = 1000;
  await craft(fresh({ day: 5, cash: 50000, hold: [50, 0, 0, 0, 0, 0, 0, 0], p: pn, prev: pr, news: { dir: 1, imp: [0.1, 0, 0, 0, 0, 0, 0, 0], text: 'ARB · Arbor Foods lands a major supply deal. Analysts expect the shares to rise tomorrow.' } }));
  ok((await txt('[data-value]')) === '£1,000' && (await txt('[data-news]')).includes('Arbor Foods'), 'crafted day 5 shows £1,000 value and the ARB headline');
  await page.click('[data-next]');
  s = await S();
  ok(s.day === 6 && s.prev[0] === 1000 && s.p[0] >= 1035 && s.hold[0] === 50, `next open moves ARB from 1000p to ${s.p[0]}p on the +10% headline`);
  ok((await txt(`${row(0)} .st-chg`)).includes('▲') && (await page.locator(`${row(0)} .st-chg`).getAttribute('class')).includes('is-up'), 'the change column shows an up arrow and rise class');
  ok((await txt('[data-value]')) === '£' + Math.round((50000 + 50 * s.p[0]) / 100).toLocaleString('en-US'), 'portfolio value updates with the new price');
  const afterReload = await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'state')).day, KEY);
  ok(afterReload === 6, 'advanced day is saved');

  // Day 30: win overlay, saved best, Review board, New game
  await craft(fresh({ day: 30, cash: 145000, p: [700, 1300, 950, 800, 1100, 520, 900, 1500], prev: P0.slice(), news: null }), { best: 0, wins: 0 });
  ok((await txt('[data-next]')) === 'Close market', 'day 30 offers Close market');
  await page.click('[data-next]');
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__kicker')) === 'Market closed' && (await txt('.result__title')) === 'Target hit.' && (await txt('.result__text')).includes('£1,450'), 'finishing on £1,450 opens the win overlay');
  const b1 = await page.evaluate((k) => ({ best: JSON.parse(localStorage.getItem(k + 'best')), wins: JSON.parse(localStorage.getItem(k + 'wins')) }), KEY);
  ok(b1.best === 145000 && b1.wins === 1 && (await S()).over === true, 'best result and win count are saved');
  await page.waitForTimeout(320);
  await shot('result');
  await page.locator('.result__actions button', { hasText: 'Review board' }).click();
  await page.waitForTimeout(80);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && await page.locator('[data-next]').isDisabled() && await page.locator(buy(0)).isDisabled() && (await txt('[data-next]')) === 'Market closed', 'Review board closes the overlay and locks trading');
  await page.click('[data-new]');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.day === 1 && s.cash === 100000 && s.over === false && s.hold.every((h) => h === 0) && (await page.locator(`${ROOT} .result`).count()) === 0 && (await txt('[data-next]')) === 'Next day', 'New game starts a fresh 30-day run');

  // Day 30 under target
  await craft(fresh({ day: 30, cash: 120000, news: null }), { best: 145000, wins: 1 });
  await page.click('[data-next]');
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === '£200 short.' && (await txt('.result__kicker')) === 'Market closed', 'finishing below £1,400 reports the shortfall');
  const b2 = await page.evaluate((k) => ({ best: JSON.parse(localStorage.getItem(k + 'best')), wins: JSON.parse(localStorage.getItem(k + 'wins')) }), KEY);
  ok(b2.best === 145000 && b2.wins === 1, 'a weaker run keeps the earlier best and win count');
  await page.locator('.result__actions button', { hasText: 'New game' }).click();
  await page.waitForTimeout(80);
  ok((await S()).day === 1 && (await S()).over === false, 'New game on the result card restarts');

  // Mid-run reload restores everything; finished games re-show the overlay without double counting
  const p2 = [700, 1200, 900, 800, 1100, 500, 880, 1490], pr2 = [690, 1210, 905, 795, 1105, 495, 872, 1500];
  await craft(fresh({ day: 12, cash: 80000, hold: [10, 0, 0, 0, 0, 0, 0, 0], p: p2, prev: pr2, news: { dir: -1, imp: [0, 0, -0.04, 0, 0, 0, 0, -0.04], text: 'Industry · input costs jump across the sector. CRN, DLT, NRD may fall tomorrow.' } }));
  s = await S();
  ok(s.day === 12 && s.cash === 80000 && s.hold[0] === 10 && (await txt('[data-day]')) === '12/30' && (await txt(`${row(0)} .st-hold`)) === '10 sh', 'reload restores day, cash and holdings');
  ok((await txt('[data-value]')) === '£870' && (await txt('[data-profit]')) === '-£130' && (await txt('[data-news]')).includes('Industry'), 'reload restores value, profit and the pending headline');
  ok((await txt(`${row(0)} .st-chg`)).includes('▲') && (await txt(`${row(1)} .st-chg`)).includes('▼'), 'day change arrows reflect previous close');
  await craft(fresh({ day: 30, cash: 150000, over: true, news: null }), { best: 150000, wins: 1 });
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'Target hit.' && (await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'wins')), KEY)) === 1, 'reloading a finished run reopens the result overlay');
  await page.waitForTimeout(80);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .result`);
  ok((await page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'wins')), KEY)) === 1, 'reloading a finished run does not count the win twice');

  // Showcase for dark and mobile screenshots
  const show = () => fresh({
    day: 14, cash: 62450, hold: [0, 12, 0, 0, 5, 0, 0, 3],
    p: [655, 1342, 921, 748, 1102, 505, 890, 1480], prev: [648, 1295, 929, 752, 1098, 498, 902, 1492],
    news: { dir: 1, imp: [0, 0.05, 0, 0, 0, 0, 0.05, 0], text: 'Tech and media · a spending boost lifts the sector. BLU, HLM may rise tomorrow.' },
  });
  await craft(show());
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(120);

  await page.setViewportSize({ width: 390, height: 844 });
  await craft(show());
  await page.waitForTimeout(120);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and fits the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  const before = await S();
  await page.click(buy(0));
  s = await S();
  ok(s.hold[0] === before.hold[0] + 1 && s.cash === before.cash - 655, 'tap on mobile buys a share at the displayed price');
  await page.click(sell(0));
  s = await S();
  ok(s.hold[0] === before.hold[0] && s.cash === before.cash, 'tap on mobile sells it back');
}
