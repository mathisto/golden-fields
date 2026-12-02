// The one wind (docs/research/wind/SYNTHESIS.md, lead review). A pure function of (seed, position, height, t):
// canola, the far canopy, trees, turbines and clouds all read it, so nothing can disagree.
//   clock     CPU, once per frame: mean canopy-top speed U(t) (slow pulses) and its closed-form integral D(t), the
//             meters the air has traveled. Every pattern moves by k * D(t), so a changing speed never teleports it.
//   direction one constant (windDir), veered clockwise with height: windVeer * (1 - exp(-h / 300 m))
//   profile   canopy top (1.2 m) = windSpeed; log law to 20 m with U10 = windU10Ratio * Uh; power law above,
//             saturating at the surface-layer top (220 m), which is also the cloud steering wind
//   gusts     four anisotropic bands (Kaimal shares, IEC aspect), each advected at its own speed
//   wave      honami: crests at c = waveSpeedRatio * Uh, lambda = c / f0 from the MEAN speed (a lambda that changes in
//             time makes far crests race); gated by the two small gust bands
//   flutter   per plant, added by the plant itself
import { float, vec2, sin, dot, max, min, int, log, pow, select, smoothstep, mix, clamp } from 'three/tsl';
import { fbmNode, gnoiseNode } from './noise-gpu.js';
import { hash2, gnoise } from './noise.js';

const HC = 1.2; // canopy top, m (profile anchor)
const Z_SAT = 220; // surface-layer top, m (0.1 of a 2.2 km July afternoon boundary layer)
const VEER_SCALE = 300; // m
export const CLOUD_H = 1900; // cloud base, m
// slow pulses of the mean wind: period s, relative amplitude (lane 3, R0)
const PULSES = [[90, 0.12], [300, 0.1], [1200, 0.08]];
// gust bands: wavelength along the wind (m), along:across aspect, advection (x canopy travel), weight at the
// ground, weight at 10 m (lane 2, 3.2 and the Kaimal band table)
const BANDS = [
  [400, 4, 3.3, 0.45, 0.65],
  [80, 4, 2.7, 0.54, 0.5],
  [20, 6, 2.2, 0.48, 0.32],
  [4, 6, 1.6, 0.43, 0.2],
];
const UNIT = 1 / 0.304; // gnoise std is 0.304 (measured, 400k samples): scale to unit variance

// ---------- CPU ----------
function pulsePhases(seed) {
  return PULSES.map((_, i) => (hash2(seed + 4321, i, 0) / 4294967296) * Math.PI * 2);
}

// mean canopy-top speed now, and the meters traveled since t = 0 (exact integral of the speed)
export function windClock(p, t, lowpassTau = 0) {
  const ph = pulsePhases(p.seed);
  let mod = 0, dmod = 0;
  PULSES.forEach(([T, a], i) => {
    const w = (Math.PI * 2) / T;
    const g = lowpassTau > 0 ? 1 / Math.sqrt(1 + (w * lowpassTau) ** 2) : 1; // first-order low-pass gain
    mod += g * a * Math.sin(w * t + ph[i]);
    dmod += (g * a * (Math.cos(ph[i]) - Math.cos(w * t + ph[i]))) / w;
  });
  const U0 = p.windSpeed;
  return { U: U0 * (1 + p.windPulse * mod), D: U0 * (t + p.windPulse * dmod), mod: p.windPulse * mod, dmod: p.windPulse * dmod };
}

// mean speed at height h as a multiple of the canopy-top speed
export function windProfileCpu(p, h) {
  const logPart = (z) => 1 + (p.windU10Ratio - 1) * Math.log(Math.max(z, HC) / HC) / Math.log(10 / HC);
  if (h <= 20) return logPart(h);
  return logPart(20) * Math.pow(Math.min(h, Z_SAT) / 20, p.windShear);
}

// direction (unit vector, toward) at height h: windDir veered clockwise (+z is north, +x east)
export function windDirCpu(p, h) {
  const a = ((p.windDir + p.windVeer * (1 - Math.exp(-h / VEER_SCALE))) * Math.PI) / 180;
  return [Math.sin(a), Math.cos(a)];
}

