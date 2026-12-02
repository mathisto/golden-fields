# Research lane 5: the real fleet as measurable silhouettes

Scope: the vehicles that dominate a 2026 Prairie highway (Highway 1 in Saskatchewan and Manitoba, plus gravel grid roads), reduced to numbers a generator can use: overall dimensions, side profile control points, plan outline, front cross-section, and the features that make each one read at 20 m and at 300 m. Builds on lanes 1 and 2 (`01-highway1-traffic.md`, `02-procedural-vehicles.md`, `SYNTHESIS.md`) and does not repeat them. Written 2026-12-02.

Evidence legend: **OPENED** = we fetched and read the page or PDF this session. **SNIPPET** = search summary only. **UNVERIFIED** = our knowledge or arithmetic. **DERIVED** = arithmetic on OPENED numbers, with the inputs named. Unit conversions are ours (1 in = 0.0254 m). Every side-profile polyline below is UNVERIFIED unless marked: the overall dimensions it hangs on are sourced, the intermediate points are our proportions (plus or minus 0.05 m on cars, 0.1 m on trucks) and need one check against Matt's reference photos or a spec drawing before they are frozen.

Coordinates: x is meters back from the front bumper face, z is meters above the road. Half-widths are meters from the centerline.

## 1. Top findings

1. **The "sleeper pokes through the trailer" bug is in the tractor body, not the trailer nose.** In `src/cars.js` the tractor preset is `[7.20, ..., hood 0.36, cab 0.40, ..., rearH 0.95]`. `rearH` keeps the top at 0.95 H = 3.7 m from the end of the cab (u = 0.76) to the tail (u = 1.0): a full-height slab 1.7 m long behind the cab. The chain then sets the trailer nose at `Lb - 0.9 = 6.3 m` from the tractor front, so the trailer starts 0.9 m inside that slab. A real tractor has the sleeper end at about 4.8 m and only a low frame, tanks and fifth wheel (below 1.4 m) behind it. DERIVED from code reading, preset values and section 4. Fix: end the cab body at the sleeper rear face and add a separate low chassis body behind it (section 6).
2. **The real cab-to-trailer gap is 1.2 to 1.6 m, and the trailer nose is a flat wall.** DERIVED: a sleeper tractor with a 6.0 m wheelbase and the fifth wheel 0.1 m ahead of the drive-tandem center puts the pin 7.26 m behind the bumper. The Utility 53 ft reefer has its kingpin 36 in (0.91 m) behind the nose (OPENED), so the nose sits 6.35 m behind the bumper. The sleeper ends at 4.8 m (Volvo VNL 860 BBC 190.4 in = 4.84 m, OPENED), leaving a 1.5 m gap. The front wall corner radius is 4.75 in = 0.12 m (OPENED). No taper.
3. **Our trailer ring is too round and our trailer axles sit too far back.** `n = 9` on a 2.6 x 4.1 section gives a corner radius of about 0.33 m (DERIVED from the superellipse 45-degree point); the real one is 0.12 m, which is about `n = 25`. Canada limits a semi-trailer wheelbase (kingpin to axle-group center) to 12.5 m and the rear effective overhang to 35% of that (Manitoba guide, OPENED). For a 53 ft box with the pin 0.91 m back, the axle-group center is therefore at least 2.74 m from the rear. The code puts it at 2.25 m (axles at `Lb-2.9` and `Lb-1.6`). Correct tandem: axles 3.36 m and 2.12 m from the rear (49 in spacing = 1.245 m, OPENED Utility).
4. **Tractors have a long front overhang and are narrower than our body.** Bumper to front axle is 53.7 in = 1.364 m (OPENED, Volvo VNL), 16% of an 8.6 m tractor; our preset has 0.08 L = 0.58 m. Cab body width is 2.1 m (Kenworth and Peterbilt "2.1-meter cab", OPENED; Cascadia 82 to 83 in from lane 2) to 2.27 m (VNL width over cab 89.4 in, OPENED), not 2.48 m. Mirrors reach 2.96 m (116.5 in, OPENED). Wheelbase is 5.7 to 6.45 m on a VNL 860 (223 to 254 in, OPENED), and 6.2 m is the Manitoba and Alberta cap when a B-train tractor has a tandem drive (OPENED).
5. **The roof step is the tractor's signature, and it is measurable.** Cascadia (Australian spec sheets, OPENED): day cab 3,030 mm; 36 and 48 in XT sleepers 3,455 mm; 60 in raised-roof 4,075 mm (heights exclude the aero device). A day cab needs a roof deflector to reach the trailer's 4.11 m; a raised-roof sleeper nearly matches it. The legal ceiling is 4.15 m (OPENED).
6. **Modern pickups are tall slabs with a high beltline.** Heights 1.91 to 1.95 m (F-150), 1.92 to 1.93 m (Silverado), 1.97 to 2.01 m (Ram); widths 2.03, 2.06, 2.09 m (all OPENED, Wikipedia infoboxes). The shoulder line, hood cowl and bed rail sit together at about 0.72 H (UNVERIFIED, from side views). Our pickup preset has `belt 0.56` and `rearH 0.58`, which puts the bed rail at 1.13 m and makes the bed look sunken.
7. **The Canadian 2025 top 10 says compact crossovers are the biggest light class, and sedans are small** (OPENED, GuideAuto, Automotive News data): F-Series 138,470; RAV4 75,573; Sierra 59,962; CR-V 55,987; Silverado 54,068; Ram 42,759; Tucson 41,840; Rogue 36,034; Escape 32,956; Crosstrek 32,534. Civic is the best-selling car at 31,054 (OPENED, GuideAuto). Pickups are 295,259 of the top 10 and crossovers 274,924. Our `KINDS` has sedan 0.20 over crossover 0.15; it should be the other way round.
8. **A Super B is two short trailers, not two 11 m ones.** Dealer listings give a Lode King lead of 28 ft 6 in (8.69 m) and a pup of 30 ft (9.14 m), 102 in wide, 82 to 84 in sidewall (SNIPPET). Manitoba limits are overall 27.5 m, box 20.0 m, tractor wheelbase 6.2 m, sum of trailer wheelbases 17.0 m, and the lead's fifth wheel within 0.3 m behind its rearmost axle (OPENED). Alberta's 8-axle form is a tandem-drive tractor, a tridem lead and a tandem pup (OPENED). Our hopper is 11 m, so the preset rig works out to about 27.4 m (7.2 - 0.9 + 11 - 0.9 + 11), at the 27.5 m cap with nothing to spare and wrong in every part. DERIVED rig length with real parts: about 25 m.
9. **At 300 m only a few cues survive** (5120x1440, 60 degree vertical FOV, 4.16 px per meter, same assumption as lane 2): rig length 94 px; trailer height 17 px; the 1.5 m cab gap 6 px; the 1.1 m of light under the trailer 4.6 px; a pickup 24 x 8 px; a sedan 19 x 6 px. So the cab gap, the under-trailer light, the wheel groups and the box-versus-tractor height ratio are the things to get right; hood slope and A-pillar rake are below one pixel.
10. **Variety on a real highway is mostly a trailer variety.** Within trucks at Kirkella, class 9 is 48%, class 10 20%, class 13 14%, class 14 13% (lane 1, OPENED chart read). The tractor is one of about three silhouettes; the trailer is the thing to vary (dry van, reefer, flatbed/step deck, hopper, tanker, livestock).

