// Valley lakes (docs/research/valleys/SYNTHESIS.md; lane 1: the Qu'Appelle chain fills its floor, 1.6-1.7 km wide,
// 5-16 km long): one flat water surface at a fixed level along the valley floor. The floor sits a little above it,
// dropping below it in the lake stretches (valley.js), so the depth test draws the shorelines and a few marshy
// dips; no shoreline math here. A camera-following strip of quads along the centerline, vertex-built.
// Water shading as the sloughs do it: the sky in the mirror direction (Schlick), a dark body, a sun glint, faint
// ripples that fade with distance, haze from the atmosphere.
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, uint, sin, cos, max, pow, dot, normalize, reflect, mix, length, smoothstep, select, color, Fn,
  instanceIndex, vertexIndex, positionWorld, cameraPosition,
} from 'three/tsl';
import { gnoiseNode } from './noise-gpu.js';
import { displayKnee } from './atmosphere.js';

const TAU = Math.PI * 2;
const K1 = TAU / 7400, A1 = 260, P1 = 0.9, K2 = TAU / 2300, A2 = 70, P2 = 2.3; // valley.js centerline (keep in step)
const SEG = 40, N = 300; // 12 km of strip around the camera

export function createLakes(u) {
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
    // ripples: two gradient-noise slopes, gone by ~400 m where they would only shimmer
    const fade = float(1).sub(smoothstep(60, 400, dist));
    const r1 = gnoiseNode(951, p.xz.div(3.1).add(vec2(u.time.mul(0.3), 0))), r2 = gnoiseNode(953, p.xz.div(1.3).sub(vec2(0, u.time.mul(0.4))));
    const Nw = normalize(vec3(r1.mul(0.05).mul(fade), 1, r2.mul(0.05).mul(fade)));
    const cosV = max(dot(Nw, V), 0);
    const F = float(0.02).add(float(0.98).mul(pow(float(1).sub(cosV), 5)));
    const Rv = reflect(V.negate(), Nw);
    const Rn = normalize(vec3(Rv.x, max(Rv.y, 0.01), Rv.z));
    const cl = u.clouds.reflect(p, Rn); // the clouds in the mirror (a cheap lookup of the weather map)
    const sky = mix(u.atmo.skyRadiance(Rn).mul(u.skyGain), cl.col, cl.cov);
    const glint = pow(max(dot(Rv, u.sunDir), 0), 300).mul(25).mul(u.sunTint);
    const body = water.mul(u.skyTint).mul(0.5);
    const lin = mix(body, sky, F).add(glint.mul(F));
    const ap = u.atmo.aerial(p, cameraPosition);
    return displayKnee(lin.mul(ap.T).add(ap.L.mul(u.skyGain)));
  })();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(4 * 3), 3));
  geo.setIndex([0, 2, 1, 1, 2, 3]);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'valley-lakes';
  mesh.frustumCulled = false;
  mesh.count = N;
  function follow(camera) { u.lakeX0.value = Math.floor(camera.position.x / SEG) - N / 2; }
  function apply(p) { mesh.visible = p.valley > 0.5; }
  function dispose() { geo.dispose(); mat.dispose(); }
  return { mesh, follow, apply, dispose };
}
export { cos };
