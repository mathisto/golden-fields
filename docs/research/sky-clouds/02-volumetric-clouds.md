# Sky and clouds, lane 2: real-time volumetric clouds

Lane 2 of 4. Researched 2026-12-02.

Method: WebSearch plus WebFetch. The 2015 Horizon Zero Dawn slides (PDF) and the Oz paper (PDF) were opened and
read as text through the saved copies WebFetch produced. The Frostbite 2016 deck was read through its SlideShare
text (the EA PDF exceeded the fetch limit). Toft et al. was read on ar5iv. The 2017, 2022 and 2023 Nubis slide PDFs
were too large for the fetcher, so for those we only have the Guerrilla abstract pages; every claim from them is
marked ABSTRACT-ONLY. Anything marked UNVERIFIED is memory or inference, not something we opened. Section 3 is our
own design, derived from the sources, and is untested.

## 1. Top findings

1. **The proven density model is two noises plus per-type height gradients plus a weather map.** A 128^3 RGBA
   Perlin-Worley base (Perlin-Worley in R, three Worley octaves in GBA), a 32^3 Worley detail volume used only as
   erosion, and a 128^2 curl texture to distort the detail lookup. Cloud type and coverage come from a 2D weather
   map (R coverage, G precipitation, B type). Unique memory was about 20 MB. Source: Schneider 2015 (2.1).
2. **The lighting model is three cheap terms.** Beer transmittance toward the sun, a Henyey-Greenstein phase for the
   silver lining, and a "powder" term that darkens thin edges facing the sun. Powder is view dependent: it only
   shows when looking away from the sun. Schneider says he had not found "Beer's-Powder" in the literature, so
   it is an art approximation, not physics.
3. **Ray-march cost is dominated by empty space and light samples, so the tricks are all early-outs.** Cheap
   low-detail samples at long steps until the base shape is hit, one step back, then full samples; stop at alpha 1;
   fall back to cheap after several empty samples; 64 samples at zenith up to 128 at the horizon; six light samples
   in a cone, switched to the cheap density once alpha passes 0.3 (2x faster). The naive version cost about 20 ms.
4. **Guerrilla shipped with temporal reprojection, which we cannot use.** One pixel of each 4x4 block per frame at
   quarter resolution, reprojected from history: "10x faster or more", and why it fit in about 2 ms on a PS4. We
   forgo this, so the budget has to come from fewer steps, lower resolution and spatial filtering.
5. **Fewer steps plus analytical per-step integration plus jitter is the best published trick near our case.**
   Toft et al. cut 128 steps to 8, integrate transmittance analytically per step, and jitter the start: "1/16 the
   number of steps". Without TAA the jitter stays as noise, and on a GTX 1080 the jitter alone cost 2.3 ms to
   7.5 ms (cache misses). Their numbers are for half-res 1080p.
6. **Energy-conserving integration matters more than step count for low-step marches.** Frostbite's per-step
   `(S - S*exp(-sigma_t*D)) / sigma_t` stops thick media from over-attenuating at large steps and keeps brightness
   independent of step size. We should adopt it.
7. **Multiple scattering is cheap to fake with octaves.** Wrenninge, Kulla and Lundqvist sum N octaves, each
   scaling extinction by a, contribution by b and phase eccentricity by c, defaults N=8, a=b=c=1/2. Frostbite and
   Unreal use it with few octaves; Unreal's docs say a single octave suits games. It gives the soft, bright interior
   of thick cumulus and lifts the shadow side.
8. **Ground cloud shadows can come from a Beer shadow map, not from re-marching.** Unreal offers ray-marched shadows
   (sharp, short range) and cascaded Beer shadow maps (longer range, faster, less accurate), and recommends the
   maps for ground views. This maps onto our need: one small sun-space texture shared by clouds and terrain.
9. **Horizon handling is a spherical shell plus a type override in the distance.** Guerrilla marched a spherical
   atmosphere (clouds sink into the horizon), drew the volumetric layer between 1,500 and 4,000 m with a scrolling
   2D texture above, and from 15 km out biased weather toward about 50% cumulus so the horizon is never empty.
10. **Production budgets are 1 to 2 ms, but at low resolution and with history.** Frostbite: 0.835 ms at 720p and
    1.228 ms at 900p on Xbox One for hemisphere, main view and reflection, with the main view at half resolution
    and temporal reprojection. Guerrilla: under 2 ms on PS4. Neither is directly our 5120x1440.

## 2. Per source

### 2.1 Schneider and Vos, "The Real-time Volumetric Cloudscapes of Horizon Zero Dawn", SIGGRAPH 2015
URLs (both opened): https://www.guerrilla-games.com/read/the-real-time-volumetric-cloudscapes-of-horizon-zero-dawn
and the slide PDF https://advances.realtimerendering.com/s2015/The%20Real-time%20Volumetric%20Cloudscapes%20of%20Horizon%20-%20Zero%20Dawn%20-%20ARTR.pdf
Facts below are from the speaker notes.

