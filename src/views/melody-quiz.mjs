// View fragment for Melody Quiz. Choices and overlays are managed by assets/js/games/melody-quiz.js.
export default function view() {
  return `<div class="game g-melody-quiz" data-game="melody-quiz">
  <div class="hud mq-hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Question</span><output class="stat__v t-num" data-mq-q aria-live="off">–</output></div>
      <div class="stat"><span class="t-label">Streak</span><output class="stat__v t-num" data-mq-streak aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-mq-best>0</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-mq-quit hidden>Quit</button>
      <button class="btn btn--primary btn--sm" type="button" data-mq-start>Start quiz</button>
    </div>
  </div>
  <div class="mq-panel" data-mq-panel>
    <div class="mq-deck">
      <div class="mq-eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
      <div class="mq-now">
        <span class="t-label mq-now__lab" data-mq-lab>Melody quiz</span>
        <p class="mq-now__txt" data-mq-now>Fifteen original 8-bit tunes. Press Start to hear the first one.</p>
      </div>
      <button class="btn btn--secondary btn--sm mq-replay" type="button" data-mq-replay disabled>Replay</button>
    </div>
    <div class="mq-choices" data-mq-choices role="group" aria-label="Answer choices"></div>
    <div class="mq-feed" data-mq-feed hidden>
      <div class="mq-feed__txt">
        <span class="t-label" data-mq-kick>Correct</span>
        <p class="t-small" data-mq-feedtxt></p>
      </div>
      <button class="btn btn--primary btn--sm mq-next" type="button" data-mq-next>Next melody</button>
    </div>
  </div>
  <p class="status mq-status" data-mq-status aria-live="polite"></p>
  <p class="mq-hint"><span class="t-label">Keys</span> <kbd class="kbd">1</kbd>–<kbd class="kbd">4</kbd> answer · <kbd class="kbd">R</kbd> replay · <kbd class="kbd">Enter</kbd> next · <kbd class="kbd">Space</kbd> start</p>
  <div class="mq-overlay" data-mq-overlay></div>
</div>`;
}
