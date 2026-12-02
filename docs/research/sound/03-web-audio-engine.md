# Sound 03: the browser audio engine

Research lane 03 of the sound study, 2026-12-02. Question: how do we build procedural sound in Web Audio well, for a
world with hundreds of emitters, a busy main thread, a 100 ms hot-reload loop and a seed-plus-code rule? Lane 01
covers synthesis recipes, and other lanes cover spatial perception and per-source detail. This lane covers the runtime:
threads, nodes against worklet DSP, WASM toolchains, spatialization cost, parameter streaming, autoplay, determinism,
hot reload, measurement, and a recommended architecture with a budget.

Tags: **VERIFIED** means we fetched and read the URL, or ran the experiment ourselves (marked "measured").
**SOURCE** means a search snippet or summary only. **UNVERIFIED** means general knowledge or our own inference.

Measurements were taken on this Mac (Apple M1 Max, 10 cores) in headless Chrome 158 with OfflineAudioContext at
48 kHz. The target machine is the RTX 5070 Ti desktop. Its CPU is not recorded here, so treat the numbers as an order
of magnitude and re-run the same benchmark there (method in section 10).

## Bottom line

1. **Build one AudioWorklet "mixer" and do not build a native node graph per emitter.** We measured a voice made in
   our own JS (seeded noise, two biquads, one-pole air absorption, a fractional delay read, and an equal-power pan) at
   **0.85-1.0 µs per voice per 128-frame quantum**. A native chain doing the same work (buffer source, two biquads,
   equal-power PannerNode, gain) cost **3.4 µs** with a static position and **~17-20 µs** once the panner position was
   automated. The budget per quantum is 2,667 µs. So 256 worklet voices cost about 10% of the audio thread, and 256
   moving native panners would not fit at all. VERIFIED (measured).
2. **The whole graph renders on one real-time thread, so one core is the hard ceiling.** Chromium enables
   `kAudioWorkletThreadRealtimePriority` by default. When a context has an AudioWorklet, all of its Web Audio
   rendering moves onto that worklet thread. VERIFIED (Chromium source; web.dev profiling article). Work that can
   run ahead (slow beds) can go to a Worker that writes PCM into a SharedArrayBuffer ring. A Worker runs at lower
   priority, so it has to buffer ahead. VERIFIED (Chrome design-pattern article).
3. **Drive the engine from fields, not from rAF.** Emitters such as cars, trains, turbines, wind, birds and insects
   are already pure functions of seed and time. The audio side should sample them at *audio time* through a snapshot
   table, and should not receive a stream of per-frame commands. That keeps the main-thread cost near zero, makes
   Doppler and arrival delay a matter of evaluating each emitter at retarded time, and makes offline "audio shots"
   deterministic for free. UNVERIFIED (our design).
4. **Use a SharedArrayBuffer snapshot, which needs COOP/COEP. Neither the dev server nor the Cloudflare tunnel stands
   in the way.** The page loads no cross-origin resources (checked: `index.html` and `src/` reference no external
   URLs). The tunnel passes Vite's own headers through and injects no scripts (checked with `curl` on
   fields.mattkelly.io). Two header lines in `vite.config.js` `server.headers` should do it. Without isolation,
   `SharedArrayBuffer` is not even defined inside the worklet. VERIFIED (measured: `typeof SharedArrayBuffer ===
   "undefined"` in the worklet). MessagePort allocates on the audio thread, and one stress test went glitchy over
   MessagePort until it switched to a SAB. VERIFIED (Mozilla Hacks; karplus-stress-tester wiki).
5. **Spatialize in the worklet with equal-power panning plus distance, air absorption and Doppler. Treat HRTF as a
   later, capped extra.** A static Chrome HRTF PannerNode costs about 4.3 µs per quantum. A moving one costs about
   17 µs, because it runs four 512-point FFT convolvers while it crossfades. VERIFIED (measured; Chromium
   `hrtf_panner.cc`). The spec removed the Doppler API, so we compute Doppler ourselves. VERIFIED (spec has no
   `setVelocity`; Chromium and WebKit removal threads). Resonance Audio Web is archived. Omnitone (Apache-2.0)
   decodes ambisonics with native convolvers but ships measured SADIE HRIRs, which Matt should rule on.
6. **Audio shots work, provided all mixing happens in our worklet.** Rendering the same worklet graph twice offline
   gave bit-identical output. Native graphs that sum several distinct signals did not. Chromium keeps a node's
   connected outputs in a `HashSet`, so the summation order changes from run to run. VERIFIED (measured; Chromium
   `audio_node_wiring.cc`). OfflineAudioContext needs no user gesture, so the agent harness can render audio with
   nobody at the keyboard. VERIFIED (measured headless).
7. **Hot reload needs one trick.** `registerProcessor` with a name that is already registered throws inside the
   worklet, while `addModule()` still resolves. The old code silently keeps running. VERIFIED (spec; measured).
   Version the processor name on every edit (`mixer@7`), add the module again, build the new node, and crossfade.
   Never use `import.meta.hot` in worklet code, since the worklet scope has no `fetch` or WebSocket. VERIFIED
   (measured: `fetch` undefined).
8. **Measure in three ways.** (a) The offline render wall time for a fixed camera and duration, as µs per quantum.
   This is deterministic and is our main CPU metric. (b) `AudioContext.playbackStats` for live underruns and latency
   (present in Chrome 158, updated once per second, visible pages only). (c) The DevTools WebAudio panel or the
   Audion extension for render capacity. `AudioContext.renderCapacity` does not exist in Chrome 158 and is not in
   the current spec. VERIFIED (measured; spec).
