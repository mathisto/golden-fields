# Night rendering: stars, Milky Way, moon (procedural, alias-free)

**Scope:** how we draw a convincing night sky from code only (no textures, no catalogs), deterministic, at 5120x1440, 30 deg vertical FOV, about 6 ms of 8.3 ms. Integrates with `src/sky.js` (not read in this lane).
**Tags:** OPENED = page read this session; SNIPPET = search-result text only; UNVERIFIED = recalled from memory or computed by us, check before relying. **Honest status: this lane had no web access in the session, so nothing below is OPENED. Every source is cited from memory (UNVERIFIED) and every number marked "computed" is our arithmetic.** Shadertoy code is CC BY-NC-SA: ideas only, none copied.

## 1. Top findings

1. Our frame is tiny on the sky: 0.02 deg/px, so one pixel is about 3.5e-4 rad, about 1.2e-7 sr. Horizontal FOV is about 88 deg, so the frame covers about 2600 sq deg, about 6% of the sphere. At mag 6 we see about 300 stars in frame; at mag 8 about 2600. (computed)
2. Real star counts rise about x3 per magnitude (cumulative: about 15 stars brighter than mag 1, 48 at 2, 170 at 3, 510 at 4, 1600 at 5, 4800 at 6 over the whole sky). Sample magnitudes by inverse CDF of N(<m) = N0 * 10^(0.48 m). Yale Bright Star Catalogue statistics. https://en.wikipedia.org/wiki/Bright_Star_Catalogue (UNVERIFIED)
3. Flux, not peak, is the invariant. Draw each star as a normalized 2D Gaussian whose integral is the star's flux: pixel = F / (2 pi sigma^2) * exp(-r^2 / 2 sigma^2). Sampled on the pixel grid the total flux ripples by about 2 exp(-2 pi^2 sigma^2): 0.2% at sigma 0.6 px, 1.5% at 0.5 px, 3% at 0.45 px. So sigma >= 0.6 px (FWHM 1.4 px) means a moving star never visibly pulses. (computed from Poisson summation)
4. Faint stars then disappear by dimming (peak = 0.44 F at sigma 0.6), never by flickering. This is the same energy-conserving rule used for point lights and stars in space games; Space Engine and Elite Dangerous describe magnitude-to-brightness scaling with a fixed PSF. https://spaceengine.org (UNVERIFIED)
5. Jensen et al., "A Physically Based Night Sky Model" (SIGGRAPH 2001) is the reference decomposition: stars from a catalog, Milky Way, moon with phase and earthshine, zodiacal light, airglow, twilight, atmospheric extinction. We use its structure but replace the catalog and Milky Way texture with generators. https://graphics.stanford.edu/~henrik/papers/nightsky/ (UNVERIFIED)
6. Hillaire, "A Scalable and Production Ready Sky and Atmosphere Rendering Technique" (EGSR 2020, also in UE) and Bruneton 2017 give us a transmittance term. Starlight, moon and Milky Way get multiplied by transmittance to space and the twilight sky is added on top, which fades stars correctly at dusk. https://sebh.github.io/publications/egsr2020.pdf ; https://ebruneton.github.io/precomputed_atmospheric_scattering/ (UNVERIFIED)
7. B-V to temperature: T = 4600 (1/(0.92 (B-V) + 1.7) + 1/(0.92 (B-V) + 0.62)) K (Ballesteros 2012, arXiv 1201.1809). Then blackbody to RGB with a Planckian-locus fit. Ideas only for fits found on Shadertoy. (UNVERIFIED)
8. Extinction: air mass X = 1/(cos z + 0.50572 (96.07995 - z)^-1.6364), z in degrees (Kasten and Young 1989). Magnitude loss = k X with k about 0.10 (R), 0.15 (G), 0.25 (B) per air mass at a clean site; this reddens and dims stars toward the horizon for free. (UNVERIFIED)
9. Scintillation grows about like X^1.5 to X^1.75 (Young 1967; Dravins 1997). Make it a pure function of (star id, time, X), no state. (UNVERIFIED)
10. Moon sky glow: Krisciunas and Schaefer 1991 scattering function f(rho) = 10^5.36 (1.06 + cos^2 rho) + 10^(6.15 - rho/40), rho in degrees from the moon. Use its shape, tune the amplitude. (UNVERIFIED)
11. The Milky Way is mostly unresolved stars: a smooth band (Gaussian in galactic latitude, about 8-10 deg scale height) times noise, minus dust lanes. Faint star density should follow the band so the grain and the glow agree. Procedural-galaxy shaders and Space Engine do this; the band orientation (north galactic pole RA 192.86, Dec +27.13; center RA 266.4, Dec -28.94) is public. (UNVERIFIED)
12. three.js ships no star-field example worth copying, and its TSL sky (`SkyMesh`, Preetham or Hosek-Wilkie style) has no night term. Plan: our own fullscreen sky node. (UNVERIFIED)

## 2. Techniques

