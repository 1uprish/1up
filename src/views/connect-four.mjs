// View fragment: the HTML that goes inside `.game__panel` on /games/connect-four/.
export default function view() {
  const cells = Array.from({ length: 42 }, (_, i) => `<i class="c4-cell" data-cell="${i}"></i>`).join('');
  const cols = Array.from({ length: 7 }, (_, c) =>
    `<button class="c4-col" type="button" data-col="${c}" tabindex="${c === 0 ? 0 : -1}" aria-label="Drop in column ${c + 1}"><span class="c4-ghost" aria-hidden="true"><i></i></span></button>`
  ).join('');

  return `<div class="game g-c4" data-game="connect-four">
  <div class="c4-bar">
    <div class="c4-seg" role="group" aria-label="Opponent">
      <button class="c4-seg__b" type="button" data-mode="cpu" aria-pressed="true">vs Computer</button>
      <button class="c4-seg__b" type="button" data-mode="pvp" aria-pressed="false">2 Players</button>
    </div>
    <div class="c4-seg" role="group" aria-label="Computer strength" data-levels>
      <button class="c4-seg__b" type="button" data-level="easy" aria-pressed="false">Easy</button>
      <button class="c4-seg__b" type="button" data-level="medium" aria-pressed="true">Medium</button>
      <button class="c4-seg__b" type="button" data-level="hard" aria-pressed="false">Hard</button>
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
  <div class="c4-stage">
    <div class="c4-board" data-board role="group" aria-label="Connect Four grid, seven columns by six rows. Drop discs with the column buttons or keys 1 to 7." data-turn="1">
      <div class="c4-grid" aria-hidden="true">${cells}</div>
      <div class="c4-pieces" data-pieces aria-hidden="true"></div>
      <div class="c4-cols" data-cols>${cols}</div>
    </div>
  </div>
  <div class="c4-foot">
    <p class="c4-status" data-status aria-live="polite">Your turn. Drop a red disc.</p>
    <p class="c4-keys"><span class="t-label">Keys</span> <kbd class="kbd">1</kbd>–<kbd class="kbd">7</kbd> drop · <kbd class="kbd">←</kbd> <kbd class="kbd">→</kbd> pick a column · <kbd class="kbd">Enter</kbd> drops</p>
  </div>
  <div class="c4-overlay" data-overlay></div>
</div>`;
}
