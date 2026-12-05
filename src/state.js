// The one piece of state that survives HMR and reloads. It lives on window (survives module re-evaluation)
// and is mirrored into the URL (survives full reloads). Everything the frame depends on is in here:
// seed + params + camera + time. Nothing else may feed the render.

// the viewer's own preferences: a scene or preset (or Reset All) leaves them as they are
export const PREFS = ['aspect', 'renderScale', 'swapMouse', 'invertLookX', 'invertLookY'];

export const DEFAULTS = {
  seed: 1,
  // terrain
  hillAmp: 6, // m, peak-ish relief (prairie relief 2-10 m)
  hillWavelength: 420, // m
  hillPlain: 0, // glacial landforms: 0 = plain fbm, 1 = lake plain (near flat) beside hummocky moraine on a 5 km mask
  // placeholder gold-to-green material
  goldCoverage: 0.55, // base fraction of gold
  grazingGain: 0.9, // how much a grazing view adds gold (crude stand-in for the view-angle effect)
  gustAmp: 0.25, // traveling band amplitude on coverage
  gustWavelength: 60, // m
  gustSpeed: 5, // m/s
  windDir: 30, // degrees, direction the wind blows toward
  // light
  sunElevation: 35, // degrees (0-3 for sunset)
  sunAzimuth: 210, // degrees
  lighting: 0.6, // 0 = flat palette color, 1 = full lambert
  sunGain: 0.75, // direct sun on surfaces (light.js shade)
  ambientGain: 0.45, // skylight on surfaces (light.js shade)
  exposure: 1.0,
  // grade layer (docs/research/grade/01-grade-layer.md): 0 = the legacy per-material knee, 1 = materials return
  // radiance and one grade pass does mesopic and a peak-preserving shoulder (hue kept in sunsets)
  grade: 0,
  shoulderKnee: 0.75, // the shoulder starts where the brightest channel passes this
  shoulderDesat: 0.15, // how fast the brightest highlights go to white (peak-preserving shoulder)
  shoulderHue: 0, // 0 = per-channel shoulder (bright reds clip toward yellow, the legacy look), 1 = hue kept
  // twilight (docs/research/twilight/SYNTHESIS.md): below the horizon the eye adapts. adapt = rel^-adaptation, where
  // rel is our sky's luminance against the sun at the horizon (measured from the LUT sky), capped at adaptMaxEV stops;
  // the land drops a further landDusk * sqrt(depression) stops below the sky (2-3 at -4 deg). 0 = fixed exposure.
  adaptation: 0.8,
  adaptMaxEV: 15,
  landDusk: 1.1,
  mesopic: 0.6, // low-light vision: dim pixels lose color toward a cool gray from -2 to -10 deg (0 = off)
  duskLit: 0, // fade the flat share of `lighting` out as the sun sets (0 = off, Matt's call; world.js)
  duskBlue: 1, // the land's skylight turns zenith-blue below the horizon (0 = neutral)
  hazeScale: 1, // x the physical aerial-perspective distance (2-3 for a hazy day)
  fog: 1, // dawn mist x its own amount (world.js: calm clear nights, pooled in the valley, gone by a 14 deg sun); 0 = never
  // sky: Hillaire LUT atmosphere (atmosphere.js) + a volumetric cumulus slab that also casts the shadows (clouds.js)
  atmoRayleigh: 1, // x Earth's Rayleigh scattering (the blue)
  atmoMie: 1, // x clean-air aerosol (1 clean, 3-10 smoke)
  mieG: 0.8, // aerosol forward scattering (glow around the sun)
  groundAlbedo: 0.3, // prairie bounce into the sky (multi-scatter LUT)
  skyGain: 3, // sky and haze radiance x this, against the ground (tuned to the photos: horizon ~0.85 luminance)
  cloudCover: 0.35, // 0 = clear, 1 = overcast (fair-weather July: 0.2-0.4)
  cloudScale: 700, // m, cloud feature size (fair-weather cumulus average ~1 km wide)
  cloudBase: 1900, // m, flat cumulus base (July afternoon 1.6-2.3 km)
  cloudTop: 2800, // m, tallest tops (2.0-2.7 km observed)
  cloudErosion: 0.45, // 3D billow noise eating the edges
  cloudLight: 1, // sunlit brightness of the clouds
  cloudSteps: 48, // ray-march steps through the slab (cost scales with it)
  cloudWindScale: 1, // x the physical cloud-level wind (the profile at 1.9 km); raise for a time-lapse feel
  cloudDensity: 1,
  cirrus: 0.2, // high streaks
  cloudShadowStrength: 0.7, // how dark cloud shadows are on the ground
  rays: 1, // crepuscular rays: the share of the air's single-scattered light that a cloud's shadow removes (1 = physical, 0 = off)
  fov: 30, // vertical degrees; at 32:9 that is about 87 degrees horizontal (narrower than 16:9 it widens to keep 16:9's 51)
  swapMouse: 0, // fly camera: 0 = right-drag looks and left-drag pans (Matt, 2026-12-04), 1 = the reverse
  invertLookX: 0, // 1 flips the look drag left/right
  invertLookY: 0, // 1 flips the look drag up/down
  renderScale: 1, // the live view's resolution per axis (0.75 draws 56% of the pixels), upscaled to the screen by FSR 1 (grade.js); 0 = Auto, 50-100% to hold 60 fps (main.js autoScale); shots and bench ignore it
  aspect: 0, // the canvas's shape: 0 = fill the window, 1 = 32:9 (the target display, letterboxed), 2 = 21:9, 3 = 16:9, 4 = 4:3
  groundPattern: 0, // 1 = the M0 gold/green test pattern, 0 = plain ground under the crop
  // canola (M1). Botany: 06-real-prairie.md 2.1. Branch numbers are UNVERIFIED starting points.
  plants: 1, // 0 hides the plants
  plantLayout: 3, // 0 = one plant, 1 = row of 10 (contact sheet), 2 = patch at the origin, 3 = around the camera
  plantSeed: 0, // offset into the plant ids, to flip through individuals
  patchSize: 16, // m, side of the patch (layout 2)
  plantSpacing: 0.15, // m; 0.12 is ~70 plants/m2, 0.15 ~44 (field 54-86)
  plantJitter: 0.8, // fraction of spacing
  plantHeightMin: 1.0, // m
  plantHeightMax: 1.2,
  branchesMin: 3,
  branchesMax: 6,
  branchLow: 0.45, // where side racemes leave the main stem, fraction of its height
  branchHigh: 0.8,
  branchSpread: 0.14, // m, how far a branch tip sits from the stem
  budsPerRaceme: 6,
  floretsPerRaceme: 18, // open flowers per raceme
  flowerSize: 0.024, // m across one flower (real: ~17 mm)
  clusterRadius: 0.035, // m, outer radius of the open-flower cluster
  flowerTilt: 40, // degrees from facing straight up
  podsPerRaceme: 8,
  podLength: 0.05, // m
  // wind (M3). Physics rules from 05-wind-physics.md: c = 1.4-2.0 x Uh, lambda = c / f0. f0 for canola UNVERIFIED.
  windSpeed: 3, // m/s at canopy top (Uh)
  gustStrength: 0.45, // 0 = steady wind
  gustSize: 1, // x the research band wavelengths (400 / 80 / 20 / 4 m)
  windPulse: 1, // slow pulses of the mean wind (90, 300, 1200 s; 12 / 10 / 8 %)
  windU10Ratio: 2.5, // wind at 10 m / canopy top
  windShear: 0.12, // power-law exponent above 20 m (daytime)
  windVeer: 15, // degrees the wind turns clockwise from the ground to the top of the mixed layer
  waveAmp: 0.35, // canopy wave (honami) strength
  waveSpeedRatio: 1.7, // c / Uh
  waveFreq: 1.2, // Hz, plant natural frequency f0
  bendGain: 0.03, // tip lean per (m/s)^2; canola is stiff
  flutter: 0.04, // per-plant oscillation
  // sound (M1): the crop rustle bed, dB(A) at the listener with canopy wind 3 m/s, and its slope per m/s. Matt's ear
  // (2026-12-02), over the research's 45 dB(A) and 1.5 dB per m/s (near-field tree data)
  rustleLevel: 30.5,
  rustleSlope: 0.5,
  // air for sound: absorption (ISO 9613-1), the speed of sound (AUTO: a July afternoon)
  wireLevel: 40, // dB SPL at 1 m from a fence strand with 5 m/s across it (UNVERIFIED, by ear); power lines follow
  turbineLevel: 104, // dB(A) sound power of one turbine at rated speed (2 MW class, Vestas V90 spec via L4 §6)
  bellLevel: 90, // dB(A) at 3 m from a crossing bell (TC loud tone 85-105, sound/04 section 8; distance UNVERIFIED)
  hornLevel: 110, // dB(A) at 30.5 m ahead of the lead locomotive (Nathan K5LA; the 2005 US maximum, research sound/05 R1)
  locoLevel: 86, // dB(A) at 30 m, one locomotive under power (4 dB under the 49 CFR 210 limit; R3): between FTA 2018's model reference (82-85 at 30 m) and STB 2022's measured freight locomotives (~87, our SEL-to-Lmax arithmetic)
  railLevel: 82, // dB(A) at 25 m beside a freight train's cars at 89 km/h (30 lg v; R4): FTA 2018's freight car (Lmax ~80 at 15 m, 50 mph, SEL by 20 lg v) scales to ~81; measured exponents run 23-28 (BBN 1976)
  beeLevel: 36, // dB SPL at 1 m per honey bee (a hole: no flight level found; research sound/06 B15 says tune by ear)
  machineLevel: 75, // dB(A) at 7.5 m, a tractor at field work (research sound/05 M1; BAFU 2024 pass-bys of 100-217 kW tractors at 7.5 m give ~72 dB(A) at 20 km/h and ~77.5 at 40, our arithmetic from their Lqr)
  planeLevel: 111, // dB(A) at 4.5 m under an ag plane's pass (UNVERIFIED design value, sound/05 M3: ag planes carry no Part 36 certified level; the 110 Hz blade pass is the AT-502B's 3 blades at 2,200 rpm)
  birdLevel: 0, // dB trim on every bird voice (sound M5)
  trafficLevel: 0, // dB trim on every vehicle's CNOSSOS-EU sound power (0 = the published table)
  aspenLevel: 30, // dB SPL at a bluff's edge with 3 m/s at the crown (UNVERIFIED; set near Matt's wind bed)
  airTemp: 25, // C
  humidity: 45, // % RH
  // far canopy (R2 first cut)
  // road (a field: ground, plants and canopy all sample src/road.js)
  road: 1, // 0 hides the road and its ditch
  roadX: 0, // m, centerline x at z = 0
  roadCurve: 30, // m, amplitude of a gentle curve (0 = dead straight, like most prairie roads)
  roadCurveLen: 1600, // m, wavelength of the curve
  roadEmbank: 0.8, // m, shoulder above the field (grid roads: 0.8-1.0)
  ditchDepth: 0.6, // m, ditch bottom below the field
  fieldEdge: 19, // m from the centerline where the canola starts
  legumes: 1, // leaf-cluster tops of peas and lentils near the camera
  hay: 1, // windrows and round bales in the forage fields
  forage: 1, // grass blades out of pastures, hay and stubble near the camera (forage.js)
  farTufts: 1, // grass tufts out of the far shell, 20-300 m, in pastures, hay and native grass (fartufts.js)
  cattails: 1, // cattail leaves and spikes on the slough rims near the camera (cattails.js)
  valley: 1, // a Qu'Appelle-like meltwater valley north of the hero quarters (valley.js)
  waveGain: 1, // x the wind waves' slope on the lake and sloughs (waves.js; 1 = the fetch-limited estimate)
  lakeReflect: 1, // the valley lake mirrors the trestle, walls and trees (lakes.js), not only the sky
  valleyZ: 3900, // m, its centerline
  valleyDepth: 120, // m below the prairie (lane 1: ~140, 120-180)
  valleyWidth: 2000, // m rim to rim (lane 1: 1.6-2 km)
  valleyFloor: 800, // m, the flat floor
  rail: 1, // the CP main line west of the highway, with trains and elevators (rail.js)
  railX: -650, // m, the line's centerline
  trains: 1, // freight trains on it (trains.js)
  stars: 1, // stars and the Milky Way at night (stars.js)
  starGain: 6, // a magnitude-0 star's peak
  milkyWayGain: 0.035,
  starFade: 30, // how fast the stars give way to a brightening sky
  siderealHours: 17.6,
  moonPhase: 0, // 0 new (no moon) .. 1 full
  moonElevation: 20, // deg
  moonAzimuth: 160, // deg (as sunAzimuth: 0 north, 90 east) // the sky's turn at t = 0 (17.6 h: a July evening, the galactic center due south)
  aurora: 0, // northern lights on dark nights (aurora.js): 0 off, 1 a typical southern-Saskatchewan display, 3 a storm
  auroraDist: 500, // km north to the band (8 deg up at 500 km, 17 deg at 300)
  shelterbelts: 1, // field shelterbelts on the north-south quarter lines (shelterbelts.js); 0 off, >1 more
  cattle: 1, // herds on the grazed pastures (cattle.js; 0 = none, up to 2 = twice the herds)
  waterfowl: 1, // ducks, coots and broods on the sloughs (waterfowl.js; 0 = none)
  roadFlowers: 0, // July ditch wildflowers past the mown strip (ditchflowers.js; 0 = none, >1 = more clover). Off: up close the racemes read as floating yellow blocks on stalks (Matt, 2026-12-02)
  farTrees: 1, // distant trees as lit crowns beyond the real trees (fartrees.js; 0 = the old shells and walls only)
  storms: 0, // EXPERIMENTAL, off: share of 70 km cells that grow a thunderstorm once every 4 h (storms.js)
  mirage: 1, // the hot-road mirage on sunny days (roadmesh.js)
  fences: 1, // pasture fences and the stop signs at grid-road crossings (roadside.js)
  nightLights: 1, // beacons, yard lights and town lights after sunset (nightlights.js)
  dust: 1, // dust plumes behind vehicles on the gravel grid roads (dust.js)
  machinery: 1, // sprayers, haying and crop dusters at work (machinery.js)
  birds: 1, // hawks, swallows, gulls and ducks (birds.js) and the blackbird flocks (boids.js)
  boids: 1, // July blackbird flocks, simulated (boids.js, docs/research/boids/SYNTHESIS.md)
  boidSpeed: 11, // m/s, cruise speed v0 (StarDisplay)
  boidK: 7, // topological neighbors for cohesion and alignment (real flocks 6.5 +- 0.9)
  boidSep: 3, // m, separation reach (the Gaussian's sigma is 0.34 of it, hard core 0.2 m); 3 puts the nearest neighbor at ~1 m
  boidSepW: 12, // m/s^2, separation weight
  boidAli: 6, // m/s^2, alignment weight
  boidCoh: 6, // m/s^2, cohesion weight (times centrality: edge birds cohere harder); 12 packed the spin-steered flocks to 0.6 m NND
  boidBlind: 90, // deg, rear blind cone for cohesion and alignment
  boidBank: 50, // deg, max bank
  boidRollIn: 3, // roll-in gain, per s per g of lateral force (StarDisplay 10 banked our flocks a median 35 deg; 3 gives ~24)
  boidRollOut: 1, // 1/s, roll-out gain (back to level)
  boidNoise: 0.9, // m/s^2, wander (OU noise, 0.7 s correlation); keeps neighbors swapping under the spin coupling
  boidHeight: 12, // m, mean preferred height over the ground (each flock 0.5-1.8x)
  boidInformed: 0.1, // share of birds that know the flock's path
  boidGoal: 3, // m/s^2, how hard the informed birds steer to the path
  boidHome: 250, // m, home radius round the flock's cell (a soft pull when heading out)
  boidLayer: 0.5, // 1/s^2, the spring to each bird's own height layer (+-3 m round the flock's); it sets the flock's thickness
  boidSepOne: 1, // 1: separation from the single nearest bird only (more swapping; Hemelrijk and Hildenbrandt 2015)
  boidSpinJ: 150, // 1/s^2, inertial spin: how hard the neighbors' headings torque a bird's turn rate (0 = first-order alignment)
  boidSpinEta: 6, // 1/s, friction on the turn rate
  boidTurnEvery: 20, // s, one turn event per window per flock (0 = none): a few edge birds wheel, the rest follow
  boidTurnDeg: 90, // deg, how far the initiators wheel (each event 0.8-1.2x)
  boidTurnInit: 8, // birds that start a turn (adjacent, at one edge)
  boidEpisode: 120, // s, a flock flushes up out of the crop, flies, and drops back in, every episode
  boidSeed: 0, // reseed the flocks
  insects: 1, // butterflies and bees over the crops, darners over open sloughs (insects.js; a density multiplier)
  trainHeadway: 20, // minutes between trains each way (real traffic ~23 a day; this is for the view)
  cereal: 1, // upper stems and heads of wheat, durum and flax near the camera
  gridRoads: 1, // gravel roads on the section lines (N-S every mile, E-W every 2 miles)
  farmyards: 1, // farmsteads: shelterbelts, bins, quonset, house, shed
  farmDensity: 0.1, // share of quarter sections holding a yard (~13 farms per township in SK)
  sloughs: 1, // prairie potholes: open water ringed by reeds
  sloughCell: 350, // m, at most one visible slough per cell
  sloughDensity: 0.35, // chance per cell, weighted to low ground
  swaleShare: 0.35, // share of the land a grassed swale runs through (swale.js; 0 = none)
  swaleWidth: 7, // m, half-width of a swale's grass strip
  sloughOpen: 0.45, // share of sloughs holding open water in July (the rest: wet meadow, then dry basin; wet-lows)
  sloughMeadow: 0.3, // share that are wet meadows (green sedge, no water)
  sloughCropped: 0.12, // share cropped through: the canola runs across, late, thin and greener (no slough drawn)
  sloughMirror: 1, // sloughs mirror their reeds, the crop and the far scene from the frame, not only the sky
  sloughReed: 5, // m, width of the cattail and sedge ring
  cropMix: 1, // 0 = every field canola, 1 = the July crop mix along Highway 1 (landcover.js)
  roadDivided: 1, // Highway 1 is four-lane divided in SK and MB (cars research lane 1)
  roadMedian: 30, // m between the inner pavement edges (UNVERIFIED; a wide depressed grass median)
  ditchGrass: 1, // grass blades on the verge (M5)
  traffic: 1, // cars on the highway (track D)
  garage: 0, // k > 0 replaces traffic with vehicle kind k - 1 parked (9 = all kinds in a row; fields.garage)
  powerLines: 1, // a rural power line along the highway
  poleSpan: 90, // m between poles (SaskPower rural, ~90 m)
  poleOffset: 18, // m from the outer carriageway's center (verge back edge; AUTO)
  trafficDensity: 0.3, // fraction of 9 s slots holding a vehicle cluster (~180 veh/h per direction)
  trafficSpeed: 110, // km/h, posted limit
  trafficRange: 3000, // m, vehicles drawn out to this distance along the road
  grassHeight: 0.6, // m, typical July verge grass
  // wind turbines: farms are a field (grid along the prevailing wind, farm mask, clear of the road)
  turbines: 1, // 0 hides them
  hubHeight: 100, // m (Golden South SK: 100 m; US 2023 average 103 m)
  rotorDiameter: 136, // m (Golden South: 155 m and 136 m; US 2023 average 134 m)
  farmDir: 100, // degrees, prevailing wind toward (westerlies, UNVERIFIED); sets the farm grid
  farmCover: 0.35, // fraction of the land in wind farms
  farmScale: 5000, // m, size of farm patches
  turbineRange: 9000, // m, how far out turbines are placed around the camera
  tsr: 7.5, // tip-speed ratio (UNVERIFIED typical)
  maxRpm: 11, // large rotors turn ~6-11 rpm
  // trees (T1: one aspen and a contact sheet; bluffs come in T2). docs/research/trees/SYNTHESIS.md
  trees: 1, // 0 hides them
  treeLayout: 0, // 0 = bluff edge band, 1 = one tree at the origin, 2 = row of 10 (contact sheet)
  treeRange: 350, // m, real trees in the bluff edge band out to this distance (the shell carries the rest)
  treeSpacing: 3.5, // m between edge-band trees along a row
  treeSeed: 0,
  treeHeightMin: 11, // m (forest aspen 20-25 m; prairie bluffs shorter, PROPOSED start)
  treeHeightMax: 16,
  treeCrownWidth: 1.5, // crown radius multiplier
  treeLean: 0.04, // radians of whole-tree lean at 10 m/s (crown drag ~ U^0.9)
  treeSwayHz: 0.28, // free sway at 14 m height, scales ~1/H (UNVERIFIED for aspen)
  leafFlutterHz: 4, // aspen quaking (3-5 Hz is UNVERIFIED)
  cardFace: 1.1, // leaf cards lean toward the camera so none is edge-on (0 = free orientation; trees.js)
  leafFlutter: 0.12, // radians of leaf spin per 3 m/s
  leafSilver: 0.8, // share of leaves that flip to their pale undersides in a strong gust (T5)
  leafCardSize: 1.4, // m, one card = a cluster of ~9 leaves (1.4: fuller crowns, Matt 2026-12-02)
  leafScatter: 0.8, // m, how far clusters scatter off their twig
  crownNormals: 0.7, // 0 = card normals, 1 = crown-ellipsoid normals (spike S-T7)
  crownAO: 0.7, // darkening deep inside the crown (spike S-T7)
  crownDensity: 0.25, // 1/m: leaf volume the sun crosses inside a crown (self-shadow; 0 = off; trees-near/02)
  leafGlow: 1.2, // backlit leaves: forward-scattered sunlight through the blades (light.js transmit; 0 = off)
  nearLeaves: 1, // real leaves (individual quads) on the nearest 12 trees within 16 m; 0 = cards only (trees.js)
  nearLeafSize: 0.085, // m, their blade length (aspen blades 3-7 cm, plus the petiole's reach)
  // aspen bluffs as a field (trees T2): src/bluff.js, src/bluffmesh.js
  bluffs: 1, // 0 hides them
  bluffCell: 500, // m, one bluff at most per cell
  bluffDensity: 0.35, // chance a cell holds a bluff (weighted toward low ground)
  bluffRMin: 12, // m, half-width range (photo 4: a ~35 m wide bluff)
  bluffRMax: 45,
  bluffElong: 2.5, // max length/width (tree lines)
  bluffRange: 6000, // m, shells placed out to
  bluffEdgeHeight: 0.62, // crown height at the outline, fraction of full (photo 4: walls, not domes)
  bluffBaseDark: 0.4, // stem band at the foot, darker than the crown (photo 4 ratio ~1.7)
  bluffValue: 0.2, // canopy albedo vs one sunlit leaf (photo 4: bluff ~0.10-0.15 of sky luminance)
  bluffLumps: 0.16, // crown humps along the top edge, fraction of height
  bluffSkirt: 2, // m of bare ground between canola and a bluff
  // LOD rings around the camera (layout 3): full density to R0, 1/4 to R1, 1/16 to R2, then the far canopy
  lodR0: 24, // m; the canola starts 19 m from the road, so the car-window view needs full density past that
  lodR1: 45,
  lodR2: 90,
  farCanopy: 1, // 0 hides it
  canopyInner: 0.55, // where the shell starts, fraction of the outer ring radius (lodR2)
  canopyLift: 0.86, // shell height, fraction of mean plant height
  canopyCovDown: 0.35, // flower coverage looking straight down (the photos' near crops read 0-45%)
  msaa: 4, // scene samples, 4 or 2 (a cost probe, research canola-pixels 02 experiment 2)
  tiltEffect: 0.8, // signed: + = leaning toward the viewer shows more flower (S8 decides the real sign)
  tiltSheen: 0.35, // brightness change with lean
  gustSheen: 0.7, // far cereal: brightening per radian a gust bends the heads past the mean wind's lean
};

