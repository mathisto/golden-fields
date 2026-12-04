// The camera's frustum, for CPU culling of the camera-centered systems (research perf/01-visibility 6.1: the camera
// sees 14-24% of the azimuth, and the verge grass, sloughs and cattails drew all 360 degrees)
import * as THREE from 'three/webgpu';

const M = new THREE.Matrix4();
export function frustumOf(camera, out = new THREE.Frustum()) {
  camera.updateMatrixWorld();
  M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  return out.setFromProjectionMatrix(M, camera.coordinateSystem);
}
