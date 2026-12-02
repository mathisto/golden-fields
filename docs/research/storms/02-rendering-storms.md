# Rendering distant cumulonimbus storms and lightning (three.js WebGPU + TSL)

Scope: one to a few cumulonimbus (Cb) storms 30-150 km out, tower to ~12 km, wide anvil, rain shafts, lightning flashes, all a pure
function of (seed, time). Fits the existing half-res cloud pass and Hillaire LUTs. Research lane 02 of `docs/research/storms/`.
Tags: OPENED = we fetched the page this session (the fetch tool returns a summary, not the full slides); SNIPPET = seen only in search
results; UNVERIFIED = our knowledge or arithmetic, not checked against a source. No Shadertoy code was read or copied.
Honest limit: we did not open the slide PDFs themselves, so every talk-level claim below is title/abstract level.

## 1. Top findings

1. Guerrilla extended Nubis for Horizon Forbidden West with "tornadic superstorms", internal lighting and lightning flashes, using
   temporal upscaling for fast-moving clouds and no expensive sims. OPENED: https://gdcvault.com/play/1028023/The-Real-Time-Volumetric-Superstorms
   The page names no rain or Cb method. The slides (not read) are the place to look.
2. "Nubis Cubed" (voxel clouds, Advances 2023, not 2022) covers light-sampling acceleration and cloud-specific lighting hacks (dark edges,
   inner glow). OPENED: https://www.guerrilla-games.com/read/nubis-cubed ; slides https://advances.realtimerendering.com/s2023/Nubis%20Cubed%20(Advances%202023).pdf (SNIPPET).
   Voxels buy authored shapes; we do not need them for a 100 km view where one pixel is ~50-100 m (UNVERIFIED arithmetic, section 2.1).
3. Nubis Evolved (SIGGRAPH 2022) is a vertical-profile model for skies: density = height-gradient x low-frequency coverage, eroded by
   detail noise. SNIPPET: https://advances.realtimerendering.com/s2022/SIGGRAPH2022-Advances-NubisEvolved-NoVideos.pdf
   A Cb is the same recipe with a taller profile plus an anvil term.
4. HZD 2015 flagged cumulonimbus as the hard case (very tall, expensive) and noted inter-cloud shadowing was hard with voxels. SNIPPET:
   https://www.advances.realtimerendering.com/s2015/The%20Real-time%20Volumetric%20Cloudscapes%20of%20Horizon%20-%20Zero%20Dawn%20-%20ARTR.pdf
5. Nubis 2017 (Decima) gives the authoring and lighting basics we already mirror: Beer-Lambert, dual-lobe HG, "powder" darkening, a few
   light taps. SNIPPET: https://advances.realtimerendering.com/s2017/Nubis%20-%20Authoring%20Realtime%20Volumetric%20Cloudscapes%20with%20the%20Decima%20Engine%20-%20Final%20.pdf
6. Frostbite (Hillaire 2016): sun and sky lighting of clouds from the atmosphere's transmittance and sky LUTs, scalable to 30/60 fps.
   SNIPPET: https://media.contentapi.ea.com/content/dam/eacom/frostbite/files/s2016_pbs_frostbite_sky_clouds.pdf
   Hillaire 2020 (production sky LUTs): https://diglib.eg.org/handle/10.1111/cgf14050 (SNIPPET).
