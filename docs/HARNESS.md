# The iteration harness (M0)

Built 2026-12-01. The loop every later system is built in: edit, hot reload, look, measure, compare.

## Run it

```powershell
npm install
npm run dev
```

Then open <http://localhost:5199>. In the Claude desktop app, `preview_start` with the name `fields` (from
`.claude/launch.json`) opens it in the built-in browser pane.

Stack, pinned: three.js 0.187.0 (r187, `WebGPURenderer` + TSL), Vite 8.4.1; dev-only pngjs 7.0.0,
`@modelcontextprotocol/sdk` 1.32.2 and zod 4.6.7 (the MCP tool). `npm audit`: 0 vulnerabilities on 2026-12-02.

## Where it runs (2026-12-02)

Everything runs on hopper; Lovelace only views. Vite is the Rex session `fields-dev` (localhost:5199). Two doors
to the same server: the tailnet door hot-reloads every edit, the public door serves the latest commit:

- **Tailnet (the agent's view):** <https://hopper.<tailnet>.ts.net:8445/> (`tailscale serve`). Shots, RPC and the
  MCP tools work here.
- **Public:** <https://fields.mattkelly.io/>, through the Cloudflare tunnel `fields` (Rex session `fields-tunnel`,
  `tools/public-tunnel.sh`). Requests that came through Cloudflare get a production build from `.scratch/public/`
  (one minified bundle, about 0.4 MB compressed) of the committed tree only (Matt, 2026-12-04: commits only): the dev
  server polls `master` every 2 s, and on a new commit exports it with `git archive` into `.scratch/public-src/` and
  builds there, live about 2 s after the commit. Uncommitted edits never reach visitors (an edit sat 8 s with the
  bundle hash unchanged); visitors see the latest commit on reload, with no hot reload. Nothing else is served to
  them (`/__fields/*`, `reference/`, `docs/`, sources and config are 404), and public pages never become RPC targets. So the agent's pane must stay on the tailnet URL. Details: `~/projects/homelab/2026-12-02-fields-public-site.md`.

Shot upload over the tailnet (G1, 2560x720, `file.phases`), 2026-12-02:

| Phase | Before | After |
| --- | --- | --- |
| Page gzip | 170-205 ms, one thread, RGBA | 17-30 ms: RGB strips in 8 workers, hidden under the transfer |
| Transfer, 1.97 MB | 137-192 ms + ~60 ms request overhead | 105-119 ms, streamed (one HTTP/2 POST, strips enqueued in order as they finish) |
| Server gunzip + PNG encode | 11 + 77 ms after the last byte | 1-3 ms after the last byte (rows are Sub-filtered and deflated as they stream in) |
| MCP preview | decode the full PNG again, ~65 ms | the server writes `.scratch/shots/preview/<name>.png` (1280 wide) from the raw pixels |
| **Upload total** | **~470-550 ms** | **~157 ms** |

The floor is the link: hopper is on Wi-Fi and moves the ~2 MB lossless frame at ~17 MB/s, and deflate filters do not
shrink it further. Wired Ethernet on hopper is the next lever. A shot is now ~210 ms in the page (capture 22, metric
25, hash 5, upload 157). PNGs are RGB now (alpha was always 255), 2.18 MB instead of 2.52 MB; pixels and the pixel
hash are unchanged, and the PNG decodes to exactly the hashed pixels. Streaming needs HTTP/2: on plain
`http://localhost` the page falls back to one POST after all strips are done (`phases.streamed: false`). The gzip
worker pool lives on `window` across hot reloads, so an edit to its `WORKER` source needs a page reload.

## Audio shots (sound M0, 2026-12-02)

The twin of pixel shots (plan: `docs/research/sound/SYNTHESIS.md`). `await fields.listen(name, opts)` or the MCP tool
`listen` renders the world's sound offline (OfflineAudioContext, 48 kHz, the same mixer worklet that plays live) and
returns LAeq, LAmax (85 ms frames), flat Leq, octave bands 63 Hz-8 kHz, spectral centroid, peak, a SHA-256 of the
PCM and the audio-thread cost per 128-frame quantum; it writes `.scratch/shots/<name>.wav` (float, 1.0 = 2 Pa),
`<name>.spec.png` (log frequency 20 Hz-20 kHz, gridlines at 100 Hz, 1 kHz, 10 kHz; dark to gold = 0-100 dB SPL) and
`<name>.audio.json`. Options: `golden`, `cam`, `set`, `t` as for `shot`, plus `secs` and
`probe: {kind: 'sine' | 'pink', freq, db}`. Levels are physical dB SPL at the listener: the mixer works in pascals.