- **Noise set.** 3D texture 1: 4 channels, 128^3, Perlin-Worley then three Worley frequencies, "the base shape".
  3D texture 2: 3 channels, 32^3, Worley at increasing frequency, the detail erosion. 2D texture: 3 channels,
  128^2 curl noise "to distort our cloud shapes". Perlin-Worley is Worley used to dilate Perlin, keeping Perlin's
  connectedness and gaining billows.
- **Sampler recipe.** Base noise times a height signal, times coverage, reduce density at cloud bottoms (so bases
  are wispy), then erode with the detail noise, distorted by curl. Inverted Worley at the base gives wisps.
- **Height gradients.** Three math presets for the low-altitude types, blended per sample by the weather map's type
  channel, instead of one gradient. Coverage is a 0..1 value per sample.
- **Weather.** Red coverage, green precipitation, blue type. Precipitation pushes toward cumulonimbus at 70%
  coverage and darkens rain clouds through extra absorption.
- **Layers.** Volumetric strato-class between 1,500 and 4,000 m; alto and cirro above 4,000 m as tiling, scrolling
  2D textures at different speeds and directions, composited after the march. Clouds drawn within 35 km.
- **March.** Cheap-then-full sampling with a step back; 64 to 128 potential samples; exit at alpha 1; six cone
  light samples with the last placed far away to catch distant-cloud shadow.
- **Lighting.** Beer, Henyey-Greenstein, powder; ambient sky contribution increases over height; atmosphere
  occludes clouds with depth.
- **Cost.** About 20 ms naive; about 2 ms with the quarter-res 1-of-16 temporal scheme and half-res filtered
  upscale, captured on a PlayStation 4.
- **For us.** Keep the two-tier sampler and the cheap-light-sample trick. Drop the temporal part. We generate the
  3D noise textures on the GPU at startup instead of baking them in Houdini.

### 2.2 Schneider, "Nubis: Authoring Realtime Volumetric Cloudscapes with the Decima Engine", 2017
URL: https://www.guerrilla-games.com/read/nubis-authoring-real-time-volumetric-cloudscapes-with-the-decima-engine
(opened; slide PDF too large). ABSTRACT-ONLY.

- Extends the 2015 prototype to regional authoring, animation and transitions, atmosphere integration, a revised
  lighting model and weather simulation; offers a Nubis Noise Generator download (we did not download it).
  Extra optimization was needed "to pay for these new features". Slide details are UNVERIFIED.

### 2.3 Schneider, "Nubis, Evolved", SIGGRAPH 2022
URL: https://www.guerrilla-games.com/read/nubis-evolved (opened). ABSTRACT-ONLY.

- New modeling and rendering for close-up and flythrough clouds, mitigation of temporal artifacts in fast-moving
  clouds, and a near-zero-cost internal lighting effect. Targets detailed results at 1080p "without the use of
  temporal upscaling." No ms on the page. It is the closest published match to our no-temporal constraint, but we
  could not read how they did it.

### 2.4 Schneider, "Nubis Cubed", Advances 2023
URL: https://www.guerrilla-games.com/read/nubis-cubed (opened). ABSTRACT-ONLY.

- Voxel clouds built in under six months; compressed signed distance fields to accelerate marching; fluid-simulation
  modeling; up-rez of dense voxel data; accelerated light sampling; new approximations for dark edges and inner
  glow; explains why they left the 2.5D approach of 2015 and 2017.
- **For us.** For a ground-level prairie sky the 2.5D model is still the right weight class. Voxels suit flying
  through clouds; we should not adopt them. Slides (fetch failed on size):
  https://advances.realtimerendering.com/s2023/Nubis%20Cubed%20(Advances%202023).pdf

### 2.5 Hillaire, "Physically Based Sky, Atmosphere and Cloud Rendering in Frostbite", SIGGRAPH 2016
URL: https://www.slideshare.net/DICEStudio/physically-based-sky-atmosphere-and-cloud-rendering-in-frostbite
(opened, slide text). EA's page https://www.ea.com/frostbite/news/physically-based-sky-atmosphere-and-cloud-rendering
was listed by search but not opened; the EA PDF at media.contentapi.ea.com exceeded the fetch limit.

- **Integration.** Naive `S * T` accumulation "over-attenuates dark media"; analytic per-step integration is
  energy conserving. Credited to Hillaire 2015.
- **Phase.** Two-lobe Henyey-Greenstein, defaults g0 = 0.8, g1 = -0.5, weight 0.5; back scattering stays weak
  without multiple scattering.
