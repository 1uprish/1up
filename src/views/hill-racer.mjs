export default function view() {
  return `<div class="game g-hill-racer" data-game="hill-racer">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Distance</span><span class="stat__v t-num" data-hc-dist>0 m</span></div>
      <div class="stat"><span class="t-label">Coins</span><span class="stat__v t-num" data-hc-coins>0</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-hc-best>0 m</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-hc-pause>Pause</button>
      <button class="btn btn--secondary btn--sm" type="button" data-hc-new>New run</button>
    </div>
  </div>
  <div class="hc-garage" data-hc-garage role="group" aria-label="Choose a vehicle"></div>
  <div class="hc-stage">
    <canvas class="hc-canvas" data-hc-canvas role="img" aria-label="Hill Racer side view: car on rolling hills with fuel gauge"></canvas>
    <div class="hc-overlay" data-hc-overlay></div>
  </div>
  <div class="hc-pad" role="group" aria-label="Pedals">
    <button class="hc-pedal hc-pedal--brake" type="button" data-hc-brake aria-label="Brake, reverse, or rotate nose down in the air"><span aria-hidden="true">←</span> Brake</button>
    <button class="hc-pedal hc-pedal--gas" type="button" data-hc-gas aria-label="Gas, or rotate nose up in the air">Gas <span aria-hidden="true">→</span></button>
  </div>
  <p class="sr-only" data-hc-status aria-live="polite"></p>
</div>`;
}
