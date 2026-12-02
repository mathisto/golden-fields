# Roadside furniture on a rural Saskatchewan divided highway (Hwy 1)

Scope: what lines the Trans-Canada (Hwy 1), four-lane divided, flat prairie, 110 km/h, and what we can model from it: sizes, heights, offsets, spacing, colors, and how often a driver passes each kind. Tags: OPENED (we fetched and read the page), SNIPPET (seen only in a search result), UNVERIFIED (general MUTCDC/TAC/practice knowledge or inference, not confirmed by a source we read).

Honest status: the Saskatchewan Traffic Control Devices Manual (STCDM), the Highway Sign Manual and Design Manual Part 2 are on publications.saskatchewan.ca but we could not open them (a certificate error on the API download, and a 404 on the SARM manual). Almost every number below is therefore UNVERIFIED or borrowed from US MUTCD / Alberta / Newfoundland, which share the MUTCDC conventions. Treat the calibration table as a starting guess to check against Street View and photos, not as a standard.

## 1. Top findings

1. Hwy 1 is a four-lane divided highway, 110 km/h on the open route, 653.6 km long, with a few controlled-access sections. Median width is not stated. OPENED. https://en.wikipedia.org/wiki/Saskatchewan_Highway_1
2. Hwy 1 uses its own shield marker, and exit numbers count up westward from the Manitoba border (0 at the border). OPENED. Same URL. We draw a generic shield, no logo.
3. Crossroad delineators are real Saskatchewan practice: triangular reflective markers on both sides of the stop-sign post on side roads, and the count encodes the road class (3 for provincial highways, grid roads, community access; 2 for main farm access and improved all-weather roads; 1 for minor rural roads). Color not stated on the page. OPENED. https://sgi.sk.ca/handbook/-/knowledge_base/drivers/crossroad-delineators
4. Shoulder rumble strips exist on some Saskatchewan highways, in some cases on the centerline too; Sask ran a centerline pilot on Hwy 11 in 2001 (about $400/km to install). SNIPPET. https://www.saskatchewan.ca/government/news-and-media/2001/november/22/rumble-strip-pilot-project and https://sgi.sk.ca/handbook/-/knowledge_base/drivers/lane-selection
5. We found no source for a cable barrier in the Hwy 1 median. Alberta runs high-tension cable in its medians (Hwy 2, Hwy 1 west of Calgary); Saskatchewan's 2022 Hwy 3 project used a concrete median barrier near Prince Albert. For Hwy 1 we assume a wide grassed median with no barrier except at bridges and interchanges. SNIPPET/UNVERIFIED. https://www.alberta.ca/high-tension-cable-barriers ; https://www.saskatchewan.ca/government/news-and-media/2022/november/25/highway-3-twinning-project-complete-near-prince-albert
6. The twinning (Hwy 1 east Indian Head to Manitoba, 168 km; west Gull Lake to Alberta, 108 km) finished 2005-2007, so most of the road is 2000s-era design: grassed median, paved shoulders. SNIPPET. https://www.saskatchewan.ca/government/news-and-media/2005/june/29/twinning-work-continues-on-highway-1-east
7. Delineator posts, per US MUTCD and the MUTCDC family: tangent spacing 60-160 m, top reflector 1.2 m above the near pavement edge, 0.6-2.4 m outside the shoulder edge, and on a divided highway white on the right, yellow on the left (median side). On curves spacing shrinks (S = 1.7 sqrt(R-15)). SNIPPET (US). https://mutcd.fhwa.dot.gov/HTM/2009/part3/part3f.htm ; https://dot.ca.gov/-/media/dot-media/programs/safety-programs/documents/ca-mutcd/2026/2026-camutcd-2026-3g-a11y.pdf
8. Newfoundland's manual says delineator spacing varies with regulatory speed, in line with the MUTCDC; we did not read the table (the PDF would not parse). SNIPPET. https://www.gov.nl.ca/ti/files/708-March-2022.pdf
9. Whether Sask Hwy 1 has continuous delineators on tangents is UNVERIFIED. Our memory of Prairie highways is that they mostly do not: delineators or guide posts appear at curves, ramps, culvert and bridge approaches, and gaps in guardrail. Flag for a Street View check.
10. Saskatchewan's province-wide signing manual for municipalities points to the STCDM for installation detail, which is the authority to chase next. SNIPPET. https://sarm.ca/wp-content/uploads/2022/03/rural-municipal-traffic-signing-manual.pdf

