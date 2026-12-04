// The aurora borealis (docs/research/aurora/SYNTHESIS.md), an option for dark nights (off by default: in July the
// nights are short and displays this far south are rare). Curtains are thin vertical sheets (~1 km, lane 1) along a
// band `auroraDist` km to the north, folded by a few hundred km and by tens of km, the folds travelling along the band.
// No march: each view ray is intersected with each sheet (two fixed-point steps on z = D + fold(x)), and the light is
// the emission profile at the crossing altitude (a sharp green border at ~110 km, 557.7 nm; diffuse red above
// ~200 km, 630.0 nm) times the slant path through the sheet (folds turned toward us glow brighter) times thin vertical
// rays. A ray steeper than the sheet's top (320 km) or below its border (95 km) misses it, so the curtain spans the
// right part of the sky by geometry (8 deg up at 500 km for the green border). A pure function of the clock;
// screen-tuned emission like the stars, seen through the air toward the horizon, behind the clouds.
import { float, vec2, vec3, exp, abs, max, min, smoothstep, length, int, If, mix, clamp, select, sin, dot } from 'three/tsl';
import { mesopicU } from './atmosphere.js';
import { gnoiseNode } from './noise-gpu.js';

const R = 6371; // km

export function auroraSky(u, dir, trans) {
  const out = vec3(0).toVar();
  If(dir.y.greaterThan(-0.02).and(dir.z.greaterThan(0.05)), () => {
    const T = u.time;
    const seed = int(u.seed).add(5150);
    // activity from the one knob (research 03, gaps 1-2): `aurora` ~1 is a quiet arc (20-30 km tall, no rays, slow),
    // 2 a rayed band, 3+ a drapery of long rays, red tops and fast pleats (Kp 6-7)
    const form = clamp(u.aurora.sub(1), 0, 2), rayed = min(form, 1);
    const speed = mix(0.4, 3, form.div(2)); // folds 0.1-0.2 km/s on a quiet arc, a few km/s in a breakup
    // one sheet: its base line z = D + fold(x) (km); returns its light along this view ray
    const sheet = (D, k, amp, gain) => {
      const big = (x) => gnoiseNode(seed.add(k), vec2(x.div(650).add(T.mul(speed.mul(0.0006))), T.mul(0.00008))).mul(amp);
      // pleats: folds ~22 km apart travelling 2-4 km/s (B05); turned toward us by their slope, they glow as stripes
      const pleat = (x) => gnoiseNode(seed.add(k + 13), vec2(x.div(22).sub(T.mul(speed.mul(0.045))), T.mul(0.01))).mul(rayed.mul(6));
      // (the pleats move the sheet by a few km at most: they shape its glow through the slope below, not where it is)
      const fold = (x) => big(x).add(gnoiseNode(seed.add(k + 7), vec2(x.div(160).sub(T.mul(speed.mul(0.004))), T.mul(0.0004))).mul(amp.mul(0.28)));
      // where the ray meets the sheet (horizontal distance along the ray's ground track)
      const t0 = D.div(dir.z);
      const t1 = D.add(fold(dir.x.mul(t0))).div(dir.z);
      const t = D.add(fold(dir.x.mul(t1))).div(dir.z);
      const x = dir.x.mul(t);
      const P = dir.mul(t);
      const h = length(vec3(P.x, P.y.add(R), P.z)).sub(R);
      // slant: 1 / cos between the ray and the sheet's normal (in plan), capped; the big folds' slope and the pleats'
      const fp = big(x.add(6)).sub(big(x.sub(6))).div(12).add(pleat(x.add(1.5)).sub(pleat(x.sub(1.5))).div(3));
      const nrm = vec2(fp.negate(), 1).normalize();
      const cosA = abs(nrm.x.mul(dir.x).add(nrm.y.mul(dir.z))).div(max(length(vec2(dir.x, dir.z)), 1e-3));
      const slant = min(float(1).div(max(cosA, 0.06)), 12);
      // the lower border is the sheet's sharpest, brightest line (a 2-3 km rise: it was 11 km, 1.6 deg at 380 km, and read as a soft dark mound under the rays)
      // the green fades upward over ~10 km on a quiet arc, ~40 km in a drapery (arcs 20-30 km tall, draperies 70-100, B03)
      const tail = mix(10, 40, form.div(2));
      const green = smoothstep(98, 101, h).mul(exp(h.sub(101).div(tail.negate())).add(exp(h.sub(101).div(-6)).mul(2)));
      // red tops only in stronger displays (TSU, GAN): almost none on a quiet arc
      const redGain = select(form.lessThan(1), mix(0.03, 0.3, form), mix(0.3, 0.6, form.sub(1)));
      const red = smoothstep(150, 230, h).mul(exp(h.sub(240).div(-95))).mul(smoothstep(330, 300, h)).mul(redGain);
      // rays: thin field-aligned streaks drifting along the sheet; short and faint on a band, long in a drapery, each
      // brightening and fading over a few seconds
      const rn = gnoiseNode(seed.add(k + 29), vec2(x.div(5).add(T.mul(speed.mul(0.05))), h.div(form.mul(100).add(40)))).mul(0.5).add(0.5);
      const flick = sin(T.mul(1.6).add(rn.mul(19))).mul(0.4).add(0.6);
      // and gathered in bundles tens of km wide (the hairs alone read as an even comb)
      const bundle = smoothstep(-0.6, 0.8, gnoiseNode(seed.add(k + 71), vec2(x.div(35).add(T.mul(speed.mul(0.03))), T.mul(0.02))));
      const ray = mix(float(1), mix(float(0.3), float(1.4), rn.mul(rn)).mul(mix(float(1), flick, rayed.mul(0.7))).mul(mix(0.35, 1.5, bundle)), rayed);
      // brightness along the band: it waxes and wanes in patches hundreds of km long
      const patch = smoothstep(0.25, 0.75, gnoiseNode(seed.add(k + 41), vec2(x.div(900), T.mul(speed.mul(0.0003)))).mul(0.5).add(0.5));
      return vec3(0.16, 1.0, 0.42).mul(green).add(vec3(0.85, 0.12, 0.2).mul(red)).mul(slant).mul(ray).mul(patch.mul(0.8).add(0.2)).mul(gain);
    };
    const D = u.auroraDist;
    const L = sheet(D, 0, float(150), 1).add(sheet(D.add(60), 50, float(110), 0.6));
    const A = L.mul(u.aurora).mul(0.06).mul(trans);
    // seen by eye (mesopic on): a dim display is gray-green and gains color as it brightens (BoM IBC I: "no colour
    // apparent"); the sky's own low-light shift, a blue built for the sky, skips it (sky.js passes it as `keep`)
    const y = dot(A, vec3(0.2126, 0.7152, 0.0722));
    out.assign(mix(A, vec3(0.82, 1, 0.9).mul(y), mesopicU.mul(float(1).sub(smoothstep(0.03, 0.25, y))).mul(0.85)));
  });
  return out;
}
