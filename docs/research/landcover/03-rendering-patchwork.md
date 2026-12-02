# Lane 3: rendering and authoring a procedural farmland patchwork

Scope: how to draw a quarter-section patchwork (canola, wheat, peas, flax, pasture, fallow, farmyards, sloughs) cheaply and
believably from 2 m to 5 km, as a pure function of (seed, position, time). Date: 2026-12-02.

Evidence marks: **OPENED** = we fetched the page and read the claim. **SNIPPET** = only a search-result excerpt.
**UNVERIFIED** = background knowledge or inference, not checked in this pass. Lines labeled "estimate" are our own
arithmetic, not measured on our engine.

Honest summary of the research yield: no public talk we could reach documents how a flight sim or open-world game draws
farmland patchworks with row stripes. MSFS, Far Cry 5 and Farming Simulator are covered only by marketing, interviews and
modder notes. The solid, citable material is Horizon's placement system (slides), the quarter-section geometry of the
Prairies, and the shader-filtering literature. The patchwork recipe in section 3 is therefore our synthesis, built from those
parts, not a copy of a shipped system.

## 1. Top findings

1. **Horizon Zero Dawn is the best-documented model for "fields, not agents".** World data is 2D maps (about 4 MB/km2, about
   32 bits per m2, 1 m to 4 m resolution), ecotope maps at 2 m, and placement is density maps discretized by ordered
   dithering, with placement IDs derived from the pattern point and tile ID, so it is deterministic and locally stable.
   Tree density blocks are 128 m, grass blocks 32 m, each at 64x64 px; total about 250 us GPU for about 100,000 objects.
   Our parallel: a landcover function replaces the painted maps, and our instance placement stays a hash of cell ID.
   https://www.slideshare.net/slideshow/gpubased-procedural-placement-in-horizon-zero-dawn/72897079 (OPENED, slide text);
   primary PDF https://www.guerrilla-games.com/media/News/Files/GDC2017_VanMuijden_GPUBasedProceduralPlacementInHorizonZeroDawn.pdf
   (SNIPPET only; the PDF exceeded the fetch size limit).
2. **Quarter sections are a real, strong prior.** The Prairies were surveyed on a 1-mile grid; fields usually sit inside a
   section and the quarter section (about 805 m) often defines field boundaries; the dominant rotation is cereal, oilseed,
   pulse. A US field-size study found size-histogram peaks at 0.25 x 0.25 mile. This justifies a hash-per-quarter-section
   field function with a small set of subdivision modes.
   https://natural-resources.canada.ca/maps-tools-publications/satellite-elevation-air-photos/agriculture (SNIPPET),
   https://frontiersin.org/article/10.3389/fenvs.2020.00031/full (SNIPPET).
3. **Procedural stripes must be band-limited, not mipmapped.** Quilez's filtering articles give the pattern: pass a footprint
   width from `fwidth` / derivatives and either integrate the pattern analytically over the box (closed form for square
   waves) or multiply a cosine by a smoothstep on `fwidth`. A triangle kernel reduces flicker in motion. We use this for
   drill lines and tramlines: amplitude goes to zero as the footprint approaches half the row period, and the shell falls
   back to the crop's mean color.
   https://iquilezles.org/articles/bandlimiting/ and https://iquilezles.org/articles/morecheckerfiltering (both SNIPPET);
   https://iquilezles.org/articles/filtering (OPENED; it covers only the supersampling variant, so analytic filtering itself
   is SNIPPET).
4. **X-Plane draws farmland as repeating landclass textures plus draped polygons, and says so.** Its scenery system treats
   land-class and orthophoto as the same mesh-covering mechanism; draped polygons are meant for local detail. Forum reports
   say tiling is more visible on irregular fields than on flat color, and suggest random 90 degree rotations; hedges around
   field polygons hide hard edges. The lesson for us: the repetition problem is real and per-field rotation and variation is
   the fix.
   https://developer.x-plane.com/article/scenery-system-for-msfs-developers/ (OPENED);
   forum claims via https://developer.x-plane.com/?p=6776 and https://www.avsim.com/forums/topic/482409-bringing-fsxorbx-landclass-to-x-plane/page/2/
   (SNIPPET).
