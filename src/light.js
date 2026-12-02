// The shared light (docs/STYLE.md): one sun, one sky term, one fog. Every material calls shade(); nothing brings
// its own lights. Placeholder model for M0/M1: Lambert + ambient, optional translucency, exponential fog.
// Sun light is tinted by the atmosphere (warm at low sun) and blocked by the cloud field (cloud shadows); the fog
// color is the sky's own haze toward that point, so distant ground melts into the actual horizon.
import { float, max, abs, dot, mix, exp, length, normalize, cameraPosition, vec3 } from 'three/tsl';
import { cloudShadow, hazeColor } from './sky.js';

export function shade(u, base, N, worldPos, { translucent = 0 } = {}) {
  const ndl = dot(N, u.sunDir);
  // translucent surfaces (petals) also catch light from behind
  const lambert = max(ndl, 0).add(max(ndl.negate(), 0).mul(translucent));
  const sun = lambert.mul(0.75).mul(cloudShadow(u, worldPos)).mul(u.sunTint);
  const lit = mix(vec3(1), sun.add(u.skyTint.mul(0.45)), u.lighting);
  const c = base.mul(lit).mul(u.exposure);
  const toP = worldPos.sub(cameraPosition);
  const dist = length(toP);
  const fog = float(1).sub(exp(dist.mul(u.fogDensity).negate()));
  return mix(c, hazeColor(u, toP.div(dist)), fog);
}

export { abs };
