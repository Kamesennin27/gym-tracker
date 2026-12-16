'use strict';

/* =========================================================
   Jeu d'icônes maison (remplace les emojis du système).
   Les emojis présents dans les textes sont convertis à l'affichage
   par iconify() en <svg> issus d'un sprite unique.
   ========================================================= */

const ICONS = {
  ghost: '<path d="M5.5 20.5V11a6.5 6.5 0 0 1 13 0v9.5l-2.2-1.6-2.1 1.6-2.2-1.6-2.2 1.6-2.1-1.6Z"/><circle cx="9.7" cy="10.8" r=".8" fill="currentColor"/><circle cx="14.3" cy="10.8" r=".8" fill="currentColor"/>',
  muscle: '<path d="M21.5 20.5H10.4c-3.8 0-6.6-3-6-6.7l.7-4.3-.6-2C4 5.2 5.7 3 8.2 3c2 0 3.5 1.4 3.5 3.3 0 1.1-.6 2-1.5 2.5l-.4 3.9c1.3-3.3 4.7-5 8-4 2.2.7 3.6 2.5 3.7 4.7z" fill="currentColor" fill-opacity=".22"/><path d="M10 12.7c.6 2.2 2.6 3.6 5 3.5"/><path d="M7.2 6.2c1-.5 2.2-.1 2.8.8"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/>',
  sleep: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/><path d="M15 3.5h4l-4 4h4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  halfmoon: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
  tick: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5.5a2.5 2.5 0 0 0 2.6 4M16 6h2.5a2.5 2.5 0 0 1-2.6 4M12 13v4M9 20.5h6M10 17h4v3.5h-4z"/>',
  medal: '<circle cx="12" cy="15" r="5"/><path d="M8.5 3.5l3.5 6.5 3.5-6.5M12 13.2l.7 1.4 1.5.2-1.1 1 .3 1.5-1.4-.7-1.4.7.3-1.5-1.1-1 1.5-.2z"/>',
  crown: '<path d="M4 18.5h16M4.5 16L3 7.5l5 4 4-6.5 4 6.5 5-4-1.5 8.5z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/><circle cx="12" cy="12" r="6.5"/>',
  sync: '<path d="M20 11A8 8 0 0 0 5.6 6.9M4 13a8 8 0 0 0 14.4 4.1"/><path d="M5 3v4h4M19 21v-4h-4"/>',
  warn: '<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.5M12 17.2h.01"/>',
  flame: '<path d="M12 21.5c3.9 0 7-2.9 7-6.8 0-3.7-2.6-5.6-3.9-9.7-1.8 1.8-2.1 3.6-2.1 4.8-1.1-1-2-2.9-2-5.3-3 2.8-6 5.8-6 10.2 0 3.9 3.1 6.8 7 6.8z"/><path d="M12 21.5c-1.7 0-3-1.3-3-3 0-2 1.5-3 3-5 1.5 2 3 3 3 5 0 1.7-1.3 3-3 3z"/>',
  clipboard: '<rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 3h6v3H9zM9 11h6M9 15h4"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  cloud: '<path d="M7 18.5h10a4 4 0 0 0 .6-8A6 6 0 0 0 6.1 10 4.3 4.3 0 0 0 7 18.5z"/>',
  chartup: '<path d="M4 20h16M5 15.5l4.5-5 3.5 3 6-6.5"/><path d="M15 7h4v4"/>',
  chartdown: '<path d="M4 20h16M5 7.5l4.5 5 3.5-3 6 6.5"/><path d="M15 16h4v-4"/>',
  bars: '<path d="M5 20v-8M10 20V5M15 20v-6M20 20V9"/>',
  scale: '<path d="M12 4v16M6 20h12M5 7h14"/><path d="M5 7l-2.5 6.5a2.6 2.6 0 0 0 5 0zM19 7l-2.5 6.5a2.6 2.6 0 0 0 5 0z"/>',
  note: '<path d="M5 3.5h10l4 4V20.5H5z"/><path d="M14 3.5v4.5h5M8 13h8M8 17h5"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19.5c.8-3.3 3-5.2 5.5-5.2s4.7 1.9 5.5 5.2"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.3c2.3-.2 4 1.3 4.7 4.2"/>',
  sparkles: '<path d="M11 3l1.8 5.2L18 10l-5.2 1.8L11 17l-1.8-5.2L4 10l5.2-1.8z"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
  bolt: '<path d="M13 2.5L4.5 14h7l-1 7.5L19 10h-7z"/>',
  heart: '<path d="M12 20s-7.5-4.6-9.2-9.4A4.6 4.6 0 0 1 12 7.4a4.6 4.6 0 0 1 9.2 3.2C19.5 15.4 12 20 12 20z"/>',
  dumbbell: '<path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5V5.5M20 18v3H6.5M8 7.5h8"/>',
  share: '<path d="M12 15V3.5M7.5 8L12 3.5 16.5 8"/><path d="M5 12.5V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6.5"/>',
  plate: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21"/>',
  ai: '<path d="M4 5h16v11.5H9.5L4.5 20.5z"/><path d="M12 7.3l.9 2.2 2.2.9-2.2.9-.9 2.2-.9-2.2-2.2-.9 2.2-.9z"/>',
  rocket: '<path d="M9.5 14.5l-2-2C8.7 8 12 3.6 19.5 3c-.6 7.5-5 10.8-10 11.5z"/><path d="M7.5 12.5L4 13l2.5-3.5h3M11.5 16.5L11 20l3.5-2.5v-3M5.5 16.5c-1.2.8-1.5 3-1.5 3s2.2-.3 3-1.5"/><circle cx="14.5" cy="8.5" r="1.4"/>',
  pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  camera: '<path d="M4 8h3.5l2-3h5l2 3H20v11.5H4z"/><circle cx="12" cy="13.5" r="3.5"/>',
  hand: '<path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V11M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v8c0 4-2.5 7-6 7-2.8 0-4.4-1.7-5.9-4.8L3.7 13a1.5 1.5 0 0 1 2.6-1.5L8 14"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14c2 2.2 5 2.2 7 0M9 9.5h.01M15 9.5h.01"/>',
  meh: '<circle cx="12" cy="12" r="9"/><path d="M8.5 15h7M9 9.5h.01M15 9.5h.01"/>',
  star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>',
  ruler: '<path d="M3.5 16.5l13-13 4 4-13 13z"/><path d="M7.5 12.5l2 2M10.5 9.5l1.5 1.5M13.5 6.5l2 2"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  chain: '<path d="M9.8 14.2 8.4 15.6a3.4 3.4 0 0 1-4.8-4.8l2.8-2.8a3.4 3.4 0 0 1 4.8 0"/><path d="M14.2 9.8l1.4-1.4a3.4 3.4 0 0 1 4.8 4.8l-2.8 2.8a3.4 3.4 0 0 1-4.8 0"/><path d="M9.5 14.5l5-5"/>',
  shield: '<path d="M12 3 5 5.8v5.4c0 4.6 3 8.3 7 9.8 4-1.5 7-5.2 7-9.8V5.8z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8.5 11V7.5a3.5 3.5 0 0 1 7 0V11"/>',
  chat: '<path d="M4.5 5.5h15A1.5 1.5 0 0 1 21 7v9a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 3.5v-3.5h-1A1.5 1.5 0 0 1 3 16V7a1.5 1.5 0 0 1 1.5-1.5z"/><path d="M7.5 10h9M7.5 13.3h6"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.6 2.1H4.4z"/><path d="M10 20.6a2.1 2.1 0 0 0 4 0"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0 5 5l-8.4 8.4a2.1 2.1 0 0 1-3-3l8.4-8.4a4 4 0 0 0-5-5l2.5 2.5-.5 2-2 .5z"/>',
  lifebuoy: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.8"/><path d="M5.6 5.6l3.7 3.7M14.7 14.7l3.7 3.7M18.4 5.6l-3.7 3.7M9.3 14.7l-3.7 3.7"/>',
  send: '<path d="M4 11.5L20 4l-7 16-2.5-6.5z"/><path d="M10.5 13.5L20 4"/>',
  batterylow: '<rect x="3" y="8" width="16" height="8" rx="2"/><path d="M21 11v2M6 11v2"/>',
  battery: '<rect x="3" y="8" width="16" height="8" rx="2"/><path d="M21 11v2M6 11h9v2H6z"/>',
  sliders: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  save: '<path d="M5 3.5h11l3.5 3.5v13.5H5z"/><path d="M8 3.5v5h7v-5M8 20.5v-6h8v6"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.5 2.5 0 0 1 5 .4c0 1.7-2.5 2-2.5 3.6M12 16.8h.01"/>',
  person: '<circle cx="12" cy="4.6" r="2.1"/><path d="M12 7.5v6.5M6.5 9.8 12 8.4l5.5 1.4M9.3 21l2.7-7 2.7 7"/>',
  sunrise: '<path d="M3 18.5h18M7 18.5a5 5 0 0 1 10 0M12 4.5v3.5M5 10.5l1.5 1.5M19 10.5L17.5 12M9.5 6.5L12 4l2.5 2.5"/>',
  gem: '<path d="M6.5 4h11l3.5 5-9 11.5L3 9z"/><path d="M3 9h18M9.5 4L12 9l2.5-5M12 9v11.5"/>',
  columns: '<path d="M3.5 20.5h17M5 9h14M12 3.5L20 8.5H4zM6.5 9v9.5M10 9v9.5M14 9v9.5M17.5 9v9.5M4.5 18.5h15"/>',
  bricks: '<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="M3.5 9.7h17M3.5 14.3h17M9 5v4.7M15 5v4.7M12 9.7v4.6M9 14.3V19M15 14.3V19"/>',
  mountain: '<path d="M2.5 19.5l6.5-11 4.5 7 3-4.5 5 8.5z"/><path d="M7.4 11.2l1.6 1.3 1.6-1.3"/>',
  home: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
  rest: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/><path d="M15 3.5h4l-4 4h4"/>',
  play: '<path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L9.2 4.5A.8.8 0 0 0 8 5.2z" fill="currentColor"/>',
  pause: '<rect x="6.5" y="5" width="3.6" height="14" rx="1" fill="currentColor"/><rect x="13.9" y="5" width="3.6" height="14" rx="1" fill="currentColor"/>',
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.5M9.5 2.5h5M12 2.5V6M18.5 6.5l1.5-1.5"/>',
  dropset: '<path d="M6 6l12 12M18 9v9H9"/>',
  reorder: '<path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4"/>',
  boost: '<path d="M6 12.5l6-6 6 6M6 18.5l6-6 6 6"/>',
  inbox: '<path d="M4 13.5l2.4-7.2A1.5 1.5 0 0 1 7.8 5.3h8.4a1.5 1.5 0 0 1 1.4 1L20 13.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z"/><path d="M4 13.5h4.5l1.2 2.5h4.6l1.2-2.5H20M12 2.5v7M9.5 7l2.5 2.5L14.5 7"/>',
  books: '<rect x="3.5" y="4" width="4.5" height="16" rx="1"/><rect x="8" y="6" width="4.5" height="14" rx="1"/><path d="M14 7.2l4.2-1.4 3.4 13.6-4.2 1.4z"/><path d="M3.5 8h4.5M8 9.5h4.5M15 10.4l4.2-1.2"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5l5 5"/>',
  undo: '<path d="M9 8.5L4.5 13 9 17.5"/><path d="M4.5 13H15a5 5 0 0 0 0-10h-2"/>',
  up: '<path d="M12 20V4M5.5 10.5L12 4l6.5 6.5"/>',
  down: '<path d="M12 4v16M5.5 13.5L12 20l6.5-6.5"/>',
  stop: '<circle cx="12" cy="12" r="9"/><path d="M7 12h10"/>',
  frame: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="9.5" r="1.6"/><path d="M3.5 17l5-4.5 3.5 3 3-2.5 5.5 4.5"/>',
  paw: '<ellipse cx="12" cy="16" rx="4.6" ry="3.8" fill="currentColor" stroke="none"/><ellipse cx="6" cy="10.6" rx="1.9" ry="2.4" fill="currentColor" stroke="none"/><ellipse cx="18" cy="10.6" rx="1.9" ry="2.4" fill="currentColor" stroke="none"/><ellipse cx="9.4" cy="6.4" rx="1.8" ry="2.4" fill="currentColor" stroke="none"/><ellipse cx="14.6" cy="6.4" rx="1.8" ry="2.4" fill="currentColor" stroke="none"/>',
  key: '<circle cx="7.5" cy="12" r="4"/><path d="M11.5 12h9M17 12v3.5M20 12v2.5"/>',
  fist: '<path d="M6 10.5V8a1.8 1.8 0 0 1 3.6 0v1M9.6 9V7a1.8 1.8 0 0 1 3.6 0v2M13.2 9V7.5a1.8 1.8 0 0 1 3.6 0V10M16.8 10a1.8 1.8 0 0 1 3.2 1.2v2.3c0 4-3 7-7 7h-1c-3.6 0-6.6-2.6-6.6-6.4V11a1.8 1.8 0 0 1 3.6 0v1.5"/><path d="M8.2 13.5h4.3"/>',
  thumbup: '<path d="M7 10.5v10H4.5v-10z"/><path d="M7 10.5l3.6-6.6a1.8 1.8 0 0 1 3.3 1.3L13 9.5h5.4a2 2 0 0 1 2 2.4l-1.4 6.8a2.2 2.2 0 0 1-2.2 1.8H7"/>',
  hourglass: '<path d="M6.5 3h11M6.5 21h11M7.5 3c0 4.5 4.5 6.5 4.5 9s-4.5 4.5-4.5 9M16.5 3c0 4.5-4.5 6.5-4.5 9s4.5 4.5 4.5 9"/><path d="M9.5 18.5h5L12 16z" fill="currentColor"/>',
  unlock: '<rect x="4.5" y="10.5" width="15" height="10.5" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 7.8-1.2M12 14.5v2.5"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3.5 6.5l8.5 7 8.5-7"/>',
  female: '<circle cx="12" cy="9" r="5"/><path d="M12 14v7M9 18h6"/>',
};

