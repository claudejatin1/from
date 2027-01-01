// Procedural animation: every frame builds a target pose, then the body eases toward it.
import { clamp, lerp, damp, smooth, noise3, TAU } from './util.js';
const S = Math.sin, C = Math.cos, mx = Math.max;
const KEYS = ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'fingL', 'armR', 'foreR', 'handR', 'fingR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'];

export class Animator {
  constructor(body, seed = Math.random() * 100) {
    this.body = body; this.seed = seed; this.t = seed; this.phase = seed; this.pose = {}; for (const k of KEYS) this.pose[k] = [0, 0, 0];
    this.y = 0; this.caller = !!body.def.caller; this.hunch = !!body.def.hunched; this.blinkT = 1; this.snapT = 3; this.snap = null; this.face = [0, 0, 0, 0];
    // inputs, set by whoever drives the body
    this.speed = 0; this.crouch = 0; this.act = ''; this.actT = 0; this.lookYaw = 0; this.lookPitch = 0; this.talk = 0; this.smile = 0; this.fear = 0; this.light = false; this.unmask = 0; this.lean = 0;
  }
  play(act, dur = 1) { this.act = act; this.actT = dur; this.actD = dur; }
  update(dt) {
    const a = this, T = {}; for (const k of KEYS) T[k] = [0, 0, 0]; a.t += dt; const v = a.speed, run = smooth(2.4, 4.4, v), w = clamp(v / 1.1), t = a.t;
    a.phase += dt * (v < .05 ? 0 : lerp(a.caller ? 4.2 : 5.4, a.caller ? 9 : 10.5, run) * clamp(v / 1.4, .6, 1.15)); const p = a.phase, s = S(p), c = C(p);
    const br = S(t * (1.5 + a.fear * 2.2)) * (.012 + a.fear * .014); let y = 0, k = 11;
    T.chest[0] = br; T.spine[0] = .03; T.neck[0] = .05; T.head[0] = -.06;
    // legs
    const st = lerp(a.caller ? .36 : .46, .85, run) * w, leg = (L, sh, ft, q, qc) => { T[L][0] = -q * st - run * .18; T[sh][0] = .06 + mx(0, qc) * lerp(a.caller ? .55 : .85, 1.5, run) * w + run * .15; T[ft][0] = (-.12 * q + .1) * w - T[sh][0] * .12; };
    leg('legL', 'shinL', 'footL', s, c); leg('legR', 'shinR', 'footR', -s, -c);
    T.legL[2] = .03; T.legR[2] = -.03; y -= (Math.abs(s) * .032 + run * .03) * w; T.hips[1] = s * .1 * w; T.hips[2] = c * .035 * w; T.chest[1] = -s * .15 * w; T.spine[2] = -c * .03 * w; T.spine[0] += run * .2;
    // arms
    const sw = a.caller ? .07 : .42; T.armL = [s * sw * w * (1 + run * .9) + .05, 0, .13 + br]; T.armR = [-s * sw * w * (1 + run * .9) + .05, 0, -.13 - br];
    T.foreL[0] = -.2 - run * 1.15 - mx(0, -s) * .25 * w; T.foreR[0] = -.2 - run * 1.15 - mx(0, s) * .25 * w; T.fingL[2] = -.28; T.fingR[2] = .28;
    if (v < .05) { T.hips[2] = S(t * .37) * .025; T.hips[1] = S(t * .23) * .05; T.spine[2] = -T.hips[2]; T.chest[1] += noise3(t * .2, 1, a.seed) * .1; }
    T.head[1] = clamp(a.lookYaw, -1.15, 1.15) * .65; T.neck[1] = clamp(a.lookYaw, -1.15, 1.15) * .35; T.head[0] += clamp(a.lookPitch, -.7, .7);
    if (a.caller) this.callerPose(T, dt, v, run, s, c, w);
    else if (a.fear > .05) { const f = a.fear; T.spine[0] += .16 * f; T.chest[0] += .1 * f; T.head[0] -= .12 * f; if (v < 1) { T.armL = [-.55 * f, 0, lerp(.13, -.12, f)]; T.armR = [-.5 * f, 0, lerp(-.13, .12, f)]; T.foreL[0] = -.2 - 1.5 * f; T.foreR[0] = -.2 - 1.6 * f; } T.head[1] += noise3(t * 1.3, 4, a.seed) * .5 * f; for (const b of ['chest', 'armL', 'armR']) T[b][2] += S(t * 31) * .006 * f; }
    if (a.crouch > .01) { const q = a.crouch; y -= .36 * q; for (const L of ['L', 'R']) { T['leg' + L][0] = lerp(T['leg' + L][0], T['leg' + L][0] * .6 - 1.15, q); T['shin' + L][0] = lerp(T['shin' + L][0], T['shin' + L][0] * .5 + 1.75, q); T['foot' + L][0] = lerp(T['foot' + L][0], -.6, q); } T.spine[0] += .42 * q; T.neck[0] -= .2 * q; T.head[0] -= .2 * q; }
    if (a.light) { T.armR = [-.62 + clamp(a.lookPitch, -.5, .5), .1, .02]; T.foreR[0] = -.95; T.fingR[2] = 1.1; }
    if (a.act) { const q = 1 - a.actT / a.actD; k = this.action(T, a.act, q, t, k) ?? k; if (T.y !== undefined) y = T.y; if (a.actD < 900 && (a.actT -= dt) <= 0) a.act = ''; }
    if (a.talk > 0) { a.talk -= dt; if (!a.act && !a.light && !a.caller) { T.armR[0] -= .3 + S(t * 2.1) * .22; T.foreR[0] -= .75 + S(t * 3.3) * .3; T.handR[0] = S(t * 4) * .2; } T.head[0] += S(t * 5.1) * .035; T.head[2] += S(t * 1.7) * .05; }
    // ease
    const fast = a.snapK > 0 ? 34 : k; for (const b of KEYS) { const P = a.pose[b], Q = T[b]; const kk = (b === 'head' || b === 'neck' || b[0] === 'a' || b === 'spine' || b[0] === 'f') ? fast : 16; for (let i = 0; i < 3; i++) P[i] = damp(P[i], Q[i], kk, dt); a.body.b[b].rotation.set(P[0], P[1], P[2]); }
    a.y = damp(a.y, y, 12, dt); a.body.b.hips.position.y = a.body.b.hipY + a.y;
    this.faceUpdate(dt);
  }
  callerPose(T, dt, v, run, s, c, w) {
    const a = this, t = a.t, u = a.unmask; a.snapK = mx(0, (a.snapK || 0) - dt); a.snapT -= dt;
    // now and then the posture changes at once, as though a frame were missing
    if (a.snapT <= 0) { const o = [null, { head: [0, 0, .62] }, { head: [0, 0, -.5], chest: [0, .3, 0] }, { spine: [-.16, 0, .14], head: [.28, 0, -.3] }, { armL: [.5, 0, .1], foreL: [-1.5, 0, 0] }, { chest: [0, -.45, .08], head: [0, .45, .2] }, { neck: [.45, 0, 0], head: [-.5, 0, 0] }]; a.snap = o[Math.floor(Math.random() * o.length)]; a.snapT = .7 + Math.random() * (a.snap ? 2.6 : 5) * (1 - u * .5); a.snapK = .12; }
    T.chest[0] *= .2; T.spine[0] = -.02; T.head[0] += .03; T.hips[1] *= .5; T.chest[1] = -s * .03 * w; T.fingL[2] = -.12; T.fingR[2] = .12; if (v < .05) { T.hips[1] = T.hips[2] = T.spine[2] = 0; }
    if (a.snap && v < 3) for (const b in a.snap) for (let i = 0; i < 3; i++) T[b][i] += a.snap[b][i];
    if (run > 0) { const q = run; T.spine[0] += .25 * q; T.neck[0] -= .2 * q; T.armL = [lerp(T.armL[0], -1.25 + s * .22, q), 0, lerp(T.armL[2], .28, q)]; T.armR = [lerp(T.armR[0], -1.1 - s * .22, q), 0, lerp(T.armR[2], -.28, q)]; T.foreL[0] = lerp(T.foreL[0], -.35, q); T.foreR[0] = lerp(T.foreR[0], -.35, q); T.fingL[2] = .2; T.fingR[2] = -.2; }
    if (a.hunch) { T.spine[0] += .5; T.chest[0] += .38; T.neck[0] -= .45; T.head[0] -= .45; T.head[2] += .25; T.armL[0] -= .75; T.armR[0] -= .6; T.foreL[0] -= .12; T.hips[2] += s * .12 * w; T.spine[1] += s * .2 * w + .12; T.legL[0] -= .3; T.shinL[0] += .5; T.legR[0] -= .22; T.shinR[0] += .42; T.y0 = -.07; }
  }
  action(T, act, q, t) {
    const a = this, e = smooth(0, .25, q) * (1 - smooth(.75, 1, q));
    switch (act) {
      case 'knock': { const n = S(q * TAU * 3) * .5 + .5; T.armR = [-1.3, 0, .1]; T.foreR[0] = -1.1 - n * .45; T.fingR[2] = 1.5; return 24; }
      case 'reach': case 'use': T.armR = [-1.15 * e, 0, .05]; T.foreR[0] = -.5; T.spine[0] += .15 * e; return 14;
      case 'grab': T.armL = [-1.5, 0, -.15]; T.armR = [-1.5, 0, .15]; T.foreL[0] = T.foreR[0] = -.5 + S(t * 22) * .06; T.spine[0] += .28; T.head[2] += S(t * 9) * .12; return 20;
      case 'held': T.armL = [-1.3 + S(t * 14) * .3, 0, .3]; T.armR = [-1.2 + S(t * 16) * .3, 0, -.3]; T.foreL[0] = T.foreR[0] = -1.2; T.spine[0] = -.3; T.head[0] = -.4; T.legL[0] = -.3 + S(t * 13) * .3; T.y = -.03; return 20;
      case 'sit': T.legL[0] = T.legR[0] = -1.5; T.shinL[0] = T.shinR[0] = 1.45; T.armL = [-.45, 0, .05]; T.armR = [-.45, 0, -.05]; T.foreL[0] = T.foreR[0] = -1.0; T.spine[0] = .08; T.y = -.44; return 8;
      case 'work': T.spine[0] += .38; T.armL = [-.95 + S(t * 5) * .18, 0, 0]; T.armR = [-.95 + S(t * 5 + 2) * .2, 0, 0]; T.foreL[0] = -.8; T.foreR[0] = -.7 + S(t * 7) * .2; T.head[0] += .25; return 9;
      case 'hammer': T.armL = [-1.25, 0, .1]; T.foreL[0] = -.5; T.armR = [-1.6 + S(t * 11) * .45, 0, .1]; T.foreR[0] = -.9 + S(t * 11) * .4; T.fingR[2] = 1.3; return 22;
      case 'cower': T.armL = [-2.1, 0, -.35]; T.armR = [-2.1, 0, .35]; T.foreL[0] = T.foreR[0] = -2.0; T.spine[0] = .75; T.chest[0] = .35; T.head[0] = .4; T.legL[0] = T.legR[0] = -1.9; T.shinL[0] = T.shinR[0] = 2.25; T.footL[0] = T.footR[0] = -.3; T.y = -.56; T.chest[2] = S(t * 26) * .012; return 9;
      case 'beckon': T.armR = [-1.0, 0, -.1]; T.foreR[0] = -1.3; T.handR[0] = .3; T.fingR[2] = .7 + S(t * 5) * .7; T.head[2] += .22; return 9;
      case 'wave': T.armR = [-.4, 0, -1.9]; T.foreR = [-.3, 0, -.5 + S(t * 7) * .35]; return 9;
      case 'press': T.armL = [-1.75, 0, .22]; T.armR = [-1.75, 0, -.22]; T.foreL[0] = T.foreR[0] = -.35; T.spine[0] += .1; T.neck[0] += .15; return 7;
      case 'dead': T.armL = [-.3, 0, 1]; T.armR = [-.2, 0, -.7]; T.legL[0] = -.2; T.shinL[0] = .5; T.head[1] = .7; return 6;
      case 'flinch': T.armL = [-1.9, 0, -.3]; T.armR = [-1.9, 0, .3]; T.foreL[0] = T.foreR[0] = -1.9; T.spine[0] = -.25; T.chest[1] = .5; return 22;
    }
  }
  faceUpdate(dt) {
    const a = this, m = a.body.mesh.morphTargetInfluences, f = a.face; a.blinkT -= dt; if (a.blinkT < -.13) a.blinkT = a.caller ? 9 + Math.random() * 14 : 1.6 + Math.random() * 3.5;
    const talk = a.talk > 0 ? clamp(.35 + S(a.t * 17) * .3 + S(a.t * 11.3) * .3) : 0;
    f[0] = damp(f[0], a.smile, a.caller ? 3 : 7, dt); f[1] = damp(f[1], mx(talk * (a.caller ? .45 : .8), a.unmask, a.fear * .35 * (a.caller ? 0 : 1)), 20, dt); f[2] = damp(f[2], a.fear, 6, dt); f[3] = a.blinkT < 0 || a.act === 'dead' ? 1 : 0;
    for (let i = 0; i < 4; i++) m[i] = f[i];
  }
}
