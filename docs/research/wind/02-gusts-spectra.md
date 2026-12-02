# Wind lane 2: gusts, turbulence spectra and structure

Lane 2 of 3. Researched 2026-12-02.

Method: read `src/wind.js` and `docs/research/grass-wind/05-wind-physics.md` first (not repeated here: honami physics, Py/Dupont numbers, game-wind survey). Then WebSearch plus WebFetch. Where WebFetch returned a raw PDF we extracted its text locally with `pdftotext` and read the numbers from that text. Every claim carries a URL we opened. "SNIPPET" means the number appeared only in a search-result summary and we did not open the page. "DERIVED" means our own arithmetic on an opened formula. "UNVERIFIED" means memory or inference. Not reachable: IEC 61400-1 itself (paywalled), Kaimal et al. 1972, Raupach et al. 1996, the GDC wind talks (members only).

---

## 1. Top findings

1. **The Kaimal surface-layer spectrum is simple and its peak is at wavelength about 22 z.** `n S_u / u*^2 = 105 f / (1 + 33 f)^(5/3)`, with `f = n z / U`. Source: [Simiu 2019, Boundary-Layer Met. (PDF text)](https://www.itl.nist.gov/div898/winds/pdf_files/Simiu2019_Article_DeterminingLongitudinalIntegra.pdf). DERIVED from it: the peak of `n S` sits at `f = 1/22 = 0.045`, so by Taylor the energetic wavelength is `z / f = 22 z`: about 44 m at 2 m, 220 m at 10 m. Our current 45 m gust cell is right for a 2 m viewpoint and far too small for anything higher.
2. **Variance per octave: -5/3 spectrum means amplitude falls only 0.79x per halving of wavelength.** In the inertial range `n S = 0.26 u*^2 f^(-2/3)` (same Simiu source). Octave variance goes as `f^(-2/3)`, so amplitude as `f^(-1/3)`. A typical fbm gain of 0.5 is much too steep for gusts; it makes everything smooth. Use about 0.79 inside the inertial range and about 0.7 per octave above the peak (DERIVED: the spectrum goes as `f^1` there).
3. **The integral length scale grows with height, then saturates.** Simiu's worked case (z = 10 m, z0 = 0.04 m, U10 = 5.4 m/s) gives `L_u = 9.11 z = 91 m` (73 to 113 m for +-10% in the spectral peak); the text says integral scales from data are badly scattered. Mann-model peak scale in the neutral surface layer is `L_MM ~ 0.92 z`, and at 80 m over flat land it is mostly 15 to 50 m. Source: [Kelly 2018, WES](https://wes.copernicus.org/articles/3/533/2018/). IEC fixes `L_u = 8.1 Lambda1` with `Lambda1 = 0.7 z_hub` up to 60 m and 42 m above, i.e. 340 m at hub height. Source: [Yang and Han (arXiv 2610.33513), IEC section 2.1](https://arxiv.org/pdf/2610.33513).
4. **IEC gives us the anisotropy of the energy-containing eddies directly.** Length scales `L_u : L_v : L_w = 8.1 : 2.7 : 0.66` times Lambda1, so 12 : 4 : 1; component sigmas `sigma_v = 0.8 sigma_1`, `sigma_w = 0.5 sigma_1`. Same arXiv source. A gust cell seen from above is therefore about 3x longer along the wind than across it by spectral length scale, and thinner than that by coherence (finding 5).
5. **IEC lateral coherence says gust width is about 1/12 of its streamwise wavelength.** `coh(f, d) = exp(-12 sqrt((f d / U)^2 + (0.12 d / Lc)^2))`, `Lc = 8.1 Lambda1`. Source: same arXiv paper (eq. 15) and [WES 2023 coherence paper](https://wes.copernicus.org/articles/8/487/2023/) (constants a = 12, b = 0.12). Since `f / U = 1 / wavelength`, coherence falls to 1/e at lateral separation `d = wavelength / 12`. Low-frequency gusts are limited by the second term: e-fold at `d = Lc / 1.44`, about 236 m for 340 m. Caveat: that paper notes the IEC form can overestimate loads, so treat it as a guide to aspect ratio, not a measurement.
6. **Taylor's frozen turbulence works only for big scales and low turbulence intensity.** In a forest-clearcut field study, convection speed was `Uc = 0.77 U + 1.04` m/s, `Uc/U` rose with `sigma_u/U` and levelled near 1.9 above 0.8, `Uc ~ U` for large scales (`k z < 1`), and Taylor is generally taken as invalid above `sigma_u/U = 0.5`. Source: [arXiv 2507.12069v2](https://arxiv.org/html/2507.12069v2). Over and in canopies the faster-than-mean advection is the mixing-layer result (1.55 to 1.8 Uh, from the previous lane's [Dupont 2010](https://yakari.polytechnique.fr/Django-pub/documents/duponts2010rp-1pp.pdf)).
7. **The IEC extreme operating gust is the standard "gust shape": a lull, a rise, a lull, over 10.5 s.** `U(t) = U_hub - 0.37 U_gust sin(3 pi t / T)(1 - cos(2 pi t / T))`, `T = 10.5 s`, `U_gust = min(1.35 (Ue1 - U_hub), 3.3 sigma_1 / (1 + 0.1 D / Lambda1))`. Source: [Wind Energy Science 2020, eq. 3 to 5](https://wes.copernicus.org/articles/5/1755/2020/wes-5-1755-2020.pdf). Our evaluation of eq. 4: peak of +0.74 U_gust at t = 5.25 s, a trough of about -0.27 U_gust near 8 s, zero crossings at 3.5, 7.0 and 10.5 s. The paper notes real gusts are preceded by lulls. For a point (D = 0) the amplitude is 3.3 sigma_1: that is an extreme (1-year) event, not a typical gust.
8. **Turbulence strength in the IEC normal model.** `sigma_1 = I_ref (0.75 U_hub + 5.6)`. Source: arXiv 2610.33513 eq. 9. At I_ref = 0.16 (class A) and U = 5 m/s that is 1.5 m/s, a turbulence intensity of 0.30. This is a hub-height, turbine-design number and conservative; prairie is smoother than the standard's worst case.
9. **Canopy-top turbulence is far stronger relative to the mean than 10 m turbulence.** SNIPPET only: turbulence intensity at corn-canopy top about 0.7, and "between 2 and 5" in and just above a row crop (search result, [crop-canopy study via search](https://library.wur.nl/ojs/index.php/njas/article/download/16539/15953), not opened). The log-law DERIVATION in the previous bullet's source is ours: at z0 = 0.03 m, `sigma_u/U` is about 0.23 at 2 m, 0.17 at 10 m and 0.12 at 100 m, assuming `sigma_u/u* ~ 2.4` (UNVERIFIED; our integral of the Kaimal formula gives 2.18, DERIVED). Absolute gust size in m/s barely changes with height in the surface layer; the relative gust shrinks as the mean wind grows.
10. **Gust factor depends on height, roughness, gust duration and averaging time, and rises as the gust window shortens.** Source: [Masters et al. 2010, BAMS](https://www.itl.nist.gov/div898/winds/masters/masters_et_al_papersbams2942.1.pdf) (formulas lost in extraction; values we saw were 1.0 to 1.4 for 1-min station gust factors, a regional table). Durst 1960 is the classic curve; we could not open it, so specific "3 s over 10 min" numbers are UNVERIFIED (search snippet quoted about 1.43 for hurricanes).
11. **Large-scale gusts are very long streaks along the wind.** SNIPPET (abstract not retrievable, page gone): LES of the neutral ABL found streaks up to about 20 Lz long and about 1 Lz wide, with counter-rotating rolls, matching field data ([Fang and Porté-Agel 2015 listing](https://infoscience.epfl.ch/record/207976) opened, but the numbers were not on the page). For our prairie, with Lz in the hundreds of meters to km, those are not our visible scale; the aspect ratio (long and thin) is what to copy.
12. **Games publish almost no numbers for gust noise.** Ghost of Tsushima: base wind vector whose magnitude varies via time-varying Perlin noise, "hundreds" of vorticles, no scales or speeds given ([Game Developer](https://www.gamedeveloper.com/design/using-vorticles-to-simulate-wind-in-i-ghost-of-tsushima-i-), opened). Book of the Dead: gust strength driven by the wind audio volume ([Unity blog](https://unity.com/en/blog/industry/book-of-the-dead-quixel-wind-scene-building-and-content-optimization-tricks), opened). God of War: three goals (see your effect, see direction, see speed vary across space), no numbers ([80.lv](https://80.lv/articles/santa-monica-studio-showed-how-interactive-wind-and-vegetation-were-made-for-god-of-war), opened). We found no Frostbite or Battlefield wind source. The physics numbers in this file are therefore the real target, not game parameters.

---

## 2. Per topic

### 2.1 Spectra: Kaimal, von Karman, Mann

- **Kaimal (surface layer).** See finding 1. Normalized `f = n z / U`. Zero-frequency ordinate `S_u(0) = 105 u*^2 z / U`, which with the definition used in Simiu's eq. 1 to 6 gives an integral scale proportional to z. Source: Simiu 2019 above.
- **Kaimal (IEC form, hub-height).** `S_k(f) = 4 sigma_k^2 (L_k / U) / (1 + 6 f L_k / U)^(5/3)` for k in u, v, w, with `L_k = 8.1, 2.7, 0.66 x Lambda1` and `sigma_k = 1, 0.8, 0.5 x sigma_1` (arXiv 2610.33513, eq. 11 to 13). Its `f S` peak is at `f L_u / U = 0.25` (DERIVED, from `1 + 6x = 10x`), i.e. wavelength `4 L_u`.
- **Von Karman (isotropic).** `E(k) = alpha eps^(2/3) L^(5/3) (kL)^4 / [1 + (kL)^2]^(17/6)`, `alpha = 1.7`, peak at `kL = sqrt(12/5)`, so `L ~ 1.55 / k_peak`. Source: [Kelly 2018](https://wes.copernicus.org/articles/3/533/2018/). The wavelength at the peak is `2 pi / k_peak = 2 pi L / 1.55`, about 4 L (DERIVED), consistent with the Kaimal 4 L_u above.
- **Mann model.** Isotropic von Karman tensor deformed by uniform shear (rapid-distortion theory); shear-distortion `gamma = 3.9`; `L = 0.7 to 0.8 Lambda1`; `sigma_iso = 0.55 sigma_1`; box dimensions powers of two. Source: [SINTEF SIMA Mann generator](https://sima.sintef.no/docs/5.0/windfield/context/MannWindGenerator.html). It produces elongated, sheared eddies, which is exactly the "streak" look we want, but it is a 3D FFT box generator, not a closed-form function (see 3.7).
- **Integral scale at three heights (our table).** DERIVED from the sources above, flat open terrain, neutral:

| Height | Kaimal peak wavelength 22 z | Simiu `L_u` ~ 9 z | Mann `L_MM` ~ 0.92 z |
|---|---|---|---|
| 2 m | 44 m | 18 m | 1.8 m |
| 10 m | 220 m | 91 m (Simiu worked case) | 9 m |
| 100 m | 2200 m, capped by the boundary layer | IEC 340 m | IEC `L = 0.8 x 42 = 34 m` |

The IEC rows are hub-height design values, not surface-layer scalings; the 100 m cap is the standard's own freeze at 42 m for Lambda1.

- **Variance by wavelength band (DERIVED by numerical integration of the Kaimal formula, neutral, `sigma_u/u* = 2.18`).** Fraction of total variance:

| Wavelength band | at z = 2 m | at z = 10 m |
|---|---|---|
| over 400 m | 0.10 | 0.33 |
| 100 to 400 m | 0.19 | 0.29 |
| 25 to 100 m | 0.29 | 0.21 |
| 6 to 25 m | 0.23 | 0.10 |
| 1.5 to 6 m | 0.11 | 0.04 |
| under 1.5 m | 0.08 | 0.03 |

The 2 m column is what a camera standing in the field feels; the 10 m column is what trees, turbines and clouds should see.

### 2.2 Taylor's hypothesis: how fast the gusts move

- Taylor says a frozen pattern moves at the mean wind. Over canopies, small and mid scales move faster: mixing-layer eddies at about 1.55 Uh (LES), 1.8 Uh (literature) per [Dupont 2010](https://yakari.polytechnique.fr/Django-pub/documents/duponts2010rp-1pp.pdf); `Uc = 1.75 Uh = 7.7 u*` in a forest trunk space (SNIPPET: [AMS abstract](https://ams.confex.com/ams/18BLT/webprogram/Paper139937.html), redirected, not read in full).
- Large scales (`k z < 1`) advect close to the mean wind at their own height; small inertial-range scales decorrelate faster, with convection speed dropping like `(kz)^-0.8` in the clearcut, versus `k^-1/3` reported for grassland (arXiv 2507.12069v2). Sweeping by the large eddies, not true advection, explains part of the "faster than mean" result (same paper; and SNIPPET for Everard 2021).
- Net for synthesis: the big cells should ride at the wind speed of the height they belong to (about 10 to 30 m, faster than Uh), the canopy-scale pattern at 1.4 to 2 Uh. So the fine honami pattern is overtaken by the larger gust cells. Our current code advects every layer at one `c = ratio x Uh`; this is the biggest structural gap (DESIGN INFERENCE from the two sources above, not a measured result).
- Frozen turbulence breaks down in time: eddy turnover time `L / sigma_u` is about 80 s for L = 100 m and sigma = 1.25 m/s (DERIVED), against a 20 s crossing time at 5 m/s. A purely translating pattern is credible for several crossings, then needs slow evolution.

### 2.3 Canopy coherent structures (beyond the previous lane)

- Mixing-layer analogy: Raupach, Finnigan and Brunet 1996 give the large-eddy spacing as `Lambda_x = 8.1 Ls`, with `Ls` the shear length at canopy top (U divided by its gradient). Confirmed only secondhand: [agris abstract](https://agris.fao.org/search/ru/records/6798dcebd6a63682f045d041) (abstract only) and an urban-canopy study quoting the rule (search results). For `Ls = 0.3 h` (Dupont) that is 2.4 h; LES gave 3.5 h plus or minus 0.4 h. For canola h ~ 1 m: 3 to 4 m.
- Sweeps and ejections: SNIPPET only from search summaries of canopy LES (sweeps give most momentum flux in the canopy; ejections can dominate above); no ramp spacing number found. "Ramp" (slow rise, sharp drop) structures and 8 h spacing are from memory (UNVERIFIED).
- Ghisalberti and Nepf (previous lane) report waving channels out of phase with neighbors: lateral decorrelation at roughly canopy-height scale.

### 2.4 Gust shapes and gust factor

- Shape: see finding 7. One EOG-like event has a lull of about 3.5 s, a rise lasting about 3.5 s to a peak at mid-time, then a trough, 10.5 s overall.
- A gust "event rate": the standard defines a design event, not an occurrence rate. We found no opened source for typical gust frequency (UNVERIFIED). From the spectrum instead: variance at wavelengths 25 to 100 m (5 m/s wind) corresponds to periods of 5 to 20 s, a gust "event" every 10 to 20 s in the field.
- Gust factor vs averaging time: finding 10. A statistical shortcut for amplitude: peak over a window is about `1 + g I` with peak factor `g` of roughly 3 for 10 min windows (UNVERIFIED, textbook memory; Masters 2010 uses the same peak-factor idea in its eq. 3 but the equation did not extract).

### 2.5 How a gust front looks from above

- Elongated along the wind. IEC length-scale ratio 3 : 1 for u over v, coherence-based about 12 : 1 at a given frequency (findings 4, 5); ABL streaks far longer (finding 11, SNIPPET).
- Wider and longer in total at larger scales: lateral extent follows `min(wavelength / 12, Lc / 1.44)`.
- Gusts of canopy scale (4 to 9 h) are only a few meters long and one canopy height wide (previous lane: Finnigan et al. notes), so near the camera we see them as grain on the larger streaks.

### 2.6 Gust strength with height

- Absolute `sigma_u` is nearly constant through the surface layer (`~ 2.2 to 2.4 u*`), while the mean wind grows with the log law, so relative gust falls: `sigma_u / U = (sigma_u / u*) kappa / ln((z - d) / z0)`. Values in finding 9. Peak gusts in m/s are thus similar at 2 m and 20 m, but the field at 2 m looks much more variable relative to its mean.
- Mean-wind speed-up with height (log law, DERIVED with d = 0.6 m, z0 = 0.13 m for ~1.2 m canola, from the "d = 0.5 h, z0 = 0.11 h for wheat" SNIPPET in the wur.nl crop study): U(10 m) / U(30 m) / U(100 m) = 1.00 / 1.26 / 1.55. The canopy-top Uh is only about 0.3 to 0.5 of U10 (UNVERIFIED for canola).

### 2.7 Cheap synthesis options

| Approach | Cost | Fit to constraints | Verdict |
|---|---|---|---|
| Layered anisotropic fbm bands, one noise band per spectrum band, each scrolled at its own speed | 3 to 4 noise taps | Closed-form in (x, z, t); deterministic | Adopt |
| Sum of sines with spectrum weights (Shinozuka-style random phases) | N sines per sample | Closed form; but sine sums look periodic and wavefront-straight | Use only for the very big, near-planar layer (3 to 5 sines) |
| Pre-generated tileable 2D texture from an FFT of a Kaimal filter, scrolled | 1 texture tap per layer | Deterministic given seed; exact spectrum | Strong option if fbm bands look blobby; needs a texture, one-time startup cost |
| Mann turbulence box | 3D FFT, offline | Right physics, not closed form | Reject for now; keep as ground truth for a one-off comparison |
| Curl noise (previous lane) | extra taps | Fine for dust/seeds | Not for the gust magnitude layer |

---

## 3. Recipe for our gust field

All numbers are starting values to tune against shots; the sources fix the structure (bands, anisotropy, advection ordering, amplitude trends), not the final look. `Uh` is `windSpeed` in `wind.js` (canopy-top mean).

### 3.1 Frame

- Canopy-top mean `Uh`; `U10` is about `2.5 x Uh` (UNVERIFIED, see 2.6). Gust amplitudes are expressed as a share of the canopy-top `sigma_u`. At 2 m the DERIVED intensity is 0.23; at canopy top use `sigma_u / Uh ~ 0.4` as the starting value (between the 0.23 at 2 m and the 0.7 SNIPPET at corn-canopy top; tune by eye).
- Final multiplier replaces the current `1 + g * strength * 1.6`: `gust = max(1 + sigma_total * sum_i w_i n_i, 0)`, with `n_i` in -1..1 roughly unit variance. (Value noise has variance about 0.3, so divide by about 0.55 to make `n_i` unit-variance; measure it, do not guess.)

### 3.2 Layers (wavelengths and weights come from the Kaimal band table at z = 2 m)

| Layer | Wavelength along wind | Cross-wind wavelength | Advection speed | Share of variance | Weight w_i (of sigma) |
|---|---|---|---|---|---|
| G1 large cells | 400 m (band 250 to 800) | 150 m | `1.3 x U10 ~ 3.3 Uh` | 0.10 + 0.19 combined into one band at 0.2 | 0.45 |
| G2 mid streaks | 80 m | 20 m | `1.1 x U10 ~ 2.7 Uh` | 0.29 | 0.54 |
| G3 small gusts | 20 m | 3.5 m | `2.2 Uh` | 0.23 | 0.48 |
| G4 canopy turbulence | 4 m (= 4 h) | 0.7 m | `1.6 Uh` | 0.11 + 0.08 | 0.43 |
| W honami (existing L2) | `c / f0`, c = 1.4 to 2.0 Uh | patchy, about 1 h wide | `c` | gated by G3 and G4 | existing `waveAmp` |

Notes on the table.
- Wavelength for fbm: the cell size in `fbmNode` is about half the wavelength; set `gustScale = wavelength / 2`.
- Cross-wind wavelength = along-wind / 4 for G1 to G2 (between IEC 3 : 1 and coherence 12 : 1), tighter for G3, G4 (about 1 : 6) because coherence gives `wavelength / 12`. Current code uses 1 : 0.6, which is far too round.
- Advection ordering (G1 fastest, G4 slowest of the gust layers) is the Taylor/mixing-layer result of 2.2. Because layers move at different speeds, the combined pattern changes shape with time without any extra noise dimension: that is our cheap stand-in for eddy evolution. If it still looks rigid, add 10 to 20% speed difference between G1 and G2 or shift G1's lateral offset by a slow sine of period `L / sigma` (about 80 s).
- Band weights are `sqrt(variance share)` of the total, per 2.1; they are tunable via one scalar `gustStrength`, matching the existing knob.
- Spectrum slope check: adjacent bands in the table differ by 4x to 5x in wavelength, and weights differ by 1.1 to 1.2x there, consistent with the `0.79 per octave` rule in finding 2 (4.5x is 2.2 octaves, giving 0.6 to 0.7; the table is a bit flatter to keep large cells visible).

### 3.3 Per-layer sampling (pseudocode against `wind.js`)

```
for layer i:
  c_i      = speedFactor_i * (i <= 2 ? U10 : Uh)      // G1/G2 follow U10, others Uh
  s        = along - c_i * t
  p_i      = ( s / (wl_i/2),  across / (cross_i/2) )
  n_i      = fbm(seed + k_i, p_i, 1)                  // 1 octave per band
  accum   += w_i * n_i
gust       = max(1 + sigmaTotal * accum, 0)
```

- Four taps (or three, merging G3 and G4 into one two-octave call) plus the existing wave. Same cost class as today's two noise calls.
- Add `seed + k_i` offsets so layers are decorrelated. Add a per-layer constant offset in `across` so cell lines do not align at the origin.

### 3.4 Amplitude vs height (for trees, clouds and turbines reading the same function)

- Use the 10 m column of the band table: more variance in the large bands, 10 to 40% intensity less than at canopy top. Rule: `sigmaTotal(z) = 0.4 Uh_scale at z <= h`, falling to `0.17 U10 / Uh_equiv` at 10 m (finding 9).
- Cell size grows with height: wavelength `~ 22 z` below the saturation height, capped near 400 to 600 m for our world scale (IEC's 4 x 340 m).
- Mean wind rises per the 2.6 log law; trees at 8 to 15 m should read the G1/G2 layers at roughly `U10`, not Uh.

### 3.5 Gust events (rare, readable, deterministic)

- Overlay at most one EOG-shaped event at a time, placed by a hash of the integer period index and the seed. Shape from finding 7; amplitude a fraction of `3.3 sigma` (for "typical" use 1.5 to 2 sigma, about 0.5 to 0.6 of the formula value); duration 10.5 s at the point, which at `c ~ 3 Uh` is a footprint of 30 to 60 m along the wind.
- Front geometry: cross-wind width 1/4 to 1/3 of the along-wind footprint; the whole event moves at G2's speed.
- One event per 20 to 60 s at a given spot; our spectrum bands already generate gusts every 10 to 20 s, so events are accents.

### 3.6 Honami coupling

- Keep L2 as is, but gate its amplitude by `max(G3 + G4, 0)` instead of the whole `gust`, so wave patches appear on the local gust crests and vanish in lulls. Preserve `c = 1.4 to 2.0 Uh`, `lambda = c / f0`.
- Per-plant flutter amplitude scales with `sigma_local = sigmaTotal * sqrt(w3^2 + w4^2)` so the shiver is strongest in gust cores.

### 3.7 Spectrum-faithful alternative (if blobs look wrong)

- At startup, FFT-synthesize one 512x512 tileable texture with amplitude `sqrt(S(k))` (Kaimal filter, wavelength range 4 to 400 m, aspect 4 : 1, random phase from the seed), and scroll two copies at the G1 and G2 speeds. One tap each. Same determinism guarantee (seeded). This is the "pre-baked fbm" option from 2.7.

---

## 4. Open questions

1. **Prairie values for the log law.** Canola height at flowering, `d` and `z0`, and the ratio `Uh / U10` are assumed (wheat `d = 0.5 h`, `z0 = 0.11 h` from a snippet only). Needs a measured canola or crop source.
2. **`sigma_u / u*` and canopy-top turbulence intensity.** Our 0.4 starting value interpolates between a derived 0.23 (2 m) and a snippet 0.7 (corn canopy top). The 2.4 number is unverified; our own Kaimal integral gave 2.18. Needs Panofsky and Dutton or Kaimal and Finnigan 1994.
3. **Gust factor numbers** (3 s over 10 min, by roughness). Durst 1960 and the WMO guide did not open. Do we need them, or does the band spectrum already give the right peaks?
4. **Rise/fall asymmetry.** Do real prairie gust fronts show a sharp leading edge (ramp-cliff)? Not sourced. Candidate: skew each band with `n -> n + 0.3 n^2` and verify against reference footage.
5. **Streak aspect ratio.** The ABL LES streak result (20 : 1) and the IEC coherence (12 : 1) are higher than IEC's 3 : 1 length-scale ratio. Which should look right at 5120x1440? Plan: start at 4 : 1 and compare the metrics bridge `goldShare` variance against the reference photos.
6. **Eddy evolution.** Whether layer speed differences alone are enough to avoid "frozen pattern" look; fallback is a third noise coordinate advancing at `sigma_u / L`.
7. **Game parameters.** Ghost of Tsushima's actual noise scales and scroll speeds are in members-only GDC slides; Frostbite/Battlefield wind unfound. If Matt can supply a lead, it would calibrate against shipped looks.
8. **Large-scale cap.** We cap the biggest cell near 400 to 600 m. Is that visible at all in a 5120x1440 frame at a given altitude? Needs a test shot with only G1 on.
9. **Calibration against a measured prairie record.** No Saskatchewan anemometer series was found. A 1 Hz record at 2 and 10 m would pin `sigma_u / U`, gust period and the advection ratio in one go.
