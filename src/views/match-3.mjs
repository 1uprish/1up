export default function view() {
  return `<div class="game g-match3" data-game="match-3">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-m3-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-m3-best>0</span></div>
      <div class="stat"><span class="t-label">Moves</span><span class="stat__v t-num" data-m3-moves>30</span></div>
    </div>
    <div class="hud__act"><button class="btn btn--secondary btn--sm" type="button" data-m3-new>New game</button></div>
  </div>
  <div class="m3-wrap"><div class="m3-board" data-m3-board role="grid" aria-label="Match-3 board, 8 by 8"></div><div class="m3-overlay" data-m3-overlay></div></div>
  <p class="status" data-m3-status aria-live="polite"></p>
  <p class="m3-hint"><span class="t-label">How</span> Tap two neighbouring gems to swap · arrows + <kbd class="kbd">Space</kbd> also work</p>
</div>`;
}
