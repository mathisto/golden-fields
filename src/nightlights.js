// Lights on the night prairie (docs/research/night/SYNTHESIS.md, item 6). Additive glow sprites from CPU records:
//   beacons     red CL-864 lights on the nacelles of each wind farm's perimeter turbines (Transport Canada Standard
//               621, lane 3 OPENED), all flashing together at 30 flashes a minute
//   yard lights a dusk-to-dawn light on a pole in most farmyards: amber high-pressure sodium (~2100 K) or, in some, a
//               white LED (AUTO shares)
//   town lights warm 3000 K streetlights along the rail towns' streets
// A glow keeps a minimum size on screen (a few pixels) so a light 8 km off is still a point, dimmed by the haze in
// front of it; they come on as the sun goes down (photocells). Records rebuild when the camera changes cell.
import * as THREE from 'three/webgpu';
import {
  float, vec3, max, mix, exp, dot, length, normalize, cross, smoothstep, select, step, fract, Fn, varying,
  attributeArray, storage, instanceIndex, positionGeometry, cameraPosition, cameraProjectionMatrix, screenSize, uv,
} from 'three/tsl';
import { placeTurbines, MAX_TURBINES } from './turbines.js';
import { yardOfCpu, townCpu, Q, YARD, TOWN_SPACING, TOWN_HALF } from './landcover.js';
import { groundYcpu } from './road.js';
import { hash2 } from './noise.js';

const MAXL = 4096;
const RANGE = 9000;
const U32 = 4294967296;
// kind: 0 beacon, 1 sodium yard light, 2 LED yard light, 3 town streetlight; color and intensity (HDR)
const KINDS = [
  [vec3(1.0, 0.06, 0.03), 7.0],
  [vec3(1.0, 0.58, 0.22), 3.2],
  [vec3(0.85, 0.9, 1.0), 2.6],
  [vec3(1.0, 0.78, 0.55), 2.2],
];

