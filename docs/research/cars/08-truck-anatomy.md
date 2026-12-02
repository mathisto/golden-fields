# Heavy truck anatomy for Canadian prairie traffic (cars lane 8)

Scope: a parts list with dimensions for the big rigs on Highway 1 in Saskatchewan and Manitoba (aero sleeper and
long-nose tractors, 53 ft dry vans and reefers, Super B grain hoppers, tankers, flatbeds, livestock pots), how they
articulate, what the lamps and tape look like, and what reads at 20 m, 300 m and 2 km. It feeds the redesign of
`src/cars.js` (semi = tractor + trailer from one superellipse template; looks bad and see-through under the box).
Builds on `01-highway1-traffic.md`, `02-procedural-vehicles.md` and `SYNTHESIS.md`; it does not redo them. Written
2026-12-02. All dimensions in meters unless marked. American spelling.

Evidence legend: **OPENED** = we fetched and read the page, PDF or code. **SNIPPET** = search summary only.
**UNVERIFIED** = our knowledge or arithmetic (arithmetic from OPENED numbers says so in the row). Where a row mixes
labels, the weakest one governs the number it names.

## Top findings

1. **The body is the least of the problem; the joints are wrong.** `cars.js` chains bodies with `back += Lb - 0.9`,
   a 0.9 m overlap (OPENED, code). A real rig has a positive gap of about 0.9 to 1.1 m between the back of the
   cab or sleeper and the trailer face (SNIPPET: International says keep it at or under 36 in = 0.91 m on a fixed
   fifth wheel; SmartWay talks of 45 in down to 25 in), bridged at the top by 24 in (0.61 m) side extenders
   (OPENED, Freightliner). The trailer face is flat, not tapered. That is the whole "sleeper pokes through" bug.
2. **Tire counts are off by about half.** Real semi: 10 tractor tires (2 steer singles, 8 drive in duals) plus 8
   trailer tires = 18 tires, 5 axles. Real 8-axle Super B (the 62,500 kg configuration in the MOU: steer 5,500 kg +
   tandem drive 17,000 + tridem lead 23,000 + tandem pup 17,000 = 62,500, OPENED): 10 + 12 + 8 = **30 tires**. The
   9-axle tridem pup variant exists (SNIPPET, Lode King "Tridem Pup") and has **34 tires**; the 34 in the brief is that
   9-axle set, not the 8-axle one. `cars.js` gives the tractor 6, the van 4 and each hopper 4 (OPENED, code).
3. **The under-trailer view is the "see-through".** From the roadside you look under the box: a real rig has floor
   crossmembers, landing gear legs 2.67 m behind the pin (OPENED, Utility 105 in), air tanks, slider rails, spare
   carrier and mud flaps, plus a side skirt on roughly 40 to 50% of new Canadian box trailers (OPENED, ICCT/Pollution
   Probe 2015). We have none, so sky and far-lane grass show through a clean 1.05 m slot.
4. **Our trailer sits legally wrong.** Tandem center is 2.25 m from the rear in `cars.js` (OPENED, code), which gives
   a kingpin-to-axle wheelbase of 16.15 - 0.91 - 2.25 = 13.0 m. The Canadian MOU caps semitrailer wheelbase at 12.5 m
   (OPENED), so the slider is always forward of that: tandem center at 2.8 to 3.6 m from the rear, which also moves
   the wheels to where photos show them.
5. **Super B hoppers are shorter and lower than our template.** Lead 27 ft 10 in to 28 ft 6 in (8.5 to 8.7 m), pup 29 ft
   6 in to 30 ft 9 in (9.0 to 9.4 m) (SNIPPET, Doepker, Lode King, Platinum, Wilson listings); we use 11.0 m each. Top of
   the tarp hood is 3.66 m (OPENED, Doepker Legacy), about 0.4 m under the tractor roof fairing. Each trailer carries a
   tri-axle at the rear, 1.52 m between axles (OPENED), 22 in (0.56 m) hopper ground clearance (OPENED). Two hoppers per
   trailer, four per set (SNIPPET, Doepker listings), with a side-rolling tarp, aluminum catwalk and ladders (OPENED).
6. **Legal envelope, all OPENED (MOU Jan 2019, SGI):** width 2.6 m, height 4.15 m, tractor-semitrailer 23 m overall,
   semitrailer 16.2 m, kingpin setback at most 2.0 m, B-train 27.5 m overall, box length total at most 20 m, tractor
   wheelbase at most 6.2 m (6.8 m with shorter trailers), tandem spread 1.2 to 1.85 m, trailer track 2.5 to 2.6 m,
   rear aero devices may add 1.52 m, mirrors 0.30 m beyond width.
7. **Canadian lamp and tape rules give the night look for free** (OPENED, Transport Canada pages): three yellow ID
   lamps 150 to 300 mm apart at the top front of the tractor cab, two yellow front clearance lamps, three red ID lamps
   at the top rear of the trailer, two red rear clearance lamps at the top corners, red/white (or, Canadian option,
   white or yellow) retroreflective tape along the sides at 0.375 to 1.525 m and across the rear.
