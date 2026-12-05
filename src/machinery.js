// Farm machinery at work (docs/research/machinery/SYNTHESIS.md): a field, not agents. A field's hash says whether a
// machine works it and when; where the machine is at time t is a closed-form coverage schedule (straight passes on
// the field's own lines, U-turns on the headland). The CPU lays out each machine near the camera as a handful of box
// parts and wheels (instanced, shaped in the vertex shader like the rolling stock); thin parts (the sprayer boom)
// are clamped to a pixel so they never shimmer.
//   sprayer   a self-propelled high-clearance sprayer on a canola field's tramlines (landcover trackDist: the boom
//             spacing and per-field phase, so its wheels run in the tracks the canopy already shows)
import * as THREE from 'three/webgpu';
import {
  float, vec3, vec4, sin, cos, max, min, abs, mix, select, step, smoothstep, normalize, cross, dot, dFdx, dFdy, Fn, varying,
  attributeArray, storage, instanceIndex, positionGeometry, positionWorld, cameraPosition, length,
  cameraProjectionMatrix, screenSize, fract, atan, Discard, If, screenCoordinate, floor,
} from 'three/tsl';
import { shade } from './light.js';
import { groundYcpu } from './road.js';
import { fieldsOfQuarterMemo, Q, BOOM, GAUGE, CORNER, sprayLinesCpu } from './landcover.js';
import { balerPlan, balerAt, lineAt, BALER, cutterPlan, cutterAt } from './hay.js';
import { sloughCellCpu, basinSD, edgeCpu, DRY, sloughKey } from './slough.js';
import { combinePlan, combineS, combineAt, COMBINE } from './harvest.js';
import { unit2 } from './noise.js';

const MAXP = 2048, MAXW = 256; // box parts, wheels
const RANGE = 3500;
const CANOLA = 0;

const h01 = (a, b, c) => unit2(c, a, b);
const fract1 = (x) => x - Math.floor(x);

// ---------- coverage schedule: straight passes across-spaced by w, U-turns of radius w/2 on alternate ends ----------
// s: arc length since the start; passes along `a` from a0 to a1 (the turn circles stay inside), centers c[k].
// Returns { a, c, ha, hc } (position along/across, unit heading along/across) or null past the last pass.
function coverage(s, a0, a1, cs, w) {
  const R = w / 2, straight = a1 - a0 - 2 * R, L = straight + Math.PI * R;
  const k = Math.floor(s / L);
  if (k < 0 || k >= cs.length) return null;
  const u = s - k * L, fwd = k % 2 === 0;
  const lo = a0 + R, hi = a1 - R;
  if (u <= straight || k === cs.length - 1) {
    if (u > straight) return null;
    return { a: fwd ? lo + u : hi - u, c: cs[k], ha: fwd ? 1 : -1, hc: 0, k };
  }
  const th = (u - straight) / R; // 0..pi
  const end = fwd ? hi : lo, sg = fwd ? 1 : -1, dc = Math.sign(cs[k + 1] - cs[k]) || 1;
  return { a: end + sg * R * Math.sin(th), c: cs[k] + dc * (R - R * Math.cos(th)), ha: sg * Math.cos(th), hc: dc * Math.sin(th), k };
}

// a rounded rectangle [cA, cB] x [aA, aB], corners of radius r, driven counterclockwise in (c, a) from (cA + r, aA)
// heading +c; s wraps at the perimeter. Returns { a, c, ha, hc } as coverage does
function loopAt(s, cA, aA, cB, aB, r) {
  const L = [cB - cA - 2 * r, aB - aA - 2 * r], q = (Math.PI * r) / 2;
  const P = 2 * (L[0] + L[1]) + 4 * q;
  let u = s - Math.floor(s / P) * P;
  let c = cA + r, a = aA, dc = 1, da = 0;
  for (let j = 0; j < 4; j++) {
    const Lj = L[j % 2];
    if (u <= Lj) return { c: c + dc * u, a: a + da * u, hc: dc, ha: da };
    c += dc * Lj; a += da * Lj; u -= Lj;
    const nc = -da, na = dc; // left of the heading
    const th = Math.min(u / r, Math.PI / 2), cc = c + nc * r, ca = a + na * r;
    if (u <= q) return { c: cc - nc * r * Math.cos(th) + dc * r * Math.sin(th), a: ca - na * r * Math.cos(th) + da * r * Math.sin(th),
      hc: dc * Math.cos(th) + nc * Math.sin(th), ha: da * Math.cos(th) + na * Math.sin(th) };
    c = cc + dc * r; a = ca + da * r; u -= q; [dc, da] = [nc, na];
  }
  return { c, a, hc: dc, ha: da };
}

// a machine's frame: forward from the heading, climb angle and bank (positive banks the right wing down); right =
// up x forward, so the template's +x is right, +y up, +z forward (the shader rebuilds forward as right x up)
function basis(hx, hz, climb = 0, bank = 0) {
  const l = Math.hypot(hx, hz) || 1, cg = Math.cos(climb);
  const F = [cg * hx / l, Math.sin(climb), cg * hz / l];
  let R = [F[2], 0, -F[0]]; const rl = Math.hypot(R[0], R[2]) || 1; R = [R[0] / rl, 0, R[2] / rl];
  let U = [F[1] * R[2] - F[2] * R[1], F[2] * R[0] - F[0] * R[2], F[0] * R[1] - F[1] * R[0]];
  const cb = Math.cos(bank), sb = Math.sin(bank);
  const R2 = R.map((v, k) => v * cb - U[k] * sb), U2 = U.map((v, k) => v * cb + R[k] * sb);
  return { R: R2, U: U2, F };
}

