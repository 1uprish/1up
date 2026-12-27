(function () {
  'use strict';
  var root = document.querySelector('[data-game="anagrams"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('anagrams');
  var ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ!#$%&\'()*+,-./:;<=>?@[]^_`{|}~';
  var TOKENS = 'ing ed er le ier es te ic ly ng st al ne on able an in ie en se or ia ss us ar ge ra la id is ma ke ike re it ve ul ch me li ti ta um de ous ful at ol ea ce sh il ur ble age oid'.split(' ');
  /* Everyday-word list used for the rack's required words so 'clear the rack' is reachable. */
  var COMMON = new Set((
    'that this with from your have more will home about page search free other time they site what which their news ' +
    'there only when contact here business also help view online first been would were services some these click ' +
    'like service than find price date back people list name just over state year into email health world next used ' +
    'work last most products music data make them should product system post city policy number such please support ' +
    'message after best software then good video well where info rights public books high school through each links ' +
    'review years order very privacy book items company read group need many user said does under general research ' +
    'mail full reviews program life know games days part could great united hotel real item center must store ' +
    'travel comments made report member details line terms before hotels send right type because local those using ' +
    'results office national design take posted internet address within states area want phone shipping reserved ' +
    'subject between forum family long based code show even black check special prices website index being women ' +
    'much sign file link open today south case project same pages version section found sports house related ' +
    'security both county photo game members power while care network down computer systems three total place ' +
    'download without access think north current posts media control water history pictures size personal since ' +
    'guide shop board location change white text small rating rate children during return students shopping account ' +
    'times sites level digital profile previous form events love john main call hours image title another shall ' +
    'property class still money quality every listing content country private little visit save tools reply ' +
    'customer compare movies include college value article card jobs provide food source author press learn sale ' +
    'around print course process teen room stock training credit point join science advanced west sales look ' +
    'english left team estate select windows photos thread week category note live large gallery table register ' +
    'however market library really action start series model features industry plan human provided required second ' +
    'cost movie forums march better yahoo going medical test friend come server study cart staff articles feedback ' +
    'again play looking issues never users complete street topic comment things working against standard person ' +
    'below mobile less blog party payment login student programs offers legal above recent park stores side problem ' +
    'give memory social august quote language story sell options rates create body young field east paper single ' +
    'club example girls password latest road gift question changes night hard texas four poker status browse issue ' +
    'range building seller court always result audio light write offer blue groups easy given files event release ' +
    'analysis request china making picture needs possible might month major star areas future space hand cards ' +
    'problems meeting become interest child keep enter share similar garden schools million added listed baby ' +
    'learning energy delivery popular term film stories journal reports welcome central images notice original head ' +
    'radio until cell color self council away includes track archive once others format least society months safety ' +
    'friends sure trade edition cars messages tell further updated able having provides already green studies close ' +
    'common drive specific several gold living called short arts display limited powered means director daily beach ' +
    'past natural whether five upon period planning database says official weather land average done window region ' +
    'island record direct records district calendar costs style front update parts ever early miles sound resource ' +
    'present either document word works material bill written talk federal hosting rules final adult tickets thing ' +
    'centre cheap kids finance true minutes else mark third rock gifts reading topics tips plus auto cover usually ' +
    'edit together videos percent fast function fact unit getting global meet economic player projects lyrics often ' +
    'submit amount watch included feel though bank risk thanks deals various words weight town heart received ' +
    'choose archives points magazine error camera girl toys clear golf receive domain methods chapter makes ' +
    'policies loan wide beauty manager position taken sort listings models known half cases step simple quick none ' +
    'wireless license lake whole annual later basic shows church method purchase active response practice hardware ' +
    'figure fire holiday chat enough designed along among death writing speed loss face brand discount higher ' +
    'effects created remember yellow increase kingdom base near thought stuff french storage japan doing loans ' +
    'shoes entry stay nature orders summary turn mean growth notes agency king activity copy although drug pics ' +
    'western income force cash overall river package contents seen players engine port album regional stop supplies ' +
    'started views plans double build screen exchange types soon lines continue across benefits needed season apply ' +
    'someone held anything printer believe effect asked mind casino lost tour menu volume cross anyone mortgage ' +
    'hope silver wish inside solution mature role rather weeks addition came supply nothing certain running lower ' +
    'union jewelry clothing fine names hour skills bush islands advice career military rental decision leave teens ' +
    'huge woman kind sellers middle move cable taking values division coming object lesbian machine logo length ' +
    'actually nice score client returns capital follow sample sent shown culture band flash lead choice went ' +
    'starting courses consumer airport foreign artist outside levels channel letter mode phones ideas fund summer ' +
    'allow degree contract button releases homes super male matter custom almost took located multiple editor cause ' +
    'song focus late fall featured idea rooms female primary cancer numbers reason tool browser spring answer voice ' +
    'friendly schedule purpose feature comes police everyone approach cameras brown physical hill maps medicine ' +
    'deal hold ratings forms glass happy smith wanted thank safe unique survey prior sport ready feed animal ' +
    'sources regular secure simply evidence station round favorite option master valley recently probably rentals ' +
    'built blood improve hall larger anti networks earth parents impact transfer kitchen strong wedding hospital ' +
    'ground overview ship owners disease paid perfect hair classic basis command cities express anal award distance ' +
    'tree peter ensure thus wall involved extra partners budget rated guides success maximum existing quite ' +
    'selected amazon patients warning wine horse vote forward flowers stars lists owner retail animals useful ' +
    'directly ways rule housing takes bring catalog searches trying mother told traffic joined input strategy feet ' +
    'agent valid modern senior teaching door grand testing trial charge units instead cool normal wrote ships ' +
    'entire leading metal positive fitness opinion football abstract uses output funds greater likely develop ' +
    'artists java guest seems pass trust contains session republic fees vacation century academic skin graphics ' +
    'expected ring grade dating pacific mountain filter mailing vehicle longer consider northern behind panel floor ' +
    'german buying match proposed default require boys outdoor deep morning allows rest protein plant reported pool ' +
    'mini politics partner authors boards faculty parties fish mission string sense modified pack released stage ' +
    'internal goods born unless detailed race approved target except ability maybe moving brands places pretty ' +
    'southern yourself winter battery youth pressure boston debt keywords medium core break purposes sets dance ' +
    'wood itself defined papers playing awards studio reader virtual device answers rent remote dark external apple ' +
    'offered theory enjoy remove surface minimum visual host variety teachers martin manual block subjects agents ' +
    'repair fair civil steel songs fixed wrong hands finally updates desktop classes paris gets sector capacity ' +
    'requires jersey fully father electric quotes officer driver dead respect unknown mike trip worth poor teacher ' +
    'eyes workers farm peace campus showing creative coast benefit progress funding devices lord grant agree ' +
    'fiction hear watches careers beyond goes families museum blogs wife accepted former hits zone complex jack ' +
    'flat flow agencies parent setting scale stand economy highest helpful monthly critical frame musical path ' +
    'employee chief gives bottom packages detail laws changed heard begin colorado royal clean switch largest ' +
    'titles relevant justice connect bible basket applied weekly demand suite square advance skip diet army auction ' +
    'gear allowed correct nation selling lots piece sheet firm seven older elements species jump cells module ' +
    'resort facility random pricing minister motion looks fashion visitors monitor trading forest calls whose ' +
    'coverage couple giving chance vision ball ending clients actions listen discuss accept goal sold wind clinical ' +
    'sciences markets lowest highly appear lives currency leather palm patient actual stone commerce perhaps ' +
    'persons tests village accounts amateur pain factors coffee settings buyer cultural easily oral ford poster ' +
    'edge root closed holidays pink balance graduate replies shot initial label thinking canon hardcore league ' +
    'waste minute provider optional cold sections chair fishing effort phase fields fantasy letters motor context ' +
    'install shirt apparel foot mass crime count breast quickly dollars websites religion claim driving surgery ' +
    'patch heat wild measures miss chemical doctor task reduce brought himself enable exercise leader diamond soft ' +
    'servers alone meetings seconds jones keyword flight congress fuel username walk produced wait pocket saint ' +
    'rose freedom argument creating drugs joint premium fresh attorney upgrade factor growing stream pick hearing ' +
    'eastern auctions therapy entries dates signed upper serious prime limit began louis steps errors shops bondage ' +
    'efforts informed thoughts creek worked quantity urban sorted myself tours platform load labor nursing defense ' +
    'machines tags heavy covered recovery guys merchant expert protect drop solid became orange vehicles prevent ' +
    'theme rich campaign marine guitar finding examples saying spirit claims seem affairs touch intended towards ' +
    'goals hire election suggest branch charges serve reasons magic mount smart talking gave ones tits avoid manage ' +
    'corner rank element birth virus abuse requests separate quarter tables define racing facts column plants faith ' +
    'chain identify avenue missing died domestic moved reach mental viewed moment extended sequence inch attack ' +
    'sorry centers opening damage reserve recipes gamma plastic produce snow placed truth counter failure follows ' +
    'weekend dollar camp films bridge native fill movement printing baseball owned approval draft chart played ' +
    'contacts readers clubs equal matching offering shirts profit leaders posters variable expect parking compared ' +
    'workshop gone codes kinds golden teams fort lighting senate forces funny brother gene turned portable tried ' +
    'disc returned pattern boat named theatre laser earlier sponsor icon warranty harry objects ends delete evening ' +
    'assembly nuclear taxes mouse signal criminal issued brain powerful dream obtained false cast flower felt ' +
    'passed supplied falls soul aids opinions promote stated stats appears carry flag decided covers hello designs ' +
    'maintain tourism priority adults clips savings graphic atom payments binding brief ended winning eight iron ' +
    'straight script served wants prepared void dining alert disk queen credits clearly handle sweet desk criteria ' +
    'hong vice truck behavior enlarge revenue measure changing votes duty looked bear gain festival ocean flights ' +
    'experts signs lack depth whatever logged laptop vintage train exactly explore concept nearly eligible checkout ' +
    'reality forgot handling origin knew gaming feeds billion faster bought nations route followed broken frank ' +
    'alaska zoom blow battle anime speak protocol query clip equity speech wire rural shared sounds tape judge acid ' +
    'bytes cent forced fight height null zero speaker filed obtain offices designer remain managed failed marriage ' +
    'roll banks secret bath kelly leads negative theater springs perform healthy font assets injury joseph ministry ' +
    'drivers lawyer figures married proposal sharing portal waiting birthday beta fail gratis banking toward ' +
    'slightly assist conduct lingerie calling jazz serving bags profiles comics matters houses postal wear controls ' +
    'breaking combined ultimate wales minor finish noted reduced physics rare spent extreme samples bars reviewed ' +
    'forecast removed helps singles cycle amounts contain accuracy dual rise sleep bird pharmacy brazil creation ' +
    'static scene hunter lady crystal famous writer chairman violence fans speakers drink academy dynamic gender ' +
    'dell cleaning seat concerns vendor officers bids referred supports regions junior toll cape rings meaning mine ' +
    'ladies henry ticket guess agreed whom soccer math import posting presence instant viewing majority dogs ' +
    'aspects ahead moon scheme utility preview manner matrix devel despite strength turkey proper degrees delta ' +
    'fear seeking inches phoenix shares daughter standing voyeur comfort colors wars cisco ordering kept alpha ' +
    'appeal cruise bonus bookmark specials beat adobe smoking becomes drives arms improved trees achieve dress ' +
    'dealer nearby carried happen exposure hide gambling refer miller outdoors clothes caused luxury babes frames ' +
    'indeed circuit layer printed slow removal easier printers nine adding mostly spot prints spend factory ' +
    'interior revised grow optical relative amazing clock identity suites feeling hidden victoria serial relief ' +
    'revision ratio rain onto planet copies recipe permit seeing proof tennis bass bedroom empty instance hole pets ' +
    'ride licensed bureau pair ideal specs recorded pieces finished parks dinner lawyers stress cream runs trends ' +
    'yeah discover patterns boxes'
  ).split(' '));
  var DATA_URL = '/assets/data/word-hunt.json', DAY0 = Math.floor(Date.UTC(2026, 0, 1) / 86400000), ROUND = 90000, MIN = 4, MAX = 8;
  var el = { score: root.querySelector('[data-an-score]'), time: root.querySelector('[data-an-time]'), count: root.querySelector('[data-an-count]'), best: root.querySelector('[data-an-best]'), label: root.querySelector('[data-an-label]'), rack: root.querySelector('[data-an-rack]'), form: root.querySelector('[data-an-form]'), input: root.querySelector('[data-an-input]'), add: root.querySelector('[data-an-add]'), msg: root.querySelector('[data-an-msg]'), found: root.querySelector('[data-an-found]'), overlay: root.querySelector('[data-an-overlay]'), modes: Array.prototype.slice.call(root.querySelectorAll('[data-an-mode]')) };
  var DICT = new Set(), SIG = new Map(), RACKS = [], S = null, stats = { best: null }, statsDay = -1, tick = 0, endTimer = 0, ready = false;
  function decode(enc) { var tokBy = {}, i; for (i = 0; i < TOKENS.length; i++) tokBy[ALPHA.charAt(i)] = TOKENS[i]; var out = [], prev = '', cur = ''; for (i = 0; i < enc.length; i++) { var ch = enc.charAt(i); if (ch >= '0' && ch <= '7') { if (cur) { out.push(cur); prev = cur; } cur = prev.slice(0, ch.charCodeAt(0) - 48); } else if (tokBy[ch]) cur += tokBy[ch]; else cur += ch; } if (cur) out.push(cur); return out; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
  function todayDay() { var d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); }
  function dayNo() { return todayDay() - DAY0 + 1; }
  function shuffleWith(a, rnd) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function canMake(word, rack) { var c = {}; for (var i = 0; i < rack.length; i++) c[rack[i]] = (c[rack[i]] || 0) + 1; for (var k = 0; k < word.length; k++) { var ch = word[k]; if (!c[ch]) return false; c[ch]--; } return true; }
  function points(w) { return w.length === 4 ? 1 : w.length === 5 ? 2 : w.length === 6 ? 3 : w.length >= 7 ? 5 : 0; }
  function rackFor(seed) { var rnd = UP.daily.rng('anagrams:practice:' + seed), rk = RACKS[Math.floor(rnd() * RACKS.length)].base.split(''); return UP.daily.shuffle(rk, 'anagrams:shuffle:' + seed).join(''); }
  function rackForDaily(day) { var idx = UP.daily.pick(RACKS.length, 'anagrams', day - 1); return UP.daily.shuffle(RACKS[idx].base.split(''), 'anagrams:rack:' + day).join(''); }
  function dictWordsFor(rack) {
    var out = {}, n = rack.length, mask, i, sub, key;
    for (mask = 1; mask < (1 << n); mask++) {
      sub = '';
      for (i = 0; i < n; i++) if (mask & (1 << i)) sub += rack[i];
      if (sub.length < MIN || sub.length > MAX) continue;
      key = sub.toLowerCase().split('').sort().join('');
      var list = SIG.get(key);
      if (list) for (i = 0; i < list.length; i++) out[list[i]] = 1;
    }
    return Object.keys(out).sort();
  }
  function validWordsFor(rack) {
    return dictWordsFor(rack).filter(function (w) { return COMMON.has(w.toLowerCase()); });
  }
  function acceptedWord(w, rack) {
    if (typeof w !== 'string' || w.length < MIN || w.length > MAX) return false;
    var lw = w.toLowerCase();
    return DICT.has(lw) && COMMON.has(lw) && canMake(w, rack);
  }
  function freshSub(mode, rack, day, seed) { return { rack: rack, seed: seed, day: day || 0, found: [], score: 0, endAt: 0, started: false, done: false, dismissed: false, paused: false, left: 0, total: 0 }; }
  function cur() { return S[S.mode]; }
  function save() { if (S) store.set('state', S); }
  function validSub(s, mode) {
    if (!s || typeof s.rack !== 'string' || s.rack.length !== 7 || !Array.isArray(s.found)) return false;
    if (mode === 'daily' && s.day !== todayDay()) return false;
    return true;
  }
  function load() {
    var raw = store.get('state', null), st = { v: 1, mode: raw && raw.mode === 'practice' ? 'practice' : 'daily', daily: null, practice: null };
    if (raw && raw.daily && validSub(raw.daily, 'daily')) st.daily = raw.daily;
    if (raw && raw.practice && validSub(raw.practice, 'practice')) st.practice = raw.practice;
    if (!st.daily) { var seed = UP.daily.seedInt('anagrams:daily:' + dayNo()); st.daily = freshSub('daily', rackForDaily(dayNo()), todayDay(), seed); }
    ['daily', 'practice'].forEach(function (k) {
      var sub = st[k]; if (!sub) return;
      if (typeof sub.dismissed !== 'boolean') sub.dismissed = false;
      if (typeof sub.paused !== 'boolean') sub.paused = false;
      if (typeof sub.left !== 'number' || !isFinite(sub.left) || sub.left < 0) sub.left = 0;
      sub.found = (Array.isArray(sub.found) ? sub.found : []).filter(function (w) { return acceptedWord(w, sub.rack); });
      sub.score = sub.found.reduce(function (sum, w) { return sum + points(w); }, 0);
      var total = validWordsFor(sub.rack).length;
      sub.total = Math.max(total, sub.found.length);
    });
    st.mode = 'practice';
    S = st; stats = store.get('stats', { best: null }); if (!stats || typeof stats !== 'object') stats = { best: null };
    statsDay = Number(store.get('statsDay', -1)); if (!isFinite(statsDay) || statsDay % 1 !== 0) statsDay = -1;
    save();
  }
  function now() { return Date.now(); }
  function remaining() {
    var s = cur();
    if (!s) return ROUND;
    if (s.started && !s.done) return Math.max(0, s.paused ? (s.left || 0) : s.endAt - now());
    return s.done ? 0 : ROUND;
  }
  function stopTick() { clearInterval(tick); tick = 0; }
  function pauseClock() {
    var s = cur(); if (!s || !s.started || s.done || s.paused) return;
    s.left = Math.max(0, s.endAt - now()); s.paused = true; stopTick(); save(); paintHud();
  }
  function resumeClock() {
    var s = cur();
    if (!s || !s.started || s.done || document.hidden) return;
    if (s.paused) { s.endAt = now() + Math.max(0, s.left || 0); s.paused = false; s.left = 0; save(); }
    stopTick(); tick = setInterval(tickFn, 250); tickFn();
  }
  function setMsg(t) { el.msg.textContent = t || ''; }
  function paintHud() {
    var s = cur();
    el.score.textContent = String(s.score); el.time.textContent = UP.fmt.time(Math.ceil(remaining() / 1000)); el.count.textContent = String(s.found.length); el.best.textContent = stats.best === null ? '\u2013' : String(stats.best);
    el.modes.forEach(function (b) { var on = b.getAttribute('data-an-mode') === S.mode; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
    el.label.textContent = S.mode === 'daily' ? 'Daily No. ' + dayNo() + ' · make words from these letters' : 'Practice · make words from these letters';
    el.input.disabled = s.done || !ready; el.add.disabled = s.done || !ready;
  }
  function paintRack() {
    el.rack.replaceChildren(); var rk = cur().rack;
    for (var i = 0; i < rk.length; i++) { var t = document.createElement('span'); t.className = 'an-tile'; t.textContent = rk[i]; el.rack.appendChild(t); }
  }
  function paintFound() {
    var s = cur(); el.found.replaceChildren();
    s.found.forEach(function (w) { var li = document.createElement('li'); li.className = 'an-word'; li.textContent = w; var b = document.createElement('b'); b.textContent = '+' + points(w); li.appendChild(b); el.found.appendChild(li); });
  }
  function paint() { paintHud(); paintRack(); paintFound(); }
  function recordEnd() {
    var s = cur(); if (s.done) return; s.done = true; if (s.started) { var left = Math.max(0, s.endAt - now()); s.elapsed = ROUND - left; } save(); paintHud();
    if (stats.best === null || s.score > stats.best) { stats.best = s.score; store.set('stats', stats); }
    if (S.mode === 'daily' && statsDay !== todayDay()) { statsDay = todayDay(); store.set('statsDay', statsDay); }
    var total = s.total || 0, missed = Math.max(0, total - s.found.length), cleared = total > 0 && missed === 0;
    if (cleared) { UP.sfx('win'); setMsg('Rack cleared! You scored ' + s.score + ' from all ' + total + ' words.'); }
    else { UP.sfx('lose'); setMsg('Time! You scored ' + s.score + ' from ' + s.found.length + ' word' + (s.found.length === 1 ? '' : 's') + '.'); }
    UP.result({ mount: el.overlay, kicker: S.mode === 'daily' ? 'Daily No. ' + dayNo() : 'Practice', title: cleared ? 'Rack cleared! ' + s.score + ' points' : 'Time! ' + s.score + ' points', text: cleared ? 'You found all ' + total + ' words on the rack. Best ' + stats.best + '.' : 'You found ' + s.found.length + ' of ' + total + ' words on the rack.' + (missed ? ' ' + missed + ' slipped past.' : '') + ' Best ' + stats.best + '.', stats: [['Score', String(s.score)], ['Words found', s.found.length + ' / ' + total], ['Best', String(stats.best)], ['Rack', s.rack]], actions: [{ id: 'again', label: S.mode === 'daily' ? 'Play practice' : 'New rack', kind: 'primary' }, { id: 'close', label: 'View words', kind: 'ghost' }] }).then(function (id) { if (id === 'again') { if (S.mode === 'daily') startPractice(); else newPractice(); } else { s.dismissed = true; save(); el.overlay.replaceChildren(); } });
  }
  function tickFn() {
    var s = cur(); if (!s) return;
    if (s.started && !s.done && !s.paused && s.endAt <= now()) { stopTick(); recordEnd(); return; }
    el.time.textContent = UP.fmt.time(Math.ceil(remaining() / 1000));
  }
  function submit() {
    if (!ready) return;
    var s = cur(); if (s.done) return;
    var w = el.input.value.trim().toUpperCase().replace(/[^A-Z]/g, ''); el.input.value = '';
    if (!w) return;
    if (w.length < MIN) { setMsg('Words need at least ' + MIN + ' letters.'); UP.sfx('bad'); return; }
    if (w.length > MAX) { setMsg('The rack only has ' + MAX + ' letters.'); UP.sfx('bad'); return; }
    if (s.found.indexOf(w) !== -1) { setMsg(w + ' is already on your list.'); UP.sfx('bad'); return; }
    if (!canMake(w, s.rack)) { setMsg(w + ' needs letters that are not on the rack.'); UP.sfx('bad'); return; }
    if (!DICT.has(w.toLowerCase()) || !COMMON.has(w.toLowerCase())) { setMsg(w + ' is not in the word list.'); UP.sfx('bad'); return; }
    if (!s.started) {
      s.started = true; s.paused = false; s.left = 0; s.endAt = now() + ROUND;
      s.total = validWordsFor(s.rack).length;
      if (!document.hidden) { stopTick(); tick = setInterval(tickFn, 250); }
    }
    s.found.push(w); s.score += points(w); UP.sfx('ok'); setMsg(w + ' +' + points(w) + '. ' + s.found.length + ' found.');
    save(); paint();
    if (s.found.length >= s.total) { stopTick(); recordEnd(); }
  }
  function startPractice() { S.mode = 'practice'; el.overlay.replaceChildren(); if (!S.practice || S.practice.done) newPractice(); else { save(); resumeClock(); paint(); setMsg('Pick up where you left off.'); } }
  function newPractice() {
    el.overlay.replaceChildren(); var seed = Math.floor(Math.random() * 1e9) + 1;
    S.mode = 'practice'; S.practice = freshSub('practice', rackFor(seed), 0, seed); save(); stopTick(); paint(); setMsg('Type a word of four letters or more.');
  }
  function setMode(m) {
    if (m === 'practice') startPractice();
    else { S.mode = 'daily'; save(); el.overlay.replaceChildren(); paint(); stopTick(); if (cur().done) { if (cur().started && !cur().dismissed) { clearTimeout(endTimer); endTimer = setTimeout(function () { showEndAgain(); }, 0); } } else { if (cur().started) resumeClock(); setMsg(cur().started ? 'Keep going.' : 'Type a word of four letters or more.'); } }
  }
  function showEndAgain() {
    var s = cur(), total = s.total || 0, missed = Math.max(0, total - s.found.length);
    UP.result({ mount: el.overlay, kicker: 'Daily No. ' + dayNo(), title: 'Time! ' + s.score + ' points', text: 'You found ' + s.found.length + ' of ' + total + ' words. Best ' + stats.best + '.', stats: [['Score', String(s.score)], ['Words found', s.found.length + ' / ' + total], ['Best', String(stats.best)], ['Rack', s.rack]], actions: [{ id: 'again', label: 'Play practice', kind: 'primary' }, { id: 'close', label: 'View words', kind: 'ghost' }] }).then(function (id) { if (id === 'again') startPractice(); else { s.dismissed = true; save(); el.overlay.replaceChildren(); } });
  }
  el.form.addEventListener('submit', function (e) { e.preventDefault(); submit(); });
  el.modes.forEach(function (b) { b.addEventListener('click', function () { setMode(b.getAttribute('data-an-mode')); }); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) pauseClock(); else resumeClock(); });
  window.addEventListener('pagehide', pauseClock);
  window.__an = { get state() { return S; }, submit: submit, validWords: function () { return validWordsFor(cur().rack); }, end: function () { var s = cur(); if (!s || s.done) return; if (!s.started) { s.started = true; } s.paused = false; s.left = 0; s.endAt = now() - 1; tickFn(); } };
  Promise.all([
    fetch(DATA_URL).then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); }),
    fetch('/assets/data/anagrams-racks.json').then(function (r) { if (!r.ok) throw new Error('http racks'); return r.json(); })
  ]).then(function (res) {
    var d = res[0], racks = res[1];
    if (!d || typeof d.w !== 'string' || !Array.isArray(racks) || !racks.length) throw new Error('bad');
    decode(d.w).forEach(function (w) { DICT.add(w); if (w.length >= MIN && w.length <= MAX) { var k = w.split('').sort().join(''); var arr = SIG.get(k); if (!arr) { arr = []; SIG.set(k, arr); } arr.push(w.toUpperCase()); } });
    RACKS = racks.map(function (b) { return { base: b, count: 0 }; });
    ready = true; load();
    if (!S.practice) newPractice();
    paint();
    setMsg(cur().done ? 'Time!' : 'Type a word of four letters or more.');
    if (cur().done) { if (!cur().dismissed) { clearTimeout(endTimer); endTimer = setTimeout(showEndAgain, 0); } }
    else if (cur().started) { stopTick(); if (cur().paused) { if (!document.hidden) resumeClock(); } else if (document.hidden) { pauseClock(); } else { tick = setInterval(tickFn, 250); tickFn(); } }
  }).catch(function () { setMsg('Could not load the word list.'); el.add.disabled = true; });
})();
