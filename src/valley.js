// Valley country (docs/research/valleys/SYNTHESIS.md): a glacial meltwater valley, Qu'Appelle-like, as a field. The
// ground twins (road.js) blend the prairie down into it, so every system that stands on the ground follows.
//   centerline  z = Z0 + two sines in x (the valley runs east-west, north of the hero quarters); distance from it
//               by the iq estimate (z - zc) / sqrt(1 + zc'^2), no search (lane 4)
//   profile     a flat floor F wide at an absolute level -D (plus a little relief), walls rising to the rim W apart;
//               the rim is a fairly crisp break (lane 1/4)
//   coulees     side ravines every ~1.1 km on each wall: V notches whose bottoms ramp gently out into the prairie
//   road coulee where the highway crosses, the walls give way to a grade-limited ramp along the road corridor
//               (lane 3: 5-6% working grade, no hairpins), so the road prism, which takes its height from the ground
//               at the centerline, descends at a road grade with the coulee sides as its cuts
//   lakes       stretches of the floor drop below a flat water level (the Qu'Appelle chain of lakes); elsewhere the
//               floor sits a little above it, with a few marshy dips
// Returns P (0 on the floor .. 1 on the prairie), the floor height, and wall/aspect data for cover rules.
// CPU and GPU twins: change both together.
import { Fn, float, vec2, vec4, abs, sin, cos, sqrt, clamp, min, max, mix, smoothstep, select, floor, int, uint, If, Loop } from 'three/tsl';
import { hash2 } from './noise.js';
import { hash2Node } from './noise-gpu.js';

const TAU = Math.PI * 2;
// centerline sines (UNVERIFIED shape; lane 1 for the sinuosity)
const K1 = TAU / 7400, A1 = 260, P1 = 0.9;
const K2 = TAU / 2300, A2 = 70, P2 = 2.3;
export const GRADE = 0.055; // road ramp working grade (lane 3)
const ROAD_HALF = 55, ROAD_SIDE = 260; // road coulee: flat corridor half width (divided highway) and side slope width
const COULEE_S = 1100, COULEE_LEN = 800; // spacing along the valley, reach beyond the rim (lane 1: few, 1-3 km apart; UNVERIFIED)
const SALT = 70001;
const U32 = 4294967296;

// ---------- CPU twin ----------
const sstep = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
export function valleyZcCpu(p, x) { return p.valleyZ + A1 * Math.sin(K1 * x + P1) + A2 * Math.sin(K2 * x + P2); }
function lakeCpu(p, x, roadCx) {
  const n = 0.5 + 0.35 * Math.sin(x / 5200 + 1.3) + 0.2 * Math.sin(x / 2100 + 4.1);
  return sstep(0.62, 0.78, n) * sstep(500, 800, Math.abs(x - roadCx));
}
// { P, floorY, d (signed m from the centerline, + north), wall (0..1 on the walls), lake (0..1) }
export function valleyCpu(p, x, z, roadCx) {
  if (!(p.valley > 0.5)) return { P: 1, floorY: 0, d: 1e9, wall: 0, lake: 0 };
  const zc = valleyZcCpu(p, x);
  const zp = A1 * K1 * Math.cos(K1 * x + P1) + A2 * K2 * Math.cos(K2 * x + P2);
  const d = (z - zc) / Math.sqrt(1 + zp * zp);
  const u = Math.abs(d);
  const Wf = p.valleyFloor / 2, Wr = p.valleyWidth / 2, D = p.valleyDepth;
  if (u > Wr + COULEE_LEN + 50 && u > Wf + (1.2 * D) / GRADE + 20) return { P: 1, floorY: 0, d, wall: 0, lake: 0 };
  const t = Math.min(Math.max((u - Wf) / (Wr - Wf), 0), 1);
  let P = Math.pow(sstep(0, 1, t), 0.8);
  // side coulees: the nearest two cells on this wall
  const side = d >= 0 ? 1 : 0;
  const c0 = Math.floor(x / COULEE_S);
  for (let k = 0; k < 2; k++) {
    const c = c0 + (x - (c0 + 0.5) * COULEE_S >= 0 ? k : -k);
    const h1 = hash2(p.seed + SALT + side, c, 1) / U32, h2 = hash2(p.seed + SALT + side, c, 2) / U32;
    if (h1 > 0.6) continue;
    const xc = (c + 0.25 + 0.5 * h2) * COULEE_S;
    const reach = Wr + COULEE_LEN * (0.5 + 0.5 * h1 / 0.6);
    const tc = Math.min(Math.max((u - Wf) / (reach - Wf), 0), 1);
    const Pc = tc * tc * (3 - 2 * tc) * 0.4 + tc * 0.6;
    const wc = 30 + 110 * (1 - tc); // wider toward the valley
    const v = Math.abs(x - xc) / wc;
    if (v < 1) P = Math.min(P, Pc + (P - Pc) * v * v);
  }
  // the road coulee
  const rc = (1 - sstep(ROAD_HALF, ROAD_HALF + ROAD_SIDE, Math.abs(x - roadCx))) * (p.road > 0.5 ? 1 : 0);
  if (rc > 0) {
    const tr = Math.min(Math.max((u - Wf) / ((1.2 * D) / GRADE), 0), 1);
    const Pr = tr * 0.6 + tr * tr * (3 - 2 * tr) * 0.4;
    P = P + (Pr - P) * rc;
  }
  const lake = lakeCpu(p, x, roadCx);
  // two sine bands warped by slow sines (straight bands drew diagonal stripes through the lakes from the air)
  const relief = 0.8 * Math.sin(x / 173 + z / 211 + 1.6 * Math.sin(x / 410 - z / 290)) + 0.6 * Math.sin(x / 61 - z / 97 + 1.3 * Math.sin(z / 150 + x / 330));
  const floorY = -D + 1.6 + relief - 5 * lake * (1 - sstep(0, 0.35, t));
  return { P, floorY, d, wall: (u > Wf && u < Wr ? 1 : 0) * (1 - rc), lake };
}
// the lake surface (absolute)
export function lakeLevelCpu(p) { return -p.valleyDepth + 0.6; }

