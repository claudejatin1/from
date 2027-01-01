// Getting inside someone's head, when playing as a Caller. Learn a person, lean on them a little,
// then follow three of their own thoughts to the end. After that they are yours, and will open the
// door or the window from the inside when you say so. The others in the room may pull them back.
import { clamp } from './util.js';
import { dist, pick } from './agents.js';

// What goes through a frightened head at night, and the one reply that sounds like its own next thought.
export const THOUGHTS = {
  plead: [['Somebody is cold out there, and I am sitting by a stove.', 'It would only take a minute to warm them.'], ['What if it had been me on that step?', 'You would have wanted one kind person.'], ['They have stopped asking. Why have they stopped asking?', 'Perhaps they have sat down in the snow.'], ['I said no so quickly. I did not even look.', 'You could look now. Just a crack.']],
  authority: [['There is a proper way to do things, even here.', 'And it begins with answering the door.'], ['I have never once been late with a form.', 'This one is due tonight.'], ['If it was important they would have sent someone.', 'They have. I am on your step.'], ['I do not want to be the one who got it wrong.', 'Then do as it says. That is what it is for.']],
  lure: [['That light was not there a moment ago.', 'It is moving. You will miss it.'], ['If I knew what it was I could stop wondering.', 'You could know in four steps.'], ['Nobody else has noticed. Only me.', 'It was only ever meant for you.'], ['There has to be an explanation for it.', 'It is lying on the grass, face up.']],
  whisper: [['The noise is in the wall. No. It is in the room.', 'So the room is not the safe side.'], ['I have not slept. Did I check the back?', 'You did not. You remember that you did not.'], ['I can hear breathing, and it is not mine.', 'Let some air in. Let it out.'], ['How many of us were there at supper?', 'One fewer. Open up and count again.']],
  mimic: [['That was how he used to say my name.', 'Nobody else ever said it like that.'], ['I left the lamp in the window for so long.', 'And it worked. I saw it.'], ['I would know that step on the boards anywhere.', 'Then you know who is standing on them.'], ['It can not be. I know that it can not be.', 'You can be wrong about one thing. Be wrong about this.']],
};
export const BLUNT = ['Open the door.', 'You are all going to be counted.', 'Do not be afraid of me.', 'There is nobody out here.', 'I can see you thinking.'];
const SLIP = ['That was not my thought. Whose was that?', 'Get out. Get out of my head.', 'No. I do not think in that voice.'];
const YIELD = ['Yes. I was just about to say so.', 'It is very quiet in here now. It is nice.', 'I think I have been silly about the door.'];
const mix = a => a.map(v => [Math.random(), v]).sort((p, q) => p[0] - q[0]).map(v => v[1]);