| Check (headless Chrome on hopper's M1 Max) | Result |
| --- | --- |
| Sine probe 1 kHz at 60 dB | LAeq 60.00, Leq 60.00, peak 63.01 |
| Pink probe at 60 dB | Leq 60.0, flat per octave (calibrated) |
| Determinism (A5) | same PCM hash (`cc50703a`) twice, after live hot swaps, and after a page reload |
| A 4 s shot | render 5-7 ms, analysis 60-80 ms, upload 15-75 ms; the MCP `listen` call 167 ms end to end |
| Live | first click starts the context (running, 0 underruns, ~69 ms latency); every load starts muted (Matt), `M` toggles |
| Worklet hot swap | an edit to `src/audio/worklet/` swaps in `mixer@N+1` with a 30 ms crossfade while playing, no page reload |

Not yet measured on Lovelace's pane (it was asleep): the cost there (spike S-A2) and the sound itself. The page
sends COOP/COEP headers on all three doors and reports `crossOriginIsolated` in `status().isolated`.

### The wind bed (sound M1 v2, 2026-12-02)

`src/audio/scene.js` writes what the mixer hears: listener yaw and height, the wind at the listener, the air voice's
level and twelve rustle voices, each with bearing, cover, dB(A) and a brightness (low-pass multiplier). Four voices
at 3 m stand for the plants within 8 m and eight at 25 m for the field out to 200 m; each ring's share of the bed is
the area integral of 1 / (r^2 + h^2) over its annulus, so the near plants carry a third at eye height and vanish as
you climb, while the far field darkens with distance. Each voice reads `windAtCpu` (gusts only, without the 1.2 Hz
canopy wave) and the cover at its point; gusts raise its level and open its low-pass. The air voice is low-passed
noise at the ears, louder and wider with the wind at eye height. Levels glide over 0.3 s, pan over 40 ms. Live, the
loop publishes the snapshot every frame into a SharedArrayBuffer under a seqlock (postMessage without isolation);
offline, `listen` writes it every 16 ms ahead of the render and hands the whole timeline to the worklet. Gains come
from closed-form A-weighted tables, so the snapshot's dB(A) is each voice's LAeq. `listen` options `kind: 'canola' |
'cereal' | 'pulse' | 'grass' | 'stubble' | 'woods'` put every voice on one cover; `bed: false` leaves the probe
alone. `fields.windTwin(n)` checks the CPU twin against the GPU.

v1 (8 voices at 20 m, bands to 8 kHz, 5-18 Hz grain AM, 50 ms glide) sounded to Matt like "tissue paper blowing
against tissue paper in a violent wind" and the same wherever he flew; v2 is the answer.

| Check (headless, M1 Max) | Result |
| --- | --- |
| S-A5 CPU gust twin | 512 points: max speed error 0.004 m/s vs GPU `windAt`, 1 us per point |
| Levels | canola 45.11 for 45 + the air voice; every cover within 0.1 dB of its set level |
| A8 slope (canola, steady wind) | 1.52 dB(A) per m/s over 2-6 m/s |
| A8 color | centroid canola 805 < cereal 1538 < grass 2104 Hz; A-weighted energy below 355 Hz about 3% |
| Height (canola) | centroid 804 Hz at 1.35 m, 381 at 20 m, 293 at 150 m: the rustle fades, the air takes over |
| Direction at G1 | the canola side is 1.2-2.3 dB louder than the road side and swaps when you turn |
| A8 gusts (v1, same plumbing) | each channel's 1 s envelope follows the field's prediction, r 0.88 / 0.91, lag 0-0.1 s |
| A1 | 13-23 us per quantum (bar 800) |
| A3 | snapshot publish 7 us per frame (v1; v2 samples 13 points instead of 8) |
| Live | G1 plays at 40.5 dB SPL flat (offline 41.1), 0 underruns, ~69 ms latency |

Matt's ear (2026-12-02) set the defaults to 30.5 dB(A) at 3 m/s and 0.5 dB per m/s, so A8's slope bar now follows
his value, not the tree-noise 1.5 (whose numbers above were measured at 45 and 1.5).

### Point emitters and the distance chain (sound M2, 2026-12-02)

`listen(name, {emit: [...]})` and live `fields.emit(spec)` add point emitters: `{kind: 'tone' | 'noise', x, z, h,
vx, vz, db, freq, on, off}`, with world position, height above ground, velocity in m/s, dB SPL at 1 m, a tone's
frequency, and world on/off times. `emit(null)` clears the live ones. They ride in the snapshot as records, and the
mixer evaluates each at retarded time (t_e = t - r(t_e) / c, three fixed-point passes at each quantum's ends), so
arrival delay and Doppler come from geometry for both listener and source motion. Generators are pure functions of
emission time, so a voice that leaves the pool and comes back resumes where the sound would be. Level: spherical
spreading, the ISO 9613-2 ground term, ISO 9613-1 absorption (exact for tones; noise gets a filter fit, spike S-A4),
a weather gain (wind along the path and night, ramped in from 100 to 250 m), and equal-power pan. The 256 loudest
emitters get voices, with 3 dB hysteresis and 30 ms fades. Offline world time is exact; live, the worklet runs its
own world clock and slews it toward each snapshot, so frame jitter never jumps a phase. Probe tones are for offline
shots only: never play them to Matt.

| Check (headless, M1 Max) | Result | Bar |
| --- | --- | --- |
| Absorption at 1 km, 1 / 2 / 4 kHz | 59.72 / 54.89 / 37.50 dB, all within 0.01 of ISO 9613-1 | 1 dB |
| Ground term at 100 m (Agr 4.40) | within 0.01 dB of the formula | 0.5 dB |
| Arrival delay at 1 km | 3389.1 ms, to the sample | 1 ms |
| Doppler, approaching at 30 m/s | ratio 1.09469 vs 1.09476 (-0.006%) | 0.5% |
| A1, 256 emitters (half noise) | 281 us per quantum (tones 0.92 us per voice, noise 1.2) | 800 |
| A1, 300 emitters (pool full) | 340 us per quantum | 800 |
| Determinism with a moving emitter | same PCM hash twice | equal |
| Live emitter | plays, 0 underruns | — |

Not yet checked: the pool's hysteresis by itself (it runs in the 300-emitter shot, but nothing measures which voices
it keeps); the weather gain by ear.

Gotcha: `sampleRate` is a getter on the worklet's global scope. Read per sample, it made each noise voice cost
12 us per quantum instead of 1.2; read it once at module level.

### Wind in the wires and the aspen (sound M3, 2026-12-02)

`src/audio/scene.js` adds the world's own emitters every frame, from the same fields the picture draws:
- **Fence wire:** one Aeolian voice per fence side within 30 m (`fenceSidesCpu` in `roadside.js`, now shared with the drawn fences), at the nearest point on the side.
- **Power line:** one voice for the line within 60 m (three 12 mm conductors at ~12 m).
- **Aspen:** one voice per bluff within 300 m (`listBluffs`).

An Aeolian voice is noise through constant-peak band-passes at f = 0.2 U / D, 3f and 5f, with powers 1 : 0.6 : 0.1, Q
from the Reynolds number (about 100 on a fence) and intensity as U^6. U is the wind *across* the wire, so a fence
parallel to the wind stays quiet. An aspen voice is Poisson leaf taps (1.5 ms decays) through 1.5-6 kHz, with a rate
that follows the crown wind and a 3-4.5 Hz flutter; it sits at the bluff's center with its level set at the edge.
`listen(name, {bed: 'emitters'})` keeps these and drops the rustle bed.

| Check (headless, M1 Max) | Result | Bar |
| --- | --- | --- |
| A12 fence wire peak, 7 m/s, 3.51 m/s across | 281.8 Hz vs 0.2 U / D = 280.8 Hz (0.35%) | 10% |
| Power line at G1, 5 m/s | 108.0 Hz vs 109.4 Hz (-1.3%) | 10% |
| Aspen level 34 m from a bluff | 30.13 dB vs 30.29 expected | — |
| Cost at G1-G4 (bed + line) | 23-28 us per quantum | 800 |
| Determinism at G1 | same hash twice (`91dc4d4b`) | equal |
| Live | 0 underruns | — |

Not built: string-mode lock-in (the loud "singing"; needs wire tension), the u^8 wake noise, transformer hum (no
transformer is drawn; it waits for a yard pole). Levels are UNVERIFIED and in the panel: `wireLevel` 40 dB SPL at
1 m with 5 m/s across, `aspenLevel` 30 dB at the edge with 3 m/s at the crown. A page that was open while these
params were added may still hold older values; the sliders show them.

### Traffic (sound M4, 2026-12-02)

Every vehicle within 3 km is a kind-5 voice (`vehicle`): its record carries speed (km/h, as `freq`) and class (`a`:
1 light, 3 heavy, +10 on gravel); the mixer evaluates CNOSSOS-EU Table F-1 into four exact-power noise bands, each with
its own ISO 9613-1 absorption, and heavy vehicles add a three-harmonic firing tone. `trafficLevel` (dB trim, default
0) is in the panel.

| Check (headless, M1 Max) | Result | Bar |
| --- | --- | --- |
| Truck pass-by, listener ~20 m from the near lane | LAmax 80.2 dB(A) | research 78-80 (UNVERIFIED arithmetic) |
| 60 s at the ditch (`cam -40, 0, h 1.5`, t 100) | LAeq 65.4 dB(A), a receding car 57 to 45 dB in 25 s | 50 m stream ~58 |
| Cost, 27 vehicle voices | 126-274 us per quantum | 800 |
| Determinism | same hash twice (`75fc0904`) | equal |

The panel's Sound folder holds the listening gain (dB over physical level, per browser, default +20) and the bed's
level and slope params.

Not yet checked: Matt's ear, the cost on Lovelace (S-A2), and A2's 5-minute drive.

**Live clock fix (2026-12-02).** The live world clock stood still on every quantum that brought a snapshot (the
shared-buffer path), and on every quantum on the postMessage fallback until it drifted 0.5 s and jumped. Every moving
voice clicked once a frame; offline `listen` uses the exact timeline, so no audio shot could show it.
- Found by running the worklet's `Mixer` class in Node: stub `AudioWorkletProcessor`, `registerProcessor`,
  `sampleRate` and `currentFrame`; write snapshots with `scene.js writeScene` at 30-144 fps; pass a 1 kHz tone at 50 m
  and 30 m/s; count second-difference spikes over 0.1 of the amplitude, and take the residual against the timeline
  render at the best lag.
- Before: 62 spikes a second at 60 fps on the shared buffer, 329 on postMessage, residual -19.8 dB.
- After: 0 in every mode, residual -24 to -35 dB (a smooth 1-2 ms lag).
- Offline hashes unchanged (`4e0218dd`).

**Records that disagree with their own motion (2026-12-02).** With the clock fixed, a whole-world render at G1 still
had 20x the waveform roughness (mean squared second difference) on quanta that bring a snapshot as elsewhere, offline
and live alike. A record's position plus its velocity times the snapshot step must land on the next record; three
families missed, so the mixer held them and stepped them at each snapshot (an emission-time jump, a click on noise):
- Train wayside segments carried vz = 0; the ones clamped to the train's ends ride with it (0.4 m per snapshot). They
  now carry vz less the mean rate of their two ends.
- Every ground-following record carried vy = 0 while its height followed the ground (4 cm per snapshot on a car).
  `writeScene` now takes vy from the ground slope along the record's velocity, unless the record gives one.
- Highway cars divided their speed by the curve's stretch, but `trafficAt` runs z at the full speed (0.7% short).
- Check: `vrec.mjs` steps each record by its velocity to the next snapshot: worst miss 0.4 m -> 0.3 mm. Roughness
  ratio: vehicles 22 -> 0.98; whole world 20 -> 0.97 offline, 1.10 live at 60 fps, 0.96 at 144 fps; every kind
  ~1.0 (turbines 1.01 over 16 s). Offline hashes change at every golden (all have traffic), LAeq within 0.11 dB.
- The same check over every kind (`vall.mjs`, `vbird.mjs`, `vdup.mjs` in the session scratchpad) found the birds:
  hawks left their circle's drift out of their velocity (1.5 cm every snapshot) and gave the wrong height swing;
  swallows and ducks left out the ground they follow (0.2 m steps over the ditches); the flock's leader carried its
  lead path's velocity, not its own delayed, wobbling motion (0.1 m); hawks and gulls over the mowing left out the
  machine they ride with. Hashed ids put two swallows on one id at most goldens and two crickets on one at night,
  so one voice jumped 56-410 m between them every snapshot: bird and insect ids now pack their cell (unique within
  256 cells, or a field's or slough's 16-bit id). The ag plane carries its climb as vy, and its pull-up eases in and
  out (sin^2; it started climbing at full rate, a 0.5 m vertical miss and a pitch snap at each turn). After: no
  duplicate id at any golden; worst miss per kind 1-4 cm (kinks in the ground, a machine entering a turn), the train
  wayside's clamp switching 0.1-0.16 m a few times in 10k. The rates are computed for the sound only (`leadsOnly`): for the drawn birds too they cost 0.1 ms a call. LAeq within 0.01 dB.

Gotchas: `URL` does not exist in the worklet scope (parse `import.meta.url` with a regex); re-registering a processor
name throws inside the worklet while `addModule` resolves, so the name carries the version; Vite drops a module's
`import.meta.hot.on` listeners when the module re-executes, so register them at module level, never behind a
window guard; `touch` does not trigger Vite (it compares content).

### Birds (sound M5, part 1: the drawn birds, 2026-12-02)

`birds.js` now generates every bird through `birdsAround(p, t, cx, cz, put)`, a pure function the picture and the
sound share; `birdSources` asks it for one source per hawk and swallow and one per blackbird flock, gull flock and
duck group (with its head count). Each is a kind-7 voice (`bird`): `freq` = species, `a` = head count (a hawk's:
scream-rate multiplier, 2 over the mowing), `b` = activity by the sun (`birdActivity` in `audio/scene.js`, research
sound/06 Part C). The mixer schedules calls in slots of S / count seconds, each slot's call a pure function of (seed,
slot), and builds them from note tables (06 Part B): tone notes as harmonics of a piecewise-linear F0 contour with
the phase integrated in closed form (Doppler exact), noise notes through the species' band. `birdLevel` trims all.