8. **Mix.** July Highway 1 trucks are class 9 (5-axle) about 48%, class 10 (6+ axle single trailer) about 20%,
   multi-trailer about 27%, single-unit about 4% (OPENED chart, lane 1). Grain hoppers are only part of the 27%: Highway 1
   is a through-freight corridor, so we propose about 12 of 100 trucks as Super B hoppers, not the 32% of trucks that
   `KINDS` gives B-trains now (all hoppers). No source measures body type; Matt's photos are the check (see Gaps).
9. **Size the parts for 300 m, not 20 m.** At 5120x1440 and about 90 degrees horizontal FOV (about 57 px per degree,
   UNVERIFIED FOV) a 16 m van at 300 m is about 175 px long and 43 px tall. What sells a truck there is silhouette:
   the flat van, the dark tractor with a roof fairing, the extender seam, the dark under-box band or skirt, and the
   duals as dark blocks. Detail below 0.3 m is a shader job at close range only.

## What `cars.js` has now (OPENED, code)

| Item | Now | Real | Note |
|---|---|---|---|
| Tractor L x W x H | 7.20 x 2.48 x 3.90 | 7.6 to 8.2 x 2.3 to 2.5 body (2.96 over mirrors) x 3.9 to 4.1 with fairing | VNL: 2.27 over cab, 2.96 over mirrors (OPENED) |
| Tractor axles | fo, L-1.9, L-0.6 (spread 1.3) | steer at 1.15 behind the bumper; drive tandem spread 1.30 to 1.37 | steer too close to the nose (0.58 m) |
| Tractor tires | 6 singles, 0.55 wide | 2 steer + 8 drive (4 duals) | draw each dual as one instance with two bulges |
| Body gap | overlap 0.9 | gap +0.9 to 1.1 | trailer nose taper makes it worse |
| 53 ft van | 16.15 x 2.60 x 4.11, clearance 1.05, tandem L-2.9, L-1.6 | tandem center 2.8 to 3.6 from rear, spacing 1.25 | wheelbase 13.0 m now, legal max 12.5 |
| Hopper | 11.0 x 2.55 x 3.60, 2 axles | lead 8.5 to 8.7, pup 9.0 to 9.4, 3 axles each | wheelbase sum must be at most 17 m |
| Chain overlap for hoppers | 0.9 overlap | pup nose about 0.7 m behind lead box end (derived below) | |

## Tractor parts list

Conventions: x measured back from the front of the bumper, y above ground, z lateral from the centerline. "Frame
bottom" is about 0.75 to 0.8 m above ground (UNVERIFIED, from loaded radius 0.49 m plus the 0.23 to 0.30 m
axle-to-frame figures in the Peterbilt body builder manual, OPENED).

### Variants and rough fleet shares (shares UNVERIFIED)

| Variant | Examples | Look | Share of tractors on the corridor |
|---|---|---|---|
| Aero conventional sleeper, 60 to 80 in | Cascadia, T680, 579, VNL, LT/RH | sloped hood, integrated roof fairing, side extenders, chassis fairings, hidden exhaust under cab (horizontal aftertreatment RH) or one vertical stack | about 70% |
| Long-nose sleeper | W900/W990, 389, T800 | long flat hood, flat chrome grille, two vertical stacks, chrome tanks, shorter flat-top sleeper | about 15% (owner-operators, flatbed, grain) |
| Day cab | Cascadia 116/126, T680 day, 389 day | same cab without sleeper, roof deflector, often pulls B-trains and tankers | about 15% |

### Dimensions (aero sleeper unless noted)

