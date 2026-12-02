# Research lane 7: materials and light on vehicles

Scope: physically grounded, cheap shading for the traffic in `src/cars.js` (bodies, wheels, glass, trim, lamps, tape) under
our shared `shade()` and the atmosphere LUT, at 5 to 2000 m, 5120x1440, 60 fps floor. This goes deeper than lane 4
(`04-car-rendering.md`, not repeated here) on paint data, glass, metals and rubber, reflections without probes,
specular antialiasing, grime, and distance. It also diagnoses why today's shader reads as toy-like. Written 2026-12-02.
Nothing in the repo was changed; the TSL below is a sketch, not run.

## Evidence legend

- **OPENED**: we fetched the source and read the relevant text or table (PDFs were converted with `pdftotext` and read
  as text; web pages came through a summarizing fetcher, so they are summaries, not verbatim reads).
- **SNIPPET**: a search-result summary only.
- **UNVERIFIED**: our knowledge, recall, or arithmetic. Every number we compute ourselves is here. Check against the
  harness.

Pixel arithmetic uses lane 4's assumption of 60 degrees vertical FOV (1375 px per radian on the 1440 px axis), which is
UNVERIFIED against the real camera.

## 1. Top findings

1. **Today's specular term skips the haze, so distant cars look wrong.** `cars.js` calls `c = shade(...)`, which returns
   `displayKnee(base*lit*T + L)`, and then adds `sky*spec` and `sunSpec` afterward (lines 264 to 275). The reflection is
   therefore added after the aerial perspective and after the tone knee, at full strength at any distance. Lane 4
   asked for "reduced by transmittance". Fix at the root: let `shade()` take an optional `spec` radiance that is added
   before the `ap.T` multiply (one line in `src/light.js`, opt-in like `hemi`). Every material that reflects the sky
   (roads, water, bins) wants the same hook. OPENED (code).
2. **The flat look has three causes, in order: flat face normals, no ground in the reflection, and no scale cues.**
   (a) `cross(dFdx(p), dFdy(p))` gives one normal per triangle, so the Fresnel sky lookup and the sun lobe are constant
   across each facet: no gradient, a faceted tractor. (b) The reflection ray is clamped to `max(R.y, 0.02)`, so a side
   panel always mirrors horizon sky. Real vertical panels mirror the ground below the horizon line, so the lower body
   is dark and the shoulder is bright, with the split where the surface normal tilts through the horizon. That split is
   the "horizon line" on every car side. (c) A uniform 0.85 albedo, no seams, no grime, no edge darkening: nothing sets
   the scale. OPENED (code and screenshot), UNVERIFIED (optics reasoning).
3. **Fix the normals at the source: a smooth analytic normal from the loft, not a normal map.** The body is a vertex-shader
   loft (`positionNode` from `uu` and `th`), so there is no `normal` attribute, which is why the fragment shader falls
   back to derivatives. Evaluate the same loft function at `uu +- du` and `th +- dth` in the vertex stage, cross the
   two tangents, and pass the result as a varying. It is 4 extra loft evaluations per vertex on a 16x16 mesh. UNVERIFIED
   (design); the code facts are OPENED.
4. **Our blacks and whites are wrong in opposite directions.** Measured data: the "Ford F8" paint in Günther et al.'s
   fits has diffuse coefficient kd about 0.0015, and the dark metallic fits sit at 0.011 to 0.016; the white fit is
   (0.61, 0.63, 0.55); the blue fit is (0.008, 0.023, 0.10); the silver fit's diffuse is only about 0.06 because its
   broad lobes carry about 0.19 more. Black paint in the sun looks black because the 4 percent clear coat reflection
   adds the rest, and Berkeley Lab measured a black car shell at solar reflectance 0.05 and a silver one at 0.58. Our
   black base of 0.035 plus the sky reflection double counts; our white of 0.80 to 0.85 is above the measured white
   0.6. OPENED (Günther Table 1), OPENED (LBNL, solar band only). Conversion from kd to our albedo is UNVERIFIED
   (section 3.1).
5. **Metallic paint is mostly broad gloss lobes, not sparkle, at our distances.** Günther et al. fit three Cook-Torrance lobes:
   a sharp clear-coat spike (m about 0.013 to 0.034), a mid lobe (m about 0.11 to 0.17), and a broad lobe (m about
   0.3 to 0.4). They state that at a distance the sparkles integrate into the measured BRDF, so only close range needs
   a flake effect. We need no sparkle texture or hash. One extra broad gray lobe makes silver, gray and blue
   metallic read correctly. OPENED.
6. **Glass is two interfaces, so its reflectance is about 0.077, not 0.04 or 0.05.** A pane has a front and a back
   surface: `2F/(1+F)` with F = 0.04 is 0.077 at normal incidence (our arithmetic). A raked windshield seen from the
   front is at about 60 degrees incidence, where exact unpolarized Fresnel for n = 1.5 is 0.089 per surface (so about
   0.16 for the pane), and it mirrors the sky about 60 degrees up, which is mid-dark, not the bright horizon. Real
   windshields at range read as a darker bluish band with a lighter top edge, a bright dash line at the base, and a
   glint, not a bright mirror. FMVSS 205 requires at least 70 percent transmittance for windshields and the front side
   glass, so we see the cabin, which is dark but not black. OPENED (FMVSS summary), UNVERIFIED (angles, interior
   level).
