# July field machines: dimensions, shapes, cheap drawing

Scope: the machines seen in a July prairie (spraying, swathing, baling, raking, crop dusting), reduced to boxes, cylinders and swept profiles. Written for the fields renderer (three.js WebGPU + TSL, no models or textures, a frame is a pure function of seed and time).

Tags: OPENED = we fetched the page and read the number. SNIPPET = seen only in a search-result summary. UNVERIFIED = from general knowledge, not checked this session. Spec figures are third-party aggregator or dealer numbers unless noted; for a renderer they are good to about 10 percent.

Color note: we use generic green, red, yellow, white and gray only. We do not copy any brand's exact livery, logos, stripe patterns or trade dress. Pick our own palette (section 3) and vary it per instance.

## 1. Top findings

1. A 120 ft sprayer is a tall, narrow-bodied machine on a wide track. Rogator 1074 listing: track 3.05-3.91 m, wheelbase about 4.47 m, clearance about 1.22 m, 1000 gal tank, 120 ft boom option. SNIPPET. https://www.codeready.org/sprayers/rogator-sprayers/rogator-1074-1074c-sprayer (page has typos; treat as rough)
2. Deere R4038 family: 1000 gal tank, boom up to 132 ft (120 ft option), crop clearance 152 cm (60 in) with standard tires, ground-height adjustment 50-245 cm. SNIPPET. https://www.deere.com:443/assets/pdfs/region-4/products/sprayers/4940012-self-propelled-sprayers-floaters.pdf (the PDF was too large to open via our fetch tool)
3. Hagie/Deere STS-class: 3785 L (1000 gal) tank, 120 ft boom option. SNIPPET. https://www.evergladesfarmequipment.com/john-deere/agriculture-equipment/sprayers/sts10/
4. Windrower: MacDon M1170 class, 173 hp Cummins 4.5 L, cab-forward road mode (so the cab sits over the header end and the machine drives "backward" on the road). SNIPPET. https://www.macdon.com/products/windrowers/m1-series ; https://www.manualslib.com/manual/1536115/Macdon-M1170.html
5. A 40 ft draper header cuts 12.2 m and is about 13.1 m long overall, 12.6 m wide in field position, about 2.45-2.63 m of mass-lite platform (5,400-5,800 lb). SNIPPET. https://agriculture.papemachinery.com/new-equipment/agriculture/farm-equipment/hay-and-forage-equipment/mowing-equipment-hay-and-forage/windrowers/440d-draper/print
6. Windrow formation: sickle or discs cut the stems, a reel lays them on a conveyor, the conveyor deposits a windrow with stems held up by stubble. OPENED. https://en.wikipedia.org/wiki/Windrower
7. 175 hp row-crop tractor (6175R class): wheelbase 2.79 m, height 3.20 m, length 5.04 m, width about 2.55 m, rear tires 480/80R46, front 420/90R30. SNIPPET (width conflicts between sources). https://www.tractordata.com/farm-tractors/009/4/8/9480-john-deere-6175r-dimensions.html
8. Large round balers (5x6 class): about 3.8 m long (12.4 ft), 2.6 m wide (8.6 ft), 2.9 m tall (9.6 ft), 65-70 hp PTO, bale up to about 1.85 m diameter. SNIPPET. https://www.ritchiespecs.com/model/hesston-5546-baler (the page hides spec values from our fetch; numbers came from the search summary)
9. AT-502B: length 10.21 m, wingspan 15.85 m, height 2.985 m, 500 gal hopper, 750 shp PT6A, tailwheel, hopper between firewall and cockpit. OPENED. https://en.wikipedia.org/wiki/Air_Tractor_AT-500_family
10. AT-802: length 10.95 m, wingspan 18.06 m, height 3.89 m, 820 gal hopper, 1,350 shp. OPENED. https://en.wikipedia.org/wiki/Air_Tractor_AT-802 . Neither Wikipedia page gives colors or application speed; we use general knowledge for both (UNVERIFIED).
11. Our fetch of ritchiespecs, Deere and several extension pages was blocked or truncated, so the sprayer track/cab numbers and all aerial-application numbers below are the weakest part of this note.

