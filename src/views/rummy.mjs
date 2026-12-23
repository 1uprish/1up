export default function view() {
  return `<div class="game g-rummy" data-game="rummy">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">You</span><output class="stat__v t-num" data-rm-you aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">AI</span><span class="stat__v t-num" data-rm-ai>0</span></div>
      <div class="stat"><span class="t-label">Deadwood</span><span class="stat__v t-num" data-rm-dw>0</span></div>
      <div class="stat"><span class="t-label">Hand</span><span class="stat__v t-num" data-rm-hand>1</span></div>
    </div>
    <div class="hud__act"><button class="btn btn--secondary btn--sm" type="button" data-rm-new>New game</button></div>
  </div>
  <div class="rm-table">
    <div class="rm-row rm-row--ai"><span class="t-label">AI</span><div class="rm-hand" data-rm-aihand></div><span class="t-small" data-rm-aidw></span></div>
    <div class="rm-row rm-row--pile"><span class="t-label">Discard</span><div class="rm-pile" data-rm-pile></div><span class="t-small" data-rm-deckn></span></div>
    <div class="rm-row rm-row--you"><span class="t-label">You</span><div class="rm-hand" data-rm-youhand role="group" aria-label="Your hand"></div></div>
  </div>
  <div class="rm-actions">
    <button class="btn btn--secondary btn--sm" type="button" data-rm-draw>Draw deck</button>
    <button class="btn btn--secondary btn--sm" type="button" data-rm-take>Take discard</button>
    <button class="btn btn--primary btn--sm" type="button" data-rm-discard>Discard</button>
    <button class="btn btn--primary btn--sm" type="button" data-rm-knock>Knock</button>
    <button class="btn btn--secondary btn--sm" type="button" data-rm-next hidden>Next hand</button>
  </div>
  <p class="rm-status" data-rm-status aria-live="polite"></p>
  <p class="rm-hint"><span class="t-label">Tip</span> Select a card, then Discard or Knock. Knock is enabled when deadwood is 10 or less.</p>
  <div class="rm-overlay" data-rm-overlay></div>
</div>`;
}
