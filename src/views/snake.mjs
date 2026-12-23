export default function view() {
  return `<div class="game g-snake" data-game="snake">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-sn-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-sn-best>0</span></div>
      <div class="stat"><span class="t-label">Length</span><span class="stat__v t-num" data-sn-len>3</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-sn-pause>Pause</button>
      <button class="btn btn--secondary btn--sm" type="button" data-sn-new>New game</button>
    </div>
  </div>
  <div class="sn-wrap">
    <canvas class="sn-canvas" data-sn-canvas width="360" height="280" role="img" aria-label="Snake board"></canvas>
    <div class="sn-overlay" data-sn-overlay></div>
  </div>
  <div class="sn-pad" role="group" aria-label="Direction buttons">
    <button class="sn-btn" type="button" data-sn-dir="up" aria-label="Up">▲</button>
    <button class="sn-btn" type="button" data-sn-dir="left" aria-label="Left">◀</button>
    <button class="sn-btn" type="button" data-sn-dir="down" aria-label="Down">▼</button>
    <button class="sn-btn" type="button" data-sn-dir="right" aria-label="Right">▶</button>
  </div>
  <p class="status" data-sn-status aria-live="polite"></p>
  <p class="sn-hint"><span class="t-label">Keys</span> Arrows / WASD to steer · <kbd class="kbd">Space</kbd> pause · <kbd class="kbd">N</kbd> new game</p>
</div>`;
}
