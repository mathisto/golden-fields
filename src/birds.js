// Birds over the fields (docs/research/birds/SYNTHESIS.md): a field, not agents. World-anchored cells around the
// camera hash to a soaring Swainson's hawk, a few barn swallows darting low, or a July blackbird flock; every bird's
// position, heading, bank and wingbeat is a closed-form function of time, written per frame by the CPU (a few
// hundred birds) and shaped in the vertex shader from one small template: body, tail (forked for swallows) and two
// wings hinged in two segments. Below ~1.5 px a bird is drawn at 1.5 px with its opacity cut by its true coverage.
import * as THREE from 'three/webgpu';
import {
  float, vec3, sin, cos, max, min, abs, mix, select, step, smoothstep, normalize, cross, dot, dFdx, dFdy, Fn,
  varying, attributeArray, storage, instanceIndex, positionGeometry, positionWorld, cameraPosition, length,
  cameraProjectionMatrix, screenSize,
} from 'three/tsl';
import { shade } from './light.js';
import { groundYcpu } from './road.js';
import { fieldsOfQuarterMemo, Q } from './landcover.js';
import { balerPlan, balerAt, cutterPlan, cutterAt } from './hay.js';
import { listSloughs } from './slough.js';

const MAXB = 1024;
const TAU = Math.PI * 2, G = 9.81;
const HAWK = 0, SWALLOW = 1, BLACKBIRD = 2, GULL = 3, DUCK = 4;
// per kind: wingspan (m, lane 1 OPENED), body length scale, wing chord scale, tail fork
const KIND = [
  { span: 1.27, body: 0.78, chord: 1.9, fork: 0 },
  { span: 0.33, body: 0.95, chord: 0.8, fork: 0.15 },
  { span: 0.37, body: 1.15, chord: 1.0, fork: 0 },
  { span: 0.86, body: 0.8, chord: 0.95, fork: 0 }, // Franklin's gull (lane 1, OPENED: 76-89 cm)
  { span: 0.85, body: 1.05, chord: 0.8, fork: 0 }, // a dabbling duck in flight (wetlands lane 1: mallard 81-95 cm)
];
const SB = 0.035, SH = 0.22; // body half-width and the wing's elbow, as fractions of the wingspan

