// Cars on Highway 1 (track D, docs/research/cars/SYNTHESIS.md). Traffic is a field, not agents: every vehicle is a
// pure function of (seed, t). Per lane, one stream whose vehicles all follow time-shifted copies of
// one trajectory (constant lane speed), so they can never overlap (research lane 3). Slots of SLOT seconds hold
// 0-3 vehicles at hashed headways; the slots near the camera are found by inverting position -> entry time.
// Vehicles are chains of bodies (a semi is a tractor plus a trailer; a B-train two hoppers; a pickup may tow an RV).
// Bodies are part kits (src/cars/kits.js) built once on the CPU and drawn with one indirect draw per archetype;
// wheels are a second instanced mesh; a soft blob shadow sits under each body.
// CPU builds the records (float64), the GPU only shapes and shades them.
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, uint, sin, cos, mix, max, abs, pow, smoothstep, select, step, normalize, cross, dot, length,
  reflect, attributeArray, storage, instanceIndex, positionLocal, positionGeometry, positionWorld,
  cameraPosition, normalGeometry, varying, Fn, exp, uv, attribute, If, Loop, int, dFdx, dFdy, fwidth, fract, sqrt, min,
} from 'three/tsl';
import { KITS, TRACTOR, DAYCAB, LONGHOOD, HOPPER, DOLLY, TANK, POT, GRAIN, ENDDUMP, BELLY, LIGHT, RV } from './cars/kits.js';
import { MAT } from './cars/mesh.js';
import { shade } from './light.js';
import { hash2, unit2 } from './noise.js';
import { roadCenterXcpu, groundYcpu, roadOffCpu } from './road.js';
import { GRID_NS, GRID_EW, GRID_RIM } from './landcover.js';
import { valleyClearCpu } from './valley.js';

const MAXB = 256, MAXW = 1536;
const SLOT = 9; // s
const LANE = 1.85; // m, lane center from the centerline (3.7 m lanes)

const ARCH = {
  sedan: 0, crossover: 1, pickup: 2, minivan: 3, van: 4, tractor: 5, trailer: 6, hopper: 7, rv: 8, pup: 9,
  reefer: 10, daycab: 11, flatbed: 12, flatbedEmpty: 13, longhood: 14, longday: 15, dolly: 16,
  tankLead: 17, tankPup: 18, tankSemi: 19, pot: 20, grain: 21, endTandem: 22, endTridem: 23, belly: 24,
};
const TOWED = new Set([ARCH.trailer, ARCH.hopper, ARCH.rv, ARCH.pup, ARCH.reefer, ARCH.flatbed, ARCH.flatbedEmpty, ARCH.dolly, ARCH.tankLead, ARCH.tankPup, ARCH.tankSemi, ARCH.pot, ARCH.endTandem, ARCH.endTridem, ARCH.belly]);
// powered heavy units: tractors, and the straight grain truck (no fifth wheel; single steer wheels, the heavy sound)
const TRACTORS = { [ARCH.tractor]: TRACTOR, [ARCH.daycab]: DAYCAB, [ARCH.longhood]: LONGHOOD, [ARCH.longday]: LONGHOOD, [ARCH.grain]: GRAIN };
// per archetype: [length, width, height, truck wheel radius] in m (the shapes live in the kits)
const PRESET = [
  [4.75, 1.82, 1.43, 0], // sedan
  [4.60, 1.86, 1.68, 0], // crossover
  [5.89, 2.03, 1.91, 0], // pickup
  [5.17, 1.99, 1.76, 0], // minivan (Sienna)
  [5.98, 2.07, 2.57, 0], // cargo van (Transit 148 medium roof)
  [8.60, 2.44, 4.05, 0.52], // tractor (sleeper)
  [16.15, 2.60, 4.11, 0.50], // 53 ft van
  [11.70, 2.59, 3.66, 0.527], // Super B lead hopper (box 8.48 m on an 11.7 m frame)
  [8.00, 2.44, 3.20, 0], // travel trailer
  [9.14, 2.59, 3.66, 0.527], // Super B pup hopper
  [16.15, 2.60, 4.11, 0.50], // 53 ft reefer
  [7.30, 2.44, 3.08, 0.52], // day cab tractor
  [16.15, 2.60, 2.9, 0.50], // 53 ft flatbed, loaded
  [16.15, 2.60, 2.9, 0.50], // 53 ft flatbed, empty
  [8.45, 2.41, 3.75, 0.52], // long-hood with a 72 in flat-top sleeper (stacks to 3.75)
  [8.45, 2.41, 3.13, 0.52], // long-hood day cab
  [3.70, 2.59, 1.25, 0.507], // converter A-dolly, tandem
  [11.70, 2.58, 3.17, 0.527], // B-train tanker lead
  [9.20, 2.58, 3.17, 0.527], // B-train tanker pup
  [13.40, 2.58, 3.17, 0.527], // semi tanker (9,500 gal)
  [16.15, 2.60, 4.11, 0.527], // livestock pot
  [9.10, 2.59, 3.24, 0.527], // tandem straight grain truck
  [8.15, 2.59, 3.24, 0.527], // end dump, tandem
  [10.36, 2.59, 3.24, 0.527], // end dump, tridem
  [12.72, 2.59, 3.06, 0.55], // bottom dump (Manac)
];
// vehicle kinds: chains of bodies, weights from the July Highway 1 mix (05 section 2: light vehicles 0.62 by sales and
// Saskatchewan's pickup share; trucks 0.38 by cars/13-prairie-heavies.md section 7.2, the Maranchuk 2016 Highway 1
// counts: per 100 trucks dry vans 39 + Turnpike doubles 12 + containers and other 4, reefers 11, flats 15, hoppers
// 5.5; the unbuilt tankers, pots, dumps and straight trucks (13.5) spread over the built ones; day cabs pull about a
// fifth of the vans and the empty flats)
const KINDS = [
  { w: 0.10, chain: [ARCH.sedan] },
  { w: 0.22, chain: [ARCH.crossover] },
  { w: 0.20, chain: [ARCH.pickup] },
  { w: 0.04, chain: [ARCH.minivan] },
  { w: 0.03, chain: [ARCH.van] },
  { w: 0.0917, chain: [ARCH.tractor, ARCH.trailer] },
  { w: 0.016, chain: [ARCH.tractor, ARCH.hopper, ARCH.pup] },
  { w: 0.03, chain: [ARCH.pickup, ARCH.rv] },
  { w: 0.053, chain: [ARCH.daycab, ARCH.trailer] },
  { w: 0.048, chain: [ARCH.tractor, ARCH.reefer] },
  { w: 0.028, chain: [ARCH.tractor, ARCH.flatbed] },
  { w: 0.018, chain: [ARCH.daycab, ARCH.flatbedEmpty] },
  // long-hoods (13 section 3: about a tenth of tractors, three in ten on flats; UNVERIFIED for Highway 1)
  { w: 0.012, chain: [ARCH.longhood, ARCH.flatbed] },
  { w: 0.008, chain: [ARCH.longday, ARCH.flatbedEmpty] },
  { w: 0.009, chain: [ARCH.longhood, ARCH.trailer] },
  { w: 0.008, chain: [ARCH.longhood, ARCH.hopper, ARCH.pup] },
  { w: 0.044, chain: [ARCH.tractor, ARCH.trailer, ARCH.dolly, ARCH.trailer] }, // Turnpike double: 12 per 100 trucks
  // tankers, 5 per 100 trucks (B-train 2.7, semi 2.3), pulled by aero day cabs and long-hoods (13 section 7.2)
  { w: 0.006, chain: [ARCH.daycab, ARCH.tankLead, ARCH.tankPup] },
  { w: 0.0043, chain: [ARCH.longhood, ARCH.tankLead, ARCH.tankPup] },
  { w: 0.005, chain: [ARCH.daycab, ARCH.tankSemi] },
  { w: 0.0037, chain: [ARCH.longday, ARCH.tankSemi] },
  // livestock pots, 1.5 per 100 trucks, 40% behind long-hoods
  { w: 0.0023, chain: [ARCH.longhood, ARCH.pot] },
  { w: 0.0034, chain: [ARCH.tractor, ARCH.pot] },
  // dumps, 3 per 100 trucks (14 section 7): end dumps 2 (tandem 1.4, tridem 0.6) and bottom dumps 0.7 behind day
  // cabs and long-hoods; the 0.3 B-train end dump is folded in
  { w: 0.0032, chain: [ARCH.daycab, ARCH.endTandem] },
  { w: 0.0021, chain: [ARCH.longday, ARCH.endTandem] },
  { w: 0.0023, chain: [ARCH.longhood, ARCH.endTridem] },
  { w: 0.0027, chain: [ARCH.daycab, ARCH.belly] },
  { w: 0.0038, chain: [ARCH.grain] }, // straight grain truck, 1 per 100 in July (13 recommends 2, harvest-heavy)
];
// chains hang from hitches: the next body's front is this tractor's fifth wheel less the trailer's kingpin distance
// (08-truck-anatomy; replaces a fixed 0.9 m overlap that put the sleeper inside the trailer)
const PIN = { [ARCH.trailer]: 0.91, [ARCH.reefer]: 0.91, [ARCH.flatbed]: 0.91, [ARCH.flatbedEmpty]: 0.91, [ARCH.hopper]: 0.762, [ARCH.pup]: HOPPER.pin,
  [ARCH.tankLead]: TANK.lead.pin, [ARCH.tankPup]: TANK.pup.pin, [ARCH.tankSemi]: TANK.semi.pin, [ARCH.pot]: POT.pin,
  [ARCH.endTandem]: ENDDUMP.pin, [ARCH.endTridem]: ENDDUMP.pin, [ARCH.belly]: BELLY.pin }; // Super B kingpin settings (Doepker, 13 section 1, OPENED)
