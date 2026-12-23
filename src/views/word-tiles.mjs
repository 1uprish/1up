export default function view() {
  return `<div class="game g-word-tiles" data-game="word-tiles">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Round</span><span class="stat__v t-num" data-wt-round>1/30</span></div>
      <div class="stat"><span class="t-label">Words</span><output class="stat__v t-num" data-wt-words aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-wt-best title="Most rounds cleared in one run">0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-undo disabled>Undo</button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New run</button>
    </div>
  </div>
  <div class="wt-clue">
    <span class="t-label wt-clue__lab">Clue</span>
    <p class="wt-clue__text" data-wt-clue>Loading the rack...</p>
  </div>
  <div class="wt-slots" data-wt-slots role="list" aria-label="Words the clue describes"></div>
  <div class="wt-build" data-wt-build>
    <span class="wt-build__word" data-wt-word aria-live="polite" aria-atomic="true">Your word</span>
  </div>
  <div class="wt-rack" data-wt-rack role="group" tabindex="-1" aria-label="Letter tiles. Tap a tile to add it to your word."></div>
  <div class="wt-keys">
    <button class="btn btn--ghost btn--sm wt-key" type="button" data-wt-shuffle>Shuffle</button>
    <button class="btn btn--ghost btn--sm wt-key" type="button" data-wt-back>Delete</button>
    <button class="btn btn--primary wt-key wt-key--go" type="button" data-wt-enter>Enter word</button>
    <button class="btn btn--ghost btn--sm wt-key" type="button" data-wt-hint>Hint</button>
  </div>
  <p class="status" data-status aria-live="polite"></p>
  <div class="wt-overlay" data-overlay></div>
</div>`;
}
