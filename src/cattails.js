// Cattails on the slough rims (docs/research/landcover/01-crop-mosaic.md: open water, a deep-marsh belt of cattail
// and bulrush, then sedges and wet meadow; docs/research/wetlands/01-waterfowl.md: "the cattail rim sells it"). The
// slough mesh (slough.js) draws the reed belt as a smooth band rising to ~1.6 m at the water: from a few tens of
// meters it read as a flat green plate around the pond (W1). This stands blades out of it near the camera, with the
// ditch grass's recipe:
//   leaves   long flat straps 1-2 cm wide, tallest at the water (up to ~2.3 m), shorter toward the outer edge where
//            sedges take over (greener, finer); stiff, so the wind leans them less than grass
//   spikes   one stem in ~6 in the inner belt carries the brown seed head (a 15-20 cm "sausage", ~2.5 cm thick) with
//            the thin spent male spike above it
// A camera-following 0.38 m grid (snapped), 5 blades per tuft, thinned by distance (all, 1/2, 1/4, 1/8 at 15, 30,
// 50 m), out to ~65 m. Cheap tests first; the slough distance, ground and wind only for the tufts that pass them; a
// CPU probe hides the grid when no slough is in reach.
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, uint, int, sin, cos, mix, max, min, normalize, cross, dot, length, smoothstep, select, step,
  sqrt, hash, vertexIndex, instanceIndex, varying, color, Fn, cameraPosition, positionWorld, floor, If, varyingProperty,
  uniform,
} from 'three/tsl';
import { shade } from './light.js';
import { windAt } from './wind.js';
import { sloughSD, listSloughs } from './slough.js';

// tier 0: the near grid (0.38 m cells, ~130 m across, thinned to 65 m); tier 1: a far fringe 60-200 m on 1.2 m cells,
// one tuft per cell, whose tips stand out of the belt's smooth top (past 65 m the band alone read as a clean bank)
const TIERS = [{ cell: 0.38, n: 344, r0: 0, r1: 65 }, { cell: 1.2, n: 340, r0: 60, r1: 200 }];
const BLADES = 5;
const SEG = 5;
const VPB = (SEG + 1) * 2;

