# Trees near: open-source code and demos (lane 04)

Date: 2026-12-02. Sources were read through web fetch and search. Anything not read directly is marked UNVERIFIED.
Several fetches (Codrops, GitHub trees, Shadertoy) returned 403, so those are search-snippet level only.

## 1. EZ-Tree (Dan Greenheck), the closest prior art
Repo: https://github.com/dgreenheck/ez-tree (MIT per the repo page). Leaf code is in `src/lib/tree.js`
(raw: https://raw.githubusercontent.com/dgreenheck/ez-tree/main/src/lib/tree.js). Siblings: `branch.js`, `options.js`, `rng.js`.

- **Representation:** plain quads, merged into one BufferGeometry. `#meshLeaf` builds a W by L quad
  (4 vertices, 2 triangles). `Billboard.Double` adds a second quad rotated 90 degrees about Y (a cross).
  Despite the name, they are not camera-facing.
- **Placement:** `generateLeaves` spreads leaves along branch sections with stratified, permuted angle slots
  (avoids clumping), tilted by `leaves.angle`, size jittered by `sizeVariance`.
- **LOD:** `leafStride` keeps every nth leaf and `leafScale` enlarges the survivors to hold canopy coverage.
  Default switch distances 100 and 250 units give about 40% and 20% of triangles (README). No fps numbers given.
- **Alpha:** `MeshStandardMaterial`, `DoubleSide`, `alphaTest`, `dithering: true`, with a leaf texture `map`
  (shipped PNGs, which we cannot use). No alpha-to-coverage.
- **Normals:** the leaf facing normal, or optional "rounded" normals: `normalize(n + v - origin)`, a
  push-out from the leaf origin that fakes a curved leaf. When custom normals are on, the shader skips the
  `normal *= faceDirection` flip so back faces are not inverted.
- **Wind:** `onBeforeCompile` injects simplex3 noise into `project_vertex`. Offset =
  `uv.y * uWindStrength * sum(sines)` with phase from `simplex3(pos / uWindScale)`. Tips sway, bases stay put.
  One `uTime` uniform is written per frame. All LODs share one leaf material.
- **Caveat:** the index buffer is `Uint16Array`; a dense canopy can wrap past 65,535 vertices (found while reading
  the source, not documented upstream).
- It is WebGL `onBeforeCompile` GLSL, so we port the ideas, not the code.

## 2. Procedural Instanced Forest (the-red-reddington, three.js forum)
Thread: https://discourse.threejs.org/t/procedural-instanced-forest-high-performance-real-trees/88610. MIT per the author.
Demos: https://codepen.io/the-red-reddington/full/JoXxmzY and https://codepen.io/the-red-reddington/full/NPNJdoV.
Downstream: https://github.com/pmmathias/birdybird (license UNVERIFIED).

- **Leaves:** instanced quads in an `InstancedMesh`, with a procedural leaf texture (veins) generated at runtime.
  This is the one hit that matches our no-texture-file constraint.
- **Alpha, normals:** not described in the post (UNVERIFIED; read the CodePen source).
- **Wind:** per-leaf sway, switched off beyond about 50 units.
- **LOD:** distant leaves culled in the vertex shader; leaves shrink with distance to hide LOD pops; bark tints
  toward green with distance to compensate for lost leaves.
- **Perf (author's claims):** 60 fps on a mid-range desktop GPU; per-tree CPU culling took an older iPhone from
  about 15 to 60 fps; birdybird port reports 2,800 trees in 8 draw calls. On WebGPU, 20 per-cluster
  InstancedMeshes gave about 3x fps, because one monolithic mesh has a bounding sphere that defeats frustum culling.

## 3. Forest Environment, Three.js WebGPU (Grassworks author)
Thread: https://discourse.threejs.org/t/forest-environment-built-with-three-js-and-webgpu/96126.
Demo: grassworks.techredux.co/forest-demo. Closed source; no repo or license found.

- About 500 tree instances from 6 EZ-Tree trees. Leaves and grass sit outside the author's meshlet pipeline.
- Alpha and lighting technique for leaves not described (UNVERIFIED).
- Perf (author): 27 to 35 fps on an M1 at max settings; 40 to 50 fps on iPhone 16 Pro at high; 11.7 MB of assets.

## 4. Three.js Grassworks (commercial)
Thread: https://discourse.threejs.org/t/high-performance-grass-rendering-in-three-js-webgpu/94175. Paid, not open source.
- WebGPU + TSL. LOD geometry is generated so lower LODs drop blades while the rest keep their positions,
  and spatial dithering blends between LOD levels instead of popping the whole set.
- Wind, alpha, normals: no details given. No numbers for Grassworks itself.

## 5. Other leads
- Fluffy trees, Michael Dougall, part 1: https://javascriptweekly.com/link/131623/web (original blog not fetched).
  Camera-facing quads scaled up for coverage, alpha-mapped. Part 2 (normals) UNVERIFIED.
- Codrops, "Fractals to Forests" (EZ-Tree style tutorial): https://tympanus.net/codrops/2025/01/27/fractals-to-forests-creating-realistic-3d-trees-with-three-js/
  (403 on fetch; contents UNVERIFIED).
- Codrops fluffy grass: https://tympanus.net/codrops/2025/02/04/how-to-make-the-fluffiest-grass-with-three-js/ (not read).
- Three.js Journey, "Stylized Nature Scene" (WebGPU + TSL, paid): https://threejs-journey.com/lessons/webgpu-tsl/stylized-nature-scene (not read).
- Three.js forum on recomputing normals after TSL vertex displacement: https://discourse.threejs.org/t/recalculate-normals-after-vertex-transformation-using-tsl/75645 (not read in full).
- Vegetation skill notes (WebGPU, r185): https://raw.githubusercontent.com/linegel/threejs-complete-set-of-skill/main/threejs-procedural-vegetation/SKILL.md (not read; treat as secondary).
- Official three.js examples: the GitHub listing was truncated. We found no foliage or alpha-to-coverage example,
  only the instancing and billboard samples (https://github.com/mrdoob/three.js/tree/dev/examples). Full check UNVERIFIED.
  Billboard manual: https://threejs.org/manual/en/billboards.html.
- Bruno Simon leaves: nothing found by search (UNVERIFIED that a public source exists).

## 6. proctree.js and SnappyTree
- proctree.js by supereggbert, demo http://snappytree.com. License is likely BSD-3-Clause, inferred from ports
  (https://github.com/jarikomppa/proctree); original LICENSE not seen, so UNVERIFIED.
- Output is trunk geometry plus a leaf-twig mesh using textures. Not a source for in-shader leaves.
- Three.js glTF wrapper: https://gitee.com/aov/glTF-Procedural-Trees (MIT on a mirror; verify on GitHub).

## 7. Babylon.js and PlayCanvas
Searches found no sample with procedural leaves plus alpha-to-coverage.
Babylon SPS Tree Generator extension (leaf material and ratio input, textured):
https://documentation-git-fork-babylonjsguide-splitdoc-babylonjs.vercel.app/toolsAndResources/treeGenerators/spsTreeGenerator.
Babylon foliage-wind threads recommend procedural vertex displacement and offer no sample
(https://forum.babylonjs.com/t/complex-tree-animation/5176). PlayCanvas: nothing relevant found.

## 8. Alpha technique references (not code demos)
- Ben Golus, anti-aliased alpha test with alpha to coverage: https://bgolus.medium.com/anti-aliased-alpha-test-the-esoteric-alpha-to-coverage-8b177335ae4f
  (only snippets read). Idea: rescale alpha by distance or mip so thin leaves do not fade, and sharpen the edge
  with `smoothstep` or fwidth so coverage gives clean AA. Exact code UNVERIFIED.
- Hashed alpha testing (Wyman and McGuire): https://research.nvidia.com/labs/rtr/publication/wyman2019improved.
  Stable stochastic threshold per pixel, a dithering-style alternative when MSAA is absent.
- Mipmapping alpha-tested textures: https://lisyarus.github.io/blog/posts/exploring-ways-to-mipmap-alpha-tested-textures.html
  Not needed for us: our alpha is analytic, not a texture.

## What this means for us (ranked by payoff)
1. **Rounded (sphere-pushed) leaf normals.** EZ-Tree's `normalize(n + v - origin)` is a cheap vertex-stage change
   that turns flat cards into soft volumes, so the canopy shades as clumps, not confetti. In TSL, blend the card
   normal toward `normalize(position - clusterCenter)`, with the center per tree or per clump.
   Pair it with skipping the faceDirection flip, or double-sided lighting gets patchy.
2. **Analytic alpha edge for alpha-to-coverage.** Our leaf shape is a function, so compute the signed distance
   in the fragment shader and output `smoothstep(-w, w, d)` with `w = fwidth(d)`. That gives the MSAA mask a
   clean ramp at any distance. Add Golus's distance-based bias so far leaves stop thinning.
   Sharper than any texture-alpha route. Keep `alphaTest` as the fallback.
3. **Wind from a height-weighted phase.** Keep EZ-Tree's `uv.y`-weighted sway, with phase from a low-frequency
   noise of world position (one TSL noise call), plus a small per-leaf flutter keyed by instance id.
   Fade the flutter beyond about 50 units (the-red-reddington). One time uniform, no per-tree state.
4. **Procedural leaf interior in the same pass.** Midrib, side veins, per-leaf hue and a simple translucency term
   (back-lit boost when the sun is behind the card). The red-reddington forest does veins from a generated
   texture; ours is analytic, so no mip problems and no texture memory.
5. **LOD by stride plus scale, then spatial dithering.** EZ-Tree's `leafStride` with `leafScale` and Grassworks'
   "keep positions, drop members" rule give pop-free thinning. Shift bark or inner-canopy color toward leaf green as
   leaves drop out, so the tree does not go see-through.
6. **Cluster the instances for culling.** The 3x WebGPU gain from splitting one giant mesh into about 20 clusters
   says to batch trees per spatial cell, not per forest. Also use Uint32 indices (EZ-Tree's Uint16 wraps past
   65,535 vertices).

Rejected: texture-map leaves (EZ-Tree, Journey) and `onBeforeCompile` GLSL hooks, which do not apply to
WebGPU/TSL. Camera-facing billboards (Dougall) are an option for far trees only; near trees keep real card orientation.
