// Land cover (docs/research/landcover/SYNTHESIS.md): which crop stands where. A pure function of (seed, x, z) on the
// Dominion Land Survey grid: quarter sections of 805 m, north-south aligned; a quarter is one field (60%) or halves
// split north-south (20%) or east-west (20%); each field draws a crop by weight. CPU and GPU twins (same integer
// hash), so tiles, plants and the far shell agree. The quarters east of the highway at the origin stay canola: the
// golden views and the pixel metric are canola views.
import { Fn, float, int, uint, vec2, vec3, vec4, floor, select, min, abs, step, sin, smoothstep, mix, hash } from 'three/tsl';
import { valleyCpu, valleyAt, valleyClearCpu, valleyClear } from './valley.js';
import { roadCenterXcpu, roadCenterX, roadClear } from './road.js';
import { swaleSW } from './swale.js';
import { hash2, U32, sstep } from './noise.js';
import { hash2Node, gnoiseNode } from './noise-gpu.js';
import { sloughSD } from './slough.js';

import { Q, SALT, GRID_NS, GRID_EW, gridDistCpu, gridDist, GRID_PLANT_EDGE } from './grid.js';
import { yardAt } from './yards.js';
export { Q };
export const CROPS = ['canola', 'wheat', 'durum', 'lentils', 'peas', 'flax', 'pasture'];
// every crop code a field carries (fieldAt .crop); 7 and 8 are the cover classes the valley walls take instead of a
// crop (docs/research/valleys, lane 2), and 7 is the rail right-of-way too
export const CROP = { CANOLA: 0, WHEAT: 1, DURUM: 2, LENTILS: 3, PEAS: 4, FLAX: 5, PASTURE: 6, NATIVE: 7, WOODS: 8 };
export const NATIVE = CROP.NATIVE, WOODS = CROP.WOODS;
// GPU tests on a crop code node (codes are whole numbers: the half steps are the thresholds): code >= k, code <= k (bools),
// and 1 or 0 for code >= k (cropFrom) and for lo <= code <= hi (cropIn)
export const cropGE = (c, k) => c.greaterThan(k - 0.5);
export const cropLE = (c, k) => c.lessThan(k + 0.5);
export const cropFrom = (c, k) => step(k - 0.5, c); // 1 where code >= k
export const cropIn = (c, lo, hi) => step(lo - 0.5, c).mul(step(c, hi + 0.5));
// the height of each crop's shell over the ground, m (plant/canopy.js draws it, forage.js and fartufts.js root their
// blades in it); canola's is the plantHeight params'. The grazed value is native grass's too
export const CROP_H = { cereal: 0.85, ripe: 0.8, lentils: 0.35, peas: 0.55, flax: 0.6, grazed: 0.3, hay: 0.55, stubble: 0.08 };
export const RAIL_ROW = 15; // m each side of the rail line kept in grass (docs/research/rail, lane 1: ~30 m right-of-way)
const WEIGHTS = [0.34, 0.24, 0.14, 0.10, 0.06, 0.04, 0.08];
const CUM = []; { let c = 0; for (const w of WEIGHTS) { c += w; CUM.push(c); } }