| Check (headless, M1 Max) | Result | Bar |
| --- | --- | --- |
| Hawk scream, 150 s under a hawk (`cam 627, 437`) | one scream, 1.75 s; partial 2 at 3.0 -> 2.85 kHz, F0 1.5 -> 1.43 kHz, ending near 1 kHz; 47 dB at the ear | 06 B4: 1.5-1.8 s, partial 2 2.9 +-0.15 kHz |
| 20 s at G1 (traffic, wires, turbines off) | swallow chips and twitters, a mallard group's quack series, LAeq 30.9, LAmax 45.3 dB(A) | |
| Cost | 17 bird voices 58-60 us per quantum; 22 voices 46 us | 800 |
| Determinism | same hash twice (`247424b4`) | equal |

Part 2 (2026-12-02), the unseen singers: perched voices placed by habitat in `worldEmitters`, ids 11e6-15e6.
Meadowlarks (86 dB) in hashed 200 m cells within 450 m, density 0.6 over native grass and unmown pasture, 0.35 by the
highway fence, 0.08 in crop; red-winged males (83 dB, song or July "check" 5 dB down) at 1-4 points on each slough's
rim within 700 m; a yellow-headed colony (88 dB, pulsed 21/s grating notes or a 30/s buzz) at 60% of open sloughs;
killdeer (92 dB, "kill-dee" series every ~55 s) in 12% of cells, day and night. Each singer has a repertoire
(meadowlark 4-9 types, red-winged 2-8) held 4 songs per type, and sings in bouts (a quarter of 30-40-slot bouts
silent); one meadowlark type is the measured XC254455 song, the rest are composed per singer from the card's recipe.
Noise notes gain a pulse gate (rate gliding, RMS kept) for trills and buzzes. Activity curves from 06 Part C.

| Check (headless, M1 Max) | Result | Bar |
| --- | --- | --- |
| 30 s over the cattle pasture at dawn (`cam -254, -560`, sun 4 deg at az 70; traffic, wires, turbines off) | whistles with gurgle clusters, red-winged trills and yellow-headed pulse blocks (vertical striations in the spectrogram), swallow twitter; LAeq 39.1, LAmax 59.8 dB(A). Shapes read by eye from the spectrogram, not measured per note | 06 B1-B3 |
| Cost, G1 20 s, all sound | 73 voices 266-270 us per quantum vs 156 with birds off (34 bird voices, ~3.3 us each) | 800 |
| Determinism | same hash twice (`d1d756f9`) | equal |

Not yet: sparrows, sora, horned lark, ducklings and coots on the water, a per-note offline check of the meadowlark
ridge (n3 3.85 -> 3.60 kHz +-8%) and the red-winged trill rate (11-16 Hz), and Matt's ear.

### Turbines (sound M8, 2026-12-02)

Every turbine within 3 km is a kind-6 voice (`turbine`) at hub height: 104 dB(A) sound power (`turbineLevel`, a
V90-class 2 MW) in a 600 Hz band (Q 0.6, trailing-edge noise 250 Hz-2 kHz), falling as 50 lg(rpm / maxRpm) below
rated. The mixer multiplies it by 1 + m sin(phase + w t), with w = 3 x rpm (blade pass) and the phase taken from the
drawn rotor's angle (`rotorCpu` in `turbines.js`, shared with the renderer), so the swish is locked to the blades on
screen. m is 0.15 by day (2.6 dB) and 0.28 once the sun is down (5 dB, a stable atmosphere). Placement is cached
per 250 m of camera travel.

| Check (headless, M1 Max) | Result | Bar |
| --- | --- | --- |
| 300 m from the nearest turbine to G1 (-1473, 1746), wind 6 | LAeq 45.2, LAmax 46.8 dB(A), peak octave 1 kHz | Health Canada: up to 46 at homes |
| Swish rate | envelope period 1.83 s = 3 x 10.9 rpm / 60 | locked to the rotor |
| Swish depth (day) | 3.2 dB p5-p95 of the 50 ms envelope | 2-3 dB (L4 section 6) |
| G1 (2.3 km) | LAeq 12 dB(A) | below the wind bed |
| Cost, 3 turbine voices | 16 us per quantum | 800 |

Deferred: per-turbine rpm detuning (the renderer turns every rotor at one rpm; a farm beat needs both), the random
thump, the infrasound floor.

### Trains (sound M7, 2026-12-02)

`trainsAround(p, t, cz, range)` in `trains.js` lists the trains (head z, direction, consist) for the picture and the
sound alike. Per train, research sound/05 R1-R4:

- **horn** (kind 8, `horn`): Nathan K5LA (70%) or K3H chords, reed harmonics under a 1.2 kHz formant, at the nose.
  It sounds the crossing signal for the next E-W grid road: long, long, short, long over the 402 m before it, the last
  long ending as the nose reaches the road, inner edges jittered +-0.3 s. Front 0, sides -5, rear -8 dB.
  `hornLevel` is dB(A) at 30.5 m, default 110.
- **engines** (kind 9, `loco`): one per locomotive within 3 km, GE (75%, 90 Hz firing at notch 6) or EMD (194 Hz),
  harmonics 1-14, half- and sixth-order lines, a 250 Hz fan band, units detuned +-1.5%. `locoLevel` is dB(A) at
  30 m, default 86.
- **wayside** (kind 5 with class 20): the cars as a line cut into 9 segments around the listener (s0 + d0 sinh 0.9k),
  in the freight octave shape, with the bogie rhythm (v / 12.8 m and v / 1.83 m) within 150 m. `railLevel` is dB(A)
  at 25 m, default 82; the source carries +4 dB because a measured wayside level already holds the ground the mixer's
  ISO term takes again.

Octave noise (also fixes M4): vehicle and rail voices now read eight looped octave-band noise tables (two cascaded Q-2
band-passes per octave, 5.5 s each), within 1.6 dB of the target octave shapes. Before, four single band-passes leaked
up to +12 dB at 8 kHz on a car, which also inflated A-levels by 3-5 dB. The 60 s ditch run (`cam -40, 0`, t 100, no
trains, turbines or wires) now reads LAeq 62.5 (was 65.4) with 8 kHz at 41 dB (was ~55).

| Check (headless, M1 Max; only the source under test unmuted) | Result | Bar |
| --- | --- | --- |
| Horn, 30.5 m ahead on the track at the crossing (`cam -652.15, 4860.5`, t 118) | LAmax 108.3 dB(A); chime lines 335.5 / 398.5 / 448.5 / 532.5 / 672.0 Hz = K5LA x 1.0776 (Doppler at 24.7 m/s) within 0.2%; loudest octave 1 kHz | 05 R1: 110 +-2; lines +-0.5%; peak 0.8-2.5 kHz |
| Horn cycle at the crossing, 32 m to the side (t 106, 30 s) | long, long, short, long; 102.8 dB(A) in the last second | 05 R2 |
| Cars, 25 m beside track 0 (`cam -627.15, 4830`, t 140) | LAeq 82.0 dB(A); octaves relative to 1 kHz +4.2 / +1.3 / +0.8 / +0.8 / 0 / -3.3 / -8.5 / -16 | 05 R4: 82 +-3 |
| Cars, 500 m (`cam -152, 4830`, t 160) | LAeq 65.0 | 05 R4 says 56 +-4, but that subtracts 20 lg (a point); its own line formula gives 69 before air and ground, so we keep the line |
| Engines, 30 m, two lead units (t 126) | LAeq 87.8, LAmax 89.8 dB(A); lines 86-92 Hz | 05 R3: 86 +-3 per unit; 90 Hz |
| Cost, G1 20 s, all sound | 339-352 us per quantum, but offline renders then kept only 64 world emitters (fixed in M6; with insects: 96 voices 394-402 us) | 800 |
| Determinism | same hash twice (`eec605a7`, truncated; `90f7116b` after the fix) | equal |

