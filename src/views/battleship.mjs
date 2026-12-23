// View fragment: the HTML that goes inside `.game__panel` on /games/battleship/.
// Cells, labels and fleet chips are built by assets/js/games/battleship.js.
export default function view() {
  return `<div class="game g-bs" data-game="battleship" data-phase="setup" data-turn="p">
  <div class="hud bs-hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Wins</span><output class="stat__v t-num" data-w>0</output></div>
      <div class="stat"><span class="t-label">Played</span><output class="stat__v t-num" data-played>0</output></div>
      <div class="stat"><span class="t-label">Accuracy</span><output class="stat__v t-num" data-acc>–</output></div>
    </div>
    <div class="hud__act bs-hud__act">
      <div class="bs-seg" role="group" aria-label="Computer difficulty">
        <button class="bs-seg__b" type="button" data-level="easy" aria-pressed="false">Easy</button>
        <button class="bs-seg__b" type="button" data-level="medium" aria-pressed="true">Medium</button>
        <button class="bs-seg__b" type="button" data-level="hard" aria-pressed="false">Hard</button>
      </div>
      <button class="btn btn--primary btn--sm" type="button" data-start>Start battle</button>
      <button class="btn btn--secondary btn--sm" type="button" data-random>Randomize</button>
      <button class="btn btn--secondary btn--sm" type="button" data-new hidden>New game</button>
    </div>
  </div>
  <p class="bs-status" data-status role="status" aria-live="polite"></p>
  <div class="bs-tabs" role="tablist" aria-label="Choose a grid">
    <button class="bs-tab" type="button" role="tab" data-tab="enemy" aria-selected="true" aria-controls="bs-panel-enemy">Enemy waters <span class="bs-tab__n" data-tab-enemy></span></button>
    <button class="bs-tab" type="button" role="tab" data-tab="fleet" aria-selected="false" aria-controls="bs-panel-fleet">Your fleet <span class="bs-tab__n" data-tab-fleet></span></button>
  </div>
  <div class="bs-stage" data-view="enemy">
    <div class="bs-boards">
      <section class="bs-board bs-board--fleet" id="bs-panel-fleet" aria-labelledby="bs-h-fleet">
        <header class="bs-board__h"><h2 class="t-label" id="bs-h-fleet">Your fleet</h2><span class="bs-board__sub" data-fleet-sub></span></header>
        <div class="bs-grid bs-fleet" role="img" aria-label="Your fleet grid"></div>
        <p class="bs-fleetline" data-fleet-list></p>
      </section>
      <section class="bs-board bs-board--enemy" id="bs-panel-enemy" aria-labelledby="bs-h-enemy">
        <header class="bs-board__h"><h2 class="t-label" id="bs-h-enemy">Enemy waters</h2><span class="bs-board__sub" data-enemy-sub></span></header>
        <div class="bs-grid bs-enemy" role="group" aria-label="Enemy waters. Use the arrow keys to pick a square and Enter to fire."></div>
        <p class="bs-fleetline" data-enemy-list></p>
      </section>
    </div>
    <div class="bs-overlay" data-overlay></div>
  </div>
  <p class="bs-hint"><span class="t-label">Keys</span> Arrows move · <kbd class="kbd">Enter</kbd> fires · fleets and shots saved in this browser</p>
</div>`;
}
