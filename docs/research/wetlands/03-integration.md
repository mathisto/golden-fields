# Wetlands and roadside flowers: how they plug into the code (2026-12-02)

Read-only study of `src/slough.js`, `ditchgrass.js`, `birds.js`, `road.js`, `world.js`, `hot.js`. No source was edited.
Two additions: (1) waterfowl on the sloughs, (2) July roadside flowers in the highway ditches. Species, counts,
colors and wingbeat rates below are placeholders for the biology notes; this file is only about the code.

## 1. Sloughs and waterfowl

### What the CPU knows today
- `listSloughs(p, x, z, range, out)` (`slough.js:43-54`) fills `out` with records `{cx, cz, R, aspect, rot, id}`
  (`sloughCellCpu`, `:26-41`): at most one slough per 350 m cell (`p.sloughCell`, `state.js:129`), R 15-55 m,
  aspect 1-1.8, a rotation, and a stable `id` (hash; seeds the outline noise). Records are world-stable.
- `createSloughs().follow` (`:180-197`) refreshes `sloughs.list` (range 5000 m, re-snapped every 200 m of camera
  travel) and writes the GPU records. The list is already exposed on the world (`world.js:427`; `bridge.status`
  prints the first three). `world.js:399` runs sloughs before `:407` birds, so the bird system can read the list in
  the same frame. It is one array mutated in place: do not keep a copy.
