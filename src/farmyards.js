// Farmyards (docs/research/landcover/02-farmyards-lines.md): the lived-in prairie. One yard on ~1 quarter in 10
// (yards.js yardOfCpu), a 170 m lot in a corner of the quarter:
//   shelterbelt  three rows along the lot's two outer sides, 5 m apart (PFRA farmstead rules): spruce 18 m outside,
//                a deciduous row (poplar, elm, maple) 14 m, caragana 4.5 m inside; lumpy tops from noise
//   bins         a row of 4-7 galvanized hopper bins (18-27 ft, roof 30-35 deg), one or two big flat-bottom bins
//   buildings    a house, a quonset (arch shed, galvanized), a colored machine shed
// A kit of instanced shapes (box, gable roof, lathe bin, half-cylinder, hedge), each placed from CPU records
// refreshed when the camera crosses a 200 m cell. Everything sits on the ground field.
import * as THREE from 'three/webgpu';
import { poolUniforms } from './nightpool.js';
import { Q } from './landcover.js';
import { yardOfCpu, townCpu, TOWN_SPACING, TOWN_HALF } from './yards.js';
import { valleyClearCpu } from './valley.js';
import { groundYcpu, terrainKey } from './road.js';
import { unit2 } from './noise.js';
import { createYardKit } from './yardkit.js';
import { createYardShadow } from './yardshadow.js';

