# Prairie heavies: Super B, grain truck, long-hood, tankers, livestock pot, and shares (cars lane 13)

Scope: build-ready dimensions and side-profile points for the heavy vehicles we still draw from rough proportions or
do not draw yet: (a) the Super B hopper train, (b) the tandem straight grain truck, (c) the long-hood conventional
tractor, (d) the fuel B-train and the livestock pot, and (e) how common each is on Highway 1 in July. Builds on
`05-fleet-silhouettes.md`, `08-truck-anatomy.md`, `11-profile-points.md`; it does not redo them. Written 2026-12-02.
Kit convention as in `src/cars/kits.js`: origin at the body center on the ground, front at +z, `d` is meters back
from the front of that body, `y` is height above the road. Profile lists are `[d, y]`. American spelling.

Evidence labels: **OPENED** (we fetched and read the page, PDF or thesis text this session), **SNIPPET** (search
summary only), **MEASURED** (traced off an OPENED dimensioned figure; method as in lane 11), **DERIVED** (arithmetic
on OPENED or MEASURED numbers, inputs named), **UNVERIFIED** (our knowledge, a guess, or shape we could not source).
Where a row mixes labels, the weakest one governs the number it names.

## Top findings

1. **Our Super B lead is the wrong shape, not just the wrong length.** Doepker lists the lead box at 27 ft 10 in
   (8.48 m) but its wheelbase (kingpin to tridem center) at 8.89 m, and the pair at 62 ft 1 1/16 in (18.92 m) overall
   (OPENED, three Doepker pages). The only layout that satisfies all three: the lead frame runs about 11.7 m, its
   tridem sits at 8.13, 9.65 and 11.17 m from the nose (the rear axle is 2.7 m behind the end of the box), and the
   pup's fifth wheel sits over the tridem at 10.24 m, so the pup nose overhangs the lead's rear axles and a 1.30 m
   gap shows between the lead box and the pup box (DERIVED, checked against three legal limits below). `HOPPER` in
   `kits.js` has the tridem at 4.8 to 7.4 m and the fifth wheel at 7.75 m: both about 3 m too far forward. The
   pup's tandem is 1.4 m too far forward too (7.24 and 8.48 m, not 5.8 and 7.1).
2. **Super B hoppers are about 4 of 100 trucks, not 12.** The only body-type survey of Manitoba Highway 1 we found
   (Maranchuk 2016, OPENED, 3,442 articulated trucks counted at Headingley and West Hawk in Aug and Jul 2013) has
   hoppers at 5% and 1% of articulated trucks, 8-axle B-trains at 12% and 8%, and the B-train body split flat deck
   30 to 61%, hopper 6 to 30%, tanker 23 to 32%. We recommend 4 (range 3 to 8).
3. **The 27% multi-trailer share in lane 1 is about half Turnpike van doubles, not B-trains.** Headingley: 3-S2 48%,
   3-S3 21%, 9-axle Turnpike double 13%, 8-axle B-train 12% (OPENED). That maps one-to-one onto lane 1's class 9 48,
   class 10 20, class 13 + 14 27. Lane 8 gave LCV doubles 3%; the measurement says about 12 (range 0 to 13: none at
   West Hawk, because LCVs are barred from Ontario).
4. **Long-hood tractors have the steer axle 0.79 m behind the bumper and the cab 2.56 m behind the axle.** The
   Peterbilt 389-131 drawing (OPENED, MEASURED) prints BBC 131.6 in, bumper to front axle 31.0 in, front axle to
   back of cab 100.6 in, width 94.8 in over fenders and 116.7 in over mirrors, cab roof 79.4 in over the frame
   bottom. The hood top is dead flat at z 2.04 to 2.07 for the whole 1.9 m, an upright grille 1.25 m wide, and a
   windshield raked only about 15 degrees from vertical. This is a different silhouette from the aero tractors in
   the kit, not a longer hood on the same body.
5. **The straight grain truck is a tall box on a small cab.** A 20 ft (6.1 m) box on a 102 in (2.59 m) frame with
   62 to 72 in sides puts the rim and tarp bar at about 3.1 to 3.4 m, above the cab roof (2.8 to 2.9 m); wheelbase
   221 to 226 in (5.6 to 5.7 m) for the 20 ft body (SNIPPET). It is a harvest and grid-road truck: on Highway 1 in
   July it is rare (we use 2% of trucks).
6. **Single-unit trucks need an open decision.** Lane 1's chart gives 4% of trucks at Kirkella (OPENED chart read).
   The Saskatchewan axle weight survey, all primary-weight provincial highways, gives 28% single-unit, 48% single
   trailer, 24% multi-trailer (OPENED, TAC paper), but those sites include secondary corridors. We keep 4% for
   Highway 1 and say why below.
7. **Tankers and the pot are shapes we can only half source.** Real numbers: shell width 96 in (2.44 m), 43 to 45
   ft single semis, 49 in axle spacing, 71.5 in suspension track (OPENED MAC spec; SNIPPET Heil and Tremcar
   listings), pot 10 ft nose + 26 ft belly + 16.5 ft rear with a 10 ft 6 in spread axle (SNIPPET, Wilson 402P
   listings). The B-train tanker's own lengths were not findable: we derive them from the Super B hitch limits.

## Sources

Fetched this session (OPENED):

| ID | Source | Used for |
|---|---|---|
| D1 | Doepker Classic Open End Super B page (Breadner Trailers): https://breadnertrailers.com/products/specialty-trailers/agriculture-trailers/classic-open-end-super-b-grain-trailer/ | lead 27 ft 10 in, rear 30 ft, overall 62 ft 1 1/16 in, 60 in tridem, 49 in tandem, 77.5 in track, kingpin 30 in lead and 18 in rear, wall 72 in (79 in overall), 136 in to the tarp hood (76 in wall: 140 in), 22 in hopper clearance, features, lamps, mud flaps |
| D2 | Doepker Super B Steel listing on autotrader.ca (cat ma52482-c50d60d9...) | wheelbase 8,890 mm lead and 7,400 mm rear, 18 in rear kingpin, hopper capacities 693 + 481 bu lead and 745 + 518 bu rear, 82 in wall, 144 in to the hood, tarp, ladders, tare |
| D3 | Platinum Super-B page: https://platinumtrailersmfg.com/product-pages/super-b-grain-trailer | 62 ft total, 102 in wide, 144 in tall, 82 in sides, kingpin 18 to 24 in, 77.5 in track, 11R22.5 on polished aluminum, black Michels tarp |
| A1 | Alberta 8 Axle B-Train Regulation Summary (May 2026): https://www.alberta.ca/system/files/tec-8-axle-b-train-regulation-summary.pdf | tractor wheelbase 6.2 m, trailer wheelbase 6.25 to 12.5 m, rear overhang 35%, interaxle minimums (tandem to tridem 5.5 m, tandem to tandem 5.0 m), definition of wheelbase to the turn center |
| P1 | Peterbilt 2021 heavy duty body builder manual, section 3: https://www.peterbilt.com/static-assets/documents/resources/2021_hd_body_builder_manual_v4.pdf (pulled with curl; fig 3-5, tables 3-2, 3-22 to 3-24, fig 3-20) | 389-131 dimensions and the side silhouette traced for section 4 |
| M1 | Maranchuk, Using Axle Configuration, Body Type and Payload Data to Benchmark Truck Traffic Trends (U of Manitoba MSpace, 2016, handle 1993/31971), sections 3.1 and 4.1 | body type counts at Headingley, West Hawk, Emerson, 2013 |
| M2 | Duke, hopper bottom truck demand thesis (U of Manitoba MSpace 1993/37226) | confirms the Headingley body type source; Lode King capacities 51.76, 61.36, 83.28 m3 for 3-S2, 3-S3, 3-S3-S2 |
| T1 | Liu, Saskatchewan Provincial Highway Primary Weight Review (TAC, 2007): https://www.tac-atc.ca/wp-content/uploads/liu.pdf (text extracted locally) | 28 / 48 / 24% single-unit / single-trailer / multi-trailer |
| K1 | Tremcar TC-406 petroleum tanker, Remorques Labelle dealer page | 4 axles, 57,000 L, six compartments, elliptical oval aluminum shell, ladder at the front, aluminum cabinet, white mud guards |
| K2 | MAC LTT DOT-406 petroleum trailer spec sheet (hosted at utilityne.com/images/pdf/ltt406.pdf) | 45 ft double-tapered shell, 9,500 gal, 49 in axle spacing, 71 1/2 in track, 24.5 x 8.25 Alcoa wheels |
| F1 | Freightliner M2 106 specifications page | BBC 106 in day cab, 132 in extended, 154 in crew (nothing else) |
| L8, L11 | lane 8 and lane 11 of this repo | MOU limits, TC lamp rules, tire sizes, kit rows |

