export default function view() {
  return `<div class="game g-holdem" data-game="texas-holdem">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Your chips</span><output class="stat__v t-num" data-th-chips aria-live="off">1000</output></div>
      <div class="stat"><span class="t-label">AI chips</span><span class="stat__v t-num" data-th-ai>1000</span></div>
      <div class="stat"><span class="t-label">Pot</span><span class="stat__v t-num" data-th-pot>0</span></div>
      <div class="stat"><span class="t-label">Hand</span><span class="stat__v t-num" data-th-hand>1</span></div>
    </div>
    <div class="hud__act"><button class="btn btn--secondary btn--sm" type="button" data-th-new>New match</button></div>
  </div>
  <div class="th-table">
    <div class="th-seat th-seat--ai"><span class="t-label">AI</span><div class="th-hand" data-th-aihand></div><span class="th-bet t-small" data-th-aibet></span></div>
    <div class="th-boardwrap"><div class="th-board" data-th-board aria-label="Community cards"></div><span class="th-pot t-small" data-th-potlabel>Pot 0</span></div>
    <div class="th-seat th-seat--you"><span class="t-label">You</span><div class="th-hand" data-th-youhand></div><span class="th-bet t-small" data-th-youbet></span></div>
  </div>
  <p class="th-status" data-th-status aria-live="polite"></p>
  <div class="th-actions">
    <button class="btn btn--ghost btn--sm" type="button" data-th-fold>Fold</button>
    <button class="btn btn--secondary btn--sm" type="button" data-th-call>Check</button>
    <button class="btn btn--primary btn--sm" type="button" data-th-raise>Raise</button>
    <button class="btn btn--primary btn--sm" type="button" data-th-next hidden>Next hand</button>
  </div>
  <p class="th-hint"><span class="t-label">Tip</span> Best five cards from your two plus the board wins. <kbd class="kbd">F</kbd> fold · <kbd class="kbd">C</kbd> check/call · <kbd class="kbd">R</kbd> raise</p>
  <div class="th-overlay" data-th-overlay></div>
</div>`;
}
