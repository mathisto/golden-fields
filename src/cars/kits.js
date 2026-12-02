// Vehicle kits (overhaul, docs/research/cars/SYNTHESIS.md lead review v2): one generator per archetype, built once
// at load into a shared mesh (cars.js draws each archetype as an indirect bucket). Dimensions are the research
// numbers (05-fleet-silhouettes, 08-truck-anatomy); origin at the body's center on the ground, front at +z.
import { Builder, MAT, LAMP, box, lamp, sheet, lathe, panel, loft } from './mesh.js';
const FWD = [0, 0, 1], BACK = [0, 0, -1];
// side markers (lane 8, Transport Canada): amber at the front and the middle, red at the rear, on the bottom rail
// conspicuity tape across the rear (FMVSS 108 S8.2: the full width of the underride bar in red and white, and a
// white L at each upper corner), on a face at z looking back
const rearTape = (B, hw, ybar, zBar, top, z, wBar) => {
  for (let x = -wBar, k = 0; x < wBar - 0.05; x += 0.3, k++) box(B, [x + 0.15, ybar, zBar], [0.145, 0.025, 0.004], { b: 0, mat: k % 2 ? MAT.tape : MAT.tapeRed });
  for (const sx of [-1, 1]) { box(B, [sx * (hw - 0.22), top, z], [0.15, 0.025, 0.004], { b: 0, mat: MAT.tape }); box(B, [sx * (hw - 0.045), top - 0.2, z], [0.025, 0.15, 0.004], { b: 0, mat: MAT.tape }); }
};
const markers = (B, hw, y, zf, zr) => { for (const sx of [-1, 1]) for (const [z, k] of [[zf - 0.35, LAMP.amber], [(zf + zr) / 2, LAMP.amber], [zr + 0.35, LAMP.red]]) lamp(B, [sx * (hw + 0.02), y, z], [0.012, 0.03, 0.05], k, [sx, 0, 0], 0.005); };

// 53 ft dry van (Utility/Great Dane class): 16.15 x 2.59 x 4.11 m, floor ~1.2 m, flat front with 0.12 m corners,
// kingpin 0.91 m behind the nose, landing gear 2.67 m behind the pin, tandem centered 3.2 m from the rear (Canada's
// 12.5 m wheelbase cap puts it 2.8-3.6 m), ICC underride bar, side skirts on most new vans (08 top findings 3-4).
export function van53({ skirts = true, reefer = false } = {}) {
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
  for (const x of [-0.95, 0.95]) lamp(B, [x, sill - 0.05, zb - 0.03], [0.17, 0.07, 0.03], LAMP.tail, BACK);
  for (const x of [-0.2, 0, 0.2, -hw + 0.08, hw - 0.08]) lamp(B, [x, top - 0.12, zb - 0.06], [0.04, 0.025, 0.02], LAMP.red, BACK, 0.005);
  for (const x of [-hw + 0.1, hw - 0.1]) lamp(B, [x, top - 0.12, zf + 0.02], [0.04, 0.025, 0.02], LAMP.amber, FWD, 0.005);
  markers(B, hw, sill - 0.07, zf, zr);
  // ICC rear underride guard: a bar ~0.5 m up on two posts
  box(B, [0, 0.5, zr + 0.25], [hw - 0.15, 0.06, 0.06], { b: 0.01, mat: MAT.trim });
  for (const x of [-0.7, 0.7]) box(B, [x, 0.85, zr + 0.4], [0.05, 0.33, 0.05], { b: 0.01, mat: MAT.under });
  rearTape(B, hw, 0.5, zr + 0.186, top - 0.25, zb - 0.045, hw - 0.15);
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
  // reefer (05: 22% of single trailers): the refrigeration unit on the nose, flush with the roof (Thermo King /
  // Carrier class, ~2.0 x 1.8 m, 0.5 m deep), its dark grille, and the unit's fuel tank under the floor
  if (reefer) {
    box(B, [0, top - 0.88, zf + 0.25], [0.99, 0.86, 0.26], { b: 0.08, mat: MAT.panel });
    box(B, [0, top - 0.7, zf + 0.5], [0.72, 0.42, 0.012], { b: 0.005, mat: MAT.under });
    box(B, [0, top - 1.45, zf + 0.5], [0.5, 0.1, 0.012], { b: 0.005, mat: MAT.trim });
    box(B, [hw - 0.45, sill - 0.35, zl - 1.3], [0.3, 0.22, 0.55], { b: 0.05, mat: MAT.alu });
  }
  // conspicuity tape along the bottom rail: 0.3 m red and white
  for (const sx of [-1, 1]) for (let z = zr + 0.3, k = 0; z < zf - 0.3; z += 0.3, k++) {
    if (k % 7 === 6) continue; // gaps, as applied in practice
    box(B, [sx * (hw + 0.015), sill - 0.05, z + 0.15], [0.004, 0.025, 0.145], { b: 0, mat: k % 2 ? MAT.tape : MAT.tapeRed });
  }
  return B;
}

// Aero sleeper tractor (Cascadia / VNL / T680 / 579 class, 05 section 4.2 and 08; profile from the Cascadia 126 and
// 579 drawings, 11 section 4): 8.6 m bumper to frame end, front axle 1.36 m back, 6.0 m wheelbase (drive tandem 6.70
// and 8.02 m), hood edge 1.59 m, cowl and windshield base at 1.5 m, windshield top at 1.98 m, the roof fairing a long
// wedge to 4.06 m over a sleeper ending 4.84 m back (60 in raised roof), frame 0.79 to 1.06 m, cab 2.2 m wide, side fairings and extenders, fifth wheel 6.85 m back (a 1.1 m gap to a van's nose,
// AUTO: lanes 5 and 8 give 0.9-1.5 m). d is meters back from the bumper; z = L/2 - d.
export const TRACTOR = { L: 8.6, fifth: 6.85, axles: [1.36, 6.70, 8.02], r: 0.52 };
// Aero day cab (Cascadia / VNL 300 day cab, 05: about 20% of tractors): the same front, a low-roof cab ending 3.15 m
// back (579-124 BBC 3.15, 11 section 4), a 4.7 m wheelbase, no chassis fairings; the fifth wheel 5.6 m back leaves a
// wider gap than a sleeper's.
export const DAYCAB = { L: 7.3, fifth: 5.6, axles: [1.36, 5.4, 6.7], r: 0.52 };
export function tractor({ day = false } = {}) {
  const T = day ? DAYCAB : TRACTOR, back = day ? 3.15 : 4.84;
  const B = new Builder(), L = T.L, Z = (d) => L / 2 - d, P = (pts) => pts.map(([d, y, s]) => [Z(d), y, s]);
  // hood: sloped aero nose from the bumper line up to the cowl, narrowing forward
  sheet(B, P([[0.06, 0.78], [0.02, 1.45, true], [0.14, 1.59, true], [0.27, 1.71, true], [0.62, 1.83, true], [1.49, 2.06], [1.53, 2.06], [1.53, 0.95]]),
    (z) => 0.86 + 0.16 * Math.min(1, Math.max(0, (Z(0.1) - z) / 1.2)), { b: 0.08 });
  // cab and raised-roof sleeper as one side profile
  sheet(B, P(day ? [[1.5, 1.0], [1.5, 2.08], [1.98, 2.82], [2.09, 3.0, true], [3.15, 3.03], [3.15, 1.0]]
    : [[1.5, 1.0], [1.5, 2.08], [1.98, 2.82], [2.09, 3.0, true], [2.34, 3.23, true], [2.83, 3.6, true], [3.6, 3.96, true], [4.3, 4.06, true], [4.84, 4.06], [4.84, 1.0]]),
    1.02, { b: 0.07 });
  // glass: raked windshield, door windows
  const ws = (d, y) => [Z(d), y];
  for (const [d0, y0, d1, y1] of [[1.53, 2.12, 1.96, 2.78]]) {
    const [za, ya] = ws(d0, y0), [zb, yb] = ws(d1, y1);
    panel(B, [[-0.9, ya, za + 0.012], [0.9, ya, za + 0.012], [0.86, yb, zb + 0.012], [-0.86, yb, zb + 0.012]], [0, Math.sin(0.6), Math.cos(0.6)]);
  }
  for (const sx of [-1, 1]) panel(B, [[sx * 1.025, 2.12, Z(1.62)], [sx * 1.025, 2.76, Z(1.97)], [sx * 1.025, 2.76, Z(2.5)], [sx * 1.025, 2.12, Z(2.5)]], [sx, 0, 0]);
  // bumper, grille (chrome surround, dark core), headlamps
  box(B, [0, 0.62, Z(0.16)], [1.2, 0.22, 0.16], { b: 0.05, mat: MAT.trim });
  box(B, [0, 1.22, Z(0.07)], [0.55, 0.3, 0.04], { b: 0.03, mat: MAT.chrome });
  box(B, [0, 1.22, Z(0.05)], [0.48, 0.24, 0.04], { b: 0.01, mat: MAT.under });
  for (const sx of [-1, 1]) lamp(B, [sx * 0.8, 1.2, Z(0.16)], [0.2, 0.09, 0.08], LAMP.head, FWD, 0.03);
  // front fenders: arches over the steer wheels
  const arch = [];
  for (let k = 0; k <= 10; k++) { const a = Math.PI * (0.95 - 0.9 * k / 10); arch.push([1.36 + Math.cos(a) * 0.62, 0.52 + Math.sin(a) * 0.62]); }
  for (let k = 10; k >= 0; k--) { const a = Math.PI * (0.95 - 0.9 * k / 10); arch.push([1.36 + Math.cos(a) * 0.74, 0.52 + Math.sin(a) * 0.74]); }
  for (const sx of [-1, 1]) sheet(B, P(arch), 0.17, { b: 0.02, x0: sx * 1.0, mat: MAT.paint });
  // steps and fuel tanks under the door, chassis fairings behind them to the drive axles, extenders behind the sleeper
  for (const sx of [-1, 1]) {
    box(B, [sx * 0.98, 0.66, Z(2.0)], [0.16, 0.24, 0.3], { b: 0.02, mat: MAT.under });
    lathe(B, [sx * 0.9, 0.66, Z(2.95)], [[0, -0.6], [0.31, -0.6], [0.33, -0.55], [0.33, 0.55], [0.31, 0.6], [0, 0.6]], { axis: 'z', seg: 18, mat: MAT.alu, cap: false });
    if (!day) box(B, [sx * 1.17, 0.85, Z(5.1)], [0.03, 0.32, 1.0], { b: 0.02, mat: MAT.paint });
    box(B, [sx * 1.06, day ? 2.05 : 2.65, Z(back + 0.31)], [0.015, day ? 0.95 : 1.25, 0.32], { b: 0.01, mat: MAT.paint });
    // door mirror on an arm (head out to 1.53 m, 11 section 4.1) and the hood mirror
    box(B, [sx * 1.46, 2.29, Z(1.75)], [0.06, 0.25, 0.09], { b: 0.02, mat: MAT.trim });
    box(B, [sx * 1.24, 2.2, Z(1.75)], [0.2, 0.015, 0.015], { b: 0, mat: MAT.trim });
    box(B, [sx * 1.12, 1.92, Z(0.5)], [0.04, 0.1, 0.06], { b: 0.01, mat: MAT.trim });
    // mud flaps behind the drive tandem
    box(B, [sx * 0.95, 0.62, Z(L - 0.15)], [0.3, 0.3, 0.01], { b: 0, mat: MAT.rubber });
  }
  // frame rails, fifth wheel, exhaust stack behind the cab (passenger side), the five amber roof lamps
  for (const sx of [-1, 1]) box(B, [sx * 0.43, 0.925, Z((1.4 + L) / 2)], [0.05, 0.135, (L - 1.4) / 2], { b: 0.01, mat: MAT.under });
  box(B, [0, 1.2, Z(T.fifth)], [0.7, 0.07, 0.45], { b: 0.02, mat: MAT.under });
  lathe(B, [-0.95, 0, Z(back + 0.21)], [[0.075, 1.1], [0.075, 3.9], [0.06, 4.0]], { axis: 'y', seg: 12, mat: MAT.chrome });
  for (const x of [-0.6, -0.3, 0, 0.3, 0.6]) lamp(B, [x, 3.02, Z(2.03)], [0.035, 0.02, 0.03], LAMP.amber, FWD, 0.005);
  return B;
}

