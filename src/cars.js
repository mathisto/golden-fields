// Cars on Highway 1 (track D, docs/research/cars/SYNTHESIS.md). Traffic is a field, not agents: every vehicle is a
// pure function of (seed, t). Per lane, one stream whose vehicles all follow time-shifted copies of
// one trajectory (constant lane speed), so they can never overlap (research lane 3). Slots of SLOT seconds hold
// 0-3 vehicles at hashed headways; the slots near the camera are found by inverting position -> entry time.
// Vehicles are chains of bodies (a semi is a tractor plus a trailer; a B-train two hoppers; a pickup may tow an RV).
// One body template (a lofted superellipse, research lane 2) is shaped in the vertex shader from per-archetype
// presets; wheels are a second instanced mesh; a soft blob shadow sits under each body.
// CPU builds the records (float64), the GPU only shapes and shades them.
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, vec4, uint, int, sin, cos, mix, clamp, max, min, abs, pow, sign, smoothstep, select, step,
  normalize, cross, dot, length, dFdx, dFdy, reflect, attributeArray, storage, instanceIndex, positionLocal, positionGeometry,
  positionWorld, cameraPosition, varying, color, Fn, exp, uv, uniform, attribute,
} from 'three/tsl';
import { KITS, TRACTOR, HOPPER, LIGHT, RV } from './cars/kits.js';
import { MAT } from './cars/mesh.js';
import { shade } from './light.js';
import { hash2 } from './noise.js';
import { roadCenterXcpu, groundYcpu, roadOffCpu } from './road.js';
import { GRID_NS, GRID_EW } from './landcover.js';
import { valleyClearCpu } from './valley.js';

const MAXB = 256, MAXW = 1536;
const SLOT = 9; // s
const LANE = 1.85; // m, lane center from the centerline (3.7 m lanes)