function h01(a, b, c) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// the template: x across (fraction of the span), z along (front +), y is a tag (0 body/tail, 1 the tail notch, 2 wing)
function birdGeometry() {
  const P = [];
  const tri = (...v) => { for (const [x, y, z] of v) P.push(x, y, z); };
  // body: a diamond from the beak back to the tail root
  tri([0, 0, 0.22], [SB, 0, 0.05], [-SB, 0, 0.05]);
  tri([-SB, 0, 0.05], [SB, 0, 0.05], [0.03, 0, -0.12]);
  tri([-SB, 0, 0.05], [0.03, 0, -0.12], [-0.03, 0, -0.12]);
  // tail: a fan whose middle vertex moves forward by the fork
  tri([-0.03, 0, -0.12], [0.03, 0, -0.12], [0, 1, -0.32]);
  tri([-0.03, 0, -0.12], [0, 1, -0.32], [-0.065, 0, -0.32]);
  tri([0.03, 0, -0.12], [0.065, 0, -0.32], [0, 1, -0.32]);
  // wings: inner panel to the elbow, outer panel swept back to the tip
  for (const s of [1, -1]) {
    const a = [s * SB, 2, 0.06], b = [s * SH, 2, 0.07], c = [s * SH, 2, -0.08], d = [s * SB, 2, -0.1];
    const e = [s * 0.5, 2, -0.05], f = [s * 0.47, 2, -0.11];
    tri(a, b, c); tri(a, c, d); tri(b, e, f); tri(b, f, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  return g;
}

// a sum of sines and its first two derivatives: terms [amp, w, phase]
function sines(terms, t) {
  let p = 0, v = 0, a = 0;
  for (const [A, w, ph] of terms) { const s = Math.sin(w * t + ph), c = Math.cos(w * t + ph); p += A * s; v += A * w * c; a -= A * w * w * s; }
  return [p, v, a];
}

// The blackbird flock cells around (cx, cz) within rng: a looping leader path (sums of sines, `sines` terms) about
// the cell center, a cruise height above the ground and a head count; shared by the closed-form flocks below and the
// simulated ones (boids.js), which take the path as their goal
export function blackbirdCells(p, cx, cz, rng) {
  const out = [];
  const dim = sm(-6, -2, p.sunElevation);
  const seed = (p.seed | 0) * 101 + 7;
  const C = 500;
  const i0 = Math.floor((cx - rng) / C), i1 = Math.floor((cx + rng) / C);
  const j0 = Math.floor((cz - rng) / C), j1 = Math.floor((cz + rng) / C);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    if (h01(i, j, seed + 5) > 0.25 * dim) continue;
    const r = (k) => h01(i * 19 + k, j * 23 + k, seed + 6);
    const w = 0.075 + 0.03 * r(1), A = 130;
    out.push({ i, j, r, ox: (i + 0.5) * C, oz: (j + 0.5) * C,
      tx: [[A, w, TAU * r(2)], [A * 0.35, w * 2.37, TAU * r(3)]],
      tz: [[A, w * 1.31, TAU * r(4)], [A * 0.35, w * 2.9, TAU * r(5)]],
      alt: 6 + 16 * r(6), count: 15 + Math.floor(65 * r(7) * r(7)) });
  }
  return out;
}

// Every bird around (cx, cz) at time t, a closed-form function of (params, seed, t): put(x, y, z, kind, vx, vy, vz,
// roll, wing angles, fold, id, count). id is stable per bird (per flock or group for blackbirds, gulls and ducks), and
// count is the head count on the first member of a flock or group (0 on the rest), so sound can voice a flock once.
export function birdsAround(p, t, cx, cz, put, leadsOnly = false) {
  const out = { hawks: 0, swallows: 0, flocks: 0, gulls: 0, ducks: 0 };
  const dim = sm(-6, -2, p.sunElevation); // birds thin out after sunset
  const seed = (p.seed | 0) * 101 + 7;

  // ---------- Swainson's hawks: soaring circles over 1.2 km cells ----------
  {
    const C = 1200, RNG = 3200;
    const i0 = Math.floor((cx - RNG) / C), i1 = Math.floor((cx + RNG) / C);
    const j0 = Math.floor((cz - RNG) / C), j1 = Math.floor((cz + RNG) / C);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      if (h01(i, j, seed + 1) > 0.34 * dim) continue;
      const r = (k) => h01(i * 13 + k, j * 7 + k, seed + 2);
      const Rr = 40 + 50 * r(1), v = 10 + 3 * r(2), dir = r(3) < 0.5 ? 1 : -1;
      const w = dir * v / Rr;
      const ox = (i + 0.2 + 0.6 * r(4)) * C + 160 * Math.sin(0.0041 * t + TAU * r(5));
      const oz = (j + 0.2 + 0.6 * r(6)) * C + 160 * Math.sin(0.0033 * t + TAU * r(7));
      const a = w * t + TAU * r(8);
      const x = ox + Rr * Math.cos(a), z = oz + Rr * Math.sin(a);
      if (Math.hypot(x - cx, z - cz) > RNG) continue;
      const y = ground(p, ox, oz) + 60 + 160 * r(9) + 25 * Math.sin(0.011 * t + TAU * r(10));
      const vx = -Rr * w * Math.sin(a) + 160 * 0.0041 * Math.cos(0.0041 * t + TAU * r(5)), vz = Rr * w * Math.cos(a) + 160 * 0.0033 * Math.cos(0.0033 * t + TAU * r(7));
      const roll = bank(vx, vz, -w * w * Rr * Math.cos(a), -w * w * Rr * Math.sin(a)) + 0.07 * Math.sin(0.8 * t + TAU * r(11));
      const dih = 0.12 + 0.04 * Math.sin(0.6 * t + TAU * r(12)); // a slight dihedral, the tips a little flatter
      put(x, y, z, HAWK, vx, 25 * 0.011 * Math.cos(0.011 * t + TAU * r(10)), vz, roll, dih, dih * 0.5, 0, bid(HAWK, i, j, 1), 1);
      out.hawks++;
    }
  }

  // ---------- barn swallows: darting low over the ditches and the crop ----------
  {
    const C = 150, RNG = 450;
    const i0 = Math.floor((cx - RNG) / C), i1 = Math.floor((cx + RNG) / C);
    const j0 = Math.floor((cz - RNG) / C), j1 = Math.floor((cz + RNG) / C);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const cnt = Math.floor(h01(i, j, seed + 3) * 4.2 * dim) - 1; // 0-3
      for (let b = 0; b < cnt; b++) {
        const r = (k) => h01(i * 31 + k, j * 17 + b * 5 + k, seed + 4);
        const ox = (i + 0.5) * C, oz = (j + 0.5) * C;
        const w1 = 0.2 + 0.08 * r(1);
        const X = sines([[45, w1, TAU * r(2)], [14, w1 * 3.13, TAU * r(3)], [5, w1 * 7.7, TAU * r(4)]], t);
        const Z = sines([[45, w1 * 1.21, TAU * r(5)], [14, w1 * 2.71, TAU * r(6)], [5, w1 * 8.3, TAU * r(7)]], t);
        const x = ox + X[0], z = oz + Z[0];
        if (Math.hypot(x - cx, z - cz) > RNG) continue;
        const H = sines([[0.8, 0.9, TAU * r(8)], [0.3, 2.3, TAU * r(9)]], t);
        const y = ground(p, x, z) + 1.9 + H[0];
        // flapping in bursts at ~8 Hz, short glides with the wings swept back a little
        const gate = sm(-0.2, 0.2, Math.sin(TAU * (0.55 + 0.2 * r(10)) * t + TAU * r(11)));
        const ph = TAU * 8 * t + TAU * r(12);
        const th1 = gate * 0.75 * Math.sin(ph) + (1 - gate) * 0.05;
        const th2 = gate * 0.95 * Math.sin(ph - 0.6) + (1 - gate) * 0.02;
        put(x, y, z, SWALLOW, X[1], H[1] + (leadsOnly ? slopeRate(p, x, z, X[1], Z[1]) : 0), Z[1], bank(X[1], Z[1], X[2], Z[2]), th1, th2, (1 - gate) * 0.35, bid(SWALLOW, i, j, b), 1);
        out.swallows++;
      }
    }
  }

  // ---------- blackbird flocks: a looping leader; members follow it delayed by how far behind it they sit ----------
  // (with `boids` on, the drawn members are the simulation's (boids.js), anchored to these same paths; the leaders
  // still voice the flocks)
  {
    const RNG = 1800;
    for (const c of blackbirdCells(p, cx, cz, RNG)) {
      const { i, j, ox, oz, tx, tz, r } = c;
      const lead = (tt) => {
        const X = sines(tx, tt), Z = sines(tz, tt);
        return [ox + X[0], oz + Z[0], X[1], Z[1], X[2], Z[2]];
      };
      const L0 = lead(t);
      if (Math.hypot(L0[0] - cx, L0[1] - cz) > RNG + 60) continue;
      const gy = ground(p, L0[0], L0[1]) + c.alt;
      const count = c.count;
      const rf = 3 + 0.9 * Math.sqrt(count);
      const v = Math.hypot(L0[2], L0[3]);
      for (let m = 0; m < count; m++) {
        if (leadsOnly && m) break;
        if (!leadsOnly && (p.boids ?? 0) > 0.5) break; // the simulation draws them (boids.js)
        const q = (k) => h01(i * 7 + m * 131 + k, j * 11 + k, seed + 7);
        // an offset in a flattened ball: across, up, behind
        const ux = q(1) * 2 - 1, uy = q(2) * 2 - 1, uz = q(3);
        const rr = rf * Math.cbrt(q(4));
        const ax = ux * rr, ay = uy * rr * 0.35, back = uz * rr * 2;
        const L = lead(t - back / Math.max(v, 4));
        const sp = Math.hypot(L[2], L[3]) || 1;
        const rx = -L[3] / sp, rz = L[2] / sp; // right of the delayed heading
        const wob = 0.6 * Math.sin(1.3 * t + TAU * q(5));
        const x = L[0] + rx * (ax + wob), z = L[1] + rz * (ax + wob);
        const y = gy + ay + 0.5 * Math.sin(0.9 * t + TAU * q(6));
        // undulating: a burst of beats at ~12 Hz, then a bound with the wings folded
        const gate = sm(-0.35, 0.05, Math.sin(TAU * (1.1 + 0.3 * q(7)) * t + TAU * q(8)));
        const ph = TAU * 12 * t + TAU * q(9);
        const th1 = gate * 0.7 * Math.sin(ph) - (1 - gate) * 0.1;
        const th2 = gate * 0.9 * Math.sin(ph - 0.5) - (1 - gate) * 0.15;
        // the leader is the flock's sound: its velocity is its own motion (the delay, the wobble), by central difference
        let V = [L[2], 0.3 * Math.cos(0.9 * t + TAU * q(6)), L[3]];
        if (!m && leadsOnly) {
          const at = (tt) => { const A = lead(tt), B = lead(tt - back / Math.max(Math.hypot(A[2], A[3]), 4)), s = Math.hypot(B[2], B[3]) || 1, o = ax + 0.6 * Math.sin(1.3 * tt + TAU * q(5));
            return [B[0] - (B[3] / s) * o, ground(p, A[0], A[1]) + ay + 0.5 * Math.sin(0.9 * tt + TAU * q(6)), B[1] + (B[2] / s) * o]; };
          const a = at(t - D), b = at(t + D); V = a.map((v, k) => (b[k] - v) / (2 * D));
        }
        put(x, y, z, BLACKBIRD, V[0], V[1], V[2], bank(L[2], L[3], L[4], L[5]), th1, th2, 1 - gate, bid(BLACKBIRD, i, j, 0), m ? 0 : count);
      }
      out.flocks++;
    }
  }

  // ---------- Swainson's hawks over the mowing (lane 1: drawn to haying for the flushed prey): a few circling low ----------
  {
    const RNG = 3000;
    const q0 = Math.floor((cx - RNG) / Q), q1 = Math.floor((cx + RNG) / Q);
    const s0 = Math.floor((cz - RNG) / Q), s1 = Math.floor((cz + RNG) / Q);
    for (let qi = q0; qi <= q1; qi++) for (let qj = s0; qj <= s1; qj++) for (const f of fieldsOfQuarterMemo(p, qi, qj)) {
      const pl = cutterPlan(p, f);
      if (!pl) continue;
      const g = cutterAt(pl, t);
      if (!g) continue;
      const bx = pl.alongX ? g.along : g.c, bz = pl.alongX ? g.c : g.along;
      if (Math.hypot(bx - cx, bz - cz) > RNG) continue;
      const gy = ground(p, bx, bz), mv = leadsOnly ? machineRate(pl, t) : [0, 0, 0, 0], gyv = leadsOnly ? slopeRate(p, bx, bz, mv[0], mv[1]) : 0;
      const count = Math.round((2 + 4 * h01(f.id | 0, 33, seed)) * dim);
      for (let m = 0; m < count; m++) {
        const r = (k) => h01((f.id | 0) + m * 613, k, seed + 13);
        const ox = bx + (r(1) - 0.5) * 160, oz = bz + (r(2) - 0.5) * 160;
        const R = 30 + 40 * r(3), w = (r(4) < 0.5 ? 1 : -1) * (9 + 3 * r(5)) / R;
        const a = w * t + TAU * r(6);
        const x = ox + R * Math.cos(a), z = oz + R * Math.sin(a);
        const y = gy + 18 + 50 * r(7) + 6 * Math.sin(0.05 * t + TAU * r(8));
        const vx = -R * w * Math.sin(a), vz = R * w * Math.cos(a);
        const roll = bank(vx, vz, -w * w * R * Math.cos(a), -w * w * R * Math.sin(a));
        const dih = 0.12 + 0.04 * Math.sin(0.6 * t + TAU * r(9));
        put(x, y, z, HAWK, vx + mv[0], gyv + 6 * 0.05 * Math.cos(0.05 * t + TAU * r(8)), vz + mv[1], roll, dih, dih * 0.5, 0, bid(HAWK, f.id, f.id >> 8, 3 + m), 2);
        out.hawks++;
      }
    }
  }

  // ---------- Franklin's gulls wheeling behind the balers (lane 1: gulls follow farm machinery) ----------
  {
    const RNG = 2500;
    let gulls = 0;
    const q0 = Math.floor((cx - RNG) / Q), q1 = Math.floor((cx + RNG) / Q);
    const s0 = Math.floor((cz - RNG) / Q), s1 = Math.floor((cz + RNG) / Q);
    for (let qi = q0; qi <= q1; qi++) for (let qj = s0; qj <= s1; qj++) for (const f of fieldsOfQuarterMemo(p, qi, qj)) {
      const pl = balerPlan(p, f);
      if (!pl) continue;
      const g = balerAt(pl, t);
      if (!g) continue;
      const bx = pl.alongX ? g.along : g.c, bz = pl.alongX ? g.c : g.along;
      if (Math.hypot(bx - cx, bz - cz) > RNG) continue;
      const hx = pl.alongX ? g.ha : g.hc, hz = pl.alongX ? g.hc : g.ha;
      const gy = ground(p, bx, bz), mv = leadsOnly ? machineRate(pl, t) : [0, 0, 0, 0], gyv = leadsOnly ? slopeRate(p, bx, bz, mv[0], mv[1]) : 0;
      const count = Math.round((12 + 28 * h01(f.id | 0, 31, seed)) * dim);
      for (let m = 0; m < count; m++) {
        if (leadsOnly && m) break;
        const r = (k) => h01((f.id | 0) + m * 977, k, seed + 9);
        // each gull wheels on its own loop centered 6-30 m behind the machine (most close in), low over the cut hay
        const back = 6 + 24 * r(1) * r(1), side = (r(2) - 0.5) * 22;
        const ox = bx - hx * back - hz * side, oz = bz - hz * back + hx * side;
        const R = 4 + 9 * r(3), w = (r(4) < 0.5 ? 1 : -1) * (6.5 + 3 * r(5)) / R;
        const a = w * t + TAU * r(6);
        const x = ox + R * Math.cos(a), z = oz + R * Math.sin(a);
        const y = gy + 1.6 + 6 * r(7) * r(7) + 1.4 * Math.sin(0.7 * t + TAU * r(8));
        const vx = -R * w * Math.sin(a), vz = R * w * Math.cos(a);
        const roll = bank(vx, vz, -w * w * R * Math.cos(a), -w * w * R * Math.sin(a));
        // slow deep beats in bursts, long glides
        const gate = sm(-0.1, 0.3, Math.sin(TAU * 0.35 * t + TAU * r(9)));
        const ph = TAU * 3.4 * t + TAU * r(10);
        put(x, y, z, GULL, vx + mv[0] - mv[2] * back - mv[3] * side, gyv + 1.4 * 0.7 * Math.cos(0.7 * t + TAU * r(8)), vz + mv[1] - mv[3] * back + mv[2] * side, roll, gate * 0.6 * Math.sin(ph) + (1 - gate) * 0.08, gate * 0.75 * Math.sin(ph - 0.5) - (1 - gate) * 0.1, 0, bid(GULL, f.id, f.id >> 8, 0), m ? 0 : count);
        gulls++;
      }
    }
    out.gulls = gulls;
  }

  // ---------- ducks flying low between neighboring sloughs (wetlands lane 1): a pair or a few, every few minutes ----------
  {
    let ducks = 0;
    const RNG = 2200;
    const kk = [Math.round(cx / 200), Math.round(cz / 200), p.seed, p.sloughCell, p.sloughDensity, p.road, p.sloughs, p.sloughOpen, p.sloughMeadow, p.sloughCropped].join('|');
    if (kk !== SL.key) { SL.key = kk; listSloughs(p, cx, cz, RNG + 1500, SL.list); }
    const sloughs = SL.list;
    if ((p.waterfowl ?? 1) > 0) for (const b of sloughs) {
      if (b.state !== 0 || Math.hypot(b.cx - cx, b.cz - cz) > RNG) continue; // flights between open water
      // the route: to the nearest other slough within 1.5 km
      let c = null, dc = 1500;
      for (const o of sloughs) { if (o === b || o.state !== 0) continue; const d = Math.hypot(o.cx - b.cx, o.cz - b.cz); if (d < dc) { dc = d; c = o; } }
      if (!c) continue;
      const r = (k) => h01(b.id, k, seed + 4093);
      const v = 17 + 4 * r(1), P = 240 + 360 * r(2), Dur = dc / v + 6;
      const tl = (((t + r(3) * P) % P) + P) % P;
      if (tl > Dur) continue;
      const s = tl / Dur, e = s * s * (3 - 2 * s), de = 6 * s * (1 - s) / Dur;
      const dx = c.cx - b.cx, dz = c.cz - b.cz, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
      const nGroup = 2 + Math.floor(r(4) * 4);
      for (let m = 0; m < nGroup; m++) {
        if (leadsOnly && m) break;
        const q = (k) => h01(b.id * 31 + m, k, seed + 77);
        const back = m * (2.5 + 2 * q(1)), side = (q(2) - 0.5) * 4;
        const x = b.cx + dx * e - ux * back - uz * side, z = b.cz + dz * e - uz * back + ux * side;
        const hs = Math.sin(Math.PI * s), y = ground(p, x, z) + 0.5 + (9 + 6 * r(5)) * Math.pow(hs, 0.7) + q(3);
        const vy = (9 + 6 * r(5)) * 0.7 * Math.pow(Math.max(hs, 1e-3), -0.3) * Math.PI * Math.cos(Math.PI * s) / Dur;
        const ph = TAU * 6 * t + TAU * q(4);
        put(x, y, z, DUCK, dx * de, vy + (leadsOnly ? slopeRate(p, x, z, dx * de, dz * de) : 0), dz * de, 0, 0.65 * Math.sin(ph), 0.85 * Math.sin(ph - 0.5), 0, bid(DUCK, b.id, b.id >> 8, 0), m ? 0 : nGroup);
        ducks++;
      }
    }
    out.ducks = ducks;
  }
  return out;
}
// what sound needs (audio/scene.js): one source per hawk and swallow, one per flock or group with its head count
// (a hawk's count is its scream-rate multiplier: 2 over the mowing)
export function birdSources(p, t, cx, cz) {
  const out = [];
  if ((p.birds ?? 1) > 0.5) birdsAround(p, t, cx, cz, (x, y, z, k, vx, vy, vz, roll, a, b, c, id, count) => { if (count) out.push({ id, k, x, y, z, vx, vy, vz, count }); }, true);
  return out;
}
const SL = { key: '', list: [] }; // sloughs near the last caller (the draw and the sound ask about the same place)
const ground = (p, x, z) => groundYcpu(p, x, z);
// bank from the horizontal acceleration across the heading: positive rolls the up vector toward the right
function bank(vx, vz, ax, az) {
  const l = Math.hypot(vx, vz) || 1;
  const rx = -vz / l, rz = vx / l; // right of the heading (forward x up)
  return Math.atan2(ax * rx + az * rz, G);
}
// sound ids, 6e6-9e6, packed (a hash collided: two swallows on one id, its voice jumping between them each snapshot):
// unique while a and b each span under 256 values around the listener (grid cells; a field's or slough's 16-bit id)
// and c < 9
const bid = (k, a, b, c) => 6e6 + k * 6e5 + ((a & 255) * 256 + (b & 255)) * 9 + c;
// a record's velocity must match its motion, or the sound steps at every snapshot: rates by central difference, only
// for the sound (leadsOnly; the drawn birds take their heading from the cheaper path velocity, ~0.1 ms a call)
const D = 1 / 120;
const slopeRate = (p, x, z, vx, vz) => (ground(p, x + vx * D, z + vz * D) - ground(p, x - vx * D, z - vz * D)) / (2 * D);
// a hay machine's place and heading, and their rates (the birds over the mowing ride along with it)
const machineAt = (pl, t) => { const g = balerAt(pl, t); return g && (pl.alongX ? [g.along, g.c, g.ha, g.hc] : [g.c, g.along, g.hc, g.ha]); };
const machineRate = (pl, t) => { const a = machineAt(pl, t - D), b = machineAt(pl, t + D); return a && b ? a.map((v, i) => (b[i] - v) / (2 * D)) : [0, 0, 0, 0]; };

