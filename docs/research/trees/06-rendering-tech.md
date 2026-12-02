# Trees: rendering technology (lane 6 of 6)

Lane 6 of 6. Researched 2026-12-02.

Method note. We opened primary sources where we could: the local three.js r187 tree under `C:\Users\mathisto\projects\fields\node_modules\three` (read only), the Epic Nanite Foliage documentation, the three.js CSMShadowNode docs page, the Godot MultiMesh class docs, and the Godot octahedral impostor README and three.js forum threads that cite the Brucks/Shaderbits method. Items marked UNVERIFIED came from search snippets or memory and were not opened this session. The Shaderbits article itself did not load (the fetch returned only page chrome), so the impostor details below come from secondary implementations that we did open. No code was run and no files other than this one were touched.

## 1. Top findings

1. **Alpha-to-coverage is wired into r187's WebGPU pipeline.** `src/renderers/webgpu/utils/WebGPUPipelineUtils.js:212` sets `multisample.alphaToCoverageEnabled = material.alphaToCoverage && sampleCount > 1`. A2C therefore works only when the frame is multisampled, which our 5120x1440 frame already is. Source: `node_modules/three/src/renderers/webgpu/utils/WebGPUPipelineUtils.js`. Cost and look: see finding 5.
2. **Shadow geometry can differ from the view geometry.** `src/renderers/common/Renderer.js:3756` reads `material.castShadowPositionNode` and uses it for the shadow pass, and `Renderer.js:3690-3709` does the same for `castShadowNode` (with a warning that `shadowMap.transmitted` must be set). This is the hook we need for vertex-built plants: the shadow pass can rebuild a cheaper seed-based proxy. Source: `node_modules/three/src/renderers/common/Renderer.js`.
3. **Cascaded shadows exist in r187 but are an addon and WebGPU-only.** `CSMShadowNode` lives at `node_modules/three/examples/jsm/csm/CSMShadowNode.js` (class at line 47, extends `ShadowBaseNode`). The docs page at https://threejs.org/docs/pages/CSMShadowNode.html gives the constructor `new CSMShadowNode(light, data)` with defaults `cascades: 3`, `maxFar: 100000`, `mode: 'practical'`, `lightMargin: 200`, and says to call `updateFrustums()` after camera changes. The docs say WebGPU only; the WebGL `CSM` addon is the fallback. The `maxFar` default matters for a 5 km view.
4. **An r187 tile-based shadow node also exists.** `node_modules/three/examples/jsm/tsl/shadows/TileShadowNode.js` is present locally. We did not read it this session; it is the first thing to check before writing our own shadow path (UNVERIFIED as to behavior).
5. **A2C needs MSAA, and our MSAA makes it cheap to try.** Search snippets and 2007-era forum threads agree that A2C gives sub-pixel stippled edges without sorting, but 4x MSAA yields only about five transparency levels, and close-up dithering looks poor (https://en.wikipedia.org/wiki/Alpha_to_coverage, search snippet only). A spike on canola-like leaf cards at 4x and 8x would settle this on our frame.
6. **Impostors are the proven far-tree answer, and the parameters are known.** A three.js forest demo (https://discourse.threejs.org/t/a-forest-of-octahedral-impostors/85735.md) used full meshes within about 15 units, a meshoptimizer LOD at roughly 15-100 units, and an octahedral impostor beyond 100. Its bake used 16 sprites per side, a 2048 texture, and hemi-octahedron mode. Our 5 km target means impostors do the far work; the 100 m and near range stays on geometry.
7. **Hemi-octahedral beats full-sphere for foliage.** The Godot plugin README (https://github.com/SIsilicon/Godot-Octahedral-Impostors) recommends a hemisphere for foliage because it spends more texels on side views, and recommends grid size 16 with a high-quality shader that adds normal/depth and ORM textures. The README also warns to check bakes for bleeding by hand.
8. **Epic's Nanite voxels are the best published model for dark far tree masses.** The Nanite Foliage docs (https://dev.epicgames.com/documentation/unreal-engine/nanite-foliage) say voxel clusters hold up to 128 4x4x4 bricks, are rasterized separately from triangles, and are sorted front to back. The feature is marked Experimental and needs a project setting and editor restart. Normals are picked stochastically per pixel, which adds noise. The docs say future releases will account for the distribution.
9. **Godot's MultiMesh is a CPU-described instancing path with manual culling.** Per the class docs (https://docs.godotengine.org/en/stable/classes/class_multimesh.html), instances share one draw call and per-instance custom data is read via `INSTANCE_CUSTOM`, but visibility depends on a manually supplied `custom_aabb`. It is not a GPU-driven culling path like our compute compaction plus `drawIndexedIndirect`, so the port will need its own indirect or compute design.
10. **r187 has the building blocks for our GPU-driven path.** `src/objects/BatchedMesh.js` (class at line 187) has per-object frustum culling and sorting flags. `src/renderers/webgpu/WebGPUBackend.js:2181-2186` issues indirect draws. `src/textures/DataArrayTexture.js` and `src/core/RenderTarget.js` (`samples` at line 72, `depth` layers at lines 74 and 149) cover MSAA targets and texture arrays for an impostor atlas.

## 2. Per topic

### 2.1 three.js r187 WebGPU/TSL capabilities relevant to trees

- **Instancing and vertex-built geometry.** Our current pattern (decode the plant from `vertexIndex` and `instanceIndex`, read storage buffers in the vertex stage) stays valid. We confirmed the storage-buffer-in-vertex path only indirectly, through the compute and indirect code in `WebGPUBackend.js`. Cost: no vertex buffers beyond the template, which is the cheapest option for a 5 km field.
- **BatchedMesh.** `BatchedMesh.js` provides per-instance visibility, opacity and per-object culling (`perObjectFrustumCulled`, `sortObjects` around lines 216-226). Good for mixed tree species with different geometry; it does not replace our seed-built path, because each instance still needs its own geometry slot. Use it for the near tree set if we need discrete models.
- **Render targets and texture arrays.** `RenderTarget.js` takes `samples` (MSAA) and `depth` (layers), and creates per-layer textures (line 149). `DataArrayTexture.js` gives an array texture. Together these cover impostor atlas baking: one array layer per view or per species, MSAA off for the bake, and sampling from the array in the impostor shader.
- **Compute and indirect.** Our canola path already uses compute compaction and indirect draws, and the backend supports both. The same pattern should carry trees, with one indirect draw per LOD bucket.
- **Shadow nodes.** See 2.3.

### 2.2 Impostors

- **Method.** Octahedral impostors bake a set of views of the tree around a sphere (or hemisphere) and pick the nearest views at draw time. The original write-up is Ryan Brucks' Shaderbits post (cited by the sources below). We could not open it; the fetch returned only page chrome. The details here are from the Godot README, the Unity IMP tool (https://github.com/Usnul/IMP, search snippet), and the three.js forum threads.
- **Parameters from working implementations.** 16 x 16 views (256 tiles) in a 2048 atlas is 128 px per tile (derived arithmetic). Hemi-octahedral layout gives more texels to side views (forum demo and Godot README). Blending: the forum demo says the three nearest sprites are blended and selected in the vertex shader; the Shaderbits article is reported to blend three frames (Alan Zucconi's notes, search snippet only: https://www.alanzucconi.com/2018/08/25/shader-showcase-saturday-7/).
- **Atlas memory (derived).** A 2048 RGBA8 color atlas is 16 MB. Adding a normal/depth atlas doubles that; a single species at full atlas is 32 MB before mips (derived from 2048 x 2048 x 4 bytes, not measured). Two or three species fit comfortably in a 16 GB-class GPU budget, but the atlas should be cut to 1024 for distant species if the screen-space size allows.
- **Artifacts.** The Godot README advises checking for bleeding and rough baked normals, and suggests re-baking normals with an albedo-equals-normal material. A three.js commenter reported faint lines from interpolation without reprojection, and popping from low angular resolution (forum thread above).
- **Switching.** The forum commenter (usnul) argues dithered crossfades are usually unnecessary, and that substitution is safe only when the impostor covers no more pixels than the bake resolution. A crossfade draws two LODs, which costs more.
- **Overdraw trim.** The same commenter fits a convex hull around the sprite union, which removed about 30% of pixels in one test. The forum author did not adopt it. Worth a spike because we are pixel-bound.
- **Bake on the GPU, deterministically.** We would render the procedural tree from fixed view directions with a fixed seed into the atlas layers at startup or on a seed change. Determinism follows from a fixed camera set and a fixed seed. Cost is one bake per species (not measured; a spike should time it).
- **Cost at draw time.** One impostor quad per tree plus up to three atlas samples per pixel. Cheap relative to thin multisampled plant triangles, which is our current bottleneck. Measure before committing.
- **Billboard clouds and hemi-octahedral.** Billboard clouds (multiple fixed cards per tree) are simpler but pop when the view rotates. Octahedral is view-continuous with a fixed set of frames. Hemi-octahedral is the variant the sources recommend for foliage. Billboard clouds are UNVERIFIED for this use; no source opened this session.

### 2.3 Shadows in WebGPURenderer

- **Options.** DirectionalLight shadows through the standard path; `CSMShadowNode` (3 cascades default, `WebGPU only`); `TileShadowNode` in `examples/jsm/tsl/shadows` (not read). Community reports exist of CSM issues on r186 (metalness turning black with CSM on, https://discourse.threejs.org/t/csm-makes-any-gltf-assets-with-metalness-black/94231.md, forum anecdote). Treat as unconfirmed on r187.
- **Cost model.** Each cascade re-renders the caster set. With N cascades and K casters, the shadow pass costs roughly N times the caster draw work. For tree masses, this argues for shadows only from near geometry and impostors that cast a simple silhouette or none. This is reasoning from the architecture, not a measurement.
- **Vertex-built casters.** `castShadowPositionNode` (`Renderer.js:3756`) lets the shadow pass use a different position function. The indirect draw index buffer is shared with the view pass in our current design, so the shadow pass needs its own draw list or a shared list with a cheaper vertex function. Open question; see section 3.
- **Alpha-tested shadows.** `castShadowNode` (`Renderer.js:3690`) supports cut-out shadows from leaf alpha. It needs `shadowMap.transmitted` (warned at line 3709). Expect extra cost per shadow sample.
- **Far shadows.** The default `maxFar` of 100000 in CSM is far beyond our 5 km target; setting the split range to the actual view distance is the first tuning knob.

### 2.4 Foliage shading

- **Two-sided lighting and normals.** Not verified this session. Standard practice (UNVERIFIED, memory) is to flip the back-face normal for two-sided leaves and bend normals toward a crown sphere or ellipsoid to soften shading on dense canopies.
- **Translucency.** Leaf back-light transmission (a wrap or thickness term added to diffuse) is standard (UNVERIFIED, memory). It is the single biggest visual lever for dark, backlit tree masses at dusk and should be tested first.
- **Crown-depth AO.** A cheap fake: darken by depth into a crown ellipsoid. UNVERIFIED as a sourced technique; test in a spike.
- **Specular.** Leaves should have low specular with a wide lobe. Keep it low for canopies that read as matte at distance.
- **Distance simplification.** Drop translucency, normal bending and AO beyond a screen-size threshold. The Epic docs note that animation and detail are dropped by screen size for very distant trees (https://dev.epicgames.com/documentation/unreal-engine/nanite-foliage). That is a direct precedent for our LOD shading.

### 2.5 Alpha handling, anti-aliasing and overdraw

- **A2C.** Needs MSAA (confirmed in `WebGPUPipelineUtils.js:212`). Order-independent, no sorting, dithered edges. Level count is capped by sample count (search snippet, https://en.wikipedia.org/wiki/Alpha_to_coverage).
- **Alpha test.** Binary; hard edges and shimmer in motion (Wyman and McGuire, hashed alpha testing: https://research.nvidia.com/sites/default/files/pubs/2017-02_Hashed-Alpha-Testing/Wyman2017Hashed.pdf, search result only, not opened). Hashed alpha testing is the modern answer to shimmer when combined with temporal accumulation; we do not have temporal accumulation, so it is a secondary option.
- **Dithering.** Screen-door transparency. Cheap and no MSAA needed, but noisy at close range.
- **Overdraw.** The two-pass alpha-test-then-blend trick doubles the pass count. Forum sources disagree on whether it wins (gamedev.net threads, 2007, search snippets). We are pixel-bound, so overdraw matters more than vertex count. Measure overdraw per frame before choosing.
- **Prefiltered alpha for distance.** Mip-style coverage (scale alpha by mip level so the average stays constant) is standard (UNVERIFIED, memory). It needs a spike with our leaf textures.

### 2.6 Far forests: aggregate and voxel LOD

- **Nanite voxels.** Voxel clusters replace distant triangle clusters when the voxel error is lower. Each cluster holds up to 128 bricks of 4x4x4 voxels, rasterized separately and sorted front to back (Epic docs). This matches the "dark mass on a horizon" look, and is the strongest precedent in the sources. It is Unreal-only and Experimental.
- **Single-shell canopy meshes.** Pre-merged canopy shells per tree or per stand, with a few hundred triangles each. Cheap and UNVERIFIED for our scale; the trade-off is no per-leaf detail and visible shell edges at mid range.
- **Heightfield crowns.** A stand as a heightfield surface of crown tops, shaded with a canopy color ramp. Cheap for huge distances and UNVERIFIED as sourced here.
- **Impostor stands.** A stand-level impostor (one atlas for a cluster of trees) is the closest analog to Nanite voxels that we can build with the impostor path. Open question.

### 2.7 Godot 4 equivalents (for the later port)

- **MultiMesh.** The per-instance transform and custom data path (https://docs.godotengine.org/en/stable/classes/class_multimesh.html). Visibility needs `custom_aabb`. For GPU-driven culling we would use a compute pass on RenderingDevice, which is a larger port than the MultiMesh path; the Godot docs fetched here do not cover that route (UNVERIFIED for our use).
- **Impostor addon.** `SIsilicon/Godot-Octahedral-Impostors` (https://github.com/SIsilicon/Godot-Octahedral-Impostors), hemisphere or full sphere, grid 16 recommended, marked work in progress. It is a usable reference for bake layout and the Godot shader side.
- **Godot's visibility ranges** (`visibility_range_begin/end`) handle LOD switching per instance. Not read this session.

## 3. Open questions and spikes

1. **Shadow-pass proxy for seed-built plants.** Build a minimal scene with 20k seed-built plants and a `castShadowPositionNode` that drops the leaf detail. Measure shadow-pass time with the default DirectionalLight path versus `CSMShadowNode` at 3 cascades and `maxFar` set to 5000. This is the first gate for any tree shadow decision.
2. **A2C on leaf cards.** Compare `alphaToCoverage` at 4x and 8x MSAA against alpha test and dithering on a 5120x1440 canola-like field. Metric: frame time and a gold-share-style screenshot diff. Run on the current pipeline, which already has MSAA.
3. **Impostor bake timing and determinism.** Bake one 16 x 16 hemi-octahedral atlas (2048) of a procedural aspen with a fixed seed, twice, and compare the bytes. Time the bake. This tests the deterministic-bake requirement directly.
4. **Impostor crossfade versus snap.** Snap LOD when the impostor covers no more pixels than the bake resolution (usnul's rule). Check for popping at 100 m and 300 m with the harness shots.
5. **Overdraw trim.** Prototype the convex-hull sprite trim on one impostor and count pixels drawn. Keep it only if it wins against the pixel-bound frame.
6. **Stand-level impostors versus Nanite-style voxels.** Compare a stand impostor and a heightfield crown for a shelterbelt at 1-5 km. Metric: draw count and fill cost, with a screenshot comparison.
7. **Verify r187 specifics.** Read `examples/jsm/tsl/shadows/TileShadowNode.js` and `examples/jsm/csm/CSMShadowNode.js` in full and confirm the `updateFrustums` path. Confirm `RenderTarget` array layers with a bake test before relying on them. Check the community CSM metalness issue on r187.
8. **Leaf shading.** Test translucency, normal bending and crown AO one at a time on a single aspen. None of these are sourced in this lane yet; they need the Brucks/Epic or a shader-design source before we commit to values.
9. **Prefiltered alpha for distance.** Test mip-scaled alpha coverage on the leaf texture at 100 m, 500 m and 2 km.
10. **Godot port check.** Confirm whether Godot's visibility ranges and MultiMesh can match our compute compaction plus indirect draws, or whether a RenderingDevice compute path is needed. Keep this for the port lane.

Sources opened this session: `node_modules/three/src/renderers/webgpu/utils/WebGPUPipelineUtils.js`, `node_modules/three/src/renderers/common/Renderer.js`, `node_modules/three/src/objects/BatchedMesh.js`, `node_modules/three/src/core/RenderTarget.js`, `node_modules/three/src/renderers/webgpu/WebGPUBackend.js`, `node_modules/three/examples/jsm/csm/CSMShadowNode.js`, https://threejs.org/docs/pages/CSMShadowNode.html, https://dev.epicgames.com/documentation/unreal-engine/nanite-foliage, https://github.com/SIsilicon/Godot-Octahedral-Impostors, https://discourse.threejs.org/t/a-forest-of-octahedral-impostors/85735.md, https://docs.godotengine.org/en/stable/classes/class_multimesh.html. Search results only: the Wikipedia A2C entry, the Wyman and McGuire paper, the Alan Zucconi post, the Unity IMP tool, the CSM metalness forum thread.