- The outline is `edgeCpu(id, th)` (`:42`, not exported: export it, or add a `sloughSdCpu`). Local coordinates as in
  `cellFn` (`:72-79`): rotate by `-rot`, `lx = dx/(R*aspect)`, `lz = dz/R`, `ell = hypot(lx, lz)`,
  `th = atan2(lz, lx)`, `sd = (ell - edge(id, th)) * R` (negative inside the reed ring's outer edge).
- Open water vs reed: the mesh calls it water where `din = (1 - f) * edge * R > p.sloughReed` (`:139-141`; default
  5 m, `state.js:131`), that is `sd < -sloughReed`. Caveat: `din` is in z-scale meters, so along the long axis the
  reed ring is `aspect` times wider than `sloughReed`. For birds, "open water with margin" is
  `ell < edge - (sloughReed + 1.5) / R`. A slough with R under ~20 m has almost no open water (R 15, reed 5: ~10 m pool).
- Water height: there is no single level. Each disk vertex sits at `groundH(xz) + 0.15` (`:145`), so the surface follows
  the terrain. The CPU twin is `groundYcpu(p, x, z) + 0.15` (`road.js:55`; sloughs keep at least
  `R*aspect + fieldEdge + 10` from the road, `:37`, so the road prism never touches them). The disk is piecewise
  between 8 rings by 64 sectors (`:110-125`), so the error against that formula is a few cm. Put birds at `+0.02`
  above it so the hull draws over the water; the part below is hidden by the depth test for free.

### How the water is drawn (for sitting on it and a wake)
- One opaque `MeshBasicNodeMaterial` disk, instanced per slough (`:130-176`), `frustumCulled = false`. Open water is a
  flat mirror: Schlick Fresnel, the cloud lookup, a sun glint (`:150-166`). No normal map, no ripple, no motion.
  Ducks will read only by their own silhouette (and no reflection unless we fake one), so a wake is worth having.
- A wake cannot go in the water shader without per-fragment duck records (a loop in the most expensive fragment,
  284 ms compile already, `HARNESS.md:225`). Better: a second transparent mesh in the bird group that reuses the same
  storage buffers and draws a flat chevron plus a faint ring at the duck's xz, +0.03 above the water, fading with speed
  and with the pixel clamp. Same family as the wire ribbons in `roadside.js` (opacity is the true coverage).

### What `birds.js` needs for a swimming kind
Facts about the template: one geometry, planar (y is a tag: 0 body and tail, 1 tail notch, 2 wing; `:37-57`), shaped in
the vertex stage from records `r0 = (x, y, z, span)`, `r1 = (forward xyz, roll)`, `r2 = (inner angle, outer angle,
kind, fold)` (`:68-71`); `MAXB = 1024` shared by all kinds (`:17`); a kind chain of `select`s (`:74-78`); per-kind
colors in one fragment (`:106-127`); the pixel clamp (`:85-89`: span grows so it never drops under 1.5 px, opacity
`vA = px/1.5` below that). `put()` (`:141`) writes a record and updates `stats.near[k]`.
- **Kind.** `KIND` gets entries 4+ (mallard; a diver or coot if the notes want them; `:21-26`). Add `isDuck` to the
  select chain and a per-kind body-width scale: today the body half-width is a fixed `SB = 0.035` of the span (`:27`),
  so a 0.9 m mallard would be 6 cm wide. A `wide` factor (about 3.5) on x of tag 0 and 1 verts fixes it.
- **Hull.** The template is flat, and a swimming bird seen from a car window at 1.4 m over water is nearly edge-on: a
  flat diamond vanishes. Add a few triangles with tags 3 (dorsal ridge up, keel down) and 4 (neck and head raised) that
  collapse to a point for other kinds (the same trick as the swallow fork, `:101`). Keep the wing tags: a swimmer uses
  `fold = 1` (`:96-100`: wing segments shrink to 60 % and 25 %, swept back) and angles 0, so the folded wing lies on
  the back with the existing math.
- **Records for a swimmer.** Closed form, no agents. Per slough, from `id` and the seed: a group of 1-9 (pairs, a
  brood, a raft). Each bird drifts on a Lissajous curve in the slough's local ellipse, clamped by the margin above,
  rotated by `rot`; speed 0.1-0.4 m/s; heading from the derivative (the `sines()` helper, `:60-64`, returns position,
  velocity and acceleration); roll 0; `y = groundYcpu + 0.17`. Dabbling (tail up) is UNVERIFIED and deferred.
- **Colors.** One more branch in the fragment (`:112-125`): drake mallard (green head, white ring, chestnut breast,
  gray flanks), hen (mottled brown). `belly` is irrelevant for swimmers.
- **Counts.** Within 400 m of the camera there are a handful of sloughs, so under 100 records. CPU a few hundredths
  of a ms; GPU nothing. The 1024 cap is not a concern (blackbird flocks use hundreds).
- **Flyers between sloughs.** Reuse the flight template, no new geometry. Closed form per pair of neighbors in the list
  (stable hash pairs): a racetrack ellipse through both centers, period 60-120 s, `y = ground + 8..25`, flocks of 4-12
  using the blackbird delayed-leader trick (`:234-262`), bank from `bank()` (`:153`), wingbeat from the gate pattern of
  the swallows and gulls (`:211-216`, `:325-327`). Duck wingbeat rate is for the biology note.
- **Plumbing.** `birds.follow(camera, p, t)` takes the list: `world.js:407` becomes
  `birds.follow(camera, lastParams, lastT, sloughs.list)`. `createBirds(u)` (`world.js:196`) is unchanged, so hot reload
  is unchanged. Add `stats.ducks` and `stats.nearDuck` (`bridge.js:266` copies `birds.stats`).
- **Night.** Reuse `out = sm(-6, -2, sunElevation)` (`:166`) so ducks fade out after dark.

## 2. Ditch grass and flowers

### How `ditchgrass.js` places things
- One instanced mesh, `mesh.count = NA * NX * 4 = 85,928` instances (`:21-23`, `:107`), 7 blades per instance, 10
  verts per blade (`:23-25`): 70 verts per instance, about 6.0 M vertices submitted per frame. `follow` only moves
  `u.grassZ0` (`:109-111`): a 0.3 m grid snapped to the camera, 140 m long. There is no CPU record at all.
- Instance to tuft: `ia` along the road, `ix` across; `vg = ix / NX` is the verge (0/1 outer left/right, 2/3 the
  median sides, `:32-34`); `k` is the column; `cz` a world-stable row; `hk(salt)` hashes per tuft (`:38`), `hb(salt)`
  per blade (`:61`). Tuft position: `z = (cz + hk1) * 0.3`, `dAbs = gravelEnd + 0.3 + (k + hk2) * 0.3`, so tufts span
  6.8 to 20.6 m from the carriageway center (`road.js:21`: gravelEnd 6.5, ditchStart 10.5, ditchEnd 12.5, backTop 17),
  clipped at the ragged canola edge (`:46`, fieldEdge 19). `wet` (`:54`) is 1 in the ditch bottom, 0 on the shoulder
  and the backslope top. Ditch depth is `p.ditchDepth` 0.6 m (`state.js:94`); ground height from `groundH` (`:43`),
  the road prism on the GPU (`road.js:84-107`).
- LOD: `keep` is 1, 1/2, 1/4, 1/8 at 15, 30, 50 m, dead beyond 70 m (`:49-52`); a dead tuft goes to `y = -10000`
  (`:81`). The branch is per vertex, so dead instances still pay vertex ALU: all 6 M vertices run the shader; only
  rasterization is saved.
- Blade: height `tall` 0.3-0.75 m, times 1.35 in the wet strip (`:65`); lean; one `windAt(u, xz, {h: 0.5})` per vertex
  (`:69`); bend and flutter (`:70-73`); width tapers with a screen minimum `pxW` (`:78-79`). Fragment (`:87-94`):
  green to straw by height and `hb(3)`, `shade(..., translucent 0.35)`; opaque, double sided.
- Cost on record: 0.46 ms at G1 (`ROADMAP.md:91`); compile 384 ms, the third slowest material in the serial
  measurement (`HARNESS.md:225`); about 100 ms of any material is fixed pipeline cost. A system-only edit reloads in
  100-130 ms; a `light.js` edit recompiles everything in ~1.6 s.

### Where flowers go, and the trade-off
**Option A: a branch inside the grass material.** Tag blade 0 of a flowering tuft as a stem (sweet clover 0.9-1.8 m;
alfalfa 0.5-0.8; bergamot 0.6-1.0), stiffer lean, widen its top segments into a head (`t > 0.7`), and color the head
by a species varying in the fragment. No new draw; reuses the ground sample, wind and lean. But (a) the extra ALU hits
all 6 M vertices, (b) LOD would kill most flowering tufts by 50 m, yet flowers are what reads at 50-150 m, so they need
their own `keep` and the six other blades must be masked per blade, (c) the grass material grows (384 ms compile and
up), and (d) every flower edit rebuilds the grass.
**Option B: a new material in `src/ditchflowers.js` (recommended).** Its own sparse grid (0.7 m cells, about 10-15 k
instances over 140 m, both verges), one stem of 5 segments plus a head, about 150 k verts. Own LOD (flowering tufts
survive to 150 m, thinned by rank, heads pixel-clamped like `pxW`). Costs: one more pipeline (+100-200 ms on a full
reload, 0 on a grass edit; a flower edit reloads in ~100-130 ms without touching the grass) and about 40 lines of
placement copied from `ditchgrass.js:32-54`. Better: export a small `vergeCell(u, ia, ix)` from `ditchgrass.js`
returning `{xz, dAbs, wet, inVerge, hk}` so the two cannot drift. Overdraw is negligible: thin stems, small heads.

### Patchiness (cheap)
No `gnoiseNode` for patches: it would run per vertex. Use value noise from two `hash` lookups on `cz >> 7` (38 m
blocks), lerped, plus a second pair across `dAbs`. Species by zone, to be confirmed by the botany note: sweet clover on
the backslope and top (dAbs 12-18), the tallest, in bands tens of meters long; alfalfa near the gravel; bergamot in
rare dry patches; yellow vs white sweet clover per patch. The wet strip stays grassy, so flowers thin there.

## 3. Proposed outlines

### A. Waterfowl (`src/birds.js`; split a module only if it passes ~120 lines)
- **Data.** `sloughs.list` plus `p.sloughReed`. Per slough from `hash(id, seed)`: none for R < 20 m, else 0-9 swimmers
  (odds rise with R), 0-1 brood; some sloughs empty. Flyers from consecutive list pairs, 0-1 flock per pair, 4-12 birds.
- **Plugs in.** A `waterfowl` block after the gulls (`birds.js:332`) using `put()` with new kinds; export
  `edgeCpu`/a `sloughWaterCpu` from `slough.js`; hull triangles in the template; wake mesh in the group, same storage
  buffers, `renderOrder 1`.
- **Params.** `state.js` and `panel.js:95` area: `waterfowl` 0/1, `waterfowlDensity` 0-2, `wake` 0/1.
- **View.** `W1` in `cameras.js` beside B1 (`:31`): 60-90 m from a slough with R of 35 m or more, eye 1.5 m, pitch -2,
  t about 120, `set: { plantLayout: 3, road: 1, sunElevation: 35 }`. Find the slough from `fields.status().sloughs` or
  from `stats.nearDuck`. Sloughs sit at least `R*aspect + 29 m` from the road (`slough.js:37`), so a big one is 80-150 m
  out; a camera standing off the highway may be easier than one on it. `W2`: a flock crossing over the canola.
- **Cost.** CPU +0.05-0.1 ms (under 100 records, closed form); GPU unmeasurable (10-25 px blobs, a small wake); one
  new pipeline (the wake, ~100 ms) that rebuilds only when `birds.js` changes.

### B. Roadside flowers (`src/ditchflowers.js`, registered like the grass at `world.js:185, 205, 396, 420`)
- **Data.** None on the CPU; a closed form on a 0.7 m grid. Per tuft: `flower = hk(9) < share * patch(cz, dAbs)`,
  species by zone, height by species with a hash scatter, head color from a three-entry palette (`palette.js`) with a
  per-head hue wobble.
- **Plugs in.** `hot(createDitchFlowers, D, () => createDitchFlowers(u, H))` like `world.js:185`; `follow(camera)` sets
  its own row origin (a `u.flowerZ0` beside `u.grassZ0`, `world.js:93`); `apply(p)` toggles. Wind: one `windAt` at
  `h: 1.0` per stem vertex, bending from the base like the grass (`ditchgrass.js:70-73`), so flowers and grass move
  together. Add to the release list at `world.js:420`.
- **Params.** `roadFlowers` 0/1, `flowerShare` 0-1 (default about 0.12 of tufts, patch-gated), `flowerHeight` scale.
- **View.** `F2`: from the shoulder, like G6 (`cameras.js:20`, `x 25.3, z 0`) but quartering across at yaw about -35,
  eye 1.2 m, pitch 0, t 0, `set: { plantLayout: 3, road: 1 }`. `F3`: 150 m back, to check the bands read as yellow and
  white stripes at distance.
- **Cost.** GPU +0.03-0.08 ms at G1 (an estimate: 10-15 k instances, 150 k verts, a few thousand heads on screen);
  compile +100-200 ms once; CPU 0. Measure with `fields.metrics` at G1 and F2. Option A would put +0.1-0.2 ms of vertex
  ALU on all 6 M grass vertices and recompile the grass on every flower edit, so we do not recommend it.

### Order of work
1. Flowers first: no dependencies, one new file, no new geometry design, view F2.
2. Waterfowl: export the slough helper, one swimmer kind with the hull, view W1, then the wake, then flyers.
Each step is its own commit (project rule), authored as Matt, no attribution line.
