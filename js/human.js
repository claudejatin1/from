// Builds people from nothing: a signed-distance body is turned into a smooth mesh,
// painted on a canvas atlas, and bound to a skeleton with facial morph targets.
import * as THREE from './vendor/three.module.min.js';
import { clamp, lerp, smooth, noise3, hex, css, rng } from './util.js';

// ---------- distance helpers ----------
const len = Math.hypot;
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const smax = (a, b, k) => -smin(-a, -b, k);
function cone(x, y, z, a, b, ra, rb) { // tapered capsule
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2]; const px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  return len(px - bx * t, py - by * t, pz - bz * t) - lerp(ra, rb, t);
}
function ell(x, y, z, cx, cy, cz, rx, ry, rz) {
  x -= cx; y -= cy; z -= cz; const k0 = len(x / rx, y / ry, z / rz); if (k0 < 1e-4) return -Math.min(rx, ry, rz);
  const k1 = len(x / (rx * rx), y / (ry * ry), z / (rz * rz)); return k0 * (k0 - 1) / k1;
}
function keyed(keys, y) { // smooth interpolation through [y, a, b, c] rows
  if (y <= keys[0][0]) return keys[0]; const n = keys.length; if (y >= keys[n - 1][0]) return keys[n - 1];
  let i = 0; while (keys[i + 1][0] < y) i++; const A = keys[i], B = keys[i + 1]; let t = (y - A[0]) / (B[0] - A[0]); t = t * t * (3 - 2 * t) * .5 + t * .5;
  return [y, lerp(A[1], B[1], t), lerp(A[2], B[2], t), lerp(A[3], B[3], t)];
}
function column(x, y, z, keys, pow = 2.3) { // stacked oval cross sections
  const k = keyed(keys, y), w = k[1], d = k[2], m = Math.min(w, d);
  const r = Math.pow(Math.pow(Math.abs(x) / w, pow) + Math.pow(Math.abs(z - k[3]) / d, pow), 1 / pow);
  const side = (r - 1) * m, y0 = keys[0][0], y1 = keys[keys.length - 1][0];
  return smax(side, Math.max(y0 - y, y - y1), .03);
}

// ---------- surface nets ----------
export function surfaceNets(f, lo, hi, h) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1;
  const F = new Float32Array(nx * ny * nz), sx = 1, sy = nx, sz = nx * ny, B = 5, R = h * B * .87;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(lo[0] + (i + B / 2 - .5) * h, lo[1] + (j + B / 2 - .5) * h, lo[2] + (k + B / 2 - .5) * h);
    const skip = Math.abs(c) > R * 1.8;
    for (let c3 = k; c3 < Math.min(k + B, nz); c3++) for (let b = j; b < Math.min(j + B, ny); b++) for (let a = i; a < Math.min(i + B, nx); a++)
      F[a + b * sy + c3 * sz] = skip ? c : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c3 * h);
  }
  const id = new Int32Array(F.length).fill(-1), P = [], I = [];
  const C = [0, sx, sy, sx + sy, sz, sz + sx, sz + sy, sz + sx + sy], O = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const q = i + j * sy + k * sz; let m = 0; for (let c = 0; c < 8; c++) if (F[q + C[c]] < 0) m |= 1 << c; if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of E) { const A = F[q + C[a]], Bv = F[q + C[b]]; if ((A < 0) === (Bv < 0)) continue; const t = A / (A - Bv); x += lerp(O[a][0], O[b][0], t); y += lerp(O[a][1], O[b][1], t); z += lerp(O[a][2], O[b][2], t); n++; }
    id[q] = P.length / 3; P.push(lo[0] + (i + x / n) * h, lo[1] + (j + y / n) * h, lo[2] + (k + z / n) * h);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const q = i + j * sy + k * sz, s = F[q] < 0;
    if (s !== (F[q + sx] < 0)) quad(id[q - sy - sz], id[q - sz], id[q], id[q - sy], !s);
    if (s !== (F[q + sy] < 0)) quad(id[q - sx - sz], id[q - sx], id[q], id[q - sz], !s);
    if (s !== (F[q + sz] < 0)) quad(id[q - sx - sy], id[q - sy], id[q], id[q - sx], !s);
  }
  // pull vertices onto the true surface and read smooth normals from the field
  const N = new Float32Array(P.length), A = new Float32Array(P.length / 3), e = h * .6;
  for (let v = 0; v < P.length; v += 3) {
    let x = P[v], y = P[v + 1], z = P[v + 2], gx, gy, gz;
    for (let it = 0; it < 2; it++) {
      const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e);
      gx = a - b - c + d; gy = -a - b + c + d; gz = -a + b - c + d; const l = len(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
      if (!it) { const s = clamp(f(x, y, z), -h, h) * .8; x -= gx * s; y -= gy * s; z -= gz * s; }
    }
    P[v] = x; P[v + 1] = y; P[v + 2] = z; N[v] = gx; N[v + 1] = gy; N[v + 2] = gz;
    A[v / 3] = clamp(.5 + f(x + gx * h * 2.5, y + gy * h * 2.5, z + gz * h * 2.5) / (h * 2.5) * .5, .35, 1);
  }
  return { P: new Float32Array(P), N, I, A };
}

// ---------- atlas layout (fractions, y down) ----------
const CELL = { bf: [0, 0, .5, .55], bb: [.5, 0, .5, .55], hf: [0, .56, .33, .44], hb: [.335, .56, .33, .44], iris: [.68, .565, .14, .14], teeth: [.835, .565, .155, .14], hair: [.68, .72, .15, .27], skin: [.84, .72, .15, .13], white: [.84, .865, .15, .125] };
const BODY = { x0: -.74, y1: 1.58, w: 1.48, h: 1.628 }, HEAD = { x0: -.131, y1: .155, w: .262, h: .349 };
const cellUV = (c, u, v) => [c[0] + clamp(u, .01, .99) * c[2], 1 - (c[1] + clamp(v, .01, .99) * c[3])];
const planar = (c, R, x, y) => cellUV(c, (x - R.x0) / R.w, (R.y1 - y) / R.h);

// ---------- skeleton ----------
export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'fingL', 'armR', 'foreR', 'handR', 'fingR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'];
const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 0, 16, 17];
const B = Object.fromEntries(BONES.map((n, i) => [n, i]));
const ARM_A = .7; // arms are modelled held away from the body, in radians

function joints(d) {
  const sh = .168 * d.shoulder, al = d.armLen, s = Math.sin(ARM_A), c = Math.cos(ARM_A), nk = d.neckLen;
  const S = [sh, 1.395, -.012], L = [S[0] + .275 * al * s, S[1] - .275 * al * c, -.016], W = [L[0] + .255 * al * s, L[1] - .255 * al * c, -.006];
  const G = [W[0] + .088 * s, W[1] - .088 * c, W[2]];
  const H = [.09 * d.hip, .9, 0], K = [.095 * d.hip, .49, .012], A = [.1 * d.hip, .085, -.022];
  const m = p => [-p[0], p[1], p[2]];
  return [[0, .95, 0], [0, 1.08, -.005], [0, 1.25, -.01], [0, 1.45, -.02], [0, 1.45 + .1 * nk, -.008], S, L, W, G, m(S), m(L), m(W), m(G), H, K, A, m(H), m(K), m(A)];
}

