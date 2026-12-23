// View fragment: the HTML that goes inside `.game__panel` on /games/typing-race/.
export default function view() {
  const car = (cls) =>
    `<svg class="tr-car ${cls}" width="28" height="18" viewBox="0 0 28 18" aria-hidden="true"><path d="M8 6.8V4.4a1.8 1.8 0 0 1 1.8-1.8h7.4A1.8 1.8 0 0 1 19 4.4v2.4" fill="currentColor"/><rect x="1" y="6.4" width="26" height="7" rx="2.6" fill="currentColor"/><circle cx="7.6" cy="13.6" r="2.7" fill="var(--ui-surface)" stroke="currentColor" stroke-width="1.6"/><circle cx="20.4" cy="13.6" r="2.7" fill="var(--ui-surface)" stroke="currentColor" stroke-width="1.6"/></svg>`;
  return `<div class="gtr game" data-game="typing-race">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">WPM</span><output class="stat__v t-num" data-wpm aria-live="off">0</output></div>
      <div class="stat"><span class="t-label">Accuracy</span><output class="stat__v t-num" data-acc aria-live="off">100%</output></div>
      <div class="stat"><span class="t-label">Progress</span><output class="stat__v t-num" data-prog aria-live="off">0%</output></div>
      <div class="stat"><span class="t-label">Best WPM</span><span class="stat__v t-num" data-best>–</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm tr-new" type="button" data-new aria-label="Start a new race" title="Start a new race"><svg class="ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg><span class="tr-new__t">New race</span></button>
    </div>
  </div>
  <div class="tr-bar">
    <div class="tr-seg" role="group" aria-label="Bot pace">
      <button class="tr-seg__b" type="button" data-diff="rookie" aria-pressed="false">Rookie</button>
      <button class="tr-seg__b" type="button" data-diff="commuter" aria-pressed="true">Commuter</button>
      <button class="tr-seg__b" type="button" data-diff="pro" aria-pressed="false">Pro</button>
    </div>
    <p class="tr-rec"><span class="t-label">Won</span> <span class="tr-rec__v t-num" data-rec>0/0</span></p>
  </div>
  <div class="tr-track" aria-hidden="true">
    <div class="tr-lane" data-lane="you">
      <span class="tr-tag">You</span>
      <div class="tr-rail"><i class="tr-fill tr-fill--you" data-you-fill></i>${car('tr-car--you')}</div>
      <span class="tr-pct t-num" data-you-pct>0%</span>
    </div>
    <div class="tr-lane" data-lane="bot">
      <span class="tr-tag">Bot <b data-bot-tag>40</b></span>
      <div class="tr-rail"><i class="tr-fill tr-fill--bot" data-bot-fill></i>${car('tr-car--bot')}</div>
      <span class="tr-pct t-num" data-bot-pct>0%</span>
    </div>
  </div>
  <div class="tr-view" data-view>
    <div class="tr-passage" data-passage aria-hidden="true"></div>
    <textarea class="tr-input" data-input rows="1" aria-label="Typing input. Type the passage shown in the race." aria-describedby="tr-sr-p" autocapitalize="none" autocorrect="off" autocomplete="off" spellcheck="false" enterkeyhint="done" wrap="off"></textarea>
    <div class="tr-focus" aria-hidden="true"><span>Click or tap here, then start typing</span></div>
  </div>
  <p class="tr-sr" id="tr-sr-p" data-sr-passage></p>
  <p class="tr-sr" data-status aria-live="polite"></p>
  <p class="tr-hint"><span class="t-label">Rule</span> Wrong keys are blocked and cost accuracy · <kbd class="kbd">Backspace</kbd> clears a miss<span class="tr-hint__note">The bot (<span data-bot-note>40 WPM</span>), passage and clock start on your first keystroke. Best WPM and record are saved in this browser.</span></p>
  <div class="tr-overlay" data-overlay></div>
</div>`;
}
