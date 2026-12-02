// Golden cameras (SYNTHESIS 4.3). Heights from the Lead review: the photos were taken from a car window,
// about 1.2-1.5 m above the road, looking roughly level and sideways. G3/G4 have no photo counterpart.
// Positions are placeholders until M2 lays out the road and parcels; yaw 0 looks toward -Z, yaw 90 toward -X.
// Each golden fixes camera and time; params come from state so a parameter can be A/B'd at a fixed view.
import { unitHeight } from './noise.js';

export const GOLDEN = {
  G1: { label: 'G1 road shoulder, band 50-300 m, grazing', cam: { x: 0, z: 0, h: 1.35, yaw: 90, pitch: -1.5 }, t: 0 },
  G2: { label: 'G2 far band 500 m-2 km, near-horizontal', cam: { x: 0, z: 0, h: 1.35, yaw: 0, pitch: -0.3 }, t: 0 },
  G3: { label: 'G3 ditch edge, looking down ~38 deg', cam: { x: 40, z: 0, h: 1.7, yaw: 0, pitch: -38 }, t: 0 },
  G4: { label: 'G4 inside field edge, eye 1.7 m', cam: { x: 40, z: -12, h: 1.7, yaw: 20, pitch: -15 }, t: 0 },
};

export function groundY(params, x, z) {
  return unitHeight(params.seed, params.hillWavelength, x, z) * params.hillAmp;
}

export function applyCamera(camera, cam, params, aspect) {
  camera.position.set(cam.x, groundY(params, cam.x, cam.z) + cam.h, cam.z);
  camera.rotation.order = 'YXZ';
  camera.rotation.set((cam.pitch * Math.PI) / 180, (cam.yaw * Math.PI) / 180, 0);
  camera.fov = params.fov;
  if (aspect) camera.aspect = aspect;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}
