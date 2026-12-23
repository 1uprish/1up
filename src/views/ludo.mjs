// View fragment: the HTML that goes inside `.game__panel` on /games/ludo/.
// The SVG board, tokens, destination markers and players strip are built by assets/js/games/ludo.js.
const PIPS = '<i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>';

export default function view() {
  return `<div class="game g-ld" data-game="ludo" data-phase="roll" data-turn="0">
  <div class="hud ld-hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Won</span><output class="stat__v t-num" data-w>0</output></div>
      <div class="stat"><span class="t-label">Played</span><output class="stat__v t-num" data-played>0</output></div>
    </div>
    <div class="hud__act ld-hud__act">
      <div class="ld-seg" role="group" aria-label="Number of players. You play Red; other colours are computer.">
        <button class="ld-seg__b" type="button" data-mode="2" aria-pressed="true" aria-label="2 players: Red against Yellow">2</button>
        <button class="ld-seg__b" type="button" data-mode="3" aria-pressed="false" aria-label="3 players: Red, Green and Yellow">3</button>
        <button class="ld-seg__b" type="button" data-mode="4" aria-pressed="false" aria-label="4 players: Red, Green, Yellow and Blue">4</button>
      </div>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New game</button>
    </div>
  </div>
  <ul class="ld-players" data-players aria-label="Players"></ul>
  <div class="ld-stage">
    <div class="ld-board" data-board role="group" aria-label="Ludo board. Roll the die, then choose a highlighted token or destination."></div>
    <div class="ld-overlay" data-overlay></div>
  </div>
  <div class="ld-ctrl">
    <button class="btn btn--primary btn--sm ld-roll" type="button" data-roll>Roll dice</button>
    <span class="ld-die" data-die data-v="0" role="img" aria-label="Die not rolled">${PIPS}</span>
    <p class="ld-status" data-status role="status" aria-live="polite"></p>
  </div>
  <p class="ld-keys"><span class="t-label">Keys</span> <kbd class="kbd">R</kbd> rolls · <kbd class="kbd">Tab</kbd> and <kbd class="kbd">Enter</kbd> move a highlighted token · game saved in this browser</p>
</div>`;
}
