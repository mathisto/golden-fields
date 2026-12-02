# Rail rendering: track, ballast, and a 2-3 km freight train, 2 m to 6 km

Scope: how we draw a railway line and a long freight train in the fields renderer (three.js r187 WebGPU + TSL, no
textures or models, every frame a pure function of seed and time, vertex-built instanced geometry, 5120x1440, about 6 ms
of an 8.3 ms frame). Sound is out of scope. Tags on every claim: OPENED (we read the source page), SNIPPET (search-result
text only, page not read), UNVERIFIED (our inference or arithmetic, not checked against a source or a run).

Honest state of the evidence: the web has almost no graphics-talk material on rail rendering. Train sims (Open Rails,
Train Sim World, Derail Valley, OpenBVE) document content authoring, not shader technique, and we found no GDC or
SIGGRAPH talk on trains. The rendering answers below therefore lean on general thin-line and filtering sources plus our
own geometry arithmetic. Treat the numbers in section 3 as hypotheses to measure in the harness.

Assumed camera for the arithmetic: about 50 degrees vertical FOV over 1440 px, so one pixel subtends about 0.6 mrad
(UNVERIFIED). That is 0.06 m per pixel at 100 m, 0.6 m at 1 km, 3.6 m at 6 km.

## 1. Top findings

1. A rail head (about 7 cm) drops below one pixel at roughly 115 m; the gauge (1.435 m) stays 2+ px out to about 2.4 km;
   a 3 m car width is under 1 px beyond about 5 km. So the ordering of what vanishes is: rail heads, ties, ballast
   texture, then wheels and gaps, then car widths. UNVERIFIED (arithmetic from the assumed FOV).
2. Prefiltered lines are the canonical answer to thin-line aliasing: give the line a width in screen pixels, put the edges
   at w/2 from the centerline, and take intensity from a filter of radius R about 1 px; thick lines use a 2 px Gaussian,
   thin ones a 1 px box because the Gaussian looks soft.
   https://developer.nvidia.com/gpugems/GPUGems2/gpugems2_chapter22.html (OPENED). The chapter says nothing about lines
   thinner than a pixel, so the fade rule below is our extension (UNVERIFIED).
3. Widening a thin shape to a minimum pixel width to hide aliasing "greatly reduces the aliasing but noticeably bloats the
   original geometry" (SNIPPET, https://people.csail.mit.edu/ericchan/articles/prefilter). The fix is to widen to about 1
   px and multiply alpha (or luminance contrast against the ballast) by true width / 1 px, so total energy is conserved.
   The energy-conserving fade is UNVERIFIED as applied here but follows from the coverage-as-alpha idea.
