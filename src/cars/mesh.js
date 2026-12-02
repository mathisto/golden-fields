// Vehicle part kit primitives (docs/research/cars/SYNTHESIS.md, lead review v2; 06-procedural-geometry.md 6.3).
// Meshes are built once on the CPU at load, in vehicle-local meters: x across (x = up cross forward: +x is the driver's left),
// y up from the ground, z along the body (front at +z, origin at the body's center). Every vertex carries a normal
// and a material id (MAT). Crisp edges are one-quad chamfer strips whose two sides carry the two panel normals, so
// panels stay flat and the edge catches the sky (the hard-surface "thin bevel" trick). Triangles are oriented by
// their vertex normals, so primitives never worry about winding.
import { ShapeUtils, Vector2 } from 'three/webgpu';

// material ids: the body shader picks albedo and gloss by these (cars.js)
export const MAT = {
  paint: 0, glass: 1, trim: 2, rubber: 3, chrome: 4, alu: 5, tail: 6, head: 7, panel: 8, under: 9, galv: 10,
  tape: 11, amber: 12, tarp: 13,
};

export class Builder {
  constructor() { this.pos = []; this.nrm = []; this.mat = []; this.idx = []; }
  get n() { return this.pos.length / 3; }
  v(p, n, m) { this.pos.push(p[0], p[1], p[2]); this.nrm.push(n[0], n[1], n[2]); this.mat.push(m); return this.n - 1; }
  // a triangle, flipped if its winding disagrees with the summed vertex normals
  tri(a, b, c) {
    const P = this.pos, N = this.nrm;
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
    const wx = P[c * 3] - P[a * 3], wy = P[c * 3 + 1] - P[a * 3 + 1], wz = P[c * 3 + 2] - P[a * 3 + 2];
    const cx = uy * wz - uz * wy, cy = uz * wx - ux * wz, cz = ux * wy - uy * wx;
    const s = (k) => N[a * 3 + k] + N[b * 3 + k] + N[c * 3 + k];
    if (cx * s(0) + cy * s(1) + cz * s(2) < 0) this.idx.push(a, c, b); else this.idx.push(a, b, c);
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  // mirror everything added since `from` across x = 0 (left-right symmetric parts)
  mirror(from = 0) {
    const n0 = from, n1 = this.n, i0 = this.idx.length;
    for (let i = n0; i < n1; i++) this.v([-this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]], [-this.nrm[i * 3], this.nrm[i * 3 + 1], this.nrm[i * 3 + 2]], this.mat[i]);
    const off = n1 - n0;
    for (let i = 0; i < i0; i += 3) {
      const [a, b, c] = this.idx.slice(i, i + 3);
      if (a >= n0 && b >= n0 && c >= n0) this.idx.push(a + off, c + off, b + off);
    }
    return this;
  }
}

// a chamfered box: center c, half sizes h, chamfer b (clamped to the smallest half size)
export function box(B, c, h, { b = 0.02, mat = MAT.paint } = {}) {
  b = Math.min(b, h[0] * 0.9, h[1] * 0.9, h[2] * 0.9);
  // the vertex of face (axis a, sign s) at cube corner (sx, sy, sz)
  const fv = (a, sg) => {
    const p = [0, 0, 0], n = [0, 0, 0];
    for (let k = 0; k < 3; k++) p[k] = c[k] + sg[k] * (k === a ? h[k] : h[k] - b);
    n[a] = sg[a];
    return B.v(p, n, mat);
  };
  const S = [-1, 1];
  // faces
  for (let a = 0; a < 3; a++) for (const s of S) {
    const e = (a + 1) % 3, f = (a + 2) % 3, q = [];
    for (const [se, sf] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const sg = [0, 0, 0]; sg[a] = s; sg[e] = se; sg[f] = sf; q.push(fv(a, sg)); }
    B.quad(q[0], q[1], q[2], q[3]);
  }
  if (b <= 0) return B;
  // edges: between face (a, sa) and face (c2, sc), running along the third axis
  for (let a = 0; a < 3; a++) for (let c2 = a + 1; c2 < 3; c2++) {
    const e = 3 - a - c2;
    for (const sa of S) for (const sc of S) {
      const g = (se) => { const sg = [0, 0, 0]; sg[a] = sa; sg[c2] = sc; sg[e] = se; return sg; };
      B.quad(fv(a, g(-1)), fv(a, g(1)), fv(c2, g(1)), fv(c2, g(-1)));
    }
  }
  // corners
  for (const sx of S) for (const sy of S) for (const sz of S) { const sg = [sx, sy, sz]; B.tri(fv(0, sg), fv(1, sg), fv(2, sg)); }
  return B;
}

