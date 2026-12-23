// Content fragment for a live game. One file per game; loaded by src/site.config.mjs.
export default {
  slug: 'hearts',
  status: 'live',
  category: 'board',
  order: 27,
  name: 'Hearts',
  tagline: 'Dodge the queen and keep your score low.',
  blurb: 'Pass three cards, duck the queen of spades and shed every heart you can. Lowest score wins.',
  intro:
    'Hearts is a four-player trick-taking game where every heart in your tricks costs a point and the queen of spades costs thirteen. You pass three cards before each hand, then try to duck tricks rather than win them. Take every point in a hand and you shoot the moon instead. The first score to reach 100 ends the game, and the lowest score wins.',
  howTo: [
    'Each hand deals thirteen cards to four players. Before play, pass three cards to the left, right, across, then hold on every fourth hand.',
    'Whoever holds the 2♣ leads it. Follow suit if you can; if you are void, throw anything you like, apart from points on the first trick.',
    'The highest card of the suit led wins the trick and leads next. Hearts cannot be led until one has been played, unless you hold only hearts.',
    'Every heart you take costs 1 point and the Q♠ costs 13. Take all 26 points to shoot the moon: you score 0 and everyone else scores 26.',
    'The game ends when a score reaches 100 or more. The lowest score wins.',
    'Example: if a trick is led with a spade and you have a spade, you must play a spade. Winning a trick that holds the Q♠ adds 13 points to your score.',
  ],
  tips: [
    'Never part with the queen of spades unless a higher spade is already winning the trick or it is your only legal card.',
    'A void lets you throw the queen or a high heart on someone else’s trick. Passing every card in a short suit is often worth more than passing one big card.',
    'Duck with the highest card that still loses to the current winner. You shed dangerous cards without taking the trick.',
  ],
  faq: [
    {
      q: 'Which way do the passes go?',
      a: 'Hands pass left, right, across, then hold (no pass), and the cycle repeats. Here left is West, the next player in clockwise play, and right is East.',
    },
    {
      q: 'What happens when someone reaches 100?',
      a: 'The hand is scored in full first. After that the game ends and the lowest total wins; a tie for lowest shares the win.',
    },
    {
      q: 'How is shooting the moon scored here?',
      a: 'Take all thirteen hearts and the queen of spades and you score 0 for the hand while each of the other three players scores 26. There is no option to subtract 26 from your own score instead.',
    },
    {
      q: 'Can I play hearts or the queen of spades on the first trick?',
      a: 'No. On the first trick no one may play a heart or the queen of spades unless every legal card in their hand is one of those. Hearts also cannot be led until a heart has been played.',
    },
    {
      q: 'Is the game saved if I reload?',
      a: 'Yes. The current hand, any pass choices you have made and every score are stored in this browser, along with your games played and won.',
    },
  ],
  controls: [
    ['Pick cards to pass', ['Tab', 'Enter'], 'focus a card and press Enter to select it, then press Pass 3 cards'],
    ['Play a card', ['Tab', 'Enter'], 'only legal cards can be focused and played; tap or click works too'],
    ['New game', ['New game'], 'button in the HUD restarts the match'],
  ],
  meta: { players: '1 player vs 3 AI', time: '10–20 min', offline: true },
  stageMax: '700px',
  js: 'games/hearts.js',
  css: 'games/hearts.css',
};
