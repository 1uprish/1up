export default function view() {
  return `<div class="game g-mastermind" data-game="mastermind">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Guesses left</span><output class="stat__v t-num" data-ms-left aria-live="off">10</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-ms-best>–</span></div>
      <div class="stat"><span class="t-label">Wins</span><span class="stat__v t-num" data-ms-wins>0</span></div>
    </div>
    <div class="hud__act"><button class="btn btn--secondary btn--sm" type="button" data-ms-new>New game</button></div>
  </div>
  <div class="ms-stage">
    <div class="ms-board">
      <div class="ms-history" data-ms-history aria-label="Guess history"></div>
      <div class="ms-current" data-ms-current aria-label="Current guess"></div>
    </div>
    <div class="ms-palette" data-ms-palette role="group" aria-label="Colour palette"></div>
    <div class="ms-actions">
      <button class="btn btn--ghost btn--sm" type="button" data-ms-del>Delete</button>
      <button class="btn btn--ghost btn--sm" type="button" data-ms-clear>Clear</button>
      <button class="btn btn--primary btn--sm" type="button" data-ms-guess>Guess</button>
    </div>
    <div class="ms-overlay" data-ms-overlay></div>
  </div>
  <p class="status" data-ms-status aria-live="polite"></p>
  <p class="ms-hint"><span class="t-label">Score</span> ● exact (right colour, right place) · ○ misplaced (right colour, wrong place) · 10 guesses</p>
</div>`;
}
