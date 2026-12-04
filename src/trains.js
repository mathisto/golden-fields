// Freight trains on the CP line (docs/research/rail/SYNTHESIS.md, items 5-6): a traffic field like the cars, no
// simulation. Track 0 (west) runs north, track 1 (east) south; train j's head is at z0 + v t - j P (mirrored on
// track 1), P = v * headway; every vehicle sits at a fixed offset behind its head. A grain train is 2 locomotives,
// ~70 covered hoppers, a mid-train remote and ~70 more (~2.6 km, lane 2 OPENED); one in three carries gray potash
// hoppers instead. CPU records for the vehicles within range of the camera, two instanced meshes: bodies (shaped in
// the vertex shader from a box template) and dark trucks.
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, uint, sin, cos, max, min, abs, mix, clamp, smoothstep, select, step, normalize, cross, dot,
  dFdx, dFdy, Fn, varying, color, attributeArray, storage, instanceIndex, positionGeometry, positionWorld,
  cameraPosition, exp, uv, length, If, Discard, attribute, fwidth,
} from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shade } from './light.js';
import { railDeckCpu, TRACK_SEP } from './rail.js';

const MAXV = 640;
const LOCO = { L: 22.3, W: 3.0, H: 4.7 }; // lane 2, OPENED (GE ES44AC / AC4400CW)
const HOPPER = { L: 18.0, W: 3.2, H: 4.6 }; // lane 2 (length OPENED; height UNVERIFIED)
const GAP = 1.0; // coupled gap, UNVERIFIED
const SPEED = 24.7; // m/s (89 km/h, the 55 mph limit; lane 2 SNIPPET)
const RANGE = 5000;
// hopper paint: the old government cars in brown, orange, red, silver, blue; potash cars gray (colors only)
const HOPPER_PAINT = [[0.36, 0.24, 0.16], [0.62, 0.33, 0.15], [0.47, 0.19, 0.13], [0.62, 0.62, 0.6], [0.22, 0.32, 0.45], [0.42, 0.29, 0.2]];
const POTASH = [0.5, 0.51, 0.52];
const LOCO_RED = [0.62, 0.11, 0.08];

function h01(a, b, c) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// the consist: [kind, length] from the head backward (0 loco, 1 hopper)
function consist(j, track) {
  const n1 = 64 + Math.floor(h01(j, track, 1) * 12), n2 = 60 + Math.floor(h01(j, track, 2) * 12);
  const out = [[0, LOCO.L], [0, LOCO.L]];
  for (let i = 0; i < n1; i++) out.push([1, HOPPER.L]);
  out.push([0, LOCO.L]); // the mid-train remote
  for (let i = 0; i < n2; i++) out.push([1, HOPPER.L]);
  return out;
}

// the trains whose consist (up to ~2.8 km behind the head) comes within range of z = cz: track 0 (west) runs north
// (d = 1), track 1 south; train j's head is at hz = phase + d (v t - j P), P = v * headway. Pure: the picture and the
// sound (audio/scene.js) share it
export function trainsAround(p, t, cz, range) {
  const out = [], P = SPEED * p.trainHeadway * 60;
  if (p.rail < 0.5 || p.trains < 0.5) return out;
  for (let track = 0; track < 2; track++) {
    const d = track === 0 ? 1 : -1, base = (track === 0 ? 1700 : -5200) + d * SPEED * t;
    const x = p.railX + (track === 0 ? -TRACK_SEP / 2 : TRACK_SEP / 2);
    const j0 = Math.floor((d * (base - cz) - range - 3000) / P), j1 = Math.ceil((d * (base - cz) + range) / P);
    for (let j = j0; j <= j1; j++) out.push({ j, track, d, x, hz: base - d * j * P, cons: consist(j, track) });
  }
  return out;
}
export { SPEED as TRAIN_SPEED, LOCO, GAP as TRAIN_GAP };
// the lead locomotive's cab for the ride camera (main.js): the engineer's seat on the right, ~3 m behind the nose
export function trainEyes(p, t, cz, range) {
  return trainsAround(p, t, cz, range).map((tr) => {
    const z = tr.hz - tr.d * 3, x = tr.x - tr.d * 0.8; // right of heading (0, d) is (-d, 0)
    return { key: `t${tr.track}:${tr.j}`, x, y: railDeckCpu(p, z) + 0.27 + 3.4, z, hx: 0, hz: tr.d, len: LOCO.L };
  });
}

