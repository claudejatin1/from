// The simple way to play a Caller, and the default. One goal, one button, three steps:
// walk to a house, give the right answers until somebody opens the door, walk into people.
// Also holds the one plain job each Caller has. The older, fuller rules are in player.js and minds.js.
import { clamp } from './util.js';
import { dist, pick } from './agents.js';
import { THOUGHTS, BLUNT } from './minds.js';

// job, one skill when you play it, what it does to residents, and what a resident should do about it
export const JOBS = {
  talker: { name: 'Talker', who: ['tally', 'choir', 'ferry'], skill: 'Needs only two right answers to get a door open.', tag: 'Easiest to start with', does: 'Talks your neighbours into opening the door.', beat: 'Keep the lamp lit and the door shut. Hold back anyone who walks to the door.' },
  listener: { name: 'Listener', who: ['pleat'], skill: 'Only has to choose between two answers, and her long arms catch people from further away.', tag: 'Easy', does: 'Hears you from far away, and has very long arms.', beat: 'Crouch and go quietly. Keep well out of her reach.' },
  chaser: { name: 'Chaser', who: ['crease'], skill: 'Does not talk. Smashes any door, even with the lamp lit, and runs the fastest.', tag: 'Most action', does: 'Runs faster than you can.', beat: 'Do not race it. Shut a door behind you, hide, or light a flare.' },
  whisperer: { name: 'Whisperer', who: ['lodge'], skill: 'Calms the whole room. When the door opens, nobody runs from you at first.', tag: 'Sneaky', does: 'Whispers to everyone in the room through a bare window.', beat: 'Draw the curtains.' },
  snuffer: { name: 'Lamp drinker', who: ['snuff'], skill: 'Drinks the lamp instead of talking. Then the door can be smashed.', tag: 'No talking', does: 'Empties your lamp through the wall.', beat: 'Shine your torch on her, and keep oil ready.' },
  faker: { name: 'Faker', who: ['late'], skill: 'A wrong answer never counts against you.', tag: 'Forgiving', does: 'Screams that something is chasing it, so that someone lets it in.', beat: 'Nothing is chasing it. Hold your neighbours back until it gives up.' },
};
export const jobKey = id => Object.keys(JOBS).find(k => JOBS[k].who.includes(id.replace('2', ''))) || 'talker';
export const jobOf = id => JOBS[jobKey(id)];
export const face = (id, cls = '') => `<img class="face ${cls}" src="img/${id.replace('2', '')}.webp" alt="" width="88" height="88">`;

export class Easy {
  constructor(ctl) { this.c = ctl; this.job = jobKey(ctl.a.id); this.hush = new Map(); }
  get g() { return this.c.g; }
  get range() { return this.job === 'listener' ? 26 : 15; }
  get reach() { return this.job === 'listener' ? 2.3 : 1.5; }
  inside(b) { return this.g.people().filter(p => p.b === b && !p.hidden && !p.held); }
  quiet(b) { return (this.hush.get(b) || 0) > this.g.time; }
  opener(b) { return this.g.residents.find(p => p.alive && p.b === b && p.state === 'open' && p.ordered); }
  way(b) { return b.doors.find(d => d.open) || b.windows.find(v => v.broken); } // a way in

  update(dt) { // hearts always show; walking into people takes them; a full sheet ends the night
    if (this.fresh) this.open8(); const g = this.g, c = this.c, a = c.a, h = g.hunt; c.sensing = 1; if (!h) return; if (h.taken >= h.quota) { if (!h.end) { h.end = 1; g.ui.card('That is everyone', `${h.taken} of ${h.quota}. The night is yours.`); g.timer(3, () => this.finish()); } return; }
    if (a.held || a.state === 'grab' || c.talking) return; const p = g.people().filter(p => !p.held && !p.hidden && !p.guard && p.b === a.b && dist(p, a) < this.reach && g.world.sees(a, p)).sort((p, q) => dist(p, a) - dist(q, a))[0]; if (p) { c.busy = null; c.take(p); }
  }
  finish() { const g = this.g; if (!g.running) return; if (g.hour > 12) g.day++; g.hour = 5.9; g.dawn(); }

