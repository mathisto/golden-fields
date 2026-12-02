# Cattle: integration study (lane 3)

Read-only study of how a new `src/cattle.js` plugs into the engine. Line numbers are from the tree at commit e8e19c4.
Nothing here edits source. Herd behavior, anatomy and breed colors belong to other lanes; this one is plumbing.

## 1. What birds.js and machinery.js do (and what to copy)

**Records.** Birds keep three `attributeArray(MAXB, 'vec4')` (`birds.js:68`), read in the shader as
`storage(a.value, 'vec4', MAXB).toReadOnly().element(instanceIndex)` (`:69`). The layout is documented at `:70`:
`(x, y, z, span)`, `(forward xyz, roll)`, `(wing angles, kind, fold)`. Machinery does the same with five vec4 for box
parts (`machinery.js:64-65`) and two for wheels (`:105-106`). One mesh, `mesh.count = n` per frame (`birds.js:335`,
`machinery.js:368`), `frustumCulled = false` (`birds.js:131`), `count = 0` at build (`:132`).

**Writing.** `follow()` grabs the typed arrays once per frame (`birds.js:162`, `machinery.js:225`), a `put()` writes at
`i = n * 4` and bails at the cap (`birds.js:141-151`), then every array gets `value.needsUpdate = true`
(`birds.js:334`, `machinery.js:367`). Nothing is allocated per frame.

**Placing with a basis.** `machinery.js:51-59` `basis(hx, hz, climb, bank)` returns `{R, U, F}` (right = up x
forward). `part()` (`:135-144`) offsets in the machine frame and writes the part's own `R` and `U`; the shader
rebuilds forward as `cross(R, U)` (`:79`). Birds instead store forward plus roll and rebuild the frame in the shader
(`birds.js:80-83`). For cattle we copy the birds layout: a cow stays upright, so heading plus a small pitch and roll
from the slope is enough, and it costs fewer vec4 per animal than machinery's five-vec4 parts.

**Pixel clamp.** World size of a pixel at the instance is `wpp = dist * 2 / (proj[1][1] * screenSize.y)`
(`birds.js:85-86`, `machinery.js:70-71`). Birds grow the whole animal to at least 1.5 px and cut opacity by true
coverage (`birds.js:87-89`, `:105`, `:128`). Machinery floors each part size at `1.1 * wpp` (`:72`), opaque. For cattle
copy the machinery form: scale = `max(1, 1.1 * wpp / bodyWidth)`. A cow is 2.4 m long and 0.6 m wide; one pixel at
5120x1440 is roughly 0.5 m per km of distance, so the clamp only matters past ~3 km. A 2500 m range is plenty.

**Shaded color.** Both build flat normals with `normalize(cross(dFdx(p), dFdy(p)))` flipped to face the camera
(`birds.js:107-110`, `machinery.js:83-85`), pick colors with `step`/`select` (no branches), and return
`shade(u, col, N, p)` (`birds.js:126`, `machinery.js:98`). Per-kind constants are baked as `float(...)` selects
(`birds.js:74-78`). Copy all of it. Do not copy `transparent: true, depthWrite: false` (`birds.js:72`): cattle are
opaque, which also avoids sorting and overdraw.

**Deterministic field, not agents.** Birds hash a world-anchored cell to a count and a closed-form orbit
(`birds.js:29-33` `h01`, `:171-192`); machinery turns a field hash into a coverage schedule `f(t)` (`:34-47`,
`:247-248`). Both keep no per-frame state beyond `stats`. Cattle follow suit: a herd is a function of
`(field id, seed)`, a member is `anchor(herd, t) + offset(member)`.

## 2. Finding the world around a pasture, on the CPU

**Pastures near the camera.** Same scan as machinery (`machinery.js:230-233`): quarter indices `q0..q1`, `s0..s1`
from the camera and a range, then `for (const f of fieldsOfQuarterMemo(p, qi, qj))` (`landcover.js:97-102`). The
memo is cleared by `fieldMemoFrame(p)` once per frame in `world.apply` (`world.js:263`). A field is
`{x0, z0, x1, z1, crop, edge, id, hay, ns, sub}` (`landcover.js:83-84`, `:42`). Quarters are `Q = 805` (`:12`); a field
is a whole quarter or a half (`:79-85`), so rectangles are 805 x 805 or 805 x 402.5.

**Grazed pasture vs hayland.** `f.crop === PASTURE` (6, `landcover.js:60`) and `f.hay === HAY.pasture` (0, `:61`;
the hash gives 35% of forage fields, `:63-65`). Hay fields (standing, windrows, baled) host the windrowers, balers
and hawks (`machinery.js:260-308`, `birds.js:267-332`), so cattle graze only `HAY.pasture`. `fieldAtCpu` overwrites
`crop` for valley walls and the rail strip (`landcover.js:39-41`), so valley woods and native grass are never
`PASTURE`: no cattle on coulee walls unless we add native range deliberately later.

