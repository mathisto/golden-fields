// Boot + loop. This module self-accepts HMR: any edit under src/ re-runs it, builds and compiles the new scene
// while the previous app keeps rendering, then swaps, keeping the same GPU device and the same state (seed,
// params, camera, time).
import * as THREE from 'three/webgpu';
import { state, syncURL } from './state.js';
import { getGPU } from './gpu.js';
import { createWorld } from './world.js';
import { GOLDEN, applyCamera, applyGolden, groundY } from './cameras.js';
import { createPanel } from './panel.js';
import { createBridge } from './bridge.js';
import { createStats } from './stats.js';
import { createExplorer } from './explorer.js';
import { createAudio } from './audio/engine.js';
import { render as renderGraded } from './grade.js';
import { vehicleEyes } from './cars.js';
import { trainEyes } from './trains.js';
import { machineEyes } from './machinery.js';
import './rpc.js';

// The previous app (if this is a hot reload) keeps rendering until the new scene's pipelines are compiled.
const prevApp = window.__fieldsApp;

window.__fieldsLoading?.stage('Starting WebGPU');
const { renderer, adapterInfo } = await getGPU();
const stage = document.getElementById('stage');
const hud = document.getElementById('hud');
if (renderer.domElement.parentElement !== stage) stage.appendChild(renderer.domElement);
renderer.domElement.tabIndex = 0;

// (a throw here leaves the old app running on a half-rebuilt hot cache: the page looks wrong with no shader error, so
// status().worldError says why)
let world;
window.__fieldsHmrError = null;
try { world = createWorld(state.params, renderer); window.__fieldsWorldError = null; } catch (e) { window.__fieldsWorldError = String(e?.stack ?? e).slice(0, 400); throw e; }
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
const frame = { gpuMs: null, cpuMs: 0, fps: 0, scale: 1, source: adapterInfo.timestampQuery ? 'gpu-timestamp-query' : 'cpu' };
let gpuPending = false;
const keys = new Set();
let panel = null;

const app = {
  state, renderer, world, adapterInfo,
  changed() { dirty = true; if (state.params.aspect !== sizedFor) resize(); syncURL(); panel?.refresh(); },
  requestRender() { dirty = true; },
  setGolden(id) { applyGolden(state, id); app.changed(); },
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
    renderer.domElement.removeEventListener('dblclick', pick);
    renderer.domElement.removeEventListener('wheel', wheel);
    renderer.domElement.removeEventListener('contextmenu', noMenu);
    panel.dispose();
    stats.dispose();
    explorer.dispose();
    app.audio.dispose();
    world.dispose();
  },
};

// --- sizing: the canvas fills the window, or is the largest rect of a fixed shape in it (params.aspect) ---
const ASPECTS = [0, 32 / 9, 21 / 9, 16 / 9, 4 / 3];
let sizedFor = null;
function resize() {
  const W = stage.clientWidth, H = stage.clientHeight, a = ASPECTS[state.params.aspect] || W / H;
  const w = Math.min(W, Math.floor(H * a)), h = Math.min(H, Math.floor(w / a));
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h);
  applyCamera(camera, state.cam, state.params, w / h);
  sizedFor = state.params.aspect;
  dirty = true;
}
addEventListener('resize', resize);
resize();

// --- free camera (fly cam) ---
//   right-drag look            left- or middle-drag   pan (slide in the view plane); params.swapMouse swaps the two,
//   params.invertLookX / invertLookY flip the look drag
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
function touched() { state.golden = null; state.follow = false; state.ride = null; app.changed(); } // manual control ends a follow or a ride

