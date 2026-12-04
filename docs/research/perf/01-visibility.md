# Perf lane 1: visibility (what to draw, what not to)

Written 2026-12-04. Research only: nothing under `src/` was changed, the dev page and its bridge were not driven.
Matt's question: why render what cannot be seen or does not need to exist right now?

Tags: **OPENED** = fetched or read this session (PDFs through `pdftotext`; the fetch tool summarizes pages, so quotes
are its text); **SNIPPET** = a search-result summary only; **READ** = read in our code or in `node_modules/three`
(0.187.0) this session; **MEASURED** = our script, method in section 5; **COMPUTED** = our arithmetic; **ESTIMATE** = a
guess with its reasoning; **UNVERIFIED** = recalled, or the source was not readable. Effort: S under half a day, M a
day or two, L more.

## 0. TL;DR

1. **On an open prairie, hidden-surface culling is mostly a "which instances do we even launch" problem, not a pixel
   problem.** A depth test (NVIDIA early-Z, Apple's hidden surface removal) already kills hidden opaque pixels if the
   opaque draws come first. What culling adds is the vertex, compute and setup work for things never seen: Apple's GPU
   runs the vertex stage for every submitted vertex and stores the results before any pixel is shaded (Apple, OPENED).
   Lane 3 covers the pixel side and the draw order.
2. **Our biggest visibility hole is angular, not occlusion.** The camera sees 87.6 deg of 360 at 32:9 and ~51 deg at
   16:9 (`state.js:61`, COMPUTED), i.e. 24% and 14% of the azimuth. The 8 km terrain grid (641,601 vertices, each
   evaluating the ground height five times), the canopy annulus (108k vertices), the far-tuft rings (97k instances x 15
   vertices = 1.46M, computed every frame), and the forage, cereal and legume grids all run in all 360 degrees.
   Canola alone is culled properly (CPU tiles, then a per-plant GPU test with compaction and indirect draws). The lake
   mirror pass re-draws the terrain, so every saving is paid twice there. Nothing else in the repo culls to the frustum
   (READ; the same gap is U10 in `docs/research/prior-art/01-iquilezles.md`).
3. **Real occlusion on our terrain is smaller than it sounds, except in valleys.** MEASURED on the default seed (terrain
   only, no trees or crop as occluders): a tree-height object (10 m) is hidden behind terrain 0-3% of the time out to
   2.5 km in road views, 2-32% from 1-5 km, but 33-96% beyond 1 km in views toward or inside the valley (60-96% in V1
   and on the valley floor). Crop-height things (1.2 m) are hidden roughly 30-60% at 300-1000 m and 55-98% past 1 km
   even on the plain, because a 1.35 m eye sits under the rolling relief. Those are area shares; pixel shares are far smaller (distant ground is few pixels).
4. **Do not build a Hi-Z depth pyramid yet.** The published two-phase Hi-Z designs (Haar and Aaltonen 2015, Nanite)
   pay off with dense scenes of solid occluders (cities, interiors). Our occluders are rolling ground, the valley wall,
   and a few belts and bluffs; the foliage is porous and cannot occlude. A 1-D skyline (a horizon-angle table per
   azimuth, from the heightfield plus bluffs and buildings) gets most of the valley win for a few lines of compute.
5. **WebGPU in Chrome gives us what we need and no more.** Indirect draw works (we use it), `indirect-first-instance`
   is a normal feature, occlusion queries work (three exposes `renderer.isOccluded`). **Multi-draw-indirect is not
   available**: still `chromium-experimental-multi-draw-indirect` behind the "Unsafe WebGPU Support" flag as of
   Nov 2025, no newer news found, and three 0.187 never calls it (READ). Design for compaction plus a handful of
   indirect draws, which is what `canola.js` already does.
6. **Three 0.187 does ship a GPU-driven occlusion pipeline** (`MeshletDrawingPipeline`, two-phase HZB, READ), but it
   cannot draw our meshes: it needs a `normal` attribute and a full draw range, rejects `mesh.count > 1` on a plain
   mesh and GPU-written instance data. Its HZB-from-depth compute is a pattern we can copy.

## 1. What each source says

### 1.1 Two-phase Hi-Z occlusion culling

**Haar and Aaltonen, "GPU-Driven Rendering Pipelines" (SIGGRAPH 2015, Advances in Real-Time Rendering).**
https://advances.realtimerendering.com/s2015/aaltonenhaar_siggraph2015_combined_final_footer_220dpi.pdf (OPENED,
`pdftotext`, 60 slides). Haar (Ubisoft, Assassin's Creed Unity) and Aaltonen (RedLynx, Trials). Unity: ~10x the instances
of earlier games, CPU the scarcest resource on consoles; fixed 64-triangle clusters drawn through
`MultiDrawIndexedInstancedIndirect`; GPU culling at instance level (frustum, occlusion), cluster level (frustum,
occlusion, backface) and triangle level. Occlusion depth: a depth prepass of the "300 best occluders" (~600 us on
PS4) at full resolution for early-Z, downsampled to 512x256 (100 us), combined with the reprojected last frame's depth
(50 us), then a depth hierarchy (50 us). Results: 1-2 orders of magnitude fewer draw calls, CPU ~75% of the previous
game with ~10x the objects, 20-40% of triangles culled (backface and cluster bounds), "only small overall gain: <10%
of geometry rendering", but 30-80% of shadow triangles culled. Aaltonen's RedLynx half is the **two-phase** scheme:
phase 1 culls objects and clusters against *last frame's* depth pyramid and renders the visible ones; the pyramid is
rebuilt from that depth; phase 2 retests only what phase 1 culled and renders the false negatives. Stated benefits: no
extra occluder pass, "precise WYSIWYG occlusion", an O(1) test (one gather4). Torture test: 250,000 moving objects,
Xbox One at 1080p, object cull 0.28+0.26 ms, cluster cull 0.09+0.04, G-buffer draw 1.60 ms, pyramid 0.06 ms, 2.3 ms
total, 0.2 ms CPU, two draw calls, no multi-draw.

**Karis, "A Deep Dive into Nanite Virtualized Geometry" (SIGGRAPH 2021).**
https://advances.realtimerendering.com/s2021/Karis_Nanite_SIGGRAPH_Advances_2021_final.pdf (OPENED, `pdftotext`).
Cluster culling is frustum plus occlusion against an HZB: take the cluster's screen rect, test the lowest mip where the
rect is at most 4x4 pixels. "We have found cone based backface culling is not typically worthwhile as almost all
backfacing clusters are occlusion culled anyways." Reprojecting last frame's depth is "not conservative" and needs hole
filling; instead, two passes: draw what was visible last frame, build the HZB, then draw what was not. Nanite tests
this frame's clusters against *last frame's* HZB with last frame's transforms, so LOD changes and streaming do not
break the visible list; "the second pass is usually a tiny fraction of the main pass"; frustum and LOD culling run only
in pass one. Pointed to as prior art: "March of the Froblins" (first GPU-driven occlusion) and "Patch-based Occlusion
Culling for Hardware Tessellation" (first two-pass).

**Hi-Z mechanics.** Rakos, "Hierarchical-Z map based occlusion culling" (2010).
https://www.rastergrid.com/blog/2010/10/hierarchical-z-map-based-occlusion-culling/ (OPENED). Each mip texel stores the
farthest depth of a 2x2 block; transform the box to clip space, take the 2D rect, pick LOD = ceil(log2(max side / 2)),
fetch four texels, occluded if the nearest box depth is behind the farthest of the four. Conservative: a loose box only
misses culls, never culls wrongly. Built in under 0.2 ms on a Radeon HD 5770. Origin: Greene, Kass and Miller, SIGGRAPH 1993 (the Z-pyramid; found through a
patent-search snippet, paper not read; its title is from memory, UNVERIFIED).

### 1.2 Occlusion queries

**Wimmer and Bittner, "Hardware Occlusion Queries Made Useful", GPU Gems 2 ch. 6.**
https://developer.nvidia.com/gpugems/GPUGems2/gpugems2_chapter06.html (OPENED). Queries win in "large, mostly occluded
scenes, such as a city walkthrough"; they *lose* "when there is little or no occlusion, such as a flyover of a city". The
problem is latency (the CPU stalls on the result, the GPU starves); the fix, Coherent Hierarchical Culling, assumes last
frame's visibility, renders previously visible nodes at once and verifies later: ~4x faster than frustum culling alone in
one city view, ~2.6x faster than stop-and-wait. **Unreal** (https://dev.epicgames.com/documentation/en-us/unreal-engine/visibility-and-occlusion-culling-in-unreal-engine,
OPENED): per-actor hardware queries read back one frame late ("can cause Actors to pop in" when the camera moves fast);
an HZB mode "more conservative, so fewer objects get culled"; precomputed visibility "suits lower-end hardware and
mobile"; distance culling and Cull Distance Volumes for "large outdoor levels, where small detail is dropped".

### 1.3 Horizon culling for terrain

**Lloyd and Egbert, "Horizon Occlusion Culling for Real-time Rendering of Hierarchical Terrains" (IEEE Visualization 2002).**
https://scholarsarchive.byu.edu/facpub/1070 (OPENED, abstract only). Builds an occlusion horizon while traversing the
terrain roughly front to back, culls regions behind it; minimal preprocessing; "2-4 times improvement in framerate for
views with high degrees of occlusion". The same authors have an earlier voxel-column culling paper (named in a snippet;
not read). A Texas A&M thesis on hierarchical occlusion culling of height fields (Edmondson, 2004) exists (snippet; not
read). The "GPU Gems 2 chapter 6 horizon culling" in the brief was a mix-up: ch. 6 is the occlusion-query chapter above.
Takeaway: for a heightfield the occluder is the terrain itself, a 1-D horizon per azimuth is enough, and it only pays "for
views with high degrees of occlusion", our valley views.

