export default function view() {
  return `<div class="game g-kart-sprint" data-game="kart-sprint">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Lap</span><span class="stat__v t-num" data-ks-lap>1/3</span></div>
      <div class="stat"><span class="t-label">Time</span><span class="stat__v t-num" data-ks-time>0.00</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-ks-best>--</span></div>
      <div class="stat"><span class="t-label">Pos</span><span class="stat__v t-num" data-ks-pos>4/4</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-ks-pause>Pause</button>
      <button class="btn btn--secondary btn--sm" type="button" data-ks-new>Restart</button>
    </div>
  </div>
  <div class="ks-tracks" data-ks-tracks role="group" aria-label="Choose a track"></div>
  <div class="ks-stage">
    <canvas class="ks-canvas" data-ks-canvas role="img" aria-label="Top-down kart race with four karts on a circuit"></canvas>
    <div class="ks-overlay" data-ks-overlay></div>
  </div>
  <div class="ks-pad" role="group" aria-label="Driving controls">
    <button class="ks-key" type="button" data-ks-left aria-label="Steer left">← Left</button>
    <button class="ks-key" type="button" data-ks-right aria-label="Steer right">Right →</button>
    <button class="ks-key" type="button" data-ks-brake>Brake</button>
    <button class="ks-key ks-key--gas" type="button" data-ks-gas>Gas ↑</button>
  </div>
  <p class="sr-only" data-ks-status aria-live="polite"></p>
</div>`;
}
