// Cattle on the pastures (docs/research/cattle/SYNTHESIS.md): a field, not agents. A grazed pasture near the camera
// hashes to a herd (or to resting grass, rotational grazing); the herd's center drifts slowly over the pasture and each
// animal wanders on its own slow circle around its place in the herd, so every position, heading, gait and head pose
// is a closed-form function of time and the params, written per frame by the CPU. Cows have calves at foot.
// One instanced template (~110 triangles: a rounded body, neck and head, four legs, a tail), posed in the vertex
// shader: head down to graze, legs swinging when walking, tail flicking, folded when lying. Below ~1.2 px an animal is
// drawn at 1.2 px with its coverage as opacity (alpha to coverage), so far herds read as dots without flicker.
import * as THREE from 'three/webgpu';
import {
  float, vec3, vec4, sin, cos, max, min, abs, mix, select, step, smoothstep, normalize, cross, dot, dFdx, dFdy, Fn,
  varying, attributeArray, storage, instanceIndex, positionGeometry, positionWorld, cameraPosition, length, attribute,
  cameraProjectionMatrix, screenSize,
  vec2, int, clamp, pow, fwidth,
} from 'three/tsl';
import { shade } from './light.js';
import { gnoiseNode } from './noise-gpu.js';
import { groundYcpu, roadClearCpu } from './road.js';
import { fieldsOfQuarterMemo, Q, PASTURE, HAY } from './landcover.js';
import { hash2 } from './noise.js';
import { listSloughs } from './slough.js';

const U32 = 4294967296;
const MAXC = 4096;
const RANGE = 3200; // m: herds beyond this are below a pixel anyway
const TAU = Math.PI * 2;
// coats (lane 1): Black Angus, Red Angus, Hereford (red, white face), Charolais (cream), black baldie (white face)
export const COATS = [
  // shares UNVERIFIED (lane 1: black 50-55%, red 15-20, baldy 10-15, Charolais 8-12, other 3-5)
  { share: 0.53, body: [0.03, 0.027, 0.025], face: 0 },
  { share: 0.17, body: [0.12, 0.045, 0.025], face: 0 },
  { share: 0.05, body: [0.27, 0.1, 0.05], face: 1 },
  { share: 0.1, body: [0.7, 0.63, 0.5], face: 0 },
  { share: 0.15, body: [0.03, 0.027, 0.025], face: 1 },
];
export const CATTLE = {
  share: 0.5, // grazed pastures with a herd on them today (rotational grazing; lane 1: 40-60%, UNVERIFIED)
  perHa: 0.8, // head per hectare in July, cows and calves together (lane 1: 20-40 pairs a quarter, UNVERIFIED)
  margin: 16, // m inside the field (the fence insets are 2.5-12 m)
};