**Star placement, cell grid.** Map the celestial direction to a cube face (or octahedral map) and divide into a uniform grid. Cube cells vary about 5x in solid angle (corner vs center: (1+u^2+v^2)^-1.5); a tan warp u' = tan(u pi/4) cuts that to about 1.4x, and we scale each cell's star probability by its solid angle anyway. Octahedral has about 2x variation and no seams but a costlier inverse. (computed / UNVERIFIED) Hash (face, i, j, seed) to a uint with a PCG-style integer hash (Jarzynski and Olano, JCGT 2020, "Hash Functions for GPU Rendering"; UNVERIFIED), then draw: presence, magnitude, jitter, B-V, twinkle phase.

**Fragment evaluation vs instanced sprites.** At mag 6.5 there are about 8000 stars on the whole sphere, 400 in frame, so instancing is trivially cheap, but it needs CPU generation, uploads, and a separate sprite pass with blending. The cell approach is stateless, is a pure function of direction, handles the unlimited faint stars that make the Milky Way grain, and costs one hash per layer if we keep jitter inside the cell interior (margin >= 3 sigma), so no neighbor search. Cost, computed: 7.4M px x 2 layers x about 60 ALU is under 1 GFLOP. Cell-grid wins; keep instancing only as a fallback for the 20 brightest named stars if we want diffraction spikes.

**Layers.** (a) Bright layer: coarse cells (about 2 deg), mag -1 to 4, about 500 stars, wider Gaussian wings and a faint glow term (PSF tail 1/r^3 scaled by flux) so Sirius-class stars bloom. (b) Mid layer: cells about 0.5 deg, mag 4 to 7.5. (c) Faint layer: cells about 0.15 deg (7 px), mag 7.5 to 10, density multiplied by (1 + k MW(l,b)); these pixels average into the band glow. Per-layer star probability p = density(m range) * cell solid angle, capped at 1.

**Anti-aliasing.** Use sigma in pixels derived from screen derivatives, `pxAngle = length(fwidth(dir))`, never a constant, so resolution or FOV changes keep it right. Peak brightness is flux / (2 pi sigma^2) in pixel units; flux in linear units is F = 10^(-0.4 (m - m0)) * gain, with m0 chosen so mag 6 lands near 6-10% display level over our dark sky. Gaussians below the cell's edge margin are skipped. Truncate at 3.5 sigma.

**HDR and knee.** The eye sees mag 6 stars against about 21.5 mag/arcsec2 sky, a contrast no 8-bit display reproduces. We cheat with a display-referred star curve: disp = 1 - exp(-F_pix * g) so faint stars stay linear, bright ones roll off to white and bloom, never clipping with hard edges. Add triangular dither at the final output so stars under one code value still show on average (UNVERIFIED but standard practice). Sub-pixel flux from the moon or planets is exposed separately (local adaptation).

**Color.** Draw B-V from a skewed distribution (mean about 0.65, range -0.3 to 1.8; bright stars skew redder, since giants dominate the bright end). T from section 1, RGB via a blackbody fit, normalize to unit luminance, then desaturate to about 40-55%, because stars look nearly white to the dark-adapted eye except the brightest. Multiply by per-channel extinction T_c = 10^(-0.4 k_c X).

**Twinkle.** gain = 1 + s * (0.5 sin(2 pi f1 t + p1) + 0.3 sin(2 pi f2 t + p2) + 0.2 sin(2 pi f3 t + p3)), s = min(0.5, 0.05 X^1.5), f in 4-14 Hz, phases hashed from star id. Near the horizon give R, G, B slightly different phases for the chromatic flashing. It is deterministic in t and breaks strict flux conservation only in time, not in camera motion.

**Milky Way.** Build galactic basis vectors from the celestial angles above; get (l, b) from the direction. Glow = exp(-b^2 / 2 h^2) with h about 8 deg, times a longitude profile (peak at l = 0, bulge Gaussian about 10 deg wide, fading to about 30% at the anticenter), times fbm star clouds, with a handful of hand-placed bright clouds (Sagittarius l 5, Scutum l 27, Cygnus l 76, Carina l 287). Dust: ridged fbm confined to |b| < 4 deg, strongest for l 0-70 (Great Rift) and a dark blob at l 302 (Coalsack); multiply glow by (1 - dust). Color: warm yellow-white toward the center, cooler elsewhere. Band-limit the noise using `pxAngle`, fading octaves finer than 2 px; use a seed-keyed 3D noise on the unit direction so no seams. All low-frequency, so bake once into a small cube render target (6 x 1024^2, 0.09 deg/texel) on seed change and sample it bilinearly; Earth rotation only rotates the lookup. (UNVERIFIED design choice, our own)

**Moon.** Apparent diameter 0.52 deg is only about 26 px across at 0.02 deg/px, so a procedural sphere shaded per pixel is plenty: n = (x, y, sqrt(1 - r^2)) in the view-aligned frame, rotated into a moon-fixed frame for albedo. Phase from the sun direction s in that frame. Shade with Lommel-Seeliger, L = albedo * mu0 / (mu0 + mu) (flat full moon, no limb darkening; Hapke family, UNVERIFIED), not Lambert. Albedo: 3-octave noise for maria on a sphere, a few Voronoi craters, one bright ray crater. Edge: smoothstep over 1 pixel. Earthshine on the dark side: about 1% of the lit-side radiance, scaled by (1 - phase) fraction and tinted blue (UNVERIFIED magnitude). Exposure: tone-map the moon on its own curve, peak about 0.9, so maria remain visible. Halo: I(theta) = a / (1 + (theta/theta0)^2)^1.2, theta0 about 1 deg, amplitude proportional to haze optical depth, plus an optional faint 22 deg ring. Moonlit sky glow adds K&S f(rho) and also raises the star visibility threshold.

