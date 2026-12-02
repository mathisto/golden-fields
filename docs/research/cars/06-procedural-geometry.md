# Research lane 6: procedural vehicle geometry, and drawing it fast

Scope: how we generate convincing vehicle geometry from code (crisp panel edges, wheel arches, a real greenhouse, separate
parts, small details) and how we draw 40 to 80 vehicles (up to 256 bodies) cheaply, from a 1.35 m window camera at 1 m
through 3 km. Builds on `02-procedural-vehicles.md` (dimensions, presets) and `04-car-rendering.md` (paint, glass, LOD
idea); does not redo them. Date: 2026-12-02. Code read: `src/cars.js`, `.scratch/shots/semi-y90.png`.

Evidence legend: **OPENED** = fetched or read locally this session (WebFetch returns a model-written summary of the page,
so OPENED web items are summaries, not verbatim reads). **SNIPPET** = search summary only. **UNVERIFIED** = our knowledge,
reasoning or arithmetic, no source read. Unit conversions and pixel math are ours.

## 1. Top findings

1. **The camera is 30 degrees vertical, not 60, so cars are about 2.15 times bigger on screen than lanes 2 and 4 assumed.**
   `src/state.js:52` sets `fov: 30` (OPENED, local). At 5120x1440 that is 1440 / (2 d tan 15 deg) = 2687 / d px per meter.
   A 4.7 m car is 126 px long at 100 m and 32 px at 400 m; a 0.25 m mirror is 67 px at 10 m. Every LOD distance in lanes 2
   and 4 should be roughly doubled (section 3). Detail matters out to about 30 m, not 15 m.
2. **The blobbiness is structural, not a tuning problem.** One superellipse tube per body has no creases by construction,
   glass and lamps are masks on one surface (so no greenhouse, no pillars, no inset), arches do not exist, and the pixel
   shader recovers normals with `dFdx/dFdy` (`cars.js:252`), which facets curved parts and is noisy on small triangles
   (OPENED, local). In the semi shot the trailer is a rounded slab and the cab a wedge of grey: nothing reads as a part.
3. **A part kit built once on the CPU is the right answer: a few primitives (chamfered extrude of a side profile with a
   plan taper, named-ring station loft, lathe, chamfered box, tube) composed per archetype.** Every game vehicle we could
   find is a chassis plus separate part meshes (doors, hood, wheels, extras), not one shell. GTA modding documentation
   lists `chassis`, `bonnet`, `boot`, `door_*`, `wheel_*` as separate meshes with their own LODs and an `_hi` file for the
   top LOD (SNIPPET). Houdini and Blender procedural vehicle work is also part by part, and one artist warns a whole
   vehicle as a single procedural graph gets unwieldy (SNIPPET, 80.lv). `src/machinery.js` already draws instanced box
   parts, so the pattern is in the codebase (OPENED, local).
4. **Car bodies want a named-ring station loft, not a free-form mesh.** A ring of about 10 named points (rocker, door
   bottom, shoulder, beltline, glass base, glass top, roof edge, roof center) at 25 to 30 stations, with duplicated
   vertices at creases, gives hard shoulder and beltline edges, a real inset greenhouse (glass is a ring segment, pillars
   are stations where that segment is paint), and arches (arch stations raise the lower ring points along a circle).
   About 1.5 to 3k triangles for the shell (UNVERIFIED arithmetic, section 6.4).
5. **Trucks and trailers are kits of boxes, extrudes and lathes, not lofts.** A sleeper tractor needs hood, cab, sleeper,
   roof fairing, side fairings, bumper, grille, fenders, fuel tanks, frame rails, stacks, mirrors, fifth wheel; a 53 ft
   van needs skirts, landing gear, tandem slider rails, underride guard, door hardware, tail clusters. Section 6.7 lists
   them. None of this needs CSG or SDFs.
6. **SDF meshing, subdivision and CSG are rejected for v1.** Marching cubes cannot keep sharp edges without very fine grids
   (SNIPPET); naive surface nets bevel every edge and can make non-manifold vertices (OPENED, 0fps); dual contouring keeps
   sharp edges but needs gradients and a QEF solver and is the costliest to write (OPENED, 0fps). A uniform grid also
   spends triangles on flat panels: a 53 ft van is about 215 m2 of skin, so a 5 cm grid is about 86k triangles of mostly
   coplanar quads (UNVERIFIED arithmetic). Catmull-Clark with semi-sharp creases (DeRose 1998, SNIPPET) needs an authored
   cage, and writing the cage by code is the same work as writing the loft.
