export default function view() {
  return `<div class="game g-loop-logic" data-game="loop-logic">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><label class="t-label" for="ll-level">Puzzle</label><select class="ll-sel" id="ll-level" data-level aria-label="Choose puzzle"></select></div>
      <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-ll-time aria-live="off">0:00</output></div>
      <div class="stat"><span class="t-label">Solved</span><span class="stat__v t-num" data-ll-solved>0/20</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-undo disabled aria-label="Undo">Undo</button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>Restart</button>
    </div>
  </div>
  <div class="ll-stage">
    <div class="ll-board" data-board role="group" aria-label="Loop Logic board"></div>
    <p class="ll-hint">Click an edge to draw a line, again for a ×, again to clear it. Each clue counts the lines around its square.</p>
    <div class="ll-overlay" data-overlay></div>
  </div>
  <p class="status" data-status aria-live="polite"></p>
</div>`;
}