// Long-hood conventional (Peterbilt 389-131 from the OPENED body-builder drawing, cars lane 13 section 3; the W900L
// reads the same at range): a long level hood behind an upright chrome grille, an upright windshield (15 deg) under a
// visor with five lamps, sweeping front fenders, polished tanks, a chrome stack beside the cab; a day cab or a flat-top
// 72 in sleeper (roof 3.31 m). Owner-operators: flats, hoppers, tankers, pots
export const LONGHOOD = { L: 8.45, fifth: 6.85, axles: [0.787, 6.30, 7.68], r: 0.52 };
export function longhood({ sleeper = true } = {}) {
  const T = LONGHOOD, L = T.L, B = new Builder(), Z = (d) => L / 2 - d, P = (pts) => pts.map(([d, y, s]) => [Z(d), y, s]);
  // chrome bumper, the grille shell standing 8 cm behind it with a dark core and vertical bars
  box(B, [0, 0.72, Z(0.06)], [1.2, 0.17, 0.06], { b: 0.04, mat: MAT.chrome });
  box(B, [0, 1.455, Z(0.11)], [0.625, 0.545, 0.03], { b: 0.03, mat: MAT.chrome });
  box(B, [0, 1.455, Z(0.08)], [0.56, 0.49, 0.01], { b: 0, mat: MAT.under });
  for (let k = -7; k <= 7; k++) box(B, [k * 0.072, 1.455, Z(0.075)], [0.01, 0.49, 0.008], { b: 0, mat: MAT.chrome });
  // the hood: level (2.04 -> 2.07 m over 1.9 m), a little wider at the cowl
  sheet(B, P([[0.13, 0.95], [0.13, 2.0], [0.17, 2.04, true], [0.6, 2.05], [1.2, 2.06], [1.93, 2.07], [1.93, 0.95]]),
    (z) => 0.66 + 0.12 * Math.min(1, Math.max(0, (Z(0.13) - z) / 1.8)), { b: 0.05 });
  // the cab (2.03 m wide), and the flat-top sleeper 6 cm behind it
  sheet(B, P([[1.93, 1.06], [1.93, 2.07], [2.1, 2.7], [2.14, 2.8, true], [2.3, 2.85, true], [3.2, 2.86], [3.3, 2.84, true], [3.34, 2.75], [3.34, 1.06]]), 1.015, { b: 0.05 });
  if (sleeper) sheet(B, P([[3.4, 1.06], [3.4, 3.06], [3.47, 3.25, true], [3.6, 3.31, true], [4.85, 3.31, true], [5.0, 3.2, true], [5.0, 1.06]]), 1.015, { b: 0.05 });
  // upright windshield (two panes on a center post), door windows, the visor and its five amber lamps
  const ta = Math.tan((15 * Math.PI) / 180), n15 = [0, Math.sin((15 * Math.PI) / 180), Math.cos((15 * Math.PI) / 180)];
  for (const sx of [-1, 1]) {
    const x0 = sx * 0.03, x1 = sx * 0.95, za = Z(1.94) + 0.012, zb = Z(1.94 + 0.56 * ta) + 0.012;
    panel(B, sx > 0 ? [[x0, 2.1, za], [x1, 2.1, za], [x1, 2.66, zb], [x0, 2.66, zb]] : [[x1, 2.1, za], [x0, 2.1, za], [x0, 2.66, zb], [x1, 2.66, zb]], n15);
    panel(B, [[sx * 1.02, 2.12, Z(2.15)], [sx * 1.02, 2.66, Z(2.15)], [sx * 1.02, 2.66, Z(3.05)], [sx * 1.02, 2.12, Z(3.05)]], [sx, 0, 0]);
  }
  box(B, [0, 2.72, Z(2.01)], [0.98, 0.025, 0.12], { b: 0.01, mat: MAT.paint });
  for (const x of [-0.71, -0.225, 0, 0.225, 0.71]) lamp(B, [x, 2.77, Z(1.94)], [0.035, 0.02, 0.03], LAMP.amber, FWD, 0.005);
  // sweeping front fenders: an arch over the steer wheel (r 0.80, top 1.35 m) running back to the step at d 2.0
  const arch = [];
  for (let k = 0; k <= 12; k++) { const a = Math.PI * (0.97 - 0.82 * k / 12); arch.push([0.787 + Math.cos(a) * 0.9, 0.54 + Math.sin(a) * 0.9]); }
  arch.push([2.0, 0.68], [2.0, 0.6]);
  for (let k = 12; k >= 0; k--) { const a = Math.PI * (0.97 - 0.82 * k / 12); arch.push([0.787 + Math.cos(a) * 0.8, 0.54 + Math.sin(a) * 0.8]); }
  for (const sx of [-1, 1]) {
    sheet(B, P(arch), 0.1, { b: 0.02, x0: sx * 1.1, mat: MAT.paint });
    lamp(B, [sx * 0.96, 1.26, Z(0.2)], [0.14, 0.09, 0.06], LAMP.head, FWD, 0.03);
    lamp(B, [sx * 1.2, 1.15, Z(1.35)], [0.012, 0.03, 0.05], LAMP.amber, [sx, 0, 0], 0.005);
    // polished tanks under the doors (26 in), a step ahead of them, door mirrors on tube arms, mud flaps
    lathe(B, [sx * 0.9, 0.66, Z(2.72)], [[0, -0.6], [0.31, -0.6], [0.33, -0.55], [0.33, 0.55], [0.31, 0.6], [0, 0.6]], { axis: 'z', seg: 18, mat: MAT.chrome, cap: false });
    box(B, [sx * 1.0, 0.5, Z(2.04)], [0.14, 0.03, 0.08], { b: 0.01, mat: MAT.alu });
    box(B, [sx * 1.48, 2.38, Z(2.0)], [0.06, 0.26, 0.085], { b: 0.02, mat: MAT.trim });
    box(B, [sx * 1.25, 2.3, Z(2.0)], [0.22, 0.012, 0.012], { b: 0, mat: MAT.chrome });
    box(B, [sx * 0.95, 0.62, Z(L - 0.15)], [0.3, 0.3, 0.01], { b: 0, mat: MAT.rubber });
    // twin chrome stacks: beside the cab on a day cab, in the gap on a sleeper; air horns on the roof
    lathe(B, [sx * 1.1, 0, Z(sleeper ? 3.37 : 3.28)], [[0.1, 1.1], [0.1, 1.8], [0.065, 1.85], [0.065, sleeper ? 3.75 : 3.13]], { axis: 'y', seg: 12, mat: MAT.chrome });
    lathe(B, [sx * 0.3, 2.93, Z(2.65)], [[0.035, -0.35], [0.06, 0.35]], { axis: 'z', seg: 8, mat: MAT.chrome });
  }
  // the DPF/SCR can at the cab's front corner (passenger side), frame rails, the fifth wheel
  lathe(B, [-1.13, 0, Z(2.1)], [[0.165, 1.2], [0.165, 2.05]], { axis: 'y', seg: 14, mat: MAT.chrome });
  for (const sx of [-1, 1]) box(B, [sx * 0.43, 0.92, Z((0.5 + L) / 2)], [0.05, 0.14, (L - 0.5) / 2], { b: 0.01, mat: MAT.under });
  box(B, [0, 1.2, Z(T.fifth)], [0.7, 0.07, 0.45], { b: 0.02, mat: MAT.under });
  return B;
}

// 53 ft combo flatbed (Utility / Manac; 05: 12% of single trailers): deck 1.52 m up on two I-beams, aluminum side
// rails with stake pockets, a front bulkhead, the van's landing gear and spread-ready tandem. Loaded, it carries
// three tarped bundles strapped down (the common sight); empty, the bare deck. The record's paint is the deck.
export function flatbed({ load = true } = {}) {
  const B = new Builder();
  const L = 16.15, hw = 1.295, deck = 1.52, zf = L / 2, zr = -L / 2;
  box(B, [0, deck - 0.04, 0], [hw - 0.02, 0.04, zf], { b: 0.01, mat: MAT.deck });
  for (const sx of [-1, 1]) {
    box(B, [sx * (hw - 0.02), deck - 0.1, 0], [0.03, 0.1, zf], { b: 0.01, mat: MAT.alu });
    for (let z = zr + 0.5; z < zf - 0.3; z += 0.6) box(B, [sx * hw, deck - 0.12, z], [0.012, 0.05, 0.04], { b: 0, mat: MAT.under });
  }
  for (const sx of [-1, 1]) box(B, [sx * 0.5, deck - 0.4, 0], [0.04, 0.26, zf - 0.1], { b: 0.01, mat: MAT.under });
  box(B, [0, deck - 0.2, 0], [hw - 0.1, 0.02, zf - 0.1], { b: 0, mat: MAT.under });
  // front bulkhead (headache rack) of ribs
  for (let x = -hw + 0.1; x <= hw - 0.09; x += 0.24) box(B, [x, deck + 0.7, zf - 0.08], [0.03, 0.7, 0.03], { b: 0.005, mat: MAT.alu });
  box(B, [0, deck + 1.38, zf - 0.08], [hw - 0.05, 0.04, 0.04], { b: 0.01, mat: MAT.alu });
  if (load) {
    for (const [c, l, h] of [[zf - 2.9, 2.5, 1.25], [0.2, 2.9, 1.1], [zr + 3.0, 2.5, 1.25]]) {
      box(B, [0, deck + h / 2, c], [1.18, h / 2, l], { b: 0.08, mat: MAT.tarp });
      for (let z = c - l + 0.4; z < c + l; z += 0.9) box(B, [0, deck + h / 2, z], [1.2, h / 2 + 0.01, 0.025], { b: 0.01, mat: MAT.strap });
    }
  }
  // lamps, ICC bar, landing gear, tandem, mud flaps
  for (const x of [-0.95, 0.95]) lamp(B, [x, deck - 0.12, zr - 0.02], [0.17, 0.06, 0.03], LAMP.tail, BACK);
  for (const x of [-0.2, 0, 0.2]) lamp(B, [x, deck - 0.12, zr - 0.04], [0.04, 0.025, 0.02], LAMP.red, BACK, 0.005);
  for (const x of [-hw + 0.08, hw - 0.08]) lamp(B, [x, deck - 0.12, zf + 0.02], [0.04, 0.025, 0.02], LAMP.amber, FWD, 0.005);
  markers(B, hw, deck - 0.1, zf, zr);
  box(B, [0, 0.5, zr + 0.25], [hw - 0.15, 0.06, 0.06], { b: 0.01, mat: MAT.trim });
  for (const x of [-0.7, 0.7]) box(B, [x, 0.9, zr + 0.4], [0.05, 0.36, 0.05], { b: 0.01, mat: MAT.under });
  for (let x = -hw + 0.15, k = 0; x < hw - 0.2; x += 0.3, k++) box(B, [x + 0.15, 0.5, zr + 0.186], [0.145, 0.025, 0.004], { b: 0, mat: k % 2 ? MAT.tape : MAT.tapeRed });
  const zl = zf - 0.91 - 2.67, za = zr + 3.2;
  for (const x of [-0.95, 0.95]) {
    box(B, [x, 0.8, zl], [0.07, 0.55, 0.07], { b: 0.01, mat: MAT.galv });
    box(B, [x, 0.27, zl], [0.14, 0.03, 0.14], { b: 0.01, mat: MAT.under });
  }
  box(B, [0, 1.05, za], [0.5, 0.12, 1.5], { b: 0.01, mat: MAT.under });
  for (const x of [-0.95, 0.95]) box(B, [x, 0.62, za - 1.45], [0.3, 0.3, 0.01], { b: 0, mat: MAT.rubber });
  for (const sx of [-1, 1]) for (let z = zr + 0.3, k = 0; z < zf - 0.3; z += 0.3, k++) {
    if (k % 7 === 6) continue;
    box(B, [sx * (hw + 0.015), deck - 0.15, z + 0.15], [0.004, 0.025, 0.145], { b: 0, mat: k % 2 ? MAT.tape : MAT.tapeRed });
  }
  return B;
}