// ---------- CPU ----------
export function fieldAtCpu(p, x, z) {
  const qi = Math.floor(x / Q), qj = Math.floor(z / Q);
  const seed = p.seed + SALT;
  const m = hash2(seed, qi, qj) / U32;
  const lx = x - qi * Q, lz = z - qj * Q;
  const sub = m < 0.6 ? 0 : m < 0.8 ? (lz < Q / 2 ? 1 : 2) : (lx < Q / 2 ? 3 : 4);
  // distance to the nearest field edge (quarter lines and the split line)
  let edge = Math.min(lx, Q - lx, lz, Q - lz);
  if (m >= 0.6 && m < 0.8) edge = Math.min(edge, Math.abs(lz - Q / 2));
  if (m >= 0.8) edge = Math.min(edge, Math.abs(lx - Q / 2));
  const r = hash2(seed + 7, qi * 5 + sub, qj) / U32;
  let crop = CROPS.length - 1;
  for (let i = 0; i < CUM.length; i++) if (r * CUM[CUM.length - 1] < CUM[i]) { crop = i; break; }
  const hero = qi >= 0 && qi <= 4 && qj >= -3 && qj <= 2;
  if (hero || r >= p.cropMix) crop = CROP.CANOLA; // cropMix 0 = all canola; also scales how many fields leave canola
  const hs = hay(hash2(seed + 17, qi * 5 + sub, qj));
  const cv = valleyCoverCpu(p, x, z);
  if (cv >= 0) crop = cv;
  if (p.rail > 0.5 && Math.abs(x - p.railX) < RAIL_ROW) crop = NATIVE; // the rail right-of-way: grass
  return { crop, edge, id: hash2(seed + 13, qi * 5 + sub, qj), hay: crop === PASTURE ? hs.state : crop === WHEAT && hs.v < RIPE_SHARE ? 1 : 0, ns: hs.ns, sub };
}

// Valley walls are not cropped (lane 2: fields stop at ~8.5 deg, UNVERIFIED; slopes kept "from the plough by slope or
// bush", OPENED): north-facing walls (south of the centerline) are aspen woods with a few grassy openings; south-
// facing walls are native grass with wooded draws here and there. The steep band is where the valley profile P (0
// floor .. 1 prairie) is between 4% and 96%; coulees and the road coulee fall inside it too.
// (two finer terms ragged the patch edges: the clearings were perfect ovals; keep the GPU copies below in step)
function coverPatch(x, z) {
  return 0.5 * Math.sin(x / 310 + z / 170) + 0.5 * Math.sin(x / 97 - z / 131) + 0.2 * Math.sin(x / 37 + z / 53) + 0.12 * Math.sin(x / 23 - z / 29);
}
function coverPatchNode(xz) {
  return sin(xz.x.div(310).add(xz.y.div(170))).mul(0.5).add(sin(xz.x.div(97).sub(xz.y.div(131))).mul(0.5))
    .add(sin(xz.x.div(37).add(xz.y.div(53))).mul(0.2)).add(sin(xz.x.div(23).sub(xz.y.div(29))).mul(0.12));
}
export function valleyCoverCpu(p, x, z) {
  const v = valleyCpu(p, x, z, roadCenterXcpu(p, z));
  // the marshy floor around a lake: no crop (the floor only, P <= 0.04: P is 1 on the plain past the rim too, and a lake
  // stretch turned the plain native out to the coulees' reach, ~850 m past the rim)
  if (!(v.P > 0.04 && v.P < 0.96)) return v.lake > 0.03 && v.P <= 0.04 ? NATIVE : -1;
  const n = coverPatch(x, z);
  return (v.d < 0 ? n > -0.55 : n > 0.45) ? WOODS : NATIVE;
}

// Pasture and hay (docs/research/legumes/SYNTHESIS.md, lane 2): in July a forage field is grazed pasture, standing
// hay, first cut lying in windrows, or baled. The state and the windrow direction come from one integer hash, so the
// CPU (bales) and the GPU (shell, windrows) agree exactly. Shares are UNVERIFIED (lane 2 gives only the timing).
export const PASTURE = CROP.PASTURE;
export const HAY = { pasture: 0, standing: 1, windrows: 2, baled: 3 };
// wheat's hay slot (free: every hay reader is gated to pasture) says ripe: winter wheat, sown the fall before, ripens
// in late July in southern Saskatchewan while the spring wheat is still green, and the combines start on it (Matt,
// 2026-12-04). The share is AUTO, generous so harvest is in view; winter wheat is ~5% of the province's wheat
export const WHEAT = CROP.WHEAT, RIPE_SHARE = 0.3;
export const WINDROW = 9; // m between windrows: one swather pass (lane 3 sizes, UNVERIFIED)
export const HAY_INSET = 12; // m: the windrows, tracks and bales stop this far inside a field's ends and sides
function hay(h) {
  const v = (h >>> 1) / 2147483648;
  return { state: v < 0.35 ? 0 : v < 0.5 ? 1 : v < 0.75 ? 2 : 3, ns: h & 1, v };
}

