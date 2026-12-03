// The mixer: every sound in fields is synthesized here, in one AudioWorklet for the whole world
// (docs/research/sound/SYNTHESIS.md). Samples are sound pressure in pascals at the listener (1 Pa = 94 dB SPL); the
// live path scales to the output, offline shots keep pascals. Generators are pure functions of (seed, sample index),
// so an offline render is bit-identical every time. Keep this file free of imports (worklet scope, S-A3 pending).
//
// The processor name carries a version (?n=N in the module URL): re-registering a name throws inside the worklet
// while addModule still resolves, so every hot swap needs a new name (L3 §9).
const VERSION = /[?&]n=(\d+)/.exec(import.meta.url)?.[1] ?? '0'; // no URL class in worklet scope
const P0 = 20e-6; // reference pressure, Pa
const SR = sampleRate; // a global getter in worklet scope: read once, never per sample (it cost 12 us per voice)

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
const EH = HEAD + VOICES * STRIDE, EHN = 16, REC = 16, MAX_REC = 512, POOL = 256; // point emitters (M2)
const LEVEL_GLIDE = 1 - Math.exp(-1 / (0.3 * sampleRate)); // levels swell, they do not flicker
const PAN_GLIDE = 1 - Math.exp(-128 / (0.04 * sampleRate)); // per quantum: turning the head is quick
// the HDR window: its top (fast RMS, dBFS), how fast it slides back down (dB/s), the RMS follower's attack and decay
const HDR_TOP = -12, HDR_REL = 6, HDR_ATT = 1 - Math.exp(-1 / (0.005 * sampleRate)), HDR_DEC = 1 - Math.exp(-1 / (0.1 * sampleRate));

// ISO 9613-1 pure-tone air absorption, dB per meter. VERIFIED 2026-12-02: coefficients per sengpielaudio.com/
// AirdampingFormula.htm; matches ISO 9613-2:1996 Table 2 within its rounding (max 0.43 dB/km over six T/RH rows)
function alphaDbPerM(f, tc, rh) {
  const T = tc + 273.15, T0 = 293.15, T01 = 273.16;
  const h = rh * 10 ** (-6.8346 * (T01 / T) ** 1.261 + 4.6151);
  const frO = 24 + 4.04e4 * h * (0.02 + h) / (0.391 + h);
  const frN = (T / T0) ** -0.5 * (9 + 280 * h * Math.exp(-4.17 * ((T / T0) ** (-1 / 3) - 1)));
  return 8.686 * f * f * (1.84e-11 * (T / T0) ** 0.5 + (T / T0) ** -2.5 *
    (0.01275 * Math.exp(-2239.1 / T) / (frO + f * f / frO) + 0.1068 * Math.exp(-3352 / T) / (frN + f * f / frN)));
}
// ISO 9613-2 alternative ground term for porous ground (farmland, G = 1), dB, hm = mean path height
const agr = (hm, d) => Math.max(0, 4.8 - ((2 * hm) / d) * (17 + 300 / d));
const FADE = 128 / (0.03 * sampleRate); // pool entry and exit fades, 30 ms

// Aeolian voice (kind 3): white noise through constant-peak band-passes at f, 3f and 5f with the lift harmonics'
// power 1 : 0.6 : 0.1 (Selfridge), each band's gain from its noise-equivalent bandwidth (pi / 2 x f / Q), so the
// sum has unit mean square and the record's dB is its level.
function bandpass(f, Q) {
  const w = (2 * Math.PI * f) / SR, al = Math.sin(w) / (2 * Q), a0 = 1 + al;
  return [al / a0, 0, -al / a0, (-2 * Math.cos(w)) / a0, (1 - al) / a0];
}
const LIFT = [[1, 1], [3, 0.6], [5, 0.1]], LIFT_SUM = 1.7;
// Aspen voice (kind 4): leaf taps as Poisson events (a random-amplitude kick to a 1.5 ms decaying envelope on white
// noise), through 1.5-6 kHz (research said 2-8; darker after Matt's first listen), fluttering at the leaf rate; normalized by the shot-noise mean square, the band's share of
// white noise and the flutter's mean square (1.06), so again the record's dB is its level.
const TAP_DECAY = Math.exp(-1 / (0.0015 * SR)), TAP_HP = biquad('hp', 1500), TAP_LP = biquad('lp', 6000);
let TAP_BAND = 0;
for (let k = 1; k < 2048; k++) { const f = (k / 2048) * (SR / 2); TAP_BAND += power(TAP_HP, f) * power(TAP_LP, f); }
TAP_BAND /= 2048;

// Vehicle voice (kind 5, sound M4): CNOSSOS-EU road traffic sources (Directive (EU) 2015/996, Appendix F Table F-1,
// research sound/04 §7, VERIFIED table): per octave 63 Hz-8 kHz, rolling L_WR = A_R + B_R lg(v / 70) and propulsion
// L_WP = A_P + B_P (v - 70) / 70, summed. Each octave is a band of the shared octave noise (NT below) at its exact
// power, losing its own center frequency's air absorption, so a far truck keeps its low roar and loses its tire hiss.
// Heavy vehicles add a diesel firing tone (six cylinders, four-stroke: rpm / 20 Hz, cruising ~1,400 rpm at 105 km/h,
// UNVERIFIED) and two harmonics, carved
// out of the low band. Gravel (class + 10) adds 4 dB above 1 kHz (UNVERIFIED by ear). Lp at 1 m = Lw - 8 (a point
// source over reflecting pavement; research sound/04 §7).
const CN = {
  1: { AR: [79.7, 85.7, 84.5, 90.2, 97.3, 93.9, 84.1, 74.3], BR: [30, 41.5, 38.9, 25.7, 32.5, 37.2, 39, 40],
    AP: [94.5, 89.2, 88, 85.9, 84.2, 86.9, 83.3, 76.1], BP: [-1.3, 7.2, 7.7, 8, 8, 8, 8, 8] },
  3: { AR: [87, 91.7, 94.1, 100.7, 100.8, 94.3, 87.1, 82.5], BR: [30, 33.5, 31.3, 25.4, 31.8, 37.1, 38.6, 40.6],
    AP: [104.4, 100.6, 101.7, 101, 100.1, 95.9, 91.3, 85.3], BP: [0, 3, 4.6, 5, 5, 5, 5, 5] },
};
// Octave noise (2026-12-02): one looped table per octave 63 Hz-8 kHz, white noise through two cascaded band-passes
// (Q 2), run twice around the loop so it wraps seamlessly, unit RMS. Within 1.6 dB of the CNOSSOS and freight octave
// shapes (four single band-passes leaked up to +12 dB at 8 kHz); a voice reads each table at its own seeded offset,
// cheaper per sample than filtering. 2^18 samples (5.5 s) per table, 8 MB in all, built once.
const OCT_F = [63, 125, 250, 500, 1000, 2000, 4000, 8000], NT_N = 1 << 18, NT_M = NT_N - 1;
const NT = OCT_F.map((f, b) => {
  const q = bandpass(f, 2), z = new Float64Array(8), t = new Float32Array(NT_N);
  let m = 0;
  for (let i = 0; i < 2 * NT_N; i++) {
    const y = bq(q, z, 4, bq(q, z, 0, rand(0x51ed + b, i & NT_M) * 2 - 1));
    if (i >= NT_N) { t[i - NT_N] = y; m += y * y; }
  }
  const k = 1 / Math.sqrt(m / NT_N);
  for (let i = 0; i < NT_N; i++) t[i] *= k;
  return t;
});
function vehicleBands(cls, kmh) { // Pa^2 at 1 m per band (flat), and the tone's power
  if (cls >= 20) { // freight cars (sound/05 R4): the A-weighted octave shape, 98 dB(A) at 1 m in all (rec db trims it)
    const tot = 10 * Math.log10(RAIL_A.reduce((t, a) => t + 10 ** (a / 10), 0)), oct = RAIL_A.map((a, i) => 10 ** ((98 + a - tot - OCT_AW[i]) / 10));
    return { pw: oct.map((o) => o * P0 * P0), tone: 0, f: 0 };
  }
  const c = CN[cls % 10 === 3 ? 3 : 1], v = Math.max(kmh, 20), oct = [];
  for (let i = 0; i < 8; i++) oct.push(10 ** ((c.AR[i] + c.BR[i] * Math.log10(v / 70) - 8) / 10) + 10 ** ((c.AP[i] + c.BP[i] * (v - 70) / 70 - 8) / 10));
  if (cls >= 10) for (let i = 4; i < 8; i++) oct[i] *= 2.5;
  const pw = oct.map((o) => o * P0 * P0);
  let tone = 0;
  if (cls % 10 === 3) for (let i = 0; i < 3; i++) { tone += pw[i] * 0.5; pw[i] *= 0.5; } // half of 63-250 Hz
  return { pw, tone, f: cls % 10 === 3 ? (1400 * Math.min(1.2, v / 105)) / 20 : 0 };
}
const TONE_H = [[1, 0.55], [2, 0.3], [3, 0.15]]; // firing harmonics' power shares
// octave A-weights 63 Hz-8 kHz, and freight wayside noise per octave in dB(A) relative to its total (05 R4, UNVERIFIED)
const OCT_AW = [-26.2, -16.1, -8.6, -3.2, 0, 1.2, 1, -1.1], RAIL_A = [-22, -14, -8, -2, 0, -2, -7, -15];
// A-weighting as an amplitude gain (IEC 61672)
const aw = (f) => { const f2 = f * f; return 1.2589 * 12194 ** 2 * f2 * f2 / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2)); };
// unit-RMS factor for uniform noise through a biquad
const unitGain = (q) => { let m = 0; for (let k = 1; k < 2048; k++) m += power(q, (k / 2048) * (SR / 2)); return 1 / Math.sqrt(m / 2048 / 3); };

