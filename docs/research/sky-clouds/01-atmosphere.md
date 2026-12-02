# Sky and clouds, lane 1: physically based atmosphere

Lane 1 of 4. Researched 2026-12-02.

Method: WebFetch and WebSearch against primary sources. The Hillaire paper PDFs (author page, Eurographics, SIGGRAPH slides)
were not machine-readable (10 MB fetch cap, 403, compressed streams), so the technique is read from the author's own
reference implementation on GitHub (sebh/UnrealEngineSkyAtmosphere, MIT), which is the code the paper describes.
Every claim carries a URL we opened. Items marked UNVERIFIED come from memory or search snippets only. We ran no code and
installed nothing.

## 1. Top findings

1. **Use Hillaire 2020, not Bruneton, as the base.** It is four small LUTs, all computed from Earth-scale constants, and
   cheap enough to regenerate per frame. The reference code uses a 256x64 transmittance LUT, a 32x32 multiple-scattering
   LUT, a 192x108 sky-view LUT and a 32x32x32 aerial-perspective froxel volume (sources in section 2).
2. **Sun direction does not force a heavy precompute.** The transmittance and multiple-scattering LUTs are indexed by sun
   zenith cosine (multi-scatter LUT: `cosSunZenithAngle = uv.x*2-1`) and view height, so they depend only on atmosphere
   constants. Only the sky-view LUT and the aerial-perspective volume depend on the current sun direction, and both are
   small per-frame passes. A sun move costs no rebuild of the expensive tables.
3. **Multiple scattering is a closed-form series.** Hillaire integrates 64 uniform sphere directions (8x8) per LUT texel,
   treats the result as an isotropic transfer factor `r`, and sums the geometric series `L = L2nd * 1/(1-r)`. This is what
   keeps sunsets and twilight bright and blue-ish instead of too dark and too yellow, which single scattering gets wrong.
4. **Preetham fails at the exact times we want.** A critical review (Zotti et al.) says the model is problematic for sun
   zenith above 85 degrees (sunrise and sunset) and unusable for very clear skies (turbidity below about 1.6 to 2) (search
   result text; page not opened, so UNVERIFIED in detail). Hosek-Wilkie was written as a drop-in fix for sunsets, but it
   is still an analytic fit with no aerial perspective and no sun transmittance for lighting. It is a fallback, not the goal.
5. **One set of LUTs serves everything.** Sky color, sun color for the directional light (transmittance LUT at ground
   height), and aerial perspective on every surface (froxel volume) all come from the same constants, so the sun, sky and
   haze cannot disagree.
6. **Cost fits the 1.5 ms budget by a wide margin.** An independent DX11 port of the technique measured sky-view LUT
   generation at 0.036 ms and the aerial-perspective LUT at 0.03 ms (0.2 ms with volume shadows) on a GTX 1060 (section
   2.7). A 5070 Ti is several times faster. The per-pixel sky is one texture lookup.
7. **No ready TSL port of Hillaire exists that we can adopt as is.** takram's three-atmosphere has a WebGPU/TSL path (MIT,
   three >= 0.182) but is Bruneton-style with 3D scattering textures and an `AtmosphereLUTNode`. Version 0.19.1 reportedly
   added a Hillaire multiple-scattering LUT (changelog snippet, UNVERIFIED). JolifantoBambla/webgpu-sky-atmosphere is a
   faithful MIT WebGPU port of Hillaire, engine-agnostic (raw device), so it is the best reference for the compute passes.
8. **Display conversion is a choice we own.** The reference demo only does `1 - exp(-L / white * exposure)` then a 1/2.2
   gamma. The atmosphere output is linear radiance scaled by a sun illuminance; any filmic curve is a project decision
   (section 3.6).

## 2. Per source

