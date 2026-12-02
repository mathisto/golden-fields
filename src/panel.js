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
  add(mat, 'goldCoverage', 0, 1, 0.01);
  add(mat, 'grazingGain', 0, 2, 0.01);
  add(mat, 'gustAmp', 0, 1, 0.01);
  add(mat, 'gustWavelength', 5, 400, 1).name('gust wavelength (m)');
  add(mat, 'gustSpeed', 0, 30, 0.1).name('gust speed (m/s)');
  add(mat, 'windDir', 0, 360, 1).name('wind toward (deg)');

  const light = gui.addFolder('Light');
  add(light, 'sunElevation', 0, 90, 0.5);
  add(light, 'sunAzimuth', 0, 360, 1);
  add(light, 'lighting', 0, 1, 0.01);
  add(light, 'exposure', 0.2, 3, 0.01);
  add(light, 'fogDensity', 0, 0.003, 0.00001);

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
