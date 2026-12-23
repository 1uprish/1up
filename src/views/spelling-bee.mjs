// View fragment: the HTML that goes inside `.game__panel` on /games/spelling-bee/.
export default function view() {
  return `<div class="gbb game" data-game="spelling-bee">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Words</span><span class="stat__v t-num" data-words>0</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-new>New puzzle</button>
    </div>
  </div>
  <div class="gbb-stage" data-stage>
    <div class="gbb-bar">
      <div class="gbb-tabs" role="group" aria-label="Puzzle mode">
        <button class="gbb-tab is-on" type="button" data-mode="daily" aria-pressed="true">Daily</button>
        <button class="gbb-tab" type="button" data-mode="practice" aria-pressed="false">Practice</button>
      </div>
      <span class="gbb-label t-label" data-puzzle>Daily</span>
    </div>
    <div class="gbb-word is-empty" data-word role="img" aria-label="Current word: empty"><span class="gbb-word__ph">Tap or type letters</span></div>
    <div class="gbb-hive" data-hive role="group" aria-label="Honeycomb of seven letters"></div>
    <div class="gbb-ctrl">
      <button class="gbb-ibtn" type="button" data-del aria-label="Delete last letter"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6H9.5L4 12l5.5 6H20Z"/><path d="m12 10 4 4"/><path d="m16 10-4 4"/></svg></button>
      <button class="gbb-sbtn" type="button" data-shuffle aria-label="Shuffle outer letters"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h3.5c2 0 3.2 1 4.3 2.6l2.4 3.8c1.1 1.6 2.3 2.6 4.3 2.6H21"/><path d="m18 13 3 3-3 3"/><path d="M3 17h3.5c1.3 0 2.2-.4 3-1.2"/><path d="M14 8.2c.8-.8 1.7-1.2 2.5-1.2H21"/><path d="m18 4 3 3-3 3"/></svg><span>Shuffle</span></button>
      <button class="btn btn--ghost btn--sm gbb-clearbtn" type="button" data-clear aria-label="Clear word">Clear</button>
      <button class="btn btn--primary gbb-enter" type="button" data-enter aria-label="Submit word">Enter</button>
    </div>
    <p class="gbb-msg" data-msg aria-hidden="true"></p>
    <div class="gbb-rank">
      <div class="gbb-rank__row"><span class="gbb-rank__now" data-rank>Beginner</span><span class="gbb-rank__next" data-next>Next: Good Start</span></div>
      <div class="gbb-rank__bar" data-rankbar role="progressbar" aria-label="Rank progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i data-rankfill></i></div>
    </div>
    <div class="gbb-foundwrap">
      <div class="gbb-foundhead"><span class="t-label">Found words</span><span class="gbb-foundhead__n t-num" data-foundpts>0 pts</span></div>
      <ul class="gbb-found" data-found aria-label="Words found in this puzzle"></ul>
    </div>
  </div>
  <div class="gbb-overlay" data-overlay></div>
  <p class="gbb-sr" data-status aria-live="polite"></p>
  <p class="gbb-keys"><span class="t-label">Keys</span> Type letters · <kbd class="kbd">Enter</kbd> submits · <kbd class="kbd">⌫</kbd> deletes · <kbd class="kbd">Esc</kbd> clears · every word needs the centre letter</p>
  <p class="gbb-stats"><span class="t-label">Stats</span> Played <b class="t-num" data-st-played>0</b> · Genius+ <b class="t-num" data-st-genius>0</b> · Queen Bee <b class="t-num" data-st-queen>0</b> · Best <b class="t-num" data-st-best>0</b></p>
</div>`;
}
