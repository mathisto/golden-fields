// Waterfowl on the sloughs (docs/research/wetlands/SYNTHESIS.md): a field, not agents. A slough near the camera hashes
// to its birds today: dabbling ducks (in July's brown eclipse plumage) circulating slowly a few meters inside the
// cattail rim and now and then tipping up to feed, coots further out that dive for half a minute at a time, and on
// about one slough in six a hen leading a line of ducklings, each duckling where the hen was a few seconds earlier
// (follow-the-leader in closed form). One small instanced template (body, neck and head, tail), posed in the vertex
// shader; below ~1.2 px a bird is drawn at 1.2 px with its coverage as opacity.
import * as THREE from 'three/webgpu';
import {
  float, vec3, sin, cos, max, min, mix, select, step, normalize, Fn, varying, attributeArray, storage, instanceIndex,
  positionGeometry, positionWorld, cameraPosition, length, attribute, cameraProjectionMatrix, screenSize, dot,
} from 'three/tsl';
import { shade } from './light.js';
import { groundYcpu } from './road.js';
import { listSloughs, edgeCpu } from './slough.js';

const MAXW = 2048;
const RANGE = 1600; // m: a duck is below a pixel well before this
const TAU = Math.PI * 2;
// kinds: 0 duck (hen or eclipse drake), 1 coot, 2 duckling
export const FOWL = {
  occupied: 0.45, // sloughs with birds on them seen from the road (lane 1: 30-50%, UNVERIFIED)
  brood: 0.17, // occupied sloughs with a hen and ducklings (lane 1: about one in six)
};
const COLORS = [[0.25, 0.18, 0.11], [0.035, 0.035, 0.04], [0.33, 0.27, 0.15]];

function h01(a, b, c) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// a 1.0-scale duck (~0.55 m long; z forward, y up from the waterline); pivot (xyz) and part (w: 0 body, 1 head, 2 tail)
function fowlGeometry() {
  const P = [], V = [];
  const push = (q, piv, id) => { P.push(q[0] - piv[0], q[1] - piv[1], q[2] - piv[2]); V.push(...piv, id); };
  const N = 8;
  // body: an ellipsoid of rings, riding low in the water
  const ring = (z, s, y) => Array.from({ length: N }, (_, k) => { const a = (k + 0.5) / N * TAU; return [Math.cos(a) * 0.12 * s, y + Math.sin(a) * 0.08 * s, z]; });
  const rings = [ring(-0.24, 0.3, 0.07), ring(-0.16, 0.85, 0.06), ring(0, 1, 0.05), ring(0.13, 0.9, 0.05), ring(0.2, 0.45, 0.06)];
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < N; k++) {
    const a = rings[i][k], b = rings[i][(k + 1) % N], c = rings[i + 1][(k + 1) % N], d = rings[i + 1][k];
    for (const q of [a, b, c, a, c, d]) push(q, [0, 0, 0], 0);
  }
  for (const [r, front] of [[rings[0], false], [rings[rings.length - 1], true]]) for (let k = 1; k < N - 1; k++) {
    for (const q of (front ? [r[0], r[k], r[k + 1]] : [r[0], r[k + 1], r[k]])) push(q, [0, 0, 0], 0);
  }
  // neck and head: a tapered box rising from the breast, the bill forward
  const piv = [0, 0.1, 0.14];
  const box = (x0, x1, y0, y1, z0, z1, pv, id) => {
    const c = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
    const f = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]];
    for (const [a, b, cc, d] of f) for (const i of [a, b, cc, a, cc, d]) push(c[i], pv, id);
  };
  box(-0.035, 0.035, 0.08, 0.2, 0.13, 0.19, piv, 1); // neck
  box(-0.045, 0.045, 0.17, 0.25, 0.14, 0.24, piv, 1); // head
  box(-0.02, 0.02, 0.19, 0.215, 0.24, 0.3, piv, 1); // bill
  box(-0.04, 0.04, 0.06, 0.1, -0.3, -0.22, [0, 0.07, -0.22], 2); // tail
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('pivot', new THREE.Float32BufferAttribute(V, 4));
  return g;
}

// who is on slough b: null, or its hash r and counts of dabbling ducks, coots and a brood's ducklings (0: no brood).
// Ducks and coots only on open water with room (wet-lows SYNTHESIS). Shared with the sound (audio/scene.js)
export function fowlOf(p, b) {
  if (b.state !== 0 || (p.waterfowl ?? 1) <= 0) return null;
  const r = (k) => h01(b.id, k, 6101 + (p.seed | 0));
  if (r(1) > FOWL.occupied * (p.waterfowl ?? 1) || b.R - (p.sloughReed ?? 5) < 6) return null;
  return { r, ducks: 2 + Math.floor(r(2) * 10), coots: Math.floor(r(3) * r(3) * 9), kids: r(4) < FOWL.brood ? 4 + Math.floor(r(8) * 6) : 0 };
}

