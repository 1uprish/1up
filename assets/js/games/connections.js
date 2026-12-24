/* Connections · 1UP word game (category: word). Bank: assets/data/connections.json (36 original puzzles).
   Rules (format: NYT Connections):
   - A 4×4 grid of 16 words hides four groups of four. Toggle four + Submit. A correct set locks with
     its category name and tier: yellow Straightforward ●, green Medium ◆, blue Difficult ▲, purple
     Tricky ■. A wrong set costs 1 of 4 lives: "One away…" when exactly 3 of 4 share a group, else
     "Not quite."; the selection stays. An exact repeated wrong set → "Already guessed!" (free).
     The 4th mistake reveals every remaining group.
   - Shuffle permutes only unsolved words; Deselect all clears. Daily index = (local-date puzzle number
     − 1) mod bank (#1 = 1 Jan 2026); order seeded by puzzle number; locks when done. Archive: pick any
     puzzle or Random unused (skips finished practice puzzles + today's daily; resets when pool is empty).
   - Stats per mode: played, wins, win %, streak, max streak, mistake bars (0–3 + Lost). Share copies
     "1UP Connections #N <mistakes>/4" (or X) + one row per guess; 🟨🟩🟦🟪 = true tier of each word.
   - UP.store('connections'): state {v,mode,daily{d,p,order[16],solved[],mistakes,guesses[{ids,g}],done},
     practice|null,used[],results{}}; stats per mode {played,wins,streak,max,dist[5]}.
   Sources: help.nytimes.com Connections help · puzzlenudge.com/connections/how-to-play */