**Fences, so animals stay inside the wire.** `roadside.js:167-170` fences every `PASTURE` field when
`hay === HAY.pasture` (hayland only 60% of the time). Corners are the rectangle inset by `INSET = 2.5` (`:24`), or
12 m on a side that lies on a grid road (`ins`, `:175-177`, tested at the side's midpoint). A side along Highway 1
follows the right-of-way edge: `roadCenterXcpu + sign * (roadOff + p.fieldEdge + 2)` (`:179-180`). Posts are
suppressed within 9 m of a grid road (`:199`) and near the highway on east-west sides (`:196`). So the walkable box
is the field rectangle inset by 12 m plus a margin on every side (14 m), and on a highway side by the same
`roadOff + p.fieldEdge + 40` test used at `:184` plus a margin. That also keeps them off the gravel. The surest way to
agree with the wire is to export a `fenceBox(p, f)` from `roadside.js` (the corner array `c` at `:177`) and have both
modules call it.

**Water.** `listSloughs(p, x, z, range, out)` (`slough.js:43-54`) returns `{cx, cz, R, aspect, rot, id}` for sloughs
within `range`; `sloughCellCpu` (`:26-41`) is the deterministic cell. Sloughs are rotated ellipses with radii
`R * aspect` and `R`, edge noise 1 +/- 0.18 (`:42`, `:33-36`), with a reed ring of `p.sloughReed` m (default 5).
Two gaps: `edgeCpu` is not exported, and there is no CPU `sloughSD(p, x, z)` (the bluff one exists,
`bluff.js:43-59`). Propose exporting `edgeCpu` and adding `sloughSDcpu(p, x, z)` next to `listSloughs`, a ten-line
twin of `bluffSDcpu`. Cattle use it three ways: herds mill at a slough edge as the drinking spot; no animal stands
within `reed + 3` m of open water (reject by `sloughSDcpu < sloughReed + 3`); midday loafing. Memoize the
`listSloughs` call per snapped camera cell, as `slough.js:181-186` does (200 m snap). Do not reuse `world.sloughs.list`:
it is rebuilt on its own snap and carries no field mapping.

**Shade.** Aspen bluffs: `listBluffs(p, x, z, range, out)` (`bluff.js:62-73`) gives `{cx, cz, R, aspect, rot, H}`;
`bluffSDcpu(p, x, z)` (`:43-59`) gives signed distance in m. Herds go to a bluff edge at midday (target: the point on
the outline toward the shade side, away from the sun, 4-8 m outside it; the shadow reaches `H / tan(sunElevation)`, the
same expression `world.js:247` uses for `bluffShadowLen`). Shelterbelts: `beltsAt(p, cx, cz, R)`
(`shelterbelts.js:39-100`) returns `{ew, c, a0, a1, sp, id}` lines (north-south belts `ew = 0`, at `x = c` from
`z = a0..a1`; `beltPoint(b, s)` at `:102`), height `BELT_SPECIES[sp].H` (`:31-36`). A belt on a pasture side
(`|b.c - f.x0|` or `f.x1` within ~6 m for north-south belts; `z0`/`z1` for east-west ones) is shade and a windbreak:
cattle line up on its lee side (downwind, with `windDirCpu`). `beltsAt` allocates a new array per call and scans
`(2R/Q)^2` quarters (default `R = 9000`), so call it per snapped cell with a small `R`, never per frame.

**Ground height.** `groundYcpu(p, x, z)` (`road.js:55-66`: terrain, valley, then the road prism blend) is the one CPU
height; machinery and birds call it per entity per frame (`machinery.js:253`, `birds.js:185`). For cattle, call it once
per animal within 400 m and use the herd anchor's height beyond (a herd spans under 150 m). For pitch, sample 1.2 m
ahead and behind.

## 3. Lighting, haze and what to avoid

- **Call `shade(u, color, N, worldPos)`** (`light.js:8-22`). It already applies sun, cloud shadow, sky ambient, moon,
  night fade, aerial perspective and the display knee (`:19-21`). Add no fog and no second haze. Optional args
  `{ translucent, sunMul }` exist (`:8`, `:14`); `sunMul` is the hook for a cow standing in a bluff's shadow (write the
  factor per record, about 0.35 inside the shadow band).
- **No ground or noise function in the shader.** `docs/HARNESS.md:226-228` records that per-vertex ground evaluation
  on the power line cost ~620 ms of pipeline time and moved to CPU records. Cattle y, pitch and roll come from the
  record.
- **Compile cost is per material (~100 ms each, `HARNESS.md:221-225`).** One material for the whole herd; breed,
  pose and age are data, not separate meshes. No transparency. Machinery's `If`/`Discard` (`machinery.js:94-97`) is
  for the propeller only.
- **No uniform-driven branches** in `colorNode`/`positionNode`; use `select`/`step`/`mix` as birds do
  (`birds.js:74-78`, `:112-125`). Real branches multiply compile cost (`HARNESS.md:207-208`, the road prism). Keep
  template constants as JS numbers, not uniforms, so panel drags never recompile.
