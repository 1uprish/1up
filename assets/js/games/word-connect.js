/* Word Connect · 1UP word game (category: word).
   Rules implemented: each level shows a wheel of 5–7 letters with one fixed centre letter and
   an empty interlocking crossword. A guess must be 3+ letters, use wheel letters within their
   count, and contain the centre letter. Submitting:
     · unfound target word → fills its slots (pop) and scores 10 points per letter;
     · listed bonus word (not on the board) → scores 2 points per letter, toast + message;
     · anything else (including a repeated find) → shake, message, guess cleared, no penalty.
   Three free hints per level reveal one hidden letter of an unfound target in the grid.
   Filling every slot completes the level → UP.result with Next level / Replay level (after the
   last level, Start over begins a new run at level 1 with score 0). No timer; there is no way
   to lose. Score is the run total; best total score and the highest level reached live in
   UP.store, and the current level (found words, bonus words, revealed letters, score) is saved
   after every action and restored on reload. Restart clears the current board and takes back
   the points scored on it.
   Levels: 24 curated boards. Every target and bonus word is checked against the cleaned
   ENABLE1 word-game dictionary (3–7 letters, only the level's letters, centre letter present);
   bonus words are regenerated with npm run wordbank. Grids were generated offline by
   interlocking words on shared letters.
   References: https://en.wikipedia.org/wiki/Wordscapes ; Wordscapes help centre
   https://peoplefun.helpshift.com/hc/en/6-wordscapes/ ; ENABLE1 https://github.com/dolph/dictionary */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="word-connect"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('word-connect');

  var HINTS = 3, PT = 10, PB = 2, GAP = 2;
  var LEVELS = [
    {"l":"TRAIN","c":"A","w":["TRAIN","RAIN","AIR","ANT","ART","RAN","RAT","TAN","TAR"],"b":["AIN","AIRN","AIRT","AIT","ANI","ANTI","RANI","RANT","RIA","RIANT","TAIN","TARN"],"rows":7,"cols":5,"pos":[[4,0,0],[6,0,0],[2,1,1],[3,4,1],[1,2,0],[0,2,1],[0,0,1],[2,0,0],[4,0,1]]},
    {"l":"PLANT","c":"A","w":["PLANT","PLAN","ANT","APT","LAP","NAP","PAL","PAN","PAT","TAP"],"b":["ALP","ALT","LAT","PANT","PLAT","TAN"],"rows":5,"cols":8,"pos":[[0,3,0],[2,0,0],[4,5,0],[0,5,1],[2,1,1],[0,0,1],[4,1,0],[0,3,1],[2,7,1],[2,5,0]]},
    {"l":"STONE","c":"O","w":["ONSET","STONE","NOSE","NOTE","TONE","ONE","SON","TON","TOE","NOT"],"b":["EON","EONS","NOES","NOS","NOTES","OES","ONES","ONS","OSE","SETON","SNOT","SONE","SOT","STENO","TOES","TONES","TONS"],"rows":5,"cols":7,"pos":[[2,2,0],[0,2,1],[0,4,1],[0,6,1],[1,2,1],[0,0,1],[0,2,0],[1,2,1],[4,0,0],[1,0,0]]},
    {"l":"SMILE","c":"I","w":["LIMES","SLIME","SMILE","ISLE","LIME","MILE","SEMI","SLIM","LIE"],"b":["ISM","LEI","LEIS","LIES","LIS","MIL","MILES","MILS","MIS","MISE","SEI","SIM"],"rows":4,"cols":9,"pos":[[2,4,0],[0,2,0],[3,0,0],[0,4,1],[2,4,0],[3,1,0],[0,2,1],[0,2,0],[1,0,0]]},
    {"l":"WATER","c":"A","w":["WATER","RATE","TEAR","WEAR","ARE","ART","ATE","EAR","EAT","RAT","TEA","WAR"],"b":["AWE","ERA","ETA","RAW","TAE","TAR","TARE","TAW","TAWER","TWA","TWAE","WAE","WARE","WART","WAT"],"rows":5,"cols":9,"pos":[[0,4,1],[1,3,0],[4,1,0],[0,6,1],[2,2,1],[2,6,0],[0,1,1],[3,4,0],[0,0,0],[0,8,1],[2,0,0],[0,6,0]]},
    {"l":"HOUSE","c":"E","w":["HOUSE","SHOE","HOSE","HOES","HUES","SHE","USE","SUE","HOE","HUE"],"b":["HES","OES","OSE"],"rows":4,"cols":10,"pos":[[2,0,0],[0,1,1],[0,3,1],[1,6,0],[0,3,0],[0,6,1],[3,7,0],[1,9,1],[1,6,0],[0,3,0]]},
    {"l":"ISLAND","c":"A","w":["ISLAND","SNAIL","DIAL","LAID","LAND","NAIL","SAIL","SAND","AID","AND","LAD","SAD"],"b":["ADS","AIDS","AIL","AILS","AIN","AINS","AIS","ALS","ANDS","ANI","ANIL","ANILS","ANIS","DAIS","DAL","DALS","DIALS","LADS","LAIN","LANDS","LAS","NAILS","NIDAL","SADI","SAID","SAIN","SAL","SIAL","SLAIN"],"rows":6,"cols":9,"pos":[[2,3,0],[4,4,0],[0,5,0],[0,3,1],[2,5,1],[2,7,1],[0,0,0],[3,0,0],[1,3,1],[3,1,0],[0,8,1],[3,0,1]]},
    {"l":"BRIDGE","c":"D","w":["BRIDGE","BRIDE","RIDGE","BIRD","DIRE","GRID","RIDE","BED","BID","DIE","RED","RID"],"b":["BEGIRD","BIDE","BIDER","BRED","DEB","DIB","DIG","DIRGE","DREG","DRIB","GED","GIBED","GID","GIED","GIRD","GRIDE","IRED","REBID"],"rows":6,"cols":10,"pos":[[0,1,0],[1,7,1],[0,2,1],[2,4,1],[5,4,0],[3,2,0],[2,7,1],[2,0,0],[2,0,1],[4,0,0],[2,7,0],[0,9,1]]},
    {"l":"SILVER","c":"I","w":["SLIVER","SILVER","LIVER","LIVES","EVIL","LIVE","RISE","VEIL","VILE","IRE","LIE"],"b":["ERVIL","ERVILS","EVILS","IRES","ISLE","LEI","LEIS","LIER","LIERS","LIES","LIRE","LIS","LIVERS","LIVRE","LIVRES","REI","REIS","RIEL","RIELS","RILE","RILES","RIVE","RIVES","SEI","SIR","SIRE","SIVER","SLIER","SRI","VEILS","VIE","VIER","VIERS","VIES","VILER","VIRES","VIRL","VIRLS","VIS","VISE"],"rows":6,"cols":9,"pos":[[0,7,1],[4,3,0],[1,7,1],[0,3,1],[0,0,1],[3,0,0],[0,5,0],[2,5,0],[2,5,1],[3,1,1],[1,2,0]]},
    {"l":"CASTLE","c":"C","w":["CLEATS","CASTLE","SCALE","LACES","CLEAT","CASE","CAST","CATS","LACE","ACT","CAT","ACE"],"b":["ACES","ACTS","ALEC","ALECS","CASTE","CATE","CATES","CEL","CELS","CELT","CELTS","CESTA","CLAST","ECLAT","ECLATS","LAC","LACS","SAC","SCAT","SEC","SECT","TACE","TACES","TALC","TALCS"],"rows":6,"cols":10,"pos":[[0,8,1],[1,4,0],[3,1,0],[0,5,1],[0,8,1],[5,0,0],[5,6,0],[0,1,1],[2,3,1],[0,0,0],[3,7,0],[3,3,1]]},
    {"l":"PIRATE","c":"A","w":["PIRATE","PAIR","TEAR","PEAR","ARE","ART","ATE","EAR","EAT","PAT","RAT","TEA"],"b":["AIR","AIRT","AIT","APE","APER","APT","APTER","ATRIP","ERA","ETA","IRATE","PAR","PARE","PART","PATE","PATER","PEA","PEART","PEAT","PIA","PIETA","PITA","PRAT","PRATE","RAP","RAPT","RATE","REAP","RETIA","RIA","TAE","TAP","TAPE","TAPER","TAPIR","TAR","TARE","TARP","TEPA","TERAI","TRAP"],"rows":6,"cols":8,"pos":[[1,0,0],[0,3,1],[3,0,0],[0,5,1],[3,6,1],[3,2,1],[5,1,0],[1,5,1],[1,7,1],[1,0,1],[3,5,0],[5,5,0]]},
    {"l":"FOREST","c":"O","w":["FOREST","FOSTER","STORE","FROST","FORT","ROSE","SOFT","SORE","SORT","FOR","ROT","TOE"],"b":["EROS","FETOR","FETORS","FOE","FOES","FORE","FORES","FORTE","FORTES","FORTS","FRO","FROE","FROES","OES","OFT","OFTER","ORE","ORES","ORS","ORT","ORTS","OSE","ROE","ROES","ROSET","ROTE","ROTES","ROTS","SOFTER","SOT","TOES","TOR","TORE","TORES","TORS","TORSE"],"rows":7,"cols":10,"pos":[[6,0,0],[1,2,1],[5,5,0],[2,5,1],[2,5,0],[3,0,0],[1,0,0],[0,6,0],[1,0,1],[4,7,1],[0,8,1],[3,9,1]]},
    {"l":"ANGLES","c":"L","w":["ANGLES","ANGEL","ANGLE","GLEAN","SALE","SEAL","LEAN","GLEN","ALE","GEL","LAG","LEG"],"b":["ALES","ALS","ANGELS","EGAL","ELAN","ELANS","ELS","GAL","GALE","GALES","GALS","GELS","GLANS","GLEANS","GLENS","LAGS","LANE","LANES","LANG","LAS","LASE","LEA","LEANS","LEAS","LEGS","LENS","SAL","SEL","SLAG","SLANG"],"rows":7,"cols":8,"pos":[[0,5,1],[2,3,1],[2,3,0],[4,3,0],[6,1,0],[0,1,1],[1,7,1],[3,0,0],[6,2,0],[3,0,1],[0,4,0],[1,0,0]]},
    {"l":"PLANET","c":"A","w":["PLANET","PLANT","PLATE","LATE","PLAN","ANT","APE","ATE","EAT","PAN","PAT","TAP"],"b":["ALE","ALP","ALT","ANE","ANTE","APT","ELAN","ETA","ETNA","LANE","LAP","LAT","LATEN","LEA","LEAN","LEANT","LEAP","LEAPT","LEPTA","NAE","NAP","NAPE","NEAP","NEAT","PAL","PALE","PALET","PANE","PANEL","PANT","PATE","PATEN","PEA","PEAL","PEAN","PEAT","PENAL","PETAL","PLANE","PLAT","PLATEN","PLEA","PLEAT","PLENA","TAE","TAEL","TALE","TAN","TAPE","TEA","TEAL","TELA","TEPA","TEPAL"],"rows":7,"cols":7,"pos":[[2,1,0],[0,3,1],[4,0,0],[4,1,0],[0,3,0],[5,4,0],[0,5,1],[4,6,1],[4,4,1],[4,0,1],[6,2,0],[0,1,1]]},
    {"l":"CANDLE","c":"L","w":["CANDLE","CLEAN","LANCE","CLAN","DEAL","LACE","LAND","LEAD","LEAN","LEND","LAD","LED"],"b":["ALE","ALEC","CEL","CLAD","CLADE","DAL","DALE","DECAL","DEL","ELAN","ELAND","ELD","LAC","LACED","LADE","LADEN","LANCED","LANE","LEA","NALED"],"rows":7,"cols":10,"pos":[[5,3,0],[1,5,1],[2,3,1],[0,6,0],[2,0,0],[6,0,0],[2,5,0],[0,0,0],[4,0,0],[0,7,1],[0,0,1],[4,8,1]]},
    {"l":"GARDEN","c":"E","w":["GARDEN","GRADE","RANGE","ANGER","DEAR","NEAR","READ","AGE","ARE","EAR","END","RED"],"b":["AGED","AGER","ANE","DANGER","DARE","DEAN","DEN","DREG","EARN","EGAD","ENG","ERA","ERG","ERN","GAE","GAED","GAEN","GANDER","GANE","GEAR","GED","GEN","NAE","NERD","RAGE","RAGED","RANGED","REDAN","REG","REGNA","REND"],"rows":6,"cols":10,"pos":[[0,2,1],[2,1,0],[5,0,0],[0,0,0],[0,8,1],[3,5,0],[5,6,0],[3,7,1],[1,6,0],[3,0,1],[2,5,1],[0,4,1]]},
    {"l":"MOTHER","c":"O","w":["MOTHER","OTHER","HOME","HERO","MORE","MOTH","TORE","HOT","ROT","TOE","ORE","HOE"],"b":["HOER","HOMER","METRO","MHO","MOR","MORT","MOT","MOTE","OHM","OMER","ORT","RHO","ROE","ROM","ROTE","THO","THRO","THROE","TOM","TOME","TOR"],"rows":6,"cols":10,"pos":[[0,4,0],[0,5,1],[0,2,1],[0,7,1],[4,3,0],[2,2,0],[2,9,1],[3,0,1],[2,7,0],[5,0,0],[5,7,0],[3,0,0]]},
    {"l":"SPIDER","c":"P","w":["SPIDER","PRIDE","PIER","RIPE","PIES","DRIP","RIPS","PER","PIE","RIP","DIP","SIP"],"b":["DIPS","DRIPS","PED","PEDS","PERI","PERIS","PES","PIED","PIERS","PIS","PRIDES","PRIED","PRIES","PRISE","PRISED","PSI","REDIP","REDIPS","REP","REPS","RIPED","RIPES","SIPE","SIPED","SPED","SPEIR","SPIED","SPIER","SPIRE","SPIRED"],"rows":6,"cols":9,"pos":[[3,0,0],[1,2,1],[5,5,0],[0,7,1],[5,0,0],[2,5,1],[1,0,0],[0,5,0],[5,5,0],[0,7,1],[2,5,0],[3,0,1]]},
    {"l":"THUNDER","c":"E","w":["THUNDER","HUNTER","UNDER","TREND","TRUE","RENT","TUNE","THE","HER","END","RED","TEN"],"b":["DEN","DENT","DUE","DUET","DUNE","DURE","EDH","ERN","ETH","HEN","HENT","HERD","HERN","HET","HUE","HUED","HUNTED","NERD","NET","NUDE","NUDER","REND","RET","RUDE","RUE","RUED","RUNE","TED","TEND","TERN","THEN","TRUED","TUNED","TUNER","TURNED","UNDE"],"rows":7,"cols":10,"pos":[[0,6,1],[3,4,0],[0,8,1],[6,5,0],[1,0,0],[0,3,0],[4,1,0],[4,1,1],[3,4,1],[6,1,0],[0,3,1],[1,0,1]]},
    {"l":"PICTURE","c":"E","w":["PICTURE","PRICE","TRUCE","TRUE","PURE","RICE","CURE","TIRE","EPIC","PIER","ICE","PET"],"b":["CEP","CIRE","CITE","CITER","CREPT","CRIPE","CRUET","CUE","CUPRITE","CURET","CURIE","CURITE","CUTE","CUTER","CUTIE","ECRU","ECU","ERUCT","ERUPT","ETIC","ETUI","IRE","PEC","PER","PERI","PERT","PICE","PIE","PRECUT","PUCE","REC","RECTI","RECUT","REI","REP","RET","RIPE","RITE","RUE","TIE","TIER","TRICE","TRIPE","UREIC","URETIC","UTERI"],"rows":7,"cols":10,"pos":[[4,0,0],[2,1,1],[0,6,1],[0,9,1],[3,4,1],[3,8,1],[3,6,0],[1,4,0],[2,0,0],[6,6,0],[0,0,1],[6,0,0]]},
    {"l":"TROUBLE","c":"E","w":["TROUBLE","BUTLER","ROUTE","TRUE","BLUE","RULE","BELT","TUBE","BORE","TORE","ROBE","LET"],"b":["BEL","BET","BLET","BLUER","BLUET","BOLE","BOLTER","BOTEL","BOULE","BRUTE","BURET","BUTE","BUTEO","BUTLE","EURO","LEU","LOBE","LORE","LUBE","LURE","LUTE","OBE","OLE","ORE","ORLE","OUTER","OUTRE","REB","REBUT","RET","ROBLE","ROE","ROLE","ROTE","ROUBLE","ROUE","RUBE","RUBLE","RUE","TEL","TOE","TOLE","TUBER","TULE"],"rows":7,"cols":10,"pos":[[5,3,0],[1,9,1],[2,3,1],[0,0,0],[3,6,1],[0,7,1],[3,6,0],[6,0,0],[2,1,0],[0,5,0],[0,1,1],[4,0,1]]},
    {"l":"BLANKET","c":"E","w":["BLANKET","TABLE","ANKLE","TAKE","LATE","ABLE","BEAT","LAKE","BELT","EAT","TEN","TEA"],"b":["ABET","ALE","ANE","ANKLET","ANTE","ATE","BAKE","BALE","BANE","BATE","BEAK","BEAN","BEL","BEN","BENT","BET","BETA","BLAE","BLATE","BLEAK","BLEAT","BLENT","BLET","ELAN","ELK","ETA","ETNA","KAE","KALE","KANE","KEA","KEN","KENT","KNELT","LANE","LATEN","LATKE","LEA","LEAK","LEAN","LEANT","LEK","LENT","LET","NABE","NAE","NEAT","NEB","NET","TAE","TAEL","TAKEN","TALE","TEAK","TEAL","TEL","TELA"],"rows":7,"cols":9,"pos":[[2,2,0],[6,0,0],[2,4,1],[0,6,1],[0,8,1],[1,2,1],[3,0,1],[5,4,0],[0,3,0],[4,0,1],[4,7,1],[1,0,0]]},
    {"l":"CABINET","c":"N","w":["CABINET","CABIN","ENACT","NICE","NEAT","CENT","CANT","ANTE","CAN","BIN","TAN","ANT"],"b":["ACETIN","ACNE","ACTIN","AIN","ANE","ANI","ANTI","ANTIC","BAN","BANE","BANI","BEAN","BEN","BENT","BINATE","BINE","BINT","CAIN","CANE","CINE","ENATIC","ENTIA","ETNA","NAB","NABE","NAE","NEB","NET","NIB","NIT","NITE","TAIN","TEN","TENIA","TIN","TINE","TINEA"],"rows":7,"cols":9,"pos":[[4,2,0],[1,5,1],[2,3,1],[1,7,1],[6,0,0],[1,5,0],[0,1,0],[2,0,0],[0,1,1],[6,6,0],[4,8,1],[2,0,1]]},
    {"l":"PROBLEM","c":"O","w":["PROBLEM","PROBE","MORE","ROLE","ROPE","POLE","POEM","MOLE","ROBE","LOBE","PRO","ORE"],"b":["BOLE","BOP","BORE","BRO","BROME","LOB","LOP","LOPE","LOPER","LORE","MOB","MOL","MOP","MOPE","MOPER","MOR","MOREL","OBE","OLE","OMBER","OMBRE","OMER","OPE","ORB","ORLE","POL","POLER","POM","POME","PORE","PROEM","PROLE","PROM","REBOP","REPO","ROB","ROBLE","ROE","ROM","ROMP"],"rows":7,"cols":10,"pos":[[1,0,0],[4,0,0],[1,6,1],[3,2,1],[3,6,0],[3,8,1],[6,0,0],[0,9,1],[4,1,0],[1,4,1],[0,1,1],[6,6,0]]}
  ];

  var el = {
    level: root.querySelector('[data-level]'),
    found: root.querySelector('[data-found]'),
    score: root.querySelector('[data-score]'),
    best: root.querySelector('[data-best]'),
    hints: root.querySelector('[data-hints]'),
    hintBtn: root.querySelector('[data-hint]'),
    restart: root.querySelector('[data-restart]'),
    stage: root.querySelector('[data-stage]'),
    wrap: root.querySelector('[data-board-wrap]'),
    board: root.querySelector('[data-board]'),
    guess: root.querySelector('[data-guess]'),
    del: root.querySelector('[data-del]'),
    submit: root.querySelector('[data-submit]'),
    wheel: root.querySelector('[data-wheel]'),
    msg: root.querySelector('[data-msg]'),
    overlay: root.querySelector('[data-overlay]'),
    status: root.querySelector('[data-status]')
  };

  var best = Math.max(0, Math.floor(Number(store.get('best', 0)) || 0));
  var maxLevel = Math.max(0, Math.floor(Number(store.get('maxLevel', 0)) || 0));
  var st = null;
  var cells = [];
  var foundSet = {};
  var typed = [];
  var busy = false;
  var resultToken = 0;
  var shakeTimer = 0;

  /* ---------- helpers ---------- */
  function level() { return LEVELS[st.level]; }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function countIn(str, ch) { var n = 0; for (var i = 0; i < str.length; i++) if (str.charAt(i) === ch) n++; return n; }
  function bump(node) { node.classList.remove('is-bump'); void node.offsetWidth; node.classList.add('is-bump'); }
  function setMsg(text, kind) {
    el.msg.textContent = text || '';
    el.msg.className = 'gwc-msg' + (kind ? ' is-' + kind : '');
  }
  function shake() {
    clearTimeout(shakeTimer);
    el.guess.classList.remove('is-bad');
    void el.guess.offsetWidth;
    el.guess.classList.add('is-bad');
    shakeTimer = setTimeout(function () { el.guess.classList.remove('is-bad'); }, 300);
  }

  /* ---------- board ---------- */
  function layout() {
    if (!st) return;
    var lv = level();
    var sw = el.stage.clientWidth;
    if (!sw) return;
    // Wide stages put the board beside the wheel; narrow ones stack them.
    var wide = sw >= 520;
    el.stage.classList.toggle('is-wide', wide);
    var w = el.wrap.clientWidth;
    if (!w) return;
    var maxH = wide ? 288 : (window.innerWidth <= 560 ? 186 : 236);
    var cell = Math.floor(Math.min((w - (lv.cols - 1) * GAP) / lv.cols, (maxH - (lv.rows - 1) * GAP) / lv.rows, 42));
    if (cell < 12) cell = 12;
    el.board.style.setProperty('--gwc-cell', cell + 'px');
    el.board.style.setProperty('--gwc-cols', String(lv.cols));
    el.board.style.width = (cell * lv.cols + GAP * (lv.cols - 1)) + 'px';
    el.board.style.height = (cell * lv.rows + GAP * (lv.rows - 1)) + 'px';
    el.board.style.fontSize = Math.max(10, Math.round(cell * 0.5)) + 'px';
  }

  function buildBoard() {
    var lv = level();
    cells = [];
    var frag = document.createDocumentFragment();
    var r, c, i;
    for (r = 0; r < lv.rows; r++) {
      for (c = 0; c < lv.cols; c++) {
        var e = document.createElement('span');
        e.className = 'gwc-cell';
        e.setAttribute('aria-hidden', 'true');
        cells.push({ el: e, words: [] });
        frag.appendChild(e);
      }
    }
    for (i = 0; i < lv.w.length; i++) {
      var w = lv.w[i], pos = lv.pos[i];
      for (var k = 0; k < w.length; k++) {
        var rr = pos[0] + (pos[2] ? k : 0), cc = pos[1] + (pos[2] ? 0 : k);
        cells[rr * lv.cols + cc].words.push({ wi: i, k: k, ch: w.charAt(k) });
      }
    }
    for (i = 0; i < cells.length; i++) if (!cells[i].words.length) cells[i].el.classList.add('is-void');
    el.board.replaceChildren(frag);
    layout();
  }

  function paintCells() {
    var lv = level();
    foundSet = {};
    for (var f = 0; f < st.found.length; f++) foundSet[st.found[f]] = true;
    for (var i = 0; i < cells.length; i++) {
      var cell = cells[i];
      if (!cell.words.length) continue;
      var found = false, rev = false, ch = '';
      for (var j = 0; j < cell.words.length; j++) {
        var ref = cell.words[j], w = lv.w[ref.wi];
        if (foundSet[w]) { found = true; ch = ref.ch; break; }
        if (st.rev[ref.wi].indexOf(ref.k) !== -1) { rev = true; ch = ref.ch; }
      }
      cell.el.classList.toggle('is-found', found);
      cell.el.classList.toggle('is-rev', !found && rev);
      cell.el.textContent = found || rev ? ch : '';
    }
  }

  /* ---------- wheel + guess ---------- */
  function buildWheel() {
    var lv = level();
    el.wheel.replaceChildren();
    var out = lv.l.replace(lv.c, '').split('');
    var seed = ((st.level + 1) * 2654435761) % 4294967296;
    for (var i = out.length - 1; i > 0; i--) {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      var j = seed % (i + 1), tmp = out[i];
      out[i] = out[j]; out[j] = tmp;
    }
    var n = out.length;
    out.concat([lv.c]).forEach(function (ch, idx) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'gwc-ltr' + (idx === n ? ' is-centre' : '');
      b.setAttribute('data-ch', ch);
      b.setAttribute('aria-label', 'Letter ' + ch + (idx === n ? ', centre letter' : ''));
      if (idx < n) b.style.setProperty('--a', (-90 + idx * 360 / n) + 'deg');
      b.textContent = ch;
      el.wheel.appendChild(b);
    });
  }

  function renderGuess() {
    var lv = level();
    el.guess.replaceChildren();
    if (!typed.length) {
      var ph = document.createElement('span');
      ph.className = 'gwc-guess__ph';
      ph.textContent = 'Spell a word';
      el.guess.appendChild(ph);
    } else {
      for (var i = 0; i < typed.length; i++) {
        var s = document.createElement('span');
        s.className = 'gwc-guess__ch';
        s.textContent = typed[i];
        el.guess.appendChild(s);
      }
    }
    el.guess.setAttribute('aria-label', typed.length ? 'Current word: ' + typed.join('') : 'Current word: empty');
    el.guess.classList.toggle('is-empty', typed.length === 0);
    var used = {};
    for (i = 0; i < typed.length; i++) used[typed[i]] = (used[typed[i]] || 0) + 1;
    var btns = el.wheel.children;
    for (i = 0; i < btns.length; i++) {
      var ch = btns[i].getAttribute('data-ch');
      btns[i].disabled = (used[ch] || 0) >= countIn(lv.l, ch);
    }
  }

  function addLetter(ch) {
    if (!st || busy || overlayOpen()) return;
    var lv = level();
    if (lv.l.indexOf(ch) === -1) return;
    if (typed.length >= lv.l.length) return;
    var used = 0;
    for (var i = 0; i < typed.length; i++) if (typed[i] === ch) used++;
    if (used >= countIn(lv.l, ch)) { setMsg(ch + ' is already used.', 'bad'); return; }
    typed.push(ch);
    renderGuess();
    if (el.msg.classList.contains('is-bad')) setMsg('', '');
  }

  function delLetter() {
    if (!st || busy || overlayOpen() || !typed.length) return;
    typed.pop();
    renderGuess();
  }

  function clearGuess() {
    if (!st || busy || overlayOpen() || !typed.length) return;
    typed = [];
    renderGuess();
  }

  /* ---------- state + rendering ---------- */
  function hintTarget() {
    if (!st) return null;
    var lv = level(), shown = {}, ci, j, i, k;
    for (ci = 0; ci < cells.length; ci++) {
      for (j = 0; j < cells[ci].words.length; j++) {
        var ref = cells[ci].words[j];
        if (foundSet[lv.w[ref.wi]] || st.rev[ref.wi].indexOf(ref.k) !== -1) { shown[ci] = 1; break; }
      }
    }
    var wi = -1, open = [];
    for (i = 0; i < lv.w.length; i++) {
      if (st.found.indexOf(lv.w[i]) !== -1) continue;
      var pos = lv.pos[i], cand = [];
      for (k = 0; k < lv.w[i].length; k++) {
        var at = (pos[0] + (pos[2] ? k : 0)) * lv.cols + pos[1] + (pos[2] ? 0 : k);
        if (!shown[at] && st.rev[i].indexOf(k) === -1) cand.push(k);
      }
      if (cand.length && (wi === -1 || lv.w[i].length > lv.w[wi].length)) { wi = i; open = cand; }
    }
    return wi === -1 ? null : { wi: wi, open: open };
  }
  function renderHud() {
    var lv = level();
    el.level.textContent = String(st.level + 1);
    el.found.textContent = st.found.length + '/' + lv.w.length;
    el.score.textContent = UP.fmt.num(st.score);
    el.best.textContent = UP.fmt.num(best);
    var left = Math.max(0, HINTS - st.hints);
    el.hints.textContent = String(left);
    el.hintBtn.disabled = left <= 0 || st.found.length >= lv.w.length || !hintTarget();
    el.hintBtn.setAttribute('aria-label', 'Hint, ' + left + ' left');
    el.board.setAttribute('aria-label', 'Crossword grid, ' + st.found.length + ' of ' + lv.w.length + ' words filled');
  }

  function save() {
    if (!st) return;
    store.set('state', {
      v: 1, level: st.level, score: st.score, gain: st.gain,
      found: st.found.slice(), bonus: st.bonus.slice(),
      rev: st.rev.map(function (a) { return a.slice(); }), hints: st.hints
    });
    store.set('best', best);
    store.set('maxLevel', Math.max(maxLevel, st.level));
  }

  function loadLevel() {
    var lv = level();
    resultToken++;
    busy = false;
    var rev = [];
    for (var i = 0; i < lv.w.length; i++) rev.push(Array.isArray(st.rev[i]) ? st.rev[i].slice() : []);
    st.rev = rev;
    typed = [];
    el.overlay.replaceChildren();
    el.guess.classList.remove('is-bad');
    setMsg('', '');
    buildBoard();
    buildWheel();
    renderGuess();
    paintCells();
    renderHud();
  }

  function addScore(pts) {
    st.score += pts;
    st.gain += pts;
    if (st.score > best) { best = st.score; store.set('best', best); }
    renderHud();
    bump(el.score);
  }

  /* ---------- flow ---------- */
  function submit() {
    if (!st || busy || overlayOpen()) return;
    var lv = level();
    if (!typed.length) {
      shake();
      setMsg('Tap letters on the wheel to spell a word.', 'bad');
      return;
    }
    var word = typed.join('');
    var wi = lv.w.indexOf(word);
    if (wi !== -1 && st.found.indexOf(word) === -1) {
      var pts = word.length * PT;
      st.found.push(word);
      typed = [];
      renderGuess();
      paintCells();
      addScore(pts);
      UP.sfx('ok');
      setMsg(word + ' +' + pts, 'ok');
      el.status.textContent = 'Found ' + word + '. Plus ' + pts + ' points. ' + st.found.length + ' of ' + lv.w.length + ' words found.';
      save();
      if (st.found.length === lv.w.length) complete(false);
      return;
    }
    var bi = lv.b.indexOf(word);
    if (wi === -1 && bi !== -1 && st.bonus.indexOf(word) === -1) {
      var bp = word.length * PB;
      st.bonus.push(word);
      typed = [];
      renderGuess();
      addScore(bp);
      UP.sfx('ok');
      UP.toast('Bonus word ' + word + ' +' + bp);
      setMsg('Bonus word +' + bp, 'ok');
      el.status.textContent = 'Bonus word ' + word + '. Plus ' + bp + ' points.';
      save();
      return;
    }
    typed = [];
    renderGuess();
    UP.sfx('bad');
    shake();
    if (wi !== -1 || bi !== -1) {
      setMsg('Already found: ' + word + '.', 'bad');
      el.status.textContent = word + ' has already been found.';
    } else {
      setMsg(word + ' is not on this board.', 'bad');
      el.status.textContent = word + ' is not accepted. Try another word.';
    }
  }

  function complete(silent) {
    var lv = level();
    busy = true;
    var tok = ++resultToken;
    var last = st.level === LEVELS.length - 1;
    save();
    renderHud();
    el.status.textContent = 'Level ' + (st.level + 1) + ' complete. ' + st.found.length + ' words found. Score ' + st.score + '.';
    if (!silent) UP.sfx('win');
    setTimeout(function () {
      if (tok !== resultToken) return;
      UP.result({
        mount: el.overlay,
        kicker: 'Level ' + (st.level + 1) + ' of ' + LEVELS.length + ' cleared',
        title: last ? 'Final board filled.' : 'Board filled.',
        text: 'Level ' + (st.level + 1) + ' cleared with ' + st.found.length + ' words' +
          (st.bonus.length ? ' and ' + st.bonus.length + ' bonus word' + (st.bonus.length === 1 ? '' : 's') : '') +
          '. Hints used: ' + st.hints + '.' + (last ? ' That was the last board; starting over resets the run score.' : ''),
        stats: [
          ['Level score', UP.fmt.num(st.gain)],
          ['Total score', UP.fmt.num(st.score)],
          ['Best', UP.fmt.num(best)],
          ['Words', lv.w.length + ' / ' + lv.w.length]
        ],
        actions: [
          { id: 'next', label: last ? 'Start over' : 'Next level', kind: 'primary' },
          { id: 'replay', label: 'Replay level', kind: 'secondary' }
        ]
      }).then(function (id) {
        if (tok !== resultToken) return;
        el.overlay.replaceChildren();
        busy = false;
        if (id === 'replay') replayLevel(false);
        else nextLevel();
      });
    }, silent ? 0 : 420);
  }

  function nextLevel() {
    var last = st.level === LEVELS.length - 1;
    var idx = last ? 0 : st.level + 1;
    if (idx > maxLevel) { maxLevel = idx; store.set('maxLevel', maxLevel); }
    st = { level: idx, score: last ? 0 : st.score, gain: 0, found: [], bonus: [], rev: [], hints: 0 };
    loadLevel();
    save();
    UP.sfx('tap');
    el.status.textContent = 'Level ' + (idx + 1) + '. Find ' + LEVELS[idx].w.length + ' words.';
  }

  function replayLevel(sfx) {
    if (!st) return;
    st.score = Math.max(0, st.score - st.gain);
    st.gain = 0; st.found = []; st.bonus = []; st.rev = []; st.hints = 0;
    loadLevel();
    save();
    if (sfx) UP.sfx('tap');
    el.status.textContent = 'Level ' + (st.level + 1) + ' restarted. Find ' + level().w.length + ' words.';
  }

  function useHint() {
    if (!st || busy || overlayOpen()) return;
    var lv = level();
    if (st.hints >= HINTS) return;
    var target = hintTarget();
    if (!target) { setMsg('Every remaining letter is already visible.', 'hint'); renderHud(); return; }
    var wi = target.wi, open = target.open;
    st.rev[wi].push(open[Math.floor(Math.random() * open.length)]);
    st.hints += 1;
    paintCells();
    renderHud();
    save();
    UP.sfx('tap');
    var left = HINTS - st.hints;
    setMsg('Hint: one letter of a ' + lv.w[wi].length + '-letter word revealed. ' + left + ' left.', 'hint');
    el.status.textContent = 'Hint used. One letter revealed. ' + left + ' hint' + (left === 1 ? '' : 's') + ' left for this level.';
  }

  /* ---------- persistence ---------- */
  function validState(s) {
    if (!s || typeof s !== 'object' || s.v !== 1) return false;
    if (typeof s.level !== 'number' || Math.floor(s.level) !== s.level || s.level < 0 || s.level >= LEVELS.length) return false;
    var lv = LEVELS[s.level], i, k;
    if (typeof s.score !== 'number' || !isFinite(s.score) || s.score < 0 || Math.floor(s.score) !== s.score) return false;
    if (typeof s.gain !== 'number' || !isFinite(s.gain) || s.gain < 0 || s.gain > s.score || Math.floor(s.gain) !== s.gain) return false;
    if (typeof s.hints !== 'number' || Math.floor(s.hints) !== s.hints || s.hints < 0 || s.hints > HINTS) return false;
    if (!Array.isArray(s.found) || s.found.length > lv.w.length) return false;
    for (i = 0; i < s.found.length; i++) {
      if (typeof s.found[i] !== 'string' || lv.w.indexOf(s.found[i]) === -1 || s.found.indexOf(s.found[i]) !== i) return false;
    }
    if (!Array.isArray(s.bonus) || s.bonus.length > lv.b.length) return false;
    for (i = 0; i < s.bonus.length; i++) {
      if (typeof s.bonus[i] !== 'string' || lv.b.indexOf(s.bonus[i]) === -1 || s.bonus.indexOf(s.bonus[i]) !== i) return false;
    }
    if (!Array.isArray(s.rev) || s.rev.length !== lv.w.length) return false;
    for (i = 0; i < s.rev.length; i++) {
      var arr = s.rev[i];
      if (!Array.isArray(arr) || arr.length > lv.w[i].length) return false;
      for (k = 0; k < arr.length; k++) {
        var p = arr[k];
        if (typeof p !== 'number' || Math.floor(p) !== p || p < 0 || p >= lv.w[i].length || arr.indexOf(p) !== k) return false;
      }
    }
    return true;
  }

  function load() {
    var saved = store.get('state', null);
    if (validState(saved)) {
      st = {
        level: saved.level, score: saved.score, gain: saved.gain,
        found: saved.found.slice(), bonus: saved.bonus.slice(),
        rev: saved.rev.map(function (a) { return a.slice(); }), hints: saved.hints
      };
      if (st.level > maxLevel) { maxLevel = st.level; store.set('maxLevel', maxLevel); }
      loadLevel();
      if (st.found.length === level().w.length) complete(true);
      else el.status.textContent = 'Level ' + (st.level + 1) + ' restored. ' + st.found.length + ' of ' + level().w.length + ' words found. Score ' + st.score + '.';
      return;
    }
    st = { level: 0, score: 0, gain: 0, found: [], bonus: [], rev: [], hints: 0 };
    loadLevel();
    save();
    el.status.textContent = 'Level 1. Find ' + LEVELS[0].w.length + ' words. The centre letter is in every word.';
  }

  /* ---------- events ---------- */
  el.wheel.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.gwc-ltr') : null;
    if (!b || b.disabled) return;
    addLetter(b.getAttribute('data-ch'));
    UP.sfx('tap');
    if (e.detail) b.blur();
  });
  el.del.addEventListener('click', function (e) {
    delLetter();
    if (e.detail) el.del.blur();
  });
  el.submit.addEventListener('click', function (e) {
    submit();
    if (e.detail) el.submit.blur();
  });
  el.hintBtn.addEventListener('click', function (e) {
    useHint();
    if (e.detail) el.hintBtn.blur();
  });
  el.restart.addEventListener('click', function (e) {
    if (busy || overlayOpen()) return;
    replayLevel(true);
    if (e.detail) el.restart.blur();
  });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (!st || busy || overlayOpen()) return;
    var k = e.key;
    if (k === 'Enter') {
      if (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY') return;
      e.preventDefault();
      if (!e.repeat) submit();
      return;
    }
    if (k === 'Backspace') { e.preventDefault(); delLetter(); return; }
    if (k === 'Escape' || k === 'Delete') { e.preventDefault(); clearGuess(); return; }
    if (k === ' ') {
      if (tag === 'BUTTON' || tag === 'A') return;
      e.preventDefault();
      if (!e.repeat) submit();
      return;
    }
    if (k.length === 1) {
      var ch = k.toUpperCase();
      if (ch >= 'A' && ch <= 'Z') { e.preventDefault(); addLetter(ch); }
    }
  });

  if (window.ResizeObserver) new ResizeObserver(layout).observe(el.wrap);
  window.addEventListener('resize', layout);

  load();
})();
