// Field shelterbelts (trees T6; docs/research/trees/04-composition-drawing.md item 10 and 06-shelterbelts.md):
// rows of trees along the survey grid, north-south to cut the westerly wind, dark walls on the flat horizon.
//   placement  a field: each quarter's west line (x = qi * Q) carries a belt over that quarter's length with a hashed
//              chance (most were pulled out for big machinery); some belts stop short or break; none on a grid road,
//              near the highway, in the valley, on the rail line or through a farmyard (yards keep their own)
//   species    caragana hedges (low, dense), green ash / elm rows (~10 m), poplar rows (tall, ragged), spruce (dark,
//              conical tops); one per belt
//   drawing    one instanced wall: a template strip of SEGS segments along the belt, a 7-point cross-section (ground,
//              side, shoulder, crown, ...) shaped in the vertex shader by noise into lumps and gaps of the canopy;
//              the ground under it from a CPU profile (no terrain function in the shader)
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, int, uint, max, min, abs, mix, select, step, smoothstep, normalize, cross, dot, sin, cos, pow, length,
  Fn, varying, attributeArray, storage, instanceIndex, vertexIndex, positionWorld, cameraPosition, color, dFdx, dFdy,
  floor, fract, clamp,
} from 'three/tsl';
import { shade } from './light.js';
import { gnoiseNode } from './noise-gpu.js';
import { hash2 } from './noise.js';
import { Q, GRID_NS, GRID_EW, yardOfCpu } from './landcover.js';
import { groundYcpu, roadClearCpu, roadCenterXcpu } from './road.js';
import { valleyClearCpu, roadCouleeClearCpu } from './valley.js';
import { palette } from './palette.js';

const U32 = 4294967296;
const SEGS = 160; // segments along a belt (a belt is up to a quarter, 805 m: ~5 m each)
const PROF = 17; // ground samples along a belt
const MAXB = 96;
const RANGE = 9000;
// species: height (m), half-width (m), lumpiness, color multiplier, conical tops
export const BELT_SPECIES = [
  { H: 4.7, W: 2.4, lump: 0.12, tint: [0.9, 1.0, 0.85], cone: 0 }, // caragana hedge (4.5-5 m, AAFC Table 1)
  { H: 12.5, W: 4.5, lump: 0.22, tint: [1.0, 1.0, 1.0], cone: 0 }, // green ash / elm / maple (12-15 m)
  { H: 20, W: 4.0, lump: 0.32, tint: [1.08, 1.1, 0.95], cone: 0 }, // poplar (18-25 m)
  { H: 16, W: 3.2, lump: 0.15, tint: [0.62, 0.72, 0.75], cone: 1 }, // white spruce (18-20 m when mature)
];