/* emoji → icône (+ couleur via la classe .ic-<nom>) */
const EMOJI_ICON = {
  '💪': 'muscle', '🦵': 'muscle', '🐂': 'muscle', '🎯': 'target', '😴': 'sleep', '✅': 'check', '✓': 'tick', '🏆': 'trophy',
  '🥇': 'medal', '🥈': 'medal', '🥉': 'medal', '🏅': 'medal', '🔟': 'medal', '💯': 'medal', '👑': 'crown', '⚙': 'gear',
  '🔄': 'sync', '🔁': 'sync', '⚠': 'warn', '🔥': 'flame', '🥵': 'flame', '🌋': 'mountain', '📋': 'clipboard', '💡': 'bulb',
  '☁': 'cloud', '📈': 'chartup', '📉': 'chartdown', '📊': 'bars', '⚖': 'scale', '🎚': 'sliders', '📝': 'note', '🤝': 'users',
  '🎉': 'sparkles', '✨': 'sparkles', '👏': 'sparkles', '⚡': 'bolt', '🍎': 'heart', '🏋': 'dumbbell', '📖': 'book', '📤': 'share',
  '📨': 'share', '📲': 'share', '🔘': 'plate', '🧠': 'ai', '🤖': 'ai', '👻': 'ghost', '🚀': 'rocket', '📸': 'camera', '📷': 'camera', '👋': 'hand',
  '😄': 'smile', '😉': 'smile', '😏': 'smile', '😃': 'smile', '🙂': 'smile', '😐': 'meh', '🤏': 'meh', '★': 'star', '📏': 'ruler',
  '📅': 'calendar', '🔒': 'lock', '🐢': 'clock', '🛠': 'wrench', '🛟': 'lifebuoy', '➤': 'send', '🪫': 'batterylow', '🔋': 'battery',
  '💾': 'save', '❓': 'help', '🧍': 'person', '🌅': 'sunrise', '🦉': 'moon', '💎': 'gem', '🏛': 'columns', '🧱': 'bricks', '🏗': 'bricks', '🏠': 'home',
  '▶': 'play', '⏸': 'pause', '⏱': 'timer', '↘': 'dropset', '↕': 'reorder', '⏫': 'boost', '📥': 'inbox', '📚': 'books', '🔍': 'search',
  '↩': 'undo', '⬆': 'up', '⬇': 'down', '⛔': 'stop', '🖼': 'frame', '🐾': 'paw', '🗝': 'key', '👊': 'fist', '👍': 'thumbup', '⏳': 'hourglass',
  '🔓': 'unlock', '✉': 'mail', '♀': 'female', '🌙': 'moon',
};
// emojis convertis : icônes au trait (interface) puis illustrations en couleur (fêtes, voir glyphs.js)
// (les symboles typographiques ✦ ✧ ❅ ♪… restent du texte dans les pages ; ❄ seulement sous sa forme emoji ❄️)
const GLY_TXT_ONLY = ['✧', '✦', '✶', '❅', '❆', '♪', '❄'];
const EMOJI_RE = new RegExp(`(${[...new Set([...Object.keys(EMOJI_ICON), ...(typeof GLY_KEYS !== 'undefined' ? GLY_KEYS.filter(k => !GLY_TXT_ONLY.includes(k)) : []), '❄\uFE0F'])].sort((a, b) => b.length - a.length).map(e => e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\uFE0F?`, 'g');
const ANIMAL_RE = /[\u{1F98D}\u{1F43A}\u{1F981}\u{1F43B}\u{1F977}\u{1F409}]️?/gu;

