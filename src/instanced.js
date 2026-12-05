// Plumbing shared by the instanced systems: the vec4 record buffers the CPU (or a compute pass) writes and the vertex
// shader reads, the mesh that draws them, and the camera-following square grid of the plant systems (cereal, legumes,
// forage, cattails). Each helper is the code its systems had copied; the node graphs and buffer layouts are unchanged.
import * as THREE from 'three/webgpu';
import { float, vec2, int, uint, hash, floor, length, uniform, attributeArray, storage, instanceIndex } from 'three/tsl';
import { frustumOf, gridInView } from './cull.js';
import { groundYcpu } from './road.js';

// one record of a vec4 buffer, read-only, for this instance
export const recordAt = (buf, cap) => storage(buf, 'vec4', cap).toReadOnly().element(instanceIndex);

// `n` vec4 record buffers of `cap` instances: attrs (the GPU attributes), bufs (their buffers), at (each one's record for
// this instance, in the vertex shader), read() (the whole buffers read-only), arrays() (the CPU arrays to fill), upload() (after filling them)
export function records(cap, n) {
  const attrs = Array.from({ length: n }, () => attributeArray(cap, 'vec4'));
  const bufs = attrs.map((a) => a.value);
  return {
    attrs, bufs,
    at: bufs.map((b) => recordAt(b, cap)),
    read: () => bufs.map((b) => storage(b, 'vec4', cap).toReadOnly()), // the whole buffers, for shaders that index them themselves
    arrays: () => bufs.map((b) => b.array),
    upload() { for (const b of bufs) b.needsUpdate = true; },
  };
}

// a mesh the shader places entirely: never frustum-culled, drawing `count` instances (the system sets it each frame)
export function shaderMesh(geo, mat, name) {
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  m.count = 0;
  if (name) m.name = name;
  return m;
}
// the same for meshes that are already built, added to a group
export function adopt(group, meshes, count = 0) {
  for (const m of meshes) { m.frustumCulled = false; m.count = count; group.add(m); }
}

// An N x N grid of CELL m cells that follows the camera, snapped to the cell so the pattern is world-stable. `home`
// (an object that outlives the system, like `u`) keeps its uniforms across a hot reload when given.
export function squareGrid(CELL, N, home = {}) {
  const { NX, X0, Z0 } = home.grid ??= { NX: uniform(N, 'uint'), X0: uniform(0), Z0: uniform(0) }; // columns drawn (follow), m corner
  const fr = new THREE.Frustum();
  return {
    NX, X0, Z0,
    // one cell of the grid, from its instance index: its integer cell, its hash, its jittered place and its distance
    // from the camera
    cell(u, inst) {
      const ix = int(inst.mod(NX)), iz = int(inst.div(NX));
      const cx = int(floor(X0.div(CELL).add(0.5))).add(ix), cz = int(floor(Z0.div(CELL).add(0.5))).add(iz);
      const hk = (salt) => hash(uint(cx).mul(73856093).bitXor(uint(cz).mul(19349663)).add(uint(salt)));
      const xz = vec2(float(cx).add(hk(1)), float(cz).add(hk(2))).mul(CELL);
      const dist = length(xz.sub(u.camPos.xz));
      return { ix, iz, cx, cz, hk, xz, dist };
    },
    // the snapped corner of the square round the camera position c
    corner: (c) => [Math.floor(c.x / CELL) * CELL - (N / 2) * CELL, Math.floor(c.z / CELL) * CELL - (N / 2) * CELL],
    // draw the part from cell (i0, j0), `ni` columns wide
    place(gx, gz, i0, j0, ni) {
      X0.value = gx + i0 * CELL; Z0.value = gz + j0 * CELL;
      NX.value = Math.max(ni, 1);
    },
    // draw the part of the grid in view (cull.js gridInView) within `reach` m, ground heights from the params P
    follow(camera, mesh, P, reach) {
      const [gx, gz] = this.corner(camera.position);
      const g = P ? gridInView(frustumOf(camera, fr), camera.position, gx, gz, CELL, N, reach, (x, z) => groundYcpu(P, x, z)) : { i0: 0, j0: 0, ni: N, nj: N };
      this.place(gx, gz, g.i0, g.j0, g.ni);
      mesh.count = g.ni * g.nj;
    },
  };
}
