# Birds as a pure function of time: flock rendering research

Scope: hawks, swallows and blackbird flocks in three.js WebGPU + TSL, no textures or models, no per-frame state.
Tags: `rendering` `flocking` `procedural-animation` `LOD` `budget`.
Claim tags: OPENED = we read the page this session; SNIPPET = known from a search-result-level summary or memory of a
specific passage; UNVERIFIED = recalled from general knowledge, not checked. Honest status: this lane had no live web
access, so **nothing here is OPENED**. Every URL is where we expect the source to live; open it before relying on it.
Shadertoy code is CC BY-NC-SA, so we take ideas only and write our own.

## 1. Top findings

1. Do not port a boids simulation. Boids (Reynolds 1987) are stateful by definition; our frame must be f(seed, t).
   The three.js example `webgpu_compute_birds` is exactly the stateful design we reject.
   https://red3d.com/cwr/boids/ , https://threejs.org/examples/ (webgpu_compute_birds) (UNVERIFIED)
2. Real murmurations are governed by topological interaction (about 7 neighbors) and show scale-free correlation, so
   waves propagate across the flock. We can fake the visible effect (density waves and turning waves) with time-delayed
   copies of one path, no neighbors needed. Ballerini et al., PNAS 2008; Cavagna et al., PNAS 2010. (UNVERIFIED)
   https://www.pnas.org/doi/10.1073/pnas.0711437105
3. Time-delay trick: bird i at time t follows the leader path evaluated at `t - delay_i`, where delay grows with the
   bird's distance from the flock front along the heading. A turn then sweeps through the flock as a wave, which is
   the single most "murmuration" thing for the least math. Our own derivation; the idea matches Reynolds' follow-leader
   behavior. (UNVERIFIED)
4. Leader path = closed form: sum of 2-3 incommensurate sines per axis (Lissajous-like) plus a slow drift. Curvature is
   bounded by construction, so heading and bank come from analytic derivatives, with no finite differences needed.
   (UNVERIFIED; standard practice, e.g. Shadertoy "camera on a rail" idioms.)
5. Members = leader frame + offset, where offset is a per-bird seeded point in a flock-shaped volume that is itself
   deformed by a slow time-varying warp (low-frequency curl or domain-warped noise in the moving frame). This gives
   shape-shifting without state. Domain warping: https://iquilezles.org/articles/warp/ (UNVERIFIED)
6. At 1 to 2 km a bird is under about 2 px, so detail is wasted. Render far birds as sub-pixel-safe points or 1-2 px
   quads with a coverage-scaled alpha (fade by true projected size, not by popping). Same discipline as distant-grass
   and star rendering. (UNVERIFIED)
7. Wing animation at flock scale is a vertex-shader job: a bird is a 2 to 4 triangle "bow tie" (body + two wing
   triangles) with the wing tips displaced by sin(phase). One draw call per species via instancing. three.js
   InstancedMesh and TSL `instanceIndex` cover this. https://threejs.org/docs/#api/en/objects/InstancedMesh (UNVERIFIED)
8. Flap-glide: real small birds (swallows, finches, blackbirds) bound or flap in bursts with glides. A gated sine
   (`flap = sin(phase) * smoothstep(gate)` with a slow per-bird square-ish gate) reads as bird; continuous sine reads
   as butterfly. Bird biomechanics: Pennycuick, "Modelling the Flying Bird" (UNVERIFIED).
9. Hawks soak up thermals: circle radius about 30 to 120 m, bank 15 to 30 degrees, airspeed about 10 to 12 m/s, a slow
   climb. Circles are a closed form `(R cos wt, R sin wt)` plus a drifting center. Bank angle = atan(v^2/(g R)), which
   at 11 m/s and R 50 m is about 14 degrees; tighter circles give bigger bank. (Physics is exact; ranges UNVERIFIED.)
10. Camera-relative spawning in a world-anchored grid: tile space into cells (say 200 m), hash cell ids to decide if a
    flock lives there, and compute only cells near the camera. The same cell always yields the same flock, so birds
    persist as the camera moves. Standard in procedural grass and cloud systems. (UNVERIFIED; our design.)
