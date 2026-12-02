// Boot + loop. This module self-accepts HMR: any edit under src/ re-runs it, it disposes the previous app and
// rebuilds the scene against the same GPU device and the same state (seed, params, camera, time).
import * as THREE from 'three/webgpu';
import { state, syncURL } from './state.js';
import { getGPU } from './gpu.js';
import { createWorld } from './world.js';
import { GOLDEN, applyCamera } from './cameras.js';
import { createPanel } from './panel.js';
import { createBridge } from './bridge.js';
import './rpc.js';

window.__fieldsApp?.dispose();

const { renderer, adapterInfo } = await getGPU();
const stage = document.getElementById('stage');
const hud = document.getElementById('hud');
if (renderer.domElement.parentElement !== stage) stage.appendChild(renderer.domElement);
renderer.domElement.tabIndex = 0;

const world = createWorld(state.params);
const camera = new THREE.PerspectiveCamera(state.params.fov, 32 / 9, 0.1, 20000);

let raf = 0, lastTs = 0, dirty = true, disposed = false;
const frame = { gpuMs: null, cpuMs: 0, fps: 0, source: adapterInfo.timestampQuery ? 'gpu-timestamp-query' : 'cpu' };
let gpuPending = false;
const keys = new Set();
let panel = null;

const app = {
  state, renderer, world, adapterInfo,
  changed() { dirty = true; syncURL(); panel?.refresh(); },
  requestRender() { dirty = true; },
  setGolden(id) {
    const g = GOLDEN[id];
    if (!g) throw new Error(`unknown golden "${id}". Known: ${Object.keys(GOLDEN).join(', ')}`);
    Object.assign(state.cam, g.cam);
    if (g.set) Object.assign(state.params, g.set);
    state.t = g.t;
    state.golden = id;
    app.changed();
  },
  step(dt) { state.t += dt; app.changed(); return state.t; },
  frameStats: () => ({ ...frame }),
  renderNow,
  dispose() {
    disposed = true;
    cancelAnimationFrame(raf);
    removeEventListener('resize', resize);
    removeEventListener('keydown', kd);
    removeEventListener('keyup', ku);
    renderer.domElement.removeEventListener('pointerdown', pd);
    panel.dispose();
    world.dispose();
  },
};

// --- sizing: the canvas is the largest 32:9 rect in the window (the target display) ---
function resize() {
  const W = stage.clientWidth, H = stage.clientHeight;
  const w = Math.min(W, Math.floor((H * 32) / 9)), h = Math.floor((w * 9) / 32);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h);
  camera.aspect = w / h;
  dirty = true;
}
addEventListener('resize', resize);
resize();

// --- free camera: drag to look, WASD to move, Q/E eye height, Shift for speed ---
function pd(e) {
  renderer.domElement.focus();
  const sx = e.clientX, sy = e.clientY, y0 = state.cam.yaw, p0 = state.cam.pitch;
  const k = state.params.fov / renderer.domElement.clientHeight;
  const mv = (ev) => {
    state.cam.yaw = y0 + (ev.clientX - sx) * k;
    state.cam.pitch = Math.max(-89, Math.min(89, p0 + (ev.clientY - sy) * k));
    state.golden = null;
    app.changed();
  };
  const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
  addEventListener('pointermove', mv);
  addEventListener('pointerup', up);
}
const kd = (e) => { if (e.target === document.body || e.target === renderer.domElement) keys.add(e.code); };
const ku = (e) => keys.delete(e.code);
renderer.domElement.addEventListener('pointerdown', pd);
addEventListener('keydown', kd);
addEventListener('keyup', ku);

function moveCamera(dt) {
  if (!keys.size) return;
  const sp = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 60 : 6) * dt;
  const yaw = (state.cam.yaw * Math.PI) / 180;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  let mx = 0, mz = 0, mh = 0;
  if (keys.has('KeyW')) { mx += fx; mz += fz; }
  if (keys.has('KeyS')) { mx -= fx; mz -= fz; }
  if (keys.has('KeyA')) { mx += fz; mz -= fx; }
  if (keys.has('KeyD')) { mx -= fz; mz += fx; }
  if (keys.has('KeyE')) mh += 1;
  if (keys.has('KeyQ')) mh -= 1;
  if (!mx && !mz && !mh) return;
  state.cam.x += mx * sp; state.cam.z += mz * sp;
  state.cam.h = Math.max(0.2, state.cam.h + mh * sp * 0.5);
  state.golden = null;
  app.changed();
}

