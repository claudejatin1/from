// Collects boxes, tubes and lathes into a few merged meshes per area, and records colliders.
import * as THREE from './vendor/three.module.min.js';
import { TILE } from './textures.js';
import { hex } from './util.js';

export class Builder {
  constructor(chunk = 56) { this.b = new Map(); this.chunk = chunk; this.solids = []; this.ox = 0; this.oz = 0; this.oy = 0; this.s = 1; }
  at(x, z, face = 1, y = 0) { this.ox = x; this.oz = z; this.s = face; this.oy = y; return this; } // face -1 turns the local frame by 180 degrees
  w(x, z) { return [this.ox + x * this.s, this.oz + z * this.s]; }
  buf(mat) { const k = mat + '|' + Math.floor((this.ox + this.chunk / 2) / this.chunk) + '|' + (this.oz > 300 ? 't' : Math.floor((this.oz + 200) / 200)); let b = this.b.get(k); if (!b) this.b.set(k, b = { mat, p: [], n: [], u: [], c: [], i: [] }); return b; }
  quad(mat, P, N, U, col, shade = [1, 1, 1, 1]) {
    const b = this.buf(mat), o = b.p.length / 3, s = this.s; for (let k = 0; k < 4; k++) { b.p.push(this.ox + P[k][0] * s, this.oy + P[k][1], this.oz + P[k][2] * s); b.n.push(N[0] * s, N[1], N[2] * s); b.u.push(U[k][0], U[k][1]); b.c.push(col[0] * shade[k], col[1] * shade[k], col[2] * shade[k]); } b.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  // o: color, solid, skip (string of faces to leave out: x X y Y z Z), uv scale, ao (darken bottoms), low (see over), ry
  box(mat, x, y, z, w, h, d, o = {}) {
    const t = TILE[mat] || 1, k = (o.uv || 1) / t, col = hex(o.color ?? 0xffffff).map(v => Math.pow(v, 2.2) * (o.mul || 1)), skip = o.skip || '', x0 = x - w / 2, x1 = x + w / 2, y0 = y, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2, A = o.ao ?? .78, v = o.vert;
    const ox = this.ox * k, oz = this.oz * k, U = (a, b) => v ? [b * k, a * k] : [a * k, b * k], F = (N, P, uv) => this.quad(mat, P, N, uv, col, P.map(p => p[1] <= y0 + 1e-4 && N[1] === 0 ? A : 1));
    if (!skip.includes('Z')) F([0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [U(x0 + ox / k, y0), U(x1 + ox / k, y0), U(x1 + ox / k, y1), U(x0 + ox / k, y1)]);
    if (!skip.includes('z')) F([0, 0, -1], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [U(-x1, y0), U(-x0, y0), U(-x0, y1), U(-x1, y1)]);
    if (!skip.includes('X')) F([1, 0, 0], [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [U(-z1, y0), U(-z0, y0), U(-z0, y1), U(-z1, y1)]);
    if (!skip.includes('x')) F([-1, 0, 0], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [U(z0, y0), U(z1, y0), U(z1, y1), U(z0, y1)]);
    if (!skip.includes('Y')) F([0, 1, 0], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [[x0 * k, -z1 * k], [x1 * k, -z1 * k], [x1 * k, -z0 * k], [x0 * k, -z0 * k]]);
    if (!skip.includes('y')) F([0, -1, 0], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [[x0 * k, z0 * k], [x1 * k, z0 * k], [x1 * k, z1 * k], [x0 * k, z1 * k]]);
    if (o.solid) this.solid(x, z, w, d, y, y + h);
  }
  solid(x, z, w, d, y0 = 0, y1 = 3) { const [X, Z] = this.w(x, z); const s = { x0: X - w / 2, x1: X + w / 2, z0: Z - d / 2, z1: Z + d / 2, y0, y1, on: true }; this.solids.push(s); return s; }
  // box with softened edges, for furniture
  rbox(mat, x, y, z, w, h, d, o = {}) { this.geo(mat, roundBox(w, h, d, Math.min(o.r ?? .025, w / 2.1, h / 2.1, d / 2.1)), x, y + h / 2, z, o); if (o.solid) this.solid(x, z, w, d, y, y + h); }
  tube(mat, x, y, z, r0, r1, h, o = {}) { const g = new THREE.CylinderGeometry(r1, r0, h, o.seg || 10, 1, !!o.open); this.geo(mat, g, x, y + h / 2, z, o); if (o.solid) this.solid(x, z, r0 * 2, r0 * 2, y, y + h); }
  lathe(mat, x, y, z, pts, o = {}) { this.geo(mat, new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), o.seg || 16), x, y, z, o); }
  geo(mat, g, x, y, z, o = {}) {
    if (!g.index) { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); } const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), new THREE.Vector3(1, 1, 1)); g.applyMatrix4(m);
    const b = this.buf(mat), base = b.p.length / 3, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, col = hex(o.color ?? 0xffffff).map(v => Math.pow(v, 2.2) * (o.mul || 1)), s = this.s, k = o.uv || 1;
    for (let i = 0; i < P.count; i++) { b.p.push(this.ox + P.getX(i) * s, this.oy + P.getY(i), this.oz + P.getZ(i) * s); b.n.push(N.getX(i) * s, N.getY(i), N.getZ(i) * s); b.u.push(U ? U.getX(i) * k : 0, U ? U.getY(i) * k : 0); b.c.push(...col); } for (let i = 0; i < g.index.count; i++) b.i.push(base + g.index.getX(i)); g.dispose();
  }
  build(mats, parent) { let n = 0; for (const b of this.b.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mats[b.mat]); m.castShadow = b.mat !== 'glow'; m.receiveShadow = true; m.matrixAutoUpdate = false; parent.add(m); n++; } this.b.clear(); return n; }
}
export function roundBox(w, h, d, r) { // box whose corners are pulled in, with smooth edge normals
  const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, H = [w / 2, h / 2, d / 2];
  for (let i = 0; i < P.count; i++) { const p = [P.getX(i), P.getY(i), P.getZ(i)], q = p.map((v, k) => Math.abs(v) < H[k] * .5 ? Math.sign(v) * (H[k] - r) : v), c = q.map((v, k) => Math.max(-(H[k] - r), Math.min(H[k] - r, v))); let n = q.map((v, k) => v - c[k]); const l = Math.hypot(...n) || 1; n = n.map(v => v / l); P.setXYZ(i, c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r); const a = Math.abs(N.getX(i)) > .5 ? [c[2], c[1]] : Math.abs(N.getY(i)) > .5 ? [c[0], c[2]] : [c[0], c[1]]; U.setXY(i, a[0], a[1]); N.setXYZ(i, ...n); } return g;
}
