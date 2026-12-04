// Ditch grass (M5 of docs/research/grass-wind/SYNTHESIS.md): the Ghost of Tsushima blade recipe on the verge between
// the gravel shoulder and the canola edge, both sides of the road. Everything from the vertex and instance index:
//   tufts     a 0.3 m grid in road space (along z, by distance from the centerline), +-70 m around the camera,
//             snapped to the grid so the pattern is world-stable; 7 blades per tuft
//   blade     a tapered strip bending from its base: random lean, the shared wind (wind.js at 0.5 m), a slow flutter;
//             width keeps a minimum on screen (view-facing thickening) so far blades do not become hairlines
//   color     dark at the base, drying toward a straw tip on the taller blades (Acerola: taller = older = yellower);
//             deeper ditch = wetter = taller and greener
//   LOD       distance thinning by a per-tuft rank (all, 1/2, 1/4, 1/8), survivors widen to keep coverage
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, uint, int, sin, cos, mix, clamp, max, min, normalize, cross, dot, length, smoothstep, select,
  step, sqrt, hash, uniform, vertexIndex, instanceIndex, varying, color, Fn, cameraPosition, positionWorld, floor, If, varyingProperty,
} from 'three/tsl';
import { shade } from './light.js';
import { palette } from './palette.js';
import { windAt } from './wind.js';
import { roadCenterX, XS, roadCenterXcpu, roadOffCpu, groundYcpu } from './road.js';
import { frustumOf } from './cull.js';
import { createCompactor } from './compact.js';
import { gnoiseNode } from './noise-gpu.js';

const CELL = 0.3;
const NA = 467; // tufts along the road (140 m)
const NX = 46; // tufts across one verge (13.8 m)
const BLADES = 7;
const SEG = 4;
const VPB = (SEG + 1) * 2; // verts per blade

