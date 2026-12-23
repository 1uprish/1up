// View fragment: the HTML that goes inside `.game__panel` on /games/word-connect/.
export default function view() {
  return `<div class="gwc game" data-game="word-connect">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Level</span><span class="stat__v t-num" data-level>1</span></div>
      <div class="stat"><span class="t-label">Words</span><span class="stat__v t-num" data-found>0/0</span></div>
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm gwc-tool" type="button" data-hint aria-label="Hint, reveals one letter"><svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1.1 1.3 1.1 2.2h5c0-.9.5-1.7 1.1-2.2A6 6 0 0 0 12 3Z"/></svg><span class="gwc-tool__t">Hint</span><span class="gwc-tool__n" data-hints>3</span></button>
      <button class="btn btn--secondary btn--sm gwc-tool" type="button" data-restart aria-label="Restart level"><svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg><span class="gwc-tool__t">Restart</span></button>
    </div>
  </div>
  <div class="gwc-stage" data-stage>
    <div class="gwc-boardwrap" data-board-wrap>
      <div class="gwc-board" data-board role="img" aria-label="Crossword grid"></div>
    </div>
    <div class="gwc-guessrow">
      <button class="gwc-del" type="button" data-del aria-label="Delete last letter"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6H9.5L4 12l5.5 6H20Z"/><path d="m12 10 4 4"/><path d="m16 10-4 4"/></svg></button>
      <div class="gwc-guess" data-guess aria-label="Current word" role="img"></div>
      <button class="btn btn--primary gwc-submit" type="button" data-submit aria-label="Submit word">Enter</button>
    </div>
    <div class="gwc-wheel" data-wheel role="group" aria-label="Letter wheel"></div>
    <p class="gwc-msg" data-msg aria-hidden="true"></p>
  </div>
  <div class="gwc-overlay" data-overlay></div>
  <p class="gwc-sr" data-status aria-live="polite"></p>
  <p class="gwc-keys"><span class="t-label">Keys</span> Type letters · <kbd class="kbd">Enter</kbd> submits · <kbd class="kbd">⌫</kbd> deletes · <kbd class="kbd">Esc</kbd> clears · the centre letter is in every word</p>
</div>`;
}
