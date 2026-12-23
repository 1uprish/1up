// View fragment: the HTML that goes inside `.game__panel` on /games/snakes-and-ladders/.
// The 10x10 board, numbers, 8 ladders and 8 snakes are drawn once here as an SVG (viewBox 0 0 100 100);
// the game script moves four token elements over it in percentage coordinates.
const LADDERS = [[3, 22], [8, 30], [20, 41], [28, 84], [36, 44], [51, 67], [71, 91], [80, 99]];
const SNAKES = [[16, 6], [47, 26], [49, 11], [56, 53], [62, 19], [87, 24], [93, 73], [98, 78]];
const r1 = (v) => Math.round(v * 10) / 10;
function centre(n) {
  const row = Math.floor((n - 1) / 10), idx = (n - 1) % 10;
  const col = row % 2 === 0 ? idx : 9 - idx;
  return [col * 10 + 5, (9 - row) * 10 + 5];
}
function ladder(a, b) {
  const [x1, y1] = centre(a), [x2, y2] = centre(b);
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), nx = -dy / len * 1.45, ny = dx / len * 1.45;
  let s = `<g class="sl-ladder"><line x1="${r1(x1 + nx)}" y1="${r1(y1 + ny)}" x2="${r1(x2 + nx)}" y2="${r1(y2 + ny)}"/><line x1="${r1(x1 - nx)}" y1="${r1(y1 - ny)}" x2="${r1(x2 - nx)}" y2="${r1(y2 - ny)}"/>`;
  const rungs = Math.max(3, Math.round(len / 3.4));
  for (let k = 1; k < rungs; k++) {
    const t = k / rungs, cx = x1 + dx * t, cy = y1 + dy * t;
    s += `<line class="sl-rung" x1="${r1(cx + nx)}" y1="${r1(cy + ny)}" x2="${r1(cx - nx)}" y2="${r1(cy - ny)}"/>`;
  }
  return s + '</g>';
}
function snake(a, b, alt) {
  const [x1, y1] = centre(a), [x2, y2] = centre(b);
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
  const amp = Math.min(3.4, len / 6.5);
  const c1 = [x1 + dx * 0.33 + nx * amp, y1 + dy * 0.33 + ny * amp];
  const c2 = [x1 + dx * 0.67 - nx * amp, y1 + dy * 0.67 - ny * amp];
  const e1 = [x1 + ux * 1.0 + nx * 1.0, y1 + uy * 1.0 + ny * 1.0];
  const e2 = [x1 + ux * 1.0 - nx * 1.0, y1 + uy * 1.0 - ny * 1.0];
  return `<g class="sl-snake${alt ? ' sl-snake--b' : ''}"><path d="M${r1(x1)} ${r1(y1)} C${r1(c1[0])} ${r1(c1[1])} ${r1(c2[0])} ${r1(c2[1])} ${r1(x2)} ${r1(y2)}"/><circle class="sl-snake-head" cx="${r1(x1)}" cy="${r1(y1)}" r="3.1"/><circle class="sl-snake-eye" cx="${r1(e1[0])}" cy="${r1(e1[1])}" r="0.6"/><circle class="sl-snake-eye" cx="${r1(e2[0])}" cy="${r1(e2[1])}" r="0.6"/></g>`;
}

export default function view() {
  let cells = '', nums = '';
  for (let n = 1; n <= 100; n++) {
    const [x, y] = centre(n);
    const col = Math.floor(x / 10), rowFromTop = Math.floor(y / 10);
    cells += `<rect class="sl-cell${(col + rowFromTop) % 2 ? ' is-alt' : ''}" x="${r1(x - 4.7)}" y="${r1(y - 4.7)}" width="9.4" height="9.4" rx="1.4"/>`;
    nums += `<text class="sl-num" x="${r1(x - 3.6)}" y="${r1(y - 2.1)}">${n}</text>`;
  }
  const ladders = LADDERS.map(([a, b]) => ladder(a, b)).join('');
  const snakes = SNAKES.map(([a, b], i) => snake(a, b, i % 2 === 1)).join('');
  let pips = '';
  for (let i = 0; i < 9; i++) pips += '<i></i>';
  let tokens = '';
  for (let i = 0; i < 4; i++) tokens += `<span class="sl-token sl-token--${i}" data-sl-token="${i}">${i + 1}</span>`;

  return `<div class="game g-snakes-and-ladders" data-game="snakes-and-ladders">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Turn</span><span class="stat__v t-num sl-turn" data-sl-turn aria-live="off">You</span></div>
      <div class="stat"><span class="t-label">Wins</span><span class="stat__v t-num" data-sl-wins>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-sl-new>New game</button>
    </div>
  </div>
  <div class="sl-layout">
    <div class="sl-boardwrap">
      <div class="sl-board" data-sl-board role="img" aria-label="Snakes and ladders board. 10 by 10 squares numbered 1 to 100, with 8 ladders and 8 snakes. Ladders: 3 to 22, 8 to 30, 20 to 41, 28 to 84, 36 to 44, 51 to 67, 71 to 91, 80 to 99. Snakes: 16 to 6, 47 to 26, 49 to 11, 56 to 53, 62 to 19, 87 to 24, 93 to 73, 98 to 78.">
        <svg class="sl-svg" viewBox="0 0 100 100" aria-hidden="true">${cells}${nums}${ladders}${snakes}</svg>
        <div class="sl-tokens" data-sl-tokens aria-hidden="true">${tokens}</div>
      </div>
    </div>
    <div class="sl-side">
      <div class="sl-setup">
        <div class="sl-seg" role="group" aria-label="Number of players">
          <button class="sl-seg__b sl-seg__b--n" type="button" data-sl-slot="1" aria-pressed="true" aria-label="1 player">1</button>
          <button class="sl-seg__b sl-seg__b--n" type="button" data-sl-slot="2" aria-pressed="false" aria-label="2 players">2</button>
          <button class="sl-seg__b sl-seg__b--n" type="button" data-sl-slot="3" aria-pressed="false" aria-label="3 players">3</button>
          <button class="sl-seg__b sl-seg__b--n" type="button" data-sl-slot="4" aria-pressed="false" aria-label="4 players">4</button>
        </div>
        <div class="sl-seg" role="group" aria-label="Who plays the extra seats">
          <button class="sl-seg__b" type="button" data-sl-bots="1" aria-pressed="true">Bots</button>
          <button class="sl-seg__b" type="button" data-sl-bots="0" aria-pressed="false">Pass &amp; play</button>
        </div>
      </div>
      <div class="sl-rollrow">
        <div class="sl-die" data-sl-die aria-hidden="true">${pips}</div>
        <button class="btn btn--primary" type="button" data-sl-roll>Roll</button>
      </div>
      <p class="sl-msg" data-sl-msg aria-live="polite">Roll the die to start. Every token is on square 1.</p>
    </div>
  </div>
  <div class="sl-overlay" data-sl-overlay></div>
</div>`;
}
