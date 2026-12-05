// Sloughs (prairie potholes; docs/research/landcover/SYNTHESIS.md): small wetlands in low ground, open water ringed
// by cattails and sedges, the crops seeded around them. A field like the bluffs: one per cell at most, weighted to
// low ground; an elliptical outline with periodic noise. sloughSD(x, z) is the signed distance to the outer edge of
// the reed ring (negative inside). Saskatchewan's inventory counts ~25 wetlands per km2, mostly tiny (mean 0.4 ha);
// we place the visible ones (R 15-55 m). CPU and GPU twins.
//   rendering   sloughmesh.js: one instanced disk per slough: open water (sky mirror, Fresnel, sun glint) inside, a reed
//               ring of sloughReed m that rises to ~1.6 m at its inner edge (cattails) and falls to the ground outside
import {
  Fn, Loop, float, int, uint, vec2, vec3, cos, sin, atan, min, abs, pow, select, floor, sqrt, clamp, vec4,
} from 'three/tsl';
import { hash2, gnoise, U32 } from './noise.js';
import { hash2Node, gnoiseNode } from './noise-gpu.js';
import { roadClearCpu, roadD, terrainKey } from './road.js';
import { valleyClearCpu, valleyClear } from './valley.js';
import { gridDistCpu, gridDist } from './grid.js';

export const SALT = 70117;
// machines keep this far outside a basin's outline (its signed distance): they drive round on that contour, and the
// sprayer's wheel tracks there ring the basin (machinery.js dry, tracks.js trackDist)
export const DRY = 6;

// ---------- CPU ----------
// one cache key for everything sloughCellCpu / listSloughs read: terrain, valley, rail, grid, road + its own params
export const sloughKey = (p) => [terrainKey(p), p.sloughs, p.sloughCell, p.sloughDensity, p.fieldEdge, p.sloughOpen, p.sloughMeadow, p.sloughCropped].join('|');
export function sloughCellCpu(p, ci, cj) {
  const S = p.sloughCell;
  const seed = p.seed + SALT;
  const r = (k) => hash2(seed + k * 7919, ci, cj) / U32;
  const moist = gnoise(p.seed, ((ci + 0.5) * S) / p.hillWavelength, ((cj + 0.5) * S) / p.hillWavelength);
  const prob = p.sloughDensity * Math.min(Math.max(1 - 1.4 * moist, 0.05), 2.2);
  if (r(1) >= prob) return null;
  const cx = (ci + 0.5 + (r(2) - 0.5) * 0.6) * S, cz = (cj + 0.5 + (r(3) - 0.5) * 0.6) * S;
  const R = 15 + 40 * Math.pow(r(4), 2);
  const aspect = 1 + r(5) * 0.8;
  const rot = r(6) * Math.PI;
  if (p.road > 0.5 && roadClearCpu(p, cx, cz) < R * aspect + p.fieldEdge + 10) return null;
  if (!valleyClearCpu(p, cx, cz, R * aspect + 60)) return null; // none in the valley (valley.js)
  if (p.rail > 0.5 && Math.abs(cx - p.railX) < R * aspect + 25) return null; // none on the rail line
  // nor on a grid road (it would run into the basin's margin and stop there): 4.5 m of gravel, ditches to 10, then 5 clear
  if (p.gridRoads > 0.5 && gridDistCpu(cx, cz) < R * aspect + 15) return null;
  // July state (docs/research/wet-lows/SYNTHESIS.md): 0 open water, 1 wet meadow (no water), 2 dry basin (mud, a
  // foxtail ring, sometimes a salt rim); wetter cells (lower moist) lean toward open water
  const st = r(7) + 0.3 * moist - 0.25 * (R - 15) / 40; // (bigger basins are the more permanent ones)
  const open = p.sloughOpen, meadow = p.sloughMeadow, cropped = p.sloughCropped;
  // 3: cropped through (the canola runs across it, late, thin and greener: dark green wet depressions inside the
  // yellow, in the aerial reference); no slough mesh, the crop shell paints it
  const state = st < open ? 0 : st < open + meadow ? 1 : st < open + meadow + cropped ? 3 : 2;
  const salt = state === 2 && r(8) < 0.3 ? 1 : 0;
  return { cx, cz, R, aspect, rot, id: hash2(seed + 99991, ci, cj) % 65521, state, salt };
}
export function edgeCpu(id, th) { return 1 + 0.18 * gnoise(SALT + id, Math.cos(th) * 1.6 + id * 0.31, Math.sin(th) * 1.6); }
// GPU twin of edgeCpu: the outline's noise factor at angle th for basin id (cell test, mesh vertices and the mirror)
export const edgeNode = (id, th) => float(1).add(gnoiseNode(int(id).add(SALT), vec2(cos(th).mul(1.6).add(float(id).mul(0.31)), sin(th).mul(1.6))).mul(0.18));
// the reed belt's width round the rim, +-35% in bays and points ~10 m apart (a belt of one width would make the water's edge
// one clean line parallel to the shore): inside a basin, distances are scaled by this so every user of the belt's
// sloughReed meters (mesh, cattails, mirror, birds) sees the same wavy water line
function reedKCpu(id, th) { return 1 / (1 + 0.35 * gnoise(SALT + 11 + id, Math.cos(th) * 3.2 + id * 0.53, Math.sin(th) * 3.2)); }
export const reedK = (id, th) => float(1).div(float(1).add(gnoiseNode(int(id).add(SALT + 11), vec2(cos(th).mul(3.2).add(float(id).mul(0.53)), sin(th).mul(3.2))).mul(0.35)));
// signed distance to the nearest keep-out basin (every state but cropped-through), the CPU twin of sloughSD
export function sloughSDCpu(p, x, z) {
  if (p.sloughs < 0.5) return 1e9;
  const S = p.sloughCell, i0 = Math.floor(x / S - 0.5), j0 = Math.floor(z / S - 0.5);
  let best = 1e9;
  for (let i = i0; i <= i0 + 1; i++) for (let j = j0; j <= j0 + 1; j++) {
    const b = sloughCellCpu(p, i, j);
    if (b && b.state !== 3) best = Math.min(best, basinSD(b, x, z));
  }
  return best;
}
export function basinSD(b, x, z) {
  const dx = x - b.cx, dz = z - b.cz, c = Math.cos(-b.rot), sn = Math.sin(-b.rot);
  const lx = (dx * c - dz * sn) / (b.R * b.aspect), lz = (dx * sn + dz * c) / b.R;
  const th = Math.atan2(lz, lx), sd = (Math.hypot(lx, lz) - edgeCpu(b.id, th)) * b.R;
  return sd < 0 ? sd * reedKCpu(b.id, th) : sd;
}
export function listSloughs(p, x, z, range, out) {
  const S = p.sloughCell;
  out.length = 0;
  if (p.sloughs < 0.5) return out;
  const i0 = Math.floor((x - range) / S), i1 = Math.floor((x + range) / S);
  const j0 = Math.floor((z - range) / S), j1 = Math.floor((z + range) / S);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const b = sloughCellCpu(p, i, j);
    if (b && Math.hypot(b.cx - x, b.cz - z) < range) out.push(b);
  }
  return out;
}