// The body template, in a normalized space (x across, y 0 at the frame to 1 at the roof, z along, front +0.5): a
// locomotive box, its handrails and a hopper box, each carrying its shape in `lq` and its `part` (0 locomotive, 1
// hopper, 2 handrail); a part that is not the instance's kind collapses to a point. An ES44AC is a full-width frame with
// a walkway on top, a long hood about 2 m wide on it, the cab at the front full width and a low short nose ahead of it
// (as one deformed box with a shallow inward bend it read as a box car with hooked door lines)
const DECK = 0.17; // walkway over the frame: (1.75 - 1.15) / (4.7 - 1.15)
// per row along: [z, top (0..1; DECK collapses the row onto the walkway), width (0..1 of W)]
const LZ = [[-0.5, DECK, 0.68], [-0.47, DECK, 0.68], [-0.47, 0.92, 0.68], ...Array.from({ length: 11 }, (_, i) => [-0.47 + (i + 1) * 0.72 / 12, 0.92, 0.68]),
  [0.25, 0.92, 0.68], [0.25, 1, 0.97], [0.36, 1, 0.97], [0.4, 1, 0.97], [0.4, 0.62, 0.8], [0.478, 0.6, 0.8], [0.485, DECK, 0.8], [0.5, DECK, 0.8]];
function bodyTemplate() {
  const box = new THREE.BoxGeometry(1, 1, 1, 6, 8, LZ.length - 1);
  const P = box.attributes.position, lq = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const [z, top, w] = LZ[Math.round((P.getZ(i) + 0.5) * (LZ.length - 1))];
    const ky = Math.round((P.getY(i) + 0.5) * 8); // rows up: 0 floor, 1 the walkway edge, 2 the hood's foot, 3-8 the hood
    const y = ky === 0 ? 0 : ky <= 2 ? DECK : DECK + (top - DECK) * (ky - 2) / 6;
    lq.set([P.getX(i) * (ky <= 1 ? 1 : w), y, z], i * 3);
  }
  const parts = [];
  const part = (g, lqArr, k) => {
    g.setAttribute('lq', new THREE.BufferAttribute(lqArr, 3));
    g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(k), 1));
    g.deleteAttribute('normal'); g.deleteAttribute('uv');
    parts.push(g);
  };
  part(box, lq, 0);
  // handrails along both walkways, 1 m over them: a top rail and posts every ~1.6 m (white, UNVERIFIED for CP)
  const RY = DECK + 1.0 / 3.55;
  const bar = (x, y, z, sx, sy, sz) => {
    const g = new THREE.BoxGeometry(sx, sy, sz); g.translate(x, y, z);
    part(g, g.attributes.position.array.slice(), 2);
  };
  for (const sx of [-1, 1]) {
    const x = sx * 0.48;
    bar(x, RY, -0.11, 0.016, 0.013, 0.72);
    for (let k = 0; k <= 10; k++) bar(x, (DECK + RY) / 2, -0.47 + k * 0.072, 0.014, RY - DECK, 0.0019);
  }
  // the old cylindrical government hopper (lane 2: cylindrical steel, four bottom hoppers, 59 ft): the box's cross
  // section mapped onto a circle 3.3 m across from the frame line to the roof, four trapezoid pockets between the trucks
  // pulled down to ~0.55 m over the rail and narrowed toward their gates (a box with a rounded roof and sloped ends read
  // as a slab on a post, its ribs bent along the slopes)
  const hb = new THREE.BoxGeometry(1, 1, 1, 8, 8, 40), HP = hb.attributes.position, hq = new Float32Array(HP.count * 3);
  for (let i = 0; i < HP.count; i++) {
    const x = HP.getX(i), y = HP.getY(i), z = HP.getZ(i), l = Math.hypot(x, y);
    const k = l > 1e-6 ? Math.max(Math.abs(x), Math.abs(y)) / l : 1;
    const X = x * k, Y = y * k; // on the circle of radius 0.5 (the end faces: the disk)
    const zc = Math.min(Math.max(Math.round((z + 0.225) / 0.15), 0), 3) * 0.15 - 0.225; // the nearest pocket center
    const tri = Math.abs(z) < 0.3 ? Math.min(Math.max((1 - Math.abs(z - zc) / 0.075) * 1.6, 0), 1) : 0;
    const t = Math.min(Math.max((-Y - 0.1) / 0.35, 0), 1), w = tri * t * t * (3 - 2 * t);
    hq.set([X * (1 - 0.55 * w), 0.52 + Y * 0.96 - 0.21 * w, z], i * 3);
  }
  part(hb, hq, 1);
  return mergeGeometries(parts);
}