- **Multiple scattering.** Several octaves, each with a more diffuse phase and lower density, after Wrenninge. No
  octave count in the slide text we read.
- **Ambient.** Sky only (no sun disk) in a 64x64 buffer, uniform-phase average (1/4pi); ignores self-occlusion.
- **Aerial perspective link.** Hemisphere sampling of the clouds around the camera feeds the aerial perspective,
  so heavy cover dims sun and sky in the haze. Height fog sampled at the horizon to avoid seams.
- **Perf (Xbox One).** Hemisphere sampling 0.090 ms; main view 0.720 ms (720p) or 1.090 ms (900p), half-res with
  temporal reprojection; planar reflection 0.035 or 0.048 ms; total 0.835 or 1.228 ms. Main view at 640x360.

### 2.6 Wrenninge, Kulla, Lundqvist, "Oz: The Great and Volumetric" (multiple scattering), SIGGRAPH 2013 Talks
URL: https://fpsunflower.github.io/ckulla/data/oz_volumes.pdf (opened as text); archive entry
https://history.siggraph.org/learning/art-directable-multiple-volumetric-scattering-by-wrenninge

- N octaves, attenuation a, contribution b, eccentricity attenuation c; "Defaults of N = 8 and a = b = c = 1/2
  are a good starting point." Built for high-albedo media (fog, steam, clouds), inspired by Bouthors 2011
  (multiple shadow maps per scattering order). Using N = 2 to 3 in real time is our inference.

### 2.7 Toft, Bowles and Zimmermann, "Optimisations for Real-Time Volumetric Cloudscapes", 2016
URL: https://ar5iv.labs.arxiv.org/html/1609.05344 (opened).

- 8 steps instead of 128 with analytical transmittance, a random per-pixel start offset (trades banding for noise),
  then Playdead TAA on the low-res buffer. GTX 1080, 1920x1080, median of five timings: full res 128 steps
  297.7 ms; half 128 steps 128.0 ms; half 8 steps 2.3 ms; half 8 steps + jitter 7.5 ms; same plus TAA 7.5 ms;
  quarter 8 steps + jitter + TAA 2.4 ms.
- **Lesson.** The jitter penalty (about 3x) is texture-cache incoherence. A fixed blue-noise tile has the same
  incoherence, so jitter amplitude is a design lever (section 3, step 7).

### 2.8 Unreal Engine volumetric clouds (documentation)
URL: https://dev.epicgames.com/documentation/en-us/unreal-engine/volumetric-cloud-component-in-unreal-engine
(opened). A production-engine cross-check.

- Ray-marched material-driven density; shadows either ray marched or cascaded Beer shadow maps (recommended for
  ground views); cloud shadow on the scene and light shafts via a shadow map with an extent limit; tracing at
  quarter or half resolution with reconstruction to full; one multiple-scattering octave for games; "Conservative
  Density" skips material evaluation in empty regions; ground contribution lights cloud bottoms.

## 3. Recipe for deterministic clouds in our budget

Everything here is our proposal, not a tested result. Numbers are targets to measure, not predictions.

**Pixel count.** 5120x1440 is 7.37 Mpx. Half resolution per axis is 1.84 Mpx, quarter is 0.46 Mpx. Toft's half-res
1080p is 1.04 Mpx, so our half-res is about 1.8x theirs. How much faster a 5070 Ti is than a GTX 1080 we have not
measured (UNVERIFIED), so Toft's 2.3 ms for 8 steps is an order-of-magnitude anchor only. With 1.5 ms for sky plus
clouds, aim the cloud march at about 1.0 ms and measure before tuning.

1. **Layer model (2.5D).** One slab, base about 1.5 km, top about 3 km, on a curved shell so distant clouds sink at
   the horizon (Schneider 2015). Cirrus is a 2D scrolling layer from another lane, not marched.
2. **Density.** Generate the 128^3 Perlin-Worley and 32^3 Worley volumes on the GPU at startup with a compute pass
   (deterministic: integer-hash noise, no timers). The weather map is a 2D field built in code from low-frequency
   noise, with coverage tuned to the reference photos (fair weather: scattered, not overcast). Wind scrolls the
   weather map and offsets the 3D lookups; the same vector drives the grass.
3. **Prairie cumulus shape** (see 3.1): a hard-ish flat base, rounded top, discrete cells with clear gaps.
4. **March.** Cheap pass with base noise only; switch to detail erosion when density is nonzero; step back once; exit
   at alpha about 0.98. Target 24 to 32 primary steps (Guerrilla needed 64 to 128 but had history), with step
   length growing with distance. Use Frostbite's analytic per-step integration so fewer steps do not shift
   brightness.