function nextFront(a, next, Lb, sz = 1) {
  if (next === undefined) return Lb;
  if (TRACTORS[a]) return TRACTORS[a].fifth * sz - (PIN[next] ?? 0.9);
  if (a === ARCH.hopper || a === ARCH.tankLead) return HOPPER.fifth - (PIN[next] ?? 0.9); // the lead's own fifth wheel, over its deck
  if (a === ARCH.dolly) return DOLLY.fifth - (PIN[next] ?? 0.9);
  if (next === ARCH.dolly) return Lb + 0.4; // the eye on the lead's pintle hook, behind its rear sill
  return Lb + (next === ARCH.rv ? 0.1 : -0.9); // the RV's coupler tip just behind the bumper, over the ball
}
// axle positions, m back from the body's front, and the wheel radius
function axlesOf(a, Lb, sz) {
  const P = PRESET[a];
  if (TRACTORS[a]) return [TRACTORS[a].axles.map((d) => d * sz), P[3] * sz];
  if (a === ARCH.trailer || a === ARCH.reefer || a === ARCH.flatbed || a === ARCH.flatbedEmpty) return [[Lb - 3.82, Lb - 2.58], P[3]];
  if (a === ARCH.hopper) return [HOPPER.leadAxles, P[3]];
  if (a === ARCH.pup) return [HOPPER.pupAxles, P[3]];
  if (a === ARCH.dolly) return [DOLLY.axles, DOLLY.r];
  if (a === ARCH.tankLead) return [TANK.lead.axles, P[3]];
  if (a === ARCH.tankPup) return [TANK.pup.axles, P[3]];
  if (a === ARCH.tankSemi) return [TANK.semi.axles, P[3]];
  if (a === ARCH.pot) return [POT.axles, P[3]];
  if (a === ARCH.endTandem) return [ENDDUMP.tandem.axles, P[3]];
  if (a === ARCH.endTridem) return [ENDDUMP.tridem.axles, P[3]];
  if (a === ARCH.belly) return [BELLY.axles, BELLY.r];
  if (a === ARCH.rv) return [RV.axles, RV.r];
  return [LIGHT[a].axles.map((d) => d * sz), LIGHT[a].r * sz];
}
const chainLen = (chain) => chain.reduce((acc, c, i) => acc + nextFront(c, chain[i + 1], PRESET[c][0]), 0);
const KCUM = []; { let c = 0; for (const k of KINDS) { c += k.w; KCUM.push(c); } }
// paint (linear display colors), weights after North American 2025 popularity (lane 1): white 30, black 20,
// gray 21, silver 9, blue 9, red 7. Albedos from lane 7's table (Guenther et al. measured fits): white 0.70 (it was
// 0.80, above the measured 0.61), black 0.010 (its look is the clear coat's reflection); the fifth column is the
// metallic broad lobe under the coat (silver 0.19 over a 0.08 base, blue 0.05); gray varies per vehicle (pr 3, 4)
const PAINT = [
  [0.70, 0.70, 0.68, 0.30, 0], [0.010, 0.011, 0.012, 0.20, 0], [0.26, 0.27, 0.28, 0.21, 0], [0.08, 0.08, 0.085, 0.09, 0.19],
  [0.012, 0.035, 0.14, 0.09, 0.05], [0.26, 0.02, 0.02, 0.07, 0], [0.08, 0.18, 0.10, 0.02, 0], [0.40, 0.30, 0.18, 0.01, 0],
  [0.70, 0.55, 0.10, 0.01, 0],
];
const GRAY = PAINT[2];
// a vehicle's paint: [r, g, b, metal]; gray is 0.08-0.25 (L* 35-60), 40% of it metallic (lane 7 table)
function paintOf(pr) {
  let q = PAINT[PAINT.length - 1];
  { const x = pr(1); let c = 0; for (const r of PAINT) { c += r[3]; if (x < c) { q = r; break; } } }
  if (q !== GRAY) return [q[0], q[1], q[2], q[4]];
  const v = (0.08 + 0.17 * pr(3)) * (pr(4) < 0.4 ? 0.55 : 1);
  return [v, v * 1.02, v * 1.06, pr(4) < 0.4 ? 0.1 : 0];
}
// fleet trailers: single-stage white (0.68, lane 7), off-white, bare aluminum gray, red, blue
const TRAILER_PAINT = [[0.68, 0.68, 0.66], [0.66, 0.66, 0.63], [0.60, 0.61, 0.62], [0.55, 0.08, 0.06], [0.08, 0.18, 0.40]];

const rnd = (seed, a, b, k) => unit2(seed + k * 7919, a, b);

// ---------- CPU: the traffic field ----------
// direction d: 0 drives toward +z (carriageway at -off), 1 toward -z (+off). lane 0 is the right lane (everything,
// a little under the limit: trucks set its pace), lane 1 the passing lane of a divided highway (light vehicles, a
// little over): the fast stream overtakes the slow one by relative motion, with no lane changes and no overlaps.
function laneSpeed(p, d, lane) { return (p.trafficSpeed / 3.6) * (lane === 0 ? 0.95 : 1.06) * (d === 0 ? 1 : 0.985); }

