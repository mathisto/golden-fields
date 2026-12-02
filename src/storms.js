// Distant thunderstorms (docs/research/storms/SYNTHESIS.md): a field of storm cells on a 70 km grid, each with a
// lifecycle (it builds, matures, decays) and drifting toward the northeast with the upper wind; a pure function of
// time. The CPU picks the two nearest active storms and passes them to the cloud pass (clouds.js stormMarch), where
// an analytic density (tower, anvil, dark base, rain curtain) is ray-marched inside each storm's bounding cylinder.
// Lightning: a hashed flash schedule per storm (time bins of 0.2 s), each flash 3-4 return strokes ~0.06 s apart
// decaying fast, glowing inside the cloud at a hashed point.
import { sunTintCpu } from './atmosphere.js';

const CELL = 70000, PERIOD = 4 * 3600, LIFE = 90 * 60, RANGE = 190000;
const V = [6, 3.5]; // m/s drift (toward east-northeast; north is +z, east +x)

function h01(a, b, c) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// the active storms near (cx, cz) at time t: [{ x, z, top, towerR, stage, seed, d }]
export function stormsAt(p, t, cx, cz) {
  const out = [];
  const share = p.storms ?? 0.6;
  if (share <= 0) return out;
  const seed = (p.seed | 0) * 7 + 3001;
  const i0 = Math.floor((cx - RANGE) / CELL) - 1, i1 = Math.floor((cx + RANGE) / CELL) + 1;
  const j0 = Math.floor((cz - RANGE) / CELL) - 1, j1 = Math.floor((cz + RANGE) / CELL) + 1;
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const r = (k) => h01(i * 31 + k, j * 17 + k, seed);
    if (r(1) > share) continue;
    // this cell's storm runs LIFE seconds once per PERIOD, from a hashed phase
    const ph = r(2) * PERIOD;
    const n = Math.floor((t - ph) / PERIOD), age = t - ph - n * PERIOD;
    if (age < 0 || age > LIFE) continue;
    const stage = sm(0, 1500, age) * sm(LIFE, LIFE - 1800, age);
    if (stage < 0.02) continue;
    const x = (i + 0.2 + 0.6 * r(3)) * CELL + V[0] * age, z = (j + 0.2 + 0.6 * r(4)) * CELL + V[1] * age;
    const d = Math.hypot(x - cx, z - cz);
    if (d > RANGE || d < 18000) continue;
    out.push({ x, z, top: 11000 + 2000 * r(5), towerR: 6000 + 4000 * r(6), stage, seed: (i * 7919 + j * 104729 + n * 31) | 0, d, rate: 4 + 22 * r(7) });
  }
  out.sort((a, b) => a.d - b.d);
  return out.slice(0, 2);
}

// lightning at time t for one storm: { I (0..), x, y, z } (I = 0 between flashes)
export function flashAt(s, t) {
  const BIN = 0.2;
  let I = 0, best = null;
  const b0 = Math.floor(t / BIN);
  for (let b = b0 - 4; b <= b0; b++) {
    if (h01(s.seed, b, 11) > (s.rate / 60) * BIN) continue;
    const ts = (b + h01(s.seed, b, 12)) * BIN;
    const strokes = 3 + Math.floor(h01(s.seed, b, 13) * 2);
    let e = 0;
    for (let k = 0; k < strokes; k++) {
      const tk = ts + k * (0.05 + 0.04 * h01(s.seed, b, 20 + k));
      if (t >= tk) e = Math.max(e, Math.exp(-(t - tk) / 0.05) * (k === 0 ? 1 : 0.7));
    }
    if (e > I) {
      I = e;
      const a = h01(s.seed, b, 14) * Math.PI * 2, rr = h01(s.seed, b, 15) * s.towerR * 0.8;
      best = { x: s.x + Math.cos(a) * rr, y: 2500 + 6500 * h01(s.seed, b, 16), z: s.z + Math.sin(a) * rr };
    }
  }
  return best ? { I, ...best } : { I: 0, x: s.x, y: 5000, z: s.z };
}

// set the storm uniforms: two storms, each (x, z, top, stage), (anvil dir x, z, towerR, on), flash (x, y, z, I)
export function stormsFollow(u, p, t, camera) {
  const list = stormsAt(p, t, camera.position.x, camera.position.z);
  const ad = [Math.cos(0.5), Math.sin(0.5)]; // the anvil spreads downwind (east-northeast)
  for (let k = 0; k < 2; k++) {
    const s = list[k];
    const A = u[`stormA${k}`].value, B = u[`stormB${k}`].value, F = u[`stormF${k}`].value;
    if (!s) { B.set(0, 0, 0, 0); F.set(0, 0, 0, 0); continue; }
    A.set(s.x, s.z, s.top, s.stage);
    B.set(ad[0], ad[1], s.towerR, 1);
    // the towers as rising bubbles: 8 stacked in the main updraft, an overshooting dome, 3 stepping down upwind
    const blobs = u[`stormBlobs${k}`].array, base = 1500, R = s.towerR, st = 0.4 + 0.6 * s.stage;
    const rr = (j) => h01(s.seed, j, 41);
    for (let i = 0; i < 8; i++) {
      const t = i / 7, a = rr(i) * Math.PI * 2, o = R * 0.28 * (1 - t * 0.5) * rr(i + 20);
      blobs[i].set(Math.cos(a) * o, base + 700 + t * (s.top - base - 2200) * st, Math.sin(a) * o, R * (0.62 + 0.25 * t) * (0.85 + 0.3 * rr(i + 40)) * st);
    }
    blobs[8].set(0, s.top - 700, 0, R * 0.42 * st);
    for (let f = 1; f <= 3; f++) {
      const side = (rr(60 + f) - 0.5) * R * 0.8;
      blobs[8 + f].set(-ad[0] * R * 1.15 * f - ad[1] * side, base + 600 + (s.top - base) * (0.46 - 0.12 * f) * st, -ad[1] * R * 1.15 * f + ad[0] * side, R * (0.6 - 0.09 * f) * st);
    }
    const f = flashAt(s, t);
    F.set(f.x, f.y, f.z, f.I * s.stage);
  }
  const e = sunTintCpu(p, u.sunDir.value.y, 9); // the tops see the sun through less air
  u.stormSunTint.value.setRGB(e[0], e[1], e[2]);
  return list;
}
