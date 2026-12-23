import { fit } from './_lib.mjs';
export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="deck-delve"]', KEY = '1up:v1:deck-delve:';
  const txt = (s) => page.locator(s).textContent();
  const S = () => page.evaluate(() => window.__dd.state);
  const key = async (k) => { await page.keyboard.press(k); await page.waitForTimeout(35); };
  const set = (fn, arg) => page.evaluate(fn, arg);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).forEach((x) => localStorage.removeItem(x)), KEY);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .dd-card`);
  ok((await page.locator(ROOT).count()) === 1 && (await page.locator(`${ROOT} .dd-card`).count()) === 5, 'root renders with a hand of five cards');
  let s = await S();
  ok(s.hp === 60 && s.energy === 3 && s.block === 0 && s.enc === 0 && s.deck.length === 10 && s.phase === 'play', 'fresh run: 60 health, 3 energy, 10-card starter deck, encounter 1');
  ok((await txt('[data-dd-hp]')) === '60/60' && (await txt('[data-dd-energy]')) === '3' && (await txt('[data-dd-enc]')) === '1/10' && (await txt('[data-dd-name]')) === 'Cellar rat' && (await txt('[data-dd-intent]')) === 'Attack 5' && (await txt('[data-dd-best]')) === '0/10', 'HUD and enemy intent show the opening state');
  ok((await txt('[data-dd-draw]')) === '5' && (await txt('[data-dd-disc]')) === '0', 'draw and discard piles start at 5 and 0');
  let f = await fit(page, ROOT);
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no overflow`);
  await shot('initial');

  // click a Strike: 6 damage, 1 energy
  let i = s.hand.indexOf('strike');
  await page.click(`[data-dd-card="${i}"]`);
  await page.waitForTimeout(40);
  s = await S();
  ok(s.enemy.hp === 10 && s.energy === 2 && s.hand.length === 4 && s.disc.length === 1 && (await txt('[data-dd-foehp]')) === '10/16', 'clicking Strike spends 1 energy and deals 6 damage');

  // keyboard a Defend: 5 block, 1 energy
  i = s.hand.indexOf('defend');
  await key(String(i + 1));
  s = await S();
  ok(s.block === 5 && s.energy === 1 && (await txt('[data-dd-block]')) === '5', 'number key plays Defend for 5 block');

  // unaffordable card is refused; a zero-cost card still works and repaints
  await set(() => {
    const st = window.__dd.state;
    st.energy = 0; st.hand = ['strike', 'jab']; st.disc = []; st.draw = ['defend', 'defend', 'defend'];
    st.enemy = { hp: 16, mhp: 16, block: 0, patIdx: 0, poison: 0 };
  });
  await key('1');
  s = await S();
  ok(s.energy === 0 && s.hand.length === 2 && (await txt('[data-dd-status]')).includes('Not enough energy'), 'playing a card without enough energy is refused');
  await key('2');
  s = await S();
  ok(s.enemy.hp === 12 && s.energy === 0 && s.hand.length === 1 && (await page.locator(`${ROOT} .dd-card.is-off`).count()) === 1, 'Quick jab costs 0 energy, deals 4 and the remaining Strike is dimmed at 0 energy');

  // end turn: enemy attack is blocked, block resets, hand redraws
  await key('e');
  s = await S();
  ok(s.hp === 60 && s.block === 0 && s.energy === 3 && s.hand.length === 5 && s.enemy.patIdx === 1 && (await txt('[data-dd-intent]')) === 'Attack 4', 'End turn lets the 5 block absorb the 5 damage and starts a fresh turn');
  await key('e');
  s = await S();
  ok(s.hp === 56 && s.enemy.patIdx === 2 && (await txt('[data-dd-intent]')) === 'Attack 7' && (await txt('[data-dd-hp]')) === '56/60', 'an unblocked attack costs health and the intent advances');

  // reload restores the run in progress
  const before = await S();
  await page.reload({ waitUntil: 'networkidle' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForSelector(`${ROOT} .dd-card`);
  s = await S();
  ok(s.hp === before.hp && s.enc === before.enc && s.energy === before.energy && s.enemy.hp === before.enemy.hp && s.enemy.patIdx === before.enemy.patIdx && s.seed === before.seed && s.hand.join() === before.hand.join(), 'reload restores the fight, hand and intent');

  // enemy block soaks damage
  await set(() => {
    const st = window.__dd.state;
    st.enc = 1; st.enemy = { hp: 20, mhp: 20, block: 5, patIdx: 1, poison: 0 }; st.hand = ['strike']; st.disc = []; st.draw = ['defend', 'defend', 'defend', 'defend']; st.energy = 3; st.block = 0;
  });
  await key('1');
  s = await S();
  ok(s.enemy.hp === 19 && s.enemy.block === 0 && s.energy === 2, 'enemy block soaks 5 of a 6 damage Strike');
  await set(() => { window.__dd.state.enemy.block = 7; window.__dd.state.hand = ['jab']; window.__dd.state.energy = 3; });
  await key('1');
  s = await S();
  ok(s.enemy.hp === 19 && s.enemy.block === 3, 'Quick jab is fully blocked when the enemy has more block than damage');

  // poison: 4 damage now, 3 at the start of the enemy turn, then the enemy acts
  await set(() => {
    const st = window.__dd.state;
    st.enemy = { hp: 20, mhp: 20, block: 0, patIdx: 1, poison: 0 }; st.hand = ['venom']; st.disc = []; st.draw = ['defend', 'defend', 'defend', 'defend', 'defend']; st.energy = 3; st.block = 0;
  });
  await key('1');
  s = await S();
  ok(s.enemy.hp === 16 && s.enemy.poison === 3 && !(await page.locator('[data-dd-poison]').isHidden()), 'Venom deals 4 damage and shows 3 poison');
  await key('e');
  s = await S();
  ok(s.enemy.hp === 13 && s.enemy.poison === 2 && s.enemy.block === 5 && (await txt('[data-dd-guard]')) === 'Guard 5', 'poison ticks for 3 through the enemy turn and its block intent applies');
  ok(s.hp === 56 || s.hp === 60, 'Slime block intent deals no damage that turn');

  // kill -> reward screen
  await set(() => {
    const st = window.__dd.state;
    st.enc = 0; st.enemy = { hp: 2, mhp: 16, block: 0, patIdx: 0, poison: 0 }; st.hand = ['strike']; st.disc = []; st.draw = []; st.energy = 3; st.phase = 'play'; st.over = false; st.hp = 60;
  });
  await key('1');
  await page.waitForTimeout(40);
  s = await S();
  ok(s.phase === 'reward' && s.enemy.hp === 0 && s.reward.length === 3 && (await page.locator('[data-dd-reward]').count()) === 3 && (await txt('[data-dd-best]')) === '1/10', 'defeating the rat opens three card rewards and saves best 1/10');
  ok(await page.locator('[data-dd-end]').isDisabled(), 'End turn is disabled while choosing a reward');
  await shot('reward');
  const deckLen = s.deck.length;
  await page.click('[data-dd-reward="0"]');
  await page.waitForTimeout(40);
  s = await S();
  ok(s.enc === 1 && s.deck.length === deckLen + 1 && s.phase === 'play' && s.hand.length === 5 && s.enemy.hp === 20 && (await txt('[data-dd-name]')) === 'Green slime', 'picking a reward adds it to the deck and starts encounter 2');

  // skip a reward with S
  await set(() => { const st = window.__dd.state; st.enemy.hp = 1; st.hand = ['jab']; st.disc = []; st.draw = []; st.energy = 3; });
  await key('1');
  s = await S();
  ok(s.phase === 'reward', 'second victory reaches the reward screen');
  const deckLen2 = s.deck.length;
  await key('s');
  s = await S();
  ok(s.enc === 2 && s.deck.length === deckLen2 && (await txt('[data-dd-name]')) === 'Goblin scout' && s.phase === 'play', 'S skips the reward and starts encounter 3 with the same deck size');

  // act break heals 8 after encounter 3
  await set(() => { const st = window.__dd.state; st.hp = 40; st.enemy.hp = 1; st.enemy.block = 0; st.hand = ['strike']; st.disc = []; st.draw = []; st.energy = 3; });
  await key('1');
  s = await S();
  ok(s.phase === 'reward' && s.hp === 48 && (await txt('.dd-rewardnote')).includes('Act II break') && (await txt('.dd-rewardnote')).includes('8'), 'clearing encounter 3 heals 8 health at the act break');
  await shot('reward-act');
  await key('1');
  s = await S();
  ok(s.enc === 3 && s.hp === 48 && (await txt('[data-dd-name]')) === 'Bone skeleton' && (await txt('[data-dd-act]')) === 'Act II', 'picking a reward by number key starts act II');

  // death
  await set(() => { const st = window.__dd.state; st.hp = 3; st.block = 0; st.hand = ['defend']; st.disc = []; st.draw = []; st.energy = 3; st.enemy = { hp: 30, mhp: 30, block: 0, patIdx: 0, poison: 0 }; });
  await key('e');
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.over && !s.won && s.hp === 0 && s.phase === 'over' && (await txt('.result__title')) === 'Your delve ends here.' && (await txt('.result__kicker')) === 'You fell in act II', 'losing all health ends the run with the defeat overlay');
  ok((await txt('.result__text')).includes('encounter 4 of 10'), 'defeat overlay names the encounter reached');
  await page.waitForTimeout(280);
  await shot('result');
  const seed0 = s.seed;
  await page.locator('.result__actions button', { hasText: 'Retry seed' }).click();
  await page.waitForTimeout(60);
  s = await S();
  ok(s.enc === 0 && s.hp === 60 && s.deck.length === 10 && s.seed === seed0 && s.phase === 'play' && (await page.locator(`${ROOT} .result`).count()) === 0, 'Retry seed restarts the run with the same seed and starter deck');

  // win the run on encounter 10
  await set(() => { const st = window.__dd.state; st.enc = 9; st.enemy = { hp: 2, mhp: 72, block: 0, patIdx: 0, poison: 0 }; st.hand = ['strike']; st.disc = []; st.draw = []; st.energy = 3; st.hp = 30; st.phase = 'play'; st.over = false; st.won = false; st.cleared = 9; });
  await key('1');
  await page.waitForSelector(`${ROOT} .result`);
  s = await S();
  ok(s.over && s.won && s.phase === 'won' && s.cleared === 10 && (await txt('.result__title')) === 'Dungeon cleared.' && (await txt('[data-dd-best]')) === '10/10', 'beating the Dungeon Lord in encounter 10 wins the run and saves best 10/10');
  ok((await page.evaluate((k) => localStorage.getItem(k + 'best'), KEY)) === '10', 'best encounter count is persisted');
  await shot('win');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(60);
  s = await S();
  ok(s.enc === 0 && s.hp === 60 && s.deck.length === 10 && s.seed !== seed0 && s.phase === 'play' && (await txt('[data-dd-best]')) === '10/10', 'Play again starts a new run with a new seed while best stays 10/10');

  // a finished run stays finished after reload
  await set(() => { const st = window.__dd.state; st.over = true; st.won = true; st.phase = 'won'; localStorage.setItem('1up:v1:deck-delve:state', JSON.stringify(st)); });
  await page.reload({ waitUntil: 'networkidle' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForSelector(`${ROOT} .result`);
  ok((await txt('.result__title')) === 'Dungeon cleared.', 'a finished run stays finished after reload');
  await page.locator('.result__actions button', { hasText: 'Play again' }).click();
  await page.waitForTimeout(60);

  // New run button mid-fight
  i = (await S()).hand.indexOf('strike');
  await page.click(`[data-dd-card="${i}"]`);
  await page.click('[data-dd-new]');
  await page.waitForTimeout(50);
  s = await S();
  ok(s.enemy.hp === 16 && s.energy === 3 && s.hand.length === 5 && s.enc === 0, 'New run resets the fight immediately');

  // mobile fit, touch play, dark mode
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(180);
  f = await fit(page, ROOT);
  ok(f.sw <= f.iw && f.bottom <= 844, `390x844: no horizontal overflow and fits the first screen (bottom ${f.bottom})`);
  const card = await page.locator(`${ROOT} .dd-card`).first().boundingBox();
  ok(card && card.width >= 44 && card.height >= 44, `hand cards are at least 44px tap targets (${Math.round(card.width)}x${Math.round(card.height)})`);
  await shot('mobile');
  i = (await S()).hand.indexOf('strike');
  await page.locator(`[data-dd-card="${i}"]`).click();
  await page.waitForTimeout(40);
  s = await S();
  ok(s.energy === 2 && s.enemy.hp === 10, 'tapping a card plays it on mobile');
  await shot('mobile-play');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(180);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles');
  await shot('mobile-dark');
}
