# 04 - Code: three.js WebGPU/TSL capabilities and open-source grass

Lane 4 of 6. Researched 2026-12-01. Every claim carries a URL that was opened this session. Items from memory that could not be verified are marked UNVERIFIED. Short excerpts carry their license.

Method note: for three.js source, release notes and issues we read the `dev` branch and releases through the GitHub API (`gh api`), which returns the real files. URLs below point at the human-visible GitHub page for the same file. Web pages were read with a fetch tool that summarizes, so numbers quoted from forum posts are as that summary reported them.

## 1. Top findings

1. **Current three.js is r187, released 2026-10-30.** Cadence is roughly every 2 to 3 months: r182 2025-12-10, r183 2026-02-20, r184 2026-04-16, r185 2026-07-01, r186 2026-09-24, r187 2026-10-30. https://github.com/mrdoob/three.js/releases
2. **GPU-driven draw is real and in the box.** `IndirectStorageBufferAttribute` plus `geometry.setIndirect()` makes the WebGPU backend call `drawIndirect` / `drawIndexedIndirect`. The official example `webgpu_struct_drawindirect` has a compute pass write `instanceCount` with `atomicStore`. Indirect compute dispatch (`dispatchWorkgroupsIndirect`) also exists. https://github.com/mrdoob/three.js/blob/dev/examples/webgpu_struct_drawindirect.html and https://github.com/mrdoob/three.js/blob/dev/src/renderers/webgpu/WebGPUBackend.js
3. **Indirect draw is WebGPU-only.** The WebGL2 fallback backend warns "count parameter must be a single number, not IndirectStorageBufferAttribute" and does not support workgroup grids. Anything that uses indirect, atomics or workgroup memory needs a separate CPU-driven fallback path. https://github.com/mrdoob/three.js/blob/dev/src/renderers/webgl-fallback/WebGLBackend.js
4. **The vertex stage can read compute-written storage buffers.** The official TSL guide shows `instancedArray(...)` written in compute and consumed by `material.positionNode` via `.element(vertexIndex)` or instance index. Since r186 read_write storage buffers and atomics are also allowed in non-compute stages. https://github.com/mrdoob/three.js/blob/dev/tsl/content/Guide.md and https://github.com/mrdoob/three.js/releases/tag/r186
5. **Default device limits are the WebGPU minimums.** three.js calls `requestDevice` with `requiredLimits` equal to whatever the app passes (default `{}`), so max storage-buffer binding size is the 128 MiB default, and the buffer-limit ergonomics issue is open (#34344, 2026-08-22). We must pass `requiredLimits` ourselves, or `device`, for large blade buffers. https://github.com/mrdoob/three.js/blob/dev/src/renderers/webgpu/WebGPUBackend.js and https://github.com/mrdoob/three.js/issues/34344
6. **No open-source three.js project we found does compute-culled indirect grass.** Every shipping three.js grass system found (Grassworks, threejs-grass, threejs-field-grass, SimonDev's Quick_Grass) builds blades in the vertex shader from per-instance attributes, with CPU-side tiles and LODs. The GPU-driven pattern lives in Unity (Colin Leung, DKNazar) and in three.js's own meshlet/visibility-buffer pipelines. Compute-culled grass in three.js would be new work, built on well-understood parts.
7. **The strongest shipping evidence for vertex-built blades is `AskAlice/threejs-worldgen`'s `threejs-grass` (Apache-2.0, pushed 2026-11-29).** Tiles of ~25 m, cells of ~5 m, four LODs, smooth blade-by-blade thinning in the shader, frustum-culled tiles, time-budgeted tile builder, deterministic from seed, billboards "several times cheaper" than blades. It targets three r186. It is the nearest living reference to our "seed + code = world" rule. https://github.com/AskAlice/threejs-worldgen/blob/main/packages/grass/README.md
8. **Colin Leung's MIT Unity demo is the best published proof of the GPU-driven pattern at scale:** 10 million instances at 50 to 60 fps on a midrange phone (Adreno 612), using coarse CPU cell culling, then a minimal compute frustum cull, then one indirect draw. https://github.com/ColinLeung-NiloCat/UnityURP-MobileDrawMeshInstancedIndirectExample
9. **Shadows on procedural vertex-built geometry work through node hooks.** `NodeMaterial.castShadowPositionNode` overrides the position used in the shadow pass (documented in the TSL guide). Cascaded shadows exist as `SunLight` (r186, 2 cascades) and `CSMShadowNode` (addon). Grass shadow cost is still the biggest recurring warning (threejs-grass README, GodotGrass README). https://github.com/mrdoob/three.js/blob/dev/tsl/content/Guide.md
10. **Browser support in late 2026 is broad but not universal.** Chrome/Edge 113+ (Windows, macOS, ChromeOS), Safari 26 on Apple OSes, Firefox 141 on Windows and 145/147 on Apple Silicon Mac. Linux is partial (Chrome 144 Intel Gen12+, 147 NVIDIA on Wayland; Firefox Linux nightly only). caniuse reports 88.63% global. A real WebGL2 fallback path is still needed for Linux and older devices. https://github.com/gpuweb/gpuweb/wiki/Implementation-Status and https://caniuse.com/webgpu

## 2. three.js WebGPU/TSL capability table

Version column is the first release in which we saw the feature, or "r187 (present)" when we only confirmed it exists on `dev`/r187.

| Feature | Supported? | Version | Source | Notes |
|---|---|---|---|---|
| WebGPURenderer with automatic WebGL2 fallback | yes | r187 (present) | https://threejs.org/manual/en/webgpurenderer (page returned 404 when fetched; evidence is the backend source) https://github.com/mrdoob/three.js/blob/dev/src/renderers/webgl-fallback/WebGLBackend.js | Import from `three/webgpu`. Adapter request uses `featureLevel: 'compatibility'`, so Compatibility-mode devices are tolerated. |
| TSL compute (`Fn(...)().compute(count, [wg])`, `computeKernel`) | yes | r187 | https://github.com/mrdoob/three.js/blob/dev/tsl/content/Guide.md | r187 (breaking): `renderer.compute(node, dispatchSize)` throws if node was made with `compute(count)`. Use `computeKernel(workgroupSize)` for explicit dispatch. |
| Storage buffers (`storage`, `instancedArray`, `attributeArray`, `StorageBufferAttribute`) | yes | r187 | Guide.md (same) | `.toReadOnly()` available. `instancedArray` = `StorageInstancedBufferAttribute`. |
| Atomics (`atomicAdd`, `atomicStore`, `.toAtomic()`, struct fields with `atomic: true`) | yes (WebGPU only) | r187 | Guide.md; example `webgpu_struct_drawindirect` | Not available in the WebGL2 fallback. |
| Workgroup memory (`workgroupArray`) and barriers (`workgroupBarrier`, `storageBarrier`) | yes (WebGPU only) | r187 | Guide.md | TSL unit tests for workgroups, atomics, barriers, subgroups landed in r186 (#34431). |
| Subgroup ops (`subgroupAdd`, `subgroupBallot`, ...) | yes (feature-gated) | r187 | Guide.md | Needs the `subgroups` adapter feature; three.js requests every feature the adapter has. |
| Vertex stage reads storage buffers | yes | r187 | Guide.md compute-geometry example | Compute writes `attributeArray`, material `positionNode` reads `.element(vertexIndex)`. |
| read_write storage and atomics in non-compute stages | yes (partial in spec terms) | r186 (#33626) | https://github.com/mrdoob/three.js/releases/tag/r186 | WebGPU spec restricts writable storage in the vertex stage. UNVERIFIED how three.js handles that at the WGSL level. Do not rely on vertex writes. |
| Indirect draw (`IndirectStorageBufferAttribute`, `geometry.setIndirect`) | yes (WebGPU only) | r187 | https://github.com/mrdoob/three.js/blob/dev/examples/webgpu_struct_drawindirect.html ; WebGPUBackend.js lines ~2187 to 2223 call `drawIndexedIndirect` / `drawIndirect` | Indexed layout is 5 uint32, non-indexed 4. Multiple offsets supported (array of offsets). |
| Indirect compute dispatch | yes (WebGPU only) | r187 | WebGPUBackend.js `dispatchWorkgroupsIndirect` | Open bug #32168: indirect buffer not accessed inside a compute function errors. https://github.com/mrdoob/three.js/issues/32168 |
| Indirect draw interplay with `InstancedMesh`/shadows | UNVERIFIED | - | - | Example uses a plain `Mesh` with `count`. `webgpu_particles` uses `setIndirect` on a geometry. We did not find a case with indirect + shadow pass. Needs a spike. |
| GPU-driven culling with indirect draws, as a library pipeline | yes, experimental | r187 | https://github.com/mrdoob/three.js/blob/dev/examples/jsm/pipelines/MeshletDrawingPipeline.js and example `webgpu_meshlets_instanced` | Cluster culling, LOD and occlusion on GPU for instanced meshes. Rejects skinned, batched, morphed meshes and GPU-written instance matrices. Supports `positionNode` deformation through `createDeformation`, with several nodes marked unsupported. Not designed for per-blade grass. |
| Instancing: `InstancedMesh`, `InstancedBufferGeometry`, `mesh.count` | yes | r187 | official `webgpu_instance_*`, `webgpu_instancing_morph` examples (listed via GitHub API) | Instance matrix can be a `StorageInstancedBufferAttribute` for normal rendering, but the meshlet pipeline does not accept that. |
| Practical instancing limit | no hard cap found | - | forum advice https://discourse.threejs.org/t/performance-optimizing-3m-instanced-grass-in-three-js/81286/4 | Limits are triangle throughput and overdraw, not instance count. The forum advice: ~3M total triangles budget, use clumps or quads. MAX_INSTANCES in the meshlet pipeline is 2^24. |
| Max storage buffer binding size | partial | r187 | https://github.com/mrdoob/three.js/issues/34344 ; MeshletDrawingPipeline.js `DEFAULT_MAX_BINDING_SIZE = 134217728` | Default 128 MiB. Pass `requiredLimits` (or a `device`) to raise. |
| Cascaded shadow maps | yes | r186 | `SunLight` (#34221, 2 cascades) https://github.com/mrdoob/three.js/blob/dev/examples/webgpu_lights_sunlight.html ; `CSMShadowNode` addon https://github.com/mrdoob/three.js/blob/dev/examples/webgpu_shadowmap_csm.html | CSM addon is by StrandedKitty (three-csm). |
| Shadows for vertex-displaced / procedural geometry | yes via `castShadowPositionNode` | r187 | Guide.md | Must repeat the vertex logic (wind, blade build) in the shadow position node. |
| Shadow caster pass for indirect/GPU-culled instances | UNVERIFIED | - | - | See spike list in section 5. |
| Post-processing (TSL `RenderPipeline`/pass nodes, MRT, bloom, SSAO, SSGI, SSR, DoF, motion blur, TRAA, SMAA, FXAA, godrays) | yes | r187 | examples `webgpu_postprocessing_*` listed via GitHub API | r186 added shared depth textures between passes. |
| Reversed depth buffer | yes | r187 | https://github.com/Makio64/advanced-threejs-tsl-webgpu-rendering (mentioned, no date) | Matters for far-draw-distance terrain. |
| Compute in WebGL2 fallback | partial | r187 | WebGLBackend.js lines 885 to 942 | Single invocation count only. No workgroup grids, no indirect. Implemented through transform feedback style code for `instancedArray` attributes. |
| Timestamp queries / Inspector | yes | r187 | WebGPUBackend `hasTimestamp`; `examples/jsm/inspector` | Use for the per-pass cost numbers we will need. |
| Browser support | yes/partial | late 2026 | https://github.com/gpuweb/gpuweb/wiki/Implementation-Status , https://web.dev/blog/webgpu-supported-major-browsers (2025-11-25), https://caniuse.com/webgpu | Chromium 113+ Win/macOS/ChromeOS, Chrome Android 121+ (Android 12+), Linux: Intel Gen12+ in 144, NVIDIA Wayland in 147, else flag. Firefox: Windows 141, Apple Silicon 145 (macOS 26+) and 147 (all macOS), Linux nightly only, Android flag. Safari 26 on macOS/iOS/iPadOS/visionOS. caniuse 88.63% global usage supported or partial. |

Known issues relevant to large vegetation (open as of 2026-12-01, first page of GitHub issue search only; page 2 not read):

- #33821 material initialization extremely slow versus WebGLRenderer. https://github.com/mrdoob/three.js/issues (search result page)
- #32735 inefficient compute pipeline caching.
- #33795 StorageTexture compute writes not visible to a `texture()` binding in the same frame. This matters for our shared fields (compute writes wind or trample map, material reads it). We need a spike to check the ordering.
- #31805 shader rebuild when adding a second InstancedMesh with identical geometry and material (r187 notes show fixes: "Share builds between instanced meshes with `referenceAttribute()`" #35007, "Fix shader reuse for instanced meshes" #34872, so likely mitigated; confirm).
- #31221 and #31250: `instancedArray.element` bugs on the WebGL2 fallback. Fallback semantics differ from WebGPU.
- #35086 `compileAsync()` does not compile shadow pass pipelines (first-shadow hitch).
- #35087 BatchedMesh per-camera visibility for shadow casters.

Source for the issue list: https://github.com/mrdoob/three.js/issues?q=is%3Aissue+is%3Aopen+WebGPU+%28instancing+OR+indirect+OR+storage+OR+shadow%29 (first page only).

## 3. Implementations

### 3.1 three.js WebGPU / TSL

**Three.js Grassworks (Muhammad Bilal, techredux)**
- URL: https://grassworks.techredux.co ; forum: https://discourse.threejs.org/t/high-performance-grass-rendering-in-three-js-webgpu/94175 ; earlier thread https://discourse.threejs.org/t/migrating-my-grass-system-to-webgpu-and-making-a-robust-grass-plugin/92893
- License: commercial, $100 one-time, full readable source plus minified build included, Grassworks Commercial Software License Agreement. Source is paid, so we can read the published devlog only, and should not copy.
- Last activity: v1.3.0, 2026-11-16 (per forum thread).
- Architecture: tiled, camera-centered infinite field; instanced blades or billboards; per the author "most of my work is done in vertex shader"; per-blade frustum culling on visible tiles to cut fragment work; four LODs with spatial-dither crossfade where lower LODs keep a subset of the higher LOD's blades in the same positions; influence map that follows the camera for interaction, up to 8 objects in the older version; grass maps and color maps accept any `THREE.Texture`.
- Numbers: locked 60 fps at 1440p on an M1 Mac in the author's earlier version (about 40 fps before optimization). No blade counts published on the pages we read. Forest demo: 27 to 35 fps on M1 at max settings, 40 to 50 fps on an iPhone 16 Pro at high settings (https://discourse.threejs.org/t/forest-environment-built-with-three-js-and-webgpu/96126). Devlog has 8 parts including "Making Grass Scale" and "Making LOD Work" (https://grassworks.techredux.co/devlog, index only; individual articles not opened).
- Adopt: the LOD scheme where lower LODs are strict subsets of higher LODs (stable blade identity, dither-faded); an influence map in camera space with temporal fade; grass maps as plain textures that other systems can drive.
- Avoid: copying anything from the paid source. Its approach is vertex-heavy and fill-rate-bound by the author's own statement.

**threejs-grass in AskAlice/threejs-worldgen**
- URL: https://github.com/AskAlice/threejs-worldgen/tree/main/packages/grass
- License: Apache-2.0. Last activity: pushed 2026-11-29. 5 stars. Tested with three r186.
- Architecture: tiles (default 25 m) split into ~5 m cells; per-cell blade count follows 4 LODs and `density`; blades generated on the CPU with seeded hashes and cached per cell so LOD changes are a copy; one instanced mesh per tile with per-instance attribute buffers; density interpolated and blades removed one by one in the shader; frustum-culled tiles; time-budgeted tile builder (`buildBudget`); height from a baked heightfield sampler; wind with gusts; up to 16 interactors; grass-map textures; billboard mode; shadows with a `shadowDistance` (default 20 m).
- Numbers: none published. README guidance: `density` and first two LODs dominate cost; shadows next; billboards "several times cheaper"; cap pixel ratio around 1.5 because grass is fill-rate heavy.
- Adopt: the "fields" shape (heightfield sampler, grass map, interactor list as shared inputs); deterministic seeded cells; the cache-and-copy LOD rebuild; the performance advice above.
- Avoid: CPU tile generation as the main path (we want blades generated from fields on the GPU); WebGPU-only claim with silent fallback.
- Same repo also has `threejs-heightfield`, `threejs-scatter`, `threejs-biomes` that share one ground-height contract, close to our principle of shared fields. https://github.com/AskAlice/threejs-worldgen

**threejs-field-grass (Matthew Kissinger)**
- URL: https://github.com/matthew-kissinger/threejs-field-grass
- License: MIT. Pushed 2026-08-25. 7 stars. Requires three 0.185.x (narrow peer range because TSL moves).
- Architecture: deterministic baked scatter (`tufts.bin`, prefix-safe quality tiers so a lower tier is a prefix of a higher one); authored multi-blade tuft geometry, one instanced draw per layer; TSL-only material with three-octave wind; a bounded directional deformation field ("wake") with up to 16 bodies and a monotonic recovery curve; WebGPU with WebGL2 fallback through one material path.
- Numbers: demo has 18,000 tufts and 126,000 blades in one draw. Small, but a clean design.
- Adopt: prefix-safe quality tiers (order the seeded blade list so a prefix is a valid lower density, which is the same subset idea as Grassworks LOD); a strict `npm run test:webgpu` that fails if the WebGL2 fallback is silently chosen; settling-wake interaction field.
- Avoid: the fixed small counts; baked binary scatter (we want code, not baked data).

**SimonDev Quick_Grass**
- URL: https://github.com/simondevyoutube/Quick_Grass . MIT. Last push 2023-11-16. 234 stars. WebGL (GLSL), not TSL.
- Architecture: its README says it follows the GDC Ghost of Tsushima grass talk (https://www.gdcvault.com/play/1027033/Advanced-Graphics-Summit-Procedural-Grass). `InstancedBufferGeometry` with 3072 blades per 10 m patch (`NUM_GRASS = (32*32)*3`, `GRASS_PATCH_SIZE = 10`), two LOD meshes (1 and 6 segments) switched at 15 m, max distance 100 m; blade position, hash, lean, color, wind noise and heightmap sampling in the vertex shader. Source: `src/base/render/grass-component.js` and `public/shaders/grass-lighting-model-vsh.glsl`.
- Adopt: the Ghost of Tsushima blade model (bezier-like bend, per-blade hash from world position, grass-allowed mask from terrain type) as the reference look. It is also the "no per-blade state" shape we want.
- Avoid: patch-granular LOD popping, fixed small distance, GLSL (needs a TSL port).

**al-ro grass**
- URL: https://al-ro.github.io/projects/grass . License not stated on the page. 100,000 instances of an 8-triangle quad, `InstancedBufferGeometry`, two sine waves for wind, no LOD. Historical reference only.

**dgreenheck/webgpu-claude-skill**
- URL: https://github.com/dgreenheck/webgpu-claude-skill . MIT. README "last updated April 1, 2026", aligned with three r183+. 1.3k stars. Contains `compute-shaders.md`, a particle example and compute template. No grass, no indirect. Useful as TSL API reference for agents, not as a grass source.

**ck42bb/procedural-grass-threejs (skill)**
- URL: https://skills.cat/skills/ck42bb/procedural-grass-threejs . Our fetch returned 403, so the only evidence is the search-result summary: "WebGPU-first pipeline using compute placement and storage buffers, with a WebGL fallback using CPU placement and InstancedMesh; multi-layer wind". UNVERIFIED in detail. Not read: architecture, license, activity. Treat as a pointer, not as evidence.

**Makio64/advanced-threejs-tsl-webgpu-rendering**
- URL: https://github.com/Makio64/advanced-threejs-tsl-webgpu-rendering . One commit, license not visible on the page. A markdown guide (17 sections) on TSL and WebGPURenderer optimization: workgroup sizing, shared memory, subgroups, atomics, partial buffer updates, MRT post-processing, reversed depth. No grass, no indirect. Useful as a performance checklist.

**Other three.js grass repos seen but not read in depth (activity only):** `jawshlev/grass-lab` (TSL, WebGPU plus WebGL2 fallback, pushed 2026-10-12, no license), `tigerabrodi/grass-webgpu` (pushed 2026-04-17), `DavisHYang/Grass` (Quick_Grass-inspired, pushed 2026-08-09). Also forum threads: "Over 1 Million Blades at 60 FPS" (https://discourse.threejs.org/t/real-time-grass-simulation-in-the-browser-over-1-million-blades-at-60-fps/82808/5; page body not retrievable, claim is title only) and "Interactive Grass with Multi-Player Physics and Wind" (https://discourse.threejs.org/t/interactive-grass-with-multi-player-physics-and-wind-fps-friendly-and-suitable-for-games/87994, not opened).

**three.js official examples relevant to us:** no official grass example exists. Closest: `webgpu_struct_drawindirect`, `webgpu_particles` (indirect on a fire sprite geometry), `webgpu_compute_particles*` (rain, snow, fluid), `webgpu_compute_birds`, `webgpu_instance_*`, `webgpu_shadowmap_csm`, `webgpu_lights_sunlight`, `webgpu_tsl_procedural_terrain`, `webgpu_meshlets_instanced`. List from `gh api repos/mrdoob/three.js/contents/examples?ref=dev`. License MIT.

### 3.2 Other engines and engine-agnostic

**Colin Leung (NiloCat), UnityURP-MobileDrawMeshInstancedIndirectExample**
- https://github.com/ColinLeung-NiloCat/UnityURP-MobileDrawMeshInstancedIndirectExample . MIT. Last push 2020-11-25 (Unity 2019.4). 1,715 stars.
- Architecture (from README): CPU cell frustum cull, then a minimal compute GPU frustum cull, then one `DrawMeshInstancedIndirect` call.
- Numbers: 10 million instances at 50 to 60 fps on a Samsung Galaxy A70 (Adreno 612) at draw distance 125; 30 fps on Adreno 506 at draw distance 75. Cost tracks visible blades, not total.
- Adopt: two-level cull (coarse cells on CPU or in a cheap compute, then per-blade in compute) into a compacted instance buffer, single indirect draw. This is the pattern for our GPU-driven path.
- Avoid: no LOD, no wind model of note; old Unity.

**DKNazar grass-renderer-demo-unity**
- https://dknazar.github.io/grass-rendering-demo (write-up), repo https://bitbucket.org/DKNazar/grass-renderer-demo-unity (not opened). Unity 2023.2.20f1. License not stated.
- Architecture: compute pass generates blade positions from height and normal maps (1 blade per m^2 with jitter), a compute pass writes repulsion into a decaying flow map, a compute pass culls 16x16 chunks into an append buffer and updates the indirect args, `DrawIndirectInstance` draws. Per-chunk culling instead of per-blade to cut test count. Map generation by a top-down orthographic render.
- Adopt: heightmap-driven blade generation, flow-map-with-decay for trample, chunk-level cull.
- Numbers: none given.

**JChunX/Vulkan-Grass-Rendering and LanLou123/Real-Time-Grass-Rendering**
- https://github.com/JChunX/Vulkan-Grass-Rendering , https://github.com/LanLou123/Real-Time-Grass-Rendering . Both implement Jahrmann and Wimmer 2017 (paper, no official code found: https://www.cg.tuwien.ac.at/research/publications/2017/JAHRMANN-2017-RRTG/). JChunX license not stated; pushed 2023-10-30.
- Architecture: each blade is a Bezier curve (v0 position, v1 guide, v2 tip, plus up, direction, height, width); tessellation refines the quad; physics is gravity, wind, and a Hooke recovery force; culling by orientation, view frustum, distance.
- Numbers (JChunX): all-cull 250 / 90 / 34 fps at 2^18 / 2^20 / 2^22 blades; no culling 100 / 32 / 9. Frustum culling is the biggest saver. (Hardware not stated in the page we read.)
- Adopt: the blade model (3 control points plus length-preserving bend) and the cull trio. Note WebGPU has no tessellation stage, so the quad must be a fixed strip with N segments.
- Avoid: tessellation (not available), per-blade physics state (violates "fields, not agents").

**GodotGrass (2Retr0)**
- https://github.com/2Retr0/GodotGrass . MIT. Last push 2024-08-16. 708 stars.
- Architecture: GDC Ghost of Tsushima style; `MultiMeshInstance` tiles with a density and a high or low blade mesh; positions generated on the CPU; scrolling Perlin texture wind at several frequencies plus simplex warp; no interaction; author says shadows have a "very high performance cost"; compute is suggested as future work.
- Godot constraint (relevant to the later port): `MultiMesh` cannot read a GPU-written buffer, and frustum culling is whole-multimesh, so culling means splitting into chunks. https://leonstansfield.github.io/Posts/rendering_dense_foliage_in_godot/rendering_dense_foliage_in_godot.html and the search summary of https://github.com/godotengine/godot-docs/issues/4834 (not opened). A reduz design gist for a GPU-driven Godot renderer exists but is a design document (https://gist.github.com/reduz/c5769d0e705d8ab7ac187d63be0099b5, not opened).
- Consequence for the Godot port: assume a chunked-MultiMesh path with CPU-driven chunk visibility, or a custom `RenderingDevice` path. Design the three.js version so tile data is the unit that ports.

**Others noted, not opened beyond search results:** z4gon/grass-compute-shader-unity (Unity compute grass), forkercat gists porting Colin Leung's geometry-shader grass to URP compute (https://gist.github.com/forkercat/d044600567bfd6d94d5a7d6201b5b4dc), Acerola's GPU culling videos (cited by Godot forum, not opened), GPUOpen mesh-shader grass (https://gpuopen.com/learn/mesh_shaders/mesh_shaders-procedural_grass_rendering/, not opened). No Shadertoy grass shader was examined in this lane; UNVERIFIED whether a useful field-shader reference exists there.

## 4. Recommended architecture

Evidence says three things. (a) Everything that ships in three.js today is vertex-built, tile-and-LOD, CPU-orchestrated, and tops out in the hundreds of thousands to low millions of blades at 60 fps on laptop-class hardware (Grassworks M1 1440p locked 60; million-blade threads). (b) The GPU-driven recipe (cell cull, compute frustum cull, one indirect draw) demonstrably reaches 10M instances on a weak phone in Unity. (c) three.js r187 has all the parts: compute, storage in the vertex stage, atomics, indirect draw, `castShadowPositionNode`.

**Proposal: a two-path design with one shared blade function.**

1. **Blade is a pure function of (seed, cell id, blade index).** Position, height, lean, color, clump membership come from integer hashes plus samples of shared fields (height, normal, moisture, clump, wind, trample). No stored per-blade state. This is the Quick_Grass / threejs-grass shape and satisfies "fields, not agents".
2. **Path A (default, works everywhere, including the WebGL2 fallback): tile + instanced vertex-built blades.** Tiles around the camera, 4 LODs where each lower LOD is a prefix subset of the higher one (field-grass "prefix-safe tiers" and Grassworks "subset LOD"), dithered crossfade in the vertex shader, billboard tuft layer for the far field. Tile geometry comes from the same hash function, evaluated in a compute pass on WebGPU or on the CPU for the fallback. This path alone should meet "millions of blades" at the near-field only if the visible count is bounded by LOD, so the LOD ladder is the main performance tool, not the instance count.
3. **Path B (WebGPU only, behind a flag until proven): compute-culled indirect draw.** Per frame: coarse tile visibility on the CPU, then a compute pass over visible tiles' candidate blades that tests frustum plus distance plus density-thinning (hash against LOD threshold), appends survivors to a compacted `instancedArray` with an atomic counter, writes the counter into an `IndirectStorageBufferAttribute` (4 uint32 non-indexed, 5 indexed), and the blade material reads the compacted buffer in `positionNode`. This is Colin Leung's pipeline expressed in TSL.
4. **Shared fields as textures and storage buffers**, written by compute, read by blade materials: height and normal (baked from the terrain function), wind (analytic plus a low-res advected texture), trample (camera-following influence map with temporal decay, the Grassworks and DKNazar pattern). Spike required for #33795-style same-frame ordering.
5. **Shadows:** cascaded `SunLight` or `CSMShadowNode`; grass casts only within a short `shadowDistance` (20 m default in threejs-grass) using `castShadowPositionNode` that repeats the blade build; far grass receives baked or terrain-derived shading instead.
6. **Device limits:** create the renderer with `requiredLimits` (or a pre-made `device`) for `maxStorageBufferBindingSize` and `maxBufferSize`, because the default 128 MiB is a hard wall for compacted blade buffers (#34344).
7. **Test discipline:** copy field-grass's strict "fail if the WebGL2 fallback was silently chosen" check, plus the Timestamp-query Inspector for per-pass cost, so every claim about frame time has numbers.
8. **Portability to Godot:** keep the unit of work as a tile of N blades plus field textures, with the blade function as a small, pure routine. In Godot that maps to a chunked MultiMesh with a vertex shader, which is also the proven Godot route.

Why not only vertex-built tiles: it caps near-field count by CPU-side tile churn and overdraw, and gives no per-blade cull. Why not only GPU-driven: it excludes the WebGL2 fallback and Linux/Firefox users in 2026, carries the open indirect issue (#32168) and the unverified indirect plus shadow interplay, and Godot cannot consume it.

Evidence strength: moderate. No benchmark in this lane was run by us; all numbers are third-party and self-reported.

## 5. Open questions

1. Does `geometry.setIndirect()` work with a vertex-built blade whose position comes from a compute-written storage buffer, including in the shadow pass (`castShadowPositionNode`)? Spike: adapt `webgpu_struct_drawindirect` to read a compacted `instancedArray`.
2. Can the compute cull and the draw share one command encoder submission in three.js, and does `renderer.compute` ordering guarantee visibility to the render pass in the same frame (cf. #33795 for storage textures)?
3. What is the real cost of vertex-stage storage reads on Apple Silicon, Intel iGPU and NVIDIA vs instanced attributes? Needs timestamp-query measurements.
4. How does the `maxStorageBuffersPerShaderStage` limit (default 8 on WebGPU) constrain our material when it reads blades, wind, trample, height and clump? UNVERIFIED; check the WebGPU spec limits table and three.js binding behavior.
5. How much of a 4-LOD, prefix-subset scheme can run purely in the hash (no per-tile CPU build)? threejs-grass still builds on the CPU; we want to know if the compute path removes the need.
6. What happens to the WebGL2 fallback for `instancedArray` reads and compute (issues #31221, #31250)? We may need to write the fallback as a separate CPU-generated path, not a TSL-compatible one.
7. Fill-rate: both Grassworks and threejs-grass say grass is fragment-bound at high DPR. Is an alpha-less, geometry-only blade with a depth prepass cheaper? The Grassworks author judged a prepass unlikely to help (forum, 2025-08); we have no measurement.
8. Grassworks license terms and devlog internals are behind a paywall for source, and we did not open individual devlog articles (the one URL we guessed returned 404). Worth reading Parts 3 and 4 if we want their LOD details.
9. Is Safari 26 feature-complete for what TSL requests (subgroups, indirect-first-instance, timestamp queries)? The implementation-status page we read did not list these per feature.
10. Our Vale/house-style note: this file is a research record, American spelling used throughout.

## Sources opened (index)

- https://github.com/mrdoob/three.js/releases (and `gh release view r186 / r187`)
- https://github.com/mrdoob/three.js/blob/dev/examples/webgpu_struct_drawindirect.html
- https://github.com/mrdoob/three.js/blob/dev/examples/webgpu_particles.html
- https://github.com/mrdoob/three.js/blob/dev/src/renderers/webgpu/WebGPUBackend.js
- https://github.com/mrdoob/three.js/blob/dev/src/renderers/webgl-fallback/WebGLBackend.js
- https://github.com/mrdoob/three.js/blob/dev/tsl/content/Guide.md
- https://github.com/mrdoob/three.js/blob/dev/examples/jsm/pipelines/MeshletDrawingPipeline.js
- https://github.com/mrdoob/three.js/issues/34344 , /32168 , and the open-issue search page
- https://github.com/gpuweb/gpuweb/wiki/Implementation-Status
- https://web.dev/blog/webgpu-supported-major-browsers
- https://caniuse.com/webgpu
- https://discourse.threejs.org/t/high-performance-grass-rendering-in-three-js-webgpu/94175
- https://discourse.threejs.org/t/migrating-my-grass-system-to-webgpu-and-making-a-robust-grass-plugin/92893
- https://discourse.threejs.org/t/forest-environment-built-with-three-js-and-webgpu/96126.md
- https://discourse.threejs.org/t/performance-optimizing-3m-instanced-grass-in-three-js/81286/4
- https://grassworks.techredux.co and /devlog
- https://github.com/AskAlice/threejs-worldgen (packages/grass README and `grass-tiles.ts`)
- https://github.com/matthew-kissinger/threejs-field-grass (README, ORIGIN.md)
- https://github.com/simondevyoutube/Quick_Grass
- https://github.com/dgreenheck/webgpu-claude-skill
- https://github.com/Makio64/advanced-threejs-tsl-webgpu-rendering
- https://al-ro.github.io/projects/grass
- https://github.com/ColinLeung-NiloCat/UnityURP-MobileDrawMeshInstancedIndirectExample
- https://dknazar.github.io/grass-rendering-demo
- https://github.com/JChunX/Vulkan-Grass-Rendering
- https://github.com/2Retr0/GodotGrass
- https://leonstansfield.github.io/Posts/rendering_dense_foliage_in_godot/rendering_dense_foliage_in_godot.html
- Failed or blocked (not evidence): https://skills.cat/skills/ck42bb/procedural-grass-threejs (403), https://tympanus.net/codrops/2025/02/04/how-to-make-the-fluffiest-grass-with-three-js/ (403), https://tympanus.net/codrops/?p=109307 (403), https://threejs.org/manual/en/webgpurenderer (404), https://github.com/z4gon/grass-compute-shader-unity (404).
