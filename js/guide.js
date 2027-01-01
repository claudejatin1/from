// Shows a player what to do next. Works out the current objective from the state of the
// town, then points at it: a marker on screen, a stitched red thread along the ground,
// and small glints on things worth opening. Nothing here changes the rules of the game.
import * as THREE from './vendor/three.module.min.js';
import { clamp } from './util.js';
import { MISSIONS } from './script.js';
import { CREWS } from './crowd.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), $ = id => document.getElementById(id), first = p => p.name.replace('The ', '').split(' ')[0];
const STITCHES = 44, GAP = .8, ORDER = ['lamp', 'story', 'vote', 'night1', 'jonah', 'ring', 'tunnel', 'places', 'notes', 'crew', 'names', 'unfold', 'miscount', 'protect'];
const BOX = { icebox: 'Icebox', shelf: 'Shelf', pack: 'Pack', crate: 'Crate' };
export const TRACKABLE = ['story', 'vote', 'crew', 'names', 'miscount', 'lamp', 'jonah', 'ring', 'tunnel', 'places', 'notes', 'unfold', 'protect'];

export class Guide {
  constructor(game) {
    this.g = game; this.kept = {}; this.goal = { title: '', text: '' }; this.t = 0; this.trailT = 0; this.line = null; this.moved = 0; this.turned = 0; this.v = new THREE.Vector3();
    const geo = new THREE.PlaneGeometry(.085, .46); geo.rotateX(-Math.PI / 2);
    this.thread = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xff5238, transparent: true, opacity: .8, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), STITCHES);
    this.thread.frustumCulled = false; this.thread.visible = false; this.thread.renderOrder = 3; this.dummy = new THREE.Object3D(); game.R.scene.add(this.thread);
  }
  get level() { return this.g.profile.settings.guide || 'full'; }
  get tut() { return this.g.profile.tut ??= { resident: 0, caller: 0 }; }
  reset() { this.kept = {}; this.moved = this.turned = 0; this.last = null; this.line = null; this.t = this.trailT = 0; this.track = null; }
  replay() { this.g.profile.tut = { resident: 0, caller: 0 }; this.reset(); this.g.saveProfile(); }

  // ---------- first-time lessons ----------
  event(what) { const T = this.tut, m = this.g.mode; if (m === 'resident' && ((what === 'talk' && T.resident === 1) || (what === 'search' && T.resident === 2))) this.step(T.resident + 1); if (m === 'caller' && what === 'speak' && T.caller === 2) this.step(3); this.t = 0; }
  step(n) { const g = this.g; this.tut[g.mode] = n; g.saveProfile(); g.audio.play('pick'); this.t = 0; if (n >= 5) g.ui.card('You know enough', g.mode === 'resident' ? 'Follow the red thread, or go your own way.' : 'Follow the red thread to the next house.', true); }
  watch() { // has the player learned to move?
    const g = this.g, p = g.player, l = this.last; if (l && p.z < 300 === l.z < 300) { this.moved += Math.min(1, dist(p, l)); this.turned += Math.abs(g.look.yaw - l.yaw); } this.last = { x: p.x, z: p.z, yaw: g.look.yaw };
    const T = this.tut, m = g.mode; if (T[m] === 0 && this.moved > 4 && this.turned > .5) this.step(1);
    if (m === 'resident') { if (T.resident === 3 && ((g.ctl.inv.lamp && g.ctl.inv.oil) || g.has('lamp'))) this.step(4); if (T.resident === 4 && g.has('lamp')) this.step(5); if (T.resident === 1 && g.isNight) this.step(2); }
    else if (g.hunt && g.easy) { if (T.caller > 0 && T.caller < 5 && g.hunt.taken) this.step(5); }
    else if (g.hunt) { if (T.caller === 1 && g.has('find')) this.step(2); if (T.caller > 0 && T.caller < 4 && g.hunt.letin) this.step(4); if (T.caller > 0 && T.caller < 5 && g.hunt.taken) this.step(5); }
  }

  // ---------- choosing a target ----------
  near(key, list) { // the closest, but without flickering between two that are equally far
    const p = this.g.player; let best = null, bd = 1e9; for (const o of list) { const d = dist(o, p); if (d < bd) { bd = d; best = o; } } const k = this.kept[key]; if (k && best && list.includes(k) && dist(k, p) < bd * 1.5 + 4) return k; return this.kept[key] = best;
  }
  box(key, f) { const w = this.g.world, c = this.near(key, w.containers.filter(c => !c.done && c.z < 300 && f(c))); return c && { x: c.x, z: c.z, y: 1.25, label: BOX[c.type] || 'Cupboard', b: c.b }; }
  door(b, label) { const d = this.near('door' + b.id, b.doors); return d ? { x: d.x + d.nx * .7, z: d.z + d.nz * .7, y: 2.2, label: label || b.name, b } : { x: b.x, z: b.z, y: 2.2, label: b.name, b }; }
  shelter() { const g = this.g, L = g.world.buildings.filter(b => g.sealable(b)); const b = this.near('shelter', L); return b && { ...this.door(b), kind: 'safe' }; }
  person(p, label, kind) { return { x: p.x, z: p.z, y: p.def.h + .3, label: label || first(p), kind }; }
  below() { const g = this.g, w = g.world; if (g.ctl.inv.rope || g.flags.rope) return { ...this.near('down', [w.well, w.culvert]), y: 1.6, label: 'Way down' }; return { ...w.culvert, y: 1.8, label: 'Culvert' }; }
  out() { const e = this.near('up', [{ x: -2.6, z: 400, label: 'Rope up' }, { x: 48.6, z: 424, label: 'Culvert out' }]); return { x: e.x, z: e.z, y: 1.5, label: e.label }; }

  plan() { const r = this.g.mode === 'caller' ? this.planCaller() : this.planResident(); return r || { title: '', text: '' }; }
  planResident() {
    const g = this.g, w = g.world, p = g.player, b = p.b, c = g.ctl, inv = c.inv, touch = g.input.touch, n = this.tut.resident, S = k => `First day, step ${k} of 5`;
    if (p.hidden) return { title: 'Hidden', text: `${touch ? 'Hold the red button' : 'Hold E'} to hold your breath when one comes close.`, hint: 'use' };
    if (g.story.final) return g.story.goal();
    if (p.z > 300) { const crate = w.containers.find(k => k.loot === 'tunnel' && !k.done); if (inv.pin) return { title: 'Lay the map flat', text: 'Set the brass pin in the origin stone.', at: { ...w.origin, y: 1.3, label: 'Origin stone' } }; if (crate) return { title: 'Under the town', text: 'Something else is down here. Search the crate, then get out.', at: { x: crate.x, z: crate.z, y: 1, label: 'Crate' } }; return { title: 'Under the town', text: 'Climb back to the surface.', at: this.out() }; }
    if (g.isNight && this.track === 'story' && g.story.step?.final && g.hour < 24) return { ...g.story.goal(), urgent: 1 };
    if (g.isNight && g.story.peace) return { title: 'A quiet night', text: 'Nobody is coming. Walk where you like.' }; if (g.isNight) return this.planNight(b, inv);
    { const s = g.village.goal(); if (s) return s; }
    if (this.track === 'story' && g.story.step?.final && g.hour >= 16.5) return { ...g.story.goal(), urgent: 1 };
    if (g.hour > 17 && g.hour < 19.4 && !g.flags.miscount && this.track === 'miscount' && g.village.ready()) return { title: 'The great miscount', ...this.m_miscount(), hint: 'use', urgent: 1 };
    if (c.water < 18 || c.food < 18) { const k = c.water < c.food ? 'water' : 'food', word = k === 'water' ? 'Drink' : 'Eat'; if (inv[k]) return { title: `${word} something`, text: `Open your bag and tap ${k}.`, hint: 'bag', urgent: 1 }; const at = this.box(k, q => q.items[k] && q.b && !q.b.ruin); if (at) return { title: k === 'water' ? 'Find water' : 'Find food', text: `There is some in ${at.b.name}.`, at, urgent: 1 }; }
    if (g.hour >= 17.6 || g.hour < 5.75) { if (b && b.ward.lit) { const d = b.doors.find(d => d.open); return d ? { title: 'Shut the door', text: 'Every outside door must be closed before dark.', at: { x: d.x, z: d.z, y: 2, label: 'Shut this' }, urgent: 1 } : { title: 'Ready for night', text: 'Lamp lit, door shut. Draw the curtains and stay in.' }; } const at = this.shelter(); return { title: 'Get indoors before dark', text: at ? `${at.label} has a working lamp. Go in and shut the door.` : 'No lamp is burning. Find oil and light one.', at: at || undefined, urgent: 1 }; }
    if (n === 0) return { step: S(1), title: 'Look and walk', text: touch ? 'Drag on the right to look. Drag on the left to walk.' : 'Move the mouse to look. Hold W, A, S or D to walk.', coach: 1 };
    if (n === 1) { const o = this.near('chat', g.people().filter(o => o !== p && !o.hidden && o.id !== 'jonah')); if (o) return { step: S(2), title: `Talk to ${first(o)}`, text: `Follow the red thread. ${touch ? 'Tap the red button' : 'Press E'} when you are close.`, at: this.person(o), hint: 'use' }; }
    if (n === 2) { const at = this.box('any', k => k.b && !k.b.ruin && Object.keys(k.items).length); if (at) return { step: S(3), title: 'Search a cupboard', text: `Go into ${at.b.name}. Open the door, then search what glints.`, at, hint: 'use' }; }
    const id = this.track && !g.has(this.track) ? this.track : ORDER.find(k => !g.has(k) && !(k === 'night1' && g.hour < 16) && !(k === 'vote' && g.village.t.voted) && !(k === 'story' && !g.story.step)); const m = MISSIONS.resident.find(m => m[0] === id); if (!m) return { title: 'Still here', text: 'Live another day.' };
    const r = this['m_' + id]?.(inv) || { text: m[2] }; if (id === 'lamp' && n === 3) r.step = S(4); if (id === 'lamp' && n === 4) r.step = S(5); if (id === 'story' && r.title) return { ...r, step: `Chapter ${g.story.f.ch + 1}` }; return { title: m[1] + (m[4] ? ` (${g.missions[id]?.n || 0} of ${m[4]})` : ''), ...r };
  }
  planNight(b, inv) {
    const g = this.g, w = g.world, p = g.player, U = { urgent: 1 }; if (!b) { const at = this.shelter(), tree = this.near('log', w.hides.filter(h => !h.b && h.ok)); return at ? { title: 'Get indoors', text: `${at.label} is lit. Run for the door and shut it behind you.`, at, ...U } : { title: 'Hide', text: 'No house is safe. Get out of sight.', at: tree && { x: tree.x, z: tree.z, y: 1, label: 'Hide here' }, ...U }; }
    const hide = this.near('hide', b.hides.filter(h => h.ok && !h.by)), H = hide && { x: hide.x, z: hide.z, y: 1.4, label: 'Hide here' }; if (g.callers.some(c => c.present && c.b === b)) return { title: 'It is inside', text: 'Break its sight and hide, or get out.', at: H || undefined, ...U };
    const o = g.people().find(o => o !== p && o.b === b && (o.state === 'open' || o.sway > .5)); if (o) return { title: `Stop ${first(o)}`, text: 'They are about to open the door. Get close and hold them back.', at: this.person(o, `Stop ${first(o)}`), hint: 'use', ...U };
    const d = b.doors.find(d => d.open); if (d) return { title: 'Shut the door', text: 'The lamp only works while the house is closed.', at: { x: d.x, z: d.z, y: 2, label: 'Shut this' }, ...U };
    const v = b.windows.find(v => v.broken); if (v) return { title: 'Board the window', text: inv.plank ? 'Nail two boards across the gap.' : 'You have no boards. Hide, or move to another house.', at: { x: v.x, z: v.z, y: 1.9, label: 'Broken window' }, ...U };
    const l = b.ward, L = { x: l.x, z: l.z, y: 2.1, label: 'Lamp hook' }; if (!l.lit) return inv.oil && (l.has || inv.lamp) ? { title: 'Light the lamp', text: 'You have what you need. Use the hook.', at: L, ...U } : { title: 'This house is dark', text: 'They can force the door. Hide until it is quiet.', at: H || undefined, ...U };
    if (l.oil < 25) return { title: 'The lamp is low', text: inv.oil ? 'Top it up with oil.' : 'Search the house for oil.', at: inv.oil ? L : this.box('oil', k => k.b === b) || undefined, ...U }; return { title: 'Last until morning', text: 'You are safe while the lamp burns. Watch the others and do not open the door.' };
  }
  m_lamp(inv) {
    const w = this.g.world, home = this.near('dark', w.buildings.filter(b => !b.ruin && !b.ward.lit && !b.windows.some(v => v.broken))), has = home?.ward.has; if (!inv.lamp && !has) { const at = this.box('lamp', k => k.items.lamp); if (at) return { text: `Find a tether lamp. There is one in ${at.b.name}.`, at }; const hung = this.near('hung', w.buildings.filter(b => b.ward.has && !b.ward.lit)); if (!hung) return { text: 'Find a tether lamp in a store or a shed.' }; }
    if (!inv.oil) { const at = this.box('oil', k => k.items.oil && k.b); return { text: at ? `Find lamp oil. There is some in ${at.b.name}.` : 'Find a can of lamp oil.', at: at || undefined }; } const b = this.near('hook', w.buildings.filter(b => !b.ruin && !b.ward.lit && (inv.lamp || b.ward.has))); if (!b) return null; return { text: `Hang the lamp on the hook in ${b.name} and fill it.`, at: { x: b.ward.x, z: b.ward.z, y: 2.1, label: 'Lamp hook', kind: 'safe' } };
  }
  m_story() { return this.g.story.goal(); }
  m_vote() { const b = this.g.world.board; return this.g.village.t.voted ? { text: 'The town has already voted today. Come back tomorrow.' } : { text: 'Two ideas are on the board on the green. Your vote changes tonight.', at: { x: b.x, z: b.z - .9, y: 1.9, label: 'Town ledger' } }; }
  m_crew(inv) { const g = this.g, st = g.village.t.stand, L = Object.keys(CREWS).filter(k => g.byId[CREWS[k].lead].alive).sort((a, b) => (inv[CREWS[b].want] ? 50 : 0) + st[b] - (inv[CREWS[a].want] ? 50 : 0) - st[a]), k = L[0]; if (!k) return { text: 'The crews have lost their leaders. Help anyone who works for them.' }; const c = CREWS[k], item = { oil: 'lamp oil', food: 'food', plank: 'boards', battery: 'a battery' }[c.want]; if (!inv[c.want]) { const at = this.box('crew' + k, q => q.items[c.want] && q.b); return { text: `The ${c.name} need ${item}. ${at ? `There is some in ${at.b.name}.` : 'Search for some.'}`, at: at || undefined }; } const p = this.near('hand' + k, g.people().filter(p => p.def.crew === k && !p.player && !p.hidden)); return { text: `Give ${item} to one of the ${c.name}. Standing: ${Math.round(st[k])} of 40.`, at: p ? this.person(p) : undefined }; }
  m_names() { const g = this.g, p = this.near('name', g.people().filter(p => !p.player && !p.hidden && !g.village.t.names[p.id] && p.id !== 'jonah')); return { text: 'Talk to someone whose name is not in your book yet.', at: p ? this.person(p) : undefined }; }
  m_miscount() { const g = this.g, m = g.world.landmarks.find(m => m.id === 'bell'), v = g.village; if (g.flags.miscount) return { text: 'The names are ringing. Stay alive until morning.' }; if (!g.has('names')) return this.m_names(); if (!v.ready()) return this.m_crew(g.ctl.inv); return { text: g.hour < 17 ? 'Everything is ready. Be at the Kiln Row bell between five and half past seven.' : 'Ring the bell now.', at: { x: m.x, z: m.z, y: 2, label: 'The bell' } }; }
  m_night1() { const at = this.shelter(); return { text: 'Settle into a house with a lit lamp before half past seven.', at: at || undefined }; }
  m_jonah() { const j = this.g.byId.jonah; if (!j.alive) return { text: 'Jonah is gone.' }; if (j.follow) { const at = this.shelter(); return { text: 'Jonah is behind you. Walk him into any house.', at: at || undefined }; } return { text: 'Follow the thread to the camp in the south east. Talk to Jonah and ask him to come.', at: this.person(j, 'Jonah') }; }
  m_ring() { return { text: 'Walk to the ring of stakes in the western trees and lift the middle stone.', at: { ...this.g.world.ring, y: 1.2, label: 'Ring of stakes' } }; }
  m_tunnel(inv) { const g = this.g; if (!inv.rope && !g.flags.rope) { const at = this.box('rope', k => k.items.rope); if (at) return { text: `You need rope for the well. There is some in ${at.b.name}.`, at }; } return { text: 'Climb down into the dark.', at: this.below() }; }
  m_notes() { const at = this.box('note', k => k.note != null); return at ? { text: at.b ? `A page is tucked away in ${at.b.name}.` : 'A page is hidden out here.', at } : { text: 'The last pages are under the town.', at: this.below() }; }
  m_places() { const g = this.g, m = this.near('mark', g.world.landmarks.filter(o => !g.flags['at_' + o.id])); return m ? { text: `Go to ${m.name}. Leave early and carry oil: dusk comes quickly out there.`, at: { x: m.x, z: m.z, y: m.y, label: m.label } } : null; }
  m_unfold(inv) {
    const g = this.g, w = g.world; if (inv.pin) return { text: 'Take the brass pin to the stone beneath the town.', at: this.below() }; const left = g.pins.filter(k => !g.flags['pin_' + k]), spots = [];
    const boxes = w.containers.filter(k => k.items.pin && !k.done); for (const k of boxes) spots.push(k.z > 300 ? this.below() : { x: k.x, z: k.z, y: 1.2, label: 'Brass pin' }); for (const m of w.landmarks) if (left.includes(m.id)) spots.push({ x: m.x, z: m.z, y: m.y, label: 'Brass pin' }); if (left.includes('ring')) spots.push({ ...w.ring, y: 1.2, label: 'Brass pin' }); if (left.includes('hollow')) spots.push({ x: w.hollow.x, z: w.hollow.z, y: 1.8, label: 'Brass pin' });
    const at = spots.sort((a, b) => dist(a, g.player) - dist(b, g.player))[0]; return { text: 'Find a brass pin. Three of them open the map.', at };
  }
  m_protect() { const w = this.g.world, h = this.near('bed', w.hides.filter(h => h.type === 'bed' && h.ok && h.b?.ward.lit && h.label.includes('bed'))); return { text: 'Share a lit house with two others tonight. Rest in a bed to skip to dusk.', at: h ? { x: h.x, z: h.z, y: 1.1, label: 'Rest here' } : this.shelter() || undefined }; }

  planCaller() {
    if (this.g.easy) return this.g.ctl.ez.plan();
    const g = this.g, w = g.world, a = g.player, h = g.hunt, touch = g.input.touch, n = this.tut.caller, S = k => n < 5 ? `First night, step ${k} of 5` : ''; if (!h) return null; const count = `The sheet: ${h.taken} of ${h.quota}`, L = touch ? 'Tap Listen' : 'Press F', E = touch ? 'the red button' : 'E';
    if (h.taken >= h.quota || (g.hour > 4.9 && g.hour < 6)) { const T = g.turfOf(a), s = a.z < (T.z0 + T.z1) / 2 ? -1 : 1, out = !w.zone(a.x, a.z, 1); return out ? { title: 'Wait for sunrise', text: 'You are in the trees. Stay here until it is light.' } : { title: 'Home before light', text: 'Get back into the trees before the sun is up.', at: { x: clamp(a.x, T.x0 + 6, T.x1 - 6), z: (s < 0 ? T.z0 : T.z1) + s * 8, y: 1.6, label: 'The trees' }, urgent: 1 }; }
    if (n === 0) return { step: S(1), title: 'Look and walk', text: touch ? 'Drag on the right to look. Drag on the left to walk.' : 'Move the mouse to look. Hold W, A, S or D to walk.', coach: 1 };
    const all = g.people().filter(p => !p.held && p.z < 300), me = a.b; if (me) { const p = this.near('in', all.filter(p => p.b === me && !p.hidden)); if (p) return { step: S(5), title: count, text: `You are inside. Get close and use ${E} to take ${p.known ? first(p) : 'them'}.`, at: this.person(p, p.known ? first(p) : 'Someone'), hint: 'use' }; const q = this.near('look', me.hides.filter(h => h.by)); if (q) return { title: count, text: 'Someone is hiding in here. Look inside things.', at: { x: q.x, z: q.z, y: 1.2, label: 'Breathing' }, hint: 'use' }; }
    const loose = this.near('out', all.filter(p => !p.b && !p.hidden && dist(p, a) < 32)); if (loose && n > 1) return { title: count, text: 'Someone is outdoors. Walk up slowly, then run.', at: this.person(loose, loose.known ? first(loose) : 'Outdoors'), hint: dist(loose, a) < 9 ? 'run' : '' };
    const b = this.near('house', w.buildings.filter(b => g.occupied(b))); if (!b) { const q = this.near('woods', g.world.hides.filter(h => h.by)); return { title: count, text: 'Listen for anyone who is still hiding.', hint: 'light', at: q && dist(q, a) < 30 ? { x: q.x, z: q.z, y: 1.2, label: 'Breathing' } : undefined }; }
    const open = b.doors.find(d => d.open && !g.sealed(b)) || b.windows.find(v => v.loose); if (open) return { step: n > 1 ? S(5) : '', title: count, text: `A ${open.kind} is open at ${b.name}. Go in.`, at: { x: open.x, z: open.z, y: 2, label: `Open ${open.kind}` } }; const at = this.door(b), close = dist(at, a), known = all.some(p => p.b === b && p.known);
    if (!g.has('find') || (!known && close < 12 && g.ctl.cd <= 0)) return close > 12 ? { step: S(2), title: 'Find a house', text: 'Follow the red thread to a house with people in it.', at } : { step: S(2), title: 'Listen', text: `${L} and stay close. You will learn who is inside and what they want to hear.`, at, hint: 'light' };
    if (!b.ward.lit) return { step: S(4), title: count, text: `No lamp burns at ${b.name}. Speak to them, or force the door.`, at, hint: close < 3 ? 'use' : '' }; const mine = all.find(p => p.b === b && p.turned); if (mine) return { title: `${first(mine)} is yours`, text: mine.state === 'open' ? 'They are coming to open up. Be ready.' : 'Speak to them, and order them to open up.', at, hint: close < 3 ? 'use' : '' }; if (n >= 5 && !g.has('mind') && known && close < 3) return { title: count, text: 'Persuade someone a little, then choose “Get inside their head”. They will open up when you say so.', at, hint: 'use' }; return { step: S(n >= 3 ? 4 : 3), title: count, text: close > 3 ? `Go to the door of ${b.name}.` : known ? 'Speak, then choose the words marked as likely to work.' : 'Speak. Each person has one thing that persuades them.', at, hint: close < 3 ? 'use' : '' };
  }

  // ---------- showing it ----------
  update(dt, cam) { // called every frame while playing
    const g = this.g; if (!g.player) return; if ((this.t -= dt) <= 0) { this.t = .25; this.watch(); this.goal = this.plan(); } const off = this.level === 'off', at = off ? null : this.goal.at; this.trail(dt, this.level === 'full' ? at : null); this.marker(at, cam); this.glints(off ? [] : this.nearby(), cam);
    const coach = this.goal.coach && !off; if (coach !== this.coached) { this.coached = coach; $('coach').hidden = !coach; $('coach').className = g.input.touch ? 'fingers' : 'keys'; } const hint = off ? '' : this.goal.hint || ''; if (hint !== this.hinted) { this.hinted = hint; for (const [k, id] of [['use', 'tUse'], ['run', 'tRun'], ['light', 'tLight'], ['bag', 'bBag']]) $(id).classList.toggle('hint', k === hint); }
  }
  hide() { this.thread.visible = false; this.coached = null; $('coach').hidden = true; }
  project(x, y, z, cam) { const v = this.v.set(x, y, z).applyMatrix4(cam.matrixWorldInverse), front = v.z < -.05, sx = v.x; v.applyMatrix4(cam.projectionMatrix); return { front, x: (v.x * .5 + .5) * innerWidth, y: (-v.y * .5 + .5) * innerHeight, side: sx }; }
  marker(at, cam) {
    const e = $('mark'); if (!at) { e.style.display = 'none'; return; } const p = this.g.player, d = Math.hypot(at.x - p.x, at.z - p.z), y = (this.g.world.floorY(at.x, at.z) || 0) + at.y, s = this.project(at.x, y, at.z, cam), W = innerWidth, H = innerHeight, tall = H > W, mx = 46, top = tall ? 262 : 112, bot = H - (tall ? 320 : 120);
    let x = s.x, yy = s.y, edge = !s.front || x < mx || x > W - mx; if (edge) { x = s.side < 0 ? mx : W - mx; yy = H * .46; } yy = clamp(yy, top, bot); e.style.display = ''; e.style.transform = `translate(${x.toFixed(1)}px, ${yy.toFixed(1)}px)`; const cls = `${edge ? (s.side < 0 ? 'left' : 'right') : ''} ${this.goal.urgent ? 'urgent' : ''} ${at.kind || ''} ${d < 2.2 ? 'here' : ''}`; if (e.className !== cls) e.className = cls; const t = `${Math.round(d)} m`; if (e.children[1].textContent !== at.label) e.children[1].textContent = at.label; if (e.children[2].textContent !== t) e.children[2].textContent = t;
  }
  nearby() { // cupboards not yet opened, and the names of people close by
    const g = this.g, p = g.player, b = p.b, L = []; if (p.hidden || p.held) return L; if (g.mode === 'resident') for (const c of g.world.containers) if (!c.done && c.b === b && dist(c, p) < 6.5) L.push({ x: c.x, y: 1.15, z: c.z }); for (const o of g.folk().filter(o => o !== p && !o.hidden && o.b === b && dist(o, p) < 5.5 && (g.mode === 'resident' || o.known)).sort((a, q) => dist(a, p) - dist(q, p)).slice(0, 4)) L.push({ x: o.x, y: o.def.h + .17, z: o.z, name: first(o) }); return L.slice(0, 12);
  }
  glints(L, cam) { const box = $('glints'); while (box.children.length < L.length) box.append(document.createElement('i')); while (box.children.length > L.length) box.lastChild.remove(); L.forEach((o, i) => { const e = box.children[i], s = this.project(o.x, o.y, o.z, cam), on = s.front && s.x > 0 && s.x < innerWidth; e.style.display = on ? '' : 'none'; if (!on) return; e.className = o.name ? 'name' : ''; if (e.textContent !== (o.name || '')) e.textContent = o.name || ''; e.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)`; }); }
  trail(dt, at) { // red stitches along the walkable route
    const g = this.g, p = g.player, m = this.thread; if (!at || p.z > 300 || at.z > 300 || p.hidden) { m.visible = false; this.line = null; return; }
    this.trailT -= dt; const moved = !this.to || Math.hypot(at.x - this.to.x, at.z - this.to.z) > 1.5; if (!this.line || (moved && this.trailT < 1.6) || this.trailT <= 0) { this.trailT = 2.2; this.to = { x: at.x, z: at.z }; const path = g.nav.path(p.x, p.z, at.x, at.z, () => 0, 60000); this.line = path ? [{ x: p.x, z: p.z }, ...path] : []; this.lay(); } m.visible = this.line.length > 1; m.material.opacity = .62 + Math.sin(g.time * 3) * .2;
  }
  lay() { // one stitch every step or so, starting just ahead of the player
    const P = this.line, m = this.thread, o = this.dummy, w = this.g.world; let n = 0, next = 1.1, run = 0; for (let i = 1; i < P.length && n < STITCHES; i++) { const a = P[i - 1], b = P[i], l = Math.hypot(b.x - a.x, b.z - a.z), yaw = Math.atan2(b.x - a.x, b.z - a.z); while (next <= run + l && n < STITCHES) { const k = (next - run) / l, x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k; o.position.set(x, w.floorY(x, z) + .045, z); o.rotation.y = yaw; o.scale.setScalar(1 - .55 * n / STITCHES); o.updateMatrix(); m.setMatrixAt(n++, o.matrix); next += GAP; } run += l; } m.count = n; m.instanceMatrix.needsUpdate = true;
  }
}
