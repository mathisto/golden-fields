// Farm machinery at work (docs/research/machinery/SYNTHESIS.md): a field, not agents. A field's hash says whether a
// machine works it and when; where the machine is at time t is a closed-form coverage schedule (straight passes on
// the field's own lines, U-turns on the headland). The CPU lays out each machine near the camera as a handful of box
// parts and wheels (instanced, shaped in the vertex shader like the rolling stock); thin parts (the sprayer boom)
// are clamped to a pixel so they never shimmer.
//   sprayer   a self-propelled high-clearance sprayer on a canola field's tramlines (landcover trackDist: the boom
//             spacing and per-field phase, so its wheels run in the tracks the canopy already shows)
import * as THREE from 'three/webgpu';
import {
  float, vec3, sin, cos, max, abs, mix, select, step, smoothstep, normalize, cross, dot, dFdx, dFdy, Fn, varying,
  attributeArray, storage, instanceIndex, positionGeometry, positionWorld, cameraPosition, length,
  cameraProjectionMatrix, screenSize, fract, atan,
} from 'three/tsl';
import { shade } from './light.js';
import { groundYcpu } from './road.js';
import { fieldsOfQuarterCpu, Q, BOOM, GAUGE } from './landcover.js';

const U32 = 4294967296;
const MAXP = 512, MAXW = 256; // box parts, wheels
const RANGE = 3500;
const CANOLA = 0;

function h01(a, b, c) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const fract1 = (x) => x - Math.floor(x);

// ---------- coverage schedule: straight passes across-spaced by w, U-turns of radius w/2 on alternate ends ----------
// s: arc length since the start; passes along `a` from a0 to a1 (the turn circles stay inside), centers c[k].
// Returns { a, c, ha, hc } (position along/across, unit heading along/across) or null past the last pass.
export function coverage(s, a0, a1, cs, w) {
  const R = w / 2, straight = a1 - a0 - 2 * R, L = straight + Math.PI * R;
  const k = Math.floor(s / L);
  if (k < 0 || k >= cs.length) return null;
  const u = s - k * L, fwd = k % 2 === 0;
  const lo = a0 + R, hi = a1 - R;
  if (u <= straight || k === cs.length - 1) {
    if (u > straight) return null;
    return { a: fwd ? lo + u : hi - u, c: cs[k], ha: fwd ? 1 : -1, hc: 0, k };
  }
  const th = (u - straight) / R; // 0..pi
  const end = fwd ? hi : lo, sg = fwd ? 1 : -1, dc = Math.sign(cs[k + 1] - cs[k]) || 1;
  return { a: end + sg * R * Math.sin(th), c: cs[k] + dc * (R - R * Math.cos(th)), ha: sg * Math.cos(th), hc: dc * Math.sin(th), k };
}