// The drawn bird, from three vec4 records per instance in storage (written by the CPU here, by compute in boids.js):
// (x, y, z, span), (forward xyz, roll), (inner wing angle, outer wing angle, kind, fold)
export function birdMesh(u, bufs, cap) {
  const R = bufs.map((b) => storage(b, 'vec4', cap).toReadOnly().element(instanceIndex));
  const [r0, r1, r2] = R; // (x, y, z, span), (forward xyz, roll), (inner wing angle, outer wing angle, kind, fold)

  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const kind = r2.z;
  const isHawk = kind.lessThan(0.5), isSwallow = kind.greaterThan(0.5).and(kind.lessThan(1.5));
  const isGull = kind.greaterThan(2.5).and(kind.lessThan(3.5)), isDuck = kind.greaterThan(3.5);
  const bodyS = select(isHawk, float(KIND[0].body), select(isSwallow, float(KIND[1].body), select(isGull, float(KIND[3].body), select(isDuck, float(KIND[4].body), float(KIND[2].body)))));
  const chordS = select(isHawk, float(KIND[0].chord), select(isSwallow, float(KIND[1].chord), select(isGull, float(KIND[3].chord), select(isDuck, float(KIND[4].chord), float(KIND[2].chord)))));
  const fork = select(isSwallow, float(KIND[1].fork), float(0));
  // frame: forward, then right and up rolled by the bank
  const F = normalize(r1.xyz);
  const R0 = normalize(cross(F, vec3(0, 1, 0))), U0 = cross(R0, F);
  const cr = cos(r1.w), sr = sin(r1.w);
  const Rt = R0.mul(cr).sub(U0.mul(sr)), Ut = U0.mul(cr).add(R0.mul(sr));
  // pixel clamp: the world size of a pixel at the bird
  const dist = length(r0.xyz.sub(cameraPosition));
  const wpp = dist.mul(2).div(cameraProjectionMatrix.element(1).y.mul(screenSize.y));
  const px = r0.w.div(wpp);
  const grow = max(float(1), float(1.5).div(px));
  const span = r0.w.mul(grow);
  // the template, shaped: wings hinged at the body and the elbow, folded in a bound
  const q = positionGeometry;
  const tag = q.y;
  const isWing = step(1.5, tag);
  const s = abs(q.x), sg = select(q.x.lessThan(0), float(-1), float(1));
  const fold = r2.w;
  const sIn = max(min(s, SH).sub(SB), 0).mul(float(1).sub(fold.mul(0.4)));
  const sOut = max(s.sub(SH), 0).mul(float(1).sub(fold.mul(0.75)));
  const lx = sg.mul(float(SB).add(sIn.mul(cos(r2.x))).add(sOut.mul(cos(r2.y))));
  const ly = sIn.mul(sin(r2.x)).add(sOut.mul(sin(r2.y))).mul(isWing);
  const zWing = q.z.mul(chordS).sub(fold.mul(max(s.sub(SB), 0)).mul(0.55));
  const zBody = q.z.add(step(0.5, tag).mul(step(tag, 1.5)).mul(fork)).mul(bodyS);
  const lz = mix(zBody, zWing, isWing);
  mat.positionNode = r0.xyz.add(Rt.mul(lx.mul(span))).add(Ut.mul(ly.mul(span))).add(F.mul(lz.mul(span)));
  const vS = varying(s), vC = varying(q.z), vW = varying(isWing), vU = varying(Ut), vK = varying(kind);
  const vA = varying(min(float(1), px.div(1.5)));
  mat.colorNode = Fn(() => {
    const p = positionWorld;
    const nF = normalize(cross(dFdx(p), dFdy(p)));
    const toCam = cameraPosition.sub(p);
    const N = select(dot(nF, toCam).lessThan(0), nF.negate(), nF);
    const belly = step(dot(vU, toCam), 0); // seen from below
    const hawk = step(vK, 0.5), swallow = step(0.5, vK).mul(step(vK, 1.5)), bb = step(1.5, vK).mul(step(vK, 2.5)), gull = step(2.5, vK).mul(step(vK, 3.5)), duck = step(3.5, vK);
    // Swainson's: brown above; from below a pale body and wing linings with dark flight feathers and tips
    const flight = vW.mul(max(step(vC, -0.045), step(0.4, vS)));
    const hawkC = mix(vec3(0.16, 0.11, 0.07), mix(vec3(0.6, 0.54, 0.44), vec3(0.17, 0.15, 0.13), flight), belly);
    // barn swallow: steel blue above, buff to rust below
    const swC = mix(vec3(0.04, 0.06, 0.12), mix(vec3(0.55, 0.37, 0.22), vec3(0.3, 0.28, 0.27), vW), belly); // gray underwings
    // red-winged blackbird: black, the male's red shoulder on top
    const ep = vW.mul(step(0.05, vS)).mul(step(vS, 0.13)).mul(step(0.02, vC)).mul(float(1).sub(belly));
    const bbC = mix(vec3(0.025), vec3(0.6, 0.07, 0.03), ep);
    // Franklin's gull: white body, gray mantle and wings with black tips; the black hood at the head
    const tips = vW.mul(step(0.4, vS));
    const hood = float(1).sub(vW).mul(step(0.1, vC));
    const gullC = mix(mix(mix(vec3(0.5, 0.52, 0.56), vec3(0.88, 0.88, 0.86), float(1).sub(vW).mul(belly.max(0.5))), vec3(0.04), tips), vec3(0.08), hood);
    // a duck in July: brown above, paler below with light wing linings
    const duckC = mix(vec3(0.2, 0.15, 0.09), mix(vec3(0.38, 0.32, 0.24), vec3(0.62, 0.6, 0.56), vW.mul(0.7)), belly);
    const col = hawkC.mul(hawk).add(swC.mul(swallow)).add(bbC.mul(bb)).add(gullC.mul(gull)).add(duckC.mul(duck));
    return shade(u, col, N, p);
  })();
  mat.opacityNode = vA;
  const mesh = new THREE.Mesh(birdGeometry(), mat);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.renderOrder = 1;
  return mesh;
}

