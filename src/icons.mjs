// Inline SVG icon set: 24px grid, 1.5px stroke, currentColor. No icon font.

const P = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
  sun: '<circle cx="12" cy="12" r="3.6"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
  moon: '<path d="M20 14.6A8.2 8.2 0 0 1 9.4 4 8.2 8.2 0 1 0 20 14.6Z"/>',
  volume: '<path d="M4 9.5v5h3l5 4v-13l-5 4H4Z"/><path d="M15.5 9a4.4 4.4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  mute: '<path d="M4 9.5v5h3l5 4v-13l-5 4H4Z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  arrowUpRight: '<path d="M7 17 17 7M8.5 7H17v8.5"/>',
  star: '<path d="m12 3.2 2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.8-5.4 2.8 1-6-4.4-4.3 6.1-.9L12 3.2Z"/>',
  shuffle: '<path d="M3.5 6.5h3.2c2.2 0 3.4 1 4.6 3l1.4 2.2c1.2 2 2.4 3 4.6 3h3.2M17 11.5l3 3.2-3 3.2M3.5 17.5h3.2c1.4 0 2.4-.4 3.2-1.2M14 8.2c.8-.9 1.8-1.7 3.4-1.7h3.1M17 3.5l3 3-3 3"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  erase: '<path d="M20 6H9.5L4 12l5.5 6H20Z"/><path d="m12 10 4 4"/><path d="m16 10-4 4"/>',
  notes: '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
  hint: '<path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3Z"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  restart: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 3.5v5h5"/>',
  expand: '<path d="M8.5 3.5h-5v5M15.5 3.5h5v5M8.5 20.5h-5v-5M15.5 20.5h5v-5"/>',
  chevronRight: '<path d="m9 6 6 6-6 6"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/>',
  off: '<path d="M12 3v8"/><path d="M6.6 6.8a8 8 0 1 0 10.8 0"/>',
  bolt: '<path d="M13 2.5 4.5 13.5H11l-1 8 8.5-11H12l1-8Z"/>',
  trophy: '<path d="M7 4h10v4.5a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v1.5a3 3 0 0 0 3 3M17 6h3v1.5a3 3 0 0 1-3 3M12 13.5V17M8.5 20.5h7M10 17h4"/>',
  user: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.8-3.6 3.6-5.4 7-5.4s6.2 1.8 7 5.4"/>',
  account: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="9.5" r="3"/><path d="M6.6 19c1.1-2.6 3-3.8 5.4-3.8s4.3 1.2 5.4 3.8"/>',
  shelfPuzzle: '<path d="M9 3h6v4.2a2 2 0 1 0 0 4v5.8h-4.2a2 2 0 1 0-4 0H3V9h4.2a2 2 0 1 1 0-4H9Z"/>',
  shelfWord: '<path d="m5 19 7-14 7 14M8.2 13.5h7.6"/>',
  shelfBoard: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  shelfArcade: '<rect x="2.5" y="7" width="19" height="11" rx="4"/><path d="M7 10v4M5 12h4"/><circle cx="16" cy="11" r="1"/><circle cx="18.5" cy="13.5" r="1"/>',
  shelfRacing: '<path d="M5 21V4M5 5h13l-2.6 4L18 13H5"/>',
  shelfStrategy: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
};

export function icon(name, size = 18) {
  return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
}