11. Cost: 1000 birds x 4 triangles is 4k triangles, trivial for vertex work. The real cost is overdraw and sub-pixel
    triangles raster inefficiency (quad shading of 2x2). Expect well under 0.3 ms on a 5070 Ti; see section 2.5.
    (UNVERIFIED estimate; measure with `mcp__fields__metrics`.)
12. Game references worth opening for craft, not code: Journey's sand talk (GDC 2013, John Edwards) for stylized
    "dark shape against light sky" restraint; Ghost of Tsushima's wind talk (GDC 2021, Sucker Punch) for driving
    secondary motion (including birds and grass) from one shared wind field; Red Dead Redemption 2 and Horizon wildlife
    use authored animation, so they are weak guides for us. (All UNVERIFIED; check titles before citing.)

## 2. Per topic

### 2.1 Closed-form flock motion

Leader. `L(t) = C0 + V*t + A1*sin(w1 t + p1) + A2*sin(w2 t + p2)` per axis, with periods of 20 to 90 s, incommensurate
(use irrational ratios) so it never visibly loops. Ground avoidance: keep y = y0 + A*sin(...) with A < y0 - clearance;
for terrain, clamp `y >= terrainHeight(x,z) + clearance` using the same height function the ground uses, and smooth the
clamp with a soft max so birds do not kink. Heading = normalize(dL/dt), bank = proportional to the lateral
acceleration (cross of heading and dheading/dt), both analytic.

Member i. `P_i(t) = L(t - d_i) + R(heading(t - d_i)) * (o_i + w_i(t))`. Parts:
- `o_i`: seeded offset in an ellipsoid, denser toward the center (cube-root-free, so use `r = u^0.6`).
- `d_i`: delay. Take `d_i = k * dot(o_i, headingAtT)` clamped, k about 0.05 to 0.15 s per meter, so a turn at the
  front reaches the tail about 1 to 3 s later. This is the "wave".