function slotVehicles(p, d, lane, k) {
  const seed = p.seed * 31 + 9001 + d * 104729 + lane * 15485863;
  const r = (j) => rnd(seed, k, d * 2 + lane, j);
  const u = r(1);
  const divided = p.roadDivided > 0.5;
  // fraction of slots holding anything: ~70% of the flow keeps right on a divided highway
  const busy = p.trafficDensity * (divided ? (lane === 0 ? 0.75 : 0.35) : 1);
  if (u >= busy) return [];
  const m = u < busy * 0.62 ? 1 : u < busy * 0.9 ? 2 : 3;
  const head = [0];
  for (let j = 1; j < m; j++) head.push(head[j - 1] + 1.8 + 1.0 * r(10 + j)); // s, clusters behind a leader
  const room = SLOT - head[m - 1] - 1.8;
  const start = r(2) * room;
  const out = [];
  for (let j = 0; j < m; j++) {
    const kr = r(20 + j);
    let kind = KINDS.length - 1;
    for (let i = 0; i < KCUM.length; i++) if (kr < KCUM[i]) { kind = i; break; }
    if (lane === 1 && kind > 4) kind = Math.floor(r(30 + j) * 5); // the passing lane: light vehicles only
    out.push({ tk: k * SLOT + start + head[j], kind, id: ((k * 4 + j) * 2 + d) * 2 + lane, seed: hash2(seed + 77, k, j), lane });
  }
  return out;
}

function trafficAt(p, t, camX, camZ, R) {
  const vehicles = [];
  if (p.traffic < 0.5 || p.road < 0.5) return vehicles;
  if (p.garage > 0.5) { const row = garageRow(); return p.garage <= row.length ? [row[Math.round(p.garage) - 1]] : row; }
  for (let d = 0; d < 2; d++) for (let lane = 0; lane < (p.roadDivided > 0.5 ? 2 : 1); lane++) {
    const W = laneSpeed(p, d, lane);
    const z0 = (d === 0 ? 0 : 20000) + lane * 7000; // stream origins: z = +-(t - tk) W -/+ offset
    const zOf = (tk) => (d === 0 ? (t - tk) * W - z0 : z0 - (t - tk) * W);
    // entry-time window that puts a vehicle within [camZ - R, camZ + R]
    const tkA = d === 0 ? t - (camZ + R + z0) / W : t - (z0 - (camZ - R)) / W;
    const tkB = d === 0 ? t - (camZ - R + z0) / W : t - (z0 - (camZ + R)) / W;
    const k0 = Math.floor(Math.min(tkA, tkB) / SLOT) - 1, k1 = Math.floor(Math.max(tkA, tkB) / SLOT) + 1;
    for (let k = k0; k <= k1; k++) {
      for (const v of slotVehicles(p, d, lane, k)) {
        const z = zOf(v.tk);
        if (Math.abs(z - camZ) > R) continue;
        vehicles.push({ ...v, d, z, s: (t - v.tk) * W, speed: W });
      }
    }
  }
  return vehicles;
}

// ---------- the garage (p.garage = k parks kind k - 1 alone, more than the kind count parks the whole row): one of each
// kind parked in a row on the near lane, fronts toward +z, 8 m apart,
// for side, front and plan looks at a proportion edit (overhaul phase 0). garageCam frames one of them. ----------
function garageRow() {
  let z = 0;
  return KINDS.map((k, kind) => { const v = { tk: 0, kind, id: kind * 4, seed: 977 + kind, lane: 0, d: 0, z, s: 0, speed: 0 }; z -= chainLen(k.chain) + 8; return v; });
}
// view: side (from the median), front, rear, top, 34 (three-quarter front); fov in degrees (small = near ortho)
export function garageCam(p0, kind, view = "side", fov = 8) {
  const p = { ...p0, roadCurve: 0 }; // a straight road: views square to the body
  const v = garageRow()[kind], L = chainLen(KINDS[kind].chain), x = roadCenterXcpu(p, v.z) - (roadOffCpu(p) + LANE);
  const H = Math.max(...KINDS[kind].chain.map((c) => PRESET[c][2])), zc = v.z - L / 2;
  const size = Math.max(L * 0.33, H * 1.25, 3.5); // frame height, m (32:9 frame: width 3.6x)
  const d = size / 2 / Math.tan((fov * Math.PI) / 360); // yaw 0 looks toward -z
  // eye at half the body height above the road (cam.h is above the ground under the camera: the ditch, a hill)
  const at = (cx, cz) => groundYcpu(p, x, zc) + H / 2 - groundYcpu(p, cx, cz);
  const cams = {
    side: { x: x + d, z: zc }, front: { x, z: v.z + d, yaw: 0 }, rear: { x, z: v.z - L - d, yaw: 180 },
    top: { x: x + 0.01, z: zc, h: d, pitch: -89.9 }, 34: { x: x + d * 0.7, z: v.z + d * 0.7, yaw: 45 },
  };
  for (const c of Object.values(cams)) Object.assign(c, { h: c.h ?? at(c.x, c.z), yaw: c.yaw ?? 90, pitch: c.pitch ?? 0 });
  return { cam: cams[view], set: { garage: kind + 1, fov, ditchGrass: 0, roadCurve: 0 } };
}

// rideCam(p, t, {truck}): the driver's eye of the vehicle following the nearest towed body (a semi's trailer, a
// hopper, an RV) in the eastbound lanes at time t, so night views see that car's own headlights on the rig ahead
// (tape retroreflection) and day views see traffic from the road. A pure function of seed and time, like the traffic.
export function rideCam(p, t) {
  const list = trafficAt(p, t, 0, 0, 6000).filter((v) => v.d === 0);
  let best = null;
  for (const lane of [0, 1]) {
    const row = list.filter((v) => v.lane === lane).sort((a, b) => b.z - a.z);
    for (let i = 1; i < row.length; i++) {
      const ahead = row[i - 1], me = row[i];
      if (!KINDS[ahead.kind].chain.some((a) => TOWED.has(a)) || ahead.z - me.z > 250) continue;
      if (!best || Math.abs(me.z) < Math.abs(best.me.z)) best = { me, ahead };
    }
  }
  if (!best) return null;
  const { me } = best, { x, z, hx, hz, h } = driverEye(p, me); // the eye behind the bumper, the left seat (vehicleEyes')
  return { cam: { x, z, h, yaw: 180 + (Math.atan2(hx, hz) * 180) / Math.PI, pitch: -1 }, // yaw 180 looks +z: along the road's slope
    gap: +(best.ahead.z - me.z).toFixed(1), kind: me.kind, ahead: best.ahead.kind };
}

