// View fragment: the HTML that goes inside `.game__panel` on /games/falling-words/.
export default function view() {
  return `<div class="gfs game" data-game="falling-words" data-state="ready">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Level</span><output class="stat__v t-num" data-level aria-live="off">1</output></div>
      <div class="stat"><span class="t-label">Lives</span><span class="stat__v fw-lives" data-lives role="img" aria-label="3 lives"><i class="fw-life"></i><i class="fw-life"></i><i class="fw-life"></i></span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>–</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm fw-btn" type="button" data-pause aria-label="Pause game" title="Pause (Esc or Shift+P)" disabled><svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="3.5" height="14" rx="1"/><rect x="14" y="5" width="3.5" height="14" rx="1"/></svg><span class="fw-btn__t" data-pause-t>Pause</span></button>
      <button class="btn btn--ghost btn--sm fw-btn" type="button" data-restart aria-label="Restart game" title="Restart game"><svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg><span class="fw-btn__t">Restart</span></button>
    </div>
  </div>
  <div class="fw-field" data-field>
    <div class="fw-words" data-words aria-hidden="true"></div>
    <div class="fw-fx" data-fx aria-hidden="true"></div>
    <div class="fw-ground" aria-hidden="true"></div>
    <div class="fw-meta" aria-hidden="true"><span class="fw-meta__combo" data-combo></span><span class="fw-meta__right"><span class="fw-meta__tag">Danger line</span><span class="fw-meta__acc" data-acc>100%</span></span></div>
    <textarea class="fw-input" data-input rows="1" aria-label="Typing input. Type the falling words to clear them. Tap the field to open the keyboard on a touch device." autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="done" wrap="off"></textarea>
    <div class="fw-start" data-start>
      <p class="fw-start__kicker">Falling Words</p>
      <h2 class="fw-start__title">Type the words before they land.</h2>
      <p class="fw-start__text">Type any letter to start, or press Start. Every word you clear scores its length × combo. Three words on the danger line ends the run.</p>
      <button class="btn btn--primary" type="button" data-begin>Start</button>
    </div>
    <div class="fw-pause" data-pausebox>
      <p class="fw-start__kicker">Paused</p>
      <h2 class="fw-start__title">Take a breath.</h2>
      <p class="fw-start__text">Press Esc or P, or tap Resume, to keep the words falling.</p>
      <button class="btn btn--primary" type="button" data-resume>Resume</button>
    </div>
  </div>
  <p class="fw-sr" data-status aria-live="polite"></p>
  <p class="fw-hint"><kbd class="kbd">A</kbd>–<kbd class="kbd">Z</kbd> clear a word · <kbd class="kbd">Backspace</kbd> drop lock · <kbd class="kbd">Esc</kbd> / <kbd class="kbd">Shift</kbd>+<kbd class="kbd">P</kbd> pause<span class="fw-hint__note">Type any letter to start. Best score is saved in this browser.</span></p>
  <div class="fw-overlay" data-overlay></div>
</div>`;
}
