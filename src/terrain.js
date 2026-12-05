// The ground: the 8 km grid that follows the camera, its height and normal from the GPU height field, and the
// color of everything that is not a plant: the gold/green stand-in, the valley woods' floor, the native wall grass,
// the farm lots and rail towns (lawn, gravel, weeds), the night's lamps. One cached system (world.js), so a world.js
// edit does not rebuild this shader.
import * as THREE from 'three/webgpu';
import {
  positionGeometry, positionWorld, cameraPosition, vec2, vec3, float, int, mix, clamp, dot, varying,
  normalize, sin, max, abs, smoothstep, floor, length, hash, color, Fn, select, If, step, fwidth,
} from 'three/tsl';
import { palette } from './palette.js';
import { roadClear } from './road.js';
import { gnoiseNode } from './noise-gpu.js';
import { valleyCoverAt } from './landcover.js';
import { yardLocal, yardAt, yardSurface } from './yards.js';
import { shade } from './light.js';
import { poolLight, headLight, addLamps } from './nightpool.js';

export const SIZE = 8000; // m
export const SEGS = 800; // 10 m quads

// A flat grid; height is computed on the GPU (noise-gpu.js), so nothing here depends on the seed and the grid is
// built once per page, not per hot reload.
function flatGrid() {
  if (window.__fieldsGrid) return window.__fieldsGrid;
  const g = new THREE.PlaneGeometry(SIZE, SIZE, SEGS, SEGS);
  g.rotateX(-Math.PI / 2);
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), SIZE);
  return (window.__fieldsGrid = g);
}