5. **MSFS mixes a land-class layer with vegetation masks, aerial textures and semi-procedural systems.** The Asobo terrain
   talk lists these as inputs to a terrain tile. We could not open the slides for numbers. Treat MSFS as "photo base plus
   class-driven detail", which we do not have; our analog is the class-driven detail alone.
   https://WWW.ASOBOSTUDIO.COM/files/inline-images/Designing_Terrain_System_Fuentes_Lionel.pdf (SNIPPET; fetch failed on
   size), https://80.lv/articles/gdc-designing-the-terrain-system-of-flight-simulator (OPENED, abstract only).
6. **Far Cry 5 and Ghost Recon Wildlands generate placement procedurally but hand-author the macro layout.** Far Cry 5 used
   Houdini tools for biomes, texturing and water, with species competing for ground by growing conditions; a Ubisoft review
   says the map is still largely hand-crafted. Ghost Recon's farm fields were a Houdini side system. No field-rendering
   numbers are public in what we reached.
   https://blog.playstation.com/2018/03/22/the-procedural-world-generation-of-far-cry-5/ (SNIPPET),
   https://80.lv/articles/vegetation-generation-in-ghost-recon-wildlands (OPENED; one mention of farm fields, no detail),
   https://www.sidefx.com/learn/talks/procedural-world-generation-far-cry-5/ (OPENED; intro only, about 100 km2).
7. **Farming Simulator uses density maps with growth states per channel value.** Modders report up to 15 growth states per
   crop, crop IDs packed in 5 or 6 channels of a density map, and optional distance textures per state. This confirms the
   industry norm: crop = an integer class in a map, growth stage = a second integer, and a distance material per state.
   https://farmingsimulator.wiki.gg/wiki/Farming_Simulator_22 and https://itch.io/post/12924424 (SNIPPET).
8. **Avalanche's Just Cause 3 landscape engine carves fields and roads into terrain at build time.** It compiled automatic
   terrain modification for roads, tunnels and fields. Fields as terrain modifiers is useful if we later want furrow and
   tillage relief; for now our terrain is a function so we can apply a gentle field-aligned height step in the same function.
   https://history.siggraph.org/wp-content/uploads/2022/10/2015-Talks-Nilsendahl_A-Landscape-Engine-for-A-New-Generation-of-Open-World-Games.pdf
   (SNIPPET; PDF text not extractable).
9. **Academic farm-scene work parametrizes layout from satellite imagery.** A 2024 TOG paper models fields, trees, roads
   and grasslands with parametric layout models and crop growth stages; AgriGen streams procedural agricultural scenes. Both
   confirm "layout parameters plus per-field phenology" as the decomposition.
   https://graphics.cs.uh.edu/wp-content/papers/2024/2024-TOG-SIGA-FarmSceneModeling.pdf and https://arxiv.org/pdf/2609.25725
   (SNIPPET).
10. **Cloud shadows are cheap if they are a 2D scrolling mask.** CryEngine uses a dedicated shadow map for volumetric clouds
    onto terrain; WebGPU cloudscape work uses a 2D weather map plus scrolled textures. For us a time-scrolled low-frequency
    noise mask multiplied into sun light on the shell and plants is the cheap deterministic form (a pure function of
    position and time).
    https://www.cryengine.com/docs/static/engines/cryengine-5/categories/23756816/pages/25535467 (SNIPPET).
11. **Interpolating crops between neighbors is a layout problem, not a rendering one.** Because the checkerboard look comes
    from independent per-cell random picks, the fix is structural: assign crops by a rotation rule over the survey grid
    (section 3), so no two adjacent fields match, and bias counts by a weighted palette. This is our own inference (no
    source found); it matches the observed Prairie 3-year rotation (finding 2).