// windAtCpu: the CPU twin of windAt (same bands, same integer-hash noise), for sound and anything else that needs the
// wind at a few points per frame. `clock` is windClock(p, t) (pass it in when sampling many points). Keep it in step
// with windAt below; fields.windTwin() measures the difference.
export function windAtCpu(p, x, z, clock, h = HC) {
  const wd = (p.windDir * Math.PI) / 180, dx = Math.sin(wd), dz = Math.cos(wd);
  const along = x * dx + z * dz, across = -x * dz + z * dx, D = clock.D;
  const sstep = (a, b, v) => { const q = Math.min(Math.max((v - a) / (b - a), 0), 1); return q * q * (3 - 2 * q); };
  const k10 = sstep(2, 10, h), sigma = p.gustStrength * 0.9 * (1 + (0.5 - 1) * sstep(HC, 12, h));
  const n = [];
  let sum = 0;
  for (let i = 0; i < BANDS.length; i++) {
    const [wl, asp, adv, w0, w10] = BANDS[i];
    const half = p.gustSize * (wl / 2);
    const s = along - D * adv + i * 1731.7;
    const v = gnoise(p.seed + 7777 + i * 101, s / half, (across + i * 977.3) / (half / asp)) * UNIT * (w0 + (w10 - w0) * k10);
    n.push(v);
    sum += v;
  }
  const gust = Math.max(1 + sum * sigma, 0);
  const gate = Math.min(Math.max(1 + (n[2] + n[3]) * sigma * 1.4, 0), 1.5);
  const lambda = Math.max((p.waveSpeedRatio * p.windSpeed) / p.waveFreq, 0.3);
  const travel = along - D * p.waveSpeedRatio;
  const lat = gnoise(p.seed + 9191, along / (lambda * 4), across / (lambda * 4)) * 3.0;
  const wave = Math.sin((travel / lambda) * Math.PI * 2 + lat) * p.waveAmp * gate;
  const mean = clock.U * (h <= HC ? 1 : windProfileCpu(p, h));
  return { speed: Math.max(mean * gust * (1 + wave), 0), gust, wave, mean };
}

// ---------- GPU ----------
function profileNode(u, h) {
  const logPart = (z) => float(1).add(u.windU10Ratio.sub(1).mul(log(max(z, HC).div(HC))).div(Math.log(10 / HC)));
  const hi = logPart(float(20)).mul(pow(min(h, Z_SAT).div(20), u.windShear));
  return select(h.lessThan(20), logPart(h), hi);
}

// windAt(u, xz, { h, bands }): h = height above ground (number or node, default the canopy top);
// bands = how many gust bands, largest first (the far canopy, per pixel, takes 2).
export function windAt(u, xz, { h = HC, bands = 4 } = {}) {
  const hN = float(h);
  const dir = u.windVec; // unit, toward (veer under 20 m is below 1 degree)
  const along = dot(xz, dir);
  const across = dot(xz, vec2(dir.y.negate(), dir.x));
  const D = u.windTravel;
  const seed = int(u.seed);

  // gust bands: weights shift toward the big bands with height; relative strength halves by 12 m
  const k10 = smoothstep(2, 10, hN);
  const sigma = u.gustStrength.mul(0.9).mul(mix(1, 0.5, smoothstep(HC, 12, hN)));
  const n = [];
  let sum = float(0);
  for (let i = 0; i < Math.min(bands, BANDS.length); i++) {
    const [wl, asp, adv, w0, w10] = BANDS[i];
    const half = u.gustSize.mul(wl / 2); // gradient-noise cell = half a wavelength
    const s = along.sub(D.mul(adv)).add(i * 1731.7);
    const q = vec2(s.div(half), across.add(i * 977.3).div(half.div(asp)));
    const v = gnoiseNode(seed.add(7777 + i * 101), q).mul(UNIT).mul(mix(w0, w10, k10));
    n.push(v);
    sum = sum.add(v);
  }
  const gust = max(float(1).add(sum.mul(sigma)), 0);
  const small = n.length >= 4 ? n[2].add(n[3]) : float(0);
  const gate = clamp(float(1).add(small.mul(sigma).mul(1.4)), 0, 1.5);

  // canopy wave
  const lambda = max(u.waveSpeedRatio.mul(u.windSpeed).div(u.waveFreq), 0.3);
  const travel = along.sub(D.mul(u.waveSpeedRatio));
  const lat = fbmNode(seed.add(9191), vec2(along, across).div(lambda.mul(4)), 1).mul(3.0);
  const wave = sin(travel.div(lambda).mul(Math.PI * 2).add(lat)).mul(u.waveAmp).mul(gate);

  const mean = u.windNow.mul(typeof h === 'number' ? windProfileConst(u, h) : profileNode(u, hN));
  const speed = max(mean.mul(gust).mul(float(1).add(wave)), 0);
  return { dir, speed, gust, wave, mean };
}

// the profile at a constant height still depends on uniforms (ratio, shear), so it stays a node, but a cheap one
function windProfileConst(u, h) {
  if (h <= HC) return float(1);
  return profileNode(u, float(h));
}
