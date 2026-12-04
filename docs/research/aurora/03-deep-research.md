# Aurora: deep research, audit of `src/aurora.js`, and demo scenes (2026-12-04)

Scope: re-ground the aurora on primary sources (lanes 01 and 02 were mostly from memory), compare `src/aurora.js`
honestly, and propose demo scenes. No code was edited. Tags: VERIFIED = we opened the cited page or PDF and it says
this; DERIVED = we computed it (script in this session, inputs cited); UNVERIFIED = not opened, recalled, or only seen
as a search-result snippet; JUDGMENT = our call. Source keys in square brackets are listed with full URLs at the end;
every URL there was opened (failures are listed separately).

## TL;DR

1. **The physics we built on is mostly right** (sheet ~1 km thick, sharp green border near 100 km, soft red above
   ~200 km, slant-path brightening of folds, additive and behind the clouds). Three earlier statements are wrong or
   shaky: the **magnetic zenith is 10 to 20 deg SOUTH of the zenith** here, not north (lanes 01 and 02 both lean the
   wrong way); the **IBC classes were shifted by one** (II is thin moonlit cirrus, III is moonlit cumulus); and NOAA's
   own table puts the oval's equatorward edge at Regina's latitude at **Kp 4**, not Kp 6 to 7.
2. **The biggest visual gap is not a missing feature, it is the form.** Every sky we rendered is a ~230 km tall veil of
   evenly spaced vertical hairs with a red wash to the top of the frame. A real mild display from 58 deg is a thin
   green band 20 to 30 km tall (a few degrees in the sky) with a sharp lower edge, soft folds, and little red.
   Rays and red tops belong to stronger displays (rank 1 below).
3. **Motion is about 10x too slow and has no pleats.** Real folds travel at 0 to 5 km/s, curls up to 8 km/s, with 2 to
   20 km spacing; ours move at 0.4 to 0.6 km/s and the smallest fold is 160 km (rank 2).
4. **Brightness is unanchored.** IBC I is 1 kR, about 1.9e-4 cd/m2 (derived), the Milky Way's level; our `aurora`
   param is a free gain, and the low-light color pass turns the sky blue-gray, not green-gray (rank 3).
5. **Corona and storm red need new geometry**: sheets tilted along the field (tops lean south), sheets allowed south
   and overhead, red tops to 400 to 800 km. Without these the Kp 7 to 9 night, the scene Matt asked for, cannot exist
   (ranks 4 and 5).
6. **Three demo scenes** (section 4): N6 a farmyard shelterbelt under a Kp 6 to 7 band (renders today, poses tested),
   N8 an honest July low arc in twilight (renders today, tested), and N7 a Kp 8 to 9 corona over one aspen (a target:
   needs ranks 4 and 5).
7. **Side effect to know:** I took five test shots with `mcp__fields__shot` (per-shot overrides, live view restored);
   they sit in `.scratch/shots/aurora-research-*.png` (gitignored). The north horizon at the road camera is raised
   3 to 4 deg by the valley's far wall, which hides the aurora's lowest degrees (visible in every north shot).

## 1. What the sources say

### 1.1 Where and how often, and July

- **Regina is at 58.5 deg geomagnetic latitude, Saskatoon 59.9.** AuroraMe lists Kp 5+ for the horizon, Kp 6+ "clearly
  visible", Kp 7+ "bright overhead" for both [AME]. VERIFIED, consumer site. (Lane 01 had 58.1; our dipole estimate
  with an assumed pole gives 58.0, UNVERIFIED pole.)
- **NOAA SWPC's table for the oval's equatorward edge:** 66 deg at Kp 0, then about 2 deg per Kp: Kp 4 is 58, Kp 5 is
  56, Kp 7 is 52, Kp 9 is 48. The page calls these approximate averages, warns the edge is where aurora might be
  seen *from*, and says it can be seen "hundreds of kilometers" equatorward of the actual aurora [SWPC-T]. VERIFIED.
  The same SWPC page states the best seasons are around the equinoxes and that aurora-prone high latitudes do not
  get dark in summer [SWPC-T].
