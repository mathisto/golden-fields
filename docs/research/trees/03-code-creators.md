# Trees, lane 3 of 6: open-source code and creators

Lane 3 of 6. Researched 2026-12-02.

Method: WebSearch and WebFetch against live pages, this session. Pages that returned HTTP 403 or 404 are named in section 3 and were not used for claims. Items marked UNVERIFIED come from search-result snippets or secondary summaries only; we did not open the primary file. Licenses are stated only where a page showed them. Quotes are kept under 15 words. Scope: aspen bluffs (clonal clumps, seen 100 m to 5 km) and shelterbelts, built from code in TSL on WebGPU, with the target of 5120x1440 at 120 fps.

## 1. Top findings

Adopt now: the Weber-Penn schema, the per-level data model, cluster-level culling, vertex-shader leaf discard, and the hemispherical impostor for bluffs at range.

Reject or defer: the ray-marched branch SDF (too costly), any copied GPL (Sapling) or unclear-license (hdrsniped) code, and The Grove as a runtime dependency (commercial, dev-time only).

1. **Use a Weber-Penn-style parameter schema, seeded per tree.** Weber-Penn (1995) defines the shape vocabulary that most open generators reuse: `Levels`, `Ratio`/`RatioPower`, `Flare`, `0Taper`, `1DownAngle`, `1Rotate`, `1Branches`, leaves per parent, `LeafScale`, `AttractionUp`, `PruneRatio`. Source: [tcyla internship report, Weber-Penn model](https://tcyla.github.io/internship-report-2023/Report/1/tg_wp.html). The paper's own parameter appendix was not read (see section 3). Adopt the names and the level structure, and make each value a seeded range per species, so seed plus code equals tree.

2. **EZ-Tree is the closest open-source template for our data model.** Its `TreeOptions` split into bark, branch and leaf groups. Branch fields are per level: `levels`, `angle`, `children`, `gnarliness`, `length`, `radius`, `sections`, `segments`, `start`, `taper`, `twist`. Leaf fields: `count`, `start`, `angle`, `size`, `sizeVariance`, `billboard` (Single or Double), `alphaTest`. Source: [github.com/dgreenheck/ez-tree](https://github.com/dgreenheck/ez-tree) (MIT, shown on the repo page). Transfer the data model, not the generator. Our trees are built in the vertex shader from a seed, so each level's count and length must be pure functions of (seed, level, index).

3. **Leaves as crossed quads with alpha test are the baseline.** EZ-Tree draws leaves as flat quads, optionally a second perpendicular quad (`Double`), with `alphaTest` setting the transparency threshold. Source: [EZ-Tree repo](https://github.com/dgreenheck/ez-tree). A Double card costs twice the triangles. For aspen, a single card that flips with wind and reads as a shimmer is the cheaper first try. Measure this in the harness before choosing.

4. **Cull at tree or cluster level, or the GPU does nothing useful.** A three.js WebGPU forest post found that a single monolithic `InstancedMesh` produced about 1M instances per frame, because one world-spanning bounding sphere defeated frustum culling. Splitting it into 20 clusters gave, per the author, a 3x FPS gain on desktop. Source: [three.js forum, Procedural Instanced Forest, topic 88610](https://discourse.threejs.org/t/procedural-instanced-forest-high-performance-real-trees/88610.md). This maps directly onto our compute culling: each aspen bluff or shelterbelt needs its own bounds, and the indirect draw should be issued per cluster.

5. **Vertex-shader leaf LOD: collapse distant leaves, do not draw them.** The same forum post sends distant leaves to `gl_Position = vec4(0,0,0,1)`, so the GPU discards them before the fragment stage. It shrinks leaves with distance and tints bark green to compensate for lost foliage. Leaves sway individually, and sway is skipped beyond 50 units. Source: [topic 88610](https://discourse.threejs.org/t/procedural-instanced-forest-high-performance-real-trees/88610.md). This fits our seed-decoded vertex path: a per-leaf distance test in the vertex shader adds little cost.

6. **Octahedral impostors cover the 100 m to 5 km band, with known failure modes.** Agargaro's three.js library (MIT, per the page, which calls it "wip") uses `spritesPerSide: 16`, `textureSize: 2048`, `useHemiOctahedron: true` and `alphaClamp: 0.45` in the forum demo. The demo swaps to impostors at 100+ units and uses a meshoptimizer LOD from 15 to 100 units. Sources: [github.com/agargaro/octahedral-impostor](https://github.com/agargaro/octahedral-impostor) and [topic 85735](https://discourse.threejs.org/t/a-forest-of-octahedral-impostors/85735.md). Known issues from the same thread: interpolation lines without reprojection, and popping when angular resolution is short. Usnul argues dithering or crossfading is usually unnecessary if the swap happens when the impostor occupies no more screen space than the bake resolution, because fading draws two LODs during the transition. For us: pick the swap distance from the bake size in pixels on the 5120x1440 target, not from a fixed number of meters.

7. **Impostor limits matter for bluffs.** The Godot octahedral LOD addon by hdrsniped lists limits that apply to us: the card "looks soft when a card fills much of the screen"; viewed from below it "appears flat unless the full-sphere option is enabled," and that option is off by default; it fits poorly on animated parts. Sources: [godotengine.org asset 5528](https://godotengine.org/asset-library/asset/5528) and [github.com/hdrsniped/octahedral-impostor-lod-godot](https://github.com/hdrsniped/octahedral-impostor-lod-godot) (license not stated on the page). Aspen bluffs seen from a flat prairie are seen from above the crown, so hemispherical impostors suit them; shelterbelts seen close do not.

8. **Impostor atlas memory is a real budget.** Per the hdrsniped page, an atlas costs about 11 MB at 1024, 45 MB at 2048 and 180 MB at 4096 resolution, per channel set, holding up to 1,024 objects. Source: [github.com/hdrsniped/octahedral-impostor-lod-godot](https://github.com/hdrsniped/octahedral-impostor-lod-godot). Its channel list (colour, normal, depth, roughness, metallic, AO, emission, one atlas each) is the reference for what a TSL bake needs. We can drop roughness, metallic and emission for canopy; depth and normal are the ones that matter for parallax and lighting.

9. **Branch skeletons: a quadratic Bezier per branch is cheap and evaluable on the GPU.** Caner Milko's tree renderer converts each branch into a quadratic Bezier with linearly varying radius, and draws each as an instanced AABB. Source: [caner-milko.github.io/posts/tree-rendering](https://caner-milko.github.io/posts/tree-rendering). The ray-marched SDF is too costly for us, but the control-point math transfers: evaluate position and radius per vertex in TSL. The measured cost on an RTX 2060 is 12.0 ms for 237,551 branches (forest), so shading is the budget risk, not the skeleton.

10. **Aspen clumps: instanced copies of one seeded clone, with per-tree variation.** The EZ-Tree forest post (about 500 instances from six EZ-Tree models, with leaf sway and falling leaves) shows the pattern: a few archetypes repeated with per-instance tint and placement. Source: [three.js forum, Forest Environment Built with Three.js and WebGPU, topic 96126](https://discourse.threejs.org/t/forest-environment-built-with-three-js-and-webgpu/96126.md). It is a showcase post with no confirmed live demo. For clonal aspen, one archetype per clone with per-stem variation fits the biology: the seed selects clone identity.

11. **A frame-budget reference from an instanced-foliage case.** Jysandy's L-system foliage post reports 101 trees at 467,856 triangles each, 39 fps at a bird's-eye view, 54 to 70 fps mid-forest, and over 425 fps with no trees on screen (1080p, RTX 4070 laptop). Source: [jysandy.github.io/posts/procedural-trees](https://jysandy.github.io/posts/procedural-trees). Lesson for us: tree triangle counts must fall far below that, and per-tree culling (6 ms down to 3.65 ms per tree, per the post) is the first lever.

12. **Crown shape from growth rules, not from a lookup.** The Grove (F12) drives crown form from apical dominance and "Favor Current" and "Favor Crown" settings, and thickness from a photosynthesis-driven secondary-growth model (v2.1). Source: [digitalproduction.com, The Grove 2.3](https://digitalproduction.com/2026/03/02/the-grove-2-3/) (secondary summary). The Grove is a commercial Blender and Houdini add-on; read its docs for intent, copy no code. For us: a crown envelope (Weber-Penn's `AttractionUp` and `PruneRatio` pruning envelope) is a closed-form function we can evaluate per branch.

## 2. Per source

Each entry gives the URL, the license as shown, the algorithm and parameters, and what transfers to us.

### 2.1 EZ-Tree (Dan Greenheck)
- URL: https://github.com/dgreenheck/ez-tree. Web app and npm library (`@dgreenheck/ez-tree`).
- License: MIT (repo page).
- Algorithm and parameters: recursive branches per level, with `angle`, `children`, `length`, `radius`, `taper` (0 to 1), `gnarliness`, `twist`, `force` (direction and strength), `start` (0 to 1), `sections` (along the branch) and `segments` (radial). `generateLODs()` builds a `THREE.LOD` with switch distances of 100 and 250, reducing triangles to about 40% and 20%. LOD options: `sectionStride`, `segmentFactor`, `leafStride`, `leafScale`, `billboard`.
- Notes: meshes can reach tens of thousands of triangles and are not optimized for engines (per the 2026 write-up at digitalproduction.com).
- Transfers: the per-level data model; the LOD plan (stride sections, keep every Nth leaf, scale survivors to hold coverage). We do not use its THREE meshes or its runtime generate path.

### 2.2 EZ-Tree forest showcase (three.js forum)
- URL: https://discourse.threejs.org/t/forest-environment-built-with-three-js-and-webgpu/96126.md
- License: not stated.
- Algorithm: six EZ-Tree models repeated for about 500 instances, plus cabin, stones, logs and grass from other sources.
- Transfers: archetype-plus-variation for clone stands. The grass in that post is a separate system; not in scope here.

### 2.3 Weber-Penn 1995 (via secondary sources)
- URL: paper PDF at https://courses.cs.duke.edu/fall02/cps124/resources/p119-weber.pdf (not read); parameter summary at https://tcyla.github.io/internship-report-2023/Report/1/tg_wp.html.
- License: paper, no open license claimed; treat as academic reference.
- Algorithm and parameters: `Levels`, `Ratio`, `RatioPower`, `Flare`, `0Length`, `0Taper`, `0BaseSplits`, `0SplitAngle`, `1DownAngle`, `1Rotate`, `1Branches`, `1Length`, `Leaves`, `LeafShape`, `LeafScale`, `AttractionUp`, `PruneRatio`, `PruneWidth`, `PrunePowerLow` and `PrunePowerHigh`. Recursion adds branches to the trunk level by level; the radius expression appears only as an image in the secondary report.
- Transfers: the schema and the pruning envelope. Read the Duke PDF's appendix before fixing defaults.

### 2.4 Sapling Tree Gen (Blender)
- URL: https://docs.blender.org/manual/en/latest/addons/add_curve/sapling.html ; https://extensions.blender.org/add-ons/sapling-tree-gen/
- License: GPL (per extensions page). Authors: Andrew Hale, Aaron Butcher, CansecoGPC.
- Algorithm and parameters: groups for branch radius, splitting (levels, height, angle), growth (length, angle, curvature), pruning and leaves. Source at projects.blender.org (per the extensions page), not opened.
- Transfers: an artist-facing vocabulary for our tuner panel. No code, given the GPL license.

### 2.5 proctree.js (supereggbert)
- URL: https://github.com/supereggbert/proctree.js (repo page opened for the README example only).
- License: BSD-3 per a search snippet (UNVERIFIED; the LICENSE file was not opened).
- Algorithm and parameters from the README example: `levels`, `twistRate`, `taperRate`, `radiusFalloffRate`, `lengthFalloffFactor`, `branchFactor`, `growAmount`, `dropAmount`, `sweepAmount`, `climbRate`, `trunkKink`, `clumpMin`, `clumpMax`, `treeSteps`, `vMultiplier`, `twigScale`. The README gives example values, not defaults.
- Transfers: clump and twig parameters, which map to aspen's habit of tight, paired clumps and trembling twigs.

### 2.6 Octahedral impostor (agargaro, three.js)
- URL: https://github.com/agargaro/octahedral-impostor ; forum demo https://discourse.threejs.org/t/a-forest-of-octahedral-impostors/85735.md
- License: MIT (page). Status: "wip" per the page; the author says it is not yet "truly usable."
- Algorithm and parameters (forum config): `useHemiOctahedron: true`, `spritesPerSide: 16`, `textureSize: 2048`, `alphaClamp: 0.45`, `parallaxScale: 0.5`, `transparent: false`, `baseType: MeshLambertMaterial`. Demo: 3072x3072 terrain, 200k trees, BatchedMesh with an LOD extension, InstancedMesh2 with a BVH for culling, impostor LOD at 100+ units.
- Known issues: interpolation lines without reprojection (Usnul); no frame-rate numbers given for mobile.
- Transfers: hemispherical sprite grid for bluffs; the alpha clamp for leaf cards; the BVH idea for cluster culling. Renderer target (WebGL or WebGPU) is not stated.

### 2.7 Godot octahedral LOD (hdrsniped)
- URL: https://github.com/hdrsniped/octahedral-impostor-lod-godot ; https://godotengine.org/asset-library/asset/5528
- License: not clear. The asset library lists it as Proprietary, and the listing describes free use with credit. The GitHub page does not state one. Do not copy code until resolved.
- Algorithm: editor bake; one atlas per channel (colour, normal, depth, roughness, metallic, AO, emission); four quality levels and four presets (Minimal, Fast, Quality, Max); a depth ray search for thin shapes such as rings and frames; shadow passes use 1 to 3 views; switching by distance or by screen size; crossfade on Forward+, Mobile and Compatibility; chunk LOD can replace a group with a single card on the horizon.
- Requires Godot 4.7 or later. The view count conflicts between sources: a search snippet says 144, the fetched page did not state it.
- Transfers: the channel list, the atlas memory table (section 1, item 9), and the chunk-LOD idea for distant bluffs.

### 2.8 Godot octahedral impostors (zhangjt93 and wojtekpil)
- URLs: https://github.com/zhangjt93/godot-imposter ; https://github.com/wojtekpil/Godot-Octahedral-Impostors
- License: MIT for both (search snippets, UNVERIFIED).
- Status: zhangjt93 lists Godot 4.2 and 4.4 compatibility in the asset library; wojtekpil is the original Godot 3.2 plugin, with a community Godot 4 port of its shader.
- Transfers: reference only. We are on WebGPU and TSL, not Godot.

### 2.9 Tree rendering (Caner Milko)
- URL: https://caner-milko.github.io/posts/tree-rendering
- License: not stated.
- Algorithm: each branch is a quadratic Bezier with linearly varying radius, drawn as an instanced AABB; the fragment shader ray-marches the curve SDF, solved with a cubic. Step count and minimum distance adapt to camera distance, which helps shadows. Leaves are rasterized quads. Normals are blended near endpoints to hide seams; junctions still show discontinuities.
- Numbers (RTX 2060): 2,410 branches for one tree at 0.50 ms; 237,551 branches for the forest at 12.0 ms, of which shaded branches 4.09 ms, shaded leaves 3.90 ms, branch shadows 2.98 ms, leaf shadows 1.02 ms.
- Transfers: Bezier skeleton math and distance-adaptive detail. Not the ray march; the shadow cost is a warning for our shadow pass.
- Decision: evaluate the Bezier per vertex in TSL and keep the shading path rasterized, which matches the GPU-driven plan in the project README.

### 2.10 Procedural instanced forest (three.js forum, topic 88610)
- URL: https://discourse.threejs.org/t/procedural-instanced-forest-high-performance-real-trees/88610.md
- License: not stated.
- Algorithm: L-system-style presets (5 tree types); bark and leaves as one `InstancedMesh` each, with per-instance attributes precomputed; per-tree bounding sphere CPU culling with visible trees packed to the front and `mesh.count` set; camera updates throttled at 0.5 units or 0.01 rad; vertex-shader leaf discard and distance shrink; individual leaf sway skipped beyond 50 units; root flare at the trunk base.
- Numbers: original demo 2 draw calls; Mathias Leonhardt's clean-room version "2800 trees in 8 draw calls on a 6 km world"; first-person iPhone case from about 15 fps to 60 fps with custom culling; WebGPU monolithic instancing about 1M instances per frame, cut to a 3x gain by 20 clusters.
- Transfers: cluster bounds, leaf discard in the vertex shader, base flare, and the camera-move throttle for the compute cull.

### 2.11 L-system foliage with geometry instancing (jysandy)
- URL: https://jysandy.github.io/posts/procedural-trees
- License: not stated.
- Algorithm: the L-system's `L` symbol records a turtle transform as a leaf attachment point. Leaves are 4-triangle meshes that index a texture atlas through per-instance sub-UV ranges. A `StructuredBuffer` holds world matrix and UV range; the vertex shader indexes it with `SV_InstanceID`, drawn with one `DrawIndexedInstanced` call.
- Leaf counts: a bush 2,835 leaves; an early tree 63,000, cut to 30,600. Branches are instanced too, because the combined mesh exceeded 65,535 vertices (16-bit index limit).
- Numbers: section 1, item 12. Remaining bottlenecks: instance-buffer reads and overdraw.
- Transfers: attachment points from a growth rule (not hand placement), atlas sub-UV for leaf cards, and the index-width warning for our buffers.
- Decision: adopt the attachment-point idea for leaves and the per-instance UV range; keep indices 32-bit in our buffers so a bluff never hits the 65,535 limit.
- Source status: the project page was read in full; the numbers are the author's own and were not reproduced.

### 2.12 Inigo Quilez (Rainforest, Elephants, site policy)
- URL: https://iquilezles.org/ (no dedicated tree article found; site text read via search snippet).
- License: the site says code implementing an algorithm is MIT-licensed, and artwork code is copyrighted (UNVERIFIED, search snippet).
- Algorithm: Rainforest uses spheres with noise displacement on a Voronoi pattern; Elephants uses ellipsoids with domain distortion. Both are raymarched SDF scenes, not branch trees.
- Transfers: cheap ellipsoid canopy proxies with domain noise, for the far LOD above impostors if the impostor bake is too costly.

### 2.13 The Grove (F12)
- URL: https://digitalproduction.com/2026/03/02/the-grove-2-3/ (secondary summary; 80.lv write-up also cited).
- License: commercial add-on for Blender and Houdini; not open source.
- Algorithm: year-step growth simulation; apical dominance; "Favor Current" and "Favor Crown" settings; environment objects block, attract or deflect growth; secondary thickness from photosynthesis (v2.1 replaced the da Vinci branch-thickness rule).
- Transfers: crown intent and the rule that thickness follows load. Not for runtime; a dev-time reference only.
- Decision: do not depend on it. Read its docs for shaping intent and record any rule we copy as our own closed-form function.

### 2.14 Codrops, Fractals to Forests
- URL: https://tympanus.net/codrops/2025/01/27/fractals-to-forests-creating-realistic-3d-trees-with-three-js/ (returned 403); the 2020 URL also returned 403.
- License: not stated.
- Known only from the search snippet: EZ-Tree based, with a generateLODs mention. Not used for claims.

## 3. Open questions

- **Weber-Penn defaults.** We have names and meanings but not the paper's appendix values. Read the Duke PDF for the sample specifications before fixing aspen or shelterbelt defaults. The radius formula is only an image in the secondary report.
- **Aspen leaf geometry.** Aspen leaves are round, on flattened petioles, and they tremble. No source above covers petiole flutter. Test a single card with per-leaf rotation about the petiole axis, against a Double card, in the harness.
- **Leaf alpha and overdraw.** Sources differ on alpha test versus alpha blend at distance. Overdraw is a real cost: Usnul's convex-hull trim removed about 30% of impostor pixels on average, though results vary. We need a measured overdraw number from our own shader.
- **Impostor renderer target.** The agargaro page does not state WebGL or WebGPU. Check its `package.json` and examples before adopting, or write the bake as a TSL render target ourselves.
- **Impostor swap distance.** Usnul says swap when the impostor takes no more screen space than the bake resolution. At 5120x1440 with a 2048 atlas, the bake budget per bluff needs a number before we fix the swap distance.
- **Chunk LOD for bluffs.** Hdrsniped's chunk LOD replaces a group with one card. Clonal clumps are biologically one organism, so a bluff-level card may read well from about 1 km; this is untested.
- **Licenses.** The hdrsniped license is contradictory across pages, and the proctree.js and zhangjt93 licenses are UNVERIFIED. Check before copying anything. We adopt ideas and parameter names, not code.
- **Sources not reached.** Both Codrops pages returned 403. The Blender source on projects.blender.org, the proctree.js LICENSE file and the Duke PDF were not fetched. Several claims rest on secondary text, marked as such.
- **Branch budget at 5 km.** Caner Milko's 237,551 branches cost 12.0 ms on an RTX 2060. We need our branch count per bluff at 5 km, and a decision on whether the instancing unit is one clone or one stem for compute culling.
- **Leaf count per aspen stem.** EZ-Tree's `count` is a total, and jysandy's bush counts (2,835 leaves) are not per stem. We need a per-stem leaf budget that keeps the bluff under the triangle budget at 100 m.
- **Clone identity.** A clonal bluff shares one genotype. Whether the seed should select one archetype per bluff or per stem variation within a bluff is a design choice, not a sourced fact.
- **Next reads for this lane.** In order: the Duke PDF appendix; the agargaro `package.json` and examples; the proctree.js LICENSE; the EZ-Tree `src` folder through `gh` (read only, for the leaf placement code); the Blender `add_curve_sapling` folder for parameter meanings only.
- **Shadow cost.** Caner Milko's shadow passes add about 4 ms on a forest, and that cost belongs in our frame budget before any shadow pass is enabled for trees.
- **Measurement gap.** Every frame number above comes from another GPU and another renderer. We need our own numbers from the bridge (`window.fields` metrics) before any of them becomes a target. Whether aspen canopies need shadow casting at all, given their light, dappled look, is open and belongs to the lighting lane.
