// Rail level crossings where an east-west grid road meets the CP line (docs/research/rail/01-track.md 2.5, Transport
// Canada grade crossing standards, OPENED; sound/04 section 8 for the timing):
//   ramp     the gravel road climbs 14 m to the 1 m grade line on each side; rubber panels between and around the
//            rails, the rail heads 2 cm proud with their flangeways
//   passive  a crossbuck (white, 50 mm red border, no text) with the "2" tracks plate on each approach, on the
//            driver's right, 4 m from the nearest rail, on a galvanized post with a white strip
//   active   (60% of crossings, UNVERIFIED share) a mast instead: crossbuck on top, a crossarm with two 300 mm red
//            lights each way on black backplates, the bell housing on the mast head; half of those also have a gate
//            (an arm 6 m long in 406 mm red and white bands with three red lamps, on a mechanism at the mast foot)
// The warning (crossingState) is a pure function of the trains (trains.js trainsAround): lights from WARN s before
// the nose arrives (TC: at least 20 s) until the gates are back up; the lights alternate at 55 per minute; the gate
// starts down 4 s after the lights and takes 10 s, rises 8 s after the tail clears. The bell (audio/scene.js) runs
// with the lights. Parts are instanced boxes rebuilt on the CPU each frame (a few crossings, ~40 parts each).
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, sin, cos, abs, max, min, mix, select, step, smoothstep, normalize, cross, dot, length, clamp,
  floor, fract, fwidth, Fn, varying, attributeArray, storage, instanceIndex, vertexIndex, uint, positionGeometry,
  positionWorld, cameraPosition, dFdx, dFdy, color, int,
} from 'three/tsl';
import { shade } from './light.js';
import { GRID_EW, valleyCoverCpu } from './landcover.js';
import { railDeckCpu, TRACK_SEP, TOP_HALF } from './rail.js';
import { trainsAround, TRAIN_SPEED, TRAIN_GAP } from './trains.js';
import { groundYcpu } from './road.js';
import { hash2 } from './noise.js';
import { palette } from './palette.js';
import { gnoiseNode } from './noise-gpu.js';

const U32 = 4294967296;
const RAMP = 14, ROAD = 4.5; // m of approach beyond the ballast top; half the gravel's width
const SURF = 0.25; // crossing surface over the deck (rail heads at 0.27)
const SIGN_X = TRACK_SEP / 2 + 0.72 + 4.0; // the post 4 m outside the nearest rail
const WARN = 25, GATE_DELAY = 4, GATE_DOWN = 10, GATE_UP = 8, FLASH = 55 / 60; // s; flashes per second per lamp
const MAXC = 8, MAXP = 512, NX = 40;

// crossings within R of z = cz: the E-W grid roads that meet the line on the open prairie (not on a valley wall or
// the trestle, where the road would meet a cut or pass under)
export function crossingsAround(p, cz, R) {
  const out = [];
  if (p.rail < 0.5 || p.gridRoads < 0.5) return out;
  for (let m = Math.ceil((cz - R) / GRID_EW - 0.5); (m + 0.5) * GRID_EW <= cz + R; m++) {
    const zc = (m + 0.5) * GRID_EW, x = p.railX, deck = railDeckCpu(p, zc);
    let ok = true;
    for (const dx of [-TOP_HALF - RAMP, -TOP_HALF, 0, TOP_HALF, TOP_HALF + RAMP]) {
      if (valleyCoverCpu(p, x + dx, zc) >= 0 || Math.abs(deck - 1 - groundYcpu(p, x + dx, zc)) > 1.5) { ok = false; break; }
    }
    if (!ok) continue;
    const h = hash2(p.seed + 6311, m, 17) / U32;
    out.push({ m, zc, x, deck, active: h < 0.6, gates: h < 0.3 });
  }
  return out;
}

// the warning at crossing c at time t: { on, off } of the current or next window (lights from on until the gates
// are up after off), and now: lit (0/1), gate (0 up .. 1 down), flash phase (0/1)
export function crossingState(p, t, c) {
  let on = Infinity, off = -Infinity;
  for (const tr of trainsAround(p, t, c.zc, 4000)) {
    const Lc = tr.cons.reduce((a, k) => a + k[1] + TRAIN_GAP, 0);
    const ta = (tr.d * (c.zc - tr.hz)) / TRAIN_SPEED, tt = ta + Lc / TRAIN_SPEED + 1; // nose arrives, tail clears
    if (tt < -GATE_UP - 1 || ta > WARN + 60) continue;
    on = Math.min(on, t + ta - WARN); off = Math.max(off, t + tt);
  }
  const lit = c.active && t >= on && t < off + (c.gates ? GATE_UP : 0) ? 1 : 0;
  const gate = !c.gates || !(t >= on) ? 0 : t < off ? Math.min(1, Math.max(0, (t - on - GATE_DELAY) / GATE_DOWN)) : Math.max(0, 1 - (t - off) / GATE_UP);
  return { on, off: off + (c.gates ? GATE_UP : 0), lit, gate, phase: Math.floor(t * FLASH) % 2 };
}

