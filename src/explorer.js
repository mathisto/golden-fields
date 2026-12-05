// Explorer mode (Matt, 2026-12-04): click anything in the world and read what we know about it, wiki style. Toggled
// with I or the panel's button (remembered per browser). A click casts the camera ray against the same CPU twins the
// shaders use: vehicles, trains and machines (their eyes), turbines, cattle, then the ground (bluff crowns and belt
// rows raise it), and the ground point is classified from the outside in: lot, road, rail, slough, trees, field.
// The card shows live numbers for the thing, the header comment of each file that draws it (the why, kept next to the
// code), the research docs, the decisions that shaped it, and the functions themselves. Sources and docs come in as
// lazy raw chunks (import.meta.glob), so this works on the production build too and costs nothing until a click.
import * as THREE from 'three/webgpu';
import { groundYcpu, roadClearCpu, roadDcpu } from './road.js';
import { fieldAtCpu, fieldsOfQuarterCpu, gridRoadCpu, CROPS, CROP, NATIVE, PASTURE, HAY, RAIL_ROW } from './landcover.js';
import { yardAtCpu, yardOfCpu, townCpu, TOWN_X0, TOWN_X1, TOWN_HALF, TOWN_SPACING, TOWN_Z0 } from './yards.js';
import { bluffSDcpu, listBluffs } from './bluff.js';
import { listSloughs, basinSD } from './slough.js';
import { beltsAt, BELT_SPECIES } from './shelterbelts.js';
import { placeTurbines, rotorCpu, MAX_TURBINES } from './turbines.js';
import { herdsAt } from './cattle.js';
import { swaleCpu } from './swale.js';
import { lakeLevelCpu } from './valley.js';
import { combinePlan, combineS, COMBINE } from './harvest.js';
import { vehicleEyes } from './cars.js';
import { trainEyes } from './trains.js';
import { machineEyes } from './machinery.js';

const SRC = import.meta.glob('/src/**/*.js', { query: '?raw', import: 'default' });
const DOCS = import.meta.glob(['/docs/research/**/*.md', '/docs/DECISIONS.md', '!/docs/research/abandoned/**'], { query: '?raw', import: 'default' });
const KEY = 'fields:explore';
const Q = 804.672; // a quarter section, m (landcover.js)

