// Grid roads (landcover research lane 2): gravel on the section lines, north-south every mile (2 quarters) and
// east-west every 2 miles; meters to the nearest one's centerline. A leaf module: landcover.js and slough.js both read
// it (slough.js importing it from landcover.js made a cycle, and Vite stopped hot-reloading landcover.js)
import { floor, abs, min } from 'three/tsl';

export const Q = 805; // m, a quarter section
export const SALT = 50021; // the land cover's hash salt: landcover.js (fields) and yards.js (lots, towns) draw from the one seed
export const GRID_NS = 2 * Q, GRID_EW = 4 * Q;
// Clearances, meters from a grid road's centerline. The gravel is 9 m wide, the ditch grass runs out past it, the crop
// starts at ~10 m; each system draws its own edge, so the numbers below keep each system's own value (the pairs that
// mean one thing with two values are noted).
export const GRID_GRAVEL = 4.5; // the gravel's edge (the carriageway's half width; canopy paints it)
export const GRID_DITCH_IN = 4.9; // the ditch grass starts just past the gravel (forage blades, far tufts)
export const GRID_DITCH_OUT = 11; // the ditch grass ends (canopy's verge floor, far tufts); the blades' own end is below
export const GRID_DITCH_FADE = 11.5; // the verge floor's ramp ends here (canopy: over the bank where the shell rises to the crop)
export const GRID_DITCH_BLADES_OUT = 11.3; // the forage blades' end (the pair of GRID_DITCH_OUT: same ditch, 0.3 m apart)
export const GRID_DITCH_PROBE = 14; // forage's CPU probe: a ditch within this of a sample point wakes the blade grid
export const GRID_SHELL_RAMP = 9.5; // the crop shell starts rising from the road's floor (canopy)
export const GRID_CROP_EDGE = 10; // the crop starts: the canola plants (plus up to 1.5 m of ragged edge), the shell's hole for them
export const GRID_WOODS_CLEAR = 20; // the valley woods are clear of the road by here (they fade in from GRID_CROP_EDGE; canopy)
export const GRID_PLANT_EDGE = 10.5; // the near plants start (cereal, legumes, forage, far tufts: plantsMayStand)
export const GRID_FENCE_ON_ROAD = 3; // a fence side within this of a grid road's line lies on it (roadside.js)
export const GRID_POST_CLEAR = 9; // no fence post this close to a grid road (roadside.js)
// lines sit at half-period offsets (still quarter lines), so none runs under the highway or out of the golden views
export function gridDistCpu(x, z) {
  const fx = x / GRID_NS - 0.5, fz = z / GRID_EW - 0.5;
  const dx = Math.abs(fx - Math.round(fx)) * GRID_NS, dz = Math.abs(fz - Math.round(fz)) * GRID_EW;
  return Math.min(dx, dz);
}
export function gridDist(xz) {
  const fx = xz.x.div(GRID_NS).sub(0.5), fz = xz.y.div(GRID_EW).sub(0.5);
  const dx = abs(fx.sub(floor(fx.add(0.5)))).mul(GRID_NS);
  const dz = abs(fz.sub(floor(fz.add(0.5)))).mul(GRID_EW);
  return min(dx, dz);
}
