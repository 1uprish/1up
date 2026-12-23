// View fragment: the HTML that goes inside `.game__panel` on /games/tic-tac-toe/.
export default function view() {
  const cells = Array.from({ length: 9 }, (_, i) => {
    const r = Math.floor(i / 3) + 1;
    const c = (i % 3) + 1;
    return `<button class="ttt-cell" type="button" data-cell="${i}" tabindex="${i === 0 ? 0 : -1}" aria-label="Row ${r}, column ${c}, empty"></button>`;
  }).join('');

  return `<div class="game g-ttt" data-game="tic-tac-toe">
  <div class="ttt-bar">
    <div class="ttt-seg" role="group" aria-label="Opponent">
      <button class="ttt-seg__b" type="button" data-mode="cpu" aria-pressed="true">vs Computer</button>
      <button class="ttt-seg__b" type="button" data-mode="pvp" aria-pressed="false">2 Players</button>
    </div>
    <div class="ttt-seg" role="group" aria-label="Computer strength" data-levels>
      <button class="ttt-seg__b" type="button" data-level="easy" aria-pressed="false">Easy</button>
      <button class="ttt-seg__b" type="button" data-level="medium" aria-pressed="true">Medium</button>
      <button class="ttt-seg__b" type="button" data-level="hard" aria-pressed="false">Hard</button>
    </div>
  </div>
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label" data-lab-w>Wins</span><output class="stat__v t-num" data-w>0</output></div>
      <div class="stat"><span class="t-label">Draws</span><output class="stat__v t-num" data-d>0</output></div>
      <div class="stat"><span class="t-label" data-lab-l>Losses</span><output class="stat__v t-num" data-l>0</output></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-reset>Reset scores</button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New round</button>
    </div>
  </div>
  <div class="ttt-stage">
    <div class="ttt-board" data-board role="group" aria-label="Tic-tac-toe board">${cells}</div>
    <svg class="ttt-win" data-win viewBox="0 0 3 3" preserveAspectRatio="none" aria-hidden="true"><line pathLength="1" x1="0" y1="0" x2="0" y2="0"/></svg>
    <div class="ttt-overlay" data-overlay></div>
  </div>
  <div class="ttt-foot">
    <p class="ttt-status" data-status aria-live="polite">Your turn. Place an X.</p>
    <p class="ttt-keys"><span class="t-label">Keys</span> <kbd class="kbd">1</kbd>–<kbd class="kbd">9</kbd> place · arrows move · <kbd class="kbd">Enter</kbd> places</p>
  </div>
</div>`;
}