// presets per archetype: [L, W, H, wheelbase/L, frontOverhang/L, hood/L, cab/L, rake/L, rearRake/L, rearH/H,
//   belt/H, clearance, wheelR, n, glass, noseH/H]
//   rearH: height of the rear deck as a fraction of H (1 = boxy van/SUV/trailer); glass 0 = no windows
export const ARCH = {
  sedan: 0, crossover: 1, pickup: 2, minivan: 3, van: 4, tractor: 5, trailer: 6, hopper: 7, rv: 8, pup: 9,
};
const PRESET = [
  [4.75, 1.82, 1.43, 0.58, 0.19, 0.22, 0.30, 0.10, 0.12, 0.70, 0.62, 0.14, 0.32, 5.0, 1, 0.55], // sedan
  [4.65, 1.85, 1.70, 0.585, 0.18, 0.19, 0.48, 0.10, 0.06, 0.90, 0.56, 0.21, 0.36, 5.5, 1, 0.55], // crossover
  [5.89, 2.03, 1.95, 0.625, 0.15, 0.26, 0.28, 0.06, 0.01, 0.58, 0.56, 0.23, 0.40, 6.5, 1, 0.62], // pickup
  [5.19, 1.99, 1.77, 0.595, 0.17, 0.15, 0.62, 0.12, 0.04, 0.92, 0.52, 0.16, 0.34, 5.5, 1, 0.52], // minivan
  [6.70, 2.07, 2.80, 0.56, 0.16, 0.13, 0.80, 0.08, 0.02, 1.00, 0.42, 0.20, 0.36, 7.0, 1, 0.38], // cargo van
  [8.60, 2.44, 4.05, 0.70, 0.158, 0.23, 0.33, 0.08, 0.02, 0.33, 0.45, 0.45, 0.52, 6.0, 1, 0.42], // tractor (sleeper; drawn by the kit, src/cars/kits.js)
  [16.15, 2.60, 4.11, 0.80, 0.03, 0.00, 1.00, 0.00, 0.00, 1.00, 0.30, 1.05, 0.50, 9.0, 0, 1.00], // 53 ft van
  [8.60, 2.59, 3.66, 0.80, 0.03, 0.00, 1.00, 0.00, 0.00, 1.00, 0.30, 0.95, 0.50, 7.0, 0, 1.00], // Super B lead hopper (kit)
  [8.00, 2.44, 3.20, 0.60, 0.20, 0.00, 1.00, 0.02, 0.00, 1.00, 0.35, 0.40, 0.33, 7.0, 1, 0.80], // travel trailer
  [9.20, 2.59, 3.66, 0.80, 0.03, 0.00, 1.00, 0.00, 0.00, 1.00, 0.30, 0.95, 0.50, 7.0, 0, 1.00], // Super B pup hopper (kit)
];
// vehicle kinds: chains of bodies, weights from the July Highway 1 mix (research lane 1: trucks ~35% at the
// Manitoba border counts, ~2:1 single 53 ft vans to B-trains; light vehicles ~55% cars, 45% pickups/SUVs/vans)
const KINDS = [
  { w: 0.20, chain: [ARCH.sedan] },
  { w: 0.15, chain: [ARCH.crossover] },
  { w: 0.16, chain: [ARCH.pickup] },
  { w: 0.04, chain: [ARCH.minivan] },
  { w: 0.03, chain: [ARCH.van] },
  { w: 0.26, chain: [ARCH.tractor, ARCH.trailer] },
  { w: 0.12, chain: [ARCH.tractor, ARCH.hopper, ARCH.pup] },
  { w: 0.04, chain: [ARCH.pickup, ARCH.rv] },
];
// chains hang from hitches: the next body's front is this tractor's fifth wheel less the trailer's kingpin distance
// (08-truck-anatomy; replaces a fixed 0.9 m overlap that put the sleeper inside the trailer)
const PIN = { [ARCH.trailer]: 0.91, [ARCH.hopper]: 0.9, [ARCH.pup]: HOPPER.pin };
function nextFront(a, next, Lb, sz = 1) {
  if (next === undefined) return Lb;
  if (a === ARCH.tractor) return TRACTOR.fifth * sz - (PIN[next] ?? 0.9);
  if (a === ARCH.hopper) return HOPPER.fifth - (PIN[next] ?? 0.9); // the lead's own fifth wheel, over its deck
  return Lb + (next === ARCH.rv ? 0.1 : -0.9); // the RV's coupler tip just behind the bumper, over the ball
}
// axle positions, m back from the body's front, and the wheel radius
function axlesOf(a, Lb, sz) {
  const P = PRESET[a];
  if (a === ARCH.tractor) return [TRACTOR.axles.map((d) => d * sz), P[12] * sz];
  if (a === ARCH.trailer) return [[Lb - 3.82, Lb - 2.58], P[12]];
  if (a === ARCH.hopper) return [HOPPER.leadAxles, P[12]];
  if (a === ARCH.pup) return [HOPPER.pupAxles, P[12]];
  if (a === ARCH.rv) return [RV.axles, RV.r];
  return [LIGHT[a].axles.map((d) => d * sz), LIGHT[a].r * sz];
}
const chainLen = (chain) => chain.reduce((acc, c, i) => acc + nextFront(c, chain[i + 1], PRESET[c][0]), 0);
const KCUM = []; { let c = 0; for (const k of KINDS) { c += k.w; KCUM.push(c); } }
// paint (linear display colors), weights after North American 2025 popularity (lane 1): white 30, black 20,
// gray 21, silver 9, blue 9, red 7
const PAINT = [
  [0.80, 0.80, 0.78, 0.30], [0.035, 0.037, 0.04, 0.20], [0.26, 0.27, 0.28, 0.21], [0.55, 0.56, 0.57, 0.09],
  [0.06, 0.13, 0.32, 0.09], [0.45, 0.04, 0.04, 0.07], [0.08, 0.18, 0.10, 0.02], [0.40, 0.30, 0.18, 0.01],
  [0.70, 0.55, 0.10, 0.01],
];
const TRAILER_PAINT = [[0.85, 0.85, 0.83], [0.82, 0.82, 0.80], [0.60, 0.61, 0.62], [0.55, 0.08, 0.06], [0.08, 0.18, 0.40]];

const U32 = 4294967296;
const rnd = (seed, a, b, k) => hash2(seed + k * 7919, a, b) / U32;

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

