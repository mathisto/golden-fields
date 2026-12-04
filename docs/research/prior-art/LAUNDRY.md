# Prior-art laundry list (2026-12-04)

TL;DR. Matt asked for one list of upgrades from the prior-art sweeps, then to start building it. This list merges
`01-iquilezles.md` (iq's ten upgrades), `02-albedo-and-shader-libraries.md` (measured albedos, GPU Gems, Godot),
`../buildings/02-procedural-materials.md` (materials ranking) and `../aurora/03-deep-research.md` (gaps 4-10; 1-3 landed
in 9e2a3be). Ordered by Matt's standing direction: polish what exists, buildings and grass first, how they read **from a
distance** first. No new generators. Gains are ESTIMATES until a shot or the photo metric says otherwise.

Where the next session starts: item 10's default (Matt's call: `hillPlain` 0 is today's terrain), items 11-14 (ground
and grass), sky visibility on the terrain map, or lifting
the chimney's box filter into a helper once a second user (barn boards, gravel) needs it.

## Look: lighting and color (everything, at every range)

1. **Coupled albedo recalibration** (02 section 4.1; L). Photo-sampled palette entries are screen radiance lit a second
   time. Lower them to measured albedos (asphalt, ditch grass up 2x, crop greens, concrete, barn red, brick, galvanized,
   machinery green, gravel hue; blue channels up in the greens), then raise `sunGain`/`ambientGain` until ground
   luminance and the gold share match the photos (`fields.photos()`). Shoot before and after; needs Matt's yes on the
   look. Delete the dead palette entries (`aspen`, `skyHorizon`, `skyZenith`) in the same commit.
2. **The sky term on every material** (iq U2; S). `hemi` (`0.5 + 0.5 N.y` fill) is opt-in on four systems; farmyard
   walls and roofs, bins, bales, rail, towers and poles get flat ambient, so a roof and a wall read the same value at
   range. Make it the `shade()` default. Buildings at 1-2 km gain the most.
3. **Terrain sun shadows** (iq U1; M-L). A horizon march into a sun-occlusion map: at low sun a 6 m rise throws a
   ~340 m shadow and the valley wall shades its floor for a kilometer. Lighting synthesis pick 2.
4. **Analytic occlusion stamps** (iq U3; S-M). Ground darkening under crowns, round bins and buildings (sphere/box AO
   in closed form). Grounds every yard at range.
5. **Height fog** (iq U4; S). A closed-form exponential layer: valley mist at dawn, haze over sloughs.

## Look: buildings (materials ranking, buildings 02 section 4)

6. **Roof slope tone** (rank 2; S). South slopes bleached lighter, north slopes darker with algae. The one roof cue that
   survives to 1-2 km.
7. **Siding: the shadow line under each lap, a per-board tone** (rank 1; S-M). Lap profile gradient as a bump, a hash per
   board, sun-side chalking, streaks under sills. Fades to the mean by ~230 m.
8. **Galvanized glint by variance** (rank 4; S). Replace the three-tap mirror average with Toksvig/LEAN widening so the
   glint holds at every range; rust at laps and the lowest ring.
9. **Brick chimney as the bump pipeline's first user** (rank 5, section 3; M), then lift the three helpers (box-filtered
   edge, `bumpN`, footprint fade) once a second user exists. GPU Gems ch. 25's filter-width box filter is the same
   helper (02 find 3).

## Look: ground and grass

11. **Jittered wildflower and fleck lattice** (02 find 1, GPU Gems texture bombing; S). Road wildflowers sit dead
    center in 0.22 m cells: a lattice at grazing angles.
12. **Gravel in two stone sizes with a per-stone tone** (rank 3; S-M), faded by footprint (the shimmer risk).
13. **Foliage translucency lobe** (02 find 4, Zucconi; S). Normal-distorted transmit in `light.js`.
14. **Slough rim through the water** (02 find 2, Beer-Lambert; M): brown-green shallows, dark middle.

## Small fixes found on the way

15. `atan` seam in the bin and tower corrugation filter (iq U7); C1 blends to quintic where lit by their own slope
    (iq U8, valley and road ground); exact Voronoi border distance for mud cracks (iq U9); `float(u32) * 2^-32` can reach
    1.0 (`noise-gpu.js`); a hash tone per rail tie (rank 7).

## Aurora (existing system; after the above unless Matt asks)

16. Gaps 4-10 of `../aurora/03-deep-research.md` section 3.2: field-aligned tilt and the corona (Kp 7+), storm red,
    pink lower fringe, ray fine structure and anti-aliasing, magnetic-east sheet geometry, pulsating patches, July
    sunlit tops.