// The fields of one quarter with their rectangles (for CPU placement: bales, machines). The rail right-of-way splits
// a field it crosses in two (twin of fieldRect). fieldAtCpu is read at the center and spread over the rectangle, so
// `whole` says the center's kind holds across it: a 5 x 5 sample grid shows no valley cover (wall, lake floor:
// crop >= NATIVE) where the center has none. Machine paths and hay lines skip a field that is not whole.
export function fieldsOfQuarterCpu(p, qi, qj) {
  const m = hash2(p.seed + SALT, qi, qj) / U32;
  const x0 = qi * Q, z0 = qj * Q, h = Q / 2;
  const rects = (m < 0.6 ? [[0, 0, Q, Q]] : m < 0.8 ? [[0, 0, Q, h], [0, h, Q, Q]] : [[0, 0, h, Q], [h, 0, Q, Q]])
    .map(([a, b, c, d]) => [x0 + a, z0 + b, x0 + c, z0 + d]);
  const rw = p.railX - RAIL_ROW, re = p.railX + RAIL_ROW;
  const cut = p.rail > 0.5 ? rects.flatMap(([a, b, c, d]) => (a < re && c > rw ? [[a, b, rw, d], [re, b, c, d]].filter((r) => r[2] > r[0]) : [[a, b, c, d]])) : rects;
  return cut.map(([a, b, c, d]) => {
    const f = { x0: a, z0: b, x1: c, z1: d, ...fieldAtCpu(p, (a + c) / 2, (b + d) / 2) };
    const cover = f.crop >= NATIVE;
    let whole = true;
    for (let i = 0; i < 5 && whole; i++) for (let j = 0; j < 5 && whole; j++) {
      if ((valleyCoverCpu(p, f.x0 + ((f.x1 - f.x0) * i) / 4, f.z0 + ((f.z1 - f.z0) * j) / 4) >= 0) !== cover) whole = false;
    }
    f.whole = whole;
    return f;
  });
}
export function cropAtCpu(p, x, z) { return fieldAtCpu(p, x, z).crop; }
// The same, memoized per quarter for the systems that scan many quarters every frame (machinery, birds, hay). The
// world calls fieldMemoFrame(p) once per frame; any param a field depends on clears the memo.
const FIELD_KEYS = ['seed', 'cropMix', 'valley', 'valleyZ', 'valleyDepth', 'valleyWidth', 'valleyFloor', 'rail', 'railX',
  'road', 'roadX', 'roadCurve', 'roadCurveLen', 'roadDivided', 'roadMedian', 'hillAmp', 'hillWavelength', 'hillPlain'];
const fqMemo = new Map();
let fqSig = '';
export function fieldMemoFrame(p) {
  const sig = FIELD_KEYS.map((k) => p[k]).join('|');
  if (sig !== fqSig) { fqSig = sig; fqMemo.clear(); }
}
export function fieldsOfQuarterMemo(p, qi, qj) {
  const k = qi * 65536 + qj;
  let v = fqMemo.get(k);
  if (!v) { v = fieldsOfQuarterCpu(p, qi, qj); fqMemo.set(k, v); }
  return v;
}