function renderNow() {
  const t0 = performance.now();
  applyCamera(camera, state.cam, state.params);
  world.apply(state.params, state.t);
  world.follow(camera);
  renderer.setRenderTarget(null);
  renderer.render(world.scene, camera);
  frame.cpuMs = performance.now() - t0;
  if (frame.source !== 'cpu' && !gpuPending) {
    gpuPending = true;
    renderer.resolveTimestampsAsync(THREE.TimestampQuery.RENDER).then((ms) => {
      if (ms !== undefined) frame.gpuMs = ms;
      gpuPending = false;
    });
  }
  dirty = false;
}

// Rendering continuously keeps the frame-time readout live; the scene itself only depends on state.
function loop(ts) {
  if (disposed) return;
  if (app.busy) { lastTs = ts; raf = requestAnimationFrame(loop); return; } // a shot owns the state right now
  const dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.1) : 0;
  if (dt > 0) frame.fps = frame.fps ? frame.fps * 0.9 + (1 / dt) * 0.1 : 1 / dt;
  lastTs = ts;
  moveCamera(dt);
  if (state.playing) { state.t += dt * state.rate; dirty = true; }
  renderNow();
  const c = state.cam;
  hud.textContent =
    `${frame.gpuMs != null ? `GPU ${frame.gpuMs.toFixed(2)} ms` : 'GPU n/a'}  CPU ${frame.cpuMs.toFixed(2)} ms  ` +
    `${frame.fps.toFixed(0)} fps  ${renderer.domElement.width}x${renderer.domElement.height}\n` +
    `${state.golden || 'free'}  t=${state.t.toFixed(2)}${state.playing ? ' >' : ' ||'}  seed ${state.params.seed}  ` +
    `x ${c.x.toFixed(1)} z ${c.z.toFixed(1)} h ${c.h.toFixed(2)} yaw ${c.yaw.toFixed(1)} pitch ${c.pitch.toFixed(1)}\n` +
    `${adapterInfo.description || adapterInfo.architecture || 'adapter?'}`;
  if (state.playing) syncURL();
  raf = requestAnimationFrame(loop);
}

// first boot from a URL with g=: place the golden camera but keep the URL's time
if (!window.__fieldsBooted && state.golden && GOLDEN[state.golden]) Object.assign(state.cam, GOLDEN[state.golden].cam);
window.__fieldsBooted = true;
panel = createPanel(app);
app.bridge = createBridge(app);
window.__fieldsApp = app;
syncURL();
raf = requestAnimationFrame(loop);

// window.fields is one stable proxy that always forwards to the newest app, after any pending hot update has
// landed. So the agent can edit a file and call fields.shot() straight away without racing HMR.
// Every method is async through the proxy: always `await fields.x()`.
const settle = async () => {
  const t0 = performance.now();
  while (window.__fieldsHMR?.pending && performance.now() - t0 < 5000) await new Promise((r) => setTimeout(r, 10));
};
window.fields ??= new Proxy({}, {
  get(_, k) {
    if (k === 'then') return undefined;
    const v = window.__fieldsApp?.bridge?.[k];
    if (typeof v !== 'function') return v;
    return async (...a) => { await settle(); return window.__fieldsApp.bridge[k](...a); };
  },
});

const hmr = (window.__fieldsHMR ??= { pending: 0, count: 0, lastMs: null, t0: 0 });
if (hmr.pending) { hmr.count++; hmr.lastMs = +(performance.now() - hmr.t0).toFixed(1); hmr.pending = 0; }
app.hmr = { ...hmr };
console.info(`[fields] ready (hot reload #${hmr.count}${hmr.lastMs != null ? `, ${hmr.lastMs} ms from file change` : ''}). Try: await fields.help()`);

if (import.meta.hot) {
  import.meta.hot.on('vite:beforeUpdate', () => { hmr.pending = 1; hmr.t0 = performance.now(); });
  import.meta.hot.on('vite:afterUpdate', () => { hmr.pending = 0; });
  import.meta.hot.on('vite:error', () => { hmr.pending = 0; });
  import.meta.hot.accept();
}