// ---------- body shape ----------
function bodyField(d, J) {
  const g = d.gut, b = d.bust, hp = d.hip, sh = d.shoulder, lb = d.limb, loose = d.top.loose ?? .01;
  const torso = [
    [.84, .125 * hp + loose, .1 + loose + g * .2, .0], [.93, .158 * hp + loose, .115 + loose + g * .5, .002 + g * .3],
    [1.06, .134 * lerp(1, hp, .3) + loose + g * .6, .1 + loose + g, .006 + g * .6], [1.2, .15 * sh + loose + g * .25, .112 + loose + g * .5, .0 + g * .3],
    [1.31, .163 * sh + loose, .116 + loose, -.006], [1.385, .158 * sh + loose * .5, .09 + loose * .6, -.014], [1.43, .118 * sh, .07, -.02], [1.45, .078, .064, -.021], [1.485, .063, .06, -.022]];
  const [S, L, W] = [J[5], J[6], J[7]], [H, K, A] = [J[13], J[14], J[15]];
  const hem = d.top.hem ?? .86, skirt = d.top.flare ?? 0, coat = hem < .84, tr = d.legs.loose ?? .012, wr = d.top.cuff ?? .036;
  const cs = coat ? [[hem, .15 * hp + skirt, .125 + skirt * .8, .0], [lerp(hem, .95, .5), .155 * hp + skirt * .55, .122 + skirt * .45, .0], [.95, .16 * hp + loose, .118 + loose, .002], [1.12, .1, .07, .004]] : null;
  const toe = [A[0] + .018, .035, .105], heel = [A[0], .045, -.045], W2 = [lerp(L[0], W[0], .97), lerp(L[1], W[1], .97), lerp(L[2], W[2], .97)];
  return (x, y, z) => {
    const ax = Math.abs(x); let t = 9, l = 9;
    if (y > .78) t = column(x, y, z, torso);
    if (b && y > 1.1 && y < 1.42) t = smin(t, len(ax - .068, (y - 1.262) * 1.05, z - .07 - b * .25) - .05 - b * .35, .05);
    if (ax > .09 && y > .7) { let a = smin(cone(ax, y, z, S, L, .05 * lb + loose * .7, .043 * lb + loose), cone(ax, y, z, L, W2, .043 * lb + loose, wr), .02); a = smin(a, len(ax - S[0] + .008, y - S[1] - .002, z - S[2]) - .05 * lb - loose * .5, .03); t = smin(t, a, .045); }
    if (y < 1.0) {
      l = smin(cone(ax, y, z, H, K, .088 * lb + tr, .058 * lb + tr), cone(ax, y, z, K, [A[0], .1, A[2]], .056 * lb + tr, .043 * lb + tr * 1.1), .03);
      l = smin(l, ell(ax, y, z, K[0], .36, -.018, .05 * lb + tr * .6, .12, .056 * lb + tr * .6), .03);
      t = coat ? Math.min(smin(t, l, .03), 9) : smin(t, l, .04);
      if (coat) { const an = Math.atan2(z, x), k = smooth(.95, hem, y); t = smin(t, column(x, y, z, cs, 2.1) + Math.sin(an * 7 + Math.sin(an * 3) * 1.4) * .011 * k - .002, .025); }
      if (y < .16) { let s = smin(cone(ax, y, z, heel, toe, .04, .037), len((ax - toe[0] + .004) * .95, (y - .03) * 1.15, z - .1) - .044, .03); s = smax(s, .004 - y, .012); t = Math.min(t, s); }
    }
    // cloth: long soft folds gathered at the waist, elbows and knees
    const f = noise3(x * 9 + 3, y * 20, z * 9) * .5 + noise3(x * 22, y * 34 + x * 20, z * 22) * .3;
    const near = Math.exp(-Math.pow((y - 1.04) * 9, 2)) + Math.exp(-Math.pow((y - .48) * 9, 2)) + Math.exp(-Math.pow((y - .14) * 12, 2)) + (ax > .2 && y > .8 ? .9 : 0) + .35;
    if (y > .11 && y < 1.43) t += f * .0065 * near * (d.top.folds ?? 1);
    if (y > 1.38) { const r = len(x, (z + .018) * 1.05); const ring = len(r - .064, y - 1.462 - z * .18) - .0135; t = smin(t, ring, .012); } // collar
    return t;
  };
}