- **The sources disagree by 1 to 3 Kp, and we should say so.** SpaceWeatherLive lists Calgary and Winnipeg at Kp 4 and
  says aurora shows on the horizon when its boundary is 4 to 5 deg poleward of you [SWL-L]; AuroraMe wants Kp 5 for
  Regina [AME]; NOAA's table puts the edge over Regina at Kp 4 [SWPC-T]. The oval is about 6 deg (660 km) wide,
  centered near 67 deg in quiet times [WAUR]. JUDGMENT for scenes: Kp 4 to 5 low arc; Kp 6 arcs and bands to 30 to
  40 deg; Kp 7 bands overhead (consumer threshold, and NOAA's edge is then 6 deg south of us); Kp 8 to 9 Regina sits
  on the poleward half of a broadened oval, so aurora fills the sky and shows south.
- **Summer evidence.** The 30 July 2024 G1 storm gave a vivid green-curtain display over central Alberta after
  midnight [S24]. VERIFIED as an event; no Regina brightness or Kp. The Russell-McPherron equinox effect was seen only
  in search snippets (UNVERIFIED); we rely on SWPC's equinox statement above.
- **Darkness, DERIVED** (latitude 50.45 N, midnight sun elevation = lat + dec - 90, declinations from memory):
  July 1 -16.5 deg, July 12 -17.6, July 15 -18.05, July 20 -19.05, August 1 -21.4. Solar midnight at Regina is about
  01:00 CST. The Sun is due north at midnight, so the residual twilight sits where the aurora is.
- **Earth's shadow height, DERIVED** (R(1/cos(depression) - 1), depression falling by the aurora's ground distance
  toward the Sun): on July 20 at 400 km north it is about 240 km, at 700 km about 160 km. So in July the red tops of a
  northern arc can be sunlit while the green is in shadow. The NPS page says the blue upper edge of aurora is sunlit
  high-altitude N2+ scattering [NPS]. Brightness of that scattering UNVERIFIED (not found).
- **Inclination at Regina:** 75.5 deg in 2000, changing -3.3 arcmin/yr per NRCan's own chart example [NRC]. Our
  extrapolation to 2026 is about 74 deg (the chart warns against extrapolating past 4 to 5 years). Declination was not
  readable; lane 01's "10 to 14 deg east" stays UNVERIFIED. A computed IGRF check was blocked (package install denied).

### 1.2 Geometry of the sky, DERIVED (spherical Earth, R = 6371 km, observer at ground)

Elevation of a point at altitude h over ground distance d:

| d (km) | 100 | 200 | 300 | 400 | 500 | 700 | 900 | 1200 |
|---|---|---|---|---|---|---|---|---|
| green border, h 105 | 46 | 27 | 17.8 | 12.8 | 9.5 | 5.3 | 2.5 | -0.5 |
| red layer, h 250 | 67 | 50 | 38 | 29.7 | 23.9 | 16.1 | 11.2 | 6.1 |
| storm red top, h 500 | 78 | 66 | 57 | 48.5 | 41.6 | 31 | 24 | 16.4 |

Angular scales at the pixel density we render (fov 30 vertical on 1440 rows is 48 px per deg): 1 km at 400 km is 0.143
deg, about 7 px; a 20 km fold at 400 km is 2.9 deg, about 140 px; at 300 km a ray of 1 km is 9 px.

### 1.3 Emission, color and altitude

- **Altitude of the green and blue lines.** Whiter et al. 2023, 57,907 camera-triangulated pairs from five MIRACLE
  all-sky cameras: peaks at 114.84 +/- 0.06 km (557.7 nm) and 116.55 +/- 0.07 km (427.8 nm); medians 114 and 115 km;
  blue is 1.8x as likely as green to peak at 140 km; below ~4 keV mean precipitation both peak above ~110 km, and
  green peaks below blue. The paper reports peak heights, not lower borders, and warns earlier border heights depend
  on instrument sensitivity [W23]. VERIFIED.
- **Lower border.** Green emission stops near 95 km because collisions quench it (0.7 s state) [NPS]; Baranoski cites
  the lower border at about 100 km and says a discrete arc's intensity falls to 10% within a few km below the maximum
  and 1% a km or two below that (Vegard and Krogness) [B03]. VERIFIED (secondary citation inside B03).
- **Red 630.0 nm.** Mean lifetime ~100 to 110 s, so it only radiates where collisions are rare: 200 to 300 km in
  normal displays [NPS][B03]; Tsurutani et al. give red aurora at 200 to ~800 km in magnetic storms, a green altitude of
  ~85 to ~130 km, and quenching of O(1D) below ~180 to 200 km [TSU]. Red top reached ~950 km in a Japanese storm
  report quoted there [TSU]. The red line "spreads over a wider area" than the green because of its lifetime [B03].
- **Pink and purple lower border.** The red lower border of type B aurora is N2 first-positive emission; a Finnish
  substorm study put its onset at 85 +/- 2 km, with the bright red addition onset consistent with 85 km [RLB]. Purple
  edges of green curtains come from molecular nitrogen (deep blue plus red) where electrons penetrate deeper [NPS].
  The blue band is 427.8 nm N2+ with a lifetime under 1 ms, so it follows the green's structure [B03]. VERIFIED.
