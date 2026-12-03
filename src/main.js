// Boot + loop. This module self-accepts HMR: any edit under src/ re-runs it, builds and compiles the new scene
// while the previous app keeps rendering, then swaps, keeping the same GPU device and the same state (seed,
// params, camera, time).
import * as THREE from 'three/webgpu';
import { state, syncURL } from './state.js';
import { getGPU } from './gpu.js';
import { createWorld } from './world.js';
import { GOLDEN, applyCamera } from './cameras.js';
import { createPanel } from './panel.js';
import { createBridge } from './bridge.js';
import { createStats } from './stats.js';
import { createAudio } from './audio/engine.js';
import { render as renderGraded } from './grade.js';
import './rpc.js';

// The previous app (if this is a hot reload) keeps rendering until the new scene's pipelines are compiled.
const prevApp = window.__fieldsApp;

window.__fieldsLoading?.stage('Starting WebGPU');
const { renderer, adapterInfo } = await getGPU();
const stage = document.getElementById('stage');
const hud = document.getElementById('hud');
if (renderer.domElement.parentElement !== stage) stage.appendChild(renderer.domElement);
renderer.domElement.tabIndex = 0;

const world = createWorld(state.params, renderer);
const camera = new THREE.PerspectiveCamera(state.params.fov, 32 / 9, 0.1, 20000);

// Compile every pipeline the current view needs off-screen (async, so the browser can build them in parallel)
// while the old scene stays on screen; then swap. A hot reload never freezes the view on shader compilation.
{
  const el = renderer.domElement;
  applyCamera(camera, state.cam, state.params, el.width && el.height ? el.width / el.height : 32 / 9);
  world.apply(state.params, state.t);
  world.follow(camera);
  const t0 = performance.now();
  window.__fieldsLoading?.stage('Compiling shaders');
  try { await renderer.compileAsync(world.scene, camera); } catch (e) { console.warn('[fields] compileAsync', e); }
  try { if (world.clouds) await renderer.compileAsync(world.clouds.quad, world.clouds.quad.camera); } catch (e) { console.warn('[fields] compileAsync clouds', e); }
  window.__fieldsCompileMs = +(performance.now() - t0).toFixed(0);
}
prevApp?.dispose();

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
    renderer.domElement.removeEventListener('wheel', wheel);
    renderer.domElement.removeEventListener('contextmenu', noMenu);
    panel.dispose();
    stats.dispose();
    app.audio.dispose();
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

// --- free camera (fly cam) ---
//   left-drag  look            right- or middle-drag  pan (slide in the view plane)
//   scroll     dolly along the view direction
//   W/S        fly forward/back where you look (pitch included)   A/D strafe   Q/E down/up
//   Shift      faster. All speeds scale with height above ground, so zooming out to see the field stays quick.
// Camera state stays (x, z, h above ground, yaw, pitch), so moving over hills keeps your height above ground.
function camBasis() {
  const y = (state.cam.yaw * Math.PI) / 180, p = (state.cam.pitch * Math.PI) / 180;
  const fwd = [-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)];
  const right = [Math.cos(y), 0, -Math.sin(y)];
  const up = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]];
  return { fwd, right, up };
}
function moveBy(v, d) {
  state.cam.x += v[0] * d; state.cam.h = Math.max(0.2, state.cam.h + v[1] * d); state.cam.z += v[2] * d;
}
const speedScale = () => Math.max(1.5, state.cam.h);
const fast = (e) => (e?.shiftKey || keys.has('ShiftLeft') || keys.has('ShiftRight'));
function touched() { state.golden = null; app.changed(); }