// the belts near (cx, cz): { x, z0, z1, sp, id } (a belt runs north-south along x)
export function beltsAt(p, cx, cz, R = RANGE) {
  const out = [];
  if ((p.shelterbelts ?? 1) <= 0) return out;
  const seed = p.seed * 13 + 7919;
  const q0 = Math.floor((cx - R) / Q), q1 = Math.floor((cx + R) / Q);
  const s0 = Math.floor((cz - R) / Q), s1 = Math.floor((cz + R) / Q);
  for (let qi = q0; qi <= q1; qi++) for (let qj = s0; qj <= s1; qj++) {
    const r = (k) => hash2(seed + k * 101, qi, qj) / U32;
    if (r(1) > 0.16 * (p.shelterbelts ?? 1)) continue; // a belt on ~1 quarter line in 6 (AUTO; many were removed)
    const x = qi * Q + (r(2) - 0.5) * 6;
    // not on a grid road (the section lines with roads), not by the highway, not on the rail line
    const gx = x / GRID_NS - 0.5;
    if (p.gridRoads > 0.5 && Math.abs(gx - Math.round(gx)) * GRID_NS < 20) continue;
    if (p.rail > 0.5 && Math.abs(x - p.railX) < 60) continue;
    // a full quarter, or part of one
    const full = r(3) < 0.55;
    const a = full ? 0.02 : r(4) * 0.5, b = full ? 0.98 : a + 0.25 + r(5) * 0.45;
    let z0 = qj * Q + a * Q, z1 = qj * Q + Math.min(b, 0.98) * Q;
    if (p.road > 0.5 && (roadClearCpu(p, x, z0) < 70 || roadClearCpu(p, x, z1) < 70 || roadClearCpu(p, x, (z0 + z1) / 2) < 70)) continue;
    if (!valleyClearCpu(p, x, z0, 80) || !valleyClearCpu(p, x, z1, 80) || !roadCouleeClearCpu(p, x, (z0 + z1) / 2, 40)) continue;
    // not through a yard (either quarter that touches the line)
    let yard = false;
    for (const yi of [qi - 1, qi]) { const y = yardOfCpu(p, yi, qj); if (y && Math.abs(y.ox - x) < 200) yard = true; }
    if (yard) continue;
    if (Math.hypot(x - cx, (z0 + z1) / 2 - cz) > R + Q) continue;
    const u = r(6);
    const sp = u < 0.3 ? 0 : u < 0.7 ? 1 : u < 0.88 ? 2 : 3;
    out.push({ ew: 0, c: x, a0: z0, a1: z1, x, z0, z1, sp, id: hash2(seed + 999, qi, qj) % 65521 });
    if (out.length >= MAXB) return out;
  }
  // east-west belts on the east-west quarter lines, fewer (AUTO: most field belts run north-south, across the
  // prevailing westerlies); they stop short of the highway's right-of-way and the rail line instead of crossing them
  for (let qi = q0; qi <= q1; qi++) for (let qj = s0; qj <= s1; qj++) {
    const r = (k) => hash2(seed + k * 131 + 50021, qi, qj) / U32;
    if (r(1) > 0.1 * (p.shelterbelts ?? 1)) continue;
    const z = qj * Q + (r(2) - 0.5) * 6;
    const gz = z / GRID_EW - 0.5;
    if (p.gridRoads > 0.5 && Math.abs(gz - Math.round(gz)) * GRID_EW < 20) continue;
    const full = r(3) < 0.55;
    const a = full ? 0.02 : r(4) * 0.5, b = full ? 0.98 : a + 0.25 + r(5) * 0.45;
    let x0 = qi * Q + a * Q, x1 = qi * Q + Math.min(b, 0.98) * Q;
    // clip to one side of a crossing (keep the longer piece)
    const clip = (cut, half) => {
      if (cut + half < x0 || cut - half > x1) return;
      if (cut - half - x0 >= x1 - cut - half) x1 = cut - half; else x0 = cut + half;
    };
    if (p.road > 0.5) clip(roadCenterXcpu(p, z), 75);
    if (p.rail > 0.5) clip(p.railX, 60);
    if (x1 - x0 < 150) continue;
    if (!valleyClearCpu(p, x0, z, 80) || !valleyClearCpu(p, x1, z, 80) || !valleyClearCpu(p, (x0 + x1) / 2, z, 80)) continue;
    if (!roadCouleeClearCpu(p, (x0 + x1) / 2, z, 40)) continue;
    let yard = false;
    for (const yj of [qj - 1, qj]) { const y = yardOfCpu(p, qi, yj); if (y && Math.abs(y.oz - z) < 200) yard = true; }
    if (yard) continue;
    if (Math.hypot((x0 + x1) / 2 - cx, z - cz) > R + Q) continue;
    const u = r(6);
    const sp = u < 0.3 ? 0 : u < 0.7 ? 1 : u < 0.88 ? 2 : 3;
    out.push({ ew: 1, c: z, a0: x0, a1: x1, sp, id: hash2(seed + 1999, qi, qj) % 65521 });
    if (out.length >= MAXB) return out;
  }
  return out;
}
// a point on a belt's center line, s meters along it
export function beltPoint(b, s) { return b.ew ? [b.a0 + s, b.c] : [b.c, b.a0 + s]; }