- **Which electrons make which color.** Baranoski: green dominates the lower part around 100 km, red the upper part,
  blue the lower border [B03]. Grandin et al.: the 10 May 2024 superstorm (Kp 9 for three 3-h periods) was reported
  "predominantly red and pink", naked-eye visible, from geomagnetic latitudes 30 to 60 deg, which the authors read as
  large fluxes of soft (<1 keV) electrons [GAN]. Green was seen down to ~38 deg [GAN]. They assumed 250 km for red and
  110 km for green [GAN].
- **Rays across red and green.** In photos of that storm from Germany (magnetic latitude 52) the rays in the red aurora
  continue into rays in the green below, with a dimming gap between them, and the green is otherwise featureless
  [TSU]. At lower storm intensity the red and green were separate bands with no overlap [TSU]. VERIFIED.

### 1.4 Morphology and speeds

- **Sizes** (Baranoski et al., citing Hallinan, Davis, Trondsen, Partamies): curls under 1 km, 2 to 10 km apart; folds
  ~20 km, ~20 km apart; spirals and surges 20 to 1300 km, streets of spirals ~100 km apart; a ray has a diameter of
  1 km or less and a vertical extent up to several hundred km [B05]. Arc systems are spaced 10 to 100 km [B03].
- **Speeds.** Folds 0 to 5 km/s, curls 0 to 90 km/s with preferred 0 to 8 km/s, large vortices average 4 km/s, curls
  form in 0.25 to 0.75 s, folds live over a second, spirals minutes; arcs drift equatorward 100 to 200 m/s before
  breakup [B05][B03]. NOAA says an active arc's waves "can cross from horizon to horizon in a few tens of seconds"
  [SWPC-A]. VERIFIED.
- **Heights of forms** [B03]: arcs and bands 20 to 30 km vertical; draperies are bands of long rays, 70 to 100 km; a
  corona is a rayed aurora seen near the magnetic zenith as a perspective effect (rays converge). UAF: arc thickness
  can be under 100 m and brighter arcs are thinner; the height extent of an arc is usually a few tens of km and
  sometimes far above 100 km [UAF-A]; rays only appear to converge, they are parallel [UAF-B].
- **Magnetic zenith.** UAF: in Alaska and western Canada it appears **10 to 20 deg south of the true zenith** [UAF-A].
  Geometry agrees: a field line leans toward the equator as it rises (dip ~75 deg here). Lanes 01 ("toward magnetic
  north") and 02 (`zs = z - (h - 100) * 0.25` puts tops farther north) have it backward. For a ray at height h the
  footprint is displaced by about cot(I) = 0.27 km south per km of height (DERIVED from I = 74 to 76 deg).
- **Substorm cycle** [B03]: growth phase up to 2 h, expansion 20 min with the highest intensity variations, recovery
  30 min to 2 h. Quiet arcs, then breakup with folds and rays, then diffuse and pulsating aurora [LG11][B03].
- **Pulsating aurora:** weak patches switching on and off every 2 to 20 s, mostly post-midnight to morning and toward
  the equatorward oval; patches tens to ~100 km, drifting 50 to a few hundred m/s [PAR][PSA-R]. At 58 deg this is the
  likeliest form late in a night, but it is faint (no brightness figure found).
- **Types the oval model skips.** STEVE: a narrow mauve or white ribbon, ~25 km wide at about 450 km, flow ~6 km/s,
  lasting 20 to 60 min, equatorward of the oval [WSTEVE][EOS]; its spectrum is a broad continuum, not aurora, while
  the green picket fence beneath it is aurora (a strong 557.7 line) [EUR]. Altitude splits from Archer et al. 2019
  (STEVE 130 to 270 km, picket fence 95 to 150 km) seen only in a search snippet: UNVERIFIED. SAR arcs: 630.0 nm,
  typically ~500 R (Hoch: 300 R typical, 5 kR brightest), subvisual; one 13 kR arc in October 1991 was naked-eye [SAR].
  So SAR arcs are not visible here except in a superstorm; STEVE is a separate, optional show.

### 1.5 Brightness, eye and camera

- **IBC (green line)** [BOM-IBC], VERIFIED: I = 1 kR, "faint, brightness of the Milky Way, no colour apparent"; II =
  10 kR, thin moonlit cirrus; III = 100 kR, moonlit cumulus; IV = 1000 kR, "as the full moon, casts shadows, very
  rare". (Lane 01 had II and III one class too low in description. Baranoski's table uses different wording, with
  IBC III at one tenth of full moon [B03]; BoM is the one we use.)