// ---------- what each kind of thing is: the card's sources ----------
// code: [file, function names...] (the file's header comment is the "how it works"); docs under docs/; dec: the
// decision log rows that mention it
const R = (s) => `research/${s}`;
const ENT = {
  canola: { t: 'Canola', s: 'Brassica napus in July bloom, the gold that fills most of the hero quarters. Near plants are built per frame in the vertex shader from the world cell; the far canopy shades what a blooming field looks like at a distance.',
    code: [['plant/canola.js', 'plantCore', 'plantOf'], ['plant/canopy.js', 'shellHeight'], ['landcover.js', 'fieldAtCpu']],
    docs: [R('grass-wind/SYNTHESIS.md'), R('grass-wind/06-real-prairie.md'), R('canola-pixels/02-techniques.md')], dec: /canola|gold share|floret/i },
  wheat: { t: 'Spring wheat', s: 'Hard red spring wheat, green-gold in July. The far shell is the crop mass; near the camera, stems and heads stand out of it and bend in the shared wind.',
    code: [['cereal.js', 'createCereal'], ['fartufts.js', 'createFarTufts'], ['plant/canopy.js', 'shellHeight']], docs: [R('grass-far/01-look-and-render.md'), R('landcover/01-crop-mosaic.md')], dec: /wheat|cereal/i },
  ripe: { t: 'Winter wheat at harvest', s: 'Ripe winter wheat, golden straw. Half of these fields have a combine working them on a closed-form schedule; every shader asks the same schedule whether the crop at a point is cut yet.',
    code: [['harvest.js', 'combinePlan', 'layout', 'combineAt', 'delta'], ['plant/canopy.js', 'shellHeight'], ['landcover.js', 'fieldAtCpu']],
    docs: [R('machinery/combine.md'), R('grass-far/01-look-and-render.md')], dec: /harvest|combine|ripe|stubble/i },
  durum: { t: 'Durum wheat', s: 'Durum, the pasta wheat of southern Saskatchewan: drawn like the spring wheat, a bluer green with longer awns.',
    code: [['cereal.js', 'createCereal'], ['fartufts.js', 'createFarTufts']], docs: [R('landcover/01-crop-mosaic.md')], dec: /durum|cereal/i },
  lentils: { t: 'Lentils', s: 'A low canopy of fine pinnate leaves with small pale flowers, about 35 cm. Leaf clusters are drawn as small quads whose leaflets are cut analytically in the fragment shader.',
    code: [['legumes.js', 'createLegumes']], docs: [R('legumes/SYNTHESIS.md'), R('legumes/01-pea-lentil-look.md')], dec: /lentil|legume|pulse/i },
  peas: { t: 'Field peas', s: 'Semi-leafless field peas: a tangle of tendrils, white flowers and young pods, about 55 cm.',
    code: [['legumes.js', 'createLegumes']], docs: [R('legumes/SYNTHESIS.md'), R('legumes/01-pea-lentil-look.md')], dec: /\bpeas?\b|legume|pulse/i },
  flax: { t: 'Flax', s: 'Flax in its morning bloom: a sky-blue haze over thin stems that closes by early afternoon.',
    code: [['cereal.js', 'createCereal'], ['plant/canopy.js', 'shellHeight']], docs: [R('legumes/02-flax-hay-pasture.md')], dec: /flax/i },
  pasture: { t: 'Pasture', s: 'Tame grass grazed short, with the rank tufts cattle leave. Near blades come from a camera-following grid; past 25 m the far tufts take over.',
    code: [['forage.js', 'createForage'], ['fartufts.js', 'createFarTufts']], docs: [R('legumes/02-flax-hay-pasture.md'), R('grass-far/01-look-and-render.md')], dec: /pasture|forage|grass/i },
  hay: { t: 'Hay field', s: 'Alfalfa and tame grass in July: standing, cut into windrows, or baled. Windrowers and balers work them on a closed-form schedule, so every windrow and bale is where the schedule says.',
    code: [['hay.js', 'cutterPlan', 'balerPlan', 'baleDrops'], ['tracks.js', 'hayTracks', 'cutHay']], docs: [R('legumes/02-flax-hay-pasture.md'), R('machinery/SYNTHESIS.md')], dec: /\bhay\b|bale|windrow/i },
  native: { t: 'Native grass', s: 'Native mixed-grass prairie: the rail right-of-way and the valley walls, never ploughed.',
    code: [['forage.js', 'createForage'], ['fartufts.js', 'createFarTufts'], ['landcover.js', 'valleyCoverCpu']], docs: [R('grass-far/01-look-and-render.md'), R('valleys/02-slopes-cover.md')], dec: /native|grass/i },
  woods: { t: 'Valley woods', s: 'Aspen woods on the north-facing valley walls, where the snow lies longest and the soil stays moist.',
    code: [['landcover.js', 'valleyCoverCpu', 'valleyWoods'], ['fartrees.js', 'createFarTrees']], docs: [R('valleys/02-slopes-cover.md'), R('trees/05-real-prairie-trees.md')], dec: /valley|woods/i },
  bluff: { t: 'Aspen bluff', s: 'A bluff: a stand of trembling aspen in a moist low, the prairie’s native tree. Each tree is a pure function of its seed built in the vertex shader; the bluff’s outline is a signed-distance field every system samples.',
    code: [['bluff.js', 'bluffCellCpu', 'bluffSDcpu'], ['trees.js', 'treeOf'], ['bluffmesh.js'], ['fartrees.js']], docs: [R('trees/SYNTHESIS.md'), R('trees-near/SYNTHESIS.md'), R('trees-near/03-aspen.md'), R('trees/05-real-prairie-trees.md')], dec: /tree|bluff|aspen/i },
  belt: { t: 'Field shelterbelt', s: 'A shelterbelt on a quarter line: rows planted to break the westerly wind, many since pulled out for big machinery.',
    code: [['shelterbelts.js', 'beltsAt']], docs: [R('trees/06-shelterbelts.md')], dec: /shelterbelt|belt/i },
  slough: { t: 'Slough', s: 'A prairie pothole: a small wetland in low ground left by the glaciers. In July it may hold open water, be a wet meadow, have dried to a basin, or be cropped through.',
    code: [['slough.js', 'sloughCellCpu', 'sloughSDCpu'], ['cattails.js'], ['waterfowl.js', 'fowlOf']], docs: [R('wet-lows/SYNTHESIS.md'), R('wetlands/SYNTHESIS.md'), R('wet-lows/01-seasonal-wetlands.md')], dec: /slough|wetland|pothole|waterfowl/i },
  swale: { t: 'Grassed swale', s: 'A green drainage swale meandering through the crop, as in Matt’s reference photo 2.',
    code: [['swale.js', 'swaleCpu', 'swaleSW']], docs: [R('wet-lows/02-swales-and-waterways.md')], dec: /swale/i },
  turbine: { t: 'Wind turbine', s: 'A utility-scale turbine sized from Golden South near Assiniboia: 100 m hub. Each rotor faces the shared wind and turns at the rate its tip-speed ratio sets, capped at rated speed.',
    code: [['turbines.js', 'placeTurbines', 'rotorCpu', 'bladeAt']], docs: [R('turbines/01-look.md'), R('wind/SYNTHESIS.md')], dec: /turbine|rotor/i },
  yard: { t: 'Farmyard', s: 'A farmstead on about one quarter in ten: a house, a quonset, a machine shed, a row of hopper bins, inside a three-row shelterbelt.',
    code: [['yards.js', 'yardOfCpu', 'yardAtCpu'], ['farmyards.js', 'createFarmyards']], docs: [R('buildings/01-farm-buildings.md'), R('landcover/02-farmyards-lines.md'), R('buildings/02-procedural-materials.md')], dec: /yard|building|bin|quonset/i },
  town: { t: 'Rail town', s: 'A small town on the CP line, every ~14 km, with its grain elevators beside the track.',
    code: [['yards.js', 'townCpu'], ['farmyards.js', 'createFarmyards']], docs: [R('rail/03-elevators.md'), R('buildings/01-farm-buildings.md')], dec: /town|elevator/i },
  highway: { t: 'Highway 1', s: 'The Trans-Canada, four-lane divided: two carriageways across a depressed median. The road is a field the ground, the plants and the canopy all sample.',
    code: [['road.js', 'roadDcpu', 'groundYcpu'], ['roadmesh.js']], docs: [R('cars/01-highway1-traffic.md'), R('roadside/SYNTHESIS.md')], dec: /highway|road/i },
  ditch: { t: 'Highway ditch', s: 'The verge and ditch beside Highway 1: a mown strip by the shoulder, then tall grass and July wildflowers.',
    code: [['ditchgrass.js'], ['ditchflowers.js']], docs: [R('wetlands/02-wildflowers.md'), R('grass-wind/SYNTHESIS.md')], dec: /ditch|wildflower/i },
  grid: { t: 'Grid road', s: 'A gravel grid road on the survey lines, one every mile north-south and every two miles east-west, with pickups and grain trucks raising dust.',
    code: [['landcover.js', 'gridRoadCpu'], ['dust.js']], docs: [R('dust/SYNTHESIS.md'), R('dust/01-grid-road-traffic.md')], dec: /grid road|gravel|dust/i },
  rail: { t: 'CP main line', s: 'Two tracks 4.3 m apart, 650 m west of the highway, riding 1 m above the prairie and crossing the valley on a steel trestle.',
    code: [['rail.js', 'railDeckCpu', 'createRail']], docs: [R('rail/SYNTHESIS.md'), R('rail/01-track.md')], dec: /rail|trestle|track/i },
  car: { t: 'Highway traffic', s: 'Traffic is a field, not agents: every vehicle is a pure function of seed and time, so riding along is exact at any moment. Double-click to ride.',
    code: [['cars.js', 'trafficAt', 'slotVehicles', 'vehicleEyes']], docs: [R('cars/SYNTHESIS.md'), R('cars/01-highway1-traffic.md'), R('cars/13-prairie-heavies.md')], dec: /car|truck|traffic|vehicle/i },
  gridcar: { t: 'Grid-road traffic', s: 'Pickups and grain trucks on the gravel, each trailing a stateless dust plume. Double-click to ride.',
    code: [['cars.js', 'gridTrafficAt', 'vehicleEyes'], ['dust.js']], docs: [R('dust/SYNTHESIS.md'), R('dust/02-dust-plumes.md')], dec: /grid|dust|pickup/i },
  train: { t: 'Freight train', s: 'A grain train on the CP line: two locomotives, ~70 covered hoppers, a mid-train remote and ~70 more. Double-click to ride.',
    code: [['trains.js', 'consist', 'trainsAround', 'trainEyes']], docs: [R('rail/02-trains.md'), R('rail/SYNTHESIS.md')], dec: /train|hopper|locomotive/i },
  combine: { t: 'Combine', s: 'A class 8 combine straight-cutting winter wheat with a 12.2 m draper header at 6 km/h: two headland rounds, then back-and-forth lands. Its reel, rotary screen and spreaders turn. Double-click to ride in the cab.',
    code: [['machinery.js', 'combine', 'machinesAround'], ['harvest.js', 'combinePlan', 'combineAt']], docs: [R('machinery/combine.md'), R('machinery/03-coverage-paths.md')], dec: /combine|harvest/i },
  sprayer: { t: 'Sprayer', s: 'A self-propelled sprayer on the tramlines with a 36.6 m boom. Double-click to ride.',
    code: [['machinery.js', 'sprayer', 'machinesAround'], ['tracks.js', 'sprayLinesCpu']], docs: [R('machinery/SYNTHESIS.md'), R('machinery/02-machines.md'), R('machinery/04-wheel-tracks.md')], dec: /spray/i },
  cutter: { t: 'Windrower', s: 'A self-propelled windrower laying cut hay into windrows. Double-click to ride.',
    code: [['machinery.js', 'windrower', 'machinesAround'], ['hay.js', 'cutterPlan']], docs: [R('machinery/SYNTHESIS.md'), R('machinery/02-machines.md')], dec: /windrow/i },
  baler: { t: 'Tractor and baler', s: 'A tractor pulling a round baler down the windrows, dropping a net-wrapped bale every 90-150 m. Double-click to ride.',
    code: [['machinery.js', 'tractor', 'baler', 'machinesAround'], ['hay.js', 'balerPlan', 'baleDrops']], docs: [R('machinery/SYNTHESIS.md'), R('legumes/02-flax-hay-pasture.md')], dec: /bale/i },
  plane: { t: 'Spray plane', s: 'An aerial applicator working a field in low passes. Double-click to ride.',
    code: [['machinery.js', 'plane', 'machinesAround']], docs: [R('machinery/SYNTHESIS.md'), R('machinery/01-field-operations.md')], dec: /aerial|plane/i },
  cattle: { t: 'Cattle', s: 'A cow-calf herd on summer pasture: the herd drifts, each animal wanders around its place in it, and the share lying down follows the sun.',
    code: [['cattle.js', 'herdsAt']], docs: [R('cattle/SYNTHESIS.md'), R('cattle/01-facts.md')], dec: /cattle|herd|cow/i },
  lake: { t: 'Valley lake', s: 'A lake on the valley floor, as the Qu’Appelle chain fills its floor: the sky in the mirror direction, a sun glint, ripples.',
    code: [['lakes.js', 'createLakes'], ['valley.js', 'lakeLevelCpu']], docs: [R('valleys/SYNTHESIS.md'), R('valleys/01-valley-shape.md')], dec: /lake|valley/i },
  sky: { t: 'Sky and clouds', s: 'One physical atmosphere (Hillaire 2020 LUTs) and one volumetric cumulus field, both drifting with the one wind, so a cloud and its shadow move together.',
    code: [['sky.js'], ['atmosphere.js'], ['clouds.js']], docs: [R('sky-clouds/SYNTHESIS.md'), R('sky-clouds/04-prairie-sky.md'), R('sky-clouds/05-modeling-gaps.md')], dec: /sky|cloud|atmosphere|sun/i },
};
const CROP_KIND = ['canola', 'wheat', 'durum', 'lentils', 'peas', 'flax', 'pasture', 'native', 'woods'];
const SLOUGH_STATE = ['open water', 'wet meadow', 'dry basin', 'cropped through'];
const HAY_STATE = ['grazed', 'standing', 'cut into windrows', 'baled'];