9. **Libraries: none at first.** Plain JS in one worklet is fast enough at our scale. If profiling ever demands it,
   Faust (LGPL-2.1 compiler, precompiled to WASM) is the WASM path for heavy DSP. Tone.js (MIT) is a music framework
   built on native nodes, which is the wrong shape for us. Elementary (MIT) is elegant, but its graph-diffing model
   adds nothing we need. Csound (LGPL-2.1, ~11 MB package) is too heavy. RNBO needs Max and has its own export
   license. VERIFIED (licenses via GitHub and npm), UNVERIFIED (fit judgments).
10. **Budget: average audio-thread load at most 30% of a core, at most 60% in the worst quantum. Main thread at most
    0.1 ms per frame.** The first version fits in about 15% (section 11).

## 1. AudioWorklet architecture and real costs

### The render quantum and its budget

- Rendering runs in blocks called render quanta. The default size is 128 frames. The newer spec adds
  `renderSizeHint` (an integer, `"default"` or `"hardware"`) and a `renderQuantumSize` attribute, and allows sizes
  from 1 frame up to 6 seconds' worth. VERIFIED (W3C editor's draft §2.5, §1.2.5).
- Chrome's Intent to Ship for a configurable render quantum got its LGTMs on 2026-07-27/29, targeting M153. VERIFIED
  (blink-dev thread). In Chrome 158, `new AudioContext({renderSizeHint: 256}).renderQuantumSize` returns 256, an
  OfflineAudioContext honors 512, and `process()` receives 512-frame arrays. So it has shipped. VERIFIED (measured).
- At 48 kHz, 128 frames take 2.667 ms. That is the whole graph's budget per callback. VERIFIED (web.dev profiling
  article: "approximately 2.67ms @ 48KHz").
- A larger quantum barely helps throughput. Going from 128 to 512 frames cut worklet cost per voice by about 9%
  (0.93 to 0.85 µs per 128 frames) and native chain cost by about 24% (3.35 to 2.56 µs), at four times the latency.
  VERIFIED (measured). We keep 128.

### Threads and priority in Chrome

- Chromium's `third_party/blink/common/features.cc` sets `kAudioWorkletThreadRealtimePriority` and
  `kAudioWorkletThreadPool` to `FEATURE_ENABLED_BY_DEFAULT`. On Apple platforms it also enables
  `kAudioWorkletThreadRealtimePeriodMac`. VERIFIED.
- With no worklet, the graph renders on the real-time AudioOutputDevice thread. In "worklet mode", "all the web audio
  operations are rendered by the AudioWorklet thread". VERIFIED (web.dev "Profiling Web Audio apps in Chrome"). That
  article also says the worklet thread "is not a real-time priority". The feature flag above shows this has since
  changed. VERIFIED (both sources, so the article is outdated on this point).
- In 2020 the design discussion proposed one shared real-time thread for all AudioContexts and a background-priority
  thread for OfflineAudioContexts. VERIFIED (platform-architecture-dev thread, Hongchan Choi 2020-08-10). So an
  offline render runs at background priority. Its wall time is an honest measure of throughput, but not of glitch
  risk. UNVERIFIED (inference).
- A Worker runs "on a lower priority thread than the WebAudio rendering thread". VERIFIED (Chrome audio worklet
  design-pattern article).
- Firefox runs worklet code on "a dedicated real-time system thread". VERIFIED (Mozilla Hacks 2020).

### What the worklet scope has

Measured in Chrome 158 (VERIFIED, measured):

| Feature | Inside AudioWorkletGlobalScope |
| --- | --- |
| `performance` | undefined (no µs timer inside the worklet) |
| `Date.now()` | works (ms resolution only) |
| `new Function` | works |
| `WebAssembly` | available |
| `fetch` | undefined |
| `SharedArrayBuffer` | undefined unless the page is cross-origin isolated |
| `Atomics.wait` | defined, but worklet agents have `[[CanBlock]] = false`. VERIFIED (WHATWG HTML agent formalism). Never block. |

Real costs to design around:

- **GC on the audio thread.** "Garbage collectors in today's web browsers are not real-time safe." Allocate once and
  reuse. VERIFIED (Mozilla Hacks). Every `port.onmessage` allocates the deserialized object on the audio thread:
  "MessagePort communication involves memory allocations". VERIFIED (Mozilla Hacks).
- **Overhead per AudioWorkletNode.** "Simulating many strings in a single AudioWorklet node is more performant."
  VERIFIED (karplus-stress-tester README). So we run one processor that loops over a voice pool, not one node per voice.
- **Scale.** On a 2020 MacBook Air, plain JS ran 1,000 Karplus-Strong strings in Firefox without glitches (100 per
  worklet, SAB), and WASM ran about 2,000. VERIFIED (karplus-stress-tester wiki, 2020-05-28).

## 2. Native nodes against worklet DSP

The experiment rendered 4-10 s offline at 48 kHz in headless Chrome 158 on an M1 Max. Costs are µs per voice (or
per chain) per 128-frame quantum. VERIFIED (measured).

| Chain (64 instances unless noted) | µs per quantum | Bit-identical across two renders |
| --- | --- | --- |
| AudioBufferSourceNode (looping noise) only | 0.19 | yes (all chains identical) |
| + GainNode | 0.40 | yes |
| + BiquadFilterNode | 1.39 | yes |
| + StereoPannerNode (static) | 0.45 | **no** |
| + PannerNode equalpower, static | 0.67 | **no** |
| + PannerNode equalpower, position ramped | **17.1** | no |
| + PannerNode HRTF, static | 4.34 | no |
| + PannerNode HRTF, position ramped | **17.2** | no |
| Source + 2 biquads + equalpower panner + gain, static | 3.35 | no |
| Same, position ramped (64 and 256 voices) | 19.4 / 20.7 | no |
| **Our worklet voice** (xorshift noise, 2 biquads, one-pole, fractional delay read, equal-power pan), 64 / 256 voices in one node | **1.02 / 0.85** | **yes** |

