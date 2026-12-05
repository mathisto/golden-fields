// window.fields: the agent's handle on the app. Everything is drivable from one javascript_tool call, e.g.
//   await fields.shot('g1-base', { golden: 'G1', set: { goldCoverage: 0.6 }, t: 0 })
// returns the metrics and the path of the PNG + JSON it wrote under .scratch/shots/.
import * as THREE from 'three/webgpu';
import { color, Fn, instanceIndex, storage, vec4 } from 'three/tsl';
import { windAt, windAtCpu, windClock } from './wind.js';
import { GOLDEN, applyCamera, applyGolden } from './cameras.js';
import { DEFAULTS } from './state.js';
import { goldStats, photoMetric, boxValue } from './metric.js';
import { capture, renderOnly, sha256, upload } from './shot.js';
import { render as renderGraded } from './grade.js';
import { palette } from './palette.js';
import { listen as listenOffline } from './audio/engine.js';
import { garageCam, rideCam } from './cars.js';

// the regression set: [golden, cam override, param overrides] per view, one per system or two, at their goldens
const REGRESS = {
  midday: ['Midday'], golden: ['GoldenHour'], storm: ['StormNight'], ditch: ['G1'], bluff: ['TG1'], belt: ['S1'],
  coulee: ['V1'], lake: ['V3'], train: ['R1'], town: ['R3'], birds: ['B1'], sprayer: ['M1'], dust: ['D1'],
  cattle: ['K1'], slough: ['W1'], yardNight: ['N4'], milkyWay: ['N1'],
  woods: ['Midday', { x: 14.2, z: 1500, h: 1.6, yaw: -60, pitch: 0 }],
  woodsTop: ['Midday', { x: 30, z: 1450, h: 120, yaw: 0, pitch: -89.9 }],
  yardFar: ['Midday', { x: -930, z: -200, h: 1.7, yaw: 180, pitch: 0 }, { fov: 3 }],
};
export const SHOT_SIZES = { half: [2560, 720], full: [5120, 1440], small: [1280, 360] };

