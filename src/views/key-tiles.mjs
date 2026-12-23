// View fragment for Key Tiles. Melody chips, falling tiles and info plates are built by assets/js/games/key-tiles.js.
export default function view() {
  return `<div class="game g-key-tiles" data-game="key-tiles">
  <div class="hud kt-hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-kt-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Combo</span><output class="stat__v t-num" data-kt-combo aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Lives</span><output class="stat__v t-num" data-kt-lives aria-live="off">3</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-kt-best>0</span></div>
    </div>
    <div class="hud__act"><button class="btn btn--primary btn--sm" type="button" data-kt-toggle>Start</button></div>
  </div>
  <div class="kt-songs">
    <div class="kt-songs__list" data-kt-songs role="group" aria-label="Choose a melody"></div>
    <button class="btn btn--ghost btn--sm kt-restart" type="button" data-kt-restart disabled>Restart</button>
  </div>
  <div class="kt-wrap">
    <div class="kt-board" data-kt-board>
      <div class="kt-zone" aria-hidden="true"></div>
      <div class="kt-tiles" data-kt-tiles aria-hidden="true"></div>
      <div class="kt-pops" data-kt-pops aria-hidden="true"><span class="kt-pop" data-kt-pop="0"></span><span class="kt-pop" data-kt-pop="1"></span><span class="kt-pop" data-kt-pop="2"></span><span class="kt-pop" data-kt-pop="3"></span></div>
      <div class="kt-lanes" role="group" aria-label="Melody lanes. Tap a lane as its tile reaches the hit line.">
        <button class="kt-lane kt-lane--0" type="button" data-kt-lane="0" aria-label="Lane 1, key D, circle"><span class="kt-lane__cap" aria-hidden="true"><b>D</b><i>●</i></span></button>
        <button class="kt-lane kt-lane--1" type="button" data-kt-lane="1" aria-label="Lane 2, key F, diamond"><span class="kt-lane__cap" aria-hidden="true"><b>F</b><i>◆</i></span></button>
        <button class="kt-lane kt-lane--2" type="button" data-kt-lane="2" aria-label="Lane 3, key J, triangle"><span class="kt-lane__cap" aria-hidden="true"><b>J</b><i>▲</i></span></button>
        <button class="kt-lane kt-lane--3" type="button" data-kt-lane="3" aria-label="Lane 4, key K, square"><span class="kt-lane__cap" aria-hidden="true"><b>K</b><i>■</i></span></button>
      </div>
      <div class="kt-info" data-kt-info aria-hidden="true" hidden></div>
    </div>
    <div class="kt-overlay" data-kt-overlay></div>
  </div>
  <p class="status kt-status" data-kt-status aria-live="polite"></p>
  <p class="kt-hint"><span class="t-label">Keys</span> <kbd class="kbd">D</kbd> <kbd class="kbd">F</kbd> <kbd class="kbd">J</kbd> <kbd class="kbd">K</kbd> hit · <kbd class="kbd">Space</kbd> pause · <kbd class="kbd">R</kbd> restart</p>
</div>`;
}
