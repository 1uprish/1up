(function () {
  'use strict';
  var root = document.querySelector('[data-game="word-ladder"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('word-ladder');
  var ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ!#$%&\'()*+,-./:;<=>?@[]^_`{|}~';
  var TOKENS = 'ing ed er le ier es te ic ly ng st al ne on able an in ie en se or ia ss us ar ge ra la id is ma ke ike re it ve ul ch me li ti ta um de ous ful at ol ea ce sh il ur ble age oid'.split(' ');
  var DATA_URL = '/assets/data/word-hunt.json', DAY0 = Math.floor(Date.UTC(2026, 0, 1) / 86400000);
  var COMMON = ('COLD CORD CARD CARE CART CAST COST MOST MUST MIST MINT MIND WIND WILD WILE FILE FILL FELL FEEL FEET MEET MELT BELT BOLD HOLD TOLD TALE TILE TIME LIME LINE LANE LATE MATE MAKE TAKE TAME SAME SALE SALT SALT MALT MALL TALL TELL WELL WILL WALL WALK TALK TANK TALE TAME NAME GAME GATE HATE HAVE WAVE WOVE LOVE LIVE LIKE LAKE BAKE BIKE BITE KITE KEEP DEEP WEEP WERE HERE HERO ZERO HEAD HEAL DEAL DEAR BEAR BOAR BOAT COAT COAL COOL FOOL POOL POOR DOOR MOON SOON NOON NOON GOOD FOOD FOOT FORT SORT SOFT WOLF SELF SELL BELL BELL BELL CELL TELL WELL FELL FALL TALL CALL BALL BALD BAND LAND SAND SEND BEND MEND MIND KIND FIND FINE FIRE TIRE WIRE WISE RISE ROSE NOSE NOTE VOTE MOTE MORE CORE BORE BORN CORN HORN TORN TURN BURN BURY BUSY BUST DUST RUST REST BEST TEST WEST NEST PEST LEST LAST FAST CAST PAST PART PORT FORT SORT SHORT SHIRT SKIRT SKILL STILL STEEL STEAL STALE STORE STORY STUDY STUCK STUFF STAFF STIFF CLIFF' + ' ABLE ACHE ACID ACRE AGED AIDE AIRS AJAR AKIN ALLY ALSO ALTO AMID ANEW ANTE APEX ARCH AREA ARIA ARMY ARTS ATOM AUNT AURA AUTO AVID AWAY AXIS AXLE BABY BACK BAIL BAIT BAKE BALD BALE BALL BALM BAND BANE BANG BANK BARE BARK BARN BASE BASH BATH BEAD BEAK BEAM BEAN BEAR BEAT BECK BEEF BEEN BEEP BEER BEET BELL BELT BEND BENT BEST BETA BIAS BIKE BILE BILL BIND BIRD BITE BLEW BLOB BLOT BLOW BLUE BLUR BOAR BOAT BODY BOIL BOLD BOND BONE BOOK BOOM BOON BOOT BORE BORN BOSS BOTH BOUT BOWL BRAG BRAN BRAT BRED BREW BRIM BROW BUCK BUFF BULB BULK BULL BUMP BUNK BURN BURY BUSH BUSY BUZZ BYTE CAFE CAGE CAKE CALF CALL CALM CAME CAMP CANE CAPE CARD CARE CARP CART CASE CASH CASK CAST CAVE CELL CENT CHAR CHAT CHEF CHEW CHIN CHIP CHOP CITE CITY CLAD CLAM CLAN CLAP CLAW CLAY CLEF CLIP CLOG CLOT CLUB CLUE COAL COAT CODE COIL COIN COLD COLT COMB COME CONE COOK COOL COOP COPE COPY CORD CORE CORK CORN COST COVE COZY CRAB CRAG CRAM CREW CRIB CROP CROW CUBE CUFF CULT CURB CURD CURE CURL CURT CUTE DALE DAME DAMP DARE DARK DARN DART DASH DATA DATE DAWN DAZE DEAD DEAF DEAL DEAN DEAR DEBT DECK DEED DEEM DEEP DEER DEFT DEFY DELI DEMO DENT DENY DESK DEWY DIAL DICE DIET DIME DINE DIRE DIRT DISC DISH DISK DIVE DOCK DOLE DOLL DOME DONE DOOM DOOR DOPE DORM DOSE DOTE DOVE DOWN DOZE DRAB DRAG DRAM DRAW DREW DRIP DROP DRUG DRUM DUAL DUCK DUCT DUEL DUET DUKE DULL DUMB DUMP DUNE DUSK DUST DUTY EACH EARL EARN EASE EAST EASY EAVE ECHO ECRU EDDY EDGE EDGY EDIT ELSE EMIR EMIT ENVY EPIC ETCH EURO EVEN EVER EVIL EXAM EXIT FACE FACT FADE FAIL FAIR FAKE FALL FAME FANG FARE FARM FAST FATE FAWN FEAR FEAT FEED FEEL FEET FELL FELT FEND FERN FEST FEUD FILE FILL FILM FIND FINE FIRE FIRM FISH FIST FIVE FIZZ FLAG FLAP FLAT FLAW FLAX FLEA FLED FLEE FLEW FLEX FLIP FLIT FLOG FLOP FLOW FLUE FLUX FOAL FOAM FOIL FOLD FOLK FOND FONT FOOD FOOL FOOT FORD FORE FORK FORM FORT FOUL FOUR FOWL FRAY FREE FRET FROG FROM FUEL FULL FUME FUND FUNK FURY FUSE FUSS FUZZ GAIN GAIT GALA GALE GALL GAME GANG GAPE GARB GASH GASP GATE GAVE GAZE GEAR GEEK GENE GENT GERM GIFT GILD GILL GILT GIRL GIST GIVE GLAD GLEE GLEN GLIB GLOB GLOW GLUE GLUM GLUT GNAT GNAW GOAD GOAL GOAT GOLD GOLF GONE GONG GOOD GOOF GORE GOWN GRAB GRAD GRAM GRAY GREW GREY GRID GRIM GRIN GRIP GRIT GROW GRUB GULF GULL GULP GURU GUSH GUST HACK HAIL HAIR HALE HALF HALL HALO HALT HAND HANG HARD HARE HARK HARM HARP HART HASH HATE HAUL HAVE HAWK HAZE HAZY HEAD HEAL HEAP HEAR HEAT HEED HEEL HEFT HEIR HELD HELL HELM HELP HERB HERD HERE HERO HIDE HIGH HIKE HILL HILT HIND HINT HIRE HISS HIVE HOAX HOLD HOLE HOLY HOME HONE HONK HOOD HOOF HOOK HOOP HOOT HOPE HORN HOSE HOST HOUR HOWL HUFF HUGE HULK HULL HUMP HUNG HUNK HUNT HURL HURT HUSH HUSK HYMN HYPE IBIS ICED ICON IDEA IDLE IDLY IDOL INCH INFO INKY INTO IOTA IRIS IRON ISLE ITCH ITEM JACK JADE JAIL JAMB JAZZ JEAN JEEP JEER JERK JEST JILT JINX JIVE JOIN JOKE JOLT JOWL JUDO JUMP JUNE JUNK JURY JUST JUTE KALE KEEL KEEN KEEP KELP KEPT KICK KILL KILN KILO KILT KIND KING KINK KISS KITE KIWI KNEE KNEW KNIT KNOB KNOT KNOW LACE LACK LADY LAID LAIN LAIR LAKE LAMB LAME LAMP LAND LANE LANK LARD LARK LASH LASS LAST LATE LATH LAUD LAVA LAWN LAZE LAZY LEAD LEAF LEAK LEAN LEAP LEER LEFT LEND LENS LENT LESS LEST LEVY LIAR LICE LICK LIED LIEN LIEU LIFE LIFT LIKE LILT LILY LIMB LIME LIMP LINE LING LINK LINT LION LISP LIST LIVE LOAD LOAF LOAM LOAN LOBE LOCH LOCK LOFT LOGO LOIN LONE LONG LOOK LOOM LOON LOOP LOOT LOPE LORD LORE LOSE LOSS LOST LOUD LOVE LUCK LULL LUMP LUNG LURE LURK LUSH LUST LUTE LYNX LYRE MACE MADE MAGE MAID MAIL MAIM MAIN MAKE MALE MALL MALT MAMA MANE MARE MARK MASH MASK MASS MAST MATE MATH MAUL MAZE MEAL MEAN MEAT MEEK MEET MELD MELT MEMO MEND MENU MERE MESA MESH MESS MICA MICE MILD MILE MILK MILL MIME MIND MINE MINI MINK MINT MIRE MISS MIST MITE MITT MOAN MOAT MOCK MODE MOLD MOLE MOLT MONK MOOD MOON MOOR MOPE MORE MORN MOSS MOST MOTE MOTH MOVE MOWN MUCH MUCK MUFF MULE MULL MUSE MUSH MUSK MUST MUTE MUTT MYTH NAIL NAME NAPE NAVY NEAR NEAT NECK NEED NEON NERD NEST NEWS NEWT NEXT NICE NICK NIGH NINE NODE NOEL NOIR NOOK NOON NORM NOSE NOSY NOTE NOUN NOVA NUDE NUKE NULL NUMB OATH OBEY OBOE ODDS ODOR OGLE OGRE OILY OKAY OKRA OMEN OMIT ONCE ONLY ONTO ONYX OOZE OPAL OPEN OPUS ORAL ORCA OTTO OUCH OURS OUST OVAL OVEN OVER OXEN PACE PACK PACT PAGE PAID PAIL PAIN PAIR PALE PALL PALM PANE PANG PANT PAPA PARE PARK PART PASS PAST PATE PATH PAVE PAWN PEAK PEAL PEAR PEAT PECK PEEK PEEL PEEP PEER PELT PERK PERM PERT PESO PEST PIER PIKE PILE PILL PINE PING PINK PINT PIPE PITA PITH PITY PLAN PLAY PLEA PLED PLOD PLOP PLOT PLOW PLOY PLUG PLUM PLUS POEM POET POKE POLE POLL POLO POMP POND PONY POOL POOR POPE PORE PORK PORT POSE POSH POST POUR POUT PRAY PREP PREY PRIM PROD PROM PROP PROW PUCK PUFF PULL PULP PUMA PUMP PUNK PUNT PUNY PUPA PURE PURL PURR PUSH PUTT PYRE QUAD QUAY QUIZ RACE RACK RAFT RAGE RAID RAIL RAIN RAKE RAMP RANG RANK RANT RARE RASH RASP RATE RAVE RAZE READ REAL REAM REAP REAR REDO REED REEF REEK REEL REIN RELY REND RENT REST RICE RICH RIDE RIFE RIFF RIFT RILE RIME RIND RING RINK RIOT RIPE RISE RISK RITE ROAD ROAM ROAN ROAR ROBE ROCK RODE ROLE ROLL ROMP ROOF ROOK ROOM ROOT ROPE ROSY ROTE ROVE RUBY RUCK RUDE RUFF RUIN RULE RUMP RUNE RUNG RUNT RUSE RUSH RUST SAFE SAGA SAGE SAID SAIL SAKE SALE SALT SAME SAND SANE SANG SANK SASH SAVE SAWN SCAB SCAM SCAN SCAR SCAT SCOW SCUM SEAL SEAM SEAR SEAT SECT SEED SEEK SEEM SEEN SEEP SEER SELF SELL SEND SENT SERF SETT SEWN SHAD SHAG SHAM SHED SHIM SHIN SHIP SHOD SHOE SHOO SHOP SHOT SHOW SHUN SHUT SICK SIDE SIFT SIGH SIGN SILK SILL SILO SILT SINE SING SINK SIRE SITE SIZE SKID SKIM SKIN SKIP SKIT SLAB SLAG SLAM SLAP SLAT SLAW SLAY SLED SLEW SLID SLIM SLIP SLIT SLOB SLOG SLOP SLOT SLOW SLUG SLUM SLUR SMOG SMUG SNAG SNAP SNIP SNOB SNOW SNUB SNUG SOAK SOAP SOAR SOCK SODA SOFA SOFT SOIL SOLD SOLE SOLO SOME SONG SOON SOOT SORE SORT SOUL SOUP SOUR SOWN SPAM SPAN SPAR SPAT SPED SPEW SPIN SPIT SPOT SPRY SPUD SPUN SPUR STAB STAG STAR STAY STEM STEP STEW STIR STOP STOW STUB STUD STUN SUCH SUCK SUDS SUIT SULK SUMO SUMP SUNG SUNK SURE SURF SWAB SWAG SWAM SWAN SWAP SWAT SWAY SWIG SWIM SWUM SYNC TABS TACK TACO TACT TAIL TAKE TALC TALE TALK TALL TAME TAMP TANG TANK TAPE TARE TARN TART TASK TAUT TAXI TEAK TEAL TEAM TEAR TEAT TECH TEEM TEEN TELL TEMP TEND TENT TERM TERN TEST TEXT THAN THAT THAW THEE THEM THEN THEY THIN THIS THOU THUD THUG THUS TICK TIDE TIDY TIED TIER TIFF TILE TILL TILT TIME TINE TINT TINY TIPI TIRE TOAD TOFU TOGA TOIL TOLD TOLL TOMB TOME TONE TONG TONY TOOK TOOL TOOT TOPE TORE TORN TORT TOSS TOTE TOUR TOUT TOWN TRAM TRAP TRAY TREE TREK TRIG TRIM TRIO TRIP TROD TROT TRUE TUBA TUBE TUCK TUFT TUNA TUNE TURF TURN TUSK TWIG TWIN TWIT TYPE TYPO TYRE UGLY ULNA UNDO UNIT UNTO UPON URGE URSA USED USER VAIN VALE VARY VASE VAST VEAL VEER VEIL VEIN VEND VENT VERB VERY VEST VETO VIAL VIBE VICE VIEW VILE VINE VIOL VISA VISE VOID VOLE VOLT VOTE WADE WAFT WAGE WAIF WAIL WAIN WAIT WAKE WALE WALK WALL WAND WANE WANT WARD WARE WARM WARN WARP WART WARY WASH WASP WATT WAVE WAVY WAXY WEAK WEAL WEAN WEAR WEED WEEK WEEP WEFT WEIR WELD WELL WELT WEND WENT WEPT WERE WEST WHAM WHAT WHEN WHET WHEY WHIM WHIP WHIR WHIT WHIZ WHOA WHOM WICK WIDE WIFE WILD WILE WILL WILT WILY WIMP WIND WINE WING WINK WIPE WIRE WIRY WISE WISH WISP WITH WOKE WOLF WOMB WONT WOOD WOOF WOOL WORD WORE WORK WORM WORN WOVE WRAP WREN WRIT YARD YARN YAWN YEAH YEAR YELL YELP YETI YOGA YOKE YORE YOUR YULE ZEAL ZERO ZEST ZINC ZING ZONE ZOOM').split(' ');
  var el = { steps: root.querySelector('[data-wl-steps]'), hints: root.querySelector('[data-wl-hints]'), time: root.querySelector('[data-wl-time]'), best: root.querySelector('[data-wl-best]'), label: root.querySelector('[data-wl-label]'), start: root.querySelector('[data-wl-start]'), target: root.querySelector('[data-wl-target]'), chain: root.querySelector('[data-wl-chain]'), form: root.querySelector('[data-wl-form]'), input: root.querySelector('[data-wl-input]'), add: root.querySelector('[data-wl-add]'), msg: root.querySelector('[data-wl-msg]'), undo: root.querySelector('[data-wl-undo]'), hint: root.querySelector('[data-wl-hint]'), restart: root.querySelector('[data-wl-restart]'), newBtn: root.querySelector('[data-wl-new]'), overlay: root.querySelector('[data-wl-overlay]'), modes: Array.prototype.slice.call(root.querySelectorAll('[data-wl-mode]')) };
  var HINT_MAX = 3;
  var W4 = new Set(), PAT = new Map(), S = null, stats = { best: null }, statsDay = -1, ready = false, runSince = 0, tick = 0;
  function decode(enc) { var tokBy = {}, i; for (i = 0; i < TOKENS.length; i++) tokBy[ALPHA.charAt(i)] = TOKENS[i]; var out = [], prev = '', cur = ''; for (i = 0; i < enc.length; i++) { var ch = enc.charAt(i); if (ch >= '0' && ch <= '7') { if (cur) { out.push(cur); prev = cur; } cur = prev.slice(0, ch.charCodeAt(0) - 48); } else if (tokBy[ch]) cur += tokBy[ch]; else cur += ch; } if (cur) out.push(cur); return out; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
  function todayDay() { var d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); }
  function dayNo() { return todayDay() - DAY0 + 1; }
  function neighbors(w) { var out = {}, i; for (i = 0; i < 4; i++) { var key = w.slice(0, i) + '_' + w.slice(i + 1), list = PAT.get(key); if (list) for (var k = 0; k < list.length; k++) if (list[k] !== w) out[list[k]] = 1; } return Object.keys(out); }
  function bfs(from, to) {
    if (from === to) return [from];
    var q = [from], prev = {}; prev[from] = null;
    while (q.length) {
      var cur = q.shift();
      if (cur === to) break;
      var nb = neighbors(cur);
      for (var i = 0; i < nb.length; i++) if (!(nb[i] in prev)) { prev[nb[i]] = cur; q.push(nb[i]); }
    }
    if (!(to in prev)) return null;
    var path = [], p = to; while (p) { path.unshift(p); p = prev[p]; }
    return path;
  }
  function ladderFor(seed) {
    var rnd = UP.daily.rng('word-ladder:ladder:' + seed), list = COMMON.filter(function (w, i, a) { return a.indexOf(w) === i && W4.has(w); });
    for (var tries = 0; tries < 40; tries++) {
      var start = list[Math.floor(rnd() * list.length)];
      // BFS levels from start until depth 4-5
      var dist = {}; dist[start] = 0; var q = [start], far = [];
      while (q.length) { var cur = q.shift(), d = dist[cur]; if (d >= 5) continue; var nb = neighbors(cur); for (var i = 0; i < nb.length; i++) if (!(nb[i] in dist)) { dist[nb[i]] = d + 1; q.push(nb[i]); if (d + 1 >= 4) far.push(nb[i]); } }
      if (far.length >= 4) return { start: start, target: far[Math.floor(rnd() * far.length)] };
    }
    return { start: 'COLD', target: 'WARM' };
  }
  var ladderCache = new Map(), ladderPool = [], poolScheduled = false;
  function cachedLadder(seed) {
    var hit = ladderCache.get(seed);
    if (hit) return hit;
    var L = ladderFor(seed);
    if (ladderCache.size > 24) ladderCache.clear();
    ladderCache.set(seed, L);
    return L;
  }
  /* Build practice ladders during idle time so New ladder / Play practice never blocks. */
  function refillPool() {
    if (poolScheduled || ladderPool.length >= 4 || document.hidden) return;
    poolScheduled = true;
    var run = function () {
      poolScheduled = false;
      if (document.hidden || ladderPool.length >= 4) return;
      var seed = Math.floor(Math.random() * 1e9) + 1;
      ladderPool.push({ seed: seed, ladder: cachedLadder(seed) });
      refillPool();
    };
    if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 1500 });
    else setTimeout(run, 70);
  }
  function freshSub(mode, start, target, day, seed) { return { start: start, target: target, day: day || 0, seed: seed || 0, chain: [start], hints: 0, elapsed: 0, started: false, done: false, dismissed: false, undosLeft: UP.UNDO_MAX || 3 }; }
  function cur() { return S[S.mode]; }
  function save() { if (S) store.set('state', S); }
  function validSub(s, mode) {
    if (!s || typeof s.start !== 'string' || typeof s.target !== 'string' || !Array.isArray(s.chain) || s.chain.length < 1) return false;
    if (s.chain[0] !== s.start) return false;
    if (mode === 'daily' && s.day !== todayDay()) return false;
    return W4.has(s.start) && W4.has(s.target);
  }
  function load() {
    var raw = store.get('state', null), st = { v: 1, mode: raw && raw.mode === 'practice' ? 'practice' : 'daily', daily: null, practice: null };
    if (raw && raw.daily && validSub(raw.daily, 'daily')) st.daily = raw.daily;
    if (raw && raw.practice && validSub(raw.practice, 'practice')) st.practice = raw.practice;
    if (st.mode === 'practice' && !st.practice) st.mode = 'daily';
    [st.daily, st.practice].forEach(function (sub) {
      if (!sub) return;
      if (typeof sub.undosLeft !== 'number' || sub.undosLeft < 0 || sub.undosLeft > 3) sub.undosLeft = UP.UNDO_MAX || 3;
      if (typeof sub.dismissed !== 'boolean') sub.dismissed = false;
      if (typeof sub.hints !== 'number' || !isFinite(sub.hints) || sub.hints < 0) sub.hints = 0;
      else sub.hints = Math.min(HINT_MAX, Math.floor(sub.hints));
    });
    S = st; stats = store.get('stats', { best: null }); if (!stats || typeof stats !== 'object') stats = { best: null };
    statsDay = Number(store.get('statsDay', -1)); if (!isFinite(statsDay) || statsDay % 1 !== 0) statsDay = -1;
    save();
  }
  function paintPending() {
    el.label.textContent = 'Preparing today\'s ladder…';
    el.start.textContent = '\u2013'; el.target.textContent = '\u2013';
    el.steps.textContent = '0'; el.hints.textContent = '0'; el.time.textContent = '0:00';
    el.input.disabled = true; el.add.disabled = true; el.hint.disabled = true; el.restart.disabled = true;
    UP.undoUi(el.undo, UP.UNDO_MAX || 3, false, true);
    if (el.newBtn) { el.newBtn.hidden = S.mode !== 'practice'; el.newBtn.disabled = true; }
    el.modes.forEach(function (b) { var on = b.getAttribute('data-wl-mode') === S.mode; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
    setMsg('Preparing today\'s ladder…');
  }
  function bootPaint() {
    if (cur().started && !cur().done) runSince = now();
    paint();
    setMsg('Turn ' + cur().start + ' into ' + cur().target + ' one letter at a time.');
    if (cur().done && !cur().dismissed) setTimeout(showAgain, 0);
    refillPool();
  }
  /* Build the daily ladder after the first paint instead of blocking load. */
  function finishDaily() {
    if (!S.daily) {
      var seed = UP.daily.seedInt('word-ladder:daily:' + dayNo()), L = cachedLadder(seed);
      S.daily = freshSub('daily', L.start, L.target, todayDay(), seed);
      save();
    }
    ready = true;
    bootPaint();
  }
  function now() { return performance.now ? performance.now() : Date.now(); }
  function elapsed() { var s = cur(); return s.elapsed + (runSince ? now() - runSince : 0); }
  function fmt(ms) { return UP.fmt.time(Math.floor(ms / 1000)); }
  function setMsg(t) { el.msg.textContent = t || ''; }
  function paintHud() {
    var s = cur();
    el.steps.textContent = String(s.chain.length - 1); el.hints.textContent = String(s.hints); el.time.textContent = fmt(elapsed()); el.best.textContent = stats.best === null ? '\u2013' : stats.best + ' step' + (stats.best === 1 ? '' : 's');
    el.modes.forEach(function (b) { var on = b.getAttribute('data-wl-mode') === S.mode; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
    el.label.textContent = S.mode === 'daily' ? 'Daily No. ' + dayNo() + ' · change one letter per step' : 'Practice · change one letter per step';
    el.start.textContent = s.start; el.target.textContent = s.target;
    var hintsLeft = Math.max(0, HINT_MAX - (s.hints || 0));
    el.input.disabled = s.done || !ready; el.add.disabled = s.done || !ready; el.hint.disabled = s.done || !ready || hintsLeft <= 0; el.restart.disabled = !s.started && s.chain.length === 1 && !s.done;
    el.hint.textContent = 'Hint (' + hintsLeft + ')';
    el.hint.setAttribute('aria-label', hintsLeft > 0 ? 'Hint, ' + hintsLeft + ' left for this ladder' : 'Hint, no hints left for this ladder');
    UP.undoUi(el.undo, s.undosLeft, s.chain.length > 1, s.done);
    if (el.newBtn) { el.newBtn.hidden = S.mode !== 'practice'; el.newBtn.disabled = S.mode !== 'practice' || s.done || !ready; }
  }
  function paintChain() {
    var s = cur(); el.chain.replaceChildren();
    s.chain.forEach(function (w, i) {
      var li = document.createElement('li'); li.className = 'wl-rung' + (i === 0 ? ' is-start' : '') + (w === s.target ? ' is-target' : '') + (i === s.chain.length - 1 && i > 0 ? ' is-last' : '');
      li.textContent = w; if (i > 0) { var a = document.createElement('span'); a.textContent = '→'; a.setAttribute('aria-hidden', 'true'); li.insertBefore(a, li.firstChild); } el.chain.appendChild(li);
    });
  }
  function paint() { paintHud(); paintChain(); }
  function tickFn() { if (!S) return; if (runSince) el.time.textContent = fmt(elapsed()); }
  setInterval(tickFn, 500);
  function startTimer() { if (!runSince) { runSince = now(); } }
  function stopTimer() { if (runSince) { var s = cur(); s.elapsed += now() - runSince; runSince = 0; } }
  function submit() {
    if (!ready) return; var s = cur(); if (s.done) return;
    var w = el.input.value.trim().toUpperCase().replace(/[^A-Z]/g, ''); el.input.value = '';
    if (!w) return;
    if (w.length !== 4) { setMsg('Every rung must be exactly four letters.'); UP.sfx('bad'); return; }
    if (!W4.has(w)) { setMsg(w + ' is not in the word list.'); UP.sfx('bad'); return; }
    var last = s.chain[s.chain.length - 1], diff = 0;
    for (var i = 0; i < 4; i++) if (w[i] !== last[i]) diff++;
    if (diff !== 1) { setMsg(w + ' changes ' + diff + ' letters from ' + last + '. Change exactly one.'); UP.sfx('bad'); return; }
    if (s.chain.indexOf(w) !== -1) { setMsg(w + ' is already on the ladder.'); UP.sfx('bad'); return; }
    if (!s.started) { s.started = true; runSince = now(); }
    s.chain.push(w); UP.sfx('ok'); save();
    if (w === s.target) { win(); return; }
    var steps = s.chain.length - 1;
    paint(); setMsg(w + ' added. ' + steps + ' step' + (steps === 1 ? '' : 's') + ' so far. Reach ' + s.target + '.');
  }
  function win() {
    var s = cur(); stopTimer(); s.done = true; s.dismissed = false; var steps = s.chain.length - 1;
    if (stats.best === null || steps < stats.best) { stats.best = steps; store.set('stats', stats); }
    if (S.mode === 'daily' && statsDay !== todayDay()) { statsDay = todayDay(); store.set('statsDay', statsDay); }
    save(); paint(); UP.sfx('win'); setMsg('Ladder complete in ' + steps + ' step' + (steps === 1 ? '' : 's') + '.');
    var secs = fmt(s.elapsed), path = bfs(s.start, s.target);
    UP.result({ mount: el.overlay, kicker: S.mode === 'daily' ? 'Daily No. ' + dayNo() : 'Practice', title: 'Ladder complete.', text: s.start + ' to ' + s.target + ' in ' + steps + ' steps with ' + s.hints + ' hint' + (s.hints === 1 ? '' : 's') + '. Shortest possible: ' + (path ? path.length - 1 : '?') + '.', stats: [['Steps', String(steps)], ['Shortest', path ? String(path.length - 1) : '?'], ['Hints', String(s.hints)], ['Time', secs]], actions: [{ id: 'again', label: S.mode === 'daily' ? 'Play practice' : 'New ladder', kind: 'primary' }, { id: 'close', label: 'View ladder', kind: 'ghost' }] }).then(function (id) { if (id === 'again') { if (S.mode === 'daily') startPractice(); else newPractice(); } else { s.dismissed = true; save(); el.overlay.replaceChildren(); } });
  }
  function hint() {
    if (!ready) return; var s = cur(); if (s.done) return;
    if ((s.hints || 0) >= HINT_MAX) { setMsg('No hints left for this ladder (max ' + HINT_MAX + ').'); UP.sfx('bad'); return; }
    var last = s.chain[s.chain.length - 1], path = bfs(last, s.target);
    if (!path || path.length < 2) { setMsg('No route found from here. Try Undo.'); return; }
    s.hints++; if (!s.started) { s.started = true; runSince = now(); }
    el.input.value = path[1]; save(); paint(); setMsg('Hint: the next step is ' + path[1] + '. Press Enter or Add to use it.');
    el.input.focus();
  }
  function undo() { if (!ready || !cur()) return; var s = cur(); if (s.chain.length <= 1 || s.done) return; if (s.undosLeft <= 0) { setMsg('No undos left for this ladder (max 3).'); return; } s.undosLeft--; s.chain.pop(); UP.sfx('tap'); save(); paint(); setMsg('Removed the last step. ' + s.undosLeft + ' undo' + (s.undosLeft === 1 ? '' : 's') + ' left.'); }
  function restart() { if (!ready || !cur()) return; var s = cur(); s.chain = [s.start]; s.hints = 0; s.elapsed = 0; s.started = false; s.done = false; s.dismissed = false; s.undosLeft = UP.UNDO_MAX || 3; runSince = 0; el.overlay.replaceChildren(); save(); paint(); setMsg('Ladder reset. Start from ' + s.start + '.'); }
  function startPractice() { stopTimer(); S.mode = 'practice'; el.overlay.replaceChildren(); if (!S.practice || S.practice.done) newPractice(); else { runSince = S.practice.started && !S.practice.done ? now() : 0; save(); paint(); setMsg('Pick up where you left off.'); } }
  function newPractice() {
    el.overlay.replaceChildren();
    var item = ladderPool.length ? ladderPool.shift() : null;
    var seed = item ? item.seed : Math.floor(Math.random() * 1e9) + 1, L = item ? item.ladder : cachedLadder(seed);
    S.mode = 'practice'; S.practice = freshSub('practice', L.start, L.target, 0, seed); runSince = 0; save(); paint(); setMsg('Turn ' + L.start + ' into ' + L.target + ' one letter at a time.');
    refillPool();
  }
  function setMode(m) {
    if (m === 'practice') startPractice();
    else { stopTimer(); S.mode = 'daily'; runSince = cur().started && !cur().done ? now() : 0; save(); el.overlay.replaceChildren(); paint(); if (cur().done) { if (cur().started && !cur().dismissed) setTimeout(showAgain, 0); } else setMsg('Turn ' + cur().start + ' into ' + cur().target + ' one letter at a time.'); }
  }
  function showAgain() {
    var s = cur(), steps = s.chain.length - 1, path = bfs(s.start, s.target);
    UP.result({ mount: el.overlay, kicker: 'Daily No. ' + dayNo(), title: 'Ladder complete.', text: s.start + ' to ' + s.target + ' in ' + steps + ' steps with ' + s.hints + ' hint' + (s.hints === 1 ? '' : 's') + '.', stats: [['Steps', String(steps)], ['Shortest', path ? String(path.length - 1) : '?'], ['Hints', String(s.hints)], ['Time', fmt(s.elapsed)]], actions: [{ id: 'again', label: 'Play practice', kind: 'primary' }, { id: 'close', label: 'View ladder', kind: 'ghost' }] }).then(function (id) { if (id === 'again') startPractice(); else { s.dismissed = true; save(); el.overlay.replaceChildren(); } });
  }
  el.form.addEventListener('submit', function (e) { e.preventDefault(); submit(); });
  el.undo.addEventListener('click', undo); el.hint.addEventListener('click', hint); el.restart.addEventListener('click', restart);
  if (el.newBtn) el.newBtn.addEventListener('click', function () { UP.sfx('tap'); newPractice(); });
  el.modes.forEach(function (b) { b.addEventListener('click', function () { setMode(b.getAttribute('data-wl-mode')); }); });
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY' || (t && t.isContentEditable)) return;
    if (!(t === document.body || t === document.documentElement || (t && t.closest && t.closest('[data-game="word-ladder"]')))) return;
    if (el.overlay.childElementCount) return;
    if (e.key === 'z' || e.key === 'Z') { e.preventDefault(); undo(); }
  });
  window.addEventListener('pagehide', function () { if (S && runSince) { cur().elapsed += now() - runSince; runSince = 0; save(); } });
  document.addEventListener('visibilitychange', function () {
    if (!S || !ready || !cur()) return;
    if (document.hidden) {
      if (runSince) { cur().elapsed += now() - runSince; runSince = 0; save(); }
    } else if (cur().started && !cur().done && !runSince) {
      runSince = now();
    }
  });
  window.__wl = { get state() { return S; }, submit: submit, hint: hint, undo: undo, restart: restart, path: function (a, b) { return bfs(a || cur().chain[cur().chain.length - 1], b || cur().target); }, setMode: setMode };
  fetch(DATA_URL).then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); }).then(function (d) {
    if (!d || typeof d.w !== 'string') throw new Error('bad');
    decode(d.w).forEach(function (w) { if (w.length !== 4) return; var u = w.toUpperCase(); W4.add(u); for (var i = 0; i < 4; i++) { var k = u.slice(0, i) + '_' + u.slice(i + 1), arr = PAT.get(k); if (!arr) { arr = []; PAT.set(k, arr); } arr.push(u); } });
    ready = false; load();
    if (S.daily) { ready = true; bootPaint(); }
    else { paintPending(); setTimeout(finishDaily, 0); }
  }).catch(function () { setMsg('Could not load the word list.'); el.add.disabled = true; });
})();