7. **Crisp edges are cheap: a one-quad chamfer strip whose vertices carry the adjacent panel normals.** This is the
   "thin bevel plus face-weighted normals" workflow hard-surface artists use (SNIPPET). Panels stay flat, the strip
   interpolates between two normals, and the edge catches the sun and sky. It costs 2 vertices and 2 triangles per edge
   segment. Visible bevel width: 1.5 cm is 3 px at 10 m (section 3).
8. **Draw architecture: one mega vertex/index buffer for every variant and LOD, one `Mesh`, one material, one
   `IndirectStorageBufferAttribute`.** We already do this in `src/plant/canola.js` (nine indexed indirect draws from one
   buffer, OPENED, local). three r187's WebGPU backend loops `drawIndexedIndirect` once per offset in an array
   (`WebGPUBackend.js:2186`, OPENED, local), and requests every supported device feature, which includes
   `indirect-first-instance` (OPENED, local). So a body bucket is one indirect record (`indexCount, instanceCount,
   firstIndex, 0, firstInstance`), with the CPU writing the records each frame because it already sorts bodies by
   distance. Zero-instance records cost about nothing (UNVERIFIED).
9. **BatchedMesh and per-variant `InstancedMesh` are the wrong tools here.** WebGPU has no multi-draw-indirect, so
   r187's BatchedMesh just loops `drawIndexed` per merged run (`WebGPUBackend.js:2146`, OPENED, local), and we want our own
   storage-buffer records (paint, dirt, suspension, flags), which we already have. 100 or more separate `Mesh` objects add
   per-object JS overhead every frame (UNVERIFIED, but it is why canola uses one mesh).
10. **LODs come from the generator, not from decimation.** Each part carries a minimum LOD; LOD1 drops handles, wipers,
    grille slats and wheel nuts; LOD2 is body, glass, wheels as prisms; LOD3 is a convex hull of about 12 to 40 triangles.
    This keeps silhouettes and creases identical across LODs (Microsoft's racing LOD article says preserve silhouette and
    shading normals on glossy parts, SNIPPET) and needs no mesh simplifier. Far traffic in shipped games is a separate
    proxy with one material and one draw call: Forza Motorsport 6 coalesced low LODs this way and raised the grid from 16
    to 24 cars at no GPU cost (OPENED, GDC abstract).
11. **Articulation is nearly free on this road.** Each body is already placed by its own center on the road path with the
    tangent as yaw. For a 16 m trailer on a 2 km radius curve, a chord-versus-arc error is L^2 / 8R = 1.6 cm
    (UNVERIFIED arithmetic). A kingpin two-point rule is only needed for tight turns (grid-road corners, farm machinery).
    The current chain overlap constant (`back += Lb - 0.9`) is what makes the tractor poke into the trailer; replace it with
    hitch anchors from the archetype data (section 6.8).
12. **Highest-impact first step is not geometry code but a "garage" view**: all variants in a row at fixed LOD under neutral
    light, plus three ortho shots (side, front, plan) per variant through `window.fields`. The look depends on proportions
    tuned against `reference/` photos, so the edit-and-look loop for a standing vehicle must cost seconds.

## 2. Diagnosis of the current bodies (`src/cars.js`)

| Symptom in `semi-y90.png` | Cause in code |
|---|---|
| Cab is a wedge with a hollow dark face; no hood, fenders, bumper, mirrors | tractor is one tube with `hood` and `rake` presets (`cars.js:229-231`); everything else would have to be a mask |
| Trailer is a rounded slab with a soft nose and the cab pokes into it | superellipse `n = 9`, `halfW` taper to 0.86 at the nose, `noseH = 1`, plus chain overlap 0.9 m (`cars.js:233, 436`) |
| No chassis, tanks, stacks, landing gear, skirts, guards, fifth wheel | not representable in one tube; only wheels are separate |
| Flat, smeared shading | normals from `dFdx/dFdy` of world position (`cars.js:252`); no vertex normals exist |
| Tires are plain 22-sided cylinders with a painted rim | `wheelTemplate(22)`: no sidewall profile, no tread, no dual wheels as one object |

## 3. Screen size at 5120x1440, 30 deg vertical FOV

px per meter = 2687 / d (DERIVED from `fov: 30`; recompute if the FOV param changes). "Min feature" is the size that spans
3 px, a floor for useful triangle edges (smaller triangles waste 2x2 pixel quads, UNVERIFIED rule of thumb).

