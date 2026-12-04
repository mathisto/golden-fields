# Self-propelled high-clearance sprayer, 36.6 m (120 ft) boom: geometry, motion, paint, field behavior

Date: 2026-12-04. Scope: one procedural sprayer (boxes, tapered boxes, cylinders, truss boxes, glass boxes, wheels) working a Saskatchewan canola field in July, seen from a cab ride out to 1 km.
Tags: VERIFIED = we opened the spec sheet, manual page or listing this session and read the number. SNIPPET = search-result summary only. UNVERIFIED = our own arithmetic, general knowledge or a guess, no source. Meters, seconds, Hz unless stated; imperial in parentheses where the source is imperial. American spelling.

## TL;DR build table (default machine: rear-boom, cab-forward, Deere R4045 / Case Patriot 4440 class)

x = meters from the front-most point of the machine, backward positive. y = height above ground. Left/right as seen from the seat.

| Part | Build number | Tag |
|---|---|---|
| Overall length, boom stowed, no folded wings | 9.06 (front of machine to rearmost boom point) | VERIFIED R4045 manual |
| Length with 120 ft boom folded (max machine length) | 10.80; folded wing tips reach 1.74 m ahead of the front of the machine | VERIFIED (10 795 mm less 9 055 mm) |
| Width, transport, boom folded | 3.66 (max machine width); wheels at 3.05 m tread: hubs 3.49 | VERIFIED R4045 manual |
| Width, wheels at widest tread (4.06 m) | 4.86 across hubs | VERIFIED |
| Height, cab roof | 3.92 (3.83 with air springs dumped) | VERIFIED R4045 manual |
| Height, GPS dome on cab roof | 4.04 | VERIFIED |
| Height, top of folded boom in cradle | 3.98 | VERIFIED |
| Height, top of product tank / rinse tank | 3.56 / 3.96 | VERIFIED |
| Wheelbase | 4.30 (Deere R4045); 4.06-4.1 (Case Patriot 4440/4430); 4.50 (NH SP.400F, Miller 4275) | VERIFIED / SNIPPET |
| Tread (tire center to tire center), hydraulic | 3.05 to 4.06 (120-160 in); Case 3.05-3.99. Field default 3.65 | VERIFIED; default is UNVERIFIED |
| Under-frame clearance | 1.45 (57 in) | VERIFIED R4045 manual |
| Crop clearance (min height of axle/frame to ground) | Deere R4045 1.47, R4030 1.52, Case 4440 1.35, NH Guardian 1.83-1.98, Hagie STS 1.88 | VERIFIED |
| Tire, default | 380/90R46: 0.38 wide x 1.85 diameter; R4045 stock 380/105R50: 0.38 x 2.07. Use 0.40 x 2.0 | VERIFIED designations, diameters computed |
| Weight, dry, 120 ft boom | Deere R4045 16.4 t steel / 15.4 t carbon; Case 4440 13.1 t; Deere 412R 13.9 t | VERIFIED |
| Cab | 1.9 wide x 2.0 long, floor 2.25, roof 3.92; glass about 8 m2 (Case 4440 8.37 m2; NH 6.4 m2) | footprint UNVERIFIED, glass areas VERIFIED |
| Product tank | 4 542 L (1 200 gal) stainless, top at y 3.56; envelope about 1.9 w x 2.8 l x 1.6 h, rounded | capacity VERIFIED, envelope UNVERIFIED |
| Boom height range (nozzle to ground) | 0.50-2.45 (Deere); 0.48-2.13 (Case 4440); 0.55-3.00 (NH front boom) | VERIFIED |
| Spray boom height, canola in July | nozzle about 0.5-0.6 m above canopy: about 1.5-1.9 m above ground | SNIPPET (0.5 m rule) + UNVERIFIED (canopy height) |
| Nozzle spacing | 0.508 (20 in): 72 nozzles per 36.6 m; or 0.381 (15 in): 96 | VERIFIED |
| Breakaway tip | 3.3 m steel / 3.7 m carbon (Deere); 2.7 m (Case 120 ft) | VERIFIED |
| Boom truss depth, inner / tip | 0.55 / 0.20 | UNVERIFIED |
| Field speed | 15-25 km/h typical, machine limit 40 (Deere) | limit VERIFIED, typical UNVERIFIED |
| Tip vertical motion | about +/-0.12 m (95% inside +/-0.25 m), 0.5-1.5 Hz | VERIFIED only for the 95% claim; frequencies UNVERIFIED |

