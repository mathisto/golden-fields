# Roadmap (autonomous run to Friday 2026-12-04, 14:00)

Matt's brief (2026-12-02): keep polishing fields into the most beautiful, feature-rich little engine we can, without
waiting on him. Decisions made on his behalf are logged in `docs/DECISIONS.md` (tag **AUTO**) so he can reverse them.
Research and findings live in the knowledge base (`docs/KNOWLEDGE.md` indexes it).

## Pillars (unchanged, they win over any feature)

1. **The loop is the product.** Edit, hot reload (~0.5 s), shot, numbers. Any step slower than a couple of seconds
   is the next task. New systems must not slow hot reloads (watch `fields.compileStats()`).
2. **Seed + code = world.** Golden shots byte-identical on Matt's GPU (`fields.determinism()`); no atomics or
   history-dependent effects in shots; time is an input.
3. **Fields, not agents.** Systems sample shared fields (height, road, bluff, wind, cloud); nothing knows its
   neighbors. Cars are a field too (positions are a function of seed and time, not a simulation).
4. **Measure, then build.** Every feature: research, synthesis with a lead review, milestones with exit checks,
   `fields.bench()` deltas at 5120x1440, commit each working step.
5. **Budget.** 60 fps floor, 120 fps goal (8.3 ms) at 5120x1440 on the RTX 5070 Ti.

## How each feature is done

1. **Research fan:** 3 to 6 Sonnet agents in parallel, one lane each (shipped games, papers, code, real-world data,
   rendering tech, art), each writing `docs/research/<topic>/0N-<lane>.md` with sourced claims and UNVERIFIED marks.
2. **Synthesis** (one Sonnet agent) to `SYNTHESIS.md`: adopted/rejected/deferred, architecture, bars, milestones,
   spikes. **Lead review** at its top: final calls, AUTO decisions copied to `docs/DECISIONS.md`.
3. **Build** milestone by milestone; shots and numbers at each exit check; commit each step.
4. **Record**: harness numbers in `docs/HARNESS.md`, new knowledge in the topic's research folder, backlog updated.

## Tracks, in order

### A. Trees (in progress; plan: `docs/research/trees/SYNTHESIS.md`)
T1 finish the aspen (crown fill, contact sheet, counts) → T2 bluff field with CPU/GPU twins and the opaque crown
shell with walls; canola and the far canopy keep out → T3 mid tier with compute records and indirect draws → T4 near
edge band (walk-up to ~5 m) → T5 light (crown normals, AO, translucency, gust silvering, bluff ground shadow) → T6
shelterbelts and farmyards → T7 budget pass → T8 golden review.

### B. One wind (Matt: "one universal constant")
One `wind.js` is the only source of wind for every system: canola, trees, ditch grass, turbines, clouds.
- Direction and mean speed are one pair of params; already shared by canola, far canopy, turbines (yaw) and cloud
  drift. Make it explicit and remove the separate cloud speed.