7. RDR2 (Bauer, SIGGRAPH 2019 Courses) is cited by Disney's Raya paper for multiple-scatter by summing several octaves of direct light
   (SNIPPET: https://media.disneyanimation.com/technology/publications/2021/the-atmosphere-of-raya-and-the-last-dragon.pdf).
   We already have a "multiple-scattering lift"; the octave form is the same idea. The RDR2 storm/lightning details we could not
   confirm; a blog (cinevva.com) claims lightning-timing coverage but we judge it unreliable. UNVERIFIED.
8. Atmosphere fact that drives the look: Cb tops stay in direct sun after the ground is dark. Dip of the sun horizon at height h is
   acos(R/(R+h)); for 12 km that is ~3.5 degrees (UNVERIFIED arithmetic). The sunlit anvil at dusk is then just the sun
   transmittance LUT evaluated at the sample's altitude.
9. Haze over 100 km is not negligible: sea-level Rayleigh extinction ~1.2e-5 /m at 550 nm gives tau ~1.2 over 100 km horizontal (blue
   ~2.2), Mie adds ~0.4 (UNVERIFIED, standard Hillaire coefficients). Bases (low) fade hard; 12 km tops fade much less because density
   falls with height. This gradient is a big part of "distant storm" realism.
10. Lightning geometry: midpoint displacement (recursively offset segment midpoints perpendicular, with seeded branches) is the standard
    cheap bolt. UNVERIFIED as to a specific source; it is textbook graphics. Most flashes (~70-80% by common figures, UNVERIFIED) are
    intra-cloud, so the in-cloud glow matters more than the bolt.
11. At 60 km a bolt core a few meters wide is ~0.05 px. Draw it with a 1.5-2 px minimum width and scale intensity by true coverage, so
    it reads as a bright hairline without being a cartoon. UNVERIFIED engineering judgment.
12. Prior art for impostors of distant clouds is mainly sky-dome/billboard tradition; we found no source specific to Cb impostors.
    UNVERIFIED. Our cost estimate (2.1) says we do not need one.

## 2. Techniques

### 2.1 Representation: analytic density, marched inside a bounding box
Pixel footprint: at 5120x1440 and ~45 degrees vertical FOV (UNVERIFIED, set by our camera), one full-res pixel is ~0.03 degrees, so ~55 m
at 100 km and ~110 m at half res. A 12 km tower is ~7 degrees tall at 100 km: about 230 full-res pixels. Detail below ~150 m is
invisible; three coarse noise octaves (4 km, 1.2 km, 400 m) are enough, and finer octaves must fade by footprint (LOD) or they shimmer.

Storm = a small struct, all derived from `hash(seed, stormId)`: ground center, bearing and range (30-150 km), anvil wind direction,
age phase, tower radius, activity. Density field, in storm-local coordinates (x downwind, y up, z crosswind):
- Tower: 5-7 spheres stacked on a slightly leaning axis; radius grows with height (about 2.5 km at 2 km up to 5 km at 9 km), smooth-min
  of the sphere SDFs gives the cauliflower. A rising-core "overshoot" dome above the anvil at ~12.5 km.
- Anvil: a flattened ellipsoid at 9.5-11.5 km, semi-axes ~(35 downwind, 18 crosswind, 1.2 vertical) km, center shifted downwind from the
  tower, thinning with a power-law toward the rim. Optional mammatus: a negative-y bump noise on its underside.
- Base: a flat dark deck at ~1.2-1.6 km, a wall-cloud lip below the tower.
- Density = saturate(-sdf / edge) x (1 - erosion), erosion = billowy Perlin-Worley fbm (reuse our cumulus 3D noise, scaled 4x), with
  erosion weight rising toward the edges so the core stays solid. Add a height gradient so the base is sharp and the top is soft.
- Rain curtain: separate term, see 2.4.
- Time: tower height, anvil radius and rain strength are closed-form functions of age; no state, so seek-safe.

March: intersect the ray with the storm's AABB (analytic slab test), starting at max(t0, 0). Use about 24-32 steps over the chord with
step size growing with distance, jittered by blue-noise-in-time (existing temporal reuse). Work in planet-centered coordinates so
curvature is right (at 150 km the surface drops ~1.8 km, UNVERIFIED arithmetic). Early-out at transmittance < 0.02.

Cost estimate (UNVERIFIED, our arithmetic): half res is 2560x720 = 1.8 M px. One storm covers perhaps 3-6% of them (~90 k px) x 28
steps x ~3 noise taps = ~8 M texture fetches plus 4 light taps on lit samples (~30% of steps), which is roughly 0.2-0.4 ms on a 5070 Ti.
Three storms at that size is still under 1 ms. Our ~2.3 ms headroom (6 of 8.3 ms used) covers it. Measure first.

Impostor alternative: render the storm once into an angular strip (e.g. 1024x256 RGBA16F) and reuse it. It "barely changes over
seconds", but the sun term changes at dusk and lightning changes every frame, so the strip would need separate layers (density-lit base,
emissive-per-flash-position). That is more code than the saving justifies. Keep it as plan B if profiling shows we are over budget:
refresh the strip at 2 Hz and add flash light as a cheap per-pixel term.

