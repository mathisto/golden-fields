// Grassed swales through the crops (docs/research/wet-lows/SYNTHESIS.md, step 2): "a green drainage swale cutting
// through the canola" (Matt's reference photo 2). A stateless field, like the sloughs: the centerline is the zero set
// of one octave of gradient noise (~500 m features), its input warped so the line meanders between the lows; the
// distance to it is estimated as |n| / |grad n| (finite differences, lane 3: a few noise taps, no loop). A regional
// mask makes swales come and go (about one per square mile, lane 2, UNVERIFIED) and tapers their ends. The strip is
// grass: the crop shell paints it, canola keeps out of it. No ground dip (at 10-20 m wide and 0.3-0.6 m deep the
// trough reads by its vegetation, lane 2).
//   swaleSW(u, xz)  -> vec2(signed meters from the centerline (abs it), half-width here; 0 where there is none)
//   swaleCpu(p, x, z) the CPU twin, same numbers
import { Fn, vec2, float, int, abs, max, length, smoothstep, If } from 'three/tsl';
import { gnoiseNode } from './noise-gpu.js';
import { gnoise } from './noise.js';

const SALT = 9100;
const WARP = 900, WARP_AMP = 60, WAVE = 520, MASK = 1800, E = 3;

const swaleFn = Fn(({ xz, seed, share, width }) => {
  const s = seed.add(SALT);
  // regional presence first (one tap): where no swale runs, the rest is skipped (most of the land; share 0 is free)
  const m = gnoiseNode(s.add(5), xz.div(MASK)).mul(0.5).add(0.5);
  const on = smoothstep(float(1).sub(share).sub(0.06), float(1).sub(share).add(0.06), m);
  const out = vec2(1e4, 0).toVar();
  If(on.greaterThan(0.001), () => {
    const q = xz.add(vec2(gnoiseNode(s.add(1), xz.div(WARP)), gnoiseNode(s.add(2), xz.div(WARP))).mul(WARP_AMP));
    const n0 = gnoiseNode(s.add(3), q.div(WAVE));
    const nx = gnoiseNode(s.add(3), q.add(vec2(E, 0)).div(WAVE)), nz = gnoiseNode(s.add(3), q.add(vec2(0, E)).div(WAVE));
    const g = length(vec2(nx.sub(n0), nz.sub(n0))).div(E);
    // (the half-width breathes with the warp noise, so no extra tap)
    // (signed: interpolated per vertex it stays smooth across the centerline; callers take abs)
    out.assign(vec2(n0.div(max(g, 1e-5)), width.mul(on).mul(q.x.sub(xz.x).div(WARP_AMP).mul(0.3).add(1))));
  });
  return out;
}, { xz: 'vec2', seed: 'int', share: 'float', width: 'float', return: 'vec2' });

export function swaleSW(u, xz) {
  return swaleFn({ xz: vec2(xz), seed: int(u.seed), share: u.swaleShare, width: u.swaleWidth });
}

export function swaleCpu(p, x, z) {
  const s = (p.seed | 0) + SALT;
  const qx = x + gnoise(s + 1, x / WARP, z / WARP) * WARP_AMP, qz = z + gnoise(s + 2, x / WARP, z / WARP) * WARP_AMP;
  const n0 = gnoise(s + 3, qx / WAVE, qz / WAVE);
  const nx = gnoise(s + 3, (qx + E) / WAVE, qz / WAVE), nz = gnoise(s + 3, qx / WAVE, (qz + E) / WAVE);
  const g = Math.hypot(nx - n0, nz - n0) / E;
  const d = Math.abs(n0) / Math.max(g, 1e-5);
  const m = gnoise(s + 5, x / MASK, z / MASK) * 0.5 + 0.5;
  const share = p.swaleShare ?? 0.35;
  const t = Math.min(1, Math.max(0, (m - (1 - share - 0.06)) / 0.12)), on = t * t * (3 - 2 * t);
  const hw = (p.swaleWidth ?? 7) * on * ((qx - x) / WARP_AMP * 0.3 + 1);
  return on > 0.001 ? { d, hw } : { d: 1e4, hw: 0 };
}
