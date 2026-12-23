export default {
  slug: 'star-swarm',
  status: 'live',
  category: 'arcade',
  order: 2,
  name: 'Star Swarm',
  tagline: 'Four rows of aliens, four bunkers, one cannon.',
  blurb: 'Defend the bottom line from four rows of marching aliens. Clear the swarm, wave after wave.',
  intro:
    'Star Swarm is a wave shooter in the classic alien-invasion mould. Four rows of aliens march side to side and drop a step whenever they reach an edge, speeding up as their numbers fall. You control one cannon, fire one shot at a time and shelter behind four bunkers that wear down from both sides. Clear a wave for a bonus and a faster next one, with three lives to spend.',
  howTo: [
    'Press Space or Enter, or tap Fire, to start. Move the cannon with the left and right arrows, A and D, or the on-screen Left and Right buttons.',
    'Fire with Space, the up arrow or the Fire button. Only one shot is in the air at a time, so fire again as soon as it lands.',
    'Aliens march across the screen and step down at the edges. They speed up as fewer remain, and they shoot back from the lowest alien in a random column. The four bunkers break down when hit from either side.',
    'Clear all four rows to end the wave and earn a bonus. A hit or an overrun costs one of your three lives.',
    'Example: move under the bottom-left alien, fire, wait for the shot to land, then fire again as the formation steps away.',
  ],
  tips: [
    'Keep the middle of the screen open. Moving from one edge to the other takes time the swarm will use.',
    'Shoot from between two bunkers. Alien shots aimed at a bunker are wasted, while your shots stay clear on the way up.',
    'When one alien is left, it moves fast. Follow it with short taps on the arrow keys rather than long holds.',
  ],
  faq: [
    {
      q: 'How many waves are there?',
      a: 'Waves keep coming. Each one starts a little lower and moves faster, up to a cap, with four rebuilt bunkers. There is no final wave, so the score is the goal.',
    },
    {
      q: 'Is there a bonus flying saucer?',
      a: 'No. This version sticks to the four rows of aliens, four bunkers, alien shots and your cannon, with no mystery ship.',
    },
    {
      q: 'Can I pause?',
      a: 'Yes. Press P or Escape, or switch tabs and the game pauses itself. Your wave, score, lives, remaining aliens and bunker damage are saved in this browser as the wave goes on.',
    },
    {
      q: 'What happens if the aliens reach the bottom?',
      a: 'An overrun costs one life and pushes the remaining swarm back to the top of the screen, so the wave carries on with the aliens you have already cleared still gone.',
    },
  ],
  controls: [
    ['Move cannon', ['←', '→'], 'or A and D, or the on-screen Left and Right buttons'],
    ['Fire', ['Space', '↑'], 'or the Fire button; one shot at a time'],
    ['Pause', ['P', 'Esc'], 'also pauses when the tab is hidden'],
    ['New game', ['N'], 'or use the New game button'],
  ],
  meta: { players: '1 player', time: '2–5 min', offline: true },
  stageMax: '420px',
  js: 'games/star-swarm.js',
  css: 'games/star-swarm.css',
};