// Super B grain hoppers (research/cars/13-prairie-heavies.md section 1, Doepker OPENED): the lead's box 8.48 m on a
// frame to 11.7 m that carries the tridem (1.524 m spread) and its own fifth wheel at 10.24 m, under the pup's nose
// (a 1.3 m gap between the boxes); the pup 9.14 m on a tandem (1.245 m). 2.59 m wide; walls 1.58 to 3.48 m under a
// welded tarp hood to 3.66 m (Legacy aluminum); two V hoppers per trailer, the front one 59% of the volume, gates at
// 0.58 m. d is meters back from the trailer's nose.
export const HOPPER = { fifth: 10.24, pin: 0.457, leadAxles: [8.13, 9.65, 11.18], pupAxles: [7.24, 8.48] };
export function hopper(lead = true) {
  const B = new Builder(), L = lead ? 11.7 : 9.14, Z = (d) => L / 2 - d, hw = 1.295;
  const body = lead ? 8.48 : L, yw = 1.58, yt = 3.48;
  // hoppers: [top edge from, to, gate flat from, to]
  const hoppers = lead ? [[0.12, 4.95, 2.04, 3.03], [4.95, 8.36, 5.95, 7.36]] : [[0.12, 5.35, 2.2, 3.3], [5.35, 9.02, 7.4, 8.3]];
  sheet(B, [[Z(0), yw], [Z(body), yw], [Z(body), yt], [Z(0), yt]], hw, { b: 0.06, mat: MAT.galv });
  // top and bottom rails, side posts (Legacy's vertical ribs)
  for (const y of [yt - 0.03, yw]) box(B, [0, y, Z(body / 2)], [hw + 0.015, 0.05, body / 2 - 0.05], { b: 0.01, mat: MAT.alu });
  for (let d = 0.6; d < body - 0.3; d += 0.9) for (const sx of [-1, 1]) box(B, [sx * (hw + 0.01), (yw + yt) / 2, Z(d)], [0.012, (yt - yw) / 2 - 0.05, 0.04], { b: 0, mat: MAT.alu });
  // the tarp hood, 0.18 m over the walls
  box(B, [0, yt + 0.09, Z(body / 2)], [hw - 0.05, 0.09, body / 2 - 0.12], { b: 0.08, mat: MAT.tarp });
  // V hoppers, their gates and chute housings
  for (const [a, b, g0, g1] of hoppers) {
    sheet(B, [[Z(a), yw], [Z(b), yw], [Z(g1), 0.66], [Z(g0), 0.66]], 1.05, { b: 0.04, mat: MAT.galv });
    box(B, [0, 0.6, Z((g0 + g1) / 2)], [0.55, 0.06, (g1 - g0) / 2], { b: 0.01, mat: MAT.under });
  }
  // main beams under the box and along the lead's rear frame, landing gear behind the kingpin
  for (const sx of [-1, 1]) box(B, [sx * 0.45, 1.15, Z(L / 2)], [0.05, 0.15, L / 2 - 0.1], { b: 0.01, mat: MAT.under });
  for (const sx of [-1, 1]) {
    box(B, [sx * 0.9, 0.8, Z(1.05)], [0.07, 0.53, 0.07], { b: 0.01, mat: MAT.galv });
    box(B, [sx * 0.9, 0.27, Z(1.05)], [0.14, 0.03, 0.14], { b: 0.01, mat: MAT.under });
  }
  // ladder on the front wall, flat checkerplate fenders over the axles, full-width mud flaps behind them
  for (const sx of [-0.25, 0.25]) box(B, [sx, (yw + yt) / 2, Z(-0.03)], [0.02, (yt - yw) / 2, 0.02], { b: 0, mat: MAT.alu });
  for (let y = yw + 0.15; y < yt; y += 0.3) box(B, [0, y, Z(-0.03)], [0.25, 0.012, 0.012], { b: 0, mat: MAT.alu });
  const axles = lead ? HOPPER.leadAxles : HOPPER.pupAxles, front = axles[0], rear = axles[axles.length - 1];
  for (const sx of [-1, 1]) {
    box(B, [sx * 1.1, 1.1, Z((front + rear) / 2)], [0.2, 0.02, (rear - front) / 2 + 0.6], { b: 0, mat: MAT.alu });
    box(B, [sx * 0.95, 0.55, Z(rear + 0.62)], [0.3, 0.3, 0.01], { b: 0, mat: MAT.rubber });
  }
  if (lead) {
    // rear deck and the fifth wheel under the pup's nose; tail clusters at the frame end
    box(B, [0, 1.2, Z((body + L) / 2)], [hw - 0.1, 0.06, (L - body) / 2], { b: 0.02, mat: MAT.under });
    box(B, [0, 1.25, Z(HOPPER.fifth)], [0.7, 0.05, 0.4], { b: 0.02, mat: MAT.under });
    for (const x of [-0.95, 0.95]) lamp(B, [x, 1.0, Z(L) - 0.03], [0.17, 0.07, 0.03], LAMP.tail, BACK);
  } else {
    box(B, [0, 0.53, Z(L - 0.2)], [hw - 0.15, 0.03, 0.06], { b: 0.01, mat: MAT.trim });
    rearTape(B, hw, 0.53, Z(L) + 0.136, yt - 0.1, Z(L) - 0.005, hw - 0.15);
    for (const x of [-0.95, 0.95]) lamp(B, [x, 1.4, Z(L) - 0.03], [0.17, 0.07, 0.03], LAMP.tail, BACK);
    for (const x of [-0.2, 0, 0.2, -hw + 0.08, hw - 0.08]) lamp(B, [x, 3.4, Z(L) - 0.06], [0.04, 0.025, 0.02], LAMP.red, BACK, 0.005);
  }
  // corner clearance lamps up front on the lead; side markers, amber at the front and middle, red at the rear
  if (lead) for (const x of [-hw + 0.08, hw - 0.08]) lamp(B, [x, yt - 0.05, Z(0) + 0.02], [0.04, 0.025, 0.02], LAMP.amber, FWD, 0.005);
  for (const sx of [-1, 1]) for (const [d, k, y] of lead ? [[0.35, LAMP.amber, 1.45], [5.8, LAMP.amber, 1.45], [11.4, LAMP.red, 1.15]] : [[0.35, LAMP.amber, 1.45], [4.6, LAMP.amber, 1.45], [8.8, LAMP.red, 1.45]])
    lamp(B, [sx * (hw + 0.03), y, Z(d)], [0.012, 0.03, 0.05], k, [sx, 0, 0], 0.005);
  return B;
}

// Converter A-dolly, tandem (Strick ordering guide DOLLY-PS 8/21, OPENED): pintle eye 0.87 m up, 2.49 m ahead of the
// fifth-wheel center, fifth wheel top 1.205 m, axles 1.245 m apart under it, 2.59 m over the tires, a 1.22 m galvanized
// I-beam frame, a hinged tapered drawbar on a screw jack with a caster, 295/75R22.5 duals (r 0.507). It turns a
// 53 ft van into a Turnpike double's rear trailer. d is meters back from the eye.
export const DOLLY = { L: 3.7, fifth: 2.49, axles: [1.84, 3.09], r: 0.507 };
export function dolly() {
  const B = new Builder(), L = DOLLY.L, Z = (d) => L / 2 - d, fw = 0.61, yf = 1.205;
  // drawbar: a tapered plate from the eye to the frame's front crossmember, rising to the frame
  sheet(B, [[Z(0.12), 0.82], [Z(1.3), 0.9], [Z(1.3), 1.04], [Z(0.12), 0.92]], (z) => 0.07 + 0.53 * Math.min(1, Math.max(0, (Z(0.12) - z) / 1.18)), { b: 0.01, mat: MAT.galv });
  box(B, [0, 0.87, Z(0.06)], [0.06, 0.05, 0.08], { b: 0.02, mat: MAT.galv });
  // the lead trailer's pintle hook and its mount, drawn here (only a double's lead carries one)
  box(B, [0, 0.9, Z(-0.22)], [0.08, 0.08, 0.2], { b: 0.02, mat: MAT.under });
  box(B, [0, 1.04, Z(-0.38)], [0.14, 0.17, 0.03], { b: 0.01, mat: MAT.under });
  // screw jack with its caster, cranked up for the road
  box(B, [0.12, 0.66, Z(0.7)], [0.04, 0.22, 0.04], { b: 0.01, mat: MAT.galv });
  box(B, [0.12, 0.38, Z(0.7)], [0.04, 0.08, 0.08], { b: 0.02, mat: MAT.rubber });
  // frame: two rails, front and rear crossmembers
  for (const sx of [-1, 1]) box(B, [sx * fw, 0.97, Z(2.45)], [0.05, 0.09, 1.15], { b: 0.01, mat: MAT.galv });
  for (const d of [1.33, 3.57]) box(B, [0, 0.97, Z(d)], [fw, 0.09, 0.05], { b: 0.01, mat: MAT.galv });
  // fifth wheel on its mounting plate, the air tank ahead of it
  box(B, [0, 1.09, Z(DOLLY.fifth)], [0.5, 0.03, 0.42], { b: 0.01, mat: MAT.under });
  box(B, [0, yf - 0.04, Z(DOLLY.fifth)], [0.45, 0.04, 0.45], { b: 0.04, mat: MAT.under });
  lathe(B, [0, 0.82, Z(1.6)], [[0, 0.17], [0.55, 0.17]].map(([t, r]) => [r, t - 0.275]), { axis: 'x', seg: 10, mat: MAT.galv });
  // mud flaps behind the rear axle; tail lamps and tape on the rear crossmember
  for (const sx of [-1, 1]) box(B, [sx * 0.95, 0.55, Z(3.66)], [0.3, 0.3, 0.01], { b: 0, mat: MAT.rubber });
  for (const sx of [-1, 1]) lamp(B, [sx * 0.42, 0.97, Z(3.62) - 0.02], [0.12, 0.05, 0.02], LAMP.tail, BACK);
  for (let x = -fw + 0.1, k = 0; x < fw - 0.1; x += 0.3, k++) box(B, [x + 0.12, 0.97, Z(3.62) - 0.005], [0.12, 0.025, 0.004], { b: 0, mat: k % 2 ? MAT.tape : MAT.tapeRed });
  return B;
}