## 1. Overall dimensions

All Deere values below come from the R4030/R4038/R4045 operator's manual OMKK25455, pages "Standard Machine Dimensions" and "Dimensions: All Machines" (opened as HTML, http://manuals.deere.com/omview/OMKK25455_19/OUO6092,00009CB_19_20150611.html and http://manuals.deere.com/omview/OMKK25455_19/CS12167,0000738_19_20150316.html). Where the R4038 differs it is noted.

| Quantity | R4045 | Other machines | Tag |
|---|---|---|---|
| Height, cab roof, springs inflated | 3.918 m (154.25 in) | R4030/38 3.943 m | VERIFIED |
| Height, cab roof, springs deflated | 3.829 m | same | VERIFIED |
| Height, GPS receiver | 4.039 m | R4030/38 4.064 m | VERIFIED |
| Height, highest point of boom in cradle | 3.975 m | R4030/38 3.937 m | VERIFIED |
| Height, solution tank top / rinse tank top | 3.556 / 3.962 m | R4030/38 tank 3.531 m, no tall rinse tank | VERIFIED |
| Bottom of ladder | 0.533 m | | VERIFIED |
| Under-frame clearance | 1.448 m | | VERIFIED |
| First / second platform step | 2.013 / 2.235 m | | VERIFIED |
| Wheelbase | 4.300 m (169.3 in) | Harvest Data also 169.3 in https://harvesterdata.com/directory/sprayer/john-deere-sprayers/r-series-john-deere-sprayers/r4045/ | VERIFIED |
| Tire center to rearmost boom point | 2.642 m | | VERIFIED |
| Front of machine to rear of rear tire | 7.353 m | | VERIFIED |
| Front of machine to rearmost boom point | 9.055 m | | VERIFIED |
| Boom tip to rearmost point, 120 ft boom folded | 10.795 m | | VERIFIED |
| Tread, narrowest / widest | 3.048 / 4.064 m | Case 3.05-3.99 m | VERIFIED |
| Width over planetary hubs, narrow / wide tread | 3.493 / 4.860 m | | VERIFIED |
| Width, boom folded (max machine width) | 3.658 m | | VERIFIED |
| Turning radius | 8.7 m (28.5 ft) | Case 4440 7.5 m from rear axle center | VERIFIED |
| Suspension | dual-strut independent wheel air-ride, 0.203 m total travel | Case: 4-wheel independent trailing link, spring and shock, 0.279 m travel | VERIFIED |

Derived positions on the R4045 (UNVERIFIED arithmetic from the table): rear axle center x 6.41; front axle center x 2.11 (9.055 - 2.642 - 4.300); the front tire face sits about 1.1 m behind the front of the machine, so about 1.1 m of body (bumper, front ladder or hood) stands ahead of the front tires. The rear tire edge at x 7.35 implies a rear tire radius of 0.94 m. The rearmost boom point hangs 1.7 m behind the rear tire edge.

Other makes for comparison:

