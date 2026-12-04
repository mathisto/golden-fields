// Canola. Everything is a pure function of (seed, world cell) computed in the vertex shader: no per-plant
// buffers, nothing stored (SYNTHESIS 3.2). Each plant is three instanced parts sharing one plant function:
//   stems   - main stalk + side branches as camera-facing ribbons along quadratic Beziers
//   florets - buds (tip) and open four-petal flowers in a flat-topped cluster, alpha-cut quads
//   pods    - young green pods below the flowers, thin ribbons angled up and out
//
// Where plants come from (M2, src/plant/tiles.js):
//   The ground is cut into tiles of TILE x TILE plant cells. Each frame the CPU picks the tiles inside the
//   rendering camera's view, sorted into three rings. Each ring is its own set of meshes that draws the first
//   n plants of every tile in a Bayer order, so any prefix (256, 64, 16) is an even sub-grid: the prefix LOD.
//   A plant's rank decides how far out it lives; it fades at its own jittered distance (no tile pops), and the
//   survivors widen so the canopy keeps its coverage. Far rings also carry fewer parts per plant.
// Layouts 0/1 (one plant, contact sheet) bypass tiles and use the instance id.
// Botany starting points: 06-real-prairie.md 2.1. Branch geometry is UNVERIFIED; tuned by eye.
import * as THREE from 'three/webgpu';
import { StorageBufferAttribute, IndirectStorageBufferAttribute } from 'three/webgpu';
import {
  uint, float, vec2, vec3, cos, sin, max, min, clamp, mix, normalize, cross, dot, length, abs, pow, atan,
  select, step, smoothstep, varying, vertexIndex, instanceIndex, cameraPosition, faceDirection, color, Fn, floor,
  int, attributeArray, storage, vec4, uintBitsToFloat, floatBitsToUint, If, Loop, uniformArray, uniform,
  computeKernel, workgroupArray, workgroupBarrier, localId, workgroupId, globalId,
} from 'three/tsl';
import { palette } from '../palette.js';
import { shade } from '../light.js';
import { windAt } from '../wind.js';
import { TILE, MAX_TILES } from './tiles.js';
import { roadD, roadClear } from '../road.js';
import { bluffSD } from '../bluff.js';
import { fieldAt, yardAt, gridDist, trackDist } from '../landcover.js';
import { sloughSD } from '../slough.js';
import { swaleSW } from '../swale.js';

const AXES = 7; // main + up to 6 side racemes
const PLANT_CAP = 262144; // max plants per ring (records buffers: 32 bytes per plant)
const GOLDEN_ANGLE = 2.399963;

// Detail per mesh set. Rings 0 and 1 share part counts so a plant crossing from ring 0 to 1 does not change
// shape; ring 2 is far (a few pixels per plant): fewer stem segments, a few big flowers, no pods.
export const RINGS = [
  { name: 'near', perTile: TILE * TILE, seg: 8, fmax: 28, pmax: 10, far: false },
  { name: 'mid', perTile: (TILE * TILE) / 4, seg: 8, fmax: 28, pmax: 10, far: false },
  { name: 'far', perTile: (TILE * TILE) / 16, seg: 4, fmax: 6, pmax: 0, far: true },
];
const SINGLE = { name: 'single', perTile: 0, seg: 8, fmax: 28, pmax: 10, far: false };

// --- integer hashing (u32 wraparound) ---
function mix32(x) {
  let h = x.bitXor(x.shiftRight(uint(16))).mul(uint(0x7feb352d));
  h = h.bitXor(h.shiftRight(uint(15))).mul(uint(0x846ca68b));
  return h.bitXor(h.shiftRight(uint(16)));
}
const toUnit = (h) => float(h).mul(1 / 4294967296);
const b2f = (b) => select(b, float(1), float(0));

// rank k (0..TILE^2-1) -> cell in the tile, Bayer order: every prefix of 4^n ranks is an even sub-grid
function bayerCell(k) {
  let x = float(0), y = float(0);
  const levels = Math.log2(TILE);
  for (let i = 0; i < levels; i++) {
    const p = k.shiftRight(uint(2 * i)).bitAnd(uint(3));
    const s = TILE >> (i + 1);
    x = x.add(b2f(p.equal(uint(1)).or(p.equal(uint(2)))).mul(s));
    y = y.add(b2f(p.equal(uint(1)).or(p.equal(uint(3)))).mul(s));
  }
  return vec2(x, y);
}

