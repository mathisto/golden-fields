# Lighting, storm rays and cloud gaps: synthesis and lead review (2026-12-04)

Matt asked (2026-12-04) whether we had researched all prior art on volumetric clouds, what our lighting engine is,
and whether a ray tracing lighting engine plus crepuscular rays through the storms would transform the look. He chose
research before building. Three lanes:

- `01-raytraced-lighting-webgpu.md`: what ray-traced lighting is possible in Chrome WebGPU, and what pays off here.
- `../storms/04-storm-rays.md`: what rays through a cumulonimbus look like, how to compute them, how they fit our code.
- `../sky-clouds/05-modeling-gaps.md`: the cloud papers our earlier lanes had missed.

## Lead review (this wins over the lanes)

**Checked against primary sources this session:**
- gpuweb #535 (ray tracing, open since 2020-01-06), #11054 (acceleration structure) and #11056 (WGSL ray query),
  both opened 2026-10-13 and still open, read on GitHub.
- three.js 0.187.0 is our pinned version, and it ships `SSGINode`, `GTAONode`, `SSAONode` and `GodraysNode` under
  `examples/jsm/tsl/display/`. three.js PR #35349 (radiance cascades) is open.
- Stormscapes (Hädrich et al. 2020) is linked to the authors' own PDF.
- The storm-shadow lengths follow from 12 km / tan(sun elevation): 137 km at 5 deg, 21 km at 30 deg.

Every cost in the lanes is an estimate; nothing was measured on our scene.

**What our lighting is today.** Our lighting is one sun, one sky (Hillaire's LUT atmosphere and aerial perspective) and
one ambient rule. On top of that:
- Ray-marched volumetric cumulus at half resolution, with ray-marched storms baked into an impostor that reads a voxel
  extinction volume. These are ray tracing of participating media, not of surfaces.
- Cloud shadows from the weather map, and tree and bluff shadows from a world-space sun-occlusion map (`treeshadow.js`).
- Crepuscular rays as shaded in-scatter under the cloud slab, and hand-placed ground shadows for cars and bales.
- No shadow maps, no bounce light, no ambient occlusion.

**Answer: hardware ray tracing is not available, and would not be the transformation.**
- Chrome has no ray tracing API. The proposals are two months old and unmerged, and there is no origin trial. A link
  Matt shares cannot depend on it.
- Software tracing in compute (Lumen-style SDF tracing, ReSTIR GI, voxel cone tracing, radiance cascades) assumes a
  bounded triangle or voxel scene. Ours is a km-scale heightfield plus procedural blades that cannot go in a BVH.
- The sourced costs (3.5 ms at 1600x900 on an RTX 4090 for radiance cascades; ~8 ms at 1080p on consoles for Lumen)
  are far over our budget at 7.4 M pixels.
- What the lighting lane identifies as the big wins are heightfield and probe techniques that cost tenths of a
  millisecond (below).

**Answer: the clouds' prior art is now covered**, except for papers read only as abstracts (listed in lane 5). None of
the missing works changes our renderer. They give us parameters, not machinery. No graphics paper models overshooting
tops, fall streaks or the cirrus plume above an anvil, so those stay our own design, sourced from meteorology.

**Corrections made to older docs** (from the storm-rays lane's checks, `04-storm-rays.md` 2.4):
- In `rays/02-techniques.md`:
  - The Frostbite froxel grid is 8x8 tiles by 64 slices (240x135x64 at 1080p). 160x90x64 is Wronski's grid.
  - The Hillaire 2020 sky-view LUT is 200x100.
  - The Yusov speedup and Mitchell's sample count are unverified.
- `storms/SYNTHESIS.md` now credits the voxelized medium to Hillaire 2015, not 2016.

**One correction to the storm-rays lane.** It says every view ray that reaches a storm is a sky ray, since terrain
past ~5 km is below the horizon. That is true of the storm itself. But at a low sun a 12 km storm's shadow runs
100+ km, so it can lie across the ground right around us. The ground-shadow tap it proposes (`shadowAt`, one tap of the
same map) is therefore part of the first build, not a later item.

## Recommendation, in order

1. **Storm god rays** (Matt's ask; the design is done, `04-storm-rays.md` section 3).
   - Once per bake and on sun drift, march the extinction volume we already build into a sun-aligned optical-depth map
     per storm (estimate 512x256 RGBA16F, 0.05-0.3 ms, 2 MB).
   - In the half-resolution cloud pass, clip each view ray to the storm's shadow prism and take 32 stratified samples.
   - Subtract `rays * s_slab * (1 - s_storm) * dA` beside `shaftLoss`. This replaces the `shade`/`segIn` hack in
     `stormMarch`.
   - The same map darkens the ground under the storm's shadow.
   - Storms are off by default (Matt's pending decision), so this is seen only with storms on, at sun -3 to 30 deg.
2. **Terrain sun and sky visibility** (lighting lane pick 1).
   - Extend `treeshadow.js`'s world map with the terrain itself: horizon sweeps toward the sun for long low-sun shadows
     across valleys and coulees, and 8 directions for sky visibility (a darker, bluer valley floor).
   - Every golden-hour view gains, storms or not. Estimate 0.05-0.2 ms amortized.
3. **Canola-gold bounce** (pick 2): a blurred landcover color as the lower-hemisphere ambient for buildings, cars,
   bales, tree undersides and towers. Estimate 0.05-0.15 ms. It replaces hand-tuned ambient tints, per `docs/STYLE.md`'s
   one ambient/bounce rule.
4. **Relit sky-visibility probes** (pick 3, Ghost of Tsushima style).
   - Baked once per seed by tracing our analytic scene: the terrain function, crown ellipsoids and building boxes.
   - Relit when the sun moves. They give yards and bluff interiors their right darkness.
   - After 2 and 3.
5. **Storm species from physics** (cloud lane): inversion height, upper wind and age choose the supercell type and
   life stage, and mammatus belongs to the late, subsiding anvil. The 70/110 km/h thresholds need calibrating at our
   scale.
6. **Cumulus march speedup** (cloud lane): distance map plus cone stepping, which took Nubis from 4.2 to 1.3 ms. Measure
   our march first.

Not now: hardware RT (not shipped), Lumen-style GI, ReSTIR, voxel cone tracing, radiance cascades. Also anything that
needs temporal accumulation, which would break deterministic shots.

**Lesson carried into every new pass:** the half-resolution cloud target drew nearest-sampled on every fresh load
until 2026-12-04, because a texture node keeps its first sampler. Any new texture node swapped from a placeholder
must start from a placeholder with the filter it needs. Every new effect is judged on a fresh page load, not only after
a hot reload.