// sheet: a side profile (closed polygon of [z, y] points, any winding) extruded across x from -w(z) to +w(z), with a
// chamfer b on the side edges. Points may carry a third entry `true` to smooth the band normal there (a rounded
// corner); otherwise every profile edge is its own flat facet (a crease).
export function sheet(B, profile, w, { b = 0.03, mat = MAT.paint, x0 = 0 } = {}) {
  const W = typeof w === 'function' ? w : () => w;
  let pts = profile.map((q) => [q[0], q[1], !!q[2]]);
  // counterclockwise in (z, y)
  let area = 0;
  for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; }
  if (area < 0) pts = pts.reverse();
  const n = pts.length;
  // outward edge normals (ccw: (dy, -dz))
  const en = pts.map((p, i) => { const q = pts[(i + 1) % n]; const dz = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dz, dy) || 1; return [dy / l, -dz / l]; });
  const vn = pts.map((p, i) => { const a = en[(i + n - 1) % n], c = en[i]; const z = a[0] + c[0], y = a[1] + c[1], l = Math.hypot(z, y) || 1; return [z / l, y / l]; });
  // inset polygon for the side faces: each vertex moved inward along its bisector so edges move by b
  const ins = pts.map((p, i) => { const a = en[(i + n - 1) % n], c = en[i]; const k = 1 + a[0] * c[0] + a[1] * c[1]; const s = b / Math.max(k, 0.2); return [p[0] - (a[0] + c[0]) * s, p[1] - (a[1] + c[1]) * s]; });
  const tris = ShapeUtils.triangulateShape(ins.map((p) => new Vector2(p[0], p[1])), []);
  for (const sx of [-1, 1]) {
    // side face at x = +-w(z)
    const ids = ins.map((p) => B.v([x0 + sx * W(p[0]), p[1], p[0]], [sx, 0, 0], mat));
    for (const t of tris) B.tri(ids[t[0]], ids[t[1]], ids[t[2]]);
    // chamfer strips: side-face edge (normal +-x) to the band edge (the outline at x = +-(w - b), band normal)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, p = pts[i], q = pts[j];
      const np = p[2] ? vn[i] : en[i], nq = q[2] ? vn[j] : en[i];
      const a0 = B.v([x0 + sx * W(ins[i][0]), ins[i][1], ins[i][0]], [sx, 0, 0], mat);
      const a1 = B.v([x0 + sx * W(ins[j][0]), ins[j][1], ins[j][0]], [sx, 0, 0], mat);
      const b0 = B.v([x0 + sx * (W(p[0]) - b), p[1], p[0]], [0, np[1], np[0]], mat);
      const b1 = B.v([x0 + sx * (W(q[0]) - b), q[1], q[0]], [0, nq[1], nq[0]], mat);
      B.quad(a0, a1, b1, b0);
    }
  }
  // the band around the outline between the two chamfers
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, p = pts[i], q = pts[j];
    const np = p[2] ? vn[i] : en[i], nq = q[2] ? vn[j] : en[i];
    const v = (pt, nn, sx) => B.v([x0 + sx * (W(pt[0]) - b), pt[1], pt[0]], [0, nn[1], nn[0]], mat);
    B.quad(v(p, np, -1), v(q, nq, -1), v(q, nq, 1), v(p, np, 1));
  }
  return B;
}

// lathe around an axis through c: profile [[r, t]] (t along the axis), seg sides; axis 'x' (wheels, axles), 'y'
// (stacks, legs) or 'z' (tanks along the body). Smooth around; each profile segment is its own band (creases).
export function lathe(B, c, profile, { axis = 'x', seg = 16, mat = MAT.paint, cap = true } = {}) {
  const map = (r, t, a) => {
    const u = Math.cos(a) * r, w = Math.sin(a) * r;
    return axis === 'x' ? [c[0] + t, c[1] + u, c[2] + w] : axis === 'y' ? [c[0] + u, c[1] + t, c[2] + w] : [c[0] + u, c[1] + w, c[2] + t];
  };
  const nmap = (nr, nt, a) => map(nr, nt, a).map((x, k) => x - c[k]);
  for (let i = 0; i + 1 < profile.length; i++) {
    const [r0, t0] = profile[i], [r1, t1] = profile[i + 1];
    const dt = t1 - t0, dr = r1 - r0, l = Math.hypot(dt, dr) || 1;
    const nr = dt / l, nt = -dr / l; // normal in (r, t): perpendicular to the segment, pointing outward when t grows
    const sgn = r0 + r1 > 0 ? 1 : 1;
    let prev = null;
    for (let k = 0; k <= seg; k++) {
      const a = (k / seg) * Math.PI * 2;
      const nn = nmap(nr * sgn, nt * sgn, a);
      const cur = [B.v(map(r0, t0, a), nn, mat), B.v(map(r1, t1, a), nn, mat)];
      if (prev) B.quad(prev[0], prev[1], cur[1], cur[0]);
      prev = cur;
    }
  }
  if (cap) for (const [i, s] of [[0, -1], [profile.length - 1, 1]]) {
    const [r, t] = profile[i];
    if (r <= 0) continue;
    const nn = axis === 'x' ? [s, 0, 0] : axis === 'y' ? [0, s, 0] : [0, 0, s];
    const ctr = B.v(map(0, t, 0), nn, mat), ring = [];
    for (let k = 0; k < seg; k++) ring.push(B.v(map(r, t, (k / seg) * Math.PI * 2), nn, mat));
    for (let k = 0; k < seg; k++) B.tri(ctr, ring[k], ring[(k + 1) % seg]);
  }
  return B;
}

// a flat convex polygon (glass, lenses, decals) from 3D points, facing `n`
export function panel(B, pts, n, { mat = MAT.glass } = {}) {
  const ids = pts.map((p) => B.v(p, n, mat));
  for (let i = 1; i + 1 < ids.length; i++) B.tri(ids[0], ids[i], ids[i + 1]);
  return B;
}
