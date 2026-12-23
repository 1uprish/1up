export default function view() {
  return `<div class="game g-city-builder" data-game="city-builder">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Coins</span><output class="stat__v t-num" data-coins aria-live="off">£0</output></div>
      <div class="stat"><span class="t-label">Residents</span><output class="stat__v t-num" data-res aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Happiness</span><output class="stat__v t-num" data-happy aria-live="off">50</output></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-new>New city</button>
    </div>
  </div>
  <div class="cb-scen">
    <div class="cb-tabs" data-tabs role="group" aria-label="Scenarios"></div>
    <p class="cb-goal" data-goal></p>
  </div>
  <div class="cb-stage">
    <div class="cb-map" data-map role="group" aria-label="City grid, 7 columns by 7 rows. Use the arrow keys to move between tiles.">
      <div class="cb-grid" data-grid></div>
    </div>
    <div class="cb-side">
      <div class="cb-tools" data-tools role="group" aria-label="Build tools"></div>
      <p class="cb-info" data-info></p>
    </div>
    <div class="cb-overlay" data-overlay></div>
  </div>
  <p class="cb-sr" data-status aria-live="polite"></p>
</div>`;
}
