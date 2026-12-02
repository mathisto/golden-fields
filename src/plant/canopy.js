// Far canopy (first cut of the R2 path, SYNTHESIS 3.4 / 2.11): a camera-centered annulus at canopy-top height,
// from just inside the plant ring to the horizon. It draws no plants; it shades what a canola canopy looks like
// from far away, from the same wind field the near plants bend to, so a gust crossing the seam stays one gust.
//   coverage  how much of a pixel is flower: high at grazing angles, lower looking down (the photo lesson)
//   tilt      canopy lean toward/away from the viewer changes coverage and brightness; the SIGN is undecided
//             (spike S8), so tiltEffect is a signed slider
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, int, uint, mix, step, clamp, dot, normalize, abs, pow, max, length, smoothstep, floor, hash, cos, sin,
  cameraPosition, positionLocal, positionWorld, varying, color, Fn,
} from 'three/tsl';
import { palette } from '../palette.js';
import { shade } from '../light.js';
import { windAt } from '../wind.js';
import { roadD, roadClear } from '../road.js';
import { bluffSD } from '../bluff.js';

const NR = 96; // rings, log-spaced
const NA = 384; // segments around

function annulus() {
  // position.x = ring fraction 0..1, position.z = angle fraction 0..1; the shader places it
  const pos = new Float32Array((NR + 1) * (NA + 1) * 3);
  let o = 0;
  for (let i = 0; i <= NR; i++) for (let j = 0; j <= NA; j++) { pos[o++] = i / NR; pos[o++] = 0; pos[o++] = j / NA; }
  const idx = [];
  for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) {
    const a = i * (NA + 1) + j, b = a + 1, c = a + NA + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

export function createCanopy(u, groundH) {
  const mat = new THREE.MeshBasicNodeMaterial();
  // starts under the outer plants as a dense canopy floor (our near plants are sparser than a real canopy and
  // would show bare ground at grazing angles); the plants' flower tops stand on it
  // as the camera climbs, the plants thin out (3D LOD) and the shell closes in underneath
  const hAbove = max(cameraPosition.y.sub(groundH(cameraPosition.xz)), 0);
  const innerFlat = u.lodR2.mul(u.canopyInner);
  // from above, the plant rings thin to their sparse survivors (rings use 3D distance), so the shell comes in much
  // sooner than the geometry alone says: x2.5 on the height closes the bare disk under a flying camera
  const hk = hAbove.mul(2.5);
  const inner = max(innerFlat.mul(innerFlat).sub(hk.mul(hk)), 0.25).sqrt();
  const outer = float(6000);
  const rf = positionLocal.x;
  const af = positionLocal.z.mul(Math.PI * 2);
  const rad = inner.mul(pow(outer.div(inner), rf));
  const xz = cameraPosition.xz.add(vec2(cos(af), sin(af)).mul(rad));
  const canopyH = mix(u.plantHeightMin, u.plantHeightMax, 0.5).mul(u.canopyLift);
  const e = 1.5;
  const H = (p) => groundH(p);
  const y = H(xz).add(canopyH);
  mat.positionNode = vec3(xz.x, y, xz.y);
  const dx = H(xz.add(vec2(e, 0))).sub(H(xz.sub(vec2(e, 0))));
  const dz = H(xz.add(vec2(0, e))).sub(H(xz.sub(vec2(0, e))));
  const vN = varying(normalize(vec3(dx.negate(), 2 * e, dz.negate())));

  const gold = color(palette.canolaGold);
  const gap = color(palette.stalkGreen).mul(0.55);
  mat.colorNode = Fn(() => {
    const N = normalize(vN);
    const p = positionWorld;
    const toCam = cameraPosition.sub(p);
    const dist = length(toCam);
    const V = toCam.div(dist);
    const grazing = float(1).sub(abs(dot(V, N)));
    const w = windAt(u, p.xz, { bands: 2 }); // per pixel: the two large gust bands are what reads at range
    const theta = w.speed.mul(w.speed).mul(u.bendGain).min(1.2);
    const toViewer = normalize(cameraPosition.xz.sub(p.xz));
    const lean = dot(w.dir, toViewer).mul(theta); // + when the canopy leans toward the viewer
    const cov = clamp(mix(u.canopyCovDown, float(1), pow(grazing, 3)).add(lean.mul(u.tiltEffect)), 0, 1);
    // flower-cluster texture near, averaging out with distance (cells become sub-pixel)
    const cell = floor(p.xz.div(0.09));
    const hv = hash(int(cell.x).mul(73856093).bitXor(int(cell.y).mul(19349663)).add(int(u.seed).mul(83492791)));
    const wdt = clamp(dist.mul(0.012), 0.04, 0.5);
    const sel = smoothstep(hv.sub(wdt), hv.add(wdt), cov);
    const sheen = float(1).add(lean.mul(u.tiltSheen));
    return shade(u, mix(gap, gold, sel).mul(sheen), N, p);
  })();
  // no canopy over the road and its ditch
  mat.opacityNode = Fn(() => float(1).sub(u.road.mul(float(1).sub(step(u.fieldEdge, roadClear(u, positionWorld.xz)))))
    .mul(step(0, bluffSD(u, positionWorld.xz))))(); // and none inside bluffs
  mat.alphaTest = 0.5;
  const mesh = new THREE.Mesh(annulus(), mat);
  mesh.frustumCulled = false;

  function apply(p) { mesh.visible = p.farCanopy > 0.5 && p.plants > 0.5 && p.plantLayout > 2.5; }
  function dispose() { mesh.geometry.dispose(); mat.dispose(); }
  return { mesh, apply, dispose };
}
