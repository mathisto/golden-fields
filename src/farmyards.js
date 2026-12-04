// Farmyards (docs/research/landcover/02-farmyards-lines.md): the lived-in prairie. One yard on ~1 quarter in 10
// (landcover.js yardOfCpu), a 170 m lot in a corner of the quarter:
//   shelterbelt  three rows along the lot's two outer sides, 5 m apart (PFRA farmstead rules): spruce 18 m outside,
//                a deciduous row (poplar, elm, maple) 14 m, caragana 4.5 m inside; lumpy tops from noise
//   bins         a row of 4-7 galvanized hopper bins (18-27 ft, roof 30-35 deg), one or two big flat-bottom bins
//   buildings    a house, a quonset (arch shed, galvanized), a colored machine shed
// A kit of instanced shapes (box, gable roof, lathe bin, half-cylinder, hedge), each placed from CPU records
// refreshed when the camera crosses a 200 m cell. Everything sits on the ground field.
import * as THREE from 'three/webgpu';
import {
  float, vec3, sin, cos, normalize, normalLocal, instanceIndex, varying, attributeArray, storage,
  Fn, positionWorld, cameraPosition, dot, max, pow, reflect, mix, smoothstep, select, int, vec2, positionGeometry, step,
  abs, floor, hash, uint, dFdx, dFdy, clamp, min, sign, array, faceDirection, length, If, vertexIndex, asin, atan, acos, cross,
} from 'three/tsl';
import { shade } from './light.js';
import { poolUniforms, poolLight, headLight, addLamps } from './nightpool.js';
import { yardOfCpu, Q, YARD, townCpu, TOWN_SPACING, TOWN_HALF, TOWN_X1 } from './landcover.js';
import { valleyClearCpu } from './valley.js';
import { groundYcpu } from './road.js';
import { gnoiseNode } from './noise-gpu.js';

// a 3 x 5 block font for the elevators' name bands (rows top to bottom, 3 bits each, left bit first); 0 is a space
const GLYPHS = [
  0b010101111101101, 0b110101110101110, 0b011100100100011, 0b110101101101110, 0b111100110100111, 0b011100101101011,
  0b101101111101101, 0b111010010010111, 0b101110100110101, 0b100100100100111, 0b101111111101101, 0b111101101101111,
  0b110101110100100, 0b110101110101101, 0b011100010001110, 0b111010010010010, 0b101101101101111, 0b101101111111101,
  0b101101010010010, 0, 0, 0b111100110100100, 0b110101101101101,
];
// the company names on the crib's track-facing walls (research rail/03, colors SNIPPET): Pioneer orange, the Pool and
// UGG white or silver, the old CPR-red houses Federal, Searle or UGG. Seven letters at most (a 9 m crib), padded
const LETTER = 'ABCDEGHIKLMOPRSTUWY  FN';
const NAMES = ['POOL', 'UGG', 'PIONEER', 'FEDERAL', 'SEARLE'];
const NAME_GLYPHS = NAMES.flatMap((n) => [...n.padEnd(7)].map((c) => (c === ' ' ? 19 : LETTER.indexOf(c))));
import { hash2 } from './noise.js';

const U32 = 4294967296;

function gableGeometry() {
  // a unit prism: base 1 x 1 at y = 0, ridge along x at y = 1
  const g = new THREE.BufferGeometry();
  const v = [
    -0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 1, 0, -0.5, 1, 0, // south slope
    0.5, 0, 0.5, -0.5, 0, 0.5, -0.5, 1, 0, 0.5, 1, 0, // north slope
    -0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5, // soffit: the eaves' underside, seen from the ground
  ];
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setIndex([0, 2, 1, 0, 3, 2, 4, 6, 5, 4, 7, 6, 8, 9, 10, 8, 10, 11]); // wound outward (they faced in: from outside the near slope
  // was culled and the far slope's underside showed behind the walls' flat top)
  g.computeVertexNormals();
  return g;
}
function hipGeometry() {
  // a unit pyramid roof (a foursquare's hip on a square plan): base 1 x 1 at y = 0, apex at y = 1, the soffit under it;
  // flat faces, wound outward like the gable's
  const A = [0, 1, 0], a = [-0.5, 0, -0.5], b = [0.5, 0, -0.5], c = [0.5, 0, 0.5], d = [-0.5, 0, 0.5];
  const v = [a, A, b, b, A, c, c, A, d, d, A, a, a, b, c, a, c, d].flat();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}
// a gambrel (barn) profile across z, unit: steep ~60 deg lower slopes to a knee at 2/3 of the rise, ~25 deg above
// (buildings research 4.3: lower slope ~3.7 m of a ~4.5 m rise on a 10-12 m barn)
const GAMBREL = [[-0.5, 0], [-0.33, 0.667], [0, 1], [0.33, 0.667], [0.5, 0]];
function gambrelGeometry() {
  // four slopes along x (wound outward like the gable's, flat-shaded), the soffit under them
  const v = [];
  for (let i = 0; i < 4; i++) {
    const [z0, y0] = GAMBREL[i], [z1, y1] = GAMBREL[i + 1];
    const a = [-0.5, y0, z0], b = [0.5, y0, z0], c = [0.5, y1, z1], d = [-0.5, y1, z1];
    v.push(a, c, b, a, d, c);
  }
  v.push([-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(), 3));
  g.computeVertexNormals();
  return g;
}
function gambrelEndsGeometry() {
  // the two pentagon end walls under it (x = -0.5 faces -x, x = +0.5 faces +x), fanned from a foot corner
  const P = GAMBREL, v = [];
  for (let i = 1; i < 4; i++) v.push([-0.5, 0, 0.5], [-0.5, P[i][1], P[i][0]], [-0.5, P[i - 1][1], P[i - 1][0]]);
  for (let i = 1; i < 4; i++) v.push([0.5, 0, -0.5], [0.5, P[4 - i][1], P[4 - i][0]], [0.5, P[5 - i][1], P[5 - i][0]]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(), 3));
  g.computeVertexNormals();
  return g;
}
function gableEndsGeometry() {
  // the two end walls under a gable roof (unit, apex at y = 1), wound outward; the roof's ends are open over them
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0.5, -0.5, 0, -0.5, -0.5, 1, 0, 0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 1, 0], 3));
  g.setIndex([0, 2, 1, 3, 5, 4]);
  g.computeVertexNormals();
  return g;
}
function hopperGeometry() {
  // a hopper bin's bottom: an inverted cone from the bin wall (y 1) down to its spout (y 0.2), unit radius (the rim
  // point doubled: a smoothed normal there tilted up and caught the sun as a bright spot under every bin)
  const pts = [[0.001, 0.12], [0.1, 0.12], [0.12, 0.22], [1, 1], [1, 1], [0.001, 1.001]].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, 20);
}
function binGeometry() {
  // unit radius, wall 0..1, a 34 deg roof cone above (lathe profile; its rise is scaled by the radius, not the wall
  // height, in kit()), a dark hopper skirt below the wall. The eave and foot points are doubled so the lathe keeps a
  // crease there (its smoothed normals blended wall into roof: one tone, no eave line)
  const pts = [[0.001, 0], [1, 0], [1, 0], [1, 1], [1, 1], [0.08, 1 + 0.62], [0.001, 1.64]].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, 20);
}

function augerGeometry() {
  // a tube: unit length along +x from 0 to 1, unit radius, capped (kit() tilts it up by its angle): an auger, a
  // spout, a tire
  const g = new THREE.CylinderGeometry(1, 1, 1, 12, 1);
  g.rotateZ(-Math.PI / 2); g.translate(0.5, 0, 0);
  return g;
}