// Fuel tankers (research/cars/13-prairie-heavies.md section 4; Tremcar and MAC, OPENED, the B-train geometry DERIVED
// from the Super B envelope): a polished oval barrel 2.44 x 1.85 m with dished heads, "double tapered" (the bottom
// line drops 0.2 m toward the middle sump), a rollover rail and manway lids on top. The B-train lead keeps the
// hopper's hitch (tridem, fifth wheel at 10.24 under the pup's nose); the semi is 13.4 m on a tandem 3.1 m from its
// rear (the 12.5 m wheelbase cap). d is meters back from the trailer's nose.
export const TANK = {
  lead: { L: 11.7, pin: 0.762, barrel: [0.55, 8.95], axles: HOPPER.leadAxles },
  pup: { L: 9.2, pin: 0.457, barrel: [0.7, 8.5], axles: HOPPER.pupAxles },
  semi: { L: 13.4, pin: 0.91, barrel: [0.35, 12.45], axles: [9.68, 10.92] },
};
// an oval shell between d0 and d1: half width a, top yt, bottom yb(d), heads dished 0.3 m; normals from the surface
function barrel(B, Z, d0, d1, a, yt, yb, mat) {
  const seg = 24, head = [[0, 0], [0.04, 0.55], [0.1, 0.8], [0.18, 0.93], [0.3, 1]];
  const st = [...head.map(([dd, s]) => [d0 + dd, s]), ...[0.25, 0.5, 0.75].map((f) => [d0 + 0.3 + f * (d1 - d0 - 0.6), 1]),
    ...head.slice().reverse().map(([dd, s]) => [d1 - dd, s])];
  const P = (i, k) => {
    const [d, sc] = st[i], b0 = yb(d), c = (yt + b0) / 2, b = (yt - b0) / 2, t = (k / seg) * Math.PI * 2;
    return [Math.cos(t) * a * sc, c + Math.sin(t) * b * sc, Z(d)];
  };
  const sub = (u, w) => [u[0] - w[0], u[1] - w[1], u[2] - w[2]];
  const N = (i, k) => {
    const tz = sub(P(Math.min(st.length - 1, i + 1), k), P(Math.max(0, i - 1), k)), tr = sub(P(i, k + 1), P(i, k - 1));
    let n = [tz[1] * tr[2] - tz[2] * tr[1], tz[2] * tr[0] - tz[0] * tr[2], tz[0] * tr[1] - tz[1] * tr[0]];
    const p = P(i, k), o = [p[0], p[1] - (yt + yb(st[i][0])) / 2, i === 0 ? 1 : i === st.length - 1 ? -1 : 0];
    if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0) n = n.map((x) => -x);
    const l = Math.hypot(...n) || 1; return n.map((x) => x / l);
  };
  for (let i = 0; i + 1 < st.length; i++) for (let k = 0; k < seg; k++) {
    // the end stations collapse to a point: give them the axis normal
    const v = (ii, kk) => B.v(P(ii, kk), st[ii][1] === 0 ? [0, 0, ii === 0 ? 1 : -1] : N(ii, kk), mat);
    B.quad(v(i, k), v(i, k + 1), v(i + 1, k + 1), v(i + 1, k));
  }
}
export function tanker(kind = 'semi') {
  const T = TANK[kind], B = new Builder(), L = T.L, Z = (d) => L / 2 - d, hw = 1.22, yt = 2.95;
  const [d0, d1] = T.barrel, mid = (d0 + d1) / 2, half = (d1 - d0) / 2;
  const yb = (d) => 0.98 + 0.2 * Math.min(1, Math.abs(d - mid) / half);
  barrel(B, Z, d0, d1, hw, yt, yb, MAT.alu);
  // rollover rails and the lanyard rail along the top, manway lids every 1.3 m
  for (const sx of [-1, 1]) box(B, [sx * 0.42, yt + 0.12, Z(mid)], [0.025, 0.1, half - 0.35], { b: 0.005, mat: MAT.alu });
  for (let d = d0 + 0.9; d < d1 - 0.6; d += 1.3) lathe(B, [0, yt - 0.02, Z(d)], [[0.26, 0], [0.26, 0.1], [0, 0.12]], { axis: 'y', seg: 10, mat: MAT.alu });
  // subframe: rails under the barrel's ends (the semi's shell carries itself between), black
  const ax = T.axles, af = ax[0], ar = ax[ax.length - 1];
  const rails = kind === 'semi' ? [[0, 2.2], [af - 1.0, L]] : [[0, L]];
  for (const [r0, r1] of rails) for (const sx of [-1, 1]) box(B, [sx * 0.45, 0.95, Z((r0 + r1) / 2)], [0.06, 0.14, (r1 - r0) / 2], { b: 0.01, mat: MAT.under });
  if (kind === 'semi') for (const d of [1.2, af - 0.6]) box(B, [0, 1.0, Z(d)], [hw - 0.15, 0.1, 0.12], { b: 0.01, mat: MAT.under });
  // landing gear behind the kingpin, a ladder up the front head
  for (const sx of [-1, 1]) {
    box(B, [sx * 0.9, 0.62, Z(2.0)], [0.07, 0.36, 0.07], { b: 0.01, mat: MAT.galv });
    box(B, [sx * 0.9, 0.27, Z(2.0)], [0.14, 0.03, 0.14], { b: 0.01, mat: MAT.under });
  }
  for (const x of [-0.75, -0.45]) box(B, [x, 2.0, Z(d0 - 0.06)], [0.02, 0.95, 0.02], { b: 0, mat: MAT.alu });
  for (let y = 1.2; y < 2.95; y += 0.3) box(B, [-0.6, y, Z(d0 - 0.06)], [0.15, 0.012, 0.012], { b: 0, mat: MAT.alu });
  // flat aluminum fenders over the axles, white mud guards behind them
  for (const sx of [-1, 1]) {
    box(B, [sx * 1.12, 1.18, Z((af + ar) / 2)], [0.16, 0.02, (ar - af) / 2 + 0.62], { b: 0, mat: MAT.alu });
    box(B, [sx * 0.95, 0.55, Z(ar + 0.62)], [0.3, 0.3, 0.01], { b: 0, mat: MAT.panel });
  }
  if (kind === 'lead') {
    // rear deck and the fifth wheel under the pup's nose
    box(B, [0, 1.2, Z((d1 + L) / 2)], [hw - 0.05, 0.06, (L - d1) / 2], { b: 0.02, mat: MAT.under });
    box(B, [0, 1.25, Z(HOPPER.fifth)], [0.7, 0.05, 0.4], { b: 0.02, mat: MAT.under });
    for (const x of [-0.95, 0.95]) lamp(B, [x, 1.0, Z(L) - 0.03], [0.17, 0.07, 0.03], LAMP.tail, BACK);
  } else {
    // the pup's rear hose cabinet; bumper, tails and tape, the red ID triplet and corner lamps up on the rear head
    if (kind === 'pup') box(B, [0, 1.45, Z((d1 + L) / 2)], [hw - 0.02, 0.42, (L - d1) / 2], { b: 0.03, mat: MAT.alu });
    box(B, [0, 0.62, Z(L - 0.15)], [hw, 0.08, 0.1], { b: 0.02, mat: MAT.alu });
    rearTape(B, hw, 0.62, Z(L) + 0.045, -10, Z(L) + 0.04, hw - 0.1);
    for (const x of [-0.9, 0.9]) lamp(B, [x, 0.95, Z(L) - 0.02], [0.17, 0.07, 0.03], LAMP.tail, BACK);
    const zr = Z(kind === 'pup' ? L : d1) - 0.03;
    for (const x of [-0.2, 0, 0.2]) lamp(B, [x, 2.75, zr], [0.04, 0.025, 0.02], LAMP.red, BACK, 0.005);
    for (const x of [-0.85, 0.85]) lamp(B, [x, 2.45, zr], [0.04, 0.025, 0.02], LAMP.red, BACK, 0.005);
  }
  if (kind !== 'pup') for (const x of [-0.85, 0.85]) lamp(B, [x, 2.45, Z(d0) + 0.03], [0.04, 0.025, 0.02], LAMP.amber, FWD, 0.005);
  // side markers: amber at the barrel's front and middle (on its widest line), red at the fender's rear edge
  for (const sx of [-1, 1]) {
    for (const d of [d0 + 0.5, mid]) lamp(B, [sx * (hw + 0.01), (yt + yb(d)) / 2, Z(d)], [0.012, 0.03, 0.05], LAMP.amber, [sx, 0, 0], 0.005);
    lamp(B, [sx * 1.29, 1.15, Z(ar + 0.55)], [0.012, 0.03, 0.05], LAMP.red, [sx, 0, 0], 0.005);
  }
  return B;
}

