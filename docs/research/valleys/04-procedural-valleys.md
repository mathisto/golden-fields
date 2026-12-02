# 04. Procedural meltwater valleys in an analytic height function

Scope: add one large meltwater valley (1-2 km wide, 80-100 m deep, flat floor with lakes, steep walls with side
coulees) to our analytic terrain height function, cheap per vertex, crisp at distance, with slope and aspect for
vegetation rules, and a road that crosses it. Tags: OPENED = we read the page this session; SNIPPET = search-result
text only; UNVERIFIED = our inference or memory, not checked against a source. Shadertoy code is CC BY-NC-SA, so we
take ideas only. Only four pages were actually opened (iq morenoise, smin, distance; a failed fetch of the
Genevaux paper), so most design claims below are UNVERIFIED and should be proven in the loop, not trusted.

## 1. Top findings

1. Distance to a sine-sum centerline does not need a segment search. Treat the valley as `f = x - xc(z)` and use
   iq's gradient estimate `d ~ f / |grad f| = (x - xc) / sqrt(1 + xc'^2)`. The estimate is the standard
   first-order one, accurate near the zero set and worse far from it. OPENED
   https://iquilezles.org/articles/distance/ (the formula is OPENED; applying it to `x - xc(z)` is UNVERIFIED).
2. The article says the estimate degrades far from the surface and that numeric gradients cost extra evaluations;
   with a closed-form `xc'` we get the gradient free. OPENED (same page). Keep `max |xc'|` under about 0.7 so the
   estimate stays honest (UNVERIFIED threshold).
3. Smooth min/max blends the valley into the base terrain without creases. iq lists quadratic, cubic, quartic,
   exponential and circular variants; the polynomial ones are "rigid" (do not distort the inputs away from the
   blend) and the exponential one distorts everywhere. OPENED https://iquilezles.org/articles/smin/. We use cubic
   for the rim and floor joins.
4. Analytic noise derivatives give normals and slope-aware erosion look with no finite differences. iq's
   derivative-fed fBm makes flat areas beside rough ones, and he notes slope-based vegetation as a use. He warns
   that derivatives break at discontinuities such as `abs`. OPENED https://iquilezles.org/articles/morenoise/.
   Page says nothing about filtering or LOD, which is our actual problem.
5. Génevaux et al. 2013 build the river network first, then interpolate terrain from the river profile. This is the
   right model for a single valley (centerline first, height from distance), and overkill for a network. We could
   not open the paper (the HAL mirror served a bot check). UNVERIFIED from memory.
   https://hal.science/hal-01262376
6. Far Cry 5 and Horizon Zero Dawn bake water and river data into world layers and use erosion flow maps, a
   separate water height layer (0.5 m) in Horizon, rather than carving rivers analytically at run time. SNIPPET
   https://www.guerrilla-games.com/media/News/Files/GDC2017_VanMuijden_GPUBasedProceduralPlacementInHorizonZeroDawn.pdf
   and https://www.gdcvault.com/play/1025557/Procedural-World-Generation-of-Far (members only). Our no-texture rule
   rules out baking, which is why we stay closed-form.
7. Far Cry 5 wanted sloped river water, so planar reflection was out. SNIPPET
   https://80.lv/articles/the-gdc-talk-water-rendering-in-far-cry-5. Our lakes are flat at a fixed level, so a sky
   mirror with Fresnel is enough and planar reflection is not needed. UNVERIFIED.
8. Shimmering at distance is a specular and normal-variance problem, not a mesh problem alone. Kaplanyan et al.
   filter the normal distribution using the pixel footprint; Unity-style practice adds geometric normal variance
   (from `ddx/ddy` of the normal) to roughness. SNIPPET
   https://research.nvidia.com/sites/default/files/pubs/2016-06_Filtering-Distributions-of/NDFFiltering.pdf and
   https://www.jcgt.org/published/0010/02/02/paper-lowres.pdf. Matters for water and wet shore, little for grass.
9. The rim cannot be crisp in geometry once vertex spacing exceeds the rim radius. Our fix is to split the signal:
   the mesh carries a footprint-filtered height, and the fragment shader re-evaluates the closed-form valley
   profile for normal and rim shading. UNVERIFIED (our design; the closed form is what makes it affordable).
10. Slope and aspect come from the gradient we already compute: slope `= atan(|g|)`, downslope direction
    `= -g/|g|`, northness `= dot(downslope, north)`. Standard calculus. UNVERIFIED as a vegetation rule, but
    cheap to try.
11. Side coulees as domain-repeated gullies (one hashed gully per cell along the valley axis, three cells searched)
    give a second-level distance field with bounded cost. UNVERIFIED, our design.
12. Roads: bend the terrain to the road near the crossing (cut and fill via a masked blend toward a design height),
    and put the crossing at a coulee mouth so the natural grade is gentle. UNVERIFIED.

## 2. Per topic

### 2.1 Centerline and sinuosity
- Closed form: `xc(z) = A1 sin(k1 z + p1) + A2 sin(k2 z + p2) + A3 sin(k3 z + p3)` with incommensurate wavelengths
  (for example 3.1 km, 1.4 km, 0.5 km; amplitudes 400 m, 120 m, 30 m). UNVERIFIED values. Three sines plus three
  cosines for `xc'`.