export function createBirds(u) {
  const group = new THREE.Group();
  const arrs = [0, 1, 2].map(() => attributeArray(MAXB, 'vec4'));
  const mesh = birdMesh(u, arrs.map((a) => a.value), MAXB);
  mesh.name = 'birds';
  group.add(mesh);

  const stats = { birds: 0, hawks: 0, swallows: 0, flocks: 0, gulls: 0, ducks: 0, near: [null, null, null, null, null] }; // near: per kind, for cameras
  let n = 0, camX = 0, camZ = 0;
  const nearD = [0, 0, 0, 0, 0];
  let A0, A1, A2;
  function put(x, y, z, k, vx, vy, vz, roll, th1, th2, fold) { // (id, count: for sound)
    if (n >= MAXB) return;
    const i = n * 4;
    A0[i] = x; A0[i + 1] = y; A0[i + 2] = z; A0[i + 3] = KIND[k].span;
    const l = Math.hypot(vx, vy, vz) || 1;
    A1[i] = vx / l; A1[i + 1] = vy / l; A1[i + 2] = vz / l; A1[i + 3] = roll;
    A2[i] = th1; A2[i + 1] = th2; A2[i + 2] = k; A2[i + 3] = fold;
    n++;
    const d = Math.hypot(x - camX, z - camZ);
    if (d < nearD[k]) { nearD[k] = d; stats.near[k] = [Math.round(x), Math.round(y), Math.round(z)]; }
  }
  function follow(camera, p, t) {
    group.visible = (p.birds ?? 1) > 0.5;
    if (!group.visible) return;
    A0 = arrs[0].value.array; A1 = arrs[1].value.array; A2 = arrs[2].value.array;
    n = 0;
    const cx = camera.position.x, cz = camera.position.z;
    camX = cx; camZ = cz; nearD.fill(Infinity); stats.near = [null, null, null, null, null];
    const got = birdsAround(p, t, cx, cz, put);
    for (const a of arrs) a.value.needsUpdate = true;
    mesh.count = n;
    stats.birds = n; stats.hawks = got.hawks; stats.swallows = got.swallows; stats.flocks = got.flocks; stats.gulls = got.gulls; stats.ducks = got.ducks;
  }
  function dispose() { mesh.geometry.dispose(); mesh.material.dispose(); }
  return { group, follow, dispose, stats };
}
