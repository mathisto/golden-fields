# Rendering small fliers (butterflies, bees, dragonflies) as closed-form functions of time

Scope: cheap, convincing fliers near the camera in a deterministic three.js WebGPU + TSL renderer (5120x1440, no sim
state). Source tags: **READ** = page fetched and read this session; **SNIPPET** = seen only in a search-result summary,
not opened; **OURS** = design judgment, not from a source. Sources are thin on game-dev specifics (few talks exist on
this niche); the biology is better sourced than the rendering craft. Say so rather than inflate it.

## 1. Geometry

What the sources support:
- Vertex-shader animation instead of bones scales to thousands of instances, because bones run on the CPU.
  Godot's fish tutorial animates each fish with four cosine motions (side-to-side, pivot, wave, twist), a body mask so
  motion is stronger toward the tail, per-instance phase from `INSTANCE_CUSTOM`, and a 50% to 150% per-instance speed
  scale. Same pattern fits wings. [Godot: Animating thousands of fish](https://docs.godotengine.org/en/4.4/tutorials/performance/vertex_animation/animating_thousands_of_fish.html) (READ)
- Butterfly-from-a-quad shaders exist: Mirza Beig's Unity shader turns the default quad into a flapping butterfly and
  runs it as thousands of particles with trails; a Reddit thread says the trick is to align the butterfly with the
  quad's triangle split and move the two triangle tips up and down. The 80.lv article gives no wing or flap detail.
  [80.lv](https://80.lv/articles/this-stunning-shader-turns-unity-s-default-quads-into-butterflies) (READ, thin);
  [r/Unity3D thread](https://redlib.hbubli.cc/r/Unity3D/comments/1hmb2ii/i_made_a_shader_that_turns_unitys_default_quad) (SNIPPET)
- A sine offset that flips sign by wing side folds the wings; a Reddit comment warns a plain sine distorts wings
  from some view angles, so wings should rotate rigidly about the hinge, not bend. [Packt, Unity Shaders Guru ch. 12](https://www.packtpub.com/en-ec/product/become-a-unity-shaders-guru-17-9781837636747/chapter/chapter-12-vertex-displacement-shaders/animating-fishes-and-butterflies) (SNIPPET)
- Instancing cuts draw calls, not shader cost. [three.js forum, GPU birds](https://discourse.threejs.org/t/gpu-birds-example-changing-shape/3172/4) (SNIPPET)

What we conclude (OURS):
- Use one small mesh: body line plus two wing quads hinged on it. A wing quad is 4 vertices; a hinged pair is 8;
  add a 2-triangle body sliver or a thin 4-vertex diamond for 12 or fewer vertices total. Subdivide each wing
  into a 2x2 grid (9 vertices per wing) only if we want a slight camber curl; rigid rotation hides most need.
- Wing outline, veins and pattern come from the fragment shader: UV to a 2D SDF (an asymmetric blob, forewing larger
  than hindwing, with a notch at the trailing edge), edge via `smoothstep` on the SDF for free anti-aliasing,
  `discard` or alpha-to-coverage for the cutout. Pattern is a few stripes or spots keyed off the SDF distance and
  a per-instance species hash.
- Flap = rotate each wing quad about the body axis (local X-forward axis) by angle `phi(t)`; mirrored for the other
  wing. Because the rotation is rigid, no bend artifacts. Billboards lose the flapping silhouette (flat wings seen
  edge-on vanish), so use a billboard only for the far LOD (section 5).
- Double-sided with no culling; shade the underside by flipping the normal or darkening (butterflies are often
  duller underneath: a cheap, convincing detail).

## 2. Flap kinematics

Butterflies (all numbers measured on real animals):
- Papilio polytes, P. xuthus, Pachliopta aristolochiae: wingbeat 10.4 to 11.5 Hz (mean about 10.7), no significant
  difference by species or sex; glide bouts were excluded from the analysis; flight velocity did not differ across
  groups. Palatable and non-mimetic groups flew with more irregular, nonlinear paths than the mimics, which flew
  regular, near-linear paths. [Kitamura and Imafuku, PMC4590450](https://pmc.ncbi.nlm.nih.gov/articles/PMC4590450) (READ)
- Monarch: about 9 Hz (7.4 to 13.6 across sequences), stroke amplitude about 130 degrees (103 to 148), backward flight
  under 1 m/s, forward about 1 to 2 m/s; the body pitches down on the downstroke and up on the upstroke, with the body
  pitch oscillation under about 25 degrees and leading the wings by 40 to 60 degrees; the active upstroke is
  secondary to the downstroke. [Bode-Oke and Dong, PMC7328400](https://pmc.ncbi.nlm.nih.gov/articles/PMC7328400) (READ; the
  last 2 kB unread)
- 37 Panamanian species cruising: mean about 11 Hz, mean stroke amplitude about 103 degrees, forward speeds above
  1 m/s. [Dudley 1990, JEB 150](https://cob.silverchair.com/jeb/article-pdf/150/1/37/2640156/jexbio_150_1_37.pdf) (SNIPPET, via a search summary)
- Lin et al. cite butterflies about 10 Hz vs. bumblebee 152 Hz, hawk moth 26 Hz, cicada 46.5 Hz; butterflies use
  small wing-pitch amplitude. [PMC8385355 and related](https://pmc.ncbi.nlm.nih.gov/articles/PMC8385355) (SNIPPET)
- Not found in any source: a numeric up/down timing split or glide duty cycle. Treat those as ours.

Bee (hover): Apis mellifera 229.8 +- 11 Hz, stroke amplitude 90.8 +- 8.6 degrees; stroke deviation oscillates at twice
the wingbeat frequency; amplitude rises about 48% in thin air while frequency stays fixed.
[Altshuler et al. 2005, PNAS, PMC1312389](https://pmc.ncbi.nlm.nih.gov/articles/PMC1312389) (READ)

Dragonfly: Aeschna juncea hover about 36 Hz with stroke plane tilted about 60 degrees from horizontal and a body held
near horizontal; Pachydiplax in a rapid yaw turn dropped from 1.1 to 0.3 m/s while wingbeat fell 41.7 to 33.3 Hz;
damselflies beat at about half the dragonfly rate; fore and hind wings beat out of phase; frequency correlates poorly
with speed. [JEB 144](https://cob.silverchair.com/jeb/article/144/1/13/5551/Kinematic-Analysis-of-Symmetrical-Flight),
[JEB 109 phase relations](https://cob.silverchair.com/jeb/article-pdf/109/1/379/2432341/jexbio_109_1_379.pdf),
[JEB 158 power](https://cob.silverchair.com/jeb/article-pdf/158/1/325/3284380/jexbio_158_1_325.pdf) (all SNIPPET)

Rendering consequences (OURS):
- Butterfly: `phi(t) = A * f(theta)` with `theta = 2 pi * (F * t + phase_i)`, F about 8 to 11 Hz, A about 100 to 130
  degrees peak-to-peak (so each wing swings about +-55 degrees about a mean raised a bit above horizontal).
  Skew the waveform for up-down asymmetry: a fast downstroke, slower upstroke, wings clapped nearly together at the
  top: `phi = A * (sin(theta) + 0.25 * sin(2 theta + 0.6))`, then offset. Tune by eye.
- Glide: gate the amplitude with a hashed schedule: `amp = A * smoothstep` of a periodic gate (flap burst of 4 to 9
  beats, then 0.3 to 1 s open-wing glide at about 20 degrees dihedral). Frequency and burst length hashed per instance.
- Body bob: add a vertical oscillation of the body at F, small (a fraction of a body length), in phase with the
  downstroke, plus a pitch of about 10 to 20 degrees (the measured pitch swing is under 25).
- Bee: do not flap at 230 Hz. Render the wings as a translucent ellipse or two fan-shaped quads (about 90 degrees
  sector, 30 to 40% opacity) fixed in the stroke plane, with a slight alpha shimmer from a hash at 2 to 3 Hz. This
  matches what a 60 to 120 Hz display could show anyway (see 4). The disc idea is OURS; the sources only supply the
  frequency.
- Dragonfly (about 35 to 40 Hz): same aliasing logic, so render as a blur disc pair for hover, or at most flap at an
  intentionally slow "sampled" 12 to 20 Hz for close-ups. Fore and hind wings out of phase is worth keeping (reads
  as dragonfly instantly): hindwing phase +0.25 to 0.5 cycle.

## 3. Flight paths as pure functions of time

No source gives a game-ready formula; the biology gives the targets, the formulas are OURS.
- Butterfly (erratic): sum of 2 to 3 incommensurate sines per axis, plus a slow heading drift. Papilio-type butterflies
  show high directional change when erratic and regular when mimetic, so make irregularity a per-instance parameter
  (READ: PMC4590450). Horisawa and Dudley filmed erratic flight in Morpho and Painted Lady and used sinuosity
  as a metric (SNIPPET: [SICB](https://sicb.org/?p=31326), [SICB](https://sicb.org/?p=34324)), so we can verify our
  path with the same number.
  `p(t) = c + R_i * (a1 sin(w1 t + p1), a2 sin(w2 t + p2), 0.5 * a3 sin(w3 t + p3))`, with w ratios like 1 : 1.618 :
  2.414 (irrational ratios give no visible repeat in a session), amplitude a1 about 2 to 6 m, speed about 1 to 2 m/s
  (READ monarch, SNIPPET Dudley). Add `+ meander` with value noise on t for heading, never integrate state: use
  `p(t) = integral` replaced by closed forms (sin sums integrate to cos sums, so compute position directly as a sum of
  cosines whose derivative is the velocity you want).
- Heading from the analytic derivative: `fwd = normalize(dp/dt)`; bank by the cross of fwd and its derivative. Cheap
  with sine sums, since the derivative is another sine sum.
- Bee forage hops (OURS): hashed schedule. Time is cut into legs of length `L_k = 1.5 + 2.5 * hash(i, k)` seconds. Leg k
  goes from flower F_k to flower F_k+1, both picked by hash of (i, k) over the local flower set (so the target must
  be a pure function: flower positions come from the same field hash). Within a leg: ease-in-out along the straight
  line (`smootherstep`), a 0.4 to 1.2 s hover at the destination (wings blur, body steady), small hover jitter
  (2 sines, about 1 cm). Straight-line transit at 3 to 5 m/s reads as bee-like (speed figure is OURS; sources found
  no foraging speed).
- Dragonfly hover-dart (OURS): leg schedule with long holds (1 to 4 s at a perch point with a 2 to 5 cm jitter at
  low frequency, body horizontal), then a dart of 0.2 to 0.4 s with a sharp ease (`1 - (1-u)^4`) at 5 to 8 m/s.
  The measured yaw turn slows the animal, so add a short deceleration and a 90-degree heading snap before darts.
- Landing and perching (all): per-instance hashed cycle of period T about 20 to 60 s: fly phase, approach phase
  (decelerate with `smoothstep` to a flower position while flap amplitude falls), perch phase (wings slowly open and
  close at 0.3 to 1 Hz, butterflies), take-off (amplitude and speed ramp). Perch positions come from a hash of the
  cycle index into the flower set. The state is a function of `(t + offset_i) mod T`, never stored.
- Determinism rule (OURS): wrap time by the cycle length per instance before feeding sines to keep float32 precise
  over long runs; keep `t` seen by the sines under about 1e3.

## 4. Temporal aliasing and sub-pixel fliers

- Flapping at 8 to 11 Hz sampled at 60 to 120 Hz gives 6 to 15 samples per cycle at 60 Hz and 11 to 15 at 120 Hz: fine,
  no strobing (OURS arithmetic). Bee 230 Hz and dragonfly 36 Hz wings alias hard (a 230 Hz flap at 60 fps is about
  3.8 cycles per frame, a wagon-wheel effect), which is why they become discs (section 2).
- Thin geometry that drops under a pixel erodes and sparkles. Alpha testing shimmers; alpha-to-coverage is sub-pixel
  screen-door transparency limited to sample-count coverage levels (4x MSAA gives 5 levels, with quantization);
  hashed or stochastic alpha keeps distant geometry without extra temporal flicker.
  [Alpha to coverage, Wikipedia](https://en.wikipedia.org/wiki/Alpha_to_coverage) (READ);
  [Wyman and McGuire, Hashed Alpha Testing](https://research.nvidia.com/sites/default/files/pubs/2017-02_Hashed-Alpha-Testing/Wyman2017Hashed.pdf) (SNIPPET)
- Recipe (OURS): compute projected pixel size `s = size_world * focal / depth` per instance in the vertex stage.
  Clamp the quad so its on-screen width never falls below about 1.5 px, and fade alpha by `smoothstep(0.5, 2, s)`
  (area-correct: scale alpha by `(s / s_min)^2` when clamped so total energy stays constant, the same as a mip-alpha
  fix). Below `s < 0.5`, collapse the vertices (degenerate triangle, zero cost) and cull. Never let a sub-pixel insect
  keep full-contrast: it flickers frame to frame as it crosses pixel centers. A blend with temporal smoothing is
  not available to us if the renderer has no history buffer, so the clamp-and-fade has to carry it.
- At 5120x1440 the pixel is small (about 2.7x smaller per degree than 1080p), so insects stay resolved farther out;
  use angular size, not a fixed distance, for LODs.

## 5. Instancing and LOD

- One instanced mesh per species; an instance attribute holds only an integer id. Everything else (phase, species
  hue, flap F, path seeds, cycle offset, size) comes from a hash of the id inside the vertex stage, so there is no
  CPU buffer upload per frame. This mirrors the Godot pattern of per-instance time offset and speed scale (READ), with
  the hash replacing `INSTANCE_CUSTOM`.
- Hash: use an integer PCG or `fract(sin)`-free float hash in TSL; stable across devices (OURS). Derive 6 to 8 numbers
  per instance from one id by hashing `id * K + j`.
- Population cell grid (OURS): place instances by hashing world cells near the camera (insects live in the cell
  they started in, path amplitude bounded to the cell so they never need a neighbor lookup). Draw only the cells
  within the LOD range. Thousands fit; vertex cost at 12 verts x 5000 is trivial compared with the grass.
- LODs by projected size (OURS thresholds):
  1. Near (above about 20 px wide): full 2 wings, SDF pattern, flap, body bob.
  2. Mid (6 to 20 px): same mesh, no pattern detail (flat color), flap amplitude may be reduced.
  3. Far (2 to 6 px): single camera-facing quad (or a fixed 2-sprite "V" whose opening still follows `phi`), no
     SDF, brightness modulated by the flap for a shimmer that reads as a butterfly.
  4. Below 1.5 px: clamp-and-fade per section 4, then cull.
  Switch smoothly by cross-fading alpha over a band, not a hard pop; as a pure function of depth this stays
  deterministic.

## Recommended recipe

- **Mesh:** 12 vertices: 2 wing quads (4 each) hinged at the body line plus a 4-vertex body diamond; one instanced
  draw per species; no culling; far LOD is a single billboard quad.
- **Wing shape:** fragment SDF (asymmetric fore and hind lobe, trailing-edge notch), pattern from SDF distance bands
  and a species hash; underside darkened.
- **Flap (butterfly):** rigid rotation of each wing about the body axis, `theta = 2 pi (F t + phase_i)`, F = 8 to 11 Hz
  hashed per instance, `phi = A (sin theta + 0.25 sin(2 theta + 0.6)) + bias`, A about 110 degrees peak-to-peak,
  fast downstroke; burst-and-glide gating (4 to 9 beats, 0.3 to 1 s glide at about 20 degrees dihedral); body bob
  at F and pitch of 10 to 20 degrees.
- **Flap (bee, dragonfly):** no animation of wings; translucent fan or ellipse, alpha shimmer; dragonfly
  hindwing out of phase if wings are drawn.
- **Path (butterfly):** sum of three incommensurate sines per axis around a cell anchor, speed 1 to 2 m/s, heading from
  the analytic derivative, irregularity amplitude hashed per instance; wrap `t` per cycle.
- **Path (bee, dragonfly):** hashed leg schedule between flowers or perches with `smootherstep` transit, hover holds,
  dart ease for dragonflies; landing, perch and take-off as a periodic hashed cycle (T about 20 to 60 s).
- **Aliasing and LOD:** projected size `s`; full detail above 20 px, flat above 6, billboard above 2, clamp to 1.5 px
  and area-scaled alpha fade below that, cull under 0.5 px; angular-size thresholds so ultrawide stays correct.
- **Verify (OURS):** the in-page bridge should report per-species sinuosity, mean speed and flap F against the
  numbers above, and a sub-pixel frame-to-frame brightness variance check (should stay low).

## Gaps (honest)

- No GDC talk or Shadertoy source was actually read; search turned up none specific to flying insects. A Shadertoy
  search for "butterfly" SDF wings is still open.
- No source gives up/down stroke timing or glide duty cycle for butterflies; our skew and gate values are tuning guesses.
- No bee foraging speed or dragonfly dart speed was verified; those numbers are ours, to be checked against a
  paper before we claim realism.
