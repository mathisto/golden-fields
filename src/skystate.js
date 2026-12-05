// The CPU side of the sky and the light, once per frame (world.js apply): the sun's direction and tints, the moon,
// the lights' photocell, the twilight adaptation, the stars, the dawn mist. It only writes uniforms (u) and returns
// the adaptation, which follow() also needs for the storm tops.
import * as THREE from 'three/webgpu';
import { sstep } from './noise.js';
import { syncPlainMask } from './noise-gpu.js';
import { sunTintCpu, mesopicU } from './atmosphere.js';
import { celestialFrame } from './stars.js';

export function applySky(u, p, t) {
  u.sunElevationDeg.value = p.sunElevation;
  // duskLit (opt-in, Matt's call): the flat palette share of `lighting` is a daytime stylization; as the sun drops
  // under ~10 deg it keeps the land and the trees lit like noon under a dim red sky. duskLit blends the effective
  // lighting toward 1 (all shaded light) by sunset. CPU only: no shader change, and 0 leaves every view as it was.
  if (p.duskLit > 0) { const x = Math.min(1, Math.max(0, (10 - p.sunElevation) / 9.5));
    u.lighting.value = p.lighting + (1 - p.lighting) * p.duskLit * x * x * (3 - 2 * x); }
  { const f = celestialFrame(p, t); u.celX.value.set(...f.x); u.celY.value.set(...f.y); u.celZ.value.set(...f.z); }
  const el = (p.sunElevation * Math.PI) / 180, az = (p.sunAzimuth * Math.PI) / 180;
  u.sunDir.value.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
  return sunTints(u, p);
}