## Done from the sweeps

- iq U10 (cull camera-centered meshes): the perf work of 2026-12-04, `../perf/SYNTHESIS.md`.
- Item 2, the sky term: `shade()` takes `hemi = 1` by default (1 facing up, 0.7 on a wall, 0.4 facing down); grass and
  crop blades pass 0. Small on screen: shaded walls and tank-car bellies a little darker, trees within 10/255 (their old
  top was 1.15).
- Item 6, roof slope tone (`farmyards.js`, asphalt only): the slope toward the south-southwest bleaches (up to ~1.4x,
  grayer), the opposite one darkens 12-42% with algae streaks down the slope; east and west slopes get a third. Subtle
  on screen because the roofs are near black (0.05 albedo) already; R3 max 28/255 on 0.2% of pixels. Item 1 (the
  albedo recalibration) decides whether it needs more.
- Item 1, the albedo recalibration (palette, farmyards, machinery, cattle, powerlines): asphalt to aged asphalt
  (0.14, 0.13, 0.11); gravel to crushed rock (0.23, 0.20, 0.145), no longer orange; ditch grass up to measured grass with
  a real blue channel; wheat, durum, lentils, peas, flax and standing hay down to measured canopy luminance (Y 0.13-0.19,
  hues kept); barn and elevator red, chimney brick, concrete, galvanized diffuse (x0.7; the mirror is added on top),
  machinery green, the old power-pole gray and red cattle down to their measured values; canola gap blue 0 to 0.01.
  The dead palette entries are gone. No gain retune: `shade()` lights an albedo at ~0.93x (35 deg sun) to ~1.06x
  (60 deg), so the photo-matched entries (canola, pasture, lawn) were never lit twice by more than ~7%, and they keep
  their values; G2's gold share is unchanged (0.0782). Left open (no measurement to set them by): aspen bark (3x any
  measured bark; BOREAS TE-08 data not found), straw tips (Y 0.50), a wet mud band at slough edges, machine-shed
  paints (green Y 0.29 is the machinery-green case), hopper-car colors.
- Item 7, siding (`farmyards.js`, dwellings): a sun-cast shadow under every lap's butt (1.2 cm proud; its height
  follows the sun's angle over the wall, thin at a low sun, none with the sun behind), a 4 mm crevice in any light, both
  box-filtered so the mean darkening holds at range (no moire in R3); a tone per board (per course, ~4.2 m boards,
  staggered joints); chalking on walls facing the afternoon sun; drip streaks under the sills. Barn boards, board gaps
  and nail lines are not done.
- Item 8, galvanized (`farmyards.js`): the sun lobe widens by what the pixel no longer resolves (Toksvig, Kaplanyan's
  geometric specular AA: the faded ribs' tilt and the curvature across the pixel, m^2 = 2/(s+2) + 2 var, peak lowered
  to match); the bins' vertical streak widens only round the bin. Near shots unchanged; at 500 m the bins hold the same
  gray across two camera steps before and after (13 px differ), so no popping was visible to fix in stills; it guards
  the sheds, roofs and far bins in motion. Rust stains on the bins and quonsets, at the lowest ring and along the ring
  seams, stretched down the wall, the mirror dulled under them. The three-tap sky mirror stays (no prefiltered sky to
  sample instead). White rust not done (no measured color).