What the table says:

- A native node costs about 0.2-1.2 µs per quantum just to exist and pull, before it does real work. A per-emitter
  native subgraph of 4-5 nodes costs 3-4 times our whole JS voice.
- Automating a PannerNode's a-rate position (which is what tracking a moving car means) makes it roughly 25 times
  more expensive. The panner then recomputes geometry for every sample. UNVERIFIED (the cause is inferred; the cost is
  measured).
- The worklet wins because one loop over a structure-of-arrays pool has no per-node dispatch and no per-sample
  geometry. Geometry is computed once per quantum per voice and interpolated.
- Native nodes stay useful for a handful of global jobs: a master DynamicsCompressor or limiter, and a ConvolverNode
  for a long reverb with a code-generated impulse response. UNVERIFIED (ConvolverNode cost not measured here; measure
  before committing).

## 3. WASM DSP and libraries

| Option | License | Size | What it is | Verdict for us |
| --- | --- | --- | --- | --- |
| Plain JS in one AudioWorklet | ours | 0 | JIT-compiled loops over typed arrays | **Start here.** Measured fast enough (section 2). Hot reload stays about 100 ms. |
| Faust + faustwasm | Faust compiler LGPL-2.1 (VERIFIED, COPYING.txt v2.95.5); `@grame/faustwasm` 0.23.2 LGPL-2.1 (VERIFIED, npm) | npm package 34 MB unpacked (VERIFIED); compiled DSP is small (UNVERIFIED) | Functional DSP language compiled to WASM; emits mono and poly AudioWorklet nodes; supports offline rendering (VERIFIED, README) | **The WASM path if we ever need one.** Programs without math calls in the sample loop "run close to C++", and `fastmath.lib` closes most of the gap for the rest (VERIFIED, faustwasm bench page). Precompile at dev time; the 34 MB compiler never ships. Whether generated code inherits the LGPL: UNVERIFIED (the Faust FAQ URL returned 404). |
| Elementary Audio | MIT (VERIFIED, GitHub/npm) | `@elemaudio/core` 100 KB, `web-renderer` 988 KB unpacked (VERIFIED, npm) | Declarative graph; `render()` reconciles a virtual graph inside an AudioWorkletNode; refs set properties without a full render (VERIFIED, docs) | Not now. Its value is React-style graph diffing, which we do not need, and we would lose control over the voice loop and its determinism. |
| Tone.js 15.1.22 | MIT (VERIFIED) | 5.4 MB unpacked (VERIFIED) | Music framework built on native nodes (UNVERIFIED) | No. Its per-node graph is the expensive pattern from section 2. |
| Csound (`@csound/browser` 7.0.0) | engine LGPL-2.1 (VERIFIED, GitHub); npm wrapper Apache-2.0 (VERIFIED) | 11 MB unpacked (VERIFIED) | Full Csound compiled to WASM | No. Heavy, and a second language for no gain. |
| RNBO (`@rnbo/js` 1.4.6) | runtime MIT (VERIFIED); exported code dual Cycling '74 license / GPLv3, commercial distribution needs a license (SOURCE) | 277 KB (VERIFIED) | Max patches exported to WASM | No. It needs Max (a GUI tool), which breaks "code only". |
| Omnitone 2.0.0 | Apache-2.0 (VERIFIED) | 323 KB (VERIFIED) | FOA/HOA (up to 3rd order, 16 ch) binaural decode on native GainNode and ConvolverNode, SADIE HRIRs (VERIFIED, README) | Possibly later, for ambisonic beds (section 4). |
| Resonance Audio Web SDK | Apache-2.0 | n/a | Room-model spatializer on Omnitone | No. The repo has been archived since 2022 (VERIFIED, GitHub API). |
| ringbuf.js 0.4.0 | MPL-2.0 (VERIFIED) | 252 KB unpacked (VERIFIED) | Wait-free SPSC ring on a SAB; `param.ts` sends (index, value) pairs and `audioqueue.ts` streams PCM, "without using postMessage" (VERIFIED, README) | Read it as a reference. Our snapshot is about 20 lines (section 6), so no dependency. |

Two ways to load WASM into a worklet: (A) instantiate inside the worklet, which forces synchronous compilation, or
(B) compile on the main thread and transfer the module through the node constructor. WASM works only on its own heap,
so I/O is copied. VERIFIED (Chrome design-pattern article).

## 4. Spatialization

### What PannerNode gives

- `panningModel` is `"equalpower"` (the default) or `"HRTF"`. VERIFIED (spec).
- Distance models, where d is distance, d_ref is `refDistance`, d_max is `maxDistance` and f is `rolloffFactor`.
  VERIFIED (spec §1.27):
  - linear: `1 - f·(clamp(d, d'ref, d'max) - d'ref)/(d'max - d'ref)`
  - inverse (default): `d_ref / (d_ref + f·(max(d, d_ref) - d_ref))`
  - exponential: `(max(d, d_ref)/d_ref)^(-f)`
- **No Doppler.** The current spec has no `setVelocity`, `dopplerFactor` or `speedOfSound`. VERIFIED (spec grep).
  The W3C Audio WG removed it. Chrome deprecated it after `setVelocity` had become a no-op, Firefox removed it in 2018
  (bug 1148354), and WebKit in 2020 (bug 213360). SOURCE (search results on the blink-dev intent, Chromium reviews
  and bug trackers).
