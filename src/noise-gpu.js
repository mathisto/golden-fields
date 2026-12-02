// GPU twin of noise.js, in TSL. Same integer hash bit for bit (u32 wraparound == Math.imul), same gradient
// noise and fbm, so the CPU height (camera placement, later physics) and the GPU height agree to float error.
// Keep the two files in step: change one, change the other.
import { uint, float, floor, cos, sin, vec2 } from 'three/tsl';

const TAU = Math.PI * 2;

function hash2(seed, ix, iz) {
  let h = uint(ix).mul(uint(0x27d4eb2d)).bitXor(uint(iz).mul(uint(0x165667b1))).bitXor(uint(seed).mul(uint(0x9e3779b1)));
  h = h.bitXor(h.shiftRight(uint(15))).mul(uint(0x85ebca6b));
  h = h.bitXor(h.shiftRight(uint(13))).mul(uint(0xc2b2ae35));
  return h.bitXor(h.shiftRight(uint(16)));
}

function gnoise(seed, p) {
  const i = floor(p);
  const f = p.sub(i);
  const ix = i.x.toInt(), iz = i.y.toInt();
  const u = f.mul(f).mul(f).mul(f.mul(f.mul(6).sub(15)).add(10));
  const g = (cx, cz, dx, dz) => {
    const a = float(hash2(seed, cx, cz)).mul(TAU / 4294967296);
    return cos(a).mul(dx).add(sin(a).mul(dz));
  };
  const n00 = g(ix, iz, f.x, f.y);
  const n10 = g(ix.add(1), iz, f.x.sub(1), f.y);
  const n01 = g(ix, iz.add(1), f.x, f.y.sub(1));
  const n11 = g(ix.add(1), iz.add(1), f.x.sub(1), f.y.sub(1));
  const nx0 = n00.add(n10.sub(n00).mul(u.x));
  const nx1 = n01.add(n11.sub(n01).mul(u.x));
  return nx0.add(nx1.sub(nx0).mul(u.y)).mul(1.41);
}

export function fbmNode(seed, p, octaves = 5) {
  let sum = float(0), amp = 0.5, f = 1, norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum = sum.add(gnoise(seed.add(o * 1013), p.mul(f)).mul(amp));
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return sum.div(norm);
}

// Unit terrain height at world xz (vec2 node). seed: int node; wavelength: float node.
export function unitHeightNode(seed, wavelength, xz) {
  return fbmNode(seed, xz.div(wavelength));
}

export { vec2 };
