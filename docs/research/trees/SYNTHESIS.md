# Trees: build strategy

## Lead review (2026-12-02): final calls

The draft below is accepted as the plan, with these decisions and corrections. Where this section and the draft
disagree, this section wins.

1. **Accepted as written:** bluff as a field with CPU/GPU twins read by canola and the far canopy; the opaque crown
   shell as the far representation and the floor under every tier (impostors only behind S-T1, for repeated belt and
   yard trees); one seed-derived tree function in the Weber-Penn level vocabulary; per-tree compute records with the
   ordered prefix-sum compaction we shipped for canola; the SpeedTree wind hierarchy on the shared `windAt`; no
   shadow-map casting at first; all shading through `shade()`; T0 measures before anything is built.
2. **Correction: the shell needs walls, not just a dome.** From the road (eye 1.2 to 1.5 m) a bluff 200 m to 3 km away
   is seen side-on: what reads is its wall, a dark crown mass over a darker band of stems and shade at the base, with
   a lumpy top edge. A heightfield of crown tops that rises over 20 to 30 m (draft 3.2, `edgeW`) would read as a
   gentle mound. The edge rises to about 70% of the crown height within about 5 m of the outline, then domes. The
   shell's sides carry a stem band (lower 30 to 45% of the height, darker, broken) and the crown above. Tune by the
   photos in T0.
3. **Correction: twins agree to tolerance, not bit for bit.** The CPU twin runs in doubles and the GPU in f32, as the
   terrain noise already does. TB13 becomes: heights agree within 1 cm and inside/outside classification agrees
   everywhere except within 0.1 m of the outline. Byte-identical shots (TB12) still hold, because the GPU alone
   draws.
4. **Owner question 4 answered:** measuring colors and angular sizes from `reference/drive/` is allowed and is how we
   already set the canola, gravel and ditch colors. The crops stay local and the photos stay uncommitted. Photo 2 (a
   long tree line), photo 4 (a single round bluff) and photo 5 (a tree line) are the T0 sources.
5. **Owner question 5 answered:** July. The world is fixed in canola bloom, so `palette` gets one set of tree colors.
   Autumn gold is a later season system, not part of this plan.
6. **Owner question 6 answered:** no downloads of the large GDC/SIGGRAPH decks now. The plan does not depend on them;
   revisit before T7 only if tier ranges are still guesswork after S-T5.
7. **Budget stands as PROPOSED** (1.0 ms delta, trees on minus off). The real number is set after T0 and S-T5; the
   canola pixel-cost item in the backlog is the other half of making room.
8. **Order:** T0, T1, T2 as drafted. T1 stays small (one turntable aspen, the contact sheet) so the bluff shell, which
   carries most views, arrives soon.

9. **Matt answered (2026-12-02):** the camera walks up to a bluff's edge (about 5 m) but never inside, so the near
   tier is a thin edge band and bluffs need no interior; aspen bluffs come first, shelterbelts at T6 as drafted; the
   project targets hold in tree views (60 fps floor, 120 fps goal), so TB6's 1.0 ms is a goal, not a gate. Still open:
   photographic versus painterly (question 3), which the grade keeps reversible and does not block T0 to T3.

---

Draft for lead review, 2026-12-02. Merges the six tree research lanes into one strategy. It is written against the settled decisions in `README.md` (seed + code = world; fields, not agents; heightfield terrain; three.js WebGPU + TSL first, Godot later; depth over breadth, gated by a written bar), the rules in `CLAUDE.md` (the loop is the product; no test suites; 5120x1440, 60 fps floor, 120 fps goal), the style layer in `docs/STYLE.md`, and the shipped systems (`src/plant/canola.js`, `tiles.js`, `canopy.js`, `wind.js`, `sky.js`, `light.js`, `road.js`, `turbines.js`, `noise.js`/`noise-gpu.js`). Format and rigor follow `docs/research/grass-wind/SYNTHESIS.md`.

**Citation shorthand.** `[L1]` = `01-shipped-games.md`, `[L2]` = `02-papers.md`, `[L3]` = `03-code-creators.md`, `[L4]` = `04-composition-drawing.md`, `[L5]` = `05-real-prairie-trees.md`, `[L6]` = `06-rendering-tech.md`, `[REF]` = `reference/README.md`, `[HARNESS]` = `docs/HARNESS.md`. URLs are carried from the lanes; "UNVERIFIED" marks are the lanes' marks unless this document says otherwise. **PROPOSED** marks this synthesis's own proposals (not lane findings); **COMPUTED** marks arithmetic done here.

**What the lanes did and did not give us.** The lanes are strong on rendering technique (impostors, culling, wind hierarchy, leaf shading) and on shelterbelt layout (Agdex and PFRA tables). They are weak, or silent, on exactly the things our trees are mostly judged on: the value and color of a bluff from 1 to 5 km (no measured colors, [L5] 2e), real bluff size and spacing ([L5] 2b), and aspen crown shape ([L4] open question 4). No lane found a frame budget for a forest ([L1] "Not found anywhere we read"). So the plan spends its first milestone measuring our own photos and our own frame, and keeps every number below tunable.

---

## 1. The strategy in 10 lines

1. A bluff is a field, not a pile of trees. One closed-form `bluffField(x, z)` (CPU and GPU twins, like `noise.js`) says where aspen stands, how tall the crown surface is, and the signed distance to the bluff edge. Canola, the far canopy, the road and the shadow term read it; no tree knows about a neighbor ([README] decision 2; [L1] Tsushima biome map and Far Cry 5 species competition).
2. Most trees are seen far away as dark rounded masses, so the far representation is the product. We build it first as an opaque, vertex-built **crown shell** per bluff (a heightfield of crown tops, a few thousand triangles, no alpha, no bake), not as impostors. Pixel cost, not vertex cost, is our limit ([HARNESS] plant cost), and an opaque shell adds few thin triangles.
3. Tiers add detail over the shell, never replace it: near (0 to about 50 m) real trees with stem, branches and leaf cards; mid (about 50 to 350 m) stem plus crown lobes; far shell everywhere. The shell stays underneath as the canopy floor, as the canola canopy does, so there is no crossfade pop. Tier detail is the same crown function with more octaves.
4. One tree function, `tree(seed, species, id) -> skeleton -> parts`, evaluated in the vertex shader from integer hashes, in a Weber-Penn-style level schema (trunk, primary branches, twigs, leaf clusters) with alternate phyllotaxis at the golden angle for aspen ([L2] 2.1, 2.3; [L3] 2.1). Nothing is stored per tree.
5. Per-tree compute records, deterministic prefix-sum compaction, indirect draws: the pattern we already shipped for canola, generalized to a tile of tree cells. Atomic append is out (it broke byte-identical shots).
6. Shelterbelts are a second field, a line sampler on the survey grid and around farmyards, with a row profile (shrub, ash, spruce) from the PFRA and Agdex tables ([L5] 2c). Far, a belt is an extruded shell; near, trees from the same function.
7. Wind follows SpeedTree's rule: whole-tree sway shared, one or two independent branch levels, leaf flutter on top, all driven by `windAt`. Far, motion becomes brightness only: gusts flip the pale undersides of aspen leaves, so a bluff silvers in a gust ([L1] SpeedTree; [L5] 2a, NRCan leaf color; silvering is PROPOSED).
8. Light is the shared `shade()` plus tree-only terms: crown-sphere normals, a wrapped translucency term, a crown-depth AO ramp, and fog doing the aerial perspective ([L1] finding 12; [L4] rules 4 to 6). Tree shadows on the ground come from reading the bluff field along the sun ray, not from a shadow-map pass.
9. Budget: PROPOSED at most 1.0 ms of the 8.3 ms frame, measured as the delta with trees on versus off in the same view. The frame is already 5 to 8 ms, so trees are only affordable if the canola pixel-cost item lands or the tree views carry a shorter canola ring.
10. Measure first and spike before we commit: photo crops of real bluffs, shell versus impostor, A2C versus dither on leaf cards, impostor bake determinism, shadow proxy cost. Every golden tree view and bar below is a number the harness reports on demand, not a gate.

---

## 2. Adopted, rejected, deferred

"Source" gives the lane and the URL that lane opened. Where several lanes agree, the primary one is first.

### 2.1 Tree structure and generation