export const CAM_DEFAULT = { x: 0, z: 0, h: 1.35, yaw: 0, pitch: 0 };

const NUM_KEYS = Object.keys(DEFAULTS);

// A bare URL (e.g. after a dev-server restart reopens the page) restores the last session from localStorage.
function restoreQuery() {
  if (location.search.length > 1) return location.search;
  try {
    const last = localStorage.getItem('fields:lastQuery');
    if (last) { history.replaceState(null, '', `${location.pathname}?${last}`); return `?${last}`; }
  } catch { /* storage unavailable */ }
  return '';
}

function fromURL() {
  const q = new URLSearchParams(restoreQuery());
  const params = { ...DEFAULTS };
  for (const k of NUM_KEYS) if (q.has(k)) params[k] = Number(q.get(k));
  let cam = { ...CAM_DEFAULT };
  let golden = q.get('g') || 'G1';
  if (q.has('cam')) {
    const [x, z, h, yaw, pitch] = q.get('cam').split(',').map(Number);
    cam = { x, z, h, yaw, pitch };
    golden = q.get('g') || null;
  }
  return {
    params,
    cam,
    golden,
    t: q.has('t') ? Number(q.get('t')) : 0,
    playing: q.get('play') === '1',
    rate: 1,
    follow: false, // the camera chases a flock (F, main.js)
    ride: null, // { key, yaw, pitch }: the camera rides in a vehicle (double-click one, main.js); yaw, pitch: the look
  };
}

