# Perf lane 2: LOD, impostors and baking

Written 2026-12-04. Lane 2 of 3 for the frame-time problem (~100 ms GPU at ~3400x1900 on the M1 Max in the sunset view;
target 60 fps at 5120x1440 on the 5070 Ti). Matt's question: which version of a thing should we show at a given
distance: a degraded one, a pre-baked one, or a less intricate one?

Tags: OPENED = page or PDF read this session (PDFs through `pdftotext`). SNIPPET = a search-result summary only.
UNVERIFIED = recalled, or the source was not readable. Every number in the ranked list marked ESTIMATE is ours, from
reading the code; no per-system frame breakdown exists in the repo for the sunset view, so lane 1's measurements
replace them.

## TL;DR

1. **Our cost is pixel cost, so the ladder that matters is shading cost per pixel, not triangle count.** Nanite's own
   slogan is that cost should scale with screen resolution, not scene complexity (OPENED, Karis 2021), and our
   HARNESS notes already say the plant frame is "mostly pixel cost (thin MSAA triangles)". Geometry LOD we mostly
   have (canola prefix rings, far tufts, far crowns, kit instances). What we lack is **shading LOD**: the far canopy
   shell and the terrain run their full near-field fragment shader out to 6 km, and the far-tree fragment runs a
   7-lobe loop on crowns that are 2 px wide.
