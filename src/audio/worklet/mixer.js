// The mixer: every sound in fields is synthesized here, in one AudioWorklet for the whole world
// (docs/research/sound/SYNTHESIS.md). Samples are sound pressure in pascals at the listener (1 Pa = 94 dB SPL); the
// live path scales to the output, offline shots keep pascals. Generators are pure functions of (seed, sample index),
// so an offline render is bit-identical every time. Keep this file free of imports (worklet scope, S-A3 pending).
//
// The processor name carries a version (?n=N in the module URL): re-registering a name throws inside the worklet
// while addModule still resolves, so every hot swap needs a new name (L3 §9).
const VERSION = /[?&]n=(\d+)/.exec(import.meta.url)?.[1] ?? '0'; // no URL class in worklet scope
const P0 = 20e-6; // reference pressure, Pa

// counter-based hash -> [0, 1): the same (seed, index) always gives the same value, whatever played before
function rand(seed, i) {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(i, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// IEC 61672 A-weighting as a power factor (twin of analyze.js; no imports here)
function aWeight(f) {
  const f2 = f * f;
  const ra = (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2));
  return ra * ra * 10 ** 0.2;
}

// RBJ biquad coefficients [b0, b1, b2, a1, a2], Q = 0.7071 (Butterworth)
function biquad(type, f) {
  const w = (2 * Math.PI * f) / sampleRate, c = Math.cos(w), al = Math.sin(w) / (2 * Math.SQRT1_2), a0 = 1 + al;
  const b = type === 'lp' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : [(1 + c) / 2, -(1 + c), (1 + c) / 2];
  return [b[0] / a0, b[1] / a0, b[2] / a0, (-2 * c) / a0, (1 - al) / a0];
}
function power(q, f) { // |H(f)|^2 of one biquad
  const w = (2 * Math.PI * f) / sampleRate, c1 = Math.cos(w), s1 = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
  const nr = q[0] + q[1] * c1 + q[2] * c2, ni = -(q[1] * s1 + q[2] * s2), dr = 1 + q[3] * c1 + q[4] * c2, di = -(q[3] * s1 + q[4] * s2);
  return (nr * nr + ni * ni) / (dr * dr + di * di);
}

// Rustle colors (SYNTHESIS: noise through a per-cover band, 5-20 Hz grain AM; canola lowest and softest, cereal
// brighter, grass highest). Bands and grain rates UNVERIFIED by ear. Index = scene.js KIND.
const COVERS = [
  null,
  { hp: 250, lp: 2200, grain: 6, depth: 0.5 }, // canola: soft, low, broad leaves
  { hp: 500, lp: 5000, grain: 12, depth: 0.7 }, // cereal: heads tick against each other
  { hp: 200, lp: 1800, grain: 5, depth: 0.4 }, // pulse: low, quiet
  { hp: 900, lp: 8000, grain: 16, depth: 0.6 }, // grass: thin blades, hiss
  { hp: 1200, lp: 7000, grain: 18, depth: 0.8 }, // stubble: dry ticks
  { hp: 300, lp: 3500, grain: 8, depth: 0.6 }, // woods: placeholder until the aspen voice (M3)
];
const STEP = 768, HEAD = 7, STRIDE = 3, RING = 8; // keep in step with scene.js
const SMOOTH = 1 - Math.exp(-1 / (0.05 * sampleRate)); // 50 ms glide for levels and pan

// Each cover's white noise -> HP -> LP chain and grain AM, calibrated once: the gain that makes 1 Pa^2 of
// A-weighted power, from the filters' exact response (white noise in [-1, 1] has variance 1/3) times the AM's
// measured mean square, so a voice's level in the snapshot is its LAeq at the listener.
for (const c of COVERS) {
  if (!c) continue;
  c.h = biquad('hp', c.hp); c.l = biquad('lp', c.lp);
  let pa = 0;
  const N = 4096;
  for (let k = 1; k < N; k++) { const f = (k / N) * (sampleRate / 2); pa += power(c.h, f) * power(c.l, f) * aWeight(f); }
  pa = ((pa / N) * 1) / 3;
  c.unit = 1 / Math.sqrt(pa * grainMeanSquare(c));
}
// grain AM: a new random target every 1/grain s, glided at the same rate; mean ~1, never below 1 - depth
function grain(env, c, seed, n) {
  const hold = Math.round(sampleRate / c.grain);
  if (n % hold === 0) env.tgt = rand(seed, (n / hold) | 0) ** 2 * 3;
  env.s += (env.tgt - env.s) * (c.grain / sampleRate) * 4;
  return 1 - c.depth + c.depth * env.s;
}
// E[m^2] of grain(): within one hold the glide is geometric, s_j = tgt + (s0 - tgt) r^(j+1), so each grain's sum of
// m^2 is closed form; 100k grains pin the mean to ~0.01 dB (a 4 s sample-by-sample run was 1 dB off)
function grainMeanSquare(c) {
  const H = Math.round(sampleRate / c.grain), r = 1 - (c.grain / sampleRate) * 4, a = 1 - c.depth, d = c.depth;
  const S1 = (r * (1 - r ** H)) / (1 - r), S2 = (r * r * (1 - r ** (2 * H))) / (1 - r * r), G = 100000;
  let s0 = 1, sum = 0;
  for (let g = 0; g < G; g++) {
    const t = rand(0x5eed, g) ** 2 * 3, D = s0 - t;
    const ss = H * t + D * S1, ss2 = H * t * t + 2 * t * D * S1 + D * D * S2;
    sum += H * a * a + 2 * a * d * ss + d * d * ss2;
    s0 = t + D * r ** H;
  }
  return sum / (G * H);
}
// pink noise's A-weighted share of its flat power (Kellet's filter is 1/f within 0.05 dB above 9 Hz), for the floor
let PINK_A = 0;
{
  let a = 0, z = 0;
  for (let f = 20; f < 20000; f *= 1.001) { a += aWeight(f); z += 1; } // equal log steps = 1/f density
  PINK_A = a / z;
}

class Voice { // one rustle voice: filter state, AM envelope and glided gains
  constructor(k) { this.k = k; this.z = new Float64Array(8); this.env = { s: 1, tgt: 1 }; this.gl = 0; this.gr = 0; this.kind = 0; }
}

class Mixer extends AudioWorkletProcessor {
  constructor({ processorOptions = {} }) {
    super();
    this.o = processorOptions;
    this.alive = true;
    this.pink = new Float64Array(7);
    this.floor = [new Float64Array(7), new Float64Array(7)]; // decorrelated L/R pink
    this.floorG = 0;
    this.voices = Array.from({ length: RING }, (_, k) => new Voice(k));
    this.snap = new Float32Array(HEAD + RING * STRIDE);
    this.live = this.o.snap ? { i32: new Int32Array(this.o.snap, 0, 1), f32: new Float32Array(this.o.snap) } : null;
    this.port.onmessage = ({ data }) => {
      if (data === 'retire') this.alive = false;
      else if (data.scene) this.snap = data.scene; // fallback path without cross-origin isolation
      else Object.assign(this.o, data);
    };
  }

  process(_, [out]) {
    const L = out[0], R = out[1] ?? out[0], n0 = currentFrame, seed = this.o.seed | 0;
    L.fill(0); R.fill(0);
    this.read(n0);
    if (this.snap[1] === 1) this.bed(L, R, n0, seed);
    const p = this.o.probe;
    if (p?.kind === 'sine') {
      const a = P0 * 10 ** (p.db / 20) * Math.SQRT2, w = (2 * Math.PI * p.freq) / sampleRate;
      for (let i = 0; i < L.length; i++) { const v = a * Math.sin(w * (n0 + i)); L[i] += v; R[i] += v; }
    } else if (p?.kind === 'pink') {
      // Kellet's pink filter on seeded white noise, gain calibrated so Leq (flat, 20 Hz-20 kHz) = db (2026-12-02)
      const a = P0 * 10 ** (p.db / 20) * 0.5943, b = this.pink;
      for (let i = 0; i < L.length; i++) {
        const w = rand(seed, n0 + i) * 2 - 1;
        b[0] = 0.99886 * b[0] + w * 0.0555179; b[1] = 0.99332 * b[1] + w * 0.0750759; b[2] = 0.969 * b[2] + w * 0.153852;
        b[3] = 0.8665 * b[3] + w * 0.3104856; b[4] = 0.55 * b[4] + w * 0.5329522; b[5] = -0.7616 * b[5] - w * 0.016898;
        const v = a * (b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + b[6] + w * 0.5362);
        b[6] = w * 0.115926;
        L[i] += v; R[i] += v;
      }
    }
    return this.alive;
  }

  // the scene for this quantum: the offline timeline, or the live snapshot under its seqlock (odd = mid-write;
  // a torn or busy read keeps the last good one)
  read(n0) {
    const tl = this.o.timeline;
    if (tl?.length) {
      const o = Math.min(Math.floor(n0 / STEP), tl.length / this.snap.length - 1) * this.snap.length;
      this.snap = tl.subarray(o, o + this.snap.length);
    } else if (this.live) {
      const s1 = Atomics.load(this.live.i32, 0);
      if (s1 & 1) return;
      const tmp = this.live.f32.slice();
      if (Atomics.load(this.live.i32, 0) === s1) this.snap = tmp;
    }
  }

  // the wind bed: the air floor (pink, decorrelated L/R) and the rustle ring, levels in dB(A) at the listener
  bed(L, R, n0, seed) {
    const S = this.snap, yaw = S[3], len = L.length;
    // floor: pink at flat gain 0.5943 has Leq = 0 dB re P0 per unit; its A level is PINK_A of that power
    const fg = P0 * 10 ** (S[6] / 20) * 0.5943 / Math.sqrt(PINK_A);
    for (let ch = 0; ch < 2; ch++) {
      const b = this.floor[ch], out = ch ? R : L, s = seed + 101 + ch;
      let g = this.floorG;
      for (let i = 0; i < len; i++) {
        const w = rand(s, n0 + i) * 2 - 1;
        b[0] = 0.99886 * b[0] + w * 0.0555179; b[1] = 0.99332 * b[1] + w * 0.0750759; b[2] = 0.969 * b[2] + w * 0.153852;
        b[3] = 0.8665 * b[3] + w * 0.3104856; b[4] = 0.55 * b[4] + w * 0.5329522; b[5] = -0.7616 * b[5] - w * 0.016898;
        const v = b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + b[6] + w * 0.5362;
        b[6] = w * 0.115926;
        g += (fg - g) * SMOOTH;
        out[i] += g * v;
      }
      if (ch) this.floorG = g;
    }
    for (const v of this.voices) {
      const o = HEAD + v.k * STRIDE, kind = S[o + 1] | 0, c = COVERS[kind];
      // ponytail: a voice that changes cover swaps filters with its state kept (a soft tick at most); crossfade
      // two chains if it is ever audible
      if (!c) { v.gl = v.gr = 0; continue; }
      const amp = c.unit * P0 * 10 ** (S[o + 2] / 20);
      // equal-power pan by bearing relative to where we look, scaled by sqrt 2 so the channel-mean power is the
      // voice's level at every bearing (a centered voice reads like the mono probe)
      const th = ((Math.sin(S[o] - yaw) + 1) * Math.PI) / 4, tl = amp * Math.SQRT2 * Math.cos(th), tr = amp * Math.SQRT2 * Math.sin(th);
      const h = c.h, l = c.l, z = v.z, vs = seed * 31 + 7 + v.k;
      let gl = v.gl, gr = v.gr;
      for (let i = 0; i < len; i++) {
        const n = n0 + i, w = rand(vs, n) * 2 - 1;
        const y1 = h[0] * w + h[1] * z[0] + h[2] * z[1] - h[3] * z[2] - h[4] * z[3];
        z[1] = z[0]; z[0] = w; z[3] = z[2]; z[2] = y1;
        const y2 = l[0] * y1 + l[1] * z[4] + l[2] * z[5] - l[3] * z[6] - l[4] * z[7];
        z[5] = z[4]; z[4] = y1; z[7] = z[6]; z[6] = y2;
        const m = grain(v.env, c, vs ^ 0x6a09e667, n);
        gl += (tl - gl) * SMOOTH; gr += (tr - gr) * SMOOTH;
        L[i] += gl * m * y2; R[i] += gr * m * y2;
      }
      v.gl = gl; v.gr = gr;
    }
  }
}

registerProcessor('mixer@' + VERSION, Mixer);