## 2. Per topic

### 2.1 How others do it (and what we could not find)

- **Horizon (OPENED, slides):** density maps multiplied together (mask out rocks, water, roads; inverse nodes for
  clearings), then dithered into points with a precomputed ordered pattern scaled to the asset footprint. Layered dithering
  stacks layers with the same footprint as density ranges, so each point places one asset, no readback needed. A noise
  offset breaks visible lines in dense patterns. The ordered-dither idea is directly useful for plant instance placement and
  for drill-line jitter.
- **MSFS (SNIPPET):** land-class layer, vegetation masks, aerial textures, semi-procedural systems, streaming. Forum threads
  say cornfields are rare because imagery is mostly summer-gold. We found no field-specific procedural detail.
- **X-Plane (OPENED/SNIPPET):** repeating farmland land-class textures; no MSFS-like autogen; draped polygons for local
  detail; hedge polygons to hide edges.
- **Farming Simulator (SNIPPET, modders):** density map channels hold crop ID and growth state; distance textures optional;
  parallax occlusion mapping added on plowed soil in FS22.
- **Voronoi or grid parcel generators:** the search found no real-time source. Quarter-section grids make Voronoi
  unnecessary: the survey grid is the generator, and subdivision inside a quarter is a hash choice among a few modes
  (whole, halves N/S or E/W, thirds, L-shape with a slough). Voronoi would suit an Old World patchwork, not the Prairies.
- **Unreal PCG / Fab farmland generators (SNIPPET):** marketplace tools exist; a forum thread warns PCG does not reach
  landscape-grass parity in instance counts. No technique to adopt.

### 2.2 Field-boundary detail that sells it at distance

All of these are visual claims from general knowledge (UNVERIFIED as written; we have the project's road-trip references in
`reference/README.md` as the judge, not these sources).

- **Different row direction per field.** Cheapest high-impact cue. Each field gets a row angle from a hash: mostly parallel
  to a field edge (survey axes), occasionally 90 degrees. Seen from altitude or a ridge, adjacent fields read as separate
  because stripes meet at an angle.
- **Headlands.** A strip 8 to 15 m inside the field edge, with rows turning parallel to the boundary: draw as a second row
  direction in the edge band, slightly different value (compaction, turning wear).
- **Crop-height steps.** Canola about 1.2 m, wheat 0.8 to 1 m, peas 0.5 m, flax 0.6 m, pasture 0.2 m, fallow near 0.05 m
  (all UNVERIFIED typical values; confirm against reference photos). At a boundary, apply a 1 to 2 m smoothstep on height and
  shading; a visible shadow-side step is cheap (self-shadow of the taller field falls into the shorter).
- **Edge weeds and ditch.** A 1 to 3 m noisy band of grass and weeds at every boundary and road allowance; it also hides the
  LOD hand-off between plant kinds, which is the main reason to do it.
- **Wheel tracks / tramlines.** Straight lines every 24 to 36 m (UNVERIFIED sprayer widths) across cereal and canola, darker
  or sparser. Visible at grazing angles when row stripes are not. Pixel footprint estimate at 1440 px vertical and about 60
  degrees vertical fov is about 0.0008 rad per pixel, so about 1.6 m per pixel perpendicular at 2 km, much longer along the
  ground at grazing; tramlines (about 0.5 m wide) fade out beyond about 2 to 3 km, row stripes (0.2 m) beyond about 100 to
  200 m perpendicular. Fade analytically, not by a distance constant, so they hold up at any resolution.
- **Drill-line stripes at grazing angles.** Visible as large-scale moiré-like banding because of sun angle on rows. Fake it
  with a *directional lighting term* that depends on dot(sun, row direction) and view angle, not by resolving rows.
- **Anisotropic aliasing.** Rows seen along their direction have a footprint that is long in the across-row axis. Use the
  fwidth of the across-row coordinate only (not the length), so rows fade by their own period, and keep the along-row
  variation (tillering noise) on its own filter.

