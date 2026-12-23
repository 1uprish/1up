export default function view() {
  return `<div class="game g-theme-park" data-game="theme-park">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Coins</span><output class="stat__v t-num" data-coins aria-live="off">£0</output></div>
      <div class="stat"><span class="t-label">Visitors</span><span class="stat__v t-num" data-visitors>0</span></div>
      <div class="stat"><span class="t-label">Income /s</span><span class="stat__v t-num" data-rate>£0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-new>New park</button>
    </div>
  </div>
  <div class="tp-scen">
    <div class="tp-tabs" data-tabs role="group" aria-label="Scenarios"></div>
    <p class="tp-goal" data-goal></p>
  </div>
  <div class="tp-stage">
    <div class="tp-park" data-park role="group" aria-label="Park grid, 7 columns by 6 rows. Use the arrow keys to move between tiles.">
      <div class="tp-grid" data-grid></div>
    </div>
    <div class="tp-side">
      <div class="tp-tools" data-tools role="group" aria-label="Build tools"></div>
      <p class="tp-hint" data-hint></p>
    </div>
    <div class="tp-overlay" data-overlay></div>
  </div>
  <p class="tp-sr" data-status aria-live="polite"></p>
</div>`;
}
