# Ray-traced and ray-traced-like lighting in a browser WebGPU app (research, 2026-12-04)

Question from Matt: would a "ray tracing lighting engine" transform the look? Scope: what is possible in Chrome WebGPU
in late 2026, and which pieces pay off for our scene (a heightfield, millions of instanced blades, a few hundred
buildings and trees) at 5120x1440 and an 8.3 ms (120 fps) budget. Tags: every factual claim carries a source URL;
"from memory, unverified" marks anything we did not open; "ESTIMATE" marks our own arithmetic or guesses.

## TL;DR

1. **Hardware ray tracing is not in Chrome, and not near.** The WebGPU group only opened its acceleration-structure and
   ray-query proposals in October 2026; both are still open PRs, with no Chrome or Dawn shipping plan and no
   chromestatus entry. The only working builds are personal forks (a Brave/Chromium patch on Vulkan, a Firefox build
   behind a pref). A shareable link cannot depend on it.
2. **Software tracing works in compute, but does not fit our scene.** Lumen, ReSTIR GI, voxel cone tracing and radiance
   cascades all assume a static-ish triangle/SDF/voxel scene of limited extent; ours is a km-scale heightfield plus
   procedural blades that cannot live in a BVH. Measured costs from the sources are 3.5 ms at 1600x900 on an RTX 4090
   (radiance cascades) to 8 ms at 1080p on a console (Lumen Epic): far over our budget at 7.4M pixels.
3. **What transforms an open prairie is not path tracing.** It is three things the heightfield makes cheap: long
   low-sun terrain shadows and valley sky occlusion (horizon/sun-visibility map), the sky-visibility plus bounced
   light that Ghost of Tsushima gets from baked-and-relit probes with no ray tracing, and canola-gold bounce from a
   blurred landcover color field.
4. **Ranked picks** (section 4): (1) heightfield sun and sky visibility map, (2) landcover bounce field,
   (3) relit sky-visibility SH probes for yards, bluffs and tree interiors, (4) half-resolution GTAO/contact shadows
   for structures only. All ESTIMATE under about 1.5 ms combined.
5. **Revisit hardware RT** when the two gpuweb PRs merge and a Chrome origin trial appears; watch the links in section 1.

## 1. WebGPU hardware ray tracing: exact status as of 2026-12-04

| Item | Status | Source |
|---|---|---|
| Umbrella issue "Ray Tracing extension" gpuweb#535 | Open since 2020-01-06, labels api/large/wgsl, Milestone 4+, no assignee; last activity 2026-11-11 | https://github.com/gpuweb/gpuweb/issues/535 |
| Acceleration structures: issue #11053 | Open, opened 2026-10-13 by dj2, Milestone 3 (added 2026-10-21), no implementation recorded | https://github.com/gpuweb/gpuweb/issues/11053 |
| Acceleration structures: proposal PR #11054 | Open, opened 2026-10-13, last updated 2026-11-30; defines `GPUAccelerationStructure`, build/compact/refit, feature gate `acceleration-structure`; reviewers still arguing creation API, batching, validation, and an AMD crash reported in wgpu | https://github.com/gpuweb/gpuweb/pull/11054 |
| Ray queries: issue #11055, proposal PR #11056 | Open; on 2026-10-27 the WGSL committee resolved to accept the ray-query text as a proposal (not a spec); open questions on Metal restrictions | https://github.com/gpuweb/gpuweb/pull/11056 , https://github.com/gpuweb/gpuweb/issues/11055 |
| Browser-vendor position | In issue 535, kainino0x wrote in Nov 2023 that hardware RT was at least 1-2 years away, and in Oct 2025 that a browser flag needs a design first and that Dawn has no ray tracing support | https://github.com/gpuweb/gpuweb/issues/535 |
| Chrome release notes | The "What's New in WebGPU" series through Chrome 155-156 never mentions ray tracing, ray query or acceleration structures; the 155-156 post carries a banner that bindless is available for early experimentation (Android, Linux, Windows) | https://developer.chrome.com/blog/new-in-webgpu-155-156 , https://developer.chrome.com/blog/new-in-webgpu-151-152.md.txt |
| Chrome Platform Status | Queries to its public API on 2026-12-04 for "ray query", "ray tracing", "acceleration structure" and "raytracing" all returned zero features | https://chromestatus.com/api/v0/features?q=ray+query |
| Dawn | A GitHub code search for "ray_query" in google/dawn found nothing; the bindless prototype lives in `chromium_experimental_resource_table` (syntax still under discussion). Absence in a search is not proof: treat Dawn RT work as unconfirmed | https://dawn.googlesource.com/dawn/+/main/docs/tint/extensions/chromium_experimental_resource_table.md |

