export default {
  slug: 'blade-duel',
  status: 'live',
  category: 'action',
  order: 24,
  name: 'Blade Duel',
  tagline: 'Read the windup. Strike, block, parry.',
  blurb: 'Face five sword rivals in a row. Strike, block and time your parries to keep the streak alive.',
  intro:
    'Blade Duel is a timing duel against a sword rival. Each opponent winds up, and you have a moment to answer: strike, block or parry at the mark. A parry leaves the rival staggered and open to a double-damage riposte. Every action spends stamina, so nerve and patience matter alike. Beat all five in a row to clear a gauntlet, and your best streak is saved in this browser.',
  howTo: [
    'Press J or Strike to attack. A clean strike deals 12 damage and costs 20 stamina, and a strike into a rival guard is deflected for 5.',
    'Press K or Block to raise your guard for about half a second. An attack that lands on the guard deals 5 damage and drains stamina, and you cannot act while guarding.',
    'Press L or Parry just as the shrunken attack bar reaches the centre. A parry takes no damage, staggers the rival and makes your next strike a 24 damage riposte. A mistimed parry locks you out for about half a second.',
    'Stamina refills over time. If an action costs more than you have, it fails. Beat a rival to recover 28 health and move on to the next of the five opponents.',
    'Example: when the attack bar is nearly at the centre mark, press L to parry, then press J at once. The staggered rival takes 24 damage instead of 12.',
  ],
  tips: [
    'Watch the shrinking bar, not the sword. Parry when the bar is almost at the centre mark, and remember that an early block is safer than a late parry.',
    'Rivals sometimes feint. If a windup ends without a strike, their recovery is your opening: land a clean strike before they settle back into guard.',
    'Do not spend your last stamina on strikes. Keep 16 in reserve for a parry, or 8 for a block, when the next windup begins.',
  ],
  faq: [
    { q: 'How many opponents are there?', a: 'Five in each gauntlet: The Apprentice, The Duelist, The Captain, The Champion and The Grandmaster. After you clear all five you can start a harder gauntlet with your streak intact, or start a new run from the beginning.' },
    { q: 'What happens if I lose?', a: 'The bout ends, your streak resets to zero, and you can try the same opponent again with full health. Your best streak is kept.' },
    { q: 'What counts as a streak?', a: 'Every bout you win adds one to the streak. Losing a bout, or choosing End run, New run or a fresh start after a gauntlet, resets it to zero. Your best streak is saved in this browser.' },
    { q: 'What is saved if I reload mid-bout?', a: 'Your opponent, gauntlet, streak, best streak, total wins and the health you had when the current bout began are saved in this browser. A bout in progress starts again from its opening.' },
  ],
  controls: [
    ['Strike', ['J'], 'or tap Strike; costs 20 stamina, deals 12 damage or 24 to a staggered rival'],
    ['Block', ['K'], 'or tap Block; costs 8 stamina and guards for about half a second'],
    ['Parry', ['L'], 'or tap Parry; costs 16 stamina and works when timed as the attack bar reaches the centre'],
    ['Pause or new run', ['P', 'Esc', 'N'], 'P or Esc pauses, N starts a new run from the first opponent'],
  ],
  meta: { players: '1 player', time: '2–5 min', offline: true },
  stageMax: '560px',
  js: 'games/blade-duel.js',
  css: 'games/blade-duel.css',
};
