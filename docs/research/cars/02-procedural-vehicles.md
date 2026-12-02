# Research lane 2: procedural vehicle variety

Scope: how we generate a believable spread of North American vehicles from parameters, cheaply, in three.js r187 WebGPU + TSL, with no asset files. Date: 2026-12-02.

Status tags: **OPENED** = page fetched and read. **SNIPPET** = search summary only. **UNVERIFIED** = from general knowledge or derived by us, no source read. Unit conversions are ours (1 in = 0.0254 m). Dimensions are for 2025 US-market trims unless noted; trim spread is a few percent, which is below what a procedural generator needs.

## 1. Top findings

1. **Class dimensions are tight; variety comes from proportions, not size.** A Civic (4.69 m), RAV4 (4.60 m), F-150 SuperCrew 5.5 ft (5.89 m) and minivan (5.17 to 5.19 m) differ mainly in height, wheelbase-to-length ratio and hood/cab/bed split. Source for pickup: https://www.kbb.com/ford/f150-supercrew-cab/2025/specs/ (OPENED: 232 in long, 145 in wheelbase, 95.7 in wide with mirrors). Civic: https://www.truedelta.com/Honda-Civic/specs-109 (SNIPPET: 184.8 x 70.9 x 55.7 in, wheelbase 107.7 in). RAV4: https://www.kbb.com/toyota/rav4/2025/specs/ (SNIPPET: about 181 x 73 x 67 in, wheelbase 106 in).
2. **Saskatchewan legal envelope is exact and we can use it for trucks.** Width 2.6 m, height 4.15 m, single vehicle 12.5 m, other combinations 23 m, A or C train 26 m, B-train 27.5 m. https://sgi.sk.ca/pro-driver/-/knowledge_base/pro-drivers/vehicle-dimensions (OPENED). The 27.5 m B-train limit was raised from 26 m in 2015: https://www.saskatchewan.ca/en/Government/News-and-Media/2015/October/27/Commercial-Trucking-Rules (SNIPPET).
3. **53 ft dry van is 636 in x 102.36 in x 13 ft 6 in** (16.15 x 2.60 x 4.11 m). https://www.hyundaitranslead.com/product/dry-van/original (OPENED). Height equals the US legal max; Saskatchewan allows 4.15 m, so the same box is legal in Canada.
4. **Tire diameter is computed, not looked up.** D = rim + 2 x width x aspect. 225/65R17 gives 724 mm, which matches a RAV4-class crossover. https://www.tirerack.com/upgrade-garage/common-tire-sizes (SNIPPET for the formula and the 724 mm worked example). Motorcycles: Road Glide 130/60B19 front and 180/55B18 rear, rims 483 and 457 mm, wheelbase 1,625 mm, length 2,410 mm. https://www.harley-davidson.com/ap/en/motorcycles/road-glide.htm (SNIPPET). Gold Wing wheelbase 1,695 mm, 18 in front and 16 in rear: https://hondanews.com/en-US/releases/release-17db0ac392e05757a316a01194022e82-2024-honda-gold-wing-specifications (SNIPPET).
5. **Traffic cars need far fewer triangles than intuition says.** A city-builder budget thread proposes LOD0 2,500, LOD1 1,250, LOD2 400, LOD3 100 triangles. https://forums.unrealengine.com/t/what-budget-of-triangles-per-lod-per-car-for-a-city-builder/778489 (SNIPPET). Unity's guidance is roughly 100/50/25/10 percent of LOD0. https://unity.com/glossary/level-of-detail (SNIPPET). Our own screen-size calculation (section 2.5) says a car beyond about 200 m is under 30 px long at 5120x1440, so triangle count stops mattering there.
6. **Distant vehicles want a baked proxy, not cut polygons, and speed hides LOD pops.** https://developer.microsoft.com/games/articles/2025/12/level-of-detail-vehicle-models-simplygon/ (SNIPPET). Same article: put detail at the rear of the car, since that is what a follower sees. For us the rear is what an oncoming-lane viewer sees leaving and the front is what they see arriving, so both matter.
7. **Existing procedural car generators confirm the parameter set.** Geometry Nodes add-ons expose body shape, width, length, window count, wheels, rims, tires and decals, with seeded output: https://blenderartists.org/t/procedural-npr-car-generator/1645186, https://superhivemarket.com/products/car-generator-stylized/docs, https://superhivemarket.com/products/vehicle-forge (all SNIPPET). We found no Houdini vehicle tool and no open paper on traffic-car generation (UNVERIFIED absence). The older academic route is a few cross-sections shaped with splines and blended between base models: https://researchoutput.ncku.edu.tw/en/publications/form-creation-for-automobile-design/ (SNIPPET).
8. **Vertex pulling from instance data is standard and needs no compute pass.** WebGPU samples read vertex data from a storage buffer by `vertex_index`: https://gist.github.com/greggman/6e8f65501e75c484fb5590be9a80f06d, with a general explanation at https://webglfundamentals.org/webgl/lessons/webgl-pulling-vertices.html (both SNIPPET). Bevy's write-up describes per-instance data indexed from a derived value: https://www.github.com/superdump/bevy-vertex-pulling (SNIPPET). We found no published car mesh built this way (UNVERIFIED absence), so the car template is our own, same family as our plants and trees.
9. **SDF "car" demos are an idea source for shape grammar only.** Inigo Quilez's primitives list (rounded box, ellipsoid, capped cylinder, smooth union) is the vocabulary: https://iquilezles.org/articles/distfunctions (SNIPPET). We did not locate a specific Shadertoy car (CC BY-NC-SA, ideas only anyway). We do not raymarch cars; we use the same primitives as a mental model for a lofted mesh.
10. **Lights: the legal rules give placement for free.** Headlamps at least 22 in (0.56 m) above ground, parking and turn lamps down to 15 in (0.38 m): https://www.nhtsa.gov/node/144326 (SNIPPET from the interpretation letter). The upper limits (54 in headlamp, 72 in tail) are UNVERIFIED; we use them only as a sanity check. Tractor-trailers: yellow front clearance lamps high on the cab, red rear clearance lamps at the widest rear point, amber side markers front, red side markers rear, amber intermediates on long trailers, white/yellow/red conspicuity tape optional in Canada. https://tc.canada.ca/en/road-transportation/publications/trailers-federal-lighting-equipment-location-requirements and https://tc.canada.ca/sites/default/files/2025-05/108_tsd_rev_r8_en-web.pdf (SNIPPET).
11. **Tractor cab options are modular, so a truck is a kit.** Cascadia day cab or mid-roof sleeper at 116 or 126 in bumper-to-back-of-cab, sleepers 48/60/72 in; T680 roof heights 40/52/76 in; 579 UltraLoft 44/58/72/80 in; cab width about 82 to 83 in. https://www.internationalusedtrucks.com/semi-truck-dimensions/ (OPENED) and https://freightliner.com/trucks/cascadia/specifications/ (SNIPPET). Whole-rig average 72 ft x 8.5 ft x 13.5 ft is on the same OPENED page.
12. **Paint and detail variety is cheap if it is a palette plus a few switches.** The common game approach is shared meshes with palette swaps and decals (SNIPPET-level consensus from the Simplygon and city-builder threads above, no single authoritative page). We make variety from continuous shape parameters, a 20-color paint table, and per-instance switches, so no two neighbors match.

