export default function view() {
  return `<div class="game g-drift-circuit" data-game="drift-circuit">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Lap</span><span class="stat__v t-num" data-dc-lap>1/3</span></div>
      <div class="stat"><span class="t-label">Lap time</span><span class="stat__v t-num" data-dc-time>0.00</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-dc-best>--</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-dc-pause>Pause</button>
      <button class="btn btn--secondary btn--sm" type="button" data-dc-new>Restart</button>
    </div>
  </div>
  <div class="dc-tracks" data-dc-tracks role="group" aria-label="Choose a track"></div>
  <div class="dc-stage">
    <canvas class="dc-canvas" data-dc-canvas role="img" aria-label="Top-down time trial circuit with your car on the road"></canvas>
    <div class="dc-overlay" data-dc-overlay></div>
  </div>
  <div class="dc-pad" role="group" aria-label="Driving controls">
    <button class="dc-key" type="button" data-dc-left aria-label="Steer left">← Left</button>
    <button class="dc-key" type="button" data-dc-right aria-label="Steer right">Right →</button>
    <button class="dc-key" type="button" data-dc-brake>Brake</button>
    <button class="dc-key" type="button" data-dc-drift>Drift</button>
    <button class="dc-key dc-key--gas" type="button" data-dc-gas>Gas ↑</button>
  </div>
  <p class="sr-only" data-dc-status aria-live="polite"></p>
</div>`;
}