// ---------- head shape: origin at ear height, metres ----------
function headField(d) {
  const f = d.face, jw = f.jaw, nl = f.nose, nw = f.noseW, ck = f.cheek, br = f.brow, nk = d.neckLen, age = f.age, L = f.long;
  return (x, y, z) => {
    const ax = Math.abs(x), yy = y > 0 ? y : y / L;
    let h = ell(ax, y, z, 0, .036, -.014, .0765, .094, .097);
    h = smin(h, ell(ax, yy, z, 0, -.03, .02, .059 * jw, .078, .066), .04);
    h = smin(h, cone(ax, yy, z, [.05 * jw, -.052, .006], [.012, -.096, .062], .019, .0185), .03);
    h = smin(h, len(ax * .8, yy + .098, z - .067) - .0165, .022);                     // chin
    h = smin(h, ell(ax, yy, z, .044, -.012, .056, .022, .017, .021) - ck * .004, .042); // cheekbones
    h = smin(h, cone(ax, y, z, [0, .032, .083], [.04, .031, .07], .0095 + br * .004, .009 + br * .002), .018); // brow
    h = smax(h, -(len((ax - .0315) * .85, y - .011, z - .104) - .0235), .02);           // eye sockets
    if (age > .4) h = smax(h, -(len(ax - .043, yy + .046, z - .083) - .017), .03);      // hollow cheeks
    h = smin(h, cone(ax, y, z, [0, .024, .081], [0, -.022, .1 + nl], .0068, .0092 * nw), .013); // nose bridge
    h = smin(h, len(ax, y + .0245, z - .101 - nl) - .0112 * nw, .008);
    h = smin(h, ell(ax, y, z, .0115 * nw, -.0285, .0945 + nl * .6, .0078, .0068, .0095), .006);
    h = smax(h, -(len((ax - .0068 * nw) * 1.1, (y + .0355), (z - .0985 - nl * .8) * .8) - .0042), .004); // nostrils
    h = smin(h, ell(ax, yy, z, 0, -.057, .079, .029, .019, .0135), .03);               // mouth mound
    if (ax > .055) { let e = ell(ax, y, z, .079, -.002, -.008, .0085, .031, .019); e = smax(e, -ell(ax, y, z, .0875, .002, -.003, .007, .02, .0105), .006); h = smin(h, e, .006); }
    if (y < .02) { const apple = d.caller ? .004 : .012; const ny = -.06 - .13 * nk; let n = cone(ax, y, z, [0, -.03, -.022], [0, ny, -.03], .05 * d.neck, .056 * d.neck); n = smin(n, cone(ax, y, z, [.043, -.05, -.02], [.012, ny, .016], .011, .009), .02); n = smin(n, len(ax, y + .112 * (nk * .5 + .5), z - .022) - apple, .018); h = smin(h, n, .022); }
    if (age > .5) h += noise3(x * 90, y * 60, z * 60) * .0006 * age;
    return h;
  };
}
// hair is a shell around the skull, cut back from the face
function hairField(d, head) {
  const s = d.hair.style, t = d.hair.thick ?? .012;
  const front = s === 'receding' ? .104 : .083;
  return (x, y, z) => {
    const ax = Math.abs(x), an = Math.atan2(x, z + .01), strand = Math.sin(an * 42 + noise3(x * 30, y * 14, z * 30) * 5) * .0016 + noise3(x * 45, y * 18, z * 45) * .003;
    const part = (x - .022) * .5;
    const line = front + part * part * 6 - .012 * smooth(.035, .07, ax) * (s === 'receding' ? -.6 : 1) - (z < .035 ? (.035 - z) * 2.1 : 0);
    const tk = -.002 + (t + .004) * smooth(0, .034, y - line) - .005 * Math.exp(-Math.pow((x - .024) * 130, 2)) * (y > .06 && z > -.06 ? 1 : 0);
    let h = ell(ax, y, z, 0, .037, -.015, .077 + tk, .0945 + tk, .0975 + tk) + strand * smooth(0, .03, y - line);
    h = smax(h, (line - y) * .75 * (z > -.02 ? 1 : .8), .008);
    if (s === 'receding') h = smax(h, -(len(ax * .75, y - .14, z - .045) - .06), .012);
    const low = s === 'long' ? -.2 : s === 'bob' ? -.085 : s === 'bun' ? -.035 : -.055;
    const back = len(ax / (1 + (s === 'bob' ? .1 : 0)), (z + .016) * .9) - .081 - t * .9 + strand; // hair falling behind the ears
    let b = smax(back, Math.max(y - .05, low - y + noise3(x * 60, 0, z * 60) * .02), .012); b = smax(b, z - (s === 'long' || s === 'bob' ? .032 : -.03) - (y > 0 ? y * .2 : 0), .008);
    b = smax(b, -(head(x, y, z) + .004), .003); h = smin(h, b, .012);
    if (d.hair.hat) h = smax(h, y - .118, .01);
    if (s === 'bun') h = smin(h, len(x, y - .07, z + .125) - .034 + strand * 1.5, .01);
    if (s === 'wild') h += noise3(x * 28, y * 28, z * 28) * .012;
    return h;
  };
}
const beardField = (d, head) => (x, y, z) => { const g = head(x, y, z) - .009 + Math.abs(noise3(x * 70, y * 40, z * 70)) * .006; const k = -.046 + Math.abs(x) * .55; return smax(smax(g, y - k, .008), smax(-(ell(x, y, z, 0, -.055, .1, .027, .0125, .03)), smax(-z - .005, -.135 - y, .01), .004), .004); };
function handField(d, side) { // hangs along -y, palm faces the thigh, thumb forward
  const L = d.fingers, n = [[.027, .07], [.0095, .079], [-.0085, .073], [-.025, .057]], s = -side;
  return (x, y, z) => {
    x *= s; let h = ell(x, y, z, .002, -.046, .001, .0155, .05, .039);
    h = smin(h, cone(x, y, z, [0, .03, 0], [0, -.02, 0], .026, .025), .02);
    for (const [fz, fl] of n) { const l = fl * L, k = .0088 * d.limb; h = smin(h, smin(cone(x, y, z, [.001, -.082, fz], [.004, -.082 - l * .5, fz * 1.06], k, k * .9), cone(x, y, z, [.004, -.082 - l * .5, fz * 1.06], [.012, -.082 - l, fz * 1.05], k * .9, k * (L > 1.2 ? .35 : .72)), .004), .007); }
    const m = [.01, -.058, .05], tip = [.016, -.058 - .03 * L, .057];
    return smin(h, smin(cone(x, y, z, [.004, -.022, .024], m, .0125, .0102), cone(x, y, z, m, tip, .0102, L > 1.2 ? .004 : .0078), .004), .012);
  };
}