| Distance | px/m | 4.7 m car (px) | 16 m trailer (px) | 0.25 m mirror (px) | Min feature |
|---|---|---|---|---|---|
| 5 m | 537 | 2,526 | 8,600 | 134 | 0.6 cm |
| 10 m | 269 | 1,263 | 4,300 | 67 | 1.1 cm |
| 25 m | 107 | 505 | 1,720 | 27 | 2.8 cm |
| 50 m | 54 | 253 | 860 | 13 | 5.6 cm |
| 100 m | 27 | 126 | 430 | 7 | 11 cm |
| 200 m | 13.4 | 63 | 215 | 3.4 | 22 cm |
| 400 m | 6.7 | 32 | 107 | 1.7 | 45 cm |
| 800 m | 3.4 | 16 | 54 | 0.8 | 89 cm |
| 1.5 km | 1.8 | 8 | 29 | 0.4 | 1.7 m |
| 3 km | 0.9 | 4 | 14 | 0.2 | 3.3 m |

At a few meters from the road the 4 m cab is wider than the 1440 px frame, so the near pass is a macro shot: panel lines,
door hardware, mirror arms and tire tread are all visible. That sets LOD0 detail, and it is why shader-only detail (masks
on a tube) fails.

## 4. Technique comparison

Columns: edges = crisp panel edges and creases; parts = arches, greenhouse, separate parts; detail = mirrors, handles,
lamp clusters, grille; trucks = fit for tractors and trailers; load = cost to build once at load; draw = fit for instanced
drawing. Ratings are our judgment (UNVERIFIED) unless a source is cited.

| # | Technique | Edges | Parts | Detail | Trucks | Load | Draw | How others do it, source | Verdict |
|---|---|---|---|---|---|---|---|---|---|
| A | One lofted tube shaped in the vertex shader (current) | none | no | masks only | poor | none | excellent (zero buffers) | our own; no published car built this way (lane 2) | keep only as a design lesson; delete |
| B | Part kit: chamfered boxes, side-profile extrudes with plan taper, lathes, tubes | excellent | yes | yes, real geometry | excellent | ms | excellent (static mesh) | GTA and Forza vehicles are chassis plus part meshes (SNIPPET); Blender and Houdini vehicle tools are per-part (SNIPPET) | **use for trucks, trailers, all small parts** |
| C | Three-view carving: side extrude intersect plan extrude intersect front section (visual hull) | good where views meet | no concavities: no arches, no recessed glass | needs add-ons | fair | ms analytic, 100s of ms as voxels | static mesh | visual hull is the largest volume consistent with silhouettes, concavities not recovered (SNIPPET, Laurentini 1994) | **use its two-view form as the `sheet` primitive** (side profile extruded to a plan taper); not as SDF carving |
| D | Station loft with named rings, duplicated crease vertices, arch stations | excellent | yes (glass segment, pillars, arches) | partial; parts added | poor to fair | ms | excellent | box-modeled car bodies follow edge loops around arches (UNVERIFIED, common practice) | **use for car, SUV, pickup cab, van bodies** |
| E | Subdivision surface from a coarse cage, semi-sharp creases | good (semi-sharp) | via cage | via cage | poor (boxy) | 10s of ms | static mesh | DeRose 1998 creases; OpenSubdiv decrements sharpness 1.0 per level (SNIPPET) | reject: cage authoring equals loft authoring; boxes do not want smoothing |
| F | SDF scene meshed once with surface nets | rounded only | yes (subtract arches, smooth union) | yes | fair | 100s of ms per variant (UNVERIFIED) | static mesh, heavy | naive surface nets: simple, fewer verts than marching cubes, bevelled look, can be non-manifold (OPENED, 0fps) | reject for v1; reconsider for organic parts only |
| G | SDF meshed with dual contouring | sharp | yes | yes | fair | highest (QEF, Hermite data) | static mesh, heavy | best sharp-feature quality, hardest to write (OPENED, 0fps) | reject |
| H | Raymarched SDF impostors | rounded | yes | yes | fair | none | per-pixel cost; a semi can fill a third of 7.4 Mpx | iq's primitive list (round box, capsule, torus, smooth union, subtraction, rounding) is the vocabulary (OPENED, iquilezles.org, no license statement on the page, so ideas only) | reject: pixel cost scales with near-camera coverage |
| I | Mesh CSG (boolean) for arches and cutouts | exact | yes | yes | fair | slow, fragile (slivers, non-manifold) | static mesh | not researched (UNVERIFIED) | reject: arches are ring edits in D |
| J | Baked proxy or impostor for far LOD | n/a | n/a | n/a | n/a | n/a | excellent | Forza: far cars as one material and one draw (OPENED abstract); FM7: 9 farthest cars on a proxy (SNIPPET) | **our LOD3 is a 12 to 40 triangle hull, not a texture** |