// H: the ground height function (road.js makeGround, the road prism cut in). Needs u.treeSun, so after createTreeShadow.
export function createTerrain(u, H) {
  const gold = color(palette.canolaGold);
  const green = color(palette.ditchGreen);
  const mat = new THREE.MeshBasicNodeMaterial();
  // height and normal from the GPU height field, per vertex (central differences, 1 m)
  const Hmesh = (xz) => H(xz).sub(u.road.mul(2).mul(float(1).sub(smoothstep(22, 24.5, roadClear(u, xz)))));
  // the grid follows the camera, snapped to its 10 m quads so the vertex lattice stays world-aligned (no swimming)
  const pxz = positionGeometry.xz.add(u.terrainOrigin);
  mat.positionNode = vec3(pxz.x, Hmesh(pxz), pxz.y);
  const e = 1.0;
  const dhdx = H(pxz.add(vec2(e, 0))).sub(H(pxz.sub(vec2(e, 0)))).div(2 * e);
  const dhdz = H(pxz.add(vec2(0, e))).sub(H(pxz.sub(vec2(0, e)))).div(2 * e);
  const vN = varying(normalize(vec3(dhdx.negate(), 1, dhdz.negate())));
  // the valley woods' floor: shaded leaf litter and understory under the crown layer (landcover valleyCoverAt)
  const vCover = valleyCoverAt(u, pxz);
  const vWoods = varying(vCover.x);
  // the valley walls' native grass, as the far canopy draws it: where the two meshes cross on a steep wall the
  // terrain pokes through the canopy, and in the field's colors it showed as hard-edged dark wedges
  const vWall = varying(vCover.y);
  const nativeG = color(palette.nativeGrass);
  // farmyards and rail towns: mown grass, not bare field (yards.js yardAt, per vertex: lot edges are 10 m coarse)
  const yl = yardLocal(u, pxz);
  const vYard = varying(yl.x), vYardAB = varying(yl.yz), vNearYard = varying(yardAt(u, pxz, 10)); // (lot coordinates are linear in x and z: per vertex is exact)
  const lawn = color(palette.lawn);
  const gravelC = mix(color(palette.gravel), vec3(0.5), 0.35).mul(0.85); // (the road shoulder color read pink as a whole yard)
  const forestFloor = color(0x2c3519);
  mat.colorNode = Fn(() => {
    const N = normalize(vN);
    const toCam = cameraPosition.sub(positionWorld);
    const dist = length(toCam);
    const V = toCam.div(dist);
    // crude stand-in for the view-angle gold effect: grazing views see more gold
    const grazing = float(1).sub(abs(dot(V, N)));
    const xz = positionWorld.xz;
    const phase = dot(xz, u.windVec).sub(u.gustSpeed.mul(u.time)).mul((2 * Math.PI)).div(u.gustWavelength);
    const coverage = clamp(u.goldCoverage.add(u.grazingGain.mul(grazing.sub(0.5))).add(u.gustAmp.mul(sin(phase))), 0, 1);
    // world-space 0.3 m cells, each gold or gap; the edge widens with distance so far cells blend instead of alias
    const cell = floor(xz.div(0.3));
    const hv = hash(int(cell.x).mul(73856093).bitXor(int(cell.y).mul(19349663)).add(int(u.seed).mul(83492791)));
    const w = clamp(dist.mul(0.002), 0.02, 0.5);
    const sel = smoothstep(hv.sub(w), hv.add(w), coverage);
    const ground = color(palette.canolaGap);
    const base = mix(ground, mix(green, gold, sel), u.groundPattern);
    // the floor under the aspens: dark litter with brighter grass and sun flecks, faded out with distance
    const fl = gnoiseNode(int(u.seed).add(721), xz.div(3.7)).mul(0.6).add(gnoiseNode(int(u.seed).add(723), xz.div(0.9)).mul(0.4));
    const floorC = forestFloor.mul(mix(float(1), mix(0.7, 1.5, fl.mul(0.5).add(0.5)), float(1).sub(smoothstep(30, 200, dist))));
    // a farm lot: gravel yard, mown lawn round the house, rank grass elsewhere (yards.js yardSurface); towns stay lawn.
    // In the quads across a lot's edge the lot is found per pixel, as the far canopy cuts it: blended between 10 m
    // vertices it left a strip of the dark ground under the crop showing round every lot (a brown rim from above)
    const yard = vYard.toVar(), yardAB = vYardAB.toVar();
    If(vNearYard.greaterThan(0.001).and(yard.lessThan(0.999)), () => {
      const ylp = yardLocal(u, xz);
      yard.assign(ylp.x); yardAB.assign(ylp.yz);
    });
    // a rail town's track side is gravel, not lawn: the elevator row, bins and siding (40-55 m in from the rail, ragged)
    const tx = xz.x.sub(u.railX);
    // and its gravel streets, 8 m wide, round the blocks of houses (farmyards.js: houses at 110 + 45 i, 40 j from the
    // center; fartrees.js: trees on the verges): from above the houses stood on one unbroken lawn
    const tz = yardAB.y;
    const blocks = step(80, tx).mul(step(tx, 275)).mul(step(abs(tz), 165));
    const street = (d, P) => smoothstep(4.5, 3.5, abs(d.div(P).add(0.5).fract().sub(0.5).mul(P)));
    const ave = max(street(tx.sub(87.5), 45), street(tz.sub(20), 40)).mul(blocks);
    const townGravel = max(smoothstep(4, -4, tx.sub(55).add(fl.mul(8))), ave);
    const ys = select(yardAB.x.greaterThan(-500), yardSurface(yardAB), vec2(townGravel, float(1).sub(townGravel)));
    const fl1 = fl.mul(0.5).add(0.5);
    // the grass of a lot, which the ground carries (forage.js blades reach 25 m at ~80 per m2; a lawn has thousands):
    // a blade-scale speckle faded by the pixel's footprint, and on the mown part mower stripes 1.1 m wide (lighter
    // seen along the grass's lean, darker against it) and drier tan patches tens of meters across. It was a flat
    // olive paint from 2 m out (jl-a0)
    const fp = length(fwidth(xz)); // (derivatives outside the branch: WGSL wants them in uniform control flow)
    const speck = float(0).toVar(), mown = vec3(1).toVar(), dry = float(0).toVar(), grav = vec3(1).toVar(), weed = float(0).toVar();
    If(yard.greaterThan(0.01), () => {
      // a yard is mown along x or z (its quarter section's hash), the stripes wobbling a little
      const alongX = hash(int(floor(xz.x.div(805))).mul(73856093).bitXor(int(floor(xz.y.div(805))).mul(19349663))).greaterThan(0.5);
      // tufts of blades a few centimeters across (single blades are under a pixel past a few meters), lying 3:1 along
      // the mowing, bent by a small warp, with thin dark gaps; faded where they near a pixel. (Rotating xz by a
      // turning angle swung the pattern by the distance from the origin: per-pixel noise, jl-a5f)
      const q = xz.add(vec2(gnoiseNode(int(u.seed).add(747), xz.div(0.3)), gnoiseNode(int(u.seed).add(749), xz.div(0.3))).mul(0.07));
      const st = (seed, w, l) => { const n = gnoiseNode(int(u.seed).add(seed), select(alongX, vec2(q.y.div(w), q.x.div(l)), vec2(q.x.div(w), q.y.div(l)))); return n.mul(1.2).sub(smoothstep(0.1, 0, abs(n)).mul(0.5)); };
      const s1 = st(741, 0.006, 0.03), s0 = st(751, 0.02, 0.07);
      const s2 = gnoiseNode(int(u.seed).add(743), xz.div(0.15));
      speck.assign(s1.mul(smoothstep(0.006, 0.002, fp)).mul(0.6).add(s0.mul(smoothstep(0.02, 0.006, fp)).mul(0.45)).add(s2.mul(smoothstep(0.15, 0.04, fp)).mul(0.2)));
      const across = select(alongX, xz.y, xz.x).add(fl.mul(0.5));
      const band = clamp(sin(across.mul(Math.PI / 1.1)).mul(3), -1, 1).mul(smoothstep(0.6, 0.2, fp));
      const Vh = normalize(toCam.xz.add(vec2(1e-4, 0)));
      mown.assign(vec3(float(1).add(band.mul(0.08).mul(select(alongX, Vh.x, Vh.y)))));
      dry.assign(smoothstep(0.05, 0.55, gnoiseNode(int(u.seed).add(745), xz.div(16)).add(fl.mul(0.15))).mul(0.5));
      // gravel: loose stones (pale and dark pebbles a few centimeters across, faded by the footprint), the lane's two
      // wheel ruts packed darker with a grass strip between them, and weeds where nothing drives (the yard was flat
      // beige paint, jq-a0). The lane is yards.js's LANE: from a = -21 to 100 at b = 93, +-3.5 across
      const pb = gnoiseNode(int(u.seed).add(761), xz.div(0.011)), pb2 = gnoiseNode(int(u.seed).add(767), xz.div(0.03));
      const peb = (n, a) => smoothstep(0.25, 0.55, n).mul(a).sub(smoothstep(-0.3, -0.6, n).mul(a));
      grav.assign(vec3(float(1).add(peb(pb, 0.28).mul(smoothstep(0.011, 0.003, fp))).add(peb(pb2, 0.12).mul(smoothstep(0.03, 0.008, fp)))));
      const db = abs(yardAB.y.sub(93)), lane = step(abs(yardAB.x.sub(39.5)), 60.5).mul(step(db, 3.5));
      const rut = smoothstep(0.42, 0.18, abs(db.sub(0.95))).mul(lane);
      grav.assign(grav.mul(mix(float(1), float(0.78), rut)).mul(mix(float(1), float(1).add(pb.mul(0.1)), rut)));
      const wn = gnoiseNode(int(u.seed).add(763), xz.div(2.2)).mul(0.65).add(gnoiseNode(int(u.seed).add(765), xz.div(0.6)).mul(0.35));
      weed.assign(max(smoothstep(0.3, 0.6, wn).mul(float(1).sub(lane)), smoothstep(0.45, 0.25, db).mul(lane).mul(smoothstep(-0.4, 0.1, wn))));
    });
    // lit blade tips yellower, the shade between them bluer (a lawn's grain is hue as well as value)
    const sp = speck.clamp(-1, 1);
    const tex = mix(vec3(1), select(sp.greaterThan(0), vec3(1.5, 1.42, 1.05), vec3(0.42, 0.5, 0.55)), abs(sp).mul(0.6));
    const lawnD = mix(lawn, color(0x8a8450), dry).mul(mown);
    const lotC = mix(mix(mix(lawn, nativeG, 0.55).mul(mix(0.8, 1.15, fl1)), lawnD.mul(mix(0.85, 1.1, fl1)), ys.y).mul(tex), mix(gravelC.mul(mix(0.8, 1.05, fl1)).mul(grav), mix(lawn, nativeG, 0.5).mul(tex).mul(0.95), weed.mul(0.85)), ys.x);
    const alb = mix(mix(mix(base, nativeG, vWall), lotC, yard), floorC, vWoods);
    // the night's lamps: pools under yard and street lights, headlights on the ground near the road (nightpool.js)
    return addLamps(shade(u, alb, N, positionWorld, { sunMul: u.treeSun(xz), ambMul: u.treeAmb(xz) }), poolLight(u, positionWorld, N).add(headLight(u, positionWorld)), alb);
  })();
  const terrain = new THREE.Mesh(flatGrid(), mat);
  terrain.name = 'terrain';
  terrain.frustumCulled = false;
  return { mesh: terrain, dispose() { mat.dispose(); } };
}