## 2. Per machine

All dimensions in meters unless stated. "Build" gives the primitive recipe.

### 2.1 Self-propelled high-clearance sprayer (120 ft boom)

| Quantity | Value | Tag |
|---|---|---|
| Wheelbase | 4.4-4.5 | SNIPPET (Rogator 1074) |
| Track width | 3.05-3.9, use 3.05 (120 in) | SNIPPET |
| Crop clearance | 1.5 (Deere R4038 60 in); 1.2 on the Rogator listing; use 1.5-1.8 | SNIPPET |
| Overall height | about 4.0 with cab (cab roof ~3.8-4.1) | UNVERIFIED |
| Cab | single box at the front-left or center, glass all round, about 1.5 w x 1.6 d x 1.7 h, floor ~2.3 m above ground | UNVERIFIED |
| Tank | 1000 gal = 3.8 m3; a rounded horizontal tank or two, about 1.4 m diameter x 2.2 m, mid-frame, behind the cab | SNIPPET (volume) |
| Boom | 36.6 m (120 ft) total; center section ~6 m; two wings folding forward or back in 2-3 hinged sections | SNIPPET (width) |
| Boom height above crop | about 0.5 | brief; UNVERIFIED |
| Nozzle spacing | 20 in = 0.508 m, about 72 nozzles | brief; standard |
| Tires | tall narrow row-crop, about 0.3 m wide x 1.9 m diameter (380/90R46 class) | UNVERIFIED |
| Working speed | 6-8 m/s (13-18 mph) | UNVERIFIED |

Build: four narrow cylinders (wheels, axis along Z) with 4-6 spoke-free rims; a low chassis beam between legs; the legs are tall thin boxes (0.25 x 1.6 x 0.35) from hub to frame, which is what makes the "tall spider" silhouette. Cab box at front, tank cylinder aft, engine hood box. Boom is the signature: a thin horizontal truss (a 0.15 m tall, 0.3 m deep rectangle, drawn as a line with a diagonal-lattice texture computed in TSL), plus a 1-2 m high center rack. Folded for transport the wings point forward or back and form a V in plan.

Spray: fine droplets are barely visible from a car. We draw a faint sheet only: each nozzle row drops a short fan (about 0.5 m wide, 0.5 m long) under the boom, plus a very low-alpha drift haze that is visible only against a bright backlit sky, strongest when the sun is within about 30 degrees of the view direction (forward-scatter term). UNVERIFIED as to real visibility; reasoned from droplet optics.

### 2.2 Self-propelled windrower (swather) with draper header

| Quantity | Value | Tag |
|---|---|---|
| Engine | about 173 hp (M1170) | SNIPPET |
| Header cut width | 9.1-12.2 (30-40 ft); we use 10.7 (35 ft) as the default | OPENED/SNIPPET |
| Header overall | 40 ft header: cut 12.2, platform length 13.1, field width 12.6 | SNIPPET |
| Header depth | about 1.6-2.0 front to back; reel above, about 0.9 m high | UNVERIFIED |
| Transport width (narrow-transport) | 4.06 for a related MacDon machine (not the M1170) | SNIPPET, other product |
| Machine length without header | about 5.5-6 | UNVERIFIED |
| Cab height | about 3.5 roof height | UNVERIFIED |
| Wheels | big driven fronts, about 1.6 m tall; small caster rear wheels steer (rear-wheel steer, so the tail swings) | UNVERIFIED; the Wikipedia page did not cover it |
| Working speed | 4-6 m/s (9-13 mph) | UNVERIFIED |