Not found: a published open-source JavaScript procedural car generator (search returned configurators and GLTF physics
demos, Blender Geometry Nodes add-ons, a Unity procedural car builder, a freeCodeCamp primitives tutorial; all SNIPPET).
No Man's Sky vehicle or ship part assembly: searches returned only general procedural-generation write-ups, so we cannot
cite how it structures joints and descriptors (UNVERIFIED). The Forza Horizon and GTA V LOD triangle counts are behind
login or not published (lane 4 found the same). SCS (Euro and American Truck Simulator) says a newer truck uses about half
the triangles of its best ETS2 trucks and that LODs exist, with no numbers (SNIPPET); a third-party modding page lists
100 to 120k triangles for the exterior of a large truck LOD0 (SNIPPET, Roadcraft modding docs, not SCS). Our LOD0 tractor
at 25 to 40k triangles is a fraction of that because we only ever see it through a window, with no interior or underbody
at close range.

## 5. Per-topic notes

### 5.1 Normals and bevels

- Store normals as a vertex attribute (oct-encoded or snorm8x4; 20 to 24 bytes per vertex all in). Drop `dFdx/dFdy`.
- Policy at generation time: angle-threshold smoothing with area weighting. Edges above about 35 deg split the vertex;
  below that, normals average. The chamfer strip is the exception: its two vertex rows carry the neighboring panel
  normals, so the strip shades as a rounded edge while the panels stay flat. (The "thin one-segment bevel plus
  face-weighted normals" workflow, SNIPPET: polycount threads, runevision's automatic smooth edges post.) Large silhouette
  bevels such as the van's roof-edge radius are real geometry with smooth normals.
- Add a baked per-vertex `ao` byte at generation: darken wheel wells, under bumpers, the gap between cab and trailer,
  under-tray, and the lower 20 cm of everything (UNVERIFIED heuristic; cheap analytic rules by height and concavity).
- Reveal lines (door and hood shut lines) are narrow 1 to 2 cm recessed strips: geometry at LOD0 (a two-quad groove), a
  part-id mask at LOD1 and nothing beyond. This matches the 3 px rule: 1 cm is 3 px at 11 m.

### 5.2 Part ids and materials

One vertex attribute `part` (u8) selects the material branch in a single TSL material: paint, glass, chrome, black
plastic, rubber, bare steel, underbody, headlamp, tail lamp, amber lamp, tape, tire, rim. A small constant table gives
base color, roughness and clearcoat weight; paint reads the instance color. This replaces the position-mask regions in
`cars.js:254-282` (glass band, grille, lamp rectangles) with geometry-owned ids. Lane 4's shading recipe (clearcoat lobe
from the sky function, sun glint on glass) carries over unchanged, now gated by part id instead of masks.

### 5.3 How AAA structures vehicles (what transfers)

- Chassis plus separate bodies for doors, hood, trunk, wheels, extras; the top LOD in its own file, lower LODs in another
  (GTA, SNIPPET from modding docs, not Rockstar). Transfers as: one generator function per part group, a `minLOD` per part.
- Low LODs are proxies with one merged material and one draw call (Forza Motorsport 6, OPENED abstract; FM7 proxy for the
  9 farthest cars, SNIPPET). Transfers as: LOD2 and LOD3 use the same material and the same mega-buffer.
- Fast relative motion hides LOD changes, so switch earlier for oncoming traffic (Microsoft, SNIPPET). Spend vertex detail
  at the rear for followed cars (same article); our camera sits beside the road and sees both ends, so both ends get detail.
- Per-wheel LOD models separate from the body (GTA IV conversion docs, SNIPPET). Transfers: wheels stay a second instanced
  mesh with its own LODs.

### 5.4 Articulation, suspension, steering: what is cheap

| Feature | Cost | How |
|---|---|---|
| Wheel spin | free, exists | angle = arc length / radius in the wheel record; crossfade to blur above about 4 rev/s (lane 2) |
| Steer | free | wheel yaw = atan(wheelbase x road curvature); the road's curvature is known (`roadCurve`, `roadCurveLen`), about 0.001 rad on the highway |
| Body heave, pitch, roll | 3 floats per body, written by the CPU | pure function of arc length `s`: sum of 2 sines per axis with hashed phase; amplitudes: car 5 to 10 mm and 0.2 deg, tractor cab 10 to 20 mm, trailer 5 mm (UNVERIFIED amplitudes). Apply to body part vertices only (wheels stay on the ground) |
| Trailer on a curve | free on the highway | each body is placed on the path by its own center; chord error 1.6 cm at R = 2 km |
| Trailer on a tight turn | one `atan2` per trailer | two-point rule: trailer yaw = heading from its kingpin point (tractor fifth-wheel position) to its axle-group center, with the axle-group center a fixed arc length behind along the path. Kinematics background: hitch angle is trailer yaw minus tractor yaw, and semi-trailers hitch off-axle (SNIPPET: patents and arXiv 2504.00315). Needed only when curvature exceeds about 1/500 m |
| Door, hood, wiper animation | skip | none of it is seen moving |

