// View fragment for Road Hopper. The road, river, logs, vehicles and frog are drawn on the canvas.
export default function view() {
  return `<div class="game g-road-hopper" data-game="road-hopper">
  <div class="hud rh-hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-rh-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-rh-best>0</span></div>
      <div class="stat"><span class="t-label">Lives</span><span class="stat__v t-num" data-rh-lives>3</span></div>
      <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-rh-time aria-live="off">30s</output></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-rh-pause>Pause</button>
      <button class="btn btn--secondary btn--sm" type="button" data-rh-new>New game</button>
    </div>
  </div>
  <div class="rh-stage">
    <canvas class="rh-canvas" data-rh-canvas width="330" height="286" tabindex="0" role="img" aria-label="Road Hopper board: five bays in the hedge, five river rows with logs, a grass strip, five road lanes with traffic, and a frog on the start strip. Swipe or use the arrow keys to hop."></canvas>
    <div class="rh-overlay" data-rh-overlay></div>
  </div>
  <p class="status rh-status" data-rh-status aria-live="polite"></p>
  <p class="rh-hint"><span class="t-label">Keys</span> Arrows / WASD or swipe · <kbd class="kbd">P</kbd> pause · <kbd class="kbd">N</kbd> new game</p>
</div>`;
}
