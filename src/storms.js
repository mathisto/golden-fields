// Distant thunderstorms (docs/research/storms/SYNTHESIS.md): a field of storm cells on a 70 km grid, each with a
// lifecycle (it builds, matures, decays) and drifting toward the northeast with the upper wind; a pure function of
// time. The CPU picks the two nearest active storms, lays out their towers as bubbles (a main updraft swelling upward,
// a flanking line stepping down upwind) and passes them to the cloud pass (clouds.js), which ray-marches each storm's
// volume (the towers swept from these bubbles, the anvil, the overshooting dome, eroded by billow noise) into an
// impostor, re-baked when the view or the light moves, and draws it with rain shafts, lightning and the air in front.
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
    out.push({
      x, z, top: 11000 + 2000 * r(5), towerR: 6000 + 4000 * r(6), stage, seed: (i * 7919 + j * 104729 + n * 31) | 0, d, rate: 4 + 22 * r(7),
      base: 1400 + 900 * r(8), anvilL: 25000 + 30000 * r(9), anvilTh: 2500 + 1500 * r(10), dome: 300 + 800 * r(11),
    });
  }
  out.sort((a, b) => a.d - b.d);
  return out.slice(0, 2);
}

// lightning at time t for one storm: { I (0..), j: which of the storm's 4 flash points } (I = 0 between flashes)
export function flashAt(s, t) {
  const BIN = 0.2;
  let I = 0, j = 0;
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
    if (e > I) { I = e; j = Math.floor(h01(s.seed, b, 14) * 4); }
  }
  return { I, j };
}

// set the storm uniforms: two storms, each (x, z, top, stage), (anvil dir x, z, towerR, on), (anvil length, anvil
// thickness, overshooting dome height, cloud base), flash (point index, 0, 0, I), 4 flash points, and 16 lobes (x,
// y, z offset; radius, > 0 a column standing on the base, < 0 a free bubble)
export function stormsFollow(u, p, t, camera) {
  const list = stormsAt(p, t, camera.position.x, camera.position.z);
  const ad = [Math.cos(0.5), Math.sin(0.5)]; // the anvil spreads downwind (east-northeast)
  for (let k = 0; k < 2; k++) {
    const s = list[k];
    const [A, B, C, F] = u.storm.array.slice(4 * k, 4 * k + 4);
    if (!s) { B.set(0, 0, 0, 0); F.set(0, 0, 0, 0); continue; }
    const st = 0.4 + 0.6 * s.stage, R = s.towerR, base = s.base, top = base + (s.top - base) * st;
    A.set(s.x, s.z, top, s.stage);
    B.set(ad[0], ad[1], R, 1); // w: the reach, set below
    // the anvil spreads once the updraft reaches the tropopause (none on a young tower: round heads, no lid)
    const grown = Math.min(1, Math.max(0, (s.stage - 0.5) / 0.35));
    C.set(Math.max(s.anvilL * s.stage ** 1.5, R), s.anvilTh * grown, s.dome * s.stage * s.stage, base);
    const L = u.stormLobes.array.slice(16 * k, 16 * k + 16), rr = (j) => h01(s.seed, j, 41);
    // the main updraft: 8 bubbles from the base up, narrow at the base and swelling upward, leaning downwind with
    // the shear; only the lowest stands on the base, the rest billow out of the column
    for (let i = 0; i < 8; i++) {
      const f = i / 7, a = rr(i) * Math.PI * 2, o = R * 0.22 * rr(i + 20), lean = R * 0.25 * f * f;
      const r = R * (0.34 + 0.4 * f ** 0.8) * (0.8 + 0.4 * rr(i + 40));
      // the top bubble's crown at the tropopause: a young tower ends in round heads, a grown one in its anvil
      const y = base + r * 0.7 + f * (top - base - r * 0.7 - r * 0.95);
      L[i].set(ad[0] * lean + Math.cos(a) * o, y, ad[1] * lean + Math.sin(a) * o, i === 0 ? r : -r);
    }
    // the flanking line upwind: 4 towers on the same base, each lower than the last, of hashed width and spacing,
    // each a column and an offset crown so no two match; the first overlaps the main tower
    let dist = R * 0.55;
    for (let f = 0; f < 4; f++) {
      const rf = R * (0.5 - 0.07 * f) * (0.75 + 0.5 * rr(70 + f));
      dist += rf * (0.7 + 0.5 * rr(80 + f));
      const side = (rr(60 + f) - 0.5) * R * 0.9;
      const hTop = base + (top - base) * (0.58 - 0.12 * f) * (0.8 + 0.4 * rr(90 + f));
      const cx = -ad[0] * dist - ad[1] * side, cz = -ad[1] * dist + ad[0] * side;
      L[8 + 2 * f].set(cx, hTop - rf, cz, rf);
      const cr = rf * (0.5 + 0.3 * rr(110 + f)), off = (rr(100 + f) - 0.5) * rf;
      L[9 + 2 * f].set(cx - ad[1] * off, hTop - cr * 0.9, cz + ad[0] * off, -cr);
      dist += rf * 0.8;
    }
    // B.w: how far across the towers reach from the center (the lobes' furthest edge, plus the domes and the blend)
    let reach = 0;
    for (let i = 0; i < 16; i++) reach = Math.max(reach, Math.hypot(L[i].x, L[i].z) + Math.abs(L[i].w));
    B.w = reach + 2500;
    // the 4 points flashes light up (in-cloud flashes dominate): 3 in the updraft at 25-75% of its height, the last
    // in the anvil's root (in the tower on a young storm)
    const Bt = u.stormBolt.array.slice(4 * k, 4 * k + 4);
    for (let j = 0; j < 4; j++) {
      if (j < 3 || C.y <= 800) {
        const f = 0.25 + 0.5 * h01(s.seed, j, 16), a = h01(s.seed, j, 14) * Math.PI * 2, o = h01(s.seed, j, 15) * R * 0.5, lean = R * 0.25 * f * f;
        Bt[j].set(ad[0] * lean + Math.cos(a) * o, base + (top - base) * f, ad[1] * lean + Math.sin(a) * o, 0);
      } else Bt[j].set(ad[0] * (R * 0.6 + C.x * 0.1), top - C.y * 0.55, ad[1] * (R * 0.6 + C.x * 0.1), 0);
    }
    const fl = flashAt(s, t);
    F.set(fl.j, 0, 0, fl.I * s.stage);
  }
  // the sun at the tops (9 km) and, relative to it, at the base (2.5 km): redder and dimmer there at sunset
  const sy = u.sunDir.value.y, e = sunTintCpu(p, sy, 9), lo = sunTintCpu(p, sy, 2.5);
  u.stormSunTint.value.setRGB(e[0], e[1], e[2]);
  u.stormSunLow.value.setRGB(...lo.map((v, c) => (e[c] > 1e-6 ? Math.min(1, v / e[c]) : 0)));
  return list;
}
