export default function view() {
  return `<div class="game g-traffic-jam" data-game="traffic-jam">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><label class="t-label" for="tj-level">Level</label><select class="tj-sel" id="tj-level" data-level aria-label="Choose level"></select></div>
      <div class="stat"><span class="t-label">Moves</span><output class="stat__v t-num" data-tj-moves aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Solved</span><span class="stat__v t-num" data-tj-solved>0/30</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-undo disabled aria-label="Undo move">Undo</button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>Restart</button>
    </div>
  </div>
  <div class="tj-stage">
    <div class="tj-board" data-board role="grid" aria-label="Traffic Jam car park, 6 by 6 squares. The red car exits on the right of the middle row.">
      <div class="tj-cells" data-cells></div>
      <div class="tj-lane" aria-hidden="true"></div>
      <div class="tj-cars" data-cars aria-hidden="true"></div>
      <svg class="tj-exit" viewBox="0 0 12 24" aria-hidden="true"><path d="M3 3l8 9-8 9" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
    </div>
    <p class="tj-hint">Drag a car along its lane, or tap it and use the arrow keys. Free the red car through the exit on the right.</p>
    <div class="tj-overlay" data-overlay></div>
  </div>
  <p class="status" data-status aria-live="polite"></p>
</div>`;
}
