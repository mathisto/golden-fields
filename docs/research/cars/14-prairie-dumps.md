# Prairie dumps: end dump semis, B-train end dump, bottom dump (cars lane 14)

Scope: lane 13 gives "Dump 3 per 100 trucks" (articulated) and no shape. This lane says which articulated dump
combinations the Prairies run, and writes build-ready geometry for the common ones the way lane 13 section 4 does for
tankers. Builds on lanes 8, 11 and 13; it does not redo them. Written 2026-12-02. Kit convention as in
`src/cars/kits.js`: origin at the body center on the ground, front at +z, `d` is meters back from the nose of that
trailer, `y` is height above the road. Profile lists are `[d, y]`. American spelling.

Evidence labels: **OPENED** (we fetched and read the page, PDF or thesis text this session), **SNIPPET** (search
summary only), **MEASURED** (traced off an OPENED dimensioned drawing; method stated), **DERIVED** (arithmetic on
OPENED, MEASURED or SNIPPET numbers, inputs named), **UNVERIFIED** (our knowledge, a guess, or a shape we could not
source). Where a row mixes labels, the weakest one governs the number it names.

## TL;DR

- **No source ranks dump configurations on Prairie highways, and none separates end dump from bottom dump from side
  dump.** The best count we have is the Manitoba axle-and-body survey (Maranchuk 2016, OPENED): of 340 weighed
  articulated dumps, 64% were 5-axle tractor-semis (3-S2), 23% 6-axle (3-S3) and 13% 8-axle B-trains (3-S3-S2).
  Dump bodies were 6% of articulated trucks over all four sites, 3% and 2% at the two Trans-Canada sites.
- **The end dump semi is the safest first build.** Saskatchewan writes a separate weight rule for "tandem and tandem
  end dump trailers" (OPENED, SGI-era guide), the Prairie-built Doepker Impact is sold as a 26 ft 9 in tandem and a 34
  ft tridem (SNIPPET), and both fit the Maranchuk tare and payload numbers. The bottom dump (belly dump) is the
  honest rival: a Saskatchewan gravel haul tender asks for at least 4 belly dumps and 1 end dump (SNIPPET), and a
  Manac drawing gives us most dimensions of one (OPENED).
- **Four shapes, one tub:** the end dump semi is one tub builder at two lengths (8.15 m and 10.36 m); the B-train is
  two more tubs on lane 13's Super B hitch layout; the bottom dump is a different body (a truss and a hopper).

**What to build:** (1) one `endDump(L, axles, sideHeight)` trailer: aluminum tub, floor at y 1.47, 1.31 m sides,
raised gate, rolled tarp bump, silver frame band, tandem at 8.15 m and tridem at 10.36 m; (2) the B-train end dump
(lead 8.23 m tub on a tridem, pup 7.90 m tub on a tandem, 1.22 m gap, same hitch rules as `HOPPER`); (3) the
bottom-dump truss trailer; (4) shares per section 7: of 3 dumps per 100 trucks, tandem end dump 1.4, tridem end dump
0.6, B-train end dump 0.3, bottom dump 0.7.

## Top findings

1. **Three body counts, one weak ranking.** Maranchuk's payload samples (all four Manitoba sites pooled, OPENED
   Tables 11 to 13): 3-S2 dump 219, 3-S3 dump 78, 3-S3-S2 dump 43. That is 64 / 23 / 13%. The pool includes PTH 190
   (a weigh-in-motion site where dumps were 14% of articulated trucks, OPENED), so the dump split is skewed toward an
   aggregate corridor. At the Trans-Canada sites dumps were only 3% (Headingley) and 2% (West Hawk) of articulated
   trucks (lane 13).
2. **The short tandem end dump semi is a recognized Saskatchewan configuration.** The Saskatchewan weight guide
   (2011, OPENED) has its own table for "tandem and tandem end dump trailers": 32,000 kg combined when the two tandem
   groups are 4.5 to under 5 m apart, 30,000 kg from 3 to under 4.5 m, 35,000 kg in winter. Our 8.15 m tandem trailer
   puts its first axle 5.0 m behind the tractor's last axle (DERIVED below), right at that edge.
3. **A 26 ft 9 in tandem end dump is exactly the shortest legal semi.** Kingpin 0.41 + minimum wheelbase 6.25 to the
   turn center + 0.62 (half the 1.245 m tandem) + 0.87 rear overhang = 8.15 m. The length is the sum of our legal
   arithmetic, so the SNIPPET figure and the rules agree (DERIVED).
4. **The tub is low.** Doepker Impact sides are 51.5 in (1.31 m) on a floor at about y 1.47: rim at y 2.78, tarp hoops to
   about 3.24. A van roof is 4.1 m; a hopper train's tarp hood is 3.66 m; this body is a long, flat, silver box
   below the tractor's roof line. Titan's B-train dump uses 72 in sides (rim 3.30, tarp top about 3.68).
5. **A B-train end dump's pup nose sits where lane 13's hopper pup does, but the lead tridem must slide forward.**
   Titan's pair is 17.65 m overall with boxes of 8.23 and 7.90 m. The Alberta 5.5 m minimum from a tridem to a
   tandem (OPENED) forces the lead's last axle forward of the fifth wheel, so the lead tridem is centered at 8.73 m,
   not the hopper's 9.65 m (section 5).
