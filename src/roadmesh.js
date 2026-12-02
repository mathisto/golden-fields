// Road surface + shoulders + ditch, drawn as one camera-following strip along the centerline. Heights come from
// the composite ground field (road.js), so the strip, the terrain, the plants and the camera all agree.
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, abs, floor, fract, mix, step, smoothstep, clamp, normalize, cross, dFdx, dFdy, hash, int,
  length, max, positionLocal, positionWorld, cameraPosition, varying, color, Fn, select,
} from 'three/tsl';
import { palette } from './palette.js';
import { shade } from './light.js';
import { roadCenterX, roadD, XS } from './road.js';

// cross-section offsets (m from the centerline), dense where the surface changes
const HALF = [0, 1.2, 2.4, 3.5, 3.62, 3.78, 3.9, 4.7, 5.6, 6.5, 7.5, 8.5, 9.5, 10.5, 11.5, 12.5, 13.6, 14.7, 15.8, 17,
  18.5, 20, 22, 24.5];
const OFFS = [...HALF.slice(1).reverse().map((v) => -v), ...HALF];
const NS = 900; // segments along the road
const LEN = 5000; // m ahead and behind the camera

function strip() {
  const nx = OFFS.length;
  const pos = new Float32Array(nx * (NS + 1) * 3);
  let o = 0;
  for (let j = 0; j <= NS; j++) {
    const t = (j / NS) * 2 - 1; // -1..1, packed toward the camera
    const s = Math.sign(t) * Math.pow(Math.abs(t), 2.6) * LEN; // meters along the road
    for (let i = 0; i < nx; i++) { pos[o++] = OFFS[i]; pos[o++] = 0; pos[o++] = s; }
  }
  const idx = [];
  for (let j = 0; j < NS; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

export function createRoad(u, ground) {
  const mat = new THREE.MeshBasicNodeMaterial();
  const off = positionLocal.x;
  const z = floor(cameraPosition.z).add(positionLocal.z); // strip z is in meters, packed toward the camera
  const x = roadCenterX(u, z).add(off);
  const xz = vec2(x, z);
  mat.positionNode = vec3(x, ground(xz), z);

  const asphalt = color(palette.asphalt);
  const gravel = color(palette.gravel);
  const ditch = color(palette.ditchGreen);
  const verge = color(palette.pasture);
  const white = color(palette.lineWhite);
  const yellow = color(palette.lineYellow);
  const flower = color(palette.canolaGold);

  mat.colorNode = Fn(() => {
    const p = positionWorld;
    const N0 = normalize(cross(dFdx(p), dFdy(p)));
    const N = select(N0.y.lessThan(0), N0.negate(), N0);
    const d = roadD(u, p.xz);
    const ad = abs(d);
    const dist = length(cameraPosition.sub(p));
    const aa = max(dist.mul(0.0015), 0.01); // line edge softness grows with distance
    const band = (a, b) => smoothstep(a.sub(aa), a.add(aa), ad).mul(float(1).sub(smoothstep(b.sub(aa), b.add(aa), ad)));
    // per-0.25 m speckle for asphalt and gravel texture
    // two-scale speckle (6 cm and 25 cm), faded out with distance so it never shimmers
    const cell = floor(p.xz.div(0.06));
    const cellB = floor(p.xz.div(0.25));
    const nA = hash(int(cell.x).mul(73856093).bitXor(int(cell.y).mul(19349663)));
    const nB = hash(int(cellB.x).mul(83492791).bitXor(int(cellB.y).mul(19349663)));
    const n = mix(nA.mul(0.6).add(nB.mul(0.4)), float(0.5), smoothstep(8, 40, dist));
    let c = asphalt.mul(mix(0.92, 1.06, n));
    // yellow dashed centerline (3 m dash, 9 m gap: US analogue, Canada UNVERIFIED)
    const dash = step(fract(p.z.div(12)), 0.25);
    c = mix(c, yellow, band(float(-0.06), float(0.06)).mul(dash));
    // white edge line
    c = mix(c, white, band(float(XS.laneEdge - XS.edgeLine), float(XS.laneEdge)));
    // gravel shoulder
    const gr = smoothstep(XS.pavedEnd - 0.15, XS.pavedEnd + 0.15, ad);
    c = mix(c, gravel.mul(mix(0.85, 1.12, n)), gr);
    // ditch grass: greener and darker toward the wet bottom, sunlit pasture tones up the slopes, a few wildflowers
    const grass = smoothstep(XS.gravelEnd - 0.4, XS.gravelEnd + 0.6, ad);
    const wet = smoothstep(XS.ditchStart - 1, XS.ditchStart + 1, ad).mul(float(1).sub(smoothstep(XS.ditchEnd, XS.backTop, ad)));
    // wildflowers: small round dots, a few per square meter, gone beyond ~40 m
    const fq = p.xz.div(0.22);
    const fcell = floor(fq);
    const fh = hash(int(fcell.x).mul(19349663).bitXor(int(fcell.y).mul(83492791)).add(7));
    const dotR = length(fract(fq).sub(0.5));
    const isFlower = step(0.965, fh).mul(float(1).sub(step(0.16, dotR)));
    const g0 = mix(verge, ditch, wet.mul(0.7).add(0.3)).mul(mix(0.8, 1.15, n));
    const g1 = mix(g0, flower, isFlower.mul(float(1).sub(smoothstep(15, 40, dist))));
    c = mix(c, g1, grass);
    return shade(u, c, N, p);
  })();
  const mesh = new THREE.Mesh(strip(), mat);
  mesh.frustumCulled = false;

  function apply(p) { mesh.visible = p.road > 0.5; }
  function dispose() { mesh.geometry.dispose(); mat.dispose(); }
  return { mesh, apply, dispose };
}
