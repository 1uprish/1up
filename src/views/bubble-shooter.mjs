export default function view() {
  return `<div class="game g-bubble" data-game="bubble-shooter">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-bs-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-bs-best>0</span></div>
      <div class="stat"><span class="t-label">Next row</span><span class="stat__v t-num" data-bs-row>7</span></div>
    </div>
    <div class="hud__act"><button class="btn btn--secondary btn--sm" type="button" data-bs-new>New game</button></div>
  </div>
  <div class="bs-wrap"><canvas class="bs-canvas" data-bs-canvas width="360" height="440" role="img" aria-label="Bubble Shooter board"></canvas><div class="bs-overlay" data-bs-overlay></div></div>
  <p class="status" data-bs-status aria-live="polite"></p>
  <p class="bs-hint"><span class="t-label">Keys</span> <kbd class="kbd">←</kbd> <kbd class="kbd">→</kbd> aim · <kbd class="kbd">Space</kbd> fire · drag on the board to aim</p>
</div>`;
}
