// Seeded, integer-hash noise. Pure functions of (seed, x, z): the CPU twin of what the GPU fields will use.
// Integer hashes only (Math.imul), so results do not depend on float summation order.

export function hash2(seed, ix, iz) {
  let h = Math.imul(ix | 0, 0x27d4eb2d) ^ Math.imul(iz | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

// Gradient noise in about [-1, 1].
export function gnoise(seed, x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const g = (cx, cz, dx, dz) => {
    const a = (hash2(seed, cx, cz) / 4294967296) * Math.PI * 2;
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

// Unit terrain height (multiply by hillAmp). The field every system will read for ground height.
export function unitHeight(seed, wavelength, x, z) {
  return fbm(seed, x / wavelength, z / wavelength);
}
