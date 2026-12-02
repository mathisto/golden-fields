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

// A-weighted power of white noise in [-1, 1] (variance 1/3) through a chain of biquads, Pa^2 per unit gain
function aPower(chain) {
  let pa = 0;
  const N = 2048;
  for (let k = 1; k < N; k++) {
    const f = (k / N) * (sampleRate / 2);
    let g = aWeight(f);
    for (const q of chain) g *= power(q, f);
    pa += g;
  }
  return pa / N / 3;
}
// gain per low-pass multiplier m in [M0, M1], on a log grid, so a voice can brighten and keep its level exact
const M0 = 0.2, M1 = 1.6, MN = 32;
const mIndex = (m) => (Math.log(Math.min(M1, Math.max(M0, m)) / M0) / Math.log(M1 / M0)) * (MN - 1);
function table(fn) { return Float64Array.from({ length: MN }, (_, i) => fn(M0 * (M1 / M0) ** (i / (MN - 1)))); }
function lerp(t, x) { const i = Math.min(MN - 2, Math.floor(x)); return t[i] + (t[i + 1] - t[i]) * (x - i); }

// Rustle colors: noise through a per-cover high-pass and a low-pass that opens with the voice's gust and closes
// with distance (scene.js). Bands set so the A-weighted peak sits near 1-2 kHz like measured vegetation noise (IOA
// tree-noise spectra), canola lowest and softest, cereal brighter, grass highest. UNVERIFIED by ear beyond Matt's
// first listen (2026-12-02: v1 "tissue paper in a violent wind" had 5-18 Hz grain AM and bands to 8 kHz).
const COVERS = [
  null,
  { hp: 150, lp: 1400 }, // canola: soft, low, broad leaves
  { hp: 250, lp: 2800 }, // cereal: heads and awns
  { hp: 150, lp: 1100 }, // pulse: low, quiet
  { hp: 350, lp: 4200 }, // grass: thin blades
  { hp: 500, lp: 3800 }, // stubble: dry
  { hp: 200, lp: 2000 }, // woods: placeholder until the aspen voice (M3)
];
for (const c of COVERS) if (c) { c.h = biquad('hp', c.hp); c.unit = table((m) => 1 / Math.sqrt(aPower([c.h, biquad('lp', c.lp * m)]))); }
// the air voice: low-passed noise at the ears, cutoff AIR_FC * m with m = 1 + U / 8 (wind at eye height)
const AIR_FC = 160, AIR_HP = biquad('hp', 25);
const AIR = table((m) => 1 / Math.sqrt(aPower([AIR_HP, biquad('lp', AIR_FC * m)])));
const STEP = 768, HEAD = 7, STRIDE = 4, VOICES = 12; // keep in step with scene.js
const LEVEL_GLIDE = 1 - Math.exp(-1 / (0.3 * sampleRate)); // levels swell, they do not flicker
const PAN_GLIDE = 1 - Math.exp(-128 / (0.04 * sampleRate)); // per quantum: turning the head is quick

class Voice { // one noise voice: two biquads of state, glided level, pan angle and low-pass multiplier
  constructor(k) { this.k = k; this.z = new Float64Array(8); this.lev = 0; this.th = Math.PI / 4; this.m = 0; this.kind = -1; this.l = null; }
}
// one sample through a biquad q with state z at offset o (direct form I)
function bq(q, z, o, x) {
  const y = q[0] * x + q[1] * z[o] + q[2] * z[o + 1] - q[3] * z[o + 2] - q[4] * z[o + 3];
  z[o + 1] = z[o]; z[o] = x; z[o + 3] = z[o + 2]; z[o + 2] = y;
  return y;
}

class Mixer extends AudioWorkletProcessor {
  constructor({ processorOptions = {} }) {
    super();
    this.o = processorOptions;
    this.alive = true;
    this.pink = new Float64Array(7);
    this.air = [new Voice(0), new Voice(1)]; // decorrelated L/R
    this.fresh = true; // the first scene sets levels outright (the live start fades in at the master instead)
    this.voices = Array.from({ length: VOICES }, (_, k) => new Voice(k));
    this.snap = new Float32Array(HEAD + VOICES * STRIDE);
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
    if (this.snap[1] === 2) this.bed(L, R, n0, seed);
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

  // the wind bed: the air voice (decorrelated L/R) and the rustle rings, levels in dB(A) at the listener
  bed(L, R, n0, seed) {
    const S = this.snap, yaw = S[3], len = L.length, fresh = this.fresh;
    this.fresh = false;
    const am = 1 + S[5] / 8, ax = mIndex(am), aAmp = P0 * 10 ** (S[6] / 20) * lerp(AIR, ax);
    for (let ch = 0; ch < 2; ch++) {
      const v = this.air[ch], out = ch ? R : L, s = seed + 101 + ch;
      if (Math.abs(am - v.m) > 0.01 * am) { v.m = am; v.l = biquad('lp', AIR_FC * am); }
      let lev = fresh ? aAmp : v.lev;
      for (let i = 0; i < len; i++) {
        const y = bq(v.l, v.z, 4, bq(AIR_HP, v.z, 0, rand(s, n0 + i) * 2 - 1));
        lev += (aAmp - lev) * LEVEL_GLIDE;
        out[i] += lev * y;
      }
      v.lev = lev;
    }
    for (const v of this.voices) {
      const o = HEAD + v.k * STRIDE, kind = S[o + 1] | 0, c = COVERS[kind];
      // ponytail: a voice that changes cover swaps filters with its state kept (a soft tick at most); crossfade two
      // chains if it is ever audible
      const m = S[o + 3], x = mIndex(m);
      const amp = c ? P0 * 10 ** (S[o + 2] / 20) * lerp(c.unit, x) : 0;
      if (!c && v.lev < 1e-9) continue;
      const cc = c ?? COVERS[v.kind] ?? COVERS[1];
      if (kind !== v.kind || Math.abs(m - v.m) > 0.01 * m) { if (c) v.kind = kind; v.m = m; v.l = biquad('lp', cc.lp * m); }
      // equal-power pan by bearing relative to where we look, scaled by sqrt 2 so the channel-mean power is the
      // voice's level at every bearing (a centered voice reads like a mono source)
      v.th += (((Math.sin(S[o] - yaw) + 1) * Math.PI) / 4 - v.th) * PAN_GLIDE;
      if (fresh) v.th = ((Math.sin(S[o] - yaw) + 1) * Math.PI) / 4;
      const cl = Math.SQRT2 * Math.cos(v.th), cr = Math.SQRT2 * Math.sin(v.th), vs = seed * 31 + 7 + v.k, z = v.z, h = cc.h, l = v.l;
      let lev = fresh ? amp : v.lev;
      for (let i = 0; i < len; i++) {
        const y = bq(l, z, 4, bq(h, z, 0, rand(vs, n0 + i) * 2 - 1));
        lev += (amp - lev) * LEVEL_GLIDE;
        L[i] += lev * cl * y; R[i] += lev * cr * y;
      }
      v.lev = lev;
    }
  }
}

registerProcessor('mixer@' + VERSION, Mixer);