function pd(e) {
  renderer.domElement.focus();
  e.preventDefault();
  const sx = e.clientX, sy = e.clientY, y0 = state.cam.yaw, p0 = state.cam.pitch;
  const look = e.button === 0;
  const k = state.params.fov / renderer.domElement.clientHeight;
  let lx = sx, ly = sy;
  const mv = (ev) => {
    if (look) {
      state.cam.yaw = y0 + (ev.clientX - sx) * k;
      state.cam.pitch = Math.max(-89, Math.min(89, p0 + (ev.clientY - sy) * k));
    } else {
      // pan: about one pixel of motion at the distance of the ground below
      const s = (speedScale() * 2 * Math.tan((state.params.fov * Math.PI) / 360)) / renderer.domElement.clientHeight;
      const { right, up } = camBasis();
      moveBy(right, -(ev.clientX - lx) * s * (fast(ev) ? 4 : 1));
      moveBy(up, (ev.clientY - ly) * s * (fast(ev) ? 4 : 1));
      lx = ev.clientX; ly = ev.clientY;
    }
    touched();
  };
  const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
  addEventListener('pointermove', mv);
  addEventListener('pointerup', up);
}
function wheel(e) {
  e.preventDefault();
  const notches = -e.deltaY / 100;
  moveBy(camBasis().fwd, notches * 0.25 * speedScale() * (fast(e) ? 5 : 1));
  touched();
}
const noMenu = (e) => e.preventDefault();
const kd = (e) => { if (e.target === document.body || e.target === renderer.domElement) keys.add(e.code); };
const ku = (e) => keys.delete(e.code);
renderer.domElement.addEventListener('pointerdown', pd);
renderer.domElement.addEventListener('wheel', wheel, { passive: false });
renderer.domElement.addEventListener('contextmenu', noMenu);
addEventListener('keydown', kd);
addEventListener('keyup', ku);

function moveCamera(dt) {
  if (!keys.size) return;
  const sp = (fast() ? 8 : 1) * 2.5 * speedScale() * dt;
  const { fwd, right } = camBasis();
  let moved = false;
  const go = (code, v, s) => { if (keys.has(code)) { moveBy(v, s * sp); moved = true; } };
  go('KeyW', fwd, 1); go('KeyS', fwd, -1);
  go('KeyD', right, 1); go('KeyA', right, -1);
  go('KeyE', [0, 1, 0], 1); go('KeyQ', [0, 1, 0], -1);
  if (moved) touched();
}

function renderNow() {
  const t0 = performance.now();
  applyCamera(camera, state.cam, state.params);
  world.apply(state.params, state.t);
  world.follow(camera);
  renderGraded(renderer, world.scene, camera, renderer.domElement.width, renderer.domElement.height);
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
  app.audio.tick();
  const c = state.cam;
  hud.textContent =
    `${frame.gpuMs != null ? `GPU ${frame.gpuMs.toFixed(2)} ms` : 'GPU n/a'}  CPU ${frame.cpuMs.toFixed(2)} ms  ` +
    `${frame.fps.toFixed(0)} fps  ${renderer.domElement.width}x${renderer.domElement.height}\n` +
    `${state.golden || 'free'}  t=${state.t.toFixed(2)}${state.playing ? ' >' : ' ||'}  seed ${state.params.seed}  ` +
    `x ${c.x.toFixed(1)} z ${c.z.toFixed(1)} h ${c.h.toFixed(2)} yaw ${c.yaw.toFixed(1)} pitch ${c.pitch.toFixed(1)}\n` +
    `${adapterInfo.description || adapterInfo.architecture || 'adapter?'}   ; world stats   ${app.audio.hud()}`;
  stats.update(ts);
  if (state.playing) syncURL();
  raf = requestAnimationFrame(loop);
}

// first boot from a URL with g=: place the golden camera but keep the URL's time
if (!window.__fieldsBooted && state.golden && GOLDEN[state.golden]) Object.assign(state.cam, GOLDEN[state.golden].cam);
window.__fieldsBooted = true;
app.audio = createAudio(app); // before the panel, which holds its gain
panel = createPanel(app);
const stats = createStats(app);
app.bridge = createBridge(app);
window.__fieldsApp = app;
syncURL();
raf = requestAnimationFrame(loop);
requestAnimationFrame(() => requestAnimationFrame(() => window.__fieldsLoading?.done())); // after the first frame shows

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
app.hmr.compileMs = window.__fieldsCompileMs;
console.info(`[fields] ready (hot reload #${hmr.count}${hmr.lastMs != null ? `, ${hmr.lastMs} ms from file change` : ''}, pipelines ${window.__fieldsCompileMs} ms). Try: await fields.help()`);

if (import.meta.hot) {
  import.meta.hot.on('vite:beforeUpdate', () => { hmr.pending = 1; hmr.t0 = performance.now(); });
  import.meta.hot.on('vite:afterUpdate', () => { hmr.pending = 0; });
  import.meta.hot.on('vite:error', () => { hmr.pending = 0; });
  import.meta.hot.accept();
}