### 2.3 Shader recipe for stripes (technique only)

Idea, not code from any source: let `u = dot(p.xz, rowDir) / spacing`. Stripe `s = 0.5 + 0.5*cos(2*pi*u)` (or square wave).
Let `w = fwidth(u)`. Fade `amp = 1 - smoothstep(0.25, 0.5, w)`; shaded value `= mix(mean, s, amp)`. For a square wave the
box-filtered analytic form (Quilez) is exact but costs more; the cosine times smoothstep is "an okay approximation" per the
article (SNIPPET) and one multiply. With TSL, `fwidth` is available in fragment context (UNVERIFIED for r187; check
that `fwidth` / `dFdx` nodes exist and behave under WebGPU). Pre-multiply a global mean so zoom out matches the plant
metric.

### 2.4 Per-crop near-field representation

Existing pipeline: one vertex-built plant kind (canola) near the camera to about 90 m, canopy shell beyond.

| Crop | Near field (< ~90 m) | Shell | Notes |
|---|---|---|---|
| Canola | existing plant | existing | keep as is; bloom to pod phenology |
| Wheat / barley / oats | **cereal kind**: thin stem, 2 to 3 leaves, head (ellipsoid + awns as 2 quads); parameter set per crop | row stripes + head noise, golden at ripe | shares blade-bending rig and wind with canola |
| Flax | **cereal kind**, thinner, blue flower dots with time-of-day open fraction | blue-green, speckled blue | a parameter variant, no new mesh |
| Peas | **low-legume kind**: low tangle of leaf cards with tendrils; 0.4 to 0.6 m | shell-only beyond about 30 m | lodging noise makes it look flat and patchy |
| Pasture | grass blades (reuse cereal stem w/o head, short, clumped) | short-grass shell with patch color noise | cow trails and dung patches as shell texture |
| Fallow / stubble | stubble stalks sparse, or bare soil | shell-only (tilled stripes) | no plants beyond 20 m; cheapest |

Recommendation: **two new plant kinds** (cereal, low-legume) plus shell-only fallow and pasture shell. Everything else is a
parameter set on those kinds. Each kind is its own instanced draw; instance culling uses the landcover field function at the
instance position (same function as the shell), so a plant never grows where the shell says it is another crop.

**LOD hand-off at boundaries.**
- Near/far hand-off distance per kind (a small table), not global. Tall crops hand off later (shell must fake height).
- Feather instance density over 2 to 3 m at field edges, and hide the seam with the edge-weed band (2.2).
- Shell color per crop is calibrated to the mean of that crop's near plants rendered at the same sun/time, using our pixel
  metric. Keep a per-crop "shell vs plant color delta" number in the harness so drift is visible.
- Never let one crop's shell show plants of another: evaluate the field function once per plant, discard on mismatch.

### 2.5 Avoiding repetition and the checkerboard look

- **Rotation rule over the survey grid.** For quarter-section index (i, j) with 2x2-block hash `b`, take
  `crop = palette[(i + 2*j + b) mod N]`, with a weighted palette and re-roll when a neighbor matches. Guarantees no equal
  neighbors without a global solve; fully deterministic. (our design; no source)
- **Per-field jitter:** hue, saturation and value jitter around the crop mean (about +/- 5 to 8 percent), sow-date offset
  of 0 to 14 days (phenology), row angle, row spacing +/- 10 percent, canopy height +/- 10 percent.
- **Within-field variation:** a yield-map noise at 30 to 150 m scale (low spots thinner and yellower, knolls showing soil),
  tied to terrain curvature and slough distance so it follows the land, not a texture grid.
- **Sloughs:** low-frequency noise threshold on terrain height (or on a separate wetness field) gives ovals; fields bend
  around them (a ring of cattail and willow, wet-edge darkening). Crops skip the slough interior.
- **Farmyards:** hash chance per quarter (our guess, 1 in 6 to 1 in 10), in a corner near a road, 150 to 250 m square,
  shelterbelt rows on two sides, a driveway line. Replaces the field function inside its footprint.
