// The town as a community: four work crews, one common store, a vote every day, and the
// "slips", when the badly drawn land stops making sense for a while. Saved inside game.town.
import * as THREE from './vendor/three.module.min.js';
import { clamp } from './util.js';
import { Resident, dist, pick, rnd } from './agents.js';
import { CREWS } from './crowd.js';
import { ZONES } from './places.js';

export const LAWS = { // what the meeting can decide for one night
  early: { name: 'In by five', text: 'Everyone goes indoors early. Nobody wanders tonight.', crew: 'L' },
  high: { name: 'Burn the lamps high', text: 'Voices outside persuade far less. Lamps use oil half as fast again.', crew: 'L' },
  low: { name: 'Burn the lamps low', text: 'Lamps use half the oil. Voices outside carry better.', crew: 'P' },
  pairs: { name: 'Sit up in pairs', text: 'If someone goes to open a door, a neighbour will usually stop them.', crew: 'M' },
  feast: { name: 'One good supper', text: 'Uses 30 food. Hope rises a great deal.', crew: 'G' },
  ration: { name: 'Half plates', text: 'Food lasts twice as long tonight. Hope drops a little.', crew: 'G' },
  backs: { name: 'Board the back doors', text: 'Uses 12 boards on the lit houses.', crew: 'M' },
  search: { name: 'Send the Pacers out', text: 'They come back at dusk with supplies, and sometimes news of a pin.', crew: 'P' },
  whistles: { name: 'Tin whistles', text: 'A house that hears a knock blows a whistle, and you learn where.', crew: 'P' },
};
const LETTERS = [
  ['A letter, addressed to you', 'Dear neighbour. We have not met, but I have drawn your house twice and both times you were standing in it. Kindly stop. There is only room on the sheet for one of you. Yours, the office.'],
  ['Packing slip', 'Contents as ordered. You did not order anything. You will, next winter, and you will be very glad that it came early.'],
  ['A child’s drawing', 'Forty stick people hold hands round a lamp. Someone has gone over them in ink and written a number above each head. Two heads share the same number.'],
  ['Office memorandum', 'The sheet balances only while the names upon it match the people. Should the residents ever all answer to their own true names at once, the count will be wrong, and a wrong sheet must be drawn again from nothing. This must not be allowed to occur. Keep them from writing the names down.'],
  ['Receipt', 'Received, one town, slightly creased. Signed for in your handwriting.'],
];
const PERKS = { L: 'two cans of oil each morning', G: 'food and water each morning', M: 'two boards each morning', P: 'any Pacer will walk you across the land' };
const box = new THREE.BoxGeometry(.7, .5, .5), tape = new THREE.BoxGeometry(.72, .06, .52);

export class Village {
  constructor(g) { this.g = g; this.double = null; this.parcel = null; this.slip = null; this.blank = 0; this.dark = false; }
  get t() { return this.g.town; }
  get hope() { return this.t.hope; }
  law(k) { return this.t.law === k; }
  get alarm() { return !!this.slip && ['blank', 'noon'].includes(this.slip.kind) && !this.slip.over; }
  get swayK() { return (1.3 - this.hope / 100 * .6) * (this.law('high') ? .6 : this.law('low') ? 1.25 : 1); }
  get drain() { return this.law('high') ? 1.5 : this.law('low') ? .5 : 1; }

  fresh() { this.g.town = { v: 1, food: 90, oil: 26, boards: 16, hope: 55, stand: { L: 0, G: 0, M: 0, P: 0 }, law: '', voted: 0, options: null, bag: [], plan: null, names: {} }; this.clear(); this.newDay(true); }
  adopt() { if (!this.g.town?.v) this.fresh(); else { this.clear(); if (this.t.plan?.done === false && this.t.plan.h < this.g.hour) this.t.plan.h = this.g.hour + .3; } } // after loading, including saves from before crews existed
  clear() { this.endDouble(); this.dropParcel(); this.slip = null; this.blank = 0; this.dark = false; }
  alive(k) { return this.g.residents.filter(a => a.alive && a.present && (!k || a.def.crew === k)).length; }
  add(k, n) { this.t[k] = clamp(this.t[k] + n, 0, k === 'hope' ? 100 : 999); }

