// View fragment: the HTML that goes inside `.game__panel` on /games/dominoes/.
export default function view() {
  return `<div class="game g-dom" data-game="dominoes">
  <div class="dom-bar">
    <div class="dom-seg" role="group" aria-label="Opponent">
      <button class="dom-seg__b" type="button" data-mode="cpu" aria-pressed="true">vs Computer</button>
      <button class="dom-seg__b" type="button" data-mode="pvp" aria-pressed="false">2 Players</button>
    </div>
    <span class="t-label dom-spec">Double-six · 28 tiles</span>
  </div>
  <div class="hud">
    <div class="hud__stats">
      <div class="stat dom-stat" data-own="1"><span class="t-label" data-lab-1>You</span><output class="stat__v t-num" data-w1>0</output></div>
      <div class="stat"><span class="t-label">Draws</span><output class="stat__v t-num" data-wd>0</output></div>
      <div class="stat dom-stat" data-own="2"><span class="t-label" data-lab-2>CPU</span><output class="stat__v t-num" data-w2>0</output></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-undo disabled><svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg><span>Undo</span></button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New round</button>
    </div>
  </div>
  <div class="dom-meta">
    <span class="dom-meta__grp"><span class="t-label" data-opp-label>Computer</span><span class="dom-backs" data-opp-backs aria-hidden="true"></span><span class="dom-count" data-opp-count>7 tiles</span></span>
    <span class="dom-meta__grp"><span class="t-label">Boneyard</span><span class="dom-backs" data-bone-backs aria-hidden="true"></span><span class="dom-count" data-bone-count>14</span></span>
  </div>
  <div class="dom-board">
    <div class="dom-chain" data-chain role="group" aria-label="Domino chain"></div>
  </div>
  <div class="dom-handwrap">
    <div class="dom-handlab"><span class="t-label" data-hand-label>Your hand</span><span class="t-label dom-ends" data-ends>Open ends 0 · 0</span></div>
    <div class="dom-hand" data-hand role="group" aria-label="Your tiles"></div>
  </div>
  <div class="dom-act">
    <p class="dom-status" data-status aria-live="polite">Your turn. Play a tile.</p>
    <div class="dom-btns" data-btns></div>
  </div>
  <div class="dom-overlay" data-overlay></div>
</div>`;
}
