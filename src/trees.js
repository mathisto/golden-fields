// Trembling aspen, T1 of docs/research/trees/SYNTHESIS.md. One tree is a pure function of its seed, built in the
// vertex shader like the canola (nothing stored per tree). Weber-Penn-style levels:
//   L0 trunk   pale bark, dark lenticels, darker base; bare below the crown (aspen self-prunes)
//   L1         12 main branches angled up, envelope gives a narrow ovoid crown; apical dominance shortens the top
//   L2         3 twigs per branch
//   leaves     cluster cards (one card ~ a cluster of round aspen leaves, cut in the fragment shader)
// Shading through shade(): crown-sphere normals and a crown-depth AO ramp make the crown read as one volume (spike
// S-T7 toggles). Wind through windAt(): whole-tree lean, per-branch sway, fast leaf quaking (flutter Hz is a free
// parameter: no sourced value, research lane 5).
// Sizes: aspen 20-25 m in forests (USDA Silvics, NRCan), prairie bluffs likely shorter: start 11-16 m, tune by photo.
// Records: per tree vec4 (root.xyz, seed), filled by the CPU for the T1 layouts (later by the bluff compute pass).
import * as THREE from 'three/webgpu';
import {
  uint, float, vec2, vec3, cos, sin, max, min, clamp, mix, normalize, cross, dot, length, abs, pow, step, smoothstep,
  select, varying, vertexIndex, instanceIndex, cameraPosition, faceDirection, color, Fn, floor, fract, attributeArray,
  storage, dFdx, dFdy, fwidth, atan, sqrt, exp, uniform, vec4, If, Discard, varyingProperty,
} from 'three/tsl';
import { palette } from './palette.js';
import { shade } from './light.js';
import { windAt } from './wind.js';
import { edgeCpu } from './bluff.js';
import { valleyBandCpu, woodsReach } from './valley.js';
import { valleyCoverSmoothCpu, gridRoadCpu, yardOfCpu, Q } from './landcover.js';
import { yardRowTrees } from './fartrees.js';
import { roadClearCpu } from './road.js';
import { beltsAt, BELT_SPECIES } from './shelterbelts.js';

const N1 = 12; // main branches
const N2 = 4; // twigs per branch
const AXES = 1 + N1 + N1 * N2; // trunk + branches + twigs = 49
const SEG = 6; // segments per axis
const CARDS_PER_TWIG = 6;
const CARDS_PER_BRANCH = 6; // clusters along the main branch itself, so the crown fills inward
const TOP_CARDS = 12;
const TWIG_CARDS = N1 * N2 * CARDS_PER_TWIG;
const BRANCH_CARDS = N1 * CARDS_PER_BRANCH;
const CARDS = TWIG_CARDS + BRANCH_CARDS + TOP_CARDS; // 372
const GOLDEN_ANGLE = 2.399963;
export const MAX_TREES = 4096;
// real leaves for the nearest trees (trees-near SYNTHESIS, deferred item 7): NEAR trees within NEAR_R m, LPC leaves
// on each of their cards; the cards hand over to them between NEAR_R - 4 and NEAR_R
const NEAR = 12, LPC = 56, NEAR_R = 16;

function mix32(x) {
  let h = x.bitXor(x.shiftRight(uint(16))).mul(uint(0x7feb352d));
  h = h.bitXor(h.shiftRight(uint(15))).mul(uint(0x846ca68b));
  return h.bitXor(h.shiftRight(uint(16)));
}
const toUnit = (h) => float(h).mul(1 / 4294967296);
const bez = (P0, P1, P2, t) => {
  const a = float(1).sub(t);
  return P0.mul(a.mul(a)).add(P1.mul(a.mul(t).mul(2))).add(P2.mul(t.mul(t)));
};
const bezT = (P0, P1, P2, t) => P1.sub(P0).mul(float(1).sub(t).mul(2)).add(P2.sub(P1).mul(t.mul(2)));

// camera-facing ribbon (same as canola): position p, direction T, half width w, side -1/+1
function ribbon(p, T, w, side) {
  const V = normalize(cameraPosition.sub(p));
  const S = normalize(cross(T, V));
  const Vp = normalize(V.sub(T.mul(dot(V, T))));
  return { pos: p.add(S.mul(w.mul(side))), N: normalize(Vp.mul(0.6).add(S.mul(side.mul(0.8)))) };
}