// ---------- GPU ----------
// vec4(crop, edge distance (m), field id hash in 0..1, 0); a WGSL function, uniforms passed in
function makeFieldFn(withCover) {
  return Fn(({ xz, seed, mixAmt, vp, vOn, roadCx, roadOn, rp }) => {
  const qi = int(floor(xz.x.div(Q))), qj = int(floor(xz.y.div(Q)));
  const s = seed.add(SALT);
  const m = float(hash2Node(s, qi, qj)).div(U32);
  const lx = xz.x.sub(float(qi).mul(Q)), lz = xz.y.sub(float(qj).mul(Q));
  const halvesNS = m.greaterThanEqual(0.6).and(m.lessThan(0.8));
  const halvesEW = m.greaterThanEqual(0.8);
  const sub = select(halvesNS, select(lz.lessThan(Q / 2), int(1), int(2)), select(halvesEW, select(lx.lessThan(Q / 2), int(3), int(4)), int(0)));
  let edge = min(min(lx, float(Q).sub(lx)), min(lz, float(Q).sub(lz)));
  edge = select(halvesNS, min(edge, abs(lz.sub(Q / 2))), edge);
  edge = select(halvesEW, min(edge, abs(lx.sub(Q / 2))), edge);
  const r = float(hash2Node(s.add(7), qi.mul(5).add(sub), qj)).div(U32);
  const rr = r.mul(CUM[CUM.length - 1]);
  let crop = float(CROPS.length - 1);
  for (let i = CUM.length - 2; i >= 0; i--) crop = select(rr.lessThan(CUM[i]), float(i), crop);
  const hero = qi.greaterThanEqual(0).and(qi.lessThanEqual(4)).and(qj.greaterThanEqual(-3)).and(qj.lessThanEqual(2));
  crop = select(hero.or(r.greaterThanEqual(mixAmt)), float(CROP.CANOLA), crop);
  const id = float(hash2Node(s.add(13), qi.mul(5).add(sub), qj)).div(U32);
  // hay state and windrow direction (see hay() above): w = state + 4 * ns
  const hh = hash2Node(s.add(17), qi.mul(5).add(sub), qj);
  const hv = float(hh.shiftRight(uint(1))).div(2147483648);
  const st = select(hv.lessThan(0.35), float(0), select(hv.lessThan(0.5), float(1), select(hv.lessThan(0.75), float(2), float(3))));
  // valley walls: woods or native grass instead of the crop (valleyCoverCpu); the variant without it carries no
  // valley code at all (cover: false), which matters for compile time in the far canopy's fragment shader
  let cropV = crop;
  if (withCover) {
    const v = valleyAt({ seed, valleyZ: vp.x, valleyDepth: vp.y, valleyWidth: vp.z, valleyFloor: vp.w, valley: vOn, road: roadOn }, xz, roadCx);
    const n = coverPatchNode(xz);
    const woods = select(v.d.lessThan(0), n.greaterThan(-0.55), n.greaterThan(0.45));
    const onWall = v.P.greaterThan(0.04).and(v.P.lessThan(0.96));
    cropV = select(onWall, select(woods, float(WOODS), float(NATIVE)), select(v.lake.greaterThan(0.03).and(v.P.lessThanEqual(0.04)), float(NATIVE), crop)); // (and no crop on the lake floor, not the plain past the rim: plants poked through the water)
  }
  cropV = select(rp.y.greaterThan(0.5).and(abs(xz.x.sub(rp.x)).lessThan(RAIL_ROW)), float(NATIVE), cropV); // rail right-of-way
  const ripe = select(cropV.equal(float(WHEAT)).and(hv.lessThan(RIPE_SHARE)), float(1), float(0)); // ripe winter wheat (HAY note)
  const w = select(cropV.equal(float(PASTURE)), st, ripe).add(float(hh.bitAnd(uint(1))).mul(4));
  return vec4(cropV, edge, id, w);
  }, { xz: 'vec2', seed: 'int', mixAmt: 'float', vp: 'vec4', vOn: 'float', roadCx: 'float', roadOn: 'float', rp: 'vec2', return: 'vec4' });
}
const fieldFn = makeFieldFn(true), fieldFnPlain = makeFieldFn(false);