- **Chrome's HRTF.** It uses the IRCAM database. Each panner has four FFT convolvers (L/R times two, for
  crossfading) with an FFT size of 512 at 44.1-48 kHz, plus ITD delay lines. A change in azimuth or elevation starts
  a crossfade of about 45 ms, during which all four convolvers run. Otherwise two run. VERIFIED (Chromium
  `hrtf_panner.cc`). That matches the measured 4.3 µs static and 17 µs moving.

### What we do in the worklet, per voice, once per quantum

All UNVERIFIED (our design; the formulas are standard):

1. **Geometry.** Take the listener-relative position at the quantum's start and end, and interpolate gains linearly
   across the 128 frames.
2. **Distance gain.** Use the inverse law above with a per-class `refDistance`, then a soft cull below about -70 dB.
3. **Air absorption.** Use a one-pole lowpass whose cutoff falls with distance. ISO 9613-1 gives the attenuation
   coefficient as a closed-form function of frequency (50 Hz-10 kHz), temperature, humidity and pressure. SOURCE
   (iso.org abstract). So the absorption curve itself is code: compute dB per meter at a few frequencies from the
   formula and fit the one-pole cutoff per distance. No table needs to ship. (The coefficients and their values:
   UNVERIFIED here; the propagation lane should own them.)
4. **Doppler without delay lines.** Our emitters are pure functions of time, so evaluate each emitter at retarded
   time, `t_e = t - r(t_e)/c`, with one or two fixed-point iterations per quantum. Apply the Doppler factor
   `c/(c + v_r)` to the generator's own parameters (oscillator phase increment, filter center frequencies).
   Arrival delay (a train horn heard late across a section) falls out of the same retarded-time evaluation. A
   per-voice delay line for a 2 km source would be 280k samples per voice, so we keep delay lines only for a few
   hero sources where a true time-warp of a complex signal matters. Our benchmark voice already includes a
   4,096-sample fractional delay read at about 0.1 µs, which is affordable for those few.
5. **Pan.** Use equal-power stereo from azimuth. Optionally add a cheap structural head model: an interaural time
   delay of a few samples plus a one-pole/one-zero head-shadow filter (Brown and Duda's 1998 spherical-head model).
   That gives headphone cues entirely from code, with no HRIR data. UNVERIFIED (from memory; check the paper before
   building).

### Beds and ambisonics

- Distant clusters (traffic hum along a grid road, insect chorus over a field, wind over a quarter section) are
  better as a few **beds** than as many voices. Each bed has a direction and a spread. Encode beds into first-order
  ambisonics (4 channels) in world frame, rotate once per quantum by listener yaw and pitch, and decode once.
  Encoding is four gains per bed, rotation is a 3x3 matrix on three channels, and decoding is fixed. UNVERIFIED
  (standard ambisonics practice).
- **Decode choices.** (a) Virtual cardioid microphones at ±90° for stereo. This is pure code and costs almost nothing.
  (b) Omnitone's FOA binaural decode on native ConvolverNodes. It "powers" Resonance Audio and uses SADIE binaural
  filters, which ship as small WAVs (2-8 KB) base64-encoded in the build. VERIFIED (Omnitone README and source
  listing). **Matt should rule on whether a measured HRIR counts as a "sample file".** It is a filter, not a sound,
  but it is recorded data.
- HOA (2nd and 3rd order, 9 and 16 channels) sharpens localization at linear cost in channels. VERIFIED (Omnitone
  README: orders supported). FOA is enough for diffuse beds. UNVERIFIED (judgment).

## 5. Hundreds of emitters, cheaply

Our design, UNVERIFIED unless a number cites section 2:

- **Voice pool.** Keep a fixed pool of N voices (start with 256) as structure-of-arrays typed arrays, allocated once
  in the processor constructor. Each voice carries its class id (which generator function), an emitter id, its
  seed-derived state, and the last and next geometry.
- **Priority per quantum, or every few quanta.** Score each candidate emitter as `loudness × distanceGain ×
  classSalience`. The top N get voices. Fade a voice in or out over 20-50 ms when it gains or loses a slot.
  Hysteresis (keep a slot unless a candidate beats it by 3 dB) stops voices thrashing.
- **LOD by distance, per class.** Examples: insects are individual voices within about 3-5 m and a chorus bed beyond.
  Cars are individual within about 400 m and a "road hum" bed per grid road beyond. Turbines are individual within
  about 600 m, with the farm as one bed beyond. Birds are individual within about 100 m. These radii are guesses for
  the per-source lanes to tune by ear and by the voice count they produce.
- **Bed clustering.** Bin culled emitters by class and azimuth sector (8 sectors of 45°). Each bin's summed energy
  drives one bed generator, encoded to FOA at the bin's energy-weighted direction. Bed cost is then bounded by
  `classes × sectors`, not by emitter count.
- **Shared generators.** Seeded noise is indexed by `(seed, emitterId, sampleIndex)`, so it needs no stored state
  and is identical when a voice is recycled. That matters for determinism and hot reload.
- **Cost model.** About 1 µs per point voice (measured) and about 2-5 µs per bed (guess: a few filters each). 256
  voices plus 4 classes × 8 sectors of beds come to roughly 260 + 100 µs, about 14% of a quantum.

## 6. Parameter streaming from the render loop to the audio thread

### Options

| Path | Cost on the audio thread | Needs isolation | Notes |
| --- | --- | --- | --- |
| `AudioParam.setValueAtTime` and similar from main | Native automation events; a-rate positions made panners 25x costlier (measured) | no | Only good for a handful of params |
| `port.postMessage(obj)` | Deserialization allocates on the audio thread; GC risk (VERIFIED, Mozilla Hacks); messages are handled between `process` calls (VERIFIED, Dannenberg blog) | no | Fine for rare events (spawn, config, hot swap) |
| `port.postMessage(float32, [buffer])` transfer | Still one object per message | no | The fallback when not isolated |
| **SAB snapshot (seqlock) or SPSC ring** | Zero allocation; reads are plain typed-array loads | **yes** (VERIFIED, MDN SharedArrayBuffer; web.dev COOP/COEP) | ringbuf.js shows the pattern (VERIFIED) |

### Recommendation: a double-buffered snapshot plus a sequence number

UNVERIFIED (design):

- The main thread (or later a Worker) writes `{audioTime, listener pose (position, yaw, pitch), K emitter records
  (id, class, x, y, z, vx, vy, vz, loudness, param0..3)}` into the back half of a SAB. It then bumps an `Int32`
  sequence counter with `Atomics.store`.
- The worklet reads the counter with `Atomics.load` at the top of `process()`. If the counter changed, it switches
  halves and keeps the previous snapshot for interpolation. It never waits; worklets cannot block anyway.
- Size: 512 records × 16 floats × 4 B is 32 KB, written once per frame. The main-thread cost is a typed-array fill
  of about 8k floats, far under 0.1 ms. UNVERIFIED (not measured, but trivially small).
- **Sample fields at audio time, not at frame time.** Each record carries the emitter's *motion* (position plus
  velocity, or a curve id and its parameters), not just a position. So the worklet can extrapolate to any audio
  frame, and also to the retarded time needed for Doppler. Most of our records are pure functions of `(seed, t)`.
  Once the CPU twins live in modules that do not import `three/webgpu` (today `cars.js`, `trains.js`, `birds.js`
  and `insects.js` import three at the top), a Worker or the worklet itself can call `trafficAt(p, t, ...)` directly.
  Snapshots then shrink to the listener pose alone. VERIFIED (imports checked in `src/`), UNVERIFIED (the plan).

