// Valley lakes (docs/research/valleys/SYNTHESIS.md; lane 1: the Qu'Appelle chain fills its floor, 1.6-1.7 km wide,
// 5-16 km long): one flat water surface at a fixed level along the valley floor. The floor sits a little above it,
// dropping below it in the lake stretches (valley.js), so the depth test draws the shorelines and a few marshy
// dips; no shoreline math here. A camera-following strip of quads along the centerline, vertex-built.
// Water shading as the sloughs do it: the sky in the mirror direction (Schlick), a dark body, a sun glint, faint
// ripples that fade with distance, haze from the atmosphere. On top, a planar mirror (three's reflector: the scene
// drawn again from the camera mirrored in the water plane, half resolution, Lengyel's oblique clip): only the
// things worth seeing in a lake (world.js marks them with layer 1: terrain, trestle, trains, trees, buildings,
// turbines, poles) are drawn into it, and where it holds nothing the analytic sky and clouds stay (Matt, 2026-12-04:
// the clouds were in the water under the trestle, the trestle was not).
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, uint, sin, cos, max, pow, dot, normalize, reflect, mix, length, smoothstep, select, color, Fn,
  instanceIndex, vertexIndex, positionWorld, cameraPosition, reflector, screenUV, screenSize, step, uniform, abs, clamp, fwidth, min,
} from 'three/tsl';
import { displayKnee } from './atmosphere.js';
import { waveSlope } from './waves.js';
import { windAt } from './wind.js';

const TAU = Math.PI * 2;
const K1 = TAU / 7400, A1 = 260, P1 = 0.9, K2 = TAU / 2300, A2 = 70, P2 = 2.3; // valley.js centerline (keep in step)
const SEG = 40, N = 300; // 12 km of strip around the camera

export const REFLECT_LAYER = 1;