// --- the tree function: everything derives from the record (root, seed) ---
function treeOf(u, rec, idx = instanceIndex) {
  const t = rec.element(idx);
  const root = t.xyz;
  // w = seed + height / 64 m: bluff edge trees carry their height (the shell's profile at their inset);
  // a whole number means "pick a height from the seed" (the lab layouts). Negative: an open-grown shelterbelt tree
  const open = t.w.lessThan(0), tw = abs(t.w);
  const seed = uint(floor(tw));
  const hFrac = fract(tw);
  const r = (k) => toUnit(mix32(seed.add(uint((k * 0x632be5ab) >>> 0))));
  const H = select(hFrac.greaterThan(0.001), hFrac.mul(64), mix(u.treeHeightMin, u.treeHeightMax, r(1)));
  // crown base, fraction of height: a bluff aspen self-prunes in the stand's shade, so its trunk is bare to about half
  // its height; a shelterbelt poplar or ash grows in the open and keeps branches low, its crown narrower and longer
  // (it stood as a ball on a bare white stalk: a row of lollipops)
  const cb = select(open, mix(0.1, 0.22, r(2)), mix(0.4, 0.55, r(2)));
  const crownR = H.mul(select(open, mix(0.13, 0.19, r(3)), mix(0.16, 0.24, r(3)))).mul(u.treeCrownWidth);
  const yaw = r(4).mul(Math.PI * 2);
  const lean = vec2(r(5).sub(0.5), r(6).sub(0.5)).mul(H.mul(0.04));
  const T0 = vec3(0, 0, 0);
  const T2 = vec3(lean.x, H, lean.y);
  const T1 = vec3(lean.x.mul(0.25).add(r(7).sub(0.5).mul(0.3)), H.mul(0.5), lean.y.mul(0.25).add(r(8).sub(0.5).mul(0.3)));

  // wind (shared field): whole-tree lean on a y^2 profile, a slow sway near the tree's own frequency
  // sampled at 0.7 H, where the crown catches the wind; crown drag grows about as U^0.9 (lane 3, R3), so the lean
  // is treeLean radians at 10 m/s. The free sway runs near the tree's own frequency, ~1/H (0.28 Hz at 14 m).
  const w = windAt(u, root.xz, { h: H.mul(0.7) });
  const wdir = vec3(u.windVec.x, 0, u.windVec.y);
  const fSway = u.treeSwayHz.mul(float(14).div(H)).mul(mix(0.85, 1.15, r(10)));
  const sway = sin(u.time.mul(fSway).mul(Math.PI * 2).add(r(9).mul(6.283))).mul(0.2).add(1);
  const theta = pow(w.speed.div(10), 0.9).mul(u.treeLean).mul(sway);
  const bend = (p) => {
    const s = clamp(p.y.div(H), 0, 1.3);
    return p.add(wdir.mul(H.mul(theta).mul(s.mul(s))));
  };

  // axis a: 0 trunk, 1..N1 branches, N1+1.. twigs. Returns control points in tree space (before bend).
  function axis(a) {
    const isTrunk = a.equal(uint(0));
    const isBranch = a.greaterThanEqual(uint(1)).and(a.lessThanEqual(uint(N1)));
    const bi = select(isBranch, a.sub(uint(1)), a.sub(uint(N1 + 1)).div(uint(N2))); // branch index for branch/twig
    const tj = a.sub(uint(N1 + 1)).mod(uint(N2)); // twig index on its branch
    const biF = float(bi);
    const rb = (k) => toUnit(mix32(seed.add(bi.mul(uint(0x27d4eb2d))).add(uint(k))));
    // L1 branch from the trunk
    const s = biF.add(0.5).div(N1);
    const tA = mix(cb, 0.96, s).add(rb(11).sub(0.5).mul(0.03));
    const A = bez(T0, T1, T2, tA);
    const az = biF.mul(GOLDEN_ANGLE).add(yaw).add(rb(12).mul(0.5));
    const elev = mix(0.45, 0.85, rb(13)).add(s.mul(0.3)); // radians above horizontal: aspen branches angle up
    const dir = vec3(cos(az).mul(cos(elev)), sin(elev), sin(az).mul(cos(elev)));
    const env = pow(sin(mix(0.15, 1.0, s).mul(Math.PI)), 0.7).mul(mix(1.0, 0.55, s)); // ovoid, shorter at the top
    const L = crownR.mul(env).mul(mix(0.8, 1.2, rb(14))).div(max(cos(elev), 0.35));
    const B0 = A;
    const B1 = A.add(dir.mul(L.mul(0.5)));
    const B2 = A.add(dir.mul(L)).add(vec3(0, L.mul(0.12), 0));
    // L2 twig on that branch
    const tjF = float(tj);
    const rt = (k) => toUnit(mix32(seed.add(a.mul(uint(0x165667b1))).add(uint(k))));
    const uT = mix(0.35, 0.95, tjF.add(0.5).div(N2));
    const TA = bez(B0, B1, B2, uT);
    const side = select(tj.mod(uint(2)).equal(uint(0)), float(1), float(-1));
    const taz = az.add(side.mul(mix(0.7, 1.2, rt(1))));
    const tdir = normalize(vec3(cos(taz), mix(0.4, 0.9, rt(2)), sin(taz)));
    const tL = L.mul(mix(0.28, 0.42, rt(3)));
    const W0 = TA;
    const W1 = TA.add(tdir.mul(tL.mul(0.5)));
    const W2 = TA.add(tdir.mul(tL)).add(vec3(0, tL.mul(0.15), 0));
    const P0 = select(isTrunk, T0, select(isBranch, B0, W0));
    const P1 = select(isTrunk, T1, select(isBranch, B1, W1));
    const P2 = select(isTrunk, T2, select(isBranch, B2, W2));
    // radii: trunk taper with a root flare; branches and twigs thinner (pipe-model intent, not Leonardo's exponent)
    const rTrunk = H.mul(0.011).add(0.04);
    const r0 = select(isTrunk, rTrunk, select(isBranch, rTrunk.mul(0.35).mul(mix(1.0, 0.5, s)), float(0.012)));
    const r1 = select(isTrunk, rTrunk.mul(0.18), select(isBranch, float(0.015), float(0.004)));
    return { P0, P1, P2, r0, r1, isTrunk, isBranch, bi, rb, L, dir, az,
      at: (q) => bend(bez(P0, P1, P2, q)), tan: (q) => normalize(bezT(P0, P1, P2, q)) };
  }
  const crownC = vec3(lean.x.mul(0.8), H.mul(cb.add(1).mul(0.5)), lean.y.mul(0.8));
  const crownRy = H.mul(float(1).sub(cb)).mul(0.55);
  // dark bark: an open-grown tree whose seed is in the upper half (elm, ash, maple in belts and yard rows; poplar and
  // the bluff aspens keep the chalky white)
  const darkBark = open.and(seed.greaterThanEqual(uint(32768)));
  return { root, seed, r, H, cb, crownR, crownC, crownRy, axis, bend, theta, wdir, w, T0, T1, T2, darkBark };
}