Reading: the proposal author dj2 uses a chromium.org address on the PR commits (inferred from the commit metadata via the
GitHub API, https://github.com/gpuweb/gpuweb/pull/11054), so Chrome people are writing the spec text, but no source
states a Chrome implementation date. **Origin trial or shipped API: none found (unconfirmed absence).**

Working prototypes, none shippable:

- **Chromium/Brave patch.** Adds `GPUAccelerationStructure` and WGSL ray queries behind `chromium-experimental-ray-query`,
  Vulkan only (`VK_KHR_ray_query`), built on Brave 1.97 (Chromium 155) on an RTX 4090; the author calls it an
  experiment not hardened against hostile pages, not upstreamed. It reports hardware vs. software tracing in the Globes
  demo at 1528x761 of 1.41 vs. 1.76 ms in its best case, so even there the win over compute tracing was 1.1-1.4x.
  https://github.com/willwaltz/webgpu-ray-tracing
- **Firefox build.** Exposes wgpu's `EXPERIMENTAL_RAY_QUERY` behind a pref in a local Firefox 161 Nightly (dated Oct-Nov
  2026, tested on a Windows RTX 5070); wgpu 30 exposes ray queries on DX12, Vulkan and Metal. The author warns the pref
  drops strict WebGPU compliance for every page. https://github.com/ocularmagic/web-rayquery

Consequence for fields: a link Matt can share must run on stock Chrome. Hardware RT is a "later, maybe" item that
costs nothing to leave out now. Dawn's bindless work (above) is the nearer-term WebGPU feature that matters to any
software tracer, since scene geometry is otherwise stuck behind fixed bind groups (the WebGPU ReSTIR project below lists
that workaround list explicitly).

## 2. Software approaches from compute shaders

