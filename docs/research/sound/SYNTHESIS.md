# Sound: synthesis (2026-12-02)

Four lanes: `01-foundations.md` (L1, synthesis techniques and the literature), `02-shipped-games.md` (L2, what
shipped games generated and how open worlds feel alive), `03-web-audio-engine.md` (L3, the browser runtime, with
measurements in headless Chrome 158), `04-prairie-soundscape.md` (L4, what each source really sounds like, and
outdoor acoustics). References like "L4 §7" point to a lane section.

Tags carried over from the lanes: **VERIFIED** (page read or experiment run), **SOURCE** (snippet or abstract only),
**UNVERIFIED** (general knowledge, inference or our arithmetic), **MEASURED** (L4's own spectrogram analysis of a
CC recording; analysis only, nothing stored). L3's measurements are VERIFIED (measured) on an M1 Max, not on Lovelace.

## Lead review (wins over the drafts)

- **Architecture: adopted as drafted.** One plain-JS AudioWorklet mixer (`mixer@N`) over a 256-voice pool plus
  class x sector beds; sound is one more reader of the fields (the wind clock and gust bands, and the CPU records
  each system already builds); samples are pascals at the listener, so L4's dB numbers are bars; Doppler and arrival
  delay come from evaluating emitters at retarded time. Three files to start: `src/audio/engine.js` (context on
  `window`, gesture start, mute, hot swap, snapshot SAB), `src/audio/scene.js` (records to snapshot, once per frame),
  `src/audio/worklet/mixer.js`. More only when a file earns it.
- **Both contexts run at 48 kHz** (`new AudioContext({ sampleRate: 48000 })`, the offline one too), whatever the
  output device runs at, so audio shots hash the same on Lovelace and anywhere else.
- **The risk is character, not plausibility** (Weir, L2 §2.1). So Matt's ear is a bar at every milestone, and
  offline analysis of recordings tunes models (Matt, 2026-12-02: recordings for offline tuning only, none ship).
- **M0 is the harness and nothing else.** `fields.listen` (offline render, numbers, WAV + spectrogram under
  `.scratch/shots/`, streamed up through the same path as pixel shots), the MCP `listen` tool, gesture start and `M`
  mute, the versioned hot swap and a probe voice. Spikes S-A1 (isolation on all three doors and the desktop pane),
  S-A3 (worklet loading under Vite) and S-A9 (determinism) run inside M0. S-A2 (cost on Lovelace's CPU) runs before
  any A1 number is trusted: L3 measured an M1 Max. Then M1, the wind bed, which is the sound of the place.
- **AUTO calls** (logged in `docs/DECISIONS.md`; Matt can reverse any):
  - Measured HRIRs stay out: a head's recorded impulse response is recorded data under Matt's rule. Stereo pan
    plus a structural head model from code; revisit only if localization fails a listening check.
  - Cross-origin isolation (COOP `same-origin`, COEP `require-corp`, or `credentialless` if S-A1 needs it) on the
    dev server: the page loads nothing cross-origin, and the postMessage fallback covers an unisolated embed.
  - New params `airTemp` 25 C and `humidity` 45% (L4's July-afternoon row), read by absorption, the speed of sound
    and the cricket rate, and shown in the stats strip. Tying them to the time of day is later work.
  - Physical levels inside the mixer, an HDR window (~60 dB, top follows the loudest sound, slow release) and a
    limiter at the master; Matt tunes the window by ear.
  - The first gesture starts sound at a modest volume with a 0.5 s fade; `M` mutes; both remembered per browser.
    The public site behaves the same, so a visitor hears the world after their first click.
  - No music. Thunder waits until storms are on by default and come within ~16 km.
  - Audio golden views: G1 plus a highway ditch, a slough edge and a spot under a turbine; a rail crossing joins
    with M7. Matt can move any.
  - Turbines keep 104 dB(A) sound power as a param.
- **Answered by Matt (2026-12-02):** either headphones or speakers; we tune on headphones and confirm on speakers
  (question 3). There is no usable road-trip audio (question 4), so wind in canola is tuned by ear against the
  vegetation-noise numbers, and its absolute level stays UNVERIFIED.
- **M0 done (2026-12-02):** audio shots, MCP `listen`, gesture start, `M` mute, versioned hot swap, COOP/COEP; A5
  passes. Measured in headless Chrome on hopper; S-A2 (cost on Lovelace) still open. Next: M1, the wind bed.
- **M1 built (2026-12-02):** CPU gust twin (S-A5 passes), air floor, 8-voice rustle ring by cover; A8, A1 and A3
  pass in headless Chrome on hopper (numbers in `docs/HARNESS.md`). Matt's first listen: "tissue paper in a violent
  wind", the same everywhere. v2 drops the grain AM (our UNVERIFIED addition to Farnell, the crinkle), darkens the
  bands to the measured 1-2 kHz vegetation peak, adds a near ring by area integral and an air voice at the ears. Offline shots take a
  precomputed snapshot timeline instead of `suspend()` stepping: same determinism, no round trips.
- **M2 built (2026-12-02):** point emitters at retarded time, spreading, ground term, ISO absorption (formula now
  VERIFIED against ISO 9613-2 Table 2), weather gain, 256-voice pool. A7 passes to 0.01 dB, the sample and 0.006%;
  A1 281 us per quantum at 256 voices. Numbers in `docs/HARNESS.md`. Nothing new to hear until a system emits
  (M3 wires, M4 traffic).
- **M3 built (2026-12-02):** Aeolian fence and power-line voices (A12 wire peak within 0.35%) and aspen patter per
  bluff, as world emitters in the M2 pool. Deferred, with reasons in `docs/HARNESS.md`: string-mode lock-in, wake
  noise, transformer hum (nothing drawn to hum). Aspen band darkened to 1.5-6 kHz after Matt's M1 note.
- **M4 built (2026-12-02):** every vehicle within 3 km (highway and grid roads, `vehicleSources` in `cars.js`) is a
  point voice whose spectrum the mixer builds from CNOSSOS-EU Table F-1 at its class and speed: four noise bands
  (63-250, 500, 1-2k, 4-8k) with exact power, each absorbed at its own frequency (the far roar keeps its lows), plus a
  diesel firing tone (rpm / 20, three harmonics) carved from a heavy vehicle's low band; gravel +4 dB above 1 kHz.
  A truck pass-by ~20 m from the lane peaks at 80 dB(A) (research: ~78-80); a receding car falls 57 to 45 dB in 25 s.
  No separate roar bed: distant vehicles are voices too (27 in range at the ditch view, 126-270 us per quantum).
  Deferred: tire directivity (front bias), engine brakes, rumble strips, the listener's own car when riding.
- **M5 part 1 built (2026-12-02):** the drawn birds call (research sound/06): Swainson's hawk screams, barn swallow
  chips and twitters, blackbird flock checks, Franklin's gull long calls and "ha" notes, mallard quack series from
  flying groups. One kind-7 voice per bird or flock; calls scheduled per hashed slot and thinned by activity; tone
  notes in closed-form phase, noise notes through a band. Hawk scream measured against card B4. Part 2 (same day):
  unseen singers by habitat (meadowlarks over grass and fences, red-winged and yellow-headed blackbirds at sloughs,
  killdeer), with per-singer repertoires and bouts. Left for M5: sparrows, sora, horned lark, a per-note offline check.
- **M8 built (2026-12-02):** every turbine within 3 km is a hub-height voice, 104 dB(A) in a 600 Hz band, amplitude
  modulated at blade pass with its phase from the drawn rotor (`rotorCpu`, shared with the renderer); depth 2.6 dB
  by day, 5 dB after sunset. 45 dB(A) at 300 m (Health Canada: up to 46 at homes); swish period 1.83 s at 11 rpm.
  No farm bed: the 3 km voices cover it (12 dB(A) at 3 km). Deferred: per-rotor detuning, random thump.
- **M7 built (2026-12-02):** trains from research sound/05 R1-R4: the K5LA/K3H horn at the nose sounds long-long-
  short-long over the 402 m before each E-W grid crossing; GE or EMD engine stacks per locomotive; the cars as a
  9-segment moving line with the bogie rhythm. Horn 108 dB(A) at 30.5 m with Doppler-exact chime lines; cars 82 dB(A)
  at 25 m. Vehicle and rail noise moved to shared octave-band tables, which fixed M4's +12 dB leak at 8 kHz.
  Deferred: wheel flats, notch changes. Crossing bells built with the drawn crossings (2026-12-02): bird-scheduler
  species 22, a scripted strike train (521/732/934 Hz, 0.8/0.6/0.45 s rings, a 10 ms burst, 2.6 per s, UNVERIFIED)
  across the lights' window; `bellLevel` 90 dB(A) at 3 m. Measured at 22.6 m: about 70 dB(A), period 0.39 s.
- **M6 built (2026-12-02):** insects from research sound/06 B15-B18: a bee hum over canola (four voices carrying the
  area integral, `beeLevel` to tune), crickets on Dolbear's rate at dusk and night in grass, grasshopper
  stridulation by day, a mosquito orbiting the listener at dusk near sloughs. No class x sector beds: point voices
  near the listener cover what is audible. Deferred: crepitation, a mosquito cloud bed.
- **M9 part 1 built (2026-12-02):** cattle herds call (cow HFC with the measured F0 contour and formants, a calf
  reply), coots give grunt trains, hens on the water quack in series, broods peep. Left for M9: machinery (sprayer,
  baler cycle, aerial applicator) from research sound/05 M1-M3.
- **M9 part 2 built (2026-12-02):** machinery from research sound/05 M1-M3: sprayer, windrower and baler tractor as
  farm diesels, the baler's bale cycle scripted against each drop (beeps, net-wrap hiss, gate whine, thump, clunk),
  the ag plane's propeller with exact Doppler. M9 done.
- **M9 tones built (2026-12-02):** the sprayer's hydraulic and pump whine (a line at 18x firing, ~1.7 kHz,
  22 dB(A) under the engine) and the baler tractor's PTO (the chain and gear line at 2.7x firing, ~270 Hz, 18 dB(A)
  under, and a 60 Hz rumble band 12 dB(A) under), all inside the diesel voice's A-power; then the windrower's disc
  header (05 M4: a beating 80 Hz knife-pass hum and its harmonics, a 700 Hz whir and crop rush 8 dB lower with the
  header lifted at a headland). Left: Matt's ear.
