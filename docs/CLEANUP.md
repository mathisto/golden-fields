# Code cleanup plan (2026-12-04)

**TL;DR.** Matt paused feature work on 2026-12-04 to look hard at the code. Four read-only audits (ground and
placement, vegetation, core and harness, movers and fauna) covered all of `src/` (21.3k lines, 77 files). Verdict:
no rewrite. The design (one shared field sampled by every system, hot reload, deterministic shots, the compaction)
holds up. The cost sits in one bug class, **the same fact written in two or more places**: CPU/GPU twins,
near/far siblings, hand-listed cache keys, `?? default` copies of state.js and colors copied between files. It has
already shipped real drift (below). Plan: make the harness trustworthy first, then delete for free, then give each
shared fact one home, then the structural splits.

**Status (2026-12-04, end of day): all four phases done.** `src/` went 21.3k -> 20.4k lines; every structural and
comment step is pixel-identical (`regress` pass, trusted), and the behavior fixes are their own commits. Phase 0
2414dc7 (T2 open); Phase 1 306f8be, 48d2d88 (dust overflow); `farTrees = 0` deleted 9032aeb; Phase 2 keys and edge
noise, f9ee6b5 (woods rule, centerline, road curve, ride eye), a4aac03 (plant rules, crop facts, colors, photocell),
57a61b4 (the rail splits a field, rim-crossed fields get no machines or hay, last stale keys); Phase 3 8409b52
(world.js, skystate.js, terrain.js), 2a786dd (farmyards split, machinery, hay), a7f3f5a (long functions), f084f01
(landcover and slough splits), 3a5615a and 5ee7469 (instanced.js, shading.js); Phase 4 c8cd265.

**Left, each small and filed here.**
- T2: run-to-run nondeterminism (below). `regress` classes it as `noise`; a lone flag (once max 24 on town, once max
  13 on yardFar) passes on re-run.
- Grid-road distances that mean one thing with two values: the ditch's outer edge is 11 in the shell and far tufts
  but 11.3 in forage's blades; the crop edge is 10 for canola and the shell hole but 10.5 for the near plants
  (`grid.js` names them all). Unifying changes pixels: Matt's call which wins.
- The road-curve slope (`roadCurve * 2pi / ...`) is written in `road.js`, cars.js `vehicleSources` and `createCars`.
- yardkit.js `kinds[name]` still exposes `a0..a2` because farmyards.js uploads through them; store the `records` on
  the kind and use `upload()`.
- ditchgrass.js and ditchflowers.js share a road-space grid (`tuft`, `hk`) that `squareGrid` does not cover; one
  helper for the two of them.
- `CROP_H.cereal` 0.85 and insects.js's 0.95 cereal height are different facts today (insects fly above the heads);
  check whether insects should read CROP_H plus a margin.
- The `dust.js` bug below is fixed (48d2d88).