// Livestock pot (13 section 5, Wilson Silverstar class, SNIPPET dimensions): a 53 ft x 102 in aluminum box to 4.11 m
// whose middle drops into a belly 0.45 m off the road (nose floor 1.30 to d 3.05, belly 3.55 to 10.45, rear floor
// 1.25 from 10.95), on a spread tandem 3.2 m apart (axles at 11.66 and 14.86, the 12.5 m wheelbase cap). The skin is
// rows of dark air slots between formed posts every 21 in; a ramp gate at the rear. d is meters back from the nose.
export const POT = { L: 16.15, pin: 0.76, axles: [11.66, 14.86] };
export function pot() {
  const B = new Builder(), L = POT.L, Z = (d) => L / 2 - d, hw = 1.295, top = 4.11;
  const floor = [[0, 3.05, 1.3], [3.55, 10.45, 0.45], [10.95, L, 1.25]]; // [d from, to, floor y]
  sheet(B, [[Z(0), 1.3], [Z(0), 3.96], [Z(0.15), top, true], [Z(L - 0.12), top, true], [Z(L), 3.99], [Z(L), 1.25],
    [Z(10.95), 1.25], [Z(10.45), 0.45], [Z(3.55), 0.45], [Z(3.05), 1.3]], hw, { b: 0.05, mat: MAT.alu });
  // air slots: dark rows on every section, between a solid bottom band and the top rail; formed posts over them
  for (const [a, b, yf] of floor) for (let y = yf + 0.32; y < top - 0.3; y += 0.24) for (const sx of [-1, 1])
    box(B, [sx * (hw + 0.004), y, Z((a + b) / 2)], [0.004, 0.035, (b - a) / 2 - 0.25], { b: 0, mat: MAT.under });
  for (let d = 0.3; d < L - 0.2; d += 0.533) {
    const yf = floor.find(([a, b]) => d < b + 0.25)[2];
    for (const sx of [-1, 1]) box(B, [sx * (hw + 0.012), (yf + 0.2 + top - 0.2) / 2, Z(d)], [0.008, (top - yf - 0.4) / 2, 0.022], { b: 0, mat: MAT.alu });
  }
  for (const sx of [-1, 1]) box(B, [sx * (hw + 0.01), top - 0.1, Z(L / 2)], [0.012, 0.08, L / 2 - 0.1], { b: 0.005, mat: MAT.alu });
  // rear frame rails over the tandem, landing gear under the nose, the gate's hinge seam and latch bars
  for (const sx of [-1, 1]) box(B, [sx * 0.45, 1.05, Z((10.95 + L) / 2)], [0.06, 0.15, (L - 10.95) / 2 - 0.05], { b: 0.01, mat: MAT.under });
  for (const sx of [-1, 1]) {
    box(B, [sx * 0.9, 0.8, Z(2.4)], [0.07, 0.5, 0.07], { b: 0.01, mat: MAT.galv });
    box(B, [sx * 0.9, 0.27, Z(2.4)], [0.14, 0.03, 0.14], { b: 0.01, mat: MAT.under });
  }
  box(B, [0, 2.62, Z(L) - 0.01], [hw - 0.05, 0.012, 0.01], { b: 0, mat: MAT.under });
  for (const x of [-0.7, 0.7]) box(B, [x, 2.0, Z(L) - 0.02], [0.03, 0.55, 0.02], { b: 0, mat: MAT.chrome });
  // fenders over the spread axles, mud flaps behind each
  for (const sx of [-1, 1]) for (const d of POT.axles) box(B, [sx * 0.95, 0.55, Z(d + 0.65)], [0.3, 0.3, 0.01], { b: 0, mat: MAT.rubber });
  // ICC bar, tape, tails on the rear sill; the red ID triplet and corner lamps up top; amber front corners
  box(B, [0, 0.5, Z(L - 0.25)], [hw - 0.15, 0.06, 0.06], { b: 0.01, mat: MAT.trim });
  for (const x of [-0.7, 0.7]) box(B, [x, 0.85, Z(L - 0.4)], [0.05, 0.33, 0.05], { b: 0.01, mat: MAT.under });
  rearTape(B, hw, 0.5, Z(L - 0.186), top - 0.25, Z(L) - 0.005, hw - 0.15);
  for (const x of [-0.95, 0.95]) lamp(B, [x, 1.12, Z(L) - 0.03], [0.17, 0.07, 0.03], LAMP.tail, BACK);
  for (const x of [-0.2, 0, 0.2, -hw + 0.08, hw - 0.08]) lamp(B, [x, top - 0.12, Z(L) - 0.03], [0.04, 0.025, 0.02], LAMP.red, BACK, 0.005);
  for (const x of [-hw + 0.1, hw - 0.1]) lamp(B, [x, top - 0.12, Z(0) + 0.02], [0.04, 0.025, 0.02], LAMP.amber, FWD, 0.005);
  for (const sx of [-1, 1]) for (const [d, k, y] of [[0.35, LAMP.amber, 1.45], [7.0, LAMP.amber, 0.6], [L - 0.35, LAMP.red, 1.4]])
    lamp(B, [sx * (hw + 0.02), y, Z(d)], [0.012, 0.03, 0.05], k, [sx, 0, 0], 0.005);
  return B;
}

// Tandem straight grain truck (13 section 2; dealer listings, SNIPPET, the cab heights from the M2 106 and 365/367,
// OPENED): a short-hood day cab (BBC 2.69, roof 2.86) and a 20 ft grain box 2.59 wide from d 2.95 to 9.05, floor 1.35
// on the hoist subframe, rim 3.0 (66 in sides), a roll tarp, the hoist hump at the headboard, a three-piece end gate.
// Steer axle 1.05, drive tandem 6.02 and 7.39 (1.37 m). The cab takes the paint; the box is galvanized.
export const GRAIN = { L: 9.1, axles: [1.05, 6.02, 7.39], r: 0.527 };
export function grainTruck() {
  const B = new Builder(), L = GRAIN.L, Z = (d) => L / 2 - d, hw = 1.295, yf = 1.35, rim = 3.0, d0 = 2.95, d1 = 9.05;
  // bumper, grille, the short sloped hood and its fenders over the steer wheels
  box(B, [0, 0.7, Z(0.07)], [1.18, 0.15, 0.07], { b: 0.03, mat: MAT.chrome });
  sheet(B, [[Z(0.1), 0.92], [Z(0.1), 1.5], [Z(0.3), 1.62, true], [Z(1.0), 1.7], [Z(1.38), 1.74], [Z(1.38), 0.92]], 0.6, { b: 0.06 });
  box(B, [0, 1.2, Z(0.08)], [0.48, 0.26, 0.02], { b: 0.01, mat: MAT.trim });
  for (let y = 1.0; y < 1.45; y += 0.07) box(B, [0, y, Z(0.06)], [0.46, 0.01, 0.01], { b: 0, mat: MAT.chrome });
  for (const sx of [-1, 1]) {
    sheet(B, [[Z(0.18), 1.08], [Z(0.25), 1.3, true], [Z(0.7), 1.4], [Z(1.7), 1.36], [Z(1.7), 1.12], [Z(1.62), 1.1]], 0.27, { b: 0.04, x0: sx * 0.86 });
    lamp(B, [sx * 0.85, 1.22, Z(0.2) + 0.02], [0.12, 0.07, 0.03], LAMP.head, FWD, 0.02);
    lamp(B, [sx * 1.08, 1.25, Z(0.3) + 0.02], [0.04, 0.03, 0.02], LAMP.amber, FWD, 0.005);
  }
  // day cab: windshield about 25 deg from vertical, side glass, mirrors on arms
  sheet(B, [[Z(1.36), 1.06], [Z(1.36), 1.76], [Z(1.79), 2.8], [Z(1.88), 2.86, true], [Z(2.55), 2.86, true], [Z(2.69), 2.78], [Z(2.69), 1.06]], 1.1, { b: 0.08 });
  for (const sx of [-1, 1]) panel(B, [[sx * 0.06, 1.86, Z(1.41) + 0.012], [sx * 0.98, 1.86, Z(1.41) + 0.012], [sx * 0.98, 2.68, Z(1.75) + 0.012], [sx * 0.06, 2.68, Z(1.75) + 0.012]], [0, 0.42, 0.91]);
  for (const sx of [-1, 1]) {
    box(B, [sx * 1.103, 2.27, Z(2.2)], [0.004, 0.38, 0.33], { b: 0, mat: MAT.glass });
    box(B, [sx * 1.25, 2.3, Z(1.55)], [0.03, 0.2, 0.06], { b: 0.01, mat: MAT.trim });
    box(B, [sx * 1.17, 2.12, Z(1.55)], [0.08, 0.015, 0.015], { b: 0, mat: MAT.chrome });
  }
  for (const x of [-0.2, 0, 0.2]) lamp(B, [x, 2.88, Z(1.95)], [0.04, 0.02, 0.03], LAMP.amber, FWD, 0.005);
  // frame rails, fuel tank under the cab, the stack behind it
  for (const sx of [-1, 1]) box(B, [sx * 0.45, 0.93, Z(4.75)], [0.05, 0.13, 4.25], { b: 0.01, mat: MAT.under });
  box(B, [1.0, 0.72, Z(2.3)], [0.2, 0.25, 0.4], { b: 0.12, mat: MAT.alu });
  lathe(B, [-0.95, 0, Z(2.78)], [[0.065, 1.1], [0.065, 3.25]], { axis: 'y', seg: 10, mat: MAT.chrome });
  // the grain box on its hoist subframe: walls with posts, a top rail, the headboard and its tarp roll, the end gate
  box(B, [0, 1.2, Z((d0 + d1) / 2)], [0.6, 0.14, (d1 - d0) / 2], { b: 0.01, mat: MAT.under });
  box(B, [0, (yf + rim) / 2, Z((d0 + d1) / 2)], [hw, (rim - yf) / 2, (d1 - d0) / 2], { b: 0.03, mat: MAT.galv });
  box(B, [0, rim + 0.04, Z((d0 + d1) / 2)], [hw - 0.06, 0.03, (d1 - d0) / 2 - 0.05], { b: 0.02, mat: MAT.tarp });
  for (let d = d0 + 0.6; d < d1 - 0.3; d += 0.61) for (const sx of [-1, 1]) box(B, [sx * (hw + 0.012), (yf + rim) / 2, Z(d)], [0.012, (rim - yf) / 2, 0.035], { b: 0, mat: MAT.galv });
  for (const sx of [-1, 1]) box(B, [sx * (hw + 0.015), rim - 0.05, Z((d0 + d1) / 2)], [0.015, 0.05, (d1 - d0) / 2], { b: 0, mat: MAT.galv });
  box(B, [0, rim + 0.08, Z(d0 + 0.1)], [hw - 0.02, 0.15, 0.1], { b: 0.03, mat: MAT.galv });
  lathe(B, [0, rim + 0.12, Z(d1 - 0.12)], [[0.07, -hw + 0.05], [0.07, hw - 0.05]], { axis: 'x', seg: 8, mat: MAT.tarp });
  lathe(B, [0, yf, Z(d0 - 0.15)], [[0.1, 0], [0.1, 0.55], [0.05, 0.6]], { axis: 'y', seg: 10, mat: MAT.under });
  box(B, [0, (yf + rim) / 2, Z(d1) - 0.03], [hw - 0.03, (rim - yf) / 2 - 0.03, 0.025], { b: 0.01, mat: MAT.galv });
  for (const y of [yf + 0.55, yf + 1.1]) box(B, [0, y, Z(d1) - 0.056], [hw - 0.05, 0.012, 0.004], { b: 0, mat: MAT.under });
  // fenders over the tandem, mud flaps, rear guard, tails, tape, the rear red ID and corner lamps on the gate top
  for (const sx of [-1, 1]) {
    box(B, [sx * 1.08, 1.15, Z(6.7)], [0.2, 0.02, 1.32], { b: 0, mat: MAT.under });
    box(B, [sx * 0.95, 0.55, Z(8.0)], [0.3, 0.3, 0.01], { b: 0, mat: MAT.rubber });
  }
  box(B, [0, 0.55, Z(d1 - 0.1)], [hw - 0.15, 0.06, 0.06], { b: 0.01, mat: MAT.trim });
  rearTape(B, hw, 0.55, Z(d1 - 0.1) - 0.064, rim - 0.2, Z(d1) - 0.06, hw - 0.15);
  for (const x of [-0.95, 0.95]) lamp(B, [x, 1.1, Z(d1) - 0.03], [0.15, 0.07, 0.03], LAMP.tail, BACK);
  for (const x of [-0.2, 0, 0.2, -hw + 0.08, hw - 0.08]) lamp(B, [x, rim - 0.08, Z(d1) - 0.06], [0.04, 0.025, 0.02], LAMP.red, BACK, 0.005);
  for (const x of [-hw + 0.08, hw - 0.08]) lamp(B, [x, rim - 0.08, Z(d0) + 0.02], [0.04, 0.025, 0.02], LAMP.amber, FWD, 0.005);
  for (const sx of [-1, 1]) for (const [d, k] of [[d0 + 0.3, LAMP.amber], [(d0 + d1) / 2, LAMP.amber], [d1 - 0.3, LAMP.red]])
    lamp(B, [sx * (hw + 0.02), yf + 0.12, Z(d)], [0.012, 0.03, 0.05], k, [sx, 0, 0], 0.005);
  return B;
}