SNIPPET only (search summaries; the page itself was blocked, empty or 403): Lode King 2027 HGF28-3L / HGF30-2P
(28 ft 6 in lead, 30 ft pup, 102 in wide, 82 or 84 in sidewall, 30 in kingpin lead, 18 in pup, Intraax air ride,
two-speed landing gear, four hoppers on ag units); Wilson Super-B (27 ft 6 in lead, 31 ft rear, 61 in tridem spread,
84 in sides, polished stainless corners); Timpte (28 ft 6 in lead, pup 28.5 or 30 ft); Berg (28 ft tridem lead, 30 ft
tandem pup, 50 in spacing); Wilson Silverstar (46 to 57 ft, 102 in wide, 13 ft 6 in tall, kingpin 30 in, eight
8.25 x 24.5 wheels, 0.08 in aluminum sides on 21 in posts; PSDCL 402P: 10 ft nose, 26 ft belly, 16 ft 6 in rear,
10 ft 6 in spread axles, three decks, 59 in below the "jail" and 54 in in it); Merritt AgProud article (drop-center
pot, floating cap deck, folding ramps); International 4900 grain truck dealer listings (20 ft by 8 ft steel box, 60
to 72 in sides, twin-cylinder hoist, roll tarp, wheelbase 221, 223, 226 in, DT466, Saskatchewan and Manitoba
units); Kenworth T370 and T480 grain trucks (20 ft CIM or KANN body); Heil, Polar, LBT, Tremcar 9,200 to 9,500 gal
DOT-406 listings (43 to 44 ft, 96 in wide); Cryopeak, Trimac, Westank B-train news items.

Blocked, so not used: wilsontrailer.com (Cloudflare 403, including both brochures), truckpaper and tractorhouse
listings (403), mylittlesalesman (403), rbauction (403), kenworth.com (403), agriculture-xprt (403), scribd (empty
body), rodoc (404), Alberta `tr-lhp-8-axle-b-train.pdf` (404).

## 1. Super B hopper train (Lode King, Doepker, Wilson, Platinum, Timpte)

### 1.1 What the numbers say

| Item | Value | Label |
|---|---|---|
| Lead box length | 27 ft 10 in = 8.48 m (Doepker), 28 ft 6 in = 8.69 m (Lode King, Timpte), 27 ft 6 in = 8.38 m (Wilson), 28 ft = 8.53 m (Berg) | OPENED (D1); SNIPPET (others) |
| Pup box length | 30 ft = 9.14 m (Doepker, Lode King, Berg), 29 ft 6 in (Platinum, Doepker older), 31 ft (Wilson) | OPENED (D1); SNIPPET |
| Pair overall length | 62 ft 1 1/16 in = 18.92 m (Doepker); "62 ft" (Platinum) | OPENED (D1, D3) |
| Width / track | 102 in = 2.59 m overall; track (dual center to dual center) 77.5 in = 1.97 m, so outer tires span 1.97 + 0.62 = 2.59 m | OPENED (D1, D3); the reading of track is DERIVED |
| Axle spread | lead tridem 60 in = 1.524 m (Wilson 61 in); pup tandem 49 in = 1.245 m (Berg 50 in) | OPENED (D1) |
| Kingpin settings | lead 30 in = 0.762 m (Doepker; Lode King 24 or 30 in; Platinum 18 to 24 in); pup 18 in = 0.457 m | OPENED (D1, D2, D3) |
| Wheelbase (kingpin to the turn center of the axle group) | lead 8,890 mm; pup 7,400 mm; sum 16.29 m against the 17 m cap | OPENED (D2); cap OPENED (L8, A1) |
| Wall heights | Doepker Classic steel 72 in wall, 79 in overall wall, 136 in (3.45 m) to the top of the tarp hood; optional 76 in, 83 in, 140 in (3.56 m). Doepker Legacy aluminum and Platinum 82 in wall, 144 in (3.66 m) to the hood. Lode King 82 or 84 in | OPENED (D1, D2, D3); SNIPPET (Lode King) |
| Hopper clearance | 22 in = 0.56 m on 22.5 in tires | OPENED (D1, D2) |
| Hoppers | two per trailer, four per set; 10 gauge aluminum (Legacy) or 14 gauge steel (Classic), "double hopper bands"; capacities 693 bu front + 481 bu rear (lead), 745 + 518 (pup): the front hopper is 59% of each trailer | OPENED (D1, D2) |
| Chutes | rack-and-pinion gates, openings 16 x 24 in (Doepker), 24 x 24 in standard on the driver side, up to 30 x 40 in (Platinum); self-cleaning lids; hand cranks on both sides | OPENED |
| Walls | aluminum full-length inside skins; Classic steel panels with 4 in vertical corrugations; Legacy aluminum with vertical posts (visible ribs) | OPENED (D1, D2) |
| Tarp | Michel side-rolling (Select or Maximizer), welded aluminum hood along the top, reinforced arches, quick-release stops; black canvas on Platinum; electric opener optional; "choice of color" | OPENED (D1, D2, D3) |
| Access | aluminum catwalks and ladders outside, interior ladders, a 3-tier pedestal step | OPENED (D1, D2) |
| Wheels and tires | 22.5 in or 24.5 in rims, Michelin; Platinum: 11R22.5 Hankook on polished aluminum 8.25 R22.5; steel or aluminum options | OPENED (D1, D3) |
| Fenders, flaps | stainless steel fenders (Legacy) or aluminum checkerplate flat fenders at the back of each trailer, stoneguards at the lead's front, full-width mud flaps at the landing gear and behind the back hoppers, rear impact guard, tow hooks at the back of the pup | OPENED (D1, D2) |
| Landing gear | Jost Magnum 2-speed, sealed | OPENED (D1) |
| Lamps | Trucklite LED to CMVSS with side signals; reflective tape | OPENED (D1) |
| Finish | Classic steel: shot blast, pure zinc, PPG urethane in all colors (white, red, blue, green, black are the field colors, UNVERIFIED); Legacy aluminum: mill finish with a painted frame; the listing in D2 says "exterior white" | OPENED (D1, D2); colors UNVERIFIED |
| Tare / capacity | pair tare about 8,890 kg (Legacy) to 9,350 kg (Classic, 20,600 lb); capacity 2,437 bu = 85.9 m3 | OPENED |