// One leaf card of tree T: its place in the crown, its frame (quaking about a tilted axis), and the per-card lighting
// terms. Shared by the cards and by the real near leaves (which sit on their card's frame).
function cardOf(u, T, q) {
  const isTop = q.greaterThanEqual(uint(TWIG_CARDS + BRANCH_CARDS));
  const isBranchCard = q.greaterThanEqual(uint(TWIG_CARDS)).and(isTop.not());
  const twig = q.div(uint(CARDS_PER_TWIG)); // twig cards: 0 .. N1*N2-1
  const bq = q.sub(uint(TWIG_CARDS)); // branch cards: index past the twig cards
  const c = select(isBranchCard, bq.mod(uint(CARDS_PER_BRANCH)), q.mod(uint(CARDS_PER_TWIG)));
  const axisId = select(isBranchCard, uint(1).add(bq.div(uint(CARDS_PER_BRANCH))), uint(N1 + 1).add(twig));
  const ax = T.axis(select(isTop, uint(0), axisId));
  const rc = (k) => toUnit(mix32(T.seed.add(q.mul(uint(0x8da6b343))).add(uint(k))));
  // twig and branch cards along their axis with a radial scatter; top cards cluster around the leader's tip
  const per = select(isBranchCard, float(CARDS_PER_BRANCH), float(CARDS_PER_TWIG));
  const u0 = select(isBranchCard, float(0.3), float(0.15));
  const uq = mix(u0, 1.0, float(c).add(rc(1)).div(per));
  const onTwig = ax.at(uq).add(vec3(rc(2).sub(0.5), rc(3).sub(0.5), rc(4).sub(0.5)).mul(u.leafScatter));
  const ta = rc(5).mul(6.283);
  const topP = T.bend(T.T2.sub(vec3(0, rc(6).mul(1.6), 0)).add(vec3(cos(ta), 0, sin(ta)).mul(rc(7).mul(T.crownR.mul(0.35)))));
  const local = select(isTop, topP, onTwig);
  // leaf quaking: the card spins about a tilted axis, fast, scaled by the wind (flattened petioles, research lane 5)
  // (near the camera only: beyond ~60 m a sub-pixel flutter can only sparkle; Matt, 2026-12-02: the crowns strobed)
  const camD = length(T.root.add(local).sub(cameraPosition));
  const quake = sin(u.time.mul(u.leafFlutterHz.mul(mix(0.8, 1.25, rc(8)))).mul(Math.PI * 2).add(rc(9).mul(6.283)))
    .mul(u.leafFlutter).mul(T.w.speed.div(3).min(2)).mul(smoothstep(60, 20, camD));
  const nA = normalize(vec3(rc(10).sub(0.5), rc(11).mul(0.8).add(0.2), rc(12).sub(0.5)));
  const e1a = normalize(cross(nA, vec3(0.3, 0, 1)));
  const e2a = cross(nA, e1a);
  const rot = rc(13).mul(6.283).add(quake);
  const e1 = e1a.mul(cos(rot)).add(e2a.mul(sin(rot)));
  const e2 = e2a.mul(cos(rot)).sub(e1a.mul(sin(rot)));
  const size = u.leafCardSize.mul(mix(0.8, 1.2, rc(14)));
  // crown-volume shading: normals bent toward the crown ellipsoid, darker deep inside it
  const toC = local.sub(T.crownC).div(vec3(T.crownR, T.crownRy, T.crownR));
  const depth = clamp(length(toC), 0, 1.2);
  const nCrown = normalize(toC);
  const n = normalize(mix(normalize(cross(e1, e2)), nCrown, u.crownNormals));
  const ao = mix(float(1), smoothstep(0.1, 1.0, depth).mul(0.7).add(0.3), u.crownAO);
  // Sun through the crown (research trees-near/02, item 1): the sun ray's path from this card to the crown
  // ellipsoid's surface, attenuated as a leaf volume, exp(-k L). Cards on the sunny side stay lit, the inside and
  // the far side fall into the crown's own shade: self-shadowing without a shadow map. A few cards catch sunflecks
  // through gaps (aspen stands pass ~30% of the light: trees-near/03). Per card, so it never shimmers.
  u.crownDensity ??= uniform(0.25); // 1/m: ~0.25 leaves ~20% after a 6.5 m crown
  u.leafGlow ??= uniform(1.2); // backlit leaves: forward-scattered sun (light.js transmit)
  const rad3 = vec3(T.crownR, T.crownRy, T.crownR);
  const dS = u.sunDir.div(rad3);
  const qa = dot(dS, dS), qb = dot(toC, dS), qc = dot(toC, toC).sub(1);
  const tExit = max(qb.negate().add(sqrt(max(qb.mul(qb).sub(qa.mul(qc)), 0))).div(qa), 0);
  // (sunflecks only near: beyond ~40-80 m a card is a soft disc, and a lit one read as a bright scale on the crown)
  const fleck = step(0.88, rc(17)).mul(0.6).mul(smoothstep(80, 40, camD));
  const sunT = mix(exp(tExit.mul(u.crownDensity).negate()), float(1), fleck).max(0.08);
  // T5 gust silvering: in a gust, aspen leaves flip to their pale undersides and the flash runs across the crown
  // with the wind. The tree's gust (shared wind field) plus a ripple along the wind decides what share flips.
  const wd2 = vec2(u.windVec.x, u.windVec.y);
  const ripple = sin(dot(local.xz, wd2).mul(0.6).sub(u.time.mul(3.2)).add(rc(16).mul(0.8))).mul(0.18);
  const gustHere = T.w.gust.add(ripple);
  // a smooth share, not a per-card on/off: cards fading through their flip read as a flash running over the crown;
  // the quake no longer shows the underside (it strobed every card at twice the quake rate)
  const flip = smoothstep(rc(15).sub(0.2), rc(15).add(0.2), smoothstep(1.0, 1.45, gustHere).mul(u.leafSilver));
  // the card's frame without the quake (real leaves hang still on it and flutter on their own petioles)
  const r0 = rc(13).mul(6.283);
  const e1s = e1a.mul(cos(r0)).add(e2a.mul(sin(r0))), e2s = e2a.mul(cos(r0)).sub(e1a.mul(sin(r0)));
  const quakeAmp = u.leafFlutter.mul(T.w.speed.div(3).min(2)).mul(smoothstep(60, 20, camD));
  return { local, e1, e2, e1s, e2s, quakeAmp, size, rc, camD, toC, depth, n, ao, sunT, flip };
}

function templateGeometry(verts, index) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3));
  g.setIndex(index);
  return g;
}

export const TREE_COUNTS = { axes: AXES, cards: CARDS, verts: AXES * (SEG + 1) * 2 + CARDS * 4 };

