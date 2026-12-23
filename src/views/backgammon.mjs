// View fragment: the HTML that goes inside `.game__panel` on /games/backgammon/.
// The 24 points, bar zones, trays and checkers are built by assets/js/games/backgammon.js.
const DIE = '<i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>';

export default function view() {
  return `<div class="game g-bg" data-game="backgammon" data-phase="play" data-turn="p">
  <div class="hud bg-hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Won</span><output class="stat__v t-num" data-w>0</output></div>
      <div class="stat"><span class="t-label">Lost</span><output class="stat__v t-num" data-l>0</output></div>
    </div>
    <div class="hud__act bg-hud__act">
      <div class="bg-seg" role="group" aria-label="Computer skill">
        <button class="bg-seg__b" type="button" data-level="easy" aria-pressed="false">Easy</button>
        <button class="bg-seg__b" type="button" data-level="medium" aria-pressed="true">Medium</button>
        <button class="bg-seg__b" type="button" data-level="hard" aria-pressed="false">Hard</button>
      </div>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New game</button>
    </div>
  </div>
  <div class="bg-stage">
    <div class="bg-board" data-board role="group" aria-label="Backgammon board: points 1 to 24, bar in the middle, off trays on the right."></div>
    <div class="bg-overlay" data-overlay></div>
  </div>
  <div class="bg-ctrl">
    <button class="btn btn--primary btn--sm bg-roll" type="button" data-roll>Roll dice</button>
    <button class="btn btn--ghost btn--sm" type="button" data-undo disabled>Undo</button>
    <div class="bg-dice" data-dice role="img" aria-label="Dice not rolled">
      <span class="bg-die" data-die="0" data-v="0" aria-hidden="true">${DIE}</span>
      <span class="bg-die" data-die="1" data-v="0" aria-hidden="true">${DIE}</span>
      <span class="bg-dbl" data-dbl hidden>Doubles</span>
    </div>
    <p class="bg-status" data-status role="status" aria-live="polite"></p>
  </div>
</div>`;
}
