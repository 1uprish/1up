// View fragment: the HTML that goes inside `.game__panel` on /games/slide-15/.
export default function view() {
  return `<div class="game g-slide-15" data-game="slide-15">
  <div class="s15-modes" data-modes role="group" aria-label="Board size">
    <button class="s15-mode" type="button" data-size="3" aria-pressed="false">3×3 <span class="s15-mode__n">8 tiles</span></button>
    <button class="s15-mode" type="button" data-size="4" aria-pressed="true">4×4 <span class="s15-mode__n">15 tiles</span></button>
  </div>
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Moves</span><output class="stat__v t-num" data-moves aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Time</span><span class="stat__v t-num" data-time>0:00</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>–</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-shuffle><svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h3.5L17 17h4"/><path d="M3 17h3.5L17 7h4"/><path d="m18 4 3 3-3 3"/><path d="m18 14 3 3-3 3"/></svg><span>Shuffle</span></button>
    </div>
  </div>
  <div class="s15-board" data-board role="group" tabindex="0" aria-label="15-Puzzle board. Use the arrow keys to move the gap, or click a tile beside the gap.">
    <div class="s15-slots" data-slots aria-hidden="true"></div>
    <div class="s15-tiles" data-tiles aria-hidden="true"></div>
    <div class="s15-overlay" data-overlay></div>
  </div>
  <p class="s15-sr" data-status aria-live="polite"></p>
  <p class="s15-hint"><span class="t-label">Keys</span> Arrows move the gap · <kbd class="kbd">R</kbd> shuffle<span class="s15-hint__more"> · or click a tile beside the gap</span></p>
</div>`;
}