export function createWaterfowl(u) {
  const group = new THREE.Group();
  const arrs = [0, 1].map(() => attributeArray(MAXW, 'vec4'));
  const [r0, r1] = arrs.map((a) => storage(a.value, 'vec4', MAXW).toReadOnly().element(instanceIndex));
  // r0 (x, water y, z, scale), r1 (heading, tip-up 0..1, kind, head turn)
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  mat.alphaToCoverage = true;
  {
    const q = positionGeometry, pv = attribute('pivot', 'vec4');
    const part = pv.w, isHead = step(0.5, part).mul(step(part, 1.5));
    const scale = r0.w, heading = r1.x, tip = r1.y, kind = r1.z, turn = r1.w;
    const dist = length(r0.xyz.sub(cameraPosition));
    const wpp = dist.mul(2).div(cameraProjectionMatrix.element(1).y.mul(screenSize.y));
    const px = scale.mul(0.6).div(wpp);
    const grow = max(float(1), float(1.2).div(px));
    // the head turns a little side to side (yaw at the neck)
    const ct = cos(turn.mul(isHead)), st = sin(turn.mul(isHead));
    let lp = vec3(q.x.mul(ct).add(q.z.mul(st)), q.y, q.z.mul(ct).sub(q.x.mul(st))).add(pv.xyz);
    // tipping up to feed: the whole bird pitches forward about its middle, head under, tail to the sky
    const a = tip.mul(1.35), ca = cos(a), sa = sin(a);
    lp = vec3(lp.x, lp.y.mul(ca).sub(lp.z.mul(sa)), lp.y.mul(sa).add(lp.z.mul(ca)));
    const ch = cos(heading), sh = sin(heading), s = scale.mul(grow);
    const w = vec3(lp.x.mul(ch).add(lp.z.mul(sh)), lp.y, lp.z.mul(ch).sub(lp.x.mul(sh))).mul(s);
    mat.positionNode = r0.xyz.add(w);
    // rounded normals from the rest pose
    const rest = pv.xyz.add(q);
    const nl = select(part.lessThan(0.5), vec3(rest.x, rest.y.sub(0.05).mul(1.4), rest.z.mul(0.3)), vec3(rest.x, 0.4, 0.2));
    const vN = varying(vec3(nl.x.mul(ch).add(nl.z.mul(sh)), nl.y, nl.z.mul(ch).sub(nl.x.mul(sh))));
    const vK = varying(kind), vPart = varying(part), vL = varying(rest), vA = varying(min(float(1), px.div(1.2)));
    mat.colorNode = Fn(() => {
      const p = positionWorld;
      const N = normalize(vN);
      const base = select(vK.lessThan(0.5), vec3(...COLORS[0]), select(vK.lessThan(1.5), vec3(...COLORS[1]), vec3(...COLORS[2])));
      // a darker back on ducks, the coot's white bill and shield, a dark bill on ducks
      const back = step(0.09, vL.y).mul(step(vPart, 0.5)).mul(step(vK, 0.5).add(step(1.5, vK)));
      const bill = step(0.5, vPart).mul(step(vPart, 1.5)).mul(step(0.235, vL.z));
      const coot = step(0.5, vK).mul(step(vK, 1.5));
      let col = mix(base, base.mul(0.6), back);
      col = mix(col, mix(vec3(0.12, 0.11, 0.08), vec3(0.85, 0.84, 0.8), coot), bill);
      // the wet sheen of the water on the body's side toward the sky
      const V = normalize(cameraPosition.sub(p));
      col = col.add(vec3(0.05).mul(max(dot(N, normalize(V.add(u.sunDir))), 0).pow(8)));
      return shade(u, col, N, p);
    })();
    mat.opacityNode = vA;
  }
  const mesh = new THREE.Mesh(fowlGeometry(), mat);
  mesh.name = 'waterfowl';
  mesh.frustumCulled = false;
  mesh.count = 0;
  group.add(mesh);

  const sloughs = [];
  let sKey = '';
  const stats = { sloughs: 0, birds: 0, broods: 0, near: null };
  // a point on a slough's open water: angle th, m in from the open water's edge
  function onWater(b, p, th, inset) {
    const reed = p.sloughReed ?? 5;
    const e = edgeCpu(b.id, th);
    const rx = Math.max(0, b.R * b.aspect * e - reed - inset), rz = Math.max(0, b.R * e - reed - inset);
    const lx = Math.cos(th) * rx, lz = Math.sin(th) * rz, c = Math.cos(b.rot), s = Math.sin(b.rot);
    return [b.cx + lx * c - lz * s, b.cz + lx * s + lz * c];
  }
  function follow(camera, p, t) {
    group.visible = (p.waterfowl ?? 1) > 0 && p.sloughs > 0.5;
    if (!group.visible) return;
    const cx = camera.position.x, cz = camera.position.z;
    const kk = [Math.round(cx / 200), Math.round(cz / 200), p.seed, p.sloughCell, p.sloughDensity, p.road, p.roadX, p.sloughOpen, p.sloughMeadow, p.sloughCropped].join('|');
    if (kk !== sKey) { sKey = kk; listSloughs(p, cx, cz, RANGE, sloughs); }
    const A0 = arrs[0].value.array, A1 = arrs[1].value.array;
    let n = 0, broods = 0, occ = 0, nd = Infinity;
    stats.near = null;
    const put = (x, z, scale, heading, tip, kind, turn) => {
      if (n >= MAXW) return;
      const i = n * 4;
      A0[i] = x; A0[i + 1] = groundYcpu(p, x, z) + 0.15; A0[i + 2] = z; A0[i + 3] = scale; // on the water under it (it follows the ground: the slough center's height sank them on a slope)
      A1[i] = heading; A1[i + 1] = tip; A1[i + 2] = kind; A1[i + 3] = turn;
      const d = Math.hypot(x - cx, z - cz);
      if (d < nd) { nd = d; stats.near = [Math.round(x), Math.round(z), kind]; }
      n++;
    };
    for (const b of sloughs) {
      const fo = fowlOf(p, b);
      if (!fo) continue;
      const r = fo.r;
      occ++;
      const circ = TAU * b.R * Math.sqrt((1 + b.aspect * b.aspect) / 2); // the rim's length, about
      // dabbling ducks near the rim: each circulates (0.05-0.25 m/s), drifting in and out a few meters
      const nDucks = fo.ducks;
      for (let i = 0; i < nDucks; i++) {
        const a = (k) => h01(b.id * 97 + i, k, 313);
        const dir = a(1) < 0.5 ? 1 : -1, v = 0.05 + 0.2 * a(2);
        const w = (dir * v * TAU) / circ, th = a(3) * TAU + w * t;
        const inset = 3 + 9 * a(4) + 2.5 * Math.sin(t * (0.01 + 0.02 * a(5)) + a(6) * TAU);
        const [x, z] = onWater(b, p, th, inset);
        const [x2, z2] = onWater(b, p, th + 0.02 * dir, inset);
        const heading = Math.atan2(x2 - x, z2 - z) + 0.4 * Math.sin(t * 0.05 + a(7) * TAU);
        // tipping up: a few seconds in every half minute or so
        const cyc = (t / (20 + 30 * a(8)) + a(9)) % 1, tip = cyc > 0.86 ? Math.sin(((cyc - 0.86) / 0.14) * Math.PI) : 0;
        put(x, z, 0.95 + 0.15 * a(10), heading, Math.min(1, tip * 1.4), 0, 0.5 * Math.sin(t * 0.7 + a(11) * TAU));
      }
      // coots out on the open water, diving now and then (gone 10-30 s)
      const nCoots = fo.coots;
      for (let i = 0; i < nCoots; i++) {
        const a = (k) => h01(b.id * 131 + i, k, 727);
        const period = 60 + 60 * a(1), cyc = (t / period + a(2)) % 1;
        if (cyc < (10 + 20 * a(3)) / period) continue; // under water
        const th = a(4) * TAU + 0.003 * Math.sin(t * 0.02 + a(5) * TAU) * 40;
        const inset = 8 + (b.R - 14) * 0.5 * a(6);
        const [x, z] = onWater(b, p, th, Math.max(8, inset));
        put(x, z, 0.75, a(7) * TAU + 0.6 * Math.sin(t * 0.04 + a(8) * TAU), 0, 1, 0.4 * Math.sin(t * 0.9 + a(9) * TAU));
      }
      // a brood: the hen along the rim, the ducklings on her path a few seconds behind, one after another
      if (fo.kids) {
        broods++;
        const dir = r(5) < 0.5 ? 1 : -1, v = 0.18, w = (dir * v * TAU) / circ, th0 = r(6) * TAU;
        const inset = 4 + 2 * Math.sin(t * 0.013 + r(7) * TAU);
        const at = (tt) => onWater(b, p, th0 + w * tt, inset);
        const [hx, hz] = at(t), [hx2, hz2] = at(t + 1);
        put(hx, hz, 1, Math.atan2(hx2 - hx, hz2 - hz), 0, 0, 0.4 * Math.sin(t * 0.8));
        const nKids = fo.kids;
        for (let k = 0; k < nKids; k++) {
          const lag = (1.0 + 0.9 * k) / v; // ~1 m apart in a line
          const [dx, dz] = at(t - lag), [dx2, dz2] = at(t - lag + 1);
          const j = h01(b.id + k, 9, 11) - 0.5;
          put(dx + j * 0.5, dz - j * 0.5, 0.42, Math.atan2(dx2 - dx, dz2 - dz), 0, 2, 0.6 * Math.sin(t * 1.3 + k));
        }
      }
    }
    for (const a of arrs) a.value.needsUpdate = true;
    mesh.count = n;
    stats.sloughs = occ; stats.birds = n; stats.broods = broods;
  }
  function dispose() { mesh.geometry.dispose(); mat.dispose(); }
  return { group, follow, dispose, stats };
}