7. **Geometric specular AA exists in a form we can copy, and it needs smooth normals to work.** Tokuyoshi and
   Kaplanyan 2021 (OPENED) filter roughness as `alpha_f^2 = alpha^2 + min(2 sigma^2 (|dn/dx|^2 + |dn/dy|^2), kappa)`,
   with `sigma^2 = 0.15915494` (that is 1/(2 pi)) and `kappa = 0.18`. With flat normals the derivative is zero inside
   every triangle and nothing is filtered; with finding 3 it works. Our arithmetic for a 1 m radius body at 5120x1440:
   alpha rises from 0.02 to 0.06 at 100 m, 0.29 at 500 m, and 0.42 at 2 km, which turns a flickering needle into a
   dim wide lobe at the right brightness.
8. **three.js r187 has the geometry-roughness idea, but only inside the physical-material path.** `getRoughness` adds
   `max(|dFdx(N)|, |dFdy(N)|)` of the view-space normal to roughness, floors it at 0.045, and clamps to 1.0. `BRDF_GGX`
   floors alpha's roughness at 0.045. `MeshBasicNodeMaterial` does not call them, so we hand-write the filter (3
   lines), and we can reuse `BRDF_GGX`, `F_Schlick` and `EnvironmentBRDF` as exported TSL functions. OPENED (r187
   `node_modules/three/src/nodes`).
9. **Clear coat is a second dielectric GGX lobe, and the base is attenuated by `1 - Fc`.** Filament: F0 0.04, coat
   roughness clamped at 0.089 perceptual, Kelemen visibility, base F0 re-derived for the IOR change, cost "roughly
   doubles specular". three.js's `PhysicalLightingModel` (r181 source) does the same with `clearcoatF0 = 0.04`, the
   base scaled by `1 - clearcoat*Fcc`, and a separate coat environment term. Unreal 4.25 added a clear coat "bottom
   normal" for flakes under the coat. We use none of those paths; a single lobe plus `(1 - F)` on the base is the
   same visible result. OPENED (Filament, three r181), SNIPPET (Unreal).
10. **Real fleet trailers are not clear coated, and they are the biggest surface we draw.** Dry vans, reefers and
    hoppers are painted aluminum, composite, or galvanized steel. A wide, weak sheen lobe (alpha 0.1 to 0.2) plus
    ground and sky gradients is the correct look; a sharp coat is wrong for them. UNVERIFIED (industry knowledge; no
    source read).
11. **At 500 m and beyond a car is a luminance patch with a dark base, and the glint is the only specular cue.** By our
    arithmetic a 4.6 m car is 12.7 x 4.7 px at 500 m and 3.2 x 1.2 px at 2 km; a semi is 55 x 11 px and 14 x 2.8 px. A
    1 m tire is 2.8 px at 500 m and 0.7 px at 2 km. What carries it: the sky-lit top versus the ground-lit,
    shadowed base (a 40 to 60 percent darker bottom band), the dark glass band, and the wheel and shadow darkness
    under the body. Colors do not matter much past 1 km. UNVERIFIED (arithmetic and photographic knowledge).
12. **Retroreflective tape is cheap to fake and is the night cue for trailers.** The DOT-C2 data sheet (Heskins H6602,
    FMVSS 108, ASTM D4956) lists minimum coefficients of retroreflection of 250 cd/lux/m2 for white tape at -4 and
    30 degrees entrance (60 at 40 degrees) and 60 for red, falling to 65 and 10 at the larger observation angle. At
    100 m under a 20,000 cd low beam (UNVERIFIED value) that is about 500 cd/m2 for white, thousands of times the
    road, so the tape is a bright dashed line on a dark trailer. OPENED (data sheet; the observation-angle labels were
    garbled by text extraction, so which column is which angle is UNVERIFIED).

## 2. Per topic

### 2.1 Automotive paint

What we read and what it gives us:

- **Günther, Chen, Goesele, Wald, Seidel, "Efficient Acquisition and Realistic Rendering of Car Paint" (VMV 2005).**
  OPENED (PDF). They measure paint BRDFs and fit `f = kd/pi + sum_i ks_i F_i D_i G / (pi (n.l)(n.v))` with three
  Cook-Torrance lobes, then show Table 1. Selected rows (per color channel where RGB is shown):

  | Sample | kd (diffuse) | ks1, m1 (broad) | ks2, m2 (mid) | ks3, m3 (coat spike) |
  |---|---|---|---|---|
  | Ford F8 | .0012, .0015, .0018 | .0049-.012, .32 | .01-.018, .11 | .007, .013 |
  | Polaris Silver | .055, .063, .071 | .065-.088, .38 | .11-.13, .17 | .008-.015, .013 |
  | Opel Titan | .011, .013, .015 | .057-.078, .38 | .10-.13, .17 | .0095-.016, .014 |
  | BMW 339 | .012, .015, .016 | .062-.080, .39 | .11-.12, .17 | .008-.016, .013 |
  | White | .61, .63, .55 | about 0 | .011-.013, .15 | .037-.049, .015 |
  | Blue | .0079, .023, .10 | .0011-.0019, .15 | .025-.043, .043 | .059-.082, .02 |
  | 2K Acrylack | .42, .32, .10 | 0 | .006-.028, .80 | .004-.017, .015 |

  We do not know which colors "Ford F8", "Opel Titan" and "BMW 339" are (the paper's own figure labels are not in
  the text); read them as dark paints. Two sources of caution: the model has no 1/4 in the Cook-Torrance
  denominator and uses Beckmann-style `m`, so converting `ks` to a GGX weight and `m` to GGX alpha is approximate
  (for small `m`, alpha is about `m`; UNVERIFIED), and kd is divided by pi in the formula, so kd is the diffuse
  albedo.
- **Reading the table for our budget.** The sharp spike lobe (`m3` about 0.013 to 0.02, `ks3` 0.01 to 0.08) is the
  clear coat and sets the sun-glint width: GGX alpha about 0.015 to 0.03, perceptual roughness about 0.12 to 0.17,
  wider than Filament's 0.089 floor suggests for new paint. A silver metallic has about 0.19 of reflectance in broad
  lobes (alpha about 0.2 to 0.4) and only 0.06 in diffuse. A solid white has almost no broad lobe, just diffuse and
  the spike.