export function trafficAt(p, t, camX, camZ, R) {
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

// ---------- the grid roads (docs/research/dust/SYNTHESIS.md): gravel section-line roads, a stream per road and
// direction at one speed (no overlaps), a vehicle every ~20 km on average (AUTO: real roads carry 5-40 a day, which
// would leave the view empty), driving on the right 2.2 m off the centerline; none in the valley band ----------
const GRID_KINDS = [
  { w: 0.6, chain: [ARCH.pickup], dust: 1 },
  { w: 0.14, chain: [ARCH.crossover], dust: 0.8 },
  { w: 0.2, chain: [ARCH.tractor, ARCH.hopper], dust: 2.2 }, // AP-42 weight term: 2.1x empty to 3.7x loaded
  { w: 0.06, chain: [ARCH.sedan], dust: 0.7 },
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
          if (!valleyClearCpu(p, x, z, 40)) continue;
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

// ---------- the renderer ----------
function bodyTemplate(S, R) {
  // stations: cap, S rings, cap; ring vertex (u along 0..1, ring angle j/R, cap flag)
  const pos = [];
  const st = [-1, ...Array.from({ length: S }, (_, i) => i / (S - 1)), 2];
  for (const u of st) for (let j = 0; j < R; j++) pos.push(u, j / R, 0);
  const idx = [];
  for (let a = 0; a < st.length - 1; a++) for (let j = 0; j < R; j++) {
    const i0 = a * R + j, i1 = a * R + ((j + 1) % R), i2 = i0 + R, i3 = i1 + R;
    idx.push(i0, i2, i1, i1, i2, i3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}
function wheelTemplate(N) {
  // a closed cylinder along local x (axle), radius 1, width 1: two rims + center points
  const pos = [], idx = [];
  for (const side of [-0.5, 0.5]) for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; pos.push(side, Math.cos(a), Math.sin(a)); }
  pos.push(-0.5, 0, 0, 0.5, 0, 0);
  const cA = 2 * N, cB = 2 * N + 1;
  for (let i = 0; i < N; i++) {
    const i1 = (i + 1) % N;
    idx.push(i, i1, N + i, i1, N + i1, N + i);
    idx.push(cA, i1, i, cB, N + i, N + i1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

export function createCars(u) {
  const group = new THREE.Group();
  const b0 = attributeArray(MAXB, 'vec4'), b1 = attributeArray(MAXB, 'vec4'), b2 = attributeArray(MAXB, 'vec4');
  const w0 = attributeArray(MAXW, 'vec4'), w1 = attributeArray(MAXW, 'vec4');
  const pre = attributeArray(PRESET.length * 4, 'vec4');
  { const a = pre.value.array; PRESET.forEach((q, i) => { for (let k = 0; k < 16; k++) a[i * 16 + k] = q[k]; }); }
  const rd = (attr, n) => storage(attr.value, 'vec4', n).toReadOnly();
  const B0 = rd(b0, MAXB), B1 = rd(b1, MAXB), B2 = rd(b2, MAXB), W0 = rd(w0, MAXW), W1 = rd(w1, MAXW);
  const PRE = rd(pre, PRESET.length * 4);

  // ---------- bodies ----------
  const bodyMat = new THREE.MeshBasicNodeMaterial();
  const r0 = B0.element(instanceIndex), r1 = B1.element(instanceIndex), r2 = B2.element(instanceIndex);
  const arch = uint(r1.x);
  const pA = PRE.element(arch.mul(4)), pB = PRE.element(arch.mul(4).add(1)), pC = PRE.element(arch.mul(4).add(2)), pD = PRE.element(arch.mul(4).add(3));
  const sc = r1.y; // per-instance size jitter
  const L = pA.x.mul(sc), Wd = pA.y.mul(sc), H = pA.z.mul(sc);
  const hood = pB.y, cab = pB.z, rake = pB.w, rrake = pC.x, rearH = pC.y, belt = pC.z, clr = pC.w;
  const nExp = pD.y, glassOn = pD.z, noseH = pD.w;
  const uu = clamp(positionLocal.x, 0, 1);
  const isCap = positionLocal.x.lessThan(0).or(positionLocal.x.greaterThan(1));
  const th = positionLocal.y.mul(Math.PI * 2);
  // top profile along the body (front = u 0): nose -> hood/cowl at belt -> windshield up to roof -> roof -> rear
  const seg = (x, a, b) => clamp(x.sub(a).div(max(b.sub(a), 1e-3)), 0, 1);
  const x1 = hood, x2 = hood.add(rake), x3 = hood.add(cab).sub(rrake), x4 = hood.add(cab);
  const beltH = belt.mul(H);
  const top = mix(H.mul(noseH), beltH.add(0.05), seg(uu, float(0), x1))
    .add(H.sub(beltH.add(0.05)).mul(seg(uu, x1, x2)))
    .sub(H.sub(H.mul(rearH)).mul(seg(uu, x3, x4)));
  // rounded ends for cars; windowless boxes (van trailers, hoppers) keep square ends, or the tractor shows through
  const bottom = clr.add(smoothstep(0.06, 0, uu).add(smoothstep(0.94, 1, uu)).mul(0.12).mul(glassOn));
  const halfW = Wd.mul(0.5).mul(mix(float(1).sub(glassOn.mul(0.14)), float(1), smoothstep(0, 0.1, uu))).mul(mix(float(1).sub(glassOn.mul(0.06)), float(1), smoothstep(1, 0.92, uu)));
  // superellipse ring: |cos|^(2/n), |sin|^(2/n) with signs; tumblehome narrows the greenhouse
  const ct = cos(th), stt = sin(th);
  const e = float(2).div(nExp);
  const ex = sign(ct).mul(pow(abs(ct), e)), ey = sign(stt).mul(pow(abs(stt), e));
  const y = bottom.add(top.sub(bottom).mul(ey.mul(0.5).add(0.5)));
  const tumble = float(1).sub(smoothstep(beltH, H, y).mul(0.14).mul(glassOn));
  const lat = select(isCap, float(0), ex.mul(halfW).mul(tumble));
  const yy = select(isCap, bottom.add(top).mul(0.5), y);
  const along = L.mul(float(0.5).sub(uu)); // front at +L/2
  const yaw = r0.w;
  const f = vec3(sin(yaw), 0, cos(yaw)), rgt = vec3(f.z.negate(), 0, f.x);
  const wp = r0.xyz.add(f.mul(along)).add(rgt.mul(lat)).add(vec3(0, yy, 0));
  // archetypes the part kit draws (overhaul, src/cars/): the tube folds them out of sight
  const kitMask = uniform(0, 'uint');
  bodyMat.positionNode = select(kitMask.shiftRight(arch).bitAnd(uint(1)).equal(uint(1)), vec3(0, -1e4, 0), wp);
  const vU = varying(uu), vY = varying(yy.div(H)), vLat = varying(abs(ex)), vTop = varying(top.div(H));
  const vPaint = varying(r2.xyz), vGlassOn = varying(glassOn), vX1 = varying(x1), vX4 = varying(x4), vBelt = varying(belt);
  const vDirt = varying(r2.w);
  bodyMat.colorNode = Fn(() => {
    const p = positionWorld;
    const nF = normalize(cross(dFdx(p), dFdy(p)));
    const V = normalize(cameraPosition.sub(p));
    const N = select(dot(nF, V).lessThan(0), nF.negate(), nF);
    // regions: glass band between the cowl and the rear of the cab above the beltline; tires/underbody below
    const inGlassX = step(vX1.add(0.01), vU).mul(step(vU, vX4.sub(0.01)));
    const inGlassY = step(vBelt.add(0.04), vY).mul(step(vY, vTop.sub(0.035)));
    const glass = inGlassX.mul(inGlassY).mul(vGlassOn);
    const under = step(vY, 0.16);
    // prairie dust on the lower body
    const dust = smoothstep(0.45, 0.1, vY).mul(vDirt);
    const paint = mix(vPaint, vec3(0.42, 0.38, 0.31), dust.mul(0.6));
    const base = mix(mix(paint, vec3(0.03), under), vec3(0.02, 0.025, 0.03), glass);
    // clearcoat / glass: the sky in the mirror direction, Schlick Fresnel (F0 0.04 paint, 0.05 glass)
    const cosV = max(dot(N, V), 0);
    const fres = float(0.04).add(float(0.96).mul(pow(float(1).sub(cosV), 5)));
    const R = reflect(V.negate(), N);
    const sky = u.atmo.skyRadiance(normalize(vec3(R.x, max(R.y, 0.02), R.z))).mul(u.skyGain);
    // a reflection pointing down sees the road, not the sky (the underbody of a semi glowed sky blue), and the
    // underbody has no clearcoat
    const spec = fres.mul(mix(float(0.7), float(1.2), glass)).mul(smoothstep(-0.3, 0.05, R.y)).mul(float(1).sub(under));
    // a sun glint: the windshield flash that gives cars away kilometers off
    const sunSpec = pow(max(dot(R, u.sunDir), 0), 400).mul(30).mul(u.sunTint).mul(mix(0.3, 1, glass));
    // reflections go through shade() so haze dims them with distance like the paint (07-vehicle-shading)
    let c = shade(u, base, N, p, { spec: sky.mul(spec).add(sunSpec.mul(fres)) });
    // tail and head lights: small masks at the ends at belt height
    const lamp = step(abs(vY.sub(vBelt.mul(0.85))), 0.06).mul(step(0.62, vLat)).mul(vGlassOn);
    const tail = lamp.mul(step(0.985, vU));
    const head = lamp.mul(step(vU, 0.015));
    // the front face below the lamps: a dark grille
    const grille = step(vU, 0.012).mul(step(vY, vBelt.mul(0.78))).mul(step(0.22, vY)).mul(step(vLat, 0.6)).mul(vGlassOn);
    c = mix(c, vec3(0.03), grille.mul(0.85));
    // daytime running lights in front (Canada, since 1990), unlit red lenses behind; both full on at dusk
    const headI = mix(float(0.9), float(3.2), u.lightsOn), tailI = mix(float(0.22), float(2.4), u.lightsOn);
    c = mix(c, vec3(0.25, 0.02, 0.02), tail.mul(0.8));
    return c.add(vec3(1, 0.06, 0.02).mul(tail).mul(tailI)).add(vec3(1, 0.95, 0.85).mul(head).mul(headI));
  })();
  const bodies = new THREE.Mesh(bodyTemplate(16, 16), bodyMat);
  bodies.name = 'car-bodies';

  // ---------- part-kit bodies (overhaul lead review v2): every kit archetype in one mesh, one indirect draw per
  // archetype bucket; records copied per bucket from the body records each frame ----------
  const kitArch = Object.keys(KITS).map(Number), kitRange = {};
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
        [MAT.tarp, vec3(0.09, 0.09, 0.085), 0.03, 0.55],
      ]) { const c = is(k); alb = select(c, a, alb); f0 = select(c, float(f), f0); rough = select(c, float(r), rough); }
      // prairie dust on the lower body; it also dulls the gloss
      const dust = smoothstep(1.0, 0.15, vH).mul(vDirt);
      alb = mix(alb, vec3(0.42, 0.38, 0.31), dust.mul(0.6));
      rough = mix(rough, float(0.6), dust);
      const cosV = max(dot(N, V), 0);
      const F = f0.add(float(1).sub(f0).mul(pow(float(1).sub(cosV), 5)).mul(float(1).sub(rough)));
      // the environment: sky above the horizon, lit ground below it (the horizon line on every side panel); a rough
      // surface looks along a direction bent toward its normal (a cheap blur)
      const R = reflect(V.negate(), N), Rb = normalize(mix(R, N, rough));
      const sky = u.atmo.skyRadiance(normalize(vec3(Rb.x, max(Rb.y, 0.02), Rb.z))).mul(u.skyGain);
      const gnd = u.sunTint.mul(u.sunGain).mul(max(u.sunDir.y, 0)).add(u.skyTint.mul(u.ambientGain)).mul(0.13).mul(u.exposure);
      const env = mix(gnd, sky, smoothstep(-0.08, 0.05, Rb.y));
      const lobe = pow(max(dot(R, u.sunDir), 0), mix(float(600), float(6), rough)).mul(mix(float(40), float(0.4), rough));
      const spec = F.mul(env.add(u.sunTint.mul(u.sunGain).mul(lobe)));
      const c = shade(u, alb.mul(float(1).sub(F)), N, p, { spec, hemi: 1 });
      // lamps: unlit lenses by day, lit at dusk (tails, the red ID row, amber markers)
      const on = mix(float(0.15), float(2.4), u.lightsOn);
      return c.add(vec3(1, 0.06, 0.02).mul(on).mul(select(is(MAT.tail), float(1), float(0))))
        .add(vec3(1, 0.5, 0.05).mul(on).mul(select(is(MAT.amber), float(1), float(0))));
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
  wheelMat.colorNode = Fn(() => {
    const p = positionWorld;
    const nF = normalize(cross(dFdx(p), dFdy(p)));
    const N = select(dot(nF, cameraPosition.sub(p)).lessThan(0), nF.negate(), nF);
    // the outer face: a steel rim with a darker hub and a ring of lug nuts, a black sidewall around it
    const face = step(0.45, vSide);
    const rim = step(vRad, 0.62).mul(face);
    const hub = step(vRad, 0.2).mul(face);
    const lip = smoothstep(0.55, 0.6, vRad).mul(rim);
    const c = mix(vec3(0.025), mix(vec3(0.5, 0.5, 0.52), vec3(0.22, 0.22, 0.24), hub.add(lip.mul(0.6)).min(1)), rim);
    return shade(u, c, N, p);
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

  // ---------- lamp glows (cars research 04, 2.8): at dusk distant traffic reads as pairs of lights ----------
  // four camera-facing sprites per body (two heads, two tails), additive, at least ~2 px wide so a lamp never
  // vanishes between pixels; only the side facing the camera glows; haze dims them with distance
  const gMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  {
    const bi = instanceIndex.div(uint(4)), k = instanceIndex.mod(uint(4));
    const g0 = B0.element(bi), g1 = B1.element(bi);
    const ga = uint(g1.x);
    const gA = PRE.element(ga.mul(4)), gC = PRE.element(ga.mul(4).add(2)), gD = PRE.element(ga.mul(4).add(3));
    const gsc = g1.y;
    const gL = gA.x.mul(gsc), gW = gA.y.mul(gsc), gH = gA.z.mul(gsc);
    const flags = uint(g1.z);
    const isTail = k.greaterThanEqual(uint(2));
    const has = select(isTail, flags.bitAnd(uint(2)).equal(uint(2)), flags.bitAnd(uint(1)).equal(uint(1))).and(gD.z.greaterThan(0.5));
    const side = select(k.mod(uint(2)).equal(uint(0)), float(-1), float(1));
    const gyaw = g0.w;
    const gf = vec3(sin(gyaw), 0, cos(gyaw)), grt = vec3(gf.z.negate(), 0, gf.x);
    const ctr = g0.xyz.add(gf.mul(select(isTail, gL.mul(-0.5).sub(0.02), gL.mul(0.5).add(0.02))))
      .add(grt.mul(side.mul(gW).mul(0.4))).add(vec3(0, gC.z.mul(gH).mul(0.85), 0));
    const toCam = cameraPosition.sub(ctr);
    const dist = length(toCam);
    const vdir = toCam.div(dist);
    const facing = smoothstep(0.05, 0.5, dot(select(isTail, gf.negate(), gf), vdir));
    const size = max(float(0.4), dist.mul(0.0045)).mul(mix(float(0.5), float(1), u.lightsOn));
    const bx = normalize(cross(vec3(0, 1, 0), vdir)), by = normalize(cross(vdir, bx));
    const q = positionGeometry; // plane template [-0.5, 0.5]^2 in x, y
    gMat.positionNode = select(has, ctr.add(bx.mul(q.x.mul(size))).add(by.mul(q.y.mul(size))), vec3(0, -10000, 0));
    const vQ = uv().sub(0.5), vI = varying(facing), vTail = varying(select(isTail, float(1), float(0)));
    const vT = varying(u.atmo.aerial(ctr, cameraPosition).T);
    gMat.colorNode = Fn(() => {
      const r2 = dot(vQ, vQ).mul(4);
      const glow = exp(r2.mul(-3)).mul(0.35).add(exp(r2.mul(-14)).mul(0.9)).add(exp(r2.mul(-60)).mul(2));
      // by day only the running lights show, faintly; at dusk heads and tails come up
      const I = mix(vec3(1, 0.93, 0.8).mul(mix(float(0.12), float(1.4), u.lightsOn)), vec3(1, 0.07, 0.03).mul(u.lightsOn.mul(1.2)), vTail);
      return I.mul(glow).mul(vI).mul(vT);
    })();
  }
  const sprite = new THREE.PlaneGeometry(1, 1);
  const glows = new THREE.Mesh(sprite, gMat);
  glows.name = 'car-lamp-glows';
  glows.renderOrder = 2;

  for (const m of [bodies, kitBodies, wheels, shadows, glows]) { m.frustumCulled = false; m.count = 0; group.add(m); }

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
    const heads = []; // lead bodies' headlamps: x, y, z, forward x, z (nightpool.js)
    for (const v of list) {
      const dir = v.d === 0 ? 1 : -1;
      let back = 0; // distance from the vehicle's front to this body's front, along the road
      const chain = KINDS[v.kind].chain;
      const pr = (k) => rnd(v.seed, v.id, k, 3);
      // paint for the leading body; trailers have their own fleet colors
      let pc = PAINT[PAINT.length - 1];
      { const x = pr(1); let c = 0; for (const q of PAINT) { c += q[3]; if (x < c) { pc = q; break; } } }
      const dirt = 0.2 + 0.8 * pr(2);
      for (let ci = 0; ci < chain.length && nb < MAXB; ci++) {
        const a = chain[ci];
        const P = PRESET[a];
        const sz = a >= ARCH.trailer ? 1 : 0.97 + 0.06 * pr(10 + ci);
        const Lb = P[0] * sz;
        const zc = v.z - dir * (back + Lb / 2);
        const slope = (p.roadCurve * 2 * Math.PI / p.roadCurveLen) * Math.cos(2 * Math.PI * zc / p.roadCurveLen);
        const x = roadCenterXcpu(p, zc) - dir * (off + (v.lane === 0 ? LANE : -LANE));
        const yaw = Math.atan2(slope * dir, dir);
        const y = groundYcpu(p, x, zc);
        A0[nb * 4] = x; A0[nb * 4 + 1] = y; A0[nb * 4 + 2] = zc; A0[nb * 4 + 3] = yaw;
        A1[nb * 4] = a; A1[nb * 4 + 1] = sz; A1[nb * 4 + 2] = (ci === 0 ? 1 : 0) + (ci === chain.length - 1 ? 2 : 0); A1[nb * 4 + 3] = 0;
        if (ci === 0) heads.push([x + Math.sin(yaw) * Lb / 2, y, zc + Math.cos(yaw) * Lb / 2, Math.sin(yaw), Math.cos(yaw)]);
        const col = a === ARCH.trailer ? TRAILER_PAINT[Math.floor(pr(20) * TRAILER_PAINT.length)]
          : a === ARCH.hopper || a === ARCH.pup ? [0.62, 0.63, 0.62] : a === ARCH.rv ? [0.86, 0.85, 0.82] : pc;
        A2[nb * 4] = col[0]; A2[nb * 4 + 1] = col[1]; A2[nb * 4 + 2] = col[2]; A2[nb * 4 + 3] = a >= ARCH.trailer ? dirt * 0.5 : dirt;
        nb++;
        // wheels: axles at the front overhang and the wheelbase (trucks: tandems)
        const [axles, wr] = axlesOf(a, Lb, sz);
        const wwid = a >= ARCH.tractor && a !== ARCH.rv ? 0.55 : 0.24;
        const half = P[1] * sz / 2 - wwid / 2 - 0.02;
        const spin = (v.s - back) / wr;
        const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -fz, rz = fx;
        for (const ax of axles) {
          const along = Lb / 2 - ax;
          for (const sd of [-1, 1]) {
            if (nw >= MAXW) break;
            Q0[nw * 4] = x + fx * along + rx * sd * half; Q0[nw * 4 + 1] = y + wr; Q0[nw * 4 + 2] = zc + fz * along + rz * sd * half;
            Q0[nw * 4 + 3] = yaw;
            Q1[nw * 4] = wr; Q1[nw * 4 + 1] = wwid; Q1[nw * 4 + 2] = -spin % (Math.PI * 2); Q1[nw * 4 + 3] = 0;
            nw++;
          }
        }
        back += nextFront(a, chain[ci + 1], Lb, sz);
      }
    }
    // grid-road vehicles: straight chains along the section lines
    const gl = gridTrafficAt(p, t, cam.x, cam.z, Math.min(p.trafficRange, 4000));
    for (const v of gl) {
      const chain = GRID_KINDS[v.kind].chain;
      const pr = (k) => rnd(v.seed, v.id, k, 5);
      let pc = PAINT[PAINT.length - 1];
      { const x = pr(1); let c = 0; for (const q of PAINT) { c += q[3]; if (x < c) { pc = q; break; } } }
      const dirt = 0.5 + 0.5 * pr(2); // gravel roads: dusty
      const yaw = Math.atan2(v.hx, v.hz);
      const fx = v.hx, fz = v.hz, rx = -fz, rz = fx;
      let back = 0;
      for (let ci = 0; ci < chain.length && nb < MAXB; ci++) {
        const a = chain[ci], P = PRESET[a];
        const sz = a >= ARCH.trailer ? 1 : 0.97 + 0.06 * pr(10 + ci);
        const Lb = P[0] * sz;
        const x = v.x - fx * (back + Lb / 2), z = v.z - fz * (back + Lb / 2);
        const y = groundYcpu(p, x, z);
        A0[nb * 4] = x; A0[nb * 4 + 1] = y; A0[nb * 4 + 2] = z; A0[nb * 4 + 3] = yaw;
        A1[nb * 4] = a; A1[nb * 4 + 1] = sz; A1[nb * 4 + 2] = (ci === 0 ? 1 : 0) + (ci === chain.length - 1 ? 2 : 0); A1[nb * 4 + 3] = 0;
        if (ci === 0) heads.push([x + fx * Lb / 2, y, z + fz * Lb / 2, fx, fz]);
        const col = a === ARCH.hopper ? [0.5, 0.42, 0.3] : pc;
        A2[nb * 4] = col[0]; A2[nb * 4 + 1] = col[1]; A2[nb * 4 + 2] = col[2]; A2[nb * 4 + 3] = dirt;
        nb++;
        const [axles, wr] = axlesOf(a, Lb, sz);
        const wwid = a >= ARCH.tractor && a !== ARCH.rv ? 0.55 : 0.24;
        const half = P[1] * sz / 2 - wwid / 2 - 0.02;
        const spin = (v.s - back) / wr;
        for (const ax of axles) {
          const along = Lb / 2 - ax;
          for (const sd of [-1, 1]) {
            if (nw >= MAXW) break;
            Q0[nw * 4] = x + fx * along + rx * sd * half; Q0[nw * 4 + 1] = y + wr; Q0[nw * 4 + 2] = z + fz * along + rz * sd * half;
            Q0[nw * 4 + 3] = yaw;
            Q1[nw * 4] = wr; Q1[nw * 4 + 1] = wwid; Q1[nw * 4 + 2] = -spin % (Math.PI * 2); Q1[nw * 4 + 3] = 0;
            nw++;
          }
        }
        back += nextFront(a, chain[ci + 1], Lb, sz);
      }
    }
    stats.grid = gl.length;
    // headlights on the pavement (nightpool.js): the 12 nearest vehicles within 300 m, as the lights come on
    if (u.carA) {
      const dk = Math.min(1, Math.max(0, (-1 - p.sunElevation) / 3)); // only once it is dark (-1 to -4 deg)
      const on = u.lightsOn.value * (p.nightLights ?? 1) * dk * dk * (3 - 2 * dk);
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
    kitMask.value = p.carKit > 0.5 ? kitArch.reduce((m, a) => m | (1 << a), 0) : 0;
    let nk = 0;
    const KA = [k0.value.array, k1.value.array, k2.value.array], BA = [A0, A1, A2], ind = kitInd.array;
    kitArch.forEach((a, i) => {
      const first = nk;
      if (kitMask.value) for (let j = 0; j < nb; j++) if (A1[j * 4] === a) { for (let q = 0; q < 3; q++) for (let k = 0; k < 4; k++) KA[q][nk * 4 + k] = BA[q][j * 4 + k]; nk++; }
      ind[i * 5] = kitRange[a][1]; ind[i * 5 + 1] = nk - first; ind[i * 5 + 2] = kitRange[a][0]; ind[i * 5 + 3] = 0; ind[i * 5 + 4] = first;
    });
    kitInd.needsUpdate = true;
    for (const a of [k0, k1, k2]) a.value.needsUpdate = true;
    kitBodies.count = Math.max(nk, 1); kitBodies.visible = nk > 0;
    stats.kit = nk;
    for (const a of [b0, b1, b2, w0, w1]) a.value.needsUpdate = true;
    bodies.count = shadows.count = nb;
    glows.count = nb * 4;
    wheels.count = nw;
    stats.vehicles = list.length; stats.bodies = nb; stats.wheels = nw;
  }
  function dispose() { for (const m of [bodies, kitBodies, wheels, shadows, glows]) { m.geometry.dispose(); m.material.dispose(); } }
  return { group, follow, dispose, stats };
}