// ---------- picking ----------
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const m = (v) => `${v < 10 ? v.toFixed(1) : Math.round(v).toLocaleString('en-US')} m`;
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const heading = (hx, hz) => COMPASS[Math.round((((Math.atan2(hx, -hz) * 180) / Math.PI + 360) % 360) / 45) % 8]; // -z is north

function eyesNear(p, t, x, z, r) {
  return [...vehicleEyes(p, t, x, z, r), ...trainEyes(p, t, z, r), ...machineEyes(p, t, x, z, r)];
}
const eyeKind = (k) => (k[0] === 'h' ? 'car' : k[0] === 'g' ? 'gridcar' : k[0] === 't' ? 'train' : k.match(/^m([a-z]+)/)[1]);

// distance from the ray (o, d) to point c, and how far along it: [off, along]
function rayPoint(o, d, c) {
  const v = c.clone().sub(o), along = v.dot(d);
  return [v.sub(d.clone().multiplyScalar(along)).length(), along];
}

// the ground under the ray, raised by bluff crowns and belt rows (trees stop the ray before the ground behind them)
function marchGround(p, o, d, belts) {
  const hMid = 0.7 * (p.treeHeightMin + p.treeHeightMax) / 2; // ponytail: one crown height for every bluff; bluffCellCpu's H if a pick misses a bluff's top
  const surf = (x, z) => {
    let g = groundYcpu(p, x, z);
    if (p.bluffs > 0.5 && bluffSDcpu(p, x, z) < 0) g += hMid;
    for (const b of belts) {
      const sp = BELT_SPECIES[b.sp] ?? BELT_SPECIES[1], c = b.ew ? z : x, a = b.ew ? x : z;
      if (Math.abs(c - b.c) < sp.W && a > b.a0 && a < b.a1) { g += sp.H * 0.9; break; }
    }
    return g;
  };
  const above = (t) => o.y + d.y * t - surf(o.x + d.x * t, o.z + d.z * t);
  let t0 = 0, t = 0.3;
  while (t < 20000) {
    if (above(t) < 0) {
      for (let k = 0; k < 24; k++) { const mid = (t0 + t) / 2; if (above(mid) < 0) t = mid; else t0 = mid; }
      return t;
    }
    t0 = t; t += Math.max(0.25, t * 0.008);
  }
  return null;
}

