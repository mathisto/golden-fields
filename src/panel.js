// Live parameter panel. lil-gui: ~30 KB, no dependencies, the panel three.js's own examples use, so every
// TSL example we borrow from already speaks it. Drags write state; uniforms update the same frame.
import GUI from 'lil-gui';
import { DEFAULTS } from './state.js';
import { GOLDEN } from './cameras.js';

export function createPanel(app) {
  const { state } = app;
  let shots = 0;
  const gui = new GUI({ title: 'fields' });
  const p = state.params;
  const on = () => app.changed();
  const add = (f, k, min, max, step) => f.add(p, k, min, max, step).onChange(on);

  const view = gui.addFolder('View');
  const camSel = { golden: state.golden || '(free)' };
  view.add(camSel, 'golden', ['(free)', ...Object.keys(GOLDEN)]).name('camera').onChange((v) => {
    if (v !== '(free)') app.setGolden(v);
  });
  add(view, 'fov', 10, 90, 0.5);
  view.add(state.cam, 'h', 0.3, 30, 0.05).name('eye height (m)').listen().onChange(() => { state.golden = null; on(); });

  const time = gui.addFolder('Time');
  time.add(state, 't', 0, 120, 0.01).name('t (s)').listen().onChange(on);
  time.add(state, 'playing').name('play').listen().onChange(on);
  time.add(state, 'rate', -4, 4, 0.05);
  time.add({ step: () => app.step(1 / 60) }, 'step').name('step +1/60 s');

  const terrain = gui.addFolder('Terrain');
  add(terrain, 'seed', 1, 999, 1);
  add(terrain, 'hillAmp', 0, 30, 0.1).name('hill amp (m)');
  add(terrain, 'hillWavelength', 50, 2000, 10).name('hill wavelength (m)');

  const mat = gui.addFolder('Gold-to-green test material');
  add(mat, 'groundPattern', 0, 1, 1).name('show test pattern');
  add(mat, 'goldCoverage', 0, 1, 0.01);
  add(mat, 'grazingGain', 0, 2, 0.01);
  add(mat, 'gustAmp', 0, 1, 0.01);
  add(mat, 'gustWavelength', 5, 400, 1).name('gust wavelength (m)');
  add(mat, 'gustSpeed', 0, 30, 0.1).name('gust speed (m/s)');

  const plant = gui.addFolder('Canola');
  plant.add(p, 'plantLayout', { 'one plant': 0, 'row of 10': 1, patch: 2, 'around camera': 3 }).name('layout').onChange(on);
  add(plant, 'plants', 0, 1, 1).name('show plants');
  add(plant, 'plantSeed', 0, 500, 1).name('plant seed');
  add(plant, 'patchSize', 1, 80, 0.5).name('patch size (m)');
  add(plant, 'lodR0', 2, 60, 0.5).name('full density to (m)');
  add(plant, 'lodR1', 4, 150, 1).name('1/4 density to (m)');
  add(plant, 'lodR2', 8, 300, 1).name('1/16 density to (m)');
  add(plant, 'plantSpacing', 0.06, 0.5, 0.005).name('spacing (m)');
  add(plant, 'plantJitter', 0, 1.5, 0.01).name('jitter');
  add(plant, 'plantHeightMin', 0.3, 1.8, 0.01).name('height min (m)');
  add(plant, 'plantHeightMax', 0.3, 1.8, 0.01).name('height max (m)');
  add(plant, 'branchesMin', 0, 6, 1).name('branches min');
  add(plant, 'branchesMax', 0, 6, 1).name('branches max');
  add(plant, 'branchLow', 0, 1, 0.01).name('branch low');
  add(plant, 'branchHigh', 0, 1, 0.01).name('branch high');
  add(plant, 'branchSpread', 0, 0.5, 0.005).name('branch spread (m)');
  add(plant, 'budsPerRaceme', 0, 12, 1).name('buds / raceme');
  add(plant, 'floretsPerRaceme', 0, 22, 1).name('flowers / raceme');
  add(plant, 'flowerSize', 0.005, 0.08, 0.001).name('flower size (m)');
  add(plant, 'clusterRadius', 0, 0.12, 0.001).name('cluster radius (m)');
  add(plant, 'flowerTilt', 0, 90, 1).name('flower tilt (deg)');
  add(plant, 'podsPerRaceme', 0, 10, 1).name('pods / raceme');
  add(plant, 'podLength', 0, 0.12, 0.002).name('pod length (m)');

  const sound = gui.addFolder('Sound');
  sound.add(app.audio, 'gainDb', 0, 50, 1).name('listening gain (dB)');
  sound.add(app.audio, 'headphones').name('headphones (head model)');
  add(sound, 'rustleLevel', 25, 65, 0.5).name('wind bed dB(A) at 3 m/s');
  add(sound, 'rustleSlope', 0, 4, 0.1).name('bed dB per m/s');
  add(sound, 'wireLevel', 0, 70, 0.5).name('wires dB at 1 m, 5 m/s');
  add(sound, 'aspenLevel', 0, 60, 0.5).name('aspen dB at the bluff edge');
  add(sound, 'trafficLevel', -20, 10, 0.5).name('traffic trim dB');
  add(sound, 'turbineLevel', 90, 115, 0.5).name('turbine dB(A) power');
  add(sound, 'hornLevel', 90, 120, 0.5).name('train horn dB(A) @30 m');
  add(sound, 'bellLevel', 70, 105, 0.5).name('crossing bell dB(A) @3 m');
  add(sound, 'locoLevel', 70, 95, 0.5).name('locomotive dB(A) @30 m');
  add(sound, 'railLevel', 70, 95, 0.5).name('rail cars dB(A) @25 m');
  add(sound, 'beeLevel', 10, 50, 0.5).name('bee dB @1 m');
  add(sound, 'machineLevel', 60, 90, 0.5).name('tractor dB(A) @7.5 m');
  add(sound, 'planeLevel', 90, 120, 0.5).name('ag plane dB(A) @4.5 m');
  add(sound, 'birdLevel', -20, 10, 0.5).name('bird trim dB');

  const road = gui.addFolder('Road');
  add(road, 'road', 0, 1, 1).name('show road');
  add(road, 'roadCurve', 0, 300, 1).name('curve amplitude (m)');
  add(road, 'roadCurveLen', 200, 6000, 10).name('curve wavelength (m)');
  add(road, 'cropMix', 0, 1, 0.01).name('crop mix (0 = all canola)');
  add(road, 'gridRoads', 0, 1, 1).name('grid roads');
  road.add(p, 'cereal', { off: 0, on: 1 }).name('cereal heads').onChange(on);
  road.add(p, 'legumes', { off: 0, on: 1 }).name('legume tops').onChange(on);
  road.add(p, 'hay', { off: 0, on: 1 }).name('hay: windrows, bales').onChange(on);
  road.add(p, 'forage', { off: 0, on: 1 }).name('pasture and hay grass').onChange(on);
  road.add(p, 'cattails', { off: 0, on: 1 }).name('cattails on sloughs').onChange(on);
  road.add(p, 'rail', { off: 0, on: 1 }).name('rail line').onChange(on);
  road.add(p, 'trains', { off: 0, on: 1 }).name('trains').onChange(on);
  road.add(p, 'trainHeadway', 5, 120, 1).name('train headway (min)').onChange(on);
  road.add(p, 'birds', { off: 0, on: 1 }).name('birds').onChange(on);
  add(road, 'insects', 0, 4, 0.05).name('insects (density)');
  road.add(p, 'machinery', { off: 0, on: 1 }).name('farm machinery').onChange(on);
  road.add(p, 'dust', 0, 1, 0.05).name('grid-road dust (dry)').onChange(on);
  road.add(p, 'nightLights', { off: 0, on: 1 }).name('night lights').onChange(on);
  road.add(p, 'fences', { off: 0, on: 1 }).name('fences, crossings').onChange(on);
  add(road, 'mirage', 0, 2, 0.05).name('road mirage');
  add(road, 'shelterbelts', 0, 3, 0.05).name('shelterbelts');
  add(road, 'cattle', 0, 2, 0.05).name('cattle');
  add(road, 'farTrees', 0, 1, 1).name('distant tree crowns');
  add(road, 'waterfowl', 0, 2, 0.05).name('ducks on sloughs');
  add(road, 'roadFlowers', 0, 1.5, 0.05).name('ditch wildflowers');
  road.add(p, 'valley', { off: 0, on: 1 }).name('valley').onChange(on);
  road.add(p, 'valleyZ', 2600, 8000, 10).name('valley centerline z (m)').onChange(on);
  road.add(p, 'valleyDepth', 30, 180, 1).name('valley depth (m)').onChange(on);
  road.add(p, 'valleyWidth', 800, 3000, 10).name('valley width (m)').onChange(on);
  road.add(p, 'valleyFloor', 200, 1600, 10).name('valley floor (m)').onChange(on);
  road.add(p, 'farmyards', { off: 0, on: 1 }).name('farmyards').onChange(on);
  add(road, 'farmDensity', 0, 0.5, 0.01).name('farm density');
  road.add(p, 'sloughs', { off: 0, on: 1 }).name('sloughs').onChange(on);
  add(road, 'sloughDensity', 0, 1, 0.01).name('slough density');
  add(road, 'sloughReed', 1, 15, 0.1).name('reed ring (m)');
  add(road, 'sloughOpen', 0, 1, 0.01).name('sloughs with water');
  add(road, 'swaleShare', 0, 1, 0.01).name('grassed swales');
  add(road, 'swaleWidth', 2, 20, 0.5).name('swale half-width (m)');
  add(road, 'sloughMeadow', 0, 1, 0.01).name('sloughs as wet meadow');
  add(road, 'sloughCropped', 0, 1, 0.01).name('sloughs cropped through');
  road.add(p, 'roadDivided', { 'two-lane': 0, 'four-lane divided': 1 }).name('highway').onChange(on);
  add(road, 'roadMedian', 6, 60, 0.5).name('median (m)');
  road.add(p, 'ditchGrass', { off: 0, on: 1 }).name('ditch grass').onChange(on);
  add(road, 'grassHeight', 0.1, 1.5, 0.01).name('grass height (m)');
  road.add(p, 'traffic', { off: 0, on: 1 }).name('traffic').onChange(on);
  road.add(p, 'powerLines', { off: 0, on: 1 }).name('power line').onChange(on);
  add(road, 'poleSpan', 40, 150, 1).name('pole span (m)');
  add(road, 'poleOffset', 6, 60, 0.5).name('pole offset (m)');
  add(road, 'trafficDensity', 0, 1, 0.01).name('traffic density');
  add(road, 'trafficSpeed', 30, 140, 1).name('traffic speed (km/h)');
  add(road, 'trafficRange', 200, 8000, 50).name('traffic range (m)');
  add(road, 'roadX', -500, 500, 1).name('offset x (m)');
  add(road, 'roadEmbank', 0, 2.5, 0.05).name('shoulder height (m)');
  add(road, 'ditchDepth', 0, 2.5, 0.05).name('ditch depth (m)');
  add(road, 'fieldEdge', 12, 40, 0.5).name('canola starts at (m)');

  const bo = gui.addFolder('Boids (blackbird flocks)');
  bo.add(p, 'boids', { 'closed form': 0, simulated: 1 }).name('flocks').onChange(on);
  add(bo, 'boidSpeed', 5, 20, 0.5).name('cruise speed (m/s)');
  add(bo, 'boidK', 1, 12, 1).name('neighbors (k)');
  add(bo, 'boidSep', 0.5, 6, 0.1).name('separation reach (m)');
  add(bo, 'boidSepW', 0, 40, 0.5).name('separation (m/s²)');
  add(bo, 'boidAli', 0, 30, 0.5).name('alignment (m/s²)');
  add(bo, 'boidCoh', 0, 40, 0.5).name('cohesion (m/s²)');
  add(bo, 'boidBlind', 0, 180, 5).name('blind cone (deg)');
  add(bo, 'boidBank', 10, 80, 1).name('max bank (deg)');
  add(bo, 'boidRollIn', 0, 30, 0.5).name('roll in (1/s)');
  add(bo, 'boidRollOut', 0, 10, 0.1).name('roll out (1/s)');
  add(bo, 'boidNoise', 0, 3, 0.05).name('wander (m/s²)');
  add(bo, 'boidHeight', 3, 40, 0.5).name('height (m)');
  add(bo, 'boidInformed', 0, 1, 0.01).name('informed share');
  add(bo, 'boidGoal', 0, 15, 0.25).name('goal pull (m/s²)');
  add(bo, 'boidHome', 100, 800, 10).name('home radius (m)');
  add(bo, 'boidEpisode', 30, 300, 5).name('episode (s)');
  bo.add({ reseed: () => { p.boidSeed = (p.boidSeed + 1) % 1000; on(); } }, 'reseed').name('reseed flocks');
  bo.close();

  const tr = gui.addFolder('Trees (aspen)');
  tr.add(p, 'treeLayout', { 'bluff edges': 0, 'one tree': 1, 'row of 10': 2 }).name('layout').onChange(on);
  add(tr, 'treeRange', 0, 1500, 10).name('real trees out to (m)');
  add(tr, 'treeSpacing', 1.5, 10, 0.1).name('edge spacing (m)');
  add(tr, 'trees', 0, 1, 1).name('show trees');
  add(tr, 'treeSeed', 0, 500, 1).name('tree seed');
  add(tr, 'treeHeightMin', 4, 30, 0.5).name('height min (m)');
  add(tr, 'treeHeightMax', 4, 30, 0.5).name('height max (m)');
  add(tr, 'treeCrownWidth', 0.3, 2.5, 0.01).name('crown width');
  add(tr, 'leafCardSize', 0.1, 1.5, 0.01).name('leaf cluster (m)');
  add(tr, 'leafScatter', 0, 2, 0.01).name('cluster scatter (m)');
  add(tr, 'crownNormals', 0, 1, 0.01).name('crown normals');
  add(tr, 'crownAO', 0, 1, 0.01).name('crown depth dark');
  add(tr, 'crownDensity', 0, 0.8, 0.01).name('crown self-shadow');
  add(tr, 'leafGlow', 0, 4, 0.01).name('backlit leaf glow');
  add(tr, 'nearLeaves', 0, 1, 1).name('real near leaves');
  add(tr, 'nearLeafSize', 0.03, 0.2, 0.005).name('near leaf size (m)');
  add(tr, 'treeLean', 0, 0.2, 0.001).name('lean at 10 m/s (rad)');
  add(tr, 'treeSwayHz', 0, 2, 0.01).name('sway Hz at 14 m');
  add(tr, 'leafFlutter', 0, 1.5, 0.01).name('leaf quake');
  add(tr, 'cardFace', 0, 2, 0.05).name('leaf cards face camera');
  add(tr, 'leafFlutterHz', 0, 10, 0.1).name('quake Hz');
  add(tr, 'leafSilver', 0, 1, 0.01).name('gust silvering');

  const bl = gui.addFolder('Aspen bluffs');
  add(bl, 'bluffs', 0, 1, 1).name('show bluffs');
  add(bl, 'bluffDensity', 0, 1, 0.01).name('density');
  add(bl, 'bluffCell', 150, 2000, 10).name('spacing cell (m)');
  add(bl, 'bluffRMin', 4, 100, 1).name('half-width min (m)');
  add(bl, 'bluffRMax', 4, 200, 1).name('half-width max (m)');
  add(bl, 'bluffElong', 1, 6, 0.05).name('elongation');
  add(bl, 'bluffEdgeHeight', 0.1, 1, 0.01).name('wall height');
  add(bl, 'bluffBaseDark', 0.1, 1, 0.01).name('stem band value');
  add(bl, 'bluffValue', 0.05, 1.5, 0.01).name('canopy value');
  add(bl, 'bluffLumps', 0, 0.5, 0.005).name('crown humps');
  add(bl, 'bluffSkirt', 0, 10, 0.1).name('bare skirt (m)');
  add(bl, 'bluffRange', 500, 12000, 100).name('placed out to (m)');

  const tb = gui.addFolder('Wind turbines');
  add(tb, 'turbines', 0, 1, 1).name('show turbines');
  add(tb, 'hubHeight', 40, 180, 1).name('hub height (m)');
  add(tb, 'rotorDiameter', 40, 240, 1).name('rotor diameter (m)');
  add(tb, 'farmCover', 0, 1, 0.01).name('farm coverage');
  add(tb, 'farmScale', 500, 20000, 50).name('farm patch size (m)');
  add(tb, 'farmDir', 0, 360, 1).name('prevailing wind (deg)');
  add(tb, 'turbineRange', 1000, 15000, 100).name('placed out to (m)');
  add(tb, 'tsr', 3, 12, 0.1).name('tip-speed ratio');
  add(tb, 'maxRpm', 0, 30, 0.5).name('max rpm');

  const wind = gui.addFolder('Wind');
  add(wind, 'windSpeed', 0, 15, 0.1).name('speed (m/s)');
  add(wind, 'windDir', 0, 360, 1).name('toward (deg)');
  add(wind, 'gustStrength', 0, 1.5, 0.01).name('gusts');
  add(wind, 'gustSize', 0.1, 4, 0.01).name('gust size (x research)');
  add(wind, 'windPulse', 0, 3, 0.01).name('slow pulses');
  add(wind, 'windU10Ratio', 1, 5, 0.01).name('10 m wind / canopy');
  add(wind, 'windShear', 0, 0.5, 0.01).name('shear exponent');
  add(wind, 'windVeer', -45, 45, 1).name('veer with height (deg)');
  add(wind, 'waveAmp', 0, 1, 0.01).name('wave (honami)');
  add(wind, 'waveSpeedRatio', 0.5, 3, 0.01).name('wave speed / wind');
  add(wind, 'waveFreq', 0.2, 4, 0.01).name('plant freq f0 (Hz)');
  add(wind, 'bendGain', 0, 0.15, 0.001).name('bendiness');
  add(wind, 'flutter', 0, 0.3, 0.005).name('flutter');

  const far = gui.addFolder('Far canopy');
  add(far, 'farCanopy', 0, 1, 1).name('show far canopy');
  add(far, 'canopyInner', 0.1, 1.2, 0.01).name('starts at (x ring)');
  add(far, 'canopyLift', 0.3, 1.2, 0.01).name('height (x plant)');
  add(far, 'canopyCovDown', 0, 1, 0.01).name('gold looking down');
  add(far, 'tiltEffect', -2, 2, 0.01).name('lean -> gold (signed)');
  add(far, 'tiltSheen', -1, 1, 0.01).name('lean -> brightness');

  const sky = gui.addFolder('Sky');
  add(sky, 'cloudCover', 0, 1, 0.01).name('cloud cover');
  add(sky, 'cloudScale', 200, 5000, 10).name('cloud size (m)');
  add(sky, 'cloudBase', 300, 5000, 10).name('cloud base (m)');
  add(sky, 'cloudTop', 400, 8000, 10).name('cloud tops (m)');
  add(sky, 'cloudErosion', 0, 0.9, 0.01).name('billow erosion');
  add(sky, 'cloudLight', 0, 3, 0.01).name('cloud brightness');
  add(sky, 'cloudSteps', 8, 128, 1).name('cloud steps');
  add(sky, 'cloudWindScale', 0, 10, 0.05).name('cloud wind x physical');
  add(sky, 'cloudDensity', 0, 3, 0.01).name('cloud density');
  add(sky, 'cirrus', 0, 1, 0.01).name('cirrus');
  add(sky, 'cloudShadowStrength', 0, 1, 0.01).name('cloud shadows');
  add(sky, 'rays', 0, 1, 0.01).name('crepuscular rays');
  add(sky, 'atmoMie', 0, 10, 0.01).name('aerosol haze (x clean)');
  add(sky, 'atmoRayleigh', 0, 4, 0.01).name('blue (x Rayleigh)');
  add(sky, 'groundAlbedo', 0, 1, 0.01).name('ground bounce');
  add(sky, 'mieG', 0, 0.999, 0.001).name('sun glow focus');
  add(sky, 'skyGain', 0.1, 10, 0.01).name('sky brightness');

  const light = gui.addFolder('Light');
  add(light, 'sunElevation', -18, 90, 0.1).name('sun elevation (deg)');
  add(light, 'sunAzimuth', 0, 360, 1);
  add(light, 'lighting', 0, 1, 0.01);
  add(light, 'sunGain', 0, 2, 0.01).name('sun gain');
  add(light, 'ambientGain', 0, 1.5, 0.01).name('skylight gain');
  add(light, 'storms', 0, 1, 0.01).name('distant storms');
  light.add(p, 'stars', { off: 0, on: 1 }).name('stars').onChange(on);
  add(light, 'starGain', 0, 20, 0.1).name('star brightness');
  add(light, 'milkyWayGain', 0, 0.2, 0.001).name('Milky Way');
  add(light, 'starFade', 1, 200, 1).name('star fade vs sky');
  add(light, 'siderealHours', 0, 24, 0.1).name('sky turn (sidereal h)');
  add(light, 'moonPhase', 0, 1, 0.01).name('moon phase (0 new, 1 full)');
  add(light, 'moonElevation', -5, 70, 0.5).name('moon elevation');
  add(light, 'moonAzimuth', 0, 360, 1).name('moon azimuth');
  add(light, 'aurora', 0, 4, 0.05).name('aurora');
  add(light, 'auroraDist', 150, 1100, 10).name('aurora distance (km N)');
  add(light, 'exposure', 0.2, 3, 0.01);
  add(light, 'grade', 0, 1, 1);
  add(light, 'shoulderKnee', 0.5, 0.95, 0.01);
  add(light, 'shoulderDesat', 0, 1, 0.01);
  add(light, 'shoulderHue', 0, 1, 0.01);
  add(light, 'adaptation', 0, 1, 0.01).name('twilight adaptation');
  add(light, 'adaptMaxEV', 0, 20, 0.5).name('adaptation cap (EV)');
  add(light, 'landDusk', 0, 4, 0.05).name('land darkening at dusk');
  add(light, 'duskBlue', 0, 1, 0.01).name('blue skylight at dusk');
  add(light, 'duskLit', 0, 1, 0.01).name('shaded light at sunset');
  add(light, 'mesopic', 0, 1, 0.01).name('low-light color loss');
  add(light, 'hazeScale', 0, 10, 0.01).name('aerial distance x');

  gui.add({ shot: () => app.bridge.shot(`panel-${++shots}`).then((m) => console.info('[fields] shot', m)) }, 'shot')
    .name('shot to .scratch/shots');
  gui.add({ reset: () => { Object.assign(p, DEFAULTS); gui.controllersRecursive().forEach((c) => c.updateDisplay()); on(); } }, 'reset')
    .name('reset params');

  return {
    refresh() {
      camSel.golden = state.golden || '(free)';
      gui.controllersRecursive().forEach((c) => c.updateDisplay());
    },
    dispose() { gui.destroy(); },
  };
}