### 2.1 Hillaire 2020 reference implementation (Epic, MIT)
- Repo: https://github.com/sebh/UnrealEngineSkyAtmosphere (README: MIT; Bruneton 2017 code reused with permission).
  Paper: Hillaire, "A Scalable and Production Ready Sky and Atmosphere Rendering Technique", EGSR 2020, Computer Graphics
  Forum 39(4), https://diglib.eg.org/handle/10.1111/cgf14050 (403 to our fetcher; PDF at
  https://sebh.github.io/publications/egsr2020.pdf exceeded the fetch cap). Statements about the paper itself are UNVERIFIED.
- **Earth constants** (verified, `Application/SkyAtmosphereCommon.cpp`,
  https://raw.githubusercontent.com/sebh/UnrealEngineSkyAtmosphere/master/Application/SkyAtmosphereCommon.cpp), units 1/km:
  - bottom radius 6360 km, top radius 6460 km (100 km atmosphere), sun angular radius 0.004675 rad.
  - Rayleigh scattering (0.005802, 0.013558, 0.033100) for R,G,B; density exp(-h/8 km).
  - Mie scattering 0.003996 (gray), extinction 0.004440 (so absorption 0.000444); density exp(-h/1.2 km); phase g = 0.8.
  - Ozone absorption extinction (0.000650, 0.001881, 0.000085); density is a two-segment tent: rising linearly to 1 at
    25 km, falling to 0 by 40 km (layer 0 width 25 km slope 1/15; layer 1 slope -1/15).
  - Ground albedo 0 in the LUT build; solar irradiance normalized to 1, so the LUTs are pure transfer factors that the
    runtime scales by a sun illuminance. This is the key design for lighting.
  - These RGB values are wavelength-integrated (comment in the same file points to Bruneton's repo for the method).
- **LUT sizes** (verified): sky-view 192x108 (R11G11B10 float, `Application/Game.cpp`,
  https://raw.githubusercontent.com/sebh/UnrealEngineSkyAtmosphere/master/Application/Game.cpp); multiple scattering 32x32
  (`MultiScatteringLUTRes = 32`, Game.h); camera (aerial-perspective) volume 32x32x32 RGBA16F, `AP_SLICE_COUNT 32`,
  `AP_KM_PER_SLICE 4` (128 km reach, slices on a squared distribution), in `Resources/RenderSkyRayMarching.hlsl`.
  Transmittance: the headers list 256x64 and 64x16 configurations (256x64 is the Bruneton default); which one the
  Hillaire path uses we did not confirm. We take 256x64 as the reference size.
- **Ray-march sample counts** (verified, Game.h and the HLSL): view ray 4 to 14 samples (variable with distance); the
  multiple-scattering LUT uses 20 steps per direction and 64 directions per texel; in-segment sample offset 0.3.
- **Multiple scattering** (verified, `NewMultiScattCS`): per (sun zenith, height) texel, 64 sphere directions (8x8), each a
  20-step single-scattering integral with an isotropic phase; `f_ms` ("MultiScatAs1") and the second-order in-scatter
  are summed with a reduction; then `L = L2nd / (1 - f_ms)` (power-series branch). The code comments warn that extreme
  coefficients can push `f_ms` toward 1 and diverge, so we stay near Earth values.
- **Sky-view LUT** parameterization (UNVERIFIED, from memory): latitude/longitude around the horizon with a non-linear
  latitude mapping that concentrates texels near the horizon. Read it from `RenderSkyRayMarching.hlsl` when porting.
  The LUT is used for sky pixels only; the sun disk and planet shadow are applied outside it.
- **Aerial perspective:** the 32^3 volume is camera-aligned (screen xy by depth slice) and stores RGB inscatter plus
  transmittance (alpha holds mean transmittance in the cheap variant; `COLORED_TRANSMITTANCE_ENABLED` keeps three channels).
- **Demo tone map** (verified, `Resources/PostProcess.hlsl`): `pow(1 - exp(-rgb / white_point * exposure), 1/2.2)` with
  exposure 10; the UI scales sun illuminance up to 100 (Game.cpp).

### 2.2 Unreal Engine SkyAtmosphere docs
- https://dev.epicgames.com/documentation/en-us/unreal-engine/sky-atmosphere-component-in-unreal-engine
- Confirms the artist model: Rayleigh height default 8 km, Mie anisotropy default 0.8, densities "drop to 40%" at the scale
  height (the page's wording). Absorption defaults to Earth ozone with no numbers given.
- Lists the LUTs: TransmittanceLUT, MultipleScatteringLUT, FastSkyViewLUT (sky pixels only), AerialPerspectiveLUT (froxel
  volume for opaque and translucent), DistanceSkyLightLUT. It suggests a 256 sky LUT as a start for cloud shadows.
- Performance notes: low-resolution LUTs are the default optimization; a wider froxel volume raises memory.

### 2.3 Bruneton and Neyret 2008 / Bruneton 2017
- 2017 reimplementation: https://github.com/ebruneton/precomputed_atmospheric_scattering (BSD license), docs at
  https://ebruneton.github.io/precomputed_atmospheric_scattering/ . It adds an ozone layer, a luminance-precompute option
  (RGB conversion or luminance, nearly equal to full spectral per the author's CPU comparison), and single-Mie texture
  options. The original used an unphysical sun and displayed radiance directly. The docs give no timings, sizes or tone map.
- The 2008 paper (https://inria.hal.science/inria-00288758) returned an access-denied page. Its 4D inscatter table and
  "seconds to minutes" precompute cost are UNVERIFIED here.
- The Hillaire repo embeds Bruneton17 with a 4D scattering table (R 32, MU 128, MU_S 32, NU 8) and irradiance 64x16
  (verified in `Application/SkyAtmosphereCommon.h`). That 4D table is the part Hillaire avoids.
- Trade: Bruneton gives accurate multiple scattering for any view and sun at the cost of a large 3D texture and a
  multi-pass precompute. Hillaire trades some accuracy (isotropic multiple-scatter approximation) for speed, a dynamic
  atmosphere and tiny memory.

### 2.4 Preetham 1999 and successors
- Zotti, Wilkie, Purgathofer review (search snippet only): https://cg.tuwien.ac.at/research/publications/2007/zotti-2007-wscg
  Preetham degrades above 85 degrees sun zenith, fails near turbidity 10, unusable for very clear sky.
- Hosek and Wilkie 2012, https://cgg.mff.cuni.cz/projects/SkylightModelling/ (snippet): improves sunsets and high
  turbidity, claimed as a drop-in replacement. Still a fit to a reference renderer: no distance haze, no sun color for
  lighting, nothing for altitude or planetary shadow.
- Quantitative comparison against measurements: https://ar5iv.labs.arxiv.org/html/1612.04336 (not opened; UNVERIFIED).

### 2.5 takram three-atmosphere (three.js)
- https://github.com/takram-design-engineering/three-geospatial (MIT except where indicated; atmosphere package is beta).
- Bruneton-style: transmittance LUT, 4D scattering packed in a 3D texture, irradiance, plus optional single-Mie and
  higher-order scattering textures. WebGPU/TSL support is work in progress and needs three >= 0.182
  (https://github.com/takram-design-engineering/three-geospatial/blob/main/packages/atmosphere/WEBGPU.md).
- API worth borrowing: `AtmosphereLight` (a DirectionalLight carrying sun transmittance), an `aerialPerspective(color,
  depth)` node that also draws the sky where depth equals 1, and an `AtmosphereLUTNode` that owns generation. Post-process
  lighting is Lambertian only. The pages give no texture sizes or precompute times; the README says generation runs
  incrementally over several frames (README: https://github.com/takram-design-engineering/three-geospatial/blob/main/packages/atmosphere/README.md).
- Version 0.19.1 reportedly adds Hillaire's multiple-scattering LUT:
  https://app.unpkg.com/@takram/three-atmosphere@0.19.1/files/CHANGELOG.md (snippet only, UNVERIFIED).

### 2.6 webgpu-sky-atmosphere (JolifantoBambla)
- https://github.com/JolifantoBambla/webgpu-sky-atmosphere (MIT). A WebGPU port of Hillaire as compute or raster renderers,
  engine-agnostic. `renderConstantLuts` (transmittance and multiple scattering, rebuilt only when the atmosphere changes)
  and `renderDynamicLuts` (sky-view and aerial perspective, per frame) split exactly as section 3 proposes. Mie phase is
  Cornette-Shanks by default, with an optional Henyey-Greenstein plus Draine. Its example uses a 64x64x32 AP LUT and an
  rgba32float transmittance LUT (needs `float32-filterable`). The README leaves tone mapping, dithering and sun bloom to
  the host engine. It gives no timings. Best code to read when writing our TSL compute passes.

### 2.7 Other measurements
- AirGuanZ/AtmosphereRenderer (MIT, DX11 port): https://github.com/AirGuanZ/AtmosphereRenderer . On a GTX 1060: sky-view
  LUT 0.036 ms, AP LUT 0.03 ms (64x64x32), 0.2 ms with volume shadows (200x150x32). Its sky-view is 64x64.
- Hillaire's own console and PC timings are in paper Section 7 and the SIGGRAPH 2020 slides
  (https://blog.selfshadow.com/publications/s2020-shading-course/hillaire/s2020_pbs_hillaire_slides.pdf, binary, unreadable
  to our fetcher). UNVERIFIED.

## 3. What we would build

### 3.1 Plan in one view
| LUT | Size | Format | Depends on | Rebuild when | Cost (est.) |
|---|---|---|---|---|---|
| Transmittance | 256x64 | RGBA16F | height, view zenith | constants change (load, haze slider) | one pass, negligible |
| Multiple scattering | 32x32 | RGBA16F | sun zenith, height | same | 64 dirs x 20 steps x 1024 texels, sub-ms |
| Sky-view | 192x108 | RGBA16F | camera height, sun zenith/azimuth | per frame, or when sun or height moves | well under 0.1 ms |
| Aerial perspective | 32x32x32 (try 64x64x32) | RGBA16F | camera, sun | per frame (camera-aligned) | 0.03 to 0.2 ms class |

Costs are scaled from the section 2.7 GTX 1060 numbers and the reference sample counts; we have not measured on our GPU.

### 3.2 Determinism and hot reload
- Every LUT is a pure function of constants, camera and sun. No history, no reprojection, no per-frame jitter. Use the
  reference's fixed in-segment offset (0.3) so screenshots are byte-identical. Sources recommend dithering or TAA to hide
  banding; we use a fixed spatial dither (screen-position hash) instead, which is deterministic.
- Constant LUTs rebuild only on a constants change: one compute dispatch each at start-up and on hot reload. At these sizes
  no cache file is needed.
- A sun move (time of day) does not rebuild the constant LUTs. It re-runs sky-view and AP, both tiny.

### 3.3 Passes per frame
1. Sun: transmittance LUT lookup at ground height toward the sun gives the directional light color; multiply by a sun
   illuminance constant. Sky ambient comes from a small hemisphere average of the sky-view LUT.
2. Sky-view LUT (192x108) from camera height.
3. Aerial-perspective volume (32^3, or 64x64x32 if banding shows).
4. Sky pixels: one sky-view lookup, plus an analytic sun disk times transmittance, plus planet shadow below the horizon.
   Clouds composite over this with their own transmittance and inscatter (lanes 2 and 3).
5. Surfaces: sample the AP volume by (screen uv, view depth) and apply `color * T + inscatter`. This replaces the
   fog-toward-haze hack in light.js with the function that made the sky, so the horizon and far ground match by
   construction. One 3D fetch per pixel.

### 3.4 Constants to start with (Earth, verified in 2.1)
- Radii 6360 and 6460 km. Rayleigh (0.005802, 0.013558, 0.033100)/km, scale height 8 km. Mie scattering 0.003996,
  extinction 0.004440, scale height 1.2 km, g 0.8. Ozone (0.000650, 0.001881, 0.000085)/km, tent peak 25 km. Sun angular
  radius 0.004675 rad.
- Prairie look is two knobs: a Mie scale (haze) and ground albedo. Start Mie scale at 1; raise to 2 or 3 for smoke or
  humid days. Keep Rayleigh at 1. Tune against `reference/`.
- The world is meters, the atmosphere is km. Put camera height plus planet radius and one `kmPerUnit` factor in a single
  uniform. The reference clamps height with a small planet-radius offset to avoid the ground singularity.

### 3.5 Precision and traps from the sources
- Clamp `f_ms` below 1; the reference code warns of divergence with extreme coefficients.
- Reference formats: R11G11B10 for sky-view, RGBA16F for the volume. float32 transmittance needs `float32-filterable`
  (webgpu-sky-atmosphere README), so we choose RGBA16F and check for banding.
- Low sun: the sky-view's horizon concentration matters, hence its non-linear latitude mapping.
- Ground bounce: the reference LUTs use albedo 0. For a bright prairie, add ambient from ground albedo in the sky light
  rather than changing the LUTs.

### 3.6 Display conversion
- Hillaire's demo: linear radiance times sun illuminance, then exposure, `1 - exp(-x)` and gamma (verified). No grading.
- Our current sky-only Reinhard rolloff treats sky and scene separately. With physical units the sun is orders of magnitude
  brighter than the sky, so one exposure must cover the whole frame. Plan: one exposure scalar derived from the sun
  illuminance, then a single tone map for sky and surfaces together.
- ACES vs AgX vs Reinhard: none of the sources we opened prescribes one. Claims about AgX or ACES behavior on saturated
  blue skies are from memory and UNVERIFIED. Recommendation: start with the exponential curve from the reference, compare
  against the photos in `reference/`, and let the project-wide tone map decide later.

### 3.7 Port and license notes
- Licenses: Hillaire reference MIT, Bruneton BSD, takram MIT, webgpu-sky-atmosphere MIT, AtmosphereRenderer MIT. We write
  our own TSL passes informed by them and credit the paper and repo in a code comment.
- TSL compute maps to Godot 4 compute (RenderingDevice) or fragment passes into SubViewports. The four LUTs are plain
  2D and 3D textures, so the port is mechanical.

## 4. Open questions
1. **Transmittance size and sky-view uv mapping.** We could not read the paper. Confirm 256x64 and the exact mapping from
   `RenderSkyRayMarching.hlsl` and `SkyAtmosphereCommon.hlsl` before coding.
2. **Generation path in three r187 TSL.** Does TSL expose 3D storage-texture writes cleanly for the AP volume? takram's
   `AtmosphereLUTNode` source (`src/webgpu/AtmosphereLUTTexturesWebGPU.ts`, via jsDelivr) is worth reading; we did not.
3. **Measured cost on the 5070 Ti at 5120x1440.** Our prediction is well under 0.3 ms; only the in-page bridge settles it.
4. **Ground albedo and the lower sky.** The reference sets albedo 0. How much prairie bounce should fill the sky near the
   horizon? Decide against the reference photos.
5. **Cloud contract.** The sky-view is built without clouds. Cloud shadow on the ground, cloud lighting from sun
   transmittance, and cloud aerial perspective need an agreed interface with lanes 2 and 3.
6. **RGB versus spectral.** The constants are wavelength-integrated RGB; Bruneton's page says luminance mode is nearly
   equal to spectral. Is the zenith near sunset good enough in RGB? Compare with photos.
7. **Tone map and sun disk bloom** (3.6); neither source ships one.
8. **Hillaire's published timings** (paper Section 7) remain unread; a copy on ar5iv or Chalmers would close that.
