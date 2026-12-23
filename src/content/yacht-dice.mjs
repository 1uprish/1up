export default {
  slug: 'yacht-dice', status: 'live', category: 'board', order: 20, name: 'Yacht Dice',
  tagline: 'Five dice, thirteen boxes, three rolls a turn.',
  blurb: 'The classic five-dice scorecard. Roll up to three times, hold what you like and fill every box for the highest total.',
  intro: 'Yacht Dice is the classic five-dice scorecard game. Each turn you get up to three rolls, keeping any dice you like between them, then you must fill one empty box on the scorecard. Chase straights, full houses and five of a kind, and try to score at least 63 in the upper section for the 35-point bonus. Every box gets used once, so every turn is a trade-off.',
  howTo: [
    'Press Roll to throw all five dice. Tap a die to hold it before rolling again. You can roll up to three times per turn.',
    'After at least one roll, pick an empty scoring box to lock in that score for the turn. Once a box is filled it stays filled.',
    'Upper boxes score the total of matching dice: Ones counts only 1s, Twos only 2s, and so on. Reach 63 in the upper section for a 35-point bonus.',
    'Lower boxes: Three of a kind and Four of a kind score the sum of all five dice. Full house scores 25, Small straight 30, Large straight 40, Five of a kind 50, and Chance scores the sum of all five dice.',
    'Fill all thirteen boxes to finish the game. Your total is saved as your best when it beats it.',
    'Example: rolling 3, 3, 3, 5, 6 scores 9 in Threes, 20 in Three of a kind, and 20 in Chance. Hold the three 3s and reroll the other two to try for Four of a kind or a full house.',
  ],
  tips: ['Do not chase a low-probability box early. Bank an easy upper score when the dice do not cooperate.', 'Three or four of a kind scores the sum of all five dice, so high numbers are worth more there.', 'A small straight needs four consecutive numbers and a large straight needs all five. Keep one die from a run while rerolling the rest.'],
  faq: [{ q: 'What is the upper bonus?', a: 'If your ones through sixes boxes add up to 63 or more, 35 bonus points are added to your total at the end.' }, { q: 'Does a second five-of-a-kind score extra?', a: 'No. The five-of-a-kind box scores 50 once, and there is no separate bonus for extra ones.' }, { q: 'Can I undo a category choice?', a: 'No. Once a box is filled it stays filled, just like on paper.' }],
  controls: [['Hold / release a die', ['Click', 'Tap'], 'or keys 1–5'], ['Roll', ['Space'], 'or the Roll button'], ['Score a box', ['Click', 'Tap'], 'enabled after your first roll']],
  meta: { players: '1 player', time: '5–10 min', offline: true }, stageMax: '460px', js: 'games/yacht-dice.js', css: 'games/yacht-dice.css',
};
