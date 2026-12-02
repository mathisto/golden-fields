# 01. The July crop mosaic along Highway 1

Research lane 1 of 3 (land-cover patchwork). Written 2026-12-02. Scope: what the farmland mosaic along the Trans-Canada
(Alberta border, Swift Current, Moose Jaw, Regina, Indian Head, Whitewood, Moosomin, Brandon) is in July, and what each
cover looks like.

Status tags: **OPENED** = we fetched the page or PDF and read the number. **SNIPPET** = search summary only, not
verified against the page. **DERIVED** = our arithmetic from tagged inputs. **UNVERIFIED** = general agronomic
knowledge or an estimate with no source we opened; treat as a design proposal, not a fact.

Method note: Statistics Canada pages (`www150.statcan.gc.ca` tables, Census of Agriculture profiles) returned HTTP 403
to our fetch tools, so the 2021 census crop tables by census division were not reachable. The best district-level
source we could open was the Saskatchewan Crop Insurance (SCIC) 2025 seeded-acreage maps in the provincial Crops
Profile. These count insured acres only (see the caveats in section 2.1).

## 1. Top findings

1. **Saskatchewan 2026 seeded area (Statistics Canada, 30 Jun 2026), OPENED.** Canola 13.4 M ac (record, +9.8%), all
   wheat 13.2 M ac (spring wheat 8.5 M, durum 4.7 M), barley 2.5 M, oats 1.1 M, dry peas 1.6 M, lentils 3.4 M. Manitoba:
   canola 3.2 M ac, wheat 3.0 M, soybeans 1.9 M (+16.2%), grain corn 0.69 M. Against 2021 cropland of 40.3 M ac, canola
   is about a third of Saskatchewan cropland, spring wheat about a fifth, durum about an eighth (DERIVED).
   https://www150.statcan.gc.ca/n1/daily-quotidien/260630/dq260630b-eng.htm
2. **The mosaic changes sharply along the highway.** In SCIC 2025 insured acres (OPENED, our parse of the district
   maps), the west (crop districts 3BS/3BN, Swift Current to Moose Jaw) is durum and lentil country (durum 33 to 40%,
   lentils 23 to 26%, canola 10 to 17%). The Regina plains (2B/2A) are canola 28 to 33%, durum 25 to 29%, lentils
   16 to 19%. East of Regina to the Manitoba border (1B/1A) it flips to canola 36 to 43% and spring wheat 25 to 32%,
   with durum 4 to 14% and lentils near 2%. Table in 2.1.
   https://publications.saskatchewan.ca/api/v1/products/125268/formats/146428/download
3. **Pulses are a southwest Saskatchewan story, not an east-of-Regina story.** Lentils 3.7 M insured ac province-wide;
   district 3BN alone is 494 k, 2B 364 k, 3BS 364 k, but 1A 32 k and 1B 18 k. Field peas are more even (1B 50 k, 1A 103 k,
   2A 87 k, 3BN 112 k). Chickpeas (474 k ac) cluster in 2B/3AN/3ASW. Same source as finding 2.
4. **Summerfallow is nearly gone.** Canada reported only 534,157 ha in the 2021 census; Manitoba summerfallow fell 89.1%
   from 2001 to 2021 (715 farms left, from 5,902). Saskatchewan fell about 90% over 1991 to 2016 (SNIPPET). So bare
   brown fields are a small share (we propose 1 to 2%), not the 1970s look. AAFC (OPENED):
   https://agriculture.canada.ca/en/environment/resource-management/indicators/agricultural-land-use ; Manitoba profile
   (OPENED): https://gov.mb.ca/agriculture/markets-and-statistics/ag-census/pubs/census-manitoba-profile-2021.pdf
5. **Survey grid (OPENED, Wikipedia summarizing Dominion Land Survey):** township about 6 mi (9.7 km), 36 sections of 640 ac
   (about 1.6 km on a side), quarter section about 805 m on a side (160 ac, 65 ha). Townships surveyed from 1881 have
   road allowances of 1 chain = 66 ft = about 20.1 m; the 1871 to 1880 ones are 99 ft (30 m). North-south allowances
   run between all sections (every mile); east-west allowances only every second mile. Correction lines sit halfway
   between baselines that are about 24 mi apart.
   https://en.wikipedia.org/wiki/Dominion_Land_Survey
