// View fragment: the HTML that goes inside `.game__panel` on /games/word-search/.
export default function view() {
  return `<div class="wsr game" data-game="word-search">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Found</span><output class="stat__v t-num" data-found aria-live="off">0/12</output></div>
      <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-time aria-live="off">0:00</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>–</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-new>New puzzle</button>
    </div>
  </div>
  <div class="wsr-themes" data-themes role="group" aria-label="Word theme"></div>
  <div class="wsr-body">
    <div class="wsr-scroll">
      <div class="wsr-board" data-board>
        <div class="wsr-grid" data-grid role="grid" aria-label="Word search grid, 12 by 12. Words run in all eight directions, including backwards. Drag or tap from the first letter to the last."></div>
        <svg class="wsr-lines" data-lines aria-hidden="true" focusable="false"></svg>
      </div>
    </div>
    <div class="wsr-side">
      <div class="wsr-listhead"><span class="t-label">Words</span><span class="t-label" data-left>12 left</span></div>
      <ul class="wsr-words" data-words aria-label="Words to find"></ul>
      <p class="wsr-note" data-note aria-hidden="true">Drag or tap first to last letter. Words read in all 8 directions, backwards too.</p>
    </div>
  </div>
  <p class="wsr-sr" data-status aria-live="polite"></p>
  <div class="wsr-overlay" data-overlay></div>
</div>`;
}