## 2. Recommended archetype list

Keep the nine existing slots, change what is wrong in them, and add the ones in bold. Weights are shares of all vehicles in the July mix (lane 1: trucks about 38%, light vehicles about 62% including RV tows). Light-vehicle weights come from sales (OPENED) and Saskatchewan's pickup share (about 35.7% of registrations, lane 1 SNIPPET); the truck split is lane 1's class shares applied by us (UNVERIFIED).

| Archetype | Real models it stands for | Weight now | Recommended | Priority |
|---|---|---|---|---|
| Crossover (compact) | RAV4, CR-V, Tucson, Rogue, Escape, Crosstrek | 0.15 | 0.22 | fix numbers |
| Pickup crew cab | F-150, Sierra, Silverado, Ram 1500 | 0.16 | 0.20 | fix shoulder line |
| Sedan | Civic, Corolla, Camry | 0.20 | 0.10 | keep |
| Minivan | Pacifica, Sienna | 0.04 | 0.04 | keep |
| Cargo van | Transit, ProMaster | 0.03 | 0.03 | keep |
| Pickup + RV (fifth wheel or bumper pull) | same | 0.04 | 0.03 | add fifth-wheel nose |
| Aero sleeper tractor | Cascadia, 579, T680, VNL, LT | 0.26 chain | see below | rebuild |
| **Aero day cab tractor** | Cascadia day cab, VNL 300, 579 day | none | 20 to 25% of tractors | add (cheap, same kit) |
| **Long-hood conventional** | W900L, 389, Western Star 49X | none | 8 to 12% of tractors | add after the kit works |
| 53 ft dry van | Utility, Great Dane, Wabash, Manac, Hyundai Translead | 0.26 chain | 55% of single trailers | rebuild |
| **53 ft reefer** | Utility 3000R, Great Dane, Thermo King / Carrier fronts | none | 22% of single trailers | add (flag on the van) |
| **Flatbed / step deck, with and without load** | Utility, Manac | none | 12% of single trailers | add |
| **Livestock pot** | Wilson Silverstar | none | 3% of single trailers | add (slatted van) |
| **Tanker** | fuel and liquid cargo tanks | none | 4% of single trailers | later |
| Super B grain hopper | Lode-King, Doepker, Wilson | 0.12 chain | 70% of B-trains | rebuild lengths and axles |
| **Tandem grain truck (straight)** | gravel and grain trucks | none | harvest, grid roads | later |
| **Wide load (combine, sprayer)** | farm equipment | none | 0.1%, easter egg | later |

Truck share arithmetic (UNVERIFIED application of OPENED class shares): single-trailer rigs (class 9 + 10) are 68% of trucks, multi-trailer (class 13 + 14) 27%, straight trucks about 4%. Of all vehicles at 0.38 trucks: dry van about 0.14, reefer 0.056, flatbed/step deck 0.03, tanker 0.01, livestock 0.008, other single 0.01, Super B hoppers about 0.07 (the rest of multi-trailer is tanker B-trains, doubles and wide loads), straight trucks 0.015. Tractor mix inside that: aero sleeper about 70%, aero day cab about 20%, long-hood about 10% (UNVERIFIED). Brand mix does not matter for silhouette beyond two families: sloped wide-hood (Cascadia, VNL) and blunter upright-grille (579, T680, LT). Freightliner leads Canadian Class 8 with International second (SNIPPET, WardsAuto, year unstated); Freightliner was 30.3% of US Class 8 in March 2026 (SNIPPET, TT News).

Note on lane 1's "55% cars": FHWA class 2 and class 3 are axle-and-tire classes, not body types, so the 34% / 20% split does not say how many crossovers are counted as "cars". Sales and registrations are the better guide for body types, hence the weights above.

## 3. Shared facts

### 3.1 Road-legal envelope (Manitoba guide and Alberta B-train summary, OPENED; Saskatchewan 2.6 / 4.15 / 27.5 from lane 2, OPENED)

| Item | Single semi (tractor + trailer) | B-train |
|---|---|---|
| Overall length | 23.0 m | 27.5 m |
| Width / height | 2.6 m / 4.15 m | 2.6 m / 4.15 m |
| Box length | 16.2 m | 20.0 m |
| Tractor wheelbase | up to 7.2 m (trailer wheelbase shrinks above 6.2 m) | 6.2 m max with tandem drive |
| Trailer wheelbase (pin to axle-group center) | 6.25 to 12.5 m | each at least 6.25 m, sum at most 17.0 m |
| Kingpin setback | 2.0 m radius | 2.0 m radius |
| Rear effective overhang | at most 35% of wheelbase | same |
| Tandem spread | 1.0 to 1.85 m | 1.0 to 1.85 m (1.2 to 1.85 in Alberta) |
| Tridem spread | 2.4 to 3.7 m | 2.4 to 3.1 m |
| Track width (outside of outer tires) | trailer 2.5 to 2.6 m | trailer 2.5 to 2.6 m |
| Fifth wheel on lead trailer | n/a | no more than 0.3 m behind the rearmost axle center |

A 53 ft box is 16.15 m, which is why it fits the 16.2 m box limit. A 6.0 m tractor plus a 53 ft trailer gives 22.5 m (DERIVED: 7.26 m bumper to pin, minus the 0.91 m nose-to-pin, plus 16.15 m), so the 23.0 m cap forces a short sleeper wheelbase on 53 footers in Canada.

### 3.2 Tires (formula: rim x 25.4 + 2 x width x aspect; sizes OPENED where noted)

| Use | Size | Diameter | Section width | Status |
|---|---|---|---|---|
| Trailer axles, drive duals (common) | 295/75R22.5 on 22.5 x 8.25 | 1.014 m | 0.295 m | size OPENED (Utility), diameter DERIVED |
| Steer axle | 11R22.5 class or 315/80R22.5 | 1.04 to 1.075 m | 0.29 to 0.315 m | UNVERIFIED |
| Dual spacing center to center | about 0.33 m | | | UNVERIFIED |
| Full-size pickup | 265/70R17 to 275/60R20 | 0.80 to 0.84 m | 0.265 to 0.275 m | UNVERIFIED sizes, DERIVED diameter |
| Crossover | 225/65R17 (RAV4) to 235/60R18 | 0.724 to 0.739 m | 0.225 to 0.235 m | lane 2 SNIPPET plus DERIVED |
| Sedan | 215/55R16 to 215/55R17 | 0.643 to 0.668 m | 0.215 m | DERIVED |

### 3.3 Reading distances (5120x1440, 60 degree vertical FOV, from lane 2)

| Distance | px per meter | 22.5 m rig | 4.11 m trailer height | 1.5 m cab gap | 5.9 m pickup |
|---|---|---|---|---|---|
| 20 m | 62 | too long for the frame | 256 px | 94 px | 368 px |
| 50 m | 25 | 560 px | 102 px | 37 px | 147 px |
| 100 m | 12.5 | 280 px | 51 px | 19 px | 74 px |
| 300 m | 4.2 | 94 px | 17 px | 6 px | 24 px |

