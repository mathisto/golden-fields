// Cattle on the pastures (docs/research/cattle/SYNTHESIS.md): a field, not agents. A grazed pasture near the camera
// hashes to a herd (or to resting grass, rotational grazing); the herd's center drifts slowly over the pasture and each
// animal wanders on its own slow circle around its place in the herd, so every position, heading, gait and head pose
// is a closed-form function of time and the params, written per frame by the CPU. Cows have calves at foot.
// One instanced template (~110 triangles: a rounded body, neck and head, four legs, a tail), posed in the vertex
// shader: head down to graze, legs swinging when walking, tail flicking, folded when lying. Below ~1.2 px an animal is
// drawn at 1.2 px with its coverage as opacity (alpha to coverage), so far herds read as dots without flicker.
import * as THREE from 'three/webgpu';
import {
  float, vec3, vec4, sin, cos, max, min, abs, mix, select, step, smoothstep, normalize, cross, dot, dFdx, dFdy, Fn,
  varying, attributeArray, storage, instanceIndex, positionGeometry, positionWorld, cameraPosition, length, attribute,
  cameraProjectionMatrix, screenSize,
} from 'three/tsl';
import { shade } from './light.js';
import { groundYcpu, roadClearCpu } from './road.js';
import { fieldsOfQuarterMemo, Q, PASTURE, HAY } from './landcover.js';
import { hash2 } from './noise.js';
import { listSloughs } from './slough.js';

const U32 = 4294967296;
const MAXC = 4096;
const RANGE = 3200; // m: herds beyond this are below a pixel anyway
const TAU = Math.PI * 2;
// coats (lane 1): Black Angus, Red Angus, Hereford (red, white face), Charolais (cream), black baldie (white face)
export const COATS = [
  // shares UNVERIFIED (lane 1: black 50-55%, red 15-20, baldy 10-15, Charolais 8-12, other 3-5)
  { share: 0.53, body: [0.03, 0.027, 0.025], face: 0 },
  { share: 0.17, body: [0.2, 0.07, 0.035], face: 0 },
  { share: 0.05, body: [0.27, 0.1, 0.05], face: 1 },
  { share: 0.1, body: [0.7, 0.63, 0.5], face: 0 },
  { share: 0.15, body: [0.03, 0.027, 0.025], face: 1 },
];
export const CATTLE = {
  share: 0.5, // grazed pastures with a herd on them today (rotational grazing; lane 1: 40-60%, UNVERIFIED)
  perHa: 0.8, // head per hectare in July, cows and calves together (lane 1: 20-40 pairs a quarter, UNVERIFIED)
  margin: 16, // m inside the field (the fence insets are 2.5-12 m)
};