export function createBridge(app) {
  const { state, renderer } = app;

  function set(params = {}) {
    for (const [k, v] of Object.entries(params)) {
      if (!(k in state.params)) throw new Error(`unknown param "${k}". Known: ${Object.keys(state.params).join(', ')}`);
      state.params[k] = Number(v);
    }
    app.changed();
    return { ...state.params };
  }

  function camera(id) {
    if (typeof id === 'string') app.setGolden(id);
    else if (id) { Object.assign(state.cam, id); state.golden = null; app.changed(); }
    return { golden: state.golden, cam: { ...state.cam } };
  }

  function time(t, { play } = {}) {
    if (t !== undefined) state.t = Number(t);
    if (play !== undefined) state.playing = !!play;
    app.changed();
    return state.t;
  }

  async function measure({ size = 'half', box, boxes } = {}) {
    const [w, h] = Array.isArray(size) ? size : SHOT_SIZES[size];
    const cam = new THREE.PerspectiveCamera();
    applyCamera(cam, state.cam, state.params, w / h);
    cam.near = 0.1; cam.far = 20000; cam.updateProjectionMatrix();
    app.world.apply(state.params, state.t);
    app.world.follow(cam, { exact: true }); // simulations replay what a slider drag left dirty
    // snapshot what this shot renders, before any await
    const snap = { t: state.t, golden: state.golden, cam: { ...state.cam }, params: { ...state.params } };
    const t0 = performance.now();
    const px = await capture(renderer, app.world.scene, cam, w, h);
    const captureMs = performance.now() - t0;
    const t1 = performance.now();
    const full = goldStats(px, w, h);
    const lower = goldStats(px, w, h, [0, 0.5, 1, 1]);
    const custom = box ? goldStats(px, w, h, box) : undefined;
    const metricMs = performance.now() - t1;
    const t2 = performance.now();
    const pixelSha256 = await sha256(px);
    const hashMs = performance.now() - t2;
    return {
      px, w, h,
      m: {
        ...snap, size: [w, h],
        gold: {
          share: +full.share.toFixed(5), lumaMean: +full.goldLumaMean.toFixed(5),
          lowerHalfShare: +lower.share.toFixed(5), lowerHalfLumaMean: +lower.goldLumaMean.toFixed(5),
          ...(custom && { box, boxShare: +custom.share.toFixed(5), boxLumaMean: +custom.goldLumaMean.toFixed(5) }),
        },
        ...(boxes && { boxes: boxes.map((b) => ({ box: b, ...boxValue(px, w, h, b) })) }),
        frame: { ...app.frameStats() },
        ms: { capture: +captureMs.toFixed(1), metric: +metricMs.toFixed(1), hash: +hashMs.toFixed(1) },
        pixelSha256,
      },
    };
  }

  // Shot and metrics options apply to that capture only: the live view (which Matt may be driving) is restored
  // afterwards. Use set(), camera() and time() to change the live view on purpose.
  async function withOpts(opts, fn) {
    const snap = { params: { ...state.params }, cam: { ...state.cam }, golden: state.golden, t: state.t };
    if (opts.golden) applyGolden(state, opts.golden);
    if (opts.cam) {
      // also the URL's array form [x, z, h, yaw, pitch] (an array was silently ignored)
      const c = Array.isArray(opts.cam) ? { x: opts.cam[0], z: opts.cam[1], h: opts.cam[2], yaw: opts.cam[3], pitch: opts.cam[4] } : opts.cam;
      Object.assign(state.cam, c); state.golden = null;
    }
    if (opts.set) for (const [k, v] of Object.entries(opts.set)) {
      if (!(k in state.params)) throw new Error(`unknown param "${k}". Known: ${Object.keys(state.params).join(', ')}`);
      state.params[k] = Number(v);
    }
    if (opts.t !== undefined) state.t = Number(opts.t);
    app.busy = (app.busy || 0) + 1; // the live loop holds still while a shot is in flight
    try {
      return await fn();
    } finally {
      Object.assign(state.params, snap.params); Object.assign(state.cam, snap.cam);
      state.golden = snap.golden; state.t = snap.t;
      app.busy--;
      app.changed(); // re-sync URL and panel, in case a panel touch mid-shot synced the temporary state
    }
  }

  // metrics(): numbers only, nothing written.
  async function metrics(opts = {}) {
    return withOpts(opts, async () => (await measure(opts)).m);
  }

  // shot(name): render at 32:9, write .scratch/shots/<name>.png + .json, return metrics + file info.
  async function shot(name = 'shot', opts = {}) {
    const { px, m } = await withOpts(opts, () => measure(opts));
    m.name = name;
    m.adapter = app.adapterInfo.description || app.adapterInfo.architecture;
    const t = performance.now();
    m.file = await upload(name, m, px);
    m.ms.upload = +(performance.now() - t).toFixed(1);
    return m;
  }

  // film(name, opts, {dt, n}): n shots dt apart from opts.t (or now), <name>-00.png...: motion judged from files
  // (ffmpeg strips, frame differences), since a still cannot show a sheen or a twitch. Returns the gpu ms only
  async function film(name = 'film', opts = {}, { dt = 0.25, n = 12 } = {}) {
    const t0 = opts.t ?? state.t, gpu = [];
    for (let i = 0; i < n; i++) gpu.push((await shot(`${name}-${String(i).padStart(2, '0')}`, { ...opts, t: t0 + i * dt })).frame.gpuMs);
    return { name, n, dt, t0, gpuMs: Math.max(...gpu.filter((x) => x != null)) };
  }

  // S1: same shot twice, return both hashes (call again after a reload and compare).
  async function determinism(name = 's1', opts = { golden: 'G1' }) {
    const a = await shot(`${name}-a`, opts);
    const b = await shot(`${name}-b`, opts);
    return { a: a.pixelSha256, b: b.pixelSha256, identical: a.pixelSha256 === b.pixelSha256, pngA: a.file.pngSha256, pngB: b.file.pngSha256 };
  }

  // S14 color accuracy: unlit swatches of known sRGB colors through the shot path, and through the visible
  // canvas (drawImage of the WebGPU canvas in the same task). Both must return the exact sRGB bytes.
  async function calibrate() {
    const swatches = [0x000000, 0xffffff, 0x808080, 0x404040, 0xc0c0c0, 0xff0000, 0x00ff00, 0x0000ff,
      palette.canolaGold, palette.canolaGap, palette.ditchGreen, palette.pasture, palette.asphalt];
    const scene = new THREE.Scene();
    const n = swatches.length;
    swatches.forEach((hex, i) => {
      const m = new THREE.MeshBasicNodeMaterial();
      m.colorNode = color(hex);
      const q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
      q.position.set(i + 0.5, 0.5, 0);
      scene.add(q);
    });
    const cam = new THREE.OrthographicCamera(0, n, 1, 0, -1, 1);
    const W = n * 16, H = 16;
    const px = await capture(renderer, scene, cam, W, H);
    const read = (buf, w, x, y) => { const i = (y * w + x) * 4; return (buf[i] << 16) | (buf[i + 1] << 8) | buf[i + 2]; };
    const hex = (v) => `#${v.toString(16).padStart(6, '0')}`;
    const shotRows = swatches.map((s, i) => {
      const got = read(px, W, i * 16 + 8, 8);
      const d = Math.max(...[16, 8, 0].map((b) => Math.abs(((got >> b) & 255) - ((s >> b) & 255))));
      return { want: hex(s), got: hex(got), maxDiff: d };
    });
    // visible canvas path
    const canvas = renderer.domElement;
    renderGraded(renderer, scene, cam, canvas.width, canvas.height);
    const c2 = new OffscreenCanvas(canvas.width, canvas.height);
    const ctx = c2.getContext('2d', { colorSpace: 'srgb', willReadFrequently: true });
    ctx.drawImage(canvas, 0, 0);
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const canvasRows = swatches.map((s, i) => {
      const x = Math.floor(((i + 0.5) / n) * canvas.width), y = Math.floor(canvas.height / 2);
      const got = read(img, canvas.width, x, y);
      const d = Math.max(...[16, 8, 0].map((b) => Math.abs(((got >> b) & 255) - ((s >> b) & 255))));
      return { want: hex(s), got: hex(got), maxDiff: d };
    });
    scene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    app.requestRender();
    return {
      shotMaxDiff: Math.max(...shotRows.map((r) => r.maxDiff)),
      canvasMaxDiff: Math.max(...canvasRows.map((r) => r.maxDiff)),
      canvasFormat: navigator.gpu.getPreferredCanvasFormat(),
      shotRows, canvasRows,
    };
  }

  function render() { app.renderNow(); return app.frameStats(); }

  // bench(opts): GPU time of the scene pass at a size (default the 5120x1440 target), median of N frames, and the
  // CPU time of one frame's world update (cpuMsMedian).
  // Uses timestamp queries around each frame; the live loop holds still meanwhile.
  async function bench(opts = {}) {
    return withOpts(opts, async () => {
      const [w, h] = Array.isArray(opts.size) ? opts.size : SHOT_SIZES[opts.size || 'full'];
      const cam = new THREE.PerspectiveCamera();
      applyCamera(cam, state.cam, state.params, w / h);
      cam.near = 0.1; cam.far = 20000; cam.updateProjectionMatrix();
      app.world.apply(state.params, state.t);
      app.world.follow(cam);
      await renderer.resolveTimestampsAsync(THREE.TimestampQuery.RENDER); // drain the live loop's queries
      await renderer.resolveTimestampsAsync(THREE.TimestampQuery.COMPUTE);
      // one frame's compute (per-plant records + culling), timed on its own
      app.world.follow(cam);
      const computeMs = (await renderer.resolveTimestampsAsync(THREE.TimestampQuery.COMPUTE)) ?? null;
      // CPU per frame: the world's apply + follow (what the live loop runs before it renders), median of 12; the
      // GPU numbers below cannot see it (a 6 ms tile picker hid behind a 5 ms GPU frame)
      const cpu = [];
      for (let i = 0; i < 12; i++) {
        const t0 = performance.now();
        app.world.apply(state.params, state.t);
        app.world.follow(cam);
        cpu.push(performance.now() - t0);
      }
      cpu.sort((a, b) => a - b);
      await renderer.resolveTimestampsAsync(THREE.TimestampQuery.COMPUTE);
      const ms = [];
      const frames = opts.frames || 12;
      // hide: [[ring, part], ...] canola meshes left out of the timed frames (part 0 stems, 1 florets, 2 pods), for the
      // ablation matrix (research canola-pixels 02 step 0, tools/bench-matrix.mjs)
      const hidden = (opts.hide || []).map(([r, k]) => app.world.canola.rings[r]?.meshes[k]).filter((m) => m?.visible);
      for (const m of hidden) m.visible = false;
      try {
        for (let i = 0; i < frames + 2; i++) {
          renderOnly(renderer, app.world.scene, cam, w, h);
          const d = await renderer.resolveTimestampsAsync(THREE.TimestampQuery.RENDER);
          if (i >= 2 && d !== undefined) ms.push(d); // skip warm-up frames (pipeline compile)
        }
        // wall clock: frames back to back until the queue drains. Apple GPUs overlap passes, and the timestamp sum
        // can read over the true frame time (Matt's HUD: GPU 99 ms at 51 fps)
        const dev = renderer.backend.device, t0 = performance.now();
        for (let i = 0; i < 8; i++) renderOnly(renderer, app.world.scene, cam, w, h);
        await dev.queue.onSubmittedWorkDone();
        var wallMs = (performance.now() - t0) / 8;
        await renderer.resolveTimestampsAsync(THREE.TimestampQuery.RENDER);
      } finally { for (const m of hidden) m.visible = true; }
      ms.sort((a, b) => a - b);
      const cn = app.world.canola;
      const ringsOut = cn.rings.map((r, i) => ({ ring: r.cfg.name, tiles: cn.stats.tiles[i], plants: cn.stats.plants[i], vertsPerPlant: r.drawnVerts ?? r.verts }));
      const plants = ringsOut.reduce((s, r) => s + r.plants, 0) + cn.stats.single;
      const verts = ringsOut.reduce((s, r) => s + r.plants * r.vertsPerPlant, 0) + cn.stats.single * (cn.single.drawnVerts ?? cn.single.verts);
      const drawn = await cn.readDrawn(renderer);
      ringsOut.forEach((r, i) => { r.drawn = drawn[i]; });
      return {
        size: [w, h], frames: ms.length, gpuMsMedian: +ms[ms.length >> 1].toFixed(3), wallMs: +wallMs.toFixed(3),
        computeMs: computeMs != null ? +computeMs.toFixed(3) : null, cpuMsMedian: +cpu[cpu.length >> 1].toFixed(3),
        gpuMsMin: +ms[0].toFixed(3), gpuMsMax: +ms[ms.length - 1].toFixed(3),
        plants, drawn: drawn.reduce((a, b) => a + b, 0), mVerts: +(verts / 1e6).toFixed(2),
        mVertsDrawn: +(ringsOut.reduce((t, r) => t + r.drawn * r.vertsPerPlant, 0) / 1e6).toFixed(2), rings: ringsOut,
      };
    });
  }

  // stormBench(opts): the storm impostor's GPU cost (clouds.js stormBench): a whole bake of storm opts.k (default 0),
  // median of 3, and a whole refresh frame by frame (p50 / p90 / p99 / max), the view rendered at opts.size (default
  // half) between frames to keep the GPU busy. Leaves the refreshed result shown (refresh: false: a whole bake). Run it
  // with the live view on the storm, or the next live frame re-bakes for its own view
  async function stormBench(opts = {}) {
    return withOpts(opts, async () => {
      const [w, h] = Array.isArray(opts.size) ? opts.size : SHOT_SIZES[opts.size || 'half'];
      const cam = new THREE.PerspectiveCamera();
      applyCamera(cam, state.cam, state.params, w / h);
      cam.near = 0.1; cam.far = 20000; cam.updateProjectionMatrix();
      app.world.apply(state.params, state.t);
      app.world.follow(cam);
      return app.world.clouds.stormBench(renderer, cam, () => renderOnly(renderer, app.world.scene, cam, w, h), opts);
    });
  }

  // compileStats(): build a throwaway world with fresh materials and time how long its pipelines take to compile,
  // plus the generated WGSL size per material. The number to watch when shaders get slow to hot reload.
  // shader(name): the generated WGSL of a mesh in the live world (vertex and fragment), to diff materials
  async function shader(name) {
    const cam = new THREE.PerspectiveCamera();
    applyCamera(cam, state.cam, state.params, 32 / 9);
    let mesh = null;
    app.world.scene.traverse((o) => { if (o.isMesh && o.name === name) mesh = o; });
    if (!mesh) return { err: `no mesh named ${name}` };
    const sh = await renderer.debug.getShaderAsync(app.world.scene, cam, mesh);
    return { vs: sh.vertexShader, fs: sh.fragmentShader };
  }

  // compileStats(): WGSL size per material of the live world, and how long compiling its scene takes now (cached
  // pipelines make that small; hot-reload timings are in status().hmr). It measures the live world in place: a
  // second world would share the hot-cached systems and steal their meshes from the live scene (scene.add moves an
  // object), which once left the view black.
  async function compileStats({ sizes = true } = {}) {
    const w = app.world;
    const cam = new THREE.PerspectiveCamera();
    applyCamera(cam, state.cam, state.params, 32 / 9);
    cam.near = 0.1; cam.far = 20000; cam.updateProjectionMatrix();
    const t0 = performance.now();
    await renderer.compileAsync(w.scene, cam);
    const compileMs = performance.now() - t0;
    const mats = [];
    if (sizes) {
      const meshes = [];
      w.scene.traverse((o) => { if (o.isMesh) meshes.push(o); });
      for (const o of meshes) {
        try {
          const sh = await renderer.debug.getShaderAsync(w.scene, cam, o);
          mats.push({ name: o.name || o.material.name || o.parent?.type, vsKB: +(sh.vertexShader.length / 1024).toFixed(1), fsKB: +(sh.fragmentShader.length / 1024).toFixed(1) });
        } catch (e) { mats.push({ err: String(e).slice(0, 100) }); }
      }
    }
    app.requestRender();
    const totalKB = mats.reduce((t, m) => t + (m.vsKB || 0) + (m.fsKB || 0), 0);
    return { compileMs: +compileMs.toFixed(0), materials: mats.length, totalKB: +totalKB.toFixed(0), mats };
  }

  // garage(name, {kind, view, fov, size, t}): shot of one parked vehicle kind (p.garage) from side, front, rear, top or 34
  async function garage(name, { kind = 0, view = 'side', fov = 8, ...opts } = {}) {
    return shot(name, { ...garageCam(state.params, kind, view, fov), t: 0, ...opts });
  }

  // ride(name, {t, ...}): shot from the driver's seat of the car following the nearest rig eastbound at time t
  async function ride(name, { t = state.t, ...opts } = {}) {
    const r = rideCam(state.params, t);
    if (!r) return { error: 'no vehicle following a rig within 6 km at this t' };
    return { ...(await shot(name, { cam: r.cam, t, ...opts })), ride: r };
  }

  // windTwin(n): the CPU wind twin (windAtCpu, used by sound) against the GPU windAt at n random points around the
  // camera, at the live time. Returns the largest differences in speed, gust and wave.
  async function windTwin(n = 256, range = 2000) {
    const u = window.__fieldsU, p = state.params, t = state.t, c = state.cam;
    app.world.apply(p, t);
    const pts = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { pts[2 * i] = c.x + (Math.random() * 2 - 1) * range; pts[2 * i + 1] = c.z + (Math.random() * 2 - 1) * range; }
    const inAttr = new THREE.StorageBufferAttribute(pts, 2), outAttr = new THREE.StorageBufferAttribute(new Float32Array(n * 4), 4);
    const inp = storage(inAttr, 'vec2', n).toReadOnly(), out = storage(outAttr, 'vec4', n);
    const k = Fn(() => { const w = windAt(u, inp.element(instanceIndex)); out.element(instanceIndex).assign(vec4(w.speed, w.gust, w.wave, w.mean)); })().compute(n);
    await renderer.computeAsync(k);
    const g = new Float32Array(await renderer.getArrayBufferAsync(outAttr));
    const clock = windClock(p, t);
    const err = { speed: 0, gust: 0, wave: 0, mean: 0 };
    let meanSpeed = 0;
    for (let i = 0; i < n; i++) {
      const w = windAtCpu(p, pts[2 * i], pts[2 * i + 1], clock);
      err.speed = Math.max(err.speed, Math.abs(w.speed - g[4 * i])); err.gust = Math.max(err.gust, Math.abs(w.gust - g[4 * i + 1]));
      err.wave = Math.max(err.wave, Math.abs(w.wave - g[4 * i + 2])); err.mean = Math.max(err.mean, Math.abs(w.mean - g[4 * i + 3]));
      meanSpeed += g[4 * i] / n;
    }
    const t0 = performance.now();
    for (let i = 0; i < 1000; i++) windAtCpu(p, pts[(2 * i) % (2 * n)], pts[(2 * i + 1) % (2 * n)], clock);
    return { n, maxErr: Object.fromEntries(Object.entries(err).map(([k, v]) => [k, +v.toExponential(2)])), meanSpeed: +meanSpeed.toFixed(3), cpuUsPerPoint: +((performance.now() - t0)).toFixed(2) };
  }

  // regress('save') shoots the regression set as reg-base-<view>.png; regress() shoots reg-now-<view> and diffs each
  // against its base: a refactor is proven when every view is identical. Each view starts from DEFAULTS (a slider
  // Matt left moved would fail every view). Run it after a full reload: a hot reload can leave another module's
  // state stale, so a page with hot reloads behind it returns trusted: false. 'noise': a few hundred pixels
  // a level or two off, which the same shot shows run to run (the ditch grass, cause unknown: docs/CLEANUP.md)
  async function regress(mode, { size = 'half', only } = {}) {
    const save = mode === 'save', res = {};
    for (const [k, [golden, cam, set]] of Object.entries(REGRESS)) {
      if (only && !only.includes(k)) continue;
      const opts = { golden, cam, size, set: { ...DEFAULTS, ...GOLDEN[golden].set, ...set } };
      if (save) { res[k] = (await shot(`reg-base-${k}`, opts)).pixelSha256.slice(0, 12); continue; }
      // the base's hash from its JSON: a matching view is never uploaded or diffed (~4x faster when all pass)
      const base = await fetch(`/.scratch/shots/reg-base-${k}.json`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null));
      const { px, m } = await withOpts(opts, () => measure(opts));
      if (base && m.pixelSha256 === base.pixelSha256) { res[k] = 'identical'; continue; }
      m.name = `reg-now-${k}`; await upload(m.name, m, px);
      const d = await diff(`reg-base-${k}`, m.name);
      res[k] = d.changedShare <= 1e-3 && d.maxDiff <= 12 ? `noise ${d.changedPixels}px` : `CHANGED ${(d.changedShare * 100).toFixed(2)}% max ${d.maxDiff}`;
    }
    const bad = save ? [] : Object.keys(res).filter((k) => res[k].startsWith('CHANGED'));
    // a hot-reloaded page can hold stale state in a cached system: only a fresh page's verdict counts
    return { mode: save ? 'saved' : bad.length ? `CHANGED: ${bad.join(', ')}` : 'pass', trusted: app.hmr.count === 0, views: res };
  }

  // diff('a', 'b'): changed pixels between two shots already on disk, plus a heatmap PNG.
  async function diff(a, b) {
    const r = await fetch(`/__fields/diff?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`);
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  }

  return {
    state, goldens: GOLDEN, adapter: app.adapterInfo,
    set, camera, time, render, metrics, shot, film, garage, ride, diff, bench, stormBench, compileStats, shader, determinism, calibrate, windTwin, regress,
    // listen(name, opts): offline audio shot -> numbers + .scratch/shots/<name>.wav, .spec.png, .audio.json;
    // opts: golden, cam, set, t (as shot) plus secs, probe {kind: 'sine' | 'pink', freq, db}, kind (every ring voice
    // on one cover: 'canola', 'cereal', 'pulse', 'grass', 'stubble', 'woods') and bed (false = probe alone)
    listen: (name = 'listen', opts = {}) => withOpts(opts, () => listenOffline(app, name, opts)),
    probe: (p) => app.audio?.probe(p),
    // emit({kind: 'tone' | 'noise', x, z, h, vx, vz, db, freq, on, off}) adds a live point emitter, returns its id;
    // emit(null) clears them
    emit: (spec) => app.audio?.emit(spec),
    photos: photoMetric,
    // per-flock bars from a GPU readback (boids.js); boids('replay') times a full replay of the live flocks
    // follow(on): the camera chases the nearest flock (F key); board(key): ride that vehicle (double-click one), or the
    // nearest one with no key; board(null) gets out. Returns what it is riding
    follow: (on = true) => { state.follow = !!on; state.ride = null; app.changed(); return state.follow; },
    board: (key) => app.board(key),
    // explore(x, y): explorer mode's click at canvas CSS pixels (from the top left); returns what it hit
    explore: (x, y) => app.explorer.pick(x, y),
    boids: (what, set = {}) => {
      if (what === 'bars') return app.world.boids?.probe(renderer).then((o) => o.median);
      if (what === 'list') return app.world.boids?.probe(renderer).then((o) => o.filter((r) => r.at).map((r) => ({ slot: r.slot, at: r.at, up: r.up, tEp: r.tEp, axes: r.axes, polar: r.polar }))); // per flock
      // boids('replay'): time a full replay of the live flocks and return the bars; boids('replay', {param: value})
      // replays with those overrides (the live params are untouched; the next live frame marks the flocks dirty)
      const p = { ...state.params, ...set }, cam = new THREE.PerspectiveCamera();
      applyCamera(cam, state.cam, p, 32 / 9);
      // boids('track'): swapping and the turn wave over the next 20 s of flight (the live loop holds meanwhile)
      if (what === 'track' || what === 'track-median') { // track-median: the medians only
        app.busy = true;
        return app.world.boids?.track(renderer, cam, p, state.t, () => app.world.apply(p, state.t))
          .then((r) => (what === 'track' ? r : r.median)).finally(() => { app.busy = false; app.changed(); });
      }
      // boids('twitch'): 3 s at 60 Hz, each flock's bank and heading jitter (deg RMS second difference per frame)
      if (what === 'twitch') {
        app.busy = true;
        return app.world.boids?.track(renderer, cam, p, state.t, () => app.world.apply(p, state.t), 3, 60)
          .then((r) => r.flocks.filter((f) => f.bankJit !== undefined).map((f) => [f.up, f.bankJit, f.headJit])).finally(() => { app.busy = false; app.changed(); });
      }
      return app.world.boids?.replay(renderer, cam, p, state.t, () => app.world.apply(p, state.t));
    },
    status: () => ({ hmr: app.hmr, isolated: self.crossOriginIsolated, audio: app.audio?.status(), frame: app.frameStats(), golden: state.golden, t: state.t, cam: { ...state.cam }, wind: { ...app.world.wind, rpm: app.world.turbines.stats.rpm, hubWind: app.world.turbines.stats.hubWind, near: app.world.turbines.stats.near }, cars: { ...(app.world.cars?.stats || {}) }, yards: app.world.yards?.stats.yards, yardKitsFull: app.world.yards?.stats.full, legs: app.world.yards?.stats.legs, houses: app.world.yards?.stats.houses, hay: { ...(app.world.hay?.stats || {}) }, trains: { ...(app.world.trains?.stats || {}) }, birds: { ...(app.world.birds?.stats || {}) }, boids: { ...(app.world.boids?.stats || {}) }, machines: { ...(app.world.machines?.stats || {}) }, dust: { ...(app.world.dust?.stats || {}) }, nightLights: { ...(app.world.nightLights?.stats || {}) }, roadside: { ...(app.world.roadside?.stats || {}) }, crossings: { ...(app.world.crossings?.stats || {}) }, belts: { ...(app.world.belts?.stats || {}) }, cattle: { ...(app.world.cattle?.stats || {}) }, fowl: { ...(app.world.fowl?.stats || {}) }, insects: { ...(app.world.insects?.stats || {}) }, farTrees: { ...(app.world.farTrees?.stats || {}) }, treeShadow: { ...(app.world.treeShadow?.stats || {}) }, storms: (app.world.storms?.() || []).map((s) => [Math.round(s.x), Math.round(s.z), Math.round(s.d / 1000), +s.stage.toFixed(2)]), grid: app.world.cars?.stats.grid, sloughs: (app.world.sloughs?.list || []).slice(0, 3).map((b) => [Math.round(b.cx), Math.round(b.cz), Math.round(b.R)]), power: { ...(app.world.power?.stats || {}) }, drySlough: (() => { const c = state.cam, d = (app.world.sloughs?.list || []).filter((b) => b.state === 2).sort((a, b) => Math.hypot(a.cx - c.x, a.cz - c.z) - Math.hypot(b.cx - c.x, b.cz - c.z))[0]; return d && [Math.round(d.cx), Math.round(d.cz), Math.round(d.R)]; })(), shaderErrors: window.__fieldsShaderErrors || [], worldError: window.__fieldsWorldError ?? null, hmrError: window.__fieldsHmrError ?? null }),
    step: (dt = 1 / 60) => app.step(dt),
    help: () => `fields bridge:
  set({param: value})        params: ${Object.keys(state.params).join(', ')}
  camera('G1'..'G4' | {x,z,h,yaw,pitch})
  time(t, {play})            deterministic clock; step(dt)
  render()                   one frame on the canvas, returns frame stats
  await metrics(opts)        gold share + frame time, no files
  await shot(name, opts)     PNG + JSON to .scratch/shots/; opts: {golden, cam, set, t, size: 'half'|'full'|'small'|[w,h], box:[x0,y0,x1,y1]}
  await film(name, opts, {dt, n})  n shots dt s apart, <name>-00.png..., for judging motion
  await diff(a, b)           changed pixels between two shots + heatmap PNG
  await regress('save')      shoot the regression set (reg-base-*); regress() diffs against it (refactors: all 0)
  await photos()             pixel metric on reference/drive crops
  await calibrate()          S14 color-accuracy swatches
  await determinism(name)    S1 same shot twice
  await status()             hot-reload count and ms, frame stats, audio state
  await garage(name, opts)   shot of one parked vehicle (kind 0-7: sedan, crossover, pickup, minivan, van, semi,
                             Super B, pickup+RV); opts: view side|front|rear|top|34, fov (8 = near ortho)
  await listen(name, opts)   audio shot: LAeq, octaves, hash + WAV and spectrogram; opts as shot plus secs, probe,
                             kind (one cover for the whole ring), bed (false = no wind bed), emit [point emitters]
  emit({kind, x, z, h, vx, vz, db, freq, on, off})   live point emitter (db = SPL at 1 m); emit(null) clears
  probe({kind, freq, db})    play the test voice live (after a click starts sound); probe(null) stops it`,
  };
}