// --- per-plant core: everything that is the same for every vertex of a plant ---
// Runs once per plant per frame in the compute pass (tiled rings), or inline per vertex for the 1-10 lab plants.
// Returns { root, Hp, theta, fade, widen, pseed }.
function plantCore(u, groundH, src, id) {
  let cell, xz, fade = float(1), widen = float(1), trk = null;
  if (src.tiles) {
    const per = uint(src.perTile);
    const slot = id.div(per);
    const k = id.mod(per);
    const t = src.tiles.element(slot);
    cell = vec2(t.x, t.y).mul(TILE).add(bayerCell(k));
  } else {
    cell = vec2(float(id), 0); // layouts 0/1: a row of plants by id
  }
  const cellKey = uint(int(cell.x)).mul(uint(0x8da6b343)).bitXor(uint(int(cell.y)).mul(uint(0xd8163841)));
  const idKey = src.tiles ? cellKey : id.mul(uint(0x85ebca6b));
  const pseed = mix32(uint(u.seed.toUint()).mul(uint(0x9e3779b1)).bitXor(idKey).add(u.plantSeed.toUint().mul(uint(0x27d4eb2d))));
  const r = (k) => toUnit(mix32(pseed.add(uint((k * 0x632be5ab) >>> 0))));

  let rootY;
  if (src.tiles) {
    const jitter = vec2(r(101).sub(0.5), r(102).sub(0.5)).mul(u.plantJitter);
    xz = cell.add(0.5).add(jitter).mul(u.plantSpacing);
    rootY = groundH(xz);
    // rank decides reach: ranks < 16 live to R2, < 64 to R1, the rest to R0; each fades at its own distance
    const k = id.mod(uint(src.perTile));
    const reach = select(k.lessThan(uint(16)), u.fadeR2, select(k.lessThan(uint(64)), u.fadeR1, u.fadeR0));
    const dmax = reach.mul(mix(0.8, 1.0, r(103)));
    // 3D distance, so flying up thins the plants below instead of drawing sub-pixel flowers at full density
    // (u.camPos, not cameraPosition: this runs in a compute pass, which has no camera)
    const d = length(vec3(xz.x, rootY, xz.y).sub(u.camPos));
    fade = clamp(dmax.sub(d).div(dmax.mul(0.15)), 0, 1);
    // no crop on the road or in the ditch; a slightly ragged field edge
    const edge = u.fieldEdge.add(r(104).sub(0.5).mul(0.8));
    fade = fade.mul(float(1).sub(u.roadMask.mul(float(1).sub(step(edge, roadClear(u, xz))))));
    // no crop under aspen bluffs (the bluff field); a ragged skirt of bare ground at the edge
    fade = fade.mul(step(u.bluffSkirt.add(r(105).mul(1.5)), bluffSD(u, xz)));
    // canola only grows in canola fields (landcover.js)
    const fld = fieldAt(u, xz);
    fade = fade.mul(step(fld.crop, 0.5)).mul(float(1).sub(yardAt(u, xz)));
    // the sprayer's wheel tracks: a 0.6 m crushed strip that the neighbors' branches close over, leaving a shadowed
    // crease 0.25-0.4 m wide (machinery 04, inferred): no plants in its middle, and the ones beside it lean in
    // (the record pass, which packs the lean into the record)
    const sdS = sloughSD(u, xz);
    const td = trackDist(u, xz, fld, sdS);
    trk = { td, f: fld };
    fade = fade.mul(step(r(108).mul(0.08).add(0.12), td));
    // and off the grid roads and their ditches (10 m from the centerline)
    fade = fade.mul(step(r(107).mul(1.5).add(10), gridDist(xz)).max(float(1).sub(u.gridRoads)));
    // and not in sloughs (a little bare margin around the reeds)
    fade = fade.mul(step(r(106).mul(1.2).add(0.5), sdS));
    // and not in a grassed swale (a ragged edge; swale.js)
    const sw = swaleSW(u, xz);
    fade = fade.mul(step(sw.y.add(r(110).mul(1.2)).add(0.2), abs(sw.x)).max(step(sw.y, 0.5)));
    // survivors widen so canopy coverage holds: density /4 at R0, /16 at R1 -> size x2, x4
    widen = float(1).add(smoothstep(u.fadeR0.mul(0.8), u.fadeR0, d)).add(smoothstep(u.fadeR1.mul(0.8), u.fadeR1, d).mul(2));
  } else {
    const n = u.plantCount;
    xz = vec2(float(id).sub(n.sub(1).mul(0.5)).mul(0.8), 0);
    rootY = groundH(xz);
  }
  const Hp = mix(u.plantHeightMin, u.plantHeightMax, r(1));

  // Wind response, stateless (S10 decides later whether plants need memory): tilt ~ drag ~ speed^2, y^2 bend
  // profile, plus a per-plant flutter near the plant's own frequency. Same wind for every vertex of a plant.
  const w = windAt(u, xz);
  const phase = r(9).mul(Math.PI * 2);
  const f0 = u.waveFreq.mul(mix(0.85, 1.15, r(10)));
  const flutter = sin(u.time.mul(f0).mul(Math.PI * 2).add(phase)).mul(u.flutter).mul(w.speed.div(max(u.windSpeed, 0.5)));
  const theta = min(w.speed.mul(w.speed).mul(u.bendGain).add(flutter), 1.2); // tip lean, radians-ish
  return { root: vec3(xz.x, rootY, xz.y), Hp, theta, fade, widen, pseed, trk };
}