  // ---------- each day ----------
  newDay(first) {
    const t = this.t, ids = Object.keys(LAWS).filter(k => k !== t.law && !(k === 'feast' && t.food < 45) && !(k === 'backs' && t.boards < 12)), a = pick(ids), b = pick(ids.filter(k => LAWS[k].crew !== LAWS[a].crew)); t.law = ''; t.options = [a, b]; t.voted = 0;
    if (!t.bag.length) t.bag = ['parcel', 'double', 'blank', 'noon', 'knocks'].sort(() => Math.random() - .5); const kind = first ? 'parcel' : t.bag.pop(); if (first) t.bag = t.bag.filter(k => k !== 'parcel'); t.plan = { kind, h: first ? 13.3 : rnd(11, 15.3), done: false };
  }
  dawn(lost) { // the store is counted, the crews work, and the town takes stock
    const g = this.g, t = this.t, n = this.alive(), eat = Math.round(n * .5 * (this.law('ration') ? .5 : 1)), got = Math.round(this.alive('G') * 1.7); this.add('food', got - eat); const hungry = t.food <= 0; this.add('oil', this.alive('L') * .55); this.add('boards', this.alive('M') * .3); this.add('hope', (lost ? -Math.min(18, lost * 3) : 6) - (hungry ? 12 : 0) + (this.law('ration') ? -4 : 0));
    this.clear(); this.newDay(); if (g.mode !== 'resident') return; const gifts = []; const give = (k, q) => { g.ctl.give(k, q); gifts.push([k, q]); }; if (t.stand.L >= 40) give('oil', 2); if (t.stand.G >= 40) { give('food', 1); give('water', 1); } if (t.stand.M >= 40) give('plank', 2); if (gifts.length) g.ui.loot(gifts);
    g.ui.toast(`${n + (g.player.alive ? 0 : 1)} names answered this morning. ${lost ? `${lost} did not.` : 'Nobody was lost.'} ${hungry ? 'The store is out of food.' : ''}`, lost ? 'bad' : 'ward');
  }
  dusk() { // spend from the common store before dark
    const g = this.g, t = this.t, w = g.world; g.timer(3, () => this.allIn()); if (!t.voted) this.decide(null); let dry = 0; for (const b of w.buildings) if (b.ward.lit && b.ward.oil < 75) { if (t.oil >= 1) { t.oil--; b.ward.oil = Math.min(100, b.ward.oil + 55); } else dry++; } if (dry && g.mode === 'resident') g.ui.toast('The common store is out of oil. Some lamps will not last the night.', 'bad');
    if (this.law('feast')) { this.add('food', -30); this.add('hope', 18); } if (this.law('backs')) { for (const b of w.buildings) if (b.ward.lit && t.boards >= 1 && b.doors[1] && !b.doors[1].open && b.doors[1].boards < 2) { w.addBoard(b.doors[1]); t.boards--; } }
    if (this.law('search')) { this.add('oil', 8); this.add('food', 15); let news = ''; const left = g.pins.filter(p => !g.flags['pin_' + p]); if (left.length && Math.random() < .5) news = ` They saw brass ${g.ctl.place?.(pick(left)) || 'in the trees'}.`; if (g.mode === 'resident') g.ui.toast('The Pacers are back with oil and food.' + news, 'ward'); }
    if (this.double) { this.endDouble(); this.extra = 1; if (g.mode === 'resident') g.ui.toast('The one that was drawn twice has walked into the trees. It will be back tonight.', 'bad'); }
  }