export function createDitchGrass(u, groundH) {
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  u.grassNA ??= uniform(NA, 'uint'); // rows drawn this frame: the ones in view (follow)
  // one tuft of the grid, from its index (the compute pass asks whether it lives; the vertex shader builds it)
  function tuft(inst) {
    const ia = inst.mod(u.grassNA), ix = inst.div(u.grassNA);
    // four verges: 0/1 outer left/right, 2/3 the median sides of the left/right carriageway (divided highway only)
    const vg = ix.div(uint(NX));
    const side = select(vg.mod(uint(2)).equal(uint(0)), float(-1), float(1));
    const innerV = vg.greaterThanEqual(uint(2));
    const k = ix.mod(uint(NX));
    // world-stable cell id along the road
    const cz = int(floor(u.grassZ0.div(CELL).add(0.5))).add(int(ia)); // round: z0 is a multiple of CELL
    const hk = (salt) => hash(uint(cz).mul(73856093).bitXor(uint(ix).mul(19349663)).bitXor(uint(int(u.seed).add(salt)).mul(83492791)));
    const z = float(cz).add(hk(1)).mul(CELL);
    const dAbs = float(XS.gravelEnd + 0.3).add(float(k).add(hk(2)).mul(CELL));
    const lateral = select(innerV, u.roadOff.sub(dAbs), u.roadOff.add(dAbs));
    const xz = vec2(roadCenterX(u, z).add(side.mul(lateral)), z);
    // verge only: up to a ragged line just under the canola edge
    const inVerge = select(innerV, lateral.greaterThan(0.2), dAbs.lessThan(u.fieldEdge.add(hk(3).sub(0.3).mul(0.8))))
      .and(u.road.greaterThan(0.5)).and(u.ditchGrass.greaterThan(0.5));
    // distance thinning (all, 1/2, 1/4, 1/8 at 15, 30, 50 m), survivors widen
    const dist = length(xz.sub(u.camPos.xz));
    const keep = select(dist.lessThan(15), float(1), select(dist.lessThan(30), float(0.5), select(dist.lessThan(50), float(0.25), float(0.125))));
    const alive = inVerge.and(hk(4).lessThan(keep)).and(dist.lessThan(70));
    const widen = sqrt(float(1).div(keep));
    // the ditch bottom is wetter: taller, greener grass there
    const wet = smoothstep(XS.backTop, XS.ditchEnd, dAbs).mul(smoothstep(XS.gravelEnd, XS.ditchStart, dAbs));
    return { ix, cz, xz, alive, widen, wet };
  }
  // only the living tufts are drawn (compact.js): ~80% are thinned away by distance, and each ran its 70 vertices
  const comp = createCompactor(NA * NX * 4, (i) => tuft(i).alive);
  const { ix, cz, xz, alive, widen, wet } = tuft(comp.ids.element(instanceIndex));

  // blade within the tuft (the ground, the wind and the blade shape run only for living tufts: ~80% of the 86k
  // tufts are thinned away by distance, and their vertices ran the whole shader; M1 lost 0.7 ms to this)
  const vNp = varyingProperty('vec3', 'vGrassN');
  mat.positionNode = Fn(() => {
  const out = vec3(0, -10000, 0).toVar();
  If(alive, () => {
  const g = groundH(xz);
  const root = vec3(xz.x, g, xz.y);
  const vid = vertexIndex.toUint();
  const b = vid.div(uint(VPB)), v = vid.mod(uint(VPB));
  const t = float(v.div(uint(2))).div(SEG);
  const sideW = float(v.mod(uint(2))).mul(2).sub(1);
  const hb = (salt) => hash(uint(cz).mul(2654435761).bitXor(uint(ix).mul(40503)).bitXor(b.mul(97)).add(uint(salt)));
  const ang = hb(1).mul(Math.PI * 2);
  const off = vec2(cos(ang), sin(ang)).mul(hb(2).mul(0.12));
  const base = root.add(vec3(off.x, 0, off.y));
  // clumps: tall groups with tall (low-frequency noise, 3-11 m; adopted in the grass plan, never built), and a few seed
  // stalks standing over the rest; per-blade randomness alone averaged into one flat top along the whole verge
  const clump = gnoiseNode(int(u.seed).add(331), xz.div(3.5)).mul(0.6).add(gnoiseNode(int(u.seed).add(333), xz.div(11)).mul(0.4));
  const stalk = select(hb(9).lessThan(0.06), mix(float(1.3), float(1.7), hb(10)), float(1));
  const tall = mix(0.3, 0.75, hb(3)).mul(mix(1, 1.35, wet)).mul(u.grassHeight.div(0.6)).mul(clump.mul(0.4).add(1)).mul(stalk);
  const face = hb(4).mul(Math.PI * 2);
  const leanDir = vec3(cos(face), 0, sin(face));
  // wind: quasi-static bend from the shared field plus a little flutter
  const w = windAt(u, xz, { h: 0.5 });
  const wdir = vec3(w.dir.x, 0, w.dir.y);
  const bend = min(w.speed.mul(w.speed).mul(0.006), 0.9).add(sin(u.time.mul(mix(2, 3.2, hb(5))).add(hb(6).mul(6.28))).mul(0.04));
  const lean = leanDir.mul(mix(0.15, 0.55, hb(7))).add(wdir.mul(bend));
  const p = base.add(vec3(0, tall.mul(t).mul(float(1).sub(t.mul(t).mul(0.15))), 0)).add(lean.mul(tall).mul(t.mul(t)));
  const tangent = normalize(vec3(0, 1, 0).add(lean.mul(t.mul(2))));
  // width: own facing mixed with view-facing, tapered to a point; a minimum on screen at range
  const toCam = normalize(cameraPosition.sub(p));
  const perp = normalize(mix(vec3(leanDir.z.negate(), 0, leanDir.x), normalize(cross(tangent, toCam)), 0.6));
  const pxW = length(cameraPosition.sub(p)).mul(0.0007);
  const wid = max(float(0.01).mul(widen), pxW).mul(float(1).sub(t).mul(0.9).add(0.1));
  const pos = p.add(perp.mul(sideW.mul(wid)));
  out.assign(pos);
  vNp.assign(normalize(cross(perp, tangent).add(perp.mul(sideW).mul(0.4))));
  });
  return out;
  })();

  const vidO = vertexIndex.toUint(), bO = vidO.div(uint(VPB)), vO = vidO.mod(uint(VPB));
  const vT = varying(float(vO.div(uint(2))).div(SEG)), vWet = varying(wet);
  const vTall = varying(hash(uint(cz).mul(2654435761).bitXor(uint(ix).mul(40503)).bitXor(bO.mul(97)).add(uint(3))));
  const vN = vNp;
  const green = color(palette.ditchGreen);
  const straw = color(0x9a9446);
  mat.colorNode = Fn(() => {
    const N0 = normalize(vN);
    const N = select(dot(N0, cameraPosition.sub(positionWorld)).lessThan(0), N0.negate(), N0);
    // dark base, drying tips on the taller (older) blades, greener in the wet ditch bottom
    const tip = mix(green.mul(1.35), straw, vTall.mul(vTall).mul(0.45).mul(float(1).sub(vWet.mul(0.7))));
    const c = mix(green.mul(0.55), tip, smoothstep(0, 0.9, vT));
    return shade(u, c, N, positionWorld, { translucent: 0.35, hemi: 0 });
  })();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(BLADES * VPB * 3), 3));
  const idx = [];
  for (let a = 0; a < BLADES; a++) {
    const o = a * VPB;
    for (let s = 0; s < SEG; s++) { const i = o + s * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
  }
  geo.setIndex(idx);
  comp.attach(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'ditch-grass';
  mesh.frustumCulled = false;
  mesh.count = 0;

  // only the rows whose 10 m stretch of verge is in the frustum and within the 70 m the tufts live, and the median
  // verges only on a divided highway: all four verges 140 m round the camera were 6 M vertices a frame, most of them
  // dead tufts behind the camera or the whole lot with the camera away from the road (M1 Max: 6-9 ms at any size)
  let P = null;
  const fr = new THREE.Frustum(), box = new THREE.Box3();
  function follow(camera) {
    if (!P) return;
    const c = camera.position, z0 = Math.floor(c.z / CELL) * CELL - (NA / 2) * CELL;
    const off = roadOffCpu(P), w = off + XS.gravelEnd + 0.3 + NX * CELL + 2;
    frustumOf(camera, fr);
    let lo = Infinity, hi = -Infinity;
    for (let z = z0; z < z0 + NA * CELL; z += 10) {
      const x = roadCenterXcpu(P, z + 5), y = groundYcpu(P, x, z + 5);
      box.min.set(x - w, y - 6, z); box.max.set(x + w, y + 6, z + 10);
      if (box.distanceToPoint(c) < 72 && fr.intersectsBox(box)) { lo = Math.min(lo, z); hi = Math.max(hi, z + 10); }
    }
    if (lo > hi) { mesh.count = 0; return; }
    u.grassZ0.value = Math.floor(lo / CELL) * CELL;
    u.grassNA.value = Math.min(NA, Math.ceil((hi - u.grassZ0.value) / CELL) + 1);
    mesh.count = u.grassNA.value * NX * (off > 0 ? 4 : 2);
  }
  // the compaction to dispatch before the draw (world.follow)
  function computeNodes() { return mesh.visible && mesh.count ? comp.run(mesh.count) : []; }
  function apply(p) { P = p; mesh.visible = p.ditchGrass > 0.5 && p.road > 0.5; }
  function dispose() { geo.dispose(); mat.dispose(); }
  return { mesh, follow, apply, dispose, computeNodes };
}