function h01(a, b, c) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// The template for a 1.0-scale cow (m; z forward, y up): withers ~1.3 m, point of shoulder to pin bone ~1.65 m, nose
// to tailhead ~2.3 m (research/cattle/01, 02). Each vertex carries its part's pivot (xyz) and part id (w): 0 body,
// 1 neck and head, 2-5 legs (front left, front right, hind left, hind right), 6 tail. position is relative to the
// pivot, so the shader rotates a part about it; nrm is the rest-pose normal (the shader turns it with the part).
// Every part is a loft of rounded cross-sections (superellipses) along a path, so the silhouette is a cow's, not
// boxes': a flat wide back and round belly, hips and pin bones, a deep brisket with a dewlap, a head tapering to a
// broad muzzle, legs with knee, hock, fetlock and a flared hoof, a tail ending in a switch (Matt, 2026-12-02: the
// box legs and sausage body read as toys).
const PART = { BODY: 0, HEAD: 1, LEG: 2, TAIL: 6 };
function cattleGeometry() {
  const P = [], V = [], NR = [];
  const push = (q, n, piv, id) => { P.push(q[0] - piv[0], q[1] - piv[1], q[2] - piv[2]); NR.push(...n); V.push(...piv, id); };
  // a loft: rings [cx, cy, cz, rx, ryUp, ryDown] along a path whose axis is `ax` ('z' for body and head, 'y' for
  // legs and tail), each ring a superellipse of exponent e with N sides; both ends closed
  // the key rings through a Catmull-Rom spline, `sub` rings per span: ten keys straight-lined made a faceted box
  const smooth = (rings, sub) => {
    const out = [], n = rings.length, at = (i) => rings[Math.max(0, Math.min(n - 1, i))];
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < sub; k++) {
      const t = k / sub, t2 = t * t, t3 = t2 * t, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
      out.push(b.map((_, j) => 0.5 * (2 * b[j] + (-a[j] + c[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * t3)));
    }
    out.push(rings[n - 1]);
    return out;
  };
  function loft(rings, ax, N, e, piv, id) {
    const pts = rings.map(([cx, cy, cz, rx, ru, rd, er = e]) => Array.from({ length: N }, (_, k) => {
      const a = ((k + 0.5) / N) * TAU, c = Math.cos(a), s = Math.sin(a);
      const r1 = rx, r2 = s >= 0 ? ru : rd;
      const u = Math.sign(c) * Math.abs(c) ** (2 / er), v = Math.sign(s) * Math.abs(s) ** (2 / er);
      // the superellipse's normal: the gradient of |x/a|^e + |y/b|^e
      let nu = Math.sign(c) * Math.abs(u) ** (er - 1) / r1, nv = Math.sign(s) * Math.abs(v) ** (er - 1) / r2;
      const l = Math.hypot(nu, nv) || 1; nu /= l; nv /= l;
      // ax 'z': the ring lies in x-y; ax 'y': in x-z (v along +z, forward)
      return ax === 'z' ? { p: [cx + u * r1, cy + v * r2, cz], n: [nu, nv, 0] } : { p: [cx + u * r1, cy, cz + v * r2], n: [nu, 0, nv] };
    }));
    for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < N; k++) {
      const a = pts[i][k], b = pts[i][(k + 1) % N], c = pts[i + 1][(k + 1) % N], d = pts[i + 1][k];
      // wind so the outside faces out whichever way the path runs (DoubleSide anyway; normals come from nrm)
      for (const q of [a, b, c, a, c, d]) push(q.p, q.n, piv, id);
    }
    for (const [ri, sgn] of [[0, -1], [pts.length - 1, 1]]) {
      const r = pts[ri], n = ax === 'z' ? [0, 0, sgn] : [0, sgn, 0];
      for (let k = 1; k < N - 1; k++) for (const q of [r[0], r[k], r[k + 1]]) push(q.p, n, piv, id);
    }
  }
  // body along z, rump to brisket: [x, center y, z, half width, up, down]; the back line rises at the hips and withers,
  // the belly sags in the barrel and tucks up at the flank, the brisket hangs low in front, the thighs fill the rump
  loft(smooth([
    // (a beef rump is square from behind and above: the hind rings are boxier, out to the hooks at the hips)
    [0, 1.08, -0.95, 0.1, 0.1, 0.16, 2.9], [0, 1.02, -0.9, 0.22, 0.2, 0.3, 2.9], [0, 0.98, -0.8, 0.29, 0.28, 0.34, 2.8],
    [0, 1.0, -0.62, 0.34, 0.28, 0.32, 2.5], [0, 0.97, -0.32, 0.35, 0.27, 0.4, 2.2], [0, 0.96, 0, 0.37, 0.28, 0.44, 2.15],
    [0, 0.98, 0.32, 0.33, 0.29, 0.4, 2.15], [0, 1.0, 0.56, 0.26, 0.3, 0.42, 2.15], [0, 0.98, 0.72, 0.19, 0.24, 0.4, 2.15],
    [0, 0.95, 0.84, 0.09, 0.12, 0.26, 2.15],
  ], 3), 'z', 20, 2.15, [0, 0, 0], PART.BODY);
  // neck and head, pivoting at the withers: the neck slopes forward and a little down with a dewlap under it, the
  // head (poll, jaw, face) narrows to a broad muzzle
  {
    const piv = [0, 1.12, 0.62];
    loft(smooth([
      [0, 1.06, 0.5, 0.19, 0.2, 0.3], [0, 1.08, 0.72, 0.17, 0.16, 0.28], [0, 1.09, 0.9, 0.14, 0.14, 0.2],
      [0, 1.08, 1.0, 0.14, 0.13, 0.17], [0, 1.03, 1.12, 0.12, 0.11, 0.15], [0, 0.97, 1.26, 0.1, 0.09, 0.1],
      [0, 0.93, 1.36, 0.09, 0.08, 0.08], [0, 0.92, 1.41, 0.06, 0.05, 0.05],
    ], 2), 'z', 12, 2.2, piv, PART.HEAD);
    // ears, out to the sides behind the poll, tipped down a little: flat leaves (two triangles each)
    for (const sx of [-1, 1]) {
      const a = [sx * 0.11, 1.13, 1.0], b = [sx * 0.27, 1.09, 0.98], c = [sx * 0.25, 1.08, 1.06], d = [sx * 0.11, 1.12, 1.07];
      for (const q of [a, b, c, a, c, d]) push(q, [sx * 0.3, 0.95, 0], piv, PART.HEAD);
    }
  }
  // legs from inside the body to the hoof: [x, y, z, half width, front, back]; front legs straight with a knee,
  // hind legs with the gaskin and the hock pointing back
  // (a forearm and gaskin of muscle tapering into the joints, a knobbed knee and a pointed hock, thin cannons, a
  // fetlock bump and the pastern angled forward to the hoof: tubes of one taper read as table legs)
  const front = [[0.9, 0, 0.095, 0.12, 0.12], [0.7, 0, 0.085, 0.1, 0.1], [0.52, 0.005, 0.055, 0.06, 0.065], [0.43, 0.01, 0.058, 0.062, 0.06],
    [0.36, 0.008, 0.036, 0.04, 0.04], [0.18, 0.006, 0.033, 0.037, 0.038], [0.11, 0.008, 0.043, 0.048, 0.05], [0.06, 0.025, 0.04, 0.05, 0.04], [0, 0.04, 0.05, 0.065, 0.045]];
  const hind = [[0.9, 0, 0.11, 0.15, 0.18], [0.66, -0.03, 0.08, 0.1, 0.14], [0.5, -0.06, 0.05, 0.05, 0.08], [0.44, -0.075, 0.045, 0.045, 0.095],
    [0.36, -0.05, 0.036, 0.04, 0.045], [0.18, -0.01, 0.033, 0.037, 0.038], [0.11, -0.005, 0.043, 0.048, 0.05], [0.06, 0.012, 0.04, 0.05, 0.04], [0, 0.025, 0.05, 0.065, 0.045]];
  [[-0.17, 0.5, front], [0.17, 0.5, front], [-0.17, -0.6, hind], [0.17, -0.6, hind]].forEach(([x, z, prof], i) => {
    loft(smooth(prof.map(([y, dz, rx, rf, rb]) => [x, y, z + dz + (rf - rb) / 2, rx, (rf + rb) / 2, (rf + rb) / 2]), 2),
      'y', 9, 2.1, [x, 0.82, z], PART.LEG + i);
  });
  // tail from the tailhead, hanging close to the rump, ending in a switch of hair
  loft([[0, 1.14, -0.88, 0.035, 0.035, 0.035], [0, 0.9, -0.93, 0.022, 0.022, 0.022], [0, 0.6, -0.91, 0.018, 0.018, 0.018],
    [0, 0.52, -0.9, 0.04, 0.04, 0.04], [0, 0.38, -0.89, 0.035, 0.035, 0.035], [0, 0.32, -0.89, 0.008, 0.008, 0.008]],
  'y', 5, 2, [0, 1.18, -0.79], PART.TAIL);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('pivot', new THREE.Float32BufferAttribute(V, 4));
  g.setAttribute('nrm', new THREE.Float32BufferAttribute(NR, 3));
  return g;
}

