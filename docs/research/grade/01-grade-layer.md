# The grade layer: tone mapping, exposure and look (research, 2026-12-02)

Roadmap track C ends with "the grade layer (tone mapping) that the physical sky needs"; `docs/STYLE.md` promises "one
final color-grading pass applied to the whole frame"; `docs/DECISIONS.md` defers twilight clouds and the
photographic-vs-painterly call to it. This note studies what we do today, what the options are, and proposes a design
with milestones. Study only: nothing in `src/` was touched.

Source tags: **OPENED** = we read the page or file this session. **SNIPPET** = seen only in search-result text.
**UNVERIFIED** = recalled or derived by us, check before relying on it. **MEASURED** = computed here by our own port of
the operators (appendix); the radiance values fed to it are illustrative, not read from the engine (M0 reads the real
ones).

## TL;DR

**Status (2026-12-02):** M1 and M2 built (`src/grade.js`, `docs/HARNESS.md` "The grade pass"); two changes from
the plan: mesopic stays per material (in the pass it turned the headlight pools blue), and the shoulder has a
`shoulderHue` blend, since at hue 1 the sunset glow goes pink (hue 25 -> 14). `grade` stays 0 for Matt's A/B.

1. We already have a full-screen output pass and did not know it: with `outputColorSpace` sRGB the renderer renders
   the scene into a half-float 4x-MSAA frame-buffer target and runs an output quad (three r187
   `Renderer.js:2932`, `:1888`, `:2293`). `shot.js` copies that path. So a "post pass" costs almost nothing extra;
   what is missing is that `shade()` squashes colors to display range per material *before* it.
2. The per-material knee (`displayKnee`, `atmosphere.js:324`) is per channel, so it skews hue exactly where we care:
   a sunset orange of hue 30 comes out at 58 (yellow), a red band 21 -> 39. Canola below the knee (peak < 0.75) is
   untouched, which is why the gold metric survives today.
3. Recommended: one own grade pass with a **peak-preserving soft shoulder** (identity below 0.75, ratios kept above,
   a little desaturation to white), mesopic, exposure and a look block, fed by scene-referred radiance. It is
   bit-compatible with the knee below 0.75 (canola, night blues, dusk mauve unchanged), keeps orange orange, and
   gives the loop pillar a big win: the knee and every grade constant leave `shade()`, so editing them recompiles one
   small pipeline instead of ~47 programs (1.5 s).
4. Reject AgX and ACES as defaults: on our own canola they cost saturation (AgX 0.90 -> 0.57, ACES 0.90 -> 0.82 at
   the same exposure, and 0.42 at +2 stops) and AgX fails the gold metric outright (S 0.57 < 0.6). Neutral is the
   right shape but its black offset crushes our night blues (13,16,29 -> 0,4,22). Keep them as selectable curves in
   the same pass for the reversible look, not as the base.
5. Risks to measure, not assume: HDR MSAA resolve at bright edges, lamps and blends that assume display-referred
   values (`addLamps`, `nightlights.js`), and `renderOnly` benches that skip the output pass.
