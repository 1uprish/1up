export default function view() {
  return `<div class="game g-deck-delve" data-game="deck-delve">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Health</span><span class="stat__v t-num dd-hp" data-dd-hp aria-label="Health">60/60</span></div>
      <div class="stat"><span class="t-label">Block</span><span class="stat__v t-num dd-block" data-dd-block>0</span></div>
      <div class="stat"><span class="t-label">Energy</span><span class="stat__v t-num" data-dd-energy>3/3</span></div>
      <div class="stat"><span class="t-label">Encounter</span><span class="stat__v t-num" data-dd-enc>1/10</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-dd-new>New run</button>
    </div>
  </div>
  <div class="dd-stage">
    <div class="dd-arena">
      <div class="dd-foe">
        <div class="dd-foe__sigil" data-dd-glyph aria-hidden="true">r</div>
        <div class="dd-foe__body">
          <div class="dd-foe__row"><span class="dd-foe__name t-title" data-dd-name>Cellar rat</span><span class="dd-foe__act t-label" data-dd-act>Act I</span></div>
          <div class="dd-bar" role="img" aria-label="Enemy health"><span class="dd-bar__fill" data-dd-hpbar></span></div>
          <div class="dd-foe__row dd-foe__row--meta">
            <span class="t-num" data-dd-foehp>16/16</span>
            <span class="dd-guard t-label" data-dd-guard hidden>Guard 0</span>
            <span class="dd-poison t-label" data-dd-poison hidden>Poison 0</span>
            <span class="dd-intent" data-dd-intent>Attack 5</span>
          </div>
        </div>
      </div>
      <div class="dd-strip">
        <span class="dd-piles t-small">Draw <b class="t-num" data-dd-draw>5</b> · Discard <b class="t-num" data-dd-disc>0</b></span>
        <button class="btn btn--primary btn--sm dd-end" type="button" data-dd-end>End turn</button>
      </div>
      <p class="dd-prompt t-label" data-dd-prompt>Your turn · choose a card</p>
      <div class="dd-hand" data-dd-hand role="group" aria-label="Cards in hand"></div>
    </div>
  </div>
  <p class="dd-hint t-small">Best <span class="t-num" data-dd-best>0/10</span> · Seed <span class="t-num" data-dd-seed>000000</span> · Number keys play cards, E ends the turn</p>
  <p class="sr-only" data-dd-status aria-live="polite"></p>
  <div class="dd-overlay" data-dd-overlay></div>
</div>`;
}