// Culling for one ring, deterministic (golden shots must stay byte-identical, so no atomic append order):
//   1. rank   one workgroup per tile (workgroup size = plants per tile). Each thread computes its plant; a plant
//             shows if it is not faded out (distance, road) and its bounding sphere is inside the frustum. A
//             shared-memory prefix sum gives each live plant its rank within the tile, in plant order. Records go
//             to a staging slot; the tile's live count goes to tileCount.
//   2. offsets one thread walks the tile counts in order: tile offsets, the ring's total, and the indirect draw
//             args for the ring's three meshes (instance count = live plants).
//   3. scatter one thread per staging slot copies live records to tileOffset + rank: live plants end up packed at
//             the front in a fixed order, and the indirect draws cover exactly them.
// Records: rec0 = (root.xyz, Hp)   rec1 = (theta, fade, widen, pseed bits)
const DEAD = 0xffffffff;
function createRecordPass(u, groundH, tiles, perTile, capacity, cull, ring) {
  const P = perTile;
  const stage0 = attributeArray(capacity, 'vec4');
  const stage1 = attributeArray(capacity, 'vec4');
  const rank = attributeArray(capacity, 'uint');
  const rec0 = attributeArray(capacity, 'vec4');
  const rec1 = attributeArray(capacity, 'vec4');
  const maxTiles = Math.floor(capacity / P);
  const tileCount = attributeArray(maxTiles, 'uint');
  const tileOffset = attributeArray(maxTiles, 'uint');
  const nTiles = uniform(0, 'uint');

  const rankPass = computeKernel(Fn(() => {
    const id = globalId.x;
    const lid = localId.x;
    const c = plantCore(u, groundH, { tiles, perTile: P }, id);
    // T5 bluff shadows: a plant within shadow reach of a bluff marches the sun ray at 2.5, 5.5 and 8.5 m (all
    // below a bluff's edge crown, ~8.4 m); inside a bluff's outline there means no direct sun. Packed into the
    // record as 16 levels on top of widen (< 8): widen + 8 * level.
    const lit = float(1).toVar();
    If(c.fade.greaterThan(0).and(u.bluffs.greaterThan(0.5)).and(u.sunDir.y.greaterThan(0.01)), () => {
      If(bluffSD(u, c.root.xz).lessThan(u.bluffShadowLen), () => {
        const hz = max(length(u.sunDir.xz), 1e-3);
        const dirXZ = u.sunDir.xz.div(hz);
        const tanE = u.sunDir.y.div(hz);
        let occ = float(0);
        for (const h of [2.5, 5.5, 8.5]) {
          const s = float(h - 1).div(tanE).min(400);
          occ = max(occ, smoothstep(1.5, -2.5, bluffSD(u, c.root.xz.add(dirXZ.mul(s)))));
        }
        lit.assign(float(1).sub(occ));
      });
    });
    const litLevel = floor(lit.mul(15).add(0.5));
    // a plant within 0.75 m of a track leans its top in over the crease (to 0.2 m, ~10 deg; machinery 04, AUTO), as
    // the crop closes over a tramline from both sides (Kentucky drone film); its direction from the track distance's
    // gradient, packed on top of Hp as 1 + 16 directions x 4 strengths, times 4 (Hp < 4)
    const lq = float(0).toVar();
    If(c.fade.greaterThan(0).and(c.trk.td.lessThan(0.75)), () => {
      const e = 0.05;
      const g = vec2(trackDist(u, c.root.xz.add(vec2(e, 0)), c.trk.f), trackDist(u, c.root.xz.add(vec2(0, e)), c.trk.f)).sub(c.trk.td);
      const ang = atan(g.y.negate(), g.x.negate()); // toward the track
      const di = floor(ang.div(Math.PI / 8).add(16.5)).mod(16);
      const st = floor(smoothstep(0.75, 0.2, c.trk.td).mul(3.99));
      lq.assign(di.add(st.mul(16)).add(1));
    });
    const center = c.root.add(vec3(0, c.Hp.mul(0.5), 0));
    const radius = c.Hp.mul(0.6).add(u.branchSpread).add(0.3);
    let inside = c.fade.greaterThan(0);
    for (let i = 0; i < 6; i++) {
      const pl = cull.planes.element(i);
      inside = inside.and(dot(pl.xyz, center).add(pl.w).greaterThan(radius.negate()));
    }
    const alive = select(inside, uint(1), uint(0));
    // inclusive prefix sum over the tile in shared memory (Hillis-Steele)
    const sh = workgroupArray('uint', P);
    sh.element(lid).assign(alive);
    workgroupBarrier();
    for (let d = 1; d < P; d <<= 1) {
      const has = lid.greaterThanEqual(uint(d));
      const v = select(has, sh.element(select(has, lid.sub(uint(d)), uint(0))), uint(0)).toVar();
      workgroupBarrier();
      sh.element(lid).addAssign(v);
      workgroupBarrier();
    }
    const incl = sh.element(lid).toVar();
    stage0.element(id).assign(vec4(c.root, c.Hp.add(lq.mul(4))));
    stage1.element(id).assign(vec4(c.theta, c.fade, c.widen.add(litLevel.mul(8)), uintBitsToFloat(c.pseed)));
    rank.element(id).assign(select(inside, incl.sub(uint(1)), uint(DEAD)));
    If(lid.equal(uint(P - 1)), () => { tileCount.element(workgroupId.x).assign(incl); });
  })(), [P]);

  const offsetPass = computeKernel(Fn(() => {
    const run = uint(0).toVar();
    Loop({ start: uint(0), end: nTiles, type: 'uint', condition: '<' }, ({ i }) => {
      tileOffset.element(i).assign(run);
      run.addAssign(tileCount.element(i));
    });
    cull.totals.element(uint(ring)).assign(run);
    for (let k = 0; k < 3; k++) {
      const o = (ring * 3 + k) * 5;
      cull.args.element(uint(o)).assign(cull.indexCounts.element(uint(ring * 3 + k)));
      cull.args.element(uint(o + 1)).assign(run);
      cull.args.element(uint(o + 2)).assign(uint(0));
      cull.args.element(uint(o + 3)).assign(uint(0));
      cull.args.element(uint(o + 4)).assign(uint(0));
    }
  })(), [1]);
  offsetPass.dispatchSize = [1, 1, 1];

  const scatterPass = Fn(() => {
    const id = instanceIndex.toUint();
    const rk = rank.element(id);
    If(rk.notEqual(uint(DEAD)), () => {
      const dst = tileOffset.element(id.div(uint(P))).add(rk);
      rec0.element(dst).assign(stage0.element(id));
      rec1.element(dst).assign(stage1.element(id));
    });
  })().compute(capacity);

  return {
    nodes: [rankPass, offsetPass, scatterPass],
    setTiles(n) {
      nTiles.value = n;
      rankPass.dispatchSize = [n, 1, 1];
      scatterPass.count = n * P;
    },
    rec0: storage(rec0.value, 'vec4', capacity).toReadOnly(),
    rec1: storage(rec1.value, 'vec4', capacity).toReadOnly(),
  };
}

