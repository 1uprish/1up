export default function view() {
  return `<div class="game g-farm-tycoon" data-game="farm-tycoon">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Coins</span><output class="stat__v t-num" data-coins aria-live="off">£20</output></div>
      <div class="stat"><span class="t-label">Ready</span><output class="stat__v t-num" data-ready aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Plots</span><span class="stat__v t-num" data-plots>6/12</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-harvest disabled>Harvest all</button>
      <button class="btn btn--ghost btn--sm" type="button" data-new>New farm</button>
    </div>
  </div>
  <div class="ft-stage">
    <div class="ft-field" data-field role="group" aria-label="Farm plots, 3 columns by 4 rows. Tab to a plot and press Enter to plant or harvest."></div>
    <div class="ft-seeds" data-seeds role="group" aria-label="Seeds"></div>
    <p class="ft-info" data-info></p>
    <div class="ft-ups" data-ups role="group" aria-label="Field upgrades"></div>
  </div>
  <div class="ft-overlay" data-overlay></div>
  <p class="ft-sr" data-status aria-live="polite"></p>
</div>`;
}