2. **The published answer for "far ground" is a texture, not geometry or per-pixel procedural shading.** Ghost of
   Tsushima ships an authored far-terrain texture because clump-driven view-dependent shading was too expensive
   (OPENED via our grass-wind lane's transcript read). Battlefield 3 caches its procedural terrain shading in a
   virtual texture: 10-20 ms with shader splatting became 2.5-3 ms (OPENED, Widmark 2011/12). We already have the
   pattern in house: `treeshadow.js` is a 4096^2 world-space cache rebuilt on change.
3. **Do the cheap things first**: (a) a likely draw-order double shading of every ground pixel (terrain, then the
   shell on top of it; one line to test), (b) distance branches inside the shell, terrain and far-tree shaders.
   Then build the ground-albedo cache, then terrain geometry LOD, then a tree ladder.
4. **Impostors** (octahedral atlases, billboard clouds) are real and cheap per pixel but need an in-page bake, give
   up wind and leaf flutter, and our trees already have an analytic impostor (`fartrees.js`). They rank below
   shading LOD and below card thinning for the real aspens.
5. **Determinism is not the blocker.** A bake that is a pure function of (seed, params, snapped origin) is exact by
   construction. History-dependent amortization (temporal reprojection) is the only kind that conflicts, and it
   needs a "finish whole" path, as the storm bake and boids already have.

## Top ranked changes (details in section 4)

| # | Change | Effort | ESTIMATE of gain | Views that gain |
|---|---|---|---|---|
| 1 | Draw the canopy shell before the terrain (or mask the terrain under it): test for double shading | S | 0-20% of frame (large on the 5070 Ti, unknown on TBDR) | every field view |
| 2 | Distance branches in the shell, terrain and far-tree fragment shaders | S-M | 15-30% of those shaders' cost | field and horizon views |
| 3 | Ground-albedo clipmap (procedural virtual texture) for the shell and terrain past ~60 m | L | 20-40% in field views | all but yard close-ups |
| 4 | Terrain geometry clipmap / CDLOD-lite, and a cheap mirror pass | M | 2-6 ms main, 3-5 ms with a lake | valley, lake, high camera |
| 5 | Tree ladder: prefix card thinning 16-350 m, then an in-page octahedral bake | M, then L | 1-5 ms in bluff and belt views | bluff, shelterbelt |
| 6 | Far-tuft pipeline: records only on cell change, compact the draw, fold ring 4 into the cache | M | 0.5-2 ms | pasture, cereal, legume |

## 1. What the sources say

### Geometry LOD

- **Nanite** (Karis, SIGGRAPH 2021 slides; OPENED, https://advances.realtimerendering.com/s2021/Karis_Nanite_SIGGRAPH_Advances_2021_final.pdf).
  Clusters of 128 triangles in a hierarchy; a cluster is drawn only if its simplification error projects to under
  ~1 px, so the switch is "imperceptible" and TAA hides it ("TAA is built to blend subpixel differences over time");
  clusters whose triangles are under 32 px long go to a compute rasterizer; "the cost of rendering geometry should
  scale with screen resolution, not scene complexity". Its limits matter to us: no masked or translucent
  materials, and "not great with aggregates: many tiny things becoming a porous volume: grass, leaves, hair";
  "subpixel partial coverage and prefiltering is especially important for aggregate geometry like leaves and
  grass. Solving that case is still an open question", with a hybrid mesh-plus-volume LOD named as future work.
  Takeaways: (1) our prairie is the aggregate case Nanite does not solve; (2) we have no TAA, so the "error under
  1 px, let TAA smooth it" trick is not available, and every transition needs its own per-instance hashed fade
  (which `canola.js` and `fartufts.js` already do); (3) a secondary write-up (OPENED, https://trickybitsblog.github.io/2024/04/20/nanite.html)
  says pixel shaders run on 2x2 quads, so tiny triangles can be ~25% efficient and a compute rasterizer ~3-4x
  faster for them. That is exactly the cost of our thin far-tuft triangles and far stems under 4x MSAA.
- **Geometry clipmaps** (Losasso and Hoppe 2004; OPENED, https://hhoppe.com/geomclipmap.pdf, and GPU Gems 2 ch. 2,
  https://developer.nvidia.com/gpugems/gpugems2/part-i-geometric-complexity/chapter-2-terrain-rendering-using-gpu-based-geometry).
  Nested regular grids around the viewer, each level half the resolution of the one inside it, drawn as hollow
  rings; a rate that is nearly constant; levels shift toroidally so updates are incremental and capped per frame
  (stop when updated samples exceed n^2); a transition region (n/10 wide in the GPU version) morphs vertex height
  and normal to the next coarser level; fine levels switch off when their extent falls under ~2.5x the viewer's
  height; frustum culling of blocks gives 2-3x. The GPU version uses n = 255, triangles ~5 px wide, and heights
  from a vertex texture (we compute ours from noise, which the paper lists as a clipmap strength: "synthesis").
- **CDLOD** (Strugar 2009; OPENED, `cdlod_paper_latest.pdf` from https://github.com/fstrugar/CDLOD). A quadtree of
  fixed-size grids; each LOD range is twice the previous; the morph area is the last 15-30% of each range; no
  stitching strips; selection on exact 3D distance. Better LOD distribution than nested grids, same per-vertex
  morph.
- **Cluster culling on the GPU** (Haar and Aaltonen, Ubisoft, SIGGRAPH 2015; SNIPPET only,
  https://advances.realtimerendering.com/s2015/aaltonenhaar_siggraph2015_combined_final_footer_220dpi.pdf): 64-triangle
  clusters, per-instance and per-cluster frustum and occlusion culling, index compaction. We already do the
  instance-level equivalent for canola (`canola.js` compute cull, indirect draws).
- **HLOD** (Unreal; SNIPPET, https://dev.epicgames.com/documentation/en-us/unreal-engine/hierarchical-level-of-detail-overview-in-unreal-engine):
  merge actors in a cell into one proxy mesh and material, one draw call. Our scene has few draw calls and
  almost all the cost in fragments, so HLOD buys little (see farmyards below).
- **Microsoft Flight Simulator** (Asobo, GDC 2022 terrain deck; OPENED as text,
  https://WWW.ASOBOSTUDIO.COM/files/inline-images/Designing_Terrain_System_Fuentes_Lionel.pdf). A quadtree of
  tiles keyed to the Bing tile system; the requested LOD depends on the tile's estimated screen size; tiles draw
  with the best data on hand (parent data while a child loads); tiles carry vegetation masks. The deck says
  nothing we could read about tree LOD. Tree billboards and impostors in MSFS are UNVERIFIED (only forum
  inference).
- **Horizon Zero Dawn vegetation** (Sanders, GDC 2018 (listed 2017 elsewhere); OPENED as a garbled auto-transcript,
  https://www.cnblogs.com/cainiao001/p/10635721.html). Grass versions by distance; shadow cascades 0 and 1 draw a
  fixed LOD "as if about 25 m away" so shadows do not pop; per-LOD feature switches (no animated vertex program
  past a distance); alpha scaled down with distance to cut overdraw; the global wind field is sampled finer
  near the player and coarser far away. The numbers in the transcript (vegetation alpha-test ~10% of the frame,
  shadows ~9% to ~6%) are garbled: treat as UNVERIFIED. Placement (van Muijden, GDC 2017, ~250 microseconds for
  100k objects) comes from our grass-wind lane; the PDF is over 10 MB and was not re-opened (SNIPPET).
- **Ghost of Tsushima grass** (Wohllaib, GDC 2021). We have no slides; the grass-wind lane read the full talk
  transcript (https://www.youtube.com/watch?v=Ibe1JBF5i5Y, in `docs/research/grass-wind/01-shipped-games.md`).
  Facts it reports: 15-vertex and 7-vertex blades; a low-LOD tile is twice the size at the same blade count, so
  three of four blades drop per step; high-LOD verts morph toward the low shape near the switch; ~1,000,000
  blades considered, ~83,000 drawn, ~2.5 ms; far normals lerp to a per-clump normal and gloss fades with
  distance; the far field is an authored terrain texture because clump-driven view-dependent terrain shading
  "was too expensive". I confirmed the 15/7 vertex counts and the Godot port's tile density and mesh LOD
  independently (OPENED, https://github.com/2Retr0/GodotGrass, which also notes tile transitions are very
  noticeable).
- **Far Cry 5, Witcher 3 (Gollent, GDC 2014), RDR2 (Bauer, SIGGRAPH 2019)**: talks exist (SNIPPET: GDC Vault and
  SIGGRAPH Advances listings; Witcher 3 uses streamed elevation, control and color clipmaps per a Scribd copy),
  but no readable vegetation-LOD content. The RDR2 deck is a 232 MB PPTX
  (https://advances.realtimerendering.com/s2019/index.htm lists it) that we did not download.
  UNVERIFIED for any claim about far vegetation.

### Impostors

- **Octahedral impostors** (Brucks 2018; Unreal Impostor Baker). The shaderbits post returned only navigation when
  fetched (not read). Read instead: Epic's baker docs (OPENED,
  https://dev.epicgames.com/documentation/en-us/unreal-engine/impostor-baker-plugin-in-unreal-engine): FramesXY
  frames per axis (16 gives 256), the material blends the 3 captured frames nearest the camera, upper-hemisphere
  mode for ground-standing objects, Fortnite uses 12x12 = 144 frames for most distant foliage, 2048 atlases,
  BaseColor plus Normal usually enough, optional parallax from a depth channel, and the card is 8 triangles
  and 9 vertices.
- **three.js ports** (OPENED): a forest demo (https://discourse.threejs.org/t/a-forest-of-octahedral-impostors/85735.md,
  ~200k trees; simplified mesh LOD from ~15 to 100 units, impostor beyond 100; hemi-octahedron, 16 sprites per
  side, 2048 atlas, opaque with an alpha clamp; a commenter's rule that cross-fade is usually unneeded if the swap
  happens when the impostor is no larger on screen than its bake resolution, and that fading draws both LODs; a
  convex-hull card cut ~30% of overdraw) and an earlier, self-described hacky port
  (https://discourse.threejs.org/t/octahedral-impostors-for-three-js/80318). Neither says WebGPU or TSL; assume
  WebGL (UNVERIFIED).
- **Billboard clouds** (Decoret, Durand, Sillion, Dorsey, SIGGRAPH 2003; SNIPPET only, abstract and index pages:
  https://graphics.cs.yale.edu/publications/billboard-clouds-extreme-model-simplification): a set of textured
  transparent planes fitted to a model. Aimed at offline simplification of a known mesh; our trees are procedural
  and cheaper to treat as card clouds already (that is what `trees.js` is).
- **Far forest as a terrain shader** (Bruneton and Neyret 2012): the closest published idea to our shell;
  could not be opened (access denied). UNVERIFIED beyond our earlier lane's snippet.
- Our own `docs/research/trees/07-far-impostors.md` already weighed baked octahedral impostors against procedural
  card impostors and chose procedural; that note tags itself SOURCE or UNVERIFIED throughout.

### Shading LOD and prefiltering

- Ghost of Tsushima (above): normal and gloss lerp to a per-clump value with distance.
- Horizon: per-LOD feature switches and alpha fade (above).
- **LEAN and Toksvig** (Olano and Baker, I3D 2010; SNIPPET, https://userpages.cs.umbc.edu/olano/papers/lean/): filterable
  storage of the normal distribution so specular highlights widen as bumps shrink below a pixel. We already do
  the cheap version in the far-tree, kit and car shaders (footprint-driven fade of fine terms, widened glints).
  Our SYNTHESIS S12 asks whether a Toksvig-style prefilter is needed for gold-by-angle; the clipmap in item 3
  gives it for free through mips and anisotropic filtering.

### Baking and temporal amortization

- **Battlefield 3 terrain** (Widmark, Frostbite; OPENED, https://media.contentapi.ea.com/content/dam/eacom/frostbite/files/gdc12-terrain-in-battlefield3.pdf).
  Shader splatting rendered "very slowly (10-20 ms)" and could not scale in view distance (no multi-pass);
  splatting into a procedural virtual texture exploits frame-to-frame coherency: 32 samples per meter, 256x256
  tiles, full-screen rendering with the texture 2.5-3 ms on PS3, tile compositing 0.2-0.5 ms, a fade factor to
  blend a newly composited tile in; decoration (grass, trees, rocks) is a quadtree of LOD payloads where near-root
  payloads give distance and near-leaf payloads give density, overlapping. This is the closest published match
  to our shell problem.
- **Horizon's clouds** (Schneider, SIGGRAPH 2015; OPENED, https://advances.realtimerendering.com/s2015/The%20Real-time%20Volumetric%20Cloudscapes%20of%20Horizon%20-%20Zero%20Dawn%20-%20ARTR.pdf).
  ~20 ms naive, then a quarter-resolution buffer updating 1 of 16 pixels per 4x4 block each frame, reprojecting the
  previous frame, "10x faster or more" at half resolution with filtering, target ~2 ms; cheap low-detail samples
  at a large step until the density isosurface is hit, then full samples. Our `clouds.js` already has the
  half-resolution pass and the cheap-until-cloud march; the reprojection is the part we do not have, and the only
  published trick here that is history-dependent.
- **Our own precedents**: `treeshadow.js` (4096^2 over 8.2 km, 2 m texels, redrawn when casters, sun or window
  change); the storm impostors in `clouds.js` (baked at the true azimuth, resumable refresh, equal to a whole
  bake within 3/255); the weather and LUT textures (rebuilt on change only).
- Flight-sim style baked far-horizon panoramas: no source opened. UNVERIFIED that any shipped title does it for
  vegetation; Frostbite's virtual texture is the verified relative.

## 2. What we do today, per system (read in `src/`)

| System | Representation by distance | Cost shape | Gaps |
|---|---|---|---|
| Terrain (`world.js`) | One 800x800 grid of 10 m quads over 8 km (641k vertices, 1.28M triangles), camera-snapped; height from noise per vertex (center plus four central differences, road prism cut, yard and valley masks per vertex); one big fragment shader (yard lawn, gravel, noise) | Vertex-heavy and fragment-heavy; drawn again in the lake mirror pass (`lakes.js` comment: mirror ~3 ms fixed plus terrain ~4.5 ms, trees and trestle ~1 ms each, hopper M1, half size) | No geometry LOD at all; a 6 m relief with a 420 m wavelength gets 10 m quads out to 4 km |
| Canopy shell (`plant/canopy.js`) | Polar annulus, 280 log-spaced rings x 384 (107k vertices), 0.3 m to 6 km; per-vertex field, valley and swale lookups; one very large per-pixel shader (field, tramlines, windrows, patch noise, straw, swale, valley woods, wind lean, phase, roads) | Per pixel over every ground pixel; fine terms are band-limited by `fwidth` fades but still evaluated | Fine terms (9 cm cells, 3 cm leaflets) are computed to the horizon and averaged out in math rather than skipped |
| Canola (`plant/canola.js`, `tiles.js`) | Three rings (24, 45, 90 m), 256 / 64 / 16 plants per 16x16 tile via a Bayer prefix, survivors widen x2 and x4, ring 2 has fewer stem segments, no pods; per-plant random fade distance; compute-culled indirect draws | Good, already the GoT / touch-grass scheme | None of note; `lodR0-2` are tunable |
| Far tufts (`fartufts.js`) | Four camera-snapped rings of cells 0.5, 1, 2, 4 m (20-300 m), five triangles per tuft, dithered edges | Compute over all 97k records every frame, then 1.46M vertex invocations every frame (empty records collapse to -10000); thin triangles under 4x MSAA | No compaction (canola has it); records recomputed each frame though cell, color and root are static per cell |
| Near grass (`forage.js`, `cereal.js`, `legumes.js`) | 0.25 m grid to 25 m, keep 1, 1/2, 1/4, 1/8 at 6, 12, 18 m; 5 blades x 8 vertices; similar for cereal and legume | Vertex-side thinning, 40k cells | Fine; 8 vertices per blade for 3 segments |
| Real trees (`trees.js`) | Aspen 372 cards (+49 axes) per tree out to `treeRange` 350 m, real 56-leaf leaves inside 16 m; each card a per-pixel two-grid leaf shader; up to 4096 trees | Card overdraw times a heavy per-pixel shader | No card-count LOD between 16 m and 350 m; every tree draws all 372 cards at 300 m |
| Far trees (`fartrees.js`) | One camera-facing quad per crown, up to 32768 crowns to 5.5 km, per-crown handover at 80-350 m; fragment draws 7 lobes (loop with atan, sin, hash) or a cone | Heavy loop per pixel even for 2 px crowns | The `far` ellipse replaces the lobes visually but the loop runs anyway |
| Farmyards (`farmyards.js`) | Instanced kit (box, gable, bin, half-cylinder, hedge) from CPU records per 200 m cell; shading fades fine detail once a feature is under ~2 px | Few instances (roughly 1 yard per 10 quarter sections) | Fine; HLOD would buy almost nothing |
| Turbines, cars, trains, cattle, birds, insects | Range limits (turbines 9 km, cars 3 km, cattle 3.2 km, insects 38 m); cars thin by range on the CPU; boids steer every third step per bird, staggered | Small | Cattle and car sub-instances have no prefix thinning |
| Clouds (`clouds.js`) | Half-resolution pass, 48-step march, cheap-until-cloud; storms baked into impostors with a resumable refresh | Measured earlier ~4.65 ms (sky-heavy view, half res) | No temporal reuse (deliberate: "fixed per-pixel offsets, no history") |
| Lake mirror (`lakes.js`) | Planar reflector at half resolution, `REFLECT_LAYER` for terrain, rails, trains, trees, bluffs, yards, turbines, power; skipped when the lake is out of the frustum | ~9-10 ms on hopper where it runs (comment) | Draws the full terrain shader into the mirror |

## 3. Cross-cutting: how LOD interacts with our constraints

- **No TAA, MSAA 4x.** Hashed per-instance fade distances (ours) and morphs (GoT, clipmaps) are the right
  transitions; error-under-1 px with TAA smoothing (Nanite) is not available. Alpha-to-coverage trees need MSAA
  and soft-edge rules we already follow.
- **Determinism.** Four kinds of LOD work, in order of risk: (a) pure per-instance or per-pixel functions of
  distance: exact; (b) bakes that are a pure function of (seed, params, snapped world origin): exact if the
  texel grid is world-aligned and shots rebuild whole when anything changed (the `treeshadow.js` pattern; each
  texel is independent so an incremental strip update equals a full rebuild bit for bit); (c) resumable
  amortization with a whole-bake path (the storm refresh, equal to a whole bake within 3/255; boids replay on
  `exact`); (d) temporal reprojection, which is history-dependent: shots must either turn it off or run a settle
  loop. Only (d) conflicts, and only the clouds would want it.
- **Pixel footprint is anisotropic.** At fov 30 deg and 1440 px rows a pixel is 3.7e-4 rad: across the view
  3.7 cm at 100 m, 11 cm at 300 m, 37 cm at 1 km, 1.5 m at 4 km. Along the ground from a 1.7 m eye it is
  stretched by d/h: ~0.5 m deep at 50 m, ~2 m at 100 m, ~20 m at 300 m. So a ground texture of 1 m texels is
  enough from ~50 m outward in depth and from ~300 m across, and mips plus anisotropic filtering do the
  band-limiting that our `fwidth` fades do by hand.
- **Aggregates are the open problem.** Nanite (above) and our own trees/grass notes agree: sub-pixel leaf and
  blade structure is best handled by a prefiltered statistical representation, not geometry. That is the argument
  for the ground-albedo cache and for the far tuft shell color, not for more tuft geometry.

## 4. Ranked changes

Gains are ESTIMATES (ours). Every item keeps shots deterministic unless noted.

### 1. Draw order: stop shading the terrain under the shell (S)

`world.js` adds the terrain mesh first (a fresh `Mesh` on every `createWorld`) and the canopy (hot-cached) after.
three 0.187 sorts opaque objects by `renderOrder`, then by object-origin depth `z`, then by creation `id`
(`RenderList.js` `painterSortStable`). Both meshes sit at the origin, so `z` ties and `id` decides: on a fresh load
the terrain draws first, then the shell over it, so each field pixel runs the terrain's big fragment shader and then
the shell's. After a hot reload of `createWorld` the terrain gets a newer id and the order flips, which would make
frame time depend on reload history (UNVERIFIED hypothesis, a lane-1 measurement should confirm).
- Fix: `canopy.mesh.renderOrder = -0.5` (draw it first so early-Z rejects the terrain behind it on an immediate
  mode GPU), or give the terrain a mask that discards where the shell is opaque.
- Caveat: Apple GPUs are tile-based and resolve visibility per tile, but a shader with `discard` (the shell has
  `maskNode`) and alpha-to-coverage draws can disable the deferral; UNVERIFIED how much of this is already hidden
  on the M1 Max. The 5070 Ti (immediate mode) has no such rescue.
- ESTIMATE: 0-20% of the frame; the biggest swing is on the 5070 Ti. Views: every field view; none in yards or on
  roads where the shell is cut. Feasibility: trivial. Determinism: unchanged (the result is the same pixels).
- Test: toggle the order via the bridge, compare frame time on a field view at 5120x1440. One run.

### 2. Distance branches inside the big fragment shaders (S-M)

The shell and terrain evaluate their near terms to the horizon: 9 cm flower cells, 3 cm leaflets, wheel-track
bands, windrows, 1.6 m mottle. Each is already multiplied by a footprint fade that reaches zero, so the work is
wasted where the fade is zero. Precedents: Horizon per-LOD feature switches, GoT distance normal/gloss lerp, our
own farmyard shaders (fine terms fade at 2 px).
- Do: compute the footprint and `dFdx` terms first (WGSL wants derivatives in uniform control flow; the repo
  already notes this), then wrap each family of fine terms in `If(fade > 0.01)`. For canola beyond ~40 m the
  hashed cells reduce to `mix(gap, gold, cov)` in closed form. Same for `fartrees.js`: `far` and the loop's
  inputs are known before the 7-lobe loop; skip the loop when `far` is 1.
- ESTIMATE: 15-30% of shell, terrain and far-tree fragment cost; ~1-2 ms for the far-tree loop alone in belt-heavy
  views at 5120x1440. Views: all field and horizon views. Feasibility: plain TSL `If`, no new infrastructure.
  Determinism: identical output wherever the fade was already zero; verify by golden hash on a few views
  (expected within a level, since the fades are not exactly zero).
- Sequencing: this is also the specification for item 3, since what stays after the branches is the view-independent
  albedo that item 3 caches.

### 3. Ground-albedo clipmap, a procedural virtual texture for the shell and terrain (L)

Evaluate the view-independent part of the shell and terrain color (crop kind and tint, tramline share, patch
noise, straw share, windrows, swale, valley cover, roads, yards) into camera-centered world-aligned levels, and let
the shell and terrain fragment read it past ~60 m. Per pixel remain the view-dependent terms (gold coverage by
grazing angle, lean and gust sheen, hot spot, tip share) and the cloud and tree shadow multipliers.
- Precedent: Frostbite BF3 (10-20 ms to 2.5-3 ms), GoT's far texture, our `treeshadow.js`. Horizon places the
  split in the same spot (a far texture drives everything at distance).
- Shape (starting values): L0 0.25 m x 1024^2 (256 m), L1 1 m x 2048^2 (2 km), L2 4 m x 2048^2 (8 km), RGBA8 plus
  mips; blend between levels over the last 15-30% of each range (CDLOD) and shift only on a snap of the texel
  size. About 50 MB. Cost to rebuild whole: one evaluation per texel (~12.6M), about one frame's worth of today's
  shell shading; a camera at 25 m/s moves ~0.4 m a frame, so L0 needs a texel row or two per frame.
- Draw the cache by drawing quads into a `THREE.RenderTarget` with `generateMipmaps` (three's WebGPU backend
  regenerates mips after the pass, `WebGPUBackend.js` line ~1601) and set `texture.anisotropy`; that is the
  `treeshadow.js` code path.
- What stays out of the bake: anything time-varying that is not a pure function of (seed, params): gust sheen,
  cloud shadow, hay state that changes with machines (`cutHay`, `u.cutRect`; re-bake the touched texels when the
  state changes, or leave that field on the old path). Night pools and yard lamps stay per pixel.
- ESTIMATE: 20-40% of the frame in field-filled views at both GPUs (ground pixels are most of the screen; the
  shell fragment is the single largest shader). Also gives aliasing and glint prefiltering through mips (SYNTHESIS
  S12), cheap color for far-tuft rings (item 6), and a cheap albedo for the lake mirror (item 4).
- Feasibility: all of it exists in three 0.187 WebGPU (RenderTarget, mips, anisotropy, TSL `texture`); the work is
  splitting one very large `Fn` into an albedo half and a lighting half. Determinism: exact (world-aligned texels,
  pure function of (seed, params, xz)); shots rebuild whole; no history.
- Risk: look regressions where today's per-pixel terms are not truly band-limited (tramlines at grazing). Compare
  by golden pair with the item-2 branches first.

### 4. Terrain geometry LOD and a cheap mirror pass (M)

Replace the single 10 m grid with a geometry clipmap (nested rings; GPU Gems 2 uses n = 255 per level, transition
n/10) or CDLOD (each level 2x the range, morph over the last 15-30%): 10 m quads near, 20 m past ~1.2 km,
40 m past ~2.5 km. The vertex count falls from 641k to roughly 150-200k. The relief is 6 m with a 420 m
wavelength, so the coarse levels lose nothing a pixel can see; the road prism cut (`Hmesh` sinks 2 m under the road
strip) is the constraint: keep the road zone on the fine ring or draw the road mesh to a shorter range.
For the lake mirror (`lakes.js`): draw the terrain with a flat albedo from item 3 and a one-tap lighting model,
skip trees and trestle beyond a range, and consider a quarter-size target; at half size today it is ~9-10 ms on
hopper (the file's own comment).
- ESTIMATE: 2-6 ms in the main pass on the M1 Max (five height evaluations per vertex over 641k vertices),
  3-5 ms where a lake is in view. Views: valley and lake scenes, any raised camera (a flying camera sees the whole
  8 km grid). Feasibility: three has no clipmap, but the grid is already a flat plane with height in TSL; rings are
  a handful of `PlaneGeometry` pieces with instance offsets and a morph factor. Determinism: exact (a function of
  camera position, snapped to the coarsest quad; morphs are per vertex).

### 5. Tree ladder (M, then L)

(a) **Prefix-ordered cards with widen** for the real aspens, the canola trick: order the 372 cards so every
prefix is spread over the crown, draw the first N by distance (1/2 at ~60 m, 1/4 at ~120 m, 1/8 at ~250 m) and
widen the survivors so coverage holds, each with a per-card hashed fade distance. At 300 m all 372 cards draw
today and they overlap heavily. (b) The far-tree `far` branch from item 2. (c) Later, an **octahedral impostor
atlas baked in the page** at load from the tree's own seed-driven geometry: 8 seed variants, a 12x12 hemi grid (the
Fortnite count), albedo plus normal plus depth, a quad per tree from ~120 m to the far-crown handover at ~350 m.
It trades wind, quaking and per-card sun-through-crown for one to three texture taps; the three.js forum demo
swaps at ~100 units and found cross-fading unnecessary when the swap happens near the bake resolution.
- ESTIMATE: (a) 1-3 ms in bluff and belt views; (c) another 1-3 ms and a lot of overdraw, at the cost of the
  look Matt has been tuning (leaf-card shading, sunflecks). Views: bluff, shelterbelt, valley wood edges.
  Effort: (a) M, (c) L. Feasibility: (a) in the existing vertex shader; (c) needs a render-to-atlas pass and a
  view-blend material (no three.js WebGPU/TSL port found: UNVERIFIED, but the Epic doc and the forum demo give the
  recipe). Determinism: exact; the bake is a pure function of the seed, so make it once at load and in shots.
- Not worth it: HLOD for farmyards (about 400 instances in a 6 km disc, ESTIMATE) or turbines (32).

### 6. Far-tuft pipeline (M)

`fartufts.js` runs a 97k-thread compute every frame and 1.46M vertex invocations, most of them empty. Records
depend on the world cell (root, tint, height, color), on the camera (distance fade, dither), and on time (wind
bend). Compute the static record only when the ring crosses a cell, keep only the wind and the fade in the vertex
stage, and compact the draw with an indirect count as `canola.js` does. Fold the outermost ring (150-300 m,
4 m cells) into the ground cache of item 3, since by then a tuft is a pixel or two (GoT shipped a far texture at
this point). Under 4x MSAA these are thin triangles at ~25% quad efficiency (Nanite write-up above).
- ESTIMATE: 0.5-2 ms. Views: pasture, cereal and legume horizons. Determinism: exact.

### 7 and below

- **Clouds** (M, history risk): a quarter-resolution pass with a bilateral upsample is S and deterministic; the
  Schneider 1-of-16 reprojection is the published 10x but needs a settle loop for shots (render N frames with
  the same camera, as the whole-bake paths do). ESTIMATE 1-3 ms; the pass was 4.65 ms in an older sky-heavy
  measurement. Do after lane 1 shows clouds matter at sunset.
- **Simulation LOD** (S): prefix thinning for cattle and car sub-instances (wheels, glows, shadows) by range;
  boids already steer every third step. ESTIMATE under 1 ms; no determinism issue because positions stay pure
  functions of time.
- **Mirror update rate**: rendering the planar mirror every second frame is a classic amortization, but it
  breaks "one frame is one state" for shots; keep it off unless item 4 is not enough.
- **Resolution scale for the far field** (render the shell at a lower resolution and composite): not a published
  terrain technique we could verify; item 3 achieves the same by caching color instead of lowering pixels.

## 5. Answering Matt's question, as a ladder per system

Show the version whose error against the full version is under about a pixel, in the order of cost saved:

| Band | Canola / crops | Grass and tufts | Trees | Ground |
|---|---|---|---|---|
| 0-25 m | Full plants (256 per tile) | Blades 5 per tuft, thinned 1, 1/2, 1/4 | Real leaves (<16 m), cards | Full shader |
| 25-90 m | 1/4, then 1/16 plants, widened | Tuft ring 20-38, 38-76 m | Cards, thinned by prefix (item 5a) | Full shader to ~60 m, then cache (3) |
| 90-300 m | Shell only | Tuft rings 76-300 m (ring 4 folded into the cache, item 6) | Cards to 350 m, impostor band 120-350 m later (5c) | Cache L0/L1, view terms per pixel |
| 300 m-6 km | Shell, cheap albedo (cache) | None | Crown quads, no lobe loop when `far` (item 2) | Cache L1/L2; terrain geometry clipmap rings (4) |

## 6. Open questions

1. Is the ground double shaded today? Item 1's A/B settles it in minutes and sizes everything else.
2. How much of the shell's color is truly view-independent? A first read puts the crop, tint, patch, straw, swale
   and valley terms there and the gold coverage, lean, sheen and hot spot on the view side; the split must be
   checked against the goldens before item 3 is committed.
3. Are mips generated for a `RenderTarget` the cache draws into on both machines (Chrome on Metal and on D3D12)? The backend code says yes (`generateMipmaps` after the render pass); UNVERIFIED in a run.
4. Do the fine terms at 5 deg or less elevation (grazing horizon) average to what the branches assume? Look for
   banding in a golden pair.
5. RDR2, Far Cry 5, Witcher 3 and MSFS vegetation LOD stay UNVERIFIED; a GDC Vault login or the RDR2 PPTX would
   settle them. None of the ranked items depends on them.
