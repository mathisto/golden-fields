# Prior art 01: Inigo Quilez's articles, swept for what fields can use

Written 2026-12-04. Lane: go through every article on https://iquilezles.org/articles/, open each one that could
matter, and say what it could upgrade in our world, concretely, and what we already do. We learn techniques and write
our own code; nothing here is copied.

Status tags as in `docs/research/buildings/02-procedural-materials.md`: OPENED = we fetched the page and the claim is
on it. UNVERIFIED = our inference or memory, no source in hand. OURS = our arithmetic. Every cost is an ESTIMATE:
nothing here was run, nothing is measured.

How the pages were read (honest coverage): our fetcher returns a small model's summary of each page, not the raw HTML.
So formulas and code below are as the summary gave them; where it said "my own rewrite" we say so, and the formulas that
matter for a build must be re-checked against the page when the build starts. Four pages returned HTTP 404 from the
index's own links (sphere soft shadow, SSAO, sphere projection, sphere visibility), and the sphere and box function
pages (https://iquilezles.org/articles/spherefunctions/, https://iquilezles.org/articles/boxfunctions/) gave only
signatures. The Elevated slides (the PDF linked from https://iquilezles.org/articles/function2009/) we read as raw text
with `pdftotext`. Shadertoy pages were not opened.

## 0. TL;DR

1. **The index lists about 150 pages; 82 were opened (table below), 4 more were dead links, the rest skipped** (section 4: fractals, size
   coding, CPU raytracers, compression). Most of what is useful to us is already in the code or already in a research
   file; the sweep found ten places left, ranked in section 3.
2. **We already do the expensive half of his toolbox:** `fwidth`-filtered patterns everywhere (section 2), a physical
   atmosphere that replaces his fog, domain-warped weather, smooth-min cloud towers, `excess / |gradient|` cloud and
   valley distances, analytic crown-ellipsoid sun chords, a Worley `F2 - F1` mud, closed-form phase audio. No textures, so
   biplanar, texture repetition, mip and ray-differential articles do not apply.
3. **The biggest looks left are lighting, not geometry:**
   - **Terrain sun shadows (U1):** at 1 degree of sun a 6 m hill throws a ~340 m shadow (OURS: 6 / tan 1 deg) and the
     120 m valley's wall shades its floor for kilometers at low sun (120 / tan 5 deg = 1.4 km). Nothing casts a terrain
     shadow today. It is already pick 2 of `docs/research/lighting/SYNTHESIS.md`; his heightfield-march pages give the
     step rule and the penumbra.
   - **The sky term is on only for trees, cars and cattle (U2):** his three-light rig uses `0.5 + 0.5 * N.y` for the
     fill on everything. Farmyard walls, bins, bales, rail, towers and poles still get a flat ambient, so a roof and a
     wall come out the same value.
   - **Analytic occlusion stamps (U3):** ground under crowns and round buildings has no ambient occlusion at all.
   - **Height fog (U4):** closed-form exponential layer: morning mist in the valley, haze over sloughs.
4. **Performance is not where iq pays us back.** The one real perf candidate, analytic derivatives instead of 4 extra
   ground evaluations per terrain vertex (U5), saves about 0.1 to 1 ms by our arithmetic (ESTIMATE, section 3); its value
   is the free slope it gives U6.
5. **Two small bugs to fix on the way:** the `atan` seam in the bin corrugation filter (U7) and the cubic (C1) blends
   in the valley and road ground functions (U8).

## 1. Every article opened

Verdict: **use** (a ranked upgrade in section 3, or a small mention there), **have** (we do it; the file is named),
**n/a** (does not fit our pipeline; reason given).

| Article | URL | Verdict | Note |
| --- | --- | --- | --- |
| Remapping functions | https://iquilezles.org/articles/functions/ | have | gain/parabola/impulse equivalents live in `wind.js` and per-system smoothsteps; `almostIdentity` and `cubicPulse` are nice to have, no gap |
| Smoothstep functions | https://iquilezles.org/articles/smoothsteps/ | use | U8: quintic (C2) for blends that feed normals |
| Sigmoid functions | https://iquilezles.org/articles/sigmoids/ | n/a | page has no tone-shaping use; our shoulder is in `grade.js` |
| Trigonometric functions | https://iquilezles.org/articles/trigfunctions/ | n/a | identities for SDF extrema; formulas are images |
| Filterable procedurals | https://iquilezles.org/articles/filterableprocedurals/ | have | box-filtered grids, checkers, crosses: our `fwidth` ramps (`crossings.js:98`, `roadside.js:168`, `cars.js:448`, `turbines.js:231`) |
| Filtering procedural textures | https://iquilezles.org/articles/filtering/ | have | supersampling the footprint; already judged too dear per fragment in buildings 02 |
| Band-limiting procedurals | https://iquilezles.org/articles/bandlimiting/ | have | we fade octaves by hand with `fwidth` (`world.js:218` speckle, `slough.js:356`); a shared helper is U10 |
| Ray differentials and textures | https://iquilezles.org/articles/filteringrm/ | n/a | raster pipeline gives `fwidth`; no raymarched primary hits except clouds, which LOD by distance |
| Analytic checkers filtering | https://iquilezles.org/articles/checkerfiltering/ | have | box filter; the same integral-of-a-square-wave idea we use in `trains.js:152` |
| Improved analytic checkers | https://iquilezles.org/articles/morecheckerfiltering/ | n/a | triangle kernel: less flicker, slightly softer. Our patterns are not checkers; marginal |
| Biplanar mapping | https://iquilezles.org/articles/biplanar/ | n/a | no textures (also buildings 02 section 2) |
| Texture repetition | https://iquilezles.org/articles/texturerepetition/ | n/a | no textures; our fields vary by per-cell hash already |
| Premultiplied alpha | https://iquilezles.org/articles/premultipliedalpha/ | have | the cloud target stores (light incl. haze, transmittance), i.e. premultiplied (`clouds.js:163`) |
| FBM | https://iquilezles.org/articles/fbm/ | have | `noise-gpu.js` fbm: gain 0.5, lacunarity 2.03 (his "detune from 2.0"), per-octave seed. No inter-octave rotation: gnoise's random gradients already break the lattice |
| Gradient noise derivatives | https://iquilezles.org/articles/gradientnoise/ | use | U5: our gnoise has no derivatives yet |
| Value noise derivatives | https://iquilezles.org/articles/morenoise/ | use | U5 and U6 (slope-damped fbm) |
| Domain warping | https://iquilezles.org/articles/warp/ | have | weather field: two warp fbms then the main one (`clouds.js:67`); `sky.js:31` |
| Voronoise | https://iquilezles.org/articles/voronoise/ | n/a | a blend between noise and Voronoi; "no immediate practical purpose" per the page |
| Smooth Voronoi | https://iquilezles.org/articles/smoothvoronoi/ | n/a | nothing of ours wants rounded cells; the cattle patches and fields are hash cells with smoothstep edges |
| Voronoi edges | https://iquilezles.org/articles/voronoilines/ | use | U9: exact border distance for the dry-slough mud cracks (`slough.js:375`) |
| Sphere soft shadow | https://iquilezles.org/articles/sphereshadow/ | 404 | the index link is dead; the penumbra idea is in the SDF soft-shadow page |
| Sphere functions | https://iquilezles.org/articles/spherefunctions/ | use | signatures only: `sphOcclusion`, `sphSoftShadow`, `sphDensity`; U3. Density is already in `dust.js` |
| Box functions | https://iquilezles.org/articles/boxfunctions/ | use | signatures only: `boxOcclusion`, `boxSoftShadow`; U3 |
| Intersectors | https://iquilezles.org/articles/intersectors/ | have | ellipsoid and capped-cylinder chords are what `treeshadow.js` and the yard-shadow stamps already solve (`farmyards.js:596`) |
| Sphere density | https://iquilezles.org/articles/spheredensity/ | have | cited as the template in `docs/research/dust/03-rendering-dust.md`; `dust.js` |
| Sphere projection | https://iquilezles.org/articles/sphereproj/ | 404 | projected-area LOD; our impostor switch is distance and pixel based already |
| Sphere visibility | https://iquilezles.org/articles/sphereocc/ | 404 | occlusion culling between spheres; n/a at our scale |
| Sphere ambient occlusion | https://iquilezles.org/articles/sphereao/ | use | U3. Code on the page is images; the formula is UNVERIFIED from memory (section 3, U3) |
| Box ambient occlusion | https://iquilezles.org/articles/boxocclusion/ | use | U3: 12-edge analytic form; assumes the box is fully above the receiver's horizon, which a ground receiver and a box standing on it satisfy |
| Soft shadows (SDF) | https://iquilezles.org/articles/rmshadows/ | use | U1: `min(k h / t)` penumbra, Aaltonen's improvement, inner penumbra |
| Raymarching terrains | https://iquilezles.org/articles/terrainmarching/ | use | U1: step grows with distance (`dt = 0.01 t`), soft shadow by depth under terrain |
| Multires ambient occlusion | https://iquilezles.org/articles/multiresaocc/ | use | U3 framing: three scales multiply; AO only on fill light. Procedural occlusion from the generator is the high-frequency part |
| Directional derivative | https://iquilezles.org/articles/derivative/ | n/a | lights a density by one tap along the light; our clouds shade by sun optical depth, not N.L |
| Simple global illumination | https://iquilezles.org/articles/simplegi/ | n/a | per-vertex baked GI by rendering from each vertex; the lighting synthesis already chose probes |
| Per-vertex AO | https://iquilezles.org/articles/pervertexao/ | n/a | no code, page says it does not scale to big scenes; our probes plan covers it |
| SSAO | https://iquilezles.org/articles/ssao/ | 404 | three.js 0.187 ships `GTAONode`/`SSAONode` (`lighting/SYNTHESIS.md`); not wanted at 5120x1440 |
| Outdoors lighting | https://iquilezles.org/articles/outdoorslighting/ | use | U2: key + vertical sky + horizontal bounce; AO only on the fill |
| Better fog | https://iquilezles.org/articles/fog/ | use | U4: closed-form height fog; the sun-tinted and per-channel parts we have physically |
| Smooth minimum | https://iquilezles.org/articles/smin/ | have | `clouds.js:291` (quadratic), valley joins (cubic, `valley.js`). He also returns a blend factor for materials; we mix by the same `h` where it matters |
| Domain repetition | https://iquilezles.org/articles/sdfrepetition/ | have | the 2x2 neighbor search with a bounded loop (`u.cells4`, `bluff.js`), per-cell hash ids |
| SDF bounding volumes | https://iquilezles.org/articles/sdfbounding/ | have | a bound before an expensive field: the road prism only inside its blend distance (`road.js:91`) |
| FBM detail in SDFs | https://iquilezles.org/articles/fbmsdf/ | n/a | no raymarched solids |
| Ellipsoid SDF | https://iquilezles.org/articles/ellipsoids/ | use | U3: `k1 (k1 - 1) / k2` bound as a cheap "distance to crown" for the ground occlusion ramp |
| Approximating distance to implicits | https://iquilezles.org/articles/distance/ | have | `f / |grad f|` is the valley centerline distance (`valley.js` header) and the cloud edge distance (`clouds.js:76`) |
| Smooth rounded boxes | https://iquilezles.org/articles/roundedboxes/ | n/a | cosine/cubic corner profiles; our boxes are rasterized meshes, the bevel cue is too small at our distances (buildings 02) |
| Raymarching SDFs | https://iquilezles.org/articles/raymarchingdf/ | n/a | a retrospective with no formulas |
| Numerical normals (tetrahedron) | https://iquilezles.org/articles/normalsSDF/ | n/a | 4 taps instead of 6 for an SDF normal; our terrain normal is 4 height taps already (the saving is U5, which removes them) |
| Binary-search raycasting | https://iquilezles.org/articles/binarysearchsdf/ | n/a | the page itself concludes it loses to plain marching |
| Interior SDFs | https://iquilezles.org/articles/interiordistance/ | n/a | modeling exact interiors; nothing for us |
| Depth buffer with raymarching | https://iquilezles.org/articles/raypolys/ | n/a | we composite clouds by transmittance at half resolution, not by depth |
| Cylinder seams | https://iquilezles.org/articles/tunnel/ | use | U7: derivative from `atan(y, abs(x))` |
| Palettes | https://iquilezles.org/articles/palettes/ | have | `palette.js` holds measured colors (`reference/README.md`); cosine palettes would invent hues we have photos for |
| Minimal frustum culling | https://iquilezles.org/articles/frustum/ | use | U10 |
| Fixing frustum culling | https://iquilezles.org/articles/frustumcorrect/ | use | U10: the false-positive fix matters for terrain-sized boxes |
| Gamma correct blurring | https://iquilezles.org/articles/gamma/ | have | the scene is HalfFloat linear and MSAA resolves in linear (`grade.js:41`) |
| 2D dynamic clouds | https://iquilezles.org/articles/dynclouds/ | have | `sky.js` cirrus layer and the volumetric slab are past this |
| Simple water | https://iquilezles.org/articles/simplewater/ | have | Schlick, sun glint, dark body, reflection (`slough.js:248`, `lakes.js:58`). Gap: no whitecap or shore foam on the valley lake; foam = wave height and slope mask, a nicety |
| Floats from random bits | https://iquilezles.org/articles/sfrand/ | n/a | a 2005 CPU speedup; our hash is an integer finalizer, `float(u32) / 2^32` can round up to 1.0 but every use tolerates it |
| Integral of smoothstep | https://iquilezles.org/articles/smoothstepintegral/ | n/a | eased position from eased speed; no consumer today |
| Inverse smoothstep | https://iquilezles.org/articles/ismoothstep/ | n/a | no consumer |
| Simple IK | https://iquilezles.org/articles/simpleik/ | n/a | cattle legs are posed splines, no foot planting |
| Minimal spline | https://iquilezles.org/articles/minispline/ | have | Catmull-Rom is what `cattle.js` already uses |
| GPU conditionals | https://iquilezles.org/articles/gpuconditionals/ | have | confirms what we do: select, not `mix(step())`. Farmyard `box` shader's 11 masked `shade()` calls are filed in buildings 02 section 7 |
| Avoiding trigonometry II (sincos) | https://iquilezles.org/articles/sincos/ | n/a | the audio mixer already steps a phasor (`mixer.js:773`) |
| Avoiding trigonometry I (acos) | https://iquilezles.org/articles/noacos/ | n/a | `rotationAlign`; we have no object-to-normal alignment that uses acos |
| Avoiding trigonometry III (atan) | https://iquilezles.org/articles/noatan/ | n/a | snapping a 2D vector to 45 degrees |
| Distance functions 3D | https://iquilezles.org/articles/distfunctions/ | n/a | primitives for raymarched solids; our shapes are meshes and impostors |
| Distance functions 2D | https://iquilezles.org/articles/distfunctions2d/ | have | segment, oriented box, ring for decals: our `fwidth`-ramped distances (`roadside.js:168`, `crossings.js:150`) |
| 2D SDFs with gradients | https://iquilezles.org/articles/distgradfunctions2d/ | n/a | the gradient is a free AA width; we use `fwidth` |
| 3D SDFs with gradients | https://iquilezles.org/articles/distgradfunctions3d/ | n/a | analytic normals for raymarched shapes |
| 3D bounding boxes | https://iquilezles.org/articles/bboxes3d/ | n/a | capsule, cone, cylinder AABBs for culling; U10 culls by sphere |
| Disk/cylinder bounding box | https://iquilezles.org/articles/diskbbox/ | n/a | `e = r sqrt(1 - n^2)`; same |
| Bezier bounding box | https://iquilezles.org/articles/bezierbbox/ | n/a | exact box of a curve; our wires are parabolas inside a span |
| Inverse bilinear | https://iquilezles.org/articles/ibilinear/ | n/a | uv inside a quad; our parcels are axis-aligned on the survey grid |
| Computing mesh normals | https://iquilezles.org/articles/normals/ | n/a | area-weighted accumulation; our meshes are procedural with analytic or central-difference normals |
| Distance to an ellipse | https://iquilezles.org/articles/ellipsedist/ | n/a | Newton iterations; no consumer |
| Working with ellipses | https://iquilezles.org/articles/ellipses/ | n/a | planar ellipses for splatting |
| Reflect and Clip | https://iquilezles.org/articles/dontflip/ | n/a | flipping a vector into a hemisphere continuously; our `flip` (trees) is per card, constant |
| FM synthesis | https://iquilezles.org/articles/fm/ | have | pitch is the derivative of the phase; our mixer integrates F0 in closed form (`mixer.js:226`) |
| Volumetric sort | https://iquilezles.org/articles/volumesort/ | n/a | 48 precomputed orders for static splats; our boids and dust move every frame |
| Voxel lines and occlusion | https://iquilezles.org/articles/voxellines/ | n/a | voxel neighbors; not our geometry |
| Simple voxel | https://iquilezles.org/articles/voxel/ | n/a | no lighting content |
| Patched sphere | https://iquilezles.org/articles/patchedsphere/ | n/a | cube-sphere parametrization; no sphere meshes |
| Rational rendering, floating bar | https://iquilezles.org/articles/floatingbar/ | n/a | exact rationals; our floating-origin issue is camera-relative terrain snapping, already solved |
| Behind Elevated (page and slides PDF) | https://iquilezles.org/articles/function2009/ | use | slides read as raw text: analytic-derivative erosion fbm (U6), smoothed-normal fake shadows (U1 note), ambient scaled by `normal.y` (U2), non-uniform fog color (have), noise-modulated layer blends `h` (have: canola gold edges), handheld camera shake from the terrain function fed time (idea, section 3 "smaller") |
| Procedural graphics in 4 KB | https://iquilezles.org/articles/proceduralgfx/ | n/a | the page only introduces a PDF; no content |

## 2. What we already do, with where (grep-checked 2026-12-04)

- **Filtering:** `fwidth` appears in 12 files (`cereal.js`, `trains.js`, `ditchflowers.js`, `world.js`, `cattle.js`,
  `slough.js`, `trees.js`, `cars.js`, `roadside.js`, `crossings.js`, `turbines.js`, `fartrees.js`). Patterns fade to
  their mean tone by pixel footprint rather than aliasing.
- **Noise:** integer hash (`noise-gpu.js`, bit-for-bit CPU twin), quintic-fade gradient noise, fbm with lacunarity 2.03
  and gain 0.5, Worley `F2 - F1` with jitter 0.1-0.9. No analytic derivatives anywhere (U5).
- **Terrain:** 8 km camera-snapped grid, 801 x 801 vertices (`world.js:61`), normal by 4 extra central-difference height
  evaluations per vertex (`world.js:147-161`); the far canopy ring does the same plus 4 more for the knoll term
  (`canopy.js:140-148`, 280 x 384 vertices). Valley distance is his first-order `f / |grad f|` estimate.
- **Light:** `light.js shade()`: Lambert sun x cloud shadow x tint, flat sky ambient, optional hemisphere term
  (`hemi`, used only by `cars.js`, `cattle.js`, `trees.js`, `fartrees.js`), optional leaf transmission, aerial
  perspective from the Hillaire LUT, then the display knee. No bounce term, no AO on any ground or wall.
- **Shadows:** clouds (weather map, 3 taps), trees and bluffs (`treeshadow.js`: analytic ellipsoid and cylinder chords
  into a 4096^2 sun-occlusion map, `u.treeSun`), buildings and bales (`yard-shadows` quads, analytic box/cylinder
  chord). No terrain shadows.
- **Fog:** none separate from the atmosphere (`atmosphere.js aerial()`, camera-centered froxel LUT, one global
  `hazeScale` and `atmoMie`). No height-local layer.
- **Culling:** every large or instanced mesh sets `frustumCulled = false` (`world.js:259`, `plant/canopy.js:364`,
  `trees.js:494-532`, `cattle.js:327`, `cereal.js:152`, `farmyards.js:514,615`, `trains.js:272`).

## 3. Ranked upgrades

Ranking is by what changes on screen, then by cost. U1 and U4 are already on our books in other files; the new content
is the technique detail from iq's pages. Costs are ESTIMATE throughout; effort S is under half a day, M a day or two,
L more (our own guess at our working pace).

### U1. Terrain sun shadows: horizon march into the sun-occlusion map

- **Files:** `treeshadow.js` (extend the map from R8 to RG8, or add a sibling pass); receivers already take
  `sunMul = u.treeSun(xz)` (`world.js:256`, `forage.js:137`, canopy, trees), so they need no edit beyond reading the
  new channel. Inputs: `road.js ground`, `valley.js`.
- **On screen:** shade falls on the valley floor under the north wall at morning and evening; at golden hour (the
  `Sunset` preset is 1 degree) hill lees go dark in long bands across fields instead of every slope facing the sun
  getting full light. The terrain mesh's own N.L already darkens slopes facing away; what is missing is a lit surface
  standing in another surface's shadow.
- **Technique:** for each texel of a low-resolution world map, march toward the sun over the cheap ground function (valley
  profile plus the two coarsest fbm octaves). Step grows with distance (his terrain pages use `dt = 0.01 t`
  https://iquilezles.org/articles/terrainmarching/). Keep the minimum of `k h / t`, where `h` is the ray's height over
  the ground, as the penumbra estimate; the improved form uses the previous step to find the true closest approach
  (`y = h^2 / (2 ph)`, `d = sqrt(h^2 - y^2)`, `res = min(res, d / (w max(0, t - y)))`; OPENED in
  https://iquilezles.org/articles/rmshadows/, which does not discuss heightfields: the heightfield use is our reading).
  Rebuild only when the sun or the 8 km window moves. The Elevated slides' cheaper trick (a smoothed low-octave normal's
  N.L sign as a fake shadow, https://iquilezles.org/articles/function2009/) only darkens slopes facing away, so it
  cannot shade a valley floor and is not enough.
- **Cost:** ESTIMATE 1024^2 texels x 48 steps = 50 M cheap-ground evaluations per rebuild, ~1-3 ms of GPU time once
  per sun move (OURS: ~300 FLOP each at ~40 TFLOP/s), plus one extra texel tap per receiver fragment (already paid for
  the tree map). The lighting lane's own figure is 0.05-0.2 ms amortized.
- **Effort:** M (L with penumbra tuning against golden-hour shots). Already pick 2 in `docs/research/lighting/SYNTHESIS.md`.

### U2. One sky term and a bounce light on every material (iq's three-light rig)

- **Files:** `light.js shade()` (flip the `hemi` default on, with an opt-out for the terrain and far canopy where a flat
  value is the tuned look), then `farmyards.js` (12 `shade` calls), `machinery.js`, `hay.js`, `rail.js`, `powerlines.js`,
  `turbines.js`, `roadmesh.js`, `roadside.js`.
- **On screen:** roofs, bin tops and bale tops get the sky; walls sit lower (today `hemi` maps N.y = 1 to 1.15, 0 to
  0.78, -1 to 0.4 against a flat 1.0 for everything else); buildings read as solids against flat sky instead of cards. The
  second half is the bounce: a horizontal light opposite the sun, colored sun color x albedo and slightly saturated,
  weight ~0.25 of the key (his numbers: key (1.64, 1.27, 0.99), sky (0.16, 0.20, 0.28) x occlusion, bounce
  (0.40, 0.28, 0.20) x occlusion; OPENED https://iquilezles.org/articles/outdoorslighting/). He also states the sun is
  never multiplied by AO, "reserved for the fill lights", and diffuse albedo ~0.2 with the lights carrying the
  brightness.
- **Cost:** ESTIMATE under 10 ALU per fragment; no texture.
- **Effort:** S for the sky term (flip the default, re-sweep the 31 goldens in the polish ledger, since every golden
  moves); M for the bounce, which is pick 3 of the lighting synthesis ("canola-gold bounce", a blurred landcover color
  for the lower hemisphere). Note: iq's bounce is only the fake horizontal direction; ours is better sourced.

### U3. Analytic ambient occlusion on the ground under crowns, buildings and bins

- **Files:** `treeshadow.js` (a second map channel, sky occlusion from the same crown ellipsoids it already holds);
  `farmyards.js` (`yard-shadows` quads, ~line 596: the same stamp that draws the sun chord can darken the ground by
  occlusion); `shade()` takes an `ambMul` so the term reaches only the fill light.
- **On screen:** a soft dark apron round every house, shed and bin foot and under every belt row and bluff edge, and the
  wall foot meeting the ground. Today the sun shadow is analytic but the skylight is untouched, so shaded ground under a
  shelterbelt is as bright as open pasture except for the sun term (the lighting synthesis lists "no ambient
  occlusion" as the state of play).
- **Technique:** a sphere of radius R at distance d blocks about `cos(theta) R^2 / d^2` of the upward-cosine skylight when
  fully above the receiver's horizon (the page's formula, whose code and equations are images; the formula here is from
  memory and UNVERIFIED, the page confirms "just an inverse square root, a dot and a few multiplies" and that the result
  depends only on R/d, https://iquilezles.org/articles/sphereao/). Use the crown's equivalent sphere, or the ellipsoid
  bound `k1 (k1 - 1) / k2` (k1 = |p / r|, k2 = |p / r^2|, https://iquilezles.org/articles/ellipsoids/) as a cheap distance
  to the crown and a ramp on it. A box standing on the ground is entirely above a ground receiver's horizon, so the
  page's unclipped 12-edge form applies without the polygon clipping (OURS; https://iquilezles.org/articles/boxocclusion/
  says the unclipped form assumes the box is above the horizon). A cheaper stand-in is a 2D distance to the building's
  footprint scaled by its height with an exponential falloff; try that first. Cap the sum of overlapping crowns.
- **Cost:** ESTIMATE ground fragments inside the stamp quads only: tens of thousands of fragments per frame, so well
  under 0.1 ms; the box formula's 12 `acos` are the dear part and only the cheap stand-in is likely needed.
- **Effort:** M. Lighting synthesis pick 4 (relit sky-visibility probes) covers this later in a different way; this is
  the cheap interim and shares no code with it.

### U4. Height fog: valley mist and a dawn haze layer

- **Files:** `light.js shade()` after the aerial term (one place reaches every material), `state.js` (`mistDensity`,
  `mistHeight`, `mistTop`), a call in `sky.js`/`clouds.js` only if the layer should reach the sky behind it. No code
  there yet: the atmosphere is camera-centered with one global haze.
- **On screen:** July dawn mist lying in the valley below an absolute level (the floor is 120 m under the rim) and over
  sloughs, burning off by the time of day slider; from the rim the floor goes pale and flat while the wall tops stay
  clear. UNVERIFIED that our Saskatchewan reference wants it (radiation fog in prairie valleys on calm clear mornings is
  plausible but not in our photos); it is a mood preset, not a default.
- **Technique:** density `a e^(-b y)` integrated along the view ray has a closed form,
  `F = (a / b) e^(-b ro.y) (1 - e^(-b rd.y T)) / rd.y`, singular as `rd.y -> 0` (guard with a small epsilon or the
  limit `a e^(-b ro.y) T`); OPENED https://iquilezles.org/articles/fog/. Convert to transmittance `exp(-tau)` and compose
  with the atmosphere: `T = ap.T * Tfog`, `L = ap.L * Tfog + fogColor * (1 - Tfog)`, fogColor from the sun and sky tints
  with the existing phase lobe (his `pow(dot(rd, sun), 8)` warm halo is the cheap stand-in).
- **Cost:** ESTIMATE 2 `exp`, 1 divide, a few multiplies per fragment in `shade()`.
- **Effort:** S for ground fog in `shade()`; M if the layer also has to hide the sky and clouds correctly at a low sun.

### U5. Analytic noise derivatives for terrain and canopy normals

- **Files:** `noise-gpu.js` and `noise.js` (a gnoise that returns value and gradient, an fbm that sums both), `road.js`
  `ground()` (chain rule through the valley blend and the road prism), `world.js:147-161`, `plant/canopy.js:140-143`.
- **On screen:** nothing changes (the 1 m central difference and the analytic gradient agree on a field whose finest
  octave is ~25 m wide). What it buys: no 4 extra height evaluations per vertex, and a slope everywhere for free (cover
  rules, U6).
- **Technique:** 2D value plus gradient from the shared corner terms:
  `du * (u.yx * (va - vb - vc + vd) + vec2(vb, vc) - va)` with `u` the quintic fade and `du = 30 f^2 (f - 1)^2`
  (OPENED https://iquilezles.org/articles/gradientnoise/; the page's own claim is that it is faster than autodiff or dual
  numbers). Our gradients are `cos a, sin a` of a hashed angle, so the corner gradients plug in unchanged and the world
  keeps its shape; the page's "any hash change requires rechecking the derivative" does not bite. The catch is
  `ground()`: it blends `mix(floorY, terr, P)` and cuts the road prism, so the gradient needs `d(terr)` and `d(P)`; do the
  analytic path far from the road and the valley, keep the central difference inside the road's blend distance and the
  valley (where there is already an `If`). The valley's own sstep/smoothstep blends are C1 (U8).
- **Cost:** ESTIMATE of the saving: the terrain mesh (641k vertices) and canopy ring (107k) evaluate the ground 5 and 9
  times per vertex, ~3.2 M + 1 M evaluations a frame at ~800 FLOP each (valley + 5 octaves, OURS) is ~3.5 GFLOP,
  0.1 ms of a 40 TFLOP/s card; even at 10x that it is 1 ms. Worth doing for U6, not for the frame rate on its own. The
  article's own claim is a 5x gain over central differences (OPENED, morenoise).
- **Effort:** M (the CPU twin `noise.js` must change with it, per the "keep the two in step" note in `noise-gpu.js`).

### U6. Slope-damped fbm: flat till plain beside hummocky ground

- **Files:** `noise-gpu.js`, `noise.js` (a terrain-specific `fbmDamped`), `world.js`/`road.js` (every height consumer
  through `unitHeightNode`), `docs/research/landcover` goldens.
- **On screen:** today every octave is uniform, so the ground is evenly rolling everywhere. Damping each octave by
  `1 / (1 + |accumulated slope|^2)` makes flat areas next to rough ones (a flat lacustrine plain and a hummocky moraine
  both occur on the glaciated prairie; UNVERIFIED that our seed's scale wants either). His own Elevated slides call it
  "a (failed) (and quick) attempt to erosion... but at least better than pure old fractal terrain"
  (https://iquilezles.org/articles/function2009/); the article's caveat is that it is a heuristic and `abs`-style shaping
  breaks the derivative sum (https://iquilezles.org/articles/morenoise/).
- **Cost:** ESTIMATE one divide and a dot per octave on top of U5.
- **Effort:** M, and it changes every terrain height for every seed: **this is Matt's call**, since the goldens, the
  valley tuning (`valleyDepth` relative to the rim) and the road ramp all key off the current height field. Do it after
  U5 behind a `hillRough` param whose 0 is today's terrain.

### U7. Seam-free `atan` derivatives on bins and towers

- **Files:** `farmyards.js:217-218` only (bin corrugation phase `ph = atan(vG.z, vG.x) / 2pi * nP`, its `fwidth`
  clamped to 1 at the wrap). `turbines.js:235` and `fartrees.js:108` also call `atan` but never differentiate it.
- **On screen:** at the one pixel column where the angle jumps, `fwP` is 1, which switches the ribs off
  (`smoothstep(0.06, 0.18, fwP)`), so a faint vertical line may run down every corrugated bin; UNVERIFIED by a shot,
  found by reading the code.
- **Technique:** take the derivatives from a seam-free twin of the angle, `atan(y, abs(x))` for a seam on -x, and keep
  the true angle for the lookup (OPENED https://iquilezles.org/articles/tunnel/; the article is about texture mips but the
  jump is the same: the derivative sees 2 pi).
- **Cost:** ESTIMATE one extra `atan` per shaded bin pixel; bins are a few hundred pixels.
- **Effort:** S.

### U8. Quintic (C2) blends where the result is lit by its own slope

- **Files:** `valley.js` (`sstep`, GPU twin), `road.js` (`smoothstep(XS...)` bands), `valleyAt` joins.
- **On screen:** nothing to a first look. A cubic smoothstep has a jump in its second derivative at both ends, so the
  normal (the slope of the height) is continuous but its rate of change jumps: at most a faint Mach band along the rim
  and the road shoulder at a low sun (UNVERIFIED that it is visible at all). The valleys doc picked cubic for the smin
  joins (`valleys/04`); this is about the weight function, not the join shape.
- **Technique:** `x^3 (x (6x - 15) + 10)`, listed as C2 in the table of https://iquilezles.org/articles/smoothsteps/
  (the fetcher noted it restated some rows; this one is the standard quintic and also what `gnoise` already uses as its
  fade). Same swap in the CPU twin so camera placement keeps agreeing.
- **Cost:** ESTIMATE +2 multiplies per blend.
- **Effort:** S, with a before/after on one valley rim shot at 5 degrees sun before keeping it.

### U9. Exact Voronoi border distance for mud cracks

- **Files:** `noise-gpu.js worley`, `slough.js:375` (the dry basin only).
- **On screen:** cracks of constant width through three-way junctions, where `F2 - F1` is not a distance and swells or
  pinches with cell shape; the ledger marks the dry slough fixed (2026-12-04), so this is polish, not a defect.
- **Technique:** pass 1 finds the nearest feature point; pass 2 scans 5 x 5 around it and takes the minimum of
  `dot(0.5 (mr + r), normalize(r - mr))`; threshold that with an `fwidth` ramp
  (OPENED https://iquilezles.org/articles/voronoilines/; 9 + 25 cells instead of 9).
- **Cost:** ESTIMATE ~3.5x the current Worley evaluation, paid only on dry-basin pixels.
- **Effort:** S.

### U10. Cull the camera-centered meshes and the instanced systems

- **Files:** `world.js` (terrain grid, `frustumCulled = false` at line 259), `plant/canopy.js` (polar ring, line 364),
  the instanced systems in section 2; a shared `inFrustum` helper in `gpu.js` or `light.js`.
- **What we know (OURS):** the camera sees ~87 degrees horizontally at 32:9 (`state.js:61`), so roughly three quarters (87 of
  360 degrees seen) of the 8 km terrain square and of the polar canopy ring lies outside the frustum, and every one of those vertices still runs the
  ground evaluation (U5's ~3.5 GFLOP) before clipping. Instanced trees, cattle, cars and cereal do the same for
  instances behind the camera.
- **Technique:** terrain as 8 x 8 chunks of 100 x 100 vertices with per-chunk bounds and the plane-versus-AABB test
  (https://iquilezles.org/articles/frustum/), plus the corner-in-box second pass so large chunks outside a corner do
  not survive (https://iquilezles.org/articles/frustumcorrect/: the plane test alone cannot reject a big box that
  straddles a plane but lies outside the frustum). The polar canopy needs only a `drawRange` of the visible angular
  wedge, since its indices run around the ring. Instances: a sphere-versus-six-planes test in the vertex shader that
  sends an off-screen instance to a degenerate position.
- **Cost:** ESTIMATE saves up to ~75 percent of terrain and canopy vertex work (OURS), but by the arithmetic in U5 that
  is ~0.1-1 ms on a 3 GFLOP vertex budget; not a priority until a frame breakdown shows the terrain vertex stage as a
  cost. The planar lake mirror re-renders the scene (`lakes.js:28`), so each saving is paid twice when it is on.
- **Effort:** M (terrain chunks), S (canopy draw range), S each for instance culls. **Measure first** with the bridge's
  frame breakdown; do not build on this estimate.

### Smaller ideas, not ranked

- **Shared band-limited fbm helper** (https://iquilezles.org/articles/bandlimiting/): `ffbm` carries one `fwidth` down
  the octaves and fades each as its wavelength nears a pixel. We hand-roll the same fade in `world.js:218` and
  `slough.js:356`; a shared node would remove four copies. Effort S, no look change.
- **Handheld camera shake** (Elevated slides: the terrain function fed time instead of position, added to the camera
  and the target): for the car-window and road presets only, as an option. Shots stay deterministic because it is a
  pure function of the clock. Matt's call; idea only.
- **Lake foam** (https://iquilezles.org/articles/simplewater/): a whitecap and shore-foam mask from wave height and slope
  for windy valley-lake days. Needs the wind speed we already carry.
- **Penumbra width:** our tree and yard shadow edges use `smoothstep(0, ~0.8 R, chord)`, a porosity proxy. The
  physical penumbra of the sun is ~0.0093 m per meter of distance to the caster (the sun is 0.53 degrees across, OURS), so
  a 6 m wall edge's penumbra is ~6 cm; iq's `sphSoftShadow` would sharpen the stamps rather than soften them. Not worth
  doing.

## 4. Index entries not opened, with reasons

- **Fractals and complex dynamics (all):** Mandelbrot continuous iteration, M1 and M2 bulbs, area, perimeter, symmetry,
  the introduction; the SDF, Mandelbulb, 3D Julia, orbit trap (3D, procedural, bitmap, geometric), Buddhabrot, popcorn,
  IFS, Lyapunov and icon pages. Pure fractal art.
- **Size coding and demoscene:** Elevated's 4 KB companion pages (`function2008`, `breakpoint2007`, `nvscene2008`,
  `gmdlsgfx`, `openfile`, `minipng64`, `compilingsmall`, `float4k`), genetic algorithm, mesh and wavelet compression,
  3D model storage, Menger fractal, xor SDFs, L-infinity 2D SDFs, 2D bounding boxes. Not our constraints.
- **CPU and path tracers:** simple path tracing, old-school raytracing, simple GPU raytracing, tracing in tiles, SSE for
  CPU tracers, my first raytracer, hacking the ray-triangle intersector. The lighting lane already ruled out tracing.
- **Engine and VR:** C++ encapsulation, timing in ticks, stereo rendering, basic VR.
- **Old-school effects:** plane deformations, feedback effect, Voronoi effect (opened: depth-buffer cones, nothing we
  use), the Game of Life, a cube in QBasic.
- **Maths with no consumer:** areas of polygons, triangle area, distance to a triangle, Fourier series, quaternions, fast
  `trisect`, mesh normals (opened above).

## 5. Gaps found on the way (to file; this lane does not edit the tracker)

1. **No terrain cast shadows** (U1). On the lighting synthesis's list; absent from `docs/polish/LEDGER.md` as a visible
   defect of the `Sunset` and valley goldens.
2. **Inconsistent sky term across materials** (U2): `hemi` is opt-in and used by four systems; the other ~20 `shade()`
   callers are flat. A single rule, per `docs/STYLE.md`, is not met.
3. **Possible `atan` seam line on bins and towers** (U7): found by reading, not yet seen in a shot.
4. **`frustumCulled = false` on the largest meshes** (U10): no measurement of what it costs.
5. **`float(u32) * 2^-32` can round to exactly 1.0** (`noise-gpu.js` worley, `hash2` consumers): harmless today because
   jitter is clamped to 0.1-0.9, but a hazard for any consumer that indexes by it. Tiny.