export function createFarmyards(u, groundH) {
  poolUniforms(u);
  const group = new THREE.Group();
  const { kinds, put, roofOn } = createYardKit(u, group);
  const shadow = createYardShadow(u, groundH, group);
  const { cast } = shadow;

  // asphalt roofs, visible albedo (buildings research 3.1, LBNL: dark shingle 0.05-0.10 aged): charcoal (the common one),
  // brown, weathered gray, dark green. They were 0.16-0.22, twice a dark shingle
  const ROOFS = [[0.065, 0.065, 0.07], [0.065, 0.065, 0.07], [0.1, 0.085, 0.07], [0.14, 0.135, 0.13], [0.07, 0.085, 0.07]];
  const roofOf = (h) => ROOFS[Math.floor(h * ROOFS.length)];
  // a house of one prairie type (buildings research 1.2) at (x, z), turned by yaw (0: ridge along x); r(k) is the
  // building's own hash. Types: 0 post-war bungalow, 1 homestead 1.5-storey (steep, a dormer), 2 foursquare (2.5
  // storeys, hip, a center dormer, a full-width porch), 3 ranch with a garage wing, 4 single-wide mobile home. The
  // silhouette is the cue that survives to 2 km; every house had been one 12 x 9 m box with a 28 deg gable
  const HOUSE_TYPES = [0.35, 0.25, 0.12, 0.15, 0.13]; // per yard, of yards with a house (our design, research 1.2)
  const houseType = (h) => { let a = 0; for (let k = 0; k < HOUSE_TYPES.length; k++) { a += HOUSE_TYPES[k]; if (h < a) return k; } return 0; };
  const house = (x, z, yaw, type, wc, rc, r, p, wm = -1, rm = 0) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const L = (dx, dz) => [x + dx * c + dz * s, z + dz * c - dx * s]; // house-local (x along the ridge) -> world
    const at = (name, dx, dz, a, sx, sy, sz, rgb, metal, yOff, ax = 0) => { const [wx, wz] = L(dx, dz); put(name, wx, wz, yaw + a, sx, sy, sz, rgb, metal, ax, yOff, p); };
    const roof = (dx, dz, a, sx, sy, sz, eave, over = 0.3, rgb = rc) => { const [wx, wz] = L(dx, dz); roofOn(wx, wz, yaw + a, sx, sy, sz, rgb, rm, eave, p, wc, wm, over); };
    // concrete steps to the front door (the shader puts it on the +z long wall at doorAt, 0.55 m up): a landing and a step
    const steps = (W, D) => { const dx = Math.floor(W * 0.18 / 3.2 + 0.5) * 3.2, g = [0.28, 0.27, 0.25];
      at('box', dx, D / 2 + 0.45, 0, 1.4, 0.55, 0.9, g, 0, 0, 1); at('box', dx, D / 2 + 1.07, 0, 1.4, 0.28, 0.36, g, 0, 0, 1); };
    const sh = (dx, dz, a, hx, hz, h, rise, over) => { const [wx, wz] = L(dx, dz); cast(wx, wz, yaw + a, hx, hz, h, 0, rise, 0, over, p); };
    // a chimney stands from the wall plate (inside the attic) up through the roof, so it meets the slope wherever it
    // is (1.2 m from its top it had floated over the lower side of every slope)
    const chimney = (dx, dz, top, base) => at('chimney', dx, dz, 0, 0.6, top - base, 0.6, [0.3, 0.12, 0.07], 0, base);
    if (type === 1) { // 1.5-storey: 7.3 x 9.5, the walls to 3.4 m, a 45 deg roof, a gable dormer on the front slope
      const W = 9.5 + 1.5 * r(1), D = 7.3, wall = 3.4, rise = D / 2;
      at('box', 0, 0, 0, W, wall, D, wc, wm, 0, 1); steps(W, D);
      roof(0, 0, 0, W, rise, D, wall);
      at('box', -W * 0.15, D * 0.18, 0, 2.2, rise * 0.62, 2.4, wc, wm, wall, 2); // the dormer's cheeks and face
      roof(-W * 0.15, D * 0.18, Math.PI / 2, 2.4, 1.0, 2.2, wall + rise * 0.62, 0.15);
      chimney(W * 0.3, 0, wall + rise + 0.6, wall);
      sh(0, 0, 0, W / 2, D / 2, wall, rise, 0.3);
    } else if (type === 2) { // foursquare: 8 x 8, walls to 6.6 m, a 30 deg hip, a center dormer, a porch across the front
      const W = 8 + 0.6 * r(1), wall = 6.6, rise = W / 2 * 0.58;
      at('box', 0, 0, 0, W, wall, W, wc, wm, 0);
      const [hx, hz] = L(0, 0); put('hip', hx, hz, yaw, W + 1.0, rise, W + 1.0, rc, 0, 0, wall, p);
      at('box', 0, W * 0.22, 0, 2.2, rise * 0.55, 2.0, wc, wm, wall, 2);
      roof(0, W * 0.22, Math.PI / 2, 2.0, 0.9, 2.2, wall + rise * 0.55, 0.15);
      at('box', 0, W / 2 + 1.2, 0, W, 0.18, 2.4, [0.3, 0.29, 0.27], 0, 2.7); // the porch roof
      at('box', 0, W / 2 + 1.2, 0, W, 0.45, 2.4, [0.28, 0.27, 0.25], 0, 0); // and its deck
      for (const px of [-W / 2 + 0.2, -W / 6, W / 6, W / 2 - 0.2]) at('leg', px, W / 2 + 2.25, 0, 0.14, 2.3, 0.14, [0.85, 0.84, 0.8], 0, 0.45);
      chimney(W * 0.25, -W * 0.2, wall + rise + 0.3, wall);
      sh(0, 0, 0, W / 2, W / 2, wall, rise, 0.5);
    } else if (type === 3) { // ranch: 15 x 9, low walls and a 17 deg roof, a garage wing set back with its own lower roof
      const W = 14 + 3 * r(1), D = 9, wall = 3.0;
      at('box', 0, 0, 0, W, wall, D, wc, wm, 0, 1); steps(W, D);
      roof(0, 0, 0, W, D / 2 * 0.3, D, wall, 0.55);
      at('box', W / 2 + 3.4, -1, 0, 6.8, 2.8, 7, wc, -1.2, 0, 2);
      roof(W / 2 + 3.4, -1, Math.PI / 2, 7, 3.4 * 0.3, 6.8, 2.8, 0.45);
      chimney(-W * 0.2, 0, wall + D / 2 * 0.3 + 0.7, wall);
      sh(0, 0, 0, W / 2, D / 2, wall, D / 2 * 0.3, 0.55); sh(W / 2 + 3.4, -1, Math.PI / 2, 3.5, 3.4, 2.8, 3.4 * 0.3, 0.45);
    } else if (type === 4) { // single-wide: 4.9 x 20, a near-flat metal roof, white with a stripe, skirting
      const W = 18 + 4 * r(1), D = 4.9;
      at('box', 0, 0, 0, W, 2.9, D, [0.86, 0.86, 0.84], -1, 0, 1); steps(W, D);
      roof(0, 0, 0, W, 0.25, D, 2.9, 0.15, [0.6, 0.6, 0.6]);
      at('box', 0, 0, 0, W + 0.02, 0.18, D + 0.02, [0.45, 0.2, 0.15].map((v) => v + 0.2 * r(2)), 0, 2.2); // the stripe
      sh(0, 0, 0, W / 2, D / 2, 2.9, 0.25, 0.15);
    } else { // bungalow: 8 x 11, walls 3.1 (2.5 m and the foundation), a 22 deg gable
      const W = 10 + 2.5 * r(1), D = 7.6 + r(2), wall = 3.1;
      at('box', 0, 0, 0, W, wall, D, wc, wm, 0, 1); steps(W, D);
      roof(0, 0, 0, W, D / 2 * 0.4, D, wall, 0.4);
      chimney(W * 0.25, D * 0.15, wall + D / 2 * 0.4 + 0.5, wall);
      sh(0, 0, 0, W / 2, D / 2, wall, D / 2 * 0.4, 0.4);
    }
  };

  let key = '';
  const stats = { yards: 0 };
  function follow(camera, p) {
    group.visible = p.farmyards > 0.5 || p.rail > 0.5;
    const cx = Math.round(camera.position.x / 200) * 200, cz = Math.round(camera.position.z / 200) * 200;
    const k = [cx, cz, terrainKey(p), p.farmDensity, p.farmyards].join('|');
    if (k === key) return;
    key = k;
    for (const kd of Object.values(kinds)) kd.n = 0;
    shadow.reset();
    const R = 6000;
    const q0 = Math.floor((cx - R) / Q), q1 = Math.floor((cx + R) / Q);
    const r0 = Math.floor((cz - R) / Q), r1 = Math.floor((cz + R) / Q);
    let yards = 0;
    const near = stats.houses = [];
    const legs = stats.legs = []; // the bucket elevators (x, z, head height)
    if (p.farmyards > 0.5) for (let qi = q0; qi <= q1; qi++) for (let qj = r0; qj <= r1; qj++) {
      const y = yardOfCpu(p, qi, qj);
      if (!y) continue;
      if (Math.hypot(y.ox - cx, y.oz - cz) > R) continue;
      yards++;
      const rnd = (n) => unit2(y.id % 1000003, n, 7);
      // lot-local (a, b) meters inward from the outer corner -> world
      const W = (a, b) => [y.ox + y.sx * a, y.oz + y.sz * b];
      // shelterbelts along the two outer sides: spruce outside, deciduous, caragana inside
      // a shelterbelt seen whole is mostly shadowed interior foliage: dark, like the bluffs
      const rows = [[3, 16 + 4 * rnd(1), [0.035, 0.06, 0.035]], [9, 12 + 3 * rnd(2), [0.07, 0.1, 0.045]], [15, 4.5, [0.1, 0.13, 0.06]]];
      // house with a gable roof
      const houseC = [[0.82, 0.8, 0.74], [0.78, 0.74, 0.62], [0.6, 0.66, 0.7], [0.85, 0.85, 0.85]][Math.floor(rnd(3) * 4)];
      // the yard's age (buildings research 1.2): ~15% abandoned (the house left standing, boards gone gray), and on ~30%
      // of the lived-in ones the old homestead house still stands beside the new
      const nearest = (i, x, z) => { const d = Math.hypot(x - cx, z - cz); if (!(d > (near[i]?.[2] ?? Infinity))) near[i] = [Math.round(x), Math.round(z), Math.round(d)]; };
      const oldC = () => (rnd(42) < 0.6 ? [0.42, 0.4, 0.36] : [0.7, 0.69, 0.65]);
      const ruin = (x, z) => { nearest(6, x, z); house(x, z, rnd(43) < 0.5 ? 0 : Math.PI / 2, rnd(44) < 0.7 ? 1 : 0, oldC(), [0.12, 0.11, 0.1], (k) => rnd(45 + k), p, -3, 0.12); };
      let [x, z] = W(58, 62);
      if (rnd(40) < 0.15) ruin(x, z);
      else {
        const ht = houseType(rnd(10));
        nearest(ht, x, z);
        house(x, z, rnd(11) < 0.5 ? 0 : Math.PI / 2, ht, houseC, roofOf(rnd(12)), (k) => rnd(20 + k), p);
        if (rnd(41) < 0.3) ruin(...W(30, 42));
      }
      // an old barn on ~45% of yards (buildings research 4.3): 10-12 m x 18-26 m, eave 5 m, a gambrel roof to ~9.5 m in
      // steel; barn red (most), white, or unpainted gray boards, its long axis along z so the doors are in its ends
      if (rnd(30) < 0.45) {
        const bw = 10 + 2 * rnd(31), bl = 18 + 8 * rnd(32), over = 0.35;
        const bc = rnd(33) < 0.7 ? [0.27, 0.07, 0.05] : rnd(34) < 0.4 ? [0.8, 0.79, 0.75] : [0.42, 0.4, 0.36];
        [x, z] = W(27, 70); // (south of the lane at b = 93)
        nearest(5, x, z);
        // (the end walls fill the roof's whole profile: past the side walls they hide between the soffit and the roof)
        put('box', x, z, 0, bw, 4.8, bl, bc, -2, 2, 0, p);
        put('gambrel', x, z, Math.PI / 2, bl + 2 * over, 4.5, bw + 2 * over, [0.45, 0.45, 0.46], 0.5, over, 4.8, p);
        put('gambrelEnd', x, z, Math.PI / 2, bl, 4.5, bw + 2 * over, bc, -2, 4.8, 4.8, p);
        cast(x, z, Math.PI / 2, bl / 2, bw / 2, 4.8, 0, 4.5, 0, over, p);
      }
      // quonset: arch shed, galvanized
      [x, z] = W(110, 55);
      const qw = 14 + 6 * rnd(4);
      const qL = 30 + 20 * rnd(5);
      put('quonset', x, z, 0, qL, qw * 0.5, qw * 0.5, [0.25, 0.26, 0.26], 0.6, 0, 0, p); // (dull, weathered galvanizing: at 1 the sky made it a glossy white tube)
      cast(x, z, 0, qL / 2, qw * 0.5, qw * 0.5, 2, 0, 0, 0, p);
      // machine shed: colored steel with a low gable roof
      const shedC = [[0.45, 0.09, 0.07], [0.2, 0.34, 0.2], [0.82, 0.82, 0.8], [0.55, 0.56, 0.57], [0.2, 0.3, 0.45]][Math.floor(rnd(6) * 5)];
      [x, z] = W(60, 118);
      put('box', x, z, Math.PI / 2, 30, 5.5, 18, shedC, 0.3, 1, 0, p);
      roofOn(x, z, Math.PI / 2, 30, 2.2, 18, [0.5, 0.5, 0.5], 0.5, 5.5, p, shedC, 0.3);
      cast(x, z, Math.PI / 2, 15, 9, 5.5, 0, 2.2, 0, 0.3, p);
      // a row of hopper bins and one or two big flat-bottom bins
      const nb = 4 + Math.floor(rnd(7) * 4);
      const dia = [5.5, 7.3, 8.2][Math.floor(rnd(8) * 3)];
      const caps = []; // each bin's fill cap (x, z, height), for the leg's spouts
      for (let i = 0; i < nb; i++) {
        [x, z] = W(100 + i * (dia + 2.2), 120);
        caps.push([x, z, groundYcpu(p, x, z) + 1.6 + dia * 0.6 + dia / 2 * 0.62]);
        put('bin', x, z, 0, dia / 2, dia * 0.6, dia / 2, [0.29, 0.3, 0.31], 1, 0, 1.6, p);
        cast(x, z, 0, dia / 2, dia / 2, 1.6 + dia * 0.6 + dia / 2 * 0.31, 1, 0, 0.9, 0, p); // (the hopper's cone as a cylinder from 0.9 m)
        // the hopper: a galvanized cone on four (six on the big ones) steel legs, the spout ~0.3 m up (a dark box stood in for it)
        put('hopper', x, z, 0, dia / 2, 1.6, dia / 2, [0.28, 0.285, 0.29], 1, 0, 0, p);
        const nl = dia > 7 ? 6 : 4;
        for (let l = 0; l < nl; l++) {
          const a = (l / nl) * Math.PI * 2 + 0.4, lr = dia / 2 * 0.86;
          put('leg', x + Math.cos(a) * lr, z + Math.sin(a) * lr, a, 0.14, 1.7, 0.14, [0.35, 0.36, 0.37], 1, 0, -0.1, p);
        }
      }
      // a grain auger left leaning on one of the hopper bins, its spout at the fill cap, ~30 deg up from an intake
      // ~0.6 m off the ground, on a wheeled A-frame a third of the way up (the long diagonal by every bin row)
      {
        const ib = Math.floor(rnd(11) * nb), [bx, bz] = W(100 + ib * (dia + 2.2), 120);
        const top = groundYcpu(p, bx, bz) + 1.6 + dia * 0.6 + dia / 2 * 0.62 * 0.85;
        const run0 = (top - groundYcpu(p, bx, bz) - 0.6) / Math.tan(0.52) + dia / 2 * 0.15;
        const fx = bx, fz = bz - y.sz * run0, fy = groundYcpu(p, fx, fz) + 0.6;
        const h = top - fy, run = run0 - dia / 2 * 0.15, ang = Math.atan2(h, run), len = Math.hypot(h, run) + 0.8;
        const yaw = -y.sz * Math.PI / 2, gal = [0.28, 0.285, 0.29];
        put('auger', fx, fz, yaw, len, ang, 0.13, gal, 0.6, 0, 0.6, p);
        const t = 0.33, ax = fx, az = fz + y.sz * run * t, ah = fy + h * t - 0.15;
        const g0 = groundYcpu(p, ax, az), hub = 0.36;
        for (const sd of [-1, 1]) {
          put('leg', ax + sd * 0.8, az, yaw, 0.08, ah - g0 - hub, 0.08, [0.3, 0.31, 0.32], 0.6, 0, hub, p); // the frame up to the tube
          put('auger', ax + sd * 1.0 - 0.1, az, 0, 0.2, 0, 0.34, [0.05, 0.05, 0.05], 0, 0, 0.34, p); // a tire (a short tube along the axle; it was a box)
        }
        put('leg', ax, az, yaw, 0.07, 0.07, 2.0, [0.3, 0.31, 0.32], 0.6, 0, hub - 0.035, p); // the axle
      }
      for (let i = 0; i < 1 + Math.floor(rnd(9) * 2); i++) {
        [x, z] = W(132 + i * 13, 148);
        put('bin', x, z, 0, 5.5, 8.5, 5.5, [0.31, 0.315, 0.32], 1, 0, 0, p);
        cast(x, z, 0, 5.5, 5.5, 8.5 + 5.5 * 0.31, 1, 0, 0, 0, p);
        caps.push([x, z, groundYcpu(p, x, z) + 8.5 + 5.5 * 0.62]);
      }
      // a bucket elevator (leg) on about a third of the yards, between the row and the big bins: the up and down
      // casings in one steel trunk from a boot at the ground to a head over the bins, in a braced tower of four angle
      // posts with a platform under the head; round spouts fall from its distributor to each bin's fill cap within
      // ~26 m at 38 deg or steeper (grain runs down a spout at about 37 deg and up). The head stands as tall as the
      // farthest spout needs, 18-40 m, the tallest thing in the yard
      if (rnd(14) < 0.35) {
        const [lx, lz] = W(125, 134), g = groundYcpu(p, lx, lz);
        const serve = caps.filter(([cx, cz]) => Math.hypot(cx - lx, cz - lz) < 26);
        const dist = (c) => Math.hypot(c[0] - lx, c[1] - lz);
        const Hd = Math.min(Math.max(18, ...serve.map((c) => c[2] - g + dist(c) * Math.tan(0.66))), 40); // the distributor, over the ground
        const gal = [0.28, 0.285, 0.29], dull = [0.23, 0.24, 0.245];
        put('leg', lx, lz, 0, 1.1, 1.5, 1.3, gal, 0.6, 0, 0, p); // the boot
        put('leg', lx, lz, 0, 0.42, Hd + 1.4, 0.84, gal, 0.6, 0, 1.5, p); // the casings
        put('leg', lx, lz, 0, 1.0, 1.3, 1.5, gal, 0.6, 0, Hd + 2.6, p); // the head
        put('leg', lx, lz, 0, 0.8, 0.8, 0.8, gal, 0.6, 0, Hd - 0.4, p); // the distributor
        put('leg', lx, lz, 0, 2.6, 0.12, 2.6, dull, 0.6, 0, Hd + 1.2, p); // the platform
        for (const [ox, oz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) put('leg', lx + ox * 1.1, lz + oz * 1.1, 0, 0.1, Hd + 1.2, 0.1, dull, 0.6, 0, 0, p);
        for (let hy = 3; hy < Hd; hy += 3) { // the ties, a ring every 3 m
          put('leg', lx, lz - 1.1, 0, 2.2, 0.06, 0.06, dull, 0.6, 0, hy, p); put('leg', lx, lz + 1.1, 0, 2.2, 0.06, 0.06, dull, 0.6, 0, hy, p);
          put('leg', lx - 1.1, lz, 0, 0.06, 0.06, 2.2, dull, 0.6, 0, hy, p); put('leg', lx + 1.1, lz, 0, 0.06, 0.06, 2.2, dull, 0.6, 0, hy, p);
        }
        cast(lx, lz, 0, 1.1, 1.1, Hd + 3.9, 0, 0, 0, 0, p);
        legs.push([Math.round(lx), Math.round(lz), Math.round(Hd)]);
        for (const c of serve) { // a spout: from the cap up to the distributor (the auger's tube, thinner)
          const dh = dist(c), dy = g + Hd - c[2], yaw = Math.atan2(-(lz - c[1]), lx - c[0]);
          put('auger', c[0], c[1], yaw, Math.hypot(dh, dy) - 0.3, Math.atan2(dy, dh), 0.1, gal, 0.6, 0, c[2] - groundYcpu(p, c[0], c[1]), p);
        }
      }
    }
    // rail towns (docs/research/rail/SYNTHESIS.md, item 7): elevators beside the siding, a grid of houses behind
    let towns = 0;
    if (p.rail > 0.5) {
      const k0 = Math.floor((cz - R - TOWN_HALF) / TOWN_SPACING) - 1, k1 = Math.ceil((cz + R + TOWN_HALF) / TOWN_SPACING) + 1;
      for (let k = k0; k <= k1; k++) {
        const t = townCpu(p, k);
        if (Math.abs(t.zc - cz) > R + TOWN_HALF || Math.abs(p.railX - cx) > R) continue;
        if (!valleyClearCpu(p, p.railX + 150, t.zc, 400)) continue; // no town on the trestle
        towns++;
        const rnd = (n) => unit2(t.id % 1000003, n, 13);
        // elevators: 9 x 9 m crib to ~22 m, gable roof along the track, cupola, annex on the far side, driveway east
        // paint (lane 3, colors only): old CPR red, white, silver gray, orange; weathered
        const PAINTS = [[0.27, 0.07, 0.05], [0.82, 0.81, 0.77], [0.6, 0.61, 0.6], [0.72, 0.4, 0.16]];
        const nE = 1 + Math.floor(rnd(1) * 3);
        for (let e = 0; e < nE; e++) {
          const ex = p.railX + 21, ez = t.zc - 40 + e * 34;
          const pc = PAINTS[Math.floor(rnd(10 + e) * PAINTS.length)];
          const f = 0.78 + 0.22 * rnd(20 + e);
          const col = pc.map((c) => c * f), roofC = [0.2, 0.19, 0.18];
          const eave = 20.5 + 2.5 * rnd(30 + e);
          put('box', ex, ez, 0, 9, eave, 9, col, -2, 2, 0, p);
          roofOn(ex, ez, Math.PI / 2, 9, 3.4, 9, roofC, 0, eave, p, col, -2, 0.2);
          cast(ex, ez, Math.PI / 2, 4.5, 4.5, eave, 0, 3.4, 0, 0.2, p);
          put('box', ex, ez, 0, 4, 5, 5, col, -2, 2, eave + 1.6, p); // cupola
          roofOn(ex, ez, Math.PI / 2, 5, 1.6, 4, roofC, 0, eave + 6.6, p, col, -2, 0.2);
          put('box', ex + 4.5 + 2.5, ez, 0, 5, 5, 8, col, -2, 1, 0, p); // driveway
          roofOn(ex + 4.5 + 2.5, ez, 0, 5, 1.8, 8, roofC, 0, 5, p, col, -2, 0.2);
          cast(ex + 7, ez, 0, 2.5, 4, 5, 0, 1.8, 0, 0.2, p);
          if (rnd(40 + e) < 0.6) { // a crib annex along the track
            put('box', ex, ez + 4.5 + 6, 0, 8, 9, 12, col.map((c) => c * 0.95), -2, 2, 0, p);
            roofOn(ex, ez + 4.5 + 6, Math.PI / 2, 12, 2.2, 8, roofC, 0, 9, p, col.map((c) => c * 0.95), -2, 0.2);
            cast(ex, ez + 10.5, Math.PI / 2, 6, 4, 9, 0, 2.2, 0, 0.2, p);
          }
        }
        // a few steel bins by the elevators
        for (let b = 0; b < 3; b++) { put('bin', p.railX + 42, t.zc - 60 - b * 9, 0, 3.6, 5, 3.6, [0.45, 0.46, 0.47], 1, 0, 0.5, p); cast(p.railX + 42, t.zc - 60 - b * 9, 0, 3.6, 3.6, 0.5 + 5 + 3.6 * 0.31, 1, 0, 0, 0, p); }
        // houses on a grid east of the tracks: 10 x 8 m, gabled, in varied paint
        const HOUSE = [[0.86, 0.84, 0.78], [0.82, 0.78, 0.66], [0.6, 0.66, 0.72], [0.55, 0.42, 0.3], [0.74, 0.76, 0.7], [0.68, 0.3, 0.24]];
        let hi = 0;
        for (let gx = 0; gx < 4; gx++) for (let gz = -3; gz <= 3; gz++) {
          if (rnd(100 + hi++) < 0.35) continue;
          const hx = p.railX + 110 + gx * 45 + (rnd(200 + hi) - 0.5) * 8, hz = t.zc + gz * 40 + (rnd(300 + hi) - 0.5) * 8;
          const hc = HOUSE[Math.floor(rnd(400 + hi) * HOUSE.length)];
          // town lots: 1.5-storeys and foursquares from the boom, bungalows after; no ranches or trailers on the grid
          const ht = [0, 0, 1, 1, 1, 2][Math.floor(rnd(500 + hi) * 6)];
          house(hx, hz, rnd(600 + hi) < 0.7 ? Math.PI / 2 : 0, ht, hc, roofOf(rnd(700 + hi)), (k) => rnd(800 + hi * 7 + k), p);
        }
        // a church with a steeple at the town's south edge
        const chx = p.railX + 150, chz = t.zc - 190;
        put('box', chx, chz, 0, 9, 6, 16, [0.88, 0.87, 0.83], -1, 2, 0, p);
        roofOn(chx, chz, Math.PI / 2, 16, 5, 9, [0.25, 0.22, 0.2], 0, 6, p, [0.88, 0.87, 0.83], -1);
        put('box', chx, chz + 9, 0, 3.5, 13, 3.5, [0.88, 0.87, 0.83], 0, 1, 0, p);
        roofOn(chx, chz + 9, 0, 3.5, 6, 3.5, [0.25, 0.22, 0.2], 0, 13, p, [0.88, 0.87, 0.83], 0, 0.1);
        cast(chx, chz, Math.PI / 2, 8, 4.5, 6, 0, 5, 0, 0.3, p); cast(chx, chz + 9, 0, 1.75, 1.75, 13, 0, 6, 0, 0.1, p);
      }
    }
    stats.towns = towns;
    for (const kd of Object.values(kinds)) {
      for (const a of [kd.a0, kd.a1, kd.a2]) a.value.needsUpdate = true;
      kd.mesh.count = kd.n;
      kd.mesh.visible = kd.n > 0;
    }
    shadow.flush();
    stats.yards = yards; stats.casters = shadow.count;
    stats.full = Object.entries(kinds).filter(([, kd]) => kd.n >= kd.cap).map(([n]) => n).concat(shadow.full ? ['casts'] : []); // kits that dropped instances
  }
  function dispose() { for (const m of [...Object.values(kinds).map((kd) => kd.mesh), shadow.mesh]) { m.geometry.dispose(); m.material.dispose(); } }
  return { group, follow, dispose, stats };
}