// ---------- painting ----------
export function paintAtlas(d, S) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'), R = rng(d.seed || 5);
  c.fillStyle = '#fff'; c.fillRect(0, 0, S, S);
  const into = (cell, reg, fn) => { c.save(); c.beginPath(); c.rect(cell[0] * S, cell[1] * S, cell[2] * S, cell[3] * S); c.clip(); c.translate(cell[0] * S, cell[1] * S); if (reg) { const kx = cell[2] * S / reg.w, ky = cell[3] * S / reg.h; c.scale(kx, -ky); c.translate(-reg.x0, -reg.y1); } else c.scale(cell[2] * S, cell[3] * S); fn(); c.restore(); };
  const fill = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const poly = (col, pts) => { c.fillStyle = col; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); };
  const line = (col, w, pts) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); };
  const blob = (col, x, y, rx, ry, a = 1) => { c.save(); c.translate(x, y); c.scale(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, css(col, 1, a)); g.addColorStop(1, css(col, 1, 0)); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); };
  const T = d.top, G = d.legs, tc = T.color, gc = G.color, hem = T.hem ?? .86, both = front => {
    fill(css(tc), -1, hem, 2, 2); fill(css(gc), -1, 0, 2, hem); fill(css(d.shoes), -1, -.1, 2, .195);
    if (hem < .84 && front) poly(css(gc, .6), [[-.02, hem], [.02, hem], [.004, .86], [-.004, .86]]);
    if (T.stripe) for (let y = hem; y < 1.5; y += T.stripe[1]) fill(css(T.stripe[0]), -1, y, 2, T.stripe[1] * .45);
    if (T.check) { for (let y = hem; y < 1.5; y += .05) fill(css(T.check, 1, .5), -1, y, 2, .018); for (let x = -.8; x < .8; x += .05) fill(css(T.check, 1, .5), x, hem, .018, .8); }
    fill(css(tc, .5), -1, hem, 2, .006); fill(css(tc, .72), -1, hem + .018, 2, .003);
    for (const s of [-1, 1]) { line(css(tc, .6), .004, [[s * .15, 1.47], [s * .165, 1.36], [s * .152, 1.27]]); if (hem > .7) line(css(gc, .7), .003, [[s * .13, hem], [s * .12, .1]]); }
    if (!G.skirt) line(css(gc, .5), .006, [[0, hem], [0, .8]]);
    if (d.belt) { fill(css(d.belt), -1, d.beltY ?? .985, 2, .034); if (front) { fill('#a8996a', -.02, (d.beltY ?? .985) - .002, .04, .038); fill(css(d.belt), -.011, (d.beltY ?? .985) + .007, .022, .02); } }
  };
  into(CELL.bf, BODY, () => {
    both(true); const u = d.under;
    if (T.open) { // lapels, shirt and tie
      const b = T.open; poly(css(u.color), [[-.062, 1.5], [.062, 1.5], [0.006, b], [-.006, b]]);
      if (u.tie) poly(css(u.tie), [[-.016, 1.46], [.016, 1.46], [.009, 1.42], [.024, b + .06], [0, b + .02], [-.024, b + .06], [-.009, 1.42]]); else for (let y = b + .04; y < 1.44; y += .07) blob([.2, .2, .2], 0, y, .006, .006);
      for (const s of [-1, 1]) { poly(css(tc, .8), [[s * .06, 1.5], [s * .1, 1.4], [s * .085, 1.365], [s * .105, 1.35], [s * .004, b - .01]]); line(css(tc, .5), .003, [[s * .06, 1.5], [s * .1, 1.4], [s * .085, 1.365], [s * .105, 1.35], [s * .004, b - .01]]); }
      line(css(tc, .42), .004, [[.006, b], [.008, hem]]); for (let y = b - .03; y > Math.max(hem, .88); y -= .1) { blob([.05, .05, .05], .026, y, .011, .011); blob(hex(0x8d8570), .025, y + .001, .006, .006); }
    } else if (T.buttons) { line(css(tc, .55), .004, [[.014, 1.47], [.014, hem]]); for (let y = 1.42; y > hem; y -= .078) blob([.9, .87, .8], 0, y, .007, .007); }
    else if (T.zip) { line(css(tc, .35), .012, [[0, 1.48], [0, hem]]); line('#9a978e', .004, [[0, 1.48], [0, hem]]); }
    if (T.pockets) for (const s of [-1, 1]) { line(css(tc, .5), .004, [[s * .06, 1.0], [s * .135, .985]]); poly(css(tc, .88), [[s * .05, 1.34], [s * .115, 1.34], [s * .115, 1.265], [s * .05, 1.265]]); line(css(tc, .55), .003, [[s * .05, 1.325], [s * .115, 1.325], [s * .115, 1.265], [s * .05, 1.265], [s * .05, 1.34]]); }
    if (d.apron) { poly(css(d.apron), [[-.085, 1.36], [.085, 1.36], [.15, 1.06], [.17, .55], [-.17, .55], [-.15, 1.06]]); for (const s of [-1, 1]) line(css(d.apron), .014, [[s * .08, 1.35], [s * .055, 1.49]]); line(css(d.apron, .7), .004, [[-.15, 1.04], [.15, 1.04]]); fill(css(d.apron, .85), -.07, .84, .14, .1); blob([.35, .16, .1], .06, .78, .05, .04, .35); }
    if (d.tag) { c.save(); c.translate(.085, 1.27); c.rotate(.08); fill('#cfc3a0', -.03, -.021, .06, .042); fill('#8f2f22', -.03, .01, .06, .005); line('#4b4436', .0016, [[-.022, .0], [.022, .0]]); line('#4b4436', .0016, [[-.022, -.01], [.022, -.01]]); blob([.1, .1, .1], 0, .017, .004, .004); c.restore(); }
  });
  into(CELL.bb, BODY, () => { both(false); line(css(tc, .6), .003, [[0, 1.46], [0, hem]]); if (T.open) line(css(tc, .5), .006, [[0, .98], [0, hem]]); if (d.apron) { fill(css(d.apron), -1, 1.03, 2, .02); poly(css(d.apron), [[0, 1.05], [.06, .8], [.03, .8], [0, 1.02], [-.04, .78], [-.06, .8]]); } });
  // grime, worn hems
  for (const cell of [CELL.bf, CELL.bb]) into(cell, BODY, () => { const n = 60 * (1 + (d.grime ?? .5) * 2); for (let i = 0; i < n; i++) blob([.07, .055, .04], R.range(-.3, .3), R() < .6 ? R.range(.02, .5) : R.range(.5, 1.4), R.range(.01, .07), R.range(.01, .09), .16 * (d.grime ?? .5)); });

  const sk = hex(d.skin), dark = sk.map((v, i) => v * [.62, .5, .46][i]), red = [sk[0] * .95, sk[1] * .66, sk[2] * .6], F = d.face, pale = d.caller;
  const mottle = (n, rx, ry, x0, x1, y0, y1) => { for (let i = 0; i < n; i++) blob(R() < .5 ? red : R() < .5 ? dark : sk.map(v => Math.min(1, v * 1.1)), R.range(x0, x1), R.range(y0, y1), rx * R.range(.4, 1.3), ry * R.range(.4, 1.3), pale ? .07 : .1); };
  into(CELL.hf, HEAD, () => {
    fill(css(sk), -1, -1, 2, 2); mottle(260, .016, .016, -.13, .13, -.2, .15);
    if (!pale) { for (const s of [-1, 1]) blob(red, s * .046, -.022, .03, .024, .42); blob(red, 0, -.026, .016, .014, .4); blob(red, 0, -.1, .02, .012, .2); }
    for (const s of [-1, 1]) {
      blob(dark, s * .032, .01, .024, .018, pale ? .75 : .42); blob(pale ? [.25, .18, .22] : dark, s * .032, -.0065, .017, .008, .5 + F.tired * .4);
      line(css(dark, .8, .5), .0011, [[s * .015, .0185], [s * .024, .0245], [s * .036, .0248], [s * .048, .0175]]); // lid crease
      line(css(dark, .9, .22 + F.age * .5), .0016, [[s * .017, -.028], [s * .026, -.038], [s * .0325, -.05]]);
      if (F.age > .3) { for (let i = 0; i < 3; i++) line(css(dark, .8, F.age * .5), .0009, [[s * .053, .012 - i * .006], [s * .066, .018 - i * .011]]); line(css(dark, .8, F.age * .5), .0012, [[s * .02, -.0035], [s * .032, -.008], [s * .045, -.003]]); line(css(dark, .8, F.age * .4), .0015, [[s * .034, -.062], [s * .034, -.082]]); }
      // brows, hair by hair
      const bw = F.browW ?? 1, bc = hex(d.hair.brow ?? d.hair.color); blob(bc, s * .034, .0345, .02, .005 * bw, .5);
      for (let i = 0; i < 90; i++) { const t = R(), x = .013 + t * .042, y = .0305 + Math.sin(t * 2.4) * .0075 - t * .002 + (F.browTilt ?? 0) * .1 * (t - .5) + R.range(-.0022, .0022) * bw * (1 - t * .5); line(css(bc, R.range(.6, 1.15), .8), .0007, [[s * x, y], [s * (x + .0045), y + .002 - t * .004]]); }
    }
    if (F.age > .25) for (let i = 0; i < 4; i++) line(css(dark, .85, F.age * .38), .001, [[-.04, .055 + i * .011], [-.015, .058 + i * .011], [.015, .056 + i * .011], [.04, .054 + i * .011]]);
    for (const s of [-1, 1]) blob([.1, .04, .03], s * .0068, -.0335, .0042, .0034, .9);
    line(css(dark, .9, .3), .002, [[-.014, -.071], [0, -.073], [.014, -.071]]); // shadow under the lip
    if (F.stubble) { const bc = hex(d.hair.color); for (let i = 0; i < 1500; i++) { const x = R.range(-.07, .07), y = R.range(-.125, -.038); if (y > -.045 - .0 + Math.abs(x) * .55 || (Math.abs(x) < .024 && y > -.066 && y < -.047)) continue; line(css(bc, .9, .35 * F.stubble), .0008, [[x, y], [x + R.range(-.001, .001), y - .0016]]); } blob(bc, 0, -.095, .05, .035, .16 * F.stubble); blob(bc, 0, -.043, .026, .006, .18 * F.stubble); }
    if (F.freckles) for (let i = 0; i < 130; i++) blob([.5, .27, .15], R.range(-.055, .055), R.range(-.035, .012), .0013, .0013, .5);
    if (F.scar) line(css([.75, .5, .45]), .0016, [[.03, .048], [.036, .03], [.045, -.01], [.05, -.022]]);
    if (pale) { // skin that has been folded, like a map kept too long in a pocket
      const fold = (pts, k = 1) => { line(css([.2, .17, .19], 1, .62 * k), .0013, pts); line(css([1, .98, .92], 1, .5 * k), .0009, pts.map(p => [p[0] + .0011, p[1] + .0011])); };
      const vx = [-.058, -.0205, .0205, .058], hy = [.078, .044, -.019, -.078, -.128]; const jit = () => R.range(-.0007, .0007);
      for (const x of vx) fold([[x + jit(), .15], [x + jit(), .05], [x + jit(), .0], [x + jit(), -.06], [x + jit(), -.2]]);
      for (const y of hy) fold([[-.13, y + jit()], [-.05, y + jit()], [0, y + jit()], [.05, y + jit()], [.13, y + jit()]]);
      for (const x of vx) for (const y of hy) { blob([.12, .09, .11], x, y, .0048, .0048, .6); for (let i = 0; i < 3; i++) { const a = R() * 6.28, l = R.range(.004, .011); fold([[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]], .5); } }
      for (let i = 0; i < 9; i++) { let x = R.range(-.06, .06), y = R.range(-.12, .1); const p = [[x, y]]; for (let j = 0; j < 7; j++) p.push([x += R.range(-.008, .008), y += R.range(-.009, .006)]); line(css([.33, .3, .42], 1, .28), .0008, p); } // contour veins
    }
  });
  into(CELL.hb, HEAD, () => { fill(css(sk), -1, -1, 2, 2); mottle(160, .018, .018, -.13, .13, -.2, .15); blob(hex(d.hair.color), 0, .0, .1, .05, .35); });
  into(CELL.skin, null, () => { fill(css(sk), 0, 0, 1, 1); for (let i = 0; i < 60; i++) blob(R() < .6 ? red : dark, R(), R(), .12, .12, .12); });
  into(CELL.iris, null, () => {
    const g = c.createRadialGradient(.5, .5, .1, .5, .5, .5); g.addColorStop(0, '#e9e3da'); g.addColorStop(.7, pale ? '#cfc8ba' : '#ded5ca'); g.addColorStop(1, '#a8746a'); c.fillStyle = g; c.fillRect(0, 0, 1, 1);
    for (let i = 0; i < 26; i++) { const a = R() * 6.28; line('rgba(150,40,35,.35)', .006, [[.5 + Math.cos(a) * .5, .5 + Math.sin(a) * .5], [.5 + Math.cos(a + .1) * .36, .5 + Math.sin(a + .1) * .36]]); }
    const ir = pale ? .185 : .225, e = hex(d.eyes); blob(e.map(v => v * .3), .5, .5, ir * 1.2, ir * 1.2, 1); c.fillStyle = css(e); c.beginPath(); c.arc(.5, .5, ir, 0, 7); c.fill();
    for (let i = 0; i < 90; i++) { const a = R() * 6.28, r0 = .07, r1 = ir * R.range(.7, 1); line(css(e, R.range(.5, 1.7), .7), .006, [[.5 + Math.cos(a) * r0, .5 + Math.sin(a) * r0], [.5 + Math.cos(a) * r1, .5 + Math.sin(a) * r1]]); }
    c.strokeStyle = css(e, .25); c.lineWidth = .025; c.beginPath(); c.arc(.5, .5, ir, 0, 7); c.stroke(); c.fillStyle = '#050304'; c.beginPath(); c.arc(.5, .5, pale ? .035 : .082, 0, 7); c.fill();
    if (!pale) { c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.arc(.44, .42, .032, 0, 7); c.fill(); }
  });
  into(CELL.teeth, null, () => { // upper row in the top half, lower row in the bottom half
    fill('#1a0606', 0, 0, 1, 1); const n = pale ? 20 : 12, tc = pale ? [.86, .82, .7] : [.84, .8, .7];
    for (const [y0, y1, k] of [[.0, .46, 1], [.58, 1, .8]]) { fill('#5d2226', 0, y0 ? y1 - .1 : 0, 1, .1); for (let i = 0; i < n; i++) { const w = 1 / n, e = 1 - Math.pow(Math.abs(i + .5 - n / 2) / (n / 2), 2) * .35; c.fillStyle = css(tc, k * e * R.range(.88, 1)); c.beginPath(); const x = i * w + w * .05, t = y0 ? y0 + R() * .03 : .07, b = y0 ? .93 : y1 - R() * .04 - (1 - e) * .15; c.roundRect(x, t, w * .9, b - t, .018); c.fill(); } }
  });
  into(CELL.hair, null, () => { const h = d.hair.color; fill(css(h, .75), 0, 0, 1, 1); for (let i = 0; i < 420; i++) { const x = R(); line(css(d.hair.grey && R() < d.hair.grey ? 0xb9b4aa : h, R.range(.45, 1.7), .7), R.range(.002, .009), [[x, 0], [x + R.range(-.03, .03), .5], [x + R.range(-.05, .05), 1]]); } });
  return cv;
}