- **Cloud shadows:** scrolling 2D noise mask (about 2 to 10 km wavelength), multiplied on direct sun; deterministic per time.
  Costs one noise sample per pixel; reuse the same mask for plants and shell. (finding 10)
- **Temporal:** wind sway waves coherent over a field (a wave in world space) so field edges move as one body.

### 2.6 Determinism and cost: pure function vs compute-built texture

- **Pure function per sample (recommended first):** integer hash of (quarter i, j, seed), subdivision mode, then a few
  comparisons. Integer math avoids float-drift between CPU and GPU, which keeps golden shots byte-identical. Cost estimate
  per pixel: 3 to 5 integer hashes (about 20 ALU each), one value-noise for slough/yield (about 40 ALU), a few selects;
  total on the order of 150 to 250 ALU. At 5120x1440 (7.4 M px) with a typical 8 to 10 TFLOP effective budget that is on the order
  of 0.2 to 0.4 ms if ALU-bound (estimate). Compare the current frame of about 5 ms.
- **Texture lookup (Horizon-style):** a 2 to 4 m resolution map around the player, baked by compute, ring-buffered. Faster at
  sample time (one fetch) but needs a bake, memory (Horizon: about 4 MB per km2 per data set at 32 bits per m2 is for their
  painted data, UNVERIFIED for our needs), seam handling, and floating-point determinism care. Use only if the function becomes
  too heavy; the instance placement can still call the pure function from compute per instance.
- **Hybrid:** field function for class (cheap, crisp boundaries at any distance) plus a small low-resolution wetness/yield
  texture for smooth variation. Boundaries crisp from the function avoid the blur that low-res class textures show at close
  range, which is the main X-Plane-style complaint (finding 4 context).
- **Shell shading beyond 1 km:** evaluate the field function at a quantized position and a per-field constant, so most
  of the arithmetic is uniform inside a field and shaders branch coherently.

## 3. Recipe (a concrete plan for our engine)

### 3.1 The landcover field function

`landcover(x, z, seed) -> { crop, fieldId, rowAngle, rowSpacing, sowOffset, tint, slough, yard, edgeDist }`

1. `qi = floor(x / 805)`, `qj = floor(z / 805)` (survey grid axis-aligned north-south). Road allowance strips (about 20 m wide,
   UNVERIFIED) along quarter lines every 805 m or 1609 m; drawn as gravel with ditch bands.
2. `h = hash3(qi, qj, seed)`. Pick `mode` from {whole 55%, halves N/S 15%, halves E/W 15%, thirds 5%, pasture-with-slough
   10%}. Compute subfield index inside the quarter from local coordinates.
3. `fieldId = hash(qi, qj, sub, seed)`. `crop = palette_weighted[(qi + 2*qj + block_hash + sub) mod N]` with the rotation rule.
   Palette weights initial: canola 25, wheat 30, peas 10, flax 5, pasture 15, fallow 15 (our guesses, to tune against
   reference photos).
4. Row angle: 0 or 90 degrees from the field's long axis (hash picks), plus 0 to 3 degrees jitter. Spacing from crop table.
5. Slough: `s = noise2(x/220, z/220) + 0.35*noise2(x/60, z/60)`; slough where `s > thr` and terrain low; fields clipped.
6. Farmyard: `yard = hash(qi, qj, seed+7) < 0.12` -> overrides the corner rectangle.
7. Variation outputs: `tint`, `sowOffset`, `yieldNoise` from `fieldId` and low-frequency noise.

Single TSL function, usable from the shell fragment, the instance-placement compute, and the in-page bridge (the bridge can
return `landcover(x,z)` for a point so we can assert field edges numerically instead of eyeballing).

### 3.2 Per-crop far shading (canopy shell)