### 2.2 Lighting at distance
Per sample p (altitude h, sun elevation mu_s):
- Sun: S = sunIrradiance x transmittanceLUT(h, mu_s) x shadow(p). The LUT call gives the orange/red tops after sunset for free, and
  automatically goes to zero once the sun is below the geometric dip for that altitude (check the LUT's horizon handling).
- Shadow: 3-4 taps toward the sun, spacing 0.4, 0.9, 1.8, 3.6 km (Nubis-style growing steps), plus one far-cone tap at ~8 km. The long
  low-sun path through a 10 km tower makes the base dark and the sun-facing flank bright, which is what we want.
- Multi-scatter lift: sum 4 octaves with (a, b, c) = (0.5, 0.5, 0.5) scaling of extinction, scatter and phase eccentricity. Our existing
  lift can stay as is, because the anvil and tower are optically thick and look right with a strong lift.
- Ambient: top term from the sky-view LUT near zenith, bottom term from ground albedo x sun; blend by normalized height in the storm.
  The anvil underside should be lit mostly by the lit sky near the horizon, so give it a horizon-ring sky term.
- Dark edge / inner glow: Nubis-style, by a "powder" factor that darkens thin density and brightens deep cores. SNIPPET (Nubis Cubed
  page: OPENED, abstract only).
- Phase: two-lobe HG; forward lobe matters for the anvil when the sun is behind the storm (silver lining). Clamp g to avoid a hot disk.

Aerial perspective: our AP LUT probably does not reach 150 km (UNVERIFIED; check its depth range). Do not use it for storms. Instead:
`T = exp(-(beta_R x Hr x dRho_R + beta_M x Hm x dRho_M) / sin(elevation_of_ray))` evaluated in closed form from camera altitude
to sample altitude along the ray, then `color = cloud x T + skyViewLUT(dir) x (1 - T)`, tinted by the sun-lit factor. Apply it per
sample inside the march (not once at the end), because a storm spans 20+ km in depth and its near side must differ from its far side.
Near-horizontal rays use the horizontal-limit formula to avoid the 1/sin blow-up.

### 2.3 Lightning
Schedule (stateless, deterministic): bin time into 0.5 s bins. For each storm, per bin k: `u = hash(seed, storm, k)`; a flash starts in
the bin if `u < rate(t) x 0.5 s`, where `rate(t) = base x activity(t)` and activity is slow value-noise on a ~60 s scale (bursts and lulls).
This is a discretized Poisson process (UNVERIFIED as phrasing; the math is standard). Start offset inside the bin = hash2 x 0.5 s. To
evaluate frame time t, look back 3-4 bins (a flash lasts up to ~1.2 s) and sum the contribution of each flash that began in them.
A flash has 1-4 strokes: stroke i at `t0 + sum(gap_j)` with gap 40-120 ms, amplitude `a_i`, decay tau 30-90 ms, plus a faint continuing
current after the first stroke: `I(t) = sum a_i exp(-(t-t_i)/tau_i) x step(t-t_i) + c x exp(-(t-t0)/0.3)`. At 120 fps a frame is ~8 ms,
so strokes are visible for several frames; no flicker aliasing.

Type: `u2 < 0.25` is cloud-to-ground (CG), otherwise intra-cloud (IC). Flash point: IC inside the tower/anvil (2.5-9 km up, random
offset within the footprint); CG starts at the tower base and ends at the ground inside the rain footprint.

In-cloud glow: emissive added in-scatter at each march sample: `L_flash(p) = I(t) x F x sigma_s x w(p) x exp(-|p - pf| / r0)`,
isotropic phase 1/(4 pi), r0 ~3-6 km (clouds are optically thick, so light dies within a few km), w(p) an optional one-tap transmittance
from p toward pf. Add only while I(t) > 0.01 so the common frame has zero cost. Because the field is fixed in space, a flash lights the
whole storm shape in a believable pulse of the interior.
Wider effects: (a) flash light on our existing cumulus slab: add `I x F2 / (1 + (|p - pf| / d0)^2)` to its in-scatter (a one-line term
reusing the same storm uniform); (b) sky and horizon haze brightening: add a small uniform (cool white) term to the sky-view at the
storm's bearing within ~30 degrees, scaled by I. (c) Optional: add a tiny term to terrain/grass ambient.

Bolt: seeded midpoint displacement from the CG start to the ground point. Level 0 is one segment; each of 6 levels offsets the midpoint
by a random perpendicular vector of length `0.18 x segLength` (halving per level), giving 64 segments (~100 with branches). At each level
a segment spawns a child branch with probability 0.12 (direction deflected 25-50 degrees, length 0.5x parent, 3 levels). Compute in JS
only for the active flash and upload ~120 segments into a small instance buffer (cheap because it is active ~0.2 s at a time).
Draw as additive camera-facing quads in the HDR scene pass, with width `max(physicalWidth, 1.5 px)` and intensity scaled by the
coverage ratio; multiply by T(aerial perspective) and by a rain-shaft transmittance if the bolt is behind the curtain.
IC "anvil crawlers" (horizontal bolts under the anvil) are a cheap extra: same routine, flat.

### 2.4 Rain shafts
A rain shaft is a density column under the base, not under the whole tower: a downwind, off-center column (precipitation falls from the
core and is blown) with soft cylindrical falloff, sheared slightly by wind with height.
- Density: `rho_rain = columnMask(x,z) x heightFade(y) x (0.6 + 0.4 x streak(x,z,y))`, with `streak` a vertical-stretched noise (scale
  3 km horizontally, 8 km vertically, drifting down-and-downwind with time) to give "curtain" texture and ragged edges.
- Optical properties: low scattering albedo (dark gray-blue), isotropic-ish phase; lit by the same sun/ambient, never emissive except
  from flashes. Reaching the ground is the key cue: the shaft edge fades into the haze near the ground.
- Virga (hanging shaft not reaching the ground) is a free variation: lower the heightFade floor on some storms.
- Optional, cheap: darken the ground under the shaft in the terrain shader by the storm's mask (rain-cooled shadow) at 30-60 km, if
  the terrain pass already knows storm uniforms.

## 3. Recipe

Uniforms per storm (hash-derived, constant over time except age-based scalars):
`StormU { center: vec3(planet-local), axis: vec3, windDir: vec2, towerR, towerH(t), anvilR(t), baseY, rainMask(t), activity(t) }`
plus `flash { pf: vec3, I: float }[maxActive=3]` computed in JS per frame from the hash schedule. Passes (all inside existing structure):

```
// JS, per frame (pure in t):
for storm in storms:
  age   = f(seed, storm, t)                    // closed-form growth
  flash = flashesAt(seed, storm, t)            // hash bins, see 2.3; returns up to 3 {pf, I, isCG, boltSegs}
  upload StormU, flash[] ; if any isCG && I>0.01: rebuild bolt instance buffer from hash(seed,storm,bin)

// TSL fullscreen half-res cloud pass (existing), added after the cumulus march:
for storm in storms:                           // loop unrolled, 1-3 iterations
  (t0,t1) = rayAABB(ro, rd, storm.bbox)        // bbox: tower + anvil + rain column
  if (t1 <= max(t0,0)) continue
  dt = (t1 - t0) / N                           // N=28, jitter by blue noise
  T = 1; L = 0
  for i in 0..N:
    p   = ro + rd*(t0 + (i+jit)*dt)
    h   = length(p) - R_planet                 // altitude on the sphere
    rho = stormDensity(p, storm)               // 2.1; return 0 fast outside sdf bound
    rr  = rainDensity(p, storm)                // 2.4
    if (rho + rr < eps) continue
    sunT = transmittanceLUT(h, cos(zenith(p)))
    sh   = lightMarch(p, sunDir, rho)          // 4 taps, 0.4..3.6 km
    S    = sunE * sunT * sh * phase2HG(cosSun) * (0.5 + msLift)
    A    = ambientTop*smoothstep(...) + ambientBot*(1 - ...)   // sky LUT near-zenith / horizon ring
    Lf   = sum over active flashes: I * exp(-|p - pf|/r0)       // 2.3 (skip if no flash)
    sigma_s = (rho * albedoCloud + rr * albedoRain) * k
    Ls   = sigma_s * (S + A + Lf/(4*PI))
    Ap   = aerialT(camAlt, h, dist)            // 2.2 closed form
    Lseg = mix(skyViewLUT(rd), Ls, Ap)
    ext  = (rho + rr) * kExt
    Tstep = exp(-ext*dt)
    L += T * (Lseg - Lseg*Tstep) / max(ext, 1e-5)   // standard integral of in-scatter over the step
    T *= Tstep
    if T < 0.02 break
  combine(L, T) into the pass's (rgb, a) output with the cumulus result
```

Composition: the storm sits behind the cumulus slab for most ranges (30+ km away; the slab lives at 1.9-2.8 km overhead and out to the
horizon). Because both are ray-marched in the same pass, march the storm first, then use its transmittance as the "background" of the
slab result. If the slab march already exits at the horizon, do the same for it: slab color x slabT + storm color x slabT x ... Draw order
needs one test at the horizon: slab rays near the horizon are long and may already occlude the storm. Verify visually.

Bolt: a separate instanced additive draw after the cloud composite, in HDR before tone mapping, depth-tested against nothing (it is far).

Step-by-step build order (each shippable, matches our loop):
1. Storm struct + AABB + `stormDensity` with one sphere; show density as flat grayscale. Confirms placement at 60 km and curvature.
2. Full tower/anvil SDF + erosion; lit with sun + ambient only, no aerial perspective. Judge silhouette at 5120x1440.
3. Aerial perspective (closed form) and sunset tops via transmittance LUT; check at sun elevations +10, 0, -2, -5 degrees.
4. Rain shaft; check ground-reaching and virga variant.
5. Lightning schedule and in-cloud glow; check via `window.fields` by stepping t through known flash bins (expose `stormDebug(t)`).
6. Slab lighting from flashes; sky brightening.
7. Bolt geometry and drawing; check line width in px at 30, 60, 120 km.
8. Profile. If over budget: fewer steps, lower-res storm-only pass (quarter res), or the impostor of 2.1.

Pixel metrics to track (match the project harness): storm gold/orange share of anvil at sunset; mean luma jump on a flash frame
(target roughly 3-6x the pre-flash luma inside the storm bbox); frame time delta with storms on vs off.

## 4. Open questions

- What is our AP LUT range? If it already extends to 150 km, we can drop the closed-form AP and reuse it (check before step 3).
- Is the sun transmittance LUT parameterized so it returns a non-zero value for altitude > 0 when the surface sun is below the horizon?
  If it clamps at the horizon, the sunset anvil goes black one stage too early; we would need a custom evaluation.
- Slab vs storm composition near the horizon: which one occludes? Needs a screenshot test with storm at 40 km and slab at its
  denser setting (the slab may hide the base but should never hide the top).
- Do we want a "shelf cloud" or "wall cloud" feature for the closest storms (30-40 km)? It adds a low scud edge; it is cheap in SDF form
  (flattened torus-like arc) but not yet designed.
- Flash statistics: IC vs CG ratio, stroke counts and recurrence rate are from general knowledge here (UNVERIFIED); pin them to a
  published source (e.g. NOAA or a lightning-physics review) before treating them as constants.
- Read the actual Nubis Evolved and Forbidden West storm slides and RDR2 slides for the cumulonimbus profile and the internal-lighting
  trick; we only reached abstract level. This is the best next research hop and could change section 2.2 (Lf term, light taps).
- Temporal reprojection: the storm is far, so reuse of last frame is accurate; if we blend with history, flash frames need a bypass
  (flash intensity > 0 forces history weight to 0 in the storm region) or a flash will smear for several frames.