- A meltwater valley is "underfit": a wide, gently curving valley with a smaller stream meandering on its floor.
  Use two scales: the walls follow the low-frequency terms; the floor stream and lakes follow a separate small
  amplitude term. UNVERIFIED geomorphology from memory.
- Vary half-width along the valley: `W(z) = W0 (1 + 0.25 sin(kw z + pw))` so it pinches and bulges. A warp of `z`
  by low-frequency noise breaks the periodic look; use a smooth value noise so derivatives stay available.
- Red Blob Games' terrain-from-noise notes cover redistribution and island masks, not rivers; useful only for the
  "shape the noise with a curve" habit. UNVERIFIED, not opened: https://www.redblobgames.com/maps/terrain-from-noise/

### 2.2 Cross-section profile
- Let `u = |d|`. Floor: `u < W_floor`, height constant (plus a few meters of low noise so lakes can pool).
  Wall: from `W_floor` to `W_rim`, a smooth ramp (smoothstep or quintic) rising `D` meters; to get steep-but-natural
  walls use a power: `t = smoothstep(W_floor, W_rim, u); wall = D * t^p`, `p` about 0.6-0.8 for steep lower walls
  and a convex rim. UNVERIFIED.
- Terraces: add `0.15 D * fract-stepped(t)` smoothed, or a cheap sum of two `smoothstep` plateaus. Strata read as
  Saskatchewan-style benches. UNVERIFIED.
- Blend into the base height with cubic smooth max: `h = smax(base - D, base_with_valley, k)` style, or simpler,
  `h = base - D * (1 - wallProfile(u))` with the rim rounding done by a cubic smooth min of the profile against
  the plateau. iq's variants. OPENED (smin page).
- Wall roughness: iq-style derivative-fed fBm masked to the wall band (`t` in 0.05-0.95) with anisotropy (see 2.3).
  The mask must fade to zero at floor and rim so the rim stays crisp.

### 2.3 Side coulees
- Local frame: `s = u` (distance from valley axis, across the wall), `t = z` (along the valley). Coulee `i` sits in
  cell `i = floor(t / S)` with hashed `t0`, depth, width, and a slight sideways wander
  `tc(s) = t0 + warp(s)`.
- Gully distance `g = |t - tc(s)|`; cross-section is a V blended to a U near the floor
  (`width(s)` grows toward the floor, making a fan at the mouth). Subtract
  `depthC(s) * profile(g / width(s))` from the wall height.
- Search the nearest three cells (`i-1, i, i+1`) so jitter cannot clip a gully; this is the only "search" in the
  whole function and it is three hash lookups. Branching: a second, smaller level at `S/3` with half depth,
  fed with `s` offset, gives tributary gullies. UNVERIFIED but bounded.
- Cheap alternative: anisotropic ridged noise stretched along the downslope direction (low frequency along `s`,
  high along `t`) fed with iq's derivative trick, so gullies run straight down the wall. OPENED for the derivative
  trick (morenoise); anisotropic use UNVERIFIED.
- Merge with the valley using smooth min so coulees melt into the wall rather than cut it with a crease.

### 2.4 Cost on GPU
- Segment search (polyline distance) is O(segments) per vertex and discontinuous at Voronoi borders. A closed-form
  curve has none of that. UNVERIFIED but standard.
- Rough budget per vertex: 6 trig (centerline plus derivative), about 15 ALU for the profile, 3 coulee cells at
  about 20 ALU each, 3-4 octaves of wall noise with derivatives at about 40 ALU each octave. Order of 200-300 ALU
  per vertex. UNVERIFIED estimate; measure it with the bridge's frame-time numbers. Early-out: skip coulee and
  wall noise when `u > W_rim + margin` (outside the valley), which is most of the 6 km annulus.
- Branch on `u` uniformly per vertex; divergence is small because neighbors share the same region.

### 2.5 Anti-aliasing the rim and walls at distance
- Failure mode: log-radial spacing at 3-6 km is tens of meters; a 5-10 m rim radius falls between vertices, and
  with a camera-centered grid the rim crawls. UNVERIFIED but follows from the geometry.