// ---------- assembly ----------
const DEF = { seed: 1, h: 1.75, shoulder: 1, hip: 1, gut: 0, bust: 0, limb: 1, armLen: 1, neckLen: 1, neck: 1, fingers: 1, skin: 0xc99a7c, eyes: 0x5a4632, shoes: 0x1d1713, under: { color: 0xcfc8b8 } };
const FDEF = { jaw: 1, nose: 0, noseW: 1, cheek: 0, brow: 0, age: .1, long: 1, tired: .3 };
export const MORPHS = ['smile', 'open', 'brow', 'blink'];

export function buildHuman(def, q = 1, atlas = 1024, hq = q) { // q coarsens the body, hq the head
  const d = { ...DEF, ...def, face: { ...FDEF, ...def.face } }, J = joints(d);
  const V = { p: [], n: [], uv: [], c: [], si: [], sw: [], s: [], m: [[], [], [], []] }, I = [];
  const add = (p, n, uv, col, bones, surf, morph) => { V.p.push(...p); V.n.push(...n); V.uv.push(...uv); V.c.push(...col); const w = bones.concat([[0, 0], [0, 0], [0, 0], [0, 0]]).slice(0, 4), t = w.reduce((a, b) => a + b[1], 0) || 1; for (const b of w) { V.si.push(b[0]); V.sw.push(b[1] / t); } V.s.push(...surf); for (let i = 0; i < 4; i++) V.m[i].push(...(morph ? morph[i] : [0, 0, 0])); return V.p.length / 3 - 1; };
  const headAt = J[4].map((v, i) => v + [0, .075, .012][i]);

  // body
  const bf = bodyField(d, J), ext = .168 * d.shoulder + .53 * d.armLen * Math.sin(ARM_A) + .09;
  const body = surfaceNets(bf, [-ext, -.03, -.3 - (d.top.flare || 0)], [ext, 1.53, .32 + (d.top.flare || 0) + d.gut], .0155 * q);
  const seg = [[0, 1], [1, 2], [2, 3], [3, 4], null, [5, 6], [6, 7], null, null, [9, 10], [10, 11], null, null, [13, 14], [14, 15], [15, 15], [16, 17], [17, 18], [18, 18]];
  const hemY = d.top.hem ?? .86;
  const weigh = (x, y, z) => {
    if (hemY < .84 && y < .97 && Math.abs(x) < .3) { const inLeg = y < hemY - .01; if (!inLeg) { const k = smooth(-.1, .1, x), h = smooth(.5, .97, y); return [[B.hips, .25 + h * .75], [B.legL, (1 - h) * k * .8], [B.legR, (1 - h) * (1 - k) * .8]]; } }
    const r = []; let mn = 9;
    for (let i = 0; i < seg.length; i++) { if (!seg[i]) continue; const left = [5, 6, 13, 14, 15].includes(i), right = [9, 10, 16, 17, 18].includes(i); if (left && x < -.005 || right && x > .005) continue; if (i >= 13 && y > 1.02 || (i === 15 || i === 18) && y > .2) continue; if (i < 4 && Math.abs(x) > .3) continue; if (i === 3 && y < 1.43) continue;
      const a = J[seg[i][0]], b = (i === 15 || i === 18) ? [a[0], .03, .12] : J[seg[i][1]]; let dd = cone(x, y, z, a, b, 0, 0); if (i < 3) dd -= .07; r.push([i, dd]); mn = Math.min(mn, dd); }
    for (const e of r) e[1] = Math.pow(.03 / (e[1] - mn + .03), 3.5); r.sort((a, b) => b[1] - a[1]); return r.slice(0, 4);
  };
  const emit = (M, uvOf, colOf, wOf, surf, morphOf) => { // splits vertices where front and back paint meet
    const maps = [new Map(), new Map()]; const { P, N } = M;
    for (let t = 0; t < M.I.length; t += 3) { const nz = N[M.I[t] * 3 + 2] + N[M.I[t + 1] * 3 + 2] + N[M.I[t + 2] * 3 + 2], s = nz >= 0 ? 0 : 1;
      for (let k = 0; k < 3; k++) { const v = M.I[t + k]; let o = maps[s].get(v); if (o === undefined) { const p = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], n = [N[v * 3], N[v * 3 + 1], N[v * 3 + 2]], a = M.A[v]; o = wOf(p, n, uvOf(p, n, s), colOf(p, a), surf, morphOf); maps[s].set(v, o); } I.push(o); } }
  };
  const shoeTop = .1;
  emit(body, (p, n, s) => planar(s ? CELL.bb : CELL.bf, BODY, p[0], p[1]), (p, a) => [a, a, a], (p, n, uv, c) => add(p, n, uv, c, weigh(...p), p[1] < shoeTop ? [.45, 0, 0] : [d.top.rough ?? .92, 1, 0]), null);

  // head
  const hf = headField(d), nkLow = -.06 - .125 * d.neckLen - .02, mY = -.0555 * d.face.long;
  const gs = (x, y, z, cx, cy, cz, r) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) / (r * r));
  const wide = d.caller ? 1.75 : 1, gape = d.caller ? .05 * (d.gape ?? 1) : .024;
  const jawDrop = y => smooth(mY + .002, mY - .03, y) * (y > -.15 ? 1 : 1 - smooth(-.15, -.2, y)) * gape;
  const headMorph = p => { const [x, y, z] = p, ax = Math.abs(x), s = Math.sign(x), ck = gs(ax, y, z, .042, -.03, .062, .026), cr = gs(ax, y, z, .034 * wide ** .5, mY, .07, .02);
    return [[s * (ck * .004 + cr * .007 * wide), ck * .0075 + cr * .006, ck * .004], [0, -jawDrop(y) * (z > -.03 ? 1 : .2), -jawDrop(y) * .25], [0, gs(ax, y, z, .016, .034, .085, .02) * .007 - gs(ax, y, z, .05, .034, .07, .018) * .002, 0], [0, 0, 0]]; };
  const headBones = y => { const t = smooth(-.05, -.15, y); return [[B.head, 1 - t], [B.neck, t]]; };
  const H = p => [p[0], p[1] + headAt[1], p[2] + headAt[2]];
  const head = surfaceNets(hf, [-.1, nkLow, -.13], [.1, .145, .135], .0047 * hq);
  emit(head, (p, n, s) => planar(s ? CELL.hb : CELL.hf, HEAD, p[0], p[1]), (p, a) => [a, a * lerp(.9, 1, a), a * lerp(.88, 1, a)], (p, n, uv, c) => add(H(p), n, uv, c, headBones(p[1]), [d.caller ? .6 : .55, 2, 0], headMorph(p)), null);
  const zAt = (x, y) => { let z = .15; for (let i = 0; i < 26; i++) { const s = hf(x, y, z); if (s < .0003) break; z -= s * .8; if (z < -.02) break; } return z; };

  // grid patch helper: fn(u, v, morphIndex) -> point
  const patch = (nu, nv, fn, uvFn, colFn, surf) => {
    const P = [], morph = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = fn(u, v, -1); P.push(p); morph.push([0, 1, 2, 3].map(m => { const q2 = fn(u, v, m); return q2.map((a, k) => a - p[k]); })); }
    const at = (i, j) => P[clamp(j, 0, nv) * (nu + 1) + clamp(i, 0, nu)], ids = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = at(i - 1, j), b = at(i + 1, j), c = at(i, j - 1), e = at(i, j + 1); const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = e[0] - c[0], vy = e[1] - c[1], vz = e[2] - c[2]; let n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = len(...n) || 1, sg = n[2] < 0 ? -1 : 1; n = n.map(v => v / l * sg); const k = j * (nu + 1) + i; ids.push(add(H(P[k]), n, uvFn(i / nu, j / nv, P[k]), colFn(i / nu, j / nv), [[B.head, 1]], surf, morph[k])); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = ids[j * (nu + 1) + i], b = a + 1, c = a + nu + 1, e = c + 1; I.push(a, c, b, b, c, e); }
  };
  // mouth: lips and teeth built from curves so that it can smile and open cleanly
  const mw = d.face.mouth ?? 1, lipT = d.face.lips ?? 1;
  const M0 = m => { const sm = m === 0 ? 1 : 0, op = m === 1 ? 1 : 0; return { w: .0245 * mw * (1 + sm * (.2 + (wide - 1) * .75)) * (1 - op * .08), lift: (d.caller ? .0005 : -.0012) + sm * (d.caller ? .017 : .0062), up: sm * (d.caller ? .006 : .0022) + op * .003, dn: sm * (d.caller ? .0065 : .0012) + op * gape }; };
  const inner = (u, k, m) => { const q2 = M0(m), x = u * q2.w, a = Math.abs(u), e = Math.pow(1 - a * a, .55), yc = mY + q2.lift * Math.pow(a, 2) ; return [x, yc + (k > 0 ? q2.up : -q2.dn) * e + k * .0002]; };
  const faceZ = (x, y, m) => { if (m !== 1) return zAt(x, y); // find the skin that the dropped jaw carries to this height
    let lo = y, hi = y + gape; for (let i = 0; i < 9; i++) { const c = (lo + hi) / 2; c - jawDrop(c) < y ? lo = c : hi = c; } return zAt(x, lo) - jawDrop(lo) * .25 + (d.caller ? .0022 : .001); };
  const lip = sgn => (u, v, m) => { const U = u * 2 - 1, a = Math.abs(U), [x, y] = inner(U, sgn, m), t = (sgn > 0 ? .0075 * (1 - .28 * Math.exp(-U * U * 60)) : .0092) * lipT * Math.pow(1 - a ** 2.6, .7) + .0006, yy = y + sgn * t * (1 - v), z = faceZ(x, yy, m), bul = Math.sin(Math.PI * clamp(v * .8 + .06)) * .0042 * (1 - a ** 3) * lipT; return [x, yy, z + bul - (v > .85 ? .0012 : 0) + (v === 0 ? -.0006 : .0005)]; };
  const sk = hex(d.skin), lipC = (d.caller ? [.6, .46, .46] : [.8, .58, .56]).map(v => v ** 2.2);
  for (const s of [1, -1]) patch(22, 5, lip(s), () => cellUV(d.caller ? CELL.white : CELL.skin, .5, .5), (u, v) => lipC.map(c => c * (v > .8 ? .45 : lerp(1, .85, v) * (v === 0 ? 1.15 : 1))), [.38, 0, 0]);
  patch(22, 4, (u, v, m) => { const U = (u * 2 - 1) * .985, a = inner(U, 1, m), b = inner(U, -1, m), y = lerp(a[1], b[1], v); return [a[0], y, faceZ(a[0], y, m) + .0011]; }, (u, v) => cellUV(CELL.teeth, lerp(.04, .96, u), lerp(.06, d.caller ? .96 : .56, v)), (u) => { const k = d.caller ? 1 - Math.abs(u * 2 - 1) ** 4 * .5 : .7 - Math.abs(u * 2 - 1) * .4; return [k, k, k]; }, [.3, 0, 0]);
  // eyes
  const er = .0128, open = (d.face.eyeOpen ?? .72);
  for (const s of [-1, 1]) {
    const ex = .0312 * s, ey = .0105; let ez = zAt(ex, ey) - er + .0078; const dir = (la, ph, r) => [ex + Math.sin(la) * Math.cos(ph) * r, ey + Math.sin(ph) * r, ez + Math.cos(la) * Math.cos(ph) * r];
    patch(14, 12, (u, v) => dir((u - .5) * 2.9, (.5 - v) * 2.9, er), (u, v, p) => cellUV(CELL.iris, .5 + (p[0] - ex) / er * .48, .5 - (p[1] - ey) / er * .48), () => [1, 1, 1], [.08, 0, d.caller ? .55 : .05]);
    const edge = (la, up, m) => { const t = clamp(1 - (la / 1.13) ** 2, 0, 1) ** .62; let o = up > 0 ? .5 * open * t + .03 : -.36 * open * t - .03; o += -.09 * s * la * .6; if (m === 3) o = up > 0 ? -.34 * t - .04 - .054 * s * la : o; if (m === 0 && !d.caller) o += up < 0 ? .12 * t : 0; if (m === 2) o += up > 0 ? .17 * t : 0; return o; };
    for (const up of [1, -1]) patch(16, 6, (u, v, m) => { const la = (u - .5) * 2.75, e = edge(la, up, m), ph = lerp(up * 1.5, e, Math.min(1, v * 1.2)), r = v > .99 ? er * .995 : er * (1.1 + .03 * Math.sin(v * 3)); return dir(la, ph, r); }, (u, v, p) => planar(CELL.hf, HEAD, p[0] , up > 0 ? .024 : -.004), (u, v) => { const k = v > .8 ? (up > 0 ? .16 : .55) : lerp(1, .8, v); return [k, k * .93, k * .92]; }, [.5, 2, 0]);
  }
  // hair, beard
  const shell = (fn, lo, hi, h, still) => { const m = surfaceNets(fn, lo, hi, h * hq); const base = V.p.length / 3; for (let v = 0; v < m.P.length; v += 3) { const p = [m.P[v], m.P[v + 1], m.P[v + 2]], an = Math.abs(Math.atan2(p[0], p[2] + .02)) / Math.PI, a = lerp(.45, 1, m.A[v / 3]); add(H(p), [m.N[v], m.N[v + 1], m.N[v + 2]], cellUV(CELL.hair, an, (.17 - p[1]) / .4), [a, a, a], p[1] < -.09 ? [[B.head, .6], [B.neck, .4]] : [[B.head, 1]], [.62, 3, 0], still ? null : headMorph(p)); } for (const i of m.I) I.push(base + i); };
  if (d.hair.style !== 'bald') shell(hairField(d, hf), [-.125, d.hair.style === 'long' ? -.23 : -.12, -.18], [.125, .17, .11], .0062, true);
  if (d.beard) shell(beardField(d, hf), [-.085, -.15, -.03], [.085, -.02, .115], .0052);

  // hands, in the bind pose of the hand bones
  for (const s of [1, -1]) {
    const m = surfaceNets(handField(d, s), [-.045, -.09 - .085 * d.fingers, -.05], [.045, .035, .075], .0052 * (q + hq) / 2), bi = s > 0 ? B.handL : B.handR, w = J[bi], ca = Math.cos(ARM_A * s), sa = Math.sin(ARM_A * s), rot = (x, y, z) => [x * ca - y * sa, x * sa + y * ca, z], base = V.p.length / 3;
    for (let v = 0; v < m.P.length; v += 3) { const [x, y, z] = [m.P[v], m.P[v + 1], m.P[v + 2]], p = rot(x, y, z), t = smooth(-.075, -.1, y) * (z > .045 ? 0 : 1), a = m.A[v / 3]; add(p.map((c, i) => c + w[i]), rot(m.N[v], m.N[v + 1], m.N[v + 2]), cellUV(CELL.skin, (z + .05) / .13, -y / .2), y < -.082 - .06 * d.fingers && d.caller ? [.35, .28, .28] : [a, a * .96, a * .94], [[bi, 1 - t], [bi + 1, t]], [.6, 2, 0]); } for (const i of m.I) I.push(base + i);
  }

  const g = new THREE.BufferGeometry(); const A = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(a, s));
  A('position', new Float32Array(V.p), 3); A('normal', new Float32Array(V.n), 3); A('uv', new Float32Array(V.uv), 2); A('color', new Float32Array(V.c), 3); A('skinIndex', new Uint8Array(V.si), 4); A('skinWeight', new Float32Array(V.sw), 4); A('aSurf', new Float32Array(V.s), 3);
  g.morphAttributes.position = V.m.map(m => new THREE.BufferAttribute(new Float32Array(m), 3)); g.morphTargetsRelative = true; g.setIndex(I);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 1.5);
  const canvas = paintAtlas(d, atlas);
  return { geometry: g, canvas, J, d, headAt };
}

