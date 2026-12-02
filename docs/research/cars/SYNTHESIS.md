# Cars on Highway 1: synthesis

Sources: `01-highway1-traffic.md` (geometry, volumes, mix, speeds, colors), `02-procedural-vehicles.md` (dimensions,
body template), `03-stateless-traffic.md` (traffic as a pure function of time), `04-car-rendering.md` (paint, glass,
LOD, shadows). Written 2026-12-02. The lead review at the top wins.

## Lead review v2: the vehicle overhaul (2026-12-02)

Round 1 of the overhaul research: `05-fleet-silhouettes.md` (the real fleet as measured shapes), `06-procedural-geometry.md`
(how to build vehicles from code and draw them), `07-vehicle-shading.md` (paint, glass, metals, distance),
`08-truck-anatomy.md` (rig parts, Canadian rules, night lamps), and `../dust/04-plume-audit.md`. Matt (2026-12-02): "our
cars kind of suck and they kind of render weird", big rigs see-through, one vehicle "giving off way too much smog".
This review wins over v1 below where they differ.

### Already fixed (committed)

- **See-through rigs** (ff7165d): the tractor's deck behind the sleeper was a 3.7 m slab running 0.9 m into the
  trailer, and the trailer nose tapered around it. Deck lowered to frame height, box bodies keep square ends.
- **Smog** (3fa6b85): it was the grid-road dust, about 3x too dense and 70 s long. Density 22 to 7, 55 s, faster coarse
  settling, `dust` is a 0-1 dryness slider. No visible exhaust on any vehicle (DPF-era fleet, constant speeds).
- **Un-hazed reflections** (6a4dd10): sky mirror and sun glint now go through `shade()` (`spec` option) before the
  haze and the knee, so a car 3 km off no longer glints at full strength.

### Decisions

1. **The camera is 30 degrees vertical** (`state.js` fov), not the 60 that v1 lanes 2 and 4 assumed: 2687 / d px per
   meter at 1440 px, so vehicles are about 2.15x bigger on screen and every LOD distance roughly doubles (lane 6).
2. **Geometry: a part kit built once on the CPU at load, per variant and LOD, drawn instanced** (lane 6). Light
   vehicles are named-ring station lofts (about 10 named ring points with duplicated crease vertices, 25-30 stations at
   the profile breakpoints, real arches, an inset greenhouse with pillars). Tractors, trailers and small parts are
   chamfered boxes, side-profile extrudes with a plan taper, lathes and tubes. Normals are vertex attributes; one-quad
   chamfer strips carrying both panel normals give the bevel highlights. Rejected: SDF meshing, subdivision, CSG,
   raymarching (lane 6 table), and the single superellipse tube (no creases, no parts, flat derivative normals).
3. **Drawing: one mega vertex/index buffer, one Mesh, indirect draws per (variant, LOD) bucket**, records in storage
   buffers as now; the canola pattern (`plant/canola.js`). Risk to check first: non-zero `firstInstance` in indirect
   draws is untested in this repo (lane 6, 6.10).
4. **LODs from generator flags, not decimation.** LOD0 to 30 m (everything), LOD1 to 120 m (no handles, slats, nuts),
   LOD2 to 500 m (body, greenhouse, wheel prisms, lamp quads), LOD3 beyond (a 12-120 triangle hull). 10% hysteresis;
   switch by the distance to the body's nearest point. Worst frame about 135k triangles; budget **0.7 ms** for all
   traffic at the worst camera (today 0.3 ms), measured, not estimated.
5. **A garage view comes first**: every variant in a row under neutral light, plus side, front and plan ortho shots
   through `window.fields`, so a proportion edit is seconds from a look (lanes 5 and 6). The look is tuned there.
6. **Proportions from lanes 5 and 8**, measured where OPENED: tractor 8.6 m (bumper to front axle 1.36 m, wheelbase 6.0
   m, cab width 2.1-2.27 m, raised roof 4.05-4.08 m, day cab 3.03 m plus deflector); 53 ft van 16.15 m, floor 1.1 m,
   kingpin 0.91 m from the nose, flat front with 0.12 m corner radius, tandem center 2.8-3.6 m from the rear (Canadian
   12.5 m wheelbase cap); Super B lead 8.6 m with a tridem, pup 9.2 m with a tandem (30% tridem), top 3.66 m, hopper
   cones to 0.56 m; pickups with the beltline, cowl and bed rail together at about 0.72 H.
