// Land cover (docs/research/landcover/SYNTHESIS.md): which crop stands where. A pure function of (seed, x, z) on the
// Dominion Land Survey grid: quarter sections of 805 m, north-south aligned; a quarter is one field (60%) or halves
// split north-south (20%) or east-west (20%); each field draws a crop by weight. CPU and GPU twins (same integer
// hash), so tiles, plants and the far shell agree. The quarters east of the highway at the origin stay canola: the
// golden views and the pixel metric are canola views.
import { Fn, float, int, uint, vec2, vec3, vec4, floor, select, min, max, abs, step, fract, sin, smoothstep, mix, clamp, length, ceil, hash } from 'three/tsl';
import { valleyCpu, valleyAt, valleyClearCpu, valleyClear, roadCouleeClearCpu, roadCouleeClear } from './valley.js';
import { roadCenterXcpu, roadCenterX, roadClear } from './road.js';
import { swaleSW } from './swale.js';
import { hash2, U32, sstep } from './noise.js';
import { hash2Node, gnoiseNode } from './noise-gpu.js';
import { sloughSD, DRY } from './slough.js';

import { Q, GRID_NS, GRID_EW, gridDistCpu, gridDist, GRID_PLANT_EDGE } from './grid.js';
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
const SALT = 50021;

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

