export default function view() {
  return `<div class="game g-gomoku" data-game="gomoku">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Turn</span><span class="stat__v gk-turn" data-gk-turn>Black</span></div>
      <div class="stat"><span class="t-label">Wins</span><span class="stat__v t-num" data-gk-wins>0</span></div>
      <div class="stat"><span class="t-label">Losses</span><span class="stat__v t-num" data-gk-losses>0</span></div>
      <div class="stat"><span class="t-label">Draws</span><span class="stat__v t-num" data-gk-draws>0</span></div>
    </div>
    <div class="hud__act">
      <div class="gk-seg" role="group" aria-label="Opponent">
        <button class="gk-seg__b is-on" type="button" data-gk-mode="cpu" aria-pressed="true">Computer</button>
        <button class="gk-seg__b" type="button" data-gk-mode="pvp" aria-pressed="false">2 Players</button>
      </div>
    </div>
  </div>
  <div class="gk-levels" role="group" aria-label="Difficulty">
    <button class="gk-lv" type="button" data-gk-level="easy" aria-pressed="false">Easy</button>
    <button class="gk-lv is-on" type="button" data-gk-level="medium" aria-pressed="true">Medium</button>
    <button class="gk-lv" type="button" data-gk-level="hard" aria-pressed="false">Hard</button>
    <span class="gk-keys"><kbd class="kbd">←↑↓→</kbd> move · <kbd class="kbd">Enter</kbd> place</span>
  </div>
  <div class="gk-stage">
    <canvas class="gk-canvas" data-gk-canvas width="420" height="420" tabindex="0" role="application" aria-label="Gomoku board, 15 by 15. Arrow keys move the cursor and Enter places a stone."></canvas>
    <div class="gk-overlay" data-gk-overlay></div>
  </div>
  <div class="gk-actions">
    <button class="btn btn--ghost btn--sm" type="button" data-gk-undo>Undo</button>
    <button class="btn btn--secondary btn--sm" type="button" data-gk-new>New game</button>
  </div>
  <p class="status" data-gk-status aria-live="polite"></p>
</div>`;
}
