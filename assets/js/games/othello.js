/* Othello · 1UP board game. No dependencies; talks only to window.UP + its own root.
   Rules implemented (World Othello Federation official rules):
   - 8x8 board. Black always moves first. The board opens with four discs in the centre:
     Black on d5 and e4, White on d4 and e5.
   - A move places a disc on an empty square so that one or more straight lines (across,
     down or diagonally) of the opponent's discs are outflanked between the new disc and
     another disc of the mover's colour. Every outflanked disc must be flipped.
   - If the player to move has no legal move, the turn is forfeited (pass) and the other
     player moves again; passing is never voluntary. The round ends when neither player
     can move (board full or not), and the player with more discs wins; 32-32 is a draw.
   - vs Computer: the human plays Black and moves first. Easy picks a random legal move,
     Medium is a greedy one-ply positional player with a small seeded variation, Hard runs
     alpha-beta negamax (depth 5, corner/edge weights + mobility) and solves the endgame
     exactly once ten or fewer squares are empty. 2 Players: pass-and-play.
   Sources: https://worldothello.org/about/about-othello/othello-rules/official-rules/english
            https://www.worldothello.org/application/files/9317/0153/2429/Othello-Brian-Rose.pdf */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="othello"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('othello');
  var N = 64;
  var DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  // Positional weights: corners 120, edges 10-20, X/C-squares negative.
  var WEIGHTS = [
    120, -30, 20, 10, 10, 20, -30, 120,
    -30, -50, -6, -6, -6, -6, -50, -30,
    20, -6, 4, 2, 2, 4, -6, 20,
    10, -6, 2, 0, 0, 2, -6, 10,
    10, -6, 2, 0, 0, 2, -6, 10,
    20, -6, 4, 2, 2, 4, -6, 20,
    -30, -50, -6, -6, -6, -6, -50, -30,
    120, -30, 20, 10, 10, 20, -30, 120
  ];
  var AI_WAIT = 300, END_WAIT = 520, FLIP = 210, STAG = 45;
  var SQ = (function () {
    var a = [], i;
    for (i = 0; i < N; i++) a.push('abcdefgh'.charAt(i % 8) + (Math.floor(i / 8) + 1));
    return a;
  })();

  /* ---------- pure rules ---------- */
  function zeros() {
    var a = [], i;
    for (i = 0; i < N; i++) a.push(0);
    return a;
  }
  function initialBoard() {
    var b = zeros();
    b[35] = 1; // d5 Black
    b[28] = 1; // e4 Black
    b[27] = 2; // d4 White
    b[36] = 2; // e5 White
    return b;
  }
  // Discs that would flip if player p placed on idx; null when the square is not legal.
  function flipsAt(b, idx, p) {
    if (b[idx]) return null;
    var r0 = (idx / 8) | 0, c0 = idx & 7, out = null, o = 3 - p, d, k;
    for (d = 0; d < 8; d++) {
      var dr = DIRS[d][0], dc = DIRS[d][1], r = r0 + dr, c = c0 + dc, line = null;
      while (r >= 0 && r < 8 && c >= 0 && c < 8 && b[r * 8 + c] === o) {
        if (!line) line = [];
        line.push(r * 8 + c);
        r += dr;
        c += dc;
      }
      if (line && r >= 0 && r < 8 && c >= 0 && c < 8 && b[r * 8 + c] === p) {
        if (!out) out = [];
        for (k = 0; k < line.length; k++) out.push(line[k]);
      }
    }
    return out;
  }
  function legalMoves(b, p) {
    var m = [], i;
    for (i = 0; i < N; i++) if (!b[i] && flipsAt(b, i, p)) m.push(i);
    return m;
  }
  function counts(b) {
    var a = 0, c = 0, i;
    for (i = 0; i < N; i++) {
      if (b[i] === 1) a++;
      else if (b[i] === 2) c++;
    }
    return [a, c];
  }
  function diskDiff(b, p) {
    var c = counts(b);
    return p === 1 ? c[0] - c[1] : c[1] - c[0];
  }
  function emptiesOf(b) {
    var n = 0, i;
    for (i = 0; i < N; i++) if (!b[i]) n++;
    return n;
  }

  /* ---------- computer opponent ---------- */
  function hashOf(b, p) {
    var h = 2166136261, i;
    for (i = 0; i < N; i++) {
      h ^= b[i] + i * 3 + 1;
      h = Math.imul(h, 16777619);
    }
    h ^= p * 7919;
    return h >>> 0;
  }
  function evaluate(b, me) {
    var opp = 3 - me, s = 0, i, v;
    for (i = 0; i < N; i++) {
      v = b[i];
      if (v === me) s += WEIGHTS[i];
      else if (v === opp) s -= WEIGHTS[i];
    }
    return s + (legalMoves(b, me).length - legalMoves(b, opp).length) * 4;
  }
  function terminal(b, p) { return diskDiff(b, p) * 1000; }
  function byWeight(a, c) { return WEIGHTS[c] - WEIGHTS[a]; }
  // Negamax with alpha-beta; a pass keeps the same depth and negates the score.
  function negamax(b, p, depth, alpha, beta, passed) {
    var moves = legalMoves(b, p), i, k;
    if (!moves.length) {
      if (passed) return terminal(b, p);
      return -negamax(b, 3 - p, depth, -beta, -alpha, true);
    }
    if (depth <= 0) return evaluate(b, p);
    moves.sort(byWeight);
    var best = -Infinity;
    for (i = 0; i < moves.length; i++) {
      var m = moves[i], f = flipsAt(b, m, p);
      b[m] = p;
      for (k = 0; k < f.length; k++) b[f[k]] = p;
      var s = -negamax(b, 3 - p, depth - 1, -beta, -alpha, false);
      for (k = 0; k < f.length; k++) b[f[k]] = 3 - p;
      b[m] = 0;
      if (s > best) best = s;
      if (s > alpha) alpha = s;
      if (alpha >= beta) break;
    }
    return best;
  }
  function yieldNow() { return new Promise(function (resolve) { setTimeout(resolve, 0); }); }
  // Root moves are searched one per task so the main thread can paint and handle input between them.
  async function hardMove(b, p, alive) {
    var empties = emptiesOf(b), depth = empties <= 10 ? empties : 5;
    var moves = legalMoves(b, p), i, k;
    if (!moves.length) return -1;
    moves.sort(byWeight);
    var best = -Infinity, choice = moves[0];
    for (i = 0; i < moves.length; i++) {
      if (alive && !alive()) return -1;
      if (i > 0) await yieldNow();
      if (alive && !alive()) return -1;
      var m = moves[i], f = flipsAt(b, m, p);
      b[m] = p;
      for (k = 0; k < f.length; k++) b[f[k]] = p;
      var s = -negamax(b, 3 - p, depth - 1, -Infinity, Infinity, false);
      for (k = 0; k < f.length; k++) b[f[k]] = 3 - p;
      b[m] = 0;
      if (s > best) { best = s; choice = m; }
    }
    return choice;
  }
  function easyMove(b, p) {
    var moves = legalMoves(b, p);
    return moves.length ? moves[hashOf(b, p) % moves.length] : -1;
  }
  function mediumMove(b, p) {
    var moves = legalMoves(b, p), i, k;
    if (!moves.length) return -1;
    var seed = hashOf(b, p), best = -Infinity, choice = moves[0];
    for (i = 0; i < moves.length; i++) {
      var m = moves[i], f = flipsAt(b, m, p);
      b[m] = p;
      for (k = 0; k < f.length; k++) b[f[k]] = p;
      var s = evaluate(b, p) + ((((seed ^ Math.imul(m + 1, 2654435761)) >>> 0) % 1000) / 1000) * 18;
      for (k = 0; k < f.length; k++) b[f[k]] = 3 - p;
      b[m] = 0;
      if (s > best) { best = s; choice = m; }
    }
    return choice;
  }
  function aiPick(b, p, lv, alive) {
    if (lv === 'hard') return hardMove(b, p, alive);
    if (lv === 'easy') return Promise.resolve(easyMove(b, p));
    return Promise.resolve(mediumMove(b, p));
  }

  /* ---------- DOM ---------- */
  function $(s) { return root.querySelector(s); }
  function $all(s) { return Array.prototype.slice.call(root.querySelectorAll(s)); }
  var el = {
    board: $('[data-board]'),
    cells: $all('.ot-cell'),
    overlay: $('[data-overlay]'),
    status: $('[data-status]'),
    cb: $('[data-cb]'), cw: $('[data-cw]'), rec: $('[data-rec]'),
    hintsBtn: $('[data-hints]'),
    modes: $all('[data-mode]'),
    levels: $all('[data-level]'),
    levelWrap: $('[data-levels]'),
    newBtn: $('[data-new]'),
    resetBtn: $('[data-reset]')
  };

  var mode = 'cpu', level = 'medium';
  var scores = { cpu: { w: 0, d: 0, l: 0 }, pvp: { w: 0, d: 0, l: 0 } };
  var board = initialBoard();
  var shown = zeros();
  var turn = 1, over = false, winner = 0, lock = false, hints = true;
  var pending = 0, gen = 0, resultToken = 0, resultShown = false, aiJob = 0;

  /* Per-level vs-Computer records for the leaderboard. The old combined record
     migrates once into the current level so existing history is not lost. */
  function ensureLb() {
    var cur = store.get('lb', null), src = store.get('lbSrc', null);
    var s = { w: scores.cpu.w, d: scores.cpu.d, l: scores.cpu.l };
    if (!cur || typeof cur !== 'object' || Array.isArray(cur) || !src || typeof src !== 'object' || src.w !== s.w || src.d !== s.d || src.l !== s.l) {
      cur = {};
      cur[level] = { w: s.w, d: s.d, l: s.l };
      store.set('lb', cur);
      store.set('lbSrc', { w: s.w, d: s.d, l: s.l });
    }
    return cur;
  }
  function hudRecord() {
    if (mode !== 'cpu') return scores.pvp;
    ensureLb();
    return UP.lbLocal.get(store, 'lb', level) || { w: 0, d: 0, l: 0 };
  }
  function syncLbSrc() { store.set('lbSrc', { w: scores.cpu.w, d: scores.cpu.d, l: scores.cpu.l }); }
  function levelLabel() { return level.charAt(0).toUpperCase() + level.slice(1); }

  function pause(ms) { return UP.reducedMotion() ? 0 : ms; }
  function setStatus(text) { el.status.textContent = text; }

  function render(anim) {
    var showLegal = !over && (mode === 'pvp' || turn === 1);
    var legalSet = {}, i;
    if (showLegal) {
      var lm = legalMoves(board, turn);
      for (i = 0; i < lm.length; i++) legalSet[lm[i]] = true;
    }
    var oldLast = anim && anim.placed >= 0 ? el.board.querySelectorAll('.ot-disc.is-last') : null;
    if (oldLast) for (i = 0; i < oldLast.length; i++) oldLast[i].classList.remove('is-last');
    for (i = 0; i < N; i++) {
      var v = board[i], cell = el.cells[i];
      if (shown[i] !== v) {
        shown[i] = v;
        cell.replaceChildren();
        cell.classList.remove('is-b', 'is-w');
        if (v) {
          var disc = document.createElement('i');
          disc.setAttribute('aria-hidden', 'true');
          disc.className = 'ot-disc ot-disc--' + (v === 1 ? 'b' : 'w');
          if (anim && i === anim.placed) {
            disc.classList.add('is-new', 'is-last');
          }
          if (anim && anim.flips) {
            var fi = anim.flips.indexOf(i);
            if (fi >= 0) {
              disc.classList.add('is-flip');
              disc.style.animationDelay = (fi * STAG) + 'ms';
            }
          }
          cell.appendChild(disc);
          cell.classList.add(v === 1 ? 'is-b' : 'is-w');
        }
      }
      var legal = !!legalSet[i];
      cell.classList.toggle('is-legal', legal);
      cell.setAttribute('aria-label', SQ[i] + ', ' + (v === 1 ? 'black disc' : v === 2 ? 'white disc' : legal ? 'legal move for ' + (turn === 1 ? 'Black' : 'White') : 'empty'));
      cell.setAttribute('aria-disabled', legal && !lock ? 'false' : 'true');
    }
    var c = counts(board), sc = hudRecord();
    el.cb.textContent = String(c[0]);
    el.cw.textContent = String(c[1]);
    el.rec.textContent = sc.w + '\u2013' + sc.d + '\u2013' + sc.l;
    el.modes.forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-mode') === mode));
    });
    el.levels.forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-level') === level));
      btn.disabled = mode !== 'cpu';
    });
    el.levelWrap.classList.toggle('is-off', mode !== 'cpu');
    el.board.setAttribute('data-turn', String(turn));
  }
  function sync() { render(null); }
  function save() {
    store.set('state', { mode: mode, level: level, board: board.slice(), turn: turn });
  }
  function saveScores() { store.set('scores', scores); }

  function turnText() {
    if (mode === 'cpu') return turn === 1 ? 'Your turn. Place a black disc.' : 'Computer thinking\u2026';
    return turn === 1 ? 'Black to play. Place a disc.' : 'White to play. Place a disc.';
  }
  function passText(passed, now) {
    var A = passed === 1 ? 'Black' : 'White', B = now === 1 ? 'Black' : 'White';
    if (mode === 'cpu') {
      if (passed === 1) return 'Black has no legal move and passes. ' + (now === 1 ? 'Your turn again.' : 'Computer plays again.');
      return 'White has no legal move and passes. Your turn.';
    }
    return A + ' has no legal move and passes. ' + B + ' plays again.';
  }
  function endText() {
    var c = counts(board), b = c[0], w = c[1];
    if (b === w) return 'Draw, ' + b + ' discs each.';
    if (mode === 'cpu') {
      return winner === 1 ? 'You win, ' + b + ' discs to ' + w + '.' : 'Computer wins, ' + w + ' discs to ' + b + '.';
    }
    return winner === 1 ? 'Black wins, ' + b + ' discs to ' + w + '.' : 'White wins, ' + w + ' discs to ' + b + '.';
  }
  function clearResult() {
    resultToken++;
    resultShown = false;
    el.overlay.replaceChildren();
  }

  /* ---------- result overlay ---------- */
  function showResult() {
    if (resultShown || !over) return;
    resultShown = true;
    var tok = ++resultToken, c = counts(board), b = c[0], w = c[1], sc = scores[mode];
    var kicker, title, text;
    if (b === w) {
      kicker = 'Draw';
      title = 'Level on discs.';
      text = 'Both colours finish with ' + b + ' discs.';
    } else if (mode === 'cpu') {
      kicker = winner === 1 ? 'You win' : 'Computer wins';
      title = winner === 1 ? 'Black takes the board.' : 'White takes the board.';
      text = winner === 1 ? 'You finish with ' + b + ' discs to ' + w + '.' : 'The computer finishes with ' + w + ' discs to ' + b + '.';
    } else {
      kicker = winner === 1 ? 'Black wins' : 'White wins';
      title = winner === 1 ? 'Black takes the board.' : 'White takes the board.';
      text = winner === 1 ? 'Black finishes with ' + b + ' discs to ' + w + '.' : 'White finishes with ' + w + ' discs to ' + b + '.';
    }
    var lbResult, lrec = null;
    if (mode === 'cpu') {
      ensureLb();
      lrec = UP.lbLocal.get(store, 'lb', level) || { w: 0, d: 0, l: 0 };
      lbResult = {
        metric: { label: 'Wins', value: lrec.w, display: String(lrec.w), hi: true },
        variant: 'vs Computer · ' + levelLabel(),
        details: [['Record', lrec.w + 'W \u00B7 ' + lrec.d + 'D \u00B7 ' + lrec.l + 'L'], ['Last game', 'You ' + b + ' \u2013 ' + w + ' Computer']],
        outcome: winner === 1 ? 'win' : winner === 2 ? 'loss' : 'draw',
        excluded: false
      };
    } else {
      lbResult = { excluded: true, outcome: 'neutral' };
    }
    UP.result({
      mount: el.overlay,
      kicker: kicker,
      title: title,
      text: text,
      result: lbResult,
      stats: [
        [mode === 'cpu' ? 'Your discs' : 'Black discs', String(b)],
        [mode === 'cpu' ? 'Computer discs' : 'White discs', String(w)],
        ['Record', (mode === 'cpu' ? lrec : sc).w + 'W \u00B7 ' + (mode === 'cpu' ? lrec : sc).d + 'D \u00B7 ' + (mode === 'cpu' ? lrec : sc).l + 'L']
      ],
      actions: [
        { id: 'again', label: 'New round', kind: 'primary' },
        { id: 'view', label: 'View board', kind: 'secondary' }
      ]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      resultShown = false;
      if (id === 'again') { newRound(true); return; }
      focusCell(firstLegal());
    });
  }

  /* ---------- game flow ---------- */
  function finish(skipScore) {
    over = true;
    lock = true;
    var c = counts(board), b = c[0], w = c[1];
    winner = b > w ? 1 : w > b ? 2 : 0;
    if (!skipScore) {
      var sc = scores[mode];
      if (mode === 'cpu') ensureLb();
      if (winner === 1) sc.w++;
      else if (!winner) sc.d++;
      else sc.l++;
      saveScores();
      if (mode === 'cpu') { UP.lbLocal.add(store, 'lb', level, winner === 1 ? 'win' : winner === 2 ? 'loss' : 'draw'); syncLbSrc(); }
    }
    render(null);
    setStatus(endText());
    save();
    if (!skipScore) UP.sfx(!winner ? 'move' : mode === 'cpu' && winner === 2 ? 'lose' : 'win');
    var g = gen, t = pause(END_WAIT);
    resultShown = false;
    if (t === 0) { showResult(); return; }
    setTimeout(function () { if (g === gen) showResult(); }, t);
  }

  function aiTurn(g) {
    pending = 0;
    if (over || mode !== 'cpu' || turn !== 2) { sync(); return; }
    var my = ++aiJob;
    var alive = function () { return g === gen; };
    aiPick(board, 2, level, alive).then(function (idx) {
      if (my === aiJob) aiJob = 0;
      if (g !== gen || over || mode !== 'cpu' || turn !== 2) return;
      if (idx < 0) { sync(); return; }
      lock = false;
      place(idx, 2);
    });
  }

  function scheduleAI(wait, note) {
    var g = ++gen;
    lock = true;
    setStatus(note || 'Computer thinking\u2026');
    sync();
    if (wait <= 0) { aiTurn(g); return; }
    pending = setTimeout(function () {
      if (g !== gen) return;
      pending = 0;
      lock = false;
      aiTurn(g);
    }, wait);
  }

  function place(idx, p) {
    var flips = flipsAt(board, idx, p);
    if (!flips) return false;
    var k;
    board[idx] = p;
    for (k = 0; k < flips.length; k++) board[flips[k]] = p;
    turn = 3 - p;
    var passed = 0;
    if (!legalMoves(board, turn).length) {
      if (legalMoves(board, p).length) {
        passed = turn;
        turn = p;
      } else {
        lock = true;
        render({ placed: idx, flips: flips });
        finish(false);
        return true;
      }
    }
    lock = true;
    render({ placed: idx, flips: flips });
    save();
    UP.sfx(passed ? 'ok' : 'move');
    var note = passed ? passText(passed, turn) : '';
    var settle = FLIP + Math.min(flips.length, 8) * STAG;
    if (mode === 'cpu' && turn === 2) {
      scheduleAI(pause(settle + AI_WAIT), note);
      return true;
    }
    setStatus(note || turnText());
    var g = gen, d = pause(settle);
    if (d === 0) { lock = false; sync(); return true; }
    pending = setTimeout(function () {
      if (g !== gen) return;
      pending = 0;
      lock = false;
      sync();
    }, d);
    return true;
  }

  function humanInput(idx) {
    if (over || lock || pending) return;
    if (!(idx >= 0 && idx < N)) return;
    if (mode === 'cpu' && turn !== 1) return;
    if (!flipsAt(board, idx, turn)) return;
    place(idx, turn);
  }

  function newRound(focus) {
    gen++;
    if (pending) { clearTimeout(pending); pending = 0; }
    clearResult();
    board = initialBoard();
    turn = 1;
    over = false;
    winner = 0;
    lock = false;
    render(null);
    save();
    setStatus(turnText());
    if (focus) focusCell(firstLegal());
  }

  /* ---------- persistence ---------- */
  function validState(s) {
    if (!s || (s.mode !== 'cpu' && s.mode !== 'pvp')) return false;
    if (s.level !== 'easy' && s.level !== 'medium' && s.level !== 'hard') return false;
    if (!Array.isArray(s.board) || s.board.length !== N) return false;
    for (var i = 0; i < N; i++) if (s.board[i] !== 0 && s.board[i] !== 1 && s.board[i] !== 2) return false;
    return s.turn === 1 || s.turn === 2;
  }
  function load() {
    var s = store.get('scores', null);
    if (s && typeof s === 'object') {
      ['cpu', 'pvp'].forEach(function (m) {
        var o = s[m];
        if (o && typeof o === 'object') {
          ['w', 'd', 'l'].forEach(function (k) {
            scores[m][k] = Math.max(0, Math.floor(Number(o[k]) || 0));
          });
        }
      });
    }
    hints = store.get('hints', true) !== false;
    root.classList.toggle('ot-nohints', !hints);
    el.hintsBtn.setAttribute('aria-pressed', String(hints));
    var st = store.get('state', null);
    if (!validState(st)) {
      board = initialBoard();
      turn = 1;
      render(null);
      setStatus(turnText());
      return;
    }
    mode = st.mode;
    level = st.level;
    board = st.board.slice();
    turn = st.turn;
    var m1 = legalMoves(board, 1).length, m2 = legalMoves(board, 2).length;
    if (!m1 && !m2) { render(null); finish(true); return; }
    var note = '';
    if (!(turn === 1 ? m1 : m2)) {
      var passed = turn;
      turn = 3 - turn;
      note = passText(passed, turn);
    }
    render(null);
    if (mode === 'cpu' && turn === 2) {
      scheduleAI(pause(AI_WAIT), note);
      return;
    }
    setStatus(note || turnText());
  }

  /* ---------- focus + events ---------- */
  function focusCell(i) {
    for (var k = 0; k < N; k++) el.cells[k].tabIndex = k === i ? 0 : -1;
    try { el.cells[i].focus({ preventScroll: true }); } catch (e) { el.cells[i].focus(); }
  }
  function firstLegal() {
    var m = legalMoves(board, mode === 'pvp' ? turn : 1);
    return m.length ? m[0] : 0;
  }
  function toggleHints() {
    hints = !hints;
    root.classList.toggle('ot-nohints', !hints);
    el.hintsBtn.setAttribute('aria-pressed', String(hints));
    store.set('hints', hints);
    UP.sfx('tap');
  }

  el.board.addEventListener('click', function (e) {
    var b = e.target.closest('.ot-cell');
    if (b) humanInput(Number(b.getAttribute('data-i')));
  });
  el.board.addEventListener('focusin', function (e) {
    var b = e.target.closest('.ot-cell');
    if (!b) return;
    var i = Number(b.getAttribute('data-i'));
    for (var k = 0; k < N; k++) el.cells[k].tabIndex = k === i ? 0 : -1;
  });
  el.board.addEventListener('keydown', function (e) {
    var b = e.target.closest('.ot-cell');
    if (!b) return;
    var i = Number(b.getAttribute('data-i')), r = (i / 8) | 0, c = i & 7, n = -1;
    if (e.key === 'ArrowLeft') n = r * 8 + (c + 7) % 8;
    else if (e.key === 'ArrowRight') n = r * 8 + (c + 1) % 8;
    else if (e.key === 'ArrowUp') n = ((r + 7) % 8) * 8 + c;
    else if (e.key === 'ArrowDown') n = ((r + 1) % 8) * 8 + c;
    if (n >= 0) { e.preventDefault(); focusCell(n); }
  });

  el.modes.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var m = btn.getAttribute('data-mode');
      if (m === mode) return;
      mode = m;
      UP.sfx('tap');
      newRound(false);
    });
  });
  el.levels.forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (mode !== 'cpu') return;
      var lv = btn.getAttribute('data-level');
      if (lv === level) return;
      level = lv;
      UP.sfx('tap');
      newRound(false);
    });
  });
  el.newBtn.addEventListener('click', function () {
    UP.sfx('tap');
    newRound(false);
  });
  el.resetBtn.addEventListener('click', function () {
    scores[mode] = { w: 0, d: 0, l: 0 };
    saveScores();
    if (mode === 'cpu') {
      var lrec = store.get('lb', null);
      if (lrec && typeof lrec === 'object') {
        lrec.easy = { w: 0, d: 0, l: 0 }; lrec.medium = { w: 0, d: 0, l: 0 }; lrec.hard = { w: 0, d: 0, l: 0 };
        store.set('lb', lrec);
        syncLbSrc();
      }
    }
    UP.sfx('tap');
    render(null);
  });
  el.hintsBtn.addEventListener('click', toggleHints);

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if ((e.key === 'h' || e.key === 'H') && !e.repeat) {
      e.preventDefault();
      toggleHints();
    }
  });

  /* Internal test hook: true once any scheduled or running computer turn has settled. */
  window.__otIdle = function () { return !pending && !aiJob && (over || !lock); };

  load();
})();