- **Ershov, Kolchin, Myszkowski 2001** models paint as stacked thin sublayers, precomputable at interactive rates;
  it is the origin of the pearlescent and flake statistics later work uses. SNIPPET only (abstract and citing
  papers). We do not need it: no pearlescent paints in the traffic mix.
- **MERL (Matusik et al. 2003)**: 100 isotropic measured BRDFs including paints and metals; research and academic use
  only. SNIPPET. We do not need to download it; Günther's fits already give lobe numbers and the license is a reason
  not to ship it.
- **Forza and Gran Turismo.** Forza Horizon 4 (GDC 2019) calibrated about 900 real paints with spectrophotometry
  (SNIPPET). A forum post, which we could not verify, says Forza's undercoats read blended capture maps and only the
  clear coat used live reflections (SNIPPET, weak). GT7's 2025 SIGGRAPH talk is about tone mapping with car-paint
  color fidelity as a goal (SNIPPET). None gave us a shader. Unreal's clear coat adds a second ("bottom") normal for
  flakes (SNIPPET). Filament gives the model we use (OPENED).
- **Redshift** documents car paint as base pigment, flakes, and glossy clear (SNIPPET, from lane 4). Its "facing" and
  "perpendicular" reflectivity pair maps to our `F0` versus grazing Fresnel.

What matters at 5 to 300 m (our judgment, UNVERIFIED): (1) the Fresnel reflection of sky and ground with a smooth
normal, (2) the sun lobe on the coat, (3) the broad metallic lobe on silver and gray, (4) the albedo values, (5) the
shadowed lower body. Orange peel (waviness at 0.1 to 1 cm) is invisible as geometry here; its only visible effect is
that real clear coat reflections are a little softer than a perfect mirror, which the coat roughness already covers.
Flake sparkle is dropped.

Model: `diffuse*(1 - F_coat)` + broad base lobe (metallic only) + coat lobe + sky/ground reflection with Fresnel. No
other lobe.

### 2.2 Glass

- **Reflectance.** `F0 = 0.077` for a pane (two surfaces), exact Fresnel climbs to 0.089 per surface at 60 degrees
  and 0.17 at 70 degrees (n = 1.5; our arithmetic). Use Schlick with `F0 = 0.077` and `F90 = 1`.
- **What glass shows.** Reflection first, interior second. Front windshield: a mirror of sky 50 to 60 degrees up.
  Side glass: a mirror of the horizon band and the field on the far side. Both are dim compared with sunlit paint,
  so glass reads as a darker band with a graded top.
- **Interior.** Opaque, as lane 4 decided, but not one flat dark value:
  - cabin diffuse about 0.025 to 0.05, brighter at the bottom of the window (the dash lit by the sky through the
    glass, about 0.08) and darkest at the top (headliner, about 0.015). UNVERIFIED.
  - two soft dark blobs at the seat positions in the side glass (headrests), and a dark thin A-pillar and B-pillar
    line. These are cheap analytic masks (smooth ellipse in the glass `(u, y)` coordinates), no texture.
  - privacy tint on rear side glass of SUVs and trucks: multiply the interior term by 0.3. State rules vary; FMVSS 205
    does not regulate light-truck rear glass (SNIPPET).
- **Edges.** The current `step()` masks for the glass region alias and crawl at distance. Replace with derivative-aware
  edges: `clamp((x - edge)/fwidth(x) + 0.5, 0, 1)`. The repo already does this for bin seams in `src/farmyards.js`.
- **Sun glint.** A near-flat glass panel only flashes when its normal bisects the sun and the eye. A flat panel flashes
  for an angle of about half the sun's angular diameter (0.27 degrees), which is why curvature matters: a windshield
  is curved across its width, so a strip of it is always aligned in a small range of azimuths. The smooth loft normal
  gives this for free, and the specular AA widens it further with distance. UNVERIFIED (optics).
- **Reads as glass at range:** straight, continuous band; crisp thin pillar lines; a lighter top edge from the sky;
  a lighter strip at the base from the dash; a sun flash; no sky-blue floor reflection on the underbody (the current
  code already masks this).

### 2.3 Metals, trim, rubber, tape, lamps

- **Aluminum.** Filament lists sRGB values for F0 (aluminum 0.91, 0.92, 0.92; iron 0.77, 0.78, 0.78; silver 0.97,
  0.96, 0.91; OPENED). In linear light, as our shader needs them, that is aluminum (0.807, 0.828, 0.828), iron (0.554,
  0.570, 0.570), silver (0.933, 0.911, 0.807) (our arithmetic). Chrome is not in the table; we use about 0.55 gray
  (UNVERIFIED).
- **Brushed aluminum, tanks, trailer wheels.** Anisotropy is not worth it at our ranges. Use roughness alpha 0.12 to
  0.25 and let the sky and ground reflection do the work: a horizontal bright-over-dark gradient is what makes a fuel
  tank read as metal. Rough metal reflects a blurred environment, which with a single LUT lookup we fake by
  blending the reflection toward the average sky by `alpha` (the dominant-direction trick, UNVERIFIED).
- **Galvanized hoppers.** F0 about 0.5 to 0.6 gray, alpha 0.25 to 0.35, no diffuse. Present code has diffuse
  0.62. Spangle glitter: skip.
- **Black plastic trim (bumpers, mirrors, mud flaps).** Albedo 0.03, `F0 = 0.04`, alpha 0.25. The grazing Fresnel
  sheen on a gray-black surface is the cue; a flat black loses it.