export function createCattails(u, groundH, tier = 0) {
  const { cell: CELL, n: N, r0: R0, r1: R1 } = TIERS[tier];
  const X0 = u[`cattailX0_${tier}`] ??= uniform(0), Z0 = u[`cattailZ0_${tier}`] ??= uniform(0);
  u.cattails ??= uniform(1);
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  const inst = instanceIndex;
  const ix = int(inst.mod(uint(N))), iz = int(inst.div(uint(N)));
  const cx = int(floor(X0.div(CELL).add(0.5))).add(ix), cz = int(floor(Z0.div(CELL).add(0.5))).add(iz);
  const hk = (salt) => hash(uint(cx).mul(73856093).bitXor(uint(cz).mul(19349663)).add(uint(salt)));
  const xz = vec2(float(cx).add(hk(1)), float(cz).add(hk(2))).mul(CELL);
  const dist = length(xz.sub(u.camPos.xz));
  const keep = tier ? float(1) : select(dist.lessThan(15), float(1), select(dist.lessThan(30), float(0.5), select(dist.lessThan(50), float(0.25), float(0.125))));
  // (the tiers overlap 60-65 m, each tuft in one of them by a hash: no seam)
  const pre = hk(3).lessThan(keep).and(dist.lessThan(R1)).and(dist.greaterThan(float(R0).add(hk(11).mul(5)))).and(u.cattails.greaterThan(0.5));
  const widen = sqrt(float(1).div(keep));
  const vid = vertexIndex.toUint();
  const b = vid.div(uint(VPB)), v = vid.mod(uint(VPB));
  const row = float(v.div(uint(2)));
  const sideW = float(v.mod(uint(2))).mul(2).sub(1);
  const hb = (salt) => hash(uint(cx).mul(2654435761).bitXor(uint(cz).mul(40503)).bitXor(b.mul(97)).add(uint(salt)));
  const vNP = varyingProperty('vec3', 'vCatN');
  const vKindP = varyingProperty('float', 'vCatKind'); // 0 leaf, 1 sedge, 2 spike stem
  const vTP = varyingProperty('float', 'vCatT');
  mat.positionNode = Fn(() => {
    const out = vec3(0, -10000, 0).toVar();
    If(pre, () => {
      // meters in from the reed belt's outer edge (slough.js: the belt is the outer sloughReed m, water inside)
      const din = sloughSD(u, xz, { openOnly: true }).negate(); // cattails ring open water only
      If(din.greaterThan(0.2).and(din.lessThan(u.sloughReed.add(0.4))), () => {
        // the band's own height there (slough.js reedTop), so the blades stand out of it
        const band = smoothstep(0, 1.5, din).mul(smoothstep(u.sloughReed.add(1), u.sloughReed.mul(0.6), din)).mul(1.6);
        const inner = smoothstep(1.2, 2.5, din); // cattails toward the water, sedges at the outer edge
        const isSpike = step(hb(9), 0.17).mul(inner);
        const tall = band.add(mix(0.35, 0.7, hb(1))).mul(mix(0.9, 1.2, hb(2))).mul(mix(0.55, 1, inner)).max(0.25)
          .mul(mix(1, 1.12, isSpike));
        const g = groundH(xz);
        const ang = hb(3).mul(6.283);
        const base = vec3(xz.x, g, xz.y).add(vec3(cos(ang), 0, sin(ang)).mul(hb(4).mul(0.18)));
        const face = hb(5).mul(6.283);
        const leanDir = vec3(cos(face), 0, sin(face));
        const w = windAt(u, xz, { h: 1.2, bands: 2 });
        const wdir = vec3(w.dir.x, 0, w.dir.y);
        // stiff straps: a third of the grass's bend; spikes stand straighter still
        const bend = min(w.speed.mul(w.speed).mul(0.002), 0.3).add(sin(u.time.mul(mix(1.2, 1.9, hb(6))).add(hb(7).mul(6.28))).mul(0.025))
          .mul(mix(1, 0.4, isSpike));
        const lean = leanDir.mul(mix(0.04, 0.22, hb(8)).mul(mix(1, 0.3, isSpike))).add(wdir.mul(bend));
        // rows: even up a leaf; on a spike two pairs of close rows give the head crisp ends
        const tS = select(row.lessThan(0.5), float(0), select(row.lessThan(1.5), float(0.68), select(row.lessThan(2.5), float(0.69),
          select(row.lessThan(3.5), float(0.87), select(row.lessThan(4.5), float(0.88), float(1))))));
        const t = select(isSpike.greaterThan(0.5), tS, row.div(SEG));
        const p = base.add(vec3(0, tall.mul(t), 0)).add(lean.mul(tall).mul(t.mul(t)));
        const tangent = normalize(vec3(0, 1, 0).add(lean.mul(t.mul(2))));
        const toCam = normalize(cameraPosition.sub(p));
        // leaves keep their own flat face, a little toward the camera; spikes are round (camera-facing)
        const perp = normalize(mix(vec3(leanDir.z.negate(), 0, leanDir.x), normalize(cross(tangent, toCam)), mix(0.45, 1, isSpike)));
        const pxW = length(cameraPosition.sub(p)).mul(0.0007);
        // the spike: the stem (5 mm), the brown head from 70 to 86% of its height (2.5 cm), the spent male spike above
        const head = step(1.5, row).mul(step(row, 3.5));
        const wLeaf = mix(float(0.009), float(0.006), step(inner, 0.5)).mul(float(1).sub(t).mul(0.85).add(0.15));
        const wSpike = mix(float(0.0028), float(0.0125), head).mul(select(t.greaterThan(0.95), float(0.4), float(1)));
        const wid = max(select(isSpike.greaterThan(0.5), wSpike, wLeaf).mul(widen), pxW);
        out.assign(p.add(perp.mul(sideW.mul(wid))));
        vNP.assign(normalize(cross(perp, tangent).add(perp.mul(sideW).mul(0.4))));
        vKindP.assign(select(isSpike.greaterThan(0.5), float(2), select(inner.lessThan(0.5), float(1), float(0))));
        vTP.assign(t);
      });
    });
    return out;
  })();

  const vH = varying(hb(10));
  const leafC = color(0x4a6328), leafTip = color(0x8a8848), sedgeC = color(0x5f7a34), stemC = color(0x5a6a30), headC = color(0x3f2817);
  mat.colorNode = Fn(() => {
    const N0 = normalize(vNP);
    const Nn = select(dot(N0, cameraPosition.sub(positionWorld)).lessThan(0), N0.negate(), N0);
    const k = vKindP, tt = vTP;
    const leaf = mix(leafC.mul(0.6), mix(leafC, leafTip, vH.mul(0.5)), smoothstep(0, 0.6, tt));
    const sedge = mix(sedgeC.mul(0.65), sedgeC.mul(mix(0.95, 1.2, vH)), smoothstep(0, 0.6, tt));
    const spike = select(tt.greaterThan(0.68).and(tt.lessThan(0.88)), headC.mul(mix(0.85, 1.15, vH)), stemC);
    const c = select(k.lessThan(0.5), leaf, select(k.lessThan(1.5), sedge, spike));
    return shade(u, c, Nn, positionWorld, { translucent: select(k.greaterThan(1.5), float(0.1), float(0.35)) });
  })();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(BLADES * VPB * 3), 3));
  const idx = [];
  for (let a = 0; a < BLADES; a++) {
    const o = a * VPB;
    for (let s = 0; s < SEG; s++) { const i = o + s * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
  }
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = tier ? 'cattails-far' : 'cattails';
  mesh.frustumCulled = false;
  mesh.count = N * N;

  // the grid runs only when a slough's rim is within its reach (CPU list of the sloughs around the camera, redone when
  // the camera crosses a 10 m cell)
  let on = false, near = false, key = '';
  const found = [];
  function follow(camera, p) {
    X0.value = Math.floor(camera.position.x / CELL) * CELL - (N / 2) * CELL;
    Z0.value = Math.floor(camera.position.z / CELL) * CELL - (N / 2) * CELL;
    if (p) {
      const k = [Math.round(camera.position.x / 10), Math.round(camera.position.z / 10), p.seed, p.sloughs, p.sloughCell, p.sloughDensity, p.sloughOpen, p.sloughMeadow, p.sloughCropped].join('|');
      if (k !== key) { key = k; near = listSloughs(p, camera.position.x, camera.position.z, R1 + 110, found).some((b) => b.state === 0); }
    }
    mesh.visible = on && near;
  }
  function apply(p) { on = (p.cattails ?? 1) > 0.5 && p.sloughs > 0.5; mesh.visible = on && near; }
  function dispose() { geo.dispose(); mat.dispose(); }
  return { mesh, follow, apply, dispose };
}
// (its own factory: the hot-reload cache keys systems by factory)
export function createCattailsFar(u, groundH) { return createCattails(u, groundH, 1); }
