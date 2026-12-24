export default function view() {
  return `<div class="game g-golf-solitaire" data-game="golf-solitaire">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Deal</span><span class="stat__v t-num" data-gs-deal>1/7</span></div>
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-gs-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-gs-best title="Best deal score">0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-undo disabled>Undo</button>
      <button class="btn btn--primary btn--sm" type="button" data-gs-next hidden>Next deal</button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New run</button>
    </div>
  </div>
  <div class="gs-bar">
    <div class="gs-modes" role="group" aria-label="Game mode">
      <button class="gs-mode" type="button" data-gs-mode="7" aria-pressed="true">7 deals</button>
      <button class="gs-mode" type="button" data-gs-mode="endless" aria-pressed="false">Endless</button>
    </div>
    <button class="btn btn--ghost btn--sm gs-redeal" type="button" data-gs-redeal>Redeal (1)</button>
  </div>
  <div class="gs-table">
    <button class="gs-pile gs-stock" type="button" data-gs-stock aria-label="Stock">
      <span class="gs-back" aria-hidden="true"><span>1UP</span></span>
      <span class="gs-cap t-label">Stock <b class="t-num" data-gs-stockn>16</b></span>
    </button>
    <div class="gs-pile gs-waste">
      <div class="gs-slot" data-gs-waste></div>
      <span class="gs-cap t-label">Waste</span>
    </div>
    <div class="gs-info">
      <span class="gs-chip" data-gs-left>Cards left: 35</span>
      <span class="gs-chip">±1 rank · K–A wrap</span>
      <span class="gs-chip gs-chip--dim" data-gs-redeals>Redeal: 1 left</span>
    </div>
  </div>
  <p class="gs-msg" data-gs-msg aria-live="polite">Loading the deal...</p>
  <div class="gs-tableau" data-gs-tableau role="group" tabindex="-1" aria-label="Tableau. Five columns; only the foot card of each column can be played."></div>
  <p class="status" data-status aria-live="polite"></p>
  <div class="gs-overlay" data-overlay></div>
</div>`;
}
