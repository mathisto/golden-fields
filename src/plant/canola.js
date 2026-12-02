// Canola plant, M1. Everything is a pure function of (seed, plant id) computed in the vertex shader: no per-plant
// buffers, nothing stored (SYNTHESIS 3.2). Three instanced meshes share the same plant function:
//   stems   - main stalk + side branches as camera-facing ribbons along quadratic Beziers
//   florets - buds (tip) and open four-petal flowers (a flat-topped cluster below the buds), alpha-cut quads
//   pods    - young green pods below the flowers, thin ribbons angled up and out
// Botany starting points from 06-real-prairie.md 2.1: 100-120 cm, main raceme + 3-6 side racemes, indeterminate
// raceme (buds above, open flowers, pods below), 17 mm flowers. Branch geometry is UNVERIFIED; tune by eye.
import * as THREE from 'three/webgpu';
import {
  uniform, uint, float, vec2, vec3, cos, sin, max, min, clamp, mix, normalize, cross, dot, length, abs, pow, atan,
  select, step, varying, vertexIndex, instanceIndex, cameraPosition, faceDirection, color, Fn, floor, int,
} from 'three/tsl';
import { palette } from '../palette.js';
import { shade } from '../light.js';
import { windAt } from '../wind.js';

const AXES = 7; // main + up to 6 side racemes
const SEG = 8; // stem segments per axis
const FMAX = 28; // floret slots per raceme (buds + open)
const PMAX = 10; // pod slots per raceme
const GOLDEN_ANGLE = 2.399963;

// --- integer hashing (u32 wraparound) ---
function mix32(x) {
  let h = x.bitXor(x.shiftRight(uint(16))).mul(uint(0x7feb352d));
  h = h.bitXor(h.shiftRight(uint(15))).mul(uint(0x846ca68b));
  return h.bitXor(h.shiftRight(uint(16)));
}
const toUnit = (h) => float(h).mul(1 / 4294967296);