6. **The bottom dump is a bridge.** Manac's dimensioned drawing (OPENED): 41 ft 8 15/16 in overall, a 16 ft box held
   up by long triangular trusses, a 108 in gate opening 0.45 m above the road, deck at 1.4 m, coupler at 47.5 in.
   It is a visually different trailer from anything in the kit.
7. **What we could not find:** a Saskatchewan Highway 1 body count, any Prairie share of belly versus end dump, a
   Midland, Lode King, Ranco, Arne's, Gerry's, Bri-Mar or Wilson end dump spec sheet (Lode King and Wilson build
   grain and livestock; the others returned nothing), and a dimensioned drawing of an end dump.

## Sources

Fetched this session (OPENED):

| ID | Source | Used for |
|---|---|---|
| M1 | Maranchuk, Using Axle Configuration, Body Type and Payload Data to Benchmark Truck Traffic Trends (U of Manitoba MSpace 2016, handle 1993/31971; text extracted locally), sections 4.1, 4.2, Tables 5, 6, 11 to 13 | dump counts per configuration, tare and payload means, dump share at the WIM site |
| S1 | A Guide to Saskatchewan Weight and Dimension Regulations, 2011 second edition (bigtruckguide.com/wp-content/uploads/2013/11/SK_Truck_Regs.pdf, text extracted locally) | length, width, height, wheelbase, kingpin, overhang, tridem spread, interaxle minimums, 5 and 6 axle GVW, tandem and tandem end dump rule |
| S2 | SGI Professional Driver's Handbook, vehicle dimensions (sgi.sk.ca/pro-driver/-/knowledge_base/pro-drivers/vehicle-dimensions) | current B-train overall length 27.5 m, 23 m other combinations, 2.6 m, 4.15 m |
| A1 | Alberta Tridem Drive B-Train Regulation Summary (May 2026; alberta.ca/system/files/tec-tridem-drive-b-train-regulation-summary.pdf, text extracted locally) | semi wheelbase 6.25 to 12.5 m, tandem spread 1.2 to 1.85 m, track 2.5 to 2.6 m, interaxle 5.0 and 5.5 m, wheelbase sum 17 m, 63,500 kg |
| T1 | Titan Trailers 5 Axle B-Train Aluminum Frame Dumps 27 ft, MacKay's Truck and Trailer Center (Truro NS dealer page) | lead 27 ft, pup 26 ft, 57 ft 11 in, 102 in, 72 in sides, Hyva 40 ton hoist 46 degrees, gate, tare, 92.5 yd3 |
| T2 | Titan Trailers 5 Axle Tippers 52 ft 5, same dealer | THINWALL aluminum, overslung hinge rear door with air release, aluminum offset bumper, black rubber flaps, LED |
| C1 | Manac Cobra aluminum end dump page (manac.com/ca/en/trailers/cobra-aluminum-end-dump) | 28 to 45 ft, 102 in, 60 to 84 in sides, coupler 48 to 50 in, kingpin 15 to 36 in, gooseneck, front wall, 336 in 5-section hoist, gate, tires |
| C2 | Manac CPS steel lightweight bottom dump page and its 2-page brochure (manac.com; irp.cdn-website.com/6988346a/files/uploaded/cpslightweight-bottom-dumps1.pdf; drawing rendered at 130 dpi) | bottom dump dimensions and the dimensioned side drawing |
| D1 | Doepker Impact tridem end dump, Edmonton Trailer Sales and Leasing, Acheson AB (autotrader.ca listing 5_59011034) | 40 yd3, 16,500 lb tare, 37,500 kg GVWR, D-shaped tapered tub, ladder front and side, 22 oz electric tarp with 18 in hoops, aluminum wheels, sealed gate with 2 latches, 166 degree poly fenders, white |
| D2 | Doepker tridem side dump, same dealer (autotrader.ca listing 5_61637535) | 36 ft overall, 32 ft tub, 46.5 in sides, 117 in tall, 18 in kingpin, 31 yd3, Hardox 450, Michel's tarp, grey |
| D3 | Doepker Super B steel grain listing, same dealer | tridem 60 in spread, 77.5 in track (already in lane 13) |
| P1 | MAC half round dump page (mactrailer.com/dump-trailer/half-round-dump-trailer) | sides 54, 60, 64, 68 in; 0.190 and 0.250 in aluminum; radius bulkhead, overslung gate with replaceable coal door, Intraax air ride |
| L8, L13 | lane 8 and lane 13 of this repo | TC lamp rules, tire sizes, long-hood tractor numbers, Super B hitch layout, scale at 300 m |

