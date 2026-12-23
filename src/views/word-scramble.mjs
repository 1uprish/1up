// View fragment: the HTML that goes inside `.game__panel` on /games/word-scramble/.
export default function view() {
  return `<div class="wsc game" data-game="word-scramble">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Round</span><span class="stat__v t-num" data-round>1/10</span></div>
      <div class="stat"><span class="t-label">Streak</span><span class="stat__v t-num" data-streak>0</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-new>New game</button>
    </div>
  </div>
  <div class="wsc-stage" data-stage tabindex="-1">
    <div class="wsc-meta">
      <div class="wsc-steps" data-steps role="img" aria-label="Round progress"></div>
      <span class="tag tag--pig pig-word" data-cat>Animals</span>
    </div>
    <p class="wsc-clue"><span class="t-label">Clue</span><span data-clue>Loading a word…</span></p>
    <div class="wsc-tiles" data-tiles role="img" aria-label="Shuffled letters"></div>
    <div class="wsc-hintrow">
      <span class="t-label">Hint</span>
      <span class="wsc-hintrow__cells" data-hint-cells aria-hidden="true"></span>
    </div>
    <form class="wsc-form" data-form novalidate autocomplete="off">
      <input class="wsc-input t-num" data-input type="text" name="answer" aria-label="Spell the word" placeholder="Type the word" inputmode="text" enterkeyhint="go" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="16" />
      <button class="btn btn--primary wsc-check" type="submit" data-check>Check</button>
    </form>
    <div class="wsc-actions">
      <button class="btn btn--secondary btn--sm" type="button" data-hint-btn><span>Hint −25</span><span class="wsc-left" data-hints-left>3 left</span></button>
      <button class="btn btn--ghost btn--sm" type="button" data-skip>Skip</button>
    </div>
    <p class="wsc-msg" data-msg aria-hidden="true"></p>
  </div>
  <p class="wsc-keys"><span class="t-label">Keys</span> Type the word and press <kbd class="kbd">Enter</kbd> to check · on a phone, tap the answer box</p>
  <p class="wsc-sr" data-status aria-live="polite"></p>
  <div class="wsc-overlay" data-overlay></div>
</div>`;
}