// How far from the centerline (in valleyBandCpu's units) the woods reach: the side coulees ~1.8 km out and the road
// coulee ~3 km along the highway. The near aspens (trees.js) and the far crowns (fartrees.js) both read it, so one
// always takes over from the other.
export const woodsReach = (p) => Math.max(p.valleyWidth / 2 + 850, p.valleyFloor / 2 + (1.2 * p.valleyDepth) / 0.055 + 50);
// The valley band: meters from the centerline (no coulees, no road ramp), for placement rules that only need to
// keep things out of the valley (yards, sloughs, bluffs, turbines). 1e9 with the valley off.
export function valleyBandCpu(p, x, z) {
  if (!(p.valley > 0.5)) return 1e9;
  const zp = A1 * K1 * Math.cos(K1 * x + P1) + A2 * K2 * Math.cos(K2 * x + P2);
  return Math.abs(z - valleyZcCpu(p, x)) / Math.sqrt(1 + zp * zp);
}
// beyond this band distance a site is clear of the valley (rim plus a margin)
export function valleyClearCpu(p, x, z, margin = 120) { return valleyBandCpu(p, x, z) > p.valleyWidth / 2 + margin; }
// clear of the road coulee too: the ramp reaches (1.2 D / GRADE) beyond the floor along the highway corridor
export function roadCouleeClearCpu(p, x, z, margin = 120) {
  if (!(p.valley > 0.5) || !(p.road > 0.5)) return true;
  const reach = p.valleyFloor / 2 + (1.2 * p.valleyDepth) / GRADE + 50;
  return valleyBandCpu(p, x, z) > reach || Math.abs(x - p.roadX) > ROAD_HALF + ROAD_SIDE + 30 + margin;
}