// Sun and sky tints for surfaces, CPU side, once per frame: the sun color is the atmosphere's transmittance toward
// the sun (atmosphere.js twin), normalized to a zenith sun so midday keeps its tuning; it reddens, dims and goes
// out as the sun sets. The ambient follows the sun down (Matt's sunset reference: a backlit field goes dark green).
function sunTints(u, p) {
  const ex = sunTintCpu(p, u.sunDir.value.y);
  u.sunTint.value.setRGB(ex[0], ex[1], ex[2]);
  // clouds see the sun through less air than the ground does: at sunset they stay bright and orange after the
  // fields have gone dim (the same transmittance, from the cloud slab's middle and from the cirrus deck)
  const ec = sunTintCpu(p, u.sunDir.value.y, (p.cloudBase + p.cloudTop) / 2000);
  u.cloudSunTint.value.setRGB(ec[0], ec[1], ec[2]);
  const ei = sunTintCpu(p, u.sunDir.value.y, 8.5);
  u.cirrusSunTint.value.setRGB(ei[0], ei[1], ei[2]);
  // lights come on as the sun goes down (cars research 04, 2.8): a ramp over the last 10 degrees
  { const e = p.sunElevation, t = Math.min(1, Math.max(0, (10 - e) / 10)); u.lightsOn.value = t * t * (3 - 2 * t); }
  // flax flowers open each morning and drop by early afternoon (legumes research lane 2, eSask): open while the sun
  // is east of about 190 deg azimuth, gone by 230 (solar noon is 180); closed with the sun down
  u.flaxBloom.value = sstep(230, 190, p.sunAzimuth) * sstep(-2, 4, p.sunElevation);
  const s = Math.min(1, Math.max(0, (p.sunElevation + 2) / 27));
  // night: below the horizon the skylight floor and the flat palette share fade out (1 down to -0.5 deg, so sunset
  // views keep their look; about starlight by -12 deg)
  { const x = Math.min(1, Math.max(0, (3 - p.sunElevation) / 5)); u.photocell.value = x * x * (3 - 2 * x); }
  // the moon: placed by params (phase 0 new .. 1 full), lit from the sun's side; its light falls faster than its
  // lit fraction (a quarter moon gives ~1/7 of full: lane 1); seen through the air (the ground's transmittance)
  {
    const ph = Math.min(1, Math.max(0, p.moonPhase));
    const el = (p.moonElevation * Math.PI) / 180, az = (p.moonAzimuth * Math.PI) / 180;
    const m = new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    u.moonDir.value.copy(m);
    // x: toward the sun's side, in the plane facing us
    const sd = u.sunDir.value, ex = sd.clone().sub(m.clone().multiplyScalar(sd.dot(m)));
    if (ex.lengthSq() < 1e-8) ex.set(1, 0, 0);
    u.moonX.value.copy(ex.normalize());
    const a = Math.PI * (1 - ph); // phase angle: 0 full, pi new
    u.moonSun.value.set(Math.sin(a), 0, Math.cos(a));
    u.moonIllum.value = Math.pow(ph, 2.8);
    const up = Math.min(1, Math.max(0, (p.moonElevation + 1) / 4));
    u.moonOn.value = ph > 0.01 ? up : 0;
    const tm = sunTintCpu(p, Math.max(m.y, 0.0), 0.01);
    const nx = Math.min(1, Math.max(0, (p.sunElevation + 12) / 11.5)), nf = 0.02 + 0.98 * nx * nx * (3 - 2 * nx); // (this frame's night fade)
    const L = 0.12 * u.moonIllum.value * up * (1 - nf * 0.9);
    u.moonLight.value.setRGB(L * tm[0] * 0.85, L * tm[1] * 0.9, L * tm[2]);
  }
  syncPlainMask(p.seed); // the plain/moraine mask texture follows the seed (noise.js)
  u.starsOut.value = sstep(-4, -11, p.sunElevation); u.milkyWayOut.value = sstep(-10, -16, p.sunElevation);
  { const x = Math.min(1, Math.max(0, (p.sunElevation + 12) / 11.5)); u.nightFade.value = 0.02 + 0.98 * x * x * (3 - 2 * x); }
  { // dawn mist (atmosphere.js fog): radiation fog after a calm clear night. It builds through the small hours (the sun
    // in the east: past midnight), pools in the valley (its top rises with the amount; the plain gets the tail as a
    // haze) and burns off by a 14 deg morning sun
    const tod = p.sunAzimuth < 180 ? sstep(14, 2, p.sunElevation) : sstep(-4, -14, p.sunElevation);
    const amt = p.fog * tod * sstep(6, 2, p.windSpeed) * sstep(0.8, 0.4, p.cloudCover);
    u.fogA.value = 0.03 * amt;
    u.fogTop.value = p.valley > 0.5 ? -p.valleyDepth + 10 + 50 * amt : -60;
    u.fogK.value = 1 / 15;
  }
  let a = (0.22 + 0.78 * s * s * (3 - 2 * s)) * u.nightFade.value;
  // twilight adaptation (docs/research/twilight/SYNTHESIS.md): below the horizon our sky falls like the real one
  // (~0.4-0.55 dex per degree); the eye opens up by adapt, so the sky's on-screen level is rel * adapt; the land
  // falls a further landDusk * sqrt(depression) stops below it. Applied to the radiance uniforms on the CPU: no shader changes, and
  // nothing changes with the sun up.
  const ad = twilightAdapt(p);
  u.lutScale.value = ad.A; // the sky LUTs are baked x adapt (atmosphere.js: fp16 precision)
  { const m = Math.min(1, Math.max(0, (-2 - p.sunElevation) / 8)); mesopicU.value = ad.on ? p.mesopic * m * m * (3 - 2 * m) : 0; }
  if (ad.on) {
    a = (0.22 + 0.78 * s * s * (3 - 2 * s)) * ad.rel;
    u.nightFade.value = ad.land;
    u.skyGain.value = p.skyGain * ad.A;
    // the sun itself is gone from the ground once its disc is down (0 -> 0.6 deg depression); its tiny leftover
    // transmittance would otherwise be amplified with everything else (petals glowing from behind)
    const gs = Math.min(1, Math.max(0, 1 + p.sunElevation / 0.6));
    u.sunGain.value = p.sunGain * ad.A * ad.landX * gs * gs * (3 - 2 * gs);
    u.ambientGain.value = p.ambientGain * ad.A * ad.landX;
    // clouds stay sunlit until the sun drops below their own horizon (depression acos(R / (R + h)): 1.6 deg for
    // the cumulus slab, 3 deg for cirrus); past it the Earth's shadow covers them, so the adapted eye sees them gray
    const shadow = (hKm) => { const dm = (Math.acos(6371 / (6371 + hKm)) * 180) / Math.PI, d = -p.sunElevation;
      const x = Math.min(1, Math.max(0, (dm + 0.6 - d) / 1.2)); return x * x * (3 - 2 * x); };
    u.cloudSunTint.value.multiplyScalar(ad.A * shadow((p.cloudBase + p.cloudTop) / 2000));
    u.cirrusSunTint.value.multiplyScalar(ad.A * shadow(8.5));
  }
  u.skyTint.value.setRGB(a * (0.92 + 0.08 * ex[0]), a * (0.95 + 0.05 * ex[1]), a);
  // below the horizon the skylight comes from the ozone-blue zenith (research/twilight/01, Hulburt): the land's
  // light turns blue, so the crops go olive-gray (luminance kept: Rec. 709 weights of (0.72, 1.0, 1.86) = 1; close to the scotopic tint of research/twilight/02)
  if (ad.on) {
    const b = Math.min(1, Math.max(0, -p.sunElevation / 6)), w = b * b * (3 - 2 * b) * p.duskBlue;
    const c = u.skyTint.value;
    c.setRGB(c.r * (1 + w * (0.72 - 1)), c.g, c.b * (1 + w * (1.86 - 1)));
  }
  return ad;
}

// the engine's twilight sky luminance against the sun at the horizon (log10), measured at G1 from the LUT sky
// after the fp16 fix (2026-12-02); Schlyter's clear-sky illuminance gives -4.97 at -12 deg (research/twilight/01)
function twilightAdapt(p) {
  const e = p.sunElevation, k = p.adaptation;
  if (!(k > 0) || e >= 0) return { on: false, A: 1, rel: 1, land: 1, landX: 1 };
  const T = [[0, 0], [-1, -0.31], [-3, -0.98], [-6, -2.39], [-9, -3.98], [-12, -5.1], [-15, -6.61]];
  let lr = -6.61 + (e + 15) * 0.5;
  for (let i = 1; i < T.length; i++) if (e >= T[i][0]) { const [e0, l0] = T[i - 1], [e1, l1] = T[i]; lr = l0 + ((e - e0) / (e1 - e0)) * (l1 - l0); break; }
  const rel = Math.pow(10, lr), A = Math.min(Math.pow(2, p.adaptMaxEV), Math.pow(10, -k * lr));
  const landX = Math.pow(2, -p.landDusk * Math.sqrt(-e)); // the land falls landDusk * sqrt(depression) stops below the sky
  return { on: true, A, rel, land: rel * A * landX, landX };
}