const sloughs = []; let sKey = '';
// the herds near (cx, cz) at time t: per animal [x, z, scale, heading, phase, walk, graze, lie, coat, seed], and on the
// list .herds [{id, x, z, vx, vz, n}] (the herd centers: the sound's callers) and .watering. Pure but for a slough memo;
// herdsOnly skips the animals
export function herdsAt(p, t, cx, cz, herdsOnly = false) {
  const out = [];
  out.herds = []; out.watering = 0;
  if ((p.cattle ?? 1) <= 0) return out;
  // the share lying down follows the sun: a few in the morning and evening, about half at midday (lane 1)
  const lieShare = 0.12 + 0.38 * sm(25, 55, p.sunElevation); // 40-60% lying at midday (lane 1)
  // toward midday a herd gathers at the water in its pasture, if it has a slough (lane 1: shade and water seeking)
  const toWater = 0.85 * sm(30, 52, p.sunElevation);
  const kk = [Math.round(cx / 400), Math.round(cz / 400), p.seed, p.sloughs, p.sloughCell, p.sloughDensity, p.road, p.sloughOpen, p.sloughMeadow, p.sloughCropped].join('|');
  if (kk !== sKey) { sKey = kk; listSloughs(p, cx, cz, RANGE + 800, sloughs); }
  let watering = 0;
  const qi0 = Math.floor((cx - RANGE) / Q), qi1 = Math.floor((cx + RANGE) / Q);
  const qj0 = Math.floor((cz - RANGE) / Q), qj1 = Math.floor((cz + RANGE) / Q);
  for (let qi = qi0; qi <= qi1; qi++) for (let qj = qj0; qj <= qj1; qj++) for (const f of fieldsOfQuarterMemo(p, qi, qj)) {
    if (f.crop !== PASTURE || f.hay !== HAY.pasture) continue;
    const id = f.id % 1000003;
    const r = (k) => h01(id, k, 4421 + (p.seed | 0));
    if (r(1) > CATTLE.share * (p.cattle ?? 1)) continue;
    const m = CATTLE.margin;
    const x0 = f.x0 + m, x1 = f.x1 - m, z0 = f.z0 + m, z1 = f.z1 - m;
    if (x1 - x0 < 30 || z1 - z0 < 30) continue;
    const fx = (x0 + x1) / 2, fz = (z0 + z1) / 2;
    if (Math.hypot(Math.max(x0 - cx, 0, cx - x1), Math.max(z0 - cz, 0, cz - z1)) > RANGE) continue;
    const area = ((f.x1 - f.x0) * (f.z1 - f.z0)) / 1e4;
    const nCows = Math.max(4, Math.round((area * CATTLE.perHa * (0.7 + 0.6 * r(2))) / 2));
    // the herd center wanders the pasture over hours (two slow sines per axis), kept a herd's radius inside
    const spread = 6 + 4.5 * Math.sqrt(nCows); // grazing neighbors ~4-12 m apart (lane 1)
    const hx = Math.max(0, (x1 - x0) / 2 - spread), hz = Math.max(0, (z1 - z0) / 2 - spread);
    const w1 = TAU / (14400 * (0.8 + 0.4 * r(3))), w2 = TAU / (9000 * (0.8 + 0.4 * r(4)));
    let cxH = fx + hx * (0.65 * Math.sin(w1 * t + r(5) * TAU) + 0.3 * Math.sin(w2 * 1.7 * t + r(6) * TAU));
    let czH = fz + hz * (0.65 * Math.sin(w2 * t + r(7) * TAU) + 0.3 * Math.sin(w1 * 1.9 * t + r(8) * TAU));
    const vxH = hx * (0.65 * w1 * Math.cos(w1 * t + r(5) * TAU) + 0.3 * 1.7 * w2 * Math.cos(w2 * 1.7 * t + r(6) * TAU));
    const vzH = hz * (0.65 * w2 * Math.cos(w2 * t + r(7) * TAU) + 0.3 * 1.9 * w1 * Math.cos(w1 * 1.9 * t + r(8) * TAU));
    // water: the slough inside this pasture nearest its middle; the herd's center pulled to its near shore
    if (toWater > 0.01) {
      let wb = null, wd = Infinity;
      for (const b of sloughs) {
        if (b.state !== 0 || b.cx < x0 || b.cx > x1 || b.cz < z0 || b.cz > z1) continue; // they drink at open water
        const d = Math.hypot(b.cx - fx, b.cz - fz);
        if (d < wd) { wd = d; wb = b; }
      }
      if (wb) {
        const dx = cxH - wb.cx, dz = czH - wb.cz, l = Math.hypot(dx, dz) || 1, rr = wb.R * wb.aspect + spread * 0.6;
        const sx = wb.cx + (dx / l) * rr, sz = wb.cz + (dz / l) * rr;
        cxH += (Math.min(x1, Math.max(x0, sx)) - cxH) * toWater; czH += (Math.min(z1, Math.max(z0, sz)) - czH) * toWater;
        watering++;
      }
    }
    out.herds.push({ id, x: cxH, z: czH, vx: vxH, vz: vzH, n: nCows });
    if (herdsOnly) continue;
    // the herd's breed: mostly one coat with a few others mixed in
    const main = pickCoat(r(9));
    for (let i = 0; i < nCows && out.length < MAXC - 1; i++) {
      const a = (k) => h01(id * 131 + i, k, 977);
      // a place in the herd: a disc, denser in the middle
      const rr = spread * Math.sqrt(a(1)) * (0.55 + 0.45 * a(2)), th = a(3) * TAU;
      const lying = a(4) < lieShare;
      // its own slow circle around that place (radius 3-9 m, 4-12 min a turn, either way round)
      const R = 3 + 6 * a(5), w = (TAU / (240 + 480 * a(6))) * (a(7) < 0.5 ? 1 : -1), ph = a(8) * TAU;
      let x, z, vx, vz;
      if (lying) {
        // lying animals stay put: anchored in the pasture, not carried by the herd's drift
        x = fx + hx * (a(9) - 0.5) * 1.2 + rr * Math.cos(th); z = fz + hz * (a(10) - 0.5) * 1.2 + rr * Math.sin(th);
        vx = 0; vz = 0;
      } else {
        x = cxH + rr * Math.cos(th) + R * Math.cos(w * t + ph); z = czH + rr * Math.sin(th) + R * Math.sin(w * t + ph);
        vx = vxH - R * w * Math.sin(w * t + ph); vz = vzH + R * w * Math.cos(w * t + ph);
      }
      x = Math.min(x1, Math.max(x0, x)); z = Math.min(z1, Math.max(z0, z));
      if (p.road > 0.5 && roadClearCpu(p, x, z) < 40) continue;
      const sp = Math.hypot(vx, vz);
      // a walking bout now and then: a few minutes in every ~20 the animal steps out faster along its circle
      const bout = sm(0.86, 0.9, ((t / (900 + 600 * a(11)) + a(12)) % 1)) * sm(1, 0.97, ((t / (900 + 600 * a(11)) + a(12)) % 1));
      const walk = lying ? 0 : Math.min(1, sp * 6 + bout);
      const heading = lying ? a(13) * TAU : Math.atan2(vx, vz) + (a(14) - 0.5) * 0.6;
      const coat = a(15) < 0.8 ? main : pickCoat(a(16));
      const graze = lying ? 0 : 1 - 0.7 * walk;
      out.push([x, z, 1.0 + (a(17) - 0.5) * 0.12, heading, t * 5.4 + a(18) * TAU, walk, graze, lying ? 1 : 0, coat, a(19) * TAU]);
      // the calf: at foot, a few meters off the cow's shoulder, often lying when she is
      const b = (k) => h01(id * 131 + i, k, 1979);
      if (b(1) < 0.85 && out.length < MAXC - 1) {
        const ca = heading + (b(2) < 0.5 ? 1 : -1) * (0.8 + 0.8 * b(3)), cd = 2.2 + 2.5 * b(4);
        const lyingC = lying ? b(5) < 0.8 : b(5) < lieShare * 0.6;
        const xc = Math.min(x1, Math.max(x0, x + Math.sin(ca) * cd)), zc = Math.min(z1, Math.max(z0, z + Math.cos(ca) * cd));
        out.push([xc, zc, 0.6 + 0.08 * b(6), lyingC ? b(7) * TAU : heading + (b(8) - 0.5) * 1.2, t * 6.5 + b(9) * TAU,
          lyingC ? 0 : walk, lyingC ? 0 : graze * 0.8, lyingC ? 1 : 0, b(10) < 0.85 ? coat : pickCoat(b(11)), b(12) * TAU]);
      }
    }
  }
  out.watering = watering;
  return out;
}
function pickCoat(v) {
  let acc = 0;
  for (let k = 0; k < COATS.length; k++) { acc += COATS[k].share; if (v < acc) return k; }
  return 0;
}

