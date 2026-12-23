export default function view() {
  return `<div class="game g-cave-flyer" data-game="cave-flyer">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Distance</span><output class="stat__v t-num" data-cf-dist aria-live="off">0 m</output></div>
      <div class="stat"><span class="t-label">Score</span><span class="stat__v t-num" data-cf-score>0</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-cf-best>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-cf-pause>Pause</button>
      <button class="btn btn--secondary btn--sm" type="button" data-cf-new>New run</button>
    </div>
  </div>
  <div class="cf-stage">
    <canvas class="cf-canvas" data-cf-canvas role="img" aria-label="Cave Flyer passage: rock ceiling and floor, gems and a thruster pilot"></canvas>
  </div>
  <p class="cf-status" data-cf-status aria-live="polite"></p>
  <p class="cf-hint"><span class="t-label">Keys</span> hold <kbd class="kbd">Space</kbd> to thrust · release to fall · <kbd class="kbd">P</kbd> pause · <kbd class="kbd">N</kbd> new run · or hold on the cave</p>
  <div class="cf-overlay" data-cf-overlay></div>
</div>`;
}
