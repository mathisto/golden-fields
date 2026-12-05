// Golden cameras (SYNTHESIS 4.3). Heights from the Lead review: the photos were taken from a car window,
// about 1.2-1.5 m above the road, looking roughly level and sideways. G3/G4 have no photo counterpart.
// Positions are placeholders until M2 lays out the road and parcels; yaw 0 looks toward -Z, yaw 90 toward -X.
// Each golden fixes camera and time, plus `set` for the params that define the view (which plants are shown);
// every other param comes from state, so it can be A/B'd at a fixed view.
// Presets (`preset`: the name in the settings drawer's Scene list) are goldens that pin the whole look: applying one
// first resets every param to its default, so a preset is the same seed, place, view, time, light and weather every time.
// P1/P2/F1 are M1 plant views: one plant, the 10-plant contact sheet, and the patch from its edge.
import { groundYcpu } from './road.js';
import { DEFAULTS, PREFS } from './state.js';

export const GOLDEN = {
  // Scene presets: times of day and weather from the same stretch of Highway 1 (seed 1)
  Dawn: { preset: 'Dawn', label: 'Dawn: civil twilight, the glow low in the northeast over the canola', cam: { x: 22, z: 0, h: 1.5, yaw: -130, pitch: 2 }, t: 0, set: { seed: 1, sunElevation: -3, sunAzimuth: 50, cloudCover: 0.25, windSpeed: 1.5 } },
  Sunrise: { preset: 'Sunrise', label: 'Sunrise: the sun just up in the northeast, long shadows across the field', cam: { x: 22, z: 0, h: 1.5, yaw: -125, pitch: 1.5 }, t: 0, set: { seed: 1, sunElevation: 1.5, sunAzimuth: 55, cloudCover: 0.3, windSpeed: 2 } },
  Midday: { preset: 'Midday', label: 'Midday: high July sun, fair-weather cumulus, canola to the horizon', cam: { x: 22, z: 45, h: 1.5, yaw: -70, pitch: 0 }, t: 0, set: { seed: 1, sunElevation: 60, sunAzimuth: 180, cloudCover: 0.35 } },
  GoldenHour: { preset: 'Golden hour', label: 'Golden hour: a 6 deg evening sun behind us, warm light across the canola', cam: { x: 22, z: 45, h: 1.5, yaw: -60, pitch: 0 }, t: 0, set: { seed: 1, sunElevation: 6, sunAzimuth: 280, cloudCover: 0.3 } },
  Sunset: { preset: 'Sunset', label: 'Sunset: the sun on the northwest horizon under broken cumulus, rays', cam: { x: 22, z: 0, h: 1.5, yaw: 125, pitch: 3 }, t: 0, set: { seed: 1, sunElevation: 1, sunAzimuth: 305, cloudCover: 0.5, rays: 1 } },
  StormNight: { preset: 'Stormy night', label: 'Stormy night: a thunderstorm 36 km north-northwest lit by its lightning', cam: { x: 22, z: 0, h: 1.6, yaw: 167, pitch: 8 }, t: 13201.7, set: { seed: 1, storms: 1, sunElevation: -14, sunAzimuth: 250, cloudCover: 0.2 } },
  // Road views: the road runs along z through x = 0, traffic toward -z keeps right, so the passenger window
  // (the photos' viewpoint) looks toward +x, which is yaw -90. The divided highway (median 30 m) centers the -z
  // carriageway at x = +19.7, so the road views' x carries that 19.7 m offset (x = 22: a window over its outer lane).
  G1: { label: 'G1 car window: ditch, then canola 20 m to the horizon', cam: { x: 22.0, z: 0, h: 1.35, yaw: -90, pitch: -1.5 }, t: 0, set: { plantLayout: 3, road: 1 } },
  G2: { label: 'G2 far band 500 m-2 km, near-horizontal', cam: { x: 22.0, z: 0, h: 1.35, yaw: -70, pitch: -0.3 }, t: 0, set: { plantLayout: 3, road: 1 } },
  G3: { label: 'G3 ditch edge, 2 m from the canola, looking down ~38 deg', cam: { x: 36.7, z: 0, h: 1.7, yaw: -90, pitch: -38 }, t: 0, set: { plantLayout: 3, road: 1 } },
  G4: { label: 'G4 just inside the field edge, eye 1.7 m', cam: { x: 41.7, z: -10, h: 1.7, yaw: -70, pitch: -15 }, t: 0, set: { plantLayout: 3, road: 1 } },
  G6: { label: 'G6 along the road from the gravel shoulder: ditch, shoulder, edge line', cam: { x: 25.3, z: 0, h: 1.7, yaw: 0, pitch: -5 }, t: 0, set: { plantLayout: 3, road: 1 } },
  P1: { label: 'P1 one plant, side on', cam: { x: 0, z: 2.6, h: 0.62, yaw: 0, pitch: 0 }, t: 0, set: { plantLayout: 0, road: 0 } },
  P2: { label: 'P2 contact sheet, 10 plants', cam: { x: 0, z: 5.2, h: 0.62, yaw: 0, pitch: 0 }, t: 0, set: { plantLayout: 1, road: 0 } },
  P3: { label: 'P3 one plant from above, 1.7 m eye', cam: { x: 0, z: 0.9, h: 1.7, yaw: 0, pitch: -45 }, t: 0, set: { plantLayout: 0, road: 0 } },
  F1: { label: 'F1 patch from its edge, eye 1.5 m', cam: { x: 0, z: 9.5, h: 1.5, yaw: 0, pitch: -12 }, t: 0, set: { plantLayout: 2, road: 0 } },
  TP1: { label: 'TP1 one aspen, side on (tree T1)', cam: { x: 0, z: 34, h: 1.7, yaw: 0, pitch: 12 }, t: 0, set: { treeLayout: 1, plants: 0, road: 0 } },
  TP2: { label: 'TP2 aspen contact sheet, 10 seeds', cam: { x: 0, z: 92, h: 1.7, yaw: 0, pitch: 7 }, t: 0, set: { treeLayout: 2, plants: 0, road: 0 } },
  TP3: { label: 'TP3 under one aspen, looking up into the crown', cam: { x: 4, z: 6, h: 1.7, yaw: 30, pitch: 35 }, t: 0, set: { treeLayout: 1, plants: 0, road: 0 } },
  TG1: { label: 'TG1 a bluff ~250 m off across lentils and wheat (canola before the crop patchwork), eye 1.5 m (trees T2)', cam: { x: -2490, z: -2140, h: 1.5, yaw: 90, pitch: 1 }, t: 0, set: { plantLayout: 3, bluffs: 1 } },
  TP4: { label: 'TP4 one aspen from 8 m, looking up: real near leaves and sprigs (trees-near)', cam: { x: 0, z: 8, h: 1.7, yaw: 0, pitch: 35 }, t: 20, set: { treeLayout: 1, plants: 0, road: 0, sunElevation: 30, cloudCover: 0.2 } },
  TG2: { label: 'TG2 walking up to a bluff, 13 m from its edge: edge trees, real leaves, no shell overhead', cam: { x: -2727, z: -2140, h: 1.5, yaw: 90, pitch: 14 }, t: 20, set: { plantLayout: 3, bluffs: 1, sunElevation: 30, cloudCover: 0.2 } },
  V3: { label: 'V3 a valley lake from its shore: open water, the trestle, wooded walls', cam: { x: 2500, z: 3700, h: 2, yaw: 90, pitch: 0 }, t: 20, set: { sunElevation: 25 } },
  V1: { label: 'V1 valley: the highway going down its road coulee', cam: { x: 25, z: 2200, h: 1.6, yaw: 180, pitch: -2 }, t: 20, set: { plantLayout: 3, road: 1 } },
  V2: { label: 'V2 valley: across the lake from the north wall, 80 m up', cam: { x: -3000, z: 4780, h: 80, yaw: 20, pitch: -10 }, t: 0, set: { plantLayout: 3, road: 1 } },
  R1: { label: 'R1 rail: a freight train at the line, eye 2 m', cam: { x: -618, z: 1760, h: 2, yaw: 15, pitch: 1 }, t: 0, set: { plantLayout: 3, road: 1 } },
  R2: { label: 'R2 rail: the trestle over the valley, from the wooded wall', cam: { x: -1300, z: 3300, h: 30, yaw: -70, pitch: 0 }, t: 0, set: { plantLayout: 3, road: 1 } },
  R3: { label: 'R3 rail: the town and its elevators from the east', cam: { x: -380, z: -2380, h: 1.7, yaw: 55, pitch: 4 }, t: 0, set: { plantLayout: 3, road: 1 } },
  B1: { label: 'B1 birds: a blackbird flock over the canola, swallows low, a hawk high', cam: { x: -150, z: 140, h: 1.5, yaw: 198, pitch: 8 }, t: 60, set: { plantLayout: 3, road: 1 } },
  M1: { label: 'M1 machinery: a sprayer on the canola tramlines, boom out', cam: { x: 1199, z: 103, h: 2.2, yaw: -113, pitch: -3 }, t: 0, set: { plantLayout: 3, road: 1 } },
  M2: { label: 'M2 machinery: an aerial applicator low over the canola on a spray pass', cam: { x: 1995, z: 40, h: 1.7, yaw: 140, pitch: 6 }, t: 669.7, set: { plantLayout: 3, road: 1 } },
  M3: { label: 'M3 machinery: a tractor and round baler down the windrows, bales dropped behind', cam: { x: 13372, z: 5745, h: 3, yaw: 175, pitch: -6 }, t: 1650, set: { plantLayout: 3, road: 1 } },
  M4: { label: 'M4 machinery: a windrower cutting standing hay, stubble and windrows behind it', cam: { x: 11872, z: 7343, h: 25, yaw: 218, pitch: -18 }, t: 1650, set: { sunElevation: 30 } },
  D1: { label: 'D1 dust: a pickup on a gravel grid road trailing its plume', cam: { x: -770, z: 1420, h: 1.7, yaw: 12, pitch: 1 }, t: 1100, set: { plantLayout: 3, road: 1 } },
  N1: { label: 'N1 night: the Milky Way rising in the south over Highway 1', cam: { x: 22, z: 0, h: 1.35, yaw: 0, pitch: 12 }, t: 0.1, set: { plantLayout: 3, road: 1, sunElevation: -18, cloudCover: 0, cirrus: 0, starGain: 6, milkyWayGain: 0.035 } },
  X1: { label: 'X1 a grid road meets Highway 1: stop sign and crossroad delineators', cam: { x: 75, z: -1622, h: 1.6, yaw: 92, pitch: -1 }, t: 0, set: { plantLayout: 3, road: 1 } },
  F3: { label: 'F3 from the shoulder: canola, then a fenced pasture', cam: { x: -48, z: -399, h: 1.5, yaw: 85, pitch: -4 }, t: 0, set: { plantLayout: 3, road: 1 } },
  N2: { label: 'N2 night: a gibbous moon low over Highway 1, clouds against the stars', cam: { x: 22, z: 0, h: 1.35, yaw: 20, pitch: 8 }, t: 0.1, set: { plantLayout: 3, road: 1, sunElevation: -16, moonPhase: 0.75, moonElevation: 14, moonAzimuth: 160 } },
  N3: { label: 'N3 aurora (off by default): rayed curtains low over the northern horizon', cam: { x: 22, z: 0, h: 1.6, yaw: 180, pitch: 12 }, t: 0.1, set: { plantLayout: 3, road: 1, sunElevation: -18, cloudCover: 0.15, cirrus: 0, aurora: 1.5, auroraDist: 380 } },
  N6: { label: 'N6 aurora (Kp 6-7): a rayed green band 15 deg up behind a farmyard shelterbelt, red tops above', cam: { x: -915, z: -905, h: 1.7, yaw: 180, pitch: 14 }, t: 8600, set: { plantLayout: 3, road: 1, sunElevation: -19, sunAzimuth: 0, cloudCover: 0.1, cirrus: 0, moonPhase: 0, aurora: 3, auroraDist: 330 } }, // (research aurora/03 section 4)
  N4: { label: 'N4 night: a sodium yard light pooling on a farmyard lawn, the buildings catching it', cam: { x: -932, z: -740, h: 45, yaw: 180, pitch: -45 }, t: 0.1, set: { plantLayout: 3, road: 1, sunElevation: -12 } },
  N5: { label: 'N5 night: a semi northbound, its headlights lighting the lane ahead', cam: { x: -30, z: -110, h: 25, yaw: 180, pitch: -35 }, t: 0.1, set: { plantLayout: 3, road: 1, sunElevation: -12 } },
  T1: { label: 'T1 twilight: blue hour at -5 deg, a mauve sky over the canola, beacons coming on', cam: { x: 22, z: 0, h: 1.35, yaw: -90, pitch: -1.5 }, t: 0, set: { plantLayout: 3, road: 1, sunElevation: -5, sunAzimuth: 195 } },
  C1: { label: 'C1 rays: a low sun ahead under broken cumulus, the shaded air dimming its glow', cam: { x: 22, z: 0, h: 1.6, yaw: 15, pitch: 6 }, t: 0, set: { plantLayout: 3, road: 1, sunElevation: 8, sunAzimuth: 195, cloudCover: 0.55 } },
  K1: { label: 'K1 cattle: Angus and baldies grazing a fenced pasture, calves at foot', cam: { x: -208, z: -626, h: 1.7, yaw: 180, pitch: -2 }, t: 100, set: { plantLayout: 3, road: 1, sunElevation: 25 } },
  W1: { label: 'W1 a slough in the wheat: brown July ducks along the cattails, coots out on the water', cam: { x: -1251, z: -70, h: 6, yaw: 0, pitch: -9 }, t: 2429, set: { plantLayout: 3, road: 1, sunElevation: 20 } },
  W2: { label: 'W2 a dry slough in the canola: cracked mud, weeds creeping in, a foxtail ring (wet-lows)', cam: { x: -872, z: 1353, h: 6, yaw: 0, pitch: -14 }, t: 2429, set: { plantLayout: 3, road: 1, sunElevation: 30 } },
  W4: { label: 'W4 a cropped-through wet low from the air: late, thin, greener canola in the yellow (wet-lows)', cam: { x: 200, z: -2144, h: 45, yaw: 0, pitch: -28 }, t: 2429, set: { plantLayout: 3, road: 1, sunElevation: 30 } },
  W3: { label: 'W3 a wet-meadow slough: a green sedge island in the canola, no water in July (wet-lows)', cam: { x: 1184, z: -101, h: 8, yaw: 0, pitch: -6 }, t: 2429, set: { plantLayout: 3, road: 1, sunElevation: 30 } },
  F4: { label: 'F4 from the driving lane: a sweet-clover band in the median past the mown strip', cam: { x: 18, z: -40, h: 1.6, yaw: 0, pitch: -3 }, t: 30, set: { plantLayout: 3, road: 1, sunElevation: 22, roadFlowers: 1 } }, // (the flowers are off by default since 2026-12-02)
  S2: { label: 'S2 storms (off by default): a mature cumulonimbus 36 km north-northwest, anvil streaming east-northeast, flanking line upwind, a second storm 97 km behind it', cam: { x: 22, z: 0, h: 1.6, yaw: 167, pitch: 10 }, t: 13200, set: { plantLayout: 3, road: 1, storms: 1, sunElevation: 20, sunAzimuth: 250, cloudCover: 0.2 } },
  S1: { label: 'S1 a poplar shelterbelt across the canola: real trees near, the wall beyond', cam: { x: 1540, z: 250, h: 1.7, yaw: -155, pitch: 3 }, t: 30, set: { plantLayout: 3, road: 1 } },
  F2: { label: 'F2 patch at a grazing angle, car window', cam: { x: 0, z: 14, h: 1.35, yaw: 0, pitch: -2 }, t: 0, set: { plantLayout: 2, road: 0 } },
};

