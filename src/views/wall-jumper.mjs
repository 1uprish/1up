export default function view() {
  return `<div class="game g-wall-jumper" data-game="wall-jumper">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Height</span><output class="stat__v t-num" data-wj-height aria-live="off">0 m</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-wj-best>0 m</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-wj-pause>Pause</button>
      <button class="btn btn--secondary btn--sm" type="button" data-wj-new>New climb</button>
    </div>
  </div>
  <div class="wj-stage">
    <canvas class="wj-canvas" data-wj-canvas width="440" height="520" role="img" aria-label="Wall Jumper shaft: two rock walls with spike strips, a climber and a rising surge"></canvas>
  </div>
  <div class="wj-pad" role="group" aria-label="Climb controls">
    <button class="btn btn--secondary btn--sm wj-btn" type="button" data-wj-left aria-label="Steer left">← Left</button>
    <button class="btn btn--secondary btn--sm wj-btn" type="button" data-wj-right aria-label="Steer right">Right →</button>
    <button class="btn btn--primary btn--sm wj-btn wj-btn--jump" type="button" data-wj-jump aria-label="Jump or kick off the wall">Jump ↑</button>
  </div>
  <p class="wj-status" data-wj-status aria-live="polite"></p>
  <p class="wj-hint"><span class="t-label">Keys</span> <kbd class="kbd">←</kbd> <kbd class="kbd">→</kbd> steer · <kbd class="kbd">Space</kbd> kick off a wall · <kbd class="kbd">P</kbd> pause · <kbd class="kbd">N</kbd> new</p>
  <div class="wj-overlay" data-wj-overlay></div>
</div>`;
}