export function createLakes(u) {
  u.lakeReflect ??= uniform(1);
  const refl = reflector({ resolutionScale: 0.5, depth: true, bounces: false });
  refl.target.rotateX(-Math.PI / 2); // the mirror plane faces up
  const base = refl.reflector, virt = base.getVirtualCamera.bind(base), upd = base.updateBefore.bind(base);
  let reflectOn = true;
  // the mirrored camera is a clone of the main one: it sees layer 1 only; off, the mirror pass is skipped
  base.getVirtualCamera = (cam) => { const v = virt(cam); v.layers.set(REFLECT_LAYER); return v; };
  base.updateBefore = (frame) => (reflectOn ? upd(frame) : undefined);
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  const i = float(instanceIndex), corner = vertexIndex.toUint();
  const x = u.lakeX0.add(i.add(float(corner.mod(uint(2))))).mul(1).mul(SEG).add(0);
  const zc = u.valleyZ.add(sin(x.mul(K1).add(P1)).mul(A1)).add(sin(x.mul(K2).add(P2)).mul(A2));
  const side = float(corner.div(uint(2))).mul(2).sub(1);
  const half = u.valleyFloor.mul(0.5).add(90);
  const y = u.valleyDepth.negate().add(0.6);
  mat.positionNode = select(u.valley.greaterThan(0.5), vec3(x, y, zc.add(side.mul(half))), vec3(0, -1e5, 0));
  const water = color(0x2a3a3c);
  mat.colorNode = Fn(() => {
    const p = positionWorld;
    const toCam = cameraPosition.sub(p);
    const dist = length(toCam);
    const V = toCam.div(dist);
    // wind waves (waves.js), sized by the 10 m wind and the fetch: the open water upwind, across the strip to its
    // upwind shore (the valley's ~1 km) and at most 5 km along it
    const zcP = u.valleyZ.add(sin(p.x.mul(K1).add(P1)).mul(A1)).add(sin(p.x.mul(K2).add(P2)).mul(A2));
    const halfW = u.valleyFloor.mul(0.5).add(90), wz = u.windVec.y;
    const fetch = min(select(wz.greaterThan(0), p.z.sub(zcP.sub(halfW)), zcP.add(halfW).sub(p.z)).div(max(abs(wz), 1e-3)), 5000);
    const wv = waveSlope(u, p.xz, windAt(u, p.xz, { h: 10, bands: 2 }).speed, fetch, length(fwidth(p.xz)));
    const Nw = normalize(vec3(wv.slope.x.negate(), 1, wv.slope.y.negate()));
    const Vh = normalize(vec2(V.x, V.z).add(1e-5)), sA = dot(wv.slope, Vh), sC = Vh.x.mul(wv.slope.y).sub(Vh.y.mul(wv.slope.x));
    const cosV = max(dot(Nw, V), 0);
    const F = float(0.02).add(float(0.98).mul(pow(float(1).sub(cosV), 5)));
    const Rv = reflect(V.negate(), Nw);
    const Rn = normalize(vec3(Rv.x, max(Rv.y, 0.01), Rv.z));
    const cl = u.clouds.reflect(p, Rn); // the clouds in the mirror (a cheap lookup of the weather map)
    const sky = mix(u.atmo.skyRadiance(Rn).mul(u.skyGain), cl.col, cl.cov);
    const gx = float(300).div(float(1).add(wv.rem.mul(300))); // widened by the undrawn waves' slope (Toksvig)
    const glint = pow(max(dot(Rv, u.sunDir), 0), gx).mul(25).mul(gx.add(2).div(302)).mul(u.sunTint);
    const body = water.mul(u.skyTint).mul(0.5);
    const lin = mix(body, sky, F).add(glint.mul(F));
    const ap = u.atmo.aerial(p, cameraPosition);
    const open = displayKnee(lin.mul(ap.T).add(ap.L.mul(u.skyGain)));
    // the mirror: looked up where the eye ray reflects, nudged by the ripples; it already carries its own haze along
    // the whole reflected path, so it mixes in after the water's
    // (at a grazing angle ripples stretch a reflection up and down far more than sideways: a sideways nudge as wide
    // as the trestle's leg spacing scrambled its legs)
    const ruv = screenUV.flipX().add(vec2(clamp(sC.mul(-0.01), -0.0015, 0.0015), clamp(sA.mul(0.04), -0.006, 0.006)));
    // four taps a mirror texel apart: what the mirror holds there, and its coverage, so a lattice (the trestle at a
    // grazing angle) blends into the sky instead of a binary hit-or-sky speckle
    const tx = vec2(1).div(screenSize).mul(2);
    let hits = float(0), sum = vec3(0);
    for (const [ox, oy] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
      const q = ruv.add(tx.mul(vec2(ox, oy)));
      const h = step(refl.getDepthNode().sample(q).r, 0.99999);
      hits = hits.add(h); sum = sum.add(refl.sample(q).rgb.mul(h));
    }
    const hit = hits.mul(0.25).mul(u.lakeReflect);
    const mirror = sum.div(max(hits, 1e-3));
    const bodyC = displayKnee(body.mul(ap.T).add(ap.L.mul(u.skyGain)));
    return mix(open, mix(bodyC, mirror, F).add(displayKnee(glint.mul(F).mul(ap.T))), hit);
  })();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(4 * 3), 3));
  geo.setIndex([0, 2, 1, 1, 2, 3]);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'valley-lakes';
  mesh.frustumCulled = false;
  mesh.count = N;
  mesh.add(refl.target);
  let on = false;
  // the mirror pass (~3 ms fixed on hopper's M1 at half size, plus terrain ~4.5, trees and trestle ~1 each) runs only
  // when the lake's 12 km strip is in the view frustum and the camera is near enough to see down to it
  const box = new THREE.Box3(), frustum = new THREE.Frustum(), pv = new THREE.Matrix4();
  function follow(camera, p) {
    u.lakeX0.value = Math.floor(camera.position.x / SEG) - N / 2;
    const cx = camera.position.x, zc = p.valleyZ + Math.sin(cx * K1 + P1) * A1 + Math.sin(cx * K2 + P2) * A2;
    const y = -p.valleyDepth + 0.6, half = p.valleyFloor / 2 + 90;
    box.min.set(cx - SEG * N / 2, y - 1, p.valleyZ - A1 - A2 - half);
    box.max.set(cx + SEG * N / 2, y + 1, p.valleyZ + A1 + A2 + half);
    frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    // from the prairie the floor, 120 m down, hides behind the rim past ~1.5 km from the water; higher up, farther
    const reach = half + 1500 + Math.max(0, camera.position.y - y - 150) * 10;
    mesh.visible = on && Math.abs(camera.position.z - zc) < reach;
    reflectOn = (p.lakeReflect ?? 1) > 0 && mesh.visible && frustum.intersectsBox(box);
    refl.target.position.y = y;
  }
  function apply(p) { on = p.valley > 0.5; mesh.visible = on; }
  function dispose() { geo.dispose(); mat.dispose(); refl.dispose(); }
  return { mesh, follow, apply, dispose };
}
export { cos };
