# Twilight 02: exposure and eye adaptation across sunset

Problem: at fixed exposure the sky and land go black about 1-2 degrees after sunset. We want a deterministic
adaptation factor driven by sun elevation (and moon), computed on the CPU, plus optional scotopic color.
Tags: VERIFIED = we read the primary source this session. SOURCE = stated by a source we only saw in search
snippets. UNVERIFIED = recalled or inferred; check before relying on it.

## 1. How engines do exposure

**Physical camera math (Filament, Frostbite).**
- VERIFIED: `EV = log2(N^2/t)`, `EV100 = log2(N^2/t) - log2(S/100)`, scene meter `EV100 = log2(L * 100 / K)` with
  K = 12.5, so `L = 2^(EV100 - 3)`. Exposure compensation: `EV100' = EV100 - EC`.
  [Filament: physically based camera](https://google.github.io/filament/Filament.md.html)
- VERIFIED: saturation-based exposure `L_max = 1.2 * 2^EV100`; the shader multiplier is
  `exposure = 1 / (1.2 * 2^EV100)`, and the text says the factor can be precomputed on the CPU. Frostbite uses the
  same relation.
- VERIFIED: Frostbite table (K = 12.5), EV100 to luminance in cd/m2: -4 = 0.008, 0 = 0.125, 3 = 1, 7 = 16,
  10 = 128, 13 = 1024, 16 = 8192. Auto value is `EV100 = log2(Lavg * S / K)`; a raw average of log luminance is
  unstable under flickering lights and highlights, so it is smoothed.
  [Lagarde and de Rousiers 2014, course notes v3.2](https://seblagarde.wordpress.com/wp-content/uploads/2015/07/course_notes_moving_frostbite_to_pbr_v32.pdf)
- VERIFIED (Frostbite): emissives are authored in EV or cd/m2 so bloom strength stays consistent between day and
  night. A correctly reconstructed clear sky is about 8000 cd/m2, overcast about 2000, street-lit night scenes 3000
  to 5000, the moon about 2500.

**Unreal.**
- VERIFIED: auto exposure is in EV100 with Min EV100 and Max EV100 (min "typically negative", max "typically
  positive"), a 64-bin histogram (default; Low and High percent about 70-80 and 80-95), an Exposure Compensation
  Curve mapping average scene EV100 (x) to a compensation (y), and Speed Up and Speed Down in f-stops per second,
  with Down slower than Up. Numeric defaults are not on the page.
  [UE auto exposure](https://dev.epicgames.com/documentation/en-us/unreal-engine/auto-exposure-in-unreal-engine),
  [UE physical lighting units](https://dev.epicgames.com/documentation/en-us/unreal-engine/using-physical-lighting-units-in-unreal-engine)
- SOURCE: a community derivation puts midday near EV100 15-18 and moonlight (0.1 lux) near -8 at the low end.
  Exact UE limits are UNVERIFIED.
  [dev.to write-up](https://dev.to/taku25/balancing-physically-accurate-lighting-and-symbolic-vfx-in-unreal-engine-3fn3)
- Takeaway: the **Compensation Curve** is the engine-standard way to get partial adaptation. Our function below is
  that curve, driven by sun elevation instead of a measured average.

**Unity HDRP.**
- VERIFIED: modes Fixed, Automatic (Limit Min and Limit Max in EV100), Curve Mapping (a curve from current scene
  exposure to desired exposure), Use Physical Camera; Compensation offsets the result. Progressive adaptation has
  Speed Dark to Light and Speed Light to Dark, and the docs recommend the lower value for light to dark because the
  eye adapts to darkness more slowly. Defaults are not on the page.
  [HDRP exposure reference](https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@16.0/manual/reference-override-exposure.html),
  [HDRP exposure override](https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@17.0/manual/Override-Exposure.html)
- SOURCE: a Unity issue report says about EV100 16 is needed to expose direct daylight.

**Bevy.**
- SOURCE: `AutoExposure` default `range` -8..8 EV, `filter` 0.10..0.90 of the histogram, `speed_brighten` 3.0 and
  `speed_darken` 1.0 f-stops per second, `exponential_transition_distance` 1.5, plus a compensation curve and metering
  mask (from a mirror of Bevy's `settings.rs`; versions vary).
  [settings.rs mirror](https://librepvz.github.io/librePvZ/src/bevy_core_pipeline/auto_exposure/settings.rs.html)

**Why engines clamp, and why full adaptation looks wrong.**
- VERIFIED that every engine above exposes min and max EV and a compensation curve. The rationale is our synthesis:
  an unclamped meter lifts a night scene to mid-gray, so the picture stops saying "night", and it amplifies LUT
  noise and quantization. Jensen et al. give the viewer-side reason (section 2).
- Our case drops the engines' asymmetric speeds: with no time state there is nothing to ease.

## 2. Partial adaptation and perceptual night rendering

- VERIFIED: Jensen, Premoze, Shirley, Thompson, Ferwerda, Stark, "Night Rendering" (Utah UUCS-00-016, 2000) says
  tone mapping should suggest the experience of the scene to "a viewer adapted to the display environment", i.e. the
  picture should look like night "to an observer that is not dark adapted". That is the core argument for partial
  adaptation: the viewer sits at a 100-300 cd/m2 screen and is photopic, so full compensation would lie.
  [UUCS-00-016](https://users.cs.utah.edu/docs/techreports/2000/pdf/UUCS-00-016.pdf)
- VERIFIED (Jensen fig. 2): log cd/m2 ranges: starlight about -6 to -4, moonlight about -4 to -2, indoor lighting
  about 0 to 2, sunlight about 6 to 8. Scotopic means poor acuity and no color; mesopic is about 0.01 to 4 cd/m2.
- The request cites "Jensen et al. 2000, A Tone Mapping Algorithm for Night Scenes". We found no paper with that
  title; the matching work is the tech report above, plus the SIGGRAPH 2001 sky paper
  ([A Physically-Based Night Sky Model](https://graphics.cs.yale.edu/node/175)). Thompson et al. 2002 was not read.
- UNVERIFIED: "adapt with an exponent below 1 in log space" and "night 2-4 stops darker than day on screen" are
  common practice we could not tie to a primary source. They match a UE or HDRP compensation curve with slope
  between 0 and 1, and we adopt them as tunable defaults, not published numbers.
- Pattanaik et al. 2000 and Krawczyk et al. 2005 (time-dependent adaptation, acuity and glare in real-time night
  tone mapping) are the usual references. Krawczyk's PDF returned 403; we read only the abstract.
  [Krawczyk project page](https://resources.mpi-inf.mpg.de/hdr/peffects)

### Blue shift (Jensen 2000), VERIFIED from the report text
- Rod saturation `s` in [0,1] from luminance Y in cd/m2. `s = 0` fully scotopic, `s = 1` photopic:
  - `s = 0` if `log10(Y) < -2`
  - `s = 3t^2 - 2t^3` with `t = (log10(Y) + 2) / 2.6` if `-2 <= log10(Y) <= 0.6`
  - `s = 1` otherwise (mesopic band: 0.01 to about 4 cd/m2).
- Blend in xyY: `x = (1-s)*xb + s*x`, `y = (1-s)*yb + s*y`, `Y = 0.4468*(1-s)*V + s*Y`, with target hue
  `(xb, yb) = (0.25, 0.25)`. V is the scotopic luminance; 0.4468 is Y/V for a uniform white field. The hue came from
  ten realist night paintings (mean chromaticity about (0.29, 0.28), sd 0.03). The authors state there is too little
  quantitative data on the blue-rod effect, so the hue is empirical. Their images without blue shift "look too red
  (warm) and saturated".
- UNVERIFIED (the equation is an image in the PDF): scotopic luminance from XYZ,
  `V = Y * (1.33 * (1 + (Y + Z) / X) - 1.68)`. Check against the report before coding it. For a renderer with no
  spectra, a stand-in is `V = dot(rgb, (0.05, 0.40, 0.85))` (our approximation: rods peak near 507 nm, so green and
  blue carry V and red almost none), scaled so white gives V = Y_white / 0.4468.
- Loss of acuity: Jensen uses an edge-preserving spatially varying blur, because plain low-pass gives "an
  unsatisfactory blurry appearance". We skip it.

### Kirk and O'Brien 2011 (mesopic), VERIFIED from the thesis text
- Rod response `q_rod` is added to the opponent channels in proportion to a sensitivity-regulated cone response, with
  channel scales x = y = 15 and z = 5, fitted constants alpha1 = 1.111, alpha2 = 0.939, alpha3 = 0.4, alpha4 = 0.15,
  beta = 0.619, and cone maxima l = 0.637, m = 0.392, s = 1.606. It wants spectra or a learned RGB-to-rod map, so it
  is heavier than we need.
  [Kirk and O'Brien, EECS-2011-91](https://www2.eecs.berkeley.edu/Pubs/TechRpts/2011/EECS-2011-91.pdf)
- We use Jensen's cheap model; Kirk is the reference to validate the hue.

## 3. Sky papers: twilight, night, exposure

- VERIFIED: Hillaire 2020 assumes a set of directional lights "e.g. a sun and a moon" and a virtual planet with a
  diffuse ground albedo. It keeps Earth shadowing that Elek's reduced LUT drops, and shows a 150 degree view with the
  sun below the horizon revealing the Earth's shadow, noting "various exposures are used in this figure to ensure
  that visuals are readable". That is its only exposure remark: the author re-exposed by hand, so the LUT brings no
  adaptation of its own.
  [Hillaire, EGSR 2020](https://diglib7.eg.org/bitstream/handle/10.1111/cgf14050/v39i4pp013-022.pdf)
- UNVERIFIED: beyond the general isotropic-phase multiple scattering approximation, we found no discussion of
  multiple scattering at negative elevation, and no night sky (stars, airglow, zodiacal light) in the paper.
- VERIFIED: the Frostbite 2016 sky talk covers Sun, Moon and Stars. Moon: 0.26 lux ground illuminance, 3658 cd/m2
  luminance. The sun must not bloom the picture at low exposure (dusk, dawn). Stars: sprites, total irradiance about
  3e-2 W/m2 from Jensen et al. 2001. Moon and stars live in the sky cubemap so they show in reflections.
  [Frostbite sky and clouds](https://media.contentapi.ea.com/content/dam/eacom/frostbite/files/s2016_pbs_frostbite_sky_clouds.pdf)
- SOURCE: Jensen et al. 2001 is the reference night sky (moon, Yale Bright Star Catalog stars, zodiacal light,
  airglow). UNVERIFIED: Bruneton's precomputed model handles twilight; we did not read it for exposure notes.

## 4. Recommendation for fields

### Reference illuminances (UNVERIFIED approximations, widely tabulated, e.g. [Wikipedia: Lux](https://en.wikipedia.org/wiki/Lux))

| Sun elevation | Illuminance on ground | Stops below sunset |
|---|---|---|
| +60 (noon) | about 100000 lx | n/a (day) |
| 0 (sunset) | about 400 lx | 0 |
| -6 (end of civil twilight) | about 3.4 lx | 6.9 |
| -12 (end of nautical) | about 0.01 lx (rough) | 15 |
| -18 (astronomical) | about 0.001 lx or less (starlight, airglow) | 18.6 |
| high full moon | about 0.1 to 0.3 lx (Frostbite 0.26) | 10.5 to 11 |

Filament's text calls a full moon 1 lx, which is high; we trust Frostbite and Jensen (0.2 lx). Between 0 and -12 the
fall is roughly 1.2 to 1.4 stops per degree (derived from the table, UNVERIFIED).

### Formula (CPU, per frame; a pure function of sun elevation, moon elevation and phase)

```
E_sun(h) = log-linear interpolation of the table, h in degrees; for h >= 0 use E(0) = 400
E_moon   = 0.26 * phaseIllum * clamp(sin(moonElev), 0, 1)      // lux; 0 when the moon is down
E_floor  = 0.001                                               // starlight and airglow
E_total  = max(E_sun(h), E_moon, E_floor)
x        = log2(400 / E_total)         // stops of illuminance lost since sunset; 0 for h >= 0
N        = 4.0                         // stops the screen may get darker than at sunset (tune 3 to 6)
S(x)     = N * (1 - exp(-x / N))       // screen drop: slope 1 near the horizon, saturates at N
B        = clamp(x - S(x), 0, B_max)   // exposure boost in stops; B_max = 14
adapt    = 2^B                         // multiply scene radiance, before the knee
```

Worked values with N = 4: -6 degrees gives x = 6.9, B = 3.6 stops (about 12x); -12 gives x = 15, B = 11.1 (about
2200x); full moon high gives x = 10.6, B = 6.7; deep starlit night gives x = 18.6, B = 14 (clamped; the screen
then sits about 4.6 stops under sunset). At sunset and above B = 0, so today's day look is untouched. B_max = 14 is a
16384x gain: fine in fp16 and fp32, but we must check LUT noise and quantization at that gain.

Why this shape:
- Slope 1 near the horizon (B stays small) keeps early dusk as it is; the slope of S falls to 0 so night is bounded.
  This is a compensation curve with effective exponent below 1, the UE and HDRP model.
- The moon term sets E_total, so a moonlit night gets less boost; its own radiance is already brighter, so we do not
  double count it.
- No time state: scrubbing time is stable and every frame is reproducible.
- E_sun is piecewise log-linear; smooth the knots (monotone cubic or smoothstep in log space) so B has no visible
  derivative kinks.

Preferred refinement: replace E_sun with zenith sky luminance sampled from our own LUT parameters (a small baked
table by elevation, generated once from the renderer). Then x follows what our ozone and aerosol settings do, not a
textbook table.

### What to apply it to
- Apply `adapt` to the whole scene radiance: sky, land, clouds, fog, stars, moon, lights, and the bloom input. It is a
  camera or eye property, so everything shares it. Engines do this: exposure is global, and lamps authored in physical
  units look brighter against a dark night for free, because only the exposure moved and the lamp radiance did not
  (a 5000 cd/m2 street lamp at 2^11 saturates and blooms, as in life).
- Stylized stars or a moon disc authored as a display level, not physical radiance: divide by `adapt`, or add them
  after the multiply, so they hold a chosen brightness. Keep physical lamps and windows in cd/m2 and let the knee
  compress them, as Frostbite does for emissives.
- Keep bloom thresholds in display space (after the multiply) so dusk and midday bloom alike (Frostbite's stated goal).
- Clamp rather than extend: B_max as above, and N no higher than about 6, where night reads as washed gray.

### Mesopic blue shift option (cheap)
Jensen's `s` from a global adaptation luminance, with a per-pixel override so lamps stay warm.

```
L_adapt = 0.18 * E_total / pi           // cd/m2 of a mid-gray diffuse surface under E_total
s_g     = jensen_s(log10(L_adapt))      // 0 below -2, cubic smoothstep over 2.6 decades, 1 above 0.6
```
Derived values (UNVERIFIED): 400 lx gives about 23 cd/m2 (s = 1); 3.4 lx gives about 0.19 (s about 0.5); 0.26 lx gives
about 0.015 (s about 0.01); starlight s = 0. So the shift fades in between sunset and civil dusk and completes before
nautical dusk.

Per pixel, linear sRGB, before the `adapt` multiply (physical units):
```
V      = scotopic luminance of the pixel          // see the section 2 caveat
tint   = (0.71, 0.99, 1.97)                       // Jensen (0.25, 0.25) at Y = 1 in linear sRGB; our conversion
s_pix  = max(s_g, jensen_s(log10(Y_pix)))         // bright lamps and glints stay photopic
rgb'   = mix(tint * (0.4468 * V), rgb, s_pix)
```
Parameters to expose: blue-shift strength (scale `(1 - s)` by 0 to 1, default 0.6, because the hue is an artistic
average, not psychophysics), target hue (0.25, 0.25), or the softer painting mean (0.29, 0.28), and a desaturation
floor. The tint has luminance 1.0, so the mix keeps brightness. The mix is in RGB, not xyY: an approximation. We skip
the acuity blur; our grass detail is the product.

### Proposed defaults and test plan
- N = 4, B_max = 14, E_floor = 0.001, blue-shift strength 0.6.
- Sweep sun elevation -12 to +6 in 1 degree steps, with the moon down, up at full phase and up at quarter. Read gold
  share, mean display luma and black fraction from the bridge. Target: monotone luma from sunset to civil dusk and no
  black frame above -8 degrees.
- Look at 5120x1440 shots for banding in the dark sky gradient after a 2^11 gain; add dither before the knee if seen.
