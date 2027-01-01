// Small shared helpers: seeded randomness, noise, maths.
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const TAU = Math.PI * 2;
export function angDiff(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
export function dampAng(a, b, k, dt) { return a + angDiff(a, b) * (1 - Math.exp(-k * dt)); }

export function rng(seed) {
  let s = (seed >>> 0) || 1;
  const r = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  r.range = (a, b) => a + (b - a) * r();
  r.int = (a, b) => Math.floor(a + (b - a + 1) * r());
  r.pick = a => a[Math.floor(r() * a.length)];
  r.shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  return r;
}

const perm = new Uint8Array(512); { const r = rng(77); const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; }
// 3D value noise, -1..1
export function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z;
  const u = x * x * (3 - 2 * x), v = y * y * (3 - 2 * y), w = z * z * (3 - 2 * z);
  const a = X & 255, b = Y & 255, c = Z & 255, a1 = a + 1 & 255, b1 = b + 1 & 255, c1 = c + 1 & 255;
  const h = (i, j, k) => perm[perm[perm[i] + j] + k];
  const l1 = lerp(lerp(h(a, b, c), h(a1, b, c), u), lerp(h(a, b1, c), h(a1, b1, c), u), v);
  const l2 = lerp(lerp(h(a, b, c1), h(a1, b, c1), u), lerp(h(a, b1, c1), h(a1, b1, c1), u), v);
  return lerp(l1, l2, w) / 127.5 - 1;
}
// Tileable 2D value noise, period p cells, 0..1
export function tnoise(x, y, p, seed = 0) {
  const X = Math.floor(x), Y = Math.floor(y); x -= X; y -= Y;
  const u = x * x * (3 - 2 * x), v = y * y * (3 - 2 * y);
  const m = (i) => ((i % p) + p) % p, h = (i, j) => perm[perm[(m(i) + seed * 17) & 255] + (m(j) & 255)] / 255;
  return lerp(lerp(h(X, Y), h(X + 1, Y), u), lerp(h(X, Y + 1), h(X + 1, Y + 1), u), v);
}
export function tfbm(u, v, p, oct = 4, seed = 0) { let a = .5, s = 0, n = 0; for (let i = 0; i < oct; i++) { s += a * tnoise(u * p, v * p, p, seed + i); n += a; a *= .5; p *= 2; } return s / n; }

export function hex(c) { return [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255]; }
export function css(c, k = 1, a = 1) { const [r, g, b] = typeof c === 'number' ? hex(c) : c; return `rgba(${clamp(r * k) * 255 | 0},${clamp(g * k) * 255 | 0},${clamp(b * k) * 255 | 0},${a})`; }
export const nextFrame = () => new Promise(r => { let d = 0; const f = () => { if (!d) { d = 1; r(); } }; requestAnimationFrame(f); setTimeout(f, 40); });