// what the ray hits first: { kind, at: Vector3, dist, key?, rec? }
function pickRay(p, tm, o, d) {
  const cx = o.x, cz = o.z;
  const belts = p.shelterbelts > 0 ? beltsAt(p, cx, cz, 3000) : [];
  const tg = marchGround(p, o, d, belts);
  let best = null;
  const take = (hit) => { if ((tg === null || hit.dist < tg + 2) && (!best || hit.dist < best.dist)) best = hit; };
  for (const v of eyesNear(p, tm, cx, cz, 3000)) { // as the ride pick (main.js): the body's middle
    const c = v3(v.x - v.hx * v.len * 0.4, v.y - 1, v.z - v.hz * v.len * 0.4), [off, along] = rayPoint(o, d, c);
    if (along > 1 && off < Math.max(v.len * 0.45, 2.5, along * 0.006)) take({ kind: eyeKind(v.key), key: v.key, at: c, dist: along });
  }
  if (p.turbines > 0.5) {
    const out = new Float32Array(MAX_TURBINES * 4), n = placeTurbines(p, cx, cz, out);
    for (let i = 0; i < n; i++) {
      const [x, y, z] = out.subarray(i * 4, i * 4 + 3), hub = v3(x, y + p.hubHeight, z);
      const [offH, alH] = rayPoint(o, d, hub);
      // the tower: the ray's nearest approach to the vertical through the base, within its height
      const w = v3(x - o.x, 0, z - o.z), dh = Math.hypot(d.x, d.z) || 1e-6, along = (w.x * d.x + w.z * d.z) / (dh * dh);
      const py = o.y + d.y * along - y, offT = Math.hypot(o.x + d.x * along - x, o.z + d.z * along - z);
      const tol = Math.max(3, along * 0.004);
      if (alH > 1 && offH < p.rotorDiameter / 2) take({ kind: 'turbine', rec: i, at: hub, dist: alH - p.rotorDiameter / 4 });
      else if (along > 1 && offT < tol && py > 0 && py < p.hubHeight) take({ kind: 'turbine', rec: i, at: v3(x, y + py, z), dist: along });
    }
  }
  const herds = herdsAt(p, tm, cx, cz);
  for (const a of herds) {
    const c = v3(a[0], groundYcpu(p, a[0], a[1]) + 0.8 * a[2], a[1]), [off, along] = rayPoint(o, d, c);
    if (along > 1 && off < Math.max(1.1 * a[2], along * 0.003)) take({ kind: 'cattle', at: c, dist: along, rec: a });
  }
  if (best) return best;
  if (tg === null) return { kind: 'sky', at: o.clone().add(d.clone().multiplyScalar(4000)), dist: Infinity };
  const at = o.clone().add(d.clone().multiplyScalar(tg));
  return { kind: classify(p, at.x, at.z, belts), at, dist: tg };
}

// the ground point, from the outside in
function classify(p, x, z, belts) {
  if (yardAtCpu(p, x, z)) return yardOfCpu(p, Math.floor(x / Q), Math.floor(z / Q)) && !inTown(p, x, z) ? 'yard' : 'town';
  if (p.road > 0.5) { const r = roadClearCpu(p, x, z); if (r < 7.5) return 'highway'; if (r < 32) return 'ditch'; }
  if (gridRoadCpu(p, x, z) < 6) return 'grid';
  if (p.rail > 0.5 && Math.abs(x - p.railX) < 6) return 'rail';
  const sl = []; listSloughs(p, x, z, 120, sl);
  if (sl.some((b) => basinSD(b, x, z) < 0)) return 'slough';
  if (p.bluffs > 0.5 && bluffSDcpu(p, x, z) < 0) return 'bluff';
  for (const b of belts) {
    const sp = BELT_SPECIES[b.sp] ?? BELT_SPECIES[1], c = b.ew ? z : x, a = b.ew ? x : z;
    if (Math.abs(c - b.c) < sp.W + 2 && a > b.a0 && a < b.a1) return 'belt';
  }
  const f = fieldAtCpu(p, x, z);
  if (p.valley > 0.5 && groundYcpu(p, x, z) < lakeLevelCpu(p)) return 'lake';
  if (f.crop !== PASTURE && f.crop < NATIVE) { const sw = swaleCpu(p, x, z); if (sw.d < sw.hw) return 'swale'; }
  if (f.crop === PASTURE && f.hay !== HAY.pasture) return 'hay';
  if (f.crop === CROP.WHEAT && f.hay === 1) return 'ripe';
  return CROP_KIND[f.crop] ?? 'native';
}
function inTown(p, x, z) {
  if (p.rail < 0.5 || x < p.railX + TOWN_X0 || x > p.railX + TOWN_X1) return false;
  return Math.abs(z - townCpu(p, Math.floor((z - TOWN_Z0) / TOWN_SPACING + 0.5)).zc) < TOWN_HALF;
}

