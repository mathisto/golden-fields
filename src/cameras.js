// Golden cameras (SYNTHESIS 4.3). Heights from the Lead review: the photos were taken from a car window,
// about 1.2-1.5 m above the road, looking roughly level and sideways. G3/G4 have no photo counterpart.
// Positions are placeholders until M2 lays out the road and parcels; yaw 0 looks toward -Z, yaw 90 toward -X.
// Each golden fixes camera and time, plus `set` for the params that define the view (which plants are shown);
// every other param comes from state, so it can be A/B'd at a fixed view.
// P1/P2/F1 are M1 plant views: one plant, the 10-plant contact sheet, and the patch from its edge.
import { unitHeight } from './noise.js';

export const GOLDEN = {
  G1: { label: 'G1 road shoulder, band 50-300 m, grazing', cam: { x: 0, z: 0, h: 1.35, yaw: 90, pitch: -1.5 }, t: 0 },
  G2: { label: 'G2 far band 500 m-2 km, near-horizontal', cam: { x: 0, z: 0, h: 1.35, yaw: 0, pitch: -0.3 }, t: 0 },
  G3: { label: 'G3 ditch edge, looking down ~38 deg', cam: { x: 40, z: 0, h: 1.7, yaw: 0, pitch: -38 }, t: 0 },
  G4: { label: 'G4 inside field edge, eye 1.7 m', cam: { x: 40, z: -12, h: 1.7, yaw: 20, pitch: -15 }, t: 0 },
  P1: { label: 'P1 one plant, side on', cam: { x: 0, z: 2.6, h: 0.62, yaw: 0, pitch: 0 }, t: 0, set: { plantLayout: 0 } },
  P2: { label: 'P2 contact sheet, 10 plants', cam: { x: 0, z: 5.2, h: 0.62, yaw: 0, pitch: 0 }, t: 0, set: { plantLayout: 1 } },
  P3: { label: 'P3 one plant from above, 1.7 m eye', cam: { x: 0, z: 0.9, h: 1.7, yaw: 0, pitch: -45 }, t: 0, set: { plantLayout: 0 } },
  F1: { label: 'F1 patch from its edge, eye 1.5 m', cam: { x: 0, z: 9.5, h: 1.5, yaw: 0, pitch: -12 }, t: 0, set: { plantLayout: 2 } },
  F2: { label: 'F2 patch at a grazing angle, car window', cam: { x: 0, z: 14, h: 1.35, yaw: 0, pitch: -2 }, t: 0, set: { plantLayout: 2 } },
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
