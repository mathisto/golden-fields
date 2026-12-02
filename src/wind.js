// The one wind field (SYNTHESIS 3.3). Pure function of (xz, t): plants, the far field and later trees all read it,
// so near and far can never disagree. Layers:
//   L0 mean      windSpeed toward windDir (m/s at canopy top, Uh)
//   L1 gusts     large noise cells advected downwind at the canopy-wave speed c
//   L2 wave      honami: crests travel at c = waveSpeedRatio * Uh (field data: 1.4-2.0); wavelength lambda = c / f0;
//                laterally decorrelated so crests are patchy, not a plane wave; amplitude gated by the gusts
//   L3 flutter   per-plant, added by the plant itself (needs the plant's own phase)
import { float, vec2, sin, dot, max, int } from 'three/tsl';
import { fbmNode } from './noise-gpu.js';

export function windAt(u, xz) {
  const dir = u.windVec; // unit, toward
  const U = u.windSpeed;
  const c = max(U.mul(u.waveSpeedRatio), 0.05);
  const along = dot(xz, dir);
  const across = dot(xz, vec2(dir.y.negate(), dir.x));
  const travel = along.sub(c.mul(u.time));

  // L1: gust cells, stretched along the wind
  const gp = vec2(travel.div(u.gustScale), across.div(u.gustScale.mul(0.6)));
  const g = fbmNode(int(u.seed).add(7777), gp, 2); // about -1..1
  const gust = max(float(1).add(g.mul(u.gustStrength).mul(1.6)), 0);

  // L2: canopy wave
  const lambda = max(c.div(u.waveFreq), 0.3);
  const lat = fbmNode(int(u.seed).add(9191), vec2(along, across).div(lambda.mul(4)), 1).mul(3.0);
  const wave = sin(travel.div(lambda).mul(Math.PI * 2).add(lat)).mul(u.waveAmp).mul(gust.min(1.5));

  const speed = max(U.mul(gust).mul(float(1).add(wave)), 0);
  return { dir, speed, gust, wave };
}
