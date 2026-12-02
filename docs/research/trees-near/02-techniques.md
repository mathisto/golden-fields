# Near aspen trees: rendering techniques and papers

Lane 02 of the near-tree research. Scope: techniques for making 1.4 m leaf cards (procedural leaf ellipses in the
fragment shader, alpha-to-coverage on 4x MSAA, no TAA, no shadow maps) read as volumetric foliage, and stay stable
in wind.

**Source status.** Links below were recalled from memory of the literature and were NOT fetched in this session.
Treat every URL as "check before citing". Claims that are our own inference carry **(ours)**; claims we could not
tie to a source carry **UNVERIFIED**. Pixel math assumes a 60 degree vertical FOV at 1440 px (assumption).

## 0. Pixel budget (ours)

Pixel footprint at distance d is about `2 d tan(30 deg) / 1440`.

| Distance | m per pixel | 17 cm leaf spans |
|---|---|---|
| 5 m | 0.004 | ~42 px |
| 10 m | 0.008 | ~21 px |
| 30 m | 0.024 | ~7 px |
| 60 m | 0.048 | ~3.5 px |

So the leaf pattern is well resolved only inside ~25 m. Beyond that, the per-leaf alpha pattern is at or below the
Nyquist limit of 4 samples per pixel and must be filtered, not just thresholded. Every shimmer problem below is
this one fact seen from a different side.

## 1. Anti-aliased alpha testing

**Plain alpha test** gives hard, crawling edges and, as texture mips lower coverage, trees that thin out with
distance (mip coverage loss). Three families of fixes:

1. **Alpha-to-coverage (A2C)** converts alpha into an MSAA sample mask. With 4x MSAA that is only 5 levels
   (0, 1/4 ... 1), so edges band. Ben Golus's write-up covers this and the sharpening trick: rescale alpha by its
   screen derivative, `a = (a - cutoff) / max(fwidth(a), 1e-4) + 0.5`, so the transition is exactly about one
   pixel wide and the edge is AA'd without a soft halo.
   <https://bgolus.medium.com/anti-aliased-alpha-test-the-esoteric-alpha-to-coverage-8b177335ae4f>
2. **Dither A2C.** Add a small per-pixel noise (interleaved gradient noise or a Bayer matrix) to alpha before A2C
   so the 5 levels become ~5 x N effective levels over a neighborhood. Golus discusses this in the same article
   (the exact text on dither is UNVERIFIED from memory). Trade-off (ours): a screen-space-fixed pattern is stable
   under camera motion only if it does not change per frame; it reads as faint grain, not shimmer.
3. **Hashed alpha testing** (Wyman and McGuire, I3D 2017): compare alpha against a stable hash of object-space
   position (scaled by the pixel footprint so noise grain stays about one pixel). Result is stochastic
   transparency that is temporally stable without TAA only if the hash is anchored to the object; with TAA it
   converges to a clean blend. Without TAA it shows as a fixed noise texture "painted on" the leaves.
   <https://casual-effects.com/research/Wyman2017Hashed/index.html>
   Takeaway (ours): hashed alpha is designed to feed a temporal filter. We have none, so use hashing only as the
   dither source for A2C, not as the final transparency model.

**Opacity and mip preservation.** Alpha-tested textures lose area when mipped. Fix: rescale each mip's alpha so
the fraction of texels above the cutoff matches mip 0 (Castano, The Witness).
<https://the-witness.net/news/2010/09/computing-alpha-mipmaps/>
Does not apply to us directly (the leaf pattern is procedural), but the principle does: **as the footprint grows,
the pattern's coverage must stay equal to its mean coverage**. See section 8.

**Procedural filtering.** Our leaf pattern is analytic, so we can band-limit it exactly instead of mipping it.
Inigo Quilez on filtering procedurals: evaluate the integral over the pixel footprint (use `fwidth` as the box
width), or fade high-frequency detail to its average once the footprint exceeds the feature size.
<https://iquilezles.org/articles/filtering/> and <https://iquilezles.org/articles/checkerfiltering/>

## 2. Foliage normals

Per-card geometric normals on a leaf mass give a patchwork of flat facets: the exact "card-like and flat" look.
The standard remedy is to **shade with a normal that describes the crown, not the card**.