export function createNightLights(u) {
  const group = new THREE.Group();
  const arr = attributeArray(MAXL, 'vec4');
  const r = storage(arr.value, 'vec4', MAXL).toReadOnly().element(instanceIndex); // x, y, z, kind
  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  {
    const kind = r.w;
    const ctr = r.xyz;
    const toCam = cameraPosition.sub(ctr);
    const dist = length(toCam);
    const vdir = toCam.div(dist);
    // world size of a pixel there: the glow is at least ~4 px across, at most its physical halo
    const wpp = dist.mul(2).div(cameraProjectionMatrix.element(1).y.mul(screenSize.y));
    const size = max(float(1.4), wpp.mul(4.5));
    const bx = normalize(cross(vec3(0, 1, 0), vdir)), by = normalize(cross(vdir, bx));
    const q = positionGeometry;
    mat.positionNode = ctr.add(bx.mul(q.x.mul(size))).add(by.mul(q.y.mul(size)));
    const isBeacon = kind.lessThan(0.5);
    // beacons: 30 flashes a minute, all in step (a pure function of the clock); ~0.4 s on with a quick fall
    const ph = fract(u.time.div(2));
    const flash = smoothstep(0.02, 0.0, ph).add(step(ph, 0.2).mul(smoothstep(0.2, 0.12, ph)));
    const on = select(isBeacon, flash.min(1), float(1)).mul(u.nightLights);
    const ap = u.atmo.aerial(ctr, cameraPosition);
    const pick = (k) => step(float(k).sub(0.5), kind).mul(step(kind, float(k).add(0.5)));
    let col = vec3(0), gain = float(0);
    for (let k = 0; k < KINDS.length; k++) { col = col.add(KINDS[k][0].mul(pick(k))); gain = gain.add(pick(k).mul(KINDS[k][1])); }
    // far lights keep their brightness per pixel a while (the glow covers more than the lamp), then fade with haze
    const vCol = varying(col.mul(gain).mul(on).mul(ap.T)), vSmall = varying(step(1.4, wpp.mul(4.5)));
    mat.colorNode = Fn(() => {
      const d2 = dot(uv().sub(0.5), uv().sub(0.5)).mul(4);
      const core = exp(d2.mul(-22));
      const halo = exp(d2.mul(-5)).mul(0.22);
      return vCol.mul(core.add(halo)).mul(mix(float(1), float(0.8), vSmall));
    })();
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.name = 'night-lights';
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.renderOrder = 2;
  group.add(mesh);

  const stats = { beacons: 0, yards: 0, town: 0 };
  let key = '';
  const tb = new Float32Array(MAX_TURBINES * 4), lit = new Uint8Array(MAX_TURBINES);
  function follow(camera, p) {
    group.visible = (p.nightLights ?? 1) > 0.5 && u.nightLights.value > 0.001;
    if (!group.visible) return;
    const cx = Math.round(camera.position.x / 400) * 400, cz = Math.round(camera.position.z / 400) * 400;
    const kk = [cx, cz, p.seed, p.turbines, p.turbineRange, p.farmCover, p.farmScale, p.farmDir, p.rotorDiameter, p.hubHeight,
      p.farmyards, p.farmDensity, p.rail, p.railX, p.valley, p.road, p.hillAmp].join('|');
    if (kk === key) return;
    key = kk;
    const A = arr.value.array;
    let n = 0, beacons = 0, yards = 0, town = 0;
    const add = (x, y, z, k) => { if (n < MAXL) { A[n * 4] = x; A[n * 4 + 1] = y; A[n * 4 + 2] = z; A[n * 4 + 3] = k; n++; } };
    // beacons on the edge turbines' nacelles
    const nt = placeTurbines({ ...p, turbineRange: Math.max(p.turbineRange, RANGE) }, cx, cz, tb, lit);
    for (let i = 0; i < nt; i++) if (lit[i]) { add(tb[i * 4], tb[i * 4 + 1] + p.hubHeight + 3, tb[i * 4 + 2], 0); beacons++; }
    // yard lights: a pole near the middle of the lot, 9 m up
    if (p.farmyards > 0.5) {
      const q0 = Math.floor((cx - RANGE) / Q), q1 = Math.floor((cx + RANGE) / Q);
      const s0 = Math.floor((cz - RANGE) / Q), s1 = Math.floor((cz + RANGE) / Q);
      for (let qi = q0; qi <= q1; qi++) for (let qj = s0; qj <= s1; qj++) {
        const y = yardOfCpu(p, qi, qj);
        if (!y) continue;
        const h = (k) => hash2(p.seed + 5501 + k, qi, qj) / U32;
        if (h(1) > 0.7) continue; // most yards keep one on (AUTO)
        const x = y.ox + y.sx * YARD * (0.35 + 0.3 * h(2)), z = y.oz + y.sz * YARD * (0.35 + 0.3 * h(3));
        if (Math.hypot(x - cx, z - cz) > RANGE) continue;
        add(x, groundYcpu(p, x, z) + 9, z, h(4) < 0.7 ? 1 : 2);
        yards++;
      }
      // the rail towns' streetlights: three streets parallel to the line, a light every ~60 m
      if (p.rail > 0.5) {
        const k0 = Math.floor((cz - RANGE) / TOWN_SPACING) - 1, k1 = Math.ceil((cz + RANGE) / TOWN_SPACING) + 1;
        for (let k = k0; k <= k1; k++) {
          const t = townCpu(p, k);
          if (Math.abs(t.zc - cz) > RANGE + TOWN_HALF || Math.abs(p.railX - cx) > RANGE) continue;
          for (const sx of [0.3, 0.55, 0.8]) for (let zz = t.z0 + 30; zz < t.z1 - 20; zz += 60) {
            const x = t.x0 + (t.x1 - t.x0) * sx;
            add(x, groundYcpu(p, x, zz) + 8, zz, 3);
            town++;
          }
        }
      }
    }
    arr.value.needsUpdate = true;
    mesh.count = n;
    stats.beacons = beacons; stats.yards = yards; stats.town = town;
  }
  function dispose() { mesh.geometry.dispose(); mat.dispose(); }
  return { group, follow, dispose, stats };
}