export function createCrossings(u, groundH) {
  const group = new THREE.Group();

  // ---------- ramps: (zc, deck, _, _) per crossing; a strip along x, 4 vertices per station ----------
  const ra = attributeArray(MAXC, 'vec4');
  const r0 = storage(ra.value, 'vec4', MAXC).toReadOnly().element(instanceIndex);
  const rampMat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  {
    const vid = vertexIndex.toUint();
    const st = float(vid.div(uint(4))), k = vid.mod(uint(4)); // 0 skirt -z, 1 top -z, 2 top +z, 3 skirt +z
    const L = TOP_HALF + RAMP, s = st.div(NX).mul(2 * L).sub(L);
    const zs = select(k.lessThan(uint(2)), float(-ROAD), float(ROAD));
    const x = u.railX.add(s), z = r0.x.add(zs);
    const g = groundH(vec2(x, z));
    const ramp = float(1).sub(smoothstep(TOP_HALF + 0.5, L, abs(s)));
    const top = mix(g.add(0.03), r0.y.add(SURF), ramp);
    // the fill's side slopes: 2:1 from the road edge down to the ground
    const skirt = k.equal(uint(0)).or(k.equal(uint(3)));
    const zk = z.add(zs.sign().mul(max(top.sub(g), 0).mul(2).add(0.3)));
    rampMat.positionNode = select(skirt, vec3(x, groundH(vec2(x, zk)).sub(0.05), zk), vec3(x, top, z));
    const vS = varying(s), vSk = varying(select(skirt, float(1), float(0)));
    const cG = color(palette.gravel), cRub = color(0x2c2b29);
    rampMat.colorNode = Fn(() => {
      const p = positionWorld;
      const nF = normalize(cross(dFdx(p), dFdy(p)));
      const N = select(dot(nF, cameraPosition.sub(p)).lessThan(0), nF.negate(), nF);
      // rubber panels over each track's ties (2.6 m) with a dark flangeway inside
      // each rail; gravel elsewhere, mottled like the canopy's grid roads
      const lat = abs(abs(vS).sub(TRACK_SEP / 2));
      const fw = fwidth(vS).max(1e-3);
      const panel = smoothstep(1.3 + 0.02, 1.3 - 0.02, lat);
      const flange = smoothstep(fw.add(0.04), fw.max(0.01), abs(lat.sub(0.72 - 0.06)));
      const mott = gnoiseNode(int(u.seed).add(611), p.xz.div(1.6)).mul(0.6).add(gnoiseNode(int(u.seed).add(613), p.xz.div(7)).mul(0.4)).mul(0.35).add(1);
      let c = mix(mix(cG.mul(mott), cRub, panel), color(0x5f6b38).mul(mott), smoothstep(0.15, 0.6, vSk));
      c = mix(c, vec3(0.02), flange.mul(panel).mul(0.85));
      return shade(u, c, N, p);
    })();
  }
  const rampGeo = new THREE.BufferGeometry();
  rampGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((NX + 1) * 4 * 3), 3));
  {
    const idx = [];
    for (let i = 0; i < NX; i++) {
      const a = i * 4, b = a + 4;
      for (const [c0, c1] of [[0, 1], [1, 2], [2, 3]]) idx.push(a + c0, b + c0, a + c1, a + c1, b + c0, b + c1);
    }
    rampGeo.setIndex(idx);
  }
  const ramps = new THREE.Mesh(rampGeo, rampMat);
  ramps.name = 'crossing-ramps';

  // ---------- parts: (pivot xyz, kind), (half size xyz, yaw), (roll, offset x, offset y, lit) ----------
  // kinds: 0 galvanized, 1 black, 2 crossbuck blade, 3 tracks plate, 4 gate arm, 5 red lamp, 6 white strip
  const pa = [0, 1, 2].map(() => attributeArray(MAXP, 'vec4'));
  const [q0, q1, q2] = pa.map((a) => storage(a.value, 'vec4', MAXP).toReadOnly().element(instanceIndex));
  const partMat = new THREE.MeshBasicNodeMaterial();
  {
    const q = positionGeometry; // [-1, 1]^3
    const lx0 = q.x.mul(q1.x).add(q2.y), ly0 = q.y.mul(q1.y).add(q2.z), lz = q.z.mul(q1.z);
    const cr = cos(q2.x), sr = sin(q2.x);
    const lx = lx0.mul(cr).sub(ly0.mul(sr)), ly = lx0.mul(sr).add(ly0.mul(cr));
    const cy = cos(q1.w), sy = sin(q1.w);
    partMat.positionNode = q0.xyz.add(vec3(lx.mul(cy).add(lz.mul(sy)), ly, lz.mul(cy).sub(lx.mul(sy))));
    const vK = varying(q0.w), vUV = varying(vec2(q.x.mul(q1.x), q.y.mul(q1.y))), vHalf = varying(q1.xy);
    const vFront = varying(step(0.99, q.z)), vLit = varying(q2.w);
    partMat.colorNode = Fn(() => {
      const p = positionWorld;
      const nF = normalize(cross(dFdx(p), dFdy(p)));
      const N = select(dot(nF, cameraPosition.sub(p)).lessThan(0), nF.negate(), nF);
      const is = (k) => abs(vK.sub(k)).lessThan(0.5);
      const uv = vUV, hw = vHalf;
      const border = max(step(hw.x.sub(0.05), abs(uv.x)), step(hw.y.sub(0.05), abs(uv.y)));
      // the "2": our own strokes, 0.22 m tall, centered on the plate
      const pts = [[0, 0.85], [0.12, 1], [0.48, 1], [0.6, 0.85], [0.6, 0.62], [0, 0], [0.6, 0]];
      const sc = 0.22;
      let d = float(1e3);
      for (let i = 0; i < pts.length - 1; i++) {
        const a = vec2((pts[i][0] - 0.3) * sc, (pts[i][1] - 0.5) * sc), b = vec2((pts[i + 1][0] - 0.3) * sc, (pts[i + 1][1] - 0.5) * sc);
        const pa2 = uv.sub(a), ba = b.sub(a);
        d = min(d, length(pa2.sub(ba.mul(clamp(dot(pa2, ba).div(dot(ba, ba)), 0, 1)))));
      }
      const ink = clamp(float(0.025).sub(d).div(fwidth(d).max(1e-4)).add(0.5), 0, 1);
      const white = vec3(0.85), red = vec3(0.62, 0.04, 0.03), back = vec3(0.45, 0.46, 0.47);
      const buck = select(vFront.greaterThan(0.5), mix(white, red, border), back);
      const plate = select(vFront.greaterThan(0.5), mix(mix(white, red, border), vec3(0.03), ink), back);
      const band = step(0.5, fract(uv.x.add(hw.x).div(0.406 * 2)));
      const arm = mix(white, red, band);
      const lens = vec3(0.18, 0.01, 0.01);
      const c = select(is(0), vec3(0.55, 0.56, 0.56), select(is(1), vec3(0.03), select(is(2), buck, select(is(3), plate,
        select(is(4), arm, select(is(5), lens, white))))));
      // LED lenses: bright by day too, brighter by contrast at night
      const glow = vec3(1, 0.06, 0.02).mul(vLit).mul(mix(float(1.6), float(3), u.lightsOn)).mul(select(is(5), float(1), float(0)));
      return shade(u, c, N, p).add(glow);
    })();
  }
  const parts = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), partMat);
  parts.name = 'crossing-parts';

  for (const m of [ramps, parts]) { m.frustumCulled = false; m.count = 0; group.add(m); }

  const stats = { crossings: 0, active: 0, parts: 0, near: null };
  let list = [], key = '';
  function follow(camera, p, t) {
    group.visible = p.rail > 0.5 && p.gridRoads > 0.5;
    if (!group.visible) return;
    const cz = Math.round(camera.position.z / 200) * 200;
    const kk = [cz, p.seed, p.railX, p.hillAmp, p.hillWavelength, p.valley, p.valleyZ, p.gridRoads, p.rail].join('|');
    if (kk !== key) {
      key = kk;
      list = crossingsAround(p, cz, 3500).slice(0, MAXC);
      const R = ra.value.array;
      list.forEach((c, i) => { R[i * 4] = c.zc; R[i * 4 + 1] = c.deck; });
      ra.value.needsUpdate = true;
      ramps.count = list.length;
    }
    const A0 = pa[0].value.array, A1 = pa[1].value.array, A2 = pa[2].value.array;
    let n = 0;
    const put = (x, y, z, kind, hx, hy, hz, yaw, roll = 0, ox = 0, oy = 0, lit = 0) => {
      if (n >= MAXP) return;
      const i = n * 4;
      A0[i] = x; A0[i + 1] = y; A0[i + 2] = z; A0[i + 3] = kind;
      A1[i] = hx; A1[i + 1] = hy; A1[i + 2] = hz; A1[i + 3] = yaw;
      A2[i] = roll; A2[i + 1] = ox; A2[i + 2] = oy; A2[i + 3] = lit;
      n++;
    };
    stats.active = 0; stats.near = null;
    for (const c of list) {
      const s = crossingState(p, t, c);
      if (c.active) stats.active++;
      if (!stats.near || Math.abs(c.zc - camera.position.z) < Math.abs(stats.near[0] - camera.position.z)) stats.near = [c.zc, c.active ? (c.gates ? 2 : 1) : 0, s.lit, +s.gate.toFixed(2)];
      const yr = c.deck + SURF;
      // east approach: traffic heads -x, its right is -z, the sign faces +x; west approach mirrored
      for (const [sx, sz, yaw] of [[1, -1, Math.PI / 2], [-1, 1, -Math.PI / 2]]) {
        const x = c.x + sx * SIGN_X, z = c.zc + sz * (ROAD + 1.2), g = groundYcpu(p, x, z);
        const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw); // facing, local +x
        const top = c.active ? yr + 4.7 : yr + 3.0, hb = c.active ? yr + 4.15 : yr + 2.55;
        put(x, (g + top) / 2, z, 0, 0.055, (top - g) / 2, 0.055, yaw);
        put(x + fx * 0.056, (yr + 0.3 + hb - 0.75) / 2, z + fz * 0.056, 6, 0.025, (hb - 0.75 - yr - 0.3) / 2, 0.002, yaw);
        for (const r of [Math.PI / 4, -Math.PI / 4]) put(x + fx * 0.08, hb, z + fz * 0.08, 2, 0.6, 0.1, 0.012, yaw, r);
        put(x + fx * 0.08, hb - 0.62, z + fz * 0.08, 3, 0.25, 0.18, 0.01, yaw);
        if (!c.active) continue;
        // the crossarm and the lights: a pair facing the approach and a pair facing the other way
        const ya = yr + 2.9;
        put(x, ya, z, 0, 0.75, 0.045, 0.045, yaw);
        for (const [side, f] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
          const lx = x + rx * side * 0.6 + fx * f * 0.08, lz = z + rz * side * 0.6 + fz * f * 0.08, yw = f > 0 ? yaw : yaw + Math.PI;
          put(lx, ya, lz, 1, 0.3, 0.3, 0.012, yw);
          put(lx + fx * f * 0.02, ya, lz + fz * f * 0.02, 5, 0.15, 0.15, 0.02, yw, 0, 0, 0, s.lit && (side > 0) === (s.phase === 0) ? 1 : 0);
          put(lx + fx * f * 0.12, ya + 0.17, lz + fz * f * 0.12, 1, 0.17, 0.012, 0.1, yw);
        }
        put(x, top + 0.12, z, 1, 0.14, 0.12, 0.14, yaw); // the bell housing
        if (!c.gates) continue;
        // the gate: its mechanism on the track side of the mast, the arm pivoting over it toward the road center
        const gx = x - sx * 0.45, gy = groundYcpu(p, gx, z);
        put(gx, (gy + yr + 1.0) / 2, z, 0, 0.25, (yr + 1.0 - gy) / 2, 0.3, yaw);
        const roll = (-Math.PI / 2) * (1 - s.gate);
        put(gx + fx * 0.35, yr + 1.0, z + fz * 0.35, 4, 3.0, 0.07, 0.05, yaw, roll, -3.0, 0);
        for (const [o, k] of [[-5.8, 2], [-3.5, 0], [-1.2, 1]]) {
          const on = s.lit ? (k === 2 ? 1 : (k === 0) === (s.phase === 0) ? 1 : 0) : 0;
          put(gx + fx * 0.41, yr + 1.0, z + fz * 0.41, 5, 0.07, 0.07, 0.02, yaw, roll, o, 0.12, on);
        }
      }
    }
    for (const a of pa) a.value.needsUpdate = true;
    parts.count = n;
    stats.crossings = list.length; stats.parts = n;
  }
  function dispose() { for (const m of [ramps, parts]) { m.geometry.dispose(); m.material.dispose(); } }
  return { group, follow, dispose, stats };
}
