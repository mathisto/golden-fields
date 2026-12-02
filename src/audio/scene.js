// What the mixer hears, once per frame (live) or per 16 ms step (offline shots): a small Float32 snapshot built from
// the same fields the picture reads. M1: the wind bed, a ring of rustle voices around the listener, each sampling
// the one wind (windAtCpu) and the cover under it. The mixer does the DSP; this file only decides levels and kinds.
// Layout (keep in step with worklet/mixer.js): [0] seq (Int32, seqlock), [1] layout, [2] world t, [3] listener yaw
// (rad), [4] eye height above ground (m), [5] canopy wind U, [6] floor dB(A), then RING x [bearing, kind, dB(A)].
import { windAtCpu, windClock, windProfileCpu } from '../wind.js';
import { fieldAtCpu, NATIVE, WOODS, PASTURE } from '../landcover.js';
import { roadDcpu, roadOffCpu, XS } from '../road.js';

export const RING = 8, RING_R = 20, HEAD = 7, STRIDE = 3, SNAP_FLOATS = HEAD + RING * STRIDE;
export const STEP = 768; // offline snapshot step, frames (16 ms at 48 kHz, six render quanta)
// rustle kinds; the mixer holds each kind's band and its A-weighting correction
export const KIND = { none: 0, canola: 1, cereal: 2, pulse: 3, grass: 4, stubble: 5, woods: 6 };
// relative level of each kind in the same wind (dB, UNVERIFIED by ear: canola soft and low, cereal heads tick,
// pulse crops low and quiet, cut hay barely there; woods is a placeholder until the aspen voice in M3)
const KIND_DB = [-99, 0, 2, -4, -2, -10, 3];

function kindAt(p, x, z) {
  if (p.road > 0.5) {
    const d = Math.abs(Math.abs(roadDcpu(p, x, z)) - roadOffCpu(p)); // from the nearest carriageway's center
    // distance from the carriageway center: asphalt and gravel are silent, the ditch and the median are grass
    if (d < XS.gravelEnd) return KIND.none;
    if (d < p.fieldEdge) return KIND.grass;
  }
  const f = fieldAtCpu(p, x, z);
  if (f.crop === 0) return KIND.canola;
  if (f.crop <= 2) return KIND.cereal;
  if (f.crop <= 5) return KIND.pulse;
  if (f.crop === PASTURE) return f.hay >= 2 ? KIND.stubble : KIND.grass;
  if (f.crop === NATIVE) return KIND.grass;
  if (f.crop === WOODS) return KIND.woods;
  return KIND.grass;
}

// Write the snapshot for world time t and the listener at cam (x, z, h, yaw); force = a KIND name puts every ring
// voice on that cover (audio shots that compare covers). Returns the floats written.
export function writeScene(f32, p, t, cam, force = null) {
  const clock = windClock(p, t), yaw = (cam.yaw * Math.PI) / 180;
  const h = Math.max(cam.h, 0.5);
  // the crop is an area source: rising above it costs ~3 dB per doubling of height past 10 m (UNVERIFIED)
  const heightDb = -10 * Math.log10(Math.max(1, h / 10));
  // whole-bed level: rural levels of ~45 dB(A) with U10 near 7.5 m/s (ETSU curve, SOURCE), ~1.5 dB(A) per m/s of
  // canopy wind (tree data, SOURCE); faded out below ~1 m/s; split evenly over the ring voices
  const bed = (U) => p.rustleLevel + p.rustleSlope * (U - 3) + 10 * Math.log10(Math.max(1e-6, Math.min(1, U / 1.2) ** 2));
  f32[1] = 1;
  f32[2] = t;
  f32[3] = yaw;
  f32[4] = h;
  f32[5] = clock.U;
  // still-air floor ~22 dB(A), rising with the 10 m wind (UNVERIFIED; lane 4 quiet-rural floors 20-40 dB(A))
  f32[6] = 22 + 1.2 * clock.U * windProfileCpu(p, 10);
  for (let k = 0; k < RING; k++) {
    const b = (k / RING) * Math.PI * 2; // world bearing, 0 = north (+z), clockwise
    const x = cam.x + RING_R * Math.sin(b), z = cam.z + RING_R * Math.cos(b);
    const kind = force ? KIND[force] : kindAt(p, x, z), w = windAtCpu(p, x, z, clock);
    const o = HEAD + k * STRIDE;
    f32[o] = b;
    f32[o + 1] = kind;
    f32[o + 2] = bed(w.speed) - 10 * Math.log10(RING) + KIND_DB[kind] + heightDb;
  }
  return SNAP_FLOATS;
}

// Seqlock write into a shared snapshot: odd seq while writing, so the mixer never reads half a frame.
export function publish(buf, p, t, cam) {
  const seq = new Int32Array(buf, 0, 1), f32 = new Float32Array(buf);
  Atomics.add(seq, 0, 1);
  writeScene(f32, p, t, cam);
  Atomics.add(seq, 0, 1);
}
