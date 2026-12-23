export default function view() {
  return `<div class="game g-highway-rush" data-game="highway-rush">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-hr-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-hr-best>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-hr-pause>Pause</button>
      <button class="btn btn--secondary btn--sm" type="button" data-hr-new>New run</button>
    </div>
  </div>
  <div class="hr-stage">
    <canvas class="hr-canvas" data-hr-canvas role="img" aria-label="Highway Rush road, three lanes"></canvas>
    <div class="hr-overlay" data-hr-overlay></div>
  </div>
  <div class="hr-pad" role="group" aria-label="Steer">
    <button class="btn btn--secondary btn--sm" type="button" data-hr-dir="-1" aria-label="Move left">← Left</button>
    <button class="btn btn--secondary btn--sm" type="button" data-hr-dir="1" aria-label="Move right">Right →</button>
  </div>
  <p class="status" data-hr-status aria-live="polite"></p>
</div>`;
}