// ---------- the grid roads (docs/research/dust/SYNTHESIS.md): gravel section-line roads, a stream per road and
// direction at one speed (no overlaps), a vehicle every ~20 km on average (AUTO: real roads carry 5-40 a day, which
// would leave the view empty), driving on the right 2.2 m off the centerline; none in the valley band ----------
const GRID_KINDS = [
  { w: 0.6, chain: [ARCH.pickup], dust: 1, s0: 1.5 },
  { w: 0.14, chain: [ARCH.crossover], dust: 0.8, s0: 1.4 },
  { w: 0.15, chain: [ARCH.tractor, ARCH.hopper], dust: 2.2, s0: 2.6 }, // AP-42 weight term: 2.1x empty to 3.7x loaded
  { w: 0.05, chain: [ARCH.grain], dust: 1.8, s0: 2.2 }, // the farm's own tandem grain truck
  { w: 0.06, chain: [ARCH.sedan], dust: 0.7, s0: 1.2 },
];
const GSLOT = 240, GPRES = 0.25, GLANE = 2.2;
export function gridTrafficAt(p, t, camX, camZ, R) {
  const out = [];
  if (p.traffic < 0.5 || p.gridRoads < 0.5 || p.garage > 0.5) return out;
  const seed = p.seed * 53 + 7717;
  for (const ns of [true, false]) {
    const P = ns ? GRID_NS : GRID_EW, cC = ns ? camX : camZ, cA = ns ? camZ : camX;
    for (let k = Math.ceil((cC - R) / P - 0.5); (k + 0.5) * P <= cC + R; k++) {
      const c = (k + 0.5) * P;
      for (const d of [1, -1]) {
        const r = (j, q = 0) => rnd(seed, k * 4 + (ns ? 0 : 2) + (d > 0 ? 0 : 1), q, j);
        const v = 19 + 6 * r(1), o = (r(2) - 0.5) * 40000;
        // front along = o + d v (t - tk): the entry times that put it within camA +- R
        const tA = d > 0 ? t - (cA + R - o) / v : t + (cA - R - o) / v;
        const tB = d > 0 ? t - (cA - R - o) / v : t + (cA + R - o) / v;
        for (let j = Math.floor(tA / GSLOT) - 1; j <= Math.floor(tB / GSLOT) + 1; j++) {
          if (r(3, j) > GPRES) continue;
          const tk = (j + 0.6 * r(4, j)) * GSLOT;
          const along = o + d * v * (t - tk);
          if (Math.abs(along - cA) > R) continue;
          const hx = ns ? 0 : d, hz = ns ? d : 0;
          // drive on the right: the right of heading (hx, hz) is (-hz, hx)
          const x = (ns ? c : along) - hz * GLANE, z = (ns ? along : c) + hx * GLANE;
          if (!valleyClearCpu(p, x, z, GRID_RIM)) continue; // (the grid roads end there too)
          const u = r(5, j);
          let kind = GRID_KINDS.length - 1;
          for (let q = 0, acc = 0; q < GRID_KINDS.length; q++) { acc += GRID_KINDS[q].w; if (u < acc) { kind = q; break; } }
          out.push({ ns, c, d, v, tk, along, x, z, hx, hz, kind, id: j * 131 + k * 7 + (ns ? 1 : 2), seed: seed + k, s: v * (t - tk) });
        }
      }
    }
  }
  return out;
}
// a grid vehicle's rear (the wake) at an earlier time tb: the stream is a straight line at one speed
export function gridRearAt(g, t, tb) {
  const L = chainLen(GRID_KINDS[g.kind].chain);
  const back = g.v * (t - tb) + L;
  return [g.x - g.hx * back, g.z - g.hz * back];
}
export const gridDust = (g) => GRID_KINDS[g.kind].dust * (g.v / 22);
export const gridWake = (g) => GRID_KINDS[g.kind].s0; // initial plume sigma and height, m (dust/04: ~0.85x vehicle height)

// The driver's eye of a highway vehicle v (trafficAt): the seat's x and z, the heading (hx, hz: the road curve's slope
// at the eye) and the eye's height above the ground under it. One home for vehicleEyes and rideCam.
function driverEye(p, v) {
  const dir = v.d === 0 ? 1 : -1, a0 = KINDS[v.kind].chain[0], heavy = TRACTORS[a0] !== undefined;
  const z = v.z - dir * (heavy ? 1.7 : 2.1); // cab-over-axle tractors sit further forward
  const slope = (p.roadCurve * 2 * Math.PI / p.roadCurveLen) * Math.cos(2 * Math.PI * z / p.roadCurveLen);
  const n = Math.hypot(slope, 1), hx = (slope * dir) / n, hz = dir / n;
  const x = roadCenterXcpu(p, z) - dir * (roadOffCpu(p) + (v.lane === 0 ? LANE : -LANE)) + hz * 0.37; // left of heading: (hz, -hx)
  return { x, z, hx, hz, h: heavy ? 2.45 : PRESET[a0][2] - 0.25 };
}

// Driver's eyes for the ride camera (main.js, double-click a vehicle): every vehicle within R of (cx, cz), its stable
// key, the eye (absolute y) in the left seat behind the windshield, and the heading. Pure, like the traffic.
export function vehicleEyes(p, t, cx, cz, R) {
  const out = [];
  for (const v of trafficAt(p, t, cx, cz, R)) {
    const { x, z, hx, hz, h } = driverEye(p, v);
    out.push({ key: `h${v.id}`, x, y: groundYcpu(p, x, z) + h, z, hx, hz, len: chainLen(KINDS[v.kind].chain) });
  }
  for (const g of gridTrafficAt(p, t, cx, cz, Math.min(R, 4000))) {
    const a0 = GRID_KINDS[g.kind].chain[0], heavy = TRACTORS[a0] !== undefined, back = heavy ? 1.7 : 2.1;
    const x = g.x - g.hx * back + g.hz * 0.37, z = g.z - g.hz * back - g.hx * 0.37;
    out.push({ key: `g${g.id}`, x, y: groundYcpu(p, x, z) + (heavy ? 2.45 : PRESET[a0][2] - 0.25), z, hx: g.hx, hz: g.hz, len: chainLen(GRID_KINDS[g.kind].chain) });
  }
  return out;
}

