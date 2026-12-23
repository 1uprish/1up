export default function view() {
  return `<div class="game g-wild-cards" data-game="wild-cards">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Wins</span><span class="stat__v t-num" data-wc-wins>0</span></div>
      <div class="stat"><span class="t-label">Your hand</span><span class="stat__v t-num" data-wc-hand>7</span></div>
      <div class="stat"><span class="t-label">Deck</span><span class="stat__v t-num" data-wc-deck>84</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-undo disabled>Undo</button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New game</button>
    </div>
  </div>
  <div class="wc-opps" data-wc-opps role="list" aria-label="Opponents"></div>
  <div class="wc-table">
    <button class="wc-pile" type="button" data-wc-pile aria-label="Draw pile">
      <span class="wc-back" aria-hidden="true"><span class="wc-back__mark">1UP</span></span>
      <span class="wc-pile__cap t-label">Draw <span class="t-num" data-wc-deckn>84</span></span>
    </button>
    <div class="wc-discard" data-wc-discard aria-label="Discard pile"></div>
    <div class="wc-info">
      <span class="wc-chip" data-wc-color>Colour: <b>◆ Red</b></span>
      <span class="wc-chip" data-wc-dir>Order: clockwise →</span>
      <label class="wc-botlab"><span class="t-label">Bots</span>
        <select class="wc-bots" data-wc-bots aria-label="Number of bots">
          <option value="2">2 bots</option>
          <option value="3">3 bots</option>
        </select>
      </label>
    </div>
  </div>
  <p class="wc-msg" data-wc-msg aria-live="polite">Loading the deck...</p>
  <div class="wc-hand" data-wc-handrail role="group" aria-label="Your hand. Playable cards are raised and outlined."></div>
  <div class="wc-actions" data-wc-actions>
    <button class="btn btn--primary wc-btn" type="button" data-wc-draw>Draw card</button>
    <button class="btn btn--secondary wc-btn" type="button" data-wc-pass hidden>Pass</button>
  </div>
  <div class="wc-pick" data-wc-pick hidden>
    <span class="t-label wc-pick__lab">Choose a colour for your Wild</span>
    <div class="wc-pick__row" data-wc-pickrow></div>
  </div>
  <p class="status" data-status aria-live="polite"></p>
  <div class="wc-overlay" data-overlay></div>
</div>`;
}
