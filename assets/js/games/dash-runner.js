/* Dash Runner · 1UP. Endless side-scrolling sprint. No dependencies; talks only to window.UP.
   Rules implemented: the runner auto-scrolls right and speeds up with distance (300 to 660 px/s).
   Space/Up/W or Jump jumps (one mid-air jump; holding gives a higher arc). Down/S or Slide slides
   under hanging beams (about 0.45 s, up to 1.0 s while held) and fast-falls in mid-air. Crates and
   ground spikes must be jumped; hanging beams must be slid under. Any contact ends the run.
   Score = metres travelled + 10 per coin. Best score, best distance and lifetime coins persist
   through UP.store('dash-runner'). Original art and rules; genre reference: endless runner. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="dash-runner"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('dash-runner');
  var W = 720, H = 400, GY = 330, PX = 150, PW = 24, STAND = 46, SLIDE = 22;
  var GRAV = 2300, JUMP1 = 800, JUMP2 = 700, CUT = 300;
  var SANS = 'Geist, system-ui, -apple-system, sans-serif';
  var cv = root.querySelector('[data-dr-canvas]'), ctx = cv.getContext('2d');
  var el = {
    score: root.querySelector('[data-dr-score]'), best: root.querySelector('[data-dr-best]'), coins: root.querySelector('[data-dr-coins]'),
    pause: root.querySelector('[data-dr-pause]'), fresh: root.querySelector('[data-dr-new]'), status: root.querySelector('[data-dr-status]'),
    jump: root.querySelector('[data-dr-jump]'), slide: root.querySelector('[data-dr-slide]'), overlay: root.querySelector('[data-dr-overlay]')
  };
  var best = Math.max(0, Number(store.get('best', 0)) || 0), savedBest = best;
  var bestDist = Math.max(0, Number(store.get('dist', 0)) || 0), savedDist = bestDist;
  var totalCoins = Math.max(0, Number(store.get('coins', 0)) || 0);
  var S = null, lastT = 0, resultToken = 0, PC = null, PCd = null, kbTimer = 0, raf = 0, cssW = 0;

  function fresh() {
    return { phase: 'idle', py: 0, vy: 0, airJumps: 1, onGround: true, sliding: false, slideT: 0, slideHeld: false, jumpHeld: false,
      speed: 300, dist: 0, coins: 0, score: 0, obstacles: [], gems: [], nextGap: 640, nextCoin: 240, t: 0, paused: false, cause: '', shake: 0 };
  }
  function metres() { return Math.floor(S.dist / 10); }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function setText(node, v) { if (node.textContent !== v) node.textContent = v; }
  function setStatus(t) { setText(el.status, t); }
  function pal() {
    var dk = document.documentElement.classList.contains('dark');
    if (PC && PCd === dk) return PC;
    var cs = getComputedStyle(root), g = function (n) { return cs.getPropertyValue(n).trim(); };
    PC = { sky: g('--dr-sky'), sun: g('--dr-sun'), far: g('--dr-far'), mid: g('--dr-mid'), ground: g('--dr-ground'), gtop: g('--dr-ground-top'),
      gmark: g('--dr-ground-mark'), crate: g('--dr-crate'), crate2: g('--dr-crate-2'), beam: g('--dr-beam'), warn: g('--dr-warn'),
      spike: g('--dr-spike'), coin: g('--dr-coin'), coin2: g('--dr-coin-2'), runner: g('--dr-runner'), runner2: g('--dr-runner-2'), text: g('--ui-text') };
    PCd = dk;
    return PC;
  }

  /* ---------- actions ---------- */
  function jump() {
    if (!S || S.phase === 'over' || S.paused || overlayOpen()) return;
    if (S.phase === 'idle') { S.phase = 'run'; setStatus('Running. Jump with Space, slide with Down.'); kick(); }
    if (S.onGround) {
      S.onGround = false; S.sliding = false; S.slideT = 0; S.vy = JUMP1; S.airJumps = 1; UP.sfx('tap');
    } else if (S.airJumps > 0) {
      S.vy = JUMP2; S.airJumps--; UP.sfx('tap');
    } else return;
    S.jumpHeld = true;
  }
  function jumpRelease() { if (S) { S.jumpHeld = false; if (!S.onGround && S.vy > CUT) S.vy = CUT; } }
  function slideDown() {
    if (!S || S.phase === 'over' || S.paused || overlayOpen()) return;
    if (S.phase === 'idle') { S.phase = 'run'; setStatus('Running. Jump with Space, slide with Down.'); kick(); }
    S.slideHeld = true;
    if (S.onGround) { if (!S.sliding) { S.sliding = true; S.slideT = 0.45; UP.sfx('move'); } }
    else { S.vy = Math.min(S.vy, 0) - 520; }
  }
  function slideUp() { if (S) S.slideHeld = false; }

  function togglePause() {
    if (!S || S.phase === 'over') return;
    S.paused = !S.paused; paintHud(); UP.sfx('tap'); setStatus(S.paused ? 'Paused. Press P to resume.' : 'Running.');
    lastT = 0;
    if (S.paused) { stop(); draw(); } else { if (!active()) draw(); kick(); }
  }

  /* ---------- spawning ---------- */
  function spawnObstacle() {
    var r = Math.random(), type = r < 0.42 ? 'crate' : r < 0.74 ? 'beam' : 'spike';
    var o = { type: type, x: W + 30, passed: false, w: 36, h: 48 };
    if (type === 'crate') { o.h = 38 + Math.floor(Math.random() * 16); }
    else if (type === 'beam') { o.w = 46; o.h = 62; }
    else { o.w = 46; o.h = 16; }
    S.obstacles.push(o);
    S.nextGap = Math.max(340, S.speed * (0.84 + Math.random() * 0.5) + 120);
  }
  function spawnCoins() {
    for (var i = 0; i < S.obstacles.length; i++) { var o = S.obstacles[i]; if (o.x > W - 60 && o.x < W + 270) { S.nextCoin = 140; return; } }
    var n = 3 + Math.floor(Math.random() * 3), base = 30 + Math.random() * 26, x0 = W + 30;
    for (var k = 0; k < n; k++) {
      var lift = base + Math.sin((k / (n - 1)) * Math.PI) * 46;
      S.gems.push({ x: x0 + k * 34, y: GY - lift - 12, r: 11 });
    }
    S.nextCoin = 240 + Math.random() * 320;
  }
  function obRect(o) {
    if (o.type === 'beam') return { x: o.x + 2, y: GY - 92, w: o.w - 4, h: 62 };
    if (o.type === 'spike') return { x: o.x + 3, y: GY - 15, w: o.w - 6, h: 15 };
    return { x: o.x + 2, y: GY - o.h, w: o.w - 4, h: o.h };
  }
  function playerRect() {
    var h = S.sliding ? SLIDE : STAND;
    return { x: PX + 2, y: GY - S.py - h, w: PW - 2, h: h };
  }
  function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }

  /* ---------- run loop logic ---------- */
  function saveBest() {
    var m = metres();
    if (S.score > best) best = S.score;
    if (m > bestDist) bestDist = m;
    if (best > savedBest) { savedBest = best; store.set('best', best); }
    if (bestDist > savedDist) { savedDist = bestDist; store.set('dist', bestDist); }
  }
  function crash(cause) {
    if (S.phase === 'over') return;
    S.phase = 'over'; stop(); S.cause = cause; S.sliding = false; S.shake = UP.reducedMotion() ? 0 : 1;
    var m = metres(), got = S.coins;
    S.score = m + got * 10;
    saveBest(); paintHud(); draw(); UP.sfx('lose');
    setStatus('Run over. Score ' + S.score + ' over ' + m + ' metres.');
    var title = cause === 'beam' ? 'Clipped a beam.' : cause === 'spike' ? 'Landed on spikes.' : 'Hit a crate.';
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay, kicker: 'Run over', title: title,
      text: 'You covered ' + m + ' m and picked up ' + got + ' coin' + (got === 1 ? '' : 's') + '.',
      stats: [['Score', String(S.score)], ['Best', String(best)], ['Distance', m + ' m']],
      actions: [{ id: 'again', label: 'Run again', kind: 'primary' }, { id: 'close', label: 'View scene', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') newRun();
      else { setStatus('Score ' + S.score + '. Press Space or New run to go again.'); draw(); }
    });
  }
  function step(dt) {
    if (!S) return;
    dt = Math.min(0.05, dt);
    if (!(dt > 0)) return;
    S.t += dt;
    if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 3.2);
    if (S.phase !== 'run') return;
    S.speed = 300 + Math.min(360, S.dist * 0.04);
    S.dist += S.speed * dt;
    S.score = metres() + S.coins * 10;
    saveBest();

    if (!S.onGround) {
      S.vy -= GRAV * dt;
      if (!S.jumpHeld && S.vy > CUT) S.vy = CUT;
      S.py += S.vy * dt;
      if (S.py <= 0 && S.vy <= 0) { S.py = 0; S.vy = 0; S.onGround = true; S.airJumps = 1; }
    }
    if (S.sliding) {
      S.slideT -= dt;
      if (!S.onGround) S.sliding = false;
      else if (S.slideT <= 0 && (!S.slideHeld || S.slideT < -0.55)) S.sliding = false;
    } else if (S.onGround && S.slideHeld && S.phase === 'run') { S.sliding = true; S.slideT = 0.45; }

    var i, o, r, pr = playerRect();
    for (i = S.obstacles.length - 1; i >= 0; i--) {
      o = S.obstacles[i]; o.x -= S.speed * dt;
      r = obRect(o);
      if (overlap(pr, r)) { S.score = metres() + S.coins * 10; crash(o.type); return; }
      if (!o.passed && o.x + o.w < PX + 2) o.passed = true;
      if (o.x + o.w < -40) S.obstacles.splice(i, 1);
    }
    for (i = S.gems.length - 1; i >= 0; i--) {
      var g = S.gems[i]; g.x -= S.speed * dt;
      if (g.x > pr.x - 8 && g.x < pr.x + pr.w + 12 && g.y > pr.y - 10 && g.y < pr.y + pr.h + 10) {
        S.coins++; totalCoins++; store.set('coins', totalCoins); S.score = metres() + S.coins * 10; saveBest(); UP.sfx('ok'); S.gems.splice(i, 1);
      } else if (g.x < -30) S.gems.splice(i, 1);
    }
    S.nextGap -= S.speed * dt;
    if (S.nextGap <= 0) spawnObstacle();
    S.nextCoin -= S.speed * dt;
    if (S.nextCoin <= 0) spawnCoins();
    paintHud();
  }

  function paintHud() {
    if (!S) return;
    setText(el.score, String(S.score)); setText(el.best, String(best)); setText(el.coins, String(S.coins));
    setText(el.pause, S.paused ? 'Resume' : 'Pause');
    el.pause.disabled = S.phase === 'over';
    el.pause.setAttribute('aria-pressed', S.paused ? 'true' : 'false');
  }

  /* ---------- drawing ---------- */
  function rr(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function hills(base, amp, freq, off, col) {
    ctx.beginPath(); ctx.moveTo(-20, H);
    for (var x = -20; x <= W + 20; x += 14) {
      var y = base + Math.sin((x + off) * freq) * amp + Math.sin((x + off) * freq * 2.7 + 1.3) * amp * 0.3;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W + 20, H); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  }
  function leg(hx, hy, a, col) {
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.sin(a) * 13, hy + Math.cos(a) * 13); ctx.strokeStyle = col; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.stroke();
  }
  function drawCrate(p, o) {
    var x = o.x + 2, y = GY - o.h, w = o.w - 4, h = o.h;
    rr(x, y, w, h, 5); ctx.fillStyle = p.crate; ctx.fill();
    ctx.strokeStyle = p.crate2; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 4, y + 4); ctx.lineTo(x + w - 4, y + h - 4); ctx.moveTo(x + w - 4, y + 4); ctx.lineTo(x + 4, y + h - 4); ctx.stroke();
  }
  function drawBeam(p, o) {
    var x = o.x + 2, w = o.w - 4, top = GY - 96;
    ctx.strokeStyle = p.beam; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + w / 2, 66); ctx.lineTo(x + w / 2, top); ctx.stroke();
    rr(x, top, w, 66, 6); ctx.fillStyle = p.beam; ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.rect(x, top + 42, w, 24); ctx.clip();
    ctx.fillStyle = p.warn; ctx.fillRect(x, top + 42, w, 24);
    ctx.strokeStyle = p.beam; ctx.lineWidth = 7;
    for (var sx = x - 30; sx < x + w + 30; sx += 18) { ctx.beginPath(); ctx.moveTo(sx, top + 66); ctx.lineTo(sx + 24, top + 42); ctx.stroke(); }
    ctx.restore();
  }
  function drawSpikes(p, o) {
    var x = o.x + 2, w = o.w - 4, n = 4, tw = w / n;
    ctx.fillStyle = p.spike; ctx.beginPath();
    for (var i = 0; i < n; i++) { ctx.moveTo(x + i * tw, GY); ctx.lineTo(x + i * tw + tw / 2, GY - 17); ctx.lineTo(x + i * tw + tw, GY); }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = p.gtop; ctx.fillRect(x - 2, GY - 3, w + 4, 4);
  }
  function drawCoin(p, g, t) {
    var bob = UP.reducedMotion() ? 0 : Math.sin(t * 5 + g.x * 0.04) * 2.5;
    ctx.beginPath(); ctx.arc(g.x, g.y + bob, 11, 0, 6.2832); ctx.fillStyle = p.coin; ctx.fill();
    ctx.strokeStyle = p.coin2; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(g.x, g.y + bob - 5); ctx.lineTo(g.x, g.y + bob + 5); ctx.stroke();
  }
  function drawRunner(p, t) {
    var feet = GY - S.py, col = p.runner, i;
    ctx.lineCap = 'round';
    if (S.sliding) {
      ctx.strokeStyle = p.gtop; ctx.lineWidth = 3;
      for (i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(PX - 10, feet - 15 + i * 6); ctx.lineTo(PX - 26 - i * 5, feet - 15 + i * 6); ctx.stroke(); }
      rr(PX - 4, feet - SLIDE, 34, SLIDE, 9); ctx.fillStyle = col; ctx.fill();
      ctx.beginPath(); ctx.arc(PX + 31, feet - SLIDE + 9, 8, 0, 6.2832); ctx.fill();
      ctx.fillStyle = p.runner2; ctx.fillRect(PX + 33, feet - SLIDE + 5, 8, 4);
      return;
    }
    var air = !S.onGround, ph = S.phase === 'idle' ? t * 2.2 : S.dist * 0.052;
    var sw = air ? -0.6 : Math.sin(ph) * 0.8, sw2 = air ? 0.55 : -Math.sin(ph) * 0.8;
    leg(PX + 13, feet - 15, sw, col); leg(PX + 13, feet - 15, sw2, col);
    rr(PX + 1, feet - 36, 23, 25, 7); ctx.fillStyle = col; ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 5;
    var aw = air ? -1.9 : -Math.sin(ph) * 1.0 - 0.2;
    ctx.beginPath(); ctx.moveTo(PX + 18, feet - 31); ctx.lineTo(PX + 18 + Math.cos(aw) * 15, feet - 31 + Math.sin(aw) * 15 + 5); ctx.stroke();
    ctx.beginPath(); ctx.arc(PX + 15, feet - 40, 8.5, 0, 6.2832); ctx.fillStyle = col; ctx.fill();
    ctx.fillStyle = p.runner2; ctx.fillRect(PX + 16, feet - 44, 9, 4);
  }
  function measure() {
    var w = cv.clientWidth || 600, dpr = Math.min(2, window.devicePixelRatio || 1), h = w * H / W;
    cssW = w;
    var pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
  }
  function resize() { measure(); if (S) draw(); }
  function draw() {
    if (!S) return;
    if (!cssW) measure();
    var p = pal(), rm = UP.reducedMotion();
    ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (S.shake > 0 && !rm) ctx.translate((Math.random() - 0.5) * 8 * S.shake, (Math.random() - 0.5) * 6 * S.shake);
    ctx.fillStyle = p.sky; ctx.fillRect(-20, -20, W + 40, H + 40);
    var bob = S.phase === 'idle' && !rm ? Math.sin(S.t * 2.2) * 2 : 0;
    ctx.beginPath(); ctx.arc(598, 92 + bob, 44, 0, 6.2832); ctx.fillStyle = p.sun; ctx.fill();
    hills(GY - 74, 26, 0.0075, S.dist * 0.12, p.far);
    hills(GY - 34, 22, 0.0115, S.dist * 0.3, p.mid);
    // ground
    ctx.fillStyle = p.ground; ctx.fillRect(-20, GY, W + 40, H - GY + 20);
    ctx.fillStyle = p.gtop; ctx.fillRect(-20, GY, W + 40, 4);
    var off = S.dist % 96, k;
    ctx.fillStyle = p.gmark;
    for (k = -1; k < 9; k++) ctx.fillRect(k * 96 - off, GY + 20, 48, 5);
    for (k = -1; k < 12; k++) ctx.fillRect(k * 64 - (S.dist * 0.8) % 64, GY + 42, 22, 3);
    // gantry rail for hanging beams
    ctx.fillStyle = p.beam; ctx.fillRect(-20, 60, W + 40, 5);
    for (k = 0; k < 12; k++) ctx.fillRect(k * 64 - (S.dist * 0.4) % 64, 50, 4, 10);
    for (k = 0; k < S.obstacles.length; k++) {
      var o = S.obstacles[k];
      if (o.type === 'crate') drawCrate(p, o); else if (o.type === 'beam') drawBeam(p, o); else drawSpikes(p, o);
    }
    for (k = 0; k < S.gems.length; k++) drawCoin(p, S.gems[k], S.t);
    ctx.save(); if (S.py === 0 || S.phase === 'idle') ctx.translate(0, -bob); drawRunner(p, S.t); ctx.restore();
    if (S.phase === 'idle' && !S.paused) {
      ctx.fillStyle = p.text; ctx.font = '600 26px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('Press Space or Jump to start', 372, 214);
    }
    if (S.phase === 'over' && !overlayOpen()) {
      ctx.fillStyle = 'rgba(12,12,11,0.5)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f6f4ee'; ctx.font = '600 28px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('Run over. Press Space or New run', W / 2, H / 2);
    }
    if (S.paused) {
      ctx.fillStyle = 'rgba(12,12,11,0.58)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f6f4ee'; ctx.font = '700 34px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('Paused', W / 2, H / 2 - 14);
      ctx.font = '500 19px ' + SANS; ctx.fillStyle = 'rgba(246,244,238,0.82)';
      ctx.fillText('Press P or Resume to carry on', W / 2, H / 2 + 24);
    }
  }

  /* ---------- flow ---------- */
  function newRun() {
    resultToken++; clearTimeout(kbTimer); stop();
    el.overlay.replaceChildren();
    S = fresh(); lastT = 0;
    paintHud(); setStatus('New run. Press Space or Jump to start.'); draw();
  }
  function active() { return !!S && !S.paused && !document.hidden && S.phase === 'run'; }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
  function loop(t) {
    raf = 0;
    if (!active()) { lastT = 0; return; }
    if (!S) return;
    if (!lastT) lastT = t;
    var dt = (t - lastT) / 1000; lastT = t;
    if (!S.paused) step(dt);
    draw();
    if (active()) raf = requestAnimationFrame(loop); else lastT = 0;
  }
  function kick() { if (!raf && active()) { lastT = 0; raf = requestAnimationFrame(loop); } }

  /* ---------- input ---------- */
  el.pause.addEventListener('click', togglePause);
  el.fresh.addEventListener('click', function () { UP.sfx('tap'); newRun(); });
  el.jump.addEventListener('pointerdown', function (e) { e.preventDefault(); jump(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { el.jump.addEventListener(ev, jumpRelease); });
  el.slide.addEventListener('pointerdown', function (e) { e.preventDefault(); clearTimeout(kbTimer); slideDown(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { el.slide.addEventListener(ev, slideUp); });
  el.jump.addEventListener('click', function (e) { if (e.detail === 0) { jump(); jumpRelease(); } });
  el.slide.addEventListener('click', function (e) { if (e.detail === 0) { slideDown(); clearTimeout(kbTimer); kbTimer = setTimeout(slideUp, 420); } });

  var ptr = null;
  cv.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!S || S.paused || S.phase === 'over' || overlayOpen()) return;
    ptr = { id: e.pointerId, y: e.clientY, slid: false };
    jump();
  });
  cv.addEventListener('pointermove', function (e) {
    if (!ptr || ptr.id !== e.pointerId || ptr.slid) return;
    if (e.clientY - ptr.y > 28) { ptr.slid = true; jumpRelease(); slideDown(); }
  });
  function ptrEnd(e) {
    if (!ptr || ptr.id !== e.pointerId) return;
    var p = ptr; ptr = null;
    if (p.slid) slideUp(); else jumpRelease();
  }
  cv.addEventListener('pointerup', ptrEnd);
  cv.addEventListener('pointercancel', ptrEnd);

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key;
    var isJump = k === ' ' || k === 'Spacebar' || k === 'ArrowUp' || k === 'w' || k === 'W';
    var isSlide = k === 'ArrowDown' || k === 's' || k === 'S';
    if (isJump || isSlide) {
      if (overlayOpen()) return;
      if (k === ' ' || k === 'ArrowUp' || k === 'ArrowDown') e.preventDefault();
      if (S.phase === 'over') { if (!e.repeat) { newRun(); jump(); } return; }
      if (S.paused) return;
      if (e.repeat) return;
      if (isJump) jump(); else slideDown();
      return;
    }
    if (k === 'p' || k === 'P' || k === 'Escape') { if (overlayOpen()) return; e.preventDefault(); togglePause(); }
    else if (k === 'n' || k === 'N') { if (overlayOpen() || e.repeat) return; e.preventDefault(); newRun(); }
  });
  document.addEventListener('keyup', function (e) {
    var k = e.key;
    if (k === ' ' || k === 'Spacebar' || k === 'ArrowUp' || k === 'w' || k === 'W') jumpRelease();
    else if (k === 'ArrowDown' || k === 's' || k === 'S') slideUp();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (S && S.phase === 'run' && !S.paused) { S.paused = true; paintHud(); lastT = 0; draw(); }
      stop();
    } else kick();
  });
  window.addEventListener('blur', function () { jumpRelease(); slideUp(); });

  if (window.ResizeObserver) new ResizeObserver(resize).observe(cv);
  else window.addEventListener('resize', resize);
  if (window.MutationObserver) new MutationObserver(function () { draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  // Test hook: read state, drive deterministic steps, place obstacles and coins.
  window.__dr = { get state() { return S; }, jump: jump, jumpRelease: jumpRelease, slideDown: slideDown, slideUp: slideUp, newRun: newRun, step: step, kick: kick };

  measure(); newRun();
})();