// ---------- GPU twin ----------
// vec4(P, floorY, d, lake); vp = (Z0, depth, width, floor), on = valley on, roadCx, roadOn
const valleyFn = Fn(({ xz, seed, vp, on, roadCx, roadOn }) => {
  const out = vec4(1, 0, 1e9, 0).toVar();
  If(on.greaterThan(0.5), () => {
    const x = xz.x, z = xz.y;
    const zc = vp.x.add(sin(x.mul(K1).add(P1)).mul(A1)).add(sin(x.mul(K2).add(P2)).mul(A2));
    const zp = cos(x.mul(K1).add(P1)).mul(A1 * K1).add(cos(x.mul(K2).add(P2)).mul(A2 * K2));
    const d = z.sub(zc).div(sqrt(zp.mul(zp).add(1)));
    const u = abs(d);
    const D = vp.y, Wr = vp.z.mul(0.5), Wf = vp.w.mul(0.5);
    out.z.assign(d);
    If(u.lessThan(max(Wr.add(COULEE_LEN + 50), Wf.add(D.mul(1.2 / GRADE)).add(20))), () => {
      const t = clamp(u.sub(Wf).div(Wr.sub(Wf)), 0, 1);
      const P = smoothstep(0, 1, t).pow(0.8).toVar();
      const side = select(d.greaterThanEqual(0), int(1), int(0));
      const c0 = floor(x.div(COULEE_S));
      const dir = select(x.sub(c0.add(0.5).mul(COULEE_S)).greaterThanEqual(0), float(1), float(-1));
      // a real loop over the two nearest cells, its bound from a uniform (1 + on = 2): compiled once, not twice
      Loop({ start: int(0), end: int(on).add(1) }, ({ i }) => {
        const c = c0.add(dir.mul(float(i)));
        const h1 = float(hash2Node(seed.add(SALT).add(side), int(c), int(1))).div(U32);
        const h2 = float(hash2Node(seed.add(SALT).add(side), int(c), int(2))).div(U32);
        const xc = c.add(0.25).add(h2.mul(0.5)).mul(COULEE_S);
        const reach = Wr.add(h1.div(0.6).mul(0.5).add(0.5).mul(COULEE_LEN));
        const tc = clamp(u.sub(Wf).div(reach.sub(Wf)), 0, 1);
        const Pc = smoothstep(0, 1, tc).mul(0.4).add(tc.mul(0.6));
        const wc = float(1).sub(tc).mul(110).add(30);
        const v = abs(x.sub(xc)).div(wc);
        const Pn = min(P, Pc.add(P.sub(Pc).mul(v.mul(v))));
        P.assign(select(v.lessThan(1).and(h1.lessThanEqual(0.6)), Pn, P));
      });
      const rc = float(1).sub(smoothstep(ROAD_HALF, ROAD_HALF + ROAD_SIDE, abs(x.sub(roadCx)))).mul(step01(roadOn));
      const tr = clamp(u.sub(Wf).div(D.mul(1.2 / GRADE)), 0, 1);
      const Pr = tr.mul(0.6).add(smoothstep(0, 1, tr).mul(0.4));
      P.assign(mix(P, Pr, rc));
      const n = sin(x.div(5200).add(1.3)).mul(0.35).add(sin(x.div(2100).add(4.1)).mul(0.2)).add(0.5);
      const lake = smoothstep(0.62, 0.78, n).mul(smoothstep(500, 800, abs(x.sub(roadCx))));
      const relief = sin(x.div(173).add(z.div(211)).add(sin(x.div(410).sub(z.div(290))).mul(1.6))).mul(0.8)
        .add(sin(x.div(61).sub(z.div(97)).add(sin(z.div(150).add(x.div(330))).mul(1.3))).mul(0.6)); // warped (the CPU twin above)
      const floorY = D.negate().add(1.6).add(relief).sub(lake.mul(5).mul(float(1).sub(smoothstep(0, 0.35, t))));
      out.assign(vec4(P, floorY, d, lake));
    });
  });
  return out;
}, { xz: 'vec2', seed: 'int', vp: 'vec4', on: 'float', roadCx: 'float', roadOn: 'float', return: 'vec4' });
function step01(x) { return select(x.greaterThan(0.5), float(1), float(0)); }

// u: the uniforms, or any object with the same fields as nodes (the ground Fn passes its parameters)
// GPU twin of valleyBandCpu; u: the uniforms or an object of nodes with the same fields
export function valleyClear(u, xz, margin = 120) {
  const p = vec2(xz);
  const zc = float(u.valleyZ).add(sin(p.x.mul(K1).add(P1)).mul(A1)).add(sin(p.x.mul(K2).add(P2)).mul(A2));
  const zp = cos(p.x.mul(K1).add(P1)).mul(A1 * K1).add(cos(p.x.mul(K2).add(P2)).mul(A2 * K2));
  const band = abs(p.y.sub(zc)).div(sqrt(zp.mul(zp).add(1)));
  return band.greaterThan(float(u.valleyWidth).mul(0.5).add(margin)).or(float(u.valley).lessThan(0.5));
}
export function roadCouleeClear(u, xz, margin = 120) {
  const p = vec2(xz);
  const zc = float(u.valleyZ).add(sin(p.x.mul(K1).add(P1)).mul(A1)).add(sin(p.x.mul(K2).add(P2)).mul(A2));
  const zp = cos(p.x.mul(K1).add(P1)).mul(A1 * K1).add(cos(p.x.mul(K2).add(P2)).mul(A2 * K2));
  const band = abs(p.y.sub(zc)).div(sqrt(zp.mul(zp).add(1)));
  const reach = float(u.valleyFloor).mul(0.5).add(float(u.valleyDepth).mul(1.2 / GRADE)).add(50);
  return band.greaterThan(reach).or(abs(p.x.sub(u.roadX)).greaterThan(ROAD_HALF + ROAD_SIDE + 30 + margin))
    .or(float(u.valley).lessThan(0.5)).or(float(u.road).lessThan(0.5));
}
export function valleyAt(u, xz, roadCx) {
  const v = valleyFn({
    xz: vec2(xz), seed: int(u.seed), vp: vec4(u.valleyZ, u.valleyDepth, u.valleyWidth, u.valleyFloor), on: float(u.valley),
    roadCx: float(roadCx), roadOn: float(u.road),
  });
  return { P: v.x, floorY: v.y, d: v.z, lake: v.w };
}
export { uint };
