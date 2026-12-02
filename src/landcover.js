// Land cover (docs/research/landcover/SYNTHESIS.md): which crop stands where. A pure function of (seed, x, z) on the
// Dominion Land Survey grid: quarter sections of 805 m, north-south aligned; a quarter is one field (60%) or halves
// split north-south (20%) or east-west (20%); each field draws a crop by weight. CPU and GPU twins (same integer
// hash), so tiles, plants and the far shell agree. The quarters east of the highway at the origin stay canola: the
// golden views and the pixel metric are canola views.
import { Fn, float, int, uint, vec2, vec4, floor, select, min, abs } from 'three/tsl';
import { hash2 } from './noise.js';
import { hash2Node } from './noise-gpu.js';

export const Q = 805; // m, a quarter section
export const CROPS = ['canola', 'wheat', 'durum', 'lentils', 'peas', 'flax', 'pasture'];
const WEIGHTS = [0.34, 0.24, 0.14, 0.10, 0.06, 0.04, 0.08];
const CUM = []; { let c = 0; for (const w of WEIGHTS) { c += w; CUM.push(c); } }
const SALT = 50021;
const U32 = 4294967296;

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
  if (hero || r >= p.cropMix) crop = 0; // cropMix 0 = all canola; also scales how many fields leave canola
  return { crop, edge, id: hash2(seed + 13, qi * 5 + sub, qj) };
}
export function cropAtCpu(p, x, z) { return fieldAtCpu(p, x, z).crop; }

// Farmyards (landcover research lane 2: ~13 farm operations per township in SK, so ~1 quarter in 10 holds a yard):
// a square lot of YARD m in one corner of the quarter, inset by the road allowance; the golden quarters stay open.
export const YARD = 170, INSET = 25;
export function yardOfCpu(p, qi, qj) {
  const seed = p.seed + SALT + 101;
  const h = hash2(seed, qi, qj) / U32;
  const hero = qi >= 0 && qi <= 4 && qj >= -3 && qj <= 2;
  if (hero || h >= p.farmDensity) return null;
  const c = hash2(seed + 3, qi, qj) % 4; // corner: bit 0 east, bit 1 north
  const sx = c & 1 ? -1 : 1, sz = c & 2 ? -1 : 1; // inward directions
  const ox = qi * Q + (c & 1 ? Q - INSET : INSET), oz = qj * Q + (c & 2 ? Q - INSET : INSET);
  return { qi, qj, ox, oz, sx, sz, id: hash2(seed + 9, qi, qj) };
}

// ---------- GPU ----------
// vec4(crop, edge distance (m), field id hash in 0..1, 0); a WGSL function, uniforms passed in
const fieldFn = Fn(({ xz, seed, mixAmt }) => {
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
  crop = select(hero.or(r.greaterThanEqual(mixAmt)), float(0), crop);
  const id = float(hash2Node(s.add(13), qi.mul(5).add(sub), qj)).div(U32);
  return vec4(crop, edge, id, 0);
}, { xz: 'vec2', seed: 'int', mixAmt: 'float', return: 'vec4' });

// Grid roads (landcover research lane 2): gravel on the section lines, north-south every mile (2 quarters) and
// east-west every 2 miles; meters to the nearest one's centerline
export const GRID_NS = 2 * Q, GRID_EW = 4 * Q;
// lines sit at half-period offsets (still quarter lines), so none runs under the highway or out of the golden views
export function gridDistCpu(x, z) {
  const fx = x / GRID_NS - 0.5, fz = z / GRID_EW - 0.5;
  const dx = Math.abs(fx - Math.round(fx)) * GRID_NS, dz = Math.abs(fz - Math.round(fz)) * GRID_EW;
  return Math.min(dx, dz);
}
export function gridDist(xz) {
  const fx = xz.x.div(GRID_NS).sub(0.5), fz = xz.y.div(GRID_EW).sub(0.5);
  const dx = abs(fx.sub(floor(fx.add(0.5)))).mul(GRID_NS);
  const dz = abs(fz.sub(floor(fz.add(0.5)))).mul(GRID_EW);
  return min(dx, dz);
}

// 1 inside a farmyard lot (crops keep out), GPU twin of yardOfCpu
const yardFn = Fn(({ xz, seed, dens }) => {
  const qi = int(floor(xz.x.div(Q))), qj = int(floor(xz.y.div(Q)));
  const s = seed.add(SALT + 101);
  const h = float(hash2Node(s, qi, qj)).div(U32);
  const hero = qi.greaterThanEqual(0).and(qi.lessThanEqual(4)).and(qj.greaterThanEqual(-3)).and(qj.lessThanEqual(2));
  const c = hash2Node(s.add(3), qi, qj).mod(uint(4));
  const east = c.bitAnd(uint(1)).equal(uint(1)), north = c.bitAnd(uint(2)).equal(uint(2));
  const lx = xz.x.sub(float(qi).mul(Q)), lz = xz.y.sub(float(qj).mul(Q));
  const ix = select(east, float(Q - INSET).sub(lx), lx.sub(INSET)); // meters into the lot from its outer corner
  const iz = select(north, float(Q - INSET).sub(lz), lz.sub(INSET));
  const inside = ix.greaterThan(-8).and(ix.lessThan(YARD)).and(iz.greaterThan(-8)).and(iz.lessThan(YARD));
  return select(hero.not().and(h.lessThan(dens)).and(inside), float(1), float(0));
}, { xz: 'vec2', seed: 'int', dens: 'float', return: 'float' });
export function yardAt(u, xz) { return yardFn({ xz: vec2(xz), seed: int(u.seed), dens: u.farmDensity }); }

// { crop (0 = canola), edge (m to the nearest field edge), id (0..1 per field) }
export function fieldAt(u, xz) {
  const f = fieldFn({ xz: vec2(xz), seed: int(u.seed), mixAmt: u.cropMix });
  return { crop: f.x, edge: f.y, id: f.z };
}