// a machine goes around a slough, not through it: where its path (passes, U-turns, headland loop) enters the contour
// DRY m outside a basin's outline (slough.js basinSD), it drives that contour on the shorter side to where the path
// leaves it, as its wheel tracks show (landcover.trackDist rings it). The longer way costs no jump: progress is warped
// evenly over a window around the detour (m = 1.5 x the stretch inside + 10 m before and after, each side shrunk so
// neighbors' windows never overlap), so it runs at most ~1.3x faster there. The body's heading comes from the path
// 3 m ahead and behind. The stretches are found once per field by walking its whole path (cached).
// ponytail: one basin per stretch (the entry's); two basins overlapping on a path would ring only the first.
const detours = new Map();
let detourKey = ''; // the detours read the sloughs, so any param they read clears the cache (it was keyed by field alone)
// path(s) -> [x, z, hx, hz] | null for s in [0, S]; f bounds the search for basins
function pathDetours(p, key, path, S, f) {
  const sk = sloughKey(p);
  if (sk !== detourKey) { detourKey = sk; detours.clear(); }
  if (detours.has(key)) return detours.get(key);
  if (detours.size > 400) detours.clear();
  const ds = [], C = p.sloughCell, bs = [];
  if (p.sloughs >= 0.5) for (let i = Math.floor(f.x0 / C - 0.5); i <= Math.floor(f.x1 / C - 0.5) + 1; i++)
    for (let j = Math.floor(f.z0 / C - 0.5); j <= Math.floor(f.z1 / C - 0.5) + 1; j++) {
      const b = sloughCellCpu(p, i, j);
      if (b && b.state !== 3) bs.push([b, b.R * Math.max(1, b.aspect) * 1.5 + DRY + 2]); // a circle the contour stays inside
    }
  if (bs.length) {
    const STEP = 2, sdOf = (s, b) => { const q = path(s); return q ? basinSD(b, q[0], q[1]) - DRY : 1; };
    const root = (lo, hi, b) => { const in0 = sdOf(lo, b) < 0; for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if ((sdOf(mid, b) < 0) === in0) lo = mid; else hi = mid; } return (lo + hi) / 2; };
    let open = null;
    for (let s = 0; s <= S;) {
      const q = path(s);
      // the path moves at most 1 m per m of s: skip ahead to the nearest basin's circle
      let gap = 1e9, sd = 1e9, b = null;
      if (q) for (const [c, r] of bs) {
        const d = Math.hypot(q[0] - c.cx, q[1] - c.cz) - r;
        if (d > 0) gap = Math.min(gap, d);
        else { gap = 0; const e = basinSD(c, q[0], q[1]); if (e < sd) { sd = e; b = c; } }
      }
      if (sd < DRY && !open) open = { s, b };
      else if (sd >= DRY && open) {
        if (open.s > 0) { const a = arcOf(open.b, path, root(open.s - STEP, open.s, open.b), root(s - STEP, s, open.b)); if (a) ds.push(a); }
        else ds.head = root(s - STEP, s, open.b); // starts inside: it waits where the path comes out
        open = null;
      }
      s += open || gap < STEP ? STEP : gap;
    }
    if (open) ds.tail = open.s > 0 ? root(open.s - STEP, open.s, open.b) : 0; // ends inside: it stops going in
  }
  ds.forEach((d, k) => {
    d.mL = Math.max(Math.min(d.m, d.s0, k > 0 ? (d.s0 - ds[k - 1].s1) / 2 : Infinity), 0);
    d.mR = Math.max(Math.min(d.m, S - d.s1, k < ds.length - 1 ? (ds[k + 1].s0 - d.s1) / 2 : Infinity), 0);
  });
  detours.set(key, ds);
  return ds;
}
// the contour arc around basin b from where the path enters (s0) to where it leaves (s1), the shorter way; null when
// an end falls where the path is off (null): the bisection counts those points as outside the basin
function arcOf(b, path, s0, s1) {
  const c = Math.cos(-b.rot), sn = Math.sin(-b.rot), Ra = b.R * b.aspect;
  const P0 = path(s0), P1 = path(s1);
  if (!P0 || !P1) return null;
  const ang = ([x, z]) => { const dx = x - b.cx, dz = z - b.cz; return Math.atan2((dx * sn + dz * c) / b.R, (dx * c - dz * sn) / Ra); };
  const th0 = ang(P0);
  let dt = ang(P1) - th0;
  dt -= Math.round(dt / (2 * Math.PI)) * 2 * Math.PI;
  const N = 48, pts = [], cum = [0];
  for (let i = 0; i <= N; i++) {
    const th = th0 + (dt * i) / N, r = edgeCpu(b.id, th) + DRY / b.R, lx = r * Math.cos(th) * Ra, lz = r * Math.sin(th) * b.R;
    pts.push([b.cx + lx * c + lz * sn, b.cz - lx * sn + lz * c]);
    if (i) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  return { s0, s1, A: cum[N], pts, cum, m: 1.5 * (s1 - s0) + 10 };
}
// the point at path length s, detours applied (null off the path)
function pathPoint(ds, path, s) {
  let ss = s;
  for (const d of ds) {
    const w0 = d.s0 - d.mL, W = d.s1 - d.s0 + d.mL + d.mR;
    if (s < w0 || s > w0 + W || W <= 0) continue;
    const q = ((s - w0) / W) * (d.A + d.mL + d.mR);
    if (q < d.mL) ss = w0 + q;
    else if (q > d.mL + d.A) ss = d.s1 + q - d.mL - d.A;
    else {
      let i = 1;
      while (i < d.cum.length - 1 && d.cum[i] < q - d.mL) i++;
      const u = (q - d.mL - d.cum[i - 1]) / Math.max(d.cum[i] - d.cum[i - 1], 1e-6), P0 = d.pts[i - 1], P1 = d.pts[i];
      return [P0[0] + (P1[0] - P0[0]) * u, P0[1] + (P1[1] - P0[1]) * u];
    }
    break;
  }
  return path(ss);
}
// the machine at path length s: [x, z, hx, hz], or null
function onPath(ds, path, s) {
  s = Math.min(Math.max(s, ds.head ?? 0), ds.tail ?? Infinity);
  if (!ds.some((d) => s + 3 >= d.s0 - d.mL && s - 3 <= d.s1 + d.mR)) return path(s);
  const P = pathPoint(ds, path, s), a = pathPoint(ds, path, s - 3), b = pathPoint(ds, path, s + 3);
  if (!P) return null;
  if (!a || !b) { const q = path(s); return q && [P[0], P[1], q[2], q[3]]; }
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [P[0], P[1], (b[0] - a[0]) / l, (b[1] - a[1]) / l];
}

// The machines at work near (cx, cz) at time t, as calls put(type, m, f, x): type 'sprayer', 'cutter' (windrower),
// 'baler' (m the baler, x.tractor the tractor, x.pl and x.g its plan and place), 'plane', or 'baleField' (a field
// with a baler plan, for cameras). m holds the place and frame for drawing; x.vx, x.vz the velocity. Pure: the
// picture and the sound (audio/scene.js) share it
export function machinesAround(p, t, cx, cz, put) {
  if (p.machinery <= 0.5) return;
  // field work stops at dark (past civil twilight, sun -4 deg: the hay is damp, spraying wants daylight); the planes
  // fly by day only (sun above 2 deg). UNVERIFIED thresholds, AUTO
  const dark = p.sunElevation < -4;
  const q0 = Math.floor((cx - RANGE) / Q), q1 = Math.floor((cx + RANGE) / Q);
  const s0 = Math.floor((cz - RANGE) / Q), s1 = Math.floor((cz + RANGE) / Q);
  if (!dark) for (let qi = q0; qi <= q1; qi++) for (let qj = s0; qj <= s1; qj++) {
    for (const f of fieldsOfQuarterMemo(p, qi, qj)) {
      if (!f.whole || f.crop !== CANOLA) continue;
      if (h01(f.id | 0, 3, p.seed) > 0.12) continue; // a sprayer works ~1 canola field in 8 at some point (AUTO)
      // the field's spray lines (landcover sprayLinesCpu, as trackDist draws them): passes between the end headlands
      // joined by U-turns of radius BOOM/2 whose apex touches the innermost headland loop
      const { ns, H, c0, c1, a0, a1, cs } = sprayLinesCpu(f);
      if (cs.length < 2) continue;
      const v = 5.6; // m/s (20 km/h, UNVERIFIED)
      const R = BOOM / 2, b0 = a0 + H - R, b1 = a1 - H + R, L = b1 - b0 - 2 * R + Math.PI * R;
      // first the inner headland loop (the outer one, in 2 fields of 5, is an earlier pass's), from its near side at
      // c0 + H round to the same point, then a quarter turn of radius R onto pass 0 (machinery 04: headlands first)
      const d = H - R, cA = c0 + d, aA = a0 + d, cB = c1 - d, aB = a1 - d;
      const loopL = 2 * (cB - cA + aB - aA - 4 * CORNER) + 2 * Math.PI * CORNER, pre = loopL + (Math.PI * R) / 2;
      const work = (pre + cs.length * L) / v, period = work / 0.45; // at work 45% of the time (AUTO)
      const tl = fract1((t + h01(f.id | 0, 5, p.seed) * period) / period) * period;
      const path = (s) => {
        const th = (s - loopL) / R, g = s < loopL ? loopAt(s + R - CORNER, cA, aA, cB, aB, CORNER)
          : s < pre ? { c: c0 + H + R * Math.sin(th), a: a0 + H - R * Math.cos(th), hc: Math.cos(th), ha: Math.sin(th) }
            : coverage(s - pre, b0, b1, cs, BOOM);
        return g && [ns ? g.c : g.a, ns ? g.a : g.c, ns ? g.hc : g.ha, ns ? g.ha : g.hc];
      };
      const r = onPath(pathDetours(p, 's' + f.id, path, pre + cs.length * L, f), path, tl * v);
      if (!r) continue;
      const [x, z, hx, hz] = r;
      if (Math.hypot(x - cx, z - cz) > RANGE) continue;
      const m = { x, z, y: groundYcpu(p, x, z), yaw: Math.atan2(hx, hz), basis: basis(hx, hz), dist: tl * v };
      put('sprayer', m, f, { paint: h01(f.id | 0, 7, p.seed), vx: hx * v, vz: hz * v });
    }
  }
  // ---------- combines: straight-cutting the ripe winter wheat (harvest.js; the cut the shaders draw is the same plan) ----------
  if (!dark) for (let qi = q0; qi <= q1; qi++) for (let qj = s0; qj <= s1; qj++) {
    for (const f of fieldsOfQuarterMemo(p, qi, qj)) {
      const pl = combinePlan(p, f);
      if (pl?.state !== 'work') continue;
      const s = combineS(pl, t), r = combineAt(pl, s);
      if (!r) continue;
      const [x, z, hx, hz] = r;
      if (Math.hypot(x - cx, z - cz) > RANGE) continue;
      put('combine', { x, z, y: groundYcpu(p, x, z), basis: basis(hx, hz), yaw: Math.atan2(hx, hz), dist: s }, f, { paint: h01(f.id | 0, 37, p.seed), vx: hx * COMBINE.v, vz: hz * COMBINE.v });
    }
  }
  // ---------- windrowers: half of the standing-hay fields are being cut (hay.js cutterPlan) ----------
  {
    for (let qi = q0; qi <= q1; qi++) for (let qj = s0; qj <= s1; qj++) {
      for (const f of fieldsOfQuarterMemo(p, qi, qj)) {
        const pl = cutterPlan(p, f);
        if (!pl || dark) continue;
        const g = cutterAt(pl, t);
        if (!g) continue;
        const path = (s) => { const h = lineAt(pl, s); return h && (pl.alongX ? [h.along, h.c, h.ha, h.hc] : [h.c, h.along, h.hc, h.ha]); };
        const r = onPath(pathDetours(p, 'c' + f.id, path, pl.lis.length * pl.L, f), path, g.s);
        if (!r) continue;
        const [x, z, hx, hz] = r;
        if (Math.hypot(x - cx, z - cz) > RANGE) continue;
        put('cutter', { x, z, y: groundYcpu(p, x, z), basis: basis(hx, hz), yaw: Math.atan2(hx, hz), dist: g.s }, f, { paint: h01(f.id | 0, 29, p.seed), vx: hx * pl.v, vz: hz * pl.v, turn: !!g.turn });
      }
    }
  }
  // ---------- balers: in about a third of the windrowed hay fields (hay.js balerPlan; bales drop on its schedule) ----------
  {
    for (let qi = q0; qi <= q1; qi++) for (let qj = s0; qj <= s1; qj++) {
      for (const f of fieldsOfQuarterMemo(p, qi, qj)) {
        const pl = balerPlan(p, f);
        if (!pl) continue;
        put('baleField', null, f);
        if (dark) continue;
        const g = balerAt(pl, t), gt = balerAt(pl, t + 5.6 / BALER.v);
        if (!g || !gt) continue;
        const pos = (h) => (pl.alongX ? [h.along, h.c] : [h.c, h.along]);
        const hd = (h) => (pl.alongX ? [h.ha, h.hc] : [h.hc, h.ha]);
        if (Math.hypot(pos(g)[0] - cx, pos(g)[1] - cz) > RANGE) continue;
        const path = (s) => { const h = lineAt(pl, s); return h && [...pos(h), ...hd(h)]; }, ds = pathDetours(p, 'b' + f.id, path, pl.lis.length * pl.L, f);
        const [bx, bz] = onPath(ds, path, g.s) ?? pos(g), [tx, tz, thx, thz] = onPath(ds, path, gt.s) ?? [...pos(gt), ...hd(gt)];
        // the baler points at the tractor's hitch
        const dx = tx - bx, dz = tz - bz;
        put('baler', { x: bx, z: bz, y: groundYcpu(p, bx, bz), basis: basis(dx, dz), yaw: Math.atan2(dx, dz), dist: g.s }, f, {
          tractor: { x: tx, z: tz, y: groundYcpu(p, tx, tz), basis: basis(thx, thz), yaw: Math.atan2(thx, thz), dist: g.s + 5.6 },
          paintT: h01(f.id | 0, 19, p.seed), paintB: h01(f.id | 0, 23, p.seed), pl, g, vx: thx * BALER.v, vz: thz * BALER.v });
      }
    }
  }
  // ---------- aerial applicators: one plane in about 1.5% of canola fields, working a third of the time ----------
  if (p.sunElevation > 2) {
    const PR = 7000, V = 55, SW = 20, EXT = 70, H = 4.5; // m/s, swath, overrun past the field, height over the crop (UNVERIFIED)
    const q0p = Math.floor((cx - PR) / Q), q1p = Math.floor((cx + PR) / Q);
    const s0p = Math.floor((cz - PR) / Q), s1p = Math.floor((cz + PR) / Q);
    for (let qi = q0p; qi <= q1p; qi++) for (let qj = s0p; qj <= s1p; qj++) {
      if (Math.hypot((qi + 0.5) * Q - cx, (qj + 0.5) * Q - cz) > PR + Q) continue;
      for (const f of fieldsOfQuarterMemo(p, qi, qj)) {
        if (!f.whole || f.crop !== CANOLA || h01(f.id | 0, 11, p.seed) > 0.015) continue;
        // passes along the field's long side; the order skips m passes so every turn is a wide semicircle
        const ns = (f.z1 - f.z0) >= (f.x1 - f.x0);
        const c0 = ns ? f.x0 : f.z0, c1 = ns ? f.x1 : f.z1, a0 = (ns ? f.z0 : f.x0) - EXT, a1 = (ns ? f.z1 : f.x1) + EXT;
        const n = Math.floor((c1 - c0) / SW), m = 7;
        const order = [];
        for (let b = 0; b < n; b += 2 * m) for (let j = 0; j < m; j++) { if (b + j < n) order.push(b + j); if (b + j + m < n) order.push(b + j + m); }
        const cs = order.map((k) => c0 + (k + 0.5) * SW);
        const st = a1 - a0;
        let total = 0;
        const seg = cs.map((c, k) => { const r = k < cs.length - 1 ? Math.max(Math.abs(cs[k + 1] - c) / 2, 30) : 0; const L = st + Math.PI * r; total += L; return r; });
        const period = total / V / 0.33;
        const tl = fract1((t + h01(f.id | 0, 13, p.seed) * period) / period) * period;
        let sArc = tl * V;
        if (sArc >= total) continue;
        let k = 0;
        for (; k < cs.length; k++) { const L = st + Math.PI * seg[k]; if (sArc < L) break; sArc -= L; }
        if (k >= cs.length) continue;
        const fwd = k % 2 === 0, sg = fwd ? 1 : -1;
        let A, C, ha, hc, climb = 0, bank = 0, alt = H;
        if (sArc <= st) { A = fwd ? a0 + sArc : a1 - sArc; C = cs[k]; ha = sg; hc = 0; }
        else {
          const r = seg[k], th = (sArc - st) / r, dc = Math.sign(cs[k + 1] - cs[k]) || 1;
          A = (fwd ? a1 : a0) + sg * r * Math.sin(th); C = cs[k] + dc * (r - r * Math.cos(th));
          ha = sg * Math.cos(th); hc = dc * Math.sin(th);
          // the pull-up: climb out of the pass and dive back into the next, easing in and out (sin^2: level at both
          // ends, so neither the pitch nor the climb rate snaps where the turn begins)
          const up = Math.min(55, r * 0.7);
          alt = H + up * Math.sin(th) ** 2;
          climb = Math.atan2(up * Math.sin(2 * th), r);
          // bank toward the turn's center: right of the heading or left
          const rightA = ns ? -hc : hc, rightC = ns ? ha : -ha; // (right in a, c) = heading rotated
          const toCa = (fwd ? a1 : a0) - A, toCc = cs[k] + dc * r - C;
          const side = Math.sign(toCa * rightA + toCc * rightC) || 1;
          bank = side * Math.min(Math.atan2(V * V / r, 9.81), 1.1);
        }
        const x = ns ? C : A, z = ns ? A : C;
        if (Math.hypot(x - cx, z - cz) > PR) continue;
        const hx = ns ? hc : ha, hz = ns ? ha : hc;
        // over its field's ground, never down into a valley the turn swings over
        const fg = groundYcpu(p, (f.x0 + f.x1) / 2, (f.z0 + f.z1) / 2);
        const gAt = (xx, zz) => Math.max(groundYcpu(p, xx, zz), fg - 2), D = 1 / 120;
        const mm = { x, z, y: gAt(x, z) + 1.2 + alt, basis: basis(hx, hz, climb, bank) };
        // vertical speed: the climb plus the ground it follows (the sound moves the plane by it between snapshots)
        const vy = V * Math.tan(climb) + (gAt(x + hx * V * D, z + hz * V * D) - gAt(x - hx * V * D, z - hz * V * D)) / (2 * D);
        put('plane', mm, f, { yellow: h01(f.id | 0, 17, p.seed) < 0.6, vx: hx * V, vy, vz: hz * V, rpm: h01(f.id | 0, 31, p.seed) });
      }
    }
  }
}

// The driver's eye in each machine (main.js rides them like the cars: double-click one): machine-local (right, up,
// forward) of the seat, and the body's length for picking. Keys hold the type and field, stable while it works
const EYE = { combine: [[0, 3.3, -2.55], 12], sprayer: [[0, 3.2, 2.6], 9], cutter: [[0, 2.95, 0.65], 7], baler: [[0, 2.8, -0.8], 9], plane: [[0, 1.35, 0.9], 10] };
export function machineEyes(p, t, cx, cz, R) {
  const out = [];
  machinesAround(p, t, cx, cz, (type, m, f, x) => {
    const e = EYE[type];
    if (!e) return;
    const at = type === 'baler' ? x.tractor : m; // the baler's driver sits in the tractor
    if (Math.hypot(at.x - cx, at.z - cz) > R) return;
    const [[lx, ly, lz], len] = e, { R: r, U, F } = at.basis;
    out.push({ key: `m${type}${f.id}`, x: at.x + r[0] * lx + U[0] * ly + F[0] * lz, y: at.y + r[1] * lx + U[1] * ly + F[1] * lz,
      z: at.z + r[2] * lx + U[2] * ly + F[2] * lz, hx: F[0], hz: F[2], len });
  });
  return out;
}

export function createMachinery(u) {
  const group = new THREE.Group();
  // ---------- box parts: (x, y, z, _), (sx, sy, sz, kind), (r, g, b, _), right, up (the part's basis) ----------
  const pa = [0, 1, 2, 3, 4].map(() => attributeArray(MAXP, 'vec4'));
  const [p0, p1, p2, p3, p4] = pa.map((a) => storage(a.value, 'vec4', MAXP).toReadOnly().element(instanceIndex));
  const boxMat = new THREE.MeshBasicNodeMaterial();
  boxMat.alphaToCoverage = true;
  {
    const q = positionGeometry;
    const kind = p1.w; // 0 plain, 1 glass, 2 boom truss, 3 tank (rounded)
    const dist = length(p0.xyz.sub(cameraPosition));
    const wpp = dist.mul(2).div(cameraProjectionMatrix.element(1).y.mul(screenSize.y));
    const sz = max(p1.xyz, vec3(wpp.mul(1.1))); // thin parts never below a pixel
    // tank: the top corners pulled in (a rounded drum along z)
    const isTank = step(2.5, kind).mul(step(kind, 3.5));
    const yu = q.y.add(0.5);
    const lx = q.x.mul(mix(float(1), float(0.7), isTank.mul(smoothstep(0.6, 1, yu)).mul(abs(q.x).mul(2))));
    const ly = q.y.mul(mix(float(1), float(0.85), isTank.mul(smoothstep(0.3, 0.5, abs(q.x)))));
    // taper (p2.w): the -z end shrinks to this share across and up, the top line kept (a tail boom)
    const tk = mix(p2.w, float(1), q.z.add(0.5));
    const local = vec3(lx.mul(tk), float(0.5).sub(float(0.5).sub(ly).mul(tk)), q.z).mul(sz);
    const Rv = p3.xyz, Uv = p4.xyz, Fv = cross(Rv, Uv);
    boxMat.positionNode = p0.xyz.add(Rv.mul(local.x)).add(Uv.mul(local.y)).add(Fv.mul(local.z));
    // thin parts keep their real share of the pixel they are widened to (the median of the three axis ratios: a rod
    // thins, a plate seen face on keeps its strength); at full strength a 6 cm boom 500 m off drew seven times its width.
    // (packed into vS's w: one more varying broke the pipeline, and with it every pass after it, the crops among them)
    const rt = p1.xyz.div(sz);
    const vQ = varying(q), vK = varying(kind), vC = varying(p2.xyz), vS = varying(vec4(p1.xyz, max(min(rt.x, rt.y), min(max(rt.x, rt.y), rt.z))));
    boxMat.opacityNode = vS.w.mul(1.3).min(1);
    boxMat.colorNode = Fn(() => {
      const p = positionWorld;
      const nF = normalize(cross(dFdx(p), dFdy(p)));
      const N = select(dot(nF, cameraPosition.sub(p)).lessThan(0), nF.negate(), nF);
      const glass = step(0.5, vK).mul(step(vK, 1.5));
      const boom = step(1.5, vK).mul(step(vK, 2.5));
      // boom truss: diagonal lacing along its length, read as lighter steel against the dark gaps
      const along = vQ.x.mul(vS.x).div(max(vS.y, 0.1));
      const lace = step(0.75, abs(fract(along.add(vQ.y)).sub(0.5)).mul(2)).max(step(0.42, abs(vQ.y)));
      let col = vC.mul(mix(float(1), mix(float(0.35), float(1), lace), boom));
      // glass: dark, the sky's light catching it toward grazing; the four corner posts left in paint
      const post = step(0.44, abs(vQ.x)).mul(step(0.44, abs(vQ.z)));
      const graze = float(1).sub(abs(dot(N, normalize(cameraPosition.sub(p))))).pow(3);
      const glassC = mix(vec3(0.04, 0.05, 0.06), vec3(0.3, 0.34, 0.4), graze.mul(0.6));
      col = mix(col, glassC, glass.mul(float(1).sub(post)));
      // a propeller's blur (kind 4): a round disc, every third pixel, so the sky shows through it
      If(vK.greaterThan(3.5), () => {
        const st = floor(screenCoordinate.x).add(floor(screenCoordinate.y).mul(2)).mod(3);
        If(length(vQ.xy).greaterThan(0.5).or(st.greaterThan(0.5)), () => { Discard(); });
      });
      return shade(u, col, N, p);
    })();
  }
  const boxes = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1, 1, 4, 1), boxMat);
  boxes.name = 'machine-parts';

  // ---------- wheels: (x, y, z, yaw), (radius, width, spin, _) ----------
  const wa = [0, 1].map(() => attributeArray(MAXW, 'vec4'));
  const [w0, w1] = wa.map((a) => storage(a.value, 'vec4', MAXW).toReadOnly().element(instanceIndex));
  const wheelMat = new THREE.MeshBasicNodeMaterial();
  {
    const q = positionGeometry; // cylinder along y, radius 1, height 1
    const cs = cos(w1.z), ss = sin(w1.z);
    // spin about the axle (local y before the axle is laid across: x and z rotate)
    const rx = q.x.mul(cs).sub(q.z.mul(ss)), rz = q.x.mul(ss).add(q.z.mul(cs));
    const local = vec3(q.y.mul(w1.y), rx.mul(w1.x), rz.mul(w1.x)); // axle along x
    const c = cos(w0.w), s = sin(w0.w);
    wheelMat.positionNode = w0.xyz.add(vec3(local.x.mul(c).add(local.z.mul(s)), local.y, local.z.mul(c).sub(local.x.mul(s))));
    const vQ = varying(q);
    wheelMat.colorNode = Fn(() => {
      const p = positionWorld;
      const nF = normalize(cross(dFdx(p), dFdy(p)));
      const N = select(dot(nF, cameraPosition.sub(p)).lessThan(0), nF.negate(), nF);
      const r = length(vQ.xz);
      const hub = step(r, 0.45).mul(step(0.45, abs(vQ.y))); // the rim on the faces
      const lug = step(0.5, fract(atan(vQ.z, vQ.x).mul(28 / (2 * Math.PI)))).mul(step(0.97, r)); // tread lugs
      const col = mix(mix(vec3(0.035), vec3(0.06), lug), vec3(0.55, 0.55, 0.5), hub);
      return shade(u, col, N, p);
    })();
  }
  const wheels = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 20, 1), wheelMat);
  wheels.name = 'machine-wheels';
  for (const m of [boxes, wheels]) { m.frustumCulled = false; m.count = 0; group.add(m); }

  // ---------- CPU layout ----------
  let np = 0, nw = 0, P0, P1, P2, P3, P4, W0, W1;
  // a part at machine-local (right, up, forward) offset, size (across, up, along), kind, color
  // fr: the part's own frame in machine-local axes, [right, up] (a tilted feederhouse, a turning reel spoke)
  function part(m, lx, ly, lz, sx, sy, sz, kind, col, taper = 1, fr = null) {
    if (np >= MAXP) return;
    const i = np * 4, { R, U, F } = m.basis;
    P0[i] = m.x + R[0] * lx + U[0] * ly + F[0] * lz; P0[i + 1] = m.y + R[1] * lx + U[1] * ly + F[1] * lz;
    P0[i + 2] = m.z + R[2] * lx + U[2] * ly + F[2] * lz;
    const toW = (v) => [0, 1, 2].map((k) => R[k] * v[0] + U[k] * v[1] + F[k] * v[2]);
    const [Rp, Up] = fr ? fr.map(toW) : [R, U];
    P3[i] = Rp[0]; P3[i + 1] = Rp[1]; P3[i + 2] = Rp[2]; P4[i] = Up[0]; P4[i + 1] = Up[1]; P4[i + 2] = Up[2];
    P1[i] = sx; P1[i + 1] = sy; P1[i + 2] = sz; P1[i + 3] = kind;
    P2[i] = col[0]; P2[i + 1] = col[1]; P2[i + 2] = col[2]; P2[i + 3] = taper;
    np++;
  }
  function wheel(m, lx, lz, R, W) {
    if (nw >= MAXW) return;
    const i = nw * 4, c = Math.cos(m.yaw), s = Math.sin(m.yaw);
    W0[i] = m.x + lx * c + lz * s; W0[i + 1] = m.y + R; W0[i + 2] = m.z + lz * c - lx * s; W0[i + 3] = m.yaw;
    W1[i] = R; W1[i + 1] = W; W1[i + 2] = -m.dist / R; W1[i + 3] = 0;
    nw++;
  }

  // the sprayer (docs/research/machinery/sprayer.md: Deere R4045 / Case Patriot 4440 class, rear boom, cab forward),
  // built along +z from the middle of its 4.30 m wheelbase, wheels on the tramline pair GAUGE (3.05 m, its narrowest
  // tread) apart. What reads as a sprayer: stilts (1.45 m of daylight under the frame, tall narrow 2.0 m tires), a
  // tall glass cab at the front (roof 3.92 m), a big rounded stainless tank in the middle (top 3.56 m), and the boom: a
  // 36.6 m truss behind it, nozzles ~0.55 m over the canola, the wings bouncing a little (Deere: tips within 25 cm 95%
  // of the time). Truss depths and the wing split (3.0 center, 8.0 inner, 5.5 outer, 3.3 tip a side) are UNVERIFIED.
  const SPRAYER = { R: 1.0, W: 0.4, base: 4.3, frame: 1.45, boomY: 1.75, boomZ: -4.55 };
  // body, trim (frame, legs, rims), boom: green and yellow with a dark carbon boom, red and black with a galvanized
  // boom, blue and white, white and gray (generic; linear albedo as the combine's)
  const SPRAY_LIVERY = [[[0.03, 0.14, 0.02], [0.6, 0.45, 0.02], [0.05, 0.05, 0.055]], [[0.3, 0.015, 0.015], [0.04, 0.04, 0.04], [0.5, 0.5, 0.48]],
    [[0.02, 0.07, 0.25], [0.7, 0.7, 0.68], [0.45, 0.46, 0.46]], [[0.72, 0.72, 0.7], [0.1, 0.1, 0.11], [0.5, 0.5, 0.48]]];
  const WING = [[8.0, 0.55], [5.5, 0.38], [3.3, 0.22]]; // a wing's fold sections: length, truss depth
  function sprayer(m, [paint, trim, boomC], t, near) {
    const { R, W, base, frame, boomY, boomZ } = SPRAYER, half = GAUGE / 2, zf = base / 2, steel = [0.72, 0.73, 0.74], dark = [0.05, 0.05, 0.05];
    const ft = frame + 0.5; // frame top
    for (const [lx, lz] of [[-half, zf], [half, zf], [-half, -zf], [half, -zf]]) {
      wheel(m, lx, lz, R, W);
      const sg = Math.sign(lx);
      part(m, lx + sg * 0.3, R, lz, 0.16, 0.42, 0.42, 0, trim); // the planetary hub, outboard
      // dual struts from the hub up to the axle beam (the air-ride legs), a cylinder between them
      for (const dz of [-0.17, 0.17]) part(m, lx + sg * 0.05, (R + ft) / 2 + 0.25, lz + dz, 0.16, ft - R + 0.5, 0.12, 0, trim);
      part(m, lx + sg * 0.05, (R + ft) / 2 + 0.2, lz, 0.1, ft - R, 0.1, 0, steel);
      part(m, lx, R + 0.62, lz, 0.5, 0.18, 0.62, 0, trim); // the motor housing over the tire
    }
    for (const lz of [zf, -zf]) part(m, 0, ft - 0.12, lz, GAUGE + 0.1, 0.24, 0.3, 0, trim); // axle beams
    part(m, 0, frame + 0.25, 0.2, 1.0, 0.5, base + 3.0, 0, trim); // main frame, underside at 1.45 m
    // crop dividers ahead of the front tires: cones pointing forward
    for (const sg of [-1, 1]) part(m, sg * half, 0.62, zf + 0.75, 0.32, 0.8, 0.9, 0, paint, 0.25, [[-1, 0, 0], [0, 1, 0]]);
    // the cab: floor 2.25, nearly all glass, roof 3.92; a platform round it, the ladder on the left, mirrors on arms
    const cz = zf + 0.25;
    part(m, 0, 2.08, cz, 1.95, 0.36, 2.0, 0, paint); // cab base
    part(m, 0, 3.05, cz, 1.95, 1.58, 2.0, 1, paint); // glass, corner posts in paint
    part(m, 0, 3.88, cz, 2.12, 0.1, 2.2, 0, paint); // roof
    part(m, 0, 3.97, cz - 0.3, 0.26, 0.1, 0.26, 0, [0.85, 0.85, 0.82]); // GPS dome
    part(m, 0, 3.8, cz + 1.05, 1.7, 0.08, 0.08, 0, [0.85, 0.85, 0.8]); // work-light bar
    part(m, 0.8, 4.0, cz - 0.8, 0.15, 0.15, 0.15, 0, [0.9, 0.45, 0.05]); // amber beacon
    part(m, 0, 2.2, cz - 0.3, 2.6, 0.06, 2.9, 0, dark); // platform
    part(m, -1.35, 2.75, cz - 0.3, 0.04, 0.04, 2.9, 0, trim); // handrail
    part(m, -1.4, 1.38, cz + 0.6, 0.5, 1.7, 0.06, 2, dark, 1, [[0, 0, 1], [0, 1, 0]]); // ladder (rungs: the truss lace)
    for (const sg of [-1, 1]) {
      part(m, sg * 1.15, 3.0, cz + 0.95, 0.35, 0.03, 0.03, 0, dark); // mirror arm, below the eye
      part(m, sg * 1.33, 2.9, cz + 0.95, 0.05, 0.28, 0.16, 0, dark); // mirror
    }
    // the product tank (4 542 L stainless, top 3.56 m) in the middle, the rinse tank beside the cab, the side-fill
    // station and its inductor low on the left
    part(m, 0, 2.76, -0.05, 1.9, 1.6, 2.7, 3, steel);
    part(m, 0, 3.6, -0.05, 0.5, 0.1, 0.5, 0, steel.map((c) => c * 0.8)); // fill lid
    part(m, 0.62, 3.0, cz - 1.25, 0.6, 1.9, 0.5, 3, [0.82, 0.82, 0.8]); // rinse tank (to 3.96 m)
    part(m, -0.75, 1.75, -0.4, 0.4, 0.45, 0.45, 0, steel.map((c) => c * 0.7)); // inductor on the frame's side (the gap under it stays open)
    // engine hood behind the tank (Case: rear engine), its radiator screen at the back, the stack
    part(m, 0, 2.35, -2.15, 2.0, 0.8, 1.8, 0, paint, 0.85);
    part(m, 0, 2.32, -3.07, 1.7, 0.7, 0.04, 0, dark);
    part(m, 0.75, 3.05, -1.7, 0.12, 0.9, 0.12, 0, dark); // exhaust stack to ~3.4 m
    // boom cradles on the frame's sides (the wings rest in them folded)
    for (const sg of [-1, 1]) for (const z of [1.6, -1.3]) part(m, sg * 1.25, 2.7, z, 0.12, 1.5, 0.12, 0, trim);
    // the lift: parallel links from the rear frame down to the center rack
    for (const sg of [-1, 1]) for (const dy of [0, 0.55]) {
      const a = [0, boomY + 0.15 + dy - (frame + 0.2 + dy), boomZ + 0.25 - (-zf - 0.6)], l = Math.hypot(a[1], a[2]);
      part(m, sg * 0.45, (boomY + 0.15 + frame + 0.2) / 2 + dy, (boomZ + 0.25 - zf - 0.6) / 2, 0.1, 0.1, l, 0, trim, 1, [[1, 0, 0], [0, a[2] / l, -a[1] / l]]);
    }
    // the boom: a triangular truss (a top chord over two bottom chords) in fold sections, stepping shallower toward
    // the tips; each wing rolls about its hinge at the center section's end with the bounce (sprayer.md 9,
    // UNVERIFIED frequencies). Within 350 m the chords and the lacing; beyond, one laced slab per section
    const bw = 0.36, nearB = near < 350;
    const truss = (x0, x1, d, roll, pivot) => { // a section from x0 to x1 (machine x), depth d, rolled about pivot
      const c = Math.cos(roll), sn = Math.sin(roll), rot = (x, y) => [pivot + (x - pivot) * c - (y - boomY) * sn, boomY + (x - pivot) * sn + (y - boomY) * c];
      const fr = (ux, uy) => [[c * ux - sn * uy, sn * ux + c * uy, 0]];
      const L = Math.abs(x1 - x0), xm = (x0 + x1) / 2, R0 = [[c, sn, 0], [-sn, c, 0]];
      const put = (x, y, z, sx, sy, sz, kind, col, frame = R0) => { const [px, py] = rot(x, y); part(m, px, py, z, sx, sy, sz, kind, col, 1, frame); };
      if (!nearB) { put(xm, boomY + d / 2, boomZ, L, d, bw * 0.6, 2, boomC); return; }
      put(xm, boomY + d, boomZ, L, 0.08, 0.08, 0, boomC); // top chord
      for (const dz of [-bw / 2, bw / 2]) put(xm, boomY, boomZ + dz, L, 0.06, 0.06, 0, boomC); // bottom chords
      put(xm, boomY - 0.08, boomZ + bw / 2 - 0.02, L, 0.035, 0.035, 0, [0.6, 0.6, 0.6]); // the spray pipe
      // the lacing: diagonals zigzagging up both sloped faces, about one per depth
      const n = Math.max(2, Math.round(L / Math.max(d * 1.4, 0.5))), dx = L / n, x = Math.min(x0, x1);
      for (const dz of [-bw / 2, bw / 2]) {
        const sl = Math.hypot(d, dz); // the face's slant height
        for (let k = 0; k < n; k++) {
          const s = k % 2 ? 1 : -1, len = Math.hypot(dx, sl), ux = (s * dx) / len, uy = d / len, uz = -dz / len;
          // the diagonal's own frame: up along it, right square to it in the face
          const up = [c * ux - sn * uy, sn * ux + c * uy, uz], rl = Math.hypot(up[1], up[0]) || 1;
          put(x + (k + 0.5) * dx, boomY + d / 2, boomZ + dz / 2, 0.03, len, 0.03, 0, boomC, [[up[1] / rl, -up[0] / rl, 0], up]);
        }
      }
      if (near < 80) for (let k = 0; k < Math.floor(L / 0.508); k++) put(x + (k + 0.5) * 0.508, boomY - 0.15, boomZ + bw / 2 - 0.02, 0.025, 0.12, 0.025, 0, [0.45, 0.45, 0.43]); // nozzle bodies, 20 in
    };
    const ph = m.dist * 0.37; // the bounce runs on the ground covered (the wheels feel the ground, not the clock)
    truss(-1.5, 1.5, 0.6, 0, 0);
    part(m, 0, boomY + 0.55, boomZ + 0.1, 1.6, 1.0, 0.25, 0, trim); // center rack
    for (const sg of [-1, 1]) {
      const tip = 0.12 * (0.6 * Math.sin(ph * 4.4 + sg * 0.3) + 0.4 * Math.sin(ph * 8.2 + 1.7)) - 0.04 * sg * Math.sin(ph * 2.5);
      const roll = (sg * tip) / 16.8;
      let x = 1.5;
      for (const [len, d] of WING) {
        truss(sg * x, sg * (x + len), d, roll, sg * 1.5);
        if (nearB) { const c = Math.cos(roll), sn = Math.sin(roll), px = sg * 1.5 + (sg * x - sg * 1.5) * c; part(m, px, boomY + d / 2 + (sg * x - sg * 1.5) * sn, boomZ, 0.08, d, bw, 0, boomC.map((v) => v * 0.7), 1, [[c, sn, 0], [-sn, c, 0]]); } // hinge
        x += len;
      }
    }
  }

  // the aerial applicator (Air Tractor class: 15.9 m span, 10.2 m long, OPENED), built along +z, low wing
  function plane(m, paint) {
    const dark = [0.12, 0.12, 0.13];
    // the fuselage full depth from the cowl back past the cockpit, then a boom tapering to the tail, its top line
    // straight and its belly rising (one box to the fin read as a flying crate); the canopy stands up behind the hopper
    part(m, 0, 0, 2.3, 1.25, 1.5, 3.6, 0, paint); // fuselage: engine, hopper, cockpit
    part(m, 0, 0, -2.35, 1.25, 1.5, 5.7, 0, paint, 0.32); // tail boom
    part(m, 0, 0.05, 4.4, 1.15, 1.25, 1.2, 0, dark); // cowling
    part(m, 0, 1.08, 1.0, 0.85, 0.75, 1.5, 1, paint); // canopy glass
    part(m, 0, -0.55, 0.9, 15.85, 0.22, 2.1, 0, paint); // wing
    part(m, 0, -0.75, -0.25, 13.5, 0.06, 0.06, 0, dark); // spray boom under the trailing edge
    part(m, 0, 0.45, -4.75, 5.4, 0.12, 1.3, 0, paint); // tailplane
    part(m, 0, 1.45, -4.85, 0.12, 1.4, 1.5, 0, paint); // fin
    part(m, 0, 0.05, 5.05, 2.7, 2.7, 0.03, 4, [0.2, 0.2, 0.2]); // the propeller's blur, a stippled disc
    for (const sx of [-1.3, 1.3]) {
      part(m, sx, -1.25, 2.4, 0.18, 1.3, 0.35, 0, dark); // landing gear legs
      part(m, sx, -1.95, 2.4, 0.24, 0.62, 0.62, 0, dark); // and their tires
    }
  }

  // a row-crop tractor (~175 hp: 2.79 m wheelbase, 3.2 m tall, lane 2 SNIPPET) and a round baler behind it
  function tractor(m, paint) {
    const dark = [0.1, 0.1, 0.1];
    for (const sx of [-0.98, 0.98]) { wheel(m, sx, -1.1, 0.95, 0.55); wheel(m, sx, 1.7, 0.6, 0.38); }
    part(m, 0, 1.15, 0.9, 1.0, 1.05, 2.5, 0, paint); // hood
    part(m, 0, 0.9, -0.4, 1.1, 0.6, 1.6, 0, dark); // transmission
    // the cab as the sprayer's: a painted lower body to the fenders, glass above it on every side (glass only at the
    // sides, recessed front and back, read as a yellow box with one window)
    part(m, 0, 1.75, -0.95, 1.55, 0.5, 1.6, 0, paint); // cab body
    part(m, 0, 2.51, -0.95, 1.6, 1.12, 1.65, 1, paint); // cab glass, corner posts in paint
    part(m, 0, 3.13, -0.95, 1.75, 0.12, 1.85, 0, [0.85, 0.85, 0.82]); // roof
    for (const sx of [-0.98, 0.98]) part(m, sx, 1.85, -1.1, 0.6, 0.12, 1.5, 0, paint); // rear fenders
    part(m, 0.35, 2.3, 1.6, 0.1, 1.2, 0.1, 0, dark); // exhaust stack
  }
  function baler(m, paint) {
    const dark = [0.1, 0.1, 0.1];
    for (const sx of [-1.3, 1.3]) wheel(m, sx, -0.2, 0.48, 0.32);
    part(m, 0, 1.55, -0.1, 2.4, 2.15, 2.5, 3, paint); // the chamber, rounded on top
    part(m, 0, 0.45, 1.35, 2.3, 0.35, 0.6, 0, dark); // pickup
    part(m, 0, 1.0, 2.6, 0.18, 0.18, 2.4, 0, dark); // tongue
  }

  // a self-propelled windrower with a 9 m draper header (lane 2: 40 ft headers are 12.2 m; hay drapers ~9 m, AUTO to
  // match the windrow spacing), the cab high over the drive wheels, rear casters
  function windrower(m, paint) {
    const dark = [0.1, 0.1, 0.1];
    for (const sx of [-1.25, 1.25]) { wheel(m, sx, 0.6, 0.85, 0.5); wheel(m, sx * 0.9, -2.6, 0.42, 0.25); }
    part(m, 0, 1.35, -0.8, 1.9, 1.1, 3.4, 0, paint); // the body over the engine
    part(m, 0, 1.95, 0.5, 1.7, 0.4, 1.7, 0, paint); // cab body
    part(m, 0, 2.72, 0.5, 1.75, 1.25, 1.75, 1, paint); // cab glass on every side, corner posts in paint
    part(m, 0, 3.4, 0.5, 1.95, 0.1, 1.95, 0, [0.85, 0.85, 0.82]); // roof
    part(m, 0, 0.55, 2.6, 9.1, 0.75, 1.3, 0, paint); // the draper header
    part(m, 0, 0.95, 3.15, 9.0, 0.15, 0.25, 0, dark); // the reel bar
  }

  // A combine (docs/research/machinery/combine.md; Deere S7 / Case IH 9250 / Lexion 8800 class) with a 12.2 m draper
  // header, built from the cutterbar (the plan's point, where the cut is) back along -z. Drive tires 900/60R38
  // (2.05 m) on a ~3.0 m tread, steer tires 710/60R30 (1.65 m), wheelbase ~4.4 m (ESTIMATE), cab roof 4.0 m, the
  // grain tank behind the cab, the unloading auger folded along the left side, the engine and its rotary air screen
  // at the back, the residue spreader under the rear hood. What turns: the reel (5 bats, 1.65 m, its tips ~10%
  // faster than the ground), the rotary screen (~40 rpm), the spreader discs (~300 rpm: a blur), the wheels.
  // Liveries are generic (green with yellow, red with black, yellow with gray, lime with white).
  // (linear albedo: the research's hex paints, x0.6-0.7 for a weathered gloss that shade() lights at ~1x)
  const LIVERY = [[[0.03, 0.14, 0.02], [0.6, 0.45, 0.02]], [[0.3, 0.015, 0.015], [0.04, 0.04, 0.04]],
    [[0.55, 0.36, 0.02], [0.22, 0.22, 0.22]], [[0.28, 0.34, 0.025], [0.6, 0.6, 0.58]]];
  function combine(m, livery, t, near) {
    const [paint, trim] = livery, dark = [0.05, 0.05, 0.05], steel = [0.35, 0.35, 0.34], W = COMBINE.W;
    const radial = (a) => [[1, 0, 0], [0, Math.cos(a), Math.sin(a)]]; // a part's frame turned about the machine's x
    // header: the draper deck, its back wall and top beam, the end dividers, three reel arms
    part(m, 0, 0.14, -0.5, W, 0.12, 1.0, 0, [0.07, 0.08, 0.1]); // draper belts
    part(m, 0, 0.55, -1.05, W, 0.85, 0.14, 0, paint); // back wall
    part(m, 0, 1.08, -1.0, W, 0.2, 0.3, 0, paint); // top beam
    for (const sg of [-1, 1]) {
      part(m, sg * (W / 2 - 0.04), 0.45, -0.45, 0.08, 0.75, 1.3, 0, paint); // end sheet
      part(m, sg * (W / 2 - 0.04), 0.2, 0.45, 0.08, 0.3, 0.7, 0, trim, 0.4); // crop divider point
    }
    const reelY = 1.3, reelZ = 0.25, reelR = 0.82;
    for (const x of [-W / 2 + 0.1, 0, W / 2 - 0.1]) part(m, x, 1.2, -0.38, 0.12, 0.12, 1.3, 0, paint); // reel arms
    // the reel: a center tube, five bats, five spiders of five spokes; within 600 m (the arms and the beam beyond)
    if (near < 600) {
      const th = -m.dist * 1.1 / reelR; // the bats' tips sweep the crop back a little faster than the ground goes by
      part(m, 0, reelY, reelZ, W - 0.3, 0.16, 0.16, 0, paint);
      for (let i = 0; i < 5; i++) {
        const a = th + (i * 2 * Math.PI) / 5, cy = Math.cos(a), sz = Math.sin(a);
        part(m, 0, reelY + reelR * cy, reelZ + reelR * sz, W - 0.3, 0.06, 0.06, 0, trim); // bat
        part(m, 0, reelY + (reelR + 0.13) * cy, reelZ + (reelR + 0.13) * sz, W - 0.3, 0.26, 0.012, 2, dark, 1, radial(a)); // its tines
        for (const x of [-W / 2 + 0.2, -W / 4, 0, W / 4, W / 2 - 0.2]) part(m, x, reelY + reelR * 0.5 * cy, reelZ + reelR * 0.5 * sz, 0.05, reelR, 0.05, 0, paint, 1, radial(a));
      }
    }
    // feederhouse: from the header's back up to the body at ~31 deg
    const fd = [0, 1.15, 1.9], fl = Math.hypot(1.15, 1.9);
    part(m, 0, 1.13, -1.95, 1.4, 0.85, fl + 0.2, 0, paint, 1, [[1, 0, 0], [0, fd[2] / fl, fd[1] / fl]]);
    // tires: drive 2.05 m on the front axle, steer 1.65 m behind
    for (const sg of [-1, 1]) { wheel(m, sg * 1.5, -3.4, 1.02, 0.9); wheel(m, sg * 1.6, -7.8, 0.83, 0.71); }
    part(m, 0, 0.95, -7.8, 3.0, 0.22, 0.28, 0, dark); // steer axle
    // body: the separator housing between the tires, the upper sides, the platform and cab over the feederhouse
    part(m, 0, 1.6, -5.9, 2.3, 1.7, 5.8, 0, paint);
    part(m, 0, 2.75, -6.2, 3.25, 1.1, 5.0, 0, paint);
    for (const sg of [-1, 1]) part(m, sg * 1.5, 2.1, -3.4, 1.0, 0.12, 2.2, 0, paint); // fenders over the drive tires
    part(m, 0, 2.05, -2.75, 3.3, 0.1, 2.3, 0, dark); // platform
    part(m, -1.75, 1.15, -2.3, 0.5, 1.9, 0.07, 2, dark); // ladder
    part(m, 0, 2.4, -2.75, 1.9, 0.55, 1.9, 0, paint); // cab body
    part(m, 0, 3.2, -2.75, 1.95, 1.1, 1.95, 1, paint); // cab glass, posts in paint
    part(m, 0, 3.84, -2.75, 2.15, 0.16, 2.2, 0, trim); // roof
    part(m, 0, 3.76, -1.62, 1.7, 0.09, 0.08, 0, [0.85, 0.85, 0.8]); // work-light bar
    part(m, 0.75, 4.0, -3.3, 0.16, 0.16, 0.16, 0, [0.9, 0.45, 0.05]); // amber beacon
    // grain tank, its folding extensions a touch lighter, the unloading auger folded along the left with its spout
    part(m, 0, 3.6, -5.1, 3.1, 0.95, 3.1, 0, paint);
    part(m, 0, 4.12, -5.1, 3.3, 0.12, 3.3, 0, paint.map((c) => c * 1.15));
    part(m, -1.8, 3.85, -4.3, 0.4, 0.4, 7.4, 0, paint);
    part(m, -1.8, 3.55, -0.55, 0.36, 0.55, 0.36, 0, dark);
    // engine deck, stack, the rotary air screen on the left (a spoked screen disc turning ~40 rpm)
    part(m, 0, 3.55, -7.7, 2.7, 0.6, 1.9, 0, paint);
    part(m, 0.95, 4.35, -7.3, 0.16, 1.0, 0.16, 0, dark); // exhaust stack
    part(m, -1.38, 3.3, -7.7, 1.0, 1.0, 0.05, 4, [0.12, 0.12, 0.12], 1, [[0, 0, 1], [0, 1, 0]]); // screen (stippled disc)
    if (near < 600) {
      const a0 = t * 40 / 60 * 2 * Math.PI;
      for (let i = 0; i < 4; i++) { const a = a0 + (i * Math.PI) / 4; part(m, -1.42, 3.3, -7.7, 0.04, 0.95, 0.06, 0, steel, 1, [[1, 0, 0], [0, Math.cos(a), Math.sin(a)]]); }
    }
    // rear hood over the chopper, and the two spreader discs under it (a blur at ~300 rpm)
    part(m, 0, 1.85, -9.05, 2.5, 1.3, 1.0, 0, paint, 0.85);
    for (const sg of [-1, 1]) part(m, sg * 0.6, 1.05, -9.4, 0.95, 0.95, 0.04, 4, steel, 1, [[1, 0, 0], [0, 0, 1]]);
  }

  const stats = { sprayers: 0, planes: 0, balers: 0, cutters: 0, combines: 0, parts: 0, near: null, nearPlane: null }; // near: the closest machine [x, z, yaw deg], for cameras
  const PAINTS = [[0.55, 0.12, 0.08], [0.07, 0.17, 0.07], [0.78, 0.62, 0.12], [0.8, 0.8, 0.78]]; // red, green, yellow, white (generic)
  function follow(camera, p, t) {
    group.visible = p.machinery > 0.5;
    if (!group.visible) return;
    [P0, P1, P2, P3, P4] = pa.map((a) => a.value.array); W0 = wa[0].value.array; W1 = wa[1].value.array;
    np = 0; nw = 0;
    const cx = camera.position.x, cz = camera.position.z, n = { sprayer: 0, cutter: 0, baler: 0, plane: 0, combine: 0 };
    let nd = Infinity, npd = Infinity, nbf = Infinity;
    stats.near = null; stats.nearPlane = null; stats.baleField = null;
    const paint = (h, k = PAINTS.length) => PAINTS[Math.floor(h * k)];
    machinesAround(p, t, cx, cz, (type, m, f, x) => {
      if (type === 'baleField') {
        const fd = Math.hypot((f.x0 + f.x1) / 2 - cx, (f.z0 + f.z1) / 2 - cz);
        if (fd < nbf) { nbf = fd; stats.baleField = [Math.round((f.x0 + f.x1) / 2), Math.round((f.z0 + f.z1) / 2)]; }
        return;
      }
      n[type]++;
      const d = Math.hypot(m.x - cx, m.z - cz);
      if (type === 'plane') {
        plane(m, x.yellow ? [0.86, 0.7, 0.12] : [0.86, 0.86, 0.84]); // yellow or white
        if (d < npd) { npd = d; stats.nearPlane = [Math.round(m.x), Math.round(m.y), Math.round(m.z)]; }
        return;
      }
      if (type === 'combine') combine(m, LIVERY[Math.floor(x.paint * LIVERY.length)], t, d);
      else if (type === 'sprayer') sprayer(m, SPRAY_LIVERY[Math.floor(x.paint * SPRAY_LIVERY.length)], t, d);
      else if (type === 'cutter') windrower(m, paint(x.paint, 3));
      else { tractor(x.tractor, paint(x.paintT, 3)); baler(m, paint(x.paintB, 3)); }
      if (d < nd) { nd = d; stats.near = [Math.round(m.x), Math.round(m.z), Math.round(m.yaw * 180 / Math.PI)]; }
    });
    stats.sprayers = n.sprayer; stats.combines = n.combine; stats.cutters = n.cutter; stats.balers = n.baler; stats.planes = n.plane;
    for (const a of [...pa, ...wa]) a.value.needsUpdate = true;
    boxes.count = np; wheels.count = nw;
    stats.parts = np;
  }
  function dispose() { for (const m of [boxes, wheels]) { m.geometry.dispose(); m.material.dispose(); } }
  return { group, follow, dispose, stats };
}
