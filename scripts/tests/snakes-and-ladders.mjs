// Per-game test module for Snakes & Ladders. Runs inside the WIP harness.
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="snakes-and-ladders"]', KEY = '1up:v1:snakes-and-ladders:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => { const s = window.__sl.state; return { n: s.n, bots: s.bots, pos: s.pos.slice(), cur: s.cur, die: s.die, winner: s.winner, over: s.over, rolls: s.rolls }; });
  const reload = async () => { await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(100); };
  const fit = () => page.evaluate((r) => { const g = document.querySelector(r).getBoundingClientRect(); return { bottom: Math.round(g.bottom), sw: document.documentElement.scrollWidth, iw: innerWidth }; }, ROOT);
  const stored = (k) => page.evaluate((kk) => JSON.parse(localStorage.getItem(kk) || '0'), KEY + k);
  const mk = (o) => Object.assign({ v: 1, n: 1, bots: true, pos: [1, 1, 1, 1], cur: 0, die: 0, winner: -1, over: false, rolls: 0 }, o);
  const craft = async (state) => { await page.evaluate(({ k, s }) => localStorage.setItem(k + 'state', JSON.stringify(s)), { k: KEY, s: state }); await reload(); };
  const force = (seq) => page.evaluate((v) => { window.__origRandom = window.__origRandom || Math.random; const orig = window.__origRandom, q = v.slice(); Math.random = () => (q.length ? q.shift() : orig()); }, seq);
  const unforce = () => page.evaluate(() => { if (window.__origRandom) Math.random = window.__origRandom; });
  const idle = () => page.waitForFunction(() => window.__sl && !window.__sl.busy, null, { timeout: 6000 });
  const pips = () => page.locator(`${ROOT} .sl-die i.on`).count();
  const tokPos = (i) => page.locator(`${ROOT} [data-sl-token="${i}"]`).getAttribute('data-pos');
  const roll = async (seq) => { await force(seq); await page.click('[data-sl-roll]'); await page.waitForTimeout(40); await idle(); await unforce(); };

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await reload();

  /* 1. initial state */
  ok((await page.locator(ROOT).count()) === 1, 'root [data-game="snakes-and-ladders"] renders once');
  ok((await page.locator(`${ROOT} .sl-cell`).count()) === 100 && (await page.locator(`${ROOT} .sl-ladder`).count()) === 8 && (await page.locator(`${ROOT} .sl-snake`).count()) === 8, 'board draws 100 squares, 8 ladders and 8 snakes');
  let s = await S();
  ok(s.n === 1 && s.bots === true && s.pos.join() === '1,1,1,1' && s.cur === 0 && !s.over && s.rolls === 0, 'new game is a 1-player bots game with every token on square 1');
  ok((await page.locator(`${ROOT} .sl-token:not(.is-off)`).count()) === 1 && (await tokPos(0)) === '1' && (await page.locator(`${ROOT} .sl-token.is-turn`).count()) === 1, 'one token is shown on square 1 and marked as the active token');
  ok((await txt('[data-sl-turn]')) === 'You' && (await txt('[data-sl-wins]')) === '0', 'HUD shows You and 0 wins');
  ok((await page.locator('[data-sl-slot="1"]').getAttribute('aria-pressed')) === 'true' && await page.locator('[data-sl-bots="1"]').isDisabled(), 'setup shows 1 player, bots button is pressed and disabled for a solo game');
  let f = await fit();
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold with no overflow (bottom ${f.bottom})`);
  await shot('initial');

  /* 2. pointer roll with a forced 4: token moves 1 -> 5, pips and message update */
  await roll([0.5]);
  s = await S();
  ok(s.die === 4 && s.pos[0] === 5 && s.rolls === 1 && s.cur === 0 && !s.over, 'Roll with a four moves the token from 1 to 5');
  ok((await pips()) === 4 && (await tokPos(0)) === '5' && (await txt('[data-sl-msg]')) === 'You rolled 4: moves from 1 to 5.', 'die shows four pips, the token sits on 5 and the message describes the move');

  /* 3. keyboard: R rolls, Space rolls when no button is focused */
  await force([0]); await page.keyboard.press('r'); await page.waitForTimeout(40); await idle(); await unforce();
  s = await S();
  ok(s.die === 1 && s.pos[0] === 6 && (await pips()) === 1 && (await txt('[data-sl-msg]')) === 'You rolled 1: moves from 5 to 6.', 'R rolls a one and moves 5 to 6');
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await force([0]); await page.keyboard.press(' '); await page.waitForTimeout(40); await idle(); await unforce();
  s = await S();
  ok(s.die === 1 && s.pos[0] === 7 && (await tokPos(0)) === '7', 'Space rolls a one and moves 6 to 7');
  /* Space right after clicking New game rolls instead of re-triggering the focused button */
  await page.click('[data-sl-new]');
  await page.waitForTimeout(60);
  await force([0.5]); await page.keyboard.press(' '); await page.waitForTimeout(40); await idle(); await unforce();
  s = await S();
  ok(s.rolls === 1 && s.die === 4 && s.pos[0] === 5 && (await txt('[data-sl-msg]')) === 'You rolled 4: moves from 1 to 5.', 'Space rolls after New game was clicked instead of resetting again');

  /* 4. ladder, snake, overshoot and exact finish */
  await craft(mk({ pos: [26, 1, 1, 1], rolls: 5 }));
  await roll([0.2]);
  s = await S();
  ok(s.pos[0] === 84 && (await tokPos(0)) === '84' && (await txt('[data-sl-msg]')) === 'You rolled 2: ladder from 28 to 84.', 'landing on 28 climbs the ladder to 84');
  await craft(mk({ pos: [14, 1, 1, 1], rolls: 5 }));
  await roll([0.2]);
  s = await S();
  ok(s.pos[0] === 6 && (await txt('[data-sl-msg]')) === 'You rolled 2: snake from 16 to 6.', 'landing on 16 slides down the snake to 6');
  await craft(mk({ pos: [97, 1, 1, 1], rolls: 5 }));
  await roll([0.7]);
  s = await S();
  ok(s.pos[0] === 97 && !s.over && s.cur === 0 && (await txt('[data-sl-msg]')) === 'You rolled 5: overshoots 100, so stays on 97.', 'a roll past 100 does not move the token or win the game');
  ok((await page.locator(`${ROOT} .result`).count()) === 0, 'no result overlay on an overshoot');
  await roll([0.4]);
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.pos[0] === 100 && s.over && s.winner === 0, 'an exact roll of 3 from 97 lands on 100 and wins');
  ok((await txt(`${ROOT} .result__title`)) === 'You win.' && (await txt(`${ROOT} .result__kicker`)) === 'Square 100 reached', 'win overlay announces the exact finish');
  ok((await stored('wins')) === 1 && (await txt('[data-sl-wins]')) === '1' && (await stored('state')).over === true, 'win count and finished game are saved');
  ok(await page.locator('[data-sl-roll]').isDisabled(), 'Roll is disabled once the game is won');
  await page.waitForTimeout(350);
  await shot('result');
  await reload();
  ok((await page.locator(`${ROOT} .result`).count()) === 1 && (await txt(`${ROOT} .result__title`)) === 'You win.' && (await stored('wins')) === 1, 'reloading a finished game reopens the result without counting the win twice');
  await page.locator(`${ROOT} .result__actions button`, { hasText: 'Play again' }).click();
  await page.waitForTimeout(100);
  s = await S();
  ok(s.pos.join() === '1,1,1,1' && !s.over && s.rolls === 0 && s.n === 1 && (await page.locator(`${ROOT} .result`).count()) === 0 && (await txt('[data-sl-wins]')) === '1', 'Play again resets the board and keeps the win count');

  /* 4b. number key starts a game with that many players */
  await page.keyboard.press('2');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.n === 2 && s.bots === true && s.pos.join() === '1,1,1,1' && s.cur === 0, 'key 2 starts a two-player game');
  ok((await page.locator(`${ROOT} .sl-token:not(.is-off)`).count()) === 2 && !(await page.locator('[data-sl-bots="1"]').isDisabled()), 'two tokens are shown and the mode buttons are enabled');

  /* 5. two players, bots: the bot replies on its own */
  await force([0.5, 0.5]);
  await page.click('[data-sl-roll]');
  await page.waitForFunction(() => { const s = window.__sl.state; return s.rolls === 2 && s.cur === 0 && !window.__sl.busy; }, null, { timeout: 6000 });
  await unforce();
  s = await S();
  ok(s.pos[0] === 5 && s.pos[1] === 5 && s.rolls === 2 && s.cur === 0, 'after your roll the bot rolls by itself and the turn comes back to you');
  ok((await tokPos(0)) === '5' && (await tokPos(1)) === '5' && (await page.locator(`${ROOT} [data-sl-token="0"]`).getAttribute('style')) !== (await page.locator(`${ROOT} [data-sl-token="1"]`).getAttribute('style')), 'two tokens on one square are offset side by side');
  ok((await txt('[data-sl-turn]')) === 'You', 'HUD turn label returns to You');

  /* 6. pass and play: each roll passes the turn, nothing moves by itself */
  await page.click('[data-sl-bots="0"]');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.n === 2 && s.bots === false && s.pos.join() === '1,1,1,1' && (await txt('[data-sl-turn]')) === 'Player 1', 'Pass and play starts with Player 1');
  await roll([0.5]);
  s = await S();
  ok(s.pos[0] === 5 && s.cur === 1 && (await txt('[data-sl-turn]')) === 'Player 2' && (await page.locator(`${ROOT} [data-sl-token="1"].is-turn`).count()) === 1, 'after Player 1 rolls, the turn and active marker pass to Player 2');
  await page.waitForTimeout(400);
  ok((await S()).rolls === 1 && (await S()).pos[1] === 1, 'Player 2 does not roll by itself in pass and play');
  await roll([0.5]);
  s = await S();
  ok(s.pos[1] === 5 && s.cur === 0 && (await txt('[data-sl-turn]')) === 'Player 1' && s.rolls === 2, 'Player 2 rolls with the Roll button and the turn returns to Player 1');

  /* 7. another human wins in pass and play */
  await craft(mk({ n: 2, bots: false, pos: [40, 99, 1, 1], cur: 1, rolls: 7 }));
  await roll([0]);
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.winner === 1 && s.over && s.pos[1] === 100 && (await txt(`${ROOT} .result__title`)) === 'Player 2 wins.', 'Player 2 landing on 100 wins in pass and play');
  ok((await stored('wins')) === 1, 'a win by another player does not change Player 1 wins');
  await page.locator(`${ROOT} .result__actions button`, { hasText: 'Play again' }).click();
  await page.waitForTimeout(80);
  s = await S();
  ok(s.n === 2 && s.bots === false && s.cur === 0 && s.pos.join() === '1,1,1,1' && !s.over, 'Play again keeps two human players and resets the board');

  /* 8. four players with bots, offsets and reload persistence */
  await page.click('[data-sl-slot="4"]');
  await page.click('[data-sl-bots="1"]');
  await page.waitForTimeout(80);
  s = await S();
  ok(s.n === 4 && s.bots === true && (await page.locator(`${ROOT} .sl-token:not(.is-off)`).count()) === 4, 'four-player bots game shows four tokens');
  await force([0.5, 0.5, 0.5, 0.5]);
  await page.click('[data-sl-roll]');
  await page.waitForFunction(() => { const s = window.__sl.state; return s.rolls === 4 && s.cur === 0 && !window.__sl.busy; }, null, { timeout: 8000 });
  await unforce();
  s = await S();
  ok(s.pos.join() === '5,5,5,5' && s.cur === 0, 'you and three bots each roll a four and the turn returns to you');
  const styles = await page.evaluate((r) => [...document.querySelectorAll(r + ' .sl-token')].map((t) => t.getAttribute('style')), ROOT);
  ok(new Set(styles).size === 4, 'four tokens on one square each get a different offset');
  await reload();
  s = await S();
  ok(s.n === 4 && s.bots === true && s.pos.join() === '5,5,5,5' && s.cur === 0 && s.rolls === 4 && s.die === 4 && (await txt('[data-sl-turn]')) === 'You', 'reload restores players, mode, positions and turn');
  ok((await pips()) === 4 && (await page.locator(`${ROOT} .sl-token:not(.is-off)`).count()) === 4, 'die face and four tokens are restored after reload');

  /* 9. a bot whose turn was saved resumes after reload */
  await craft(mk({ n: 2, bots: true, pos: [10, 20, 1, 1], cur: 1, rolls: 6, die: 3 }));
  await page.waitForFunction(() => { const s = window.__sl.state; return s.rolls >= 7 && s.cur === 0 && !window.__sl.busy; }, null, { timeout: 6000 });
  s = await S();
  ok(s.pos[0] === 10 && s.pos[1] !== 20 && s.pos[1] >= 21 && s.pos[1] <= 26 && s.cur === 0, `a saved bot turn resumes on load and moves the bot from 20 (to ${s.pos[1]})`);

  /* 10. dark theme and mobile fit */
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
