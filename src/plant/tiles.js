// CPU tile picking (SYNTHESIS 2.3 "tile-level frustum and distance cull on the CPU", Path A).
// Each render, for the camera doing the rendering, list the plant tiles that intersect its view frustum, sorted
// into rings by their nearest distance to the camera. The GPU then draws only those tiles (see canola.js).
import * as THREE from 'three/webgpu';
import { roadClearCpu, groundYcpu } from '../road.js';
import { cropAtCpu, CROP } from '../landcover.js';

export const TILE = 16; // plant cells per tile side (a power of 2, for the Bayer prefix order)
export const MAX_TILES = 4096; // per ring

const lists = [0, 1, 2].map(() => ({ data: new Float32Array(MAX_TILES * 4), count: 0 }));
const order = new Uint32Array(MAX_TILES), tmp = new Float32Array(MAX_TILES * 4);
const frustum = new THREE.Frustum();
const m4 = new THREE.Matrix4();
const box = new THREE.Box3();
// Whether a tile can hold canola (its crop and the road zone) depends only on the params: cached per tile, cleared
// when any param changes. Without it the four crop and four road lookups per tile cost ~6 ms of CPU every frame at
// the default 9 cm spacing (~7000 tiles inside lodR2 = 60 m).
const keep = new Map();
let keepKey = '';

export function pickTiles(camera, p) {
  for (const l of lists) l.count = 0;
  if (p.plants < 0.5 || p.plantLayout < 1.5) return lists;
  camera.updateMatrixWorld();
  m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(m4, camera.coordinateSystem);

  const tileW = TILE * p.plantSpacing;
  const pad = 0.6 + p.branchSpread; // plants lean, branch and bend past their cell
  const yMin = -Math.abs(p.hillAmp) - 1, yMax = Math.abs(p.hillAmp) + p.plantHeightMax + 1;
  const cx = camera.position.x, cz = camera.position.z;
  // camera height above the ground (plant tops ~1.2 m): rings use 3D distance, so altitude thins the plants
  const hAbove = Math.max(camera.position.y - groundYcpu(p, cx, cz) - 1.2, 0);
  const patch = p.plantLayout < 2.5;
  const R = [p.lodR0, p.lodR1, p.lodR2];
  let x0, x1, z0, z1;
  if (patch) { x0 = z0 = -p.patchSize / 2; x1 = z1 = p.patchSize / 2; }
  else { x0 = cx - R[2]; x1 = cx + R[2]; z0 = cz - R[2]; z1 = cz + R[2]; }
  const pk = JSON.stringify(p);
  if (pk !== keepKey || keep.size > 200000) { keep.clear(); keepKey = pk; }
  const tx0 = Math.floor(x0 / tileW), tx1 = Math.floor(x1 / tileW);
  const tz0 = Math.floor(z0 / tileW), tz1 = Math.floor(z1 / tileW);

  for (let tz = tz0; tz <= tz1; tz++) {
    const wz0 = tz * tileW, wz1 = wz0 + tileW;
    const dz = Math.max(wz0 - cz, 0, cz - wz1);
    for (let tx = tx0; tx <= tx1; tx++) {
      const wx0 = tx * tileW, wx1 = wx0 + tileW;
      const dx = Math.max(wx0 - cx, 0, cx - wx1);
      const dn = Math.hypot(dx, dz, hAbove);
      let ring = 0;
      if (!patch) {
        if (dn >= R[2]) continue;
        ring = dn < R[0] ? 0 : dn < R[1] ? 1 : 2;
      }
      box.min.set(wx0 - pad, yMin, wz0 - pad);
      box.max.set(wx1 + pad, yMax, wz1 + pad);
      if (!frustum.intersectsBox(box)) continue;
      if (!patch) {
        const k = tx * 1048576 + tz;
        let ok = keep.get(k);
        if (ok === undefined) {
          ok = true;
          // no canola plants in other crops' fields (fields are hundreds of meters wide, so four corners decide a tile)
          const other = (x, z) => cropAtCpu(p, x, z) !== CROP.CANOLA;
          if (other(wx0, wz0) && other(wx1, wz0) && other(wx0, wz1) && other(wx1, wz1)) ok = false;
          else if (p.road > 0.5) {
            // skip tiles that lie wholly inside the road zone (every plant there is masked anyway)
            const m = Math.max(roadClearCpu(p, wx0, wz0), roadClearCpu(p, wx1, wz0),
              roadClearCpu(p, wx0, wz1), roadClearCpu(p, wx1, wz1));
            if (m < p.fieldEdge - 0.6) ok = false; // |d| peaks at a corner, so every plant in the tile is masked
          }
          keep.set(k, ok);
        }
        if (!ok) continue;
      }
      const l = lists[ring];
      if (l.count >= MAX_TILES) continue;
      const o = l.count * 4;
      l.data[o] = tx; l.data[o + 1] = tz; l.data[o + 2] = dn; l.data[o + 3] = 0;
      l.count++;
    }
  }
  // front to back (research canola-pixels 02, experiment 1): the compute pass keeps list order, so nearer plants draw
  // first and the depth test rejects the hidden ones before they shade; scan order drew far-first when looking -z
  for (const l of lists) {
    const n = l.count, key = order.subarray(0, n); // distance in 1/256 m and the index in one key: a native sort
    for (let i = 0; i < n; i++) key[i] = Math.min(Math.round(l.data[i * 4 + 2] * 256), 1048575) * MAX_TILES + i;
    key.sort();
    tmp.set(l.data.subarray(0, n * 4));
    for (let i = 0; i < n; i++) { const j = (key[i] % MAX_TILES) * 4, o = i * 4; l.data[o] = tmp[j]; l.data[o + 1] = tmp[j + 1]; l.data[o + 2] = tmp[j + 2]; l.data[o + 3] = tmp[j + 3]; }
  }
  return lists;
}
