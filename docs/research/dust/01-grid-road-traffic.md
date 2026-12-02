# Grid road traffic in Saskatchewan: volume, speed, mix, geometry

Scope: what moves on Saskatchewan's gravel grid roads (north-south every mile, east-west every two miles) in July, how fast,
and what the road looks like, as inputs for dust-plume spawning in the fields renderer. Tags: OPENED = we fetched and read
the page or PDF; SNIPPET = only a search-result excerpt; UNVERIFIED = inference, memory, or a source we could not read.
Headline caveat: we found no published per-road AADT for ordinary gravel grid roads. Volumes below come from classification
thresholds plus clearly labeled inference, so treat them as order-of-magnitude.

## 1. Top findings

1. Grid layout is confirmed: roads run north-south at 1-mile (1.6 km) spacing and east-west at 2-mile spacing, from the
   Dominion Lands survey; about 165,000 km of municipal roads, about 1,500 km paved. OPENED.
   https://esask.uregina.ca/entry/municipal_road_network.html
2. Municipal road classes carry a traffic floor, not a typical value: primary municipal roads at least 100 vehicles/day (vpd),
   municipal roads over 60 vpd, main farm access roads at least 30 vpd. Anything below is access-to-land traffic. OPENED
   (same eSask page; the page is undated, so thresholds may be old).
3. SARM's current rural road classification (2023/2024) puts the grid network at Class 4 to 7. Class 4 needs AADT over 100 and
   commercial vehicles over 15 percent; Class 5 serves sites generating over 50 vpd with at least one loaded semi a day;
   Class 6 includes school bus routes and individual residences; Class 7 is "access to the land". OPENED (PDF text extracted).
   https://sarm.ca/wp-content/uploads/2024/08/Saskatchewan-Rural-Road-Classification-Criteria-Updated.pdf
3. The default speed limit with no sign is 80 km/h "under ideal conditions" on grid, municipal and resource access roads;
   posted limits are maxima for ideal conditions. OPENED.
   https://sgi.sk.ca/handbook/-/knowledge_base/drivers/grid-municipal-and-resource-access-roads
4. The RM of Corman Park's primary grid and heavy-haul standard designs to the Ministry of Highways Design Manual at 80 km/h:
   8.6 m gravel top on straight sections (0 to 2 m fill), 9.0 m in curves and on tall fill, cross-fall 3 to 4 percent. OPENED.
   https://rmcormanpark.ca/DocumentCenter/View/1815/Primary-Grid-Road
5. Same standard: shoulder 0.8 to 1.0 m above adjacent ground, side slopes 4:1 (3:1 only with permission), ditch bottom
   5 to 6 m (6 m desirable for snow storage), backslope 5:1, max grade 6 percent, 46 m right-of-way (30 m with approval),
   stopping sight distance at intersections at least 140 m. OPENED (same URL).
6. SGI's handbook confirms what the scene should show: no shoulders, many T-intersections, dust clouds from passing vehicles
   that cut visibility, loose gravel, slow farm vehicles. OPENED (SGI URL above).
7. Provincial highways, for scale: 80 percent of the 26,000 km provincial system carries 1,200 vpd or less (whole Saskatchewan
   network over 186,000 km). Grid roads sit far below that. OPENED.
   http://www.tac-atc.ca/wp-content/uploads/retzlaff.pdf (Retzlaff et al., TAC 2007)
8. Speed limits barely govern speed on gravel. A Kansas study of 40+ gravel sections found speed unrelated to the posted limit
   and related to road width, surface class, and share of large vehicles. Alberta's low-volume guide treats gravel at 200 AADT
   or less as low-volume. OPENED (Kansas abstract page and PDF, partial read); Alberta SNIPPET.
   https://rosap.ntl.bts.gov/view/dot/17096
9. Gravel is hazardous: gravel roads are about three times as likely to produce an injury or fatal collision (SGI/WorkSafe
   infographic, 2009 to 2017). SNIPPET. https://www.worksafesask.ca/wp-content/uploads/2024/12/Motor-vehicle-collisions-infographic.pdf
10. Heavy haul is driven by agreements, not by grid roads in general: RM road maintenance agreements price winter haul
    (Nov 15 to Mar 15) and summer haul (Mar 16 to Nov 14) separately, with worked examples at 50 trucks/day. SNIPPET.
    Oil haul on east-west RM roads reportedly reaches about 100 trucks/day. SNIPPET.
    https://www.trucknews.com/features/oil-haulers-still-on-the-hook-for-municipal-work

## 2. Details

Volume. Because the thresholds are floors, a typical mile-spacing grid road between two farm approaches sits at the access
tier: well under 30 vpd for most of the network, tens of vpd on roads linking farms to a highway or elevator, and 100+ vpd
only on primary corridors that connect towns or serve an industrial site. The 1.6 km spacing and the classification rule
"access at least one permanent farm resident per 1.6 km" (SNIPPET, eSask) imply a handful of farm households per mile of road
today. UNVERIFIED: farm count has fallen, so real counts are probably below the nominal floors on many roads. The RM of
Weyburn publishes counts from digital speed signs, but the page we opened lists no figures (OPENED, empty).
Next step if we need hard numbers: ask an RM for its sign data or the Ministry's Provincial Traffic Count Program.