## 2. Per item

**Delineators / guide posts.** Flexible or rigid white post, about 1.2-1.5 m tall, with a small rectangular reflector (white right, yellow left on divided roads; a US convention that the MUTCDC adopts for medians: UNVERIFIED for SK). On a four-lane divided road the median-side posts would be yellow. If present on Hwy 1 they are sparse, so we make them a low-density option, dense on curves and interchange ramps (ramps: 30 m in the US manual). SNIPPET (US numbers).

**Distance / kilometer markers.** Saskatchewan highways carry small reference markers and exit numbers in km (the exit scheme on Hwy 1 is OPENED via Wikipedia). The marker design (small green or white panel, post height about 1.5 m, every 1 km or 5 km) is UNVERIFIED. We model a small post every 1 km on the right shoulder.

**Regulatory signs.** Speed limit (white rectangle, black numerals, "110") on a highway of this class is probably the larger size, roughly 750 x 900 mm or 900 x 1100 mm, on a single post at about 1.5-2.0 m to the bottom edge in rural areas, 2-3 m lateral offset from the pavement edge (the shoulder edge, so the sign sits beyond the shoulder). Repeated after each interchange or major intersection, and after entering a municipality: so about every 10-25 km. UNVERIFIED. Median-side repeats are rare; we place signs on the right only, plus a few on the median side at interchanges.

**Guide signs.** Green with white text and border. Distance-to-destination ("Regina 80") is a wide rectangle, about 1.8-2.4 m wide by 0.9-1.2 m tall, mounted on two posts or one wide post, bottom edge about 1.5-2.0 m up, about 3 m from the edge of the pavement. Placed just after each interchange, about every 15-40 km on the open road. Advance exit signs ("Exit 25, 1 km" / "2 km") at 2 km, 1 km and at the gore. UNVERIFIED sizes; placement pattern consistent with MUTCDC practice.

**Route markers.** Hwy 1 shield: a square, about 600-750 mm, with a green background panel under the number for the TCH mark. We only draw a generic shield with "1". Confirmed to exist (OPENED, Wikipedia). Posted after each interchange and intersection, so every 10-30 km.

**Warning signs.** Yellow diamond. Deer/wildlife (an animal silhouette) on 900 mm diamonds at documented collision spots, UNVERIFIED density: a few per 100 km. "Intersection ahead" and "Stop ahead" are not used on the divided mainline; instead, the side-road approach carries a stop sign. Truck-entrance and "slow vehicles" signs appear near accesses: UNVERIFIED.

**Intersections with grid roads.** On the highway side the typical rural pattern is a median crossover with a left-turn bay or a full at-grade intersection with a large "Intersection" ID panel, advance warning signs, and cross road name blades (green, white text). On sections where Hwy 1 is expressway, crossings are at selected 3-8 km spacing with other grid roads closed or looped through frontage roads. UNVERIFIED spacing; Sask grid roads are a mile (1.6 km) apart on section lines, so the closure rate is the thing to model.

**Stop signs on side roads.** Red octagon, 750 or 900 mm on a rural highway approach, bottom edge about 1.5-2.0 m, post about 2-3 m off the road edge, with three crossroad delineators beside it for a provincial highway or grid road (OPENED, SGI; the delineator color is not given). Stop bar and stop-ahead in advance. UNVERIFIED sizes.

**Guardrail.** W-beam (galvanized steel, about 0.75 m rail height; end terminal flared or crash-cushion) guards bridge approaches and abutments, steep fills near culverts, and the gore of interchange ramps; the rail runs about 30-60 m before each structure. Reflectors on the rail tops at about 4 m or 8 m spacing (Alberta bulletin; we could not open it). UNVERIFIED for SK. Cable barrier in the Hwy 1 median: no evidence (finding 5); we leave it out and note Alberta analogues.

