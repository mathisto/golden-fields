// Grid roads (landcover research lane 2): gravel on the section lines, north-south every mile (2 quarters) and
// east-west every 2 miles; meters to the nearest one's centerline. A leaf module: landcover.js and slough.js both read
// it (slough.js importing it from landcover.js made a cycle, and Vite stopped hot-reloading landcover.js)
import { floor, abs, min } from 'three/tsl';

export const Q = 805; // m, a quarter section
export const GRID_NS = 2 * Q, GRID_EW = 4 * Q;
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