// ---------- GPU ----------
const selectState = (st, sh) => {
  const isOpen = st.lessThan(sh.x);
  const lo = sh.x.add(sh.y);
  const isCrop = st.greaterThanEqual(lo).and(st.lessThan(lo.add(sh.z)));
  return select(sh.w.lessThan(0.5), isCrop.not(), select(sh.w.lessThan(1.5), isOpen, isCrop));
};
const cellFn = Fn(({ xz, ci, cj, vz, vw, von, vfar, rp, seed, S, density, hillWl, road, roadX, curve, curveLen, edgeMin, off, sh }) => {
  const s2 = seed.add(SALT);
  const r = (k) => float(hash2Node(s2.add(k * 7919), ci, cj)).mul(1 / U32);
  const moist = gnoiseNode(seed, vec2(float(ci).add(0.5).mul(S), float(cj).add(0.5).mul(S)).div(hillWl));
  const prob = density.mul(clamp(float(1).sub(moist.mul(1.4)), 0.05, 2.2));
  const cx = float(ci).add(0.5).add(r(2).sub(0.5).mul(0.6)).mul(S);
  const cz = float(cj).add(0.5).add(r(3).sub(0.5).mul(0.6)).mul(S);
  const R = float(15).add(pow(r(4), 2).mul(40));
  const aspect = float(1).add(r(5).mul(0.8));
  const rot = r(6).mul(Math.PI);
  const id = hash2Node(s2.add(99991), ci, cj).mod(uint(65521));
  const dRoad = abs(roadD({ roadX, roadCurve: curve, roadCurveLen: curveLen }, vec2(cx, cz))).sub(off).max(0);
  const present = r(1).lessThan(prob).and(road.lessThan(0.5).or(dRoad.greaterThanEqual(R.mul(aspect).add(edgeMin))))
    .and(vfar.greaterThan(0.5).or(valleyClear({ valleyZ: vz, valleyWidth: vw, valley: von }, vec2(cx, cz), R.mul(aspect).add(60))))
    .and(rp.y.lessThan(0.5).or(abs(cx.sub(rp.x)).greaterThan(R.mul(aspect).add(25))))
    .and(rp.z.lessThan(0.5).or(gridDist(vec2(cx, cz)).greaterThan(R.mul(aspect).add(15))))
    // sh = (open, meadow, cropped shares, mode): mode 0 every basin but the cropped-through ones (keep-outs), 1 only
    // those holding water (cattails), 2 only the cropped-through ones (the shell's late-green patches)
    .and(selectState(r(7).add(moist.mul(0.3)).sub(R.sub(15).div(40).mul(0.25)), sh));
  const d0 = xz.sub(vec2(cx, cz));
  const c = cos(rot.negate()), sn = sin(rot.negate());
  const lx = d0.x.mul(c).sub(d0.y.mul(sn)).div(R.mul(aspect));
  const lz = d0.x.mul(sn).add(d0.y.mul(c)).div(R);
  const th = atan(lz, lx);
  const edge = edgeNode(id, th);
  const sd0 = sqrt(lx.mul(lx).add(lz.mul(lz))).sub(edge).mul(R);
  const sd = select(sd0.lessThan(0), sd0.mul(reedK(id, th)), sd0);
  return select(present, sd, float(1e9));
}, {
  xz: 'vec2', ci: 'int', cj: 'int', vz: 'float', vw: 'float', von: 'float', vfar: 'float', rp: 'vec3', seed: 'int', S: 'float', density: 'float', hillWl: 'float', road: 'float',
  roadX: 'float', curve: 'float', curveLen: 'float', edgeMin: 'float', off: 'float', sh: 'vec4', return: 'float',
});
const sdFn = Fn(({ n, vz, vw, von, rp, xz, seed, S, density, hillWl, road, roadX, curve, curveLen, edgeMin, off, on, sh }) => {
  const ci0 = int(floor(xz.x.div(S).sub(0.5))), cj0 = int(floor(xz.y.div(S).sub(0.5)));
  // a real loop over the 2x2 cells, its bound a uniform (n = 4): the compiler cannot unroll it, so the cell code is
  // compiled once instead of four times (hot-reload compile time, docs/HARNESS.md)
  // far from the valley, every cell around is clear: one band test here instead of one per cell (|| short-circuits)
  const vfar = select(valleyClear({ valleyZ: vz, valleyWidth: vw, valley: von }, xz, 1200), float(1), float(0));
  const best = float(1e9).toVar();
  Loop({ start: int(0), end: n }, ({ i }) => {
    const di = i.shiftRight(int(1)), dj = i.bitAnd(int(1));
    best.assign(min(best, cellFn({ xz, ci: ci0.add(di), cj: cj0.add(dj), vz, vw, von, vfar, rp, seed, S, density, hillWl, road, roadX, curve, curveLen, edgeMin, off, sh })));
  });
  return select(on.greaterThan(0.5), best, float(1e9));
}, {
  n: 'int', vz: 'float', vw: 'float', von: 'float', rp: 'vec3', xz: 'vec2', seed: 'int', S: 'float', density: 'float', hillWl: 'float', road: 'float', roadX: 'float',
  curve: 'float', curveLen: 'float', edgeMin: 'float', off: 'float', on: 'float', sh: 'vec4', return: 'float',
});
// the one cell under xz only (a quarter of sloughSD's cost; a basin's edge spilling into the next cell is missed):
// enough for a soft patch, as the crop shell's cropped-through lows per vertex
export function sloughCellSD(u, xz, { cropped = false } = {}) {
  const p = vec2(xz);
  const vfar = select(valleyClear({ valleyZ: u.valleyZ, valleyWidth: u.valleyWidth, valley: u.valley }, p, 1200), float(1), float(0));
  return select(u.sloughs.greaterThan(0.5), cellFn({
    xz: p, ci: int(floor(p.x.div(u.sloughCell))), cj: int(floor(p.y.div(u.sloughCell))), vz: u.valleyZ, vw: u.valleyWidth,
    von: u.valley, vfar, rp: vec3(u.railX, u.rail, u.gridRoads), seed: int(u.seed), S: u.sloughCell, density: u.sloughDensity,
    hillWl: u.hillWavelength, road: u.road, roadX: u.roadX, curve: u.roadCurve, curveLen: u.roadCurveLen,
    edgeMin: u.fieldEdge.add(10), off: u.roadOff, sh: vec4(u.sloughOpen, u.sloughMeadow, u.sloughCropped, float(cropped ? 2 : 0)),
  }), float(1e9));
}
// openOnly: the distance to the nearest slough holding open water (cattails); cropped: to the nearest cropped-through
// basin (the shell's late-green patches); otherwise to any other basin (keep-outs)
export function sloughSD(u, xz, { openOnly = false, cropped = false } = {}) {
  return sdFn({
    n: u.cells4, vz: u.valleyZ, vw: u.valleyWidth, von: u.valley, rp: vec3(u.railX, u.rail, u.gridRoads), xz: vec2(xz),
    seed: int(u.seed), S: u.sloughCell, density: u.sloughDensity, hillWl: u.hillWavelength,
    road: u.road, roadX: u.roadX, curve: u.roadCurve, curveLen: u.roadCurveLen, edgeMin: u.fieldEdge.add(10),
    off: u.roadOff, on: u.sloughs, sh: vec4(u.sloughOpen, u.sloughMeadow, u.sloughCropped, float(cropped ? 2 : openOnly ? 1 : 0)),
  });
}