// --- the plant function: shared by all three meshes ---
// Returns helpers bound to one plant instance.
function plantOf(u, groundH) {
  const id = instanceIndex.toUint();
  // root position from the layout
  const n = u.plantCount;
  const idF = float(id);
  const rowX = idF.sub(n.sub(1).mul(0.5)).mul(0.8);
  const cols = u.plantCols;
  const col = idF.sub(floor(idF.div(cols)).mul(cols));
  const row = floor(idF.div(cols));
  // Patch (2) and follow (3) layouts: a plant belongs to a world cell, so it is the same plant wherever the
  // camera is. Follow centers the grid on the camera's cell and keeps a disc with a ragged (per-plant) edge.
  const isGrid = u.plantLayout.greaterThan(1.5);
  const isFollow = u.plantLayout.greaterThan(2.5);
  const half = floor(cols.mul(0.5));
  const camCell = floor(cameraPosition.xz.div(u.plantSpacing));
  const cell = vec2(col, row).sub(half).add(select(isFollow, camCell, vec2(0, 0)));
  const cellKey = uint(int(cell.x)).mul(uint(0x8da6b343)).bitXor(uint(int(cell.y)).mul(uint(0xd8163841)));
  const idKey = select(isGrid, cellKey, id.mul(uint(0x85ebca6b)));
  const pseedBase = mix32(uint(u.seed.toUint()).mul(uint(0x9e3779b1)).bitXor(idKey).add(u.plantSeed.toUint().mul(uint(0x27d4eb2d))));
  const r = (k) => toUnit(mix32(pseedBase.add(uint((k * 0x632be5ab) >>> 0))));
  const jitter = vec2(r(101).sub(0.5), r(102).sub(0.5)).mul(u.plantJitter);
  const gridXZ = cell.add(0.5).add(jitter).mul(u.plantSpacing);
  const xz = select(isGrid, gridXZ, vec2(rowX, 0));
  const root = vec3(xz.x, groundH(xz), xz.y);
  const ringR = u.patchSize.mul(0.5).mul(mix(0.82, 1.0, r(103)));
  const alive = select(isFollow, step(length(xz.sub(cameraPosition.xz)), ringR), float(1));

  const Hp = mix(u.plantHeightMin, u.plantHeightMax, r(1));
  const nb = floor(mix(u.branchesMin, u.branchesMax.add(0.999), r(2)));
  const yaw = r(3).mul(Math.PI * 2);
  const lean = vec2(r(4).sub(0.5), r(5).sub(0.5)).mul(0.08);
  const mainP0 = vec3(0, 0, 0);
  const mainP2 = vec3(lean.x, Hp, lean.y);
  const mainP1 = vec3(lean.x.mul(0.3), Hp.mul(0.5), lean.y.mul(0.3));

  // Wind response, stateless (S10 decides later whether plants need memory): tilt ~ drag ~ speed^2, y^2 bend
  // profile, plus a per-plant flutter near the plant's own frequency. Same wind for every vertex of a plant.
  const w = windAt(u, xz);
  const phase = r(9).mul(Math.PI * 2);
  const f0 = u.waveFreq.mul(mix(0.85, 1.15, r(10)));
  const flutter = sin(u.time.mul(f0).mul(Math.PI * 2).add(phase)).mul(u.flutter).mul(w.speed.div(max(u.windSpeed, 0.5)));
  const theta = min(w.speed.mul(w.speed).mul(u.bendGain).add(flutter), 1.2); // tip lean, radians-ish
  const wdir = vec3(w.dir.x, 0, w.dir.y);
  const bend = (p) => {
    const s = clamp(p.y.div(Hp), 0, 1.2);
    const a = theta.mul(s); // local lean grows with height
    const off = Hp.mul(theta).mul(s.mul(s)).mul(0.5);
    return vec3(p.x, p.y.mul(float(1).sub(a.mul(a).mul(0.25))), p.z).add(wdir.mul(off));
  };

  const bez = (P0, P1, P2, t) => {
    const a = float(1).sub(t);
    return P0.mul(a.mul(a)).add(P1.mul(a.mul(t).mul(2))).add(P2.mul(t.mul(t)));
  };
  const bezT = (P0, P1, P2, t) => P1.sub(P0).mul(float(1).sub(t).mul(2)).add(P2.sub(P1).mul(t.mul(2)));

  // axis a (uint): control points, activity, length
  function axis(a) {
    const aF = float(a);
    const isMain = a.equal(uint(0));
    const ra = (k) => toUnit(mix32(pseedBase.add(a.mul(uint(0x27d4eb2d))).add(uint(k))));
    const fb = aF.sub(1).div(max(nb.sub(1), 1));
    const tA = clamp(mix(u.branchLow, u.branchHigh, fb).add(ra(11).sub(0.5).mul(0.06)), 0.05, 0.95);
    const A = bez(mainP0, mainP1, mainP2, tA);
    const phi = aF.mul(GOLDEN_ANGLE).add(yaw).add(ra(12).mul(0.6));
    const d = vec3(cos(phi), 0, sin(phi));
    const spread = u.branchSpread.mul(float(1.25).sub(fb.mul(0.5))).mul(mix(0.7, 1.3, ra(13)));
    const tipY = Hp.mul(mix(0.84, 0.97, ra(14)));
    const E = vec3(A.x.add(d.x.mul(spread)), tipY, A.z.add(d.z.mul(spread)));
    const C = A.add(d.mul(spread.mul(0.85))).add(vec3(0, tipY.sub(A.y).mul(0.2), 0));
    const P0 = select(isMain, mainP0, A);
    const P1 = select(isMain, mainP1, C);
    const P2 = select(isMain, mainP2, E);
    const active = select(isMain, float(1), step(aF, nb)).mul(alive); // branch a is on when a <= nb
    const len = length(P1.sub(P0)).add(length(P2.sub(P1))).add(length(P2.sub(P0))).mul(0.5);
    return { P0, P1, P2, active, len, isMain, ra,
      at: (t) => bend(bez(P0, P1, P2, t)), tan: (t) => normalize(bezT(P0, P1, P2, t).add(wdir.mul(theta.mul(t)))) };
  }
  return { root, r, axis, Hp, wind: w, theta };
}

// camera-facing ribbon offset: position p, direction T, half width w, side -1/+1
function ribbon(p, T, w, side) {
  const V = normalize(cameraPosition.sub(p));
  const S = normalize(cross(T, V));
  const Vp = normalize(V.sub(T.mul(dot(V, T))));
  return { pos: p.add(S.mul(w.mul(side))), N: normalize(Vp.mul(0.6).add(S.mul(side.mul(0.8)))) };
}

function stripIndex(axes, seg) {
  const idx = [];
  for (let a = 0; a < axes; a++) {
    const b = a * (seg + 1) * 2;
    for (let s = 0; s < seg; s++) {
      const i = b + s * 2;
      idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
    }
  }
  return idx;
}
function quadIndex(quads) {
  const idx = [];
  for (let q = 0; q < quads; q++) { const i = q * 4; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
  return idx;
}
function templateGeometry(verts, index) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3));
  g.setIndex(index);
  return g;
}