Not yet: crossing bells (no drawn signals), wheel-flat thumps, notch changes, a far-horn check at 1-5 km, the
freight-band centroid (ours 496 Hz flat with the 63 Hz rumble we assumed; the card's 700-1,200 is UNVERIFIED), and
Matt's ear.

### Insects (sound M6, 2026-12-02)

Research sound/06 B15-B18, every level UNVERIFIED. Air at the ground falls from `airTemp` by up to 10 C through the
night (our guess), which sets the cricket rate and the gates.

- **Bees** (kind 10, `buzz`): over blooming canola, the field hum as four voices 2 m out, one per quarter that is
  canola 12 m away. Each carries the area integral L1 + 10 lg(2 pi rho ln(R / r0)) for the drawn 3 bees per 100 m2
  out to 24 m (-1.4 dB) and follows `insects.js`'s daylight and wind gates. `beeLevel` is dB SPL at 1 m per bee,
  default 36: the card's hole, to tune by ear.
- **Crickets** (bird scheduler, species 9): one male per hashed 20 m cell within 45 m, 0.7 in grass and ditches, 0.1
  in crop. Chirps of 4 pulses at 45 ms on 4.7 kHz +-2%, regular at Dolbear's (T - 5) / 8 per s with a free phase per
  male; from sun +3 deg down, silent below 9 C; 60 dB at 1 m.
- **Grasshoppers** (species 10): one per hashed 8 m cell within 12 m, stridulating in 2-6 s phrases of 7-11 kHz noise
  striated 45 per s; sun above 15-25 deg and over 20 C; 50 dB at 1 m.
- **Mosquito** (kind 10): one flier orbiting the listener at 0.5-2.5 m at dusk and dawn (sun -6 to +8), wind under
  3 m/s, over 12 C, within 150 m of a slough; 380 Hz +2.5% per C from 23 C.

Fixed in passing: offline renders (`engine.js listen`) left room for only 64 world emitters and dropped the highest
ids. It now leaves 256.

| Check (headless, M1 Max; traffic, turbines, wires, birds, trains off) | Result | Bar |
| --- | --- | --- |
| Night by the ditch (`cam -40, 0`, sun -12) | crickets at 1.3 chirps per s (T 15 C: 1.25), 4 pulses at 4.7 kHz, a near male over a free-running chorus; LAeq 43.9 | 06 B16: rate +-10%, carrier 4.3-5.1 kHz |
| G1 by day, wind 1 | bee hum peaking at 223 Hz with harmonics to 1 kHz (88% of its power in 150-600 Hz by construction); grasshopper band at 8 kHz; LAeq 38.9 | 06 B15: >= 85%, 230 +-20 Hz; B17 centroid 8-9.5 kHz |
| Dusk by the slough (`cam 760, -97`, sun 2, wind 0.8) | the mosquito's fundamental at 344 Hz (19.5 C) | 06 B18: 350-420 at 23 C |
| Cost, G1 20 s, all sound | 96 voices 394-402 us per quantum | 800 |
| Determinism | same hash twice (`90f7116b`) | equal |

Not yet: crepitation (needs flight records), a dusk mosquito cloud bed, cricket season (the fall field cricket is a
late-July and August sound; we sing it all July), and Matt's ear.

### Cattle and waterfowl (sound M9, part 1, 2026-12-02)

`herdsAt(p, t, cx, cz, herdsOnly)` in `cattle.js` and `fowlOf(p, b)` in `waterfowl.js` are now module-level and pure,
shared by the picture and the sound. In the bird scheduler (research sound/06):

- **Cattle herd** (species 11, B19): one voice per herd within 1.5 km, at the herd's center. A cow's loud call
  (HFC: 1.2 s, F0 94 -> 199 at 74% -> 145 Hz, the measured formants) about every 4 min, answered by her calf
  (130 -> 153 -> 130 Hz, -10 dB) 60% of the time. 100 dB at 1 m; activity 1 below 15 deg sun, 0.5 at midday, 0.3 at night.
- **Coots** (12, B13): grunt trains of 4-10 notes rising 430 -> 730 Hz across the train, building over ~2 s, half
  ended by a 0.8 s note; slot 35 s over the coot count; 88 dB.
- **Mallard hens on the water** (13, B14): decrescendo series of 4-8 quacks; slot 40 s over the duck count; 98 dB.
- **Ducklings** (14): peeps every ~1.2 s per duckling within 100 m of the brood's slough; 55 dB.

| Check (headless, M1 Max; only these sources) | Result | Bar |
| --- | --- | --- |
| 90 s by the herd at evening (`cam -254, -560`, sun 8) | one cow call: F0 100 -> 198 Hz over 0.9 s, then falling, 1.2 s | 06 B19: 94 -> 199 -> 145 +-10%, 1.0-1.5 s |
| 60 s at the slough (`cam 760, -97`, sun 8) | coot trains: notes 0.12-0.13 s, period 0.31 s, a 0.76 s closing note; hen quack series | 06 B13: 0.12-0.2 s, 0.28-0.38 s |
| Cost, G1 20 s, all sound | 98 voices 397-410 us per quantum | 800 |
| Determinism | same hash twice (`90f7116b`; no new call inside G1's first 20 s) | equal |

Not yet: the formants ride with F0 (fixed harmonic weights at the mean F0), a cow's 9.5 per s AM, the close-contact
low call, drakes' rasps, sora and sparrows, and Matt's ear.

### Machinery (sound M9, part 2, 2026-12-02)

`machinesAround(p, t, cx, cz, put)` in `machinery.js` is now module-level and pure: the picture draws through its
callbacks and the sound reads the same places and velocities. `baleDrops(f, pl, k)` in `hay.js` gives a line's drop
distances from the same per-line hash the static bales use, so the bale cycle is heard as the bale appears. From
research sound/05 M1-M3 (levels design values, UNVERIFIED):

- **Sprayer, windrower, baler tractor** within 2 km: farm diesels in kind 9 (shape 1: six cylinders at ~1,900-2,000
  rpm, 95-100 Hz firing), 74-75 dB(A) at 7.5 m. `machineLevel` trims them.
- **Baler cycle** (bird species 15, a script: one call at the record's on time, 14 s before the drop): monitor beeps,
  the net-wrap hiss with ticks (4-12 s), the gate whine (14 s), the bale's thump (15.5 s), the gate clunk (17.5 s).
  The record appears once the cycle starts within 20 s.
- **Ag plane** within 7 km: the propeller in kind 9 (shape 2, 110 Hz blade pass, 111 dB(A) at 4.5 m, rpm wander
  of 3%). `planeLevel` trims it.

| Check (headless, M1 Max; only these sources) | Result | Bar |
| --- | --- | --- |
| Sprayer pass | LAmax 75.7 at 7.5 m | 74 at 7.5 m |
| Plane pass | 112.6 dB(A) underneath, 77.6 at 200 m; blade pass 129.8 Hz approaching, 94.1 receding | 111 at 4.5 m; 110 Hz at 55 m/s: 131 / 95 |
| Baler cycle, 30 s from `t 10040`, `cam -1270, -2201.5` | beeps at +0, hiss 4.5-12, whine 14.3, thump 15.8, clunk 17.8 s | the script, within 0.3 s |
| Cost, G1 20 s, all sound | 99 voices 406-425 us per quantum | 800 |
| Determinism | same hash twice (`31cbdcc6`; machines now in range of G1) | equal |
| Sprayer whine, `cam 1259, 120.6` t 0 | line at 1688 Hz (18 x 93.8 Hz firing, Doppler), -24 dB(A) re all; LAmax 75.9 | ~-22 |
| Baler PTO, `cam 13380.5, 5787` t 1650 | chain line 268.8 Hz, -20 dB(A) re all; 40-90 Hz rumble band -20 | -18, -12 (band is wider than the window) |
| Windrower pass, `cam 11904, 7308.5` t 1666 | knife pass 80.5 Hz -12.6 dB(A) re all; LAmax 79.4 at 7.5 m; same hash twice (`ae95bafc`); placed emitter: noise share -2.6 cutting, -4.7 lifted | 78 at 7.5 m; rush down at the turn |
| Cost, G1 20 s, all sound, with the tones | 113 voices 457 us per quantum; baler view twice, same hash (`4e0218dd`) | 800; equal |

Fixed in passing: on a return pass the drops came out farthest first, so the cycle waited for a drop up to 800 m away
(`baleDrops` now sorts). Then the tones: the sprayer's pump and hydraulic whine (mixer shape 3) and the baler tractor's PTO chain line and
rumble (shape 4). Then the windrower's disc header (shape 5, lifted at a headland: 6). Not yet: Matt's ear.

Also fixed then: windrows, bales and machines ignored the sloughs, so a baler drove across open water through
floating windrows. Windrows now end at the reeds (`sloughSD` per segment), bales and drops keep 2 m clear
(`basinSD` against the field's basins, `sloughSDCpu`), and a machine whose path meets a slough drives the contour
6 m outside it from the path's entry to its exit, passes, U-turns and headland loops alike (`machinery.js
pathDetours`, research machinery SYNTHESIS item 9; check: `allm.mjs`-style walk of `machinesAround` over 8000 s,
counting samples inside `sloughSDCpu < 0`, steps over 3 m and peak speed).

### Grassland singers and the sora (sound M5 part 3, 2026-12-02)

Five more unseen singers from research sound/06 B8-B12, placed by habitat on the singers' 200 m cells (ids
9.1e6 + species x 1.5e5: the 11e6 formula would pass float32-exact ids): horned larks on the crops' bare ground,
Savannah sparrows in pasture, native grass and the highway ditch, vesper sparrows by pasture and within 150 m of a gravel
road, clay-colored sparrows every 150 m along caragana and ash belts (`beltsAt`, 8 us per frame), soras at wet sloughs.
Activity by sun from 06 Part C (larks and sparrows at half a June chorus; the vesper an evening singer; the sora at
dawn and dusk with a night floor).

| Species, solo at 1 m, 60 s | Song | Gap | Band (5-95% of the peak) | 06 bar |
| --- | --- | --- | --- | --- |
| 16 horned lark | 0.91 s | 2.6-7.1 s | 4.3-6.1 kHz | 0.7-1.0 s; 3.6-6.2 kHz; every few s |
| 17 Savannah sparrow | 1.7-2.2 s | 3.4-10 s | 3.6-8.5 kHz (7-9 and 3.8 zones) | 1.5-2.5 s; 4-17 s |
| 18 clay-colored sparrow | 1.6-1.75 s | 2.1-6.9 s | 4.6-6.0 kHz, median 5.2 | centroid 5.2 +-0.4; 2.5-7 s |
| 19 vesper sparrow | 2.66 s | 4.6-13.6 s | 3.0-5.2 kHz | 2.4-2.6 s; 2.8-5.2 kHz |
| 20 sora | ker-wees ~0.9-1.2 s apart | | 2.1-2.9 kHz (partial 2) | 2.1 -> 3.0 kHz |
| 21 crepitation (two in five grasshoppers, by day within 12 m) | bursts 0.01-0.26 s, median 0.15 | flights ~12 s | 3.9-7.0 kHz | 06 B17: 15-40 clicks at 120-200 per s, 3-8 kHz |

G1 all sound 416-432 us per quantum, same hash twice (`003f4b08` with crepitation); a dawn spot (`cam 400, -800`, sun 0 east) 316 us.

### Night and polish (sound M10, 2026-12-02)

- **HDR window** (mixer `hdr`, Frostbite's; open question 5, S-A7): at the default +20 dB listening gain full scale is
  80 dB SPL, and G1's highway bed already peaked at +5 to +8 dBFS (a horn at 30 m would be +28). The mix now stays
  physical until its fast RMS (5 ms attack, 100 ms decay) at the listening gain passes -12 dBFS; the window then
  slides up within a quantum and back at 6 dB/s, and a soft knee above 0.6 of full scale takes the attack's overshoot.
  Live only by default; `listen(name, {hdr: true})` renders as heard (levels no longer physical).
- **Night stability** (the weather gain): the inversion forms through dusk (sun 4 to -4 deg) unless the wind mixes
  the layer (u10 5-9 m/s), and adds +4 dB at 250 m growing to +8 from 1 km (was a flat +6 below the horizon).
- **Field work stops at dark** (`machinesAround`, picture and sound): no sprayers, windrowers or balers below -4 deg
  sun, no planes below +2. They were working (and droning at 42 dB(A) 2.5 km away) all night.
- **Head model** (`headphones` in the Sound panel, per browser; `listen(name, {head: true})`): Brown and Duda's
  spherical head on every point voice, Woodworth's delay and a one-pole, one-zero head shadow per ear, instead of
  equal-power panning. The wind bed stays as it was.

| Check (headless, M1 Max) | Result | Bar |
| --- | --- | --- |
| A 115 dB tone at 10 m over G1, 2 s, `hdr` | peak 79.8 dB SPL (full scale 80); G1's bed ducked ~10 dB, back at 6 dB/s after | no clipping |
| Calm night (`sunElevation -12`, `windSpeed 0.5`), 2.5 km from the highway, no traffic, no insects or birds | 24.5 dB(A) | A13: floor 20-25 |
| The same with crickets and singers | 30-34 dB(A) | (crickets are the July night) |
| The same with the highway, at 1.5 / 2.5 km | 39.6 / 36.3 dB(A) | A13: highway audible over the floor at 1-2 km |
| A noise source 10 m to the left, `head` | ITD 32 samples (0.67 ms); ILD 1.2 dB at 200-500 Hz, 15.8 at 4-8 kHz | Woodworth 0.66 ms; shadow highs only |
| Cost, G1 20 s, all sound | 403-405 us per quantum; 506 with `head` | 800 |
| Determinism | same hash twice (`31cbdcc6`, unchanged by M10 at G1) | equal |

Not yet: A2 (a live 5-minute drive with `playbackStats`: needs a playing page) and A14 (Matt's ear at the goldens,
headphones and speakers; the HDR top and release are his to tune).

### Night voices (sound/07, 2026-12-02)

Nighthawks and coyotes as bird-scheduler species, unseen (ids 15e6 peent, 15.2e6 boom, 15.4e6 coyote, each + a cell
key below 2e5). A displaying male nighthawk per hashed 2 km cell (~1 per 4 km2): peents from the bird looping 150-350 m
around its nest at 30-70 m and 8-11 m/s (Doppler from its velocity), booms over the nest at 4 m. A coyote group in 4
of 5 hashed 3 km cells, yip-howling from its den. Activity by sun elevation, evening and morning apart (07's tables,
peents and booms x 0.8 for July); a coyote group has a 9-10% chance of a bout per 20 min slot at dusk and before dawn,
2% in deep night, none by day or in wind over ~5 m/s at 10 m (so none at G1's default wind). The scheduler gained
`jit` (seconds of jitter on regular slots) and `off` (the silent share of bouts).

| Solo at 1 m (`listen`, `bed: false`) | Result | 07 bar |
| --- | --- | --- |
| 23 peent, 60 s | 0.205-0.275 s; gaps median 2.23, p10 1.94 s; 88-89% of the energy in 3.2-5.3 kHz; envelope 224-226 Hz; peak track 3.8 -> 4.7 -> 3.8 kHz | 0.18-0.33 s; 1.8-2.6, p10 > 1.4; 90%; 225 +-25; falls >= 0.5 kHz |
| 24 boom, 150 s | 0.44-0.68 s with the swell; 90% on the 300-520 Hz ridge; overtones 0.9-2.2 kHz -17 dB; envelope 109-123 Hz; dives 32-36 s apart | 0.40-0.65; >= 60%; -12 to -30; 100-130; 25-60 s |
| 25 coyote bout (`a: 17` for a 70 s slot) | ~38 s; 81-94% of each second in 500-1600 Hz; envelope 6.7 Hz (yip trains) and 1.4 Hz (phrases); lead and second howl, yip arcs, a tail | 25-65 s; 70%; 6-10 and 1.2-2 Hz |

Cost solo: 7 us per quantum (peent, boom), 16 during a coyote bout. Not yet: a second group answering (07 C2, 40% of
bouts), the moon, cloud-day peents, Matt's ear.

## What is where

| File | Job |
| --- | --- |
| `src/state.js` | The only state: seed, params, camera, time. Lives on `window` (survives hot reload) and in the URL (survives reload). |
| `src/gpu.js` | Adapter, raised `requiredLimits`, renderer. Created once per page. Fails loudly unless the backend is WebGPU on a real GPU. |
| `src/main.js` | Boot, loop, free camera, HUD. Self-accepts HMR: an edit anywhere under `src/` rebuilds the scene on the same device and state. |
| `src/world.js` | Placeholder world: GPU heightfield, gold-to-green test material, sky dome. Every param is a uniform. |
| `src/noise.js`, `src/noise-gpu.js` | The terrain height field, as CPU and GPU twins (same integer hash, bit for bit). Change both together. |
| `src/cameras.js` | Golden cameras and scene presets (`applyGolden`). |
| `src/metric.js` | The bright-yellow pixel metric and the reference-photo crops. |
| `src/shot.js` | Offscreen 32:9 capture through the same output transform as the canvas; upload to the dev server. |
| `src/bridge.js` | `window.fields`, the agent's handle. |
| `src/panel.js` | The settings drawer (native inputs, no library). |
| `src/rpc.js` | Listens on Vite's websocket so tools outside the browser can call `window.fields`. Keep it tiny and rarely edited. |
| `vite.config.js` | Dev server plus `POST /__fields/shot` (writes `.scratch/shots/<name>.png` and `.json`), `GET /__fields/diff`, and `POST /__fields/rpc` (forwards a call to one open page). |
| `tools/fields-mcp.mjs` | The `fields` MCP server (stdio), registered in `.mcp.json`. |

## Settings drawer and scene presets (2026-12-04)

`` ` `` opens the settings drawer on the right (a small Settings handle shows when it is closed; closed, nothing
else takes clicks). Every param sits in one of 15 groups by system, one group at a time; `/` searches all of them
(label, group, subheading or code name, words ANDed), and "Changed only" lists what differs from the current scene
(the defaults plus the golden's own `set`), with counts on the rail. A changed value is gold; double-click its label
to put it back. "Reset all" can be undone for 5 s. Esc closes the drawer. Open state, group and filter are
remembered per browser.

The Scene list holds the presets and then the goldens. A preset is a golden with a `preset` name: applying it (from
the drawer, `camera('Sunset')` or `shot(name, {golden: 'Sunset'})`) resets every param to its default first, so it
is the same seed, place, view, fov, time, sun and weather every time. Presets: `Dawn` (-3 deg), `Sunrise` (1.5),
`Midday` (60), `GoldenHour` (6, behind us), `Sunset` (1, broken cumulus, rays), `StormNight` (storms on, t at a
flash of the 36 km storm). Shots: `.scratch/shots/preset-<id>.png` at 5120x1440.

Known gap: any extra page on the dev server (a headless Chrome used to screenshot the drawer, say) announces itself
as focused and can take RPC calls meant for the working page. While one was open on 2026-12-04, another session's
S2 shot ran in it. Fix when it bites: let `src/rpc.js` skip the hello for a `?norpc` URL.

## The MCP tool: one call per measured shot

`.mcp.json` registers a project MCP server, `fields`. Its `shot` tool renders in the open page and returns the
metrics **and** the image in one tool result, so the agent loop is edit, then shot, with no separate `Read`.

| Tool | What it does |
| --- | --- |
| `shot` | Options `name`, `golden`, `cam`, `set`, `t`, `size`, `box`, `image`. Writes the PNG + JSON, returns the summary metrics and a 1280-wide preview (the file keeps full size). About 210 ms at 2560x720 over the tailnet (2026-12-02). |
| `metrics` | Same options, numbers only. About 55 ms. |
| `diff` | Two shot names; returns changed pixels and the heatmap image. |
| `call` | Any bridge method: `set`, `camera`, `time` (these change the live view), `status`, `photos`, `calibrate`, `determinism`, `help`. |

It needs the dev server running and the page open in some browser. Calls go to one page: the focused one, else a
visible one, else the newest (`GET /__fields/rpc` lists them). Shots use the page's live params unless `set`
overrides them, so a golden shot reflects whatever is dialed in; pass `set` for a fixed baseline. A new Claude Code
session asks once to approve the project's `.mcp.json`; the tools then appear as `mcp__fields__shot` and so on.
`npm run mcp` runs the server by hand.

## The bridge

Every call goes through one stable `window.fields` proxy that waits for any pending hot update, so an edit followed
straight away by a shot never measures the old code. All methods are async through the proxy: always `await`.

```js
await fields.shot('g1-base', { golden: 'G1', set: { goldCoverage: 0.6 }, t: 0 })  // PNG + JSON + numbers back
await fields.metrics({ golden: 'G2', size: 'small', box: [0, 0.5, 1, 1] })           // numbers only, nothing written
await fields.set({ hillAmp: 8 }); await fields.camera('G3'); await fields.time(12.5)
await fields.diff('a', 'b')  // changed pixels between two shots, heatmap PNG next to them
await fields.photos()        // pixel metric on the reference crops
await fields.calibrate()     // S14 color check
await fields.determinism()   // S1: same shot twice, hashes
await fields.regress('save')  // refactors: shoot the 20-view regression set (reg-base-*) after a full reload
await fields.regress()        // ...then after the change, again after a full reload: 'pass', or the views that changed
await fields.status()        // last hot-reload time, frame stats
await fields.compileStats()  // pipeline compile time + WGSL size per material (when hot reloads get slow)
await fields.garage('semi', { kind: 5, view: '34' })  // one parked vehicle kind: side, front, rear, top or 34
await fields.ride('night', { t: 200, set: { sunElevation: -9 } })  // driver's seat of the car behind the nearest rig
await fields.help()
```

`ride` is a pure function of seed and time (`rideCam` in `src/cars.js`): it finds the eastbound vehicle following a
towed body within 250 m, nearest to z = 0, and puts the eye in its left seat (2.45 m in a tractor). Its own
headlights are among the 12 nearest, so at night the rig ahead shows its tape returning them.

Options on `shot` and `metrics` (`golden`, `cam`, `set`, `t`) apply to that capture only; the live view, which Matt
may be driving at the same time, is restored afterwards. `set`, `camera` and `time` change the live view on purpose.

Shot sizes: `half` 2560x720 (default), `full` 5120x1440, `small` 1280x360, or `[w, h]`. Metrics returned: gold share
and mean gold luminance for the whole frame, the lower half and an optional box (B4 needs both numbers), GPU and CPU
frame time, a SHA-256 of the pixels, per-stage timings, and the file paths.

Frame time comes from **GPU timestamp queries** (three.js `trackTimestamp` + `resolveTimestampsAsync`; the adapter
grants `timestamp-query`). CPU time is the JS time spent submitting the frame. Both are on the HUD and in `metrics()`.

## Measured 2026-12-01 (built-in browser pane, RTX 5070 Ti)

**S14, the capture path: pass.** The pane runs WebGPU on the NVIDIA card (adapter `nvidia` / `blackwell`, not a
fallback adapter; Chrome hides the device name). `requiredLimits` were raised to the adapter maximums
(`maxStorageBufferBindingSize` 2 GiB, `maxStorageBuffersPerShaderStage` 16, `maxBufferSize` 2 GiB). Color: 14 swatches
(black, white, grays, primaries, the palette) come back **exact, 0 levels off**, both through the shot path and from
the visible canvas (canvas format `bgra8unorm`). So no Claude in Chrome fallback is needed.

**S1, determinism: pass.** G1-G4 are byte-identical across repeated shots in a session and after a full page reload
(pixel SHA-256 and PNG SHA-256 both). That holds on this machine only, which is all B14 asks.
That no longer holds everywhere (2026-12-04): with the road in view, the same shot differs run to run in a few
hundred pixels of the ditch grass by 1-4 levels, even with the live loop held and the compaction bypassed (cause
unknown, `docs/CLEANUP.md`). `regress()` reports those as `noise` (at most 0.1% of pixels and 12 levels); anything
more is `CHANGED`. A 2-level shift in one color (the woods floor) shows as CHANGED in every view that has it.

**The loop.**

| Step | Time |
| --- | --- |
| Hot reload, file change to rebuilt scene | about 17 ms |
| Shot, 2560x720: capture 9 ms, metric 33 ms, hash 5 ms, gzip + upload + PNG write 95 ms | about 145 ms |
| Shot, 5120x1440 | about 620 ms |
| `metrics()` only, no file | about 35 ms |
| Agent round trip: Edit, then a `javascript_tool` call, then `Read` of the PNG | about 1 s, all tool latency |

Two slow steps were found and fixed on the way: the CPU-built terrain grid made every hot reload take 700 ms (height
moved to the GPU), and the browser's PNG encoder took 1 s per shot (raw pixels now go gzipped to the dev server,
which encodes with fast deflate).

**Pixel metric: matches the README.** Run on the reference photos (crops in `src/metric.js`, rebuilt because the
original boxes were lost):

| Crop | Bright yellow | README says |
| --- | --- | --- |
| photo 1, distant band | 98.2% | 97-98% |
| photo 2, distant band | 99.6% | 97-98% |
| photo 5, mid | 65.6% | between |
| photo 7, mid | 50.5% | between |
| photo 4, near | 0.0% | 0-45% |
| photo 5, near | 1.4% | 0-45% |

An independent Python/Pillow implementation gives the same numbers to 0.01 points, and the distant-band median color
(`#a48f10`) matches the README's `#a5900f`. Photo 2's interior reads slightly above 98%; the original crops must have
included a few band-edge rows.

## Shader compile time (2026-12-02)

Hot reloads that touch shared shading had grown to ~3.2 s, stalled in the first frame. Two fixes:

- **Helpers are real WGSL functions.** TSL pastes plain JS helpers inline at every call, so the terrain vertex
  shader alone was 219 KB (about 50 inlined copies of the noise). Noise, fbm, terrain height, the road ground,
  road distance, cloud density and the haze color are now `Fn` with layouts: emitted once, called. Total WGSL for
  the 15 materials went from 1.9 MB to 483 KB. Shots before and after are byte-identical.
- **Compile before swapping.** On a hot reload, `main.js` builds the new scene and runs `renderer.compileAsync`
  while the old scene keeps rendering, then swaps. Nothing freezes.

Result: an uncached shader change goes from file save to the new scene on screen in ~470 ms (pipelines ~400 ms);
cached ~260 ms. The plant parts are now the biggest shaders (~30 KB of vertex code each); making the plant
function itself a WGSL function is the next lever if compiles creep up again. `fields.compileStats()` measures it.

## Plant cost (2026-12-02)

Mid-field at 0.09 m spacing (61k plants) cost 13.8 ms at 5120x1440. Measured before fixing: the same view at a
sixteenth of the pixels still took 8.1 ms, so most of it was per-vertex and per-triangle, not shading. Two changes:

- A compute pass per ring writes one record per visible plant (root, height, wind lean, fade, widen, seed) each
  frame; the vertex shaders read it instead of recomputing ground height and wind per vertex. Note: compute passes
  have no camera, so they use `u.camPos`, set from the rendering camera right before the dispatch.
- Draws are trimmed to the slots in use (axes = branchesMax + 1, buds + flowers, pods): slot strides are uniforms
  and the draw range covers only real slots, so sliders never recompile. With Matt's settings that is 410 of 1190
  vertices per plant.

Result: 13.8 -> 8.1 ms, shots byte-identical.

Then GPU culling with indirect draws: per tile, one workgroup ranks its live plants (not faded, not on the road,
bounding sphere inside the frustum) with a shared-memory prefix sum; one thread turns tile counts into offsets
and writes the indirect draw args; a scatter pass packs live records in plant order. An atomic-append version
was tried first and dropped: append order varies between runs, so a few pixels flipped where flower quads tie in
depth, which breaks byte-identical goldens. The ordered scan keeps the original plant order, so shots are
byte-identical to the uncompacted version. Mid-field: 40k of 61k plants drawn, 0.07 ms of compute, ~7.9 ms frame.
At 1/16 of the pixels the same view is 2.0 ms, so the frame is now mostly pixel cost (thin MSAA triangles).

`fields.bench()` reports `drawn` (GPU readback of live plants per ring) and `computeMs`, and `cpuMsMedian`: the
world's apply + follow per frame on the CPU, which the GPU timings cannot see (until 2026-12-02 the canola tile picker
spent ~6 ms of CPU per frame behind a 5 ms GPU frame, holding the live page at 64 fps). Views: G1 1.8 ms, TG1 1.6, S1
1.9, K1 1.8. `cam` is an object `{x, z, h, yaw, pitch}` or the URL's array `[x, z, h, yaw, pitch]`.

`wallMs` (2026-12-04) is the honest frame time on Apple: 8 frames back to back, then the queue drained, divided by 8.
On the M1 Max the timestamp sum (`gpuMsMedian`, and the HUD's GPU figure) reads over it, because a tiled GPU overlaps
passes and each pass's span counts the overlap: Sunset 68 ms by timestamps, 55 by wall; V1 91 vs 38 (its lake reflector
renders a second pass). Rank costs on Apple by `wallMs`; the HUD's fps is wall time too.

`fields.stormBench(opts)` times the storm impostor (2026-12-04): a whole bake of storm `k` (default 0, median of 3)
and a whole refresh frame by frame (`p50`, `p90`, `p99`, `max`, `over15`, the 8 `worst` frames split by pass), from
the compute timestamps of the storm's own passes only (the pool keeps each pass's duration by node id). `order`:
`sync` (default) renders the view at `size` (default half) and waits for it before each frame, so the GPU stays warm
and nothing overlaps; `pre` does not wait (the refresh overlaps the render's tail: its numbers swing up to 6x);
`idle` renders nothing. Set the live view on the storm first (`camera('S2')`): it leaves the refreshed slot shown, and
the next live frame re-bakes for its own view. `refresh: false` stops after the bake (a whole bake shown), so a shot
after each compares the two.
`fields.status().shaderErrors` lists WGSL compile errors once each, with the source line (gpu.js wraps
`createShaderModule`). If the console fills with "Invalid ComputePipeline ... due to a previous error" after a hot
reload, reload the page: a broken pipeline from an earlier edit can survive on the persistent device.

## The grade pass (2026-12-02)

`src/grade.js` owns the scene target (HalfFloat, 4x MSAA) and the quad that maps it to the display. The live view,
`capture`, `renderOnly` (so `fields.bench` now includes the output pass, as a live frame does) and `calibrate` all go
through `render()`. Before this, three made that target and quad itself for the canvas and `shot.js` copied the path.

`grade` (Light folder) picks where the display curve runs:

- **0, legacy (default):** every material ends in `displayKnee` (per-channel knee at 0.75), as before. Bit-identical
  to the old code at T1, G1, N1 and C1 once each view settles (hashes `31029e4c`, `35bd5d03`, `a63139ce`, `c6d57b8a`).
- **1:** materials return radiance (mesopic still per material, so lamp light added after it keeps its color), and
  the pass applies the shoulder once per pixel. `shoulderKnee` (0.75) and `shoulderDesat` (0.15) are uniforms;
  editing them or grade.js rebuilds one quad (0.35-0.45 s on the M1 Max, against 1.5-2.1 s for all materials).
  `shoulderHue` blends the per-channel shoulder (0, the legacy look) with a peak-preserving one (1, hue kept).

| A/B (headless, M1 Max) | Result |
| --- | --- |
| grade 1, hue 0 vs grade 0 at T1 | 26 pixels differ, max 7 |
| ... at G1 | sky ±1 (fp16), power-line wires against the sky up to 15 levels lighter (HDR MSAA resolve, study risk 1) |
| ... at N1 | headlight pools on the road up to 24 levels brighter (lamps add radiance), otherwise equal |
| ... at sunset (C1, sun 0.3 deg) | silhouette edges against the glow only; equal at 4x zoom |
| grade 1, hue 1 at sunset | glow beside the sun hue 25 -> 14, S 0.81 -> 0.65; the sun disc yellow (255, 237, 52) -> pink-white (255, 195, 186) |
| grade 1, hue 1 at G1 | sky near the horizon a few levels bluer (r, g -2 to -6) |

The legacy per-channel skew turns a bright red glow yellow, which is also what eyes (Bezold-Brucke) and film do, so
hue 1 is a look choice, not a fix. The rest of the study (exposure into the pass, look block, local exposure) waits
until Matt picks grade 1; a frame-time A/B belongs on the 5070 Ti (the M1 Max bench reads 118-240 ms at G1).

## Sky, wind and clouds (2026-12-02, autonomous run)

Bench at 5120x1440, near a bluff with half the frame sky (TG1 area, pitch 1): 8.8-9.2 ms with the Preetham sky and the
2D cloud field evaluated per pixel; 8.8 ms after the LUT atmosphere replaced it; 5.3 ms once the volumetric clouds
moved to a half-resolution pass (the old per-pixel cloud noise in the sky and in every surface's shadow was the cost).
Sky-heavy view (pitch 12): 2.3 ms with no clouds, 4.65 ms with 48-step clouds at half resolution (full resolution was
about 0.1 ms per step). LUT compute only reruns when the sun, camera height (10 m steps) or a constant changes; the
cloud weather map re-centers every 8 km of drift.

- Uniforms and the fragment coordinate are not visible inside a TSL `Fn` with a layout (errors "struct member
  nodeUniformN not found", "unresolved value 'fragCoord'"). Pass them as parameters, or keep the function inline.
- A dynamic `Loop` end (`Loop({ start: int(0), end: int(u.x) })`) lets a step count be a live slider.
- `window.__fieldsShaderErrors` keeps old errors until the page reloads; clear it before judging a fix.
- The browser caches compiled pipelines by their WGSL text. An edit inside one system recompiles only its own
  materials (hot reload ~1 s); an edit to a shared module that every material calls (`wind.js`, `light.js`,
  `atmosphere.js`, `clouds.js` shadow) changes every material's text and recompiles all 25: 3-6 s. Measured
  2026-12-02. Making `windAt` an Fn layout did not shrink the shaders (the aspen size is its own geometry code) and
  was reverted.
- **Hot-reload cache (2026-12-02 run).** `src/hot.js` caches every system across reloads, keyed by its factory
  function (new exactly when its module or anything it imports re-executes) and by the shared objects it holds
  (`u`, `u.atmo`, `u.clouds`). `u` persists on `window.__fieldsU`. Ownership is counted, so the old world never
  disposes what the new one reuses. Measured: an edit to `world.js` 86 ms, `cars.js` 117 ms, `trees.js` 171 ms
  (were ~1.0-1.2 s); a shared module (`light.js`) still rebuilds everything, 0.8 s with warm pipelines. A system
  whose constructor reads a param keeps the old value until its module changes: put param reads in `apply`.
- **Shared-module reloads (2026-12-02, measured).** An edit to `light.js` that changes the WGSL rebuilds every
  material. Where the time goes, from timing `device.createRenderPipelineAsync` per pipeline: JS node builds are only
  ~120-250 ms in total, the system constructors 16 ms, and three's yields to the old scene's frames cost nothing
  measurable (an A/B with yields off gave the same times). The rest is the driver compiling pipelines, which runs
  about one at a time (16 requested at once all finish together ~1 s later). So the cost is the total shader volume,
  and the slowest single shader sets the floor. Fixes so far: the far-canopy fragment (critical path, 1.17 s alone)
  had the bluff and slough 2x2 cell searches unrolled by DXC; they are now loops with a uniform bound (`u.cells4`), so
  the cell code compiles once (1.17 -> 0.45 s; +0.2 ms at G1 at runtime, accepted); the terrain height at the camera
  is a uniform from the CPU twin instead of a per-pixel fbm; the power-line parts shade at `positionWorld` (a vertex-stage
  position pulled the pole base, terrain and road curve into the fragment); the lentil leaf evaluates its nearest
  leaflet instead of ten. Result: a WGSL-changing `light.js` edit reloads in 0.55-0.62 s from a non-canola view (was
  1.1-1.25 s) and ~1.45 s at G1, where the nine canola plant materials add their pipelines. A one-system edit reloads in
  ~90-170 ms. Next levers: fewer pipelines (merge the yard kit's five materials, the power line's three) and smaller
  fragments. `__fieldsHotStats.ms` holds each system's constructor time.
- **After the valley (2026-12-02, measured).** A system edit still reloads in 110-135 ms (cars, hay, lakes). A
  WGSL-changing `light.js` edit at G1 went from ~1.45 s to ~1.7 s: the valley lives in the ground function, so every
  vertex shader that stands on the ground carries it. Cuts made: the coulee search is a uniform-bound loop, the field
  function has a variant without the valley (`fieldAt(u, xz, { cover: false })`) for the far canopy's fragment,
  which also shares one field lookup per pixel (separate calls compile separately), and the road prism (with its
  centerline valley) is a real branch near the road. The far canopy's fragment compiles in ~0.55 s alone but ~1.3 s
  in a reload, sharing the driver's pool with 25 other pipelines: the bound is total shader volume.
- **After the rail and birds (2026-12-02, measured).** A WGSL-changing `light.js` edit at G1 reloads in ~1.7 s
  (1.49 s of it pipeline compiles); a system edit ~100-130 ms. The generated WGSL is stable across rebuilds (the same
  source gives byte-identical stages: node names do not drift), yet reverting an edit to WGSL the page compiled a
  minute earlier still costs the full 1.5 s, so nothing below three caches compiled stages between materials: every
  rebuilt material recompiles both stages. Identical materials (canola near and mid) share one pipeline within a
  build. The biggest stages are the aspen vertex shaders (leaves 62 KB, wood 46 KB: the tree is built per vertex from
  its seed) and the far canopy fragment (42 KB). The structural fix for shared-shading edits is to take `shade()` out
  of the materials: a deferred-lite pass (materials write albedo, normal and a few flags; one full-screen pass
  lights, adds aerial perspective and the knee), so a `light.js` edit recompiles one pipeline. Not done: it touches
  every material, transparency and alpha-to-coverage paths, and costs bandwidth at 5120x1440; it is the next lever
  if shared edits become frequent.
- **Per-material compile cost (2026-12-02, measured serially).** Cloning each live material with a tiny code change
  (forces fresh WGSL) and compiling it alone: 45 materials, 6.5 s in total; in a real reload they overlap to ~1.4 s.
  Even trivial materials cost ~100 ms each (pipeline creation and node building, not shading code: `shade()` is two
  texture taps and the knee), so the material count matters as much as size. Slowest: far canopy 570 ms, bluff
  shells 440, ditch grass 384, aspen leaves 366, sloughs 284; the power line's three materials were ~620 ms because
  every pole base and wire end evaluated the full ground function on the GPU, so the pole bases now come from the CPU
  twins (records refreshed in follow). `shade()`'s two gains are params (`sunGain`, `ambientGain`): tuning them
  needs no rebuild. A WGSL-changing `light.js` edit at G1 now reloads in ~1.6 s. Next levers: merge small materials
  (the yard kit's five, machinery's two) and move more anchor points (sloughs, bluffs) to CPU records.
- **`camera('<view>')` applies the view's `set` to the live params (2026-12-02).** Calling it with N1 (which sets
  sunElevation -18 and clears the clouds) left Matt's session at night after switching back to G1, and the URL kept
  the change. To look at or bench a view without touching the live params, use `shot` with `cam` and `set` (per-shot
  overrides), or `camera({x, z, h, yaw, pitch})`. If it happens, restore with `set({...})` and rewrite the query
  (`history.replaceState`) and `localStorage['fields:lastQuery']`: the bridge's `set` does not sync the URL.
- **Sweeping every view (2026-12-02).** `for (const k of Object.keys(fields.goldens)) await fields.shot('rv-' + k,
  { golden: k, size: 'small' })` restores the live params afterwards, but the URL syncs mid-loop to the last view's
  `set` (P1's `plantLayout=0&road=0&g=P1` stuck there). Check `location.search` after a sweep and rewrite it (and
  `localStorage['fields:lastQuery']`) if it drifted. A contact sheet of the 28 views: `.scratch/shots/rv-*.png`.
- **Never build a second world in the page.** With the hot cache, a second `createWorld` reuses the live systems and
  `scene.add` moves their meshes into the new scene (an object has one parent); disposing it left the live view black.
  `fields.compileStats()` now measures the live world in place.
- **`positionLocal` after `positionNode`.** Once a material sets `positionNode`, `positionLocal` *is* that displaced
  position, so `varying(positionLocal...)` or `positionLocal` in a fragment `Fn` carries world coordinates, not the
  template's. Symptom: a sprite's radial falloff evaluates to 0 (invisible glows), a cap spiral or net pattern in world
  units, a normal built from it pointing nowhere useful. Use `positionGeometry` (the raw attribute) for template
  coordinates, `uv()` for planes, and `positionWorld` for the shaded point. Fixed 2026-12-02 in cars (shadows), hay,
  power poles and turbines (shaded at a doubly transformed point).
- A JavaScript `-node.x` is NaN in WGSL (an invalid pipeline, and the frame silently stops updating). Use
  `.negate()`. The console shows it; `shaderErrors` may not if it was cleared.

## Gold metric against the photos (track E, 2026-12-02)

G2 (far band, eye 1.35 m) at sun 35 deg, after sky, clouds, land cover and the divided highway. Boxes take band
interiors, as the photo crops in `src/metric.js` do (a box that clips the horizon picks up sky and read 0.75):

| Band | Box (half size) | Gold share | Photo range |
| --- | --- | --- | --- |
| distant | [0, 0.498, 1, 0.51] | 95.9 % | 95-98 % |
| mid | [0, 0.51, 1, 0.58] | 93.9 % | 45-98 % |

Physical haze costs the distant band ~7 points (`hazeScale` 0.4 lifts the clipped box from 0.75 to 0.81); within
range as it is. Frame cost: every view measured runs 3.7-6.6 ms at 5120x1440, inside the 120 fps goal (8.3 ms);
the canola pixel cost (E) is no longer the frame's limit. The lean-sign spike S8 stays Matt's call.

## Gotchas

- A bare URL (for example after a dev-server restart reopens the page) restores the last session from
  localStorage, so restarts no longer lose tuned params.
- Do not `import()` modules from `src/` in the console. It registers an orphan copy with no HMR boundary, and from
  then on every edit to that file is a full page reload until the dev server restarts. Use `fields.*` instead.
- Editing `DEFAULTS` in `state.js` does not change a running session (its state survives hot reload by design). Use
  "Reset all" in the settings drawer or `fields.set`.
- CPU and GPU ground heights agree within the 10 m mesh's interpolation error. Cameras at 0.5 m or more never clip;
  0.15 m clipped at 1 of 7 spots at twice the default relief.
- The browser pane throttles rendering to about 12-40 fps while it is hidden or out of focus. GPU timestamps are
  unaffected; the HUD's fps is not a measure of the scene then.
- Never feed an interpolated varying straight into a hash (`fract(sin(x) * 43758)`, `hash(uint(v))`). A per-instance
  constant passed as a varying comes out a few ULP off from pixel to pixel, and the hash blows that up: the far
  crowns' lobes jumped per pixel and whole crowns drew as a random stipple (2026-12-02). Round it in the fragment
  first: `floor(v.add(0.5))`, or quantize a 0..1 seed (`floor(v * 4096 + 0.5) / 4096`).
- Import shared helpers from a leaf module (landcover.js, noise, light), never from a heavy system module: forage.js
  importing `cutHay` from plant/canopy.js made every canopy edit rebuild the forage grass as well (2.2-3.3 s; 0.66 s
  once `cutHay` moved to landcover.js, 2026-12-02).
- `read_console_messages` with a pattern can miss "[vite] Failed to reload" (it once returned nothing while every
  reload failed); read the last few messages unfiltered after an edit, or run `node --check` on the file.
- Shots without `golden` or `t` use the live clock (Matt plays the page), so two of them differ everywhere; pass `t`
  for A/B comparisons.

## Controls

**Saved presets (2026-12-04).** The drawer's Save As row stores the camera, the time and every setting that differs
from the defaults under a name, in that browser's storage; they list as Your Presets in the Scene picker (only when
there are any) and as goldens `U:<name>`, so the bridge's `goldens` lists them and `shot(name, {golden: 'U:<name>'})`
shoots one. Scenes, presets and Reset All leave the viewer's own `PREFS` (aspect, render scale, mouse swap, look inverts) alone.
Labels are written lowercase in `groups()` and shown in Title Case by `tc()`.

A fly camera. **Right-drag** to look. **Left- or middle-drag** to pan (Matt, 2026-12-04; the panel's `swapMouse` swaps
them back, `invertLookX` / `invertLookY` flip the look). **Scroll** to dolly along the view direction.
**W/S** fly forward/back where you are looking (pitch included), **A/D** strafe, **Q/E** down/up, **Shift** for
speed. Speeds scale with height above ground, so zooming out to see the whole field stays quick. Moving or looking
leaves the golden camera; the URL then carries the free camera. The canvas fills the window by default (Matt,
2026-12-04: a 4:3 window showed a 32:9 strip between huge bars); the panel's `aspect` setting picks a fixed 32:9, 21:9,
16:9 or 4:3 instead. Shots stay 32:9, so on screen matches them only at `aspect: 1` or in a 32:9 window. The fov is
vertical, but a view narrower than 16:9 keeps 16:9's horizontal span.
  `renderScale` (a viewer pref, 2026-12-04) renders the live scene at 100, 75, 50 or 35% per axis and upscales it to
  the full-resolution canvas with AMD FSR 1 (three's `FSR1Node`: edge-adaptive upsampling, then sharpening; spatial, no
  history). At 100% a Retina screen draws two pixels per CSS pixel each way. Shots and bench render native and never
  take that path. `Auto (60 fps)` (`renderScale: 0`) steps the scale 5% every half second between 50 and 100% to hold
  frames under 18 ms; the HUD shows the scale in use (`@ 65%`). The scene targets keep the 3 most recent sizes.
- **Opaque output and fresh-load baselines (2026-12-02).** The canvas was premultiplied (three's default): petal
  pixels from alpha-to-coverage kept alpha < 1, so the page and any PNG viewer showed white specks through the canola
  (they looked like a lighting bug at night). The renderer is now `alpha: false` and `shot` writes alpha 255; RGB is
  unchanged, so the G1 hash moved once (now `c0a4da43...`). A fresh page load is the reference: two fresh loads give
  identical bytes, but a page that has taken a few hundred hot reloads can drift by a few levels inside the clouds.
  Reload the page before recording a new golden hash.
- **URL drift fixed (2026-12-02).** The URL writer (state.js `syncURL`, debounced 120 ms) used to fire in the middle
  of a shot and record the shot's camera and params. It now waits while `app.busy` is set, so shots and sweeps leave
  the URL alone; the manual `replaceState` restore described above is no longer needed.

**A JS error in an edited module fails the hot reload silently** (2026-12-02): the page keeps running the previous
code, `status().shaderErrors` stays empty and shots look unchanged. After an edit that seems to do nothing, read the
console (`read_console_messages` with onlyErrors) for `[vite] Failed to reload`, or check that `status().hmr.count`
went up. Seen with a duplicate `const` name inside one `Fn`.
A throw while the world is built (an unimported TSL function in a system's factory, say) is different: the old app
keeps running on a half-rebuilt hot cache and whole systems can vanish (2026-12-04: a missing `min` import in
machinery.js took every crop off the screen). `status().worldError` holds that error's message and stack until the
next good build.
A module that does not even parse is quieter still: every hot update fails, the old app keeps answering, and edits
seem to do nothing (2026-12-04: a `//` comment dropped mid-expression by a sed swallowed the rest of a line in
forage.js, and an hour of edits never reached the page). `status().hmrError` holds Vite's "Failed to reload" line
until the next good boot; `node --check src/file.js` names the line.

## Wheel tracks (machinery lane 4, 2026-12-02)

M1 frames the sprayer on its new lines (headland loops and U-turn arcs at the field end); M3 now sits beside a
working baler at t 1650 (13372, 5745), the windrower pairs (3.0 m) and baler pairs (2.0 m) visible in the stubble
beside the windrows; M4 is the windrower cutting. A raised check of the baled field: `cam {x:13340, z:5700, h:45,
yaw:160, pitch:-40}` at t 1650. Not yet measured: track contrast against the drone film (only looked at).

## Canola pixel-cost matrix (Track E step 0, 2026-12-02)

`node tools/bench-matrix.mjs [frames] [views]` runs `fields.bench` at F2, G1 and M1, full size, and prints a table:
- the baseline;
- `plants` 0 and `farCanopy` 0;
- florets, stems or pods hidden (`bench({hide: [[ring, part], ...]})`, part 0 stems, 1 florets, 2 pods);
- the mid and far rings hidden;
- `msaa` 2 (the scene target's samples, 4 or 2).

It times whichever page is focused, so run it with the page open on the 5070 Ti. On hopper's M1 Max the numbers are
noise: hiding the stems read +35 ms.

