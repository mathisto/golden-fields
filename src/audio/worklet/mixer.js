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

class Mixer extends AudioWorkletProcessor {
  constructor({ processorOptions = {} }) {
    super();
    this.o = processorOptions;
    this.alive = true;
    this.pink = new Float64Array(7);
    this.port.onmessage = ({ data }) => { if (data === 'retire') this.alive = false; else Object.assign(this.o, data); };
  }

  process(_, [out]) {
    const L = out[0], R = out[1] ?? out[0], n0 = currentFrame, seed = this.o.seed | 0;
    L.fill(0); R.fill(0);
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
}

registerProcessor('mixer@' + VERSION, Mixer);
