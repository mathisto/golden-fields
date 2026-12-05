// Farmyards and rail towns (docs/research/landcover/SYNTHESIS.md lane 2; docs/research/rail): where a lot stands, CPU
// and GPU twins on the same integer hash, so terrain, plants, trees and the placers agree. A leaf of the land cover:
// landcover.js (plantsMayStand) reads yardAt from here, so nothing here imports landcover.js.
import { Fn, float, int, uint, vec2, vec3, floor, select, min, max, abs, smoothstep, length } from 'three/tsl';
import { valleyClearCpu, valleyClear, roadCouleeClearCpu, roadCouleeClear } from './valley.js';
import { hash2, U32 } from './noise.js';
import { hash2Node, gnoiseNode } from './noise-gpu.js';
import { Q, SALT } from './grid.js';

// Rail towns (docs/research/rail/SYNTHESIS.md, item 7): a town every TOWN_SPACING m along the line (12-16 km, the
// one-day wagon haul; lane 3 OPENED), jittered, on the east side of the tracks between the line and the highway.
// The lot is grass (no crops): the GPU twin is in yardFn. A town k sits at z = TOWN_Z0 + k * TOWN_SPACING + jitter.
export const TOWN_SPACING = 14000, TOWN_Z0 = -2600, TOWN_X0 = 10, TOWN_X1 = 330, TOWN_HALF = 280;
export function townCpu(p, k) {
  const j = hash2(p.seed + SALT + 211, k, 77) / U32;
  const zc = TOWN_Z0 + k * TOWN_SPACING + (k === 0 ? 0 : (j - 0.5) * 3000);
  return { k, zc, x0: p.railX + TOWN_X0, x1: p.railX + TOWN_X1, z0: zc - TOWN_HALF, z1: zc + TOWN_HALF, id: hash2(p.seed + SALT + 223, k, 5) };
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