- **Edits stay local.** `hot()` keys on the factory function (`hot.js:9-23`), so an edit inside `cattle.js` rebuilds
  only cattle (~100-130 ms, `HARNESS.md:211`). Do not import from `atmosphere.js` or `clouds.js` internals.
- **Flat shading** from `dFdx/dFdy` is what birds use. If a rounded body reads faceted at a 100 m view, bake vertex
  normals into the template instead, still without a per-pixel ground lookup.

## 4. Proposed module

**File** `src/cattle.js`; the header comment names `docs/research/cattle/`. Exports: `createCattle(u)` (returns
`{ group, follow, dispose, stats }`, as birds), `CATTLE` (breed table and dimensions), and a pure
`herdAt(p, f, t)` for the bridge and cameras.

**Records** (cap `MAXC = 1536`, three vec4 as in birds):
- `r0 = (x, y, z, scale)`: scale 1 adult, calves 0.45-0.6.
- `r1 = (forward x, forward y, forward z, roll)`: forward carries yaw and pitch.
- `r2 = (pose, gait phase, coat id, head)`: pose 0 stand, 1 graze, 2 walk, 3 lying; head is the head-down fraction;
  phase drives the leg swing; coat id picks black, red, Hereford or baldy plus a per-animal value tint.

The template is one low-poly cow built once as a `BufferGeometry` with `y` tags as in `birds.js:36-57` (0 body,
1 head and neck, 2 leg, 3 tail). The vertex shader poses it from `r2` (head lowers, legs fold when lying, legs swing
by phase), branch-free.

**Herd field** (hashes from an `h01` as in `birds.js:29-33`, seeded `p.seed * 101 + SALT`):
- A herd per `HAY.pasture` field when `h01(f.id | 0, 41, seed) < p.cattle`-scaled share; size from stocking rate
  (about one cow-calf pair per 3 ha, capped near 90), a few pastures resting empty.
- A daily rhythm as pure functions of `t` and `p.sunElevation` / `p.sunAzimuth`: graze at dawn and dusk, loaf in
  shade or at water at midday, lie down at night (the same kind of sun-keyed thinning as `birds.js:166`).
- Member position = a herd anchor path (slow closed-form wander clamped to the fence box and outside the slough
  exclusion) + a stable per-animal offset; gait phase from the anchor's speed so walking cattle step and standing ones
  do not.
- Per-animal rejection at the final x, z: inside `fenceBox` (2 m margin), `sloughSDcpu > sloughReed + 3`,
  `bluffSDcpu > 3`. On failure fall back to the herd anchor offset; never draw across a fence.

**follow(camera, p, t)** (same signature as `birds.follow`): `group.visible = (p.cattle ?? 1) > 0.5` (as
`birds.js:160`); scan quarters within `RANGE = 2500`; cache each herd's static layout in a `Map` keyed by `f.id` and
the seed (prune beyond 4 km), and per frame animate only animals in range. Budget: at most 1536 animals, one
`groundYcpu` per animal inside 400 m, one per herd beyond, under ~0.6 ms CPU per frame (check with
`fields.status().frame`). Spatial caches (sloughs, bluffs, belts) rebuild on a 200 m camera snap, not per frame.

**Stats** for the bridge: `{ cattle, herds, grazing, lying, watering, shaded, near: [x, y, z] | null,
nearHerd: [x, z, count] | null }`. `near` and `nearHerd` exist so views can be placed from a live status call, as
`stats.near` does for machinery (`machinery.js:255`).

**Params** (add to `src/state.js` beside `birds` at `:121`, and to `src/panel.js` beside `:79-80`):
`cattle: 1` (0 off, above 0.5 on) and `cattleDensity: 1` (herd share and size multiplier; 0 empty pastures, 2 crowded).

**View** in `src/cameras.js` (golden table, `:9-45`): `K1` at the F3 position (`cameras.js:39`, a fenced pasture
from the shoulder: `cam: { x: -48, z: -399, h: 1.5, yaw: 85, pitch: -4 }`), then `K2` at a slough and `K3` under a
bluff at midday, placed from `nearHerd`. Confirm a herd stands in the F3 quarter with `fields.status().cattle`.

**Plug-in points in `src/world.js`:**
1. import beside `createMachinery` (`:32`);
2. `const cattle = hot(createCattle, D, () => createCattle(u));` after `:196`;
3. `scene.add(cattle.group)` after `:215`;
4. `cattle.follow(camera, lastParams, lastT)` after `machines.follow` (`:405`);
5. add `cattle` to the `dispose` release list (`:416`) and the returned object (`:423`).
`apply` needs nothing: `fieldMemoFrame` already runs there (`:263`). Bridge: add
`cattle: { ...(app.world.cattle?.stats || {}) }` to `status` at `src/bridge.js:266`.

**Prerequisites in other files** (small, pure, no rendering change): export `fenceBox(p, f)` from `roadside.js`
(corners at `:177`); export `edgeCpu` and add `sloughSDcpu` in `slough.js`.

**Do not:** graze `HAY` fields (machinery owns them), run `beltsAt` or `listSloughs` per frame, put per-animal
branches in a shader, or add a material per breed.
