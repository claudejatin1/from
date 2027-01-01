// Spoken lines, using the voices built into the phone or computer. The device can say one
// line at a time, so lines are ranked: a person you are talking to cuts in, a Caller comes
// before street chatter, and anything that has waited too long is dropped.
// If the device has no voice, or never starts, `say` falls back to the wordless murmur.
import { clamp } from './util.js';

const HIGH = /female|woman|zira|hazel|susan|samantha|karen|moira|tessa|fiona|victoria|jenny|aria|sonia|libby|natasha|neerja|heera|catherine|linda|michelle|emma|ava|ana\b|google us english/i;
const LOW = /\bmale|\bman\b|david|mark\b|george|daniel|alex\b|fred|oliver|james|ravi|prabhat|guy\b|ryan|william|christopher|eric|roger|steffan|brian|andrew|rishi|thomas|richard/i;
const hash = s => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

export class Speech {
  constructor(settings) {
    this.s = settings; this.api = window.speechSynthesis; this.voices = []; this.queue = []; this.now = null; this.misses = 0; this.picked = {};
    if (this.api) { const load = () => { const all = this.api.getVoices().filter(v => /^en/i.test(v.lang)), here = all.filter(v => v.localService); this.voices = here.length ? here : all; this.picked = {}; }; load(); this.api.addEventListener?.('voiceschanged', load); this.load = load; }
  }
  get on() { return this.s.speech !== 'murmur' && !!this.api && typeof SpeechSynthesisUtterance === 'function' && this.misses < 3; }
  // phones only allow speech after a touch, so the first tap says something silent
  unlock() { if (!this.on || this.unlocked) return; this.unlocked = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; this.api.speak(u); } catch { this.misses = 3; } }
  // each character keeps one voice; deeper characters prefer deeper voices
  voiceFor(who) {
    if (!this.voices.length) this.load?.(); if (!this.voices.length) return null; if (this.picked[who.id]) return this.picked[who.id]; const high = (who.def.voice || 1) >= 1; const want = this.voices.filter(v => (high ? HIGH : LOW).test(v.name) && !(high ? LOW : HIGH).test(v.name)), plain = this.voices.filter(v => !HIGH.test(v.name) && !LOW.test(v.name)); const L = want.length ? want : plain.length ? plain : this.voices; return this.picked[who.id] = L[hash(who.id) % L.length];
  }
  style(who, o) { const v = who.def.voice || 1; if (o.whisper) return { pitch: .5, rate: .72, gain: .6 }; if (o.borrowed) return { pitch: 1, rate: .84, gain: 1 }; if (who.kind === 'caller') return { pitch: clamp(v * .72, .35, .85), rate: .8, gain: 1 }; return { pitch: clamp(1 + (v - 1) * 1.5, .5, 1.5), rate: clamp(.96 + (who.fear || 0) * .2 - (who.def.face?.age || 0) * .08, .8, 1.2), gain: .9 }; }
  seconds(text, rate = 1) { return .5 + text.length * .066 / rate; }
  // rank 1: chatter, 2: aimed at someone, 3: the player's own conversation
  say(who, text, o = {}) {
    if (!this.on) return false; const st = this.style(who, o), line = { who, text: text.replace(/^[.\s]+|\{n\}/g, '').replace(/\.{3}/g, ', ').trim(), rank: o.rank || 2, st, vol: clamp((o.vol ?? 1) * st.gain * (this.s.speechVol ?? 1) * this.s.vol), due: performance.now() + (o.rank === 1 ? 2500 : 5000), onstart: o.onstart, onend: o.onend, onfail: o.onfail }; if (line.vol < .03 || !line.text) return true;
    if (this.now && line.rank > this.now.rank || line.rank === 3) { this.stop(); } this.queue = this.queue.filter(q => q.rank >= line.rank).slice(-1); this.queue.push(line); this.next(); return true;
  }
  next() {
    if (this.now) return; const t = performance.now(); let L; while ((L = this.queue.shift()) && L.due < t); if (!L) return; this.now = L; const u = L.u = new SpeechSynthesisUtterance(L.text), v = this.voiceFor(L.who); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-US'; u.pitch = L.st.pitch; u.rate = L.st.rate; u.volume = L.vol;
    const done = () => { clearTimeout(L.timer); if (this.now !== L) return; this.now = null; L.onend?.(); this.next(); }; const fail = () => { if (this.now !== L) return; this.misses++; try { this.api.cancel(); } catch { /* nothing to cancel */ } L.onfail?.(); done(); };
    u.onstart = () => { if (this.now !== L) return; this.misses = 0; clearTimeout(L.timer); L.timer = setTimeout(() => { if (this.now === L) { this.api.cancel(); done(); } }, this.seconds(L.text, L.st.rate) * 2000 + 2500); L.onstart?.(this.seconds(L.text, L.st.rate)); }; u.onend = done; u.onerror = e => ['canceled', 'interrupted'].includes(e.error) ? done() : fail(); L.timer = setTimeout(fail, 2500);
    // some phones drop a line spoken in the same moment as a cancel
    setTimeout(() => { if (this.now !== L) return; try { if (this.api.paused) this.api.resume(); this.api.speak(u); } catch { fail(); } }, this.cut && t - this.cut < 120 ? 90 : 0);
  }
  stop() { const L = this.now; this.now = null; this.queue = []; if (L) { clearTimeout(L.timer); L.onend?.(); this.cut = performance.now(); try { this.api.cancel(); } catch { /* already quiet */ } } }
}
