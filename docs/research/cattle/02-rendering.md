# Cattle: rendering, animation, LOD, herd motion

Scope: hundreds to a few thousand grazing cattle, 10 m to 5 km, one instanced mesh fed from CPU-written storage records
(the birds and machinery pattern), 5120x1440, frame already ~6.4 ms, every frame a pure function of params and time.

Fact marks. VERIFIED = computed here, or seen on a fetched page or search result this session. SOURCE = from a named
paper, talk, or doc that we know but did not re-open this session (check before quoting). UNVERIFIED = recollection or
our judgment; measure it. Rockstar, Creative Assembly, and per-asset triangle counts for AAA cattle: no public source
found (UNVERIFIED), so we do not lean on them.

## 0. Plan check (existing work, better angle, measure first)

- Existing work: no engine ships "procedural cow from primitives". The relevant prior art is (a) instanced crowds with
  texture or analytic animation, (b) pixel-width clamping for thin or tiny geometry, (c) closed-form ambient motion.
  We adopt (b) and (c) nearly whole and a reduced (a).
- Better angle: because the CPU writes the records every frame anyway, the CPU is the LOD, culling, and pose solver. The
  GPU only places rigid parts. This removes VAT and compute passes from the design.
- Measure first: pixels per meter by distance (section 3 table), then CPU ms for 3000 closed-form animals, then GPU ms
  for the near mesh. Everything below is a budget until those two numbers exist.

## 1. Modeling: what a cow needs to read

Dimensions for a mature beef cow (UNVERIFIED, from breed-standard memory; check Angus Association descriptions):
withers ~1.3-1.4 m, nose to tail base ~2.4-2.5 m, width ~0.7 m, legs ~0.6 m clear under the belly. Most prairie beef
is polled (hornless), so we skip horns (UNVERIFIED).

Pixels per meter at distance d, k = 1440 / (2 d tan(vfov/2)). We assume vfov 50 deg (k = 1544/d); it scales with
1/tan(vfov/2), so rerun with the real FOV (VERIFIED, computed):

| d | k px/m | length 2.4 m | height 1.4 m | leg gap 0.6 m |
|---|---|---|---|---|
| 10 m | 154 | 370 px | 216 px | 93 px |
| 50 m | 31 | 74 | 43 | 19 |
| 100 m | 15.4 | 37 | 22 | 9 |
| 300 m | 5.1 | 12 | 7 | 3 |
| 1 km | 1.5 | 3.7 | 2.2 | 0.9 |
| 3 km | 0.5 | 1.2 | 0.7 | 0.3 |
| 5 km | 0.31 | 0.74 | 0.43 | 0.19 |

What reads, in order (our judgment, UNVERIFIED but consistent with the table):
1. Dark barrel blob with a straight back line and a slightly raised rump: all that survives past ~1 km.
2. Posture: head low versus head up, standing versus lying (body height drops ~40%). This is the main cue at 50-300 m.
3. Head as a distinct wedge in front of a deep chest; visible down to ~5 px, so to ~300 m.
4. Four thin legs with light gap between them: visible while the gap is >= 2 px, so to ~300 m. Past that, legs are only a
   darker belly edge.
5. Tail (0.7 m long, 0.05 m wide, 15 px by 1 px at 100 m): gone by ~100 m. Ears and udder: near only.

Authored mesh versus vertex-shader construction. Generate the mesh once in JS from a code description (superellipsoid
rings for torso, tapered prisms for legs, wedge for head) into a BufferGeometry. Do not build vertices from
`vertex_index` in the shader: it buys nothing here (the vertex count is tiny), costs ALU on every vertex, and makes the
normals harder. The "everything is code" rule is met by the generator. Per-vertex attributes: rest position, smooth
normal taken from the analytic ellipsoid (not the faceted ring), `part` id (torso, neck, head, 4 legs, tail, ears,
shadow), a `bend` weight along the neck and each leg, and rest-pose body coordinates (u along the body, v around it)
for the coat.