4. Coverage as alpha is the standard way to render sub-pixel lines: fraction of pixel area covered becomes alpha
   (SNIPPET, patent text and the LOCALIS GIS paper via search, https://arxiv.org/pdf/1909.05511). We should not rely on MSAA
   for this: rails would flicker between 0 and 1 sample.
5. Emil Persson's "Wire Antialiasing" chapter in GPU Pro 5 (2014, pp. 211-218) exists and targets exactly this class
   (cables and rails); we could not read it (SNIPPET, https://www.gameenginegems.com/gemsdb/article.php?id=1223). Reading
   it is the highest-value open item.
6. A periodic pattern (ties) can be box-filtered analytically with an antiderivative: average over [p-w/2, p+w/2] as
   (I(a)-I(b))/w, with w from screen derivatives. https://iquilezles.org/articles/filterableprocedurals/ (OPENED; the page
   covers grids and checkers, our stripe formula in section 2 is an extension, UNVERIFIED but a direct application). In a
   vertex-built renderer the derivative is replaced by a world-per-pixel term computed from camera distance, which TSL can
   supply without dFdx.
7. Open Rails builds track from a cross-section profile swept along the rails with LOD control; as you move away, rail
   tops and then ballast LODs drop out, and a "Component Additive" scheme lets each LOD add to the last (SNIPPET, search
   summary of https://static.openrails.org/files/OpenRails-Testing-How to Provide Track Profiles for Open Rails Dynamic
   Track.pdf; the PDF was a compressed binary we could not extract). This matches our plan: ballast as a profile ribbon,
   rails and ties as separately LOD'd components.
8. Train Sim World's near ballast uses parallax occlusion mapping with a short effective range, and players report 3D
   ballast is a large performance cost versus 2D (SNIPPET, https://forums.dovetailgames.com/posts/293531/). Lesson: do not
   model ballast stones as geometry; a lit ribbon with procedural noise normals is enough.
9. Rolling Line's patch notes say trains get low-detail wheel models at a distance (SNIPPET,
   https://steamdb.info/patchnotes/10744083). MSFS 2024 docs say far objects should be reduced to a single draw call and
   LOD counts are usually 2 to 6 (SNIPPET, https://docs.flightsimulator.com/msfs2024/html/3_Models_And_Textures/Modeling/LODs/LOD_Technical_Information.htm).
   Both fit a three-tier train: detailed cars, box cars, one ribbon.
10. Open Rails exposes an LOD bias and a "draw to viewing distance" switch: objects are shown to their own LOD peak distance
    unless the option forces the full view distance (SNIPPET, https://open-rails.readthedocs.io/en/unstable/options.html).
    Takeaway: far visibility of a long object is a deliberate switch, not a default. We must choose to keep a 2.5 km
    train drawn at 6 km.
11. For our stack the cheapest train is not "many cars, culled" but "a closed-form field": car i is at arc position
    s_i(t) = head(t) - i*pitch; visibility of the whole train reduces to an interval test on s. UNVERIFIED, extends the
    existing traffic-field design.
12. Headlights and ditch lights are bright points, not lights: additive point sprites (or an emissive instance) with a size
    clamp, brightness scaled by pixel footprint, plus a soft cone on the ballast near the camera. UNVERIFIED.

## 2. Per topic

### 2.1 Rails and why they alias

Sizes (UNVERIFIED, standard gauge): head 7 cm wide, gauge 1.435 m, rail center to center about 1.5 m, tie 2.6 m long, 25 cm
wide, 0.6 m pitch (about 1,650 ties per km in North America is typical; we take 0.6 m).

Three regimes, selected by meters-per-pixel `mpp = dist * 0.0006` (UNVERIFIED):
- Near (mpp < 0.02, under about 35 m): real geometry. A rail is an extruded profile (head, web, foot) built in the vertex
  shader from a few vertices per cross-section ring, one ring per 1 to 2 m, with a normal that gives a specular head.
- Mid (0.02 to 0.3, about 35 to 500 m): a flat ribbon quad per rail, width max(0.07 m, k*mpp) with k about 1.2, and fragment
  alpha = clamp(trueWidth / drawnWidth, 0, 1) times the rail's contrast. Edge softening: smoothstep across the ribbon cross
  coordinate with half-width R of 0.5 px, as in the box-filter case of the prefiltered-lines chapter (OPENED, GPU Gems 2 ch.
  22). Do not go below about 1.2 px or the ribbon crawls.
- Far (mpp > 0.3): the two rails merge into one gauge-wide "track line" (rails plus ties plus ballast average) of width
  max(gauge, 1.5*mpp), colored as the area average of ballast, ties and rail, with its contrast against surroundings
  fading to zero by 6 km (as the real line dissolves into haze). UNVERIFIED.

Specular rail head: a polished head is a thin mirror strip. The visible glint depends on view and sun angle (the same
gold-by-angle logic our reference README measures for canola). Use a Blinn-Phong or GGX lobe with roughness about 0.25 on
a normal that points up with a slight inward tilt; anisotropic stretch along the rail is unnecessary at our sizes. The
glint is a high-frequency feature, so multiply it by the same coverage factor as in the mid regime (UNVERIFIED), or the
bright sliver will shimmer. Rails are dull and rust-brown on the sides and bright only on the head where wheels run.

No MSAA dependence: width-clamped coverage alpha plus whatever the pipeline's AA is. If we have no temporal AA, the clamped
width keeps a rail stable under camera motion because its screen width never goes below 1.2 px.

### 2.2 Ties (sleepers)

Near: instanced boxes (12 triangles, or 5 visible faces) with per-instance jitter from a hash of tie index (small yaw,
tiny offset, slight height); at 0.6 m pitch and a 120 m near radius that is 200 ties per track side direction, 400 per
direction counting both sides: about 400 instances per track within radius (UNVERIFIED). This is far under the instance
budgets the grass field already pays.

Mid and far: no geometry. Tie contribution becomes a pattern on the ballast ribbon along track arclength u: darkness
= duty * (1 - filteredStripe). Using the iq approach (OPENED, filterable procedurals): with period P = 0.6 m, tie width
d = 0.25 m, antiderivative of the periodic box is
I(x) = floor(x/P)*d + min(fract(x/P)*P, d). Filtered tie coverage = (I(u + w/2) - I(u - w/2)) / w with w = mpp * projection
factor along the track (the foreshortening: as the track recedes, w along the track is large, mpp/sin(grazing angle)).
That formula goes to the mean duty cycle d/P = 0.42 when w >> P, so the pattern fades to a plain average tone with no
moire. Cost: two floors, two fract, two min per fragment (UNVERIFIED, trivial).
Transition near to mid: blend the instanced boxes out over 100 to 140 m while the pattern fades in; because both agree
at 0.42 coverage on average there is no visible pop (UNVERIFIED, test in the harness).

Foreshortening is the real enemy: at grazing angles the along-track footprint grows without bound, so even at 100 m the
ties are already averaged. We expect the pattern to be visible only inside about 80 m in practice (UNVERIFIED).

### 2.3 Ballast as a profile ribbon

A ballast bed is a trapezoid cross-section: top width about 3.4 m, slope 1.5:1 to a base about 5.5 m, shoulder 0.3 m under
the tie top. Build it as a ribbon along the curve with 6 to 8 cross-section vertices per ring (crown, shoulders, toe, and
two more for a ditch), ring spacing 2 m near, 10 m mid, 40 m far (UNVERIFIED). This is the Open Rails idea of a swept
profile (SNIPPET) and avoids the cost TSW players report for 3D ballast (SNIPPET).

Shading: albedo grey-brown with low-frequency value noise in world space (two octaves), normal perturbation for near stones
only (normal from noise gradient, no displacement, so we never pay for POM), and noise octaves faded by distance using the
same mpp so the high octaves turn to their mean. The roadbed meets the terrain with a soft edge blend into the
surrounding grass (a world-space alpha on the toe), otherwise the trapezoid looks pasted on. Embankment height comes from
the terrain function where our valley and field layers already define the height; the rail layer reads the same height
and adds the ribbon at height + bed crown. UNVERIFIED, depends on the terrain API.

Far: the ballast ribbon is already the "track line" of 2.1, so there is no separate far object.

### 2.4 A long train as a field

Car records from a time function, no simulation. Take head arc position h(t) = h0 + v*t on a loop of length L (v constant
or a smooth slow-down pattern; acceleration is not needed, the owner said so). Car i occupies
[h(t) - (i+1)*pitch + gap, h(t) - i*pitch] with pitch about 20 m for a mix (locomotives 22 m, cars 17 to 20 m). Per-car
properties come from hash(seed, trainId, i): type (boxcar, hopper, tank, container well, flatcar), color, rust, load level,
length. A deterministic length table needs a prefix sum for exact s_i; to stay O(1) per car without a table, use fixed
pitch plus a per-car length within the pitch (the gap absorbs the variation, 1 to 3 m). UNVERIFIED, a design choice.

Position on curve: for a loop, s mod L; evaluate the road curve at s (position, tangent, bank). We already do this for cars
on the highway, so reuse that code. Orient each car with the tangent evaluated at the car center and at each truck
(bogie) center about 12 m apart so the body chords across curves: yaw from the vector between the two truck positions,
pitch likewise. This looks right on curves for almost no cost (UNVERIFIED, standard railway kinematics).

Tiers (distances are our starting guesses, UNVERIFIED):
- Tier A, detailed, within 150 m: body from a parametric template (box with roof, side ribs from a procedural normal, door
  and ladder detail, tank barrel as a cylinder with 12 segments, hopper as a wedge), couplers (a small box between cars),
  two trucks per car with 4 wheels each (small cylinders, 8 sides) and axle. About 60 to 150 triangles per car and about 10
  cars visible: under 2,000 triangles.
- Tier B, boxes, 150 m to about 2 km: one box per car (12 triangles, or two merged cars) plus a darker underbody strip
  (a second box) to give the gap/shadow feel; wheels dropped, couplers dropped, details by per-instance color only. About
  120 cars at most: 1,500 triangles.
- Tier C, ribbon, beyond about 2 km: the whole train collapses to a single long ribbon along the curve from the tail to
  the head with a per-fragment color lookup by car index (a hash function of floor(u/pitch)) and a periodic gap darkening
  filtered with the same antiderivative trick as ties (OPENED technique, new application). At 3.6 m per pixel at 6 km
  a car is 5 px long and the gap about 0.5 px, so the gap fades out entirely by there. One draw call, a few hundred
  vertices. This follows the single-draw-call guidance for far objects (SNIPPET, MSFS docs).

Tier assignment is per car from its distance to the camera (camera-space distance of the car center): instance buffers are
built in a compute pass or by instanced attribute functions that return a degenerate (zero-scale) matrix when the car is
outside the tier's range. Simplest in our stack: each tier is one InstancedMesh with count = N_cars and the vertex shader
collapses the instances that do not belong to the tier (UNVERIFIED, cost: N_cars vertex invocations times the tier
vertex count; for 150 cars and 12 vertices this is trivial, for tier A with 120 vertices it is 18,000 vertex invocations
wasted on collapsed instances, so cap tier A at 24 instances by indexing the nearest cars through an arithmetic mapping:
instance k is car index c0 + k, with c0 derived from the camera's projected arclength on the track, no culling needed).

Visibility: the train is an interval of arclength [tail, head]. Test it against the camera frustum by the curve points at
the endpoints and a few samples; for a mostly straight 6 km view this is at most one tier-C ribbon plus the intersecting
sub-interval for tiers A and B. UNVERIFIED.

### 2.5 Schedule as a field; double track

A line is an infinite or looped curve. Trains are periodic in time: train j of a lane launches at
t_j = phase_lane + j*period_lane + jitter(hash(j)) and has head position v*(t - t_j) from lane start (infinite line) or
mod L (loop). The set of trains alive at time t is a small integer interval j in [floor((t - T_total)/period), floor(t/period)]
where T_total is the end-to-end travel time (UNVERIFIED), at most 3 to 4 candidates, each evaluated independently with no
state. Randomness per train (length 0.5 to 3 km, car mix, speed within 8 percent) is hashed from (seed, lane, j).

Two directions on a double track: give each direction its own lane (its own centerline offset by 4.4 m). Trains in different
lanes never occupy the same track, so there is no overlap rule between lanes. Within one lane two trains cannot overlap if
their spacing is guaranteed: choose period_lane > (maxLength + headway)/v, i.e. enforce
spacing by construction through the period rather than a runtime check (UNVERIFIED). A passing event, where the opposing
train meets us near the camera, is then just two independent functions that happen to coincide spatially, no code for it.
On a single-track line with sidings we would need a pass schedule, but double track is cheaper and visually better; we
recommend it (UNVERIFIED design choice).

### 2.6 Headlights, ditch lights, dusk

Locomotive headlight: one bright point at the nose, 1 to 2 ditch lights low on either side of the nose, a rear red marker on
the tail car. Render each as a billboard quad with size = max(trueSize, 2 px) and intensity = trueIntensity * min(1,
trueSize/2px)^2 (energy conserving, UNVERIFIED), additive, with a small radial falloff and optional star spikes only
within 300 m. Because they are bright and tiny, they are the best cue for a distant train at dusk and our view carries them to
6 km: at that range a headlight stays visible as a 2 px point, which is what the real eye sees. Bloom, if we have it,
will amplify; keep the peak values in a range the tone mapper handles (UNVERIFIED).
Near-field headlight cone on ballast and ties: a screen-space or world-space soft ellipse term added to the ballast and
car-front lighting, evaluated in the shaders that already shade ballast, no real light needed. Flicker none.

### 2.7 Shadows and dust

Ballast shadow under a train: a darkening decal, analytically a rounded box in train-aligned space, applied in the ballast
shader. Use per-car boxes within 150 m (a loop over the 3 nearest cars is enough), and a long soft-edged box for the tier-B
train, ignoring the sun's lateral offset beyond a shear by the sun direction. Between the rails under the car, an ambient
occlusion term (UNVERIFIED). Rail and tie shadow from nothing: ties get a contact darkening through a fixed vertical gradient.
Dust: optional, one billboard sheet per locomotive leaving a trailing translucent plume; skip in the first pass (UNVERIFIED).

## 3. Recipe

Cost numbers are estimates (UNVERIFIED) to be measured with `window.fields` frame-time before trusting them.

1. Track curve: reuse the highway road-curve evaluator for the track centerline (position, tangent, bank, arclength). Rail
   lanes are curve offsets.
2. Track ribbon (ballast plus rails plus ties) as one vertex-built strip: ring spacing from mpp, ring vertices for the ballast
   profile (8). One draw call per lane. Budget: 1 km of mid detail is 100 rings x 10 vertices, tiny; with a 6 km far
   ribbon at 40 m spacing it is 150 rings. Expected GPU time under 0.15 ms.
3. Fragment shader: one function `trackColor(u, v, mpp)`. Inside it, rails as clamped-width coverage, ties via the filtered
   stripe, ballast noise with two octaves faded by mpp, specular glint scaled by coverage. About 40 ALU ops. At 5120x1440 the
   track covers well under 3 percent of pixels even with the near strip; estimate under 0.2 ms.
4. Near geometry (within 35 m): 3D rails extruded (4 vertices per profile corner) and about 60 tie boxes, instanced, for the
   camera's neighborhood. Under 0.05 ms.
5. Train: three instanced meshes, tiers A (24 instances, 100 triangles), B (150 instances, 12 triangles), C (one ribbon).
   The head position and per-car parameters are TSL expressions of time (uniform) and the instance index. Estimate
   under 0.3 ms total.
6. Lights: instanced billboards for headlights and markers, additive; 6 to 12 instances for visible trains. Under 0.05 ms.
7. Shadow decal: in the ballast fragment shader, loop over the three nearest cars. Under 0.05 ms.
8. Schedule: per-lane `activeTrains(t)` returning at most 4 records (head arclength, length, color seed, direction), computed
   once per frame on the CPU and pushed as uniforms. Zero GPU cost.

Overall expectation: about 0.5 to 0.8 ms (UNVERIFIED), a tenth of the frame. Build order for a first look: ribbon with
clamped rails and filtered ties (the aliasing story), then tier-B boxes on a schedule, then tier A and C, then lights.
Measure shimmer by capturing two shots one pixel of camera motion apart and diffing them with the `fields` MCP diff.

## 4. Open questions

- Persson's "Wire Antialiasing" (GPU Pro 5) may give a better width and alpha rule than our energy-conserving coverage; it is
  the first thing to read if we can get the text.
- Does the pipeline have temporal AA or only MSAA? That changes the minimum rail width (1.2 px is the no-TAA guess).
- Does a mid-distance rail want a slight dark halo or lighter tone against the ballast? Needs a look at the reference photos
  in `reference/README.md` for how real rail lines read at 1 to 3 km (the answer may be that at distance they read as a
  thin light line from the head glint, not a dark line).
- Where should the track sit relative to terrain, embankment or at-grade with cuts? Depends on the terrain layer API.
- Tie period moire under a camera that follows the track exactly down its axis: foreshortening may alias the filtered
  pattern if the derivative estimate along the track is wrong. Verify with an axial camera path.
- How many distinct car types do we need before the tier-B boxes look too uniform? A hash-driven color and roof shape may
  be enough; a visual check at 500 m to 1 km decides.
- We found no source on how Train Sim World, Derail Valley or OpenBVE draw trains at long range; if the owner knows a
  postmortem or GDC talk, it would replace the UNVERIFIED sections of 2.4.
- Whether the sun's low angle at dusk makes the rail head glint the dominant feature of the whole scene; if so, the
  specular term deserves its own research note.
