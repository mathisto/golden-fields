# Combine harvester on the Saskatchewan prairies: geometry, motion, paint, field behavior

Date: 2026-12-04. Scope: one procedural combine (boxes, cylinders, extrusions, no assets) for canola and wheat harvest, plus what it leaves behind and what the cab sees.
Tags: OPENED = we read the number in a spec sheet or page this session (PDFs were pulled with curl and read as text). SNIPPET = seen only in a search summary. ESTIMATE = our own arithmetic or general knowledge, no source. Meters, seconds, rpm unless stated. American spelling.

## TL;DR

- Reference machine: a 2024-class 400-550 hp combine (Deere S7 800, Case IH 9250, New Holland CR10.90, Claas Lexion 8800 all land in the same envelope). Length without header about 9.0 m, transport width about 3.9 m on 900/60R38 fronts, cab roof about 4.0 m, unloading spout top about 4.5 m, grain tank 14,000-15,000 L. Wheelbase is not published by anyone we found: ESTIMATE 4.4 m.
- Front drive tires: 900/60R38 (diameter 2.05 m, width 0.90 m) is the prairie default; 1250/50R32 (also 2.05 m diameter, but 1.25 m wide) is the flotation option; tracks 0.76-0.91 m wide are common. Rear steer tires 620-750 wide, diameter 1.6-1.65 m.
- Header: a 12.2 m (40 ft) draper is the prairie standard (range 9.1-15.2 m). Reel about 1.65 m diameter, 5 bats, turns 20-30 rpm at harvest speed (reel tips match ground speed to +10%), 67 rpm max. Side draper belts 1.27 m deep, up to 3.5 m/s.
- Visible spinners: reel, wheels, rotary air screen (slow disc on the engine housing), twin spreader discs at the rear (150-500 rpm), unloading auger only when unloading. The chopper (2,500-4,000 rpm) is hidden.
- Ground speed: canola 4-7 km/h, wheat 5-9 km/h (ESTIMATE; the one data point we have is a Saskatchewan survey linking under 6.9 km/h with lower canola losses). Default 6 km/h = 1.67 m/s; wheels then turn 15.5 rpm (front) and 19 rpm (rear).
- Stubble: straight-cut canola is left 30-70 cm tall (SNIPPET); swathed canola is cut just under the lowest pod, as high as the swather can run (no number found, ESTIMATE 25-40 cm); wheat ESTIMATE 20-30 cm.
- Canola is both swathed (windrow, then a pickup header on the combine 5-10 days later) and straight-cut; we found no acreage split. Wheat is straight-cut. Do not animate combines before about Aug 1 (see 01-field-operations.md).
- Cab: seated eye about 3.3 m above ground (ESTIMATE), roof 4.0 m, cab sits at the front over the feederhouse, header 12 m wide filling the view ahead, grain tank behind through the rear glass, touchscreen on the right armrest.

## 1. Dimensions (reference: S7 800 / 9250 / CR10.90 / Lexion 8800 class)