export function createTrains(u) {
  const group = new THREE.Group();
  const a0 = attributeArray(MAXV, 'vec4'), a1 = attributeArray(MAXV, 'vec4');
  const R0 = storage(a0.value, 'vec4', MAXV).toReadOnly(), R1 = storage(a1.value, 'vec4', MAXV).toReadOnly();
  const r0 = R0.element(instanceIndex), r1 = R1.element(instanceIndex); // (x, y, z, dir +-1), (kind, r, g, b)
  const kind = r1.x;
  const isLoco = kind.lessThan(0.5);
  const L = select(isLoco, float(LOCO.L), float(HOPPER.L)), W = select(isLoco, float(LOCO.W), float(HOPPER.W));
  const H = select(isLoco, float(LOCO.H), float(HOPPER.H));
  const dir = r0.w;

  // ---------- bodies: the template (bodyTemplate), the instance's own part of it ----------
  const bodyMat = new THREE.MeshBasicNodeMaterial();
  {
    const lq = attribute('lq', 'vec3'), part = attribute('part', 'float');
    const mine = select(isLoco, part.notEqual(1), part.equal(1));
    const frame = float(1.15); // body floor above the rail head (trucks below)
    const local = vec3(lq.x.mul(W), frame.add(lq.y.mul(H.sub(frame))), lq.z.mul(L));
    const yaw = select(dir.greaterThan(0), float(0), float(Math.PI));
    const c = cos(yaw), s = sin(yaw);
    const wp = r0.xyz.add(vec3(local.x.mul(c).add(local.z.mul(s)), local.y, local.z.mul(c).sub(local.x.mul(s))));
    bodyMat.positionNode = select(r1.y.lessThan(-0.5).or(mine.not()), vec3(0, -1e5, 0), wp);
    const vQ = varying(lq), vLoco = varying(select(isLoco, float(1), float(0))), vPaint = varying(r1.yzw);
    const vRail = varying(select(part.equal(2), float(1), float(0)));
    bodyMat.colorNode = Fn(() => {
      const p = positionWorld;
      const nF = normalize(cross(dFdx(p), dFdy(p)));
      const N = select(dot(nF, cameraPosition.sub(p)).lessThan(0), nF.negate(), nF);
      // hoppers: ribs along the side, grime toward the bottom and the bays
      // (hoops, faded out once a rib is under a pixel: at 100 m they beat into moire)
      const rib = step(0.82, abs(vQ.z.mul(16).fract().sub(0.5)).mul(2)).mul(0.12).mul(float(1).sub(vLoco))
        .mul(float(1).sub(smoothstep(0.15, 0.4, fwidth(vQ.z.mul(16)))));
      const grime = smoothstep(0.5, 0.05, vQ.y).mul(0.35);
      let col = vPaint.mul(float(1).sub(rib)).mul(float(1).sub(grime));
      // the hopper's roof: a dark running board along the top over the hatches (without it a cylinder read as a tank car)
      col = mix(col, vec3(0.16, 0.15, 0.14), float(1).sub(vLoco).mul(step(abs(vQ.x), 0.09)).mul(step(0.93, vQ.y)));
      // locomotives: a white band along the hood, the windshield on the cab's front wall over the nose, a yellow/black
      // band on the hood's rear wall
      const band = vLoco.mul(step(0.5, vQ.y)).mul(step(vQ.y, 0.62)).mul(step(vQ.z, 0.24)).mul(step(-0.465, vQ.z));
      const glass = vLoco.mul(step(0.395, vQ.z)).mul(step(vQ.z, 0.405)).mul(step(0.66, vQ.y)).mul(step(vQ.y, 0.9)).mul(step(abs(vQ.x), 0.44));
      const rear = vLoco.mul(step(vQ.z, -0.465)).mul(step(0.2, vQ.y));
      const stripes = step(0.5, vQ.x.add(vQ.y).mul(4).fract());
      col = mix(col, vec3(0.85, 0.84, 0.8), band);
      col = mix(col, mix(vec3(0.05), vec3(0.85, 0.7, 0.1), stripes), rear);
      col = mix(col, vec3(0.03, 0.035, 0.04), glass);
      // the long hood's doors (dark seams every ~1.3 m below the band), the cab's side windows, the radiator grille at
      // the rear top (a locomotive read as a red box)
      const hoodZ = step(vQ.z, 0.24).mul(step(-0.46, vQ.z));
      const seam = step(0.9, abs(vQ.z.mul(17).fract().sub(0.5)).mul(2)).mul(step(DECK + 0.03, vQ.y)).mul(step(vQ.y, 0.5)).mul(hoodZ);
      const sideWin = step(0.27, vQ.z).mul(step(vQ.z, 0.38)).mul(step(0.66, vQ.y)).mul(step(vQ.y, 0.86)).mul(step(0.45, abs(vQ.x)));
      const grille = step(vQ.z, -0.3).mul(step(-0.46, vQ.z)).mul(step(0.7, vQ.y)).mul(step(abs(vQ.z.mul(60).fract().sub(0.5)), 0.25));
      // the frame below the walkway dark, its top edge (the walkway's nosing) a light line, the walkway plate dark
      const sill = vLoco.mul(step(vQ.y, DECK - 0.004)).mul(step(0.06, vQ.y));
      const plate = vLoco.mul(step(DECK - 0.004, vQ.y)).mul(step(vQ.y, DECK + 0.004)).mul(step(0.35, abs(vQ.x)));
      col = mix(col, col.mul(0.45), seam.mul(vLoco));
      col = mix(col, vec3(0.03, 0.035, 0.04), sideWin.mul(vLoco));
      col = mix(col, vec3(0.08, 0.07, 0.07), grille.mul(vLoco));
      col = mix(col, vec3(0.07, 0.065, 0.06), sill);
      col = mix(col, vec3(0.75, 0.72, 0.6), sill.mul(step(DECK - 0.02, vQ.y)));
      col = mix(col, vec3(0.11, 0.105, 0.1), plate);
      col = mix(col, vec3(0.06), step(vQ.y, 0.06));
      col = mix(col, vec3(0.8, 0.78, 0.72), vRail);
      return shade(u, col, N, p);
    })();
  }
  const bodyGeo = bodyTemplate();
  const bodies = new THREE.Mesh(bodyGeo, bodyMat);
  bodies.name = 'train-bodies';

  // ---------- trucks: two per vehicle, and a fuel tank between a locomotive's ----------
  // (three instances per vehicle; the third is the locomotive's fuel tank, hidden under a hopper. Without it the sky
  // showed between a locomotive's trucks and the body floated over them, R1)
  const truckMat = new THREE.MeshBasicNodeMaterial();
  {
    const vi = instanceIndex.div(uint(3)), k = instanceIndex.mod(uint(3));
    const t0 = R0.element(vi), t1 = R1.element(vi);
    const loco = t1.x.lessThan(0.5);
    const tl = select(loco, float(LOCO.L), float(HOPPER.L));
    const isTank = k.equal(uint(2));
    const off = select(k.equal(uint(0)), tl.mul(0.36), select(k.equal(uint(1)), tl.mul(-0.36), float(0)));
    const q = positionGeometry;
    // a truck: 2.6 m wide, 1.15 m tall (up to the body's floor), 4.2 m (three axles) or 2.6 m long; the tank: 2.7 m wide, 9 m long, from
    // 0.35 m up to the frame
    const sz = select(isTank, float(9), select(loco, float(4.2), float(2.6)));
    const local = select(isTank, vec3(q.x.mul(2.7), q.y.add(0.5).mul(0.8).add(0.35), q.z.mul(sz)),
      vec3(q.x.mul(2.6), q.y.add(0.5).mul(1.15), q.z.mul(sz).add(off)));
    const yaw = select(t0.w.greaterThan(0), float(0), float(Math.PI));
    const c = cos(yaw), s = sin(yaw);
    const hide = t1.y.lessThan(-0.5).or(isTank.and(loco.not()));
    truckMat.positionNode = select(hide, vec3(0, -1e5, 0),
      t0.xyz.add(vec3(local.x.mul(c).add(local.z.mul(s)), local.y, local.z.mul(c).sub(local.x.mul(s)))));
    const vQ = varying(q), vTank = varying(select(isTank, float(1), float(0))), vAx = varying(select(loco, float(3), float(2)));
    const vN = varying(normalize(vec3(q.x.mul(c).add(q.z.mul(s)), q.y.mul(0.6), q.z.mul(c).sub(q.x.mul(s)))));
    truckMat.colorNode = Fn(() => {
      // wheels on the truck's sides: one dark disc per axle with a lighter rim and hub, the side frame over them
      const za = vQ.z.add(0.5).mul(vAx); // 0..axles along the truck
      const wz = za.fract().sub(0.5), wy = vQ.y.add(0.5).sub(0.4);
      const r = length(vec2(wz.mul(1.19), wy.mul(1.05))); // 0.46 m wheels (33 in)
      const side = step(0.45, abs(vQ.x));
      const wheel = step(r, 0.42).mul(side);
      const rim = step(0.34, r).mul(wheel), hub = step(r, 0.1).mul(wheel);
      const bar = step(0.4, vQ.y.add(0.5)).mul(step(vQ.y.add(0.5), 0.72));
      const frameBar = bar.mul(side);
      // only the parts are solid: wheels, the side frame, the bolster and springs at the middle, the top under the
      // body; the rest is air (a solid box read as a black block with wheels painted on, the ballast hidden behind it)
      const bolster = step(abs(vQ.z), select(vAx.greaterThan(2.5), float(0.06), float(0.1))).mul(step(0.3, vQ.y.add(0.5)));
      const endF = step(0.45, abs(vQ.z)).mul(float(1).sub(side));
      const topF = step(0.45, vQ.y).mul(float(1).sub(side)).mul(float(1).sub(endF)).mul(step(abs(vQ.z), 0.12)); // the bolster across
      const solid = max(max(wheel, frameBar), max(bolster.mul(side), max(endF.mul(bar), topF)));
      If(solid.add(vTank).lessThan(0.5), () => { Discard(); });
      let col = vec3(0.05, 0.045, 0.04);
      col = mix(col, vec3(0.13, 0.1, 0.08), wheel); // rusty steel
      col = mix(col, vec3(0.2, 0.17, 0.14), rim.add(hub).min(1));
      col = mix(col, vec3(0.07, 0.065, 0.06), frameBar);
      // the tank: dark gray, rounded toward its top and bottom
      const tankC = vec3(0.1, 0.1, 0.1).mul(mix(0.7, 1.2, smoothstep(-0.5, 0.3, vQ.y)));
      col = mix(col, tankC, vTank);
      return shade(u, col, normalize(vN), positionWorld);
    })();
  }
  const trucks = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), truckMat);
  trucks.name = 'train-trucks';

  // ---------- headlights: two glows per leading locomotive at dusk (as the cars' lamps) ----------
  const gMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  {
    const vi = instanceIndex.div(uint(2)), k = instanceIndex.mod(uint(2));
    const t0 = R0.element(vi), t1 = R1.element(vi);
    const lead = t1.x.lessThan(-0.25).and(t1.x.greaterThan(-0.75)); // kind -0.5 marks a train's lead unit
    const f = vec3(0, 0, t0.w);
    const side = select(k.equal(uint(0)), float(-0.6), float(0.6));
    const ctr = t0.xyz.add(f.mul(LOCO.L * 0.48 + 0.05)).add(vec3(side.mul(0.7), 3.0, 0)); // in the nose's face
    const toCam = cameraPosition.sub(ctr);
    const dist = length(toCam);
    const vdir = toCam.div(dist);
    const facing = smoothstep(0.1, 0.6, dot(f, vdir));
    const size = max(float(0.5), dist.mul(0.0045)).mul(mix(float(0.6), float(1), u.lightsOn));
    const bx = normalize(cross(vec3(0, 1, 0), vdir)), by = normalize(cross(vdir, bx));
    const q = positionGeometry;
    gMat.positionNode = select(lead, ctr.add(bx.mul(q.x.mul(size))).add(by.mul(q.y.mul(size))), vec3(0, -1e5, 0));
    const vI = varying(facing), vT = varying(u.atmo.aerial(ctr, cameraPosition).T);
    gMat.colorNode = Fn(() => {
      const r2 = dot(uv().sub(0.5), uv().sub(0.5)).mul(4);
      const glow = exp(r2.mul(-3)).mul(0.35).add(exp(r2.mul(-14)).mul(0.9)).add(exp(r2.mul(-60)).mul(2));
      return vec3(1, 0.95, 0.85).mul(mix(float(0.25), float(1.6), u.lightsOn)).mul(glow).mul(vI).mul(vT);
    })();
  }
  const glows = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), gMat);
  glows.name = 'train-lights';
  glows.renderOrder = 2;

  for (const m of [bodies, trucks, glows]) { m.frustumCulled = false; m.count = 0; group.add(m); }

  const stats = { trains: 0, vehicles: 0 };
  function follow(camera, p, t) {
    group.visible = p.rail > 0.5 && p.trains > 0.5;
    if (!group.visible) return;
    const A0 = a0.value.array, A1 = a1.value.array;
    const cz = camera.position.z;
    let n = 0, trains = 0;
    for (const { j, track, d, x, hz, cons } of trainsAround(p, t, cz, RANGE)) {
      const potash = h01(j * 7919 + 13, track * 31 + 5, 7) < 0.33;
      let back = 0, any = false;
      for (let i = 0; i < cons.length && n < MAXV; i++) {
        const [k, len] = cons[i];
        const zc = hz - d * (back + len / 2);
        back += len + GAP;
        if (Math.abs(zc - cz) > RANGE) continue;
        any = true;
        const pc = k === 0 ? LOCO_RED : potash ? POTASH : HOPPER_PAINT[Math.floor(h01(j * 977 + i, track, 3) * HOPPER_PAINT.length)];
        const fade = 0.75 + 0.35 * h01(j * 977 + i, track, 5); // weathering
        A0[n * 4] = x; A0[n * 4 + 1] = railDeckCpu(p, zc) + 0.27; A0[n * 4 + 2] = zc; A0[n * 4 + 3] = d;
        A1[n * 4] = i === 0 ? -0.5 : k; A1[n * 4 + 1] = pc[0] * fade; A1[n * 4 + 2] = pc[1] * fade; A1[n * 4 + 3] = pc[2] * fade;
        n++;
      }
      if (any) trains++;
    }
    for (const a of [a0, a1]) a.value.needsUpdate = true;
    bodies.count = n; trucks.count = n * 3; glows.count = n * 2;
    stats.trains = trains; stats.vehicles = n;
  }
  function dispose() { for (const m of [bodies, trucks, glows]) { m.geometry.dispose(); m.material.dispose(); } }
  return { group, follow, dispose, stats };
}
export { min, clamp, vec2 };
