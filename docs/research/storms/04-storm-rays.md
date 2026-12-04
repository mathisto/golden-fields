# Rays through distant thunderstorms: appearance, technique, integration

Research lane, 2026-12-04. Reads: `rays/SYNTHESIS.md`, `rays/01-03`, `storms/SYNTHESIS.md`, and `src/clouds.js`
(`shaftLoss`, `shadowAt`, `volExt`, `volAt`, `stormEnv`, `sunTau`, `stormMarch`, the extinction volume). Nothing
was run or edited in `src/`.

Labels: no tag = read on the page named. **DERIVED** = our geometry or arithmetic, checkable. **ESTIMATE** = our
number, to measure. **From memory, unverified** = not re-read this session. Sources are linked where the claim is
made; where a page was a summary from a search or a page summarizer rather than raw text, we say so.

## TL;DR

1. **Appearance.** Beams from a cumulonimbus are shadows of its towers, gaps and anvil edge on hazy sunlit air, seen
   fanning toward the sun (sun behind or beside the storm) or converging on the antisolar point (shadow seen from the
   far side). They want a low sun, but a storm 12 km tall throws a shadow 137 km long at a 5 deg sun and 21 km at
   30 deg (DERIVED), so the useful range for storms is roughly sun at -3 deg (tops still lit) to 30 deg, wider than the
   slab's 3-30. No source gives measured contrast; every number we have is an estimate.
2. **Technique.** For a cloud-shadowed atmosphere, the literature agrees on what does not work and what does.
   Epipolar sampling, 1D min-max trees and shadow volumes need a homogeneous medium and sharp opaque occluders;
   Hillaire's own sky paper says clouds' soft shadows "must" be ray marched. Frostbite's cloud course lists
   cloud-shadowed aerial perspective as unsolved future work and suggests a camera-wrapped froxel or a special
   frustum shadow projection. Unreal and the three.js `three-clouds` library both pair a sun-view shadow map of the
   clouds (a "Beer shadow map") with a per-sample march along the view ray. That is our design too.
3. **Design.** Bake, once per bake and on sun drift, a small sun-aligned 2D map of each storm's optical depth
   (ESTIMATE: 512x256 texels of RGBA16F, 0.05-0.3 ms, 2 MB for both storms) by marching the extinction volume
   we already build. In the half-resolution cloud pass, clip each view ray to the map's shadow prism, take 32
   stratified samples inside the clip with one map tap and one aerial-LUT tap each, and subtract
   `rays * s_slab * (1 - s_storm) * dA` next to `shaftLoss`. That replaces the `shade`/`segIn` hack in
   `stormMarch`. The same map gives the storm's shadow on the ground in `shadowAt` (one tap) and feeds the ground
   froxel later.
4. **Errors in `02-techniques.md`** (section 2.4 below): the Frostbite froxel size, two Unreal setting names, the
   Hillaire 2020 sky-view size, and the Yusov speedup were wrong or unverified; the epipolar rejection is right and
   now has a stronger reason.

---

## 1. Appearance

### 1.1 What the rays are, and what a storm adds

