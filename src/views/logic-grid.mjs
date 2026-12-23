// View fragment: the HTML that goes inside `.game__panel` on /games/logic-grid/.
export default function view() {
  return `<div class="g-logic-grid game" data-game="logic-grid">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Case</span><span class="stat__v t-num" data-case>1/20</span></div>
      <div class="stat"><span class="t-label">Found</span><span class="stat__v t-num" data-found>0/24</span></div>
      <div class="stat"><span class="t-label">Time</span><span class="stat__v t-num" data-time>0:00</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-reset>Reset</button>
      <button class="btn btn--primary btn--sm" type="button" data-check>Check</button>
    </div>
  </div>
  <div class="lg-cases">
    <label class="sr-only" for="lg-case">Case</label>
    <select class="lg-sel" id="lg-case" data-case-pick></select>
  </div>
  <div class="lg-main">
    <div class="lg-left">
      <div class="lg-pairs" data-pairs role="group" aria-label="Category pairs"></div>
      <p class="lg-cap" data-cap>Rows: Guests · Columns: Rooms</p>
      <div class="lg-grid" data-grid role="group" aria-label="Elimination grid"></div>
    </div>
    <div class="lg-clues">
      <div class="lg-clues__h"><span class="t-label">Clues</span><span class="lg-best">Best <b data-best>–</b></span></div>
      <div class="lg-clues__list" data-clues role="group" aria-label="Clues. Activate a clue to cross it off."></div>
    </div>
  </div>
  <p class="lg-msg" data-msg>Read the clues, cross out what is impossible and tick what is true.</p>
  <p class="sr-only" data-status aria-live="polite"></p>
  <div class="lg-overlay" data-overlay></div>
</div>`;
}
