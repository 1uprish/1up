// View fragment: the HTML that goes inside `.game__panel` on /games/othello/.
export default function view() {
  const files = 'abcdefgh';
  const dots = { 18: 'tl', 21: 'tr', 42: 'bl', 45: 'br' };
  const cells = Array.from({ length: 64 }, (_, i) => {
    const sq = files[i % 8] + (Math.floor(i / 8) + 1);
    const dot = dots[i] ? ` data-dot="${dots[i]}"` : '';
    return `<button class="ot-cell" type="button" data-i="${i}" data-sq="${sq}"${dot} tabindex="${i === 0 ? 0 : -1}" aria-label="${sq}, empty"></button>`;
  }).join('');

  return `<div class="game g-ot" data-game="othello">
  <div class="ot-bar">
    <div class="ot-seg" role="group" aria-label="Opponent">
      <button class="ot-seg__b" type="button" data-mode="cpu" aria-pressed="true">vs Computer</button>
      <button class="ot-seg__b" type="button" data-mode="pvp" aria-pressed="false">2 Players</button>
    </div>
    <div class="ot-seg" role="group" aria-label="Computer strength" data-levels>
      <button class="ot-seg__b" type="button" data-level="easy" aria-pressed="false">Easy</button>
      <button class="ot-seg__b" type="button" data-level="medium" aria-pressed="true">Medium</button>
      <button class="ot-seg__b" type="button" data-level="hard" aria-pressed="false">Hard</button>
    </div>
  </div>
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Black</span><output class="stat__v t-num" data-cb>2</output></div>
      <div class="stat"><span class="t-label">White</span><output class="stat__v t-num" data-cw>2</output></div>
      <div class="stat"><span class="t-label">Record</span><output class="stat__v t-num ot-rec" data-rec>0–0–0</output></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-hints aria-pressed="true">Hints</button>
      <button class="btn btn--ghost btn--sm" type="button" data-reset>Reset record</button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New round</button>
    </div>
  </div>
  <div class="ot-stage">
    <div class="ot-board" data-board role="group" aria-label="Othello board, eight by eight. Black moves first." data-turn="1">${cells}</div>
  </div>
  <div class="ot-foot">
    <p class="ot-status" data-status aria-live="polite">Your turn. Place a black disc.</p>
    <p class="ot-keys"><span class="t-label">Keys</span> arrows move · <kbd class="kbd">Enter</kbd> places · <kbd class="kbd">H</kbd> hints</p>
  </div>
  <div class="ot-overlay" data-overlay></div>
</div>`;
}
