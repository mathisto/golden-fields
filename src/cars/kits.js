// Vehicle kits (overhaul, docs/research/cars/SYNTHESIS.md lead review v2): one generator per archetype, built once
// at load into a shared mesh (cars.js draws each archetype as an indirect bucket). Dimensions are the research
// numbers (05-fleet-silhouettes, 08-truck-anatomy); origin at the body's center on the ground, front at +z.
import { Builder, MAT, box, sheet, lathe, panel } from './mesh.js';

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

// Aero sleeper tractor (Cascadia / VNL / T680 / 579 class, 05 section 4.2 and 08): 8.6 m bumper to frame end,
// front axle 1.36 m back, 6.0 m wheelbase (drive tandem 6.70 and 8.02 m), raised-roof sleeper to 4.05 m ending
// 4.84 m back, cab 2.2 m wide, side fairings and extenders, fifth wheel 6.85 m back (a 1.1 m gap to a van's nose,
// AUTO: lanes 5 and 8 give 0.9-1.5 m). d is meters back from the bumper; z = L/2 - d.
export const TRACTOR = { L: 8.6, fifth: 6.85, axles: [1.36, 6.70, 8.02], r: 0.52 };
export function tractor() {
  const B = new Builder(), L = TRACTOR.L, Z = (d) => L / 2 - d, P = (pts) => pts.map(([d, y, s]) => [Z(d), y, s]);
  // hood: sloped aero nose from the bumper line up to the cowl, narrowing forward
  sheet(B, P([[0.12, 0.9], [0.05, 1.35, true], [0.3, 1.68, true], [1.0, 1.86, true], [1.98, 2.06], [1.98, 0.95]]),
    (z) => 0.86 + 0.2 * Math.min(1, Math.max(0, (Z(0.1) - z) / 1.6)), { b: 0.08 });
  // cab and raised-roof sleeper as one side profile
  sheet(B, P([[1.95, 1.0], [1.95, 2.06], [2.62, 2.96], [2.85, 3.12, true], [3.4, 3.72, true], [3.9, 4.0, true], [4.84, 4.05], [4.84, 1.0]]),
    1.12, { b: 0.07 });
  // glass: raked windshield, door windows
  const ws = (d, y) => [Z(d), y];
  for (const [d0, y0, d1, y1] of [[1.99, 2.1, 2.6, 2.93]]) {
    const [za, ya] = ws(d0, y0), [zb, yb] = ws(d1, y1);
    panel(B, [[-0.98, ya, za + 0.012], [0.98, ya, za + 0.012], [0.92, yb, zb + 0.012], [-0.92, yb, zb + 0.012]], [0, Math.sin(0.83), Math.cos(0.83)]);
  }
  for (const sx of [-1, 1]) panel(B, [[sx * 1.125, 2.12, Z(2.1)], [sx * 1.125, 2.86, Z(2.62)], [sx * 1.125, 2.86, Z(2.95)], [sx * 1.125, 2.12, Z(2.95)]], [sx, 0, 0]);
  // bumper, grille (chrome surround, dark core), headlamps
  box(B, [0, 0.62, Z(0.16)], [1.2, 0.22, 0.16], { b: 0.05, mat: MAT.trim });
  box(B, [0, 1.22, Z(0.07)], [0.55, 0.3, 0.04], { b: 0.03, mat: MAT.chrome });
  box(B, [0, 1.22, Z(0.05)], [0.48, 0.24, 0.04], { b: 0.01, mat: MAT.under });
  for (const sx of [-1, 1]) box(B, [sx * 0.8, 1.2, Z(0.16)], [0.2, 0.09, 0.08], { b: 0.03, mat: MAT.head });
  // front fenders: arches over the steer wheels
  const arch = [];
  for (let k = 0; k <= 10; k++) { const a = Math.PI * (0.95 - 0.9 * k / 10); arch.push([1.36 + Math.cos(a) * 0.62, 0.52 + Math.sin(a) * 0.62]); }
  for (let k = 10; k >= 0; k--) { const a = Math.PI * (0.95 - 0.9 * k / 10); arch.push([1.36 + Math.cos(a) * 0.74, 0.52 + Math.sin(a) * 0.74]); }
  for (const sx of [-1, 1]) sheet(B, P(arch), 0.17, { b: 0.02, x0: sx * 1.0, mat: MAT.paint });
  // steps and fuel tanks under the door, chassis fairings behind them to the drive axles, extenders behind the sleeper
  for (const sx of [-1, 1]) {
    box(B, [sx * 1.0, 0.68, Z(2.35)], [0.16, 0.26, 0.28], { b: 0.02, mat: MAT.under });
    lathe(B, [sx * 0.9, 0.74, Z(3.45)], [[0, -0.6], [0.31, -0.6], [0.33, -0.55], [0.33, 0.55], [0.31, 0.6], [0, 0.6]], { axis: 'z', seg: 18, mat: MAT.alu, cap: false });
    box(B, [sx * 1.17, 0.85, Z(5.1)], [0.03, 0.32, 1.0], { b: 0.02, mat: MAT.paint });
    box(B, [sx * 1.16, 2.65, Z(5.15)], [0.015, 1.25, 0.32], { b: 0.01, mat: MAT.paint });
    // mirror on an arm
    box(B, [sx * 1.45, 2.5, Z(2.05)], [0.05, 0.22, 0.09], { b: 0.02, mat: MAT.trim });
    box(B, [sx * 1.27, 2.35, Z(2.05)], [0.15, 0.015, 0.015], { b: 0, mat: MAT.trim });
    // mud flaps behind the drive tandem
    box(B, [sx * 0.95, 0.62, Z(8.45)], [0.3, 0.3, 0.01], { b: 0, mat: MAT.rubber });
  }
  // frame rails, fifth wheel, exhaust stack behind the cab (passenger side), the five amber roof lamps
  for (const sx of [-1, 1]) box(B, [sx * 0.43, 0.98, Z(5.0)], [0.05, 0.13, 3.6], { b: 0.01, mat: MAT.under });
  box(B, [0, 1.2, Z(TRACTOR.fifth)], [0.7, 0.07, 0.45], { b: 0.02, mat: MAT.under });
  lathe(B, [-0.95, 0, Z(5.05)], [[0.075, 1.1], [0.075, 3.9], [0.06, 4.0]], { axis: 'y', seg: 12, mat: MAT.chrome });
  for (const x of [-0.6, -0.3, 0, 0.3, 0.6]) box(B, [x, 3.17, Z(2.9)], [0.035, 0.02, 0.03], { b: 0.005, mat: MAT.amber });
  return B;
}

// archetype -> generator (ARCH ids from cars.js); the kit covers only these, the old tube draws the rest
export const KITS = { 5: () => tractor(), 6: () => van53() };
