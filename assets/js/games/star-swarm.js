/* Star Swarm · 1UP. Wave shooter in the classic alien-invasion mould, original bitmaps and names.
   Rules: 4 rows x 8 aliens march sideways (4px a step), drop 8px at an edge, and step faster as
   fewer remain and as waves rise (0.9^wave, min 0.5). Rows score 30 / 20 / 20 / 10. One player
   shot at a time (260px/s). Four bunkers are eroded by shots from either side. Aliens fire from
   the lowest alien of a random column. A hit or an overrun costs one of 3 lives; an overrun
   pushes the remaining swarm back to the top. Clearing a wave pays 50 x wave and starts the next
   wave lower with rebuilt bunkers. Keyboard (arrows / WASD, Space), on-screen Left / Fire / Right.
   P / Escape pauses; the tab hiding pauses too. State + best score persist in UP.store. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="star-swarm"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('star-swarm');
  var W = 320, H = 356, COLS = 8, ROWS = 4, SPX = 24, SPY = 22, AW = 14, AH = 10;
  var PLAYER_Y = 330, PX_HALF = 14, PS = 150, PSPEED = 260, STEP = 4, DROP = 8;
  var PTS = [30, 20, 20, 10];
  var COLV = ['--ss-a0', '--ss-a1', '--ss-a2', '--ss-a3'];
  var SHAPES = [
    ['...X...', '..XXX..', '.XXXXX.', 'XX.X.XX', 'X.....X'],
    ['.X...X.', '..XXX..', '.XXXXX.', 'X.XXX.X', '..X.X..'],
    ['.X...X.', '..XXX..', '.XXXXX.', 'X.XXX.X', '..X.X..'],
    ['..XXX..', '.XXXXX.', 'XX.X.XX', 'XXXXXXX', '.X...X.']
  ];
  var SX = [32, 104, 176, 248], SY = 278, CELL = 5;
  var SHIELD_SHAPE = [[0, 1, 1, 1, 1, 1, 1, 0], [1, 1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 0, 0, 1, 1, 1]];

  var el = {
    score: root.querySelector('[data-ss-score]'), best: root.querySelector('[data-ss-best]'),
    wave: root.querySelector('[data-ss-wave]'), lives: root.querySelector('[data-ss-lives]'),
    pause: root.querySelector('[data-ss-pause]'), fresh: root.querySelector('[data-ss-new]'),
    canvas: root.querySelector('[data-ss-canvas]'), overlay: root.querySelector('[data-ss-overlay]'),
    status: root.querySelector('[data-ss-status]'), fire: root.querySelector('[data-ss-fire]')
  };
  if (!el.canvas || !el.canvas.getContext) return;
  var ctx = el.canvas.getContext('2d');
  var reduce = UP.reducedMotion();

  var best = Math.max(0, Number(store.get('best', 0)) || 0);
  var state = 'ready', wave = 1, score = 0, lives = 3;
  var alive = new Uint8Array(32), shields = [], fx = 69, fy = 34, dir = 1, stepAcc = 0, shootT = 0.8, frozen = false;
  var player = { x: W / 2 }, pBullet = { active: false, x: 0, y: 0 }, aBullet = { active: false, x: 0, y: 0 };
  var sparks = [], keys = { left: false, right: false }, deathT = 0, deathOver = false, time = 0;
  var lastT = 0, raf = 0, resultToken = 0, P = null;
  var STARS = (function () { var a = [], s = 7; for (var i = 0; i < 26; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; var x = s % W; s = (s * 1103515245 + 12345) & 0x7fffffff; a.push([x, s % (H - 30)]); } return a; })();

  /* ---------- helpers ---------- */
  function setStatus(t) { el.status.textContent = t || ''; }
  function focusCanvas() { try { el.canvas.focus({ preventScroll: true }); } catch (e) {} }
  function fullShield() { var a = new Uint8Array(32); for (var r = 0; r < 4; r++) for (var c = 0; c < 8; c++) a[r * 8 + c] = SHIELD_SHAPE[r][c]; return a; }
  function aliveCount() { var n = 0; for (var i = 0; i < 32; i++) n += alive[i]; return n; }
  function fullAlive() { var a = new Uint8Array(32); a.fill(1); return a; }
  function shieldStr(sh) { var s = ''; for (var i = 0; i < 32; i++) s += sh[i] ? '1' : '0'; return s; }
  function shieldPop(part) { var n = 0; for (var i = 0; i < part.length; i++) if (part[i] === '1') n++; return n; }
  function startFy(w) { return 34 + Math.min(4, w - 1) * 7; }
  function waveFactor(w) { return Math.max(0.5, Math.pow(0.9, w - 1)); }
  function stepEvery() { return (0.035 + 0.15 * aliveCount() / 32) * waveFactor(wave); }
  function aSpeed() { return 125 + Math.min(70, wave * 8); }
  function paintHud() {
    el.score.textContent = UP.fmt.num(score);
    el.best.textContent = UP.fmt.num(best);
    el.wave.textContent = String(wave);
    el.lives.textContent = String(Math.max(0, lives));
    el.pause.textContent = state === 'paused' ? 'Resume' : 'Pause';
    el.pause.disabled = !(state === 'play' || state === 'ready' || state === 'paused');
    el.pause.setAttribute('aria-label', state === 'paused' ? 'Resume game' : 'Pause game');
  }
  function award(n) { score += n; if (score > best) { best = score; store.set('best', best); } }
  function readPalette() {
    var cs = getComputedStyle(root);
    function v(n) { return cs.getPropertyValue(n).trim(); }
    return { bg: v('--ss-bg'), text: v('--ss-text'), sub: v('--ss-sub'), line: v('--ss-line'), hero: v('--ss-hero'), a: [v('--ss-a0'), v('--ss-a1'), v('--ss-a2'), v('--ss-a3')], shield: v('--ss-shield'), bullet: v('--ss-bullet'), pill: v('--ss-pill'), pilline: v('--ss-pilline') };
  }

  /* ---------- storage ---------- */
  function save(override) {
    var s = override || {
      v: 1, wave: wave, score: score, lives: lives, fx: fx, fy: fy, dir: dir,
      alive: Array.prototype.join.call(alive, ''),
      shields: shields.map(shieldStr)
    };
    store.set('state', s);
    store.set('best', best);
  }
  function validSave(s) {
    if (!s || s.v !== 1) return false;
    if (!isFinite(s.wave) || s.wave < 1 || s.wave > 999) return false;
    if (!isFinite(s.score) || s.score < 0) return false;
    if (!isFinite(s.lives) || s.lives < 0 || s.lives > 3) return false;
    if (typeof s.alive !== 'string' || !/^[01]{32}$/.test(s.alive)) return false;
    if (!Array.isArray(s.shields) || s.shields.length !== 4 || s.shields.some(function (x) { return typeof x !== 'string' || !/^[01]{32}$/.test(x); })) return false;
    if (!isFinite(s.fx) || !isFinite(s.fy) || (s.dir !== 1 && s.dir !== -1)) return false;
    return true;
  }

  /* ---------- setup ---------- */
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function setupWave(w, keepLives) {
    wave = w;
    alive = fullAlive();
    shields = [fullShield(), fullShield(), fullShield(), fullShield()];
    fx = 69; fy = startFy(w); dir = 1; stepAcc = 0; shootT = 0.7;
    pBullet.active = false; aBullet.active = false; sparks = [];
    player.x = W / 2;
    keys.left = false; keys.right = false;
  }
  function newGame() {
    clearResult();
    stop();
    score = 0; lives = 3; setupWave(1);
    state = 'ready';
    paintHud(); save(); draw();
    setStatus('New game. Press Space or Fire to start.');
    UP.sfx('tap'); focusCanvas();
  }

  function begin() {
    if (state !== 'ready') return;
    state = 'play'; lastT = 0;
    setStatus('Wave ' + wave + '. Clear all four rows.');
    kick();
  }

  function fire() {
    if (state === 'ready') begin();
    if (state !== 'play' || pBullet.active) return;
    pBullet.active = true; pBullet.x = player.x; pBullet.y = PLAYER_Y - 9;
    UP.sfx('tap');
  }

  function togglePause() {
    if (state === 'play' || state === 'ready') {
      state = 'paused'; keys.left = false; keys.right = false; UP.sfx('tap'); stop();
      setStatus('Paused. Press P or Resume to carry on.');
    } else if (state === 'paused') {
      state = 'play'; lastT = 0; UP.sfx('tap'); kick();
      setStatus('Wave ' + wave + '. Clear all four rows.');
    } else return;
    paintHud(); draw();
  }

  /* ---------- play ---------- */
  function alienRect(i, out) {
    out.x = fx + (i % COLS) * SPX; out.y = fy + Math.floor(i / COLS) * SPY;
    return out;
  }
  var TMP = { x: 0, y: 0 };
  function alienAt(x, y) {
    for (var i = 0; i < 32; i++) {
      if (!alive[i]) continue;
      alienRect(i, TMP);
      if (x >= TMP.x - 2 && x <= TMP.x + AW + 2 && y >= TMP.y - 1 && y <= TMP.y + AH + 2) return i;
    }
    return -1;
  }
  function formStep() {
    var minC = 8, maxC = -1, i;
    for (i = 0; i < 32; i++) if (alive[i]) { var c = i % COLS; if (c < minC) minC = c; if (c > maxC) maxC = c; }
    if (maxC < 0) return;
    var left = fx + minC * SPX, right = fx + maxC * SPX + AW;
    if (dir > 0 ? right + STEP > W - 6 : left - STEP < 6) { fy += DROP; dir = -dir; }
    else fx += dir * STEP;
  }
  function overrun() {
    for (var i = 0; i < 32; i++) if (alive[i]) { alienRect(i, TMP); if (TMP.y + AH + 2 >= PLAYER_Y - 10) return true; }
    return false;
  }
  function shieldHit(x, y, fromBelow) {
    for (var k = 0; k < 4; k++) {
      var sx = SX[k];
      if (x < sx || x >= sx + 40 || y < SY || y >= SY + 20) continue;
      var c = Math.floor((x - sx) / CELL), r = Math.floor((y - SY) / CELL), sh = shields[k], idx = r * 8 + c;
      if (!sh[idx]) continue;
      sh[idx] = 0;
      function k2(rr, cc) { if (rr >= 0 && rr < 4 && cc >= 0 && cc < 8) sh[rr * 8 + cc] = 0; }
      k2(r, c - 1); k2(r, c + 1);
      if (fromBelow) { k2(r + 1, c); k2(r + 1, c + (Math.random() < 0.5 ? -1 : 1)); }
      else { k2(r - 1, c); k2(r - 1, c + (Math.random() < 0.5 ? -1 : 1)); }
      save();
      return true;
    }
    return false;
  }

  function killAlien(i) {
    if (!alive[i]) return;
    alive[i] = 0;
    var r = Math.floor(i / COLS);
    alienRect(i, TMP);
    sparks.push({ x: TMP.x + AW / 2, y: TMP.y + AH / 2, life: 0.28 });
    award(PTS[r]);
    UP.sfx('tap');
    paintHud();
    if (aliveCount() === 0) { waveClear(); return; }
    save();
  }

  function loseLife(wasOverrun) {
    if (state !== 'play') return;
    lives--;
    keys.left = false; keys.right = false;
    pBullet.active = false; aBullet.active = false;
    UP.sfx('lose'); paintHud(); save();
    if (lives <= 0) { gameOver(); return; }
    deathOver = !!wasOverrun;
    state = 'dying'; deathT = reduce ? 0.3 : 0.85;
    setStatus((wasOverrun ? 'Overrun' : 'Cannon hit') + '. ' + lives + ' ' + (lives === 1 ? 'life' : 'lives') + ' left.');
  }
  function afterDeath() {
    if (deathOver) { fx = 69; fy = startFy(wave); dir = 1; stepAcc = 0; }
    state = 'ready';
    setStatus((deathOver ? 'Swarm pushed back' : 'New cannon ready') + '. Press Fire or Space to go on.');
    paintHud(); save();
  }
  function gameOver() {
    state = 'over';
    save(); paintHud();
    setStatus('Game over. Score ' + UP.fmt.num(score) + '.');
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: 'Swarm over',
      title: 'Cannon down.',
      text: 'Score ' + UP.fmt.num(score) + ' on wave ' + wave + '. Best ' + UP.fmt.num(best) + '.',
      stats: [['Score', UP.fmt.num(score)], ['Best', UP.fmt.num(best)], ['Wave', String(wave)]],
      actions: [{ id: 'again', label: 'New game', kind: 'primary' }, { id: 'close', label: 'View sky', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') newGame();
      else focusCanvas();
    });
  }
  function waveClear() {
    state = 'clear';
    var cleared = wave, next = wave + 1, bonus = 50 * cleared;
    award(bonus);
    UP.sfx('win');
    paintHud();
    save({ v: 1, wave: next, score: score, lives: lives, fx: 69, fy: startFy(next), dir: 1, alive: '11111111111111111111111111111111', shields: [shieldStr(fullShield()), shieldStr(fullShield()), shieldStr(fullShield()), shieldStr(fullShield())] });
    setStatus('Wave ' + cleared + ' cleared. Bonus ' + bonus + ' points.');
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: 'Wave ' + cleared + ' cleared',
      title: 'Swarm down.',
      text: 'Bonus ' + bonus + ' points. Wave ' + next + ' starts lower and moves faster.',
      stats: [['Score', UP.fmt.num(score)], ['Best', UP.fmt.num(best)], ['Lives', String(lives)]],
      actions: [{ id: 'next', label: 'Next wave', kind: 'primary' }, { id: 'new', label: 'New game', kind: 'secondary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'new') { newGame(); return; }
      setupWave(next);
      state = 'ready';
      paintHud(); save(); draw();
      setStatus('Wave ' + next + '. Bunkers rebuilt. Press Fire or Space to go.');
      focusCanvas();
    });
  }

  function step(dt) {
    if (state === 'dying') { deathT -= dt; if (deathT <= 0) afterDeath(); return; }
    if (state !== 'play') return;
    dt = Math.min(0.05, dt);
    time += dt;
    var i, s;
    /* cannon */
    var mv = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (mv) player.x = Math.max(16, Math.min(W - 16, player.x + mv * PS * dt));
    /* formation */
    stepAcc += dt;
    var ev = stepEvery();
    while (stepAcc >= ev) {
      stepAcc -= ev; formStep(); ev = stepEvery();
      if (overrun()) { loseLife(true); return; }
    }
    /* alien fire */
    shootT -= dt;
    if (shootT <= 0) {
      if (!aBullet.active) {
        var cols = [];
        for (var c = 0; c < COLS; c++) for (var r = ROWS - 1; r >= 0; r--) if (alive[r * COLS + c]) { cols.push([c, r]); break; }
        if (cols.length) {
          var pick = cols[Math.floor(Math.random() * cols.length)];
          aBullet.active = true; aBullet.x = fx + pick[0] * SPX + AW / 2; aBullet.y = fy + pick[1] * SPY + AH + 2;
        }
      }
      shootT = Math.max(0.26, 1.0 - wave * 0.06) * (0.65 + Math.random() * 0.6);
    }
    /* sparks */
    for (i = sparks.length - 1; i >= 0; i--) { sparks[i].life -= dt; if (sparks[i].life <= 0) sparks.splice(i, 1); }
    /* player shot */
    if (pBullet.active) {
      var dist = PSPEED * dt, n = Math.max(1, Math.ceil(dist / 3));
      for (s = 0; s < n && pBullet.active; s++) {
        pBullet.y -= dist / n;
        if (pBullet.y < 6) { pBullet.active = false; break; }
        var hit = alienAt(pBullet.x, pBullet.y);
        if (hit >= 0) { pBullet.active = false; killAlien(hit); if (state !== 'play') return; break; }
        if (aBullet.active && Math.abs(aBullet.x - pBullet.x) < 5 && Math.abs(aBullet.y - pBullet.y) < 9) { pBullet.active = false; aBullet.active = false; sparks.push({ x: aBullet.x, y: aBullet.y, life: 0.2 }); break; }
        if (shieldHit(pBullet.x, pBullet.y, true)) { pBullet.active = false; break; }
      }
    }
    /* alien shot */
    if (aBullet.active) {
      var ad = aSpeed() * dt, an = Math.max(1, Math.ceil(ad / 3));
      for (s = 0; s < an && aBullet.active && state === 'play'; s++) {
        aBullet.y += ad / an;
        if (aBullet.y > H - 6) { aBullet.active = false; break; }
        if (shieldHit(aBullet.x, aBullet.y + 2, false)) { aBullet.active = false; break; }
        if (aBullet.y + 4 >= PLAYER_Y - 7 && Math.abs(aBullet.x - player.x) <= PX_HALF) { aBullet.active = false; loseLife(false); return; }
      }
    }
  }

  /* ---------- drawing ---------- */
  function rr(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function pillText(title, sub) {
    var y = H * 0.46, w = 196, h = 50;
    rr(W / 2 - w / 2, y - h / 2, w, h, 9);
    ctx.fillStyle = P.pill; ctx.fill();
    ctx.strokeStyle = P.pilline; ctx.lineWidth = 1; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = P.text; ctx.font = '700 15px "Geist Mono", ui-monospace, monospace';
    ctx.fillText(title, W / 2, y - 8);
    ctx.fillStyle = P.sub; ctx.font = '500 9px "Geist Mono", ui-monospace, monospace';
    ctx.fillText(sub, W / 2, y + 11);
  }
  function draw() {
    if (!ctx || !P) return;
    var cw = el.canvas.width, ch = el.canvas.height;
    if (!cw || !ch) return;
    ctx.setTransform(cw / W, 0, 0, ch / H, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H);
    var i, r, c, k;
    ctx.fillStyle = P.line;
    for (i = 0; i < STARS.length; i++) { var st = STARS[i]; ctx.globalAlpha = 0.5 + 0.35 * ((i % 3) / 2); ctx.fillRect(st[0], st[1], 1.4, 1.4); }
    ctx.globalAlpha = 1;
    /* bunkers */
    ctx.fillStyle = P.shield;
    for (k = 0; k < 4; k++) {
      var sh = shields[k];
      for (r = 0; r < 4; r++) for (c = 0; c < 8; c++) if (sh[r * 8 + c]) ctx.fillRect(SX[k] + c * CELL, SY + r * CELL, CELL, CELL);
    }
    /* aliens */
    for (i = 0; i < 32; i++) {
      if (!alive[i]) continue;
      r = Math.floor(i / COLS);
      alienRect(i, TMP);
      ctx.fillStyle = P.a[r];
      var bm = SHAPES[r];
      for (var py = 0; py < 5; py++) for (var px = 0; px < 7; px++) if (bm[py].charAt(px) === 'X') ctx.fillRect(TMP.x + px * 2, TMP.y + py * 2, 2, 2);
    }
    /* ground + cannon */
    ctx.fillStyle = P.line; ctx.fillRect(0, H - 8, W, 1);
    ctx.fillStyle = P.hero;
    rr(player.x - PX_HALF, PLAYER_Y, PX_HALF * 2, 8, 3); ctx.fill();
    rr(player.x - 5, PLAYER_Y - 4, 10, 6, 2); ctx.fill();
    ctx.fillRect(player.x - 2.5, PLAYER_Y - 10, 5, 10);
    /* bullets */
    if (pBullet.active) { ctx.fillStyle = P.bullet; rr(pBullet.x - 1.6, pBullet.y - 6, 3.2, 10, 1.6); ctx.fill(); }
    if (aBullet.active) {
      var wob = reduce ? 0 : Math.sin(time * 22) * 1.3;
      ctx.fillStyle = P.a[0];
      ctx.beginPath(); ctx.moveTo(aBullet.x + wob, aBullet.y); ctx.lineTo(aBullet.x + wob + 2.6, aBullet.y + 4); ctx.lineTo(aBullet.x + wob - 2.6, aBullet.y + 4); ctx.closePath(); ctx.fill();
      ctx.fillRect(aBullet.x - 1.2, aBullet.y + 3, 2.4, 6);
    }
    /* sparks */
    ctx.strokeStyle = P.text; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    for (i = 0; i < sparks.length; i++) {
      var sp = sparks[i], life = sp.life / 0.28, rad = 3 + (1 - life) * 6;
      ctx.globalAlpha = Math.min(1, life * 1.6);
      ctx.beginPath();
      for (k = 0; k < 4; k++) { var a = k * Math.PI / 2 + 0.6; ctx.moveTo(sp.x + Math.cos(a) * 2, sp.y + Math.sin(a) * 2); ctx.lineTo(sp.x + Math.cos(a) * rad, sp.y + Math.sin(a) * rad); }
      ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.lineCap = 'butt';
    if (state === 'ready') pillText('Ready', 'Space or Fire to start');
    else if (state === 'paused') pillText('Paused', 'Press P or Resume');
  }
  function resize() {
    var b = el.canvas.getBoundingClientRect();
    if (!b.width) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.round(b.width * dpr), h = Math.round(b.height * dpr);
    if (el.canvas.width !== w || el.canvas.height !== h) { el.canvas.width = w; el.canvas.height = h; }
    draw();
  }

  /* ---------- loop ---------- */
  function active() { return !frozen && !document.hidden && (state === 'play' || state === 'dying'); }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
  function loop(ts) {
    raf = 0;
    if (frozen || document.hidden) return;
    if (!lastT) lastT = ts;
    var dt = Math.min(0.045, Math.max(0, (ts - lastT) / 1000));
    lastT = ts;
    if (state === 'play' || state === 'dying') step(dt);
    draw();
    if (active()) raf = requestAnimationFrame(loop); else lastT = 0;
  }
  function kick() { if (!raf && active()) { lastT = 0; raf = requestAnimationFrame(loop); } }

  /* ---------- load ---------- */
  function load() {
    var s = store.get('state', null);
    if (validSave(s) && s.lives > 0 && s.alive.indexOf('1') >= 0) {
      wave = Math.floor(s.wave); score = Math.max(0, Math.floor(s.score)); lives = Math.floor(s.lives);
      fx = Math.max(6, Math.min(140, Number(s.fx))); fy = Math.max(10, Math.min(260, Number(s.fy))); dir = s.dir === -1 ? -1 : 1;
      alive = new Uint8Array(32); for (var i = 0; i < 32; i++) alive[i] = s.alive.charAt(i) === '1' ? 1 : 0;
      shields = s.shields.map(function (str) { var a = new Uint8Array(32); for (var j = 0; j < 32; j++) a[j] = str.charAt(j) === '1' ? 1 : 0; return a; });
      stepAcc = 0; shootT = 0.7; pBullet.active = false; aBullet.active = false; sparks = []; player.x = W / 2;
      state = 'ready';
      paintHud();
      setStatus('Welcome back. Wave ' + wave + ', score ' + UP.fmt.num(score) + '. Press Fire or Space to go.');
      return;
    }
    score = 0; lives = 3; setupWave(1); state = 'ready';
    paintHud();
    setStatus('Press Space or Fire to start.');
  }

  /* ---------- input ---------- */
  function pressMove(d, on) {
    if (d !== -1 && d !== 1) return;
    if (on && state === 'ready') begin();
    if (state !== 'play') { if (!on) keys[d < 0 ? 'left' : 'right'] = false; return; }
    keys[d < 0 ? 'left' : 'right'] = !!on;
  }
  el.pause.addEventListener('click', togglePause);
  el.fresh.addEventListener('click', function () { UP.sfx('tap'); newGame(); });
  el.fire.addEventListener('click', function () { UP.sfx('tap'); fire(); });

  root.querySelectorAll('[data-ss-move]').forEach(function (b) {
    var d = Number(b.getAttribute('data-ss-move'));
    b.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      try { b.setPointerCapture(e.pointerId); } catch (err) {}
      pressMove(d, true);
    });
    function up() { pressMove(d, false); }
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('lostpointercapture', up);
    b.addEventListener('click', function (e) {
      if (e.detail === 0) { pressMove(d, true); setTimeout(function () { pressMove(d, false); }, 140); }
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if (document.querySelector('dialog[open]')) return;
    var k = e.key, lk = k.length === 1 ? k.toLowerCase() : k;
    if (lk === 'p' || k === 'Escape') { e.preventDefault(); if (!e.repeat) togglePause(); return; }
    if (lk === 'n') { if (!e.repeat) { e.preventDefault(); newGame(); } return; }
    if (el.overlay.childElementCount) return;
    var onBtn = t && t.closest && t.closest('button, a');
    if (k === ' ' || k === 'Enter' || k === 'ArrowUp' || lk === 'w') {
      if (onBtn && (k === ' ' || k === 'Enter')) return;
      e.preventDefault();
      if (!e.repeat) fire();
      return;
    }
    if (k === 'ArrowLeft' || lk === 'a') { e.preventDefault(); pressMove(-1, true); return; }
    if (k === 'ArrowRight' || lk === 'd') { e.preventDefault(); pressMove(1, true); return; }
  });
  document.addEventListener('keyup', function (e) {
    var k = e.key, lk = k.length === 1 ? k.toLowerCase() : k;
    if (k === 'ArrowLeft' || lk === 'a') pressMove(-1, false);
    else if (k === 'ArrowRight' || lk === 'd') pressMove(1, false);
  });
  window.addEventListener('blur', function () { keys.left = false; keys.right = false; });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      keys.left = false; keys.right = false;
      if (state === 'play') { state = 'paused'; setStatus('Paused while the tab is hidden.'); paintHud(); draw(); }
      stop();
    } else kick();
  });

  if (window.ResizeObserver) new ResizeObserver(resize).observe(el.canvas); else window.addEventListener('resize', resize);
  if (window.MutationObserver) new MutationObserver(function () { P = readPalette(); draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  /* ---------- boot ---------- */
  P = readPalette();
  load(); resize(); kick();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { draw(); }).catch(function () {});

  /* test hook: read state and drive frames deterministically */
  window.__ss = {
    get state() {
      return {
        state: state, wave: wave, score: score, best: best, lives: lives, alive: aliveCount(),
        fx: fx, fy: fy, dir: dir, x: player.x, aliveStr: Array.prototype.join.call(alive, ''),
        shields: shields.map(shieldStr), pBullet: { active: pBullet.active, x: pBullet.x, y: pBullet.y }, aBullet: { active: aBullet.active, x: aBullet.x, y: aBullet.y }
      };
    },
    step: function (dt) { var n = Math.max(1, Math.ceil(dt / 0.02)); for (var i = 0; i < n; i++) step(dt / n); draw(); },
    fire: fire, move: pressMove, newGame: newGame, togglePause: togglePause,
    setPlayer: function (x) { player.x = Math.max(16, Math.min(W - 16, x)); },
    setAlienBullet: function (x, y) { aBullet.active = true; aBullet.x = x; aBullet.y = y; },
    hitAlien: function (i) { killAlien(i); draw(); },
    freeze: function (v) { frozen = !!v; if (frozen) { stop(); shootT = 999; } else kick(); }
  };
})();