export function createTrees(u) {
  const group = new THREE.Group();
  const recAttr = attributeArray(MAX_TREES, 'vec4');
  const rec = storage(recAttr.value, 'vec4', MAX_TREES).toReadOnly();
  const nearFlagAttr = attributeArray(MAX_TREES, 'float'), nearSlotAttr = attributeArray(NEAR, 'float');
  const nearRec = storage(nearFlagAttr.value, 'float', MAX_TREES).toReadOnly();
  const nearSlots = storage(nearSlotAttr.value, 'float', NEAR).toReadOnly();
  u.nearN ??= uniform(0);
  u.nearLeaves ??= uniform(1);
  u.nearLeafSize ??= uniform(0.085);
  const cBark = color(palette.aspenBark);
  const cLeaf = color(palette.aspenLeaf);
  const cLeafUnder = color(palette.aspenLeafUnder);

  // ---------- wood: trunk, branches, twigs as camera-facing ribbons ----------
  const woodMat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  {
    const T = treeOf(u, rec);
    const vid = vertexIndex.toUint();
    const per = uint((SEG + 1) * 2);
    const a = vid.div(per);
    const k = vid.mod(per);
    const q = float(k.div(uint(2))).div(SEG);
    const side = float(k.mod(uint(2))).mul(2).sub(1);
    const ax = T.axis(a);
    const flare = select(ax.isTrunk, float(1).add(smoothstep(0.08, 0, q).mul(0.6)), float(1));
    const wR = mix(ax.r0, ax.r1, q).mul(flare);
    const p = T.root.add(ax.at(q));
    const rb = ribbon(p, ax.tan(q), wR, side);
    woodMat.positionNode = rb.pos;
    const vN = varying(rb.N);
    const vPos = varying(rb.pos);
    const vAlong = varying(q.mul(select(ax.isTrunk, T.H, float(3))));
    const vSide = varying(side);
    const vTrunk = varying(select(ax.isTrunk, float(1), float(0)));
    const vSeedV = varying(float(T.seed.mod(uint(9973))));
    const vDark = varying(select(T.darkBark, float(1), float(0)));
    woodMat.colorNode = Fn(() => {
      // (rounded: an interpolated varying is off by a few ULP pixel to pixel, which the hashes below blow up into noise)
      const vSeed = floor(vSeedV.add(0.5));
      // T4 bark, for the walk-up: chalky white with a green cast, thin dark horizontal lenticel dashes, the odd dark
      // diamond scar where a branch fell, a rough gray base; detail fades with the pixel footprint (no shimmer)
      // lenticels: one per 7 cm row x third of the girth, rows staggered, each slid within its cell and given its own
      // length (0.15-0.8 of the cell), thickness and darkness (a fixed grid of equal dashes read as print)
      const la = vAlong.div(0.07);
      const row = floor(la);
      const h1 = (k) => fract(sin(dot(vec2(row, floor(vSide.mul(3).add(vSeed).add(fract(sin(row.mul(3.17).add(vSeed)).mul(917.3))))), vec2(12.9898 + k, 78.233 - k))).mul(43758.5453));
      const lc = vSide.mul(3).add(vSeed).add(fract(sin(row.mul(3.17).add(vSeed)).mul(917.3)));
      const loc = vec2(fract(la), fract(lc));
      const dash = step(0.55, h1(0))
        .mul(step(abs(loc.x.sub(mix(0.35, 0.65, h1(1)))), mix(0.05, 0.11, h1(2))))
        .mul(step(abs(loc.y.sub(0.5)), mix(0.15, 0.45, h1(3)))).mul(mix(0.35, 0.75, h1(4)));
      // branch scars: dark eyes (pointed at the sides, round above and below), each its own size, slid within a 0.9 m cell
      const sa = vAlong.div(0.9), sc = vSide.add(vSeed.mul(0.37));
      const scell = floor(vec2(sa, sc));
      const sl = vec2(fract(sa), fract(sc));
      const h2 = (k) => fract(sin(dot(scell, vec2(39.346 + k, 11.135 - k))).mul(24634.6345));
      const sz = mix(0.5, 1.1, h2(1));
      const so = sl.sub(vec2(mix(0.3, 0.7, h2(2)), mix(0.35, 0.65, h2(3))));
      const ew = clamp(abs(so.y).mul(mix(0.5, 0.7, h2(4))).div(sz.mul(0.32)), 0, 1); // 0 at the middle, 1 at the pointed corners
      const scar = step(0.8, h2(0)).mul(step(abs(so.x).mul(6).div(sz.mul(0.32)), pow(float(1).sub(ew), 0.6)))
        .mul(step(ew, 0.999)).mul(mix(0.7, 1, h2(5)));
      const fw = abs(dFdx(la)).add(abs(dFdy(la)));
      const detail = clamp(float(1).sub(fw.mul(1.5)), 0, 1).mul(vTrunk);
      const marks = max(dash, scar.mul(0.85)).mul(detail);
      const tintN = fract(sin(dot(floor(vec2(vAlong.div(0.6), vSeed)), vec2(7.1, 3.3))).mul(9137.13));
      const chalk = mix(cBark, cBark.mul(vec3(0.9, 1.0, 0.86)), tintN.mul(0.6));
      const rough = smoothstep(1.6, 0.0, vAlong).mul(vTrunk);
      // elm and ash: gray-brown furrowed bark, no lenticels (the furrows: dark stripes along the trunk, faded by footprint)
      const furrow = step(0.6, fract(vSide.mul(2.3).add(sin(vAlong.mul(1.7).add(vSeed)).mul(0.15)))).mul(detail).mul(0.35);
      const darkC = vec3(0.2, 0.18, 0.15).mul(mix(0.85, 1.1, tintN)).mul(float(1).sub(furrow));
      const c = mix(mix(chalk.mul(float(1).sub(marks)), darkC, vDark), vec3(0.32, 0.31, 0.28), rough.mul(0.65)).mul(mix(0.7, 1.0, vTrunk));
      // in the crowns' shadow and under the sky they hide, as the ground there (treeshadow.js): fully lit, a closed
      // stand's trunks stood as rows of chalk-white poles
      return shade(u, c, normalize(vN).mul(faceDirection), vPos, { hemi: 1, sunMul: u.treeSun(vPos.xz), ambMul: u.treeAmb(vPos.xz) });
    })();
  }
  const wood = new THREE.Mesh(templateGeometry(AXES * (SEG + 1) * 2, stripIndex(AXES, SEG)), woodMat);

  // ---------- leaves: cluster cards along twigs and around the top ----------
  const leafMat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  {
    const T = treeOf(u, rec);
    const vid = vertexIndex.toUint();
    const q = vid.div(uint(4));
    const corner = vid.mod(uint(4));
    const card = cardOf(u, T, q);
    const { local, size } = card;
    // Cards lean toward the camera: n' = normalize(n + K view) keeps every card at least ~0.43 facing (K 1.1), so
    // none is seen edge-on, where its leaves fused into one long dark blade (the sub-pixel blob, foreshortened) and
    // its half-faded silver underside hung as a gray oval (TP1 at 34 m). The map is continuous in the card's normal
    // and the view, so nothing pops; the card frame turns by the smallest rotation (Rodrigues); the shading normal
    // keeps the card's own. cardFace 0 is the old free orientation.
    u.cardFace ??= uniform(1.1);
    const ng = normalize(cross(card.e1, card.e2));
    const vv = normalize(cameraPosition.sub(T.root.add(local)));
    // (only past ~10-30 m: closer, the leaves are resolved and an edge-on card just fades; leaning the big near
    // cards toward the camera cost 1.1 ms inside a bluff, TG2)
    const nb = normalize(ng.add(vv.mul(u.cardFace.mul(smoothstep(10, 30, card.camD)))));
    const rax = cross(ng, nb), rs2 = dot(rax, rax).max(1e-6), rc0 = dot(ng, nb);
    const turn = (x) => x.mul(rc0).add(cross(rax, x)).add(rax.mul(dot(rax, x)).mul(float(1).sub(rc0).div(rs2)));
    const e1 = turn(card.e1), e2 = turn(card.e2);
    const cx = float(corner.mod(uint(2))).mul(2).sub(1);
    const cy = float(corner.div(uint(2))).mul(2).sub(1);
    const pos = T.root.add(local).add(e1.mul(cx.mul(size).mul(0.5))).add(e2.mul(cy.mul(size).mul(0.5)));
    leafMat.positionNode = pos;
    const { toC, depth, n, ao, sunT, flip } = card;
    const vN = varying(n);
    const vNc = varying(normalize(toC)); // the crown's own normal here (blob mode shades by it)
    const vNg = varying(nb); // the card's own (leaned) plane, for the edge-on fade
    const vPos = varying(pos);
    const vUV = varying(vec2(cx, cy));
    const vAO = varying(ao);
    // (the card id, rounded in the fragment: interpolated, it is off by a few ULP pixel to pixel, and the leaf hashes
    // (sin x 43758) blew that into leaves flickering per pixel; the far crowns' lobes did exactly that)
    const vCardV = varying(float(q.mod(uint(9973))));
    const vCard = floor(vCardV.add(0.5));
    const vSunT = varying(sunT);
    const vUnder = varying(flip.mul(0.8));
    // cards of the trees whose real leaves are drawn (near.js below) hand over to them inside ~12-16 m
    // (each card and its own leaves swap whole at the card's own distance in that band: an alpha fade dithered both
    // into gray ghosts)
    const vNearFade = varying(float(1).sub(nearRec.element(instanceIndex).mul(step(card.camD, card.rc(19).mul(4).add(NEAR_R - 4)))));
    // Leaves: two offset, differently rotated grids of leaf ellipses (LG x LG per 1.4 m card), each leaf
    // rotated and jittered, the second layer filling the first one's gaps, so a crown reads as overlapping leaves
    // rather than one regular halftone of dots (nine 38 cm disks read as polka dots, one grid as a dot screen); all
    // inside a ragged round card. The same cost per pixel however many leaves.
    const LG = 9; // leaves per card side: ~9 cm leaves on a 1.4 m card (real aspen blades 3-7 cm: trees-near/03; 17 cm read as cartoon)
    const leafAt = (uv, fw, layer) => {
      const q = layer === 0 ? uv : vec2(uv.x.mul(0.8).sub(uv.y.mul(0.6)), uv.x.mul(0.6).add(uv.y.mul(0.8))).add(0.31);
      const g = q.mul(0.5).add(0.5).mul(LG);
      const id = floor(g), f = fract(g).sub(0.5);
      const h = fract(sin(id.x.mul(12.9898).add(id.y.mul(78.233)).add(vCard.mul(0.731)).add(layer * 3.17)).mul(43758.5453));
      const h2 = fract(h.mul(97.13).add(0.31));
      const a = h2.mul(6.283), ca = cos(a), sa = sin(a);
      const jit = vec2(h.sub(0.5), h2.sub(0.5)).mul(0.3);
      const j = f.sub(jit);
      const r = vec2(j.x.mul(ca).add(j.y.mul(sa)), j.y.mul(ca).sub(j.x.mul(sa)));
      // a leaf: rounder at the stem end, pointed at the tip (aspen leaves are round-ovate with a short point)
      const e = length(vec2(r.x.div(mix(0.42, 0.5, smoothstep(-0.4, 0.3, r.y))), r.y.div(0.4)));
      const fe = fw.mul(LG * 2.4);
      // fewer leaves toward the card's rim (by the leaf's own center), so a card's round outline dissolves into
      // scattered leaves instead of reading as a plate
      const qc = id.add(0.5).add(jit).div(LG / 2).sub(1).sub(layer === 0 ? 0 : 0.31); // the leaf's center (layer two: rotated)
      const rim = smoothstep(1.0, 0.35, length(qc));
      const m = smoothstep(float(1).add(fe), float(1).sub(fe), e).mul(step(h, rim.mul(layer === 0 ? 0.97 : 0.75)));
      return { m, h, h2 };
    };
    const leafPair = (fw) => {
      const A = leafAt(vUV, fw, 0), B = leafAt(vUV, fw, 1);
      // each leaf hangs at its own angle: a hashed tilt of the card's normal (static per leaf, so no shimmer)
      const hA = mix(vec3(A.h, A.h2, fract(A.h.mul(7.31))), vec3(B.h, B.h2, fract(B.h.mul(7.31))), B.m);
      return { m: max(A.m, B.m), shade: mix(mix(0.82, 1.18, A.h2), mix(0.72, 1.08, B.h2), B.m), tilt: hA.sub(0.5) }; // layer two sits deeper
    };
    // One pass for color and coverage (the leaf pattern ran twice per pixel as separate color and opacity nodes), and
    // empty pixels leave before any lighting. Edges a pixel wide (alpha to coverage antialiases them; the old hard
    // cutout with alphaTest crawled as the cards moved). When the leaves fall below ~2.5 px the card fades to one soft
    // round blob of the same coverage: a far crown reads as foliage, not glitter. Cards seen edge-on fade out (they
    // drew dark streaks across a crown).
    leafMat.colorNode = Fn(() => {
      const fw = fwidth(vUV.x).add(fwidth(vUV.y)).mul(0.5).max(1e-4);
      const L = leafPair(fw);
      const rag = mix(0.82, 1.0, fract(sin(floor(atan(vUV.y, vUV.x).mul(2.5)).add(vCard)).mul(9631.3)));
      const card = smoothstep(rag.add(fw), rag.sub(fw), length(vUV));
      const m = L.m.mul(card);
      // far away the leaves are sub-pixel: one soft opaque blob (a translucent one dithered as a gray ghost)
      // (lobed by the card's own ragged outline: perfect discs overlapped as fish scales on a bluff at 250 m)
      const blob = smoothstep(0.95, 0.75, length(vUV).div(rag));
      const bw = smoothstep(0.3 / LG, 0.6 / LG, fw);
      const facing = abs(dot(normalize(vNg), normalize(cameraPosition.sub(vPos))));
      const alpha = mix(m, max(blob, m), bw).mul(smoothstep(0.1, 0.16, facing)).mul(vNearFade); // narrow: a wide fade dithered whole cards into gray ghosts
      If(alpha.lessThan(0.02), () => { Discard(); });
      // (a gust's flip is per card; as blobs, a whole flipped disc read as a pale scale, where a real crown's flipped
      // leaves average out: weaker there)
      const c0 = mix(cLeaf, cLeafUnder.mul(1.15), vUnder.mul(mix(float(0.75), float(0.3), bw))).mul(vAO).mul(L.shade); // leaf to leaf
      // the tilt fades with the leaves themselves (sub-pixel leaves must not sparkle)
      const tilt = L.tilt.mul(1.1).mul(float(1).sub(smoothstep(0.2 / LG, 0.5 / LG, fw)));
      // as blobs, the cards shade by the crown's normal more than their own: each disc lit its own way read as scales
      const nB = normalize(mix(normalize(vN).mul(faceDirection), normalize(vNc), bw.mul(0.6)));
      return vec4(shade(u, c0, normalize(nB.add(tilt)), vPos, { translucent: 0.45, sunMul: vSunT, transmit: u.leafGlow, hemi: 1 }), alpha);
    })();
    leafMat.alphaTest = 0;
    leafMat.alphaToCoverage = true;
  }
  const leaves = new THREE.Mesh(templateGeometry(CARDS * 4, quadIndex(CARDS)), leafMat);

  // ---------- real leaves on the nearest trees ----------
  // Each leaf sits on its card's frame (so it rides the card's sway and quake) but at its own depth in the card's
  // cluster and its own tilt and spin: true 3D foliage with parallax, where a card is one painted plane. Only the
  // trees in a near slot run any of it (If): the rest of the instances leave at once.
  const nearMat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  {
    const inst = instanceIndex;
    const slot = inst.div(uint(CARDS * LPC)), rem = inst.mod(uint(CARDS * LPC));
    const q = rem.div(uint(LPC)), j = rem.mod(uint(LPC));
    const corner = vertexIndex.toUint().mod(uint(4));
    const cx = float(corner.mod(uint(2))).mul(2).sub(1), cy = float(corner.div(uint(2))).mul(2).sub(1);
    const live = float(slot).lessThan(u.nearN).and(u.nearLeaves.greaterThan(0.5));
    const vNl = varyingProperty('vec3', 'vNearN'), vPl = varyingProperty('vec3', 'vNearP');
    const vAOl = varyingProperty('float', 'vNearAO'), vSunl = varyingProperty('float', 'vNearSun');
    const vFl = varyingProperty('float', 'vNearFade'), vUnl = varyingProperty('float', 'vNearUnder'), vHl = varyingProperty('float', 'vNearH');
    nearMat.positionNode = Fn(() => {
      const out = vec3(0, -1e5, 0).toVar();
      If(live, () => {
        const T = treeOf(u, rec, uint(nearSlots.element(slot)));
        const card = cardOf(u, T, q);
        const hl = (k) => toUnit(mix32(T.seed.add(q.mul(uint(0x8da6b343))).add(j.mul(uint(0x9e3779b1))).add(uint(k))));
        const cn = normalize(cross(card.e1s, card.e2s));
        // on the card's disc (its still frame), spread through a cluster ~0.4 card-sizes deep
        const rr = sqrt(hl(1)).mul(0.6).mul(card.size), aa = hl(2).mul(6.283);
        const lp = card.local.add(card.e1s.mul(cos(aa).mul(rr))).add(card.e2s.mul(sin(aa).mul(rr)))
          .add(cn.mul(hl(3).sub(0.5).mul(0.4).mul(card.size)));
        // its own hang: the card's normal tilted by up to ~55 deg, any spin
        const nl = normalize(cn.add(vec3(hl(4).sub(0.5), hl(5).sub(0.5), hl(6).sub(0.5)).mul(1.6)));
        const t1a = normalize(cross(nl, normalize(vec3(hl(7).sub(0.5), 0.6, hl(8).sub(0.5)))));
        const t2a = cross(nl, t1a);
        // aspen quake: the blade twists about its own petiole axis (t2), in place, at the card's quake rate and size
        const tw = sin(u.time.mul(u.leafFlutterHz.mul(mix(0.8, 1.25, hl(11)))).mul(Math.PI * 2).add(hl(12).mul(6.283))).mul(card.quakeAmp).mul(2.5);
        const t1 = t1a.mul(cos(tw)).add(nl.mul(sin(tw))), t2 = t2a;
        const ls = u.nearLeafSize.mul(mix(0.8, 1.25, hl(9)));
        const pos = T.root.add(lp).add(t1.mul(cx.mul(ls).mul(0.5))).add(t2.mul(cy.mul(ls).mul(0.62)));
        out.assign(pos);
        vNl.assign(normalize(mix(nl, normalize(card.toC), u.crownNormals.mul(0.7))));
        vPl.assign(pos); vAOl.assign(card.ao); vSunl.assign(card.sunT); vUnl.assign(card.flip.mul(0.8));
        vFl.assign(step(card.camD, card.rc(19).mul(4).add(NEAR_R - 4))); vHl.assign(hl(10));
      });
      return out;
    })();
    const vLUV = varying(vec2(cx, cy));
    nearMat.colorNode = Fn(() => {
      // an aspen blade: round-ovate with a short point (trees-near/03), edges a pixel wide for alpha to coverage
      const uv = vLUV;
      const w = mix(float(0.88), float(1), smoothstep(-0.5, 0.4, uv.y));
      const e = length(vec2(uv.x.div(w), uv.y.add(uv.x.mul(uv.x).mul(0.25).mul(step(0, uv.y)))));
      const fw = fwidth(e).max(1e-4);
      const alpha = smoothstep(float(1).add(fw), float(1).sub(fw), e).mul(vFl);
      If(alpha.lessThan(0.02), () => { Discard(); });
      const c0 = mix(cLeaf, cLeafUnder.mul(1.15), vUnl.mul(0.75)).mul(vAOl).mul(mix(0.78, 1.2, vHl))
        .mul(float(1).sub(smoothstep(0.75, 1, e).mul(0.15))); // a darker rim
      return vec4(shade(u, c0, normalize(vNl).mul(faceDirection), vPl, { translucent: 0.45, sunMul: vSunl, transmit: u.leafGlow, hemi: 1 }), alpha);
    })();
    nearMat.alphaToCoverage = true;
  }
  const nearLeaves = new THREE.Mesh(templateGeometry(4, quadIndex(1)), nearMat);
  // sprigs: SPR thin twigs per near card, from the card's attachment out through its leaf cluster, so the real leaves
  // hang on something (they floated in the sparse outer crown); camera-facing ribbons, tapered, bark-dark
  const SPR = 4;
  const sprigMat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  {
    const inst = instanceIndex;
    const slot = inst.div(uint(CARDS * SPR)), rem = inst.mod(uint(CARDS * SPR));
    const q = rem.div(uint(SPR)), k = rem.mod(uint(SPR));
    const vid = vertexIndex.toUint().mod(uint(4));
    const along = float(vid.div(uint(2))), side = float(vid.mod(uint(2))).mul(2).sub(1);
    const live = float(slot).lessThan(u.nearN).and(u.nearLeaves.greaterThan(0.5));
    const vSp = varyingProperty('vec3', 'vSprigP'), vSf = varyingProperty('float', 'vSprigFade');
    sprigMat.positionNode = Fn(() => {
      const out = vec3(0, -1e5, 0).toVar();
      If(live, () => {
        const T = treeOf(u, rec, uint(nearSlots.element(slot)));
        const card = cardOf(u, T, q);
        const hs = (j) => toUnit(mix32(T.seed.add(q.mul(uint(0x8da6b343))).add(k.mul(uint(0x27d4eb2d))).add(uint(j))));
        const aa = hs(1).mul(6.283);
        const dir = normalize(card.e1s.mul(cos(aa)).add(card.e2s.mul(sin(aa))).add(vec3(0, -0.15, 0)));
        const a0 = T.root.add(card.local).sub(dir.mul(card.size.mul(0.15)));
        const p = a0.add(dir.mul(card.size.mul(mix(0.45, 0.65, hs(2))).mul(along)));
        const perp = normalize(cross(dir, cameraPosition.sub(p)));
        const w = mix(float(0.006), float(0.002), along); // ~1.2 cm at the base, tapering
        const pos = p.add(perp.mul(side.mul(w)));
        out.assign(pos); vSp.assign(pos); vSf.assign(step(card.camD, card.rc(19).mul(4).add(NEAR_R - 4)));
      });
      return out;
    })();
    sprigMat.colorNode = Fn(() => {
      If(vSf.lessThan(0.5), () => { Discard(); });
      return shade(u, vec3(0.16, 0.15, 0.12), normalize(cameraPosition.sub(vSp)), vSp, { hemi: 1 });
    })();
  }
  const sprigs = new THREE.Mesh(templateGeometry(4, quadIndex(1)), sprigMat);
  sprigs.name = 'aspen-near-sprigs';
  sprigs.frustumCulled = false;
  sprigs.count = NEAR * CARDS * SPR;
  group.add(sprigs);
  nearLeaves.name = 'aspen-near-leaves';
  nearLeaves.frustumCulled = false;
  nearLeaves.count = NEAR * CARDS * LPC;
  group.add(nearLeaves);
  // the nearest trees within NEAR_R (by their crown's distance), every frame: slots for the real leaves, flags so
  // their cards hand over
  let nearPrev = [];
  function updateNear(camera, p) {
    const a = recAttr.value.array, flags = nearFlagAttr.value.array, slots = nearSlotAttr.value.array;
    const n = wood.count, cand = [];
    const on = (p.nearLeaves ?? 1) > 0 && p.trees > 0.5;
    const cx = camera.position.x, cz = camera.position.z, R = NEAR_R + 2.5;
    if (on) for (let i = 0; i < n; i++) {
      const dx = a[i * 4] - cx; if (dx > R || dx < -R) continue;
      const dz = a[i * 4 + 2] - cz; if (dz > R || dz < -R) continue;
      const d = Math.hypot(dx, dz) - 2.5;
      if (d < NEAR_R) cand.push([d, i]);
    }
    cand.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    const next = cand.slice(0, NEAR).map((c) => c[1]);
    // upload only when the set changes (the flags are a 16 KB buffer: every frame cost ~2 ms of CPU in a belt view)
    if (next.length !== nearPrev.length || next.some((i, k) => i !== nearPrev[k])) {
      for (const i of nearPrev) flags[i] = 0;
      next.forEach((i, k) => { flags[i] = 1; slots[k] = i; });
      nearFlagAttr.value.needsUpdate = true; nearSlotAttr.value.needsUpdate = true;
      nearPrev = next;
    }
    u.nearN.value = nearPrev.length;
    edge.near = nearPrev.length; edge.nearCand = cand.length; edge.nearRecs = n;
    u.nearLeaves.value = on ? 1 : 0;
    u.nearLeafSize.value = p.nearLeafSize ?? 0.085;
    nearLeaves.visible = sprigs.visible = nearPrev.length > 0;
  }

  wood.name = 'aspen-wood'; leaves.name = 'aspen-leaves';
  for (const m of [wood, leaves]) { m.frustumCulled = false; m.count = 0; group.add(m); }

  let layoutKey = '';
  let groundYfn = null;
  function apply(p, groundY) {
    group.visible = p.trees > 0.5;
    groundYfn = groundY;
    if (p.treeLayout < 0.5) return; // the bluff edge band (follow) owns the records
    // T1 layouts: one tree at the origin, or a row of 10 (contact sheet); seeds from treeSeed
    const n = p.treeLayout < 1.5 ? 1 : 10;
    const key = `${n}|${p.treeSeed}|${p.seed}|${p.hillAmp}|${p.hillWavelength}|${p.road}`;
    if (key !== layoutKey) {
      layoutKey = key;
      const a = recAttr.value.array;
      for (let i = 0; i < n; i++) {
        const x = n === 1 ? 0 : (i - 4.5) * 18;
        a[i * 4] = x; a[i * 4 + 1] = groundY(x, 0); a[i * 4 + 2] = 0;
        a[i * 4 + 3] = ((p.treeSeed * 7919 + i * 104729 + 1) % 16777216); // exact in f32
      }
      recAttr.value.needsUpdate = true;
    }
    wood.count = leaves.count = n;
    wood.visible = leaves.visible = n > 0;
  }
  // T3: real aspens in the edge band of the bluffs near the camera (docs/research/trees/SYNTHESIS.md: interior trunks
  // hide behind the edge trees and the shell, so only rows just inside the outline are built). Rows sit 1.5 m and
  // 5.5 m inside, trees ~3.5 m apart with jitter; each tree's height is the shell's profile at its inset times
  // 0.9-1.15, so the crowns meet the shell's surface and break its silhouette. CPU records, refreshed when the
  // camera crosses a 25 m cell; the shell alone carries bluffs beyond treeRange.
  const edge = { n: 0 };
  // (the near set is picked after the records are rebuilt for this camera: picked before, it saw the last place's trees)
  function follow(camera, p, bluffList) { followRecords(camera, p, bluffList); updateNear(camera, p); }
  function followRecords(camera, p, bluffList) {
    if (p.treeLayout >= 0.5 || p.trees < 0.5) return;
    const R = p.treeRange;
    const cx = Math.round(camera.position.x / 25) * 25, cz = Math.round(camera.position.z / 25) * 25;
    const key = ['edge', cx, cz, R, p.seed, bluffList.length, bluffList[0]?.id, p.bluffEdgeHeight, p.treeSpacing,
      p.hillAmp, p.hillWavelength, p.valley, p.valleyZ, p.valleyDepth, p.valleyWidth, p.valleyFloor, p.farmyards, p.farmDensity].join('|');
    if (key === layoutKey) return;
    layoutKey = key;
    const a = recAttr.value.array;
    let n = 0;
    const hash = (x) => { let h = Math.imul(x ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    for (const b of bluffList) {
      const far = Math.hypot(b.cx - cx, b.cz - cz) - b.R * b.aspect;
      if (far > R) continue;
      const c = Math.cos(b.rot), s = Math.sin(b.rot);
      const perim = 2 * Math.PI * b.R * Math.sqrt((1 + b.aspect * b.aspect) / 2);
      for (let row = 0; row < 2; row++) {
        const inset = 1.5 + row * 4;
        const count = Math.floor(perim / p.treeSpacing);
        for (let i = 0; i < count && n < MAX_TREES; i++) {
          const k = b.id * 7919 + row * 104729 + i;
          const th = ((i + 0.35 + 0.3 * hash(k)) / count) * Math.PI * 2;
          const e = edgeCpu(b.id, th);
          const rr = Math.max(e - (inset + (hash(k + 11) - 0.5) * 1.5) / b.R, 0.05);
          const lx = Math.cos(th) * rr * b.R * b.aspect, lz = Math.sin(th) * rr * b.R;
          const x = b.cx + lx * c - lz * s, z = b.cz + lx * s + lz * c;
          if (Math.hypot(x - camera.position.x, z - camera.position.z) > R) continue;
          const din = Math.max(e * b.R - rr * b.R, 0);
          const t = Math.min(Math.max(din / (0.6 * b.R), 0), 1);
          const prof = p.bluffEdgeHeight + (1 - p.bluffEdgeHeight) * t * t * (3 - 2 * t);
          const H = Math.min(b.H * prof * (0.9 + 0.25 * hash(k + 23)), 63);
          const seed = (k * 2654435761 >>> 0) % 65536;
          a[n * 4] = x; a[n * 4 + 1] = groundYfn ? groundYfn(x, z) : 0; a[n * 4 + 2] = z;
          a[n * 4 + 3] = seed + Math.max(H / 64, 0.002);
          n++;
        }
      }
    }
    // field shelterbelts (shelterbelts.js): real trees along the rows of ash and poplar belts near the camera, about
    // 3.5 m apart, staggered; the belt's wall steps down to a low skirt there (caragana and spruce keep their wall)
    if ((p.shelterbelts ?? 1) > 0) {
      for (const b of beltsAt(p, cx, cz, R + 400)) {
        if (b.sp !== 1 && b.sp !== 2) continue;
        // the row's line (c) and the span along it, for north-south and east-west belts alike
        const cc = b.ew ? cz : cx, ca = b.ew ? cx : cz;
        if (Math.abs(b.c - cc) > R) continue;
        const S = BELT_SPECIES[b.sp];
        const z0 = Math.max(b.a0 + 8, ca - R), z1 = Math.min(b.a1 - 8, ca + R);
        for (let k = Math.ceil(z0 / 3.5); k * 3.5 < z1 && n < MAX_TREES; k++) {
          const kk = (b.id + 7 * b.ew) * 104729 + k;
          if (hash(kk + 3) < 0.08) continue; // a missing tree here and there
          const along = k * 3.5 + (hash(kk) - 0.5) * 1.2, off = b.c + (k % 2 ? 1 : -1) * 0.9 + (hash(kk + 1) - 0.5) * 0.8;
          const x = b.ew ? along : off, z = b.ew ? off : along;
          if (Math.hypot(x - camera.position.x, z - camera.position.z) > R) continue;
          const H = Math.min(S.H * (0.8 + 0.35 * hash(kk + 2)), 63);
          const seed = (((kk * 2654435761) >>> 0) % 32768) + (b.sp === 1 ? 32768 : 0); // ash, elm: dark bark (treeOf)
          a[n * 4] = x; a[n * 4 + 1] = groundYfn ? groundYfn(x, z) : 0; a[n * 4 + 2] = z;
          a[n * 4 + 3] = -(seed + Math.max(H / 64, 0.002)); // negative: open-grown (treeOf)
          n++;
        }
      }
    }
    // farmyard shelterbelts: the deciduous row (elm, ash) as open-grown real trees near the camera, at the crowns'
    // places (fartrees.js yardRowTrees; its cards hand over at the same range). Spruce and caragana keep their cards
    if (p.farmyards > 0.5) {
      const RY = R + 170;
      for (let qi = Math.floor((cx - RY) / Q); qi <= Math.floor((cx + RY) / Q); qi++) for (let qj = Math.floor((cz - RY) / Q); qj <= Math.floor((cz + RY) / Q); qj++) {
        const y = yardOfCpu(p, qi, qj);
        if (!y || Math.hypot(y.ox + y.sx * 85 - cx, y.oz + y.sz * 85 - cz) > RY) continue;
        yardRowTrees(y, (x, z, H, w, kind, r) => {
          if (kind !== 1 || n >= MAX_TREES || Math.hypot(x - camera.position.x, z - camera.position.z) > R) return;
          const seed = ((Math.round(x * 7) * 73856093) ^ (Math.round(z * 7) * 19349663)) >>> 0;
          a[n * 4] = x; a[n * 4 + 1] = groundYfn ? groundYfn(x, z) : 0; a[n * 4 + 2] = z;
          a[n * 4 + 3] = -((seed % 32768) + 32768 + Math.max(Math.min(H, 63) / 64, 0.002)); // open-grown, dark bark
          n++;
        });
      }
    }
    // the valley woods (docs/research/valleys/SYNTHESIS.md): real aspens near the camera where the woods mask is high;
    // all of them within 60 m, beyond that only near the woods' edges, where they break the crown layer's silhouette
    // (interior trunks hide under it). Heights 9-13 m, as the far canopy's crown layer.
    const wood0 = n;
    const RW = 140, G = 7;
    if (p.valley > 0.5 && valleyBandCpu(p, cx, cz) < woodsReach(p) + RW) { // wherever the far crowns can stand
      const gx0 = Math.round(camera.position.x / G), gz0 = Math.round(camera.position.z / G);
      for (let i = -RW / G; i <= RW / G && n < MAX_TREES; i++) for (let j = -RW / G; j <= RW / G && n < MAX_TREES; j++) {
        const gi = gx0 + i, gj = gz0 + j;
        const k = (gi * 73856093) ^ (gj * 19349663);
        const x = (gi + (hash(k) - 0.5) * 0.8) * G, z = (gj + (hash(k + 5) - 0.5) * 0.8) * G;
        const dist = Math.hypot(x - camera.position.x, z - camera.position.z);
        if (dist > RW) continue;
        const cv = valleyCoverSmoothCpu(p, x, z);
        // the interior beyond 60 m keeps half of them (the far crowns only start at 140 m; between, the woods were an
        // empty dark layer seen from the valley wall)
        if (cv.woods < 0.5 || (dist > 60 && cv.woods > 0.85 && hash(k + 13) > 0.5)) continue;
        if (p.road > 0.5 && roadClearCpu(p, x, z) < p.fieldEdge) continue;
        if (gridRoadCpu(p, x, z) < 14) continue;
        const H = 9 + 4 * hash(k + 9);
        const seed = ((k * 2654435761) >>> 0) % 65536;
        a[n * 4] = x; a[n * 4 + 1] = groundYfn ? groundYfn(x, z) : 0; a[n * 4 + 2] = z;
        a[n * 4 + 3] = seed + Math.max(H / 64, 0.002);
        n++;
      }
    }
    edge.woods = n - wood0;
    recAttr.value.needsUpdate = true;
    edge.n = n;
    wood.count = leaves.count = n;
    wood.visible = leaves.visible = n > 0;
  }
  function dispose() { for (const m of [wood, leaves, nearLeaves, sprigs]) { m.geometry.dispose(); m.material.dispose(); } }
  return { group, apply, follow, dispose, counts: TREE_COUNTS, edge };
}

function stripIndex(axes, seg) {
  const idx = [];
  for (let a = 0; a < axes; a++) {
    const b = a * (seg + 1) * 2;
    for (let s = 0; s < seg; s++) { const i = b + s * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
  }
  return idx;
}
function quadIndex(quads) {
  const idx = [];
  for (let q = 0; q < quads; q++) { const i = q * 4; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
  return idx;
}
