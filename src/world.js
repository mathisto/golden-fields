// Placeholder world for M0: a seeded rolling heightfield, a flat gold-to-green test material, a sky dome.
// No canola. Every parameter is a uniform, including seed and terrain shape, so panel drags never recompile or
// rebuild geometry.
import * as THREE from 'three/webgpu';
import {
  uniform, positionGeometry, positionWorld, cameraPosition, vec2, vec3, float, int, mix, clamp, dot, varying,
  normalize, sin, exp, max, abs, pow, smoothstep, floor, length, hash, color, Fn, select, If, step, fwidth,
} from 'three/tsl';
import { palette } from './palette.js';
import { createCanola } from './plant/canola.js';
import { createCanopy } from './plant/canopy.js';
import { pickTiles } from './plant/tiles.js';
import { makeGround, roadD, roadClear, roadOffCpu } from './road.js';
import { syncPlainMask } from './noise-gpu.js';
import { createRoad } from './roadmesh.js';
import { createSky } from './sky.js';
import { createAtmosphere, sunTintCpu, mesopicU } from './atmosphere.js';
import { createClouds } from './clouds.js';
import { hot, release } from './hot.js';
import { createDitchGrass } from './ditchgrass.js';
import { createDitchFlowers } from './ditchflowers.js';
import { createCars } from './cars.js';
import { createPowerLines } from './powerlines.js';
import { createSloughs } from './slough.js';
import { createFarmyards } from './farmyards.js';
import { createCereal } from './cereal.js';
import { createLegumes } from './legumes.js';
import { createForage } from './forage.js';
import { createFarTufts } from './fartufts.js';
import { createCattails, createCattailsFar } from './cattails.js';
import { createHay } from './hay.js';
import { createLakes, REFLECT_LAYER } from './lakes.js';
import { createWaves } from './waves.js';
import { createRail } from './rail.js';
import { createTrains } from './trains.js';
import { createBirds } from './birds.js';
import { createBoids } from './boids.js';
import { createInsects } from './insects.js';
import { createMachinery } from './machinery.js';
import { createDust } from './dust.js';
import { createNightLights } from './nightlights.js';
import { createRoadside } from './roadside.js';
import { createCrossings } from './crossings.js';
import { createShelterbelts } from './shelterbelts.js';
import { createCattle } from './cattle.js';
import { createWaterfowl } from './waterfowl.js';
import { createFarTrees } from './fartrees.js';
import { createTreeShadow } from './treeshadow.js';
import { celestialFrame } from './stars.js';
import { stormsFollow } from './storms.js';
import { valleyCoverAt, yardLocal, yardAt, yardSurface, fieldMemoFrame } from './landcover.js';
import { gnoiseNode } from './noise-gpu.js';
import { shade } from './light.js';
import { poolUniforms, poolLight, headLight, addLamps } from './nightpool.js';
import { createTurbines } from './turbines.js';
import { createTrees } from './trees.js';
import { createBluffShells } from './bluffmesh.js';
import { groundYcpu } from './road.js';
import { windClock, windDirCpu, windProfileCpu, CLOUD_H } from './wind.js';

const SIZE = 8000; // m
const SEGS = 800; // 10 m quads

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

