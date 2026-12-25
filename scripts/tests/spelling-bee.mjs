// Spelling Bee — per-game test module (WIP harness + `npm run test`).
import { readFileSync, statSync } from 'node:fs';

import { daily } from './_daily.mjs';
const dataUrl = new URL('../../assets/data/spelling-bee.json', import.meta.url);
const DATA = JSON.parse(readFileSync(dataUrl, 'utf8'));
const PUZZLES = DATA.puzzles;
const RANKS = [['Beginner', 0], ['Good Start', 2], ['Moving Up', 5], ['Good', 10], ['Great', 15], ['Amazing', 25], ['Genius', 40], ['Brilliant', 50], ['Prodigy', 60], ['Queen Bee', 100]];
const TOP = RANKS.length - 1, GENIUS = 6;
const points = (w) => (w.length === 4 ? 1 : w.length) + (new Set(w).size === 7 ? 7 : 0);
const isPangram = (w) => new Set(w).size === 7;
const thFor = (p) => { const max = p.w.reduce((a, w) => a + points(w), 0); const th = RANKS.map(([, pc]) => (pc === 0 ? 0 : Math.min(max, Math.max(1, Math.ceil(pc * max / 100))))); for (let i = 1; i < th.length; i++) if (th[i] < th[i - 1]) th[i] = th[i - 1]; return { max, th }; };
const rankAt = (p, sc) => { const { th } = thFor(p); for (let i = TOP; i >= 0; i--) if (sc >= th[i]) return i; return 0; };
const pctAt = (p, sc) => { const { th } = thFor(p); const r = rankAt(p, sc); return r === TOP ? 100 : Math.max(0, Math.min(100, Math.round((sc - th[r]) / (th[r + 1] - th[r]) * 100))); };
function dailyIndexFor(key, n) { return daily.pick(n, 'spelling-bee', daily.dayFromKey(key) - 1); }
function todayKey() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function todayLabel() { const d = new Date(); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; }