Frame facts we are measuring against: 5120x1440 is 7.37M pixels, 3.56x of 1080p (ESTIMATE, arithmetic). One ray per
pixel at 120 fps is 0.88 Grays/s (arithmetic); the DDGI paper measured 1.5-1.66 Grays/s on an RTX 2080 Ti *with hardware
tracing* (Table 1, https://jcgt.org/published/0008/02/01/paper-lowres.pdf). So even a single hardware-traced
ray per pixel would eat over half a 2080 Ti's throughput; a compute BVH is slower (from memory, unverified).

### 2.1 Lumen software ray tracing (mesh SDFs, global SDF, surface cache)

- **What it gives:** diffuse GI and reflections with dynamic sun and sky, from a global distance field plus a surface
  cache of "cards" that holds lit surfaces. https://dev.epicgames.com/documentation/en-us/unreal-engine/lumen-technical-details-in-unreal-engine
- **Cost:** about 8 ms on next-generation consoles at 1080p internal resolution for GI and reflections at the Epic
  level, with TSR upscaling to 4K; the High level targets 60 fps (same page). The performance guide gives 8 ms (30 fps)
  and 4 ms (60 fps) budgets for GI, reflections, translucency and volumetric fog. https://dev.epicgames.com/documentation/en-us/unreal-engine/lumen-performance-guide-for-unreal-engine
- **Reach and limits:** Lumen Scene covers about 200 m around the camera by default, up to 800 m; beyond that only
  screen traces contribute. Landscape and instanced static meshes are supported; World Position Offset is not; thin
  features leak; large single meshes (a mountain) give poor SDFs (technical-details page above).
- **Fit: poor.** Our view distance is kilometers; blades and crops are WPO-style procedural geometry; the engine needs
  mesh SDF generation, which we have no mesh assets for. The idea worth taking is the split "near accurate tracing, far
  coarse field", which we already do with the atmosphere LUTs.

### 2.2 DDGI / irradiance probes (Majercik et al. 2019)

- **What it gives:** dynamic diffuse GI from a probe grid, updated by tracing rays per probe and blending into octahedral
  irradiance and distance maps; a Chebyshev visibility test reduces light leaks. Paper headline: 6 ms/frame total at
  1920x1080 on an RTX 2080 Ti in the teaser scene. https://jcgt.org/published/0008/02/01/paper-lowres.pdf
- **Cost numbers:** the paper's Table 2 breaks the indirect components down for 32x8x32 probes at 64 rays/probe: ray
  cast 0.8 ms, ray shade 0.4, probe update 0.7, probe sampling for primary shading 0.5, total 2.6 ms on a 2080 Ti (the
  paper notes all probes updated every frame, so adaptive selection would cut it). An author's summary reports about
  1 ms/frame at 1080p, 90 fps in a tuned fixed-time mode, and says DDGI cannot stop leaks through zero-thickness or
  single-sided walls. https://morgan3d.github.io/articles/2019-04-01-ddgi/
- **SDF variant without RT hardware:** SDFDDGI traces analytic SDF primitives in compute, 22x14x32 probes, 1.67 ms total
  at 1080p on an RTX 2080 Ti (probe update 0.70, contact GI 0.41, shading 0.56), but the SDF scene is authored by hand.
  https://ar5iv.arxiv.org/html/2007.14394
- **three.js already ships a probe grid:** `LightProbeGrid` (r187) is a WebGPU L2 spherical-harmonic grid, bake-only, static
  scene, six 90-degree cubemap renders per probe; cost scales with probe count and cubemap size.
  https://raw.githubusercontent.com/mrdoob/three.js/r187/examples/jsm/lighting/LightProbeGrid.js
- **Fit: partial.** A dynamic ray-traced grid is overkill for open ground, where indirect light is almost uniform; it earns
  its cost only in yards, bluffs and under tree canopy. The cheaper variant (section 2.9) captures the same.

### 2.3 ReSTIR GI

- **What it gives:** resamples multi-bounce paths at 1 spp; the abstract reports MSE reductions of 9.3x to 166x versus
  baseline at one sample per pixel, and starts from the premise that hardware-RT GPUs still trace few rays per pixel.
  https://research.nvidia.com/publication/2021-06_restir-gi-path-resampling-real-time-path-tracing
- **Browser status:** one WebGPU ReSTIR project exists (compute-shader tracing, SVGF/ReLAX-style denoiser, FSR2-style
  upscaler), tested on Chrome and Edge, but with no reported frame times. https://c-none.github.io/ray-tracing-on-WebGPU/
- **Fit: poor.** Needs a trace of the whole scene per pixel (7.4M rays per frame at minimum), temporal reuse (conflicts
  with our deterministic single-frame shots, see `docs/research/sky-clouds/SYNTHESIS.md`), and a BVH our blades cannot
  join.

### 2.4 Voxel cone tracing

- **What it gives:** diffuse GI plus AO from a voxelized scene (Crassin et al. 2011). three.js r187 has `VXGINode`:
  default 128 voxels along the longest axis, advice not to exceed 256 because of storage-buffer limits, 2-4 cones,
  static objects, temporal filter requires TRAANode, more expensive than LightProbeGrid.
  https://raw.githubusercontent.com/mrdoob/three.js/r187/examples/jsm/lighting/vxgi/VXGINode.js
- **Fit: poor at our scale.** 256 voxels across even a 2 km window is 8 m voxels (ESTIMATE, arithmetic), too coarse for
  buildings; a clipmap would be a new subsystem. Useful only inside a farmyard, where probes do the same job.

### 2.5 Radiance cascades (3D, in WebGPU)

- A three.js PR (open since 2026-11-05, updated 2026-12-01) adds `webgpu_radiance_cascades`: sparse world-space probes in GPU
  hash tables, rays traced through a three-mesh-bvh BVH, multi-bounce, static geometry, no textures. Stated cost: about
  3.5 ms GPU per frame (2.4 ms tracing) on an RTX 4090 at 1600x900, 539 MB of probe memory that scales with canvas
  size. https://github.com/mrdoob/three.js/pull/35349
- ESTIMATE if cost and memory scale linearly with pixels: our 7.37M pixels is 5.1x of 1600x900, so roughly 18 ms and
  2.7 GB. Not viable as is. Also: pmndrs/gi merged a vanilla WebGPU split-radiance-cascades solver
  (https://github.com/pmndrs/gi/pull/42), unverified beyond the title.

### 2.6 Screen-space GI and AO (GTAO, SSGI)

- **GTAO:** XeGTAO High is about 0.56 ms at 1920x1080 on an RTX 2060, 1.4 ms at 3840x2160 on an RTX 3070; High uses 3
  slices x 6 samples; the depth buffer is a heightfield so thin features at depth discontinuities over-occlude; a
  denoiser is required. https://github.com/GameTechDev/XeGTAO
- **three.js:** `GTAONode` (Activision GTAO, `resolutionScale` 0.5 said to suit most scenes, temporal filtering needs
  TRAANode) https://raw.githubusercontent.com/mrdoob/three.js/r187/examples/jsm/tsl/display/GTAONode.js ;
  `SSGINode` (AO plus one-bounce GI, after SSRT3/GTAO; samples per pixel = slices x steps x 2; presets 1/12 to 3/16 with
  temporal filtering; needs the `rg11b10ufloat-renderable` device feature; no timings given)
  https://raw.githubusercontent.com/mrdoob/three.js/r187/examples/jsm/tsl/display/SSGINode.js
- **ESTIMATE for us:** scaling XeGTAO's RTX 2060 number by pixel count gives about 2 ms at full resolution on a 2060; a
  5070 Ti is several times faster (from memory, unverified), so about 0.6-1 ms full resolution, 0.2-0.3 ms at half.
- **Fit: structures only.** Alpha-tested instanced blades make depth noisy and the AO would shimmer on them; the sources
  above both lean on TAA, which conflicts with our determinism rule. Fine for buildings, cars and bales' contact.

### 2.7 Heightfield terrain shadows and horizon occlusion

This is the family that fits our terrain. Three variants:

- **Ray-marched heightfield shadows.** Soft shadow penumbra comes cheaply from how close the shadow ray passes to the
  surface during the march; Inigo Quilez describes the distance-based version and a terrain version that smooths the
  depth the ray penetrated. https://iquilezles.org/articles/rmshadows , https://iquilezles.org/articles/terrainmarching
  (described from search-result text; formula not opened). A 2020 paper speeds the march up with max-mipmaps and
  dynamic programming: more than 200% faster than uniform stepping, no absolute times in its abstract.
  https://arxiv.org/abs/2005.06671
- **Horizon maps.** Snyder and Nowrouzezahrai 2008: per-texel horizon angles over a set of azimuths, using a height pyramid;
  57 Hz for 256x256 dynamic height fields on an 8800 Ultra including shading (2008 hardware); key lights need only about
  3 azimuths versus 16-32 for a full swath. https://diglib.eg.org/handle/10.2312/CGF.v27i4pp1275-1283 ,
  https://www.microsoft.com/en-us/research/?p=363284 . Timonen and Westerholm 2010: exact horizons, 23 fps at
  1024x1024 with 64 directions on a GTX 280. https://diglib.eg.org/signposting/describedby/75e4011a-f69d-42c8-9148-ec9d275d74e8
- **Line-sweep.** An undated Observable-style notebook computes shadows plus sky visibility (8-direction AO) on a terrain heightmap with a
  per-scanline horizon stack, O(n) in resolution, bakeable into rgba8 textures; its author tried a WebGPU compute
  version and reports no timings. https://rreusser.github.io/notebooks/line-sweep-terrain-lighting/
- **Fit: excellent.** Matches our "terrain is a function" rule, our valleys (Qu'Appelle depth 140 m, per
  `docs/research/valleys/03-valley-roads.md`) and low-sun glory. We already own a 4096^2 world-space sun-occlusion map at 2 m
  texels over 8.2 km that receivers read with one tap (`src/treeshadow.js`); terrain could be one more caster there.

### 2.8 Contact shadows

- Bend's screen-space shadow compute shader (Days Gone, sun light) is published with example code; the post states it
  complements shadow maps by capturing small detail, gives no millisecond cost.
  https://www.bendstudio.com/blog/inside-bend-screen-space-shadows/ (license not stated: check the archive before reuse).
- three.js r187 `SSSNode` follows the same idea: one directional light, `maxDistance` default 0.1 m, advice to keep it
  near 1 m or less, hard edges needing a blur, optional TRAANode.
  https://raw.githubusercontent.com/mrdoob/three.js/r187/examples/jsm/tsl/display/SSSNode.js
- **Fit: low.** Our cars and bales already have hand-placed ground shadows; sub-meter contact shadows would not be seen
  at 32:9 distances except on near grass, where blade depth is noisy.

### 2.9 What the north star actually does: baked and relit probes, no ray tracing

Ghost of Tsushima (our visual north star for grass) stores, per irradiance probe, the sky *visibility* as degree-2 SH plus a
"bounced sky visibility" capture (the world lit by a uniform white sky); at runtime it projects the current sky to SH,
multiplies, convolves with the cosine lobe, and scales by cloud-shadowed sun color. The probe grid is regular, 12.5 m
spacing on the ground and at 1.5, 10 and 30 m above it; sky-to-SH projection takes about 60 microseconds; one
tetrahedral mesh (~5000 probes) or 8x8 grid tiles per frame are refreshed, saturating a base PS4 GPU.
https://www.advances.realtimerendering.com/s2021/jpatry_advances2021.pdf (SIGGRAPH 2021, Patry). That is the
cheapest route to "sky occlusion and bounce" and it needs no hardware or even a BVH.

## 3. Existing WebGPU and three.js examples and projects

All three.js examples below ship in r187 (released 2026-10-30, the version we pin) under `examples/`:

| What | Link |
|---|---|
| SSGI (AO + GI) | https://threejs.org/examples/webgpu_postprocessing_ssgi.html |
| GTAO / AO | https://threejs.org/examples/webgpu_postprocessing_ao.html |
| Light probe volume (L2 SH, bake) | https://threejs.org/examples/webgpu_lightprobes.html (also `_complex`, `_sponza`) |
| VXGI | https://threejs.org/examples/webgpu_vxgi.html |
| Screen-space shadows, contact shadow plane | https://threejs.org/examples/webgpu_postprocessing_sss.html , https://threejs.org/examples/webgpu_shadow_contact.html |
| Godrays | https://threejs.org/examples/webgpu_postprocessing_godrays.html |
| Path tracer (wraps three-gpu-pathtracer) | https://threejs.org/examples/webgpu_renderer_pathtracer.html |
| SSR, TRAA | https://threejs.org/examples/webgpu_postprocessing_ssr_stochastic.html , https://threejs.org/examples/webgpu_postprocessing_traa.html |

(The directory listing was read from the r187 git tree through the GitHub API; the example pages themselves were not
opened, only their source headers.)

- **three-gpu-pathtracer** now has a WebGPU entry point (`three-gpu-pathtracer/webgpu`), compute-shader, built on
  three-mesh-bvh, README says not yet stable. It is an offline-style progressive path tracer, not a real-time lighting
  engine. https://github.com/gkjohnson/three-gpu-pathtracer
- **Radiance cascades in WebGPU:** the three.js PR above, and `n1khy/radiance-cascades-wgsl` (2D/3D, browser demo; claims
  unverified) https://github.com/n1khy/radiance-cascades-wgsl
- **ReSTIR-based WebGPU ray tracer, compute only:** https://c-none.github.io/ray-tracing-on-WebGPU/
- **Other software path tracers on WebGPU** (titles only, not opened): https://github.com/gnikoloff/webgpu-raytracer ,
  https://arxiv.org/html/2407.19977v1
- **Babylon.js forum thread on WebGPU real-time GI** (not opened): https://forum.babylonjs.com/t/webgpu-real-time-global-illumination/51680

## 4. Ranked recommendation (value per ms for this scene)

Costs below are ESTIMATES from the sourced numbers above, to be replaced by `bench` readings at 5120x1440.

1. **Heightfield sun-visibility and sky-visibility map (biggest visual win).** Extend `treeshadow.js`'s world map: bake the
   terrain height window to a texture, then per texel march or sweep toward the sun (horizon-angle, max-mip stepping,
   section 2.7) for cast shadows with a soft penumbra, and an 8-direction horizon sweep for sky visibility. Stored as RG8:
   sun visibility and sky visibility; receivers already take one tap. Wins: Qu'Appelle valley walls and coulees going dark
   at low sun, long bluff and shelterbelt shadows across canola without per-pixel marching, darker, bluer ambient in the valley
   floor. Redraw only when the sun or window moves (as now), tiled across frames. ESTIMATE: a full redraw of 16.8M texels
   at about 32 taps is 0.5 G fetches, on the order of 1-3 ms on a 5070 Ti, so 0.05-0.2 ms amortized, plus about 0.05-0.1 ms
   for the extra channel read. Risk: our terrain is a function, so the window must be baked to a texture first (one
   extra pass on window move).
2. **Landcover bounce field (canola gold onto things).** Blur the landcover albedo color (already the field everything reads)
   into mips; give anything above ground (farm buildings, cars, bales, tree and bluff undersides, turbine towers) a lower-hemisphere
   ambient term of that blurred color times the sun irradiance, the same "bounced light" idea as Patry's yellow bounce from
   leaves (section 2.9, https://www.advances.realtimerendering.com/s2021/jpatry_advances2021.pdf). No source for
   canola specifically: this is our design, justified by `reference/README.md`'s gold-by-angle measurement. ESTIMATE
   0.05-0.15 ms (one mip tap in `shade()`, one small blur on landcover change). It fits the "one ambient/bounce rule" in
   `docs/STYLE.md` and removes the hand-tuned ambient tint.
3. **Relit sky-visibility SH probes for yards, bluffs and tree interiors (GoT style).** Near-camera grid, about 12.5 m on the
   ground plus 1.5, 10 and 30 m levels (Patry's spacing), baked once per seed by software-tracing our *analytic* scene (terrain
   function, crown ellipsoids, building boxes; no BVH of blades), then relit from the live sky SH each time the sun moves
   (60 microsecond sky projection in GoT). Gives enclosed bluff interiors and yard shadow-side ambient their right darkness, and
   replaces the per-material ambient hacks. ESTIMATE: a 2 km window at 12.5 m is about 160x160x4 = 100k probes; bake in a
   few ms of compute at about 64 rays each (arithmetic, plus assumed throughput), runtime one 3D-texture trilinear
   read of 3 textures for L2 per shaded pixel, roughly 0.1-0.3 ms. Medium cost to build; do after 1 and 2.
4. **Half-resolution GTAO (or three's SSGI) on structures only.** Mask to non-blade receivers; spatial denoise only (no
   TAA, to keep shots deterministic). ESTIMATE 0.2-0.3 ms at half resolution from the XeGTAO scaling in 2.6. Lowest priority:
   the visible win is contact darkening at building and tree bases, which a baked cheap ground-contact term (a dark disc
   under each caster, in `treeshadow.js`) may already cover for free.

Do not do now: hardware RT (not available), Lumen-style SDF/card GI, ReSTIR GI, voxel cone tracing, 3D radiance
cascades (all sections 2.x: wrong scene shape or cost), and any temporal accumulation scheme (breaks pure-function shots).

Answer to Matt's question: a "ray tracing lighting engine" would not transform this look and cannot ship in stock Chrome
today. The same visual gains (valley shadow, low-sun terrain shadow, canola-gold bounce, sky occlusion in bluffs) come from
items 1-3, which are heightfield and probe techniques that cost a few tenths of a millisecond.

## 5. Open items and caveats

- No frame times of our own were measured for any of this; every cost in section 4 is an ESTIMATE.
- Not opened (search-result text only): IQ's two articles, Babylon thread, pmndrs/gi PR beyond its title, the two extra
  WebGPU path tracers, `n1khy/radiance-cascades-wgsl`.
- The Chrome status and Dawn conclusions are absences found by search and the chromestatus API; a fresh look at
  https://github.com/gpuweb/gpuweb/pull/11054 , https://github.com/gpuweb/gpuweb/issues/535 and
  https://developer.chrome.com/docs/web-platform/webgpu/news before acting on them is cheap.
- Whether Chrome's default Windows backend (D3D12) will ever host a ray-query path is not stated anywhere we read; the
  one Chromium prototype is Vulkan only (https://github.com/willwaltz/webgpu-ray-tracing).
- The Ghost of Tsushima grass talk's own treatment of grass ambient occlusion was not confirmed (slides not found); the
  lighting talk above covers probes only.
