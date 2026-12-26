(function () {
  'use strict';
  var root = document.querySelector('[data-game="codenames"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('codenames');
  var WORDS = 'APPLE RIVER TIGER CROWN PIANO GHOST HONEY CHESS TOWER BEACH CLOUD DREAM FLAME GLASS HEART IVORY JOKER KNIFE LEMON MAGIC NURSE OCEAN PEARL QUEEN ROBOT SUGAR TABLE UMBRELLA VOICE WHALE YACHT ZEBRA ANCHOR BRIDGE CANDLE DESERT ENGINE FOREST GARDEN HAMMER ISLAND JUNGLE KETTLE LADDER MARKET NEEDLE ORANGE PENCIL QUARTZ RIBBON SILVER TARGET VALLEY WINDOW ZIGZAG BAKERY CIRCUS DONKEY FALCON GOBLIN HAZEL IGLOO JASMINE KOALA LANTERN MIRROR NEBULA ORCHID PIRATE QUIVER ROCKET SADDLE TEMPLE VELVET WIZARD AMBER BAMBOO CARPET DRAGON EMERALD FEATHER GINGER HORIZON INSECT JACKET KERNEL LIZARD MAMMOTH NECTAR OCTOPUS PEBBLE QUICHE RAINBOW SPARROW TROPHY UNICORN VOLCANO WALNUT YELLOW ZODIAC ALMOND BUTTER COPPER DIAMOND EAGLE FOSSIL GRAVEL HELMET IRON JELLY KINGDOM LAGOON MARBLE NOODLE OYSTER PICKLE QUARRY RAVEN SANDAL THRONE URCHIN VIOLET WAGON YOGURT ZENITH ACORN BOTTLE CABBAGE DOLPHIN EFFORT FIDDLE GARLIC HICCUP INVENT JIGSAW KETCHUP LOBSTER NUGGET OYSTER PENGUIN QUILT RIBBON SPINACH TORNADO VACUUM WAFFLE YOGURT ZEPHYR'.split(' ');
  var SYMS = ['◆', '●', '■', '★'];
  var el = { red: root.querySelector('[data-cn-red]'), blue: root.querySelector('[data-cn-blue]'), turn: root.querySelector('[data-cn-turn]'), key: root.querySelector('[data-cn-key]'), board: root.querySelector('[data-cn-board]'), overlay: root.querySelector('[data-cn-overlay]'), status: root.querySelector('[data-cn-status]') };
  var S = null;
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function fresh() {
    var pool = WORDS.filter(function (w, i, a) { return a.indexOf(w) === i; }), words = shuffle(pool.slice()).slice(0, 25), colors = [];
    for (var i = 0; i < 25; i++) colors.push(i < 9 ? 0 : i < 17 ? 1 : i < 24 ? 2 : 3);
    shuffle(colors);
    return { words: words, colors: colors, revealed: new Array(25).fill(false), turn: 0, redLeft: 9, blueLeft: 8, winner: null, key: false, why: '' };
  }
  function save() { if (S) store.set('state', S); }
  function valid(s) {
    if (!s || !Array.isArray(s.words) || s.words.length !== 25 || !Array.isArray(s.colors) || s.colors.length !== 25 || !Array.isArray(s.revealed) || s.revealed.length !== 25) return false;
    var c = [0, 0, 0, 0]; for (var i = 0; i < 25; i++) { if (s.colors[i] < 0 || s.colors[i] > 3) return false; c[s.colors[i]]++; }
    return c[0] === 9 && c[1] === 8 && c[2] === 7 && c[3] === 1;
  }
  function load() { var s = store.get('state', null); if (valid(s)) { S = s; S.key = false; if (S.why !== 'assassin' && S.why !== 'agents') S.why = S.revealed.some(function (r, i) { return r && S.colors[i] === 3; }) ? 'assassin' : (S.winner !== null && S.winner !== undefined ? 'agents' : ''); } else S = fresh(); }
  function setStatus(t) { el.status.textContent = t || ''; }
  function teamName(t) { return t === 0 ? 'Red' : 'Blue'; }
  function paint() {
    el.red.textContent = String(S.redLeft); el.blue.textContent = String(S.blueLeft); el.turn.textContent = S.winner !== null ? (S.winner === 0 ? 'Red wins' : 'Blue wins') : teamName(S.turn);
    el.key.setAttribute('aria-pressed', String(!!S.key)); el.key.textContent = S.key ? 'Hide key' : 'Show key';
    var pb = root.querySelector('[data-cn-pass]'); if (pb) pb.disabled = S.winner !== null;
    el.board.classList.toggle('show-key', !!S.key);
    el.board.replaceChildren();
    for (var i = 0; i < 25; i++) {
      (function (k) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'cn-card' + (S.revealed[k] ? ' is-revealed' : ''); b.setAttribute('data-cn-i', String(k)); b.setAttribute('data-color', String(S.colors[k])); b.setAttribute('role', 'gridcell');
        b.textContent = S.words[k];
        var m = document.createElement('span'); m.className = 'cn-mark'; m.setAttribute('aria-hidden', 'true');
        m.textContent = S.revealed[k] || S.key ? SYMS[S.colors[k]] : '';
        b.appendChild(m);
        b.disabled = S.revealed[k] || S.winner !== null;
        b.setAttribute('aria-label', S.words[k] + (S.revealed[k] ? ', revealed ' + ['red agent', 'blue agent', 'bystander', 'assassin'][S.colors[k]] : S.key ? ', key says ' + ['red agent', 'blue agent', 'bystander', 'assassin'][S.colors[k]] : ', hidden'));
        b.addEventListener('click', function () { reveal(k); });
        el.board.appendChild(b);
      })(i);
    }
  }
  function reveal(i) {
    if (!S || S.winner !== null || S.revealed[i]) return;
    var c = S.colors[i]; S.revealed[i] = true; S.key = false;
    if (c === 3) { S.winner = 1 - S.turn; S.why = 'assassin'; setStatus('Assassin! ' + teamName(S.turn) + ' tapped the assassin. ' + teamName(S.winner) + ' wins.'); UP.sfx('lose'); save(); paint(); endGame('assassin'); return; }
    if (c === 0) S.redLeft--; else if (c === 1) S.blueLeft--;
    if (S.redLeft === 0) { S.winner = 0; S.why = 'agents'; setStatus('All red agents found. Red team wins!'); UP.sfx('ok'); save(); paint(); endGame('agents'); return; }
    if (S.blueLeft === 0) { S.winner = 1; S.why = 'agents'; setStatus('All blue agents found. Blue team wins!'); UP.sfx('ok'); save(); paint(); endGame('agents'); return; }
    if (c === S.turn) {
      UP.sfx('ok');
      setStatus('Correct. ' + teamName(S.turn) + ' agent. ' + teamName(S.turn) + ' keeps guessing, or say pass and switch teams.');
    } else {
      var tappedColor = c;
      S.turn = 1 - S.turn; UP.sfx('bad');
      setStatus((c === 2 ? 'Bystander.' : 'That was a ' + teamName(tappedColor) + ' agent.') + ' Turn passes to ' + teamName(S.turn) + '.');
    }
    save(); paint();
  }
  function endGame(why) {
    why = why || S.why || 'agents'; S.why = why; save();
    var w = S.winner;
    UP.result({ mount: el.overlay, result: { excluded: true }, kicker: 'Game over', title: teamName(w) + ' team wins.', text: why === 'assassin' ? 'The assassin was uncovered, so ' + teamName(1 - w) + ' loses.' : teamName(w) + ' found all of their agents first.', stats: [['Winner', teamName(w) + ' team'], ['Red left', String(S.redLeft)], ['Blue left', String(S.blueLeft)], ['Reason', why === 'assassin' ? 'Assassin' : 'All agents found']], actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'close', label: 'View board', kind: 'ghost' }] }).then(function (id) { if (id === 'again') newGame(); else el.overlay.replaceChildren(); });
  }
  function newGame() { el.overlay.replaceChildren(); S = fresh(); save(); paint(); setStatus('Red team starts. Spymaster: show the key, give a clue, then hide it again.'); }
  el.key.addEventListener('click', function () { if (S.winner !== null) return; S.key = !S.key; UP.sfx('tap'); paint(); setStatus(S.key ? 'Key visible. Guessers, look away.' : 'Key hidden. Guessers can tap a codename.'); });
  var passBtn = root.querySelector('[data-cn-pass]');
  if (passBtn) passBtn.addEventListener('click', function () { if (!S || S.winner !== null) return; var prev = S.turn; S.key = false; S.turn = 1 - S.turn; UP.sfx('tap'); save(); paint(); setStatus(teamName(prev) + ' passes. ' + teamName(S.turn) + ' to guess.'); });
  root.querySelector('[data-cn-new]').addEventListener('click', function () { UP.sfx('tap'); newGame(); });
  window.__cn = { get state() { return S; }, reveal: reveal, newGame: newGame };
  load(); paint();
  if (S.winner !== null && S.winner !== undefined) { setStatus(teamName(S.winner) + ' team wins.'); setTimeout(function () { endGame(S.why || 'agents'); }, 0); }
})();