| Technique | Decision | Why | Source |
| --- | --- | --- | --- |
| Weber-Penn level schema as the parameter vocabulary (levels, per-level count, down angle, rotate, length, taper, curvature, `AttractionUp`, `PruneRatio` envelope) | **Adopt the schema; fit values ourselves** | Most open generators reuse it; it maps onto `(seed, level, index)`. The paper's appendix values were never read, so no defaults are sourced | [L3] 2.3 https://tcyla.github.io/internship-report-2023/Report/1/tg_wp.html ; [L2] 2.1 https://courses.cs.duke.edu/fall02/cps124/resources/p119-weber.pdf |
| EZ-Tree `TreeOptions` as the data-model template (per-level `angle`, `children`, `length`, `radius`, `taper`, `twist`, `gnarliness`; leaf `count`, `size`, `sizeVariance`) | **Adopt the data model, not the code or meshes** | Closest open template; MIT, but its generator is CPU THREE meshes. Ideas and names only | [L3] 2.1 https://github.com/dgreenheck/ez-tree |
| Closed-form skeleton per tree, evaluated per vertex from `(seed, level, index)` | **Adopt (PROPOSED)** | Matches how canola is built (three parts from one plant function, nothing stored); keeps determinism and costs no buffers | [L3] 2.9, 2.11 ; our `canola.js` |
| Quadratic Bezier per branch with linearly varying radius, evaluated per vertex | **Adopt** | Cheap, GPU-evaluable, same math as our canola stalk | [L3] 2.9 https://caner-milko.github.io/posts/tree-rendering |
| Ray-marched branch SDF | **Reject** | 12.0 ms for 237,551 branches on an RTX 2060; wrong cost shape for a pixel-bound frame | [L3] 2.9 |
| Space colonization and self-organizing (Palubicki) growth at runtime | **Reject at runtime; allowed offline for fitting** | Order-dependent and not closed-form, so it breaks derive-from-seed. Offline use can fit constants only | [L2] 2.4, 2.5 https://algorithmicbotany.org/papers/colonization.egwnp2007.html |
| Inverse procedural modeling (Stava) to fit our parameters to reference trees | **Defer** | Useful once there are reference trees to fit; our photos show bluffs from afar, not trees. Constants end up in code either way | [L2] 2.6 https://graphics.uni-konstanz.de/publikationen/Stava2014InverseProceduralModelling/index.html |
| Alternate phyllotaxis at 137.5 degrees (angle = index x 2.39996 rad) for leaf and bud placement | **Adopt for aspen** | Cheap, deterministic; canola already uses `GOLDEN_ANGLE`. Aspen's true divergence is unchecked | [L2] 2.3 https://link.springer.com/article/10.1007/s10265-019-01107-9 ; [L2] open question 9 |
| Leonardo's rule exponent and Eloy wind-load stress model as radius and sway rule | **Defer; keep a taper-plus-flare default** | Exponent is a species knob with no aspen value; most trunks are sub-pixel to thin ribbons at our distances. Revisit only if near trunks look wrong | [L2] 2.9 https://ar5iv.labs.arxiv.org/html/1105.2591 |
| Pipe-model rule (crown mass sets stem radius) | **Adopt as default intent** | A sound simple rule that costs nothing | [L2] 2.15 https://pmc.ncbi.nlm.nih.gov/articles/PMC9652016 |
| Aspen size: height, dbh, crown | **Adopt as ranges, tuned to photos** | Silvics 20 to 25 m, dbh 18 to 30 cm; NRCan up to 25 m and 40 cm. Prairie bluffs are likely shorter, so start PROPOSED 8 to 18 m | [L5] 2a https://research.fs.usda.gov/silvics/quaking-aspen ; https://tidcf.nrcan.gc.ca/en/trees/factsheet/58 |
| Aspen as clones: one seed per bluff picks the clone, per-stem jitter within it | **Adopt (PROPOSED)** | Clonal biology; one archetype per clone is also how EZ-Tree forests repeat models | [L5] 2b ; [L3] 2.2 https://discourse.threejs.org/t/forest-environment-built-with-three-js-and-webgpu/96126.md |
| Species kit: aspen first; later caragana, green ash, white spruce for belts | **Adopt order** | Belt species and heights are sourced; aspen carries the horizon | [L5] 2c table |
| Hand-modeled or baked tree meshes, Nanite assemblies | **Reject** | Conflicts with code-only worlds; Nanite Foliage is UE-only and experimental | [L1] 2 "Epic Games" https://dev.epicgames.com/documentation/unreal-engine/nanite-foliage |

### 2.2 Placement and composition of bluffs and shelterbelts

| Technique | Decision | Why | Source |
| --- | --- | --- | --- |
| Bluff as a field: signed distance, crown-height surface and bluff id as a function of `(x, z)`, CPU and GPU twins | **Adopt (PROPOSED)** | "Fields, not agents"; lets canola keep out of bluffs by reading the same function | README decision 2 ; [L1] 1 finding 10 https://blog.playstation.com/?p=345372 |
| Bluff sites from moisture and terrain: low, wet ground and slough margins | **Adopt; threshold PROPOSED** | Far Cry 5 makes species compete on growing conditions; landscape statements put bluffs in depressions (SNIPPET). No location statistics exist | [L1] 1 finding 11 https://blog.playstation.com/2018/03/22/the-procedural-world-generation-of-far-cry-5/ ; [L5] 2b (SNIPPET) |
| Bluff size 40 to 250 m radius, outlines by polar noise, centers on a jittered grid | **PROPOSED, unsourced** | [L5] found no bluff size; "under 1 ha to a few tens of ha" is its own working assumption. Tune to photos | [L5] 2b |
| Clumps with bare gaps; about 40% of ground covered; never equal-size neighbors (width and height +/- 25%) | **Adopt rules; numbers are start values** | Painters' and game-artists' grouping advice; numbers are unsourced starts | [L4] rules 9, 10 https://gamedeveloper.com/art/art-tips-for-building-forests |
| Edge profile: crown height rising from the edge over about 20 to 30 m (dome-like) | **PROPOSED** | Suckers at the advancing edge are shorter, but no opened source covers it | [L5] 2b "Edge profile" (not found) |
| Understory ring (shrub apron: chokecherry, willow, rose) at the bluff foot | **Defer** | Species named in snippets only; adds a second field. Revisit when sloughs land | [L5] 2b (SNIPPET) |
| Shelterbelt field: a line sampler on survey-grid edges (N-S within about 15 degrees of north) plus farmyard arcs | **Adopt** | Field belts run across westerly wind; yard belts on N and W sides | [L4] rule 11 https://www.mhs.mb.ca/docs/virtualmanitoba/shelterbelts/index.html ; [L5] 2c |
| Belt cross-section: outside to inside caragana (4.5 to 6 m), fast poplar or willow, ash or maple (14 to 15 m), spruce (18 to 20 m) | **Adopt** | Verified table; 5 m between two rows, 6 to 7 m for pairs; yard trees at least 30 m from buildings | [L5] 2c https://www1.agriculture.alberta.ca/$department/deptdocs.nsf/all/agdex2073 |
| In-row spacing by species (caragana 0.3 to 0.5 m, ash 1.5 to 2.5 m, spruce 3 to 3.5 m) | **Adopt** | Verified. Caragana is a hedge, drawn as a continuous strip, not as tree instances | [L5] 2c |
| Belt spacing across the landscape ("four rows per quarter section", "eight primary belts per half mile") | **Open; parameter** | The two sources read differently (see section 7); photos decide | [L4] rule 11 ; [L5] 2c |
| Game-artist rule: trunks without canopies keep density cheap; read foliage by its outline | **Adopt** | Matches the shell-plus-edge-band plan | [L4] https://gamedeveloper.com/art/art-tips-for-building-forests |
| Poisson or hand-scattered individual trees across the plain | **Reject** | Wrong look: the photos show clumps on horizons | [REF] ; [L4] rule 10 |

### 2.3 LOD and far representation: impostors, shells, aggregates