- Plan A, band-limit the function: pass the local vertex spacing `dx` into the height function. Widen every
  transition to at least `2 dx` (`W_eff = max(W, 2 dx)`), and fade octaves and coulee depth whose wavelength is
  under `4 dx`. This is the same idea as analytic AA of an SDF edge by pixel footprint. UNVERIFIED.
- Plan B, split signals: mesh gets the filtered height; the fragment shader recomputes `d`, its gradient and the
  profile (closed form, a handful of sines) and uses them for normal, rim darkening and wall shading, with a
  footprint filter (`fwidth(d)`) on the rim line. Cost applies only to fragments inside the valley band, behind a
  branch. UNVERIFIED.
- Normals: analytic where we can, `grad h = profile'(u) * grad u` with `grad u = (1, -xc') / sqrt(1 + xc'^2) * sign(d)`
  plus noise derivatives. Finite differences, if used, must use `eps = max(dx, pixelFootprint)` so the shading
  does not carry detail the mesh does not. UNVERIFIED. iq says analytic is faster and more accurate than central
  differences. OPENED (morenoise).
- Residual shimmer on specular surfaces (water, wet shore): add geometric normal variance to roughness, floor it,
  cap it. SNIPPET (Kaplanyan; JCGT 2021; Unity-style notes above).
- Snap the camera-centered grid to multiples of `dx` per ring so vertices do not swim. UNVERIFIED; we likely
  already do this.

### 2.6 Lakes on the floor
- One fixed water level `L` a few meters above the floor mean. Floor height gets low-frequency noise of about
  +-2 m so some basins fall below `L`. Lakes then are `L - h > 0`, shoreline is the zero crossing. UNVERIFIED.
- Geometry: do not displace terrain vertices up to `L` (that flattens the bed and makes the shoreline follow the
  triangle edges). Draw water as a separate plane or as a shading branch in the terrain fragment that recomputes
  `h` (closed form, cheap) and shades water where `L > h`. Exact per-pixel shoreline. UNVERIFIED.
- Shading: depth `= L - h`; absorption `exp(-depth * k)` for color; shore band (0-0.5 m) wet and dark; Fresnel
  Schlick with `F0` about 0.02 mixing the sky function sampled at `reflect(view, up)`; ripple normals faded by
  distance. UNVERIFIED. No planar reflection or SSR needed (Far Cry 5 needed more only because its water was
  sloped; SNIPPET above).
- Vegetation: cattail and willow band at `0 < L - h < 0.5` and just above the shoreline; no grass under water.

### 2.7 Slope and aspect for vegetation
- `g = (h_x, h_z)` from the combined gradient (base terrain plus valley terms). `slope = atan(|g|)`;
  `down = -g / |g|` (guard `|g| < eps`); aspect angle `atan2(down.x, down.z)`; `northness = dot(down, N)` where
  `N` is the map's north direction.
- Rules to try: north-facing walls (cooler, moister) get shrub and aspen patches; south-facing walls dry grass and
  bare strips; coulee axes get shrubs; slope above about 35 degrees bare soil or scree; rim edge a thin band of
  dry grass. UNVERIFIED ecology from general knowledge.
- Compute slope and aspect in the vertex stage and pass them as varyings; recomputing in fragments only inside the
  valley band for crisp masks.

### 2.8 Roads across the valley
- Cut-and-fill in the height function: `h' = mix(h, roadH, m)`, `m = 1 - smoothstep(Wroad, Wroad + Wshoulder, dRoad)`
  where `dRoad` is distance to the road centerline and `roadH` is the design height there. Shoulder width grows
  with the cut or fill depth so side slopes stay near 1:2. UNVERIFIED.
- Design height across the valley: a grade-limited ramp. 90 m at 6 percent needs 1.5 km of road; so the road
  runs diagonally along a wall or down a coulee axis. Place the crossing at a coulee mouth; real prairie roads
  typically use coulees (UNVERIFIED). Closed form: `roadH(s) = clamp-smooth(plateauH - grade * (s - s0), floorH, plateauH)`.
- Alternative, drape the road: road mesh samples the height function and the road height is the low-pass of `h`
  along its length; no terrain change. Cheaper but lets the road follow the wall's steepness, which looks wrong at
  80-100 m depth. We recommend cut-and-fill for the crossing only and draping elsewhere. UNVERIFIED.
- CPU twin must apply the same `m` and `roadH`, or placed objects (poles, fences) sit in the air.

## 3. Recipe

Pseudocode (WGSL/TSL-style, f32):