export const PLANT_COUNTS = {
  stemVerts: AXES * (SEG + 1) * 2, floretVerts: AXES * FMAX * 4, podVerts: AXES * PMAX * 4,
};

export function createCanola(u, groundH) {
  const group = new THREE.Group();
  const cGold = color(palette.canolaGold);
  const cBud = color(palette.budGreen);
  const cStem = color(palette.stalkGreen);
  const cPod = color(palette.podGreen);

  // ---------- stems ----------
  const stemMat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  {
    const P = plantOf(u, groundH);
    const vid = vertexIndex.toUint();
    const perAxis = uint((SEG + 1) * 2);
    const a = vid.div(perAxis);
    const k = vid.mod(perAxis);
    const t = float(k.div(uint(2))).div(SEG);
    const side = float(k.mod(uint(2))).mul(2).sub(1);
    const ax = P.axis(a);
    const wBase = select(ax.isMain, float(0.0045), float(0.0026));
    const w = mix(wBase, wBase.mul(0.45), t).mul(ax.active);
    const p = P.root.add(ax.at(t));
    const rb = ribbon(p, ax.tan(t), w, side);
    stemMat.positionNode = rb.pos;
    const vN = varying(rb.N);
    const vPos = varying(rb.pos);
    stemMat.colorNode = Fn(() => shade(u, cStem, normalize(vN).mul(faceDirection), vPos))();
  }
  const stems = new THREE.Mesh(templateGeometry(PLANT_COUNTS.stemVerts, stripIndex(AXES, SEG)), stemMat);

  // ---------- florets: buds + open flowers ----------
  const floretMat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  {
    const P = plantOf(u, groundH);
    const vid = vertexIndex.toUint();
    const q = vid.div(uint(4));
    const corner = vid.mod(uint(4));
    const a = q.div(uint(FMAX));
    const j = q.mod(uint(FMAX));
    const jF = float(j);
    const ax = P.axis(a);
    const nBud = u.budsPerRaceme;
    const nOpen = u.floretsPerRaceme;
    const isBud = jF.lessThan(nBud);
    const used = step(jF.add(0.5), nBud.add(nOpen)); // slot j is in use
    // Corymb: the open flowers ring the tip in a flat-topped dome (older flowers lower and further out, on longer
    // pedicels); the unopened buds sit in a tight knot at the top center.
    const kF = jF.sub(nBud);
    const frac = clamp(kF.add(0.5).div(max(nOpen, 1)), 0, 1);
    const tip = ax.at(float(1));
    const T1 = ax.tan(float(1));
    const rj = (k) => ax.ra(1000 + k * 97).add(jF.mul(0.6180339)).fract();
    const phi = jF.mul(GOLDEN_ANGLE).add(rj(1).mul(6.283));
    const radial = vec3(cos(phi), 0, sin(phi));
    const budFrac = jF.add(0.5).div(max(nBud, 1));
    const radius = select(isBud, float(0.007).mul(budFrac.sqrt()),
      u.clusterRadius.mul(mix(0.25, 1.0, frac.sqrt())).mul(mix(0.85, 1.15, rj(2))));
    const drop = select(isBud, budFrac.mul(-0.004), float(0.006).add(frac.mul(frac).mul(u.clusterRadius.mul(0.7))));
    const center = P.root.add(tip).add(radial.mul(radius)).sub(T1.mul(drop));
    const tilt = select(isBud, float(0.9), u.flowerTilt.mul(Math.PI / 180).mul(mix(0.6, 1.4, rj(3))));
    const n = normalize(radial.mul(sin(tilt)).add(vec3(0, cos(tilt), 0)));
    const e1a = normalize(vec3(radial.z.negate(), 0, radial.x));
    const e2a = cross(n, e1a);
    const rot = rj(4).mul(6.283);
    const e1 = e1a.mul(cos(rot)).add(e2a.mul(sin(rot)));
    const e2 = e2a.mul(cos(rot)).sub(e1a.mul(sin(rot)));
    const size = select(isBud, u.flowerSize.mul(0.4), u.flowerSize.mul(mix(0.85, 1.15, rj(5)))).mul(used).mul(ax.active);
    const cx = float(corner.mod(uint(2))).mul(2).sub(1);
    const cy = float(corner.div(uint(2))).mul(2).sub(1);
    const pos = center.add(e1.mul(cx.mul(size).mul(0.5))).add(e2.mul(cy.mul(size).mul(0.5)));
    floretMat.positionNode = pos;
    const vUV = varying(vec2(cx, cy));
    const vN = varying(n);
    const vPos = varying(pos);
    const vBud = varying(select(isBud, float(1), float(0)));
    floretMat.colorNode = Fn(() => {
      const rr = length(vUV);
      const ang = atan(vUV.y, vUV.x);
      const petalR = mix(float(0.35), float(1.0), pow(abs(cos(ang.mul(2))), 0.7));
      const center = float(1).sub(step(0.18, rr)).mul(0.25); // darker flower center
      const c = mix(cGold.mul(float(1).sub(center)), cBud, vBud);
      return shade(u, c, normalize(vN).mul(faceDirection), vPos, { translucent: 0.5 });
    })();
    floretMat.opacityNode = Fn(() => {
      const rr = length(vUV);
      const ang = atan(vUV.y, vUV.x);
      const petalR = mix(float(0.35), float(1.0), pow(abs(cos(ang.mul(2))), 0.7)).mul(0.98);
      const flower = float(1).sub(step(petalR, rr));
      const bud = float(1).sub(step(0.85, rr));
      return mix(flower, bud, vBud);
    })();
    floretMat.alphaTest = 0.5;
    floretMat.alphaToCoverage = true;
  }
  const florets = new THREE.Mesh(templateGeometry(PLANT_COUNTS.floretVerts, quadIndex(AXES * FMAX)), floretMat);

  // ---------- pods ----------
  const podMat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  {
    const P = plantOf(u, groundH);
    const vid = vertexIndex.toUint();
    const q = vid.div(uint(4));
    const corner = vid.mod(uint(4));
    const a = q.div(uint(PMAX));
    const j = q.mod(uint(PMAX));
    const jF = float(j);
    const ax = P.axis(a);
    const used = step(jF.add(0.5), u.podsPerRaceme);
    const fracP = jF.div(PMAX);
    const distFromTip = u.clusterRadius.mul(0.9).add(0.02).add(fracP.mul(0.12));
    const uu = clamp(float(1).sub(distFromTip.div(ax.len)), 0.03, 1);
    const base = P.root.add(ax.at(uu));
    const T = ax.tan(uu);
    const rj = (k) => ax.ra(3000 + k * 89).add(jF.mul(0.6180339)).fract();
    const phi = jF.mul(GOLDEN_ANGLE).add(rj(1).mul(6.283));
    const radial = vec3(cos(phi), 0, sin(phi));
    const dir = normalize(T.mul(0.82).add(radial.mul(0.57))); // about 35 degrees off the axis
    const len = u.podLength.mul(mix(0.5, 1.0, fracP)).mul(mix(0.8, 1.15, rj(2))).mul(used).mul(ax.active);
    const along = float(corner.div(uint(2)));
    const side = float(corner.mod(uint(2))).mul(2).sub(1);
    const p = base.add(dir.mul(len.mul(along)));
    const rb = ribbon(p, dir, float(0.0016).mul(used).mul(ax.active), side);
    podMat.positionNode = rb.pos;
    const vN = varying(rb.N);
    const vPos = varying(rb.pos);
    podMat.colorNode = Fn(() => shade(u, cPod, normalize(vN).mul(faceDirection), vPos))();
  }
  const pods = new THREE.Mesh(templateGeometry(PLANT_COUNTS.podVerts, quadIndex(AXES * PMAX)), podMat);

  for (const m of [stems, florets, pods]) { m.frustumCulled = false; group.add(m); }

  function apply(p) {
    let count, cols;
    if (p.plantLayout < 0.5) { count = 1; cols = 1; }
    else if (p.plantLayout > 2.5) { cols = Math.max(1, Math.floor(p.patchSize / p.plantSpacing)); count = cols * cols; }
    else if (p.plantLayout < 1.5) { count = 10; cols = 10; }
    else { cols = Math.max(1, Math.floor(p.patchSize / p.plantSpacing)); count = cols * cols; }
    u.plantCount.value = count;
    u.plantCols.value = cols;
    for (const m of [stems, florets, pods]) m.count = count;
    group.visible = p.plants > 0.5;
    return count;
  }

  function dispose() {
    for (const m of [stems, florets, pods]) { m.geometry.dispose(); m.material.dispose(); }
  }

  return { group, apply, dispose, counts: PLANT_COUNTS };
}