- **M10 built (2026-12-02):** the HDR window (live; -12 dBFS fast-RMS top, 6 dB/s release, soft knee), night
  stability through dusk and growing with distance, field work stopping at dark, and the spherical head model on the
  headphone toggle. A13 passes (calm-night floor 24.5 dB(A), the highway audible at 1-2 km). Open: A2 on a live
  drive, A14 (Matt's ear). Night voices built from research sound/07 (2026-12-02): the nighthawk's peent (a 225 per s
  buzz under a moving formant) and wing boom (a 115 Hz-modulated ~420 Hz tone) and a coyote group's yip-howl bout, as
  bird-scheduler species 23-25, unseen and hashed, with night activity by sun elevation; solo checks in HARNESS.
- **M5 part 3 built (2026-12-02):** horned lark, Savannah, clay-colored and vesper sparrows, sora (06 B8-B12), by habitat;
  grasshopper crepitation (B17).
- **S-A4 answered (2026-12-02):** broadband voices need a 3rd-order resonant shape (α·d grows as f², ~20 dB per
  octave skirts): an RBJ low-pass biquad with Q 1.3 (falling to 0.5 past 1.5 km) then a bilinear one-pole, fitted
  per distance, within 0.4-1 dB per octave for bands under 20-30 dB down (one-pole 7.8, two one-poles 5.0). The fit
  depends on T/RH, so a 36-knot table is rebuilt per weather state (~0.5 s: a Worker, not the loop). Code and
  self-test: `docs/research/sound/s-a4-airfilter.js` (`node` it). Adopted with the first broadband point source;
  tones and octave-band vehicles take exact α·d and never need it.
- **Gaps the draft found in the code, now plan items:** gusts exist only on the GPU (M1 builds the CPU twin from
  `gnoise`, checked by S-A5); records built inside `follow` closures (trains, birds, insects, cattle, waterfowl,
  machinery) move to exported `xxxAt()` functions as each source is added; rail crossings are not drawn (the horn uses
  grid-road crossings, bells wait for drawn signals).

## Draft

### Bottom line

1. **Everything in the scene has a sample-free recipe, and most are cheap noise shaping.** Five families cover the
   whole list: filtered noise for textures, Poisson micro-events for patter, modal banks for struck metal, Aeolian
   compact sources for wires, and source-filter or swept-sine voices for animals (L1 bottom line).
2. **Sound is one more reader of the fields.** The wind bed reads the same wind clock and gust bands as the canola;
   every point source reads the CPU records its visual system already builds each frame. Sound adds placement only
   for what is heard but not drawn (meadowlarks on fence posts, crickets in the ditch), by the same hashed-cell rule.
   This is the Breath of the Wild / Ghost of Yōtei recipe with synth voices in place of samples (L2 §3).
3. **One AudioWorklet mixer in plain JS, no native node per emitter.** 0.85-1.0 µs per voice per quantum against
   3.4 µs (static) and 17-20 µs (moving) for a native panner chain; the quantum budget is 2,667 µs (L3 §2, measured).
4. **Distance is a filter we can compute.** Spreading, ISO 9613-1 air absorption from its formula, the ISO 9613-2
   ground term and a weather gain make a truck at 2 km sound like one (L4 §1). Doppler and arrival delay fall out of
   evaluating each emitter at retarded time, since emitters are pure functions of t (L3 §4).
5. **Audio shots mirror pixel shots.** OfflineAudioContext renders without a gesture and is bit-identical when all
   mixing happens in our worklet (L3 §8, measured). That gives the loop hashes, levels and spectrograms.
6. **The risk is character, not plausibility.** Weir (NMS) argues against synthetic wind and rain because they lack
   emotion (L2 §2.1). Matt's ear is the final bar, and every milestone ends with his listening check.

### Techniques

**Adopted**

| Technique | For | Why (lane evidence) |
| --- | --- | --- |
| Subtractive noise shaping with control signals from our fields | wind floor, crop rustle, tire roar, far roar, turbine swish | Most-used for nature sounds; realism comes from the control signal (L1 §2.1); SoundSeed Air and BotW shipped noise-based wind (L2 §2.3, §2.9) |
| Farnell's wind structure, driven by our wind instead of his LFO | all wind-borne voices | VERIFIED patch (L4 §2); GRAW2 coupled one wind to sight and sound (L2 §2.12), we run the arrow from the visual field |
| PhISEM stochastic events (Poisson events into resonators) | aspen patter, gravel crunch, grasshopper crepitation | Cheap, good for dense textures (L1 §2.4) |
| Modal resonator banks | crossing bells, machinery clanks, baler knotter | Best method for struck objects (L1 §2.3); Crackdown 2 shipped it (L2 §2.7) |
| Aeolian compact sources (Selfridge): f = St U / D, gain rising with U | fence wire, power lines | Closed form, ~5 bandpasses each, rated as plausible as recordings for swung objects (L1 §2.6, L4 §4) |
| Additive partials | train horn chord, transformer hum, engine and turbine tones | Additive was the one method not distinguishable from references across classes (L1 §2.2, SOURCE) |
| CNOSSOS-EU octave-band vehicle emission (rolling + propulsion by speed) | highway and grid-road vehicles | Gives level and spectrum by speed from a VERIFIED table; 8 bandpasses per vehicle (L4 §7) |
| Swept-sine notes for whistles, Farnell syrinx (FM, ring mod, two formants) for buzzes and calls | birds | L4 §11 first-build choice; Zúñiga and Reiss did 36 species with sine plus harmonics (L1 §2.7) |
| Source-filter (Farnell 29: glottal pulse into formant bank) | cattle | VERIFIED patch, cow in the demo (L4 §10) |
| Emitters placed from world data near the listener, gated by time and wind | unseen singers, crickets, bees beyond the drawn ones | Every strong open world does this (L2 §3.2, §3.4) |
| Distance as a variant: near, mid, far models | vehicles, birds, insects, turbines | GTA V, Yōtei, Avatar (L2 §3.5); QMUL LOAD found two detail tiers enough (L1 §5) |
| Loudness-ranked voice culling with hysteresis | the voice pool | Frostbite HDR priority by loudness; NMS distance limiting (L2 §2.15, §2.1) |
| One AudioWorklet mixer over a structure-of-arrays voice pool | everything | Measured 4-20x cheaper than native chains (L3 §2) |
| SharedArrayBuffer snapshot (seqlock), postMessage-transfer fallback | main thread to audio thread | Zero allocation on the audio thread (L3 §6) |
| Retarded-time evaluation for Doppler and arrival delay | moving and far sources | Spec has no Doppler; our emitters are pure functions of t (L3 §4) |
| Equal-power pan plus an optional structural head model (ITD + head shadow) | point voices | Pure code, no HRIR data (L3 §4; Brown and Duda UNVERIFIED) |
| First-order ambisonic beds, virtual-cardioid stereo decode | far clusters by class and direction | Bed cost bounded by classes x sectors (L3 §4, §5) |
| ISO 9613-1 absorption formula in code, ISO 9613-2 ground term, refraction gain from wind and sky | every voice | L4 §1 |
| Counter-based PRNG keyed by (seed, emitter id, sample index); fixed summation order | every generator | Deterministic and survives voice recycling and hot swap (L1 §5, L3 §5, §8) |
| Offline audio shots (OfflineAudioContext, suspend(t) drives the snapshot) | the loop | No gesture needed, bit-identical (L3 §7, §8, measured) |
| Offline parameter fitting against recordings (numbers ship, audio never does) | tuning | Matt's rule; Fournel's top-down method, Microsoft's modal fitting (L2 §2.4, §2.7) |

**Rejected**

| Technique | Why |
| --- | --- |
| Granular or concatenative synthesis from recordings | Needs recordings; excluded by our rule (L1 §2.8). Grains of synthesized sound stay allowed |
| Neural or DDSP inference at runtime | Weights are data, weak controls, GPU determinism (L1 §2.11) |
| Dobashi CFD sound textures | Precomputed audio in effect; Selfridge reaches it analytically (L1 §2.10) |
| FDTD and mass-spring models | Orders of magnitude costlier for nothing we need (L1 §2.5) |
| Statistical texture synthesis (McDermott) at runtime | Iterative, offline only (L1 §2.9) |
| A native node chain or PannerNode per emitter | 17-20 µs per moving voice; native summation order is not deterministic (L3 §2, §8, measured) |
| Native HRTF PannerNode | 17 µs moving, and it is measured IRCAM data (L3 §4) |
| PannerNode Doppler | Removed from the spec and browsers (L3 §4) |
| Tone.js, Elementary, Csound, RNBO, Resonance Audio | Wrong shape, too heavy, needs Max, or archived (L3 §3) |
| MessagePort per frame as the main path | Allocates on the audio thread (L3 §6); kept only as the fallback |
| `import.meta.hot` inside worklet code | Worklet scope has no fetch or WebSocket (L3 §9, measured) |
| Static looping beds as the main ambience | Sucker Punch replaced them with point sources for Yōtei (L2 §2.8) |
| Pitch-shifting the whole wind bed with speed | "Sounds like a vacuum cleaner" (L2 §4, SOURCE); speed moves level and band balance instead |
| Corona noise | SaskPower tops out at 230 kV, corona is not a design issue there (L4 §5) |
| Frog chorus and cicada drone in July | Wood and chorus frogs breed April-May; SK's one cicada peaks in June (L4 §12, §13) |
| Music | BotW and NMS keep it sparse or absent so the world carries it (L2 §3.8); see open question 9 |

**Deferred**

| Technique | Comes back when |
| --- | --- |
| Faust compiled to WASM | Profiling shows a generator class over budget in JS (L3 §3) |
| A Worker pre-rendering slow beds into a SAB ring | The audio thread passes 30% average (L3 §1) |
| Moving the CPU twins into three-free modules so the worklet evaluates emitters itself | Main-thread audio cost passes 0.1 ms per frame (L3 §6, phase 4) |
| Higher-order ambisonic beds | FOA beds localize poorly in Matt's listening check (L3 §4) |
| Measured HRIRs (Omnitone SADIE) | Only if Matt rules them allowed (open question 1) |
| Mindlin syrinx physical model | One hero bird, if the swept-sine and Farnell voices fail the listening check (L4 §11) |
| McDermott texture statistics as a metric | We hold reference statistics computed offline from a recording (L1 §2.9) |
| Thunder (Farnell 17, or N-waves from the bolt geometry) | Storms are on by default; today they are off and never nearer than 18 km, past the ~16 km audible range (L4 §14, `storms.js`) |
| Rain (Farnell 15, PhISEM per surface) | The world has rain |
| ConvolverNode reverb with a code-generated IR | A view inside a farmyard or bluff needs it; measure its cost first (L3 §2) |
| Engine brakes, rumble strips, wheel flats | Rare events, after the steady sources pass their bars (L4 §7, §8) |
| Night extras (nighthawk, coyotes) | A short follow-up lane confirms them (L4 §15, UNVERIFIED) |
| Footsteps | The camera gets a walker |

### Engine architecture

```
main thread, once per frame (after world.follow)          audio thread: one worklet, "mixer@N"
---------------------------------------------------       ----------------------------------------------------
systems already build records: cars, trains, birds,       Atomics.load(seq); on change swap halves, keep the
  insects, cattle, waterfowl, machinery, turbines,          previous snapshot for interpolation (never waits)
  bluffs, fences, power lines, yards                      per quantum (128 frames at 48 kHz):
src/audio/scene.js reads those lists (no new queries)       candidates = point records + placed singers
  + wind: windClock(U, D), windDirCpu, gust bands at        score = level x distance gain x class salience
    the ring points (CPU twin)                              top 256 get voices (3 dB hysteresis, 20-50 ms fades)
  + listener pose, sunElevation, sunAzimuth, air T/RH       per voice: retarded time -> geometry -> distance gain,
  + placed singers (hashed cells near the listener)           ground term, air filter, weather gain, Doppler
packs <=512 records x 16 floats into the back half          synthesize 128 frames; equal-power pan (+ head model)
  of a SAB, Atomics.store(seq)  (postMessage fallback)      culled emitters -> class x 8 sectors -> FOA beds
                                                            rotate FOA by listener yaw, decode to stereo
OfflineAudioContext (shots): same worklet; suspend(t)        sum in emitter-id order (deterministic)
  steps write the snapshot for world time t               -> master: HDR window gain -> limiter -> out
```

**Units.** A sample inside the mixer is sound pressure in pascals at the listener (1 Pa = 94 dB SPL). Sources carry
sound power or a level at a reference distance from L4, so every metric is a physical dB(A) and the L4 numbers become
bars directly. Only the master stage maps pascals to output (open question 5).

**Emitter flow.** Each system's `follow` already computes its records near the camera; it exposes the list (as
`bluffs.list` does today) and `src/audio/scene.js` maps it to snapshot records `{id, class, x, y, z, vx, vy, vz,
level, p0..p6}`. Rules:
- A record carries *motion* (position plus velocity, or a curve id), so the worklet can evaluate any audio time.
  Cars and trains run at constant speed per stream, so this is exact for them.
