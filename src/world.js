// The world: the shared uniforms, the cached systems (SYSTEMS), and the per-frame apply (params -> uniforms) and
// follow (camera -> systems). Every parameter is a uniform, including the seed and the terrain shape, so panel drags
// never recompile or rebuild geometry.
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { createCanola } from './plant/canola.js';
import { createCanopy } from './plant/canopy.js';
import { pickTiles } from './plant/tiles.js';
import { makeGround, roadOffCpu, groundYcpu } from './road.js';
import { createTerrain, SIZE, SEGS } from './terrain.js';
import { applySky } from './skystate.js';
import { createRoad } from './roadmesh.js';
import { createSky } from './sky.js';
import { createAtmosphere } from './atmosphere.js';
import { createClouds } from './clouds.js';
import { hot, release } from './hot.js';
import { createDitchGrass } from './ditchgrass.js';
import { createDitchFlowers } from './ditchflowers.js';
import { createCars } from './cars.js';
import { createPowerLines } from './powerlines.js';
import { createSloughs } from './sloughmesh.js';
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
import { stormsFollow } from './storms.js';
import { fieldMemoFrame } from './landcover.js';
import { poolUniforms } from './nightpool.js';
import { createTurbines } from './turbines.js';
import { createTrees } from './trees.js';
import { createBluffShells } from './bluffmesh.js';
import { windClock, windDirCpu, windProfileCpu, CLOUD_H } from './wind.js';

