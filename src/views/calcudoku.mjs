export default function view() {
  return `<div class="game g-calcudoku" data-game="calcudoku">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><label class="t-label" for="cd-level">Puzzle</label><select class="cd-sel" id="cd-level" data-level aria-label="Choose puzzle"></select></div>
      <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-cd-time aria-live="off">0:00</output></div>
      <div class="stat"><span class="t-label">Solved</span><span class="stat__v t-num" data-cd-solved>0/30</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-undo disabled aria-label="Undo">Undo</button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>Restart</button>
    </div>
  </div>
  <div class="cd-stage">
    <div class="cd-board" data-board role="grid" aria-label="Calcudoku grid"></div>
    <div class="cd-pad" data-pad role="group" aria-label="Number pad"></div>
    <div class="cd-overlay" data-overlay></div>
  </div>
  <p class="status" data-status aria-live="polite"></p>
  <p class="cd-hint">No repeats in rows or columns; every cage must hit its target.</p>
</div>`;
}