- Item 3, terrain sun shadows (`treeshadow.js`, `light.js`): a 1024^2 map (8 m texels) on the tree map's 8.2 km window
  stores, per texel, the height a point must reach to see the sun (a 48-step march toward the sun over the ground,
  12 m to 3 km, stopping once the ray clears the window's highest ground) and the caster's distance. `shade()` compares
  every material's own height with it, softened by the sun disk's width at that distance, so the ground in a hill's lee
  goes dark while a crown or a turbine above it stays lit. Rebuild ~4.4 ms (3.5 of it the CPU scan for the window's
  highest ground) when the sun or the 512 m window moves; the per-pixel tap is within bench noise (Midday, F3, V1).
  Shown: the coulee floor at a 5 deg morning sun (V1), the valley's north wall at 4 deg (V2), hill and road-embankment
  shadows at 1 deg. Not done: sky visibility (8 horizon directions for a darker valley floor's ambient), and shadows
  past the 4 km half-window (the sky's far land is unshadowed).
- Item 9, the brick chimney (`farmyards.js`, its own kit `chimney`, so only chimney pixels pay): US modular running
  bond, joints raked 6 mm. Every term is an exact box filter over the pixel footprint, so there is no far fade: the
  joints per axis, and the sun's shadow in each joint under the brick above and beside the brick on the sun side (its
  width follows the sun's angle over the wall, as the siding's laps). Each brick's rounded arris bends the normal (an
  analytic height gradient, Mikkelsen's surface-gradient form), gone under a pixel; the per-brick tone fades to its mean
  once a course is under ~2 px. The bond now holds to ~30 m (it went flat there before) and the mean tone beyond. The
  recess shadow carries the look; the arris bump is barely visible at 5 m. The helpers (`band`, the surface-gradient
  bump) stay inside `chimneyColor` until a second user exists. Not benched (one more draw of ~30 instances). Found on
  the way: a TSL build exception (here `name` read in its temporal dead zone) drops every draw in the pass without a
  WGSL error; `shaderErrors` now reports those too (`gpu.js`).
- Item 4, occlusion stamps (`farmyards.js`, `treeshadow.js`, `light.js`): the yard buildings' ground quads (their sun
  shadows) also take the exact form factor of the faces each caster shows a ground point (iq's polygon occlusion; a
  gable as its walls raised by half the rise, a quonset as a box of its section, a bin as the rectangle through its
  axis, a hopper's floor from under it), times 0.7 for what the walls give back, out to ~0.7 of the caster's height:
  the ground loses that share of its sky light. Tree crowns write their sky occlusion into the tree map's G channel
  (iq's sphere form factor, the crown as the sphere of its volume; 0.6 under a bluff's canopy), read by the terrain,
  crop shell and pasture through `shade(..., { ambMul: u.treeAmb(xz) })`. Subtle in sun (at 35 deg the ground's
  ambient share is ~0.3; diffs up to 42/255 at a wall's foot), stronger under cloud. Bench within noise (R3, Midday,
  F3). Known ceiling: the tree map keeps the max, so a belt row gets one crown's worth (x1.6 stands in); a second,
  additive pass if rows read too light. Not done: occlusion on grass and crop blades (they take no `ambMul`), on the
  yard lawn's blades, and of walls by other walls.
- Item 5, height fog (`atmosphere.js` fog, `sky.js`, `world.js`): a lake of constant density under a top height and an
  exponential tail above it (scale height 15 m), integrated in closed form along each ray inside `aerial()`, so every
  surface takes it, and on the sky dome over 20 km. The fog's light is the sky plus the sun with a cheap forward lobe.
  world.js drives dawn mist: it builds after midnight (sun in the east), needs calm wind (gone by 6 m/s) and a clear sky
  (gone by 0.8 cover), pools in the valley (top = floor + 10 + 50 x amount; the plain gets the tail as a horizon haze)
  and burns off by a 14 deg morning sun; `fog` scales it (panel: dawn mist x). Shown at a 4 deg sun: the valley a sea
  of fog from the rim (V2), the coulee misty (V1), the plain's far belts hazed. Cost +0.3-0.5 ms at 5120x1440 by day
  (a uniform branch skips the work; the rest is register pressure). Not done: haze over sloughs (needs a local term,
  not a height layer), fog lit in the terrain's shadow, the sun dimmed inside the fog lake (tried; ~0.4 ms for no
  visible change), evening fog. Found on the way: the grade pass kept alpha-to-coverage's alpha and darkened every
  partly covered edge by it (9eb6bd7): dark rims round far crowns against fog or sky; Midday's gold share rose
  0.0753 -> 0.0889 with the fix (the canola band ~6% brighter at mid range).
- Item 10, glacial landforms (`noise.js` / `noise-gpu.js` `unitHeight`, commit 54320f0): a mask, gradient noise on a 5 km
  lattice wrapped every 80 km and baked into 256x256 bytes, splits lake plain (the fbm's broad octave x0.35, its finer
  ones x0.12) from moraine (x1.0, x1.6). At `hillPlain` 1, 27% of the ground is flatter than 0.5% (5% today), p99 slope
  4.4% -> 5.9%. Default 0 until Matt picks it. Tried first and dropped: iq U6 slope damping, which at 6 m relief only
  flattened everything evenly (p90 slope 3.2% -> 1.5%, 5% -> 9% flat). Not taken: U5's analytic normals (they cover
  the fbm only; the ground's valley and road prism would still need differences). A gradient-noise mask evaluated per
  ground sample cost 1.4 ms at 5120x1440, since the canopy samples the ground 9 times per vertex: that sampling
  (normals, the 70 m knoll) is the next perf lead on the ground. The plain-vs-old cost of the baked version is not
  measured yet (the machine was loaded: baselines 48-58 ms against 34-41).