## 2. Per topic

### 2.1 Archetypes and proportions

Reading the dimension table (section 3): a compact sedan is low (0.30 height/length), a crossover is tall and short (0.37), a pickup is the largest light vehicle (0.33 height/length with 0.63 wheelbase/length), a minivan is long and tall (0.34), and a full-size van is a tall box (0.42). Wheelbase/length stays between 0.57 and 0.64 for everything except motorcycles (0.67) and the tractor.

Useful ratios for the generator (all derived by us from the table, so treat as DERIVED, not sourced):

| Archetype | wheelbase / length | height / length | width / length | front overhang / length | rear overhang / length |
|---|---|---|---|---|---|
| Compact sedan (Civic) | 0.583 | 0.301 | 0.384 | about 0.17 (UNVERIFIED) | about 0.19 (UNVERIFIED) |
| Crossover (RAV4) | 0.585 | 0.370 | 0.403 | about 0.19 (UNVERIFIED) | about 0.19 (UNVERIFIED) |
| Pickup crew cab short bed | 0.625 | about 0.33 (height UNVERIFIED) | 0.34 body (UNVERIFIED) | about 0.17 | about 0.21 |
| Minivan (Pacifica) | 0.595 | 0.342 | 0.390 | about 0.17 | about 0.24 |
| Cargo van (Transit high) | 0.559 | 0.418 | 0.308 body (UNVERIFIED) | about 0.14 | about 0.30 |

Pickup sub-proportions (UNVERIFIED, from typical crew-cab layouts, to be checked against a spec drawing): hood about 28 percent of length, cab about 30 percent (crew cab), bed about 28 percent, remaining is bumpers and overhangs. Bed box length for the 5.5 ft bed is 5.5 ft (1.68 m) nominal and 50.6 in (1.29 m) wide between wheel wells: https://www.ford.com/trucks/f150/2025/specs/ (SNIPPET).