export const state = (window.__fieldsState ??= fromURL());
// on a hot reload, new params appear with their defaults, and a changed default replaces the old one wherever the
// param still held it (an edited default used to wait for "Reset all", while regress() already used it)
const oldDefaults = window.__fieldsDefaults ?? DEFAULTS;
for (const [k, v] of Object.entries(DEFAULTS)) if (!(k in state.params) || (state.params[k] === oldDefaults[k] && v !== oldDefaults[k])) state.params[k] = v;
window.__fieldsDefaults = DEFAULTS;

let urlTimer = 0;
export function syncURL() {
  clearTimeout(urlTimer);
  urlTimer = setTimeout(() => {
    // a shot or a view sweep holds the state for its own capture (bridge.js app.busy): write the URL after it has
    // restored the live state, or the URL would keep the shot's camera and params
    if (window.__fieldsApp?.busy) { syncURL(); return; }
    const q = new URLSearchParams();
    for (const k of NUM_KEYS) if (state.params[k] !== DEFAULTS[k]) q.set(k, String(+state.params[k].toFixed(6)));
    if (state.golden) q.set('g', state.golden);
    const c = state.cam;
    if (!state.golden) q.set('cam', [c.x, c.z, c.h, c.yaw, c.pitch].map((v) => +v.toFixed(3)).join(','));
    q.set('t', String(+state.t.toFixed(4)));
    if (state.playing) q.set('play', '1');
    history.replaceState(null, '', `${location.pathname}?${q}`);
    try { localStorage.setItem('fields:lastQuery', String(q)); } catch { /* storage unavailable */ }
  }, 120);
}
