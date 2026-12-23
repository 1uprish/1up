// View fragment for Maze Muncher. The maze is drawn on the canvas by assets/js/games/maze-muncher.js.
export default function view() {
  return `<div class="game g-maze-muncher" data-game="maze-muncher">
  <div class="hud mm-hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-mm-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-mm-best>0</span></div>
      <div class="stat"><span class="t-label">Lives</span><span class="stat__v t-num" data-mm-lives>3</span></div>
      <div class="stat"><span class="t-label">Level</span><span class="stat__v t-num" data-mm-level>1</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-mm-pause>Pause</button>
      <button class="btn btn--secondary btn--sm" type="button" data-mm-new>New game</button>
    </div>
  </div>
  <div class="mm-stage">
    <canvas class="mm-canvas" data-mm-canvas width="323" height="357" tabindex="0" role="img" aria-label="Maze Muncher maze. Guide the muncher round the corridors, eat every dot and power pellet, and avoid four ghosts."></canvas>
    <div class="mm-overlay" data-mm-overlay></div>
  </div>
  <p class="status mm-status" data-mm-status aria-live="polite"></p>
  <p class="mm-hint"><span class="t-label">Keys</span> Arrows / WASD or swipe · <kbd class="kbd">P</kbd> pause · <kbd class="kbd">N</kbd> new game</p>
</div>`;
}