| Quantity | Value | Source / tag |
|---|---|---|
| Length without header, unloading tube stowed | 9.0-9.1 m (Deere S7 9.10; NH CR9.90/10.90 9.04; Case 9250 8.05, outlier) | OPENED Konedata tables: https://koneviesti.fi/en/konedata/puimurit/john-deere/john-deere-s7-700-s7-900-2024 , https://koneviesti.fi/en/konedata/puimurit/new-holland/new-holland-cr7-90-cr10-90-2016 , https://koneviesti.fi/en/konedata/puimurit/case-ih/case-ih-axial-flow-7250-9250-2019 |
| Length without header, tube extended (NH, with 3 ft extension) | 9.97 m | OPENED NH CR Revelation brochure: https://agricar.co.uk/wp-content/uploads/2024/02/cr-revelation-stage-v-brochure-uk-en.pdf |
| Transport width, body and tires, no header | NH 3.72 (800/70R32) to 3.87 (900/60R38); Claas 3.90 on VF900/60R38; Case 9250 3.73; Deere S7 3.99 | OPENED NH brochure; Claas brochure https://cdn.claas.com/app/2022/lexion/download/lexion_8900-7400_en-uk.pdf ; Konedata |
| Width on 1250/50R32 singles | 5.15 m (Claas) | OPENED Claas brochure |
| Width on tracks | 3.49 (635 mm) / 3.79 (735 mm) / 3.99 (890 mm) Claas; NH 3.48-3.99 (SmartTrax 24-36 in) | OPENED |
| Height, cab roof | 3.97-4.00 (NH), 3.98 (Case), 4.04 (Deere S7) | OPENED |
| Unloading height (spout) | 4.40 m Deere S7; 4.60 m Case 9250 | OPENED Konedata |
| Wheelbase | not published by any of the four | ESTIMATE 4.4 m (NH calls the CR "short wheelbase", https://agricar.co.uk/wp-content/uploads/2024/02/cr-revelation-stage-v-brochure-uk-en.pdf) |
| Track (tread), front | about 3.0 m center to center | ESTIMATE from 3.90 outer width minus 0.90 tire width |
| Track (tread), rear | about 3.2 m | ESTIMATE from Claas 3.89 outer width minus 0.71 tire width |
| Weight, no header | 19.8 t (S7 700), 22.3 t (S7 800/900), 21 t (9250), 20-24.7 t (CR), 19.7-22.4 t (Lexion) | OPENED |
| Header-on-front overhang | add 12.2 m draper cutterbar about 3-4 m ahead of the front axle | ESTIMATE |

Tires (diameter / width, from the Claas table, OPENED): 900/60R38 is 2.05 m / 0.90; 900/60R42 2.15 / 0.90; 1250/50R32 2.05 / 1.25; rear 710/60R30 1.65 / 0.71; 750/65R26 1.60 / 0.75; 620/70R30 1.65 / 0.62. Deere S7 offers duals (520/85R42, 580/85R42, 650/85R38), singles (900/60R32, 900/65R32, 1250/50R32, LSW 1250/35R46), rears 620/75R26, 750/65R26, and 30 or 36 in tracks, https://admin.i-motor.com.au/ssl/CMS/files_cms/106526_122024-s7-combines.pdf (OPENED). Case 9250 fronts 900/60R32 or 900/60R38, rears 600/70R28 or 620/70R26 (Konedata, OPENED). NH CR10.90 fronts 900/60R32 or 1050/50R32, rears 600/65R28 or 620/70R30 (Konedata, OPENED).
Modeling recipe: front tire = cylinder r 1.02, width 0.90, tread lugs as a second slightly larger cylinder or a normal-mapped-free stripe pattern; rear tire r 0.82, width 0.71; hubs painted (Deere yellow, others black or body color).

## 2. Body parts, front to back

### Header (draper)
- Width: 9.1, 10.6, 12.2, 12.5, 13.7, 15.2 m (30, 35, 40, 41, 45, 50 ft). Prairie default 12.2 m (40 ft) to 13.7 m (45 ft). OPENED MacDon FD2 PLUS: https://www.macdon.com/products/flexdraper-headers/fd2-plus-series . Claas VARIO goes to 13.8 m (SNIPPET).
- Depth front to back (cutterbar to rear of deck): about 2.5-2.6 m for a 40 ft FlexDraper (our July note records 2.45-2.63 m from a Pape listing, SNIPPET, in 02-machines.md). ESTIMATE for the model: 2.5 m.
- Cutterbar: flexing, 3 in (76 mm) knife, 1,200-1,500 strokes/min (too fast to see, do not animate), cut height 25 mm to 457 mm above ground with ContourMax. OPENED, same MacDon page.
- Reel: 5 bats, two- or three-piece, fingers 290 mm long on 102 mm spacing; hydraulic drive 0-67 rpm. OPENED, MacDon page. Reel diameter 65 in = 1.65 m (SNIPPET from FD2 series dealer listing, https://www.titanmachinery.com/equipment/new-equipment/case-ih-agriculture/harvesting/fd2-series-flexdraper-by-macdon ; the MacDon page itself omits it). Reel axis sits above and slightly ahead of the cutterbar, so fingers sweep down and back.
- Reel speed vs ground speed: match it or run about 10% faster (Deere Ready-to-Harvest canola guide, https://www.deere.com/assets/pdfs/common/qrg/ready-harvest-canola.pdf , OPENED); GRDC says about 5% faster (SNIPPET); MacDon says equal or slightly faster in standing crop, faster in lodged crop (SNIPPET). Formula for us: reel rpm = 60 * (1.05 * v) / (2 pi r), with r about 0.8 m to the finger tips. v = 1.67 m/s gives 21 rpm; v = 2.2 m/s (8 km/h) gives 28 rpm.
- Draper belts: two side drapers 1.27 m deep carrying crop inward, a center feed deck (belt or auger) pushing into the feederhouse; belt speed 0-209 m/min = 0-3.5 m/s, "slow to medium" for canola (Deere guide, OPENED). ESTIMATE 1.0-2.0 m/s for the model. Belts run toward the center.
- Header on canola: reel fingers angled away from the cutterbar, reel up and back to limit pod shatter, cut high (Deere guide, OPENED).

### Feederhouse
- Chain conveyor 1.397 m wide (55 in), 1.725 m long (67.9 in) on the Deere S7, OPENED (admin.i-motor.com.au PDF above). Case 9250 54 in wide (SNIPPET, Case IH page). Angle: ESTIMATE 30-35 degrees, rising rearward from the header pivot at about 0.7 m to the front of the threshing body at about 1.6 m. Cast housing, same body color. Not visible to the operator beyond the top face.

### Cab
- Roof at 4.0 m; enclosed, one door, wraparound glass (Deere X9-generation cab has glass pillar-to-pillar, front and sides; NH advertises a 360 degree panoramic view, https://agriculture.newholland.com/apac/en/equipment/products/combine-harvester/cr/detail/operator-comfort , SNIPPET). Footprint ESTIMATE 1.9 m wide x 2.1 m long x 1.9 m tall (floor about 2.1 m above ground, roof 4.0 m). Sits at the front, centered over the feederhouse, left side clear for the ladder.
- Ladder: left front, 8-9 steps with a handrail, swung up against the cab (ESTIMATE; Deere redesigned its S7 ladder inside the transport width limit, https://deere.com/en/news/all-news/new-s7-series-combines , SNIPPET).
- Rear-view mirrors on arms either side; roof carries 1-2 amber beacons and a row of work lights (Claas lists up to 26 work lights, OPENED brochure).

### Grain tank
- Capacity: 10,600 L (S7 700), 14,100 L (S7 800/900), 14,400 L (Case 9250), 12,500-14,500 L (NH CR8.90-10.90), 15,000-18,000 L (Lexion 8800). OPENED. Dimensions ESTIMATE: about 2.6 m wide x 3.2 m long x 1.7 m deep, directly behind the cab, rim about 3.6 m above ground.
- Folding covers/extensions: hinged sheet-metal sides that tilt up and out when the tank is full, usually from the rear; folded they are flush with the top. ESTIMATE; Deere, NH and Case all describe folding covers or tank extensions (NH brochure, OPENED).

### Unloading auger
- Length 6.9, 7.9 or 8.7 m (22.5, 26, 28.5 ft) on the Deere S7, OPENED. Rate 127-150 L/s Deere, 113-159 L/s Case, up to 142-159 L/s NH, 130-180 L/s Claas. OPENED.
- Diameter: ESTIMATE 0.40 m tube, 0.30 m at the spout; a short pivoting, downward-pointing spout on the end (Claas and NH list pivoting spouts, OPENED).
- Stowed: ESTIMATE tube lies diagonally along the left top edge of the tank, spout parked near the cab's left rear corner; all four makes unload to the left. Unloading: tube swivels out about 105 degrees (NH and Claas list 105 degrees, OPENED) so the spout hangs off the left, about 4.4-4.6 m high, 5-8 m out; ESTIMATE the cart rides alongside on the left while both move.

### Engine compartment, air intake
- Engine sits at the rear; Deere S7 700 9.0 L at 2,200 rpm, S7 800/900 13.6 L at 2,000 rpm (OPENED), Case Cursor 16 (15.9 L), NH Cursor 13 or 16. Road transport runs the engine at 1,400-1,600 rpm (NH brochure 1,400, Claas 1,600, OPENED).
- Rotary air screen: the big circular self-cleaning grille on top or side of the engine housing; a vacuum duct sweeps chaff off a rotating disc (Deere sells a brush kit for it; Deere S760 spec sheet lists "Rotary Screen Air Intake with Vacuum Pickup", SNIPPET). No source gave diameter or rpm. ESTIMATE diameter 0.9-1.1 m (as wide as the housing), 30-50 rpm (visible as a slow turn, about one revolution per 1.5-2 s). Mount it on the upper left or rear face, tilted slightly outward.

### Rear: chopper, spreader, residue
- Straw chopper (hidden under the rear hood): Deere 44 or 100 knives, 2,500 or 3,000 rpm; NH 3,115 rpm (CR7) or 4,000 rpm (CR8 and up); Claas 52-108 knives. OPENED. Not animated.
- Spreader: Deere S-series uses a chopper plus a powered vane tailboard (PowerCast), not discs. NH Opti-Spread Plus has two powered discs behind the chopper, spreading up to 13.7 m, plus a twin-disc chaff spreader (OPENED brochure). Claas power spreader is two counter-rotating rotors at constant speed spreading across the whole working width (OPENED). Deere's older chaff spreader runs 150-500 rpm and spread width stops growing above 500 rpm (Deere 70-series brochure and PAMI, SNIPPET). For the model: two counter-rotating discs, ESTIMATE 0.45 m diameter, 4 vanes each, 300-500 rpm, set under a flared rear hood; left disc clockwise seen from above, right counterclockwise, throwing chaff and straw outward and back.
- The residue: a fan of fine chopped straw and chaff in a plume about the header width, falling on the stubble within 3-6 m behind the machine; visible as a pale dust plume, brighter at low sun.
- Rear lights: red tail and amber lamps low on the hood corners, white work lights above, a reflective triangle (slow-moving-vehicle emblem) on the left rear (ESTIMATE; standard for road use in Canada).
- Beacon: amber, on the cab roof (rotating or strobe, ESTIMATE).

## 3. What turns, and how fast

| Part | Speed | Notes |
|---|---|---|
| Reel | 20-30 rpm at 6-8 km/h; 67 max | rpm = 60 * 1.05 v / (2 pi * 0.8); reel tips about 5-10% faster than ground speed. Bats go over the top and forward. |
| Side draper belts | 1-2 m/s inward (0-3.5 max) | texture scroll only |
| Front wheels | v / (2 pi * 1.025): 15.5 rpm at 6 km/h, 20.7 at 8 km/h, 103 at 40 km/h | |
| Rear wheels | v / (2 pi * 0.825): 19.3 rpm at 6 km/h | steer up to about 35 degrees (ESTIMATE) |
| Rotary air screen | 30-50 rpm, ESTIMATE | |
| Spreader discs | 300-500 rpm, counter-rotating | fast enough to read as a blur; render as a disc with a few vane streaks |
| Unloading auger | the tube itself swings 0 to 105 degrees in 6-10 s (ESTIMATE); flights inside are not visible | grain stream at 130-160 L/s out of the spout |
| Chopper, rotor, cleaning fan | 2,500-4,000 / 210-1,000 / 620-1,350 rpm | hidden, do not animate. Rotor 76 cm x 3.12 m on the Deere; Claas uses a 755 mm drum and two 445 mm rotors (OPENED). |
| Knife | 1,200-1,500 strokes/min | too fast to see; at most a shimmer |
| Engine | 2,000-2,200 rpm working, 1,400-1,600 road | affects engine sound only |

## 4. Paint and materials

| Surface | sRGB | Source / tag |
|---|---|---|
| John Deere green | #367C2B (54, 124, 43) | SNIPPET, https://brandpalettes.com/john-deere-colors/ (brand value, real paint reads a touch warmer under sun) |
| John Deere yellow (wheels, stripe, details) | #FFDE00 (255, 222, 0) | SNIPPET, same |
| Case IH red | #D0002D | SNIPPET, https://brandcolorcode.com/?p=7580 (unofficial; real paint is a deeper orange-red, ESTIMATE #B8141E). Black wheels, dark roof, ESTIMATE |
| New Holland | yellow body, blue trim and panels; no hex found. ESTIMATE yellow #F2C400, blue #00418B | ESTIMATE |
| Claas | #B4C618 green (light yellow-green), white or gray accents | SNIPPET, https://brandcolorcode.com/claas |
| Tire rubber | #1B1B1B to #232323 | ESTIMATE |
| Glass | #1C3A44 at about 35% opacity, bluish-green tint | ESTIMATE |
| Steel, auger tube, bare metal | #6E7378 gray; unpainted worn steel #8A8D90 | ESTIMATE |
| Header paint | matches the combine (Deere green header, Case IH red header; MacDon is red, ESTIMATE) | ESTIMATE |

Note: 02-machines.md decided to use generic palettes and not copy brand livery; for the combine we recommend the same: pick one of these as a vary-by-instance base color, with no logos.

## 5. Field operation

### Ground speed
- A Canola Council/PAMI on-farm survey found losses 1.2 bu/ac below 4.3 mph (6.9 km/h, 123 tests) vs 2.2 bu/ac at or above (9 tests, small sample); Canola Council advises going slower and watching the loss monitor. PAMI's benchmark test ran at 4 km/h. https://canolacouncil.org/?p=31522 (SNIPPET), https://canolacouncil.org/?p=10777 (SNIPPET).
- ESTIMATE: canola 4-7 km/h (default 5.5), wheat 5-9 km/h (default 7), pickup header on a windrow 4-6 km/h. Field efficiency of a 12.2 m header at 6 km/h: 12.2 * 1.67 = 20.3 m^2/s = 7.3 ha/h (18 ac/h) in the ideal; a quarter section (65 ha) takes about 9-12 h of combining, not counting unloads.

### Stubble and residue
- Straight-cut canola: farmers cut just below the lowest pods, leaving 30-70 cm of stubble (SNIPPET; the 30-70 cm range came from a search summary of a Prairie stubble-height article, source page not confirmed, https://www.producer.com/?p=44552; the 18 in farmer is https://www.grainews.ca/news/this-saskatchewan-farmer-has-straight-combined-canola-for-the-past-six-years-he-wants-a-thick-crop-thats-knitted-together-and-cuts-tall-to-minimize-shatter-losses , one farmer quoted at about 18 in = 46 cm).
- Swathed canola: Canola Council advice is cut as high as possible, just below the lowest pod, so the stubble holds the windrow up (SNIPPET, https://canolacouncil.org/?p=7092). No number. ESTIMATE 25-40 cm; the windrow lies on top of the stubble and is picked clean, leaving a thin ribbon of stubble with a few stray pods.
- Wheat: no Saskatchewan source gave a harvest cut height; snow-trap research says benefits run up to 30 cm (SNIPPET, https://www.producer.com/?p=44552 summary). ESTIMATE 20-30 cm. Taller stubble is standard for no-till seeding the next canola crop into it.
- What the field looks like behind the combine: rows of upright stems at the original seed row spacing (ESTIMATE 20-30 cm between rows), with chaff and chopped straw lying on top as a pale band the full header width. Stubble color: wheat ESTIMATE #C9A84F (bright straw gold, glowing at low sun), canola ESTIMATE #A89466 (grayer, tan-brown, with dark pod-less stalks). Chaff lies paler than stubble, #D8C48A. Uncut crop next to it is a hard edge.
- Spread width equals header width: NH Opti-Spread up to 13.7 m, Claas "across the entire working width" (OPENED brochures). A model should spread residue over exactly the header width, centered on the combine.

### Swathed vs straight-cut (prairies)
- Swathing: swath at 30-60% seed color change (10% if a frost is coming), 5-10 days to dry to under 10% seed moisture, then a pickup header on the combine. Alberta Agriculture, https://www1.agric.gov.ab.ca/$department/deptdocs.nsf/all/inf1299 (OPENED). Draper-belt swathers handle canola better than auger swathers; belt pickups with rubber fingers are preferred; windrow roller pushes the swath into the stubble.
- Straight-cut: viable alternative when the stand is knitted, evenly ripened and shatter-tolerant (OPENED, Alberta). Trials are mixed (Saskatchewan studies range from 11% lower to equal yield vs swathing, SNIPPET). Wind is the main loss: Indian Head 2012 saw winds over 31 km/h on 32 of 40 pre-harvest days (SNIPPET). We found no share-of-acres figure. Saskatchewan weekly crop reports say "swathed or ready to straight-cut" as one bucket (SNIPPET), e.g. https://saskatchewan.ca/government/news-and-media/2022/september/29/crop-report-for-the-period-september-20-to-26 .
- Pickup headers: NH 790CP 12 ft or 15 ft (3.7 or 4.6 m); Case IH 3016 12 ft, up to 15 ft for small grain (SNIPPET, https://www.caseih.com/en-us/unitedstates/products/harvesting/pickup-heads). Windrow width ESTIMATE 1.5-2.5 m, lying on stubble, flush with the ground in dry weather.
- For the model: swathed canola field = 1.5-2.5 m wide ribbons spaced one swather width apart (same as the swather header, 9-12 m), a combine with a 4 m pickup travelling along a ribbon. Wheat and straight-cut canola = a combine with the 12.2 m draper header cutting standing crop.

### Pattern
- Perimeter or headland pass(es) first, so there is turning room; then parallel passes ("lands") across the interior, either back and forth or spiraling. A patent describes a headland swath border plus alternating parallel swaths (https://patents.google.com/patent/US8983767 , SNIPPET); Deere AutoTrac Turn Automation offers spiral-in and spiral-out patterns, U-turn and skip-row turns, and says the grain cart should be in position for on-the-go unloading (https://www.deere.ca/en/technology-products/precision-ag-technology/guidance/auto-trac-turn-automation/ , SNIPPET). See 03-coverage-paths.md for a closed-form route.
- Unloading on the go: the grain cart tractor pulls up on the combine's left, matches speed, the auger swings out and the spout sits over the cart; the combine does not stop. ESTIMATE: tank of 14,000 L fills in about 15-25 minutes of harvest, empties in 90-100 s at 150 L/s (14,100 L / 150 = 94 s).

## 6. Cab view (first-person ride-along)

- Eye height: ESTIMATE 3.3 m above ground (cab roof 4.0, seated eye about 0.7 m below the roof, floor about 2.1 m). No spec gives it; check against a photo from the cab if we have one.
- Position: centered left-right (ESTIMATE; Deere, Case, NH, Claas cabs are centered ahead of the tank), 1.0-1.5 m behind the front axle, roughly over the feederhouse.
- What is visible forward: the cutterbar about 3.5-4.5 m ahead and 3.3 m below eye line (ESTIMATE), flat reel finger tips sweeping over the top, the draper belts moving inward, the crop edge 12.2 m wide. The header spans about 113 degrees of the view at 4 m ahead (arithmetic: 2 * atan(6.1 / 4) = 113 degrees for the full 12.2 m).
- Inside: seat and control armrest on the right (joystick or CommandARM/CMOTION lever), touchscreen on the armrest (Claas CEBIS; Deere Gen 5 or X9 4600 CommandCenter; NH IntelliView; ESTIMATE 10-12 in), speed and loss monitors, optionally a grain-tank camera view and an auger camera (Deere lists both, OPENED S7 brochure).
- Behind: a rear window with a view down onto the grain tank, covers up or down; at night the tank is lit by work lights.
- Cab dust, glare and glass: wipers on front glass, dust streaks and chaff on the sill; low sun gold streaks on the glass.

## 7. Gaps we could not close

- Wheelbase and track widths for any make: only inferred from outer width and tire sizes. The Deere "overall width" of 799 cm in Konedata is a transcription artifact, not a transport width (we kept 3.99 m, the "width without header" row).
- Rotary screen diameter and rpm, spreader disc diameter, tank interior dimensions, cab floor height: ESTIMATEs; the OEM spec sheets we could open do not state them.
- Share of prairie canola acres swathed vs straight-cut: not found. Case IH, NH and Deere product pages returned 404 or hid specs; the Canola Council pages returned 403.