- **DERIVED:** 1 R = 10^6 photons/cm2/s over the column, so 1 kR at 557.7 nm is 8e12 photons/m2/s/sr or 2.8e-6
  W/m2/sr, about 1.9e-4 cd/m2 at 683 lm/W. IBC I-IV are then 1.9e-4, 1.9e-3, 1.9e-2, 0.19 cd/m2. IBC IV over a sky is
  then ground illuminance of order half a lux if it fills the sky, the same order as a full moon (0.1 to 0.3 lux,
  from memory, UNVERIFIED), which matches BoM's wording.
- **Eye.** Rods carry dim light and see only gray; color appears when cones are driven [ES]. A photographer at ~50 N
  reported gray-white curtains by eye with red and magenta only on the sensor, and a faint horizon green plus violet in
  spikes [ES]. NOAA agrees: white by night vision, colors only when fairly bright [SWPC-A]. Camera: Canadian Space
  Agency suggests 10 to 25 s, f/2.8 to 5.6, ISO 400 to 800, and says fast aurora blurs [CSA]. Lawlor and Genetti: red
  accumulates over minutes, so exposures of seconds matter [LG11].
- **Our mapping, JUDGMENT:** the eye view is IBC I to II gray-green; color arrives at IBC II to III (Kp 6 to 7); the
  camera view is what screenshots look like and is ~10x brighter than the eye in IBC terms.

## 2. Rendering prior art

| Work | What it models | What we take |
|---|---|---|
| Lawlor and Genetti 2011 [LG11] | 2D electron-flux footprint (spline curtains plus a Stam fluid sim for turbulence) times a height deposition function (MSIS atmosphere, Lazarev model, 1 to 30 keV); marched at 2 km steps, jump-flooded distance field lets steps reach 1000 km; 60 fps on a GTX 280 at 720p; says it ignores red integration over minutes and clouds | the factorization (footprint x vertical profile), distance-field skipping (not useful for our analytic sheets), the warning that skipping samples with branches was slower on GPUs |
| Lawlor 2005 page [L05] | the fluid sim: a shear layer along each spline rolls into vortices | observation: longer evolution blurs to uniform green, so use early or mid steps |
| Baranoski et al. 2003 [B03], 2005 [B05] | electron beams along field lines, per-line emission, spectral to RGB, color-dependent blur by line lifetime (red 110 s, green 0.7 s, blue 1 ms), temporal blur for exposure | per-line profiles; lifetime-dependent smoothing is the physical reason red is diffuse; fold, curl, spiral scales and speeds in 1.4 |
| Sagrista, Gaia Sky 2024 [SAG] | ports Lawlor and Genetti: cubemap hand-drawn footprints, SDF, flipped-sphere bounding volume; abandoned an fBm-footprint attempt as unconvincing | corroborates that a plain noise footprint looks wrong when seen from the ground |
| Shadertoy-style ports [GOD] | 30 jittered planar slices of a triangle-wave noise, a color ramp over slice index, horizon fade | the baseline `docs/research/aurora/02-rendering.md` already rejected; no altitude profile |

We found no 2022 to 2025 real-time aurora paper (search snippets only; UNVERIFIED that none exists). The analytic
sheet in `src/aurora.js` is closer to a footprint-times-profile factorization than to nimitz, with the footprint
replaced by a closed-form fold.

## 3. Audit of `src/aurora.js`

Test method: five shots with per-shot overrides (names in the TL;DR); numbers below are from reading the code unless
marked "shot".

### 3.1 What is right

- Sheet thickness ~1 km as a constant slant-path factor 1/cos with the folds' slope (matches [LG11], [B03], [UAF-A]).
- Green: smoothstep 98 to 101 km with a 6 km and a 32 km exponential. A border that sharp matches [B03] and [NPS].
- Red: smoothstep 150 to 230, centered ~230 to 240 km, 0.34 of the green. Matches [NPS], [B03].
- Intersect the view ray with a vertical sheet (two fixed-point steps), noise-free, no history: right for our rules.
- Added before the clouds, through the air's transmittance, gated by `starsOut`: right (emission is optically thin,
  so it adds [LG11]).
- Brightness lands near IBC I to II by our reading of the constants: the border's peak weight is 3 (green) times slant
  times ray times the 0.06 gain times `aurora`, about 0.4 display units at `aurora` 1.5 against a Milky Way gain of
  0.035 (estimate from the code, not measured).