- **Spherical / bent normals.** Replace (or heavily blend) the card normal with the direction from the crown
  center (or ellipsoid-scaled center) to the shaded point: `N = normalize((p - c) / radii^2)`, the gradient of the
  ellipsoid. A lit crown then shades like a soft ball with a terminator, instead of per-card noise. This is
  widespread practice (SpeedTree and Unity foliage workflows describe "normals from a sphere" or "proxy
  normals"; exact first-source UNVERIFIED). Crytek's vegetation chapter is the canonical shipped-game
  reference for stacked foliage shading (AO, translucency, per-leaf variation):
  <https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-16-vegetation-procedural-animation-and-shading-crysis>
  and SpeedTree's GPU Gems 3 chapter:
  <https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-4-next-generation-speedtree-rendering>
- **Blend, do not replace (ours).** `N = normalize(mix(Ncard, Ncrown, 0.7..0.9))`, plus a per-leaf tilt jitter
  from the leaf's hash (leaf-local normal wobble of ~20-35 degrees). This keeps individual leaves catching light
  differently, which is what makes foliage sparkle, while the large-scale form stays smooth.
- **Two-sided.** Flip the normal toward the viewer for back faces so the card's far side does not go black.
- **Edge-of-crown normals** should lean outward and slightly up, so rim leaves pick up sky and rim light.

## 3. Self-shadowing and ambient occlusion without shadow maps

Interior foliage in sunlight is dark and the sunlit shell is bright; that value contrast is what reads as volume.
All of the following are cheap analytic or baked proxies.

1. **Crown-depth AO.** Normalized ellipsoid radius `r = |(p - c) / radii|` (0 at center, 1 at the surface).
   `ao = mix(aoMin, 1, smoothstep(0.35, 1.0, r))`. Evaluated per card in the vertex stage (r is smooth across a
   card). This is the analytic version of the per-vertex baked AO that Crysis and SpeedTree store in vertex
   colors (see the two GPU Gems 3 chapters above). Cost: a few ALU ops per vertex. **(ours: the analytic
   formulation; the baked version is sourced.)**
2. **Sun optical depth through the crown (fake self-shadow).** Transform the shaded point and sun direction into
   ellipsoid space (divide by radii) and intersect with a unit sphere: the chord length from the point to the
   exit point along the sun ray is the foliage thickness the sun must cross. Then
   `sunTransmittance = exp(-density * chord)` (Beer-Lambert), multiply into the sun term. Ray/ellipsoid
   intersection is closed form:
   <https://iquilezles.org/articles/intersectors/>. Ancestry is classic: Reeves and Blau treated trees as
   particle systems with probabilistic self-shadowing from depth in the volume (SIGGRAPH 1985; DOI UNVERIFIED).
   **(ours: applying it per card in the vertex shader.)** Break the uniformity with low-frequency 3D noise on
   `density` (1-2 m features) so shadow reads as clumped dapple, not a perfect gradient.
3. **Analytic sphere/ellipsoid occlusion from neighbors.** Approximate neighboring crowns, or the tree's own
   sub-clumps, as spheres and add their solid-angle occlusion: <https://iquilezles.org/articles/spherefunctions/>
   (sphere occlusion) and <https://iquilezles.org/articles/ellipsoids/>. Useful for ground and trunk darkening
   under crowns; likely not worth it for leaf cards themselves (ours).
4. **Sky ambient by crown height.** Ambient from above bright, from below dim and warm (ground bounce),
   scaled by `ao`. Hemispheric ambient is standard (Valve's ambient cube, below).

Valve ambient cube / half-Lambert reference:
<https://advances.realtimerendering.com/s2006/Chapter8-Shading_in_Valve's_Source_Engine.pdf>

**Why not screen-space AO or shadow maps:** SSAO on alpha-to-coverage foliage is noisy and costly at 5120x1440,
and we have ruled out shadow maps (settled). Per-card analytic terms are free by comparison.

## 4. Translucency

Leaves are thin: light passes through, tinted by the leaf. For aspen in sun this is the glow that makes backlit
canopies look golden (our reference photos' gold-by-angle effect).

- **Wrapped diffuse / half-Lambert.** `diff = saturate((N.L + w) / (1 + w))`, w ~ 0.3-0.5. Cheap fake of
  subsurface light bleeding past the terminator. Valve source above.
- **Thin-surface transmission term.** Barre-Brisebois and Bouchard (GDC 2011) give a view-dependent term:
  `T = saturate(dot(V, -(L + N * distortion)))^power * scale`, times a thickness map; no shadow map required.
  <https://colinbarrebrisebois.com/2011/03/07/gdc-2011-approximating-translucency-for-a-fast-cheap-and-convincing-subsurface-scattering-look/>
  Our existing "cheap translucency term" is probably already this family; check it uses the **crown-aware
  transmittance** from section 3 (a leaf deep inside the crown must not glow from a sun that is blocked).
- **Colorize the transmitted light.** Transmitted = sun * leafAlbedo^~1.5 (more saturated than reflected). For
  aspen: yellow-green in summer, gold in fall (ours).
- **Unreal's approach** (two-sided foliage shading model: subsurface color, back-face transmission from a
  `dot(V, -L)` lobe) is the commercial reference; docs page UNVERIFIED.
- **Energy (ours):** keep reflected + transmitted <= 1 per leaf; otherwise sunlit crowns blow out and interior
  shadow contrast vanishes, which is the opposite of what we want.

## 5. Specular on glossy leaves

Aspen leaves have a waxy upper surface and a matte underside. A weak, broad highlight helps; a sharp one sparkles
and shimmers in wind.

- Use a single GGX or Blinn-Phong lobe, roughness 0.4-0.55 on the adaxial side, 0.8+ on the underside, F0 ~ 0.04.
  Specular intensity stays low (< 15% of diffuse) (ours, tuning guess).
- **Specular antialiasing.** Per-leaf jittered normals plus a thin lobe create sub-pixel sparkle. Filter by
  widening roughness with the variance of the normal over the pixel (Toksvig; Kaplanyan et al., "Filtering
  Distributions of Normals for Shading Antialiasing", HPG 2016). We have no normal map, so the cheap version is
  `roughness' = sqrt(roughness^2 + k * fwidth(N)^2)`.
  <https://www.jcgt.org/published/0005/01/02/> (Kaplanyan; path UNVERIFIED)
- Because normals are blended toward the crown normal (section 2), `fwidth(N)` is small and the lobe stays stable.
- Specular is also where wind-driven glints come from; limit by the clamp below (section 8).

## 6. Leaf placement: cards vs instanced leaves

**Cards (current).** One quad carries a procedural fragment pattern. Cost: 2 triangles per ~80 visible leaves;
cost lives in the fragment shader (two grids of ellipses) and overdraw. A2C disables early-Z benefit, so each
overlapping card is shaded fully.

**Instanced individual leaves.** One quad (or one triangle) per leaf, instanced from a buffer of per-leaf
transforms or generated in the vertex shader from `instanceIndex` hashes. Considerations:

- **Vertex side is cheap.** 1 M leaves x 2 triangles is 2 M triangles; modern GPUs push multiples of that per
  frame easily (ours; numbers UNVERIFIED for the 5070 Ti, measure it).
- **Pixel side is the problem.** A leaf covering ~3-20 px is a small-triangle regime: rasterizers shade in 2x2
  quads, so tiny triangles waste lanes (Giesen, "A trip through the Graphics Pipeline", part 6:
  <https://fgiesen.wordpress.com/2011/07/10/a-trip-through-the-graphics-pipeline-2011-part-6/>). Leaves under
  ~6 px (past ~30 m per section 0) are poor instances; cards win there.
- **Per-leaf true normals and flutter are the payoff.** Individual leaves give real depth sorting
  (via the depth buffer, with A2C), natural parallax, per-leaf wind phase, and per-leaf normals. This is what
  removes "flat card" at < 10 m.
- **Recommended structure (ours):** hybrid LOD. Instanced leaves inside ~12-20 m (budget a few hundred thousand
  visible), cards beyond, with cross-fade by a per-leaf stochastic dissolve (screen-door via a hash threshold) so
  there is no pop. Epic's Nanite foliage work (UE 5.7+) targets exactly the dense-leaf problem; details UNVERIFIED
  and not applicable to WebGPU.
- Procedural placement in the vertex stage (`leafPosition = f(treeId, leafIndex)`) avoids upload and storage;
  cost is a handful of hashes per vertex. TSL supports instanced geometry and `instanceIndex`; confirm
  WebGPU indirect/instanced draw of the needed count first (ours).
- **Distribution matters more than count.** Place leaves on branch tips and along outer shells of sub-clumps, not
  uniformly in the ellipsoid; interior leaves are invisible and cost fill (ours).

## 7. Anti-shimmer under wind

Shimmer = high-frequency, high-amplitude, spatially incoherent change at the pixel scale, with no temporal
filter to average it. Sources in our setup: the fragment-shader leaf pattern moving across a card (every
ellipse edge crossing pixels), A2C level flips, and specular glints.

- **Hierarchy of motion** (Crytek, same chapter as above): main trunk bend (large, slow), branch bend
  (medium), leaf flutter (small, fast). Amplitude falls with frequency; the high-frequency band carries the least
  energy.
  <https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-16-vegetation-procedural-animation-and-shading-crysis>
- **Do not move the pattern, move the card.** Keep leaf ellipses fixed in card space; animate the card's vertices
  (rotation, translation). A rigidly moving pattern at <= ~0.5 px/frame is perceived as motion, not shimmer.
  Scrolling the pattern UV (re-phasing grids) causes leaves to boil. **(ours, high confidence.)**
- **Per-frame motion cap.** At 60 fps, keep per-pixel displacement of leaf edges under ~0.5-1 px/frame at the
  working distance. Amplitude in meters: `maxAmp ~ 0.5 px * m_per_px * fps / f`. For a 5 Hz flutter at 20 m
  (0.019 m/px): ~0.5 * 0.019 * 60 / 5 = ~0.11 m. So up-close leaf flutter amplitudes of up to ~10 cm at a few Hz
  are fine, but at distance they must shrink or the card must be treated as static. **(ours; the 0.5-1 px/frame
  threshold is a rule of thumb, UNVERIFIED perceptually.)**
- **Distance-dependent flutter amplitude.** Scale flutter by `smoothstep(40, 15, d)`; main and branch bend stay
  (they are low frequency and coherent).
- **Spatial coherence.** Drive phase from a smooth low-frequency wind field (world position along the wind
  direction), plus a small per-leaf offset. Coherent gusts read as wind rolling through; independent
  per-leaf noise reads as noise. This matches the "wave through the field/canopy" look of grass-wind systems
  (see Ghost of Tsushima grass talk for the gust-field idea; GDC 2021, link UNVERIFIED).
- **Aspen specifically.** Aspen leaves tremble because of flattened petioles; real flutter is in roughly the
  low single-digit Hz range (UNVERIFIED; check a botany/biomechanics source). Visually: small, twisting
  oscillations of individual leaves, with the whole canopy shimmering in gusts. We reproduce it with per-leaf
  twist (rotation about the petiole axis, which changes normal and so specular/transmission) rather than
  translation, which is cheaper on the pixel pattern (ours).
- **Filter the pattern by footprint** (section 8) so even when cards move, leaf-scale detail beyond the sample
  rate is already averaged out.
- **Temporal stability of dither:** a screen-space-fixed dither does not swim as long as it is not re-seeded per
  frame; per-frame noise without TAA is plainly visible grain (ours).

## 8. Frequency clamp for the card pattern (the core fix)

The fragment shader samples ellipses with hard thresholds. Replace with:

1. `fw = fwidth(cardUV) * cardSize` (footprint in meters, taken from derivatives).
2. Per-ellipse SDF alpha: `smoothstep(+fw, -fw, sdf)` (about one-pixel soft edge), not a hard step.
3. `detail = 1 - smoothstep(leafSize * 0.35, leafSize * 0.9, fw)`.
4. `alpha = mix(meanCoverage, patternAlpha, detail)`, where `meanCoverage` is the card's average opacity.
5. Feed `alpha` to the dithered, derivative-sharpened A2C from section 1.

Same idea as Castano's mip rescale and Quilez's filtered procedurals (links above). Detail fades to a stable
mean as the pattern passes Nyquist, which is what kills distance shimmer without losing density.

## What this means for us

Ranked by payoff over cost for our setup (no TAA, no shadow maps, WebGPU/TSL, 60 fps floor at 5120x1440).

1. **Crown-aware sun transmittance, per card, in the vertex shader (sections 3.2, 4).** Cost: one
   ray/ellipsoid chord per card vertex plus an exp. Payoff: the largest single gain in volume. Brightly lit
   outer shell, dark clumped interior, and our existing translucency becomes physically believable instead of
   uniform glow. No shadow map needed.
2. **Blended crown normals with per-leaf jitter (section 2).** Cost: trivial. Payoff: kills the faceted
   card-patchwork look immediately. Start at 80% crown / 20% card, tune with the harness.
3. **Footprint-filtered leaf pattern plus derivative-sharpened, dithered A2C (sections 1, 8).** Cost: moderate
   ALU in the fragment shader, no extra samples. Payoff: removes distance shimmer and mip-thinning with 4x MSAA
   only. Do this before any wind work, since it defines the shimmer floor.
4. **Crown-depth AO (section 3.1) plus hemispheric ambient scaled by it.** Cost: negligible. Payoff: deep
   interior reads dark and cool, silhouettes bright; strongest cue for depth after #1.
5. **Wind rebuilt as a motion hierarchy with static-pattern cards and a distance fade on flutter (section 7).**
   Cost: low. Payoff: ends the old shimmer. Move cards or leaves, never the pattern; cap flutter amplitude per
   the px/frame budget; per-leaf twist for aspen character.
6. **Wrapped diffuse, tinted thin-surface transmission, energy cap (section 4) and low-gloss specular with
   normal-variance roughness (section 5).** Cost: low. Payoff: aspen-gold backlit glow, subtle glossy glints
   without sparkle.
7. **Hybrid LOD: instanced individual leaves inside ~12-20 m, cards beyond (section 6).** Cost: highest
   (new geometry path, cross-fade, overdraw budget at 5120x1440). Payoff: true parallax, per-leaf normals, and
   the end of "flat" at close range. Prototype after #1-#6 and measure fill cost before committing; if the
   small-triangle cost bites, shrink the radius or place leaves only on outer shells.
8. **Measure first (ours):** before #7, add the in-page bridge numbers for overdraw (cards x covered pixels)
   and frame time per tree, so the leaf-count budget is set by data, not the guesses above.
