// View fragment: the HTML that goes inside `.game__panel` on /games/wall-go/.
export default function view() {
  const cells = Array.from({ length: 49 }, (_, i) => `<i class="go-cell" data-c="${i}"></i>`).join('');
  const cx = [...'ABCDEFG'].map((ch, i) => `<span style="left:${((i + 0.5) * 100 / 7).toFixed(3)}%">${ch}</span>`).join('');
  const cy = Array.from({ length: 7 }, (_, i) => `<span style="top:${((i + 0.5) * 100 / 7).toFixed(3)}%">${i + 1}</span>`).join('');
  const pieces = '<span class="go-piece" hidden></span>'.repeat(8);
  const chip = (p) =>
    `<div class="go-chip go-p${p}" data-chip="${p}"><span class="go-tok go-p${p}" aria-hidden="true"></span><span class="go-chip__id"><button class="go-chip__name" type="button" data-rename-player="${p}" title="Rename player"></button><i class="go-chip__tag"></i></span><span class="go-chip__n t-num">0</span></div>`;
  return `<div class="game g-go" data-game="wall-go" data-turn="0">
  <div class="go-bar">
    <div class="go-seg go-seg--mode" role="group" aria-label="Game mode">
      <button class="go-seg__b" type="button" data-mode="2" aria-pressed="true">Duel</button>
      <button class="go-seg__b" type="button" data-mode="3" aria-pressed="false">3 players</button>
    </div>
    <div class="go-seg go-seg--rival" role="group" aria-label="Opponent in Duel" data-rival-box>
      <button class="go-seg__b" type="button" data-rival="cpu" aria-pressed="true">Computer</button>
      <button class="go-seg__b" type="button" data-rival="local" aria-pressed="false">Pass &amp; play</button>
    </div>
    <div class="go-seg go-seg--lvl" role="group" aria-label="Computer difficulty">
      <button class="go-seg__b" type="button" data-level="easy" aria-pressed="false">Easy</button>
      <button class="go-seg__b" type="button" data-level="medium" aria-pressed="true">Medium</button>
      <button class="go-seg__b" type="button" data-level="hard" aria-pressed="false">Hard</button>
    </div>
    <button class="btn btn--secondary btn--sm go-new" type="button" data-new>New game</button>
    <div class="go-meta">
      <span class="go-stat"><span class="t-label">Time</span><span class="t-num" data-time>0:00</span></span>
      <span class="go-stat"><span class="t-label">Wins</span><span class="t-num" data-w>0</span></span>
      <span class="go-stat"><span class="t-label">Losses</span><span class="t-num" data-l>0</span></span>
      <span class="go-stat"><span class="t-label">Draws</span><span class="t-num" data-d>0</span></span>
    </div>
  </div>
  <div class="go-main">
    <div class="go-board" data-board tabindex="0" role="application" aria-label="Wall Go board, 7 by 7. Arrow keys move the cursor, Enter acts, Escape cancels, and B picks a wall to break in three-player games." aria-describedby="go-hint-t">
      <div class="go-inner">
        <div class="go-cells" data-cells aria-hidden="true">${cells}</div>
        <div class="go-walls" data-walls aria-hidden="true"></div>
        <div class="go-pieces" data-pieces aria-hidden="true">${pieces}</div>
        <div class="go-slots" data-slots></div>
        <div class="go-cur" data-cur aria-hidden="true"></div>
        <div class="go-coord go-coord--x" aria-hidden="true">${cx}</div>
        <div class="go-coord go-coord--y" aria-hidden="true">${cy}</div>
      </div>
    </div>
    <div class="go-scores" data-scores aria-label="Sealed squares so far">
      <div class="go-rail go-rail--l">${chip(0)}</div>
      <div class="go-rail go-rail--r">${chip(1)}${chip(2)}</div>
    </div>
  </div>
  <div class="go-overlay" data-overlay></div>
  <p class="sr-only" data-status aria-live="polite"></p>
</div>`;
}
