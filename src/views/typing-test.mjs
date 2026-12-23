// View fragment: the HTML that goes inside `.game__panel` on /games/typing-test/.
export default function view() {
  return `<div class="gtt game" data-game="typing-test">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-time aria-live="off">0:30</output></div>
      <div class="stat"><span class="t-label">WPM</span><output class="stat__v t-num" data-wpm aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Accuracy</span><output class="stat__v t-num" data-acc aria-live="off">100%</output></div>
      <div class="stat"><span class="t-label">Errors</span><output class="stat__v t-num" data-err aria-live="off">0</output></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm tt-restart" type="button" data-restart aria-label="Restart test" title="Restart test (Tab)"><svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg><span class="tt-restart__t">Restart</span></button>
    </div>
  </div>
  <div class="tt-bar">
    <div class="tt-seg" role="group" aria-label="Test length">
      <button class="tt-seg__b" type="button" data-mode="15" aria-pressed="false" aria-label="15 seconds">15s</button>
      <button class="tt-seg__b" type="button" data-mode="30" aria-pressed="true" aria-label="30 seconds">30s</button>
      <button class="tt-seg__b" type="button" data-mode="60" aria-pressed="false" aria-label="60 seconds">60s</button>
    </div>
    <p class="tt-best"><span class="t-label" data-best-label>Best · 30s</span><span class="tt-best__v t-num" data-best>–</span></p>
  </div>
  <div class="tt-view" data-view>
    <div class="tt-lines"><div class="tt-words" data-words></div></div>
    <textarea class="tt-input" data-input rows="1" aria-label="Typing input. Type the words shown in the test." autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" enterkeyhint="done" wrap="off"></textarea>
    <div class="tt-focus" data-focus aria-hidden="true"><span>Click or tap here, then start typing</span></div>
  </div>
  <p class="status tt-sr" data-status aria-live="polite"></p>
  <p class="tt-hint"><kbd class="kbd">Space</kbd> next word · <kbd class="kbd">Backspace</kbd> fix · <kbd class="kbd">Tab</kbd> restart<span class="tt-hint__note">Timer starts on your first letter. Best scores are saved in this browser.</span></p>
  <div class="tt-overlay" data-overlay></div>
</div>`;
}
