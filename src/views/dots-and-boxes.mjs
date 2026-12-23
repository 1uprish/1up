// View fragment: the HTML that goes inside `.game__panel` on /games/dots-and-boxes/.
export default function view() {
  return `<div class="game g-dab" data-game="dots-and-boxes">
  <div class="dab-bar">
    <div class="dab-seg" role="group" aria-label="Opponent">
      <button class="dab-seg__b" type="button" data-mode="cpu" aria-pressed="true">vs Computer</button>
      <button class="dab-seg__b" type="button" data-mode="pvp" aria-pressed="false">2 Players</button>
    </div>
    <div class="dab-seg" role="group" aria-label="Computer strength" data-levels>
      <button class="dab-seg__b" type="button" data-level="easy" aria-pressed="false">Easy</button>
      <button class="dab-seg__b" type="button" data-level="medium" aria-pressed="true">Medium</button>
      <button class="dab-seg__b" type="button" data-level="hard" aria-pressed="false">Hard</button>
    </div>
  </div>
  <div class="hud">
    <div class="hud__stats">
      <div class="stat dab-stat" data-own="1"><span class="t-label" data-lab-x>You (X)</span><output class="stat__v t-num" data-x>0</output></div>
      <div class="stat dab-stat" data-own="2"><span class="t-label" data-lab-o>CPU (O)</span><output class="stat__v t-num" data-o>0</output></div>
      <div class="stat"><span class="t-label">Left</span><output class="stat__v t-num" data-left>25</output></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-undo disabled><svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg><span>Undo</span></button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New game</button>
    </div>
  </div>
  <div class="dab-board" data-board>
    <div class="dab-grid" data-grid role="group" aria-label="Dots and boxes grid. Use the arrow keys to move between lines and Enter to draw one."></div>
    <div class="dab-overlay" data-overlay></div>
  </div>
  <div class="dab-foot">
    <p class="dab-status" data-status aria-live="polite">Your turn. Draw a line.</p>
    <div class="dab-sizes" role="group" aria-label="Grid size, measured in boxes">
      <span class="t-label dab-sizes__h">Grid</span>
      <div class="dab-sz">
        <button class="dab-sz__b" type="button" data-size="3" aria-pressed="false">3×3</button>
        <button class="dab-sz__b" type="button" data-size="4" aria-pressed="false">4×4</button>
        <button class="dab-sz__b" type="button" data-size="5" aria-pressed="true">5×5</button>
        <button class="dab-sz__b" type="button" data-size="7" aria-pressed="false">7×7</button>
      </div>
    </div>
  </div>
</div>`;
}