**Rumble strips.** Milled shoulder-edge strips (right shoulder, and the median shoulder) are likely on the twinned sections (SNIPPET, Sask Driver's Handbook states "some highways"). Typical geometry: 300-400 mm wide, 12-15 mm deep, 200-300 mm spacing, set just outside the edge line, with a gap at accesses. UNVERIFIED for SK; the pattern is a quick sound/visual cue, not a geometry we need to model exactly: a thin dashed strip in the normal map is enough.

**Shoulders.** Right shoulder paved, about 2.5-3.0 m, with a gravel/grass backslope; median shoulder paved about 1.0-1.5 m (UNVERIFIED, common for TAC rural arterials; TAC Geometric Design Guide not opened). Lanes 3.7 m. Median grassed, wide: the older twinned stretches are likely 20-30 m or more (UNVERIFIED), which matters for the look: the opposing carriageway reads as a separate road.

**Culverts and approaches.** Corrugated steel pipe, 0.6-1.2 m diameter, with beveled ends visible in the ditch at every field approach and at each section-line crossing; a driver sees the ditch dip and a pair of ends. Field accesses on a divided highway are gravel pads, 8-12 m wide, with a culvert under the pad every 0.8-1.6 km on the right side (UNVERIFIED). Large culvert headwalls get guardrail or are crash-treated. Approaches carry no sign unless an intersection.

**Counts per km (driver's view, one direction).** Rough values for design only (UNVERIFIED): field accesses and culvert ends 0.6-1.2 per km; delineator on curves/ramps only; reference marker 1 per km; regulatory/route sign about 0.05-0.1 per km; distance guide sign about 0.03-0.07 per km; wildlife sign 0.02-0.05 per km; interchange or at-grade crossing 0.2-0.4 per km; bridge with guardrail about 0.05-0.15 per km.

## 3. Calibration table

| item | size | height | offset from edge line | spacing | color | tag |
|---|---|---|---|---|---|---|
| Delineator post | 80-100 mm post, reflector 75 x 150 mm | 1.2 m to top reflector (1.2-1.5 m post) | 0.6-2.4 m beyond shoulder edge | 60-160 m tangent; 30 m ramps; S = 1.7 sqrt(R-15) on curves | white right, yellow left (median) | SNIPPET (US); SK use UNVERIFIED |
| Crossroad delineators | triangular | on the stop post | at the side road stop sign | 3 per provincial/grid post | not stated | OPENED (count) |
| Reference marker | small panel | about 1.5 m | at shoulder edge | 1 km | green/white (guess) | UNVERIFIED |
| Speed limit 110 | 750 x 900 mm or larger | 1.5-2.0 m bottom edge | 2-3 m | 10-25 km | white, black text | UNVERIFIED |
| Distance guide sign | 1.8-2.4 x 0.9-1.2 m | 1.5-2.0 m bottom | about 3 m | 15-40 km | green, white text | UNVERIFIED |
| Route shield | 600-750 mm | on the post | same as guide | 10-30 km | generic: black on white, green panel | OPENED (exists) |
| Wildlife warning | 900 mm diamond | 1.5-2.0 m | 2-3 m | a few per 100 km | yellow, black | UNVERIFIED |
| Stop sign | 750-900 mm octagon | 1.5-2.0 m | 2-3 m | per side road | red, white | UNVERIFIED |
| W-beam guardrail | 0.3 m rail face | rail top about 0.75 m | beyond shoulder | at bridges/culverts, 30-60 m runs | galvanized gray | UNVERIFIED |
| Median cable barrier | 4 cables | about 0.6-0.9 m | center of median | none expected | steel | no SK evidence |
| Shoulder rumble strip | 300-400 mm wide, 12-15 mm deep | flush | outside edge line | cut 200-300 mm | pavement | SNIPPET (exists) |
| Right shoulder | 2.5-3.0 m paved | flush | n/a | continuous | gray | UNVERIFIED |
| Culvert pipe | 0.6-1.2 m dia | invert in ditch | in ditch | every 0.8-1.6 km | galvanized | UNVERIFIED |
| Field approach | 8-12 m gravel pad | flush | n/a | 0.6-1.2 per km | tan | UNVERIFIED |

## 4. Open questions

- Fetch the STCDM and Highway Sign Manual from publications.saskatchewan.ca (the API download failed on a certificate error; try a browser tool) and replace the UNVERIFIED sign sizes and offsets.
- Does Hwy 1 use continuous tangent delineators, or only curve and structure delineators? A Street View pass or Matt's road-trip photos in `reference/drive/` can answer this (we do not copy them).
- Median width and median shoulder width on the twinned sections; any median guardrail at overpasses. TAC Geometric Design Guide not opened.
- The color of crossroad delineators in Saskatchewan (red toward the highway? white?).
- Reference marker design on Sask highways: size, color, spacing.
- Rumble strip geometry and extent on Hwy 1 (right, left, centerline, intermittent at accesses).
- Where Alberta's cable barrier program stops at the border, and whether Sask has copied it on any rural divided highway.
