export default function view() {
  return `<div class="game g-ladder" data-game="word-ladder">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Steps</span><output class="stat__v t-num" data-wl-steps aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Hints</span><span class="stat__v t-num" data-wl-hints>0</span></div>
      <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-wl-time aria-live="off">0:00</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-wl-best>–</span></div>
    </div>
    <div class="hud__act">
      <div class="wl-seg" role="group" aria-label="Mode">
        <button class="wl-seg__b is-on" type="button" data-wl-mode="daily" aria-pressed="true">Daily</button>
        <button class="wl-seg__b" type="button" data-wl-mode="practice" aria-pressed="false">Practice</button>
      </div>
    </div>
  </div>
  <div class="wl-stage">
    <p class="wl-label t-label" data-wl-label>Daily ladder</p>
    <div class="wl-ends"><span class="wl-end"><b data-wl-start>–</b><i>start</i></span><span class="wl-arrow" aria-hidden="true">→</span><span class="wl-end"><b data-wl-target>–</b><i>target</i></span></div>
    <ol class="wl-chain" data-wl-chain aria-label="Your ladder"></ol>
    <form class="wl-form" data-wl-form autocomplete="off">
      <input class="wl-input" data-wl-input type="text" placeholder="Next word…" aria-label="Next word in the ladder" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="4" />
      <button class="btn btn--primary" type="submit" data-wl-add>Add</button>
    </form>
    <p class="wl-msg" data-wl-msg role="status" aria-live="polite"></p>
    <div class="wl-actions">
      <button class="btn btn--ghost btn--sm" type="button" data-wl-undo>Undo</button>
      <button class="btn btn--ghost btn--sm" type="button" data-wl-hint>Hint</button>
      <button class="btn btn--ghost btn--sm" type="button" data-wl-restart>Restart</button>
      <button class="btn btn--secondary btn--sm" type="button" data-wl-new hidden>New ladder</button>
    </div>
    <div class="wl-overlay" data-wl-overlay></div>
  </div>
  <p class="wl-hint"><span class="t-label">Rule</span> Change exactly one letter each step. Every rung must be a real four-letter word.</p>
</div>`;
}
