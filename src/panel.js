// Settings drawer: every live param, grouped by system, one group at a time, with a search across all of them and a
// scene picker (presets and goldens, cameras.js). Native inputs; drags write state, uniforms update the same frame.
// ` toggles it, / searches. Closed, only the small handle takes clicks; the canvas gets the rest.
import { DEFAULTS, PREFS } from './state.js';
import { GOLDEN, userPreset, presetOf } from './cameras.js';

// Row specs. r: slider; tog: on/off (stored 1/0); sel: choice; h: subheading; btn: action. ext rows read another object.
const r = (key, min, max, step, label) => ({ key, min, max, step, label });
const tog = (key, label) => ({ key, tog: true, label });
const sel = (key, opts, label) => ({ key, opts, label });
const h = (label) => ({ head: label });
const btn = (label, run) => ({ btn: label, run });

function groups(app) {
  const { state } = app;
  const on = () => app.changed();
  return [
    ['View & time', [
      r('fov', 10, 90, 0.5, 'field of view (deg)'),
      tog('swapMouse', 'left-drag looks, right pans'),
      tog('invertLookX', 'invert look left/right'),
      tog('invertLookY', 'invert look up/down'),
      sel('aspect', { 'fill window': 0, '32:9': 1, '21:9': 2, '16:9': 3, '4:3': 4 }, 'aspect'),
      sel('renderScale', { 'auto (60 fps)': 0, '100%': 1, '75%': 0.75, '50%': 0.5, '35%': 0.35 }, 'render scale'),
      { ...r('h', 0.3, 30, 0.05, 'eye height (m)'), obj: () => state.cam, after: () => { state.golden = null; } },
      { ...r('t', 0, 120, 0.01, 'time (s)'), obj: () => state },
      { ...tog('playing', 'play'), obj: () => state, bool: true },
      { ...r('rate', -4, 4, 0.05, 'play rate'), obj: () => state },
      btn('step +1/60 s', () => app.step(1 / 60)),
      btn('explorer (I)', () => app.explorer?.toggle()),
    ]],
    ['Sun & light', [
      r('sunElevation', -18, 90, 0.1, 'sun elevation (deg)'),
      r('sunAzimuth', 0, 360, 1, 'sun azimuth (deg)'),
      r('lighting', 0, 1, 0.01, 'lighting (0 flat, 1 Lambert)'),
      r('sunGain', 0, 2, 0.01, 'sun gain'),
      r('ambientGain', 0, 1.5, 0.01, 'skylight gain'),
    ]],
    ['Sky & air', [
      r('skyGain', 0.1, 10, 0.01, 'sky brightness'),
      r('atmoRayleigh', 0, 4, 0.01, 'blue (x Rayleigh)'),
      r('atmoMie', 0, 10, 0.01, 'aerosol haze (x clean)'),
      r('mieG', 0, 0.999, 0.001, 'sun glow focus'),
      r('groundAlbedo', 0, 1, 0.01, 'ground bounce'),
      r('hazeScale', 0, 10, 0.01, 'aerial distance x'),
      r('fog', 0, 3, 0.01, 'dawn mist x'),
      r('rays', 0, 1, 0.01, 'crepuscular rays'),
    ]],
    ['Clouds & storms', [
      r('cloudCover', 0, 1, 0.01, 'cloud cover'),
      r('cloudScale', 200, 5000, 10, 'cloud size (m)'),
      r('cloudBase', 300, 5000, 10, 'cloud base (m)'),
      r('cloudTop', 400, 8000, 10, 'cloud tops (m)'),
      r('cloudDensity', 0, 3, 0.01, 'cloud density'),
      r('cloudErosion', 0, 0.9, 0.01, 'billow erosion'),
      r('cloudLight', 0, 3, 0.01, 'cloud brightness'),
      r('cloudShadowStrength', 0, 1, 0.01, 'cloud shadows'),
      r('cloudWindScale', 0, 10, 0.05, 'cloud wind x physical'),
      r('cloudSteps', 8, 128, 1, 'ray-march steps'),
      r('cirrus', 0, 1, 0.01, 'cirrus'),
      h('Thunderstorms'),
      r('storms', 0, 1, 0.01, 'distant storms (share of cells)'),
    ]],
    ['Night sky', [
      tog('stars', 'stars'),
      r('starGain', 0, 20, 0.1, 'star brightness'),
      r('milkyWayGain', 0, 0.2, 0.001, 'Milky Way'),
      r('starFade', 1, 200, 1, 'star fade vs sky'),
      r('siderealHours', 0, 24, 0.1, 'sky turn (sidereal h)'),
      h('Moon'),
      r('moonPhase', 0, 1, 0.01, 'phase (0 new, 1 full)'),
      r('moonElevation', -5, 70, 0.5, 'elevation (deg)'),
      r('moonAzimuth', 0, 360, 1, 'azimuth (deg)'),
      h('Aurora'),
      r('aurora', 0, 4, 0.05, 'aurora'),
      r('auroraDist', 150, 1100, 10, 'distance (km north)'),
      h('Lights'),
      tog('nightLights', 'beacons, yard and town lights'),
    ]],
    ['Exposure & grade', [
      r('exposure', 0.2, 3, 0.01, 'exposure'),
      tog('grade', 'grade pass'),
      r('shoulderKnee', 0.5, 0.95, 0.01, 'shoulder knee'),
      r('shoulderDesat', 0, 1, 0.01, 'shoulder desaturation'),
      r('shoulderHue', 0, 1, 0.01, 'shoulder keeps hue'),
      h('Twilight'),
      r('adaptation', 0, 1, 0.01, 'eye adaptation'),
      r('adaptMaxEV', 0, 20, 0.5, 'adaptation cap (EV)'),
      r('landDusk', 0, 4, 0.05, 'land darkening at dusk'),
      r('duskBlue', 0, 1, 0.01, 'blue skylight at dusk'),
      r('duskLit', 0, 1, 0.01, 'shaded light at sunset'),
      r('mesopic', 0, 1, 0.01, 'low-light color loss'),
    ]],
    ['Wind', [
      r('windSpeed', 0, 15, 0.1, 'speed at canopy (m/s)'),
      r('windDir', 0, 360, 1, 'blowing toward (deg)'),
      r('gustStrength', 0, 1.5, 0.01, 'gusts'),
      r('gustSize', 0.1, 4, 0.01, 'gust size (x research)'),
      r('windPulse', 0, 3, 0.01, 'slow pulses'),
      h('Profile'),
      r('windU10Ratio', 1, 5, 0.01, '10 m wind / canopy'),
      r('windShear', 0, 0.5, 0.01, 'shear exponent'),
      r('windVeer', -45, 45, 1, 'veer with height (deg)'),
      h('Canopy motion'),
      r('waveAmp', 0, 1, 0.01, 'wave (honami)'),
      r('waveSpeedRatio', 0.5, 3, 0.01, 'wave speed / wind'),
      r('waveFreq', 0.2, 4, 0.01, 'plant f0 (Hz)'),
      r('bendGain', 0, 0.15, 0.001, 'bendiness'),
      r('flutter', 0, 0.3, 0.005, 'flutter'),
    ]],
    ['Terrain & water', [
      r('seed', 1, 999, 1, 'world seed'),
      r('hillAmp', 0, 30, 0.1, 'hill amplitude (m)'),
      r('hillWavelength', 50, 2000, 10, 'hill wavelength (m)'),
      r('hillPlain', 0, 1, 0.01, 'plain / moraine'),
      h('Valley'),
      tog('valley', 'valley'),
      r('valleyZ', 2600, 8000, 10, 'centerline z (m)'),
      r('valleyDepth', 30, 180, 1, 'depth (m)'),
      r('valleyWidth', 800, 3000, 10, 'width (m)'),
      r('valleyFloor', 200, 1600, 10, 'floor (m)'),
      tog('lakeReflect', 'lake mirror'),
      r('waveGain', 0, 3, 0.05, 'wind waves (x estimate)'),
      h('Sloughs'),
      tog('sloughs', 'sloughs'),
      r('sloughDensity', 0, 1, 0.01, 'density'),
      r('sloughCell', 150, 1000, 10, 'cell (m)'),
      r('sloughOpen', 0, 1, 0.01, 'share with water'),
      r('sloughMeadow', 0, 1, 0.01, 'share as wet meadow'),
      r('sloughCropped', 0, 1, 0.01, 'share cropped through'),
      r('sloughReed', 1, 15, 0.1, 'reed ring (m)'),
      tog('sloughMirror', 'slough mirror'),
      tog('cattails', 'cattails on the rims'),
      h('Swales'),
      r('swaleShare', 0, 1, 0.01, 'grassed swales'),
      r('swaleWidth', 2, 20, 0.5, 'half-width (m)'),
    ]],
    ['Crops', [
      r('cropMix', 0, 1, 0.01, 'crop mix (0 all canola)'),
      tog('cereal', 'cereal heads'),
      tog('legumes', 'legume tops'),
      tog('hay', 'hay windrows and bales'),
      tog('forage', 'pasture and hay grass'),
      tog('farTufts', 'far grass tufts'),
      h('Canola plants'),
      tog('plants', 'show plants'),
      sel('plantLayout', { 'one plant': 0, 'row of 10': 1, patch: 2, 'around camera': 3 }, 'layout'),
      r('plantSeed', 0, 500, 1, 'plant seed'),
      r('patchSize', 1, 80, 0.5, 'patch size (m)'),
      r('plantSpacing', 0.06, 0.5, 0.005, 'spacing (m)'),
      r('plantJitter', 0, 1.5, 0.01, 'jitter'),
      r('plantHeightMin', 0.3, 1.8, 0.01, 'height min (m)'),
      r('plantHeightMax', 0.3, 1.8, 0.01, 'height max (m)'),
      r('branchesMin', 0, 6, 1, 'branches min'),
      r('branchesMax', 0, 6, 1, 'branches max'),
      r('branchLow', 0, 1, 0.01, 'branch low'),
      r('branchHigh', 0, 1, 0.01, 'branch high'),
      r('branchSpread', 0, 0.5, 0.005, 'branch spread (m)'),
      r('budsPerRaceme', 0, 12, 1, 'buds / raceme'),
      r('floretsPerRaceme', 0, 22, 1, 'flowers / raceme'),
      r('flowerSize', 0.005, 0.08, 0.001, 'flower size (m)'),
      r('clusterRadius', 0, 0.12, 0.001, 'cluster radius (m)'),
      r('flowerTilt', 0, 90, 1, 'flower tilt (deg)'),
      r('podsPerRaceme', 0, 10, 1, 'pods / raceme'),
      r('podLength', 0, 0.12, 0.002, 'pod length (m)'),
      h('Density rings'),
      r('lodR0', 2, 60, 0.5, 'full density to (m)'),
      r('lodR1', 4, 150, 1, '1/4 density to (m)'),
      r('lodR2', 8, 300, 1, '1/16 density to (m)'),
      h('Far canopy'),
      tog('farCanopy', 'show far canopy'),
      r('canopyInner', 0.1, 1.2, 0.01, 'starts at (x ring)'),
      r('canopyLift', 0.3, 1.2, 0.01, 'height (x plant)'),
      r('canopyCovDown', 0, 1, 0.01, 'gold looking down'),
      r('tiltEffect', -2, 2, 0.01, 'lean to gold (signed)'),
      r('tiltSheen', -1, 1, 0.01, 'lean to brightness'),
      r('gustSheen', 0, 1, 0.01, 'gust sheen (cereal)'),
    ]],
    ['Trees', [
      r('shelterbelts', 0, 3, 0.05, 'shelterbelts'),
      tog('farTrees', 'distant tree crowns'),
      h('Aspen'),
      tog('trees', 'show trees'),
      sel('treeLayout', { 'bluff edges': 0, 'one tree': 1, 'row of 10': 2 }, 'layout'),
      r('treeRange', 0, 1500, 10, 'real trees out to (m)'),
      r('treeSpacing', 1.5, 10, 0.1, 'edge spacing (m)'),
      r('treeSeed', 0, 500, 1, 'tree seed'),
      r('treeHeightMin', 4, 30, 0.5, 'height min (m)'),
      r('treeHeightMax', 4, 30, 0.5, 'height max (m)'),
      r('treeCrownWidth', 0.3, 2.5, 0.01, 'crown width'),
      r('leafCardSize', 0.1, 1.5, 0.01, 'leaf cluster (m)'),
      r('leafScatter', 0, 2, 0.01, 'cluster scatter (m)'),
      r('crownNormals', 0, 1, 0.01, 'crown normals'),
      r('crownAO', 0, 1, 0.01, 'crown depth dark'),
      r('crownDensity', 0, 0.8, 0.01, 'crown self-shadow'),
      r('leafGlow', 0, 4, 0.01, 'backlit leaf glow'),
      tog('nearLeaves', 'real near leaves'),
      r('nearLeafSize', 0.03, 0.2, 0.005, 'near leaf size (m)'),
      r('cardFace', 0, 2, 0.05, 'leaf cards face camera'),
      h('Aspen motion'),
      r('treeLean', 0, 0.2, 0.001, 'lean at 10 m/s (rad)'),
      r('treeSwayHz', 0, 2, 0.01, 'sway Hz at 14 m'),
      r('leafFlutter', 0, 1.5, 0.01, 'leaf quake'),
      r('leafFlutterHz', 0, 10, 0.1, 'quake Hz'),
      r('leafSilver', 0, 1, 0.01, 'gust silvering'),
      h('Bluffs'),
      tog('bluffs', 'show bluffs'),
      r('bluffDensity', 0, 1, 0.01, 'density'),
      r('bluffCell', 150, 2000, 10, 'spacing cell (m)'),
      r('bluffRMin', 4, 100, 1, 'half-width min (m)'),
      r('bluffRMax', 4, 200, 1, 'half-width max (m)'),
      r('bluffElong', 1, 6, 0.05, 'elongation'),
      r('bluffEdgeHeight', 0.1, 1, 0.01, 'wall height'),
      r('bluffBaseDark', 0.1, 1, 0.01, 'stem band value'),
      r('bluffValue', 0.05, 1.5, 0.01, 'canopy value'),
      r('bluffLumps', 0, 0.5, 0.005, 'crown humps'),
      r('bluffSkirt', 0, 10, 0.1, 'bare skirt (m)'),
      r('bluffRange', 500, 12000, 100, 'placed out to (m)'),
    ]],
    ['Roads & traffic', [
      tog('road', 'show road'),
      sel('roadDivided', { 'two-lane': 0, 'four-lane divided': 1 }, 'highway'),
      r('roadMedian', 6, 60, 0.5, 'median (m)'),
      r('roadX', -500, 500, 1, 'offset x (m)'),
      r('roadCurve', 0, 300, 1, 'curve amplitude (m)'),
      r('roadCurveLen', 200, 6000, 10, 'curve wavelength (m)'),
      r('roadEmbank', 0, 2.5, 0.05, 'shoulder height (m)'),
      r('ditchDepth', 0, 2.5, 0.05, 'ditch depth (m)'),
      r('fieldEdge', 12, 40, 0.5, 'crop starts at (m)'),
      tog('gridRoads', 'gravel grid roads'),
      r('dust', 0, 1, 0.05, 'grid-road dust (dry)'),
      r('mirage', 0, 2, 0.05, 'road mirage'),
      h('Verge'),
      tog('ditchGrass', 'ditch grass'),
      r('grassHeight', 0.1, 1.5, 0.01, 'grass height (m)'),
      r('roadFlowers', 0, 1.5, 0.05, 'ditch wildflowers'),
      tog('fences', 'fences, stop signs'),
      tog('powerLines', 'power line'),
      r('poleSpan', 40, 150, 1, 'pole span (m)'),
      r('poleOffset', 6, 60, 0.5, 'pole offset (m)'),
      h('Traffic'),
      tog('traffic', 'traffic'),
      r('trafficDensity', 0, 1, 0.01, 'density'),
      r('trafficSpeed', 30, 140, 1, 'speed (km/h)'),
      r('trafficRange', 200, 8000, 50, 'drawn out to (m)'),
      h('Rail'),
      tog('rail', 'rail line'),
      r('railX', -2000, 2000, 10, 'line x (m)'),
      tog('trains', 'trains'),
      r('trainHeadway', 5, 120, 1, 'headway (min)'),
    ]],
    ['Farms & turbines', [
      tog('farmyards', 'farmyards'),
      r('farmDensity', 0, 0.5, 0.01, 'farm density'),
      tog('machinery', 'farm machinery'),
      h('Wind turbines'),
      tog('turbines', 'show turbines'),
      r('hubHeight', 40, 180, 1, 'hub height (m)'),
      r('rotorDiameter', 40, 240, 1, 'rotor diameter (m)'),
      r('farmCover', 0, 1, 0.01, 'farm coverage'),
      r('farmScale', 500, 20000, 50, 'farm patch size (m)'),
      r('farmDir', 0, 360, 1, 'prevailing wind (deg)'),
      r('turbineRange', 1000, 15000, 100, 'placed out to (m)'),
      r('tsr', 3, 12, 0.1, 'tip-speed ratio'),
      r('maxRpm', 0, 30, 0.5, 'max RPM'),
    ]],
    ['Animals', [
      r('cattle', 0, 2, 0.05, 'cattle herds'),
      r('waterfowl', 0, 2, 0.05, 'ducks on sloughs'),
      r('insects', 0, 4, 0.05, 'insects (density)'),
      tog('birds', 'birds'),
      h('Blackbird flocks'),
      tog('boids', 'flocks'),
      btn('reseed flocks', () => { state.params.boidSeed = (state.params.boidSeed + 1) % 1000; on(); }),
      btn('follow a flock (F)', () => { state.follow = !state.follow; state.ride = null; on(); }),
      r('boidSpeed', 5, 20, 0.5, 'cruise speed (m/s)'),
      r('boidHeight', 3, 40, 0.5, 'height (m)'),
      r('boidK', 1, 12, 1, 'neighbors (k)'),
      r('boidSep', 0.5, 6, 0.1, 'separation reach (m)'),
      r('boidSepW', 0, 40, 0.5, 'separation (m/s²)'),
      sel('boidSepOne', { all: 0, nearest: 1 }, 'separate from'),
      r('boidAli', 0, 30, 0.5, 'alignment (m/s²)'),
      r('boidCoh', 0, 40, 0.5, 'cohesion (m/s²)'),
      r('boidBlind', 0, 180, 5, 'blind cone (deg)'),
      r('boidNoise', 0, 3, 0.05, 'wander (m/s²)'),
      r('boidLayer', 0, 2, 0.05, 'height layers (1/s²)'),
      r('boidInformed', 0, 1, 0.01, 'informed share'),
      r('boidGoal', 0, 15, 0.25, 'goal pull (m/s²)'),
      r('boidHome', 100, 800, 10, 'home radius (m)'),
      r('boidEpisode', 30, 300, 5, 'episode (s)'),
      h('Flock flight'),
      r('boidBank', 10, 80, 1, 'max bank (deg)'),
      r('boidRollIn', 0, 30, 0.5, 'roll in (1/s)'),
      r('boidRollOut', 0, 10, 0.1, 'roll out (1/s)'),
      r('boidSpinJ', 0, 400, 5, 'spin coupling (1/s²)'),
      r('boidSpinEta', 0, 20, 0.25, 'spin friction (1/s)'),
      r('boidTurnEvery', 0, 60, 1, 'turn every (s, 0 off)'),
      r('boidTurnDeg', 0, 180, 5, 'turn (deg)'),
      r('boidTurnInit', 1, 20, 1, 'turn starters'),
    ]],
    ['Sound', [
      { ...r('gainDb', 0, 50, 1, 'listening gain (dB)'), obj: () => app.audio, local: true },
      { ...tog('headphones', 'headphones (head model)'), obj: () => app.audio, bool: true, local: true },
      r('rustleLevel', 25, 65, 0.5, 'wind bed dB(A) at 3 m/s'),
      r('rustleSlope', 0, 4, 0.1, 'bed dB per m/s'),
      r('airTemp', -30, 40, 1, 'air temperature (°C)'),
      r('humidity', 5, 100, 1, 'humidity (%)'),
      h('Sources'),
      r('wireLevel', 0, 70, 0.5, 'wires dB at 1 m, 5 m/s'),
      r('aspenLevel', 0, 60, 0.5, 'aspen dB at the bluff edge'),
      r('trafficLevel', -20, 10, 0.5, 'traffic trim dB'),
      r('turbineLevel', 90, 115, 0.5, 'turbine dB(A) power'),
      r('hornLevel', 90, 120, 0.5, 'train horn dB(A) @30 m'),
      r('bellLevel', 70, 105, 0.5, 'crossing bell dB(A) @3 m'),
      r('locoLevel', 70, 95, 0.5, 'locomotive dB(A) @30 m'),
      r('railLevel', 70, 95, 0.5, 'rail cars dB(A) @25 m'),
      r('machineLevel', 60, 90, 0.5, 'tractor dB(A) @7.5 m'),
      r('planeLevel', 90, 120, 0.5, 'ag plane dB(A) @4.5 m'),
      r('beeLevel', 10, 50, 0.5, 'bee dB @1 m'),
      r('birdLevel', -20, 10, 0.5, 'bird trim dB'),
    ]],
    ['Test material', [
      tog('groundPattern', 'gold/green test pattern'),
      r('goldCoverage', 0, 1, 0.01, 'gold coverage'),
      r('grazingGain', 0, 2, 0.01, 'grazing gain'),
      r('gustAmp', 0, 1, 0.01, 'gust band amplitude'),
      r('gustWavelength', 5, 400, 1, 'gust wavelength (m)'),
      r('gustSpeed', 0, 30, 0.1, 'gust speed (m/s)'),
    ]],
  ];
}

