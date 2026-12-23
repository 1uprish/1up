export default {
  slug: 'road-hopper',
  status: 'live',
  category: 'arcade',
  order: 3,
  name: 'Road Hopper',
  tagline: 'Cross five lanes of traffic and five of river. Fill all five homes.',
  blurb: 'Hop across traffic and ride logs over the river to fill five homes before the timer runs out.',
  intro:
    'Road Hopper is a grid-based crossing game. Start at the bottom, dodge five lanes of traffic, rest on the middle strip, then ride moving logs across five rows of river to reach one of the five open bays at the top. Each trip has a 30-second timer. Fill every bay to clear the round; you have three lives.',
  howTo: [
    'Press an arrow key or W A S D, or swipe on the board, to hop one square up, down, left or right. Each swipe hops once in the direction you drag.',
    'Cross the five road lanes without touching a vehicle. The start strip and the middle grass strip are safe.',
    'On the river, land on a log. The log carries you along, so hop again before you are carried off the edge or left in the water.',
    'Reach one of the five open bays in the hedge at the top to fill it and score. Fill all five to clear the round and start again with faster traffic. You have three lives and 30 seconds for each trip.',
    'Example: wait for a gap in the bottom lane, hop up it, then hop lane by lane to the middle strip. Cross the river on a log and hop into an open bay.',
  ],
  tips: [
    'Watch one lane at a time. Land on the middle strip and plan the next gap before moving.',
    'On a log, line up with an open bay before jumping up. A filled bay or a hedge gap will not let you in, and you stay where you are.',
    'Short swipes are easier to control than long drags because every swipe is exactly one hop.',
  ],
  faq: [
    {
      q: 'What happens if I run out of time?',
      a: 'The trip ends and you lose one of your three lives. The timer resets to 30 seconds each time the frog starts again from the bottom.',
    },
    {
      q: 'How many rounds are there?',
      a: 'Rounds keep going. Each new round resets the five bays and speeds traffic up by a tenth, up to one and a half times the starting speed. There is no final round.',
    },
    {
      q: 'Does progress save if I reload?',
      a: 'Yes. Your score, best score, lives, round and filled bays are saved in this browser after each hop. A reload starts the current trip again at the bottom with a fresh 30-second timer.',
    },
    {
      q: 'Can I move diagonally or jump two squares?',
      a: 'No. Every hop moves one square up, down, left or right, and you can hop sideways while riding a log.',
    },
  ],
  controls: [
    ['Hop', ['←', '↑', '→', '↓'], 'or W A S D, or swipe on the board'],
    ['Pause', ['P', 'Esc'], 'also pauses when the tab is hidden'],
    ['New game', ['N'], 'or use the New game button'],
  ],
  meta: { players: '1 player', time: '2–5 min', offline: true },
  stageMax: '420px',
  js: 'games/road-hopper.js',
  css: 'games/road-hopper.css',
};