- **Tires.** Albedo 0.025 new, 0.05 weathered (our values, UNVERIFIED); `F0 = 0.04`, alpha 0.35 to 0.5. A sidewall
  sheen comes from a wide lobe at grazing angles, not a mask. Dusty lower half, as the code already does for bodies.
- **Panel seams and rivets on trailers.** Fleet panels have vertical seams at regular intervals and horizontal rub
  rails; exact spacing UNVERIFIED (we use about 1.2 m seams and 0.2 m rivet rows). A seam is a 5 mm dark line
  (albedo times 0.6) with a slightly lighter edge. At 20 m a 1.2 m panel is about 80 px, at 100 m about 16 px, at
  200 m 8 px: fade with `fwidth`. Reuse the analytic AA'd seam code at `farmyards.js` lines 95 to 105.
- **Oil-canning (panel waviness).** Large flat sheet sides wobble by a fraction of a degree. Perturb the normal with
  one low-frequency noise, amplitude about 0.01 rad (UNVERIFIED), so the ground/sky reflection edge wobbles. This
  is the single cheapest anti-toy cue for flat trailers.
- **Fleet stripes and logos.** No logos (README rule). A single horizontal stripe or a darker lower skirt in
  an analytic band is enough.
- **Conspicuity tape.** DOT-C2 tape is a 2 in. alternating red and white strip along the lower side and the rear
  bar (UNVERIFIED pattern detail). Day: red `(0.35, 0.02, 0.02)`, white 0.7. Night: add
  `R_A * I0 * cos / d^2` as HDR emission, `R_A` 250 white and 60 red, `I0` a stand-in 20,000 cd for the viewing
  vehicle's low beam. Numbers: 2000 cd/m2 for white at 50 m, 500 at 100 m, 56 at 300 m, 5 at 1 km (our arithmetic). The
  camera is not a vehicle, so this is a design stand-in: treat the camera as carrying a headlamp, only when
  `u.lightsOn`. UNVERIFIED design. A daytime retro flash when the sun is behind the camera is possible but rare;
  skip.
- **Lamps.** Lit versus unlit lenses matter more than lens detail. Head: daytime = clear lens over a bright gray
  reflector (0.3 to 0.5, UNVERIFIED) plus the DRL as the existing emissive 0.9; dusk = HDR emissive. Tail: dark red
  lens `(0.25, 0.02, 0.02)` with `F0 0.05`, emissive red as present. The present glow-sprite pass at dusk is fine;
  we only suggest the `step()` masks become `fwidth` masks.

### 2.4 Reflections without probes

The atmosphere LUT gives `skyRadiance(dir)`. Add the ground and use the weather-map cloud lookup the repo already has:

- **Ground reflection.** For `R.y < 0` the ray hits ground. The radiance is the ground's own lit value, which we can
  write from the uniforms `shade()` already uses: `gnd = rho_g * (sunGain*sunTint*max(sun.y,0) + skyTint*ambientGain) *
  exposure`, with `rho_g` about 0.18 (field) to 0.10 (road); the same formula `shade()` applies to an up-facing
  surface. One vec3 per pixel (no texture), shareable by every car as a uniform expression. Blend with a short
  `smoothstep(-0.06, 0.04, R.y)` over the horizon, so the horizon line is a soft step.
- **Distance haze in the reflection.** A reflection of far ground is hazy; for a lower-body ray near the horizon,
  mix `gnd` toward the horizon sky by `smoothstep(-0.25, 0, R.y)`. UNVERIFIED.
- **Roofs and hoods.** `u.clouds.reflect(p, R)` exists (`slough.js` line 196 uses it for water). On upward-facing
  surfaces (hood, roof, trailer top) a cloud in the paint is a strong realism cue; use it only for `R.y > 0.3`, one
  lookup, otherwise skip it. Cost of that function is UNMEASURED.
- **Ground bounce on the body.** The lower body of a trailer in a yellow-green field receives warm bounce light: on a
  vertical wall, bounce is about `0.5 * rho_g * E_h` against sky about `0.5 * sky`, so for `rho_g` 0.2 it is
  comparable to the sky term (UNVERIFIED arithmetic, ours). That is what tints the lower third of white trailers
  yellow-green in photos. `shade()`'s `hemi` option darkens the underside but does not tint. Suggest extending `hemi`
  to take a ground tint color: `mix(groundTint, 1, N.y*0.5+0.5)` instead of the scalar mix. One line, in the shared
  file; we did not edit it.
- **Specular occlusion.** The underbody and the lower 0.2 to 0.3 m of the body cannot see the sky, so multiply the
  sky term (not the ground term) by `smoothstep(0.0, 0.5, y_meters)`. Same mask darkens the ambient. UNVERIFIED.
  Use meters, not `vY = y/H`: today's `dust = smoothstep(0.45, 0.1, vY)` is 1.8 m high on a 4 m trailer.
- **Rough-metal environment blend.** `env = mix(env, hemisphereAverage, alpha*0.7)` for `alpha` above 0.15.

### 2.5 Specular antialiasing

- **Filter.** Tokuyoshi and Kaplanyan 2021 Listing 5 (OPENED), in alpha-squared form:
  `a2f = saturate(a2 + min(0.3183 * (|dFdx N|^2 + |dFdy N|^2), 0.18))` where `0.3183 = 2 sigma^2 = 1/pi`. Cost: two
  `vec3` derivatives, two dots, one min: about 12 ALU (UNVERIFIED count). Requires smooth normals (finding 7).