export function createCattle(u) {
  const group = new THREE.Group();
  const arrs = [0, 1, 2].map(() => attributeArray(MAXC, 'vec4'));
  const [r0, r1, r2] = arrs.map((a) => storage(a.value, 'vec4', MAXC).toReadOnly().element(instanceIndex));
  // r0 (x, ground y, z, scale), r1 (heading, gait phase, walk 0..1, graze 0..1), r2 (lie 0..1, coat, seed, -)
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  mat.alphaToCoverage = true;
  {
    const q = positionGeometry, pv = attribute('pivot', 'vec4');
    const part = pv.w;
    const isHead = step(0.5, part).mul(step(part, 1.5)), isLeg = step(1.5, part).mul(step(part, 5.5)), isTail = step(5.5, part);
    const scale = r0.w, heading = r1.x, phase = r1.y, walk = r1.z, graze = r1.w, lie = r2.x, seed = r2.z;
    // pixel clamp: an animal ~2.2 m long is never drawn below 1.2 px; its coverage becomes opacity
    const dist = length(r0.xyz.sub(cameraPosition));
    const wpp = dist.mul(2).div(cameraProjectionMatrix.element(1).y.mul(screenSize.y));
    const px = scale.mul(2.2).div(wpp);
    const grow = max(float(1), float(1.2).div(px));
    // part rotations about the x axis (pitch) at the pivot: head down to graze, legs swinging in diagonal pairs
    const legIdx = part.sub(2);
    const diag = select(legIdx.lessThan(0.5).or(legIdx.greaterThan(2.5)), float(0), float(Math.PI)); // FL+HR, FR+HL
    const legA = sin(phase.add(diag)).mul(0.42).mul(walk).mul(float(1).sub(lie));
    const headA = mix(float(-0.15), float(1.05), graze).add(sin(phase.mul(0.37).add(seed)).mul(0.08));
    const a = headA.mul(isHead).add(legA.mul(isLeg));
    const ca = cos(a), sa = sin(a);
    // pitch about x: y' = y cos - z sin, z' = y sin + z cos (positive tips the part's front down)
    let lp = vec3(q.x, q.y.mul(ca).sub(q.z.mul(sa)), q.y.mul(sa).add(q.z.mul(ca)));
    // lying: the legs fold to a stub under the body and the whole animal sinks
    const legS = mix(float(1), float(0.22), lie.mul(isLeg));
    lp = vec3(lp.x, lp.y.mul(legS), lp.z);
    // tail: a slow swing side to side, quicker at flies
    const tw = sin(phase.mul(0.6).add(seed.mul(3))).mul(0.25).mul(isTail);
    lp = vec3(lp.x.add(lp.y.negate().mul(tw)), lp.y, lp.z);
    const local = lp.add(pv.xyz).sub(vec3(0, lie.mul(0.62), 0));
    // heading (0 = +z), scale, grow, and place on the ground
    const ch = cos(heading), sh = sin(heading);
    const s = scale.mul(grow);
    const w = vec3(local.x.mul(ch).add(local.z.mul(sh)), local.y, local.z.mul(ch).sub(local.x.mul(sh))).mul(s);
    mat.positionNode = r0.xyz.add(w);
    // normals: the loft's own (nrm), turned by the part's pitch like its position, then by the heading
    const rest = pv.xyz.add(q);
    const n0 = attribute('nrm', 'vec3');
    const nl = vec3(n0.x, n0.y.mul(ca).sub(n0.z.mul(sa)), n0.y.mul(sa).add(n0.z.mul(ca)));
    const vN = varying(vec3(nl.x.mul(ch).add(nl.z.mul(sh)), nl.y, nl.z.mul(ch).sub(nl.x.mul(sh))));
    const vPart = varying(part), vL = varying(rest), vCoat = varying(r2.y), vA = varying(min(float(1), px.div(1.2)));
    mat.colorNode = Fn(() => {
      const p = positionWorld;
      const N = normalize(vN);
      const k = vCoat;
      const body = select(k.lessThan(0.5), vec3(...COATS[0].body), select(k.lessThan(1.5), vec3(...COATS[1].body),
        select(k.lessThan(2.5), vec3(...COATS[2].body), select(k.lessThan(3.5), vec3(...COATS[3].body), vec3(...COATS[4].body)))));
      // white faces (Hereford, baldie): the front of the head; Herefords also white underneath and on the lower legs
      const whiteFace = step(1.5, k).mul(step(k, 2.5)).add(step(3.5, k));
      // the face from the eyes down the front: the head's front-center (a baldie keeps black ears, poll and cheeks)
      const face = step(0.5, vPart).mul(step(vPart, 1.5)).mul(step(1.04, vL.z)).mul(step(0.8, vL.y))
        .mul(smoothstep(0.11, 0.07, abs(vL.x))).mul(whiteFace);
      const here = step(1.5, k).mul(step(k, 2.5));
      const belly = step(vPart, 0.5).mul(step(vL.y, 0.8)).mul(here);
      const sock = step(1.5, vPart).mul(step(vPart, 5.5)).mul(step(vL.y, 0.25)).mul(here);
      const white = vec3(0.72, 0.7, 0.64);
      const hoof = step(1.5, vPart).mul(step(vPart, 5.5)).mul(step(vL.y, 0.06));
      let col = mix(mix(body, white, max(face, max(belly, sock))), vec3(0.04, 0.035, 0.03), hoof);
      // the nose: a dark (pinkish on white faces) muzzle at the head's tip, so a white face does not read as a snout
      const nose = step(0.5, vPart).mul(step(vPart, 1.5)).mul(step(1.33, vL.z));
      col = mix(col, mix(vec3(0.06, 0.05, 0.05), vec3(0.32, 0.22, 0.22), whiteFace), nose);
      // hair: fine streaks along the body (each a few cm, laid tail-ward), mud and dust low on the legs and belly, and a
      // velvet rim where the coat is seen edge-on (hair tips catch the sky); the streaks fade once under a pixel. Without
      // them a cow at 5 m was a smooth painted barrel
      const hq = vec2(vL.z.mul(9), vL.y.mul(55).add(vL.x.mul(55)));
      const hfw = clamp(fwidth(hq.y).mul(0.6), 0, 1);
      const hair = gnoiseNode(int(2203), hq).mul(0.6).add(gnoiseNode(int(2207), hq.mul(vec2(2.3, 2.1))).mul(0.4)).mul(float(1).sub(hfw));
      col = col.mul(hair.mul(0.22).add(1));
      const mud = smoothstep(0.45, 0.1, vL.y).mul(float(1).sub(hoof)).mul(gnoiseNode(int(2211), p.xz.mul(3).add(vec2(p.y.mul(4), 0))).mul(0.3).add(0.55));
      col = mix(col, vec3(0.16, 0.12, 0.08), mud.mul(0.45));
      const Vr = normalize(cameraPosition.sub(p));
      col = col.add(u.skyTint.mul(0.035).mul(pow(float(1).sub(abs(dot(N, Vr))), 3)).mul(float(1).sub(hoof)));
      // a summer coat's sheen: a highlight along the back toward the sun (what shapes a black cow in sunlight). It was
      // 0.16 at pow 6, five times a black coat's albedo over half the body, so Angus read mid gray (sweep 2026-12-04)
      const V = normalize(cameraPosition.sub(p)), H = normalize(V.add(u.sunDir));
      col = col.add(vec3(0.05, 0.05, 0.05).mul(max(dot(N, H), 0).pow(14)).mul(float(1).sub(hoof)));
      return shade(u, col, N, p, { hemi: 1 });
    })();
    mat.opacityNode = vA;
  }
  const mesh = new THREE.Mesh(cattleGeometry(), mat);
  mesh.name = 'cattle';
  mesh.frustumCulled = false;
  mesh.count = 0;
  group.add(mesh);

  const stats = { herds: 0, animals: 0, lying: 0, watering: 0, near: null };
  function follow(camera, p, t) {
    group.visible = (p.cattle ?? 1) > 0;
    if (!group.visible) return;
    const cx = camera.position.x, cz = camera.position.z;
    const list = herdsAt(p, t, cx, cz);
    stats.herds = list.herds.length; stats.watering = list.watering;
    const A0 = arrs[0].value.array, A1 = arrs[1].value.array, A2 = arrs[2].value.array;
    let n = 0, lying = 0, nd = Infinity;
    stats.near = null;
    for (const [x, z, s, hd, ph, walk, graze, lie, coat, seed] of list) {
      const i = n * 4;
      const y = groundYcpu(p, x, z);
      A0[i] = x; A0[i + 1] = y; A0[i + 2] = z; A0[i + 3] = s;
      A1[i] = hd; A1[i + 1] = ph; A1[i + 2] = walk; A1[i + 3] = graze;
      A2[i] = lie; A2[i + 1] = coat; A2[i + 2] = seed; A2[i + 3] = 0;
      if (lie > 0.5) lying++;
      const d = Math.hypot(x - cx, z - cz);
      if (d < nd) { nd = d; stats.near = [Math.round(x), Math.round(z)]; }
      n++;
    }
    for (const a of arrs) a.value.needsUpdate = true;
    mesh.count = n;
    stats.animals = n; stats.lying = lying;
  }
  function dispose() { mesh.geometry.dispose(); mat.dispose(); }
  return { group, follow, dispose, stats };
}