### 1.4 What shipped open-world games do

- **Guerrilla, Horizon Zero Dawn, "Decima Engine: Visibility in Horizon Zero Dawn" (GCAP 2017, Will Vale).**
  https://www.guerrilla-games.com/media/News/Files/GCAP2017_DecimaVisibility.pdf (OPENED, `pdftotext`). Killzone 3 did
  software occlusion on the PS3 SPUs; Killzone 4 used visibility middleware with baked data, which Guerrilla dropped for
  Horizon because of workflow ("it increased the time needed to properly test changes... it is liberating" without
  baking). Horizon's StaticScene: tiles of flat GPU buffers, a CPU first-pass over clusters (sort key: filter bits, LOD
  range, Morton code), one compute job per visible cluster, each thread doing **LOD and frustum tests** (no occlusion
  anywhere in the talk), wavefront-aggregated atomics for the compacted output, and later batching in the query so
  "about two thirds of the work" left the render pipeline. 500K to 1.5M candidate instances per camera. The GPU
  Procedural Placement talk (https://www.guerrilla-games.com/media/News/Files/GDC2017_VanMuijden_GPUBasedProceduralPlacementInHorizonZeroDawn.pdf,
  OPENED): 500+ asset types, 100,000+ objects, ~250 us average GPU busy load.
