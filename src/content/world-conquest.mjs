export default {
  slug: 'world-conquest',
  status: 'live',
  category: 'strategy',
  order: 3,
  name: 'World Conquest',
  tagline: 'Twelve territories, two armies, one map.',
  blurb: 'A turn-based conquest game on a 12-territory map. Reinforce, attack with dice and take the map.',
  intro:
    'World Conquest is a compact Risk-style game for one player against the computer. The map holds 12 territories split six each. On your turn you place reinforcements, attack neighbouring enemy territories with dice, then make one fortify move. Win every territory to take the map. The computer plays by the same rules, and your game in progress and win count are saved in this browser.',
  howTo: [
    'Place your reinforcements: tap one of your territories for each troop you have left. A territory with more troops defends better and can attack with up to three dice.',
    'When the placement counter reaches zero you are in the attack phase. Tap one of your territories with two or more troops, then tap an adjacent enemy territory to attack.',
    'Both sides roll dice: the attacker rolls up to three, the defender up to two. Highest dice are paired, ties go to the defender, and the side with the lower die loses one troop.',
    'If the defender reaches zero troops you take the territory and move all but one of your attacking troops into it. Press End attacks when you are done, then make one fortify move between two of your own neighbouring territories.',
    'Example: you attack a 1-troop enemy with 4 troops. You roll 3 dice and win every pair, the territory falls, 3 troops move in and you can attack again from there.',
  ],
  tips: [
    'Attack only with an edge. With three dice against two you win most exchanges, but attacking 3 troops into 3 is close to a coin flip.',
    'Hold a whole row of the map. Each territory you own beyond three adds to your reinforcements, and every border you shorten frees troops for the front.',
    'The four corner territories touch only two neighbours, so they are cheap to defend. Take them early and leave a single troop behind.',
  ],
  faq: [
    { q: 'How many players and maps are there?', a: 'One built-in map of 12 territories and two sides: you and the computer. There is no hot-seat mode and no second map.' },
    { q: 'How many troops do I get each turn?', a: 'Three, or one for every three territories you own if that is more, so up to four on this map. The computer gets the same.' },
    { q: 'How does the computer decide its moves?', a: 'It reinforces the territories with the most enemy neighbours, attacks where it has more troops than the defender (and loosens that rule when it is behind on territory) and moves spare troops from safe territories to the front.' },
    { q: 'Can I reload in the middle of a game?', a: 'Yes. The board, phase and reinforcements are saved after every action. If you reload during the computer turn it simply finishes that turn when the page loads. Winning counts are saved too.' },
  ],
  controls: [
    ['Select a territory', ['Tab', 'Enter'], 'or tap a territory on the map'],
    ['End attacks / skip fortify', ['End attacks button'], 'click or tap the orange button'],
    ['New game', ['New game button'], 'deals a fresh random map at any time'],
  ],
  meta: { players: '1 player', time: '5–10 min', offline: true },
  stageMax: '460px',
  js: 'games/world-conquest.js',
  css: 'games/world-conquest.css',
};