### 3.2 Gaps, ranked by visual impact

**1. Form and vertical extent (high impact; cheap).** Shots N3 and the July arc show a sky full of vertical hairs to
the top of the frame at every `aurora` setting, with a red-brown wash above. Cause: `red` is 0.34 of the green from 150
to 330 km everywhere along the sheet, and `ray` multiplies both, so every sheet is a 230 km tall rayed drapery. Real
forms [B03]: arc 20 to 30 km tall with no rays, rayed arc, rayed band, drapery (70 to 100 km rays); red tops in stronger
displays [TSU][GAN]. Fit: one `auroraForm` or activity number (0 quiet arc, 1 band, 2 drapery) driving the ray depth
(`mix(1, rn^2, form)`), the ray length (replace `h/220` coherence by `h/(40 + 200 form)`), the green tail length, and
the red gain (0.05 at form 0, 0.34 at 1, 1+ above). Cost: ALU only, no new noise. Estimate, UNMEASURED: under 0.05 ms.

**2. Folds at the scale that makes pleats, and motion at real speeds (high; moderate).** Smallest fold today is 160 km
(`x/160`, amplitude 0.28 of 150 km), folds drift 0.39 and 0.64 km/s, rays drift 0.075 km/s, and no ray fades or
brightens in seconds. Real folds are ~20 km apart with 0 to 5 km/s travel; curls 2 to 10 km at up to 8 km/s; rays
brighten and fade over seconds [B05][B03][SWPC-A]. In the shots the curtain's slant glow (the thing that makes pleats
read as vertical stripes, [B05]) exists only at 650 km scale. Fit: add a fold octave (lambda 22 km, amplitude 4 to 8
km, travelling 2 to 4 km/s with the sign of the large fold) inside `fold` and its slope into `fp`; raise the existing
drifts; give `ray` a temporal factor `0.6 + 0.4 sin(2pi * (T * f + phase(x)))` with f 0.1 to 0.5 Hz so rays flicker;
scale all rates by an activity number (quiet arc drifts 0.1 to 0.2 km/s in N-S only). Because `fold` runs three times in
the fixed-point loop, one extra octave is ~3 gnoise per sheet plus 2 for the slope: ~10 per pixel for two sheets.
Cost estimate, UNMEASURED: +0.3 to 0.5 ms over today's measured 0.79 ms. Float precision: at `T` 1e5 s the noise
coordinate for lambda 22 km at 3 km/s is ~1.4e4, ulp 1e-3, fine.

**3. Brightness anchored to IBC, and an eye-versus-camera control (high; cheap).** Today `aurora` is a free gain and
the low-light pass (`mesopic`, `atmosphere.js`) mixes dim pixels toward (0.72, 1, 1.86) x luminance, a blue-gray built
for blue sky; the N3 shot is teal-gray at `mesopic` 0.6 and clearly green at 0.1. Fit: define aurora radiance in
display units as `kR * milkyWayGain` (IBC I = 1 x, II = 10 x, III = 100 x of the Milky Way's peak), let the knee do the
rest, and give the aurora its own desaturation by that radiance: gray-green below ~3 kR, full color from ~10 kR
(BoM: no color at IBC I [BOM-IBC]), red and pink from ~30 kR (naked-eye red in [GAN] storms). Keep `mesopic` for the
land. Offer a `camera` toggle that raises display gain ~10x (10 to 25 s exposures, [CSA]). Cost: nothing measurable.

**4. Field-aligned tilt, south and overhead sheets, and the corona (high for Kp 7+; moderate cost).** The sheet is
vertical and gated to `dir.z > 0.05` (north only), so no band can cross the zenith or lie south, and no corona can
form. Fit: put the sheet in field coordinates. Replace the sheet's z by `z + 0.27 * (h - 100)` (tops lean south, x
shifted by 0.27 (h - 100) sin(declination)); iterate the intersection three times instead of two (h depends on
position); allow `dir.z` of either sign with a second sheet system at `D <= 100` km; ray coherence runs along the
field. The convergence point then is automatically the magnetic zenith, ~14 deg south of the zenith (elevation ~76
deg, azimuth ~180 + declination). Rays should be finest near the magnetic zenith (see 7). Cost estimate, UNMEASURED:
+0.1 to 0.2 ms per added fixed-point step and sheet system.

