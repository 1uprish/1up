export default function view() {
  return `<div class="game g-dash-runner" data-game="dash-runner">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-dr-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-dr-best>0</span></div>
      <div class="stat"><span class="t-label">Coins</span><span class="stat__v t-num" data-dr-coins>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-dr-pause>Pause</button>
      <button class="btn btn--secondary btn--sm" type="button" data-dr-new>New run</button>
    </div>
  </div>
  <div class="dr-stage">
    <canvas class="dr-canvas" data-dr-canvas role="img" aria-label="Dash Runner course: a runner on a scrolling track with crates, hanging beams, spikes and coins"></canvas>
  </div>
  <div class="dr-pad" role="group" aria-label="Run controls">
    <button class="btn btn--secondary btn--sm" type="button" data-dr-slide aria-label="Slide under beams">Slide ↓</button>
    <button class="btn btn--primary btn--sm" type="button" data-dr-jump aria-label="Jump, hold for a higher jump">Jump ↑</button>
  </div>
  <p class="dr-status" data-dr-status aria-live="polite"></p>
  <p class="dr-hint"><span class="t-label">Keys</span> <kbd class="kbd">Space</kbd> jump · <kbd class="kbd">↓</kbd> slide · <kbd class="kbd">P</kbd> pause · <kbd class="kbd">N</kbd> new run · or hold the buttons</p>
  <div class="dr-overlay" data-dr-overlay></div>
</div>`;
}