| Part | Dimension and placement | Evidence |
|---|---|---|
| Bumper to back of day cab (BBC) | Cascadia 116 about 2.95 m, 126 = 3.22 m; 579 = 118 or 124 in (3.0 or 3.15 m); 389 = 131 in (3.33 m); W900L = 130 in (3.30 m) | OPENED (Freightliner AU sheet; Peterbilt manual); SNIPPET (Kenworth brochure) |
| BBC with sleeper | Cascadia 126 with 60 in XT: 4.52 m (60 in RR also 4.52); Volvo VNL 760: 4.64 m; VNL 860: 4.84 m | OPENED (AU sheet; volvotrucks.ca) |
| Steer axle behind bumper | VNL: 1.16 to 1.18 m (BBC minus effective front-axle-to-back-of-cab: 190.4 - 144.1 = 46.3 in) | OPENED, our subtraction |
| Wheelbase (to center of drive tandem) | sleeper aero 5.6 to 6.45 m (VNL 223 to 254 in); Cascadia 4.43 m day cab AU; 389 test unit 273 in (6.93 m); limit 6.2 m, to 7.2 m only with a shorter trailer (table in MOU) | OPENED (volvotrucks.ca, MOU); SNIPPET (389 unit) |
| Drive tandem spread | 1.30 and 1.37 m (Cascadia); legal 1.2 to 1.85 m | OPENED |
| Cab width | VNL over cab 2.27 m (89.4 in); International 82 in = 2.08 m; Kenworth W900 infobox 102 in is the overall legal width | OPENED (Volvo); OPENED (International) |
| Width over mirrors | 2.96 m (116.5 in) all VNL; legal: mirrors may stick out 0.30 m past 2.6 m | OPENED |
| Roof height, no fairing | Cascadia day cab 3.03 m; 60 in XT sleeper 3.455 m; 60 in raised roof 4.065 m; VNL 760/860 3.14 m | OPENED (AU sheet; Volvo) |
| Sleeper roof above frame bottom | 389-131: 44 in cab 2.08 m, 72 in high roof 2.52 m, 78 in 2.58 m; 579: 72 in high 2.59 m, 80 in 2.70 m | OPENED (Peterbilt manual table 3-2) |
| Sleeper depth (front to back) | 0.91 (36 in) to 1.78 m (70 in) for 58 to 80 in sleepers | OPENED (same table) |
| Overall height with roof fairing | about 3.9 to 4.1 m (eCascadia 157.4 in = 4.00 m), always at or under the trailer roof (4.11 m) | SNIPPET (prior lane 2) |
| Hood (aero) | length about 1.7 to 2.0 m, top slopes from cowl (1.7 m) to nose (1.35 m); headlamps 0.9 to 1.1 m high, legal 0.56 to 1.37 m | UNVERIFIED hood; OPENED headlamp range (Transport Canada trucks page) |
| Hood (long nose) | hood about 2.4 to 2.9 m, flat vertical grille about 1.1 m wide, tall chrome grille, flat-top fenders, visor 0.2 to 0.3 m deep | UNVERIFIED |
| Bumper and grille | steel or painted bumper face 0.25 to 0.35 m tall at y 0.45 to 0.8, integrated FUPD (front underrun) bumper on Cascadia AU | UNVERIFIED size; OPENED FUPD |
| Cab steps | 2 per side, y about 0.45 and 0.85; Cascadia has the step integrated into a seam-to-seam fuel tank | OPENED (AU sheet), UNVERIFIED y |
| Fuel tanks | aluminum cylinders, 20/23/26 in = 0.51/0.58/0.66 m dia (Peterbilt), Cascadia round 25 in = 0.635 m or 735 x 700 mm "LCS" section; 100 gal usable: 1.65 m (23 in) or 1.28 m (26 in) long; 120 gal: 1.96 m (23 in); 150 gal: 1.88 m (26 in). One each side, under the cab door between steer and drive axles, bottom about 0.45 to 0.5 m, outer face about 1.0 to 1.1 m from the centerline, polished or painted, strapped | OPENED (manual tables 3-25/26; AU sheet); UNVERIFIED placement |
| DEF tank | Peterbilt 10 to 20 gal: 0.70 x 0.40 m footprint, height = frame rail 0.27 m; Cascadia 49, 87 or 200 L; frame-mounted behind the fuel tank (usually passenger side), or split into the fuel tank | OPENED |
| Battery box | standard BOC 1.04 m long (40.9 in), space-saver 0.64 to 0.72 m; frame-mounted on the driver side below the step, or between rails, or in-cab | OPENED |
| Exhaust | Cascadia standard: horizontal aftertreatment RH under cab with horizontal tailpipe; options gantry or B-pillar vertical (day cab). Peterbilt back-of-cab stack: standpipe bottom 1.76 to 1.80 m above frame bottom, top typically 3.5 to 3.9 m; 389s run chrome dual stacks about 0.13 m dia | OPENED (AU sheet; manual table 3-22); UNVERIFIED stack top and diameter |
| Frame rails | web 0.287 m (11 x 85 x 287 mm) or 10.625 in (0.27 m), 0.86 m outside width UNVERIFIED | OPENED (AU, Peterbilt) |
| Fifth wheel | top of plate about 1.18 m (46.5 in, Utility trailer rated height); fifth wheel center about 0.0 to 0.35 m ahead of the tandem center (our derivation below) | OPENED (Utility); UNVERIFIED offset |
| Mirrors | west-coast: two per side on a tubular bracket, flat 0.18 x 0.40 m plus a convex 0.2 m round, outermost edge at +/-1.48 m (half of 2.96); long-nose: plus a round convex on each fender | OPENED (width); UNVERIFIED sizes |
| Roof | roof fairing wedge to 4.0 m; side extenders 24 in = 0.61 m long flat plates at the rear corners of the sleeper; optional gap fairing; air horns (2 chrome trumpets) on the roof or behind the cab on many long-nose | OPENED (extenders); UNVERIFIED rest |
| Chassis fairings | aero skirts between the steer and drive axles hiding frame, tanks and battery box; Cascadia 2018 "revised chassis fairings"; painted body color or dark | SNIPPET (Wikipedia) |
| Mud flaps | 0.61 m wide (24 in), hang 0.25 m off the ground, behind the drive tires; chrome or black | UNVERIFIED |
| Cab roof lamps | five amber lamps in a row along the top of the visor or cab front: exactly three ID lamps centered 150 to 300 mm apart, two clearance lamps at the widest point | OPENED (Transport Canada: three ID, two clearance); UNVERIFIED that the layout is usually five |
| Headlamps and DRL | two white low/high lamps at y 0.9 to 1.1, DRL required in Canada, fog lamps low in the bumper | OPENED (TC), OPENED (AU LED headlamps with DRL) |
| Rear marking (tractor) | two pairs of 300 mm white strips on the upper rear corners of the cab, and two red/white sections at least 0.6 m long on the fenders or mud flap brackets at or below 1.525 m | OPENED (TC) |

### Tires, wheels and axle counts

