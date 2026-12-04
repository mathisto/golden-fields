# Crepuscular rays: technique comparison

Scope: three.js r187 WebGPU + TSL, 5120x1440, 120 fps goal (6.4 ms), RTX 5070 Ti. Every frame is a pure function of
params and time: no TAA, no history, forward rendering. A half-res cloud ray-march pass exists. The sky is Hillaire
2020 with sky-view and aerial-perspective (AP) LUTs. The cumulus slab at 1.9-2.8 km casts shadows through
`shadow(worldPos)`, a 2D weather texture lookup.

## How to read the tags

- **VERIFIED**: derived here by algebra or geometry, or checked against our own code or docs. No outside source needed.
- **SOURCE**: stated by a paper, talk, or engine doc we name. We wrote these from knowledge of the publications and did
  not re-fetch them this session, so re-open the link before quoting a number.
- **UNVERIFIED**: our estimate or recollection. Measure before relying on it.

All cost figures are UNVERIFIED estimates until we time them with the harness.

## 1. Screen-space radial blur (Mitchell, GPU Gems 3 ch. 13)

Source: https://developer.nvidia.com/gpugems/gpugems3/part-ii-light-and-shadows/chapter-13-volumetric-light-scattering-post-process

- SOURCE: Render an occlusion mask (occluders black, sky/sun bright), then blur each pixel toward the sun's screen
  position with N taps and a decay/weight/exposure falloff. The chapter's reference shader was said to use 100 samples per pixel (not confirmed, `storms/04-storm-rays.md` 2.4).
- SOURCE: Cost is N texture fetches per full-res pixel, plus the occlusion pre-pass. It needs no shadow map.
- VERIFIED (arithmetic): at 5120x1440 (7.37 Mpx) and N=64, that is 472M fetches per frame. At half-res (1.84 Mpx),
  118M. It is bandwidth-bound and cheap on this GPU (UNVERIFIED: ~0.3-0.6 ms at half-res), but not free.
- Where it fails (SOURCE for the first two, VERIFIED by construction for the rest):
  - Sun off-screen or behind the camera: the blur center leaves the frame, so the effect pops out as the sun leaves
    the view. At sunset we look near the sun often, but a 32:9 view will cull the sun on a pan.
  - It only knows screen-space occluders. Cloud gaps are visible occluders in the sky, but nothing shades the air over
    the ground, and it cannot make a beam over a field stop at a cloud's real shadow edge.
  - Beams are always radial from the sun's screen point, so parallax and perspective are fake. Beams over terrain look
    pasted on and ignore geometry between camera and sky.
  - Banding or streaking at low tap counts (the taps are discrete steps along each radial line). Ours has no TAA to hide
    this.
- Verdict: reject as the main method. A mask of "sky brightness minus cloud" would work for the sky only and fails the
  moment the sun is out of frame. It could serve as a cheap fallback for a stylized look, but we have the data for a
  physical answer.

## 2. Shadow-map ray marching and engine practice

### Frostbite and Unreal froxel fog