// Rail towns (docs/research/rail/SYNTHESIS.md, item 7): a town every TOWN_SPACING m along the line (12-16 km, the
// one-day wagon haul; lane 3 OPENED), jittered, on the east side of the tracks between the line and the highway.
// The lot is grass (no crops): the GPU twin is in yardFn. A town k sits at z = TOWN_Z0 + k * TOWN_SPACING + jitter.
export const TOWN_SPACING = 14000, TOWN_Z0 = -2600, TOWN_X0 = 10, TOWN_X1 = 330, TOWN_HALF = 280;
export function townCpu(p, k) {
  const j = hash2(p.seed + SALT + 211, k, 77) / U32;
  const zc = TOWN_Z0 + k * TOWN_SPACING + (k === 0 ? 0 : (j - 0.5) * 3000);
  return { k, zc, x0: p.railX + TOWN_X0, x1: p.railX + TOWN_X1, z0: zc - TOWN_HALF, z1: zc + TOWN_HALF, id: hash2(p.seed + SALT + 223, k, 5) };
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


// Farmyards (landcover research lane 2: ~13 farm operations per township in SK, so ~1 quarter in 10 holds a yard):
// a square lot of YARD m in one corner of the quarter, inset by the road allowance; the golden quarters stay open.
export const YARD = 170, INSET = 25;
// the lane: from the grid road's gravel (its centerline 25 m out from the lot's outer corner) in along a at b = 93 to
// the working yard (a, b: meters in from the corner; [start a, b, half width])
export const LANE = [-21, 93, 3.5];
export function yardOfCpu(p, qi, qj) {
  const seed = p.seed + SALT + 101;
  const h = hash2(seed, qi, qj) / U32;
  const hero = qi >= 0 && qi <= 4 && qj >= -3 && qj <= 2;
  if (hero || h >= p.farmDensity) return null;
  // corner: bit 0 east, bit 1 north. The outer corner faces the grid roads (a farmstead sits on its road, the lane out to
  // it): a north-south road runs on one x edge of every quarter (east when qi is even), an east-west one on a z edge of
  // half of them (north when qj is 1 mod 4, south when 2); the other half pick their z side by hash
  const c = ((qi & 1) === 0 ? 1 : 0) | ((qj & 3) === 1 ? 2 : (qj & 3) === 2 ? 0 : (hash2(seed + 3, qi, qj) % 4) & 2);
  const sx = c & 1 ? -1 : 1, sz = c & 2 ? -1 : 1; // inward directions
  const ox = qi * Q + (c & 1 ? Q - INSET : INSET), oz = qj * Q + (c & 2 ? Q - INSET : INSET);
  const lcx = ox + (sx * YARD) / 2, lcz = oz + (sz * YARD) / 2;
  if (!valleyClearCpu(p, lcx, lcz, 150) || !roadCouleeClearCpu(p, lcx, lcz, 120)) return null; // none in the valley
  if (p.rail > 0.5 && Math.abs(lcx - p.railX) < YARD / 2 + 60) return null; // none on the rail line
  return { qi, qj, ox, oz, sx, sz, id: hash2(seed + 9, qi, qj) };
}

// is (x, z) on a farmyard's or a rail town's lot (yardFn's CPU twin, without its margin)
export function yardAtCpu(p, x, z) {
  const y = yardOfCpu(p, Math.floor(x / Q), Math.floor(z / Q));
  if (y) {
    const a = (x - y.ox) * y.sx, b = (z - y.oz) * y.sz;
    if ((a > -8 && a < YARD && b > -8 && b < YARD) || (a > LANE[0] && a < 0 && Math.abs(b - LANE[1]) < LANE[2])) return true;
  }
  if (p.rail < 0.5 || x < p.railX + TOWN_X0 || x > p.railX + TOWN_X1) return false;
  const t = townCpu(p, Math.floor((z - TOWN_Z0) / TOWN_SPACING + 0.5));
  return Math.abs(z - t.zc) < TOWN_HALF;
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

// 1 inside a farmyard lot (crops keep out), GPU twin of yardOfCpu
const yardFn = Fn(({ xz, seed, dens, vz, vw, von, vd, vf, rx, rc, ron, rp, mg }) => {
  const qi = int(floor(xz.x.div(Q))), qj = int(floor(xz.y.div(Q)));
  const s = seed.add(SALT + 101);
  const h = float(hash2Node(s, qi, qj)).div(U32);
  const hero = qi.greaterThanEqual(0).and(qi.lessThanEqual(4)).and(qj.greaterThanEqual(-3)).and(qj.lessThanEqual(2));
  const c = hash2Node(s.add(3), qi, qj).mod(uint(4)), qm = qj.bitAnd(int(3)); // (as yardOfCpu: the corner faces the roads)
  const east = qi.bitAnd(int(1)).equal(int(0)), north = qm.equal(int(1)).or(qm.notEqual(int(2)).and(c.bitAnd(uint(2)).equal(uint(2))));
  const lx = xz.x.sub(float(qi).mul(Q)), lz = xz.y.sub(float(qj).mul(Q));
  const ix = select(east, float(Q - INSET).sub(lx), lx.sub(INSET)); // meters into the lot from its outer corner
  const iz = select(north, float(Q - INSET).sub(lz), lz.sub(INSET));
  const inside = ix.greaterThan(mg.negate().sub(8)).and(ix.lessThan(mg.add(YARD))).and(iz.greaterThan(mg.negate().sub(8))).and(iz.lessThan(mg.add(YARD)))
    .or(ix.greaterThan(mg.negate().add(LANE[0])).and(ix.lessThan(0)).and(abs(iz.sub(LANE[1])).lessThan(mg.add(LANE[2])))); // the lane out
  const lotC = vec2(select(east, float(Q - INSET - YARD / 2), float(INSET + YARD / 2)).add(float(qi).mul(Q)),
    select(north, float(Q - INSET - YARD / 2), float(INSET + YARD / 2)).add(float(qj).mul(Q)));
  const vu = { valleyZ: vz, valleyWidth: vw, valley: von, valleyDepth: vd, valleyFloor: vf, roadX: rx, roadCurve: rc, road: ron };
  const clear = valleyClear(vu, lotC, 150).and(roadCouleeClear(vu, lotC, 120))
    .and(rp.y.lessThan(0.5).or(abs(lotC.x.sub(rp.x)).greaterThan(YARD / 2 + 60)));
  // rail towns: the lot is grass too (townCpu)
  const tk = floor(xz.y.sub(TOWN_Z0).div(TOWN_SPACING).add(0.5));
  const tj = float(hash2Node(seed.add(SALT + 211), int(tk), int(77))).div(U32);
  const tzc = float(TOWN_Z0).add(tk.mul(TOWN_SPACING)).add(select(tk.equal(0), float(0), tj.sub(0.5).mul(3000)));
  const town = rp.y.greaterThan(0.5).and(xz.x.greaterThan(rp.x.add(TOWN_X0).sub(mg))).and(xz.x.lessThan(rp.x.add(TOWN_X1).add(mg)))
    .and(abs(xz.y.sub(tzc)).lessThan(mg.add(TOWN_HALF)));
  const farm = hero.not().and(h.lessThan(dens)).and(inside).and(clear);
  // vec3(1 inside a lot, then the farm lot's own coordinates: meters in from its outer corner; in a town -999 and
  // meters north of its center (its streets, world.js))
  return vec3(select(farm.or(town), float(1), float(0)), select(farm, ix, float(-999)), select(farm, iz, select(town, xz.y.sub(tzc), float(-999))));
}, { xz: 'vec2', seed: 'int', dens: 'float', vz: 'float', vw: 'float', von: 'float', vd: 'float', vf: 'float', rx: 'float', rc: 'float', ron: 'float', rp: 'vec2', mg: 'float', return: 'vec3' });
// (mg grows every lot by that many meters: the terrain's per-vertex test for 'a lot edge crosses this quad')
export function yardLocal(u, xz, mg = 0) { return yardFn({ xz: vec2(xz), seed: int(u.seed), dens: u.farmDensity, vz: u.valleyZ, vw: u.valleyWidth, von: u.valley, vd: u.valleyDepth, vf: u.valleyFloor, rx: u.roadX, rc: u.roadCurve, ron: u.road, rp: vec2(u.railX, u.rail), mg: float(mg) }); }
export function yardAt(u, xz, mg = 0) { return yardLocal(u, xz, mg).x; }
// What covers a farm lot where nothing is built, from its coordinates (yardLocal .yz; the layout is farmyards.js):
// vec2(gravel, mown lawn), each 0..1 with ragged edges; the rest is rank, unmown grass. Gravel is the working yard
// in front of the machine shed, the bins and the quonset, with the lane in from the grid road; the lawn is
// round the house. From above the lot was one mown green plane with a crisp rim (a game board).
export const yardSurface = Fn(([ab]) => {
  const box = (c, h, r) => { const d = abs(ab.sub(vec2(c[0], c[1]))).sub(vec2(h[0], h[1])); return length(max(d, 0)).add(min(max(d.x, d.y), 0)).sub(r); };
  // (a 0.5 m octave and a narrow ramp: the gravel's edge is ragged and crisp, grass tufts biting into it; a 1.6 m ramp
  // over 6 m noise was a smear meters wide at eye height, jq-a0)
  const n = gnoiseNode(int(7301), ab.div(6)).mul(2.5).add(gnoiseNode(int(7303), ab.div(1.8)).mul(0.8)).add(gnoiseNode(int(7305), ab.div(0.5)).mul(0.45));
  const g = min(min(box([102, 128], [54, 26], 8), box([110, 80], [26, 14], 6)), box([39.5, LANE[1]], [60.5, LANE[2]], 1)).add(n);
  const l = box([62, 62], [22, 22], 10).add(n.mul(1.5));
  return vec2(smoothstep(0.3, -0.3, g), smoothstep(1.5, -1.5, l).mul(smoothstep(-0.3, 0.3, g)));
});

// Sprayer wheel tracks (landcover research lane 1: tram lines follow the sprayer's wheels; booms 80-120 ft, UNVERIFIED;
// a grower example with 10 ft wheel spacing, SNIPPET), laid out as a controlled-traffic field is driven (machinery
// research 04; the Kentucky drone film's aerial): nL headland loops (1, or 2 in two fields of five) run round the
// field BOOM/2 + i BOOM inside its edge, corners rounded; the passes run with the field's seeding direction, the
// first one boom inside the side headlands, straight between the end headlands, and join in U-turns of radius
// BOOM/2 whose apex touches the innermost loop. Each line is a pair of wheel tracks GAUGE apart. machinery.js drives
// the same lines (sprayLinesCpu). Returns meters from the nearest wheel track's center line.
export const BOOM = 36.6, GAUGE = 3.05, CORNER = 9;
export function sprayLinesCpu(f) {
  const id = f.id / U32, fr = (x) => x - Math.floor(x);
  const ns = fr(Math.fround(id * 7.3)) >= 0.5, nL = fr(Math.fround(id * 5.7)) >= 0.6 ? 2 : 1, H = nL * BOOM;
  const c0 = ns ? f.x0 : f.z0, c1 = ns ? f.x1 : f.z1, a0 = ns ? f.z0 : f.x0, a1 = ns ? f.z1 : f.x1;
  const kmax = Math.floor((c1 - c0 - 2 * H - BOOM) / BOOM), cs = [];
  for (let k = 0; k <= kmax; k++) cs.push(c0 + H + BOOM / 2 + k * BOOM);
  return { ns, nL, H, c0, c1, a0, a1, cs };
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
// sd: the keep-out slough distance at xz when the caller has it (sloughSD)
export function trackDist(u, xz, f, sd = sloughSD(u, xz)) {
  const R = BOOM / 2, G2 = GAUGE / 2;
  const rc = fieldRect(u, xz), X0 = rc.x, Z0 = rc.y, X1 = rc.z, Z1 = rc.w;
  const ns = fract(f.id.mul(7.3)).greaterThanEqual(0.5);
  const c = select(ns, xz.x, xz.y), a = select(ns, xz.y, xz.x);
  const c0 = select(ns, X0, Z0), c1 = select(ns, X1, Z1), a0 = select(ns, Z0, X0), a1 = select(ns, Z1, X1);
  const nL = float(1).add(step(0.6, fract(f.id.mul(5.7)))), H = nL.mul(BOOM);
  const kmax = floor(c1.sub(c0).sub(H.mul(2)).sub(BOOM).div(BOOM));
  const cb = c0.add(H).add(R); // pass 0
  // straight passes between the end headlands
  const k = clamp(floor(c.sub(cb).div(BOOM).add(0.5)), 0, kmax.max(0));
  const inMid = a.greaterThan(a0.add(H)).and(a.lessThan(a1.sub(H))).and(kmax.greaterThanEqual(0));
  const dPass = select(inMid, abs(abs(c.sub(cb.add(k.mul(BOOM)))).sub(G2)), float(1e4));
  // U-turns: at the far end passes 2j and 2j + 1 join, at the near end 2j + 1 and 2j + 2
  const jf = clamp(floor(c.sub(cb).sub(R).div(2 * BOOM).add(0.5)), 0, floor(kmax.sub(1).div(2)).max(0));
  const rf = length(vec2(c.sub(cb.add(R).add(jf.mul(2 * BOOM))), a.sub(a1.sub(H))));
  const dFar = select(a.greaterThan(a1.sub(H)).and(kmax.greaterThanEqual(1)), abs(abs(rf.sub(R)).sub(G2)), float(1e4));
  const jn = clamp(floor(c.sub(cb).sub(R * 3).div(2 * BOOM).add(0.5)), 0, floor(kmax.sub(2).div(2)).max(0));
  const rn = length(vec2(c.sub(cb.add(R * 3).add(jn.mul(2 * BOOM))), a.sub(a0.add(H))));
  const dNear = select(a.lessThan(a0.add(H)).and(kmax.greaterThanEqual(2)), abs(abs(rn.sub(R)).sub(G2)), float(1e4));
  // headland loops: rounded rectangles inset R + i BOOM
  const pc = vec2(c.sub(c0.add(c1).mul(0.5)).abs(), a.sub(a0.add(a1).mul(0.5)).abs());
  const loop = (d) => {
    const q = pc.sub(vec2(c1.sub(c0).mul(0.5), a1.sub(a0).mul(0.5))).add(d + CORNER);
    return abs(abs(length(max(q, 0)).add(min(max(q.x, q.y), 0)).sub(CORNER)).sub(G2));
  };
  const dLoop = min(loop(R), select(nL.greaterThan(1.5), loop(R + BOOM), float(1e4)));
  // the sprayer's way in: a quarter turn of radius R from the inner loop's near side onto pass 0 (machinery.js)
  const dJoin = select(c.greaterThan(c0.add(H)).and(a.lessThan(a0.add(H))),
    abs(abs(length(vec2(c.sub(c0.add(H)), a.sub(a0.add(H)))).sub(R)).sub(G2)), float(1e4));
  // round a slough the machine drives the contour DRY m outside its outline (machinery.js dry): the tracks ring it,
  // and the straight ones stop there
  const dRing = abs(abs(sd.sub(DRY)).sub(G2));
  return min(select(sd.greaterThan(DRY), min(min(min(dPass, dLoop), min(dFar, dNear)), dJoin), float(1e4)), dRing);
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

// Wheel tracks in cut hay (machinery research 04): the windrower straddles the windrow it lays, and the tractor and
// round baler straddle it again when baling (the baler in the tractor's lines), so each windrow line carries a pair
// of tracks per machine, joined at the
// line ends by U-turn arcs of radius WINDROW/2 (hay.js balerAt: lines in order across the field, alternating
// direction, b = HAY_INSET inside the ends). Tracks exist where the machine has been: every line of a field already cut
// (or baled), and in the field being cut (baled) the lines behind the machine (u.cutProg, u.baleProg).
// Returns vec2(m to the nearest windrower track's center line, m to the nearest tractor or baler track's).
const HAY_TREAD = { windrower: 3.0, baling: 2.0 }; // wheel centers (MacDon M1170 2.93-3.29 m, OPENED; tractor and baler ~2.0 m, UNVERIFIED)
export function hayTracks(u, xz, f, hay, sd = sloughSD(u, xz)) {
  const W = WINDROW, R = W / 2, ns = f.ns.greaterThan(0.5);
  const across = select(ns, xz.x, xz.y), along = select(ns, xz.y, xz.x);
  const rc = fieldRect(u, xz);
  const c0 = select(ns, rc.x, rc.y), c1 = select(ns, rc.z, rc.w), b0 = select(ns, rc.y, rc.x).add(HAY_INSET), b1 = select(ns, rc.w, rc.z).sub(HAY_INSET);
  const li0 = ceil(c0.add(HAY_INSET).div(W).sub(0.5)), li1 = ceil(c1.sub(HAY_INSET).div(W).sub(0.5)).sub(1);
  const cl0 = li0.add(0.5).mul(W), nk = li1.sub(li0); // line slots 0..nk
  // passes: the line this point is on
  const li = clamp(floor(across.div(W)), li0, li1), cl = li.add(0.5).mul(W), dc = abs(across.sub(cl));
  const inPass = along.greaterThan(b0).and(along.lessThan(b1)).and(nk.greaterThanEqual(0));
  // U-turns: slots 2j, 2j + 1 join at the far end (b1), 2j + 1, 2j + 2 at the near end (b0)
  const kf = floor(across.sub(cl0).sub(R).div(2 * W).add(0.5)).mul(2), kn = floor(across.sub(cl0).sub(R + W).div(2 * W).add(0.5)).mul(2).add(1);
  const kA = select(along.greaterThanEqual(b1), clamp(kf, 0, nk.sub(1)), clamp(kn, 1, nk.sub(1)));
  const okA = select(along.greaterThanEqual(b1), nk.greaterThanEqual(1), nk.greaterThanEqual(2)).and(inPass.not());
  const cA = cl0.add(kA.mul(W)); // the arc's first line
  const rho = length(vec2(across.sub(cA.add(R)), along.sub(select(along.greaterThanEqual(b1), b1, b0))));
  const arcSide = select(along.greaterThanEqual(b1), along.greaterThanEqual(b1), along.lessThanEqual(b0));
  // where each machine has been: a pass point behind it on its line, an arc once its first line is done
  const behind = (prog, c) => c.lessThan(prog.x.sub(1)).or(abs(c.sub(prog.x)).lessThan(1).and(along.sub(prog.y).mul(prog.z).lessThan(0)));
  const inR = (r) => xz.x.greaterThan(r.x).and(xz.x.lessThan(r.z)).and(xz.y.greaterThan(r.y)).and(xz.y.lessThan(r.w));
  const cutDone = inR(u.cutRect).and(abs(hay.sub(HAY.standing)).lessThan(0.5)).and(select(inPass, behind(u.cutProg, cl), cA.lessThan(u.cutProg.x.sub(1))));
  const windrowed = hay.greaterThan(1.5).or(cutDone).and(f.crop.equal(float(PASTURE)));
  const baleDone = inR(u.baleRect).and(abs(hay.sub(HAY.windrows)).lessThan(0.5)).and(select(inPass, behind(u.baleProg, cl), cA.lessThan(u.baleProg.x.sub(1))));
  const baled = hay.greaterThan(2.5).or(baleDone).and(f.crop.equal(float(PASTURE)));
  // (round a slough on its DRY contour, as trackDist)
  const pair = (T) => min(select(sd.greaterThan(DRY), select(inPass, abs(dc.sub(T / 2)), select(okA.and(arcSide), abs(abs(rho.sub(R)).sub(T / 2)), float(1e4))), float(1e4)),
    abs(abs(sd.sub(DRY)).sub(T / 2)));
  const dW = select(windrowed, pair(HAY_TREAD.windrower), float(1e4));
  const dB = select(baled, pair(HAY_TREAD.baling), float(1e4)); // the baler runs in the tractor's lines
  return vec2(dW, dB);
}

// in the field being cut (hay.js, the nearest one), standing hay behind the windrower reads as windrows (hay state 2)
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

// meters from xz to the hay laid so far in the field being cut (0 on it): the windrows of the passes before the current
// one, the current pass behind the machine, all inside cutRect. The shell (canopy.js) ramps standing hay down over it:
// a 0.55 -> 0.08 m step set per vertex zigzagged across the polar mesh's triangles at the cut edge
export function cutHayDist(u, xz, ns) {
  const across = select(ns.greaterThan(0.5), xz.x, xz.y), along = select(ns.greaterThan(0.5), xz.y, xz.x);
  const lo = floor(u.cutProg.x.div(WINDROW)).mul(WINDROW); // the current pass's low edge (cutProg.x is its center)
  const ahead = along.sub(u.cutProg.y).mul(u.cutProg.z);
  const laid = min(across.sub(lo), length(vec2(max(across.sub(lo.add(WINDROW)), 0), max(ahead, 0))));
  const r = u.cutRect;
  const out = length(vec2(max(max(r.x.sub(xz.x), xz.x.sub(r.z)), 0), max(max(r.y.sub(xz.y), xz.y.sub(r.w)), 0)));
  return max(max(laid, out), 0);
}
export function cutHay(u, xz, hay, ns) {
  const inCut = xz.x.greaterThan(u.cutRect.x).and(xz.x.lessThan(u.cutRect.z)).and(xz.y.greaterThan(u.cutRect.y)).and(xz.y.lessThan(u.cutRect.w));
  const across = select(ns.greaterThan(0.5), xz.x, xz.y), along = select(ns.greaterThan(0.5), xz.y, xz.x);
  const c = floor(across.div(WINDROW)).add(0.5).mul(WINDROW);
  const laid = c.lessThan(u.cutProg.x.sub(1)).or(abs(c.sub(u.cutProg.x)).lessThan(1).and(along.sub(u.cutProg.y).mul(u.cutProg.z).lessThan(0)));
  return select(inCut.and(laid).and(abs(hay.sub(1)).lessThan(0.5)), float(2), hay);
}
