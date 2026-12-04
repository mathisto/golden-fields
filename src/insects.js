// Insects over the crops (docs/research/insects/SYNTHESIS.md): a field, not agents. Every insect within ~38 m of the
// camera is a pure function of time and params, written per frame on the CPU like the birds:
//   cabbage whites and sulphurs  bouncing flight over canola, flax and forage (three incommensurate sines per axis
//                                around a world-fixed anchor), 12 Hz flaps in bursts with short glides, perching on the
//                                canopy every ~25 s with the wings closed up
//   honey bees                   hops from flower to flower near the canopy top (a hashed chain of sites, eased
//                                transits, dwell at each); wings a translucent blur, not beats (230 Hz)
//   green darners                over open sloughs only: hold, then dart to the next site on the shore ring
// Gates (wind, daylight) act on which slots fly, never on positions, so nothing jumps when a threshold is crossed.
// One instanced mesh: two crossed body quads and two wing quads hinged on the body axis (16 vertices); the wing shape
// and pattern are drawn in the fragment. A 1.5 px clamp with coverage as opacity, as the birds do.
import * as THREE from 'three/webgpu';
import {
  float, vec3, sin, cos, max, min, abs, mix, select, step, smoothstep, normalize, cross, dot, length, Fn, varying,
  attributeArray, storage, instanceIndex, positionGeometry, positionWorld, cameraPosition, cameraProjectionMatrix,
  screenSize, fract, vec2, If, Discard, dFdx, dFdy, sqrt, clamp,
} from 'three/tsl';
import { shade } from './light.js';
import { groundYcpu } from './road.js';
import { fieldAtCpu, yardOfCpu, Q, YARD } from './landcover.js';
import { listSloughs } from './slough.js';
import { windClock, windProfileCpu } from './wind.js';

const MAXI = 1024;
const CELL = 8, R = 38, BEE_R = 24;
// [span m, body length m, flap Hz]
const KIND = [[0.042, 0.018, 12.5], [0.048, 0.02, 12], [0.02, 0.014, 0], [0.11, 0.08, 0]];
const TAU = Math.PI * 2;

function h01(a, b, c) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10);