// ---------- live numbers for the picked thing ----------
function fieldRect(p, x, z) {
  const f = fieldAtCpu(p, x, z);
  return fieldsOfQuarterCpu(p, Math.floor(x / Q), Math.floor(z / Q))
    .find((r) => r.id === f.id && x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) ?? null; // (the rail splits a field: same id each side)
}
function live(app, sel) {
  const p = app.state.params, t = app.state.t, c = app.state.cam;
  const { x, z } = sel.at, y = groundYcpu(p, x, z);
  const rows = [];
  if (sel.key) { // a moving thing: found again by its key round where it was
    const v = eyesNear(p, t, x, z, 300).find((e) => e.key === sel.key);
    if (!v) return [['status', 'out of range']];
    sel.at.set(v.x - v.hx * v.len * 0.4, v.y - 1, v.z - v.hz * v.len * 0.4);
    rows.push(['heading', heading(v.hx, v.hz)], ['length', m(v.len)], ['id', sel.key]);
  }
  if (sel.kind !== 'sky') rows.push(['distance', m(Math.hypot(sel.at.x - c.x, sel.at.z - c.z))],
    ['position', `x ${Math.round(sel.at.x)}  z ${Math.round(sel.at.z)}`], ['elevation', `${y.toFixed(1)} m`]);
  const field = () => {
    const f = fieldAtCpu(p, x, z), r = fieldRect(p, x, z);
    rows.push(['crop', CROPS[f.crop] ?? (f.crop === NATIVE ? 'native grass' : 'woods')], ['field', `#${(f.id % 100000).toString().padStart(5, '0')}`],
      ['quarter', `${Math.floor(x / Q)}, ${Math.floor(z / Q)}`]);
    if (r) rows.push(['size', `${Math.round(r.x1 - r.x0)} × ${Math.round(r.z1 - r.z0)} m  (${(((r.x1 - r.x0) * (r.z1 - r.z0)) / 1e4).toFixed(0)} ha)`]);
    rows.push(['to the edge', m(f.edge)]);
    return { f, r };
  };
  switch (sel.kind) {
    case 'ripe': {
      const { f, r } = field(), pl = r && combinePlan(p, { ...f, ...r, ns: f.ns });
      if (pl) {
        rows.push(['harvest', pl.state === 'work' ? 'combine working' : pl.state === 'done' ? 'harvested' : 'not started']);
        if (pl.state === 'work') {
          const s = combineS(pl, t);
          rows.push(['progress', s >= pl.S ? 'done, idle until the cycle restarts' : `${Math.round((s / pl.S) * 100)}% of ${(pl.S / 1000).toFixed(1)} km`],
            ['header', `${COMBINE.W} m at ${(COMBINE.v * 3.6).toFixed(0)} km/h`]);
        }
      }
      break;
    }
    case 'hay': { const { f } = field(); rows.push(['state', HAY_STATE[f.hay]], ['rows run', f.ns ? 'north-south' : 'east-west']); break; }
    case 'canola': case 'wheat': case 'durum': case 'lentils': case 'peas': case 'flax': case 'pasture': case 'native': case 'swale': field(); break;
    case 'bluff': {
      const bl = []; listBluffs(p, x, z, 400, bl);
      const b = bl.sort((a, b2) => Math.hypot(a.cx - x, a.cz - z) - Math.hypot(b2.cx - x, b2.cz - z))[0];
      if (b) rows.push(['bluff', `#${b.id}`], ['size', `${Math.round(2 * b.R * b.aspect)} × ${Math.round(2 * b.R)} m`], ['crown height', m(b.H)], ['to the edge', m(-bluffSDcpu(p, x, z))]);
      break;
    }
    case 'slough': {
      const sl = []; listSloughs(p, x, z, 120, sl);
      const b = sl.find((s) => basinSD(s, x, z) < 0);
      if (b) rows.push(['state', SLOUGH_STATE[b.state] + (b.salt ? ', salt rim' : '')], ['size', `${Math.round(2 * b.R * b.aspect)} × ${Math.round(2 * b.R)} m`], ['slough', `#${b.id}`]);
      break;
    }
    case 'belt': {
      const b = beltsAt(p, x, z, 50).find((bb) => Math.abs((bb.ew ? z : x) - bb.c) < 12);
      if (b) rows.push(['species', ['caragana hedge', 'green ash, elm, maple', 'poplar', 'white spruce'][b.sp] ?? '?'],
        ['height', m(BELT_SPECIES[b.sp].H)], ['length', m(b.a1 - b.a0)], ['runs', b.ew ? 'east-west' : 'north-south']);
      break;
    }
    case 'turbine': {
      const r = rotorCpu(p, t);
      rows.push(['hub wind', `${r.hubWind.toFixed(1)} m/s`], ['rotor', `${r.rpm.toFixed(1)} rpm`], ['tip speed', `${((r.rpm * Math.PI * p.rotorDiameter) / 60).toFixed(0)} m/s`],
        ['hub height', m(p.hubHeight)], ['rotor diameter', m(p.rotorDiameter)]);
      break;
    }
    case 'yard': { const yd = yardOfCpu(p, Math.floor(x / Q), Math.floor(z / Q)); if (yd) rows.push(['yard', `#${yd.id % 100000}`], ['lot', '170 × 170 m']); break; }
    case 'town': { const tw = townCpu(p, Math.floor((z - TOWN_Z0) / TOWN_SPACING + 0.5)); rows.push(['town', `#${tw.k}`], ['main street', `${Math.round(tw.z0)} to ${Math.round(tw.z1)} z`]); break; }
    case 'highway': case 'ditch': rows.push(['from centerline', m(Math.abs(roadDcpu(p, x, z)))], ['traffic', `${p.trafficSpeed} km/h`]); break;
    case 'rail': rows.push(['from the line', m(Math.abs(x - p.railX))], ['right-of-way', `${RAIL_ROW * 2} m`]); break;
    case 'cattle': {
      const h = herdsAt(p, t, x, z, true).herds
        .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
      if (h) rows.push(['herd', `${h.n} head`], ['herd', `#${h.id % 100000}`]);
      break;
    }
    case 'sky': rows.push(['sun', `${p.sunElevation.toFixed(1)}° up`], ['cloud cover', `${Math.round(p.cloudCover * 100)}%`], ['cloud base', m(p.cloudBase)]); break;
  }
  return rows;
}

