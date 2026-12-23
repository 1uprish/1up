/* Nerdle · 1UP number game (category: number). Classic 8-character Nerdle, 6 guesses.
   Rules (sources: nerdlegame.com/faqs.html, nerdlegame.com/games/classic-nerdle.html, nerdleverse
   order-of-operations blog, published answer 9/6*8=12):
   - Hidden equation: 8 characters from 0-9 + - * / =, one "=", a plain whole number to the right
     (no operators, no leading zeros, never negative) and a calculation to the left.
   - Each guess must be a true equation: whole numbers joined by single binary + - * /, no unary
     signs, no leading zeros, standard order of operations (* and / before + -, left to right for
     ties), evaluated exactly so 9/6*8=12 and 2-10+9=1 are valid. Division by zero is invalid. An
     invalid guess shakes, says why and costs no try.
   - Tiles: green = right symbol in the right place; purple = symbol appears in the equation but
     elsewhere; grey = no copies left. Duplicates are count-based (greens first, then purples left
     to right from the remaining answer counts). Every tile also shows ✓ / ↔ / ✕.
   - Commutative answers: same numbers, same operators and same answer in another order wins and
     the row is rewritten in the hidden order.
   - Answers: 8,500 bundled equations (assets/data/nerdle.json) that meet Nerdle's answer rules
     (no leading zeros, no lone zero or negative numbers) and are a little stricter: no zero
     operand on the left and every intermediate step a non-negative whole number (Nerdle's own
     answer list has included fraction-step equations such as 9/6*8=12, which stay valid guesses).
   - Daily derives from the local date (#1 = 1 Jan 2026); Practice is random and never repeats the
     previous or daily equation. Daily stats: played, wins, win %, streak, 1-6 distribution.
     Practice solved is counted separately. Progress and stats survive reloads. */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="nerdle"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('nerdle');

  var LEN = 8, MAX = 6, DATA_URL = '/assets/data/nerdle.json';
  var DAY0 = Date.UTC(2026, 0, 1) / 86400000;
  var DISP = { '*': '×', '/': '÷', '-': '−' };
  var MARK = ['✕', '↔', '✓'];
  var CLS = ['is-no', 'is-near', 'is-ok'];
  var EMO = ['⬛', '🟪', '🟩'];
  var RM = UP.reducedMotion();
  var KEYS = [
    ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6'], ['7', '7'],
    ['8', '8'], ['9', '9'], ['0', '0'],
    ['+', '+', 'Plus'], ['-', '−', 'Minus'], ['*', '×', 'Multiply'], ['/', '÷', 'Divide'],
    ['=', '=', 'Equals'], ['enter', 'Enter'], ['back', 'Del', 'Delete']
  ];

  var el = {
    board: root.querySelector('[data-board]'),
    keys: root.querySelector('[data-keys]'),
    msg: root.querySelector('[data-msg]'),
    status: root.querySelector('[data-status]'),
    overlay: root.querySelector('[data-overlay]'),
    cap: root.querySelector('[data-cap]'),
    capR: root.querySelector('[data-cap-r]'),
    streak: root.querySelector('[data-streak]'),
    winpct: root.querySelector('[data-winpct]'),
    modes: Array.prototype.slice.call(root.querySelectorAll('[data-mode]')),
    fresh: root.querySelector('[data-new]'),
    share: root.querySelector('[data-share]')
  };

  var answers = [];
  var ready = false;
  var mode = 'daily';
  var cur = null;             // { day?, answer, guesses: [string] }
  var input = '';
  var rows = [];
  var keyEls = {};
  var resultToken = 0, endTimer = 0, shakeTimer = 0;
  var stats = cleanStats(store.get('stats', null));

  /* ---------- pure helpers (deterministic) ---------- */
  function today() {
    var d = new Date();
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  }
  function puzzleNo() { return today() - DAY0 + 1; }
  function disp(s) {
    var out = '';
    for (var i = 0; i < s.length; i++) out += (DISP[s[i]] || s[i]);
    return out;
  }
  function hash32(n) {
    n = n | 0;
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
    n ^= n >>> 16;
    return n >>> 0;
  }
  /* Deterministic daily pick; walks from 1 Jan 2026 so consecutive days never repeat. */
  function dailyIndexFor(day) {
    var n = answers.length, i = hash32(DAY0) % n, d, x;
    if (day >= DAY0) {
      for (d = DAY0 + 1; d <= day; d++) {
        x = hash32(d) % n;
        if (n > 1 && x === i) x = (x + 1) % n;
        i = x;
      }
    } else {
      for (d = DAY0 - 1; d >= day; d--) {
        x = hash32(d) % n;
        if (n > 1 && x === i) x = (x + 1) % n;
        i = x;
      }
    }
    return i;
  }
  function gcd(a, b) {
    a = Math.abs(a); b = Math.abs(b);
    while (b) { var t = a % b; a = b; b = t; }
    return a || 1;
  }
  /* Validate one 8-character guess. Returns { ok: true } or { ok: false, msg }. */
  function classify(str) {
    if (typeof str !== 'string' || !str.length) return { ok: false, msg: 'Type an equation first.' };
    if (str.length < LEN) return { ok: false, msg: 'Needs 8 characters.' };
    if (str.length > LEN) return { ok: false, msg: 'Too many characters.' };
    if (!/^[0-9+\-*/=]+$/.test(str)) return { ok: false, msg: 'Use digits and + − × ÷ = only.' };
    var eq = str.indexOf('=');
    if (eq === -1) return { ok: false, msg: 'Needs one = sign.' };
    if (str.indexOf('=', eq + 1) !== -1) return { ok: false, msg: 'Only one = sign.' };
    var lhs = str.slice(0, eq), rhs = str.slice(eq + 1);
    if (!/^(0|[1-9][0-9]*)$/.test(rhs)) {
      return { ok: false, msg: /[0-9]/.test(rhs) && /^[0-9]+$/.test(rhs) ? 'No leading zeros in numbers.' : 'Right side must be a plain number.' };
    }
    if (!lhs) return { ok: false, msg: 'Left side must be a calculation.' };
    var tokens = [], num = '', i, c;
    for (i = 0; i < lhs.length; i++) {
      c = lhs[i];
      if (c >= '0' && c <= '9') { num += c; continue; }
      if (!num) return { ok: false, msg: 'Left side must be a calculation.' };
      if (num.length > 1 && num[0] === '0') return { ok: false, msg: 'No leading zeros in numbers.' };
      tokens.push(Number(num)); num = ''; tokens.push(c);
    }
    if (!num) return { ok: false, msg: 'Left side must be a calculation.' };
    if (num.length > 1 && num[0] === '0') return { ok: false, msg: 'No leading zeros in numbers.' };
    tokens.push(Number(num));
    if (tokens.length < 3) return { ok: false, msg: 'Left side must be a calculation.' };
    /* Exact rational evaluation: products and quotients first, then sums, left to right. */
    var totN = 0, totD = 1, curN = tokens[0], curD = 1, sign = 1, g;
    for (i = 1; i < tokens.length; i += 2) {
      var op = tokens[i], v = tokens[i + 1];
      if (op === '*') {
        curN *= v; g = gcd(curN, curD); curN /= g; curD /= g;
      } else if (op === '/') {
        if (v === 0) return { ok: false, msg: 'You can’t divide by zero.' };
        curD *= v; g = gcd(curN, curD); curN /= g; curD /= g;
      } else {
        totN = totN * curD + sign * curN * totD; totD *= curD;
        g = gcd(totN, totD); totN /= g; totD /= g;
        curN = v; curD = 1; sign = op === '+' ? 1 : -1;
      }
    }
    totN = totN * curD + sign * curN * totD; totD *= curD;
    if (totD !== 1 || totN !== Number(rhs)) return { ok: false, msg: 'That guess doesn’t compute.' };
    return { ok: true };
  }
  /* Wordle-style count-based marks: 2 = green, 1 = purple, 0 = grey. */
  function scoreGuess(guess, answer) {
    var res = [0, 0, 0, 0, 0, 0, 0, 0], need = {}, i, c;
    if (guess === answer) return [2, 2, 2, 2, 2, 2, 2, 2];
    for (i = 0; i < LEN; i++) {
      if (guess[i] === answer[i]) res[i] = 2;
      else need[answer[i]] = (need[answer[i]] || 0) + 1;
    }
    for (i = 0; i < LEN; i++) {
      if (res[i] === 2) continue;
      c = guess[i];
      if (need[c] > 0) { res[i] = 1; need[c]--; }
    }
    return res;
  }
  /* Canonical form under the real commutativity rules: additive terms may reorder,
     and factors joined by multiplication / division may reorder inside a term. */
  function signature(eq) {
    var eqPos = eq.indexOf('=');
    var lhs = eq.slice(0, eqPos), rhs = eq.slice(eqPos + 1);
    var parts = [], signs = [], cur = '', sgn = 1, i, ch;
    for (i = 0; i < lhs.length; i++) {
      ch = lhs[i];
      if ((ch === '+' || ch === '-') && cur.length) { parts.push(cur); signs.push(sgn); cur = ''; sgn = ch === '+' ? 1 : -1; }
      else if ((ch === '+' || ch === '-') && !cur.length) { sgn = ch === '+' ? 1 : -1; }
      else cur += ch;
    }
    if (cur.length) { parts.push(cur); signs.push(sgn); }
    var terms = parts.map(function (part, idx) {
      var toks = part.split(/([*/])/), nums = [], dens = [], mode = 1, j;
      for (j = 0; j < toks.length; j++) {
        if (j % 2 === 0) { if (toks[j] !== '') (mode > 0 ? nums : dens).push(toks[j]); }
        else if (toks[j] === '/') mode = -mode;
      }
      nums.sort(); dens.sort();
      return (signs[idx] < 0 ? '-' : '+') + nums.join('*') + '/' + dens.join('*');
    });
    terms.sort();
    return rhs + '|' + terms.join('|');
  }
  function commutes(guess, answer) {
    if (guess === answer) return true;
    if (!classify(guess).ok) return false;
    return signature(guess) === signature(answer);
  }
  function statusOf(s) {
    var out = { won: false, over: false, last: null };
    if (!s) return out;
    var n = s.guesses.length, i;
    if (n) {
      out.last = scoreGuess(s.guesses[n - 1], s.answer);
      for (i = 0; i < n; i++) if (s.guesses[i] === s.answer) out.won = true;
    }
    out.over = out.won || n >= MAX;
    return out;
  }

  /* ---------- storage ---------- */
  function cleanStats(s) {
    s = s && typeof s === 'object' ? s : {};
    var dist = Array.isArray(s.dist) && s.dist.length === MAX ? s.dist.map(function (n) { return Math.max(0, Math.floor(Number(n) || 0)); }) : [0, 0, 0, 0, 0, 0];
    var played = Math.max(0, Math.floor(Number(s.played) || 0));
    var wins = Math.min(played, Math.max(0, Math.floor(Number(s.wins) || 0)));
    return {
      played: played, wins: wins,
      streak: Math.max(0, Math.floor(Number(s.streak) || 0)),
      max: Math.max(0, Math.floor(Number(s.max) || 0)),
      dist: dist,
      practice: Math.max(0, Math.floor(Number(s.practice) || 0))
    };
  }
  function validState(s, daily) {
    if (!s || typeof s !== 'object') return false;
    if (typeof s.answer !== 'string' || answers.indexOf(s.answer) === -1) return false;
    if (!Array.isArray(s.guesses) || s.guesses.length > MAX) return false;
    for (var i = 0; i < s.guesses.length; i++) if (typeof s.guesses[i] !== 'string' || s.guesses[i].length !== LEN) return false;
    if (daily && s.day !== today()) return false;
    return true;
  }
  function save() {
    if (!cur) return;
    if (mode === 'daily') store.set('daily', { day: cur.day, answer: cur.answer, guesses: cur.guesses.slice() });
    else { store.set('practice', { answer: cur.answer, guesses: cur.guesses.slice() }); store.set('last', cur.answer); }
  }
  function loadDaily() {
    var saved = store.get('daily', null);
    if (validState(saved, true)) return { day: saved.day, answer: saved.answer, guesses: saved.guesses.slice() };
    var s = { day: today(), answer: answers[dailyIndexFor(today())], guesses: [] };
    store.set('daily', s);
    return { day: s.day, answer: s.answer, guesses: [] };
  }
  function loadPractice() {
    var saved = store.get('practice', null);
    if (validState(saved, false)) return { answer: saved.answer, guesses: saved.guesses.slice() };
    return freshPractice();
  }
  function freshPractice() {
    var avoid = [store.get('last', null), answers[dailyIndexFor(today())]];
    var pool = answers.filter(function (a) { return avoid.indexOf(a) === -1; });
    if (!pool.length) pool = answers;
    var s = { answer: pool[Math.floor(Math.random() * pool.length)], guesses: [] };
    store.set('practice', s);
    store.set('last', s.answer);
    return { answer: s.answer, guesses: [] };
  }
  function record(win, tries) {
    stats.played++;
    if (win) {
      stats.wins++;
      stats.streak++;
      if (stats.streak > stats.max) stats.max = stats.streak;
      if (tries >= 1 && tries <= MAX) stats.dist[tries - 1]++;
    } else stats.streak = 0;
    store.set('stats', stats);
  }
  function pct() { return stats.played ? Math.round(100 * stats.wins / stats.played) : 0; }

  /* ---------- DOM building ---------- */
  function buildBoard() {
    for (var r = 0; r < MAX; r++) {
      var row = document.createElement('div');
      row.className = 'nerdle-row';
      row.setAttribute('role', 'img');
      var tiles = [];
      for (var c = 0; c < LEN; c++) {
        var t = document.createElement('span');
        t.className = 'nerdle-tile';
        t.setAttribute('aria-hidden', 'true');
        var ch = document.createElement('span'); ch.className = 'nerdle-tile__ch';
        var mk = document.createElement('span'); mk.className = 'nerdle-tile__mk';
        t.appendChild(ch); t.appendChild(mk);
        row.appendChild(t);
        tiles.push({ t: t, ch: ch, mk: mk });
      }
      el.board.appendChild(row);
      rows.push({ row: row, tiles: tiles });
    }
  }
  /* Every in-game button releases focus after activation (mouse, touch or keyboard), so a following
     Enter submits a typed guess instead of re-pressing the last key. */
  function bindPress(node, fn) {
    node.addEventListener('click', function (e) {
      if (e.detail > 0 || node.tagName === 'BUTTON') node.blur();
      fn(e);
    });
  }
  function buildKeys() {
    el.keys.replaceChildren();
    keyEls = {};
    KEYS.forEach(function (k) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'nerdle-key';
      b.setAttribute('data-k', k[0]);
      b.textContent = k[1];
      if (k[2]) b.setAttribute('aria-label', k[2]);
      bindPress(b, function () { onKey(k[0]); });
      el.keys.appendChild(b);
      keyEls[k[0]] = b;
    });
  }

  /* ---------- rendering ---------- */
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function updateHud() {
    el.streak.textContent = String(stats.streak);
    el.winpct.textContent = pct() + '%';
    var daily = mode === 'daily';
    el.cap.textContent = daily ? 'Daily #' + puzzleNo() : 'Practice';
    el.capR.textContent = daily ? '6 guesses' : 'Free play';
    el.modes.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === mode)); });
    el.fresh.hidden = daily;
    el.share.hidden = !(cur && statusOf(cur).over);
  }
  function render(stagger) {
    if (!cur) return;
    var gs = cur.guesses, st = statusOf(cur);
    var active = !st.over && !overlayOpen();
    var keyState = {};
    var r, c, s;
    for (r = 0; r < MAX; r++) {
      var R = rows[r], label;
      if (r < gs.length) {
        var g = gs[r], sc = scoreGuess(g, cur.answer), right = 0, near = 0, miss = 0, txt = '';
        for (c = 0; c < LEN; c++) {
          var tl = R.tiles[c], sym = DISP[g[c]] || g[c];
          s = sc[c];
          if (s === 2) right++; else if (s === 1) near++; else miss++;
          tl.ch.textContent = sym;
          tl.mk.textContent = MARK[s];
          tl.t.className = 'nerdle-tile ' + CLS[s] + (stagger && !RM && r === gs.length - 1 ? ' is-pop' : '');
          tl.t.style.setProperty('--i', c);
          txt += (c ? ' ' : '') + sym;
          if (keyState[g[c]] === undefined || keyState[g[c]] < s) keyState[g[c]] = s;
        }
        label = 'Guess ' + (r + 1) + ': ' + txt + '. ' + right + ' right, ' + near + ' wrong spot, ' + miss + ' not used.';
      } else if (r === gs.length && active) {
        for (c = 0; c < LEN; c++) {
          var t2 = R.tiles[c], has = c < input.length;
          t2.ch.textContent = has ? (DISP[input[c]] || input[c]) : '';
          t2.mk.textContent = '';
          t2.t.className = 'nerdle-tile' + (has ? ' is-filled' : '') + (c === input.length ? ' is-cursor' : '');
        }
        label = input.length ? 'Current guess: ' + disp(input) + '. ' + input.length + ' of 8 characters.' : 'Current row, empty.';
      } else {
        for (c = 0; c < LEN; c++) {
          var t3 = R.tiles[c];
          t3.ch.textContent = ''; t3.mk.textContent = ''; t3.t.className = 'nerdle-tile';
        }
        label = 'Empty row.';
      }
      R.row.setAttribute('aria-label', label);
    }
    Object.keys(keyEls).forEach(function (k) {
      var b = keyEls[k];
      b.classList.remove('is-ok', 'is-near', 'is-no');
      if (keyState[k] !== undefined) b.classList.add(CLS[keyState[k]]);
    });
  }
  function clearMsg() { if (el.msg.textContent) el.msg.textContent = ''; }
  function clearShake() {
    if (shakeTimer) { clearTimeout(shakeTimer); shakeTimer = 0; }
    rows.forEach(function (R) { R.row.classList.remove('is-shake'); });
  }
  function announceState() {
    if (!cur) return;
    var st = statusOf(cur), eq = disp(cur.answer);
    if (st.won) el.status.textContent = 'Solved. The equation was ' + eq + '.';
    else if (st.over) el.status.textContent = 'Out of guesses. The equation was ' + eq + '.';
    else {
      var left = MAX - cur.guesses.length;
      el.status.textContent = (mode === 'daily' ? 'Daily puzzle ' + puzzleNo() + '. ' : 'Practice equation. ') + left + (left === 1 ? ' guess' : ' guesses') + ' left.';
    }
  }

  /* ---------- result overlay + share ---------- */
  function clearResult() {
    resultToken++;
    if (endTimer) { clearTimeout(endTimer); endTimer = 0; }
    el.overlay.replaceChildren();
  }
  function shareText() {
    var st = statusOf(cur);
    var head = mode === 'daily' ? 'Nerdle #' + puzzleNo() : 'Nerdle Practice';
    var lines = cur.guesses.map(function (g) {
      return scoreGuess(g, cur.answer).map(function (x) { return EMO[x]; }).join('');
    });
    return head + ' ' + (st.won ? cur.guesses.length : 'X') + '/6\n' + lines.join('\n');
  }
  function copyFallback(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-100px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }
  function copyText(text) {
    return new Promise(function (resolve) {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { resolve(true); }, function () { resolve(copyFallback(text)); });
          return;
        }
      } catch (e) { /* fall through */ }
      resolve(copyFallback(text));
    });
  }
  function doShare() {
    copyText(shareText()).then(function (ok) {
      UP.toast(ok ? 'Result copied to clipboard' : 'Could not copy automatically');
    });
  }
  function showEnd() {
    if (!cur || !isOverNow() || overlayOpen()) return;
    var st = statusOf(cur), daily = mode === 'daily', n = cur.guesses.length, eq = disp(cur.answer);
    var opts;
    if (daily) {
      opts = {
        kicker: 'Daily #' + puzzleNo(),
        title: st.won ? (n === 1 ? 'One and done.' : 'Solved in ' + n + '.') : 'Out of guesses.',
        text: 'The equation was ' + eq + '.',
        stats: [
          ['Played', String(stats.played)],
          ['Win %', pct() + '%'],
          ['Streak', String(stats.streak)],
          ['Solved in 1–6', stats.dist.join(' ')]
        ],
        actions: [
          { id: 'share', label: 'Share result', kind: 'primary' },
          { id: 'practice', label: 'Play practice', kind: 'secondary' }
        ]
      };
    } else {
      opts = {
        kicker: 'Practice',
        title: st.won ? (n === 1 ? 'One and done.' : 'Solved in ' + n + '.') : 'Out of guesses.',
        text: 'The equation was ' + eq + '.',
        stats: [
          ['Guesses used', n + ' of 6'],
          ['Practice solved', String(stats.practice)]
        ],
        actions: [
          { id: 'new', label: 'New equation', kind: 'primary' },
          { id: 'share', label: 'Share result', kind: 'secondary' }
        ]
      };
    }
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay, kicker: opts.kicker, title: opts.title, text: opts.text, stats: opts.stats, actions: opts.actions
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'share') { doShare(); updateHud(); render(false); }
      else if (id === 'practice') setMode('practice');
      else if (id === 'daily') setMode('daily');
      else if (id === 'new') newPractice();
    });
  }
  function isOverNow() { return !!(cur && statusOf(cur).over); }
  function scheduleEnd() {
    if (endTimer) { clearTimeout(endTimer); endTimer = 0; }
    if (RM) { showEnd(); return; }
    endTimer = setTimeout(function () { endTimer = 0; showEnd(); }, 260);
  }

  /* ---------- play ---------- */
  function addChar(ch) {
    if (!ready || !cur) return;
    if (isOverNow() || overlayOpen() || input.length >= LEN) return;
    input += ch;
    clearMsg();
    UP.sfx('tap');
    render(false);
  }
  function backspace() {
    if (!ready || !cur || isOverNow() || overlayOpen() || !input.length) return;
    input = input.slice(0, -1);
    clearMsg();
    UP.sfx('tap');
    render(false);
  }
  function reject(msg) {
    if (!cur) return;
    el.msg.textContent = msg;
    var R = rows[Math.min(cur.guesses.length, MAX - 1)];
    R.row.classList.remove('is-shake');
    void R.row.offsetWidth;
    R.row.classList.add('is-shake');
    if (shakeTimer) clearTimeout(shakeTimer);
    shakeTimer = setTimeout(function () { R.row.classList.remove('is-shake'); shakeTimer = 0; }, 420);
    UP.sfx('bad');
    el.status.textContent = msg + ' Guess not counted.';
  }
  function submit() {
    if (!ready || !cur || isOverNow() || overlayOpen()) return;
    if (!input.length) { reject('Type an equation first.'); return; }
    var check = classify(input);
    if (!check.ok) { reject(check.msg); return; }
    var g = input, win = false, row = g;
    if (g === cur.answer) win = true;
    else if (commutes(g, cur.answer)) { win = true; row = cur.answer; }
    cur.guesses.push(row);
    input = '';
    clearMsg();
    clearShake();
    var st = statusOf(cur);
    save();
    render(true);
    if (st.over) {
      var tries = cur.guesses.length;
      if (mode === 'daily') record(st.won, tries);
      else if (st.won) { stats.practice++; store.set('stats', stats); }
      updateHud();
      UP.sfx(st.won ? 'win' : 'lose');
      announceState();
      scheduleEnd();
    } else {
      var right = 0, near = 0;
      st.last.forEach(function (x) { if (x === 2) right++; else if (x === 1) near++; });
      UP.sfx(right ? 'ok' : 'move');
      var left = MAX - cur.guesses.length;
      el.status.textContent = disp(row) + ': ' + right + ' right, ' + near + ' wrong spot. ' + left + (left === 1 ? ' guess' : ' guesses') + ' left.';
    }
  }
  function onKey(k) {
    if (k === 'enter') submit();
    else if (k === 'back') backspace();
    else addChar(k);
  }
  function refreshDaily() {
    if (!ready || mode !== 'daily' || !cur || cur.day === today()) return;
    cur = loadDaily(); clearResult(); clearShake(); clearMsg(); updateHud(); render(false); announceState(); if (isOverNow()) showEnd();
  }
  function setMode(m) {
    if (!ready || (m !== 'daily' && m !== 'practice')) return;
    if (m === mode && cur) { if (m === 'daily') refreshDaily(); return; }
    clearResult();
    clearShake();
    input = '';
    clearMsg();
    mode = m;
    store.set('mode', mode);
    cur = mode === 'daily' ? loadDaily() : loadPractice();
    updateHud();
    render(false);
    UP.sfx('tap');
    announceState();
    if (isOverNow()) showEnd();
  }
  function newPractice() {
    if (!ready) return;
    clearResult();
    clearShake();
    input = '';
    clearMsg();
    if (mode !== 'practice') { setMode('practice'); return; }
    cur = freshPractice();
    updateHud();
    render(false);
    UP.sfx('tap');
    el.msg.textContent = '';
    el.status.textContent = 'New practice equation. 6 guesses left.';
  }
  function start() {
    var savedMode = store.get('mode', 'daily');
    mode = savedMode === 'practice' ? 'practice' : 'daily';
    cur = mode === 'daily' ? loadDaily() : loadPractice();
    updateHud();
    render(false);
    if (isOverNow()) showEnd();
    else announceState();
  }
  function loadData() {
    fetch(DATA_URL).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    }).then(function (data) {
      var list = String((data && data.answers) || '').trim().split(/\s+/).filter(function (a) { return a.length === LEN; });
      if (!list.length) throw new Error('empty list');
      answers = list;
      ready = true;
      start();
    }).catch(function () {
      ready = false;
      el.msg.textContent = 'Could not load the equation list.';
      el.keys.replaceChildren();
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn--secondary nerdle-retry';
      b.textContent = 'Try again';
      b.addEventListener('click', function () { el.msg.textContent = ''; loadData(); });
      el.keys.appendChild(b);
    });
  }

  /* ---------- events ---------- */
  el.modes.forEach(function (b) {
    bindPress(b, function () { setMode(b.getAttribute('data-mode')); });
  });
  bindPress(el.fresh, function () { newPractice(); });
  bindPress(el.share, function () { if (cur && isOverNow() && !overlayOpen()) showEnd(); });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (!ready || !cur || overlayOpen()) return;
    var k = e.key;
    var onControl = tag === 'BUTTON' || tag === 'A';
    if (k === 'Enter') {
      if (onControl) return;
      e.preventDefault();
      if (!e.repeat) submit();
      return;
    }
    if (k === 'Backspace' || k === 'Delete') { e.preventDefault(); backspace(); return; }
    if (k === '=' || k === '+') { e.preventDefault(); addChar(k); return; }
    if (k === '-' || k === '\u2212') { e.preventDefault(); addChar('-'); return; }
    if (k === '*' || k === 'x' || k === 'X' || k === '\u00d7') { e.preventDefault(); addChar('*'); return; }
    if (k === '/' || k === '\u00f7') { e.preventDefault(); addChar('/'); return; }
    if (k.length === 1 && k >= '0' && k <= '9') { e.preventDefault(); addChar(k); return; }
  });

  buildBoard();
  buildKeys();
  loadData();
})();