- **Why not Toksvig or a distance ramp.** A distance ramp (lane 4's `sqrt(r^2 + k*dist/1000)`) knows nothing about
  curvature: it blurs a flat windshield as much as a round roof. The filter widens exactly where the normal swings
  inside a pixel, which is the aliasing condition. It also keeps the energy (a wider GGX lobe at the same
  albedo conserves energy). One caveat: derivatives of the vertex-interpolated normal include triangle-edge
  discontinuities where the loft changes tessellation; if shimmer shows on silhouettes, clamp `kappa` lower (0.1).
- **Floors.** `BRDF_GGX` floors perceptual roughness at 0.045 (alpha 0.002), a needle at 5120 px. After SAA the
  floor for the coat should be perceptual 0.12 (alpha 0.015), per Günther's spike lobe, not 0.045. OPENED (r187
  source; the 0.12 value is derived, UNVERIFIED).
- **Sun disc.** The sun's angular radius is 0.0046 rad (UNVERIFIED, textbook value). A GGX lobe at alpha 0.02 has a
  half-width of about 0.02 rad, so the sun is already unresolved and a delta light is a fair model. No area-light
  correction needed at coat alpha 0.015 or above.

### 2.6 Contact shadow, occlusion, grime

- **Shadow density is too light.** The blob (`cars.js` lines 327 to 330) peaks at opacity 0.55. A road under a car at
  midday gets only sky light: the diffuse sky fraction of global horizontal irradiance on a clear day is roughly 10 to
  20 percent (UNVERIFIED), and the strip right under the body sees only a sliver of sky. So the core should darken by
  70 to 85 percent. Drive it from the uniforms: `1 - amb/(amb + sun*max(sun.y, 0))`, which also lightens it at dusk by
  itself, replacing the hard-coded `0.4 + 0.6*...` factor.
- **Two layers, one quad.** Core (the body footprint, rounded box, feather about 0.15 m, 0.8 dark) plus a penumbra
  (feather about 0.8 m, 0.25 dark) for sky occlusion beside the body, and the sun-offset sheared copy with a sharper
  edge. This is lane 4's 2.7 with the density corrected; same one-quad cost.
- **Under-body AO on the body.** Darken the lower 0.3 m by a `smoothstep` in meters and add a thin dark line at the
  bottom edge. Per tire, a dark ellipse where the tire meets the road, in the same decal.
- **Grime.** Road spray browns the lower 0.3 to 0.9 m of trucks and trailers, strongest behind the wheel groups; a wide
  trailer gets vertical rain streaks from the roofline. A low-frequency 2D noise in `(along, y)` gives both. Bug
  splatter on prairie highways in July (a dense field of dark specks on the nose, mirrors and windshield of tractors
  and cars) is a cheap, distinctive, local cue: UNVERIFIED but safe. Dust also raises the coat alpha and cuts
  the coat weight, so grimy panels lose gloss: `alpha = mix(alpha, 0.5, dust)`, `coat *= 1 - 0.8*dust`.
- **Edge darkening.** A trailer's top and bottom edges and the nose get a small AO gradient (3 to 10 percent). It breaks
  the "uniform solid" read of the white trailer in the shot.

### 2.7 Distance

Arithmetic (UNVERIFIED, 1375 px/rad): sizes in pixels, width x height.

| Range | Car 4.6x1.7 m | Semi 20x4.1 m | Tire 1 m | What carries the read |
|---|---|---|---|---|
| 50 m | 127 x 47 | 550 x 113 | 28 | everything: panels, glass, wheels, tape, seams |
| 100 m | 63 x 23 | 275 x 56 | 14 | body gradient, glass band, wheel discs, shadow, tail lamps |
| 500 m | 13 x 4.7 | 55 x 11 | 2.8 | color patch, bright top, dark base and shadow, glass band as a darker strip |
| 2 km | 3.2 x 1.2 | 14 x 2.8 | 0.7 | a speck with a dark base, a glint, taillights at dusk |