export { GRID_NS, GRID_EW, gridDistCpu, gridDist } from './grid.js';
export const GRID_RIM = 40;
export function gridRoadCpu(p, x, z) { return p.gridRoads > 0.5 && valleyClearCpu(p, x, z, GRID_RIM) ? gridDistCpu(x, z) : 1e9; }
export function gridRoad(u, xz) { return select(valleyClear(u, xz, GRID_RIM).and(u.gridRoads.greaterThan(0.5)), gridDist(xz), float(1e9)); }

// Where the near plants may stand (a bool node): the one rule cereal, legumes, forage and the far tufts share with the
// canola plants and the shell. Off the road and its verge, off a farm lot, past a grid road's ditch (gridRoad is far with
// gridRoads off and across a coulee, where the shell paints no road: no bare strip there), out of a slough's water, and out
// of a swale's grass. { swale: false } for forage, whose swale grass is its own kind; { yard } hands in a lot test the
// caller already has.
export function plantsMayStand(u, xz, { swale = true, yard = yardAt(u, xz).lessThan(0.5) } = {}) {
  const ok = roadClear(u, xz).greaterThan(u.fieldEdge.add(0.5)).and(yard).and(gridRoad(u, xz).greaterThan(GRID_PLANT_EDGE)).and(sloughSD(u, xz).greaterThan(0));
  if (!swale) return ok;
  const sw = swaleSW(u, xz);
  return ok.and(abs(sw.x).lessThan(sw.y.add(0.2)).and(sw.y.greaterThan(0.5)).not());
}

// the field's rectangle at xz (its quarter, or the half of it xz is in): vec4(x0, z0, x1, z1)
export function fieldRect(u, xz) {
  const qx = floor(xz.x.div(Q)), qz = floor(xz.y.div(Q));
  const m = float(hash2Node(int(u.seed).add(SALT), int(qx), int(qz))).div(U32);
  const lx = xz.x.sub(qx.mul(Q)), lz = xz.y.sub(qz.mul(Q));
  const hNS = m.greaterThanEqual(0.6).and(m.lessThan(0.8)), hEW = m.greaterThanEqual(0.8);
  const x0 = qx.mul(Q).add(select(hEW.and(lx.greaterThanEqual(Q / 2)), float(Q / 2), float(0)));
  const x1 = qx.mul(Q).add(select(hEW.and(lx.lessThan(Q / 2)), float(Q / 2), float(Q)));
  // the rail right-of-way splits a field it crosses in two (twin of fieldsOfQuarterCpu)
  const cut = u.rail.greaterThan(0.5).and(x0.lessThan(u.railX.add(RAIL_ROW))).and(x1.greaterThan(u.railX.sub(RAIL_ROW)));
  const west = xz.x.lessThan(u.railX);
  return vec4(select(cut.and(west.not()), u.railX.add(RAIL_ROW), x0),
    qz.mul(Q).add(select(hNS.and(lz.greaterThanEqual(Q / 2)), float(Q / 2), float(0))),
    select(cut.and(west), u.railX.sub(RAIL_ROW), x1),
    qz.mul(Q).add(select(hNS.and(lz.lessThan(Q / 2)), float(Q / 2), float(Q))));
}

// CPU twin of valleyCoverAt: { woods 0..1, wall 0..1 } (tree placement in the valley woods)
export function valleyCoverSmoothCpu(p, x, z) {
  if (!(p.valley > 0.5)) return { woods: 0, wall: 0 };
  const v = valleyCpu(p, x, z, roadCenterXcpu(p, z));
  const wall = sstep(0.02, 0.07, v.P) * sstep(0.98, 0.93, v.P);
  const n = coverPatch(x, z);
  const woods = v.d < 0 ? sstep(-0.7, -0.4, n) : sstep(0.35, 0.6, n);
  return { woods: woods * wall, wall };
}

