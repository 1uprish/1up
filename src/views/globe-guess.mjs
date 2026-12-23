export default function view() {
  return `<div class="game g-globe" data-game="globe-guess">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Guesses left</span><output class="stat__v t-num" data-gg-left aria-live="off">6</output></div>
      <div class="stat"><span class="t-label">Solved</span><span class="stat__v t-num" data-gg-solved>0</span></div>
      <div class="stat"><span class="t-label">Streak</span><span class="stat__v t-num" data-gg-streak>0</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-gg-best>–</span></div>
    </div>
    <div class="hud__act">
      <div class="gg-seg" role="group" aria-label="Mode">
        <button class="gg-seg__b is-on" type="button" data-gg-mode="daily" aria-pressed="true">Daily</button>
        <button class="gg-seg__b" type="button" data-gg-mode="practice" aria-pressed="false">Practice</button>
      </div>
    </div>
  </div>
  <div class="gg-stage">
    <p class="gg-label t-label" data-gg-label>Daily country</p>
    <form class="gg-form" data-gg-form autocomplete="off">
      <input class="gg-input" data-gg-input type="text" list="gg-list" placeholder="Type a country…" aria-label="Guess a country" autocomplete="off" spellcheck="false" />
      <datalist id="gg-list" data-gg-list></datalist>
      <button class="btn btn--primary" type="submit" data-gg-guess>Guess</button>
    </form>
    <p class="gg-msg" data-gg-msg role="status" aria-live="polite"></p>
    <ol class="gg-guesses" data-gg-guesses aria-label="Your guesses"></ol>
    <div class="gg-overlay" data-gg-overlay></div>
  </div>
  <p class="gg-hint"><span class="t-label">How</span> Every guess shows distance in km, direction to the target and a hot-or-cold bar. Six guesses.</p>
</div>`;
}