6. **Saskatchewan has about 25 mapped wetlands per km2 on agricultural land (DERIVED from OPENED inventory).** The Water
   Security Agency inventory maps 4.7 M wetlands totaling 4.6 M wetland acres across 47 M ac of agricultural land
   (threshold 200 m2). That is 24.7 per km2, about 9.8% of the area, and a mean basin of 0.98 ac (0.4 ha, about 4,000
   m2). Most are tiny; the visible ones in a landscape are the few percent above about 0.5 ha.
   https://wsask.ca/ag-water-management/agriculture-water-management/agricultural-water-stewardship-policy/wetlands-agricultural-water-management-in-saskatchewan/
7. **Wetland retention is high, not catastrophic, in Saskatchewan potholes.** Newer data: only 14% of pothole wetland
   area drained (86% retained); farmed plus drained about 28%. Older estimates were 40 to 70% loss. Classes I to III
   (ephemeral, temporary, seasonal) are about 50% of wetland area in a typical pothole landscape. Same URL as finding 6.
   Ducks Unlimited gives a broader range: 0 to 74 ponds per km2 across the whole Prairie Pothole Region, flat landscapes
   (60% of the region) under 5 per km2 (OPENED): https://www.ducks.org/conservation/international-conservation-plan/prairie-pothole
8. **Mid-July phenology, from a real report (Manitoba crop report, 15 Jul 2025, OPENED; one dry year).** In the
   southwest: winter wheat and fall rye in head fill, early crops starting to turn; spring cereals from flag leaf to late
   anthesis; barley and oats filling; most canola flowering with early-seeded fields in full bloom (the whole province
   had a wide range, late canola still at bolting, earliest fully podded); peas flowering and podding; soybeans R1 to R2
   (later at V5); flax at early flower, shorter than usual; corn about V7. Hay and native hay cutting under way.
   https://www.gov.mb.ca/agriculture/crops/seasonal-reports/crop-report/pubs/crop-report-2025-07-15.pdf
9. **Heights (SNIPPET unless noted).** Canola 100 to 175 cm; flax 40 to 91 cm; red lentil 20 to 65 cm; field pea about
   51 to 55 cm (Saskatchewan stubble study); alfalfa first cut when about 28 in (71 cm) tall (NDSU, Fargo guidance), first
   cut in Saskatchewan late June to early July. Wheat, barley, oats, soybean heights have no source in this pass (see
   2.3 for UNVERIFIED estimates). Sources: https://fieldcropnews.com/?p=28988 ;
   https://archive.flaxcouncil.ca/?p=5179 ;
   https://saskatchewan.ca/business/agriculture-natural-resources-and-industry/agribusiness-farmers-and-ranchers/crops-and-irrigation/field-crops/pulse-crop-bean-chickpea-faba-bean-lentils/red-lentils ;
   https://saskatchewan.ca/business/agriculture-natural-resources-and-industry/agribusiness-farmers-and-ranchers/crops-and-irrigation/forage-production-annual-native-perennial/forage-harvest-and-marketing
10. **Flax flowers are a morning-only effect.** New flowers open early each morning and petals drop by midday; a field
    flowers for about 15 to 25 days (SNIPPET, Flax Council of Canada growers guide). The effect is a pale blue haze in
    the first hours of light, then green. Flax is only about 0.43 M insured ac (4% of canola), about 2 to 3% in the
    districts we care about. https://archive.flaxcouncil.ca/?p=5179
11. **Row and tram geometry (SNIPPET).** Air-drill row spacing is mostly 10 to 12 in (25 to 30 cm) in direct seeding;
    tram lines are unseeded pathways matching sprayer wheel track, recommended for sprayers 40 ft or wider so that
    tram lines are under 5% of field area. https://www.grainews.ca/news/always-stick-to-pathways ;
    https://www.producer.com/production/drill-shank-spacing-whats-right-for-you/
12. **Field size has no published median in anything we reached.** Average Saskatchewan farm is 1,766 ac (SNIPPET, 2021),
    cropland per farm about 1,180 ac (DERIVED: 40.3 M ac over 34,128 farms, both from the farms.com 2021 census article,
    OPENED). A public Prairie field-boundary dataset (Sentinel-2 plus Segment Anything) exists and could give a real
    size distribution: https://data.mendeley.com/datasets/2y568rt76w

## 2. Per topic

### 2.1 Crop shares by region

**Provincial 2026 areas (OPENED, StatCan, 30 Jun 2026).**