- Event schedules are pure functions of time, not flags. A horn record carries the train's whistle-post schedule
  (seeded), and the worklet asks "was the horn sounding at emission time t_e?". A horn 3 km away is heard 8.7 s
  after it starts, so a "playing now" flag would be wrong.
- Records the visual systems build inside `follow` closures (trains, birds, insects, cattle, waterfowl, machinery)
  move into exported pure functions `xxxAt(p, t, cam, R)` as each source is added, the pattern `trafficAt` and
  `stormsAt` already follow. Both the mesh and the sound call them. A system with its param at 0 is silent.
- Sound adds unseen emitters only by the fields rule: hashed per cell from `fieldAtCpu`, fence and yard records,
  `sunElevation` and the wind. Nothing knows its neighbors.
- Time: generators run on the audio sample clock; emitter motion runs on world time t, carried in the snapshot
  with its audio time. In shots, world time is exactly t0 + n / 48000.
- Time of day comes from `sunElevation` plus `sunAzimuth` (azimuth under 180 is morning), so a dawn chorus and an
  evening cricket start are told apart.

**Wind.** The bed and the rustle ring read the one wind (`src/wind.js`): `windClock` gives U(t) and the traveled
distance D(t), `windProfileCpu` the speed at each source height (fence wire at 1 m, conductors at ~10 m, hubs at
100 m), `windDirCpu` the direction. The gust bands exist only on the GPU today (`windAt`). M1 adds a CPU twin from
`noise.js` `gnoise` (the same integer hash) and samples it at the ring points each frame. Because the bands advect
with D(t), a gust crosses the ring at the speed it crosses the canopy, so Farnell's fixed per-voice delays are not
needed: the field already travels.

