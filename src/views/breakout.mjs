export default function view() {
  return `<div class="game g-breakout" data-game="breakout">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-bk-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-bk-best>0</span></div>
      <div class="stat"><span class="t-label">Lives</span><span class="stat__v t-num" data-bk-lives>3</span></div>
      <div class="stat"><span class="t-label">Level</span><span class="stat__v t-num" data-bk-level>1</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-bk-pause>Pause</button>
      <button class="btn btn--secondary btn--sm" type="button" data-bk-new>New game</button>
    </div>
  </div>
  <div class="bk-wrap"><canvas class="bk-canvas" data-bk-canvas width="360" height="300" role="img" aria-label="Breakout board"></canvas><div class="bk-overlay" data-bk-overlay></div></div>
  <p class="status" data-bk-status aria-live="polite"></p>
  <p class="bk-hint"><span class="t-label">Keys</span> <kbd class="kbd">←</kbd> <kbd class="kbd">→</kbd> paddle · <kbd class="kbd">Space</kbd> launch · <kbd class="kbd">P</kbd> pause · <kbd class="kbd">N</kbd> new game</p>
</div>`;
}