const CSS = `
.fp, .fp-handle { --bg: #0e0f0d; --field: #1a1b18; --ink: #e8e4d0; --label: #d6d1ba; --muted: #aaa58f; --dim: #8d8975;
  --gold: #e2bd3c; --gold-ink: #f0cf55; --line: rgb(232 228 208 / 0.1); --edge: rgb(232 228 208 / 0.16);
  --mono: 12px/1.4 ui-monospace, SFMono-Regular, Consolas, monospace; }
.fp-handle { position: fixed; top: 8px; right: 8px; z-index: 3; display: flex; align-items: center; gap: 8px;
  padding: 5px 8px 5px 10px; border: 0; border-radius: 4px; background: rgb(12 13 12 / 0.72); color: var(--ink);
  font: 500 13px/1.3 system-ui, sans-serif; cursor: pointer; }
.fp-handle:hover { background: rgb(12 13 12 / 0.9); }
.fp-handle[hidden], .fp [hidden] { display: none !important; }
.fp kbd, .fp-handle kbd { padding: 0 5px; border-radius: 3px; background: rgb(232 228 208 / 0.14); color: var(--ink); font: var(--mono); }
.fp { position: fixed; top: 0; right: 0; bottom: 0; z-index: 4; width: min(clamp(640px, 26vw, 780px), 100vw); display: grid;
  grid-template: auto minmax(0, 1fr) / 160px minmax(0, 1fr); color-scheme: dark; color: var(--ink); background: var(--bg);
  box-shadow: -6px 0 24px rgb(0 0 0 / 0.35); font: 13px/1.35 system-ui, -apple-system, 'Segoe UI', sans-serif;
  accent-color: var(--dim); transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1), visibility 0s linear 0s; }
.fp:not(.open) { transform: translateX(100%); visibility: hidden;
  transition: transform 160ms cubic-bezier(0.7, 0, 0.84, 0), visibility 0s linear 160ms; }
@media (prefers-reduced-motion: reduce) { .fp, .fp:not(.open) { transition: none; } }
.fp ::selection { background: rgb(226 189 60 / 0.35); }
.fp * { scrollbar-width: thin; scrollbar-color: var(--edge) transparent; }
.fp :focus-visible { outline: 2px solid var(--gold); outline-offset: 1px; }
.fp header { grid-column: 1 / -1; display: grid; gap: 8px; padding: 12px 14px 10px; border-bottom: 1px solid var(--line); }
.fp .top { display: flex; align-items: center; gap: 6px; }
.fp h1 { flex: 1; margin: 0; font-size: 16px; font-weight: 600; }
.fp button { padding: 4px 10px; border: 1px solid var(--edge); border-radius: 4px; background: none; color: inherit;
  font: inherit; cursor: pointer; }
.fp button:hover { background: rgb(232 228 208 / 0.08); }
.fp button:active { background: rgb(232 228 208 / 0.14); }
.fp button.done { border-color: var(--gold); color: var(--gold-ink); }
.fp .close { border-color: transparent; color: var(--muted); font-size: 18px; line-height: 1; padding: 2px 8px; }
.fp .scene { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 10px; }
.fp .scene span, .fp .save span, .fp .find label { color: var(--muted); }
.fp .scene span, .fp .save span { min-width: 52px; }
.fp .save { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; align-items: center; gap: 6px 10px; }
.fp button:disabled { opacity: 0.45; cursor: default; background: none; }
.fp select, .fp input[type=search], .fp input[type=text] { min-width: 0; padding: 5px 8px; border: 1px solid var(--edge); border-radius: 4px;
  background: var(--field); color: inherit; font: inherit; }
.fp select:hover, .fp input[type=search]:hover, .fp input[type=text]:hover { border-color: rgb(232 228 208 / 0.3); }
.fp .find { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 10px; }
.fp .find label { display: flex; align-items: center; gap: 6px; white-space: nowrap; cursor: pointer; }
.fp .find input[type=checkbox] { accent-color: var(--gold); }
.fp input::placeholder { color: var(--dim); }
.fp nav { overflow-y: auto; padding: 8px 6px 16px; border-right: 1px solid var(--line); }
.fp nav button { display: flex; width: 100%; justify-content: space-between; gap: 6px; padding: 5px 8px; border: 0;
  text-align: left; color: #c9c4ad; }
.fp nav button[aria-current=true] { background: rgb(226 189 60 / 0.12); color: var(--gold-ink); }
.fp nav b { font-weight: 500; color: var(--gold); font-variant-numeric: tabular-nums; }
.fp nav.hits b { color: var(--muted); }
.fp main { overflow-y: auto; padding: 4px 14px 24px; }
.fp section > h2 { margin: 16px 0 4px; font-size: 14px; font-weight: 600; }
.fp main:not(.all) section > h2 { display: none; }
.fp h3 { margin: 14px 0 2px; font-size: 12px; font-weight: 600; color: var(--muted); }
.fp .row { display: grid; grid-template-columns: minmax(120px, 1fr) minmax(120px, 1.3fr) 64px; align-items: center;
  gap: 10px; min-height: 26px; }
.fp .row > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--label); cursor: default; }
.fp .row.mod { accent-color: var(--gold); }
.fp .row.mod > span { color: var(--gold-ink); }
.fp .row.mod > span::before { content: ''; display: inline-block; width: 5px; height: 5px; margin: 0 6px 2px 0;
  border-radius: 50%; background: var(--gold); }
.fp .row input[type=range] { width: 100%; margin: 0; }
.fp .row input[type=number] { width: 100%; box-sizing: border-box; padding: 2px 4px; border: 1px solid transparent;
  border-radius: 3px; background: none; color: inherit; text-align: right; font: var(--mono); font-variant-numeric: tabular-nums; }
.fp .row input[type=number]:hover { border-color: var(--edge); }
.fp .row input[type=number]:focus { border-color: var(--gold); outline: none; background: var(--field); }
.fp .row input[type=number]::-webkit-inner-spin-button { display: none; }
.fp .row.wide { grid-template-columns: minmax(0, 1fr) 220px; }
.fp .row.wide input[type=checkbox] { justify-self: end; width: 15px; height: 15px; margin: 0; }
.fp .row.act { grid-template-columns: auto; justify-content: start; padding: 2px 0; }
.fp .empty { margin: 24px 0; color: var(--muted); }
.fp .empty button { margin-top: 8px; }
@media (max-width: 560px) {
  .fp { grid-template: auto auto minmax(0, 1fr) / minmax(0, 1fr); }
  .fp nav { display: flex; overflow-x: auto; padding: 6px; border: 0; border-bottom: 1px solid var(--line); }
  .fp nav button { width: auto; flex: none; }
  .fp .row { grid-template-columns: minmax(0, 1fr) 110px 56px; }
  .fp .row.wide { grid-template-columns: minmax(0, 1fr) auto; }
}
`;

