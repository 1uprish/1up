// View fragment: the HTML that goes inside `.game__panel` on /games/nonogram/.
export default function view() {
  return `<div class="game g-nonogram" data-game="nonogram" data-size="5" data-mode="fill">
  <div class="ng-top">
    <div class="ng-pick">
      <button class="ng-nav" type="button" data-prev aria-label="Previous puzzle"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button>
      <button class="ng-name" type="button" data-picker aria-haspopup="true" aria-expanded="false" aria-controls="ng-list">
        <span class="ng-name__t" data-title>Loading</span>
        <span class="ng-name__s t-num" data-size-label>5×5</span>
        <svg class="ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
      </button>
      <button class="ng-nav" type="button" data-next aria-label="Next puzzle"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>
      <div class="ng-menu" id="ng-list" data-menu aria-label="Choose a puzzle" hidden></div>
    </div>
    <div class="ng-acts">
      <button class="btn btn--ghost btn--sm" type="button" data-undo disabled aria-label="Undo last stroke" title="Undo last stroke"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg><span>Undo</span></button>
      <button class="btn btn--ghost btn--sm" type="button" data-reset disabled aria-label="Reset puzzle" title="Reset puzzle"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 2.8-6.5L3 8"/><path d="M3 3v5h5"/></svg><span>Reset</span></button>
    </div>
  </div>
  <div class="ng-bar">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-time aria-live="off">0:00</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>–</span></div>
    </div>
    <div class="ng-modes" role="group" aria-label="Paint tool">
      <button class="ng-mode" type="button" data-mode-btn="fill" aria-pressed="true"><svg class="ico" width="13" height="13" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2" width="12" height="12" rx="2" fill="currentColor"/></svg>Fill</button>
      <button class="ng-mode" type="button" data-mode-btn="mark" aria-pressed="false"><svg class="ico" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m3.5 3.5 9 9m0-9-9 9"/></svg>Mark</button>
    </div>
  </div>
  <div class="ng-play" data-play>
    <div class="ng-wrap" data-wrap>
      <div class="ng-board" data-board>
        <div class="ng-corner" aria-hidden="true"></div>
        <div class="ng-cols" data-cols aria-hidden="true"></div>
        <div class="ng-rows" data-rows aria-hidden="true"></div>
        <div class="ng-grid" data-grid role="group" tabindex="0" aria-label="Nonogram grid"></div>
      </div>
    </div>
    <div class="ng-overlay" data-overlay></div>
  </div>
  <div class="ng-fail" data-fail hidden><p>The puzzle bank could not be loaded.</p><button class="btn btn--secondary btn--sm" type="button" data-retry>Try again</button></div>
  <p class="ng-hint"><span class="ng-hint__mouse"><span class="t-label">Mouse</span> Left-click or drag to fill · right-click to mark X · hold still to switch tool</span><span class="ng-hint__touch"><span class="t-label">Touch</span> Tap or drag to paint · long-press for the other tool · Fill / Mark above</span></p>
  <p class="ng-sr" data-status aria-live="polite"></p>
</div>`;
}
