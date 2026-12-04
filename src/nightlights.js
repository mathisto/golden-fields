// Lights on the night prairie (docs/research/night/SYNTHESIS.md, item 6). Additive glow sprites from CPU records:
//   beacons     red CL-864 lights on the nacelles of each wind farm's perimeter turbines (Transport Canada Standard
//               621, lane 3 OPENED), all flashing together at 30 flashes a minute; on turbines over 150 m tall,
//               three CL-810 round the tower at half the nacelle's height flashing with it (621 12.3(2); turbines
//               research 0.2), 32 cd against the nacelle's 1,500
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
// kind: 0 beacon, 1 sodium yard light, 2 LED yard light, 3 town streetlight, 4 mid-tower light; color and intensity (HDR)
const KINDS = [
  [vec3(1.0, 0.06, 0.03), 7.0],
  [vec3(1.0, 0.58, 0.22), 3.2],
  [vec3(0.85, 0.9, 1.0), 2.6],
  [vec3(1.0, 0.78, 0.55), 2.2],
  [vec3(1.0, 0.06, 0.03), 7.0 * 32 / 1500],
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
    const isBeacon = kind.lessThan(0.5).or(kind.greaterThan(3.5));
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
  // the lamps that light the ground (yards and streets), for the pools (nightpool.js): kept here, the nearest 16 to the
  // camera picked every frame; HPS sodium orange, LED white, streetlights warm white (lane 1 tints)
  const lamps = [];
  const LAMP = { 1: [1.0, 0.62, 0.28, 30], 2: [0.85, 0.9, 1.0, 26], 3: [1.0, 0.85, 0.62, 22] };
  const order = [];
  function feedPools(camera, p) {
    // the lamps light the ground only once it is dark: against sunset light their pools are invisible (from -1 to -4 deg)
    const dk = Math.min(1, Math.max(0, (-1 - p.sunElevation) / 3)), dark = dk * dk * (3 - 2 * dk);
    const on = (p.nightLights ?? 1) > 0.5 ? Math.min(1, u.nightLights.value * 1.2) * dark : 0;
    if (!u.poolA || on < 0.02) { if (u.poolN) u.poolN.value = 0; return; }
    const cx = camera.position.x, cz = camera.position.z;
    order.length = 0;
    for (let i = 0; i < lamps.length; i++) order.push(i);
    order.sort((a, b) => Math.hypot(lamps[a][0] - cx, lamps[a][2] - cz) - Math.hypot(lamps[b][0] - cx, lamps[b][2] - cz));
    // only lamps within 1.2 km: farther pools are slivers from eye height (lane 1), not worth a loop per pixel
    let n = 0;
    while (n < Math.min(order.length, u.poolA.array.length) && Math.hypot(lamps[order[n]][0] - cx, lamps[order[n]][2] - cz) < 1200) n++;
    for (let k = 0; k < n; k++) {
      const [x, y, z, kind] = lamps[order[k]], c = LAMP[kind];
      // the farthest few of the 16 fade out, so a lamp leaving the list does not pop
      const fade = Math.min(1, (u.poolA.array.length - k) / 3);
      u.poolA.array[k].set(x, y, z, c[3]);
      u.poolB.array[k].set(c[0] * 2 * on * fade, c[1] * 2 * on * fade, c[2] * 2 * on * fade, 0);
    }
    u.poolN.value = n;
    stats.nearLamp = n ? [Math.round(lamps[order[0]][0]), Math.round(lamps[order[0]][2]), lamps[order[0]][3]] : null;
  }
  function follow(camera, p) {
    group.visible = (p.nightLights ?? 1) > 0.5 && u.nightLights.value > 0.001;
    if (!group.visible) { if (u.poolN) u.poolN.value = 0; return; }
    followLamps(camera, p);
    feedPools(camera, p);
  }
  function followLamps(camera, p) {
    const cx = Math.round(camera.position.x / 400) * 400, cz = Math.round(camera.position.z / 400) * 400;
    const kk = [cx, cz, p.seed, p.turbines, p.turbineRange, p.farmCover, p.farmScale, p.farmDir, p.rotorDiameter, p.hubHeight,
      p.farmyards, p.farmDensity, p.rail, p.railX, p.valley, p.road, p.hillAmp].join('|');
    if (kk === key) return;
    key = kk;
    const A = arr.value.array;
    let n = 0, beacons = 0, yards = 0, town = 0;
    lamps.length = 0;
    const add = (x, y, z, k) => { if (n < MAXL) { A[n * 4] = x; A[n * 4 + 1] = y; A[n * 4 + 2] = z; A[n * 4 + 3] = k; n++; if (k > 0 && k < 4) lamps.push([x, y, z, k]); } }; // (yard and street lamps light pools on the ground)
    // beacons on the edge turbines' nacelles
    const nt = placeTurbines({ ...p, turbineRange: Math.max(p.turbineRange, RANGE) }, cx, cz, tb, lit);
    const midTower = p.hubHeight + p.rotorDiameter / 2 > 150;
    for (let i = 0; i < nt; i++) if (lit[i]) {
      add(tb[i * 4], tb[i * 4 + 1] + p.hubHeight + 3, tb[i * 4 + 2], 0); beacons++;
      if (midTower) for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2 + tb[i * 4 + 3] * 6; add(tb[i * 4] + Math.cos(a) * 1.95, tb[i * 4 + 1] + p.hubHeight / 2, tb[i * 4 + 2] + Math.sin(a) * 1.95, 4); }
    }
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