Summer traffic. We found no July-specific counts. July is not harvest (that is September to October), so grain-truck density
is at its yearly low. July work is spraying (self-propelled sprayers on tramlines), haying and baling, custom hauling, and
road maintenance (graders, gravel trucks, dust-control crews). UNVERIFIED but consistent with the repo's machinery lane.

Speed. 80 km/h is the legal ceiling when conditions are ideal. The Kansas study (OPENED) and Minnesota practice cited in it
(Mn/DOT sets no limits on gravel) show drivers choose speed by surface and width, not signs. A Michigan study quoted there
measured 85th-percentile speeds around 36 to 45 mph (58 to 72 km/h) on primary gravel roads (OPENED, secondary citation).
No Saskatchewan spot-speed study was found. Working range for pickups on a good, dry grid road: 70 to 100 km/h, UNVERIFIED;
the default 80 is a floor for habit, not a cap. Dust plume length grows with speed, so the high end matters visually.

Vehicle mix. Pickups dominate. Then farm trucks and grain trucks (tandem straight trucks, semis, and B-trains; the RM sets
municipal weights, equal to secondary highway weights except eight-axle B-trains), SNIPPET
https://www.saskatchewan.ca/business/transportation-and-road-construction/information-for-truckers-and-commercial-trucking-companies/regulations-and-road-restrictions/increased-weights-and-road-restrictions
Farm equipment on municipal roads is moved under permit rules for loaded equipment: over 2.6 m wide needs a permit on
provincial highways, escorts apply, no loaded equipment hauled after 3 pm Fridays from Victoria Day to Labour Day and after
noon Sundays. OPENED (province page; it gives no speed). Towed or self-propelled machines on the grid run slowly,
UNVERIFIED about 25 to 40 km/h. School buses are Class 6 traffic but do not run in July.

Geometry. Take a 8.6 to 9 m gravel top, 3 to 4 percent crown, raised 0.8 to 1.0 m above field level, with 4:1 slopes into a
broad flat-bottom ditch (5 to 6 m) and a 46 m right-of-way, so fence lines sit about 23 m from the centerline. Crossroads
every 1.6 km (north-south roads meeting east-west roads only every 3.2 km, since east-west roads are two miles apart).
Gravel color is not documented in the sources; Saskatchewan crushed or pit-run gravel is typically tan to grey-brown,
UNVERIFIED, and the repo's reference photos (reference/README.md) should win over any number here.

## 3. Calibration table

| Quantity | Value to use | Basis |
|---|---|---|
| Ordinary grid road, July, vehicles/day | 5 to 40 (default 15) | Inferred below the 30 vpd farm-access floor; UNVERIFIED |
| Primary municipal / heavy-haul corridor, vpd | 100 to 300, with 15%+ trucks | Class 4/5 thresholds, OPENED; upper bound UNVERIFIED |
| Daylight rate at 15 vpd | about 1.5 vehicles/hour (10 daylight hours) | Derived |
| Vehicles within a 4 km view, ordinary road | about 0.1 on average (flow / speed x length) | Derived; most frames show none |
| Vehicles within a 4 km view, corridor at 150 vpd | about 1 on average | Derived |
| Legal speed, no sign | 80 km/h | OPENED (SGI) |
| Pickup driven speed | 70 to 100 km/h, mean 85 | UNVERIFIED, Kansas/Michigan analogs |
| Loaded grain truck | 60 to 80 km/h | UNVERIFIED |
| Farm machinery on the road | 25 to 40 km/h | UNVERIFIED |
| Mix (ordinary road, July) | 75% pickups/cars, 12% farm trucks and grain trucks, 8% farm equipment, 5% service/gravel/grader | UNVERIFIED |
| Top width | 8.6 m straight, 9.0 m curve | OPENED (Corman Park) |
| Cross-fall | 3 to 4 percent | OPENED |
| Shoulder height above field | 0.8 to 1.0 m | OPENED |
| Side slope, backslope, ditch bottom | 4:1, 5:1, 5 to 6 m | OPENED |
| Right-of-way | 46 m (30 m with approval) | OPENED |
| Intersection spacing | 1.6 km on east-west roads, 3.2 km on north-south roads | OPENED (eSask spacing) |
| Intersection sight distance | at least 140 m | OPENED |

## 4. Open questions

- Real counts: which RMs publish digital speed sign data (Weyburn has signs but no figures online), and does the Ministry's
  Provincial Traffic Count Program include any municipal roads?
- July grain truck presence: carry-in of old-crop grain to elevators or terminals in July is plausible but unmeasured.
- Observed gravel speeds for Saskatchewan pickups: no study found; Alberta Transportation or TAC may hold spot-speed data.
- Gravel color and its effect on plume albedo: needs the road-trip photos (reference/README.md), not a source.
- Whether we want to model dust-control (calcium or oil) on corridors: SARM and RM bylaws were not checked.
