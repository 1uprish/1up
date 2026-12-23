import { fit } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="flag-quiz"]', KEY = '1up:v1:flag-quiz:';
  const S = () => page.evaluate(() => window.__fq.state);
  const txt = (sel) => page.locator(sel).first().textContent();
  const ls = (k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), KEY + k);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => window.__fq && window.__fq.ready && Object.keys(window.__fq.F).length >= 60, null, { timeout: 15000 });

  // --- flag bank integrity -------------------------------------------------
  const info = await page.evaluate(() => {
    const f = window.__fq, codes = Object.keys(f.F);
    return {
      n: codes.length,
      pool: Object.fromEntries(Object.entries(f.POOL).map(([k, v]) => [k, v.length])),
      descs: new Set(codes.map((c) => f.F[c].d)).size,
      bad: codes.filter((c) => !f.F[c].n || !f.F[c].d || !f.F[c].s || f.F[c].s.length < 20).length
    };
  });
  ok(info.n >= 60, `flag bank holds ${info.n} countries (60 required)`);
  ok(['all', 'africa', 'americas', 'asia', 'europe', 'oceania'].every((k) => info.pool[k] >= 12), 'every region pool has at least 12 flags for 4-option rounds');
  ok(info.bad === 0 && info.descs === info.n, 'every flag has a name, a unique visual description and a drawing');

  // --- load failure recovers through Try again ------------------------------
  await page.route('**/assets/data/flag-quiz.json', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"Europe":[]}' }));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector(`${ROOT} .fq-load`);
  ok((await txt(`${ROOT} .fq-load`)).includes('The flag bank did not load.') && await page.locator(`${ROOT} [data-fq-retry]`).isVisible(), 'an empty flag bank response shows an error with a Try again button');
  ok(await page.locator(`${ROOT} .fq-quiz`).isHidden(), 'quiz stays hidden while the bank is missing');
  await page.unroute('**/assets/data/flag-quiz.json');
  await page.click(`${ROOT} [data-fq-retry]`);
  await page.waitForSelector(`${ROOT} .fq-opt`);
  ok((await page.locator(`${ROOT} .fq-opt`).count()) === 4 && (await S()).q.length === 10, 'Try again reloads the flag bank and starts the quiz');

  // --- fresh round ---------------------------------------------------------
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .fq-opt`);

  let s = await S();
  ok(s && s.q.length === 10 && s.i === 0 && s.score === 0 && s.streak === 0 && !s.done && s.region === 'all', 'fresh round deals 10 unanswered questions with score 0');
  ok((await page.locator(`${ROOT} .fq-opt`).count()) === 4, 'four answer options render');
  ok((await page.locator(`${ROOT} .fq-chips .fq-chip`).count()) === 6, 'six region chips render: All plus five regions');
  ok((await page.locator('.fq-chip[aria-pressed="true"]').count()) === 1 && (await page.locator('.fq-chip[aria-pressed="true"]').getAttribute('data-region')) === 'all', 'All chip is the only pressed filter at start');
  ok((await txt('[data-fq-progress]')) === 'Question 1 of 10' && (await txt('[data-fq-score]')) === '0' && (await txt('[data-fq-best]')) === '0', 'HUD and progress label start at zero');
  ok(await page.locator('[data-fq-next]').isHidden(), 'Next button is hidden before answering');
  ok((await page.locator(`${ROOT} .fq-quiz[hidden], ${ROOT} .fq-review[hidden]`).count()) === 1 || await page.locator(`${ROOT} .fq-review`).isHidden(), 'review panel is hidden during play');
  const flagInfo = await page.evaluate((r) => {
    const c = document.querySelector(r + ' [data-fq-flag]'), svg = c.querySelector('svg');
    return { label: c.getAttribute('aria-label') || '', nodes: svg ? svg.children.length : 0, vb: svg ? svg.getAttribute('viewBox') : '' };
  }, ROOT);
  ok(flagInfo.nodes >= 1 && flagInfo.vb === '0 0 60 40' && flagInfo.label.startsWith('Flag to identify: ') && flagInfo.label.length > 30, 'flag renders as inline SVG with a visual description for screen readers');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold with no horizontal overflow (bottom ${f.bottom})`);
  await shot('initial');

  // --- Q1: pointer, correct ------------------------------------------------
  let q = s.q[0];
  const rightK = q.opts.indexOf(q.id), wrongK = (rightK + 1) % 4;
  await page.click(`${ROOT} .fq-opt[data-k="${rightK}"]`);
  s = await S();
  ok(s.q[0].ok === true && s.q[0].pick === s.q[0].id && s.q[0].gain === 100 && s.score === 100 && s.streak === 1, 'clicking the correct country scores 100 and starts the streak');
  ok((await page.locator(`${ROOT} .fq-opt.is-ok`).count()) === 1 && (await page.locator(`${ROOT} .fq-opt.is-bad`).count()) === 0, 'correct option is marked');
  ok((await page.locator(`${ROOT} .fq-opt:disabled`).count()) === 4 && (await page.locator(`${ROOT} .fq-opt.is-ok svg`).count()) === 1, 'all options lock and the tick icon marks the answer without relying on colour');
  ok((await txt('[data-fq-feed]')).includes('Correct. +100 points.'), 'feedback text confirms the points');
  ok((await txt('[data-fq-status]')).includes('Correct.') && (await txt('[data-fq-status]')).includes('Streak 1'), 'aria-live status announces the result');
  ok((await ls('best')) === 100 && (await ls('bestStreak')) === 1, 'best score and best streak saved to localStorage');
  ok(await page.locator('[data-fq-next]').isVisible() && (await txt('[data-fq-next]')) === 'Next', 'Next button appears after answering');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-fq-next')), 'focus moves to Next after answering');
  const locked = s.q[0].pick;
  await page.evaluate((r) => document.querySelector(r + ' .fq-opt[data-k="' + (+document.querySelector(r + ' .fq-opt.is-ok').getAttribute('data-k') + 1) % 4 + '"]').click(), ROOT);
  ok((await S()).q[0].pick === locked && (await S()).score === 100, 'a locked answer cannot be changed');
  await shot('answered');

  // --- Q2: Enter, wrong click ----------------------------------------------
  await page.keyboard.press('Enter');
  s = await S();
  ok(s.i === 1 && s.q[1].ok === null && (await txt('[data-fq-progress]')) === 'Question 2 of 10', 'Enter advances to the next question');
  ok((await page.locator(`${ROOT} .fq-opt:not(:disabled)`).count()) === 4 && await page.locator('[data-fq-next]').isHidden(), 'a new question resets the four options and hides Next');
  ok(await page.evaluate((r) => document.activeElement === document.querySelector(r + ' .fq-opt'), ROOT), 'focus lands on the first option of the new question');
  q = s.q[1];
  const right2 = q.opts.indexOf(q.id), wrong2 = (right2 + 1) % 4;
  for (let t = 0; t < wrong2; t++) await page.keyboard.press('Tab');
  ok(await page.evaluate((k) => document.activeElement && document.activeElement.getAttribute('data-k') === String(k), wrong2), 'Tab moves focus between option buttons');
  await page.keyboard.press('Enter'); // native button activation on the focused option
  s = await S();
  const rightName = await page.evaluate((id) => window.__fq.F[id].n, q.id);
  ok(s.q[1].pick === q.opts[wrong2] && s.q[1].ok === false && s.q[1].gain === 0 && s.streak === 0 && s.score === 100, 'Enter on a focused wrong option answers it, scores nothing and resets the streak');
  ok((await page.locator(`${ROOT} .fq-opt.is-bad`).count()) === 1 && (await page.locator(`${ROOT} .fq-opt.is-ok`).count()) === 1, 'wrong pick and the right country are both marked');
  const feed2 = await txt('[data-fq-feed]');
  ok(feed2.includes('Not quite. It is ' + rightName + '.') && feed2.includes('You picked '), `wrong-answer feedback names the right country (${rightName})`);
  ok((await txt('[data-fq-status]')).startsWith('Incorrect. The correct answer is ' + rightName), 'status announces the missed answer');
  await page.keyboard.press('Enter');
  s = await S();
  ok(s.i === 2, 'Enter moves on after a wrong answer');

  // --- keyboard shortcuts --------------------------------------------------
  q = s.q[2];
  const exp3 = q.opts[0] === q.id ? 100 : 0;
  await page.keyboard.press('1');
  s = await S();
  ok(s.q[2].pick === q.opts[0] && s.q[2].ok === (q.opts[0] === q.id) && s.score === 100 + exp3, 'number key 1 picks the first option');
  await page.keyboard.press('Enter');
  s = await S();
  ok(s.i === 3, 'Enter on the focused Next button advances');
  q = s.q[3];
  await page.keyboard.press('d');
  s = await S();
  ok(s.q[3].pick === q.opts[3], 'letter key D picks the fourth option');
  await page.keyboard.press(' ');
  s = await S();
  ok(s.i === 4, 'Space on the focused Next button advances');
  q = s.q[4];
  await page.keyboard.press('Control+1');
  await page.keyboard.press('Meta+2');
  ok((await S()).q[4].ok === null, 'modified key presses are ignored');
  await page.keyboard.press('2');
  s = await S();
  ok(s.q[4].pick === q.opts[1], 'number key 2 picks the second option');

  // --- reload persistence --------------------------------------------------
  const before = await S();
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .fq-opt`);
  const after = await S();
  ok(after.i === before.i && after.score === before.score && after.streak === before.streak && JSON.stringify(after.q.map((x) => [x.id, x.pick, x.ok])) === JSON.stringify(before.q.map((x) => [x.id, x.pick, x.ok])), 'reload restores the round, score, streak and answers');
  ok((await txt('[data-fq-progress]')) === `Question ${before.i + 1} of 10`, 'reloaded page shows the same question');
  ok((await txt('[data-fq-score]')) === before.score.toLocaleString('en-US') && (await txt('[data-fq-streak]')) === String(before.streak), 'HUD matches the restored score and streak');
  ok((await page.locator(`${ROOT} .fq-opt.is-ok`).count()) === 1 && (await page.locator(`${ROOT} .fq-opt:disabled`).count()) === 4 && await page.locator('[data-fq-next]').isVisible(), 'restored answered question keeps its locked, marked options and Next button');
  const feedRestored = await txt('[data-fq-feed]');
  ok((feedRestored.includes('Correct.') || feedRestored.includes('Not quite. It is ')) && (await txt('[data-fq-next]')).length > 0, 'restored answered question shows its feedback and Next label');
  await page.keyboard.press('Enter'); // focus is on the page, so the global shortcut handles Enter
  s = await S();
  ok(s.i === 5 && s.q[5].ok === null, 'Enter advances from a restored answered question');

  // --- crafted rounds: streak bonus, cap, reset, finish, review ------------
  async function craft(region, answered, wrong, bestVal, streakVal) {
    const st = await page.evaluate(({ region, answered, wrong }) => {
      const fq = window.__fq, pool = fq.POOL[region], ids = pool.slice(0, fq.ROUND);
      let score = 0, streak = 0; const qs = [];
      for (let k = 0; k < fq.ROUND; k++) {
        const id = ids[k];
        const o = [id, pool[(k + 1) % pool.length], pool[(k + 2) % pool.length], pool[(k + 3) % pool.length]];
        const item = { id, opts: o, pick: null, ok: null, gain: 0 };
        if (k < answered) {
          if (wrong.includes(k)) { item.pick = o[1]; item.ok = false; streak = 0; }
          else { item.pick = id; item.ok = true; streak++; item.gain = fq.BASE + Math.min(fq.CAP, fq.BONUS * (streak - 1)); score += item.gain; }
        }
        qs.push(item);
      }
      return { v: 1, region, q: qs, i: Math.min(answered, fq.ROUND - 1), score, streak, done: answered >= fq.ROUND, review: false, nb: false };
    }, { region, answered, wrong });
    await page.evaluate(({ k, st, bestVal, streakVal }) => {
      localStorage.setItem(k + 'state', JSON.stringify(st));
      localStorage.setItem(k + 'best', JSON.stringify(bestVal));
      localStorage.setItem(k + 'bestStreak', JSON.stringify(streakVal));
    }, { k: KEY, st, bestVal, streakVal });
    await page.reload({ waitUntil: 'networkidle' });
    if (answered >= 10) await page.waitForSelector(`${ROOT} .result`);
    else await page.waitForSelector(`${ROOT} .fq-opt`);
    return st;
  }

  const base = await craft('europe', 4, [], 300, 4); // four correct in a row: 100+125+150+175 = 550
  ok(base.score === 550 && base.streak === 4 && (await txt('[data-fq-score]')) === '550', 'crafted four-answer streak starts at 550 points');
  await page.click(`${ROOT} .fq-opt[data-k="0"]`);
  s = await S();
  ok(s.q[4].gain === 200 && s.score === 750 && s.streak === 5, 'fifth consecutive correct answer adds the capped 200 points');
  ok((await ls('best')) === 750 && (await ls('bestStreak')) === 5, 'new best score and streak are saved during the round');
  ok((await txt('[data-fq-streak]')).includes('5'), 'HUD streak tracks the run');
  await page.keyboard.press('Enter');
  await page.keyboard.press('1');
  s = await S();
  ok(s.q[5].gain === 200 && s.score === 950 && s.streak === 6, 'sixth consecutive correct answer stays at the 200-point cap');
  await page.keyboard.press('Enter');
  await page.click(`${ROOT} .fq-opt[data-k="1"]`);
  s = await S();
  ok(s.q[6].ok === false && s.streak === 0 && s.score === 950 && s.q[6].gain === 0, 'a miss resets the streak without touching the score');
  await page.keyboard.press('Enter');
  await page.keyboard.press('1');
  s = await S();
  ok(s.q[7].gain === 100 && s.score === 1050 && s.streak === 1, 'after a miss the next correct answer scores the base 100 again');
  await page.keyboard.press('Enter');
  await page.keyboard.press('1');
  s = await S();
  ok(s.q[8].gain === 125 && s.score === 1175 && s.streak === 2, 'the streak bonus rebuilds from 25');
  await page.keyboard.press('Enter');
  ok((await txt('[data-fq-next]')).length > 0 || await page.locator('[data-fq-next]').isHidden(), 'ninth question is ready');
  await page.keyboard.press('1');
  s = await S();
  ok(s.q[9].gain === 150 && s.score === 1325 && s.streak === 3 && !s.done, 'last answer scores 150 and waits for See results');
  ok((await txt('[data-fq-next]')) === 'See results', 'final question relabels Next to See results');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.done === true && s.review === false && s.score === 1325, 'See results completes the round');
  ok((await txt('.result__title')) === '9 of 10 correct.' && (await txt('.result__kicker')) === 'Round complete · 1 miss', 'result overlay shows the round score line and miss count');
  const statsTxt = await page.locator(`${ROOT} .result__stat`).allTextContents();
  ok(statsTxt.join('|').includes('Score1,325') && statsTxt.join('|').includes('Correct9 / 10') && statsTxt.join('|').includes('Best streak6') && statsTxt.length === 3, 'result stats list score, correct count and best streak');
  ok((await txt('.result__text')) === 'New best score and streak.', 'result text reports the new best score and record streak');
  const acts = await page.locator(`${ROOT} .result__actions button`).allTextContents();
  ok(acts.join('|') === 'Play again|Review answers', 'result overlay offers Play again and Review answers');
  ok((await ls('best')) === 1325 && (await ls('bestStreak')) === 6, 'final best score and best streak persist');
  await page.waitForTimeout(90);
  ok(await page.evaluate(() => { const a = document.activeElement; return !!a && a.classList.contains('btn--primary') && a.closest('.result') !== null; }), 'result overlay focuses Play again');
  f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: result overlay fits above the fold (bottom ${f.bottom})`);
  await shot('result');

  // reload while the result is open restores the overlay
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === '9 of 10 correct.' && (await S()).done === true, 'reload restores the finished round overlay');
  await page.locator(`${ROOT} .result__actions button`, { hasText: 'Review answers' }).click();
  await page.waitForSelector(`${ROOT} .fq-review:not([hidden])`);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && await page.locator(`${ROOT} .fq-review`).isVisible(), 'Review answers closes the overlay and opens the review');
  ok((await page.locator(`${ROOT} .fq-row`).count()) === 10 && (await page.locator(`${ROOT} .fq-row.is-ok`).count()) === 9 && (await page.locator(`${ROOT} .fq-row.is-bad`).count()) === 1, 'review lists all ten flags and marks the one miss');
  ok((await page.locator(`${ROOT} .fq-row__flag svg`).count()) === 10, 'every review row shows the flag');
  const badRow = await txt(`${ROOT} .fq-row.is-bad`);
  const missName = await page.evaluate(() => window.__fq.F[window.__fq.state.q[6].id].n);
  const missPick = await page.evaluate(() => window.__fq.F[window.__fq.state.q[6].pick].n);
  ok(badRow.includes(missName) && badRow.includes('You picked ' + missPick + '.') && badRow.includes('Correct answer: ' + missName + '.'), `missed row names the picked country and the right one (${missPick} -> ${missName})`);
  ok((await txt(`${ROOT} .fq-review__title`)) === '9 of 10 correct', 'review heading repeats the round score');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('fq-review__title')), 'focus moves to the review heading');
  await shot('review');

  // reload in review mode
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .fq-review:not([hidden])`);
  ok((await page.locator(`${ROOT} .fq-row`).count()) === 10 && (await page.locator(`${ROOT} .result`).count()) === 0 && (await S()).review === true, 'reload keeps the review open');

  // play again from review
  await page.locator(`${ROOT} .fq-review__head [data-fq-again]`).click();
  await page.waitForTimeout(100);
  s = await S();
  ok(s && !s.done && !s.review && s.i === 0 && s.score === 0 && s.streak === 0 && s.q.length === 10 && s.region === 'europe', 'Play again deals a fresh round in the same region');
  ok((await page.locator(`${ROOT} .fq-opt:not(:disabled)`).count()) === 4 && (await txt('[data-fq-best]')) === '1,325', 'fresh round is interactive and keeps the saved best');
  q = s.q[0];
  await page.click(`${ROOT} .fq-opt[data-k="${q.opts.indexOf(q.id)}"]`);
  ok((await S()).score === 100, 'new round scores from zero');
  await page.keyboard.press('n');
  s = await S();
  ok(s.i === 0 && s.score === 0 && s.streak === 0 && s.region === 'europe' && (await page.locator(`${ROOT} .fq-opt:not(:disabled)`).count()) === 4, 'N starts a new round in the same region');
  await page.click(`${ROOT} .fq-opt[data-k="0"]`);
  await page.click('[data-fq-new]');
  s = await S();
  ok(s.i === 0 && s.score === 0 && s.region === 'europe' && (await page.locator(`${ROOT} .fq-opt:not(:disabled)`).count()) === 4, 'New round button starts a new round at any point');

  // --- region filter -------------------------------------------------------
  await page.click('.fq-chip[data-region="oceania"]');
  await page.waitForTimeout(80);
  s = await S();
  const regionCheck = await page.evaluate(() => {
    const fq = window.__fq, o = new Set(fq.POOL.oceania), st = fq.state;
    return st.region === 'oceania' && new Set(st.q.map((x) => x.id)).size === 10 && st.q.every((x) => o.has(x.id) && x.opts.every((y) => o.has(y)));
  });
  ok(regionCheck, 'Oceania chip deals 10 unique Oceanian flags with local distractors');
  ok((await page.locator('.fq-chip[aria-pressed="true"]').getAttribute('data-region')) === 'oceania' && (await page.locator('.fq-chip[aria-pressed="true"]').count()) === 1, 'active region chip is pressed');
  const idsBefore = JSON.stringify(s.q.map((x) => x.id));
  await page.click('.fq-chip[data-region="oceania"]');
  await page.waitForTimeout(60);
  ok(JSON.stringify((await S()).q.map((x) => x.id)) === idsBefore, 're-clicking the active chip mid-round keeps the round');
  await page.click('.fq-chip[data-region="africa"]');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.region === 'africa' && s.i === 0 && s.score === 0 && (await page.evaluate(() => window.__fq.state.q.every((x) => window.__fq.F[x.id].rk === 'africa'))), 'another chip switches region and starts a new round');

  // --- perfect round -------------------------------------------------------
  await craft('asia', 9, [], 1325, 6);
  await page.click(`${ROOT} .fq-opt[data-k="0"]`);
  s = await S();
  ok(s.q[9].gain === 200 && s.score === 1750 && s.streak === 10, 'tenth correct answer reaches the 1,750 maximum');
  ok((await ls('best')) === 1750 && (await ls('bestStreak')) === 10, 'perfect round saves both records');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'Ten out of ten.' && (await txt('.result__kicker')) === 'Perfect round', 'perfect round shows its own result title');
  ok((await txt('.result__text')) === 'New best score and streak.', 'result text flags the new best score and record streak');
  ok((await txt('.result__kicker')) === 'Perfect round' && (await page.locator(`${ROOT} .result__stat`).count()) === 3, 'perfect result keeps the compact three-stat layout');
  await shot('perfect');
  await page.waitForTimeout(80);
  await page.locator(`${ROOT} .result__actions button`, { hasText: 'Play again' }).click();
  await page.waitForTimeout(120);
  s = await S();
  ok(s && !s.done && s.i === 0 && s.score === 0 && s.q.length === 10 && (await page.locator(`${ROOT} .result`).count()) === 0, 'Play again deals a fresh round and closes the overlay');
  ok((await ls('best')) === 1750 && (await ls('bestStreak')) === 10, 'best score and streak survive a new round');

  // --- corrupt saved state -------------------------------------------------
  await page.evaluate((k) => localStorage.setItem(k + 'state', JSON.stringify({ v: 1, region: 'europe', q: [{ id: 'fr', opts: ['fr', 'fr', 'de', 'it'], pick: null, ok: null }], i: 0, score: 99999, streak: 40, done: false })), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .fq-opt`);
  s = await S();
  ok(s.q.length === 10 && s.score === 0 && s.region === 'all' && (await page.locator(`${ROOT} .fq-opt`).count()) === 4, 'a corrupt saved round is discarded and a fresh round starts');

  // --- mid-width 940x800 ---------------------------------------------------
  await page.setViewportSize({ width: 940, height: 800 });
  await page.waitForTimeout(160);
  f = await fit(page, ROOT);
  const mid = await page.evaluate((r) => { const p = document.querySelector('.game__panel'), g = document.querySelector(r).getBoundingClientRect(); return { psw: p.scrollWidth, pcw: p.clientWidth, right: Math.round(g.right), left: Math.round(g.left), iw: innerWidth, bottom: Math.round(g.bottom) }; }, ROOT);
  ok(mid.psw <= mid.pcw + 1 && mid.right <= mid.iw && mid.left >= 0 && mid.bottom <= 800, `940x800: panel and quiz shrink without overflow (panel ${mid.psw}/${mid.pcw}, right ${mid.right})`);

  // --- mobile 390x844 ------------------------------------------------------
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(180);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and the quiz fits the first screen (bottom ${f.bottom})`);
  const optH = await page.evaluate((r) => Math.min(...[...document.querySelectorAll(r + ' .fq-opt')].map((b) => b.getBoundingClientRect().height)), ROOT);
  ok(optH >= 44, `mobile option buttons are at least 44px tall (${Math.round(optH)}px)`);
  ok(await page.locator(`${ROOT} .fq-hint`).isHidden(), 'keyboard hint is hidden on small screens');
  ok((await page.locator(`${ROOT} .fq-chip`).first().isVisible()) && (await page.locator('.fq-chip[data-region="oceania"]').boundingBox()).y < 420, 'region chips stay visible near the top on mobile');
  await shot('mobile');
  q = (await S()).q[0];
  const mk = q.opts.indexOf(q.id);
  await page.click(`${ROOT} .fq-opt[data-k="${mk}"]`);
  s = await S();
  ok(s.q[0].ok === true && s.q[0].pick === q.id, 'tapping an option on mobile answers the question');
  f = await fit(page, ROOT);
  ok(f.bottom <= 844 && f.sw <= f.iw, `390x844 after answering: feedback and Next still fit (bottom ${f.bottom})`);
  await shot('mobile-answered');

  // --- dark mode + result on mobile ----------------------------------------
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
  await craft('africa', 10, [1, 4, 7], 1325, 6);
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === '7 of 10 correct.', 'saved completed round restores the result overlay after reload');
  f = await fit(page, ROOT);
  ok(f.bottom <= 844 && f.sw <= f.iw, `390x844: result overlay fits the first screen (bottom ${f.bottom})`);
  await shot('mobile-result-dark');
  await page.locator(`${ROOT} .result__actions button`, { hasText: 'Review answers' }).click();
  await page.waitForSelector(`${ROOT} .fq-review:not([hidden])`);
  ok((await page.locator(`${ROOT} .fq-row.is-bad`).count()) === 3 && (await page.locator(`${ROOT} .fq-row`).count()) === 10, 'Review answers on mobile lists all ten flags and marks three misses');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'review list has no horizontal overflow on mobile');
  await shot('mobile-review-dark');
}