Ground clearance: pickups 8.2 in (0.21 m) min running (SNIPPET Ford), 9.4 in on STX/Tremor and 12 to 13 in on Raptor (OPENED KBB). RAV4 8.4 to 8.6 in (SNIPPET). Cars about 5 to 6 in (0.13 to 0.15 m) (UNVERIFIED).

Prairie mix (our judgment, not sourced): pickups and crossovers dominate in Saskatchewan, so weight the spawn table roughly pickup 30, crossover 28, sedan 14, minivan 6, cargo van 4, semi 14, B-train 3, RV 1, motorcycle 1 (UNVERIFIED, a starting guess to tune by eye against Matt's photos).

### 2.2 Trucks and trailers

- Tractor: conventional long-nose. Cab width 82 to 83 in (2.08 to 2.11 m) (OPENED internationalusedtrucks, SNIPPET Overdrive). Bumper-to-back-of-cab 116 or 126 in (2.95 or 3.20 m) (SNIPPET Freightliner). The Australian Cascadia spec sheet gives a 3,030 mm cab height and wheelbases from 4,425 mm (non-sleeper) to 5,875 mm (sleeper), 6x4 (SNIPPET, different market, treat as a lower bound). A North American sleeper tractor wheelbase of about 6.0 to 6.6 m (about 236 to 260 in) and overall length of about 7.3 to 7.9 m is UNVERIFIED but consistent with the whole-rig numbers below. Overall tractor height with roof fairing about 4.0 m: the eCascadia is listed at 157.4 in (4.00 m) with a roof deflector (SNIPPET). The 13 ft 6 in cap (4.11 m) governs the trailer, so the tractor fairing sits just below the trailer roof.
- Tires: 11R22.5 or 295/75R22.5 is about 1.0 to 1.05 m diameter (UNVERIFIED, from memory). Trailer axle spread about 1.22 m (4 ft, tandem) and kingpin setback about 0.9 to 1.1 m (UNVERIFIED; Hyundai Translead page OPENED did not list either).
- Whole rig: 72 ft (21.9 m) average length for US semis (OPENED). Single trailer combination in Saskatchewan caps at 23 m (OPENED), so a 53 ft trailer on a 6.3 m tractor lands near 20.5 to 21 m.
- B-train grain trailer: overall 27.5 m max, width 2.6 m, height 4.15 m (OPENED SGI). The 2013 regulations summary gives a 20 m box length limit for A, B and C trains and a 6.25 m rear-trailer wheelbase for post-1988 B-trains (SNIPPET, pre-2015, may be outdated): https://bigtruckguide.com/wp-content/uploads/2013/11/SK_Truck_Regs.pdf. Typical prairie grain B-train: tractor, lead hopper trailer about 11 to 12.5 m long (the lead trailer carries a fifth wheel over its rear axles), rear hopper trailer about 9 to 10 m, eight to nine axles, round-topped hopper bodies about 3.9 to 4.1 m tall, often with a roll tarp. These box lengths and the axle count are UNVERIFIED; we found no grain-trailer spec page, so size them so total length is 25 to 27.5 m and check against a photo.
- Reefer: same 53 ft x 102 in box with a front-mounted refrigeration unit (about 0.5 m deep, UNVERIFIED) and a slightly lower interior but identical exterior (SNIPPET CCJ trailer focus: https://ccjdigital.com/business/article/14924689/ccj-trailer-focus-refrigerated).

### 2.3 RVs and motorcycles

- Travel trailer: width up to 8 ft (2.44 m), height 7 to 12 ft (2.1 to 3.7 m), fifth wheels 11.5 to 13.4 ft tall (3.5 to 4.1 m), fifth-wheel length 25 to 45 ft; the pin box reaches 3 to 5 ft over the truck bed. https://blog.campingworld.com/learn-to-rv/practical-fifth-wheel-weights-dimensions-you-need-to-know/ and https://rvshare.com/blog/rv-dimensions-explained/ (both SNIPPET). Class A and C motorhomes are not covered; we skip them in v1.
- Motorcycle: touring bike length 2.41 to 2.58 m, wheelbase 1.63 to 1.70 m, wheels 16 to 19 in rims. Width 0.9 to 0.95 m and height 1.3 to 1.4 m are SNIPPET from a single comparison site (https://www.autocarindia.com/compare-bikes/harley-davidson-road-glide-special-vs-honda-bikes-gold-wing-gl1800), so UNVERIFIED. A rider adds about 0.5 m of height above the seat (seat height 720 mm, SNIPPET).

### 2.4 Procedural modeling techniques

**Side profile + width profile extrusion.** Define a side silhouette as a polyline or spline of (x, z) key points: front bumper bottom, hood leading edge, hood/windshield base, windshield top (roof front), roof rear, rear window base, trunk or tailgate top, rear bumper. Each station along x gets a bottom height, a beltline height and a roof height. A second profile gives half-width along x (narrow at the nose and tail, full through the cabin, tumblehome above the beltline). Extrude: for each x station, build a cross-section ring from bottom, side, shoulder, greenhouse and roof. This is the lofted-cross-section method that car-body papers use (SNIPPET NCKU, SAE 2005: https://saemobilus.sae.org/content/2005-01-1564), simplified to key-point lerp.

**Superellipse / rounded box.** The cross-section is a superellipse |y/a|^n + |z/b|^n = 1 with n between 2 (oval) and 6 or more (boxy). Low n at the nose and roof edges, high n through the doors. One extra parameter per archetype gives the "boxy truck vs. soft hatchback" difference. This is the same family as IQ's rounded box (SNIPPET).

**Greenhouse as an inset.** Above the beltline the section narrows by a tumblehome factor and a different material id (dark glass). Pillars are thin lit strips by fragment mask, not geometry.

**Wheels, mirrors, bumpers.** Separate small instanced meshes. Wheel arches are an analytic cutout in the fragment shader (darken a disc around each axle) or a notch in the body loft, not boolean geometry.

**How Blender add-ons structure it** (SNIPPET): parameters are overall length/width/height, wheelbase, hood/trunk length, roof curve, window count, rim style, tire profile, color. Seeded randomization over those is the whole variety engine. We copy the parameter list and drop everything that needs authored art.

**Cheap traffic variety in games** (SNIPPET consensus): shared meshes per class, 8 to 20 paint colors, decals or tint masks for details, per-instance scale and small proportion changes, two to four LODs, then a billboard or proxy. Our continuous parameters make each instance a distinct "model", which is stronger than palette swaps at zero extra memory.

### 2.5 Triangle budget (our derivation)

Screen footprint at 5120x1440 with a 60 degree vertical FOV: px per meter at distance d is 1440 / (2 d tan 30) = 1247 / d. A 4.7 m car is then:

| Distance | px/m | car length (px) | car height (px) |
|---|---|---|---|
| 25 m | 50 | 235 | 70 |
| 50 m | 25 | 117 | 35 |
| 100 m | 12.5 | 59 | 18 |
| 200 m | 6.2 | 29 | 9 |
| 400 m | 3.1 | 15 | 4 |

(DERIVED; the FOV is an assumption, recompute if the camera differs.) Rule of thumb: one triangle per 4 to 8 visible pixels of silhouette edge is plenty, so:

| LOD | Distance | Body tris | Wheels | Total target |
|---|---|---|---|---|
| 0 | under 60 m | 600 to 900 | 4 x 40 (12-seg tire + disc) | 800 to 1,100 |
| 1 | 60 to 180 m | 250 | 4 x 12 (6-seg) | 300 |
| 2 | 180 to 500 m | 60 to 80 (box with sloped roof) | none (dark quad strip) | 80 |
| proxy | over 500 m | 1 to 2 billboard-ish quads, a lit dot at night | none | 2 |

This sits inside the 2,500/1,250/400/100 city-builder budget (SNIPPET) and 100/50/25/10 Unity ratios (SNIPPET); we run lower because our shading is simple and traffic density is sparse (a highway, not a city). Truck units are 2 to 3 times the car budget per unit. Because the geometry is generated in the vertex shader, LOD is just "draw the template with fewer stations" using a different index buffer and the same shader, so shape stays consistent across LOD.

### 2.6 Wheels

- Overall diameter: D = rim_in x 25.4 + 2 x section_width x aspect (SNIPPET Tire Rack example 225/65R17 = 724 mm).
- Typical passenger sets: sedan 215/55R16 about 0.63 m, crossover 225/65R17 0.72 m, pickup 275/65R18 about 0.81 m (UNVERIFIED for the last two apart from the formula). Rim to tire ratio about 0.60 for crossovers and pickups, 0.70 for low-profile cars, 0.40 for 22.5 in truck tires (derived).
- Rotation: angle = distance_along_road / radius. Per instance the vertex shader takes `s` (arc length traveled) and rotates the wheel's spoke pattern by s / r. For constant-speed highway traffic this is `s = speed * time + phase`. At 120 km/h a 0.72 m wheel spins about 15 rev/s, faster than 60 fps can show without aliasing, so the correct look is a blurred disc: crossfade the spoke texture to a flat rim tone above about 4 rev/s. (DERIVED.) Highway speed is at 33 m/s, so an aliasing blend is mandatory.
- Wheel mesh: tire torus as a 10 to 12 segment ring, rim disc with a shader-drawn spoke mask (n spokes parameter, 5 or 6 typical).
- Semi trailer wheels sit in tandem pairs and are partly hidden by mud flaps and skirts; do not model individually beyond LOD0.

### 2.7 Lights

Placement (headlamps min height 22 in = 0.56 m, SNIPPET NHTSA; sides inboard of the fenders):
- Car front: headlights at 0.60 to 0.80 m high (cars), 0.9 to 1.1 m (pickups, UNVERIFIED), a pair at 38 to 42 percent of half-width outboard. Amber turn/park lamps in the bumper at 0.4 m.
- Car rear: red tail lamps at 0.8 to 1.0 m, full-width bar optional. In daytime we render them as dark red panels with a slight emissive, plus a brake flare when braking.
- Daytime running lights: Canadian vehicles have DRLs on (UNVERIFIED regulation detail), so headlights carry a small emissive in daylight.
- Trucks and trailers: 3 amber clearance lamps on the cab roof (SNIPPET Transport Canada: three, centered, 150 to 300 mm apart), red clearance lamps at the rear top corners, amber side markers front and red rear, intermediate amber on long trailers, and conspicuity tape along the lower side and rear (red/white alternating in the US, optional white/yellow in Canada, SNIPPET).
- Implementation: no geometry. In the fragment shader, mask by body-space (u, v) rectangles on the front and rear faces, and emit.

### 2.8 Vertex-shader-built geometry

Mechanism: draw a fixed template with no vertex buffer or a minimal one (index buffer only, or non-indexed `vertex_index`). The shader derives (station, ring-vertex) from `vertex_index`, reads the per-instance params from an instance attribute or storage buffer, evaluates the profile functions, and writes position, normal and a material id. Prior art for pulling by `vertex_index` is common (SNIPPET gists and Bevy above); no one we found has published a car this way. Dawn's note that with indexed draws `vertex_index` is the index value and not a triangle counter matters when deriving per-triangle data, so carry flat per-vertex material ids instead of deriving from the triangle (SNIPPET: https://groups.google.com/g/dawn-graphics/c/KDj4xw5lsvk). Our plants and trees already follow this pattern, so the car is a new template and a new parameter block, not a new mechanism.

Normals: compute analytically from the profile's derivative, or use a flat-shaded look (cheap, and low-poly cars read fine at 30 to 150 m). Smooth normals cost a second profile evaluation per vertex at station +/- epsilon.

## 3. Dimension table

Meters are converted from the source value. Wheel dia is the overall tire diameter. "est" means we estimated it.

| Vehicle | Length | Width (body / mirrors) | Height | Wheelbase | Wheel dia | Source | Status |
|---|---|---|---|---|---|---|---|
| Compact sedan (2025 Civic) | 4.69 m (184.8 in) | 1.80 m (70.9 in) | 1.41 m (55.7 in) | 2.74 m (107.7 in) | about 0.63 m est (215/55R16) | https://www.truedelta.com/Honda-Civic/specs-109 | SNIPPET, wheel UNVERIFIED |
| Midsize sedan (Camry class) | about 4.88 m | about 1.84 m | about 1.45 m | about 2.82 m | about 0.66 m | none fetched | UNVERIFIED (interpolate between Civic and Pacifica) |
| Crossover (2025 RAV4) | 4.60 m (180.9 in) | 1.85 m (73 in) | 1.70 m (67 in) | 2.69 m (105.9 in) | 0.72 m (225/65R17) | https://www.kbb.com/toyota/rav4/2025/specs/ | SNIPPET, tire from Tire Rack formula |
| Full-size pickup, crew cab, 5.5 ft bed (F-150) | 5.89 m (232 in) | about 2.03 m body est; 2.43 m with mirrors (95.7 in) | about 1.95 m est | 3.68 m (145 in) | about 0.80 m est | https://www.kbb.com/ford/f150-supercrew-cab/2025/specs/ | length, wheelbase, mirror width OPENED; height, body width, tire UNVERIFIED |
| Minivan (2025 Pacifica / Sienna) | 5.19 m / 5.17 m (204.3 / 203.7 in) | 2.02 m / 1.98 m (79.6 / 78.1 in) | 1.78 m / 1.74 m (69.9 / 68.5 in) | 3.09 m / 3.06 m (121.6 / 120.5 in) | about 0.69 m est | https://www.truedelta.com/Chrysler-Pacifica-vs-Toyota-Sienna-specs-comparison,68-275 | SNIPPET, wheel UNVERIFIED |
| Full-size van (Transit high roof, extended) | 6.70 m (263.9 in) | 2.07 m body (81.3 in); 2.47 m with mirrors (97.4 in) | 2.80 m (110.2 in) | 3.75 m (147.6 in) | about 0.72 m est | https://www.fromtheroad.ford.com/content/dam/fordmediasite/us/en/library/2025/specs/2025%20Ford%20Transit%20Technical%20Specifications.pdf | SNIPPET |
| Semi tractor, long-nose sleeper (Cascadia, T680, 579 class) | about 7.5 m est | 2.1 m cab (82 to 83 in); 2.6 m legal | about 4.0 m with fairing | about 6.0 to 6.6 m est | about 1.04 m est | https://www.internationalusedtrucks.com/semi-truck-dimensions/ and https://freightliner.com/trucks/cascadia/specifications/ | cab width OPENED; height SNIPPET; length, wheelbase, tire UNVERIFIED |
| 53 ft dry van or reefer trailer | 16.15 m (636 in) | 2.60 m (102.36 in) | 4.11 m (13 ft 6 in) | kingpin to rear axle about 12.6 m est | about 1.0 m est | https://www.hyundaitranslead.com/product/dry-van/original | length, width, height OPENED; the rest UNVERIFIED |
| Whole rig tractor + 53 ft | about 21 to 22 m (72 ft US average) | 2.6 m | 4.11 m | n/a | n/a | https://www.internationalusedtrucks.com/semi-truck-dimensions/ | OPENED (average); our sum is a check |
| Prairie grain B-train rig | up to 27.5 m | up to 2.6 m | up to 4.15 m | rear trailer wheelbase 6.25 m (old rule) | about 1.0 m | https://sgi.sk.ca/pro-driver/-/knowledge_base/pro-drivers/vehicle-dimensions | limits OPENED; layout UNVERIFIED |
| Travel trailer (25 ft class) | about 7.6 m | 2.44 m (8 ft) | 3.0 to 3.4 m est | axle about 60 percent back est | about 0.65 m est | https://blog.campingworld.com/learn-to-rv/practical-fifth-wheel-weights-dimensions-you-need-to-know/ | width and fifth-wheel height SNIPPET; rest UNVERIFIED |
| Fifth-wheel RV | 7.6 to 13.7 m (25 to 45 ft) | 2.44 to 2.6 m | 3.5 to 4.1 m (11.5 to 13.4 ft) | n/a | about 0.7 m est | same | SNIPPET |
| Motorcycle (touring, Road Glide / Gold Wing) | 2.41 m / 2.58 m | about 0.95 m est | about 1.35 m est | 1.625 m / 1.695 m | front about 0.64 m, rear about 0.66 m (derived from tire code) | https://www.harley-davidson.com/ap/en/motorcycles/road-glide.htm | length, wheelbase, tire codes SNIPPET; width, height UNVERIFIED |

## 4. Recipe

### 4.1 Shared car template

One template mesh serves sedan, crossover, pickup, minivan, van. Stations along length: S = 16 (LOD0), ring vertices per station: R = 12 (half section mirrored in the shader). That is 16 x 12 = 192 vertices and about 2 x 15 x 12 = 360 triangles for the shell, plus 2 end caps. Wheels and glass are separate (below). LOD1 uses S = 8, R = 8 (112 vertices, about 112 tris).

Per-instance parameter block (floats, packed into one `vec4` x 4 instance attribute or a storage buffer row):

| Param | Meaning | Range |
|---|---|---|
| L | overall length (m) | 4.4 to 6.7 |
| W | body width | 1.75 to 2.1 |
| H | roof height | 1.35 to 2.8 |
| wb | wheelbase / L | 0.55 to 0.65 |
| fo | front overhang / L | 0.12 to 0.20 |
| hood | hood length / L | 0.18 to 0.30 |
| cab | cabin length / L | 0.25 to 0.40 |
| bed | rear box length / L (pickup bed, van, trunk) | 0 to 0.30 |
| belt | beltline height / H | 0.50 to 0.62 |
| rake | windshield rake (run over rise) | 0.5 to 1.2 |
| rake_r | rear window rake | 0.2 to 1.2 |
| n | cross-section exponent | 2.5 to 6 |
| tumble | greenhouse inset / W | 0.05 to 0.18 |
| clr | ground clearance (m) | 0.13 to 0.25 |
| wr | wheel radius (m) | 0.31 to 0.41 |
| color id, accent, dirt | paint and wear | table and 0 to 1 |
| flags | has roof rack, tailgate type, tinted glass, dual rear wheels | bitmask |

Archetype presets (starting values, to be tuned by eye against `reference/`; sizes from section 3):

| Preset | L | W | H | wb | hood | cab | bed | belt | clr | wr | n |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Compact sedan | 4.69 | 1.80 | 1.41 | 0.58 | 0.22 | 0.30 | 0.22 | 0.58 | 0.14 | 0.32 | 3.5 |
| Midsize sedan | 4.88 | 1.84 | 1.45 | 0.58 | 0.22 | 0.31 | 0.22 | 0.58 | 0.14 | 0.33 | 3.5 |
| Crossover | 4.60 | 1.85 | 1.70 | 0.585 | 0.19 | 0.42 | 0.10 | 0.52 | 0.21 | 0.36 | 4 |
| Pickup crew | 5.89 | 2.03 | 1.95 | 0.625 | 0.26 | 0.30 | 0.29 | 0.55 | 0.23 | 0.40 | 5 |
| Minivan | 5.19 | 1.99 | 1.77 | 0.595 | 0.16 | 0.58 | 0.08 | 0.50 | 0.16 | 0.34 | 4 |
| Cargo van | 6.70 | 2.07 | 2.80 | 0.56 | 0.15 | 0.80 | 0.00 | 0.45 | 0.20 | 0.36 | 6 |

Spread per instance: draw each parameter from a normal around the preset with 2 to 4 percent sigma, seeded by instance id, so cars of one class are siblings, not clones. A "model year" scalar nudges n, belt and rake (older = boxier, n up).

Profile functions (evaluated per vertex in the vertex shader, x from 0 to 1 along length):
1. Bottom height: `clr` flat, rising to 0.3 m over the first and last 5 percent (approach and departure angles).
2. Top height `top(x)`: piecewise-linear through points at x = 0 (bumper top, 0.55 belt), fo (hood start), fo + hood (cowl, belt + 0.04), cowl + rake x (roof front, H), then roof flat, then rear window rake down to `belt` for sedan and crossover, or straight down for van, with a bed drop for pickup (cab roof, then a drop to the bed rail at belt, flat, then tailgate).
3. Half-width `w(x)`: W/2 x smoothstep ramp from 0.80 at the nose to 1.0 at the front wheel, 1.0 across the cabin, 0.92 at the tail.
4. Section ring at station x: superellipse of exponent `n`, spanning bottom(x) to top(x) and half-width w(x), with a tumblehome inset above `belt`. Ring vertex j gives angle theta_j; point = (w cos^(2/n), z0 + h sin^(2/n)) with signed powers. Mirror for the right side.
5. Material id: by ring position and x: paint below beltline, glass band above beltline between the cowl and rear window, roof paint, underbody dark. Glass is the same mesh with a different color branch, no extra draw.

Wheels (instanced separately, 4 per car, plus the shared template at LOD0 and LOD1): tire ring of 12 segments, rim disc of 6 spokes drawn by shader mask, rotation by `s / wr`, blur above about 4 rev/s. Positions at x = fo (front axle) and x = fo + wb (rear axle) along L, y = +/- (W/2 - 0.12), z = wr. Arches: a fragment darkening disc of radius wr + 0.04 on the body around each axle, inside the shell mesh, so no boolean.

Lights (fragment masks in body space): headlights at y = +/- 0.38 W/2 outward from center, z = belt x H - 0.25 (cars) to 0.55 x H (pickup); taillights the same, at the rear face; both emissive-enabled by a time-of-day uniform plus a brake bit.

### 4.2 Truck tractor

Kit of boxes, each a superellipse-loft with few stations (S = 6, R = 10): hood (long nose, 2.4 to 2.9 m, tapered), day cab or sleeper (cab depth 1.2 m, sleeper 1.2 to 1.9 m for 48 to 72 in), roof fairing (wedge that closes the gap to the trailer height), sleeper side fairings, fuel tanks (two cylinders), and chassis rails (dark strip, same mesh). Parameters: bumper-to-back-of-cab (2.95 or 3.20 m), sleeper length (0, 1.2, 1.5, 1.8 m), roof height (3.2 to 4.0 m), wheelbase (5.0 to 6.6 m), cab width 2.08 m, stack on/off, bumper style. Wheels: 2 steer wheels at 1.04 m diameter near the front axle and 4 or 8 drive wheels in tandem, rear axles about 1.3 m apart (UNVERIFIED). Lights: three amber clearance lamps on the cab roof or fairing (SNIPPET), headlights high in the grille, chrome and paint accents by material id.

### 4.3 Trailers

- 53 ft dry van or reefer: rounded box 16.15 x 2.60 x 4.11 m (OPENED), one superellipse-box template with n = 8, corner radius 0.05 m, roof rib stripes and a side skirt as shader detail; rear doors and a seam line by mask; reefer adds a front unit. Wheel groups: tandem 1.22 m apart (UNVERIFIED) set about 1.1 m ahead of the rear. Kingpin about 1.0 m behind the front (UNVERIFIED). Trailer color from 6 solid colors, with fleet-style logo bands as shader stripes only, no text and no real brands.
- B-train grain: two hopper units. Lead unit about 12 m, rear unit about 10 m (UNVERIFIED), rounded-bottom hopper body tapering below the rim, a hopper cone bump under the body at 3 spots, roll tarp as a slightly lighter top band, lead unit with a fifth wheel plate over its rear tandem. Total 25 to 27.5 m (OPENED limit). Color is mostly silver/galvanized (polished aluminum) with paint stripes. Eight or nine axles total.
- Articulation: units are placed along the road centerline by arc length: rear unit at s - (pivot-to-pivot distance), each unit oriented by the local tangent between its two pivots. Straight highway reduces this to a lateral lag of a few centimeters in curves, which is fine.

### 4.4 RV and motorcycle

- Travel trailer: box with a rounded roof loft (L 7 to 9 m, W 2.44, H 3.0 to 3.4), a front A-frame, one axle group at 55 to 62 percent back, small wheels (about 0.65 m), side window cutouts by mask, awning stripe. Towed by a pickup or an SUV: the trailer hitch point at the vehicle rear, pivot-to-axle about 6 m for a 7.6 m trailer (UNVERIFIED).
- Motorcycle: thin loft (W 0.9), 2 wheels (0.64 m and 0.66 m), a rider as a low-poly stack (torso and helmet), 3 colors. Only at LOD0 and LOD1; at LOD2 a dark dash.

### 4.5 Spawn table, seeds and costs

Seed each vehicle from the road's lane id and spawn index; archetype via the weights in section 2.1; parameters via the per-archetype sigma. Instances in one draw call per (archetype, LOD). Expected per-frame cost: with 120 cars at 70 percent LOD2 and 25 percent LOD1, total triangles are about 120 x (0.7 x 80 + 0.25 x 300 + 0.05 x 1,000) = about 21,000, which is negligible against our 60 fps floor.

### 4.6 Shading

Paint: metallic-flake-free base color from a 20-color table weighted toward white, silver, black, grey (UNVERIFIED market share, tune by eye), a clearcoat look by a fixed specular term, and a layer of dust in the lower 30 percent of the body (prairie gravel roads). Glass: low-roughness dark with sky reflection by a fixed sky sample. Shadow: a simple blob or real shadows at LOD0 and LOD1 only.

## 5. Open questions

1. **Camera and distance.** Our screen-size table assumes a 60 degree vertical FOV. What are the actual camera FOV and typical car distance from the road shoulder? This sets the LOD ranges.
2. **Do cars drive, or do they only sit?** Wheel spin, speed-dependent blur and articulation only matter for moving traffic. A parked-vehicle-only design drops sections 2.6 and 4.3 articulation.
3. **Verify measured numbers we left UNVERIFIED:** F-150 height and body width, semi tractor wheelbase and length, trailer kingpin setback and axle spread, grain B-train lead and rear lengths, tire sizes for trucks. The Ford spec PDF at https://www.fromtheroad.ford.com/content/dam/fordmediasite/us/en/library/2026/specs/2026_Ford_F150_Specs.pdf (downloaded by the fetch tool as an unreadable binary) and the Transport Canada TSD 108 PDF are the best next fetches; both need a PDF reader pass.
4. **Photo check against `reference/`.** Matt's photos can fix the spawn weights (how many pickups vs. B-trains vs. RVs on that stretch), grain trailer color and the typical tractor sleeper height.
5. **Do we want a grain-trailer proxy for gravel and elevator roads?** The Highway 1 stretch has grain trucks near elevators; this affects whether the B-train gets a hopper-detail LOD0.
6. **Headlight and DRL regulations.** We have the 22 in minimum (SNIPPET) but not the max, and the Canadian DRL rule is UNVERIFIED. Only matters if we add night driving.
7. **Brands and logos.** We avoid real marks; confirm that fleet-style stripes without text is acceptable.
8. **Do we want smooth shading or flat?** Flat is cheaper and reads as intentional at distance; smooth needs analytic normals. Needs a look test at LOD0.
9. **No published prior art for a car built in a vertex shader.** We should treat the template design as ours and keep it small until a prototype confirms the look.