**Process.** Before any refactor: full page reload, `fields.regress('save')`; after it, full reload,
`fields.regress()` must say `pass`. Commit each step on its own. Reload by `location.reload()` and wait ~20 s; edit
files with tools that write in place (`sed -i` swaps the file and Vite's watcher can miss it).

**The check.** `fields.regress()` (c1f1a5d): 20 views from DEFAULTS, ~10 s, `pass` or the views that changed. A
2-level shift in one color is caught. `noise` = at most 0.1% of pixels and 12 levels (see T2); a single `CHANGED`
on the train view was flaky once, so re-run a lone flag with `regress(undefined, { only: [...] })` before believing it.

## Phase 0: trust the loop (do first)

| # | What | Evidence | Fix | Size |
| --- | --- | --- | --- | --- |
| T1 | Tree shadow map keeps the old casters after `fartrees.js` hot-reloads: silently wrong before/after shots (hit 2026-12-04) | `treeshadow.js:179` keys on `src.version`, not the object; a new farTrees reaches the same version at a still camera | in `update()`: `if (src !== lastSrc) { lastSrc = src; key = '' }` | S |
| T2 | Same shot differs run to run: a few hundred ditch-grass pixels, 1-4 levels (Midday, GoldenHour, G1, the road views) | 8 shots in a row, live loop held: up to 8 hashes. Ruled out: compaction (bypassed, and a ping-pong scan: still varies), the live loop, wall clock, `Math.random`, atomics (none in src), `shade()` and the color (a constant color still varies), the wind bend. So the blade *coverage* varies, not its color. `ditchGrass: 0` leaves 6 px. Not only grass: town, belt, birds, cattle and slough also drift 1-250 px run to run, and town once hit max 24 (a lone `CHANGED`) on unchanged code | Unknown, time-boxed; `regress` classes it as `noise`. Next suspects: `vGrassN` written only inside `If(alive)` (an uninitialized varying), `groundH` precision, MSAA 4x resolve (`grade.js get(w, h, 4)`) | ? |
| T3 | `rail.js` keeps the old ground after a `road.js` edit | it takes `H` (`makeGround`) as an argument but imports neither road.js nor treeshadow.js, so hot() reuses it | make the ground a hot object in `D` | S |
| T4 | `DT` exists only because `u.treeSun` closes over module locals; a treeshadow.js edit rebuilds canopy, forage, tufts, trees | `treeshadow.js:103-114` vs its terrain half (`u.tsRT ??=`, survives reload) | `u.treeRT ??=`, `u.treeTex ??=`, `u.treeOrigin ??=`; delete `DT` | S |
| T5 | Editing a DEFAULT in state.js does nothing on hot reload (only missing keys are filled) | `state.js:320-322`; `regress` uses DEFAULTS directly, `shot()` does not | adopt a changed default where the param still equals the old one | S |
| T6 | `regress` speed and trust | uploads and server-diffs every PNG; reload is manual | compare `pixelSha256` in the page, upload only mismatches; a `/__fields/reload` endpoint so it reloads itself | M |

## Phase 1: free deletions (pixel-identical, all S)

- **`?? default` on params state.js always defines: 73 sites**, 9 contradicting DEFAULTS (checked:
  `world.js:464` `mesopic ?? 0` vs 0.6, `:485` `duskBlue ?? 0` vs 1, `:494` `adaptation ?? 0` vs 0.8, `:500`
  `landDusk ?? 0` vs 1.1; also `storms ?? 0.6`, `dust windSpeed ?? 2`, `boids ?? 0`, `roadFlowers ?? 1` vs 0).
- **Dead uniforms and duplicate creators:** `u.plantCols`, `u.poleZ0` (never read), `u.poolGain` (constant 1),
  `u.sunElevationDeg` (= `u.sunElevation`); `cutRect/cutProg/baleRect/baleProg` created in hay.js and world.js,
  `camGround` in sky.js and world.js; ~21 `u.<param> ??=` lines in 13 files that world.js's param loop already made.
  Single-file frame uniforms (`cerealNX`, `forageNX`, `legumeNX`, `grassNA`, ...) become local consts.
- **Dead exports, imports, no-ops:** listed per file in the audits (e.g. `road.js roadDist`, `valleyCpu().wall`,
  `trains.js export { min, clamp, vec2 }`, `light.js export { abs }`, `hay.js CUTTER`, five unused kits.js
  archetypes, `rail.js:156` select with identical branches, `rail.js:63 .mul(0)`, `treeshadow.js` duplicated camera
  block :177/:199, double imports in world.js, sky.js, cereal.js, canopy.js).
- **Copies of one helper:** `h01`/`hash01` x9 (= `hash2(c, a, b) / 2^32`), the CPU smoothstep x11, `U32` x20,
  `mix32`/`toUnit`/`ribbon`/`stripIndex`/`quadIndex`/`templateGeometry` verbatim in canola.js and trees.js, the
  strip-index loop x11. One home each in `noise.js` and a small `geom.js`.

## Phase 2: one home per shared fact (the bug class)

Real drift this class has already shipped:
- **Hand-listed cache keys miss inputs** (all three CPU-side audits found it): `slough.js:429`, `bluffmesh.js:146`,
  `crossings.js:175`, `shelterbelts.js:188`, `nightlights.js:113` and the fauna keys omit valley, rail, gridRoads or
  terrain params their placement reads, so after a slider change sloughs, ducks, cattle, belts and lamps stay stale
  until the camera moves a cell. Fix: export each CPU function's input keys next to it (as `FIELD_KEYS` does) or one
  per-frame params signature; `TP` in treeshadow.js is the terrain list to move to road.js.
- **Plant exclusions drifted:** cereal, legumes, forage and far tufts use an ungated `gridDist > 10.5` (a bare
  strip with gridRoads off, and in coulee crossings) and cereal, legumes and far tufts skip the swale. Fix: one
  `plantsMayStand(u, xz)` in landcover.js, and named grid-road widths (today 4.5, 4.9, 9, 10, 10.5, 11, 11.3, 14, 16).
- **Field tint:** forage and far tufts apply one of the shell's two tint factors, so their blades differ from the
  shell under them by up to 6% per field. Fix: `fieldTint(f)`.
- **Valley woods:** two placement rules (aspens vs clumps: mask 0.5 vs 0.55, road `fieldEdge` vs 22, grid 14 vs 16,
  heights 9+4h vs 9+5r) and the crown-base table twice in fartrees.js (`CB` array vs the shader `select` chain).
- **Named constants missing:** crop codes (only WHEAT, PASTURE, NATIVE, WOODS named; ~75 bare `N.5` thresholds), crop
  heights in three tables (canopy `cropH`, forage `sheet`, fartufts roots), colors copied by hand between near and far
  systems (`0x4c6e2a`, `0x55702f`, `0xb0a468` = `STRAW_AXIS[0]`, `0x56682f` lawn, `0xc8bd80`), hay inset 12 in
  landcover.js and hay.js, the valley centerline copied into lakes.js ("keep in step"), bluff and slough edge noise in
  3-4 copies each, the road-curve 30 m baked into `valley.js:95` (yards can stand in the road coulee at roadCurve > 30).

## Phase 3: structure (pixel-identical moves, M-L)

- `world.js`: a `SYSTEMS` table (create, add, dispose, expose; the six implicit ordering rules as comments), the CPU
  sky/light state (`apply`, `sunTints`, `twilightAdapt`, 160 lines) to `skystate.js`, the terrain material to
  `terrain.js`. Shrinks it by ~250 lines and stops world.js edits rebuilding the ground shader.
- Splits along real seams: `farmyards.js` (kit shader / ground shadow / placement), `landcover.js` (tracks.js,
  yards.js), `slough.js` (sloughmesh.js, as bluff/bluffmesh), `boids.js` (measurement to boids-bars.js), `clouds.js`
  storm impostor (only when storms come back on).
- Shared plumbing where 3+ copies match: instanced records and mesh adoption (~30 files), the camera-following blade
  grid (cereal, legumes, forage, cattails, ditch), pixel-footprint LOD (9), face normals (14), billboard glow (3).
- Long single functions: canopy.js colorNode (215 lines), fartrees.js colorNode and follow (190, 180), hay.js plan and
  follow clones, machinery `machinesAround` (five copies of one loop), cars.js follow (two chain writers).

## Phase 4: comments

Keep the rule and why it holds; move incident narration and ticket ids (jq-a0, jl-a5f, "it read as...") to commit
messages, which already carry them. Wrap the ~130 lines over 200 characters, except data rows (GOLDEN, kits table).

## Behavior bugs found (fix as fixes, not refactors: they change pixels)

- `dust.js:145-148` sorts plumes far to near, then keeps the first `MAXS`: on overflow it drops the nearest.
- `cars.js rideCam` re-implements `vehicleEyes` and skips its heading slope: the two eyes differ on curves.
- The plant exclusions, field tint and woods rules above.
- Unverified: `fieldAtCpu` is per field (at its center), the GPU field per point, so hay or machines may stand on a
  valley wall or rail strip a field straddles.

## Decided (Matt, 2026-12-04)

1. Delete the `farTrees = 0` mode (six files, uncoordinated factors).
2. Move incident narration out of the code into commit messages (Phase 4).
3. Behavior fixes are part of this pass. Work through every phase.

## Leave alone (all four audits agree these are the design working)

hot.js, compact.js and cull.js, the shot and grade paths, panel.js rows (all keys and ranges check out), near/far/shell
versions of one crop (only their shared constants drift), the worklet mixer's no-imports rule, kits.js as a catalogue,
the separate GPU hash families (changing one breaks every golden), and the CPU/GPU twins checked and found in step:
wind, harvest, swale, road ground, noise.