// ---------- sources ----------
const load = (glob, path) => (glob[path] ? glob[path]() : Promise.reject(new Error(`missing ${path}`)));
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// the file's leading comment block, without the slashes
function header(src) {
  const out = [];
  for (const l of src.split('\n')) { if (!l.startsWith('//')) break; out.push(l.replace(/^\/\/ ?/, '')); }
  return out.join('\n');
}
// a header comment as prose: hard-wrapped lines joined into paragraphs, the indented "term  text" lines into a list
function noteHTML(text) {
  const out = []; let para = [], list = [];
  const flush = () => {
    if (para.length) out.push(`<p>${esc(para.join(' '))}</p>`);
    if (list.length) out.push(`<dl class="terms">${list.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`);
    para = []; list = [];
  };
  for (const l of text.split('\n')) {
    const ind = l.match(/^\s*/)[0].length, item = ind >= 2 && ind <= 4 && l.match(/^\s+(\S.*?)\s{2,}(?:- )?(\S.*)$/);
    if (!l.trim()) flush();
    else if (item) { if (para.length) flush(); list.push([item[1], item[2]]); }
    else if (ind > 4 && list.length) list[list.length - 1][1] += ` ${l.trim()}`;
    else { if (list.length) flush(); para.push(l.trim()); }
  }
  flush();
  return out.join('');
}
// a function or const by name, with the comment above it: [first line number, text]
function extract(src, name) {
  const L = src.split('\n'), re = new RegExp(`^(\\s*)(export )?(async )?(function ${name}\\b|const ${name}\\b)`);
  const i = L.findIndex((l) => re.test(l));
  if (i < 0) return null;
  const ind = L[i].match(re)[1];
  let a = i, b = i;
  while (a > 0 && L[a - 1].startsWith(`${ind}//`)) a--;
  const opens = (L[i].match(/[{(]/g) ?? []).length, closes = (L[i].match(/[})]/g) ?? []).length;
  if (opens > closes) while (b < L.length - 1 && !new RegExp(`^${ind}[})]`).test(L[++b]));
  return [a + 1, L.slice(a, b + 1).join('\n')];
}
function codeHTML(first, text) {
  return text.split('\n').map((l, k) => {
    const ci = l.search(/(^|\s)\/\/ /), code = ci < 0 ? l : l.slice(0, ci), com = ci < 0 ? '' : l.slice(ci);
    return `<span class="n">${first + k}</span>${esc(code)}${com ? `<span class="c">${esc(com)}</span>` : ''}`;
  }).join('\n');
}
// enough markdown for our docs: headings, lists, tables, fences, paragraphs, inline code, bold, links as text
function md(src) {
  const inline = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  const out = [], L = src.split('\n');
  for (let i = 0; i < L.length; i++) {
    const l = L[i];
    if (l.startsWith('```')) { const b = []; while (++i < L.length && !L[i].startsWith('```')) b.push(L[i]); out.push(`<pre>${esc(b.join('\n'))}</pre>`); continue; }
    const h = l.match(/^(#{1,4}) (.*)/);
    if (h) { out.push(`<h${h[1].length + 2}>${inline(h[2])}</h${h[1].length + 2}>`); continue; }
    if (l.startsWith('|')) {
      const rows = []; for (; i < L.length && L[i].startsWith('|'); i++) if (!/^\|[\s:|-]+\|$/.test(L[i])) rows.push(L[i].slice(1, -1).split('|'));
      i--; out.push(`<table>${rows.map((r, k) => `<tr>${r.map((c) => `<${k ? 'td' : 'th'}>${inline(c.trim())}</${k ? 'td' : 'th'}>`).join('')}</tr>`).join('')}</table>`); continue;
    }
    if (/^\s*([-*]|\d+\.) /.test(l)) {
      const items = [];
      for (; i < L.length && /^\s*([-*]|\d+\.) |^\s{2,}\S/.test(L[i]); i++) {
        if (/^\s*([-*]|\d+\.) /.test(L[i])) items.push(L[i].replace(/^\s*([-*]|\d+\.) /, ''));
        else items[items.length - 1] += ` ${L[i].trim()}`;
      }
      i--; out.push(`<ul>${items.map((t) => `<li>${inline(t)}</li>`).join('')}</ul>`); continue;
    }
    if (!l.trim()) continue;
    const para = [l]; while (i + 1 < L.length && L[i + 1].trim() && !/^(#|\||```|\s*([-*]|\d+\.) )/.test(L[i + 1])) para.push(L[++i]);
    out.push(`<p>${inline(para.join(' '))}</p>`);
  }
  return out.join('');
}
// the decision log rows matching a kind: [{ date, who, text }], newest first
let decisions = null;
async function decisionsFor(re) {
  decisions ??= load(DOCS, '/docs/DECISIONS.md').then((s) => {
    const rows = []; let who = 'MATT';
    for (const l of s.split('\n')) {
      if (l.startsWith('## ')) who = /AUTO/.test(l) ? 'AUTO' : /Open/.test(l) ? 'OPEN' : 'MATT';
      const c = /^\| \d{4}-\d\d-\d\d \|/.test(l) && l.replace(/\|\s*$/, '').slice(2).split(' | ');
      if (c) rows.push({ date: c[0], who, text: c[1], where: c[2] ?? '' }); // AUTO rows: Date | Decision | Where | How to change
    }
    return rows;
  });
  return (await decisions).filter((r) => re.test(r.text) || re.test(r.where)).sort((a, b) => b.date.localeCompare(a.date));
}
const docTitle = (path, src) => src.match(/^# (.*)/m)?.[1] ?? path.split('/').pop();

// ---------- the card ----------
const CSS = `
#explore { position: absolute; left: 8px; top: 96px; bottom: 8px; z-index: 3; width: min(clamp(420px, 30vw, 720px), calc(100vw - 16px));
  overflow-y: auto; overscroll-behavior: contain; padding: 14px 18px 18px; border-radius: 6px;
  background: rgb(12 13 12 / 0.92); color: #e8e4d0; font: 13px/1.5 system-ui, sans-serif;
  box-shadow: 0 6px 24px rgb(0 0 0 / 0.35); scrollbar-color: rgb(232 228 208 / 0.22) transparent; scrollbar-width: thin; }
#explore[hidden], #explore-mark[hidden] { display: none; }
#explore.idle { bottom: auto; }
#explore ::selection { background: #e2bd3c; color: #0e0f0d; }
#explore header { display: flex; align-items: start; gap: 12px; }
#explore h1 { flex: 1; margin: 0; font-size: 19px; font-weight: 600; line-height: 1.25; text-wrap: balance; }
#explore .lede { margin: 6px 0 0; color: #d6d1ba; max-width: 62ch; }
#explore .hint { margin: 0; color: #aaa58f; }
#explore .hint kbd { font: 12px ui-monospace, monospace; color: #e8e4d0; padding: 0 4px; border: 1px solid rgb(232 228 208 / 0.16); border-radius: 3px; }
#explore h2 { margin: 22px 0 6px; font-size: 13px; font-weight: 600; color: #e2bd3c; letter-spacing: 0.02em; }
#explore dl { margin: 0; display: grid; grid-template-columns: max-content 1fr; gap: 1px 16px; font: 12px/1.6 ui-monospace, monospace; font-variant-numeric: tabular-nums; }
#explore dt { color: #aaa58f; }
#explore dd { margin: 0; }
#explore .note { color: #d6d1ba; }
#explore .note p { margin: 0 0 8px; max-width: 65ch; }
#explore .note dl.terms { margin: 0 0 10px; gap: 4px 12px; font: inherit; max-width: 75ch; }
#explore .note dl.terms dt { font: 12px/1.65 ui-monospace, monospace; }
#explore .file { display: block; margin: 12px 0 4px; font: 12px ui-monospace, monospace; color: #aaa58f; }
#explore details { border-top: 1px solid rgb(232 228 208 / 0.1); }
#explore summary { padding: 7px 0; cursor: pointer; color: #e8e4d0; list-style-position: outside; }
#explore summary:hover { color: #f0cf55; }
#explore summary small { display: block; color: #aaa58f; font: 12px ui-monospace, monospace; }
#explore summary:focus-visible, #explore button:focus-visible { outline: 1px solid #e2bd3c; outline-offset: 2px; border-radius: 2px; }
#explore .doc { padding: 0 0 12px; color: #d6d1ba; }
#explore .doc h3, #explore .doc h4, #explore .doc h5, #explore .doc h6 { margin: 16px 0 4px; font-size: 13px; color: #e8e4d0; }
#explore .doc p, #explore .doc ul { margin: 6px 0; }
#explore .doc ul { padding-left: 18px; }
#explore .doc table { border-collapse: collapse; font-size: 12px; margin: 8px 0; display: block; overflow-x: auto; }
#explore .doc th, #explore .doc td { text-align: left; vertical-align: top; padding: 3px 8px 3px 0; border-bottom: 1px solid rgb(232 228 208 / 0.1); }
#explore code { font: 12px ui-monospace, monospace; color: #e8e4d0; }
#explore pre { margin: 6px 0 12px; padding: 10px 12px; overflow-x: auto; border-radius: 4px; background: #1a1b18;
  font: 11.5px/1.5 ui-monospace, monospace; color: #e8e4d0; tab-size: 2; }
#explore pre .n { display: inline-block; width: 4ch; margin-right: 1.5ch; text-align: right; color: #8d8975; user-select: none; }
#explore pre .c { color: #aaa58f; }
#explore ul.dec { list-style: none; margin: 0; padding: 0; }
#explore ul.dec li { padding: 6px 0; border-top: 1px solid rgb(232 228 208 / 0.1); color: #d6d1ba; }
#explore ul.dec time { font: 12px ui-monospace, monospace; color: #aaa58f; margin-right: 8px; }
#explore ul.dec b { font: 600 11px ui-monospace, monospace; margin-right: 8px; color: #e2bd3c; }
#explore ul.dec b.auto { color: #aaa58f; }
#explore ul.dec small { display: block; margin-top: 2px; font-size: 12px; color: #aaa58f; }
#explore .empty, #explore .err { color: #aaa58f; margin: 0; }
#explore button.x { flex: none; width: 28px; height: 28px; margin: -4px -8px 0 0; display: grid; place-items: center; border: 0;
  border-radius: 4px; background: none; color: #aaa58f; cursor: pointer; }
#explore button.x:hover { color: #e8e4d0; background: rgb(232 228 208 / 0.08); }
#explore-mark { position: absolute; z-index: 2; width: 22px; height: 22px; margin: -11px 0 0 -11px; pointer-events: none;
  border: 1.5px solid #e2bd3c; border-radius: 50%; box-shadow: 0 0 0 1px rgb(12 13 12 / 0.6), inset 0 0 0 1px rgb(12 13 12 / 0.6); }
#explore-mark::after { content: ''; position: absolute; left: 50%; top: 50%; width: 3px; height: 3px; margin: -1.5px 0 0 -1.5px; border-radius: 50%; background: #e2bd3c; }
`;
const X_ICON = '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M3 3l8 8M11 3l-8 8"/></svg>';

export function createExplorer(app, camera) {
  const stage = document.getElementById('stage'), canvas = app.renderer.domElement;
  const style = document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
  const card = stage.appendChild(Object.assign(document.createElement('aside'), { id: 'explore', hidden: true }));
  const mark = stage.appendChild(Object.assign(document.createElement('div'), { id: 'explore-mark', hidden: true }));
  card.setAttribute('aria-live', 'polite');
  let on = false, sel = null, last = 0, gen = 0;
  try { on = localStorage.getItem(KEY) === '1'; } catch {}

  function idle() {
    sel = null; mark.hidden = true; card.className = 'idle';
    card.innerHTML = '<p class="hint">Explorer: click anything to read about it. <kbd>I</kbd> turns it off.</p>';
  }
  function set(v) {
    on = v; card.hidden = !on; canvas.style.cursor = on ? 'crosshair' : '';
    if (on) idle(); else { sel = null; mark.hidden = true; }
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch {}
  }
  set(on);

  async function show(hit) {
    const e = ENT[hit.kind], my = ++gen;
    sel = hit; card.className = ''; mark.hidden = false; last = 0;
    card.innerHTML = `<header><h1>${e.t}</h1><button class="x" aria-label="Close">${X_ICON}</button></header><p class="lede">${e.s}</p>
      <h2>Here</h2><dl class="here"></dl><h2>How it works</h2><div class="how"><p class="empty">Loading the source…</p></div>
      <h2>Research</h2><div class="docs"></div><h2>Decisions</h2><div class="decs"><p class="empty">Loading…</p></div><h2>Code</h2><div class="code"></div>`;
    card.querySelector('.x').onclick = idle;
    card.scrollTop = 0;
    tick(performance.now(), true);
    // the docs: titles now, each rendered when opened
    const docs = card.querySelector('.docs');
    docs.innerHTML = e.docs.map((d) =>
      `<details data-path="/docs/${d}"><summary>${esc(d.replace(/^research\//, ''))}</summary><div class="doc"></div></details>`)
      .join('') || '<p class="empty">No research doc yet.</p>';
    docs.querySelectorAll('details').forEach((el) => el.addEventListener('toggle', async () => {
      const box = el.querySelector('.doc');
      if (!el.open || box.childElementCount) return;
      try {
        const s = await load(DOCS, el.dataset.path); box.innerHTML = md(s.replace(/^# .*\n/, ''));
        el.querySelector('summary').innerHTML = `${esc(docTitle(el.dataset.path, s))}<small>${esc(el.dataset.path.slice(6).replace(/^research\//, ''))}</small>`;
      }
      catch (err) { box.innerHTML = `<p class="err">Could not load ${esc(el.dataset.path)}: ${esc(String(err.message ?? err))}</p>`; }
    }));
    Promise.all(e.docs.map((d) => load(DOCS, `/docs/${d}`).then((s) => [d, s]).catch(() => [d, null]))).then((list) => {
      if (my !== gen) return;
      for (const [d, s] of list) {
        const sm = docs.querySelector(`details[data-path="/docs/${d}"] summary`);
        if (sm && s) sm.innerHTML = `${esc(docTitle(d, s))}<small>${esc(d.replace(/^research\//, ''))}</small>`;
      }
    });
    // the files' header comments and the functions
    const files = await Promise.all(e.code.map(([f]) => load(SRC, `/src/${f}`).catch(() => null)));
    if (my !== gen) return;
    card.querySelector('.how').innerHTML = e.code.map(([f], k) => files[k] && header(files[k])
      ? `<span class="file">src/${f}</span><div class="note">${noteHTML(header(files[k]))}</div>` : '')
      .join('') || '<p class="empty">No header comment.</p>';
    const fns = e.code.flatMap(([f, ...names], k) => names.map((n) => [f, n, files[k] && extract(files[k], n)])).filter((x) => x[2]);
    card.querySelector('.code').innerHTML = fns.map(([f, n, [first, text]]) =>
      `<details><summary>${esc(n)}<small>src/${esc(f)}:${first}</small></summary><pre>${codeHTML(first, text)}</pre></details>`)
      .join('') || '<p class="empty">Whole files only: open them in the editor.</p>';
    const decs = await decisionsFor(e.dec).catch(() => []);
    if (my !== gen) return;
    card.querySelector('.decs').innerHTML = decs.length ? `<ul class="dec">${decs.slice(0, 12).map((r) =>
      `<li><time>${r.date}</time><b class="${r.who === 'MATT' ? '' : 'auto'}">${r.who}</b>${md(r.text).replace(/^<p>|<\/p>$/g, '')}${r.where
        ? `<small>${md(r.where).replace(/^<p>|<\/p>$/g, '')}</small>` : ''}</li>`).join('')}</ul>` : '<p class="empty">No decision mentions it yet.</p>';
  }

  // a click (not a drag) on the canvas picks, while explorer is on
  let down = null;
  const pd = (e) => { down = e.button === 0 ? [e.clientX, e.clientY, performance.now()] : null; };
  const pu = (e) => {
    if (!on || !down || e.button !== 0 || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4 || performance.now() - down[2] > 400) return;
    const r = canvas.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    show(pickRay(app.state.params, app.state.t, ray.ray.origin, ray.ray.direction));
  };
  const kd = (e) => {
    if (e.repeat || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.code === 'KeyI') set(!on);
    else if (e.code === 'Escape' && sel) idle();
  };
  canvas.addEventListener('pointerdown', pd);
  canvas.addEventListener('pointerup', pu);
  addEventListener('keydown', kd);

  // per frame: the marker follows the thing; the numbers refresh 4 times a second
  const pv = new THREE.Vector3();
  function tick(now, force = false) {
    if (!on || !sel) return;
    if (force || now - last > 250) {
      last = now;
      const dl = card.querySelector('.here');
      if (dl) dl.innerHTML = live(app, sel).map(([k, v]) => `<dt>${k}</dt><dd>${esc(String(v))}</dd>`).join('');
    }
    if (sel.kind === 'sky') { mark.hidden = true; return; }
    pv.copy(sel.at).project(camera);
    const r = canvas.getBoundingClientRect(), s = stage.getBoundingClientRect();
    mark.hidden = pv.z > 1 || Math.abs(pv.x) > 1 || Math.abs(pv.y) > 1;
    mark.style.left = `${r.left - s.left + ((pv.x + 1) / 2) * r.width}px`;
    mark.style.top = `${r.top - s.top + ((1 - pv.y) / 2) * r.height}px`;
  }

  return {
    get on() { return on; },
    toggle: () => set(!on),
    pick: (x, y) => { // canvas pixels from the top left (for the bridge)
      const r = canvas.getBoundingClientRect(), ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2((x / r.width) * 2 - 1, -(y / r.height) * 2 + 1), camera);
      const hit = pickRay(app.state.params, app.state.t, ray.ray.origin, ray.ray.direction);
      if (!on) set(true);
      show(hit);
      return { kind: hit.kind, at: [Math.round(hit.at.x), Math.round(hit.at.z)], dist: Math.round(hit.dist) };
    },
    tick,
    dispose() {
      canvas.removeEventListener('pointerdown', pd); canvas.removeEventListener('pointerup', pu); removeEventListener('keydown', kd);
      canvas.style.cursor = ''; style.remove(); card.remove(); mark.remove();
    },
  };
}