// Train horn (kind 8, sound M7; research sound/05 R1-R2): Nathan K5LA (311/370/415/494/622 Hz) or K3H (311/370/470),
// each chime a reed horn (harmonics 1-12 at k^-0.5) under a broad 1.2 kHz formant, so the A-weighted peak sits at
// 0.8-2.5 kHz as Volpe measured; 0-3 cents of drift per chime, the 311 Hz chime 4 dB down. The record's on/off is
// the 402 m window before a crossing: long, long, short, long, the last long ending as the nose reaches it, each
// blast with a 3% pitch scoop over its 80 ms attack. Normalized so the record's dB is dB(A) at 1 m; each harmonic
// loses its own air absorption.
const HORNS = [[311.1, 370.0, 415.3, 493.9, 622.3], [311.1, 370.0, 470.0]], HORN_K = 12;
const res = (f, fc, Q) => 1 / Math.sqrt(1 + Q * Q * (f / fc - fc / f) ** 2);
function hornChimes(id, a) {
  const ch = HORNS[id] ?? HORNS[0], out = ch.map((f0, i) => {
    const f = f0 * 2 ** ((6 * ((a * (i + 1) * 7.13) % 1) - 3) / 1200);
    return { f, h: Array.from({ length: HORN_K }, (_, k) => (f0 < 320 ? 0.63 : 1) * (k + 1) ** -0.5 * res((k + 1) * f, 1200, 1)) };
  });
  let P = 0;
  for (const c of out) c.h.forEach((h, k) => { P += (h * aw((k + 1) * c.f)) ** 2 / 2; });
  for (const c of out) c.h = c.h.map((h) => h / Math.sqrt(P));
  return out;
}
// Wingbeat buzz (kind 10, sound M6; research sound/06 B15, B18): a band-limited sawtooth at the wingbeat (rec freq)
// whose pitch wanders as f (1 + w sin(2 pi fr t + ph)), the phase in closed form so Doppler stays exact. rec a picks
// the insect: 0 honey bee (230 Hz, +-20 Hz at 1.2 Hz, harmonics to ~1 kHz), 1 mosquito (380 Hz, +-1.5% at 3 Hz,
// harmonics -6 / -12 / -18 dB). Unit RMS.
const BUZZ = [{ w: 0.087, fr: 1.2, h: [1, 0.5, 0.33, 0.25] }, { w: 0.015, fr: 3, h: [1, 0.5, 0.25, 0.125] }];
for (const b of BUZZ) { const n = Math.sqrt(b.h.reduce((t, h) => t + h * h / 2, 0)); b.h = b.h.map((h) => h / n); }
// Locomotive engine (kind 9, sound/05 R3): the firing frequency (rec freq) and harmonics 1-14 at k^-0.8, half-order
// and sixth-order lines 14 dB down, and the radiator fan as noise through 250 Hz (Q 0.7) 6 dB under the stack.
// Normalized so the record's dB is dB(A) at 1 m.
// rec a = 1: a farm diesel (05 M1, the same stack); 2: an ag plane's propeller (05 M3): the blade-pass frequency with
// harmonics rich to the 6th, the shaft line (f / 3, three blades) 14 dB down, the turbine's roar as the fan band.
const LOCO_H = Array.from({ length: 14 }, (_, k) => (k + 1) ** -0.8), LOCO_FQ = bandpass(250, 0.7), LOCO_FU = unitGain(LOCO_FQ);
const PROP_H = [1, 0.9, 0.7, 0.5, 0.4, 0.3, 0.22, 0.16, 0.12, 0.09, 0.07, 0.05, 0.04, 0.03, 0.02, 0.015];
// a = 3: a sprayer, plus its hydraulic pump whine (05 M1: a narrow line near 1.8 kHz, 22 dB(A) under the stack; locked
// to the engine at 18x firing, ~1.7 kHz); a = 4: a tractor running a round baler, plus the PTO's chain mesh (540 rpm,
// 30 teeth: 270 Hz = 2.7x firing) 18 dB(A) under and the chamber's belts and rollers as a 40-90 Hz rumble 12 dB(A)
// under (05 M2; both levels UNVERIFIED design values); a = 5: a windrower with a rotary disc header (MacDon R-series:
// discs at ~2,400 rpm, two knives each, so the knife pass at 80 Hz = 0.8x firing, 10 dB(A) under the stack (a hum: A
// weighting is -22 dB there, so it already stands ~10 dB over the firing line unweighted), a 0.812x partner beating at
// ~1 Hz for discs not in phase, harmonics 1.6x and 2.4x) and the whir and crop rush through the conditioner rolls (a
// 700 Hz band, 1 dB(A) under, most of the header's energy): the header about equals the engine, as a disc mower adds
// ~5 dB to its tractor (Claas Disco 94 vs 89 dB(A)); a = 6: the header lifted at a headland, the rush 8 dB lower. Header
// spectrum split UNVERIFIED (no measured spectrum found). The voice stays normalized: the record's dB is the whole machine.
const RUMBLE_Q = bandpass(60, 1), RUMBLE_U = unitGain(RUMBLE_Q), RUSH_Q = bandpass(700, 0.5), RUSH_U = unitGain(RUSH_Q);
const DISC = [[0.8, -1], [0.812, -1.3], [1.6, -1.2], [2.4, -1.4]], XL = { 3: [[18, -2.2]], 4: [[2.7, -1.8]], 5: DISC, 6: DISC };
function locoGains(f, shape = 0) {
  const H = shape === 2 ? PROP_H : LOCO_H, d2 = shape === 2 ? 3 : 2, l6 = shape === 2 ? 0 : 0.2;
  const pu = H.reduce((t, h) => t + h * h / 2, 0) + (0.04 + l6 * l6) / 2, fan = Math.sqrt(pu / 4);
  const PA = H.reduce((t, h, k) => t + (h * aw((k + 1) * f)) ** 2 / 2, 0) + ((0.2 * aw(f / d2)) ** 2 + (l6 * aw(f / 6)) ** 2) / 2 + (fan * aw(250)) ** 2;
  // extra lines [multiple of f, amplitude] and the rumble band, each set to its A-weighted share of the stack
  const xl = (XL[shape] ?? []).map(([m, e]) => [m, Math.sqrt(2 * PA * 10 ** e) / aw(m * f)]);
  const rum = shape === 4 ? Math.sqrt(PA * 10 ** -1.2) / aw(60) : 0, rush = shape >= 5 ? Math.sqrt(PA * 10 ** (shape === 5 ? -0.1 : -0.9)) / aw(700) : 0;
  const P = 1 / Math.sqrt(PA + xl.reduce((t, [m, a]) => t + (a * aw(m * f)) ** 2 / 2, 0) + (rum * aw(60)) ** 2 + (rush * aw(700)) ** 2);
  return { h: H.map((h) => h * P), l2: 0.2 * P, d2, l6: l6 * P, fan: fan * P, xl: xl.map(([m, a]) => [m, a * P]), rum: rum * P, rush: rush * P };
}

// Turbine voice (kind 6, sound M8): broadband trailing-edge noise, 250 Hz-2 kHz peaking near 600 Hz (L4 §6), exact
// power through a two-octave band-pass, times the blade-pass swish 1 + m sin(phase) at emission time (phase = rec a
// + rec freq x (t_e - t_snap)), normalized so the modulation keeps the mean level. Absorbed at 600 Hz.
const TB_F = 600, TB_Q = bandpass(TB_F, 0.6);
const TB_U = (() => { let m = 0; for (let k = 1; k < 2048; k++) m += power(TB_Q, (k / 2048) * (SR / 2)); return 1 / Math.sqrt(m / 2048 / 3); })();

// Bird voice (kind 7, sound M5; research sound/06 Parts A-B): a call is a list of notes, each a pure function of
// emission time. A species schedules calls in slots of S / count seconds (count = rec a: a flock's head count, a
// hawk's rate multiplier): slot k holds one call at a hashed offset, sung when a hashed draw falls under the
// activity (rec b), so the voice can be evaluated at retarded time and a call is the same whenever it is heard.
// Tone notes (K1) sum harmonics of a piecewise-linear F0 contour whose phase is integrated in closed form, so Doppler
// is exact; noise notes (K3) gate seeded noise through the species' band. Each note is normalized to RMS g, so the
// record's dB is the loudest note at 1 m; one air absorption per species, at its main band (fa).
const TAU = 2 * Math.PI;
function tone(t0, knots, h, g = 1, { att = 0.008, rel = 0.02, vib = 0, vr = 0 } = {}) {
  const cum = [0];
  for (let i = 1; i < knots.length; i++) { const [u0, f0] = knots[i - 1], [u1, f1] = knots[i]; cum.push(cum[i - 1] + TAU * (u1 - u0) * (f0 + f1) / 2); }
  return { t0, d: knots[knots.length - 1][0], k: knots, cum, h, g: g / Math.sqrt(h.reduce((s, a) => s + a * a, 0) / 2), att, rel, vib, vr };
}
// pr, pr1: a pulse gate 0.5 - 0.5 cos at a rate gliding pr -> pr1 per s (trills, buzzes), RMS kept
const noise = (t0, d, g, att = 0.001, rel = 0.004, pr = 0, pr1 = pr) => ({ t0, d, g: pr ? g * 1.633 : g, att, rel, nz: true, pr, pa: (pr1 - pr) / d });
const QUACK_H = Array.from({ length: 20 }, (_, j) => res(230 * (j + 1), 1600, 2.5) + 0.25 * res(230 * (j + 1), 3200, 2.5));
// a red-winged "check" (B2): a 5 ms click (2-7 kHz), then a 4.3 -> 3.2 kHz drop in 70 ms and a short tail, +-3 dB
const check = (r, t = 0, k = 1) => {
  const p = 1 + 0.08 * (r(1) - 0.5), g = k * 10 ** ((r(2) - 0.5) * 0.3);
  return [noise(t, 0.006, 0.5 * g), tone(t + 0.004, [[0, 4300 * p], [0.07, 3200 * p], [0.16, 3150 * p]], [1, 0.25], g, { att: 0.004, rel: 0.07 })];
};
// a meadowlark gurgle cluster (B1): three simultaneous sweeps at fixed ratios, gains 1, 0.6, 0.3
const LARK_W = [1, 0.2, 0.08], cluster = (t, d, f0, f1, g, q = [0.8, 0.68]) =>
  [tone(t, [[0, f0], [d, f1]], [1], g), tone(t, [[0, f0 * q[0]], [d, f1 * q[0]]], [1], 0.6 * g), tone(t, [[0, f0 * q[1]], [d, f1 * q[1]]], [1], 0.3 * g)];
