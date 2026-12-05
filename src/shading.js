// Fragment and vertex shading helpers shared by the systems that draw their own geometry. Each is the expression its
// systems had copied (same node graph, same order of operations).
import { float, max, length, normalize, cross, dot, select, dFdx, dFdy, vec3, cameraPosition, cameraProjectionMatrix, screenSize, positionGeometry } from 'three/tsl';

// the flat normal of the surface being drawn, from the derivatives of its world position p
export const faceNormal = (p) => normalize(cross(dFdx(p), dFdy(p)));

// N turned to face the camera, for a double-sided surface at world position p (toCam: cameraPosition - p, when the caller has it)
export const faceCamera = (N, p, toCam = cameraPosition.sub(p)) => select(dot(N, toCam).lessThan(0), N.negate(), N);

// the world size of a pixel at distance `dist` from the camera
export const worldPerPixel = (dist) => dist.mul(2).div(cameraProjectionMatrix.element(1).y.mul(screenSize.y));

// pixel clamp of a thing of world `size` at `pos`: `px` is its size in pixels, `grow` the factor that keeps it at least
// `minPx` pixels (1 when it is larger)
export function pixelGrow(pos, size, minPx) {
  const dist = length(pos.sub(cameraPosition));
  const wpp = worldPerPixel(dist);
  const px = size.div(wpp);
  return { dist, wpp, px, grow: max(float(1), float(minPx).div(px)) };
}

// a corner of a camera-facing quad of side `size` (the plane template's [-0.5, 0.5]^2) centered at ctr; vdir is the unit
// vector from ctr to the camera
export function billboardCorner(ctr, vdir, size) {
  const bx = normalize(cross(vec3(0, 1, 0), vdir)), by = normalize(cross(vdir, bx));
  const q = positionGeometry;
  return ctr.add(bx.mul(q.x.mul(size))).add(by.mul(q.y.mul(size)));
}
