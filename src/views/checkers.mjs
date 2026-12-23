// View fragment: the HTML that goes inside `.game__panel` on /games/checkers/.
function squares() {
  const files = 'abcdefgh';
  let out = '';
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        const name = files[c] + (8 - r);
        out += `<button class="chk-sq" type="button" data-sq="${r * 8 + c}" tabindex="-1" aria-label="${name}: empty"></button>`;
      } else {
        out += '<span class="chk-sq chk-sq--lt" aria-hidden="true"></span>';
      }
    }
  }
  return out;
}

export default function view() {
  return `<div class="game g-chk" data-game="checkers">
  <div class="chk-bar">
    <div class="chk-seg" role="group" aria-label="Opponent">
      <button class="chk-seg__b" type="button" data-mode="cpu" aria-pressed="true">vs Computer</button>
      <button class="chk-seg__b" type="button" data-mode="pvp" aria-pressed="false">2 Players</button>
    </div>
    <div class="chk-seg" role="group" aria-label="Computer strength" data-levels>
      <button class="chk-seg__b" type="button" data-level="easy" aria-pressed="false">Easy</button>
      <button class="chk-seg__b" type="button" data-level="medium" aria-pressed="true">Medium</button>
      <button class="chk-seg__b" type="button" data-level="hard" aria-pressed="false">Hard</button>
    </div>
  </div>
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label" data-lab-w>Wins</span><output class="stat__v t-num" data-w>0</output></div>
      <div class="stat"><span class="t-label">Draws</span><output class="stat__v t-num" data-d>0</output></div>
      <div class="stat"><span class="t-label" data-lab-l>Losses</span><output class="stat__v t-num" data-l>0</output></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-undo disabled><svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg><span>Undo</span></button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>New game</button>
    </div>
  </div>
  <div class="chk-board" data-board>
    <div class="chk-grid" data-grid role="group" aria-label="Checkers board. Only dark squares are playable. Red is at the bottom and moves up. Use the arrow keys to move between dark squares and Enter to select or move.">${squares()}</div>
  </div>
  <div class="chk-foot">
    <p class="chk-status" data-status aria-live="polite">Your turn. Move a red piece.</p>
    <p class="chk-keys"><span class="t-label">Keys</span> <kbd class="kbd">←</kbd><kbd class="kbd">↑</kbd><kbd class="kbd">→</kbd><kbd class="kbd">↓</kbd> move · <kbd class="kbd">Enter</kbd> select · <kbd class="kbd">U</kbd> undo</p>
  </div>
  <div class="chk-overlay" data-overlay></div>
</div>`;
}