### Cross-origin isolation in our setup

- **Headers.** `Cross-Origin-Opener-Policy: same-origin` together with `Cross-Origin-Embedder-Policy: require-corp`,
  or with `credentialless` (Chrome 96+), which loads no-CORS subresources without credentials instead of requiring
  CORP. Check with `self.crossOriginIsolated`. VERIFIED (web.dev "Making your website cross-origin isolated").
  Without them, the SAB constructor is hidden and `postMessage` throws for SABs. VERIFIED (MDN). Chrome needs this
  on desktop from Chrome 92. VERIFIED (web.dev).
- **Vite.** `server.headers` sets arbitrary response headers on the dev server. VERIFIED (Vite server options).
  Our page loads only same-origin resources (`/@vite/client`, `/src/*`, `node_modules`). VERIFIED (curl of
  fields.mattkelly.io: two same-origin module scripts; grep of `src/` and `index.html`). The HMR WebSocket is
  same-origin and COEP does not govern WebSocket connections. UNVERIFIED (general knowledge; check after enabling).
- **Cloudflare tunnel.** The tunnel passes Vite's own response headers (`cache-control: no-cache`, `vary: Origin`)
  and adds HSTS, `nosniff`, NEL and `report-to`. No injected scripts appeared in the HTML. VERIFIED (curl,
  2026-12-02). So COOP/COEP should pass through unchanged. UNVERIFIED until set. If someone later turns on
  Cloudflare features that inject third-party scripts (Web Analytics auto-injection, Rocket Loader),
  `require-corp` would block them, and `credentialless` would let no-CORS scripts through. UNVERIFIED.