// Smooth valley cover for the far shell: vec2(woods 0..1, wall 0..1), the same rule as the crop override but ramped
// over tens of meters, so the shell's woods rise in slopes instead of sawteeth between its coarse vertices
export function valleyCoverAt(u, xz) {
  const w = valleyWallAt(u, xz);
  return vec2(valleyWoods(xz, w), w.x);
}
// the slow part of it, vec3(wall 0..1, 1 on the north-facing wall, lake stretch 0..1): smooth over hundreds of meters, so a coarse mesh
// can carry it in a varying
export function valleyWallAt(u, xz) {
  const p = vec2(xz);
  const v = valleyAt(u, p, roadCenterX(u, p.y));
  const wall = smoothstep(0.02, 0.07, v.P).mul(smoothstep(0.98, 0.93, v.P));
  return vec3(wall, step(v.d, 0), v.lake.mul(smoothstep(0.12, 0.04, v.P))); // (z: the lake stretch on the floor, 0..1)
}
// the woods patches on the walls (two sines, ~100 m transitions): cheap enough per pixel, which keeps the far
// canopy's 100 m-long triangles from drawing them as sawteeth
export function valleyWoods(xz, w) {
  const p = vec2(xz);
  const n = coverPatchNode(p);
  return mix(smoothstep(0.35, 0.6, n), smoothstep(-0.7, -0.4, n), w.y).mul(w.x);
}

// the field's own tint, as the shell paints it (the near blades and the far tufts match it): two factors from its id
export function fieldTint(f) {
  return mix(0.88, 1.12, f.id).mul(mix(0.94, 1.06, hash(int(floor(f.id.mul(1e4))).add(3))));
}

// { crop (0 = canola), edge (m to the nearest field edge), id (0..1 per field) }
// cover: false skips the valley-wall override (the far canopy's fragment blends its own smooth cover masks instead,
// and the per-pixel valley evaluation cost ~0.9 ms at 5120x1440)
export function fieldAt(u, xz, { cover = true } = {}) {
  const f = (cover ? fieldFn : fieldFnPlain)({
    xz: vec2(xz), seed: int(u.seed), mixAmt: u.cropMix, vp: vec4(u.valleyZ, u.valleyDepth, u.valleyWidth, u.valleyFloor),
    vOn: cover ? u.valley : float(0), roadCx: roadCenterX(u, vec2(xz).y), roadOn: u.road, rp: vec2(u.railX, u.rail),
  });
  const ns = step(4, f.w);
  return { crop: f.x, edge: f.y, id: f.z, hay: f.w.sub(ns.mul(4)), ns };
}

// grass's dead-leaf share about its mean (research grass-far/01): patches are the share of cured litter, not
// brightness, at every scale from 1.6 to 85 m. Each octave fades by the pixel's ground footprint `fpx` (meters, the
// major axis): full at 5 px per cell, gone at 2, so ground detail holds as far as it can without shimmer. Callers that
// already sample the 1.6, 7, 28 or 85 m octaves (seeds 611, 613, 621, 623) pass them in `n`. The far shell (canopy.js)
// and the near blades (forage.js) share it, so the blades carry the patches they stand in. The largest patches follow
// the land: `knoll` (m, the ground above its mean at +-70 m) cures knolls first and keeps the lows green.
export function grassStraw(u, xz, fpx, n = {}, knoll = 0) {
  const g = (k, s, L) => n[k] ?? gnoiseNode(int(u.seed).add(s), xz.div(L));
  const oct = (k, s, L, a) => g(k, s, L).mul(a).mul(smoothstep(0.5, 0.2, fpx.div(L)));
  return oct('n16', 611, 1.6, 0.05).add(oct('n35', 615, 3.5, 0.07)).add(oct('n7', 613, 7, 0.1)).add(oct('n14', 619, 14, 0.12))
    .add(oct('n28', 621, 28, 0.14)).add(oct('n56', 625, 56, 0.1)).add(oct('n85', 623, 85, 0.06)).mul(1.7)
    .add(float(knoll).mul(0.16).clamp(-0.25, 0.25)).clamp(-0.35, 0.35);
}
export const STRAW_AXIS = [0xb0a468, 0x5d7a35]; // cured grass litter, green leaf (palette.hayStanding)
