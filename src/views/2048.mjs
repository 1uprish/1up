// View fragment: the HTML that goes inside `.game__panel` on /games/2048/.
export default function view() {
  return `<div class="g2048 game" data-game="2048">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-undo disabled><svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg><span>Undo</span></button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New game</button>
    </div>
  </div>
  <div class="b2048" data-board role="group" aria-label="2048 board. Use the arrow keys or W A S D to slide tiles, or swipe on a touchscreen." tabindex="0">
    <div class="b2048__grid" data-grid aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
    <div class="b2048__tiles" data-tiles aria-hidden="true"></div>
    <div class="b2048__overlay" data-overlay></div>
  </div>
  <p class="status" data-status aria-live="polite"></p>
  <p class="g2048__hint"><span class="t-label">Keys</span> Arrows / WASD to slide · <kbd class="kbd">U</kbd> undo · swipe on touch <span class="g2048__hint-note">Score and board saved in this browser.</span></p>
</div>`;
}
