/* Room Escape (1UP). Rules: three locked rooms (study, kitchen, cellar). Click hotspots to examine,
   collect items, select an item then click a hotspot to use it, and type codes on door keypads.
   The vault needs the fuse fitted and a four digit code assembled from notes in earlier rooms.
   Progress, notes and best time live in UP.store('room-escape'). Original inline SVG art only. */
(function () {
  'use strict';

  var root = document.querySelector('.game[data-game="room-escape"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('room-escape');
  var q = function (s) { return root.querySelector(s); };

  var el = {
    room: q('[data-room]'), time: q('[data-time]'), best: q('[data-best]'),
    hint: q('[data-hint]'), fresh: q('[data-new]'), tabs: q('[data-tabs]'),
    stage: q('[data-stage]'), art: q('[data-art]'), hots: q('[data-hots]'),
    lock: q('[data-lock]'), lockTitle: q('[data-lock-title]'), lockIn: q('[data-lock-in]'),
    lockErr: q('[data-lock-err]'), lockClose: q('[data-lock-close]'),
    overlay: q('[data-overlay]'), msg: q('[data-msg]'), inv: q('[data-inv]'),
    notes: q('[data-notes]'), status: q('[data-status]')
  };

  /* ---------- data ---------- */
  var ITEMS = {
    smallkey: { name: 'Small key' },
    silverkey: { name: 'Silver key' },
    cellarkey: { name: 'Cellar key' },
    fuse: { name: 'Fuse' }
  };
  var NOTES = {
    n492: 'Study painting: the study door code is 4 9 2.',
    n73: 'Study drawer: the vault code begins 7 3.',
    n715: 'Kitchen clock: stopped at 7:15.',
    n08: 'Kitchen fridge: the vault code ends 0 8.'
  };
  var NOTE_ORDER = ['n492', 'n73', 'n715', 'n08'];
  var ROOM_NAMES = ['Study', 'Kitchen', 'Cellar'];

  var ART_STUDY = '<svg viewBox="0 0 640 360" aria-hidden="true" focusable="false">' +
    '<rect width="640" height="264" fill="var(--re-wall)"/>' +
    '<rect y="204" width="640" height="60" fill="var(--re-wall-2)"/>' +
    '<path class="re-ln" d="M0 204h640M80 204v60M160 204v60M240 204v60M320 204v60M400 204v60M480 204v60M560 204v60M0 262h640"/>' +
    '<rect y="264" width="640" height="96" fill="var(--re-floor)"/>' +
    '<path class="re-ln" d="M0 292h640M0 322h640M0 350h640M120 264l-26 96M240 264l-16 96M360 264l8 96M480 264l22 96M600 264l34 96"/>' +
    '<path class="re-ln" d="M120 30v12"/><circle cx="120" cy="28" r="3" fill="var(--re-line)" opacity=".55"/>' +
    '<rect x="56" y="42" width="128" height="104" rx="2" fill="var(--re-wood-2)"/>' +
    '<rect x="66" y="52" width="108" height="84" fill="var(--re-paper)"/>' +
    '<circle cx="148" cy="74" r="10" fill="var(--re-warm)"/>' +
    '<path d="M66 114l30-30 24 22 20-18 34 28v20H66z" fill="var(--re-sig-2)" opacity=".85"/>' +
    '<path d="M66 122l38-20 30 16 22-12 18 14v16H66z" fill="var(--re-sig)"/>' +
    '<rect x="240" y="187" width="48" height="9" rx="1" fill="var(--re-sig)"/>' +
    '<rect x="246" y="178" width="42" height="9" rx="1" fill="var(--re-paper)"/>' +
    '<path class="re-ln" d="M400 200v-40"/><path d="M386 160h28l-5 16h-18z" fill="var(--re-warm)"/>' +
    '<rect x="222" y="200" width="202" height="13" rx="2" fill="var(--re-wood-2)"/>' +
    '<rect x="236" y="213" width="174" height="57" fill="var(--re-wood)"/>' +
    '<rect x="240" y="270" width="10" height="42" fill="var(--re-wood-2)"/><rect x="396" y="270" width="10" height="42" fill="var(--re-wood-2)"/>' +
    '<rect x="246" y="222" width="70" height="36" rx="2" fill="var(--re-wood-2)"/>' +
    '<circle cx="281" cy="238" r="4" fill="var(--re-paper)"/><circle cx="281" cy="238" r="1.4" fill="var(--re-line)"/>' +
    '<rect x="330" y="222" width="70" height="36" rx="2" fill="var(--re-wood-2)"/><circle cx="365" cy="240" r="4" fill="var(--re-paper)"/>' +
    '<ellipse cx="340" cy="322" rx="128" ry="25" fill="var(--re-sig)"/>' +
    '<ellipse cx="340" cy="322" rx="104" ry="18" fill="none" stroke="var(--re-paper)" stroke-opacity=".45" stroke-dasharray="6 6"/>' +
    '<ellipse cx="340" cy="322" rx="70" ry="11" fill="var(--re-sig-2)" opacity=".7"/>' +
    '<rect x="466" y="42" width="146" height="222" rx="2" fill="var(--re-wood-2)"/>' +
    '<rect x="480" y="56" width="118" height="208" fill="var(--re-wood)"/>' +
    '<rect x="494" y="70" width="90" height="68" rx="2" fill="var(--re-wood-2)"/>' +
    '<rect x="494" y="176" width="90" height="76" rx="2" fill="var(--re-wood-2)"/>' +
    '<circle cx="504" cy="154" r="4.5" fill="var(--re-warm)"/>' +
    '<rect x="524" y="82" width="34" height="42" rx="3" fill="var(--re-dark)"/>' +
    '<g fill="var(--re-sig-2)"><circle cx="533" cy="92" r="2"/><circle cx="541" cy="92" r="2"/><circle cx="549" cy="92" r="2"/><circle cx="533" cy="102" r="2"/><circle cx="541" cy="102" r="2"/><circle cx="549" cy="102" r="2"/><circle cx="533" cy="112" r="2"/><circle cx="541" cy="112" r="2"/><circle cx="549" cy="112" r="2"/></g>' +
    '<rect x="458" y="262" width="162" height="8" rx="1" fill="var(--re-wall-2)"/>' +
    '</svg>';

  var ART_KITCHEN = '<svg viewBox="0 0 640 360" aria-hidden="true" focusable="false">' +
    '<rect width="640" height="250" fill="var(--re-wall)"/>' +
    '<path class="re-ln" d="M0 160h640M0 178h640M32 142v54M64 142v54M96 142v54M128 142v54M160 142v54M192 142v54M224 142v54M256 142v54M288 142v54M320 142v54M352 142v54M384 142v54M416 142v54M448 142v54M512 142v54M544 142v54"/>' +
    '<rect y="250" width="640" height="110" fill="var(--re-floor)"/>' +
    '<path d="M60 250h120v32H60zM300 250h120v32H300zM180 282h120v34H180zM420 282h120v34H420zM60 316h120v44H60zM540 316h100v44H540z" fill="var(--re-wall-2)" opacity=".55"/>' +
    '<path class="re-ln" d="M0 282h640M0 316h640M60 250v110M180 250v110M300 250v110M420 250v110M540 250v110"/>' +
    '<rect y="242" width="640" height="8" fill="var(--re-wood-2)"/>' +
    '<path class="re-ln" d="M350 0v34"/><path d="M332 34h36l-8 16h-20z" fill="var(--re-dark)"/><circle cx="350" cy="54" r="4.5" fill="var(--re-warm)"/>' +
    '<rect x="40" y="40" width="136" height="6" fill="var(--re-wood-2)"/>' +
    '<rect x="44" y="46" width="128" height="78" fill="var(--re-wood-2)"/>' +
    '<rect x="48" y="50" width="58" height="70" rx="1" fill="var(--re-wood)"/><rect x="110" y="50" width="58" height="70" rx="1" fill="var(--re-wood)"/>' +
    '<circle cx="100" cy="86" r="3" fill="var(--re-warm)"/><circle cx="116" cy="86" r="3" fill="var(--re-warm)"/>' +
    '<circle cx="250" cy="80" r="31" fill="var(--re-paper)" stroke="var(--re-line)" stroke-opacity=".55" stroke-width="2.5"/>' +
    '<circle cx="250" cy="80" r="26" fill="none" stroke="var(--re-line)" stroke-opacity=".2"/>' +
    '<path d="M250 54v5M276 80h-5M250 106v-5M224 80h5" stroke="var(--re-line)" stroke-opacity=".6" stroke-width="2" stroke-linecap="round"/>' +
    '<path d="M250 80l22-2M250 80l-9 12" stroke="var(--re-line)" stroke-width="3" stroke-linecap="round"/>' +
    '<circle cx="250" cy="80" r="3" fill="var(--re-sig)"/>' +
    '<rect x="36" y="196" width="270" height="14" rx="2" fill="var(--re-wood-2)"/>' +
    '<rect x="36" y="210" width="270" height="40" fill="var(--re-wood)"/>' +
    '<path class="re-ln" d="M126 210v40M216 210v40"/><circle cx="118" cy="230" r="3" fill="var(--re-paper)"/><circle cx="224" cy="230" r="3" fill="var(--re-paper)"/>' +
    '<rect x="74" y="187" width="64" height="9" rx="2" fill="var(--re-dark)"/><circle cx="90" cy="191.5" r="2.4" fill="var(--re-metal)"/><circle cx="106" cy="191.5" r="2.4" fill="var(--re-metal)"/><circle cx="122" cy="191.5" r="2.4" fill="var(--re-metal)"/>' +
    '<rect x="178" y="186" width="66" height="10" rx="2" fill="var(--re-metal)"/><path d="M212 186v-14h12v5" fill="none" stroke="var(--re-metal-2)" stroke-width="3" stroke-linecap="round"/>' +
    '<rect x="470" y="62" width="112" height="210" rx="4" fill="var(--re-paper)" stroke="var(--re-line)" stroke-opacity=".5" stroke-width="1.5"/>' +
    '<path class="re-ln" d="M470 148h112"/>' +
    '<rect x="482" y="88" width="5" height="42" rx="2.5" fill="var(--re-metal-2)"/><rect x="482" y="162" width="5" height="42" rx="2.5" fill="var(--re-metal-2)"/>' +
    '<g transform="rotate(3 541 101)"><rect x="520" y="78" width="42" height="46" rx="1" fill="var(--re-warm)"/><path d="M528 90h26M528 98h26M528 106h18" stroke="var(--re-line)" stroke-opacity=".5" stroke-width="1.5"/><circle cx="526" cy="82" r="3" fill="var(--re-sig)"/></g>' +
    '<rect x="478" y="272" width="12" height="6" fill="var(--re-metal-2)"/><rect x="562" y="272" width="12" height="6" fill="var(--re-metal-2)"/>' +
    '<rect x="246" y="284" width="136" height="52" rx="4" fill="var(--re-wood-2)"/>' +
    '<rect x="255" y="292" width="118" height="36" rx="2" fill="var(--re-wood)"/>' +
    '<path class="re-ln" d="M255 304h118M255 316h118"/>' +
    '<circle cx="314" cy="304" r="7" fill="none" stroke="var(--re-warm)" stroke-width="3"/>' +
    '<rect x="262" y="280" width="18" height="6" rx="1" fill="var(--re-metal-2)"/><rect x="348" y="280" width="18" height="6" rx="1" fill="var(--re-metal-2)"/>' +
    '</svg>';

  var ART_CELLAR = '<svg viewBox="0 0 640 360" aria-hidden="true" focusable="false">' +
    '<defs><pattern id="re-brick" width="64" height="40" patternUnits="userSpaceOnUse"><path d="M0 0h64M0 20h64M0 0v20M32 20v20" fill="none" stroke="var(--re-line)" stroke-opacity=".13" stroke-width="1.5"/></pattern></defs>' +
    '<rect width="640" height="272" fill="var(--re-wall)"/><rect width="640" height="272" fill="url(#re-brick)"/>' +
    '<rect y="272" width="640" height="88" fill="var(--re-floor)"/><path class="re-ln" d="M0 304h640M0 332h640M140 272l-20 88M330 272l-4 88M500 272l18 88"/>' +
    '<path class="re-ln" d="M300 0v30"/><rect x="290" y="30" width="20" height="8" rx="2" fill="var(--re-metal-2)"/><circle cx="300" cy="46" r="8" fill="var(--re-warm)" opacity=".9"/>' +
    '<rect x="36" y="104" width="6" height="172" fill="var(--re-wood-2)"/><rect x="180" y="104" width="6" height="172" fill="var(--re-wood-2)"/>' +
    '<rect x="36" y="112" width="150" height="8" fill="var(--re-wood-2)"/><rect x="36" y="166" width="150" height="8" fill="var(--re-wood-2)"/><rect x="36" y="222" width="150" height="8" fill="var(--re-wood-2)"/><rect x="30" y="268" width="162" height="8" fill="var(--re-wood-2)"/>' +
    '<rect x="50" y="80" width="14" height="32" rx="3" fill="var(--re-sig-2)"/><rect x="54" y="70" width="6" height="12" fill="var(--re-sig-2)"/>' +
    '<rect x="72" y="86" width="16" height="26" rx="2" fill="var(--re-metal)"/><rect x="74" y="78" width="12" height="8" rx="2" fill="var(--re-metal-2)"/>' +
    '<rect x="100" y="76" width="14" height="36" rx="3" fill="var(--re-warm)"/><rect x="104" y="66" width="6" height="12" fill="var(--re-warm)"/>' +
    '<rect x="128" y="84" width="18" height="28" rx="2" fill="var(--re-paper)"/><path class="re-ln" d="M128 91h18"/>' +
    '<rect x="156" y="82" width="14" height="30" rx="3" fill="var(--re-sig)"/>' +
    '<rect x="48" y="140" width="44" height="26" fill="var(--re-wood)"/><path class="re-ln" d="M48 148h44M48 157h44"/>' +
    '<rect x="104" y="134" width="22" height="32" rx="2" fill="var(--re-metal-2)"/><rect x="132" y="146" width="40" height="20" rx="2" fill="var(--re-paper)"/>' +
    '<rect x="54" y="196" width="16" height="26" rx="2" fill="var(--re-sig-2)"/><rect x="80" y="190" width="18" height="32" rx="3" fill="var(--re-wood)"/><rect x="110" y="200" width="14" height="22" rx="2" fill="var(--re-warm)"/>' +
    '<rect x="252" y="188" width="34" height="18" rx="2" fill="var(--re-metal)"/><rect x="264" y="180" width="8" height="10" fill="var(--re-metal-2)"/><path class="re-ln" d="M286 197h16"/>' +
    '<rect x="232" y="206" width="170" height="14" rx="2" fill="var(--re-wood-2)"/>' +
    '<rect x="238" y="220" width="158" height="26" fill="var(--re-wood)"/>' +
    '<rect x="250" y="226" width="56" height="14" rx="2" fill="var(--re-wood-2)"/><circle cx="278" cy="231" r="2.6" fill="var(--re-paper)"/><circle cx="278" cy="231" r="1" fill="var(--re-line)"/>' +
    '<rect x="238" y="246" width="158" height="7" fill="var(--re-wood-2)" opacity=".7"/>' +
    '<rect x="238" y="253" width="10" height="42" fill="var(--re-wood)"/><rect x="386" y="253" width="10" height="42" fill="var(--re-wood)"/>' +
    '<rect x="400" y="79" width="56" height="84" rx="3" fill="var(--re-metal)"/>' +
    '<rect x="408" y="88" width="40" height="56" rx="2" fill="var(--re-dark)"/>' +
    '<rect x="414" y="96" width="28" height="4" rx="1" fill="var(--re-metal-2)"/><rect x="414" y="104" width="28" height="4" rx="1" fill="var(--re-metal-2)"/>' +
    '<circle cx="420" cy="128" r="4" fill="var(--re-warm)"/><circle cx="436" cy="84" r="2" fill="var(--re-paper)"/>' +
    '<path class="re-ln" d="M406 163v14M428 163v14M450 163v14"/>' +
    '<circle cx="544" cy="198" r="88" fill="none" stroke="var(--re-line)" stroke-opacity=".18" stroke-width="2" stroke-dasharray="4 6"/>' +
    '<circle cx="544" cy="198" r="78" fill="var(--re-metal)"/>' +
    '<circle cx="544" cy="198" r="30" fill="var(--re-metal-2)"/>' +
    '<path d="M544 132v132M486 165l116 66M486 231l116-66" fill="none" stroke="var(--re-dark)" stroke-width="7" stroke-linecap="round"/>' +
    '<circle cx="544" cy="198" r="13" fill="var(--re-wood-2)"/><circle cx="544" cy="198" r="4" fill="var(--re-paper)"/>' +
    '<g fill="var(--re-paper)" opacity=".75"><circle cx="612" cy="198" r="3"/><circle cx="578" cy="257" r="3"/><circle cx="510" cy="257" r="3"/><circle cx="476" cy="198" r="3"/><circle cx="510" cy="139" r="3"/><circle cx="578" cy="139" r="3"/></g>' +
    '<rect x="462" y="272" width="164" height="8" rx="1" fill="var(--re-metal-2)"/>' +
    '</svg>';

  /* box = [centre x, centre y, width, height] in 640x360 scene units */
  var ROOMS = [
    {
      name: 'Study', art: ART_STUDY,
      intro: 'The study. A painting, a desk and a rug that has seen better days.',
      hots: [
        { id: 'painting', label: 'Painting', box: [120, 94, 140, 112], flag: 'painting', note: 'n492',
          msg: 'You tilt the painting. Scratched into the wall behind it: 4 9 2. That looks like a door code.',
          again: 'Behind the painting, the scratched digits still read 4 9 2.' },
        { id: 'rug', label: 'Rug', box: [340, 322, 210, 50], flag: 'rug', give: 'smallkey',
          msg: 'You lift the rug and find a small brass key. It is in your bag now.', again: 'Nothing else under the rug.' },
        { id: 'drawer', label: 'Drawer', box: [277, 240, 86, 52], need: 'smallkey', flag: 'drawer', give: 'silverkey', note: 'n73',
          needMsg: 'The drawer is locked. A small keyhole sits under the handle.',
          msg: 'The small key turns. Inside: a silver key and a note that reads "Vault code begins 7 3".',
          again: 'The drawer is empty now.' },
        { id: 'door1', label: 'Door', box: [540, 156, 136, 228], door: { code: '492', title: 'Study door', next: 1,
          open: 'The lock clicks. You step through into the kitchen.' }, again: 'The study door stands open.' }
      ]
    },
    {
      name: 'Kitchen', art: ART_KITCHEN,
      intro: 'The kitchen. Something is ticking, and it is not the fridge.',
      hots: [
        { id: 'cupboard', label: 'Cupboard', box: [108, 84, 140, 92], need: 'silverkey', flag: 'cupboard', give: 'cellarkey',
          needMsg: 'The cupboard doors are locked. The keyhole looks silver.',
          msg: 'The silver key fits. You take a heavy cellar key from the top shelf.', again: 'The cupboard holds only dusty plates.' },
        { id: 'clock', label: 'Clock', box: [250, 80, 84, 84], flag: 'clock', note: 'n715',
          msg: 'The kitchen clock has stopped at 7:15. Its hands will not budge.', again: 'The clock still reads 7:15.' },
        { id: 'fridge', label: 'Fridge', box: [526, 166, 128, 224], flag: 'fridge', note: 'n08',
          msg: 'A note pinned under a magnet reads "Vault code ends 0 8".', again: 'The note on the fridge reads "Vault code ends 0 8".' },
        { id: 'hatch', label: 'Trapdoor', box: [314, 310, 150, 58], door: { code: '715', title: 'Trapdoor keypad', next: 2,
          open: 'The trapdoor lifts. You climb down into the cellar.' }, again: 'The trapdoor is open. The cellar waits below.' }
      ]
    },
    {
      name: 'Cellar', art: ART_CELLAR,
      intro: 'The cellar. One steel vault, one dead keypad and a workbench.',
      hots: [
        { id: 'shelves', label: 'Shelves', box: [110, 150, 160, 120], flag: 'shelves',
          msg: 'Old bottles, a crate of nails and a lid that will not budge. Nothing useful.', again: 'Just bottles and crates.' },
        { id: 'bench', label: 'Workbench', box: [314, 244, 180, 88], need: 'cellarkey', flag: 'bench', give: 'fuse',
          needMsg: 'The workbench drawer is locked. It needs a heavy key.',
          msg: 'The cellar key opens the bench drawer. Inside is a ceramic fuse, still in its wrapper.', again: 'The bench drawer is empty.' },
        { id: 'fusebox', label: 'Fuse box', box: [428, 121, 58, 88], need: 'fuse', consume: true, flag: 'power',
          needMsg: 'The fuse box hangs open and a slot is empty.',
          msg: 'You clip the fuse into place. The bulbs buzz on and the vault keypad lights up.', again: 'The fuse is fitted and the power is on.' },
        { id: 'vault', label: 'Vault', box: [546, 198, 160, 172],
          door: { code: '7308', title: 'Vault keypad', final: true, open: 'The bolts slide back. The vault door swings open.' },
          blocked: { flag: 'power', msg: 'The vault keypad is dead. It needs power from the fuse box.' },
          again: 'The vault stands open. You are free to go.' }
      ]
    }
  ];

  /* ---------- state ---------- */
  var state = null, sel = null, lockHot = null, resultToken = 0, timer = 0, tickStart = 0, hintCounted = false;

  function freshState() {
    return { room: 0, unlocked: 1, inv: [], flags: {}, notes: [], elapsed: 0, done: false, hints: 0 };
  }
  function validState(s) {
    if (!s || typeof s !== 'object') return false;
    if (typeof s.room !== 'number' || s.room < 0 || s.room > 2 || s.room !== Math.floor(s.room)) return false;
    if (typeof s.unlocked !== 'number' || s.unlocked < 1 || s.unlocked > 3) return false;
    if (!Array.isArray(s.inv) || !Array.isArray(s.notes) || !s.flags || typeof s.flags !== 'object') return false;
    return true;
  }
  function normalize(s) {
    var out = freshState(), i;
    out.room = s.room;
    out.unlocked = Math.max(s.unlocked, s.room + 1);
    if (Array.isArray(s.inv)) for (i = 0; i < s.inv.length; i++) if (ITEMS[s.inv[i]] && out.inv.indexOf(s.inv[i]) < 0) out.inv.push(s.inv[i]);
    if (Array.isArray(s.notes)) for (i = 0; i < s.notes.length; i++) if (NOTES[s.notes[i]] && out.notes.indexOf(s.notes[i]) < 0) out.notes.push(s.notes[i]);
    for (var k in s.flags) if (Object.prototype.hasOwnProperty.call(s.flags, k) && s.flags[k]) out.flags[k] = true;
    out.elapsed = typeof s.elapsed === 'number' && isFinite(s.elapsed) && s.elapsed >= 0 ? s.elapsed : 0;
    out.done = !!s.done;
    out.hints = typeof s.hints === 'number' && s.hints >= 0 ? Math.floor(s.hints) : 0;
    return out;
  }

  function elapsedNow() {
    if (!state || state.done) return state ? state.elapsed : 0;
    return state.elapsed + (Date.now() - tickStart) / 1000;
  }
  function commitTime() {
    if (!state || state.done) return;
    state.elapsed = elapsedNow();
    tickStart = Date.now();
  }
  function save() {
    store.set('state', { room: state.room, unlocked: state.unlocked, inv: state.inv, flags: state.flags, notes: state.notes, elapsed: Math.round(elapsedNow() * 10) / 10, done: state.done, hints: state.hints });
  }
  function bestTime() {
    var b = store.get('best', null);
    return typeof b === 'number' && isFinite(b) && b >= 0 ? b : null;
  }

  /* ---------- rendering ---------- */
  function icon(id) {
    if (id === 'fuse') return '<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><rect x="3" y="7" width="14" height="6" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M6 7V5M14 7V5M6 13v2M14 13v2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
    return '<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><circle cx="6.5" cy="10" r="3.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10 10h8M15 10v3M17.5 10v2.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  }
  function paintHud() {
    el.room.textContent = (state.room + 1) + '/3';
    var b = bestTime();
    el.best.textContent = b === null ? '–' : UP.fmt.time(Math.round(b));
    el.time.textContent = UP.fmt.time(elapsedNow());
  }
  function paintTabs() {
    var frag = document.createDocumentFragment();
    ROOMS.forEach(function (r, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 're-tab';
      b.setAttribute('data-tab', String(i));
      b.setAttribute('aria-pressed', i === state.room ? 'true' : 'false');
      var locked = i >= state.unlocked;
      b.disabled = locked;
      var n = document.createElement('span'); n.className = 're-tab__n'; n.textContent = '0' + (i + 1);
      b.appendChild(n);
      var t = document.createElement('span'); t.textContent = r.name; b.appendChild(t);
      if (locked) b.setAttribute('aria-label', r.name + ', locked');
      else if (i < state.unlocked - 1) {
        var ok = document.createElement('span'); ok.className = 're-tab__ok'; ok.setAttribute('aria-hidden', 'true'); ok.textContent = '✓'; b.appendChild(ok);
      }
      frag.appendChild(b);
    });
    el.tabs.replaceChildren(frag);
  }
  function paintHotspots() {
    var frag = document.createDocumentFragment();
    var cur = ROOMS[state.room];
    cur.hots.forEach(function (h) {
      var b = document.createElement('button');
      b.type = 'button';
      var done = hdone(h);
      b.className = 're-hot' + (done ? ' is-done' : '');
      if (sel && sel === h.need) b.classList.add('is-near');
      b.setAttribute('data-hot', h.id);
      b.setAttribute('aria-label', h.label + (done ? ', done' : ''));
      var x = h.box[0] / 6.4, y = h.box[1] / 3.6;
      b.style.left = (x - h.box[2] / 12.8) + '%';
      b.style.top = (y - h.box[3] / 7.2) + '%';
      b.style.width = (h.box[2] / 6.4) + '%';
      b.style.height = (h.box[3] / 3.6) + '%';
      var s = document.createElement('span'); s.className = 're-hot__t'; s.textContent = h.label;
      b.appendChild(s);
      frag.appendChild(b);
    });
    el.hots.replaceChildren(frag);
  }
  function paintInv() {
    var frag = document.createDocumentFragment();
    if (!state.inv.length) {
      var e = document.createElement('span'); e.className = 're-inv__empty';
      e.textContent = 'Your bag is empty. Look around the room.';
      frag.appendChild(e);
    } else {
      state.inv.forEach(function (id) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 're-item'; b.setAttribute('data-item', id);
        b.setAttribute('aria-pressed', sel === id ? 'true' : 'false');
        b.setAttribute('aria-label', ITEMS[id].name + (sel === id ? ', selected. Click to put away.' : '. Click to select.'));
        b.innerHTML = icon(id);
        var t = document.createElement('span'); t.textContent = ITEMS[id].name; b.appendChild(t);
        frag.appendChild(b);
      });
    }
    el.inv.replaceChildren(frag);
  }
  function paintNotes() {
    var frag = document.createDocumentFragment();
    var list = NOTE_ORDER.filter(function (id) { return state.notes.indexOf(id) >= 0; });
    if (!list.length) {
      var e = document.createElement('li'); e.className = 're-notes__empty';
      e.textContent = 'Clues you uncover are written here.';
      frag.appendChild(e);
    } else {
      list.forEach(function (id) {
        var li = document.createElement('li'); li.textContent = NOTES[id]; frag.appendChild(li);
      });
    }
    el.notes.replaceChildren(frag);
  }
  function paintRoom() {
    el.art.innerHTML = ROOMS[state.room].art;
    paintHotspots();
  }
  function say(msg, live) {
    el.msg.textContent = msg;
    if (live !== false) el.status.textContent = msg;
  }
  function renderAll() {
    paintHud(); paintTabs(); paintRoom(); paintInv(); paintNotes();
  }

  /* ---------- flow ---------- */
  function addItem(id) {
    if (state.inv.indexOf(id) < 0) state.inv.push(id);
  }
  function addNote(id) {
    if (NOTES[id] && state.notes.indexOf(id) < 0) state.notes.push(id);
  }
  function hdone(h) { return !!(state.flags[h.id] || (h.flag && state.flags[h.flag])); }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }

  function goRoom(i, msg, live) {
    commitTime();
    state.room = i;
    if (i + 1 > state.unlocked) state.unlocked = Math.min(3, i + 1);
    sel = null;
    closeLock();
    save();
    renderAll();
    say(msg || ROOMS[i].intro, live);
  }

  function interact(h) {
    var flags = state.flags, i;
    if (h.door) {
      if (flags[h.id]) {
        if (h.door.final) { say(h.again || 'It is already open.'); if (state.done) showWin(); return; }
        goRoom(h.door.next, h.again || ('You move on to the ' + ROOMS[h.door.next].name.toLowerCase() + '.'));
        return;
      }
      if (h.blocked && !flags[h.blocked.flag]) { UP.sfx('bad'); say(h.blocked.msg); return; }
      openLock(h);
      return;
    }
    if (hdone(h)) {
      if (h.id === 'vault' && state.done) { say(h.again); showWin(); return; }
      UP.sfx('tap'); say(h.again || 'Nothing more to find here.'); return;
    }
    if (sel && sel !== h.need) {
      UP.sfx('bad'); say('The ' + ITEMS[sel].name.toLowerCase() + ' does not fit there.'); return;
    }
    if (h.need) {
      if (state.inv.indexOf(h.need) < 0) {
        UP.sfx('bad'); say(h.needMsg || 'That needs something you do not have yet.'); return;
      }
      if (sel !== h.need) {
        UP.sfx('bad'); say('Select the ' + ITEMS[h.need].name.toLowerCase() + ' in your bag first, then click here.'); return;
      }
      if (h.consume) {
        i = state.inv.indexOf(h.need);
        if (i >= 0) state.inv.splice(i, 1);
      }
      sel = null;
    }
    if (h.give) addItem(h.give);
    if (h.note) addNote(h.note);
    flags[h.flag || h.id] = true;
    commitTime();
    save();
    UP.sfx(h.give || h.note || h.id === 'fusebox' ? 'ok' : 'tap');
    renderAll();
    say(h.msg);
  }

  /* ---------- keypad lock ---------- */
  function openLock(h) {
    lockHot = h;
    el.lockTitle.textContent = h.door.title;
    el.lockIn.value = '';
    el.lockIn.removeAttribute('aria-invalid');
    el.lockErr.textContent = '';
    el.lock.hidden = false;
    say(h.door.title + '. Type the code and press Unlock.', false);
    try { el.lockIn.focus({ preventScroll: true }); } catch (e) { el.lockIn.focus(); }
  }
  function closeLock() {
    if (el.lock.hidden) return;
    el.lock.hidden = true;
    lockHot = null;
  }
  function submitLock(e) {
    if (e) e.preventDefault();
    if (!lockHot) return;
    var h = lockHot, val = el.lockIn.value.replace(/\D/g, '');
    if (val !== h.door.code) {
      UP.sfx('bad');
      el.lockIn.setAttribute('aria-invalid', 'true');
      el.lockErr.textContent = 'That code did not work.';
      el.status.textContent = 'Code ' + (val || 'empty') + ' did not work.';
      try { el.lockIn.focus(); el.lockIn.select(); } catch (er) {}
      return;
    }
    state.flags[h.flag || h.id] = true;
    closeLock();
    UP.sfx('ok');
    commitTime();
    if (h.door.final) {
      save();
      say(h.door.open);
      win();
    } else {
      goRoom(h.door.next, h.door.open);
    }
  }

  /* ---------- timer ---------- */
  function startTimer() {
    stopTimer();
    tickStart = Date.now();
    if (!state.done) timer = setInterval(function () { el.time.textContent = UP.fmt.time(elapsedNow()); }, 500);
  }
  function stopTimer() { if (timer) { clearInterval(timer); timer = 0; } }

  /* ---------- hint ---------- */
  function hint() {
    var f = state.flags, m;
    if (state.room === 0) {
      if (!f.rug) m = 'The rug in the study looks a little crooked.';
      else if (!f.drawer) m = 'Select the small key in your bag, then click the desk drawer.';
      else if (!f.painting) m = 'The painting hangs a touch off centre.';
      else if (!f.door1) m = 'The study door keypad wants the three digits scratched behind the painting.';
      else m = 'The study is done. Use the room tabs to head to the kitchen.';
    } else if (state.room === 1) {
      if (!f.cupboard) m = state.inv.indexOf('silverkey') >= 0 ? 'Select the silver key and open the kitchen cupboard.' : 'The cupboard keyhole is silver. Something in the study drawer may fit.';
      else if (!f.clock) m = 'The clock above the counter has stopped. Its time is a three digit code.';
      else if (!f.hatch) m = 'The trapdoor keypad wants the time shown on the stopped clock.';
      else m = 'The kitchen is done. Use the room tabs to head down to the cellar.';
    } else {
      if (!f.bench) m = state.inv.indexOf('cellarkey') >= 0 ? 'Select the cellar key and open the workbench drawer.' : 'The workbench needs a heavy key from the kitchen cupboard.';
      else if (!f.power) m = state.inv.indexOf('fuse') >= 0 ? 'Select the fuse and fit it in the fuse box on the cellar wall.' : 'The fuse box is empty. Check the workbench drawer.';
      else if (!f.vault) m = state.notes.indexOf('n73') >= 0 && state.notes.indexOf('n08') >= 0 ? 'The vault code is written in your notes: 7 3 from the study, 0 8 from the kitchen.' : 'The vault code is in two halves: one from the study drawer, one from the kitchen fridge.';
      else m = 'The vault is open. You have already escaped.';
    }
    state.hints++;
    commitTime();
    save();
    UP.sfx('tap');
    say('Hint: ' + m);
  }

  /* ---------- win / reset ---------- */
  function showWin() {
    if (!state.done) return;
    var secs = Math.max(0, Math.round(state.elapsed));
    var prev = bestTime();
    var isBest = prev === null || secs < prev;
    if (isBest) { store.set('best', secs); prev = secs; }
    paintHud();
    UP.sfx('win');
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: 'All three rooms cleared',
      title: 'You escaped.',
      text: isBest ? 'Study, kitchen and cellar cleared. That is a new best time.' : 'The vault is open and the house lets you go.',
      stats: [['Time', UP.fmt.time(secs)], ['Best', UP.fmt.time(prev)], ['Hints', String(state.hints)]],
      actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'stay', label: 'Look around', kind: 'secondary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') newRun(true);
      else {
        try { var b = el.hots.querySelector('[data-hot="vault"]'); if (b) b.focus({ preventScroll: true }); } catch (e) {}
      }
    });
  }
  function win() {
    if (state.done) return;
    commitTime();
    state.done = true;
    sel = null;
    stopTimer();
    save();
    renderAll();
    showWin();
  }
  function newRun(focus) {
    clearResult();
    stopTimer();
    state = freshState();
    sel = null;
    hintCounted = false;
    closeLock();
    startTimer();
    save();
    renderAll();
    say('Restart. ' + ROOMS[0].intro, true);
    UP.sfx('tap');
    if (focus) { try { var b = el.hots.querySelector('.re-hot'); if (b) b.focus({ preventScroll: true }); } catch (e) {} }
  }

  /* ---------- events ---------- */
  el.hots.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.re-hot') : null;
    if (!b) return;
    var id = b.getAttribute('data-hot'), list = ROOMS[state.room].hots, h = null;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) h = list[i];
    if (h) interact(h);
  });
  el.inv.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.re-item') : null;
    if (!b) return;
    var id = b.getAttribute('data-item');
    sel = sel === id ? null : id;
    paintInv(); paintHotspots();
    UP.sfx('tap');
    if (sel) say(ITEMS[sel].name + ' selected. Now click where you want to use it.');
    else say(ITEMS[id].name + ' put away.');
  });
  el.tabs.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.re-tab') : null;
    if (!b || b.disabled) return;
    var i = Number(b.getAttribute('data-tab'));
    if (i === state.room) return;
    UP.sfx('move');
    goRoom(i, ROOMS[i].intro);
  });
  el.lock.addEventListener('submit', submitLock);
  el.lockClose.addEventListener('click', function () {
    var id = lockHot ? lockHot.id : null;
    closeLock();
    say('You leave the keypad alone.');
    try { var b = id && el.hots.querySelector('[data-hot="' + id + '"]'); if (b) b.focus({ preventScroll: true }); } catch (e) {}
  });
  el.lockIn.addEventListener('input', function () {
    var clean = el.lockIn.value.replace(/\D/g, '').slice(0, 4);
    if (clean !== el.lockIn.value) el.lockIn.value = clean;
    el.lockIn.removeAttribute('aria-invalid');
    el.lockErr.textContent = '';
  });
  el.hint.addEventListener('click', hint);
  el.fresh.addEventListener('click', function () { newRun(false); });
  window.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape' && !el.lock.hidden) {
      e.preventDefault();
      var id = lockHot ? lockHot.id : null;
      closeLock(); say('You leave the keypad alone.');
      try { var b = id && el.hots.querySelector('[data-hot="' + id + '"]'); if (b) b.focus({ preventScroll: true }); } catch (er) {}
    }
  });
  document.addEventListener('visibilitychange', function () {
    if (!state) return;
    if (document.hidden) { commitTime(); save(); }
    else if (!state.done) el.time.textContent = UP.fmt.time(elapsedNow());
  });
  window.addEventListener('pagehide', function () { if (state) { commitTime(); save(); } });

  /* ---------- boot ---------- */
  function boot() {
    var saved = store.get('state', null);
    state = validState(saved) ? normalize(saved) : freshState();
    if (state.done) state.done = state.done && state.flags.vault === true;
    if (!validState(saved)) save();
    startTimer();
    renderAll();
    say(state.done ? ROOMS[state.room].intro + ' The vault is open. Click it to see your escape card.' : ROOMS[state.room].intro);
    if (state.done) showWin();
  }
  boot();
})();