// The cached systems, in creation order, which is also scene.add order, which is render order. Columns: name, factory
// (its identity is the hot-reload version key, hot.js), flags, the scene node ('' = not in the scene).
//   h  the factory takes the ground function H as well as u
//   r  raw: built fresh by every world, never cached or released
//   x  exposed on the returned world (the bridge, shot.js, benches read these)
//   m  mirrored in the lake (REFLECT_LAYER, set each frame in follow)
// Ordering rules (what must exist or run before what; nothing else is known to matter, so do not reorder untested):
//  1. u.atmo, then u.clouds (they take the atmosphere), then everything else: they are the deps (D) of every system.
//  2. poolUniforms(u), then ground (makeGround), then treeShadow, then terrain, then this table. Terrain and the
//     systems that read u.treeSun / u.treeAmb (canopy, forage, tufts, trees, terrain) need the treeShadow constructor
//     to have defined them, and take H, so the ground is created first. Those four are explicit in createWorld.
//  3. waves before sloughs and lakes: it defines u.waveOct, which their shaders read as they are built.
//  4. Scene order is render order, so the table order is also the draw order; the sky dome stays last.
//  5. follow (below): farTrees.follow before treeShadow.update (it reads farTrees.casters), and trees.follow last
//     (it reads bluffs.list, which bluffs.follow fills); the grids' compaction after their own follow; the mirror
//     layers after every child exists; stormsFollow before its sun tint is lifted by the twilight adaptation.
//  6. apply runs before follow in every render path (main.js, shot.js): follow reads lastParams, lastT and adaptNow.
const SYSTEMS = [
  ['canola', createCanola, 'hx', 'group'],
  ['canopy', createCanopy, 'h', 'mesh'],
  ['road', createRoad, 'h', 'mesh'],
  ['ditch', createDitchGrass, 'h', 'mesh'],
  ['flowers', createDitchFlowers, 'h', 'mesh'],
  ['cars', createCars, 'x', 'group'],
  ['power', createPowerLines, 'xm', 'group'],
  ['waves', createWaves, 'r', ''],
  ['sloughs', createSloughs, 'hx', 'mesh'],
  ['yards', createFarmyards, 'hxm', 'group'],
  ['cereal', createCereal, 'h', 'mesh'],
  ['legumes', createLegumes, 'h', 'mesh'],
  ['forage', createForage, 'h', 'mesh'],
  ['tufts', createFarTufts, 'h', 'mesh'],
  ['cattails', createCattails, 'h', 'mesh'],
  ['cattailsFar', createCattailsFar, 'h', 'mesh'],
  ['hay', createHay, 'hx', 'group'],
  ['lakes', createLakes, '', 'mesh'],
  ['rail', createRail, 'hm', 'group'],
  ['trains', createTrains, 'xm', 'group'],
  ['birds', createBirds, 'x', 'group'],
  ['boids', createBoids, 'hx', 'mesh'],
  ['insects', createInsects, 'x', 'group'],
  ['machines', createMachinery, 'x', 'group'],
  ['dust', createDust, 'x', 'group'],
  ['nightLights', createNightLights, 'x', 'group'],
  ['roadside', createRoadside, 'x', 'group'],
  ['crossings', createCrossings, 'hx', 'group'],
  ['belts', createShelterbelts, 'x', 'group'],
  ['cattle', createCattle, 'x', 'group'],
  ['fowl', createWaterfowl, 'x', 'group'],
  ['farTrees', createFarTrees, 'xm', 'group'],
  ['turbines', createTurbines, 'xm', 'group'],
  ['trees', createTrees, 'xm', 'group'],
  ['bluffs', createBluffShells, 'hxm', 'mesh'],
  ['skyDome', createSky, '', 'mesh'],
];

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
  u.fadeR0 ??= uniform(12);
  u.roadMask ??= uniform(1);
  u.floretSlots ??= uniform(24);
  u.camPos ??= uniform(new THREE.Vector3()); // the camera about to render, for compute passes
  u.roadOff ??= uniform(0); // m, carriageway offset (0 = undivided)
  u.bluffShadowLen ??= uniform(20); // m, reach of bluff shadows on the canola
  u.podSlots ??= uniform(8);
  u.rotorAngle ??= uniform(0);
  u.atmoCamR ??= uniform(6360.01); // km, camera radius for the atmosphere LUTs
  u.cloudSunTint ??= uniform(new THREE.Color(1, 1, 1)); // the sun's color at cloud height (sunTints)
  u.cirrusSunTint ??= uniform(new THREE.Color(1, 1, 1));
  u.atmo = hot(createAtmosphere, [u], () => createAtmosphere(u)); // not a uniform: the LUTs and their lookups, shared by every material
  u.weatherOrigin ??= uniform(new THREE.Vector2()); // m, cloud-space corner of the weather texture
  u.clouds = hot(createClouds, [u, u.atmo], () => createClouds(u));
  const D = [u, u.atmo, u.clouds]; // what a cached system may hold on to
  // (the cumulus slab and its shadows are shared the same way)
  const myAtmo = u.atmo, myClouds = u.clouds; // this world's own references (u is shared with the next world)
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
  u.photocell ??= uniform(0); // 0 by day .. 1 once dark: the lights' photocell (sunTints; the nightLights param is a separate switch)
  u.nightFade ??= uniform(1); // 1 by day and at sunset, ~0 at night (sunTints): fades the flat palette share
  u.lightsOn ??= uniform(0); // 0 day .. 1 dusk: car lamps (sunTints)
  u.flaxBloom ??= uniform(0); // 0..1 flax flowers open (morning), from the sun's azimuth (sunTints)
  u.skyTint ??= uniform(new THREE.Color(1, 1, 1));
  u.fadeR1 ??= uniform(30);
  u.fadeR2 ??= uniform(60);

  // --- the ground, then the systems (SYSTEMS above: creation order = scene order) ---
  poolUniforms(u);
  // the ground height with the road prism cut in: a cached system holds this closure, so it is a dep (rail.js imports
  // none of road.js, so a road.js edit would not otherwise rebuild it)
  const ground = hot(makeGround, [u], () => ({ fn: makeGround(u), dispose() {} }));
  D.push(ground);
  const H = ground.fn;
  const treeShadow = hot(createTreeShadow, D, () => createTreeShadow(u, H)); // u.treeSun(xz): trees' shadows on the ground
  // the terrain reads u.treeSun when its shader is built, so a rebuilt treeShadow rebuilds it too
  const terrain = hot(createTerrain, [...D, treeShadow], () => createTerrain(u, H));
  scene.add(terrain.mesh);

  const S = {}, exposed = {}, mirrored = [terrain.mesh];
  for (const [name, make, flags, node] of SYSTEMS) {
    const args = flags.includes('h') ? [u, H] : [u];
    const sys = S[name] = flags.includes('r') ? make(...args) : hot(make, D, () => make(...args));
    if (node) scene.add(sys[node]);
    if (flags.includes('x')) exposed[name] = sys;
    if (flags.includes('m')) mirrored.push(sys[node]);
  }
  const {
    canola, canopy, road, ditch, flowers, cars, power, waves, sloughs, yards, cereal, legumes, forage, tufts, cattails,
    cattailsFar, hay, lakes, rail, trains, birds, boids, insects, machines, dust, nightLights, roadside, crossings, belts,
    cattle, fowl, farTrees, turbines, trees, bluffs, skyDome,
  } = S;
  canopy.mesh.name = 'far-canopy';
  road.mesh.name = 'road';
  const sky = skyDome.mesh; // follows the camera
  sky.name = 'sky';

  let lastParams = params;
  let lastT = 0;
  let adaptNow = { on: false, A: 1 }; // the twilight adaptation of the last apply (skystate.js)
  const wind = {}; // readout for the bridge
  function apply(p, t) {
    lastParams = p;
    lastT = t;
    for (const k of Object.keys(p)) if (u[k]) u[k].value = p[k];
    u.time.value = t;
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
    adaptNow = applySky(u, p, t);
    fieldMemoFrame(p);
    for (const s of [canola, canopy, road]) s.apply(p);
    turbines.apply(p, t);
    trees.apply(p, (x, z) => groundYcpu(p, x, z));
    for (const s of [bluffs, ditch, flowers, cereal, legumes, forage, tufts, cattails, cattailsFar, hay, lakes, waves, rail]) s.apply(p);
  }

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
    release(terrain);
    release(treeShadow);
    for (const [name, , flags] of SYSTEMS) if (!flags.includes('r')) release(S[name]);
    for (const sys of [myClouds, myAtmo, ground]) release(sys);
  }

  // passes that must run before the scene renders at a given size (the half-resolution clouds); every render path
  // calls it: the live loop (main.js) and shots and benches (shot.js)
  scene.userData.prerender = (r, cam, w, h) => u.clouds.prerender(r, cam, w, h);

  return { scene, apply, follow, dispose, wind, clouds: u.clouds, treeShadow, ...exposed, storms: () => stormList };
}
