// Procedural-geometry helpers shared by the plant and tree systems (canola.js, trees.js, the blade grids): GPU integer
// hashing, the camera-facing ribbon, and template index buffers whose vertices the shader places.
import * as THREE from 'three/webgpu';
import { float, uint, normalize, cross, dot, cameraPosition } from 'three/tsl';

// integer hash (u32 wraparound) and its unit float
export function mix32(x) {
  let h = x.bitXor(x.shiftRight(uint(16))).mul(uint(0x7feb352d));
  h = h.bitXor(h.shiftRight(uint(15))).mul(uint(0x846ca68b));
  return h.bitXor(h.shiftRight(uint(16)));
}
export const toUnit = (h) => float(h).mul(1 / 4294967296);

// camera-facing ribbon: position p, direction T, half width w, side -1/+1
export function ribbon(p, T, w, side) {
  const V = normalize(cameraPosition.sub(p));
  const S = normalize(cross(T, V));
  const Vp = normalize(V.sub(T.mul(dot(V, T))));
  return { pos: p.add(S.mul(w.mul(side))), N: normalize(Vp.mul(0.6).add(S.mul(side.mul(0.8)))) };
}

// triangle strips: `strips` of `seg` segments, two vertices a row
export function stripIndex(strips, seg) {
  const idx = [];
  for (let a = 0; a < strips; a++) {
    const b = a * (seg + 1) * 2;
    for (let s = 0; s < seg; s++) { const i = b + s * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
  }
  return idx;
}
export function quadIndex(quads) {
  const idx = [];
  for (let q = 0; q < quads; q++) { const i = q * 4; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
  return idx;
}
// a geometry of `verts` placeholder vertices (the vertex shader places them) over `index`
export function templateGeometry(verts, index) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(Math.max(verts, 1) * 3), 3));
  g.setIndex(index);
  return g;
}
