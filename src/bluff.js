// Aspen bluffs as a field (trees T2, docs/research/trees/SYNTHESIS.md). Nothing knows about a bluff; canola, the
// far canopy and the bluff shell all sample these functions.
//   bluff cells   a jittered grid (bluffCell m); a cell holds a bluff when a hash passes a density test weighted
//                 toward low ground (aspen keeps to depressions and moist spots: USDA Silvics, research lane 5)
//   outline       an ellipse (elongated, often along the survey grid) with periodic noise around its edge
//   bluffSD(x,z)  signed distance to the nearest bluff edge in meters (negative inside); checks the 2x2 cells around
//                 the point (cells are wider than any bluff)
//   shape         from the photos (reference/README.md): walls rise to ~62% of crown height at the edge, then a
//                 nearly flat, lumpy top (bluffmesh.js)
// CPU and GPU twins: same integer hash; floats differ (double vs f32), so they agree to tolerance, not bit for bit.
import { Fn, Loop, float, int, uint, vec2, cos, sin, atan, min, abs, mix, pow, select, floor, sqrt } from 'three/tsl';
import { hash2, gnoise, U32 } from './noise.js';
import { hash2Node, gnoiseNode } from './noise-gpu.js';
import { roadD, roadClearCpu } from './road.js';
import { valleyClearCpu, valleyClear } from './valley.js';

const SALT = 31337;

// ---------- CPU twin ----------
function bluffCellCpu(p, ci, cj) {
  const S = p.bluffCell;
  const seed = p.seed + SALT;
  const r = (k) => hash2(seed + k * 7919, ci, cj) / U32;
  const moist = gnoise(p.seed, ((ci + 0.5) * S) / p.hillWavelength, ((cj + 0.5) * S) / p.hillWavelength); // ~ -1..1
  const prob = p.bluffDensity * Math.min(Math.max(1 - 0.8 * moist, 0.2), 1.8);
  if (r(1) >= prob) return null;
  const cx = (ci + 0.5 + (r(2) - 0.5) * 0.5) * S, cz = (cj + 0.5 + (r(3) - 0.5) * 0.5) * S;
  const R = p.bluffRMin + (p.bluffRMax - p.bluffRMin) * Math.pow(r(4), 1.6);
  const aspect = 1 + r(5) * (p.bluffElong - 1);
  const rot = r(6) < 0.5 ? Math.round(r(7)) * Math.PI * 0.5 + (r(8) - 0.5) * 0.25 : r(7) * Math.PI;
  if (p.road > 0.5 && roadClearCpu(p, cx, cz) < R * aspect + p.fieldEdge + 12) return null;
  if (!valleyClearCpu(p, cx, cz, R * aspect + 60)) return null; // none in the valley (valley.js)
  if (p.rail > 0.5 && Math.abs(cx - p.railX) < R * aspect + 25) return null; // none on the rail line
  const H = p.treeHeightMin + (p.treeHeightMax - p.treeHeightMin) * r(9);
  return { ci, cj, cx, cz, R, aspect, rot, H, id: hash2(seed + 99991, ci, cj) % 65521 };
}

export function edgeCpu(id, theta) {
  return 1 + 0.22 * gnoise(SALT + id, Math.cos(theta) * 1.3 + id * 0.37, Math.sin(theta) * 1.3);
}
// GPU twin of edgeCpu: the outline's noise factor at angle th for bluff id (bluffSD's cell and the bluff shell)
export const edgeNode = (id, th) => float(1).add(gnoiseNode(int(id).add(SALT), vec2(cos(th).mul(1.3).add(float(id).mul(0.37)), sin(th).mul(1.3))).mul(0.22));

export function bluffSDcpu(p, x, z) {
  if (p.bluffs < 0.5) return 1e9;
  const S = p.bluffCell;
  const ci0 = Math.floor(x / S - 0.5), cj0 = Math.floor(z / S - 0.5);
  let best = 1e9;
  for (let di = 0; di < 2; di++) for (let dj = 0; dj < 2; dj++) {
    const b = bluffCellCpu(p, ci0 + di, cj0 + dj);
    if (!b) continue;
    const dx = x - b.cx, dz = z - b.cz;
    const c = Math.cos(-b.rot), s = Math.sin(-b.rot);
    const lx = (dx * c - dz * s) / (b.R * b.aspect), lz = (dx * s + dz * c) / b.R;
    const d = Math.hypot(lx, lz);
    const sd = (d - edgeCpu(b.id, Math.atan2(lz, lx))) * b.R;
    if (sd < best) best = sd;
  }
  return best;
}

// list the bluffs whose cells lie within range of a point (for the shell instances)
export function listBluffs(p, x, z, range, out) {
  const S = p.bluffCell;
  const i0 = Math.floor((x - range) / S), i1 = Math.floor((x + range) / S);
  const j0 = Math.floor((z - range) / S), j1 = Math.floor((z + range) / S);
  out.length = 0;
  if (p.bluffs < 0.5) return out;
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const b = bluffCellCpu(p, i, j);
    if (b && Math.hypot(b.cx - x, b.cz - z) < range) out.push(b);
  }
  return out;
}

