/* World Conquest · 1UP. Compact Risk-style game on a fixed 12-territory map (Voronoi cells,
   neighbours read from the view's data attributes). Player (blue, flat) against the computer
   (rust, hatched). Turn phases: reinforce (3 troops, or 1 per 3 territories), attack (tap your
   territory with 2+ troops, then an adjacent enemy), fortify (one move between your own
   neighbours, or skip). Battles: attacker rolls up to 3 dice, defender up to 2; highest dice are
   paired, ties go to the defender, the lower die loses a troop. A territory falls at 0 troops and
   the attacker moves all but one troop in. Take all 12 territories to win. State and win count
   are saved in UP.store after every action; an interrupted computer turn resumes on load. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="world-conquest"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('world-conquest');
  var N = 12, PHASES = ['reinforce', 'attack', 'fortify', 'ai', 'won', 'lost'];
  var terEls = Array.prototype.slice.call(root.querySelectorAll('[data-wc-ter]'));
  var hatchEls = Array.prototype.slice.call(root.querySelectorAll('[data-wc-hatch]'));
  var badgeEls = Array.prototype.slice.call(root.querySelectorAll('[data-wc-badge]'));
  var NAME = [], ADJ = [];
  terEls.forEach(function (t, i) { NAME[i] = t.getAttribute('data-name'); ADJ[i] = t.getAttribute('data-nb').split(' ').map(Number); });
  var el = {
    count: root.querySelector('[data-wc-count]'), troops: root.querySelector('[data-wc-troops]'), wins: root.querySelector('[data-wc-wins]'),
    fresh: root.querySelector('[data-wc-new]'), dice: root.querySelector('[data-wc-dice]'), msg: root.querySelector('[data-wc-msg]'),
    act: root.querySelector('[data-wc-act]'), overlay: root.querySelector('[data-wc-overlay]')
  };
  var S = null, wins = Math.max(0, Math.floor(Number(store.get('wins', 0)) || 0));
  var gen = 0, aiTimer = 0, resultToken = 0, diceSig = '';
  var paintCache = { cls: [], aria: [], hatch: [], badge: [], txt: [], fs: [] };
  function setText(node, txt) { if (node && node.__wcTxt !== txt) { node.__wcTxt = txt; node.textContent = txt; } }

  /* ---------- helpers ---------- */
  function ownCount(who) { var c = 0; for (var i = 0; i < N; i++) if (S.own[i] === who) c++; return c; }
  function troopCount(who) { var c = 0; for (var i = 0; i < N; i++) if (S.own[i] === who) c += S.tr[i]; return c; }
  function adjacent(a, b) { return ADJ[a].indexOf(b) >= 0; }
  function hasEnemyNbr(i) { for (var k = 0; k < ADJ[i].length; k++) if (S.own[ADJ[i][k]] !== S.own[i]) return true; return false; }
  function canAttackFrom(i) { return S.own[i] === 1 && S.tr[i] >= 2 && hasEnemyNbr(i) && ADJ[i].some(function (j) { return S.own[j] === 2; }); }
  function hasAttack() { for (var i = 0; i < N; i++) if (canAttackFrom(i)) return true; return false; }
  function canFortifyFrom(i) { return S.own[i] === 1 && S.tr[i] >= 2 && ADJ[i].some(function (j) { return S.own[j] === 1; }); }
  function canFortify() { for (var i = 0; i < N; i++) if (canFortifyFrom(i)) return true; return false; }
  function say(t) { S.msg = t; }

  function fresh() {
    var order = [], i;
    for (i = 0; i < N; i++) order.push(i);
    for (i = N - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), tmp = order[i]; order[i] = order[j]; order[j] = tmp; }
    var own = [], tr = [];
    for (i = 0; i < N; i++) { tr.push(1); own.push(order.indexOf(i) < 6 ? 1 : 2); }
    return { v: 1, own: own, tr: tr, phase: 'reinforce', left: 3, sel: -1, turns: 1, dice: null, ai: null, msg: 'Your turn. You have 3 troops to place.' };
  }
  function valid(s) {
    if (!s || s.v !== 1 || !Array.isArray(s.own) || s.own.length !== N || !Array.isArray(s.tr) || s.tr.length !== N) return false;
    if (PHASES.indexOf(s.phase) < 0) return false;
    for (var i = 0; i < N; i++) {
      if (s.own[i] !== 1 && s.own[i] !== 2) return false;
      if (typeof s.tr[i] !== 'number' || s.tr[i] < 1 || s.tr[i] > 999 || s.tr[i] !== Math.floor(s.tr[i])) return false;
    }
    if (typeof s.left !== 'number' || s.left < 0 || s.left > 30) return false;
    if (typeof s.sel !== 'number' || s.sel < -1 || s.sel >= N) return false;
    if (typeof s.turns !== 'number' || s.turns < 1) return false;
    if (s.ai !== null && (typeof s.ai !== 'object' || ['reinforce', 'attack', 'fortify'].indexOf(s.ai.stage) < 0)) return false;
    if (s.phase === 'ai' && s.ai === null) return false;
    if (s.dice !== null && (!s.dice || !Array.isArray(s.dice.a) || !Array.isArray(s.dice.d))) return false;
    return true;
  }
  function load() {
    var s = store.get('state', null);
    S = valid(s) ? s : fresh();
    if (typeof S.msg !== 'string') S.msg = 'Your turn.';
    if (S.phase === 'ai' && (ownCount(1) === 0 || ownCount(2) === 0)) S = fresh();
  }
  function save() { if (S) store.set('state', S); }

  /* ---------- painting ---------- */
  function paintDice() {
    var d = S.dice, sig = d ? JSON.stringify(d) : '';
    if (sig === diceSig) return;
    diceSig = sig;
    el.dice.replaceChildren();
    if (!d) { var idle = document.createElement('span'); idle.className = 'wc-dice__idle'; idle.textContent = 'Battle dice appear here'; el.dice.appendChild(idle); return; }
    var atk = d.by === 1 ? 'You' : 'Computer', def = d.by === 1 ? 'Computer' : 'You', k;
    function label(t) { var s = document.createElement('span'); s.className = 'wc-dice__who'; s.textContent = t; return s; }
    function die(v, side, lost) {
      var b = document.createElement('span');
      var isPlayer = (side === 'a') === (d.by === 1);
      b.className = 'wc-die ' + (isPlayer ? 'wc-die--p' : 'wc-die--ai') + (lost ? ' is-lost' : '');
      b.textContent = String(v);
      b.setAttribute('aria-label', v + (lost ? ', lost' : ', won'));
      return b;
    }
    el.dice.appendChild(label(atk));
    for (k = 0; k < d.a.length; k++) el.dice.appendChild(die(d.a[k], 'a', d.la.indexOf(k) >= 0));
    var vs = document.createElement('span'); vs.className = 'wc-dice__vs'; vs.textContent = 'v'; el.dice.appendChild(vs);
    for (k = 0; k < d.d.length; k++) el.dice.appendChild(die(d.d[k], 'd', d.ld.indexOf(k) >= 0));
    el.dice.appendChild(label(def));
    var loses = document.createElement('span'); loses.className = 'wc-dice__loses'; loses.textContent = d.txt; el.dice.appendChild(loses);
  }
  function paint() {
    if (!S) return;
    var i;
    setText(el.count, ownCount(1) + '/' + N);
    setText(el.troops, String(troopCount(1)));
    setText(el.wins, String(wins));
    var over = S.phase === 'won' || S.phase === 'lost';
    var selOk = !over && (S.phase === 'attack' || S.phase === 'fortify');
    for (i = 0; i < N; i++) {
      var t = terEls[i], own = S.own[i], tr = S.tr[i], cls = 'wc-ter' + (own === 2 ? ' is-ai' : '');
      var src = selOk && ((S.phase === 'attack' && canAttackFrom(i)) || (S.phase === 'fortify' && canFortifyFrom(i)));
      var target = false;
      if (selOk && S.sel >= 0 && S.sel !== i && adjacent(S.sel, i)) {
        if (S.phase === 'attack') target = own === 2;
        else if (S.phase === 'fortify') target = own === 1;
      }
      if (src) cls += ' is-src';
      if (target) cls += ' is-target';
      if (selOk && S.sel === i) cls += ' is-sel';
      if (paintCache.cls[i] !== cls) { paintCache.cls[i] = cls; t.setAttribute('class', cls); }
      var aria = NAME[i] + ', ' + (own === 1 ? 'yours' : 'computer') + ', ' + tr + (tr === 1 ? ' troop' : ' troops') + (selOk && S.sel === i ? ', selected' : '') + '. Borders ' + ADJ[i].map(function (j) { return NAME[j]; }).join(', ') + '.';
      if (paintCache.aria[i] !== aria) { paintCache.aria[i] = aria; t.setAttribute('aria-label', aria); }
      if (paintCache.hatch[i] !== own) { paintCache.hatch[i] = own; hatchEls[i].classList.toggle('is-on', own === 2); }
      var b = badgeEls[i], bCls = 'wc-badge' + (own === 2 ? ' is-a' : '') + (selOk && S.sel === i ? ' is-sel' : '');
      if (paintCache.badge[i] !== bCls) { paintCache.badge[i] = bCls; b.setAttribute('class', bCls); }
      var bTxt = String(tr);
      if (paintCache.txt[i] !== bTxt) { paintCache.txt[i] = bTxt; b.lastChild.textContent = bTxt; }
      var bFs = bTxt.length > 2 ? '8.5' : '11.5';
      if (paintCache.fs[i] !== bFs) { paintCache.fs[i] = bFs; b.lastChild.setAttribute('font-size', bFs); }
    }
    paintDice();
    setText(el.msg, S.msg);
    var label = 'End attacks', dis = false;
    if (S.phase === 'reinforce') { dis = true; label = 'Place ' + S.left + (S.left === 1 ? ' troop' : ' troops'); }
    else if (S.phase === 'fortify') label = canFortify() ? 'Skip fortify' : 'End turn';
    else if (S.phase === 'ai') { dis = true; label = 'Computer turn'; }
    else if (over) { dis = true; label = 'Game over'; }
    setText(el.act, label);
    if (el.act.disabled !== dis) el.act.disabled = dis;
  }

  /* ---------- battles ---------- */
  function roll(n) { var out = []; for (var k = 0; k < n; k++) out.push(1 + Math.floor(Math.random() * 6)); return out; }
  function battle(src, dst, who) {
    var a = roll(Math.min(3, S.tr[src] - 1)), d = roll(Math.min(2, S.tr[dst]));
    var order = function (arr) { return arr.map(function (v, i) { return i; }).sort(function (x, y) { return arr[y] - arr[x]; }); };
    var ia = order(a), id = order(d), la = [], ld = [], al = 0, dl = 0, k, pairs = Math.min(a.length, d.length);
    for (k = 0; k < pairs; k++) { if (a[ia[k]] > d[id[k]]) { dl++; ld.push(id[k]); } else { al++; la.push(ia[k]); } }
    S.tr[src] -= al; S.tr[dst] -= dl;
    var atk = who === 1 ? 'You' : 'Computer', defl = who === 1 ? 'computer' : 'you';
    var conquered = false, moved = 0;
    if (S.tr[dst] <= 0) {
      conquered = true; moved = S.tr[src] - 1; S.tr[dst] = moved; S.tr[src] = 1; S.own[dst] = S.own[src];
    }
    var dtxt = al && dl ? (al === dl ? 'each loses ' + al : atk + ' loses ' + al + ', ' + defl + ' loses ' + dl) : dl ? defl + ' loses ' + dl : al ? atk + ' loses ' + al : 'no losses';
    dtxt = dtxt.charAt(0).toUpperCase() + dtxt.slice(1) + '.';
    S.dice = { a: a, d: d, la: la, ld: ld, by: who, txt: dtxt };
    var text = conquered ? atk + ' take' + (who === 1 ? '' : 's') + ' ' + NAME[dst] + ' and move' + (who === 1 ? '' : 's') + ' ' + moved + ' in. ' : '';
    text += al || dl ? atk + ' lose' + (who === 1 ? '' : 's') + ' ' + al + ', ' + defl + ' lose' + (defl === 'you' ? '' : 's') + ' ' + dl + '.' : 'No troops lost.';
    if (who === 1) {
      if (conquered) S.sel = S.tr[dst] >= 2 ? dst : -1;
      else S.sel = S.tr[src] >= 2 ? src : -1;
    }
    return { captured: conquered, al: al, dl: dl, text: text };
  }

  /* ---------- results ---------- */
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function showResult(won, silent) {
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: won ? 'Map conquered' : 'Last territory lost',
      title: won ? 'You rule all 12 territories.' : 'The computer takes the map.',
      text: won ? 'Every territory is yours after ' + S.turns + (S.turns === 1 ? ' turn' : ' turns') + '.' : 'The computer broke through on turn ' + S.turns + '.',
      stats: [['Turns', String(S.turns)], ['Territories', ownCount(1) + '/' + N], ['Wins', String(wins)]],
      actions: [{ id: 'new', label: won ? 'Play again' : 'Try again', kind: 'primary' }, { id: 'view', label: 'Review map', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'new') newGame();
      else { say('Map under review. Press New game to play again.'); save(); paint(); }
    });
  }
  function checkEnd() {
    if (ownCount(2) === 0) {
      S.phase = 'won'; S.sel = -1; wins++; store.set('wins', wins);
      save(); paint(); UP.sfx('win');
      say('You rule all 12 territories.');
      showResult(true);
      return true;
    }
    if (ownCount(1) === 0) {
      S.phase = 'lost'; S.sel = -1; S.ai = null;
      save(); paint(); UP.sfx('lose');
      say('The computer takes the last territory.');
      showResult(false);
      return true;
    }
    return false;
  }
  function newGame() {
    gen++; clearTimeout(aiTimer); clearResult();
    S = fresh(); save(); paint(); UP.sfx('tap');
    var first = S.own.indexOf(1);
    try { terEls[first].focus({ preventScroll: true }); } catch (e) {}
  }

  /* ---------- player turn ---------- */
  function tap(i) {
    if (!S) return;
    if (S.phase === 'won' || S.phase === 'lost') { say('The game is over. Press New game to play again.'); paint(); return; }
    if (S.phase === 'ai') { say('Wait for the computer to finish its turn.'); paint(); return; }
    if (S.phase === 'reinforce') {
      if (S.own[i] !== 1) { say('Place troops on your own territories only.'); UP.sfx('bad'); paint(); return; }
      S.tr[i]++; S.left--; UP.sfx('tap');
      if (S.left <= 0) {
        S.left = 0; S.sel = -1;
        if (!hasAttack()) { S.phase = 'fortify'; say('No attacks available. Make a fortify move or end your turn.'); }
        else { S.phase = 'attack'; say('Attack: tap one of your territories with 2 or more troops, then a neighbouring enemy.'); }
      } else say('Placed. ' + S.left + (S.left === 1 ? ' troop' : ' troops') + ' left to place.');
      save(); paint(); return;
    }
    if (S.phase === 'attack') {
      if (S.own[i] === 1) {
        if (S.sel === i) { S.sel = -1; say('Selection cleared.'); UP.sfx('tap'); paint(); return; }
        if (S.tr[i] < 2) { S.sel = -1; say(NAME[i] + ' has only 1 troop. It needs at least 2 to attack.'); UP.sfx('bad'); paint(); return; }
        S.sel = i; UP.sfx('tap');
        say(NAME[i] + ' (' + S.tr[i] + ' troops) selected. Tap a dashed enemy territory next to it, or press End attacks.');
        paint(); return;
      }
      if (S.sel < 0) { say('Select one of your territories first, then tap a neighbouring enemy.'); UP.sfx('bad'); paint(); return; }
      if (!adjacent(S.sel, i)) { say(NAME[i] + ' does not border ' + NAME[S.sel] + '. Pick a neighbouring enemy.'); UP.sfx('bad'); paint(); return; }
      var res = battle(S.sel, i, 1);
      if (checkEnd()) return;
      if (!hasAttack()) { S.phase = 'fortify'; S.sel = -1; say(res.text + ' No attacks left. Fortify or end your turn.'); }
      else say(res.text + ' Attack again from a dashed source, or press End attacks.');
      UP.sfx(res.captured ? 'ok' : res.al ? 'bad' : 'move');
      save(); paint(); return;
    }
    if (S.phase === 'fortify') {
      if (S.own[i] !== 1) { say('Fortify moves troops between two of your own territories.'); UP.sfx('bad'); paint(); return; }
      if (S.sel === i) { S.sel = -1; say('Selection cleared. Pick another territory or skip fortify.'); UP.sfx('tap'); paint(); return; }
      if (S.sel < 0) {
        if (S.tr[i] < 2) { say(NAME[i] + ' has only 1 troop and cannot spare any.'); UP.sfx('bad'); paint(); return; }
        S.sel = i; UP.sfx('tap');
        say(NAME[i] + ' selected. Tap a neighbouring territory of yours to move ' + (S.tr[i] - 1) + (S.tr[i] - 1 === 1 ? ' troop' : ' troops') + ' there.');
        paint(); return;
      }
      if (!adjacent(S.sel, i)) { say(NAME[i] + ' does not border ' + NAME[S.sel] + '.'); UP.sfx('bad'); paint(); return; }
      var n = S.tr[S.sel] - 1;
      S.tr[i] += n; S.tr[S.sel] = 1; S.sel = -1;
      UP.sfx('move');
      S.msg = 'Moved ' + n + (n === 1 ? ' troop' : ' troops') + ' to ' + NAME[i] + '.';
      endPlayerTurn(); return;
    }
  }
  function act() {
    if (!S) return;
    if (S.phase === 'attack') {
      S.phase = 'fortify'; S.sel = -1; UP.sfx('tap');
      say(canFortify() ? 'Fortify: pick a territory with 2 or more troops, then a neighbouring one. Or skip.' : 'No fortify move available. End your turn.');
      save(); paint(); return;
    }
    if (S.phase === 'fortify') { UP.sfx('tap'); endPlayerTurn(); }
  }
  function endPlayerTurn() {
    S.sel = -1; S.turns++;
    S.ai = { left: Math.max(3, Math.floor(ownCount(2) / 3)), stage: 'reinforce', attacks: 0 };
    S.phase = 'ai'; S.msg = 'Computer is thinking...';
    save(); paint();
    postAi();
  }

  /* ---------- computer turn ---------- */
  function postAi() {
    clearTimeout(aiTimer);
    var g = gen;
    aiTimer = setTimeout(function () { if (g !== gen) return; aiStep(); }, UP.reducedMotion() ? 50 : 650);
  }
  function aiReinforce() {
    var n = S.ai.left, i, k;
    while (n-- > 0) {
      var best = -1, bestSc = -1e9;
      for (i = 0; i < N; i++) {
        if (S.own[i] !== 2) continue;
        var fr = 0, threat = 0;
        for (k = 0; k < ADJ[i].length; k++) { var j = ADJ[i][k]; if (S.own[j] === 1) { fr++; threat += S.tr[j]; } }
        if (!fr && ownCount(2) > 1) continue;
        var sc = fr * 2 + threat - S.tr[i] * 1.5 + Math.random() * 0.6;
        if (sc > bestSc) { bestSc = sc; best = i; }
      }
      if (best < 0) { for (i = 0; i < N; i++) if (S.own[i] === 2) { best = i; break; } }
      S.tr[best]++;
    }
    S.ai.left = 0;
  }
  function aiAttackPick() {
    var best = null, bestSc = -1e9, need = ownCount(2) < ownCount(1) ? 0 : 1;
    for (var i = 0; i < N; i++) {
      if (S.own[i] !== 2 || S.tr[i] < 2) continue;
      for (var k = 0; k < ADJ[i].length; k++) {
        var j = ADJ[i][k];
        if (S.own[j] !== 1) continue;
        var d = S.tr[i] - S.tr[j];
        if (d < need) continue;
        var sc = d * 2 - S.tr[j] * 0.5 + Math.random() * 0.4;
        if (sc > bestSc) { bestSc = sc; best = [i, j]; }
      }
    }
    return best;
  }
  function aiFortify() {
    var i, k, best = -1, bestN = 0;
    for (i = 0; i < N; i++) {
      if (S.own[i] !== 2 || S.tr[i] < 2) continue;
      var front = false;
      for (k = 0; k < ADJ[i].length; k++) if (S.own[ADJ[i][k]] === 1) { front = true; break; }
      if (!front && S.tr[i] - 1 > bestN) { bestN = S.tr[i] - 1; best = i; }
    }
    if (best < 0) return;
    var dst = -1, dstN = 1e9;
    for (k = 0; k < ADJ[best].length; k++) {
      var j = ADJ[best][k];
      if (S.own[j] === 2 && hasEnemyNbr(j) && S.tr[j] < dstN) { dstN = S.tr[j]; dst = j; }
    }
    if (dst < 0) return;
    S.tr[dst] += S.tr[best] - 1; S.tr[best] = 1;
  }
  function endAiTurn() {
    S.phase = 'reinforce'; S.ai = null; S.sel = -1;
    S.left = Math.max(3, Math.floor(ownCount(1) / 3));
    S.msg = 'Your turn. You have ' + S.left + (S.left === 1 ? ' troop' : ' troops') + ' to place.';
    save(); paint();
  }
  function aiStep() {
    if (!S || S.phase !== 'ai') return;
    if (S.ai.stage === 'reinforce') {
      aiReinforce(); S.ai.stage = 'attack';
      save(); paint(); postAi(); return;
    }
    if (S.ai.stage === 'attack') {
      var pick = S.ai.attacks < 30 ? aiAttackPick() : null;
      if (!pick) {
        S.ai.stage = 'fortify'; save(); paint(); postAi(); return;
      }
      S.ai.attacks++;
      var res = battle(pick[0], pick[1], 2);
      if (checkEnd()) return;
      S.msg = res.text;
      save(); paint(); postAi(); return;
    }
    aiFortify();
    endAiTurn();
  }

  /* ---------- input ---------- */
  terEls.forEach(function (t, i) {
    t.addEventListener('click', function () { tap(i); });
    t.addEventListener('keydown', function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(i); }
    });
  });
  el.act.addEventListener('click', act);
  el.fresh.addEventListener('click', newGame);
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (e.key === 'n' || e.key === 'N') { e.preventDefault(); newGame(); }
  });

  window.__wc = { get state() { return S; }, names: NAME, adj: ADJ };

  load();
  paint();
  if (S.phase === 'won' || S.phase === 'lost') { S.msg = S.phase === 'won' ? 'You rule all 12 territories.' : 'The computer takes the map.'; paint(); showResult(S.phase === 'won', true); }
  else if (S.phase === 'ai') postAi();
})();
