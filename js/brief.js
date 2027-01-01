// The picture guide shown before a first game: four drawings that explain a day and a night.
const S = inner => `<svg viewBox="0 0 120 84" aria-hidden="true" fill="none" stroke="#2a241c" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const person = (x, y, c = '#2a241c') => `<g fill="${c}" stroke="none"><circle cx="${x}" cy="${y}" r="6"/><path d="M${x - 8} ${y + 34}V${y + 14}q0-7 8-7t8 7v20z"/></g>`;
const house = '<path d="M34 74V34L62 14l28 20v40z" fill="#cdbf98"/>', thread = d => `<path d="${d}" stroke="#c8432e" stroke-width="3" stroke-dasharray="6 6"/>`, sun = '<path d="M86 30a14 14 0 1 1 28 0" fill="#e0a63c" stroke="none"/><path d="M100 8v-4M84 15l-3-3M116 15l3-3"/>';
const ART = {
  search: S('<rect x="62" y="16" width="42" height="58" fill="#cdbf98"/><path d="M83 16v58M78 44v6M88 44v6"/>' + person(24, 32) + thread('M36 70h22')),
  lamp: S('<path d="M60 4v12M46 30q14-26 28 0M44 30h32l-4 40H48z" fill="#d8caa2"/><path d="M52 30v40M68 30v40"/><path d="M60 62c-9-8 0-14 0-22 7 8 9 15 0 22z" fill="#2f9f8c" stroke="none"/><path d="M28 36l-8-4M26 52h-9M92 36l8-4M94 52h9" stroke="#2f9f8c"/>'),
  shut: S('<rect x="40" y="8" width="38" height="66" fill="#9a7b52"/><rect x="47" y="15" width="24" height="22"/><rect x="47" y="44" width="24" height="22"/><circle cx="71" cy="41" r="2.4" fill="#2a241c"/>' + person(104, 32, '#8c2b1b') + person(18, 32)),
  dawn: S('<path d="M4 74h112"/>' + sun.replace('M86 30', 'M86 74').replace('M100 8v-4M84 15l-3-3M116 15l3-3', 'M100 54v-6M84 60l-4-4M114 60l3-4') + '<path d="M14 74V46l20-15 20 15v28z" fill="#cdbf98"/><rect x="28" y="52" width="12" height="12" fill="#2f9f8c"/>'),
  listen: S(house + '<path d="M62 66c-13-9-15-20-7-22 4-1 7 3 7 5 0-2 3-6 7-5 8 2 6 13-7 22z" fill="#c8432e" stroke="none"/><path d="M26 40q-6 10 0 20M18 34q-10 16 0 32"/>'),
  speak: S('<rect x="70" y="10" width="36" height="64" fill="#9a7b52"/><circle cx="76" cy="43" r="2.4" fill="#2a241c"/>' + person(22, 36, '#8c2b1b') + '<path d="M34 12h28v18H46l-8 8v-8h-4z" fill="#efe5c8"/><path d="M41 21h14"/>'),
  enter: S('<path d="M52 10h40v64H52z" fill="#2a241c"/><path d="M52 10L34 18v62l18-6z" fill="#9a7b52"/>' + person(74, 36, '#e6dcc4') + thread('M4 76h26')),
  trees: S('<path d="M4 76h112M20 76V58M20 12L6 58h28zM48 76V60M48 24L36 60h24z" fill="#5c6b55"/>' + sun + person(76, 38, '#8c2b1b') + thread('M68 74H54')),
};
const PAGES = {
  resident: { title: 'How to live here', go: 'Start the day', cards: [['search', 'By day, search', 'Open cupboards for a lamp, oil, food and boards.'], ['lamp', 'Hang a lamp', 'Put it on a house’s hook and fill it with oil.'], ['shut', 'Shut the door by 7:30 pm', 'They knock and plead. Never open, and stop anyone who tries.'], ['dawn', 'Last until sunrise', 'Then explore further and find the way out.']] },
  caller: { title: 'How to come calling', go: 'Start the night', cards: [['listen', 'Listen for hearts', 'Stand near a house and learn who is inside.'], ['speak', 'Speak at the door', 'Use the words that work, then get inside their head. They will open up when told.'], ['enter', 'Go in and take them', 'Once a door opens, the lamp cannot stop you.'], ['trees', 'Be in the trees by sunrise', 'Fill your sheet first, then leave.']] },
};
export function briefing(mode, action) { const p = PAGES[mode]; return `<div class="panel brief"><div class="wrap"><h2>${p.title}</h2><ol>${p.cards.map(([a, t, d]) => `<li>${ART[a]}<b>${t}</b><small>${d}</small></li>`).join('')}</ol><div class="follow"><i></i><p>Follow the red thread and the marker. They always lead to your next step.</p><div class="row"><button class="go" data-a="${action}">${action === 'help' ? 'Back' : p.go}</button></div></div></div></div>`; }