At 500 m the haze transmittance on a clear day is near 1 (UNVERIFIED; check the atmosphere's `ap.T`), so contrast is
set by lighting, not fog. The things to keep at distance, in order: (1) the lit-top versus dark-base gradient and
ground shadow, (2) the glass band, (3) the SAA-widened glint, (4) the color. Things we can drop at 500 m: seams, tape
day look, waviness, bug speckle, grime streaks, lens detail, cloud reflection. Fade each by `fwidth` of its own phase
instead of by a distance switch; the repo's seam code already does that.

**Heat shimmer.** The road already draws a mirage pool (`roadmesh.js` lines 108 to 119) with an elevation-keyed
`shim` noise of about 0.0012 rad, which is about 1.7 px. A distant car in that band should (a) wobble by the same
amount and (b) lose its lowest few pixels into the sky-colored pool. Cheapest honest version: displace the body's `y`
by `shim * dist` for `dist > 250 m` in the vertex stage, sharing the noise function. Skip the inverted reflection of
the car. The effect is a few pixels and only on sunny days; it is a later polish item, not part of the material work.

## 3. Material table

Linear albedo and F0, as our shader consumes them. `alpha` is the GGX alpha (roughness squared) of the lobe named;
perceptual roughness is its square root. "Coat" means the Fresnel sky/ground reflection plus sun lobe at `F0 = 0.04`.
All values are our recommendation; sources named where the number came from data. Instance jitter of 5 to 10 percent
on albedo and a 0 to 1 dirt factor are applied on top.

| Material | Diffuse albedo | Coat | Base lobe | Notes and source |
|---|---|---|---|---|
| White car paint (solid) | 0.70 (0.62 to 0.78) | F0 0.04, alpha 0.02 | none | Günther white 0.61/0.63/0.55; LBNL solar 0.60; today 0.80 |
| White fleet trailer panel | 0.68 (0.60 to 0.74) | F0 0.04, alpha 0.12 (single-stage) | none | wide sheen, no sharp coat (UNVERIFIED); today 0.85 |
| Black car paint | 0.010 (0.004 to 0.02) | F0 0.04, alpha 0.02 | none | Günther dark fits 0.0015 to 0.016; LBNL black solar 0.05; today 0.035 |
| Gray car paint | 0.08 to 0.25 per instance | F0 0.04, alpha 0.02 | 40% metallic: 0.10, alpha 0.25 | L* 35 to 60 is Y 0.085 to 0.30; today 0.26 fixed |
| Silver car paint | 0.08 | F0 0.04, alpha 0.02 | gray 0.19, alpha 0.25 | Günther Polaris Silver; in sun total about 0.45 to 0.55 (LBNL solar 0.58) |
| Blue car paint | (0.012, 0.035, 0.14) | F0 0.04, alpha 0.02 | 0.05, alpha 0.25 | Günther blue (0.008, 0.023, 0.10) lifted a little |
| Red car paint | (0.26, 0.02, 0.02) | F0 0.04, alpha 0.02 | none | UNVERIFIED (no red in the fits); today 0.45 |
| Tractor (sleeper) paint | per fleet color, as car | alpha 0.03 | none | semis are clear coated more often than trailers; UNVERIFIED |
| Dust/grime overlay | (0.42, 0.38, 0.31) | alpha 0.5, coat weight x(1 - 0.8 dust) | none | existing dust color kept |
| Window glass (windshield, front side) | cabin 0.03, graded (0.015 top, 0.08 dash) | F0 0.077, F90 1, alpha 0.015 (floor via SAA) | none | two interfaces; transmittance at least 0.70 (FMVSS 205, SNIPPET) |
| Rear side glass (SUV, truck) | cabin x 0.3 | F0 0.077, alpha 0.015 | none | privacy tint, UNVERIFIED |
| Headlamp lens (day) | reflector 0.3 to 0.5 behind clear | F0 0.05, alpha 0.02 | none | DRL emissive 0.9 existing; dusk 3.2 existing |
| Tail lens (unlit) | (0.25, 0.02, 0.02) | F0 0.05, alpha 0.05 | none | emissive 0.22 day, 2.4 night existing |
| Black plastic trim | 0.03 | F0 0.04, alpha 0.25 | none | sheen at grazing |
| Rubber tire and sidewall | 0.025 new, 0.05 weathered | F0 0.04, alpha 0.40 | none | dusty lower half |
| Polished aluminum (rims, tank) | 0 | none | F0 (0.81, 0.83, 0.83), alpha 0.06 to 0.15 | Filament aluminum 0.91 sRGB |
| Brushed/mill aluminum (wheel disc, tank, bare trailer) | 0 | none | F0 (0.81, 0.83, 0.83), alpha 0.15 to 0.25 | no anisotropy |
| Chrome (stacks, bumper) | 0 | none | F0 about 0.55 gray, alpha 0.04 | UNVERIFIED |
| Painted steel rim (tractor) | 0.5 | F0 0.04, alpha 0.12 | none | existing rim 0.5 is fine |
| Galvanized hopper | 0 | none | F0 about 0.55, alpha 0.30 | present 0.62 diffuse |
| Conspicuity tape, white | 0.70 | F0 0.04, alpha 0.05 | none | night: `R_A` 250 (Heskins DOT-C2, OPENED) |
| Conspicuity tape, red | (0.35, 0.02, 0.02) | F0 0.04, alpha 0.05 | none | night: `R_A` 60 |
| Seams, rivets (trailer) | albedo x 0.6 line, 5 mm, about 1.2 m pitch | n/a | n/a | spacing UNVERIFIED |
| Oil-canning (trailer) | n/a | n/a | n/a | normal perturbation about 0.01 rad, low frequency |

## 4. Recommended shading model

### 4.1 Plumbing (shared, small)

1. `shade()` gains `spec` (radiance, display units, same scale as `ap.L*skyGain`): `c = base*lit*exposure + spec`, then
   `*ap.T`, then `+ ap.L*skyGain`. Opt-in, like `hemi`. Without this, every reflection stays un-hazed and
   outside the knee (finding 1).
2. `hemi` takes an optional ground tint (a vec3) so the underside of vehicles receives warm bounce.
3. Both are edits to `src/light.js`; we did not make them (the lane says write only this file).

### 4.2 Body vertex stage

Refactor the loft in `bodyMat.positionNode` into a function `P(uu, th)` that returns a world position. Then:

```js
const du = 1/32, dt = 1/32;            // about one station / one ring step
const Tu = P(uu.add(du), th).sub(P(uu.sub(du), th));
const Tt = P(uu, th.add(dt)).sub(P(uu, th.sub(dt)));
const Nv = select(isCap, f.mul(select(uu.lessThan(0.5), 1, -1)), normalize(cross(Tt, Tu))); // sign by winding
bodyMat.varyingNormal = varying(Nv);   // sketch; use varying(...) as the file does for vU etc.
```

The caps use the body axis. The linear `seg()` ramps still give creases at hood, windshield and cabin; central
differences with a one-station step round them over about one station (UNVERIFIED), which reads as a bevel. If a
crease should stay sharp (the trailer's top edge), pass a per-vertex sharpness and mix back toward the face normal.

### 4.3 Body fragment stage (sketch, not run)

```js
const N0 = normalize(vN);
const N  = trailer ? normalize(N0.add(vec3(w1, w2, w1).mul(0.01))) : N0;   // oil-canning: 1 low-freq noise
const V  = normalize(cameraPosition.sub(p)), cosV = max(dot(N, V), 0);
// geometric specular AA (Tokuyoshi and Kaplanyan 2021, listing 5; 0.3183 = 1/pi)
const dn = dFdx(N), dm = dFdy(N);
const kern = min(dot(dn, dn).add(dot(dm, dm)).mul(0.3183), 0.18);
const aC = sqrt(pow(alphaCoat, 2).add(kern));                 // filtered coat alpha
// coat: Fresnel environment + sun lobe
const R   = reflect(V.negate(), N);
const sky = u.atmo.skyRadiance(normalize(vec3(R.x, max(R.y, 0.02), R.z))).mul(u.skyGain);
const gnd = u.sunTint.mul(u.sunGain).mul(max(u.sunDir.y, 0)).add(u.skyTint.mul(u.ambientGain)).mul(rhoG).mul(u.exposure);
const env = mix(gnd, sky, smoothstep(-0.06, 0.04, R.y));       // the horizon line on the body
const Fc  = EnvironmentBRDF({ dotNV: cosV, specularColor: vec3(0.04), specularF90: 1, roughness: sqrt(aC) });
const occ = smoothstep(0, 0.5, yMeters);                      // no sky under the body
const refl = Fc.mul(env).mul(mix(1, occ, step(0, R.y)));
const sunSpec = BRDF_GGX({ lightDirection: u.sunDir, f0: vec3(0.04), f90: float(1), roughness: sqrt(aC),
  normalView: N, viewDirection: V }).mul(max(dot(N, u.sunDir), 0)).mul(u.sunGain).mul(u.sunTint).mul(shadowTerm);
// base: (1 - Fc) energy loss under the coat; metallic broad lobe the same way with alphaBase
const specAll = refl.add(sunSpec).add(metal.mul(broadLobe));
const c = shade(u, albedo.mul(float(1).sub(Fc)), N, p, { spec: specAll, hemi: 1 });
```

Open items in the sketch, all to check in the harness: (1) the factor `pi` between `BRDF_GGX` output and `sunGain` (the
diffuse path divides by pi implicitly through the gain; compare a white diffuse and a rough mirror lobe energy), (2)
`EnvironmentBRDF` needs the DFG LUT texture three builds for the physical material; confirm it works in a
`MeshBasicNodeMaterial`, otherwise use Karis's analytic fit (UNVERIFIED recall: `c0 = (-1, -0.0275, -0.572, 0.022)`,
`c1 = (1, 0.0425, 1.04, -0.04)`), (3) whether `u.clouds.reflect` should multiply the sky for roofs.

### 4.4 Wheels, glass, tape, lamps

- **Wheels:** the same function with a different table row. They already compute a flat normal from derivatives;
  moving to the analytic cylinder normal (it is a lathe, so the normal is closed form from `vRad` and the side) removes
  the faceting; for rims use the aluminum or painted-steel row; tire row elsewhere. Add `fwidth` to `rim`, `hub`, `lip`.
- **Glass:** the table row; interior gradient and two blobs; no transparency.
- **Tape and lamps:** `fwidth` masks; night retro term as in 2.3; no change to the sprite pass.

### 4.5 Per-pixel cost

All counts are our estimates (UNVERIFIED), in ALU ops except the lookup.

| Piece | Today | Proposed |
|---|---|---|
| Normal | 2 derivatives, cross, normalize (about 20) | 1 varying + normalize (about 6); noise for trailers (about 15) |
| Fresnel + env BRDF | Schlick pow (about 8) | `EnvironmentBRDF` (LUT fetch, about 8) |
| Sky | 1 LUT lookup (about 25 + 1 fetch) | same + ground mix (about 8) |
| Sun lobe | `pow(...,400)` (about 6) | `BRDF_GGX` (about 45) |
| SAA | none | about 12 |
| Masks | about 12 `step()` | about 12 `fwidth` masks (about 3 more each) |
| Seams, grime, bugs (near only) | none | about 40, faded out by distance |
| **Total** | about 90 | about 150 to 190 |

At 5120x1440 (7.4 M px) even a 190-op shader across the whole screen is about 1.4 G ops per frame, well under 1 percent of
a 5070 Ti's roughly 44 TFLOPS (UNVERIFIED), and cars cover a few percent of the screen at most (1.2 M px if one fills
it at 3 m, lane 4). The risk is the texture fetches and overdraw from the blob and glow quads, not the ALU. Measure
`cars` frame time through `window.fields` before and after.

