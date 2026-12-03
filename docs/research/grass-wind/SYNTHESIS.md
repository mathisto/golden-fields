# Grass and wind: build strategy

## Lead review (2026-12-01): final calls

The draft below is accepted as the plan, with these decisions and corrections. Where this section and the draft
disagree, this section wins.

1. **Accepted as written:** plants derived from `(seed, cell, index)` with nothing stored; vertex-built tile
   instances first, compute-culled indirect draw deferred behind S2/S6; prefix-ordered LOD; one `wind` and one
   `canopyTilt` shared by near and far; the layered analytic wind (no fluid sim); the shared style layer with gold
   bars measured pre-grade; harness first (M0) and the M0-M6 sequence; flower clusters per raceme, not single flowers.
2. **Pixel metric (4.1):** the threshold is no longer lost. It is recorded in `reference/README.md` (hue 40-65
   degrees, saturation above 0.6, value above 0.45, sRGB). M0 rebuilds the tool from that definition and must
   reproduce the photo numbers.
3. **Conflict 5 / B4 (98% gold leaves no room for a gust): corrected.** Gold *share* is the wrong single metric for
   gusts. A gust in a distant band mostly changes *brightness and sheen within the gold* (tilted racemes catch or
   lose the low sun, shadowed gaps open), and changes share mainly at mid distance, where the photos already sit
   between 45% and 98%. B4 therefore measures two things at G2 and at a mid-distance view: the swing in gold share
   and the swing in mean luminance of the gold pixels. Both start PROPOSED and are tuned against Matt's judgment of
   G5.
4. **Tilt sign:** agreed that it stays a signed parameter decided by S8. The lead's hypothesis is one candidate, not
   a fact.
5. **Q4 photo viewpoints: answered from the photos.** They were taken from a moving car (motion blur, road and
   shoulder in frame): camera about 1.2-1.5 m above the road, looking roughly level and sideways, canola from about
   20 m to the horizon. G1 and G2 use that height. G3/G4 (looking down into the field) have no photo counterpart
   except the blurred near crops in photos 4 and 5.
6. **Q6 bloom stage: answered from the photos.** Full bloom: solid yellow tops with no visible pod layer. M1 starts
   with the open-flower stage dominant.
7. **Q8 determinism:** per-machine is enough. Golden images must be identical on Matt's 5070 Ti; cross-GPU identity
   is not a goal.
8. **Q2 WebGL2 fallback:** recommend dropping parity and showing a clear "this needs a WebGPU browser" message. Chrome,
   Edge and recent Safari and Firefox cover the people we will share it with. Matt to confirm.
9. **Q7 flax:** deferred until after M5. The plant interface keeps room for a third kind.
10. **Research follow-up (before M3):** the large gust-cell spectrum (conflict 6) is a real gap. A short research pass
    on atmospheric-surface-layer spectra over crops (Kaimal, Finnigan, von Karman) runs before the wind milestone.
11. **Matt answered (2026-12-01):** WebGL2 fallback dropped, WebGPU only (Q2 closed). Target display 32:9
    (5120x1440), 60 fps floor, 120 fps goal (Q3 closed): the whole frame gets about 8.3 ms at the goal, so B15's
    6 ms for vegetation is too generous; S6 sets the real split. Still open: how strong the gust effect looked
    (Q5) and whether a painterly look is likely (Q1).
12. **No test suites for now (README decision 7).** The bars in section 4 are measurements the harness reports on
    demand, not a gate or CI. M0's exit check shrinks to: the loop works end to end and the pixel metric matches the
    photos.

---

Original draft for lead review follows. Merges the six research lanes of 2026-12-01 into one strategy. Written against the settled decisions in `README.md` (seed + code = world; fields, not agents; heightfield terrain; three.js WebGPU + TSL first, Godot later; depth over breadth, gated by a written bar) and the owner's photos in `reference/README.md`.

**Citation shorthand.** `[L1]` = `01-shipped-games.md`, `[L2]` = `02-papers.md`, `[L3]` = `03-creators.md`, `[L4]` = `04-code.md`, `[L5]` = `05-wind-physics.md`, `[L6]` = `06-real-prairie.md`, `[REF]` = `reference/README.md`, `[STYLE]` = `docs/STYLE.md`. URLs are carried from the lanes; "UNVERIFIED" marks are the lanes' marks unless this document says otherwise. Anything that is this synthesis's own proposal (not a lane finding) is tagged **PROPOSED**. Arithmetic done here is tagged **COMPUTED**.

**How the grass evidence transfers to canola.** Lanes 1 to 5 researched grass blades. The first target is canola in bloom, so each technique below is sorted into three bins:

