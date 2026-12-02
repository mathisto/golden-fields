// The audio engine (docs/research/sound/SYNTHESIS.md, M0). One AudioContext per page, kept on window across hot
// reloads like the GPU device. It starts on the first click or key (browsers forbid sound before a gesture), fades
// in, and "M" toggles mute. Every page load starts muted (Matt, 2026-12-02); the listening gain is a per-browser
// preference, never world state. All sound is made in the mixer worklet;
// an edit to src/audio/worklet/ swaps in a new versioned mixer with a 30 ms crossfade (vite.config.js sends the
// event), with no page reload. listen() renders offline for audio shots, the twin of pixel shots.
import { analyze, spectrogram, wav } from './analyze.js';
import { sha256 } from '../shot.js';
import { publish, writeScene, SNAP_FLOATS, STEP, snapFloats, EH } from './scene.js';

const SR = 48000; // both contexts, whatever the device runs at, so audio shots hash the same everywhere
const FULL_SCALE_PA = 2; // live output 1.0 = 2 Pa (100 dB SPL) before the listening gain
const WORKLET = new URL('./worklet/mixer.js', import.meta.url).href;
// snap: the live scene snapshot, shared with the mixer (seqlock, scene.js) when the page is cross-origin isolated;
// without isolation the same floats go by postMessage each frame
const A = (window.__fieldsAudio ??= { n: 1, ctx: null, master: null, voice: null, muted: true, gainDb: 20, hint: true });
A.emitters ??= []; // live point emitters (bridge: fields.emit)
if (A.snap?.byteLength !== SNAP_FLOATS * 4) A.snap = self.crossOriginIsolated ? new SharedArrayBuffer(SNAP_FLOATS * 4) : new ArrayBuffer(SNAP_FLOATS * 4);
// listening gain over physical level: +20 dB puts the 45 dB(A) wind bed near -35 dBFS. Loud sources (a horn at 30 m
// is 108 dB(A)) would clip there: the mixer's HDR window ducks the mix past -12 dBFS RMS at this gain
try { A.gainDb = +(localStorage.getItem('fields:gainDb') ?? 20); A.head = localStorage.getItem('fields:head') === '1'; } catch {}

import.meta.hot?.on('fields:worklet', () => window.__fieldsAudio.onWorklet?.());

const scale = () => 10 ** (A.gainDb / 20) / FULL_SCALE_PA; // output units per Pa
function level() { return A.muted ? 0 : scale(); }

async function addMixer(ctx, opts) {
  await ctx.audioWorklet.addModule(`${WORKLET}?n=${A.n}`);
  return new AudioWorkletNode(ctx, 'mixer@' + A.n, { numberOfInputs: 0, outputChannelCount: [2], processorOptions: opts });
}

async function swap(seed) {
  const old = A.voice, now = A.ctx.currentTime;
  const node = await addMixer(A.ctx, { seed, snap: A.snap instanceof SharedArrayBuffer ? A.snap : null, hdr: scale(), head: !!A.head });
  const g = A.ctx.createGain();
  g.gain.setValueAtTime(0, now);
  g.gain.linearRampToValueAtTime(1, now + 0.03);
  node.connect(g).connect(A.master);
  A.voice = { node, g, snap: A.snap };
  if (old) {
    old.g.gain.setValueAtTime(1, now);
    old.g.gain.linearRampToValueAtTime(0, now + 0.03);
    setTimeout(() => { old.node.port.postMessage('retire'); old.node.disconnect(); old.g.disconnect(); }, 60);
  }
}