// The same body painted for someone else: new skin, hair, clothes and hat, no new geometry.
export function repaint(built, def, atlas) { const d = { ...built.d, ...def, face: built.d.face }; return { geometry: built.geometry, canvas: paintAtlas(d, atlas), J: built.J, d, headAt: built.headAt }; }

// ---------- shared material ----------
let detailTex;
function detail() { // R cloth weave, G skin pores, B strands
  if (detailTex) return detailTex; const S = 256, a = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, n = noise3(x / 5, y / 5, 1) * .5 + noise3(x / 16, y / 16, 5) * .5; a[i] = 128 + 30 * (Math.sin(x * Math.PI / 4) * Math.sin(y * Math.PI / 4)) + n * 60; a[i + 1] = 128 + noise3(x / 2.2, y / 2.2, 9) * 42 + n * 30; a[i + 2] = 128 + noise3(x / 1.6, y / 30, 3) * 110; a[i + 3] = 255; }
  detailTex = new THREE.DataTexture(a, S, S); detailTex.wrapS = detailTex.wrapT = THREE.RepeatWrapping; detailTex.magFilter = THREE.LinearFilter; detailTex.minFilter = THREE.LinearMipmapLinearFilter; detailTex.generateMipmaps = true; detailTex.needsUpdate = true; return detailTex;
}
export function humanMaterial(canvas, opts = {}) {
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 1, metalness: 0 });
  const rim = { value: opts.rim ?? .05 }, glow = { value: new THREE.Color(opts.glow ?? 0x000000) }; m.userData = { rim, glow };
  m.onBeforeCompile = s => {
    s.uniforms.uDetail = { value: detail() }; s.uniforms.uRim = rim; s.uniforms.uGlow = glow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aSurf; varying vec3 vSurf; varying vec3 vBind; varying vec3 vBN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf=aSurf; vBind=position; vBN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vSurf; varying vec3 vBind; varying vec3 vBN; uniform sampler2D uDetail; uniform float uRim; uniform vec3 uGlow; float dH;
      float pick(vec3 t){ return vSurf.y<.5?.5: vSurf.y<1.5?t.r: vSurf.y<2.5?t.g:t.b; }
      float tri(float k){ vec3 w=abs(vBN); w/=w.x+w.y+w.z; return pick(texture2D(uDetail,vBind.zy*k).rgb)*w.x+pick(texture2D(uDetail,vBind.xz*k).rgb)*w.y+pick(texture2D(uDetail,vBind.xy*k).rgb)*w.z; }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n dH=tri(vSurf.y>1.5?9.:13.); diffuseColor.rgb*=mix(.72,1.28,dH);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vSurf.x+(dH-.5)*.25,.05,1.);')
      .replace('#include <normal_fragment_maps>', `{ vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition); float hx=dFdx(dH), hy=dFdy(dH); vec3 r1=cross(py,normal), r2=cross(normal,px); float dt=dot(px,r1); vec3 gr=sign(dt)*(hx*r1+hy*r2)*(vSurf.y>1.5&&vSurf.y<2.5?.0011:.0028); normal=normalize(abs(dt)*normal-gr); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n { float fr=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.); totalEmissiveRadiance+=diffuseColor.rgb*fr*uRim+uGlow*vSurf.z*diffuseColor.rgb; }`);
  };
  m.customProgramCacheKey = () => 'human'; return m;
}

