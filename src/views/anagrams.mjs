export default function view() {
  return `<div class="game g-anagrams" data-game="anagrams">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Score</span><output class="stat__v t-num" data-an-score aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-an-time aria-live="off">1:30</output></div>
      <div class="stat"><span class="t-label">Words</span><span class="stat__v t-num" data-an-count>0</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-an-best>–</span></div>
    </div>
    <div class="hud__act">
      <div class="an-seg" role="group" aria-label="Mode">
        <button class="an-seg__b is-on" type="button" data-an-mode="daily" aria-pressed="true">Daily</button>
        <button class="an-seg__b" type="button" data-an-mode="practice" aria-pressed="false">Practice</button>
      </div>
    </div>
  </div>
  <div class="an-stage">
    <p class="an-label t-label" data-an-label>Daily rack</p>
    <div class="an-rack" data-an-rack aria-label="Letter rack"></div>
    <form class="an-form" data-an-form autocomplete="off">
      <input class="an-input" data-an-input type="text" placeholder="Type a word…" aria-label="Type a word from the rack" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="8" />
      <button class="btn btn--primary" type="submit" data-an-add>Add</button>
    </form>
    <p class="an-msg" data-an-msg role="status" aria-live="polite"></p>
    <ul class="an-found" data-an-found aria-label="Words found"></ul>
    <div class="an-overlay" data-an-overlay></div>
  </div>
  <p class="an-hint"><span class="t-label">Scoring</span> 4 letters = 1 · 5 = 2 · 6 = 3 · 7 = 5 · 90 seconds from your first word</p>
</div>`;
}