| Crop | Saskatchewan 2026 | Manitoba 2026 |
|---|---|---|
| Canola | 13.4 M ac (+9.8%) | 3.2 M ac (+6.3%) |
| All wheat | 13.2 M ac (-5.9%) | 3.0 M ac (-8.4%) |
| Spring wheat | 8.5 M ac | not stated |
| Durum | 4.7 M ac | not stated |
| Barley | 2.5 M ac (+12.6%) | not stated (-23.0%) |
| Oats | 1.1 M ac (-15.0%) | not stated (-27.9%) |
| Dry peas | 1.6 M ac | not stated |
| Lentils | 3.4 M ac | not stated |
| Soybeans | not stated | 1.9 M ac (+16.2%) |
| Grain corn | not stated | 692,600 ac (+11.8%) |

Flax and tame hay are not in the release. 2025 (Crops Profile, OPENED): Saskatchewan flax 536.9 k ac, soybeans 95.5 k ac,
chickpea about 0.47 M insured, canola 12.2 M ac. Manitoba (Estimates 2025, OPENED): canola harvested 3.01 M ac, wheat
yield 65.6 bu/ac, soybeans, oats harvested 531 k ac, rye harvested 158 k ac (up 176%).

**Provincial land use.** Saskatchewan 2021: farmland 60.23 M ac (61.6 M in 2016), cropland 40.3 M ac (OPENED, farms.com
summary of the 2021 census). Manitoba 2021: farm area 17.1 M ac, cropland 11.6 M ac (67.9% of farm area), natural
pasture 3.3 M ac (19.1% of farm area; SNIPPET for the 19.1%). Manitoba top crops by farm count: canola, spring wheat,
alfalfa and mixtures, oats, soybeans, other tame hay, barley, silage corn, grain corn, field peas, flax (OPENED).
Canada-wide, tame pasture area fell 4.1% and natural pasture rose 0.6% from 2016 to 2021 (OPENED, AAFC). We did not
obtain Saskatchewan tame hay or pasture acreages (see open questions).

**District shares along the highway (SCIC 2025 seeded-acre maps, OPENED, our extraction).** Method: we read the district
labels and acreage figures from the map pages of the Saskatchewan Crops Profile 2025 and checked that each crop's
district figures sum to the printed crop total (canola, lentils, peas, flax, oats, barley, spring wheat, durum all match
within 0.1% once the durum legend artefact is removed). Shares are percent of the summed insured acres of the 18 crops
the Profile maps. **This excludes hay, pasture, summerfallow, corn, sunflower and uninsured acres**, and insured canola
is 10.5 M ac against 12.2 M ac seeded (about 86% coverage), so treat shares as relative mix, not land cover. One year only.
District-to-town mapping is UNVERIFIED beyond the Ministry's own description that crop district 2 covers Weyburn,
Milestone, Moose Jaw, Regina and Qu'Appelle, and district 3AN covers Gravelbourg, Mossbank, Mortlach and Central Butte
(SNIPPET, weekly crop reports). Our assignment of Hwy 1 to districts (west to east: 4A/3BS, 3BN, 2B, 1B) is read off the
map layout, not confirmed.

| Crop district (map position) | Insured ac (18 crops) | Canola | Spring wheat | Durum | Lentil | Peas | Barley | Oats | Flax | Chickpea | Mustard |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 4A (far SW) | 678 k | 4.4% | 5.1% | 40.8% | 19.1% | 11.4% | 6.1% | 0.5% | 1.4% | 3.6% | 4.4% |
| 3BS (SW) | 1.40 M | 10.2% | 3.0% | 40.0% | 25.9% | 6.0% | 4.2% | 0.3% | 1.2% | 2.8% | 4.5% |
| 3BN (Chaplin to Moose Jaw west) | 2.11 M | 16.9% | 9.6% | 33.4% | 23.4% | 5.3% | 3.9% | 0.3% | 1.3% | 3.5% | 0.8% |
| 3AN (south of Moose Jaw) | 1.03 M | 22.9% | 6.9% | 31.0% | 21.9% | 3.8% | 3.5% | 0.4% | 2.2% | 4.0% | 0.5% |
| 2B (Regina plains) | 1.93 M | 33.4% | 8.5% | 24.9% | 18.8% | 3.0% | 2.5% | 0.4% | 1.6% | 3.0% | 0.2% |
| 2A (Weyburn side) | 1.27 M | 27.7% | 7.5% | 28.9% | 16.2% | 6.9% | 2.9% | 1.2% | 3.4% | 1.1% | 0.3% |
| 1B (Whitewood, Moosomin side) | 1.17 M | 42.7% | 32.4% | 4.4% | 1.5% | 4.3% | 6.6% | 3.9% | 2.1% | 0.0% | 0.1% |
| 1A (SE) | 1.39 M | 36.0% | 25.1% | 14.2% | 2.3% | 7.4% | 5.4% | 3.1% | 2.3% | 0.4% | 0.2% |

