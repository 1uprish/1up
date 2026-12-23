// View fragment: the HTML that goes inside `.game__panel` on /games/word-hunt/.
export default function view() {
  return `<div class="gwh game" data-game="word-hunt">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-time aria-live="off">1:30</output></div>
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Words</span><span class="stat__v t-num" data-words>0</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-new>New board</button>
    </div>
  </div>
  <div class="gwh-stage" data-stage>
    <div class="gwh-boardwrap">
      <div class="gwh-board" data-board role="group" aria-label="4 by 4 letter grid. Drag or tap neighbouring letters to build a word." aria-busy="true"></div>
      <svg class="gwh-path" data-path viewBox="0 0 4 4" preserveAspectRatio="none" aria-hidden="true" focusable="false"><polyline data-polyline points=""></polyline></svg>
    </div>
    <div class="gwh-selrow" data-selrow>
      <button class="gwh-clear" type="button" data-clear aria-label="Clear selection" disabled><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>
      <div class="gwh-sel is-empty" data-sel role="img" aria-label="Selection: empty">
        <span class="gwh-sel__word" data-sel-word>Tap or drag letters</span>
        <span class="gwh-sel__meta" data-sel-meta></span>
      </div>
      <button class="btn btn--primary gwh-submit" type="button" data-submit>Submit</button>
    </div>
    <p class="gwh-msg" data-msg aria-hidden="true"></p>
    <div class="gwh-foundwrap">
      <div class="gwh-foundhead"><span class="t-label">Found words</span><span class="gwh-foundhead__n t-num" data-foundpts>0 pts</span></div>
      <ul class="gwh-found" data-found aria-label="Words found this round"></ul>
    </div>
  </div>
  <div class="gwh-overlay" data-overlay></div>
  <p class="gwh-sr" data-status aria-live="polite"></p>
  <p class="gwh-keys"><span class="t-label">Keys</span> <kbd class="kbd">Enter</kbd> submit · <kbd class="kbd">⌫</kbd> remove a letter · <kbd class="kbd">Esc</kbd> clear · arrows move between squares, Enter picks</p>
</div>`;
}
