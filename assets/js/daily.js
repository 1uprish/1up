/* Shared deterministic daily-puzzle selector for 1UP.
 * Replaces the old per-game sequential/hash formulas with one engine:
 *   - cyrb128 string hash + sfc32 PRNG (not Math.random, not legacy mulberry32)
 *   - Fisher-Yates shuffle
 *   - daily index picked from a fresh shuffled permutation for each full cycle of
 *     the bank, so every item appears once per cycle in random order and only
 *     repeats after the whole bank has been used.
 * Same local calendar date => same result for every player. No network needed.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) { root.UP = root.UP || {}; root.UP.daily = api; }
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  var DAY = 86400000;
  var EPOCH_DAY = Math.floor(Date.UTC(2026, 0, 1) / DAY);

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function todayKey(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function dayNumber(d) {
    d = d || new Date();
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
  }
  function puzzleNo(d) { return dayNumber(d) - EPOCH_DAY + 1; }
  function dayFromKey(key) {
    var p = String(key).split('-');
    return Math.max(1, Math.round((Date.UTC(+p[0], +p[1] - 1, +p[2]) - Date.UTC(2026, 0, 1)) / DAY) + 1);
  }

  /* cyrb128: string -> four independent 32-bit seeds. */
  function hash128(str) {
    str = String(str);
    var h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762, i, k;
    for (i = 0; i < str.length; i++) {
      k = str.charCodeAt(i);
      h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
      h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
      h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
      h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
    }
    h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
    h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
    h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
    h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
    h1 ^= (h2 ^ h3 ^ h4); h2 ^= h1; h3 ^= h1; h4 ^= h1;
    return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
  }

  /* sfc32: small fast full-period PRNG returning floats in [0, 1). */
  function sfc32(a, b, c, d) {
    return function () {
      a |= 0; b |= 0; c |= 0; d |= 0;
      var t = (((a + b) | 0) + d) | 0;
      d = (d + 1) | 0;
      a = b ^ (b >>> 9);
      b = (c + (c << 3)) | 0;
      c = (c << 21) | (c >>> 11);
      c = (c + t) | 0;
      return (t >>> 0) / 4294967296;
    };
  }

  function rng(seedStr) {
    var h = hash128(seedStr);
    var rnd = sfc32(h[0], h[1], h[2], h[3]);
    for (var i = 0; i < 8; i++) rnd();
    return rnd;
  }

  function seedInt(seedStr) { return hash128(seedStr)[0] >>> 0; }

  function shuffleIndices(n, seedStr) {
    n = n | 0;
    var a = new Array(n), rnd = rng(seedStr), i, j, t;
    for (i = 0; i < n; i++) a[i] = i;
    for (i = n - 1; i > 0; i--) {
      j = Math.floor(rnd() * (i + 1));
      t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* Deterministic shuffle of an array (returns a new array). */
  function shuffle(arr, seedStr) {
    var idx = shuffleIndices(arr.length, seedStr), out = new Array(arr.length), i;
    for (i = 0; i < arr.length; i++) out[i] = arr[idx[i]];
    return out;
  }

  var permCache = {};
  function perm(n, key, cycle) {
    var k = key + '|' + n + '|' + cycle;
    if (!permCache[k]) permCache[k] = shuffleIndices(n, '1up:daily:' + key + ':cycle:' + cycle);
    return permCache[k];
  }

  /* Daily index for a bank of n items. Each cycle of n days uses a newly shuffled
   * permutation, so all items appear once per cycle and only repeat after the
   * full bank. `day` is any integer day index (e.g. puzzleNo - 1). */
  function pick(n, key, day) {
    n = n | 0;
    if (n <= 0) return 0;
    day = Math.floor(Number(day) || 0);
    var cycle = Math.floor(day / n), pos = day - cycle * n;
    if (pos < 0) pos += n;
    return perm(n, key, cycle)[pos];
  }

  /* k distinct random indices from 0..n-1 for a single day (partial Fisher-Yates). */
  function sample(n, k, key, day) {
    n = n | 0; k = Math.min(Math.max(0, k | 0), n);
    day = Math.floor(Number(day) || 0);
    var rnd = rng('1up:daily:sample:' + key + ':' + day);
    var a = new Array(n), i, j, t;
    for (i = 0; i < n; i++) a[i] = i;
    for (i = 0; i < k; i++) {
      j = i + Math.floor(rnd() * (n - i));
      t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a.slice(0, k);
  }

  return {
    DAY: DAY,
    EPOCH_DAY: EPOCH_DAY,
    todayKey: todayKey,
    dayNumber: dayNumber,
    puzzleNo: puzzleNo,
    dayFromKey: dayFromKey,
    hash128: hash128,
    seedInt: seedInt,
    rng: rng,
    shuffleIndices: shuffleIndices,
    shuffle: shuffle,
    perm: perm,
    pick: pick,
    sample: sample
  };
});