function h01(a, b, c) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// The template for a 1.0-scale cow (m; z forward, y up). Each vertex carries its part's pivot (xyz) and part id (w):
// 0 body, 1 neck and head, 2-5 legs (front left, front right, hind left, hind right), 6 tail. position is relative to
// the pivot, so the shader rotates a part about it.
const PART = { BODY: 0, HEAD: 1, LEG: 2, TAIL: 6 };
function cattleGeometry() {
  const P = [], V = [];
  const quad = (a, b, c, d, piv, id) => { for (const q of [a, b, c, a, c, d]) { P.push(q[0] - piv[0], q[1] - piv[1], q[2] - piv[2]); V.push(...piv, id); } };
  // a box between y0..y1 with half-widths at the bottom and top (a taper), from z0 to z1
  function box(x0, x1, y0, y1, z0, z1, piv, id, taper = 1, ztaper = 1) {
    const cx = (x0 + x1) / 2, hx = (x1 - x0) / 2, hxt = hx * taper, cy = (y0 + y1) / 2;
    // taper: the top's half-width over the bottom's; ztaper: the z1 end's size over the z0 end's (a muzzle)
    const p = (sx, y, z, top) => {
      const f = z === z1 ? ztaper : 1;
      return [cx + sx * (top ? hxt : hx) * f, cy + (y - cy) * f, z];
    };
    const A = p(-1, y0, z0, 0), B = p(1, y0, z0, 0), C = p(1, y0, z1, 0), D = p(-1, y0, z1, 0);
    const E = p(-1, y1, z0, 1), F = p(1, y1, z0, 1), G = p(1, y1, z1, 1), H = p(-1, y1, z1, 1);
    quad(A, D, C, B, piv, id); quad(E, F, G, H, piv, id); // bottom, top
    quad(A, B, F, E, piv, id); quad(D, H, G, C, piv, id); // back, front
    quad(A, E, H, D, piv, id); quad(B, C, G, F, piv, id); // sides
  }
  // body: an octagonal barrel along z, slightly deeper at the belly and higher at the hips
  {
    // ten-sided rings from the rump to the chest: deep and wide in the barrel, rounding off at both ends; the
    // back line rises a little at the hips and the withers
    const piv = [0, 0, 0], N = 10;
    const ring = (z, s, dy = 0) => Array.from({ length: N }, (_, k) => {
      const a = (k + 0.5) / N * TAU;
      return [Math.cos(a) * 0.3 * s, 1.0 + dy + Math.sin(a) * (Math.sin(a) < 0 ? 0.36 : 0.27) * s, z];
    });
    const rings = [ring(-0.84, 0.45, 0.06), ring(-0.74, 0.86, 0.04), ring(-0.45, 1, 0.02), ring(0.2, 1.02, 0),
      ring(0.55, 0.92, 0.03), ring(0.74, 0.55, 0.02)];
    const r0 = rings[0], r3 = rings[rings.length - 1];
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < N; k++) {
      const a = rings[i][k], b = rings[i][(k + 1) % N], c = rings[i + 1][(k + 1) % N], d = rings[i + 1][k];
      quad(a, b, c, d, piv, PART.BODY);
    }
    for (const [r, front] of [[r0, false], [r3, true]]) for (let k = 1; k < N - 1; k++) {
      const tri = front ? [r[0], r[k], r[k + 1]] : [r[0], r[k + 1], r[k]];
      for (const q of tri) { P.push(...q); V.push(...piv, PART.BODY); }
    }
  }
  // neck and head, pivoting at the withers: the neck slopes forward and down, the head hangs below its end
  {
    const piv = [0, 1.12, 0.62];
    box(-0.15, 0.15, 0.85, 1.25, 0.55, 0.95, piv, PART.HEAD, 0.85); // neck
    box(-0.13, 0.13, 0.7, 1.1, 0.86, 1.34, piv, PART.HEAD, 0.85, 0.62); // head, narrowing to the muzzle
    box(-0.2, 0.2, 1.02, 1.06, 0.9, 0.98, piv, PART.HEAD); // ears
  }
  // legs from the shoulder and hip down to the hoof
  const legs = [[-0.17, 0.5], [0.17, 0.5], [-0.17, -0.6], [0.17, -0.6]];
  // (two segments: a thick upper leg tapering into the body, a thin cannon bone below; one straight post read as a box)
  legs.forEach(([x, z], i) => {
    box(x - 0.07, x + 0.07, 0.4, 0.86, z - 0.075, z + 0.075, [x, 0.82, z], PART.LEG + i, 1.3);
    box(x - 0.038, x + 0.038, 0, 0.42, z - 0.045, z + 0.045, [x, 0.82, z], PART.LEG + i, 1.25);
  });
  // tail from the tailhead
  box(-0.03, 0.03, 0.45, 1.18, -0.82, -0.76, [0, 1.18, -0.79], PART.TAIL);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('pivot', new THREE.Float32BufferAttribute(V, 4));
  return g;
}

