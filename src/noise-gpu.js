// GPU twin of noise.js, in TSL. Same integer hash bit for bit (u32 wraparound == Math.imul), same gradient
// noise and fbm, so the CPU height (camera placement, later physics) and the GPU height agree to float error.
// Keep the two files in step: change one, change the other.
//
// Every helper here is a real WGSL function (Fn with a layout), emitted once per shader and called. Plain JS
// helpers get pasted inline at every call site by TSL, which made the terrain vertex shader alone 219 KB of WGSL
// and hot reloads that touch lighting take ~3 s to compile (2026-12-02).
import { Fn, uint, int, float, floor, cos, sin, vec2, vec3, length, If } from 'three/tsl';

const TAU = Math.PI * 2;

const hash2 = Fn(({ seed, ix, iz }) => {
  const h0 = uint(ix).mul(uint(0x27d4eb2d)).bitXor(uint(iz).mul(uint(0x165667b1))).bitXor(uint(seed).mul(uint(0x9e3779b1)));
  const h1 = h0.bitXor(h0.shiftRight(uint(15))).mul(uint(0x85ebca6b));
  const h2 = h1.bitXor(h1.shiftRight(uint(13))).mul(uint(0xc2b2ae35));
  return h2.bitXor(h2.shiftRight(uint(16)));
}, { seed: 'int', ix: 'int', iz: 'int', return: 'uint' });

const gnoise = Fn(({ seed, p }) => {
  const i = floor(p);
  const f = p.sub(i);
  const ix = int(i.x), iz = int(i.y);
  const u = f.mul(f).mul(f).mul(f.mul(f.mul(6).sub(15)).add(10));
  const g = (cx, cz, dx, dz) => {
    const a = float(hash2({ seed, ix: cx, iz: cz })).mul(TAU / 4294967296);
    return cos(a).mul(dx).add(sin(a).mul(dz));
  };
  const n00 = g(ix, iz, f.x, f.y);
  const n10 = g(ix.add(1), iz, f.x.sub(1), f.y);
  const n01 = g(ix, iz.add(1), f.x, f.y.sub(1));
  const n11 = g(ix.add(1), iz.add(1), f.x.sub(1), f.y.sub(1));
  const nx0 = n00.add(n10.sub(n00).mul(u.x));
  const nx1 = n01.add(n11.sub(n01).mul(u.x));
  return nx0.add(nx1.sub(nx0).mul(u.y)).mul(1.41);
}, { seed: 'int', p: 'vec2', return: 'float' });

// one fbm function per octave count, built on demand
const FBM = {};
function fbmFn(octaves) {
  return (FBM[octaves] ??= Fn(({ seed, p }) => {
    let sum = float(0), amp = 0.5, f = 1, norm = 0;
    for (let o = 0; o < octaves; o++) {
      sum = sum.add(gnoise({ seed: seed.add(o * 1013), p: p.mul(f) }).mul(amp));
      norm += amp;
      amp *= 0.5;
      f *= 2.03;
    }
    return sum.div(norm);
  }, { seed: 'int', p: 'vec2', return: 'float' }));
}

export function fbmNode(seed, p, octaves = 5) {
  return fbmFn(octaves)({ seed: int(seed), p: vec2(p) });
}

const unitHeight = Fn(({ seed, wavelength, xz }) => fbmFn(5)({ seed, p: xz.div(wavelength) }),
  { seed: 'int', wavelength: 'float', xz: 'vec2', return: 'float' });

// Unit terrain height at world xz (vec2 node). seed: int node; wavelength: float node.
export function unitHeightNode(seed, wavelength, xz) {
  return unitHeight({ seed: int(seed), wavelength: float(wavelength), xz: vec2(xz) });
}

export { vec2 };

// direct handles for other fields (bluffs): same functions as noise.js hash2 / gnoise
export function hash2Node(seed, ix, iz) {
  return hash2({ seed: int(seed), ix: int(ix), iz: int(iz) });
}
export function gnoiseNode(seed, p) {
  return gnoise({ seed: int(seed), p: vec2(p) });
}

// cellular (Worley) noise: vec3(F2 - F1, the nearest cell's hash in [0, 1), F1). F2 - F1 is ~0 on the borders between
// cells, so a threshold on it draws a crack network with T-junctions (mud polygons); points jittered within
// 0.1-0.9 of their cell keep the polygons from slivering
const worley = Fn(({ seed, p }) => {
  const i = floor(p), f = p.sub(i);
  const ix = int(i.x), iz = int(i.y);
  const d1 = float(8).toVar(), d2 = float(8).toVar(), id = float(0).toVar();
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    const ha = float(hash2({ seed, ix: ix.add(dx), iz: iz.add(dz) })).mul(1 / 4294967296);
    const hb = float(hash2({ seed: seed.add(1), ix: ix.add(dx), iz: iz.add(dz) })).mul(1 / 4294967296);
    const d = length(vec2(float(dx).add(ha.mul(0.8)).add(0.1), float(dz).add(hb.mul(0.8)).add(0.1)).sub(f));
    If(d.lessThan(d1), () => { d2.assign(d1); d1.assign(d); id.assign(ha); }).ElseIf(d.lessThan(d2), () => { d2.assign(d); });
  }
  return vec3(d2.sub(d1), id, d1);
}, { seed: 'int', p: 'vec2', return: 'vec3' });
export function worleyNode(seed, p) {
  return worley({ seed: int(seed), p: vec2(p) });
}