export function createFarmyards(u, groundH) {
  poolUniforms(u);
  const group = new THREE.Group();
  const kinds = {};
  // instanced kit: rec0 (x, y, z, yaw), rec1 (sx, sy, sz, metal), rec2 (r, g, b, lumps)
  function kit(name, geo, cap, { arch = false, roof = false, gable = false, gambrel = false } = {}) {
    // roof: double-sided (under the rake overhang its underside shows), shingles or seams. gable: rec2.w is the eave
    // height under it (not hedge lumps), so wall-height cues (siding phase, windows, foundation, grime) carry on up
    const a0 = attributeArray(cap, 'vec4'), a1 = attributeArray(cap, 'vec4'), a2 = attributeArray(cap, 'vec4');
    const R0 = storage(a0.value, 'vec4', cap).toReadOnly(), R1 = storage(a1.value, 'vec4', cap).toReadOnly();
    const R2 = storage(a2.value, 'vec4', cap).toReadOnly();
    const r0 = R0.element(instanceIndex), r1 = R1.element(instanceIndex), r2 = R2.element(instanceIndex);
    const mat = new THREE.MeshBasicNodeMaterial({ side: roof ? THREE.DoubleSide : THREE.FrontSide });
    // box: rec2.w is the axis its roof's ridge runs along (1: local x, 2: local z, 0: eaves all round), so the walls
    // under the gable ends take no eave shadow
    const lumpsW = gable || roof || name === 'box' ? float(0) : r2.w, eaveH = gable ? r2.w : float(0);
    const ridgeAx = varying(name === 'box' ? r2.w : float(0));
    // a gable end's roof line (unit height at unit z): straight to the apex, or the gambrel's knee
    const lineY = (z) => gambrel ? select(abs(z).lessThan(0.33), float(1).sub(abs(z).mul(1.01)), float(0.5).sub(abs(z)).mul(3.92))
      : float(1).sub(abs(z).mul(2));
    const GLYPH_ARR = array(GLYPHS.map((g) => uint(g)));
    const NAME_ARR = array(NAME_GLYPHS.map((g) => int(g)));
    const yaw = r0.w, c = cos(yaw), s = sin(yaw);
    const rot = (v) => vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s)));
    // a thin box (a leg, post, tie or axle) never under ~0.5 px across, as the tubes: thinner, it broke into dots
    const legMin = name === 'leg' ? length(r0.xyz.sub(cameraPosition)).mul(1.8e-4) : float(0);
    let lp = positionGeometry.mul(name === 'leg' ? max(r1.xyz, legMin) : r1.xyz);
    // a bin's roof cone rises with its radius (a fixed pitch), not its wall height (tall bins wore 44 deg roofs)
    const isBin = name === 'bin'; // (the fragment declares its own name further down: test this out here)
    const binRoof = isBin ? positionGeometry.y.sub(1).max(0) : float(0);
    if (isBin) lp = vec3(lp.x, positionGeometry.y.min(1).mul(r1.y).add(binRoof.mul(r1.x)), lp.z);
    // an auger: rec1 is (length, angle up from the ground, radius); its tube tilted up by the angle
    const isAuger = name === 'auger', ca = cos(r1.y), sa = sin(r1.y);
    // a tube never thinner than ~0.5 px (at 1440 rows, 30 deg): thinner, it fell between MSAA samples and broke into
    // dots past ~500 m; at that width the samples give it a faint unbroken line
    const augerR = isAuger ? max(r1.z, length(r0.xyz.add(rot(vec3(positionGeometry.x.mul(r1.x).mul(ca), positionGeometry.x.mul(r1.x).mul(sa), 0))).sub(cameraPosition)).mul(0.9e-4)) : float(0);
    if (isAuger) lp = vec3(positionGeometry.x.mul(r1.x).mul(ca).sub(positionGeometry.y.mul(augerR).mul(sa)),
      positionGeometry.x.mul(r1.x).mul(sa).add(positionGeometry.y.mul(augerR).mul(ca)), positionGeometry.z.mul(augerR));
    // roof: rec2.w is the overhang; the soffit spans the walls' length only, so the gable ends show no shelf at the eave
    // height (it stuck out under the rake as a gray band across every gable end)
    if (roof) lp = select(vertexIndex.greaterThanEqual(name === 'gambrel' ? 24 : 8), vec3(positionGeometry.x.mul(r1.x.sub(r2.w.mul(2))), lp.y, lp.z), lp);
    // hedges: lumpy tops (crowns) and ragged sides from noise in world space
    const wpre = r0.xyz.add(rot(lp));
    const lump = gnoiseNode(int(7101), wpre.xz.div(4.5)).mul(0.5).add(gnoiseNode(int(7103), wpre.xz.div(1.6)).mul(0.25));
    const top = smoothstep(0.3, 1, positionGeometry.y.add(0.5));
    // crowns: lumps up to ~35% of the height on top; ragged sides (tree crowns stick out of the row by ~1.5 m)
    const side = gnoiseNode(int(7109), wpre.xz.div(3.2).add(positionGeometry.y.mul(2.3))).mul(1.6).mul(lumpsW);
    lp = lp.add(vec3(0, lump.mul(r1.y).mul(0.35).mul(top).mul(lumpsW), positionGeometry.z.sign().mul(side).mul(smoothstep(0.15, 0.5, positionGeometry.y.add(0.5)))));
    // hedges: the row ends round off over its last ~10 m instead of standing as a sheer cut face
    const endM = float(0.5).sub(abs(positionGeometry.x)).mul(r1.x);
    const taper = mix(float(1), smoothstep(0, 10, endM).mul(0.75).add(0.25), lumpsW);
    lp = vec3(lp.x, lp.y.mul(taper), lp.z.mul(mix(float(1), taper, lumpsW)));
    const wp = r0.xyz.add(rot(lp));
    mat.positionNode = wp;
    const vN = varying(normalize(rot(isAuger ? vec3(normalLocal.x.mul(ca).sub(normalLocal.y.mul(sa)), normalLocal.x.mul(sa).add(normalLocal.y.mul(ca)), normalLocal.z) : normalLocal.div(isBin ? select(binRoof.greaterThan(0), vec3(r1.x, r1.x, r1.z), r1.xyz) : r1.xyz))));
    const vNL = varying(normalLocal); // the box's own axes: walls are found and measured in these (a yawed shed swapped them)
    const vCol = varying(r2.xyz), vMetal = varying(r1.w), vHedge = varying(lumpsW), vEave = varying(eaveH);
    // dwellings (metal < 0): windows on the walls, dark glass by day, lamplight at dusk (u.lightsOn)
    const vG = varying(positionGeometry), vS = varying(r1.xyz), vAx = varying(rot(vec3(1, 0, 0))), vPos = varying(r0.xz);
    // a brick chimney (buildings 02 section 3, its own kit so only its pixels pay): US modular running bond (6.77 cm
    // courses, 20.3 cm bricks, 9.5 mm joints raked 6 mm deep). Every term is box-filtered over the pixel's footprint, so
    // the wall keeps its mean tone at any range with no far fade: the joints (each axis on its own), the sun's shadow in
    // each joint under the brick above it and beside the brick on the sun side (its width follows the sun's angle over
    // the wall, as the siding's laps), and each brick's rounded arris bending the normal (an analytic height gradient in
    // Mikkelsen's surface-gradient form, gone once under a pixel). Three tones and a rare dark hard-fired brick, grain,
    // soot under the cap and lime streaks below it; a concrete cap, the flue dark
    function chimneyColor(p, N0) {
      const COURSE = 0.0677, BRICK = 0.203, JOINT = 0.0095, RECESS = 0.006, BEVEL = 0.004, jy = JOINT / COURSE, jx = JOINT / BRICK;
      const cUp = vG.y.mul(vS.y), cAl = vG.x.mul(vS.x).add(vG.z.mul(vS.z));
      const m = (a) => abs(dFdx(a)).add(abs(dFdy(a))).max(1e-5);
      const crs = cUp.div(COURSE), row = floor(crs);
      const brk = cAl.div(BRICK).add(row.mul(0.5)), cell = floor(brk);
      const fwY = m(crs), fwX = m(cAl).div(BRICK), pxM = fwY.mul(COURSE); // (brk jumps half a brick between rows: cAl)
      // the share of the footprint [x - w/2, x + w/2] inside [lo, hi) of every unit period (an exact box filter)
      const I = (x, lo, hi) => floor(x).mul(hi.sub(lo)).add(clamp(x.fract().sub(lo), 0, hi.sub(lo)));
      const band = (x, w, lo, hi) => I(x.add(w.mul(0.5)), lo, hi).sub(I(x.sub(w.mul(0.5)), lo, hi)).div(w);
      const one = float(1), Jy = band(crs, fwY, float(1 - jy), one), Jx = band(brk, fwX, float(1 - jx), one);
      const mortarCov = Jy.add(Jx.mul(one.sub(Jy)));
      // sun shadows in the recess: the bed joint's top under the brick above, the head joint's sun side
      const NLc = normalize(vNL), xFace = abs(NLc.x).greaterThan(abs(NLc.z));
      const alongW = rot(select(xFace, vec3(0, 0, 1), vec3(1, 0, 0)));
      const sIn = dot(N0.xz, u.sunDir.xz).max(0.02), sAl = dot(u.sunDir, alongW);
      const shY = u.sunDir.y.max(0).mul(RECESS / COURSE).div(sIn).min(jy), shX = abs(sAl).mul(RECESS / BRICK).div(sIn).min(jx);
      const Sy = band(crs, fwY, one.sub(shY), one);
      const Sx = select(sAl.greaterThan(0), band(brk, fwX, one.sub(shX), one), band(brk, fwX, float(1 - jx), shX.add(1 - jx)));
      const shadowCov = Sy.add(Sx.mul(one.sub(Jy))).min(1);
      const sunL = max(dot(N0, u.sunDir), 0).mul(u.sunGain).mul(u.clouds.shadow(p)), sunShare = sunL.div(sunL.add(u.ambientGain.mul(0.7)).max(1e-3));
      // the arris: the face drops 3 mm over its outer 4 mm toward the nearest edge
      const fx = brk.fract(), fy = crs.fract();
      const dxL = fx.mul(BRICK), dxR = float(1 - jx).sub(fx).mul(BRICK), dyB = fy.mul(COURSE), dyT = float(1 - jy).sub(fy).mul(COURSE);
      const dX = min(dxL, dxR), dY = min(dyB, dyT), t = clamp(min(dX, dY).div(BEVEL), 0, 1);
      const slope = t.mul(one.sub(t)).mul(6 * 0.003 / BEVEL).mul(one.sub(smoothstep(0.002, 0.006, pxM)));
      const onX = dX.lessThan(dY);
      const g = alongW.mul(select(onX, select(dxL.lessThan(dxR), slope, slope.negate()), float(0)))
        .add(vec3(0, 1, 0).mul(select(onX, float(0), select(dyB.lessThan(dyT), slope, slope.negate()))));
      const Nb = normalize(N0.sub(g.sub(N0.mul(dot(N0, g)))));
      // per brick: tone, tint, the rare dark one; faded to their mean once a course is under ~2 px (they sparkled)
      const vary = one.sub(smoothstep(0.3, 0.8, fwY)), fine = one.sub(smoothstep(0.004, 0.012, pxM));
      const hb = hash(uint(int(cell).mul(73).add(int(row).mul(1291)).add(500)));
      const hb2 = hash(uint(int(cell).mul(131).add(int(row).mul(577)).add(9000)));
      const tone = mix(float(0.97), mix(0.84, 1.14, hb).mul(one.sub(step(hb2, 0.05).mul(0.4))), vary);
      const tint = mix(vec3(1.005, 0.985, 0.97), mix(vec3(1.06, 0.97, 0.9), vec3(0.95, 1.0, 1.04), hb2), vary);
      const grain = gnoiseNode(int(7211), vec2(cAl, cUp).mul(55)).mul(0.07).mul(fine);
      const topD = vS.y.sub(0.1).sub(cUp); // m under the cap
      const wz = gnoiseNode(int(7213), vec2(cAl.mul(3), cUp.mul(1.5))).mul(0.5).add(0.5);
      let brickC = vCol.mul(tint).mul(tone.add(grain));
      brickC = mix(brickC, brickC.mul(0.35).add(vec3(0.02, 0.015, 0.01)), smoothstep(0.5, 0, topD).mul(wz).mul(0.6));
      const eff = smoothstep(0.55, 0.8, gnoiseNode(int(7215), vec2(cAl.mul(9), cUp.mul(0.7))));
      brickC = mix(brickC, vec3(0.5, 0.49, 0.46), eff.mul(0.22).mul(smoothstep(0, 0.5, topD)));
      const mortarC = vec3(0.45, 0.44, 0.41).mul(gnoiseNode(int(7217), vec2(cAl, cUp).mul(30)).mul(0.1).mul(fine).add(0.88)).mul(0.8);
      const wallC = mix(brickC, mortarC, mortarCov).mul(one.sub(shadowCov.mul(sunShare).mul(0.85)));
      const capC = select(N0.y.greaterThan(0.5), select(max(abs(vG.x), abs(vG.z)).lessThan(0.3), vec3(0.03), vec3(0.28, 0.27, 0.25)), vec3(0.28, 0.27, 0.25));
      const isCap = max(step(vS.y.sub(0.1), cUp), step(0.5, N0.y));
      return mix(shade(u, wallC, Nb, p), shade(u, capC, N0, p), isCap);
    }
    const isChim = name === 'chimney'; // (the fragment declares its own name: test it out here)
    mat.colorNode = Fn(() => {
      const p = positionWorld;
      const V = normalize(cameraPosition.sub(p));
      const N0 = normalize(vN).mul(roof ? faceDirection : float(1)); // a roof's underside faces down
      const N = normalize(mix(N0, vec3(0, 1, 0), vHedge.mul(0.5)));
      if (isChim) return chimneyColor(p, N0);
      // hedges: leaf-cluster mottling (sunlit tufts, dark holes) and a darker foot, faded once sub-pixel (they were flat
      // gray-green boxes between the spruce up close)
      const q = vec2(p.x.add(p.z), p.y).div(1.3);
      const fwq = clamp(abs(dFdx(q.x)).add(abs(dFdy(q.x))), 0, 1);
      const tuft = gnoiseNode(int(7141), q).mul(0.6).add(gnoiseNode(int(7143), q.mul(2.6)).mul(0.4)).mul(float(1).sub(fwq));
      const foot = smoothstep(0, 2.5, vG.y.add(0.5).mul(vS.y));
      const cH = vCol.mul(tuft.mul(0.45).add(1)).mul(mix(0.6, 1.1, foot)).mul(vec3(0.95, 1.08, 0.9));
      const cB = select(vHedge.greaterThan(0.5), cH, vCol);
      let col = addLamps(shade(u, cB, N, p, { translucent: vHedge.mul(0.2) }), poolLight(u, p, N), cB); // the yard light on the walls
      // galvanized steel: the sky in the mirror direction, a soft sun sheen. Bin and shed walls are corrugated
      // (~7.6 cm pitch): the normal rocks up and down with the ribs, which smears the sun's highlight into a vertical
      // streak and lines the walls; the ribs fade out before they alias, with a seam at every ~0.8 m ring.
      // A quonset's ribs run over the arch instead: phase along its axis, the normal rocking along it, the whole shell
      // (not the end walls). Bin rings on it lined its flanks and stopped half-way up
      // A machine shed's (metal 0.2-0.4) steel cladding runs up the wall instead: major ribs every 23 cm on 0.91 m
      // panels (horizontal bin rings on it read as siding, jb-a1), the normal rocking sideways
      // (a quonset's end walls are clad like a machine shed's, ribs running up them; they were blank flat gray)
      const NLw = normalize(vNL);
      const capA = arch ? step(0.5, abs(NLw.x)) : float(0);
      const shedM = arch ? capA : step(0.2, vMetal).mul(step(vMetal, 0.4));
      const alongW = select(abs(NLw.x).greaterThan(abs(NLw.z)), vG.z.mul(vS.z), vG.x.mul(vS.x));
      const ribPh = mix(arch ? vG.x.mul(vS.x).div(0.076) : p.y.div(0.076), alongW.div(0.229), shedM);
      const fwR = abs(dFdx(ribPh)).add(abs(dFdy(ribPh)));
      const wall = (arch ? float(1) : isAuger ? float(0) : step(abs(N0.y), 0.6)).mul(step(0.01, vMetal));
      const rib = sin(ribPh.mul(6.2832)).mul(0.45).mul(float(1).sub(smoothstep(0.12, 0.3, fwR))).mul(wall);
      const Nm = normalize(N0.add(mix(arch ? vAx : vec3(0, 1, 0), normalize(vec3(N0.z.negate(), 0, N0.x).add(vec3(1e-4, 0, 0))), shedM).mul(rib)));
      const wallV = arch ? float(0) : wall.mul(float(1).sub(shedM)); // the vertical sun streak is for ringed walls (bins)
      // a bin's roof: ~1 m steel panels lapped on raised radial ribs (a lit and a shaded face each, down the cone),
      // a dark line under the lip where it overhangs the wall, and the fill cap's collar at the peak. The cone was one
      // plain gray from the road
      let NmB = Nm, binDark = float(0);
      if (isBin) {
        const roofF = step(1.002, vG.y);
        const nP = floor(vS.x.mul(6.2832).div(0.95));
        const ph = atan(vG.z, vG.x).div(6.2832).mul(nP);
        const fwP = abs(dFdx(ph)).add(abs(dFdy(ph))).min(1); // (atan's wrap: a one-pixel jump, clamped)
        const dx = ph.add(0.5).fract().sub(0.5);
        const ribR = float(1).sub(smoothstep(0.02, 0.07, abs(dx))).mul(sign(dx)).mul(float(1).sub(smoothstep(0.06, 0.18, fwP))).mul(roofF);
        NmB = normalize(Nm.add(normalize(vec3(N0.z.negate(), 0, N0.x).add(vec3(1e-4, 0, 0))).mul(ribR.mul(0.6))));
        const hM = vG.y.min(1).mul(vS.y); // meters up the wall
        const fwH = abs(dFdx(hM)).add(abs(dFdy(hM))).max(1e-3);
        const lip = clamp(vS.y.sub(hM).sub(0.07).div(fwH).negate().add(0.5), 0, 1).mul(float(1).sub(roofF));
        const cap = step(0.9, vG.y.sub(1).div(0.62)).mul(roofF);
        binDark = max(lip.mul(0.45), cap.mul(0.3));
        // the ladder: two rails 0.44 m apart with rungs every 0.3 m from the foot to the eave, then steps up the roof to
        // the cap, on a side of its own per bin; it stands off the wall, so it reads darker (box-filtered: a ~10% darker
        // strip once the rungs are sub-pixel)
        const cov = (d, w, f) => clamp(min(d.add(w * 0.5), f.mul(0.5)).sub(max(d.sub(w * 0.5), f.mul(-0.5))).div(f), 0, 1);
        const a0 = hash(uint(int(floor(vPos.x)).mul(7919).add(int(floor(vPos.y)).mul(104729)).add(int(31))));
        const rAt = vS.x.mul(float(1).sub(vG.y.sub(1).max(0).div(0.62).mul(0.92)));
        const sL = atan(vG.z, vG.x).div(6.2832).sub(a0).add(0.5).fract().sub(0.5).mul(6.2832).mul(rAt); // m round the bin
        const fwL = abs(dFdx(sL)).add(abs(dFdy(sL))).max(1e-3);
        const upL = hM.add(vG.y.sub(1).max(0).mul(vS.x).div(0.56)); // m up the wall, then along the roof's slope
        const fwU = abs(dFdx(upL)).add(abs(dFdy(upL))).max(1e-3);
        const rails = cov(abs(sL).sub(0.22), 0.04, fwL);
        const rungP = upL.div(0.3).add(0.5).fract().sub(0.5).mul(0.3);
        const rungs = mix(cov(rungP, 0.035, fwU), float(0.12), smoothstep(0.1, 0.3, fwU)).mul(cov(sL, 0.44, fwL));
        const ladder = max(rails, rungs).mul(step(0.4, upL)).mul(step(vG.y, 1.5));
        binDark = max(binDark, ladder.mul(0.5));
        // (the ribs' faces take the sun too, not only the sky: diffuse is shaded with the smooth normal above)
        binDark = binDark.sub(max(dot(NmB, u.sunDir), 0).sub(max(dot(N0, u.sunDir), 0)).mul(0.8).mul(roofF));
      }
      const seamPh = mix(arch ? vG.x.mul(vS.x).div(0.81) : p.y.div(0.81), alongW.div(0.914), shedM);
      const fwS2 = abs(dFdx(seamPh)).add(abs(dFdy(seamPh)));
      const sd = min(seamPh.fract(), float(1).sub(seamPh.fract())); // phase distance to the nearest seam
      const seam = clamp(float(0.02).sub(sd).div(fwS2.max(1e-4)).add(0.5), 0, 1).mul(float(1).sub(smoothstep(0.05, 0.2, fwS2))).mul(wall);
      col = col.mul(float(1).sub(seam.mul(0.25)).mul(float(1).sub(binDark)));
      const R = reflect(V.negate(), NmB);
      // what the steel mirrors: the sky, and below the horizon the lit prairie (a wall seen from the road mirrors the
      // horizon, half of it ground; it mirrored sky at ~20 deg everywhere and every far bin was one pale flat tone)
      const groundR = vec3(0.2, 0.22, 0.12).mul(u.sunGain.mul(u.sunTint).mul(max(u.sunDir.y, 0)).add(u.skyTint.mul(u.ambientGain))).mul(u.exposure);
      const env = (d) => mix(groundR, u.atmo.skyRadiance(normalize(vec3(d.x, max(d.y, 0.02), d.z))).mul(u.skyGain), smoothstep(-0.2, 0.2, d.y)); // (rough steel: the horizon blurs)
      // once a bin's ribs fade (under ~2 px), its wall mirrors their average: each rib tilts the normal up to ~24 deg,
      // so the mirror direction sweeps +-48 deg in elevation (three taps). Resolved ribs mirror their own direction.
      const eR = asin(clamp(R.y, -1, 1)), hR = normalize(vec2(R.x, R.z).add(vec2(1e-5, 0)));
      const sR = smoothstep(0.12, 0.3, fwR).mul(wallV).mul(0.7);
      const tap = (e) => env(vec3(hR.x.mul(cos(e)), sin(e), hR.y.mul(cos(e))));
      const sky = select(sR.greaterThan(0.01), tap(eR).mul(0.3).add(tap(eR.add(sR)).add(tap(eR.sub(sR))).mul(0.35)), env(R));
      const fres = float(0.5).add(float(0.5).mul(pow(float(1).sub(max(dot(N0, V), 0)), 3)));
      // on corrugated walls the ribs spread the reflection up and down: a vertical streak where the sun lines up across
      // the bin, not a round spot
      // the glint keeps its energy at every range (Toksvig; Kaplanyan's geometric specular AA): what a pixel no longer
      // resolves becomes roughness. The ribs' tilt (+-24 deg) once they fade, and the curvature the pixel spans (a far
      // bin's whole round in a few pixels), widen the lobe as m^2 = 2/(s+2) + 2 var, its peak lowered to match. The
      // sharp lobe on a far shed or bin roof broke into popping dots; the bins' vertical streak widens only round the bin
      const ddN = max(dot(dFdx(N0), dFdx(N0)), dot(dFdy(N0), dFdy(N0))).mul(0.5).min(0.18);
      const varRib = smoothstep(0.12, 0.3, fwR).mul(wall).mul(0.45 * 0.45 * 0.5);
      const m2 = float(2 / 42).add(ddN.add(varRib).mul(2)), sG = float(2).div(m2).sub(2);
      const glint = pow(max(dot(R, u.sunDir), 0), sG).mul(2).mul(float(2 / 42).div(m2));
      const m2h = float(2 / 62).add(ddN.mul(2)), sH = float(2).div(m2h).sub(2);
      const hAl = max(dot(normalize(R.xz), normalize(u.sunDir.xz)), 0);
      const sunStreak = pow(hAl, sH).mul(float(2 / 62).div(m2h).sqrt()).mul(smoothstep(0.9, 0.15, abs(R.y.sub(u.sunDir.y)))).mul(1.1);
      const sun = mix(glint, sunStreak, wallV).mul(u.sunTint).mul(isAuger ? 0.25 : 1); // (a weathered auger tube is dull: its glint, a px wide, broke into dots)
      // rust (buildings 02 rank 4): patches on the lowest ring and along the laps, where water sits; painted cladding
      // rusts less. The fine octave fades with the footprint
      const upW = vG.y.min(1).mul(vS.y), rq = vec2(alongW.add(p.y.mul(0.37)).div(0.5), upW.div(1.4)); // stretched down: stains run
      const fwRq = abs(dFdx(rq.x)).add(abs(dFdy(rq.x)));
      const rustN = gnoiseNode(int(7201), rq).mul(0.7).add(gnoiseNode(int(7203), rq.mul(3.1)).mul(0.3).mul(float(1).sub(smoothstep(0.3, 0.8, fwRq))));
      const rust = smoothstep(0.5, 0.85, rustN.add(smoothstep(0.9, 0, upW).mul(0.45)).add(float(1).sub(smoothstep(0, 0.05, sd.mul(0.81))).mul(0.25)))
        .mul(wall).mul(float(1).sub(shedM.mul(0.7))).mul(isAuger ? 0 : 1).mul(step(0.5, vMetal));
      col = mix(col, col.mul(vec3(0.12, 0.065, 0.035).div(vCol.max(0.02))), rust.mul(0.6));
      col = col.add(sky.mul(fres).mul(0.22).add(sun.mul(0.6)).mul(max(vMetal, 0)).mul(float(1).sub(rust.mul(0.85))));
      if (arch) {
        // a quonset, weathered: a grime band along its foot, streaks run down the arch from the rain (thin along the axis,
        // long round the shell), and in each end wall a steel door on a track (two leaves, a center seam, a header and
        // its edges in shadow) with a man door beside it. It was a clean pale tube with blank ends (jq-a0)
        const capW = step(0.5, abs(normalize(vNL).x));
        const zc = vG.z.mul(vS.z), yc = vG.y.mul(vS.y), xc = vG.x.mul(vS.x);
        const fw = (a) => abs(dFdx(a)).add(abs(dFdy(a))).max(1e-3);
        const box = (dz, dy) => clamp(float(0.5).sub(max(dz.div(fw(zc)), dy.div(fw(yc)))), 0, 1);
        const hw = vS.z.mul(0.4), hh = vS.y.mul(0.6);
        const inD = box(abs(zc).sub(hw), yc.sub(hh)).mul(capW);
        const rim = box(abs(zc).sub(hw.add(0.18)), yc.sub(hh.add(0.35))).mul(capW).sub(inD);
        const seamD = box(abs(zc).sub(0.03), yc.sub(hh)).mul(capW);
        const manZ = hw.add(1.1);
        const man = box(abs(abs(zc).sub(manZ)).sub(0.45), yc.sub(2.1)).mul(capW).mul(step(zc, 0));
        col = col.mul(float(1).sub(rim.mul(0.45))).mul(float(1).sub(inD.mul(0.18))).mul(float(1).sub(seamD.mul(0.5)));
        col = mix(col, col.mul(0.55).add(vec3(0.03, 0.035, 0.04)), man);
        const streak = gnoiseNode(int(7181), vec2(xc.div(0.45), yc.div(5))).mul(0.6).add(gnoiseNode(int(7183), vec2(xc.div(2.2), yc.div(9))).mul(0.4));
        col = col.mul(float(1).sub(smoothstep(0.1, 0.6, streak).mul(0.16).mul(float(1).sub(capW))));
        col = col.mul(mix(0.68, 1, smoothstep(0, 0.9, yc)));
      }
      const dwelling = step(vMetal, -0.25).mul(step(-1.5, vMetal)).mul(step(abs(N0.y), 0.5));
      const NL = normalize(vNL);
      const along = select(abs(NL.x).greaterThan(abs(NL.z)), vG.z.mul(vS.z), vG.x.mul(vS.x)); // meters along the wall
      const halfW = select(abs(NL.x).greaterThan(abs(NL.z)), vS.z, vS.x).mul(0.5); // this wall's half length
      const up = vG.y.mul(vS.y).add(vEave); // meters above the wall's foot (a gable starts at its eave)
      // window cells every 3.2 m; on a gable end one is centered under the ridge (two at +-1.6 m never clear a gable)
      const aW = gable ? along.add(1.6) : along, cellW = floor(aW.div(3.2)), cellC = cellW.add(0.5).mul(3.2).sub(gable ? 1.6 : 0);
      // the ground floor's row, and an upper one (3.9-5.1 m) on two-storey walls and up in a steep gable, wherever the
      // roof line is still 0.5 m above it
      // (whole windows: the roof line at the cell's outer edge clears the window's top; per pixel it cut them diagonally)
      const cellTop = gable ? vEave.add(lineY(abs(cellC).add(0.75).div(vS.z)).mul(vS.y)) : vS.y;
      const up2 = step(5.4, cellTop);
      const row2 = step(3.9, up).mul(step(up, 5.1)).mul(up2);
      const rowM = step(1.0, up).mul(step(up, 2.2)).add(row2);
      // whole cells only: a window (and its frame) stays when its cell's center is 1.4 m in from the corner
      const cellIn = step(abs(cellC), halfW.sub(1.4));
      const inWin = step(abs(aW.div(3.2).fract().sub(0.5)), 0.19).mul(rowM).mul(cellIn).mul(float(1).sub(step(vMetal, -1.1).mul(step(-1.3, vMetal))));
      const lit = step(0.35, hash(uint(int(cellW).add(1000)).add(uint(int(vS.x.mul(13).add(vS.z.mul(7)))))));
      // by day: the dark room behind, curtains drawn back at the sides in most windows (a pale band each side), and the
      // sky's reflection, brighter toward the pane's top (the panes were one flat slate gray up close)
      const wxG = aW.div(3.2).fract().sub(0.5);
      const rowB = select(up.greaterThan(3), float(3.9), float(1.0));
      const paneY = up.sub(rowB).div(1.2);
      const hw = hash(uint(int(cellW).add(2000)).add(uint(int(vS.x.mul(17).add(vS.z.mul(5).add(select(up.greaterThan(3), float(50), float(0))))))));
      const curtain = step(0.115, abs(wxG)).mul(step(0.3, hw)).mul(step(0.08, paneY));
      const curtainC = mix(vec3(0.6, 0.56, 0.46), vec3(0.5, 0.55, 0.6), step(0.7, hw)).mul(0.22);
      const room = mix(vec3(0.03, 0.032, 0.035), curtainC, curtain);
      const day = room.add(sky.mul(mix(0.06, 0.16, smoothstep(0, 1, paneY))));
      const glass = mix(day, vec3(1.0, 0.72, 0.4).mul(1.6), u.lightsOn.mul(lit));
      // window trim (white frames ~8 cm), lap siding every ~20 cm (faded once sub-pixel), and a door on one long wall
      const frame = step(abs(aW.div(3.2).fract().sub(0.5)), 0.215).mul(step(0.92, up).mul(step(up, 2.28)).add(step(3.82, up).mul(step(up, 5.18)).mul(up2)).min(1))
        .mul(cellIn).mul(float(1).sub(inWin)).mul(float(1).sub(step(vMetal, -1.1).mul(step(-1.3, vMetal))));
      const fwS = abs(dFdx(up.mul(5))).add(abs(dFdy(up.mul(5))));
      // lap siding (buildings 02 rank 1): 20 cm courses, each board's butt standing ~1.2 cm proud of the one below. A sun
      // that faces the wall draws a shadow line under every butt, t * tan(the sun's angle over the wall) tall, and a thin
      // crevice stays dark in any light. Box-filtered over the footprint, so past ~100 m the lines become the wall's mean
      // tone instead of a moire (the old hard band just faded out)
      const ph = up.mul(5), fwP = fwS.max(1e-4);
      const Nw = normalize(vec3(N0.x, 0, N0.z).add(vec3(1e-4, 0, 0)));
      const sIn = dot(Nw.xz, u.sunDir.xz), ndlW = max(dot(Nw, u.sunDir), 0);
      const shH = select(sIn.greaterThan(0.02), float(0.012).mul(u.sunDir.y.max(0)).div(sIn.max(0.02)), float(0)).add(0.004).min(0.15).div(0.2);
      const bandI = (x) => floor(x).mul(shH).add(clamp(x.fract().sub(float(1).sub(shH)), 0, shH));
      const lapBand = bandI(ph.add(fwP.mul(0.5))).sub(bandI(ph.sub(fwP.mul(0.5)))).div(fwP);
      const sunL = ndlW.mul(u.sunGain).mul(u.clouds.shadow(p)), sunShare = sunL.div(sunL.add(u.ambientGain.mul(0.7)).max(1e-3));
      const lap = lapBand.mul(sunShare.mul(0.7).add(0.3));
      // each board its own tone: a hash per course and per ~4.2 m board, the joints staggered course to course
      const course = floor(ph), boardI = floor(along.div(4.2).add(hash(uint(int(course).add(3000)))));
      const boardT = hash(uint(int(course).mul(131).add(int(boardI)).add(int(vS.x.mul(13).add(vS.z.mul(7)))).add(4000))).sub(0.5)
        .mul(0.08).mul(float(1).sub(smoothstep(0.3, 0.8, fwS)));
      const longWall = select(abs(NL.x).greaterThan(abs(NL.z)), step(vS.x, vS.z), step(vS.z, vS.x)); // its along runs the long way
      const doorAt = floor(max(vS.x, vS.z).mul(0.18).div(3.2).add(0.5)).mul(3.2); // on a gap between two window cells
      // a garage wing (metal -1.2): siding, but no windows or house door; a white sectional door on its front instead
      const garage = step(vMetal, -1.1).mul(step(-1.3, vMetal));
      const door = step(abs(along.sub(doorAt)), 0.48).mul(step(0.55, up)).mul(step(up, 2.6)).mul(longWall).mul(step(0, NL.x.add(NL.z))).mul(float(1).sub(garage)); // over its steps
      const sid = dwelling.mul(float(1).sub(max(inWin, door)));
      col = col.mul(float(1).sub(lap.mul(sid))).mul(boardT.mul(sid).add(1));
      // paint chalks on the walls that face the afternoon sun (south-southwest, as the roofs bleach): paler, grayer
      const chalk = max(dot(Nw.xz, vec2(-0.33, -0.94)), 0).mul(sid);
      col = mix(col, vec3(dot(col, vec3(0.2126, 0.7152, 0.0722))).mul(1.08).add(0.01), chalk.mul(0.25));
      // dirt streaks under each sill, a window's width, ~0.6 m down (the fine lines fade to their mean)
      const sillY = select(up.greaterThan(2.9), float(3.82), float(0.92));
      const underW = step(abs(aW.div(3.2).fract().sub(0.5)), 0.17).mul(cellIn).mul(select(up.greaterThan(2.9), up2, float(1)))
        .mul(step(up, sillY)).mul(smoothstep(sillY.sub(0.7), sillY, up)).mul(float(1).sub(step(vMetal, -1.1).mul(step(-1.3, vMetal))));
      const sA = aW.div(0.15), fwSA = abs(dFdx(sA)).add(abs(dFdy(sA)));
      const drip = mix(smoothstep(0, 0.7, gnoiseNode(int(7191), vec2(sA, up.div(1.5)))), float(0.3), smoothstep(0.3, 0.8, fwSA));
      col = col.mul(float(1).sub(underW.mul(drip).mul(0.14).mul(sid)));
      col = mix(col, col.add(0.12).min(1), frame.mul(dwelling));
      // the door: painted (brown, white, red or green by house), two recessed panels, a brass knob, in a white casing
      // ~8 cm (it was one flat unlit brown slab)
      const hd = hash(uint(int(vS.x.mul(13).add(vS.z.mul(7)).add(3001))));
      const doorC = select(hd.lessThan(0.4), vec3(0.2, 0.12, 0.07), select(hd.lessThan(0.65), vec3(0.75, 0.74, 0.7), select(hd.lessThan(0.85), vec3(0.3, 0.06, 0.05), vec3(0.08, 0.16, 0.1))));
      const dx = along.sub(doorAt), dy = up.sub(0.55);
      const fwD = abs(dFdx(dx)).add(abs(dFdy(dx))).max(1e-3);
      const panel = step(abs(dx), 0.3).mul(step(abs(dy.sub(0.55)), 0.4).add(step(abs(dy.sub(1.45)), 0.4))).mul(float(1).sub(smoothstep(0.02, 0.05, fwD)));
      const casing = step(abs(dx), 0.56).mul(step(0.5, up)).mul(step(up, 2.68)).mul(longWall).mul(step(0, NL.x.add(NL.z))).mul(float(1).sub(garage)).sub(door).max(0);
      const knob = step(length(vec2(dx.sub(0.38), dy.sub(1.0))), 0.035);
      const doorL = shade(u, doorC.mul(float(1).sub(panel.mul(0.25))), N, p);
      col = mix(col, shade(u, vec3(0.8, 0.79, 0.75), N, p), casing.mul(dwelling));
      col = mix(col, mix(doorL, shade(u, vec3(0.55, 0.42, 0.15), N, p).add(sky.mul(0.1)), knob), door.mul(dwelling));
      col = mix(col, glass, inWin.mul(dwelling).mul(float(1).sub(door)));
      // the garage door: 4.9 m (a double) by 2.15, white, four panels with shadowed joints, a dark gap round it
      const gdD = max(abs(along).sub(2.45), up.sub(2.15));
      const gd = step(gdD, 0).mul(step(0.5, NL.z)).mul(garage);
      const joint = step(up.div(0.54).fract(), 0.06).mul(float(1).sub(clamp(fwS.mul(2), 0, 1)));
      col = mix(col, vec3(0.84, 0.84, 0.81).mul(float(1).sub(joint.mul(0.25))), gd.mul(dwelling));
      col = mix(col, col.mul(0.45), step(gdD.abs(), 0.04).mul(step(0.5, NL.z)).mul(garage).mul(dwelling));
      // the window's mullions (a white cross ~5 cm), and the concrete foundation showing under the siding (0.4 m)
      const wx = aW.div(3.2).fract().sub(0.5);
      const mull = step(abs(wx), 0.008).add(step(abs(up.sub(1.6)), 0.03)).add(step(abs(up.sub(4.5)), 0.03)).min(1).mul(inWin);
      col = mix(col, vec3(0.85, 0.85, 0.82), mull.mul(dwelling).mul(float(1).sub(door)).mul(float(1).sub(clamp(fwS.mul(4), 0, 1))));
      // splash grime on the siding's lowest half meter and a faint chalky mottle in world space (no two walls match;
      // the siding was one clean even color down to the foundation)
      const mot = gnoiseNode(int(7161), vec2(p.x.add(p.z).div(3), p.y.div(2.2))).mul(0.5).add(0.5);
      col = col.mul(mix(float(1), mix(0.78, 1, smoothstep(0.4, 1.0, up)).mul(mix(0.95, 1.04, mot)), dwelling.mul(float(1).sub(max(inWin, door)))));
      col = mix(col, vec3(0.28, 0.27, 0.25), step(up, 0.4).mul(dwelling));
      // corner boards (~10 cm, white: buildings research 2), the siding's light carried over to the trim's albedo
      const fwAl = abs(dFdx(along)).add(abs(dFdy(along))).max(1e-4);
      const cornerB = clamp(abs(along).sub(halfW.sub(0.1)).div(fwAl).add(0.5), 0, 1).mul(step(0.4, up));
      col = mix(col, col.div(vCol.max(0.02)).mul(0.8), cornerB.mul(dwelling));
      // elevators (metal < -1.5): weathered board siding with rain streaks, and the painted name band near the top of
      // the walls that face the track (lane 3: town names were painted there; we draw the band, not the letters)
      const elev = step(vMetal, -1.5).mul(step(abs(N0.y), 0.5));
      const fwB = abs(dFdx(along.mul(6.5))).add(abs(dFdy(along.mul(6.5))));
      const board = step(0.85, along.mul(6.5).fract()).mul(float(1).sub(clamp(fwB, 0, 1))).mul(0.18);
      const streak = gnoiseNode(int(7131), vec2(along.mul(1.7), up.mul(0.08))).mul(0.5).add(0.5);
      const weather = mix(float(0.82), float(1.08), streak).mul(float(1).sub(board));
      const nameBand = step(vS.y.sub(5.5), up).mul(step(up, vS.y.sub(3.2))).mul(step(0.5, abs(N0.x))).mul(step(15, vS.y));
      // and a grimy foot (grain dust, splash off the gravel), darkest at the ground, ~3 m up
      col = mix(col, col.mul(weather).mul(mix(0.7, 1, smoothstep(0, 3, up))), elev);
      // old paint, in world space so no two walls match: chalky fade in big patches, dark run-off streaks hanging from
      // the eave, and peeled patches down to gray boards (more toward the foot); the fine ones fade before they alias.
      // The walls were one even color up close
      const wa = p.x.add(p.z);
      const fade = gnoiseNode(int(7151), vec2(wa.div(4), p.y.div(6))).mul(0.5).add(0.5);
      const lum = dot(col, vec3(0.3, 0.55, 0.15));
      col = mix(col, mix(vec3(lum), col, 0.6).mul(1.12).add(0.02), fade.mul(0.45).mul(elev));
      const fwW = abs(dFdx(wa)).add(abs(dFdy(wa)));
      const run = gnoiseNode(int(7153), vec2(wa.mul(1.4), up.mul(0.06))).mul(0.5).add(0.5);
      const runoff = smoothstep(0.45, 0.85, run).mul(smoothstep(vS.y.sub(9), vS.y.sub(0.5), up)).mul(float(1).sub(smoothstep(0.3, 1, fwW)));
      col = col.mul(float(1).sub(runoff.mul(0.3).mul(elev)));
      // (stretched up the boards: paint lets go along the grain and the board edges, in runs, not round blots)
      const pn = gnoiseNode(int(7155), vec2(wa.div(1.4), p.y.div(4.5))).mul(0.7).add(gnoiseNode(int(7157), vec2(wa.div(0.3), p.y.div(0.9))).mul(0.3));
      const peel = smoothstep(0.5, 0.56, pn.add(smoothstep(vS.y.mul(0.6), 0, up).mul(0.25))).mul(float(1).sub(smoothstep(0.15, 0.5, fwW)));
      col = mix(col, shade(u, vec3(0.3, 0.28, 0.25), N, p).mul(weather), peel.mul(elev).mul(float(1).sub(nameBand))); // silvered, weathered board
      // trim: corner boards (~35 cm) at the vertical edges, white on the dark paints, darker on the pale ones
      const NLe = normalize(vNL);
      const halfA = select(abs(NLe.x).greaterThan(abs(NLe.z)), vS.z, vS.x).mul(0.5);
      const fwA2 = abs(dFdx(along)).add(abs(dFdy(along))).max(1e-3);
      const corner = clamp(abs(along).sub(halfA.sub(0.35)).div(fwA2).add(0.5), 0, 1).mul(float(1).sub(smoothstep(0.1, 0.35, fwA2)));
      const trimC = select(dot(vCol, vec3(0.33)).lessThan(0.5), vec3(0.8, 0.79, 0.75), vCol.mul(0.62));
      col = mix(col, shade(u, trimC, N, p).mul(weather), corner.mul(elev));
      // the name band carries the company's name in block capitals from a 3 x 5 font (GLYPHS), 1 m a letter, centered;
      // the company by the paint (NAMES); drawn as letters while one spans a few pixels, then as their average
      const lx = along.mul(sign(NLe.x).negate()).add(halfA) /* left to right as seen from outside */, cell = floor(lx), gxL = lx.fract().sub(0.15).div(0.7);
      const gyL = up.sub(vS.y.sub(5.1)).div(1.5);
      const red = vCol.x.greaterThan(vCol.y.mul(2.2)), orange = vCol.x.greaterThan(vCol.y.mul(1.4)).and(vCol.y.greaterThan(vCol.z.mul(1.8)));
      const pickN = hash(uint(int(vCol.x.mul(997).add(vCol.y.mul(631))).add(20011)));
      const name = select(orange, int(2), select(red, select(pickN.lessThan(0.4), int(3), select(pickN.lessThan(0.75), int(4), int(1))), select(pickN.lessThan(0.6), int(0), int(1))));
      const len = select(name.equal(int(0)), int(4), select(name.equal(int(1)), int(3), select(name.equal(int(4)), int(6), int(7))));
      const slot = int(cell).sub(int(floor(halfA.mul(2))).sub(len).div(2));
      const inGlyph = step(0, gxL).mul(step(gxL, 0.999)).mul(step(0, gyL)).mul(step(gyL, 0.999)).mul(step(0, float(slot))).mul(step(float(slot), float(len.sub(1))));
      const gi = NAME_ARR.element(name.mul(7).add(slot.clamp(0, 6)));
      const bi = int(4).sub(int(floor(gyL.mul(5)))).mul(3).add(int(floor(gxL.mul(3)))).clamp(0, 14);
      const bitOn = float(GLYPH_ARR.element(gi).shiftRight(uint(int(14).sub(bi))).bitAnd(uint(1)));
      const fwL = abs(dFdx(lx)).add(abs(dFdy(lx)));
      const ink = mix(bitOn, float(0.35), smoothstep(0.08, 0.25, fwL)).mul(inGlyph);
      const bandC = mix(shade(u, vec3(0.86, 0.85, 0.8), N, p), shade(u, vec3(0.12, 0.11, 0.1), N, p), ink);
      col = mix(col, bandC, nameBand.mul(elev).mul(0.85));
      // the cupola's window (one per face) and the driveway's doors at both ends (trucks drive through along z)
      const cupola = step(vS.y, 6).mul(step(max(vS.x, vS.z), 6));
      const cWin = step(abs(along), 0.6).mul(step(abs(up.sub(2.6)), 0.7)).mul(cupola);
      const drive = step(vS.y, 6).mul(step(6, max(vS.x, vS.z))).mul(step(0.5, abs(N0.z))).mul(step(-2.5, vMetal));
      const dDoor2 = step(abs(along), 1.8).mul(step(up, 4.2)).mul(drive);
      col = mix(col, vec3(0.04, 0.04, 0.045), max(cWin, dDoor2).mul(elev));
      // an abandoned house (metal -3): its boards weathered as above, the window holes and the door black
      col = mix(col, vec3(0.025, 0.024, 0.022), max(inWin, door).mul(step(vMetal, -2.5)).mul(elev));
      if (gambrel) { // a barn's hay-loft door high in each end, white-framed
        const loft = step(abs(along), 1.0).mul(step(abs(up.sub(7.0)), 0.85));
        const loftF = step(abs(along), 1.15).mul(step(abs(up.sub(7.0)), 1.0)).sub(loft);
        col = mix(col, shade(u, vec3(0.8, 0.79, 0.75), N, p), loftF.mul(elev));
        col = mix(col, vec3(0.05, 0.045, 0.04), loft.mul(elev));
      }
      // the cues that make a building read from the road at 300 m: the eave's shadow along the top of every wall (houses
      // and sheds), and on a machine shed (metal 0.3) a big sliding door on each long wall, its edges in shadow, with a
      // grimy splash band along the foot. The shed was a featureless box, both walls the same flat value
      const anyWall = step(abs(N0.y), 0.5).mul(step(vMetal, 0.5)).mul(float(1).sub(vHedge)); // (elevators too: a crisp box without it)
      const fwU = abs(dFdx(up)).add(abs(dFdy(up))).max(1e-3);
      const topDist = gable ? lineY(vG.z).sub(vG.y).mul(vS.y) : vS.y.sub(vG.y.mul(vS.y)); // to the roof line
      const eave = clamp(float(0.45).sub(topDist).div(fwU).add(0.5), 0, 1);
      const NLx = abs(normalize(vNL).x).greaterThan(abs(normalize(vNL).z));
      const endWall = select(NLx, step(0.5, ridgeAx).mul(step(ridgeAx, 1.5)), step(1.5, ridgeAx));
      col = col.mul(float(1).sub(eave.mul(anyWall).mul(0.35).mul(float(1).sub(endWall))));
      const shed = step(0.2, vMetal).mul(step(vMetal, 0.4)).mul(step(abs(N0.y), 0.5));
      const halfL = max(vS.x, vS.z).mul(0.5);
      const fwA = abs(dFdx(along)).add(abs(dFdy(along))).max(1e-3);
      const dDoor = max(abs(along).sub(halfL.mul(0.36)).div(fwA), up.sub(vS.y.mul(0.82)).div(fwU)); // < 0 inside the door
      const inDoor = clamp(float(0.5).sub(dDoor), 0, 1).mul(longWall);
      const doorEdge = clamp(float(1).sub(abs(dDoor).div(2.5)), 0, 1).mul(longWall); // a few pixels of shadow round it
      col = mix(col, col.mul(0.78), inDoor.mul(shed));
      col = col.mul(float(1).sub(doorEdge.mul(shed).mul(0.5)));
      col = col.mul(mix(float(1), mix(0.72, 1, smoothstep(0, 0.7, up)), shed));
      // its trim in a contrasting color (white on a colored shed; red, green or charcoal on a white or gray one): corner
      // trim up each end of a wall, a base trim along the foot, an eave and rake trim under the roof
      const th = hash(uint(int(floor(vPos.x)).mul(7919).add(int(floor(vPos.y)).mul(104729)).add(int(77))));
      const trimS = select(dot(vCol, vec3(0.3, 0.59, 0.11)).greaterThan(0.5),
        select(th.lessThan(0.4), vec3(0.4, 0.07, 0.05), select(th.lessThan(0.7), vec3(0.1, 0.22, 0.12), vec3(0.08, 0.08, 0.085))), vec3(0.82, 0.82, 0.8));
      const cornerT = clamp(abs(along).sub(halfW.sub(0.2)).div(fwA).add(0.5), 0, 1);
      const baseT = clamp(float(0.18).sub(up).div(fwU).add(0.5), 0, 1);
      const eaveT = clamp(float(0.28).sub(topDist).div(fwU).add(0.5), 0, 1).mul(float(1).sub(endWall));
      col = mix(col, shade(u, trimS, N0, p), max(max(cornerT, baseT), eaveT).mul(shed));
      if (roof) {
        // asphalt shingles (metal 0): 14.3 cm courses measured along the slope (metric 3-tab exposure; buildings
        // research 3.1), each butt edge's shadow on the course below, 33 cm tabs staggered half a tab per course, each tab
        // its own shade; a ridge cap. Steel (shed roofs): standing seams every 0.9 m down the slope. The fine work fades
        // before it aliases; weathering mottle in world space stays. (The courses were 6 cm of height, so a 45 deg roof
        // got 8.5 cm ones.) A face sloping toward the roof's x (the hip's ends) runs its tabs along z
        const slope = step(0.15, N0.y).mul(step(N0.y, 0.97)); // the top faces only, not the rake's underside
        const xFace = abs(normalize(vNL).x).greaterThan(abs(normalize(vNL).z));
        const ax = select(xFace, vG.z.mul(vS.z), vG.x.mul(vS.x));
        const hs = select(xFace, vS.x, vS.z).mul(0.5);
        const sinP = vS.y.div(hs.mul(hs).add(vS.y.mul(vS.y)).sqrt());
        const cP = up.div(sinP.mul(0.143)), fwC = abs(dFdx(cP)).add(abs(dFdy(cP)));
        const course = floor(cP), tP = ax.div(0.33).add(course.mul(0.5)), tab = floor(tP);
        const fine = float(1).sub(smoothstep(0.3, 0.7, fwC));
        const tone = hash(uint(int(tab).add(int(course).mul(977)).add(int(5000)))).sub(0.5).mul(0.22);
        const butt = smoothstep(0.7, 1, cP.fract()).mul(0.4);
        const key = step(0.93, tP.fract()).mul(0.3);
        const shingle = float(1).add(tone).mul(float(1).sub(butt)).mul(float(1).sub(key));
        const sP = ax.div(0.9), fwP = abs(dFdx(sP)).add(abs(dFdy(sP)));
        const seam = step(0.94, sP.fract()).mul(float(1).sub(smoothstep(0.2, 0.5, fwP))).mul(0.3);
        const steel = step(0.25, vMetal);
        const pat = mix(mix(float(1), shingle, fine), float(1).sub(seam), steel);
        const ridge = step(vS.y.sub(0.14), up).mul(float(1).sub(steel)).mul(0.25);
        const mottle = gnoiseNode(int(7161), p.xz.div(2.5)).mul(0.08).add(gnoiseNode(int(7163), p.xz.div(9)).mul(0.1)).add(1);
        col = col.mul(mix(float(1), pat.mul(mottle).mul(float(1).sub(ridge)), slope));
        // facing (buildings 02 rank 2, asphalt only): the slope toward the afternoon sun (south-southwest) bleaches lighter
        // and grayer (sun and heat wear the granules), the opposite slope stays damp and grows dark algae streaks down the
        // slope; east and west slopes get a third of it. The mean tone is the roof cue that survives to 1-2 km, so only
        // the streaks fade with the footprint (north is +z, east +x)
        const south = dot(N0.xz.div(length(N0.xz).max(1e-3)), vec2(-0.33, -0.94)).mul(slope).mul(float(1).sub(steel)).mul(step(abs(vMetal), 0.1));
        const sF = south.max(0), nF = south.negate().max(0);
        col = mix(col, vec3(dot(col, vec3(0.2126, 0.7152, 0.0722))).mul(1.6), sF.mul(0.6));
        const sA = ax.div(0.45), fwA = abs(dFdx(sA)).add(abs(dFdy(sA)));
        const streak = mix(smoothstep(0, 0.6, gnoiseNode(int(7181), vec2(sA, up.div(3)))), float(0.3), smoothstep(0.3, 0.8, fwA));
        col = col.mul(float(1).sub(nF.mul(streak.mul(0.3).add(0.12)))).mul(mix(vec3(1), vec3(0.92, 1, 0.9), nF));
        // a house's trim (asphalt roofs only): the fascia board along the eaves, 17 cm tall, drawn on the slope's lowest
        // strip whose rise is those 17 cm (from the road it projects the same); the rake board up a gable's ends; the
        // soffit and the rake's underside painted. White, lit as an upright board facing out. From 300 m the fascia is
        // the one light line at the roof/wall seam (buildings research 2)
        const fwUp = abs(dFdx(up)).add(abs(dFdy(up))).max(1e-4);
        // (the strip's rise r projects like the board from the view's elevation e: r = 0.17 cos e sin P / sin(P + e);
        // a fixed 17 cm rise was a 0.6 m white band round a ranch's low roof seen from above)
        const cosE = length(V.xz), sinE = abs(V.y), cosP = float(1).sub(sinP.mul(sinP)).max(0).sqrt();
        const rF = float(0.17).mul(cosE).mul(sinP).div(sinP.mul(cosE).add(cosP.mul(sinE)).max(1e-3));
        const eaveB = clamp(rF.sub(up).div(fwUp).add(0.5), 0, 1);
        const rk = float(0.5).sub(abs(vG.x)).mul(vS.x), fwRk = abs(dFdx(rk)).add(abs(dFdy(rk))).max(1e-4);
        const rakeB = name === 'roof' ? clamp(float(0.15).sub(rk).div(fwRk).add(0.5), 0, 1) : float(0);
        const trimU = max(eaveB, rakeB).mul(slope).add(step(N0.y, -0.1)).min(1).mul(step(abs(vMetal), 0.1));
        const Nt = normalize(vec3(N0.x, 0, N0.z).add(vec3(0, 0.001, 0)));
        const trimC = select(N0.y.lessThan(-0.1), col.div(vCol.max(0.02)).mul(0.8), shade(u, vec3(0.8), Nt, p));
        col = mix(col, trimC, trimU);
        // an abandoned house's roof (metal 0.12): shingles blown off in patches down to dark boards, a few holes through
        const ruinR = step(0.1, vMetal).mul(step(vMetal, 0.2)).mul(slope);
        const loss = gnoiseNode(int(7171), p.xz.div(1.8)).mul(0.7).add(gnoiseNode(int(7173), p.xz.div(0.6)).mul(0.3));
        col = mix(col, col.mul(1.6).add(vec3(0.03, 0.02, 0.01)), smoothstep(0.25, 0.3, loss).mul(ruinR));
        col = mix(col, vec3(0.01), smoothstep(0.58, 0.62, loss).mul(ruinR));
      }
      return col;
    })();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `yard-${name}`;
    mesh.frustumCulled = false;
    mesh.count = 0;
    group.add(mesh);
    kinds[name] = { mesh, a0, a1, a2, cap, n: 0 };
  }
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  const hedge = new THREE.BoxGeometry(1, 1, 1, 48, 3, 2); hedge.translate(0, 0.5, 0); // (48 along: the end taper needs ~3.5 m steps)
  const quon = new THREE.CylinderGeometry(1, 1, 1, 18, 1, false, 0, Math.PI); // the +x half...
  quon.rotateZ(Math.PI / 2); // ...turned up: axis along x, arch over the ground (from -PI/2 it stood half underground, bulging sideways)
  kit('box', box, 512);
  kit('roof', gableGeometry(), 512, { roof: true });
  kit('gable', gableEndsGeometry(), 512, { gable: true });
  kit('hip', hipGeometry(), 256, { roof: true });
  kit('gambrel', gambrelGeometry(), 128, { roof: true });
  kit('gambrelEnd', gambrelEndsGeometry(), 128, { gable: true, gambrel: true });
  kit('bin', binGeometry(), 1024);
  kit('quonset', quon, 256, { arch: true });
  kit('hopper', hopperGeometry(), 1024);
  kit('leg', box, 4096);
  kit('auger', augerGeometry(), 1024); // (augers and the legs' spouts)
  kit('hedge', hedge, 1024);
  kit('chimney', box, 256);

  // Ground shadows of the buildings (the yards had none: every building stood pasted on the ground, jq-a1). Each
  // caster is a simple solid in its own frame: 0 a box (half extents hx, hz, from yb up to h) under a gable prism
  // (ridge along x, rise, overhang), 1 an upright cylinder (radius hx, yb..h: a hopper bin shows daylight under it),
  // 2 a quonset's arch (half length hx, radius hz). A quad draped on the ground covers the caster's footprint swept
  // along the sun; each pixel casts a ray toward the sun and takes the chord it cuts through the solid, so the edges
  // soften where the chord thins. Opacity is the share of the ground's light the sun gives (shade(): the ground keeps
  // its ambient), under the clouds' own shadow
  const CCAP = 4096;
  const ca = [0, 1, 2].map(() => attributeArray(CCAP, 'vec4'));
  let nC = 0, shadowMesh;
  {
    const [c0, c1, c2] = ca.map((a) => storage(a.value, 'vec4', CCAP).toReadOnly().element(instanceIndex));
    const sMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    const cs = cos(c0.w), sn = sin(c0.w);
    const toW = (v) => vec2(v.x.mul(cs).add(v.y.mul(sn)), v.y.mul(cs).sub(v.x.mul(sn))); // local xz -> world xz
    const dL0 = vec3(u.sunDir.x.mul(cs).sub(u.sunDir.z.mul(sn)), u.sunDir.y, u.sunDir.z.mul(cs).add(u.sunDir.x.mul(sn)));
    const top = c1.y.add(c2.x), dy = max(dL0.y, 0.12);
    const S = vec2(dL0.x, dL0.z).negate().div(dy).mul(top);
    const ex = c1.x.add(c2.z), ez = select(c1.w.lessThan(0.5), c1.z.add(c2.z), select(c1.w.lessThan(1.5), c1.x, c1.z));
    const q = positionGeometry, M = top.mul(0.7).clamp(1.5, 12); // the margin: the soft edge, then the occlusion's reach
    const lx = mix(min(ex.negate(), S.x.sub(ex)).sub(M), max(ex, S.x.add(ex)).add(M), q.x.add(0.5));
    const lz = mix(min(ez.negate(), S.y.sub(ez)).sub(M), max(ez, S.y.add(ez)).add(M), q.z.add(0.5));
    const wxz = c0.xz.add(toW(vec2(lx, lz)));
    sMat.positionNode = vec3(wxz.x, groundH(wxz).add(0.08), wxz.y);
    const vC0 = varying(c0), vC1 = varying(c1), vC2 = varying(c2);
    sMat.colorNode = vec3(0);
    sMat.opacityNode = Fn(() => {
      const cw = cos(vC0.w), sw = sin(vC0.w);
      const toL = (v) => vec3(v.x.mul(cw).sub(v.z.mul(sw)), v.y, v.z.mul(cw).add(v.x.mul(sw)));
      const P = toL(positionWorld.sub(vec3(0, 0.08, 0)).sub(vC0.xyz));
      const d = toL(u.sunDir);
      const hx = vC1.x, h = vC1.y, hz = vC1.z, shape = vC1.w, rise = vC2.x, yb = vC2.y, ov = vC2.z;
      const t0 = float(0).toVar(), t1 = float(1e4).toVar();
      const clip = (a, b) => { // keep a + b t <= 0
        const bb = select(abs(b).lessThan(1e-5), float(1e-5), b), r = a.negate().div(bb);
        t1.assign(select(bb.greaterThan(0), min(t1, r), t1)); t0.assign(select(bb.lessThan(0), max(t0, r), t0));
      };
      const slab = (pp, dd, lo, hi) => { clip(pp.sub(hi), dd); clip(lo.sub(pp), dd.negate()); };
      const chord = float(0).toVar();
      If(shape.lessThan(0.5), () => {
        slab(P.x, d.x, hx.negate(), hx); slab(P.z, d.z, hz.negate(), hz); slab(P.y, d.y, yb, h);
        chord.assign(max(t1.sub(t0), 0));
        If(rise.greaterThan(0.01), () => { // the gable prism on top
          t0.assign(0); t1.assign(1e4);
          const rx = hx.add(ov), rz = hz.add(ov);
          slab(P.x, d.x, rx.negate(), rx); clip(h.sub(P.y), d.y.negate());
          const ay = P.y.sub(h).div(rise).sub(1), by = d.y.div(rise);
          clip(P.z.div(rz).add(ay), d.z.div(rz).add(by)); clip(P.z.div(rz).negate().add(ay), d.z.div(rz).negate().add(by));
          chord.assign(max(chord, t1.sub(t0)));
        });
      }).ElseIf(shape.lessThan(1.5), () => { // upright cylinder
        const o = P.xz, v = d.xz, A = dot(v, v).max(1e-6), B = dot(o, v), C = dot(o, o).sub(hx.mul(hx));
        const disc = B.mul(B).sub(A.mul(C));
        If(disc.greaterThan(0), () => {
          const sq = disc.sqrt();
          t0.assign(max(t0, B.negate().sub(sq).div(A))); t1.assign(min(t1, B.negate().add(sq).div(A)));
          slab(P.y, d.y, yb, h);
          chord.assign(max(t1.sub(t0), 0));
        });
      }).Else(() => { // a quonset: a horizontal half cylinder along x
        const o = vec2(P.y, P.z), v = vec2(d.y, d.z), A = dot(v, v).max(1e-6), B = dot(o, v), C = dot(o, o).sub(hz.mul(hz));
        const disc = B.mul(B).sub(A.mul(C));
        If(disc.greaterThan(0), () => {
          const sq = disc.sqrt();
          t0.assign(max(t0, B.negate().sub(sq).div(A))); t1.assign(min(t1, B.negate().add(sq).div(A)));
          slab(P.x, d.x, hx.negate(), hx);
          chord.assign(max(t1.sub(t0), 0));
        });
      });
      const cov = smoothstep(0, 0.5, chord);
      // ambient occlusion (prior-art 01 U3): the share of the sky the caster hides from this ground point, the exact
      // form factor of each face it shows the point (a polygon's: over its edges, the angle each subtends times the
      // vertical of their plane's normal, over 2 pi). A gable counts as its walls raised by half the rise, a quonset as
      // a box of its section's area, a bin as the rectangle through its axis facing the point (and its floor, seen from
      // under a hopper). Reaches ~0.7 of the caster's height, faded out at the quad's edge
      const ff = (a, b, c, e) => {
        const A = normalize(a), B = normalize(b), C = normalize(c), E = normalize(e);
        const edge = (v, w) => { const x = cross(v, w); return acos(dot(v, w).clamp(-1, 1)).mul(x.y.div(length(x).max(1e-6))); };
        return abs(edge(A, B).add(edge(B, C)).add(edge(C, E)).add(edge(E, A))).div(2 * Math.PI);
      };
      const ao = float(0).toVar(), lo = max(yb, P.y.add(0.01));
      const quad = (x0, z0, x1, z1, hi) => ff(vec3(x0, lo, z0).sub(P), vec3(x1, lo, z1).sub(P), vec3(x1, hi, z1).sub(P), vec3(x0, hi, z0).sub(P));
      If(shape.lessThan(0.5).or(shape.greaterThan(1.5)), () => {
        const hi = select(shape.lessThan(0.5), h.add(rise.mul(0.5)), hz.mul(0.785)).max(lo);
        const sx = select(P.x.greaterThan(0), hx, hx.negate()), sz = select(P.z.greaterThan(0), hz, hz.negate());
        If(abs(P.x).greaterThan(hx), () => { ao.addAssign(quad(sx, hz.negate(), sx, hz, hi)); });
        If(abs(P.z).greaterThan(hz), () => { ao.addAssign(quad(hx.negate(), sz, hx, sz, hi)); });
      }).Else(() => {
        const D = length(P.xz);
        If(D.greaterThan(hx), () => {
          const pr = vec2(P.z, P.x.negate()).div(D).mul(hx);
          ao.assign(quad(pr.x, pr.y, pr.x.negate(), pr.y.negate(), h.add(rise.mul(0.4)).max(lo)));
        }).ElseIf(P.y.lessThan(yb), () => {
          const b = hx.mul(0.886);
          ao.assign(ff(vec3(b.negate(), yb, b.negate()).sub(P), vec3(b, yb, b.negate()).sub(P), vec3(b, yb, b).sub(P), vec3(b.negate(), yb, b).sub(P)));
        });
      });
      const fx = select(shape.lessThan(1.5).and(shape.greaterThan(0.5)), hx, hz);
      const od = length(max(abs(P.xz).sub(vec2(hx, fx)), 0)), Mf = h.add(rise).mul(0.7).clamp(1.5, 12);
      const occ = ao.mul(0.7).mul(smoothstep(Mf, Mf.mul(0.5), od)).min(0.6);
      const lum = vec3(0.2126, 0.7152, 0.0722);
      const sunL = max(u.sunDir.y, 0).mul(u.sunGain).mul(u.clouds.shadow(positionWorld)).mul(u.sunTint);
      const amb = u.skyTint.mul(u.ambientGain), nf = vec3(u.nightFade);
      const ratio = dot(mix(nf, amb, u.lighting), lum).div(dot(mix(nf, sunL.add(amb), u.lighting), lum).max(1e-4));
      const T = dot(u.atmo.aerial(positionWorld, cameraPosition).T, lum);
      // the ground keeps its ambient where the sun is blocked, less what the caster hides of the sky
      const r = ratio.clamp(0, 1);
      return float(1).sub(r).mul(cov).add(r.mul(occ)).mul(T);
    })();
    const plane = new THREE.PlaneGeometry(1, 1, 6, 6); plane.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(plane, sMat);
    mesh.name = 'yard-shadows'; mesh.frustumCulled = false; mesh.count = 0; mesh.renderOrder = 1;
    group.add(mesh);
    shadowMesh = mesh;
  }
  const cast = (x, z, yaw, hx, hz, h, shape, rise, yb, over, p) => {
    if (nC >= CCAP) return;
    const i = nC++, [A0, A1, A2] = ca.map((a) => a.value.array);
    A0.set([x, groundYcpu(p, x, z), z, yaw], i * 4); A1.set([hx, h, hz, shape], i * 4); A2.set([rise, yb, over, 0], i * 4);
  };

  const put = (name, x, z, yaw, sx, sy, sz, rgb, metal = 0, lumps = 0, yOff = 0, p) => {
    const k = kinds[name];
    if (k.n >= k.cap) return;
    const i = k.n++;
    const A0 = k.a0.value.array, A1 = k.a1.value.array, A2 = k.a2.value.array;
    A0[i * 4] = x; A0[i * 4 + 1] = groundYcpu(p, x, z) + yOff; A0[i * 4 + 2] = z; A0[i * 4 + 3] = yaw;
    A1[i * 4] = sx; A1[i * 4 + 1] = sy; A1[i * 4 + 2] = sz; A1[i * 4 + 3] = metal;
    A2[i * 4] = rgb[0]; A2[i * 4 + 1] = rgb[1]; A2[i * 4 + 2] = rgb[2]; A2[i * 4 + 3] = lumps;
  };
  // a gable roof on walls sx by sz (in the roof's frame: ridge along its x) whose eave is at yOff: the roof overhangs
  // by `over` all round, the gable ends are the walls' own paint (wall, wallMetal) carried up under it. The roof sits
  // low by its rise over the overhang, so its underside meets the wall top at the wall (it floated 7 cm over a shed's
  // gable ends: a crack showing the roof's underside) and the eaves drop past the top plate as they do
  const roofOn = (x, z, yaw, sx, sy, sz, rgb, metal, yOff, p, wall, wallMetal, over = 0.3) => {
    put('roof', x, z, yaw, sx + 2 * over, sy, sz + 2 * over, rgb, metal, over, yOff - sy * over / (sz / 2 + over), p);
    put('gable', x, z, yaw, sx, sy * sz / (sz + 2 * over), sz, wall, wallMetal, yOff, yOff, p);
  };

  // asphalt roofs, visible albedo (buildings research 3.1, LBNL: dark shingle 0.05-0.10 aged): charcoal (the common one),
  // brown, weathered gray, dark green. They were 0.16-0.22, twice a dark shingle
  const ROOFS = [[0.065, 0.065, 0.07], [0.065, 0.065, 0.07], [0.1, 0.085, 0.07], [0.14, 0.135, 0.13], [0.07, 0.085, 0.07]];
  const roofOf = (h) => ROOFS[Math.floor(h * ROOFS.length)];
  // a house of one prairie type (buildings research 1.2) at (x, z), turned by yaw (0: ridge along x); r(k) is the
  // building's own hash. Types: 0 post-war bungalow, 1 homestead 1.5-storey (steep, a dormer), 2 foursquare (2.5
  // storeys, hip, a center dormer, a full-width porch), 3 ranch with a garage wing, 4 single-wide mobile home. The
  // silhouette is the cue that survives to 2 km; every house had been one 12 x 9 m box with a 28 deg gable
  const HOUSE_TYPES = [0.35, 0.25, 0.12, 0.15, 0.13]; // per yard, of yards with a house (our design, research 1.2)
  const houseType = (h) => { let a = 0; for (let k = 0; k < HOUSE_TYPES.length; k++) { a += HOUSE_TYPES[k]; if (h < a) return k; } return 0; };
  const house = (x, z, yaw, type, wc, rc, r, p, wm = -1, rm = 0) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const L = (dx, dz) => [x + dx * c + dz * s, z + dz * c - dx * s]; // house-local (x along the ridge) -> world
    const at = (name, dx, dz, a, sx, sy, sz, rgb, metal, yOff, ax = 0) => { const [wx, wz] = L(dx, dz); put(name, wx, wz, yaw + a, sx, sy, sz, rgb, metal, ax, yOff, p); };
    const roof = (dx, dz, a, sx, sy, sz, eave, over = 0.3, rgb = rc) => { const [wx, wz] = L(dx, dz); roofOn(wx, wz, yaw + a, sx, sy, sz, rgb, rm, eave, p, wc, wm, over); };
    // concrete steps to the front door (the shader puts it on the +z long wall at doorAt, 0.55 m up): a landing and a step
    const steps = (W, D) => { const dx = Math.floor(W * 0.18 / 3.2 + 0.5) * 3.2, g = [0.28, 0.27, 0.25];
      at('box', dx, D / 2 + 0.45, 0, 1.4, 0.55, 0.9, g, 0, 0, 1); at('box', dx, D / 2 + 1.07, 0, 1.4, 0.28, 0.36, g, 0, 0, 1); };
    const sh = (dx, dz, a, hx, hz, h, rise, over) => { const [wx, wz] = L(dx, dz); cast(wx, wz, yaw + a, hx, hz, h, 0, rise, 0, over, p); };
    // a chimney stands from the wall plate (inside the attic) up through the roof, so it meets the slope wherever it
    // is (1.2 m from its top it had floated over the lower side of every slope)
    const chimney = (dx, dz, top, base) => at('chimney', dx, dz, 0, 0.6, top - base, 0.6, [0.3, 0.12, 0.07], 0, base);
    if (type === 1) { // 1.5-storey: 7.3 x 9.5, the walls to 3.4 m, a 45 deg roof, a gable dormer on the front slope
      const W = 9.5 + 1.5 * r(1), D = 7.3, wall = 3.4, rise = D / 2;
      at('box', 0, 0, 0, W, wall, D, wc, wm, 0, 1); steps(W, D);
      roof(0, 0, 0, W, rise, D, wall);
      at('box', -W * 0.15, D * 0.18, 0, 2.2, rise * 0.62, 2.4, wc, wm, wall, 2); // the dormer's cheeks and face
      roof(-W * 0.15, D * 0.18, Math.PI / 2, 2.4, 1.0, 2.2, wall + rise * 0.62, 0.15);
      chimney(W * 0.3, 0, wall + rise + 0.6, wall);
      sh(0, 0, 0, W / 2, D / 2, wall, rise, 0.3);
    } else if (type === 2) { // foursquare: 8 x 8, walls to 6.6 m, a 30 deg hip, a center dormer, a porch across the front
      const W = 8 + 0.6 * r(1), wall = 6.6, rise = W / 2 * 0.58;
      at('box', 0, 0, 0, W, wall, W, wc, wm, 0);
      const [hx, hz] = L(0, 0); put('hip', hx, hz, yaw, W + 1.0, rise, W + 1.0, rc, 0, 0, wall, p);
      at('box', 0, W * 0.22, 0, 2.2, rise * 0.55, 2.0, wc, wm, wall, 2);
      roof(0, W * 0.22, Math.PI / 2, 2.0, 0.9, 2.2, wall + rise * 0.55, 0.15);
      at('box', 0, W / 2 + 1.2, 0, W, 0.18, 2.4, [0.3, 0.29, 0.27], 0, 2.7); // the porch roof
      at('box', 0, W / 2 + 1.2, 0, W, 0.45, 2.4, [0.28, 0.27, 0.25], 0, 0); // and its deck
      for (const px of [-W / 2 + 0.2, -W / 6, W / 6, W / 2 - 0.2]) at('leg', px, W / 2 + 2.25, 0, 0.14, 2.3, 0.14, [0.85, 0.84, 0.8], 0, 0.45);
      chimney(W * 0.25, -W * 0.2, wall + rise + 0.3, wall);
      sh(0, 0, 0, W / 2, W / 2, wall, rise, 0.5);
    } else if (type === 3) { // ranch: 15 x 9, low walls and a 17 deg roof, a garage wing set back with its own lower roof
      const W = 14 + 3 * r(1), D = 9, wall = 3.0;
      at('box', 0, 0, 0, W, wall, D, wc, wm, 0, 1); steps(W, D);
      roof(0, 0, 0, W, D / 2 * 0.3, D, wall, 0.55);
      at('box', W / 2 + 3.4, -1, 0, 6.8, 2.8, 7, wc, -1.2, 0, 2);
      roof(W / 2 + 3.4, -1, Math.PI / 2, 7, 3.4 * 0.3, 6.8, 2.8, 0.45);
      chimney(-W * 0.2, 0, wall + D / 2 * 0.3 + 0.7, wall);
      sh(0, 0, 0, W / 2, D / 2, wall, D / 2 * 0.3, 0.55); sh(W / 2 + 3.4, -1, Math.PI / 2, 3.5, 3.4, 2.8, 3.4 * 0.3, 0.45);
    } else if (type === 4) { // single-wide: 4.9 x 20, a near-flat metal roof, white with a stripe, skirting
      const W = 18 + 4 * r(1), D = 4.9;
      at('box', 0, 0, 0, W, 2.9, D, [0.86, 0.86, 0.84], -1, 0, 1); steps(W, D);
      roof(0, 0, 0, W, 0.25, D, 2.9, 0.15, [0.6, 0.6, 0.6]);
      at('box', 0, 0, 0, W + 0.02, 0.18, D + 0.02, [0.45, 0.2, 0.15].map((v) => v + 0.2 * r(2)), 0, 2.2); // the stripe
      sh(0, 0, 0, W / 2, D / 2, 2.9, 0.25, 0.15);
    } else { // bungalow: 8 x 11, walls 3.1 (2.5 m and the foundation), a 22 deg gable
      const W = 10 + 2.5 * r(1), D = 7.6 + r(2), wall = 3.1;
      at('box', 0, 0, 0, W, wall, D, wc, wm, 0, 1); steps(W, D);
      roof(0, 0, 0, W, D / 2 * 0.4, D, wall, 0.4);
      chimney(W * 0.25, D * 0.15, wall + D / 2 * 0.4 + 0.5, wall);
      sh(0, 0, 0, W / 2, D / 2, wall, D / 2 * 0.4, 0.4);
    }
  };

  let key = '';
  const stats = { yards: 0 };
  function follow(camera, p) {
    group.visible = p.farmyards > 0.5 || p.rail > 0.5;
    const cx = Math.round(camera.position.x / 200) * 200, cz = Math.round(camera.position.z / 200) * 200;
    const k = [cx, cz, p.seed, p.farmDensity, p.farmyards, p.hillAmp, p.hillWavelength, p.road, p.roadDivided, p.rail, p.railX, p.valley, p.farTrees].join('|');
    if (k === key) return;
    key = k;
    for (const kd of Object.values(kinds)) kd.n = 0;
    nC = 0;
    const R = 6000;
    const q0 = Math.floor((cx - R) / Q), q1 = Math.floor((cx + R) / Q);
    const r0 = Math.floor((cz - R) / Q), r1 = Math.floor((cz + R) / Q);
    let yards = 0;
    const near = stats.houses = [];
    const legs = stats.legs = []; // the bucket elevators (x, z, head height)
    if (p.farmyards > 0.5) for (let qi = q0; qi <= q1; qi++) for (let qj = r0; qj <= r1; qj++) {
      const y = yardOfCpu(p, qi, qj);
      if (!y) continue;
      if (Math.hypot(y.ox - cx, y.oz - cz) > R) continue;
      yards++;
      const rnd = (n) => hash2(y.id % 1000003, n, 7) / U32;
      // lot-local (a, b) meters inward from the outer corner -> world
      const W = (a, b) => [y.ox + y.sx * a, y.oz + y.sz * b];
      // shelterbelts along the two outer sides: spruce outside, deciduous, caragana inside
      // a shelterbelt seen whole is mostly shadowed interior foliage: dark, like the bluffs
      const rows = [[3, 16 + 4 * rnd(1), [0.035, 0.06, 0.035]], [9, 12 + 3 * rnd(2), [0.07, 0.1, 0.045]], [15, 4.5, [0.1, 0.13, 0.06]]];
      // with the crowns of fartrees.js (every distance) the rows are those trees: the hedge boxes under them, at any
      // height, read as smooth green walls with sheer ends from the road
      if ((p.farTrees ?? 1) <= 0) for (const [d, h, col] of rows) {
        let [x, z] = W(YARD / 2, d); put('hedge', x, z, 0, YARD, h, 4.5, col, 0, 1, 0, p);
        [x, z] = W(d, YARD / 2); put('hedge', x, z, Math.PI / 2, YARD, h, 4.5, col, 0, 1, 0, p);
      }
      // house with a gable roof
      const houseC = [[0.82, 0.8, 0.74], [0.78, 0.74, 0.62], [0.6, 0.66, 0.7], [0.85, 0.85, 0.85]][Math.floor(rnd(3) * 4)];
      // the yard's age (buildings research 1.2): ~15% abandoned (the house left standing, boards gone gray), and on ~30%
      // of the lived-in ones the old homestead house still stands beside the new
      const nearest = (i, x, z) => { const d = Math.hypot(x - cx, z - cz); if (!(d > (near[i]?.[2] ?? Infinity))) near[i] = [Math.round(x), Math.round(z), Math.round(d)]; };
      const oldC = () => (rnd(42) < 0.6 ? [0.42, 0.4, 0.36] : [0.7, 0.69, 0.65]);
      const ruin = (x, z) => { nearest(6, x, z); house(x, z, rnd(43) < 0.5 ? 0 : Math.PI / 2, rnd(44) < 0.7 ? 1 : 0, oldC(), [0.12, 0.11, 0.1], (k) => rnd(45 + k), p, -3, 0.12); };
      let [x, z] = W(58, 62);
      if (rnd(40) < 0.15) ruin(x, z);
      else {
        const ht = houseType(rnd(10));
        nearest(ht, x, z);
        house(x, z, rnd(11) < 0.5 ? 0 : Math.PI / 2, ht, houseC, roofOf(rnd(12)), (k) => rnd(20 + k), p);
        if (rnd(41) < 0.3) ruin(...W(30, 42));
      }
      // an old barn on ~45% of yards (buildings research 4.3): 10-12 m x 18-26 m, eave 5 m, a gambrel roof to ~9.5 m in
      // steel; barn red (most), white, or unpainted gray boards, its long axis along z so the doors are in its ends
      if (rnd(30) < 0.45) {
        const bw = 10 + 2 * rnd(31), bl = 18 + 8 * rnd(32), over = 0.35;
        const bc = rnd(33) < 0.7 ? [0.27, 0.07, 0.05] : rnd(34) < 0.4 ? [0.8, 0.79, 0.75] : [0.42, 0.4, 0.36];
        [x, z] = W(27, 70); // (south of the lane at b = 93)
        nearest(5, x, z);
        // (the end walls fill the roof's whole profile: past the side walls they hide between the soffit and the roof)
        put('box', x, z, 0, bw, 4.8, bl, bc, -2, 2, 0, p);
        put('gambrel', x, z, Math.PI / 2, bl + 2 * over, 4.5, bw + 2 * over, [0.45, 0.45, 0.46], 0.5, over, 4.8, p);
        put('gambrelEnd', x, z, Math.PI / 2, bl, 4.5, bw + 2 * over, bc, -2, 4.8, 4.8, p);
        cast(x, z, Math.PI / 2, bl / 2, bw / 2, 4.8, 0, 4.5, 0, over, p);
      }
      // quonset: arch shed, galvanized
      [x, z] = W(110, 55);
      const qw = 14 + 6 * rnd(4);
      const qL = 30 + 20 * rnd(5);
      put('quonset', x, z, 0, qL, qw * 0.5, qw * 0.5, [0.25, 0.26, 0.26], 0.6, 0, 0, p); // (dull, weathered galvanizing: at 1 the sky made it a glossy white tube)
      cast(x, z, 0, qL / 2, qw * 0.5, qw * 0.5, 2, 0, 0, 0, p);
      // machine shed: colored steel with a low gable roof
      const shedC = [[0.45, 0.09, 0.07], [0.2, 0.34, 0.2], [0.82, 0.82, 0.8], [0.55, 0.56, 0.57], [0.2, 0.3, 0.45]][Math.floor(rnd(6) * 5)];
      [x, z] = W(60, 118);
      put('box', x, z, Math.PI / 2, 30, 5.5, 18, shedC, 0.3, 1, 0, p);
      roofOn(x, z, Math.PI / 2, 30, 2.2, 18, [0.5, 0.5, 0.5], 0.5, 5.5, p, shedC, 0.3);
      cast(x, z, Math.PI / 2, 15, 9, 5.5, 0, 2.2, 0, 0.3, p);
      // a row of hopper bins and one or two big flat-bottom bins
      const nb = 4 + Math.floor(rnd(7) * 4);
      const dia = [5.5, 7.3, 8.2][Math.floor(rnd(8) * 3)];
      const caps = []; // each bin's fill cap (x, z, height), for the leg's spouts
      for (let i = 0; i < nb; i++) {
        [x, z] = W(100 + i * (dia + 2.2), 120);
        caps.push([x, z, groundYcpu(p, x, z) + 1.6 + dia * 0.6 + dia / 2 * 0.62]);
        put('bin', x, z, 0, dia / 2, dia * 0.6, dia / 2, [0.29, 0.3, 0.31], 1, 0, 1.6, p);
        cast(x, z, 0, dia / 2, dia / 2, 1.6 + dia * 0.6 + dia / 2 * 0.31, 1, 0, 0.9, 0, p); // (the hopper's cone as a cylinder from 0.9 m)
        // the hopper: a galvanized cone on four (six on the big ones) steel legs, the spout ~0.3 m up (a dark box stood in for it)
        put('hopper', x, z, 0, dia / 2, 1.6, dia / 2, [0.28, 0.285, 0.29], 1, 0, 0, p);
        const nl = dia > 7 ? 6 : 4;
        for (let l = 0; l < nl; l++) {
          const a = (l / nl) * Math.PI * 2 + 0.4, lr = dia / 2 * 0.86;
          put('leg', x + Math.cos(a) * lr, z + Math.sin(a) * lr, a, 0.14, 1.7, 0.14, [0.35, 0.36, 0.37], 1, 0, -0.1, p);
        }
      }
      // a grain auger left leaning on one of the hopper bins, its spout at the fill cap, ~30 deg up from an intake
      // ~0.6 m off the ground, on a wheeled A-frame a third of the way up (the long diagonal by every bin row)
      {
        const ib = Math.floor(rnd(11) * nb), [bx, bz] = W(100 + ib * (dia + 2.2), 120);
        const top = groundYcpu(p, bx, bz) + 1.6 + dia * 0.6 + dia / 2 * 0.62 * 0.85;
        const run0 = (top - groundYcpu(p, bx, bz) - 0.6) / Math.tan(0.52) + dia / 2 * 0.15;
        const fx = bx, fz = bz - y.sz * run0, fy = groundYcpu(p, fx, fz) + 0.6;
        const h = top - fy, run = run0 - dia / 2 * 0.15, ang = Math.atan2(h, run), len = Math.hypot(h, run) + 0.8;
        const yaw = -y.sz * Math.PI / 2, gal = [0.28, 0.285, 0.29];
        put('auger', fx, fz, yaw, len, ang, 0.13, gal, 0.6, 0, 0.6, p);
        const t = 0.33, ax = fx, az = fz + y.sz * run * t, ah = fy + h * t - 0.15;
        const g0 = groundYcpu(p, ax, az), hub = 0.36;
        for (const sd of [-1, 1]) {
          put('leg', ax + sd * 0.8, az, yaw, 0.08, ah - g0 - hub, 0.08, [0.3, 0.31, 0.32], 0.6, 0, hub, p); // the frame up to the tube
          put('auger', ax + sd * 1.0 - 0.1, az, 0, 0.2, 0, 0.34, [0.05, 0.05, 0.05], 0, 0, 0.34, p); // a tire (a short tube along the axle; it was a box)
        }
        put('leg', ax, az, yaw, 0.07, 0.07, 2.0, [0.3, 0.31, 0.32], 0.6, 0, hub - 0.035, p); // the axle
      }
      for (let i = 0; i < 1 + Math.floor(rnd(9) * 2); i++) {
        [x, z] = W(132 + i * 13, 148);
        put('bin', x, z, 0, 5.5, 8.5, 5.5, [0.31, 0.315, 0.32], 1, 0, 0, p);
        cast(x, z, 0, 5.5, 5.5, 8.5 + 5.5 * 0.31, 1, 0, 0, 0, p);
        caps.push([x, z, groundYcpu(p, x, z) + 8.5 + 5.5 * 0.62]);
      }
      // a bucket elevator (leg) on about a third of the yards, between the row and the big bins: the up and down
      // casings in one steel trunk from a boot at the ground to a head over the bins, in a braced tower of four angle
      // posts with a platform under the head; round spouts fall from its distributor to each bin's fill cap within
      // ~26 m at 38 deg or steeper (grain runs down a spout at about 37 deg and up). The head stands as tall as the
      // farthest spout needs, 18-40 m, the tallest thing in the yard
      if (rnd(14) < 0.35) {
        const [lx, lz] = W(125, 134), g = groundYcpu(p, lx, lz);
        const serve = caps.filter(([cx, cz]) => Math.hypot(cx - lx, cz - lz) < 26);
        const dist = (c) => Math.hypot(c[0] - lx, c[1] - lz);
        const Hd = Math.min(Math.max(18, ...serve.map((c) => c[2] - g + dist(c) * Math.tan(0.66))), 40); // the distributor, over the ground
        const gal = [0.28, 0.285, 0.29], dull = [0.23, 0.24, 0.245];
        put('leg', lx, lz, 0, 1.1, 1.5, 1.3, gal, 0.6, 0, 0, p); // the boot
        put('leg', lx, lz, 0, 0.42, Hd + 1.4, 0.84, gal, 0.6, 0, 1.5, p); // the casings
        put('leg', lx, lz, 0, 1.0, 1.3, 1.5, gal, 0.6, 0, Hd + 2.6, p); // the head
        put('leg', lx, lz, 0, 0.8, 0.8, 0.8, gal, 0.6, 0, Hd - 0.4, p); // the distributor
        put('leg', lx, lz, 0, 2.6, 0.12, 2.6, dull, 0.6, 0, Hd + 1.2, p); // the platform
        for (const [ox, oz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) put('leg', lx + ox * 1.1, lz + oz * 1.1, 0, 0.1, Hd + 1.2, 0.1, dull, 0.6, 0, 0, p);
        for (let hy = 3; hy < Hd; hy += 3) { // the ties, a ring every 3 m
          put('leg', lx, lz - 1.1, 0, 2.2, 0.06, 0.06, dull, 0.6, 0, hy, p); put('leg', lx, lz + 1.1, 0, 2.2, 0.06, 0.06, dull, 0.6, 0, hy, p);
          put('leg', lx - 1.1, lz, 0, 0.06, 0.06, 2.2, dull, 0.6, 0, hy, p); put('leg', lx + 1.1, lz, 0, 0.06, 0.06, 2.2, dull, 0.6, 0, hy, p);
        }
        cast(lx, lz, 0, 1.1, 1.1, Hd + 3.9, 0, 0, 0, 0, p);
        legs.push([Math.round(lx), Math.round(lz), Math.round(Hd)]);
        for (const c of serve) { // a spout: from the cap up to the distributor (the auger's tube, thinner)
          const dh = dist(c), dy = g + Hd - c[2], yaw = Math.atan2(-(lz - c[1]), lx - c[0]);
          put('auger', c[0], c[1], yaw, Math.hypot(dh, dy) - 0.3, Math.atan2(dy, dh), 0.1, gal, 0.6, 0, c[2] - groundYcpu(p, c[0], c[1]), p);
        }
      }
    }
    // rail towns (docs/research/rail/SYNTHESIS.md, item 7): elevators beside the siding, a grid of houses behind
    let towns = 0;
    if (p.rail > 0.5) {
      const k0 = Math.floor((cz - R - TOWN_HALF) / TOWN_SPACING) - 1, k1 = Math.ceil((cz + R + TOWN_HALF) / TOWN_SPACING) + 1;
      for (let k = k0; k <= k1; k++) {
        const t = townCpu(p, k);
        if (Math.abs(t.zc - cz) > R + TOWN_HALF || Math.abs(p.railX - cx) > R) continue;
        if (!valleyClearCpu(p, p.railX + 150, t.zc, 400)) continue; // no town on the trestle
        towns++;
        const rnd = (n) => hash2(t.id % 1000003, n, 13) / U32;
        // elevators: 9 x 9 m crib to ~22 m, gable roof along the track, cupola, annex on the far side, driveway east
        // paint (lane 3, colors only): old CPR red, white, silver gray, orange; weathered
        const PAINTS = [[0.27, 0.07, 0.05], [0.82, 0.81, 0.77], [0.6, 0.61, 0.6], [0.72, 0.4, 0.16]];
        const nE = 1 + Math.floor(rnd(1) * 3);
        for (let e = 0; e < nE; e++) {
          const ex = p.railX + 21, ez = t.zc - 40 + e * 34;
          const pc = PAINTS[Math.floor(rnd(10 + e) * PAINTS.length)];
          const f = 0.78 + 0.22 * rnd(20 + e);
          const col = pc.map((c) => c * f), roofC = [0.2, 0.19, 0.18];
          const eave = 20.5 + 2.5 * rnd(30 + e);
          put('box', ex, ez, 0, 9, eave, 9, col, -2, 2, 0, p);
          roofOn(ex, ez, Math.PI / 2, 9, 3.4, 9, roofC, 0, eave, p, col, -2, 0.2);
          cast(ex, ez, Math.PI / 2, 4.5, 4.5, eave, 0, 3.4, 0, 0.2, p);
          put('box', ex, ez, 0, 4, 5, 5, col, -2, 2, eave + 1.6, p); // cupola
          roofOn(ex, ez, Math.PI / 2, 5, 1.6, 4, roofC, 0, eave + 6.6, p, col, -2, 0.2);
          put('box', ex + 4.5 + 2.5, ez, 0, 5, 5, 8, col, -2, 1, 0, p); // driveway
          roofOn(ex + 4.5 + 2.5, ez, 0, 5, 1.8, 8, roofC, 0, 5, p, col, -2, 0.2);
          cast(ex + 7, ez, 0, 2.5, 4, 5, 0, 1.8, 0, 0.2, p);
          if (rnd(40 + e) < 0.6) { // a crib annex along the track
            put('box', ex, ez + 4.5 + 6, 0, 8, 9, 12, col.map((c) => c * 0.95), -2, 2, 0, p);
            roofOn(ex, ez + 4.5 + 6, Math.PI / 2, 12, 2.2, 8, roofC, 0, 9, p, col.map((c) => c * 0.95), -2, 0.2);
            cast(ex, ez + 10.5, Math.PI / 2, 6, 4, 9, 0, 2.2, 0, 0.2, p);
          }
        }
        // a few steel bins by the elevators
        for (let b = 0; b < 3; b++) { put('bin', p.railX + 42, t.zc - 60 - b * 9, 0, 3.6, 5, 3.6, [0.45, 0.46, 0.47], 1, 0, 0.5, p); cast(p.railX + 42, t.zc - 60 - b * 9, 0, 3.6, 3.6, 0.5 + 5 + 3.6 * 0.31, 1, 0, 0, 0, p); }
        // houses on a grid east of the tracks: 10 x 8 m, gabled, in varied paint
        const HOUSE = [[0.86, 0.84, 0.78], [0.82, 0.78, 0.66], [0.6, 0.66, 0.72], [0.55, 0.42, 0.3], [0.74, 0.76, 0.7], [0.68, 0.3, 0.24]];
        let hi = 0;
        for (let gx = 0; gx < 4; gx++) for (let gz = -3; gz <= 3; gz++) {
          if (rnd(100 + hi++) < 0.35) continue;
          const hx = p.railX + 110 + gx * 45 + (rnd(200 + hi) - 0.5) * 8, hz = t.zc + gz * 40 + (rnd(300 + hi) - 0.5) * 8;
          const hc = HOUSE[Math.floor(rnd(400 + hi) * HOUSE.length)];
          // town lots: 1.5-storeys and foursquares from the boom, bungalows after; no ranches or trailers on the grid
          const ht = [0, 0, 1, 1, 1, 2][Math.floor(rnd(500 + hi) * 6)];
          house(hx, hz, rnd(600 + hi) < 0.7 ? Math.PI / 2 : 0, ht, hc, roofOf(rnd(700 + hi)), (k) => rnd(800 + hi * 7 + k), p);
        }
        // a church with a steeple at the town's south edge
        const chx = p.railX + 150, chz = t.zc - 190;
        put('box', chx, chz, 0, 9, 6, 16, [0.88, 0.87, 0.83], -1, 2, 0, p);
        roofOn(chx, chz, Math.PI / 2, 16, 5, 9, [0.25, 0.22, 0.2], 0, 6, p, [0.88, 0.87, 0.83], -1);
        put('box', chx, chz + 9, 0, 3.5, 13, 3.5, [0.88, 0.87, 0.83], 0, 1, 0, p);
        roofOn(chx, chz + 9, 0, 3.5, 6, 3.5, [0.25, 0.22, 0.2], 0, 13, p, [0.88, 0.87, 0.83], 0, 0.1);
        cast(chx, chz, Math.PI / 2, 8, 4.5, 6, 0, 5, 0, 0.3, p); cast(chx, chz + 9, 0, 1.75, 1.75, 13, 0, 6, 0, 0.1, p);
        // shelterbelts on the north and west of the houses
        // (with the crowns of fartrees.js the belts are those trees, as the yards' rows)
        if ((p.farTrees ?? 1) <= 0) {
          put('hedge', p.railX + 190, t.zc + TOWN_HALF - 6, 0, 280, 10, 6, [0.06, 0.09, 0.05], 0, 1, 0, p);
          put('hedge', p.railX + TOWN_X1 - 6, t.zc, Math.PI / 2, 2 * TOWN_HALF, 9, 6, [0.07, 0.1, 0.05], 0, 1, 0, p);
        }
      }
    }
    stats.towns = towns;
    for (const kd of Object.values(kinds)) {
      for (const a of [kd.a0, kd.a1, kd.a2]) a.value.needsUpdate = true;
      kd.mesh.count = kd.n;
      kd.mesh.visible = kd.n > 0;
    }
    for (const a of ca) a.value.needsUpdate = true;
    shadowMesh.count = nC;
    stats.yards = yards; stats.casters = nC;
    stats.full = Object.entries(kinds).filter(([, kd]) => kd.n >= kd.cap).map(([n]) => n).concat(nC >= CCAP ? ['casts'] : []); // kits that dropped instances
  }
  function dispose() { for (const m of [...Object.values(kinds).map((kd) => kd.mesh), shadowMesh]) { m.geometry.dispose(); m.material.dispose(); } }
  return { group, follow, dispose, stats };
}