**Spatialization.** Per voice, once per quantum, gains interpolated across the 128 frames (L3 §4):
equal-power stereo from azimuth; optional head model for headphones (an ITD of a few samples plus a
one-pole/one-zero head shadow, Brown and Duda, UNVERIFIED from memory). Far clusters go to FOA beds encoded at
their energy-weighted direction and decoded with two virtual cardioids at ±90°.

**Distance model,** per voice:

| Stage | Formula | Source |
| --- | --- | --- |
| Spreading | point 1/r (6 dB per doubling) from a per-class reference distance; the far highway roar bed 4.5 dB per doubling including ground, so no separate ground term on it | L4 §1, VERIFIED (FHWA) |
| Air absorption | ISO 9613-1 α(f, T, RH) from the formula in L4 §1, ported to JS. Octave-band sources (vehicles) subtract α·d per band exactly; other voices get a fitted lowpass (spike S-A4) | L4 §1, formula UNVERIFIED but reproduces the ISO 9613-2 row within 0.2 dB |
| Ground | Agr = 4.8 - (2 h_m / d)(17 + 300 / d), floored at 0 dB, for sources near the ground; plus a 300-500 Hz notch that deepens with distance | L4 §1, formula VERIFIED (CadnaA); notch UNVERIFIED |
| Weather | gain g(wind component along the path, stability), ramped in beyond ~200 m: up to +3-4 dB downwind and -5 to -10 dB upwind at 250 m; +5-15 dB at night (strongest at 400-630 Hz). Stability from `sunElevation`: day unstable, dusk to dawn stable | L4 §1, SOURCE / VERIFIED |
| Cull | voices below -70 dB relative to the window drop to beds or silence | L3 §4 |

**Doppler and arrival delay.** The worklet solves t_e = t - r(t_e) / c with one or two fixed-point iterations per
quantum (spike S-A6), evaluates the emitter at t_e, and scales the generator's own frequencies (oscillator
increments, band centers) by c / (c + v_r). No delay lines, except a 4,096-sample fractional delay for at most a few
hero voices where a true time warp of a complex signal matters (L3 §4: ~0.1 µs). c = 331.3 √(1 + T/273.15) m/s from
the air temperature.

**Voice budget and LOD.** 256 point voices in a fixed pool; beds bounded by classes x 8 sectors of 45°.