Budgets (our proposal, UNVERIFIED until profiled):

| mesh | use | tris | breakdown |
|---|---|---|---|
| near | < ~80 m | ~500 | torso 12 seg x 8 rings ~190, neck+head ~140, legs 4 x ~40, tail 8, ears 4, shadow quad 2 |
| far | 80 m - ~1.2 km | ~90 | torso 6 x 3 ~48, head wedge 12, legs 4 x 6, tail 2, shadow 2 |
| dot | > ~1.2 km (cow < 3 px) | 12 | one box, no animation, flat coat color |

Silhouette quality: at 10 m the cow is 370 px long, so 12 segments with analytic normals is the floor. Few cows will
be this close; the near mesh count stays under ~100 per frame.

Coat in the fragment shader, from rest-pose body coordinates (no UVs, no textures):
- Breeds as one `coatId` per animal from a hash. Proposed mix for prairie beef (our guess, UNVERIFIED): ~55% black,
  ~20% black baldy (black body, white face), ~12% red or Hereford (red body, white face, white belly and switch), ~8%
  solid red, ~5% Charolais cream. Adjust against the photos in `reference/` (read only, never copy from `drive/`).
- White face: mask on `part == head` with a noise-perturbed edge. Belted (Belted Galloway or Dutch belt): band
  `smoothstep` around u in [a, b] full circle, edge wobbled by low-frequency noise of (u, v). Belly white: mask on v.
  Add a faint value-noise brightness and a sheen term at grazing angles (dark coats are mostly sheen at distance).
- Fade patterns to the mean coat color as k falls below ~3 px/m (the shader analog of mip filtering), so the pattern
  never aliases. Black cattle albedo is very low (~0.04-0.08, UNVERIFIED), which also hides most shading error.
- A soft dark ellipse under the animal (the `shadow` part, alpha-blended, depth-tested) grounds the animal and hides
  foot-contact error. At low sun it matters more than leg detail (UNVERIFIED, check with the sun path).

## 2. Animation without skeletons