- Base color = crop mean color (calibrated per crop with the pixel metric) x per-field tint x phenology curve(time + sowOffset).
- Row stripe term: band-limited cosine (2.3), amplitude per crop, faded by `fwidth(u)`.
- Tramlines: second band-limited stripe at 24 to 36 m, darker, amplitude on cereals and canola only.
- Directional sun term on row direction for grazing-angle banding (2.2).
- Headland band at 8 to 15 m inside the boundary with its own row angle; edge-weed band at 1 to 3 m; road ditch band.
- Height step: shell displaces / shades by crop height with a 1 to 2 m smoothstep at boundaries; self-shadow from the taller
  field falls on the shorter one.
- Cloud-shadow mask multiplies direct light.
- Distance: beyond about 1.5 km, drop per-pixel noise detail to a per-field flat color + one low-frequency yield noise; beyond
  4 km fade the stripe terms fully (band-limiting does this automatically).

### 3.3 Near plant kinds

Cereal (wheat, barley, oats, flax by parameters) and low-legume (peas, pasture by parameters) added beside canola;
fallow and pasture shell-only beyond 20 m. Instance placement is hash of cell ID (Horizon-style ordered dither with noise
offset) with density from the landcover function; crop mismatch -> discard.

### 3.4 Boundary and hand-off checklist

1. Edge weeds band on every boundary (hides LOD hand-off).
2. Feather instance density over 2 to 3 m at field edges.
3. Hand-off distance per kind from a table; shell color per crop matched to plant mean.
4. Same field function for plants and shell, evaluated at the same quantized position.

### 3.5 Cost estimate

- Landcover function per pixel (shell): about 150 to 250 ALU, about 0.2 to 0.4 ms at 5120x1440 (estimate; measure with the harness).
- Stripe filtering: 2 `fwidth` + 3 cosines, tens of ALU (estimate).
- Additional plant kinds: two instance draws, each bounded by the existing instance budget; no new per-frame cost if the total
  instance count stays within the canola budget (field mix reduces dense canola area).
- Total target: under 1 ms added to the 5 ms frame. First experiment: patchwork function with flat per-crop colors only,
  read frame time, then add stripes and plants one at a time.
- Time to build (our working time, per the time-estimation convention): not estimated here; load that skill before quoting a
  schedule.

### 3.6 Suggested build order

1. Function + bridge probe (`landcover(x,z)`) + flat shell colors; verify no equal neighbors via a bridge sweep.
2. Row angle and band-limited stripes; check at 100 m, 500 m, 2 km, 5 km for shimmer (golden shots at each).
3. Boundaries (headland, edge weeds, height step) and sloughs and yards.
4. Cereal plant kind; hand-off checks against the shell using the pixel metric.
5. Peas/pasture kind; cloud shadows; phenology curves.

## 4. Open questions

1. No source reached for how shipped sims actually draw farmland stripes; should we budget a reference-photo pass
   (`reference/README.md`) to set stripe contrast and headland look instead of searching further?
2. Do TSL fragment nodes in r187 WebGPU expose `fwidth`/derivatives usable on a procedural coordinate, and do they stay
   deterministic on the golden-shot machine? Needs a 10-minute probe.
3. Road allowance spacing in the Dominion Land Survey (every mile one way, every two miles the other; correction lines):
   UNVERIFIED here. Confirm before we draw roads on the grid.
4. Typical row spacings, tramline widths and crop heights (all UNVERIFIED in section 2.2): confirm with an agronomy source or
   the project's photos.
5. Is a hash-per-quarter with 5 subdivision modes enough variety, or do we want neighbor-aware merges (two quarters farmed
   as one 1.6 km field)? Real prairie photos show both.
6. The Horizon PDF and the MSFS terrain PDF exceeded our fetch size; a Sonnet pass with a PDF text extractor in the
   scratchpad could pull LOD distances and land-class details (not done here; no downloads of binaries per brief).
7. Should the yield and wetness field be a pure function of terrain (consistent with fields-not-agents) or a baked low-res
   texture? We recommend function-first; revisit if the shell profile shows the noise as the cost.