// voiced calls (K4): harmonic weights of a glottal source (k^-tilt) through parallel formants (bandwidth bw(i, F)),
// fixed at the call's mean F0. ponytail: the formants ride with F0 instead of standing still; per-sample formant
// filters if a cow's rise sounds wrong
const formantH = (f0, F, n, tilt, bw) => Array.from({ length: n }, (_, j) => (j + 1) ** -tilt * F.reduce((t, Fi, i) => t + res((j + 1) * f0, Fi, Fi / bw(i, Fi)), 0));
const COW_H = formantH(153, [228, 645, 1073, 1478, 1889, 2319, 2743, 3181], 22, 1.2, (i) => (i < 3 ? 100 : 200));
const CALF_H = formantH(143, [392, 1162, 1939, 2722, 3499, 4280, 5050, 5813], 24, 1.2, (i) => (i < 3 ? 100 : 200));
const COOT_H = formantH(550, [600, 1400, 2900], 7, 0.5, (i, Fi) => Fi / 4);
const quack = (t, p, g) => tone(t, [[0, 230 * p], [0.22, 212 * p]], QUACK_H, g, { att: 0.01, rel: 0.04 });
// coyote voices (07 C1-C2): a howl's F0 jumps 400 -> 950 Hz in 0.22 s, creeps to its 1090 Hz peak, slides to 970 and
// drops to 590 in the last 0.08 s (scaled per animal); h2 -12, h3 -22, h4 -30 dB. A yip arcs 600 -> 1300 -> 700 Hz
// with a quarter of its power as noise (h2 to 2.8 kHz); a tail howl falls 700 -> 450 Hz
const HOWL_H = [1, 0.25, 0.08, 0.03], YIP_H = [1, 0.35, 0.1], HOWL_O = { att: 0.04, rel: 0.08, vib: 0.008, vr: 5 };
const howl = (t, s, D, g) => tone(t, [[0, 400 * s], [0.22, 950 * s], [0.22 + 0.3 * (D - 0.3), 1090 * s], [D - 0.08, 970 * s], [D, 590 * s]], HOWL_H, g, HOWL_O);
const tail = (t, s, D, g) => tone(t, [[0, 500 * s], [0.15, 700 * s], [D - 0.1, 560 * s], [D, 450 * s]], HOWL_H, 0.8 * g, HOWL_O);
const yip = (t, s, d, g) => [tone(t, [[0, 600 * s], [0.45 * d, 1300 * s], [d, 700 * s]], YIP_H, g, { att: 0.01, rel: 0.03 }), noise(t, d, 0.58 * g, 0.01, 0.03)];
const BIRDS = [
  { // 0 Swainson's hawk scream (B4, MEASURED XC364809): 1.5-1.8 s, partial 2 strongest, a 3.7 Hz waver; one per
    // ~2.5 min (UNVERIFIED), twice as often over the mowing
    S: 150, fa: 2900, dur: 1.8, call(r) {
      const p = 1 + 0.1 * (r(1) - 0.5), d = 1.5 + 0.3 * r(2);
      return [tone(0, [[0, 1200 * p], [0.12, 1700 * p], [0.22, 1500 * p], [d - 0.12, 1350 * p], [d, 900 * p]], [0.6, 1, 0.5, 0.4, 0.2], 1, { rel: 0.05, vib: 0.02, vr: 3.7 })];
    } },
  { // 1 barn swallow (B5): a flight chip (3.0 -> 5.3 kHz, 80 ms, -4 dB) every ~2 s, now and then a twitter of
    // upsweeps every 83 ms for 0.6-1.2 s
    S: 2.25, fa: 4000, dur: 1.3, call(r) {
      if (r(1) < 0.06) {
        const out = [], T = 0.6 + 0.6 * r(2);
        for (let t = 0, i = 0; t < T; i++) {
          const c = r(10 + i);
          out.push(c < 0.33 ? tone(t, [[0, 2000], [0.07, 3700]], [1, 0.15]) : c < 0.66 ? tone(t, [[0, 3000], [0.06, 5300]], [1, 0.4]) : tone(t, [[0, 2400], [0.04, 3200]], [1, 0.15], 0.8));
          t += 0.083 + 0.05 * (r(40 + i) - 0.5);
        }
        return out;
      }
      return [tone(0, [[0, 3000], [0.08, 5300]], [1, 0.4], 0.63)];
    } },
  { // 2 red-winged blackbird flock (B2): each bird's "check" every ~2.2 s, a hiss of checks from the flock: a 5 ms
    // click (2-7 kHz), then a 4.3 -> 3.2 kHz drop in 70 ms and a short tail; +-3 dB per call
    S: 2.2, fa: 3500, dur: 0.17, band: [4000, 0.8], call: (r) => check(r) },
  { // 3 Franklin's gull flock (B6): each gull every ~10 s, a long call (0.9 s, F0 1.0 -> 1.15 -> 0.9 kHz, partial 2
    // strongest) or a pair of "ha" notes
    S: 10, fa: 2100, dur: 0.9, call(r) {
      const p = 1 + 0.1 * (r(1) - 0.5), H = [0.5, 1, 0.8, 0.4, 0.3, 0.2, 0.15];
      if (r(2) < 0.35) return [tone(0, [[0, 1000 * p], [0.3, 1150 * p], [0.9, 900 * p]], H, 1, { att: 0.02, rel: 0.06, vib: 0.02, vr: 6 })];
      return [tone(0, [[0, 1250 * p], [0.2, 1300 * p]], H, 0.8, { att: 0.015, rel: 0.04 }), tone(0.35, [[0, 1230 * p], [0.18, 1280 * p]], H, 0.7, { att: 0.015, rel: 0.04 })];
    } },
  { // 4 mallard hen in a flying group (B14): 2-4 quacks 0.3 s apart, each 1.5 dB softer; a voiced note at F0 230 Hz
    // sagging 8%, its harmonics shaped by a formant at 1.6 kHz (and 3.2 kHz, -12 dB)
    S: 6, fa: 1600, dur: 1.2, call(r) {
      const n = 2 + Math.floor(3 * r(1)), p = 1 + 0.08 * (r(2) - 0.5), out = [];
      for (let i = 0; i < n; i++) out.push(quack(0.3 * i, p, 10 ** (-1.5 * i / 20)));
      return out;
    } },
  // unseen singers (M5 part 2): perched, one per territory. rt(i) is the singer's current song type (types: its
  // repertoire size range, a type held for 4 songs), bout: slots per bout, a quarter of bouts silent
  { // 5 western meadowlark (B1): a song every 8-11 s, 1.0-1.6 s: 2-4 whistles, 3-5 gurgle sweeps, a low end note;
    // one type is the measured XC254455 song, the rest composed per singer
    S: 9.5, fa: 3500, dur: 1.7, types: [4, 9], bout: 30, call(r, rt) {
      const p = 1 + 0.02 * (r(1) - 0.5), P = (f) => f * p * (0.92 + 0.16 * rt(9));
      if (rt(0) < 0.2) return [
        tone(0, [[0, P(3600)], [0.04, P(3600)]], LARK_W, 0.7), tone(0.02, [[0, P(4300)], [0.08, P(4100)]], LARK_W, 0.7),
        tone(0.19, [[0, P(3850)], [0.18, P(3600)]], LARK_W, 1), tone(0.45, [[0, P(3900)], [0.12, P(5000)]], LARK_W, 1),
        ...cluster(0.62, 0.1, P(4400), P(3000), 0.6), ...cluster(0.82, 0.15, P(5500), P(2200), 0.8),
        ...cluster(1.0, 0.17, P(2500), P(2500), 0.6, [1.6, 1.28]), tone(1.19, [[0, P(2000)], [0.08, P(1800)]], LARK_W, 0.6)];
      const out = [], nw = 2 + Math.floor(3 * rt(1)), ng = 3 + Math.floor(3 * rt(2));
      let t = 0;
      for (let i = 0; i < nw; i++) {
        const d = 0.05 + 0.13 * rt(10 + i), f0 = 3000 + 1800 * rt(20 + i), f1 = f0 * (0.85 + 0.35 * rt(30 + i));
        out.push(tone(t, [[0, P(f0)], [d, P(f1)]], LARK_W, i === nw - 1 ? 1 : 0.7 + 0.3 * rt(40 + i)));
        t += d + 0.03 + 0.07 * rt(50 + i);
      }
      for (let j = 0; j < ng && t < 1.3; j++) {
        const d = 0.07 + 0.09 * rt(60 + j), f0 = 2600 + 2900 * rt(70 + j), f1 = 2000 + 2000 * rt(80 + j);
        out.push(...cluster(t, d, P(f0), P(f1), 0.5 + 0.3 * rt(90 + j)));
        t += d + 0.02 + 0.05 * rt(100 + j);
      }
      return [...out, tone(t, [[0, P(2000)], [0.08, P(1800)]], LARK_W, 0.6)];
    } },
  { // 6 red-winged blackbird male at a slough (B2): "konk-la-ree" (n1 2.3 kHz, n2 2.0 kHz, then a 0.64 s trill of
    // band noise pulsed 13 -> 16 per s) every ~6 s, or in July as often a "check" 5 dB down
    S: 6, fa: 3000, dur: 0.95, band: [3300, 1.2], types: [2, 8], bout: 40, call(r, rt) {
      if (r(3) < 0.45) return check(r, 0, 0.56);
      const p = (0.93 + 0.14 * rt(1)) * (1 + 0.02 * (r(1) - 0.5)), tr = 13 + 2 * rt(2);
      return [tone(0, [[0, 2300 * p], [0.04, 2300 * p]], [1, 0.32], 0.7), tone(0.15, [[0, 2000 * p], [0.11, 2000 * p]], [1, 0.32], 0.8),
        noise(0.29, 0.64, 1, 0.005, 0.07, tr, tr + 3)];
    } },
  { // 7 yellow-headed blackbird (B3): 2-6 grating notes of 0.25-0.45 s, 0.15-0.25 s apart, band noise pulsed 21 per s;
    // or a 0.9-1.1 s buzz striated 30 per s
    S: 10, fa: 3000, dur: 4.2, band: [3000, 1.5], call(r) {
      if (r(1) < 0.3) return [noise(0, 0.9 + 0.2 * r(2), 1, 0.03, 0.15, 30)];
      const out = [], n = 2 + Math.floor(5 * r(2));
      for (let i = 0, t = 0; i < n; i++) { const d = 0.25 + 0.2 * r(10 + i); out.push(noise(t, d, 0.8 + 0.2 * r(20 + i), 0.01, 0.05, 21)); t += d + 0.15 + 0.1 * r(30 + i); }
      return out;
    } },
  { // 8 killdeer (B7): a series of 3-10 notes every 20-90 s, "kill-dee" pairs (3.6 kHz 0.12 s, then 4.7 -> 4.4 kHz
    // 0.25 s) and lone "dee"s, 0.15-0.6 s apart; h2 at -6 dB
    S: 55, fa: 4400, dur: 9, call(r) {
      const out = [], n = 3 + Math.floor(8 * r(1)), p = 1 + 0.06 * (r(2) - 0.5);
      for (let i = 0, t = 0; i < n; i++) {
        if (r(10 + i) < 0.5) { out.push(tone(t, [[0, 3600 * p], [0.12, 3650 * p]], [1, 0.5], 0.7)); t += 0.17; }
        const d = 0.18 + 0.12 * r(20 + i);
        out.push(tone(t, [[0, 4700 * p], [d, 4400 * p]], [1, 0.5], 1, { att: 0.01, rel: 0.04 }));
        t += d + 0.15 + 0.45 * r(30 + i);
      }
      return out;
    } },
  // insects (M6) in the same scheduler. 9 field cricket (B16): a chirp of 4 pulses at 45 ms on a 4.7 kHz carrier,
  // regular at (T - 5) / 8 per s (Dolbear; rec a carries the rate with S = 1), each singer its own carrier +-2%
  { S: 1, fa: 4700, dur: 0.2, reg: true, types: [1, 1], call(r, rt) {
      const f = 4700 * (0.98 + 0.04 * rt(1)), out = [];
      for (let i = 0; i < 4; i++) out.push(tone(0.045 * i, [[0, f], [0.025, f]], [1, 0.05], 10 ** ((r(10 + i) - 0.5) * 0.1), { att: 0.006, rel: 0.012 }));
      return out;
    } },
  { // 10 grasshopper stridulation (B17): 2-6 s phrases of 7-11 kHz band noise striated 45 per s
    S: 8, fa: 8700, dur: 6, band: [8700, 2], call: (r) => [noise(0, 2 + 4 * r(1), 1, 0.05, 0.1, 45)] },
  // M9 on the ground and the water (06 B13, B14, B19)
  { // 11 a cattle herd: a cow's loud call (HFC, 1.2 s, F0 94 -> 199 at 74% -> 145 Hz, Padilla de la Torre 2015)
    // in a sequence of 3-7 (mean 5) with 2.7 s of silence between, as measured on free-ranging beef herds (same
    // paper), once per ~4 min (the rate UNVERIFIED: no pasture rate is published); 60% of the time her calf answers
    // between her calls, 2-4 calls of its own (1.4 s, 130 -> 153 at 65% -> 130 Hz, -10 dB) 2.8 s apart
    S: 240, fa: 400, dur: 30, call(r) {
      const p = 1 + 0.1 * (r(1) - 0.5), n = 3 + Math.floor(5 * r(5)), out = [];
      for (let i = 0; i < n; i++) {
        const t = i * (1.2 + 2.7 * (0.85 + 0.3 * r(20 + i))), g = 1 - 0.15 * r(40 + i);
        out.push(tone(t, [[0, 94 * p], [0.3, 125 * p], [0.6, 165 * p], [0.89, 199 * p], [1.05, 170 * p], [1.2, 145 * p]], COW_H, g, { att: 0.08, rel: 0.15, vib: 0.03, vr: 2.1 }));
      }
      if (r(2) < 0.6) {
        const q = 1 + 0.1 * (r(3) - 0.5), m = 2 + Math.floor(3 * r(6)), t0 = 1.2 + 0.6 * r(4);
        for (let i = 0; i < m; i++) out.push(tone(t0 + i * (1.4 + 2.8 * (0.85 + 0.3 * r(60 + i))), [[0, 130 * q], [0.91, 153 * q], [1.4, 130 * q]], CALF_H, 0.32, { att: 0.08, rel: 0.15, vib: 0.03, vr: 1.2 }));
      }
      return out;
    } },
  { // 12 American coot (B13): a train of 4-10 grunts (0.15 s, 0.33 s apart) rising 430 -> 730 Hz across it and
    // building over ~2 s, ended by a louder 0.8 s note; each coot every ~35 s (count = coots)
    S: 35, fa: 1000, dur: 4.4, call(r) {
      const n = 4 + Math.floor(7 * r(1)), out = [];
      let t = 0;
      for (let i = 0; i < n; i++) {
        const f = 430 + 300 * i / (n - 1);
        out.push(tone(t, [[0, f], [0.15, f * 1.15]], COOT_H, 0.4 + 0.6 * Math.min(1, t / 2), { att: 0.01, rel: 0.04 }));
        t += 0.3 + 0.06 * r(10 + i);
      }
      if (r(2) < 0.5) out.push(tone(t, [[0, 730], [0.8, 650]], COOT_H, 1.2, { att: 0.02, rel: 0.1 }));
      return out;
    } },
  { // 13 mallard hen on the water (B14): a decrescendo series of 4-8 quacks 0.3 s apart, each 1.5 dB softer; each hen
    // every ~40 s (count = ducks)
    S: 40, fa: 1600, dur: 2.6, call(r) {
      const n = 4 + Math.floor(5 * r(1)), p = 1 + 0.08 * (r(2) - 0.5), out = [];
      for (let i = 0; i < n; i++) out.push(quack((0.27 + 0.06 * r(10 + i)) * i, p, 10 ** (-1.5 * i / 20)));
      return out;
    } },
  { // 14 ducklings (B14): each peeps every ~1.2 s (count = brood), a flat 3.75 kHz or a falling 3.0 -> 2.0 kHz whistle
    S: 1.2, fa: 3500, dur: 0.2, call: (r) => [r(1) < 0.5 ? tone(0, [[0, 3750], [0.17, 3750]], [1, 0.1], 1, { att: 0.01, rel: 0.03 }) : tone(0, [[0, 3000], [0.2, 2000]], [1, 0.1], 1, { att: 0.01, rel: 0.03 })] },
  { // 15 a round baler's bale cycle (research sound/05 M2, all UNVERIFIED), scripted from the record's on time = the
    // bale drop - 14 s: the bale-full alarm (three 2.8 kHz beeps), the net wrap (a 2-8 kHz hiss with a tick every
    // 0.4 s), at the drop the tailgate's hydraulic whine (400 Hz, 2.5 s), the bale's thump 1.5 s later, the tailgate's
    // clunk at 3.5 s. Gains against the whine (83 dB(A) at 7.5 m)
    script: true, fa: 2000, dur: 18, band: [4000, 0.7], call(r) {
      const out = [];
      for (let i = 0; i < 3; i++) out.push(tone(0.36 * i, [[0, 2800], [0.18, 2800]], [1], 0.56, { att: 0.005, rel: 0.01 }));
      out.push(noise(4, 8, 0.28, 1, 0.5));
      for (let i = 0; i < 20; i++) out.push(noise(4 + 0.4 * i, 0.01, 0.4));
      out.push(tone(14, [[0, 400], [2.5, 360]], [1, 0.5, 0.25], 1, { att: 0.2, rel: 0.3 }));
      out.push(tone(15.5, [[0, 80], [0.35, 65]], [1], 0.56, { att: 0.005, rel: 0.33 }));
      for (const [f, g] of [[600, 0.6], [950, 0.5], [1400, 0.4]]) out.push(tone(17.5 + 0.004 * r(f), [[0, f], [0.15, f]], [1], g, { att: 0.002, rel: 0.14 }));
      return out;
    } },
  // grassland singers and the sora (06 B8-B12), unseen like 5-8
  { // 16 horned lark (B8): a 0.8-1.0 s stream of 7-8 tinkling notes (3.6-6.2 kHz) alternating up-slurs, the rate rising
    // from 7 to 13 per s and the pitch with it, cut off by a slurred end note; a song every ~6.5 s in bouts of ~2 min
    S: 6.5, fa: 4500, dur: 1.2, types: [2, 4], bout: 18, call(r, rt) {
      const p = (0.95 + 0.1 * rt(1)) * (1 + 0.02 * (r(1) - 0.5)), n = 7 + Math.floor(2 * rt(2)), out = [];
      let t = 0;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), m = (3900 + 800 * u) * p, T = 1 / (7 + 6 * u), q = 1 + 0.06 * (rt(10 + i) - 0.5);
        out.push(tone(t, i % 2 ? [[0, 1.077 * m * q], [0.6 * T, 1.333 * m * q]] : [[0, 0.974 * m * q], [0.6 * T, 1.154 * m * q]], [1, 0.15], 0.8 + 0.2 * rt(20 + i), { att: 0.005, rel: 0.012 }));
        t += T;
      }
      return [...out, tone(t, [[0, 5600 * p], [0.07, 4600 * p]], [1, 0.15], 1, { att: 0.005, rel: 0.03 })];
    } },
  { // 17 Savannah sparrow (B9, MEASURED XC137740): 3-5 "tsip" down-slurs 9 -> 7.5 kHz 0.24 s apart, a buzzy 0.5 s trill
    // (4.5-7 kHz noise pulsed 90 per s), a short 8 -> 6 kHz note and a low "tsit" at 3.8 kHz; 1.5-2.5 s, every 4-17 s
    S: 10, fa: 7000, dur: 2.5, band: [5800, 2], call(r, rt) {
      const p = (0.95 + 0.1 * rt(1)) * (1 + 0.02 * (r(1) - 0.5)), n = 3 + Math.floor(3 * rt(2)), out = [];
      for (let i = 0; i < n; i++) out.push(tone(0.24 * i, [[0, 9000 * p], [0.09, 7500 * p]], [1], 0.7, { att: 0.004, rel: 0.02 }));
      const t = 0.24 * n + 0.05;
      out.push(noise(t, 0.5, 1, 0.02, 0.05, 90));
      out.push(tone(t + 0.55, [[0, 8000 * p], [0.08, 6000 * p]], [1], 0.7, { att: 0.004, rel: 0.02 }));
      out.push(tone(t + 0.72, [[0, 3800 * p], [0.25, 3700 * p]], [1, 0.1], 0.8, { att: 0.02, rel: 0.08 }));
      return out;
    } },
  { // 18 clay-colored sparrow (B10, MEASURED XC134866/71): 2-5 flat buzzes, band noise at 5.2 kHz pulsed 300 per s, the
    // common song 0.55, 0.45, 0.5 s with 0.1 s gaps; every 2.5-7 s from shelterbelt shrubs
    S: 7, fa: 5200, dur: 2.6, band: [5200, 3], call(r, rt) {
      const v = rt(1), ds = v < 0.6 ? [0.55, 0.45, 0.5] : v < 0.85 ? [0.8, 0.8] : r(2) < 0.5 ? [0.3, 0.3, 0.3, 0.3] : [0.3, 0.3, 0.3, 0.3, 0.3], out = [];
      let t = 0;
      for (const d of ds) { const dd = d * (0.95 + 0.1 * r(10 + out.length)); out.push(noise(t, dd, 1, 0.01, 0.01, 300)); t += dd + 0.1; }
      return out;
    } },
  { // 19 vesper sparrow (B11, L4 MEASURED XC102960): two low slurred whistles, two higher, then 4-5 trills falling 4.8 ->
    // 3.2 kHz at 18 notes per s; 2.4-2.7 s every ~13.5 s, at its best in the evening
    S: 13.5, fa: 3800, dur: 2.8, types: [2, 4], call(r, rt) {
      const p = (0.95 + 0.1 * rt(1)) * (1 + 0.02 * (r(1) - 0.5)), out = [];
      for (const [t, f0, f1, g] of [[0, 3000, 2800, 0.8], [0.3, 3200, 3000, 0.8], [0.6, 4000, 3800, 1], [0.9, 4200, 3900, 1]]) out.push(tone(t, [[0, f0 * p], [0.2, f1 * p]], [1, 0.1], g, { att: 0.015, rel: 0.04 }));
      const nt = 4 + Math.floor(2 * rt(2));
      for (let j = 0, t = 1.2; j < nt; j++, t += 0.3) {
        const f = (4800 - (1600 * j) / (nt - 1)) * p * (0.97 + 0.06 * rt(10 + j));
        for (let i = 0; i < 5; i++) out.push(tone(t + i / 18, [[0, f * 1.05], [0.035, f * 0.95]], [1, 0.1], 0.6, { att: 0.004, rel: 0.01 }));
      }
      return out;
    } },
  { // 20 sora (B12, MEASURED XC21817, XC109542): a series of 10-25 "ker-wee"s ~1 s apart (F0 1.05 kHz flat for 0.1 s,
    // rising to 1.5 kHz in 0.12 s, partial 2 strongest), or a 2-4 s whinny of notes at 9 -> 8 per s descending 3.2 -> 2.3
    // kHz (partial 2) and holding; a series every ~2 min at dawn and dusk
    S: 120, fa: 2500, dur: 30, call(r) {
      const p = 1 + 0.06 * (r(1) - 0.5), out = [], H = [0.3, 1, 0.2];
      if (r(2) < 0.3) {
        const T = 2 + 2 * r(3);
        for (let t = 0; t < T; t += 1 / (9 - t / T)) { const f = (t < 1.2 ? 1600 - (450 * t) / 1.2 : 1150) * p; out.push(tone(t, [[0, f], [0.06, f * 0.97]], H, 1 - (0.3 * t) / T, { att: 0.008, rel: 0.025 })); }
        return out;
      }
      const n = 10 + Math.floor(16 * r(4));
      for (let i = 0, t = 0; i < n; i++, t += 0.9 + 0.3 * r(10 + i)) out.push(tone(t, [[0, 1050 * p], [0.1, 1050 * p], [0.22, 1500 * p], [0.3, 1450 * p]], H, 1, { att: 0.01, rel: 0.04 }));
      return out;
    } },
  { // 21 band-winged grasshopper crepitation (B17): a 1-3 s flight of 2-5 crackling bursts, each 15-40 clicks at 120-200
    // per s (broadband, most energy 3-8 kHz: K3 clicks through a 5 kHz band, Q 1.5, ~0.5 ms decay); a flight per ~12 s
    S: 12, fa: 5000, dur: 3.3, band: [5000, 1.5], call(r) {
      const out = [], nb = 2 + Math.floor(4 * r(1)), T = 1 + 2 * r(2);
      for (let b = 0; b < nb; b++) {
        const t0 = (b / nb) * T + 0.1 * r(10 + b), rate = 120 + 80 * r(20 + b), n = 15 + Math.floor(26 * r(30 + b));
        for (let i = 0; i < n; i++) out.push(noise(t0 + i / rate + 0.002 * r(100 + 50 * b + i), 0.0015, 0.6 + 0.4 * r(400 + 50 * b + i), 0.0002, 0.0012));
      }
      return out;
    } },
  { // 22 a level-crossing bell (sound/04 section 8: Farnell's modal bell, partials 521/732/934 Hz ringing 0.8 s, struck
    // by a 10 ms noise burst; partials UNVERIFIED: no measured crossing-bell spectrum is published), 160 strikes a
    // minute (the Siemens electronic bell's slow setting; its fast one is 200), scripted across the record's whole
    // warning window T: Transport Canada Art. 15.1.4 keeps the bell ringing as long as the lights
    script: true, fa: 700, dur: 1, band: [2500, 1], call(r, rt, T = 200) {
      const out = [];
      for (let t = 0; t < T; t += 60 / 160) {
        for (const [f, d, g] of [[521, 0.8, 1], [732, 0.6, 0.7], [934, 0.45, 0.5]]) out.push(tone(t, [[0, f], [d, f]], [1], g, { att: 0.002, rel: d - 0.002 }));
        out.push(noise(t, 0.01, 0.3, 0.0005, 0.009));
      }
      return out;
    } },
  // night voices (research sound/07); reg slots with jit seconds of jitter, bouts of `bout` slots `off` of them silent
  { // 23 common nighthawk "peent" (N1, MEASURED): a 225 per s buzz (the comb of its harmonics) under one formant (two
    // resonators at Q 2: a -3 dB width of 1.4 kHz with steep skirts, so ~90% of the energy stays in 3.2-5.3 kHz as
    // measured) rising 3.4 -> 4.7 kHz in 45 ms and falling (log) to 3.7 kHz by the end; 0.25 s +-15%, a -10 dB onset
    // click. The formant moves in 18 ms steps of phase-locked notes crossfaded end to end. Runs of calls 1.5-3.1 s
    // apart, broken for 10-60 s (bouts of 12 slots, 40% silent)
    S: 2.3, reg: true, jit: 0.8, bout: 12, off: 0.4, fa: 4300, dur: 0.35, band: [4500, 0.7], call(r, rt) {
      const f0 = 225 * (0.95 + 0.1 * rt(1)), T = 4 / f0, n = Math.max(3, Math.round((0.25 * (0.85 + 0.3 * r(1))) / T) - 1), d = (n + 1) * T;
      const q = 1 + 0.06 * (r(2) - 0.5), g = 10 ** ((r(3) - 0.5) * 0.15), fc = (t) => q * (t < 0.045 ? 3400 + 1300 * t / 0.045 : 4700 * (37 / 47) ** ((t - 0.045) / (d - 0.045)));
      const out = [noise(0, 0.005, 0.32 * g)];
      for (let i = 0; i < n; i++) {
        const h = Array.from({ length: 24 }, (_, j) => res((j + 1) * f0, fc((i + 1) * T), 2) ** 2);
        out.push(tone(i * T, [[0, f0], [2 * T, f0]], h, g, { att: i ? T : 0.01, rel: T }));
      }
      return out;
    } },
  { // 24 common nighthawk wing boom (N2, MEASURED 3 booms): a 60 ms swell of low noise (-18 dB), then a 0.4-0.65 s
    // tone falling 0-15% from ~420 Hz, partials [1, .25, .18, .1], the fundamental amplitude-modulated at 115 Hz
    // (depth 0.5 as phase-locked sidebands); a dive every 25-49 s in ~10 min displays with rests (all timing UNVERIFIED)
    S: 37, reg: true, jit: 12, bout: 16, off: 0.5, fa: 450, dur: 0.75, band: [800, 0.5], call(r, rt) {
      const f0 = 420 * (0.85 + 0.25 * rt(1)) * (1 + 0.04 * (r(1) - 0.5)), f1 = f0 * (1 - 0.15 * r(2)), d = 0.4 + 0.25 * r(3), m = 115 * (0.92 + 0.16 * r(4));
      const o = { att: 0.015, rel: 0.06 }, k = (dm) => [[0, f0 + dm], [d, f1 + dm]];
      return [noise(0, 0.075, 0.126, 0.06, 0.015), tone(0.06, k(0), [1], 1, o), tone(0.06, k(m), [1], 0.25, o), tone(0.06, k(-m), [1], 0.25, o),
        tone(0.06, k(0), [0, 0.25, 0.18, 0.1], 0.229, o)];
    } },
  { // 25 a coyote group's yip-howl (C1-C2: contours VERIFIED and MEASURED, timing UNVERIFIED), 2-6 animals summed at
    // one centroid, each its own pitch and 1.5 dB softer down the line: a lead howl, a second 1.5-3 s later, then from
    // 4-8 s the yippers' phrases (2-4 yips 1/7-1/9 s apart, 1.5 phrases per s, 1-4 s trains between 1.5-5 s pauses) under
    // the lead's repeated howls for 15-35 s, and a tail of 1-3 falling howls. One bout per 20 min slot at most
    S: 1200, fa: 1000, dur: 65, band: [1200, 1.2], call(r) {
      let c = 100;
      const u = () => r(c++), n = 2 + Math.floor(5 * u()), sc = Array.from({ length: n }, (_, i) => (i ? 0.7 + 0.5 * u() : 0.85 + 0.3 * u()));
      const gn = (i) => 10 ** (-1.5 * i / 20), y0 = 4 + 4 * u(), y1 = y0 + 15 + 20 * u(), ny = Math.min(n - 1, 1 + Math.floor(4 * u()));
      const out = [howl(0, sc[0], 2 + u(), 1), howl(1.5 + 1.5 * u(), sc[1], 1.2 + 2 * u(), gn(1))];
      for (let a = 0; a < n; a++) {
        if (a === 0 || a > ny) { // howlers through the core
          for (let t = y0 + 3 * u(); t < y1;) { const D = 1.2 + 2 * u(); out.push(howl(t, sc[a] * (0.95 + 0.1 * u()), D, gn(a))); t += D + 1.5 + 3 * u(); }
          continue;
        }
        const s = 0.8 + 0.45 * u(), rate = 7 + 2 * u();
        for (let t = y0 + 2 * u(); t < y1;) {
          for (const te = Math.min(t + 1 + 3 * u(), y1); t < te; t += (0.85 + 0.3 * u()) / 1.5) {
            for (let j = 0, k = 2 + Math.floor(3 * u()); j < k; j++) out.push(...yip(t + j / rate, s * (0.95 + 0.1 * u()), 0.1 + 0.04 * u(), gn(a)));
          }
          t += 1.5 + 3.5 * u();
        }
      }
      for (let i = 0, t = y1 + 0.5, nt = 1 + Math.floor(3 * u()); i < nt; i++) { const D = 1.2 + 1.3 * u(); out.push(tail(t, sc[i % n], D, gn(i % n))); t += 0.4 * D + 1.5 * u(); }
      return out;
    } },
];
for (const b of BIRDS) if (b.band) { b.bq = bandpass(b.band[0], b.band[1]); let m = 0; for (let k = 1; k < 2048; k++) m += power(b.bq, (k / 2048) * (SR / 2)); b.bu = 1 / Math.sqrt(m / 2048 / 3); }