// Dumps (research/cars/14-prairie-dumps.md). End dump semi, tandem 8.15 m or tridem 10.36 m (sections 3.1-3.4,
// lengths SNIPPET, heights DERIVED): an aluminum tub 2.59 wide, floor 1.47, rim 2.78, on 17 in beams (0.93-1.37), a
// black roll tarp on 0.46 m hoops, the swing gate standing 0.2 m over the rim, the hoist housing at the nose; kingpin
// 0.41. d is meters back from the nose.
export const ENDDUMP = { tandem: { L: 8.15, axles: [6.25, 7.49] }, tridem: { L: 10.36, axles: [6.65, 8.17, 9.70] }, pin: 0.41 };
export function endDump(kind = 'tandem') {
  const T = ENDDUMP[kind], B = new Builder(), L = T.L, Z = (d) => L / 2 - d, hw = 1.295, yf = 1.47, rim = 2.78, dg = L - 0.16;
  sheet(B, [[Z(0), yf], [Z(0), rim - 0.05], [Z(0.15), rim, true], [Z(dg), rim], [Z(dg), yf]], hw, { b: 0.08, mat: MAT.panel });
  for (const sx of [-1, 1]) box(B, [sx * (hw + 0.01), rim - 0.04, Z(dg / 2)], [0.015, 0.05, dg / 2 - 0.1], { b: 0.005, mat: MAT.alu });
  // the tarp on its hoops, sloped to the rim at both ends
  sheet(B, [[Z(0.3), rim], [Z(0.8), rim + 0.46, true], [Z(dg - 0.5), rim + 0.46, true], [Z(dg - 0.1), rim]], hw - 0.08, { b: 0.06, mat: MAT.tarp });
  // the gate, 0.2 m over the rim, leaning back 6 degrees, its hooks
  sheet(B, [[Z(dg), yf], [Z(dg), rim + 0.2], [Z(L), rim + 0.2], [Z(L - 0.02), yf]], hw, { b: 0.03, mat: MAT.panel });
  for (const sx of [-1, 1]) box(B, [sx * (hw + 0.02), rim - 0.3, Z(dg - 0.05)], [0.02, 0.12, 0.05], { b: 0, mat: MAT.under });
  // beams, the gooseneck, the hoist housing, landing gear
  for (const sx of [-1, 1]) box(B, [sx * 0.5, 1.15, Z(L / 2)], [0.05, 0.22, L / 2 - 0.1], { b: 0.01, mat: MAT.alu });
  box(B, [0, 1.35, Z(0.6)], [0.8, 0.12, 0.6], { b: 0.02, mat: MAT.under });
  box(B, [0, 1.2, Z(0.9)], [0.3, 0.26, 0.33], { b: 0.04, mat: MAT.under });
  for (const sx of [-1, 1]) {
    box(B, [sx * 0.85, 0.65, Z(1.85)], [0.07, 0.4, 0.07], { b: 0.01, mat: MAT.galv });
    box(B, [sx * 0.85, 0.27, Z(1.85)], [0.14, 0.03, 0.14], { b: 0.01, mat: MAT.under });
  }
  // ladder up the front wall
  for (const x of [-0.95, -0.65]) box(B, [x, (yf + rim) / 2, Z(0) + 0.03], [0.02, (rim - yf) / 2, 0.02], { b: 0, mat: MAT.alu });
  for (let y = yf + 0.2; y < rim; y += 0.3) box(B, [-0.8, y, Z(0) + 0.03], [0.15, 0.012, 0.012], { b: 0, mat: MAT.alu });
  // poly fenders over the axle group, flaps behind, the impact guard and tape, lamps
  const ax = T.axles, af = ax[0], ar = ax[ax.length - 1];
  for (const sx of [-1, 1]) {
    box(B, [sx * 1.1, 1.15, Z((af + ar) / 2)], [0.2, 0.03, (ar - af) / 2 + 0.6], { b: 0.02, mat: MAT.under });
    box(B, [sx * 0.95, 0.55, Z(ar + 0.6)], [0.3, 0.3, 0.01], { b: 0, mat: MAT.rubber });
  }
  box(B, [0, 0.5, Z(L - 0.05)], [hw - 0.15, 0.06, 0.06], { b: 0.01, mat: MAT.trim });
  rearTape(B, hw, 0.5, Z(L - 0.05) - 0.064, -10, Z(L) - 0.03, hw - 0.15);
  for (const x of [-0.95, 0.95]) lamp(B, [x, 1.0, Z(L) - 0.02], [0.15, 0.07, 0.03], LAMP.tail, BACK);
  for (const x of [-0.2, 0, 0.2, -1.22, 1.22]) lamp(B, [x, rim + 0.14, Z(L) - 0.04], [0.04, 0.025, 0.02], LAMP.red, BACK, 0.005);
  for (const x of [-1.22, 1.22]) lamp(B, [x, rim - 0.06, Z(0) + 0.02], [0.04, 0.025, 0.02], LAMP.amber, FWD, 0.005);
  for (const sx of [-1, 1]) for (const [d, k] of kind === 'tridem' ? [[0.35, LAMP.amber], [5.2, LAMP.amber], [L - 0.25, LAMP.red]] : [[0.35, LAMP.amber], [L - 0.25, LAMP.red]])
    lamp(B, [sx * (hw + 0.02), yf - 0.27, Z(d)], [0.012, 0.03, 0.05], k, [sx, 0, 0], 0.005);
  for (const sx of [-1, 1]) for (let z = Z(L - 0.3), k = 0; z < Z(0.3); z += 0.3, k++) if (k % 7 !== 6)
    box(B, [sx * (hw + 0.012), yf - 0.15, z + 0.15], [0.004, 0.025, 0.145], { b: 0, mat: k % 2 ? MAT.tape : MAT.tapeRed });
  return B;
}
// Bottom (belly) dump, the Manac tandem traced from its drawing (14 section 4, OPENED and MEASURED): 12.72 m, a 4.88 m
// box to 3.04 m in the middle with its hopper down to a gate 0.45 m off the road, triangular trusses rising from the
// 1.40 m deck to the box at both ends, axles at 10.30 and 11.54 (24.5 in, r 0.55), kingpin 0.457.
export const BELLY = { L: 12.72, pin: 0.457, axles: [10.30, 11.54], r: 0.55 };
export function bellyDump() {
  const B = new Builder(), L = BELLY.L, Z = (d) => L / 2 - d, hw = 1.295, yd = 1.4;
  const bar = (d0, y0, d1, y1, x0, t = 0.09) => { // a truss member: a thin plate along a segment of the side view
    const dz = Z(d1) - Z(d0), dy = y1 - y0, l = Math.hypot(dz, dy), nz = (-dy / l) * t / 2, ny = (dz / l) * t / 2;
    sheet(B, [[Z(d0) + nz, y0 + ny], [Z(d1) + nz, y1 + ny], [Z(d1) - nz, y1 - ny], [Z(d0) - nz, y0 - ny]], 0.05, { b: 0.01, x0, mat: MAT.panel });
  };
  // deck rails along the whole length; the box and its hopper; the bang boards on the rim
  for (const sx of [-1, 1]) box(B, [sx * (hw - 0.08), yd - 0.08, Z(6.3)], [0.07, 0.08, 5.9], { b: 0.01, mat: MAT.panel });
  sheet(B, [[Z(3.36), yd], [Z(3.36), 2.95], [Z(8.24), 2.95], [Z(8.24), yd]], hw, { b: 0.04, mat: MAT.panel });
  sheet(B, [[Z(3.36), yd], [Z(4.27), 0.45], [Z(7.33), 0.45], [Z(8.24), yd]], 1.0, { b: 0.04, mat: MAT.panel });
  box(B, [0, 0.47, Z(5.8)], [0.6, 0.04, 1.4], { b: 0.01, mat: MAT.under });
  box(B, [0, 3.0, Z(5.8)], [hw + 0.01, 0.06, 2.45], { b: 0.01, mat: MAT.under });
  // trusses each side: chords from the deck up to the box, four diagonals under each
  for (const sx of [-1, 1]) {
    const x0 = sx * (hw - 0.06);
    bar(0.6, 1.45, 3.36, 2.95, x0); bar(12.2, 1.45, 8.24, 2.95, x0);
    for (const [a, b] of [[0.6, 3.36], [12.2, 8.24]]) for (let i = 1; i <= 4; i++) {
      const f0 = (i - 1) / 4, f1 = i / 4, dA = a + (b - a) * f0, dB = a + (b - a) * f1;
      const yA = 1.45 + 1.5 * f0, yB = 1.45 + 1.5 * f1;
      if (i % 2) bar(dA, yd, dB, yB, x0, 0.07); else bar(dA, yA, dB, yd, x0, 0.07);
    }
  }
  // the coupler plate, landing gear, the pushblock, fenders and flaps
  box(B, [0, 1.3, Z(0.45)], [0.8, 0.1, 0.45], { b: 0.02, mat: MAT.under });
  for (const sx of [-1, 1]) {
    box(B, [sx * 0.85, 0.75, Z(2.2)], [0.07, 0.5, 0.07], { b: 0.01, mat: MAT.galv });
    box(B, [sx * 0.85, 0.27, Z(2.2)], [0.14, 0.03, 0.14], { b: 0.01, mat: MAT.under });
    box(B, [sx * 1.1, 1.22, Z(10.92)], [0.2, 0.02, 1.3], { b: 0, mat: MAT.alu });
    box(B, [sx * 0.95, 0.55, Z(12.15)], [0.3, 0.3, 0.01], { b: 0, mat: MAT.rubber });
  }
  sheet(B, [[Z(12.2), yd], [Z(L), 1.2], [Z(L), 0.8], [Z(12.2), 0.9]], hw - 0.3, { b: 0.03, mat: MAT.under });
  rearTape(B, hw - 0.3, 1.0, Z(L) - 0.004, -10, Z(L) - 0.004, hw - 0.4);
  for (const x of [-0.85, 0.85]) lamp(B, [x, 1.28, Z(L) - 0.02], [0.15, 0.07, 0.03], LAMP.tail, BACK);
  for (const x of [-0.2, 0, 0.2]) lamp(B, [x, 1.38, Z(12.2) - 0.03], [0.04, 0.025, 0.02], LAMP.red, BACK, 0.005);
  for (const x of [-1.22, 1.22]) lamp(B, [x, 2.95, Z(3.36) + 0.02], [0.04, 0.025, 0.02], LAMP.amber, FWD, 0.005);
  for (const sx of [-1, 1]) for (const [d, k] of [[0.5, LAMP.amber], [6.3, LAMP.amber], [12.4, LAMP.red]])
    lamp(B, [sx * (hw + 0.01), 1.25, Z(d)], [0.012, 0.03, 0.05], k, [sx, 0, 0], 0.005);
  return B;
}

