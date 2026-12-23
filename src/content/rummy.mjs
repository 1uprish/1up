export default {
  slug: 'rummy', status: 'live', category: 'board', order: 17, name: 'Rummy',
  tagline: 'Gin rummy against the computer: draw, meld, knock.',
  blurb: 'The classic two-player card game. Draw, build runs and sets, then knock before your deadwood gets too heavy.',
  intro: 'Rummy is the classic draw-and-discard card game, played here as heads-up Gin Rummy. Each player gets ten cards. On your turn draw one card from the deck or the discard pile, then throw one away. Group cards into runs of three or more in one suit and sets of three or four of a kind. When your unmelded cards add up to ten points or fewer, knock to end the round. First to 100 points wins.',
  howTo: [
    'Press Draw deck or Take discard to start your turn. You now hold eleven cards.',
    'Select a card and press Discard to end your turn, or press Knock when your remaining deadwood is 10 points or less.',
    'Runs are three or more consecutive cards of one suit; sets are three or four cards of the same rank. Aces are low, so A-2-3 is a run.',
    'The knocker scores the difference in deadwood, or 25 points plus the opponent’s deadwood for a gin hand with zero deadwood. First to 100 wins the game.',
    'Example: 5-6-7 of hearts is a run. Three Kings is a set. A lone 9 is deadwood worth 9 points.',
  ],
  tips: ['Keep an eye on the discard pile. A card that completes a run in your hand is usually worth taking.', 'High cards like kings and queens are heavy deadwood. Discard them early unless they are part of a meld.', 'Do not hold two unrelated pairs for too long. Pick one to chase and throw the other away.'],
  faq: [{ q: 'What counts as deadwood?', a: 'Any card not part of a run or set. Number cards count face value, aces count 1, and jacks, queens and kings count 10.' }, { q: 'What happens on an undercut?', a: 'If you knock and the computer’s deadwood is lower than yours, the computer wins the difference instead. No extra bonus is added.' }, { q: 'Can the defender lay off cards?', a: 'No. This version scores the hands as they stand when someone knocks, so the round resolves immediately.' }],
  controls: [['Draw', ['Draw deck', 'Take discard'], 'buttons at the start of your turn'], ['Discard / Knock', ['Discard', 'Knock'], 'select a card first; Knock needs deadwood ≤ 10']],
  meta: { players: '1 player vs AI', time: '5–15 min', offline: true }, stageMax: '480px', js: 'games/rummy.js', css: 'games/rummy.css',
};
