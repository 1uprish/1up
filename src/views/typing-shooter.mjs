// View fragment: the HTML that goes inside `.game__panel` on /games/typing-shooter/.
export default function view() {
  return `<div class="gts game" data-game="typing-shooter" data-state="ready">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Wave</span><output class="stat__v t-num" data-wave aria-live="off">1</output></div>
      <div class="stat"><span class="t-label">Lives</span><span class="stat__v ts-lives" data-lives role="img" aria-label="3 lives"><i class="ts-life"></i><i class="ts-life"></i><i class="ts-life"></i></span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>–</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm ts-btn" type="button" data-pause aria-label="Pause game" title="Pause (Esc or Shift+P)" disabled><svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="3.5" height="14" rx="1"/><rect x="14" y="5" width="3.5" height="14" rx="1"/></svg><span class="ts-btn__t" data-pause-t>Pause</span></button>
      <button class="btn btn--ghost btn--sm ts-btn" type="button" data-restart aria-label="Restart game" title="Restart game"><svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg><span class="ts-btn__t">Restart</span></button>
    </div>
  </div>
  <div class="ts-stage" data-stage>
    <canvas class="ts-canvas" data-canvas role="img" aria-label="Typing Shooter field: enemy words drift down toward your base line."></canvas>
    <textarea class="ts-input" data-input rows="1" aria-label="Typing input. Type the words on screen to shoot them. Tap the field to open the keyboard on a touch device." autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="done" wrap="off"></textarea>
  </div>
  <ul class="ts-sr" data-enemies aria-label="Words currently on screen"></ul>
  <p class="ts-sr" data-status aria-live="polite"></p>
  <p class="ts-hint"><kbd class="kbd">A</kbd>–<kbd class="kbd">Z</kbd> shoot · <kbd class="kbd">Backspace</kbd> drop lock · <kbd class="kbd">Esc</kbd> / <kbd class="kbd">Shift</kbd>+<kbd class="kbd">P</kbd> pause<span class="ts-hint__note">Type any letter to launch. Best score is saved in this browser.</span></p>
  <div class="ts-overlay" data-overlay></div>
</div>`;
}