- Research lane first: atmospheric boundary layer (log-law and power-law profile, wind veering with height, gust
  spectra: Kaimal, von Karman; the grass plan's open item 10).
- Build: `windAt(xz, height, t)` with a height profile; turbines read hub-height wind and its gusts (rotor inertia
  smooths them); clouds drift with the wind at cloud altitude (veered); trees and grass read near-ground wind.
- Exit: one gust front visibly crosses canola, a bluff, a turbine row and the cloud shadows coherently (strip
  cross-correlation, as in the wave tool).

### C. Physical sky and volumetric clouds
- Research fan: Hillaire 2020 (precomputed transmittance, multiple-scattering, sky-view and aerial-perspective LUTs),
  Bruneton 2008/2017, Nubis (Horizon Zero Dawn / Forbidden West cloud talks), Frostbite physically based clouds
  (Hillaire 2016), three.js/WebGPU implementations, Rayleigh/Mie/ozone data.
- Build order: physical atmosphere LUTs replacing Preetham (Rayleigh, Mie, ozone; real sunset colors; aerial
  perspective for every surface from the same LUT) → volumetric cumulus ray-marched at reduced resolution and
  upsampled, deterministic (fixed blue-noise per pixel, no temporal history in shots) → cloud shadows from the
  volume → cloud lighting at low sun (lit undersides like Matt's sunset photo) → the grade layer (tone mapping) that
  the physical sky needs.
- Budget: sky + clouds under about 1.5 ms at 5120x1440 (PROPOSED).

### D. Cars on Highway 1
- Research fan: vehicle proportions and classes on Saskatchewan highways (traffic counts, share of trucks and
  semis), procedural vehicle generation from code, headlights and dusk, motion without simulation.
- Build: traffic as a field. Each lane has deterministic vehicles: position(t) = phase(seed, i) + speed * t along
  the road curve, with spacing rules that never overlap. A kit of procedural vehicles from code (sedans, pickups,
  SUVs, semis with trailers, farm trucks, grain trucks), paint from a palette field, headlights at dusk, dust on
  gravel later. LOD by distance; compute-culled like the plants.

### E. Canola pixel cost and the gold effect
The frame is pixel-bound (2.0 ms at 1/16 pixels vs 7.9 ms full mid-field). Larger far-ring shapes, earlier handoff to
the shell, plant MSAA options; then M4 gold tuning against the photos (B1-B4) and the lean-sign spike S8.

### F. Ditch grass (M5), then the backlog
Ditch grass blades on the plant plumbing; then sloughs, parcels/patchwork, power poles, grain bins, divided highway
(`docs/BACKLOG.md`).

## Order of work for the run
1. Finish trees T1-T2 (bluffs on the horizon are the biggest visual gap).
2. One wind (B): small, high-value, unblocks clouds and turbines.
3. Physical sky + volumetric clouds (C), research first.
4. Cars (D), research first.
5. Trees T3-T5, canola pixel cost (E), ditch grass (F) as time allows.
Stop starting big work near the deadline; leave everything committed with a handoff note.

## Handoff (updated 2026-12-02, during the run)

**Shipped** (each is a commit; numbers are `fields.bench` at 5120x1440 on the RTX 5070 Ti):

| Track | What | Cost / result |
| --- | --- | --- |
| A trees | T2 bluff field and crown shell (canola and canopy keep out); T3 real aspens in the edge band within 350 m, the shell steps back and keeps a shrub skirt; T5 gust silvering and bluff shadows on the canola | trees 0.5 ms near a bluff; bluff/sky value 0.17 (photo 0.10) |
| B wind | one wind: a clock (integrated travel, no teleporting gusts), height profile and veer, four Kaimal gust bands; turbines read hub wind (6.7 m/s, 6.8 rpm), trees sample at 0.7 H, clouds drift at the cloud-level wind | canola compute 0.13 ms |
| C sky | Hillaire LUT atmosphere and aerial perspective (replaces Preetham and fog); volumetric cumulus at half resolution; cloud shadows from the same weather map | near-bluff view 8.8 -> 5.3 ms; clouds 2.3 ms in a sky-heavy view |
| F ditch grass | Tsushima blades in tufts on the verge, one wind | 0.46 ms at G1 |
| D cars | traffic field (no overlaps, any t), 8 kinds incl. semis and B-trains, wheels, shadows, clearcoat and glints; the four-lane divided highway with a grass median and a passing lane | 0.3 ms |
| Land cover | a July crop patchwork on the survey grid (canola, wheat, durum, lentils, peas, flax, pasture; shell-only for non-canola), sloughs with reeds and open water, farmyards (shelterbelts, bins, quonset, house, shed), gravel grid roads on the section lines, cereal heads near the camera, a power line along the highway | G2 5.6 ms |

Whole frame: G1 (car window) 4.7 ms, divided highway from 12 m 3.7 ms, near a bluff 5.6 ms, sky-heavy 4.7 ms. Golden shots byte-identical on repeat
(`fields.determinism`) after every system.

**Open AUTO decisions worth Matt's eye** (all in `docs/DECISIONS.md`): `skyGain` 3 (sky tuned to the photos'
horizon brightness), cloud drift at the physical wind (his live `cloudSpeed` 31 was ~4x; use `cloudWindScale`),
gust bands stretched 4:1 along the wind (the far canopy now shows streaks, not blobs), the divided highway's 30 m median (UNVERIFIED width), `lighting` 0.67 limits cloud-shadow contrast.

**Note on Matt's live session:** his saved URL still carries old params (`sunElevation` 0.3, `cloudScale` 1100,
`bluffValue` 0.38). New params take their defaults; "reset params" in the panel shows the run's defaults.

**Loop:** hot reload ~1.1 s (compile 0.82 s, 602 KB WGSL over 25 materials; the aspen vertex shaders are 117 KB,
mostly the inlined four-band wind). Making `windAt` an Fn layout with its uniforms passed as parameters is the next
cut if it grows. The far canopy now closes in under a flying camera (no more bare disk).

**Next, in order:** a legume plant kind for near peas and lentils, canola pixel
cost (E), trees T4 near tier and T5 light (crown normals, gust silvering, bluff shadows), cloud lighting at low sun
and the grade layer, then the backlog (sloughs, parcels, power poles, grain bins).
