/* Hangman · 1UP word game (category: word).
   Rules implemented: one hidden word with a clue per round. Guessing letters from the physical or
   on-screen A–Z keyboard fills every matching blank; each wrong letter adds one stroke to the
   gallows drawing. Five wrong letters are allowed ("five lives"); the sixth wrong letter completes
   the drawing (stage 6) and loses the round. Solving scores 10 points + 2 per unused life and adds
   1 to the streak. New word / changing pack mid-round abandons the word and resets the streak.
   References: https://en.wikipedia.org/wiki/Hangman_(game) (letter-guessing rules, six-stroke
   drawing; the five-wrong allowance is a documented house rule, e.g. adding drawing stages). */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="hangman"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('hangman');

  var LIVES = 5;
  var MAX_WRONG = 6; // wrong guesses that complete the drawing

  /* Each pack holds A–Z words with clues; 300 words across six packs. */
  var PACKS = [
    { id: 'animals', name: 'Animals', words: [
      ['ELEPHANT', 'Largest land animal, known for its trunk'],
      ['GIRAFFE', 'Tallest animal, with a very long neck'],
      ['PENGUIN', 'Flightless seabird that lives in the Antarctic'],
      ['DOLPHIN', 'Intelligent marine mammal that uses echolocation'],
      ['KANGAROO', 'Australian marsupial that hops on strong hind legs'],
      ['OCTOPUS', 'Eight-armed sea creature with three hearts'],
      ['LEOPARD', 'Spotted big cat that often rests in trees'],
      ['CHEETAH', 'Fastest land animal over short distances'],
      ['TORTOISE', 'Slow land reptile with a hard domed shell'],
      ['HEDGEHOG', 'Small spiny mammal that rolls into a ball'],
      ['CROCODILE', 'Large river reptile with powerful jaws'],
      ['BUTTERFLY', 'Insect that emerges from a chrysalis'],
      ['SQUIRREL', 'Bushy-tailed rodent that buries nuts'],
      ['RHINOCEROS', 'Thick-skinned animal with one or two horns'],
      ['ZEBRA', 'Black-and-white striped relative of the horse'],
      ['KOALA', 'Sleepy Australian marsupial that eats eucalyptus leaves'],
    ] },
    { id: 'countries', name: 'Countries', words: [
      ['PORTUGAL', 'European country on the Iberian Peninsula, capital Lisbon'],
      ['ARGENTINA', 'South American country famous for football and tango'],
      ['AUSTRALIA', 'Country and continent with capital Canberra'],
      ['MOROCCO', 'North African country on the Strait of Gibraltar'],
      ['NORWAY', 'Scandinavian country known for its fjords'],
      ['VIETNAM', 'Southeast Asian country with capital Hanoi'],
      ['MEXICO', 'North American country with capital Mexico City'],
      ['ICELAND', 'Island nation known for geysers and glaciers'],
      ['KENYA', 'East African country famous for safaris and long-distance runners'],
      ['CANADA', 'Second-largest country in the world by area'],
      ['BRAZIL', 'Largest country in South America'],
      ['EGYPT', 'Country where the Nile reaches the Mediterranean'],
      ['POLAND', 'Central European country with capital Warsaw'],
      ['SWEDEN', 'Scandinavian country with capital Stockholm'],
      ['JAPAN', 'East Asian island country with capital Tokyo'],
      ['GREECE', 'European country with capital Athens and many Aegean islands'],
    ] },
    { id: 'food', name: 'Food & Drink', words: [
      ['AVOCADO', 'Green pear-shaped fruit often mashed into guacamole'],
      ['CINNAMON', 'Warm sweet spice made from tree bark'],
      ['SPAGHETTI', 'Long thin pasta often served with tomato sauce'],
      ['CHOCOLATE', 'Sweet treat made from cocoa beans'],
      ['PINEAPPLE', 'Tropical fruit with a spiky crown'],
      ['PORRIDGE', 'Breakfast dish made by boiling oats in milk or water'],
      ['BROCCOLI', 'Green vegetable related to cabbage'],
      ['PANCAKE', 'Flat batter cake often served with syrup'],
      ['MUSTARD', 'Yellow condiment made from a pungent seed'],
      ['NOODLES', 'Strips of dough served in soup or stir-fries'],
      ['YOGHURT', 'Fermented dairy food made with live cultures'],
      ['PUMPKIN', 'Orange squash often carved at Halloween'],
      ['LEMONADE', 'Cold drink made from citrus juice, sugar and water'],
      ['CHEDDAR', 'Firm cheese originally from a county in Somerset'],
      ['RASPBERRY', 'Soft red berry made of small juicy segments'],
      ['CUCUMBER', 'Long green salad vegetable that is mostly water'],
    ] },
    { id: 'science', name: 'Science', words: [
      ['GRAVITY', 'Force that pulls objects toward each other'],
      ['OXYGEN', 'Element number 8, the gas we breathe in'],
      ['VOLCANO', 'Mountain that can erupt with lava and ash'],
      ['ELECTRON', 'Negatively charged particle orbiting an atomic nucleus'],
      ['MAGNET', 'Object that attracts iron and has north and south poles'],
      ['MERCURY', 'Closest planet to the Sun, and a liquid metal'],
      ['PHOTOSYNTHESIS', 'Process plants use to turn sunlight into food'],
      ['LABORATORY', 'Place where scientists run experiments'],
      ['SKELETON', 'Framework of bones that supports the body'],
      ['TELESCOPE', 'Instrument used to view distant stars and planets'],
      ['BACTERIA', 'Single-celled organisms, some of which cause illness'],
      ['ENERGY', 'Ability to do work, measured in joules'],
      ['CRYSTAL', 'Solid whose atoms form an ordered repeating pattern'],
      ['ORBIT', 'Curved path an object takes around a star or planet'],
      ['FOSSIL', 'Preserved remains of an ancient plant or animal in rock'],
      ['HYDROGEN', 'Lightest element, number 1 on the periodic table'],
    ] },
    { id: 'sports', name: 'Sports', words: [
      ['BADMINTON', 'Racquet sport played with a shuttlecock'],
      ['MARATHON', 'Running race of 42.195 kilometres'],
      ['SWIMMING', 'Sport raced in strokes such as freestyle and butterfly'],
      ['FOOTBALL', 'Team sport usually played with eleven players a side'],
      ['TENNIS', 'Racquet sport played on grass, clay or hard courts'],
      ['CRICKET', 'Bat-and-ball sport with wickets and overs'],
      ['GYMNASTICS', 'Sport involving balance, flexibility and apparatus routines'],
      ['VOLLEYBALL', 'Team sport where players hit a ball over a high net'],
      ['ARCHERY', 'Sport of shooting arrows at a target'],
      ['BOXING', 'Combat sport fought over rounds in a ring'],
      ['CYCLING', 'Sport of racing bicycles on road or track'],
      ['HOCKEY', 'Team sport played with curved sticks and a ball or puck'],
      ['DECATHLON', 'Athletics event made of ten track and field disciplines'],
      ['BASEBALL', 'Bat-and-ball sport with nine innings and home runs'],
      ['ROWING', 'Water sport where crews propel a narrow boat with oars'],
      ['CURLING', 'Winter sport played on ice with stones and brooms'],
    ] },
    { id: 'general', name: 'General', words: [
      ['ABOUT', "Concerning; roughly"],
      ['ACRES', "Land units of 4,840 square yards"],
      ['ACTOR', "Performer in plays and films"],
      ['ADDED', "Included; summed"],
      ['AGENT', "Representative; secret operative"],
      ['AGREE', "See eye to eye"],
      ['ALARM', "Clock that wakes you; sudden fear"],
      ['ALERT', "Watchful; a warning"],
      ['ALIAS', "Assumed name"],
      ['ALIKE', "Similar to one another"],
      ['ALLOY', "Metal blend"],
      ['ALONE', "By oneself"],
      ['ALONG', "Beside; forward in a group"],
      ['ALTO', "Low female singing voice"],
      ['AMEND', "Revise a text or law"],
      ['AMPS', "Electrical current units, for short"],
      ['ANGLE', "Corner; point of view"],
      ['APART', "Separated; in pieces"],
      ['ARCH', "Curved doorway; playful"],
      ['AREAS', "Regions; zones"],
      ['ARENA', "Bullring or concert venue"],
      ['ARID', "Very dry"],
      ['ARMED', "Carrying weapons"],
      ['ARMS', "Weapons; upper limbs"],
      ['ARRAY', "Impressive display; arrange in order"],
      ['ASIDE', "To one side; a stage whisper"],
      ['ASKED', "Posed a question"],
      ['ASSET', "Valuable thing or quality"],
      ['ATLAS', "Book of maps"],
      ['ATTIC', "Room under the roof"],
      ['AVOID', "Keep away from"],
      ['BEDS', "Places to sleep; flower plots"],
      ['BEEN', "Past participle of be"],
      ['BEER', "Brewed pint"],
      ['BENT', "Not straight; determined"],
      ['BERM', "Grassy ledge beside a road or bank"],
      ['BYES', "Free passes to the next round"],
      ['CACHE', "Hidden supply; computer storage"],
      ['CAMP', "Tent site; kitsch style"],
      ['CAPE', "Headland; sleeveless cloak"],
      ['CARB', "Bread or pasta, for short"],
      ['CARGO', "Freight carried by ship or plane"],
      ['CAROL', "Joyful song, especially at Christmas"],
      ['CASK', "Small wooden barrel"],
      ['CHAP', "Fellow; crack in dry skin"],
      ['CHEF', "Cook in charge of a kitchen"],
      ['CHEST', "Ribcage; wooden box"],
      ['CHILE', "Santiago's country"],
      ['CHINA', "Country whose capital is Beijing; fine porcelain"],
      ['CHUB', "Plump freshwater fish"],
      ['CLEAR', "Easy to see; remove"],
      ['CLIP', "Fasten; short video excerpt"],
      ['CLONE', "Exact copy"],
      ['CLOSE', "Near; shut"],
      ['CLOUD', "Sky fluff; remote storage"],
      ['CLUB', "Social group; a golf stick"],
      ['CONGO', "Central African country; river bordering Kinshasa"],
      ['COST', "Price; amount paid"],
      ['CRAB', "Sideways-walking crustacean"],
      ['CRAG', "Rugged rock face"],
      ['CRANE', "Tall wading bird; lifting machine"],
      ['CRAW', "Bird's crop"],
      ['CREAM', "Dairy topping; off-white"],
      ['CUSP', "Point of transition; pointed tip"],
      ['CYBER', "Relating to computers and networks"],
      ['DARE', "Challenge someone to act"],
      ['DEER', "Antlered woodland animal"],
      ['DELAY', "Postpone; a wait"],
      ['DEMO', "Sample recording or product trial"],
      ['DENSE', "Thick; tightly packed"],
      ['DRONE', "Buzzing flying robot"],
      ['DUAL', "Having two parts"],
      ['EASEL', "Painter\u2019s stand"],
      ['EDGES', "Rims; borders"],
      ['EELS', "Slippery river fish"],
      ['EERIE', "Uncanny and spooky"],
      ['ELITE', "Top group"],
      ['ELSE', "Otherwise; in addition"],
      ['ENDED', "Finished; came to a close"],
      ['ENTER', "Go in; press the return key"],
      ['EVENT', "Happening"],
      ['EVIL', "Wickedness"],
      ['EYED', "Looked at; watched closely"],
      ['FALSE', "Not true"],
      ['FAST', "Quick; abstain from food"],
      ['FEED', "Give food to"],
      ['FENCE', "Garden boundary; sport with foils"],
      ['FIAT', "Official decree"],
      ['FLAB', "Loose body fat"],
      ['FLUTE', "High-pitched wind instrument"],
      ['FORCE', "Strength; make someone do something"],
      ['FORE', "At the front; golf warning"],
      ['FORK', "Eating utensil with prongs; road split"],
      ['FREE', "Without cost; unrestrained"],
      ['FRET', "Worry; ridge on a guitar neck"],
      ['GERM', "Microbe; seed of an idea"],
      ['GIRLS', "Young females"],
      ['GLARE', "Harsh bright light; angry stare"],
      ['GLASS', "Drinking vessel; window pane"],
      ['GLEN', "Narrow valley"],
      ['GOSH', "Mild exclamation of surprise"],
      ['GRADE', "School mark; level or rank"],
      ['GRAM', "Metric unit of mass"],
      ['GRAPE', "Vine fruit"],
      ['HABIT', "Routine behavior; nun's outfit"],
      ['HANDY', "Useful; close at hand"],
      ['HARP', "Stringed instrument with a frame"],
      ['HASH', "Chopped dish; the # symbol"],
      ['HAVEN', "Safe harbour"],
      ['HENS', "Female chickens"],
      ['HERON', "Long-legged wading bird"],
      ['HERS', "Belonging to that woman"],
      ['HIGH', "Far above; elated"],
      ['HINGE', "Door pivot"],
      ['HINTS', "Subtle clues"],
      ['HIRED', "Employed; engaged for pay"],
      ['HOLE', "Opening; gap"],
      ['HORSE', "Animal ridden in races"],
      ['HOSE', "Flexible tube; stockings"],
      ['HUTS', "Small shelters"],
      ['IDEAL', "Perfect; a standard"],
      ['IDEAS', "Thoughts or suggestions"],
      ['INDEX', "Alphabetical list; forefinger"],
      ['INPUT', "Data entered into a computer; contribution"],
      ['INTER', "Bury in a grave"],
      ['INTRO', "Opening section, informally"],
      ['ISSUE', "Problem; release or distribute"],
      ['KEYS', "Door openers; piano levers"],
      ['KITE', "Windblown toy on a string"],
      ['KNEE', "Leg joint"],
      ['LANCE', "Long spear; cut open with a blade"],
      ['LANDS', "Arrives by air; territories"],
      ['LATER', "Afterward; at a future time"],
      ['LATH', "Thin wooden strip"],
      ['LEASE', "Rental contract"],
      ['LEER', "Sly, unpleasant look"],
      ['LEES', "Sediment in wine"],
      ['LEMON', "Sour yellow citrus fruit"],
      ['LESS', "Smaller amount"],
      ['LEVEL', "Flat; a floor"],
      ['LINES', "Long marks; queues; verses"],
      ['LOADS', "Burdens; puts cargo on"],
      ['LOAF', "Bread shape; laze around"],
      ['LOCAL', "Nearby; a neighborhood pub"],
      ['LOOPS', "Circles of rope or film"],
      ['LOOSE', "Not tight"],
      ['MACRO', "Large-scale; a computing shortcut"],
      ['MARSH', "Boggy wetland"],
      ['MASON', "Stoneworker"],
      ['MELD', "Blend or combine"],
      ['MESS', "Untidy state; a soldier's meal"],
      ['MICRO', "Small-scale; prefix meaning tiny"],
      ['MINES', "Pits dug for coal; explosive devices"],
      ['MOAN', "Low groan of pain"],
      ['MORAL', "Lesson of a story"],
      ['MUSH', "Soft cereal; command to sled dogs"],
      ['NEED', "Require; a basic necessity"],
      ['NERD', "Bookish enthusiast"],
      ['NETS', "Mesh traps; catches fish"],
      ['ODES', "Lyric poems of praise"],
      ['OFTEN', "Frequently"],
      ['OMEN', "Sign of things to come"],
      ['OPERA', "Sung drama"],
      ['ORDER', "Arrangement; command to buy"],
      ['ORGAN', "Body part; church instrument"],
      ['OUTER', "Exterior; farther out"],
      ['PARTS', "Pieces; roles"],
      ['PAST', "Bygone times; beyond"],
      ['PELT', "Animal hide; throw repeatedly"],
      ['PERM', "Hairstyle treatment, for short"],
      ['PERT', "Lively and cheeky"],
      ['PESO', "Mexican or Philippine currency"],
      ['PEST', "Annoying nuisance"],
      ['PLAY', "Take part in a game; a stage drama"],
      ['POEMS', "Verses; literary works"],
      ['PORTS', "Harbors; left-side openings on ships"],
      ['POST', "Mail; upright pole"],
      ['PRESS', "Push; newspapers"],
      ['PRIME', "First-rate; a number divisible only by 1 and itself"],
      ['PUMPS', "Machines that move fluids; gym shoes"],
      ['RACES', "Competitions of speed; ethnic groups"],
      ['RADAR', "Detection system using radio waves"],
      ['RADIO', "Wireless receiver"],
      ['RANGE', "Extent; kitchen stove"],
      ['RANT', "Loud, angry tirade"],
      ['RATES', "Prices; scolds"],
      ['RATS', "Rodents; an exclamation of dismay"],
      ['REED', "Tall marsh grass; clarinet part"],
      ['RESET', "Set back to zero"],
      ['REUSE', "Use again"],
      ['RIDER', "Person on horseback; added clause"],
      ['RIFLE', "Long gun; search through"],
      ['RIVAL', "Competitor; competing"],
      ['RIVER', "Flowing waterway"],
      ['ROLLS', "Bread buns; turns over"],
      ['ROSES', "Thorny fragrant flowers"],
      ['ROUGE', "Red cosmetic"],
      ['ROUTE', "Way or course"],
      ['RUSE', "Clever trick"],
      ['SAGE', "Wise herb"],
      ['SALE', "Discounted event; act of selling"],
      ['SAVER', "One who rescues or economises"],
      ['SCAB', "Wound crust; strike breaker"],
      ['SCALE', "Weighing device; fish plates; range"],
      ['SCAN', "Read quickly; medical image"],
      ['SCENE', "Setting of a play; public spectacle"],
      ['SCOPE', "Range or extent; instrument for viewing"],
      ['SCRAP', "Small leftover bit"],
      ['SCUBA', "Gear for underwater diving, for short"],
      ['SEES', "Observes"],
      ['SENDS', "Dispatches"],
      ['SENSE', "Ability to perceive; meaning"],
      ['SHAH', "Former Iranian monarch"],
      ['SHAME', "Embarrassment; a disgrace"],
      ['SHAPE', "Form; physical condition"],
      ['SHAVE', "Cut whiskers"],
      ['SHINE', "Give off light; polish"],
      ['SICK', "Ill; queasy"],
      ['SINCE', "From a past time; because"],
      ['SITE', "Location; position"],
    ] },
  ];
  var packsById = {};
  PACKS.forEach(function (p) { packsById[p.id] = p; });

  var CHECK = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
  var CROSS = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  var el = {
    overlay: root.querySelector('[data-overlay]'),
    score: root.querySelector('[data-score]'),
    streak: root.querySelector('[data-streak]'),
    best: root.querySelector('[data-best]'),
    lives: root.querySelector('[data-lives]'),
    packs: root.querySelector('[data-packs]'),
    fresh: root.querySelector('[data-new-word]'),
    stage: root.querySelector('[data-stage]'),
    art: root.querySelector('[data-art]'),
    gallows: root.querySelector('[data-gallows]'),
    clue: root.querySelector('[data-clue]'),
    word: root.querySelector('[data-word]'),
    kb: root.querySelector('[data-kb]'),
    status: root.querySelector('[data-status]'),
  };
  var strokes = Array.prototype.slice.call(el.gallows.querySelectorAll('[data-stroke]'));
  var packButtons = [];
  var kbButtons = {};
  var shakeTimer = 0;

  var state = {
    packId: 'animals',
    round: null, // { packId, word, clue, guessed: [], status: 'playing' | 'won' | 'lost', just }
    score: 0,
    streak: 0,
    best: Math.max(0, Math.floor(Number(store.get('best', 0)) || 0)),
    idle: false,
  };
  var resultToken = 0;

  /* ---------- helpers ---------- */
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function focusStage() {
    if (!el.stage) return;
    try { el.stage.focus({ preventScroll: true }); } catch (e) { el.stage.focus(); }
  }
  function isSolved(r) {
    for (var i = 0; i < r.word.length; i++) {
      if (r.guessed.indexOf(r.word.charAt(i)) === -1) return false;
    }
    return true;
  }
  function wrongCount(r) {
    if (!r) return 0;
    var n = 0, seen = {};
    for (var i = 0; i < r.guessed.length; i++) {
      var c = r.guessed[i];
      if (seen[c]) continue;
      seen[c] = true;
      if (r.word.indexOf(c) === -1) n++;
    }
    return n;
  }
  function findWord(packId, word) {
    var list = packsById[packId].words;
    for (var i = 0; i < list.length; i++) if (list[i][0] === word) return list[i];
    return null;
  }
  function pickWord(packId, avoid) {
    var list = packsById[packId].words;
    var entry = list[Math.floor(Math.random() * list.length)];
    for (var i = 0; i < 12 && entry[0] === avoid; i++) entry = list[Math.floor(Math.random() * list.length)];
    if (entry[0] === avoid) entry = list[(list.indexOf(entry) + 1) % list.length];
    return entry;
  }
  function bump(node) {
    node.classList.remove('is-bump');
    void node.offsetWidth;
    node.classList.add('is-bump');
  }
  function shake() {
    el.art.classList.remove('is-shake');
    void el.art.offsetWidth;
    el.art.classList.add('is-shake');
    clearTimeout(shakeTimer);
    shakeTimer = setTimeout(function () { el.art.classList.remove('is-shake'); }, 320);
  }

  /* ---------- render ---------- */
  function renderPacks() {
    packButtons.forEach(function (b) {
      var on = b.getAttribute('data-pack') === state.packId;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function renderWord(r) {
    el.word.replaceChildren();
    if (!r) {
      el.word.setAttribute('aria-label', 'No word in play');
      return;
    }
    var done = r.status !== 'playing';
    var missed = r.status === 'lost';
    var seen = {};
    r.guessed.forEach(function (c) { seen[c] = true; });
    el.word.setAttribute('aria-label', done ? 'Word: ' + r.word : 'Hidden word, ' + r.word.length + ' letters');
    for (var i = 0; i < r.word.length; i++) {
      var ch = r.word.charAt(i);
      var open = !!seen[ch] || missed;
      var cell = document.createElement('span');
      cell.className = 'hng-cell';
      cell.setAttribute('data-i', String(i));
      if (open) cell.classList.add('is-filled');
      if (open && missed && !seen[ch]) cell.classList.add('is-missed');
      if (open && !missed && r.just === ch) cell.classList.add('is-pop');
      cell.textContent = open ? ch : '';
      el.word.appendChild(cell);
    }
  }

  function renderKeys(r) {
    var done = !r || r.status !== 'playing';
    var guessed = {}, wrong = {};
    if (r) {
      r.guessed.forEach(function (c) {
        guessed[c] = true;
        if (r.word.indexOf(c) === -1) wrong[c] = true;
      });
    }
    for (var i = 0; i < 26; i++) {
      var ch = String.fromCharCode(65 + i);
      var b = kbButtons[ch];
      var g = !!guessed[ch];
      var mark = b.lastChild;
      b.disabled = done || g;
      b.classList.toggle('is-ok', g && !wrong[ch]);
      b.classList.toggle('is-wrong', g && !!wrong[ch]);
      if (g) {
        mark.innerHTML = wrong[ch] ? CROSS : CHECK;
        b.setAttribute('aria-label', ch + (wrong[ch] ? ', wrong' : ', correct'));
      } else {
        if (mark.firstChild) mark.replaceChildren();
        b.setAttribute('aria-label', ch);
      }
    }
  }

  function render() {
    var r = state.round;
    var w = wrongCount(r);
    renderPacks();
    el.score.textContent = UP.fmt.num(state.score);
    el.streak.textContent = UP.fmt.num(state.streak);
    el.best.textContent = UP.fmt.num(state.best);
    var livesText = String(LIVES), low = false;
    if (r) {
      if (r.status === 'lost') { livesText = '0'; low = true; }
      else if (w >= LIVES) { livesText = 'Last'; low = true; }
      else livesText = String(LIVES - w);
    }
    el.lives.textContent = livesText;
    el.lives.classList.toggle('is-low', low);
    el.clue.textContent = r ? r.clue : 'Pick a pack to start a new word.';

    renderWord(r);

    var stage = r ? Math.min(MAX_WRONG, w) : 0;
    el.gallows.setAttribute('data-stage', String(stage));
    el.gallows.classList.toggle('is-full', stage >= MAX_WRONG);
    el.gallows.setAttribute('aria-label', 'Gallows drawing, ' + stage + ' of 6 strokes');
    strokes.forEach(function (p) {
      p.classList.toggle('is-on', Number(p.getAttribute('data-stroke')) <= stage);
    });

    renderKeys(r);
    el.fresh.disabled = state.idle;
    root.setAttribute('data-state', state.idle ? 'idle' : r ? r.status : 'idle');
  }

  /* ---------- persistence ---------- */
  function save() {
    store.set('best', state.best);
    var r = state.round;
    var live = r && r.status === 'playing';
    store.set('state', {
      pack: state.packId,
      word: live ? r.word : null,
      guessed: live ? r.guessed.slice() : [],
      idle: state.idle,
      score: state.score,
      streak: state.streak,
    });
  }

  /* ---------- game flow ---------- */
  function startRound(packId, focus) {
    clearResult();
    var pack = packsById[packId] || PACKS[0];
    var avoid = state.round ? state.round.word : '';
    var entry = pickWord(pack.id, avoid);
    state.packId = pack.id;
    state.idle = false;
    state.round = { packId: pack.id, word: entry[0], clue: entry[1], guessed: [], status: 'playing', just: '' };
    save();
    render();
    el.status.textContent = 'New word from ' + pack.name + ', ' + entry[0].length + ' letters. Clue: ' + entry[1];
    if (focus) {
      UP.sfx('tap');
      focusStage();
    }
  }

  function chooseAnotherPack() {
    state.idle = true;
    save();
    render();
    el.status.textContent = 'Choose a pack to start a new word.';
    var active = packButtons.filter(function (b) { return b.getAttribute('data-pack') === state.packId; })[0];
    if (active) { try { active.focus({ preventScroll: true }); } catch (e) { active.focus(); } }
  }

  function guess(ch) {
    var r = state.round;
    if (!r || state.idle || r.status !== 'playing' || overlayOpen()) return;
    if (r.guessed.indexOf(ch) !== -1) return;
    r.guessed.push(ch);
    r.just = ch;
    var hit = r.word.indexOf(ch) !== -1;
    var w = wrongCount(r);
    if (hit && isSolved(r)) { r.status = 'won'; win(); return; }
    if (!hit && w >= MAX_WRONG) { r.status = 'lost'; lose(); return; }
    save();
    render();
    if (hit) {
      UP.sfx('ok');
      el.status.textContent = 'Correct. ' + ch + ' is in the word.' + (w >= LIVES ? ' Last chance: one more wrong letter finishes the drawing.' : '');
    } else {
      UP.sfx('move');
      shake();
      var left = LIVES - w;
      el.status.textContent = 'Wrong. ' + ch + ' is not in the word. ' +
        (left > 0 ? left + (left === 1 ? ' life' : ' lives') + ' left.' : 'Last chance: one more wrong letter finishes the drawing.');
    }
  }

  function win() {
    var r = state.round;
    var w = wrongCount(r);
    var points = 10 + 2 * Math.max(0, LIVES - w);
    state.score += points;
    state.streak += 1;
    if (state.streak > state.best) state.best = state.streak;
    save();
    render();
    bump(el.score);
    UP.sfx('win');
    el.status.textContent = 'Solved. The word was ' + r.word + '. Plus ' + points + ' points. Score ' + state.score + ', streak ' + state.streak + '.';
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: 'Word solved',
      title: 'You got ' + r.word + '.',
      text: 'Clue: ' + r.clue,
      stats: [
        ['Points', '+' + points],
        ['Score', UP.fmt.num(state.score)],
        ['Streak', UP.fmt.num(state.streak)],
        ['Best streak', UP.fmt.num(state.best)],
      ],
      actions: [
        { id: 'next', label: 'Next word', kind: 'primary' },
        { id: 'pack', label: 'Change pack', kind: 'secondary' },
      ],
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'pack') { chooseAnotherPack(); return; }
      startRound(state.packId, true);
    });
  }

  function lose() {
    var r = state.round;
    state.streak = 0;
    save();
    render();
    UP.sfx('lose');
    el.status.textContent = 'Out of lives. The word was ' + r.word + '. ' + r.clue + '.';
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: 'Out of lives',
      title: 'The word was ' + r.word + '.',
      text: 'Clue: ' + r.clue + ' The sixth wrong letter finished the drawing.',
      stats: [
        ['Score', UP.fmt.num(state.score)],
        ['Streak', '0'],
        ['Best streak', UP.fmt.num(state.best)],
      ],
      actions: [
        { id: 'next', label: 'Next word', kind: 'primary' },
        { id: 'pack', label: 'Change pack', kind: 'secondary' },
      ],
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'pack') { chooseAnotherPack(); return; }
      startRound(state.packId, true);
    });
  }

  /* ---------- controls ---------- */
  function buildPacks() {
    PACKS.forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip chip--btn hng-pack';
      b.setAttribute('data-pack', p.id);
      b.setAttribute('aria-pressed', 'false');
      b.textContent = p.name;
      b.addEventListener('click', function () { pickPack(p.id); });
      packButtons.push(b);
      el.packs.appendChild(b);
    });
  }

  function pickPack(id) {
    if (!packsById[id]) return;
    var r = state.round;
    if (r && r.status === 'playing' && !state.idle) {
      var changed = r.packId !== id;
      state.streak = 0;
      startRound(id, false);
      UP.toast((changed ? 'Switched to ' + packsById[id].name : 'Fresh word') + '. Streak reset.');
      return;
    }
    startRound(id, false);
    UP.sfx('tap');
  }

  function buildKeyboard() {
    for (var i = 0; i < 26; i++) {
      (function (ch, idx) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'hng-key';
        b.setAttribute('data-letter', ch);
        b.setAttribute('aria-label', ch);
        var l = document.createElement('span');
        l.className = 'hng-key__l';
        l.textContent = ch;
        var m = document.createElement('span');
        m.className = 'hng-key__m';
        m.setAttribute('aria-hidden', 'true');
        b.appendChild(l);
        b.appendChild(m);
        b.addEventListener('click', function () { guess(ch); });
        kbButtons[ch] = b;
        el.kb.appendChild(b);
        // One spacer before V and one after Z centres the five-letter last row in the 7-column grid.
        if (idx === 20 || idx === 25) {
          var sp = document.createElement('span');
          sp.className = 'hng-kb__sp';
          sp.setAttribute('aria-hidden', 'true');
          el.kb.appendChild(sp);
        }
      })(String.fromCharCode(65 + i), i);
    }
  }

  el.fresh.addEventListener('click', function () {
    if (state.idle) return;
    var r = state.round;
    if (!r) return;
    if (r.status === 'playing' && state.streak > 0) {
      state.streak = 0;
      UP.toast('Word skipped. Streak reset.');
    }
    startRound(state.packId, true);
  });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (e.key.length !== 1) return;
    var ch = e.key.toUpperCase();
    if (ch < 'A' || ch > 'Z') return;
    if (overlayOpen()) return;
    if (state.idle) { el.status.textContent = 'Choose a pack above to start a new word.'; return; }
    guess(ch);
  });

  /* ---------- boot ---------- */
  function uniqueLetters(arr) {
    var out = [];
    if (!Array.isArray(arr)) return out;
    for (var i = 0; i < arr.length; i++) {
      var c = arr[i];
      if (typeof c === 'string' && /^[A-Z]$/.test(c) && out.indexOf(c) === -1) out.push(c);
    }
    return out;
  }

  function load() {
    var saved = store.get('state', null);
    var packId = 'animals';
    if (saved && typeof saved === 'object') {
      if (typeof saved.pack === 'string' && packsById[saved.pack]) packId = saved.pack;
      state.score = Math.max(0, Math.floor(Number(saved.score) || 0));
      state.streak = Math.max(0, Math.floor(Number(saved.streak) || 0));
    }
    state.packId = packId;
    state.idle = false;
    if (saved && !saved.idle && typeof saved.word === 'string' && Array.isArray(saved.guessed)) {
      var entry = findWord(packId, saved.word);
      if (entry) {
        var guessed = uniqueLetters(saved.guessed);
        // Only letters of the word or letters already ruled wrong make sense in a restored round.
        var r = { packId: packId, word: entry[0], clue: entry[1], guessed: guessed, status: 'playing', just: '' };
        if (wrongCount(r) < MAX_WRONG && !isSolved(r) && guessed.length <= 26) {
          state.round = r;
          render();
          el.status.textContent = 'Word restored, ' + entry[0].length + ' letters. Clue: ' + entry[1];
          return;
        }
      }
    }
    state.round = null;
    startRound(packId, false);
    if (state.score || state.streak) {
      el.status.textContent = 'Word restored. Score ' + state.score + ', streak ' + state.streak + '. ' + el.status.textContent;
    }
  }

  buildPacks();
  buildKeyboard();
  load();
})();