- **Tailscale serve, and embedded viewers.** Isolation applies per document chain. If any viewer (for example the
  desktop app's preview pane) embeds the page in an iframe, the iframe needs `allow="cross-origin-isolated"` and the
  parent must itself be isolated. VERIFIED (web.dev). Whether our viewers use iframes is UNVERIFIED. So the code
  must fall back: if `!crossOriginIsolated`, post the same `Float32Array` with a transfer each frame. That is about
  5 lines and costs one small allocation per frame on the audio thread.

## 7. Autoplay policy

- Chrome: an AudioContext created before a user gesture starts `"suspended"`. Call `resume()` after the gesture.
  Use `"click"` events, since "events that trigger user activation are still to be defined consistently across
  browsers". VERIFIED (Chrome autoplay blog).
- Spec: a UA may allow the first transition to `"running"` only once the global object has **sticky activation**.
  VERIFIED (spec §1.2). So after one click, contexts we create later (for example on hot reload) may start. That
  last point is UNVERIFIED for Chrome specifically; test it.
- `navigator.getAutoplayPolicy("audiocontext")` exists in Firefox. VERIFIED (MDN autoplay guide). It is **absent in
  Chrome 158**. VERIFIED (measured: undefined). Live context state is the only signal.
- Measured: a live AudioContext in headless Chrome without a gesture reported `state: "suspended"`. **An
  OfflineAudioContext rendered fine with no gesture and no autoplay flag.** VERIFIED (measured). So audio shots work
  from the agent harness. For live listening in an agent-driven browser, launch Chrome with
  `--autoplay-policy=no-user-gesture-required`. UNVERIFIED (a known Chrome switch, not tested for live output here).
- UX: on the first `pointerdown` or `keydown`, create (or resume) the context and fade the master gain in over
  0.5 s. Show a small "click for sound" HUD hint until then. UNVERIFIED (design).

## 8. Determinism and offline "audio shots"

- `OfflineAudioContext` renders "as quickly as possible" into an AudioBuffer. It inherits `audioWorklet` from
  BaseAudioContext, so the same worklet runs offline. VERIFIED (spec §1.3; measured). The newer spec adds
  `startRendering(chunkSize)` and a nullable `length` for chunked offline rendering. VERIFIED (spec). Chrome support
  for that is UNVERIFIED.
- `suspend(t)` on an OfflineAudioContext lets a driver write the snapshot for time t before rendering continues.
  The offline path can therefore reuse the snapshot code with t-driven, not rAF-driven, updates. VERIFIED (spec
  interface), UNVERIFIED (design).
- **Measured determinism.** Rendering our worklet graph twice (64 and 256 voices, 10 s) produced identical FNV
  hashes. Native graphs that sum distinct signals into one input (panned voices into the destination) did **not**.
  VERIFIED (measured). The likely cause is that Chromium keeps a node's connected outputs in
  `HashSet<AudioNodeOutput*>`, iterated during summing, so the floating-point summation order follows pointer hashes.
  VERIFIED (that the type is `HashSet`, from `audio_node_wiring.cc`), UNVERIFIED (that this is the whole cause).
- **Rule.** Every mix of distinct signals happens inside our worklet, in emitter-id order. Native nodes after the
  worklet are single-input chains only (limiter, convolver). Then audio shots are bit-exact within one Chrome build.
  Across Chrome versions or CPUs, `Math.sin` and friends may differ in the last bits. UNVERIFIED. So diffs should
  compare metrics with tolerances as well as hashes.
- **What an audio shot is.** UNVERIFIED (design): `fields.listen({cam, golden, t, secs})` renders, say, 4 s
  offline. It returns `{hash, rmsDb per band (octave bands), spectral centroid, peak, voice count, bed count,
  renderMsPerQuantum}` and posts a WAV plus a spectrogram PNG to the existing `/__fields/shot` endpoint, next to the
  image shot. `diff` on two spectrogram PNGs reuses the pixel-diff tool unchanged. This is the audio twin of the
  pixel metric, and lane 01's texture statistics can become later metrics.

## 9. Hot reload of worklet modules under Vite

- The worklet is loaded through `audioWorklet.addModule(url)`. Static imports inside it are ES module imports
  fetched by the worklet loader. UNVERIFIED (spec mechanics, not tested with Vite's transform). Vite documents
  worklets only as `?url` imports (`CSS.paintWorklet.addModule(workletURL)`) and `new URL(..., import.meta.url)`.
  VERIFIED (Vite assets guide). The public gate already allows `/src/*`, so the worklet URL is reachable through the
  tunnel. VERIFIED (vite.config.js `PUBLIC_OK`).
- **The trap.** Calling `registerProcessor` with an existing name throws `NotSupportedError`. VERIFIED (spec
  §1.32). In Chrome, adding a second module that re-registers the same name logs "Uncaught" from the worklet, **and
  `addModule()` still resolves**. The old processor class silently stays. VERIFIED (measured).
- **Recipe.** UNVERIFIED (design; measure the swap time when we build it):
  1. The worklet file exports nothing and calls `registerProcessor(\`mixer@${VERSION}\`, Mixer)`, where `VERSION`
     comes from the URL query (`new URL(import.meta.url).searchParams`), or else from a module-level constant the
     page passes in.
  2. A tiny addition to our existing Vite plugin watches `src/audio/**` and sends a custom WebSocket event. Our
     `main.js` HMR already rebuilds the scene; the audio module listens for the event.
  3. The page calls `addModule(url + '?v=' + n)`, creates `new AudioWorkletNode(ctx, 'mixer@' + n, ...)`, points it
     at the same SAB, and crossfades old to new over 30 ms. Then it disconnects the old node and lets `process`
     return `false`.
  4. Because voices are pure functions of `(seed, emitter, audio time)`, the new processor picks up mid-sound with no
     state transfer, except slow filter states, which the crossfade hides.
- **Do not** use `import.meta.hot` in worklet modules. Vite's HMR client needs WebSocket and fetch, and the worklet
  scope has no `fetch` (measured). UNVERIFIED that the client import would fail, but there is no reason to risk it.
- `new Function` works in the worklet (measured). So a later, even faster loop could send a voice's DSP body as a
  string over the port and compile it in place, without re-adding a module. Only take that step if module re-adds
  prove slow.

## 10. Measuring audio CPU

- **Primary metric: offline render wall time.** For a fixed camera, time and duration, take `renderMs / quanta`
  in µs per quantum, and report it as a percentage of the 2,667 µs budget. It is deterministic and works headless,
  and it is the same method as the tables above. It runs on a background-priority thread (section 1), so it
  measures cost, not glitch risk. Method used here: one page with an inline Blob worklet; for each case, two renders
  of 10 s stereo at 48 kHz; FNV-1a over both channels to check determinism. UNVERIFIED (that offline and real-time
  costs per quantum match closely; check once against the DevTools panel).
- **`AudioContext.playbackStats`** (AudioPlaybackStats): `underrunDuration`, `underrunEvents`, `totalDuration`,
  `averageLatency`, `minimumLatency`, `maximumLatency`, `resetLatency()`. It is `SecureContext` and updated at most
  once per second. It updates only while the document is visible, or if the page has microphone permission (a
  covert-channel mitigation). VERIFIED (spec §1.33). Present in Chrome 158. VERIFIED (measured). The Intent to Ship
  named M146 and keeps `playoutStats` as a deprecated alias. VERIFIED (blink-dev). Add `underrunEvents` and
  `averageLatency` to the HUD and to `fields.status()`.
- **`renderCapacity` is gone.** `AudioRenderCapacity` is not in the current editor's draft, and `'renderCapacity' in
  ctx` is false in Chrome 158. VERIFIED (spec grep; measured). The TAG review stalled ("somewhat in pause"). SOURCE.
- **DevTools.** The WebAudio panel and the Audion extension show render capacity (percent of budget) and callback
  interval mean and variance, updated every second. In about://tracing, use the categories `audio`, `webaudio` and
  `v8.execute`; the disabled-by-default ones are `audio-worklet` and `webaudio.audionode`. VERIFIED (web.dev
  profiling article).
- **Inside the worklet** there is no `performance.now()` (measured). Counting quanta per wall-second (from the main
  thread) catches gross overruns. Fine timing comes from the offline metric.

## 11. Recommended architecture and budget

```
main thread (rAF)                      audio thread (one real-time worklet thread)
-----------------                      -------------------------------------------
state.js: seed, t, camera              Mixer processor ("mixer@N")
fields: trafficAt, trains, turbines,     read SAB snapshot (seqlock, no alloc)
  windClock, birds, insects -> records    per quantum:
pack snapshot -> SAB (<=0.1 ms)           - score candidates, assign the 256-voice pool
  (postMessage fallback if not COI)       - per voice: retarded time -> geometry, distance
                                            gain, air-absorption cutoff, Doppler factor;
                                            synth 128 frames; equal-power pan -> stereo bus
OfflineAudioContext (shots):              - culled emitters -> class x sector beds -> FOA bus
  same worklet, suspend(t) drives         - rotate FOA by listener yaw/pitch, decode to stereo
  the snapshot; WAV + metrics -> shot     - sum in emitter-id order (deterministic)
                                        -> native: [ConvolverNode, code-made IR] -> limiter -> out
optional later: Worker renders slow beds ahead into a SAB PCM ring (lower priority, so buffer 100+ ms)
```

### Budget

The audio thread's budget is 2,667 µs per 128-frame quantum at 48 kHz. Targets: **at most 30% on average and at
most 60% in the worst quantum**, measured offline and confirmed live by `playbackStats.underrunEvents == 0` over a
5-minute drive.

| Item | Estimate per quantum | Basis |
| --- | --- | --- |
| 256 point voices | ~260 µs (10%) | measured class (0.85-1.0 µs per voice) |
| Beds: 4-6 classes × 8 sectors | ~100-200 µs | UNVERIFIED (2-5 µs per bed guess) |
| FOA rotate and stereo decode | <10 µs | UNVERIFIED (a few multiply-adds per frame) |
| Reverb: ConvolverNode with a generated IR, plus limiter | ~50-150 µs | UNVERIFIED; measure first |
| Snapshot read and interpolation | <10 µs | UNVERIFIED |
| **Total** | **~450-650 µs (17-24%)** | |
| Main thread | ≤0.1 ms per frame | snapshot pack (UNVERIFIED, tiny) |
| HRTF PannerNodes, if Matt wants native HRTF for hero sources | 17 µs each while moving | measured; cap at 8 (~5%) |

### Phases

Each phase ends with a measured audio shot. UNVERIFIED (plan).

1. **Skeleton.**
   - AudioContext on first gesture, with a master fade.
   - COOP/COEP in `vite.config.js` `server.headers`; check `crossOriginIsolated` on localhost, on the tailnet and
     through the tunnel.
   - The SAB snapshot with its postMessage fallback.
   - The `mixer@N` worklet with versioned hot swap.
   - `fields.listen()` writing WAV, spectrogram and metrics through the shot endpoint, plus `playbackStats` in
     `fields.status()`.
   - First sound: a wind bed driven by `windClock`/`windProfileCpu`.
2. **Point emitters.** Cars (`trafficAt`, `gridTrafficAt`), trains and turbines, with the voice pool, priority,
   hysteresis, distance gain, air absorption and retarded-time Doppler.
3. **Beds and LOD.** Class × sector clustering into FOA; insect and bird choruses from the insect and bird records.
4. **Fields on the audio side.** Split the CPU twins out of the three-importing modules, so a Worker or the worklet
   evaluates emitters at audio time directly. The snapshot shrinks to the listener pose.
5. **Only if measurements demand it:** a structural head model for the nearest K voices (headphones); a Worker that
   pre-renders beds; Faust/WASM for the heaviest generators; HOA beds.

## 12. Open questions for Matt

- Does a measured HRIR (Omnitone's SADIE filters, about 2-8 KB) count as a forbidden "sample file"? If yes, we use
  a procedural head model instead.
- Is it fine to turn on cross-origin isolation (COOP/COEP) on the dev server? It also changes how the page may be
  embedded.
- Headphones or speakers as the reference listening setup? That decides whether binaural cues are in scope.

## Sources

- W3C Web Audio API editor's draft: <https://webaudio.github.io/web-audio-api/>. VERIFIED (downloaded and searched:
  render quantum and `renderSizeHint` §2.5, `AudioContextOptions`, distance models, no Doppler, `registerProcessor`
  rules, OfflineAudioContext, AudioPlaybackStats §1.33, "allowed to start" with sticky activation).
- Chrome, "Audio worklet design pattern": <https://developer.chrome.com/blog/audio-worklet-design-pattern>. VERIFIED.
- Chrome, "Audio Worklet is now available by default": <https://developer.chrome.com/blog/audio-worklet>. VERIFIED.
- web.dev, "Profiling Web Audio apps in Chrome": <https://web.dev/articles/profiling-web-audio-apps-in-chrome>.
  VERIFIED.
- Chromium `third_party/blink/common/features.cc` (`kAudioWorkletThreadRealtimePriority`,
  `kAudioWorkletThreadPool`):
  <https://chromium.googlesource.com/chromium/src/+/refs/heads/main/third_party/blink/common/features.cc>. VERIFIED.
- Chromium `hrtf_panner.cc`:
  <https://chromium.googlesource.com/chromium/src/+/refs/heads/main/third_party/blink/renderer/platform/audio/hrtf_panner.cc>.
  VERIFIED.
- Chromium `audio_node_wiring.cc` (`AudioNodeOutputSet = HashSet<AudioNodeOutput*>`):
  <https://chromium.googlesource.com/chromium/src/+/refs/heads/main/third_party/blink/renderer/modules/webaudio/audio_node_wiring.cc>.
  VERIFIED.
- Chromium platform-architecture-dev, "Changing the thread model of Audio Worklet" (2020):
  <https://groups.google.com/a/chromium.org/g/platform-architecture-dev/c/sxpZizgpDFM>. VERIFIED.
- blink-dev, "Intent to Ship: WebAudio: Configurable render quantum" (2026-07):
  <https://groups.google.com/a/chromium.org/g/blink-dev/c/i4c1unRSmcE>. VERIFIED.
- blink-dev, "Intent to Ship: Playback Statistics API for WebAudio":
  <https://groups.google.com/a/chromium.org/g/blink-dev/c/p-IHBp8Nw2Q>. VERIFIED (partial page).
- MDN, `AudioContext.playbackStats`: <https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/playbackStats>.
  VERIFIED. MDN `renderCapacity` returned 404. VERIFIED.
- W3C TAG review #843, RenderCapacity API: <https://github.com/w3ctag/design-reviews/issues/843>. SOURCE.
- Mozilla Hacks, "High Performance Web Audio with AudioWorklet in Firefox" (2020):
  <https://hacks.mozilla.org/2020/05/high-performance-web-audio-with-audioworklet-in-firefox/>. VERIFIED.
- karplus-stress-tester README and wiki: <https://github.com/jackschaedler/karplus-stress-tester>,
  <https://github.com/jackschaedler/karplus-stress-tester/wiki>. VERIFIED.
- R. Dannenberg, WebAudio and WASM notes (2023):
  <https://www.cs.cmu.edu/~rbd/blog/webaudiowasm/webaudiowasm-blog19oct2023.html>. VERIFIED.
- web.dev, "Making your website cross-origin isolated using COOP and COEP": <https://web.dev/articles/coop-coep>.
  VERIFIED.
- MDN, SharedArrayBuffer (security requirements):
  <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer>. VERIFIED.
- WHATWG HTML, agent cluster formalism (`[[CanBlock]]`):
  <https://html.spec.whatwg.org/multipage/webappapis.html#integration-with-the-javascript-agent-cluster-formalism>.
  VERIFIED.
- Vite server options (`server.headers`, `allowedHosts`): <https://vite.dev/config/server-options>. VERIFIED. Vite
  static assets (`?url` worklets): <https://vite.dev/guide/assets>. VERIFIED.
- Chrome autoplay policy: <https://developer.chrome.com/blog/autoplay>. VERIFIED.
- MDN autoplay guide: <https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay>. VERIFIED.
- faustwasm README: <https://github.com/grame-cncm/faustwasm>. VERIFIED (via GitHub API). Benchmark page:
  <https://grame-cncm.github.io/faustwasm/bench/>. VERIFIED (text only; charts not read). Faust `COPYING.txt`
  (LGPL-2.1, v2.95.5): <https://github.com/grame-cncm/faust>. VERIFIED.
- Elementary web renderer docs: <https://www.elementary.audio/docs/packages/web-renderer>. VERIFIED.
- Cycling '74 RNBO export licensing:
  <https://support.cycling74.com/hc/en-us/articles/10730031661587-Cycling-74-License-for-Max-Generated-Code-for-Export>.
  SOURCE.
- Omnitone README and source listing: <https://github.com/GoogleChrome/omnitone>. VERIFIED (via GitHub API).
- Resonance Audio Web SDK (archived): <https://github.com/resonance-audio/resonance-audio-web-sdk>. VERIFIED (via
  GitHub API: `archived: true`, last push 2022-03-08).
- ringbuf.js README: <https://github.com/padenot/ringbuf.js>. VERIFIED (via GitHub API).
- npm registry metadata (versions, licenses, unpacked sizes) for `@grame/faustwasm`, `@elemaudio/core`,
  `@elemaudio/web-renderer`, `tone`, `@csound/browser`, `omnitone`, `ringbuf.js`, `@rnbo/js`. VERIFIED (`npm view`,
  2026-12-02).
- Doppler removal: blink-dev "Intent to Deprecate: WebAudio doppler effect"
  <https://groups.google.com/a/chromium.org/g/blink-dev/c/-1SI1GoHYO8>; Mozilla bug 1148354; WebKit bug 213360
  <https://bugs.webkit.org/show_bug.cgi?id=213360>. SOURCE.
- HRTF cost anecdotes (Mozilla bug threads; "HRTF ~10x equalpower" claim from a game-audio site). SOURCE. Superseded
  by our measurement.
- ISO 9613-1:1993 scope (absorption as a function of frequency, temperature, humidity and pressure):
  <https://www.iso.org/standard/17426.html>. SOURCE.
- C. P. Brown and R. O. Duda, "A structural model for binaural sound synthesis", IEEE Trans. Speech and Audio
  Processing, 1998. UNVERIFIED (cited from memory).
- Our measurements: headless Chrome 158 on an Apple M1 Max, 2026-12-02. Probes: render quantum hint, playbackStats
  and renderCapacity presence, worklet-scope globals, duplicate `registerProcessor`, offline rendering without a
  gesture. Benchmarks: native chains and worklet voices, determinism hashes. The pages were scratch files and were
  not kept. Section 10 has the method needed to rebuild them.