| Technique | Decision | Why | Source |
| --- | --- | --- | --- |
| Near 3D, mid impostor, far terrain-side splat as the layer stack | **Adopt the idea (layers), change the mid tier** | Shipped pattern, but the Serious Sam 4 summary is secondhand | [L1] 1 finding 1 https://gdcvault.com/play/1025815 |
| **Crown shell per bluff**: an opaque heightfield mesh of crown tops built in the vertex shader from the bluff field; octave count falls with pixel footprint | **Adopt as the far and floor representation (PROPOSED)** | A bluff is a unique outline, so a baked impostor per bluff does not repeat; the shell costs a few thousand triangles, no alpha, no atlas, no bake. Behrendt uses shell textures for the far landscape and calls them cheaper than billboards | [L2] 2.12 https://graphics.uni-konstanz.de/publikationen/Behrendt2005Realisticrealtime/index.html ; [L6] 2.6 "Single-shell canopy meshes" (UNVERIFIED) |
| Shell always drawn under the tiers; tier trees sit on it (no crossfade) | **Adopt (PROPOSED)** | Same canopy-floor trick as `canopy.js`. Removes the dither cost of drawing two LODs ([L3] 1 finding 6, Usnul) | [L3] 1 finding 6 https://discourse.threejs.org/t/a-forest-of-octahedral-impostors/85735.md |
| Octahedral hemisphere impostors, 16 x 16 views, 2048 atlas, three-nearest-view blend | **Defer behind spike S-T1; first candidate for the shelterbelt mid tier and repeated yard trees** | Proven (Fortnite, three.js demos), view-continuous; costs a bake pass, atlas memory, and soft look when large. Hemi-octahedral suits foliage | [L1] 1 finding 6 https://80.lv/articles/impostor-baker-for-ue4/ ; [L3] 2.6 https://github.com/agargaro/octahedral-impostor ; [L6] 2.2 https://github.com/SIsilicon/Godot-Octahedral-Impostors |
| Impostor swap by pixels, not meters: swap when the impostor covers no more pixels than its bake resolution | **Adopt as the rule if impostors are used** | Avoids crossfades | [L3] 1 finding 6 ; [L6] 2.2 |
| Billboard clouds (Decoret) generated from a seed | **Reject for now** | Pops as the view rotates; shell covers the same need | [L2] 2.11 https://graphics.yale.edu/publications/billboard-clouds-extreme-model-simplification ; [L6] 2.2 |
| Nanite-style voxel far forms | **Reject as a dependency; watch** | UE-only, experimental, version unclear (5.7 vs 5.9). The idea (volume-preserving far form) is what the shell already is | [L1] 1 finding 7 ; [L6] 2.6 |
| Volumetric or shader-mapped far field (Neyret; Bruneton and Neyret) | **Defer; long-range candidate past 6 km** | Only snippets were read. Our world ends near 6 km | [L2] 2.13, 2.14 https://diglib.eg.org/handle/10.1111/v31i2pp373-382 |
| Stand-level impostor or chunk LOD (one card for a group on the horizon) | **Defer to S-T1** | Clonal bluffs are one organism, so one card may read; untested | [L3] 2.7, open questions ; [L6] 2.6 |
| Leaf LOD in the vertex shader: shrink and collapse distant leaves to zero-area, keep coverage by growing survivors | **Adopt (near and mid tiers)** | Free in a vertex-built path; tint bark or crown green to compensate for dropped foliage | [L3] 1 finding 5 https://discourse.threejs.org/t/procedural-instanced-forest-high-performance-real-trees/88610.md ; [L1] 2 SpeedTree LOD |
| Silhouette-width fade and a fringe of leaves at the mass edge | **Adopt as the near and mid look** | Mass first, then a fringe, is both Gurney's method and the SpeedTree silhouette rule | [L4] findings 4, 7 https://gurneyjourney.blogspot.com/2008/02/delicate-approach.html ; https://developer.nvidia.com/gpugems/GPUGems3/gpugems3_ch04.html |
| Three distance zones (close, mid, far where the fog pass carries the look) | **Adopt** | Matches the tiers; far zone is atmosphere, not detail | [L4] BotW (search snippet) https://www.thefamicast.com/2017/12/part-5-art-and-implementation-of-3d.html |
| Draw-distance scalar exposed early | **Adopt** | "No other single adjustment will impact the frame rate as much" as LOD scaling | [L1] 1 finding 5 https://docs.unity.com/en-us/speedtree-runtime-sdk/10/gpu-performance |

### 2.4 Leaf and bark shading

| Technique | Decision | Why | Source |
| --- | --- | --- | --- |
| Leaf cards: one card per cluster (about 10 leaves), single-sided first; double card only if the spike says so | **Adopt (PROPOSED)** | Aspen leaves are 3 to 7 cm; at our distances a card is a cluster. Single card halves triangles | [L3] 1 finding 3 https://github.com/dgreenheck/ez-tree ; [L5] 2a |
| Wrapped diffuse for back-lit leaves plus a view-dependent back term | **Adopt, via `shade(..., {translucent})`** | Existing path already wraps negative N dot L; Crysis shows it is enough | [L1] 2 GPU Gems 3 ch. 16 https://developer.nvidia.com/gpugems/GPUGems3/gpugems3_ch16.html |
| Painted subsurface map | **Reject** | Painted textures are out; closed-form thickness from the seed instead | [L1] 1 finding 3 |
| Physically based leaf translucency (Habel 2007) | **Defer; near tier only if wrapped diffuse fails** | Snippet only | [L2] 2.10 https://www.cg.tuwien.ac.at/research/publications/2007/Habel_2007_RTT |
| Crown-sphere normals: bend leaf and shell normals toward a crown ellipsoid so a crown shades as one volume | **Adopt for a spike (S-T7)** | Practitioner technique, search snippets only; the crown center and radius come from the seed, no proxy mesh | [L1] 1 finding 12 https://forums.unrealengine.com/t/spherical-normals-for-trees-blender/98732 ; [L6] 2.4 (UNVERIFIED) |
| Crown-depth AO ramp (darken by depth into the crown ellipsoid; baked-AO channel replaced by a closed form) | **Adopt for a spike** | Free in the vertex stage; Crysis stores AO in vertex alpha | [L1] 1 finding 3 ; [L6] 2.4 (UNVERIFIED) |
| Aspen pale undersides: gust flips leaves, so crown value rises in a gust ("silvering") | **PROPOSED; verify against photos or reference video** | NRCan says lower surface paler (verified); the shimmer behavior is our inference. It is the tree analog of the canola gust effect | [L5] 2a ; [L4] |
| Bark: pale green to almost white young, darker with age; black lenticels | **Adopt white bark; lenticels UNVERIFIED** | NRCan verified; no lane opened a lenticel claim | [L5] 1 item 3 https://tidcf.nrcan.gc.ca/en/trees/factsheet/58 |
| Value order: trees darkest on a clear day (Carlson); crown top lighter than base; core darker than light and shadow sides | **Adopt as the target, check on photos** | Secondary sources only; low sun is the stated exception. The "thin black line of trees" in our own inspiration notes agrees | [L4] 1 finding 1, rules 1 to 3 https://bobbiheath.blogspot.com/2019/04/value-planes-in-landscape-carlsons.html |
| Aerial perspective as distance-gated value compression, saturation drop and cooler hue, from about 1 km | **Adopt, done by the existing per-channel fog; verify, add no per-tree hack** | `shade()` already melts distant ground into the sky haze | [L4] 1 finding 2 https://eclecticlight.co/2020/11/28/aerial-perspective-in-paintings-1-ground-rules/ ; `light.js` |
| Sky holes: 3 to 8 per crown mid-distance, lighter than the crown but darker than open sky, none past 1 km | **PROPOSED start values** | Painter snippets; the hole budget belongs to the look decision | [L4] rule 12 https://www.outdoorpainter.com/?p=18609 |
| Edge softness that rises as contrast with the backdrop falls | **Defer to grade/look** | Painterly-leaning; keep out of materials | [L4] rule 13 |
| Per-bluff opacity variety (some crowns veils at 0.3 to 0.5) | **Adopt on the shell, not by alpha** | We keep the shell opaque and vary value and fringe density instead, to avoid blending | [L4] rule 14 https://gurneyjourney.blogspot.com/2009/06/transparency-of-foliage.html?m=1 |

### 2.5 Wind

