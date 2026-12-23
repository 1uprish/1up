import { fit } from './_lib.mjs';

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="capital-quiz"]', KEY = '1up:v1:capital-quiz:';
  const S = () => page.evaluate(() => window.__cq.state);
  const txt = (sel) => page.locator(sel).first().textContent();
  const ls = (k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), KEY + k);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });

  // --- bank integrity ------------------------------------------------------
  const info = await page.evaluate(() => {
    const q = window.__cq, codes = Object.keys(q.C), caps = codes.map((c) => q.C[c].cap);
    const known = { fr: 'Paris', jp: 'Tokyo', au: 'Canberra', ca: 'Ottawa', ke: 'Nairobi', br: 'Brasília', ch: 'Bern', kr: 'Seoul', eg: 'Cairo', pe: 'Lima' };
    return {
      n: codes.length,
      pool: Object.fromEntries(Object.entries(q.POOL).map(([k, v]) => [k, v.length])),
      uniqueCaps: new Set(caps).size,
      bad: codes.filter((c) => !q.C[c].n || !q.C[c].cap || !q.C[c].rk).length,
      knownOk: Object.entries(known).every(([c, cap]) => q.C[c] && q.C[c].cap === cap),
      excluded: ['za', 'bo', 'lk', 'il', 'nr'].every((c) => !q.C[c]),
      allInPool: q.POOL.all.length === codes.length,
      uniqueCodes: new Set(q.POOL.all).size === codes.length
    };
  });
  ok(info.n >= 60, `country-capital bank holds ${info.n} pairs (60 required)`);
  ok(['all', 'africa', 'americas', 'asia', 'europe', 'oceania'].every((k) => info.pool[k] >= 12), 'every region pool has at least 12 countries for 4-option rounds');
  ok(info.bad === 0 && info.uniqueCaps === info.n && info.allInPool && info.uniqueCodes, 'every country has one unique capital and appears once in the pools');
  ok(info.knownOk, 'well-known pairs are stored correctly (Paris, Tokyo, Canberra, Ottawa, Nairobi, Bern and more)');
  ok(info.excluded, 'countries with several, contested or no official capitals are left out (South Africa, Bolivia, Sri Lanka, Israel, Nauru)');

  // --- fresh round ---------------------------------------------------------
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .cq-opt`);

  let s = await S();
  ok(s && s.q.length === 10 && s.i === 0 && s.score === 0 && s.streak === 0 && !s.done && s.region === 'all', 'fresh round deals 10 unanswered questions with score 0');
  ok((await page.locator(`${ROOT} .cq-opt`).count()) === 4, 'four capital options render');
  ok((await page.locator(`${ROOT} .cq-chips .cq-chip`).count()) === 6, 'six region chips render: All plus five regions');
  ok((await page.locator('.cq-chip[aria-pressed="true"]').count()) === 1 && (await page.locator('.cq-chip[aria-pressed="true"]').getAttribute('data-region')) === 'all', 'All chip is the only pressed filter at start');
  ok((await txt('[data-cq-progress]')) === 'Question 1 of 10' && (await txt('[data-cq-score]')) === '0' && (await txt('[data-cq-best]')) === '0', 'HUD and progress label start at zero');
  ok(await page.locator('[data-cq-next]').isHidden(), 'Next button is hidden before answering');
  const view1 = await page.evaluate(() => { const q = window.__cq.state.q[0], c = window.__cq.C; return { shown: document.querySelector('[data-cq-country]').textContent, expect: c[q.id].n, reg: document.querySelector('[data-cq-reg]').textContent, labels: [...document.querySelectorAll('[data-cq-opts] .cq-opt__t')].map((n) => n.textContent), caps: q.opts.map((id) => c[id].cap), aria: document.querySelector('[data-cq-opts]').getAttribute('aria-label') }; });
  ok(view1.shown === view1.expect && view1.labels.length === 4 && view1.labels.every((l, k) => l === view1.caps[k]), `card shows ${view1.expect} and the four buttons show its four capital options`);
  ok(view1.aria.includes('What is the capital of ' + view1.expect + '?'), 'options group carries the full question for screen readers');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold with no horizontal overflow (bottom ${f.bottom})`);
  await shot('initial');

  // --- Q1: pointer, correct ------------------------------------------------
  let q = s.q[0];
  const rightK = q.opts.indexOf(q.id), wrongK = (rightK + 1) % 4;
  await page.click(`${ROOT} .cq-opt[data-k="${rightK}"]`);
  s = await S();
  ok(s.q[0].ok === true && s.q[0].pick === s.q[0].id && s.q[0].gain === 100 && s.score === 100 && s.streak === 1, 'clicking the correct capital scores 100 and starts the streak');
  ok((await page.locator(`${ROOT} .cq-opt.is-ok`).count()) === 1 && (await page.locator(`${ROOT} .cq-opt.is-bad`).count()) === 0, 'correct option is marked');
  ok((await page.locator(`${ROOT} .cq-opt:disabled`).count()) === 4 && (await page.locator(`${ROOT} .cq-opt.is-ok svg`).count()) === 1, 'all options lock and the tick icon marks the answer without relying on colour');
  ok((await page.locator(`${ROOT} .cq-opt.is-ok .cq-opt__t`).textContent()) === await page.evaluate((id) => window.__cq.C[id].cap, q.id), 'the marked option is the right capital');
  ok((await txt('[data-cq-feed]')).includes('Correct. +100 points.'), 'feedback text confirms the points');
  ok((await txt('[data-cq-status]')).includes('Correct.') && (await txt('[data-cq-status]')).includes('Streak 1'), 'aria-live status announces the result');
  ok((await ls('best')) === 100 && (await ls('bestStreak')) === 1, 'best score and best streak saved to localStorage');
  ok(await page.locator('[data-cq-next]').isVisible() && (await txt('[data-cq-next]')) === 'Next', 'Next button appears after answering');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-cq-next')), 'focus moves to Next after answering');
  const locked = s.q[0].pick;
  await page.evaluate((r) => document.querySelector(r + ' .cq-opt[data-k="' + (+document.querySelector(r + ' .cq-opt.is-ok').getAttribute('data-k') + 1) % 4 + '"]').click(), ROOT);
  ok((await S()).q[0].pick === locked && (await S()).score === 100, 'a locked answer cannot be changed');
  await shot('answered');

  // --- Q2: Enter, wrong click ----------------------------------------------
  await page.keyboard.press('Enter');
  s = await S();
  ok(s.i === 1 && s.q[1].ok === null && (await txt('[data-cq-progress]')) === 'Question 2 of 10', 'Enter advances to the next question');
  ok((await page.locator(`${ROOT} .cq-opt:not(:disabled)`).count()) === 4 && await page.locator('[data-cq-next]').isHidden(), 'a new question resets the four options and hides Next');
  ok(await page.evaluate((r) => document.activeElement === document.querySelector(r + ' .cq-opt'), ROOT), 'focus lands on the first option of the new question');
  q = s.q[1];
  const right2 = q.opts.indexOf(q.id), wrong2 = (right2 + 1) % 4;
  for (let t = 0; t < wrong2; t++) await page.keyboard.press('Tab');
  ok(await page.evaluate((k) => document.activeElement && document.activeElement.getAttribute('data-k') === String(k), wrong2), 'Tab moves focus between option buttons');
  await page.keyboard.press('Enter'); // native button activation on the focused option
  s = await S();
  const rightCap = await page.evaluate((id) => window.__cq.C[id].cap, q.id);
  const wrongCap = await page.evaluate((id) => window.__cq.C[id].cap, q.opts[wrong2]);
  const country2 = await page.evaluate((id) => window.__cq.C[id].n, q.id);
  ok(s.q[1].pick === q.opts[wrong2] && s.q[1].ok === false && s.q[1].gain === 0 && s.streak === 0 && s.score === 100, 'Enter on a focused wrong option answers it, scores nothing and resets the streak');
  ok((await page.locator(`${ROOT} .cq-opt.is-bad`).count()) === 1 && (await page.locator(`${ROOT} .cq-opt.is-ok`).count()) === 1, 'wrong pick and the right capital are both marked');
  const feed2 = await txt('[data-cq-feed]');
  ok(feed2.includes('Not quite. The capital is ' + rightCap + '.') && feed2.includes('You picked ' + wrongCap + '.'), `wrong-answer feedback names the right capital (${country2}: ${rightCap})`);
  ok((await txt('[data-cq-status]')).startsWith('Incorrect. The capital of ' + country2 + ' is ' + rightCap + '.'), 'status announces the missed capital');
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
  await page.keyboard.press('Alt+2');
  ok((await S()).q[4].ok === null, 'modified key presses are ignored');
  await page.keyboard.press('2');
  s = await S();
  ok(s.q[4].pick === q.opts[1], 'number key 2 picks the second option');

  // --- reload persistence --------------------------------------------------
  const before = await S();
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .cq-opt`);
  const after = await S();
  ok(after.i === before.i && after.score === before.score && after.streak === before.streak && JSON.stringify(after.q.map((x) => [x.id, x.pick, x.ok])) === JSON.stringify(before.q.map((x) => [x.id, x.pick, x.ok])), 'reload restores the round, score, streak and answers');
  ok((await txt('[data-cq-progress]')) === `Question ${before.i + 1} of 10` && (await txt('[data-cq-country]')) === await page.evaluate((id) => window.__cq.C[id].n, before.q[before.i].id), 'reloaded page shows the same question and country');
  ok((await txt('[data-cq-score]')) === before.score.toLocaleString('en-US') && (await txt('[data-cq-streak]')) === String(before.streak), 'HUD matches the restored score and streak');
  ok((await page.locator(`${ROOT} .cq-opt.is-ok`).count()) === 1 && (await page.locator(`${ROOT} .cq-opt:disabled`).count()) === 4 && await page.locator('[data-cq-next]').isVisible(), 'restored answered question keeps its locked, marked options and Next button');
  await page.keyboard.press('Enter');
  s = await S();
  ok(s.i === 5 && s.q[5].ok === null, 'Enter advances from a restored answered question');

  // --- crafted rounds: streak bonus, cap, reset, finish, review ------------
  async function craft(region, answered, wrong, bestVal, streakVal) {
    const st = await page.evaluate(({ region, answered, wrong }) => {
      const cq = window.__cq, pool = cq.POOL[region], ids = pool.slice(0, cq.ROUND);
      let score = 0, streak = 0; const qs = [];
      for (let k = 0; k < cq.ROUND; k++) {
        const id = ids[k];
        const o = [id, pool[(k + 1) % pool.length], pool[(k + 2) % pool.length], pool[(k + 3) % pool.length]];
        const item = { id, opts: o, pick: null, ok: null, gain: 0 };
        if (k < answered) {
          if (wrong.includes(k)) { item.pick = o[1]; item.ok = false; streak = 0; }
          else { item.pick = id; item.ok = true; streak++; item.gain = cq.BASE + Math.min(cq.CAP, cq.BONUS * (streak - 1)); score += item.gain; }
        }
        qs.push(item);
      }
      return { v: 1, region, q: qs, i: Math.min(answered, cq.ROUND - 1), score, streak, done: answered >= cq.ROUND, review: false, nb: false };
    }, { region, answered, wrong });
    await page.evaluate(({ k, st, bestVal, streakVal }) => {
      localStorage.setItem(k + 'state', JSON.stringify(st));
      localStorage.setItem(k + 'best', JSON.stringify(bestVal));
      localStorage.setItem(k + 'bestStreak', JSON.stringify(streakVal));
    }, { k: KEY, st, bestVal, streakVal });
    await page.reload({ waitUntil: 'networkidle' });
    if (answered >= 10) await page.waitForSelector(`${ROOT} .result`);
    else await page.waitForSelector(`${ROOT} .cq-opt`);
    return st;
  }

  const base = await craft('europe', 4, [], 300, 4); // 100+125+150+175 = 550
  ok(base.score === 550 && base.streak === 4 && (await txt('[data-cq-score]')) === '550', 'crafted four-answer streak starts at 550 points');
  await page.click(`${ROOT} .cq-opt[data-k="0"]`);
  s = await S();
  ok(s.q[4].gain === 200 && s.score === 750 && s.streak === 5, 'fifth consecutive correct answer adds the capped 200 points');
  ok((await ls('best')) === 750 && (await ls('bestStreak')) === 5, 'new best score and streak are saved during the round');
  ok((await txt('[data-cq-streak]')) === '5', 'HUD streak tracks the run');
  await page.keyboard.press('Enter');
  await page.keyboard.press('1');
  s = await S();
  ok(s.q[5].gain === 200 && s.score === 950 && s.streak === 6, 'sixth consecutive correct answer stays at the 200-point cap');
  await page.keyboard.press('Enter');
  await page.click(`${ROOT} .cq-opt[data-k="1"]`);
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
  await page.keyboard.press('1');
  s = await S();
  ok(s.q[9].gain === 150 && s.score === 1325 && s.streak === 3 && !s.done, 'last answer scores 150 and waits for See results');
  ok((await txt('[data-cq-next]')) === 'See results', 'final question relabels Next to See results');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.done === true && s.review === false && s.score === 1325, 'See results completes the round');
  ok((await txt('.result__title')) === '9 of 10 correct.' && (await txt('.result__kicker')) === 'Round complete · 1 miss', 'result overlay shows the round score line and miss count');
  const statsTxt = await page.locator(`${ROOT} .result__stat`).allTextContents();
  ok(statsTxt.length === 3 && statsTxt.join('|').includes('Score1,325') && statsTxt.join('|').includes('Correct9 / 10') && statsTxt.join('|').includes('Best streak6'), 'result stats list score, correct count and best streak');
  ok((await txt('.result__text')) === 'New best score and streak.', 'result text reports the new best score and record streak');
  const acts = await page.locator(`${ROOT} .result__actions button`).allTextContents();
  ok(acts.join('|') === 'Play again|Review missed', 'result overlay offers Play again and Review missed');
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
  await page.locator(`${ROOT} .result__actions button`, { hasText: 'Review missed' }).click();
  await page.waitForSelector(`${ROOT} .cq-review:not([hidden])`);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && await page.locator(`${ROOT} .cq-review`).isVisible(), 'Review missed closes the overlay and opens the review');
  ok((await page.locator(`${ROOT} .cq-row`).count()) === 10 && (await page.locator(`${ROOT} .cq-row.is-ok`).count()) === 9 && (await page.locator(`${ROOT} .cq-row.is-bad`).count()) === 1, 'review lists all ten countries and marks the one miss');
  const subs = await page.locator(`${ROOT} .cq-review__sub`).allTextContents();
  ok(subs.length === 2 && subs[0] === 'Missed · 1' && subs[1] === 'Correct · 9', 'review puts missed answers first under their own heading');
  const firstRow = await page.evaluate((r) => { const row = document.querySelector(r + ' .cq-row'); return { bad: row.classList.contains('is-bad'), text: row.textContent }; }, ROOT);
  const miss = await page.evaluate(() => { const c = window.__cq.C, q = window.__cq.state.q[6]; return { country: c[q.id].n, cap: c[q.id].cap, picked: c[q.pick].cap }; });
  ok(firstRow.bad && firstRow.text.includes(miss.country) && firstRow.text.includes(miss.cap) && firstRow.text.includes('Missed'), `first review row is the missed country (${miss.country}: ${miss.cap})`);
  ok(firstRow.text.includes('You picked ' + miss.picked + '.'), `missed row shows the capital that was picked (${miss.picked})`);
  ok((await txt(`${ROOT} .cq-review__title`)) === '9 of 10 correct', 'review heading repeats the round score');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('cq-review__title')), 'focus moves to the review heading');
  await shot('review');

  // reload in review mode
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .cq-review:not([hidden])`);
  ok((await page.locator(`${ROOT} .cq-row`).count()) === 10 && (await page.locator(`${ROOT} .result`).count()) === 0 && (await S()).review === true, 'reload keeps the review open');

  // play again from review
  await page.locator(`${ROOT} .cq-review__head [data-cq-again]`).click();
  await page.waitForTimeout(100);
  s = await S();
  ok(s && !s.done && !s.review && s.i === 0 && s.score === 0 && s.streak === 0 && s.q.length === 10 && s.region === 'europe', 'Play again deals a fresh round in the same region');
  ok((await page.locator(`${ROOT} .cq-opt:not(:disabled)`).count()) === 4 && (await txt('[data-cq-best]')) === '1,325', 'fresh round is interactive and keeps the saved best');
  q = s.q[0];
  await page.click(`${ROOT} .cq-opt[data-k="${q.opts.indexOf(q.id)}"]`);
  ok((await S()).score === 100, 'new round scores from zero');
  await page.keyboard.press('n');
  s = await S();
  ok(s.i === 0 && s.score === 0 && s.streak === 0 && s.region === 'europe' && (await page.locator(`${ROOT} .cq-opt:not(:disabled)`).count()) === 4, 'N starts a new round in the same region');
  await page.click(`${ROOT} .cq-opt[data-k="0"]`);
  await page.click('[data-cq-new]');
  s = await S();
  ok(s.i === 0 && s.score === 0 && s.region === 'europe' && (await page.locator(`${ROOT} .cq-opt:not(:disabled)`).count()) === 4, 'New round button starts a new round at any point');

  // --- region filter -------------------------------------------------------
  await page.click('.cq-chip[data-region="oceania"]');
  await page.waitForTimeout(80);
  s = await S();
  const regionCheck = await page.evaluate(() => {
    const q = window.__cq, o = new Set(q.POOL.oceania), st = q.state;
    return st.region === 'oceania' && new Set(st.q.map((x) => x.id)).size === 10 && st.q.every((x) => o.has(x.id) && x.opts.every((y) => o.has(y)));
  });
  ok(regionCheck, 'Oceania chip deals 10 unique Oceanian countries with local distractors');
  ok((await page.locator('.cq-chip[aria-pressed="true"]').getAttribute('data-region')) === 'oceania' && (await page.locator('.cq-chip[aria-pressed="true"]').count()) === 1, 'active region chip is pressed');
  const idsBefore = JSON.stringify(s.q.map((x) => x.id));
  await page.click('.cq-chip[data-region="oceania"]');
  await page.waitForTimeout(60);
  ok(JSON.stringify((await S()).q.map((x) => x.id)) === idsBefore, 're-clicking the active chip mid-round keeps the round');
  await page.click('.cq-chip[data-region="africa"]');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.region === 'africa' && s.i === 0 && s.score === 0 && (await page.evaluate(() => window.__cq.state.q.every((x) => window.__cq.C[x.id].rk === 'africa'))), 'another chip switches region and starts a new round');

  // --- perfect round -------------------------------------------------------
  await craft('asia', 9, [], 1325, 6);
  await page.click(`${ROOT} .cq-opt[data-k="0"]`);
  s = await S();
  ok(s.q[9].gain === 200 && s.score === 1750 && s.streak === 10, 'tenth correct answer reaches the 1,750 maximum');
  ok((await ls('best')) === 1750 && (await ls('bestStreak')) === 10, 'perfect round saves both records');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'Ten out of ten.' && (await txt('.result__kicker')) === 'Perfect round', 'perfect round shows its own result title');
  const acts2 = await page.locator(`${ROOT} .result__actions button`).allTextContents();
  ok(acts2.join('|') === 'Play again|Review answers' && (await txt('.result__text')) === 'New best score and streak.', 'perfect round offers Review answers and reports the new records');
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
  await page.waitForSelector(`${ROOT} .cq-opt`);
  s = await S();
  ok(s.q.length === 10 && s.score === 0 && s.region === 'all' && (await page.locator(`${ROOT} .cq-opt`).count()) === 4, 'a corrupt saved round is discarded and a fresh round starts');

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
  const optH = await page.evaluate((r) => Math.min(...[...document.querySelectorAll(r + ' .cq-opt')].map((b) => b.getBoundingClientRect().height)), ROOT);
  ok(optH >= 44, `mobile option buttons are at least 44px tall (${Math.round(optH)}px)`);
  ok(await page.locator(`${ROOT} .cq-hint`).isHidden(), 'keyboard hint is hidden on small screens');
  const cardBox = await page.locator(`${ROOT} .cq-card`).boundingBox();
  ok(cardBox && cardBox.height >= 64 && cardBox.width >= 200, 'country card stays readable on mobile');
  await shot('mobile');
  q = (await S()).q[0];
  const mk = q.opts.indexOf(q.id);
  await page.click(`${ROOT} .cq-opt[data-k="${mk}"]`);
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
  await craft('africa', 10, [1, 4, 7], 1325, 6); // 7 correct, best streak 2, score 775
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === '7 of 10 correct.', 'saved completed round restores the result overlay after reload');
  ok((await txt('.result__text')) === 'Best 1,325.' && (await txt('.result__kicker')) === 'Round complete · 3 misses' && (await txt('[data-cq-score]')) === '775', 'restored result recalculates the round score and misses from saved state');
  f = await fit(page, ROOT);
  ok(f.bottom <= 844 && f.sw <= f.iw, `390x844: result overlay fits the first screen (bottom ${f.bottom})`);
  await shot('mobile-result-dark');
  await page.locator(`${ROOT} .result__actions button`, { hasText: 'Review missed' }).click();
  await page.waitForSelector(`${ROOT} .cq-review:not([hidden])`);
  const subs2 = await page.locator(`${ROOT} .cq-review__sub`).allTextContents();
  ok((await page.locator(`${ROOT} .cq-row.is-bad`).count()) === 3 && (await page.locator(`${ROOT} .cq-row.is-ok`).count()) === 7 && subs2.join('|') === 'Missed · 3|Correct · 7', 'Review missed on mobile groups the three misses first');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'review list has no horizontal overflow on mobile');
  await shot('mobile-review-dark');
}