**5. Storm red and soft-electron displays (high at Kp 8+; cheap).** The red term is cut by `smoothstep(330, 300, h)`
and the whole sheet stops near 320 km, so red pillars and the red-pink sky of a big storm cannot appear
([GAN] reports predominantly red and pink; [TSU] red to ~800 km, with a dimming gap between red and green rays).
Fit: let the cap and red gain follow `aurora` (cap 330 km at 1, 600 km at 3+), add a soft-electron mode
(`green` peak at 115 to 125 km, no 2x border spike, red 1 x green) selected by activity or a param, and a dimming
between 150 and 200 km at high activity. Cost: profile math only.

**6. Pink and violet lower fringe (moderate; cheap).** Missing; the code has only green and red. Add
`pink = smoothstep(85, 92, h) * (1 - smoothstep(92, 104, h))` times (0.9, 0.2, 0.5), strongest in rayed and drapery forms
[RLB][NPS], plus a faint violet near 117 km [W23]. The sheet's lower cut at 98 km must drop to 85 km; the band is ~15
km, about 2 deg at 400 km, ~100 px. Cost: ~10 ALU.

**7. Ray fine structure and anti-aliasing (moderate; moderate).** The ray noise lattice is `x/5` km (rays 2.5 to 5
km); real rays are 0.1 to 1 km [B03][UAF-A]; at 48 px per deg a 1 km ray at 400 km is 7 px, so we could show a combed
texture, but sub-pixel noise must be filtered by the pixel's footprint (fade octaves whose wavelength is under
~1 px at the intersection). Cost estimate, UNMEASURED: +2 gnoise.

**8. Sheet geometry (low to moderate; cheap).** (a) Arcs follow magnetic east-west, ~10 deg rotated from geographic
(declination UNVERIFIED); rotate `dir.xz` by the declination before the sheet, so the west end sits farther and lower
(500 km sheet: +/-87 km at the ends = +/-1.5 deg of elevation). (b) Two parallel sheets 60 km apart is plausible
(spacing 10 to 100 km [B03]) but add a third at random spacing and let one split and merge. (c) Arc drift
100 to 200 m/s equatorward [B03]: `D(t) = D0 - 0.12 * t` for t in seconds, modulo a recycling period.

**9. Pulsating and diffuse patches (moderate for post-midnight scenes; moderate).** None. Patches tens of km to
100 km, period 2 to 20 s, post-midnight, toward the equatorward oval [PAR][PSA-R]. Fit: a second thin dome layer at
100 to 110 km with a low-frequency patch mask and a modulation `smoothstep(0.35, 0.65, sin(2pi (T/period + phase)))`.
Cost estimate, UNMEASURED: ~0.1 to 0.2 ms.

**10. July-specific: sunlit tops, red integration, aurora-lit clouds (low).** Above the shadow height (DERIVED 160 to
240 km at 400 to 700 km north in late July) the sky is sunlit and bluish N2+ edges appear [NPS], intensity UNVERIFIED.
Red integrates over minutes, so a camera mode wants more red [LG11]. Aurora-lit clouds are skipped (already in
`SYNTHESIS.md`). Skip until 1 to 6 are done.

### 3.3 Corrections to lanes 01 and 02 and SYNTHESIS

- Magnetic zenith direction: south, not north (1.4). 02's footprint tilt has the wrong sign.
- IBC descriptors for II and III (1.5).
- 01 said the oval edge "arrives near Kp 6 to 7" at 58 deg; NOAA's table says Kp 4 for the edge, and the consumer
  thresholds say Kp 5 (horizon), 7 (overhead) (1.1). The conclusion "low arc at Kp 4 to 5" survives.
- SYNTHESIS says the low-light pass renders the aurora gray-green; its target is a blue-gray (3 above).
- 01's Whiter numbers, pulsating period and curtain thickness check out [W23][PAR][UAF-A].

## 4. Demo scenes

Format as in `src/cameras.js`: yaw 180 looks north (azimuth = 180 + yaw; +x is east, +z is north). `t` also sets the sky
turn: LST at local solar midnight is about RA of the Sun + 12 h (RA from memory, +/-0.2 h, UNVERIFIED), `t` is seconds
from LST 17.6 h at 3590 s per sidereal hour: July 20 gives t about 8600; July 8 about 5400. Moon: we did not check
the lunar phase for these dates, so the scenes set `moonPhase: 0` (no moon). All three keep clouds low so any that appear sit in
silhouette in front of the aurora (the sky shader adds aurora before the clouds).

