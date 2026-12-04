# Buildings research 02: procedural materials, and could the Tambako brick shader work on our chimney

Lane: how shaders could make our materials more realistic when there are no textures and the frame budget is 60 fps at
5120x1440. Prompted by Tambako's Shadertoy "Wall and chimney" (https://www.shadertoy.com/view/4dK3zc, CC BY-NC-SA 3.0:
we learn techniques and write our own code, never copy it) and, in an addendum, afl_ext's "Very fast procedural ocean"
(https://www.shadertoy.com/view/MdXyzX, MIT) for our lakes and sloughs. Written 2026-12-04.

Status tags as in `01-farm-buildings.md`: OPENED = we read the page or PDF text and the number or claim is on it.
SNIPPET = from a search summary only. UNVERIFIED = our inference, trade knowledge or memory, no source in hand.
OURS = our arithmetic. Estimates are labeled ESTIMATE; nothing here has been run, so nothing is measured.

Honest coverage notes:
- Both Shadertoy pages returned HTTP 403 to our fetcher. The Tambako shader is described from Matt's paste (in the lane
  brief), not read by us. For afl_ext we read a public MIT-licensed gist of the 2023 refresh of that shader (section 6),
  whose constants differ from Matt's description (DRAG_MULT 0.28 not 0.38, 40 normal iterations not 36, weight x0.82
  not x0.8). So Matt's version is an older or tweaked revision; the structure is the same.
- Not opened (403 or unreadable): Ben Golus on triplanar normals, Adobe's Substance Designer node pages (we have only
  search snippets), the Coastal Engineering Manual's fetch-growth equations (garbled), Cox and Munk (1954) itself,
  Filament's specular anti-aliasing section (it exists in the full doc; the fetch returned only the first 100k chars).

## 0. TL;DR

1. **Chimney: yes, the 2D half of Tambako's shader transfers and the 3D half does not.** Brick layout, per-brick color,
   wear and soot, mortar recess shading, and a bump from an analytic height all work in a rasterized fragment shader on
   the box we already draw, in roughly 60-90 lines of TSL. The raymarched SDF geometry, the per-pixel soft shadows and
   the blurred multi-sample reflections do not transfer (section 3). Our current chimney already does the layout, a
   per-brick tone and the fade; what is missing is the mortar recess (a bump and an occlusion term), richer tone, and
   weathering.
2. **The chimney is the wrong place to spend, and the right place to prove the pipeline.** It is 65 px wide at 30 m and
   13 px at 150 m (OURS). Bump relief (a 4 mm bevel) is under 1.3 px at 10 m and gone by ~25 m. The same four pieces
   (analytic pattern with box-filtered edges, analytic height gradient into a perturbed normal, an occlusion term from
   the pattern's own distance field, fade to the mean tone by footprint) are what lap siding, shingles and corrugated
   steel need, and those cover most of the pixels a house, barn or bin occupies.
3. **Bump from analytic height needs no tangent frame.** Mikkelsen's method (listing 3 of his paper) perturbs the
   normal from the gradient of a spatial height function; our procedurals have analytic gradients, so there is no
   derivative-quad blockiness (section 2.2). Our `shade(u, base, N, p)` takes any `N`, so this plugs straight in.
4. **Our fades already do the right thing for diffuse light** (they fade to the mean tone by fwidth). Toksvig-style
   roughness widening is only needed where we add glints: bins, flues, glass, and water (section 2.8).
5. **Water: afl_ext's wave sum would beat our two gradient-noise taps, but only the wave function, not the shader.**
   Take the exp(sin) waves with the drag trick, drop the raymarch and the finite-difference normals (our water is a flat
   plane and the waves are centimeters), aim the plane waves at our wind instead of at every angle, set amplitude and
   peak wavelength per pixel from a fetch-limited law with U10 from `windAt` and fetch from closed-form geometry, and
   keep every existing reflection path (section 6). ESTIMATE: ~300 shader instruction slots a pixel, small against the
   slough's mirror march.
6. **File, do not fix (section 7):** the shared `box` fragment shader in `farmyards.js` has 11 `shade()` calls, each
   multiplied by a mask rather than branched. UNVERIFIED whether the compiler prunes them. If it does not, every wall
   pixel pays for the chimney, door, trim and name-band lighting. Measure first.

## 1. Survey: techniques that fit a rasterized TSL pipeline

### 1.1 Analytic patterns with filtered edges

- Brick, block, lap siding, shingles and boards are all "cells in a rotated or sheared lattice plus a distance to the
  cell's edge". Running bond is `floor(course)` offsetting the along coordinate by half a unit per course (our chimney,
  `farmyards.js` ~line 361, does exactly this).
