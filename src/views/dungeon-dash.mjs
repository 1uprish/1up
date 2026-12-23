export default function view() {
  return `<div class="game g-dungeon-dash" data-game="dungeon-dash">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Time</span><span class="stat__v t-num" data-gd-time>0:00</span></div>
      <div class="stat"><span class="t-label">Wave</span><span class="stat__v t-num" data-gd-wave>1</span></div>
      <div class="stat"><span class="t-label">Level</span><span class="stat__v t-num" data-gd-level>1</span></div>
      <div class="stat"><span class="t-label">HP</span><span class="stat__v t-num gd-hp" data-gd-hp aria-label="Health">100/100</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-gd-pause aria-pressed="false">Pause</button>
      <button class="btn btn--secondary btn--sm" type="button" data-gd-new>New run</button>
    </div>
  </div>
  <div class="gd-wrap">
    <canvas class="gd-canvas" width="480" height="360" data-gd-canvas role="img" aria-label="Dungeon Dash arena. You are the orange circle; monsters close in from the edges."></canvas>
  </div>
  <p class="gd-hint t-small">Best <span class="t-num" data-gd-besttime>0:00</span> · level <span class="t-num" data-gd-bestlevel>1</span> · Drag or WASD to move, P pauses</p>
  <p class="sr-only" data-gd-status aria-live="polite"></p>
  <div class="gd-upgrades" data-gd-upgrades></div>
  <div class="gd-overlay" data-gd-overlay></div>
</div>`;
}