// Put a golden's camera, time and params into state (the caller re-syncs). A preset starts from the defaults.
export function applyGolden(state, id) {
  const g = GOLDEN[id];
  if (!g) throw new Error(`unknown golden "${id}". Known: ${Object.keys(GOLDEN).join(', ')}`);
  Object.assign(state.cam, g.cam);
  if (g.preset) for (const k in DEFAULTS) if (!PREFS.includes(k)) state.params[k] = DEFAULTS[k];
  if (g.set) Object.assign(state.params, g.set);
  state.t = g.t;
  state.golden = id;
}

// User presets (the settings drawer's Save Preset): a name, the camera, the time and every param that differs from the
// defaults, kept in this browser's storage and listed as goldens `U:<name>` (so shot(name, {golden: 'U:<name>'}) works)
const UKEY = 'fields:presets';
const stored = () => { try { return JSON.parse(localStorage.getItem(UKEY) || '{}'); } catch { return {}; } };
const asGolden = (name, s) => ({ preset: name, user: true, label: name, ...s });
for (const [n, s] of Object.entries(stored())) GOLDEN[`U:${n}`] = asGolden(n, s);
// store s under name (s null deletes it); returns what was there
export function userPreset(name, s) {
  const all = stored(), old = all[name] ?? null;
  if (s) { all[name] = s; GOLDEN[`U:${name}`] = asGolden(name, s); } else { delete all[name]; delete GOLDEN[`U:${name}`]; }
  try { localStorage.setItem(UKEY, JSON.stringify(all)); } catch { /* storage unavailable */ }
  return old;
}
export function presetOf(state) {
  const set = {};
  for (const k in DEFAULTS) if (!PREFS.includes(k) && state.params[k] !== DEFAULTS[k]) set[k] = state.params[k];
  return { cam: { ...state.cam }, t: state.t, set };
}

export function groundY(params, x, z) {
  return groundYcpu(params, x, z);
}

export function applyCamera(camera, cam, params, aspect) {
  camera.position.set(cam.x, groundY(params, cam.x, cam.z) + cam.h, cam.z);
  camera.rotation.order = 'YXZ';
  camera.rotation.set((cam.pitch * Math.PI) / 180, (cam.yaw * Math.PI) / 180, 0);
  if (aspect) camera.aspect = aspect;
  // vertical fov, but a view narrower than 16:9 keeps 16:9's horizontal span (a 4:3 window would be a telephoto slit)
  const t = Math.tan((params.fov * Math.PI) / 360);
  camera.fov = camera.aspect < 16 / 9 ? (360 / Math.PI) * Math.atan((t * 16) / 9 / camera.aspect) : params.fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}