Rows in the table are rounded; the oat, flax, chickpea and mustard columns come from the same parse and carry more
uncertainty because the mustard, chickpea, winter wheat and soybean maps did not sum to their printed totals after
label matching (we only trust canola, lentils, peas, flax, oats, barley, spring wheat and durum). Spot reading of the
canola and durum map images confirmed the figures used above. Raw figures for canola (ac, 2025): 4A 29,914; 3BS 143,387;
3BN 357,786; 3AN 235,273; 2B 644,897; 2A 351,690; 1B 500,732; 1A 499,450; 5A 809,035; 5B 1,075,974; 6A 955,278.

**East-central comparison (not on Hwy 1 but just north).** 5A: canola 41.9%, spring wheat 37.1%, oats 5.3%. 5B: canola
45.5%, spring wheat 30.0%, barley 10.4%, oats 8.3%. This is the "wheat and canola with oats and barley" look that
continues into Manitoba.

**Southwest Manitoba (Brandon, Virden).** We found no regional acreage shares. Provincial shape (OPENED): canola 3.2 M,
wheat 3.0 M, soybeans 1.9 M, corn 0.69 M ac in 2026, so canola and wheat roughly equal with soybeans a strong third
province-wide. Soybeans and corn are concentrated south and east (Red River side); southwest Manitoba is expected to be
canola, spring wheat, oats, barley and peas with forage and pasture on the poorer land (UNVERIFIED, general knowledge).
The Manitoba crop report for the southwest region in mid-July 2025 lists soybeans, peas, corn, flax and sunflowers as
present (OPENED), so all are valid cover types there.

**Rotation caveat.** Shares move year to year (2026 canola is up 9.8%, durum down 9.1%, lentils down 11.7%). A given
field rotates canola about every third or fourth year, so in a July the canola share is a snapshot, and adjacent
fields are rarely the same crop. (UNVERIFIED, standard agronomy.)

### 2.2 Field geometry

- **Grid (OPENED, Wikipedia on the DLS; eSask agrees on 640 ac, 160 ac, 40 ac, 16 legal subdivisions per section).**
  Township about 6 mi (9.7 km) square, 36 sections, section about 1.6 km (1 mi, 640 ac, 259 ha), quarter section about
  805 m (160 ac, 65 ha). A legal subdivision is 40 ac (about 402 m by 402 m). Baselines every 24 mi (39 km) starting at
  49 degrees N. Saskatchewan meridians: second at 102 W (just east of the Manitoba line region), third at 106 W (just
  west of Regina), fourth at 110 W (the Alberta border). Manitoba's first meridian is at 97 27' W. Source:
  https://en.wikipedia.org/wiki/Dominion_Land_Survey ; https://esask.uregina.ca/entry/legal_land_survey.html
- **Orientation.** The grid is true north-south and east-west by construction (range lines follow meridians). Range lines
  converge to the north, so township north edges are slightly narrower than south edges. We estimate the convergence at
  about 70 m of width lost per township over a 24-mile baseline-to-baseline span at 50 N (DERIVED: 9.66 km x (38.6
  km / 6371 km) x tan 50 deg); the actual correction-line jog is UNVERIFIED but of that order (tens of metres).
- **Road allowances.** 1 chain = 66 ft = 20.1 m wide for townships surveyed from 1881 (Hwy 1 country), 99 ft (30 m) for
  1871 to 1880 townships near Winnipeg (OPENED). North-south allowances every mile, east-west every second mile
  (OPENED), so in a typical mile-wide block a field is bounded by a road on both east and west but only sometimes on
  north or south. Correction lines are marked by a visible road jog. Many allowances are unbuilt "road allowances" used
  as farm approaches, shelterbelt strips or grass strips.
- **Fields per quarter.** No source. Reasonable range (UNVERIFIED): one field per quarter was the historical unit; modern
  operators routinely farm half sections and full sections as one block (320 to 640 ac) where sloughs and fencelines
  allow, and a quarter is split by a slough, coulee or shelterbelt into two or three parcels. Our proposal for the
  generator: mix of 160 ac (805 by 805 m), 320 ac (805 by 1,610 m) and 640 ac (1,610 by 1,610 m), plus quarter splits
  at wetland/coulee lines. The Mendeley Prairie field-boundary dataset can replace this guess.
- **Farm scale.** Average Saskatchewan farm 1,766 ac (SNIPPET, 2021); about 1,180 ac cropland per farm (DERIVED).
  Several fields per farm, fields are mostly 40 to 130 ha (UNVERIFIED).