/** Emoji → icône au trait (interface) ou, à défaut, illustration en couleur (fêtes). */
const emoIc = e => { const k = e.replace(/\uFE0F/g, ''); return EMOJI_ICON[k] ? ic(EMOJI_ICON[k]) : typeof gly === 'function' ? gly(k) : e; };
const ic = (name, cls = '') => `<svg class="ic ic-${name} ${cls}" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${name}"/></svg>`;

(function injectSprite() {
  const sprite = `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">${Object.entries(ICONS).map(([k, v]) =>
    `<symbol id="i-${k}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${v}</symbol>`).join('')}${typeof GLY_KEYS !== 'undefined' ? GLY_KEYS.map((k, i) => `<symbol id="g-${i}" viewBox="0 0 24 24">${GLY[k]}</symbol>`).join('') : ''}</svg>`;
  const add = () => document.body.insertAdjacentHTML('afterbegin', sprite);
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
})();

/** Remplace les emojis des nœuds texte par des icônes (sauf champs de saisie). */
function iconify(root) {
  if (!root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => (n.parentElement && n.parentElement.closest('textarea,input,select,option,script,style,svg,.avatar,.emoji-grid,.keep-emoji') ? NodeFilter.FILTER_REJECT
      : (EMOJI_RE.lastIndex = ANIMAL_RE.lastIndex = 0, EMOJI_RE.test(n.nodeValue) || ANIMAL_RE.test(n.nodeValue)) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP),
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(n => {
    EMOJI_RE.lastIndex = 0;
    const html = esc(n.nodeValue.replace(ANIMAL_RE, '')).replace(EMOJI_RE, (m, e) => emoIc(e));
    const span = document.createElement('span');
    span.className = 'ic-wrap';
    span.innerHTML = html;
    n.replaceWith(...span.childNodes);
  });
}
/** Variante pour une chaîne : texte échappé + icônes. */
const iconHTML = txt => esc(String(txt)).replace(EMOJI_RE, (m, e) => emoIc(e)).replace(ANIMAL_RE, '');
/** Retire les emojis (pour les listes déroulantes). */

/* ---------- Avatars : pastille avec l'initiale ---------- */

/* Fenêtres, feuilles et annonces ajoutées directement à la page (hors #view) : mêmes icônes. */
(function iconifyOverlays() {
  const skip = el => el.id === 'view' || /\b(confetti|pr-flash)\b/.test(el.className || '') || el.tagName === 'SCRIPT' || el.tagName === 'svg';
  const start = () => new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && !skip(n)) iconify(n); })))
    .observe(document.body, { childList: true });
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