| Class | Near: full model | Mid: reduced model | Far: bed |
| --- | --- | --- | --- |
| Highway vehicles | the 2-3 nearest per direction: octave bands + engine layer + Doppler | ≤ ~400 m: octave bands only | one roar per road direction, CNOSSOS sum spectrum |
| Grid-road vehicles | ≤ 150 m: + gravel PhISEM crunch | ≤ 1 km: octave bands | none (sparse) |
| Turbines | ≤ 600 m: own AM phase from the drawn rotor | — | the farm, ~10 log N |
| Birds | ≤ 100 m: full song tables | ≤ 400 m: swept sine only | none (sparse by July) |
| Insects | bees ≤ ~10 m, crickets ≤ ~5 m | — | bee hum per blooming field sector; cricket chorus per ditch sector |
| Wind | 8-voice rustle ring at ~20 m | — | air floor, plus a second ring at ~80 m if the check asks for depth |

Radii are L3 §5 guesses (UNVERIFIED) to tune by ear and by the voice count they produce.

**Autoplay, mute and volume.** The context is created suspended; the first `pointerdown` or `keydown` on the page
resumes it and fades the master in over 0.5 s; a small "click for sound" hint shows until then (L3 §7). `M` toggles
mute (free: `main.js` uses WASDQE and Shift, `stats.js` uses `;`). A volume slider sits in the panel. Mute and volume
are viewer preferences in `localStorage` (like the stats overlay), never in `state.js`, because they are not part of
the world. The agent's pane never receives a gesture, so it stays silent while Matt's Chrome plays.

**Hot reload.** The AudioContext lives on `window` across scene rebuilds, like the GPU device. Edits to systems or
`src/audio/scene.js` take effect on the next frame with no audio swap. Edits to worklet files: a small addition to the
Vite plugin watches `src/audio/worklet/**` and sends a custom event; the page calls `addModule(url + '?v=' + n)`,
builds `new AudioWorkletNode(ctx, 'mixer@' + n)` on the same SAB, crossfades over 30 ms and lets the old `process`
return false. Re-registering one name throws inside the worklet while `addModule` still resolves, so the version
must change every time (L3 §9, measured). Voices are pure functions of (seed, emitter, time), so the new processor
picks up mid-sound with no state transfer.

**Determinism.** All mixing of distinct signals happens in the worklet in emitter-id order; native nodes after it
are single-input chains only. Offline shots are bit-exact within one Chrome build; live playback is not (snapshot
timing jitters), and does not need to be. Across Chrome builds, `Math.sin` may differ in the last bits, so diffs also
compare metrics with tolerances (L3 §8).

**Cross-origin isolation.** The SAB needs COOP `same-origin` plus COEP `require-corp` (or `credentialless`) in
`vite.config.js` `server.headers`. The page loads only same-origin resources and the tunnel passes Vite's headers
through (L3 §6, VERIFIED by curl). Where the page is not isolated (an embedding iframe), the fallback posts one
transferred `Float32Array` per frame.

### Sources

Levels are L4's; most are UNVERIFIED arithmetic on VERIFIED or SOURCE inputs (see Numbers used). Priority: **hero**
(always gets a voice when audible), **high**, **mid**, **low** (first to fall to a bed or out).

| Source | Synthesis model | Driven by | Distance behavior | Priority |
| --- | --- | --- | --- | --- |
| Air floor | brown/pink noise, very low, level and tilt by wind | `windClock` U | FOA omni bed; night floor ~20-25 dB(A) in calm | high (bed) |
| Crop rustle ring (canola, cereal, grass, forage) | noise HP 200 Hz / LP 4 kHz, per-crop band (canola lowest and softest, cereal brighter, grass highest), 5-20 Hz grain AM, ~1.5 dB(A) per m/s | CPU gust twin at each ring point, `cropAtCpu`, `fieldAtCpu` | fixed ring at ~20 m, panned by bearing | high |
| Aspen bluffs | PhISEM clicks of a few ms, bandpass 2-8 kHz, rate by wind, AM at 3-5 Hz flutter with per-group phase jitter | `bluffs.list`, gust at the bluff | one voice per bluff ≤ ~300 m, spread by bluff width | mid |
| Fence wire | Aeolian: bandpass Q 30-100 on noise at f = 0.2 U / D (D 2.5 mm), harmonics per Selfridge, gain steep in U, boost near string modes | fence records (`roadside.js`), wind at 1 m | ≤ ~30 m, nearest point on each strand | low (a gust indicator) |
| Power lines | same, D 10-15 mm, so 35-200 Hz moan | `powerlines.js` poles, wind at ~10 m | ≤ ~30 m under a line | low |
| Transformer hum | additive 120/240/360/480 Hz at 0/-6/-10/-14 dB, 0.1-0.5 dB wobble | farmyards (`yardOfCpu`) | a few m (pole-top) | low |
| Highway vehicle, near | 8 octave bands with CNOSSOS rolling + propulsion gains at the record's speed; trucks add a four-stroke engine layer (Farnell 22); two source heights (0.01 m and 0.3 m cars, 0.75 m trucks) | `trafficAt` records (z, speed, kind, direction) | point; ground; α·d per band; Doppler on band centers | hero within ~100 m, else high |
| Highway roar | one voice per road direction, spectrum = CNOSSOS sum of the stream at its mean speed and mix | flow from `cars.js` (slots, kinds) | line, 4.5 dB per doubling incl. ground; per-band air; weather gain | high (bed) |
| Grid-road vehicle | octave bands at 68-90 km/h + gravel PhISEM crunch | `gridTrafficAt` | point | mid |
| Train horn | 3 detuned reed-like oscillators at ~311/370/466 Hz (K-3H), few-cent drift, 50-100 ms attack with pitch scoop; CROR 14(l) long-long-short-long from the whistle post 402 m before each crossing | train head records + crossings where the east-west grid roads (`GRID_EW`) meet the rail (none are drawn yet), seeded schedule | point at the lead loco; weather gain carries it at dusk | hero |
| Train wayside | broadband rolling noise with a 400-600 Hz roughness band, ~82 dB(A) at 25 m at 89 km/h, as a moving finite line over the consist; loco firing at ~105 Hz (4-stroke) | train records (head, length, speed) | finite line rising, holding ~100 s, falling | high |
| Crossing bell | modal bell (Farnell: 521/732/934 Hz, 0.8 s ring) at 160 strikes/min (Siemens electronic bell, slow; 200 fast), 85-105 dB(A) (Transport Canada Grade Crossing Handbook 15.1, distance unstated; Siemens loud ~94 dB), ringing as long as the lights (TC Standards 15.1.4); partials still Farnell's, no measured spectrum published, from 20 s before the train | the same crossings + train schedule; build with the drawn crossing signals the rail synthesis deferred | point | high near the crossing |
| Turbines | pink noise bandpass 250-2000 Hz (peak 500-800), AM at 3x the drawn rotor angle (phase-locked to the blades), depth 2-3 dB by day, 5-6 dB stable evening; slight per-rotor detune | `placeTurbines` records, `rotorAngle`, `stats.rpm` | point ≤ 600 m, farm bed beyond; 104 dB(A) sound power | mid |
| Drawn birds | hawk scream (descending), swallow twitter, red-winged "conk-la-ree" and "check", Franklin's gulls (Farnell non-oscine) | `birds.js` records | point; air absorption removes them past ~1 km | mid |
| Unseen singers | meadowlark, vesper sparrow, horned lark, Sprague's pipit (50-100 m up), killdeer: note tables from L4 §11 MEASURED rows, ±5% per singer, a few song types each; dawn burst, sparse by day | hashed cells over fence lines and grass (`fieldAtCpu`, fences), sun | point | mid |
| Waterfowl | mallard quack series (Farnell non-oscine syrinx + noise), strongest partial 1.3-2.0 kHz | `waterfowl.js` records | point ≤ ~300 m | low |
| Bees | sawtooth 220-240 Hz, LP ~1 kHz, a few Hz of pitch wander, amplitude by hop path | `insects.js` bee records | near voices; hum bed per blooming canola sector | mid |
| Crickets | 4.5 kHz carrier gated at a Dolbear chirp rate from air temperature; dusk and night | ditch and grass cells, sun, air T | near voices; chorus bed per sector | mid (night) |
| Grasshoppers | crepitation: 3-8 kHz click bursts in flight, by day | grass cells, sun, wind | near only | low |
| Cattle | MEASURED (Padilla de la Torre 2015, free-ranging beef herds): cow loud call F0 94 -> 199 -> 145 Hz over 1.2 s, formants ~410 Hz apart; calls come in sequences of ~5 with 2.7 s silences; calf 130-153 Hz, 1.4 s, ~3 per sequence. Rate per herd (~1 sequence per 4 min) and the 100 dB at 1 m still UNVERIFIED: nothing published for pasture | `cattle.js` herds | point, audible a few hundred m | low |
| Sprayers, tractors, balers | diesel firing (~100 Hz at 2,000 rpm, 6 cyl) + harmonics + fan band; baler knotter as modal clacks | `machinery.js` records | point; a far drone that rises and falls at headland turns | mid |
| Aerial applicator | engine and prop tone + broadband, 55 m/s at 4.5 m: the strongest Doppler in the scene (+19% / -14%) | `machinery.js` plane records | point | hero when near |