## 4. Heavy fleet

### 4.1 Tractors: measured parts (all OPENED unless noted)

| Fact | Value | Source |
|---|---|---|
| Bumper to front axle | 1.364 m (53.7 in) | Volvo Canada VNL specs |
| BBC (bumper to back of sleeper), VNL 740/760 70 in sleeper | 4.64 m (182.5 in) | same |
| BBC, VNL 860 77 in sleeper | 4.84 m (190.4 in) | same |
| BBC, VNL 300 day cab | 3.15 m (124 in) | same |
| BBC, VNL 400 42 in sleeper | 3.96 m (156.1 in) | same |
| Width over cab / fenders / steps / mirrors (VNL) | 2.27 / 2.27 / 2.58 / 2.96 m | same |
| Wheelbase VNL 860 | 5.66 to 6.45 m (223 to 254 in) | same |
| Wheelbase VNL 300 6x4 | 4.3 to 6.5 m (170 to 256 in) | same |
| Cascadia 126 day cab BBC / cab height | 3,220 / 3,030 mm | Freightliner AU spec PDFs |
| Cascadia 116 day cab BBC / cab height | 2,970 / 3,030 mm | same |
| Cascadia 126 XT sleeper BBC, 36 / 48 / 60 in | 3,920 / 4,220 / 4,520 mm, height 3,455 mm | same |
| Cascadia 126 60 in raised roof BBC / height | 4,520 / 4,075 mm | same |
| Cascadia sleeper options (North America) | 48, 60, 72 in; raised roof 60 and 72 in only; 24 in side extenders standard | freightliner.com, Wikipedia |
| Cascadia AU day cab wheelbase | 4,425 mm | same PDFs |
| 579 UltraLoft sleeper, "2.1-meter cab platform" | 80 in sleeper, 12 in taller than the 72 in | TruckingInfo |
| T680 / W990 sleepers | 40 flat-top, 52 and 76 mid-roof (in) | TruckingInfo |
| W900L BBC | 130 in (3.30 m); W990 131.5 in (3.34 m) | Wikipedia W900, TruckingInfo |
| W900 overall width / height | 102 in / 132 in | Wikipedia (infobox, citation needed) |
| One 579 80 in UltraLoft listing | 240 in wheelbase, 171.8 in back of cab to axle | dealer listing, SNIPPET |
| 579 BBC (day-cab section) | 117 to 118 in | SNIPPET |

Frame-top height: Volvo's "cab height" column (VNL 300: 80.1 in; 740: 100.6 in; 760/860: 123.7 in) is measured from the top of the frame, not the ground. Subtracting 80.1 in = 2.035 m from the Cascadia day cab's 3.03 m gives a frame-top height of about 1.0 m, and 123.7 in + 1.0 m gives 4.14 m, which agrees with the Cascadia raised roof (4.075 m) and the 4.15 m limit (DERIVED).

Derived whole-tractor layout (sleeper, wheelbase 6.0 m): front axle 1.364; fifth wheel 7.26 (0.1 m ahead of the tandem center); drive tandem center 7.36, axles 6.71 and 8.01 (1.3 m spread, UNVERIFIED, legal 1.0 to 1.85 m OPENED); frame end about 8.56 (about 1.2 m behind the tandem center; the 579 listing implies 1.42 m, SNIPPET). Overall length 8.6 m. A day cab at 4.425 m wheelbase: fifth wheel 5.69, drive center 5.79, length about 7.0 m.

### 4.2 Tractor A: aero sleeper, raised roof (Cascadia RR, VNL 860, 579 UltraLoft, T680 76 in)