```js
// N6, renders today. Camera 125 m south of the farmyard at (-915, -695), whose spruce shelterbelt stands in silhouette
// against a band 15 deg up. TESTED: pose, belt and band render (shots yard-c, yard-d). The yard lamp did not show in
// either test pose (the belt hides it), UNVERIFIED; try h 4 (a truck cab) or stand at the gate. `mesopic` 0.15 is the camera look;
// the eye look is aurora 2 with mesopic 0.6 (gray-teal, shot yard-a). Kp 6 to 7, IBC II to III.
N6: { label: 'N6 aurora (Kp 6-7): a green band 15 deg up behind a farmyard shelterbelt, red high on the left', cam: { x: -915, z: -905, h: 1.7, yaw: 180, pitch: 14 }, t: 8600, set: { seed: 1, plantLayout: 3, road: 1, sunElevation: -19, sunAzimuth: 0, cloudCover: 0.1, cirrus: 0, moonPhase: 0, aurora: 3, auroraDist: 330, mesopic: 0.15 } },

// N8, renders today. The honest July night: the Sun at -17 deg (about July 8) due north, a faint low arc at 600 km
// (6 deg up) in twilight, IBC I, as the research says a July display usually is. TESTED (shot july-arc): the
// twilight glow is there; the rays reach the frame's top (gap 1), which a real quiet arc would not.
N8: { label: 'N8 aurora (July, Kp 4-5): a faint low arc over the highway in the northern twilight', cam: { x: 22, z: 0, h: 1.5, yaw: 183, pitch: 7 }, t: 5400, set: { plantLayout: 3, road: 1, sunElevation: -17, sunAzimuth: 0, cloudCover: 0.2, cirrus: 0, moonPhase: 0, aurora: 1.2, auroraDist: 600 } },

// N7, TARGET (needs gaps 4, 5, 3): Kp 8-9 from under one aspen 34 m north of the camera line, looking south and up at
// the magnetic zenith (elevation ~76, azimuth ~190) with the oval overhead, red-pink pillars, green bases, a corona fan.
// fov 56 gives ~123 deg across at 32:9 and a 14-70 deg vertical span; the tree's crown fills the bottom 8 deg.
// Today the south half is gated off in aurora.js, so this shot is black until rank 4 lands.
N7: { label: 'N7 aurora target (Kp 8-9): a corona fanning from just south of the zenith over one aspen', cam: { x: 0, z: 34, h: 1.7, yaw: 10, pitch: 42 }, t: 8600, set: { treeLayout: 1, plants: 0, road: 0, sunElevation: -19, sunAzimuth: 0, cloudCover: 0.1, cirrus: 0, moonPhase: 0, fov: 56, aurora: 4, auroraDist: 100, mesopic: 0.1 } },
```

Notes on the choices:

- N6 uses `aurora` 3 and `auroraDist` 330 km (the green border ~15 deg up per the table in 1.2), not the default 1.5 at
  380 km of N3; the display value is screen-tuned, so the IBC reading is JUDGMENT.
- The valley wall north of the road camera raises the horizon 3 to 4 deg (visible in the N8 and N3 shots); a clean
  horizon needs `valley: 0`.
- A fourth variation worth having once gap 9 lands: the same N6 pose at t of about 5 hours after midnight with
  pulsating patches only (Kp 4, IBC I, post-midnight). The STEVE variant (mauve ribbon, ~25 km wide, with a picket
  fence below) only makes sense as an option for Kp 5+ nights; skipped as a scene.

## 5. Open items

- Declination and inclination at Regina for 2026 (IGRF); lane 01's declination is still UNVERIFIED; the magnetic zenith
  south offset is 10 to 20 deg from UAF and ~14 deg from our dip estimate.
- Brightness of pulsating and diffuse aurora in R, and the 630 to 557.7 ratio of a typical rayed band: not found.
- STEVE altitudes (Archer et al. 2019) and spectrum paper (Gillies et al. 2019): paywalled or snippet only.
- Sunlit-aurora brightness in July, Russell-McPherron seasonal numbers, and a Regina-specific count of nights per year:
  not found.
- Whether any 2022 to 2025 real-time aurora paper exists: not found.
- The Kp-to-visibility spread (1.1) should be pinned with an event-level source (a Regina all-sky camera or the
  Aurorasaurus archive) before we call a Kp for a scene a fact.

## Sources (all opened; the PDFs were downloaded and read as text)

- [LG11] Lawlor and Genetti, Interactive Volume Rendering Aurora on the GPU, J. WSCG 2011:
  https://www.cs.uaf.edu/~olawlor/papers/2010/aurora/lawlor_aurora_2010.pdf