### Bars

Each is a measured exit check. "Shot" means an offline audio shot through `fields.listen` (M0).

| # | Bar | Pass |
| --- | --- | --- |
| A1 | Audio-thread load, average | offline render ≤ 30% of 2,667 µs per quantum (≤ 800 µs) at every audio golden view |
| A2 | Audio-thread load, worst case | live 5-minute drive: `playbackStats.underrunEvents` = 0 and DevTools render capacity peak ≤ 60% |
| A3 | Main-thread cost | `bench` `cpuMsMedian` with audio on minus off ≤ 0.1 ms per frame |
| A4 | No effect on the picture | GPU frame time unchanged within noise; pixel goldens byte-identical with audio on |
| A5 | Determinism | the same audio shot twice, after a page reload and after an unrelated hot reload: identical PCM hash |
| A6 | Loop speed | worklet edit to new sound ≤ 300 ms; a 4 s shot rendered and written ≤ 1.5 s; numbers-only ≤ 1 s |
| A7 | Distance chain | a probe tone at 1 km: attenuation at 1 / 2 / 4 kHz matches ISO 9613-1 at the scene's T/RH within 1 dB; Agr at 100 m within 0.5 dB of the formula; arrival delay d / c within 1 ms; Doppler ratio within 0.5% |
| A8 | Wind | rustle level slope as set (Matt's ear 2026-12-02: 0.5 dB per m/s at 30.5 dB(A); the literature's 1.5 was near-field) within ± 0.2 over 2-6 m/s; A-weighted energy mostly in 500 Hz-10 kHz; spectral centroid canola < cereal < grass; the gust in G1 reaches the left and right ring voices with the lag the field predicts |
| A9 | Traffic | pass-by LAmax at 15 m ~75 (car) / ~80 (truck) dB(A); stream LAeq ~58 / 51 / 45 / 40 dB at 50 / 200 / 500 / 1000 m; all ±3 dB |
| A10 | Trains | horn partials at 311/370/466 Hz ±2%, ≥ 96 dB within 30 m; wayside ~82 dB(A) at 25 m ±3; whistle-post timing and pattern per CROR 14(l) |
| A11 | Turbines | one turbine ~37 dB(A) at 500 m and ~28 at 1 km ±3; AM at 3x the rotor rate, 2-3 dB depth by day |
| A12 | Animals | bird songs inside the L4 §11 MEASURED duration, band and repeat windows; bee energy in 150-600 Hz; cricket carrier 3.0-4.6 kHz and chirp rate on Dolbear ±10%; fence wire peak at 0.2 U / D ±10% |
| A13 | Quiet | calm night with no traffic within 2 km: floor 20-25 dB(A); the highway audible over it at 1-2 km |
| A14 | Listening | Matt listens at the audio goldens on the reference setup (open question 3) and says it sounds like the place; logged in DECISIONS |

### Milestones

Build order. Each lands and commits on its own; each ends with its exit check and a listening note.

| # | What | Exit check |
| --- | --- | --- |
| M0 | **Harness.** (a) COOP/COEP headers after spike S-A1. (b) `src/audio/`: the engine on `window`, the `mixer@N` worklet with a seeded-noise probe voice, the SAB snapshot with its fallback. (c) `fields.listen({golden, cam, set, t, secs, solo})`: OfflineAudioContext render; returns `{hash, LAeq, LAmax, octave Leq, A-weighted Leq, centroid, peak, voices, beds, usPerQuantum}`; writes WAV + spectrogram PNG under `.scratch/shots/` (a `listen` route next to `/__fields/shot`). (d) MCP tool `listen` in `tools/fields-mcp.mjs`, returning numbers + the spectrogram image, like `shot`; `diff` works on spectrograms unchanged. (e) `fields.status()` gains audio state and `playbackStats`. (f) Gesture start, `M` mute, panel volume. (g) Versioned hot swap. (h) Audio golden views: G1-G4 plus a ditch by the highway, a slough edge, a crossing and under a turbine | A4, A5, A6 measured; a probe tone's LAeq matches its set level within 0.1 dB |
| M1 | **Wind bed.** CPU gust twin from `gnoise` (checked against the GPU `windAt` at sample points), air floor, 8-voice crop rustle ring colored by cover | A8; A1-A3 at G1; Matt listens |
| M2 | **Point voices and the distance chain.** Voice pool, priority with hysteresis, retarded time, Doppler, ISO absorption, Agr, weather gain, equal-power pan; a bridge-placed probe emitter to test them | A7; A1 with 256 probe voices |
| M3 | **Wires and aspen.** Fence and power-line Aeolian voices, transformer hum, aspen patter | A12 (wire peak); Matt listens in a gust |
| M4 | **Traffic.** Highway near/mid vehicles, the roar bed per direction, grid roads with gravel crunch | A9; voice count at the highway golden |
| M5 | **Birds.** Drawn birds' calls; unseen singers by habitat with the dawn burst | A12 (birds) |
| M6 | **Insects and beds.** Class x sector FOA beds; bees near and as a field hum; crickets on Dolbear (needs air T, open question 7); grasshoppers | A12 (bees, crickets); A1 with beds |
| M7 | **Trains.** Horn with the CROR 14(l) schedule at grid-road crossings, wayside rolling line, loco firing; crossing bells only together with drawn crossing signals | A10; the dusk weather gain audible at 2 km |
| M8 | **Turbines.** AM phase-locked to the drawn rotors, farm bed | A11 |
| M9 | **The rest.** Machinery (sprayers, balers, the aerial applicator), cattle, waterfowl | A12 (where numbers exist); A1-A3 at the busiest golden |
| M10 | **Night and polish.** Stability-driven weather gain and floor checks at night, HDR window tuning, head model on the headphone toggle | A13, A2 over a 5-minute drive, A14 across all goldens |

