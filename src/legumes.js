// Legume canopy tops (docs/research/legumes/SYNTHESIS.md): peas and lentils near the camera. As with the cereal
// heads, the far shell is the crop's mass at its height; this adds what shows above it: tufts of leaf clusters,
// drawn as small quads whose leaflets are analytic shapes in the fragment shader (no textures; research lane 3),
// anti-aliased by their own pixel footprint.
//   peas     semi-leafless vines (SaskPulse: nearly all varieties): a tangle of tendrils, a few stipules, white
//            flowers and young pods in July; canopy ~0.55 m (lodged vines 0.75-1.3 m long)
//   lentils  fine pinnate leaves (9-15 leaflets), small pale blue-white flowers; ~0.35 m
// A camera-following 0.3 m grid (snapped), 6 cluster quads per tuft, thinned by distance (all, 1/2, 1/4 at 8, 16,
// 26 m), sinking into the shell toward 26 m; the shared wind rocks them.
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, uint, int, sin, cos, mix, max, min, abs, normalize, cross, length, smoothstep, select, step,
  sqrt, hash, vertexIndex, instanceIndex, varying, color, Fn, cameraPosition, positionWorld, floor, dot, fract,
  dFdx, dFdy, clamp, If, varyingProperty, vec4, uniform,
} from 'three/tsl';
import { createCompactor } from './compact.js';
import { shade } from './light.js';
import { palette } from './palette.js';
import { windAt } from './wind.js';
import { fieldAt, yardAt, gridDist } from './landcover.js';
import { roadClear, groundYcpu } from './road.js';
import { frustumOf, gridInView } from './cull.js';
import { sloughSD } from './slough.js';

const CELL = 0.3;
const N = 200; // cells per side (60 m)
const QUADS = 6;

