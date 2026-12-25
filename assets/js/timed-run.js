/* 1UP Timed Run engine (shared by round/question games).
   Three difficulty modes: Easy 90s, Medium 60s, Hard 30s per round.
   A run has a single 3-hint budget; each round ends nil on timeout. */
(function () {
  'use strict';
  var UP = window.UP || (window.UP = {});
  var MODES = {
    easy: { id: 'easy', label: 'Easy', seconds: 90 },
    medium: { id: 'medium', label: 'Medium', seconds: 60 },
    hard: { id: 'hard', label: 'Hard', seconds: 30 },
  };
  var ORDER = ['easy', 'medium', 'hard'];
  var HINT_MAX = 3;

  function normalizeMode(value) {
    return ORDER.indexOf(value) >= 0 ? value : 'easy';
  }
  function mode(id) {
    return MODES[normalizeMode(id)];
  }
  function limitMs(id) {
    return mode(id).seconds * 1000;
  }
  function timerPhase(remainingMs, totalMs) {
    var left = Math.max(0, Number(remainingMs) || 0), total = Math.max(1, Number(totalMs) || 1);
    if (left <= 0) return 'out';
    if (left <= Math.min(10000, total / 3)) return 'danger';
    if (left <= Math.min(30000, total * 0.5)) return 'warn';
    return 'ok';
  }
  function formatScore(value) {
    var n = Math.round((Number(value) || 0) * 10) / 10;
    return Math.abs(n - Math.round(n)) < 0.001 ? String(Math.round(n)) : n.toFixed(1);
  }
  function formatClock(ms) {
    var secs = Math.max(0, Math.ceil((Number(ms) || 0) / 1000));
    var m = Math.floor(secs / 60), s = secs % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  /* A pausable countdown. Ticks 10x/second, hands the remaining time to
     onTick / onTimeout, and snapshots periodically through onSave. */
  function createTimer(opts) {
    var o = opts || {};
    var limit = Math.max(1, Number(o.limitMs) || 1000);
    var remaining = Math.max(0, Math.min(limit, typeof o.remainingMs === 'number' ? o.remainingMs : limit));
    var running = false, dead = false, handle = 0, endAt = 0, lastSave = 0, fired = false;

    function emit() {
      if (o.onTick) o.onTick(remaining, limit, timerPhase(remaining, limit));
    }
    function tick() {
      if (!running || dead) return;
      var now = Date.now();
      remaining = Math.max(0, endAt - now);
      emit();
      if (remaining <= 0) {
        running = false;
        clearInterval(handle); handle = 0;
        if (o.onSave) o.onSave(0);
        if (!fired && o.onTimeout) { fired = true; o.onTimeout(); }
        return;
      }
      if (o.onSave && now - lastSave >= 250) { lastSave = now; o.onSave(remaining); }
    }
    function start(ms) {
      if (dead) return;
      if (typeof ms === 'number') remaining = Math.max(0, Math.min(limit, ms));
      fired = false;
      if (remaining <= 0) { emit(); if (o.onSave) o.onSave(0); if (o.onTimeout) o.onTimeout(); return; }
      endAt = Date.now() + remaining;
      if (!running) { running = true; clearInterval(handle); handle = setInterval(tick, 100); }
      lastSave = Date.now();
      emit();
    }
    function pause() {
      if (!running || dead) return;
      remaining = Math.max(0, endAt - Date.now());
      running = false;
      clearInterval(handle); handle = 0;
      if (o.onSave) o.onSave(remaining);
      emit();
    }
    function resume() {
      if (dead || running) return;
      start(remaining);
    }
    function stop(save) {
      if (running) {
        remaining = Math.max(0, endAt - Date.now());
        running = false;
        clearInterval(handle); handle = 0;
        if (save !== false && o.onSave) o.onSave(remaining);
      }
      emit();
    }
    function reset(ms) {
      remaining = Math.max(0, Math.min(limit, typeof ms === 'number' ? ms : limit));
      fired = false;
      if (running) endAt = Date.now() + remaining;
      emit();
    }
    function destroy() {
      dead = true; running = false;
      clearInterval(handle); handle = 0;
    }
    return {
      start: start, pause: pause, resume: resume, stop: stop, reset: reset, destroy: destroy,
      getRemaining: function () { return running ? Math.max(0, endAt - Date.now()) : remaining; },
      isRunning: function () { return running; },
      limit: function () { return limit; },
    };
  }

  UP.timedRun = {
    MODES: MODES,
    ORDER: ORDER,
    HINT_MAX: HINT_MAX,
    normalizeMode: normalizeMode,
    mode: mode,
    limitMs: limitMs,
    timerPhase: timerPhase,
    formatScore: formatScore,
    formatClock: formatClock,
    createTimer: createTimer,
  };
})();