export class Minds {
  constructor(ctl) { this.ctl = ctl; }
  get g() { return this.ctl.g; }
  can(p) { return p.turned ? '' : !p.known ? 'Listen until you know them' : p.sway < .3 ? 'Persuade them a little first' : ''; }
  begin() { const t = this.ctl.talking, p = t?.p; if (!p || this.can(p)) return; t.mind = { n: 0, used: [] }; this.ask(); this.g.audio.play('whoosh'); this.g.sound('whisper', this.ctl.a, {}); this.g.guide.event('mind'); }
  ask() { const t = this.ctl.talking, m = t.mind, L = THOUGHTS[t.p.p.weak], i = pick(L.map((_, k) => k).filter(k => !m.used.includes(k))); m.used.push(i); const other = pick(THOUGHTS[pick(Object.keys(THOUGHTS).filter(k => k !== t.p.p.weak))])[1]; m.thought = L[i][0]; m.right = L[i][1]; m.opts = mix([m.right, other, pick(BLUNT)]); this.g.ui.talk(this.ctl); }
  answer(i) {
    const g = this.g, t = this.ctl.talking, m = t?.mind; if (!m) return; const p = t.p; if (m.opts[i] === m.right) { m.n++; p.sway = clamp(p.sway + .12); g.audio.play('pick'); if (m.n < 3) return this.ask(); t.mind = null; this.turn(p); return g.ui.talk(this.ctl); }
    t.mind = null; p.susp = clamp(p.susp + .3); p.sway *= .6; p.fear = Math.min(1, p.fear + .2); p.say(pick(SLIP)); g.sound('creak', this.ctl.a, { k: 1.2 }); g.ui.toast('The thread slips. They felt you.', 'bad'); g.ui.talk(this.ctl);
  }
  turn(p) { const g = this.g; p.turned = true; p.sway = .85; p.susp = 0; p.fear = .1; p.say(pick(YIELD)); g.audio.play('sting', null, { k: .5 }); g.done('mind'); g.addXp(40, 'A mind of your own'); if (g.people().filter(q => q.b === p.b && q.turned).length >= 3) g.achieve('house'); g.ui.toast(`${p.name.split(' ')[0]} is yours. Tell them what to do.`); }
  // orders for someone who is yours. `o` is the door or window you are standing at.
  orders() {
    const t = this.ctl.talking, { b, o, p } = t, other = this.far(b, o), busy = p.state !== 'shelter' && p.state !== 'idle'; const L = [['here', `Open this ${o.kind}`, o.boards ? 'They will have to pull the boards off first' : 'From the inside, for you']];
    if (other) L.push(['far', `Open the ${other.kind} ${other.kind === 'door' ? 'round the back' : 'on the far side'}`, 'Nobody will be watching it']); if (b.ward.lit) L.push(['lamp', 'Put out the lamp', 'Then anything can be forced']); if (t.occ.length > 1) L.push(['others', 'Talk the others round', 'So that nobody pulls them back']); return L.map(k => [...k, busy]);
  }
  far(b, o) { return [...b.doors, ...b.windows].filter(k => k !== o && !k.open && !k.broken && k.boards < 2).sort((p, q) => (q.kind === 'door') - (p.kind === 'door') || dist(q, o) - dist(p, o))[0]; }
  order(k) {
    const g = this.g, c = this.ctl, t = c.talking; if (!t) return; const { b, o, p } = t; p.home = b; g.guide.event('order'); if (k === 'here' || k === 'far') { const d = k === 'here' ? o : this.far(b, o); p.ordered = true; p.set('open', { c: c.a, d }); g.ui.toast(k === 'here' ? 'Step back and let them come.' : `The ${d.kind} on the other side. Walk round.`); return c.closeTalk(); }
    if (k === 'lamp') { p.set('douse'); g.ui.toast('Somebody inside is walking to the lamp.'); return c.closeTalk(); }
    if (k === 'others') { p.set('coax'); p.say(pick(['Has anybody thought that we might be the ones being rude?', 'I have been listening. I think that they are all right, actually.', 'We could just ask them in. People used to.'])); for (const q of t.occ) if (q !== p) { q.sway = clamp(q.sway + .22 + q.p.trust * .12); q.susp *= .5; } g.ui.talk(c); }
  }
}

// Somebody steady may take hold of a neighbour who has been sent to the door. Once each per night.
export function pulledBack(g, p, c) {
  if (!c?.player || g.easy) return false; const q = g.people().filter(q => q !== p && q.b === p.b && !q.hidden && !q.turned && !q.stood && q.p.brave >= .6 && q.sway < .4 && ['shelter', 'idle'].includes(q.state)).sort((a, b) => b.p.brave - a.p.brave)[0]; if (!q || Math.random() > .55 + q.susp * .4) return false;
  q.stood = true; q.susp = clamp(q.susp + .2); q.look = p; q.say(pick([`Sit down, ${p.name.split(' ')[0]}. Sit down.`, 'Hands off that latch.', 'No. Whatever it told you, no.'])); p.set('shelter'); if (!p.turned) p.sway = .5; g.ui?.toast(`${q.known ? q.name.split(' ')[0] : 'Someone steady'} pulled ${p.known ? p.name.split(' ')[0] : 'them'} back. Work on both, or try again.`, 'bad'); return true;
}