- **Seeding direction and lines.** Row spacing 10 to 12 in (25 to 30 cm) for direct-seed air drills (SNIPPET); drill and
  sprayer widths are multiples tied together (a grower example in the results used 10-ft wheel spacing and 30-ft
  increments, SNIPPET). Tram lines: unseeded or lightly seeded lanes at sprayer-track spacing, visible as thin pale or
  dark stripes in the canopy, running with the seeding direction (UNVERIFIED for spacing; sprayer booms are commonly 80
  to 120 ft = 24 to 37 m). Seeding runs along the long field axis, usually east-west or north-south parallel to a
  field edge, with a headland pass (a few drill widths, about 10 to 30 m) around the perimeter that shows as a
  different row direction (UNVERIFIED). In a closed July canopy the stripes show most on peas, lentils, wheat and barley;
  canola in bloom hides rows almost entirely.

### 2.3 July appearance by cover

Heights come from the source where tagged; the colors are design proposals (UNVERIFIED) to be checked against the
project's measured reference palette in `reference/README.md`. Phenology is for a typical mid-July on the Hwy 1 corridor
(the 2025 Manitoba report is the one hard source we opened, and it was a hot dry year).

| Cover | Mid-July state | Height | Proposed color (sRGB hex, UNVERIFIED) | Notes and status |
|---|---|---|---|---|
| Canola | flowering through early podding; early-seeded fields fully podded, late ones still bolting (MB 2025, OPENED) | 100 to 175 cm (SNIPPET) | bloom `#E8C61A` to `#F2D62E`, podded `#9DB04A` green-yellow | flowering lasts 2 to 3 weeks (SNIPPET); 50 days seed to flower, 50 more to swath (SNIPPET) |
| Spring wheat | flag leaf to anthesis to early head fill; heads emerged | about 70 to 100 cm (UNVERIFIED) | green `#7E9A3F`, slight blue-green cast; heads lighter `#A8B05A` | most fungicide done by mid-July (MB 2025, OPENED) |
| Durum | same as spring wheat, slightly taller and later heading, bearded heads | 80 to 105 cm (SNIPPET, old garbled trial) | `#86A043`, a touch yellower than spring wheat | the dominant look in the southwest |
| Barley | heading complete, grain filling | 60 to 90 cm (UNVERIFIED) | `#8FA64A`, turning to `#B6B462` as it ripens | bearded heads shimmer; earliest cereal to turn |
| Oats | panicles open, milk stage | 90 to 120 cm (UNVERIFIED) | `#7FA04C`, loose open heads | more common east (5A/5B) |
| Field peas | flowering and podding (MB 2025, OPENED) | 51 to 55 cm (SNIPPET) | bright green `#69A537`, white to purple flowers visible | semi-leafless vine mat, floppy, lodges later |
| Lentils | flowering to podding | 20 to 65 cm (SNIPPET) | pale blue-green `#8DB56A`, fine ferny leaves | short, low, flat canopy; flowers tiny and pale |
| Flax | early to full flower; morning blue | 40 to 91 cm (SNIPPET) | blue-green stem `#7C9F63`; flower haze `#7FA6D9` before noon | flowers shed by midday; green by afternoon (SNIPPET) |
| Soybean | R1 to R2, late fields V5 (MB 2025, OPENED) | about 30 to 50 cm (UNVERIFIED) | `#4E8F36` mid green, rows still visible | Manitoba and extreme SE Saskatchewan only |
| Corn (grain/silage) | about V7, tassels starting (MB 2025, OPENED) | 1.2 to 2 m (UNVERIFIED) | dark green `#2F7A2B`, strongly rowed | Manitoba only, little in Sask |
| Alfalfa/hay | first cut late June to early July (SNIPPET); bloom purple | about 60 to 80 cm before cut (SNIPPET, 28 in) | purple-blue bloom `#7C5FA8` over `#5C8A3C`; cut stubble `#B6B068`, then windrows and bales | second cut early to mid-August |
| Tame pasture | grazed or hayed, green to tan under dry conditions | 20 to 60 cm (UNVERIFIED) | `#9AA25A` to `#B8A868` dry | seeded grasses; broken by dugouts and fence lines |
| Native pasture | mixed grasses, dry tan to green by July, taller in swales | 30 to 70 cm (UNVERIFIED) | `#A8A064` to `#8C9456`, rough texture | rolling, wet pockets, wolf willow and rose |
| Summerfallow | bare or chemfallow, weedy green | n/a | `#6B5238` bare, `#8A9A5A` weedy | now rare (finding 4) |
| Hay bales | round bales 1.5 to 1.8 m (5 to 6 ft) wide and tall (UNVERIFIED), dotted in rows on cut hay | n/a | `#C4B070` tan, tarp or netwrap sometimes white or green | mostly July to August |

