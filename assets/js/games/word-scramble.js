/* Word Scramble · 1UP word game (category: word).
   Rules implemented: a game is 10 rounds drawn without repeats from a 63-word pool. Each round
   shows a word's letters shuffled (never in the original order) plus its clue and category.
   Correct answer = round((100 + speed bonus) × streak multiplier − 25 × hints used on that word),
   where the speed bonus is max(0, 50 − 2 × seconds since the round appeared) and the multiplier is
   1 + 0.25 × min(streak before the word, 4) → ×1, ×1.25, ×1.5, ×1.75, ×2. Wrong answers can be
   retried. Hint (−25) reveals the word's next letter from the left; a game run gets at most 3
   hints total across all ten words (spent hints stay spent across undo, skip and reload). Skip
   forfeits the round and resets the streak. Best score is saved; the round in progress survives a
   reload and the clock pauses while the tab is hidden.
   References: unscramble/word-jumble rules have no single governing body; scoring follows the
   usual timed-round conventions (base + time bonus + streak multiplier) as in newspaper and
   casual word-jumble puzzles. */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="word-scramble"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('word-scramble');

  var TOTAL = 10;
  var MAX_HINTS = 3;
  var CATS = ['Animals', 'Food & Drink', 'Science & Nature', 'General Knowledge'];
  /* [word, clue, category index]. A–Z only, 4–9 letters, 300 words in total. */
  var WORDS = [
    ['PENGUIN', 'Black-and-white seabird that cannot fly', 0],
    ['DOLPHIN', 'Marine mammal that leaps in pods and clicks to hunt', 0],
    ['GIRAFFE', 'Tallest land animal', 0],
    ['KANGAROO', 'Hopping Australian marsupial', 0],
    ['ELEPHANT', 'Largest land animal, with a trunk', 0],
    ['OCTOPUS', 'Eight-armed sea creature with three hearts', 0],
    ['CHEETAH', 'Fastest land animal on short sprints', 0],
    ['LEOPARD', 'Spotted big cat that rests in trees', 0],
    ['TORTOISE', 'Slow land reptile with a domed shell', 0],
    ['HEDGEHOG', 'Small spiny mammal that rolls into a ball', 0],
    ['SQUIRREL', 'Bushy-tailed rodent that buries nuts', 0],
    ['BUTTERFLY', 'Insect that emerges from a chrysalis', 0],
    ['CROCODILE', 'Large river reptile with powerful jaws', 0],
    ['KOALA', 'Sleepy marsupial that eats eucalyptus leaves', 0],
    ['ZEBRA', 'Striped African relative of the horse', 0],
    ['PELICAN', 'Waterbird with a large throat pouch', 0],
    ['FALCON', 'Fast bird of prey trained for hunting', 0],
    ['SALMON', 'River fish that swims upstream to spawn', 0],
    ['OTTER', 'Playful river mammal that floats on its back', 0],
    ['CAMEL', 'Desert mammal with a humped back', 0],
    ['WALRUS', 'Tusked Arctic mammal with whiskers', 0],
    ['AVOCADO', 'Green fruit often mashed into guacamole', 1],
    ['CINNAMON', 'Warm spice made from tree bark', 1],
    ['SPAGHETTI', 'Long thin pasta served with sauce', 1],
    ['CHOCOLATE', 'Sweet treat made from cocoa beans', 1],
    ['PINEAPPLE', 'Tropical fruit with a spiky crown', 1],
    ['PORRIDGE', 'Breakfast dish of oats boiled in milk or water', 1],
    ['BROCCOLI', 'Green vegetable related to cabbage', 1],
    ['PANCAKE', 'Flat batter cake often served with syrup', 1],
    ['MUSTARD', 'Yellow condiment made from a pungent seed', 1],
    ['NOODLES', 'Strips of dough served in soup or stir-fries', 1],
    ['YOGHURT', 'Fermented dairy food with live cultures', 1],
    ['PUMPKIN', 'Orange squash often carved at Halloween', 1],
    ['LEMONADE', 'Cold drink made from citrus juice, sugar and water', 1],
    ['CHEDDAR', 'Firm cheese from a county in Somerset', 1],
    ['RASPBERRY', 'Soft red berry made of small juicy segments', 1],
    ['CUCUMBER', 'Long green salad vegetable, mostly water', 1],
    ['BAGUETTE', 'Long crusty French loaf', 1],
    ['OMELETTE', 'Folded egg dish often filled with cheese or herbs', 1],
    ['TANGERINE', 'Small orange citrus fruit with easy-peel skin', 1],
    ['DUMPLING', 'Pocket of dough filled with meat or vegetables', 1],
    ['MARMALADE', 'Breakfast spread made from citrus fruit and peel', 1],
    ['GRAVITY', 'Force that pulls objects toward each other', 2],
    ['OXYGEN', 'Element number 8, the gas we breathe in', 2],
    ['VOLCANO', 'Mountain that can erupt with lava and ash', 2],
    ['ELECTRON', 'Negatively charged particle in an atom', 2],
    ['MAGNET', 'Object that attracts iron and has two poles', 2],
    ['MERCURY', 'Closest planet to the Sun, and a liquid metal', 2],
    ['TELESCOPE', 'Instrument used to view distant stars', 2],
    ['BACTERIA', 'Single-celled organisms, some cause illness', 2],
    ['ENERGY', 'Ability to do work, measured in joules', 2],
    ['CRYSTAL', 'Solid with an ordered repeating atomic pattern', 2],
    ['ORBIT', 'Curved path an object takes around a star', 2],
    ['FOSSIL', 'Preserved remains of ancient life in rock', 2],
    ['HYDROGEN', 'Lightest element, number 1 on the periodic table', 2],
    ['GLACIER', 'Slow-moving river of ice', 2],
    ['CANYON', 'Deep gorge carved by a river', 2],
    ['ECLIPSE', 'When one celestial body hides another', 2],
    ['COMET', 'Icy body that grows a glowing tail near the Sun', 2],
    ['NEUTRON', 'Neutral particle found in an atomic nucleus', 2],
    ['ISOTOPE', 'Atoms of an element with different neutron counts', 2],
    ['TSUNAMI', 'Huge ocean wave usually triggered by an earthquake', 2],
    ['SAVANNA', 'Grassland with scattered trees and grazing herds', 2],
    ['ABOUT', "Concerning; roughly", 3],
    ['ACRES', "Land units of 4,840 square yards", 3],
    ['ACTOR', "Performer in plays and films", 3],
    ['ADDED', "Included; summed", 3],
    ['AGENT', "Representative; secret operative", 3],
    ['AGREE', "See eye to eye", 3],
    ['ALARM', "Clock that wakes you; sudden fear", 3],
    ['ALERT', "Watchful; a warning", 3],
    ['ALIAS', "Assumed name", 3],
    ['ALIKE', "Similar to one another", 3],
    ['ALONG', "Beside; forward in a group", 3],
    ['ALTO', "Low female singing voice", 3],
    ['AMEND', "Revise a text or law", 3],
    ['AMPS', "Electrical current units, for short", 3],
    ['ANGLE', "Corner; point of view", 3],
    ['APART', "Separated; in pieces", 3],
    ['ARCH', "Curved doorway; playful", 3],
    ['AREAS', "Regions; zones", 3],
    ['ARENA', "Bullring or concert venue", 3],
    ['ARMED', "Carrying weapons", 3],
    ['ARMS', "Weapons; upper limbs", 3],
    ['ARRAY', "Impressive display; arrange in order", 3],
    ['ASIDE', "To one side; a stage whisper", 3],
    ['ASKED', "Posed a question", 3],
    ['ASSET', "Valuable thing or quality", 3],
    ['ATLAS', "Book of maps", 3],
    ['ATTIC', "Room under the roof", 3],
    ['AVOID', "Keep away from", 3],
    ['BEDS', "Places to sleep; flower plots", 3],
    ['BEEN', "Past participle of be", 3],
    ['BENT', "Not straight; determined", 3],
    ['BERM', "Grassy ledge beside a road or bank", 3],
    ['BYES', "Free passes to the next round", 3],
    ['CACHE', "Hidden supply; computer storage", 3],
    ['CAMP', "Tent site; kitsch style", 3],
    ['CAPE', "Headland; sleeveless cloak", 3],
    ['CARB', "Bread or pasta, for short", 3],
    ['CARGO', "Freight carried by ship or plane", 3],
    ['CAROL', "Joyful song, especially at Christmas", 3],
    ['CASK', "Small wooden barrel", 3],
    ['CHAP', "Fellow; crack in dry skin", 3],
    ['CHEF', "Cook in charge of a kitchen", 3],
    ['CHEST', "Ribcage; wooden box", 3],
    ['CHILE', "Santiago's country", 3],
    ['CHINA', "Country whose capital is Beijing; fine porcelain", 3],
    ['CHUB', "Plump freshwater fish", 3],
    ['CLEAR', "Easy to see; remove", 3],
    ['CLIP', "Fasten; short video excerpt", 3],
    ['CLOUD', "Sky fluff; remote storage", 3],
    ['CLUB', "Social group; a golf stick", 3],
    ['CONGO', "Central African country; river bordering Kinshasa", 3],
    ['COST', "Price; amount paid", 3],
    ['CRAB', "Sideways-walking crustacean", 3],
    ['CRAG', "Rugged rock face", 3],
    ['CRANE', "Tall wading bird; lifting machine", 3],
    ['CREAM', "Dairy topping; off-white", 3],
    ['CUSP', "Point of transition; pointed tip", 3],
    ['CYBER', "Relating to computers and networks", 3],
    ['DARE', "Challenge someone to act", 3],
    ['DEER', "Antlered woodland animal", 3],
    ['DELAY', "Postpone; a wait", 3],
    ['DEMO', "Sample recording or product trial", 3],
    ['DENSE', "Thick; tightly packed", 3],
    ['DRONE', "Buzzing flying robot", 3],
    ['DUAL', "Having two parts", 3],
    ['EASEL', "Painter\u2019s stand", 3],
    ['EDGES', "Rims; borders", 3],
    ['EELS', "Slippery river fish", 3],
    ['EERIE', "Uncanny and spooky", 3],
    ['ELSE', "Otherwise; in addition", 3],
    ['ENDED', "Finished; came to a close", 3],
    ['ENTER', "Go in; press the return key", 3],
    ['EYED', "Looked at; watched closely", 3],
    ['FAST', "Quick; abstain from food", 3],
    ['FEED', "Give food to", 3],
    ['FENCE', "Garden boundary; sport with foils", 3],
    ['FIAT', "Official decree", 3],
    ['FLAB', "Loose body fat", 3],
    ['FLUTE', "High-pitched wind instrument", 3],
    ['FORCE', "Strength; make someone do something", 3],
    ['FORE', "At the front; golf warning", 3],
    ['FORK', "Eating utensil with prongs; road split", 3],
    ['FREE', "Without cost; unrestrained", 3],
    ['FRET', "Worry; ridge on a guitar neck", 3],
    ['GERM', "Microbe; seed of an idea", 3],
    ['GIRLS', "Young females", 3],
    ['GLARE', "Harsh bright light; angry stare", 3],
    ['GLASS', "Drinking vessel; window pane", 3],
    ['GLEN', "Narrow valley", 3],
    ['GOSH', "Mild exclamation of surprise", 3],
    ['GRADE', "School mark; level or rank", 3],
    ['GRAM', "Metric unit of mass", 3],
    ['HABIT', "Routine behavior; nun's outfit", 3],
    ['HANDY', "Useful; close at hand", 3],
    ['HARP', "Stringed instrument with a frame", 3],
    ['HASH', "Chopped dish; the # symbol", 3],
    ['HAVEN', "Safe harbour", 3],
    ['HENS', "Female chickens", 3],
    ['HERON', "Long-legged wading bird", 3],
    ['HERS', "Belonging to that woman", 3],
    ['HIGH', "Far above; elated", 3],
    ['HINTS', "Subtle clues", 3],
    ['HIRED', "Employed; engaged for pay", 3],
    ['HOLE', "Opening; gap", 3],
    ['HORSE', "Animal ridden in races", 3],
    ['HOSE', "Flexible tube; stockings", 3],
    ['HUTS', "Small shelters", 3],
    ['IDEAL', "Perfect; a standard", 3],
    ['IDEAS', "Thoughts or suggestions", 3],
    ['INDEX', "Alphabetical list; forefinger", 3],
    ['INPUT', "Data entered into a computer; contribution", 3],
    ['INTER', "Bury in a grave", 3],
    ['INTRO', "Opening section, informally", 3],
    ['ISSUE', "Problem; release or distribute", 3],
    ['KEYS', "Door openers; piano levers", 3],
    ['KITE', "Windblown toy on a string", 3],
    ['LANCE', "Long spear; cut open with a blade", 3],
    ['LANDS', "Arrives by air; territories", 3],
    ['LATER', "Afterward; at a future time", 3],
    ['LATH', "Thin wooden strip", 3],
    ['LEASE', "Rental contract", 3],
    ['LEER', "Sly, unpleasant look", 3],
    ['LEES', "Sediment in wine", 3],
    ['LEMON', "Sour yellow citrus fruit", 3],
    ['LESS', "Smaller amount", 3],
    ['LEVEL', "Flat; a floor", 3],
    ['LINES', "Long marks; queues; verses", 3],
    ['LOADS', "Burdens; puts cargo on", 3],
    ['LOAF', "Bread shape; laze around", 3],
    ['LOCAL', "Nearby; a neighborhood pub", 3],
    ['LOOPS', "Circles of rope or film", 3],
    ['MACRO', "Large-scale; a computing shortcut", 3],
    ['MARSH', "Boggy wetland", 3],
    ['MELD', "Blend or combine", 3],
    ['MESS', "Untidy state; a soldier's meal", 3],
    ['MICRO', "Small-scale; prefix meaning tiny", 3],
    ['MINES', "Pits dug for coal; explosive devices", 3],
    ['MOAN', "Low groan of pain", 3],
    ['MORAL', "Lesson of a story", 3],
    ['MUSH', "Soft cereal; command to sled dogs", 3],
    ['NEED', "Require; a basic necessity", 3],
    ['NERD', "Bookish enthusiast", 3],
    ['NETS', "Mesh traps; catches fish", 3],
    ['ODES', "Lyric poems of praise", 3],
    ['OMEN', "Sign of things to come", 3],
    ['ORDER', "Arrangement; command to buy", 3],
    ['ORGAN', "Body part; church instrument", 3],
    ['OUTER', "Exterior; farther out", 3],
    ['PARTS', "Pieces; roles", 3],
    ['PAST', "Bygone times; beyond", 3],
    ['PELT', "Animal hide; throw repeatedly", 3],
    ['PERM', "Hairstyle treatment, for short", 3],
    ['PERT', "Lively and cheeky", 3],
    ['PESO', "Mexican or Philippine currency", 3],
    ['PEST', "Annoying nuisance", 3],
    ['PLAY', "Take part in a game; a stage drama", 3],
    ['POEMS', "Verses; literary works", 3],
    ['PORTS', "Harbors; left-side openings on ships", 3],
    ['POST', "Mail; upright pole", 3],
    ['PRESS', "Push; newspapers", 3],
    ['PRIME', "First-rate; a number divisible only by 1 and itself", 3],
    ['PUMPS', "Machines that move fluids; gym shoes", 3],
    ['RACES', "Competitions of speed; ethnic groups", 3],
    ['RADAR', "Detection system using radio waves", 3],
    ['RADIO', "Wireless receiver", 3],
    ['RANGE', "Extent; kitchen stove", 3],
    ['RANT', "Loud, angry tirade", 3],
    ['RATES', "Prices; scolds", 3],
    ['RATS', "Rodents; an exclamation of dismay", 3],
    ['REED', "Tall marsh grass; clarinet part", 3],
    ['RESET', "Set back to zero", 3],
    ['RIDER', "Person on horseback; added clause", 3],
    ['RIFLE', "Long gun; search through", 3],
    ['RIVAL', "Competitor; competing", 3],
    ['RIVER', "Flowing waterway", 3],
    ['ROLLS', "Bread buns; turns over", 3],
    ['ROSES', "Thorny fragrant flowers", 3],
    ['ROUGE', "Red cosmetic", 3],
    ['ROUTE', "Way or course", 3],
    ['RUSE', "Clever trick", 3],
    ['SALE', "Discounted event; act of selling", 3],
    ['SAVER', "One who rescues or economises", 3],
    ['SCAB', "Wound crust; strike breaker", 3],
    ['SCALE', "Weighing device; fish plates; range", 3],
    ['SCAN', "Read quickly; medical image", 3],
    ['SCENE', "Setting of a play; public spectacle", 3],
    ['SCOPE', "Range or extent; instrument for viewing", 3],
    ['SCRAP', "Small leftover bit", 3],
    ['SCUBA', "Gear for underwater diving, for short", 3],
    ['SENSE', "Ability to perceive; meaning", 3],
    ['SHAH', "Former Iranian monarch", 3],
    ['SHAME', "Embarrassment; a disgrace", 3],
    ['SHAPE', "Form; physical condition", 3],
    ['SHAVE', "Cut whiskers", 3],
    ['SHINE', "Give off light; polish", 3],
    ['SINCE', "From a past time; because", 3],
    ['SITE', "Location; position", 3],
    ['SLAB', "Thick flat piece of stone", 3],
    ['SLAT', "Thin strip of wood or metal", 3],
    ['SLEW', "A large number; killed", 3],
    ['SLIDE', "Slip along; a playground chute", 3],
    ['SLIT', "Narrow cut or opening", 3],
    ['SLOPE', "Inclined surface", 3],
    ['SLOT', "Narrow opening; a time in a schedule", 3],
    ['SLUR', "Insulting remark; speak unclearly", 3],
    ['SONAR', "Echo-based underwater detection", 3],
    ['SONG', "Melody with words", 3],
    ['SPAR', "Box lightly; a ship's pole", 3],
    ['SPEND', "Use money or time", 3],
    ['STARE', "Look fixedly", 3],
    ['STAY', "Remain; a holiday visit", 3],
    ['STEAM', "Water vapor; cooking method", 3],
    ['STRAP', "Narrow strip or band", 3],
    ['STRAY', "Wander off; a lost animal", 3],
    ['STYLE', "Fashion; manner of expression", 3],
    ['SUCH', "Of that kind", 3],
    ['SUPER', "Excellent; building caretaker, for short", 3],
    ['SURF', "Ocean waves; browse the web", 3],
    ['SUSHI', "Japanese rice and raw fish dish", 3],
    ['TARO', "Starchy tropical root", 3],
    ['TEAR', "Rip; a drop from the eye", 3],
    ['TEND', "Look after; lean toward", 3],
    ['TEXT', "Written message; book's main body", 3],
    ['THEM', "Those people", 3],
    ['THEME', "Central topic", 3],
    ['THESE', "Plural of this", 3],
    ['TILES', "Floor squares", 3],
    ['TIMES', "Multiplies; occasions", 3],
    ['TORE', "Ripped; past of tear", 3],
    ['TOTAL', "Whole amount", 3],
    ['TRADE', "Exchange; skilled occupation", 3],
    ['TRAIL', "Path; follow behind", 3],
    ['TRAY', "Serving flat", 3],
    ['TREE', "Tall woody plant", 3],
    ['TREK', "Long, arduous hike", 3],
    ['TREND', "General direction; fashion craze", 3],
    ['TRIPS', "Journeys; stumbles", 3],
  ];

  var el = {
    overlay: root.querySelector('[data-overlay]'),
    score: root.querySelector('[data-score]'),
    round: root.querySelector('[data-round]'),
    streak: root.querySelector('[data-streak]'),
    best: root.querySelector('[data-best]'),
    fresh: root.querySelector('[data-new]'),
    stage: root.querySelector('[data-stage]'),
    steps: root.querySelector('[data-steps]'),
    cat: root.querySelector('[data-cat]'),
    clue: root.querySelector('[data-clue]'),
    tiles: root.querySelector('[data-tiles]'),
    hintCells: root.querySelector('[data-hint-cells]'),
    form: root.querySelector('[data-form]'),
    input: root.querySelector('[data-input]'),
    check: root.querySelector('[data-check]'),
    hintBtn: root.querySelector('[data-hint-btn]'),
    hintsLeft: root.querySelector('[data-hints-left]'),
    skip: root.querySelector('[data-skip]'),
    msg: root.querySelector('[data-msg]'),
    status: root.querySelector('[data-status]'),
  };

  var best = Math.max(0, Math.floor(Number(store.get('best', 0)) || 0));
  var state = null;
  var bestAtStart = best;
  var roundStart = 0; // timestamp while the round clock runs; 0 while paused or stopped
  var advanceTimer = 0;
  var typeAhead = '';
  var resultToken = 0;
  var gameOver = false;

  /* ---------- helpers ---------- */
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function current() { return WORDS[state.order[state.round]]; }
  function word() { return current()[0]; }
  function nowElapsed() {
    return state.elapsed + (roundStart ? Math.max(0, Date.now() - roundStart) : 0);
  }
  function scramble(w) {
    var arr = w.split(''), out = w;
    for (var tries = 0; tries < 80 && out === w; tries++) {
      for (var i = arr.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      out = arr.join('');
    }
    if (out === w) out = w.slice(1) + w.charAt(0);
    return out;
  }
  function bump(node) {
    node.classList.remove('is-bump');
    void node.offsetWidth;
    node.classList.add('is-bump');
  }
  function setMsg(text, kind) {
    el.msg.textContent = text;
    el.msg.className = 'wsc-msg' + (kind ? ' is-' + kind : '');
  }
  function shakeInput() {
    el.input.classList.remove('is-bad');
    void el.input.offsetWidth;
    el.input.classList.add('is-bad');
  }
  function focusInput(select) {
    if (!state || state.phase !== 'playing') return;
    try { el.input.focus({ preventScroll: true }); } catch (e) { el.input.focus(); }
    if (select) { try { el.input.select(); } catch (e) {} }
  }

  /* ---------- render ---------- */
  function renderSteps() {
    el.steps.replaceChildren();
    var okN = 0, skipN = 0;
    for (var i = 0; i < TOTAL; i++) {
      var s = document.createElement('span');
      var res = state.results[i];
      s.className = 'wsc-step';
      if (res === 'ok') { s.classList.add('is-done'); s.textContent = '✓'; okN++; }
      else if (res === 'skip') { s.classList.add('is-skip'); s.textContent = '✕'; skipN++; }
      else if (i === state.round && state.phase !== 'done') { s.classList.add('is-now'); s.textContent = String(i + 1); }
      el.steps.appendChild(s);
    }
    el.steps.setAttribute('aria-label', 'Round progress: ' + okN + ' solved, ' + skipN + ' skipped, round ' + Math.min(TOTAL, state.round + 1) + ' of ' + TOTAL + '.');
  }

  function renderTiles() {
    var w = word();
    var seq = state.phase === 'playing' ? state.shuffled : w;
    el.tiles.replaceChildren();
    for (var i = 0; i < seq.length; i++) {
      var t = document.createElement('span');
      t.className = 'wsc-tile';
      if (state.phase === 'solved') t.classList.add('is-ok');
      else if (state.phase === 'skipped') t.classList.add('is-miss');
      t.textContent = seq.charAt(i);
      el.tiles.appendChild(t);
    }
    el.tiles.classList.toggle('is-done', state.phase !== 'playing');
    el.tiles.setAttribute('aria-label', state.phase === 'playing'
      ? 'Shuffled letters: ' + state.shuffled.split('').join(', ')
      : 'The word is ' + w.split('').join(', '));
  }

  function renderHintCells() {
    var w = word();
    var shown = state.phase === 'playing' ? state.hintsUsed : w.length;
    el.hintCells.replaceChildren();
    for (var i = 0; i < w.length; i++) {
      var c = document.createElement('span');
      c.className = 'wsc-hc';
      if (i < shown) {
        c.classList.add('is-on');
        if (state.phase === 'skipped') c.classList.add('is-miss');
        c.textContent = w.charAt(i);
      } else {
        c.textContent = '·';
      }
      el.hintCells.appendChild(c);
    }
  }

  function render() {
    var cur = current();
    var w = cur[0];
    var playing = state.phase === 'playing';
    el.score.textContent = UP.fmt.num(state.score);
    el.round.textContent = Math.min(TOTAL, state.round + 1) + '/' + TOTAL;
    el.streak.textContent = UP.fmt.num(state.streak);
    el.best.textContent = UP.fmt.num(best);
    el.cat.textContent = CATS[cur[2]];
    el.clue.textContent = cur[1];
    renderSteps();
    renderTiles();
    renderHintCells();
    var left = MAX_HINTS - Math.max(0, Math.floor(Number(state.hintsRun) || 0));
    el.hintsLeft.textContent = left + ' left';
    el.hintBtn.disabled = !playing || left <= 0;
    el.hintBtn.setAttribute('aria-label', left > 0 ? 'Hint, ' + left + ' left for this game, costs 25 points on this word' : 'Hint, no hints left for this game');
    el.skip.disabled = !playing;
    el.input.disabled = !playing;
    el.check.disabled = !playing;
    el.input.maxLength = w.length;
    el.input.classList.remove('is-bad');
    el.input.setAttribute('aria-label', 'Spell the ' + w.length + '-letter word');
  }

  /* ---------- persistence ---------- */
  function save() {
    store.set('best', best);
    if (!state) return;
    store.set('state', {
      order: state.order.slice(),
      round: state.round,
      score: state.score,
      streak: state.streak,
      results: state.results.slice(),
      totalMs: state.totalMs,
      hintsUsed: Math.min(MAX_HINTS, state.hintsUsed, state.hintsRun),
      hintsRun: state.hintsRun,
      elapsed: state.phase === 'playing' ? nowElapsed() : state.elapsed,
      shuffled: state.shuffled,
      phase: state.phase,
    });
  }

  /* ---------- clocks ---------- */
  function pauseClock() {
    if (roundStart) {
      state.elapsed = nowElapsed();
      roundStart = 0;
    }
  }
  function resumeClock() {
    if (state && !gameOver && state.phase === 'playing' && !roundStart) roundStart = Date.now();
  }

  /* ---------- game flow ---------- */
  function startRound(focus) {
    var cur = current();
    state.phase = 'playing';
    state.hintsUsed = 0;
    state.elapsed = 0;
    state.shuffled = scramble(cur[0]);
    roundStart = Date.now();
    el.input.value = typeAhead.slice(0, cur[0].length);
    typeAhead = '';
    setMsg('', '');
    render();
    save();
    if (focus) focusInput(false);
    el.status.textContent = 'Round ' + (state.round + 1) + ' of ' + TOTAL + '. ' + CATS[cur[2]] + '. ' + cur[0].length + ' letters. Clue: ' + cur[1] + '.';
  }

  function newGame(focus) {
    resultToken++;
    clearTimeout(advanceTimer);
    advanceTimer = 0;
    typeAhead = '';
    el.overlay.replaceChildren();
    gameOver = false;
    roundStart = 0;
    var idx = [];
    for (var i = 0; i < WORDS.length; i++) idx.push(i);
    for (var k = idx.length - 1; k > 0; k--) {
      var j = Math.floor(Math.random() * (k + 1));
      var t = idx[k]; idx[k] = idx[j]; idx[j] = t;
    }
    state = {
      order: idx.slice(0, TOTAL),
      round: 0,
      score: 0,
      streak: 0,
      results: ['', '', '', '', '', '', '', '', '', ''],
      totalMs: 0,
      hintsUsed: 0,
      hintsRun: 0,
      elapsed: 0,
      shuffled: '',
      phase: 'playing',
    };
    bestAtStart = best;
    startRound(focus);
  }

  function nextRound() {
    advanceTimer = 0;
    if (gameOver || !state) return;
    if (state.round + 1 >= TOTAL) { finish(); return; }
    state.round += 1;
    startRound(true);
  }

  function finish() {
    gameOver = true;
    typeAhead = '';
    state.phase = 'done';
    roundStart = 0;
    var okN = 0, skipN = 0;
    state.results.forEach(function (r) { if (r === 'ok') okN++; else if (r === 'skip') skipN++; });
    if (state.score > best) best = state.score;
    save();
    render();
    var newBest = state.score > bestAtStart;
    var title = okN === TOTAL ? 'Clean sweep.' : okN >= 8 ? 'Sharp work.' : okN >= 5 ? 'Solid run.' : okN >= 1 ? 'Good warm-up.' : 'Tough round.';
    UP.sfx(okN >= 5 ? 'win' : 'lose');
    el.status.textContent = 'Game complete. Score ' + state.score + '. ' + okN + ' of ' + TOTAL + ' words solved. Best ' + best + '.';
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: okN + ' of ' + TOTAL + ' solved',
      title: title,
      text: 'You solved ' + okN + ' of ' + TOTAL + ' words' + (skipN ? ' and skipped ' + skipN : '') + (newBest ? '. That is a new best score.' : '.'),
      stats: [
        ['Score', UP.fmt.num(state.score)],
        ['Correct', okN + ' / ' + TOTAL],
        ['Best', UP.fmt.num(best)],
        ['Hints used', String(state.hintsRun)],
      ],
      actions: [{ id: 'again', label: 'Play again', kind: 'primary' }],
    }).then(function () {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      newGame(true);
    });
  }

  function submitGuess() {
    if (gameOver || !state || overlayOpen() || state.phase !== 'playing') return;
    var w = word();
    var guess = el.input.value.toUpperCase().replace(/[^A-Z]/g, '');
    if (!guess) {
      setMsg('Type a word first.', 'bad');
      shakeInput();
      focusInput(false);
      return;
    }
    if (guess !== w) {
      UP.sfx('bad');
      setMsg('Not quite. Try again.', 'bad');
      shakeInput();
      el.status.textContent = 'Not quite. ' + guess + ' is not the word. Try again.';
      focusInput(true);
      return;
    }
    var elapsed = nowElapsed();
    var seconds = Math.floor(elapsed / 1000);
    var speed = Math.max(0, 50 - 2 * seconds);
    var mult = 1 + 0.25 * Math.min(state.streak, 4);
    var hints = state.hintsUsed;
    var points = Math.max(0, Math.round((100 + speed) * mult) - 25 * hints);
    state.elapsed = elapsed;
    roundStart = 0;
    state.totalMs += elapsed;
    state.score += points;
    state.streak += 1;
    if (state.score > best) best = state.score;
    state.results[state.round] = 'ok';
    state.phase = 'solved';
    save();
    render();
    bump(el.score);
    UP.sfx('ok');
    setMsg('Correct! +' + points + ' points', 'ok');
    el.status.textContent = 'Correct. The word was ' + w + '. Plus ' + points + ' points' +
      (hints ? ' after ' + hints + ' hint' + (hints === 1 ? '' : 's') : '') + '. Score ' + state.score + '.';
    clearTimeout(advanceTimer);
    advanceTimer = setTimeout(nextRound, 650);
  }

  function useHint() {
    if (gameOver || !state || overlayOpen() || state.phase !== 'playing') return;
    if (state.hintsRun >= MAX_HINTS) return;
    state.hintsUsed += 1;
    state.hintsRun += 1;
    save();
    render();
    UP.sfx('tap');
    var w = word();
    var left = MAX_HINTS - state.hintsRun;
    setMsg('Hint: ' + w.slice(0, state.hintsUsed).split('').join(' ') + ' …', 'hint');
    el.status.textContent = 'Hint. The word starts ' + w.slice(0, state.hintsUsed).split('').join(', ') + '. ' +
      (left ? left + ' hint' + (left === 1 ? '' : 's') + ' left for this game.' : 'No hints left for this game.') + ' Each hint costs 25 points on this word.';
    focusInput(false);
  }

  function skipRound() {
    if (gameOver || !state || overlayOpen() || state.phase !== 'playing') return;
    var w = word();
    state.elapsed = nowElapsed();
    roundStart = 0;
    state.totalMs += state.elapsed;
    state.results[state.round] = 'skip';
    state.streak = 0;
    state.phase = 'skipped';
    save();
    render();
    UP.sfx('move');
    setMsg('Skipped. The word was ' + w + '.', 'bad');
    el.status.textContent = 'Skipped. The word was ' + w + '. Streak reset.';
    clearTimeout(advanceTimer);
    advanceTimer = setTimeout(nextRound, 650);
  }

  /* ---------- boot ---------- */
  function valid(s) {
    if (!s || typeof s !== 'object') return false;
    if (!Array.isArray(s.order) || s.order.length !== TOTAL) return false;
    var seen = {}, i;
    for (i = 0; i < TOTAL; i++) {
      var id = s.order[i];
      if (typeof id !== 'number' || Math.floor(id) !== id || id < 0 || id >= WORDS.length || seen[id]) return false;
      seen[id] = true;
    }
    if (typeof s.round !== 'number' || Math.floor(s.round) !== s.round || s.round < 0 || s.round >= TOTAL) return false;
    if (typeof s.score !== 'number' || !isFinite(s.score) || s.score < 0) return false;
    if (typeof s.streak !== 'number' || !isFinite(s.streak) || s.streak < 0) return false;
    if (typeof s.elapsed !== 'number' || !isFinite(s.elapsed) || s.elapsed < 0) return false;
    if (typeof s.totalMs !== 'number' || !isFinite(s.totalMs) || s.totalMs < 0) return false;
    if (!Array.isArray(s.results) || s.results.length !== TOTAL) return false;
    for (i = 0; i < TOTAL; i++) if (s.results[i] !== '' && s.results[i] !== 'ok' && s.results[i] !== 'skip') return false;
    if (typeof s.shuffled !== 'string') return false;
    if (['playing', 'solved', 'skipped', 'done'].indexOf(s.phase) === -1) return false;
    return true;
  }

  function load() {
    var saved = store.get('state', null);
    if (!valid(saved)) { newGame(false); return; }
    state = {
      order: saved.order.slice(),
      round: saved.round,
      score: Math.floor(saved.score),
      streak: Math.floor(saved.streak),
      results: saved.results.slice(),
      totalMs: saved.totalMs,
      hintsUsed: Math.min(MAX_HINTS, Math.max(0, Math.floor(Number(saved.hintsUsed) || 0))),
      hintsRun: Math.max(0, Math.floor(Number(saved.hintsRun) || 0)),
      elapsed: saved.elapsed,
      shuffled: saved.shuffled,
      phase: 'playing',
    };
    state.hintsUsed = Math.min(MAX_HINTS, state.hintsUsed, Math.max(0, state.hintsUsed));
    state.hintsRun = Math.min(MAX_HINTS, Math.max(state.hintsRun, state.hintsUsed));
    bestAtStart = best;
    gameOver = false;
    var cur = current();
    var w = cur[0];
    var anagram = state.shuffled.length === w.length &&
      state.shuffled.split('').sort().join('') === w.split('').sort().join('');
    if (!anagram) state.shuffled = scramble(w);
    if (saved.phase === 'playing' && state.results[state.round] === '') {
      state.hintsUsed = Math.min(MAX_HINTS, Math.max(0, Math.floor(Number(state.hintsUsed) || 0)));
      state.elapsed = Math.max(0, state.elapsed);
      roundStart = Date.now();
      el.input.value = '';
      setMsg('', '');
      render();
      el.status.textContent = 'Round ' + (state.round + 1) + ' of ' + TOTAL + ' restored. Score ' + state.score + '. Clue: ' + cur[1] + '.';
      return;
    }
    // The final round finished just before a reload: restore it and show the summary.
    if (saved.phase !== 'playing' && state.round + 1 >= TOTAL) {
      state.phase = saved.phase;
      state.hintsUsed = Math.min(MAX_HINTS, Math.max(0, Math.floor(Number(state.hintsUsed) || 0)));
      state.elapsed = Math.max(0, state.elapsed);
      state.shuffled = saved.shuffled;
      bestAtStart = best; gameOver = false;
      render();
      finish();
      return;
    }
    // A finished round was saved mid-feedback: continue with the next round, or start over.
    if (saved.phase !== 'done' && state.round + 1 < TOTAL) {
      state.round += 1;
      state.hintsUsed = 0;
      state.elapsed = 0;
      state.shuffled = '';
      state.results[state.round] = '';
      startRound(false);
      return;
    }
    newGame(false);
  }

  /* ---------- events ---------- */
  el.form.addEventListener('submit', function (e) {
    e.preventDefault();
    submitGuess();
  });
  el.input.addEventListener('input', function () {
    if (!state) return;
    var clean = el.input.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, word().length);
    if (el.input.value !== clean) el.input.value = clean;
    el.input.classList.remove('is-bad');
  });
  el.hintBtn.addEventListener('click', useHint);
  el.skip.addEventListener('click', skipRound);
  el.fresh.addEventListener('click', function () {
    UP.sfx('tap');
    newGame(true);
  });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    if (gameOver || !state || overlayOpen()) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (state.phase !== 'playing') {
      if (state.phase === 'done') return;
      // Buffer keys typed during the solved/skipped feedback for the next word.
      if (e.key === 'Backspace') { e.preventDefault(); typeAhead = typeAhead.slice(0, -1); return; }
      if (e.key.length === 1 && /[a-zA-Z]/.test(e.key)) {
        e.preventDefault();
        if (typeAhead.length < 16) typeAhead += e.key.toUpperCase();
      }
      return;
    }
    if (e.key === 'Enter') {
      if (tag === 'BUTTON' || tag === 'A') return;
      e.preventDefault();
      submitGuess();
      return;
    }
    if (e.key === 'Backspace') {
      e.preventDefault();
      focusInput(false);
      el.input.value = el.input.value.slice(0, -1);
      el.input.classList.remove('is-bad');
      return;
    }
    if (e.key.length === 1 && /[a-zA-Z]/.test(e.key)) {
      e.preventDefault();
      focusInput(false);
      if (el.input.value.length < word().length) el.input.value = (el.input.value + e.key).toUpperCase();
      el.input.classList.remove('is-bad');
    }
  });

  document.addEventListener('visibilitychange', function () {
    if (!state) return;
    if (document.hidden) {
      pauseClock();
      if (state.phase === 'playing' && !gameOver) save();
    } else {
      resumeClock();
    }
  });
  window.addEventListener('pagehide', function () {
    if (!state) return;
    pauseClock();
    if (state.phase === 'playing' && !gameOver) save();
  });

  load();
})();
