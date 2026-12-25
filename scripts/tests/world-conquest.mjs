// Per-game test module for World Conquest. Runs inside the WIP harness.
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="world-conquest"]', KEY = '1up:v1:world-conquest:';
  const ter = (i) => `${ROOT} [data-wc-ter="${i}"]`;
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => { const s = window.__wc.state; return { own: s.own.slice(), tr: s.tr.slice(), phase: s.phase, left: s.left, sel: s.sel, turns: s.turns, dice: s.dice, ai: s.ai, msg: s.msg }; });
  const both = (s) => ({ p: s.own.filter((x) => x === 1).length, a: s.own.filter((x) => x === 2).length, pt: s.tr.reduce((n, v, i) => n + (s.own[i] === 1 ? v : 0), 0) });
  const ADJ = await page.evaluate(() => window.__wc.adj);
  const NAME = await page.evaluate(() => window.__wc.names);
  const reload = async () => { await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(80); };
  const fit = () => page.evaluate((r) => { const g = document.querySelector(r).getBoundingClientRect(); return { bottom: Math.round(g.bottom), sw: document.documentElement.scrollWidth, iw: innerWidth }; }, ROOT);
  const stored = (k) => page.evaluate((kk) => JSON.parse(localStorage.getItem(kk) || '0'), KEY + k);
  const mk = (o) => Object.assign({ v: 1, own: new Array(12).fill(1), tr: new Array(12).fill(1), phase: 'reinforce', left: 3, sel: -1, turns: 1, dice: null, ai: null, msg: '' }, o);
  const craft = async (state) => { await page.evaluate(({ k, s }) => localStorage.setItem(k + 'state', JSON.stringify(s)), { k: KEY, s: state }); await reload(); };
  const forceDice = (seq) => page.evaluate((v) => { window.__origRandom = window.__origRandom || Math.random; const orig = window.__origRandom, q = v.slice(); Math.random = () => (q.length ? q.shift() : orig()); }, seq);
  const clearDice = () => page.evaluate(() => { if (window.__origRandom) Math.random = window.__origRandom; });
  const waitAiDone = () => page.waitForFunction(() => window.__wc.state.phase !== 'ai', null, { timeout: 20000 });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await reload();

  /* 1. initial state */
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator(`${ROOT} .wc-ter`).count()) === 12, 'root and 12 territory buttons render');
  let s = await S(), c = both(s);
  ok(c.p === 6 && c.a === 6 && s.tr.every((v) => v === 1) && s.phase === 'reinforce' && s.left === 3, 'new game deals six territories each with one troop and 3 reinforcements');
  ok((await page.locator(`${ROOT} .wc-ter.is-ai`).count()) === 6 && (await page.locator(`${ROOT} .wc-hatch.is-on`).count()) === 6, 'computer territories are filled with the hatch overlay');
  ok((await txt('[data-wc-count]')) === '6/12' && (await txt('[data-wc-troops]')) === '6' && (await txt('[data-wc-wins]')) === '0', 'HUD shows 6/12 territories, 6 troops, 0 wins');
  ok(await page.locator('[data-wc-act]').isDisabled() && (await txt('[data-wc-act]')) === 'Place 3 troops', 'phase button is disabled while troops remain to place');
  let f = await fit();
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold with no overflow (bottom ${f.bottom})`);
  await shot('initial');

  /* 2. reinforcement phase — fixed map so conquest leaves another attack available */
  await craft(mk({ own: [1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2], tr: new Array(12).fill(1), phase: 'reinforce', left: 3 }));
  s = await S();
  let enemy0 = s.own.indexOf(2), mine0 = s.own.indexOf(1);
  await page.click(ter(enemy0));
  s = await S();
  ok(s.tr[enemy0] === 1 && s.left === 3 && (await txt('[data-wc-msg]')).includes('your own territories only'), 'tapping an enemy territory in the reinforce phase is refused');
  const src = ADJ.findIndex((nb, i) => s.own[i] === 1 && nb.some((j) => s.own[j] === 2));
  await page.click(ter(src)); await page.click(ter(src));
  s = await S();
  ok(s.tr[src] === 3 && s.left === 1 && (await txt('[data-wc-troops]')) === '8' && (await txt('[data-wc-act]')) === 'Place 1 troop', 'two taps add two troops and update the HUD and button label');
  await page.click(ter(src));
  s = await S();
  ok(s.tr[src] === 4 && s.left === 0 && s.phase === 'attack' && !(await page.locator('[data-wc-act]').isDisabled()) && (await txt('[data-wc-act]')) === 'End attacks', 'third troop finishes placement and opens the attack phase');

  /* 3. attack phase: refusals, selection, dice, conquest */
  const oneTroop = s.own.findIndex((o, i) => o === 1 && s.tr[i] === 1);
  await page.click(ter(oneTroop));
  s = await S();
  ok(s.sel === -1 && (await txt('[data-wc-msg]')).includes('needs at least 2') && (await page.locator(`${ROOT} .wc-ter.is-sel`).count()) === 0, 'a 1-troop territory cannot attack');
  const enemyNotAdj = ADJ[src].map((_, k) => ADJ[src][k]).length && s.own.map((o, i) => i).find((i) => s.own[i] === 2 && !ADJ[src].includes(i));
  await page.click(ter(enemyNotAdj));
  s = await S();
  ok(s.sel === -1 && (await txt('[data-wc-msg]')).includes('Select one of your territories first'), 'tapping an enemy with nothing selected asks for a source first');
  await page.click(ter(src));
  s = await S();
  const targets = s.own.map((o, i) => i).filter((i) => s.own[i] === 2 && ADJ[src].includes(i));
  ok(s.sel === src && (await page.locator(`${ROOT} .wc-ter.is-sel`).count()) === 1 && (await page.locator(`${ROOT} .wc-ter.is-target`).count()) === targets.length, `selecting ${NAME[src]} marks it and its ${targets.length} enemy neighbour(s)`);
  await page.click(ter(enemyNotAdj));
  s = await S();
  ok(s.tr[src] === 4 && s.sel === src && (await txt('[data-wc-msg]')).includes('does not border'), 'attacking a non-neighbouring territory is refused');
  const dst = targets[0];
  await forceDice([0.99, 0.99, 0.99, 0, 0]);
  await page.click(ter(dst));
  await clearDice();
  s = await S();
  ok(s.own[dst] === 1 && s.tr[dst] === 3 && s.tr[src] === 1, `${NAME[dst]} is conquered with three sixes against a one: 3 troops move in and 1 stays behind`);
  ok(s.dice && s.dice.a.join('') === '666' && s.dice.d.join('') === '1' && s.dice.ld.length === 1 && s.dice.la.length === 0 && s.dice.by === 1, 'battle dice are recorded with the defender die marked lost');
  ok((await page.locator(`${ROOT} .wc-die`).count()) === 4 && (await page.locator(`${ROOT} .wc-die.is-lost`).count()) === 1 && (await txt(`${ROOT} .wc-dice__loses`)) === 'Computer loses 1.', 'dice strip shows four dice, one struck through, and the loss summary');
  ok((await txt('[data-wc-count]')) === '7/12' && (await txt('[data-wc-msg]')).includes('You take ' + NAME[dst]), 'HUD shows 7/12 and the message reports the capture');
  const farEnemy = s.own.map((o, i) => i).find((i) => s.own[i] === 2 && !ADJ[dst].includes(i));
  await page.click(ter(farEnemy));
  s = await S();
  ok(s.sel === dst && (await txt('[data-wc-msg]')).includes('does not border'), 'while the captured territory stays selected, a non-adjacent enemy is refused');
  await page.click(ter(dst));
  s = await S();
  ok(s.sel === -1 && (await txt('[data-wc-msg]')) === 'Selection cleared.', 'tapping the selected territory again clears the selection');
  await page.waitForTimeout(120);
  await shot('mid');

  /* 4. reload persistence mid-turn */
  await reload();
  s = await S();
  ok(s.own[dst] === 1 && s.tr[dst] === 3 && s.tr[src] === 1 && s.phase === 'attack', 'reload keeps the captured territory, troops and phase');
  ok((await page.locator(`${ROOT} .wc-die.is-lost`).count()) === 1 && (await txt('[data-wc-count]')) === '7/12', 'dice strip and HUD survive the reload');

  /* 5. end attacks, skip fortify, computer turn */
  await page.click('[data-wc-act]');
  s = await S();
  ok(s.phase === 'fortify' && /fortify|End your turn/i.test(await txt('[data-wc-act]')), 'End attacks moves to the fortify phase');
  const turnsBefore = s.turns;
  await page.click('[data-wc-act]');
  s = await S();
  ok(s.phase === 'ai' && s.ai && s.ai.stage === 'reinforce' && s.turns === turnsBefore + 1 && (await txt('[data-wc-act]')) === 'Computer turn', 'skipping fortify hands the turn to the computer');
  await page.click(ter(dst));
  ok((await txt('[data-wc-msg]')).includes('Wait for the computer'), 'tapping the map during the computer turn is ignored with a message');
  await waitAiDone();
  s = await S();
  c = both(s);
  ok(s.phase === 'reinforce' || s.phase === 'lost', `computer turn completes and returns control (${s.phase}, you ${c.p}/12)`);
  if (s.phase === 'reinforce') ok(s.left === Math.max(3, Math.floor(c.p / 3)) && (await txt('[data-wc-act]')) === 'Place ' + s.left + (s.left === 1 ? ' troop' : ' troops'), `reinforcements refill to ${s.left} and the button offers placement`);

  /* 6. fortify move between own neighbours ends the turn (crafted position) */
  const own6 = [1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2], tr6 = [5, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2];
  await craft(mk({ own: own6, tr: tr6, phase: 'fortify', left: 0, turns: 5 }));
  ok((await txt('[data-wc-act]')) === 'Skip fortify', 'fortify phase offers Skip fortify when a move exists');
  await page.click(ter(3)); // 1 troop
  ok((await txt('[data-wc-msg]')).includes('cannot spare'), 'a 1-troop territory cannot fortify');
  await page.click(ter(0));
  s = await S();
  ok(s.sel === 0 && (await page.locator(`${ROOT} .wc-ter.is-target`).count()) === 2, 'selecting the 5-troop territory marks its two own neighbours as fortify targets');
  await page.click(ter(2));
  s = await S();
  ok(s.tr[0] === 5 && s.sel === 0 && (await txt('[data-wc-msg]')).includes('does not border'), 'fortify to a non-neighbour is refused');
  await page.click(ter(1));
  s = await S();
  ok(s.tr[1] === 5 && s.tr[0] === 1 && s.phase === 'ai' && s.turns === 6, 'fortify moves all but one troop and passes the turn to the computer');
  await waitAiDone();
  s = await S();
  ok(s.phase === 'reinforce' || s.phase === 'lost', 'computer finishes its turn after the fortify move');

  /* 7. keyboard: Enter and Space on a focused territory place troops */
  await page.click('[data-wc-new]');
  s = await S();
  ok(s.phase === 'reinforce' && s.left === 3 && both(s).p === 6 && s.turns === 1 && s.dice === null, 'New game deals a fresh random map');
  const mineNow = s.own.indexOf(1);
  await page.locator(ter(mineNow)).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press(' ');
  s = await S();
  ok(s.tr[mineNow] === 3 && s.left === 1 && both(s).pt === 8, 'Enter and Space on a focused territory each add one troop');

  /* 8. win: last enemy territory falls */
  await craft(mk({ own: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2], tr: [1, 1, 1, 1, 1, 1, 1, 5, 1, 1, 1, 1], phase: 'attack', left: 0, turns: 9 }));
  await page.click(ter(7));
  s = await S();
  ok((await page.locator(`${ROOT} .wc-ter.is-target`).count()) === 1 && (await txt('[data-wc-msg]')).includes('selected'), 'only the last enemy territory is marked as a target');
  await forceDice([0.99, 0.99, 0, 0, 0]);
  await page.click(ter(11));
  await clearDice();
  s = await S();
  ok(s.phase === 'won' && s.own.every((o) => o === 1), 'conquering the twelfth territory wins the game');
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt(`${ROOT} .result__title`)) === 'You rule all 12 territories.' && (await txt(`${ROOT} .result__kicker`)) === 'Map conquered', 'win overlay announces the conquest');
  ok((await stored('wins')) === 1 && (await txt('[data-wc-wins]')) === '1' && (await stored('state')).phase === 'won', 'win count and finished game are saved');
  await page.waitForTimeout(350);
  await shot('result');
  await page.locator(`${ROOT} .result__actions button`, { hasText: 'Play again' }).click();
  await page.waitForTimeout(100);
  s = await S();
  ok(s.phase === 'reinforce' && both(s).p === 6 && s.turns === 1 && (await page.locator(`${ROOT} .result`).count()) === 0 && (await txt('[data-wc-wins]')) === '1', 'Play again deals a new map and keeps the win count');

  /* 9. lose: the computer takes the player's last territory on its turn */
  await craft(mk({ own: [1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2], tr: [1, 1, 1, 1, 8, 1, 1, 1, 1, 1, 1, 1], phase: 'ai', left: 0, turns: 6, ai: { left: 3, stage: 'reinforce', attacks: 0 }, msg: 'Computer is thinking...' }));
  await page.waitForSelector(`${ROOT} .result`, { timeout: 20000 });
  s = await S();
  ok(s.phase === 'lost' && both(s).p === 0 && (await txt(`${ROOT} .result__title`)) === 'The computer takes the map.', 'computer finishes an interrupted turn and wins when the last territory falls');
  ok((await txt(`${ROOT} .result__kicker`)) === 'Last territory lost' && (await stored('wins')) === 1 && (await page.locator(`${ROOT} .result__stat dd`).allTextContents())[2] === '1', 'lose overlay appears and the win count is untouched');
  await page.waitForTimeout(300);
  await shot('lose');
  await page.locator(`${ROOT} .result__actions button`, { hasText: 'Review map' }).click();
  await page.waitForTimeout(60);
  s = await S();
  ok(s.phase === 'lost' && (await page.locator(`${ROOT} .result`).count()) === 0, 'Review map closes the overlay and keeps the finished game');
  await page.click(ter(0));
  ok((await txt('[data-wc-msg]')).includes('game is over'), 'no more moves are accepted after the game is over');
  await page.click('[data-wc-new]');
  s = await S();
  ok(s.phase === 'reinforce' && both(s).p === 6 && s.left === 3 && (await txt('[data-wc-wins]')) === '1', 'New game starts over after a loss and keeps wins');

  /* 10. dark theme and mobile fit */
  s = await S();
  const mineFirst = s.own.indexOf(1);
  await page.locator(ter(mineFirst)).click();
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(220);
  f = await fit();
  ok(f.sw <= f.iw, `390x844: no horizontal overflow (${f.sw} <= ${f.iw})`);
  ok(f.bottom <= 844, `390x844: game fits in the first screen (bottom ${f.bottom})`);
  await shot('mobile');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);
  await shot('mobile-dark');
}