// ---------- GPU twin ----------
const cellFn = Fn(({ xz, ci, cj, vz, vw, von, vfar, rp, seed, S, density, rMin, rMax, elong, hillWl, road, roadX, curve, curveLen, edgeMin, off }) => {
  const s2 = seed.add(SALT);
  const r = (k) => float(hash2Node(s2.add(k * 7919), ci, cj)).mul(1 / U32);
  const moist = gnoiseNode(seed, vec2(float(ci).add(0.5).mul(S), float(cj).add(0.5).mul(S)).div(hillWl));
  const prob = density.mul(min(max2(float(1).sub(moist.mul(0.8)), 0.2), 1.8));
  const cx = float(ci).add(0.5).add(r(2).sub(0.5).mul(0.5)).mul(S);
  const cz = float(cj).add(0.5).add(r(3).sub(0.5).mul(0.5)).mul(S);
  const R = mix(rMin, rMax, pow(r(4), 1.6));
  const aspect = float(1).add(r(5).mul(elong.sub(1)));
  const rot = select(r(6).lessThan(0.5), floor(r(7).add(0.5)).mul(Math.PI * 0.5).add(r(8).sub(0.5).mul(0.25)), r(7).mul(Math.PI));
  const id = hash2Node(s2.add(99991), ci, cj).mod(uint(65521));
  const dRoad = abs(roadD({ roadX, roadCurve: curve, roadCurveLen: curveLen }, vec2(cx, cz))).sub(off).max(0);
  const present = r(1).lessThan(prob).and(road.lessThan(0.5).or(dRoad.greaterThanEqual(R.mul(aspect).add(edgeMin))))
    .and(vfar.greaterThan(0.5).or(valleyClear({ valleyZ: vz, valleyWidth: vw, valley: von }, vec2(cx, cz), R.mul(aspect).add(60))))
    .and(rp.y.lessThan(0.5).or(abs(cx.sub(rp.x)).greaterThan(R.mul(aspect).add(25))));
  const d0 = xz.sub(vec2(cx, cz));
  const c = cos(rot.negate()), sn = sin(rot.negate());
  const lx = d0.x.mul(c).sub(d0.y.mul(sn)).div(R.mul(aspect));
  const lz = d0.x.mul(sn).add(d0.y.mul(c)).div(R);
  const th = atan(lz, lx);
  const edge = edgeNode(id, th);
  const sd = sqrt(lx.mul(lx).add(lz.mul(lz))).sub(edge).mul(R);
  return select(present, sd, float(1e9));
}, {
  xz: 'vec2', ci: 'int', cj: 'int', vz: 'float', vw: 'float', von: 'float', vfar: 'float', rp: 'vec2', seed: 'int', S: 'float', density: 'float', rMin: 'float', rMax: 'float',
  elong: 'float', hillWl: 'float', road: 'float', roadX: 'float', curve: 'float', curveLen: 'float', edgeMin: 'float',
  off: 'float', return: 'float',
});
function max2(a, b) { return select(a.greaterThan(b), a, float(b)); }

const sdFn = Fn(({ n, vz, vw, von, rp, xz, seed, S, density, rMin, rMax, elong, hillWl, road, roadX, curve, curveLen, edgeMin, on, off }) => {
  const ci0 = int(floor(xz.x.div(S).sub(0.5)));
  const cj0 = int(floor(xz.y.div(S).sub(0.5)));
  // a real loop over the 2x2 cells, its bound a uniform (n = 4): the compiler cannot unroll it, so the cell code is
  // compiled once instead of four times (hot-reload compile time, docs/HARNESS.md)
  // far from the valley, every cell around is clear: one band test here instead of one per cell (|| short-circuits)
  const vfar = select(valleyClear({ valleyZ: vz, valleyWidth: vw, valley: von }, xz, 1200), float(1), float(0));
  const best = float(1e9).toVar();
  Loop({ start: int(0), end: n }, ({ i }) => {
    const di = i.shiftRight(int(1)), dj = i.bitAnd(int(1));
    best.assign(min(best, cellFn({ xz, ci: ci0.add(di), cj: cj0.add(dj), vz, vw, von, vfar, rp, seed, S, density, rMin, rMax, elong, hillWl, road,
      roadX, curve, curveLen, edgeMin, off })));
  });
  return select(on.greaterThan(0.5), best, float(1e9));
}, {
  n: 'int', vz: 'float', vw: 'float', von: 'float', rp: 'vec2', xz: 'vec2', seed: 'int', S: 'float', density: 'float', rMin: 'float', rMax: 'float', elong: 'float', hillWl: 'float',
  road: 'float', roadX: 'float', curve: 'float', curveLen: 'float', edgeMin: 'float', on: 'float', off: 'float', return: 'float',
});

// signed distance to the nearest bluff edge (m, negative inside), as a node
export function bluffSD(u, xz) {
  return sdFn({
    n: u.cells4, vz: u.valleyZ, vw: u.valleyWidth, von: u.valley, rp: vec2(u.railX, u.rail), xz: vec2(xz), seed: int(u.seed),
    S: u.bluffCell, density: u.bluffDensity, rMin: u.bluffRMin, rMax: u.bluffRMax,
    elong: u.bluffElong, hillWl: u.hillWavelength, road: u.road, roadX: u.roadX, curve: u.roadCurve,
    curveLen: u.roadCurveLen, edgeMin: u.fieldEdge.add(12), on: u.bluffs, off: u.roadOff,
  });
}
