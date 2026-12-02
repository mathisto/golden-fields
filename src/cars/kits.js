// Vehicle kits (overhaul, docs/research/cars/SYNTHESIS.md lead review v2): one generator per archetype, built once
// at load into a shared mesh (cars.js draws each archetype as an indirect bucket). Dimensions are the research
// numbers (05-fleet-silhouettes, 08-truck-anatomy); origin at the body's center on the ground, front at +z.
import { Builder, MAT, box } from './mesh.js';

// 53 ft dry van (Utility/Great Dane class): 16.15 x 2.59 x 4.11 m, floor ~1.2 m, flat front with 0.12 m corners,
// kingpin 0.91 m behind the nose, landing gear 2.67 m behind the pin, tandem centered 3.2 m from the rear (Canada's
// 12.5 m wheelbase cap puts it 2.8-3.6 m), ICC underride bar, side skirts on most new vans (08 top findings 3-4).
export function van53({ skirts = true } = {}) {
  const B = new Builder();
  const L = 16.15, hw = 1.295, top = 4.11, sill = 1.26, zf = L / 2, zr = -L / 2;
  box(B, [0, (sill + top) / 2, 0], [hw, (top - sill) / 2, zf], { b: 0.12, mat: MAT.panel });
  // bottom rail and the dark belly (floor, crossmembers): the band that keeps the box from floating
  box(B, [0, sill - 0.07, 0], [hw + 0.01, 0.08, zf - 0.02], { b: 0.01, mat: MAT.trim });
  box(B, [0, sill - 0.2, 0], [hw - 0.12, 0.08, zf - 0.3], { b: 0.01, mat: MAT.under });
  // rear frame: door posts, header, sill, center seam, four lock rods
  const zb = zr - 0.025;
  box(B, [0, sill + 0.06, zb], [hw + 0.01, 0.07, 0.04], { b: 0.01, mat: MAT.alu });
  box(B, [0, top - 0.1, zb], [hw + 0.01, 0.1, 0.04], { b: 0.01, mat: MAT.alu });
  for (const x of [-hw + 0.06, hw - 0.06]) box(B, [x, (sill + top) / 2, zb], [0.06, (top - sill) / 2, 0.04], { b: 0.01, mat: MAT.alu });
  box(B, [0, (sill + top) / 2, zb - 0.01], [0.012, (top - sill) / 2 - 0.2, 0.03], { b: 0, mat: MAT.trim });
  for (const x of [-0.85, -0.25, 0.25, 0.85]) box(B, [x, (sill + top) / 2, zb - 0.04], [0.02, (top - sill) / 2 - 0.25, 0.02], { b: 0.005, mat: MAT.chrome });
  // lamps: tail clusters, the red ID triplet and corner clearance lamps up high, amber front corners
  for (const x of [-0.95, 0.95]) box(B, [x, sill - 0.05, zb - 0.03], [0.17, 0.07, 0.03], { b: 0.01, mat: MAT.tail });
  for (const x of [-0.2, 0, 0.2]) box(B, [x, top - 0.12, zb - 0.06], [0.04, 0.025, 0.02], { b: 0.005, mat: MAT.tail });
  for (const x of [-hw + 0.08, hw - 0.08]) box(B, [x, top - 0.12, zb - 0.06], [0.04, 0.025, 0.02], { b: 0.005, mat: MAT.tail });
  for (const x of [-hw + 0.1, hw - 0.1]) box(B, [x, top - 0.12, zf + 0.02], [0.04, 0.025, 0.02], { b: 0.005, mat: MAT.amber });
  // ICC rear underride guard: a bar ~0.5 m up on two posts
  box(B, [0, 0.5, zr + 0.25], [hw - 0.15, 0.06, 0.06], { b: 0.01, mat: MAT.trim });
  for (const x of [-0.7, 0.7]) box(B, [x, 0.85, zr + 0.4], [0.05, 0.33, 0.05], { b: 0.01, mat: MAT.under });
  // landing gear: two legs and the crank shaft, 2.67 m behind the kingpin
  const zl = zf - 0.91 - 2.67;
  for (const x of [-0.95, 0.95]) {
    box(B, [x, 0.72, zl], [0.07, 0.47, 0.07], { b: 0.01, mat: MAT.galv });
    box(B, [x, 0.27, zl], [0.14, 0.03, 0.14], { b: 0.01, mat: MAT.under });
  }
  box(B, [0, 0.95, zl], [0.95, 0.02, 0.02], { b: 0, mat: MAT.under });
  // tandem slider box and air tank over the axles; mud flaps behind
  const za = zr + 3.2;
  box(B, [0, 1.0, za], [0.5, 0.12, 1.5], { b: 0.01, mat: MAT.under });
  box(B, [0.35, 0.95, za + 1.9], [0.15, 0.13, 0.35], { b: 0.02, mat: MAT.under });
  for (const x of [-0.95, 0.95]) box(B, [x, 0.62, za - 1.45], [0.3, 0.3, 0.01], { b: 0, mat: MAT.rubber });
  // side skirts, from behind the landing gear to ahead of the tandem
  if (skirts) for (const x of [-hw + 0.03, hw - 0.03]) {
    const z0 = zl - 0.5, z1 = za + 1.3;
    box(B, [x, 0.73, (z0 + z1) / 2], [0.012, 0.4, (z0 - z1) / 2], { b: 0.005, mat: MAT.panel });
  }
  // conspicuity tape along the bottom rail: 0.3 m red and white
  for (const sx of [-1, 1]) for (let z = zr + 0.3, k = 0; z < zf - 0.3; z += 0.3, k++) {
    if (k % 7 === 6) continue; // gaps, as applied in practice
    box(B, [sx * (hw + 0.015), sill - 0.05, z + 0.15], [0.004, 0.025, 0.145], { b: 0, mat: k % 2 ? MAT.tape : MAT.tail });
  }
  return B;
}

// archetype -> generator (ARCH ids from cars.js); the kit covers only these, the old tube draws the rest
export const KITS = { 6: () => van53() };