| Item | Value | Evidence |
|---|---|---|
| Drive and trailer tire | 11R22.5: 1.054 m OD, 0.490 m loaded radius; 295/75R22.5: 1.013 m OD, 0.475 m loaded radius; rim 22.5 in = 0.572 m so the rim is 54 to 56% of the diameter | OPENED (Toyo 2024 dimension table) |
| Steer tire | 385/65R22.5, 295/80R22.5, 315/80R22.5 or 11R22.5 on 8.25 or 12.25 in wheels; about 1.0 to 1.1 m OD | OPENED (AU sheet), OD UNVERIFIED |
| Dual pair width | 0.30 m section per tire, centers about 0.33 m apart, so one dual is about 0.62 m wide; existing 0.55 m instance is close | UNVERIFIED |
| Wide-base singles | 445/50R22.5 on 14 in wheels, about 0.98 m OD (UNVERIFIED); marginal in Canada: some western provinces cut axle weight limits for them (the MOU sets 7,700 kg single axle at 445 mm or wider) | OPENED (ICCT 2015, MOU) |
| Wheel look | tractor: polished or dark alloy (Alcoa 8.25 x 22.5 and "Dura-Black") with a large hub cone; trailer: painted steel, white or gray, with hub-piloted oil caps | OPENED (AU wheel list), UNVERIFIED look |
| Axle counts | tractor 3 axles / 10 tires (steer singles + 4 duals); 53 ft van tandem: 5 axles / 18 tires total; Super B 8-axle: 3 + tridem 3 + tandem 2 = 8 axles / 30 tires; Super B 9-axle: 3 + 3 + 3 = 9 axles / 34 tires | OPENED (MOU weight table), arithmetic |

## 53 ft dry van and reefer parts list

x measured back from the front face of the trailer, y above ground.

| Part | Dimension and placement | Evidence |
|---|---|---|
| Box | 16.15 m (636 in) x 2.60 m x 4.11 m (13 ft 6 in); Canadian legal 16.2 m semitrailer, 4.15 m high; Utility 3000R reefer: 53 ft, 102 3/8 in wide, 13 ft 6 in on a 46.5 in fifth wheel | OPENED (Hyundai Translead, Utility, MOU) |
| Front corner radius | 4.75 in (0.12 m) extruded aluminum corner post; front panels .040 aluminum, 4 in insulation | OPENED (Utility) |
| Kingpin | 36 in = 0.91 m from the front face (the rule of thumb is 30 to 36 in); setback limit 2.0 m | OPENED (Utility; MOU) |
| Floor and bottom rail | trailer bottom rail about 1.10 to 1.15 m above ground, floor top about 1.2 m (dock height 48 in); existing 1.05 clearance is close | UNVERIFIED |
| Landing gear | two steel legs 2.67 m behind the kingpin (105 in, Jost A401 50,000 lb); alternates 107 in and 98.5 in; legs 0.2 m square, x-braced, crank on the right, foot pads 0.3 to 0.4 m above ground retracted | OPENED (Utility), SNIPPET (Hale) |
| Slider tandem | Hendrickson air-ride with 49 in (1.245 m) axle spacing; slider rail 96 in (2.44 m) of travel, tandem center from 1.78 m to 4.2 m ahead of the rear; Canadian legal wheelbase at most 12.5 m forces the center at or beyond 2.74 m from the rear | OPENED (Utility; MOU), our arithmetic |
| Tires | 295/75R22.5 Michelin X Line Energy on 22.5 x 8.25 steel wheels, duals, track 2.5 to 2.6 m | OPENED (Utility; MOU) |
| Side skirts | 40 to 50% of new Canadian box trailers (2015); Utility's skirt is a standard option; panel about 6 to 8 m long, bottom edge at 0.18 to 0.30 m, top at the bottom rail (1.1 m), from about 1 m behind the landing gear to about 1 m ahead of the tandem | OPENED (ICCT 2015); SNIPPET (patents: 7 to 8 in clearance, 32 in tall, 20.5 ft long, front 6 to 54 in behind the landing gear); UNVERIFIED current share |
| Rear impact guard (ICC bar) | CMVSS 223; bottom edge at most 0.56 m above the ground at every point, horizontal member at least 100 mm tall, spans to within 100 mm of each side, at most 305 mm forward of the rear extremity; looks like a steel tube or W-section bumper under the rear doors. Applies from 4,536 kg GVWR; effective 2007 in Canada. (FMVSS 224 text is the harmonized copy we opened; the CMVSS TSD gave the test method only) | OPENED (49 CFR 571.224 on Cornell); SNIPPET (CMVSS date) |
| Rear doors | two swing doors, 4 hinges each, two vertical cam-lock rods with handles at 1.1 to 1.4 m per door; or roll-up door on some (retail, rail) | UNVERIFIED |
| Rear lamps | two red ID/clearance lamps at the top corners; three red ID lamps centered at the top, 150 to 300 mm apart; two stop/tail/turn clusters at the bottom corners (about 0.9 to 1.2 m, UNVERIFIED); two red side-marker lamps and reflectors, one per side, at 0.38 to 1.53 m, as far back as practical | OPENED (TC trailers page) for ID, clearance, side marker |
| Front lamps | two yellow clearance lamps at the top front corners; two yellow side markers at the front, at least 0.38 m high; intermediate amber side marker at mid-length on 9 m and longer trailers | OPENED (TC); UNVERIFIED intermediate |
| Conspicuity tape | **required** in Canada for 2032 mm and wider trailers of 4,536 kg or more (DOT-C/C2/C3/C4): sides red/white, continuous or evenly over at least 50% of the length, between 0.375 and 1.525 m; rear lower stripe full width; stripe on the horizontal element of the rear bumper; two pairs of 300 mm white strips on the upper rear corners; **Canadian option: solid white, yellow, or white and yellow on the sides and rear lower stripe**; tape at least 75 mm from the edge of any lamp | OPENED (TC trailers page) |
| Roof | aluminum or galvanized, seen only from overpasses; ribs visible as faint stripes; some vans have a translucent roof panel strip | UNVERIFIED |
| Sides | smooth aluminum or composite, vertical seam lines every 0.6 m or logo-free painted panels; a lower rub rail at 0.3 to 0.4 m above the bottom rail | UNVERIFIED |
| Mud flaps | 0.6 m wide, behind the rear duals, bottom at about 0.25 m, often with anti-spray fins | UNVERIFIED |
| Underside | I-beam crossmembers every 0.30 to 0.40 m (dark band under the floor), air tank 0.25 m dia between the tandem and the landing gear, frame rails 0.9 m apart | UNVERIFIED |
| Reefer unit | front-mounted unit in the gap above the fifth wheel, about 1.9 to 2.2 m wide, about 0.5 to 0.6 m deep (Carrier Vector condenser depth 22.8 in = 0.58 m), top near the trailer roof line; box front 4 in insulation; diesel tank under the floor; same box otherwise; a visible exhaust and a dark grille | SNIPPET (Carrier); UNVERIFIED size and height |