### 4.6 three.js: reuse versus hand-write

| Item | Verdict | Why |
|---|---|---|
| `BRDF_GGX`, `D_GGX`, `V_GGX_SmithCorrelated`, `F_Schlick` | reuse (exported from `three/tsl`) | `BRDF_GGX` takes `lightDirection, f0, f90, roughness, normalView, viewDirection`, so it works with our own N and V in `MeshBasicNodeMaterial`. OPENED. |
| `EnvironmentBRDF` / `DFGLUT` | reuse if it compiles in a basic material | 16x16 RG16F table. OPENED. |
| `getRoughness`, `getGeometryRoughness` | do not use | linear additive `max(abs(dN))` on the view normal, material-graph only; Tokuyoshi's form is better, and 3 lines |
| `MeshPhysicalNodeMaterial` clearcoat | do not use | bypasses `shade()` and the aerial hook (lane 4 decision stands) |
| `clearcoatNormal` / bottom normal | not needed | flakes are a broad lobe here |

## 5. Phasing (what to build, in order)

1. **Plumbing and the two bug fixes.** `shade()` `spec` and `hemi` tint; fix black and white albedos (table); move the
   sky/sun add into `spec`; ground mix on the reflection. This alone changes distant cars and flat sides.
2. **Smooth loft normal** and the Tokuyoshi filter; AA'd masks.
3. **Paint model:** coat lobe, metallic base lobe, `(1 - Fc)`, per-instance alpha, dust affecting gloss.
4. **Glass, trim, rubber, metals** from the table; wheel analytic normal.
5. **Trailer detail:** seams, waviness, rub rail, grime, bug speckle, tape (day).
6. **Shadow density and AO** (uniform-driven darkness, two-layer blob, per-tire contact).
7. **Night:** tape retroreflection, lamp lit/unlit, tied to `u.lightsOn`.
8. **Heat shimmer** displacement of far cars, last.

