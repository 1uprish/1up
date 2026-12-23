export default function view() {
  return `<div class="game g-tangram" data-game="tangram">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><label class="t-label" for="tg-level">Puzzle</label><select class="tg-sel" id="tg-level" data-level aria-label="Choose silhouette"></select></div>
      <div class="stat"><span class="t-label">Placed</span><output class="stat__v t-num" data-tg-placed aria-live="off">0/7</output></div>
      <div class="stat"><span class="t-label">Solved</span><span class="stat__v t-num" data-tg-solved>0/12</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-new>Restart</button>
    </div>
  </div>
  <div class="tg-stage">
    <svg class="tg-board" data-board viewBox="0 0 100 100" role="group" aria-label="Tangram board">
      <g class="tg-sil" data-sil aria-hidden="true"></g>
      <g class="tg-pieces" data-pieces></g>
    </svg>
    <div class="tg-tools" role="group" aria-label="Piece tools">
      <button class="btn btn--secondary btn--sm" type="button" data-rotate aria-label="Rotate selected piece 45 degrees">Rotate</button>
      <button class="btn btn--secondary btn--sm" type="button" data-flip aria-label="Flip selected piece">Flip</button>
      <button class="btn btn--ghost btn--sm" type="button" data-hint aria-label="Place the next piece as a hint">Hint</button>
    </div>
    <div class="tg-overlay" data-overlay></div>
  </div>
  <p class="status" data-status aria-live="polite"></p>
</div>`;
}