export default async function ({ page, ok, shot }) {
  const get = (k) => page.evaluate((k) => JSON.parse(localStorage.getItem('1up:v1:spelling-bee:' + k) || 'null'), k);
  const set = (k, v) => page.evaluate(([k, v]) => localStorage.setItem('1up:v1:spelling-bee:' + k, JSON.stringify(v)), [k, v]);
  const text = async (sel) => (await page.locator(sel).textContent()).trim();
  const charWord = () => page.locator('[data-word] .gbb-word__ch').allTextContents().then((a) => a.join(''));
  const chips = () => page.locator('.gbb-found .gbb-word').evaluateAll((els) => els.map((e) => e.querySelector('.gbb-word__t').textContent + ' ' + e.querySelector('.gbb-word__p').textContent));
  const chipPangrams = () => page.locator('.gbb-found .gbb-word.is-pangram .gbb-word__t').allTextContents();
  const scoreNum = async () => Number((await text('[data-score]')).replace(/[^\d]/g, ''));
  const ready = () => page.waitForSelector('[data-game="spelling-bee"][data-ready="1"]', { timeout: 8000 });
  const overlayTitle = async () => ((await page.locator('.result__title').count()) ? (await text('.result__title')) : '');
  const hexLetters = () => page.locator('.gbb-hex__b').evaluateAll((els) => els.map((e) => e.textContent.trim()));
  const outerHexes = () => page.locator('.gbb-hex:not(.is-c) .gbb-hex__b').evaluateAll((els) => els.map((e) => e.textContent.trim()));
  const centreLetter = async () => (await text('.gbb-hex.is-c .gbb-hex__b'));
  async function tapHex(ch) {
    const btns = page.locator('.gbb-hex__b');
    const n = await btns.count();
    for (let i = 0; i < n; i++) {
      if ((await btns.nth(i).textContent()).trim() === ch) { await btns.nth(i).click(); await page.waitForTimeout(22); return true; }
    }
    return false;
  }
  async function tapLetters(w) { for (const ch of w.toUpperCase()) await tapHex(ch); }
  async function typeWord(w) { await page.keyboard.type(w.toLowerCase()); await page.waitForTimeout(40); }
  async function enterKey() { await page.keyboard.press('Enter'); await page.waitForTimeout(60); }
  const mkW = (idx, found, extra = {}) => Object.assign({ idx, found, g: false, q: false, seen: false, c: true }, extra);
  const mkStats = (extra = {}) => Object.assign({ started: 1, genius: 0, queen: 0, best: 0 }, extra);
  async function craft({ mode = 'daily', daily = null, practice = null, stats = null }) {
    await set('mode', mode); await set('daily', daily); await set('practice', practice); await set('stats', stats || mkStats());
    await page.reload({ waitUntil: 'networkidle' });
    await ready();
  }
  async function checkRank(p, sc, label) {
    const r = rankAt(p, sc);
    const gotRank = await text('[data-rank]'), gotNext = await text('[data-next]'), gotPct = Number(await page.locator('[data-rankbar]').getAttribute('aria-valuenow'));
    const wantNext = r === TOP ? 'All words found' : 'Next: ' + RANKS[r + 1][0];
    ok(gotRank === RANKS[r][0] && gotNext === wantNext && gotPct === pctAt(p, sc), `${label}: rank ${RANKS[r][0]}, ${wantNext}, bar ${pctAt(p, sc)}% (got ${gotRank} / ${gotNext} / ${gotPct}%)`);
  }

  /* ================= puzzle data ================= */
  const bytes = statSync(dataUrl).size;
  ok(bytes <= 240 * 1024 && Array.isArray(PUZZLES) && PUZZLES.length >= 40, `puzzle data file holds ${PUZZLES.length} puzzles and fits the 240 KB cap (${(bytes / 1024).toFixed(1)} KB)`);
  let bad = [];
  const sets = new Set();
  let pangTotal = 0;
  const tots = [];
  for (let i = 0; i < PUZZLES.length; i++) {
    const p = PUZZLES[i];
    if (!p || typeof p.c !== 'string' || !/^[a-z]$/.test(p.c)) { bad.push(`P${i + 1} centre`); continue; }
    if (typeof p.l !== 'string' || p.l.length !== 7 || new Set(p.l).size !== 7 || p.l[0] !== p.c) bad.push(`P${i + 1} hive`);
    if (!Array.isArray(p.w) || p.w.length < 5) bad.push(`P${i + 1} word count`);
    const seen = new Set();
    for (const w of p.w) {
      if (typeof w !== 'string' || !/^[a-z]{4,10}$/.test(w)) bad.push(`P${i + 1} ${w} shape`);
      if (!w.includes(p.c)) bad.push(`P${i + 1} ${w} lacks centre`);
      for (const ch of w) if (!p.l.includes(ch)) { bad.push(`P${i + 1} ${w} outside hive`); break; }
      if (seen.has(w)) bad.push(`P${i + 1} duplicate ${w}`);
      seen.add(w);
    }
    if (!p.w.some(isPangram)) bad.push(`P${i + 1} has no pangram`);
    const key = p.l.split('').sort().join('') + '/' + p.c;
    if (sets.has(key)) bad.push(`P${i + 1} duplicates another puzzle`);
    sets.add(key);
    pangTotal += p.w.filter(isPangram).length;
    tots.push(thFor(p).max);
  }
  ok(bad.length === 0, `all ${PUZZLES.length} puzzles valid: 7 distinct letters, centre in every word, only hive letters, 4–10 letters, unique words, pangram each${bad.length ? ' — ' + bad.slice(0, 4).join('; ') : ''}`);
  ok(tots.every((t, i) => i === 0 || tots[i] >= tots[i - 1]) && tots[0] >= 25 && tots[PUZZLES.length - 1] >= 300, `puzzles ramp in difficulty by maximum score (${tots[0]} → ${tots[PUZZLES.length - 1]} points, ${pangTotal} pangrams overall)`);
  const JOURNEY = PUZZLES.find((p) => p.c === 'o' && p.w.includes('journey'));
  JOURNEY.idx = PUZZLES.indexOf(JOURNEY);
  ok(!!JOURNEY && JOURNEY.l === 'oejnruy' && ['enjoy', 'error', 'euro', 'journey', 'juror', 'neon', 'none', 'noon', 'your'].every((w) => JOURNEY.w.includes(w)), 'the JOURNEY hive (centre O) includes its original nine words');
  const { max: jMax, th: jTh } = thFor(JOURNEY);
  ok(jMax >= 34 && jTh[0] === 0 && jTh[TOP] === jMax && jTh.every((v, i) => i === 0 || v >= jTh[i - 1]), `JOURNEY rank thresholds follow the percentage ladder (${jTh.join(', ')} of ${jMax})`);
  ok(PUZZLES.some((p) => p.w.includes('gist')), 'ENABLE1 words such as GIST are included where the hive allows them');
  ok(points('error') === 5 && points('euro') === 1 && points('journey') === 14 && points('enjoy') === 5 && points('juror') === 5, 'scoring: 5-letter = 5, 4-letter = 1, 7-letter pangram = 14, 5-letter non-pangram = 5');

  /* ================= fresh boot: daily mode ================= */
  await page.evaluate(() => { Object.keys(localStorage).filter((k) => k.startsWith('1up:v1:spelling-bee:')).forEach((k) => localStorage.removeItem(k)); });
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  ok((await page.locator('[data-game="spelling-bee"]').count()) === 1, 'root element renders and puzzle data loads');
  const today = todayKey();
  const dIdx = dailyIndexFor(today, PUZZLES.length);
  const DP = PUZZLES[dIdx];
  let s = await get('state');
  ok(s === null, 'no separate state key (mode, daily, practice and stats are stored separately)');
  let st = { mode: await get('mode'), daily: await get('daily'), practice: await get('practice'), stats: await get('stats') };
  ok(st.mode === 'daily' && st.daily.date === today && st.daily.idx === dIdx && st.daily.found.length === 0, `daily puzzle ${dIdx + 1} is chosen from the local date ${today}`);
  ok(st.practice === null, 'practice puzzle is created lazily on first use');
  ok(st.stats.started === 1 && st.stats.genius === 0 && st.stats.queen === 0 && st.stats.best === 0, 'stats start at 1 played, 0 Genius+, 0 Queen Bee, best 0');
  ok((await text('[data-mode="daily"]')) === 'Daily' && (await page.locator('[data-mode="daily"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('[data-mode="practice"]').getAttribute('aria-pressed')) === 'false', 'Daily tab is active and exposes aria-pressed');
  ok((await text('[data-puzzle]')) === 'Daily · ' + todayLabel(), `puzzle label shows the local date (${await text('[data-puzzle]')})`);
  ok((await page.locator('.gbb-hex').count()) === 7 && (await page.locator('.gbb-hex.is-c').count()) === 1, 'honeycomb renders 7 hexagons, one of them centre');
  ok(await centreLetter() === DP.c.toUpperCase() && (await outerHexes()).slice().sort().join('') === DP.l.slice(1).toUpperCase().split('').sort().join(''), `honeycomb shows hive ${DP.l.toUpperCase()} with centre ${DP.c.toUpperCase()}`);
  ok((await charWord()) === '' && (await text('[data-word] .gbb-word__ph')) === 'Tap or type letters', 'word display starts empty with a placeholder');
  ok((await scoreNum()) === 0 && (await text('[data-words]')) === '0' && (await text('[data-best]')) === '0' && (await text('[data-foundpts]')) === '0 pts', 'HUD starts at score 0, words 0, best 0, 0 pts');
  ok((await text('.gbb-empty')).startsWith('No words yet'), 'found list starts with a prompt');
  await checkRank(DP, 0, 'fresh daily');
  const statsLine = async () => (await text('.gbb-stats')).replace(/\s+/g, ' ');
  ok((await statsLine()) === 'Stats Played 1 · Genius+ 0 · Queen Bee 0 · Best 0', `stats strip reads Played 1, Genius+ 0, Queen Bee 0, Best 0 (${await statsLine()})`);
  await shot('initial');

  /* ================= keyboard & hex input ================= */
  const dShort = DP.w.slice().sort((a, b) => a.length - b.length || (a < b ? -1 : 1));
  const w1 = dShort[0]; // shortest word on the daily hive
  const wPang = DP.w.find(isPangram);
  const wOther = dShort.find((w) => w !== w1 && w !== wPang);
  await typeWord(w1);
  ok((await charWord()) === w1.toUpperCase(), `typing ${w1} fills the word display in capitals`);
  ok((await page.locator('[data-word] .gbb-word__ch').count()) === w1.length, `word display shows ${w1.length} letter tiles`);
  await page.keyboard.press('Backspace');
  await page.waitForTimeout(40);
  ok((await charWord()) === w1.toUpperCase().slice(0, -1), 'Backspace removes the last letter');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(40);
  ok((await charWord()) === '' && (await page.locator('.gbb-word__ph').count()) === 1, 'Esc clears the word');
  await typeWord(w1);
  await enterKey();
  let sc = points(w1);
  ok((await scoreNum()) === sc && (await text('[data-words]')) === '1' && (await text('[data-msg]')) === `${w1.toUpperCase()} +${points(w1)}`, `Enter accepts ${w1.toUpperCase()} for ${points(w1)} point${points(w1) === 1 ? '' : 's'} (score ${await scoreNum()})`);
  ok((await charWord()) === '', 'word display clears after an accepted word');
  ok((await chips()).includes(`${w1.toUpperCase()} +${points(w1)}`) && (await text('[data-foundpts]')) === `${sc} pt${sc === 1 ? '' : 's'}`, 'found list and points label update');
  ok((await text('[data-best]')) === String(sc) && (await get('stats')).best === sc, 'best score updates live in the HUD and stats');

  /* tap a second word on the honeycomb then press Enter */
  for (const ch of wOther.toUpperCase()) ok(await tapHex(ch), `tapped hex ${ch}`);
  ok((await charWord()) === wOther.toUpperCase(), `tapping honeycomb letters builds ${wOther.toUpperCase()}`);
  await enterKey();
  sc += points(wOther);
  ok((await scoreNum()) === sc && (await text('[data-words]')) === '2', `Enter accepts the tapped word ${wOther.toUpperCase()} (score ${sc})`);
  await checkRank(DP, sc, `after ${w1}, ${wOther}`);

  /* delete button and clear button */
  for (const ch of wOther.toUpperCase()) await tapHex(ch);
  await page.click('[data-del]');
  await page.waitForTimeout(40);
  ok((await charWord()) === wOther.toUpperCase().slice(0, -1), 'Delete button removes the last letter and blurs so typing still works');
  await page.click('[data-clear]');
  await page.waitForTimeout(40);
  ok((await charWord()) === '' && (await page.locator('.gbb-word__ph').count()) === 1, 'Clear button empties the word');

  /* ================= pangram: taps, message and bonus ================= */
  for (const ch of wPang.toUpperCase()) await tapHex(ch);
  ok((await charWord()) === wPang.toUpperCase(), `tapping builds the pangram ${wPang.toUpperCase()}`);
  await page.click('[data-enter]');
  await page.waitForTimeout(80);
  const prevScoreBeforePang = sc;
  sc += points(wPang);
  ok(points(wPang) === wPang.length + 7 && (await scoreNum()) === sc, `pangram ${wPang.toUpperCase()} scores ${points(wPang)} (${wPang.length} + 7 bonus) → ${sc}`);
  ok((await text('[data-msg]')) === `Pangram! ${wPang.toUpperCase()} +${points(wPang)}`, `pangram message reads "${await text('[data-msg]')}"`);
  ok((await text('[data-msg]')).length > 0 && (await page.locator('[data-msg].is-pangram').count()) === 1, 'pangram message uses the pangram emphasis style');
  ok((await chipPangrams()).includes(wPang.toUpperCase()), 'pangram chip is marked in the found list');
  const pangRow = await page.locator('.gbb-found .gbb-word.is-pangram').first().getAttribute('aria-label');
  ok(pangRow === `${wPang.toUpperCase()}, pangram, ${points(wPang)} points` && (await page.locator('.gbb-found .gbb-word.is-pangram').count()) === 1, `pangram chip aria-label spells out word, pangram and points (${pangRow})`);
  await checkRank(DP, sc, `after pangram (was ${prevScoreBeforePang})`);
  const toastText = (await page.locator('.toast').count()) ? (await page.locator('.toast').last().textContent()) : '';
  if (rankAt(DP, sc) > rankAt(DP, prevScoreBeforePang)) ok(toastText.startsWith('Rank up: '), `rank-up toast shown (${toastText})`);
  await page.waitForTimeout(100);
  await shot('playing');

  /* ================= rejection reasons ================= */
  const hive = DP.l.toUpperCase(), centre = DP.c.toUpperCase();
  const noCentre = DP.l.toUpperCase().split('').filter((ch) => ch !== centre);
  // too short
  await typeWord(centre + noCentre[0] + noCentre[1]);
  await enterKey();
  ok((await text('[data-msg]')) === 'Too short. Words need at least 4 letters.' && (await charWord()) === '' && (await page.locator('[data-word].is-bad').count()) === 1, 'three letters rejected: "Too short. Words need at least 4 letters."');
  const outside = 'QXZJVKWYFBPG'.split('').find((ch) => !hive.includes(ch)) || 'QXZJVKWYFBPG'.split('').find((ch) => ch !== centre);
  await typeWord(outside + centre + noCentre[0] + noCentre[1]);
  await enterKey();
  ok((await text('[data-msg]')) === `Not in the hive: ${outside}. Use only the seven letters.` && (await scoreNum()) === sc && (await charWord()) === '', `letter outside the hive rejected (${await text('[data-msg]')})`);
  await typeWord(noCentre[0] + noCentre[1] + noCentre[2] + noCentre[3]);
  await enterKey();
  ok((await text('[data-msg]')) === `Missing centre letter ${centre}. Every word needs it.` && (await scoreNum()) === sc, `outer letters without the centre rejected (${await text('[data-msg]')})`);
  await typeWord(w1);
  await enterKey();
  ok((await text('[data-msg]')) === `Already found: ${w1.toUpperCase()}.` && (await scoreNum()) === sc, 'repeat of a found word rejected');
  await typeWord(centre.repeat(4));
  await enterKey();
  ok((await text('[data-msg]')) === `Not in word list: ${centre.repeat(4)}.` && (await scoreNum()) === sc && (await text('[data-words]')) === '3', `word not on the list rejected ("${await text('[data-msg]')}")`);
  await page.waitForTimeout(260);
  ok((await page.locator('[data-word].is-bad').count()) === 0, 'shake state clears after the animation');
  await shot('reject');

  /* ================= reload keeps the daily puzzle ================= */
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  let d = await get('daily');
  ok(d.idx === dIdx && d.found.slice().sort().join(',') === [w1, wOther, wPang].sort().join(','), 'reload restores the daily words found');
  ok((await scoreNum()) === sc && (await text('[data-words]')) === '3' && (await chips()).length === 3 && (await page.locator('[data-mode="daily"]').getAttribute('aria-pressed')) === 'true', 'reload restores score, word count and chips');
  await checkRank(DP, sc, 'after reload');
  const statsAfterReload = await get('stats');
  ok(statsAfterReload.started === 1 && statsAfterReload.best === sc, `reload does not count the puzzle as started again (played ${statsAfterReload.started})`);
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  ok((await get('stats')).started === 1 && (await statsLine()) === `Stats Played 1 · Genius+ ${rankAt(DP, sc) >= GENIUS ? 1 : 0} · Queen Bee 0 · Best ${sc}`, `stats survive another reload (${await statsLine()})`);

  /* ================= stale daily puzzle resets for the new day ================= */
  await set('daily', { date: '2020-01-01', idx: (dIdx + 5) % PUZZLES.length, found: [PUZZLES[(dIdx + 5) % PUZZLES.length].w[0]], g: true, q: false, seen: false, c: true });
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  d = await get('daily');
  ok(d.date === today && d.idx === dIdx && d.found.length === 0 && (await scoreNum()) === 0, 'a daily saved on another date is replaced by today’s hive');
  ok((await get('stats')).started === 2, `a fresh daily puzzle counts as one more started puzzle (${(await get('stats')).started})`);

  /* ================= practice mode, New puzzle, tab switching ================= */
  await page.click('[data-mode="practice"]');
  await page.waitForTimeout(120);
  st = { mode: await get('mode'), practice: await get('practice'), stats: await get('stats') };
  ok(st.mode === 'practice' && st.practice && st.practice.found.length === 0 && st.practice.idx !== dIdx, `Practice tab creates a fresh practice hive (#${st.practice && st.practice.idx + 1}, not today’s daily)`);
  ok((await page.locator('[data-mode="practice"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('[data-mode="daily"]').getAttribute('aria-pressed')) === 'false' && (await text('[data-puzzle]')) === `Practice #${st.practice.idx + 1}`, 'Practice tab active, label names the practice puzzle');
  const pp = PUZZLES[st.practice.idx];
  ok(await centreLetter() === pp.c.toUpperCase() && (await outerHexes()).slice().sort().join('') === pp.l.slice(1).toUpperCase().split('').sort().join(''), 'honeycomb switches to the practice hive');
  ok(st.stats.started === 3 && (await scoreNum()) === 0 && (await text('[data-mode="daily"]')) === 'Daily', 'practice starts at score 0 and increments played puzzles to 3');
  const firstPractice = st.practice.idx;
  const pw = pp.w.slice().sort((a, b) => a.length - b.length)[0];
  await typeWord(pw);
  await enterKey();
  ok((await scoreNum()) === points(pw) && (await get('daily')).found.length === 0, 'practice words score separately from the daily puzzle');
  await page.click('[data-new]');
  await page.waitForTimeout(140);
  const p2 = await get('practice');
  ok(p2.idx !== firstPractice && p2.idx !== dIdx && p2.found.length === 0 && (await scoreNum()) === 0 && (await get('stats')).started === 4, `New puzzle opens another practice hive (#${p2.idx + 1}) and counts it`);
  ok((await text('[data-puzzle]')) === `Practice #${p2.idx + 1}` && (await page.locator('[data-mode="practice"]').getAttribute('aria-pressed')) === 'true', 'New puzzle stays in practice mode with an updated label');
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  ok((await get('mode')) === 'practice' && (await get('practice')).idx === p2.idx && (await text('[data-puzzle]')) === `Practice #${p2.idx + 1}`, 'reload keeps the practice puzzle active');
  const p2p = PUZZLES[p2.idx];
  await page.click('[data-mode="daily"]');
  await page.waitForTimeout(120);
  ok((await get('mode')) === 'daily' && (await scoreNum()) === 0 && (await chips()).length === 0 && (await get('stats')).started === 4 && (await text('[data-puzzle]')).startsWith('Daily · '), 'switching back to Daily shows today’s fresh hive (the stale one was replaced) without recounting');
  ok(await centreLetter() === DP.c.toUpperCase(), 'Daily tab restores the daily honeycomb');
  await page.click('[data-mode="practice"]');
  await page.waitForTimeout(120);
  ok((await get('mode')) === 'practice' && (await get('practice')).idx === p2.idx && (await scoreNum()) === 0 && (await text('[data-puzzle]')) === `Practice #${p2.idx + 1}`, 'switching back to Practice restores its puzzle');
  await shot('practice');

  /* ================= shuffle outer letters ================= */
  const before = await outerHexes();
  await page.click('[data-shuffle]');
  await page.waitForTimeout(80);
  const after = await outerHexes();
  ok(after.join('') !== before.join('') && after.slice().sort().join('') === before.slice().sort().join('') && (await centreLetter()) === p2p.c.toUpperCase(), `Shuffle rearranges only the six outer letters (${before.join('')} → ${after.join('')}), centre fixed at ${p2p.c.toUpperCase()}`);
  ok((await page.locator('.gbb-hex.is-pop').count()) === 6, 'shuffled hexagons animate');
  ok((await text('[data-status]')).includes('shuffled'), 'status announces the shuffle for screen readers');
  await page.click('[data-shuffle]');
  await page.click('[data-shuffle]');
  const pw2 = p2p.w.find((w) => w.length >= 5) || p2p.w[0];
  await tapLetters(pw2);
  ok((await charWord()) === pw2.toUpperCase(), `tapping hex letters after shuffling still spells ${pw2.toUpperCase()}`);
  await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await enterKey();
  ok((await scoreNum()) === points(pw2) && (await get('practice')).found.join() === pw2, `word tapped after shuffle is accepted (${pw2.toUpperCase()} +${points(pw2)})`);
  await page.waitForTimeout(240);

  /* ================= crafted: Genius crossed, counters, persist ================= */
  const gWords = ['journey', 'enjoyer', 'neurone', 'nonjuror', 'reenjoy']; // 14 + 7 + 7 + 8 + 7 = 43
  const gScore = gWords.reduce((a, w) => a + points(w), 0);
  const rBefore = rankAt(JOURNEY, gScore), rAfter = rankAt(JOURNEY, gScore + 5);
  await craft({ mode: 'practice', daily: { date: today, idx: dIdx, found: [], g: false, q: false, seen: false, c: true }, practice: mkW(JOURNEY.idx, gWords), stats: mkStats({ started: 2, genius: 0, queen: 0, best: gScore }) });
  ok((await text('[data-puzzle]')) === `Practice #${JOURNEY.idx + 1}`, 'crafted practice state on the JOURNEY hive loads');
  ok((await centreLetter()) === 'O' && (await scoreNum()) === gScore && (await text('[data-words]')) === String(gWords.length), `crafted practice state on the JOURNEY hive loads with score ${gScore} and ${gWords.length} words`);
  await checkRank(JOURNEY, gScore, `crafted ${gScore} points`);
  ok((await text('[data-rank]')) === RANKS[rBefore][0] && (await text('[data-next]')) === 'Next: ' + RANKS[rBefore + 1][0], `score ${gScore} sits at ${RANKS[rBefore][0]}`);
  for (const ch of 'enjoy') await tapHex(ch.toUpperCase());
  await page.click('[data-enter]');
  await page.waitForTimeout(120);
  ok((await scoreNum()) === gScore + 5 && (await text('[data-words]')) === String(gWords.length + 1) && (await chips()).includes('ENJOY +5'), `tapping ENJOY on the hive adds 5 points → ${gScore + 5}`);
  await checkRank(JOURNEY, gScore + 5, `crafted ${gScore + 5} points`);
  ok((await text('[data-rank]')) === RANKS[rAfter][0] && (await text('[data-next]')) === 'Next: ' + RANKS[rAfter + 1][0], `reaching ${gScore + 5} points promotes to ${RANKS[rAfter][0]}`);
  ok((await page.locator('.toast').last().textContent()) === 'Rank up: ' + RANKS[rAfter][0], `rank-up toast announces ${RANKS[rAfter][0]}`);
  const gState = await get('practice');
  ok(gState.g === true && (await get('stats')).genius === 1 && (await get('stats')).best === gScore + 5 && (await statsLine()) === `Stats Played 2 · Genius+ 1 · Queen Bee 0 · Best ${gScore + 5}`, `Genius+ counter rises to 1 and best to ${gScore + 5} (${await statsLine()})`);
  await page.waitForTimeout(2400);

  /* ================= Queen Bee via crafted near-complete state ================= */
  const rest = JOURNEY.w.filter((w) => w !== 'your');
  const restScore = rest.reduce((a, w) => a + points(w), 0);
  const nJourney = JOURNEY.w.length;
  ok(rest.length === nJourney - 1 && restScore === jMax - points('your'), `JOURNEY minus YOUR scores ${restScore}`);
  await craft({ mode: 'practice', daily: { date: today, idx: dIdx, found: [], g: false, q: false, seen: false, c: true }, practice: mkW(JOURNEY.idx, rest, { g: true }), stats: mkStats({ started: 2, genius: 1, queen: 0, best: restScore }) });
  let pr = await get('practice');
  ok(pr.seen === false && pr.q === false && (await scoreNum()) === restScore && (await text('[data-words]')) === String(rest.length) && (await overlayTitle()) === '', `near-complete JOURNEY state loads at ${restScore} points with ${rest.length} words and no overlay yet`);
  ok((await page.locator('.gbb-found .gbb-word').count()) === rest.length && (await chipPangrams()).join() === 'JOURNEY', 'restored list marks the single pangram JOURNEY');
  const beforeRank = await text('[data-rank]');
  ok(beforeRank === RANKS[rankAt(JOURNEY, restScore)][0] && (await text('[data-next]')) === 'Next: Queen Bee', `${restScore} of ${jMax} points sits at ${beforeRank}, one word from Queen Bee`);
  await typeWord('your');
  await enterKey();
  await page.waitForTimeout(650);
  ok((await scoreNum()) === jMax && (await text('[data-words]')) === String(nJourney), `typing YOUR completes the puzzle at ${jMax} points`);
  ok((await overlayTitle()) === 'Every word found.' && (await text('.result__kicker')) === 'Queen Bee', `Queen Bee overlay opens (${await overlayTitle()} / ${await text('.result__kicker')})`);
  const qText = await text('.result__text');
  ok(qText.startsWith(`You found all ${nJourney} words for ${jMax} points, a new best score.`), `overlay text reports ${nJourney} words, ${jMax} points and the new best (${qText})`);
  const qStats = (await page.locator('.result__stat').allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim());
  const pangsJ = JOURNEY.w.filter(isPangram).length;
  ok(qStats.join(' / ') === `Score${jMax} / Words${nJourney} / ${nJourney} / Pangrams${pangsJ} / RankQueen Bee`, `overlay stats: score, words, pangrams, rank (${qStats.join(' / ')})`);
  ok((await text('.result .btn--primary')) === 'Practice puzzle' && (await text('.result .btn--secondary')) === 'Admire the hive', 'overlay offers Practice puzzle and Admire the hive');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('btn--primary')), 'overlay focuses its primary action');
  pr = await get('practice');
  ok(pr.q === true && (await get('stats')).queen === 1 && (await get('stats')).genius === 1 && (await statsLine()) === `Stats Played 2 · Genius+ 1 · Queen Bee 1 · Best ${jMax}`, `Queen Bee counter rises to 1, Genius+ stays 1 (${await statsLine()})`);
  await shot('queen');

  /* Admire the hive: overlay closes, completion acknowledged */
  await page.click('.result .btn--secondary');
  await page.waitForTimeout(160);
  pr = await get('practice');
  ok((await page.locator('.result').count()) === 0 && pr.seen === true && (await text('[data-rank]')) === 'Queen Bee' && (await text('[data-next]')) === 'All words found', 'Admire the hive closes the overlay and marks it seen');
  ok((await page.locator('.gbb-rank__bar').getAttribute('aria-valuenow')) === '100' && (await page.locator('.gbb-found .gbb-word').count()) === nJourney, `completed board shows ${nJourney} chips and a full rank bar`);
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  ok((await overlayTitle()) === '' && (await scoreNum()) === jMax && (await page.locator('.gbb-found .gbb-word').count()) === nJourney && (await text('[data-rank]')) === 'Queen Bee', 'reload after Queen Bee shows the completed board without reopening the overlay');
  ok((await statsLine()) === `Stats Played 2 · Genius+ 1 · Queen Bee 1 · Best ${jMax}`, 'completed puzzle is not counted twice on reload');

  /* defeating the overlay with Practice puzzle also works from a fresh completed state */
  await craft({ mode: 'practice', daily: { date: today, idx: dIdx, found: [], g: false, q: false, seen: false, c: true }, practice: mkW(JOURNEY.idx, JOURNEY.w, { g: true, q: true, seen: false }), stats: mkStats({ started: 2, genius: 1, queen: 1, best: jMax }) });
  await page.waitForSelector('.result__title', { timeout: 4000 });
  await page.waitForTimeout(100);
  ok((await overlayTitle()) === 'Every word found.', 'a completed but unseen puzzle reopens the Queen Bee overlay on load');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(200);
  const afterQ = await get('practice');
  ok((await page.locator('.result').count()) === 0 && (await get('mode')) === 'practice' && afterQ.idx !== JOURNEY.idx && afterQ.found.length === 0 && (await scoreNum()) === 0, `Practice puzzle button on the overlay opens a fresh practice hive (#${afterQ.idx + 1})`);
  ok((await get('stats')).started === 3 && (await get('stats')).queen === 1 && (await get('stats')).genius === 1, 'starting from the overlay increments played puzzles but not Genius+/Queen Bee');
  ok(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth <= 0), 'no overflow after leaving the overlay');

  /* ================= corrupt saved state falls back cleanly ================= */
  await set('practice', { idx: 999, found: [], g: false, q: false, seen: false, c: true });
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  ok((await get('mode')) === 'daily' && (await get('practice')) === null && (await text('[data-puzzle]')).startsWith('Daily · '), 'practice state with a bad index is discarded and play returns to the daily puzzle');
  for (const [badP, label] of [
    [mkW(JOURNEY.idx, ['zzzz']), 'word not on the puzzle list'],
    [mkW(JOURNEY.idx, ['error', 'error']), 'duplicate found word'],
    [mkW(-1, []), 'negative index'],
    [mkW(JOURNEY.idx, ['journey', 'error', 'euro', 'juror', 'neon', 'none', 'noon', 'your', 'enjoy', 'error']), 'too many words'],
  ]) {
    await set('practice', badP); await set('mode', 'practice');
    await page.reload({ waitUntil: 'networkidle' });
    await ready();
    const pp2 = await get('practice');
    ok(pp2 === null && (await get('mode')) === 'daily' && (await scoreNum()) === 0, `practice state with ${label} is discarded (falls back to daily)`);
  }
  await set('practice', null); await set('stats', { started: -3, genius: 'x', queen: 0, best: 0 }); await set('mode', 'daily');
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  ok(JSON.stringify(await get('stats')) === JSON.stringify({ started: 0, genius: 0, queen: 0, best: 0 }) && (await statsLine()) === 'Stats Played 0 · Genius+ 0 · Queen Bee 0 · Best 0' && (await page.locator('[data-mode="daily"]').getAttribute('aria-pressed')) === 'true', 'invalid stats reset to zero and the daily puzzle still loads');

  /* ================= 1280×800 laptop + dark theme ================= */
  await craft({
    mode: 'practice',
    daily: { date: today, idx: dIdx, found: [w1], g: false, q: false, seen: false, c: true },
    practice: mkW(JOURNEY.idx, ['error', 'juror', 'euro', 'enjoy', 'journey'], { g: true }),
    stats: mkStats({ started: 2, genius: 1, queen: 0, best: 33 })
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(250);
  await page.evaluate(() => window.scrollTo(0, 0));
  const lap = await page.evaluate(() => {
    const root = document.querySelector('[data-game="spelling-bee"]');
    const r = root.getBoundingClientRect();
    const h = root.querySelector('.gbb-hive').getBoundingClientRect();
    const hex = root.querySelector('.gbb-hex__b').getBoundingClientRect();
    const w = root.querySelector('.gbb-word').getBoundingClientRect();
    return { overflow: document.documentElement.scrollWidth - window.innerWidth, bottom: Math.round(r.bottom + window.scrollY), vh: window.innerHeight, wide: root.querySelector('.gbb-stage').classList.contains('is-wide'), hiveW: Math.round(h.width), hiveH: Math.round(h.height), hexW: Math.round(hex.width), wordW: Math.round(w.width) };
  });
  ok(lap.overflow <= 0, `no horizontal overflow at 1280×800 (${lap.overflow})`);
  ok(lap.bottom <= lap.vh, `whole game above the fold at 1280×800 (bottom ${lap.bottom} / ${lap.vh})`);
  ok(lap.wide && lap.hiveW >= 185 && lap.hexW >= 58 && lap.hiveH >= 150, `desktop uses the side-by-side stage with a substantial honeycomb (${lap.hiveW}×${lap.hiveH}px, hex ${lap.hexW}px)`);
  await shot('laptop');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(300);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  const contrast = await page.evaluate(() => {
    const cv = document.createElement('canvas').getContext('2d');
    const rgb = (v) => { cv.fillStyle = v; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const lum = (arr) => { const a = arr.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
    const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const probe = (fgSel, bgSel) => { const f = getComputedStyle(document.querySelector(fgSel)), b = getComputedStyle(document.querySelector(bgSel)); return +ratio(lum(rgb(f.color)), lum(rgb(b.backgroundColor))).toFixed(2); };
    return { outer: probe('.gbb-hex:not(.is-c) .gbb-hex__b', '.gbb-hex:not(.is-c) .gbb-hex__b'), centre: probe('.gbb-hex.is-c .gbb-hex__b', '.gbb-hex.is-c .gbb-hex__b'), chip: probe('.gbb-word', '.gbb-word'), word: probe('.gbb-rank__now', '.gbb-stage'), entry: probe('.gbb-word__ph', '.gbb-word') };
  });
  ok(contrast.outer >= 4.5 && contrast.centre >= 4.5 && contrast.chip >= 4.5 && contrast.word >= 4.5, `dark-mode text contrast holds (hex ${contrast.outer}:1, centre ${contrast.centre}:1, chip ${contrast.chip}:1, rank ${contrast.word}:1)`);
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(250);

  /* ================= 390×844 mobile ================= */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  await craft({ mode: 'practice', daily: { date: today, idx: dIdx, found: [], g: false, q: false, seen: false, c: true }, practice: mkW(JOURNEY.idx, ['error', 'juror'], { g: false }), stats: mkStats({ started: 2, genius: 0, queen: 0, best: 11 }) });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(120);
  const mob = await page.evaluate(() => {
    const root = document.querySelector('[data-game="spelling-bee"]');
    const r = root.getBoundingClientRect();
    const q = (s) => root.querySelector(s).getBoundingClientRect();
    const hive = q('.gbb-hive'), st = q('.gbb-stage'), f = q('.gbb-found'), wd = q('.gbb-word');
    const hexes = [...root.querySelectorAll('.gbb-hex__b')].map((e) => e.getBoundingClientRect());
    const ctrls = [q('[data-del]'), q('[data-shuffle]'), q('[data-clear]'), q('[data-enter]'), q('[data-new]')];
    // hexagons tile, so bounding boxes may touch: check centre spacing against hex width instead
    const cs = hexes.map((h) => [h.left + h.width / 2, h.top + h.height / 2]);
    let collide = 0, minGap = 1e9;
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
      const d = Math.hypot(cs[i][0] - cs[j][0], cs[i][1] - cs[j][1]), w = hexes[i].width;
      minGap = Math.min(minGap, d - w);
      if (d < w - 0.5) collide++;
    }
    return {
      collide,
      minGap: +minGap.toFixed(1),
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      bottom: Math.round(r.bottom + window.scrollY), top: Math.round(r.top + window.scrollY), vh: window.innerHeight,
      hiveW: Math.round(hive.width), hiveH: Math.round(hive.height), hexW: Math.round(Math.min(...hexes.map((x) => x.width))), hexH: Math.round(Math.min(...hexes.map((x) => x.height))),
      hiveInside: hive.left >= st.left && hive.right <= st.right + 0.5 && hive.top >= st.top && hive.bottom <= st.bottom + 1,
      hexesInside: hexes.every((h) => h.left >= hive.left - 0.6 && h.right <= hive.right + 0.6 && h.top >= hive.top - 0.6 && h.bottom <= hive.bottom + 0.6),
      wordW: Math.round(wd.width), minCtrl: Math.round(Math.min(...ctrls.map((c) => c.height))), foundBottom: Math.round(f.bottom), foundVisible: f.height >= 30,
      wide: root.querySelector('.gbb-stage').classList.contains('is-wide'), tabsH: Math.round(q('.gbb-tab').height),
    };
  });
  ok(mob.overflow <= 0, `no horizontal overflow at 390×844 (${mob.overflow})`);
  ok(mob.bottom <= mob.vh, `whole game above the fold at 390×844 (bottom ${mob.bottom} / ${mob.vh}, top ${mob.top})`);
  ok(!mob.wide && mob.hiveInside && mob.hexesInside && mob.collide === 0, `mobile honeycomb fits the stage and hexagons stay distinct (inside ${mob.hiveInside}/${mob.hexesInside}, collisions ${mob.collide}, min centre gap ${mob.minGap}px)`);
  ok(mob.hexW >= 44 && mob.hexH >= 50, `hexagon letters are comfortable touch targets (${mob.hexW}×${mob.hexH}px)`);
  ok(mob.minCtrl >= 36, `word controls stay tappable on mobile (min ${mob.minCtrl}px)`);
  ok(mob.foundVisible && mob.foundBottom <= mob.bottom && mob.wordW >= 240, `found list is visible inside the game (${mob.foundBottom} ≤ ${mob.bottom})`);
  await shot('mobile');

  /* play on mobile: complete the hive with taps only → Queen Bee overlay */
  for (const ch of 'enjoy') await tapHex(ch.toUpperCase());
  ok((await charWord()) === 'ENJOY', 'tapping the honeycomb builds ENJOY on mobile');
  await page.click('[data-enter]');
  await page.waitForTimeout(120);
  const r15m = rankAt(JOURNEY, 15);
  ok((await scoreNum()) === 15 && (await text('[data-rank]')) === RANKS[r15m][0] && (await chips()).length === 3 && (await text('[data-next]')) === 'Next: ' + RANKS[r15m + 1][0], `Enter button accepts ENJOY → 15 points and ${RANKS[r15m][0]} rank`);
  await shot('mobile-play');
  const nearMobile = jMax - points('journey');
  await craft({ mode: 'practice', daily: { date: today, idx: dIdx, found: [], g: false, q: false, seen: false, c: true }, practice: mkW(JOURNEY.idx, JOURNEY.w.filter((w) => w !== 'journey'), { g: false }), stats: mkStats({ started: 2, genius: 1, queen: 0, best: nearMobile }) });
  await page.waitForTimeout(100);
  ok((await overlayTitle()) === '' && (await scoreNum()) === nearMobile, `mobile near-complete JOURNEY hive loads at ${nearMobile} points (one word left)`);
  for (const ch of 'journey') await tapHex(ch.toUpperCase());
  await page.click('[data-enter]');
  await page.waitForTimeout(650);
  ok((await overlayTitle()) === 'Every word found.' && (await scoreNum()) === jMax, 'tapping JOURNEY completes the puzzle on mobile and opens the Queen Bee overlay');
  const fit = await page.evaluate(() => {
    const p = document.querySelector('.result__panel').getBoundingClientRect();
    const g = document.querySelector('[data-game="spelling-bee"]').getBoundingClientRect();
    return { top: Math.round(p.top), bottomGap: Math.round(window.innerHeight - p.bottom), left: Math.round(p.left - g.left), right: Math.round(g.right - p.right) };
  });
  ok(fit.top >= 0 && fit.bottomGap >= 0 && fit.left >= -1 && fit.right >= -1, `Queen Bee overlay stays on screen within the game width (${JSON.stringify(fit)})`);
  await shot('mobile-queen');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(200);
  ok((await page.locator('.result').count()) === 0 && (await scoreNum()) === 0 && (await get('practice')).found.length === 0 && (await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, 'Practice puzzle from the overlay starts a fresh hive on mobile without overflow');
  ok((await get('stats')).queen === 1 && (await get('stats')).genius === 2 && (await get('stats')).best === jMax, `stats on mobile: one Queen Bee, two Genius+, best ${jMax}`);
}