// Shared culling state for all rings: the camera frustum planes, per-ring live totals (for readback), and one
// indirect buffer with nine indexed draws (3 rings x stems/florets/pods, 5 u32 each).
function createCulling(nRings) {
  const totalsAttr = new StorageBufferAttribute(new Uint32Array(4), 1);
  const totals = storage(totalsAttr, 'uint', 4);
  const planes = uniformArray([0, 1, 2, 3, 4, 5].map(() => new THREE.Vector4()), 'vec4');
  const draws = nRings * 3;
  const indirect = new IndirectStorageBufferAttribute(draws * 5, 1);
  const args = storage(indirect, 'uint', draws * 5);
  const indexCounts = uniformArray(new Array(draws).fill(0), 'uint');
  return { totals, totalsAttr, planes, indirect, args, indexCounts };
}

// --- the plant function: shared by all parts of one mesh set ---
function plantOf(u, groundH, src) {
  const id = instanceIndex.toUint();
  let c;
  if (src.records) {
    const a0 = src.records.rec0.element(id), a1 = src.records.rec1.element(id);
    const lvl = floor(a1.z.div(8)); // the sunlit level packed on top of widen (bluff shadows)
    const lq = floor(a0.w.div(4)), q = max(lq.sub(1), 0); // the track lean packed on top of Hp (record pass)
    const la = q.mod(16).mul(Math.PI / 8), lm = select(lq.greaterThan(0), floor(q.div(16)).add(1).mul(0.05), float(0));
    c = { root: a0.xyz, Hp: a0.w.sub(lq.mul(4)), theta: a1.x, fade: a1.y, widen: a1.z.sub(lvl.mul(8)), pseed: floatBitsToUint(a1.w), lit: lvl.div(15),
      tlean: vec2(cos(la), sin(la)).mul(lm) };
  } else {
    c = plantCore(u, groundH, src, id);
    c.lit = float(1);
  }
  const { root, Hp, theta, fade, widen } = c;
  const pseedBase = c.pseed;
  const r = (k) => toUnit(mix32(pseedBase.add(uint((k * 0x632be5ab) >>> 0))));

  const nb = floor(mix(u.branchesMin, u.branchesMax.add(0.999), r(2)));
  const yaw = r(3).mul(Math.PI * 2);
  const lean = vec2(r(4).sub(0.5), r(5).sub(0.5)).mul(0.08).add(c.tlean ?? vec2(0, 0));
  const mainP0 = vec3(0, 0, 0);
  const mainP2 = vec3(lean.x, Hp, lean.y);
  const mainP1 = vec3(lean.x.mul(0.3), Hp.mul(0.5), lean.y.mul(0.3));
  const wdir = vec3(u.windVec.x, 0, u.windVec.y);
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
    const active = select(isMain, float(1), step(aF, nb)).mul(fade); // branch a is on when a <= nb
    const len = length(P1.sub(P0)).add(length(P2.sub(P1))).add(length(P2.sub(P0))).mul(0.5);
    return { P0, P1, P2, active, len, isMain, ra,
      at: (t) => bend(bez(P0, P1, P2, t)), tan: (t) => normalize(bezT(P0, P1, P2, t).add(wdir.mul(theta.mul(t)))) };
  }
  return { root, r, axis, Hp, widen, lit: c.lit };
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
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(Math.max(verts, 1) * 3), 3));
  g.setIndex(index);
  return g;
}