| Machine | Length | Width | Height | Wheelbase | Weight | Tag / source |
|---|---|---|---|---|---|---|
| Case Patriot 4430 (4440 predecessor) | 9.1 m (29 ft 10 in) | 3.5 m retracted, 4.5 m extended | 3.7 m (12 ft) | 4.1 m (13 ft 4 in) | 13.1 t | VERIFIED Case brochure https://titanmachinery.ua/images/media/4338/17meac1001_cominb_patriot_sprayer_series_bro_final_low1.pdf |
| Case Patriot 4440 | 9.1 m | 3.5 / 4.5 m | 3.7 m | 4.06 m (160 in) | 12.4-13.1 t | VERIFIED aggregator https://www.codeready.org/sprayers/case-ih-sprayers/case-ih-patriot-4440-sprayer and CNH one-pager https://preview.thenewsmarket.com/Previews/CNHA/DocumentAssets/461040.pdf (crop clearance 1.35 m, track 3.05-3.99 m, cab glass 8.37 m2) |
| Apache AS1220 | 7.30 m | 3.65 m | 3.63 m | 4.60 m | 9.5 t | VERIFIED aggregator https://www.codeready.org/sprayers/apache-sprayers/apache-as1220-sprayer . AS1240 listings give 120 in fixed axle and 1.27 m ground clearance (SNIPPET). Smaller and lower than Deere/Case |
| Miller Nitro 4275 (front boom) | 9.22 m | 3.68 m | 4.01 m | 4.50 m | n/a | VERIFIED aggregator https://www.codeready.org/sprayers/miller-sprayers/miller-nitro-4275-sprayer |
| NH Guardian SP.400F / SP.410F (front boom) | 9.24 m chassis | 3.68 m mono boom, 4.39 m truss boom | 3.91 m (154 in) | 4.50 m (177 in) | n/a | SNIPPET (farmimp.com, lovepowerequipment.com listings via search; the NH page loads values by script) |
| Hagie STS16 (front boom) | 10.0 m | 4.27 m | 3.91 m | 4.22 m (also listed 4.57 m) | 13.3-13.5 t with boom | VERIFIED aggregator https://codeready.org/sprayers/john-deere-sprayers/john-deere-hagie-sts16-sprayer ; wheelbase conflicts between sources |
| AGCO RoGator RG1100 | n/a | n/a | n/a | n/a | 12.88 t | weight VERIFIED aggregator https://www.codeready.org/sprayers/rogator-sprayers/rogator-rg1100-sprayer ; dimensions not found, UNVERIFIED |

Conclusion: every big rear-boom machine lands at length 9.0-9.1 m, height 3.7-3.95 m, transport width 3.5-3.7 m, weight 13-16 t. Height with cab roof about 3.9 m is also what a road overpass check implies for transport.

## 2. Layout variants and the default

