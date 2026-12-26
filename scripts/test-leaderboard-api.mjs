// Direct tests for the Pages Functions leaderboard API using in-memory SQLite.
// Run with: npm run test:api  (Node 22.5+ / 24+ with node:sqlite; used locally on Node 26).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { onRequestGet as board } from '../functions/api/leaderboard/index.js';
import { onRequestGet as meta } from '../functions/api/leaderboard/meta.js';
import { onRequestPost as submit } from '../functions/api/leaderboard/submit.js';
import { onRequestPatch as patchProfile } from '../functions/api/leaderboard/profile.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sqlite = new DatabaseSync(':memory:');
sqlite.exec(readFileSync(join(root, 'scripts/leaderboard.sql'), 'utf8'));

function d1() {
  return {
    prepare(sql) {
      const stmt = sqlite.prepare(sql);
      let args = [];
      const api = {
        bind(...a) { args = a.map((v) => (v === undefined ? null : v)); return api; },
        async first(col) { const row = stmt.get(...args); return row ? (col ? row[col] : row) : null; },
        async all() { return { results: stmt.all(...args) }; },
        async run() {
          const r = stmt.run(...args);
          const id = Number(r.lastInsertRowid) || 0;
          return { success: true, meta: { changes: Number(r.changes) || 0, last_row_id: id, lastRowid: id } };
        },
      };
      return api;
    },
  };
}
const env = { LEADERBOARD_DB: d1() };
let failures = 0;
const ok = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`); };
const req = (path, method = 'GET', body = null, token = '') => new Request('https://1upgames.xyz' + path, {
  method,
  headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: 'Bearer ' + token } : {}) },
  body: body ? JSON.stringify(body) : undefined,
});
const call = async (handler, path, method, body, token) => {
  const res = await handler({ request: req(path, method, body, token), env });
  return { status: res.status, body: await res.json() };
};

ok((await call(submit, '/api/leaderboard/submit', 'POST', { game: 'flow-free', variant: '5×5', label: 'Time', value: 9, display: '0:09' })).status === 401, 'submitting without a profile or handle is rejected');
ok((await call(submit, '/api/leaderboard/submit', 'POST', { game: 'flow-free', variant: '5×5', label: 'Time', value: 9, display: '0:09', platform: 'x', handle: 'bad handle' })).status === 400, 'invalid handle is rejected');
ok((await call(submit, '/api/leaderboard/submit', 'POST', { game: 'flow-free', variant: '5×5', label: 'Time', value: -1, display: '-1', platform: 'x', handle: 'alice' })).status === 400, 'negative score is rejected');
ok((await call(submit, '/api/leaderboard/submit', 'POST', { game: 'flow-free', variant: '5×5', label: 'Time', value: 9, display: '0:09', platform: 'fb', handle: 'alice' })).status === 400, 'unknown platform is rejected');

const alice = await call(submit, '/api/leaderboard/submit', 'POST', { game: 'flow-free', variant: '5×5', label: 'Time', value: 9, display: '0:09', platform: 'x', handle: '@alice' });
ok(alice.status === 200 && alice.body.ok && alice.body.improved && alice.body.rank === 1 && alice.body.profile.handle === 'alice' && alice.body.token.length >= 32, 'first submit creates an anonymous profile and posts the score');
const aTok = alice.body.token;
const bob = await call(submit, '/api/leaderboard/submit', 'POST', { game: 'flow-free', variant: '5×5', label: 'Time', value: 7, display: '0:07', platform: 'ig', handle: 'bob' });
ok(bob.body.rank === 1 && bob.body.total === 2, 'faster time ranks above slower time');
const bTok = bob.body.token;
const bobWorse = await call(submit, '/api/leaderboard/submit', 'POST', { game: 'flow-free', variant: '5×5', label: 'Time', value: 8, display: '0:08' }, bTok);
ok(bobWorse.body.ok && !bobWorse.body.improved && bobWorse.body.score.display === '0:07' && bobWorse.body.rank === 1, 'a worse result keeps the previous best');
const aliceBetter = await call(submit, '/api/leaderboard/submit', 'POST', { game: 'flow-free', variant: '5×5', label: 'Time', value: 6, display: '0:06' }, aTok);
ok(aliceBetter.body.improved && aliceBetter.body.rank === 1, 'a better result replaces the best');
const alice6 = await call(submit, '/api/leaderboard/submit', 'POST', { game: 'flow-free', variant: '6×6', label: 'Time', value: 20, display: '0:20' }, aTok);
ok(alice6.body.ok && alice6.body.total === 1, 'variants have separate boards');
const a2048 = await call(submit, '/api/leaderboard/submit', 'POST', { game: '2048', variant: '', label: 'Score', value: 2048, display: '2,048' }, aTok);
const b2048 = await call(submit, '/api/leaderboard/submit', 'POST', { game: '2048', variant: '', label: 'Score', value: 4096, display: '4,096' }, bTok);
ok(a2048.body.rank === 1 && b2048.body.rank === 1 && b2048.body.total === 2, 'higher score games rank higher as new bests arrive');
const board2048 = await call(board, '/api/leaderboard?game=2048&variant=', 'GET', null, bTok);
ok(board2048.body.entries.length === 2 && board2048.body.entries[0].handle === 'bob' && board2048.body.entries[0].rank === 1 && board2048.body.entries[0].isYou && board2048.body.me.rank === 1, 'board returns ordered rows and the viewer row');
ok(board2048.body.entries.every((e) => !('token' in e) && !('profileId' in e) && !('profile_id' in e)), 'board never exposes tokens or internal ids');
const wtEasy = await call(submit, '/api/leaderboard/submit', 'POST', { game: 'word-tiles', variant: 'Easy', label: 'Score', value: 18.5, display: '18.5 / 30', platform: 'x', handle: 'tile_easy' });
const wtHard = await call(submit, '/api/leaderboard/submit', 'POST', { game: 'word-tiles', variant: 'Hard', label: 'Score', value: 7, display: '7 / 30' }, wtEasy.body.token);
const wtBoardEasy = await call(board, '/api/leaderboard?game=word-tiles&variant=Easy', 'GET', null, wtEasy.body.token);
const wtBoardHard = await call(board, '/api/leaderboard?game=word-tiles&variant=Hard', 'GET', null, wtEasy.body.token);
ok(wtEasy.body.ok && wtEasy.body.improved && wtEasy.body.rank === 1 && wtHard.body.ok && wtHard.body.improved && wtHard.body.rank === 1 && wtBoardEasy.body.total === 1 && wtBoardHard.body.total === 1 && wtBoardHard.body.entries[0].value === 7, 'Word Tiles Easy and Hard boards are separate and accept fractional scores');
ok(wtBoardEasy.body.entries[0].value === 18.5 && wtBoardEasy.body.entries[0].label === 'Score' && wtBoardEasy.body.entries[0].hi === true && wtBoardEasy.body.entries[0].display === '18.5 / 30', 'Word Tiles board keeps fractional score, label, display and high-is-better direction');
const flowBoard = await call(board, '/api/leaderboard?game=flow-free&variant=5%C3%975', 'GET', null, bTok);
ok(flowBoard.body.entries[0].handle === 'alice' && flowBoard.body.entries[0].display === '0:06' && flowBoard.body.entries[1].handle === 'bob' && flowBoard.body.entries[1].isYou && !flowBoard.body.entries[0].isYou, 'flow-free board shows updated bests and viewer highlight');
const tie = await call(submit, '/api/leaderboard/submit', 'POST', { game: '2048', variant: '', label: 'Score', value: 4096, display: '4,096', platform: 'x', handle: 'carol' });
ok(tie.body.rank === 1 && tie.body.total === 3, 'tied scores share the same rank');
const limited = await call(board, '/api/leaderboard?game=2048&limit=1', 'GET', null, '');
ok(limited.body.entries.length === 1 && limited.body.total === 3 && limited.body.me === null, 'limit caps rows but total stays global');
const metaRes = await call(meta, '/api/leaderboard/meta?game=flow-free', 'GET');
ok(metaRes.body.ok && metaRes.body.variants.length === 2 && metaRes.body.variants.some((v) => v.variant === '5×5' && v.count === 2) && metaRes.body.variants.some((v) => v.variant === '6×6' && v.count === 1), 'meta lists variants and player counts');
const patch = await call(patchProfile, '/api/leaderboard/profile', 'PATCH', { platform: 'x', handle: 'bob_x' }, bTok);
ok(patch.body.ok && patch.body.profile.handle === 'bob_x' && patch.body.profile.platform === 'x', 'profile handle and platform can be edited');
const renamed = await call(board, '/api/leaderboard?game=flow-free&variant=5%C3%975', 'GET');
ok(renamed.body.entries[1].handle === 'bob_x' && renamed.body.entries[1].platform === 'x', 'renamed handle appears on existing scores');
ok((await call(patchProfile, '/api/leaderboard/profile', 'PATCH', { platform: 'x', handle: 'bob' }, 'not-a-real-token-123456')).status === 401, 'profile edit requires a valid player token');
ok((await call(submit, '/api/leaderboard/submit', 'POST', { game: '2048', variant: '', label: 'Score', value: 10, display: '10' }, 'not-a-real-token-123456')).status === 401, 'unknown token without a handle is rejected on submit');
ok((await call(board, '/api/leaderboard?game=BAD%20GAME', 'GET')).status === 400, 'invalid game slug is rejected');
ok((await call(submit, '/api/leaderboard/submit', 'POST', { game: '2048', variant: '', label: 'Score', value: 9000000000, display: 'x', platform: 'x', handle: 'x' })).status === 400, 'out-of-range score is rejected');

/* ---- per-game details + per-variant ranking (Othello: Wins by difficulty) ---- */
const othEasy = await call(submit, '/api/leaderboard/submit', 'POST', { game: 'othello', variant: 'vs Computer · Easy', label: 'Wins', value: 0, display: '0', details: [['Record', '0W · 0D · 6L'], ['Last game', 'You 28 – 36 Computer']], platform: 'x', handle: 'oth_easy' });
const othMedium = await call(submit, '/api/leaderboard/submit', 'POST', { game: 'othello', variant: 'vs Computer · Medium', label: 'Wins', value: 2, display: '2', details: [['Record', '2W · 1D · 3L'], ['Last game', 'You 40 – 24 Computer']], platform: 'x', handle: 'oth_med' });
const othTok = othMedium.body.token;
ok(othEasy.status === 200 && othEasy.body.score.details.length === 2 && othEasy.body.score.details[0][0] === 'Record' && othEasy.body.score.hi === true, 'details are stored with the first score (Wins ranks higher-is-better)');
const othWorse = await call(submit, '/api/leaderboard/submit', 'POST', { game: 'othello', variant: 'vs Computer · Medium', label: 'Wins', value: 1, display: '1', details: [['Record', '2W · 1D · 4L'], ['Last game', 'You 20 – 44 Computer']] }, othTok);
const othBoard = await call(board, '/api/leaderboard?game=othello&variant=' + encodeURIComponent('vs Computer · Medium'), 'GET', null, othTok);
const othEasyBoard = await call(board, '/api/leaderboard?game=othello&variant=' + encodeURIComponent('vs Computer · Easy'), 'GET');
ok(othBoard.body.total === 1 && othEasyBoard.body.total === 1 && othBoard.body.entries[0].display === '2' && othBoard.body.entries[0].handle === 'oth_med', 'difficulty variants keep separate Othello boards');
ok(othWorse.body.ok && othWorse.body.improved === false && othBoard.body.entries[0].display === '2' && othBoard.body.entries[0].details[0][1] === '2W · 1D · 4L' && othBoard.body.me.details[1][1] === 'You 20 – 44 Computer', 'a non-best result keeps the best score but refreshes details on the board and me');
const dirtyDetails = await call(submit, '/api/leaderboard/submit', 'POST', { game: 'othello', variant: 'vs Computer · Hard', label: 'Wins', value: 1, display: '1', details: [['A', '1'], ['a', 'dup'], ['', 'skip'], ['B', ''], ['C', '3'], ['D', '4'], ['E', '5']], platform: 'x', handle: 'oth_dirty' });
ok(dirtyDetails.body.score.details.length === 4 && dirtyDetails.body.score.details[0][0] === 'A' && dirtyDetails.body.score.details.every((d) => d[1] !== ''), 'details are de-duplicated, trimmed to 4 rows and drop empty entries');
const badDetails = await call(submit, '/api/leaderboard/submit', 'POST', { game: 'othello', variant: 'vs Computer · Hard', label: 'Wins', value: 2, display: '2', details: 'not-an-array' }, dirtyDetails.body.token);
ok(badDetails.status === 200 && badDetails.body.score.details.length === 0, 'a malformed details payload is ignored without rejecting the score');
const climb = await call(submit, '/api/leaderboard/submit', 'POST', { game: 'kart-sprint', variant: 'Meadow Mile', label: 'Best lap', value: 31.2, display: '0:31.2', platform: 'x', handle: 'kart_a' });
const climb2 = await call(submit, '/api/leaderboard/submit', 'POST', { game: 'kart-sprint', variant: 'Meadow Mile', label: 'Best lap', value: 29.8, display: '0:29.8' }, climb.body.token);
const kartBoard = await call(board, '/api/leaderboard?game=kart-sprint&variant=Meadow%20Mile', 'GET');
ok(climb.body.score.hi === false && climb2.body.improved && kartBoard.body.entries[0].display === '0:29.8', 'lap-time metrics rank lower-is-better');
const trackB = await call(submit, '/api/leaderboard/submit', 'POST', { game: 'kart-sprint', variant: 'Harbour Bend', label: 'Best lap', value: 35, display: '0:35.0' }, climb.body.token);
ok(trackB.body.improved && trackB.body.total === 1 && (await call(meta, '/api/leaderboard/meta?game=kart-sprint', 'GET')).body.variants.length === 2, 'tracks with different names get separate variants via meta');

console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll leaderboard API checks passed.');
process.exit(failures ? 1 : 0);
