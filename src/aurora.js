// The aurora borealis (docs/research/aurora/SYNTHESIS.md), an option for dark nights (off by default: in July the
// nights are short and displays this far south are rare). Curtains are thin vertical sheets (~1 km, lane 1) along a
// band `auroraDist` km to the north, folded by a few hundred km and by tens of km, the folds travelling along the band.
// No march: each view ray is intersected with each sheet (two fixed-point steps on z = D + fold(x)), and the light is
// the emission profile at the crossing altitude (a sharp green border at ~110 km, 557.7 nm; diffuse red above
// ~200 km, 630.0 nm) times the slant path through the sheet (folds turned toward us glow brighter) times thin vertical
// rays. A ray steeper than the sheet's top (320 km) or below its border (95 km) misses it, so the curtain spans the
// right part of the sky by geometry (8 deg up at 500 km for the green border). A pure function of the clock;
// screen-tuned emission like the stars, seen through the air toward the horizon, behind the clouds.
import { float, vec2, vec3, sqrt, exp, abs, max, min, smoothstep, length, int, If, mix } from 'three/tsl';
import { gnoiseNode } from './noise-gpu.js';

const R = 6371; // km

export function auroraSky(u, dir, trans) {
  const out = vec3(0).toVar();
  If(dir.y.greaterThan(-0.02).and(dir.z.greaterThan(0.05)), () => {
    const T = u.time;
    const seed = int(u.seed).add(5150);
    // one sheet: its base line z = D + fold(x) (km); returns its light along this view ray
    const sheet = (D, k, amp, gain) => {
      const big = (x) => gnoiseNode(seed.add(k), vec2(x.div(650).add(T.mul(0.0006)), T.mul(0.00008))).mul(amp);
      const fold = (x) => big(x).add(gnoiseNode(seed.add(k + 7), vec2(x.div(160).sub(T.mul(0.004)), T.mul(0.0004))).mul(amp.mul(0.28)));
      // where the ray meets the sheet (horizontal distance along the ray's ground track)
      const t0 = D.div(dir.z);
      const t1 = D.add(fold(dir.x.mul(t0))).div(dir.z);
      const t = D.add(fold(dir.x.mul(t1))).div(dir.z);
      const x = dir.x.mul(t);
      const P = dir.mul(t);
      const h = length(vec3(P.x, P.y.add(R), P.z)).sub(R);
      // slant: 1 / cos between the ray and the sheet's normal (in plan), capped
      const fp = big(x.add(6)).sub(big(x.sub(6))).div(12); // the slope of the big folds (the small ones only ripple)
      const nrm = vec2(fp.negate(), 1).normalize();
      const cosA = abs(nrm.x.mul(dir.x).add(nrm.y.mul(dir.z))).div(max(length(vec2(dir.x, dir.z)), 1e-3));
      const slant = min(float(1).div(max(cosA, 0.06)), 12);
      // the lower border is the sheet's sharpest, brightest line (a 2-3 km rise: it was 11 km, 1.6 deg at 380 km, and read as a soft dark mound under the rays)
      const green = smoothstep(98, 101, h).mul(exp(h.sub(101).div(-32)).add(exp(h.sub(101).div(-6)).mul(2)));
      const red = smoothstep(150, 230, h).mul(exp(h.sub(240).div(-95))).mul(smoothstep(330, 300, h)).mul(0.34);
      // rays: thin vertical streaks drifting along the sheet, stretched in height
      const rn = gnoiseNode(seed.add(k + 29), vec2(x.div(5).add(T.mul(0.015)), h.div(220))).mul(0.5).add(0.5);
      const ray = mix(float(0.3), float(1.4), rn.mul(rn));
      // brightness along the band: it waxes and wanes in patches hundreds of km long
      const patch = smoothstep(0.25, 0.75, gnoiseNode(seed.add(k + 41), vec2(x.div(900), T.mul(0.0003))).mul(0.5).add(0.5));
      return vec3(0.16, 1.0, 0.42).mul(green).add(vec3(0.85, 0.12, 0.2).mul(red)).mul(slant).mul(ray).mul(patch.mul(0.8).add(0.2)).mul(gain);
    };
    const D = u.auroraDist;
    const L = sheet(D, 0, float(150), 1).add(sheet(D.add(60), 50, float(110), 0.6));
    out.assign(L.mul(u.aurora).mul(0.06).mul(trans));
  });
  return out;
}