// ---------- the renderer ----------
function wheelTemplate(N) {
  // a tire lathed around local x (the axle): width 1 (x in -0.5..0.5), radius 1. Half profile [x, r] from the hub
  // out over the shoulder to the tread center, mirrored for the inner face: dished rim, lip, bulged sidewall,
  // rounded shoulder, flat tread. Normals are smooth around and per band along the profile.
  const half = [[0.3, 0], [0.32, 0.2], [0.4, 0.55], [0.47, 0.62], [0.5, 0.68], [0.5, 0.8], [0.47, 0.92], [0.4, 0.99], [0.3, 1], [0, 1]];
  const prof = [...half, ...half.slice(0, -1).reverse().map(([x, r]) => [-x, r])];
  const pos = [], nrm = [], idx = [];
  for (let k = 0; k < prof.length - 1; k++) {
    const [x0, r0] = prof[k], [x1, r1] = prof[k + 1];
    const dx = x1 - x0, dr = r1 - r0, l = Math.hypot(dx, dr) || 1; // band normal in (x, r): perpendicular, pointing out
    let nx = dr / l, nr = -dx / l;
    if (nr * (r0 + r1) + nx * (x0 + x1) < 0) { nx = -nx; nr = -nr; }
    const base = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(x0, r0 * c, r0 * s, x1, r1 * c, r1 * s);
      nrm.push(nx, nr * c, nr * s, nx, nr * c, nr * s);
    }
    for (let i = 0; i < N; i++) { const q = base + i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  return g;
}

// Sound sources for the traffic (sound M4): one per vehicle within R of the listener, at the tires that carry its
// noise (a car's middle, a tractor's drive tandem), with its velocity, class (heavy: a tractor leads the chain)
// and road surface. The highway's road curve is followed through its slope; grid roads are straight.
export function vehicleSources(p, t, cx, cz, R) {
  const out = [], heavyOf = (chain) => TRACTORS[chain[0]] !== undefined;
  for (const v of trafficAt(p, t, cx, cz, R)) {
    const dir = v.d === 0 ? 1 : -1, heavy = heavyOf(KINDS[v.kind].chain), z = v.z - dir * (heavy ? 6.5 : 2.4);
    const slope = (p.roadCurve * 2 * Math.PI / p.roadCurveLen) * Math.cos(2 * Math.PI * z / p.roadCurveLen);
    const x = roadCenterXcpu(p, z) - dir * (roadOffCpu(p) + (v.lane === 0 ? LANE : -LANE)); // z runs at speed (trafficAt)
    out.push({ id: 3e6 + (((v.id % 1e6) + 1e6) % 1e6), x, z, vx: v.speed * slope * dir, vz: v.speed * dir, heavy, kmh: v.speed * 3.6, gravel: false });
  }
  for (const g of gridTrafficAt(p, t, cx, cz, Math.min(R, 4000))) {
    const heavy = heavyOf(GRID_KINDS[g.kind].chain);
    out.push({ id: 4e6 + (((g.id % 1e6) + 1e6) % 1e6), x: g.x - g.hx * 2.4, z: g.z - g.hz * 2.4, vx: g.hx * g.v, vz: g.hz * g.v, heavy, kmh: g.v * 3.6, gravel: true });
  }
  return out;
}

export function createCars(u) {
  const group = new THREE.Group();
  const b0 = attributeArray(MAXB, 'vec4'), b1 = attributeArray(MAXB, 'vec4'), b2 = attributeArray(MAXB, 'vec4');
  const w0 = attributeArray(MAXW, 'vec4'), w1 = attributeArray(MAXW, 'vec4');
  const pre = attributeArray(PRESET.length, 'vec4'); // L, W, H, truck wheel radius
  { const a = pre.value.array; PRESET.forEach((q, i) => { for (let k = 0; k < 4; k++) a[i * 4 + k] = q[k]; }); }
  const rd = (attr, n) => storage(attr.value, 'vec4', n).toReadOnly();
  const B0 = rd(b0, MAXB), B1 = rd(b1, MAXB), B2 = rd(b2, MAXB), W0 = rd(w0, MAXW), W1 = rd(w1, MAXW);
  const PRE = rd(pre, PRESET.length);

  // body records: shared by the blob shadows (the kit reads its own copies)
  const r0 = B0.element(instanceIndex), r1 = B1.element(instanceIndex);
  const pA = PRE.element(uint(r1.x)), sc = r1.y;
  const f = vec3(sin(r0.w), 0, cos(r0.w)), rgt = vec3(f.z.negate(), 0, f.x);

  // ---------- part-kit bodies (overhaul lead review v2): every kit archetype in one mesh, one indirect draw per
  // archetype bucket; records copied per bucket from the body records each frame ----------
  const kitArch = Object.keys(KITS).map(Number), kitRange = {}, kitLamps = {};
  const kg = new THREE.BufferGeometry();
  {
    const P = [], N = [], M = [], I = [];
    for (const a of kitArch) {
      const B = KITS[a](), base = P.length / 3, first = I.length;
      for (const x of B.pos) P.push(x);
      for (const x of B.nrm) N.push(x);
      for (const x of B.mat) M.push(x);
      for (const i of B.idx) I.push(i + base);
      kitRange[a] = [first, B.idx.length];
      kitLamps[a] = B.lamps;
    }
    kg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    kg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    kg.setAttribute('kmat', new THREE.Float32BufferAttribute(M, 1));
    kg.setIndex(new THREE.Uint32BufferAttribute(I, 1));
  }
  const kitInd = new THREE.IndirectStorageBufferAttribute(kitArch.length * 5, 1);
  kg.setIndirect(kitInd, kitArch.map((_, i) => i * 20));
  const k0 = attributeArray(MAXB, 'vec4'), k1 = attributeArray(MAXB, 'vec4'), k2 = attributeArray(MAXB, 'vec4');
  const K0 = rd(k0, MAXB), K1 = rd(k1, MAXB), K2 = rd(k2, MAXB);
  const kitMat = new THREE.MeshBasicNodeMaterial();
  {
    const q0 = K0.element(instanceIndex), q1 = K1.element(instanceIndex), q2 = K2.element(instanceIndex);
    // local x = up x forward, so the basis is a rotation (a mirrored basis flips every triangle's winding)
    const kf = vec3(sin(q0.w), 0, cos(q0.w)), kr = vec3(kf.z, 0, kf.x.negate());
    const lp = positionGeometry.mul(q1.y), ln = attribute('normal', 'vec3');
    kitMat.positionNode = q0.xyz.add(kr.mul(lp.x)).add(vec3(0, lp.y, 0)).add(kf.mul(lp.z));
    const vN = varying(kr.mul(ln.x).add(vec3(0, ln.y, 0)).add(kf.mul(ln.z)));
    const vM = varying(attribute('kmat', 'float')), vH = varying(lp.y), vPaint = varying(q2.xyz), vDirt = varying(q2.w);
    const vMetal = varying(q1.w), vLz = varying(lp.z), vLnx = varying(ln.x);
    kitMat.colorNode = Fn(() => {
      const p = positionWorld, V = normalize(cameraPosition.sub(p)), N = normalize(vN);
      // material table (07-vehicle-shading section 3): albedo, F0, roughness
      const is = (k) => abs(vM.sub(k)).lessThan(0.5);
      let alb = vPaint, f0 = float(0.04), rough = float(0.03);
      for (const [k, a, f, r] of [
        [MAT.panel, vPaint.mul(0.82), 0.04, 0.18], [MAT.glass, vec3(0.03), 0.077, 0.015], [MAT.trim, vec3(0.03), 0.04, 0.35],
        [MAT.rubber, vec3(0.03), 0.04, 0.6], [MAT.chrome, vec3(0.02), 0.6, 0.05], [MAT.alu, vec3(0.06), 0.55, 0.28],
        [MAT.tail, vec3(0.25, 0.02, 0.02), 0.05, 0.05], [MAT.head, vec3(0.35), 0.05, 0.03], [MAT.under, vec3(0.025), 0.02, 0.7],
        [MAT.galv, vec3(0.12), 0.35, 0.4], [MAT.tape, vec3(0.7), 0.04, 0.1], [MAT.amber, vec3(0.55, 0.25, 0.02), 0.05, 0.05],
        [MAT.tarp, vec3(0.09, 0.09, 0.085), 0.03, 0.55], [MAT.deck, vPaint, 0.03, 0.7],
        [MAT.tapeRed, vec3(0.45, 0.03, 0.03), 0.04, 0.1], [MAT.strap, vec3(0.55, 0.42, 0.06), 0.02, 0.6],
      ]) { const c = is(k); alb = select(c, a, alb); f0 = select(c, float(f), f0); rough = select(c, float(r), rough); }
      // the cabin behind loft glass, graded by height in the window (fraction 0.1-0.45; panel glass has none)
      const gt = vM.sub(MAT.glass);
      alb = select(is(MAT.glass).and(gt.greaterThan(0.05)), vec3(mix(float(0.07), float(0.015), smoothstep(0.15, 0.75, gt.sub(0.1).div(0.35)))), alb);
      // prairie dust on the lower body; it also dulls the gloss
      const dust = smoothstep(1.0, 0.15, vH).mul(vDirt);
      alb = mix(alb, vec3(0.42, 0.38, 0.31), dust.mul(0.6));
      rough = mix(rough, float(0.6), dust);
      // trailer sides: vertical panel seams every 1.22 m (plate vans' splice lines), antialiased and faded out once
      // a seam is under a pixel; they set the scale of a 16 m box (lane 7, 2.3)
      const sz = vLz.div(1.22), fz = fwidth(sz), seam = smoothstep(fz.add(0.004), float(0.004), abs(fract(sz.add(0.5)).sub(0.5)));
      alb = alb.mul(float(1).sub(seam.mul(0.35).mul(smoothstep(0.12, 0.03, fz)).mul(select(is(MAT.panel).and(abs(vLnx).greaterThan(0.9)), float(1), float(0)))));
      // geometric specular AA (Tokuyoshi and Kaplanyan 2021, lane 7 finding 7): where the normal turns within a
      // pixel the lobe widens, so a far car's glint dims and spreads instead of flickering
      const dn = dFdx(N), dm = dFdy(N);
      rough = sqrt(rough.mul(rough).add(min(dot(dn, dn).add(dot(dm, dm)).mul(0.3183), 0.18)));
      const cosV = max(dot(N, V), 0);
      const F = f0.add(float(1).sub(f0).mul(pow(float(1).sub(cosV), 5)).mul(float(1).sub(rough)));
      // the environment: sky above the horizon, lit ground below it (the horizon line on every side panel); a rough
      // surface looks along a direction bent toward its normal (a cheap blur)
      const R = reflect(V.negate(), N), Rb = normalize(mix(R, N, rough));
      const sky = u.atmo.skyRadiance(normalize(vec3(Rb.x, max(Rb.y, 0.02), Rb.z))).mul(u.skyGain);
      const gnd = u.sunTint.mul(u.sunGain).mul(max(u.sunDir.y, 0)).add(u.skyTint.mul(u.ambientGain)).mul(0.13).mul(u.exposure);
      const env = mix(gnd, sky, smoothstep(-0.08, 0.05, Rb.y));
      const lobe = pow(max(dot(R, u.sunDir), 0), mix(float(600), float(6), rough)).mul(mix(float(40), float(0.4), rough));
      // metallic paint: a broad gray lobe under the coat (Guenther et al.: flakes integrate into it at range)
      const Rm = normalize(mix(R, N, 0.55));
      const envM = mix(gnd, u.atmo.skyRadiance(normalize(vec3(Rm.x, max(Rm.y, 0.02), Rm.z))).mul(u.skyGain), smoothstep(-0.2, 0.1, Rm.y));
      const broad = envM.add(u.sunTint.mul(u.sunGain).mul(pow(max(dot(R, u.sunDir), 0), 8)).mul(1.5)).mul(vMetal).mul(float(1).sub(dust))
        .mul(select(is(MAT.paint), float(1), float(0)));
      const spec = F.mul(env.add(u.sunTint.mul(u.sunGain).mul(lobe))).add(broad.mul(float(1).sub(F)));
      const c = shade(u, alb.mul(float(1).sub(F)), N, p, { spec, hemi: 1 });
      // lamps: unlit lenses by day (heads as running lights), lit at dusk (heads, tails, the red rows, amber markers)
      const on = mix(float(0.15), float(2.4), u.lightsOn), one = (k) => select(is(k), float(1), float(0));
      const lit = vec3(1, 0.06, 0.02).mul(one(MAT.tail)).add(vec3(1, 0.5, 0.05).mul(one(MAT.amber))).mul(on)
        .add(vec3(1, 0.95, 0.85).mul(one(MAT.head)).mul(mix(float(0.3), float(3), u.lightsOn)));
      // conspicuity tape is retroreflective (lane 8): it returns a headlight's beam toward the lamp, in a cone of a
      // degree or so (Class 2 tape is specified at 0.2 and 0.5 degree observation angles), so it flares only for an
      // eye near the light. The lamps are the 12 nearest vehicles' (nightpool.js); none by day, so the loop never runs
      const retro = vec3(0).toVar(), tape = is(MAT.tape).or(is(MAT.tapeRed));
      If(tape.and(u.carN.greaterThan(0.5)), () => {
        Loop({ start: int(0), end: int(u.carN), type: 'int' }, ({ i }) => {
          const A = u.carA.element(i), Bf = u.carB.element(i);
          const d = A.xyz.add(vec3(0, 0.75, 0)).sub(p), r = length(d), Ld = d.div(r);
          const beam = smoothstep(0.9, 0.98, dot(vec3(Bf.x, 0, Bf.y), Ld.negate())); // inside the low beam
          const obs = pow(max(dot(Ld, V), 0), 4000); // ~1 degree half width
          retro.addAssign(vec3(A.w.mul(beam).mul(obs).mul(max(dot(N, Ld), 0)).mul(2500).div(max(r.mul(r), 25))));
        });
      });
      return c.add(lit).add(retro.mul(alb.mul(1.4)));
    })();
  }
  const kitBodies = new THREE.Mesh(kg, kitMat);
  kitBodies.name = 'car-kit-bodies';

  // ---------- wheels ----------
  const wheelMat = new THREE.MeshBasicNodeMaterial();
  const q0 = W0.element(instanceIndex), q1 = W1.element(instanceIndex);
  const wr = q1.x, ww = q1.y, spin = q1.z;
  const lp = positionLocal;
  const cy = cos(spin), sy = sin(spin);
  const ry = lp.y.mul(cy).sub(lp.z.mul(sy)), rz = lp.y.mul(sy).add(lp.z.mul(cy));
  const wyaw = q0.w;
  const wf = vec3(sin(wyaw), 0, cos(wyaw)), wrt = vec3(wf.z.negate(), 0, wf.x);
  wheelMat.positionNode = q0.xyz.add(wrt.mul(lp.x.mul(ww))).add(wf.mul(rz.mul(wr))).add(vec3(0, ry.mul(wr), 0));
  const vRad = varying(length(positionGeometry.yz)), vSide = varying(abs(positionGeometry.x)); // template coords (positionLocal is world once positionNode is set)
  // the template normal through the same spin and yaw (unscaled by width and radius, then renormalized)
  const gn = normalGeometry, gny = gn.y.mul(cy).sub(gn.z.mul(sy)), gnz = gn.y.mul(sy).add(gn.z.mul(cy));
  const vWN = varying(wrt.mul(gn.x.div(ww)).add(wf.mul(gnz.div(wr))).add(vec3(0, gny.div(wr), 0)));
  wheelMat.colorNode = Fn(() => {
    const p = positionWorld, N = normalize(vWN), V = normalize(cameraPosition.sub(p));
    // steel or alloy rim inside the lip, a darker hub, black rubber outside; the rim gets a sky reflection
    const rim = step(vRad, 0.645), hub = step(vRad, 0.22);
    const c = mix(vec3(0.03), mix(vec3(0.42, 0.42, 0.44), vec3(0.16), hub), rim);
    const R = reflect(V.negate(), N);
    const sky = u.atmo.skyRadiance(normalize(vec3(R.x, max(R.y, 0.02), R.z))).mul(u.skyGain);
    const fres = float(0.04).add(float(0.96).mul(pow(float(1).sub(max(dot(N, V), 0)), 5)));
    return shade(u, c, N, p, { spec: sky.mul(fres).mul(mix(float(0.15), float(0.8), rim)).mul(smoothstep(-0.3, 0.05, R.y)) });
  })();
  const wheels = new THREE.Mesh(wheelTemplate(22), wheelMat); // 22 sides: 14 read as faceted up close
  wheels.name = 'car-wheels';

  // ---------- blob shadows ----------
  const shMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const sL = pA.x.mul(sc).add(0.8), sW = pA.y.mul(sc).add(0.5);
  const qv = positionGeometry; // plane template in [-0.5, 0.5]^2 (x across, z along); the raw attribute (positionLocal
  // is the displaced position once positionNode is set, so a varying of it carries world coordinates)
  // the sun pushes the shadow away from it a little
  const sunOff = u.sunDir.xz.negate().div(max(u.sunDir.y, 0.25)).mul(0.25);
  shMat.positionNode = r0.xyz.add(f.mul(qv.z.mul(sL))).add(rgt.mul(qv.x.mul(sW))).add(vec3(sunOff.x, 0.04, sunOff.y));
  const vQ = varying(vec2(qv.x, qv.z));
  shMat.colorNode = vec3(0, 0, 0);
  shMat.opacityNode = Fn(() => {
    const d = max(abs(vQ.x).mul(2), abs(vQ.y).mul(2));
    return smoothstep(1, 0.55, d).mul(0.55).mul(max(u.sunDir.y, 0).mul(1.5).min(1).mul(0.6).add(0.4));
  })();
  const plane = new THREE.PlaneGeometry(1, 1);
  plane.rotateX(-Math.PI / 2);
  const shadows = new THREE.Mesh(plane, shMat);
  shadows.name = 'car-shadows';
  shadows.renderOrder = 1;

  // ---------- lamp glows (cars research 04, 2.8; lane 8 night constellation): one camera-facing additive sprite per
  // kit lamp record (heads, tails, the red ID and clearance rows, amber and red side markers), LS slots per body;
  // at least ~2 px wide so a lamp never vanishes between pixels; a lamp glows only toward the side it faces (markers
  // over a wide angle); haze dims them with distance ----------
  const lampRec = [], lampRange = new Float32Array(PRESET.length * 4);
  for (const a of kitArch) { lampRange[a * 4] = lampRec.length; lampRange[a * 4 + 1] = kitLamps[a].length; lampRec.push(...kitLamps[a]); }
  const LS = Math.max(...kitArch.map((a) => kitLamps[a].length));
  const lt0 = attributeArray(lampRec.length, 'vec4'), lt1 = attributeArray(lampRec.length, 'vec4'), lr = attributeArray(PRESET.length, 'vec4');
  lampRec.forEach((q, i) => { lt0.value.array.set(q.slice(0, 4), i * 4); lt1.value.array.set(q.slice(4, 7), i * 4); });
  lr.value.array.set(lampRange);
  const LT0 = rd(lt0, lampRec.length), LT1 = rd(lt1, lampRec.length), LR = rd(lr, PRESET.length);
  const gMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  {
    const bi = instanceIndex.div(uint(LS)), k = instanceIndex.mod(uint(LS));
    const g0 = B0.element(bi), g1 = B1.element(bi), rg = LR.element(uint(g1.x)), gsc = g1.y;
    const has = float(k).lessThan(rg.y);
    const li = uint(rg.x).add(k).min(uint(lampRec.length - 1));
    const l0 = LT0.element(li), l1 = LT1.element(li), kind = l0.w;
    const gf = vec3(sin(g0.w), 0, cos(g0.w)), gr = vec3(gf.z, 0, gf.x.negate()); // the kit basis
    const fw = gr.mul(l1.x).add(vec3(0, l1.y, 0)).add(gf.mul(l1.z));
    const lens = g0.xyz.add(gr.mul(l0.x.mul(gsc))).add(vec3(0, l0.y.mul(gsc), 0)).add(gf.mul(l0.z.mul(gsc)));
    const toCam = cameraPosition.sub(lens), dist = length(toCam), vdir = toCam.div(dist);
    const mark = kind.greaterThan(1.5);
    const facing = select(mark, smoothstep(-0.25, 0.35, dot(fw, vdir)), smoothstep(0.05, 0.5, dot(fw, vdir)));
    const size = max(select(mark, float(0.15), float(0.4)), dist.mul(select(mark, float(0.003), float(0.0045)))).mul(mix(float(0.5), float(1), u.lightsOn));
    // pulled toward the camera by half its size so the body it sits on does not cut the sprite
    const ctr = lens.add(vdir.mul(size.mul(0.5).add(0.03)));
    const bx = normalize(cross(vec3(0, 1, 0), vdir)), by = normalize(cross(vdir, bx));
    const q = positionGeometry; // plane template [-0.5, 0.5]^2 in x, y
    gMat.positionNode = select(has, ctr.add(bx.mul(q.x.mul(size))).add(by.mul(q.y.mul(size))), vec3(0, -10000, 0));
    // by day only the running lights show, faintly; at dusk everything comes up, markers dimmer than tails
    const red = vec3(1, 0.07, 0.03);
    const col = select(kind.lessThan(0.5), vec3(1, 0.93, 0.8).mul(mix(float(0.12), float(1.4), u.lightsOn)),
      select(kind.lessThan(1.5), red.mul(1.2), select(kind.lessThan(2.5), red.mul(0.7), vec3(1, 0.5, 0.08).mul(0.7))).mul(u.lightsOn));
    const vQ = uv().sub(0.5), vC = varying(col.mul(facing)), vT = varying(u.atmo.aerial(lens, cameraPosition).T);
    gMat.colorNode = Fn(() => {
      const r2 = dot(vQ, vQ).mul(4);
      const glow = exp(r2.mul(-3)).mul(0.35).add(exp(r2.mul(-14)).mul(0.9)).add(exp(r2.mul(-60)).mul(2));
      return vC.mul(glow).mul(vT);
    })();
  }
  const sprite = new THREE.PlaneGeometry(1, 1);
  const glows = new THREE.Mesh(sprite, gMat);
  glows.name = 'car-lamp-glows';
  glows.renderOrder = 2;

  for (const m of [kitBodies, wheels, shadows, glows]) { m.frustumCulled = false; m.count = 0; group.add(m); }

  // ---------- CPU: records for the vehicles near the camera ----------
  const stats = { vehicles: 0, bodies: 0, wheels: 0 };
  function follow(camera, p, t) {
    group.visible = p.traffic > 0.5 && p.road > 0.5;
    if (!group.visible) return;
    const cam = camera.position;
    const list = trafficAt(p, t, cam.x, cam.z, p.trafficRange);
    const off = roadOffCpu(p);
    const A0 = b0.value.array, A1 = b1.value.array, A2 = b2.value.array, Q0 = w0.value.array, Q1 = w1.value.array;
    let nb = 0, nw = 0;
    // a body's wheels: singles on cars, the RV and a tractor's steer axle; truck axles carry duals (two 0.27 m tires,
    // 3 cm apart, outer face 2 cm inside the body), so the gap between them reads from the side and behind
    const wheelsOf = (a, x, y, z, yaw, Lb, W, rolled) => {
      const [axles, wr] = axlesOf(a, Lb, W / PRESET[a][1]);
      const spin = -(rolled / wr) % (Math.PI * 2);
      const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -fz, rz = fx;
      axles.forEach((ax, i) => {
        const along = Lb / 2 - ax, duals = a >= ARCH.tractor && a !== ARCH.rv && !(TRACTORS[a] && i === 0);
        const tw = a >= ARCH.tractor && a !== ARCH.rv ? 0.27 : 0.24;
        for (const sd of [-1, 1]) for (const k of duals ? [0, 1] : [0]) {
          if (nw >= MAXW) return;
          const off = W / 2 - 0.02 - tw / 2 - k * (tw + 0.03);
          Q0[nw * 4] = x + fx * along + rx * sd * off; Q0[nw * 4 + 1] = y + wr; Q0[nw * 4 + 2] = z + fz * along + rz * sd * off;
          Q0[nw * 4 + 3] = yaw;
          Q1[nw * 4] = wr; Q1[nw * 4 + 1] = tw; Q1[nw * 4 + 2] = spin; Q1[nw * 4 + 3] = 0;
          nw++;
        }
      });
    };
    const heads = []; // lead bodies' headlamps: x, y, z, forward x, z (nightpool.js)
    for (const v of list) {
      const dir = v.d === 0 ? 1 : -1;
      let back = 0; // distance from the vehicle's front to this body's front, along the road
      const chain = KINDS[v.kind].chain;
      const pr = (k) => rnd(v.seed, v.id, k, 3);
      // paint for the leading body; trailers have their own fleet colors
      const pc = paintOf(pr);
      const dirt = 0.2 + 0.8 * pr(2);
      for (let ci = 0; ci < chain.length && nb < MAXB; ci++) {
        const a = chain[ci];
        const P = PRESET[a];
        const sz = TOWED.has(a) ? 1 : 0.97 + 0.06 * pr(10 + ci);
        const Lb = P[0] * sz;
        const zc = v.z - dir * (back + Lb / 2);
        const slope = (p.roadCurve * 2 * Math.PI / p.roadCurveLen) * Math.cos(2 * Math.PI * zc / p.roadCurveLen);
        const x = roadCenterXcpu(p, zc) - dir * (off + (v.lane === 0 ? LANE : -LANE));
        const yaw = Math.atan2(slope * dir, dir);
        const y = groundYcpu(p, x, zc);
        A0[nb * 4] = x; A0[nb * 4 + 1] = y; A0[nb * 4 + 2] = zc; A0[nb * 4 + 3] = yaw;
        A1[nb * 4] = a; A1[nb * 4 + 1] = sz; A1[nb * 4 + 2] = 0; A1[nb * 4 + 3] = 0;
        if (ci === 0) heads.push([x + Math.sin(yaw) * Lb / 2, y, zc + Math.cos(yaw) * Lb / 2, Math.sin(yaw), Math.cos(yaw)]);
        const col = a === ARCH.trailer ? TRAILER_PAINT[Math.floor(pr(20) * TRAILER_PAINT.length)]
          : a === ARCH.hopper || a === ARCH.pup ? [0.62, 0.63, 0.62] : a === ARCH.rv || a === ARCH.reefer ? [0.86, 0.85, 0.82]
          : a === ARCH.flatbed || a === ARCH.flatbedEmpty ? [0.2, 0.15, 0.1] : a === ARCH.dolly ? [0.55, 0.56, 0.55] : a >= ARCH.tankLead && a <= ARCH.tankSemi ? [0.82, 0.82, 0.8] : a === ARCH.endTandem || a === ARCH.endTridem ? (pr(21) < 0.5 ? [0.7, 0.7, 0.68] : [0.6, 0.61, 0.62])
          : a === ARCH.belly ? [[0.7, 0.7, 0.68], [0.5, 0.06, 0.04], [0.7, 0.55, 0.08]][Math.floor(pr(21) * 3)] : pc; // flatbed: the oak deck
        A1[nb * 4 + 3] = col === pc ? pc[3] : 0; A2[nb * 4] = col[0]; A2[nb * 4 + 1] = col[1]; A2[nb * 4 + 2] = col[2]; A2[nb * 4 + 3] = TOWED.has(a) ? dirt * 0.5 : dirt;
        nb++;
        // wheels: axles at the front overhang and the wheelbase (trucks: tandems)
        wheelsOf(a, x, y, zc, yaw, Lb, P[1] * sz, v.s - back);
        back += nextFront(a, chain[ci + 1], Lb, sz);
      }
    }
    // grid-road vehicles: straight chains along the section lines
    const gl = gridTrafficAt(p, t, cam.x, cam.z, Math.min(p.trafficRange, 4000));
    for (const v of gl) {
      const chain = GRID_KINDS[v.kind].chain;
      const pr = (k) => rnd(v.seed, v.id, k, 5);
      const pc = paintOf(pr);
      const dirt = 0.5 + 0.5 * pr(2); // gravel roads: dusty
      const yaw = Math.atan2(v.hx, v.hz);
      const fx = v.hx, fz = v.hz, rx = -fz, rz = fx;
      let back = 0;
      for (let ci = 0; ci < chain.length && nb < MAXB; ci++) {
        const a = chain[ci], P = PRESET[a];
        const sz = TOWED.has(a) ? 1 : 0.97 + 0.06 * pr(10 + ci);
        const Lb = P[0] * sz;
        const x = v.x - fx * (back + Lb / 2), z = v.z - fz * (back + Lb / 2);
        const y = groundYcpu(p, x, z);
        A0[nb * 4] = x; A0[nb * 4 + 1] = y; A0[nb * 4 + 2] = z; A0[nb * 4 + 3] = yaw;
        A1[nb * 4] = a; A1[nb * 4 + 1] = sz; A1[nb * 4 + 2] = 0; A1[nb * 4 + 3] = 0;
        if (ci === 0) heads.push([x + fx * Lb / 2, y, z + fz * Lb / 2, fx, fz]);
        const col = a === ARCH.hopper ? [0.5, 0.42, 0.3] : pc;
        A1[nb * 4 + 3] = col === pc ? pc[3] : 0; A2[nb * 4] = col[0]; A2[nb * 4 + 1] = col[1]; A2[nb * 4 + 2] = col[2]; A2[nb * 4 + 3] = dirt;
        nb++;
        wheelsOf(a, x, y, z, yaw, Lb, P[1] * sz, v.s - back);
        back += nextFront(a, chain[ci + 1], Lb, sz);
      }
    }
    stats.grid = gl.length;
    // headlights on the pavement (nightpool.js): the 12 nearest vehicles within 300 m, as the lights come on
    if (u.carA) {
      const dk = Math.min(1, Math.max(0, (-1 - p.sunElevation) / 3)); // only once it is dark (-1 to -4 deg)
      const on = u.lightsOn.value * p.nightLights * dk * dk * (3 - 2 * dk);
      let nc = 0;
      if (on > 0.3) {
        heads.sort((a, b) => Math.hypot(a[0] - cam.x, a[2] - cam.z) - Math.hypot(b[0] - cam.x, b[2] - cam.z));
        for (const h of heads) {
          if (nc >= u.carA.array.length || Math.hypot(h[0] - cam.x, h[2] - cam.z) > 300) break;
          u.carA.array[nc].set(h[0], h[1], h[2], 1.6 * on);
          u.carB.array[nc].set(h[3], h[4], 0, 0);
          nc++;
        }
      }
      u.carN.value = nc;
      stats.nearHead = nc ? [Math.round(u.carA.array[0].x), Math.round(u.carA.array[0].z), +u.carB.array[0].x.toFixed(2), +u.carB.array[0].y.toFixed(2)] : null;
    }
    // kit buckets: copy each kit body's records into its archetype's run; one indirect draw per run
    let nk = 0;
    const KA = [k0.value.array, k1.value.array, k2.value.array], BA = [A0, A1, A2], ind = kitInd.array;
    kitArch.forEach((a, i) => {
      const first = nk;
      for (let j = 0; j < nb; j++) if (A1[j * 4] === a) { for (let q = 0; q < 3; q++) for (let k = 0; k < 4; k++) KA[q][nk * 4 + k] = BA[q][j * 4 + k]; nk++; }
      ind[i * 5] = kitRange[a][1]; ind[i * 5 + 1] = nk - first; ind[i * 5 + 2] = kitRange[a][0]; ind[i * 5 + 3] = 0; ind[i * 5 + 4] = first;
    });
    kitInd.needsUpdate = true;
    for (const a of [k0, k1, k2]) a.value.needsUpdate = true;
    kitBodies.count = Math.max(nk, 1); kitBodies.visible = nk > 0;
    stats.kit = nk;
    for (const a of [b0, b1, b2, w0, w1]) a.value.needsUpdate = true;
    shadows.count = nb;
    glows.count = nb * LS;
    wheels.count = nw;
    stats.vehicles = list.length; stats.bodies = nb; stats.wheels = nw;
  }
  function dispose() { for (const m of [kitBodies, wheels, shadows, glows]) { m.geometry.dispose(); m.material.dispose(); } }
  return { group, follow, dispose, stats };
}