export function createWorld(params, renderer) {
  const scene = new THREE.Scene();
  // the uniforms persist across hot reloads (systems reused from the cache keep reading them); new params are added
  const u = (window.__fieldsU ??= {});
  for (const [k, v] of Object.entries(params)) { if (u[k]) u[k].value = v; else u[k] = uniform(v); }
  u.time ??= uniform(0);
  u.cells4 ??= uniform(4, 'int'); // loop bound for the 2x2 cell searches (bluff.js): uniform so it is never unrolled
  u.camGround ??= uniform(0); // ground height under the camera, from the CPU twin (set in follow)
  u.camKnoll ??= uniform(0); // the camera's ground above the mean at +-70 m (grass's dead-leaf share, landcover grassStraw)
  u.lakeX0 ??= uniform(0); // first lake strip segment (lakes.js)
  u.railZ0 ??= uniform(0); u.towerZ0 ??= uniform(0); // rail segments and trestle towers around the camera (rail.js)
  u.terrainOrigin ??= uniform(new THREE.Vector2()); // the terrain grid's center, snapped to its quads (follow)
  u.sunDir ??= uniform(new THREE.Vector3(0, 1, 0));
  u.windVec ??= uniform(new THREE.Vector2(1, 0));
  u.windNow ??= uniform(0); // mean canopy-top speed now (m/s), wind clock
  u.windTravel ??= uniform(0); // meters the air has traveled since t = 0, wind clock
  u.hubVec ??= uniform(new THREE.Vector2(1, 0)); // wind direction at hub height (veered)
  u.cloudVec ??= uniform(new THREE.Vector2(1, 0)); // wind direction at cloud level
  u.cloudDrift ??= uniform(new THREE.Vector2(0, 0)); // cloud displacement since t = 0 (m)
  u.plantCount ??= uniform(1);
  u.plantCols ??= uniform(1);
  u.fadeR0 ??= uniform(12);
  u.roadMask ??= uniform(1);
  u.floretSlots ??= uniform(24);
  u.camPos ??= uniform(new THREE.Vector3()); // the camera about to render, for compute passes
  u.roadOff ??= uniform(0); // m, carriageway offset (0 = undivided)
  u.legumeX0 ??= uniform(0); u.legumeZ0 ??= uniform(0); // m, corner of the legume-tops grid
  u.cerealX0 ??= uniform(0); u.cerealZ0 ??= uniform(0); // m, corner of the cereal-heads grid
  u.poleZ0 ??= uniform(0); // m, first power pole along the road (camera-following)
  u.bluffShadowLen ??= uniform(20); // m, reach of bluff shadows on the canola
  u.grassZ0 ??= uniform(0); // m, first ditch-grass row along the road (camera-following, grid-snapped)
  u.podSlots ??= uniform(8);
  u.rotorAngle ??= uniform(0);
  u.atmoCamR ??= uniform(6360.01); // km, camera radius for the atmosphere LUTs
  u.cloudSunTint ??= uniform(new THREE.Color(1, 1, 1)); // the sun's color at cloud height (sunTints)
  u.cirrusSunTint ??= uniform(new THREE.Color(1, 1, 1));
  u.atmo = hot(createAtmosphere, [u], () => createAtmosphere(u)); // not a uniform: the LUTs and their lookups, shared by every material
  u.weatherOrigin ??= uniform(new THREE.Vector2()); // m, cloud-space corner of the weather texture
  u.clouds = hot(createClouds, [u, u.atmo], () => createClouds(u));
  const D = [u, u.atmo, u.clouds]; // what a cached system may hold on to
  const myAtmo = u.atmo, myClouds = u.clouds; // this world's own references (u is shared with the next world) // the cumulus slab and its shadows, shared the same way
  u.sunTint ??= uniform(new THREE.Color(1, 1, 1));
  u.celX ??= uniform(new THREE.Vector3(1, 0, 0)); // world -> celestial rows (stars.js celestialFrame)
  u.celY ??= uniform(new THREE.Vector3(0, 1, 0));
  u.celZ ??= uniform(new THREE.Vector3(0, 0, 1));
  u.starsOut ??= uniform(0); // stars through nautical twilight, the Milky Way once dark (sunTints)
  u.milkyWayOut ??= uniform(0);
  u.moonDir ??= uniform(new THREE.Vector3(0, 1, 0)); // the moon (stars.js moonSky, light.js; set in sunTints)
  u.moonX ??= uniform(new THREE.Vector3(1, 0, 0));
  u.moonSun ??= uniform(new THREE.Vector3(0, 0, 1));
  u.moonIllum ??= uniform(0);
  u.moonOn ??= uniform(0);
  u.moonLight ??= uniform(new THREE.Color(0, 0, 0));
  u.sunElevationDeg ??= uniform(0); // degrees, for effects keyed to the sun's height (the road mirage)
  u.cutRect ??= uniform(new THREE.Vector4(0, 0, 0, 0)); // the nearest field being cut (hay.js, canopy.js)
  u.cutProg ??= uniform(new THREE.Vector4(-1e9, 0, 1, 0));
  u.baleRect ??= uniform(new THREE.Vector4(0, 0, 0, 0)); // the nearest field being baled (hay.js, canopy.js)
  u.baleProg ??= uniform(new THREE.Vector4(-1e9, 0, 1, 0));
  u.nightLights ??= uniform(0); // 0 by day .. 1 after sunset: photocell lights (yard lights, beacons; sunTints)
  u.nightFade ??= uniform(1); // 1 by day and at sunset, ~0 at night (sunTints): fades the flat palette share
  u.lightsOn ??= uniform(0); // 0 day .. 1 dusk: car lamps (sunTints)
  u.flaxBloom ??= uniform(0); // 0..1 flax flowers open (morning), from the sun's azimuth (sunTints)
  u.skyTint ??= uniform(new THREE.Color(1, 1, 1));
  u.fadeR1 ??= uniform(30);
  u.fadeR2 ??= uniform(60);

  const gold = color(palette.canolaGold);
  const green = color(palette.ditchGreen);

  // --- terrain ---
  poolUniforms(u);
  const mat = new THREE.MeshBasicNodeMaterial();
  // height and normal from the GPU height field, per vertex (central differences, 1 m)
  // terrain with the road prism cut in: a cached system holds this closure, so it is a dep (rail.js imports none of
  // road.js, and kept the old ground through a road.js edit)
  const ground = hot(makeGround, [u], () => ({ fn: makeGround(u), dispose() {} }));
  D.push(ground);
  const H = ground.fn;
  const treeShadow = hot(createTreeShadow, D, () => createTreeShadow(u, H)); // u.treeSun(xz): trees' shadows on the ground
  // the coarse (10 m) terrain sinks 2 m under the road strip, which draws the road zone at full resolution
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
  // farmyards and rail towns: mown grass, not bare field (landcover yardAt, per vertex: lot edges are 10 m coarse)
  const yl = yardLocal(u, pxz);
  const vYard = varying(yl.x), vYardAB = varying(yl.yz), vNearYard = varying(yardAt(u, pxz, 10)); // (lot coordinates are linear in x and z: per vertex is exact)
  const lawn = color(0x56682f);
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
    // a farm lot: gravel yard, mown lawn round the house, rank grass elsewhere (landcover yardSurface); towns stay lawn.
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
      // beige paint, jq-a0). The lane is landcover's LANE: from a = -21 to 100 at b = 93, +-3.5 across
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
  scene.add(terrain);

  // --- canola ---
  const canola = hot(createCanola, D, () => createCanola(u, H));
  scene.add(canola.group);
  const canopy = hot(createCanopy, D, () => createCanopy(u, H));
  canopy.mesh.name = 'far-canopy';
  scene.add(canopy.mesh);
  const road = hot(createRoad, D, () => createRoad(u, H));
  const ditch = hot(createDitchGrass, D, () => createDitchGrass(u, H));
  const flowers = hot(createDitchFlowers, D, () => createDitchFlowers(u, H));
  const cars = hot(createCars, D, () => createCars(u));
  const power = hot(createPowerLines, D, () => createPowerLines(u));
  const waves = createWaves(u); // (before the water: its uniforms)
  const sloughs = hot(createSloughs, D, () => createSloughs(u, H));
  const yards = hot(createFarmyards, D, () => createFarmyards(u, H));
  const cereal = hot(createCereal, D, () => createCereal(u, H));
  const legumes = hot(createLegumes, D, () => createLegumes(u, H));
  const forage = hot(createForage, D, () => createForage(u, H));
  const tufts = hot(createFarTufts, D, () => createFarTufts(u, H));
  const cattails = hot(createCattails, D, () => createCattails(u, H));
  const cattailsFar = hot(createCattailsFar, D, () => createCattailsFar(u, H));
  const hay = hot(createHay, D, () => createHay(u, H));
  const lakes = hot(createLakes, D, () => createLakes(u));
  const rail = hot(createRail, D, () => createRail(u, H));
  const trains = hot(createTrains, D, () => createTrains(u));
  const birds = hot(createBirds, D, () => createBirds(u));
  const boids = hot(createBoids, D, () => createBoids(u, H));
  const insects = hot(createInsects, D, () => createInsects(u));
  const machines = hot(createMachinery, D, () => createMachinery(u));
  const dust = hot(createDust, D, () => createDust(u));
  const nightLights = hot(createNightLights, D, () => createNightLights(u));
  const roadside = hot(createRoadside, D, () => createRoadside(u));
  const crossings = hot(createCrossings, D, () => createCrossings(u, H));
  const belts = hot(createShelterbelts, D, () => createShelterbelts(u));
  const cattle = hot(createCattle, D, () => createCattle(u));
  const fowl = hot(createWaterfowl, D, () => createWaterfowl(u));
  const farTrees = hot(createFarTrees, D, () => createFarTrees(u));
  road.mesh.name = 'road';
  scene.add(road.mesh);
  scene.add(ditch.mesh);
  scene.add(flowers.mesh);
  scene.add(cars.group);
  scene.add(power.group);
  scene.add(sloughs.mesh);
  scene.add(yards.group);
  scene.add(cereal.mesh);
  scene.add(legumes.mesh);
  scene.add(forage.mesh);
  scene.add(tufts.mesh);
  scene.add(cattails.mesh); scene.add(cattailsFar.mesh);
  scene.add(hay.group);
  scene.add(lakes.mesh);
  scene.add(rail.group);
  scene.add(trains.group);
  scene.add(birds.group);
  scene.add(boids.mesh);
  scene.add(insects.group);
  scene.add(machines.group);
  scene.add(dust.group);
  scene.add(nightLights.group);
  scene.add(roadside.group);
  scene.add(crossings.group);
  scene.add(belts.group);
  scene.add(cattle.group);
  scene.add(fowl.group);
  scene.add(farTrees.group);
  const turbines = hot(createTurbines, D, () => createTurbines(u));
  scene.add(turbines.group);
  const trees = hot(createTrees, D, () => createTrees(u)); // (trunks take u.treeSun)
  scene.add(trees.group);
  const bluffs = hot(createBluffShells, D, () => createBluffShells(u, H));
  scene.add(bluffs.mesh);

  // --- sky dome (atmosphere + clouds), follows the camera ---
  const skyDome = hot(createSky, D, () => createSky(u));
  const sky = skyDome.mesh;
  sky.name = 'sky';
  scene.add(sky);

  const mirrored = [terrain, rail.group, trains.group, farTrees.group, trees.group, bluffs.mesh, yards.group, turbines.group, power.group];

  let lastParams = params;
  let lastT = 0;
  const wind = {}; // readout for the bridge
  function apply(p, t) {
    lastParams = p;
    lastT = t;
    for (const k of Object.keys(p)) if (u[k]) u[k].value = p[k];
    u.time.value = t;
    u.sunElevationDeg.value = p.sunElevation;
    // duskLit (opt-in, Matt's call): the flat palette share of `lighting` is a daytime stylization; as the sun drops
    // under ~10 deg it keeps the land and the trees lit like noon under a dim red sky. duskLit blends the effective
    // lighting toward 1 (all shaded light) by sunset. CPU only: no shader change, and 0 leaves every view as it was.
    if ((p.duskLit ?? 0) > 0) { const x = Math.min(1, Math.max(0, (10 - p.sunElevation) / 9.5));
      u.lighting.value = p.lighting + (1 - p.lighting) * p.duskLit * x * x * (3 - 2 * x); }
    { const f = celestialFrame(p, t); u.celX.value.set(...f.x); u.celY.value.set(...f.y); u.celZ.value.set(...f.z); }
    const el = (p.sunElevation * Math.PI) / 180, az = (p.sunAzimuth * Math.PI) / 180;
    u.sunDir.value.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    u.roadOff.value = roadOffCpu(p);
    // how far (m) a bluff's ~8.5 m edge crown throws its shadow at this sun (plants beyond it skip the march)
    u.bluffShadowLen.value = Math.min(8.5 / Math.tan(Math.max(p.sunElevation, 2) * Math.PI / 180), 250) + 4;
    const wd = (p.windDir * Math.PI) / 180;
    u.windVec.value.set(Math.sin(wd), Math.cos(wd));
    const clock = windClock(p, t);
    u.windNow.value = clock.U;
    u.windTravel.value = clock.D;
    const hv = windDirCpu(p, p.hubHeight), cv = windDirCpu(p, CLOUD_H);
    u.hubVec.value.set(hv[0], hv[1]);
    u.cloudVec.value.set(cv[0], cv[1]);
    const cd = windProfileCpu(p, CLOUD_H) * p.cloudWindScale * clock.D;
    u.cloudDrift.value.set(cv[0] * cd, cv[1] * cd);
    wind.U = +clock.U.toFixed(3); wind.D = +clock.D.toFixed(2);
    wind.U10 = +(clock.U * windProfileCpu(p, 10)).toFixed(2);
    wind.hub = +(clock.U * windProfileCpu(p, p.hubHeight)).toFixed(2);
    wind.cloud = +(clock.U * windProfileCpu(p, CLOUD_H) * p.cloudWindScale).toFixed(2);
    sunTints(p);
    fieldMemoFrame(p);
    canola.apply(p);
    canopy.apply(p);
    road.apply(p);
    turbines.apply(p, t);
    trees.apply(p, (x, z) => groundYcpu(p, x, z));
    bluffs.apply(p);
    ditch.apply(p);
    flowers.apply(p);
    cereal.apply(p);
    legumes.apply(p);
    forage.apply(p);
    tufts.apply(p);
    cattails.apply(p); cattailsFar.apply(p);
    hay.apply(p);
    lakes.apply(p); waves.apply(p);
    rail.apply(p);
  }

  // Sun and sky tints for surfaces: the sun reddens and dims toward the horizon (Preetham extinction along the sun
  // path, normalized to 1 at high sun); the ambient follows a little. Approximate, CPU side, once per frame.
  // Sun and sky tints for surfaces, CPU side, once per frame: the sun color is the atmosphere's transmittance toward
  // the sun (atmosphere.js twin), normalized to a zenith sun so midday keeps its tuning; it reddens, dims and goes
  // out as the sun sets. The ambient follows the sun down (Matt's sunset reference: a backlit field goes dark green).
  function sunTints(p) {
    const ex = sunTintCpu(p, u.sunDir.value.y);
    u.sunTint.value.setRGB(ex[0], ex[1], ex[2]);
    // clouds see the sun through less air than the ground does: at sunset they stay bright and orange after the
    // fields have gone dim (the same transmittance, from the cloud slab's middle and from the cirrus deck)
    const ec = sunTintCpu(p, u.sunDir.value.y, (p.cloudBase + p.cloudTop) / 2000);
    u.cloudSunTint.value.setRGB(ec[0], ec[1], ec[2]);
    const ei = sunTintCpu(p, u.sunDir.value.y, 8.5);
    u.cirrusSunTint.value.setRGB(ei[0], ei[1], ei[2]);
    // lights come on as the sun goes down (cars research 04, 2.8): a ramp over the last 10 degrees
    { const e = p.sunElevation, t = Math.min(1, Math.max(0, (10 - e) / 10)); u.lightsOn.value = t * t * (3 - 2 * t); }
    // flax flowers open each morning and drop by early afternoon (legumes research lane 2, eSask): open while the sun
    // is east of about 190 deg azimuth, gone by 230 (solar noon is 180); closed with the sun down
    {
      const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
      u.flaxBloom.value = sm(230, 190, p.sunAzimuth) * sm(-2, 4, p.sunElevation);
    }
    const s = Math.min(1, Math.max(0, (p.sunElevation + 2) / 27));
    // night: below the horizon the skylight floor and the flat palette share fade out (1 down to -0.5 deg, so sunset
    // views keep their look; about starlight by -12 deg)
    { const x = Math.min(1, Math.max(0, (3 - p.sunElevation) / 5)); u.nightLights.value = x * x * (3 - 2 * x); }
    // the moon: placed by params (phase 0 new .. 1 full), lit from the sun's side; its light falls faster than its
    // lit fraction (a quarter moon gives ~1/7 of full: lane 1); seen through the air (the ground's transmittance)
    {
      const ph = Math.min(1, Math.max(0, p.moonPhase ?? 0));
      const el = ((p.moonElevation ?? 20) * Math.PI) / 180, az = ((p.moonAzimuth ?? 160) * Math.PI) / 180;
      const m = new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
      u.moonDir.value.copy(m);
      // x: toward the sun's side, in the plane facing us
      const sd = u.sunDir.value, ex = sd.clone().sub(m.clone().multiplyScalar(sd.dot(m)));
      if (ex.lengthSq() < 1e-8) ex.set(1, 0, 0);
      u.moonX.value.copy(ex.normalize());
      const a = Math.PI * (1 - ph); // phase angle: 0 full, pi new
      u.moonSun.value.set(Math.sin(a), 0, Math.cos(a));
      u.moonIllum.value = Math.pow(ph, 2.8);
      const up = Math.min(1, Math.max(0, (p.moonElevation + 1) / 4));
      u.moonOn.value = ph > 0.01 ? up : 0;
      const tm = sunTintCpu(p, Math.max(m.y, 0.0), 0.01);
      const nx = Math.min(1, Math.max(0, (p.sunElevation + 12) / 11.5)), nf = 0.02 + 0.98 * nx * nx * (3 - 2 * nx); // (this frame's night fade)
      const L = 0.12 * u.moonIllum.value * up * (1 - nf * 0.9);
      u.moonLight.value.setRGB(L * tm[0] * 0.85, L * tm[1] * 0.9, L * tm[2]);
    }
    syncPlainMask(p.seed); // the plain/moraine mask texture follows the seed (noise.js)
    { const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
      u.starsOut.value = sm(-4, -11, p.sunElevation); u.milkyWayOut.value = sm(-10, -16, p.sunElevation); }
    { const x = Math.min(1, Math.max(0, (p.sunElevation + 12) / 11.5)); u.nightFade.value = 0.02 + 0.98 * x * x * (3 - 2 * x); }
    { // dawn mist (atmosphere.js fog): radiation fog after a calm clear night. It builds through the small hours (the sun
      // in the east: past midnight), pools in the valley (its top rises with the amount; the plain gets the tail as a
      // haze) and burns off by a 14 deg morning sun
      const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
      const tod = p.sunAzimuth < 180 ? sm(14, 2, p.sunElevation) : sm(-4, -14, p.sunElevation);
      const amt = (p.fog ?? 1) * tod * sm(6, 2, p.windSpeed) * sm(0.8, 0.4, p.cloudCover);
      u.fogA.value = 0.03 * amt;
      u.fogTop.value = p.valley > 0.5 ? -p.valleyDepth + 10 + 50 * amt : -60;
      u.fogK.value = 1 / 15;
    }
    let a = (0.22 + 0.78 * s * s * (3 - 2 * s)) * u.nightFade.value;
    // twilight adaptation (docs/research/twilight/SYNTHESIS.md): below the horizon our sky falls like the real one
    // (~0.4-0.55 dex per degree); the eye opens up by adapt, so the sky's on-screen level is rel * adapt; the land
    // falls a further landDusk * sqrt(depression) stops below it. Applied to the radiance uniforms on the CPU: no shader changes, and
    // nothing changes with the sun up.
    const ad = twilightAdapt(p);
    adaptNow = ad;
    if (u.lutScale) u.lutScale.value = ad.A; // the sky LUTs are baked x adapt (atmosphere.js: fp16 precision)
    { const m = Math.min(1, Math.max(0, (-2 - p.sunElevation) / 8)); mesopicU.value = ad.on ? (p.mesopic ?? 0) * m * m * (3 - 2 * m) : 0; }
    if (ad.on) {
      a = (0.22 + 0.78 * s * s * (3 - 2 * s)) * ad.rel;
      u.nightFade.value = ad.land;
      u.skyGain.value = p.skyGain * ad.A;
      // the sun itself is gone from the ground once its disc is down (0 -> 0.6 deg depression); its tiny leftover
      // transmittance would otherwise be amplified with everything else (petals glowing from behind)
      const gs = Math.min(1, Math.max(0, 1 + p.sunElevation / 0.6));
      u.sunGain.value = p.sunGain * ad.A * ad.landX * gs * gs * (3 - 2 * gs);
      u.ambientGain.value = p.ambientGain * ad.A * ad.landX;
      // clouds stay sunlit until the sun drops below their own horizon (depression acos(R / (R + h)): 1.6 deg for
      // the cumulus slab, 3 deg for cirrus); past it the Earth's shadow covers them, so the adapted eye sees them gray
      const shadow = (hKm) => { const dm = (Math.acos(6371 / (6371 + hKm)) * 180) / Math.PI, d = -p.sunElevation;
        const x = Math.min(1, Math.max(0, (dm + 0.6 - d) / 1.2)); return x * x * (3 - 2 * x); };
      u.cloudSunTint.value.multiplyScalar(ad.A * shadow((p.cloudBase + p.cloudTop) / 2000));
      u.cirrusSunTint.value.multiplyScalar(ad.A * shadow(8.5));
    }
    u.skyTint.value.setRGB(a * (0.92 + 0.08 * ex[0]), a * (0.95 + 0.05 * ex[1]), a);
    // below the horizon the skylight comes from the ozone-blue zenith (research/twilight/01, Hulburt): the land's
    // light turns blue, so the crops go olive-gray (luminance kept: Rec. 709 weights of (0.72, 1.0, 1.86) = 1; close to the scotopic tint of research/twilight/02)
    if (adaptNow.on) {
      const b = Math.min(1, Math.max(0, -p.sunElevation / 6)), w = b * b * (3 - 2 * b) * (p.duskBlue ?? 0);
      const c = u.skyTint.value;
      c.setRGB(c.r * (1 + w * (0.72 - 1)), c.g, c.b * (1 + w * (1.86 - 1)));
    }
  }

  // the engine's twilight sky luminance against the sun at the horizon (log10), measured at G1 from the LUT sky
  // after the fp16 fix (2026-12-02); Schlyter's clear-sky illuminance gives -4.97 at -12 deg (research/twilight/01)
  function twilightAdapt(p) {
    const e = p.sunElevation, k = p.adaptation ?? 0;
    if (!(k > 0) || e >= 0) return { on: false, A: 1, rel: 1, land: 1, landX: 1 };
    const T = [[0, 0], [-1, -0.31], [-3, -0.98], [-6, -2.39], [-9, -3.98], [-12, -5.1], [-15, -6.61]];
    let lr = -6.61 + (e + 15) * 0.5;
    for (let i = 1; i < T.length; i++) if (e >= T[i][0]) { const [e0, l0] = T[i - 1], [e1, l1] = T[i]; lr = l0 + ((e - e0) / (e1 - e0)) * (l1 - l0); break; }
    const rel = Math.pow(10, lr), A = Math.min(Math.pow(2, p.adaptMaxEV ?? 15), Math.pow(10, -k * lr));
    const landX = Math.pow(2, -(p.landDusk ?? 0) * Math.sqrt(-e)); // the land falls landDusk * sqrt(depression) stops below the sky
    return { on: true, A, rel, land: rel * A * landX, landX };
  }
  let adaptNow = { on: false, A: 1 };

  // Called right before every render with the camera about to render (live view, shot, bench).
  let stormList = [];
  function follow(camera, { exact = false } = {}) {
    sky.position.copy(camera.position);
    if (renderer) u.atmo.update(renderer, lastParams, camera.position.y);
    if (renderer) u.clouds.update(renderer, lastParams, camera);
    u.camPos.value.copy(camera.position);
    u.camGround.value = groundYcpu(lastParams, camera.position.x, camera.position.z);
    { const x = camera.position.x, z = camera.position.z, g = (dx, dz) => groundYcpu(lastParams, x + dx, z + dz);
      u.camKnoll.value = u.camGround.value - (g(70, 0) + g(-70, 0) + g(0, 70) + g(0, -70)) / 4; }
    u.terrainOrigin.value.set(Math.round(camera.position.x / (SIZE / SEGS)) * (SIZE / SEGS), Math.round(camera.position.z / (SIZE / SEGS)) * (SIZE / SEGS));
    canola.setCamera(camera);
    canola.setTiles(pickTiles(camera, lastParams));
    // per-plant records for the visible tiles, computed once per plant before the plants are drawn
    const nodes = canola.computeNodes();
    if (renderer && nodes.length) renderer.compute(nodes);
    turbines.follow(camera, lastParams);
    bluffs.follow(camera, lastParams);
    ditch.follow(camera);
    flowers.follow(camera);
    cars.follow(camera, lastParams, lastT);
    power.follow(camera, lastParams);
    sloughs.follow(camera, lastParams);
    yards.follow(camera, lastParams);
    cereal.follow(camera);
    legumes.follow(camera);
    forage.follow(camera, lastParams);
    tufts.follow(camera, lastParams, renderer);
    cattails.follow(camera, lastParams); cattailsFar.follow(camera, lastParams);
    // the grids' compaction (compact.js), after their follow has set this frame's cells
    if (renderer) for (const g of [ditch, cereal, legumes, forage, cattails, cattailsFar]) { const n = g.computeNodes(); if (n.length) renderer.compute(n); }
    hay.follow(camera, lastParams, lastT);
    lakes.follow(camera, lastParams);
    waves.update(lastT, camera, u.windVec.value);
    // what the lake mirrors (lakes.js): set and cleared each frame, since hot-reused systems keep their layers and
    // lazy children arrive late
    for (const o of scene.children) { const on = mirrored.includes(o); o.traverse((m) => (on ? m.layers.enable(REFLECT_LAYER) : m.layers.disable(REFLECT_LAYER))); }
    rail.follow(camera);
    trains.follow(camera, lastParams, lastT);
    birds.follow(camera, lastParams, lastT);
    boids.follow(camera, lastParams, lastT, renderer, exact);
    insects.follow(camera, lastParams, lastT);
    machines.follow(camera, lastParams, lastT);
    dust.follow(camera, lastParams, lastT, u.windVec.value);
    nightLights.follow(camera, lastParams);
    stormList = stormsFollow(u, lastParams, lastT, camera);
    // the storm tops (~9 km) fall into the Earth's shadow ~3 deg after sunset; the twilight adaptation lifts them too
    if (adaptNow.on) {
      const d = -lastParams.sunElevation, x = Math.min(1, Math.max(0, (3.6 - d) / 1.2));
      u.stormSunTint.value.multiplyScalar(adaptNow.A * x * x * (3 - 2 * x));
    }
    roadside.follow(camera, lastParams);
    crossings.follow(camera, lastParams, lastT);
    belts.follow(camera, lastParams);
    cattle.follow(camera, lastParams, lastT);
    fowl.follow(camera, lastParams, lastT);
    farTrees.follow(camera, lastParams);
    treeShadow.update(renderer, camera, lastParams, farTrees.casters);
    trees.follow(camera, lastParams, bluffs.list);
  }

  function dispose() {
    mat.dispose();
    for (const sys of [skyDome, ditch, flowers, cars, power, sloughs, yards, cereal, legumes, hay, lakes, rail, trains, birds, boids, insects, forage, tufts, cattails, cattailsFar, machines, dust, nightLights, roadside, crossings, belts, cattle, fowl, farTrees, treeShadow, canola, canopy, road, turbines, trees, bluffs, myClouds, myAtmo, ground]) release(sys);
  }

  // passes that must run before the scene renders at a given size (the half-resolution clouds); every render path
  // calls it: the live loop (main.js) and shots and benches (shot.js)
  scene.userData.prerender = (r, cam, w, h) => u.clouds.prerender(r, cam, w, h);

  return { scene, apply, follow, dispose, canola, power, turbines, trees, bluffs, wind, clouds: u.clouds, cars, sloughs, yards, hay, trains, birds, boids, insects, machines, dust, nightLights, roadside, crossings, belts, cattle, fowl, farTrees, treeShadow, storms: () => stormList };
}
