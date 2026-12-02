# Freight trains on the CPKC main line across southern Saskatchewan

Scope: what runs on the former CP main line (Moose Jaw, Swift Current, Maple Creek, Medicine Hat) and what it looks like, so we can build a procedural train from code. We use colors and shapes only; no logos. Tags: OPENED = we read the page; SNIPPET = from a search-result summary only; UNVERIFIED = our own recall or inference, check before relying on it. Several railfan and trade pages returned 403, so a lot of this is SNIPPET. Metric conversions are ours.

## 1. Top findings

1. Grain is the headline traffic. CP's old grain unit train was 7,000 ft (2.13 km) and 112 hoppers; the High Efficiency Product (HEP) train is 8,500 ft (2.59 km) with at least 134 hoppers, about 15,000 t of grain versus 12,000 t. OPENED. https://www.progressiverailroading.com/RailPrime/Details/CP-continues-to-make-headway-with-longer-grain-unit-train-program--68552 and https://www.progressiverailroading.com/canadian_pacific/article/Class-I-railroads-continue-the-longer-train-trend--55035
2. CP's average train was 7,214 ft in 2017 (6,530 ft in 2013), so a 2-2.6 km train is normal and a 3 km train is the long tail. OPENED. Same Progressive Railroading article as above.
3. Freight revenue mix, CP 2016: grain about 24%, intermodal 22%, chemicals/plastics 12%, coal 10%, autos 6%, potash 6%, fertilizer/sulphur 5%, forest 5%, other 11%. Revenue share, not train share. OPENED. https://en.wikipedia.org/wiki/Canadian_Pacific_Railway
4. Traffic density: the Maple Creek Sub (Swift Current to Medicine Hat) carried about 23 trains per day and about 70 MGT, with a 55 mph (89 km/h) freight limit, in a 2017 TSB report. A railfan saw "as many as 30 CPR trains a day" at Swift Current in 2015. SNIPPET both. https://bst-tsb.gc.ca/eng/rapports-reports/rail/2017/r17c0074/r17c0074.html and https://cprailmmsub.blogspot.com/2015/07/ (the blog page was OPENED for the 30 figure).
5. The Swift Current Sub (Moose Jaw to Swift Current) is CTC with a 60 mph (97 km/h) maximum, per a railfan site. SNIPPET, low trust. https://traingeek.ca/wp/?p=757
6. Distributed power (DP) is standard for long trains. A 2021 Saskatchewan potash train ran a 1-1-1 DP layout (head, middle, tail); an Ontario grain train ran 2 head plus 1 mid-train remote. CP says DP lets it run longer trains. SNIPPET. https://tsb.gc.ca/eng/rapports-reports/rail/2021/r21s0048/r21s0048.html
7. Locomotives: GE ES44AC and AC4400CW are the mainstay (CP has 291 ES44ACs across the 8700-8960 and 9350-9379 blocks). Both are about 73 ft 2 in (22.3 m) long, about 15 ft 5 in to 15 ft 6 in (4.7 m) to cab roof, about 9 ft 11 in (3.0 m) wide, about 195 t. OPENED. https://american-rails.com/es44ac.html and https://en.wikipedia.org/wiki/GE_AC4400CW
8. CPKC livery: CP red body, white lettering on the long hood and nose, an angled yellow-and-black band at the rear, three small flags under the cab window. SNIPPET plus one OPENED description. https://railfan.com/cpkc-releases-new-paint-scheme/ and https://www.trains.com/?p=165466
9. Hopper cars come in two families: the old cylindrical government cars (59 ft, 4,550 cu ft, brown, orange, red, silver, blue by owner) and the new CP high-capacity cars (56 ft, 5,431 cu ft). OPENED for the old cars (https://tracksidetreasure.blogspot.com/2020/04/canadas-grain-fleet-covered-hoppers.html); SNIPPET for the new cars (https://www.railwayage.com/?p=29867).
10. Potash moves in gray covered hoppers (3-bay, about 4,275 cu ft) in unit trains of about 188-205 cars, often with yellow visibility stripes, mostly westbound to Vancouver. SNIPPET. https://www.canpotex.com/node/131 and https://www.up.com/news/growth/canpotex-record-potash-it-240808
11. Double-stack wells: 40, 48 or 53 ft wells, usually 3-5 articulated units; a single 53 ft well car measures 76 ft 8.75 in over couplers. SNIPPET. https://www.gbrx.com/railcars/53-all-purpose-double-stack-car/ and https://en.wikipedia.org/wiki/Well_car (OPENED).
12. We found no sourced per-subdivision breakdown by train type. The shares in section 3 are our modelling choice, anchored on the revenue mix and the 23 trains/day figure.

## 2. Details

### 2.1 Train types

Unit grain (HEP). 134 to 147 hoppers on an 8,500 ft train; older 112-118 car trains on a 7,000 ft train. OPENED. Loaded eastbound/westbound toward Vancouver (port) mostly; empties come back. Power-on loading means the locomotives stay attached. CP aims for the single largest share on the line in harvest season; we make grain the plurality year-round and give it a seasonal bump.

Intermodal. Double-stack well cars with containers, fast, short consist of power. We found no sourced length. UNVERIFIED: 8,000-10,000 ft, 1-2 head locomotives plus one mid-train or tail unit, maximum track speed. These run quickest, so they pass the others.

Mixed manifest. Boxcars, tank cars, centerbeams, gondolas, covered hoppers mixed. UNVERIFIED: 5,000-7,000 ft, varied colors; the visual noise is useful for variety.

Potash. Gray 3-bay covered hoppers, 188-205 cars, 1-1-1 DP seen in a Saskatchewan 2021 report. SNIPPET. Cars owned by Canpotex, lessors and railroads in slightly different grays; yellow stripes on some.

Crude oil and liquids. Tank unit trains exist on CP (a grain train meeting a crude train is pictured on the CPKC Wikipedia page, OPENED: https://en.wikipedia.org/wiki/Canadian_Pacific_Kansas_City). We found no volume on this subdivision. UNVERIFIED: tank car about 60-65 ft over couplers, about 15 ft tall, black or dark-gray jacketed tanks with a rounded profile.

Speed. Freight limits are 55 mph (89 km/h) on the Maple Creek Sub and 60 mph (97 km/h) on the Swift Current Sub, SNIPPET. A loaded grain train would not run flat out. UNVERIFIED: grain and potash 70-90 km/h, intermodal up to the limit, manifest 70-85 km/h. A TSB potash train was at 38.6 mph (62 km/h) when it went into emergency, SNIPPET.

Frequency. About 23 trains per day on the Maple Creek Sub, SNIPPET; up to 30 seen at Swift Current, OPENED. For the sim we treat 20-26 trains per day, both directions, as the number to hit; one train every 55-70 min in each direction on average, with bunching.

### 2.2 Locomotives

- GE ES44AC: 73 ft 2 in (22.3 m), 15 ft 5 in (4.7 m) to cab top, 9 ft 11 in (3.0 m) wide, 416,000-432,000 lb, 4,400 hp. OPENED.
- GE AC4400CW: 73 ft 2 in (22.30 m), 15 ft 6 in (4.72 m), 426,000 lb (193 t), truck wheelbase 13 ft 2 in (4.01 m), 42 in (1.07 m) wheels. OPENED. A CP employee magazine item lists 15 ft 10 in and 10 ft 3 in width, SNIPPET; those are likely maximum extents with the nose/handrails. CP rebuilt 110 as AC4400CWM with a new crew cab. OPENED.
- EMD SD70ACu is a CP rebuild type in the same size class. We found no dimension page; UNVERIFIED: about 71 ft long, 15 ft 5 in tall. Use the GE size and swap the cab and hood shapes if we want variety.
- Consist: 2 head-end units for a standard train, plus 1 mid-train remote and sometimes 1 tail unit on long trains. SNIPPET (TSB). A railfan reports Union Pacific units leased onto CP trains, SD40-2s mostly in yard use, and GATX leased units on short lines. OPENED, low weight.
- Shape for a build: long-hood box on a frame, a short hood with the cab at one end, a narrower tall cab with a flat sloped nose, dynamic-brake/radiator hump at the rear of the long hood, a walkway and handrail all round, two 3-axle trucks. Cab-forward end faces the direction of travel in most cases; remotes can face either way.

Paint, in words. CP scheme: a deep signal red body, white lettering and a small white-on-black beaver shield (we will not draw it), a black or dark-gray roof and frame. CPKC scheme: the same red body, white long-hood lettering, an angled band of yellow and black on the rear of the long hood from the radiator section back, three small flags under the cab windows. OPENED (railfan.com) and SNIPPET. CN, for contrast, is red/black/gray with a white/black wet-noodle logo: UNVERIFIED, appears occasionally on CPKC rails only via trackage; we skip it.

### 2.3 Cars

Government and legacy grain hoppers. Cylindrical steel, four central roof hatches, four bottom hoppers, about 59 ft overall (47 ft 11 in inside), 4,550 cu ft; ends vertical until 1976 then sloped inward. Over 19,000 built from 1972. OPENED. Colors: brown with a 15 ft yellow band and two wheat sheaves; silver aluminum cars with yellow end bands and red lettering; red with yellow sheaves and white "Canada"; brown with one sheaf and a 12 in yellow stripe (Canadian Wheat Board); brown and orange with yellow pinstripe (Saskatchewan Grain Car Corp); blue (Alberta). OPENED. After 2007 many were repainted (Saskatchewan green with a golden stripe, SNIPPET). Weathering: faded brown, rust-streaked, white or gray chalk streaks from grain dust; this is the main look to hit.

New CP hoppers (from 2018). National Steel Car, 5,431 cu ft, about 56 ft (17 m), three feet shorter than the old cars, 15% more volume. SNIPPET. Newer, cleaner, mostly gray or red-brown; UNVERIFIED which. Roof hatches in a row, a ridge or straight upper sides, angular rather than cylindrical. We use a rounded body for old cars and a flat-sided body with a slight taper for new ones.

Potash hoppers. Gray, in several shades by owner, 3 bays, about 4,275 cu ft, yellow stripes on some, reporting marks CEFX/CGLX/CITX/PETX style. SNIPPET. https://tracksidetreasure.blogspot.com/2018/02/cn-399000-articulated-potash-car.html and the Canpotex pages.

Intermodal. Well cars, three to five articulated units, wells 40/48/53 ft. A 53 ft single well car is 76 ft 8.75 in over couplers, 9 ft 10.75 in extreme width. SNIPPET. Containers: 53 ft (16.2 m) long, 8 ft 6 in (2.59 m) wide, 9 ft 6 in (2.90 m) high high-cube is our UNVERIFIED recall (a snippet says only 8 ft 6 in standard and 8 ft reduced height were used early on). A double stack is about 5.8 m of container above the well, so total height about 6.0-6.2 m above rail is UNVERIFIED. Colors: a mixed palette (white, blue, gray, orange, red, brown, teal), mostly flat corrugated sides with a visible end frame; stacks are not all the same.

Tank cars. UNVERIFIED as above. Colors: black, gray, white, with white crude-service stripes sometimes. We keep them simple: capsule on a frame.

Boxcars, gondolas, centerbeams. UNVERIFIED: 50-60 ft long, 3.5-4.5 m tall, rust-red, brown, green, with graffiti. Use for manifest trains.

Spacing and running gear. A coupled train has about 1-1.2 m between car ends at rest (couplers plus draft gear), UNVERIFIED. Check against the HEP train: 8,500 ft over 134 cars plus 3 locomotives gives about 62 ft (18.9 m) per vehicle, consistent with 56-59 ft cars plus about 3-6 ft gaps, our arithmetic. Trucks: two 2-axle trucks per car, about 1.07 m (42 in) or 0.91 m (36 in) wheels, UNVERIFIED for cars; 42 in for the locomotives (OPENED).

## 3. Calibration table

| quantity | value | unit | source | tag |
|---|---|---|---|---|
| HEP grain train length | 8,500 (2,591) | ft (m) | progressiverailroading 68552 | OPENED |
| HEP train cars | 134 min, up to 147 | cars | progressiverailroading 55035 | OPENED |
| Old grain train | 7,000 (2,134), 112 cars | ft (m) | progressiverailroading 55035 | OPENED |
| CP average train length 2017 | 7,214 (2,199) | ft (m) | progressiverailroading 55035 | OPENED |
| Grain per HEP train | 15,000 vs 12,000 | t | progressiverailroading 68552 | OPENED |
| Potash train | 188-205 | cars | up.com / canpotex.com | SNIPPET |
| Trains per day, Maple Creek Sub | 23 | trains/day | TSB R17C0074 | SNIPPET |
| Trains per day, Swift Current | up to 30 | trains/day | cprailmmsub blog | OPENED |
| Freight limit, Maple Creek Sub | 55 (89) | mph (km/h) | TSB R17C0074 | SNIPPET |
| Freight limit, Swift Current Sub | 60 (97) | mph (km/h) | traingeek.ca | SNIPPET |
| Locomotive length | 73 ft 2 in (22.3) | ft (m) | wikipedia AC4400CW, american-rails | OPENED |
| Locomotive height | 15 ft 5-6 in (4.7) | ft (m) | same | OPENED |
| Locomotive width | 9 ft 11 in (3.02) | ft (m) | american-rails | OPENED |
| Locomotive weight | 426,000 (193) | lb (t) | wikipedia AC4400CW | OPENED |
| Loco truck wheelbase | 13 ft 2 in (4.01) | ft (m) | wikipedia AC4400CW | OPENED |
| Loco wheel diameter | 42 (1.07) | in (m) | wikipedia AC4400CW | OPENED |
| Locomotives per grain train | 2 head + 1 mid (+ 1 tail) | units | TSB reports | SNIPPET |
| Old government hopper length | 59 (18.0) | ft (m) | tracksidetreasure | OPENED |
| Old government hopper volume | 4,550 | cu ft | tracksidetreasure | OPENED |
| Old hopper height | about 15 (4.6) | ft (m) | not sourced | UNVERIFIED |
| New CP hopper length | 56 (17.1) | ft (m) | railwayage 29867 | SNIPPET |
| New CP hopper volume | 5,431 | cu ft | railwayage / producer | SNIPPET |
| Potash hopper volume | about 4,275 | cu ft | railpictures / Canpotex | SNIPPET |
| 53 ft well car over couplers | 76 ft 8.75 in (23.4) | ft (m) | gbrx.com | SNIPPET |
| Container size | 53 x 8.5 x 9.5 (16.2 x 2.59 x 2.9) | ft (m) | not sourced | UNVERIFIED |
| Car gap, coupled | about 1.0-1.2 | m | not sourced | UNVERIFIED |
| Grain share of revenue | 24 | % | wikipedia CP | OPENED |
| Intermodal share of revenue | 22 | % | wikipedia CP | OPENED |
| Potash share of revenue | 6 | % | wikipedia CP | OPENED |
| Sim mix (our choice) | grain 35, intermodal 25, manifest 20, potash 12, oil/other 8 | % of trains | our estimate | UNVERIFIED |

## 4. Open questions

- Per-day train count and mix on our actual stretch. TSB's 23 per day is one 2017 snapshot on the Maple Creek Sub; CPKC does not publish subdivision counts. A CP employee timetable or a trainspotting count would settle it.
- Current speed limits. The 55 and 60 mph figures are from a TSB report and a railfan site; we have no timetable.
- What color the new CP hoppers are, and whether the old government cars are still common on the main line today. CP said it would replace all of them, so a modern scene is mostly new cars with a few old ones.
- Intermodal consist length and power on this line (one or two units, DP or none). We found no source.
- Exact CPKC livery geometry. Our description is from news summaries; a photo is needed for the band angles and roof color.
- Container and car heights, tank car size and car-gap numbers are from memory; check with a spec sheet before final tuning.
- Whether EMD SD70ACu units still see service on this line in numbers worth modelling.