- **Transfers directly:** anything about fields, placement, derived-from-cell generation, LOD policy, wind fields, canopy waves, distance shading, harness design. These do not care what the plant is.
- **Transfers with a change:** the blade function. A canola plant is a stiff, branched stalk 100 to 120 cm tall with a raceme of flowers on top ([L6] sec. 2.1), not a single tapered blade. The Bezier-bend, base-to-tip gradient, AO ramp and normal tricks apply to the stalk; flowers need their own representation. Ditch grass later uses the blade recipe unchanged.
- **Does not transfer:** blade counts and budgets (GoT's 83,000 blades [L1] is a grass number; a canola plant at 54 to 86 plants/m2 [L6] costs more geometry per plant but there are far fewer plants than blades), and the wind-response numbers (all measured on wheat and alfalfa [L5]; canola stiffness is UNVERIFIED [L6]).

---

## 1. The strategy in 10 lines

1. The world is a pure function of the seed. Plants are never stored: each is derived from `(seed, cell, index)` by integer hashes plus samples of shared fields ([L3] touch-grass; [L4] sec. 4 item 1; [L2] open question 10).
2. One `plant` interface serves both targets: a canola plant (stalk + raceme with a bud, open and pod gradient) and a ditch-grass blade (Ghost of Tsushima recipe). Same placement, LOD, wind and shading plumbing.
3. Draw path: tile-instanced, vertex-built geometry. LOD is a prefix of a hash-ordered list, so each ring just sets a smaller `instanceCount`, with a per-plant dithered fade. Compute-culled indirect draw is deferred behind a spike, not rejected ([L4] sec. 4; [L3] Acerola chunking).
4. Three representations on rings around the camera: full plants near, thinned clumps mid, and a terrain-attached coverage shader far. Ring seams hide behind a random per-plant fade distance ([L3] touch-grass).
5. One `wind(x, z, t)` and one `canopyTilt(x, z, t)` are the only sources of motion. Near plants and the far shader both read them, so there is no seam between near and far.
6. Wind is layered analytic fields, not a fluid sim: mean vector, large gust cells, a canopy-wave layer obeying `c = 1.4 to 2.0 x Uh` and `lambda = c / f0`, small detail, curl swirl, sparse event sources. Coupling is one way ([L5] sec. 4 A and C).
7. The gold effect is a function of view angle and local canopy tilt. The far shader is calibrated against a full-geometry render of the same field and against the photo numbers. The sign of the tilt effect is a hypothesis that a test render decides ([REF]; [L5] sec. 2.4).
8. A shared style layer (palette, light/sky/fog, final grade, variation hash) is read by every system, so the final look stays a change in the grade ([STYLE]). Lighting is cheap and field-driven: AO ramp, normal tilt, distance fade of normal and gloss, translucent flowers, cloud-shadow field, a terrain-proxy shadow instead of blade shadows, per-channel fog ([L1] findings 7 to 9; [L3] Quilez).
9. The iteration harness comes first: seeded scene, live parameter panel, fixed golden cameras with automated screenshots, frame-time readout, and a pixel-metric tool that reproduces the photo numbers. Every later claim is a number from it ([L3] sec. 3).
10. WebGPU only, loud failure on fallback. The portable unit of work is "a tile of N plants plus field textures", which maps to a chunked MultiMesh in Godot ([L4] sec. 3.2 GodotGrass, sec. 4 item 8).

---

## 2. Adopted, rejected, deferred

"Source" gives lane file and the URL that lane opened. Where several lanes agree, the primary one is listed first.

### 2.1 Plant and blade representation

| Technique | Decision | Why | Source |
| --- | --- | --- | --- |
| Blade as one curve (cubic Bezier with tilt, bend, facing), vertex-ID driven, 15 verts high LOD and 7 low, no vertex buffers | **Adopt for ditch grass** | Shipped at scale; verts from vertex and instance ID fits TSL. Bend amplitudes must stay constrained because Bezier arc length drifts | [L1] 2.1 https://www.youtube.com/watch?v=Ibe1JBF5i5Y |
| Quadratic Bezier with three control points, only the tip displaced, length-preserving rescale | **Adopt for canola stalk (start here)** | Cheaper than cubic, stiff stalks need little shape; length fix avoids stretching. Revisit cubic only if the stalk silhouette fails | [L2] 2.1 https://www.cg.tuwien.ac.at/research/publications/2017/JAHRMANN-2017-RRTG/JAHRMANN-2017-RRTG-draft.pdf ; [L2] 2.9 https://gpuopen.com/learn/mesh_shaders/mesh_shaders-procedural_grass_rendering/ |
| Canola plant = main raceme plus 3 to 6 side racemes; bud (top), open flower, young pod (bottom) gradient along each raceme | **Adopt (our own design from botany data)** | Matches the owner's "yellow on top of green". Branch count and angles are UNVERIFIED, so tune against photos | [L6] 2.1 https://en.wikipedia.org/wiki/Rapeseed |
| Flowers as individual 17 mm four-petal geometry | **Reject** | **COMPUTED:** about 2,000 to 9,000 open flowers per m2 ([L6] gives this as an unsourced order of magnitude) times a 30 to 40 m near radius is millions of quads. Use flower clusters per raceme: a few quads or one procedural fragment pattern per raceme | [L6] 2.1 (derived) |
| Flower-cluster representation: how many quads per raceme, or procedural cluster pattern | **Deferred to spike S13** | No lane has evidence; depends on photo match | none |
| Crossed-quad grass cards / star billboards | **Reject for near and mid** | GoT rejected cards for wind expressiveness and overdraw; billboards look like squares from above | [L1] 2.1, 2.6 https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-7-rendering-countless-blades-waving-grass ; [L3] Acerola https://www.youtube.com/watch?v=Y0Ko0kvwfgA |
| Hardware tessellation, geometry shaders, mesh shaders | **Reject** | Not in WebGPU. Use fixed vertex strips | [L2] 2.1, 2.9; [L4] 3.2 |
| Alpha-textured blades | **Reject** | Geometry edges stay smooth at any distance; force a quad when a blade is under about a pixel | [L2] 2.1 |
| Painterly "dab" rendering (Blendi, Castle Valley) | **Reject as the plant representation for now; the look itself stays open (STYLE.md), reachable later through `grade`** | The photos are photographic; dabs hide specular and translucency problems but commit to a non-photoreal look. A rule worth keeping: draw order and LOD must not depend on camera position | [L3] 2.2 https://patch.gg/blendi/oil-paint |
| Impostor atlases (Ilett) | **Defer** | Matters for large objects, less for a prairie viewed from walking height. Revisit for trees | [L3] 2.1 https://www.youtube.com/watch?v=uHDmqfdVkak |
| Neural methods (NeRF-Tex, neural LOD) | **Reject** | Needs trained, baked assets; conflicts with seed + code | [L2] 2.12 |
| L-system seed heads (ABOP) | **Defer** | Only relevant if native grass seed heads are added; no real-time precedent found | [L2] 2.12 https://algorithmicbotany.org/papers/abop/abop.pdf |

### 2.2 Generation

| Technique | Decision | Why | Source |
| --- | --- | --- | --- |
| Plant derived from `(seed, cell, index)` plus field samples; nothing stored | **Adopt** | Stored blades cost 408 MB for 7.3M blades in Acerola's test, doubled by compaction. Derived blades are identical when revisited, and match "fields, not agents" | [L3] 2.1 https://www.youtube.com/watch?v=PNvlqsXdQic ; [L3] 2.2 https://patch.gg/blendi/touch-grass ; [L4] sec. 4 |
| Integer hashes for all placement and attributes | **Adopt** | Float and atomic-order differences between GPUs break determinism; only draw order may vary | [L2] open question 10; [L3] Quilez Pixar story https://www.youtube.com/watch?v=BFld4EBO2RE |
| Jittered grid placement | **Adopt** | Even coverage with a small random offset | [L3] SimonDev https://www.youtube.com/watch?v=bp7REZBV4P4 ; [L1] 2.1 |
| Density-field plus dither discretization for choosing which plant type goes where | **Adopt for the crop and verge masks** | Deterministic, locally stable, art-directable. "Ecotope" as a biome selector over moisture, height, slope | [L1] 2.4 https://www.guerrilla-games.com/media/News/Files/GDC2017_VanMuijden_GPUBasedProceduralPlacementInHorizonZeroDawn.pdf |
| Crop-type index texture with 4-texel gather and random weighted pick for soft borders | **Adopt** | Index textures cannot be bilinear filtered; the gather gives a dithered edge | [L1] 2.1 |
| Field parcels from the Dominion Land Survey grid (1.6 km sections, 20 to 30 m road allowances) | **Adopt as the parcel generator** | Gives real-looking field shapes and road spacing | [L6] 5.1 https://en.wikipedia.org/wiki/Dominion_Land_Survey |
| Baked scatter binaries (`tufts.bin`) | **Reject** | We want code, not baked data | [L4] 3.1 https://github.com/matthew-kissinger/threejs-field-grass |
| Work graphs for whole-scene generation | **Reject** | DirectX 12 only. The principle (kilobytes of code to scene) is already our rule | [L2] 2.10 |

### 2.3 Culling and draw path

| Technique | Decision | Why | Source |
| --- | --- | --- | --- |
| Tile-instanced, vertex-built geometry; tile-level (chunk) frustum and distance cull on the CPU | **Adopt as the first path** | Everything shipping in three.js does this; Acerola found per-blade culling did not scale and chunking fixed it | [L4] 3.1 https://github.com/AskAlice/threejs-worldgen/blob/main/packages/grass/README.md ; [L3] https://www.youtube.com/watch?v=PNvlqsXdQic |
| Prefix-ordered plant list per tile, so a LOD ring sets a smaller `instanceCount` | **Adopt (PROPOSED combination)** | "Prefix-safe tiers" (field-grass) and "lower LOD is a subset of higher" (Grassworks) mean a ring needs no per-instance discard, so no wasted vertex invocations. The ordering must make every prefix spatially uniform; how to build that ordering is not in the lanes (a low-discrepancy sequence is the obvious candidate, UNVERIFIED) | [L4] 3.1 https://github.com/matthew-kissinger/threejs-field-grass ; https://discourse.threejs.org/t/high-performance-grass-rendering-in-three-js-webgpu/94175 |
| Compute pass per tile: cull, append survivors, write indirect draw args | **Defer behind spike S2 and S6** | GoT, Jahrmann and Colin Leung prove it (10M instances at 50 to 60 fps on a weak phone). But no three.js project does it, indirect plus shadow pass is UNVERIFIED, and it cannot be consumed by Godot MultiMesh | [L1] 2.1; [L2] 2.1; [L4] sec. 2 row "Indirect draw interplay", 3.2 https://github.com/ColinLeung-NiloCat/UnityURP-MobileDrawMeshInstancedIndirectExample |
| Per-blade depth-buffer occlusion test | **Reject for now** | Awkward in three.js; on rolling terrain a terrain-horizon test from the heightfield is cheaper | [L2] open question 3 |
| Per-blade orientation cull | **Reject** | Pops with camera motion (authors' own caveat) | [L2] 2.1 |
| `requiredLimits` raised at device creation | **Adopt** | Default 128 MiB storage binding is a hard wall | [L4] finding 5 https://github.com/mrdoob/three.js/issues/34344 |
| WebGL2 fallback parity | **Reject (PROPOSED; owner to confirm, Q2)** | Fallback lacks indirect, atomics, workgroups, and has `instancedArray` bugs; a second path is a large cost. Keep a strict "fail if fallback chosen" check | [L4] findings 3, 10; 3.1 field-grass `test:webgpu` |

### 2.4 LOD and far field

| Technique | Decision | Why | Source |
| --- | --- | --- | --- |
| Rings around the camera: full plants, thinned and widened plants, clumps, then terrain shader | **Adopt** | touch-grass uses four rings with fade at a random distance per blade; GoT has two LODs | [L3] https://patch.gg/blendi/touch-grass ; [L1] 2.1 |
| Continuous density (hashed keep test, survivors widened) rather than GoT's fixed 4:1 tile steps | **Adopt** | GoT's author names the tile-size coupling as his regret | [L1] open question 10 |
| View-space thickening of edge-on blades, with ramp to zero at perpendicular | **Adopt for ditch grass; test for stalks** | Fills the field, avoids hairline triangles; without the ramp a crisscross appears | [L1] finding 7; [L3] SimonDev |
| Far field as a texture or terrain shading from the same fields | **Adopt in the form of the gold-coverage shader** | GoT could not solve far grass with geometry and shipped an authored terrain texture, which also keeps flower fields from fading to green | [L1] finding 10 |
| Clump-driven view-dependent terrain shading (GoT tried, found too expensive) | **Note as a risk to our far shader** | Our far shader is the same idea. It is cheap only if the coverage function is closed-form | [L1] 2.1 "Far LOD" |
| Boulanger volume slices and Habel ray-marched slices | **Defer; candidate mid tier** | Only published far tiers, neither handles sheen or wave brightness | [L2] 2.3, 2.4 https://www.cg.tuwien.ac.at/research/publications/2007/Habel_2007_IAG/Habel_2007_IAG-Preprint.pdf |
| Bruneton and Neyret "shade the ground as a statistical stand-in" | **Adopt as the idea behind the gold shader (details unread)** | Closest published idea. Only a snippet was read | [L2] 2.12 https://diglib.eg.org/handle/10.1111/v31i2pp373-382 |
| Fade grass out beyond a distance and hide with fog | **Adopt for ditch grass** | Took Acerola from 82 to about 100 fps on a GTX 1660 | [L3] https://www.youtube.com/watch?v=PNvlqsXdQic |

### 2.5 Clumping

| Technique | Decision | Why | Source |
| --- | --- | --- | --- |
| Jittered-grid Voronoi, nearest 9 points; clump id and distance drive height, facing, pull to center | **Adopt (ditch grass); adopt a canola analogue** | Per-blade randomness "just looked random"; correlated regions read as a field | [L1] finding 5 |
| Canola analogue: field-scale clump field (shade, nitrogen, soil) modulating plant height, bloom stage and tint | **Adopt (PROPOSED)** | Real crops vary because of soil and moisture; also gives the wind something to read against. Amplitude must be measured from photos | [L1] 2.1 (motivation) |
| Height driven by low-frequency noise so tall groups with tall | **Adopt** | Cheap and visible | [L3] Acerola https://www.youtube.com/watch?v=Y0Ko0kvwfgA |

### 2.6 Wind architecture

| Technique | Decision | Why | Source |
| --- | --- | --- | --- |
| Wind is a shared analytic field `wind(x, z, t)`; blades never talk to each other | **Adopt** | Same shape as GoT's wind, Jahrmann's force function, Habel's noise map | [L5] 2.1 https://blog.playstation.com/?p=345372 ; [L2] 1 finding 3 |
| Layered: mean vector, large noise gust layer scrolling with the wind, small detail layer, sparse vorticle events | **Adopt** | GoT structure | [L1] 2.2 https://gamedeveloper.com/design/using-vorticles-to-simulate-wind-in-i-ghost-of-tsushima-i- ; [L5] sec. 4 A |
| Scroll speed of the wave layer `c = 1.4 to 2.0 x Uh`; `lambda = c / f0`; frequency fixed near `f0`; patches 2 to 9 canopy heights | **Adopt** | Field data and LES agree. Replaces games' habit of tying scroll speed to strength | [L5] findings 1 to 4 https://yakari.polytechnique.fr/Django-pub/documents/py2006rp-1pp.pdf , https://yakari.polytechnique.fr/Django-pub/documents/duponts2010rp-1pp.pdf |
| Lateral decorrelation of wave crests (not a perfect plane wave) | **Adopt** | Real patterns are patchy and elongated | [L5] 2.3 Ghisalberti and Nepf; open question 4 |
| Stiffness threshold below which no wave shows | **Adopt as a per-species parameter** | Stiff vegetation shows no monami (aquatic result, qualitative) | [L5] 2.3 https://pangea.stanford.edu/research/Oceans/GES205/Ghisalberti_JPR_Mixing%20layers%20and%20coherent%20structures%20in%20vegetated%20aquatic%20flows.pdf |
| Curl-noise swirl layer | **Adopt (small amplitude, later milestone)** | Divergence-free turbulence on top of the mean wind at almost no cost | [L5] 2.2 https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph2007-curlnoise.pdf |
| Smoothed triangle-wave detail motion with incommensurate frequencies (1.975, 0.793, 0.375, 0.193) | **Adopt for detail layer** | Cheaper and sharper than sines; avoids repetition | [L5] 2.1 https://developer.nvidia.com/gpugems/GPUGems3/gpugems3_ch16.html |
| Wind speed units in m/s, with an `Uh` conversion from reference wind | **Adopt the units; conversion factor UNVERIFIED** | Needed for the wave-speed bar. No source for 10 m to canopy-top conversion | [L5] open question 3 |
| Full 2D fluid sim (Stam) or FFT wind map | **Reject for now** | More machinery than the cue needs; determinism risk across GPUs; FFT 128x128 earned little | [L5] 2.2, sec. 6 https://www.dgp.toronto.edu/public_user/stam/reality/Research/pdf/GDC03.pdf |
| Particle displacement of the main field (GoT's first attempt) | **Reject** | Too costly, wrong on trees | [L5] sec. 6 |
| Per-vertex sine waves | **Reject** | Distorts blades, looks homogeneous; sample at the plant root | [L5] sec. 6 |
| Large-scale gust cells (tens to hundreds of meters) | **Adopt the layer, but the spectrum is a research gap** | No lane found size, speed, or recurrence for the cells that make the visible rolling wave | [L5] open question 1 |

### 2.7 Plant response model

| Technique | Decision | Why | Source |
| --- | --- | --- | --- |
| Main bend (whole plant) plus detail bend (flutter), with stiffness weight by height | **Adopt** | Standard split. Bend profile `y^2` so it bends from the base; do not bend the base verts | [L5] 2.1 (Crysis; Ruby-Dragon); [L3] Ilett https://www.youtube.com/watch?v=MeyW_aYE82s |
| Damped second-order response at `f0` | **Adopt** | Gives spring-back and overshoot | [L5] sec. 4 "Blade response model" |
| Stateless closed-form response from delayed wind samples | **Adopt as the target; spike S10** | Keeps plants stateless and deterministic. Marked UNVERIFIED by lane 5 | [L5] sec. 4 |
| Persistent per-plant displacement state (Jahrmann) | **Reject for the field; allowed only inside the trample field** | Violates "fields, not agents" and costs memory | [L2] 2.1 |
| Alignment weighting: upright plants catch more wind than flattened ones | **Adopt (cheap, in the response)** | Jahrmann | [L5] 2.1 |
| Crop motion does not feed back on wind | **Adopt as justification for one-way coupling** | Dupont LES | [L5] finding 7 |
| Canola `f0` | **Provisional: use wheat 2.0 to 3.0 Hz as the proxy; measure** | Canola height (1.0 to 1.2 m) is above both measured crops; `f0` for canola is UNVERIFIED | [L5] 3, open question 2; [L6] 2.1 |

### 2.8 Trample

| Technique | Decision | Why | Source |
| --- | --- | --- | --- |
| Camera-following decaying displacement texture, plants sample it | **Adopt, built after the gold effect** | Same shape in Grassworks, DKNazar, Ark, Yotei's cut buffer | [L4] 3.1 Grassworks, 3.2 DKNazar; [L1] 2.3, 2.14 |
| Recovery time depends on displacement; damped-wave spring back | **Adopt** | Jahrmann recovery rule; GoT damped wave | [L2] 2.1; [L5] 2.1 |
| Idle, Bending, Recovering as states stored in the field | **Adopt** | | [L5] 2.1 https://www.gamedeveloper.com/design/creating-a-vegetation-system-that-reacts-to-the-environment-2 |
| Sphere-collider lists on plants | **Reject** | Field replaces them | [L2] 2.1 |
| Interface | Reserve a zero-filled `disturbance` texture from the wind milestone so plants already read it; the writer lands in polish | | |

### 2.9 Lighting tricks

Layer key: **shared** = lives in the style layer (`palette`, `light`, `grade`, `variation`, see 3.1a); **plant** = per-plant or per-field shader, reads the shared layer.

| Technique | Decision | Why | Source |
| --- | --- | --- | --- |
| Base-to-tip color gradient, base AO as a constant ramp along the plant | **Adopt. Layer: plant** (ramp shape); end colors come from shared `palette` | GoT writes no velocity so no temporal SSAO; the ramp is free | [L1] finding 9 |
| Normals tilted outward for a round look | **Adopt (grass); test on stalk. Layer: plant** | | [L1] finding 7 |
| Distance fade: lerp normal toward clump or up normal, reduce gloss | **Adopt. Layer: plant** (needs per-plant clump normal), distances from shared `light` | Fixes mid-to-far specular aliasing, the "hard shading problem" for gold under low sun | [L1] finding 8 |
| Pre-filtered normal variance (Toksvig-like) | **Defer; spike S12** | Only if fade is not enough | [L1] open question 7 |
| Translucency as closed form (back-side wrapped diffuse plus view-dependent `(E dot L)^4`) | **Adopt. Layer: plant** (thickness, color), sun vector from shared `light` | Habel shows Lambertian transmission alone loses the effect; per-leaf baked textures conflict with seed + code | [L2] 2.7, 2.8 |
| Terrain normal leaks into plant normals (about 2:1 mix) and rim light | **Adopt. Layer: plant** | Keeps the hills readable under the canopy | [L3] Quilez https://www.youtube.com/watch?v=BFld4EBO2RE |
| Sun-to-sky ratio about 10:1, warm bounce, per-channel exponential fog, global channel-power grade | **Adopt. Layer: shared** (`light` for ratio, bounce, fog; `grade` for the channel-power curve) | Atmosphere and color carry "organic" more than geometry | [L3] Quilez, https://iquilezles.org/articles/fog/ |
| Cloud-shadow field sweeping the prairie | **Adopt. Layer: shared** (`light`) | Likely worth more than blade shadows; touch-grass has a drifting cloud shadow | [L2] open question 4; [L3] touch-grass |
| Full sky and atmosphere LUT model (Hillaire) | **Defer. Layer: shared** (`light`) | Out of grass-wind scope; fits TSL compute later | [L6] sec. 3 |
| Painted or stylized grade to hide shading problems | **Defer, not reject: Layer: shared** (`grade`). Undecided look per STYLE.md; the grade layer keeps it reversible | See rejected dabs | [L3] |

### 2.10 Shadows

| Technique | Decision | Why | Source |
| --- | --- | --- | --- |
| Terrain-proxy shadow (terrain verts raised to canopy height, dithered depth) plus screen-space detail | **Adopt as the first shadow plan** | GoT; full grass shadows are "very expensive" | [L1] finding 9 |
| Blade or plant shadow casting via `castShadowPositionNode` | **Defer; spike S2** | Possible in r187 with a short `shadowDistance` (20 m default in threejs-grass). Must repeat the blade logic in the shadow node. Interplay with indirect draw is UNVERIFIED | [L4] 2 table, 4 item 5 |
| Cascaded shadows for terrain, trees | **Use `SunLight` or `CSMShadowNode`** | | [L4] 2 table |

### 2.11 The gold-coverage far-field shader

| Technique | Decision | Why | Source |
| --- | --- | --- | --- |
| Terrain-attached shader outputting color from view elevation, sun, and local canopy tilt (from `canopyTilt`) | **Adopt (our own design; no prior art)** | Literature has no far tier for shimmer or wave brightness | [L2] open question 1; [L5] 2.4 |
| Calibrate against a full-geometry render of the same field and against the photo numbers | **Adopt** | Lane 2's explicit recommendation | [L2] open question 1; [REF] |
| Wind-lines brightness mask panning over the field | **Adopt as a candidate ingredient** | Woodbound: the billowy sheen is a world-aligned noise texture panning and lerping two colors; visible even when plants are tiny. Probably the cheapest high-return trick | [L3] finding 3 https://80.lv/articles/woodbound-making-a-living-world-with-wind-in-ue4/ |
| Gold coverage as a function of (elevation angle, tilt toward or away from viewer) | **Adopt in two forms: analytic fit and a 2D validation lookup built from the near-field render (PROPOSED)** | The analytic fit is code; the lookup is test evidence, not shipped data | none (design) |
| Sign of the effect (does wind away from the viewer increase or decrease gold?) | **Unknown; test render S8 decides.** Make it a signed parameter | The lead's hypothesis states one sign; geometry arguments can be made both ways and no lane has evidence | [L5] 2.4 (explicitly UNVERIFIED) |

### 2.12 Color variation

| Technique | Decision | Why | Source |
| --- | --- | --- | --- |
| Per-clump color (not per blade), authored small | **Adopt. Layer: `variation` hash feeding plant shader** | GoT | [L1] finding 5 |
| Three layers: per-instance tint, low-octave noise driving an ochre or green mix, a near-binary second-species layer | **Adopt** | Quilez | [L3] Quilez 28:19 to 29:44 |
| Taller means older means yellower | **Adopt for ditch grass tips** | Acerola | [L3] Acerola |
| Bloom-stage field per parcel (fraction open, bud, pod), drifting with season day | **Adopt (PROPOSED)** | Canola's color is a function of bloom stage; lane 6 gives the bloom window | [L6] 2.3 |
| Color targets sampled from the photos, in ratios and hue, not absolute brightness | **Adopt. Layer: shared `palette`** | "Too gray" is the recurring failure of AI-built scenes; camera exposure in the photos was set by the sky | [L3] sec. 3 item 7; [REF] |

---

## 3. Architecture sketch

Engine-light: everything is expressed as fields, pure functions and tile units, so the Godot port reimplements shaders, not design.

### 3.1 Fields

| Field | Form | Resolution (starting point) | Writer | Readers | Notes |
| --- | --- | --- | --- | --- | --- |
| `height`, `normal` | texture per terrain tile, baked from a terrain function | about 0.5 m per texel near (Horizon 0.5 m, GoT about 0.39 m) [L1] | terrain bake compute on tile load | plant root height, shadows, far shader, road | Heightfield behind an interface (README decision 3). Prairie relief 2 to 10 m, slopes 4 to 70% in hummocky terrain [L6] sec. 4; hill wavelength must be measured [L6] |
| `landcover` | 8-bit index texture | 1 to 2 m [L1] (Horizon placement maps) | parcel generator (survey grid + hash) | plant kind and density; ditch vs crop vs pasture | Index with 4-texel gather for soft edges [L1] |
| `moisture` | scalar texture | 2 m (Horizon ecotope) [L1] | terrain function (low ground wetter) | ditch-grass height and color | |
| `clump` | analytic | none | n/a | height, facing, tint, bloom stage | Jittered Voronoi, 9 nearest [L1] |
| `bloom` | analytic per parcel plus clump | none | n/a | flower color, raceme open fraction | Parcel hash + season day |
| `wind(x, z, t)` | analytic function, no texture | none | none (a function) | all plants, far shader, trees, clouds later | Sec. 3.3 |
| `canopyTilt(x, z, t)` | function of wind and stiffness; optionally cached in a camera-following texture for the far shader | 2 to 4 m cache texel (PROPOSED; spike S3 decides) | compute only if cached | near plants (call function), far shader (read cache or call function) | Single definition keeps seam-free (PROPOSED) |
| `disturbance` (trample, events) | camera-following texture, RG, toroidal | 64 to 128 squared at 0.25 to 0.5 m [L5] sec. 4 C | event writers + decay/advect compute | plants | Zero-filled until polish |
| `cloudShadow` | analytic scrolling noise | none | none | far shader, plants, terrain | |
| `sunSky` | uniform set | none | harness | lighting | Sun:sky 10:1 [L3] |

Same-frame ordering of compute-written textures and material reads is an open three.js issue (#33795, [L4]); spike S3 gates any cached field. Storage-buffer-per-stage limit (default 8, [L4] open question 4) pushes small fields into textures or one packed buffer.

### 3.1a Shared style layer (from `docs/STYLE.md`)

Four style sources are fields every system reads; no plant, terrain or road shader owns a color, a light or a random constant. The look (photographic, painterly, stylized) is deliberately undecided ([STYLE] "Leanings"), so the design keeps the decision in the grade.

| Style source | Form | Contents | Writers | Readers |
| --- | --- | --- | --- | --- |
| `palette` | one module of named colors (uniform block / constants) | canola gold, stalk green, pod green, ditch green, pasture, asphalt, gravel, sky, cloud base; first values from [REF] measured colors, stored as hue and channel ratios plus a reference exposure | harness panel, M0 pixel tool | plant shaders, far shader, terrain, road |
| `light` | one function set: `sun`, `sky`, `bounce`, `fog`, `cloudShadow` | sun:sky about 10:1, warm bounce, per-channel exponential fog, cloud-shadow field ([L3] Quilez) | harness presets (G7, G8) | every material; nothing brings its own lights |
| `grade` | one full-frame pass after the scene | channel-power curve, contrast, saturation, optional painterly or stylizing filters (kept out of materials) | harness panel | final image only |
| `variation` | one hash and noise convention (integer hash family, decorrelated streams per use, frozen constants) | per-plant tint, per-clump color, height jitter, bloom-stage jitter | none (code constants, versioned) | `plantParams`, clump, color layers ([L3] Quilez Pixar seed story) |

Rules that keep the grade reversible (PROPOSED): materials output linear scene-referred color from `palette` and `light` only; no per-material contrast, saturation or tone curves; the golden shots and the pixel metric (section 4) are taken both pre-grade (to test geometry and gold-coverage logic) and post-grade (to test the look); B1 to B3 gold-share bars are defined pre-grade so changing the grade does not break the geometry bars. Painterly options in [L3] (Kuwahara pass in Blendi's Painted Valley, https://patch.gg/blendi/painted-valley) live in `grade`, not in plant shaders. Non-shared bits that stay per-plant: bend, thickening, translucency geometry terms.

### 3.2 Plant function

Pseudo-signature (language-neutral; TSL and Godot shader both implement it):

```
// Pure. Integer hashes only. No per-plant stored state.
plantParams(seed, kind, cell: int2, idx: int, fields) -> {
    root: vec3,          // xz from jittered grid, y from fields.height
    height, facing, lean0,
    stiffness, f0, phase,    // response parameters
    branches,                // racemes (canola) or 0 (grass)
    bloom: {bud, open, pod}, // fractions along raceme
    tint, clumpId
}

plantVertex(p, vertexId, lodWidthScale, wind: vec2, tilt: vec2,
            disturbance: vec2, time) -> { position, normal, color, ao, translucency, gloss }

shade(...)  // per fragment: sun, sky, bounce, fog, cloud shadow
```

Canola `plantVertex` builds: (1) stalk as a strip along a quadratic Bezier with a length-preserving fix; (2) leaves low on the stalk (shape UNVERIFIED, spike S13 decides); (3) racemes whose flowers are clusters, not individual flowers; (4) a stage gradient from bud (top, green-yellow) to open (yellow) to pod (bottom, green). Ditch grass `plantVertex` is the Tsushima blade: Bezier, width taper, clump bend, base-to-tip gradient, thickening, tilted normals.

### 3.3 Wind layers

`wind(x, z, t)` returns a 2D vector in m/s at canopy top (`Uh`), plus a turbulence scalar. Layers, each a pure function:

| Layer | Content | Scale | Source |
| --- | --- | --- | --- |
| L0 mean | direction with slow wander, magnitude from the harness; `Uh = k_h x U_ref`, `k_h` UNVERIFIED | domain wide | [L5] open question 3 |
| L1 gust cells | time-varying noise advected along the wind at `c`, scale to be chosen (no source) | tens to hundreds of meters | [L1] 2.2; [L5] open question 1 |
| L2 canopy wave | plane-wave-like term, frequency `f0`, wavenumber `k = 2 pi / lambda` along the wind, `lambda = c / f0`, `c = 1.4 to 2.0 x Uh`; amplitude gated by L1 and by a stiffness threshold; lateral phase decorrelation | `lambda` about 2 to 9 canopy heights | [L5] findings 1 to 4, sec. 4 A |
| L3 detail | smoothed triangle waves, incommensurate frequencies | plant scale | [L5] 2.1 Crysis |
| L4 swirl | curl of a noise potential | meters to tens of meters | [L5] 2.2 |
| L5 events | vorticle-like sources, hundreds in a global array, opt-in | local | [L1] 2.2 |

Plant response: displacement `theta` along the wind from a damped oscillator at `f0`, damping ratio 0.1 to 0.3 (UNVERIFIED, [L5]), driven by drag `~ wind^2`, bend profile `y^2`, evaluated statelessly from delayed samples of `wind` (spike S10). `canopyTilt` is the plant-independent version: the mean tilt vector of a stiffness-weighted stand under the same wind, used by the far shader. This is the only place near and far share logic.

### 3.4 Render paths

| Path | Range (provisional, spike S6 sets it) | Content | Representation |
| --- | --- | --- | --- |
| R0 near | 0 to about 30 or 40 m | **COMPUTED:** at 54 to 86 plants/m2 [L6], a 40 m radius is about 270,000 to 430,000 plants; 20 m is about 68,000 to 108,000 | full canola plants (stalk, leaves, racemes) from the plant function, instanced per tile |
| R1 mid | to about 150 m (PROPOSED) | thinned plants, survivors widened, then clumps | same function, smaller `instanceCount`, wider geometry; dithered fade by per-plant random distance |
| R2 far | beyond R1 | no geometry; terrain-attached shader | gold coverage from view angle and `canopyTilt`, color from `bloom` and `clump`, fog |
| R3 verge | road ditch to the crop edge | grass blades | Tsushima recipe, own rings, short fade distance |
| Road | n/a | asphalt, gravel shoulder, white edge line; lane 3.7 m, outer shoulder 3.0 m | simple ribbon mesh and shader [L6] sec. 5.2, 7 |

R0/R1/R2 are never drawn from separate wind models. The sort order and LOD never depend on camera position beyond ring membership (Blendi's crawl rule, [L3]).

---

## 4. The bar for grass and wind

Each line is a measurable acceptance target. **PROPOSED** values are this synthesis's starting figures; they are to be confirmed or revised once the harness (M0) exists and the owner has looked at a render.

### 4.1 Pixel metric definition (must exist before any gold bar means anything)

The photos' "bright-yellow pixel" share [REF] is the metric, but the lanes do not record the classifier threshold. Milestone M0 must reconstruct it: pick thresholds in hue, saturation and value so that the photo bands read about 97 to 98% (distant) and the near crops read 0 to 45%, then freeze them. Camera exposure was set by the sky, so use hue, saturation and channel ratios, not absolute brightness [REF].

### 4.2 Targets

| ID | Target | Value | Source |
| --- | --- | --- | --- |
| B1 | Gold share, grazing view of a distant canola band | at least 95% (photos 97 to 98%) | [REF] "Canola, distant band" |
| B2 | Gold share, looking down into the field near | within 0 to 45% across the near golden views (photos) | [REF] "Canola, near" |
| B3 | Gold share vs elevation angle | monotonic: share falls as the camera looks steeper. Measured at a sweep of elevation angles (PROPOSED: 0 to 60 degrees) with calm wind | [REF] rendering lesson; the angles are PROPOSED because the photos carry no viewpoint data |
| B4 | Gust visibility | at a fixed grazing camera, gold share over time shows a traveling band of the wave's wavelength with a swing the owner accepts (PROPOSED starting swing: at least 10 percentage points between calm and gust front at the mid-distance golden view) | [REF] owner confirmation; swing value PROPOSED |
| B5 | Wave speed vs wind | `c = 1.4 to 2.0 x Uh` measured by cross-correlating brightness along the wind axis between frames | [L5] findings 2, 3 (Dupont, Py, Finnigan 1979 secondhand) |
| B6 | Wave frequency | stays within about 10% of `f0` (PROPOSED tolerance) when `Uh` changes; wavelength scales with `Uh` | [L5] finding 3 |
| B7 | Wavelength | `lambda = c / f0`. Worked check: with `h = 0.7 m`, `f0 = 1.5 Hz`, `Uh = 3 m/s`, `lambda` is 3.0 m (4.3 h); doubling `Uh` doubles `lambda` ([L5] worked example). For canola re-derive with `h = 1.0 to 1.2 m` and the chosen `f0` | [L5] sec. 3 |
| B8 | Gust spacing at canopy scale | about 3.5 to 4 canopy heights; patches 2 to 9 heights | [L5] finding 5, sec. 3 |
| B9 | Canola color | flowers hue about 52 degrees, saturation about 0.9 (`#b7a014`); stalk and gap `#2e2d04` to `#4c4701`; ditch grass `#454c0f`; pasture `#858844`; compare as hue and channel ratios | [REF] measured colors table |
| B10 | Plant dimensions | canola height 100 to 120 cm; flower about 17 mm; density 54 to 86 plants/m2; row spacing 20 to 30 cm (hidden at bloom) | [L6] 2.1 |
| B11 | Seam test | gold share along a ray from near to far has no step larger than 5 percentage points at ring boundaries (PROPOSED) with wind on and off | design |
| B12 | Popping test | per-pixel difference between consecutive frames during a slow dolly across LOD rings stays below a baseline measured from the same dolly with LOD fixed (PROPOSED) | [L1] open question 10 |
| B13 | Aliasing | static camera, frozen wind: consecutive frames identical. Wind on: far ground luminance flicker below a threshold measured on the owner-approved render (PROPOSED) | [L1] finding 8 |
| B14 | Determinism | same seed, camera, time, and parameters produce a byte-identical PNG on the owner's machine across two runs and after a reload (PROPOSED; cross-GPU identity is not required, see Q8) | [L3] sec. 3 item 5; [L2] open question 10 |
| B15 | Frame time, owner's RTX 5070 Ti | PROPOSED: grass, plants, wind compute and far shader together at most 6 ms of a 16.6 ms frame at the owner's target resolution. For scale: GoT's whole grass pass is about 2.5 ms for about 83,000 rendered blades [L1] finding 1; SimonDev reached "millions" of blades at about 1.5 ms [L3]. The 6 ms figure is not sourced; spike S6 replaces it with measured values | PROPOSED; refs [L1], [L3] |
| B16 | Counts | R0 at most about 400,000 plants (PROPOSED; scales with the radius chosen in S6). Compare: touch-grass about 230,000 near blades [L3]; the lane 2 forum advice of about 3M triangles total [L2] finding 10 | PROPOSED |

### 4.3 Golden camera views to define in M0

All with fixed seed, time, wind phase, sun and sky preset. Camera heights and distances are PROPOSED because the photos carry no viewpoint data; Q4 asks the owner.

| ID | View | Used for |
| --- | --- | --- |
| G1 | Road shoulder looking along the ditch at a canola band 50 to 300 m away, low grazing angle | B1, B9 |
| G2 | Far band, 500 m to 2 km, near-horizontal | B1, B4, B5 |
| G3 | Ditch edge, 2 m from the canola, looking down about 30 to 45 degrees | B2 |
| G4 | Inside the edge of the field, eye height about 1.7 m | B2, near plant quality |
| G5 | G2 at three wind times: calm, gust front arriving, front past | B4 |
| G6 | Ditch grass with the road, gravel shoulder and white edge line | ditch bar, B9 |
| G7 | Low sun, backlit flowers | translucency, glint |
| G8 | Overcast with blue gaps (the photos' sky) | color bar under the reference light |
| G9 | Slow dolly from G3 to G2 | B11, B12 |
| G10 | Wind-frozen, still camera | B13 |

---

## 5. Build sequence

Each milestone says what it proves and its exit check. No durations. A milestone is done when its exit check passes against the numbers in section 4, not when work stops.

**M0. Iteration harness.** Seeded scene in a Vite app (seed in the URL), a live parameter panel, fixed golden cameras (section 4.3) as named presets, an automated screenshot command (`shot <golden id> [overrides]` writing a PNG plus a JSON of metrics), an on-screen and logged frame-time readout (timestamp queries via the three.js inspector, [L4]), a pixel-metric tool, a bridge object the agent can call from browser JavaScript, a deterministic clock (time is an input, never `Date.now`), a console channel the agent can read, and a "fail loudly if WebGPU is not the backend" check ([L4] field-grass `test:webgpu`).
*Proves:* the agent can change a parameter, look, measure and compare without a human.
*Exit check:* two runs of the same shot are byte-identical (B14); the pixel metric run on the owner's photos reproduces 97 to 98% (distant) and 0 to 45% (near); a frame-time number prints for a trivial scene; a diff tool reports changed pixels between two shots.

**M1. One canola plant.** Pure `plantParams` and `plantVertex` for a single plant on a turntable, with a stage gradient from bud to open to pod and clustered flowers. A 10-seed contact sheet shows variation.
*Proves:* the plant function interface, the flower-cluster representation (spike S13), the vertex budget per plant.
*Exit check:* height 100 to 120 cm and flower size within B10; flower color in the B9 hue and saturation band at the photo exposure ratios; vertex and triangle counts recorded; no per-plant stored state.

**M2. A field.** Terrain heightfield with rolling relief, derived-from-cell placement at 54 to 86 plants/m2, prefix-ordered lists, rings R0/R1 with dithered fade, parcel boundaries from the survey grid, clump field.
*Proves:* derived placement is stable, the prefix LOD works, counts and frame time at the chosen radii (feeds B15, B16).
*Exit check:* G1, G3, G4 render; B10 holds at field scale; B12 popping test passes; B14 holds; the counts and frame time are written to the log; ring radii are set from measurement (S6).

**M3. Wind.** `wind(x, z, t)` layers L0 to L3, plant response, `canopyTilt`, the zero-filled `disturbance` texture, and a wave-measurement tool (brightness strip cross-correlation).
*Proves:* the wave obeys the physics rules and plants respond without per-plant state (S10).
*Exit check:* B5, B6, B7, B8 pass at two wind speeds; frame time still inside B15; the stateless response shows spring-back after a gust ends.

**M4. The gold effect.** R2 far shader reading `canopyTilt`; near geometry reading the same tilt; calibration against a full-geometry render and the photo bands; the sign test (S8).
*Proves:* the north-star effect: solid gold at grazing angles, green stalk showing when the canopy bends, a gust reading as moving gold.
*Exit check:* B1, B2, B3, B4, B11 pass; the owner accepts G5 as a convincing gust front (an owner judgment, recorded with the screenshots).

**M5. Ditch grass and road.** Ditch blade function (Tsushima recipe, verge rings), moisture-driven height and color, the road ribbon with gravel shoulder and edge line, flowers in the verge.
*Proves:* the plant function carries a second plant kind unchanged; the blade recipe works at our density.
*Exit check:* G6 matches the ditch and pasture colors in B9; the verge reads as grass from the road at G1 with no seam to the canola edge.

**M6. Polish.** Lighting (sun, sky, bounce, per-channel fog, cloud-shadow field), translucency, distance specular fade, terrain-proxy shadow, color variation layers, overcast preset, curl and event wind layers, trample writer, the optional flax field (if Q7 says yes), pixel-metric re-run on every golden.
*Proves:* the full golden set meets every bar together.
*Exit check:* the whole of section 4.2 passes in one run of the golden set; side-by-side contact sheet of golden shots against the photos is reviewed by the owner; frame time within B15 with all effects on.

Spikes (section 6) slot in as follows: S1, S14 before M0 closes; S2 to S7 before M2; S8, S10, S13 before or in M1 and M3; S9 before M4.

---

## 6. Spikes

Small experiments that must run before the build commits to the related choice.

| ID | Question | What to run | Decides | Source of the doubt |
| --- | --- | --- | --- | --- |
| S1 | Is a WebGPU frame deterministic on the owner's GPU? | Render the same scene twice and after a reload, hash the PNGs | B14, the golden-diff method | [L2] open question 10; [L3] sec. 3 |
| S2 | Does `setIndirect` work with a vertex-built plant reading a compute-written buffer, including in the shadow pass (`castShadowPositionNode`)? | Adapt `webgpu_struct_drawindirect` to read a compacted `instancedArray`; add a shadow caster | whether Path B is possible; whether near plants can cast shadows | [L4] sec. 5 question 1, sec. 2 row "Indirect draw interplay" |
| S3 | Does a compute-written texture read by a material in the same frame arrive current? | Write `disturbance` or a cached `canopyTilt`, read it in a material, compare frame N and N+1 | whether cached fields are allowed (three.js #33795) | [L4] 2, sec. 5 question 2 |
| S4 | Storage-buffer limits | Request `requiredLimits` for `maxStorageBufferBindingSize` and `maxBufferSize`; check `maxStorageBuffersPerShaderStage` (default 8) against a material reading height, wind, landcover, clump, disturbance | how many fields can be buffers vs textures | [L4] finding 5, sec. 5 question 4 |
| S5 | WebGL2 fallback behavior | Force the fallback and record what breaks (indirect, atomics, `instancedArray` reads) | whether the fail-loud check is enough (supports decision to drop parity) | [L4] findings 3, 10; issues #31221, #31250 |
| S6 | Throughput on the RTX 5070 Ti | Plant strips of 7, 11, 15 vertices; instances at 0.5, 1, 2 and 4 million; also overdraw and fragments per pixel; timestamp queries per pass | R0/R1 radii, B15, B16, and whether Path B is needed | [L2] open question 2; [L1] open question 8 |
| S7 | Prefix-subset LOD with dithered fade | Dolly through a ring boundary, count popping (B12) with and without per-plant random fade distance | the ordering of the plant list | [L4] 3.1 field-grass, Grassworks; [L1] open question 10 |
| S8 | **Honami light and dark band test render, and the canola tilt sign** | Bent-stalk canola under a low sun at several view angles: with and without a sheen lobe, with tilt toward vs away from the viewer; measure gold share per case | the sign and size of the gold effect; the lighting model for bent plants | [L5] 2.4, open question 5 (explicitly UNVERIFIED); [REF] hypothesis |
| S9 | Far-shader calibration | Render the same field in full geometry at a sweep of elevation angles and tilts; fit the analytic coverage function; compare with the photo bands | R2 shader form (analytic vs 2D lookup) | [L2] open question 1 |
| S10 | Stateless plant response vs persistent state | Closed-form filter on delayed wind samples vs a per-plant stored oscillator, compared on gust spring-back | whether plants can stay stateless | [L5] open question 7 |
| S11 | Wind-wave visibility at distance | With the L2 wavelength, check at what distance the wave is sub-pixel and how much of the visible wave must come from the large-scale gust layer | whether the large-scale gust spectrum is the real driver | derived from [L5] finding 5 and open question 1 |
| S12 | Specular glint and aliasing at mid and far range | Gold canopy under a low sun; compare distance fade only vs normal-variance prefilter | whether Toksvig-like prefiltering is needed | [L1] open question 7 |
| S13 | Flower representation | Raceme as 3, 6 and 12 quads, and as one procedural pattern; compare to a photo crop at several distances and measure vertex cost | flower cluster design, M1 | [L6] 2.1 (flower density unsourced) |
| S14 | Agent capture path | Does the owner's agent browser run WebGPU headless or windowed with the RTX card, and which capture method (canvas readback vs page screenshot) is deterministic and color-accurate? | the whole harness | [L3] sec. 3 item 1 (Athenaion capture tools; field-grass `test:webgpu`) |

**S8 result (2026-12-02, AUTO; the slider stays Matt's).**
- **Setup:** canola at G4, eye 1.7 m and 6 m up. A steady wind (gusts and wave off) blows toward (windDir 290) or away
  from (110) the camera. The far canopy's lean is zeroed (`tiltEffect` 0, `tiltSheen` 0), so only plant geometry
  changes. Sun at 12 and 35 deg, front- and back-lit.
- **Sign at grazing views (what the far canopy draws): + (lean toward the viewer shows more flower).**
  - Mid-range geometry (13-90 m, eye height), 8 m/s: gold share 0.220 toward vs 0.177 away at 12 deg sun; +3% at 35 deg.
  - Geometry extended to 250 m (`lodR2` 250), band 90-250 m seen from 6 m:
    - 8 m/s: 0.558 vs 0.345.
    - 3 and 5 m/s: +0.002 to +0.004.
  - So the sign is the same at every wind and sun tested, and matches the default `tiltEffect` +0.8. The live -0.81
    is the opposite sign.
- **Looking down at near plants (lower half at G4, pitch -15):** the sign reverses, with lean away showing 5-6% more
  (0.192 vs 0.183 and 0.217 vs 0.205). The far canopy never draws this view.
- **Size: not fit.**
  - At 3-5 m/s, the canopy's swing at +0.8 is 19-45 points of gold share, against under 1 point in the geometry.
  - That geometry is 1/16 density, though, and reads 0.46-0.55 gold where the canopy reads 0.93-0.99, so it is not
    the full-density truth the canopy stands for.
  - Our plants also have no petal sheen.
  - The strength stays a look decision, against the photo bands (B1-B4) and the Kentucky film's moving bands.

---

## 7. Conflicts and weak evidence

**1. Ghost of Tsushima numbers: lane 1 wins.** Lane 1 pulled the full GDC talk from the official upload and read the auto-caption transcript end to end ([L1] method note; https://www.youtube.com/watch?v=Ibe1JBF5i5Y). Lanes 2 and 3 could not get the talk and marked its numbers UNVERIFIED because they only saw secondary sources (GodotGrass README, SimonDev's retelling, a Hashnode excerpt). These are not contradictions; they reflect access. Lane 1's structural claims (Bezier blade, 15 and 7 verts, tile LOD with 3 of 4 blades dropped, Voronoi clumps, 16-float record, about 83,000 rendered of just over 1,000,000 considered, about 2.5 ms) match what lanes 2 and 3 report secondhand, so structure is high confidence. Remaining caveats: the transcript is machine-captioned (lane 1 itself notes garbled words), slides were not seen (no tile edge length in meters, no blade width values), and the 83,000 and 2.5 ms numbers rest on one speaker's spoken statement plus a matching blog excerpt. Treat as medium-high. Re-check against the video if those numbers become load-bearing.

**2. Forum paraphrase error.** Lane 1 flags a claim seen in search results that GoT makes blades "twice as wide for half as many" at distance; the transcript says the tile doubles at constant blade count, so three of four blades are dropped ([L1] 2.15). The AMD article does use widen-to-compensate. Our widen-survivors rule is therefore our choice (borrowed from AMD and GoT's edge-on thickening), not GoT's LOD rule.

**3. Draw path: lanes 1 and 2 lean compute plus indirect; lane 4 recommends vertex-built tiles first.** Lane 4's reasoning (nothing in three.js does indirect grass; indirect plus shadow is untested; no fallback; Godot cannot consume GPU-written buffers; [L4] sec. 4) plus lane 3's finding that chunking fixed Acerola's culling scaling decide it for the first path. Lane 4 also recommends a WebGL2 fallback path; this draft drops that part (decision 2.3) because the README commits to WebGPU first and the fallback is a large cost. The lead should confirm (Q2).

**4. Canola wind amplitude: lane 6 vs the owner.** Lane 6 guesses canola is stiff and moves as a low-amplitude shimmer, not the long traveling waves of cereals, but marks it UNVERIFIED ([L6] 2.1 "Wind"). The owner remembers a rolling gold wave ([REF]). The owner's memory wins as a goal, but the amplitude is unknown. The wave physics numbers (lane 5) are for wheat and alfalfa. Treat `f0`, stiffness and the wave amplitude as free parameters to fit against what the owner accepts, not as facts about canola.

**5. Far gold share: photos vs "gold appears and ripples".** The photos give about 98% bright-yellow in distant bands at one instant and angle, while the owner says the field looked perfectly yellow only from certain angles and rippled with wind ([REF]). If distant fields sit at 98% all the time, no gust would show. The effect needs the far field to leave saturation somewhere (for example at mid-distance, or at steeper local tilts). The swing range in B4 is the key tunable and the largest uncertainty in the whole plan. It is also why S11 exists.

**6. The visible wave scale.** Lane 5's physics gives canopy-scale structure only (gust cores about 4 canopy heights apart, honami patches 2 to 9 heights, which for canola at 1.0 to 1.2 m is meters to about 10 m). The rolling gust cells seen from the road are an order of magnitude larger and no lane found their spectrum ([L5] open question 1, "UNVERIFIED"). The large-scale layer is therefore invented until sourced. A follow-up research pass on boundary-layer turbulence over crops (Kaimal and Finnigan, von Karman spectra) is needed; this is research, not a spike.

**7. Visual cue for banding: no source.** Lane 5 found nothing explaining why honami reads as light and dark bands and says its reasoning is UNVERIFIED ([L5] 2.4). The lead's hypothesis (wind away from the viewer tips flower tops toward the viewer) is one possible sign; the geometry can be argued both ways, since plants bend downwind. S8 decides it by rendering, and the gold shader keeps the sign as a parameter.

**8. Budgets disagree.** GoT renders about 83,000 blades [L1]; touch-grass about 230,000 near blades with 8 rows each [L3]; the forum advice is about 3M triangles total and 0.3 to 1M near blades is lane 2's reading of it [L2] finding 10; Acerola ran 1.2M three-quad objects at 500 fps in Unity [L3]. All are self-reported, on different hardware and engines. No lane measured WebGPU grass on the 5070 Ti. Do not carry any of these as the budget; S6 produces ours.

**9. Weak or unread sources:** Fan 2015 and Boulanger 2009 not read ([L2]); Raupach 1996, Finnigan 1979 and 2000 not opened, quoted secondhand ([L5]); the Tsushima slides ([L1]); God of War, Far Cry 5, Ark and Flower talks are listings only ([L1]); Bruneton and Neyret is a snippet only ([L2]); Breath of the Wild has no technical source and no claim is made ([L1], [L5]). Open flower count per m2 is an unsourced derivation ([L6] 2.1). Canola branching, leaf shape, `f0`, and stiffness are UNVERIFIED. Bloom dates, drive year (about 2003 from the sign) and the 10 m to canopy-top wind conversion are UNVERIFIED ([L6], [L5]).

**10. Naming.** The GPU Gems chapter 7 author appears as "Pelzer" in lane 2 (checked against a Habel citation) and "Pelzner" in lane 5, and "believed Kurt Pelzer, UNVERIFIED" in lane 1. Use "Pelzer" until confirmed.

**11. AI-world claims.** The "under an hour" and "12 hours" figures in lane 3 are final-run durations on top of an author's accumulated library and taste ([L3] sec. 3 item 11). They do not inform this plan's sequence, which is bar-driven, not clock-driven.

---

## 8. Licenses

For anything we might port or read closely. "Allowed" means the lane-recorded license permits porting. Apache 2.0 and MIT terms below are standard general knowledge, not from a lane (UNVERIFIED in the lanes); the lead should confirm attributions before any port.

| Code | License (per lane) | Port or close reading? | Notes |
| --- | --- | --- | --- |
| `touch-grass` (Blendi), https://patch.gg/blendi/touch-grass | **UNKNOWN.** Not checked in [L3]; the author's other pages list MIT, "verify before reuse" | Read the page for ideas; do not port until verified | WebGL2 GLSL; the page is a description, source not read |
| `threejs-worldgen` `packages/grass`, https://github.com/AskAlice/threejs-worldgen | Apache-2.0 [L4] | Allowed with attribution and a notice of changes; we are unlikely to port (CPU tile builder) | Tested with three r186; deterministic seeded cells |
| `Quick_Grass` (SimonDev), https://github.com/simondevyoutube/Quick_Grass | MIT [L4] | Allowed with copyright notice | WebGL GLSL; useful as the reference look; needs a TSL rewrite |
| Colin Leung's `UnityURP-MobileDrawMeshInstancedIndirectExample` | MIT [L4] | Allowed; it is Unity C# and HLSL, so we port the pattern, not code | Last push 2020 |
| Grassworks (techredux), https://grassworks.techredux.co | Commercial, $100, Grassworks Commercial Software License Agreement [L4] | **Do not port or copy.** Read the public devlog for ideas only. Buying it would not change the license terms (UNVERIFIED) | Concepts (subset LOD, influence map) are described publicly |
| `threejs-field-grass` (Kissinger), https://github.com/matthew-kissinger/threejs-field-grass | MIT [L4] | Allowed with notice | Needs three 0.185.x; prefix-tier idea and `test:webgpu` pattern |
| `GodotGrass` (2Retr0), https://github.com/2Retr0/GodotGrass | MIT [L4] | Allowed; relevant for the Godot port | |
| `Vulkan-Grass-Rendering` (JChunX) and `Real-Time-Grass-Rendering` (LanLou123) | JChunX: not stated; LanLou123: not recorded. **UNKNOWN** [L4] | Do not copy; implement from the Jahrmann paper | The paper itself has no official code in the lane |
| DKNazar grass renderer | Not stated, **UNKNOWN** [L4] | Read the write-up only | |
| Castle Valley (remorses) | No license [L3] | Read only | Unlicensed means all rights reserved by default (general knowledge) |
| `jawshlev/grass-lab` | No license [L4] | Read only | |
| `al-ro` grass | Not stated [L4] | Historical reference only | |
| `dgreenheck/webgpu-claude-skill` | MIT [L4] | Allowed; useful as an agent-readable TSL reference | |
| `Makio64/advanced-threejs-tsl-webgpu-rendering` | **UNKNOWN** (not visible) [L4] | Read for checklist; do not copy | |
| Athenaion and `/cook` (Leon Lin) | **UNKNOWN** for this synthesis ([L3] does not record a license) | Read the workflow; do not copy | |
| three.js | MIT [L4] | Dependency | |
| Papers (Jahrmann 2017, GPUOpen mesh-shader grass, Habel 2007) | Papers: published research, algorithms reimplementable; GPUOpen article code: license not recorded, **UNKNOWN**, and lane 1 says its code has inconsistent names, so do not copy | Implement from the descriptions | [L1] 2.8; [L2] |

---

## 9. Open questions for the owner

Only the ones that change the build.

1. **Photoreal or painterly?** Deliberately open ([STYLE]). The plan builds photographic-leaning geometry and keeps the choice in the grade layer; a painterly look that needs dab geometry would change the render path ([L3] open question 5), so say early if that is likely.
2. **Is a WebGL2 fallback required?** Dropping it removes a second render path and unlocks indirect draw later. Keeping it means a separate CPU-driven path ([L4] findings 3 and 10). Does the shareable link need to work outside WebGPU browsers?
3. **Target display and frame rate.** Resolution and refresh set the frame budget (B15) and the counts. Without it, S6 numbers have no target.
4. **Photo viewpoints.** Camera height, rough distance to the canola, and view direction for the eight photos (or the closest ones). The photos carry no EXIF [REF]; the angles for B3 and the golden camera heights are guesses until we know roughly how high and how far.
5. **How strong was the gust effect?** The owner's memory is the tuning target. Roughly how big a change in gold did a gust make (a faint shimmer, or gold clearly appearing and vanishing), at what distance, and how fast did the front cross the field? This sets the B4 swing and the wind speed in the tests.
6. **Bloom stage in the photos.** How much of the canola was open flowers versus pods or still-green buds, for the particular field being matched? It sets the stage gradient and the flower share.
7. **Is flax in the first target?** One photo shows a flax field in bloom ([REF]). It adds a second plant kind (thin stems, 400 to 600 plants/m2, pale blue, morning-only color per [L6] 2.2) before ditch grass. Yes means the plant function must carry a third kind; no defers it.
8. **Is per-machine determinism enough?** Golden images identical on the owner's 5070 Ti, but not necessarily identical across GPUs or browsers, simplifies the wind and field choices (B14; [L2] open question 10; [L5] open question 6).
9. **Does the owner have the GDC Vault slides for the Tsushima grass talk?** Optional: they would supply tile sizes and blade width values ([L1] open question 1). The plan does not depend on them because we measure our own values.