export const vertsPerPlant = (c) => AXES * ((c.seg + 1) * 2 + c.fmax * 4 + c.pmax * 4);

// One set of three meshes (stems, florets, pods) for one ring (or the single-plant layouts).
function createPartSet(u, groundH, cfg, tiles, records) {
  const src = { tiles, perTile: cfg.perTile, records };
  const cGold = color(palette.canolaGold);
  const cBud = color(palette.budGreen);
  const cStem = color(palette.stalkGreen);
  const cPod = color(palette.podGreen);
  const meshes = [];

  // ---------- stems ----------
  {
    const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
    const P = plantOf(u, groundH, src);
    const vid = vertexIndex.toUint();
    const perAxis = uint((cfg.seg + 1) * 2);
    const a = vid.div(perAxis);
    const k = vid.mod(perAxis);
    const t = float(k.div(uint(2))).div(cfg.seg);
    const side = float(k.mod(uint(2))).mul(2).sub(1);
    const ax = P.axis(a);
    const wBase = select(ax.isMain, float(0.0045), float(0.0026)).mul(P.widen);
    const w = mix(wBase, wBase.mul(0.45), t).mul(ax.active);
    const p = P.root.add(ax.at(t));
    const rb = ribbon(p, ax.tan(t), w, side);
    mat.positionNode = rb.pos;
    const vN = varying(rb.N);
    const vPos = varying(rb.pos);
    const vLit = varying(P.lit);
    mat.colorNode = Fn(() => shade(u, cStem, normalize(vN).mul(faceDirection), vPos, { sunMul: vLit, hemi: 0 }))();
    meshes.push(new THREE.Mesh(templateGeometry(AXES * (cfg.seg + 1) * 2, stripIndex(AXES, cfg.seg)), mat));
  }

  // ---------- florets: buds + open flowers ----------
  {
    const FMAX = cfg.fmax;
    const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
    const P = plantOf(u, groundH, src);
    const vid = vertexIndex.toUint();
    const q = vid.div(uint(4));
    const corner = vid.mod(uint(4));
    // stride = floret slots in use (buds + open flowers), so the draw range covers only real flowers
    const stride = cfg.far ? uint(FMAX) : u.floretSlots.toUint();
    const a = q.div(stride);
    const j = q.mod(stride);
    const jF = float(j);
    const ax = P.axis(a);
    // far plants: a few big open flowers stand in for the whole cluster
    const nBud = cfg.far ? float(0) : u.budsPerRaceme;
    const nOpen = cfg.far ? float(FMAX) : u.floretsPerRaceme;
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
    const cluster = u.clusterRadius.mul(P.widen);
    const radius = select(isBud, float(0.007).mul(budFrac.sqrt()),
      cluster.mul(mix(0.25, 1.0, frac.sqrt())).mul(mix(0.85, 1.15, rj(2))));
    const drop = select(isBud, budFrac.mul(-0.004), float(0.006).add(frac.mul(frac).mul(cluster.mul(0.7))));
    const center = P.root.add(tip).add(radial.mul(radius)).sub(T1.mul(drop));
    const tilt = select(isBud, float(0.9), u.flowerTilt.mul(Math.PI / 180).mul(mix(0.6, 1.4, rj(3))));
    const n = normalize(radial.mul(sin(tilt)).add(vec3(0, cos(tilt), 0)));
    const e1a = normalize(vec3(radial.z.negate(), 0, radial.x));
    const e2a = cross(n, e1a);
    const rot = rj(4).mul(6.283);
    const e1 = e1a.mul(cos(rot)).add(e2a.mul(sin(rot)));
    const e2 = e2a.mul(cos(rot)).sub(e1a.mul(sin(rot)));
    const farBoost = cfg.far ? 1.7 : 1.0;
    const size = select(isBud, u.flowerSize.mul(0.4), u.flowerSize.mul(farBoost).mul(mix(0.85, 1.15, rj(5))))
      .mul(P.widen).mul(used).mul(ax.active);
    const cx = float(corner.mod(uint(2))).mul(2).sub(1);
    const cy = float(corner.div(uint(2))).mul(2).sub(1);
    const pos = center.add(e1.mul(cx.mul(size).mul(0.5))).add(e2.mul(cy.mul(size).mul(0.5)));
    mat.positionNode = pos;
    const vUV = varying(vec2(cx, cy));
    const vN = varying(n);
    const vPos = varying(pos);
    const vBud = varying(select(isBud, float(1), float(0)));
    const vLitF = varying(P.lit);
    mat.colorNode = Fn(() => {
      const rr = length(vUV);
      const dark = float(1).sub(step(0.18, rr)).mul(0.25); // darker flower center
      const c = mix(cGold.mul(float(1).sub(dark)), cBud, vBud);
      return shade(u, c, normalize(vN).mul(faceDirection), vPos, { translucent: 0.5, sunMul: vLitF, hemi: 0 });
    })();
    mat.opacityNode = Fn(() => {
      const rr = length(vUV);
      const ang = atan(vUV.y, vUV.x);
      const petalR = mix(float(0.35), float(1.0), pow(abs(cos(ang.mul(2))), 0.7)).mul(0.98);
      const flower = float(1).sub(step(petalR, rr));
      const bud = float(1).sub(step(0.85, rr));
      return mix(flower, bud, vBud);
    })();
    mat.alphaTest = 0.5;
    mat.alphaToCoverage = true;
    meshes.push(new THREE.Mesh(templateGeometry(AXES * FMAX * 4, quadIndex(AXES * FMAX)), mat));
  }

  // ---------- pods ----------
  if (cfg.pmax > 0) {
    const PMAX = cfg.pmax;
    const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
    const P = plantOf(u, groundH, src);
    const vid = vertexIndex.toUint();
    const q = vid.div(uint(4));
    const corner = vid.mod(uint(4));
    const stride = u.podSlots.toUint();
    const a = q.div(stride);
    const j = q.mod(stride);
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
    const rb = ribbon(p, dir, float(0.0016).mul(P.widen).mul(used).mul(ax.active), side);
    mat.positionNode = rb.pos;
    const vN = varying(rb.N);
    const vPos = varying(rb.pos);
    const vLitP = varying(P.lit);
    mat.colorNode = Fn(() => shade(u, cPod, normalize(vN).mul(faceDirection), vPos, { sunMul: vLitP, hemi: 0 }))();
    meshes.push(new THREE.Mesh(templateGeometry(AXES * PMAX * 4, quadIndex(AXES * PMAX)), mat));
  }

  meshes.forEach((m, i) => { m.frustumCulled = false; m.count = 0; m.name = `${cfg.name}-${['stems', 'florets', 'pods'][i]}`; });
  // Draw only the slots in use: axes = branchesMax + 1, florets = buds + flowers, pods = pods per raceme. The
  // templates keep their maximum size; the draw range trims them (no rebuild, no recompile when sliders move).
  function trim(p) {
    const axes = Math.min(AXES, Math.max(1, Math.round(p.branchesMax) + 1));
    const fl = cfg.far ? cfg.fmax : Math.min(cfg.fmax, Math.max(1, Math.round(p.budsPerRaceme + p.floretsPerRaceme)));
    const pods = Math.min(cfg.pmax, Math.max(0, Math.round(p.podsPerRaceme)));
    meshes[0].geometry.setDrawRange(0, axes * cfg.seg * 6);
    meshes[1].geometry.setDrawRange(0, axes * fl * 6);
    if (meshes[2]) meshes[2].geometry.setDrawRange(0, axes * pods * 6);
    return axes * ((cfg.seg + 1) * 2 + fl * 4 + (meshes[2] ? pods * 4 : 0));
  }
  return { meshes, cfg, verts: vertsPerPlant(cfg), trim };
}