  // ---------- meetings ----------
  vote(i) { if (this.t.voted) return; this.decide(i); this.g.done('vote'); }
  decide(i) { const t = this.t, o = t.options; if (!o) return; const weight = k => this.alive(LAWS[k].crew) + rnd(0, 14), a = weight(o[0]) + (i === 0 ? 14 + t.stand[LAWS[o[0]].crew] * .3 : 0), b = weight(o[1]) + (i === 1 ? 14 + t.stand[LAWS[o[1]].crew] * .3 : 0); t.law = o[a >= b ? 0 : 1]; t.voted = 1; if (this.g.mode === 'resident') this.g.ui.toast(`The town has decided: ${LAWS[t.law].name}. ${Math.round(Math.max(a, b))} hands to ${Math.round(Math.min(a, b))}.`, 'ward'); if (i !== null) for (const r of this.g.residents) if (r.alive && r.def.crew === LAWS[o[i]].crew) r.trust = Math.min(1, r.trust + .03); this.g.sound('bell', { x: 4, z: -12 }); this.g.saveRun(); }
  donate(k) { const g = this.g, c = g.ctl, item = { food: 'food', oil: 'oil', boards: 'plank' }[k], crew = { food: 'G', oil: 'L', boards: 'M' }[k]; if (!c.takeItem(item)) return false; this.add(k, k === 'food' ? 4 : 3); this.add('hope', 1); this.credit(crew, 8); return true; }
  credit(k, n) { const t = this.t, was = t.stand[k]; t.stand[k] = clamp(was + n, 0, 100); if (was < 40 && t.stand[k] >= 40) { this.g.ui.toast(`The ${CREWS[k].name} count you as their own: ${PERKS[k]}.`, 'ach'); this.g.done('crew'); } }
  help(p) { const k = p.def.crew, c = CREWS[k]; if (!this.g.ctl.takeItem(c.want)) return false; this.credit(k, 14); p.trust = Math.min(1, p.trust + .2); if (k === 'L') this.add('oil', 2); if (k === 'G') this.add('food', 4); if (k === 'M') this.add('boards', 3); return true; }
  perk(k) { return PERKS[k]; }
  name(p) { // write a neighbour's true name in the book
    const g = this.g; if (p.double || this.t.names[p.id] || g.isNight) return; this.t.names[p.id] = 1; g.done('names'); }
  ready() { const g = this.g; return g.has('names') && Object.values(this.t.stand).filter(n => n >= 40).length >= 2; }
  ring() { const g = this.g; if (!this.ready() || g.hour < 17 || g.hour > 19.5) return; g.flags.miscount = 1; g.sound('bell', g.player); g.timer(1.6, () => g.sound('bell', g.player)); this.add('hope', 20); g.ui.card('Every true name', 'They are all coming here to check. Live until morning.'); g.saveRun(); }
  pacerWalk(z) { const g = this.g, p = g.player, o = ZONES.find(k => k.id === z); if (!o) return; g.hour = Math.min(18, g.hour + .6); g.ui.fade(); p.x = (o.x0 + o.x1) / 2; p.z = o.road; for (let i = 0; i < 40 && !g.nav.free(p.x, p.z); i++) { p.x += rnd(-3, 3); p.z = o.road + rnd(-3, 3); } g.camInit = true; g.ui.toast(`You are at ${o.name}. It took less time than it should have.`); }
  whistle(b) { const g = this.g; if (!this.law('whistles') || g.mode !== 'resident' || (this.wh || 0) > g.time) return; this.wh = g.time + 9; g.ui.toast(`A whistle from ${b.name}.`, 'bad'); }
  swayed(a, b) { // a neighbour may step in
    if (!this.law('pairs') || Math.random() > .65) return; const g = this.g, o = g.people().find(o => o !== a && !o.player && o.b === b); if (o) g.timer(1.3, () => { if (a.state !== 'open' || !o.alive) return; o.say(pick(['No. Sit down. Sit down with me.', 'That is not who you think it is.', 'Hand off the latch. Now.'])); a.sway = .15; a.calmed = 20; a.set('shelter'); }); }