## 6. Harness checks (to keep honest; none run)

- A. Semi side at 20 and 50 m, noon and low sun: a visible reflection split (bright shoulder, darker ground-tinted base)
  with a soft edge; the trailer should no longer be one value.
- B. Sun azimuth sweep, car at 100 m and 1 km: glint appears over a narrow azimuth band, is dimmer and wider at 1 km
  (SAA), and its brightness is reduced by haze (finding 1).
- C. A black car in sun reads sRGB 20 to 45 (not 80); a white car 200 to 235; no clipping of the trailer.
- D. Orbit a car at 500 m by 1 px per frame: frame-to-frame difference of the specular term stays small (no crawl);
  compare with the old shader using `mcp__fields__diff`.
- E. Frame time of `cars` with 40 vehicles in view, old versus new.
- F. Calibrate the `pi` factor in 4.3 by comparing a rough white lobe against the Lambert white at the same light.

## 7. Open questions

1. Is `u.sunGain` pre-multiplied by pi (implied by the diffuse path having no `1/pi`)? It decides the GGX lobe scale.
2. Does `EnvironmentBRDF` compile in a `MeshBasicNodeMaterial` with only our own N and V, or does it need the physical
   node context? If not, use the analytic fit (UNVERIFIED constants, check against the LUT).
3. Which fleet trailer finishes are really common on Highway 1 (painted aluminum, composite, galvanized)? It sets the
   trailer alpha and the seam pitch. No source read.
4. `rho_g` for the ground reflection: a single constant (0.18) versus the real ground color under the car (road
   0.10, field 0.15 to 0.25). The road mask exists in `roadmesh.js`; cost versus gain unmeasured.
5. How much of the cloud map belongs in car roofs (`u.clouds.reflect`), and its cost.
6. Retroreflection with the camera as an implied headlamp is a stand-in; would Matt prefer none, or a tie to the
   actual lead-car headlamps in `nightpool.js` (`headLight`)? Real retroreflection comes back along the source
   direction, so the nearest car's own lights matter, not the camera's.
7. A reference photo set of white trailers and cars at 50 to 500 m (Matt's road-trip photos have none of vehicles that
   we found in `reference/README.md`) would settle the shoulder-versus-base contrast numbers (we guessed 40 to 60
   percent) and the glass band.

## Sources

- Günther, Chen, Goesele, Wald, Seidel, "Efficient Acquisition and Realistic Rendering of Car Paint", VMV 2005:
  https://www.sci.utah.edu/~wald/Publications/2005/CarPaint/carpaint.pdf (OPENED, via `pdftotext`)
- Tokuyoshi and Kaplanyan, "Stable Geometric Specular Antialiasing with Projected-Space NDF Filtering", JCGT 10(2) 2021:
  https://www.jcgt.org/published/0010/02/02/paper-lowres.pdf (OPENED, via `pdftotext`)
- Kaplanyan, Hill, Patney, Lefohn, "Filtering Distributions of Normals for Shading Antialiasing", HPG 2016:
  https://research.nvidia.com/publication/2016-06_filtering-distributions-normals-shading-antialiasing (SNIPPET)
- Filament, material and lighting documentation: https://google.github.io/filament/Filament.md.html and
  https://google.github.io/filament/Materials.md.html (OPENED, summarized fetch)
- three.js r181 `PhysicalLightingModel.js` (OPENED, summarized fetch) and the local r187 sources `getRoughness.js`,
  `getGeometryRoughness.js`, `BRDF_GGX.js`, `EnvironmentBRDF.js`, `DFGLUT.js` (OPENED)
- Ershov, Kolchin, Myszkowski, CGF 20(3) 2001: https://diglib.eg.org/items/089282dd-58b9-4c7d-9176-ff7a06d1a580 (SNIPPET)
- Matusik et al., "A data-driven reflectance model", 2003: https://cdfg.csail.mit.edu/wojciech/brdfdatabase (SNIPPET)
- Berkeley Lab, "Cool Colors for Cars":
  https://heatisland.lbl.gov/news/11089/cool-colors-for-cars-could-improve-fuel-economy-reduce-emissions (OPENED, solar band only)
- Heskins H6602 DOT-C2 data sheet (FMVSS 108, ASTM D4956):
  https://www.heskins.com/wp-content/uploads/2026/03/H6602-DOT-C2-Data-Sheet.pdf (OPENED, via `pdftotext`)
- NHTSA on FMVSS 205 light transmittance (windshield and front side glass at least 70 percent):
  https://www.nhtsa.gov/interpretations/2526y and https://www.law.cornell.edu/cfr/text/49/393.60 (SNIPPET)
- Unreal Engine 4.25 shading models: https://www.unrealengine.com/en-US/tech-blog/improved-shading-models-in-unreal-engine-4-25-and-beyond
  and the dual-normal clear coat docs (SNIPPET)
- Forza Horizon 4 physically based calibration, GDC 2019, and Gran Turismo 7, SIGGRAPH 2025 (both SNIPPET, search
  summaries; no shader detail obtained)
- Lagarde, "Moving Frostbite to PBR" (horizon and specular occlusion): not read (the file exceeded the fetch limit);
  references to it are UNVERIFIED recall.