### Kingpin geometry for one rig (our derivation)

Back of aero sleeper at x_s (4.52 m for Cascadia 60 in XT, 4.84 for VNL 860), gap g = 1.0 m, kingpin 0.91 behind
the trailer face: kingpin at x_s + 1.91 = 6.43 to 6.75 m from the bumper. Tandem center is front axle 1.16 + wheelbase
5.6 to 5.66 m = 6.76 to 6.82 m, so the fifth wheel sits 0.07 to 0.33 m ahead of the tandem center, which is the
usual setting. Overall: 6.5 + 15.24 = 21.7 m, inside the 23 m cap (OPENED). The trailer face is therefore at
x_s + 1.0 m, and the rig is about 21.7 to 22.0 m. Offtracking on our highway curves (R of 1 to 2 km): trailer
tandem sits inside the tractor path by about L^2 / (2R), 12^2 / 2000 = 0.07 m, so a straight-line chain with per-body
yaw is fine; model the pivot only for grid-road turns (UNVERIFIED but simple).

## Super B hopper parts list

| Part | Dimension and placement | Evidence |
|---|---|---|
| Rig | tractor, lead trailer, pup (rear) trailer; 8 axles at 62,500 kg (steer 5,500 + tandem drive 17,000 + tridem 23,000 + tandem 17,000; the MOU table stops at eight axles); 9-axle tridem-tridem sets exist; MOU limits: 27.5 m overall, box length at most 20 m total, sum of trailer wheelbases at most 17 m, rear kingpin setback at most 2.0 m, tridem spread (outer axles) 2.4 to 3.1 m, fifth wheel on the lead at most 0.3 m behind the center of the last axle | OPENED (MOU) |
| Lead trailer | box 27 ft 10 in to 28 ft 6 in (8.48 to 8.69 m); wheelbase 8.89 m (29 ft 2 in); tridem with 60 in (1.52 m) between axles; fifth wheel deck at its rear | OPENED (Doepker Legacy listing) for wheelbase and spacing; SNIPPET (lengths) |
| Pup trailer | box 29 ft 6 in to 30 ft 9 in (9.0 to 9.37 m); wheelbase 7.40 m (24 ft 3 in); kingpin 18 in (0.46 m) from the nose; axles at the very rear; Doepker lists "5 axles total, lead tridem" so the pup is a tandem on the 8-axle set (tridem pups on the 9-axle set) | OPENED (Doepker); SNIPPET (lengths, Lode King tridem pup) |
| Width, height | 102 in (2.59 m) wide; overall 142 in (3.61 m) to 144 in (3.66 m) to the top of the tarp hood on 22.5 in tires; "wall height" 82 in (2.08 m) | OPENED (Doepker); SNIPPET (Platinum) |
| Hoppers | 2 per trailer, 4 per set (693 + 481 bu lead, 745 + 518 bu pup, 2,437 bu total), V-shaped bins with discharge gates 0.56 m above the ground (22 in hopper clearance) | OPENED (Doepker listing) |
| Skin | 10-gauge aluminum hoppers, aluminum W-frame and wall uprights (visible vertical ribs), stainless steel fenders; steel frame sections painted (PPG topcoat) | OPENED |
| Tarp | Michel side-rolling electric tarp, welded aluminum hood along the top, tarp color a choice (black, blue, gray); catwalk and aluminum ladders (inside the bin); 3-tier pedestal step | OPENED (Doepker) |
| Lamps and tape | LED lights to CMVSS, side signal lights, reflective tape, full-width mud flaps at the landing gear and rear; same lamp rules as vans | OPENED (Doepker), OPENED (TC) |
| Shape from the side | long flat rectangle top (tarp hood at 3.66 m), hopper V cones below the rim, dark gaps between wheel sets, big stainless fenders | UNVERIFIED |
| Weight, tire | tare about 8.9 t for the pair; same 295/75 or 11R22.5 duals (lead 12 tires; pup 8 or 12) | OPENED (tare); UNVERIFIED tire |
| Geometry for the rig | lead trailer front at x = kingpin - 0.5; rear fifth wheel at kingpin + 8.89 + 0.3; pup front 0.46 m ahead of that; sums to about 24.3 m overall; lead box end sits about 0.7 m ahead of the pup face | our derivation from OPENED numbers |
| Hopper traffic share | no measured number for Highway 1. Hoppers feed elevators and spur lines, so they are rarer on the through corridor than on provincial secondary roads | UNVERIFIED |