Build: header = one long box (cutter bar low, front), a reel (cylinder along the width, rotates), and a pair of draper belts (flat boxes) that move crop sideways toward the center; short end-dividers. Machine = narrow box behind the header, cab forward and high over the header, engine box behind, two big front wheels, two small rear casters. A flat-colored header (our palette: green or red plus a dark gray cutter bar) reads well from 1 km.

How the windrow emerges: it forms behind the header center, a continuous ridge about 1.2-1.8 m wide and 0.3-0.5 m high. For a pure-function world, the windrow is a ground-mask stripe along each swather path, drawn only where the machine has already been (stripe length = (t - t0) * speed along the path). Behind the machine a tapering "discharge" of roughly 3 m closes it.

### 2.3 Tractor, round baler, rake

Tractor (175 hp class):

| Quantity | Value | Tag |
|---|---|---|
| Wheelbase | 2.79 | SNIPPET |
| Overall length / height | 5.04 / 3.20 | SNIPPET |
| Width | about 2.55 (sources conflict: 2.55 vs 1.89 m) | SNIPPET |
| Rear tires | 480/80R46 (about 2.0 m dia, 0.48 m wide) | SNIPPET |
| Front tires | 420/90R30 (about 1.5 m dia) | SNIPPET |
| Weight | about 8.9 t | SNIPPET |

Build: hood box, cab box, rear fender boxes, two pairs of cylinders (rear bigger), a three-point hitch stub. Drawbar or PTO attachment point at the rear.

Round baler (5x6 class):

| Quantity | Value | Tag |
|---|---|---|
| Length x width x height | 3.8 x 2.6 x 2.9 (Hesston 5546); 4.8 x 2.4 (NH BR750 length x width) | SNIPPET |
| PTO need | 65-70 hp | SNIPPET |
| Weight | 2.8-3.1 t | SNIPPET |
| Bale | about 1.2 m wide, up to 1.85 m dia, 450-1000 kg | SNIPPET/UNVERIFIED |
| Cadence | one bale every 2-3 minutes in decent windrow | brief; UNVERIFIED |

Build: a baler is one rounded box (a cylinder across the width for the chamber, plus a pickup tine bar at the front, a tailgate that swings up behind). Bale ejection is a state machine: bale grows as a cylinder (radius 0.3 to 0.9 m) during the cycle, the tailgate opens, the bale rolls out and stays on the field as a static prop in the hash-placed bale grid (shared with any stationary bales). Cycle time T is a function of seed; bale k is placed at distance k * v * T along the path.

Rake: a wide frame of 2-4 spoked wheel-rakes (cylinders with radial tines) on a trailer; tractor pulls it; the result is a narrower, fluffier windrow. Use a wide thin box with 4 small cylinders, no detail.

### 2.4 Crop duster (Air Tractor AT-502B / AT-802)

| Quantity | AT-502B | AT-802 | Tag |
|---|---|---|---|
| Length | 10.21 | 10.95 | OPENED |
| Wingspan | 15.85 | 18.06 | OPENED |
| Height | 2.985 | 3.89 | OPENED |
| Hopper | 500 gal | 820 gal | OPENED |
| Engine | PT6A, 750 shp | PT6A, 1,350 shp | OPENED |
| Layout | low-wing, tailwheel, hopper ahead of the cockpit | same | OPENED |
| Colors | typically yellow with white or red trim | same | UNVERIFIED; we use yellow body, white wings tops optional |
| Spray booms | a pipe under the trailing edge, about 70 percent of span, nozzles along it | same | UNVERIFIED |
| Application altitude / speed | 3 m (about 10 ft) above crop, 55-65 m/s (about 125-145 mph) | same | UNVERIFIED |
| Swath width | about 15-20 m | same | UNVERIFIED |

Build: fuselage as a lofted capsule (3-5 sections), a one-piece wing box with slight dihedral and a straight constant-chord taper, tail boxes, a tall nose with a three-blade prop disc (a faint disc past 20 m/s so the blades blur). The pattern: passes back and forth along a field in a deterministic racetrack: straight pass, climbing pull-up, a tight 180 degree turn (or "teardrop") and repeat, each pass offset by one swath. From a car window the plane is a few pixels and the pull-up and turn are what give it away; the spray trail is a faint line and the plane is only visible when close enough to see yellow.