```
// params: W0, Wfloor, D, Sg (coulee spacing), L (lake level), dx (local vertex spacing)
fn xc(z)  = sum_i A_i * sin(k_i*z + p_i);          fn xcp(z) = sum_i A_i*k_i*cos(k_i*z + p_i);
fn valley(p, dx) -> (h, grad):
  z  = p.y + lowNoise(p.y) ;  c = xc(z) ; cp = xcp(z)
  inv = 1/sqrt(1 + cp*cp)
  d  = (p.x - c) * inv ;  u = abs(d) ; gu = vec2(sign(d), -sign(d)*cp) * inv   // grad of u
  W  = W0*(1 + 0.25*sin(kw*z+pw)) ;  Wf = Wfloor*W/W0 ;  Wr = max(W, 2*dx)
  if u > Wr + 2*Wr: return (0, vec2(0))               // early-out, most of the world
  t  = smoothstep(Wf, Wr, u) ; dt = smoothstepDeriv(Wf, Wr, u)
  prof = pow(t, 0.7) ;  dprof = 0.7*pow(t,-0.3)*dt
  depth = D*(1 - prof)                                // floor = -D, rim = 0
  h  = -depth + floorNoise(p) * (1 - t)               // small bumps on the floor
  g  = D*dprof * gu
  if wall band and wavelength > 4*dx: add derivNoise(anisotropic) * mask(t)
  coulee: for j in -1..1: cell = floor(z/Sg)+j ; hash -> t0, depthC, width ;
          gdist = abs(z - (cellStart + t0 + warp(u))) ; dcut = depthC * vprofile(gdist/width(u)) * wallMask(t)
          h = smin_cubic(h, h - dcut, k) ; fold gradient
  return (h, g)
final h = base(p) + valley(p).h    // smooth min on base if base has relief; rim smoothed with cubic smin
```

- CPU and GPU twins: identical formulas and constants; sines evaluated in f64 on the CPU and f32 on the GPU differ
  by about 1e-4 relative, which at 5 km is half a meter in `xc`. Place objects from the CPU twin and accept
  sub-meter drift, or snap placement to the CPU height. WGSL `sin` accuracy for large arguments is
  implementation-defined; reduce the argument (`z mod period`) before the call. UNVERIFIED but worth a check.
  Hash functions must be integer-based and bit-identical on both sides.
- Cost: about 200-300 ALU per vertex inside the valley band, near zero outside after early-out. Adds an
  estimated 0.1-0.4 ms at our vertex count. UNVERIFIED; the bridge will say. Fragment branch for valley band
  adds roughly the same per covered pixel; measure at 5120x1440.
- AA: (1) `dx` into the function and `Wr = max(W, 2 dx)`; (2) fade octaves and coulee depth by wavelength vs
  `4 dx`; (3) recompute `d`, `u`, gradient in the fragment inside the band for normal and rim line with
  `fwidth` filtering; (4) specular variance term on water and wet shore; (5) snap ring grids.
- Lake: separate plane or fragment branch; `depth = L - h`; shore band, absorption, Schlick Fresnel against the
  existing sky function; ripple normals fade with distance.
- Outputs for vegetation: `h`, `slope`, `down` (vec2), `northness`, `u/W` (zone: floor, wall, rim, plateau),
  `coulee mask`, `lakeDepth`. Pack as a struct from the shared function; CPU twin returns the same.
- Road crossing: road centerline through a coulee mouth; `roadH(s)` grade-limited ramp from plateau to floor;
  blend `m` with a shoulder scaled by `|h - roadH|`; the road mesh uses `roadH` directly, so it never floats; a
  small bridge or causeway where the road meets a lake (floor road at `L + 0.5 m`).
- Try order (each step is a commit, each is shot-verifiable): centerline and profile; rim smoothing; wall noise;
  coulees; lake plane; fragment-side normals; vegetation masks; road.

## 4. Open questions

- What is the actual vertex spacing at 1, 3 and 6 km on the log-radial annulus? It sets `dx`, hence how much of the
  rim survives in geometry versus in the fragment path.
- Does the existing height function already carry a gradient, or do we need to add derivative returns everywhere?
  The recipe assumes yes.
- How does the road code define its centerline and height? The cut-and-fill blend needs `dRoad` and `roadH` in
  closed form, so a polyline road would need a different (segment-based) distance.
- Is a single straight-ish valley enough, or do we want the valley to bend out of the 6 km annulus? A bend changes
  the early-out region and the `xc'` bound.
- Do we want the stream on the floor visible as water (a narrow channel) as well as lakes? It would reuse the
  small-amplitude meander and the same water shading.
- Genevaux 2013 and the Far Cry 5 and Decima talks were not opened; if we ever need a river network (not just one
  valley), we should open the paper first.
