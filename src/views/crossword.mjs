// View fragment: the HTML that goes inside `.game__panel` on /games/crossword/.
export default function view() {
  return `<div class="game g-crossword" data-game="crossword" aria-busy="true">
  <div class="cw-wrap">
    <div class="hud cw-hud">
      <div class="hud__stats">
        <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-cw-time aria-live="off">0:00</output></div>
        <div class="stat"><span class="t-label">Solved</span><span class="stat__v t-num" data-cw-solved>0</span></div>
        <div class="stat"><span class="t-label">Streak</span><span class="stat__v t-num" data-cw-streak>0</span></div>
        <div class="stat cw-hud__best"><span class="t-label">Best</span><span class="stat__v t-num" data-cw-best>–</span></div>
      </div>
      <div class="hud__act">
        <button class="btn btn--ghost btn--sm cw-archbtn" type="button" data-cw-archive-btn aria-expanded="false" aria-controls="cw-archive" hidden style="display:none">Puzzles</button>
      </div>
    </div>
    <div class="cw-main">
      <div class="cw-stage">
        <div class="cw-boardwrap">
          <div class="cw-board" data-cw-board role="grid" aria-label="Crossword grid, 11 rows by 11 columns"></div>
          <input class="cw-input" data-cw-input type="text" inputmode="text" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Type letters into the crossword grid" />
        </div>
        <div class="cw-overlay" data-cw-overlay></div>
      </div>
      <aside class="cw-side">
        <div class="cw-clues" id="cw-clues" data-cw-clues>
          <div class="cw-clues__col">
            <h2 class="t-label cw-clues__h">Across</h2>
            <ol class="cw-clues__list" data-cw-clues-a></ol>
          </div>
          <div class="cw-clues__col">
            <h2 class="t-label cw-clues__h">Down</h2>
            <ol class="cw-clues__list" data-cw-clues-d></ol>
          </div>
        </div>
        <div class="cw-actions">
          <div class="cw-actions__main">
            <button class="btn btn--ghost btn--sm cw-cluesbtn" type="button" data-cw-clues-toggle aria-expanded="true" aria-controls="cw-clues">Clues</button>
            <button class="btn btn--ghost btn--sm" type="button" data-cw-reveal aria-haspopup="true" aria-expanded="false" aria-controls="cw-revealmenu">Reveal</button>
            <button class="btn btn--ghost btn--sm" type="button" data-cw-clear>Clear</button>
            <button class="btn btn--ghost btn--sm" type="button" data-cw-check>Check</button>
          </div>
          <div class="cw-reveal" id="cw-revealmenu" data-cw-revealmenu role="group" aria-label="Reveal answers" hidden>
            <p class="t-label cw-reveal__h">Reveal <span class="cw-reveal__note">Ends the clean solve</span></p>
            <button class="btn btn--secondary btn--sm" type="button" data-cw-rev="cell">Reveal cell</button>
            <button class="btn btn--secondary btn--sm" type="button" data-cw-rev="word">Reveal word</button>
            <button class="btn btn--secondary btn--sm" type="button" data-cw-rev="puzzle">Reveal puzzle</button>
          </div>
        </div>
      </aside>
    </div>
    <div class="cw-archive" id="cw-archive" data-cw-archive hidden>
      <div class="cw-archive__head"><span class="t-label">Choose a puzzle</span><button class="cw-archive__close" type="button" data-cw-archive-close>Close</button></div>
      <div class="cw-archive__grid" data-cw-archive-grid></div>
    </div>
  </div>
  <p class="cw-sr" data-cw-status aria-live="polite"></p>
</div>`;
}
