// View fragment: the HTML that goes inside `.game__panel` on /games/mini-crossword/.
export default function view() {
  return `<div class="game g-mini-crossword" data-game="mini-crossword" aria-busy="true">
  <div class="mc-wrap">
    <div class="hud mc-hud">
      <div class="hud__stats">
        <div class="stat"><span class="t-label" data-caplabel>Daily</span><span class="stat__v mc-cap" data-capdate>–</span></div>
        <div class="stat"><span class="t-label">Time</span><output class="stat__v t-num" data-time aria-live="off">0:00</output></div>
        <div class="stat"><span class="t-label">Solved</span><span class="stat__v t-num" data-solved>0</span></div>
        <div class="stat"><span class="t-label">Streak</span><span class="stat__v t-num" data-streak>0</span></div>
        <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>–</span></div>
      </div>
      <div class="hud__act">
        <div class="mc-seg" role="group" aria-label="Puzzle mode">
          <button class="mc-seg__b" type="button" data-mode="daily" aria-pressed="true">Daily</button>
          <button class="mc-seg__b" type="button" data-mode="practice" aria-pressed="false">Practice</button>
        </div>
      </div>
    </div>
    <div class="mc-stage">
      <div class="mc-cluebar" role="group" aria-label="Current clue">
        <button class="mc-arrow" type="button" data-prev aria-label="Previous clue"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6"/></svg></button>
        <button class="mc-clue" type="button" data-cluebtn aria-label="Current clue. Activate to switch direction">
          <span class="mc-clue__meta"><span data-cluenum>Loading</span><span class="mc-swap" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M7 8h12l-3-3M17 16H5l3 3"/></svg></span></span>
          <span class="mc-clue__txt" data-clue>Loading the puzzle pool.</span>
        </button>
        <button class="mc-arrow" type="button" data-next aria-label="Next clue"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9.5 6 6 6-6 6"/></svg></button>
      </div>
      <div class="mc-boardwrap">
        <div class="mc-board" data-board role="grid" aria-label="Crossword grid, 5 rows by 5 columns" aria-rowcount="5" aria-colcount="5"></div>
        <input class="mc-input" data-input type="text" inputmode="text" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Type letters into the crossword grid" />
      </div>
      <div class="mc-actions">
        <div class="mc-actions__main">
          <button class="btn btn--ghost btn--sm" type="button" data-check>Check</button>
          <button class="btn btn--ghost btn--sm" type="button" data-reveal aria-haspopup="true" aria-expanded="false" aria-controls="mc-revealmenu">Reveal</button>
          <button class="btn btn--ghost btn--sm" type="button" data-clear>Clear</button>
          <button class="btn btn--ghost btn--sm" type="button" data-new hidden>New</button>
          <button class="btn btn--ghost btn--sm mc-cluesbtn" type="button" data-clues-toggle aria-expanded="false" aria-controls="mc-clues">Clues</button>
        </div>
        <div class="mc-reveal" id="mc-revealmenu" data-revealmenu role="group" aria-label="Reveal answers" hidden>
          <p class="t-label mc-reveal__h">Reveal <span class="mc-reveal__note">Ends the clean solve</span></p>
          <button class="btn btn--secondary btn--sm" type="button" data-rev="cell">Reveal cell</button>
          <button class="btn btn--secondary btn--sm" type="button" data-rev="word">Reveal word</button>
          <button class="btn btn--secondary btn--sm" type="button" data-rev="puzzle">Reveal puzzle</button>
        </div>
      </div>
      <div class="mc-overlay" data-overlay></div>
    </div>
    <div class="mc-clues" id="mc-clues" data-clues hidden>
      <div class="mc-clues__col">
        <h2 class="t-label mc-clues__h">Across</h2>
        <ol class="mc-clues__list" data-clues-a></ol>
      </div>
      <div class="mc-clues__col">
        <h2 class="t-label mc-clues__h">Down</h2>
        <ol class="mc-clues__list" data-clues-d></ol>
      </div>
    </div>
  </div>
  <p class="mc-sr" data-status aria-live="polite"></p>
</div>`;
}