### Spikes

| # | Unknown | Test | Decides |
| --- | --- | --- | --- |
| S-A1 | Does cross-origin isolation hold on every door? | Set COOP/COEP; check `crossOriginIsolated`, HMR, three.js and the public gate on localhost, the tailnet (`tailscale serve`), fields.mattkelly.io and the desktop app's preview pane (iframe or not) | `require-corp` vs `credentialless`; whether the fallback is a real path |
| S-A2 | Offline cost vs live cost, on Lovelace's CPU | Re-run the L3 §10 benchmark on Lovelace; compare offline µs per quantum with the DevTools render capacity | Whether A1 can stay an offline number |
| S-A3 | Worklet module loading under Vite | Static imports inside the worklet (e.g. `noise.js`), `?v=` re-adds, swap time; does a context made after sticky activation start running in Chrome | The hot-swap recipe and A6 |
| S-A4 | Air-absorption filter shape | One-pole vs two-band shelf vs 3 bands, error against ISO octave values at 100 m, 1 km, 5 km | The per-voice filter |
| S-A5 | CPU gust twin | Match `windAt` gust and wave at 100 points; cost per point | M1's ring sampling rate and count |
| S-A6 | Retarded-time convergence | Car at 15 m, the plane at 4.5 m and 55 m/s, horn at 3 km: iterations needed, artifacts at quantum boundaries | Iteration count, whether parameter interpolation per quantum is enough |
| S-A7 | Level calibration and dynamic range | Play physical levels (20-80 dB(A) scenes) through an HDR window of 50-60 dB on Matt's setup | Master mapping (open question 5) |
| S-A8 | Bird voice model | Meadowlark by swept sine vs Farnell syrinx, spectrogram against the MEASURED contour, plus Matt's ear | M5's model per species |
| S-A9 | Determinism across reloads | Same shot after page reload and hot reload; Math.sin drift across a Chrome update | A5's scope and tolerances |

### Open questions for Matt

