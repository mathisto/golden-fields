// The one piece of state that survives HMR and reloads. It lives on window (survives module re-evaluation)
// and is mirrored into the URL (survives full reloads). Everything the frame depends on is in here:
// seed + params + camera + time. Nothing else may feed the render.

export const DEFAULTS = {
  seed: 1,
  // terrain
  hillAmp: 6, // m, peak-ish relief (prairie relief 2-10 m)
  hillWavelength: 420, // m
  // placeholder gold-to-green material
  goldCoverage: 0.55, // base fraction of gold
  grazingGain: 0.9, // how much a grazing view adds gold (crude stand-in for the view-angle effect)
  gustAmp: 0.25, // traveling band amplitude on coverage
  gustWavelength: 60, // m
  gustSpeed: 5, // m/s
  windDir: 30, // degrees, direction the wind blows toward
  // light
  sunElevation: 35, // degrees
  sunAzimuth: 210, // degrees
  lighting: 0.6, // 0 = flat palette color, 1 = full lambert
  exposure: 1.0,
  fogDensity: 0.00035, // 1/m
  fov: 30, // vertical degrees; at 32:9 that is about 87 degrees horizontal
};

export const CAM_DEFAULT = { x: 0, z: 0, h: 1.35, yaw: 0, pitch: 0 };

const NUM_KEYS = Object.keys(DEFAULTS);

function fromURL() {
  const q = new URLSearchParams(location.search);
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
  };
}

export const state = (window.__fieldsState ??= fromURL());

let urlTimer = 0;
export function syncURL() {
  clearTimeout(urlTimer);
  urlTimer = setTimeout(() => {
    const q = new URLSearchParams();
    for (const k of NUM_KEYS) if (state.params[k] !== DEFAULTS[k]) q.set(k, String(+state.params[k].toFixed(6)));
    if (state.golden) q.set('g', state.golden);
    const c = state.cam;
    if (!state.golden) q.set('cam', [c.x, c.z, c.h, c.yaw, c.pitch].map((v) => +v.toFixed(3)).join(','));
    q.set('t', String(+state.t.toFixed(4)));
    if (state.playing) q.set('play', '1');
    history.replaceState(null, '', `${location.pathname}?${q}`);
  }, 120);
}