export function createMachinery(u) {
  const group = new THREE.Group();
  // ---------- box parts: (x, y, z, yaw), (sx, sy, sz, kind), (r, g, b, _) ----------
  const pa = [0, 1, 2].map(() => attributeArray(MAXP, 'vec4'));
  const [p0, p1, p2] = pa.map((a) => storage(a.value, 'vec4', MAXP).toReadOnly().element(instanceIndex));
  const boxMat = new THREE.MeshBasicNodeMaterial();
  {
    const q = positionGeometry;
    const kind = p1.w; // 0 plain, 1 glass, 2 boom truss, 3 tank (rounded)
    const dist = length(p0.xyz.sub(cameraPosition));
    const wpp = dist.mul(2).div(cameraProjectionMatrix.element(1).y.mul(screenSize.y));
    const sz = max(p1.xyz, vec3(wpp.mul(1.1))); // thin parts never below a pixel
    // tank: the top corners pulled in (a rounded drum along z)
    const isTank = step(2.5, kind).mul(step(kind, 3.5));
    const yu = q.y.add(0.5);
    const lx = q.x.mul(mix(float(1), float(0.7), isTank.mul(smoothstep(0.6, 1, yu)).mul(abs(q.x).mul(2))));
    const ly = q.y.mul(mix(float(1), float(0.85), isTank.mul(smoothstep(0.3, 0.5, abs(q.x)))));
    const local = vec3(lx, ly, q.z).mul(sz);
    const c = cos(p0.w), s = sin(p0.w);
    boxMat.positionNode = p0.xyz.add(vec3(local.x.mul(c).add(local.z.mul(s)), local.y, local.z.mul(c).sub(local.x.mul(s))));
    const vQ = varying(q), vK = varying(kind), vC = varying(p2.xyz), vS = varying(p1.xyz);
    boxMat.colorNode = Fn(() => {
      const p = positionWorld;
      const nF = normalize(cross(dFdx(p), dFdy(p)));
      const N = select(dot(nF, cameraPosition.sub(p)).lessThan(0), nF.negate(), nF);
      const glass = step(0.5, vK).mul(step(vK, 1.5));
      const boom = step(1.5, vK).mul(step(vK, 2.5));
      // boom truss: diagonal lacing along its length, read as lighter steel against the dark gaps
      const along = vQ.x.mul(vS.x).div(max(vS.y, 0.1));
      const lace = step(0.75, abs(fract(along.add(vQ.y)).sub(0.5)).mul(2)).max(step(0.42, abs(vQ.y)));
      let col = vC.mul(mix(float(1), mix(float(0.35), float(1), lace), boom));
      col = mix(col, vec3(0.04, 0.05, 0.06), glass);
      return shade(u, col, N, p);
    })();
  }
  const boxes = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1, 1, 4, 1), boxMat);
  boxes.name = 'machine-parts';

  // ---------- wheels: (x, y, z, yaw), (radius, width, spin, _) ----------
  const wa = [0, 1].map(() => attributeArray(MAXW, 'vec4'));
  const [w0, w1] = wa.map((a) => storage(a.value, 'vec4', MAXW).toReadOnly().element(instanceIndex));
  const wheelMat = new THREE.MeshBasicNodeMaterial();
  {
    const q = positionGeometry; // cylinder along y, radius 1, height 1
    const cs = cos(w1.z), ss = sin(w1.z);
    // spin about the axle (local y before the axle is laid across: x and z rotate)
    const rx = q.x.mul(cs).sub(q.z.mul(ss)), rz = q.x.mul(ss).add(q.z.mul(cs));
    const local = vec3(q.y.mul(w1.y), rx.mul(w1.x), rz.mul(w1.x)); // axle along x
    const c = cos(w0.w), s = sin(w0.w);
    wheelMat.positionNode = w0.xyz.add(vec3(local.x.mul(c).add(local.z.mul(s)), local.y, local.z.mul(c).sub(local.x.mul(s))));
    const vQ = varying(q);
    wheelMat.colorNode = Fn(() => {
      const p = positionWorld;
      const nF = normalize(cross(dFdx(p), dFdy(p)));
      const N = select(dot(nF, cameraPosition.sub(p)).lessThan(0), nF.negate(), nF);
      const r = length(vQ.xz);
      const hub = step(r, 0.45).mul(step(0.45, abs(vQ.y))); // the rim on the faces
      const lug = step(0.5, fract(atan(vQ.z, vQ.x).mul(28 / (2 * Math.PI)))).mul(step(0.97, r)); // tread lugs
      const col = mix(mix(vec3(0.035), vec3(0.06), lug), vec3(0.55, 0.55, 0.5), hub);
      return shade(u, col, N, p);
    })();
  }
  const wheels = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 20, 1), wheelMat);
  wheels.name = 'machine-wheels';
  for (const m of [boxes, wheels]) { m.frustumCulled = false; m.count = 0; group.add(m); }

  // ---------- CPU layout ----------
  let np = 0, nw = 0, P0, P1, P2, W0, W1;
  // a part at machine-local (right, up, forward) offset, size (across, up, along), kind, color
  function part(m, lx, ly, lz, sx, sy, sz, kind, col) {
    if (np >= MAXP) return;
    const i = np * 4, c = Math.cos(m.yaw), s = Math.sin(m.yaw);
    // the template's +z is forward; yaw rotates it like the shader (x' = x c + z s, z' = z c - x s)
    P0[i] = m.x + lx * c + lz * s; P0[i + 1] = m.y + ly; P0[i + 2] = m.z + lz * c - lx * s; P0[i + 3] = m.yaw;
    P1[i] = sx; P1[i + 1] = sy; P1[i + 2] = sz; P1[i + 3] = kind;
    P2[i] = col[0]; P2[i + 1] = col[1]; P2[i + 2] = col[2];
    np++;
  }
  function wheel(m, lx, lz, R, W) {
    if (nw >= MAXW) return;
    const i = nw * 4, c = Math.cos(m.yaw), s = Math.sin(m.yaw);
    W0[i] = m.x + lx * c + lz * s; W0[i + 1] = m.y + R; W0[i + 2] = m.z + lz * c - lx * s; W0[i + 3] = m.yaw;
    W1[i] = R; W1[i + 1] = W; W1[i + 2] = -m.dist / R; W1[i + 3] = 0;
    nw++;
  }

  // the sprayer, built along +z (forward), wheels on the tramline pair GAUGE apart (dimensions: lane 2)
  const SPRAYER = { R: 0.92, W: 0.38, base: 4.47, clear: 1.5 }; // lane 2: wheelbase ~4.47 m, clearance 1.2-1.5 m (SNIPPET)
  function sprayer(m, paint) {
    const { R, W, base, clear } = SPRAYER, half = GAUGE / 2;
    for (const [lx, lz] of [[-half, base / 2], [half, base / 2], [-half, -base / 2], [half, -base / 2]]) wheel(m, lx, lz, R, W);
    // legs from the axles up to the frame, the frame, the cab up front, the tank in the middle, the engine behind
    for (const [lx, lz] of [[-half, base / 2], [half, base / 2], [-half, -base / 2], [half, -base / 2]]) part(m, lx, clear / 2 + 0.5, lz, 0.22, clear - 0.2, 0.3, 0, [0.12, 0.12, 0.12]);
    part(m, 0, clear + 0.2, 0, 1.2, 0.35, base + 1.2, 0, [0.1, 0.1, 0.1]);
    part(m, 0, clear + 1.3, base / 2 + 0.2, 1.9, 1.75, 1.8, 0, paint); // cab body
    part(m, 0, clear + 1.72, base / 2 + 0.25, 1.95, 0.72, 1.6, 1, paint); // cab glass band (pillars and roof left in paint)
    part(m, 0, clear + 2.24, base / 2 + 0.2, 2.0, 0.12, 1.95, 0, [0.85, 0.85, 0.82]); // roof
    part(m, 0, clear + 1.0, -0.3, 1.7, 1.45, 2.5, 3, [0.86, 0.86, 0.84]); // product tank (~1000 gal), white
    part(m, 0, clear + 0.85, -base / 2 - 0.4, 1.5, 1.1, 1.5, 0, paint); // engine hood
    // the boom: a center section and two wings at the rear, ~0.5 m above the canopy (truss pattern)
    const by = 1.75, bz = -base / 2 - 1.3;
    part(m, 0, by, bz, 3.2, 0.55, 0.25, 2, [0.62, 0.62, 0.6]);
    for (const sgn of [-1, 1]) part(m, sgn * (BOOM / 4 + 0.8), by, bz, BOOM / 2 - 1.6, 0.5, 0.16, 2, [0.62, 0.62, 0.6]);
  }

  const stats = { sprayers: 0, parts: 0, near: null }; // near: the closest machine [x, z, yaw deg], for cameras
  const PAINTS = [[0.55, 0.12, 0.08], [0.16, 0.34, 0.14], [0.78, 0.62, 0.12], [0.8, 0.8, 0.78]]; // red, green, yellow, white (generic)
  function follow(camera, p, t) {
    group.visible = (p.machinery ?? 1) > 0.5;
    if (!group.visible) return;
    P0 = pa[0].value.array; P1 = pa[1].value.array; P2 = pa[2].value.array; W0 = wa[0].value.array; W1 = wa[1].value.array;
    np = 0; nw = 0;
    let sprayers = 0, nd = Infinity;
    stats.near = null;
    const cx = camera.position.x, cz = camera.position.z;
    const q0 = Math.floor((cx - RANGE) / Q), q1 = Math.floor((cx + RANGE) / Q);
    const s0 = Math.floor((cz - RANGE) / Q), s1 = Math.floor((cz + RANGE) / Q);
    for (let qi = q0; qi <= q1; qi++) for (let qj = s0; qj <= s1; qj++) {
      for (const f of fieldsOfQuarterCpu(p, qi, qj)) {
        if (f.crop !== CANOLA) continue;
        const id = f.id / U32;
        if (h01(f.id | 0, 3, p.seed) > 0.12) continue; // a sprayer works ~1 canola field in 8 at some point (AUTO)
        // tramlines as in landcover trackDist: across coordinate s = x if ns else z, pair centers phase + (k + 1/2) w
        const ns = fract1(Math.fround(id * 7.3)) >= 0.5;
        const ph = fract1(Math.fround(id * 3.1)) * BOOM;
        const c0 = ns ? f.x0 : f.z0, c1 = ns ? f.x1 : f.z1, a0 = ns ? f.z0 : f.x0, a1 = ns ? f.z1 : f.x1;
        const cs = [];
        for (let k = Math.ceil((c0 + 8 - ph) / BOOM - 0.5); ph + (k + 0.5) * BOOM < c1 - 8; k++) cs.push(ph + (k + 0.5) * BOOM);
        if (cs.length < 2) continue;
        const v = 5.6; // m/s (20 km/h, UNVERIFIED)
        const R = BOOM / 2, L = a1 - a0 - 2 * R + Math.PI * R;
        const work = cs.length * L / v, period = work / 0.45; // at work 45% of the time (AUTO)
        const tl = fract1((t + h01(f.id | 0, 5, p.seed) * period) / period) * period;
        const g = coverage(tl * v, a0, a1, cs, BOOM);
        if (!g) continue;
        const x = ns ? g.c : g.a, z = ns ? g.a : g.c;
        if (Math.hypot(x - cx, z - cz) > RANGE) continue;
        const hx = ns ? g.hc : g.ha, hz = ns ? g.ha : g.hc;
        const m = { x, z, y: groundYcpu(p, x, z), yaw: Math.atan2(hx, hz), dist: tl * v };
        const d = Math.hypot(x - cx, z - cz);
        if (d < nd) { nd = d; stats.near = [Math.round(x), Math.round(z), Math.round(m.yaw * 180 / Math.PI)]; }
        sprayer(m, PAINTS[Math.floor(h01(f.id | 0, 7, p.seed) * PAINTS.length)]);
        sprayers++;
      }
    }
    for (const a of [...pa, ...wa]) a.value.needsUpdate = true;
    boxes.count = np; wheels.count = nw;
    stats.sprayers = sprayers; stats.parts = np;
  }
  function dispose() { for (const m of [boxes, wheels]) { m.geometry.dispose(); m.material.dispose(); } }
  return { group, follow, dispose, stats };
}