(function () {
'use strict';
var root = document.querySelector('[data-game="connections"]');
if (!root || !window.UP) return;
var UP = window.UP, store = UP.store('connections');
var DATA_URL = '/assets/data/connections.json';
var GRID = 16, MAX_MISTAKES = 4, EPOCH = Date.UTC(2026, 0, 1); // 1 January 2026 = Daily #1
var TIERS = ['yellow', 'green', 'blue', 'purple'];
var META = [
{ tier: 'yellow', sym: '\u25CF', label: 'Yellow \u00B7 Straightforward', emoji: '\uD83D\uDFE8' },
{ tier: 'green', sym: '\u25C6', label: 'Green \u00B7 Medium', emoji: '\uD83D\uDFE9' },
{ tier: 'blue', sym: '\u25B2', label: 'Blue \u00B7 Difficult', emoji: '\uD83D\uDFE6' },
{ tier: 'purple', sym: '\u25A0', label: 'Purple \u00B7 Tricky', emoji: '\uD83D\uDFEA' }
];
function sel(s) { return root.querySelector(s); }
var el = {
solved: sel('[data-solved]'), lives: sel('[data-lives]'), streak: sel('[data-streak]'),
statsBtn: sel('[data-stats]'), archiveBtn: sel('[data-archive]'),
puzzle: sel('[data-puzzle]'), share: sel('[data-share]'), msg: sel('[data-msg]'),
solvedList: sel('[data-solved-list]'), grid: sel('[data-grid]'), submit: sel('[data-submit]'),
deselect: sel('[data-deselect]'), shuffle: sel('[data-shuffle]'), overlay: sel('[data-overlay]')
};
var puzzles = [], ready = false, state = null, stats = null;
var selected = [], cells = [], modal = null, statsTab = 'daily';
var msgText = '', msgKind = '', msgTimer = 0, shakeTimer = 0, resultToken = 0, modalReturn = null;
function mk(tag, cls, text) {
var n = document.createElement(tag);
if (cls) n.className = cls;
if (text !== undefined) n.textContent = text;
return n;
}
function btn(cls, text, fn, attr, val) {
var b = mk('button', cls, text);
b.type = 'button';
if (attr) b.setAttribute(attr, val);
if (fn) b.addEventListener('click', fn);
return b;
}
function focusEl(node) {
if (!node) return;
try { node.focus({ preventScroll: true }); } catch (e) { try { node.focus(); } catch (e2) {} }
}
function pad2(n) { return n < 10 ? '0' + n : '' + n; }
function todayKey() {
var d = new Date();
return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}
function puzzleNo(key) {
var p = String(key).split('-');
return Math.max(1, Math.round((Date.UTC(+p[0], +p[1] - 1, +p[2]) - EPOCH) / 86400000) + 1);
}
function pct(s) { return s.played ? Math.round(s.wins / s.played * 100) : 0; }
function num(v) { v = Number(v); return isFinite(v) && v > 0 ? Math.floor(v) : 0; }
function isInt(v, lo, hi) { return typeof v === 'number' && Math.floor(v) === v && v >= lo && v <= hi; }
function overlayOpen() { return el.overlay.childElementCount > 0; }
function active() { return state.mode === 'daily' ? state.daily : state.practice; }
function seededOrder(seed) {
return UP.daily.shuffleIndices(GRID, 'connections:board:' + (seed >>> 0));
}
function cleanStats(o) {
o = o && typeof o === 'object' ? o : {};
var dist = [], played = num(o.played), streak = num(o.streak), i;
for (i = 0; i < 5; i++) dist.push(o.dist ? num(o.dist[i]) : 0);
return { played: played, wins: Math.min(num(o.wins), played), streak: streak, max: Math.max(num(o.max), streak), dist: dist };
}
function loadStats() {
var s = store.get('stats', null) || {};
stats = { daily: cleanStats(s.daily), practice: cleanStats(s.practice) };
}
function saveStats() { store.set('stats', stats); }
function saveState() {
store.set('state', { v: 1, mode: state.mode, daily: state.daily, practice: state.practice, used: state.used, results: state.results });
}
function newBoard(p, seed) {
return { p: p, order: seededOrder(seed), solved: [], mistakes: 0, guesses: [], done: 'play' };
}
function cleanBoard(b, expectP) {
if (!b || typeof b !== 'object' || !isInt(b.p, 0, puzzles.length - 1)) return null;
if (expectP !== undefined && b.p !== expectP) return null;
if (!Array.isArray(b.order) || b.order.length !== GRID) return null;
var seen = {}, solved = [], guesses = [], i, k, g, ids, grp, same;
for (i = 0; i < GRID; i++) {
if (!isInt(b.order[i], 0, GRID - 1) || seen[b.order[i]]) return null;
seen[b.order[i]] = 1;
}
(Array.isArray(b.solved) ? b.solved : []).forEach(function (x) { if (isInt(x, 0, 3) && solved.indexOf(x) === -1) solved.push(x); });
var mistakes = Math.max(0, Math.min(MAX_MISTAKES, Math.floor(Number(b.mistakes) || 0)));
(Array.isArray(b.guesses) ? b.guesses : []).forEach(function (x) {
if (!x || !Array.isArray(x.ids) || x.ids.length !== 4) return;
ids = x.ids.slice(); seen = {};
for (k = 0; k < 4; k++) { if (!isInt(ids[k], 0, GRID - 1) || seen[ids[k]]) return; seen[ids[k]] = 1; }
grp = puzzles[b.p].groupOf[ids[0]];
same = ids.every(function (id) { return puzzles[b.p].groupOf[id] === grp; });
guesses.push({ ids: ids, g: same && solved.indexOf(grp) !== -1 ? grp : -1 });
});
var done = solved.length === 4 ? 'win' : mistakes >= MAX_MISTAKES ? 'lose' : 'play';
return { p: b.p, order: b.order.slice(), solved: solved, mistakes: mistakes, guesses: guesses.slice(-24), done: done };
}
function pickUnused() {
var dailyP = state.daily ? state.daily.p : -1, cur = state.practice ? state.practice.p : -1;
var i, pool = [];
for (i = 0; i < puzzles.length; i++) if (i !== dailyP && state.used.indexOf(i) === -1) pool.push(i);
if (!pool.length) {
state.used = []; // all other puzzles have been finished in practice: start a new cycle
for (i = 0; i < puzzles.length; i++) if (i !== dailyP) pool.push(i);
}
if (pool.length > 1 && cur !== -1) {
var rest = pool.filter(function (x) { return x !== cur; });
if (rest.length) pool = rest;
}
if (!pool.length) pool = [0];
return pool[Math.floor(Math.random() * pool.length)];
}
function loadState() {
var s = store.get('state', null), today = todayKey(), todayP = UP.daily.pick(puzzles.length, 'connections', puzzleNo(today) - 1);
var clean = { mode: 'daily', daily: null, practice: null, used: [], results: {} }, pi;
if (s && typeof s === 'object') {
if (s.mode === 'practice') clean.mode = 'practice';
if (s.daily && s.daily.d === today) {
clean.daily = cleanBoard(s.daily, todayP);
if (clean.daily) clean.daily.d = today;
}
if (s.practice) clean.practice = cleanBoard(s.practice);
(Array.isArray(s.used) ? s.used : []).forEach(function (i) {
if (isInt(i, 0, puzzles.length - 1) && clean.used.indexOf(i) === -1) clean.used.push(i);
});
if (s.results && typeof s.results === 'object') {
Object.keys(s.results).forEach(function (k) {
var i = Number(k);
if (isInt(i, 0, puzzles.length - 1) && (s.results[k] === 'win' || s.results[k] === 'lose')) clean.results[i] = s.results[k];
});
}
}
state = clean;
if (!state.daily) {
state.daily = newBoard(todayP, UP.daily.seedInt('connections:order:' + (puzzleNo(today) - 1)));
state.daily.d = today;
}
if (state.mode === 'practice' && !state.practice) { pi = pickUnused(); state.practice = newBoard(pi, pi + 1); }
saveState();
}
function record(done, b) {
var s = stats[state.mode];
s.played++;
if (done === 'win') {
s.wins++;
s.streak++;
if (s.streak > s.max) s.max = s.streak;
s.dist[Math.min(3, b.mistakes)]++;
} else {
s.streak = 0;
s.dist[4]++;
}
if (state.mode === 'practice') {
if (state.used.indexOf(b.p) === -1) state.used.push(b.p);
state.results[b.p] = done;
}
saveStats();
}
function defaultMsg() {
if (!state) return 'Loading puzzles\u2026';
var b = active();
if (b.done === 'win') return 'Solved with ' + b.mistakes + ' mistake' + (b.mistakes === 1 ? '' : 's') + '.';
if (b.done === 'lose') return 'Out of lives. All four groups are revealed.';
if (selected.length) return selected.length + ' of 4 selected.';
return state.mode === 'daily' ? 'Group the 16 words into four sets of four.' : 'Pick four words that share a theme.';
}
function paintMsg() {
el.msg.textContent = msgText || defaultMsg();
el.msg.className = 'conn-msg' + (msgText && msgKind ? ' is-' + msgKind : '');
}
function setMsg(text, kind, hold) {
clearTimeout(msgTimer);
msgText = text || ''; msgKind = kind || '';
paintMsg();
msgTimer = msgText && hold !== 0 ? setTimeout(clearMsg, hold || 2100) : 0;
}
function clearMsg() {
clearTimeout(msgTimer);
msgTimer = 0; msgText = ''; msgKind = '';
paintMsg();
}
function paintLives(left) {
var pips = el.lives.children;
for (var i = 0; i < pips.length; i++) pips[i].classList.toggle('is-lost', i >= left);
el.lives.setAttribute('aria-label', left + ' of ' + MAX_MISTAKES + ' lives left');
}
function paintBanners(b) {
var P = puzzles[b.p], order = b.solved.slice(), i;
if (b.done === 'lose') for (i = 0; i < 4; i++) if (order.indexOf(i) === -1) order.push(i);
var existing = {};
for (i = 0; i < el.solvedList.children.length; i++) {
var node = el.solvedList.children[i];
existing[node.getAttribute('data-group')] = node;
}
order.forEach(function (g, idx) {
var grp = P.groups[g], meta = META[g], missed = b.solved.indexOf(g) === -1;
var row = existing[g];
if (row) delete existing[g];
else {
row = mk('div', 'conn-group is-new');
row.setAttribute('data-group', String(g));
var badge = mk('span', 'conn-group__badge');
badge.setAttribute('aria-hidden', 'true');
var body = mk('div', 'conn-group__body'), head = mk('div', 'conn-group__head');
head.appendChild(mk('span', 'conn-group__cat'));
head.appendChild(mk('span', 'conn-group__meta'));
body.appendChild(head);
body.appendChild(mk('span', 'conn-group__words'));
row.appendChild(badge); row.appendChild(body);
}
row.setAttribute('data-tier', meta.tier);
row.classList.toggle('is-revealed', missed);
row.querySelector('.conn-group__badge').textContent = meta.sym;
row.querySelector('.conn-group__cat').textContent = grp.name;
row.querySelector('.conn-group__meta').textContent = meta.label + (missed ? ' \u00B7 Missed' : '');
row.querySelector('.conn-group__words').textContent = grp.words.join(' \u00B7 ');
var at = el.solvedList.children[idx];
if (at !== row) el.solvedList.insertBefore(row, at || null);
});
Object.keys(existing).forEach(function (k) { var n = existing[k]; if (n.parentNode === el.solvedList) el.solvedList.removeChild(n); });
}
function paintGrid(b) {
var P = puzzles[b.p];
for (var i = 0; i < GRID; i++) {
var cell = cells[i], wid = b.order[i], word = P.words[wid].w;
var out = b.solved.indexOf(P.groupOf[wid]) !== -1 || b.done === 'lose';
cell.classList.remove('is-shake');
if (out) {
cell.classList.add('is-out');
cell.disabled = true;
cell.tabIndex = -1;
cell.setAttribute('aria-hidden', 'true');
cell.removeAttribute('aria-pressed');
cell.removeAttribute('data-wid');
cell.textContent = '';
} else {
cell.classList.remove('is-out');
cell.disabled = b.done !== 'play';
cell.removeAttribute('tabindex');
cell.removeAttribute('aria-hidden');
cell.setAttribute('data-wid', String(wid));
cell.setAttribute('data-len', String(Math.min(11, word.length)));
cell.textContent = word;
cell.setAttribute('aria-pressed', selected.indexOf(wid) !== -1 ? 'true' : 'false');
}
}
}
function paintControls(b) {
var done = b.done !== 'play';
el.submit.disabled = done || selected.length !== 4;
el.deselect.disabled = done || selected.length === 0;
el.shuffle.disabled = done;
el.share.disabled = !done;
}
function paintHud() {
var b = active();
root.setAttribute('data-mode', state.mode);
root.setAttribute('data-done', b.done === 'play' ? '0' : '1');
el.solved.textContent = b.solved.length + '/4';
paintLives(MAX_MISTAKES - b.mistakes);
el.streak.textContent = String(stats[state.mode].streak);
el.puzzle.textContent = state.mode === 'daily' ? 'Daily #' + puzzleNo(b.d) : 'Practice #' + (b.p + 1);
el.statsBtn.disabled = overlayOpen() || !!modal;
el.archiveBtn.disabled = overlayOpen() || !!modal;
}
function paint() {
var b = active();
paintHud();
paintBanners(b);
paintGrid(b);
paintControls(b);
paintMsg();
}
function shakeSelected() {
clearTimeout(shakeTimer);
var nodes = cells.filter(function (c) { return selected.indexOf(Number(c.getAttribute('data-wid'))) !== -1; });
nodes.forEach(function (c) { c.classList.remove('is-shake'); });
void root.offsetWidth;
nodes.forEach(function (c) { c.classList.add('is-shake'); });
shakeTimer = setTimeout(function () { nodes.forEach(function (c) { c.classList.remove('is-shake'); }); }, 340);
}
function toggle(wid) {
var b = active(), idx = selected.indexOf(wid);
if (!ready || b.done !== 'play' || modal || overlayOpen()) return;
clearMsg();
if (idx !== -1) {
selected.splice(idx, 1);
UP.sfx('tap');
} else {
if (selected.length >= 4) {
setMsg('Four words at a time. Tap a selected word to swap it out.', 'alert', 1900);
UP.sfx('bad');
return;
}
selected.push(wid);
UP.sfx('tap');
}
paintGrid(b);
paintControls(b);
paintMsg();
}
function deselectAll() {
var b = active();
if (!ready || b.done !== 'play' || modal || overlayOpen() || !selected.length) return;
selected = [];
clearMsg();
paintGrid(b);
paintControls(b);
UP.sfx('tap');
}
function shuffle() {
var b = active();
if (!ready || b.done !== 'play' || modal || overlayOpen()) return;
var P = puzzles[b.p], idxs = [], wids = [], i, j, t, wid;
for (i = 0; i < GRID; i++) {
wid = b.order[i];
if (b.solved.indexOf(P.groupOf[wid]) === -1) { idxs.push(i); wids.push(wid); }
}
if (wids.length < 2) return;
for (i = wids.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = wids[i]; wids[i] = wids[j]; wids[j] = t; }
for (i = 0; i < idxs.length; i++) b.order[idxs[i]] = wids[i];
saveState();
paintGrid(b);
paintControls(b);
setMsg('Shuffled.', '', 1200);
UP.sfx('move');
}
function submit() {
var b = active(), P, ids, counts = [0, 0, 0, 0], g, i, key, dup, oneAway;
if (!ready || b.done !== 'play' || modal || overlayOpen()) return;
if (selected.length !== 4) {
setMsg('Select four words first.', 'alert', 1600);
UP.sfx('bad');
return;
}
P = puzzles[b.p]; ids = selected.slice();
for (i = 0; i < 4; i++) counts[P.groupOf[ids[i]]]++;
for (g = 0; g < 4; g++) if (counts[g] === 4) break;
if (g < 4) {
b.solved.push(g);
b.guesses.push({ ids: ids, g: g });
selected = [];
if (b.solved.length === 4) {
b.done = 'win';
clearTimeout(msgTimer); msgText = ''; msgKind = '';
record('win', b);
saveState();
paint();
UP.sfx('win');
showResult();
} else {
saveState();
paint();
UP.sfx('ok');
setMsg('Solved: ' + P.groups[g].name + '.', 'ok', 2300);
}
return;
}
key = ids.slice().sort().join(',');
dup = b.guesses.some(function (x) { return x.g === -1 && x.ids.slice().sort().join(',') === key; });
if (dup) {
setMsg('Already guessed! That set is free.', 'alert', 2000);
UP.sfx('bad');
shakeSelected();
return;
}
oneAway = counts.indexOf(3) !== -1;
b.mistakes++;
b.guesses.push({ ids: ids, g: -1 });
shakeSelected();
if (b.mistakes >= MAX_MISTAKES) {
b.done = 'lose';
selected = [];
clearTimeout(msgTimer); msgText = ''; msgKind = '';
record('lose', b);
saveState();
paint();
UP.sfx('lose');
showResult();
return;
}
saveState();
UP.sfx('bad');
paintLives(MAX_MISTAKES - b.mistakes);
setMsg(oneAway ? 'One away\u2026' : 'Not quite.', 'alert', 2000);
}
function shareText(b) {
var P = puzzles[b.p];
var head = '1UP Connections ' + (state.mode === 'daily' ? '#' + puzzleNo(b.d) : '\u00B7 Practice #' + (b.p + 1)) +
' ' + (b.done === 'win' ? b.mistakes + '/4' : 'X');
var rows = b.guesses.map(function (g) {
return g.ids.map(function (id) { return META[P.groupOf[id]].emoji; }).join('');
});
return [head].concat(rows).join('\n');
}
function copyText(text) {
if (!(navigator.clipboard && navigator.clipboard.writeText)) return Promise.resolve(false);
return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return false; });
}
function copyShare() {
var b = active();
if (!ready || b.done === 'play') return;
copyText(shareText(b)).then(function (ok) {
UP.toast(ok ? 'Copied' : 'Copy failed');
setMsg(ok ? 'Result copied to clipboard.' : 'Could not copy the result.', ok ? 'ok' : 'alert', 2000);
});
}
function showResult() {
if (!ready) return;
var b = active(), won = b.done === 'win', st = stats[state.mode], isDaily = state.mode === 'daily', tok = ++resultToken;
var label = isDaily ? 'Daily #' + puzzleNo(b.d) : 'Practice #' + (b.p + 1);
var next = { id: 'next', label: isDaily ? 'Play a practice puzzle' : 'New practice puzzle', kind: won ? 'secondary' : 'ghost' };
var share = { id: 'share', label: 'Share result', kind: won ? 'primary' : 'secondary' };
var look = { id: 'close', label: won ? 'View board' : 'View revealed board', kind: won ? 'ghost' : 'primary' };
modal = null;
el.statsBtn.disabled = true;
el.archiveBtn.disabled = true;
UP.result({
mount: el.overlay,
kicker: label + ' \u00B7 ' + (won ? 'solved' : 'out of lives'),
title: won ? (b.mistakes === 0 ? 'Flawless.' : b.mistakes === 1 ? 'Sharp solve.' : 'Solved it.') : 'Out of lives.',
text: won
? (b.mistakes === 0 ? 'All four groups, no wrong sets.' : 'Solved with ' + b.mistakes + ' wrong ' + (b.mistakes === 1 ? 'set' : 'sets') + '. ' + (MAX_MISTAKES - b.mistakes) + ' ' + (MAX_MISTAKES - b.mistakes === 1 ? 'life' : 'lives') + ' to spare.')
: 'Four mistakes used. Every group is revealed on the board.',
stats: [['Puzzle', label], ['Mistakes', b.mistakes + ' / ' + MAX_MISTAKES], ['Streak', String(st.streak)], ['Win rate', pct(st) + '%']],
actions: won ? [share, next, look] : [look, share, next]
}).then(function (id) {
if (tok !== resultToken) return;
el.overlay.replaceChildren();
if (id === 'share') { copyShare(); showResult(); }
else if (id === 'next') startPractice(pickUnused());
else { paint(); focusEl(el.archiveBtn); }
});
}
function maybeShowResult() {
if (ready && active().done !== 'play' && !overlayOpen() && !modal) showResult();
}
function resetTransient() {
clearTimeout(msgTimer); clearTimeout(shakeTimer);
msgTimer = shakeTimer = 0; msgText = ''; msgKind = '';
selected = [];
cells.forEach(function (c) { c.classList.remove('is-shake'); });
}
function startPractice(idx) {
if (!ready || !isInt(idx, 0, puzzles.length - 1)) return;
resultToken++;
resetTransient();
el.overlay.replaceChildren();
modal = null;
state.mode = 'practice';
state.practice = newBoard(idx, idx + 1);
saveState();
paint();
UP.sfx('tap');
setMsg('Practice #' + (idx + 1) + '. Four sets of four to find.', '', 2400);
focusEl(cells.filter(function (c) { return !c.disabled; })[0] || el.submit);
}
function goDaily() {
if (!ready) return;
resultToken++;
resetTransient();
el.overlay.replaceChildren();
modal = null;
state.mode = 'daily';
saveState();
paint();
UP.sfx('tap');
focusEl(cells.filter(function (c) { return !c.disabled; })[0] || el.archiveBtn);
maybeShowResult();
}
function closeModal(back) {
if (!modal) return;
modal = null;
el.overlay.replaceChildren();
if (back !== false) focusEl(modalReturn || el.archiveBtn);
}
function modalShell(which, title) {
var wrap = mk('div', 'conn-modal');
wrap.setAttribute('data-which', which);
var panel = mk('div', 'conn-panel');
panel.setAttribute('role', 'dialog');
panel.setAttribute('aria-modal', 'true');
panel.setAttribute('aria-label', title);
var head = mk('div', 'conn-panel__head'), titles = mk('div');
titles.appendChild(mk('p', 't-label conn-panel__eyebrow', 'Connections'));
titles.appendChild(mk('h2', 'conn-panel__title', title));
head.appendChild(titles);
head.appendChild(btn('conn-panel__close', 'Close', function () { closeModal(); }, 'data-modal-close', ''));
panel.appendChild(head);
wrap.appendChild(panel);
wrap.addEventListener('click', function (e) { if (e.target === wrap) closeModal(); });
el.overlay.replaceChildren(wrap);
return panel;
}
function openModal(which) {
modal = which;
modalReturn = which === 'archive' ? el.archiveBtn : el.statsBtn;
if (which === 'archive') paintArchive(); else paintStats(statsTab);
}
function paintStats(tab) {
statsTab = tab === 'practice' ? 'practice' : 'daily';
var s = stats[statsTab];
var panel = modalShell('stats', 'Statistics');
var seg = mk('div', 'conn-seg');
seg.setAttribute('role', 'group');
seg.setAttribute('aria-label', 'Statistics mode');
[['daily', 'Daily'], ['practice', 'Practice']].forEach(function (pair) {
var b = btn('conn-seg__btn' + (statsTab === pair[0] ? ' is-on' : ''), pair[1], function () {
paintStats(pair[0]);
focusEl(el.overlay.querySelector('[data-stats-tab="' + pair[0] + '"]'));
}, 'data-stats-tab', pair[0]);
b.setAttribute('aria-pressed', String(statsTab === pair[0]));
seg.appendChild(b);
});
panel.appendChild(seg);
var max = Math.max.apply(null, s.dist);
var grid = mk('dl', 'conn-stats');
[['Played', s.played], ['Wins', s.wins], ['Win %', pct(s) + '%'], ['Streak', s.streak], ['Max streak', s.max], ['Losses', s.dist[4]]].forEach(function (row) {
var cell = mk('div', 'conn-stats__cell');
cell.appendChild(mk('dt', '', row[0]));
cell.appendChild(mk('dd', '', String(row[1])));
grid.appendChild(cell);
});
panel.appendChild(grid);
panel.appendChild(mk('p', 't-label conn-panel__eyebrow', 'Mistakes per finished puzzle'));
var bars = mk('div', 'conn-bars');
s.dist.forEach(function (count, idx) {
var row = mk('div', 'conn-bars__row' + (idx === 4 ? ' is-loss' : ''));
row.appendChild(mk('span', 'conn-bars__n', idx === 4 ? 'Lost (4)' : String(idx)));
var track = mk('span', 'conn-bars__track'), fill = mk('i', 'conn-bars__fill');
fill.style.width = count && max ? Math.max(6, Math.round(count / max * 100)) + '%' : '0%';
track.appendChild(fill);
row.appendChild(track);
row.appendChild(mk('span', 'conn-bars__c', String(count)));
bars.appendChild(row);
});
panel.appendChild(bars);
}
function statusText(st) { return st === 'win' ? '\u2713 solved' : st === 'lose' ? '\u2715 missed' : '\u00B7 new'; }
function paintArchive() {
var panel = modalShell('archive', 'Archive & practice');
var act = mk('div', 'conn-panel__actions');
act.appendChild(btn('btn btn--primary', 'Random unused', function () { startPractice(pickUnused()); }, 'data-arch-random', ''));
if (state.mode !== 'daily') act.appendChild(btn('btn btn--secondary', 'Today\u2019s daily', goDaily, 'data-arch-daily', ''));
panel.appendChild(act);
var grid = mk('div', 'conn-arch');
var curP = state.mode === 'practice' && state.practice ? state.practice.p : -1;
puzzles.forEach(function (P, idx) {
var st = state.results[idx] || 'new';
var b = btn('conn-arch__btn' + (idx === curP ? ' is-current' : ''), '', function () { startPractice(idx); }, 'data-arch-p', String(idx));
b.setAttribute('data-status', st);
b.setAttribute('aria-label', 'Practice puzzle ' + (idx + 1) + ', ' + (st === 'win' ? 'solved' : st === 'lose' ? 'missed' : 'not played yet'));
b.appendChild(mk('span', 'conn-arch__n', '#' + (idx + 1)));
b.appendChild(mk('span', 'conn-arch__st', statusText(st)));
grid.appendChild(b);
});
panel.appendChild(grid);
}
function setLoading() {
ready = false;
root.setAttribute('data-ready', '0');
el.overlay.replaceChildren();
[el.statsBtn, el.archiveBtn, el.share, el.submit, el.deselect, el.shuffle].forEach(function (b) { b.disabled = true; });
el.solvedList.replaceChildren();
el.grid.replaceChildren();
clearMsg();
msgText = 'Loading puzzles\u2026';
paintMsg();
}
function showLoadError() {
ready = false;
root.setAttribute('data-ready', '0');
msgText = 'Puzzles unavailable.'; msgKind = 'alert';
paintMsg();
var box = mk('div', 'conn-notice');
box.setAttribute('role', 'alert');
box.appendChild(mk('p', '', 'The puzzle bank could not be loaded. Check your connection, then try again.'));
var retry = btn('btn btn--secondary btn--sm', 'Try again', loadData);
box.appendChild(retry);
el.overlay.replaceChildren(box);
focusEl(retry);
}
function buildPuzzles(data) {
if (!data || !Array.isArray(data.puzzles) || data.puzzles.length < 4) throw new Error('bad bank');
return data.puzzles.map(function (raw) {
if (!raw || !Array.isArray(raw.groups) || raw.groups.length !== 4) throw new Error('bad puzzle');
var words = [], groupOf = [], groups = [];
raw.groups.forEach(function (g, gi) {
if (!g || typeof g.name !== 'string' || !Array.isArray(g.words) || g.words.length !== 4) throw new Error('bad group');
groups.push({ name: g.name, tier: TIERS[gi], words: g.words.slice() });
g.words.forEach(function (w) { words.push({ w: String(w), g: gi }); groupOf.push(gi); });
});
if (words.length !== GRID) throw new Error('bad count');
return { groups: groups, words: words, groupOf: groupOf };
});
}
function boot(data) {
puzzles = buildPuzzles(data);
var frag = document.createDocumentFragment();
cells = [];
for (var i = 0; i < GRID; i++) {
var c = mk('button', 'conn-word');
c.type = 'button';
c.setAttribute('data-cell', String(i));
cells.push(c);
frag.appendChild(c);
}
el.grid.replaceChildren(frag);
loadStats();
loadState();
ready = true;
root.setAttribute('data-ready', '1');
el.statsBtn.disabled = false;
el.archiveBtn.disabled = false;
modal = null;
selected = [];
clearMsg();
paint();
maybeShowResult();
}
function loadData() {
setLoading();
if (typeof window.fetch !== 'function') { showLoadError(); return; }
window.fetch(DATA_URL).then(function (r) {
if (!r.ok) throw new Error('HTTP ' + r.status);
return r.json();
}).then(boot).catch(showLoadError);
}
el.grid.addEventListener('click', function (e) {
var b = e.target.closest ? e.target.closest('.conn-word') : null;
if (!b || !el.grid.contains(b) || b.disabled || b.getAttribute('data-wid') === null) return;
toggle(Number(b.getAttribute('data-wid')));
});
el.submit.addEventListener('click', submit);
el.deselect.addEventListener('click', deselectAll);
el.shuffle.addEventListener('click', shuffle);
el.share.addEventListener('click', copyShare);
el.statsBtn.addEventListener('click', function () {
if (!ready || overlayOpen() || modal) return;
openModal('stats');
UP.sfx('tap');
});
el.archiveBtn.addEventListener('click', function () {
if (!ready || overlayOpen() || modal) return;
openModal('archive');
UP.sfx('tap');
});
window.addEventListener('keydown', function (e) {
if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
if (document.querySelector('dialog[open]')) return;
var t = e.target, tag = t && t.tagName, k = e.key;
if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
if (!ready) return;
if (modal) {
if (k === 'Escape') { e.preventDefault(); closeModal(); }
return;
}
if (overlayOpen()) return;
if (k === 'Enter') {
if (t && t.closest && t.closest('button, a, summary')) return;
e.preventDefault();
if (!e.repeat) submit();
return;
}
if (k === 'Escape') {
if (selected.length) { e.preventDefault(); deselectAll(); }
return;
}
if (!e.repeat && (k === 's' || k === 'S')) { e.preventDefault(); shuffle(); return; }
if (!e.repeat && (k === 'd' || k === 'D')) { e.preventDefault(); deselectAll(); }
});
loadData();
})();