export function createLegumes(u, groundH) {
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  const NX = u.legumeNX ??= uniform(N, 'uint'); // columns drawn this frame (follow: the part in view)
  // one cell of the grid, from its index (the compute pass asks whether it lives; the vertex shader builds it)
  function cellOf(inst) {
    const ix = int(inst.mod(NX)), iz = int(inst.div(NX));
    const cx = int(floor(u.legumeX0.div(CELL).add(0.5))).add(ix), cz = int(floor(u.legumeZ0.div(CELL).add(0.5))).add(iz);
    const hk = (salt) => hash(uint(cx).mul(73856093).bitXor(uint(cz).mul(19349663)).add(uint(salt)));
    const xz = vec2(float(cx).add(hk(1)), float(cz).add(hk(2))).mul(CELL);
    const dist = length(xz.sub(u.camPos.xz));
    const keep = select(dist.lessThan(8), float(1), select(dist.lessThan(16), float(0.5), float(0.25)));
    // the cheap tests first; the field lookup, ground and wind only for cells that pass them (as in cereal.js)
    const pre = hk(3).lessThan(keep).and(dist.lessThan(26)).and(u.legumes.greaterThan(0.5));
    return { ix, iz, cx, cz, hk, xz, dist, keep, pre };
  }
  // only the cells that pass the cheap test are drawn (compact.js): the rest ran every vertex of a dead tuft
  const comp = createCompactor(N * N, (i) => cellOf(i).pre);
  const { ix, iz, cx, cz, hk, xz, dist, keep, pre } = cellOf(comp.ids.element(instanceIndex));
  const widen = sqrt(float(1).div(keep));
  // one leaf-cluster quad: corner from the vertex index, pose from the quad's hash
  const vid = vertexIndex.toUint();
  const q = vid.div(uint(4)), corner = vid.mod(uint(4));
  const hq = (salt) => hash(uint(cx).mul(2654435761).bitXor(uint(cz).mul(40503)).bitXor(q.mul(97)).add(uint(salt)));
  const yaw = hq(1).mul(6.283), tilt = mix(0.25, 1.1, hq(2)); // mostly facing up, some steep
  const ax = vec3(cos(yaw), 0, sin(yaw));
  const up = normalize(vec3(cos(yaw.add(1.5708)).mul(sin(tilt)), cos(tilt), sin(yaw.add(1.5708)).mul(sin(tilt))));
  const e2 = normalize(cross(up, ax));
  const cxq = float(corner.mod(uint(2))).mul(2).sub(1), cyq = float(corner.div(uint(2))).mul(2).sub(1);
  const vPeaP = varyingProperty('float', 'vLegPea');
  mat.positionNode = Fn(() => {
    const out = vec3(0, -10000, 0).toVar();
    If(pre, () => {
      const f = fieldAt(u, xz);
      const isLentil = step(2.5, f.crop).mul(step(f.crop, 3.5));
      const isPea = step(3.5, f.crop).mul(step(f.crop, 4.5));
      const clear = roadClear(u, xz).greaterThan(u.fieldEdge.add(0.5)).and(yardAt(u, xz).lessThan(0.5))
        .and(gridDist(xz).greaterThan(10.5)).and(sloughSD(u, xz).greaterThan(0)) /* not out over a slough's water and reeds */;
      If(isLentil.add(isPea).greaterThan(0.5).and(clear), () => {
        const g = groundH(xz);
        const top = mix(float(0.35), float(0.55), isPea).sub(smoothstep(14, 26, dist).mul(0.22));
        const size = mix(float(0.12), float(0.2), hq(3)).mul(mix(1, 1.25, isPea)).mul(widen);
        const w = windAt(u, xz, { h: 0.5, bands: 2 });
        const sway = vec3(w.dir.x, 0, w.dir.y).mul(min(w.speed.mul(w.speed).mul(0.004), 0.06))
          .add(vec3(sin(u.time.mul(2.1).add(hq(4).mul(6.28))), 0, cos(u.time.mul(1.7).add(hq(5).mul(6.28)))).mul(0.008));
        // the clusters ride just above the shell (the crop's mass at its height), like the cereal heads
        const center = vec3(xz.x.add(hq(6).sub(0.5).mul(CELL)), g.add(top).add(float(0.03).add(hq(7).mul(0.09))), xz.y.add(hq(8).sub(0.5).mul(CELL))).add(sway);
        out.assign(center.add(ax.mul(cxq.mul(size))).add(e2.mul(cyq.mul(size))));
        vPeaP.assign(isPea);
      });
    });
    return out;
  })();

  const vUV = varying(vec2(cxq, cyq)), vPea = vPeaP, vQ = varying(hq(9)), vN = varying(up);
  const leafC = color(palette.cropLentils), peaC = color(palette.cropPeas);
  // leaflet shapes, as signed distances in the quad (-1..1)
  const ellipse = (p, c, r, a) => {
    const d = p.sub(c);
    const ca = cos(a), sa = sin(a);
    const l = vec2(d.x.mul(ca).add(d.y.mul(sa)), d.y.mul(ca).sub(d.x.mul(sa))).div(r);
    return length(l).sub(1).mul(min(r.x, r.y));
  };
  // a lentil cluster: the quad as LK x LK tiles, a leaf in each (turned up to +-0.5 rad, shifted, shrunk to fit), one in
  // seven empty; returns the leaf's own coordinates, empty (0/1) and a hash for its flower
  const LK = 3;
  const lentilTile = (p) => {
    const tp = p.mul(LK * 0.5).add(LK * 0.5), cell = floor(tp), f = fract(tp).mul(2).sub(1);
    const th = (k) => fract(sin(dot(cell.add(vQ.mul(k * 17.3)), vec2(12.9898, 78.233))).mul(43758.5453));
    const a = th(1).sub(0.5), ca = cos(a), sa = sin(a);
    const fo = f.sub(vec2(th(2), th(3)).sub(0.5).mul(0.25));
    const fr = vec2(fo.x.mul(ca).sub(fo.y.mul(sa)), fo.x.mul(sa).add(fo.y.mul(ca))).mul(1.15);
    return vec4(fr, step(th(4), 0.15), th(5));
  };
  mat.colorNode = Fn(() => {
    const N0 = normalize(vN);
    const Nn = select(dot(N0, cameraPosition.sub(positionWorld)).lessThan(0), N0.negate(), N0);
    const c = mix(leafC, peaC, vPea).mul(mix(0.8, 1.1, vQ));
    // flowers: a few white (pea) or pale blue (lentil) dots per cluster; a lentil's (~6 mm) one per flowering leaf,
    // at its base
    const fl = mix(vec3(0.72, 0.74, 0.82), vec3(0.85, 0.86, 0.82), vPea);
    const p = vUV, lt = lentilTile(p);
    const flowerD = select(vPea.greaterThan(0.5),
      length(p.sub(vec2(vQ.mul(1.2).sub(0.6), fract(vQ.mul(7.1)).mul(1.2).sub(0.6)))).sub(0.08), // ~2.5 cm (at 0.16, 5-8 cm: confetti)
      select(lt.w.lessThan(0.3), length(lt.xy.sub(vec2(0, -0.9))).sub(0.22), float(1)));
    const isFl = step(flowerD, 0).mul(step(0.55, vQ));
    return shade(u, mix(c, fl, isFl), Nn, positionWorld, { translucent: 0.4, hemi: 0 });
  })();
  mat.opacityNode = Fn(() => {
    const p = vUV;
    // lentil: a pinnate leaf, 5 pairs of small leaflets along a midrib; pea: tendrils (thin arcs) and 2 stipules
    // the leaflets mirror across the midrib and repeat every 0.35 along it without overlapping, so the nearest one
    // is the only one that matters: one ellipse, not ten (shader size and compile time)
    // (a lentil leaf is ~5 cm: each quad is a cluster of up to nine, lentilTile; once its leaflets are under a pixel a
    // leaf draws as its outline, which they fill)
    const lt = lentilTile(p), pl = lt.xy;
    const yc = clamp(floor(pl.y.add(0.75).div(0.35).add(0.5)), 0, 4).mul(0.35).sub(0.75);
    let dLent = ellipse(vec2(abs(pl.x), pl.y.sub(yc)), vec2(0.22, 0), vec2(0.2, 0.09), float(-0.4));
    dLent = min(dLent, max(abs(pl.x).sub(0.025), abs(pl.y).sub(0.95)));
    const fwL = abs(dFdx(p.x)).add(abs(dFdy(p.x))).add(abs(dFdx(p.y))).add(abs(dFdy(p.y))).mul(LK * 0.5 * 1.15 * 0.5);
    dLent = mix(dLent, ellipse(pl, vec2(0, 0), vec2(0.36, 0.95), float(0)), smoothstep(0.06, 0.16, fwL));
    dLent = select(lt.z.greaterThan(0.5), float(1), dLent); // a tile left empty
    const r1 = length(p.sub(vec2(-0.35, 0.1))), r2 = length(p.sub(vec2(0.4, -0.3)));
    const tendril = min(abs(r1.sub(0.45)).sub(0.03), abs(r2.sub(0.3)).sub(0.025));
    const stip = min(ellipse(p, vec2(0.0, -0.45), vec2(0.42, 0.22), float(0.3)), ellipse(p, vec2(0.1, 0.45), vec2(0.35, 0.2), float(-0.5)));
    const dPea = min(tendril, stip);
    const sd = mix(dLent, dPea, vPea);
    // analytic coverage from the shape's own footprint (research lane 3: no thin-leaf vanishing)
    // (a lentil's from the tile's own scale: across a tile seam the distance jumps)
    const fw = select(vPea.greaterThan(0.5), abs(dFdx(sd)).add(abs(dFdy(sd))), fwL).max(1e-4);
    return clamp(float(0.5).sub(sd.div(fw)), 0, 1);
  })();
  mat.alphaTest = 0.5;
  mat.alphaToCoverage = true;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(QUADS * 4 * 3), 3));
  const idx = [];
  for (let a = 0; a < QUADS; a++) { const o = a * 4; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  geo.setIndex(idx);
  comp.attach(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'legume-tops';
  mesh.frustumCulled = false;
  mesh.count = 0;

  let P = null;
  const fr = new THREE.Frustum();
  function follow(camera) {
    const c = camera.position, gx = Math.floor(c.x / CELL) * CELL - (N / 2) * CELL, gz = Math.floor(c.z / CELL) * CELL - (N / 2) * CELL;
    const g = P ? gridInView(frustumOf(camera, fr), c, gx, gz, CELL, N, 27, (x, z) => groundYcpu(P, x, z)) : { i0: 0, j0: 0, ni: N, nj: N };
    u.legumeX0.value = gx + g.i0 * CELL; u.legumeZ0.value = gz + g.j0 * CELL;
    NX.value = Math.max(g.ni, 1); mesh.count = g.ni * g.nj;
  }
  function apply(p) { P = p; mesh.visible = p.legumes > 0.5 && p.plants > 0.5 && p.cropMix > 0; }
  function dispose() { geo.dispose(); mat.dispose(); }
  // the compaction to dispatch before the draw (world.follow)
  function computeNodes() { return mesh.visible && mesh.count ? comp.run(mesh.count) : []; }
  return { mesh, follow, apply, dispose, computeNodes };
}