- SOURCE (Hillaire, "Physically Based and Unified Volumetric Rendering in Frostbite", SIGGRAPH 2015 Advances in Real-Time
  Rendering): a view-aligned froxel volume (8x8 pixel tiles and 64 depth slices, distributed exponentially, timed at 900p on PS4; 240x135x64 at 1080p. Corrected 2026-12-04: 160x90x64 is Wronski's AC4 grid; `storms/04-storm-rays.md` 2.4).
  Per froxel: sample the shadow map, evaluate scattering, then integrate front to back. Per-frame jitter plus temporal
  reprojection hides the low sample count.
  https://www.ea.com/frostbite/news/physically-based-unified-volumetric-rendering-in-frostbite
- SOURCE (Wronski, AC4 Black Flag, SIGGRAPH 2014 "Volumetric fog: unified compute shader based solution to atmospheric
  scattering"): the same froxel idea, 160x90x64, with temporal filtering.
- SOURCE (Unreal docs, "Volumetric Fog"): grid pixel size 8 and 64 depth slices by default, with temporal jitter
  (`r.VolumetricFog.GridPixelSize`, `r.VolumetricFog.GridSizeZ`). Light shafts come from directional shadow cascades.
  https://dev.epicgames.com/documentation/en-us/unreal-engine/volumetric-fog-in-unreal-engine
- VERIFIED (design consequence): all three rely on temporal accumulation to turn a coarse, jittered grid into a clean
  image. We cannot. Without history we need either a denser grid, stable bilinear filtering of an un-jittered grid (soft
  beams), or per-pixel marching with a spatial denoise.

### Per-pixel shadow-map marching with interleaved gradient noise (IGN)

- SOURCE (Jimenez, "Next Generation Post Processing in Call of Duty: Advanced Warfare", SIGGRAPH 2014):
  `IGN(p) = fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))))`. It gives a screen-space pattern with
  good low-frequency distribution and no time dependence, so it is deterministic. Offset the first step by
  `IGN * stepLength`.
  http://advances.realtimerendering.com/s2014/index.html
- VERIFIED: 8-16 jittered steps trade banding for grain. Without TAA the grain stays. A 2x2 or 4x4 spatial blur on
  the half-res result removes most of it at the cost of softening beam edges by a few half-res pixels.

### Unreal SkyAtmosphere and volumetric clouds

- SOURCE (Hillaire, "A Scalable and Production Ready Sky and Atmosphere Rendering Technique", EGSR 2020): LUT sizes
  (transmittance 256x64, multi-scatter 32x32, sky-view 200x100 in the paper's Table 2 (192x108 was from memory), AP 32x32x32 volume). The sky-view and AP LUTs assume an
  unoccluded sun. Planet shadow is handled, cloud shadow is not baked in.
  https://sebh.github.io/publications/egsr2020.pdf and https://github.com/sebh/UnrealEngineSkyAtmosphere
- SOURCE (Unreal docs, Volumetric Cloud and Directional Light): the directional light carries settings named "Cloud
  Shadow on Atmosphere Strength", "Cloud Shadow on Surface Strength", and "Cloud Shadow Exponent". Unreal renders a
  cloud shadow map from the light's view and uses it to attenuate sun light when marching the atmosphere and when
  shading surfaces.
  https://dev.epicgames.com/documentation/en-us/unreal-engine/volumetric-cloud-component-in-unreal-engine
  UNVERIFIED: the exact setting spellings and the sampling count used on the atmosphere (we have not re-read the page).
- VERIFIED (design consequence): Unreal's per-sample atmosphere march with a cloud shadow map is conceptually our
  technique in section 4, except that Unreal's map is light-space and ours is a 2D weather texture at a fixed altitude.

### Horizon Zero Dawn / Nubis

- SOURCE (Schneider, "The Real-time Volumetric Cloudscapes of Horizon: Zero Dawn", SIGGRAPH 2015; "Nubis" updates
  2017 and 2022): the clouds are marched from the camera with a light-march per sample. We recall no per-pixel
  cloud-shadow-on-atmosphere method in the talks; rays in the 2015 game were mostly a screen-space post effect.
  http://advances.realtimerendering.com/s2015/index.html
  UNVERIFIED: any statement beyond this. Treat HZD as not a source for our beam method.

### Bruneton's light shafts

- SOURCE (Bruneton, "Precomputed Atmospheric Scattering: A New Implementation", 2017, and its `demo`): the shader
  functions take a `shadow_length` argument, the length of the view ray inside the sun's shadow, and the in-scattered
  radiance is reduced by the single-scattering contribution accumulated over that length
  (`GetSkyRadianceToPoint(..., shadow_length, ...)`). The demo computes `shadow_length` analytically from a sphere
  occluder's shadow volume (hard-edged, one segment per ray).
  https://ebruneton.github.io/precomputed_atmospheric_scattering/
- VERIFIED (design consequence): this is the same idea as our section 4, specialized to a single analytic shadow
  interval. A cloud field has many intervals along one ray, so we sample instead of solving for one interval.

## 3. Epipolar sampling and 1D min/max shadow maps

- SOURCE (Engelhardt and Dachsbacher, "Epipolar Sampling for Shadows and Crepuscular Rays in Participating Media with
  Single Scattering", I3D 2010): in screen space, in-scattering varies smoothly along epipolar lines (lines through the
  sun's screen position) except at depth discontinuities. They sample sparsely along each line, place extra samples at
  depth breaks, and interpolate. With a 1D min/max mipmap of the shadow map along each epipolar slice (Chen et al.,
  "Real-Time Volumetric Shadows Using 1D Min-Max Mipmaps", I3D 2011) the per-slice integral skips fully lit or fully
  shadowed spans in O(log n).
- SOURCE (Yusov, "Efficient Light Scattering and Aerial Perspective", Intel Outdoor Light Scattering sample, GPU Pro 5,
  2014; code at https://github.com/GameTechDev/OutdoorLightScattering): a production implementation with a
  precomputed 4D scattering table, epipolar sampling, and a min/max shadow-map tree. The sample shows
  a speedup over naive full-screen marching (UNVERIFIED: the sample's README gives no numbers; the only measured comparison found is 1.25-1.8x for Baran's tree over epipolar; `storms/04-storm-rays.md` 2.4).
- Cost and complexity (our judgment, UNVERIFIED): five or more passes (epipolar line setup, sample refinement, 1D
  min/max build, slice marching, interpolation and unwarp), compute-shader heavy, and it needs a sun on screen
  (like Mitchell's method it is parameterized by the sun's screen position; the paper's remedy for an off-screen sun is
  to clip lines to the viewport boundary, which still works but complicates things).
- Why it is a poor fit for us:
  - Our "shadow map" is a 2D height-fixed texture, not a depth map. The expensive part epipolar sampling attacks
    (many shadow-map lookups per pixel against a large 2D map) does not exist here: a lookup is one cheap fetch.
  - The 1D min/max structure speeds up deep occluder volumes. A single thin slab gives binary-ish transmittance along
    a line, but with soft cloud density we need the integral, not just an inside/outside test.
  - Maintenance cost is high for a harness-driven, "flimsy is fine" project.
- Verdict: reject. Revisit only if per-pixel marching proves too slow at full-res over the ground.

## 4. Analytic tricks for a single cloud slab

Setup. The slab base is at altitude `Hb` (1.9 km), top at `Ht` (2.8 km). The sun direction is `s` (unit, pointing to
the sun) with `s.y > 0`. A point `P` in the air is lit by the sun only after sunlight crosses the slab. Because the
slab is thin and at a known height, the sun ray from `P` meets the slab's mid-plane `H` at
`P_xz + s.xz * (H - P.y) / s.y`.

1. VERIFIED (geometry): the sun visibility of an air point is a single 2D lookup, `V(P) = shadow(P)` (assuming
   `shadow()` already projects along the sun direction to the slab, which we should confirm in code). No volume is
   needed.
2. VERIFIED (geometry): in the sheared texture coordinate `u(t) = C_xz + s.xz*(H - C.y)/s.y + t*(d_xz - s.xz*d.y/s.y)`
   a view ray `C + t*d` is a straight line across the weather texture, and `V` is one fetch per step. Beams are
   therefore perspective-correct and slanted toward the sun automatically, unlike radial blur.
3. VERIFIED (geometry): only the part of the view ray below the slab top, `Ht`, can be shadowed by the slab. Above
   `Ht` the sun ray never meets the slab (sun is above the horizon), so `V=1`. For a camera below the slab, the segment
   to march is `t in [0, t_top]` with `t_top = (Ht - C.y) / d.y` when `d.y > 0`. Clamp `t_top` to the AP LUT's maximum
   range (so far we guess ~32-50 km, UNVERIFIED; read our LUT's max) because near-horizon rays are long.
   For rays that hit ground (`d.y <= 0` or fragment shading), the segment ends at the fragment.
4. Which part of the sky pixel gets beams. At a sunset the beams are lit slabs of air between cloud shadows. Rays that
   pass through the slab itself are cloud pixels (the cloud pass already shades them); rays that exit between clouds get
   the beam factor. The march is the same either way, only the cloud pass's own transmittance decides what you see.

### Combining with the AP LUT (the formula)

Hillaire's AP volume stores, per froxel (screen-aligned, depth slices), cumulative in-scattered luminance
`L_ap(d)` and transmittance `T(d)` along the ray, computed with an unshadowed sun.

- VERIFIED (algebra): the LUT's cumulative single-scattering luminance is a sum of per-segment increments, each already
  weighted by the transmittance from the camera and by density and phase:
  `L_ap(d_n) = sum_{i<n} dL_i`, with `dL_i = L_ap(d_{i+1}) - L_ap(d_i)`.
  If the sun visibility along segment `i` is `V_i`, the shadowed result is
  `L_beam(d_n) = sum_{i<n} V_i * dL_i`.
  Equivalently `L_beam = L_ap - sum (1 - V_i) dL_i`. The increments carry the density (exponential height falloff for
  Rayleigh and Mie) and phase function for free, which is exactly the "weighted by density and phase" correction.
- Single versus multiple scattering. UNVERIFIED but physically sensible: the LUT includes a multi-scattering term that
  is nearly isotropic and not strongly shadowed by a 1 km cloud gap. Apply `V` to the sun-direct single-scatter part
  only, and keep a floor, `V' = V + (1 - V) * k` with `k ~ 0.15-0.3` (the multiscatter share; tune by eye), so the shadow
  does not turn the air black. If we cannot separate the parts in the LUT, use `V'` on the whole increment.
- Sample positions: take `n` steps along the ray from 0 to `D` (the segment length). At step `i` use
  `t_i = D * (i + j) / n` with `j` the IGN jitter, fetch `V_i = shadow(C + t_i*d)`, and fetch
  `L_ap` at the slice depth for `t_i` and `t_{i+1}`, or reuse the previous step's fetch (one 3D LUT fetch per step).
- Fallback if the LUT split is awkward (cheaper, approximate): march only `V` and weight by a closed-form density
  integral. For exponential density `exp(-h/Hs)` the per-step weight is the integral of `exp(-h(t)/Hs)` over the step,
  computed analytically; multiply by `p(cos_theta)` (Mie HG with `g ~ 0.76-0.8`, SOURCE: Bruneton 2017 uses 0.8) and
  by transmittance. This duplicates LUT work, so prefer the increment method.

### How many samples?

VERIFIED (geometry) with UNVERIFIED thresholds. A beam is as wide as the gap in the cumulus, say 300-1000 m, seen at up
to 30 km. Spacing `D/n` must be below a fraction of the gap width to avoid missing beams entirely:

- 20 km ray, n=16 gives 1.25 km spacing, wider than most gaps. Jittering turns misses into noise, not into correct
  beams.
- Use non-uniform spacing: concentrate steps where the ray is in the sunlit-shadowed contrast, which in practice means
  denser steps near the camera (quadratic spacing `t = D*(i/n)^2`) because far haze is blurred by perspective anyway,
  and by AP transmittance (far samples contribute less after `T(d)` weighting).
- Filter the 2D shadow lookup by distance: sample the weather texture at a mip level (LOD) proportional to the step
  size projected into texture space (like a cone). This is the cheap analytic antialiasing for thin beams and is what
  beats noise when we cannot accumulate. UNVERIFIED but standard texture-filtering practice.
- Practical start: sky 12-16 steps, quadratic spacing, IGN jitter, LOD from step length. Ground 6-8 steps (shorter
  segments). Tune against a reference of 128 steps in the harness.

## 5. Recommendation

**Technique.** Per-pixel marching of the slab shadow along the view ray (section 4), combined with the AP LUT's
per-slice increments. No radial blur, no epipolar sampling.

**Where it runs.**

- Sky: inside the existing half-res cloud pass. After the cloud march we know the pixel's cloud transmittance
  `T_cloud`. For the sky behind clouds (`T_cloud > 0`), run the beam march on the clear-air segment below `Ht` and add
  `L_beam` (or equivalently replace the unshadowed AP in-scatter that the sky composite would otherwise add) to the
  background term before the `T_cloud` composite. One pass, no extra target.
- Ground: the per-material AP lookup currently reads `L_ap(depth)` once. Replace its in-scatter with `L_beam(depth)`
  using the same march with `n=6-8`. If the grass shader's overdraw makes per-fragment marching too costly
  (UNVERIFIED), build a small un-jittered froxel volume per frame (for example 160x90x32, one `shadow()` fetch per
  froxel plus the accumulation) holding the cumulative shadowed in-scatter, and sample it trilinearly in each
  material. It has no history, no jitter, and is smooth, but its beams are soft at 32 px per cell horizontally, which
  suits ground haze.

**Sample counts.** Sky 12-16 (quadratic spacing, IGN jitter, mip-filtered lookups). Ground 6-8 per fragment, or the
froxel option.

**Formula.** For each pixel with segment length `D`, per-step visibility `V_i = shadow(P_i)` (filtered), per-step LUT
increments `dL_i`, and a multi-scatter floor `k`:

```
V'_i   = V_i + (1 - V_i) * k
L_beam = sum_i V'_i * dL_i
```

Use `L_beam` in place of the unshadowed AP in-scatter. Transmittance `T(d)` is unchanged (the sun's shadow does not
change the extinction along the view ray).

**Expected cost at 5120x1440.** UNVERIFIED estimates for the RTX 5070 Ti:

- Sky, half-res (2560x720 = 1.84 Mpx), n=14, two fetches per step (weather plus LUT): about 52M fetches, roughly
  0.2-0.4 ms.
- Ground, full-res (7.37 Mpx), n=7: about 100M fetches before overdraw, roughly 0.4-0.8 ms. The froxel option costs
  about 0.05 ms to build plus one fetch per fragment.
- Total: about 0.6-1.2 ms of the 6.4 ms budget. Measure with the harness frame-time bridge before committing.

**Artifacts to watch (no TAA).**

1. Banding: with fixed steps and no jitter, beams show discrete stacked layers. Add IGN jitter.
2. Grain: jittered noise remains. Use a 2x2 or 4x4 depth-aware (for the ground) or plain (for the sky) blur on the
   half-res result, and mip-filter the weather lookup.
3. Thin-beam aliasing and missed beams: gaps narrower than the step spacing flicker as the camera moves. Mitigate with
   quadratic spacing, LOD filtering, and a lower bound on beam contrast so we do not chase sub-sample gaps.
4. Half-res seams at cloud edges: the sky beam term composited with the cloud transmittance can halo at silhouettes.
   Composite `L_beam` before multiplying by `T_cloud` and use the same upsample as the clouds.
5. Over-bright beams: `V=1` between clouds recovers the unshadowed LUT value, so beams are only as bright as the
   existing sky haze. Contrast comes from darkening the shadowed columns, not from adding light. If the result looks
   weak we raise the Mie aerosol density near the ground or the shadow contrast, not the march.
6. Phase: crepuscular rays show mostly near the sun (forward Mie). Check that the HG term in the LUT carries `g~0.8`.
7. Shadow-projection mismatch: if `shadow()` projects along the sun direction at slab mid-altitude, air points near the
   slab base or top see a small parallax error. Fine for 0.9 km thickness; revisit if beams detach from their clouds.

## Open questions for the build

- Does `shadow(worldPos)` already shear along the sun direction? (VERIFIED needs a code read.)
- Can the AP LUT's single-scatter and multi-scatter parts be read separately?
- What is the AP LUT's maximum range and slice distribution? This sets `D` for near-horizon sky pixels.