const KEY = 'fields:panel';
const typing = (el) => el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && !/^(range|checkbox|button)$/.test(el.type));
const decimals = (step) => Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
// labels are written lowercase in groups(); shown in Title Case: short joining words stay lowercase, and so do units,
// anything in parentheses and anything already carrying a capital or a digit (dB, EV, 1/4)
const SMALL = new Set('a an the and or nor but of in on at to for by per vs via x as'.split(' '));
const UNITS = new Set('s m ms km min deg'.split(' '));
function tc(s) {
  let par = 0;
  return String(s).split(' ').map((w, i) => {
    const keep = par > 0 || w.startsWith('(') || /[A-Z0-9@+°]/.test(w) || UNITS.has(w) || (i > 0 && SMALL.has(w));
    par += (w.match(/\(/g) || []).length - (w.match(/\)/g) || []).length;
    return keep ? w : w.replace(/(^|[-/])([a-z])/g, (m, a, b) => a + b.toUpperCase());
  }).join(' ');
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&${{ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' }[c]};`);

export function createPanel(app) {
  const { state } = app;
  const p = state.params;
  let shots = 0;
  let ui = { open: false, tab: 0, mod: false };
  try { Object.assign(ui, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* storage unavailable */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(ui)); } catch { /* storage unavailable */ } };

  const style = document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
  const handle = document.body.appendChild(Object.assign(document.createElement('button'), {
    className: 'fp-handle', innerHTML: 'Settings <kbd>`</kbd>', title: 'Open settings (`)',
  }));
  const el = document.body.appendChild(Object.assign(document.createElement('aside'), { className: 'fp' }));
  el.setAttribute('aria-label', 'Settings');

  // scene picker: presets, then the viewer's own saved presets (only when there are any), then the goldens by their labels
  const opt = (id) => `<option value="${esc(id)}">${esc(GOLDEN[id].preset ? tc(GOLDEN[id].preset) : (GOLDEN[id].label.length > 72 ? `${GOLDEN[id].label.slice(0, 70)}…` : GOLDEN[id].label))}</option>`;
  const sceneOpts = () => {
    const ids = Object.keys(GOLDEN), grp = (label, f) => { const l = ids.filter(f); return l.length ? `<optgroup label="${label}">${l.map(opt).join('')}</optgroup>` : ''; };
    return `<option value="">Free Camera</option>${grp('Presets', (id) => GOLDEN[id].preset && !GOLDEN[id].user)}${grp('Your Presets', (id) => GOLDEN[id].user)}${grp('Goldens', (id) => !GOLDEN[id].preset)}`;
  };
  const G = groups(app);
  const rows = []; // { spec, el, range, num, box, sel, g, text, shown }
  let html = `<header>
    <div class="top"><h1>Settings</h1><button data-act="shot" title="PNG and JSON to .scratch/shots">Shot</button>
      <button data-act="reset" title="Every setting back to its default (your mouse, aspect and render scale choices stay)">Reset All</button>
      <button class="close" data-act="close" title="Close (\`)" aria-label="Close settings">×</button></div>
    <label class="scene"><span>Scene</span><select data-act="scene">${sceneOpts()}</select></label>
    <div class="save"><span>Save As</span><input type="text" maxlength="40" placeholder="A name for this view and its settings" aria-label="Preset name">
      <button data-act="save" disabled title="Save the camera, time and every changed setting under this name">Save Preset</button>
      <button data-act="del" hidden title="Delete this saved preset">Delete</button></div>
    <div class="find"><input type="search" placeholder="Search ${G.reduce((n, [, l]) => n + l.filter((s) => s.key).length, 0)} settings (press /)" aria-label="Search settings">
      <label><input type="checkbox" data-act="mod"> Changed Only</label></div>
  </header><nav>${G.map(([name], g) => `<button data-tab="${g}">${esc(tc(name))}<b></b></button>`).join('')}</nav><main>`;
  G.forEach(([name, specs], g) => {
    html += `<section data-g="${g}"><h2>${esc(tc(name))}</h2>`;
    let head = '';
    for (const s of specs) {
      if (s.head) { head = s.head; html += `<h3>${esc(tc(s.head))}</h3>`; continue; }
      const i = rows.length;
      rows.push({ spec: s, g, text: `${name} ${head} ${s.label || s.btn} ${s.key || ''}`.toLowerCase() });
      const L = esc(tc(s.label || ''));
      if (s.btn) html += `<div class="row act" data-i="${i}"><button>${esc(tc(s.btn))}</button></div>`;
      else if (s.tog) html += `<label class="row wide" data-i="${i}"><span>${L}</span><input type="checkbox"></label>`;
      else if (s.opts) html += `<label class="row wide" data-i="${i}"><span>${L}</span><select>${Object.entries(s.opts).map(([k, v]) => `<option value="${v}">${esc(tc(k))}</option>`).join('')}</select></label>`;
      else html += `<div class="row" data-i="${i}"><span>${L}</span><input type="range" min="${s.min}" max="${s.max}" step="${s.step}" aria-label="${L}"><input type="number" step="${s.step}" aria-label="${L} value"></div>`;
    }
    html += '</section>';
  });
  el.innerHTML = `${html}<div class="empty" hidden><p></p><button data-act="allrows">Show Unchanged Too</button></div></main>`;
  const $ = (q) => el.querySelector(q);
  const main = $('main'), search = $('input[type=search]'), scene = $('select[data-act=scene]'), modBox = $('input[data-act=mod]');
  const pname = $('.save input'), saveB = $('[data-act=save]'), delB = $('[data-act=del]');
  let delUndo = null; // a deleted preset can be taken back for a few seconds
  const nav = $('nav'), tabs = [...el.querySelectorAll('nav button')], sections = [...el.querySelectorAll('section')];
  for (const row of el.querySelectorAll('[data-i]')) {
    const r = rows[+row.dataset.i];
    Object.assign(r, { el: row, range: row.querySelector('[type=range]'), num: row.querySelector('[type=number]'), box: row.querySelector('[type=checkbox]'), sel: row.querySelector('select') });
    if (r.spec.key && !r.spec.obj) row.querySelector('span').title = `${r.spec.key} (default ${DEFAULTS[r.spec.key]}) · double-click: back to the scene's value`;
  }

  const obj = (s) => (s.obj ? s.obj() : p);
  const get = (s) => obj(s)?.[s.key];
  // "changed" is against the current scene: the defaults plus the golden's own settings, so edits on a preset stand out
  const base = (k) => GOLDEN[state.golden]?.set?.[k] ?? DEFAULTS[k];
  const isMod = (s) => !s.obj && s.key in DEFAULTS && p[s.key] !== base(s.key);
  function write(r, v) {
    const s = r.spec, o = obj(s);
    if (!o) return;
    o[s.key] = s.bool ? !!v : Number(v);
    s.after?.();
    if (!s.local) app.changed(); else sync();
  }

  // show the active tab, or every match across groups while searching or filtering to changed params
  function filter() {
    const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const all = words.length > 0 || ui.mod;
    main.classList.toggle('all', all);
    let any = false;
    for (const r of rows) {
      r.shown = all ? words.every((w) => r.text.includes(w)) && (!ui.mod || isMod(r.spec)) : r.g === ui.tab;
      if (r.el.hidden === r.shown) r.el.hidden = !r.shown;
    }
    sections.forEach((sec, g) => {
      let vis = false;
      // a subheading shows only above a visible row
      let pending = null;
      for (const c of sec.children) {
        if (c.tagName === 'H3') { pending = c; c.hidden = true; } else if (c.dataset.i && !c.hidden) { vis = true; if (pending) { pending.hidden = false; pending = null; } }
      }
      sec.hidden = !vis;
      any ||= vis;
    });
    $('.empty').hidden = any;
    $('.empty p').textContent = ui.mod ? `Nothing changed${words.length ? ` matches “${search.value.trim()}”` : ' from this scene'}.` : `No settings match “${search.value.trim()}”.`;
    $('.empty button').hidden = !ui.mod;
    tabs.forEach((b, g) => b.setAttribute('aria-current', String(!all && g === ui.tab)));
    sync(true);
  }

  // inputs follow state (cheap: only visible rows touch the DOM, and only when a value changed)
  function sync(force) {
    const counts = G.map(() => 0), hits = main.classList.contains('all'); // the rail counts matches while filtering
    for (const r of rows) {
      const s = r.spec;
      if (!s.key) continue;
      const mod = isMod(s);
      if (hits ? r.shown : mod) counts[r.g]++;
      if (!r.shown && !force) continue;
      if (r.mod !== mod) { r.mod = mod; r.el.classList.toggle('mod', mod); }
      const v = get(s);
      if (v === r.v || document.activeElement === r.num) continue;
      r.v = v;
      if (r.box) r.box.checked = !!v;
      else if (r.sel) r.sel.value = String(v);
      else { r.range.value = v; r.num.value = Number(v).toFixed(decimals(s.step)); }
    }
    tabs.forEach((b, g) => { b.lastChild.textContent = counts[g] || ''; });
    nav.classList.toggle('hits', hits);
    scene.value = state.golden && GOLDEN[state.golden] ? state.golden : '';
    saveB.disabled = !pname.value.trim();
    if (!delUndo) delB.hidden = !GOLDEN[state.golden]?.user;
  }

  function setOpen(open) {
    ui.open = open; save();
    el.classList.toggle('open', open);
    el.inert = !open;
    handle.hidden = open;
    if (!open && el.contains(document.activeElement)) document.activeElement.blur();
    if (open) sync(true);
  }

  const rowOf = (t) => rows[t.closest('[data-i]')?.dataset.i];
  let undo = null; // Reset all can be taken back for a few seconds
  function flash(b, text, back, then) {
    b.textContent = text; b.classList.add('done');
    clearTimeout(b.timer);
    b.timer = setTimeout(() => { b.textContent = back; b.classList.remove('done'); then?.(); }, 5000);
  }
  el.addEventListener('input', (e) => {
    const t = e.target, r = rowOf(t);
    if (t === search) return filter();
    if (t === pname) return sync();
    if (!r) return;
    if (t.type === 'range') { r.num.value = Number(t.value).toFixed(decimals(r.spec.step)); write(r, t.value); }
    else if (t.type === 'checkbox') write(r, t.checked ? 1 : 0);
    else if (t.tagName === 'SELECT') write(r, t.value);
  });
  el.addEventListener('change', (e) => {
    const t = e.target, r = rowOf(t);
    if (t === scene) { if (t.value) { app.setGolden(t.value); pname.value = GOLDEN[t.value].user ? GOLDEN[t.value].preset : ''; sync(); } t.blur(); return; }
    if (t === modBox) { ui.mod = t.checked; save(); return filter(); }
    if (r && t.type === 'number' && t.value !== '') { write(r, t.value); r.v = undefined; sync(); }
  });
  el.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.tab) { ui.tab = +t.dataset.tab; ui.mod = modBox.checked = false; search.value = ''; save(); main.scrollTop = 0; return filter(); }
    const act = t.dataset.act, r = rowOf(t);
    if (r) r.spec.run();
    else if (act === 'close') setOpen(false);
    else if (act === 'allrows') { ui.mod = modBox.checked = false; save(); filter(); }
    else if (act === 'shot') {
      const name = `panel-${++shots}`;
      app.bridge.shot(name).then((m) => { console.info('[fields] shot', m); flash(t, `Saved ${name}`, 'Shot'); });
    } else if (act === 'save') {
      const name = pname.value.trim();
      if (!name) return;
      userPreset(name, presetOf(state));
      state.golden = `U:${name}`;
      scene.innerHTML = sceneOpts(); app.changed();
      flash(t, 'Saved', 'Save Preset', sync);
    } else if (act === 'del') {
      if (delUndo) { // taken back
        userPreset(delUndo.name, delUndo.s); state.golden = `U:${delUndo.name}`; pname.value = delUndo.name; delUndo = null;
        clearTimeout(t.timer); t.textContent = 'Delete'; t.classList.remove('done');
      } else {
        const name = GOLDEN[state.golden]?.preset;
        if (!GOLDEN[state.golden]?.user) return;
        delUndo = { name, s: userPreset(name, null) };
        state.golden = null; pname.value = '';
        flash(t, 'Undo Delete', 'Delete', () => { delUndo = null; sync(); });
      }
      scene.innerHTML = sceneOpts(); app.changed();
    } else if (act === 'reset') {
      if (undo) { Object.assign(p, undo.p); state.golden = undo.golden; undo = null; t.textContent = 'Reset All'; t.classList.remove('done'); return app.changed(); }
      undo = { p: { ...p }, golden: state.golden };
      for (const k in DEFAULTS) if (!PREFS.includes(k)) p[k] = DEFAULTS[k];
      state.golden = null; app.changed();
      flash(t, 'Undo Reset', 'Reset All', () => { undo = null; });
    }
  });
  el.addEventListener('dblclick', (e) => {
    const r = e.target.tagName === 'SPAN' && rowOf(e.target);
    if (r && r.spec.key in DEFAULTS && !r.spec.obj) write(r, base(r.spec.key));
  });
  // a dragged slider gives the keyboard back to the fly camera
  el.addEventListener('pointerup', (e) => { if (e.target.type === 'range' || e.target.type === 'checkbox') e.target.blur(); });
  handle.addEventListener('click', () => setOpen(true));

  const kd = (e) => {
    if (e.code === 'Backquote' && !e.repeat && !typing(e.target)) { e.preventDefault(); setOpen(!ui.open); return; }
    if (!ui.open) return;
    if (e.key === '/' && !typing(e.target)) { e.preventDefault(); search.focus(); search.select(); }
    else if (e.key === 'Enter' && e.target === pname) saveB.click();
    else if (e.key === 'Escape' && el.contains(e.target)) {
      if (e.target === search && search.value) { search.value = ''; filter(); } else setOpen(false);
    }
  };
  addEventListener('keydown', kd);
  const tick = setInterval(() => { if (ui.open && state.playing) sync(); }, 250); // t and other live values

  modBox.checked = ui.mod;
  if (GOLDEN[state.golden]?.user) pname.value = GOLDEN[state.golden].preset;
  filter();
  setOpen(ui.open);

  return {
    refresh() { if (ui.open) (ui.mod ? filter : sync)(); },
    dispose() { clearInterval(tick); removeEventListener('keydown', kd); el.remove(); handle.remove(); style.remove(); },
  };
}