// Travel trailer, bumper pull (05 RV row; rvshare / Camping World dimension guides, SNIPPET): 8.0 m coupler to
// bumper, a 6.8 m (22 ft) box 2.44 m wide, roof 3.05 m plus the A/C, a rounded front cap with its window, a tandem
// just behind the box center, the A-frame tongue with twin propane bottles. The door and awning are on the curb side
// (-x; +x is the left of a body heading +z).
export const RV = { L: 8.0, box: 1.2, axles: [4.75, 5.55], r: 0.33 };
export function rv() {
  const B = new Builder(), L = RV.L, Z = (d) => L / 2 - d, hw = 1.22, d0 = RV.box, yb = 0.56, yt = 3.05;
  const [a0, a1] = RV.axles, wl = RV.r + 0.12;
  sheet(B, [[Z(d0), yb], [Z(d0), 2.15, true], [Z(d0 + 0.2), 2.7, true], [Z(d0 + 0.55), 2.98, true], [Z(d0 + 0.9), yt],
    [Z(L - 0.08), yt, true], [Z(L), yt - 0.1, true], [Z(L), yb], [Z(a1 + wl), yb], [Z(a1 + wl - 0.1), 0.86], [Z(a0 - wl + 0.1), 0.86], [Z(a0 - wl), yb]],
    hw, { b: 0.08, mat: MAT.paint });
  box(B, [0, (yb + 0.86) / 2, Z((a0 + a1) / 2)], [0.9, (0.86 - yb) / 2, wl + (a1 - a0) / 2 - 0.05], { b: 0, mat: MAT.under }); // wheel-well liner
  // the graphic: a dark band low on each side and a thin one under the roof line
  for (const sx of [-1, 1]) {
    box(B, [sx * (hw + 0.004), 1.05, Z((d0 + 0.4 + a0 - wl) / 2)], [0.006, 0.12, (a0 - wl - d0 - 0.4) / 2], { b: 0, mat: MAT.trim });
    box(B, [sx * (hw + 0.004), 2.78, Z((d0 + 0.9 + L - 0.15) / 2)], [0.006, 0.035, (L - 0.15 - d0 - 0.9) / 2], { b: 0, mat: MAT.trim });
  }
  // windows: the front cap, two each side, the door and its window on the curb side, a rear window
  panel(B, [[-0.8, 2.25, Z(d0 + 0.08)], [0.8, 2.25, Z(d0 + 0.08)], [0.8, 2.62, Z(d0 + 0.24)], [-0.8, 2.62, Z(d0 + 0.24)]], [0, 0.4, 1], { mat: MAT.glass });
  for (const sx of [-1, 1]) for (const [d, l] of [[d0 + 1.2, 0.55], [L - 1.0, 0.45]]) box(B, [sx * (hw + 0.006), 2.15, Z(d)], [0.008, 0.32, l], { b: 0.01, mat: MAT.glass });
  box(B, [hw + 0.006, 2.2, Z(d0 + 3.2)], [0.008, 0.28, 0.7], { b: 0.01, mat: MAT.glass });
  box(B, [-hw - 0.006, 1.45, Z(d0 + 2.4)], [0.01, 0.95, 0.33], { b: 0.01, mat: MAT.panel });
  box(B, [-hw - 0.014, 2.0, Z(d0 + 2.4)], [0.008, 0.22, 0.18], { b: 0.01, mat: MAT.glass });
  box(B, [-hw - 0.02, 0.45, Z(d0 + 2.4)], [0.12, 0.03, 0.3], { b: 0.01, mat: MAT.alu });
  box(B, [-hw - 0.06, 2.88, Z((d0 + 1.0 + L - 1.4) / 2)], [0.06, 0.06, (L - 1.4 - d0 - 1.0) / 2], { b: 0.03, mat: MAT.trim });
  box(B, [0, 2.0, Z(L) - 0.006], [0.45, 0.22, 0.008], { b: 0.01, mat: MAT.glass });
  // roof: the A/C shroud and two vents
  box(B, [0, yt + 0.12, Z(d0 + 2.9)], [0.38, 0.12, 0.5], { b: 0.08, mat: MAT.panel });
  for (const d of [d0 + 1.3, L - 1.3]) box(B, [0.3, yt + 0.05, Z(d)], [0.22, 0.05, 0.22], { b: 0.02, mat: MAT.panel });
  // frame and belly, rear bumper (the sewer hose tube) with tail lamps
  for (const sx of [-1, 1]) box(B, [sx * 0.85, yb - 0.08, Z((d0 + L) / 2)], [0.04, 0.08, (L - d0) / 2 - 0.05], { b: 0.01, mat: MAT.under });
  box(B, [0, yb + 0.02, Z((d0 + L) / 2)], [hw - 0.05, 0.03, (L - d0) / 2 - 0.05], { b: 0.01, mat: MAT.under });
  box(B, [0, yb - 0.05, Z(L) + 0.06], [hw - 0.05, 0.05, 0.05], { b: 0.01, mat: MAT.alu });
  for (const sx of [-1, 1]) lamp(B, [sx * (hw - 0.2), 0.8, Z(L) - 0.01], [0.13, 0.06, 0.02], LAMP.tail, BACK);
  for (const sx of [-1, 1]) lamp(B, [sx * (hw + 0.01), 0.95, Z((a0 + a1) / 2)], [0.012, 0.03, 0.03], LAMP.amber, [sx, 0, 0], 0);
  // tongue: two rails converging on the coupler, the jack, two propane bottles and their cover, safety chains
  for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6; box(B, [sx * 0.55 * t, 0.5, Z(0.1 + (d0 - 0.1) * t)], [0.045, 0.06, (d0 - 0.1) / 12 + 0.02], { b: 0.01, mat: MAT.under }); }
  box(B, [0, 0.5, Z(0.1)], [0.06, 0.06, 0.12], { b: 0.02, mat: MAT.under });
  lathe(B, [0, 0.25, Z(0.55)], [[0.035, 0], [0.035, 0.6]], { axis: 'y', seg: 8, mat: MAT.alu });
  for (const sx of [-1, 1]) lathe(B, [sx * 0.19, 0.56, Z(0.85)], [[0.12, 0], [0.16, 0.08], [0.16, 0.45], [0.1, 0.56], [0.04, 0.6]], { axis: 'y', seg: 12, mat: MAT.panel });
  box(B, [0, 1.12, Z(0.85)], [0.38, 0.06, 0.22], { b: 0.04, mat: MAT.trim });
  return B;
}