### 1.2 Hitch geometry (DERIVED; this replaces `HOPPER` in `kits.js`)

Inputs, all OPENED: lead box 8.48 m, lead kingpin 0.762 m, lead wheelbase 8.89 m, tridem spread 1.524 m, pair overall
18.92 m, pup 9.144 m, pup kingpin 0.457 m, pup wheelbase 7.40 m, tandem spacing 1.245 m.

| Item | Value, meters from the lead's nose unless noted |
|---|---|
| Lead box (hoppers, tarp) | 0.00 to 8.48 |
| Lead tridem turn center | 0.762 + 8.89 = 9.652 |
| Lead axles (1.524 spacing) | 8.128, 9.652, 11.176 |
| Lead fifth wheel | pup nose + 0.457; pup nose = 18.92 - 9.144 = 9.78, so **10.24** (0.59 m behind the tridem center, inside the axle spread; legal: Alberta and the MOU allow it anywhere up to 0.3 m behind the last axle, and a B-train puts the pup's pin load on the tridem on purpose) |
| Lead frame end | about 11.7 (last axle 11.18 + 0.5 for the bumper, flaps and guard; UNVERIFIED) |
| Pup nose | 9.78, i.e. **1.30 m behind the lead's box end** and about 1.9 m ahead of the lead's frame end |
| Pup box | 9.78 to 18.92 from the lead nose |
| Pup tandem turn center | 0.457 + 7.40 = 7.857 from the pup nose; axles at **7.235 and 8.480** (rear overhang 0.66 m) |

Checks that make the layout believable (they are not inputs): (1) wheelbases sum to 16.29 m, under the 17 m cap;
(2) last lead axle to first pup axle is 5.84 m, over the Alberta 5.0 to 5.5 m minimum; (3) rear overhang 0.66 m is
far under 35% of the wheelbase; (4) with the tractor at wheelbase 6.0 m and kingpin 7.0 m behind the bumper, the
first lead axle sits 6.6 m behind the tractor's last drive axle (7.8 m from the bumper), over 5.5 m; (5) rig length
7.0 - 0.76 + 18.92 = 25.2 m, under 27.5. The 1.30 m gap between the two boxes is where the fifth wheel, its deck and
the catwalk show from the side. The pup nose hangs over the lead's last two axles: its front hopper bottom sits at
1.57 m, above the tire tops (1.05 m).

Code consequence: in `cars.js` the nose of the next trailer is `HOPPER.fifth - PIN[next]` from the lead's nose, so the
edit is data only: `HOPPER = { fifth: 10.24, pin: 0.457, leadAxles: [8.13, 9.65, 11.18], pupAxles: [7.24, 8.48] }`,
`PIN[hopper] = 0.762` (already there), lead body `L` = 11.7 with the box ending at 8.48, pup `L` = 9.14. The lead's
frame then overlaps the pup by 1.9 m, which is correct; check `chainLen` sums hitch offsets and not lengths.

Wheels: radius 0.527 m for 11R22.5 (OD 1.054, OPENED lane 8), 0.55 m for 24.5 in rims (UNVERIFIED OD about 1.1 m).
Tires: lead 12, pup 8, tractor 10, total 30 (OPENED arithmetic, lane 8). Dual center spacing 0.33 m, tire section
0.285 m. The 9-axle tridem-pup variant (SNIPPET, 34 tires) is skipped: Doepker sells a tandem pup.

### 1.3 Side profile, lead trailer `[d, y]`, Legacy aluminum (3.66 m to the hood), d from the lead's nose

Heights OPENED from D1 and D2 (wall bottom = hood top - overall wall: 144 - 82 = 62 in = 1.575 m; the Classic steel
unit is 136 - 79 = 57 in = 1.45 m with a hood at 3.45 m). Hopper shapes UNVERIFIED (see 1.5).

Box outline (clockwise from the front bottom):

| d | y | Point | Label |
|---|---|---|---|
| 0.00 | 1.58 | front wall bottom (wall bottom edge) | OPENED height |
| 0.00 | 3.48 | front wall top; the wall is vertical, a flat face with a ladder | DERIVED (3.66 - 0.18 hood) |
| 0.12 | 3.60 | front hood corner, 0.15 m radius | UNVERIFIED |
| 0.35 | 3.66 | tarp hood top | OPENED |
| 8.13 | 3.66 | tarp hood top, flat | OPENED |
| 8.36 | 3.60 | rear hood corner | UNVERIFIED |
| 8.48 | 3.48 | rear wall top | OPENED length |
| 8.48 | 1.58 | rear wall bottom | |

The hood is 0.18 m above the wall top (Classic: 79 - 72 = 7 in), a half-round welded aluminum roof on arches, black
tarp rolled at the front or beside the wall on a crank.

Wall bottom line, straight at y 1.58 from d 0 to 8.48 (the slope sheets start here). Hopper V silhouette below it
(UNVERIFIED shape, sized from the bushel split and the 0.56 m gate clearance):

| Hopper | Top edge d | Gate flat d, y | Slope |
|---|---|---|---|
| front (693 bu, 59%) | 0.12 to 4.95 | 2.04 to 3.03, y 0.58 | about 27 deg (run 1.92, drop 1.0) |
| rear (481 bu, 41%) | 4.95 to 8.36 | 5.95 to 7.36, y 0.58 | about 39 deg (run 1.2, drop 1.0) |

The chute housing (a dark box 0.3 wide, 0.12 tall) hangs under each gate flat, and the crank and lid sit on the
driver side at the gate's rear edge.

Lead frame and rear deck: main beams as a dark band y 1.00 to 1.30 under the hoppers from d 0 to 11.7; kingpin plate
y 1.30 at d 0.76 (UNVERIFIED height; a van's is 1.18); landing gear legs at d 1.05 to 1.5 down to y 0.27 (UNVERIFIED
position; the kit has d 1.05); fifth wheel plate top y 1.30 at d 10.24 (UNVERIFIED height) under the pup's nose;
fenders: stoneguard flaps behind the nose, flat checkerplate fenders at d 8.0 to 11.5, y 1.08 over the tridem; mud
flaps full width at d 11.5 (hang to y 0.25).

Tridem: wheels at d 8.13, 9.65, 11.18, radius 0.527, y center 0.527; dark gaps of 0.97 m between tires (1.524 less
the OD 1.05) are the reading from the side.

### 1.4 Side profile, pup `[d, y]`, d from the pup's nose

| d | y | Point |
|---|---|---|
| 0.00 | 1.58 | front wall bottom |
| 0.00 | 3.48 | front wall top, vertical, ladder and catwalk bracket on the driver (left) front corner (UNVERIFIED side) |
| 0.35 to 8.79 | 3.66 | tarp hood, same as the lead |
| 9.14 | 3.48 / 1.58 | rear wall top and bottom |

Hoppers: front (745 bu, 59%) top edge 0.12 to 5.35, gate flat 2.2 to 3.3, rear (518 bu) top edge 5.35 to 9.02, gate
flat 7.4 to 8.3 (the gate must sit between the axles at 7.235 and 8.480: an axle beam tops out near y 0.6 and the
gate bottom is 0.56, so a gate over an axle line would hit it), UNVERIFIED. Pup nose frame: kingpin at d 0.457, plate
y 1.35.

Rear: impact guard bar y 0.50 to 0.56 spanning 2.4 m (OPENED rule, lane 8), red and white tape on it, tail
clusters y 1.40 (the kit), mud flaps full width behind the tandem at d 9.0 and y 0.25 to 0.85, tow hooks.

### 1.5 Lamp layout (Transport Canada, from lane 8; kit lamps in parentheses)

| Lamp | Lead | Pup |
|---|---|---|
| Front clearance, 2 amber at the top corners | yes, y 3.48, x +-1.215 at d 0 (kit has them at 3.25: raise 0.2) | none (hidden behind the lead) |
| Rear 3 red ID, 150 to 300 mm apart, centered at the top | on the lead's rear wall at d 8.48, y 3.40 (hidden by the pup from behind but visible from the side gap: UNVERIFIED that they are fitted; Doepker only says CMVSS) | **yes**, y 3.40 at d 9.14 (kit y 3.25) |
| Rear 2 red clearance at the top corners | same as above | yes, x +-1.215 |
| Tail, stop, turn clusters | at the lead's frame end (d 11.7, y 1.0) | two clusters y 1.40, x +-0.95 |
| Side markers, amber front and intermediate, red rear | amber at d 0.35 and at d 5.8 (>= 9.1 m long: the intermediate rule applies to the 11.7 m lead frame), red at d 11.4; y 1.40 to 1.53 on the wall bottom band | amber at d 0.35 and 4.6, red at d 8.8 |
| Tape | red/white on the rear impact guard; sides: at least 50% of the length between 0.375 and 1.525 m, which on a hopper is the bottom band y 1.40 to 1.53 | same |

### 1.6 What sells it at 100 to 500 m

- **Silver, bright, and short.** Two short boxes of 8.5 and 9.1 m with a 1.3 m gap, against the van's single 16 m
  slab; the roll tarp hood a flat 3.66 m, 0.45 m under a van and level with the tractor's roof fairing.
- **A dark scalloped belly:** four V-shaped hoppers with chute housings under a bright wall, sitting at 0.58 m,
  lower than a van's 1.2 m skirt line; the horizon shows through between the hoppers.
- **Two wheel clusters of three and one of two:** tridem 3.05 m wide (a long dark block), the pup tandem 1.2 m, with
  a 5.8 m open span between them.
- **Polished surfaces:** vertical post ribs on Legacy, 4 in corrugations on Classic; aluminum catwalks; the tarp as
  a black or blue stripe along the top.
- **Colors:** Legacy aluminum and Platinum are mill silver; Classic steel is painted (white, galvanized gray, red,
  blue, green, UNVERIFIED mix). Tractor in front is a day cab or short sleeper (wheelbase at most 6.2 m).

## 2. Tandem straight grain truck

Almost nothing here is sourced from a spec sheet: it comes from dealer listings (SNIPPET) and from the one OPENED
cab number we have (Freightliner M2 106 BBC 106 in = 2.69 m, F1). Shapes are UNVERIFIED; treat the dimensions as a
box-and-cab composition until a photo or body-builder book replaces them.

### 2.1 Table (meters from the bumper, y above the road)

| Item | Value | Label |
|---|---|---|
| Chassis families seen as grain trucks | International 4900 (1990s, the classic), 4400, 9200, 7600; Freightliner FL / Business Class M2 106; Kenworth T370, T480, T800; Peterbilt 337, 348, 365, 367; Mack | SNIPPET |
| Cab | conventional day cab, BBC 2.69 m (M2 106 day cab, OPENED); width about 2.2 m; roof about 2.8 to 2.9 m (Peterbilt 365/367: 81.5 in over the frame bottom 0.79 m = 2.86 m, OPENED P1); short hood sloping 1.55 to 1.70 m | roof OPENED (365/367); width UNVERIFIED |
| Overall length | about 9.1 to 9.4 m (a 20 ft body; 22 ft 9.7 m, 24 ft 10.3 m exist); legal single unit up to 12.5 m | DERIVED; legal limit OPENED (L8) |
| Wheelbase | 221, 223, 226 in = 5.61, 5.66, 5.74 m to the tandem center, for the 20 ft body (International 4900 listings) | SNIPPET |
| Front axle from the bumper | about 1.05 m | UNVERIFIED |
| Drive tandem | center at 1.05 + 5.65 = 6.70, spacing 1.37 m (54 in; legal 1.2 to 1.85) so axles at 6.02 and 7.39; a lift or tag axle on some trucks (tri-drive units sit 1.37 m back again) | DERIVED; spacing UNVERIFIED |
| Frame | bottom 0.79, top 1.06 (as the Peterbilt body builder numbers) | MEASURED (lane 11) |
| Body | steel or aluminum grain box: 20 ft (6.1 m) x 8 ft inside (2.44 m) x 60 to 72 in sides ("20 ft x 8 ft x 60 in" on an International 4900, "20 FT ALL ALUM, 102 IN WIDE, 72 IN HIGH" on another, "22 ft with 72 in sides", "24 ft aluminum with 6 ft sides"); outside width 2.59 m; box starts 0.2 to 0.3 m behind the cab | SNIPPET |
| Floor height | about 1.35 m (frame top 1.06 + the hoist subframe 0.25 + floor); box top rim at 1.35 + 1.6 to 1.83 = 2.95 to 3.20 m; roll tarp bar and housing +0.15 to 0.2 so the top is 3.15 to 3.4 m | UNVERIFIED |
| Hoist | single telescopic cylinder under the front (a vertical hump ahead of the box at the headboard), rear hinge at the tailgate; the tailgate is a three-piece end gate; the box floor is a ribbed sheet | SNIPPET |
| Tarp | Agri-Cover style roll tarp: a rolled bar and a crank at the front, black, blue or gray; manual or electric | SNIPPET |
| Tires | 11R22.5 or 11R24.5, wheel radius 0.527 to 0.55; singles in front, duals on the drive axles: 2 + 8 = 10 (12 with a tag) | UNVERIFIED |
| Colors | cab white, red, blue or green, often faded; box galvanized or black or painted to the cab; many trucks 20 to 40 years old | UNVERIFIED |

### 2.2 Side profile `[d, y]` (d from the bumper)

Cab (sloped short hood, UNVERIFIED shape, heights anchored to the 365/367 roof 2.86 m): bumper (0.00, 0.55) to
(0.00, 0.85); hood and grille face (0.10, 0.95) (0.10, 1.50) (0.30, 1.62) (1.00, 1.70) (1.30, 1.72) cowl; windshield
(1.35, 1.75) (1.78, 2.80) (about 25 degrees from vertical); roof (1.85, 2.86) (2.55, 2.86) (2.69, 2.80) back of cab
(2.69, 2.80) down to the frame top (2.69, 1.06).

Box (d from the front of the box at 2.95): front wall / headboard (2.95, 1.35) up to (2.95, 3.15) with the hoist hump
at (2.80, 1.35 to 1.9); rim line y 3.00 from d 2.95 to 9.05 (rim at 3.00 for 66 in sides, 3.20 for 72 in); tarp bar
at +0.15 above the rim; tailgate (9.05, 1.35) to (9.05, 3.00); under the box the frame and the hoist subframe
(1.06 to 1.35) with the spring hangers.

Wheels: front axle at d 1.05, drive axles at 6.02 and 7.39, rear overhang from the last axle 1.66 to the box end
(9.05); fenders: flat half-round over the drives, mud flaps behind the rear axle at d 7.75.

### 2.3 Lamps (TC, trucks and trailers; layout UNVERIFIED because box and cab are different widths)

Cab: three amber ID lamps 150 to 300 mm apart on the cab roof or visor, two amber clearance lamps at the cab's
widest points (or on the box's front corners, y 3.0 to 3.15, x +-1.25, when the box is wider than the cab); headlamps
y 0.9 to 1.1 (TC trucks page range 0.56 to 1.37). Box: two red clearance lamps and three red ID lamps at the rear top
(tailgate top, y 2.95), tail clusters on the frame rear (y 1.0 to 1.2); amber side markers front and intermediate
(the truck is longer than 9.1 m), red rear; tape: 50% of the length between 0.375 and 1.525 m, which here is the frame
and the box underside band (y 1.0 to 1.5).

### 2.4 What sells it at 100 to 500 m

- **A tall boxy rear above a small cab:** the box rim is 0.2 to 0.4 m above the cab roof, a profile no tractor has.
- **A tarp bar along the top and the headboard hump;** a short cab; a tailgate that sags; dust-colored lower box.
- **Dual drive wheels and a short length:** 9 m long, 3.3 m high, nothing behind the axles; the road shows between
  the cab and the box at the hoist.
- **Seasonal:** harvest (Sept and Oct) and grid roads. We recommend 2% of Highway 1 trucks in July.

## 3. Long-hood conventional tractor (Kenworth W900L, Peterbilt 389)

### 3.1 Peterbilt 389-131, measured from the OPENED drawing (P1, fig 3-5)

Method: the page was rendered at 300 dpi; the figure is isotropic (6.216 px/in horizontally and vertically, the 131.6
in BBC and the 116.7 in mirror dimension agree within 0.3%). Ground is the tire bottom (the steer tire spans 1.08
m OD, so z 0 is exact); the frame bottom comes out at 0.77 m from the printed 79.4 in cab roof height. Error plus or
minus 0.03 m on the silhouette, plus or minus 0.05 m on part positions.

| Item | Value | Label |
|---|---|---|
| BBC | 131.6 in = 3.343 m | OPENED |
| Bumper to front axle (BFA) | 31.0 in = 0.787 m | OPENED |
| Front axle to back of cab (BOC) | 100.6 in = 2.555 m | OPENED |
| Front of frame to front axle | 19.6 in = 0.50 m | OPENED |
| Width over fenders / over mirrors | 94.8 in = 2.408 m / 116.7 in = 2.964 m | OPENED |
| Cab width | 2.03 m (1.9 m cab family; lane 11 has 2.02 to 2.04) | MEASURED / OPENED |
| Cab roof, standard cab, above the frame bottom | 79.4 in = 2.017 m (389-123: 81.5 in = 2.07 m; extended day cab +5.8 in); above the road 2.81 to 2.86 m | OPENED; MEASURED 2.85 |
| Cab floor above the frame bottom | 15.9 in = 0.404 m, so z about 1.19 | OPENED |
| Door | 51.2 in tall x 34.2 in wide; windshield rake 15 degrees from vertical; roof crown 7.3 in | OPENED (fig 3-20) |
| Hood | length 1.88 m (d 0.05 to 1.93), top flat at z 2.04 to 2.07 (rises 0.03 m end to end), a dark painted band along its upper edge | MEASURED |
| Grille | upright shell 1.25 m wide, from z 0.91 to 2.04 (1.15 m tall), vertical bars, near-vertical rake | MEASURED |
| Bumper | chrome, 0.34 m tall (13 in), z 0.55 to 0.89, 2.41 m wide, d 0.00 to 0.12; the grille face is 0.08 m back | MEASURED |
| Headlamps | rounded rectangles on the grille corners, lateral +-0.96 m, center z 1.26 (TC range 0.56 to 1.37) | MEASURED |
| Front tire / fender | 1.08 m OD at d 0.787; fender arch top z 1.35, the long sweeping fender runs to d 2.0 and curls down beside the step | MEASURED |
| Roof lamps | five on the visor: three ID at x -0.225, 0, +0.225 (150 to 300 mm rule satisfied) and two at +-0.71, z about 2.95 | MEASURED (front view) |
| Visor | wide sun visor, tip at d 1.92, z 2.70, 0.2 m deep; two chrome air horns above the roof at d 2.3 to 3.0, z to 3.0 | MEASURED |
| Door mirrors | heads at lateral 1.48 on tubular arms, z 2.13 to 2.64, 0.17 wide | MEASURED |
| Stacks | chrome 5 in (0.13 m) stack, 0.20 m with heat shield, one or two, at lateral +-1.10 behind the cab, at d 3.25; day-cab top at z 3.13 (0.27 above the roof); on a sleeper the tops reach 3.5 to 3.9 m (UNVERIFIED); standpipe bottom 67.2 in = 1.71 m above the frame bottom (SOC) | MEASURED; table 3-22 OPENED |
| DPF/SCR canister | on side-of-cab exhaust: a chrome cylinder about 0.33 m dia x 0.85 m, d 1.92 to 2.28, z 1.2 to 2.05, at the cab's front corner (the render shows it) | MEASURED |
| Fuel tanks | 20, 23, 26 in dia, bottoms 12.4, 15.2, 18.0 in under the frame (z 0.47, 0.40, 0.33), chrome or polished, under the cab doors | OPENED (lane 11 section 4) |
| Sleeper options | 44 in (roof 81.7 in over the frame, 2.075 m), 58 low 83.5 (2.12), 58 high 99.3 (2.52), 72 low 83.3 (2.12), 72 high 99.4 (2.53), 78 in 101.6 (2.58); lengths 36, 48, 48, 63, 63, 70 in = 0.91, 1.22, 1.22, 1.60, 1.60, 1.78 m; cab to sleeper gap 2.3 in = 0.058 m | OPENED (table 3-2) |
| W900L differences | BBC 130 in (3.30 m), W990 131.5 in; sleepers 38 to 86 in; the face is a similar flat chrome grille with two vertical stack lines and a wide Kenworth visor | OPENED (lane 8); shape UNVERIFIED |

Add 0.79 m (frame bottom) to the sleeper roof rows for the road height: 72 in high-roof 3.31 m, 78 in 3.37 m, 72 in
low-roof 2.91 m (flush with the cab roof: the "flat-top" look).

### 3.2 Side profile, 389-131 day cab `[d, y]`, d from the bumper face

Top line (MEASURED from the figure, 0.05 m steps compressed):

| d | y | Point |
|---|---|---|
| 0.00 | 0.55 | bumper bottom |
| 0.00 | 0.89 | bumper top |
| 0.08 | 0.91 | grille shell bottom |
| 0.08 | 2.00 | grille shell top, upright |
| 0.14 | 2.04 | hood leading top corner |
| 0.60 | 2.05 | hood |
| 1.20 | 2.06 | hood |
| 1.88 | 2.07 | hood top at the cowl |
| 1.93 | 2.07 | windshield base |
| 2.10 | 2.70 | windshield top (15 degrees from vertical) |
| 1.92 | 2.72 | visor tip (a thin 0.2 m wedge forward of the glass) |
| 2.14 | 2.80 | roof front, rounded |
| 2.30 | 2.85 | roof |
| 3.20 | 2.86 | roof (crown 0.03 m) |
| 3.30 | 2.84 | back corner radius |
| 3.34 | 2.75 | back of cab (BBC, vertical) |
| 3.34 | 1.06 | down to the frame top |

Bottom and parts: frame bottom 0.77 to 0.79, frame top 1.06; steer wheel at d 0.787, radius 0.54, arch r 0.80 (top
z 1.35); fender trailing edge d 2.0 at z 0.60; cab floor z 1.19; step z 0.44 and 0.88 (lane 11); fuel tank cylinders
at d 2.1 to 3.3, z 0.33 to 0.99; battery box and DPF/SCR can behind the door at d 2.3 to 3.3, z 0.40 to 1.0; stack at
d 3.25, z 1.1 to 3.13; drive tandem for a Super B-legal 6.2 m wheelbase: center at 0.787 + 6.2 = 6.99, axles 6.30
and 7.68; fifth wheel at 6.85 and y 1.18 (a van's pin plate underside).

Sleeper: from d 3.40 (the 0.058 m gap), flat roof at 3.31 (72 in high) with a 0.25 m top radius, ending at d 3.40 +
1.60 = 5.00 (78 in: 3.37 at 5.18; 44 in: 2.87 at 4.31). Sleeper width 2.03 m (Unibilt, UNVERIFIED), side extenders
are not fitted on most long-hoods (UNVERIFIED), a vertical stack beside each sleeper corner. Rig check: kingpin at 6.85,
van pin 0.91 behind the trailer face, so the face sits at 5.94 m, a 0.94 m gap behind the 72 in sleeper; with a day
cab the gap grows to 2.6 m, which looks as awkward as it is.

### 3.3 Lamps

Same legal rules as the aero tractor: five amber roof lamps on the visor (three ID at 0.225 m spacing, two clearance),
headlamps at z 1.26 (+-0.96 m), fog lamps low in the bumper, amber side markers on the fenders, two pairs of 300 mm
white strips on the upper rear corners of the cab, two red/white strips at least 0.6 m long on the mud flap brackets.
Chrome bumper and stacks glint at night in headlights of cars behind.

### 3.4 Distinguishing details at 100 to 500 m

- **A long, level, boxy hood.** At 300 m (about 57 px per degree, lane 8) the hood is 1.9 m long, 3 px of daylight
  over a flat top line; the aero tractor's hood slopes, this one does not.
- **Upright grille and an upright windshield:** the cab front is a near-vertical wall; the roof is flat and the
  visor sits like a brow.
- **Chrome:** two bright stacks above the roof, chrome tanks (a bright 0.6 m disk in each tank position), chrome
  bumper, and a visor with a row of lamps.
- **No roof fairing:** a day cab has a bare flat roof, a sleeper a stepped flat-top with the gap and the stacks.
- **Where we see them:** pulling flatbeds, tankers, Super B hoppers, cattle pots and the odd van; the owner-operator
  fleet. UNVERIFIED shares below.

## 4. Fuel B-train and a single semi tanker (Tremcar, Heil, Polar, Westank, MAC)

What the sources give: the barrel is an elliptical oval of 3/16 and 1/4 in 5454-H32 aluminum, polished, with
domed flanged heads (K1); six 20 in manholes on a 57,000 L four-axle Tremcar, compartments 16,000 / 8,000 / 7,000 /
5,000 / 5,000 / 16,000 L (K1); a MAC 9,500 gal semi is 45 ft "double tapered with an 8 in slope", four
compartments, aluminum subframe, Hendrickson tandem at 49 in spacing and 71 1/2 in track on Alcoa 24.5 x 8.25 wheels
(K2); 9,200 to 9,500 gal semis are 43 to 44 ft long and 96 in wide (SNIPPET). Cabinet at the rear, flat aluminum
fenders with white mud guards, aluminum bumper, a ladder at the front, a lanyard fall-arrest rail on top, Grote
Super Nova LED lamps (K1). Nothing printed gives the B-train's own lengths, heights or axle positions.

### 4.1 B-train tanker geometry (DERIVED from the Super B legal envelope; UNVERIFIED as a real tanker)

The same legal limits apply: tridem lead, tandem pup, wheelbases to 12.5 m each and 17 m together (L8, A1).
Capacity check: oval 2.44 m wide x 1.85 m tall = 3.54 m2, 57 kL / 3.54 = 16.1 m of barrel in total; so a lead barrel
about 8.4 m and a pup barrel about 7.8 m fit the 57,000 L figure (the lead takes the tridem and the deck for the pup's
fifth wheel, like the hopper).

| Item | Lead | Pup |
|---|---|---|
| Barrel | d 0.55 to 8.95 (8.4 m) | d 0.70 to 8.50 (7.8 m) |
| Trailer length | about 11.7 m (frame, deck, bumper) | about 9.2 m |
| Kingpin from the nose | 0.76 (same as the hopper) | 0.46 |
| Axles (from the nose) | tridem at 8.13, 9.65, 11.18, spacing 1.52 | tandem at 7.24, 8.48, spacing 1.245 |
| Fifth wheel / pup nose | 10.24 / pup nose 1.90 m behind | |
| Tank bottom / top | y 1.00 / 2.95 (UNVERIFIED; 1.0 m frame, 1.85 m tall shell) | same |
| With the rail and manways | y 3.25 | |
| Width | shell 2.44 m, fenders and cabinets to 2.55 m | |
| Wheels | 24.5 in rims, radius 0.55; the track 1.97 (Canadian) | |

Side profile of the lead barrel `[d, y]`: nose bulkhead rounded: (0.55, 1.55) (0.65, 1.20) (0.70, 1.00) bottom (7.5,
0.98) with the sump slope up 0.1 at both ends; top (0.60, 2.30) (0.80, 2.80) (1.5, 2.95) (8.0, 2.95) (8.80, 2.70)
(8.95, 2.00). The shell reads as a long low capsule with an 8 in step along the lower line (K2, "double tapered").
Details: rollover rail along the top, six manway covers (0.5 m dia) every 1.3 m, a rear cabinet (three aluminum doors,
0.5 m deep) at the pup's rear (d 8.5 to 9.2), ladder at the lead's front left, bumper at the rear, polished heads
and shell, black painted frame, white mud guards, a colored stripe or logos (Co-op red/blue, Husky, Parkland,
Petro-Canada: UNVERIFIED liveries).

### 4.2 Single semi tanker (a 9,500 gal on a 43 to 45 ft frame)

| Item | Value | Label |
|---|---|---|
| Length / width | 13.1 to 13.7 m overall, 2.44 m shell, 2.55 m with fittings | SNIPPET; OPENED (K2) |
| Axles | tandem, spacing 1.245 m (49 in), track 1.816 (71.5 in); wheels 24.5 x 8.25 | OPENED (K2) |
| Axle position | center about 2.8 to 3.4 m from the rear (the 12.5 m wheelbase cap) | DERIVED |
| Shell | oval, tank top about 3.0 m, polished; four or five compartments | UNVERIFIED height |
| Pulled by | day cab or short sleeper aero tractor, often a 579 or a long-hood | UNVERIFIED |

### 4.3 Lamps

Rear: three red ID lamps on the rear of the barrel or the cabinet top (y 2.9), two red clearance lamps at the top
corners of the shell, tail clusters on the bumper (y 1.0), red/white tape on the bumper and a stripe along the tank;
sides: amber at the front and the intermediate, red at the rear on the subframe at y 0.9 to 1.5 (the shell is above
1.0 m, so markers sit on the subframe and the cabinet), full-length tape. On a polished barrel the lamps and the
tape are the only dark or red marks.

### 4.4 At 100 to 500 m

A low bright cylinder, 1.0 m under a van's roof, with a long unbroken top line and a black frame under it; no gap
between tires and tank that shows sky (the tank hides the underside); white mud guards flash behind the tires; on a
B-train two capsules of 8.4 and 7.8 m with a short gap of black frame and a rail.

## 5. Livestock pot (Wilson Silverstar, Merritt, Barrett)

All dimensions are SNIPPET from Wilson 2025 and 2020 dealer listings plus Wilson's published ranges; shape UNVERIFIED.

| Item | Value | Label |
|---|---|---|
| Length / width / height | 53 ft = 16.15 m (Wilson 46 to 57 ft), 102 in = 2.59 m, 13 ft 6 in = 4.11 m | SNIPPET |
| Kingpin | 30 in (0.76 m) standard, 27 in on one 2025 unit | SNIPPET |
| Sections (PSDCL 402P) | nose 10 ft (3.05 m), belly 26 ft (7.92 m), rear 16 ft 6 in (5.03 m): sum 16.0 m | SNIPPET |
| Axles | two axles on a "10-6" spread = 10 ft 6 in (3.20 m) between axle centers; eight 8.25 x 24.5 wheels, radius about 0.55 m | SNIPPET |
| Axle placement | wheelbase capped at 12.5 m, so the group center sits at 0.76 + 12.5 = 13.26 m from the nose: axles at **11.66 and 14.86 m**, rear overhang 1.29 m | DERIVED |
| Decks | three: nose "cap deck" (the jail, upper deck of the nose, adjustable height, 54 in), bottom deck, a floating middle deck; headroom 54 to 59 in | SNIPPET |
| Skin | 0.08 in aluminum, formed posts every 21 in, horizontal slots (vent slits) between rails; a Merritt manager calls the modern pot "drop center" | SNIPPET |
| Colors | polished or brushed aluminum (Wilson, Merritt, Barrett), some painted white or a dark red/blue | UNVERIFIED |

Side profile `[d, y]`, outer silhouette: top flat at y 4.11 from d 0.15 to 15.9 (nose roof slightly lower
over the cab, UNVERIFIED, 4.0); nose front wall vertical (0.00, 1.30) to (0.00, 3.95), 0.15 m radius; rear
(16.15, 1.20) to (16.15, 4.00) with the ramp gate. Underside: nose floor y 1.30 from d 0 to 3.05; belly drop to
y 0.45 over 0.5 m (a slope from (3.05, 1.30) to (3.55, 0.45)); belly floor y 0.45 from d 3.55 to 10.45; rise to y
1.25 over 0.5 m ((10.45, 0.45) to (10.95, 1.25)); rear floor y 1.25 from d 10.95 to 16.15. Front landing gear legs
at d 2.0 and 3.0. The pot's belly is the unique mark: the lower 0.85 m of the middle 7 m hangs far below the nose
and rear floors, a dark gap there for the nose and the rear only.

Wheels: radius 0.55; no skirts. Rear impact guard at the tail, mud flaps behind the axles; the rear overhang is 1.29 m.

Lamps: the van's: amber front clearance at the nose top (y 3.95), amber side markers front, intermediate (every 9 m
or more), red rear; three red ID and two red clearance at the rear top; tail clusters at y 1.0; tape along the lower
rail; amber lamps may sit on the slatted rails, and the slats are open, so lamps mount on solid rails.

Reads at 100 to 500 m: a van-high box (4.11 m) with horizontal dark slits and a pale animal-dust tint, a bright
aluminum nose, and a low belly bulge. Slits 0.05 m tall at 0.12 m pitch are 2 px at 300 m: a banded shader texture,
not geometry. About 1.5 to 2 of 100 trucks (the survey counts "other" at about 3 to 6%, which contains livestock).

## 6. Transport Canada lamp rules, one table for all these bodies

From lane 8 (OPENED, Transport Canada trucks and trailers pages); sizes in the kit are lane 8's.

| Rule | Value | Applies to |
|---|---|---|
| Front ID lamps | 3 amber, 150 to 300 mm apart, centered at the top of the cab front | tractors, straight trucks |
| Front clearance lamps | 2 amber at the widest points, as high as practical | tractors and every trailer 2.03 m or wider |
| Rear ID lamps | 3 red, 150 to 300 mm apart, centered at the top rear | trailers, straight trucks |
| Rear clearance lamps | 2 red at the top rear corners | all |
| Side markers | amber at the front, red at the rear, at least 0.38 m high, one pair each | all |
| Intermediate side markers | amber, at mid-length | any vehicle 9.1 m or longer (lead hopper frame, pup, straight truck, tanker, pot) |
| Tape | red/white (or white or yellow) between 0.375 and 1.525 m on the sides, at least 50% of the length, full width at the rear bumper, 300 mm white strips on the upper rear corners | trailers 2.03 m or wider and 4,536 kg or more |
| Headlamps | y 0.56 to 1.37, DRL | tractors, trucks |
| Rear impact guard | bar bottom no more than 0.56 m above the road | trailers and trucks over 4,536 kg |

## 7. Shares: how common is each on Highway 1 in July

### 7.1 What we found (OPENED)

Maranchuk 2016 (M1): the only body-type count of Highway 1 traffic we could find. Videographed and hand-counted
articulated trucks (FHWA classes 9 to 13), so no straight trucks and no livestock column in the published figures
(the six body types listed add to 97%).

| Site | Date, n | 3-S2 | 3-S3 | 3-S2-4 Turnpike | 3-S3-S2 (8-axle B) | Van or reefer | Flat deck | Hopper | Tanker | Dump | Container |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Headingley, Highway 1, 7.5 km west of Winnipeg | Aug 14 to 16, 2013; 2,265 | 48% | 21% | 13% | 12% | 63% | 16% | 5% | 5% | 3% | 2% |
| West Hawk, Highway 1 at the Ontario line | Jul 11 and 12, 2013; 1,177 | 64% | 25% | 0 (no LCVs) | 8% | 64% | 25% | 1% | 5% | 2% | 0 |
| Emerson, Highway 75 to the US | Aug 12 to 14, 2013; 1,157 | 81% | 10% | few | 1% | 55% | 16% | 19% | 5% | 0 | 1% |
| All four sites together (incl. PTH 190) | about 6,500 | 59% | 19% | 8% | 7% | 63% | 16% | 6% | 4% | 6% | 2% |

Body split inside the 8-axle B-train: Headingley flat deck 30%, hopper 30%, tanker 23%; West Hawk flat deck 61%,
tanker 32%, hopper 6%; Emerson hopper 82% (14 of 17). Inside 3-S2: vans or reefers 78% (Headingley), 83% (West Hawk),
61% (Emerson). Inside 3-S3: vans 39% and flat decks 30% (Headingley), flat 47% and vans 37% (West Hawk), hoppers 53%
(Emerson).

Reading the table: the B-train hopper at Headingley is 12% x 30% = 3.6% of articulated trucks, the B-train tanker
2.8%, the B-train flat 3.6%. Other hoppers (tri-axle semis) are 1.4%, other tankers 2.2%. At West Hawk the hopper
B-train is 0.5%. Emerson's 19% hoppers is the grain export route south. Neither TCH site is in Saskatchewan: Highway
1 west of Regina has no weigh-scale survey; grain and oil share are probably higher there.

Saskatchewan (T1): the Saskatchewan axle weight survey, averaged over primary-weight provincial highways, gives
28 / 48 / 24% single-unit / single-trailer / multi-trailer trucks. Lane 1's chart at Kirkella (Manitoba Highway 1,
4.7 km west of PTH 41) gives 4% single-unit, 48% class 9, 20% class 10, 27% class 13 + 14. The two do not conflict:
the Saskatchewan survey includes secondary corridors and short-haul grain trucks; Highway 1 is a long-haul freight
corridor.

Lane 1 class 9 = Headingley 3-S2 (48), class 10 = 3-S3 (21), class 13 + 14 (27) = Turnpike + B-train (25).

No source gives tractor type (aero versus long-hood) or any measure of livestock or straight grain trucks on Highway 1.

### 7.2 Recommended mix, per 100 trucks on Highway 1 in July (replaces lane 8's table)

Method: Headingley's articulated shares times 0.96 (straight trucks are the other 4, lane 1), then three judgment
moves: Super B hoppers up from 3.6 to 4 (Saskatchewan is grainier), livestock pulled out of the "other" bucket, and
vans and reefers split 78:22 (M1 cannot separate them; lane 8's ratio).

| Body | Lane 8 | Recommended | Why |
|---|---|---|---|
| Dry van 53 ft | 36 | 39 | M1 vans + reefers 63 and 64 at the two TCH sites |
| Reefer 53 ft | 10 | 11 | same pool |
| Turnpike double (van LCV, 3-S2-4) | 3 | **12** | M1 13 at Headingley, 0 at West Hawk; lane 1's class 13 + 14 is about half Turnpike |
| Flatbed, step deck, lowboy | 14 | 15 | M1 16 and 25; includes about 3.5 B-train flats |
| Super B hopper | 12 | **4** (range 3 to 8) | M1 3.6 at Headingley, 0.5 at West Hawk; July is off-harvest |
| Semi hopper (3-S3 tri-axle) | 0 | 1.5 | M1 hoppers 5 minus the B-train 3.6 |
| Tanker (B-train 2.7, semi 2.3) | 7 | 5 | M1 5 at both TCH sites |
| Livestock pot | 3 | 1.5 | not counted in M1 ("other" is 3 to 6%) |
| Dump | 0 | 3 | M1 3 and 2 |
| Container | 0 | 2 | M1 2 and 0 |
| Other articulated (auto hauler, wide load, logging, picker) | 0 | 2 | remainder of M1 "other" |
| Straight truck (service, dump, grain) | 4 | 4, of which straight grain truck 2 | lane 1 4%; T1's 28% is SK primary highways, not Highway 1 |
| Total | 100 | 100 | |

Lane 8's "other B-train 11" is now inside flats, tankers and Turnpike. The multi-trailer total is 12 + 4 + 3.5
(flat B) + 2.7 (tank B) = 22, against 25 measured at Headingley and 27 in lane 1.

Tractor type (no source; UNVERIFIED, tied to the trailer): vans, reefers and Turnpike pulled by aero sleepers 90%
(long-hood 3%, day cab 7%); flats 60% aero, 30% long-hood, 10% day cab; Super B hoppers and tankers 35% long-hood,
40% aero day cab, 25% short aero sleeper; livestock 40% long-hood. Weighted, the long-hood is about 10% of
tractors (range 8 to 15%), the same as lane 5. Trade press says the classic conventional is a shrinking share of
new Class 8 sales (Overdrive, CCJ, SNIPPET), but W900s and 379/389s stay in service 20 years, which is why a
prairie highway still shows them.

The two corrections that matter: Super B hoppers 12 to 4, Turnpike doubles 3 to 12.


## 8. What to build, in order

1. **Super B geometry** (data only, 15 minutes): the new `HOPPER` constants and the lead frame of 11.7 m with the box
   ending at 8.48; move the amber front clearance lamps to y 3.48 and the rear ID triplet to 3.40; keep the pup
   at 9.14 m.
2. **Hopper shape pass**: the front hopper at 59% of the length, the gate flats and chute housings, wall bottom at
   y 1.58, tarp hood at 3.66; two variants (aluminum Legacy and painted steel Classic at 3.45 m).
3. **Turnpike double and shares:** a 53 ft van plus a 28 ft pup van is the common LCV; a second van archetype is
   a bigger gain than any other new body (12% of trucks).
4. **Long-hood tractor** from section 3 (the kit already has `lathe` stacks and `sheet` cabs): new hood/grille parts,
   sleeper options 44, 72 and 78 in.
5. **Tanker** (B-train and semi), **pot**, **straight grain truck**: each a few boxes and one lathe; do them in that
   order of share (tanker 5, pot 1.5, grain truck 2 but rare in July).

## Gaps

- **Photo checks.** None of the share numbers are for Saskatchewan Highway 1; `reference/drive/` is not in the
  checkout (lane 10), so the 4 / 12 / 5 mix and the tractor split wait on Matt's photos.
- **Super B vertical details.** Hopper depth and slopes, fifth wheel height (1.30), kingpin plate height (1.30 to
  1.35), landing gear position and ladder side are UNVERIFIED. A Lode King or Doepker drawing or one side-on photo
  closes all of them. Wilson's own spec table and brochure are behind a Cloudflare 403.
- **Lead frame end** (about 11.7 m) is inferred from the last axle plus a bumper allowance.
- **Tanker and pot shapes:** no drawing found; B-train tank lengths are derived from the Super B envelope.
  Tremcar's printable sheet (a dealer "Print sheet (PDF)" link) is the next place to look.
- **Straight grain truck:** chassis, cab and box rows are dealer listings only; the CIM and KANN body drawings, a
  Kenworth T370 body builder book (kenworth.com returns 403) or the Freightliner M2 106 book would give every cab
  number.
- **Date of the survey.** M1 is August and July 2013; truck mix has moved toward more Turnpike doubles and
  B-trains since.