## 3. Drawing recipe

1. One instanced "rolling stock" family. Each machine is a short list of boxes and cylinders with a per-type local transform table (about 20-40 parts). Draw with one InstancedMesh of a unit box, one of a unit cylinder, and a unit sphere for hubs; per-instance data = part index, position, scale, color. The same idea as our rolling stock: 4-6 draw calls total for the whole machine fleet.
2. Pure-function placement. For machine i: path = f(seed, i), s(t) = s0 + v * t (wrap with modulo along a field-length loop). Wheel angle = s / r (distance traveled over radius), computed in the vertex shader from the time uniform and the instance's v, so nothing is stored between frames. Windrow stripe length and bale count are functions of the same s.
3. Vertex-shaped boxes. A unit box is reshaped in the vertex shader (taper top, round bottom corners by pushing vertices toward a superellipse) to make hoods, fuselages and tank ends, which gives better silhouettes than raw boxes at a cost of a few TSL lines.
4. LOD by projected size. Beyond about 1 km, replace the machine with a single colored box plus a dark underline shadow; beyond 2 km, a 1-2 pixel dot only when the field is "occupied" (so we do not draw motion we cannot resolve). A cross-fade by pixel size keeps the pop invisible. Sprayer wheels and legs vanish before the boom does, as the boom is the long, thin, recognizable shape.
5. Thin booms with a pixel-width clamp. Draw the boom as a camera-facing ribbon whose width is max(world width, k pixels) and whose alpha is world width / pixel width (coverage fade), as with power lines and rails. A boom's truss is a line pair plus a tiling diagonal pattern in TSL that only shows below about 150 m.
6. Dust plumes. For tractor and baler, 3-5 camera-facing soft sprites, with deterministic offsets from a hash of (machine, k), wind-pushed along the downwind direction; alpha falls with age, size grows. Draw one plume per machine in the wind direction only, and put the bright-edge highlight on the sun side. A swather or sprayer produces less dust than a tractor on a dry field; the baler plume is the strongest.
7. Spray mist. One flat quad strip beneath the boom, additive or alpha-low, with a procedural noise cutout; plus the forward-scatter haze term from finding 11 above. We keep it a hair above invisible; most real fine-spray ops are almost invisible from a car.
8. Colors. Choose from a small palette, jittered by hash: field green, barn red, cream white, signal yellow, charcoal for tires and booms. The sprayer is white or light green with a darker boom; the swather is green or red; the tractor is any of the palette; the baler is a different hue than the tractor so the pair looks assembled; the duster is yellow. No logos, stripes or decals that imitate a brand.
9. Shadows. A cheap blob (a dark soft box) under each machine and a long thin line under the boom is better value than shadow maps for sub-pixel machines.

## 4. Open questions

1. Real sprayer track width, cab size and overall height are not confirmed from an opened spec sheet (the Deere PDF was too big for our fetch tool). We could download it ourselves in a browser and read the dimension table, then update section 2.1.
2. Windrower overall length, wheelbase and cab height are UNVERIFIED. The MacDon operator manual (manualslib) has a specifications chapter; worth one open.
3. Aerial application altitude, speed and boom layout: UNVERIFIED. Extension and NAAA pages are the right source; search failed this session.
4. Does the sprayer's spray plume deserve any visible element at all? Needs a look in the harness at low sun before deciding.
5. How many machines are active at once, and do they all appear in every field? This is a density and budget decision, not a research one.
6. Should the duster turn be a deterministic racetrack or a scripted event that fires a few times a day? We lean toward the racetrack, since it is a pure function of time.
7. Baler cycle time of 2-3 minutes is from the brief; extension numbers (bales per hour) would confirm it.