Manitoba mid-July 2025 notes (OPENED): the heat stressed soybeans (leaves flipping), flax was "not as tall as usual", and
native hay could be cut in low areas normally too wet for equipment because of the dry year. Anything we show for a
"typical" July should allow a wet-year variant (wetter basins, taller green hay).

### 2.4 Sloughs and prairie potholes

- **Counts.** Saskatchewan agricultural-land inventory: 4.7 M wetlands, 4.6 M wetland acres, 47 M ac studied, minimum
  mapped 200 m2 (OPENED, Water Security Agency). DERIVED: 24.7 wetlands per km2 (about 0.1 per acre), wetland area about
  9.8% of the landscape, mean basin 0.98 ac (0.4 ha). The mapped total includes drained and undrained wetlands of all
  system types, not just potholes.
- **Different definition, different number.** Ducks Unlimited (OPENED) reports 0 to 74 ponds per km2 across the Prairie
  Pothole Region, over 70 per km2 in the densest parts, under 5 per km2 for flat landscapes (60% of the region), and
  0.8 per km2 in severe drought to 4.4 per km2 in near-average years (Cowardin 1995, region-wide mean). The gap with
  25 per km2 is the minimum size: the Saskatchewan inventory counts features down to 200 m2, the older pond counts only
  open-water basins. For rendering, we should place a handful of large visible sloughs per km2 and a larger number of
  small ephemeral ones.