Add a fourth record vec4 `b3 = (heave, pitch, roll, steer)` next to `b0..b2`; there is a free slot (`A1[nb*4+3] = 0`).

### 5.5 Draw architecture options

| Option | Draws | JS cost | Fits our records | Verdict |
|---|---|---|---|---|
| One `InstancedMesh` per (variant, LOD) | up to about 100 render objects | high per-object overhead each frame (UNVERIFIED) | yes | no |
| `BatchedMesh` | one object, but WebGPU backend loops `drawIndexed` per merged run (OPENED, local) | CPU sort and cull per instance | no: per-instance matrix and color only | no |
| One `Mesh` over a mega-buffer, N indirect records (`geometry.setIndirect(attr, [offsets])`) | N `drawIndexedIndirect` commands in one pass (OPENED, local) | one render object, CPU writes about 100 x 5 u32 per frame | yes: `instanceIndex` indexes our storage records | **yes** |
| GPU culling with compute (as canola) | same | none | possible | not needed: the CPU already builds 256 records and knows distances |

Notes: in WebGPU, `instance_index` includes `firstInstance`, so each bucket's records sit contiguously and the shader
reads `B0.element(instanceIndex)` as today (UNVERIFIED but standard WebGPU semantics; canola only ever writes
`firstInstance = 0`, so test it first). Non-zero `firstInstance` in an indirect draw needs `indirect-first-instance`, which
three requests when the adapter has it (OPENED, local). If a driver lacks it, fall back to one `Mesh` per archetype with
`count`, sorted by LOD inside a contiguous range per LOD via a per-LOD index range (more meshes, still under about 12).

## 6. Recommendation

### 6.1 Technique

**Static, CPU-built, per-variant meshes from a part kit, drawn instanced from one mega-buffer.** Car and van bodies are
named-ring station lofts (D). Trucks, trailers, cabs, beds and all small parts are chamfered boxes, side-profile `sheet`
extrudes with a plan taper (the two-view form of C), lathes and tubes (B). LODs come from generator flags. Normals are
vertex attributes with angle-threshold smoothing and chamfer strips. No SDF, subdivision, or CSG.

### 6.2 Module layout

```
src/cars.js              traffic field, records, shading (existing); follow() buckets bodies by LOD, writes indirect args
src/cars/mesh.js         MeshBuilder + primitives (below), normal smoothing, vertex ao, merge, mirror
src/cars/archetypes.js   data only: per-archetype spec objects and variant counts
src/cars/kits.js         generators: lightVehicle(spec, v, lod), tractor(...), van53(...), hopper(...), travelTrailer(...)
src/cars/atlas.js        builds every (variant, LOD) once at load, packs the mega-buffer, returns the draw table
src/cars/wheels.js       tire and rim lathe meshes per wheel type and LOD (car, steer, drive dual)
```
`cars.js` keeps `trafficAt`, `KINDS`, `PAINT` and the record writer. The old `bodyTemplate`, `PRESET` tube parameters and
`wheelTemplate` are deleted in the commit that proves the replacement (directive 6; grep shows only `cars.js` uses them
apart from the `ARCH` export, which other modules may import: check before removing).

### 6.3 Primitives (`mesh.js`)

| Primitive | Signature (sketch) | Used for |
|---|---|---|
| `box` | `box(center, size, {bevel, part})` chamfered box, one-quad strips on all 12 edges | trailer details, tractor boxes, bumpers, tanks' straps, mirrors, lamps |
| `sheet` | `sheet(profile[[x,y]], halfWidth(x,y), {bevel, plan})` side-profile polygon extruded to a plan taper, chamfered | cab, hood, sleeper, roof fairing, pickup bed sides, trailer body |
| `loft` | `loft(stations, ring)`; ring = named points with crease flags and per-segment `part` | car and van bodies |
| `lathe` | `lathe(profile[[r,x]], segs, arc)` | tires, rims, hubs, fuel tanks, stacks, hopper cones, lamp bowls, fender half-cylinders |
| `tube` | `tube(path, r, segs)` | mirror arms, exhaust, grab handles, antenna, air lines |
| `mirrorX` | flip winding and normals | everything left-right symmetric |

Each emits `{pos, nrm, part, ao, idx}` and a `minLOD`. `merge` concatenates; `finish()` runs smoothing and ao once.

