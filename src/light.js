// The shared light (docs/STYLE.md): one sun, one sky term, one fog. Every material calls shade(); nothing brings
// its own lights. Placeholder model for M0/M1: Lambert + ambient, optional translucency, exponential fog.
import { float, max, abs, dot, mix, exp, length, cameraPosition, color } from 'three/tsl';
import { palette } from './palette.js';

const horizon = color(palette.skyHorizon);

export function shade(u, base, N, worldPos, { translucent = 0 } = {}) {
  const ndl = dot(N, u.sunDir);
  // translucent surfaces (petals) also catch light from behind
  const lambert = max(ndl, 0).add(max(ndl.negate(), 0).mul(translucent));
  const lit = mix(float(1), lambert.mul(0.75).add(0.45), u.lighting);
  const c = base.mul(lit).mul(u.exposure);
  const dist = length(cameraPosition.sub(worldPos));
  const fog = float(1).sub(exp(dist.mul(u.fogDensity).negate()));
  return mix(c, horizon, fog);
}

export { abs };