export function createShelterbelts(u) {
  const group = new THREE.Group();
  const A0 = attributeArray(MAXB, 'vec4'), A1 = attributeArray(MAXB, 'vec4');
  const G = attributeArray(MAXB * PROF, 'float');
  const r0 = storage(A0.value, 'vec4', MAXB).toReadOnly().element(instanceIndex); // x, z0, z1, id
  const r1 = storage(A1.value, 'vec4', MAXB).toReadOnly().element(instanceIndex); // H, W, lump, species
  const gS = storage(G.value, 'float', MAXB * PROF).toReadOnly();
  const mat = new THREE.MeshBasicNodeMaterial();
  {
    const vid = vertexIndex.toUint();
    const seg = vid.div(uint(7)), k = vid.mod(uint(7));
    const t = float(seg).div(SEGS); // 0..1 along the belt
    // r0: the fixed coordinate (x for north-south belts, z for east-west), the span along, id; r1.w: species + 4 if E-W
    const ew = step(3.5, r1.w);
    const z = mix(r0.y, r0.z, t), x0 = r0.x; // "z" is the coordinate along the row, "x0" the row's line
    const id = r0.w, H0 = r1.x, W0 = r1.y, lump = r1.z, sp = r1.w.sub(ew.mul(4));
    // the ground: the CPU profile, linearly interpolated
    const gi = t.mul(PROF - 1), g0 = floor(gi), gf = gi.sub(g0);
    const base = uint(instanceIndex).mul(uint(PROF)).add(uint(g0));
    const gy = mix(gS.element(base), gS.element(base.add(uint(1)).min(uint(instanceIndex).mul(uint(PROF)).add(uint(PROF - 1)))), gf);
    // the canopy: crown height and half-width lumpy along the row (tree by tree), ends tapered, a few gaps
    const along = z.div(13); // tree-crown lumps, coarser than the segments (finer ones alias into spikes)
    const n1 = gnoiseNode(int(id).add(17), vec2(along, id.mul(0.13))), n2 = gnoiseNode(int(id).add(29), vec2(along.mul(0.31), 3.7));
    const ends = smoothstep(0, 18, z.sub(r0.y)).mul(smoothstep(0, 18, r0.z.sub(z)));
    const gap = smoothstep(-0.62, -0.5, n2); // here and there a dead or missing tree
    const isSpruce = step(2.5, sp);
    const Hc = H0.mul(float(1).add(n1.mul(lump)).add(n2.mul(lump.mul(0.6)))).mul(ends).mul(mix(0.35, 1, gap));
    // near the camera, ash and poplar belts are drawn as real trees (trees.js): the wall steps down to a skirt there
    const lineXZ = mix(vec2(x0, z), vec2(z, x0), ew);
    const treed = step(0.5, sp).mul(step(sp, 2.5)).mul(float(1).sub(smoothstep(u.treeRange.mul(0.75), u.treeRange, length(lineXZ.sub(cameraPosition.xz)))));
    const HcT = Hc.mul(mix(float(1), float(0.22), treed));
    const Wc = W0.mul(float(1).add(n1.mul(0.25))).mul(ends.mul(0.7).add(0.3)).mul(mix(0.5, 1, gap)).mul(mix(float(1), float(0.75), treed));
    // cross-section: 0 ground W, 1 lower side W, 2 shoulder W, 3 crown, 4 shoulder E, 5 lower side E, 6 ground E
    const kf = float(k);
    const sx = select(kf.lessThan(3), float(-1), float(1));
    const ax = abs(kf.sub(3)); // 3 at the ground .. 0 at the crown
    // a rounded crown, not a roof ridge (a ridge read as gables along the row)
    const xw = select(ax.greaterThan(2.5), Wc.mul(0.75), select(ax.greaterThan(1.5), Wc, select(ax.greaterThan(0.5), Wc.mul(0.7), float(0))));
    const yh = select(ax.greaterThan(2.5), float(-0.3), select(ax.greaterThan(1.5), HcT.mul(0.45), select(ax.greaterThan(0.5), HcT.mul(0.95), HcT)));
    const across = x0.add(sx.mul(xw));
    mat.positionNode = vec3(mix(across, z, ew), gy.add(yh), mix(z, across, ew));
    const nS = sx.mul(step(0.5, ax)), nY = mix(float(0.35), float(1.2), step(ax, 1.5));
    const vH = varying(yh.div(max(HcT, 0.5))), vSp = varying(sp), vN = varying(normalize(vec3(nS.mul(float(1).sub(ew)), nY, nS.mul(ew))));
    const leaf = color(palette.aspenLeaf);
    mat.colorNode = Fn(() => {
      const p = positionWorld;
      const nF = normalize(cross(dFdx(p), dFdy(p)));
      const N = normalize(mix(select(dot(nF, cameraPosition.sub(p)).lessThan(0), nF.negate(), nF), normalize(vN), 0.5));
      // dark at the foot and inside, lighter at the sunlit crown; species tints
      const tint = select(vSp.lessThan(0.5), vec3(...BELT_SPECIES[0].tint), select(vSp.lessThan(1.5), vec3(...BELT_SPECIES[1].tint), select(vSp.lessThan(2.5), vec3(...BELT_SPECIES[2].tint), vec3(...BELT_SPECIES[3].tint))));
      const ao = mix(0.45, 1, smoothstep(0.0, 0.9, vH));
      // leaf clusters: two octaves of noise on the wall (sunlit tufts and dark holes), faded once sub-pixel
      const q = vec2(p.z.add(p.x), p.y).div(1.6);
      const fw = clamp(abs(dFdx(q.x)).add(abs(dFdy(q.x))), 0, 1);
      const tuft = gnoiseNode(int(611), q).mul(0.6).add(gnoiseNode(int(613), q.mul(2.7)).mul(0.4)).mul(float(1).sub(fw));
      const mottle = tuft.mul(0.28).add(1);
      const Nb = normalize(N.add(vec3(0, tuft.mul(0.35), 0)));
      return shade(u, leaf.mul(tint).mul(ao).mul(mottle).mul(0.8), Nb, p);
    })();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((SEGS + 1) * 7 * 3), 3));
  {
    const idx = [];
    for (let s = 0; s < SEGS; s++) for (let k = 0; k < 6; k++) {
      const a = s * 7 + k, b = a + 1, c = a + 7, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    // end caps: close the cross-section at both ends (a fan from the crown)
    for (const s of [0, SEGS]) for (let k = 0; k < 6; k++) idx.push(s * 7 + 3, s * 7 + k, s * 7 + k + 1);
    geo.setIndex(idx);
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'shelterbelts';
  mesh.frustumCulled = false;
  mesh.count = 0;
  group.add(mesh);

  const stats = { belts: 0, near: null };
  let key = '';
  function follow(camera, p) {
    group.visible = (p.shelterbelts ?? 1) > 0 && p.trees > 0.5;
    if (!group.visible) return;
    const cx = Math.round(camera.position.x / 300) * 300, cz = Math.round(camera.position.z / 300) * 300;
    const kk = [cx, cz, p.seed, p.shelterbelts, p.road, p.roadX, p.roadCurve, p.valley, p.rail, p.railX, p.gridRoads, p.farmDensity, p.hillAmp, p.farTrees].join('|');
    if (kk === key) return;
    key = kk;
    const list = beltsAt(p, cx, cz);
    const a0 = A0.value.array, a1 = A1.value.array, g = G.value.array;
    let nd = Infinity;
    stats.near = null;
    list.forEach((b, i) => {
      const S = BELT_SPECIES[b.sp];
      const rr = (k) => hash2(b.id + 31, k, 7) / U32;
      a0[i * 4] = b.c; a0[i * 4 + 1] = b.a0; a0[i * 4 + 2] = b.a1; a0[i * 4 + 3] = b.id;
      a1[i * 4] = S.H * (0.8 + 0.4 * rr(1)) * ((p.farTrees ?? 1) > 0 ? 0.7 : 1); a1[i * 4 + 1] = S.W * (0.8 + 0.4 * rr(2)); a1[i * 4 + 2] = S.lump; a1[i * 4 + 3] = b.sp + 4 * b.ew; // under the far crowns the wall is fill
      const L = b.a1 - b.a0;
      for (let k = 0; k < PROF; k++) { const [px, pz] = beltPoint(b, (L * k) / (PROF - 1)); g[i * PROF + k] = groundYcpu(p, px, pz); }
      const [mx, mz] = beltPoint(b, L / 2), d = Math.hypot(mx - camera.position.x, mz - camera.position.z);
      if (d < nd) { nd = d; stats.near = [Math.round(mx), Math.round(mz), b.sp, b.ew]; }
    });
    for (const a of [A0, A1, G]) a.value.needsUpdate = true;
    mesh.count = list.length;
    stats.belts = list.length; stats.ew = list.filter((b) => b.ew).length;
  }
  function dispose() { geo.dispose(); mat.dispose(); }
  return { group, follow, dispose, stats };
}
