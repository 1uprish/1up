/* Deck Delve · 1UP. Single-player deck-building dungeon: 10 encounters across 3 acts, one enemy
   per fight, 3 energy and 5 cards per turn, player block resets each turn, enemy block resets at
   the start of the enemy turn. Enemy intents are shown and resolved in order (attack, block,
   heal); poison deals its stack at the start of the enemy turn, ignores block and drops by 1.
   Act breaks after encounters 3 and 6 heal 8 health. Enemy defeated -> pick 1 of 3 cards or skip.
   Encounter 10 is the Dungeon Lord; beating it wins. Death ends the run (Retry seed replays the
   same shuffle). Deck empties reshuffle the discard pile. Run state persists after every action.
   Sources: Slay the Spire combat rules (energy, block, intents, poison); Dominion deck-builder. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="deck-delve"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('deck-delve');
  var MAX_HP = 60, ENERGY = 3, HAND_SIZE = 5, ACT_HEAL = 8;
  var CARDS = {
    strike: { name: 'Strike', cost: 1, type: 'attack', desc: 'Deal 6 damage.', dmg: 6 },
    defend: { name: 'Defend', cost: 1, type: 'skill', desc: 'Gain 5 block.', block: 5 },
    jab: { name: 'Quick jab', cost: 0, type: 'attack', desc: 'Deal 4 damage.', dmg: 4 },
    smash: { name: 'Smash', cost: 2, type: 'attack', desc: 'Deal 16 damage.', dmg: 16 },
    twin: { name: 'Twin strike', cost: 1, type: 'attack', desc: 'Deal 4 damage twice.', dmg: 4, hits: 2 },
    wall: { name: 'Iron wall', cost: 2, type: 'skill', desc: 'Gain 13 block.', block: 13 },
    venom: { name: 'Venom', cost: 1, type: 'attack', desc: 'Deal 4 damage. Apply 3 poison.', dmg: 4, poison: 3 },
    recover: { name: 'Recover', cost: 1, type: 'skill', desc: 'Draw 2 cards.', draw: 2 },
    bandage: { name: 'Bandage', cost: 1, type: 'skill', desc: 'Heal 6 health.', heal: 6 },
    focus: { name: 'Focus', cost: 1, type: 'skill', desc: 'Gain 1 energy. Draw 1 card.', energy: 1, draw: 1 }
  };
  var REWARDS = ['smash', 'twin', 'wall', 'venom', 'recover', 'bandage', 'jab', 'focus'];
  var STARTER = ['strike', 'strike', 'strike', 'strike', 'strike', 'defend', 'defend', 'defend', 'defend', 'jab'];
  var FOES = [
    { name: 'Cellar rat', glyph: 'r', hp: 16, pat: [{ atk: 5 }, { atk: 4 }, { atk: 7 }] },
    { name: 'Green slime', glyph: 's', hp: 20, pat: [{ atk: 4 }, { block: 5 }, { atk: 8 }] },
    { name: 'Goblin scout', glyph: 'g', hp: 26, pat: [{ atk: 5 }, { atk: 3, block: 5 }, { atk: 9 }] },
    { name: 'Bone skeleton', glyph: 'k', hp: 30, pat: [{ atk: 7 }, { block: 7 }, { atk: 10 }] },
    { name: 'Cave spider', glyph: 'x', hp: 32, pat: [{ atk: 5 }, { atk: 4, block: 5 }, { atk: 11 }] },
    { name: 'Ogre jailer', glyph: 'O', hp: 44, pat: [{ atk: 8 }, { block: 8 }, { atk: 5, block: 6 }, { atk: 12 }] },
    { name: 'Cultist', glyph: 'c', hp: 38, pat: [{ atk: 6 }, { atk: 9 }, { block: 10 }] },
    { name: 'Gargoyle', glyph: 'G', hp: 42, pat: [{ block: 9 }, { atk: 10 }, { atk: 5, block: 7 }] },
    { name: 'Necromancer', glyph: 'N', hp: 46, pat: [{ atk: 7 }, { atk: 3, heal: 7 }, { atk: 11 }] },
    { name: 'Dungeon Lord', glyph: 'D', hp: 72, pat: [{ atk: 9 }, { atk: 3, block: 9 }, { atk: 12 }, { block: 8 }] }
  ];
  var el = {
    hp: root.querySelector('[data-dd-hp]'), block: root.querySelector('[data-dd-block]'), energy: root.querySelector('[data-dd-energy]'),
    enc: root.querySelector('[data-dd-enc]'), fresh: root.querySelector('[data-dd-new]'), glyph: root.querySelector('[data-dd-glyph]'),
    name: root.querySelector('[data-dd-name]'), act: root.querySelector('[data-dd-act]'), hpbar: root.querySelector('[data-dd-hpbar]'),
    foehp: root.querySelector('[data-dd-foehp]'), guard: root.querySelector('[data-dd-guard]'), poison: root.querySelector('[data-dd-poison]'),
    intent: root.querySelector('[data-dd-intent]'), draw: root.querySelector('[data-dd-draw]'), disc: root.querySelector('[data-dd-disc]'),
    end: root.querySelector('[data-dd-end]'), prompt: root.querySelector('[data-dd-prompt]'), hand: root.querySelector('[data-dd-hand]'),
    overlay: root.querySelector('[data-dd-overlay]'), best: root.querySelector('[data-dd-best]'), seed: root.querySelector('[data-dd-seed]'),
    status: root.querySelector('[data-dd-status]')
  };
  var best = Math.max(0, Math.min(FOES.length, Math.floor(Number(store.get('best', 0)) || 0)));
  var S = null, resultToken = 0;

  /* ---------- helpers ---------- */
  function setStatus(t) { el.status.textContent = t || ''; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function actNo(enc) { return enc <= 2 ? 'I' : enc <= 5 ? 'II' : 'III'; }
  function rand() {
    S.rngState = (S.rngState + 0x6D2B79F5) | 0;
    var t = Math.imul(S.rngState ^ (S.rngState >>> 15), 1 | S.rngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)), t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
  }
  function drawCards(n) {
    var got = 0;
    while (got < n) {
      if (!S.draw.length) {
        if (!S.disc.length) break;
        S.draw = S.disc; S.disc = [];
        shuffle(S.draw);
      }
      var id = S.draw.pop();
      if (!id) break;
      S.hand.push(id); got++;
    }
    return got;
  }
  function intentText(it) {
    var p = [];
    if (it.atk) p.push('Attack ' + it.atk);
    if (it.block) p.push('Block ' + it.block);
    if (it.heal) p.push('Heal ' + it.heal);
    return p.join(' + ');
  }
  function save() { if (S) store.set('state', S); }

  /* ---------- flow ---------- */
  function startFight(enc) {
    var f = FOES[enc];
    S.enc = enc;
    S.enemy = { hp: f.hp, mhp: f.hp, block: 0, patIdx: 0, poison: 0 };
    S.block = 0; S.energy = ENERGY; S.hand = []; S.disc = []; S.draw = S.deck.slice();
    shuffle(S.draw); drawCards(HAND_SIZE);
    S.phase = 'play'; S.reward = null; S.healNote = '';
  }
  function newRun(seedOpt) {
    clearResult();
    var seed = typeof seedOpt === 'number' && isFinite(seedOpt) ? (seedOpt >>> 0) : 100000 + Math.floor(Math.random() * 900000);
    S = { v: 1, seed: seed, rngState: seed >>> 0, maxHp: MAX_HP, hp: MAX_HP, deck: STARTER.slice(), draw: [], hand: [], disc: [], block: 0, energy: ENERGY, enc: 0, cleared: 0, over: false, won: false, phase: 'play', reward: null, healNote: '', enemy: null };
    startFight(0);
    save(); paint(); UP.sfx('tap');
    setStatus('Encounter 1 of 10: Cellar rat. Intent: Attack 5. Your turn.');
  }
  function playCard(idx) {
    if (!S || S.phase !== 'play' || S.over) return;
    var id = S.hand[idx];
    if (!id) return;
    var c = CARDS[id], e = S.enemy;
    if (S.energy < c.cost) {
      UP.sfx('bad');
      setStatus('Not enough energy for ' + c.name + ' (' + c.cost + ' needed, ' + S.energy + ' left).');
      return;
    }
    S.hand.splice(idx, 1); S.energy -= c.cost; S.disc.push(id);
    var msg = c.name + '. ', dead = false, dealt = 0, soaked = 0, i;
    if (c.dmg) {
      for (i = 0; i < (c.hits || 1); i++) {
        if (e.hp <= 0) break;
        var d = c.dmg, ab = Math.min(e.block, d);
        e.block -= ab; d -= ab; e.hp -= d; dealt += d; soaked += ab;
        if (e.hp <= 0) { e.hp = 0; dead = true; }
      }
      msg += 'Deals ' + dealt + ' damage' + (soaked ? ' (' + soaked + ' blocked)' : '') + '. ';
    }
    if (c.poison) { e.poison = (e.poison || 0) + c.poison; msg += 'Applies ' + c.poison + ' poison. '; }
    if (c.block) { S.block += c.block; msg += 'Gains ' + c.block + ' block. '; }
    if (c.heal) { var h = Math.min(c.heal, S.maxHp - S.hp); S.hp += h; msg += 'Heals ' + h + ' health. '; }
    if (c.energy) { S.energy += c.energy; msg += 'Gains ' + c.energy + ' energy. '; }
    if (c.draw) { var n = drawCards(c.draw); msg += 'Draws ' + n + ' card' + (n === 1 ? '' : 's') + '. '; }
    if (dead) { enemyDefeated(); return; }
    save(); paint(); UP.sfx(c.type === 'attack' ? 'move' : 'tap');
    setStatus(msg + 'Energy ' + S.energy + ' left.');
  }
  function endTurn() {
    if (!S || S.phase !== 'play' || S.over) return;
    var e = S.enemy, msg = '';
    S.disc = S.disc.concat(S.hand); S.hand = []; S.energy = 0;
    e.block = 0;
    if (e.poison > 0) {
      var pd = e.poison;
      e.hp -= pd; e.poison--;
      msg += 'Poison deals ' + pd + ' damage. ';
      if (e.hp <= 0) { e.hp = 0; enemyDefeated(); return; }
    }
    var it = FOES[S.enc].pat[e.patIdx % FOES[S.enc].pat.length];
    if (it.heal) { var hh = Math.min(it.heal, e.mhp - e.hp); e.hp += hh; msg += e.name + ' heals ' + hh + '. '; }
    if (it.block) { e.block += it.block; msg += e.name + ' gains ' + it.block + ' block. '; }
    if (it.atk) {
      var ab = Math.min(S.block, it.atk), loss = it.atk - ab;
      S.block -= ab; S.hp -= loss;
      msg += e.name + ' attacks for ' + it.atk + (ab ? ', you block ' + ab : '') + (loss ? ' and you lose ' + loss + ' health. ' : ' and you take no damage. ');
      if (S.hp <= 0) { S.hp = 0; loseRun(); return; }
    }
    e.patIdx++;
    S.block = 0; S.energy = ENERGY; drawCards(HAND_SIZE);
    save(); paint(); UP.sfx('tap');
    setStatus(msg + 'Your turn. Energy ' + ENERGY + ', ' + S.hand.length + ' cards drawn.');
  }
  function enemyDefeated() {
    var e = S.enemy, note = '';
    S.disc = S.disc.concat(S.hand); S.hand = [];
    S.cleared = Math.max(S.cleared || 0, S.enc + 1);
    if (S.cleared > best) { best = S.cleared; store.set('best', best); }
    S.block = 0; S.energy = ENERGY;
    if (S.enc >= FOES.length - 1) { winRun(); return; }
    if (S.enc === 2 || S.enc === 5) {
      var h = Math.min(ACT_HEAL, S.maxHp - S.hp);
      S.hp += h;
      note = 'Act ' + (S.enc === 2 ? 'II' : 'III') + ' break: you recover ' + h + ' health. ';
    }
    var pool = REWARDS.slice(), picks = [];
    while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
    S.reward = picks; S.phase = 'reward'; S.healNote = note;
    save(); paint(); UP.sfx('ok');
    setStatus(e.name + ' falls. ' + note + 'Choose a card to add to your deck, or skip.');
  }
  function pickReward(idx) {
    if (!S || S.phase !== 'reward') return;
    var picked = null;
    if (idx >= 0 && S.reward && S.reward[idx]) {
      picked = S.reward[idx];
      S.deck.push(picked); S.disc.push(picked);
    }
    startFight(S.enc + 1);
    save(); paint(); UP.sfx('tap');
    var f = FOES[S.enc];
    setStatus((picked ? 'Added ' + CARDS[picked].name + ' to your deck. ' : 'Skipped the reward. ') + 'Encounter ' + (S.enc + 1) + ' of 10: ' + f.name + '. Intent: ' + intentText(f.pat[0]) + '. Your turn.');
  }
  function loseRun() {
    S.over = true; S.won = false; S.phase = 'over';
    save(); paint(); UP.sfx('lose');
    setStatus('You fell in encounter ' + (S.enc + 1) + ' of 10. Best ' + best + ' of 10.');
    showResult(false);
  }
  function winRun() {
    S.over = true; S.won = true; S.phase = 'won'; S.cleared = FOES.length;
    if (best < FOES.length) { best = FOES.length; store.set('best', best); }
    save(); paint(); UP.sfx('win');
    setStatus('The Dungeon Lord falls. You cleared all ten encounters.');
    showResult(true);
  }
  function showResult(won) {
    var tok = ++resultToken, seed = S.seed;
    var actions = won
      ? [{ id: 'again', label: 'Play again', kind: 'primary' }]
      : [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'seed', label: 'Retry seed', kind: 'secondary' }];
    UP.result({
      mount: el.overlay,
      kicker: won ? 'Act III cleared' : 'You fell in act ' + actNo(S.enc),
      title: won ? 'Dungeon cleared.' : 'Your delve ends here.',
      text: won ? 'Ten encounters and one growing deck. Best ' + best + ' of 10.' : 'Defeated in encounter ' + (S.enc + 1) + ' of 10. Best ' + best + ' of 10.',
      stats: [['Encounters cleared', S.cleared + ' / 10'], ['Best', best + ' / 10'], ['Deck size', String(S.deck.length)], ['Health left', S.hp + ' / ' + S.maxHp]],
      actions: actions
    }).then(function (id) {
      if (tok !== resultToken) return;
      if (id === 'again') newRun();
      else if (id === 'seed') newRun(seed);
      else el.overlay.replaceChildren();
    });
  }

  /* ---------- paint ---------- */
  function makeCard(id, key, attr, idx) {
    var c = CARDS[id], b = document.createElement('button');
    b.type = 'button';
    b.className = 'dd-card dd-card--' + c.type + (S.phase === 'play' && c.cost > S.energy ? ' is-off' : '');
    b.setAttribute(attr, String(idx));
    if (S.phase === 'play') b.setAttribute('aria-disabled', c.cost > S.energy ? 'true' : 'false');
    b.setAttribute('aria-label', c.name + ', cost ' + c.cost + ', ' + c.type + '. ' + c.desc + (S.phase === 'play' ? ' Press ' + key + '.' : ''));
    var top = document.createElement('span'); top.className = 'dd-card__top';
    var cost = document.createElement('span'); cost.className = 'dd-card__cost t-num'; cost.textContent = String(c.cost); top.appendChild(cost);
    var type = document.createElement('span'); type.className = 'dd-card__type'; type.textContent = c.type === 'attack' ? 'Attack' : 'Skill'; top.appendChild(type);
    b.appendChild(top);
    var name = document.createElement('span'); name.className = 'dd-card__name'; name.textContent = c.name; b.appendChild(name);
    var desc = document.createElement('span'); desc.className = 'dd-card__desc'; desc.textContent = c.desc; b.appendChild(desc);
    var k = document.createElement('span'); k.className = 'dd-card__key t-num'; k.setAttribute('aria-hidden', 'true'); k.textContent = key; b.appendChild(k);
    return b;
  }
  function paint() {
    if (!S) return;
    var e = S.enemy, f = FOES[S.enc];
    el.hp.textContent = S.hp + '/' + S.maxHp;
    el.hp.classList.toggle('is-low', S.hp <= 15);
    el.block.textContent = String(S.block);
    el.energy.textContent = String(S.energy);
    el.enc.textContent = (S.enc + 1) + '/10';
    el.glyph.textContent = f.glyph;
    el.name.textContent = f.name;
    el.act.textContent = 'Act ' + actNo(S.enc);
    var pct = e ? Math.max(0, Math.round(100 * e.hp / e.mhp)) : 0;
    el.hpbar.style.width = pct + '%';
    el.hpbar.parentNode.setAttribute('aria-label', 'Enemy health ' + (e ? e.hp : 0) + ' of ' + (e ? e.mhp : 0));
    el.foehp.textContent = (e ? e.hp : 0) + '/' + (e ? e.mhp : 0);
    el.guard.hidden = !(e && e.block > 0); el.guard.textContent = 'Guard ' + (e ? e.block : 0);
    el.poison.hidden = !(e && e.poison > 0); el.poison.textContent = 'Poison ' + (e ? e.poison : 0);
    var it = e ? f.pat[e.patIdx % f.pat.length] : null;
    el.intent.textContent = it ? intentText(it) : '';
    el.intent.setAttribute('aria-label', it ? 'Next move: ' + intentText(it) : '');
    el.draw.textContent = String(S.draw.length);
    el.disc.textContent = String(S.disc.length);
    el.best.textContent = best + '/10';
    el.seed.textContent = String(S.seed);
    el.end.disabled = S.phase !== 'play';
    el.end.textContent = S.phase === 'reward' ? 'Choose a reward' : 'End turn';
    el.prompt.textContent = S.phase === 'play' ? 'Your turn · choose a card' : S.phase === 'reward' ? 'Victory · choose a card or skip' : 'Run over';
    el.hand.replaceChildren();
    var i;
    if (S.phase === 'reward' && S.reward) {
      el.hand.classList.add('dd-hand--reward');
      var info = document.createElement('p'); info.className = 'dd-rewardnote t-small';
      info.textContent = (S.healNote || '') + 'Add one card to your deck.';
      el.hand.appendChild(info);
      for (i = 0; i < S.reward.length; i++) el.hand.appendChild(makeCard(S.reward[i], String(i + 1), 'data-dd-reward', i));
      var skip = document.createElement('button'); skip.type = 'button';
      skip.className = 'btn btn--secondary dd-skip'; skip.setAttribute('data-dd-skip', ''); skip.textContent = 'Skip card';
      el.hand.appendChild(skip);
    } else {
      el.hand.classList.remove('dd-hand--reward');
      for (i = 0; i < S.hand.length; i++) el.hand.appendChild(makeCard(S.hand[i], String(i + 1), 'data-dd-card', i));
    }
  }

  /* ---------- input + boot ---------- */
  el.hand.addEventListener('click', function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var play = t.closest('[data-dd-card]'), rew = t.closest('[data-dd-reward]'), skip = t.closest('[data-dd-skip]');
    if (play) playCard(Number(play.getAttribute('data-dd-card')));
    else if (rew) pickReward(Number(rew.getAttribute('data-dd-reward')));
    else if (skip) pickReward(-1);
  });
  el.end.addEventListener('click', endTurn);
  el.fresh.addEventListener('click', function () { newRun(); });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key;
    if (k >= '1' && k <= '9') {
      e.preventDefault();
      var n = Number(k) - 1;
      if (S.phase === 'play') playCard(n);
      else if (S.phase === 'reward' && n < 3) pickReward(n);
    } else if (k === 'e' || k === 'E') { e.preventDefault(); endTurn(); }
    else if (k === ' ') {
      if (tag === 'BUTTON') return;
      e.preventDefault(); endTurn();
    } else if ((k === 's' || k === 'S') && S.phase === 'reward') { e.preventDefault(); pickReward(-1); }
    else if (k === 'n' || k === 'N') { e.preventDefault(); newRun(); }
  });

  function valid(s) {
    function ids(a) { return Array.isArray(a) && a.every(function (x) { return typeof x === 'string' && CARDS[x]; }); }
    if (!s || typeof s !== 'object' || typeof s.seed !== 'number' || typeof s.rngState !== 'number') return false;
    if (!ids(s.deck) || !s.deck.length || !ids(s.draw) || !ids(s.hand) || !ids(s.disc)) return false;
    if (!(s.hp >= 0 && s.hp <= MAX_HP) || !(s.energy >= 0 && s.energy <= 12) || !(s.block >= 0 && s.block <= 200)) return false;
    if (!(typeof s.enc === 'number' && s.enc >= 0 && s.enc < FOES.length && s.enc === Math.floor(s.enc))) return false;
    if (['play', 'reward', 'over', 'won'].indexOf(s.phase) < 0) return false;
    var e = s.enemy;
    if (!e || typeof e !== 'object' || !(e.hp >= 0 && e.hp <= FOES[s.enc].hp) || !(e.mhp === FOES[s.enc].hp) || !(e.block >= 0) || !(e.patIdx >= 0) || !(e.poison >= 0)) return false;
    if (s.phase === 'reward' && !ids(s.reward)) return false;
    if (s.over !== (s.phase === 'over' || s.phase === 'won')) return false;
    return true;
  }
  function boot() {
    var saved = store.get('state', null);
    if (valid(saved)) {
      S = saved;
      paint();
      if (S.over) {
        setStatus(S.won ? 'Run complete. Ten encounters cleared.' : 'Run over in encounter ' + (S.enc + 1) + '.');
        showResult(S.won);
      } else if (S.phase === 'reward') {
        setStatus('Victory. ' + (S.healNote || '') + 'Choose a card to add to your deck, or skip.');
      } else {
        var it = FOES[S.enc].pat[S.enemy.patIdx % FOES[S.enc].pat.length];
        setStatus('Encounter ' + (S.enc + 1) + ' of 10: ' + FOES[S.enc].name + '. Intent: ' + intentText(it) + '. Your turn.');
      }
    } else {
      newRun();
    }
  }

  window.__dd = {
    get state() { return S; },
    playCard: playCard, endTurn: endTurn, pickReward: pickReward, newRun: newRun,
    lose: loseRun, win: winRun, cards: CARDS, foes: FOES
  };
  boot();
})();