- [L05] Lawlor, Aurora Simulation via Fluid Dynamics: https://www.cs.uaf.edu/~olawlor/projects/2005/aurora/
- [B03] Baranoski et al., Simulating the Aurora, JVCA 14, 2003: https://www.npsg.uwaterloo.ca/resources/docs/aurora1.pdf
  (found via https://www.npsg.uwaterloo.ca/people/gladimir/aurora.php)
- [B05] Baranoski, Wan, Rokne, Bell, Simulating the Dynamics of Auroral Phenomena, ACM TOG 24(1), 2005:
  https://cs.uwaterloo.ca/~jwlwan/papers/BaranoskiWanETAL05.pdf
- [SAG] Sagrista, Rendering volume aurorae and nebulae (Gaia Sky), 2024: https://tonisagrista.com/blog/2024/rendering-aurorae-nebulae/
- [GOD] Aurora sky shader (Godot, after the Shadertoy original): https://godotshaders.com/shader/aurora-sky-shader/
- [W23] Whiter et al., altitude of 557.7 and 427.8 nm aurora, Ann. Geophys. 41, 2023: https://angeo.copernicus.org/articles/41/1/2023/
- [SWPC-T] NOAA SWPC, Tips on viewing the aurora: https://www.spaceweather.gov/content/tips-viewing-aurora
- [SWPC-A] NOAA SWPC, Aurora tutorial: https://www.spaceweather.gov/content/aurora-tutorial
- [BOM-IBC] Australian Bureau of Meteorology, IBC table: https://www.sws.bom.gov.au/Educational/1/1/8
- [AME] AuroraMe, Saskatchewan: https://auroraforecast.me/ca/sk
- [SWL-L] SpaceWeatherLive, low, middle and high latitude: https://www.spaceweatherlive.com/en/help/the-low-middle-and-high-latitude.html
- [UAF-A] UAF Geophysical Institute, auroral arc: https://www.gi.alaska.edu/alaska-science-forum/auroral-arc
- [UAF-B] UAF Geophysical Institute, auroral arcs and bands: https://www.gi.alaska.edu/alaska-science-forum/auroral-arcs-and-bands
- [NPS] US National Park Service, The Colors of the Aurora: https://www.nps.gov/articles/-articles-aps-v8-i1-c9.htm
- [RLB] Red lower border of type B aurora (abstract): http://earthref.org/ERR/27742/
- [GAN] Grandin et al., The Gannon Storm, Geosci. Commun. 7, 2024: https://gc.copernicus.org/articles/7/297/2024/
- [TSU] Tsurutani et al., red-green auroras over Germany, 10-11 May 2024 (preprint):
  https://egusphere.copernicus.org/preprints/2025/egusphere-2025-5536/egusphere-2025-5536-manuscript-version5.pdf
- [SAR] Baumgardner et al., A very bright SAR arc, Ann. Geophys. 25, 2007:
  https://angeo.copernicus.org/articles/25/2593/2007/angeo-25-2593-2007.pdf
- [PAR] Partamies et al., Patch size evolution during pulsating aurora, 2019: https://arxiv.org/pdf/2011.09298
- [PSA-R] Pulsating aurora review, Frontiers 2021: https://www.frontiersin.org/articles/10.3389/fspas.2021.792653/full
- [WSTEVE] STEVE: https://en.wikipedia.org/wiki/STEVE ; [EOS] https://eos.org/features/how-did-we-miss-this-an-upper-atmospheric-discovery-named-steve ;
  [EUR] https://www.eurekalert.org/news-releases/858224
- [WAUR] Aurora (Wikipedia): https://en.wikipedia.org/wiki/Aurora
- [ES] EarthSky, will you see colors: https://earthsky.org/earth/will-you-see-colors-in-an-aurora/
- [CSA] Canadian Space Agency, photographing the aurora: https://www.asc-csa.gc.ca/eng/astronomy/northern-lights/photographing-aurora.asp
- [S24] Space.com, July 2024 aurora: https://space.com/northern-lights-cannibal-solar-storm-us-canada-photos
- [NRC] NRCan magnetic inclination chart, 2000 epoch:
  https://bac-lac.wayback.archive-it.org/web/20061103031446/http:/gsc.nrcan.gc.ca/geomag/field/pdf/magnetic_inclination_chart.canada.2000.pdf

Could not open (do not cite): otik.zcu.cz copy of Lawlor (DNS; we used the UAF copy), Science Advances (MacDonald et
al. 2018, STEVE) and Wiley (Archer et al. 2019) and the SWSC oval paper (HTTP 403), Wikipedia's second half, the
Shadertoy original (JavaScript), NCEI and NRCan declination calculators (key needed or page missing), a pip IGRF
install (denied by the permission classifier).