Long combination vehicles (Turnpike and Rocky Mountain doubles, up to 41 m on some routes) are permitted by fleet
permit in Saskatchewan and Manitoba (SNIPPET: WD1101 and trucknews); the 2025 permit mentions Pinkie Road to Highway
1 at Regina. Rare, skip unless photos show them.

## Other trailers and their shares (UNVERIFIED shares, proposed)

| Type | Key dimensions | Look | Proposed share of trucks |
|---|---|---|---|
| 53 ft dry van | above | white or colored box, skirts about 50% | about 36% |
| 53 ft reefer | above plus front unit | white box, unit on the nose, fuel tank under | about 10% |
| Flatbed, step deck, lowboy | 48 or 53 ft; deck top about 1.5 m flat, 1.0 m on a step deck lower deck (UNVERIFIED); load height to the 4.15 m cap | open silhouette with a load: round bales, steel, lumber, farm machinery under tarps | about 14% |
| Tanker (semi) | aluminum elliptical tank about 12 m long, 2.5 m wide, 2.8 to 3.2 m high (UNVERIFIED); fuel, anhydrous ammonia (white round pressure vessel), liquid fertilizer, water | polished cylinder, ladder and catwalk on top | about 7% |
| Livestock pot | 53 ft aluminum, two or three decks with slatted sides, belly "pot" low in the middle (UNVERIFIED) | open slats show dark gaps with animals; 4.11 m high | about 3% |
| Super B hopper | above | silver, side-rolling tarp, 34 tires | about 12% |
| Other B-train (van, flat, tanker, gravel) | same hitch rules as above | 27% of trucks are multi-trailer (OPENED chart) | about 11% |
| A-train / LCV doubles | 26 m (A-train) or longer | two short boxes with a dolly | about 3% |
| Single-unit (3-ton grain, service, dump) | up to 12.5 m | tandem rear or tandem steer | about 4% (OPENED class 5 to 8 share) |

Check on the class totals from lane 1 (OPENED chart): class 9 about 48% (vans, reefers, tankers, flat, livestock), class
10 about 20% (extra-axle flats, tank tridems), classes 13 and 14 about 27%, single-unit about 4%. Our proposed 36 + 10 + 14 + 7 + 3 = 70
for classes 9 and 10 (68 in the chart), 12 + 11 + 3 = 26 multi-trailer (27 in the chart), 4 single-unit.

Mix of tractors by trailer: hoppers and tankers lean to day cabs and long-nose; vans and reefers lean to aero
sleepers; flats and livestock lean to long-nose (UNVERIFIED).

## Articulation and motion

| Item | Value | Evidence |
|---|---|---|
| Pivot | trailer yaw follows the fifth wheel; each trailer yaws about the center of its own tandem or tridem | UNVERIFIED but standard |
| Offtracking on highway curves | about L^2/(2R): 0.07 m at R = 2 km for a 12 m trailer, 0.07 m for a Super B pair; negligible on Highway 1 | our arithmetic |
| Grid-road turns | tail swing at a 90 degree turn can reach 2 to 3 m; not needed for highway-only traffic | UNVERIFIED |
| Wheel spin | tire circumference 3.18 m (295/75) or 3.31 m (11R22.5); radius 0.50 to 0.53 m | OPENED (Toyo OD), our arithmetic |
| Suspension | tractor walking-beam or air; trailer air-ride; body bob of 20 to 30 mm at 104 km/h on prairie concrete, plus trailer rock | UNVERIFIED |
| Speed | trucks average 104 km/h (lane 1, OPENED) | OPENED |

## What reads at 20 m, 300 m and 2 km

Assumptions: 5120 px across about 90 degrees (UNVERIFIED FOV), so about 57 px per degree; 4 m is about 0.76 deg at
300 m (43 px) and 0.115 deg at 2 km (6.5 px).

