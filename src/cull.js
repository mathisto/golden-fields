// The camera's frustum, for CPU culling of the camera-centered systems (research perf/01-visibility 6.1: the camera
// sees 14-24% of the azimuth, and the verge grass, sloughs and cattails drew all 360 degrees)
import * as THREE from 'three/webgpu';

const M = new THREE.Matrix4();
export function frustumOf(camera, out = new THREE.Frustum()) {
  camera.updateMatrixWorld();
  M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  return out.setFromProjectionMatrix(M, camera.coordinateSystem);
}

// The part of a camera-centered n x n grid of `cell` m cells (corner x0, z0) that can show: blocks of n/8 cells within
// `reach` of the camera and in the frustum, their ground from yAt(x, z), plants up to `top` m above it. Returns the
// bounding rectangle of the blocks that pass, in cells: { i0, j0, ni, nj } (ni * nj = 0 when none does). The grid
// systems draw only that rectangle: cereal, legumes and forage drew their whole square (most of it behind the camera).
const box = new THREE.Box3();
export function gridInView(fr, c, x0, z0, cell, n, reach, yAt, top = 3) {
  const B = 8;
  let i0 = n, j0 = n, i1 = 0, j1 = 0;
  for (let bj = 0; bj < B; bj++) for (let bi = 0; bi < B; bi++) {
    const ia = Math.floor((bi * n) / B), ib = Math.floor(((bi + 1) * n) / B), ja = Math.floor((bj * n) / B), jb = Math.floor(((bj + 1) * n) / B);
    const xa = x0 + ia * cell, xb = x0 + ib * cell, za = z0 + ja * cell, zb = z0 + jb * cell;
    const y = yAt((xa + xb) / 2, (za + zb) / 2);
    box.min.set(xa, y - 4, za); box.max.set(xb, y + 4 + top, zb);
    if (box.distanceToPoint(c) > reach || !fr.intersectsBox(box)) continue;
    i0 = Math.min(i0, ia); i1 = Math.max(i1, ib); j0 = Math.min(j0, ja); j1 = Math.max(j1, jb);
  }
  return i1 > i0 ? { i0, j0, ni: i1 - i0, nj: j1 - j0 } : { i0: 0, j0: 0, ni: 0, nj: 0 };
}