class Voice { // one noise voice: two biquads of state, glided level, pan angle and low-pass multiplier
  constructor(k) { this.k = k; this.z = new Float64Array(8); this.lev = 0; this.th = Math.PI / 4; this.m = 0; this.kind = -1; this.l = null; }
}
// one sample through a biquad q with state z at offset o (direct form I)
function bq(q, z, o, x) {
  const y = q[0] * x + q[1] * z[o] + q[2] * z[o + 1] - q[3] * z[o + 2] - q[4] * z[o + 3];
  z[o + 1] = z[o]; z[o] = x; z[o + 3] = z[o + 2]; z[o + 2] = y;
  return y;
}

// Brown and Duda's spherical head (1998; SYNTHESIS L3, the headphone toggle): for each ear, Woodworth's arrival delay
// and a one-pole, one-zero head shadow H(s) = (a s + b) / (s + b), b = 2c / r, a = 1.05 + 0.95 cos(th / 150 deg * 180 deg),
// th the angle between the source and the ear's axis (cos th = lat for the right ear). No low-frequency level
// difference: the head only shadows the highs, and the delay carries the rest
const HEAD_R = 0.0875, HEAD_B = (2 * 343) / HEAD_R, HEAD_K = 2 * sampleRate, HEAD_N = 256; // ring > a quantum + 31 samples
function head(v, M, L, R, lat) {
  const h = (v.hd ??= { buf: new Float32Array(HEAD_N), w: 0, d: [-1, -1], x: [0, 0], y: [0, 0] }), n = M.length;
  for (let i = 0; i < n; i++) h.buf[(h.w + i) & (HEAD_N - 1)] = M[i];
  for (let e = 0; e < 2; e++) {
    const th = Math.acos(Math.max(-1, Math.min(1, e ? lat : -lat))); // e 0 left, 1 right
    const al = 1.05 + 0.95 * Math.cos((th / ((150 * Math.PI) / 180)) * Math.PI);
    const d1 = ((th < Math.PI / 2 ? -Math.cos(th) : th - Math.PI / 2) + 1) * (HEAD_R / 343) * sampleRate; // samples, >= 0
    const d0 = h.d[e] < 0 ? d1 : h.d[e], dd = (d1 - d0) / n;
    const b0 = (al * HEAD_K + HEAD_B) / (HEAD_K + HEAD_B), b1 = (HEAD_B - al * HEAD_K) / (HEAD_K + HEAD_B), a1 = (HEAD_B - HEAD_K) / (HEAD_K + HEAD_B);
    const O = e ? R : L;
    let x1 = h.x[e], y1 = h.y[e], d = d0;
    for (let i = 0; i < n; i++, d += dd) {
      const w = h.w + i, rp = w - d, k = Math.floor(rp), f = rp - k;
      const xs = h.buf[k & (HEAD_N - 1)] * (1 - f) + h.buf[(k + 1) & (HEAD_N - 1)] * f;
      const y = b0 * xs + b1 * x1 - a1 * y1;
      x1 = xs; y1 = y; O[i] += y;
    }
    h.x[e] = x1; h.y[e] = y1; h.d[e] = d1;
  }
  h.w = (h.w + n) & (HEAD_N - 1);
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
    this.snap = new Float32Array(EH + EHN);
    this.pv = new Map(); // point voices by emitter id
    this.seq = -1;
    this.live = this.o.snap ? { i32: new Int32Array(this.o.snap, 0, 1), f32: new Float32Array(this.o.snap) } : null;
    this.port.onmessage = ({ data }) => {
      if (data === 'retire') this.alive = false;
      else if (data.scene) { this.snap = data.scene; this.newSnap = true; } // fallback path without cross-origin isolation
      else Object.assign(this.o, data);
    };
  }

  process(_, [out]) {
    const L = out[0], R = out[1] ?? out[0], n0 = currentFrame, seed = this.o.seed | 0;
    L.fill(0); R.fill(0);
    this.read(n0);
    const fresh = this.fresh;
    if (this.snap[1] === 2) this.bed(L, R, n0, seed, fresh);
    this.points(L, R, n0, seed, fresh);
    this.fresh = false;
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
    if (this.o.hdr) this.hdr(L, R);
    return this.alive;
  }

  // HDR window (Frostbite's; SYNTHESIS open question 5, spike S-A7): the mix stays at physical level until its fast
  // RMS at the listening gain (o.hdr: output units per Pa) would pass HDR_TOP dBFS; then the window slides up with it,
  // within a quantum, and slides back at HDR_REL dB/s, so a horn at 30 m ducks the night instead of clipping and the
  // night comes back over a few seconds. A soft knee above 0.6 of full scale takes what the attack lets through
  hdr(L, R) {
    const s = this.o.hdr, n = L.length;
    let env = this.henv ?? 0;
    for (let i = 0; i < n; i++) { const e = Math.max(L[i] * L[i], R[i] * R[i]); env += (e - env) * (e > env ? HDR_ATT : HDR_DEC); }
    this.henv = env;
    const lv = 10 * Math.log10(env * s * s + 1e-30), g0 = this.hdb ?? 0;
    const g1 = Math.min(0, HDR_TOP - lv, g0 + (HDR_REL * n) / sampleRate);
    this.hdb = g1;
    const a0 = 10 ** (g0 / 20), da = (10 ** (g1 / 20) - a0) / n, c = 0.98 / s, k = 0.6 * c;
    const knee = (y) => { const m = Math.abs(y); return m <= k ? y : Math.sign(y) * (k + (c - k) * Math.tanh((m - k) / (c - k))); };
    for (let i = 0; i < n; i++) { const a = a0 + da * i; L[i] = knee(L[i] * a); if (R !== L) R[i] = knee(R[i] * a); }
  }

  // the scene for this quantum: the offline timeline, or the live snapshot under its seqlock (odd = mid-write;
  // a torn or busy read keeps the last good one)
  read(n0) {
    const tl = this.o.timeline, st = this.o.stride;
    if (tl?.length) {
      const i = Math.min(Math.floor(n0 / STEP), tl.length / st - 1);
      this.snap = tl.subarray(i * st, (i + 1) * st);
      // offline world time is exact: the step's t plus the frames since it began (time runs 1:1)
      this.w = this.snap[EH + 4] + this.snap[EH + 5] + (n0 - i * STEP) / sampleRate;
      return;
    }
    if (this.live) {
      const s1 = Atomics.load(this.live.i32, 0);
      if (!(s1 & 1) && s1 !== this.seq) {
        const tmp = this.live.f32.slice(0, EH + EHN + (this.live.f32[EH] | 0) * REC);
        if (Atomics.load(this.live.i32, 0) === s1) { this.snap = tmp; this.seq = s1; this.newSnap = true; }
      }
    }
    // live world clock: advances every quantum at the snapshot's rate on the audio clock and slews toward each new
    // snapshot's t, so frame jitter never jumps emitter positions (a jump of 3 cm is a phase jump at 1 kHz); a seek
    // jumps outright. (It once stood still on every quantum that brought a snapshot, and always on the postMessage
    // path: a moving voice clicked once a frame.)
    if (this.w !== undefined) {
      this.w += (this.snap[EH + 6] * 128) / sampleRate + 0.02 * this.wErr;
      this.wErr *= 0.98;
    }
    if (this.newSnap || this.w === undefined) {
      this.newSnap = false;
      const tw = this.snap[EH + 4] + this.snap[EH + 5];
      if (this.w === undefined || Math.abs(tw - this.w) > 0.5) { this.w = tw; this.wErr = 0; } else this.wErr = tw - this.w;
    }
  }

  // Point voices (M2): each emitter is evaluated at retarded time, t_e = t - r(t_e) / c, solved by fixed-point
  // iteration at the quantum's start and end and interpolated across it. Generators are pure functions of emission
  // time, so arrival delay and Doppler (listener and source motion alike) come from the geometry, and a voice that
  // leaves and re-enters the pool picks up where the sound would be. Level: dB SPL at 1 m, spherical spreading, the
  // ISO ground term, air absorption, a weather gain. The loudest POOL emitters get voices, with 3 dB hysteresis.
  points(L, R, n0, seed, fresh) {
    const S = this.snap, n = S[EH] | 0, pv = this.pv;
    if (!n && !pv.size) return;
    const live = !this.o.timeline?.length, len = L.length, yaw = S[3], hl = S[4];
    // the listener: exact offline, glided live (the camera moves in frame steps)
    if (!this.lis || !live || fresh) this.lis = [S[EH + 1], S[EH + 2], S[EH + 3]];
    else for (let k = 0; k < 3; k++) this.lis[k] += (S[EH + 1 + k] - this.lis[k]) * 0.2;
    const [lx, ly, lz] = this.lis, tSnap = S[EH + 4] + S[EH + 5], rate = S[EH + 6], c = S[EH + 7];
    const tc = S[EH + 8], rh = S[EH + 9], wd = S[EH + 10], u10 = S[EH + 11], sunEl = S[EH + 12];
    const ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
    // headphones: each voice goes mono into VM and the head model places it; else equal-power straight into L, R
    const hp = !!this.o.head, VM = hp ? (this.vm ??= new Float32Array(len)) : null, OL = hp ? VM : L, OR = hp ? VM : R;
    const stab = ss(4, -4, sunEl) * (1 - ss(5, 9, u10)); // night stability, 0 (day, or windy) to 1
    const w0 = this.w, a0 = n0 / sampleRate, dA = len / sampleRate, w1 = w0 + rate * dA;
    // candidates: rough loudness (spreading only) picks who gets a voice
    const recs = [];
    for (let i = 0; i < n; i++) { const o = EH + EHN + i * REC; recs.push({ id: S[o], o, on: true, score: 0 }); }
    if (n > POOL) {
      const dt = w0 - tSnap;
      for (const e of recs) {
        const o = e.o, r = Math.hypot(S[o + 2] + S[o + 5] * dt - lx, S[o + 3] + S[o + 6] * dt - ly, S[o + 4] + S[o + 7] * dt - lz);
        e.score = S[o + 8] + (S[o + 1] === 5 ? 98 : 0) - 20 * Math.log10(Math.max(r, 1)); // vehicles: db is a trim on ~98 dB at 1 m
      }
      const thr = recs.map((e) => e.score).sort((x, y) => y - x)[POOL - 1];
      let room = POOL;
      for (const e of recs) { e.on = !!pv.get(e.id)?.on && e.score >= thr - 3; room -= e.on; } // hysteresis: incumbents keep
      for (const e of [...recs].sort((x, y) => y.score - x.score)) if (!e.on && room > 0 && e.score >= thr - 3 && !pv.get(e.id)?.on) { e.on = true; room--; }
    }
    // voices whose emitter vanished fade out on their last record
    const seen = new Set(recs.map((e) => e.id));
    for (const [id, v] of pv) if (!seen.has(id)) recs.push({ id, o: -1, on: false, rec: v.rec });
    recs.sort((x, y) => x.id - y.id); // sum in emitter-id order: deterministic
    for (const e of recs) {
      let v = pv.get(e.id);
      if (!e.on && !v) continue;
      if (!v) { v = { fade: fresh ? 1 : 0, gl: 0, gr: 0, rec: new Float32Array(REC), lp: [0, 0], on: true }; pv.set(e.id, v); }
      if (e.o >= 0) v.rec.set(S.subarray(e.o, e.o + REC));
      v.on = e.on;
      const f0 = v.fade;
      v.fade = e.on ? Math.min(1, v.fade + FADE) : Math.max(0, v.fade - FADE);
      const q = v.rec, kind = q[1] | 0, f = q[9], hs = q[12], on = tSnap + q[10], off = tSnap + q[11];
      // retarded time at audio time a (world time w): position, distance and emission times
      const at = (a, w) => {
        let we = w, x, y, z, r;
        for (let k = 0; k < 3; k++) { // error shrinks by v / c per pass
          const dt = we - tSnap;
          x = q[2] + q[5] * dt; y = q[3] + q[6] * dt; z = q[4] + q[7] * dt;
          r = Math.max(0.1, Math.hypot(x - lx, y - ly, z - lz));
          we = w - (rate * r) / c;
        }
        return { ae: a - r / c, we, x, z, r };
      };
      const A0 = at(a0, w0), A1 = at(a0 + dA, w1);
      // level at the end of the quantum
      const r = A1.r, rhz = Math.max(0.1, Math.hypot(A1.x - lx, A1.z - lz));
      if (v.af !== f || v.atc !== tc || v.arh !== rh) { v.af = f; v.atc = tc; v.arh = rh; v.alpha = alphaDbPerM(f, tc, rh); v.alpha4k = alphaDbPerM(4000, tc, rh); }
      // weather: wind along the path and night stability, ramped in from 100 to 250 m (L4 §1: +3-4 dB downwind,
      // -5 to -10 dB upwind at 250 m). The inversion forms through dusk (sun 4 to -4 deg) unless the wind mixes the
      // layer (u10 past 5-9 m/s), and carries farther the farther the source: +4 dB at 250 m to +8 from 1 km (L4 §1:
      // +5.5 dB at 500 m modeled, 10-15 dB at 400-630 Hz measured). Magnitudes UNVERIFIED by ear.
      const ramp = Math.min(1, Math.max(0, (rhz - 100) / 150));
      const comp = ((lx - A1.x) * Math.sin(wd) + (lz - A1.z) * Math.cos(wd)) / rhz; // +1: listener downwind
      const weather = ramp * ((comp >= 0 ? 3.5 : 7.5) * comp * Math.min(1, u10 / 5) + stab * (4 + 4 * Math.min(1, Math.max(0, (rhz - 250) / 750))));
      let db = q[8] - 20 * Math.log10(Math.max(r, 1)) - agr((hs + hl) / 2, r) + weather;
      if (kind === 1 || kind === 3 || kind === 10) db -= v.alpha * r; // a tonal voice loses exactly its own frequency's absorption
      const amp = P0 * 10 ** (db / 20) * (kind === 1 ? Math.SQRT2 : kind === 2 ? Math.sqrt(3) : 1); // kind 5: bands carry the rest
      // pan by the bearing the sound arrives from, relative to where we look; sqrt 2 keeps the channel-mean power
      const lat = Math.sin(Math.atan2(A1.x - lx, A1.z - lz) - yaw), th = ((lat + 1) * Math.PI) / 4; // lat +1: on the right
      const gl1 = hp ? amp : amp * Math.SQRT2 * Math.cos(th), gr1 = hp ? 0 : amp * Math.SQRT2 * Math.sin(th);
      if (hp) VM.fill(0);
      if (fresh || v.gl === 0 && v.gr === 0) { v.gl = gl1; v.gr = gr1; }
      // noise: air absorption as two one-poles fitted at 4 kHz, up to ~5 dB off per octave. ponytail: spike S-A4's
      // resonant biquad + one-pole (docs/research/sound/s-a4-airfilter.js, 0.4-1 dB) replaces it with the first real
      // broadband point source; its per-weather table takes ~0.5 s to build, so build it in a Worker
      let k1 = 1;
      if (kind === 2 || kind === 4) {
        const a4 = v.alpha4k * r;
        k1 = a4 < 0.05 ? 1 : 1 - Math.exp((-2 * Math.PI * Math.min(sampleRate * 0.45, 4000 / Math.sqrt(10 ** (a4 / 20) - 1))) / sampleRate);
      }
      // the quantum, sample by sample: emission time and gains run linearly; on/off gates per sample only when an
      // edge falls inside this quantum
      const dae = (A1.ae - A0.ae) / len, dwe = (A1.we - A0.we) / len, edge = !(A0.we >= on && A1.we < off);
      if (!edge || A1.we >= on && A0.we < off) {
        let g = f0, gl = v.gl, gr = v.gr, we = A0.we;
        const dg = (v.fade - f0) / len, dgl = (gl1 - gl) / len, dgr = (gr1 - gr) / len;
        if (kind === 1) {
          // a phasor turned by the emission-time step: exact phase at each quantum's start, no sine per sample
          const cyc = f * A0.ae, ph = 2 * Math.PI * (cyc - Math.floor(cyc)), dph = 2 * Math.PI * f * dae;
          let sn = Math.sin(ph), cs = Math.cos(ph);
          const cr = Math.cos(dph), sr = Math.sin(dph);
          for (let i = 0; i < len; i++, we += dwe) {
            if (!edge || (we >= on && we < off)) { const gy = g * sn; OL[i] += gl * gy; OR[i] += gr * gy; }
            const t = sn * cr + cs * sr; cs = cs * cr - sn * sr; sn = t;
            g += dg; gl += dgl; gr += dgr;
          }
        } else if (kind === 3) {
          if (v.bf !== f || v.bq !== q[13]) {
            v.bf = f; v.bq = q[13];
            v.bands = LIFT.map(([h]) => (h * f < SR * 0.45 ? bandpass(h * f, q[13]) : null));
            v.bg = LIFT.map(([h, pw]) => Math.sqrt(pw / LIFT_SUM / ((1 / 3) * ((Math.PI * h * f) / (2 * q[13])) / (SR / 2))));
          }
          const s = (seed * 2654435761) ^ (e.id * 40503), z = (v.z ??= new Float64Array(12)), [b0, b1, b2] = v.bands, [g0, g1, g2] = v.bg;
          let ae = A0.ae;
          for (let i = 0; i < len; i++, we += dwe, ae += dae) {
            const x = rand(s, Math.floor(ae * SR) | 0) * 2 - 1;
            let y = g0 * bq(b0, z, 0, x);
            if (b1) y += g1 * bq(b1, z, 4, x);
            if (b2) y += g2 * bq(b2, z, 8, x);
            if (!edge || (we >= on && we < off)) { const gy = g * y; OL[i] += gl * gy; OR[i] += gr * gy; }
            g += dg; gl += dgl; gr += dgr;
          }
        } else if (kind === 4) {
          const lam = f / SR, fl = q[13], s = (seed * 2654435761) ^ (e.id * 40503), z = (v.z ??= new Float64Array(8));
          const ex = (lam * lam) / (1 - TAP_DECAY) ** 2 + (lam * (1 + 1 / 12)) / (1 - TAP_DECAY * TAP_DECAY); // E[env^2]
          const norm = 1 / Math.sqrt((ex / 3) * TAP_BAND * 1.06), w1 = 2 * Math.PI * fl;
          let ae = A0.ae, env = v.env ?? 0;
          for (let i = 0; i < len; i++, we += dwe, ae += dae) {
            const n = Math.floor(ae * SR) | 0;
            if (rand(s, n) < lam) env += 0.5 + rand(s ^ 0x5bd1e995, n);
            env *= TAP_DECAY;
            const y = bq(TAP_LP, z, 4, bq(TAP_HP, z, 0, env * (rand(s ^ 0x27d4eb2f, n) * 2 - 1)));
            // leaf groups flutter at slightly different rates, so the modulation smears into shimmer
            const m = 1 + 0.2 * (Math.sin(w1 * ae) + Math.sin(w1 * 1.13 * ae + 2.1) + Math.sin(w1 * 0.87 * ae + 4.4));
            if (!edge || (we >= on && we < off)) { const gy = g * y * m * norm; OL[i] += gl * gy; OR[i] += gr * gy; }
            g += dg; gl += dgl; gr += dgr;
          }
          v.env = env;
        } else if (kind === 6) {
          const s = (seed * 2654435761) ^ (e.id * 40503), z = (v.z ??= new Float64Array(4)), m = q[14];
          const k = TB_U * 10 ** (-alphaDbPerM(TB_F, tc, rh) * r / 20) / Math.sqrt(1 + (m * m) / 2), a0p = q[13], wbp = q[9];
          let ae = A0.ae;
          for (let i = 0; i < len; i++, we += dwe, ae += dae) {
            const y = k * bq(TB_Q, z, 0, rand(s, Math.floor(ae * SR) | 0) * 2 - 1) * (1 + m * Math.sin(a0p + wbp * (we - tSnap)));
            if (!edge || (we >= on && we < off)) { const gy = g * y; OL[i] += gl * gy; OR[i] += gr * gy; }
            g += dg; gl += dgl; gr += dgr;
          }
        } else if (kind === 7) {
          const sp = BIRDS[f | 0] ?? BIRDS[0], act = q[14], slot = sp.S / Math.max(sp.reg ? 0.25 : 1, q[13]), K = Math.min(8, Math.ceil(sp.dur / slot));
          const s = (seed * 2654435761) ^ (e.id * 40503), kab = 10 ** (-alphaDbPerM(sp.fa, tc, rh) * r / 20);
          // the notes sounding in this quantum, from the calls of the slots that can reach it
          const calls = (v.calls ??= new Map()), k1 = Math.floor(A1.we / slot), act0 = [];
          if (sp.script) { // one scripted call from the record's on time
            let c = calls.get(-1);
            if (!c || c.start !== on) { c = { start: on, notes: sp.call((i) => rand(s, i), null, Math.min(off - on, 600)) }; calls.set(-1, c); }
            for (const nt of c.notes) if (A1.we >= c.start + nt.t0 && A0.we < c.start + nt.t0 + nt.d) act0.push([c.start + nt.t0, nt]);
          } else for (let k = Math.floor(A0.we / slot) - K; k <= k1; k++) {
            let c = calls.get(k);
            if (c === undefined) {
              const rk = (i) => rand(s ^ Math.imul(k, 0x2c1b3c6d), i), rs = (i) => rand(s ^ 0x5bd1e995, i);
              let rt = rk;
              if (sp.types) { const [a, b] = sp.types, ty = Math.floor(rs(100 + Math.floor(k / 4)) * (a + Math.floor(rs(1) * (b - a + 1)))); rt = (i) => rs(1000 + ty * 97 + i); }
              const sung = rk(0) < act && !(sp.bout && rs(500 + Math.floor(k / sp.bout)) < (sp.off ?? 0.25));
              c = sung ? { start: sp.reg ? (k + rs(7)) * slot + (sp.jit ?? 0.02) * rk(999) : k * slot + rk(999) * Math.max(slot - sp.dur, slot * 0.999), notes: sp.call(rk, rt) } : null;
              calls.set(k, c);
            }
            if (c) for (const nt of c.notes) if (A1.we >= c.start + nt.t0 && A0.we < c.start + nt.t0 + nt.d) act0.push([c.start + nt.t0, nt]);
          }
          if (!sp.script) for (const k of calls.keys()) if (k < k1 - K - 2) calls.delete(k);
          if (act0.length) {
            const z = (v.z ??= new Float64Array(4));
            let ae = A0.ae;
            for (let i = 0; i < len; i++, we += dwe, ae += dae) {
              let y = 0, xn = 0;
              for (const [ts, nt] of act0) {
                const u = we - ts;
                if (u < 0 || u >= nt.d) continue;
                let en = Math.min(1, u / nt.att, (nt.d - u) / nt.rel);
                en = en * en * (3 - 2 * en);
                if (nt.nz) { xn += nt.pr ? en * nt.g * (0.5 - 0.5 * Math.cos(TAU * u * (nt.pr + 0.5 * nt.pa * u))) : en * nt.g; continue; }
                const kn = nt.k;
                let j = 0;
                while (j < kn.length - 2 && u >= kn[j + 1][0]) j++;
                const x = u - kn[j][0], fj = kn[j][1], sl = (kn[j + 1][1] - fj) / (kn[j + 1][0] - kn[j][0]);
                let ph = nt.cum[j] + TAU * (fj * x + 0.5 * sl * x * x);
                if (nt.vib) ph += (nt.vib * fj / nt.vr) * (1 - Math.cos(TAU * nt.vr * u));
                // harmonics by the Chebyshev recurrence: one sine and one cosine per note per sample
                const s1 = Math.sin(ph), c2 = 2 * Math.cos(ph), h = nt.h;
                let a = h[0] * s1, sk = s1, sp0 = 0;
                for (let m = 1; m < h.length; m++) { const sn = c2 * sk - sp0; sp0 = sk; sk = sn; a += h[m] * sn; }
                y += en * nt.g * a;
              }
              if (sp.bq) y += sp.bu * bq(sp.bq, z, 0, xn * (rand(s, Math.floor(ae * SR) | 0) * 2 - 1));
              if (!edge || (we >= on && we < off)) { const gy = g * y * kab; OL[i] += gl * gy; OR[i] += gr * gy; }
              g += dg; gl += dgl; gr += dgr;
            }
          }
        } else if (kind === 8) {
          if (v.hid !== f) { v.hid = f; v.hc = hornChimes(f | 0, q[13]); v.hr = -1; }
          if (Math.abs(v.hr - r) > 1 || v.htc !== tc || v.hrh !== rh) { v.hr = r; v.htc = tc; v.hrh = rh; v.hg = v.hc.map((c) => c.h.map((h, k) => h * 10 ** (-alphaDbPerM((k + 1) * c.f, tc, rh) * r / 20))); }
          if (v.hon !== Math.round(on * 100)) { // the four blasts of this window, inner edges jittered +-0.3 s
            v.hon = Math.round(on * 100);
            const s = (seed * 2654435761) ^ (e.id * 40503) ^ v.hon, E = [0, 3.5, 4.2, 7.7, 8.4, 9.6, 10.3, off - on];
            for (let i = 1; i < 7; i++) E[i] += 0.6 * (rand(s, i) - 0.5);
            v.hb = [[E[0], E[1]], [E[2], E[3]], [E[4], E[5]], [E[6], E[7]]];
          }
          const hc = v.hc, hg = v.hg;
          for (let i = 0; i < len; i++, we += dwe) {
            const u = we - on;
            let y = 0;
            for (const [b0, b1] of v.hb) {
              if (u < b0 || u >= b1) continue;
              const x = u - b0;
              let en = Math.min(1, x / 0.08, (b1 - u) / 0.12);
              en = en * en * (3 - 2 * en);
              const xs = x - (x < 0.08 ? 0.03 * (x - x * x / 0.16) : 0.0012); // the scoop: -3% rising to pitch in 80 ms
              for (let c = 0; c < hc.length; c++) {
                const ph = TAU * hc[c].f * xs, s1 = Math.sin(ph), c2 = 2 * Math.cos(ph), h = hg[c];
                let a = h[0] * s1, sk = s1, sp0 = 0;
                for (let m = 1; m < HORN_K; m++) { const sn = c2 * sk - sp0; sp0 = sk; sk = sn; a += h[m] * sn; }
                y += en * a;
              }
            }
            if (!edge || (we >= on && we < off)) { const gy = g * y; OL[i] += gl * gy; OR[i] += gr * gy; }
            g += dg; gl += dgl; gr += dgr;
          }
        } else if (kind === 10) {
          const bz = BUZZ[q[13] | 0] ?? BUZZ[0], ph0 = TAU * rand((seed * 2654435761) ^ (e.id * 40503), 1), h = bz.h, kw = bz.w / (TAU * bz.fr);
          let ae = A0.ae;
          for (let i = 0; i < len; i++, we += dwe, ae += dae) {
            const cyc = f * (ae - kw * Math.cos(TAU * bz.fr * ae + ph0)), ph = TAU * (cyc - Math.floor(cyc));
            const s1 = Math.sin(ph), c2 = 2 * Math.cos(ph);
            let y = h[0] * s1, sk = s1, sp0 = 0;
            for (let m = 1; m < h.length; m++) { const sn = c2 * sk - sp0; sp0 = sk; sk = sn; y += h[m] * sn; }
            if (!edge || (we >= on && we < off)) { const gy = g * y; OL[i] += gl * gy; OR[i] += gr * gy; }
            g += dg; gl += dgl; gr += dgr;
          }
        } else if (kind === 9) {
          if (v.lf !== f || v.ls !== q[13]) { v.lf = f; v.ls = q[13]; v.lg0 = locoGains(f, q[13] | 0); v.lr = -1; }
          if (Math.abs(v.lr - r) > 1 || v.ltc !== tc || v.lrh !== rh) {
            v.lr = r; v.ltc = tc; v.lrh = rh;
            const ab = (fr) => 10 ** (-alphaDbPerM(fr, tc, rh) * r / 20), g0 = v.lg0;
            v.lg = { h: g0.h.map((h, k) => h * ab((k + 1) * f)), l2: g0.l2 * ab(f / g0.d2), d2: g0.d2, l6: g0.l6 * ab(f / 6), fan: g0.fan * LOCO_FU * ab(250),
              xl: g0.xl.map(([m, a]) => [m, a * ab(m * f)]), rum: g0.rum * RUMBLE_U * ab(60), rush: g0.rush * RUSH_U * ab(700) };
          }
          const s = (seed * 2654435761) ^ (e.id * 40503), z = (v.z ??= new Float64Array(12)), lg = v.lg, h = lg.h, xl = lg.xl, s2 = s ^ 0x5bd1e995, s3 = s ^ 0x27d4eb2f;
          let ae = A0.ae;
          for (let i = 0; i < len; i++, we += dwe, ae += dae) {
            const cyc = f * ae, fr = cyc - Math.floor(cyc), ph = TAU * fr;
            const s1 = Math.sin(ph), c2 = 2 * Math.cos(ph);
            let y = h[0] * s1, sk = s1, sp0 = 0;
            for (let m = 1; m < h.length; m++) { const sn = c2 * sk - sp0; sp0 = sk; sk = sn; y += h[m] * sn; }
            const c6 = cyc / 6, cd = cyc / lg.d2;
            y += lg.l2 * Math.sin(TAU * (cd - Math.floor(cd))) + lg.l6 * Math.sin(TAU * (c6 - Math.floor(c6)));
            y += lg.fan * bq(LOCO_FQ, z, 0, rand(s, Math.floor(ae * SR) | 0) * 2 - 1);
            for (let j = 0; j < xl.length; j++) { const cx = cyc * xl[j][0]; y += xl[j][1] * Math.sin(TAU * (cx - Math.floor(cx))); }
            if (lg.rum) y += lg.rum * bq(RUMBLE_Q, z, 4, rand(s2, Math.floor(ae * SR) | 0) * 2 - 1);
            if (lg.rush) y += lg.rush * bq(RUSH_Q, z, 8, rand(s3, Math.floor(ae * SR) | 0) * 2 - 1);
            if (!edge || (we >= on && we < off)) { const gy = g * y; OL[i] += gl * gy; OR[i] += gr * gy; }
            g += dg; gl += dgl; gr += dgr;
          }
        } else if (kind === 5) {
          if (v.vk !== f || v.vc !== q[13]) { v.vk = f; v.vc = q[13]; v.vb = vehicleBands(q[13], f); }
          if (v.vr !== r || v.vtc !== tc || v.vrh !== rh) { // per-band air absorption at this distance
            v.vr = r; v.vtc = tc; v.vrh = rh;
            v.vg = v.vb.pw.map((pw, b) => Math.sqrt(pw) / P0 * 10 ** (-alphaDbPerM(OCT_F[b], tc, rh) * r / 20));
            v.vt = TONE_H.map(([h, sh]) => Math.sqrt(2 * v.vb.tone * sh) / P0 * 10 ** (-alphaDbPerM(v.vb.f * h, tc, rh) * r / 20));
          }
          const s = (seed * 2654435761) ^ (e.id * 40503), bg = v.vg, tg = v.vt, ff = v.vb.f;
          const off = (v.no ??= OCT_F.map((_, b) => Math.floor(rand(s, b) * NT_N)));
          // firing tone as phasors turned by the emission-time step (Doppler from the geometry, like kind 1)
          const ph = TONE_H.map(([h]) => { const cyc = ff * h * A0.ae; return 2 * Math.PI * (cyc - Math.floor(cyc)); });
          const sn = ph.map(Math.sin), cs = ph.map(Math.cos), dr = TONE_H.map(([h]) => 2 * Math.PI * ff * h * dae);
          const cr = dr.map(Math.cos), sr = dr.map(Math.sin);
          // freight cars: the bogie rhythm near the track, 1 + m (cos 2 pi v/12.8 t + 0.5 cos 2 pi v/1.83 t), m to 0.5 (R4)
          const rm = q[13] >= 20 ? Math.min(0.5, Math.max(0, 1 - r / 150)) : 0, fb = f / 3.6 / 12.8, fa = f / 3.6 / 1.83, rn = 1 / Math.sqrt(1 + 0.625 * rm * rm);
          let ae = A0.ae;
          for (let i = 0; i < len; i++, we += dwe, ae += dae) {
            const n = Math.floor(ae * SR) | 0;
            let y = 0;
            for (let b = 0; b < 8; b++) y += bg[b] * NT[b][(n + off[b]) & NT_M];
            if (rm) y *= rn * (1 + rm * (Math.cos(TAU * fb * we) + 0.5 * Math.cos(TAU * fa * we)));
            if (ff) for (let h = 0; h < 3; h++) { y += tg[h] * sn[h]; const t = sn[h] * cr[h] + cs[h] * sr[h]; cs[h] = cs[h] * cr[h] - sn[h] * sr[h]; sn[h] = t; }
            if (!edge || (we >= on && we < off)) { const gy = g * y; OL[i] += gl * gy; OR[i] += gr * gy; }
            g += dg; gl += dgl; gr += dgr;
          }
        } else {
          const s = (seed * 2654435761) ^ (e.id * 40503);
          let ae = A0.ae, l0 = v.lp[0], l1 = v.lp[1];
          for (let i = 0; i < len; i++, we += dwe, ae += dae) {
            l0 += k1 * (rand(s, Math.floor(ae * SR) | 0) * 2 - 1 - l0); l1 += k1 * (l0 - l1);
            if (!edge || (we >= on && we < off)) { const gy = g * l1; OL[i] += gl * gy; OR[i] += gr * gy; }
            g += dg; gl += dgl; gr += dgr;
          }
          v.lp[0] = l0; v.lp[1] = l1;
        }
      }
      if (hp) head(v, VM, L, R, lat);
      v.gl = gl1; v.gr = gr1;
      if (!e.on && v.fade === 0) pv.delete(e.id);
    }
  }

  // the wind bed: the air voice (decorrelated L/R) and the rustle rings, levels in dB(A) at the listener
  bed(L, R, n0, seed, fresh) {
    const S = this.snap, yaw = S[3], len = L.length;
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