- `w_i(t)`: small curl-like wobble, `amp * (sin(a t + phase_i), sin(b t + phase_i'), sin(c t + ...))`, amp 0.3 to 2 m.
- Waves of density: modulate the offset scale with a traveling wave `1 + e*sin(k*dot(o_i,front) - s*t)`, e about 0.3.
  Dark/light bands moving through a flock are the visible signature of starling murmurations (UNVERIFIED observation;
  see the Reynolds and Ballerini sources above, and Cavagna's STARFLAG data pages).
- Flock-shape morph: blend between two or three precomputed offset distributions (sphere, sheet, rope) by a slow
  noise; because offsets are functions of the seed this stays stateless.

Why not curl noise per bird: it works (Bridson, "Curl-noise for procedural fluid flow", SIGGRAPH 2007, UNVERIFIED), but a
curl field integrated over time is a path, which needs state. Using noise as a bounded displacement rather than a
velocity avoids integration entirely.

### 2.2 Wing animation and silhouette

Geometry: 4 triangles in local space, body (a thin diamond) plus two wings each a quad split in two (inner and outer
triangles; hinge at the wing root and a second joint at mid wing). Wing angle `theta = A * sin(phase)` for the inner
and `theta * 1.4` delayed by 0.15 cycles for the outer, which gives the whipping stroke. Downstroke slightly longer
than upstroke: `phase' = phase + 0.2*sin(phase)`.
Rates (UNVERIFIED, order of magnitude): blackbird 10 to 13 Hz in flapping bursts, swallow 8 to 10 Hz with glides,
starling about 10 Hz, hawk 3 to 4 Hz when flapping and 0 when soaring. Phase `= 2*pi*(f*t + hash(i))`. Wingspans: hawk
1.2 m, blackbird 0.35 m, swallow 0.32 m.
Flap-glide gate: per bird `g = smoothstep(0.35, 0.5, sin(2*pi*(0.3 t + h)))`, so about 50 percent flapping bursts of 1 to 2 s; in
a glide the wings hold at a small dihedral. Birds in one flock share a coarse phase (wave) plus individual noise so
the flock "shimmers".
Silhouette: birds against sky are near-black with slight sky tint (aerial perspective: lerp toward haze by distance).
Shade as unlit flat color, a touch of rim from sun when backlit. Flat shading is correct for the Journey/Flower school of
stylization and costs nearly nothing.
Pixel sizes at 5120 px across about 100 degrees horizontal FOV, 0.34 mrad per pixel (our arithmetic; set the real FOV): a
blackbird (0.35 m) is 1 px at 1 km, 2 px at 500 m, 10 px at 100 m; a hawk (1.2 m) is 1.8 px at 2 km, 36 px at 100 m.
So: past about 800 m render blackbirds as points; within 300 m use the full 4-triangle mesh.
Minimum size and coverage fade: compute `s = worldSize / distance / pixelAngle` in the vertex shader; if `s < 1.5`, scale
the geometry up to 1.5 px (a clamp, keeps it visible) and multiply alpha by `s / 1.5` (keeps energy right). This is
the same trick as conservative thin-line rendering. (UNVERIFIED.)

### 2.3 Hawks and swallows

Hawk: center `Cth(t) = C0 + wind*t` (thermal drifts with wind), angle `a = w t + phi`, `w = v/R`, radius `R(t) = R0 *
(1 + 0.15 sin(0.13 t))`, height `y = y0 + climb*sin(0.02 t) + 0.3*sin(a)` and a slow switch between thermals every 60 to
200 s by crossfading two circle centers with a smoothstep (stateless: `k = floor(t/T)` selects the thermal by hash).
Orientation: forward = tangent, roll = bank toward the center, pitch from climb rate. Wing shape: wings spread, primaries
upturned, tail fanned and rocking: animate tail yaw by `sin(0.7 t)*8 deg`. Soaring means no flapping, so the vertex
cost is zero; add a slow dihedral wobble (about 2 degrees at 0.3 Hz) to read as alive.
Swallows: low and quick (8 to 12 m/s, hug the field at 1 to 4 m over grass, rising to dip over water or around
fence posts). Path = sum of 3 sines per axis at 0.15, 0.37, 0.91 Hz (ratios irrational) with amplitudes 8 m, 3 m, 1 m, plus
sharp "snap" turns made by adding `A*smoothstep` pulses on a hash-gated schedule. Darting appears as pitch/roll responding
to analytic acceleration (high gain). Height `= terrain(x,z) + 1.5 + 1.2*(0.5+0.5*sin(...))`; ground-safe by construction since
the offset is always positive. Pairs and loose groups of 3 to 8 share a path with different delays.

### 2.4 Persistence near the camera

World grid: cell size `S` (200 m for blackbirds; 400 m for hawks). Each frame, for the 5x5 cells around the camera,
`h = hash(cellId, seed)`; spawn a flock if `h < density`. Flock lives for a window `[tStart, tEnd]` derived from a second
hash and period, so entire flocks fade in and out by position along the *path*, not by camera position. The flock origin
is `cellCenter + jitter(h)` and its path is the Lissajous above, wrapped inside the cell's neighborhood (period-locked so the
path returns to its start; no wrapping pop). Flocks that wander out of their cell are still rendered by the neighbor
cell test: compute each candidate flock's current position and cull on that, with a slack of one path amplitude.
Near-camera rule: for any flock within 40 m, fade members whose distance to the camera is under 6 m (alpha, then discard)
so no bird pops through the lens, and bias the leader path upward over the camera (never below camera y minus 5 m).
Ground: use the same terrain height function in `max(y, terrain + clearance)` for hawk and blackbird, soft-max with width 2 m.

### 2.5 Cost for 1000 instanced birds