5. **Light samples.** Three to four toward the sun (Guerrilla used six), the last one long for distant-cloud shadow,
   switching to base-noise-only density past alpha 0.3 (Guerrilla's 2x trick). Powder from the cumulative
   extinction; two-lobe HG with the Frostbite defaults; one or two Wrenninge octaves with a = b = c = 1/2.
6. **Ambient.** Frostbite-style sky ambient (a small buffer or an analytic hemisphere term from the sky lane),
   increasing with height in the cloud, plus a warm underside tint at sunset from the low-sun light reaching the
   base.
7. **Determinism and noise.** Per-pixel start offset from a fixed blue-noise (or interleaved-gradient) tile. Shots
   are single frames, so the residual is handled spatially. Options, cheapest first:
   (a) march at half resolution with the offset, then a depth-aware 3x3 or 5x5 bilateral blur on the cloud buffer,
   weighting by stored cloud front distance (clouds sit in one distance band, so the weight is simple);
   (b) lower the jitter amplitude to a fraction of one step so the noise is small and caches stay coherent (our
   idea; tune against Toft's 3x penalty);
   (c) full resolution at the horizon only if the bilateral upsample shows seams.
   Output must be bit-stable: integer hashes, a fixed tile, no frame counter in the shader.
8. **Ground shadows.** Replace the 2D field's shadow with a Beer shadow map: a 512^2 to 1024^2 sun-space texture
   over the visible ground, marching only the cloud slab along the sun direction (4 to 6 steps per texel), storing
   transmittance. Terrain and grass sample it. Rebuild only when sun, wind offset or coverage changes, which is
   deterministic by construction. Follows Unreal's Beer shadow map approach (2.8).
9. **Cost controls from day one.** Skip empty rays from a coarse coverage mip (most of a fair-weather sky is
   empty); resolution scale (1, 0.5, 0.25); step-count scale; light-sample scale. Expose each through
   `window.fields` so the harness can sweep them and read frame time.
10. **Godot port.** Keep the sampler a pure function of (world position, wind time, weather map). Noise and
    weather map generation as compute passes. Godot's route is likely a compositor effect or sky shader
    (UNVERIFIED, not researched in this lane).

### 3.1 Prairie cumulus: how the shapes should read
From Schneider 2015: billows are "packed, sometimes taking on a cauliflower shape", with round tops and wispy
bottoms, and dense regions round off as they rise. The rest is our reading, to check against the reference
photos, not sourced:

- Flat, sharp base at one altitude (the condensation level): density ramps from zero to full over about 5 to 10%
  of the layer thickness, so the underside is flat and dark.
- Cauliflower tops: base noise biased toward Worley billow cells, with coverage eroding low-density margins so
  gaps between clouds are clear sky. Cloud width about two to four times its height; spacing a few times width.
- Threshold the coverage map with a steep remap (not a soft blur) so clouds read as discrete cells.
- Detail erosion strongest at margins: ragged edges and a fine silver lining.
- Wispy bottoms (Schneider) read as stratocumulus; for fair-weather cumulus keep the base crisp.

## 4. Open questions

1. **How did Nubis, Evolved (2022) mitigate temporal artifacts without temporal upscaling?** We read only the
   abstract. The slide PDF, https://advances.realtimerendering.com/s2022/SIGGRAPH2022-Advances-NubisEvolved-NoVideos.pdf,
   exceeds the fetcher limit. Reading it needs a local download, which we did not do (no binary downloads). Matt
   could allow a one-time fetch if the answer is worth it.
2. **Real cost at 5120x1440 on a 5070 Ti.** No published numbers for this hardware. Measure with the harness:
   8, 16, 32 steps at half resolution with a blue-noise tile, bilateral blur on and off.
3. **Is a bilateral blur enough to hide blue-noise grain without history?** Our searches found no source on
   cloud bilateral upsampling without temporal data. One forum post mentions a Kawase blur on jittered samples
   (https://discourse.threejs.org/t/efficient-volumetric-clouds/66067, search snippet only, UNVERIFIED).
4. **Beer shadow map format.** Unreal documents the feature, not its layout. Our transmittance-only proposal is
   untested; compare against the current 2D field's shadow for parity.
5. **Octave count and phase weights for our look.** Wrenninge N = 8 is film; Unreal says one octave for games;
   Frostbite's count was not in the text we read. Pick by eye against the sunset photos.
6. **Curvature in a 1.5 to 3 km slab.** Schneider shrank the planet radius to force scale. We have not decided
   whether to curve the slab or only fade with distance; the sky lane may fix the global radius.
7. **three.js r187 WebGPU.** Support for 3D storage textures and compute-generated noise was not checked here;
   the plan assumes it works (UNVERIFIED).
8. **Cirrus and high layers** are left to another lane, following Guerrilla's 2D split above 4 km.