**Twilight blend.** Star and Milky Way term = stars * transmittance(z) * visibility, where visibility = 1 / (1 + L_sky / L_dark)^p. Dim stars vanish first as the sky brightens, which is how the eye behaves; p about 1 to 2, tune by eye. The sky color pass (daylight or twilight) is added independently on top. Below the horizon, fade everything with the existing night-ground rule.

## 3. Recipe

Order inside the sky node, one fullscreen pass, `src/sky.js` extended:
```
dirW   = normalize(worldRay)                     // from camera
dirC   = R_celestial(lat, lst(time)) * dirW      // pure function of time
pxAng  = length(fwidth(dirC))                    // radians per pixel
sig    = max(0.6, 0.0) * pxAng                   // sigma in radians
z      = acos(dirW.y); X = airmass(z)            // Kasten-Young, clamp z<89.5
Tc     = exp(-0.4*ln10 * vec3(.10,.15,.25) * X)  // per channel
starsRGB = 0
for layer in [bright, mid, faint]:
   (face,uv) = cubeFace(dirC); g = layer.grid
   cell = floor(uv * g); h = pcg4(face, cell, seed, layer.id)
   if h.x > layer.prob(cellArea(face,cell)) continue
   m   = layer.mag(h.y)                          // inverse CDF, ~x3 per mag
   ctr = (cell + mix(margin, 1-margin, h.zw)) / g // jitter inside interior
   dpx = angDistPx(dirC, cubeToDir(face, ctr), pxAng)
   F   = 10^(-0.4*(m-m0))
   tw  = twinkle(h.x, time, X)
   col = bvToRGB(bv(h, m)) * Tc * tw
   starsRGB += col * F * exp(-0.5*dpx*dpx/sigPx^2) / (2*pi*sigPx^2)
   starsRGB += col * F * layer.glow / (1 + (dpx/3)^3)    // bright layer only
mw   = sampleBakedCube(galacticGlowCube, dirC) * Tc      // dust and clouds baked
mwGrain = faint layer already density-modulated by mw.w
vis  = 1 / pow(1 + skyLum / L_dark, p)
night = (starsRGB + mw) * vis * exposureStars
moon  = moonDisc(dirW, moonDirW, sunDirInMoonFrame) + haloMoon(dirW)
sky   = twilightSky(dirW, sunDirW) + moonGlow(dirW) + night * transmittanceToSpace(dirW)
out   = dither(displayKnee(sky + moon))
```
TSL notes: write the hash with `uint` math if the TSL build exposes it, otherwise `fract(sin)`-free float hashes are not stable across GPUs, so prefer integers (UNVERIFIED for our three version). Bake the Milky Way once with a compute node or a render-to-cube pass keyed by seed; stars stay in the fragment pass. Use `fwidth` for `pxAng`, or the camera's known FOV and resolution (cheaper, and exact: 0.5 * fovY / height).

Lighting the scene: moon as a directional light, color about (0.8, 0.85, 1.0), illuminance scaled by phase (full about 1, quarter about 0.15, since illumination falls faster than the lit fraction; UNVERIFIED), times transmittance(moon altitude). Add a hemisphere term from the sky (twilight, then Milky Way plus airglow, very low, bluish) so shadows never go black. Starlight alone is about 1/1000 of full moon; keep it as an ambient floor, not a light.

Cost budget: stars about 0.3 ms (three layers, interior jitter), moon disc about 0.05 ms (26 px area, branch out elsewhere), Milky Way sample about 0.1 ms, cube bake once (about 2 ms on seed change). Total under 0.6 ms of the 6 ms budget. Check with the `fields` metrics bridge before and after.

## 4. Open questions

- Sigma floor: 0.6 px is our computed minimum for flux stability; do stars at that FWHM (1.4 px) look too soft or too fat on a 32:9 monitor at viewing distance? Try 0.55 and 0.7 and look.
- Where do we draw the visibility line (mag 6 vs 6.5 at our sky luminance)? Depends on how dark `src/sky.js` makes the night; we need its zenith radiance before tuning L_dark.
- Do we want the planets (Venus, Jupiter, Mars) as bright layer entries with fixed positions per seed, or ephemerides? A deterministic fake ephemeris is cheap; real orbits are not needed.
- Latitude and date: a fixed latitude with lst driven by time is enough; do we want the seasons (Milky Way height in summer vs winter) to follow the date?
- Does the day/night rule need Hillaire's LUTs, or does the existing sky provide a transmittance we can reuse? We have not read the code.
- Verify every UNVERIFIED number above against its source (Jensen, Hillaire, Ballesteros, Kasten-Young, K&S 1991) before it becomes a constant in code.
