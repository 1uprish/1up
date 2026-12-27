/* Wall Go · 1UP. 7x7 wall-building territory game (The Devil's Plan, Season 2 Day 5 prison match).
   Rules: columns A-G, rows 1-7; the board edge is a wall; none at the start. Duel: 4 pieces each, Red holds B2 and F6,
   Blue F2 and B6, the other two are placed R, B, B, R. Three players: 2 pieces each, placed R, B, G, G, B, R.
   Turn: move a piece 0-2 orthogonal steps (straight or one corner, never through or onto walls or pieces; staying put
   needs a legal step), then build one wall on an open interior side of its square (never the border; walls block
   everyone). 3 players only: once per game, break an adjacent wall and step through the gap as step one, then build.
   No legal move = skipped; the game ends when no region mixes players or nobody can act. Scoring: single-owner
   region = all its squares; empty = 0; stuck mixed region = 1 per piece. Most squares wins; tie -> largest region;
   still tied -> shared. Sources: quoridorgame.com/en/wall-go/rules/ , devilstable.app/games/wall-go
   Keys: arrows move cursor / pick a wall side, Enter acts, Esc cancels, B picks a wall to break. */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="wall-go"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('wall-go');

  /* == ENGINE:BEGIN == */
var NC = 49, NW = 84, TMP = [];
var PO = { 2: [2, 6, 7, 3], 3: [0, 2, 4, 5, 3, 1] }, FIX = [8, 40, -1, -1, 12, 36, -1, -1];
var LV = { easy: { k: 1, n: 1.6, pw: 0.5 }, medium: { k: 1, n: 0.2 }, hard: { k: 16, n: 0.02 } };
function own(m, i) { return i >> (m === 2 ? 2 : 1); }
function nb(i, d) { var r = (i / 7) | 0, c = i % 7; return d === 0 ? (r ? i - 7 : -1) : d === 1 ? (c < 6 ? i + 1 : -1) : d === 2 ? (r < 6 ? i + 7 : -1) : (c ? i - 1 : -1); }
function eg(i, d) { var r = (i / 7) | 0, c = i % 7; return d === 0 ? (r ? 35 + r * 7 + c : -1) : d === 1 ? (c < 6 ? r * 6 + c : -1) : d === 2 ? (r < 6 ? 42 + r * 7 + c : -1) : (c ? r * 6 + c - 1 : -1); }
function ec(e) { var i = e < 42 ? ((e / 6) | 0) * 7 + e % 6 : e - 42; return [i, e < 42 ? i + 1 : i + 7]; }
function cn(i) { return 'ABCDEFG'.charAt(i % 7) + (((i / 7) | 0) + 1); }
function one(m) { return (m & (m - 1)) === 0; }
function cl(S) { return { mode: S.mode, phase: S.phase, turn: S.turn, diff: S.diff, pc: S.pc.slice(), walls: S.walls.slice(), brk: S.brk.slice(), seq: S.seq, seed: S.seed }; }
function addD(o, pi, dst, b, w) {
for (var d = 0; d < 4; d++) { var f = eg(dst, d); if (f >= 0 && !w[f]) o.push([pi, dst, f, b]); }
}
function genActions(m, w, pc, bk, p, o) {
o.length = 0;
var occ = new Uint8Array(NC), i, k, d, j, e, q, adj = [], seen = new Uint8Array(NC), base = m === 2 ? p << 2 : p << 1;
for (i = 0; i < 8; i++) if (pc[i] >= 0) occ[pc[i]] = 1;
for (k = 0; k < (m === 2 ? 4 : 2); k++) {
var pi = base + k, c0 = pc[pi];
if (c0 < 0) continue;
adj.length = 0; seen.fill(0);
for (d = 0; d < 4; d++) { e = eg(c0, d); if (e >= 0 && !w[e]) { j = nb(c0, d); if (!occ[j]) { adj.push(j); seen[j] = 1; } } }
if (adj.length) {
addD(o, pi, c0, -1, w);
for (i = 0; i < adj.length; i++) {
j = adj[i]; addD(o, pi, j, -1, w);
for (d = 0; d < 4; d++) { e = eg(j, d); if (e >= 0 && !w[e]) { q = nb(j, d); if (!occ[q] && !seen[q] && q !== c0) { seen[q] = 1; addD(o, pi, q, -1, w); } } }
}
}
if (m === 3 && bk[p]) for (d = 0; d < 4; d++) {
e = eg(c0, d); if (e < 0 || !w[e]) continue;
j = nb(c0, d); if (occ[j]) continue;
seen.fill(0); seen[j] = 1; addD(o, pi, j, e, w);
for (i = 0; i < 4; i++) { q = eg(j, i); if (q >= 0 && !w[q]) { q = nb(j, i); if (!occ[q] && !seen[q]) { seen[q] = 1; addD(o, pi, q, e, w); } } }
}
}
return o;
}
function comps(m, w, pc) {
var occ = new Uint8Array(NC), of = new Int8Array(NC).fill(-1), sz = [], mk = [], st = [], i, k, d, q;
for (i = 0; i < 8; i++) if (pc[i] >= 0) occ[pc[i]] = 1;
for (i = 0; i < NC; i++) if (of[i] < 0) {
var id = sz.length, s = 0, mm = 0;
of[i] = id; st.push(i);
while (st.length) {
var c = st.pop(); s++;
if (occ[c]) for (k = 0; k < 8; k++) if (pc[k] === c) mm |= 1 << own(m, k);
for (d = 0; d < 4; d++) { var e = eg(c, d); if (e >= 0 && !w[e]) { q = nb(c, d); if (of[q] < 0) { of[q] = id; st.push(q); } } }
}
sz.push(s); mk.push(mm);
}
return { of: of, sz: sz, mk: mk, occ: occ };
}
function scoreOf(m, w, pc) {
var C = comps(m, w, pc), sc = [], rg = [], lg = [], p, i, d, q, e, pins = [], st;
for (p = 0; p < m; p++) { sc.push(0); rg.push(0); lg.push(0); }
for (i = 0; i < C.sz.length; i++) pins.push([]);
for (i = 0; i < 8; i++) if (pc[i] >= 0) pins[C.of[pc[i]]].push(i);
for (i = 0; i < C.sz.length; i++) {
var mm = C.mk[i];
if (!mm) continue;
if (one(mm)) {
for (p = 0; !(mm & (1 << p)); p++);
sc[p] += C.sz[i]; rg[p]++; lg[p] = Math.max(lg[p], C.sz[i]);
} else {
for (st = 1, q = 0; q < pins[i].length && st; q++) {
var c = pc[pins[i][q]];
for (d = 0; d < 4; d++) { e = eg(c, d); if (e >= 0 && !w[e] && !C.occ[nb(c, d)]) { st = 0; break; } }
}
if (st) for (q = 0; q < pins[i].length; q++) { sc[p = own(m, pins[i][q])]++; lg[p] = Math.max(lg[p], 1); }
}
}
return { sc: sc, rg: rg, lg: lg, of: C.of, mk: C.mk, sz: C.sz };
}
function outcome(m, sc, lg) {
var top = Math.max.apply(null, sc.slice(0, m)), t = [], ml = -1, i;
for (i = 0; i < m; i++) if (sc[i] === top) t.push(i);
if (t.length === 1) return t;
for (i = 0; i < t.length; i++) ml = Math.max(ml, lg[t[i]]);
return t.filter(function (p) { return lg[p] === ml; });
}
function resultOf(S) { var r = scoreOf(S.mode, S.walls, S.pc); return { sc: r.sc, rg: r.rg, lg: r.lg, win: outcome(S.mode, r.sc, r.lg), why: S.why || 'sealed', counted: false }; }
function advance(S, by) {
var m = S.mode, t = S.turn, k, C;
C = comps(m, S.walls, S.pc);
for (k = 0; k < C.mk.length; k++) if (C.mk[k] && !one(C.mk[k])) break;
if (k === C.mk.length) { S.phase = 'over'; S.why = 'sealed'; return; }
for (k = 0; k < m; k++) {
if (by >= 0 || k) t = (t + 1) % m;
if (genActions(m, S.walls, S.pc, S.brk, t, TMP).length) { S.turn = t; return; }
}
S.phase = 'over'; S.why = 'stuck';
}
function applyAct(S, a) {
var p = own(S.mode, a[0]);
if (a[3] >= 0) { S.walls[a[3]] = 0; S.brk[p] = 0; }
S.pc[a[0]] = a[1]; S.walls[a[2]] = 1; S.seq++; S.turn = p;
advance(S, p);
}
function placeAt(S, c) {
S.pc[PO[S.mode][S.place]] = c; S.place++; S.seq++;
if (S.place === PO[S.mode].length) { S.phase = 'move'; S.turn = 0; advance(S, -1); }
else S.turn = own(S.mode, PO[S.mode][S.place]);
}
function noise(S, a) {
var h = (Math.imul(S.seq, 2654435761) + (a ? Math.imul(a[0], 97) + Math.imul(a[1], 7919) + Math.imul(a[2], 104729) + Math.imul(a[3] + 1, 1299709) : 313) + Math.imul(S.seed | 0, 15485863)) | 0;
h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); h ^= h >>> 16;
return (h >>> 0) / 4294967296;
}
function termVal(S, me) {
var r = scoreOf(S.mode, S.walls, S.pc), w = outcome(S.mode, r.sc, r.lg), b = 0, p;
for (p = 0; p < S.mode; p++) if (p !== me) b = Math.max(b, r.sc[p]);
return w.length === 1 && w[0] === me ? 400 + (r.sc[me] - b) * 8 : w.indexOf(me) >= 0 ? 0 : -400 + (r.sc[me] - b) * 8;
}
function evalFor(S, me) {
var m = S.mode, w = S.walls, pc = S.pc, bk = S.brk, C = comps(m, w, pc), i, p, d, k, c, e, q, mm, id, sc = [0, 0, 0], pot = [0, 0, 0], mob = [0, 0, 0], opn = [0, 0, 0], act = [0, 0, 0], mix = [];
for (i = 0; i < C.sz.length; i++) {
mm = C.mk[i];
if (!mm) continue;
if (one(mm)) { for (p = 0; !(mm & (1 << p)); p++); sc[p] += C.sz[i]; } else mix.push(i);
}
for (i = 0; i < 8; i++) {
c = pc[i]; if (c < 0) continue;
id = C.of[c]; if (one(C.mk[id])) continue;
for (mm = q = 0, d = 0; d < 4; d++) { e = eg(c, d); if (e >= 0 && !w[e]) { q++; if (!C.occ[nb(c, d)]) mm++; } }
p = own(m, i); mob[p] += mm; opn[p] += q; if (mm) act[p]++;
}
var any = act[0] + act[1] + act[2] > 0;
if (!any && m === 3) for (p = 0; p < 3 && !any; p++) if (bk[p]) for (k = 0; k < 2 && !any; k++) {
c = pc[p * 2 + k]; if (c < 0) continue;
for (d = 0; d < 4; d++) { e = eg(c, d); if (e >= 0 && w[e] && !C.occ[nb(c, d)]) { any = 1; break; } }
}
if (!mix.length || !any) return termVal(S, me);
var ownr = new Int8Array(NC).fill(-1), qu = new Int8Array(NC), qh = 0, qt = 0, n = m === 2 ? 4 : 2;
for (k = 0; k < m; k++) for (p = (S.turn + k) % m, i = 0; i < n; i++) { c = pc[p * n + i]; if (c >= 0) { ownr[c] = p; qu[qt++] = c; } }
while (qh < qt) {
c = qu[qh++];
for (d = 0; d < 4; d++) { e = eg(c, d); if (e >= 0 && !w[e] && ownr[q = nb(c, d)] < 0) { ownr[q] = ownr[c]; qu[qt++] = q; } }
}
for (i = 0; i < NC; i++) if (ownr[i] >= 0 && !one(C.mk[C.of[i]])) pot[ownr[i]]++;
var lv = LV[S.diff], eq = [0, 0, 0], bo = -1e9, oa = 0, wc = 0;
if (m === 3) for (i = 0; i < NW; i++) wc += w[i];
for (p = 0; p < m; p++) {
eq[p] = sc[p] * 1.12 + pot[p] * (lv && lv.pw !== undefined ? lv.pw : 0.94) + mob[p] * 0.07 + opn[p] * 0.02 + (m === 3 ? bk[p] * (1 + wc * 0.045) : 0);
if (p !== me) { bo = Math.max(bo, eq[p]); oa = Math.max(oa, act[p]); }
}
return eq[me] - bo - (!act[me] && oa ? 2.6 * oa : act[me] && !oa ? -2 : 0);
}
function aiChoose(S, me) {
var lv = LV[S.diff] || LV.medium, m = S.mode, acts = genActions(m, S.walls, S.pc, S.brk, me, []), L = [], i, a, S1, S2, v, r, reps, worst, ob, sb, opp, vs, K;
if (!acts.length) return null;
for (i = 0; i < acts.length; i++) {
a = acts[i]; S1 = cl(S); applyAct(S1, a);
L.push({ a: a, s: S1, v: (S1.phase === 'over' ? termVal(S1, me) : evalFor(S1, me)) + noise(S, a) * lv.n });
}
L.sort(function (x, y) { return y.v - x.v; });
if (lv.k > 1 && L.length > 1) {
for (i = 0, K = Math.min(lv.k, L.length); i < K; i++) {
S1 = L[i].s; if (S1.phase === 'over') continue;
opp = S1.turn; reps = genActions(m, S1.walls, S1.pc, S1.brk, opp, []);
if (!reps.length) continue;
for (worst = 1e9, ob = sb = -1e9, r = 0; r < reps.length; r++) {
S2 = cl(S1); applyAct(S2, reps[r]);
if (m === 2) { v = S2.phase === 'over' ? termVal(S2, me) : evalFor(S2, me); worst = Math.min(worst, v); }
else { vs = S2.phase === 'over' ? termVal(S2, opp) : evalFor(S2, opp); if (vs > ob) { ob = vs; sb = S2.phase === 'over' ? termVal(S2, me) : evalFor(S2, me); } }
}
L[i].v = (m === 2 ? worst : sb) + noise(S, L[i].a) * lv.n;
}
L.sort(function (x, y) { return y.v - x.v; });
}
return L[0].a;
}
function aiPlace(S) {
var lv = LV[S.diff] || LV.medium, m = S.mode, pi = PO[m][S.place], p = own(m, pi), best = -1, bv = -1e9, i, c, S1, v;
for (c = 0; c < NC; c++) {
if (S.pc.indexOf(c) >= 0) continue;
S1 = cl(S); S1.pc[pi] = c; S1.turn = p; v = evalFor(S1, p) + noise(S, [pi, c, 0, 0]) * (lv.n + 0.05);
if (v > bv) { bv = v; best = c; }
}
return best;
}
function freshState(m, d, r, seed) {
var pc = new Int8Array(8).fill(-1), i;
if (m === 2) for (i = 0; i < 8; i++) pc[i] = FIX[i];
return { mode: m, phase: 'place', turn: 0, diff: d || 'medium', rival: r || 'cpu', pc: pc, walls: new Uint8Array(NW), brk: m === 2 ? new Uint8Array(2) : new Uint8Array([1, 1, 1]), place: 0, seq: 0, seed: (seed || ((Date.now() & 0x7fffffff) || 7)) | 0, why: '', result: null };
}
function packState(S) {
var w = [], i;
for (i = 0; i < NW; i++) if (S.walls[i]) w.push(i);
return { mode: S.mode, phase: S.phase, turn: S.turn, diff: S.diff, rival: S.rival, pc: [].slice.call(S.pc), walls: w, brk: [].slice.call(S.brk), place: S.place, seq: S.seq, seed: S.seed, why: S.why, result: S.result };
}
function unpackState(o) {
if (!o || (o.mode !== 2 && o.mode !== 3) || !Array.isArray(o.pc) || !Array.isArray(o.walls)) return null;
var m = o.mode, n = m === 2 ? 8 : 6, pc = new Int8Array(8).fill(-1), w = new Uint8Array(NW), seen = new Uint8Array(NC), i, c, or = o.result;
if (o.pc.length < n || o.pc.length > 8 || o.walls.length > NW) return null;
for (i = 0; i < n; i++) { c = o.pc[i]; if (c != -1) { if (c < 0 || c > 48 || c % 1 || seen[c]) return null; seen[c] = 1; pc[i] = c; } }
for (i = 0; i < o.walls.length; i++) { c = o.walls[i]; if (c < 0 || c > 83 || c % 1 || w[c]) return null; w[c] = 1; }
var ph = o.phase === 'place' || o.phase === 'over' ? o.phase : 'move', bk = new Uint8Array(m === 2 ? 2 : 3), pl = ph === 'place' ? Math.min(PO[m].length - 1, Math.max(0, o.place | 0)) : PO[m].length;
if (m === 3) for (i = 0; i < 3; i++) bk[i] = Array.isArray(o.brk) ? +!!o.brk[i] : 1;
var S = { mode: m, phase: ph, turn: ph === 'place' ? own(m, PO[m][pl]) : Math.max(0, Math.min(m - 1, o.turn | 0)), diff: LV[o.diff] ? o.diff : 'medium', rival: o.rival === 'local' && m === 2 ? 'local' : 'cpu', pc: pc, walls: w, brk: bk, place: pl, seq: Math.max(0, o.seq | 0), seed: (o.seed | 0) || 7, why: typeof o.why === 'string' ? o.why : '', result: null };
if (ph === 'over' && or && Array.isArray(or.sc) && or.sc.length === m && Array.isArray(or.lg)) S.result = { sc: or.sc.slice(), rg: Array.isArray(or.rg) ? or.rg.slice() : [], lg: or.lg.slice(), win: Array.isArray(or.win) ? or.win.slice() : [], why: or.why || 'sealed', counted: true };
else if (ph === 'over') { S.phase = 'move'; advance(S, -1); }
return S;
}
var nameStore = {};
function nameKey() { return S.mode === 3 ? 'three' : S.rival === 'local' ? 'duel-local' : 'duel-cpu'; }
function defaultNames(key) { return key === 'three' ? ['Player 1', 'Player 2', 'Player 3'] : key === 'duel-local' ? ['Player 1', 'Player 2'] : ['You', 'Computer']; }
function cleanName(s) { return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 14); }
function dispNames() {
var key = nameKey(), d = defaultNames(key), saved = Array.isArray(nameStore[key]) ? nameStore[key] : [], out = [], i;
for (i = 0; i < d.length; i++) out.push(cleanName(saved[i]) || d[i]);
return out;
}
function pname(p) { return dispNames()[p] || ''; }
function readNames() { var o = store.get('names', null); nameStore = o && typeof o === 'object' ? o : {}; }
function saveNames(arr) { nameStore[nameKey()] = arr; store.set('names', nameStore); }
var SD = ['up', 'right', 'down', 'left'], SU = ['North', 'East', 'South', 'West'];
function q(s) { return root.querySelector(s); }
var bd = q('[data-board]'), wl = q('[data-walls]'), sl = q('[data-slots]'), pcs = q('[data-pieces]'), cue = q('[data-cur]'), ov = q('[data-overlay]'), st = q('[data-status]'), newB = q('[data-new]'), rb = q('[data-rival-box]'), timeEl = q('[data-time]'), statW = q('[data-w]'), statL = q('[data-l]'), statD = q('[data-d]');
var cellEls = [].slice.call(q('[data-cells]').children), pieceEls = [].slice.call(pcs.children), chipEls = [0, 1, 2].map(function (p) { var d = q('[data-chip="' + p + '"]'); return { root: d, n: d.querySelector('.go-chip__n'), name: d.querySelector('.go-chip__name'), tag: d.querySelector('.go-chip__tag') }; }), S = null, stats = null, shown = null, timer = 0, gen = 0, rtok = 0, clockSecs = 0, clockTimer = 0, clockStart = 0;
var ui = { sel: -1, brk: -1, dest: -1, ks: -1, cur: 24 };
function each(s, f) { [].forEach.call(root.querySelectorAll(s), f); }
function tpos(k) { return (k + 0.5) * 100 / 7 / 0.112 + '%'; }
function cpos(k) { return (k + 0.5) * 100 / 7 / 0.14286 + '%'; }
function epos(e) { return e < 42 ? [((e % 6) + 1) * 100 / 7 + '%', (((e / 6) | 0) + 0.5) * 100 / 7 + '%'] : [(((e - 42) % 7) + 0.5) * 100 / 7 + '%', ((((e - 42) / 7) | 0) + 1) * 100 / 7 + '%']; }
function sideAt(c, e) { for (var d = 0; d < 4; d++) if (eg(c, d) === e) return d; return -1; }
function eLab(e) { var c = ec(e); return cn(c[0]) + '\u2013' + cn(c[1]); }
function has(a, pi, dst, w, b) { for (var i = 0; i < a.length; i++) { var x = a[i]; if (x[0] === pi && x[1] === dst && x[3] === b && (w < 0 || x[2] === w)) return 1; } return 0; }
function brkList(a, pi) { var o = [], i; for (i = 0; i < a.length; i++) if (a[i][0] === pi && a[i][3] >= 0 && o.indexOf(a[i][3]) < 0) o.push(a[i][3]); return o; }
function isAI(p) { return S.mode === 3 ? p > 0 : S.rival === 'cpu' && p === 1; }
function actsNow() { return genActions(S.mode, S.walls, S.pc, S.brk, S.turn, []); }
function say(m) { st.textContent = m; }
function fmtClock(sec) { var m = Math.floor(sec / 60), r = sec % 60; return m + ':' + (r < 10 ? '0' : '') + r; }
function paintClock() { if (timeEl) timeEl.textContent = fmtClock(clockSecs); }
function stopClock() { if (clockTimer) { clearInterval(clockTimer); clockTimer = 0; } }
function startClock() {
  stopClock();
  if (!S || S.phase === 'over') return;
  clockStart = Date.now() - clockSecs * 1000;
  clockTimer = setInterval(function () {
    if (!S || S.phase === 'over') { stopClock(); return; }
    clockSecs = Math.floor((Date.now() - clockStart) / 1000);
    paintClock();
    try { store.set('time', clockSecs); } catch (e) {}
  }, 250);
}
function resetClock() { clockSecs = 0; paintClock(); try { store.set('time', 0); } catch (e) {} startClock(); }
function focusB() { bd.focus({ preventScroll: true }); }
function resetUi() { ui.sel = ui.brk = ui.dest = ui.ks = -1; }
function save() { store.set('state', packState(S)); }
function loadStats() { var s = store.get('stats', {}), o = { duel: { w: 0, d: 0, l: 0 }, three: { w: 0, d: 0, l: 0 } }, k, j; for (k in o) for (j in o[k]) o[k][j] = Math.max(0, (s && s[k] && s[k][j]) | 0); return o; }
function describe(p, from, a) {
return pname(p) + (a[3] >= 0 ? ' breaks a wall and moves ' : from === a[1] ? ' stays at ' : ' moves ') + cn(from) + (from === a[1] ? '' : ' to ' + cn(a[1])) + ', builds a wall.';
}
function nextNote(by) {
if (S.phase === 'over') return S.result && S.result.why === 'stuck' ? ' Nobody can move; game over.' : ' Game over.';
var s = '', t = by;
for (var k = 0; k < S.mode && (t = (t + 1) % S.mode) !== S.turn; k++) s += ' ' + pname(t) + ' skipped.';
return s + ' ' + pname(S.turn) + ' to move.';
}
function newGame(m) {
gen++; clearTimeout(timer); rtok++;
S = freshState(m, S ? S.diff : 'medium', S ? S.rival : 'cpu', (Date.now() & 0x7fffffff) || 7);
shown = null; resetUi(); ov.replaceChildren(); save(); resetClock(); render(); schedAi();
say('New game. ' + pname(S.turn) + ' first.');
}
function complete() {
var r = resultOf(S), key = S.mode === 3 ? 'three' : S.rival === 'cpu' ? 'duel' : null;
stopClock(); try { store.set('time', clockSecs); } catch (e) {}
S.result = r; r.counted = true;
if (!key) return;
stats[key][r.win.length > 1 ? 'd' : r.win[0] ? 'l' : 'w']++;
store.set('stats', stats);
}
function sync() {
clearTimeout(timer);
if (S.phase === 'move') advance(S, -1);
if (S.phase === 'over' && !S.result) complete();
save(); render();
if (S.phase === 'over') showResult(false); else schedAi();
}
function schedAi() {
clearTimeout(timer);
if (S.phase === 'over' || !isAI(S.turn)) return;
var g = gen;
timer = setTimeout(function () { if (g === gen) aiStep(); }, UP.reducedMotion() ? 0 : S.phase === 'place' ? 200 : 300);
}
function aiStep() {
var c, pl, a, p, from;
if (S.phase === 'place') {
if (!isAI(S.turn) || (c = aiPlace(S)) < 0) return;
pl = own(S.mode, PO[S.mode][S.place]);
placeAt(S, c); UP.sfx('tap'); say(pname(pl) + ' at ' + cn(c) + '.'); sync(); return;
}
if (S.phase !== 'move' || !isAI(S.turn) || !(a = aiChoose(S, p = S.turn))) return;
from = S.pc[a[0]]; applyAct(S, a); resetUi(); UP.sfx(a[3] >= 0 ? 'ok' : 'move');
say(describe(p, from, a) + nextNote(p)); sync();
}
function place(c) {
var pl = own(S.mode, PO[S.mode][S.place]);
placeAt(S, c); UP.sfx('tap');
say(pname(pl) + ' at ' + cn(c) + '. ' + pname(S.turn) + (S.phase === 'move' ? ' to move.' : ' next.'));
sync();
}
function pick(pi) { ui.sel = pi; ui.dest = ui.brk = ui.ks = -1; UP.sfx('tap'); say(pname(S.turn) + ' at ' + cn(S.pc[pi]) + ' selected.'); render(); }
function build(c) { ui.dest = c; ui.ks = -1; UP.sfx('move'); render(); say('At ' + cn(c) + '. Build a wall.'); }
function commit(a) { var p = S.turn, from = S.pc[a[0]]; applyAct(S, a); resetUi(); UP.sfx('ok'); say(describe(p, from, a) + nextNote(p)); sync(); }
function onCell(c) {
if (S.phase === 'over') return;
var m = S.mode, p = S.turn, i, at = -1, a, acts, was;
if (S.phase === 'place') { if (!isAI(p) && S.pc.indexOf(c) < 0) place(c); return; }
if (isAI(p)) return;
acts = actsNow();
for (i = 0; i < 8; i++) if (S.pc[i] === c && own(m, i) === p) at = i;
if (ui.dest >= 0) {
was = ui.dest; ui.dest = -1; ui.ks = -1;
if (c === was) { render(); say('Build cancelled.'); return; }
}
if (ui.brk >= 0) {
if (at === ui.sel) { ui.brk = -1; render(); say('Break cancelled.'); return; }
if (ui.sel >= 0 && has(acts, ui.sel, c, -1, ui.brk)) { build(c); return; }
if (at >= 0) { pick(at); return; }
ui.sel = ui.brk = -1; render(); return;
}
if (ui.sel < 0 || (at >= 0 && at !== ui.sel)) { if (at >= 0) pick(at); return; }
for (i = 0; i < acts.length; i++) { a = acts[i]; if (a[0] === ui.sel && a[1] === c && a[3] < 0) { build(c); return; } }
ui.sel = -1; render();
}
function onSlot(e) {
if (S.phase !== 'move' || isAI(S.turn) || ui.sel < 0) return;
var acts = actsNow();
if (ui.dest >= 0) {
if (has(acts, ui.sel, ui.dest, e, ui.brk)) { commit([ui.sel, ui.dest, e, ui.brk]); return; }
if (ui.brk === e) { ui.brk = -1; ui.ks = -1; UP.sfx('tap'); render(); say('Break cancelled.'); }
return;
}
if (ui.brk === e) { ui.brk = -1; UP.sfx('tap'); render(); say('Break cancelled.'); return; }
if (brkList(acts, ui.sel).indexOf(e) < 0) return;
ui.brk = e; ui.dest = -1; ui.ks = -1; UP.sfx('tap'); render(); say('Break ' + eLab(e) + ' marked.');
}
function kbOn() { root.classList.add('is-kb'); }
function arrow(d) {
var c = ui.cur % 7, r = (ui.cur / 7) | 0;
if (d === 0) r = Math.max(0, r - 1); else if (d === 1) c = Math.min(6, c + 1); else if (d === 2) r = Math.min(6, r + 1); else c = Math.max(0, c - 1);
ui.cur = r * 7 + c; render();
}
function enter() {
if (S.phase === 'over') return;
if (S.phase === 'place') { if (!isAI(S.turn)) onCell(ui.cur); return; }
if (isAI(S.turn)) return;
var acts, side = -1, d, e;
if (ui.dest >= 0) {
acts = actsNow();
for (d = 0; d < 4 && side < 0; d++) {
if (ui.ks >= 0 && d !== ui.ks) continue;
e = eg(ui.dest, d); if (e >= 0 && has(acts, ui.sel, ui.dest, e, ui.brk)) side = e;
}
if (side >= 0) onSlot(side);
return;
}
onCell(ui.cur);
}
function esc() {
if (ui.brk >= 0) { ui.brk = -1; render(); say('Break cancelled.'); return; }
if (ui.dest >= 0) { ui.dest = -1; ui.ks = -1; render(); say('Build cancelled.'); return; }
if (ui.sel >= 0) { ui.sel = -1; render(); say('Selection cleared.'); }
}
function bKey() {
if (S.phase !== 'move' || isAI(S.turn) || ui.sel < 0 || ui.dest >= 0) return;
var list = brkList(actsNow(), ui.sel), cc;
if (!list.length) { UP.sfx('bad'); say(S.mode !== 3 ? 'No wall breaks in two-player games.' : S.brk[S.turn] ? 'No wall here to break.' : 'Break already used.'); return; }
ui.brk = list[(list.indexOf(ui.brk) + 1) % list.length]; ui.dest = ui.ks = -1;
cc = ec(ui.brk); ui.cur = cc[0] === S.pc[ui.sel] ? cc[1] : cc[0];
UP.sfx('tap'); render();
say('Break ' + eLab(ui.brk) + '. Pick a square beyond the gap; B cycles walls.');
}
function onKey(e) {
if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
var k = e.key, d = k === 'ArrowUp' ? 0 : k === 'ArrowRight' ? 1 : k === 'ArrowDown' ? 2 : k === 'ArrowLeft' ? 3 : -1, w;
if (d < 0 && k !== 'Enter' && k !== ' ' && k !== 'Escape' && k !== 'b' && k !== 'B') return;
e.preventDefault(); kbOn();
if (d >= 0) {
if (S.phase === 'move' && !isAI(S.turn) && ui.dest >= 0) {
w = eg(ui.dest, d);
if (w >= 0 && (!S.walls[w] || w === ui.brk)) { ui.ks = d; render(); say(SU[d] + ' side picked. Enter builds.'); } else UP.sfx('bad');
} else arrow(d);
return;
}
if (e.repeat) return;
if (k === 'Enter' || k === ' ') enter(); else if (k === 'Escape') esc(); else bKey();
}
function showResult(silent) {
if (shown === S.result) return;
shown = S.result; clearTimeout(timer);
var r = S.result, m = S.mode, w = r.win, w0 = w[0], top = r.sc[w0], dn = dispNames(), nm = dn[w0], tied = 0, rl = 0, los = [], rows = [], p, title, text;
for (p = 0; p < m; p++) if (p !== w0) { if (r.sc[p] === top) { tied = 1; rl = Math.max(rl, r.lg[p]); } los.push(dn[p] + ' ' + r.sc[p]); }
var cpuDuel = m === 2 && S.rival === 'cpu';
var humanWin = cpuDuel || m === 3 ? w0 === 0 : true;
title = w.length > 1 ? 'Draw.' : cpuDuel && w0 === 0 ? 'You win.' : nm + ' wins.';
text = w.length > 1 ? 'Shared: level on ' + top + ' squares and on largest region (' + r.lg[w0] + ' each).' : tied ? 'Level on ' + top + ' squares; ' + nm + ' wins on the larger region (' + r.lg[w0] + ' to ' + rl + ').' : nm + ' sealed ' + top + ' squares; ' + los.join(', ') + '.';
if (r.why === 'stuck') text += ' Nobody could move; scored as it stood.';
for (p = 0; p < m; p++) rows.push([dn[p], r.sc[p] + ' sq \u00b7 ' + r.rg[p] + ' reg \u00b7 max ' + r.lg[p]]);
if (!silent) UP.sfx(w.length > 1 ? 'ok' : humanWin ? 'win' : 'lose');
var tok = ++rtok;
var lbResult;
if (m === 2 && S.rival === 'cpu') {
  var oc = w.length > 1 ? 'draw' : w[0] === 0 ? 'win' : 'loss';
  lbResult = {
    metric: { label: 'Squares', value: r.sc[0], display: String(r.sc[0]), hi: true },
    variant: 'vs Computer \u00B7 ' + S.diff.charAt(0).toUpperCase() + S.diff.slice(1),
    details: [['Opponent', dn[1] + ' ' + r.sc[1] + ' sq'], ['Regions', r.rg[0] + ' reg \u00B7 max ' + r.lg[0]]],
    outcome: oc,
    excluded: false,
  };
} else lbResult = { excluded: true, outcome: 'neutral' };
UP.result({
mount: ov, result: lbResult, kicker: (m === 2 ? 'Duel' : 'Three players') + ' \u00b7 finished', title: title, text: text, stats: rows,
actions: [{ id: 'again', label: 'Rematch', kind: 'primary' }, { id: 'new', label: 'New game', kind: 'secondary' }]
}).then(function (id) {
if (tok !== rtok) return;
newGame(S.mode);
if (id === 'new') { var b = root.querySelector('.go-seg--mode [aria-pressed="true"]'); if (b) b.focus(); } else focusB();
});
}
function slot(e, kind) {
var b = document.createElement('button'), p = epos(e);
b.type = 'button'; b.tabIndex = -1;
b.className = 'go-slot go-slot--' + kind + ' go-slot--' + (e < 42 ? 'v' : 'h');
b.setAttribute('data-edge', e); b.style.left = p[0]; b.style.top = p[1];
if (kind === 'build') b.setAttribute('aria-label', 'Wall ' + SD[sideAt(ui.dest, e)] + ' of ' + cn(ui.dest));
else { b.setAttribute('aria-label', 'Break ' + eLab(e)); b.textContent = '\u00d7'; }
return b;
}
function render() {
var m = S.mode, over = S.phase === 'over', i, p, e, c, k, a, cls, tp = over ? 0 : S.turn, human, acts = [], dests = {}, sides = {}, bl = [], seenB = {}, occ = new Int8Array(NC).fill(-1), sc, secOwn, placeT, pe, show, wf, sf, b, pos, x, ch, rec;
root.setAttribute('data-turn', tp);
each('[data-mode]', function (x) { x.setAttribute('aria-pressed', +x.getAttribute('data-mode') === m); });
rb.hidden = m === 3;
each('[data-rival]', function (x) { x.setAttribute('aria-pressed', x.getAttribute('data-rival') === S.rival); });
each('[data-level]', function (x) { x.setAttribute('aria-pressed', x.getAttribute('data-level') === S.diff); });
for (i = 0; i < 8; i++) if (S.pc[i] >= 0) occ[S.pc[i]] = i;
human = !over && S.phase === 'move' && !isAI(S.turn);
if (human) {
acts = actsNow();
if (ui.sel >= 0) for (i = 0; i < acts.length; i++) {
a = acts[i]; if (a[0] !== ui.sel) continue;
if (a[3] >= 0) { if (!seenB[a[3]]) { seenB[a[3]] = 1; bl.push(a[3]); } if (ui.brk === a[3]) { if (ui.dest < 0) dests[a[1]] = 1; else if (a[1] === ui.dest) sides[a[2]] = 1; } }
else if (ui.brk < 0) { if (ui.dest < 0) dests[a[1]] = 1; else if (a[1] === ui.dest) sides[a[2]] = 1; }
}
}
sc = scoreOf(m, S.walls, S.pc);
secOwn = new Int8Array(NC).fill(-1);
for (i = 0; i < sc.sz.length; i++) if (sc.mk[i] && one(sc.mk[i])) { for (p = 0; !(sc.mk[i] & (1 << p)); p++); for (c = 0; c < NC; c++) if (sc.of[c] === i) secOwn[c] = p; }
placeT = !over && S.phase === 'place' && !isAI(S.turn);
for (c = 0; c < NC; c++) {
cls = 'go-cell' + (secOwn[c] >= 0 ? ' is-sec' : '') + (placeT && occ[c] < 0 ? ' is-target' : '') + (dests[c] ? ' is-move' : '') + (ui.dest === c ? ' is-dest' : '');
cellEls[c].className = cls;
if (secOwn[c] >= 0) cellEls[c].setAttribute('data-own', secOwn[c]); else cellEls[c].removeAttribute('data-own');
}
wf = document.createDocumentFragment();
for (e = 0; e < NW; e++) if (S.walls[e] && e !== ui.brk) {
x = document.createElement('i');
x.className = 'go-wall go-wall--' + (e < 42 ? 'v' : 'h');
x.setAttribute('data-edge', e); pos = epos(e); x.style.left = pos[0]; x.style.top = pos[1];
wf.appendChild(x);
}
wl.replaceChildren(wf);
sf = document.createDocumentFragment();
if (human && ui.sel >= 0) {
if (ui.dest >= 0) for (e in sides) { b = slot(+e, 'build'); if (ui.ks === sideAt(ui.dest, +e)) b.classList.add('is-key'); sf.appendChild(b); }
else for (i = 0; i < bl.length; i++) { b = slot(bl[i], 'break'); if (ui.brk === bl[i]) b.classList.add('is-on'); sf.appendChild(b); }
}
sl.replaceChildren(sf);
for (i = 0; i < 8; i++) {
pe = pieceEls[i]; c = S.pc[i];
pe.hidden = i >= (m === 2 ? 8 : 6) || c < 0;
if (pe.hidden) continue;
p = own(m, i); show = ui.sel === i && ui.dest >= 0 ? ui.dest : c;
pe.className = 'go-piece go-p' + p + (ui.sel === i ? ' is-sel' : '');
pe.textContent = '';
pe.dataset.cell = String(show);
pe.style.translate = tpos(show % 7) + ' ' + tpos((show / 7) | 0);
}
cue.style.translate = cpos(ui.cur % 7) + ' ' + cpos((ui.cur / 7) | 0);
var dn = dispNames();
for (p = 0; p < 3; p++) {
ch = chipEls[p]; ch.root.hidden = p >= m;
if (ch.root.hidden) continue;
ch.name.textContent = dn[p];
ch.n.textContent = sc.sc[p]; ch.root.classList.toggle('is-turn', !over && S.turn === p);
if (m === 3) { ch.tag.hidden = false; ch.tag.textContent = 'Break \u00d7' + S.brk[p]; ch.tag.className = 'go-chip__tag' + (S.brk[p] ? ' is-on' : ''); } else ch.tag.hidden = true;
}
rec = stats[m === 2 ? 'duel' : 'three'];
statW.textContent = String(rec.w); statL.textContent = String(rec.l); statD.textContent = String(rec.d);
}
function load() {
S = unpackState(store.get('state', null));
if (!S) { S = freshState(2, 'medium', 'cpu', (Date.now() & 0x7fffffff) || 7); save(); }
shown = null; resetUi();
if (S.phase === 'move') advance(S, -1);
if (S.phase === 'over' && !S.result) complete();
save(); render();
clockSecs = Math.max(0, Number(store.get('time', 0)) || 0);
if (S.phase === 'over') { stopClock(); paintClock(); } else startClock();
if (S.phase === 'over') showResult(true); else schedAi();
say(S.phase === 'over' ? 'Restored. Game over.' : 'Restored. ' + pname(S.turn) + ' to move.');
}
var renameDlg = null;
function placeRename() {
  if (!renameDlg || !renameDlg.open) return;
  var board = q('.go-board') || q('[data-game]');
  if (!board) return;
  var r = board.getBoundingClientRect();
  var vw = window.innerWidth, vh = window.innerHeight, pad = 14;
  var w = renameDlg.offsetWidth, h = renameDlg.offsetHeight;
  var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  var x = Math.max(pad, Math.min(vw - pad - w, cx - w / 2));
  var y = Math.max(pad, Math.min(vh - pad - h, cy - h / 2));
  renameDlg.style.left = Math.round(x) + 'px';
  renameDlg.style.top = Math.round(y) + 'px';
}
function buildRenameDialog() {
renameDlg = document.createElement('dialog');
renameDlg.className = 'result__panel go-rename-dlg';
renameDlg.setAttribute('aria-label', 'Rename players');
var form = document.createElement('form');
form.className = 'go-rename__box';
form.setAttribute('method', 'dialog');
form.setAttribute('novalidate', '');
var title = document.createElement('h3');
title.className = 'result__title';
title.textContent = 'Rename players';
form.appendChild(title);
var fields = document.createElement('div');
fields.className = 'go-rename__fields';
form.appendChild(fields);
var acts = document.createElement('div');
acts.className = 'go-rename__actions';
var save = document.createElement('button');
save.type = 'submit'; save.className = 'btn btn--primary'; save.textContent = 'Save names';
var cancel = document.createElement('button');
cancel.type = 'button'; cancel.className = 'btn btn--ghost'; cancel.textContent = 'Cancel';
cancel.addEventListener('click', function () { renameDlg.close(); });
acts.appendChild(save); acts.appendChild(cancel);
form.appendChild(acts);
renameDlg.appendChild(form);
renameDlg.addEventListener('click', function (ev) { if (ev.target === renameDlg) renameDlg.close(); });
form.addEventListener('submit', function (ev) {
  ev.preventDefault();
  var inputs = fields.querySelectorAll('[data-rn]'), arr = [], i;
  for (i = 0; i < inputs.length; i++) arr.push(cleanName(inputs[i].value));
  saveNames(arr);
  renameDlg.close();
  render();
  if (S.phase !== 'over') say(pname(S.turn) + ' to move.');
  focusB();
});
renameDlg.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { ev.preventDefault(); renameDlg.close(); } });
renameDlg.addEventListener('close', function () {
  window.removeEventListener('resize', placeRename);
  window.removeEventListener('scroll', placeRename, true);
});
}
function openRename(focusP) {
if (!renameDlg) buildRenameDialog();
var host = document.fullscreenElement || document.body;
if (renameDlg.parentNode !== host) host.appendChild(renameDlg);
var fields = renameDlg.querySelector('.go-rename__fields'), d = dispNames(), key = nameKey(), defaults = defaultNames(key), i;
fields.replaceChildren();
for (i = 0; i < d.length; i++) {
  var label = document.createElement('label');
  label.className = 'go-rename__field';
  var cap = document.createElement('span');
  cap.className = 't-label';
  cap.textContent = defaults[i];
  var input = document.createElement('input');
  input.type = 'text';
  input.className = 'go-rename__input';
  input.maxLength = 14;
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('data-rn', String(i));
  input.setAttribute('aria-label', 'Name for ' + defaults[i]);
  input.value = d[i];
  label.appendChild(cap); label.appendChild(input);
  fields.appendChild(label);
}
if (typeof renameDlg.showModal === 'function') { if (!renameDlg.open) renameDlg.showModal(); } else renameDlg.setAttribute('open', '');
placeRename();
requestAnimationFrame(placeRename);
window.addEventListener('resize', placeRename);
window.addEventListener('scroll', placeRename, true);
setTimeout(function () {
  placeRename();
  var target = fields.querySelector('[data-rn="' + (focusP == null ? 0 : focusP) + '"]') || fields.querySelector('input');
  if (target) { try { target.focus({ preventScroll: true }); target.select(); } catch (e) {} }
}, 30);
}
root.addEventListener('click', function (ev) {
  var b = ev.target.closest('[data-rename-player]');
  if (!b) return;
  UP.sfx('tap');
  openRename(+b.getAttribute('data-rename-player'));
});
q('.go-bar').addEventListener('click', function (ev) {
var b = ev.target.closest('button'), m, l;
if (!b) return;
if (b === newB) { UP.sfx('tap'); newGame(S.mode); focusB(); return; }
if (b.hasAttribute('data-mode')) { m = +b.getAttribute('data-mode'); if (m !== S.mode) { UP.sfx('tap'); newGame(m); } return; }
if (b.hasAttribute('data-rival')) {
if (S.mode !== 2 || b.getAttribute('data-rival') === S.rival) return;
S.rival = b.getAttribute('data-rival'); resetUi(); UP.sfx('tap'); save(); sync();
say(S.rival === 'local' ? 'Pass and play.' : 'Vs Computer.'); return;
}
l = b.getAttribute('data-level');
if (l && LV[l] && l !== S.diff) { S.diff = l; UP.sfx('tap'); save(); render(); say('Level: ' + l + '.'); }
});
bd.addEventListener('pointerdown', function () { root.classList.remove('is-kb'); focusB(); });
bd.addEventListener('click', function (ev) {
var t = ev.target, s = t.closest('.go-slot'), c = t.closest('[data-c]');
if (s) onSlot(+s.getAttribute('data-edge')); else if (c) { ui.cur = +c.getAttribute('data-c'); onCell(ui.cur); }
focusB();
});
bd.addEventListener('keydown', onKey);
stats = loadStats(); readNames(); load();
})();