- Rear-boom, cab forward (Deere R/400/600, Case Patriot, Apache, RoGator): cab at the very front, product tank in the middle, boom lift and boom hung off the rear frame. Wings fold forward along the sides and rest on cradles. Case calls its layout "cab-forward, rear-engine ... the dynamic weight of the product tank is in the center of the machine" (VERIFIED, Case brochure above). Harvest Data lists the Deere R4045 engine as "front-mounted" (VERIFIED listing, same URL as in section 1); we found no text saying exactly where, so Deere's engine bay could be under or behind the cab. Brand engine position is not visible at 300 m, so treat it as a parameter.
- Front-boom, engine rear (NH Guardian, Miller Nitro, Hagie STS, Deere's Hagie-built options): boom mounted ahead of the cab on a parallel-link lift, cab behind it, engine at the back, product tank mid-frame. NH: "Engines are mounted in the rear"; boom height 55-300 cm; nozzles sit behind the monobeam; folded booms slide into a boom rest (VERIFIED https://agriculture.newholland.com/africa/en-za/equipment/products/spraying-equipment/guardian-self-propelled-front-boom-sprayer/specifications ). Hagie hybrid booms are front-mounted and fold to 60 ft (VERIFIED, Deere sheet https://www.deere.com/assets/pdfs/region-4/products/sprayers/4940012-self-propelled-sprayers-floaters.pdf ). Front-boom needs a taller, wider look: Miller 4.01 m, NH 3.91 m, Hagie 3.91 m high and 4.27 m wide.
- Which is more common in SK: UNVERIFIED. Prairie dealer listings are dominated by Case Patriot, Deere R-series and Apache with 120 ft booms (SNIPPET, https://www.marketbook.ca/listings/for-sale/self-propelled-sprayers/300018 ; Westcon is the Apache dealer for SK/MB), all rear-boom. Front-boom units (NH, Miller, Hagie) exist but we found no share data. Recommendation: rear-boom.

Default layout, front to back, in meters from the front of the machine (R4045 anchors are VERIFIED; the body-part positions are our placement, UNVERIFIED):

| x range | Part |
|---|---|
| 0.0-1.1 | front bumper, front ladder, fill point, lights; nothing above 2.0 m except the cab |
| 0.9-2.9 | cab box, floor y 2.25, roof y 3.92, centered on the machine axis; ladder and platform on the left |
| 2.11 | front axle center (tire center y 1.0) |
| 2.9-5.6 | product tank, top y 3.56, rounded, bottom about y 2.0 (frame under it at 1.45-2.0) |
| 5.5-7.2 | engine hood at the rear, top about y 2.7, stack and radiator screen at the back (Case style). Deere style puts it forward, under the cab |
| 6.41 | rear axle center |
| 7.35 | rear tire rear edge, rear frame end; boom lift pivots here |
| 7.3-9.06 | boom lift linkage and center rack, rearmost point x 9.06 |
| beyond | wings: when unfolded they run +/-18.3 m sideways at x 8.5-9.1; folded they run forward along the sides to x -1.74 |

Legs and body: the body is narrow, about 2.4 m wide, with the tires pushed out to 3.05-3.65 m tread, so the four legs read as splayed.

## 3. Chassis, legs and wheels

- Frame: a rectangular steel main frame running the wheelbase, underside at y 1.45. Under-frame clearance 1.448 m means a clear gap from ground to frame bottom, visible from the side as a bright tunnel under the machine (VERIFIED value, silhouette claim UNVERIFIED).
- Legs: Deere says "dual-strut independent wheel air-ride suspension" and "dual swing link suspension" for the boom (VERIFIED, 4 Series AU brochure https://www.deere.com.au/assets/pdfs/common/products/sprayers/dsaa69501au-4-series-sprayers.pdf ). Our build: at each corner, a vertical leg box (0.25 x 0.35 m section, black or body color) from frame down to the wheel hub, two thin struts (air spring and shock, cylinders 0.12 m diameter, 0.9 m long) beside it, a trailing link arm back to the axle. Hydraulic tread adjust is a telescoping axle: draw the axle as a box slid in or out.
- Planetary hub: on the outside of each tire a round gear-reduction hub (Deere gear ratio 26.6:1, oil bath, VERIFIED). Cylinder 0.45 m diameter, 0.15 m deep, painted wheel color. It sits 0.22 m outboard of the tread line (3.493 - 3.048)/2, VERIFIED.
- Drive: hydrostatic, four variable-displacement wheel motors, one at each hub. Parking brake wet disk pack.
- Tires, with diameters computed from the designation (section width x aspect ratio, 2 sidewalls, plus nominal rim; our arithmetic, matches BKT's listed 1 852 mm for 380/90R46, SNIPPET https://www.bkt-tires.com/ww/us/agrimax-rt-945~cd~380-90R46~3250~us.pdf ):

| Tire | Width | Diameter | Where |
|---|---|---|---|
| 320/90R46 | 0.32 | 1.74 | Deere 400, Case options (VERIFIED) |
| 320/90R50 | 0.32 | 1.85 | Deere R4030 option (VERIFIED) |
| 380/90R46 | 0.38 (section 0.378 per Deere) | 1.85 | Deere 400 standard, Case option (VERIFIED) |
| 420/80R46 | 0.43 | 1.84 | option |
| 380/105R50 | 0.38 | 2.07 | R4045/612R standard (VERIFIED) |
| 420/95R50, 480/80R50 | 0.42 / 0.48 | 2.07 / 2.04 | options |
| 520/85R38, 620/70R38 (flotation) | 0.53 / 0.62 | 1.85 / 1.83 | field-installed (VERIFIED) |

  Build: cylinder radius 1.0, width 0.40, row-crop tire with thin tread lugs. Tires are tall and narrow, so the wheel reads as a thin disk.
- Fenders: none on the big rear-boom machines, apart from a small mud flap or crop divider shield ahead of each front tire. Case and Deere fit crop shields (cone-shaped dividers) on the front of the front legs (UNVERIFIED).

## 4. Cab

- Size: 1.9 m wide x 2.0 m long, floor 2.25, roof 3.92 (UNVERIFIED footprint; floor deduced from platform steps at 2.01 and 2.24 m, VERIFIED). Seated eye at about 3.2 m (floor + 0.95), UNVERIFIED.
- Glass: large panes front and both sides, plus a rear window. Glass area: Case Patriot 4440 90.1 sq ft (8.37 m2), 3230/3330 68.5 sq ft (6.36 m2) (VERIFIED, CNH one-pager above); NH Guardian "over 69 sq ft (6.4 m2) ... full-height windshield and large wrap-around side windows, rear windows darkened" (VERIFIED https://agriculture.newholland.com/en-us/nar/products/spraying-equipment/guardian-front-boom-sprayers/sp310f ). Deere fits sunshades on the front, right and rear windows (VERIFIED Deere sheet), i.e. glass on those faces. A box with a body-colored roof slab, thin pillars, and glass on every vertical face is right.
- Position: front, centered on the axis, between the front axle and the tank (UNVERIFIED; Case says cab-forward).
- Ladder and platform: ladder on the left, bottom step at y 0.53, first platform step 2.01, second 2.24 (VERIFIED). Deere's ladder raises hydraulically for transport (VERIFIED, AU brochure). Handrails around a small platform, left side.
- Mirrors: electric heated telescoping mirrors on the left and right pillars, arms 0.5 m (VERIFIED existence; size UNVERIFIED).
- Lights and beacons: Deere premium 18 LED work lights, ultimate 22 LED work lights plus 8 service-point lights; front and side cab roof lights (VERIFIED Deere sheet and OM). Amber warning beacon or flashing lights on the roof for road transport; SMV triangle on the boom or rear (VERIFIED, OM "Transport Machine"). GPS dome 0.12 m above the roof at the cab center (VERIFIED, 4.04 m).

## 5. Product tank, rinse tank, filling

- Capacity: 1 000 gal (3 785 L) 410R; 1 200 gal (4 542 L) 412R/612R, Patriot 4440, R4045; 1 600 gal (6 057 L) 616R, R4060; Hagie 1 200/1 600/2 000 gal. Stainless steel on Deere; Case offers stainless or poly (VERIFIED, Deere sheet and CNH one-pager).
- Shape: rounded, horizontal, with a smooth oval cross-section and domed ends; stainless is bright grey, poly is white or off-white (UNVERIFIED visual). Top at y 3.56 (VERIFIED, R4045). Envelope guess 1.9 x 2.8 x 1.6 m; do not try to hit the liter count, the tank interior has baffles and a sump.
- Position: mid-machine, centered between the front and rear axles; fill hatch and sight gauge on top.
- Rinse tank: 170 gal (646 L) Deere 412R/R4045, 160 gal 616R, 140 gal Case 4440 (VERIFIED). On the R4045 the rinse tank's highest point is at y 3.96 m, taller than the solution tank; a second, narrower tank next to the cab or the main tank, UNVERIFIED location.
- Chemical inductor: a 9.5 gal (36 L) stainless eductor (R4045, VERIFIED Harvest Data) at the left side with the side-fill station at 3 in (76 mm) Quick Fill, a ground-level fill with hose connections (VERIFIED). Front-fill optional on Deere.

## 6. Engine hood

- Engine: Deere 9.0 L PowerTech 346 hp, Case 8.7 L Cursor 335 hp, Apache Cummins, RoGator AGCO Power 8.4 L 338 hp (VERIFIED). Fuel tank 155 gal (587 L) on R4045, 140 gal Case.
- Hood: low, 1.6 m long, 2.0 m wide, top about y 2.7, sloping. Radiator and cooling intake behind a screen on the side or rear; exhaust stack a vertical pipe 0.12 m diameter rising to about y 3.4, with a Tier 4 SCR box (DEF tank 29-80 L; Deere 7.8 gal, Case 21 gal; VERIFIED). Hood size and the stack height are UNVERIFIED; fuel tank and DEF fill is reached by a lowering ladder on Deere (VERIFIED OM "Fill Fuel Tank").

## 7. Boom

### Center rack and lift

- Parallel-link: the boom hangs from the rear on a parallel-link lift ("rugged and durable parallel-link design", Case; "Lubricate boom lift arm pins", Deere OM). Case 4430: 61-213 cm; Case 4440: 48-213 cm (24-84 in); Deere R4045: 0.498-2.451 m (19.6-96.5 in); NH front boom: 0.55-3.0 m; Hagie 0.58-2.72 m (all VERIFIED).
- Rack position: the center section hangs behind the rear frame; the rearmost boom point is 1.7 m behind the rear tire, x 9.06 on the R4045 (VERIFIED). Lowest boom at 0.5 m puts the rack just above ground; spraying canola the rack is at y 1.5-1.9.
- Center rack suspension: Deere "dual swing link suspension" (pendulum) isolates the boom from chassis roll (VERIFIED, AU brochure). Raven can add an active center-rack rotation (SNIPPET, K-State MF3299 https://bookstore.ksre.ksu.edu/download/automatic-boom-height-control-technology-for-agricultural-sprayers_MF3299 ).

### Structure and sections for 36.6 m

- Truss: Case describes "large, rectangular tube structure and a truss-style design with fewer but larger support members" (VERIFIED, Case brochure). Deere offers a steel boom and a carbon-fiber "truss-style" boom (VERIFIED, Deere sheet). NH front booms are a MonoBeam up to 120 ft (VERIFIED, NH page) plus a truss option; MonoBeam is a single steel beam with nozzles behind it.
- Truss dimensions: UNVERIFIED, we found no published depth. Use a triangular truss: inner wing depth 0.55 m, top chord 0.08 m tube, two bottom chords 0.06 m, diagonals every 0.6 m, tapering to 0.20 m depth at the tip. Carbon boom is dark grey/black; steel/aluminum is galvanized silver or painted body color.
- Mechanical sections: Deere's manual lists an inner fold cylinder, an outer fold cylinder, and a breakaway tip, so per side: inner wing, outer wing, breakaway tip (VERIFIED existence). Lengths are our split, UNVERIFIED: center 3.0, inner 8.0, outer 5.5, tip 3.3 per side (3.0 + 2 x 16.8 = 36.6). Folded length 10.8 m (VERIFIED) agrees with inner 8 + overlap.
- Spray sections (valve groups, not fold sections): Deere 11 on 120 ft (9 on 100 ft, 13 on 132 ft); Case 7 on 120 ft; Hagie 9 (VERIFIED). The Case system can run 36 virtual sections with AIM Command FLEX.
- Breakaway: Deere steel 3.3 m, carbon 3.7 m, full boom breakaway 34 degrees back; Case 120 ft tip 2.7 m (9 ft), full boom 30 degrees; Hagie 3 m on 120 ft (VERIFIED).
- Nozzles: spacing 20 in (50.8 cm) or 15 in (38.1 cm) (Deere), 20 in or 30 in on-center (Case). Nozzle bodies hang from a stainless or polypropylene spray pipe running along the boom's lower front chord; each body is 0.15 m tall with a short drop to a flat-fan tip. Air-induction or venturi tips, coarse spray (VERIFIED nozzle spacing; body size UNVERIFIED).

### Height control

- Sensors: Raven AutoBoom UltraGlide uses 3 ultrasonic sensors on 100 ft and 5 on 120 ft (2 per side + 1 on the center rack); Deere BoomTrac Pro 2 five-sensor; Raven XRT uses radar, 5 as standard on 120 ft, wired for 7 (SNIPPET and VERIFIED from https://www.producer.com/crops/bigger-booms-require-field-manners ). Physical form: small cylindrical ultrasonic heads (0.08 x 0.12 m) or radar boxes (0.1 x 0.1 x 0.05 m) on short arms hanging below the boom; inner wing sensors about 4-7 m from the center, outer wing sensors at the wing joint, center sensor on the rack (UNVERIFIED).
- Deere claim: the tip stays within 10 in (25 cm) of target height 95% of the time at 12 mph (19 km/h), 30 in boom height, 120 ft carbon boom (VERIFIED, Deere sheet; marketing study).

### Folded transport

- Rear-boom machines fold the wings forward along both sides, the inner wing swinging to point forward and the outer wing folding back over it, resting in cradles on the sides of the frame. Top of folded boom in cradle y 3.975, tip 1.74 m ahead of the front of the machine, overall folded boom width 3.66 m (VERIFIED, Deere OM; the fold motion is UNVERIFIED but implied by the "boom wings ... into cradles" procedure).
- Transport steps: engage the transport lock, narrow tread, boom lowered completely onto cradles; fold needs machine speed under 8 km/h (VERIFIED, OM). Nozzle bodies near the tips are removed for transport.
- Time to fold: Deere "Full Boom Auto Unfold/Fold" is one-touch, about 20-40 s (UNVERIFIED).

## 8. Spray: what a road observer sees

- Spray fan sheet: flat-fan tips at 0.5 m spacing with a 110 degree fan overlap into a continuous curtain, about 0.5 m deep, 36.6 m wide (UNVERIFIED geometry; 110 degree, 20 in spacing, 20 in height rule from https://saskpulse.com/topic/field-management/page/4/ SNIPPET). The sheet is visible only within 2 m of the boom.
- Droplets: coarse to very coarse, driven by drift rules; a canola fungicide pass uses 10 US gal/ac (40 L/ac, about 100 L/ha) (SNIPPET, ADAMA label via Canola Council search result https://canolacouncil.org/?p=11854 ). Coarse drops fall quickly, so there is no fog drifting across the canola field at normal wind.
- From a pickup at 100-500 m: a faint translucent haze under and just behind the boom, brightest when looking toward the sun (backlit mist). Against low sun the fine fraction glows white-gold; with the sun behind you it is nearly invisible (UNVERIFIED, general optics).
- Drift: operate under 15 km/h wind (SNIPPET, Canola Council https://canolacouncil.org/?p=8111); lower boom reduces drift: "a boom at 50-60 cm above the target will have half the drift of a boom 90-100 cm" (SNIPPET, https://canolacouncil.org/?p=7680 via search). Dust from the tires in a dry July is more visible than the spray: a dust plume rises behind each rear wheel on dry gravel headlands.
- Timing of spray: canola sclerotinia fungicide at 20-50% bloom, usually early to mid July in SK (SNIPPET, https://canolacouncil.org/?p=11854 ). That matches the sprayer being in a flowering yellow canola field on a July day.

## 9. Operating speeds and boom motion

- Field speed: Deere R4045 and 412R 0-40 km/h (0-25 mph) spray range, transport 56 km/h (35 mph); R4030 32 km/h; Case 4440 48 km/h top (VERIFIED). Typical working speed is 15-25 km/h (UNVERIFIED; SNIPPET: Saskatchewan Pulse worked example uses 14 mph = 22.5 km/h at 10 US gal/ac, 20 in spacing, https://saskpulse.com/topic/field-management/page/4/ ). Use 20 km/h (5.6 m/s) as the default.
- Headland turns: the sprayer does not fold; it raises the boom (Deere "Boom Return to Height" and the Case AutoFold Plus return to the last height) and turns on the headland with the wing sections shut off by the section control and AccuBoom (VERIFIED existence of the features; the maneuver is UNVERIFIED). Deere turning radius 8.7 m means a U-turn takes about 17 m of headland per pass plus the boom reach (the 36.6 m boom swings out around the turn). Hagie has all-wheel steer: 5.3 m radius (VERIFIED). Passes are 36.6 m apart (minus overlap), with the sprayer driving in tramlines (the same wheel tracks every pass).
- Boom tip motion (all UNVERIFIED unless noted; for animation only):
  - Bounce: vertical tip offset of +/-0.12 m standard deviation (the Deere claim, 95% inside 25 cm, VERIFIED at 12 mph) at frequency 0.6-1.5 Hz (the chassis air suspension ride mode, boom pendulum swing 0.3-0.6 Hz), with a slow wander of the whole boom height by +/-0.1 m.
  - Roll: chassis roll of +/-1.0 degree at 0.4-0.8 Hz, with the boom partly counter-rolling through the center rack so wing roll is +/-0.4 degree.
  - Yaw/lead-lag of the tips: +/-0.1 m horizontal at 0.4-0.6 Hz at 20 km/h, increasing in the turn.
  - Wing flex: outer wing flex 0.1 m at 1.5-2 Hz, small, lagging the chassis input by a quarter cycle.
  - Cheap implementation: tip y = h0 + 0.12 (0.6 sin(2 pi 0.7 t) + 0.4 sin(2 pi 1.3 t + 1.7)); left and right wings with a 0.3 rad phase offset and opposite sign for the roll term.
- Notes: Raven XRT "boom stops moving as soon as it reaches the target zone, with no bouncing" (SNIPPET, Producer article) is marketing; real booms still wander.

## 10. Paint schemes (generic, no logos)

No source (UNVERIFIED, general market knowledge):

- Green body and cab with yellow wheel rims and yellow hubs, black frame and legs, dark grey or black carbon boom (the Deere look).
- Red body and cab with white or black rims, black frame, silver or galvanized boom, white or grey cab roof (the Case look).
- Blue body and cab with white or grey wheels, grey boom (the NH look).
- White or silver body with dark trim (Apache, Hagie variants).

Common to all: stainless product tank left unpainted, bright grey, caught by the sun as a large bright rounded mass; glass dark; boom cradle rails, handrails and ladders in black or yellow; an orange SMV triangle on the boom; amber beacon on the roof. Four generic liveries are enough: green/yellow, red/black, blue/white, white/grey.

## 11. What makes a sprayer read as a sprayer

From 300 m (all UNVERIFIED, the visual argument; the numbers are VERIFIED dimensions):
1. Stilts: a tall body on four thin vertical legs with a clear gap of 1.45 m under the frame, and tall narrow wheels (2.0 m diameter x 0.4 m wide). A tractor or combine has fat, low wheels. A 1.45 m daylight gap under a 3.9 m machine is the strongest cue.
2. A high, boxy, mostly glass cab perched at one end, roof at 3.9 m, nearly as tall as the machine; no long hood in front of it.
3. A big pale, rounded tank mass in the middle at about the cab's height (top at 3.56 m).
4. The boom: when working, a 36.6 m thin horizontal line (silver or black) at y 1.5-1.9 behind the machine, four times the machine's length, slightly rolling; when folded, two long arms along the sides of the body, pointing forward past the cab by 1.7 m.
5. Spray: a faint haze behind the boom when backlit.

From 1 km: the machine is 0.5 degrees long and 0.23 degrees tall, the unfolded boom is 2.1 degrees wide (36.6 m). The cues that survive are the thin wide horizontal line behind a small stilted blob that moves slowly (5.6 m/s, or 20 km/h) along a straight, evenly spaced track at 36.6 m intervals, with a dust or haze flag behind it. Boom folded at 1 km: a 10.8 m long dark bar on stilts, still readable by the stilts and the cab bump. Draw the wheels dark (tire black) so the gap under the frame stays visible.

## What we could not verify

- Cab footprint, tank envelope, engine hood size and position per brand, cab position along the machine, stack height, mirrors (our placement).
- Where the Deere R-series engine sits (front per Harvest Data, no text on the exact position).
- Boom truss depth and fold-section lengths for a 120 ft boom, fold sequence timing, sensor mounting positions.
- Overall dimensions of the RoGator RG1100, Apache AS1240 (only AS1220 found), NH Guardian from the NH site (values are script-loaded; the SNIPPET figures come from dealer listings).
- Share of rear-boom versus front-boom sprayers in Saskatchewan.
- Boom tip frequencies and amplitudes, headland turn procedure, spray plume visibility and the droplet look (no study found; searches on boom dynamics returned an error and were not retried).
- Typical canola canopy height in July and the exact boom height used in canola (we have the 0.5 m above target rule, not Saskatchewan's own recommendation).
- ritchiespecs.com, machinesandbids.com and the PAMI sprayer report were blocked or missing; all values came from other sources.

## Source list

- Deere 400/600 series and Hagie STS brochure (spec tables), https://www.deere.com/assets/pdfs/region-4/products/sprayers/4940012-self-propelled-sprayers-floaters.pdf (VERIFIED)
- Deere 4 Series Australia brochure, https://www.deere.com.au/assets/pdfs/common/products/sprayers/dsaa69501au-4-series-sprayers.pdf (VERIFIED)
- Deere R4030/R4038/R4045 operator's manual OMKK25455, http://manuals.deere.com/omview/OMKK25455_19/toc.html (VERIFIED: dimension pages, tire pages, fold and transport pages)
- Harvest Data R4045, https://harvesterdata.com/directory/sprayer/john-deere-sprayers/r-series-john-deere-sprayers/r4045/ (VERIFIED)
- Case IH Patriot brochure, https://titanmachinery.ua/images/media/4338/17meac1001_cominb_patriot_sprayer_series_bro_final_low1.pdf ; CNH one-pager, https://preview.thenewsmarket.com/Previews/CNHA/DocumentAssets/461040.pdf (VERIFIED)
- CodeReady aggregator pages: Patriot 4440, Apache AS1220, Miller Nitro 4275, Hagie STS16, RoGator RG1100 (VERIFIED opened, aggregated data)
- NH Guardian pages, https://agriculture.newholland.com/en-us/nar/products/spraying-equipment/guardian-front-boom-sprayers/sp310f and the Africa spec page above (VERIFIED text, SNIPPET for numbers)
- Western Producer, AutoBoom XRT, https://www.producer.com/crops/bigger-booms-require-field-manners (VERIFIED)
- K-State MF3299, https://bookstore.ksre.ksu.edu/download/automatic-boom-height-control-technology-for-agricultural-sprayers_MF3299 (opened, VERIFIED description of ABHC)
- Canola Council, https://canolacouncil.org/?p=8111 , https://canolacouncil.org/?p=7680 , https://canolacouncil.org/?p=11854 (SNIPPET); Saskatchewan Pulse, https://saskpulse.com/topic/field-management/page/4/ (SNIPPET)