6. Param `grade` 0 = legacy (byte-identical to today's goldens), 1 = new; delete the legacy branch once Matt signs off.

## 1. What the pipeline does now

**Scene to display, in order** (all linear Rec. 709, no tone mapper):

| Step | Where | What |
| --- | --- | --- |
| Light | `light.js:9-30` `shade()` | `lit = mix(nightFade, sun + moon + amb, lighting)`; `c = base * lit * u.exposure` (`:30`). `u.exposure` multiplies surfaces only, never the sky or haze. |
| Aerial perspective | `light.js:32-34` | `c * ap.T + ap.L * skyGain` from the Hillaire LUT (`atmosphere.js`). |
| **Display knee** | `light.js:34`, `sky.js:74`, `dust.js:76`, `slough.js:208`, `roadmesh.js:116`, `lakes.js:48` -> `atmosphere.js:324-334` | Mesopic blue shift (uniform branch, `mesopicU`, `:322`), then `min(c,k) + (1-k)(1 - exp(-max(c-k,0)/(1-k)))` with k = 0.75, **per channel**. Output is bounded to 1 and is display-referred. |
| Lamps | `nightpool.js:57` `addLamps` | `s + (1-s)(1 - exp(-E*a))` on the already-kneed `s`: written for display values (a comment says so, `nightpool.js:5-8`). |
| Additive and blended sprites | `nightlights.js:34` (additive), `dust.js`, birds, insects | Authored at display level, blended into the frame buffer after their own knee or none. |
| Sky | `sky.js:51-74` | Sun disc radiance 40, stars, moon, aurora, cirrus, clouds (`overSky`) all summed, then one knee. |
| Exposure adaptation | `world.js:352-395` (`twilightAdapt`, `:403`) | CPU only. `A = min(2^adaptMaxEV, rel^-adaptation)` multiplies `skyGain`, `sunGain`, `ambientGain`, cloud and cirrus tints, the sky LUT bake (`lutScale`, fp16 precision) and storm tint. Land falls a further `landDusk*sqrt(depression)` stops (`nightFade`). `mesopicU` set at `:374`; `duskBlue` tints the land's skylight at `:395`. |
| Frame buffer | `gpu.js:43` `antialias: true`, `alpha: false`; three r187 default `outputBufferType` HalfFloat | Because `outputColorSpace` (sRGB) differs from the working space, three allocates a half-float frame-buffer target with `samples = 4` (`Renderer.js:1888-1910`, `:2932-2938`), renders the scene into it, MSAA-resolves, then runs an output quad (`:2293`, `NodeManager.js:1031`: `renderOutput(NoToneMapping, sRGB)`) to the 8-bit `bgra8unorm` canvas. `renderer.toneMapping` is `NoToneMapping` (never set; default `Renderer.js:267`). |
| Live render | `main.js:170` | `renderer.render(world.scene, camera)` after `world.scene.userData.prerender` (half-res clouds). |
| Shots | `shot.js:13-16, 29-46` | The same path by hand: `RenderTarget(HalfFloat, samples 4)`, then a quad with `renderOutput(NoToneMapping, SRGB)`. |
| Bench | `shot.js:27` `renderOnly` | Renders to the half-float target and **stops**: the output quad is not in `fields.bench` numbers (a small undercount today). |

**Four consequences that shape the design**

1. **The knee is per channel, so it skews hue.** Any pixel with R above 0.75 and G below it drifts toward yellow:
   MEASURED in section 3 (hue 30 -> 58). Our sunsets (the low sun's glow, lit cloud undersides, the sun disc's
   halo) are exactly such pixels. Patry's Ghost of Tsushima talk names the same artifact ("clips saturated colors to
   cyan, magenta, and yellow") and spends a custom tonemapping color space on it (OPENED).
2. **Everything downstream of `shade()` is display-referred and bounded.** `addLamps`, additive glows and the
   dust blend were tuned against that. Moving the knee out means `shade()` returns unbounded radiance and these
   three must change (section 5).
3. **Exposure is split and partly in the wrong place.** Adaptation `A` is a pre-exposure on the light uniforms (it
   has to stay upstream: the stored value must live in a healthy fp16 range, same reason as `lutScale`).
   `u.exposure` is a stray: surfaces only. And `skyGain` 3 and `sunGain` 0.75 together hide a calibration (decision
   2026-12-02: "tuned so the horizon reads ~0.85 luminance like the photos") that really belongs to a camera
   exposure. We do not touch them in this track; we note it.
4. **Hot reload.** `light.js` imports `displayKnee` from `atmosphere.js`, so any knee, mesopic or `shade()` edit
   rebuilds every material (47 programs, ~1 MB of WGSL, 1.5-2.1 s at G1 per `docs/HARNESS.md`, against ~100-170 ms for
   a system edit), and an `atmosphere.js` edit also rebuilds the LUTs.

## 2. Research

### 2.1 three.js r187 (OPENED, read from `node_modules/three/src`)

- Built-in operators registered for WebGPU: Linear, Reinhard, Cineon, ACESFilmic, AgX, Neutral
  (`renderers/webgpu/nodes/StandardNodeLibrary.js:88-93`). Their constants are hard-coded in
  `nodes/display/ToneMappingFunctions.js`: three's AgX is a polynomial approximation of the default contrast curve
  with **no look** (Punchy and the others are not included); Neutral has StartCompression 0.76 and Desaturation
  0.15 exactly as Khronos. ACES is the Hill fit with the 0.6 pre-scale. `CustomToneMapping` exists as an enum but has no
  WebGPU function registered.
- `renderer.toneMapping = X` does not change any material. The tone mapper runs only in the output quad
  (`Renderer.currentToneMapping` is `NoToneMapping` whenever the current target is not the canvas, `:2986-2989`),
  and the quad's cache key is `toneMapping + colorSpace` (`NodeManager.js:1016-1020`): flipping the mapper rebuilds one
  small pipeline. `renderer.toneMappingExposure` is a renderer reference, a uniform: changing it recompiles nothing.
- r187 renamed `PostProcessing` to **`RenderPipeline`** (`renderers/common/RenderPipeline.js`): its `render()` sets
  the renderer's tone mapping to none and the output space to the working space, draws one quad whose fragment is
  `renderOutput(outputNode, toneMapping, outputColorSpace)`, and restores both. `pass(scene, camera)` builds its own
  render target with `samples = renderer.samples` (`PassNode.js:821`), so MSAA is kept. With
  `outputColorTransform = false` we may call `renderOutput` ourselves, anywhere in the chain.
- MSAA: the resolve is the fixed-function `resolveTarget` of the render pass (`WebGPUBackend.js:635-652`), averaging
  samples **before** any shader sees them. `RenderTarget.resolveColorBuffer = false` exists and the WGSL builder can
  already bind a multisampled texture (`WGSLNodeBuilder.js:573-640`, used for MSAA depth). A custom resolve that
  tone-maps each sample and then averages is therefore plausible; whether it works for a color target in r187 is
  **UNVERIFIED** (spike S-G2).
- The canvas is configured `bgra8unorm`, tone-mapping mode `standard` (`WebGPUBackend.js:356`); the HDR (`extended`)
  path exists when `outputType` is HalfFloat. We do not know whether Matt's 5120x1440 panel is HDR; out of scope.

### 2.2 Operators and engines

| Source | Finding | Tag |
| --- | --- | --- |
| Khronos PBR Neutral README | Designed to reproduce base colors of common dielectrics under white light, "no hue shifts" (all change is in the plane of the input and the white axis), continuous derivatives, analytically invertible, output in [0,1]. F90 = 0.04, Ks = 0.8 - F90 = 0.76 (compression starts), Kd = 0.15 (desaturation speed). Below Ks the output is the input minus an offset f (about 0.04 for x >= 0.08: base colors between 0.08 and 0.8 come out as `c - 0.04`). sRGB output only, no gamut mapping. No guidance on lights or sunsets. | OPENED |
| AgX (sobotka/AgX, Blender 4) | The repo README is a pointer, so the design facts are from secondary text: Blender 4.0 made AgX the default view transform and says bright colors go toward white like real cameras; darktable's docs describe a "more graceful path to white" from adjusting primaries before the curve; one artist complaint is that saturated highlights cannot be reached. A Blender developer calls it "not perfect". | SNIPPET |
| ACES hue skews | Per-channel RRT: raising exposure pushes reds toward orange and blues toward magenta; orange goes toward yellow, "ACES turns sunshine lemon yellow"; fixes are chromaticity-preserving renderings (OpenDRT, ACES 2.0 work). | SNIPPET (ACES Central, StudioX docs) |
| Unreal filmic | The default UE tonemapper is an ACES-derived curve with tunable slope, toe, shoulder (our knowledge; the one forum hit asked why blue turns pink). Not re-read. | UNVERIFIED |
| Hable, "Filmic tonemapping with piecewise power curves" | Toe, linear section (slope fixed at 1), shoulder defined in stops; prefers per-channel because luminance-only "adds saturation to shadows and removes it from highlights" and can clip one channel; treats the loss of saturation in overexposed highlights as desirable; says hue preservation after an S-curve is not well defined. The 2010 Uncharted 2 constants (A..F, W = 11.2) used in our port are recalled. | OPENED / constants UNVERIFIED |
| Bruop, tonemapping survey | Per-channel curves shift hue but bright pixels should saturate toward white; luminance-only keeps hue but a bright blue sky stays blue and clamps; curve choice is artistic; suggests local tone mapping as the next step. | OPENED |
| Bruop, exposure | EV100 = log2(L * S / K); exposure H = 1/Lmax; histogram of log luminance, temporally smoothed; clamping happens in the curve stage. | OPENED |
| Lagarde and de Rousiers 2014 (Frostbite) | Physical exposure, K = 12.5; auto-exposure smoothed; a clear sky is about 8000 cd/m2. | VERIFIED in `docs/research/twilight/02-adaptation.md` |
| Fry, "HDR color grading and display in Frostbite" (GDC 2017) | They call it display mapping, not tone mapping: a neutral map with **no toe, no contrast change, no hue shifts, no built-in film look**, a hue-preserving shoulder; it changed the look of legacy assets that exploited old hue shifts, and a hue-preserving shoulder is "not always desirable" for very bright saturated effects. Grading is done in LUTs. | SNIPPET |
| Patry, Ghost of Tsushima (SIGGRAPH 2021) | Per-channel Rec. 709 clips to cyan/magenta/yellow; desaturate-tonemap-resaturate rejected; tested AP0, AP1, Rec. 2020, P3; ACEScg best "but still pushed reds toward yellow"; shipped a custom space from ACEScg with the red primary x moved 0.713 -> 0.75 to stop sunset reds drifting yellow. White balance as a Bradford von Kries matrix folded into the input matrix (free at runtime). Exposure is illuminance-based (avoids an albedo/exposure feedback loop). Local contrast: bilateral grid 64x32x64 in log luminance, about 250 us on PS4 at 1080p; output blends 40% bilateral with 60% wide Gaussian to avoid ringing; contrast formula `Io = c(B-M) + d(Ii-B) + M`; in-game settings 75% high contrast, 100% low. Night: a Purkinje model (Cao 2008, Kirk and O'Brien 2011) in LMSR, a short shader (rsqrt gain, rod-driven delta). Authors still grade with 32^3 LUTs in Photoshop. | OPENED |
| Wronski, exposure fusion local tonemapping (2022) | Merge several synthetic exposures through Laplacian pyramids; runs at 1/4 x 1/4 resolution with guided upsampling; estimates "under 1 ms on previous-generation consoles", not profiled; Gaussian-only blends halo, bilateral rings, guided blurs edges; pushed to extremes it produces dark halos and discontinuities; advice: keep lighting physical, let local tone mapping carry the range, "once you hack your sky lighting model, the sun or artificial lights at sunset will not look correctly". Determinism is not discussed (naive down/upsampling aliases and flickers in motion). | OPENED |
| Unreal 5 local exposure | A post-process "Local Exposure" splits luminance into a base and a detail layer and reduces base contrast (Highlight Contrast, Shadow Contrast) on top of global exposure. Defaults and ranges not found. | SNIPPET |
| Horizon Zero/Forbidden West grading | Not researched this session. | UNVERIFIED |
| Jensen et al. 2000, Kirk and O'Brien 2011 | The mesopic shift we already ship (0.72, 1, 1.86 tint) comes from here. | VERIFIED in twilight lane 02 |

### 2.3 What no source settles for us

Which curve gives Matt's photos' look is empirical. The reference numbers (section 6) were measured from camera JPEGs
whose own tone curve is unknown ("use ratios and hue, not absolute brightness", `reference/README.md`), so we pin
**hue and saturation of the canola, the gold share and the sunset hue**, and leave absolute brightness to exposure.

## 3. Our own numbers (MEASURED, appendix script)

Operators ported from three's TSL source (AgX, ACES, Neutral), our `displayKnee`, a peak-preserving shoulder (below),
and Uncharted 2 with its exposure bias 2. Input: linear radiance, then sRGB-encoded 8-bit. "Reference hue" is the
color's own ratios scaled to peak 1 and encoded: what a hue-true mapper should show. **The radiance values are
illustrative** (lit canola 0.44/0.33/0.006 follows from palette `#b7a014` and the default light at 35 deg; the sunset
values are plausible, not read from the sky). M0 replaces them with a histogram of the real pre-grade frame.

Hue (degrees) and saturation of the output, `GOLD` = passes `isGold` (`src/metric.js`: H 40-65, S > 0.6, V > 0.45):

| Input (linear) | Reference hue | Legacy knee | Neutral | Peak shoulder | ACES (three) | AgX (three) | Uncharted 2 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Canola lit 0.44 0.33 0.006 | 52 | 52 / s0.90 GOLD | 53 / s1.00 GOLD | 52 / s0.90 GOLD | 53 / s0.82 GOLD | 49 / s0.57 no | 53 / s0.90 GOLD |
| Canola +2 stops | 52 | 59 / s0.83 | 50 / s0.64 | 50 / s0.63 | 55 / s0.42 | 49 / s0.35 | 55 / s0.83 |
| Canola +3 stops | 52 | 60 / s0.76 | 48 / s0.44 | 48 / s0.43 | 55 / s0.24 | 50 / s0.25 | 57 / s0.78 |
| Canola -1 stop (shade) | 52 | 52 / s0.92 | 52 / s1.00 | 52 / s0.92 | 52 / s0.98 | 49 / s0.70 | 53 / s0.93 |
| Green crop 0.10 0.20 0.03 | 88 | 88 / s0.61 | 83 / s0.85 | 88 / s0.61 | 88 / s0.69 | 82 / s0.51 | 87 / s0.60 |
| Sunset orange 3.0 1.2 0.25 | 30 | **58** (yellow) | 26 | 26 | 43 | 33 | 40 |
| Sunset red band 2.5 0.6 0.15 | 21 | **39** | 16 | 16 | 35 | 24 | 29 |
| Sunset peach cloud 2.0 1.4 0.9 | 31 | 53 / s0.06 | 30 / s0.26 | 30 / s0.25 | 35 / s0.07 | 31 / s0.11 | 35 / s0.18 |
| Night blue 0.004 0.005 0.012 (sRGB) | 230 | 13,16,29 | **0,4,22** | 13,16,29 | 2,3,10 | 3,7,22 | 10,12,24 |
| Dusk mauve 0.04 0.035 0.07 (sRGB) | 250 | 56,53,75 | **30,21,58** | 56,53,75 | 40,36,63 | 61,60,85 | 49,45,65 |
| Red beacon 6 0.1 0.05 | 3 | 255,89,63 | 254,175,174 | 255,177,176 | 255,196,138 | 255,188,167 | 255,77,55 |

What this says:

- **Canola survives anything that is identity below 0.75** (legacy, Neutral, peak shoulder, and Hable at its own
  scale): hue 52-53, S 0.90-1.00. AgX drops S to 0.57 at the same exposure and fails the metric; ACES keeps the hue
  (52-55) but loses saturation as the field gets brighter (0.82 at +0, 0.63 at +1, 0.42 at +2). So the feared
  "yellow skews green or orange" is, for these curves, mostly **desaturation**, plus a slight drift: the per-channel
  knee drifts toward green-yellow (59-60) when canola is 2-3 stops hot, the peak shoulder toward orange (48-50)
  because it desaturates toward white.
- **Sunsets are where the legacy knee is wrong**: orange 30 -> 58 and red 21 -> 39. The peak shoulder and Neutral
  keep them at 26 and 16 (the small drop below the reference is the desaturation toward white). ACES moves them to
  43 and 35 (orange toward yellow, as the ACES Central reports say).
- **Night and dusk need identity below the knee.** Neutral's black offset (`x - 6.25x^2` below 0.08) crushes our night
  blues to 0,4,22 and doubles the saturation of the dusk mauve; the twilight look targets say sky is never below
  8-12 per channel at -12 deg (`docs/research/twilight/03-look.md` section 3). ACES darkens them 3-5x and AgX about 2x.
- **Saturated lamps need a gentler desaturation.** A red beacon at radiance 6 desaturates to pink under the
  Neutral-style shoulder (43% toward white). The beacons are display-authored sprites today, so this only bites if
  they are re-authored physically; keep `shoulderDesat` a param (0.15 is Neutral's; Fry warns a hue-preserving
  shoulder is not always desirable for very bright saturated effects).

## 4. Options compared

Curves marked "own pass" run in a pass we write; "renderer" means `renderer.toneMapping` (three's output quad).

| # | Option | Look | Hue: canola gold / orange sunset / night blue | Cost at 5120x1440 | Reversibility | Golden determinism | Hot-reload impact |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | **Legacy**: per-material per-channel knee in `shade()` | Flat, neutral, saturated mids; highlights go yellow-white | gold kept (below knee) / **skews yellow (30 -> 58)** / kept | Knee ALU in every fragment, including the canola's overdraw (the code once measured ~0.3 ms unbranched for the mesopic part alone, `atmosphere.js:325`); output pass already paid | Nothing to revert; any change edits `shade()` | Byte-identical today (G1 `91dc4d4b`) | **Bad**: knee, mesopic or `shade()` edit rebuilds ~47 programs, 1.5-2.1 s |
| 2 | `renderer.toneMapping = NeutralToneMapping` | Product-photo neutral; mids shifted by -0.04 offset | gold kept (S 1.00) / kept (16-26) / **crushed (0,4,22)** | One output quad that already exists: ALU only (est. < 0.05 ms, UNVERIFIED) | One line, one uniform for exposure; constants hard-coded in three | Deterministic; new hashes | One small pipeline (~100 ms est.); constants not editable without our own copy |
| 3 | `renderer.toneMapping = AgXToneMapping` | Filmic, soft, low saturation, "path to white"; three's version has no look | **gold lost (S 0.57, fails the metric)** / OK (24-33) / darker | As 2 | As 2 | As 2 | As 2 |
| 4 | `renderer.toneMapping = ACESFilmicToneMapping` | Contrasty, punchy mids, strong hue skew | gold keeps hue, S 0.82 and falls fast / **skews (21 -> 35-43)** / darker | As 2 | As 2 | As 2 | As 2 |
| 5 | Own pass, Uncharted 2 curve (per channel, toe) | Filmic with a toe; mid-tones darker (canola 177 -> 143 at the same exposure) | gold kept / skews 30 -> 40 / kept | As 2 | Fully ours | Deterministic | One small pipeline, params live |
| 6 | **Own pass, peak-preserving shoulder** (identity below 0.75, ratios kept, desat to white) + mesopic + exposure + look block | Today's look below the shoulder, no hue skew above | **gold identical to legacy / 30 -> 26 / identical** | One quad (exists); moves ALU out of every material (likely a net saving, measure at M2) | Param `grade` 0/1, `shoulder*`, `look`; curve selector can hold options 2-5 for A/B | Deterministic; legacy mode byte-identical; new mode one re-baseline | **Good**: edits to the grade recompile one pipeline; only `shade()` loses the knee once |
| 7 | 6 + **local exposure** (log-luminance base/detail, mip-chain blur, Tsushima's `c(B-M)+d(I-B)+M`) | Photographic: lifts the dark land under a bright sky, compresses the glow; answers "fix is exposure adaptation in the grade layer" for twilight clouds | Ratio-preserving gain: hue kept | + a downsample chain and a gain lookup: est. 0.1-0.3 ms (Tsushima: 0.25 ms bilateral grid on PS4 at 1080p; Wronski: under 1 ms on last-gen at quarter resolution; neither measured on our GPU, UNVERIFIED) | A param (`localContrast` 1 = off) | Deterministic if the blur is a fixed mip chain (no float atomics; integer fixed-point atomics would also be exact); no history | As 6 |
| 8 | 6 + custom primaries or a 3D LUT (Tsushima, Frostbite) | Painterly or filmic by authoring; white balance free | Depends on authoring; primaries move reds (Patry: 0.713 -> 0.75) | One 3D texture tap (~0.03 ms est.) | Swap the LUT | Deterministic | LUT swap is a texture upload, no recompile |

**Not an option now:** auto-exposure by histogram or temporal smoothing (history breaks single-frame determinism,
pillar 2; our exposure is already a deterministic CPU function of the sun). Deferred-lite lighting (ROADMAP "Loop"):
orthogonal and compatible, its lighting pass can host the grade later; it is the only route to ~0.5 s reloads for
`light.js` edits but is Matt's call.

## 5. Recommended design

### 5.1 Layout

```
scene materials:  shade() -> unbounded radiance (lighting + aerial perspective, x A pre-exposure already in the uniforms)
        |
        v   RGBA16F render target, 4x MSAA, depth       (owned by grade.js; live view and shots both use it)
   resolve (fixed function, linear HDR)
        |
        v   one full-screen quad (grade.js)
   c = max(rt.rgb, 0) * 2^ev                  // global exposure: the old u.exposure moves here
   c = mesopic(c)                             // moved from displayKnee, same math, same uniform-branch skip by day
   c = shoulder(c)                            // peak-preserving, identity below `shoulderKnee`
   c = look(c)                                // saturation, contrast, split tint: identity in the photo look
   (dither)                                   // optional, IGN keyed on pixel coordinates only (no time)
   renderOutput(c, NoToneMapping, sRGB)       // the sRGB encode three already does
        |
        v   canvas (live) or 8-bit target (shot)
```

`grade.js` is a leaf: only `main.js`, `shot.js` and the bridge import it. It reads its params from `u`
(`window.__fieldsU`, like every other param), so an edit to it re-executes `main.js` and `shot.js` but no system
factory: `hot()` (`hot.js`) keeps every cached system and its compiled pipelines. Two ways to host it, both on r187
APIs: (a) `RenderPipeline` with `pass(scene, camera)` (canonical, MSAA kept), or (b) extend what `shot.js` already does
(own `RenderTarget` plus `QuadMesh`) to the live view, which removes the live/shot divergence. We prefer (b): the
clouds' `prerender` hook and our camera plumbing already run around `renderer.render`, and one function
`grade.render(scene, camera, w, h, target)` serves `main.js`, `capture` and `renderOnly` (which then includes the
output pass in `fields.bench`).

### 5.2 The shoulder (the only new math)

```
peakKnee(c, k = 0.75, desat = 0.15):
  p = max(c.r, c.g, c.b)
  if p <= k: return c                              // identity: canola, night, dusk untouched
  np = k + (1-k) * (1 - exp(-(p-k)/(1-k)))         // today's knee, applied to the peak only
  c *= np / p                                      // ratios (hue, saturation) kept
  g = 1 - 1/(desat*(p - np) + 1)                   // Khronos Neutral's desaturation toward white
  return mix(c, np, g)                             // np = the gray of the same peak
```

It is Neutral's shoulder with our exponential knee and without Neutral's black offset. Properties measured above:
identical to legacy for peak <= 0.75 (so the gold metric, the pixel hash of unlit-by-HDR pixels and the night look are
unchanged), sunset hues within 5 degrees of their reference. `desat = 0` gives pure ratio preservation; larger values
give the "path to white".

### 5.3 What lives where

| Concern | Lives in | Notes |
| --- | --- | --- |
| Sun/ambient/sky gains, LUT bake, adaptation `A`, `landDusk`, `nightFade`, `duskBlue` | `world.js` + uniforms, as today | `A` is a **pre-exposure**: it must stay upstream so the RT stores healthy fp16 values (night sky radiance is 1e-5 to 1e-7 of day, fp16 subnormal range). Name it `preExposure` in comments. |
| Global exposure (`exposure` panel param) | grade pass, `ev` | `.mul(u.exposure)` leaves `light.js:30`. Meaning changes from "surfaces only" to "everything"; at the default 1.0 nothing moves. |
| Knee / shoulder, highlight desaturation | grade pass | `displayKnee` and `mesopicU` leave `atmosphere.js`; six call sites lose the call (`light.js:34`, `sky.js:74`, `dust.js:76`, `slough.js:208`, `roadmesh.js:116`, `lakes.js:48`). |
| Mesopic blue shift | grade pass | Needs the radiance after exposure; moving it post is strictly better than inside each material (the canola's overdraw skip is moot). `world.js:374` writes `u.mesopicNow` instead of the module uniform. |
| Color grade (saturation, contrast, tint, white balance) | grade pass `look` | Identity in `photo`; presets for the painterly alternatives are small param sets, not code. |
| Lamps | `nightpool.js` `addLamps` | Becomes `s + E*a` (radiance add) in grade mode; keep the old form under the legacy branch. |
| Stars, moon, aurora, glow sprites | unchanged now | Authored at display level against black, not adapted (twilight SYNTHESIS: "revisit if the grade layer lands"). Follow-up M5: author them physically and let the one exposure move them. |
| Local exposure | grade pass, second stage, off by default | The remaining half of "fix is exposure adaptation in the grade layer": global adaptation is done on the CPU; what is left is the land and clouds being dark *against* the sky (twilight 03: land 2-4 stops under the sky is the target, but clouds in the Earth's shadow read as a dull gray). |

**Delete from `shade()`:** the `u.exposure` multiply, the `displayKnee` call and (after sign-off) the legacy branch
below. `shade()` shrinks to lighting plus aerial perspective, which is what the roadmap's deferred-lite pass wants.

### 5.4 Old versus new (A/B without recompiling)

One param, `grade`: 0 = legacy, 1 = new (default 0 until Matt says). Implemented as one uniform.

- In `shade()` and the five other sites: `If(u.grade.lessThan(0.5), () => out.assign(legacyKnee(out)))`, a uniform
  branch (the pattern `displayKnee` already uses for mesopic). One rebuild of all materials, once, at M1.
- In `addLamps`: `select(u.grade, s + E*a, legacyForm)`.
- In the grade pass: `grade` 0 means identity plus the sRGB encode, so **legacy mode reproduces today's pixels
  exactly** (G1 hash `91dc4d4b` and the rest of the goldens); `grade` 1 turns on exposure, mesopic, shoulder and look.
- Panel: one toggle plus `shoulderKnee`, `shoulderDesat`, `ev`, `look`. Toggling is instant (`fields.set({grade: 1})`);
  `fields.diff('a','b')` already makes the heatmap.
- Directive 6: when Matt approves, delete the legacy branches in the same commit that makes `grade` 1 the only path.

### 5.5 Photographic versus painterly (the reversible call)

The look block is the reversible part. Photo = identity block with the shoulder only. Painterly knobs, each a
uniform: saturation about luma, contrast about a mid-gray pivot, a shadow tint toward blue-violet and highlight tint
toward warm (Tsushima's "blue-violet shadows, warm rim", twilight 03 section 3), and an optional curve selector
(shoulder / Neutral / ACES / AgX / Uncharted 2, all in one small pipeline) for A/B. Cost of the selector is one uniform
branch; a LUT slot (option 8) is added only if Matt asks for authored grades.

### 5.6 Risks and mitigations

1. **HDR MSAA resolve.** The hardware resolve now averages unbounded radiance. An edge pixel half covered by sky at 2.0
   and a dark tree at 0.02 resolves to 1.01, which the shoulder maps to ~0.91, where the old per-sample-then-average
   result was ~0.47: the silhouette edge looks lighter and less antialiased. It only occurs where one side exceeds the
   knee (sun halo, lit cloud tops, sunset glow against bluffs; the day sky at ~0.85 luminance is mostly below it).
   Measure with `fields.diff` on bluff/sky and sunset edges at M2; if visible, run spike S-G2 (custom resolve:
   `resolveColorBuffer = false`, tone-map each sample from the multisampled texture, average) or limit the damage with
   a hue-preserving soft cap in `shade()` at the very high end.
2. **Display-referred authoring** (`addLamps`, additive glows, dust, cloud billows blending toward `ap`): rewrite
   `addLamps`, re-view N1-N5, T1, D1, K1; sprites keep working because the shoulder is near identity for their values.
3. **Negative radiance**: `clouds.js:401` says the half-float cloud term may go negative; the grade pass clamps
   `max(c, 0)` first (the knee never saw negatives because `min(c,k)` passed them through, then sRGB clamped).
4. **Banding at 8 bits** in the dark sky gradient (the twilight lane flagged it at 2^11 gain): if N1/T1 show bands at
   5120x1440, add a deterministic dither (interleaved gradient noise keyed on pixel coordinates, no time term). It
   changes every pixel by up to 1 level, so it is off in legacy mode and its own re-baseline.
5. **Cost claims are estimates.** Arithmetic: 5120x1440 is 7.37 Mpx; reading RGBA16F is 59 MB and writing RGBA8 is 29 MB per
   frame, about 0.1 ms at ~900 GB/s (memory bandwidth of the 5070 Ti recalled, UNVERIFIED), and the existing output
   quad already does all of it. M0 and M2 replace the estimate with `fields.bench` A/B.
6. **`fields.calibrate()` (S14)** checks 14 swatches exactly; it must run with the shoulder bypassed
   (`shoulderKnee >= 1`, guarded against the divide) or against the new expected values.

## 6. Milestones and exit checks

No durations: each is small and independent; we commit at each green step.

**M0: measure before touching anything.** (a) Add the output quad to `renderOnly` and bench G1, G2, T1, C1 with and
without it: the real cost of today's output pass. (b) A bridge call that reads pre-grade radiance percentiles and the
fraction of pixels with peak > 0.75 at C1 (sun 8 deg), a new sunset view S0 (sun 0.3 deg, looking at it: Matt's live
setting) and T1. Exit: numbers in `docs/HARNESS.md`; the table in section 3 re-run with real radiance.

**M1: host the pass, change nothing.** `grade.js`: own RGBA16F x4 target, quad with `renderOutput(NoToneMapping, sRGB)`,
used by the live loop, `capture` and `renderOnly`; param `grade` added but unused. Exit: golden hashes **identical** to
today (G1 `91dc4d4b`, G2-G4, T1, N1) in live and shot; `fields.determinism()` passes; bench Delta <= 0.1 ms; `shaderErrors`
empty; hot reload of a grade-only edit measured (target: one pipeline, < 300 ms; log `fields.compileStats()`).

**M2: scene-referred output, legacy still available.** `shade()` and the five sites skip the knee when `grade` is
1; `addLamps` gets the radiance form; grade pass does `max(c,0)`, exposure, mesopic, shoulder. Exit: in `grade` 0 the
hashes are unchanged (the uniform branch costs nothing visible: bench within noise of M1); in `grade` 1:
- G1 and G2 gold share within 0.5 point of 95.9% (distant) and 93.9% (mid) (`docs/HARNESS.md` gold table), photo
  ranges 95-98% and 45-98% (`src/metric.js`); box medians of canola within 2 levels per channel of `#b7a014` /
  `#a5900f` hue (~52) and saturation >= 0.88; near-canola and gap boxes unchanged within 2 levels (`#605804`-`#877003`,
  `#2e2d04`-`#4c4701`).
- Everything else measured against reference: ditch grass `#454c0f`, pasture `#858844`, asphalt `#737370`, cloud
  base `#5d7a8d`, bluff/sky value 0.17 (photo 0.10) all unchanged (they are below the shoulder).
- Sunset: at C1/S0 the brightest sun-side band has hue 15-45 degrees and S >= 0.4 (twilight 03 target 3, `#f0a070` at
  -2 deg is hue ~24), where legacy reads ~58; the sun disc is white with a warm halo, no yellow ring.
- Night: T1 (-5) and N1 (-18): sky stays 8-30 per channel at -12 (`twilight/03` target 9), mauve at -5 unchanged (56,53,75
  class), lamps and beacons keep their hue (red stays red within 10 degrees), N4/N5 lit pools look like today within a
  visible A/B (`fields.diff`).
- Edges: bluff/sky and sunset-edge heatmaps show no widened bright rim (risk 1); otherwise S-G2.
- Bench: frame time at G1/G2 not worse than M1; expected better where the canola overdraws (the moved knee).
- `fields.compileStats()`: knee/shoulder edit reloads in grade-pass time, not 1.5 s.

**M3: exposure and cleanup.** `.mul(u.exposure)` and the `mesopicU`/`displayKnee` exports leave `shade()`/`atmosphere.js`;
panel `exposure` drives `ev`; dither if banding was seen; `calibrate()` adapted. Exit: calibrate green; no importer of
`atmosphere.js` for display math; light.js edit reload time recorded (the WGSL change is smaller, still ~1.5 s until
deferred-lite).

**M4: look block and curve selector.** Saturation, contrast, tint, `look` presets, optional curve selector (Neutral,
ACES, AgX, Uncharted 2) for A/B. Exit: a contact sheet of C1, S0, T1, N1, G1 under photo and one painterly preset
for Matt; `look: photo` hash equals M3's.

**M5: twilight local exposure and physical lamps.** Local exposure with a fixed mip-chain blur (no atomics, no
history), off by default; stars, moon and lamps authored physically so the one exposure moves them. Exit: at -4 and -6
deg the land sits 2-3 and 3-4 stops under the horizon sky (twilight 03 targets 2) *and* shadowed clouds read lighter
than the zenith where the sky glow lights them (03 section 4); no halos on bluff edges; `fields.determinism()`
passes; cost within the estimate (< 0.3 ms) or the feature stays off.

**Spikes:** S-G1 per-sample Purkinje in the grade pass at Tsushima's rod-gain shader against our mesopic (only if Matt
dislikes the blue); S-G2 custom MSAA resolve (see risk 1).

## 7. Open, for Matt

- The look call (photographic neutral vs painterly) is deferred to M4 on purpose: M1-M3 keep today's look below 0.75.
- `grade` default stays 0 until he has seen the sunsets side by side.
- `exposure` will mean "whole frame" after M3; his saved URLs with `exposure != 1` will look different in the sky.
- `skyGain` 3 and `sunGain` 0.75 are an exposure hidden in the light model; a later pass could make the model
  physical and let `ev` carry it. Not proposed now.

## Appendix: the comparison script (MEASURED figures)

Plain Node, no dependencies; matrices are column-major as in three's `mat3(vec3...)`.

```js
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const mulM=(m,v)=>[m[0]*v[0]+m[3]*v[1]+m[6]*v[2], m[1]*v[0]+m[4]*v[1]+m[7]*v[2], m[2]*v[0]+m[5]*v[1]+m[8]*v[2]];
const oetf=x=>x<=0.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-0.055;
const knee=(c,k=0.75)=>c.map(v=>{const o=Math.max(v-k,0);return Math.min(v,k)+(1-k)*(1-Math.exp(-o/(1-k)));});
function neutral(c){const S=0.76,D=0.15,x=Math.min(...c),off=x<0.08?x-6.25*x*x:0.04;c=c.map(v=>v-off);
 const p=Math.max(...c);if(p<S)return c;const d=1-S,np=1-d*d/(p+d-S);c=c.map(v=>v*np/p);const g=1-1/(D*(p-np)+1);return c.map(v=>v+(np-v)*g);}
function peakKnee(c,k=0.75,desat=0.15){const p=Math.max(...c);if(p<=k)return c;const np=k+(1-k)*(1-Math.exp(-(p-k)/(1-k)));
 c=c.map(v=>v*np/p);const g=1-1/(desat*(p-np)+1);return c.map(v=>v+(np-v)*g);}
function aces(c){const I=[0.59719,0.07600,0.02840,0.35458,0.90834,0.13383,0.04823,0.01566,0.83777],
 O=[1.60475,-0.10208,-0.00327,-0.53108,1.10813,-0.07276,-0.07367,-0.00605,1.07602];
 c=mulM(I,c.map(v=>v/0.6)).map(v=>(v*(v+0.0245786)-0.000090537)/(v*(0.983729*v+0.4329510)+0.238081));return mulM(O,c).map(v=>clamp(v));}
function agx(c){const to2020=[0.6274,0.0691,0.0164,0.3293,0.9195,0.0880,0.0433,0.0113,0.8956],
 inset=[0.856627153315983,0.137318972929847,0.11189821299995,0.0951212405381588,0.761241990602591,0.0767994186031903,0.0482516061458583,0.101439036467562,0.811302368396859],
 outset=[1.1271005818144368,-0.1413297634984383,-0.14132976349843826,-0.11060664309660323,1.157823702216272,-0.11060664309660294,-0.016493938717834573,-0.016493938717834257,1.2519364065950405],
 to709=[1.6605,-0.1246,-0.0182,-0.5876,1.1329,-0.1006,-0.0728,-0.0083,1.1187],MIN=-12.47393,MAX=4.026069;
 c=mulM(inset,mulM(to2020,c)).map(v=>clamp((Math.log2(Math.max(v,1e-10))-MIN)/(MAX-MIN)));
 c=c.map(x=>{const x2=x*x,x4=x2*x2;return 15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+0.4298*x2+0.1191*x-0.00232;});
 return mulM(to709,mulM(outset,c).map(v=>Math.pow(Math.max(0,v),2.2))).map(v=>clamp(v));}
function hable(c,bias=2){const f=x=>((x*(0.15*x+0.05)+0.004)/(x*(0.15*x+0.5)+0.06))-0.02/0.30,W=f(11.2);return c.map(v=>clamp(f(v*bias)/W));}
// hsv(), isGold() as src/metric.js; inputs: [0.44,0.33,0.006] canola, [3,1.2,0.25] sunset orange, etc.
```

The ACES matrix order follows three's `mat3(...)` argument order for scalars; if a future run disagrees with three's
own output, check that first. (A first run transposed the AgX inset and outset matrices, which showed as a blue 18%
gray; every figure in section 3 is from the corrected run.)