- Crepuscular rays are parallel columns of sunlit hazy air between shadow columns cast by cloud (or terrain). The
  convergence on the sun is perspective, as with road edges; the shadows are really parallel and point downward
  ([atoptics, crepuscular rays](https://atoptics.co.uk/blog/crepuscular-rays/),
  [atoptics, cloud shadows](https://www.atoptics.co.uk/fz68.htm)).
- The WMO Cloud Atlas ties the name to shadow bands and light beams diverging from a sun hidden behind cloud, usually
  cumulus or cumulonimbus, with the shadows dark bluish and the beams pale blue or whitish under twilight light; the
  shadow-casting clouds can sit at or below the horizon, and the bands can cross the sky and reappear at the
  antisolar point ([WMO](https://cloudatlas.wmo.int/en/crepuscular-rays.html)).
- Visibility needs particles to scatter: dust, aerosols, droplets, air molecules
  ([atoptics blog](https://atoptics.co.uk/blog/crepuscular-rays/)). Thick cloud blocks light, thin cloud makes
  rays more pronounced (same page).
- The one field study: daily sunset observations in central Oklahoma, summer 2006, tested on 2008. Most intense rays
  came from towering cumulus and cumulonimbus to the west after hot, light-wind days; a few came from terrain east
  of the Rockies ([Van Den Broeke, Beasley and Richman 2010, MWR, abstract](https://digitalcommons.unl.edu/geosciencefacpub/303)).
  Secondary reporting (not the paper, which returned HTTP 403 to us): rays most frequent when visibility is high,
  best prediction equation explained about 28 percent of variance, thick haze fills the shadows and washes the effect
  out ([Fstoppers](https://fstoppers.com/landscapes/crepuscular-rays-why-these-beautiful-beams-happen-and-how-be-standing-there-904323)).

### 1.2 Sun elevation

- Best near sunrise and sunset, where shadows are longest and contrast highest
  ([atoptics cloud shadows](https://www.atoptics.co.uk/fz68.htm), [Wikipedia](https://en.wikipedia.org/wiki/Crepuscular_rays),
  the latter via a page summary). No page we read gives a hard limit. Anticrepuscular rays can be seen with the sun
  "comparatively high" ([atoptics fz961](https://atoptics.co.uk/fz961.htm)).
- **DERIVED for our storms.** A shadow caster of height H reaches H / tan(e) along the ground:

  | Sun e | 1 | 2 | 3 | 5 | 10 | 20 | 30 |
  |---|---|---|---|---|---|---|---|
  | tower top, 12 km | 687 km | 344 | 229 | 137 | 68 | 33 | 21 |
  | anvil underside, 9 km | 516 | 258 | 172 | 103 | 51 | 25 | 16 |
  | cumulus slab top, 2.8 km (fair weather) | 160 | 80 | 53 | 32 | 16 | 8 | 5 |

  (flat ground; Earth's curvature shortens these slightly). At a storm distance of 30-100 km the storm's shadow
  reaches the viewer for any sun below about 7-22 deg when the sun is behind the storm. That is why storms, unlike
  the 2.8 km slab, give long coherent corridors well above the slab's 3-30 deg window.
- The storm top stays lit after the ground goes dark: the horizon dip at 12 km is sqrt(2H/R) = 3.5 deg (DERIVED,
  R = 6371 km), matching our storm notes (tops leave the Earth's shadow about 3 deg after sunset,
  `storms/SYNTHESIS.md` third pass). So storm beams exist for sun elevations down to about -3 deg, while the slab
  rays gate off below 3 deg.

### 1.3 Geometry relative to the sun, with photos

- **Sun behind the storm (crepuscular).** Beams fan from the sun's position and radiate through the sky around the
  tower. Photos: Wokingham, England, 17 July 2013, 17:27, looking west, cumulus congestus with cumulonimbus
  forming, sun hidden behind the cloud
  ([WMO image 4071](https://cloudatlas.wmo.int/en/imgviewer-4071.txt)); Yuen Long, Hong Kong, 17 June 2015, 19:06,
  cumulus congestus with a pileus cap, sun hidden behind the cloud
  ([WMO image 4904](https://cloudatlas.wmo.int/en/imgviewer-4904.txt)). Both are the closest ground photos we found
  to "sun behind a tower"; neither is a full cumulonimbus, and neither page states the sun elevation.
- **Sun beside or at a low angle to an anvil/tower line.** From orbit at sunset, cumulonimbus towers over southern
  Asia (16 Sept 2023, ISS069-E-88621) cast shadows, and shafts through the gaps between them partly light the shadowed
  areas ([NASA Earth Observatory](https://science.nasa.gov/earth/earth-observatory/crepuscular-rays-and-cumulonimbus-clouds-153537/)).
  Over the Arabian Peninsula (19 July 2020) anvil-topped clouds cast long shadows, with bright column-like streaks
  behind them radiating away from the sun, made visible by suspended dust
  ([NASA Earth Observatory](https://science.nasa.gov/earth/earth-observatory/crepuscular-rays-and-light-scattering-150090/)).
  A related NASA note says an orbital view shows far greater ray lengths than a ground observer sees (same pages, via
  a search summary).
- **Each peak throws its own column.** Leo Van Hoyweghen's photo in Belgium shows individual shadow columns from each
  cumulus peak in moist air, all parallel and pointing downward
  ([atoptics](https://www.atoptics.co.uk/fz68.htm)). For us this is the "beams fanning from behind a tower" look:
  each turret of the flanking line and each gap between towers is one column.
- **Anvil edge versus tower gaps.** No source separates them. Our reading (inference, not sourced): the anvil's edge
  is a single long sharp step in the sun-plane optical depth, so it makes one wide, hard-edged corridor boundary
  falling from the anvil's rim; towers and their gaps make several narrower columns. A distant anvil is listed as a
  usable shadow edge by [Fstoppers](https://fstoppers.com/landscapes/crepuscular-rays-why-these-beautiful-beams-happen-and-how-be-standing-there-904323),
  and NASA's captions above call out anvils casting long shadows.
- **Anticrepuscular, opposite the sun.** Dark streaks and bright bands cross the sky away from the sun and converge on
  the antisolar point below the horizon. Placitas, New Mexico, 16 Sept 2013, 19:17, looking east at clouds at or below
  the horizon ([WMO image 3974](https://cloudatlas.wmo.int/en/imgviewer-3974.txt)); south of Taos, New Mexico, rays
  and cloud shadows across the eastern sky with the sun low in the west
  ([atoptics fz654](https://atoptics.co.uk/fz654.htm)); a desert photo in Imperial County, California, with the sun
  comparatively high ([atoptics OPOD](https://atoptics.co.uk/blog/anticrepuscular-antisolar-rays-opod/)). A single
  thunderstorm near Lake Cumberland, Kentucky, caused an anticrepuscular ray at sunrise, seen from Scottsville
  ([NWS Louisville](https://www.weather.gov/lmk/AntiCrepuscularRaysThisMorning), via a page summary).
  They look fainter than rays near the sun because backscatter is weaker than forward scatter
  ([Wikipedia](https://en.wikipedia.org/wiki/Anticrepuscular_rays), via a search summary); they darken toward the
  antisolar point because the view runs along the shadowed corridors
  ([atoptics fz654](https://atoptics.co.uk/fz654.htm)).
- **What our scene does with this (DERIVED).** A tower of radius 6-10 km at 50 km subtends about +-9 deg; a 12 km top
  stands 13.5 deg up. A 1-2 km gap between towers at 50 km is a 1.1-2.3 deg beam; at 100 km, 0.6-1.1 deg. A beam at
  5120 px over about 90 deg is therefore tens of pixels wide. The sun's disk (0.53 deg) gives a penumbra of about
  0.0093 x distance: 465 m at 50 km, 930 m at 100 km, about the size of our 450 m voxels.

### 1.4 Color, extent, contrast

- **Color.** At twilight the shadow columns read dark bluish and the beams pale blue or whitish (WMO, above); at a very
  low sun rays often look orange or red because the light crosses far more air (Wikipedia, via a summary: about 40 times
  midday). The NASA 2020 caption gives the same Rayleigh explanation for the golden hues. Our LUT already carries the
  sun's reddening in the lit increments, so a subtraction from the lit in-scatter gives warm beams and bluish shadows
  for free.
- **Extent.** Rays can cross the whole sky and continue to the antisolar point (WMO, atoptics). Quantified only by
  our shadow-length table above.
- **Contrast.** We found no measured luminance contrast (the earlier lane 1 also found none). Treat
  `01-appearance.md`'s 10-30 percent within 20 deg of the sun and 2-8 percent elsewhere as ESTIMATE. A storm's
  optical depth along the sun ray is in the hundreds (our extinction is 0.03 /m in the towers, 0.01 in the anvil,
  `stormDensity`), so the shadow is effectively opaque to direct sun; real storm shadows are dark but not black
  because of diffusion through the cloud and skylight, which is what `rays` and a floor (below) stand in for.

---

## 2. Technique

### 2.1 Methods and what each costs, from the sources

| Method | Needs | Cost in its source | Fit for us |
|---|---|---|---|
| Radial blur post-process, GPU Gems 3 ch. 13 | sun on screen, an occlusion mask | no timing given; its shader takes N samples per pixel along the line to the sun; it flickers when occluders cross the screen edge and needs a guard band or fade as the sun goes perpendicular to the view ([NVIDIA](https://developer.nvidia.com/gpugems/gpugems3/part-ii-light-and-shadows/chapter-13-volumetric-light-scattering-post-process)) | no: beams radial from the screen sun, nothing over the ground |
| Epipolar sampling, Engelhardt and Dachsbacher 2010 | homogeneous medium, depth discontinuities, a shadow map | scattering 27 and 42 ms on its two scenes (a 2010 GPU), per the later erratum in [Baran et al.](https://groups.csail.mit.edu/graphics/volumeshadows/) | no (2.3) |
| 1D min-max mipmaps, Chen et al. 2011 | epipolar rectification of a shadow map; pixel shaders only | complex scenes at 55 FPS on 2011 hardware ([project page](https://groups.csail.mit.edu/graphics/mmvs/)); abstract at [Dartmouth](https://cs.dartmouth.edu/wjarosz/publications/chen11realtime.html) | idea useful (3.4), method no |
| Hierarchical partial-sum trees, Baran et al. 2010 | single-scattering homogeneous media | 17-120x over ray marching on a CPU; 1.25-1.8x over epipolar on a GPU after the erratum ([MIT](https://groups.csail.mit.edu/graphics/volumeshadows/)) | no |
| Froxel volumetric fog, Frostbite 2015 | 3D frustum grid, shadow maps, temporal reprojection | PS4, 900p, 64 slices: 2.95 ms with 8x8 tiles, 0.83 ms with 16x16; of the 8x8 total, about 0.5 ms is sun scattering ([slides](https://www.slideshare.net/DICEStudio/physically-based-and-unified-volumetric-rendering-in-frostbite)) | for the ground later (3.6) |
| Froxel fog, Wronski AC4 2014 | same | 160x90x64 or 160x90x128 grid; about 1.1 ms in total, 0.43 ms of it building density and lighting; 1.6 ms at double resolution; range only 50-128 m ([deck text](https://www.advances.realtimerendering.com/s2014/wronski/bwronski_volumetric_fog_siggraph2014.pdf), platform not stated in the text we extracted) | scale is wrong for km-range |
| Bruneton `shadow_length` | one analytic shadowed interval per view ray | none given | no: many intervals along our rays ([functions](https://ebruneton.github.io/precomputed_atmospheric_scattering/atmosphere/functions.glsl.html)) |
| Frostbite cloud shadow on the world | 2D transmittance texture projected on a flat world around the camera | in [Hillaire 2016](https://media.contentapi.ea.com/content/dam/eacom/frostbite/files/s2016_pbs_frostbite_sky_clouds.pdf) section 5.9; clouds 0.91 ms at 720p, 1.60 ms at 1080p, Xbox One (5.10) | the ground shadow part of 3.6 |
| Unreal cloud shafts | a sun-view cloud shadow map, per-sample march in the atmosphere | no timings; shaft quality is set by "Cloud Shadow Map Resolution Scale"; two modes, ray-marched or Beer shadow maps, the latter faster, with distance reach, less accurate ([Epic docs](https://dev.epicgames.com/documentation/en-us/unreal-engine/volumetric-cloud-component-in-unreal-engine)) | the same shape as our design |
| three.js `three-clouds` | sun-view Beer shadow map plus extra ray marching for shafts | shafts "computationally expensive" and off in its Low and Medium presets; its map marches up to 50 iterations at 100-1000 m steps; a 500-iteration shadow-length pass (50 m minimum step, up to 200 km); GLSL, not TSL or WebGPU yet ([README](https://cdn.jsdelivr.net/npm/@takram/three-clouds@0.7.4/README.md)) | closest open implementation; confirms the cost is high when marched per pixel |
| Deep shadow maps, Lokovic and Veach 2000 | per-pixel visibility as a function of depth | none for real time | the general form of our map (2.2) ([abstract](https://graphics.stanford.edu/papers/deepshadows/), via a search summary) |

### 2.2 The three forms of a cloud shadow map, and which one our case wants

- **Frostbite's** is a 2D transmittance texture projected onto a flat world, applied to surfaces (Hillaire 2016, 5.9).
  Good for ground; it carries no depth, so it cannot say whether an air point sits in front of or behind the cloud.
- **A Beer shadow map** (Unreal, `three-clouds`): a sun-view orthographic pass ray-marches the clouds and stores what
  is needed to rebuild the optical depth at any depth along the sun ray
  ([three-clouds](https://cdn.jsdelivr.net/npm/@takram/three-clouds@0.7.4/README.md), [Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/volumetric-cloud-component-in-unreal-engine)).
  Its channel layout (front depth, mean extinction, max optical depth) is from memory, unverified; neither page
  documents it.
- **A deep shadow map** keeps visibility as a function of depth per texel (Lokovic and Veach 2000, above). A 3D
  sun-aligned transmittance volume is its real-time cousin; heavier, exact in cavities.
- Our case: the medium is a few thousand voxels across, almost opaque (tau in the hundreds along the sun ray), the
  shadowed air is on the far side of the storm in sun space, and we want depth awareness only to stop air sunward
  of the storm being shaded. A 4-channel 2D Beer-style map covers that; a 3D volume is the upgrade if holes
  under the anvil look wrong.

### 2.3 Why we do not use epipolar sampling here, and the stronger reason

The earlier lane rejected it for our setup (no sun on screen, cheap lookups). Hillaire's EGSR 2020 paper adds the
reason that matters most: epipolar sampling cannot be used because the atmosphere is not a homogeneous medium, shadow
volumes cannot be used because the LUTs do not allow the integral over view-ray paths, and neither can represent soft
shadows from clouds, so "we must ray march", with per-ray jitter and reprojection to combine frames
([Hillaire 2020, the discussion before its conclusion](https://sebh.github.io/publications/egsr2020.pdf)). We have no reprojection (no history),
so jitter becomes grain; section 3.4 spends samples where the shadow is instead.

Frostbite's cloud course, section 6.1, lists "aerial perspective sun volumetric shadow from clouds" as unsolved:
earlier methods covered opaque geometry only, and it suggests a camera-wrapped froxel volume or a special shadow
projection mapped on the frustum
([Hillaire 2016](https://media.contentapi.ea.com/content/dam/eacom/frostbite/files/s2016_pbs_frostbite_sky_clouds.pdf)).
So there is no off-the-shelf recipe; ours is a combination of what Unreal and the open library do.

### 2.4 Claims in `02-techniques.md` checked

| Claim there | Result |
|---|---|
| Hillaire, Frostbite 2015: froxel "160x90x64 at 1080p, 8x8 pixel tiles" | **Wrong.** The deck's default is 8x8 pixel tiles and 64 depth slices (timed at 900p on PS4); at 1080p that is 240x135x64. 160x90x64 is Wronski's AC4 grid, chosen so the texel count equals 720p ([Frostbite slides](https://www.slideshare.net/DICEStudio/physically-based-and-unified-volumetric-rendering-in-frostbite), [Wronski](https://www.advances.realtimerendering.com/s2014/wronski/bwronski_volumetric_fog_siggraph2014.pdf)). Wronski's range is 50-128 m. |
| Frostbite and Wronski rely on temporal accumulation | Frostbite: confirmed (Halton jitter, previous frame reprojected and blended at about 5 percent). Wronski: jitter plus reprojection is presented as the fix for edge aliasing; his base 1.1 ms number is a one-sample solve. |
| Hillaire 2020 sizes "transmittance 256x64, multi-scatter 32x32, sky-view 192x108, AP 32x32x32" | Transmittance 256x64 and AP 32x32 with 32 slices over 32 km confirmed; the paper's Table 2 lists the sky-view at 200x100 (192x108 is from memory, unverified, possibly the Unreal default); multi-scatter 32x32 not re-checked ([paper](https://sebh.github.io/publications/egsr2020.pdf)). Our own LUT (32x64x32, 40 km) differs, fine. |
| Unreal settings "Cloud Shadow on Atmosphere Strength" and "Cloud Shadow Exponent" | The docs page names "Cast Cloud Shadows", "Cast Shadows on Atmosphere", "Cloud Shadow Map Resolution Scale", "Cloud Shadow Extent", "Cloud Shadow Ray Sample Count Scale", and two shadow modes (ray marched, Beer). The docs page has no "...on Atmosphere Strength" or "Exponent"; a forum thread does name a Cloud Shadow On Atmosphere Strength ([thread](https://forums.unrealengine.com/t/cloud-shadows-artifact-sky-atmosphere/2666618), via a search summary). "Exponent" unverified. |
| Bruneton `shadow_length` | Confirmed: it is the shadowed length of the view ray, used to subtract the scattering over that length (Eq. 18 of the 2008 paper) ([functions](https://ebruneton.github.io/precomputed_atmospheric_scattering/atmosphere/functions.glsl.html)). That the demo derives it from a sphere's shadow volume is from memory, unverified. |
| Mitchell: "100 samples per pixel" | Not confirmed; the page's summary gives no value. Limitations (guard band, fading, flicker at screen edge) confirmed. |
| Yusov/Intel sample "roughly 3x speedup" | **Unverified.** The sample's README gives no numbers ([repo](https://github.com/GameTechDev/OutdoorLightScattering)). The only measured comparison we found: 1.25-1.8x for Baran's tree over epipolar on its scenes. |
| Jimenez IGN formula | The constants match several secondary implementations; the slides were not opened ([demofox](https://blog.demofox.org/2022/01/01/interleaved-gradient-noise-a-different-kind-of-low-discrepancy-sequence/), via a search summary). IGN is designed for TAA; the repo already tried it and dropped it for diagonal lines (`03-integration.md` section 4). |
| Epipolar needs a sun on screen; the paper clips lines to the viewport | Not re-read (the paper's PDF host returned HTML). Keep as from memory, unverified; our reason in 2.3 does not depend on it. |
| Horizon Zero Dawn rays "mostly a screen-space post effect" | Unchecked; we found no Nubis text on shafts (the 2022 deck download was truncated). Drop it as a source. |
| `storms/SYNTHESIS.md` "Frostbite (Hillaire 2016): the medium voxelized once" | The voxelized medium and volumetric shadow maps are the **2015** talk (SIGGRAPH 2015); the 2016 talk is sky, atmosphere and clouds ([search listing](https://www.frostbite.com/2015/08/physically-based-unified-volumetric-rendering-in-frostbite/)). |
| Section 4 formula `L_beam = sum V_i dL_i`, `V' = V + (1 - V) k` | Algebra holds; `shaftLoss` already implements it with `k = 1 - rays`. |

---

## 3. Integration design

### 3.1 The problem in our terms

Today `shaftLoss` marches 24 steps from the camera to the slab's base (at most 39 km) and subtracts
`rays * sum (1 - shadowAt(P_i)) * dA_i`, where `dA_i` is the increment of the aerial LUT. A storm needs the same
sum, but:

- the shadow prism it casts is long (tens to hundreds of km) and oblique, so most of the 24 samples would miss it;
- the storm's volume lives in its own box (192 x 128 x 48 voxels, about 86 x 60 x 14 km at ~450 m, DERIVED from the
  comments in `clouds.js`, extinction in R, the towers' signed distance in G) and sun lookups into it cost one tap
  each but a full sun-ray integral costs about 100-200 taps;
- the air in front of the storm is currently darkened by the `shade`/`segIn` hack in `stormMarch`, which ignores the
  sun's direction except through `back`.

### 3.2 Options and per-pixel cost

| Option | Cost at 2560x720 (1.84 Mpx), 32 samples | Verdict |
|---|---|---|
| (a) Per view-sample sun march into the volume (`sunTau` style, 8 doubling taps) | 59 M samples x 8+ taps = ~470 M taps | no: doubling taps (100 m ... 12.8 km) are too coarse to see beams, and per-pixel cost is high |
| (b) Per view-sample uniform march through the box | 59 M x ~100 taps = ~6 G taps | no |
| (c) Sun-aligned 2D optical-depth map, built once per bake and sun change; one tap per view sample | 59 M map taps + 59 M LUT taps; map build 29 M taps worst case | **yes** (this is the Beer shadow map of Unreal and `three-clouds`) |
| (d) 3D sun-aligned transmittance volume (deep-shadow style) | like (c), build 4x heavier, 32 MB for both storms (ESTIMATE) | later, only if holes under the anvil look wrong |
| (e) Frostbite-style camera froxel holding the sum | 1.2 M froxels at 256x72x64 (ESTIMATE) | for the ground (3.6); for the sky it loses detail at 10 half-res pixels per froxel and the per-pixel loop is already cheap |

Per-pixel work with (c) is 2 taps a sample, about the cost of today's `shaftLoss` loop. The map amortizes the
expensive integral over all pixels, and the sun's integral through the storm is uniform-step instead of doubling,
which is what makes the edges sharp.

### 3.3 The sun-aligned map

**Frame (per storm k).** `sun = u.sunDir`. `A = normalize(vec3(-sun.z, 0, sun.x))` (horizontal, across the sun's
azimuth), `B = cross(sun, A)` (up-ish, across the sun). A world point P (flat frame, horizontal position and height
above ground) maps to `a = dot(P - O, A)`, `b = dot(P - O, B)`, `s = dot(P - O, sun)`, with `O` the box center.
The map covers the bounding rectangle of the box's 8 corners in `(a, b)`: DERIVED extents for the S2-size box,
a x b: 86 x 18 km at sun 3 deg looking along the storm's axis, 104 x 32 km at 10 deg, 104 x 64 km at 30 deg.

**Size (ESTIMATE).** 512 x 256 texels of RGBA16F per storm, 2 MB for both, a 205 m x 254 m cell at the largest extent.
That is finer than the 450 m voxel, which is the real resolution limit: the volume holds only the level-0 big-billow
density (comment above `volK`), so beams are a little smoother than the drawn storm.

**Content (RGBA16F).**
- R: total optical depth `tau` through the box along the sun ray, clamped to about 20 (half float is ample; the storm
  is effectively opaque to direct sun, so the map is a soft silhouette; the soft part is the 160-450 m density ramp
  in `stormDensity` and the anvil tip's thin edge).
- G, B: `s_front`, `s_back`, the first and last sun-space depth with extinction above a small threshold.
- A: spare (a mean depth, or a second storm's `tau` if we pack both into one texture).

**Build kernel.** One thread per texel, a clip of the sun ray against the box (an analytic slab test with the box
axes `ad`, `u.stormVol` bounds), then uniform steps of one voxel of `volExt`-style taps (`texture3D(vol, uvw, 0).r *
step`). With a longest path of ~220 steps (box diagonal over 450 m) and a typical 100, that is 29 M taps worst case
for 131 k texels. The structure is the existing `volK` pattern (`.compute(N).setName(...)`, `textureStore`).
**Cost: ESTIMATE 0.05-0.3 ms per storm**, dominated by the dependent chain of ~220 taps, not their count; our own
notes found that a frame's cost is the latency of its slowest ray (`storms/SYNTHESIS.md`, ninth pass), so measure with
`fields.stormBench`. Not measured.

**When to rebuild.** The volume is rebuilt at the start of every bake (~0.3 ms) and does not depend on the sun; the map
does. Rebuild it right after the volume at each bake, and when the sun has moved more than about 0.1 deg (at 50 km
that is 87 m of shadow motion, below a voxel). The harness's time scrubbing will trip this often; at 0.05-0.3 ms that
is acceptable, otherwise throttle it.

**Lookup, the part every sample runs** (pseudo-TSL, 5 lines):

```
sunVis(k, P):                       // P = (flat xz, height above ground); returns s_storm in [floor, 1]
  (a, b, s) = project(P)            // two dots and a dot
  m = texture(map, (a, b) -> uv, lod)           // bilinear; lod from the penumbra, below
  tau = select(s <= m.g, m.r, select(s >= m.b, 0, m.r * (m.b - s) / (m.b - m.g)))
  return mix(floor, 1, exp(-tau))   // never black: skylight and light diffusing through
```

- The three-way split is the Beer-map idea: shadowed if P is anti-sun of the storm's front, lit if sunward of its
  back, a linear ramp inside (an approximation for air in cavities; the case that fails is air between the towers
  and under the anvil along the sun axis, see pitfalls).
- Floor: `exp(-tau)` goes to zero for tau in the hundreds; the real shadow of a thick cloud is not black. The repo
  already uses a diffusion factor `1 / (1 + 0.75 (1 - g) tau)` with `g = 0.85` for lightning through the volume
  (comment above the bolt bake in `clouds.js`); about 0.03 at tau 300. Either use that or a plain `shaftStrength`
  like the slab's `shadowAt`, `1 - (1 - e^-tau) * strength`. Tune by eye.
- Penumbra: the sun's disk makes the edge 0.0093 x (s_front - s) wide (DERIVED, above). Widen the lookup with the
  texture LOD (mips of the map by a downsample compute) or 4-5 taps scaled by that width. Without it, far
  beams (50-100 km behind the occluder) are too sharp.

### 3.4 View-ray integration in the half-resolution cloud pass

Where: the `qMat` fragment, next to `shaftLoss`, since that function's gate, jitter hash and `overSky` composite are
already right (`rgb` may go negative, the sum is subtracted before `overSky`). Edits stay in `clouds.js`, so only the
cloud quad and the sky dome recompile (0.1-0.3 s per `03-integration.md`), until the ground part.

**Clip to the prism.** All view rays from the camera map to straight lines in the `(a, b)` plane through the camera's
own `(a_c, b_c)` (DERIVED: `a(t) = a_c + t * dot(dir, A)`). Clip the line to the map's rectangle with a 2D slab test
(a few ALU ops), and to `s < s_back`, `t >= 0`, `t <= t_end`. Most pixels have an empty clip and pay almost nothing.
For the rest, place all samples inside the clip: spacing is (clip length)/N instead of 39 km/24, and the clip is the
only region where the storm can matter.

**Samples.** 32 stratified, jittered with the existing hash (`jit` in `shaftLoss`), quadratic is not needed (the clip
is already short and relevant). Worst case at 100 km clip and a grazing-angle crossing: 3 km spacing, still too coarse
for a 1 km beam (DERIVED). Fixes, cheapest first: (i) the lookup LOD set to the step length so the beam blurs to a
dimmer band instead of speckling (the slab code does the same idea through its 125 m texels); (ii) 48 samples (a tap
is one fetch); (iii) the principled one: the camera's `(a_c, b_c)` is the center of a polar reparameterization of the
map in which each view ray is a row, so a 1D prefix structure along the row gives the integral of a ray with constant
weights exactly. That is the epipolar rectification of Chen et al. ([abstract](https://cs.dartmouth.edu/wjarosz/publications/chen11realtime.html),
each camera ray lies in one row of the rectified shadow map) applied to our sun map. The weights (`dA`) vary per
pixel, so it is an upgrade, not a first step.

**The sum.** With `s_slab = shadowAt(P)` (existing), `s_st = sunVis(P)`, `dA_i` the aerial LUT increment as in
`shaftLoss`, and `v_i` the pixel's visibility of sample `i` through the storm (below):

```
loss_storm = rays * fade * sum_i  v_i * s_slab_i * (1 - s_st_i) * dA_i
```

`shaftLoss` keeps its slab term unchanged; the extra `s_slab_i` factor makes the two terms add exactly to
`sum (1 - s_slab * s_st) dA` (sun transmittances through two layers multiply), so a fair-weather cumulus field plus a
storm does not double count. The clamp `min(loss, prev)` stays, as the sum cannot exceed the segment's own in-scatter.

**Coverage `v_i`.** For a pixel the storm's impostor covers (`cov = 1 - st.a`), only air in front of the storm's
visible surface counts: weight samples with `t_i <= t_plane` by 1 and later ones by `st.a`, where `t_plane` is the
impostor plane's distance in `stormMarch` (`t = dot(ctr - cam.xz, toS) / dn`). Clear pixels (`st.a = 1`) get the full
corridor, including air behind the storm along the ray. This is the same rule as `shaftLoss`'s "counted once"
comment: the segment in front of a cloud is counted once, either as haze in front or as sky.

**Range beyond the LUT.** `aerial()` saturates at 40 km / hazeScale, and the storm is 30-100 km away. The in-scatter
beyond 39 km follows `Tf` and `sky` in `stormMarch` (its analytic stretch). First pass: stop at 39 km. What that misses
is the air beyond it, whose share of the horizon's in-scatter is the air's own transmittance over 39 km,
`T(39 km)`; with our coefficients (Rayleigh 5.8/13.5/33 e-6 /m, haze 2.5e-5 /m at 1.5 km height scale, from
`stormMarch`) that is on the order of 10-30 percent (ESTIMATE, not rendered). Second pass: add 8 samples beyond 39 km
with the analytic `sky * (T_prev - T_next)` increments, the formula `segIn` already uses.

**What it replaces.** The `shade`/`segIn` block in `stormMarch` (the `foot` and `back`-driven darkening of the last
`D` of the ray) is the same effect done by guess: it darkens the air in front of the storm whether or not the sun
is behind it. With the map, the sun's actual direction decides: a storm lit from the camera's side (sun behind us)
has no shaded corridor toward us, and one with the sun behind it has a long one. Delete the block in the commit that
proves the replacement (directive 6; callers: only `stormMarch`).

**Gate.** `fade = smoothstep` on `sunDir.y` from about -0.05 up to 0.05 and down from 0.5 to 0.4 (the top end matches
the slab); the lower end is where the LUT's Earth-shadow term already removes lit in-scatter, so `dA` is small there
and there is no double counting with the Earth's shadow. No separate storm gate below 3 deg is needed, since the
map uses the true sun direction (the slab's clamp at 3 deg is why it needed one).

### 3.5 Cost (ESTIMATE, not measured)

- Per frame in the cloud pass: 1.84 Mpx x 32 samples x (1 map tap + 1 LUT tap + 1 slab tap) = 59 M iterations of
  ~3 taps, only for pixels whose clip is non-empty. Today's 24-step `shaftLoss` measured +0.1 ms
  (`rays/SYNTHESIS.md`); this is 1.3x the steps and the 5070 Ti is the target, so ESTIMATE +0.1-0.25 ms with a storm
  in view, 0 with none (uniform gate).
- Map build: 0.05-0.3 ms per storm per rebuild, 2 storms; within the bake's frame (or a frame of its own like the
  volume's).
- Memory: 2 MB.

### 3.6 Over the ground

- **The storm's shadow on the ground.** `shadowAt(p)` returns the sun fraction at a surface point. Multiply by
  `sunVis(p)`. One tap, no march, because a surface point's sun ray is the map column through it. Edit lives in
  `light.js`'s inlined `shadowAt`, so one full recompile (about 1.8 s); a storm's shadow on the prairie and on the
  grass is then physical, and it moves with the map (and the slab). Frostbite does the equivalent with a 2D
  transmittance map for its cloud shadow on surfaces (Hillaire 2016, 5.9).
- **Air in front of the ground (rays over fields).** The froxel of `03-integration.md` 2(c) (96 x 32 x 24, one thread
  per column accumulating `sum dA (1 - s)`) takes the same `s_slab * s_st` integrand; nothing about the map changes.
  Its range is 40 km, matching the LUT; the storm is beyond that for most views, so the froxel mostly carries the
  slab's rays and the part of a corridor that reaches the camera (when the sun is behind the storm and low, the
  camera's own surroundings are in the storm's shadow, and the ground haze loses its in-scatter near the camera: the
  closest thing to over-ground storm rays).
- Terrain beyond the horizon is hidden by curvature (sqrt(2 R h) = 5 km for a 2 m eye, DERIVED), so every view ray
  that reaches a storm at 30-100 km is a sky ray (`dir.y > 0`): the cloud pass is the right place, and the froxel
  only needs the first few km and 40 km at most.

### 3.7 Pitfalls

1. **Storm distance and the 128 km window.** The weather window (`WSIZE`, 128 km) bounds the slab, not storms: storms
   and their volume are in `u.storm` world positions and `stormVol` bounds. The map's lookup is by sun-plane
   coordinates, so a storm 100 km away is no different from one at 30 km. What does change: the aerial LUT's 40 km limit
   (section 3.4) and Earth's curvature below.
2. **Earth's curvature.** The ground drops 0.2 km at 50 km and 0.78 km at 100 km, and the local horizon tilts 0.45 deg
   and 0.9 deg there (DERIVED). At a 3-5 deg sun that changes the effective sun elevation at the storm by 10-30 percent,
   so shadow lengths and beam angles drift. Two fixes: take view-sample heights from `heightAt(cam.y, dir.y, t)` as
   `stormMarch` does (cheap, do it), and optionally rotate `sunDir` per storm by `dist / R` about the horizontal axis
   perpendicular to the storm's azimuth when building its map (a few lines; the volume's own sun taps in the bake do not
   do it either, so storm and shadow stay consistent).
3. **Sun near the horizon.** Below 3 deg `shadowAt` clamps (`max(sunDir.y, 0.05)`), so `s_slab_i` in the product is
   wrong there. Since the storm term multiplies by it, gate the factor (`s_slab_i = 1` when `sunDir.y < 0.05`).
   The slab clamp is the existing limit that kept Matt's G1 sunset (0.3 deg) byte-identical; storm rays at 0.3 deg do
   not need the slab.
4. **The impostor plane.** The impostor is a vertical plane through the storm's center facing the camera, rebaked after
   the camera moves 3 deg of azimuth or 6 percent of distance; the volume and so the map are in world space and do not
   follow it. Parallax between the drawn storm and its shadow is up to about 3 deg at the rebake limit (2.6 km at
   50 km). Beams will originate from where the volume is, a little off from where the impostor shows it, until the
   next rebake. Check in the harness by looking at the screen position where a beam's edge crosses a tower edge
   before and after a rebake.
5. **Storm drift and the slot swap.** The impostor's two slots swap 17 s after a refresh starts, but the volume (and a
   map built from it) updates at the start. The storm moves 7 m/s, so the two disagree by about 120 m for 17 s: below
   a voxel. Double-buffer the map by slot only if it shows.
6. **The extinction volume is not the drawn surface.** It stores the level-0 big-billow density (the 3 near sun taps
   in the bake still see every billow). Beams from the map therefore have no 100 m scale details; fine at 50 km (100 m
   is 0.1 deg), but small billows in the drawn tower will not cast beams. Only if the beams look too smooth: add a
   second map from a finer volume (not recommended).
7. **Cavities.** The linear ramp between `s_front` and `s_back` shades air under the anvil's rim that lies in a hole in
   the column (an air point sunward of the tower along the sun axis but under the anvil's sheet is wrongly ramped).
   Visible only close to the storm. The 3D map (option d) fixes it.
8. **Two storms.** Two maps (or one packed in `A`); optical depths add along the sun ray when the two overlap in
   the plane (their transmittances multiply). Keep per-storm slots like the volume's `VZ * 2` stack.
9. **Jitter without history.** The white hash gives grain at 32 samples; the half-resolution bilinear upsample and
   `displayKnee` soften it, and the stratification is per pixel. Do not time-jitter (the harness needs frames that are
   a pure function of time).
10. **Contrast ceiling.** As in `rays/SYNTHESIS.md`, the loss subtracts at most the segment's in-scatter. Beams are only
    as bright as the air's own haze; if they read weak, raise the haze (`hazeScale` or the Mie density) before
    changing the march. With sun behind a storm and low, forward Mie (`g` about 0.8) makes the lit corridor very
    bright near the sun, so the contrast is naturally highest in the most dramatic view.
11. **Half-res seams at the storm's silhouette.** The loss is added across the quad, including pixels of the storm; the
    coverage weight `v_i` and `overSky` already composite correctly for the slab, and the storm's edge is soft (4-5 px
    at the half-res pass). Watch for a dark halo around the storm.
12. **Fresh page versus hot reload.** Our own ledger found that a freshly loaded page and a hot-reloaded one drew the
    cloud pass differently (`81813f5`, nearest versus linear sampling of the placeholder). Any new texture the cloud
    pass samples must be created linear and with a real first sampler, or the first shots of the map's effect will be
    stair-stepped.

### 3.8 Build order and checks (no tests; harness shots)

1. Map build kernel + a debug view of `(a, b)` tau (fits a shot). Check: the map's silhouette equals the sun's view of
   the volume; both storms; `fields.stormBench` for its cost.
2. `sunVis` + `loss_storm` in the cloud pass, with `rays` on, gated by the storm uniform. Check the identity: with the
   map zeroed (tau = 0) the frame is byte-identical to today (as `shaftLoss` with every `s_i = 1`).
3. Shots at S2 for sun 2, 5, 10, 20 deg and the storm in front of, beside, and behind the sun; extend a beam's edges: they
   meet at the sun's screen position (the geometry check from `01-appearance.md` target 3). Anticrepuscular: look away
   from the sun at a storm 50 km off; bands should converge on the antisolar point and be fainter.
4. Delete the `shade`/`segIn` block once the shot shows the dark air in front of the storm matches or beats it.
5. `shadowAt` ground term, then the ground froxel.
6. Only after a shot shows speckle: LOD tuning, then 48 samples, then the polar/prefix integral.

### 3.9 What we did not verify

- Any measured contrast or width of beams from storms, and any source that separates anvil-edge rays from
  tower-gap rays (our reading is inference).
- Timings for the map build and the pass: estimates only; no GPU run.
- The channel layout of Unreal's and `three-clouds`' Beer shadow maps (from memory, unverified).
- Hillaire 2015's or Nubis's treatment of light shafts beyond what is quoted; the Nubis 2022/2023 decks did not
  download in full.
- The paper by Van Den Broeke et al. beyond its abstract (HTTP 403).

## Sources

- atoptics: [crepuscular rays](https://atoptics.co.uk/blog/crepuscular-rays/), [cloud shadows](https://www.atoptics.co.uk/fz68.htm),
  [fz654](https://atoptics.co.uk/fz654.htm), [fz961](https://atoptics.co.uk/fz961.htm),
  [antisolar rays](https://atoptics.co.uk/blog/anticrepuscular-antisolar-rays-opod/).
- WMO Cloud Atlas: [crepuscular rays](https://cloudatlas.wmo.int/en/crepuscular-rays.html),
  images [4071](https://cloudatlas.wmo.int/en/imgviewer-4071.txt), [4904](https://cloudatlas.wmo.int/en/imgviewer-4904.txt),
  [3974](https://cloudatlas.wmo.int/en/imgviewer-3974.txt).
- NASA Earth Observatory: [Cb 2023](https://science.nasa.gov/earth/earth-observatory/crepuscular-rays-and-cumulonimbus-clouds-153537/),
  [light scattering 2020](https://science.nasa.gov/earth/earth-observatory/crepuscular-rays-and-light-scattering-150090/).
- [Van Den Broeke, Beasley, Richman 2010, MWR 138](https://digitalcommons.unl.edu/geosciencefacpub/303) (abstract);
  [Fstoppers](https://fstoppers.com/landscapes/crepuscular-rays-why-these-beautiful-beams-happen-and-how-be-standing-there-904323)
  (secondary); [NWS Louisville](https://www.weather.gov/lmk/AntiCrepuscularRaysThisMorning);
  Wikipedia [crepuscular](https://en.wikipedia.org/wiki/Crepuscular_rays), [anticrepuscular](https://en.wikipedia.org/wiki/Anticrepuscular_rays).
- Hillaire: [Frostbite volumetric rendering, SIGGRAPH 2015 (slides)](https://www.slideshare.net/DICEStudio/physically-based-and-unified-volumetric-rendering-in-frostbite),
  [sky, atmosphere and clouds in Frostbite, 2016](https://media.contentapi.ea.com/content/dam/eacom/frostbite/files/s2016_pbs_frostbite_sky_clouds.pdf),
  [EGSR 2020](https://sebh.github.io/publications/egsr2020.pdf).
- [Wronski, SIGGRAPH 2014](https://www.advances.realtimerendering.com/s2014/wronski/bwronski_volumetric_fog_siggraph2014.pdf).
- [Engelhardt and Dachsbacher 2010](https://www.doi.org/10.1145/1730804.1730823) (metadata only),
  [Chen et al. 2011](https://cs.dartmouth.edu/wjarosz/publications/chen11realtime.html),
  [Baran et al. 2010](https://groups.csail.mit.edu/graphics/volumeshadows/),
  [Yusov/Intel sample](https://github.com/GameTechDev/OutdoorLightScattering).
- [GPU Gems 3 ch. 13](https://developer.nvidia.com/gpugems/gpugems3/part-ii-light-and-shadows/chapter-13-volumetric-light-scattering-post-process);
  [Bruneton 2017](https://ebruneton.github.io/precomputed_atmospheric_scattering/atmosphere/functions.glsl.html);
  [Unreal volumetric clouds](https://dev.epicgames.com/documentation/en-us/unreal-engine/volumetric-cloud-component-in-unreal-engine);
  [three-clouds](https://cdn.jsdelivr.net/npm/@takram/three-clouds@0.7.4/README.md);
  [Lokovic and Veach 2000](https://graphics.stanford.edu/papers/deepshadows/).