- **Density along Hwy 1 specifically.** No sourced per-km2 figure for the Regina plains or the Indian Head to Moosomin
  stretch. Qualitatively: the Regina plains and the Moose Jaw area are flat lacustrine and till plain with fewer, larger,
  shallower basins; the Qu'Appelle valley and the rolling morainal ground east of Indian Head are hummocky with many small
  potholes (AAFC wording: hummocky landscapes have "numerous small potholes", gently rolling ones "fewer but larger and
  shallower wetlands", OPENED). So our proposal is higher density east of Regina and in the Qu'Appelle country, lower on
  the Regina plains and the dry southwest (UNVERIFIED).
- **Permanence.** In a typical pothole landscape, classes I to III (ephemeral, temporary, seasonal) are about 50% of
  wetland area and 35 to 40% of storage (OPENED). Wetter classes (semipermanent, permanent) are the ones that hold open
  water in July.
- **July state, ring structure.** Stewart and Kantrud zonation (SNIPPET, USGS): from the deepest center outward, open
  water, deep marsh (cattail, bulrush), shallow marsh (spike rush, sedges), wet meadow (grasses, sedges), then low
  prairie; zones shift season to season and year to year. Saskatchewan examples: emergent zones of great bulrush and
  common cattail with spike rush and sedges (SNIPPET, Tway and Bradwell NWA plans). Willow and shrub fringes are common on
  the wetter edges and on riparian ground (UNVERIFIED for willow rings specifically). In a dry July, shallow sloughs are
  dry cracked mud or a green-gold meadow ring; in a wet July, they are open water with a cattail rim.
- **Farming around them.** AAFC guidance (OPENED): annual crops should be limited to areas that dry out in time for
  spring seeding in most years; forage buffer strips of 10 to 30 m are recommended around wetlands on the prairies. In
  practice (UNVERIFIED) farmers seed up to the dry edge, leave a rough grass and wet meadow fringe around permanent
  sloughs, and cross-seed the ephemeral basins in dry years. That gives the look: a crop field with oval or irregular
  basins of different, often brighter or taller or lower vegetation inside it, the ring of tan or green grass around a
  darker cattail core, sometimes a stripe of drowned-out or weedy crop at the edge.
- **Loss.** 14% of pothole wetland area drained, 28% farmed or drained (OPENED, current WSA data); older estimates 40 to
  70%; DU "50 to 90% lost or severely degraded" across the region (OPENED, includes the US side). In the Qu'Appelle
  watershed drainage sections retain about 78% of wetlands (OPENED).

## 3. Calibration table

| Parameter | Value | Units | Source | Status |
|---|---|---|---|---|
| SK canola seeded 2026 | 13.4 | M ac | StatCan Daily 2026-06-30 | OPENED |
| SK spring wheat seeded 2026 | 8.5 | M ac | StatCan Daily 2026-06-30 | OPENED |
| SK durum seeded 2026 | 4.7 | M ac | StatCan Daily 2026-06-30 | OPENED |
| SK barley / oats / peas / lentils 2026 | 2.5 / 1.1 / 1.6 / 3.4 | M ac | StatCan Daily 2026-06-30 | OPENED |
| MB canola / wheat / soybeans / grain corn 2026 | 3.2 / 3.0 / 1.9 / 0.69 | M ac | StatCan Daily 2026-06-30 | OPENED |
| SK cropland 2021 | 40.3 | M ac | farms.com summary of 2021 census | OPENED |
| SK farmland 2021 | 60.23 | M ac | farms.com summary of 2021 census | OPENED |
| SK average farm size 2021 | 1,766 | ac | CKRM radio summary | SNIPPET |
| MB cropland 2021 | 11.6 | M ac | MB Ag census profile 2021 | OPENED |
| MB natural pasture share of farm area | 19.1 | % | MB Ag census sector highlights | SNIPPET |
| Summerfallow Canada 2021 | 534,157 | ha | AAFC land use indicator | OPENED |
| MB summerfallow change 2001 to 2021 | -89.1 | % | MB Ag census profile 2021 | OPENED |
| Proposed summerfallow share of cropland | 1 to 2 | % | our estimate from the two lines above | UNVERIFIED |
| Canola share, west Hwy 1 (3BS/3BN) | 10 to 17 | % of insured crop ac | SCIC 2025 Crops Profile maps | OPENED (our parse) |
| Durum share, west Hwy 1 (3BS/3BN) | 33 to 40 | % of insured crop ac | SCIC 2025 Crops Profile maps | OPENED (our parse) |
| Lentil share, west Hwy 1 (3BS/3BN) | 23 to 26 | % of insured crop ac | SCIC 2025 Crops Profile maps | OPENED (our parse) |
| Canola share, Regina plains (2B/2A) | 28 to 33 | % of insured crop ac | SCIC 2025 Crops Profile maps | OPENED (our parse) |
| Durum / lentil share, Regina plains | 25 to 29 / 16 to 19 | % of insured crop ac | SCIC 2025 Crops Profile maps | OPENED (our parse) |
| Spring wheat share, Regina plains | 7.5 to 8.5 | % of insured crop ac | SCIC 2025 Crops Profile maps | OPENED (our parse) |
| Canola share, east Hwy 1 (1B/1A) | 36 to 43 | % of insured crop ac | SCIC 2025 Crops Profile maps | OPENED (our parse) |
| Spring wheat share, east Hwy 1 (1B/1A) | 25 to 32 | % of insured crop ac | SCIC 2025 Crops Profile maps | OPENED (our parse) |
| Barley / oats / peas / flax, east Hwy 1 | 5 to 7 / 3 to 4 / 4 to 7 / 2 | % of insured crop ac | SCIC 2025 Crops Profile maps | OPENED (our parse) |
| Insured vs seeded coverage, canola | 86 (10.5 vs 12.2 M ac) | % | SCIC 2025 vs Crops Profile | OPENED |
| Section side length | 1.609 | km | DLS (Wikipedia, eSask) | OPENED |
| Quarter section side | about 805 | m | DLS (Wikipedia) | OPENED |
| Quarter section area | 160 (65) | ac (ha) | eSask | OPENED |
| Township side | about 9.7 | km | DLS (Wikipedia) | OPENED |
| Road allowance width (post-1881) | 66 (20.1) | ft (m) | DLS (Wikipedia) | OPENED |
| Road allowance width (1871 to 1880) | 99 (30) | ft (m) | DLS (Wikipedia) | OPENED |
| N-S road allowance spacing | 1 | mi | DLS (Wikipedia) | OPENED |
| E-W road allowance spacing | 2 | mi | DLS (Wikipedia) | OPENED |
| Baseline spacing | about 24 (39) | mi (km) | DLS (Wikipedia) | OPENED |
| Correction line spacing from baseline | about 12 | mi | DLS (Wikipedia, halfway between baselines) | OPENED |
| Correction-line road jog | tens of m (about 35 to 70) | m | our derivation | UNVERIFIED |
| Fields per quarter section | 1 (up to 3 with slough/coulee splits) | count | none | UNVERIFIED |
| Typical field area | 65 to 260 (160 to 640 ac) | ha | none (our proposal) | UNVERIFIED |
| Air-drill row spacing | 25 to 30 (10 to 12 in) | cm | Alberta Ag, Producer | SNIPPET |
| Tram line spacing (sprayer width) | 24 to 37 (80 to 120 ft) | m | none | UNVERIFIED |
| Minimum sprayer width for tram lines | 12 (40 ft) | m | Western Producer | SNIPPET |
| Headland width | 10 to 30 | m | none | UNVERIFIED |
| Canola height | 100 to 175 | cm | Field Crop News | SNIPPET |
| Canola flowering period | 14 to 21 | days | Field Crop News, Bayer | SNIPPET |
| Flax height | 40 to 91 | cm | Flax Council | SNIPPET |
| Flax flower life | opens early morning, shed by midday | n/a | Flax Council | SNIPPET |
| Flax flowering period | 15 to 25 | days | Flax Council | SNIPPET |
| Red lentil height | 20 to 65 | cm | Saskatchewan Ag | SNIPPET |
| Field pea height | 51 to 55 | cm | Saskatchewan stubble study | SNIPPET |
| Alfalfa first-cut height guide | 71 (28 in) | cm | NDSU (Fargo) | SNIPPET |
| Alfalfa first cut timing, Saskatchewan | late June to early July | n/a | Saskatchewan Ag forage page | SNIPPET |
| Spring wheat / barley / oat height | 70 to 100 / 60 to 90 / 90 to 120 | cm | none | UNVERIFIED |
| Soybean height mid-July | 30 to 50 | cm | none | UNVERIFIED |
| Wetlands per km2, SK ag land (all mapped, 200 m2 min) | 24.7 | per km2 | WSA inventory (4.7 M / 47 M ac) | DERIVED from OPENED |
| Wetland area share, SK ag land | 9.8 | % | WSA inventory (4.6 M / 47 M ac) | DERIVED from OPENED |
| Mean mapped wetland size | 0.4 (about 4,000 m2) | ha | WSA inventory | DERIVED from OPENED |
| Open pond density, PPR flat landscapes | under 5 | per km2 | Ducks Unlimited | OPENED |
| Open pond density, PPR maximum | 74 | per km2 | Ducks Unlimited | OPENED |
| Pothole area drained | 14 | % | WSA | OPENED |
| Pothole area farmed or drained | 28 | % | WSA | OPENED |
| Wetland buffer, forage strip | 10 to 30 | m | AAFC (Huel 1998) | OPENED |
| Hay bale diameter | 1.5 to 1.8 (5 to 6 ft) | m | none | UNVERIFIED |

## 4. Open questions

1. **Census 2021 crop acreages by census division** (Divisions 1, 2, 6 in Saskatchewan; 2 and 5 and 7 in Manitoba) were
   unreachable because Statistics Canada tables returned 403 to our tools. Table 32-10-0416 (field crops by CD) and
   32-10-0153 (land use) are the ones to pull, ideally through a browser Matt controls or the table CSV. That would also
   give tame hay, natural pasture, summerfallow and "other" by division, which the SCIC maps do not cover.
2. **Saskatchewan tame hay, tame pasture and native pasture acreage** was not found at provincial or CD level. We
   have no source for the pasture and hay share of the Hwy 1 corridor, so the proposed non-crop shares are guesses.
3. **Southwest Manitoba mix.** MASC risk-area acreage reports (Yield Manitoba, Seeded Acreage Reports) were located but
   their tables did not extract. Soybean and corn share at Brandon versus Virden is unverified.
4. **Real field size distribution.** The Mendeley Prairie field-boundary dataset (Sentinel-2 plus SAM) would give a median
   and fields per quarter along Hwy 1; we did not download it (binary data, not within this lane's rules).
5. **Per-km2 slough density for the Regina plains and for the Indian Head to Moosomin stretch** is not published in the
   sources we opened. The WSA inventory is gridded (47 M ac), so a local count could be derived if the layer is public.
6. **Correction-line jog size** and exactly where the corrections fall on Hwy 1 (for example, the visible jogs near the
   Manitoba border and near Regina) are not sourced.
7. **Wheat, barley, oat and soybean heights** and exact mid-July color are unsourced; we should measure from Matt's
   road-trip reference photos (`reference/README.md`) rather than trust the proposed hex values above.
8. **Crop district to town mapping.** We placed Hwy 1 in 4A/3BS, 3BN, 2B and 1B from the map layout. The Ministry's
   district boundary page was not readable; confirm before using the shares as a west-to-east gradient.
9. **Single-year bias.** SCIC 2025 shares reflect one season's rotation, and the 2026 provincial numbers already moved
   (canola +9.8%, lentils -11.7%). A multi-year average would be a safer calibration if we can get older Crops Profiles.