SNIPPET only (search summaries; page blocked, empty or not opened): Doepker Impact product page reprinted on
agriculture-xprt (tridem 34 ft, tandem 26 ft 9 in, 8.5 ft wide, 40 yd3 with 8 in side boards, tare 16,550 lb, 51.5 in
tub wall, kingpin "set at 16 in, 1/4 in coupler plate", 34 ft listings with a Quick Adjust Box Setting); Titan 40 ft
tandem (dealer in New York: 102 in wide, 145 in tall, 72 in sidewall, 71 yd3, front lift axle, Intraax 30K); Armor Lite
39 ft tandem (46 in axle spread, 54 in sides, 0.160 in sides, 0.190 in 5454-H34 floor); Const Trlr Spec 40 ft tandem
(76 in side, 65 yd3); Midland SLX3 end dump (Fort Garry Industries, Brandon MB: "48 in sides, 56 in gate, 3/16 in AR450
body and gate, Mailhot cylinder, Michel's black mesh gravel guard tarp"); Wawota SK gravel haul tender ("minimum 4
belly dump trailers and 1 end dump trailer"); a Winnipeg bulk carrier listing end dump and "possum belly" trailers;
Doepker Super B side dump (62 ft, tub 21 ft); LOADLINE (Winkler MB) and Canuck (Winnipeg) tandem end dumps (air ride,
3/16 in 450 steel, no lengths).

Not found or blocked: Trout River pages returned are walking-floor and belt trailers, not end dumps (OPENED Hale
spec sheets); truckpaper, machinerytrader and agriculture-xprt return 403; Manac Cobra brochure PDF not found; no
Lode King, Ranco, Arne's, Gerry's, Bri-Mar or Wilson end dump page turned up; Midland's own site not reached.

## 1. Which dump is most common

### 1.1 Counts (OPENED, M1)

| Pair | GVW sample | Mean tare | Mean payload | Share of the 340 dumps |
|---|---|---|---|---|
| 3-S2 dump (5-axle semi) | 219 | 15,393 kg | 20,986 kg | 64% (DERIVED: 219 / 340) |
| 3-S3 dump (6-axle semi) | 78 | 16,855 kg | 26,190 kg | 23% |
| 3-S3-S2 dump (8-axle B-train) | 43 | 21,592 kg | 37,307 kg | 13% |

Context: dumps are 219 of 3,732 (5.9%) 3-S2 samples, 78 of 1,099 (7.1%) 3-S3 and 43 of 440 (9.8%) 3-S3-S2 (DERIVED
from Tables 11 to 13). The thesis' typical commodities for dumps are gravel, ore, refuse, aggregate and grain.
Headingley (Highway 1, 7.5 km west of Winnipeg): dumps 3% of articulated trucks. West Hawk (Ontario line): 2%. PTH 190
WIM site: 14% (57% of its trucks were 3-S2; 18% of those were dumps, 16% of 3-S3 were dumps, OPENED). Emerson: none.

Weak points: (1) Manitoba, not Saskatchewan; (2) the payload sample pools four sites including a gravel-heavy one;
(3) "dump" in the thesis does not distinguish end dump, bottom dump or side dump; (4) 2013 data.

### 1.2 Saskatchewan signals (OPENED S1, SNIPPET)

- S1: for "tandem and tandem end dump trailers" the combined axle group weights are 32,000 kg at 4.5 to under 5 m,
  30,000 kg at 3 to under 4.5 m, 35,000 kg in winter, on units built before or after 1989. It says Saskatchewan
  otherwise recognizes only one axle group on a semi-trailer. We read it (DERIVED) as the tractor's drive tandem and
  the trailer's tandem when the end dump is short-coupled; the guide does not define it. A province does not write a
  rule for a trailer nobody builds.
- Wawota tender (SNIPPET): at least 4 belly dumps and 1 end dump for a 10,000 yd3 gravel haul. Belly dumps are a real
  option for road gravel; they are used in convoys on grid roads and near work zones.
- Product: Doepker (Prairie builder; dealer in Acheson AB) sells Impact end dumps tandem and tridem, tridem side
  dumps, and Super B side dumps (SNIPPET and OPENED D2). MAC, Titan, Manac, Midland and Canuck all list end dumps.

### 1.3 Reading

The end dump semi is the build we can defend: it is what the one rule and most listings describe, and its two
lengths (tandem 8.15 m, tridem 10.36 m) cover 87% of the counted dumps if all 3-S2 and 3-S3 dumps were end dumps. We
build the bottom dump as the second body type because the evidence that it is common is a tender and a drawing, not a
count (UNVERIFIED share).

## 2. Legal envelope (shared)

| Rule | Value | Label |
|---|---|---|
| Width | 2.6 m; tandem or tridem track at least 2.5 m outside to outside | OPENED (S1, S2, A1) |
| Height | 4.15 m | OPENED |
| Semi-trailer length | 16.2 m (53 ft) | OPENED (S1) |
| Box length, A, B or C train | 20 m | OPENED (S1) |
| Overall length | 23 m tractor and semi; B-train 27.5 m (S1's 2011 table says 26 m; S2 is current); 12.5 m single vehicle | OPENED (S2, S1) |
| Semi wheelbase (kingpin to the axle group turn center) | 6.25 to 12.5 m; B-train trailers' sum at most 17 m | OPENED (S1, A1) |
| Rear overhang | at most 35% of the trailer wheelbase | OPENED (S1, A1) |
| Kingpin setback | at most 2.0 m | OPENED (S1, A1) |
| Tandem spread / tridem spread | 1.2 to 1.85 m; B-train tridem 3.1 m (2 x 1.524 = 3.05) | OPENED (A1, S1) |
| Interaxle minimums (weight penalty of 500 kg per 100 mm under) | tandem to tandem 5.0 m; tandem to tridem 5.5 m; tridem to tridem 6.0 m | OPENED (S1) |
| Gross, primary highways, 5 and 6 axle semis | 40,000 kg and 47,000 kg; B-train 62,500 kg, 63,500 kg on listed highways | OPENED (S1; B-train weights SNIPPET and A1 for Alberta) |

Weight cross-checks with the Maranchuk means (DERIVED): 3-S2 dump 15,393 + 20,986 = 36.4 t, under 40 t; the tandem
end dump rule gives 32,000 + 6,000 steer = 38 t. 3-S3: 16,855 + 26,190 = 43.0 t, under 47 t. B-train: 21,592 + 37,307
= 58.9 t, under 62.5 t.

## 3. End dump semi (aluminum tub; tandem 8.15 m and tridem 10.36 m)

### 3.1 Shared body (both lengths and the B-train tubs)

| Item | Value | Label |
|---|---|---|
| Width | 102 in = 2.59 m outside; 97 7/8 in inside | OPENED (C1, D1, T1) |
| Material | aluminum: smooth side panels (Manac Cobra, 1 3/4 in x 15 5/16 in extrusions), Titan THINWALL horizontal hollow-core extruded panels, MAC 5454 H34 at 0.190 or 0.250 in; floor 1/4 in aluminum plate on V crossmembers (4 in x 5 in, 12 in c/c); some tubs are steel (Midland AR450, painted) | OPENED (C1, T1, P1); steel SNIPPET |
| Tub shape | flat sides in side view; D-shaped tapered tub (Doepker) or half round cross-section, narrower at the floor; front wall plate 3/16 in with 13 in radius corners in plan; a pyramid-shaped dog house inside the front to shed load | OPENED (C1, D1) |
| Side height | 51.5 in = 1.31 m (Doepker Impact, gravel); 54 to 68 in (MAC); 60 to 84 in (Manac, Cobra); 72 in = 1.83 m (Titan); 48 in with a 56 in gate (Midland SLX3) | SNIPPET (Doepker, Midland); OPENED (others) |
| Coupler height | 48 to 50 in = 1.22 to 1.27 m; we use 1.245 | OPENED (C1) |
| Gooseneck | 9 in high with an integrated nose ramp, 46 in (1.17 m) straight behind the kingpin | OPENED (C1) |
| Floor height (top of the tub floor) | y 1.47 = 1.245 + 0.229 (the 9 in gooseneck). Cross-check: Titan 145 in tall (3.68 m) = 1.47 + 1.83 + 0.38, a plausible tarp hoop | DERIVED; UNVERIFIED as a measurement |
| Frame | full-length aluminum beams 17 in (0.43 m) high; top of beam = floor - crossmember 0.10 = 1.37, so the beams span y 0.93 to 1.37 | OPENED (C1); DERIVED |
| Hoist | one telescopic hydraulic cylinder under the front of the tub: Manac 9 in dia, 5 sections, 336 in stroke; Titan Hyva 40 ton "8.5-228", 46 degree tip. In side view it is a dark housing at the nose, d 0.55 to 1.2, y 0.95 to 1.47 | OPENED; position UNVERIFIED |
| Gate | air-operated swing-and-dump rear gate hinged at the top (overslung), 2 locking hooks per side, 6 degree incline; the gate stands above the tub rim (Midland: +8 in = 0.20 m over the side) | OPENED (C1, T1, T2, P1); +0.20 SNIPPET |
| Tarp | electric roll tarp with raised hoops: Doepker 22 oz vinyl, 18 in (0.46 m) hoops; Midland black mesh Michel's; Titan and MAC tarp optional. Black or dark gray | SNIPPET (D1 OPENED for Doepker) |
| Suspension, tires | Hendrickson Intraax or SAF CBX 25/30, disc brakes; Continental or Michelin 22.5 in; aluminum wheels; we use 11R22.5 radius 0.527 m, duals 0.33 m apart, track 1.97 m (77.5 in) | OPENED (C1, T1, D1); track from D3 |
| Landing gear | Holland Mark 5 (skid foot), just behind the gooseneck at d 1.7 to 2.0 | OPENED (T1, C1); position DERIVED (0.457 + 1.17 = 1.63) |
| Fenders, flaps | 166 degree poly fenders (SNIPPET Doepker; front fenders aluminum on Manac bottom dump); black rubber flaps behind the axles and one set between the frame rails; aluminum offset bumper (Titan: lead only) | OPENED (T1, T2); SNIPPET |
| Ladders | front and side ladders (Doepker) | OPENED (D1) |
| Colors | Doepker rental fleet white (OPENED) and grey (OPENED, side dump); Titan, Manac and MAC aluminum are mill silver; steel Midland is painted (black, gray, white, red: UNVERIFIED) | OPENED; UNVERIFIED |
| Tare | tridem Impact 16,500 to 16,550 lb = 7.5 t; Titan lead 9,430 kg and pup 5,882 kg; Titan 40 ft tandem scale weight 13,000 lb | OPENED (D1, T1); SNIPPET |

Volume check (DERIVED): Impact tridem 40 yd3 = 30.6 m3 over a 10 m tub is 3.06 m2; 2.44 m x 1.31 m = 3.2 m2. Titan
B-train 92.51 yd3 = 70.7 m3 over 16.13 m of tub is 4.38 m2; 2.44 x 1.83 = 4.46 m2. Both match, so the side heights and
lengths fit the capacities.

### 3.2 Two lengths

| Item | Tandem (3-S2) | Tridem (3-S3) | Label |
|---|---|---|---|
| Overall length | 8.15 m (26 ft 9 in) | 10.36 m (34 ft) | SNIPPET (D3); treated as overall |
| Side height / rim | 1.31 m / y 2.78 | 1.31 m / y 2.78 | SNIPPET; DERIVED |
| Gate top | y 2.98 | y 2.98 | DERIVED |
| Tarp top | y 3.24 (hoops 0.46) | y 3.24 | DERIVED |
| Kingpin from nose | 0.41 (16 in) | 0.41 | SNIPPET |
| Axles from the nose | 6.25 and 7.49 (spacing 1.245) | 6.65, 8.17, 9.70 (spacing 1.524) | DERIVED (below) |
| Wheelbase (kingpin to turn center) | 6.87 - 0.41 = 6.46 m | 8.17 - 0.41 = 7.76 m | DERIVED |
| Rear overhang from the last axle | 0.66 m | 0.66 m | DERIVED; 0.66 from lane 13's pup, UNVERIFIED |
| Hoist hinge (gate bottom, rear of the tub) | d 7.99 | d 10.20 | DERIVED |
| Tires | 8 (+ 10 tractor = 18) | 12 (+ 10 = 22) | DERIVED |
| Interaxle, tractor last axle to trailer first axle | 5.01 m | 5.41 m | DERIVED (below) |
| Rig length (long-hood, fifth wheel 6.85 m behind the bumper) | 6.85 - 0.41 + 8.15 = 14.59 m | 16.80 m | DERIVED |

Derivations. Tandem: minimum legal wheelbase 6.25 m gives a turn center at 0.41 + 6.25 = 6.66; with a tandem of 1.245 m
the axles sit at 6.66 - 0.62 = 6.04 and 6.66 + 0.62 = 7.28, and the 8.15 m end leaves 0.87 m of overhang, under 35% of 6.25. We
move the pair 0.2 m aft (6.25, 7.49) so the wheelbase is 6.46 and the overhang 0.66, matching the lane 13 pup; both
are legal. Tridem: last axle = 10.36 - 0.66 = 9.70, then 8.17 and 6.65; wheelbase 7.76 m, overhang 0.66 m is far
under 35% of 7.76 m. Interaxle with lane 13's long-hood tractor (tandem 6.30 and 7.68 m behind the bumper, fifth wheel
6.85): tandem trailer first axle at 6.85 + (6.25 - 0.41) = 12.69, minus 7.68 = 5.01 m (5.0 m minimum met; just above
the tandem-and-tandem end dump range). Tridem first axle at 6.85 + (6.65 - 0.41) = 13.09, minus 7.68 = 5.41 m, 0.09 m
under the 5.5 m tandem-to-tridem minimum, which costs 500 kg in Saskatchewan (S1): a real tridem end dump
solves it with a longer tractor wheelbase or the fifth wheel slid back, so no change to the shape.

Tractors (UNVERIFIED, no source): gravel haulers skew to owner-operators: 40% long-hood, 40% aero day cab, 20% short
aero sleeper. The tandem semi is pulled by a tandem-drive day cab; the tridem by the same.

### 3.3 Side profile, tridem `[d, y]` (clockwise from the nose bottom; the tandem is the same with L = 8.15)

Tub and gate (heights DERIVED from the table above, shapes UNVERIFIED):

| d | y | Point |
|---|---|---|
| 0.00 | 1.25 | nose bottom, kingpin plate level; the gooseneck steps up 0.23 m to the floor |
| 0.00 | 2.78 | front wall top, vertical, flat, with the ladder |
| 0.15 | 2.78 | rim starts after the 0.15 m top radius (tub corner) |
| 10.20 | 2.78 | rim at the rear, end of the side panel |
| 10.20 | 2.98 | gate top step (the gate stands 0.20 m above the side) |
| 10.36 | 2.98 | gate top, leaning back 6 degrees |
| 10.20 | 1.47 | gate bottom at the floor line (hinge side) |
| 10.36 | 1.00 | rear frame end; the impact guard bar sits at y 0.45 to 0.56 behind it at d 10.40 |
| 0.50 | 0.93 | frame beam bottom (dark band y 0.93 to 1.37 under the tub from d 0.5 to 10.2) |

Tarp bump: hoops raise a 0.46 m arch over the rim, flat from d 0.8 to 9.8, y 3.24, ends sloped to the rim over 0.5
m. Loaded: the tub is heaped under the tarp; empty: the same bump with the tarp rolled to the front housing.

Wheels: tridem at 6.65, 8.17, 9.70, radius 0.527; the gap between tires is 1.524 - 1.054 = 0.47 m, a dark band under
a continuous poly fender at y 1.15 over the whole group. Flaps full width behind the last axle at d 10.15, to y 0.25.

Landing gear legs: d 1.7 to 2.0, down to y 0.27. Hoist housing: d 0.55 to 1.2, y 0.95 to 1.47, dark gray.

### 3.4 Lamps (Transport Canada, lane 8; this body)

| Lamp | Where |
|---|---|
| Front clearance, 2 amber | top corners of the front wall, d 0.05, y 2.72, x +-1.22 (an end dump's tub is 2.59 m wide, as the hopper) |
| Rear ID, 3 red, 150 to 300 mm apart | on the gate top, y 2.92, centered (UNVERIFIED: on the gate rather than a rear bar, because the tub rim is the highest point) |
| Rear clearance, 2 red | top corners of the gate, x +-1.22, y 2.92 |
| Tail, stop, turn | rear frame, y 1.00, x +-0.95 |
| Side markers | amber at d 0.35, y 1.20 (on the beam); tridem also an amber intermediate at d 5.2 (the trailer is over 9.1 m); the 8.15 m tandem has none; red at the rear, d L - 0.25 |
| Tape | red and white on the frame beam band, y 1.10 to 1.37, along at least half the length; a full-width strip on the rear impact guard; Titan: LED Truck-Lite (OPENED) |

### 3.5 What reads at 100 to 500 m

- **A low silver or white slab.** The rim is at 2.78 m (a van is 4.1 m, a hopper tarp 3.66 m); at 300 m 1 m is about 11
  px (lane 8 scale 57 px per degree), so the whole side is about 14 px tall and 90 to 110 px long.
- **Short, with nothing behind the wheels.** The tandem is 8.15 m, the tridem 10.36 m, with one wheel cluster at the
  rear and a bright frame band below the tub. No gap or skirt line.
- **A black bump on top (the tarp) and a raised gate step at the tail.** The gate is the only vertical feature.
- **Colors:** Doepker white or grey, aluminum silver, painted steel dark; dust on the lower tub in July.

## 4. Bottom dump (belly dump), tandem and the Manac drawing

### 4.1 Dimensions (OPENED C2 and a drawing we traced)

| Item | Value | Label |
|---|---|---|
| Overall length | 41 ft 8 15/16 in = 12.72 m | OPENED |
| Box (top opening) length | 16 ft 0 in = 4.88 m | OPENED |
| Kingpin to the front axle | 32 ft 3 3/8 in = 9.84 m | OPENED |
| Tandem spacing, tires | 49 in = 1.245 m; 24.5 in radial tires, radius 0.55 m | OPENED |
| Coupler height | 47.5 in = 1.21 m | OPENED |
| Kingpin | 18 in = 0.457 m | OPENED (page) |
| Height to the top of the bang boards | 119 7/8 in = 3.04 m; overall 10 ft 9 1/8 in = 3.28 m | OPENED |
| Gate | 108 in opening (2.74 m) along 10 ft 5/8 in (3.06 m) of lower frame, a 54 in x 108 in lower hopper; slide locks, electric-over-air control from the cab | OPENED |
| Width | 102 in | OPENED |
| Capacity | 23 yd3 to the top of the bang boards | OPENED |
| Frame | 4 in x 6 in x 3/16 in tube rails; K-bracing front and rear; welded mainframe gussets; oscillating coupler; pushblock with underride at the rear | OPENED |
| Suspension | tandem 4-spring standard; tridem or air ride optional | OPENED |
| Lamps | Grote LED, TC and DOT; conspicuity tape | OPENED |
| Paint | epoxy primer plus two acrylic polyurethane coats; the brochure unit is white | OPENED; color examples UNVERIFIED |

The Manac figure is a US (Oklahoma, Pennsylvania) price sheet; the Canadian page lists the same model. We read nothing
that says how many Prairie units are this exact trailer.

### 4.2 Derived positions

| Item | Value, meters from the nose |
|---|---|
| Axles | 0.457 + 9.84 = 10.30 and 11.54 (DERIVED); rear overhang 12.72 - 11.54 = 1.18 |
| Wheelbase to the turn center | 9.84 + 0.62 = 10.46 m, under 12.5 m (DERIVED) |
| Interaxle from the long-hood tractor's last axle | 6.85 + 9.84 - 7.68 = 9.01 m |
| Gate bottom | y 0.45, d 4.27 to 7.33 (MEASURED from the drawing: 83.3 px per m, scale from the 41 ft 8 15/16 in dimension; error +-0.15 m) |
| Deck (frame top) | y 1.40 from d 0 to 12.2 (MEASURED) |
| Box top (rim) | y 3.04, d 3.36 to 8.24, 4.88 m long (MEASURED d; OPENED length and y) |

### 4.3 Side profile `[d, y]` (MEASURED from the drawing; the silhouette is the key)

Deck line: (0.00, 1.21) coupler, rising to (0.45, 1.40), flat at y 1.40 to (12.20, 1.40). Front truss: upper chord
from (0.60, 1.45) straight up to (3.36, 2.95); rear truss: from (8.24, 2.95) down to (12.20, 1.45). Box: vertical
walls (3.36, 2.95) to (3.36, 1.40) and (8.24, 2.95) to (8.24, 1.40) with the hopper below the deck: sloped walls from
(3.36, 1.40) down to (4.27, 0.45) and from (8.24, 1.40) down to (7.33, 0.45), flat bottom y 0.45 between d 4.27 and
7.33 with the gate. Rim: (3.36, 3.04) to (8.24, 3.04) with a dark bang-board strip 0.15 m high. Between the trusses
and the box: triangular diagonals every 1.0 m; they are 0.08 m members, so we draw the two chords and 4 diagonals per
side, not a solid fill. Rear: pushblock nose (12.20, 1.40) to (12.72, 0.80).

Wheels: 24.5 in tires r 0.55 at d 10.30 and 11.54; the tandem sits under the rear truss, so the tires show beneath the
deck line.

### 4.4 Lamps and what reads

Lamps as the end dump, but the rear ID and clearance lamps mount on the rear truss end (y 1.9 to 2.1 where the
truss is high enough) or the frame end (y 1.0 to 1.4), UNVERIFIED. Side markers on the frame rail at y 1.25.

At 100 to 500 m it reads as a bridge: a 3.04 m box in the middle of a 12.7 m trailer, two long diagonals up and down,
a bar of daylight under the deck on both sides of the hopper, a tandem at the far rear. Bright white or dark red or
yellow paint (UNVERIFIED). It is the most distinctive silhouette in this lane.

## 5. B-train end dump (lead and pup)

### 5.1 Inputs (OPENED T1; DERIVED where marked)

| Item | Value |
|---|---|
| Lead tub / pup tub | 27 ft = 8.23 m / 26 ft = 7.90 m |
| Overall (lead nose to pup rear) | 57 ft 11 in = 17.65 m |
| Width, sides | 102 in; 72 in = 1.83 m |
| Hoist | Hyva 40 ton "8.5-228", 46 degree tip |
| Weights | lead 9,430 kg, pup 5,882 kg, total 15,312 kg (33,758 lb) |
| Volume | 92.51 yd3 (2,497.9 ft3) |
| Axles | "5 axle": lead tridem + pup tandem (DERIVED; the dealer lists 5-axle B-train dumps and 8-axle A-trains separately); SAF CBX 25/30 air ride, disc brakes, Holland Mark 5 skid foot gear |
| Gate | "air operated dump style with release for side swing door" |
| Bumper | narrow, lead only |
| Mud flaps | black rubber at the rear of all fenders and one set between the frame rails |
| Lamps | LED Truck-Lite |

### 5.2 Hitch layout (DERIVED, same method as lane 13 section 1.2)

Not given by Titan: lead kingpin (we take 0.762, Doepker and Lode King), pup kingpin (0.457), the tridem spread (1.524),
the tandem spacing (1.245), the pup's tail past its box (0.30 m: 17.65 - 8.23 box - 7.90 box = 1.52, split as a
1.22 m gap + 0.30 m tail), the fifth wheel height (1.245, the coupler height).

| Item | Value, meters from the lead's nose |
|---|---|
| Lead tub | 0.00 to 8.23 |
| Pup length | 7.90 + 0.30 = 8.20 |
| Pup nose | 17.65 - 8.20 = 9.45; gap behind the lead tub 9.45 - 8.23 = **1.22 m** |
| Lead fifth wheel | 9.45 + 0.457 = **9.91** |
| Lead tridem | spacing 1.524; last axle must leave 5.5 m to the pup's first axle (tandem to tridem, S1, A1); pup first axle at 9.45 + 6.30 = 15.75, so last lead axle at most 10.25; lead axles **7.20, 8.73, 10.25** |
| Lead wheelbase / frame end | 8.73 - 0.762 = 7.97 m; frame end 10.25 + 0.45 = about 10.7 |
| Pup axles (from the pup's nose) | **6.30 and 7.54**, spacing 1.245; turn center 6.92 |
| Pup wheelbase / overhang | 6.92 - 0.457 = 6.46 m (at least 6.25); 8.20 - 7.54 = 0.66 m |

Checks: wheelbases sum 7.97 + 6.46 = 14.43 m, under 17 m; overhang 0.66 m far under 35%; interaxle lead to pup 15.75 -
10.25 = 5.50 m (the minimum, which is why the lead tridem is slid forward); tractor to lead (lane 13 tractor, kingpin
7.0 m behind the bumper, drive axles at 7.41): first lead axle at 7.0 - 0.76 + 7.20 = 13.44, so 6.03 m from the last
drive axle, over 5.5 m; rig length 7.0 - 0.76 + 17.65 = 23.9 m, under 27.5 m (S2); box length 8.23 + 7.90 = 16.13 m,
under 20 m. The lead's fifth wheel sits 0.34 m forward of its last axle, inside the tridem spread, as in lane 13.

Tires: lead 12, pup 8, tractor 10 = 30 (lane 8).

### 5.3 Profiles `[d, y]`

Lead, d from the lead's nose: floor y 1.47; side 72 in puts the rim at y 3.30; hoops +0.38 give a tarp top of 3.68
(DERIVED from Titan's 145 in on the 40 ft tandem). Tub front wall (0.00, 1.25) to (0.00, 3.30); rim (0.15, 3.30) to
(8.23, 3.30); gate top step to y 3.50 at d 8.23 to 8.39 (the gate hinge at d 8.1; the lead's raised front clears the
pup because the tub rotates about 8.1 and the pup's nose is 1.35 m behind it). Deck behind the tub: frame band y
0.93 to 1.37 to d 10.7; fifth wheel plate top y 1.245 at d 9.91; tridem at 7.20, 8.73, 10.25 (the first axle is under
the tub's rear 1.0 m, the other two behind it; fender over all three at y 1.15). Landing gear: d 1.7 to 2.0.

Pup, d from the pup's nose: tub 0.00 to 7.90; front wall bottom at the kingpin plate (0.00, 1.25), up to (0.00, 3.30);
rim to (7.90, 3.30); gate top 3.50 at d 7.90 to 8.06; kingpin at d 0.457; tandem at 6.30 and 7.54 under the rear 1.6
m; fenders y 1.15; rear impact guard at d 8.25, y 0.45 to 0.56; Titan lists a narrow bumper only on the lead, so the
pup shows only the guard. Gravel variant: sides 51.5 in (rim y 2.78), tarp top 3.24.

Lamps: lead: front amber clearance at the front wall top (y 3.23), amber side markers at d 0.35 and an intermediate at
d 5.4 (the lead frame is 10.7 m), red rear at d 10.5; rear ID and clearance on the lead's gate top are hidden by the
pup from behind but seen in the gap. Pup: 3 red ID and 2 red clearance on the gate top (y 3.45), tail clusters y 1.0
on the frame, amber at d 0.35, red at d 7.9; no intermediate (8.2 m).

### 5.4 Reads at 100 to 500 m

- **Two low boxes with a gap.** 8.23 m and 7.90 m of tub, a 1.22 m gap with the hitch and a dark deck, a rig 17.65 m
  long, in mill silver.
- **Taller than the semi (3.30 m rim versus 2.78 m)**: the Titan tub is a high-cube 92 yd3 unit, a light-load or
  grain tub rather than gravel; the gravel version is the same trailer at 51.5 in sides.
- **A tridem and a tandem at the rear of each section with the gap between them**, like the hopper but without hoppers
  or catwalks; one small black tarp bump per tub.

## 6. Variants, not built

| Variant | Numbers we have | Why not now |
|---|---|---|
| Doepker tridem side dump | 36 ft overall, 32 ft tub (9.75 m), 46.5 in (1.18 m) sides, 117 in (2.97 m) tall, 18 in kingpin, 60 in tridem, 31 yd3, 6 in dual cylinders, grey, Hardox, Michel's tarp (OPENED D2) | side dumps are an Alberta and Manitoba highway-work trailer; no share; side-on it is a flat grey box |
| Doepker Super B side dump | 62 ft, tub 6.4 m (21 ft), 5 axles (SNIPPET) | same |
| Truck and pup (tandem or tridem straight dump plus pony) | not articulated; sits in "straight truck 4" of lane 13 | out of scope; one dump truck archetype could be added to lane 13's straight trucks |
| Titan or Manac 45 ft quad and 52 ft tippers | 52 ft 5 in, 12,129 kg, 140 yd3 (OPENED T2) | a Highway 1 sight in the east, not common here |

## 7. Shares: Dump 3 per 100 trucks, split

Method: M1's 64 / 23 / 13% split of dump counts; then two judgment moves: some of the 3-S2 and 3-S3 dumps are bottom
dumps (the survey cannot tell), so we carve 0.7 per 100 for them from the end dump pool; the rest of the 3.0 follows
the M1 ratio (DERIVED, UNVERIFIED for the bottom dump carve).

| Body | M1-proportional (of 3.0) | Recommended per 100 trucks | Why |
|---|---|---|---|
| End dump semi, tandem (3-S2) | 1.9 | **1.4** | 64% of counted dumps, minus a share for bottom dumps |
| End dump semi, tridem (3-S3) | 0.7 | **0.6** | 23% |
| B-train end dump (3-S3-S2) | 0.4 | **0.3** | 13%; Titan's pair and Doepker's Prairie tub |
| Bottom dump (belly), tandem | 0 | **0.7** | Wawota gravel tender, Manac drawing; UNVERIFIED share |
| Total | 3.0 | 3.0 | lane 13 |

Per 1,000 trucks: 14 tandem end dumps, 6 tridem, 3 B-train end dumps, 7 bottom dumps.

Variations to randomize: side height 1.31 or 1.83 m (80 / 20), gate and tub color (white, silver, grey 40 / 40 / 20),
tarp (black or dark gray) with a rolled-up variant, tractor type (long-hood 40%, aero day cab 40%, short sleeper 20%),
loaded or empty (tarp heaped or flat; mean loads 21 to 37 t).

## 8. What to build, in order

1. **End dump semi** (data and one builder): `endDump({L: 8.15|10.36, axles: [6.25, 7.49] | [6.65, 8.17, 9.70], pin:
   0.41, floor: 1.47, side: 1.31})`: tub box, gate step, tarp arch box, frame band, poly fender, flaps, hoist housing,
   lamps from 3.4. Reuse lane 13's lamp builder and the `HOPPER` tire code.
2. **B-train end dump**: two `endDump` tubs on the hitch table in 5.2 (`DUMP_B = { fifth: 9.91, pin: 0.457,
   leadAxles: [7.20, 8.73, 10.25], pupAxles: [6.30, 7.54] }`), side 1.83 or 1.31.
3. **Bottom dump**: the truss trailer from 4.3 (two chords, four diagonals per side, one box, one gate bar).
4. **Tractors**: day cab and short sleeper from lane 11, long-hood from lane 13 section 3.
5. **Shader pass**: aluminum mill finish with a faint panel line and dust on the lower tub.

## Gaps

- **No Saskatchewan Highway 1 body count.** M1 is Manitoba, 2013, four sites pooled; the dump split is not corrected
  for PTH 190. The shares are proportional guesses until Matt's photos or a count exists.
- **End dump versus bottom dump versus side dump is unresolved.** M1 lumps them; the Wawota tender favors belly
  dumps for gravel work; the Saskatchewan rule and the Prairie builders favor end dumps. The 0.7 carve is a guess.
- **End dump geometry is built from dealer listings.** The 26 ft 9 in, 34 ft, 51.5 in, 16 in kingpin and 0.66 m
  overhang come from search summaries and our legal arithmetic. Floor height 1.47 and frame beam bottom 0.93 are
  derived from a coupler height and a 9 in gooseneck, not measured. A dimensioned Doepker Impact or Midland SLX3
  drawing closes all of them.
- **Hoist, gate and lamp details are UNVERIFIED** as to position: the cylinder housing, whether rear ID lamps sit on
  the gate or a rear bar, the front ladder side.
- **The pup's 0.30 m tail and the lead's 0.762 m kingpin** are inferred; Titan's own B-train drawing would set the
  lead tridem exactly.
- **Bottom dump drawing is US data.** Eyeballed trace, plus or minus 0.15 m; the Canadian bottom dump seen on the
  Prairies may be a Midland MX3000 or other with different truss geometry (not opened).
- **Manufacturers we could not open:** Midland, Doepker's own site, Lode King, Ranco, Arne's, Gerry's, Bri-Mar,
  Wilson and Trout River end dumps (Trout River's pages are belt trailers).