### 6.4 Data format (archetype spec) and generators

Data only, per archetype; a variant is `jitter(spec, hash(seed, variantIndex))`, so each variant is a different car
(proportions within a few percent, bevel radius, grille and lamp style), and generation is a pure function of the seed:

```js
// archetypes.js (sketch, numbers from lane 2 presets)
sedan: {
  kit: 'lightVehicle', variants: 4,
  L: 4.80, W: 1.82, H: 1.43, ground: 0.14,
  axles: [{ x: 0.19, r: 0.32 }, { x: 0.77, r: 0.32 }],          // fraction of L from the front
  // top profile as stations: [x/L, bottomY, beltY, roofY, halfW at sill/belt/roof, flags]
  stations: [ ...hood, cowl, windshield, roof, backlight, deck... ],
  pillars: [[0.34, 0.37], [0.52, 0.55], [0.76, 0.80]],         // x ranges where the glass segment is paint
  parts: ['grille', 'headlamps', 'mirrors', 'handles', 'plate', 'wipers'],
}
```
Ring for light vehicles (half, mirrored; index: point, crease): 0 underbody center, 1 sill inner, 2 rocker (crease),
3 door bottom, 4 shoulder (crease), 5 beltline (crease), 6 glass base (crease, gasket inset 1.5 cm), 7 glass top
(tumblehome inset), 8 roof drip edge (crease), 9 roof center. Segments: 0 to 2 underbody, 2 to 6 paint, 6 to 7 glass or
pillar paint, 7 to 9 paint. At arch stations, points 1 to 3 rise on a circle of radius `r + 0.04` around the axle and the
dark arch liner is a half lathe. Estimated 28 stations x about 30 vertices = 840 vertices, about 1.6k triangles for the
shell (UNVERIFIED arithmetic); LOD0 total with parts about 7 to 12k.

Generator contract: `build(spec, variantSeed, lod) -> Mesh`, parts included when `lod <= part.minLOD`. Wheels are not in
the body mesh; hitch anchors are exported (`fifthWheel`, `kingpin`, `axleGroups`) for the chain placement in `cars.js`.

### 6.5 Variants, LODs, budgets

Variants (24 body meshes, each at 4 LODs): sedan 4, crossover 3, pickup 3 (box built from 5 parts: floor, sides, front,
tailgate), minivan 1, cargo van 1, tractor 3 (day cab, 60 in sleeper, 72 in sleeper), 53 ft van 2 (smooth, reefer with
unit), grain hopper 2, travel trailer or fifth wheel 2, plus wheel meshes. Per-instance size jitter of +/-3% stays but
only on body parts, not on flagged detail parts. Paint (9 colors, lane 1) and dirt come from the record.

LOD distances at 30 deg FOV (section 3; features at least 3 px; moving traffic hides pops, so oncoming lanes may switch
about 20% earlier, lane 4):

| LOD | Range | Car or van | Tractor | 53 ft van, hopper | Wheels per tire | What is in |
|---|---|---|---|---|---|---|
| 0 | to 30 m | 7 to 12k tris | 25 to 40k | 8 to 12k | 600 to 1,000 | everything: bevels, handles, wipers, grille slats, groove reveals, hardware |
| 1 | 30 to 120 m | 1.5 to 2.5k | 5 to 8k | 1.5 to 2k | 150 to 250 | body, glass, mirrors, lamps, bumpers, fenders, tanks, skirts; no handles or slats |
| 2 | 120 to 500 m | 250 to 400 | 700 to 1,000 | 150 to 250 | prism, 16 | body wedge, greenhouse, wheels as dark prisms, lamp quads |
| 3 | over 500 m | 24 to 40 | 80 to 120 | 12 | none | convex hull with glass band by part id; lamp glows as now |

Hysteresis of 10% on thresholds; a short screen-door dither across the boundary if pops show (lane 4). Worst-case frame
estimate: 2 vehicles at LOD0 (a semi and a car, about 80k including wheels), 8 bodies at LOD1 (about 32k), 30 at LOD2
(about 15k), 150 at LOD3 (about 9k): about 135k triangles, against the 20k assumed in lane 2 at the wrong FOV
(UNVERIFIED arithmetic, section 3 sizes apply).

Memory: about 24 variants x about 12k triangles average (tractors larger) is about 300 to 400k triangles, 200 to 400k
vertices at 20 to 24 bytes, so 4 to 8 MB; 32-bit indices (UNVERIFIED arithmetic). Build time at load: tens of
milliseconds of JS total, no worker (UNVERIFIED; measure and report in the harness).