export function createCattle(u) {
  const group = new THREE.Group();
  const arrs = [0, 1, 2].map(() => attributeArray(MAXC, 'vec4'));
  const [r0, r1, r2] = arrs.map((a) => storage(a.value, 'vec4', MAXC).toReadOnly().element(instanceIndex));
  // r0 (x, ground y, z, scale), r1 (heading, gait phase, walk 0..1, graze 0..1), r2 (lie 0..1, coat, seed, -)
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  mat.alphaToCoverage = true;
  {
    const q = positionGeometry, pv = attribute('pivot', 'vec4');
    const part = pv.w;
    const isHead = step(0.5, part).mul(step(part, 1.5)), isLeg = step(1.5, part).mul(step(part, 5.5)), isTail = step(5.5, part);
    const scale = r0.w, heading = r1.x, phase = r1.y, walk = r1.z, graze = r1.w, lie = r2.x, seed = r2.z;
    // pixel clamp: an animal ~2.2 m long is never drawn below 1.2 px; its coverage becomes opacity
    const dist = length(r0.xyz.sub(cameraPosition));
    const wpp = dist.mul(2).div(cameraProjectionMatrix.element(1).y.mul(screenSize.y));
    const px = scale.mul(2.2).div(wpp);
    const grow = max(float(1), float(1.2).div(px));
    // part rotations about the x axis (pitch) at the pivot: head down to graze, legs swinging in diagonal pairs
    const legIdx = part.sub(2);
    const diag = select(legIdx.lessThan(0.5).or(legIdx.greaterThan(2.5)), float(0), float(Math.PI)); // FL+HR, FR+HL
    const legA = sin(phase.add(diag)).mul(0.42).mul(walk).mul(float(1).sub(lie));
    const headA = mix(float(-0.15), float(1.05), graze).add(sin(phase.mul(0.37).add(seed)).mul(0.08));
    const a = headA.mul(isHead).add(legA.mul(isLeg));
    const ca = cos(a), sa = sin(a);
    // pitch about x: y' = y cos - z sin, z' = y sin + z cos (positive tips the part's front down)
    let lp = vec3(q.x, q.y.mul(ca).sub(q.z.mul(sa)), q.y.mul(sa).add(q.z.mul(ca)));
    // lying: the legs fold to a stub under the body and the whole animal sinks
    const legS = mix(float(1), float(0.22), lie.mul(isLeg));
    lp = vec3(lp.x, lp.y.mul(legS), lp.z);
    // tail: a slow swing side to side, quicker at flies
    const tw = sin(phase.mul(0.6).add(seed.mul(3))).mul(0.25).mul(isTail);
    lp = vec3(lp.x.add(lp.y.negate().mul(tw)), lp.y, lp.z);
    const local = lp.add(pv.xyz).sub(vec3(0, lie.mul(0.62), 0));
    // heading (0 = +z), scale, grow, and place on the ground
    const ch = cos(heading), sh = sin(heading);
    const s = scale.mul(grow);
    const w = vec3(local.x.mul(ch).add(local.z.mul(sh)), local.y, local.z.mul(ch).sub(local.x.mul(sh))).mul(s);
    mat.positionNode = r0.xyz.add(w);
    // rounded normals from the rest pose (the facets' own normals made every box face a flat plane): the barrel
    // around its long axis, legs and tail around their vertical axes, the head around its own center
    const rest = pv.xyz.add(q);
    const nBody = vec3(rest.x, rest.y.sub(1.0).mul(1.15), rest.z.mul(0.35));
    const nLeg = vec3(rest.x.sub(pv.x), 0.15, rest.z.sub(pv.z));
    const nHead = vec3(rest.x, rest.y.sub(0.95), rest.z.sub(1.0).mul(0.7));
    const nl = select(part.lessThan(0.5), nBody, select(part.lessThan(1.5), nHead, nLeg));
    const vN = varying(vec3(nl.x.mul(ch).add(nl.z.mul(sh)), nl.y, nl.z.mul(ch).sub(nl.x.mul(sh))));
    const vPart = varying(part), vL = varying(rest), vCoat = varying(r2.y), vA = varying(min(float(1), px.div(1.2)));
    mat.colorNode = Fn(() => {
      const p = positionWorld;
      const N = normalize(vN);
      const k = vCoat;
      const body = select(k.lessThan(0.5), vec3(...COATS[0].body), select(k.lessThan(1.5), vec3(...COATS[1].body),
        select(k.lessThan(2.5), vec3(...COATS[2].body), select(k.lessThan(3.5), vec3(...COATS[3].body), vec3(...COATS[4].body)))));
      // white faces (Hereford, baldie): the front of the head; Herefords also white underneath and on the lower legs
      const whiteFace = step(1.5, k).mul(step(k, 2.5)).add(step(3.5, k));
      const face = step(0.5, vPart).mul(step(vPart, 1.5)).mul(step(0.95, vL.z)).mul(step(0.8, vL.y)).mul(whiteFace); // the whole face, poll to muzzle
      const here = step(1.5, k).mul(step(k, 2.5));
      const belly = step(vPart, 0.5).mul(step(vL.y, 0.8)).mul(here);
      const sock = step(1.5, vPart).mul(step(vPart, 5.5)).mul(step(vL.y, 0.25)).mul(here);
      const white = vec3(0.72, 0.7, 0.64);
      const hoof = step(1.5, vPart).mul(step(vPart, 5.5)).mul(step(vL.y, 0.06));
      let col = mix(mix(body, white, max(face, max(belly, sock))), vec3(0.04, 0.035, 0.03), hoof);
      // the nose: a dark (pinkish on white faces) muzzle at the head's tip, so a white face does not read as a snout
      const nose = step(0.5, vPart).mul(step(vPart, 1.5)).mul(step(1.27, vL.z));
      col = mix(col, mix(vec3(0.06, 0.05, 0.05), vec3(0.32, 0.22, 0.22), whiteFace), nose);
      // a summer coat's sheen: a broad highlight along the back toward the sun (what shapes a black cow in sunlight)
      const V = normalize(cameraPosition.sub(p)), H = normalize(V.add(u.sunDir));
      col = col.add(vec3(0.16, 0.15, 0.14).mul(max(dot(N, H), 0).pow(6)).mul(float(1).sub(hoof)));
      return shade(u, col, N, p);
    })();
    mat.opacityNode = vA;
  }
  const mesh = new THREE.Mesh(cattleGeometry(), mat);
  mesh.name = 'cattle';
  mesh.frustumCulled = false;
  mesh.count = 0;
  group.add(mesh);

  const stats = { herds: 0, animals: 0, lying: 0, watering: 0, near: null };
  const sloughs = []; let sKey = '';
  // the herds near the camera at time t: per animal [x, y, z, scale, heading, phase, walk, graze, lie, coat, seed]
  function herdsAt(p, t, cx, cz) {
    const out = [];
    if ((p.cattle ?? 1) <= 0) return out;
    // the share lying down follows the sun: a few in the morning and evening, about half at midday (lane 1)
    const lieShare = 0.12 + 0.38 * sm(25, 55, p.sunElevation); // 40-60% lying at midday (lane 1)
    // toward midday a herd gathers at the water in its pasture, if it has a slough (lane 1: shade and water seeking)
    const toWater = 0.85 * sm(30, 52, p.sunElevation);
    const kk = [Math.round(cx / 400), Math.round(cz / 400), p.seed, p.sloughs, p.sloughCell, p.sloughDensity, p.road].join('|');
    if (kk !== sKey) { sKey = kk; listSloughs(p, cx, cz, RANGE + 800, sloughs); }
    let watering = 0;
    const qi0 = Math.floor((cx - RANGE) / Q), qi1 = Math.floor((cx + RANGE) / Q);
    const qj0 = Math.floor((cz - RANGE) / Q), qj1 = Math.floor((cz + RANGE) / Q);
    let herds = 0;
    for (let qi = qi0; qi <= qi1; qi++) for (let qj = qj0; qj <= qj1; qj++) for (const f of fieldsOfQuarterMemo(p, qi, qj)) {
      if (f.crop !== PASTURE || f.hay !== HAY.pasture) continue;
      const id = f.id % 1000003;
      const r = (k) => h01(id, k, 4421 + (p.seed | 0));
      if (r(1) > CATTLE.share * (p.cattle ?? 1)) continue;
      const m = CATTLE.margin;
      const x0 = f.x0 + m, x1 = f.x1 - m, z0 = f.z0 + m, z1 = f.z1 - m;
      if (x1 - x0 < 30 || z1 - z0 < 30) continue;
      const fx = (x0 + x1) / 2, fz = (z0 + z1) / 2;
      if (Math.hypot(Math.max(x0 - cx, 0, cx - x1), Math.max(z0 - cz, 0, cz - z1)) > RANGE) continue;
      herds++;
      const area = ((f.x1 - f.x0) * (f.z1 - f.z0)) / 1e4;
      const nCows = Math.max(4, Math.round((area * CATTLE.perHa * (0.7 + 0.6 * r(2))) / 2));
      // the herd center wanders the pasture over hours (two slow sines per axis), kept a herd's radius inside
      const spread = 6 + 4.5 * Math.sqrt(nCows); // grazing neighbors ~4-12 m apart (lane 1)
      const hx = Math.max(0, (x1 - x0) / 2 - spread), hz = Math.max(0, (z1 - z0) / 2 - spread);
      const w1 = TAU / (14400 * (0.8 + 0.4 * r(3))), w2 = TAU / (9000 * (0.8 + 0.4 * r(4)));
      let cxH = fx + hx * (0.65 * Math.sin(w1 * t + r(5) * TAU) + 0.3 * Math.sin(w2 * 1.7 * t + r(6) * TAU));
      let czH = fz + hz * (0.65 * Math.sin(w2 * t + r(7) * TAU) + 0.3 * Math.sin(w1 * 1.9 * t + r(8) * TAU));
      const vxH = hx * (0.65 * w1 * Math.cos(w1 * t + r(5) * TAU) + 0.3 * 1.7 * w2 * Math.cos(w2 * 1.7 * t + r(6) * TAU));
      const vzH = hz * (0.65 * w2 * Math.cos(w2 * t + r(7) * TAU) + 0.3 * 1.9 * w1 * Math.cos(w1 * 1.9 * t + r(8) * TAU));
      // water: the slough inside this pasture nearest its middle; the herd's center pulled to its near shore
      if (toWater > 0.01) {
        let wb = null, wd = Infinity;
        for (const b of sloughs) {
          if (b.cx < x0 || b.cx > x1 || b.cz < z0 || b.cz > z1) continue;
          const d = Math.hypot(b.cx - fx, b.cz - fz);
          if (d < wd) { wd = d; wb = b; }
        }
        if (wb) {
          const dx = cxH - wb.cx, dz = czH - wb.cz, l = Math.hypot(dx, dz) || 1, rr = wb.R * wb.aspect + spread * 0.6;
          const sx = wb.cx + (dx / l) * rr, sz = wb.cz + (dz / l) * rr;
          cxH += (Math.min(x1, Math.max(x0, sx)) - cxH) * toWater; czH += (Math.min(z1, Math.max(z0, sz)) - czH) * toWater;
          watering++;
        }
      }
      // the herd's breed: mostly one coat with a few others mixed in
      const main = pickCoat(r(9));
      for (let i = 0; i < nCows && out.length < MAXC - 1; i++) {
        const a = (k) => h01(id * 131 + i, k, 977);
        // a place in the herd: a disc, denser in the middle
        const rr = spread * Math.sqrt(a(1)) * (0.55 + 0.45 * a(2)), th = a(3) * TAU;
        const lying = a(4) < lieShare;
        // its own slow circle around that place (radius 3-9 m, 4-12 min a turn, either way round)
        const R = 3 + 6 * a(5), w = (TAU / (240 + 480 * a(6))) * (a(7) < 0.5 ? 1 : -1), ph = a(8) * TAU;
        let x, z, vx, vz;
        if (lying) {
          // lying animals stay put: anchored in the pasture, not carried by the herd's drift
          x = fx + hx * (a(9) - 0.5) * 1.2 + rr * Math.cos(th); z = fz + hz * (a(10) - 0.5) * 1.2 + rr * Math.sin(th);
          vx = 0; vz = 0;
        } else {
          x = cxH + rr * Math.cos(th) + R * Math.cos(w * t + ph); z = czH + rr * Math.sin(th) + R * Math.sin(w * t + ph);
          vx = vxH - R * w * Math.sin(w * t + ph); vz = vzH + R * w * Math.cos(w * t + ph);
        }
        x = Math.min(x1, Math.max(x0, x)); z = Math.min(z1, Math.max(z0, z));
        if (p.road > 0.5 && roadClearCpu(p, x, z) < 40) continue;
        const sp = Math.hypot(vx, vz);
        // a walking bout now and then: a few minutes in every ~20 the animal steps out faster along its circle
        const bout = sm(0.86, 0.9, ((t / (900 + 600 * a(11)) + a(12)) % 1)) * sm(1, 0.97, ((t / (900 + 600 * a(11)) + a(12)) % 1));
        const walk = lying ? 0 : Math.min(1, sp * 6 + bout);
        const heading = lying ? a(13) * TAU : Math.atan2(vx, vz) + (a(14) - 0.5) * 0.6;
        const coat = a(15) < 0.8 ? main : pickCoat(a(16));
        const graze = lying ? 0 : 1 - 0.7 * walk;
        out.push([x, z, 1.0 + (a(17) - 0.5) * 0.12, heading, t * 5.4 + a(18) * TAU, walk, graze, lying ? 1 : 0, coat, a(19) * TAU]);
        // the calf: at foot, a few meters off the cow's shoulder, often lying when she is
        const b = (k) => h01(id * 131 + i, k, 1979);
        if (b(1) < 0.85 && out.length < MAXC - 1) {
          const ca = heading + (b(2) < 0.5 ? 1 : -1) * (0.8 + 0.8 * b(3)), cd = 2.2 + 2.5 * b(4);
          const lyingC = lying ? b(5) < 0.8 : b(5) < lieShare * 0.6;
          const xc = Math.min(x1, Math.max(x0, x + Math.sin(ca) * cd)), zc = Math.min(z1, Math.max(z0, z + Math.cos(ca) * cd));
          out.push([xc, zc, 0.6 + 0.08 * b(6), lyingC ? b(7) * TAU : heading + (b(8) - 0.5) * 1.2, t * 6.5 + b(9) * TAU,
            lyingC ? 0 : walk, lyingC ? 0 : graze * 0.8, lyingC ? 1 : 0, b(10) < 0.85 ? coat : pickCoat(b(11)), b(12) * TAU]);
        }
      }
    }
    stats.herds = herds; stats.watering = watering;
    return out;
  }
  function pickCoat(v) {
    let acc = 0;
    for (let k = 0; k < COATS.length; k++) { acc += COATS[k].share; if (v < acc) return k; }
    return 0;
  }

  function follow(camera, p, t) {
    group.visible = (p.cattle ?? 1) > 0;
    if (!group.visible) return;
    const cx = camera.position.x, cz = camera.position.z;
    const list = herdsAt(p, t, cx, cz);
    const A0 = arrs[0].value.array, A1 = arrs[1].value.array, A2 = arrs[2].value.array;
    let n = 0, lying = 0, nd = Infinity;
    stats.near = null;
    for (const [x, z, s, hd, ph, walk, graze, lie, coat, seed] of list) {
      const i = n * 4;
      const y = groundYcpu(p, x, z);
      A0[i] = x; A0[i + 1] = y; A0[i + 2] = z; A0[i + 3] = s;
      A1[i] = hd; A1[i + 1] = ph; A1[i + 2] = walk; A1[i + 3] = graze;
      A2[i] = lie; A2[i + 1] = coat; A2[i + 2] = seed; A2[i + 3] = 0;
      if (lie > 0.5) lying++;
      const d = Math.hypot(x - cx, z - cz);
      if (d < nd) { nd = d; stats.near = [Math.round(x), Math.round(z)]; }
      n++;
    }
    for (const a of arrs) a.value.needsUpdate = true;
    mesh.count = n;
    stats.animals = n; stats.lying = lying;
  }
  function dispose() { mesh.geometry.dispose(); mat.dispose(); }
  return { group, follow, dispose, stats };
}