  actions() { // never more than one thing to press
    const g = this.g, c = this.c, a = c.a, w = g.world, me = a.b; if (g.hunt?.end) return [];
    const h = c.nearest(w.hides.filter(h => h.by && (me ? h.b === me : !h.b)), 2.6, 3.2); if (h) return [{ label: 'Look inside', fn: () => { const p = h.o.by; if (!p) return; p.unhide(); g.audio.play('sting', null, { k: .6 }); c.take(p); } }]; if (me) return [];
    const k = w.buildings.map(b => [b, c.door(b)]).find(k => k[1]); if (!k) return []; const [b, o] = k, occ = this.inside(b), v = b.windows.filter(v => v.broken && dist(v, a) < 3.1).sort((p, q) => dist(p, a) - dist(q, a))[0]; if (b.doors.some(d => d.open)) return []; if (v) return [c.climb(v)]; if (o.broken) return []; if (!occ.length || this.opener(b)) return [];
    if (this.job === 'chaser' || !b.ward.lit) return [{ label: `Smash the ${o.kind}`, fn: () => this.smash(o) }]; if (this.job === 'snuffer') return [{ label: 'Drink the lamp', fn: () => c.start('Drinking the lamp', 2.6, () => { b.ward.lit = false; b.ward.oil = 0; g.sound('lampout', b.ward); g.hearKnock(b, .2); g.ui.toast('The lamp is out. Now smash the door.'); }, 'press', 'whisper') }];
    if (this.quiet(b)) return []; return [{ label: 'Talk to them', fn: () => this.talk(b, o, occ) }];
  }
  smash(o) { const g = this.g, c = this.c; if (c.fcd > g.time) return; c.fcd = g.time + .55; c.a.anim.play('grab', .45); g.shakeK = .4; if (g.strike(o, this.job === 'chaser' ? 50 : 36, c.a)) g.ui.toast(o.kind === 'door' ? 'The door is down. Go in.' : 'The window is broken. Climb through.'); }

  // ---------- three thoughts, one fitting answer each ----------
  talk(b, o, occ) { const g = this.g, p = occ.filter(p => ['shelter', 'idle'].includes(p.state)).sort((p, q) => dist(p, o) - dist(q, o))[0] || occ[0]; p.known = true; this.c.talking = { b, o, p, occ, easy: { n: 0, bad: 0, need: this.job === 'talker' ? 2 : 3, used: [], say: '' } }; g.guide.event('speak'); g.done('find'); this.ask(); }
  ask() { const t = this.c.talking, e = t.easy, L = THOUGHTS[t.p.p.weak]; let F = L.map((_, i) => i).filter(i => !e.used.includes(i)); if (!F.length) { e.used = []; F = L.map((_, i) => i); } const i = pick(F); e.used.push(i); [e.thought, e.right] = L[i]; const cold = BLUNT.map(v => [Math.random(), v]).sort((p, q) => p[0] - q[0]).map(v => v[1]).slice(0, this.job === 'listener' ? 1 : 2); e.opts = cold; e.opts.splice(Math.floor(Math.random() * (cold.length + 1)), 0, e.right); this.g.ui.easyTalk(this.c); }
  answer(i) {
    const g = this.g, c = this.c, t = c.talking, e = t?.easy; if (!e) return; const p = t.p; if (e.opts[i] === e.right) { e.n++; e.say = ''; g.audio.play('pick'); if (e.n < e.need) return this.ask(); return this.open(t); }
    g.sound('creak', c.a, { k: 1.2 }); if (this.job === 'faker') { e.say = 'They did not like that, but they still believe you. Try again.'; return this.ask(); } e.bad++; e.n = Math.max(0, e.n - 1); if (e.bad >= 3) { this.hush.set(t.b, g.time + 25); c.closeTalk(); return g.ui.toast('They have stopped listening. Try another house.', 'bad'); } e.say = 'That scared them. Pick the one that fits their thought.'; this.ask();
  }
  open(t) { const g = this.g, c = this.c, { b, o, p } = t, n = p.name.split(' ')[0]; p.turned = p.ordered = true; p.sway = .9; p.home = b; p.hidden && p.unhide(); g.done('mind'); if (this.job === 'whisperer') b.calm = g.time + 22; c.closeTalk(); p.set('open', { c: c.a, d: o.open || o.broken ? undefined : o }); g.ui.card(`${n} is opening up`, `Wait by the ${o.kind}.`); }