// the template: tag in y (0 body flat, 1 body upright, 2 wing); x across (wing: signed, 0 at the hinge to 1 at the
// tip), z along (-0.5 tail .. 0.5 head)
function insectGeometry() {
  const P = [], I = [];
  const quad = (a, b, c, d) => { const o = P.length / 3; P.push(...a, ...b, ...c, ...d); I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  quad([-1, 0, -0.5], [1, 0, -0.5], [1, 0, 0.5], [-1, 0, 0.5]);
  quad([-1, 1, -0.5], [1, 1, -0.5], [1, 1, 0.5], [-1, 1, 0.5]);
  for (const sg of [-1, 1]) quad([0, 2, -0.5], [sg, 2, -0.5], [sg, 2, 0.5], [0, 2, 0.5]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  return g;
}

export function createInsects(u) {
  const group = new THREE.Group();
  const arrs = [0, 1, 2].map(() => attributeArray(MAXI, 'vec4'));
  const [r0, r1, r2] = arrs.map((a) => storage(a.value, 'vec4', MAXI).toReadOnly().element(instanceIndex));
  // r0 (x, y, z, span), r1 (forward xyz, roll), r2 (wing angle, kind, body length, variant 0..1)
  // blended but writing depth: the body quads come first, so a wing behind the body is rejected and one in front blends
  // over it (alpha-to-coverage stippled the clear wings)
  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, side: THREE.DoubleSide });
  {
    const kind = r2.y;
    const F = normalize(r1.xyz);
    const R0 = normalize(cross(F, vec3(0, 1, 0))), U0 = cross(R0, F);
    const cr = cos(r1.w), sr = sin(r1.w);
    const Rt = R0.mul(cr).sub(U0.mul(sr)), Ut = U0.mul(cr).add(R0.mul(sr));
    const dist = length(r0.xyz.sub(cameraPosition));
    const wpp = dist.mul(2).div(cameraProjectionMatrix.element(1).y.mul(screenSize.y));
    const px = r0.w.div(wpp);
    const grow = max(float(1), float(1.5).div(px));
    const q = positionGeometry, tag = q.y;
    const isWing = step(1.5, tag), upright = step(0.5, tag).mul(step(tag, 1.5));
    const span = r0.w.mul(grow), body = r2.z.mul(grow);
    // wings: rotated about the body axis by the wing angle (both up together: a butterfly's stroke)
    const s = abs(q.x), sg = select(q.x.lessThan(0), float(-1), float(1));
    const th = r2.x;
    const chord = select(kind.greaterThan(2.5), float(0.28), select(kind.greaterThan(1.5), float(0.55), float(1.15))); // butterfly: fore + hind wing ~0.58 span deep (Pieris rapae)
    const wl = Rt.mul(sg.mul(s).mul(cos(th)).mul(span).mul(0.5)).add(Ut.mul(s.mul(sin(th)).mul(span).mul(0.5)))
      .add(F.mul(q.z.mul(chord).mul(span).mul(0.5)));
    // body: one ribbon along the forward axis, turned to face the camera (two crossed quads drew every lobe twice: a
    // bee's head read as a plus sign); the second body quad collapses. A darner's thorax sits on the wings' hinge, its
    // abdomen trailing behind (the body was centered on the hinge, the wings on the abdomen)
    const bw = select(kind.greaterThan(2.5), float(0.06), float(0.16)).mul(body).mul(float(1).sub(upright));
    const across = normalize(cross(F, cameraPosition.sub(r0.xyz)));
    const bl = across.mul(q.x.mul(bw)).add(F.mul(q.z.sub(select(kind.greaterThan(2.5), float(0.3), float(0))).mul(body)));
    mat.positionNode = r0.xyz.add(mix(bl, wl, isWing));
    // the wing's upper-face normal (the body's up turned with the stroke): which side of a raised wing we see
    const vAx = varying(across); // the body's across axis (for its round normal)
    const vS = varying(s), vX = varying(q.x), vC = varying(q.z), vW = varying(isWing), vU = varying(Ut.mul(cos(th)).sub(Rt.mul(sg).mul(sin(th)))), vK = varying(kind), vV = varying(r2.w);
    const vA = varying(min(float(1), px.div(1.5)).mul(smoothstep(R, R - 6, dist)));
    // a clear wing's veins (darner, bee): the dark costa along the leading edge, a darner's tan pterostigma near the tip,
    // and a darner's mesh of long and cross veins (~2.5 mm apart), faded once its spacing is under ~3 px. Returns
    // (vein, stigma) coverage; both the color and the opacity use it (the veins are opaque, the membrane clear)
    const veinNode = Fn(() => {
      const dar = step(2.5, vK), fw = (x) => abs(dFdx(x)).add(abs(dFdy(x))).max(1e-5);
      const ef = length(vec2(vS.sub(0.5).div(0.52), vC.sub(0.18).div(0.16))), eh = length(vec2(vS.sub(0.5).div(0.5), vC.add(0.18).div(0.18)));
      const fore = step(ef, eh);
      const cy = select(dar.greaterThan(0.5), mix(float(-0.18), float(0.18), fore), float(0.05));
      const ry = select(dar.greaterThan(0.5), mix(float(0.18), float(0.16), fore), float(0.38));
      const rx = select(dar.greaterThan(0.5), mix(float(0.5), float(0.52), fore), float(0.5));
      const uu = vS.sub(0.5).div(rx), vv = vC.sub(cy).div(ry), r = length(vec2(uu, vv));
      const costa = smoothstep(0.86, 0.92, r).mul(step(0, vv));
      const stigma = step(0.8, vS).mul(step(vS, 0.88)).mul(smoothstep(0.45, 0.55, vv)).mul(dar);
      const line = (x, w) => float(1).sub(smoothstep(w, w.add(fw(x)), abs(fract(x).sub(0.5)))).mul(smoothstep(2, 5, float(1).div(fw(x))));
      const lx = vv.mul(2.5), cx = vS.mul(22);
      const mesh = max(line(lx, float(0.04)), line(cx, float(0.05)).mul(0.7)).mul(dar).mul(0.6);
      return vec2(max(costa, mesh), stigma);
    })();
    mat.colorNode = Fn(() => {
      const vein = veinNode.toVar(); // (its derivatives before the discard below)
      const p = positionWorld;
      const nF = normalize(cross(dFdx(p), dFdy(p)));
      const toCam = cameraPosition.sub(p);
      const N = select(dot(nF, toCam).lessThan(0), nF.negate(), nF);
      const under = step(dot(vU, toCam), 0);
      const white = step(vK, 0.5), sulph = step(0.5, vK).mul(step(vK, 1.5)), bee = step(1.5, vK).mul(step(vK, 2.5)), darner = step(2.5, vK);
      // wing shapes in (s 0..1 out from the hinge, c -0.5..0.5 along): a butterfly's forewing and hindwing lobes; a
      // darner's two long narrow wings; a bee's small oval (a blur)
      const e = (cx, cy, rx, ry) => length(vec2(vS.sub(cx).div(rx), vC.sub(cy).div(ry)));
      // forewing: a lobe swept 20 deg forward from the hinge to the apex; hindwing: rounder, behind it (the notch
      // between them on the outer edge is what reads as a butterfly and not an oval)
      const fx = vS.sub(0.48).mul(0.94).add(vC.sub(0.16).mul(0.34)), fy = vC.sub(0.16).mul(0.94).sub(vS.sub(0.48).mul(0.34));
      const fore = length(vec2(fx.div(0.5), fy.div(0.27))), hind = e(0.34, -0.2, 0.34, 0.3);
      const bfly = min(fore, hind);
      const drag = min(e(0.5, 0.18, 0.52, 0.16), e(0.5, -0.18, 0.5, 0.18));
      const beeW = e(0.5, 0.05, 0.5, 0.38);
      const shp = select(darner.greaterThan(0.5), drag, select(bee.greaterThan(0.5), beeW, bfly));
      // signed across (abs per vertex put both body edges at 1: every body fragment was discarded). A butterfly's
      // body: one thin ellipse, ~3.5 mm at the thorax. A bee: head, a round fuzzy thorax and an oval banded abdomen
      // (a worker ~4 mm across, 12-15 mm long); a darner: the thorax ~8 mm across behind a big-eyed head and a long
      // abdomen half as wide, ~3-4 mm, swelling slightly at its base (Anax junius, 68-80 mm). Each was one ellipse
      const lobe = (c0, hl, w) => length(vec2(vX.div(w), vC.sub(c0).div(hl)));
      const mBee = min(min(lobe(0.43, 0.07, 0.5), lobe(0.23, 0.14, 0.8)), lobe(-0.19, 0.3, 0.95));
      const ac = abs(vC);
      const wDar = mix(mix(float(0.3), float(0.42), smoothstep(-0.5, 0.1, vC)), float(0.85), smoothstep(0.14, 0.24, vC))
        .mul(mix(float(1), float(0.82), smoothstep(0.41, 0.45, vC)))
        .mul(sqrt(clamp(float(1).sub(max(ac.sub(0.44), 0).div(0.06).pow(2)), 0, 1))); // round ends
      const mDar = abs(vX).div(max(wDar, 1e-3));
      const bodyShape = select(darner.greaterThan(0.5), mDar, select(bee.greaterThan(0.5), mBee, length(vec2(vX.mul(1.6), vC.mul(2.05)))));
      const m = select(vW.greaterThan(0.5), shp, bodyShape);
      If(m.greaterThan(1), () => { Discard(); });
      // colors (research lane 1, sRGB guesses): whites with a dark forewing tip and a creamy underside; sulphurs
      // yellow with a black border; bee wings clear; darner wings clear, its body green and blue
      // the forewing's dark apex (upperside) and its spot (both sides)
      const onFore = step(fore, hind);
      const tip = smoothstep(0.3, 0.36, fx).mul(onFore).mul(float(1).sub(under));
      const spot = smoothstep(0.075, 0.055, length(vec2(fx.sub(0.1), fy.add(0.02)))).mul(onFore);
      const whiteC = mix(mix(vec3(0.9, 0.89, 0.82), vec3(0.8, 0.78, 0.55), under), vec3(0.12, 0.12, 0.11), tip.add(spot).min(1).mul(0.9));
      const border = smoothstep(0.82, 0.9, bfly);
      const sulphC = mix(mix(vec3(0.85, 0.8, 0.3).mul(mix(0.92, 1.05, vV)), vec3(0.12, 0.11, 0.08), border.mul(float(1).sub(under))), vec3(0.75, 0.7, 0.3), under.mul(0.6));
      const clearC = vec3(0.82, 0.84, 0.86);
      const clearV = mix(mix(clearC, vec3(0.08, 0.07, 0.06), vein.x), vec3(0.5, 0.38, 0.2), vein.y);
      const wingC = whiteC.mul(white).add(sulphC.mul(sulph)).add(clearV.mul(bee.add(darner)));
      // the bee: dark head, a tawny hairy thorax, the abdomen amber with ~5 dark bands; its hair catches the light at
      // the silhouette (the fuzz, a pale rim)
      const beeBody = select(vC.greaterThan(0.36), vec3(0.12, 0.09, 0.06), select(vC.greaterThan(0.09), vec3(0.42, 0.31, 0.16),
        mix(vec3(0.6, 0.4, 0.12), vec3(0.12, 0.08, 0.04), step(0.6, fract(vC.add(0.5).div(0.12)))))).mul(1)
        .add(vec3(0.3, 0.24, 0.13).mul(smoothstep(0.65, 1, mBee)));
      const darnerBody = mix(vec3(0.25, 0.45, 0.7), vec3(0.38, 0.55, 0.2), step(0.25, vC));
      const bodyC = select(vK.lessThan(1.5), vec3(0.1, 0.1, 0.09), select(vK.lessThan(2.5), beeBody, darnerBody));
      const c = select(vW.greaterThan(0.5), wingC, bodyC);
      // the body is round: its normal turns toward the across axis with the distance from the middle (a flat quad
      // lit as one tone read as a sliver)
      const mm = m.min(1), Nb = normalize(N.mul(sqrt(float(1).sub(mm.mul(mm)).max(0.05))).add(vAx.mul(select(vX.lessThan(0), mm.negate(), mm))));
      return shade(u, c, select(vW.greaterThan(0.5), N, Nb), p, { translucent: select(vW.greaterThan(0.5), float(0.5), float(0.15)) });
    })();
    const clearWing = step(1.5, vK).mul(vW); // bee and darner wings are see-through
    mat.opacityNode = vA.mul(mix(float(1), mix(float(0.3), float(0.95), max(veinNode.x, veinNode.y)), clearWing));
  }
  const mesh = new THREE.Mesh(insectGeometry(), mat);
  mesh.name = 'insects';
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.renderOrder = 1;
  group.add(mesh);

  const stats = { insects: 0, butterflies: 0, bees: 0, darners: 0, near: null };
  let n = 0, A0, A1, A2;
  function put(x, y, z, k, fx, fy, fz, roll, wing, variant) {
    if (n >= MAXI) return;
    const i = n * 4;
    A0[i] = x; A0[i + 1] = y; A0[i + 2] = z; A0[i + 3] = KIND[k][0];
    const l = Math.hypot(fx, fy, fz) || 1;
    A1[i] = fx / l; A1[i + 1] = fy / l; A1[i + 2] = fz / l; A1[i + 3] = roll;
    A2[i] = wing; A2[i + 1] = k; A2[i + 2] = KIND[k][1]; A2[i + 3] = variant;
    n++;
  }
  // cell memo: crop weight for butterflies and bees, canopy top height (cleared when the world's params change)
  const memo = new Map(); let mKey = '';
  function cellInfo(p, ci, cj) {
    const k = ci * 100003 + cj;
    let c = memo.get(k);
    if (c) return c;
    const x = (ci + 0.5) * CELL, z = (cj + 0.5) * CELL;
    const f = fieldAtCpu(p, x, z);
    const y = yardOfCpu(p, Math.floor(x / Q), Math.floor(z / Q));
    const inYard = y && (x - y.ox) * y.sx >= 0 && (x - y.ox) * y.sx <= YARD && (z - y.oz) * y.sz >= 0 && (z - y.oz) * y.sz <= YARD;
    // canola in bloom draws them most; flax and forage some; cereals and pulses little; none in yards
    const wB = inYard ? 0.15 : f.crop === 0 ? 1 : f.crop === 5 || f.crop === 6 || f.crop === 7 ? 0.55 : f.crop === 8 ? 0 : 0.2;
    const wBee = inYard ? 0.1 : f.crop === 0 ? 1 : f.crop === 6 || f.crop === 5 ? 0.35 : 0.05;
    const top = f.crop === 0 ? (p.plantHeightMin + p.plantHeightMax) / 2 : f.crop <= 2 ? 0.95 : f.crop === 5 ? 0.6 : 0.4;
    c = { wB, wBee, top, g: groundYcpu(p, x, z), sulph: f.crop === 6 || f.crop === 7 ? 0.55 : 0.3 };
    memo.set(k, c);
    if (memo.size > 6000) memo.clear();
    return c;
  }
  const sloughs = []; let sKey = '';

  function follow(camera, p, t) {
    group.visible = (p.insects ?? 1) > 0 && p.plants > 0.5;
    if (!group.visible) return;
    A0 = arrs[0].value.array; A1 = arrs[1].value.array; A2 = arrs[2].value.array;
    n = 0;
    const key = [p.seed, p.cropMix, p.valley, p.road, p.rail, p.farmDensity, p.plantHeightMin, p.plantHeightMax].join('|');
    if (key !== mKey) { memo.clear(); mKey = key; }
    const cx = camera.position.x, cz = camera.position.z;
    const seed = (p.seed | 0) * 131 + 17;
    // gates: warm sunshine (about 10% at dawn and dusk), and wind at 1.5 m
    const day = p.sunElevation <= 0 ? 0 : 0.1 + 0.9 * sm(6, 22, p.sunElevation);
    const U = windClock(p, t).U * windProfileCpu(p, 1.5);
    const dens = (p.insects ?? 1) * day;
    const gB = dens * sm(6.5, 4, U), gBee = dens * sm(11, 8, U), gD = dens * sm(13, 9, U);
    let nb = 0, nbee = 0, nd = 0;
    let nearD = Infinity, nearBee = Infinity, nearDar = Infinity;
    const i0 = Math.floor((cx - R) / CELL), i1 = Math.floor((cx + R) / CELL);
    const j0 = Math.floor((cz - R) / CELL), j1 = Math.floor((cz + R) / CELL);
    for (let ci = i0; ci <= i1; ci++) for (let cj = j0; cj <= j1; cj++) {
      const c = cellInfo(p, ci, cj);
      const ax0 = ci * CELL, az0 = cj * CELL;
      // ---------- butterflies: ~0.5 per 100 m2 over canola (lane 1: 0.2-1) ----------
      for (let s = 0; s < 2; s++) {
        const r = (k) => h01(seed + ci * 7 + s * 1013, cj, k);
        if (r(1) >= 0.16 * c.wB * gB) continue;
        const k = r(2) < c.sulph ? 1 : 0;
        const ax = ax0 + r(3) * CELL, az = az0 + r(4) * CELL;
        const sp = 0.75 + 0.5 * r(5);
        // a bouncing path: three incommensurate sines per axis (m, rad/s)
        const path = (tt) => {
          const T = tt * sp;
          const x = ax + 2.6 * Math.sin(0.29 * T + r(6) * TAU) + 1.1 * Math.sin(0.81 * T + r(7) * TAU) + 0.35 * Math.sin(2.3 * T + r(8) * TAU);
          const z = az + 2.6 * Math.sin(0.33 * T + r(9) * TAU) + 1.1 * Math.sin(0.77 * T + r(10) * TAU) + 0.35 * Math.sin(2.1 * T + r(11) * TAU);
          const y = 0.85 + 0.3 * Math.sin(1.1 * T + r(12) * TAU) + 0.16 * Math.sin(3.4 * T + r(13) * TAU);
          return [x, y, z];
        };
        // perching: a ~25 s cycle, ~22% of it on the canopy (the position held where it landed), eased in and out
        const PC = 20 + 10 * r(14), tc = (t + r(15) * PC) % PC, t0 = t - tc;
        const land = PC * 0.78;
        const perchW = sm(land, land + 0.5, tc) * (1 - sm(PC - 0.5, PC, tc));
        const pf = path(t), pl = path(t0 + land);
        const x = pf[0] + (pl[0] - pf[0]) * perchW, z = pf[2] + (pl[2] - pf[2]) * perchW;
        const y = c.g + c.top + (pf[1] + (0.03 - pf[1]) * perchW);
        if (Math.hypot(x - cx, z - cz) > R) continue;
        const e = 0.02, pa = path(t - e), pb = path(t + e);
        const fx = pb[0] - pa[0], fy = (pb[1] - pa[1]) * 0.6, fz = pb[2] - pa[2];
        // flaps: ~12 Hz with a fast downstroke, in bursts of a few beats with short glides; perched: closed up,
        // opening now and then
        const F = KIND[k][2] * (0.9 + 0.2 * r(16));
        const ph = TAU * F * t + r(17) * TAU;
        const glide = sm(0.55, 0.8, Math.sin(TAU * t / (0.9 + 0.6 * r(18)) + r(19) * TAU));
        const flap = 0.95 * (Math.sin(ph) + 0.25 * Math.sin(2 * ph + 0.6)) + 0.3;
        const fly = flap + (0.3 - flap) * glide;
        const rest = 1.4 - 0.9 * sm(0.6, 0.95, Math.sin(TAU * t / 3.1 + r(20) * TAU));
        const wing = fly + (rest - fly) * perchW;
        put(x, y, z, k, fx, fy * (1 - perchW), fz, 0.25 * Math.sin(2.3 * t + r(21) * TAU) * (1 - perchW), wing, r(22));
        nb++;
        const d = Math.hypot(x - cx, z - cz);
        if (d < nearD) { nearD = d; stats.near = [+x.toFixed(3), +y.toFixed(3), +z.toFixed(3)]; }
      }
      // ---------- honey bees: ~3 per 100 m2 in canola within 24 m (lane 1: 0-3 inside, more near hives) ----------
      if (Math.hypot(ax0 + CELL / 2 - cx, az0 + CELL / 2 - cz) < BEE_R + CELL) for (let s = 0; s < 3; s++) {
        const r = (k) => h01(seed + ci * 11 + s * 2027 + 5, cj, k);
        if (r(1) >= 0.65 * c.wBee * gBee) continue;
        const ax = ax0 + r(2) * CELL, az = az0 + r(3) * CELL;
        // a chain of flower sites: leg P s, dwell at each, an eased hop with a small arc between
        const P = 1.8 + 1.4 * r(4), off = r(5) * P;
        const nn = Math.floor((t + off) / P), fr = ((t + off) / P) - nn;
        const site = (m) => [ax + (h01(seed + ci, cj * 31 + s, m * 7 + 1) - 0.5) * 3, az + (h01(seed + cj, ci * 31 + s, m * 7 + 2) - 0.5) * 3];
        const a = site(nn), b = site(nn + 1);
        const dw = 0.45;
        const tr = ease(Math.min(1, Math.max(0, (fr - dw) / (1 - dw))));
        const x = a[0] + (b[0] - a[0]) * tr, z = a[1] + (b[1] - a[1]) * tr;
        if (Math.hypot(x - cx, z - cz) > BEE_R) continue;
        const y = c.g + c.top + 0.04 + 0.28 * Math.sin(Math.PI * tr) + 0.015 * Math.sin(TAU * 7 * t + r(6) * 9);
        const fx = (b[0] - a[0]) || 0.01, fz = (b[1] - a[1]) || 0.01;
        put(x, y, z, 2, fx, 0, fz, 0, 0.5 + 0.12 * Math.sin(TAU * 31 * t + r(7) * 9), r(8));
        nbee++;
        { const d = Math.hypot(x - cx, z - cz); if (d < nearBee) { nearBee = d; stats.nearBee = [+x.toFixed(3), +y.toFixed(3), +z.toFixed(3)]; } }
      }
    }
    // ---------- green darners: over open sloughs within ~80 m, hold then dart along the shore ring ----------
    const sk = [Math.round(cx / 100), Math.round(cz / 100), p.seed, p.sloughs, p.sloughCell, p.sloughDensity, p.sloughOpen, p.sloughMeadow, p.sloughCropped].join('|');
    if (sk !== sKey) { sKey = sk; listSloughs(p, cx, cz, 400, sloughs); }
    for (const b of sloughs) {
      if (b.state !== 0 || Math.hypot(b.cx - cx, b.cz - cz) > 80 + b.R * b.aspect) continue;
      const wy = groundYcpu(p, b.cx, b.cz) + 0.15;
      for (let s = 0; s < 2; s++) {
        const r = (k) => h01(seed + b.id * 3 + s, 901, k);
        if (r(1) >= gD) continue;
        const P = 2.2 + 1.6 * r(2), off = r(3) * P;
        const nn = Math.floor((t + off) / P), fr = ((t + off) / P) - nn;
        const site = (m) => {
          const a = h01(b.id, s * 97 + m, 3) * TAU, rr = b.R * (0.7 + 0.25 * h01(b.id, s * 97 + m, 4));
          const lx = Math.cos(a) * rr * b.aspect, lz = Math.sin(a) * rr, c = Math.cos(b.rot), sn = Math.sin(b.rot);
          return [b.cx + lx * c - lz * sn, b.cz + lx * sn + lz * c, 0.6 + 0.9 * h01(b.id, s * 97 + m, 5)];
        };
        const a = site(nn), c2 = site(nn + 1);
        const dart = 0.14;
        const tr = ease(Math.min(1, Math.max(0, (fr - (1 - dart)) / dart)));
        const x = a[0] + (c2[0] - a[0]) * tr, z = a[1] + (c2[1] - a[1]) * tr;
        if (Math.hypot(x - cx, z - cz) > R + 20) continue;
        const y = wy + a[2] + (c2[2] - a[2]) * tr + 0.04 * Math.sin(TAU * 1.7 * t + r(4) * 9);
        const hx = c2[0] - a[0], hz = c2[1] - a[1];
        put(x, y, z, 3, hx || 0.01, 0, hz || 0.01, 0, 0.05 * Math.sin(TAU * 29 * t), r(5));
        nd++;
        { const d = Math.hypot(x - cx, z - cz); if (d < nearDar) { nearDar = d; stats.nearDarner = [+x.toFixed(3), +y.toFixed(3), +z.toFixed(3)]; } }
      }
    }
    for (const a of arrs) a.value.needsUpdate = true;
    mesh.count = n;
    stats.insects = n; stats.butterflies = nb; stats.bees = nbee; stats.darners = nd;
  }
  function dispose() { mesh.geometry.dispose(); mat.dispose(); }
  return { group, follow, dispose, stats };
}