7. **Chains hang from hitch anchors**, not "length minus 0.9": trailer nose = tractor fifth wheel minus the trailer's
   kingpin distance. **Cab-to-trailer gap 1.1 m (AUTO)**: lane 8 has 0.9-1.1 m (International's 36 in guidance) and lane
   5 derives 1.5 m from one VNL; photo check pending.
8. **Fleet mix reweighted** (lane 5 table, Canadian 2025 sales): crossover 0.22, pickup 0.20, sedan 0.10; trucks mostly
   dry vans and reefers, hoppers about 12 of 100 trucks (not 32), plus flatbeds. New archetypes in order: aero day cab,
   reefer (a flag on the van), flatbed or step deck with load, long-hood conventional; later tanker, livestock pot,
   tandem grain truck.
9. **Wheels: real counts.** Tractor 10 tires (2 steer, 8 drive as duals), van 8, Super B 30 (34 with a tridem pup).
   A dual pair is one wide instance with a groove; tire, rim and hub are lathes per wheel type and LOD.
10. **Shading** (lane 7): vertex normals; the reflection sees the ground below the horizon (the horizon line on every
    car side); a material id per part, values from the lane 7 table (white paint 0.70 not 0.80, black 0.010 not 0.035,
    glass F0 0.077 over a graded dark cabin, single-stage sheen on trailers, aluminum, chrome, rubber, tape); geometric
    specular AA (Tokuyoshi and Kaplanyan 2021); grime by height.
11. **Night** (lane 8, OPENED Transport Canada rules): five amber lamps on the tractor roof, the red ID triplet and two
    corner lamps high on the trailer rear, side markers, and retroreflective tape lit by headlights.
12. **Underside of trailers**: dark belly band, landing gear, skirts on about 60% of vans, mud flaps, ICC bar (lanes 5
    and 8). The slot of light under a box at 300 m is part of the read, so the gap stays open behind the skirts.

### Status (2026-12-02, end of the session)

Done and committed: phases 0-2 and the tube deletion of phase 3. Every archetype is a kit in `src/cars/kits.js`
(sedan, crossover, pickup, minivan, cargo van; sleeper and day cab; 53 ft van, reefer, flatbed loaded and empty;
Super B lead and pup; travel trailer), drawn with one indirect draw per archetype. Sedan, crossover, pickup and both
tractors use lane 11's measured drawing points; minivan, cargo van, hoppers and the RV are still lane 5 proportions
(UNVERIFIED). Lathed tires with real duals. The lane 5 fleet mix. `PRESET` shrank to five columns (it feeds shadows,
lamp glows and truck wheel radii), `wheelTemplate` is now the lathed tire, so both stay.

LODs are not needed yet: at the long road view (`cam -14,-60 h6 yaw180`, 5120x1440, M1 Max) the frame is 29.1 ms with
traffic and 29.7 without, both within the run-to-run spread. Revisit with a near pass of a Super B at full width, or
if the vehicle count rises.

Phase 5, night, done: kits record their lamps (`lamp()` in `src/cars/mesh.js`: heads, tails, the red ID and corner
rows, amber front clearance lamps, amber and red side markers on vans, flatbeds and hoppers), and every record gets
its own glow sprite; heads emit in the body shader too; red tape and straps are no longer lamps. Tape
retroreflection toward the 12 nearest vehicles' headlights (a lobe about a degree wide) is verified from the
`fields.ride` driver's seat: the underride-bar tape of a van 63 m ahead returns the follower's low beams, white and red.
Rear tape (bar and upper corners, FMVSS 108) added. Phase 4 (lane 7) done: measured paint albedos, a metallic broad
lobe, geometric specular AA, panel seams, graded cabin glass.

Later the same day: the minivan (Toyota Sienna) and cargo van (Transit 148 medium roof) from lane 12's measured
profiles with measured lamp centers (`hl`, `tl`); the Super B from lane 13's Doepker geometry (lead box 8.48 m on an
11.7 m frame with the tridem at 8.13-11.18 and its fifth wheel at 10.24, the pup 1.3 m behind the box, walls 1.58 to
3.48 m under a hood to 3.66 m); wheel tubs close every light vehicle's arches; the truck mix from lane 13's Highway 1
counts (Super B 21% of trucks -> 6%, vans up). The long-hood conventional (Peterbilt 389 from lane 13 section 3:
8.45 m tractor, level hood to 2.07 m, upright grille and 15 degree windshield, 72 in flat-top sleeper to 3.31 m, polished
tanks, twin stacks, sweeping fenders) as a sleeper and a day cab, in four kinds that take about 10% of tractors and
about 30% of flatbeds (`KINDS` 12-15).
The Turnpike double (`KINDS` 16, 12 per 100 trucks, taken from the single vans): two 53 ft vans in one fleet color on a
tandem converter A-dolly from Strick's ordering guide (DOLLY-PS 8/21, OPENED: eye 0.87 m up and 2.49 m ahead of the
fifth-wheel center, fifth wheel 1.205 m, axles 1.245 m apart, 295/75R22.5 duals), the eye 0.4 m behind the lead's
sill on its pintle hook: boxes 2.0 m apart, 40.2 m overall against Saskatchewan's 41 m. Lane 13 section 8 says "53 ft
plus a 28 ft pup", but its own Headingley count is the 9-axle Turnpike (3 + 2 + 2 + 2), which is two 53s; we built that.
Then the rest of lane 13: fuel tankers (polished oval barrels 2.44 x 1.85 m with dished heads and a 0.2 m double
taper; a B-train on the Super B's hitch and a 13.4 m semi; 5 per 100 trucks), the livestock pot (belly to 0.45 m,
air-slot rows under posts every 21 in, a 3.2 m spread tandem; 1.5), and the tandem straight grain truck (an
UNVERIFIED box-and-cab composition from dealer listings; 1 per 100 in July, a twentieth of grid traffic). Their weight
came out of the sleeper + van kind. Tractor per body follows 13 section 7.2.
Dumps from lane 14 (`14-prairie-dumps.md`): the aluminum end dump in its tandem (8.15 m) and tridem (10.36 m)
lengths, a tub to 2.78 m under a black tarp hump with the gate standing over the rim, and the Manac bottom dump traced
from its drawing (12.72 m, the 4.88 m box between two trusses, the hopper down to 0.45 m), 2.7 per 100 trucks; the 0.3
B-train end dump is folded into the tandem.

