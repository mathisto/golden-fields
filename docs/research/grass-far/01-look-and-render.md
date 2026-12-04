# Far grass: what reads as grass at 20 m to 2 km, and how to draw it on the shell

Lane: why pastures, hay and native grass read as a smooth olive carpet beyond ~20-25 m, and what the far shell
(`src/plant/canopy.js` ~170-260) should do. Date: 2026-12-04.

Tags: **OPENED** (we read the primary text), **SNIPPET** (search-result line only; "lane NN" = relayed from that repo
lane's text, which we did not re-verify), **COMPUTED** (our arithmetic, inputs named), **UNVERIFIED**.
Geometry used throughout (COMPUTED): 57 px/deg gives delta = pi/180/57 = 3.06e-4 rad per px; eye height h = 1.6 m;
flat ground. The review shots are 1280 px wide, a 4x downsample of 5120.

## 0. Findings that change the code

1. **Ground-anchored detail is limited by the radial footprint, not the lateral one.** A pixel covers d*delta
   across the view and d^2*delta/h along it (COMPUTED): 0.6 cm x 7.6 cm at 20 m, 1.5 cm x 0.48 m at 50 m, 4.6 cm x
   4.3 m at 150 m, 15 cm x 48 m at 500 m, 61 cm x 765 m at 2 km. A world-anchored noise octave of wavelength L is
   safe only while L >= ~3x the radial footprint, i.e. out to 49 m for L = 1.4 m, 99 m for 5.6 m, 145 m for 12 m, 221
   m for 28 m (COMPUTED). So the current distance fade of the 1.6 m mottle (40-300 m) is not the bug; the bug is that
   **nothing fills the 3-30 m octaves between 50 and 250 m**, and the 28/85 m patches are faint. Measured baseline on
   `gr-past.png` (COMPUTED, 4-row luminance bands, 48 px high-pass): lateral contrast CV is 4-6% for scales >48 px
   and 1.5-2.5% below, **flat from 9 m to 326 m**, and mean luminance is flat too (0.206-0.225 linear). No tonal
   gradient toward the horizon either.
2. **Anything finer than that footprint has to be vertical structure.** A 0.3 m sward is 49 px tall at 20 m, 19.6 px at
   50 m, 6.5 px at 150 m, 2 px at 500 m (COMPUTED). A ground-plane feature of the same size is foreshortened by h/d:
   a 5 m patch is 65 px tall at 20 m, 10.5 px at 50 m, 1.2 px at 150 m, 0.1 px at 500 m (COMPUTED). Tufts, stems and
   dark gaps live in that vertical band, so painting them on the ground cannot work past ~40 m. A geometry tier of
   fat tufts for 20-250 m (about 44k tufts, section C2) is the only way to get vertical grain and gap silhouettes
   without swimming.
3. **The screen budget is tiny and front-loaded.** Rows below the horizon (COMPUTED, atan(h/d)*57): 261 px at 20 m,
   104 at 50 m, 35 at 150 m, 10.5 at 500 m, 2.6 at 2 km, of 1440. The 20-150 m band owns ~225 rows (16% of the
   frame); everything past 500 m is a ~10 px strip. Spend texture effort on 20-150 m; past 500 m only field-level
   color, edges, shrubs and animals matter.
4. **`grazing = 1 - |V.N|` is not a distance cue.** It saturates: 0.92 at 20 m, 0.968 at 50, 0.989 at 150, 0.997 at
   500 (COMPUTED from elevation angle 4.6, 1.8, 0.61, 0.18 deg). Any "pale heads at grazing angles" term built on
   `grazing^2` is a constant tint beyond 20 m. Use the elevation angle (V.y) in degrees instead.
5. **Patch contrast in real grass is chromatic: the dead-leaf share, not a brightness wobble.** Leaf and litter
   reflectance (Asner et al. 1998, MISR blue/green/red/NIR, OPENED): green leaf 0.06/0.12/0.06/0.45, grass litter
   0.18/0.33/0.45/0.55. Litter is 7.5x brighter in red and 2.75x in green. Mixing straw into green from 20% to 80%
   with our palette endpoints (0x5d7a35 to 0xb0a468) moves linear luminance 0.197 to 0.319 (1.6x, about +-24%
   around the mean) (COMPUTED). These are leaf-level lab values, so the canopy figure is an upper bound; our measured
   +-4-6% is far under it. Drive a straw-share variable with the patch noise, not a multiplier on brightness.
6. **Canopy BRDF is color-dependent (hot spot is a shadow-hiding effect).** Hapke et al. 1998 (OPENED): the
   hot spot in vegetation canopies (not moss) is shadow-hiding, a surge toward zero phase angle whose width depends
   on the porosity of the medium; it involves singly scattered light. A Konza-prairie study reports low reflectance
   goes with pronounced BRDF effects and high reflectance with weak ones (SNIPPET): dark green alfalfa shows a strong
   hot spot, pale cured native grass is nearly Lambertian. Green leaf transmits nearly as much as it reflects in
   green light (T 0.09 vs R 0.12, Asner, OPENED), so backlit blades glow. We found no primary measurement of
   canopy-level forward-scatter darkening (UNVERIFIED); do not darken "away from the sun" without a reference photo.

## A. What grassland looks like, and what survives at each distance

Species facts (SNIPPET, lane 06 relaying Wikipedia/USask): smooth brome 46-91 cm; crested wheatgrass 30-50 cm, spikes
2-7 cm; needle-and-thread to ~1 m, awn up to 19 cm, dry mixed prairie; rough fescue culms 20-65 cm; Junegrass
20-70 cm, shiny tan spikelets; blue grama burgundy-purple heads at maturity. Canadian mixedgrass is "dominated by a
layer of mid-height grasses, approximately 20-40 cm" (SNIPPET, search result). Sunlit pasture median `#858844`, ditch
grass `#454c0f` (OPENED, `reference/README.md`, road-trip photos; sky-set exposure, use ratios). Our palette:
`cropPasture 0x8a8650` (linear Y 0.2303, within 0.1% of the photo median's 0.2301, COMPUTED), `hayStanding
0x5d7a35`, `hayStubble 0x9a985c`, `nativeGrass 0x8c8a58`.

Size of each candidate cue in pixels (COMPUTED from delta and h above; object sizes are our assumptions, marked U):

| Cue (size) | 20 m | 50 m | 150 m | 500 m | 2 km |
|---|---|---|---|---|---|
| Single blade 4 mm wide (U) | 0.65 px | 0.26 | 0.09 | 0.03 | 0.01 |
| Seed head 1.5 cm wide x 10 cm tall (U) | 2.5 x 16 px | 1 x 6.5 | 0.3 x 2.2 | gone | gone |
| Tuft 15 cm wide (U), sward 0.3 m tall | 24 x 49 px | 9.8 x 19.6 | 3.3 x 6.5 | 1 x 2 | 0.2 x 0.5 |
| Fat tuft 0.4 m wide | 65 px | 26 | 8.7 | 2.6 | 0.7 |
| Tall hay 0.6 m, vertical extent | 98 px | 39 | 13 | 3.9 | 1 |
| 5 m tonal patch, width x ground-plane height | 816 x 65 px | 327 x 10.5 | 109 x 1.2 | 33 x 0.1 | 8 x 0 |
| Shrub clump 3 m wide x 1.2 m tall (U) | 490 x 196 px | 196 x 78 | 65 x 26 | 20 x 7.8 | 4.9 x 2 |
| Cow 2.4 x 1.3 m | 392 x 212 | 157 x 85 | 52 x 28 | 16 x 8.5 | 3.9 x 2.1 |

Verdicts on the candidate cues:

- **Seed heads as a pale sheen near the horizon: confirm as a tone, reject as a texture.** A grazing view sees the
  canopy top, where ripe heads and bleached tips sit, and litter is 7.5x brighter in red than green leaf (Asner,
  OPENED). Individual heads vanish by ~50 m (1 px wide), so the cue is a pale lift in the mean color that grows with
  distance, not sparkle. A review of the PC port of Ghost of Tsushima notes distant grassy patches wash out to a
  lighter green (SNIPPET). We have no photo measurement of the lift (UNVERIFIED).
- **Vertical grain from stems: confirm, 20-150 m.** Tuft columns 25 px wide and 49 px tall at 20 m, 10 x 20 at 50 m,
  3 x 6.5 at 150 m; gone by ~300-500 m.
- **Tufts and dark gaps: strong in native bunchgrass, weak in closed brome/alfalfa and hay (UNVERIFIED).** Survives
  as a darker mean and a gap fraction to ~150 m.
- **Last year's gray thatch: near cue (under 50 m) and a share of the dead fraction.** It lies low and is hidden at
  grazing angles except through gaps; fold it into the straw share rather than drawing it.
- **Tonal patches by species and moisture: the strongest far cue, but foreshortened.** A patch of radial length s
  is >= 3 px tall only when s >= 3*d^2*delta/h: 13 m at 150 m, 143 m at 500 m, 2.3 km at 2 km (COMPUTED). Beyond
  ~500 m patches read as thin horizontal bands as wide as a field; only field-to-field and slough-to-field contrast
  survives to 2 km.
- **Shrub patches (snowberry, buckbrush, wolf willow, silver sage): survive furthest of any small object**, 20 x 8 px
  at 500 m and 5 x 2 at 2 km (sizes UNVERIFIED), and being 3D they keep their height in pixels. Painted on the ground
  they would be 0.7 px tall at 150 m, so they need geometry (see C4).
- **Cattle trails and dung: near and mid only.** A 0.4 m trail is 9 px wide at 150 m when it crosses the view, but
  trails follow contours and mostly run along the line of sight (UNVERIFIED). Cows themselves hold to 500 m (16 px).
- **Flowers: individual flowers (1-2 cm) are under 1 px beyond 50 m;** a massed bloom (alfalfa, sweet clover) survives
  only as a hue shift in the field's mean color (UNVERIFIED).

## B. How shipped games and papers fill the gap between the blade ring and the horizon

Honest yield: the public talks give far-grass facts for only one title (Ghost of Tsushima). We searched for Red Dead
Redemption 2, Horizon Forbidden West and Far Cry 5 far-grass techniques and found only listings and forum chatter
(no technique); those rows stay UNVERIFIED and we do not guess their methods.

| Source | What it does for ~25-300 m | Tag |
|---|---|---|
| Ghost of Tsushima (GDC 2021, Sucker Punch) | Two blade LODs (15 vs 7 vertices); the low-LOD tile is 2x the size at the same blade count (3 of 4 blades dropped); far normals lerp to a per-clump normal and gloss fades with distance; **far field is an authored terrain texture**; clump-driven view-dependent terrain shading was tried and dropped as too expensive; the author lists far LOD as the hard part | SNIPPET (lane grass-wind/01, which read the transcript; we did not) |
| Horizon Zero Dawn | Density-map plus dither placement, 32 m grass blocks, ~250 us for ~100k objects: placement, not far rendering | SNIPPET (lane landcover/03) |
| Far Cry 5, RDR2, Horizon Forbidden West | No far-grass technique found; FC5 says terrain humidity shows in the grass (PlayStation Blog) | UNVERIFIED |
| Unity terrain details | Billboard option rotates grass quads to face the camera; "suits dense fields", looks odd on sparse grass; no distance numbers on the page | OPENED (Unity manual, terrain grass) |
| Unreal landscape grass | Per-variety start/end cull distance; forum advice: past a distance use a plain green landscape material because texture detail blurs out anyway | SNIPPET |
| GPU Gems ch. 7 (Pelzer 2004) | Grass objects blend in and out with distance; a simple linear arrangement of polygons for "unreachable, far-distant meadows" | OPENED |
| Boulanger 2006/09; Habel 2007 | Mesh blades near, vertical volume slices mid, horizontal slices far; Habel ray-marches implicit slices in the fragment shader, cost by pixels covered, not blades | OPENED (lane grass-wind/02, via secondary summary and abstract) |
| Shell/fur texturing (Lengyel 2001; NVIDIA fur) | Concentric shells plus fins; a good volume approximation only when the view is roughly along the normal; shells win up close or for long fur; 24 shells is heavy for large screen coverage | SNIPPET |
| Bruneton and Neyret 2012 | Far forest shaded as a view- and light-dependent terrain shader that accumulates sub-pixel effects: the nearest published idea to our shell | SNIPPET (lane grass-wind/02) |
| Godot grass series part 4 (hexaquo) | One flat impostor plane past the real grass. Real grass fades 10-20 units, impostor fades in 5-10. The impostor reuses the grass shader's world-space patch noise for albedo, shifts patch brightness by `1 - dot(V,N)` (x0.4), fakes AO from a high-frequency sample (mip bias -3), and blends toward a ground color by a thresholded noise whose "spottiness" rises at steeper angles; ~2 ms | OPENED |

What this adds up to for 25-300 m: every shipped answer is "color the ground from the same fields as the blades, with
the blades fading into it", which is our shell; the only extra tier with published geometry is slices (a vertical
volume). Shell texturing in the fur sense fails at our view angle (eye 1.6 m, elevation 0.6-4.6 deg at 150-20 m), the
exact grazing case the technique cannot do. Our recommendation therefore keeps the shell and adds a small tuft tier
rather than slices or fur shells (slices need a ray-march per pixel across a 69,000 m^2 ring; the tuft ring is
~44k tufts).

Canopy BRDF for the shell (Hapke 1998 OPENED; Konza SNIPPET): a shadow-hiding hot spot at small phase angle (sun
behind the viewer), stronger for dark green dense canopies, weak for pale cured grass; a backlit glow from leaf
transmission. Width of the hot spot is roughly element size over canopy depth (our model, UNVERIFIED): a 5 mm blade
over 0.3 m is ~1 deg, a 0.15 m tuft over 0.3 m is ~27 deg. Tufts dominate at our distances, so 10-25 deg is the useful
width.

## C. Recommendation for the shell, ranked by look per cost

### C1. Replace the distance fades with a footprint-faded multi-octave field that drives the dead-leaf share (cheapest, biggest at 50-500 m)

- Footprint (pixels to meters on the ground): `f = max(length(dFdx(p.xz)), length(dFdy(p.xz)))`: the **major axis**
  (Quilez, bandlimiting: for 2D isotropic band-limiting "use the length or largest component of fwidth";
  OPENED). This is the radial footprint at grazing, and it falls on its own when the camera looks down (valleys,
  aerials), which the distance constants (40-300 m) do not handle.
- Octaves: L = 1.6, 3.5, 7, 14, 28, 56 m (lacunarity 2.0, detuned seeds; fBM per Quilez fbm, OPENED, gain 0.5 is the
  usual default). Each octave: `amp_i = smoothstep(0.5, 0.2, f / L_i)` (full amplitude at >= 5 px per cell, zero at
  <= 2 px per cell; Quilez's own `smoothstep(1.0, 0.5, w)` is looser and risks shimmer on a plane at grazing angles).
  Faded octaves are zero-mean, so the mean color holds.
- Drive `t`, the straw share between `cGreen` and `cStraw`, not brightness: `col = mix(cGreen, cStraw, clamp(t0 + sum
  a_i*amp_i*n_i, 0, 1))`, `t0 ~ 0.5` for pasture (our `cropPasture` is ~50% along the green-to-straw line, COMPUTED),
  0.35 for ungrazed tame hay, 0.6 for cured native. Pick a_i so `t` spans ~0.25-0.75 over the whole field set
  (luminance ratio ~1.45, about +-18%, COMPUTED from the palette endpoints above); that is below the leaf-level upper
  bound of +-24%. Lateral CV target at 50-100 m ~10-15%, ~10% at 300 m, ~6% at 1 km: UNVERIFIED, set against a pasture
  photo (we do not have one; `reference/drive/` is empty in this checkout). Measure the same bands as the baseline
  above after each change.
- Cost: reuse the noise calls already there (`mott` 2, `patchN` 2): net +2 `gnoiseNode` calls. Lane 03 estimated ~40
  ALU per value noise (UNVERIFIED), so ~+80 ALU per pixel.
- Do not: fade by `dist` alone; add octaves finer than 1.6 m (they exist only inside the blade ring); add noise in
  `sRGB` (do the mix in linear).

### C2. A far-tuft tier from 20 to 250 m (the only source of vertical grain; biggest at 20-120 m)

- Reuse the `forage.js` pattern (vertex-built grid, snapped to world cells, hashed fields, `windAt`, field lookup per
  tuft). Three rings keep a roughly constant screen size of 13-26 px per tuft (COMPUTED from 0.4/0.8/1.6 m at 50/100/200
  m): cells of 0.8 m for 20-60 m (15.7k tufts), 1.6 m for 60-120 m (13.3k), 3.2 m for 120-250 m (14.8k): ~44k tufts,
  each ~3 tapered triangles = ~130k triangles (COMPUTED), against ~1.2M for a full forage grid (40k cells x 5 blades x 6
  triangles before thinning, COMPUTED).
- Tuft: width 0.5x the cell, height 0.35-0.6 m (pasture), 0.6-0.8 m (hay), minimum 1.5 px wide as `pxW` does in
  forage. Base color = the shell color x 0.7 (the dark gap), tip = shell x 1.1 plus the pale head color; per-tuft hash
  tint +-8% (clump, not blade, as GoT does).
- Fade between rings and into the shell with a per-cell hashed distance (dither over +-15% of the ring edge), never a
  global radius; keep the shell as the surface underneath so any tuft that drops out leaves no hole.
- Native grass: sparser tufts (1 in 2 cells) and darker gaps; tame hay: dense, small gap contrast.
- Do not: alpha-card billboards (GoT rejected cards for wind and overdraw, lane grass-wind/01; Unity says billboards
  suit dense fields only); per-blade geometry past 25 m (a 4 mm blade is 0.65 px at 20 m).

### C3. View-dependent albedo and a top-of-canopy pale lift (a few ALU)

- Phase term: `c = dot(L, V)` (L toward the sun, V toward the camera). Hot spot
  `hot = exp(-(1 - c) / w)` with `w = 1 - cos(15 deg) = 0.034` (our pick of 15 deg; `exp` is 0.78 at 5 deg and 0.019
  at 20 deg for the 10 deg width, COMPUTED). Amplitude `A_hot` 0.20 on `hayStanding`, 0.08 on cropPasture, 0.03 on
  cured native (greenness-scaled, from the Konza statement; magnitudes UNVERIFIED). Multiply albedo by `1 + A_hot*hot`.
  It matters at low sun: at 150 m the elevation is 0.6 deg, so with the sun 3 deg up and behind the viewer the phase
  angle is ~2.4 deg (COMPUTED, phase ~ |sun elevation - view elevation|).
- Backlit glow (looking toward the sun): `glow = pow(max(-c, 0), 8)`; add `glow * 0.15 * cGreen * (1, 1, 0.6)` (the
  leaf's T ~ R, Asner OPENED; magnitude UNVERIFIED). Cheap and it complements the translucency the shade call has.
- Pale lift by elevation, not by `grazing`: `elevDeg = degrees(asin(V.y))`; `tipShare = 0.22 * smoothstep(5.0, 0.5,
  elevDeg)` (0 at 20 m, 0.17 at 50, 0.22 beyond ~100 m, COMPUTED from the elevations above); `col = mix(col,
  cHead, tipShare)` with `cHead ~ 0xc8bd80` (UNVERIFIED; between straw 0xb0a468 and a bleached head). This is
  the "seed heads catching light" cue as a tone, and it is the only item here that creates a horizon gradient.
- Do not: darken "away from the sun" (no primary support, finding 6); apply `grazing^2` as the distance variable.

### C4. Shrub lumps and a trails pass (mid-size objects, distant read)

- Shrub clumps as instanced lumps (reuse the bluff/tree lump machinery), not paint: a 3 m shrub is 0.7 px tall painted
  on the ground at 150 m but 26 px tall standing (COMPUTED). Density 1-3% of the pasture area (UNVERIFIED), hashed on
  a 20 m cell with 0.3 probability, radius 1-2.5 m, colors dark green (snowberry/buckbrush, `0x3d4a24`) and silver-green
  (wolf willow/silver sage, `0x8b9a7a`), both UNVERIFIED and to be checked against photos. Out to 2 km they stay 5 x 2
  px, so keep them in the far budget the bluffs already use.
- Cattle trails: world-fixed pale lines along terrain contours, 0.4 m wide (UNVERIFIED), band-limited with the lateral
  footprint (`d*delta`, 15 cm at 500 m) so they fade out on their own. Low priority.

### C5. Calibrate with the loop's own numbers (no new code)

- Reuse the 4-row-band script that produced the baseline (lateral CV above and below 48 px at rows 4-150 below the
  horizon) after each of C1-C3 and compare to a reference photo of a pasture at eye height. Gold-share metric does not
  apply; this is texture, not hue.

### What not to do (summary)

- Ground-plane noise finer than ~3x the radial footprint: it shimmers when moving and foreshortens into horizontal
  streaks; the fix is footprint fades (C1), not a longer fade distance.
- Camera-relative, screen-space or view-stretched noise to fake vertical grain: the pattern is glued to the ray
  direction, so its ground position slides at the camera's lateral speed (30 m/s on a highway drive, COMPUTED).
  Vertical grain comes from geometry (C2) whose cells are world-anchored.
- Distance-only fades for any term (the camera also looks down from valleys and bluffs).
- Brightness-only mottle for patch variation (real contrast is the dead share, chromatic: finding 5).
- Fur shells or slice stacks at 1.6 m eye height (grazing case; SNIPPET: Lengyel).
- Painting shrubs, trails or tufts on the ground past ~40 m (0.1 px tall at 500 m).

## Open questions

1. Reference photo of a Saskatchewan pasture at eye height at 20/50/150 m would set every contrast target (all
   UNVERIFIED here). Matt's `reference/drive/` photos are not in this checkout.
2. Canopy-level hot-spot width and forward-scatter darkening for grass: not found (the Hapke and Asner papers cover
   leaf optics and mechanism). A BRDF measurement from the UNL Konza data pages would settle C3's amplitudes.
3. GoT's far terrain texture, FC5/RDR2/HFW far grass: the talks are members-only or unread; a second pass with the
   GoT slides would confirm whether "authored terrain texture" has a tonal-patch recipe we can copy.
4. Does the shell's per-pixel `fwidth` stay cheap on the polar mesh? The polar vertex spacing (~3.6% of radius,
   lane 03) already bounds the footprint; check `dFdx(p.xz)` in a quad at the horizon.