Vertex: 1000 x 4 triangles x about 12 vertices (non-indexed) = 12k vertices, each with about 80 ALU ops (sin x4, a handful of
hashes, path evaluate): about 1 M ops, microseconds on a GPU doing tens of TFLOPs. UNVERIFIED but safely small.
Raster: sub-pixel triangles launch 2x2 quads regardless of coverage, so 12k triangles cost like about 50k pixel-quads; still
small. Overdraw matters more: a 500 bird flock seen end-on at 100 m with 10 px each can cover 5k px, still small
against 7.4 M pixels.
Delay evaluation costs a second path evaluate per bird (so about 2x), fine.
Budget guess: 0.1 to 0.3 ms for 1000 birds, plus 0.1 ms alpha blend. Measure first; if slower, the likely culprits are
alpha blending and instancing through TSL storage buffers; move path math to compute only if profiling says so (keep
stateless: compute writes instance transforms each frame from t only).
Alternative for the far field (past 500 m): draw the flock as one point sprite batch or one quad with a procedural
flock-density texture (per-pixel noise threshold that moves with the flock frame), costing O(pixels) instead of O(birds).
This is the shape that scales to several flocks in view. (UNVERIFIED design.)

## 3. Recipe

```
// per species: one InstancedMesh, count N, geometry = 4 tris, material = NodeMaterial (unlit, dark)
// uniforms: uTime, uCamPos, uPixelAngle, uSeed
vertex(instanceIndex i, localPos p, wingSide s, wingPart k):
  // 1. which flock and member (flock cell list uploaded as small uniform array, rebuilt on cell change)
  flock = flockOf(i);  m = memberOf(i);  h = hash(seed, flock.id, m)
  // 2. leader and delay
  front = flock.heading(t);  o = seededOffset(h) * morph(flock, t)
  d = clamp(K * dot(o, front), -3, 3)
  tm = t - d
  Lpos = leader(flock, tm);  Lvel = leaderVel(flock, tm)         // analytic
  fwd = normalize(Lvel);  bank = bankFromAccel(leaderAcc(flock, tm))
  pos = Lpos + basis(fwd, bank) * (o + wobble(h, t))
  pos.y = softMax(pos.y, terrain(pos.xz) + clearance, 2.0)
  // 3. wings
  phase = TAU * (f * t + h) ; gate = smoothstep(.35,.5, sin(TAU*(0.3*t + h2)))
  th = A * gate * sin(phase + 0.2*sin(phase)) + glideDihedral*(1-gate)
  local = rotate(p, wingAxis(s), th * (k==outer ? 1.4 : 1))   // hinge per wing, outer lags 0.15 cycle
  // 4. size clamp and fade
  dist = length(pos - uCamPos);  px = worldSize / dist / uPixelAngle
  scale = max(1, 1.5 / px);  alpha = min(1, px / 1.5)  // coverage preserving
  alpha *= smoothstep(4, 10, dist) * flock.life(t)
  out = viewProj * (pos + basis * local * scale)
fragment: color = mix(birdDark, hazeColor, 1 - exp(-dist * hazeK)); alpha as above
```
Hawk: separate instance count 1 to 3, same shader with `leader = circle(thermal, t)`, gate = 0, bigger geometry (add
fingers: 4 extra tris). Swallow: `leader = darting(t)`, high bank gain. Sort-free alpha: use alpha-to-coverage or just
premultiplied dark with additive-free blend since birds are dark and order differences are invisible.
Debug through `window.fields`: expose `birds.flockCount`, `birds.visible`, `birds.setSeed()`, and a gold-metric-style
"coverage px" number.

## 4. Open questions

- Real FOV and pixel angle: we assumed about 100 degrees across 5120 px. Confirm with the camera; thresholds move with it.
- Do we want birds to react to the camera (flush away when we approach)? Stateless version: flock life window ends as the
  camera enters a radius; this is hard to make reversible with a pure function of time, so default to no.
- Does the wind field (grass lane) drive bird drift? Ghost of Tsushima's shared-wind idea suggests yes; needs a
  shared `windAt(x,z,t)` from the grass work.
- Terrain function exposure: shaders need the same height function as the ground; confirm TSL-callable.
- Cell-hash flock persistence across the wrap: need a test that a flock's position is continuous across cell
  boundaries.
- Cheapest far-field representation (instanced points versus density quad) wants a measured A/B at 5120x1440.
- Check every UNVERIFIED claim: first open Ballerini 2008, Cavagna 2010, Reynolds boids page, Bridson 2007, the
  Ghost of Tsushima wind talk, and the three.js `webgpu_compute_birds` example source.