Left, in order:
1. Photo checks from `reference/drive/` (cab gap, mix, skirt share): blocked until the photos are on hopper.

### Phases (sequencing, not durations)

0. Garage view and ortho shots in the harness; `src/cars/mesh.js` primitives; `atlas.js` mega-buffer with indirect
   draws; one sedan through it beside the old tube; confirm `firstInstance`.
1. Light-vehicle kit: sedan, crossover, pickup (two boxes), minivan, cargo van.
2. Heavy kit: sleeper and day cab tractors, 53 ft van and reefer, flatbed, Super B; hitch anchors; real wheels.
3. LODs, bucketing, hysteresis; frame time at the near-pass and far-traffic cameras against 0.3 ms; delete the tube,
   `PRESET` and `wheelTemplate` in the same commit.
4. Shading per lane 7 phases 1-5.
5. Night lamps and tape.
6. Tune proportions against the reference photos (never ends).

### Round 2 research (open)

- Body-type and tractor shares from Matt's own Highway 1 photos (`reference/drive/`, local only).
- Side-profile control points for the top sellers and the Cascadia/T680 from dimension drawings (body-builder books),
  to replace the UNVERIFIED hood, cowl and beltline numbers.
- The cab gap (1.1 vs 1.5 m) from photos.

## Lead review (the decisions)

1. **Traffic is a field.** Per lane, every vehicle follows a time-shifted copy of one trajectory (lane 3): position
   `z = +-(t - t_k) W`. Vehicles in one stream can never overlap, any frame at any t is a pure function, and the
   vehicles near the camera come from an index window found by inverting position to entry time. CPU float64 builds the
   records each frame (40-80 vehicles in view); the GPU shapes and shades them.
2. **v1 runs on our existing two-lane road** (one stream per direction, constant lane speed, no passing). Real Highway
   1 in Saskatchewan and Manitoba is four-lane divided (lane 1, OPENED). The divided highway is the follow-up, and it
   is also what makes passing cheap (lane 3: lanes at different speeds pass by relative motion, no lane changes).
3. **Volumes and mix from the counts** (lane 1): July about 130% of AADT, about 6,300 vehicles a day at the Manitoba
   border, trucks about 35% (single 53 ft vans about 2:1 over B-trains), light vehicles about 55% cars and 45% pickups,
   SUVs and vans. Default `trafficDensity` 0.3 of 9 s slots, clusters of 1-3 at 1.8-2.8 s, about 180 vehicles per hour
   per direction. Speed 110 km/h (posted; spot means 112 cars, 104 trucks).
4. **Bodies are one lofted superellipse template** (16 stations x 16 ring vertices) shaped in the vertex shader from
   per-archetype presets (lane 2): sedan, crossover, crew-cab pickup, minivan, cargo van, sleeper tractor, 53 ft van,
   grain hopper, travel trailer. Vehicles are chains of bodies (semi = tractor + van; B-train = tractor + 2 hoppers;
   pickup + RV). Wheels are a second instanced mesh, spun by distance / radius; a soft blob shadow sits under each body.
5. **Shading** (lane 4): `shade()` plus one hand-written clearcoat lobe (Schlick F0 0.04, the sky in the mirror
   direction from the atmosphere LUT, a sharp sun glint that gives cars away at range), opaque dark glass, dust on the
   lower body, grille and lamps as masks. No `MeshPhysicalNodeMaterial`.
6. **Paint** from 2025 North American shares (lane 1): white 30, black 20, gray 21, silver 9, blue 9, red 7; trailers
   white, silver, red or blue; hoppers galvanized.
7. **Deferred:** the divided highway and passing, LODs and impostors (0.3 ms now, not needed), headlight cones at
   dusk, brake lights, articulation on curves (the road's curve is gentle), motorcycles.

## Adopted and rejected

- Adopted: Newell-style shared trajectories (closed form, no overlaps), Cowan-like clusters, superellipse loft from
  presets, instanced wheels, analytic clearcoat lobe.
- Rejected: agent simulation and spawn/despawn rings (state; breaks byte-identical frames), per-car random speeds in
  one lane (they catch each other), MeshPhysicalNodeMaterial (full physical lighting path for one lobe), copying
  Shadertoy car code (license).

## Open

- Median and lane widths of the divided highway (lane 1 found none).
- Grain trailer and tractor dimensions beyond the provincial limits (lane 2, UNVERIFIED).
- Platoon size behind trucks and passing frequency (no source).