// Light vehicles as station lofts (05 section 5, lane 6 6.4). Lines are [d, value] pairs, d meters back from the
// front bumper: yr roof/hood top, ybl beltline, ysh shoulder, yb bottom, w body half width, wr greenhouse half
// width at the roof; side and top list the d ranges with side glass and top glass (windshield, backlight); bed
// ranges get a dark top (a pickup box); creases are hard breaks (cowl, windshield top, deck). Numbers are lane 5
// proportions; the sedan, crossover and pickup are lane 11's drawing points (11-profile-points.md).
export const LIGHT = {
  // sedan: the Accord drawing (11 section 3, MEASURED) scaled to a Civic / Camry middle, 4.75 m
  0: { L: 4.75, r: 0.33, axles: [0.976, 3.68],
    yr: [[0, 0.55], [0.067, 0.74], [0.22, 0.83], [0.48, 0.9], [0.81, 0.95], [1.19, 0.99], [1.33, 0.98], [1.72, 1.2], [2.02, 1.35], [2.28, 1.41],
      [2.62, 1.43], [2.98, 1.42], [3.35, 1.38], [3.54, 1.34], [3.89, 1.22], [4.29, 1.06], [4.54, 1.03], [4.67, 1.02], [4.7, 0.93], [4.75, 0.62]],
    ybl: [[0, 0.53], [0.067, 0.71], [0.22, 0.8], [0.48, 0.87], [0.81, 0.92], [1.19, 0.96], [1.33, 0.96], [2.0, 1.0], [3.5, 1.03], [4.29, 1.03], [4.67, 1.0], [4.7, 0.9], [4.75, 0.6]],
    ysh: [[0, 0.45], [0.2, 0.65], [1.2, 0.8], [4.5, 0.86], [4.75, 0.55]],
    yb: [[0, 0.33], [0.12, 0.24], [0.47, 0.19], [1.5, 0.18], [4.4, 0.25], [4.66, 0.32], [4.75, 0.42]],
    w: [[0, 0.3], [0.06, 0.46], [0.1, 0.55], [0.18, 0.67], [0.26, 0.76], [0.42, 0.83], [0.58, 0.88], [0.78, 0.905], [1.15, 0.91], [4.5, 0.91], [4.75, 0.62]],
    wr: [[0, 0.3], [0.5, 0.72], [1.33, 0.76], [2.1, 0.66], [3.4, 0.64], [3.9, 0.72], [4.3, 0.8], [4.75, 0.55]],
    side: [[1.55, 2.5], [2.66, 3.5]], top: [[1.33, 2.27], [3.55, 4.28]], creases: [1.33, 2.28, 3.54, 4.29] },
  // compact crossover: the CR-V drawing remapped to RAV4 dimensions (11 section 2.5), 4.6 m; a beltline shoulder
  1: { L: 4.6, r: 0.36, axles: [0.91, 3.6],
    yr: [[0, 0.8], [0.03, 0.9], [0.15, 1.0], [0.56, 1.11], [1.0, 1.16], [1.16, 1.15], [1.65, 1.45], [1.84, 1.55], [1.98, 1.6], [2.23, 1.65],
      [2.42, 1.67], [2.68, 1.68], [3.23, 1.67], [3.77, 1.64], [3.89, 1.67], [3.97, 1.62], [4.29, 1.58], [4.45, 1.31], [4.56, 1.19], [4.6, 1.12]],
    ybl: [[0, 0.77], [0.03, 0.87], [0.15, 0.97], [0.56, 1.08], [1.0, 1.13], [1.16, 1.13], [2.0, 1.155], [3.4, 1.17], [4.0, 1.22], [4.45, 1.22], [4.56, 1.16], [4.6, 1.08]],
    ysh: [[0, 0.6], [0.2, 0.85], [1.2, 1.0], [4.4, 1.05], [4.6, 0.8]],
    yb: [[0, 0.41], [0.06, 0.31], [0.3, 0.23], [0.5, 0.21], [1.5, 0.27], [3.3, 0.27], [4.1, 0.33], [4.6, 0.38]],
    w: [[0, 0.3], [0.03, 0.37], [0.05, 0.48], [0.09, 0.62], [0.15, 0.7], [0.21, 0.78], [0.28, 0.84], [0.35, 0.88], [0.49, 0.91], [0.62, 0.925], [0.7, 0.93], [4.35, 0.93], [4.6, 0.68]],
    wr: [[0, 0.5], [0.5, 0.74], [1.16, 0.78], [2.2, 0.64], [3.9, 0.63], [4.45, 0.66], [4.6, 0.6]],
    side: [[1.3, 2.45], [2.55, 3.45], [3.55, 4.3]], top: [[1.16, 2.21], [4.3, 4.54]], creases: [1.16, 2.23, 3.97, 4.45] },
  // crew-cab pickup: the Silverado drawing remapped to F-150 SuperCrew 5.5 ft numbers (11 section 1): the cowl at
  // 1.36 m (not 2.05), a near-vertical fascia, 0.999 flares over a 0.975 body, the cab back at 3.95, the bed rail 1.36
  2: { L: 5.89, r: 0.4, gh: 0.38, axles: [0.95, 4.64], bed: [[3.97, 5.84]],
    yr: [[0, 1.05], [0.07, 1.13], [0.15, 1.24], [0.28, 1.3], [0.47, 1.35], [0.68, 1.37], [1.22, 1.41], [1.36, 1.4], [1.86, 1.71], [2.18, 1.9],
      [2.21, 1.91], [3.83, 1.9], [3.95, 1.83], [3.96, 1.36], [5.82, 1.36], [5.87, 1.38], [5.89, 1.15]],
    ybl: [[0, 1.02], [0.07, 1.1], [0.15, 1.21], [0.28, 1.27], [0.47, 1.32], [0.68, 1.33], [5.89, 1.34]],
    ysh: [[0, 0.9], [0.2, 1.1], [5.7, 1.15], [5.89, 1.0]],
    yb: [[0, 0.45], [0.1, 0.41], [0.28, 0.34], [0.4, 0.3], [0.65, 0.3], [1.55, 0.38], [4.2, 0.38], [5.14, 0.36], [5.5, 0.41], [5.89, 0.45]],
    w: [[0, 0.6], [0.1, 0.7], [0.19, 0.8], [0.27, 0.9], [0.36, 0.96], [0.45, 0.99], [0.9, 0.975], [1.6, 0.975], [1.75, 0.999], [1.9, 0.975],
      [4.1, 0.975], [5.24, 0.935], [5.41, 0.999], [5.58, 0.999], [5.74, 0.975], [5.89, 0.975]],
    wr: [[0, 0.75], [0.5, 0.9], [1.36, 0.9], [2.2, 0.76], [3.9, 0.76], [3.96, 0.95], [5.89, 0.95]],
    side: [[1.95, 2.95], [3.05, 3.85]], top: [[1.36, 2.18]], creases: [1.36, 2.21, 3.95, 3.96, 5.82] },
  // minivan: Toyota Sienna (research/cars/12-van-profiles.md section 4): L, width and wheelbase are Toyota's press
  // numbers; profile, belt, glass and widths MEASURED off a scaled drawing (+-0.02 m); roof 1.76 with rails
  3: { L: 5.17, r: 0.365, axles: [0.96, 4.02],
    yr: [[0, 0.55], [0.04, 0.9], [0.1, 0.97], [0.2, 1.03], [0.3, 1.065], [0.5, 1.12], [0.7, 1.15], [0.9, 1.167], [1.0, 1.173], [1.2, 1.27], [1.4, 1.386],
      [1.6, 1.49], [1.85, 1.59], [2.0, 1.66], [2.4, 1.71], [2.8, 1.74], [3.0, 1.76], [3.8, 1.76], [4.2, 1.74], [4.4, 1.74], [4.85, 1.62], [5.05, 1.25],
      [5.08, 1.15], [5.12, 0.7], [5.17, 0.42]],
    ybl: [[0, 0.5], [0.04, 0.87], [0.1, 0.94], [0.3, 1.035], [0.6, 1.1], [1.0, 1.14], [1.4, 1.1], [1.76, 1.12], [2.45, 1.16], [3.5, 1.19], [4.5, 1.2],
      [4.85, 1.19], [5.05, 1.17], [5.12, 0.68], [5.17, 0.4]],
    ysh: [[0, 0.35], [0.2, 0.7], [1.0, 0.8], [4.8, 0.8], [5.17, 0.38]],
    yb: [[0, 0.31], [0.1, 0.22], [0.5, 0.17], [0.7, 0.18], [1.5, 0.22], [4.5, 0.22], [4.7, 0.25], [5.0, 0.29], [5.17, 0.32]],
    w: [[0, 0.3], [0.05, 0.6], [0.1, 0.7], [0.2, 0.83], [0.3, 0.9], [0.4, 0.94], [0.5, 0.96], [0.7, 0.98], [1.0, 0.99], [3.0, 0.985], [4.0, 0.995],
      [4.5, 0.98], [4.8, 0.92], [5.0, 0.85], [5.1, 0.62], [5.17, 0.3]],
    wr: [[0, 0.5], [0.5, 0.78], [1.0, 0.8], [1.85, 0.72], [2.4, 0.7], [4.5, 0.7], [4.9, 0.64], [5.1, 0.5], [5.17, 0.45]],
    side: [[1.5, 2.45], [2.62, 3.5], [3.8, 4.56]], top: [[1.0, 1.85], [4.85, 5.05]], creases: [1.0, 1.85, 4.85, 5.05],
    hl: [0.67, 0.9], tl: [0.54, 1.02] },
  // cargo van: Ford Transit 148 in wheelbase, medium roof (12 section 3): L, axles, width and height from Ford's 2025
  // spec sheet; the profile MEASURED off a scaled drawing; the box tumbles in from 1.03 at the belt to 0.78 at the roof
  4: { L: 5.98, r: 0.365, gh: 0.36, axles: [1.02, 4.77],
    yr: [[0, 0.69], [0.03, 0.75], [0.06, 0.88], [0.08, 1.01], [0.12, 1.14], [0.2, 1.245], [0.4, 1.33], [0.6, 1.39], [0.8, 1.42], [1.0, 1.59],
      [1.2, 1.77], [1.4, 1.95], [1.6, 2.13], [1.8, 2.3], [2.0, 2.41], [2.2, 2.485], [2.4, 2.535], [2.6, 2.56], [2.8, 2.573], [5.7, 2.573],
      [5.78, 2.56], [5.83, 2.5], [5.86, 1.9], [5.9, 1.3], [5.94, 0.8], [5.98, 0.45]],
    ybl: [[0, 0.66], [0.03, 0.72], [0.06, 0.85], [0.08, 0.98], [0.12, 1.1], [0.2, 1.21], [0.4, 1.3], [0.6, 1.36], [0.8, 1.39], [1.3, 1.27], [2.2, 1.4], [2.35, 1.2], [3.5, 1.19], [5.9, 1.17]],
    ysh: [[0, 0.5], [0.2, 0.7], [0.9, 0.74], [5.9, 0.8], [5.98, 0.6]],
    yb: [[0, 0.45], [0.06, 0.365], [0.2, 0.31], [0.4, 0.285], [0.55, 0.277], [4.3, 0.27], [5.38, 0.316], [5.98, 0.376]],
    w: [[0, 0.3], [0.02, 0.4], [0.05, 0.63], [0.1, 0.71], [0.15, 0.78], [0.2, 0.83], [0.3, 0.92], [0.4, 0.96], [0.5, 0.99], [0.7, 1.014], [0.9, 1.032],
      [1.5, 1.019], [4.0, 1.019], [5.0, 1.032], [5.5, 1.019], [5.8, 1.011], [5.9, 0.954], [5.98, 0.9]],
    wr: [[0, 0.5], [0.5, 0.82], [1.0, 0.84], [1.6, 0.8], [2.6, 0.78], [5.7, 0.78], [5.98, 0.7]],
    side: [[1.3, 2.2]], top: [[0.8, 1.6]], creases: [0.8, 1.6, 2.8, 5.7, 5.83],
    hl: [0.83, 1.09], tl: [0.9, 1.08] },
};
const lin = (t, d) => {
  if (d <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) if (d <= t[i][0]) { const [a, va] = t[i - 1], [b, vb] = t[i]; return va + ((vb - va) * (d - a)) / (b - a || 1); }
  return t[t.length - 1][1];
};
const inR = (rs = [], d) => rs.some(([a, b]) => d >= a && d <= b);
export function lightVehicle(sp) {
  const B = new Builder(), L = sp.L, Z = (d) => L / 2 - d;
  // stations: every 0.1 m, every 0.05 m over the arches, plus the creases
  const ds = new Set(sp.creases);
  for (let d = 0; d < L; d += 0.1) ds.add(+d.toFixed(3));
  for (const a of sp.axles) for (let d = a - sp.r - 0.12; d <= a + sp.r + 0.12; d += 0.05) ds.add(+d.toFixed(3));
  ds.add(L);
  const st = [...ds].filter((d) => d >= 0 && d <= L).sort((a, b) => a - b).map((d) => {
    let yb = lin(sp.yb, d);
    for (const a of sp.axles) { const ra = sp.r + 0.06, dz = d - a; if (Math.abs(dz) < ra) yb = Math.max(yb, sp.r + Math.sqrt(ra * ra - dz * dz)); }
    const bed = inR(sp.bed, d);
    return { z: Z(d), yb, ysh: lin(sp.ysh, d), ybl: lin(sp.ybl, d), yr: lin(sp.yr, d), w: lin(sp.w, d), wr: lin(sp.wr, d),
      side: inR(sp.side, d), top: inR(sp.top, d), bed, crease: sp.creases.includes(d) };
  });
  loft(B, st);
  // wheel tubs: the loft leaves each arch open, so the far side's canola showed through above the tires; a dark
  // liner across the body inside the tires closes it
  for (const a of sp.axles) {
    const ra = sp.r + 0.06;
    box(B, [0, sp.r + ra / 2, Z(a)], [lin(sp.w, a) - 0.26, ra / 2, ra], { b: 0.02, mat: MAT.under });
  }
  // lamps, grille, mirrors
  // measured lamp centers (hl, tl: [lateral, height]) where a drawing gave them; each sits on the nose or tail where
  // the plan reaches its lateral, so a round nose sets it back instead of pulling it inward
  const w0 = lin(sp.w, 0.1), wL = lin(sp.w, L - 0.1);
  const [hx, yh] = sp.hl ?? [w0 - 0.2, lin(sp.ybl, 0.1) - 0.1], [tx, yt] = sp.tl ?? [wL - 0.14, lin(sp.ybl, L - 0.1) - 0.08];
  let dh = 0.07, dt = L - 0.05;
  if (sp.hl) { dh = 0; while (dh < 1 && lin(sp.w, dh) < hx + 0.09) dh += 0.01; dh = Math.max(0.03, dh - 0.03); }
  if (sp.tl) { dt = L; while (dt > L - 1 && lin(sp.w, dt) < tx + 0.08) dt -= 0.01; dt = Math.min(L - 0.03, dt + 0.03); }
  for (const sx of [-1, 1]) {
    lamp(B, [sx * hx, yh, Z(dh)], [0.17, 0.05, 0.06], LAMP.head, FWD, 0.02);
    lamp(B, [sx * tx, yt, Z(dt)], [0.15, 0.06, 0.05], LAMP.tail, BACK, 0.02);
    const dm = sp.side[0][0] + 0.05, wm = lin(sp.w, dm);
    box(B, [sx * (wm + 0.09), lin(sp.ybl, dm) + 0.08, Z(dm)], [0.09, 0.06, 0.05], { b: 0.02, mat: MAT.paint });
  }
  // grille between the lamps (gh tall, hanging from lamp tops), a lower intake, and a plate
  const gh = sp.gh ?? 0.12, yb0 = lin(sp.yb, 0.1);
  // the grille sits where the plan is as wide as it (a round nose is narrow at its tip)
  let dg = 0.03; while (dg < 0.5 && lin(sp.w, dg) < hx - 0.15) dg += 0.01;
  box(B, [0, yh + 0.05 - gh / 2, Z(dg)], [hx - 0.2, gh / 2, 0.05], { b: 0.01, mat: MAT.trim });
  box(B, [0, yb0 + 0.12, Z(0.06)], [w0 * 0.5, 0.05, 0.04], { b: 0.01, mat: MAT.trim });
  box(B, [0, yb0 + 0.2, Z(0.0)], [0.15, 0.075, 0.01], { b: 0.003, mat: MAT.tape });
  box(B, [0, yt - 0.18, Z(L - 0.02)], [0.15, 0.075, 0.01], { b: 0.003, mat: MAT.tape });
  return B;
}

// archetype -> generator (ARCH ids from cars.js); the kit covers only these, the old tube draws the rest
export const KITS = { 0: () => lightVehicle(LIGHT[0]), 1: () => lightVehicle(LIGHT[1]), 2: () => lightVehicle(LIGHT[2]),
  3: () => lightVehicle(LIGHT[3]), 4: () => lightVehicle(LIGHT[4]), 5: () => tractor(), 6: () => van53(), 7: () => hopper(true), 8: () => rv(), 9: () => hopper(false),
  10: () => van53({ reefer: true }), 11: () => tractor({ day: true }), 12: () => flatbed(), 13: () => flatbed({ load: false }), 14: () => longhood(), 15: () => longhood({ sleeper: false }), 16: () => dolly(), 17: () => tanker('lead'), 18: () => tanker('pup'), 19: () => tanker('semi'), 20: () => pot(), 21: () => grainTruck(), 22: () => endDump('tandem'), 23: () => endDump('tridem'), 24: () => bellyDump() };