| Technique | Decision | Why | Source |
| --- | --- | --- | --- |
| Hierarchy: trunk sway shared, one or two independent branch levels, leaf flutter on top | **Adopt** | SpeedTree Games mode does this "for performance reasons"; aspen: a few stems move, the leaves carry the flutter | [L1] 1 finding 2 https://docs.unity.com/en-us/speedtree-modeler/10/wind-games |
| One shared wind field drives trees, grass and cloth (same gust noise on all) | **Adopt: trees read `windAt`** | Tsushima shipped it; our `wind.js` header already names trees as readers | [L1] 1 finding 10 https://blog.playstation.com/?p=345372 ; `wind.js` |
| Bend scaled by height with the displaced position renormalized to the original length | **Adopt** | Keeps stems from stretching; same trick as the canola stalk | [L1] 2 GPU Gems 3 ch. 16 |
| Smoothed triangle-wave detail motion with incommensurate frequencies | **Adopt for leaf flutter** | Already adopted in the grass plan | grass-wind SYNTHESIS 2.6 |
| Aspen flutter 3 to 5 Hz at 2 to 4 m/s | **Hypothesis only; free parameter** | One secondary citation, UNVERIFIED. Do not tune to it | [L5] 2a https://pmc.ncbi.nlm.nih.gov/articles/PMC5234829 |
| Whole-tree sway frequency from cantilever scaling (diameter over height squared) | **Use the scaling shape, not a number** | Broadleaf trees reportedly break the cantilever fit; no aspen Hz exists | [L5] 2f https://napier-repository.worktribe.com/output/252179/natural-sway-frequencies-and-damping-ratios-of-trees-influence-of-crown-structure (SNIPPET) |
| Per-branch stress and prevailing-wind adaptation (Pirk Windy Trees; SPH wind) | **Reject (SPH); keep a prevailing-lean constant per bluff** | SPH is out of budget; a lean toward the wind is free | [L2] 2.8 https://storage.googleapis.com/pirk.io/projects/windy_trees/index.html |
| Sway skipped beyond a distance (leaf sway off past 50 units in a three.js demo); animation off by screen size (Nanite) | **Adopt: flutter off past about 120 m; stem sway off past about 400 m; far shell moves only as brightness** | Sub-pixel motion is wasted and aliases | [L3] 1 finding 5 ; [L6] 2.4 |
| Per-tree particle systems for leaves and sway | **Reject** | Tsushima's own early attempt was too costly and wrong on trees | [L1] 2 Sucker Punch |
| WPO-style sway | **Adopt with computed bounds** | Our sway is vertex math, so the cull sphere must include sway amplitude (Epic's own point) | [L1] 1 finding 8 |
| Falling leaves, ground leaf discs | **Defer** | Charming, not load-bearing | [L1] 2 Tsushima |

### 2.6 Shadows

| Technique | Decision | Why | Source |
| --- | --- | --- | --- |
| No shadow-map casting from trees at first | **Adopt (PROPOSED)** | Branch and leaf shadow passes cost about 4 ms on a 237k-branch forest on an RTX 2060; each cascade re-renders the caster set. Aspen light, dappled canopies lose little | [L3] 2.9 ; [L6] 2.3 |
| Bluff ground shadow from the field: march the sun direction through `bluffField` heights, as `cloudShadow` marches the cloud field | **Adopt for a spike (S-T4)** | Fields not agents; canola, road and terrain read it. Cost depends on how cheap the field is, hence the camera-following height texture variant | grass-wind SYNTHESIS 2.10 terrain-proxy idea ; `sky.js` `cloudShadow` |
| `castShadowPositionNode` proxy casters, `CSMShadowNode`, `TileShadowNode` | **Defer; keep the hooks** | The hooks exist in r187 (`Renderer.js:3756`); CSM `maxFar` default is 100000, far beyond 5 km; TileShadowNode unread | [L6] 1 findings 2 to 4 ; 2.3 |
| Alpha-tested shadows (`castShadowNode`, needs `shadowMap.transmitted`) | **Reject for now** | Extra cost per shadow sample, only needed if we cast | [L6] 2.3 |
| Crown self-shading by AO ramp and normals instead of shadows | **Adopt** | See 2.4 | |

### 2.7 Performance, culling and alpha

| Technique | Decision | Why | Source |
| --- | --- | --- | --- |
| Cull per bluff or cluster, never one world-spanning bound | **Adopt** | One monolithic InstancedMesh made about 1M instances per frame; 20 clusters gave about 3x | [L3] 1 finding 4 https://discourse.threejs.org/t/procedural-instanced-forest-high-performance-real-trees/88610.md |
| GPU compaction plus indirect draw, one draw per tier | **Adopt (we ship it)** | Closest published match is Yotei: over 1M trees, rocks and bushes culled to about 60,000 for the G-buffer | [L1] 1 finding 9 https://blog.playstation.com/?p=411201 |
| Deterministic prefix-sum compaction (not atomic append) | **Adopt (our own lesson)** | Atomic order varies run to run and flipped depth ties; the ordered scan kept shots byte-identical | [HARNESS] plant cost |
| Few archetypes, many instances (SpeedTree 3 to 5 models per species; Firewatch about 23 kinds, 4,600 placements, secondhand) | **Adopt 3 to 5 skeleton archetypes per species, via the seed** | Cuts unique shapes without storage | [L1] 2 SpeedTree https://docs.unity.com/en-us/speedtree-runtime-sdk/10/gpu-performance ; [L4] finding 6 (snippet) |
| Interior leaf trimming, minimal leaf shader, front-to-back order | **Adopt** | SpeedTree: overdraw "can grow quickly in dense forests"; we are pixel-bound | [L1] 1 finding 4 |
| Alpha-to-coverage on leaf cards at the fringe (we run MSAA; r187 wires `alphaToCoverageEnabled`) | **Adopt for a spike (S-T2)** | Order-independent, no sorting, but only about five coverage levels at 4x and poor close up | [L6] 1 findings 1, 5 (`WebGPUPipelineUtils.js:212`) |
| Hashed alpha testing | **Defer** | Needs temporal accumulation, which we do not have | [L6] 2.5 https://research.nvidia.com/sites/default/files/pubs/2017-02_Hashed-Alpha-Testing/Wyman2017Hashed.pdf (not opened) |
| 32-bit indices for any merged buffers | **Adopt** | A bluff's merged mesh can pass the 65,535 limit | [L3] 2.11 https://jysandy.github.io/posts/procedural-trees |
| Convex-hull trim of impostor quads to cut overdraw | **Defer to S-T1** | About 30% of pixels in one test | [L3] open questions ; [L6] 2.2 |
| Camera-move throttle on the cull compute | **Adopt if compute cost shows** | A demo throttled updates at 0.5 units or 0.01 rad | [L3] 2.10 |
| BatchedMesh for trees | **Reject** | Needs a geometry slot per instance; our trees are vertex-built | [L6] 2.1 |

### 2.8 Determinism

| Technique | Decision | Why | Source |
| --- | --- | --- | --- |
| Integer hashes only; the same `mix32` family as canola; decorrelated streams per use | **Adopt** | Float and atomic ordering differ across GPUs; golden shots must be byte-identical on the owner's GPU | grass-wind SYNTHESIS 2.2 ; `canola.js` |
| Bluff field as CPU/GPU twins checked bit for bit | **Adopt** | Same discipline as `noise.js` / `noise-gpu.js`; the CPU twin places bluffs for compute-side culling and for exclusion tests | `noise.js` |
| Impostor bake from fixed views and a fixed seed, hashed twice | **Spike S-T3 (only if impostors are chosen)** | Determinism follows from fixed inputs, but render-target layer behavior is unverified | [L6] 2.2, open question 3 |
| Seed-time skeleton arrays from offline growth | **Reject** | A second source of truth and load time; closed-form skeleton instead | [L2] open question 5 |

---

## 3. Architecture sketch

Engine-light, as in the grass plan: fields, pure functions, tile units. A Godot port reimplements shaders and the compute pass, not the design.

### 3.1 Fields

| Field | Form | Writer | Readers | Notes |
| --- | --- | --- | --- | --- |
| `bluffField(x, z)` | closed-form function, CPU twin in `src/bluff.js`, GPU twin as TSL `Fn` with a layout (compile-size lesson, [HARNESS]) | none (a function of `seed` and `moisture`) | tree tiers, crown shell, canola compute (exclude plants where `sd < skirt`), far canopy, road (bluffs avoid it), `bluffShadow` | Returns `{ sd, crownH, id, species mix }`. `sd` is signed distance to the bluff outline (negative inside); `crownH(x, z, octaves)` is the crown-top surface |
| `beltField(x, z)` | closed-form line sampler on the survey grid plus farmyard arcs | none | tiers, shell, canola exclusion, turbines (avoid), road | Returns `{ along, across, rowProfile, species, id }`; row profile from section 2.2 |
| `moisture(x, z)` | scalar from the terrain function (low ground wetter), the field the BACKLOG already names for sloughs | terrain function | `bluffField` site test | Shared with future sloughs and ditch grass |
| `treeCells` | implicit: jittered grid of 2.5 to 3 m cells inside a bluff, or index along a belt line | none | tier compute | A tree exists where its cell hash passes the density test and `sd < 0` |
| `windAt` | existing | none | tree vertex stage (sway, flutter), far shell (silvering from `gust`) | One field; no tree-specific wind |
| `bluffShadow(worldPos)` | march the sun ray through `bluffField`, or a camera-following height texture if the march is too costly | texture compute if cached | canola, road, terrain, shells | Spike S-T4 picks the form. Multiplies like `cloudShadow` |
| `palette` additions | named colors: `aspenLeaf`, `aspenLeafUnder`, `aspenBark`, `ashLeaf`, `spruce`, `caragana` | harness panel; first values measured from photos (T0) | all tree materials | Never a per-material color |

### 3.2 Bluff field

```
// Pure. Integer hashes only.
bluffCell(seed, cell: int2) -> { present, center, radii(a, b), rot, H, id }   // jittered 600 m grid, accept by moisture
bluffField(seed, xz, octaves) -> { sd, crownH, id }
  sd     = polarOutline(xz - center, rot, radii, noise(id)) // blobby, never an ellipse
  env    = H * smoothstep(0, edgeW, -sd) ^ 0.6               // dome-like edge profile, edgeW 20-30 m (PROPOSED)
  bumps  = crownDomes(xz, cellSize = 3 m, octaves)           // jittered-grid crown tops, same cells as trees
  crownH = env * (1 - bumpDepth * (1 - bumps))
```

The bluff's crown surface is one function evaluated at different octave counts. The far shell uses few octaves (prefiltered to the pixel footprint); the near tier uses all, and each tree root samples `crownH` so its crown top reaches the same surface. That is what keeps tiers coherent without a crossfade.

CPU twin: placement, tile culling (bounding circles with `H` and the sway margin), and the canola exclusion test used by tools. Canola reads `sd` in its compute pass (it already culls road and fade) and removes plants inside `skirt` meters of the edge, replaced by a short grass-colored fringe later (ditch grass milestone).

### 3.3 Shelterbelt field

`beltField` stores nothing: belts are lines on the section grid (field belts, N-S within about 15 degrees) and L or U shapes on the north and west sides of farmyard cells chosen by hash, with the farmyard coordinates shared with turbines' "farm mask" style placement, so a farmyard, its belt and its grain bins agree. Along-belt coordinate drives tree index; across-belt coordinate picks the row. Rows (outside to inside): caragana strip, one fast row, ash, spruce, with in-row spacing from section 2.2. Far, a belt is an extruded shell (profile height by row, a long strip mesh per belt segment, same vertex-built style as the bluff shell). Near, trees come from the same tree function with a species per row.

### 3.4 The tree function (seed to skeleton to parts)

Language-neutral, as in the grass plan; TSL and Godot both implement it. Pure, integer hashes, nothing stored.

```
treeParams(seed, species, treeId, fields) -> {
    root: vec3,                  // xz from the cell, y from groundH; crown top from bluffField.crownH
    height, dbh, crownBase, crownR, lean0, flare,
    nL1, nL2, nLeaves,           // counts per level (PROPOSED aspen 12, 3 per L1, 300 cards)
    seed2, phase, tint
}

treeSkeleton(p, level, idx) -> { p0, p1, p2, r0, r1 }   // quadratic Bezier + radii, closed form
  L0 trunk:   one Bezier, slight kink from hash, taper + root flare
  L1 branch i: attach t from hash within [crownBase, height]; azimuth = i * 2.39996 + jitter;
               down angle, length from the envelope (AttractionUp / PruneRatio analog); apical dominance: lengths shrink up
  L2 twig j on branch i: same rule, shorter; leaves hang at L2 tips and along L2 (phyllotaxis)

treeVertex(p, part, vertexId, tier, wind, time) -> { position, normal, color, ao, translucency, gloss }
  part: trunk ribbon | L1 + L2 ribbons | leaf cards (card = cluster of ~10 leaves)
  wind: whole-tree lean from windAt at the root; L1 sway about 1 level; leaf flutter via triangle waves
  tier: drops L2 and cards (mid), swaps cards for crown lobes (mid), disables flutter past about 120 m
```

COMPUTED vertex budget for one near aspen, from PROPOSED counts: trunk 8 segments (16 triangles); 12 L1 branches x 5 segments (120 triangles); 36 L2 twigs x 3 segments (216 triangles); 300 leaf cards (600 triangles). Total about 950 triangles, about 1,650 vertices. For scale, canola draws about 410 vertices per plant, 40k plants, about 16M vertices ([HARNESS] plant cost), so 600 near trees (about 1.0M vertices) are about 6% of the canola vertex load; the risk is overdraw, not vertices.

Mid tier per tree: trunk ribbon plus 8 crown lobes (displaced low-poly ellipsoids, 32 triangles each), about 270 triangles. The lobe centers are the L1 branch tips, so mid and near trees share one skeleton and swap detail rather than shape.

### 3.5 Per-tree records and culling (reuse of the canola pattern)

- A **tree tile** is 16 x 16 tree cells (about 40 m at 2.5 m cells), the same shape as `TILE` in `src/plant/tiles.js`. The CPU picker (generalizing `pickTiles`) keeps tiles whose bounding box (bluff circle, `H`, sway margin) meets the frustum and a tier ring, using 3D distance as canola does so altitude thins the trees.
- A compute pass per tier writes one 32-byte record per live tree (root, height, crown radius, lean, seed, fade, widen), as canola does ([HARNESS] plant cost). Vertex shaders read the record instead of recomputing ground height and wind per vertex.
- Culling: one workgroup per tile ranks live trees (inside the bluff, `sd < 0` for stems, not faded, bounding sphere in frustum) with a shared-memory prefix sum, one thread writes the indirect draw args, a scatter pass packs live records in cell order. Same ordered scan as canola; byte-identical by construction.
- Mid and near use an edge band, not the whole bluff: stems only where `sd` is between about -12 m and 0, since interior trunks hide behind edge trees and the shell. PROPOSED; the count matters (section 4).
- Shelterbelts: tiles run along the belt line; record index is the along-belt slot, row from across.
- Shell and belt strips draw from their own indirect args, one draw per bluff or belt segment, culled at bluff level (the cluster rule in 2.7).

### 3.6 Tiers and distances (PROPOSED; spike S-T5 sets them from measurement)

| Tier | Range | Content | Wind |
| --- | --- | --- | --- |
| T0 near | 0 to about 50 m | full trees in the edge band (stems, L1, L2, leaf cards, A2C fringe), shell dropped about 1 to 2 m below crown tops so trees stand out | whole-tree lean, L1 sway, leaf flutter |
| T1 mid | about 50 to 350 m | trunk plus crown lobes, fringe cards on the top edge only | lean and slow sway, no flutter past about 120 m |
| T2 floor | everywhere in 6 km | crown shell per bluff and extruded belt strips, octaves prefiltered to the pixel footprint | brightness only: silvering from `windAt` gust |
| Beyond | 6 km | fog; the shell is already a dark band | none |

Tier boundaries use a per-tree random fade distance (the canola dither) for the edge band, so no ring seam shows. The shell is never faded.

### 3.7 Shading and wind through the shared layers

- All tree materials call `shade(u, base, N, worldPos, { translucent })` from `src/light.js`: sun tint, cloud shadow and the per-channel haze come for free. Tree-only terms feed `base` and `N`: crown-sphere normal bend, crown-depth AO ramp, pale-underside mix from the wind gust, bark value. Nothing brings its own lights or colors ([STYLE]).
- Far brightness: the shell's color is `mix(aspenLeaf, aspenLeafUnder, flipFraction)` with `flipFraction` from `windAt(...).gust`, so a gust crossing the field and a gust crossing a bluff are one gust, as in the canola far canopy.
- Look decision stays in the grade: no per-material contrast or tone curves; painterly options (edge softness, sky-hole budget) live in `grade` ([STYLE], [L4] rule 17).

---

## 4. The bar for trees

Measurable targets the harness reports on demand, not a gate or CI (README decision 7). **PROPOSED** unless a source is given. Camera heights follow the photos: about 1.2 to 1.5 m, looking level and sideways ([grass-wind lead review] item 5).

### 4.1 Targets

| ID | Target | Value | Source |
| --- | --- | --- | --- |
| TB1 | Bluff mass value and hue at 1 to 5 km, against sky and against canola | Within a tolerance of the measured photo crops: same ordering (bluff darker than canola and sky), mean luminance and hue of the bluff mass within +/- 10% of the photo crop. Photo crops are measured in T0; no sourced colors exist | PROPOSED ; [L5] 2e (no colors found) ; [L4] rules 1, 4 |
| TB2 | Aerial perspective | Value range of a bluff compresses with distance: full range inside 1 km, about 0.5 at 3 km, under 0.2 at 5 km (start values) | [L4] rule 4 (secondary) |
| TB3 | Silhouette read at 200 m to 1 km | Rounded mass with a lumpy top edge (crown noise 1 to 2 cycles per crown width) and a visible fringe at 200 m; no fringe past 1 km. Judged against the owner's reference photos | [L4] rules 7, 8 ; PROPOSED |
| TB4 | Bluff count and placement | About 1 to 2 bluffs per km2 in the sample view; none on the road; no two equal-size neighbors; 40% covered in clumps (all start values, tuned to photos) | [L4] rules 9, 10 ; PROPOSED |
| TB5 | Canola exclusion | Zero canola plants (by compute readback) with `sd < skirt` inside a bluff or belt, at every golden view | PROPOSED ; fields-not-agents |
| TB6 | Frame time delta | Trees on minus trees off, same view, same GPU timing: at most 1.0 ms at 5120x1440 (**COMPUTED** split: shells 0.2, mid tier 0.3, near tier 0.4, compute 0.1). The whole frame target is 8.3 ms at 120 fps | PROPOSED ; [HARNESS] numbers |
| TB7 | Counts | Shells: about 170 in range (**COMPUTED**: 113 km2 within 6 km x 1.5 bluffs per km2), most culled by the frustum; mid tier at most 4,000 trees; near tier at most 600 trees | PROPOSED |
| TB8 | Pixel cost of the near tier | Fragments per pixel on a tree-dense view at most 2x the shell-only view; alpha layers per pixel capped (the cap itself is unmeasured, [L1] open question 5) | [L1] finding 4 ; PROPOSED |
| TB9 | Popping | Per-pixel frame difference during a slow dolly through T0/T1 boundaries stays below the baseline from the same dolly with LOD frozen (same method as the canola popping bar) | grass-wind B12 |
| TB10 | Far stability | Static camera, frozen wind: consecutive frames identical. Wind on: shell luminance flicker at 2 to 5 km under a threshold set from the owner-approved render | grass-wind B13 |
| TB11 | Wind coherence | Tree lean and the far gust brightness read the same `windAt` field: a gust front crossing a canola field and a bluff stays one front (cross-correlation of brightness strips, as in the wave tool) | grass-wind B5 method |
| TB12 | Determinism | Same seed, camera, time and parameters give a byte-identical PNG across two runs and after a reload, with trees on | [HARNESS] S1 ; B14 |
| TB13 | Twin check | CPU and GPU `bluffField` agree bit for bit on a 1,024-point grid | PROPOSED ; `noise.js` precedent |
| TB14 | Compile size | Tree materials add under about 100 KB WGSL in total (PROPOSED); the trunk of the tree function is a WGSL `Fn` with a layout | [HARNESS] shader compile |
| TB15 | Stateless | No per-tree state buffer survives a frame; the records are rewritten each frame | PROPOSED |

### 4.2 Golden views for trees

All with fixed seed, time, wind phase, sun and sky preset. The IDs continue the project's golden camera list in `src/cameras.js`; the names here are provisional.

| ID | View | Used for |
| --- | --- | --- |
| TG1 | Road view (1.3 m) with a bluff 100 to 200 m off, canola in front | TB3, TB5, mid tier |
| TG2 | Horizon at 1 to 3 km: bluffs and a shelterbelt wall as dark masses over a gold band | TB1, TB2, TB4 |
| TG3 | Far band at 5 km, near-horizontal, haze | TB1, TB10, shell prefilter |
| TG4 | Standing 8 m from a bluff edge, eye 1.7 m | near tier quality, TB8 |
| TG5 | Low sun, bluff backlit | translucency, crown AO, TB1 |
| TG6 | Farmyard with L-shaped belt and bins, 100 to 300 m | belt field, species rows |
| TG7 | Slow dolly from 600 m to 20 m toward a bluff edge | TB9, tier seams |
| TG8 | TG2 at calm, gust front arriving, front past | TB11, silvering |
| TG9 | 150 m altitude looking down a bluff | top-down shell, shell-versus-trees overlap |

---

## 5. Build sequence

Each milestone says what it proves and its exit check. No durations. A milestone is done when its exit check passes against the bar in section 4. Smallest first: one tree before a bluff, one bluff before a forest.

**T0. Measure first.** Add tree crops to `src/metric.js` from the reference photos (bluff mass, belt wall, canola band, sky) and read value, hue and angular height; local only, `reference/drive/` stays private. Record a trees-off baseline frame time and pixel counts for the golden views. Add a `trees` timing stage to the bridge.
*Proves:* we have real colors, values and angular sizes for bluffs and belts, and the delta for TB6 is measurable.
*Exit check:* the crops print numbers that match a hand read of the photos; TB1 reference values are recorded; the baseline frame time is logged for TG1 to TG3.

**T1. One aspen on a turntable.** `treeParams`, `treeSkeleton`, `treeVertex` for one aspen: trunk, L1, L2, leaf cards; white bark, leaf colors from `palette`; whole-tree lean and flutter from `windAt`. A 10-seed contact sheet, as canola's. Spike S-T2 (alpha) and S-T7 (normals, AO) run here.
*Proves:* the tree function interface, the vertex budget, the leaf-card look and the shading terms.
*Exit check:* height and dbh inside the section 2.1 ranges; triangle and vertex counts recorded against the COMPUTED budget; the 10 seeds differ visibly and read as aspen; the same seed is byte-identical twice; no per-tree stored state (TB12, TB15).

**T2. Bluff field and far shell.** `bluffField` as CPU and GPU twins, the crown shell per bluff with octave prefiltering, indirect draw per bluff, canola exclusion from the field, fog and `shade()`. Most golden views are far, so this milestone carries most of the value.
*Proves:* the field idea (canola and the shell read one function) and that the far band reads as dark rounded masses.
*Exit check:* TB13 and TB5 pass; TG2 and TG3 render; TB1 and TB2 within tolerance of the T0 numbers; TB10 passes; the shell delta is inside its 0.2 ms share (TB6).

**T3. Mid tier.** Tree tile picker, per-tree records, prefix-sum compaction, indirect args per tier, crown lobes and trunk ribbons in the edge band, fade distance per tree.
*Proves:* the canola compute pattern carries a second system; the mid tier sits on the shell without a pop.
*Exit check:* TG1 renders; TB7 counts hold; TB9 passes between the shell and mid tier; goldens byte-identical (TB12); the tier delta is inside its 0.3 ms share.

**T4. Near tier.** Full trees in the edge band with leaf cards, L1 sway, flutter, A2C or dither (as S-T2 decides), flutter distance cutoff.
*Proves:* the walk-up view, and that overdraw stays bounded.
*Exit check:* TG4 renders at 5 m with no obvious cards or holes; TB8 and TB9 pass across T0/T1; the tier delta is inside its 0.4 ms share; nothing flickers in a frozen-wind shot.

**T5. Light.** Crown-sphere normals, crown-depth AO, translucent wrapped term, the gust silvering, `bluffShadow` (S-T4), bark value, sky-hole budget (look-dependent).
*Proves:* a bluff shades as one volume under low sun and responds to a gust.
*Exit check:* TG5 and TG8 read right to the owner; TB11 passes; the shadow term cost is recorded and inside budget.

**T6. Shelterbelts and farmyards.** `beltField`, row profile, species kit (caragana strip, ash, spruce) built on the tree function, belt strips for the far, farmyard L-shapes, canola and road exclusion, turbine avoidance.
*Proves:* the second field and a multi-species kit on one plumbing.
*Exit check:* TG6 and TG2 show belts from 100 m to 3 km; belt rows follow the section 2.2 profile (heights 5, 15, 18 m); TB5 holds for belts; spruce reads darker than ash.

**T7. Budget pass and spike-driven swaps.** Add a draw-distance scalar; apply S-T1 (impostor or not for the belt mid tier), S-T5 (tier distances) and S-T6 (leaf LOD); cut whatever exceeds TB6.
*Proves:* the whole system fits its budget at the target resolution.
*Exit check:* TB6 and TB14 hold with all tiers on at TG1 to TG3 and TG6; if the 1.0 ms share cannot hold, the shortfall is written down with the cut that closes it.

**T8. Golden review.** Run TG1 to TG9 together; side-by-side contact sheet against the photos; owner review; fit constants (heights, bluff size, edge profile, colors) to what the owner accepts; port notes for Godot (bluff cell, tree record and shell strip as the portable units).
*Proves:* trees meet every bar together.
*Exit check:* all of section 4.1 passes in one run; the owner signs off on the contact sheet.

Spikes (section 6) slot in as follows: S-T6, S-T8 before T2; S-T2, S-T7 in T1; S-T4 before T5; S-T1, S-T5, S-T3 before T7.

---

## 6. Spikes

Small experiments that must run before the build commits to the related choice.

| ID | Question | What to run | Decides | Source of the doubt |
| --- | --- | --- | --- | --- |
| S-T1 | Shell versus octahedral impostor for bluffs at 300 m to 1.5 km, and for belt trees | Bake one hemi-octahedral aspen impostor (16 x 16 views, 2048 atlas) and a shell bluff of the same footprint; compare silhouette and value to a photo crop; time both on the 5070 Ti, counting fragments | the mid and far design; whether an impostor path exists at all | [L1] finding 6 ; [L3] findings 6, 7 ; [L6] 2.2, 2.6 |
| S-T2 | Alpha-to-coverage versus alpha test versus dither for leaf-card fringes | One aspen and a dense edge band at 4x MSAA (check our sample count), at 5, 20 and 60 m; frame time, fragments, a pixel diff of two runs | the near-tier leaf alpha mode | [L6] findings 1, 5 and open question 2 |
| S-T3 | Impostor bake determinism and bake time | Bake the same seed twice, hash the bytes, time the pass. Needed only if S-T1 keeps impostors | whether impostors may exist under the golden-shot rule | [L6] open question 3 |
| S-T4 | Bluff shadow on the ground: ray march through the field versus a camera-following height texture, versus `castShadowPositionNode` proxy casters | Cost per pixel on canola at TG1 and TG5; byte-stability; look | the shadow plan and whether tree shadow-map passes are ever needed | [L6] open question 1 ; [L3] 2.9 shadow cost |
| S-T5 | Tier distances and edge-band depth | Sweep the T0/T1/T2 radii and the band depth; plot the delta frame time and the tree counts at TG1, TG4, TG7 | ranges in 3.6, TB7 and TB8 | [L1] finding 5, open question 5 |
| S-T6 | Bit-exact `bluffField` twins, and WGSL size of the field as a function with a layout | Run 1,024 points through both; read `fields.compileStats()` | TB13, TB14; whether the field may be called in canola's compute | [HARNESS] shader compile |
| S-T7 | Crown-sphere normals, crown-depth AO and translucency one at a time on a single aspen under three sun angles | Render with each on and off; compare against a photo crop of a backlit bluff | which shading terms ship | [L1] finding 12 ; [L6] open question 8 (all UNVERIFIED) |
| S-T8 | Aspen leaf geometry: single card with petiole-axis rotation versus double card; flutter frequency and amplitude by eye | A turntable with a wind slider; 3 to 5 Hz hypothesis against 1 to 2 Hz | card type, flutter constants | [L3] open questions ; [L5] 2a |
| S-T9 | Silvering: does a gust-driven pale-underside mix read as aspen at 500 m to 3 km, and does it fight the canola gust effect? | TG8 with the term on and off; owner look | whether silvering ships | PROPOSED ; [L5] 2a |
| S-T10 | Prefiltered shell octaves against shimmer at 2 to 5 km | Frozen wind, dolly slowly; measure luminance flicker with octave cutoff by pixel footprint versus a fixed cutoff | far-stability method | [L1] open question 3 ; canola S12 |
| S-T11 | r187 shadow nodes | Read `TileShadowNode.js` and `CSMShadowNode.js` in full; confirm `updateFrustums`; check the CSM metalness anecdote on r187 | whether a shadow-map path is even available as a fallback | [L6] open question 7 |

---

## 7. Conflicts and weak evidence

**1. Impostors versus shells for far trees.** Lanes 1, 3 and 6 lean on octahedral impostors as the mature answer ([L1] finding 6; [L3] findings 6, 7; [L6] 2.2); lanes 2 and 6 also describe shells as the cheap far field ([L2] 2.12; [L6] 2.6). All impostor evidence is about individual trees that repeat. Our dominant case is a unique-shape bluff seen from far away. We choose the shell and keep impostors as a spike for repeated belt and yard trees. This is our reasoning, not a sourced result; S-T1 measures it, and the shell choice is reversible because tiers sit on top of it.

**2. Impostor atlas memory.** Lane 3 reports about 11 MB at 1024, 45 MB at 2048 and 180 MB at 4096 per channel set ([L3] 1 item 8, from the hdrsniped page); lane 6 derives 16 MB for a 2048 RGBA8 atlas ([L6] 2.2). The page's figures probably include mips, depth, or more channels. Use the derived arithmetic (**COMPUTED**: 16 MB color, about 32 MB with a normal/depth atlas, per species) until a TSL bake is measured.

**3. Shelterbelt spacing.** Lane 4 reads the Manitoba Historical Society as "about four rows per quarter section (about 800 m)" and derives belt spacing from it ([L4] rule 11); lane 5's PFRA and Agdex sources say up to five rows per belt, two to four rows typical per quarter section, and "eight primary belts per half mile for erodible fields" ([L5] 2c). Those are different quantities (rows within a belt versus belts across the land). The plan treats belt spacing as a free parameter (100 to 800 m) tuned to the photos, and takes row structure and spacing from the Agdex table.

**4. Aspen height.** Silvics and NRCan give 20 to 25 m for forest-grown stands; the PFRA table gives hybrid poplars 18 m and a 10 to 25 year life ([L5]). Prairie bluff trees are unsourced and probably shorter and wind-stunted (Silvics notes bent stems on exposed sites). The plan starts at 8 to 18 m and tunes by photo, not by forestry tables. Also note the Silvics height figure was printed with a unit typo in the lane's source ([L5] 1 item 1).

**5. Sway physics has no aspen number.** Lane 5 found no Hz for aspen or poplar; cantilever scaling is reported to fail for broadleaf trees; the 3 to 5 Hz leaf flutter is one secondary citation. All sway and flutter constants are free parameters tuned by eye. This matches the grass plan's treatment of canola `f0`.

**6. Weak evidence list.** Weber-Penn defaults were never read (the Duke PDF came back as binary, [L2] and [L3] both). Lane 3's license picture is partial: EZ-Tree is MIT (page shows it), agargaro MIT, Sapling GPL, hdrsniped contradictory, proctree.js and zhangjt93 UNVERIFIED; we copy ideas and parameter names only, no code. Lane 4's painters' rules come from search snippets and two secondary summaries (Carlson, Payne text unread, Schmid unopened); the 1 km aerial-perspective threshold is two secondary sources. No lane found aspen-specific drawing guidance, bluff size or location statistics, or measured aspen colors. Several lane-5 claims are SNIPPET-only (balsam poplar, bur oak, understory, stem density of mature stands) and are not used as numbers.

**7. Game-source numbers are not budgets.** Yotei's 1M to 60,000, SpeedTree's 3 to 5 models, Nanite's 100,000 bones in 0.1 ms, Caner Milko's 12.0 ms for 237,551 branches on an RTX 2060, and jysandy's 39 fps with 101 trees at 467,856 triangles each are from other engines and GPUs. Lane 1 found no forest frame budget anywhere. None carry into section 4; TB6 and TB7 are our own numbers until T0 and the spikes replace them.

**8. Nanite Foliage version.** Epic's cached page says 5.9 experimental; press says 5.7 ([L1] finding 7). Irrelevant to the plan unless voxel forms become a Godot-port candidate.

**9. Our budget arithmetic is optimistic.** The frame is about 7.9 ms mid-field, mostly pixel cost ([HARNESS]); an 8.3 ms total leaves nothing for trees. TB6 is a delta against the same view, and the 1.0 ms share is only reachable if the canola pixel-cost item lands (backlog) or the tree golden views use the shorter canola ring they will naturally have near a bluff. If neither holds, the near tier loses detail first and the shell stays.

**10. The silvering idea is ours.** It rests on one verified fact (paler undersides) and one hypothesis (gusts flip enough leaves to change crown value at 500 m to 3 km). It may be too weak to see, or too strong against the canola gust effect. S-T9 decides; it costs one `mix`.

---

## 8. Open questions for the owner (Matt)

Only the ones whose answers change the plan.

1. **How close will the camera get to trees, and will it enter a bluff?** Today's plan has a near tier down to about 5 m at the bluff edge and no interior. If the camera never goes closer than about 20 m, T4 shrinks to a mid tier and the 0.4 ms near share is free. If it must walk inside a bluff, we need interior stems, a shaded understory and collision, which is a new milestone and a different cull.
2. **Bluffs or shelterbelts first, and how many farmyards?** Bluffs carry most horizon views and come first (T2). If shelterbelt walls and farmyards matter more for the shots you care about, T6 moves ahead of T3 to T5 and the species kit (ash, spruce) enters earlier.
3. **Painterly or photographic?** It changes the far shell's edge treatment (fringe, softness, sky-hole budget) and whether leaf-level cards matter at all. The plan keeps the choice in the grade; a painterly answer would let us drop A2C and the near fringe cards.
4. **May we measure bluff and belt colors and angular sizes from the reference photos?** The crops stay local and nothing in `reference/drive/` is committed or uploaded. This is the only source for tree colors (no lane found any) and for typical bluff size. Rough numbers from your memory (how tall and how wide the bluffs looked at the road) would also help calibrate T2.
5. **July only, or autumn too?** Aspen gold in September is a very different palette and would add a second set of colors and a leaf-drop state. If July only, `palette` gets one set.
6. **Should we fetch the large GDC and SIGGRAPH decks?** Serious Sam 4 (layer stack, far forest splatting), Horizon placement, Far Cry 5 SIGGRAPH notes and the Frostbite terrain deck are over the fetch limit ([L1] method note); they could supply tier ranges and placement numbers. Downloads need your yes. Our recommendation: Serious Sam 4 only, before T7. The plan does not depend on any of them.
7. **How hard should the 1.0 ms tree share bind?** If you would rather accept a lower frame rate in tree-heavy views than cut near detail, say so; if 120 fps in every view is the rule, the near tier is the first thing to shrink.

## Addendum (2026-12-02): field shelterbelts (T6)

Sources: `04-composition-drawing.md` item 10 (MHS: field belts north-south against the westerly wind) and
`06-shelterbelts.md` (AAFC/PFRA tables, Alberta guide, Saskatchewan removal studies). Lead review:

1. Field belts are single rows on the north-south quarter lines (primary belts; east-west secondary belts deferred),
   on about one line in six (AUTO: ~30% of belts were removed 2008-2016 in a Saskatchewan study, SNIPPET, and the
   free-seedling program ended in 2013, so what remains is old and gappy); some run a full quarter, some part of one.
2. Species per belt: caragana hedges (4.5-5 m), green ash / elm / maple (12-15 m), poplar (18-25 m), white spruce
   (16-20 m) (AAFC Table 1, OPENED); none on grid roads, near the highway, in the valley, on the rail line or through
   a yard (yards keep their own multi-row belts).
3. Drawn as an instanced wall per belt (no tree geometry): lumpy rounded crown, ragged sides, gaps, tapered ends,
   leaf-cluster mottling; the ground profile comes from the CPU. Reads well from the road (100 m to 9 km); close up
   it is a smooth wall (real trees along belts near the camera, as for the bluffs, are the next step).


## Addendum (2026-12-02, after Matt's feedback: "shimmering way too much" up close, "green lumps" far away)

**Near (`trees.js`).** Measured: in 1/30 s nearly every crown pixel changed. Causes: every leaf card spun at 4 Hz
(0.35 rad) and showed its pale underside by |quake|, so it flashed at 8 Hz; the leaf disks were hard cutouts with
alpha test, which crawl as they move; sub-pixel disks sparkled at range. Fixes: quake 0.12 rad and only within ~60 m;
the underside only from gust silvering, as a smooth share; disk edges a pixel wide through alpha to coverage, no alpha
test; below ~2 px the card merges into one opaque blob; cards 1.4 m (fuller crowns). With the wind stopped a frame
pair now differs in 0.14% of pixels; with wind, what changes is the sway itself.

**Far (`fartrees.js`, research `07-far-impostors.md`).** Bluff shells, belt walls, farmyard hedge boxes and the valley
woods layer were smooth surfaces with no tree-scale shape, though a 10 m crown 2 km off is ~13 px wide at 5120.
Now ~24k camera-facing crowns stand where those surfaces are (bluff edges every ~6 m domed shorter at the edge, a
sparse inside, belt rows, yard rows, valley woods on a 15 m grid where the CPU woods mask is high), each a lobed crown
with sphere normals lit by the sun (cones for spruce), a trunk, coverage through alpha to coverage, merged into one
mass below a few pixels; the surfaces drop under them as fill (shells 80%, belt walls 70%, yard hedges 60%, woods
layer 75%). Aspen, ash and poplar hand over from the real trees at 300-350 m; spruce, caragana and yard rows start at
~80 m. +0.07 ms at G1. `farTrees` 0 restores the old look.

**Second pass (2026-12-02, same day).**

- Near leaves: two offset, differently rotated grids of pointed leaf ellipses (5 x 5 per card, ~17 cm) instead of
  nine disks or one regular dot screen, each leaf jittered, rotated and shaded on its own; cards seen edge-on fade
  out (they drew dark streaks). One aspen at 30 m: 1.4% of leaf pixels change per frame in wind. Inside a bluff at
  10-20 m about 12% of crown pixels change per frame, half of it leaf quake (`leafFlutter`, 0.12) and half the sway.
- Far crowns: each card stands at the crown's front (one radius toward the camera), so a belt wall or bluff shell as
  wide as the crown no longer hides all but the tips; from the air the card tilts toward the camera about the
  crown's middle (spherical billboard), so bluffs seen from a few hundred meters up are crowns, not flat dark ovals;
  trunks are ~30 cm and fade by their coverage below a pixel (they read as fat white posts); belt spruce are skirted
  to the ground.
- The valley woods were 170 m sawteeth at 2 km: the far canopy's 96 log-spaced rings left 9% radial steps, and the
  woods layer rises 11 m. Now 256 rings (+0.26 ms) and the woods patches are drawn per pixel from an interpolated
  wall mask.
- Near bluffs (within the real-tree range, from about eye level): the shell's wall stops at the edge trees' crown
  base (~40% of the height), so between their trunks we see into the grove (the far side's trunks, the floor)
  instead of a black hill; the shell is double-sided there (its underside is the shaded leaf ceiling, hidden when the
  camera stands inside the outline) and lighter. From above the crowns the wall stays down (a ring of trees around a
  sunken middle otherwise), and the inside's far crowns come in from 60 m (real trees stand only in the edge band).
- The real-to-far hand-over: each crown switches on whole at its own distance (near + 5..50 m) instead of an alpha
  fade, which dithered gray ghosts over the real trees.
- Leaves thin out toward each card's rim and hang at static hashed tilts (lighting variety, no shimmer: the tilt
  fades out with the leaves).