### 6.6 Expected GPU cost

Today 0.3 ms for the traffic set (project figure). New estimate 0.4 to 0.7 ms at 80 vehicles (UNVERIFIED): vertices go
from 4k per body to about 250k per frame in all (still far below what a 5070 Ti handles; vertex work well under
0.1 ms), pixel cost per covered pixel is similar (vertex normals replace the `dFdx` cross product; part-id material
select adds about 10 to 20 ALU), and a near semi can cover a quarter of the frame, which lane 4 already budgeted. The two
real costs to watch are quad overshading from tiny triangles at the LOD0 edge (hence the LOD distances) and the first-pass
cost of draw commands: about 100 `drawIndexedIndirect` calls per frame, most with zero instances. Measure with the
harness before and after: frame time at the near-pass camera and at the far-traffic camera.

### 6.7 Parts checklists (the "no parts" gap)

- **Light vehicle:** shell loft with arches and arch liners, fascia (grille, lower intake, fog recess, plate pocket), head
  and tail lamp housings with lens and bezel, mirrors (housing plus arm), door handles, wipers (LOD0), roof antenna, side
  molding, exhaust tip, underbody tray; pickup adds box, tailgate and tow hitch; SUV adds roof rails.
- **Sleeper tractor:** long hood (sheet) with grille and bug-screen, bumper, headlamps, fenders as lathe arcs, steps,
  cab and sleeper (sheet) with windshield wedge and sun visor, roof fairing and side extenders, door and sleeper hardware,
  large mirrors on arms, two fuel tanks (lathe) with straps, battery and air tank boxes, frame rails (C-channels), two
  exhaust stacks (tubes), drive axles and differential bumps, fifth wheel plate, mud flaps, amber clearance lamps (3 on the
  roof), reflective tape by part id.
- **53 ft van:** body with roof-edge radius and front wall, side posts as shader or LOD0 ribs, rear doors with 4 locking
  bars and hinges, tail lamp clusters, ICC bumper (underride guard), side skirts (optional), tandem slider rails and axles,
  landing gear legs and crank, kingpin plate, mud flaps, marker lamps, tape.
- **Grain hopper (B-train):** rounded trough body, hopper cones and gates underneath, roll tarp band, catwalk, ladder,
  fifth wheel on the lead unit's rear, tridem axle groups.
- **Travel trailer:** box with rounded roof loft, A-frame tongue and coupler, jacks, vent and AC bumps, window insets,
  awning stripe by part id, single axle group.

Lane 2 gives dimensions; anything tagged UNVERIFIED there stays UNVERIFIED (tire diameters, kingpin setback, B-train unit
lengths).

### 6.8 Chain placement (fixing the poke-through)

Archetype data gets hitch anchors: tractor `fifthWheelX` from its front, trailer `kingpinX` from its front, and per-body
`axleGroups`. Body placement along the path: trailer front = tractor fifth-wheel position minus `kingpinX`, replacing the
`Lb - 0.9` overlap in `cars.js:436`. The trailer kit has a flat, full-width front wall that clears the cab back with a
real gap (about 0.3 to 0.9 m, UNVERIFIED) and the roof fairing closes the visual gap with the trailer roof.

### 6.9 Phases (sequencing, not durations)

1. `mesh.js` primitives, `atlas.js`, one mega-buffer and one indirect draw; render the sedan through it next to the old
   tube; confirm `firstInstance` indexing. Add the garage view and ortho shots to the harness.
2. Light-vehicle kit (loft with named rings), then crossover, pickup, minivan, van as spec variations.
3. Tractor kit, 53 ft van, hopper, travel trailer; hitch anchors in the chain code.
4. LOD builds, bucketing, hysteresis, wheel meshes with LODs; compare frame time against the 0.3 ms baseline.
5. Vertex ao, reveal grooves, suspension record `b3`, steering; delete the old tube, `PRESET` tube params and
   `wheelTemplate`.
6. Tune proportions against `reference/` photos (this phase can start in phase 2 and never ends).

### 6.10 Risks and open questions

1. **Main risk: look fidelity and authoring volume, not GPU.** Believable proportions come from tuned numbers and many
   small parts, in about 1.5 to 2.5k lines of kit code (UNVERIFIED estimate). Mitigation: garage view, three ortho shots
   per variant, build sedan and tractor first, the two extremes.
2. Arch geometry in the loft needs dense stations (6 per arch) and some care so rings do not self-intersect; if it fights
   us, the fallback is a flat arch cut plus the dark liner part, which still reads from the side.