| Distance | What the eye gets | Parts that matter | Parts that do not |
|---|---|---|---|
| 20 m | a full truck at 4 m high is about 11 degrees (630 px) tall and 4 m wide in plan; everything above 0.1 m is visible | dual tires with a dark gap between the pair, steel or polished hub, lug nuts, steps, fuel tank cylinders, battery box, exhaust, mirror brackets, visor lamps, grille, tape dash pattern, rear door hinges and lock rods, landing gear legs, skirt panel seams, mud flaps | nothing below 20 mm |
| 300 m | van 175 px long, 43 px tall; tractor 40 px; each dual 6 px | silhouette: tractor roof fairing step, extender and gap seam (a thin dark vertical line), flat van, dark band under the box (floor, skirt top), dark wheel blocks, reefer unit on the nose, hopper V cones and tarp hood, tape as a dashed 2 px line, amber lamp dots on the cab roof | lug nuts, hinges, steps |
| 2 km | a 16 m van is 26 px long and 6.5 px tall; the whole rig is a bar | white or silver box on a darker block, tall vs a car, the slot under the box shading by day | everything but color and height |

### Night constellation (OPENED lamp rules, our sizes)

| View | Lamps and spacing | Pixel footprint at 2 km |
|---|---|---|
| From the front | two headlamps (y 0.9 to 1.1, about 1.8 m apart), three amber ID lamps and two amber clearance lamps on the cab roof at about 3.2 to 3.6 m, two amber trailer front clearance lamps at about 4.0 m, 2.4 m apart; amber side markers low | headlamp pair about 3 px apart, merges into one glare; roof row about 5 px wide, 16 px above the headlamps: reads as a "tall truck" |
| From the rear | three red ID lamps in a tight cluster (150 to 300 mm apart) at about 4.0 m, two red clearance lamps at the top corners 2.5 m apart, two tail clusters 2.4 m apart at about 1.0 m, red side markers; red/white tape lit by headlights of following cars | top row of 3 points (corner, cluster, corner) 4 px wide, 15 to 20 px above two tails; the high red triplet is the truck signature, a car has just two tails |
| From the side | amber side markers at front, middle (9 m or longer) and red at the rear, 0.38 to 1.53 m; the tape row; clearance lamps at the top corners | at 300 m the tape returns the headlights of following traffic as a dashed bright line |

Note the existing `cars.js` night path (OPENED, code) draws four glow sprites per body: two heads and two tails (lines
338 to 377, about 1 m wide). Giving each semi 5 cab roof lamps, 2 front clearance, 5 rear top lamps (3 ID and 2 corner)
and a few side markers is about 12 more sprites per rig, view-dependent; budget below.

## Recommendations (in order)

1. **Fix the joints first (small, root cause).** In `KINDS` chain placement: replace the -0.9 overlap with +gap:
   +1.0 m for tractor to van (sleeper), +0.9 m for day cab with extenders, about -0.7 for lead hopper to pup (pup nose
   inside the lead's fifth wheel deck, derived above), and cut the trailer nose taper (trailer front is flat with a
   0.12 m corner radius). Put the front axle at 1.15 m behind the bumper. This alone removes the poke-through.
2. **Fix tire counts and positions in the wheel instances:** steer: 1 axle, 2 singles at 1.0 to 1.1 m OD, 0.30 to 0.38 m
   wide; drive: 2 axles x 2 duals (instance one dual as 0.62 m wide with a groove). Van tandem: center 2.8 to 3.6 m from
   the rear (choose 3.2 for the default), spacing 1.25. Hopper: lead tri-axle (1.52 m spacing), pup tandem on 70% of
   sets and tridem on 30%, rearmost axle about 0.75 m from the pup's rear. Result: a semi is 10 wheel instances (6 tractor + 4 van, each dual one instance, 18 tires), an 8-axle Super B 16 (6 tractor + 6 lead + 4 pup), a 9-axle 18.
3. **Close the underside:** add a dark belly layer from the floor (about 1.1 m) up to the box and a skirt panel as a
   shader band on the van: from x = 3.8 to 11.5 m from the nose, y 0.25 to 1.1 m, on 50% of vans, painted the box color
   darker by 20%. Hide the far-lane view with the belly; leave the gap from the wheels and the rear 3 m open.
4. **Tractor as a kit of 5 to 6 simple lofts (stations 6 x ring 10 in `bodyTemplate`),** not one template: hood, cab+sleeper,
   roof fairing wedge, side extenders (flat thin box 0.6 x 0.02 x 0.8), chassis fairing / tank cylinders, and stacks
   for long-nose. Aero: sloped hood, no stacks, one visible exhaust on the right behind the cab. Long-nose: flat hood
   2.4 to 2.9 m, two chrome stacks at 3.5 to 3.9 m. Day cab: BBC 3.0 to 3.2 m, a roof deflector to 3.7 to 3.9 m.
5. **Width correction:** tractor body 2.3 to 2.5 m (cab 2.27, extenders about 2.5), mirrors out to 2.96 m total; our
   2.48 m body is plausible only at the sleeper. Do not widen the hood to 2.48.
6. **Hopper dimensions:** lead 8.6 m, pup 9.2 m, 2.59 m wide, top at 3.66 m, with a tarp hood 0.35 m tall and a
   light ladder line; use tri-axle wheel groups and a V profile below the rim to y 0.56.
7. **Lamps by shader mask (daytime) and sprites (night):** amber roof row of 5 on the tractor at y 3.2 to 3.6; red ID
   triplet and 2 corner lamps at 4.0 m on the van rear; amber front clearance lamps at the top corners of the trailer
   (hidden from the front below the fairing line, so keep them only on 10% of vans for the clutter); tail pairs at 1.0 m.
   Tape: dashed band at y 0.5 to 0.6 m on the van sides for 70% of the length, white or yellow-white on 30% of vans
   (Canadian option, OPENED), lit by headlights as a retroreflective highlight (night only).
