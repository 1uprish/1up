// View fragment: the HTML that goes inside `.game__panel` on /games/alphabet-drill/.
const ROWS = ['qwertyuiop', 'asdfghjkl;', 'zxcvbnm'];
const HOME = 'asdfghjkl;';
const BS =
  '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 5H9l-6 7 6 7h12z"/><path d="m12 9 5 6"/><path d="m17 9-5 6"/></svg>';

export default function view() {
  const kb = ROWS.map((row, i) => {
    const keys = row
      .split('')
      .map((ch) => `<button class="ad-kb__k${HOME.includes(ch) ? ' is-home' : ''}" type="button" tabindex="-1" data-key="${ch}">${ch}</button>`)
      .join('');
    return `<div class="ad-kb__row">${keys}${i === 2 ? `<button class="ad-kb__k ad-kb__k--bs" type="button" tabindex="-1" data-key="Backspace" aria-label="Backspace">${BS}</button>` : ''}</div>`;
  }).join('');
  const strip = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((ch) => `<li>${ch}</li>`).join('');

  return `<div class="gad game" data-game="alphabet-drill">
  <div class="hud">
    <div class="hud__stats" data-stats="speed">
      <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-time aria-live="off">0.00s</output></div>
      <div class="stat"><span class="t-label">Errors</span><output class="stat__v t-num" data-err aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best clean</span><span class="stat__v t-num" data-clean>–</span></div>
    </div>
    <div class="hud__stats" data-stats="home" hidden>
      <div class="stat"><span class="t-label">WPM</span><output class="stat__v t-num" data-wpm aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Accuracy</span><output class="stat__v t-num" data-acc aria-live="off">100%</output></div>
      <div class="stat"><span class="t-label">Streak</span><output class="stat__v t-num" data-streak aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-bestacc>–</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm ad-reset" type="button" data-reset aria-label="Reset drill" title="Reset drill"><svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg><span class="ad-reset__t">Reset</span></button>
    </div>
  </div>
  <div class="ad-bar">
    <div class="ad-seg" role="group" aria-label="Practice mode">
      <button class="ad-seg__b" type="button" data-mode="speed" aria-pressed="true">Speed drill</button>
      <button class="ad-seg__b" type="button" data-mode="home" aria-pressed="false">Home row</button>
    </div>
    <p class="ad-note"><span class="t-label" data-note-label>Best any</span><span class="ad-note__v t-num" data-note>–</span></p>
  </div>
  <div class="ad-stage" data-stage tabindex="-1" aria-label="Alphabet Drill practice area">
    <div class="ad-panel" data-panel="speed">
      <div class="ad-prompt">
        <span class="t-label ad-prompt__step" data-step>Letter 1 of 26</span>
        <span class="ad-letter t-num" data-letter aria-live="off">A</span>
      </div>
      <div class="ad-prog" data-prog role="progressbar" aria-label="Alphabet progress" aria-valuemin="0" aria-valuemax="26" aria-valuenow="0"><i data-fill></i></div>
      <ol class="ad-strip" data-strip aria-hidden="true">${strip}</ol>
    </div>
    <div class="ad-panel ad-homep" data-panel="home" hidden>
      <p class="ad-phrase" data-phrase></p>
      <div class="ad-homerow">
        <p class="ad-ptip" data-ptip>Fingers on A S D F and J K L ;. G and H come from the home row.</p>
        <button class="btn btn--secondary btn--sm ad-next" type="button" data-next>Next phrase</button>
      </div>
    </div>
    <div class="ad-kb" data-kb data-mode="speed" role="group" aria-label="On-screen keyboard. Tap the keys or use your physical keyboard.">${kb}<div class="ad-kb__row"><button class="ad-kb__k ad-kb__k--space" type="button" tabindex="-1" data-key=" " aria-label="Space">space</button></div></div>
    <div class="ad-overlay" data-overlay></div>
  </div>
  <p class="status ad-sr" data-status aria-live="polite"></p>
  <p class="ad-hint">The clock starts on your first key · Shift, Ctrl and Alt are ignored · bests are saved in this browser.</p>
</div>`;
}
