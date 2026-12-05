// Seeded, integer-hash noise. Pure functions of (seed, x, z): the CPU twin of what the GPU fields will use.
// Integer hashes only (Math.imul), so results do not depend on float summation order.

export function hash2(seed, ix, iz) {
  let h = Math.imul(ix | 0, 0x27d4eb2d) ^ Math.imul(iz | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export const U32 = 4294967296;
// hash2 as a number in [0, 1)
export const unit2 = (seed, ix, iz) => hash2(seed, ix, iz) / U32;
// smoothstep on the CPU
export const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Gradient noise in about [-1, 1].
export function gnoise(seed, x, z, period = 0) { // period: the lattice wraps every that many cells (0 = never)
  const ix = Math.floor(x), iz = Math.floor(z);
  const w = (c) => (period ? ((c % period) + period) % period : c);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const g = (cx, cz, dx, dz) => {
    const a = (hash2(seed, w(cx), w(cz)) / 4294967296) * Math.PI * 2;
    return Math.cos(a) * dx + Math.sin(a) * dz;
  };
  const n00 = g(ix, iz, fx, fz), n10 = g(ix + 1, iz, fx - 1, fz);
  const n01 = g(ix, iz + 1, fx, fz - 1), n11 = g(ix + 1, iz + 1, fx - 1, fz - 1);
  const nx0 = n00 + (n10 - n00) * ux, nx1 = n01 + (n11 - n01) * ux;
  return (nx0 + (nx1 - nx0) * uz) * 1.41;
}

export function fbm(seed, x, z, octaves = 5) {
  let sum = 0, amp = 0.5, f = 1, norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * gnoise(seed + o * 1013, x * f, z * f);
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return sum / norm;
}

// Glacial landforms (prior-art LAUNDRY item 10): a mask splits the prairie into lake plain (near flat for kilometers,
// 0) and hummocky moraine (knob-and-kettle relief, 1). Gradient noise on a 5 km lattice wrapped every 16 cells, baked
// into a 256x256 grid of bytes and read bilinearly; the GPU samples the same bytes as a texture (a noise call per
// ground sample cost 1.4 ms at 5120x1440, and the ground is sampled ~10 times per canopy vertex)
export const MASK_RES = 256, MASK_SPAN = 80000, PLAIN_W0 = [0.35, 1.0], PLAIN_W1 = [0.12, 1.6];
const maskGrids = new Map();
export function plainMaskGrid(seed) {
  let g = maskGrids.get(seed);
  if (g) return g;
  g = new Uint8Array(MASK_RES * MASK_RES);
  const P = 16;
  for (let j = 0; j < MASK_RES; j++) for (let i = 0; i < MASK_RES; i++) {
    const n = gnoise(seed + 77, ((i + 0.5) / MASK_RES) * P, ((j + 0.5) / MASK_RES) * P, P);
    const t = Math.min(Math.max((n + 0.25) / 0.5, 0), 1);
    g[j * MASK_RES + i] = Math.round(255 * t * t * (3 - 2 * t));
  }
  maskGrids.set(seed, g);
  return g;
}
export function plainMask(seed, x, z) {
  const g = plainMaskGrid(seed), fx = (x / MASK_SPAN) * MASK_RES - 0.5, fz = (z / MASK_SPAN) * MASK_RES - 0.5;
  const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j, N = MASK_RES;
  const at = (a, b) => g[(((b % N) + N) % N) * N + (((a % N) + N) % N)] / 255;
  const r0 = at(i, j) + (at(i + 1, j) - at(i, j)) * tx, r1 = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * tx;
  return r0 + (r1 - r0) * tz;
}

// Unit terrain height (multiply by hillAmp). The field every system will read for ground height. plain weights the
// fbm's broad octave and its finer ones by the mask; 0 is the plain fbm, bit for bit
export function unitHeight(seed, wavelength, x, z, plain = 0) {
  if (!plain) return fbm(seed, x / wavelength, z / wavelength);
  const m = plainMask(seed, x, z);
  const w0 = 1 + plain * (PLAIN_W0[0] + (PLAIN_W0[1] - PLAIN_W0[0]) * m - 1);
  const w1 = 1 + plain * (PLAIN_W1[0] + (PLAIN_W1[1] - PLAIN_W1[0]) * m - 1);
  const b = gnoise(seed, x / wavelength, z / wavelength) * 0.5 / 0.96875;
  return w0 * b + w1 * (fbm(seed, x / wavelength, z / wavelength) - b);
}