8. **Mix and paint:** replace the all-hopper B-train weight (0.12 of vehicles) with the table above: vans 0.36,
   reefer 0.10, flat 0.14, tank 0.07, livestock 0.03, Super B hopper 0.12, other B 0.11, LCV 0.03, single-unit 0.04
   (of trucks). Reefer gets the front unit block; flat and livestock need extra shader variants. Tractors: mostly white,
   black, red and blue (lane 1); trailers logo-free with a single stripe band as the fleet look.
9. **LOD:** at more than 300 m draw tractor + van as three bodies (tractor, extender seam, van) with a dark belly
   strip; below 20 m add steps, tanks, stacks, mirrors and hub detail. Wheel instances: 16 to 18 for a Super B is within
   `MAXW` 1536 for 40 to 80 vehicles.

## Gaps and what would settle them

- **Body-type shares** (van vs reefer vs flat vs hopper vs tanker vs livestock) have no measured source. A count from
  `reference/drive/` photos along Highway 1 would settle it (lane 1 suggested the same for RVs).
- **Tractor body dimensions** beyond BBC, cab height and widths (hood length, grille width, step heights, mirror sizes,
  stack heights, fuel tank lateral placement) came from knowledge; a Cascadia or 579 dimension drawing from a body
  builder manual would fix them (the Peterbilt manual was OPENED for tanks, sleepers and exhaust but its figures are
  drawings).
- **Skirt share in 2025 and 2026** is only known for 2015 sales (40 to 50%). Likely higher now; guess 60 to 70%.
- **How common tridem pups are** (9 axles, 34 tires) versus tandem pups (8 axles, 30 tires) came from listings; the MOU
  only fixes the 62,500 kg limit at eight axles. A photo count settles it.
- **Reefer unit size and gap** remain unmeasured (Carrier condenser dimensions labeled without axes).
- **CMVSS 223 geometry** was read from the US copy (FMVSS 224); the Canadian page was not retrievable as text.
- **Sources that blocked fetches:** kenworth.com, peterbilt.com 389 page, truckpaper listings, wilsontrailer.com.

## Sources

- Transport Canada, Trailers: Federal Lighting Equipment Location Requirements:
  https://tc.canada.ca/en/road-transportation/publications/trailers-federal-lighting-equipment-location-requirements
  (OPENED, last modified 2015-03-11)
- Transport Canada, Trucks, buses, MPVs lighting location requirements:
  https://tc.canada.ca/en/road-transportation/publications/trucks-buses-mpvs-federal-lighting-equipment-location-requirements (OPENED)
- Canada Vehicle Weights and Dimensions MOU summary (January 2019): https://ontruck.org/wp-content/uploads/MOU_public.pdf (OPENED)
- SGI Professional Driver's Handbook, vehicle dimensions: https://sgi.sk.ca/pro-driver/-/knowledge_base/pro-drivers/vehicle-dimensions (OPENED)
- Freightliner Cascadia 126 AU spec sheet: https://www.freightliner.com.au/siteassets/documents/cascadia-spec-sheet-126-2024.pdf (OPENED; Australian market, same platform)
- Freightliner Cascadia US page (BBC, 24 in side extenders): https://www.freightliner.com/trucks/cascadia/specifications/ (OPENED)
- Volvo VNL specifications (Canada): https://volvotrucks.ca/en-ca/trucks/vnl/specifications (OPENED)
- Peterbilt 2021 heavy duty body builder manual: https://www.peterbilt.com/static-assets/documents/resources/2021_hd_body_builder_manual_v4.pdf (OPENED)
- Utility 3000R reefer specifications: https://www.utilitytrailer.com/reefers/specifications (OPENED)
- Doepker Legacy Super B listing: https://www.autotrader.ca/trailers/offers/doepker-legacy-super-b-grain-grey-cat_ma52482-14ac9e7f-c7fc-461e-8873-29543162a517 (OPENED)
- Toyo 2024 commercial dimensions and load limits: https://www.toyotires.com/media/pg2oqm1a/2024-toyo-tires-commerical-dimensions-and-load-limits.pdf (OPENED)
- ICCT and Pollution Probe, trailer fuel-saving technologies in Canada (2015): https://www.pollutionprobe.org/wp-content/uploads/2021/04/Cost-and-Adoption-Rates-of-Fuel-Saving-Technologies-for-Trailers.pdf (OPENED)
- 49 CFR 571.224 (rear impact protection): https://www.law.cornell.edu/cfr/text/49/571.224 (OPENED)
- International used trucks, semi dimensions: https://www.internationalusedtrucks.com/semi-truck-dimensions/ (OPENED)
- Kenworth W900, Wikipedia: https://en.wikipedia.org/wiki/Kenworth_W900 (OPENED)
- SNIPPET only: Lode King, Wilson, Platinum Super B listings; Hale 53 ft trailer spec PDFs; Carrier Vector 8811MT page;
  SmartWay and NACFE gap material; CMVSS 223 pages; WD1101 Long Combination Vehicles 2025 (sasktrucking.com).
