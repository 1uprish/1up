export default function view() {
  return `<div class="game g-boss-rush" data-game="boss-rush">
  <div class="hud">
    <div class="hud__stats">
      <div class="stat"><span class="t-label">Boss</span><span class="stat__v t-num" data-br-boss>1/5</span></div>
      <div class="stat"><span class="t-label">Lives</span><span class="stat__v br-lives" data-br-lives aria-label="3 of 3 lives">♥♥♥</span></div>
      <div class="stat"><span class="t-label">Time</span><span class="stat__v t-num" data-br-time>0:00.0</span></div>
      <div class="stat"><span class="t-label">Best</span><span class="stat__v t-num" data-br-best>–:–</span></div>
    </div>
    <div class="hud__act">
      <button class="btn btn--secondary btn--sm" type="button" data-br-pause aria-pressed="false">Pause</button>
      <button class="btn btn--secondary btn--sm" type="button" data-br-new>New run</button>
    </div>
  </div>
  <div class="br-foe">
    <div class="br-foe__row"><span class="br-foe__name t-title" data-br-name>Slime King</span><span class="br-foe__state t-label" data-br-state>Incoming</span></div>
    <div class="br-bar" role="img" aria-label="Boss health"><span class="br-bar__fill" data-br-bar></span></div>
  </div>
  <div class="br-wrap">
    <canvas class="br-canvas" width="480" height="360" data-br-canvas role="img" aria-label="Boss Rush arena. Dodge glowing bullets while the boss is armoured and hold Fire while it is exposed."></canvas>
  </div>
  <div class="br-ctl">
    <button class="btn btn--primary br-fire" type="button" data-br-fire aria-label="Hold to fire">Hold to fire</button>
  </div>
  <p class="br-hint t-small">Drag or WASD to move · hold Fire or Space while the boss is Exposed</p>
  <p class="sr-only" data-br-status aria-live="polite"></p>
  <div class="br-overlay" data-br-overlay></div>
</div>`;
}