| Item | Value |
|---|---|
| Length (bumper to frame end) | 8.6 m (wheelbase 6.0) |
| Body width (hood, cab, sleeper) | 2.10 m (Cascadia, 579, T680) to 2.27 m (VNL) |
| Overall width incl. tires | 2.50 to 2.58 m; mirrors 2.96 m |
| Roof height | 4.05 m body (Cascadia RR 4.075 m), no deflector needed |
| Front axle to bumper | 1.364 m |
| Ground clearance (underside of tank and frame) | 0.30 to 0.35 m (UNVERIFIED) |
| Wheel diameter / width | steer 1.05 m x 0.30 m; drive duals 1.014 m x 0.295 m x 2 |
| Fifth wheel height | 1.18 m (matches the trailer's 46.5 in pin height, OPENED) |

Side top line (x, z), UNVERIFIED except the end points:

```
bumper top        (0.00, 0.85)
grille/hood edge  (0.05, 1.30) (0.20, 1.60)
hood              (1.00, 1.78) (1.95, 1.98)      cowl at 1.95
windshield        (2.50, 3.25)                   A-pillar top, about 24 deg from vertical
roof rising       (3.10, 3.70) (3.80, 4.02)
sleeper roof      (4.75, 4.08)
rear face         (4.80, 4.00) (4.82, 1.40)      vertical down to sleeper floor
chassis behind    (4.82, 1.40) .. (8.56, 1.25)   see below, all below 1.4 m
```

Bottom line: bumper bottom z 0.40 at x 0; steer wheel arch at x 1.364; cab underside z 0.80 (steps) from x 2.0 to 4.8; chassis rails z 0.35 to 1.00 from x 0.5 to 8.56.

Chassis kit behind the sleeper (all UNVERIFIED sizes): two fuel tanks, cylinders 0.65 m diameter, 1.5 to 1.9 m long, at x 2.6 to 4.5, z 0.35 to 1.00, one per side, with a chassis fairing panel (z 0.55 to 1.00) from x 1.6 to 4.9; drive tandem fenders over x 6.0 to 8.7; fifth-wheel plate 1.0 m wide at z 1.18, x 6.9 to 7.5; two air lines and a dark frame. Cab extenders (side) 0.61 m (24 in, OPENED) at z 2.0 to 4.0 behind the sleeper, x 4.8 to 5.4, so the visible open gap to the trailer is 0.95 m.

Plan outline (half-width in m, body only): bumper x 0 to 0.25: 0.95 (rounded corners); hood and fender x 0.4 to 1.95: 1.00 to 1.12; cab x 2.0 to 4.8: 1.05 to 1.13; tires add to 1.25 at x 1.364 (steer) and 1.28 at x 6.7 to 8.1 (drive). Mirrors: arms at x 2.2 to 2.5, z 2.4 to 3.0, out to 1.48 m (116.5 in / 2 = 1.48, OPENED).

Front cross-section (half-width at height z): z 0.4: 0.95 (bumper); z 1.0: 1.00; z 1.7 (hood top): 0.92 (hood narrower and domed); z 2.0 (cowl, fender top): 1.05; z 3.0 (roof header): 1.02; z 4.0: 0.98. Sides are nearly vertical (tumblehome 0.05 to 0.08 m over the whole cab, about 3 degrees); the windshield is curved and wraps 0.1 m round the A-pillars.

Reads as itself at 20 m: a tall, nearly flat windshield slab above a short sloped hood; a big sleeper with a roof that rises toward the back; chrome or black grille; fuel tank cylinders; mirror arms. At 300 m: the stair-step silhouette (hood 1.9 m, cab 3.3 m, sleeper roof 4.05 m, trailer 4.11 m) and the 1.5 m gap, 6 px.

### 4.3 Tractor B: aero day cab (Cascadia 116 or 126 day, VNL 300, 579 day)

| Item | Value |
|---|---|
| Length | about 7.0 m (wheelbase 4.4 to 5.0 m) |
| Cab roof | 3.03 m (OPENED); with roof deflector 3.9 to 4.0 m (UNVERIFIED) |
| BBC | 2.97 or 3.22 m (OPENED) |
| Widths, wheels, front overhang | as tractor A |
| Chassis behind the cab | frame, tanks, 5th wheel; back of cab to pin about 2.2 m |

Top line (x, z): `(0.00,0.85) (0.05,1.30) (0.20,1.60) (1.00,1.78) (1.95,1.98) (2.40,3.00) (3.15,3.03) (3.20,2.95)`; roof deflector (wedge): `(2.55,3.03) (3.22,3.95)` rising rearward, 1.9 m wide, ends at the back of the cab; below the cab back a low chassis (z below 1.4 m) to x 7.0. Reads as itself: the deflector wedge and the visible 1.5 m gap with trailer nose looming above the cab roof. Used with hopper trailers on grid roads and on local hauls.

### 4.4 Tractor C: long-hood conventional (W900L, 389, Western Star 49X)

| Item | Value |
|---|---|
| BBC | 3.30 m (W900L 130 in, OPENED); 3.34 m on the W990 (OPENED) |
| Overall height / width (W900 infobox) | 3.35 m (132 in) without stacks, 2.59 m (102 in); Wikipedia, citation needed |
| Sleeper options | 38, 42, 62, 72, 86 in (W900, OPENED) |
| Wheelbase, 6x4 | 5.5 to 7.6 m (UNVERIFIED) |
| Front axle to bumper | about 1.1 m, chrome bumper (UNVERIFIED) |

Top line: `(0.00,0.90) (0.05,1.65) (0.60,1.78) (2.35,1.90)` long, nearly level hood (down 0 to 3 degrees), then `(2.60,2.95)` an upright windshield (about 13 degrees from vertical), `(3.30,3.00)` day-cab roof, then either flat-top sleeper `(4.40,3.00)` or raised-roof Aerodyne `(3.30,3.30) (4.9,3.60)`. Two vertical exhaust stacks 0.13 m wide behind the cab, tops at z 3.9 to 4.1 (UNVERIFIED). Squarer grille 0.9 m tall x 1.1 m wide; long sweeping fenders; bright bumper. Reads as itself at any range by the long flat hood and the stacks: at 300 m the hood is 9 px long.

### 4.5 Trailer A: 53 ft dry van and reefer (Utility 3000R is OPENED; dry van from Hyundai Translead in lane 2, OPENED)

| Item | Value | Status |
|---|---|---|
| Length x width x height | 16.15 x 2.60 x 4.11 m (53 ft, 102 3/8 in, 13 ft 6 in) | OPENED (Utility, Hyundai Translead) |
| Kingpin from nose | 0.91 m (36 in) | OPENED |
| Fifth wheel height used for the 13 ft 6 in figure | 1.18 m (46.5 in) | OPENED |
| Floor top / underside of box | about 1.20 / 1.10 m | DERIVED from 46.5 in plate height |
| Landing gear centerline from kingpin | 2.67 m (105 in), so 3.58 m from the nose | OPENED |
| Landing gear | Jost A401 legs, 10 x 10 in shoe (0.25 m) | OPENED |
| Axle spacing | 1.245 m (49 in) | OPENED |
| Slider travel | 2.44 m (96 in), pin 70 in and 166 in locations | OPENED, meaning of the two figures unclear |
| Tires | 295/75R22.5, wheels 22.5 x 8.25 | OPENED |
| Front corner post radius | 0.12 m (4.75 in) | OPENED |
| Aero side skirt | Utility USS-120A-4 | OPENED (dimensions not stated) |
| Rear bumper | 7 in deep horizontal bar plus vertical bumper | OPENED; height not stated |
| Wearband | 8 in, 10 in above the work level | OPENED |
| Interior height | about 110.5 in (2.81 m) front, 111 in rear | SNIPPET |

Canada placement (DERIVED from OPENED limits): axle-group center at least 2.74 m from the rear. Axles at 3.36 and 2.12 m from the rear, wheels 1.014 m, dual spacing 0.33 m, track width 2.5 to 2.6 m, so the outer tires are nearly flush with the 2.6 m box.

Side profile (x from the nose, z): `(0.00,1.10) (0.00,3.99) (0.12,4.11)` front wall vertical with a 0.12 m top corner; roof `(0.12,4.11) .. (16.03,4.11)` with a 0.03 m crown; `(16.15,3.99) (16.15,1.10)` rear vertical. Underside: box bottom at z 1.10 for the whole length (cross-members and a dark beam). Underbody kit (UNVERIFIED sizes unless noted):

- Landing gear: two legs 0.2 m square at x 3.58, y +-1.0 m, from the underside to 0.40 m above ground, 0.25 m shoes, with a cross brace at z 0.7.
- Skirts: a panel on each side from x 4.6 to 12.2, z 0.50 to 1.10 (skirts end ahead of the front axle at 12.79).
- Slider rails and the axle group: dark box z 0.85 to 1.10 from x 11.8 to 15.0; two axles with duals at x 12.79 and 14.03.
- Mud flaps: 0.60 wide, 0.70 tall at x 14.5, hanging to z 0.30.
- Rear underride guard: a bar at z 0.45 to 0.55 (FMVSS 223 limit about 0.56 m, UNVERIFIED), across 2.4 m, at x 16.1.

Plan outline: constant 2.60 m with a 0.12 m corner radius at both ends; a little gloss variation between the roof (flat) and the vertical sides carries the rest. The section is a rounded rectangle: vertical sides from z 1.10 to 4.11, flat top, 0.12 m corners. A superellipse of `n` about 25 matches that radius; a rounded-rectangle ring is better.

Reefer differences (the box is identical, lane 2 SNIPPET plus Utility OPENED): the refrigeration unit hangs on the nose, about 0.55 m deep (UNVERIFIED), 2.0 m wide, z 1.9 to 3.8, with an opening cover and two support posts (OPENED: "reefer unit support posts" and a front-mount cover). That fills the gap behind the tractor and shrinks the visible cab gap from 1.5 m to about 0.95 m. Reefer boxes are usually white; the underside has a duct floor. Box length excludes the unit in Manitoba's definition (OPENED), so the box stays at 16.15 m.

Reads as itself at 20 m: ribs and a rear door seam on a flat slab, tires and skirts below. At 300 m: a 4.11 m rectangle with 1.1 m of light under it, and a nose that stops abruptly.

### 4.6 Trailer B: flatbed and step deck (Utility flatbed spec, OPENED)

| Item | Straight deck | Step deck (drop deck) |
|---|---|---|
| Length x width | 48 ft x 102 in (14.63 x 2.59 m) | 48 to 53 ft |
| Deck height | 59 5/8 in = 1.515 m (on a 47 in pin height) | front deck 11 ft long at 1.515 m, rear deck 40 1/4 in = 1.02 m after a 21 in (0.53 m) drop |
| Kingpin from front | 30 in = 0.76 m | same |
| Axle spacing | 49 in (1.245 m) spring, or 121 in (3.07 m) air-ride for a tri-style spread | same |
| Landing gear from front rail | 120 or 140 in (3.05 or 3.56 m) | same |
| Tires | 295/75R22.5, 275/80R22.5 or 255/70R22.5 | same |

Deck thickness about 0.25 m (UNVERIFIED), so the deck top is at 1.52 m and the underside at about 1.27 m. Loads (UNVERIFIED silhouettes): a pipe or lumber stack 2.6 m wide, 2.4 m tall, tarped; a boxy machine (skid-steer, mini excavator, 3 m high); a stack of round bales on a 53 ft deck; keep the top below 4.15 m (3.1 m load on the lower step deck, 2.6 m on a straight deck). A bare deck reads as a thin dark plank with a headboard (0.6 to 1.0 m tall, UNVERIFIED), chain boxes and binders. Strong 300 m read: the low flat plank with 1.5 m of light under it and nothing above, or the load.

### 4.7 Trailer C: livestock pot (Wilson Silverstar, SNIPPET)

53 ft (Wilson lists 46 to 53 ft), 102 in wide, 13 ft 6 in tall, three decks (59 in below the "jail" and 54 in in it, per one 2025 dealer listing). Treat it as the dry van with the sides replaced by horizontal slots: a vent-slot mask, dark slits at 0.12 m pitch, 0.05 m tall (UNVERIFIED), rounded aluminum nose, no skirts. The silhouette is the van's; what changes is the shader. About 3% of single trailers.

### 4.8 Trailer D: Super B grain hopper train (Lode-King, Doepker, Wilson)

Measured (OPENED limits from Manitoba and Alberta; lengths and wall heights are dealer listings, SNIPPET):

| Item | Lead trailer | Pup (rear) trailer |
|---|---|---|
| Axle group (Alberta 8-axle form, OPENED) | tridem (spread 2.4 to 3.1 m) | tandem (spread 1.2 to 1.85 m) |
| Alternate (9-axle) | tridem | tridem |
| Hopper body length | 8.69 m (28 ft 6 in) | 9.14 m (30 ft) |
| Width | 2.60 m (102 in) | 2.60 m |
| Sidewall height | 82 to 84 in (2.08 to 2.13 m) | same |
| Kingpin setback | 0.30 m ("30 cm kingpin", SNIPPET) | 0.30 m |
| Fifth wheel | at the lead's tail, within 0.3 m behind the rearmost lead axle (OPENED) | n/a |
| Capacity of the pair | 84.2 m3 (2,390 bu), 9,480 kg tare (SNIPPET); aluminum rigs about 8.9 t | |
| Landing gear | two-speed (SNIPPET) | n/a |

Layout (DERIVED, with the tractor at wheelbase 6.0 m and pin 7.26 m from the bumper): lead nose at 7.26 - 0.30 = 6.96 m from the bumper; the lead's rearmost axle about 8.9 m behind its nose and the fifth wheel just behind it; the pup nose is about 8.9 m behind the lead nose; the pup runs 9.14 m. Rig length about 25 m, inside the 27.5 m cap. The pup has no gap to speak of from the lead: the nose of the pup sits over the tail of the lead (about 0.3 to 0.9 m clear). Tridem axles at pitch 1.3 m under the rear of the lead; tandem at 1.3 m under the pup; track 2.5 to 2.6 m.

Side silhouette per body (hopper bodies, UNVERIFIED shape, anchored to the 4.15 m cap and the sidewall figures): top edge (roll tarp bar) at z 3.9 to 4.0; vertical sidewall z 3.95 down to about 1.85; then slope sheets inward to hopper gates with the lowest point at about 0.65 to 0.70 m. Each body has 3 hopper cones (the scalloped "W" along the bottom edge), pitch about 2.9 to 3.0 m, apex z 0.68, valley between cones z 1.60. Front wall vertical, with a ladder and catwalk bracket on the right front corner, and a front slope. Hopper gates and the roll-tarp housing cap the top with a rounded tarp roll 0.3 m high. Unpainted aluminum or galvanized finish (lane 2); the polished sides are the strongest cue.

Plan: constant 2.60 m with 0.15 m corner radius. Rounded-rect section: vertical sides for the top 2.1 m, a V below (side slope about 45 degrees) to a gate 0.5 m wide.

Reads as itself at 20 m: the scalloped bottom edge, the roll tarp, a ladder on the front. At 300 m: two short boxes with a very small gap and 6 axles of wheels in two clusters; the overall height about 3.95 m versus a van's 4.11 m.

### 4.9 Tanker (later)

UNVERIFIED: cargo-tank trailer about 12 to 14 m barrel, elliptical section 2.4 m wide x 2.2 m tall mounted on a frame 1.0 to 1.2 m above ground, top at about 3.5 m with a manway and walkway rail, 2 to 3 bulkhead rings visible, polished or white. Plan constant width. A 300 m read is a low rounded top, nearly 0.6 m lower than a van. Low priority; a dry van with a different `rearH`/`n` and a metallic paint would do for v1.

### 4.10 Tandem grain truck (harvest, grid roads) (later)

UNVERIFIED: 10 to 11 m long, 2.5 m wide, box 6.7 to 7.3 m (22 to 24 ft) with a hoist at about 3.7 m to 3.9 m top, cab 3.0 m (a day cab with a tall hood), steer axle plus a tandem drive and often a tag axle. It is the single most common truck on prairie gravel roads in harvest (our grid kinds use a tractor and hopper). Recommend a later archetype: a day-cab frame body plus a box with top-rim rolled tarp.

## 5. Light fleet

Dimensions are Wikipedia infoboxes (OPENED) unless marked; Wikipedia's infobox numbers are cited from manufacturers but some pages mark them "citation needed."

### 5.1 Dimensions of the top sellers

| Model | Length m | Width m | Height m | Wheelbase m | Source |
|---|---|---|---|---|---|
| F-150 SuperCrew 5.5 ft (STX) | 5.89 (232 in) | 2.03 (79.9 in) | 1.91 to 1.95 | 3.68 (145 in) | KBB length and wheelbase OPENED; width, height Wikipedia OPENED; ground clearance 9.4 in (0.24 m) STX; 8.8 in with 6.5 ft box; Raptor 12 in (KBB OPENED); mirrors 2.43 m wide (95.7 in, OPENED) |
| F-150 6.5 ft box | 6.20 (243.9 in) | same | same | 3.99 (157 in) | KBB OPENED |
| Silverado 1500 crew 5'8" | 5.885 | 2.062 | 1.92 to 1.93 | 3.744 | Wikipedia OPENED |
| Silverado crew 6'6" | 6.126 | 2.062 | same | 3.988 | same |
| Ram 1500 crew short | 5.916 | 2.085 | 1.97 to 2.01 | 3.673 | Wikipedia OPENED |
| Ram 1500 crew long | 6.142 | 2.085 | same | 3.899 | same |
| RAV4 (XA50-era, 2025 trims) | 4.60 | 1.85 | 1.70 | 2.69 | lane 2 SNIPPET (KBB); Wikipedia page had no current infobox |
| CR-V (6th gen) | 4.69 to 4.70 | 1.866 | 1.68 to 1.69 | 2.700 | Wikipedia OPENED |
| Tucson (NX4, long-wheelbase) | 4.63 to 4.67 | 1.865 | 1.65 to 1.69 | 2.755 | Wikipedia OPENED |
| Rogue (T33) | 4.648 | 1.839 | 1.699 | 2.705 | Wikipedia OPENED |
| Civic sedan (11th gen) | 4.674 | 1.801 | 1.41 to 1.415 | 2.736 | Wikipedia OPENED |
| Corolla sedan (E210) | 4.63 | 1.78 | 1.435 to 1.455 | 2.70 | Wikipedia OPENED |
| Camry (XV80) | 4.885 to 4.92 | 1.84 | 1.445 | 2.825 | Wikipedia OPENED |
| Pacifica | 5.171 | 2.022 | 1.775 to 1.796 | 3.089 | Wikipedia OPENED |
| Sienna (XL40) | 5.17 to 5.18 | 1.99 | 1.74 to 1.78 | 3.060 | Wikipedia OPENED |

Overhang estimates (UNVERIFIED): front overhang is 0.88 to 0.95 m for cars and crossovers, 0.93 m for full-size pickups. The rest is rear overhang. Track is body width minus about 0.15 to 0.2 m.

### 5.2 Pickup, crew cab 5.5 ft box (F-150 / Silverado / Ram class)

| Item | Value |
|---|---|
| L x W x H | 5.89 x 2.03 x 1.95 m (mirrors 2.43 m) |
| Wheelbase | 3.68 m; front overhang 0.93 m; rear 1.28 m |
| Ground clearance | 0.24 m (9.4 in STX, OPENED) |
| Wheels | 0.81 m x 0.275 m (UNVERIFIED size, DERIVED diameter) |
| Bed | 5.5 ft (1.68 m) inside; rail at about 1.38 m |

Top line (x, z), UNVERIFIED:

```
front bumper top    (0.00, 0.95)
hood edge           (0.06, 1.30)
hood (nearly flat)  (0.50, 1.36) (1.00, 1.40) (2.05, 1.46)   cowl
windshield          (2.80, 1.94)                             about 38 deg from horizontal
roof                (3.00, 1.95) (3.85, 1.95)
cab back (rear glass, near vertical) (3.92, 1.88) (3.97, 1.42)
bed rail            (4.15, 1.38) (5.80, 1.38)
tailgate top        (5.89, 1.36)
rear face           (5.89, 0.80), bumper bottom (5.89, 0.50)
```

Bottom: front lip z 0.42 at x 0, body underside z 0.24 from x 1.0 to 5.4. Beltline z 1.40 (0.72 H). Greenhouse height only 0.55 m.

Plan (half-width as a fraction of 1.015 m): x/L 0: 0.80, 0.02: 0.93, 0.05: 0.99, 0.10 to 0.95: 1.00, 1.0: 0.97. Front cross-section: z 0.24: 0.80; z 0.45: 0.97; z 0.9 to 1.40: 1.00 (doors, slab-sided); shoulder at z 1.40; greenhouse tapers to 0.76 at z 1.95 (about 20 degrees tumblehome); hood width 0.82 between fenders (UNVERIFIED), grille slab 0.7 m tall x 1.3 m wide, headlamps z 1.05 to 1.25.

Reads as itself: tall flat hood face, a separate cab block and an open bed with a visible low interior, rear-heavy. At 300 m: the notch between cab roof (1.95) and bed rail (1.38), 2.3 px deep.

### 5.3 Compact crossover (RAV4 / CR-V / Tucson / Rogue)

| Item | Value |
|---|---|
| L x W x H | 4.65 x 1.85 x 1.69 m (the four OPENED models span 4.60 to 4.70, 1.84 to 1.87, 1.65 to 1.70) |
| Wheelbase | 2.70 m (2.69 to 2.755) ; front overhang 0.93, rear 1.02 |
| Ground clearance | 0.20 m (RAV4 8.4 to 8.6 in, lane 2 SNIPPET) |
| Wheels | 0.73 m x 0.23 m |

Top line (x, z), UNVERIFIED:

```
bumper top (0.00, 0.62)   hood edge (0.06, 0.90)
hood       (1.15, 1.02)  cowl
windshield (2.10, 1.67)  about 33 deg from horizontal
roof       (2.10, 1.67) (3.40, 1.69) (4.40, 1.62)
hatch      (4.62, 1.08) (4.65, 0.90)     rear glass about 25 to 30 deg from vertical, short spoiler lip
rear bumper bottom (4.65, 0.40)
```

Beltline z 1.05 (0.62 H). Plan fractions: x/L 0: 0.78, 0.03: 0.90, 0.08: 0.97, 0.15 to 0.85: 1.00, 0.97: 0.93, 1.0: 0.88. Front cross-section: max half-width 0.925 at z 0.65 to 0.95; belt (z 1.05) 0.90; roof (z 1.69) 0.65, so about 22 degrees tumblehome; hood 1.45 m wide. Reads as itself: short hood, long near-flat roof, upright tailgate, tall tires with visible body clearance. A roof-rail strip (0.04 m tall) marks the crossover, but is invisible beyond 100 m.

### 5.4 Sedan (Civic, Corolla, Camry)

| Item | Civic | Camry |
|---|---|---|
| L x W x H | 4.674 x 1.801 x 1.41 m | 4.90 x 1.84 x 1.445 m |
| Wheelbase | 2.736 m | 2.825 m |
| Front / rear overhang | 0.90 / 1.04 (UNVERIFIED) | 0.95 / 1.12 (UNVERIFIED) |
| Ground clearance | 0.13 m (UNVERIFIED) | 0.14 m |
| Wheels | 0.64 x 0.215 m | 0.67 x 0.215 m |

Top line for the Civic (x, z), UNVERIFIED: `(0.00,0.52) (0.05,0.70) (0.85,0.78) (1.00,0.85)` cowl, `(2.00,1.40)` roof front (29 degrees), `(2.55,1.41)` peak, `(3.20,1.38)` start of the backlight, `(4.05,0.97)` trunk lid start (fastback slope 25 degrees), `(4.55,0.97)`, `(4.674,0.95)`, bumper bottom `(4.674,0.35)`. Beltline z 0.97 (0.69 H). Plan fractions x/L 0: 0.74, 0.04: 0.90, 0.12: 0.98, 0.2 to 0.8: 1.00, 0.95: 0.92, 1.0: 0.86. Front section: max half-width 0.90 at z 0.55; belt z 0.97 0.87; roof 0.62 at z 1.41, so about 30 degrees tumblehome.

### 5.5 Minivan and cargo van

Minivan (Pacifica / Sienna): 5.18 x 2.00 x 1.78 m, wheelbase 3.07 m, front overhang 0.97 m, ground clearance 0.15 m (UNVERIFIED), wheels 0.70 x 0.23 m. Top line (UNVERIFIED): `(0.00,0.60) (0.08,0.88) (1.10,0.98) (1.30,1.02)` cowl, `(2.25,1.70)` roof front (35 degrees, cab-forward), `(3.00,1.77)` peak, `(4.70,1.74)`, tailgate `(4.95,1.72) (5.18,1.05)`, bumper bottom `(5.18,0.42)`. Beltline z 1.10. Slab-sided: max half-width 1.01 from z 0.6 to 1.1, roof 0.80 (about 15 degrees).

Cargo van (Transit high-roof extended, lane 2 SNIPPET): 6.70 x 2.07 x 2.80 m, wheelbase 3.75 m, mirrors 2.47 m. Top line (UNVERIFIED): `(0.00,0.70) (0.05,1.00) (1.05,1.10) (1.15,1.25)` cowl, `(1.85,2.05)`, `(2.50,2.76)`, roof flat `(6.60,2.80)`, `(6.70,2.70)`, rear face down to bumper `(6.70,0.45)`. Half-width 1.035 up to z 2.3 and 0.95 at the roof.

### 5.6 RVs and farm equipment

Travel trailer (bumper pull): length 12 to 35 ft, width 7 to 8.5 ft, height 7 to 12 ft (rvshare, OPENED); our 25 ft model: 7.6 x 2.44 x 3.2 m (UNVERIFIED), floor 0.55 to 0.65 m above ground, axle about 55 to 60% back, wheels 0.65 to 0.70 m, front cap sloped back about 25 degrees from vertical with a 0.4 m radius, vertical rear with an 0.2 m radius, a tongue and A-frame, a bumper-mounted rear ladder and spare. Hitch gap to the tow vehicle 1.4 m (current code).

Fifth wheel: length 25 to 45 ft, width 96 in standard or 101 to 102 in on luxury, height 11 ft 6 in to 13 ft 5 in (max 13 ft 6 in) (CampingWorld and rvshare, OPENED). The signature shape: a raised front cap that overhangs the pickup bed, top at 3.5 to 3.9 m, pin box over the bed about 0.9 to 1.5 m forward of the trailer axle group front (lane 2 SNIPPET); the cap clears the pickup cab roof by about 0.4 m with a gap of 0.5 to 0.8 m. Pin weight 1,200 to 3,500 lb (OPENED). Wheels 0.65 to 0.70 m in a tandem at 55 to 65% back, 2.44 m wide, 11 to 12.5 ft body height.

Farm equipment on the highway (rare in July; easter egg): a John Deere S790 is 3.99 m wide without a header and 4.00 m tall (SNIPPET, Finnish database), so it needs a pilot vehicle; a header is carried on a trailer behind a truck. Sprayers and air seeders are the other regulars. 0.1% weight and a flashing amber light.

## 6. Recommendations for the generator

### 6.1 Fix the cause of the see-through before adding archetypes

1. **Split the tractor into a cab body and a chassis body.** The cab body runs from the front bumper to the sleeper rear face (x 4.8 m for the 72 in raised-roof sleeper, 3.2 m for a day cab); its top line must reach the ground tail by the rear face (its tail is a vertical face down to z 1.4 m), not stay at 0.95 H to the end. The chassis body runs the rest of the length (to 8.56 m), is below 1.4 m throughout, and carries tanks, fairings and the fifth-wheel plate. This is the root cause behind the sleeper poking through (finding 1).
2. **Place trailers from the hitch, not from "length minus 0.9".** In the chain loop in `src/cars.js` (the `back +=` line) use `back_next = back + (fifthX - pinX)` where `fifthX = fo + wheelbase - 0.1` from the tractor front (7.26 for a 6.0 m wheelbase, 5.69 for a day cab at 4.425 m) and `pinX` is the trailer's kingpin distance from its own nose. Values: dry van and reefer 0.91, flatbed 0.76, hopper lead and pup 0.30, travel trailer 0 (its hitch ball is at the tongue, current 1.4 m gap stays). For the lead hopper, the pup's nose offset is `lead_rear_axle_x + 0.3 - 0.30`.
3. **Make the trailer ring a rounded rectangle, not a superellipse.** Corner radius 0.12 m for vans, 0.15 m for hoppers. If we stay with the superellipse: `n = 25` approximates r = 0.12 m on a 1.3 m half-width, `n = 9` is about r = 0.33 m, which is the pillow look in `semi-y90.png`. With 16 ring vertices an `n = 25` section loses its flats, so explicit vertex placement (4 corners with 2 vertices each, plus 4 per flat) is better than angle-based placement for the box bodies.
4. **Put the stations at the profile breakpoints.** A uniform 16-station loft over an 8.6 m tractor gives 0.57 m of ramp per station. The A-pillar in 4.2 rises 1.27 m over 0.55 m, so it smears into a 1.1 m wide wedge, and the 0.12 m trailer corner cannot exist at all. Give each archetype a station table (`u_i`) that lists the breakpoints in sections 4 and 5 (12 to 16 points), and interpolate the ring between them. The cost is the same 16 stations. This is what stops the "blob".
5. **Fix the tractor preset numbers** (table below) and the trailer axle positions.

### 6.2 Preset audit (current preset values versus the numbers above)

| Archetype | Field | Now | Recommended |
|---|---|---|---|
| tractor sleeper | L | 7.20 | 8.60 (cab body 4.80 + chassis to 8.60) |
| | W | 2.48 | 2.20 (body); wheels carry the track to 2.5 |
| | H | 3.90 | 4.05 (raised roof); day cab 3.03 + deflector to 3.95 |
| | frontOverhang/L | 0.08 | 0.16 (1.364 m) |
| | wheelbase/L | 0.80 | 0.70 (6.0 m) |
| | hood/L, cab/L | 0.36, 0.40 | 0.22, 0.34 (hood to cowl 1.95 m; cab 2.0 to 4.8 m) |
| | rearH | 0.95 | tail drops to 0.34 H at 4.8 m, chassis only after that |
| | wheelR | 0.52 | 0.525 steer, 0.507 drive |
| van trailer | axles | `Lb-2.9`, `Lb-1.6` | `Lb-3.36`, `Lb-2.12` |
| | clearance | 1.05 | 1.10 |
| | n | 9 | rounded-rect r 0.12 (or n 25) |
| hopper | L | 11.0 | 8.69 lead, 9.14 pup |
| | H | 3.60 | 3.95 |
| | clearance | 0.95 | 0.68 at gates, 1.60 between cones |
| | axles | `Lb-2.6`, `Lb-1.3` | lead tridem at `Lb-1.2`, `Lb-2.5`, `Lb-3.8`; pup tandem at `Lb-2.1`, `Lb-3.4` |
| pickup | belt/H, rearH/H | 0.56, 0.58 | 0.72, 0.71 |
| | n | 6.5 | 6 (slab sides; boxy lower body) |
| crossover | all | close | keep; wheelR 0.365 (0.73 diameter) |
| sedan | L | 4.80 | 4.75 (between Civic 4.67 and Camry 4.90) |
| minivan, van | all | close | keep |
| `KINDS` weights | | sedan 0.20, crossover 0.15, pickup 0.16 | sedan 0.10, crossover 0.22, pickup 0.20 |

### 6.3 Below-body kit for trailers (small instanced boxes or shader masks, no new tube)

For every 53 ft van or reefer: landing gear (x 3.58, two legs, 0.20 x 0.20, z 0.40 to 1.10), side skirts (x 4.6 to 12.2, z 0.50 to 1.10), an axle-group box (x 11.8 to 15.0, z 0.85 to 1.10), mud flaps (x 14.5), rear bar (x 16.1, z 0.45 to 0.55). In the 300 m picture only the wheel groups and the light under the box survive. The "floats with nothing under it" read is solved by the skirts, the legs and a dark underbody band at z 0.85 to 1.10, not by lowering the box.

### 6.4 Chain layouts (meters from the front of the first body)

| Rig | Parts and positions |
|---|---|
| Sleeper tractor + 53 ft van | tractor 0 to 8.56; pin at 7.26; van nose at 6.35, van 6.35 to 22.5; van axles at 6.35 + 12.79 = 19.14 and 6.35 + 14.03 = 20.38; rig length 22.5 m |
| Day cab tractor + 53 ft van | tractor 0 to 7.0; pin at 5.69; van nose 4.78, rig length 20.9 m |
| Sleeper tractor + Super B | tractor 0 to 8.56; lead nose at 6.96, lead 6.96 to 15.65 plus a 0.9 m fifth-wheel deck; pup nose at 15.9, pup 15.9 to 25.0; total about 25 m |
| Pickup + fifth wheel | pickup 0 to 5.89; pin 0.3 m ahead of its rear axle, trailer nose over the pickup cab roof |
| Pickup + travel trailer | trailer nose at pickup length + 1.4 (current code) |

These add up to the same 22.5 m as the legal check in section 3.1 (6.35 + 16.15). Cab-to-trailer gap is 6.35 - 4.8 = 1.55 m for the sleeper and 4.78 - 3.2 = 1.58 m for the day cab: the same 1.5 m, which is the signature gap.

### 6.5 Data format

Per archetype: `top[]` and `bottom[]` as 12 to 16 `(x/L, z/H)` pairs, a `halfWidth[]` plan list as the same x stations, and 3 numbers for the front cross-section (belt half-width, roof half-width, shoulder radius). That is under 80 floats per archetype and fits the existing `attributeArray` pattern (the current 16-number row is the smaller version of this). The x coordinates are the station positions (6.1, item 4).

### 6.6 Variety that matters

Vary the tractor in four ways (sleeper length 72 or 80 in, day cab versus sleeper, grille family A or B, chrome versus painted) and the trailer in six (dry van, reefer, flatbed, step deck with load, hopper pair, livestock). Light vehicles: crossover (the largest group), pickup, sedan, minivan; give pickups two variants (5.5 ft and 6.5 ft box, 5.89 and 6.20 m) and the crossover a 10% length range (4.60 to 4.70 m). Brand logos are not needed.

### 6.7 How to check it (no tests, per the project rules)

One orthographic side shot of each archetype next to a reference image from `reference/` at the same scale, and a 300 m crop of a semi, with three checks by eye: the 1.5 m gap shows light between cab and nose; the trailer corners are square at 20 m; the under-trailer light is 4.6 px at 300 m.

## 7. Open items

- The hood height, cowl height and beltline numbers for pickups, crossovers and sedans are UNVERIFIED proportions. One orthographic blueprint-style side view per model from Matt's own photos or a manufacturer spec drawing would pin them within 0.02 m. We did not find a spec drawing in this session.
- Tractor heights for raised-roof 72 in sleepers and the T680 and 579 specifically: the 4.075 m figure is the Cascadia 60 in raised roof (OPENED); the others are derived (VNL 4.14 m) or expected to lie between 4.0 and 4.15 m.
- Super B lead and pup lengths are dealer listings (SNIPPET). Lode-King's own spec sheet was not reachable (truckpaper and Wilson returned Cloudflare 403 blocks to automated fetches). Overall height and hopper cone count are UNVERIFIED.
- Canadian brand shares for Class 8 and for trailers were not found (Omdia is paywalled). Mix weights above for trucks are lane 1's chart-read class shares plus our split.
- Reefer unit dimensions, skirt dimensions, landing gear height when coupled, tanker and grain-truck dimensions are UNVERIFIED.
- The RAV4 row (2025 model) is the lane 2 SNIPPET; the current Wikipedia page had no infobox for the sixth generation.

## 8. Sources opened this session

- Top-10 sales: https://www.guideautoweb.com/en/articles/80882/top-10-best-selling-vehicles-in-canada-in-2025 and https://www.guideautoweb.com/en/articles/80771/honda-toyota-achieve-impressive-2025-sales-in-canada (Civic 31,054, via the search summary).
- Volvo VNL spec table: https://volvotrucks.ca/en-ca/trucks/vnl/specifications
- Freightliner Cascadia Australian spec sheets (BBC and cab heights, downloaded and read as text): https://www.freightliner.com.au/siteassets/documents/freightliner-cascadia-126-specification-list-and-optional-extras_june-2023.pdf, https://www.freightliner.com.au/siteassets/documents/cascadia-spec-sheet-116-2024.pdf, https://www.freightliner.com.au/siteassets/documents/fre10487_fre-thab_spec_sheet_210x297mm_cascadia_126_cascadia-126-60-rr_fa.pdf
- Freightliner Cascadia North American page: https://www.freightliner.com/trucks/cascadia/specifications/
- Utility reefer: https://www.utilitytrailer.com/reefers/specifications and flatbed: https://www.utilitytrailer.com/flatbeds/specifications/
- Manitoba weights and dimensions guide: https://www.gov.mb.ca/mti/mcd/resources/pdf/mb_vehicle_weights_and_dimensions_guide.pdf
- Alberta 8-axle B-train summary: https://www.alberta.ca/system/files/tec-8-axle-b-train-regulation-summary.pdf
- Pickups: https://www.kbb.com/ford/f150-supercrew-cab/2025/specs/ ; Wikipedia infoboxes for Ford F-Series (thirteenth generation), Ram 1500 (DT), Chevrolet Silverado, Honda CR-V (sixth generation), Honda Civic (eleventh generation), Hyundai Tucson, Nissan Rogue, Chrysler Pacifica, Toyota Camry (XV80), Toyota Corolla (E210), Toyota Sienna (XL40), Kenworth W900, Volvo VNL.
- Kenworth W990 and Peterbilt 579 UltraLoft: https://www.truckinginfo.com/articles/quick-spin-kenworths-w990-makes-no-apologies-for-what-it-is and https://www.truckinginfo.com/317053/quick-spin-peterbilt-model-579-ultraloft-sleeper
- RV dimensions: https://rvshare.com/blog/rv-dimensions-explained/ and https://blog.campingworld.com/learn-to-rv/practical-fifth-wheel-weights-dimensions-you-need-to-know/
- Whole-rig average: https://www.internationalusedtrucks.com/semi-truck-dimensions/
- SNIPPET only: Lode-King and Doepker dealer listings (truckpaper.com, autotrader.ca, farms.com), Wilson livestock listing (truckpaper.com), step deck dimensions (Stryker, Mercer), John Deere S790 (koneviesti.fi), Class 8 shares (WardsAuto, TT News), Peterbilt 579 dealer listing.