export function createAudio(app) {
  const start = async () => {
    if (A.ctx) return;
    A.ctx = new AudioContext({ sampleRate: SR, latencyHint: 'playback' });
    A.master = A.ctx.createGain();
    A.master.gain.value = 0;
    A.master.connect(A.ctx.destination);
    await swap(app.state.params.seed);
    A.master.gain.setTargetAtTime(level(), A.ctx.currentTime, 0.15); // ~0.5 s fade in
    A.hint = false;
  };
  const onGesture = () => { start().catch((e) => console.warn('[fields] audio start', e)); };
  const onKey = (e) => {
    onGesture();
    if (e.code !== 'KeyM' || e.repeat || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    A.muted = !A.muted;
    if (A.ctx) A.master.gain.setTargetAtTime(level(), A.ctx.currentTime, 0.05);
  };
  addEventListener('pointerdown', onGesture);
  addEventListener('keydown', onKey);
  // worklet edits arrive as one event. Register on every run of this module: Vite drops a module's old listeners
  // when it re-executes (a guard here once left the page with no listener after an edit to analyze.js)
  A.onWorklet = () => { A.n++; if (A.ctx) swap(app.state.params.seed).catch((e) => console.warn('[fields] mixer swap', e)); };

  return {
    // the panel's listening gain, dB over physical level; per browser, never world state
    get gainDb() { return A.gainDb; },
    set gainDb(v) {
      A.gainDb = v;
      try { localStorage.setItem('fields:gainDb', String(v)); } catch {}
      if (A.ctx) A.master.gain.setTargetAtTime(level(), A.ctx.currentTime, 0.05);
      A.voice?.node.port.postMessage({ hdr: scale() });
    },
    // headphones: the spherical head model on every point voice (per browser, like the gain)
    get headphones() { return !!A.head; },
    set headphones(v) {
      A.head = !!v;
      try { localStorage.setItem('fields:head', v ? '1' : '0'); } catch {}
      A.voice?.node.port.postMessage({ head: A.head });
    },
    hud: () => (A.muted ? 'M for sound' : !A.ctx ? 'click for sound' : 'M mutes'),
    status: () => ({
      state: A.ctx?.state ?? 'not started', muted: A.muted, mixer: 'mixer@' + A.n, isolated: self.crossOriginIsolated,
      ...(A.ctx?.playbackStats && { underruns: A.ctx.playbackStats.underrunEvents, latencyMs: +(A.ctx.playbackStats.averageLatency * 1000).toFixed(1) }),
    }),
    // play the probe live (Matt's ear, level checks): probe({kind: 'sine', freq: 1000, db: 60}) or probe(null)
    probe: (p = null) => { A.voice?.node.port.postMessage({ probe: p }); return !!A.voice; },
    // live point emitters: emit(spec) adds one (same fields as listen's emit; positions at world time spec.t, default
    // now) and returns its id; emit(null) clears them all
    emit(spec) {
      if (!spec) { A.emitters.length = 0; return 0; }
      const id = (A.emitters.at(-1)?.id ?? 0) + 1;
      A.emitters.push({ id, t: app.state.t, ...spec });
      return id;
    },
    // once per frame from the loop: what the mixer hears now
    tick() {
      if (!A.voice) return;
      // the snapshot layout changed under a running mixer (an edit to scene.js): swap in a mixer on the new buffer
      if (A.voice.snap !== A.snap) { if (!A.swapping) { A.swapping = true; A.n++; swap(app.state.params.seed).finally(() => { A.swapping = false; }); } return; }
      const { params, t, cam } = app.state;
      publish(A.snap, params, t, cam, A.emitters);
      if (!(A.snap instanceof SharedArrayBuffer)) A.voice.node.port.postMessage({ scene: new Float32Array(A.snap) });
    },
    dispose() { removeEventListener('pointerdown', onGesture); removeEventListener('keydown', onKey); },
  };
}

// Offline audio shot: render `secs` of the world's sound at the current state, analyze it, upload WAV + spectrogram.
// opts.probe = {kind: 'sine' | 'pink', freq, db} adds the test voice at the listener; opts.kind ('canola', 'cereal',
// ...) sets every ring voice to one cover; opts.bed = false silences the world (wind bed, wires, aspen), 'emitters'
// keeps the world's point voices and drops the rustle bed; opts.emit = [{kind: 'tone' |
// 'noise', x, z, h, vx, vz, db (SPL at 1 m), freq, on, off, t}] adds point emitters (positions at world time t,
// default the shot's start). World time runs 1:1 with the audio: the scene is written for every STEP frames ahead of
// the render and handed over whole, so the render needs no suspends.
export async function listen(app, name, { secs = 4, probe = null, kind = null, bed = true, emit = [], hdr = false, head = false } = {}) {
  const frames = Math.round(secs * SR), steps = Math.ceil(frames / STEP);
  const { params, t, cam } = app.state;
  const emitters = emit.map((e, i) => ({ id: i + 1, t, ...e })), stride = snapFloats(Math.min(512, emitters.length + 256)); // + room for the world's own (64 dropped the highest ids)
  const timeline = new Float32Array(steps * stride);
  for (let i = 0; i < steps; i++) {
    const f = timeline.subarray(i * stride, (i + 1) * stride);
    writeScene(f, params, t + (i * STEP) / SR, cam, kind, emitters, !!bed);
    if (bed !== true) f[1] = 0; // 'emitters': the world's point voices without the rustle bed
  }
  const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: frames, sampleRate: SR });
  const node = await addMixer(ctx, { seed: params.seed, probe, timeline, stride, hdr: hdr ? scale() : 0, head }); // hdr: as heard live (levels no longer physical)
  node.connect(ctx.destination);
  const t0 = performance.now();
  const buf = await ctx.startRendering();
  const renderMs = performance.now() - t0;
  const chans = [buf.getChannelData(0), buf.getChannelData(1)];
  const t1 = performance.now();
  const m = analyze(chans, SR);
  const spec = spectrogram(chans, SR);
  const analyzeMs = performance.now() - t1;
  const pcm = new Uint8Array(frames * 8);
  chans.forEach((c, i) => pcm.set(new Uint8Array(c.buffer, c.byteOffset, c.byteLength), i * frames * 4));
  const out = {
    name, secs, sampleRate: SR, t: app.state.t, golden: app.state.golden, cam: { ...app.state.cam }, probe,
    kind, bed, emit: emitters.length, world: bed ? timeline[EH] - emitters.length : 0, worldKinds: bed ? [...new Set(Array.from({ length: timeline[EH] }, (_, i) => timeline[EH + 16 + i * 16 + 1]))] : [], ...m, pcmSha256: await sha256(pcm), voices: (probe ? 1 : 0) + (bed === true ? 14 : 0) + timeline[EH], beds: bed ? 1 : 0,
    usPerQuantum: +((renderMs * 1000) / (frames / 128)).toFixed(1), ms: { render: +renderMs.toFixed(1), analyze: +analyzeMs.toFixed(1) },
    spec: [spec.width, spec.height],
  };
  const t2 = performance.now();
  const json = new TextEncoder().encode(JSON.stringify(out)), w = wav(chans, SR);
  const body = new Uint8Array(12 + json.length + w.length + spec.rgb.length), v = new DataView(body.buffer);
  v.setUint32(0, json.length); v.setUint32(4, w.length); v.setUint32(8, spec.rgb.length);
  body.set(json, 12); body.set(w, 12 + json.length); body.set(spec.rgb, 12 + json.length + w.length);
  const gz = await new Response(new Blob([body]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  const r = await fetch(`/__fields/listen?name=${encodeURIComponent(name)}`, { method: 'POST', body: gz });
  if (!r.ok) throw new Error(`listen upload failed: ${r.status} ${await r.text()}`);
  out.file = await r.json();
  out.ms.upload = +(performance.now() - t2).toFixed(1);
  return out;
}
