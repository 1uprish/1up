// View fragment: the HTML that goes inside `.game__panel` on /games/strands/.
export default function view() {
  return `<div class="st game" data-game="strands">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Found</span><output class="stat__v t-num" data-found aria-live="off">0/6</output></div>
      <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-time aria-live="off">0:00</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>–</span></div>
      <div class="stat"><span class="t-label">Streak</span><span class="stat__v t-num" data-streak>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-new>New puzzle</button>
    </div>
  </div>
  <div class="st-bar">
    <div class="st-modes" role="group" aria-label="Puzzle mode">
      <button class="st-tab is-on" type="button" data-mode="daily" aria-pressed="true">Daily</button>
      <button class="st-tab" type="button" data-mode="practice" aria-pressed="false">Practice</button>
    </div>
    <span class="st-meta"><span data-puzzle>Daily</span> · <strong data-theme></strong></span>
  </div>
  <div class="st-now" data-nowwrap data-state="idle">
    <span class="t-label">Current word</span>
    <output class="st-now__w" data-now aria-live="off">–</output>
  </div>
  <div class="st-body">
    <div class="st-board">
      <div class="st-grid" data-grid role="grid" aria-label="Strands grid, 6 by 6. Drag or tap neighbouring letters to trace a theme word. Arrow keys move around the grid; Enter or Space adds a letter."></div>
      <svg class="st-lines" data-lines viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"></svg>
    </div>
    <div class="st-side">
      <div class="st-slothead"><span class="t-label">Theme words</span><span class="t-label" data-left>6 left</span></div>
      <ul class="st-slots" data-slots aria-label="Theme words to find"></ul>
      <div class="st-bonusrow"><span class="t-label">Bonus words</span><span class="st-bonus__n" data-bonus>0</span></div>
      <ul class="st-bonuslist" data-bonuslist aria-label="Recent bonus words"></ul>
    </div>
  </div>
  <div class="st-foot">
    <div class="st-hint" data-hint data-state="charging">
      <span class="t-label">Hint</span>
      <span class="st-pips" data-pips role="meter" aria-label="Hint charge, three bonus words per hint" aria-valuemin="0" aria-valuemax="3" aria-valuenow="0"><i></i><i></i><i></i></span>
      <span class="st-hint__text" data-hint-text>Bonus words 0/3 · 3 more to charge a hint.</span>
    </div>
    <div class="st-actions">
      <button class="btn btn--secondary btn--sm" type="button" data-hint-btn disabled>Hint (3)</button>
      <button class="btn btn--secondary btn--sm" type="button" data-clear disabled>Clear</button>
    </div>
  </div>
  <p class="st-sr" data-status aria-live="polite"></p>
  <div class="st-overlay" data-overlay></div>
</div>`;
}