function pd(e) {
  renderer.domElement.focus();
  e.preventDefault();
  const sx = e.clientX, sy = e.clientY, y0 = state.cam.yaw, p0 = state.cam.pitch;
  const look = e.button === (state.params.swapMouse > 0.5 ? 0 : 2), ry0 = state.ride?.yaw ?? 0, rp0 = state.ride?.pitch ?? 0;
  const k = state.params.fov / renderer.domElement.clientHeight;
  const kx = state.params.invertLookX > 0.5 ? -k : k, ky = state.params.invertLookY > 0.5 ? -k : k;
  let lx = sx, ly = sy;
  const mv = (ev) => {
    if (look && state.ride) { // look around inside the cab
      state.ride.yaw = ry0 + (ev.clientX - sx) * kx;
      state.ride.pitch = Math.max(-60, Math.min(60, rp0 + (ev.clientY - sy) * ky));
      dirty = true;
      return;
    }
    if (look) {
      state.cam.yaw = y0 + (ev.clientX - sx) * kx;
      state.cam.pitch = Math.max(-89, Math.min(89, p0 + (ev.clientY - sy) * ky));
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
  if (state.follow) { followZoom = Math.min(8, Math.max(0.15, followZoom * Math.exp(-notches * 0.15))); return; } // up: closer
  moveBy(camBasis().fwd, notches * 0.25 * speedScale() * (fast(e) ? 5 : 1));
  touched();
}
const noMenu = (e) => e.preventDefault();
const kd = (e) => {
  if (e.target !== document.body && e.target !== renderer.domElement) return;
  if (e.code === 'KeyF' && !e.repeat) { state.follow = !state.follow; state.ride = null; flockKey = null; app.changed(); return; }
  if (e.code === 'Escape') { state.follow = false; state.ride = null; app.changed(); return; }
  keys.add(e.code);
};
const ku = (e) => keys.delete(e.code);
renderer.domElement.addEventListener('pointerdown', pd);
renderer.domElement.addEventListener('dblclick', pick);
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

// follow a flock (F): the camera chases the flock in the air nearest it, ~25 m behind and ~14 m to one side, a few
// meters above it, looking at it; it keeps that flock until it drops into the crop, then takes the next nearest
let flockKey = null, followZoom = 1; // scroll while following scales the chase offsets
function followFlock(dt) {
  if (!state.follow) return;
  const C = world.boids?.centers(renderer);
  if (!C?.list.length) return;
  const cam = state.cam;
  let f = C.list.find((x) => x.key === flockKey);
  if (!f) {
    f = C.list.reduce((a, b) => (Math.hypot(b.c[0] - cam.x, b.c[2] - cam.z) < Math.hypot(a.c[0] - cam.x, a.c[2] - cam.z) ? b : a));
    flockKey = f.key;
  }
  const c = f.c.map((x, k) => x + f.v[k] * (state.t - C.t)); // the readback is a frame or two old
  const sp = Math.hypot(f.v[0], f.v[2]) || 1, hx = f.v[0] / sp, hz = f.v[2] / sp;
  const a = 1 - Math.exp(-dt * 1.5);
  const zb = 25 * followZoom, zs = 14 * followZoom;
  cam.x += (c[0] - hx * zb - hz * zs - cam.x) * a;
  cam.z += (c[2] - hz * zb + hx * zs - cam.z) * a;
  const gy = groundY(state.params, cam.x, cam.z);
  cam.h += (Math.max(1.5, c[1] + 4 * followZoom - gy) - cam.h) * a;
  const dx = c[0] - cam.x, dy = c[1] - gy - cam.h, dz = c[2] - cam.z;
  cam.yaw = (Math.atan2(-dx, -dz) * 180) / Math.PI;
  cam.pitch = (Math.atan2(dy, Math.hypot(dx, dz)) * 180) / Math.PI;
  state.golden = null;
  dirty = true;
}

// ride a vehicle: double-click a car, truck, train or farm machine and the camera sits in its driver's seat (vehicleEyes, trainEyes:
// pure functions of seed and time, so riding is exact at any t); drag looks around, Esc or WASD/scroll gets out
const eyesNear = (x, z, R) => [...vehicleEyes(state.params, state.t, x, z, R), ...trainEyes(state.params, state.t, z, R),
  ...machineEyes(state.params, state.t, x, z, R)];
function pick(e) {
  const r = renderer.domElement.getBoundingClientRect();
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
  const o = ray.ray.origin, d = ray.ray.direction;
  let best = null;
  for (const v of eyesNear(state.cam.x, state.cam.z, 3000)) {
    // the body's middle: half its length behind the eye, a meter down
    const c = new THREE.Vector3(v.x - v.hx * v.len * 0.4, v.y - 1, v.z - v.hz * v.len * 0.4).sub(o);
    const along = c.dot(d);
    if (along < 1) continue;
    const off = c.clone().sub(d.clone().multiplyScalar(along)).length();
    const tol = Math.max(v.len * 0.45, 2.5, along * 0.012); // a vehicle's half length, or ~0.7 deg far off
    if (off < tol && (!best || along < best.along)) best = { v, along };
  }
  if (!best) return;
  state.ride = { key: best.v.key, x: best.v.x, z: best.v.z, yaw: 0, pitch: -2 };
  state.follow = false;
  app.changed();
}
app.board = (key) => {
  if (key === null) { state.ride = null; app.changed(); return null; }
  const list = eyesNear(state.cam.x, state.cam.z, 3000);
  const v = key ? list.find((e) => e.key === key) : list.sort((a, b) => Math.hypot(a.x - state.cam.x, a.z - state.cam.z) - Math.hypot(b.x - state.cam.x, b.z - state.cam.z))[0];
  if (!v) return null;
  state.ride = { key: v.key, x: v.x, z: v.z, yaw: 0, pitch: -2 }; state.follow = false; app.changed();
  return { key: v.key, at: [Math.round(v.x), Math.round(v.z)] };
};
function rideVehicle() {
  if (!state.ride) return;
  // looked for round where it was last (boarded from up to 3 km away, it is not near the camera on the first frame)
  const v = eyesNear(state.ride.x ?? state.cam.x, state.ride.z ?? state.cam.z, 400).find((e) => e.key === state.ride.key);
  if (!v) { state.ride = null; app.changed(); return; } // out of its range (a scrub far away): back to the free camera
  state.ride.x = v.x; state.ride.z = v.z;
  const cam = state.cam;
  cam.x = v.x; cam.z = v.z;
  cam.h = v.y - groundY(state.params, v.x, v.z);
  cam.yaw = (Math.atan2(-v.hx, -v.hz) * 180) / Math.PI + state.ride.yaw;
  cam.pitch = state.ride.pitch;
  state.golden = null;
}

function renderNow() {
  const t0 = performance.now();
  rideVehicle();
  applyCamera(camera, state.cam, state.params);
  world.apply(state.params, state.t);
  world.follow(camera);
  const s = state.params.renderScale || frame.scale, cv = renderer.domElement; // the scene at the render scale; FSR 1 fills the canvas (grade.js)
  renderGraded(renderer, world.scene, camera, Math.round(cv.width * s), Math.round(cv.height * s));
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

// renderScale 0 (Auto): every half second, step the scale 5% down while frames take over 18 ms, 5% up under 14 ms
// (60 fps with room), between 50% and 100%
let autoT = 0, autoN = 0;
function autoScale(dt) {
  if (state.params.renderScale > 0 || dt <= 0) return;
  autoT += dt; autoN++;
  if (autoT < 0.5) return;
  const ms = (autoT / autoN) * 1000, s = frame.scale;
  frame.scale = Math.round(Math.min(1, Math.max(0.5, ms > 18 ? s - 0.05 : ms < 14 ? s + 0.05 : s)) * 20) / 20;
  autoT = autoN = 0;
}

// Rendering continuously keeps the frame-time readout live; the scene itself only depends on state.
function loop(ts) {
  if (disposed) return;
  if (app.busy) { lastTs = ts; raf = requestAnimationFrame(loop); return; } // a shot owns the state right now
  const dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.1) : 0;
  if (dt > 0) frame.fps = frame.fps ? frame.fps * 0.9 + (1 / dt) * 0.1 : 1 / dt;
  autoScale(dt);
  lastTs = ts;
  moveCamera(dt);
  followFlock(dt);
  if (state.playing) { state.t += dt * state.rate; dirty = true; }
  renderNow();
  app.audio.tick();
  const c = state.cam;
  hud.textContent =
    `${frame.gpuMs != null ? `GPU ${frame.gpuMs.toFixed(2)} ms` : 'GPU n/a'}  CPU ${frame.cpuMs.toFixed(2)} ms  ` +
    `${frame.fps.toFixed(0)} fps  ${renderer.domElement.width}x${renderer.domElement.height}${(state.params.renderScale || frame.scale) < 1
      ? ` @ ${Math.round((state.params.renderScale || frame.scale) * 100)}%` : ''}\n` +
    `${state.golden || 'free'}  t=${state.t.toFixed(2)}${state.playing ? ' >' : ' ||'}  seed ${state.params.seed}  ` +
    `x ${c.x.toFixed(1)} z ${c.z.toFixed(1)} h ${c.h.toFixed(2)} yaw ${c.yaw.toFixed(1)} pitch ${c.pitch.toFixed(1)}\n` +
    `${adapterInfo.description || adapterInfo.architecture || 'adapter?'}   ; world stats   ${app.audio.hud()}` +
    (state.ride ? `\nriding ${state.ride.key}: drag to look, Esc to get out`
      : state.follow ? '\nfollowing a flock: scroll to zoom, F or Esc to stop'
        : '\nF follow a flock   double-click a vehicle to ride it   I explorer');
  stats.update(ts);
  explorer.tick(ts);
  if (state.playing) syncURL();
  raf = requestAnimationFrame(loop);
}

// first boot from a URL with g=: place the golden camera but keep the URL's time
if (!window.__fieldsBooted && state.golden && GOLDEN[state.golden]) Object.assign(state.cam, GOLDEN[state.golden].cam);
window.__fieldsBooted = true;
app.audio = createAudio(app); // before the panel, which holds its gain
panel = createPanel(app);
const stats = createStats(app);
const explorer = app.explorer = createExplorer(app, camera);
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
  // a module that fails to load (a syntax error) leaves the old app answering with no other sign; Vite's client only
  // logs it, so the log line is caught for status().hmrError (cleared when a new app boots)
  window.__fieldsErrHook = (m) => { if (m.includes('Failed to reload')) window.__fieldsHmrError = m.slice(0, 300); };
  if (!window.__fieldsErrWrap) { // (once per page; the hook above is replaced on every boot)
    window.__fieldsErrWrap = true;
    const err = console.error;
    console.error = (...a) => { window.__fieldsErrHook?.(a.map(String).join(' ')); err(...a); };
  }
  import.meta.hot.accept();
}
