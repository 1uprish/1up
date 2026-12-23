// View fragment: the HTML that goes inside `.game__panel` on /games/chinese-checkers/.
// The star, 121 holes, hit circles and pegs are built by the game script inside the SVG.
export default function view() {
  return `<div class="game g-chinese-checkers" data-game="chinese-checkers">
  <div class="cc-setup">
    <div class="cc-seg" role="group" aria-label="Number of players">
      <button class="cc-seg__b cc-seg__b--n" type="button" data-cc-mode="2" aria-pressed="true" aria-label="2 players">2</button>
      <button class="cc-seg__b cc-seg__b--n" type="button" data-cc-mode="3" aria-pressed="false" aria-label="3 players">3</button>
      <button class="cc-seg__b cc-seg__b--n" type="button" data-cc-mode="6" aria-pressed="false" aria-label="6 players">6</button>
    </div>
    <div class="cc-seg" role="group" aria-label="Who plays the extra seats">
      <button class="cc-seg__b" type="button" data-cc-bots="1" aria-pressed="true">Bots</button>
      <button class="cc-seg__b" type="button" data-cc-bots="0" aria-pressed="false">Pass &amp; play</button>
    </div>
  </div>
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Turn</span><span class="stat__v t-num cc-turn" data-cc-turn>You</span></div>
      <div class="stat"><span class="t-label">Home</span><output class="stat__v t-num" data-cc-home aria-live="off">0/10</output></div>
      <div class="stat"><span class="t-label">Wins</span><span class="stat__v t-num" data-cc-wins>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-cc-new>New game</button>
    </div>
  </div>
  <div class="cc-boardwrap">
    <svg class="cc-board" data-cc-board viewBox="-7.75 -6.65 15.5 13.3" tabindex="0" role="application" aria-label="Chinese checkers star board with 121 holes. Arrow keys move the cursor, Enter selects a peg or moves to a highlighted hole, Escape clears the selection."></svg>
  </div>
  <p class="cc-msg" data-cc-msg aria-live="polite">Your move. Tap one of your pegs, then a highlighted hole.</p>
  <div class="cc-overlay" data-cc-overlay></div>
</div>`;
}