- Edges must be filtered. Quilez's article on filtering procedurals states the problem and the brute-force answer,
  supersampling the pixel's footprint with a sample count that grows with the footprint
  (OPENED, https://iquilezles.org/articles/filtering/). He rejects band-limiting a pattern by hand as "not convenient in
  terms of visual realism", hard to debug and a burden on the artist. That is a choice for a texture pipeline; in a
  fragment shader with one cheap pattern, supersampling per pixel is what we cannot afford.
- For patterns made of axis-aligned bands the box filter has a closed form. His checkerboard article integrates the
  square waves analytically and takes the difference of the integral at both ends of the footprint
  (`w = max(abs(ddx), abs(ddy)) + 0.01`, `i = (tri(uv + w) - tri(uv - w)) / w`; OPENED,
  https://iquilezles.org/articles/checkerfiltering/). The article does not say it, but a large footprint of such a filter
  converges to the pattern's average (UNVERIFIED, our reading of the formula; it is what the box average of a 50% pattern
  is). That is the property we need: fade to the mean, not to a flat color.
- What we already do, and keep: edge coverage `clamp(0.5 - d / footprint, 0, 1)` (a one-pixel-wide linear box filter on
  a distance) and amplitude fades by `fwidth` (`mortar` in the chimney, `lap`, `joint`, `board`, the bin rings). Those are
  band-limited patterns, which Quilez disfavors for textures and which are the practical choice for a procedural.
- The rule that makes a fade honest: replace the pattern by its **area average**, not by the base color. Chimney: the
  nominal US modular brick is 194 x 92 x 57 mm actual, 8 x 4 x 2 2/3 in nominal with a 3/8 in joint (OPENED,
  https://en.wikipedia.org/wiki/Brick). The mortar share of the face is 1 - (193.5 x 58.2) / (203 x 67.7) = 18% (OURS from
  those numbers); the mean tone is `mix(brickMean, mortar, 0.18)`, and our chimney's `+ 0.15` on the fade is close.

### 1.2 Normal perturbation from an analytic height (Mikkelsen)

- Mikkelsen, "Bump Mapping Unparametrized Surfaces on the GPU" (J. Graphics, GPU & Game Tools 15(1), 2010;
  OPENED, https://mmikk.github.io/papers3d/mm_sfgrad_bump.pdf): the perturbed normal is `normalize(|det| N - surfGrad)`, the
  surface gradient being the height's gradient projected on the tangent plane, and it equals Blinn's classic bump normal
  for a parametrized surface. It needs no tangent frame, only the interpolated normal and the height's derivatives.
- Listing 1 gets the height derivative from the screen (`ddx_fine(height)`, with `ddx(surf_pos)`); the paper notes the
  derivative is evaluated over 2 x 1 and 1 x 2 pixel groups, and says better results come from analytic or multi-tap
  derivatives. **Listing 3 takes the height's spatial gradient directly:**
  `surfGrad = grad - N * dot(N, grad); return normalize(N - surfGrad);` and the paper says the gradient "can be determined
  analytically which is the case for Perlin noise". Our procedurals (brick profile, lap bevel, rib sine) have analytic
  gradients, so we use listing 3 and get none of the quad blockiness. The surface-gradient formulation is also written up
  with the projection formula at https://zero-radiance.github.io/post/surface-gradient (OPENED; math only, no
  `dFdx` code there).
- In our renderer every material is `MeshBasicNodeMaterial` lit by `shade(u, base, N, p)` (`src/light.js`), so "bump"
  means: build a perturbed `N`, hand it to `shade`. There are no roughness or specular channels; glints are hand-made.
- Cost: the pattern's own distance field is already computed for the color, so the gradient is a handful of ALU ops
  (derivative of a smoothstep, a sign, a rotation to world). No extra noise taps.

### 1.3 Parallax and relief

- Parallax occlusion mapping traces the view ray through a height profile in 8-32 linear steps and interpolates the last
  two (Tatarchuk 2006, OPENED, https://www.advances.realtimerendering.com/s2006/Tatarchuk-POM.pdf; the LearnOpenGL write-up,
  OPENED, https://learnopengl.com/Advanced-Lighting/Parallax-Mapping, gives 8-32 layers by view angle, "quickly becomes too
  heavy" past that, and slight artifacts at steep angles). The silhouettes are wrong (Tatarchuk's own slide: "Silhouettes
  are not computed correctly"), and her answer to cost is an explicit LOD: from the mip level in the pixel shader, fade
  from full POM to plain normal mapping beyond a threshold and raise the sample count as the surface nears.
- For us the parallax shift of a 5 mm joint recess is at most ~5 mm x tan(view angle). One pixel is 3 mm at 10 m and 1.5 cm
  at 50 m (OURS, 57 px/deg from `01-farm-buildings.md` section 6). So parallax is a few pixels inside ~10 m and under
  one pixel past ~20 m: **skip POM**; a one-step "shift the pattern coordinate by the view vector times the recess" is
  the most we would take, and only inside ~10 m. Tatarchuk's LOD rule is the right shape if we ever do.

### 1.4 Per-element variation

One hash per cell (brick, board, tab, tie) seeded by the cell index, as our chimney (`bv`), shingles (`tone`) and doors
(`hd`) already do. Three upgrades worth the ALU: a palette (3 tones, not one range), a rare outlier (a dark hard-fired
brick or a replaced board), and a sub-element grain (gradient noise at 2-3 cm, faded when under ~2 px). Real brick color
comes from the clay and firing: iron gives red, lime gives yellow or white, and hotter firing goes dark red, purple, brown
(OPENED, https://en.wikipedia.org/wiki/Brick). Saskatchewan's own face brick was buff: the Claybank plant (1914-1989)
made "distinctive buff-coloured brick" for the Bessborough, Gravelbourg cathedral and others, its color from coal-fired
kilns (OPENED, https://esask.uregina.ca/entry/claybank_brick_plant.html; the color-from-kilns detail is from a search
snippet of the Wikipedia page, SNIPPET). The prairie farmhouse chimney is probably common red or orange brick, but a buff
or yellow variant is a documented local option; the house's `vCol` could pick between them. UNVERIFIED which dominates.

### 1.5 Weathering

- Substance Designer's approach, from the docs (SNIPPET: search summaries of Adobe's node pages, whose own pages
  returned 403): a **Dirt** mask is built from baked curvature and ambient occlusion so grime collects in occluded and
  sunken edges, with an amount, a contrast, a grunge control and a "remove from raised edges" control; a **Dripping Rust**
  mask makes flakes with leaks running down; wear masks use AO to keep damage out of occluded areas. The recipe, not the
  tooling, is what transfers: *dirt = (1 - occlusion) x noise; streaks = noise stretched along gravity, started at edges*.
- Procedural equivalents we can compute without bakes, every one a function of what the shader already knows (cell
  coordinates, height above the foot, the face's world normal, the world position):

| effect | recipe in our shader | known inputs |
|---|---|---|
| grime in joints and grooves | `(1 - face) x noise` and the pattern's own AO | the distance to the cell edge |
| streaks under sills and caps | gradient noise stretched 10:1 vertically, masked to the sill's or cap's width, fading down 0.5-1.5 m | window cell `wxG`, `up` |
| splash grime at the foot | `smoothstep(0.4, 0, up)` plus a noise-broken top edge (already built, `step(up, 0.4)`) | `up` |
| efflorescence | pale, fluffy, vertical-ish patches where water moves through brick or concrete (OPENED, https://en.wikipedia.org/wiki/Efflorescence: salts carried to the surface, a "white, fluffy deposit", mostly cosmetic) | low frequency noise, near the foot and under copings |
| soot or flue stain at a chimney top | dark brown gradient over the top 0.3-0.5 m, noisy, strongest on the downwind face. UNVERIFIED design | `vS.y - cUp`, `windVec` |
| sun fading by facing | paint chalks and fades first on the south and west sides (`01-farm-buildings.md` 1.3, UNVERIFIED there too); lighten and desaturate by `dot(N0.xz, sunAzimuth)` | world normal `N0` |
| rust | at cut edges, fasteners, laps and the lowest 0.5 m of steel walls (`01` 3.2, UNVERIFIED); orange-brown streaks from seams | seam phase, `up` |
| paint peel | threshold of noise, finer and more toward the foot (already built for the elevators and barns: `peel`) | existing |
| moss | minor in a dry climate (`01` 3.1: zinc strips; moss and lichen minor) | skip |

### 1.6 Procedural AO in mortar and grooves

Tambako's 5-tap SDF ambient occlusion exists because his scene is an SDF. Ours is a pattern with an exact 2D distance `d`
to the nearest edge. Occlusion of a groove of depth `r` and width `J` at distance `x` from its edge is a monotone function
of `x / J`; `ao = mix(0.6, 1, smoothstep(0, J * 0.6, -d))` costs one smoothstep and no taps. Fade it by the same
footprint factor as the pattern, and its average (about 0.9 over the face) goes into the mean tone so the wall does not
brighten as the joints dissolve. For a sun-facing self-shadow in the joint (a low sun throws the brick's top edge across
the joint), one extra evaluation of the height at the point shifted toward the sun is the usual cheap contact shadow.

### 1.7 Triplanar and biplanar for meshes without UVs

Triplanar blends three planar projections by normal; Quilez's biplanar mapping keeps only the two best-aligned axes and
the weights fall to zero where the dropped projection would take over, using two fetches instead of three
(OPENED, https://iquilezles.org/articles/biplanar/). **We have no use for either**: our kit meshes are unit boxes, prisms,
lathes and tubes, and every material already derives its coordinates from the box's local axes (`vG`, `vS`, `vNL`) or the
world position. Procedural patterns have no texture fetches to save. The only place a projection choice matters is the
box kit's wall coordinate (`along`, `up`), which is already a per-face planar projection.

### 1.8 Distance fade without shimmer

- **Pattern frequency**: fade each element by its own footprint (course height or period per pixel from `abs(dFdx) +
  abs(dFdy)`), and replace it by its area average (1.1). Where the elements are smaller than ~2 px the pattern is already
  unresolvable. The footprint is the unit: our distance table (`01` section 6) says a 14 cm shingle course is 1.5 px at
  300 m, a 12 cm lap 1.3 px, a 7.6 cm corrugation 0.8 px at 100 m... so most fine pattern work is gone past ~250 m and
  the mean tone does the job.
- **Normals and glints**: a normal map averaged by mipmapping shortens the vector; the shorter it is, the more the
  highlight should widen. Toksvig's factor scales the shininess exponent `s` by
  `ft = |Na| / (|Na| + s (1 - |Na|))` and the new highlight is `ft s`-wide (OPENED,
  https://developer.download.nvidia.com/whitepapers/2006/Mipmapping_Normal_Maps.pdf, Eq. 6 and 9, where `Na` is the average
  normal). LEAN mapping (Olano and Baker 2010) stores bump-normal distribution data linearly filterable so mip and
  anisotropic hardware average it, and it reproduces highlight bloom at a distance and turns ridges into anisotropic
  shading (OPENED, https://userpages.cs.umbc.edu/olano/papers/lean/). Frostbite clamps the roughness of analytic lights to
  0.045 to reduce specular aliasing (OPENED footnote, https://google.github.io/filament/Filament.md.html).
- For us these only matter where we add a glint. **Lambert is linear in the normal** (before the `max(., 0)` clamp), so for
  diffuse-only `shade()` averaging a bump's normals over a footprint gives the average diffuse and fading the bump
  amplitude by the footprint is enough. (That is our reasoning, UNVERIFIED against a source.) The ribbed steel (bins,
  quonsets, sheds), flues, windows and water have glints: there, replace the ad hoc three-tap average (`tap(eR)`, `sR`) by
  the variance of the slope the bump removes, and use it to widen the glint (water, section 6.6, is the model).
- Tatarchuk's POM LOD (1.3) is the same idea for height: blend from the relief effect to plain shading by the mip level.

## 2. How seen from where the goldens look

At 5120 px over 90 deg, 1 px = 3 mm at 10 m, 1.5 cm at 50 m, 3 cm at 100 m, 6 cm at 200 m, 12 cm at 400 m (OURS, 57 px/deg
from `01`; a narrower lens multiplies the pixel density). So the three scales that matter:

| detail | size | resolved to about |
|---|---|---|
| bump relief, brick bevel, mortar recess | 4-10 mm | 10-25 m |
| mortar joint line, nail line, lap shadow line | 10-20 mm | 30-60 m |
| brick or lap course, shingle exposure, rib | 7-14 cm | 120-250 m |
| shingle tab (33 cm), board width, window, trim | 0.15-1 m | 500 m - 2 km |
| mean tone, roof vs wall value, south vs north slope | whole face | 2 km |

Goldens at 50 m to 2 km therefore live in the bottom three rows: the pattern fading to its mean tone and the **tone
contrast between faces** (lit vs shaded, south vs north roof slope, wall vs roof) matter more than any bump. The bump work
pays at 10-50 m, which is where Matt looked at the chimney.

## 3. Chimney: could the Tambako approach work?

**What our chimney is** (`farmyards.js` ~355-372, the `chimney` box at ~660): a 0.6 x 1.2 x 0.6 m box from `top - 0.6`
up, metal -0.05 marks it brick. The fragment already has courses of 7.6 cm with 20 cm bricks offset half a brick per
course, a pale mortar (`0.14` of the course, `0.05` of the brick), one hash tone per brick (0.85-1.12), a mean-tone fade
when a course is under ~2 px, a concrete cap on the top 10 cm and a dark flue square on the top face. It lights the lot
with one `shade(u, ..., N, p)`.

**What transfers**

| Tambako feature | transfers? | how, and why |
|---|---|---|
| running bond with per-course offset | already there | `crs`, `brk` |
| per-brick depth jitter | partly | a per-brick hash can shift the face's height by 0-1.5 mm in the bump height; no geometry, but the normal and AO show it inside ~10 m |
| rounded-box bricks | as a height profile | a bevel of ~4 mm in the height function `h(d)`; the box stays flat |
| bump from texture channels | yes, analytic | replace his two texture channels with an analytic bevel plus a brick-grain noise gradient; apply by Mikkelsen listing 3 (1.2) |
| per-brick color from a hash between three tones | yes | a three-tone palette and a rare dark brick (1.4) |
| texture-driven dark patches (wear, soot) | yes | low-frequency gradient noise; soot as a height-based gradient at the crown; efflorescence streaks (1.5) |
| mortar colored from noise | yes | pale mortar with a +-10% noise, darker in the recess |
| 5-tap SDF ambient occlusion | yes, free | the pattern's own distance (1.6), no taps |
| soft shadows from the SDF | no | we have no scene SDF and no shadow rays in the fragment; the buildings' ground shadows are a separate draped-quad pass (`farmyards.js` ~536). One extra height tap toward the sun gives the brick's own contact shadow in the joint, the only shadow worth having here |
| Blinn specular per material | not for brick | brick is matte; our `shade` has no specular channel; the flue metal would use the existing steel path |
| blurred multi-sample reflections on the metal flue | partly | the steel code already has `env()`, `reflect`, `fres` and a three-tap blur of the environment; a galvanized rain cap would be a small tube kit (`auger`) plus the same path |
| the raymarched SDF wall (geometry) | no | the wall is not geometry on our side: silhouettes stay a straight box. Real brick relief at the silhouette is 5 mm on a 0.6 m chimney, under 2 px at 10 m. Not worth an impostor or a POM trace (1.3) |

**Why not literally**: Tambako raymarches because there is no mesh; every pixel pays for 5+ SDF evaluations of a brick
neighborhood. We have a mesh and a perfectly regular pattern, whose nearest brick is a closed-form function of two
coordinates. We keep his *look* (varied bricks, dirty recessed mortar, soot) and drop his *method*.

**One correction found in passing**: our course is 7.6 cm (3 in). The nominal US modular course is 2 2/3 in = 6.77 cm and
the brick is 20.3 cm long nominal (OPENED, Wikipedia Brick, above). Our 20 cm length and 14% / 5% joint shares match; the
height is 12% tall. Whether a prairie chimney used the modular size is UNVERIFIED (the Manitoba and Saskatchewan heritage
sources in `01` say "brick veneer" and "brick string courses" but give no dimensions). Switching to 6.77 cm is a one-number
change that puts one more course in 0.6 m.

### 3.1 TSL sketch against the current code

Replaces `farmyards.js` lines from `const crs` through `const brickC`; `cap`, `capC` and the final `shade` stay. It uses the
names already in scope: `cUp` (m up the box), `cAl` (m along the face), `vS`, `vG`, `vCol`, `N0`, `hash`, `gnoiseNode`,
`rot` (local to world), `shade`. This is a sketch, not code to paste; it has not been run.

```js
// brick layout in meters (US modular nominal; Wikipedia Brick). One cell is brick + half a joint on each side.
const COURSE = 0.0677, BRICK = 0.203, JOINT = 0.0095, RECESS = 0.005, BEVEL = 0.004;
const m = (a) => abs(dFdx(a)).add(abs(dFdy(a)));          // meters per pixel. OUTSIDE any If: WGSL wants
const px = m(cUp).add(m(cAl)).max(1e-4);                   // derivatives in uniform control flow
const crs = cUp.div(COURSE), row = floor(crs);
const brk = cAl.div(BRICK).add(row.mul(0.5)), cell = floor(brk);
const sx = brk.fract().sub(0.5), sy = crs.fract().sub(0.5);
// distance from the brick face's edge: negative on the brick, positive in the joint (box distance)
const ex = abs(sx).mul(BRICK).sub(BRICK / 2 - JOINT / 2), ey = abs(sy).mul(COURSE).sub(COURSE / 2 - JOINT / 2);
const d = max(ex, ey);
const face = clamp(d.negate().div(px).add(0.5), 0, 1);                  // box-filtered: 1 on the brick, 0 in the joint
const far = smoothstep(0.25, 0.5, px.div(COURSE));                      // course under ~2 px: use the mean tone

// height: 0 on the face, -RECESS in the joint, a smooth BEVEL between. Its gradient is analytic:
const t = clamp(d.negate().div(BEVEL), 0, 1);                           // 0 at the joint, 1 on the face
const dhdd = t.mul(float(1).sub(t)).mul(-6 * RECESS / BEVEL);           // dh/dd of -RECESS * (1 - smoothstep(t))
const gA = select(ex.greaterThan(ey), sign(sx), float(0)).mul(dhdd);    // d(d)/d(along) is +-1 on the end faces
const gU = select(ex.greaterThan(ey), float(0), sign(sy)).mul(dhdd);
const bumpOn = float(1).sub(smoothstep(0.002, 0.008, px));              // the bevel is gone past ~25 m
const xFace = abs(normalize(vNL).x).greaterThan(abs(normalize(vNL).z));
const g = rot(vec3(select(xFace, float(0), gA), gU, select(xFace, gA, float(0)))).mul(bumpOn);
const Nb = normalize(N0.sub(g.sub(N0.mul(dot(N0, g)))));                // Mikkelsen listing 3

// per-brick color: three tones, a rare hard-fired dark brick, grain, and per-brick tint
const hb = hash(uint(int(cell).mul(73).add(int(row).mul(1291)).add(500)));
const hb2 = hash(uint(int(cell).mul(131).add(int(row).mul(577)).add(9000)));
const dark = step(hb2, 0.05).mul(0.4);                                   // 5% much darker
const tone = mix(0.84, 1.14, hb).mul(float(1).sub(dark));
const tint = mix(vec3(1.06, 0.97, 0.9), vec3(0.95, 1.0, 1.04), hb2);
const grain = gnoiseNode(int(7191), vec2(cAl, cUp).mul(55)).mul(0.07).mul(float(1).sub(smoothstep(0.004, 0.012, px)));
let brickC = vCol.mul(tint).mul(tone.add(grain));
// weathering by height under the cap: soot at the crown, pale lime streaks under it
const topD = vS.y.sub(0.1).sub(cUp);                                     // m under the cap
const wz = gnoiseNode(int(7193), vec2(cAl.mul(3), cUp.mul(1.5))).mul(0.5).add(0.5);
brickC = mix(brickC, brickC.mul(0.35).add(vec3(0.02, 0.015, 0.01)), smoothstep(0.5, 0.0, topD).mul(wz).mul(0.6));
const eff = smoothstep(0.55, 0.8, gnoiseNode(int(7195), vec2(cAl.mul(9), cUp.mul(0.7))));
brickC = mix(brickC, vec3(0.7, 0.69, 0.65), eff.mul(0.22).mul(smoothstep(0.0, 0.5, topD)));
const mortarC = vec3(0.62, 0.6, 0.56).mul(float(1).sub(0.12).add(gnoiseNode(int(7197), vec2(cAl, cUp).mul(30)).mul(0.1)));
const aoJ = mix(float(1), smoothstep(0, JOINT * 0.6, d.negate()).mul(0.35).add(0.65), float(1).sub(far)); // joint and bevel
const nearC = mix(mortarC.mul(0.8), brickC.mul(aoJ), face);              // the mortar sits in the recess: darker
const meanC = mix(vCol.mul(0.98), mortarC, 0.18);                        // the area average, 18% mortar (1.1)
const brickLit = shade(u, mix(nearC, meanC, far), Nb, p);                // shade with the perturbed normal
```

Notes on the sketch:
- `col = mix(col, shade(u, mix(brickC, capC, ...), N, p), chim)` becomes `mix(brickLit, shade(u, capC, N, p), max(cap, step(0.5, N0.y)))`.
  The cap, with `N` and not `Nb`.
- Gradient sign and magnitude (`-6 R / w`) were derived by hand (derivative of `-R(1 - smoothstep(t))` with `t = -d / w`) and
  not run; check them once by drawing `Nb` as a color and comparing with a finite difference of `h`.
- Soot, efflorescence and sun fade are design choices (UNVERIFIED as to the real look of a prairie chimney); keep the amounts
  as knobs.
- A rain cap on the flue is a separate piece of geometry (a tube from the `auger` kit) and the existing steel branch.

### 3.2 Cost, ESTIMATE

Not measured. Instruction counts below are guesses at what the TSL emits (counts of ALU ops and noise taps), and the 5070 Ti
figure is from published peak throughput (UNVERIFIED), so read it as an order of magnitude.

- Per pixel: layout and distance ~40 ops, two hashes ~40, gradient and normal ~30, four noise taps (grain, soot, lime,
  mortar) at ~50 ops each ~200, the rest ~30: **roughly 350 instruction slots**, plus one `shade()` that the chimney already
  paid for.
- Pixels: a chimney's two visible 0.6 m faces cover about 140 kpx at 10 m (0.6/10 rad = 196 px wide, 1.2 m tall = 390 px),
  15 kpx at 30 m, 1.4 kpx at 100 m (OURS), against 7.4 Mpx. Even with ten houses in view the total is under 0.1 ms. The
  work is invisible next to the slough's mirror march (section 6.5).
- **The catch is where it runs.** Today `chim` is a mask multiplied into `col`, so every box pixel (house, shed and barn
  walls, a few million pixels) would run these 350 slots for nothing. Do not use `If` around it either: derivatives inside
  non-uniform control flow are invalid in WGSL, and the sketch computes `px` outside for that reason. The root-cause
  answer is a **separate kit kind** (`kit('chimney', box, 128)`, as `leg` and `auger` do) whose fragment is only this
  code; the chimney is then 3 ops in the box kit's vertex path and its own cheap fragment. Placing it is a one-line change
  in `chimney = (dx, dz, top) => at(...)`.

## 4. Ranking: which of our materials gain most

Ranked by (pixel area at the golden distances, 50 m to 2 km) x (how flat it looks now) x (how cheap). Based on reading the
code, not on looking at current shots; Matt should overrule on what he sees.

1. **Lap and board siding, houses, barns, elevators** (`farmyards.js` ~335-420). Largest wall area on every yard. Now: a
   lap darkening line every ~20 cm that `lap` fades, splash grime, a chalky mottle, per-wall peel and runoff on the
   elevators and barns. Missing: the one cue that reads as siding inside ~60 m, the **shadow line under every lap** (a
   bump from the lap profile, lit by a low sun), a per-board tone (hash, like our shingle tabs), sun-facing fade (south
   and west chalk first), streaks under sills, and the board gaps and nail lines on barns. Cheap: the pattern's 1-D
   distance and the lap profile's gradient, no taps. Fades to the mean by ~230 m (`01` section 6: 12 cm lap = 4 px at 100 m,
   0.4 px at 1 km).
2. **Asphalt roofs** (~460-510). The darkest, most readable mass, seen from above. Now: courses 14.3 cm, tabs, butt shadow,
   ridge cap, a mottle. Missing: **south vs north slope contrast** (a bleached, lighter south slope, black algae on the
   shaded north slope: `01` 3.1 UNVERIFIED), per-tab normal tilt so the sun glances off tabs differently, curled and
   missing tabs on old roofs. The slope's mean tone is the cue that survives to 1-2 km, so this is the one place a
   non-bump change (facing-based albedo) pays at distance.
3. **Gravel: yard drives, road shoulder, rail ballast** (`roadmesh.js` ~72-90, `rail.js` ballast, `farmyards.js` gravel).
   Large area seen at grazing angles near the camera, where shimmer is worst. Now: per-0.25 m speckle and a low-frequency
   gnoise tone. Missing: stone-scale speckle in two sizes with a hash tone per stone, a small bump for sparkle when lit
   from low, fade to the mean by footprint (this is the material most at risk of aliasing when improved). UNVERIFIED which
   gravel Matt's goldens put nearest.
4. **Galvanized and painted corrugated steel** (bins, quonsets, machine sheds, ~160-230). Already the most worked material
   (ribs, seams, ladders, a three-tap blurred mirror, a vertical sun streak). Remaining gain: replace the three-tap average
   with the Toksvig/LEAN-style variance widening (1.8) so the glint is stable at every range; rust and white rust at laps
   and the lowest ring (`01` 3.2 and 5, UNVERIFIED), drip streaks from the eave seams, sun-fade of red and tan paints.
5. **Brick chimney** (section 3). Tiny area, big at 10-30 m, and the template for the pipeline above.
6. **Concrete: steps, foundation, caps, pads.** Small area. A little hairline noise, a stain below sills and downspouts,
   efflorescence at the foot. Cheap, little gain.
7. **Rail ties** (`rail.js` ~70-80). Now an exactly regular band mask with a 0.46 average once sub-pixel. Missing: **a hash
   tone per tie**, a few darker or cracked ones, tie plates. One hash per `floor(s)`. Cheap; foreshortened to under a pixel
   past ~150 m, so near-camera only.
8. **Fence posts and wood** (`roadside.js` ~83). Weathered gray with a darker foot. Missing: grain streaks along the post,
   checks. Tiny, with alpha-to-coverage already doing its work; low gain.
9. **Aspen bark** (`trees.js`). Pale bark with dark lenticels is already the L0 trunk concept (`trees.js` line 3).
   Chevron scars and black bands would show inside ~20 m on a thin trunk. Lowest.
10. **Glass and doors**: already curtained, painted and cased (`farmyards.js` ~410). Left alone.

## 5. Recommended sequence (our estimate of ordering, no time estimate)

1. Make the chimney a kit kind and write the brick fragment as in 3.1. Look at it at 5, 10, 30 and 100 m, with `Nb` shown
   as a color once. This proves the pipeline.
2. If the pipeline holds, lift three helpers into one small module (name it when the second user exists): the box-filtered
   edge coverage, the listing-3 perturbation `bumpN(N, gradWorld)`, and the footprint fade. Then siding (rank 1), the roof's
   facing-based albedo (rank 2), and ribs' glint variance (rank 4).
3. Water (section 6) is independent of all of it and uses the same footprint idea.

## 6. Water: afl_ext's ocean for our lake and sloughs

### 6.1 What the shader does (the 2023 refresh, MIT, "afl_ext 2017-2023")

OPENED, https://gist.github.com/rngtm/c91cfd99a70062ee5732b6078b4488ba (the gist's header: "Original :
https://www.shadertoy.com/view/MdXyzX, afl_ext 2017-2023, MIT License"). An older revision (sines to the fifth power,
a 16 + 6-step jittered march) is quoted in https://talk.codea.io/t/ocean-shaders-from-shader-toy/12962 (OPENED; license
not stated there).

- `wavedx(position, direction, frequency, time)`: `x = dot(direction, position) * frequency + time; wave = exp(sin(x) - 1);
  dx = wave * cos(x); return (wave, -dx)`. The profile peaks at 1 on the crest and falls to e^-2 = 0.14 in the trough:
  sharp crests, broad troughs.
- `getwaves`: sums `iterations` octaves. Direction of octave `i` is `(sin(iter), cos(iter))` with `iter += 1232.4`
  (every octave a different, evenly scattered angle over the **whole circle**). Each octave drags the position by
  `p * res.y * weight * DRAG_MULT` before the next (smaller waves ride on the larger ones' slopes, which makes the sum
  look chaotic rather than regular). Per octave: `weight *= 0.82`, `frequency *= 1.18`, `timeMultiplier *= 1.07`; the
  result is the weighted mean.
- Surface: a 64-step height march between two planes (12 octaves per height), then the normal by **three** height
  evaluations of 40 octaves each (finite differences), flattened toward up with distance by
  `mix(N, up, 0.8 * min(1, sqrt(dist * 0.01) * 1.1))`, Schlick Fresnel with F0 0.04, `R.y = abs(R.y)`, a cheap atmosphere for
  the reflection, a dark "chocolate" scattering term scaled by depth, and a distance fog.

### 6.2 What we do now (read from `lakes.js` and `slough.js`)

- **Lake** (`lakes.js` ~51-100): `fade = 1 - smoothstep(60, 400, dist)`; two gradient-noise slopes (`gnoiseNode`, scale 3.1 m
  drifting at 0.3 m/s in x and 1.3 m drifting at 0.4 m/s in z), `Nw = normalize(r1 * 0.05 * fade, 1, r2 * 0.05 * fade)`;
  Schlick F0 0.02; the sky from `u.atmo.skyRadiance` and `u.clouds.reflect`; a `pow(., 300) * 25` sun glint; a planar
  reflector (half resolution, layer 1) read at `screenUV.flipX()` nudged by `(r1 * -0.0015, r2 * 0.006) * fade`, four taps one
  mirror texel apart that give coverage; aerial perspective. The wave function is **isotropic**: no direction, no
  crest lines, no dependence on wind except through `windTravel`.
- **Slough** (`slough.js` ~257-335): same shading; the ripples are two noise taps (2.3 m and 0.9 m) drifting at 5% of
  `windTravel`, amplitude `clamp(windNow / 5, 0, 1) * 0.05` times a cat's-paw patch mask (`paw`, a 22 m noise advected at 0.8
  of the wind's travel) times a "lee" mask (two probes 4 m and 12 m upwind, calm in the lee of the reed belt), faded 40-300
  m. The mirror march (24 coarse + 16 fine + 4 halving steps against the reed belt's own height profile, then a
  `viewportSharedTexture` lookup) uses the **flat** reflection `Rv0`, and the ripples only nudge the final lookup by
  `(r1 * -0.03, r2 * 0.12) * amp`.

### 6.3 Would its wave normals beat ours?

Yes in four ways, with what we would keep from ours:
1. **Structure.** Plane-wave sums with a drag step give crest lines and sharp crests with variation along them, where two
   isotropic noise taps give blobs. Wavelengths are tied to a spectrum, not to two arbitrary scales (3.1 m and 1.3 m).
2. **Slope magnitude, with the caveats of an unverified estimate.** With a fetch-limited law (6.4; its coefficients are
   UNVERIFIED, from memory, we could not open a source) a 7.5 m/s wind (our default: `windSpeed` 3 m/s at the canopy top x
   `windU10Ratio` 2.5, `state.js`) over the valley's ~1.1 km crosswind fetch gives Hs ~0.15 m and a peak wavelength ~3 m,
   an rms slope near 0.075; over a 100 m slough fetch Hs ~0.04 m, lambda ~0.5 m, rms slope ~0.12 (all OURS). Our noise
   gives about 0.015-0.02 rms (`0.05` times a noise of standard deviation 0.304 per `wind.js`). So our ripples are probably
   4-6x too flat to match a wind sea, ESTIMATE; the capillary scale (cat's paws) may be what we are matching, which are
   weaker. Cox and Munk's sun-glitter study found the mean-square slope of the open sea grows linearly with wind and
   reaches (tan 16 deg)^2 at 14 m/s (SNIPPET, https://data-ww3.ifremer.fr/BIB/Cox_Munk_JOSA1954.pdf; the PDF fetch returned HTML);
   that is an ocean with all scales, an upper bound for a pond.
3. **Time.** Our drift is 5% of the wind's travel (a few tenths of a meter per second) and the same for both taps. Gravity
   waves of 1.3-3 m wavelength travel at 1.4-2.2 m/s (c = sqrt(g lambda / 2 pi), about 1.25 sqrt(lambda); OPENED,
   https://en.wikipedia.org/wiki/Wind_wave), so our ripples crawl ~5x too slowly as a frozen pattern. Plane waves with
   `omega = sqrt(g k)` move at the right speed.
4. **The glitter path.** With a low sun (the golden hour) the reflection of a wavy surface is a broad, spangled path
   along the sun's azimuth, from the spread of slopes. Our single `pow(., 300)` glint on a near-flat normal is a thin
   line. This is the biggest visible change and it needs the slope magnitudes of (2).

What does not carry over: the **raymarch** (a 64-step heightfield march between two planes finds where the ray meets a
1 m-deep wave volume; our wave heights are centimeters and the parallax is under a pixel), the **finite-difference
normals** (three height evaluations; the derivative is already in `wavedx`), the **all-direction wave spread**
(wind-driven water has waves within a spread of the wind: the GPU Gems chapter says "start from a constant vector roughly
aligned with the wind" and use directional waves for open water, circular only for pools, OPENED,
https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models),
and the **distance flatten** (a global 0.8 blend to up after ~100 m; it discards the slope variance the glint needs, 6.6).

### 6.4 Tying amplitude, wavelength and direction to the wind and the fetch

Principle (README decision 2, fields not agents): the water reads the one wind and the geometry; nothing tells it a number.

- **U10 at the pixel.** `windAt(u, p.xz, { h: 10, bands: 2 })` returns `.speed` already shaped by the profile (`windU10Ratio`)
  and the 400 m and 80 m gust bands advected with the air (`wind.js` ~101-134). Using it as the local wind gives cat's-paw
  patches, advected at the gust speed, for free from the same field the canola reads. It replaces our own `paw` noise
  (22 m, advected at 0.8 of the travel). Cost: two noise taps and the log profile, on par with `paw`.
- **Direction.** Octave `i` heads at `windAngle + a_i`, with `a_i` constants spread over about +-50 deg (UNVERIFIED design;
  the GPU Gems chapter gives the principle, not the number). The unit vector `u.windVec` and its perpendicular give
  `dir_i = windVec * cos(a_i) + perp * sin(a_i)`: two FMAs, no per-pixel trig.
- **Fetch, closed form per pixel** (no marching):
  - **Slough.** The shader already has `local(q)` mapping a point to the ellipse frame in which the open water is a circle
    of radius `R = vRR * edge`: with `q = local(p)` and the wind `w` taken into that frame, the upwind distance to the
    shore is the positive root of `|q - t w|^2 = R^2`: `t = (q.w + sqrt((q.w)^2 - |w|^2 (|q|^2 - R^2))) / |w|^2` (`w`
    scaled with `1/vAsp` on the first axis). About 20 ALU. It replaces the two lee probes (`dUp4`, `dUp12`), which are a
    crude 4 m / 12 m fetch; the reed belt's width is taken off `R`. A 100 m pond then has F from 0 at its upwind edge to
    ~100 m at its downwind edge: calm to ruffled, by the law, not by a mask.
  - **Lake.** The valley strip is `zc(x) +- half` wide (`half = valleyFloor / 2 + 90`, ~490 m each side at the default
    800 m floor, so ~980 m wide; `lakes.js` comment says the real chain is 1.6-1.7 km). Wind `(wx, wz)` blowing toward `+z`:
    upwind shore at `zc - half`, so `F = (p.z - (zc - half)) / wz`, capped at the strip's length (5-16 km: `lakes.js`
    comment, lane 1). Same with the sign flipped for `-z`. The default wind (30 deg, mostly across) gives ~1 km.
- **Spectrum from (U, F).** The fetch-limited growth laws, from memory and **UNVERIFIED** (the Coastal Engineering Manual
  page we reached was garbled, https://coastalengineeringmanual.tpub.com/Part-II-Chap2/Part-II-Chap20049.htm; the
  Wikipedia "Wind wave" page gives the JONSWAP spectrum and the fully-developed table but no Hs(F) law, OPENED, and the
  "Fetch" page gives no formula, OPENED): `g Hs / U^2 = 0.0016 (g F / U^2)^(1/2)`, `g Tp / U = 0.286 (g F / U^2)^(1/3)`,
  `lambda_p = g Tp^2 / (2 pi)`. Worked, OURS: U 7.5 m/s, F 1.1 km: Hs 0.15 m, Tp 1.4 s, lambda 3.2 m; F 100 m: Hs 0.04 m,
  Tp 0.57 s, lambda 0.5 m; U 5 m/s, F 1.6 km: Hs 0.10 m, lambda 2.4 m (checks against the 3.1 m scale we picked by eye).
  Wikipedia's table is the sanity check at the far end: 19 km/h (5.3 m/s) over 19 km for 2 h gives 0.27 m and 3.0 s
  (OPENED, https://en.wikipedia.org/wiki/Wind_wave).
- **Octave amplitudes.** Make each octave carry equal slope between `lambda_p` and a capillary cutoff, so the total slope
  variance is a single knob calibrated to Hs and `lambda_p` and checked against the Cox-Munk bound (a design choice
  standing on the saturation-range idea, UNVERIFIED, no source opened): `a_i k_i = s`, `s^2 = sigma_slope^2 / N`. Octaves with
  `lambda_i > lambda_p` get zero (a smoothstep). Octave ratio of ~1.35, not afl_ext's 1.18 (12 octaves of 1.18 span a
  factor 7; 12 of 1.35 span 37, about 3 m to 8 cm).
- **Dispersion.** `omega_i = sqrt(g k_i)` for gravity waves, which is exact to a few percent above ~5 cm; below ~1.7 cm the
  surface tension term takes over (gravity-capillary: `omega^2 = g k + (sigma / rho) k^3`, with a minimum phase speed of
  0.23 m/s at 1.7 cm; OPENED, https://en.wikipedia.org/wiki/Capillary_wave). We never resolve under 5 cm, so gravity only.
- **Not modeled**: duration limit (wind.js pulses the mean wind by 8-12% over 90 s to 20 min; instant response is fine),
  depth limit (a shallow slough caps the waves; UNVERIFIED how much), swell, wave breaking (whitecaps only past ~U10 of 5-6
  m/s over open fetches, UNVERIFIED).

### 6.5 Per-pixel cost at 5120x1440, ESTIMATE

Not measured; instruction counts guessed, GPU throughput from published peaks (UNVERIFIED).

- **Wave sum with analytic slope, one pass, ~12 octaves**: per octave `sin`, `exp`, `cos` (3 transcendental ops, a quarter
  rate on most GPUs) plus ~12 ALU for the phase, drag and accumulation: 12 x (12 + 12) ~ **300 issue slots** a pixel. The
  gradient is `sum amp_i * k_i * dir_i * wave_dx_i` along the way, ignoring the drag's Jacobian (second-order but not
  small, ~0.3 of the term; check it once against a finite difference; if it matters, keep afl_ext's three-pass finite
  difference at 3x the cost, ~900 slots).
- **Octaves cut by the footprint**: drop an octave when `lambda_i` is under ~4 pixel footprints, with `fwidth(p.xz)` giving
  the footprint on the water plane directly (it includes the grazing stretch). At 100 m a pixel is 3 cm (~10 cm along the
  view at a grazing angle), so only lambda over ~0.4 m octaves survive: ~5 of 12. By 400 m ~2. A shared-footprint `Break`
  in a static `Loop` is coherent across a tile.
- **Pixels**: a lake in the lower third of a 5120x1440 frame is ~2.5 Mpx (OURS); a slough a few hundred kpx.
- 2.5 Mpx x 300 slots = 0.75 G slots, well under 1 ms on a 5070 Ti even at an unlucky 30% of peak (ESTIMATE). The
  slough's mirror march (24 + 16 + 4 loop iterations, each with `atan`, an edge noise and a clump noise, a few hundred ALU
  each, 4,000+ slots) and the lake's reflector pass (~3 ms on hopper per its own comment) are the real water costs; the
  waves are noise beside them.
- **Precision, a trap**: `x = k * dot(dir, p) + phase` with `p` up to 1e4-1e5 m and `k` up to 2 pi / 0.08 m = 80 puts `x`
  at 1e6-1e7, where `float32` has a spacing of 0.06-1.0 radians. The waves would visibly swim. The same for `omega * t` over
  a long session. Fix: compute each octave's phase offset on the CPU in doubles once a frame,
  `phi_i = (k_i dir_i . camera - omega_i t) mod 2 pi`, upload as a small uniform array, and run the shader on the
  camera-relative `p - cameraPosition`. The drag shifts are relative too, so the field stays one consistent world field
  (fields not agents), shared by every pond and the lake.

### 6.6 Distance fade, and keeping the glint

- Replace the global `fade = 1 - smoothstep(60, 400, dist)` with the footprint octave cut above (each octave fades over
  `lambda_i` = 2-4 footprints).
- **Do not flatten the normal; widen the glint with the removed variance.** The slope variance of the dropped octaves is
  known analytically (`sum (a_i k_i)^2 / 2` for plane waves of amplitude `a_i`). Add it into the sun-glint's width: with the
  glint written as a Blinn lobe of exponent `s` (ours, `pow(., 300)`), the Toksvig scaling (6.1, Eq. 6) gives
  `s' = s / (1 + s sigma_removed^2)`; `sigma_removed^2` here plays the role of the (1 - |Na|) shortening. UNVERIFIED that
  the Blinn/Toksvig mapping holds at the grazing angles of a lake; the check is to render the glitter path at 100 and 400 m
  and see that its brightness integrates to about the same (energy-conserving). afl_ext's `mix(N, up, ...)` fade would take
  the glitter path to a thin line at distance, exactly the cue we want.
- The sky term already comes from `u.atmo.skyRadiance(Rn)` with `Rn = (Rv.x, max(Rv.y, 0.01), Rv.z)`; with slopes of 0.1-0.25
  some facets reflect below the horizon at grazing views. Keep our clamp (afl_ext flips with `abs`); both are
  approximations, and a mean-slope-aware weight is the upgrade (UNVERIFIED).

### 6.7 Keeping the existing reflections

- **Lake planar reflector.** Unchanged. Replace `r1` and `r2` in `ruv` by the slope components in view-aligned axes: the
  slope along the view azimuth `sA = dot(slope.xz, normalize(V.xz))` and across `sC`, giving
  `ruv = screenUV.flipX() + vec2(sC * kC, sA * kA) * fadeOrFootprint` with `kA = 4 kC`, the same 4:1 as `(-0.0015, 0.006)`
  today (the comment there: a reflection stretches up and down far more than sideways at a grazing angle, and a sideways
  nudge as wide as the trestle's leg spacing scrambled its legs). Clamp the nudge to the existing magnitude (~0.006) so
  trestle legs and the four-tap coverage keep working; with real slopes of 0.1 an unclamped nudge would not.
- **Slough mirror march.** Unchanged: it marches the flat reflection `Rv0` against the reed belt's height profile and
  reads the frame copy at the hit; only the last UV nudge (`r1 * -0.03, r2 * 0.12`, times `amp`) takes the new slope
  through the same view-aligned decomposition and a clamp. The march does not see the waves, which is right: a wave of
  0.04 m on a 100 m pond moves the reed's reflection by pixels, not meters.
- **Sky and clouds, aerial perspective, `displayKnee`, the body color**: unchanged; they take the perturbed `Nw` as today.
- The `lakeReflect` and `sloughMirror` switches keep working.

### 6.8 Verdict on water

Worth doing, in this order: (1) a small wave module shared by lake and slough (the one world field, per-octave constants in
JS, CPU phases, analytic slope); (2) the fetch and U10 inputs; (3) the footprint octave cut and the glint widening; (4) tune
the rms slope against a photo of a prairie slough in a breeze (the `reference/drive/` photos are the check; nothing here may
be published). License: MIT allows reuse with the notice, but we would write our own (analytic slope, wind-directed,
physical spectrum), and the waves are a two-line idea (`exp(sin(x) - 1)` with a drag step), so carry the credit in a
comment. Not a Tambako-style raymarch: the water's geometry is flat.

## 7. Findings to file

1. **The box kit's fragment has 11 `shade()` calls** (door, casing, knob, chimney, trim, corner boards, elevator band,
   barn loft, ...), each blended into `col` by a mask, in one shader shared by every wall. `shade()` does a cloud-shadow
   lookup and an aerial lookup each. Whether the shader compiler removes the work where the mask is 0 is **UNVERIFIED**;
   a mask multiply gives it no reason to. The root fix is one `shade()` on a blended albedo and normal, or branching by kit
   or by wall class (with derivatives hoisted out of the branches). Measure on the 5070 Ti, a frame filled with a house wall,
   before and after. Not done here (research lane, no code edits).
2. **The chimney course (7.6 cm) is 12% taller than the nominal US modular course (6.77 cm)** (section 3). One number.
3. **Lake and slough ripple amplitude and drift look low and slow** against the fetch-limited estimate (6.3); the estimate's
   coefficients are unverified. To be checked against a reference photo before changing anything.
4. **Open items for later research**: a source for fetch-limited growth (open CEM Part II chapter 2, Eq. II-2-36, or Young
   and Verhagen 1996 in a browser); Ben Golus on triplanar normals and Adobe's Designer node pages (403 here); the
   Shadertoy pages (403 here) for Tambako's and afl_ext's exact current code; a measured photo of a prairie chimney (brick
   color, soot, size) from `reference/drive/` or a heritage source.