  // ---------- slips ----------
  start(kind) {
    const g = this.g, U = g.ui; this.slip = { kind, t: 0, over: false }; if (kind === 'parcel') { const p = g.player, L = g.world.buildings.filter(b => !b.ruin && dist(b, p) > 14).sort((a, b) => dist(a, p) - dist(b, p)).slice(0, 3), b = pick(L), d = b.doors[0]; this.putParcel(d.x + d.nx * 1.7 + .9, d.z + d.nz * 1.7); U.card('A parcel has come', `It is addressed to you, and it is sitting outside ${b.name}.`); }
    if (kind === 'double') this.makeDouble(); if (kind === 'blank') { U.card('The fog has gone flat', 'The Blank is coming. Anything left outdoors will be rubbed out. Get under a roof.'); g.audio.play('sting', null, {}); g.sound('bell', { x: 4, z: -12 }); }
    if (kind === 'noon') { this.dark = true; U.card('The day has been folded over', 'It is night for a minute. They are as surprised as you are.'); g.audio.play('whoosh'); const L = g.callers.filter(c => !c.present && !c.player).slice(0, 3); this.slip.L = L; L.forEach((c, i) => { const a = rnd(0, 6.28), p = g.player; c.x = p.x + Math.sin(a) * (34 + i * 6); c.z = p.z + Math.cos(a) * (34 + i * 6); c.present = true; c.turf = g.turfOf(p); c.flash = 0; c.held = null; c.order = null; c.wake = 2; c.cool = 0; c.set('patrol'); }); }
    if (kind === 'knocks') { U.card('Every door at once', 'One knock on every door in town. Then they all swing open.'); for (const b of g.world.buildings) for (const d of b.doors) if (!d.boards) d.open = true; g.sound('knock', g.player, { n: 1 }); this.add('hope', -4); this.finish('knocks', true); }
  }
  finish(kind, quiet) { const s = this.slip; if (!s || s.over) return; s.over = true; if (!quiet) { this.add('hope', 3); } this.g.done('slip'); }
  update(dt) {
    const g = this.g, t = this.t, s = this.slip, p = g.player; if (g.mode === 'resident' && !g.story.peace && !g.isNight && t.plan && !t.plan.done && g.hour >= t.plan.h && g.hour < 16.4 && p.z < 300 && !p.held && !g.ui.dlg && !(s && !s.over)) { t.plan.done = true; this.start(t.plan.kind); }
    if (this.alarm && !s.called && s.t > 1) { s.called = 1; this.allIn(true); }
    if (s && !s.over) { s.t += dt;
      if (s.kind === 'blank') { const on = s.t > 16; this.blank = clamp(on ? this.blank + dt * .5 : s.t / 16 * .25); if (on && !p.b && p.z < 300 && !p.hidden && g.mode === 'resident') { p.hp -= dt * 4; g.ctl.hurt = 1; if (!s.warned) { s.warned = 1; g.ui.toast('Your edges are going. Get indoors.', 'bad'); } if (p.hp <= 0) return g.ctl.die('The Blank went over you, and there was nothing left to take.'); } if (s.t > 46) { this.finish('blank'); g.ui.toast('The Blank has passed. Some cupboards have been drawn full again.', 'ward'); for (const c of g.world.containers) if (c.done && c.b && Math.random() < .3) { c.done = false; g.fill(c); } } }
      if (s.kind === 'noon' && s.t > 42) { this.dark = false; for (const c of s.L) if (c.present && !c.player) { if (c.state === 'grab') continue; c.set('retreat'); } this.finish('noon'); g.ui.toast('The light comes back all at once. They walk away as if nothing happened.', 'ward'); }
    } else this.blank = Math.max(0, this.blank - dt * .4);
    if (s?.kind === 'noon' && s.over && !g.isNight) for (const c of g.callers) if (c.present && !c.player && !['retreat', 'grab', 'tunnel'].includes(c.state)) c.set('retreat'); // by daylight they always leave
    const d = this.double; if (d?.fold) { d.fold += dt; d.body.root.scale.x = Math.max(.01, 1 - d.fold * 1.4); if (d.fold > .8) this.endDouble(); }
  }

  allIn(nearest) { const g = this.g; for (const a of g.residents) if (a.alive && a.present && !a.player && !a.held && !a.hidden && !a.follow && !['flee', 'hide', 'cower', 'shelter'].includes(a.state)) { a.anim.act = ''; if (nearest) a.home = g.world.buildings.filter(b => !b.ruin).sort((p, q) => dist(p, a) - dist(q, a))[0]; a.set('shelter'); } } // drop everything and get indoors