3. Non-zero `firstInstance` in indirect draws is untested in this repo (canola writes 0). Fallback in section 5.5.
4. LOD pops on large trailers (a 16 m body crosses a threshold along its length): switch by the distance to the body's
   nearest point, not its center, and consider ranges per archetype.
5. Specular shimmer on creases at LOD2 and beyond: lane 4's roughness widening with distance applies; LOD3 normals are
   smoothed hull normals.
6. License posture: we study iq's primitive list (no license text on the page) and write our own from formulas; no code is
   copied (lane 1 rule on Shadertoy code stands).
7. Open: do we also want an overall instance `b3` heave for motorcycles; where does the harness expose camera presets for
   the garage view; how many variants Matt wants in the garage by default.

## 7. Sources

- three r187 local source: `node_modules/three/src/renderers/webgpu/WebGPUBackend.js` (lines about 2146 to 2220: BatchedMesh
  loop and `drawIndexedIndirect` over an offset array; line 231: all supported features requested),
  `core/BufferGeometry.js:250` (array `indirectOffset`), `renderers/webgpu/utils/WebGPUConstants.js:338`
  (`indirect-first-instance`). OPENED.
- Local code: `src/cars.js`, `src/machinery.js`, `src/plant/canola.js`, `src/state.js:52`. OPENED.
- Forza Motorsport 6 low-LOD cars, GDC 2017 abstract: https://www.gdcvault.com/play/1023973/Rendering-Low-LOD-Cars-at (OPENED);
  Forza Motorsport 7 proxy LOD: https://simplygon.com/posts/5f1e97cd-b9e9-4746-b669-d6d6e893b662 (SNIPPET).
- Microsoft vehicle LOD article: https://developer.microsoft.com/en-us/games/articles/2025/12/level-of-detail-vehicle-models-simplygon/
  (OPENED; says nothing on triangle counts or parts, only proxy LODs, normals, vertex weighting and speed-hidden switches).
- 0fps on surface nets, marching cubes and dual contouring: https://0fps.net/2012/07/12/smooth-voxel-terrain-part-2/ (OPENED summary).
- Dual contouring and marching cubes sharp-feature limits: https://people.engr.tamu.edu/schaefer/research/dmc.pdf and
  https://arxiv.org/pdf/2202.01999 (SNIPPET).
- DeRose et al. 1998 semi-sharp creases: https://courses.cs.washington.edu/courses/cse557/09au/lectures/extras/p85-derose.pdf and
  OpenSubdiv crease docs https://graphics.pixar.com/opensubdiv/docs/doxy_html/a01312.html (SNIPPET).
- Visual hull: https://en.wikipedia.org/wiki/Visual_hull (SNIPPET, Laurentini 1994).
- iq distance functions (primitives, smooth union, rounding): https://iquilezles.org/articles/distfunctions/ (OPENED summary; no license statement found on the page).
- Weighted normals and thin bevels: https://www.seeles.ai/features/tools/dcc-weighted-normals-hard-surface-bevel-guide,
  https://blog.runevision.com/2017/01/the-quest-for-automatic-smooth-edges.html,
  https://www.cryengine.com/docs/static/engines/cryengine-3/categories/1114113/pages/1310770 (SNIPPET).
- GTA vehicle part naming and LOD files: https://www.modding-forum.com/guide/1-lod-models/,
  https://www.lcpdfr.com/tutorials/index.action/grand-theft-auto-iv/vehicle-modification-tutorial/basics-of-converting-a-car-from-gta-sa-to-gta-iv-r3/,
  https://docs.sollumz.org/2.5/~gitbook/pdf (SNIPPET; modding documentation, not Rockstar).
- SCS blog: https://blog.scssoft.com/2013/03/stuff-we-are-working-on.html,
  https://blog.scssoft.com/2017/03/under-hood-2-assets.html (SNIPPET and OPENED summary: LODs exist, no counts);
  third-party triangle guidance https://roadcraft-modding.prismray.io/truck_modding/creating_3d_model/visual_and_collision_meshes/ (SNIPPET).
- Procedural vehicle tools: https://www.sidefx.com/tutorials/procedural-vehicle-modeling-trailer,
  https://80.lv/articles/procedural-optimization-with-houdini-overview, https://superhivemarket.com/products/car-generator-stylized/docs,
  https://blenderartists.org/t/procedural-npr-car-generator/1645186 (SNIPPET).
- Tractor-trailer kinematics: https://export.arxiv.org/pdf/2504.00315 and https://patents.google.com/patent/US9340228B2 (SNIPPET).
- three.ez InstancedMesh2 and BatchedMesh extensions (LOD, BVH culling, WebGL-first): https://github.com/agargaro/batched-mesh-extensions/ (SNIPPET); not needed for us.
