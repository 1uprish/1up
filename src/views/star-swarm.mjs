// View fragment for Star Swarm. The battle is drawn on the canvas by assets/js/games/star-swarm.js.
export default function view() {
  return `<div class="game g-star-swarm" data-game="star-swarm">
  <div class="hud ss-hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-ss-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-ss-best>0</span></div>
      <div class="stat"><span class="t-label">Wave</span><span class="stat__v t-num" data-ss-wave>1</span></div>
      <div class="stat"><span class="t-label">Lives</span><span class="stat__v t-num" data-ss-lives>3</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-ss-pause>Pause</button>
      <button class="btn btn--secondary btn--sm" type="button" data-ss-new>New game</button>
    </div>
  </div>
  <div class="ss-stage">
    <canvas class="ss-canvas" data-ss-canvas width="320" height="356" tabindex="0" role="img" aria-label="Star Swarm: four rows of aliens march above four bunkers and your cannon. Move left and right and fire."></canvas>
    <div class="ss-overlay" data-ss-overlay></div>
  </div>
  <div class="ss-pad" role="group" aria-label="Cannon controls">
    <button class="btn btn--secondary btn--sm ss-pad__btn" type="button" data-ss-move="-1" aria-label="Move cannon left">← Left</button>
    <button class="btn btn--primary btn--sm ss-pad__btn" type="button" data-ss-fire aria-label="Fire">Fire</button>
    <button class="btn btn--secondary btn--sm ss-pad__btn" type="button" data-ss-move="1" aria-label="Move cannon right">Right →</button>
  </div>
  <p class="status ss-status" data-ss-status aria-live="polite"></p>
</div>`;
}