| # | Question | Recommended answer |
| --- | --- | --- |
| 1 | Does a measured HRIR (Omnitone's SADIE filters, 2-8 KB) count as a forbidden sample? | Yes, treat it as recorded data and keep it out; use the structural head model from code. Revisit only if localization fails the listening check |
| 2 | May we turn on cross-origin isolation (COOP/COEP) on the dev server? An isolated page embedded in an iframe needs the parent isolated too, otherwise it loads without isolation | Yes. The page has no cross-origin resources; an embedded copy still plays through the postMessage fallback |
| 3 | Headphones or speakers as the reference for listening checks? | Tune on headphones (they reveal detail and artifacts), confirm on speakers; the stereo mix is the default output and the head model is a headphone toggle |
| 4 | Does any road-trip video in `reference/drive/` have usable field audio? | If yes, analyze it offline for wind-in-canola level and spectrum (L4's biggest gap); numbers only go into the lane doc, the audio and files never leave the machine |
| 5 | Physical dynamic range or a compressed mix? Real levels run from a 20 dB(A) night to an 80 dB(A) truck at 15 m | Physical levels inside the mixer, then a Frostbite-style HDR window (~60 dB, top following the loudest sound, slow release) and a limiter, so a quiet night stays audible |
| 6 | Should the first click anywhere start sound, or an explicit "sound on" control (relevant on the public site)? | First gesture starts sound at a modest volume with a 0.5 s fade; `M` mutes; both remembered per browser |
| 7 | Air temperature and humidity are not modeled (the stats strip says so). Sound needs them (absorption, speed of sound, cricket rate) | Add params `airTemp` and `humidity`, defaulting to 20 C and 70% (the ISO reference row); tie them to the time of day later |
| 8 | Wind turbines here are larger than the V90 L4 used (136 m rotor, 11 rpm max): keep 104 dB(A) sound power? | Keep 104 dB(A) as the default (SOURCE for 2 MW), a param to raise; blade-pass follows our rotor, ~0.55 Hz at rated |
| 9 | Any music? | No. The world carries it (BotW, NMS); revisit when there is a reason |
| 10 | Thunder while storms are off by default and never nearer than 18 km? | Defer; at ≥ 18 km silent heat lightning is correct. Build it with storms on by default |
| 11 | Who decides the audio golden views? | AUTO in M0: G1-G4 plus four listening spots (highway ditch, slough edge, crossing, turbine); Matt moves any he wants |

## Numbers used

| Thing | Value | Tag | Where |
| --- | --- | --- | --- |
| Render quantum, budget | 128 frames at 48 kHz = 2,667 µs | VERIFIED | L3 §1 |
| Worklet voice cost | 0.85-1.0 µs per voice per quantum (M1 Max) | VERIFIED (measured) | L3 §2 |
| Native chain cost | 3.35 µs static, 19-21 µs moving; HRTF 4.3 static, 17 moving | VERIFIED (measured) | L3 §2, §4 |
| Audio budget | ≤ 30% average, ≤ 60% worst; main thread ≤ 0.1 ms per frame; first build ~17-24% | UNVERIFIED (design) | L3 §11 |
| Voice pool, beds | 256 voices; classes x 8 sectors of 45°; 3 dB hysteresis; 20-50 ms fades | UNVERIFIED | L3 §5 |
| Snapshot | ≤ 512 records x 16 floats = 32 KB per frame | UNVERIFIED | L3 §6 |
| Crossfade on hot swap | 30 ms | UNVERIFIED | L3 §9 |
| Speed of sound | 343 m/s at 20 C; thunder lag 2.9 s per km | VERIFIED (physics: 331.3 sqrt(1 + T/273.15) = 343.2 at 20 C, the mixer's header) | L4 §1, §14 |
| Spreading | point 6, line 3, line over soft ground 4.5 dB per doubling | VERIFIED | L4 §1 |
| Air absorption, 20 C / 70% | 0.09 / 0.33 / 1.1 / 2.8 / 5.0 / 9.0 / 23 / 78 dB/km at 63 Hz-8 kHz octaves | VERIFIED: the mixer's ISO 9613-1 formula (checked against ISO 9613-2 Table 2) gives these to rounding | L4 §1 |
| Air absorption, July afternoon 25 C / 40% | 0.13 / 0.47 / 1.5 / 3.2 / 5.4 / 10.7 / 30 / 106 dB/km | VERIFIED (same formula, to rounding) | L4 §1 |
| Air absorption, July night 15 C / 80% | 0.09 / 0.34 / 1.1 / 2.4 / 4.2 / 8.3 / 24 / 84 dB/km | VERIFIED (same formula, to rounding) | L4 §1 |
| Air lowpass rule of thumb | cutoff ~16 kHz at 50 m, ~3 kHz at 1 km, ~1 kHz at 5 km | UNVERIFIED fit | L4 §1 |
| Ground term (porous) | Agr = 4.8 - (2 h_m / d)(17 + 300 / d) ≥ 0; ~4 dB at 50 m, 4.8 beyond | VERIFIED formula | L4 §1 |
| Weather swing | up to ~20 dB beyond a few hundred m; downwind +3-4, upwind -5 to -10 dB(A) at 250 m; night +5.5 dB at 500 m, +10-15 dB at 400-630 Hz | VERIFIED / SOURCE | L4 §1 |
| Natural quiet floor | ~20-26 dB(A) | SOURCE (Great Basin) | L4 §1 |
| Vegetation noise | A-weighted 500 Hz-10 kHz; ~1.5 dB(A) per m/s (trees, 1-6 m/s) | SOURCE | L4 §2 |
| Farnell wind | gust noise LP 0.5 Hz, squall LP 3 Hz above 0.4; leaf band 200 Hz-4 kHz; wires vcf Q 60, 600 + 400 x wind | VERIFIED | L4 §2, §4 |
| Aspen flutter | 3-5 Hz in 2-4 m/s | VERIFIED (cited) | L4 §3 |
| Strouhal | St ≈ 0.2 (lift), drag 2f at ~1/10; fence 2.5 mm: ~400 Hz at 5 m/s; conductor 12 mm: ~85 Hz at 5 m/s | VERIFIED / UNVERIFIED arithmetic | L1 §2.6, L4 §4 |
| Aeolian gain and harmonics | lift intensity ∝ u⁶, wake ∝ u⁸; 3f at 0.6, 5f at 0.1 | VERIFIED | L1 §2.6 |
| Transformer hum | 120 Hz + 240/360/480 Hz at roughly -6/-10/-14 dB | SOURCE / UNVERIFIED | L4 §5 |
| Turbine | 104 dB(A) sound power; 250-2000 Hz; AM 0.5-1.5 Hz, depth 2-3 dB (~5 peak); ~37 dB(A) at 500 m, ~28 at 1 km | SOURCE / VERIFIED / UNVERIFIED | L4 §6 |
| Our turbines | 136 m rotor, max 11 rpm, so blade pass ~0.55 Hz at rated | DECISIONS (AUTO) + arithmetic | `turbines.js` |
| Vehicle emission | CNOSSOS Table F-1 coefficients (A_R, B_R, A_P, B_P per octave) | VERIFIED table | L4 §7 |
| Vehicle power at 110 km/h | car 106.9, truck 111.5 dB(A); peak in 1-2 kHz octaves, trucks add 125-500 Hz | UNVERIFIED arithmetic | L4 §7 |
| Pass-by and stream | car ~75, truck ~80 dB(A) at 15 m; LAeq ~58 / 51 / 45 / 40 dB at 50 / 200 / 500 / 1000 m | UNVERIFIED | L4 §7 |
| Doppler | car at 31 m/s ±9% (1.5 semitones); plane at 55 m/s +19% / -14% | UNVERIFIED physics | L4 §7; arithmetic |
| Train horn | ≥ 96 dB within 30 m; K-3H D#-F#-A# ~311/370/466 Hz | VERIFIED / SOURCE + UNVERIFIED Hz | L4 §8 |
| Crossing signal | long-long-short-long from the whistle post 402 m out (~16 s at 89 km/h); 20 s warning | VERIFIED | L4 §8 |
| Wayside | ~79 dB(A) at 25 m at 70 km/h, +30 lg(v); ~82 at 89 km/h; roughness band 400-600 Hz | SOURCE / UNVERIFIED | L4 §8 |
| Crossing bell, lights | 85-105 dB(A) loud, 75-85 soft; lights 45-65 flashes per minute; Farnell bell 521/732/934 Hz | VERIFIED | L4 §8 |
| Diesel firing | loco 4-stroke 12 cyl ~105 Hz; tractor 6 cyl at 2,000 rpm ~100 Hz | UNVERIFIED arithmetic | L4 §8, §9 |
| Cattle | F0 ~81 Hz (contact) / ~153 Hz (aroused); calls ~1.2 s; energy 350-420 Hz | VERIFIED | L4 §10 |
| Meadowlark | 1.0-1.6 s, 1.4-5.5 kHz, every 8-11 s | MEASURED | L4 §11 |
| Vesper sparrow | 2.4-2.6 s, 2.8-5.2 kHz, every ~13 s | MEASURED | L4 §11 |
| Red-winged blackbird | song ~0.8 s, 1.9-5.0 kHz, every 6-9 s; "check" 0.13-0.24 s at 4.3-5.0 kHz | MEASURED | L4 §11 |
| Horned lark, pipit, killdeer | 0.8-0.9 s at 3.6-6.2 kHz; 2.4-3.1 s falling 5.2 -> 4.4 kHz every ~10 s; 0.1-0.5 s at 3.4-5.0 kHz | MEASURED | L4 §11 |
| Mallard | quacks 0.1-0.4 s, 0.23-0.39 s apart, strongest partial 1.3-2.0 kHz | MEASURED | L4 §11 |
| Song rate in July | vesper sparrow 3.5 -> 0.3 songs per minute after pairing | SOURCE | L4 §11 |
| Bees | wingbeat ~230 Hz (180-260); swarm peaks ~174/237/358/487/672 Hz, energy 150-600 Hz; ~54 bees within 24 m over canola | SOURCE / MEASURED / UNVERIFIED arithmetic | L4 §12, insects SYNTHESIS |
| Crickets | Dolbear T(C) = 5 + chirps per 8 s (5-30 C); carrier 3.0-4.6 kHz; Farnell 4.5 kHz, 1.43 Hz chirps | VERIFIED / SOURCE | L4 §12 |
| Grasshopper crepitation | broadband clicks 3-8 kHz | SOURCE | L4 §12 |
| Thunder | audible to ~16 km (up to 25); rumble ~63 Hz; our storms ≥ 18 km away | SOURCE / VERIFIED | L4 §14, `storms.js` |