  // ---------- what to do next ----------
  plan() {
    const g = this.g, G = g.guide, a = this.c.a, h = g.hunt, touch = g.input.touch, E = touch ? 'the red button' : 'E'; if (!h) return null; const step = `Caught ${h.taken} of ${h.quota}`; if (h.end) return { title: 'Well done', text: 'That is everyone you needed.' };
    if (G.tut.caller === 0) return { step, title: 'Look and walk', text: touch ? 'Drag on the right to look. Drag on the left to walk.' : 'Move the mouse to look. Hold W, A, S or D to walk.', coach: 1 };
    const all = g.people().filter(p => !p.held && p.z < 300), me = a.b, hid = G.near('ehid', g.world.hides.filter(q => q.by && (me ? q.b === me : !q.b && dist(q, a) < 22))), run = p => dist(p, a) < 12 ? 'run' : '';
    if (me) { const p = G.near('ein', all.filter(p => p.b === me && !p.hidden)); if (p) return { step, title: '3. Walk into them', text: 'Just touch someone to catch them. Press Run if they get away.', at: G.person(p, 'Catch'), hint: run(p), urgent: 1 }; if (hid) return { step, title: 'Someone is hiding', text: `Go to the marker and press ${E}.`, at: { x: hid.x, z: hid.z, y: 1.2, label: 'Hiding' }, hint: 'use' }; }
    const out = G.near('eout', all.filter(p => !p.b && !p.hidden && dist(p, a) < 26)); if (out) return { step, title: 'Someone is outside', text: 'Run into them to catch them.', at: G.person(out, 'Catch'), hint: run(out), urgent: 1 };
    if (this.first && (this.first === me || !this.inside(this.first).length || this.quiet(this.first))) this.first = null; const b = this.first || G.near('ehouse', g.world.buildings.filter(b => b !== me && this.inside(b).length && !this.quiet(b))); if (!b) return { step, title: 'Look around', text: 'Hearts show where people are.', at: hid && { x: hid.x, z: hid.z, y: 1.2, label: 'Hiding' } };
    const q = this.opener(b), way = this.way(b), at = G.door(b), close = this.c.door(b); if (way) return { step, title: '3. Go in', text: way.kind === 'door' ? 'The door is open. Walk in and touch someone.' : `The window is open. Press ${E} to climb in.`, at: { x: way.x + (way.kind === 'door' ? 0 : way.nx * .9), z: way.z + (way.kind === 'door' ? 0 : way.nz * .9), y: 2, label: 'Go in' }, hint: way.kind === 'door' ? '' : 'use', urgent: 1 }; if (q) return { step, title: 'Wait here', text: `${q.name.split(' ')[0]} is coming to let you in.`, at };
    if (!close) return { step, title: '1. Walk to the house', text: 'Follow the red thread. The hearts are people inside.', at }; if (this.job === 'chaser' || !b.ward.lit) return { step, title: '2. Smash your way in', text: `Press ${E} until it breaks.`, at, hint: 'use' }; if (this.job === 'snuffer') return { step, title: '2. Drink the lamp', text: `Stand still and press ${E}.`, at, hint: 'use' };
    return { step, title: '2. Talk to them', text: `Press ${E}, then pick the answers that fit.`, at, hint: 'use' };
  }
  // the night opens at eight with everybody indoors, a short walk from a house with a few people in it
  open8() {
    const g = this.g; this.fresh = false; g.hour = 20; g.nightfall(); for (const p of g.residents) if (p.alive && p.present && !p.player && !p.hidden && !p.held && p.home && p.b !== p.home && !['woods', 'errand'].includes(p.mood) && p.id !== 'jonah') { const s = g.standing(p.home, p); p.x = s.x; p.z = s.z; p.anim.act = ''; p.path = null; p.set('shelter'); } for (const b of g.world.buildings) { b.calm = 0; for (const d of b.doors) d.open = false; } this.place(); g.ui.card(`Night ${g.day}`, `Catch ${g.hunt.quota} people.`);
  }
  place() { const g = this.g, a = this.c.a, L = g.residents.filter(p => p.alive && p.present && p.id !== 'jonah' && !p.player), n = b => L.filter(p => p.home === b || p.b === b).length, T = g.world.zone ? g.world.buildings.filter(b => g.turfOf(b).id === 'town') : g.world.buildings, B = T.filter(b => b.ward.lit && n(b) >= 2 && n(b) <= 9), lit = T.filter(b => b.ward.lit && n(b)), b = pick(B.length ? B : lit.length ? lit : T.filter(n).length ? T.filter(n) : g.world.buildings.filter(n)); if (!b) return; this.first = b; const d = b.doors[0]; for (let r = 24; r > 5; r -= 2) for (const s of [0, .5, -.5, 1, -1]) { const t = Math.atan2(d.nx, d.nz) + s, x = d.x + Math.sin(t) * r, z = d.z + Math.cos(t) * r; if (g.nav.free(x, z) && !g.world.inside(x, z) && g.nav.path(x, z, d.x + d.nx, d.z + d.nz, () => 1)) { a.x = x; a.z = z; a.yaw = g.look.yaw = Math.atan2(d.x - x, d.z - z); g.look.pitch = 0; g.camInit = true; return; } } }
}
export const easyQuota = (diff, day) => clamp({ 4: 3, 6: 4, 8: 5 }[diff.quota] + Math.floor((day - 1) / 2), 2, diff.quota);