export function createCanola(u, groundH) {
  const group = new THREE.Group();
  const tileBufs = RINGS.map(() => attributeArray(MAX_TILES, 'vec4').toReadOnly());
  // per-ring plant records, written by a compute pass each frame (capacity caps the plants per ring)
  const caps = RINGS.map((cfg) => Math.min(MAX_TILES * cfg.perTile, PLANT_CAP));
  const cull = createCulling(RINGS.length);
  const passes = RINGS.map((cfg, i) => createRecordPass(u, groundH, tileBufs[i], cfg.perTile, caps[i], cull, i));
  const rings = RINGS.map((cfg, i) => createPartSet(u, groundH, cfg, tileBufs[i], passes[i]));
  // each ring mesh draws indirectly: its instance count is the ring's live-plant counter, written on the GPU
  rings.forEach((set, r) => set.meshes.forEach((m, k) => m.geometry.setIndirect(cull.indirect, (r * 3 + k) * 20)));
  const active = [];
  const frustum = new THREE.Frustum();
  const m4 = new THREE.Matrix4();
  const single = createPartSet(u, groundH, SINGLE, null);
  for (const s of [...rings, single]) for (const m of s.meshes) group.add(m);

  const stats = { tiles: [0, 0, 0], plants: [0, 0, 0], single: 0 };

  function setCount(set, n) { for (const m of set.meshes) { m.count = n; m.visible = n > 0; } }

  // the rendering camera's frustum, for the per-plant test in the compute pass
  function setCamera(camera) {
    camera.updateMatrixWorld();
    m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(m4, camera.coordinateSystem);
    frustum.planes.forEach((pl, i) => cull.planes.array[i].set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant));
  }

  // per-frame: tile lists from tiles.js -> storage buffers and instance counts
  function setTiles(lists) {
    active.length = 0;
    for (let i = 0; i < rings.length; i++) {
      const list = lists ? lists[i] : null;
      const per = rings[i].cfg.perTile;
      const n = list ? Math.min(list.count, Math.floor(caps[i] / per)) : 0;
      if (n) {
        const attr = tileBufs[i].value;
        attr.array.set(list.data.subarray(0, n * 4));
        attr.needsUpdate = true;
        passes[i].setTiles(n);
        active.push(...passes[i].nodes);
      }
      stats.tiles[i] = n;
      stats.plants[i] = n * per;
      setCount(rings[i], stats.plants[i]);
    }
  }

  // compute passes to dispatch before the next render: rank, offsets and scatter for each ring with tiles (rings
  // without tiles are invisible, so their stale args are never used)
  function computeNodes() { return active; }

  // how many plants the GPU actually drew last frame, per ring (async readback; for bench and status only)
  async function readDrawn(renderer) {
    // no canola tiles yet (a view inside another crop): the totals buffer was never uploaded
    if (!renderer.backend.get(cull.totalsAttr)?.buffer) return RINGS.map(() => 0);
    const buf = await renderer.getArrayBufferAsync(cull.totalsAttr);
    return Array.from(new Uint32Array(buf)).slice(0, RINGS.length);
  }

  function apply(p) {
    u.floretSlots.value = Math.min(28, Math.max(1, Math.round(p.budsPerRaceme + p.floretsPerRaceme)));
    u.podSlots.value = Math.min(10, Math.max(1, Math.round(p.podsPerRaceme)));
    for (const set of [...rings, single]) set.drawnVerts = set.trim(p);
    // index counts for the nine indirect draws come from the trimmed draw ranges
    rings.forEach((set, r) => [0, 1, 2].forEach((k) => {
      const m = set.meshes[k];
      cull.indexCounts.array[r * 3 + k] = m ? m.geometry.drawRange.count : 0;
    }));
    const on = p.plants > 0.5;
    group.visible = on;
    stats.single = p.plantLayout < 0.5 ? 1 : p.plantLayout < 1.5 ? 10 : 0;
    u.plantCount.value = stats.single;
    setCount(single, on ? stats.single : 0);
    // patch layout: no distance fades (the whole patch is near)
    const patch = p.plantLayout > 1.5 && p.plantLayout < 2.5;
    u.fadeR0.value = patch ? 1e6 : p.lodR0;
    u.fadeR1.value = patch ? 1e6 : p.lodR1;
    u.fadeR2.value = patch ? 1e6 : p.lodR2;
    u.roadMask.value = p.road > 0.5 && p.plantLayout > 2.5 ? 1 : 0;
  }

  function dispose() {
    for (const s of [...rings, single]) for (const m of s.meshes) { m.geometry.dispose(); m.material.dispose(); }
  }

  return { group, apply, setTiles, setCamera, computeNodes, readDrawn, dispose, stats, rings, single };
}