// One living body: skinned mesh plus named bones.
export function makeBody(built, material) {
  const bones = BONES.map(n => { const b = new THREE.Bone(); b.name = n; return b; }), J = built.J;
  const wrot = i => i >= 5 && i <= 8 ? ARM_A : i >= 9 && i <= 12 ? -ARM_A : 0;
  BONES.forEach((n, i) => { const p = PARENT[i], b = bones[i]; if (p < 0) { b.position.set(...J[i]); return; } const o = new THREE.Vector3(J[i][0] - J[p][0], J[i][1] - J[p][1], J[i][2] - J[p][2]); o.applyAxisAngle(new THREE.Vector3(0, 0, 1), -wrot(p)); b.position.copy(o); b.rotation.z = wrot(i) - wrot(p); bones[p].add(b); });
  const mesh = new THREE.SkinnedMesh(built.geometry, material); mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); mesh.morphTargetInfluences = [0, 0, 0, 0]; mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = true;
  const root = new THREE.Group(); root.add(mesh); mesh.scale.setScalar(built.d.h / 1.75);
  const map = {}; BONES.forEach((n, i) => map[n] = bones[i]); map.hipY = J[0][1];
  for (const a of built.d.gear || []) { const g = a(THREE); map[g.userData.bone || 'head'].add(g); }
  return { root, mesh, b: map, def: built.d };
}
