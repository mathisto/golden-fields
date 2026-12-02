# Field operations a driver sees on Highway 1 in mid-July

Scope: southern Saskatchewan (Highway 1, Regina to Swift Current and east to the Manitoba line), mid-July, what machines are visible from the road and how each moves, so we can drive them as pure functions of time. Tags: OPENED means we fetched and read the page this session; SNIPPET means a search-result summary only; UNVERIFIED means our own arithmetic or general knowledge with no source read. Several fetches were refused or failed (Canola Council pages return 403 to our fetcher; two tool calls errored), so the aerial, baler and rake numbers are mostly UNVERIFIED. Arithmetic is shown so it can be rechecked. American spelling; "we" throughout.

## 1. Top findings

1. Fungicide on canola is the signature July job. Most products are labeled for 20-50% flower, best near 30%, and the window from first flower to 20% can pass in 4-8 days, so spraying clusters hard in a week or two. Canola Council via search summary. https://canolacouncil.org/?p=11854 (SNIPPET; page itself gave 403).
2. Provincial crop reports confirm it in July: "Fungicides are continuing to be applied" (July 8-14, 2025) and "Fungicides and insecticides continue to be applied" where humidity favors disease (July 7-13, 2026). Producers expect to finish fungicide in the coming weeks. https://www.saskatchewan.ca/en/government/news-and-media/2025/july/17/crop-report-for-the-period-july-8-to-july-14-2025 and https://www.saskatchewan.ca/government/news-and-media/2026/july/16/crop-report-for-the-period-july-7-to-13-2026 (OPENED both).
3. Dry years shrink it. In the July 2025 report canola in dry areas was finishing flower early, and the southwest had moderate to severe moisture damage. A dry-year July means fewer fungicide passes (disease risk is moisture-driven) and more haying. (OPENED, same 2025 URL.)
4. Haying is the other big July job, and the provincial numbers give a timeline. First cut baled or silaged: 10% on about July 13 (2026), 28% on about July 20 (2026), 40% on about July 14 (2025), 68% on about July 28 (2025). Cut-and-curing in swath sat at 20-29% in those weeks. So by mid-July roughly a quarter of hay is lying in swaths and a quarter to a third is baled; the rest is standing. (OPENED 2025 x2 and 2026 July 7-13; the July 14-20 and 21-27, 2026 figures are SNIPPET from https://www.saskatchewan.ca/government/news-and-media/2026/july/23/crop-report-for-the-period-july-14-to-july-20-2026.)
5. No combining in July. Both July 2025 reports and the July 2026 report say producers are only "preparing equipment for harvest." Winter wheat or fall rye combining starts in August in a normal year; we should not animate combines before about August 1. (OPENED, URLs above plus https://www.saskatchewan.ca/en/Government/News-and-Media/2025/july/31/crop-report-for-the-period-july-22-to-july-28-2025.) Canola swathing is also August, not July.
6. Insecticide is minor: the 2025 reports name grasshoppers and aphids but no spray program; 2026 mentions insecticides alongside fungicide in wet areas. We treat insecticide as a rare second use of the same ground sprayer, visually identical. (OPENED.)
7. Fixed-wing aircraft dominate Canadian aerial spraying in the West, with helicopters growing; canola is a major aerial crop, and growers like aircraft because there are no wheel tracks and big acreage per day. Demand spikes in wet, high-disease years. No share-of-acres figure was found. https://verticalmag.com/news/canadian-agricultural-sprayers-report-spike-in-demand-for-helicopter-applications/ (SNIPPET).
8. Aerial labels use less water than ground (one product: 20 L/ac aerial vs 40 L/ac ground), which is why aircraft are quick. (SNIPPET, Canola Council summary above.) Air Tractor AT-502 (680-750 shp turboprop) and AT-802 (about 800 US gal hopper) are the type of aircraft in use. https://airtractor.com/aircraft/ (SNIPPET).
9. Windrower: MacDon says field speed up to 29 km/h and road speed up to 45 km/h; headers range to 10.7 m (35 ft), but the M1240 hay-type pairings listed were 4.0-4.9 m (13-16 ft). https://www.macdon.com/en/products/m1-series-windrowers (OPENED). For July hay we use 4.5-5 m cut width; the 30-40 ft figure applies to draper headers on canola swathing in August, not hay.
10. Ground sprayer geometry is solid arithmetic: 120 ft is 36.6 m; at 20 km/h that is 73 ha/h (181 ac/h) at 100% efficiency, about 125 ac/h at roughly 70% field efficiency. A quarter section (160 ac, 64.7 ha, 805 m square) is 22 passes of 805 m, 17.7 km of travel, about 53 min of spraying plus turns, call it 1.0-1.5 h. (UNVERIFIED, our arithmetic.) Deere-class 120 ft sprayers are specced for spray speeds up to about 40 km/h; typical working speed is lower. (SNIPPET from search of https://www.deere.com/en/sprayers/400-600-series/.)
11. Time of day: spraying is wind-limited, so mornings, evenings and calm nights; haying cuts after dew burns off and bales in the afternoon. This comes from general practice, not a source we read. (UNVERIFIED.)

## 2. Per operation

### Ground sprayer (fungicide, occasional insecticide)
- Machine: self-propelled, 90-120 ft boom (27-37 m), tall narrow wheels, travels in the established tramlines (permanent wheel tracks from seeding, spacing equals boom width or a divisor).
- Path: boustrophedon passes parallel to the long field side (or whichever direction the seeder ran), boom folded or raised at the headland, a short 90 degree turn onto the next tramline. At 20 km/h with 805 m passes, each pass is about 2.4 min; the turn is 15-25 s. (UNVERIFIED.)
- Animation function: pass index = floor(t / pass_time), direction alternates, position along the pass is linear, the boom is "on" only inside the field edge. Speed varies 15-25 km/h per machine by hash.
- Look: a green or red cab, a 36 m horizontal boom visible as a thin line from the highway, a faint mist plume downwind. Fungicide use is a fine mist, not a visible cloud, in calm air. Dust: on the field the canopy is full and it is not dusty; dust comes from the gravel approach or a dry headland (UNVERIFIED).

### Aircraft (fixed wing, fungicide)
- Machine: single-engine turboprop ag plane (Air Tractor class), yellow or white, often a pair working from a nearby airstrip or road.
- Path (UNVERIFIED, general ag-aviation practice): passes parallel to the long side at about 3-5 m above the canopy, swath width about 18-25 m, speed about 190-240 km/h (120-150 mph) while spraying, a pull-up at the field end, a procedure turn (or racetrack) back onto an offset track one swath over, often skipping alternate swaths to lose less time in turns. A quarter takes only a few minutes of spraying per hopper load; the plane then returns to the strip to refill (roughly every 10-20 min).
- Animation function: a looping sortie with phases (strip, transit, N passes with pull-up turns, return). The aircraft is a rare event: a few per day at most near any one stretch of road. Spawn it only when fungicide timing is "on" (see section 3 gating).

### Hay: windrower or mower-conditioner
- Machine: self-propelled windrower (MacDon M-series class) or tractor-towed mower-conditioner. Cut width about 4-5 m on hay headers; the crop is laid into a swath roughly 1.5-2.5 m wide.
- Speed: field speed up to 29 km/h per MacDon (OPENED); typical hay field speed 12-20 km/h is our estimate (UNVERIFIED).
- Path: either back-and-forth passes (stripes) or going round and round from the outside in; long hayfields near roads are usually worked in parallel passes. A quarter of 64.7 ha at 4.5 m x 16 km/h x 80% efficiency is about 5.8 ha/h, so about 11 hours. This is a whole-day job, so a driver sees one half-cut field with a fresh stripe pattern. (UNVERIFIED, our arithmetic.)
- Look: cut stripes of paler, lighter-green stubble beside the standing crop; swaths that darken as they cure over 2-4 days. Dust is noticeable on dry days.

### Raking and tedding
- Machine: tractor with a wheel or basket rake, 6-9 m working width; combines two swaths into a single windrow before baling. (UNVERIFIED; no source read.)
- Speed 10-15 km/h (UNVERIFIED). Path is along the windrow direction, parallel to the cut stripes, in the afternoon once swaths are dry.

### Baling and bale hauling
- Round baler: tractor plus baler travels along the windrow at about 8-12 km/h (UNVERIFIED), stops briefly to eject each bale (about 1.2-1.8 m diameter, roughly 1 bale per 150-300 m of windrow, depending on yield). A bale is a point in the animation: appears at a position along the pass and stays.
- Bale hauling: a tractor with a bale-handler or a truck with a flat deck, road speed 40-80 km/h; it moves bales to the yard days after baling. Bales sit in the field for days and weeks first, in staggered lines, which is a static decoration.
- Share by progress (OPENED, section 1 item 4): in mid-July, cut-in-swath and baled-bale decorations are both common; standing hay is the default for the remainder.

### Combining
- None in July in a normal year (OPENED reports). First combines are early August (winter wheat, fall rye, peas, early canola desiccated). Gate by calendar date, with a seeded early-year offset.

## 3. Calibration table

| operation | machine | width | speed | pattern | how common in July | tag |
|---|---|---|---|---|---|---|
| Fungicide | self-propelled sprayer | 27-37 m (90-120 ft) | 15-25 km/h | tramline passes, 22 passes per quarter, 1-1.5 h per quarter | 1-3 visible per 10 km during the 2-week canola bloom window; zero in other weeks | width SNIPPET; speed/pattern UNVERIFIED |
| Fungicide | fixed-wing ag plane | 18-25 m swath | 190-240 km/h, 3-5 m high | long passes, pull-up and turn at ends, refill sorties | 0-1 in view per 10 km; a few a day regionally at peak | UNVERIFIED (type SNIPPET) |
| Insecticide | same sprayer | same | same | same | rare; wet years and grasshopper spots | OPENED (mention only) |
| Cutting hay | self-propelled windrower | 4-5 m (hay headers) | 12-20 km/h, max 29 | stripes or spiral | 1-2 per 10 km on peak days | max speed OPENED; rest UNVERIFIED |
| Raking | tractor and rake | 6-9 m | 10-15 km/h | along windrows | 0-1 per 10 km | UNVERIFIED |
| Baling | tractor and round baler | windrow (about 2 m) | 8-12 km/h | follow windrow, stop to eject | 1-2 per 10 km on afternoons | UNVERIFIED |
| Bale hauling | truck or tractor | n/a | 40-80 km/h road | field to yard | 0-1 per 10 km | UNVERIFIED |
| Hay state | n/a | n/a | n/a | share of hay fields: standing / in swath / baled | about 70/20/10 to 31/29/40 mid-July, by year | OPENED |
| Combining | combine | 9-12 m | 5-8 km/h | n/a | 0 before August | OPENED (absence) |

Time-of-day gating (UNVERIFIED): sprayers active roughly 05:00-10:00 and 18:00-23:00 local with calm wind, and idle in wind over about 15-20 km/h; aircraft early morning and evening; cutting 10:00-20:00 after dew; raking and baling 13:00-21:00. Per-10-km counts above are our estimates for a plausible driver view, not measured.

## 4. Open questions

- No source read gives the share of canola fungicide acres sprayed by air vs ground in Saskatchewan. We guessed ground is the majority and aerial is a visible minority. Worth a look at Statistics Canada or SaskCanola agronomy surveys.
- Aerial speed, swath and height are from general ag-aviation knowledge; we should read the National Aerial Pesticide Application Manual (https://www.canada.ca/en/health-canada/services/consumer-product-safety/pesticides-pest-management/public/federal-provincial-territorial/national-aerial-pesticide-application-manual-millennium-edition-preface.html, SNIPPET only) or an Air Tractor operator guide.
- Raking and baling speeds and swath widths need a manufacturer spec page (Vermeer, New Holland, Case IH round balers; Kuhn rakes).
- Hay and fungicide timing swings a lot by year (2026 hay was about two weeks behind 2025). We need a per-year seed that slides the date, plus a dry-year vs wet-year switch for fungicide.
- Highway 1 passes south-central and southeast cropland with less hay than the northern and eastern areas; the reports do not break out regions for the Regina to Swift Current stretch. We assume fewer bales and more sprayers and plain cereal fields; unverified.
- Dust and mist plumes: no source read. We assume the road gravel is the dust source, not the fields.