  // someone drawn twice
  makeDouble() { const g = this.g, p = g.player, real = g.residents.filter(a => a.alive && a.present && !a.player && !a.follow && a.id !== 'jonah' && a.z < 300 && dist(a, p) < 90).sort((a, b) => dist(a, p) - dist(b, p))[2]; if (!real) return this.finish('double', true); const d = this.double = new Resident(g, 'double', real.def, g.spare(real.id)); d.double = true; d.real = real; d.trust = .3; const o = g.world.spots.filter(s => !s.seat && s.act !== 'sit' && dist(s, real) < 60 && dist(s, real) > 6), s = pick(o) || { x: real.x + 4, z: real.z }; d.x = s.x; d.z = s.z; g.agents.push(d); g.ui.card('Drawn twice', `There are two of ${real.name}. Talk to both, then tell the wrong one so.`); }
  endDouble() { const d = this.double; if (!d) return; this.double = null; d.present = false; d.body.root.removeFromParent(); const i = this.g.agents.indexOf(d); if (i >= 0) this.g.agents.splice(i, 1); }
  accuse(p) { const g = this.g, d = this.double; if (!d) return; if (p === d) { d.fold = .01; d.set('idle', { t: 9 }); g.audio.play('whoosh'); this.add('hope', 8); d.real.trust = 1; this.credit(d.real.def.crew, 12); g.ctl.give('flare', 1); g.ui.loot([['flare', 1]]); g.ui.toast(`It folds along the middle and is gone. ${d.real.name} will not forget this.`, 'ward'); this.finish('double'); } else { p.trust = 0; this.add('hope', -8); this.extra = 1; this.endDouble(); g.ui.toast(`That was the real one. The other has already gone, with a wave.`, 'bad'); this.finish('double', true); } }
  say(p, k) { const n = p.name.split(' ')[0]; return p === this.double ? pick([`I am ${n}. I have always been ${n}. There have always been one of me.`, 'I was here yesterday. You were here yesterday. That is two yesterdays.', `How many are you? I mean, how are you. I mean, how many.`]) : pick([`That is not me over there. It has not blinked once.`, `Ask it what it had for breakfast. I had nothing, and I am cross about it.`, `It has my coat. It has the stain on my coat. I only made that stain today.`]); }

  // something delivered
  putParcel(x, z) { const m = new THREE.Group(), a = new THREE.Mesh(box, new THREE.MeshStandardMaterial({ color: 0x9a7b52, roughness: .95 })), b = new THREE.Mesh(tape, new THREE.MeshStandardMaterial({ color: 0xa23324, roughness: .8 })); b.scale.z = .2; b.scale.y = 8.6; a.castShadow = true; m.add(a, b); m.position.set(x, .27, z); m.rotation.y = rnd(-.4, .4); this.g.R.scene.add(m); this.parcel = { x, z, m }; }
  dropParcel() { this.parcel?.m.removeFromParent(); this.parcel = null; }
  openParcel() { const g = this.g, got = [[pick(['oil', 'plank']), 2], [pick(['food', 'water']), 2], [pick(['flare', 'medicine', 'battery']), 1]]; this.dropParcel(); for (const [k, n] of got) g.ctl.give(k, n); g.ui.loot(got); const i = this.t.letter = (this.t.letter ?? 2) + 1, L = LETTERS[i % LETTERS.length]; this.finish('parcel'); g.ui.letter(...L); }

  goal() { // what the guide should point at while a slip is happening
    const g = this.g, p = g.player, s = this.slip; if (!s || s.over) return null; const roof = () => { const b = g.guide.near('roof', g.world.buildings.filter(b => !b.ruin)); return g.guide.door(b); };
    if (this.alarm) { if (s.kind === 'noon' && p.b) { const d = p.b.doors.find(d => d.open); return d ? { title: 'Shut the door', text: 'It is dark outside, and they are in the street.', at: { x: d.x, z: d.z, y: 2, label: 'Shut this' }, urgent: 1 } : { title: 'Wait for the light', text: 'Stay in. It should only last a minute.' }; } return p.b ? { title: 'Wait it out', text: 'The Blank cannot come indoors. Stay until it has passed.' } : { title: 'Get under a roof', text: s.kind === 'blank' ? 'Any roof will do. Do not let the white reach you.' : 'Night has come early. Get inside and shut the door.', at: roof(), urgent: 1 }; }
    if (s.kind === 'parcel' && this.parcel) return { title: 'A parcel for you', text: 'Someone has sent you something. Open it.', at: { x: this.parcel.x, z: this.parcel.z, y: 1, label: 'Parcel' }, hint: 'use' };
    if (s.kind === 'double' && this.double) { const d = this.double, a = s.met ? d : d.real, b = s.met === 2 ? null : a; return { title: `Two of ${d.real.name}`, text: 'Talk to both. The wrong one talks about how many, and how long. Tell it that it is not real.', at: b ? g.guide.person(b, s.met ? 'The other one' : d.real.name.split(' ')[0]) : undefined }; } return null; }
}