- **Sucker Punch, Ghost of Tsushima grass (GDC 2021).** Not reopened here: carried from our grass-wind lane
  (`docs/research/grass-wind/01-shipped-games.md`, which read the official GDC transcript): per-tile compute culls
  (distance, frustum, and a "late-added" occlusion test), ~1M blades considered, ~83k drawn, 2.5 ms. Occlusion detail
  UNVERIFIED by us. Ghost of Yotei (PlayStation Blog; SNIPPET via the same lane): GPU chains run occlusion culling, memory
  allocation, then draw-record fill; over a million trees, rocks and bushes cull to ~60,000.
- **Ubisoft, Far Cry 5, "Terrain Rendering in Far Cry 5" (GDC 2018, Moore).** Abstract only (OPENED,
  https://gdcvault.com/play/1025480/Terrain-Rendering-in-Far-Cry): "the GPU compute pipeline used for LODing, culling,
  stitching and rendering the height field terrain". Slides are members-only. UNVERIFIED what its culling is.
- **Guerrilla, Forbidden West.** No culling talk found (SNIPPET: the GDC 2022 deferred-texturing talk exists for
  foliage and alpha-tested geometry, relevant to lane 3, not here).
- **Jahrmann and Wimmer, grass in real time** (through our `grass-wind/02-papers.md`): orientation, frustum, distance
  and depth-buffer occlusion remove ~75% of blades "without a significant density drop"; the remaining blades are
  still the bottleneck. Not reopened.

### 1.5 Why portals and PVS are not for us

Cell-and-portal and precomputed visibility need rooms and doors, or a static scene to bake. The prairie has neither,
and our world is a pure function of (seed, params): every slider moves the fields, belts and bluffs, so a bake is wrong
at the next edit. Guerrilla's own history is the proof (above): they shipped baked visibility on Killzone 4 and dropped
it for the open world; Unreal files precomputed visibility under low-end and mobile. Skip.

### 1.6 Apple GPU facts that change the value of culling

- https://developer.apple.com/documentation/metal/tailor-your-apps-for-apple-gpus-and-tile-based-deferred-rendering
  (OPENED): a TBDR GPU "processes all of the geometry of a render pass at the same time and shad[es] only the visible
  primitives"; the vertex stage writes to a tiled vertex buffer that the fragment stage reads.
- WWDC20 session 10602 (https://developer.apple.com/videos/play/wwdc2020/10602/, OPENED): "HSR is both pixel perfect and submission order independent", but draw opaque first, then alpha test, discard
  or depth feedback, then translucent; "if we discard or update the depth, we will need to go back to HSR"; no
  vertex-bound guidance beyond "know that the Tiled Vertex Buffer exists". So for Apple, a hidden opaque pixel is free
  but a hidden *vertex* is not; a hidden discard or alpha-to-coverage fragment is free only if the opaque layer is
  resolved first.

## 2. What three.js 0.187 and Chrome WebGPU give us

READ in `node_modules/three` unless a URL is given.

| Capability | Status | Evidence and notes |
|---|---|---|
| Indirect draw | yes | `geometry.setIndirect(buffer, offset)`; offset may be an array, which issues one `drawIndexedIndirect` per offset (`WebGPUBackend.js:2181-2218`). We use it for canola and cars. |
| Multi-draw-indirect | **no** | No call in the WebGPU backend. `BatchedMesh` loops single `drawIndexed` calls (`WebGPUBackend.js:2146-2175`). Chrome: `chromium-experimental-multi-draw-indirect`, non-standard, behind "Unsafe WebGPU Support" (https://developer.chrome.com/blog/new-in-webgpu-131, OPENED); Nov 2025 thread asking for a timeline got no answer (https://groups.google.com/g/webgl-dev-list/c/7Y1oZGaLYTw, OPENED); the Chrome WebGPU news page lists no later change (OPENED, titles only). Spec PR gpuweb#2315 stalled (SNIPPET of a secondary post). Metal/Dawn support UNVERIFIED. |
| `indirect-first-instance` | yes | In `GPUFeatureName`; three requests every feature the adapter offers (`WebGPUBackend.js:246`). Chrome shipping version UNVERIFIED. |
| Occlusion queries | yes | `object.occlusionTest = true`, `renderer.isOccluded(object)` (`Renderer.js:2768`); query sets, resolve buffer and async readback in `WebGPUBackend.js:889-946,1417-1580`; example `webgpu_occlusion.html` exists in r187 (listed through the GitHub API). Results arrive a frame late, per object, not per instance. |
| Indirect compute dispatch, workgroup memory, atomics, subgroups | yes | `canola.js` uses workgroup memory and barriers; subgroups need the adapter feature. |
| GPU-driven culling library | partial | `examples/jsm/pipelines/MeshletDrawingPipeline.js` (190 KB, `occlusionCulling = true` by default, two-phase HZB, cluster LOD) and `webgpu_meshlets_*` examples. `isSupportedObject()` (`:555-590`) rejects skinned, batched and morphed meshes, GPU-written instance matrices, any geometry with `drawRange` set, no `normal` attribute, and a non-instanced mesh with `count > 1`: every one of our vertex-built, instanced-by-`count` systems fails it. It also skips occlusion when it culls under 30% (`OCCLUSION_MIN_CULLED = 0.3`), a useful rule of thumb. |
| HZB build in compute | pattern only | `createOcclusion()` (`:612-700`): depth texture of its own occluder pass, then one compute dispatch per mip writing max depth into a storage buffer; the pipeline draws last frame's visible clusters into that private depth target (phase 1), not our MSAA scene depth. Sampling the main pass's 4x MSAA depth from compute in three is UNVERIFIED. |
| Timestamp queries | yes | Our bench uses them; on the M1 Max they overstate (tiled overlap), use `wallMs` (HARNESS). |

## 3. What we do today

READ in `src/`.

- **Canola** (`plant/tiles.js`, `plant/canola.js`): the CPU lists the 16x16-plant tiles that intersect the frustum
  (box vs frustum, plus crop and road-zone rejection), sorted front to back in three rings (24, 45, 90 m). A compute pass
  per ring computes each plant's record and tests fade plus a bounding sphere against six planes; one workgroup per tile
  does a shared-memory prefix sum; a single thread walks the tile counts to write offsets and the nine indirect args; a
  scatter pass packs live records in plant order (ordered, so shots stay byte-identical; an atomic append was tried and
  dropped for that reason). Mid-field: 40k of 61k plants drawn for 0.07 ms of compute (HARNESS). No occlusion of any
  kind, and no horizon test. Weak spots: the offset walk is one thread; every plant of every in-frustum tile pays the
  full `plantCore` (field, road, bluff, slough, swale lookups) before the cull test.
- **Terrain** (`world.js:61-72, 260`): one 8 km square at 10 m quads, `frustumCulled = false`, 641,601 vertices, five
  ground evaluations per vertex (height plus four for the normal) and the valley, yard and cover lookups. 360 degrees,
  every frame, and again in the lake mirror pass.
- **Far canopy** (`plant/canopy.js:29-30, 364`): a 281 x 385 polar annulus (108k vertices, 215k triangles), all 360
  degrees, `frustumCulled = false`.
- **Far tufts** (`fartufts.js`): 4 rings x 156 x 156 cells, one compute thread per cell every frame while a non-canola
  field is within ~550 m (`near` probe). The compute only rejects "behind the camera" with `dot(rel, fwd) > -0.3 dist`,
  a cone of about +-107 deg, not the frustum, so ~60% of each annulus passes whatever the view width (a 87 deg frustum
  needs ~25%, a 51 deg one ~15%). The draw is not
  compacted: all 97,344 instances x 15 vertices run, dead ones sink to y = -10000 in the vertex shader.
- **Forage, cereal, legumes, cattails, ditch grass**: camera-snapped N x N cell grids (forage 200x200 cells x 5 blades x 8
  vertices = 1.6M; cereal 400x400 x 2 stems x 10 = 3.2M; legumes 200x200), gated only by a CPU "is a field near" probe;
  within the gate, `pre`/`dist` tests run per vertex and the live cells evaluate the field functions in all directions.
- **Far trees** (`fartrees.js`): up to 32,768 crowns within 5.5 km from a CPU list rebuilt when the camera crosses a
  150 m cell, one 4-vertex card each, `frustumCulled = false`, no view test, drawn in list order (not sorted by depth).
  Only 64k vertices at the cap, so the vertex cost is small; the crown fragment (7-lobe loop, alpha to coverage) is the
  cost, which is lane 3.
- **Lake mirror** (`lakes.js:95-113`): runs only when the 12 km strip box is in the frustum and the camera is within
  `reach` of the valley (a crude "the rim hides the floor past ~1.5 km" rule). Layer 1 limits it to terrain, rail,
  trains, trees, bluffs, yards, turbines, poles (`world.js:341`); the code comment prices it at ~3 ms fixed plus terrain
  ~4.5 ms plus ~1 ms each for trees and trestle on the M1.
- **Draw order**: three sorts opaque by `renderOrder`, then view z of the object origin, then creation order
  (`RenderList.js:14-34`), so across systems the order is creation order (lane 3 covers what that costs on Apple).
- **Past research**: `grass-wind/SYNTHESIS.md` rejected a per-blade depth-buffer test ("Awkward in three.js; on rolling
  terrain a terrain-horizon test from the heightfield is cheaper"). That is the idea measured in section 5.
- **Known measurements**: HARNESS says the canola frame is "mostly pixel cost" after culling (2.0 ms at 1/16 pixels vs
  7.9 ms full, mid-field). On the M1 Max the Sunset view is 68 ms by timestamps, 55 ms by wall clock; V1 91 vs 38
  (the mirror pass); there is no per-system split. Whether the unculled ring systems matter on the M1 is therefore
  unknown: step 0 below decides.

## 4. When does occlusion culling pay on our prairie?

- **Per-plant occlusion by other plants: no.** A plant's top is visible at any distance from an eye at or above 1.2 m, and
  the foliage is porous (alpha-cut quads, thin ribbons): a depth pyramid takes the *farthest* depth in each 2x2, so a
  single gap in the foreground canopy defeats the test. Unreal's visibility page is silent on foliage
  (OPENED); that games avoid foliage as an occluder is UNVERIFIED.
- **The crop occluding what is under it: yes, but it is part culling, not instance culling.** From a 1.35 m eye over a
  1.2 m canopy, a ray reaching a point `y` below the canopy top travels (1.35 - y) / d slope through the layer. At d = 10 m
  and y = 0.6 m that is 8 m of dense canopy. So beyond a few meters only the top skin (florets) is visible at near-level
  views; lower stems and pods are not. Details in 6.5.
- **Terrain occluding things behind it: only with a low eye or a valley.** Numbers in section 5.
- **Belts, bluffs, buildings, the valley wall occluding things behind them: yes, they are solid (bluff shells and walls)
  or dense (belts), tall (8-15 m) and the angles are large.** Geometry: a 12 m belt 300 m away rises 10.65 m above a
  1.35 m eye, slope 0.0355; everything behind it in its azimuth span is hidden up to 1.35 + 0.0355 d, e.g. 37 m high at
  1 km behind it (COMPUTED). A belt, a bluff or a yard 300 m off fills 5-30 degrees of azimuth in S1/TG1/R3-type views;
  everything behind it (far trees, tufts, cattle, cars on a grid road) is hidden. Frequency in typical views: not
  measured; the bluff, belt and yard lists are CPU-known, so it is measurable in an afternoon.
- **When it does not pay:** open road views at G1/G2 for anything above ~2 m out to 2.5 km (0-3% hidden), the canola
  rings (they end at 90 m, where terrain hides 1% of crop-height things), the sky, aloft views (V2 at 80 m: 4-10% hidden
  at every distance).

## 5. Measurement: how much does terrain alone hide?

Script (kept in the session scratchpad, not in the repo): import `groundYcpu` from `src/road.js` and `DEFAULTS` from
`src/state.js` in Node with `window`/`location` stubs; for a camera `(x, z, h)`, march 360 azimuths from 4 m to 5 km with
step `max(4 m, 1% of r)`, track the running maximum of `(ground - eye) / r`, and count a sample (area weight `r dr`) as
hidden when `(ground + H - eye) / r` is below that maximum, for object height `H`. Default seed, road on, `h` taken as
height above local ground. This tests terrain only: no trees, crop or buildings as occluders, so it understates
occlusion in S1/TG1/R3-type views and overstates what the *crop* hides (we do not count it). Hidden share of area, by
distance band:

| View (eye) | H | 20-100 m | 100-300 | 300-1000 | 1-2.5 km | 2.5-5 km |
|---|---|---|---|---|---|---|
| G1 road (1.35 m) | 1.2 | 1% | 11% | 32% | 62% | 84% |
| G1 | 10 | 0% | 0% | 0% | 3% | 21% |
| S1 belt (1.7 m) | 10 | 0% | 0% | 0% | 2% | 24% |
| TG1 bluff (1.5 m) | 10 | 0% | 0% | 0% | 0% | 10% |
| R3 town (1.7 m) | 10 | 0% | 0% | 0% | 17% | 32% |
| plain, 350 m from the rim (1.7 m) | 10 | 0% | 0% | 26% | 43% | 29% |
| plain, 1 km from the rim | 10 | 0% | 0% | 2% | 33% | 54% |
| V1 road coulee (1.6 m) | 10 | 0% | 0% | 64% | 96% | 95% |
| valley floor, V3 area (2 m) | 10 | 0% | 0% | 3% | 60% | 87% |
| on the rim (1.7 m) | 10 | 0% | 18% | 45% | 37% | 22% |
| V2 80 m up the wall | 10 | 0% | 5% | 6% | 5% | 4% |
| plain, 350 m and 1 km from the rim | 90 (turbine) | 0% | 0% | 0-5% | 18-27% | 11-14% |

Read it as: in a road or farmyard view the terrain hides almost no tree-height object inside 2.5 km, so occlusion
culling of far trees, bluffs and yards buys little there; from the plain looking at a valley, or from inside one, it
hides 30-96% of what lies beyond ~300 m. Weighting by pixels, not area, lowers every figure (the near rows cover many
more pixels per square meter).

## 6. Ranked changes

Gains are ESTIMATES unless MEASURED. "M1" is hopper's M1 Max at ~3400x1900 (~51 deg horizontal), "5070" the target card
at 5120x1440 (87.6 deg). Step 0 for all of them: find the vertex and compute share. Cheapest decider: bench Sunset and V1
at 1/16 of the pixels (the HARNESS already did this for canola: 2.0 vs 7.9 ms); whatever remains is vertex, compute and
setup work, which is the part culling can touch. Add `fields.bench({hide})`-style toggles for terrain, canopy, far tufts
and the ring grids if the split is unclear.

### 6.1 Frustum (wedge) culling for every camera-centered system. Effort M. Feasible: yes.

What: stop launching instances and vertices outside the view. Terrain: split the 8 km grid into ~8x8 chunks (100x100
vertices) as separate draws with a CPU frustum test per frame (plane test plus the corner test from Quilez's
"fixing frustum culling", which prior-art U10 names). Canopy: a `drawRange` over the visible angular wedge of the polar
index buffer (S). Ring grids (forage, cereal, legumes, cattails, far tufts): reuse the `tiles.js` pattern, a CPU list of
visible tiles of, say, 8x8 cells, and `instance -> tile list` indirection in the vertex shader; the instance *count*
shrinks, which a degenerate-position test in the vertex shader does not do (the vertices still run). Do the same for the
lake mirror camera, which pays for the terrain twice.
Gain: 76% (5070) to 86% (M1) of those systems' instances and vertices, less the ~15 deg margin for lean and sway.
ESTIMATE 1-4 ms on the M1 and 0.3-1 ms on the 5070 for terrain plus canopy plus tufts (prior-art U10 put the 5070 side
at 0.1-1 ms by GFLOP arithmetic; the Apple vertex stage cost is why we guess higher), and up to ~8 ms in V1-type views
where the mirror runs. Views: all; most in forage, cereal and pea fields (the grids are heavy only where a field is
near) and V1/V3 (mirror). Not a gain if step 0 shows the frame is pure fragment cost.
Risk: the terrain chunk bounds need the height range (valley depth to hill amplitude); the camera-following grid origin
must be added to the bounds.

### 6.2 Far tufts: real frustum test plus compaction. Effort M. Feasible: yes (the pattern is in `canola.js`).

What: replace the cone test in `fartufts.js` with the six frustum planes (as `cull.planes` in canola) and compact live
tufts with the same ordered prefix-sum scan, then draw `live x 15` vertices through one indirect call. The compute then
evaluates `fieldAt`, `cutHay`, `windAt` and five more lookups for about a quarter as many cells, and the draw drops from
1.46M vertices to ~0.1-0.3M.
Gain: ESTIMATE 80-90% of the tuft pass's vertex work and ~70% of its compute. Views: TG1-type wheat/lentil patchworks,
pasture (K1), pea fields, and the right-of-way; zero in pure canola (the `near` probe turns it off).

### 6.3 Skyline (1-D horizon) occlusion: terrain, bluffs, buildings. Effort M for the table plus S per consumer. Feasible: yes.

What: one compute pass per frame (or per 10 m of camera travel plus one frame of readback lag, using the async readback
pattern `canola.readDrawn` already has) marches ~120 azimuth bins over the frustum from the camera outward at
`max(4 m, 1% r)` steps using the GPU `H(xz)` we already have, and stores the running maximum elevation angle per bin per
distance band. Optionally max-in the angular extent of bluff shells, farmyard boxes and the valley wall (all CPU-known,
opaque). A conservative test then rejects an object by its top angle `(y + H + margin - eye) / r` against the bin's
horizon at that range, with a 0.2 m margin for mesh versus analytic height (10 m quads, curvature ~1e-3: ~2 cm) and
one-frame lag.
Consumers, in order of value: the terrain and canopy chunks of 6.1 (behind the rim); far-tuft compute (6.2); the lake
mirror gate (replaces the "reach" heuristic with the real thing, and cuts the 8-10 ms mirror pass for views where the
floor is hidden but the box is in the frustum); far trees, bluffs, turbines, yards, cattle, cars (a CPU list, or one
compute thread per instance for the 16-32k trees).
Gain: MEASURED hidden shares in section 5, i.e. 30-96% of far instances in valley views, 0-30% in road views.
ESTIMATE 2-6 ms in V1/V3-type views on the M1 (mirror pass plus terrain plus trees), under 0.5 ms on the road. The belt and
bluff occluders are the unmeasured upside. Views: valley views (V1, V3, R2, rim and plain-top views toward the valley)
gain most; road views little; farmyard and belt views gain by what the occluders cover.
Do not feed it porous things (single trees, tuft rings, anything alpha-cut): they cannot occlude.

### 6.4 Draw order by shading class. Effort S. Feasible: yes. Owned by lane 3.

Apple: opaque first, then discard and alpha-to-coverage, then translucent (WWDC20, OPENED); NVIDIA: front to back.
Three sorts by `renderOrder`, then object z (mostly constant for our camera-following meshes), then creation order.
Lane 3 ranks this (its #3, -5 to -15% of the scene pass on M1, UNVERIFIED size). It is listed here because it decides
whether any hidden-behind-terrain *fragment* is free; vertex-side culling (6.1-6.3) is independent of it.

### 6.5 Canopy self-occlusion: drop parts that the flower layer hides. Effort M. Feasible: yes. Overlaps lane 2.

What: at near-level views (eye within ~0.5 m of the canopy top), beyond ~8 m, the stems below the top 10-20 cm and all
pods are behind the floret layer. Rings 0 and 1 share part counts (`RINGS`, `fmax 28, pmax 10, seg 8`) so a plant keeps
its shape across the 24 m boundary; the pods and lower stem segments of ring 1 (24-45 m) are the candidate. Make the
draw ranges depend on the camera's elevation above the canopy: the draw ranges are already uniform-driven (slot strides),
so nothing recompiles.
Gain: ESTIMATE 30-50% of ring 0/1 vertices and thin-triangle pixels in G1/G2-type views beyond 8 m (the stem and pod share
is not measured; HARNESS says 410 of 1190 vertices per plant are drawn now); none when looking down (G3, G4, F1).
Needs a look at the shots: the camera sways and the plants lean, so the threshold must keep a margin.

### 6.6 Occlusion queries for single big objects, and for gating passes. Effort S. Feasible: yes.

`mesh.occlusionTest = true` on a proxy (the lake's water strip, the yard group, a bluff shell) and `renderer.isOccluded`,
one frame late. Good for one-bit decisions where a skyline test is awkward (is any water visible, so run the mirror?).
Wimmer and Bittner's caveat applies: with little occlusion the query is pure overhead, so only for objects that cost more
than a query. ESTIMATE: same value as the lake part of 6.3, less precise; take it only if 6.3 slips.

### 6.7 Hi-Z two-phase culling (our own). Effort L. Feasible: partly. Not now.

What it would take: a private low-res depth target of the true occluders only (terrain, bluff shells, buildings, trains;
Unity used the 300 best occluders at 512x256), a compute HZB (copy `MeshletDrawingPipeline.createOcclusion`), the test
folded into the per-plant and per-tuft compute passes we already have, and a phase-two retest for false negatives. The
built-in pipeline cannot be used (section 2). Not worth it until a profile shows that many instances sit behind solid
occluders that 6.3's skyline misses (dense farmyards and towns, R3 and N4 views) and that vertex or compute cost is a
large share. Haar and Aaltonen reported "<10% of geometry rendering" saved on a dense city, and Karis says cone culling
is not worth it; both are from scenes far denser in solid geometry than ours.

### Skip

- GPU compaction of far trees (6.1's CPU wedge list is enough, 64k vertices); frustum-culling them buys almost nothing.
- Backface and cone culling: plants and leaves are double-sided cards; Karis found cones not worthwhile even for
  closed meshes.
- Portals, PVS, precomputed visibility (1.5).
- Multi-draw-indirect (not available in a stock Chrome; our counts need a few indirect draws).
- The built-in meshlet pipeline (rejects our meshes).
- Per-plant occlusion by other plants (porous; no benefit).

## 7. Gaps and open questions

- No per-system GPU split on the M1 Max or the 5070; every gain above is conditional on step 0.
- Sampling MSAA scene depth from compute in three is untested; the HZB would use its own occluder pass instead.
- Metal/Dawn status of multi-draw-indirect, Chrome's shipping version of `indirect-first-instance`, the Far Cry 5
  terrain talk, and Ghost of Tsushima's occlusion detail are UNVERIFIED.
- Occluder coverage by belts, bluffs and yards in typical views is unmeasured (needs a pass over `listBluffs`,
  `beltsAt` and the yard list).
- Section 5 used one seed and the default terrain; a roughness or relief slider moves the numbers.
