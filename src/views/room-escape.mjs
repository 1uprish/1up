// View fragment: the HTML that goes inside `.game__panel` on /games/room-escape/.
export default function view() {
  return `<div class="g-room-escape game" data-game="room-escape">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Room</span><span class="stat__v t-num" data-room>1/3</span></div>
      <div class="stat"><span class="t-label">Time</span><span class="stat__v t-num" data-time>0:00</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-best>–</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--ghost btn--sm" type="button" data-hint>Hint</button>
      <button class="btn btn--secondary btn--sm" type="button" data-new>Restart</button>
    </div>
  </div>
  <div class="re-tabs" data-tabs role="group" aria-label="Rooms"></div>
  <div class="re-stage" data-stage>
    <div class="re-art" data-art aria-hidden="true"></div>
    <div class="re-hots" data-hots></div>
    <form class="re-lock" data-lock hidden novalidate>
      <p class="t-label re-lock__title" data-lock-title>Enter code</p>
      <label class="sr-only" for="re-code">Code</label>
      <input class="re-lock__in" id="re-code" data-lock-in type="text" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="····" aria-describedby="re-lock-err">
      <p class="re-lock__err" id="re-lock-err" data-lock-err role="alert"></p>
      <div class="re-lock__act">
        <button class="btn btn--primary btn--sm" type="submit">Unlock</button>
        <button class="btn btn--ghost btn--sm" type="button" data-lock-close>Cancel</button>
      </div>
    </form>
  </div>
  <p class="re-msg" data-msg>Click anything labelled in the room to look closer.</p>
  <div class="re-inv" data-inv role="group" aria-label="Bag"></div>
  <div class="re-notes"><span class="t-label">Notes</span><ul data-notes></ul></div>
  <p class="sr-only" data-status aria-live="polite"></p>
  <div class="re-overlay" data-overlay></div>
</div>`;
}
