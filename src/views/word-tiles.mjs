export default function view() {
  return `<div class="game g-word-tiles" data-game="word-tiles">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Round</span><span class="stat__v t-num" data-wt-round>1/30</span></div>
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-wt-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-wt-best title="Best score for this difficulty">–</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-undo disabled>Undo</button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New run</button>
    </div>
  </div>
  <div class="timed-bar wt-runbar">
    <div class="timed-modes" data-wt-modes role="group" aria-label="Difficulty">
      <button class="timed-mode is-on" type="button" data-wt-mode="easy" aria-pressed="true" aria-label="Easy, 90 seconds per round">Easy 90s</button>
      <button class="timed-mode" type="button" data-wt-mode="medium" aria-pressed="false" aria-label="Medium, 60 seconds per round">Medium 60s</button>
      <button class="timed-mode" type="button" data-wt-mode="hard" aria-pressed="false" aria-label="Hard, 30 seconds per round">Hard 30s</button>
    </div>
    <div class="timed-clock" data-wt-clock role="timer" aria-label="Round time left">
      <span class="timed-clock__num" data-wt-time>1:30</span>
      <span class="timed-track" aria-hidden="true"><i data-wt-timefill></i></span>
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
    <button class="btn btn--ghost btn--sm wt-key" type="button" data-wt-hint aria-label="Hint, 3 left for this run">Hint (3)</button>
  </div>
  <p class="status" data-status aria-live="polite"></p>
  <div class="wt-overlay" data-overlay></div>
</div>`;
}