Options:
- VAT (Houdini/Unreal): bake positions per frame into a texture, sample in the vertex shader. SideFX documents it for
  crowds (VERIFIED, https://www.sidefx.com/learn/talks/vertex-animation-textures-for-crowds/). Forum reports say it
  suits smaller crowds, with animated impostors for larger ones, hard cuts between clips look jarring, and every mesh,
  animation, and LOD gets its own texture (VERIFIED, search results this session). Both our constraints (no external
  assets, no authored clips) and these drawbacks point away from it.
- Texture-based skinning for instanced crowds: NVIDIA GPU Gems 3 ch. 2, "Animated Crowd Rendering" (Dudash; SOURCE,
  https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-2-animated-crowd-rendering). Same objection.
- Analytic rigid parts with 2-bone blends (recommended): the shader applies one rotation per part about a pivot, and a
  linear blend of two transforms on the neck (head versus torso, weight `bend`). It needs ~6 scalars per animal and
  about 40-60 ALU per vertex. No baking, no clips, the pose is a continuous function of time. UNVERIFIED cost.

Pose parameters (computed on the CPU per animal, a pure function of `(time, id, herd)`):
- `state` schedule: per animal, time slots of 60-300 s; the slot hash picks graze (~70% in the day), stand, walk, or
  lie (UNVERIFIED shares; cattle spend about 8 h/day grazing and long periods ruminating, mostly lying: SOURCE-class
  extension fact, find a Canadian beef extension page to cite). The herd schedule biases the hash (section 4) so
  animals lie together and graze together. Blend between states with smoothstep over 3-8 s so poses never pop.
- Graze: neck pitch about -65 deg (nose at the grass), slow side sweep +-15 deg with period 4-8 s, and a head lift
  of 2-4 s every 10-30 s (hash-timed). Front legs do a slow single step every 5-15 s in the near mesh only.
- Walk: lateral-sequence footfall, phases LH 0, LF 0.25, RH 0.5, RF 0.75 (SOURCE: Muybridge's plates; standard for
  quadrupeds). Swing +-20 deg at the shoulder and hip, stride ~0.9-1.1 Hz at ~1.2 m/s (UNVERIFIED). Head bobs
  +-4 deg, torso sways +-1.5 deg. Leg phase = arc length of the herd drift / stride, so feet roughly track the ground
  (closed form because the herd path is piecewise with known lengths). Amplitude is proportional to the animal's
  speed, so a slowly drifting grazer barely steps. Skate under ~30 m is the known cost; fix later with exact arc length.
- Lie: body drops ~0.5 m, legs scale to ~35% length and fold under (one lerp toward a folded rest shape), head up
  or turned back. At 100 m this is just "a lower, rounder blob", and that is all it needs.
- Tail flick: a sine pair with a hash-timed burst every 5-20 s. Near mesh only (invisible past ~60-100 m).
- Ears and breathing: ignore beyond 30 m.

Distance rule: the pose scalars are still written, but the far mesh ignores knee, ear, and tail terms; the dot mesh
ignores all of them.

## 3. LOD, pixel stability, culling

Pixel clamp (the "phone-wire AA" idea: Emil Persson, Humus, "Phone-wire AA", 2013; SOURCE; widely used for wires and
grass): when a primitive is thinner than a pixel, widen it to ~1 px and fade its opacity by the ratio of true to
widened area, so total energy is conserved and nothing flickers.

For cattle, per instance in the vertex shader (TSL):
1. `k = viewportHeight / (2 * viewDepth * tan(fovy/2))` px per meter.
2. `sx = max(1, 1.25 / (k * L))` and `sy = max(1, 1.25 / (k * H))` with L = 2.4 m, H = 1.4 m (about the 1-px
   sample-hit guarantee; tune 1.0-1.5). Scale the whole mesh by (sx, sy) about the animal's feet.
3. `alpha = 1 / (sx * sy)` (premultiplied), passed to the fragment. At 5 km: sx ~1.7, sy ~2.9, alpha ~0.2 (computed
   from the table, VERIFIED arithmetic). The herd fades out smoothly at 6-8 km with no cut-off, which is also physically
   right (a field of cattle at 8 km is a faint smudge).
4. Alpha blend, depth test on, depth write off, drawn after opaque terrain and grass. Overlap of faint dots is cheap
   and order-insensitive enough. Alpha-to-coverage needs MSAA and gives only 5 levels at 4x (SOURCE: standard
   behavior); with no history we cannot use TAA, so we do not rely on either.
Position is a pure function of time, so a moving dot does not shimmer between frames; at 0.1 m/s a far cow moves
0.03 px/s (VERIFIED arithmetic at 5 km).

Impostors: not worth it. Octahedral impostors (Ryan Brucks, Epic, 2017; SOURCE) and hybrid geometry/impostor crowds
(Dobbyn, Hamill, O'Sullivan, "Geopostors", SI3D 2005, VERIFIED to exist at
https://ics-websites.science.uu.nl/docs/vakken/mcrws/papers_new/Dobbyn%20et%20al%20-%202005%20-%20Geopostors.pdf;
Kavan et al., "Polypostors", I3D 2008, VERIFIED to exist) solve a cost problem of thousands of high-poly characters. A
90-triangle mesh plus a 12-triangle dot is already cheaper than the texture fetches and the atlas management. Also
see the 2025 perceptual study on crowd representations across LOD (VERIFIED to exist, https://arxiv.org/html/2510.20558)
for how little detail distant agents need; we did not read the findings.

Culling and LOD live on the CPU, because the CPU writes the records:
- Herd bounding sphere frustum test first, then per animal sphere (r ~1.6 m, scaled by the clamp). Drop animals
  outside the frustum before writing; this also bounds the upload.
- Partition the written records into three contiguous ranges (near, far, dot) by distance, with hysteresis-free hard
  thresholds, which is fine because the pose is continuous and the meshes agree in silhouette at the switch. Three
  `InstancedMesh` draws sharing one shader and one buffer, `count` set per frame (three.js `InstancedMesh.count`;
  SOURCE: three.js docs). That is three draws, not one mesh. For a single draw, use the far mesh for everything
  and accept faceted cows inside ~40 m. We recommend three.
- Herds beyond ~2 km: evaluate at quantized time (say 5 Hz). Still a pure function of time, 0.1 m/s motion is
  sub-pixel, and the CPU cost drops. Herds beyond ~8 km: skip.
- Record: 12 floats = 48 B: `x, z, cosH, sinH, scale, id, coatId, pitchHead, lieBlend, walkAmp, walkPhase, tailPhase`.
  3000 animals = 144 KB per frame upload (UNVERIFIED that this is cheap on our path; the birds pattern is the
  reference). Terrain Y from the existing height function in the shader.

Cost (UNVERIFIED, to measure): CPU closed-form motion + pose for 3000 animals ~0.2-0.5 ms in JS (about 6 `sin` per animal
plus hashes); GPU: near ~100 x 500 = 50 k tris, far ~600 x 90 = 54 k, dot ~2300 x 12 = 28 k, total ~130 k tris and
~0.1-0.3 ms. Fragment work is small (cattle cover a tiny fraction of 7.4 MP). Plan on <= 0.5 ms total, then check.

## 4. Deterministic herd motion as a pure function of time

Why not simulation: boids (Reynolds, SIGGRAPH 1987; SOURCE) and Continuum Crowds (Treuille, Cooper, Popovic, SIGGRAPH
2006; SOURCE) both integrate state over time. Horizon Zero Dawn's herds are agents in a group hierarchy that assigns
roles (VERIFIED from search, https://gamedeveloper.com/design/behind-the-ai-of-horizon-zero-dawn-part-2-); that is
stateful too. We keep their look (cohesive herd, individual wander, roles) and drop the state.

Curl noise (Bridson, Houriham, Nordenstam, SIGGRAPH 2007; SOURCE) gives divergence-free flow that stops animals
bunching, but trajectories need numeric integration. We use closed-form position instead:

```
pos_i(t) = C(t) + R(t) * (rest_i + wander_i(t))      // C: herd center, R: herd shape
wander_i(t) = sum_{j=1..3} A_j * (cos(w_j t + p_j), sin(w_j' t + q_j))   // Lissajous, hashed per animal
```

- Herd center C(t): a daily schedule of waypoints (graze patch A, water, shade or shelterbelt, graze patch B, night
  bed ground), with cubic Hermite or smoothstep between them, so C and its derivative are closed form. Waypoints and
  hours come from the field's hash and params. Typical rhythm (UNVERIFIED, cattle extension material): graze at dawn,
  drink and shade at midday heat, graze in the afternoon, long graze toward dusk, bed down at night. Times shift
  +-20 min per herd and per animal for natural lag. Moves between waypoints take 10-30 min; in that window the
  herd stretches into a column (the `R` anisotropy rises) for the trail-to-water look.
- Spacing without simulation: a jittered grid in herd-local space. Cell size s = 7 m, rest jitter +-1.2 m, wander
  amplitude <= 1.0 m, so the minimum center distance is s - 2(1.2 + 1.0) = 2.6 m (VERIFIED arithmetic), enough for 2.4 m
  bodies with heading variation. A cell is occupied if `hash < density(r / R)`, which gives a soft-edged blob. Poisson
  disk per cell is the upgrade (Bridson, SIGGRAPH 2007 sketch; Lagae and Dutre 2008 survey; SOURCE) but jitter bounds
  are enough here and stay provably collision-free.
- Heading: `h = base_i(t)` (slow Lissajous angle, plus a weak herd-wide bias) blended toward the path tangent by
  `smoothstep(speed)`. Blend unit vectors (cos, sin), never the angle, to avoid the 2 pi wrap. Cattle may weakly align
  to the Earth's field when grazing (Begall et al., PNAS 2008; SOURCE, later disputed, so only use as a small bias).
  Resting herds tend to face the same way (UNVERIFIED), so lying animals pull toward the herd heading.
- Fence clamp: keep the herd center inside the pasture rectangle inset by `R + margin`, by choosing waypoints
  there (no runtime clamp needed). For safety, soft-clamp each animal: `x' = c + h * tanh((x - c) / h)` per axis with
  h = half-size minus margin. It is smooth, monotone, and exact near the middle. Cross-fence herds are not
  considered: one herd per pasture, and its waypoints stay inside that pasture.
- Group sync: the herd-level phase biases each animal's state hash, so lying and grazing happen together with small
  lags (group synchrony in cattle is well known to ethologists; UNVERIFIED, find a citation).
- No collisions with the existing farm objects: waypoints exclude water bodies' interiors, buildings, and the
  shelterbelt trunk rows; animals may stand at the belt's edge.

## 5. Recommendation

1. Mesh: generate in JS once; near ~500 tris, far ~90, dot 12. Parts: torso, neck, head, 4 legs, tail, ears, shadow
   quad. Smooth analytic normals; coat from rest-pose (u, v), no textures.
2. Animation: analytic rigid parts, 2-bone neck blend, lateral-sequence walk, lie by leg-fold and body drop. State
   schedule per animal with herd-biased hashes and 3-8 s smoothstep blends. No VAT, no skeleton, no compute.
3. LOD and pixel clamp: widen to >= ~1.25 px per axis, `alpha = 1/(sx*sy)`, alpha blend, no depth write. Three CPU-sorted
   draws (near < ~80 m, far to ~1.2 km, dot beyond). Quantize far-herd time to 5 Hz. Fade is automatic with distance.
4. Motion: C(t) from a daily waypoint schedule (Hermite), jittered 7 m grid in herd space, 3-term Lissajous wander
   (<= 1 m), heading from tangent blended with a slow base angle, tanh soft clamp to the field rectangle. Closed form,
   no state.
5. Expected cost: <= 0.5 ms total (CPU 0.2-0.5, GPU 0.1-0.3). All UNVERIFIED: build the near mesh and the motion
   function first, then measure through the `window.fields` bridge (CPU ms per frame, GPU ms with and without
   cattle) before tuning triangle counts.

Open questions for Matt: the real vertical FOV (all pixel numbers scale with it), whether the pipeline has MSAA (it
decides alpha-to-coverage versus blend), and whether herds may ever cross a fence or road (we assumed never).

## Sources

- SideFX, Vertex Animation Textures for Crowds: https://www.sidefx.com/learn/talks/vertex-animation-textures-for-crowds/
- Unreal forum, VAT crowd rendering: https://forums.unrealengine.com/t/vertex-animation-toolset-crowd-rendering/132246
- GPU Gems 3 ch. 2, Animated Crowd Rendering (Dudash): https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-2-animated-crowd-rendering
- Dobbyn, Hamill, O'Sullivan, Geopostors (SI3D 2005); Kavan et al., Polypostors (I3D 2008)
- Perceptual evaluation of crowd representations across LOD: https://arxiv.org/html/2510.20558
- Guerrilla, Horizon Zero Dawn AI and GPU placement: https://gamedeveloper.com/design/behind-the-ai-of-horizon-zero-dawn-part-2- and https://80.lv/articles/real-time-procedural-placement-in-horizon-zero-dawn/
- Persson (Humus), Phone-wire AA, 2013. Brucks, Octahedral Impostors, 2017. Reynolds, Boids, 1987. Treuille et
  al., Continuum Crowds, 2006. Bridson et al., Curl-noise for procedural fluid flow, 2007. Begall et al., PNAS 2008.
