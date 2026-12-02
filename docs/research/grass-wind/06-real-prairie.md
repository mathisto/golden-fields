# 06 - The real Canadian prairie: reference and calibration

Lane 6 of 6. Date of research: 2026-12-01. Revised the same day after the owner shared photos. Scope: plants, light, land, roads, open data.

**Evidence convention.** A URL after a claim means a fetch or search result this session returned that fact. UNVERIFIED means from memory or inference and not confirmed by a page we opened. COMPUTED means we derived it from standard formulas or unit conversion. Several authoritative documents (TAC MUTCDC, Saskatchewan Highway Design Manual, Hillaire's paper, Canola Council pages) were unreachable (403, certificate errors, or compressed PDFs the fetcher could not read), so those items are explicit gaps.

**Revision note (owner photos).** The owner's photos, shot on Highway 1 near Moose Jaw (one shows a "Celebrating 100 Years 1903-2003" city sign), show **canola in full bloom** (bright yellow to the horizon) and **one flax field in bloom** (pale blue). The "gold tips" are the yellow flower clusters on top of a green crop. Canola is now the primary plant, flax secondary, and grasses and cereals are ditch and pasture vegetation. The earlier grass-first ranking is superseded.

---

## 1. Top findings

1. **Primary plant: canola (Brassica napus) in bloom.** Flowers are bright yellow, four petals in a cross, about 17 mm across, on plants to about 100 cm ([Wikipedia: Rapeseed](https://en.wikipedia.org/wiki/Rapeseed)). Saskatchewan seeded about 11.8 M acres of it in 2024 and Manitoba 3.2 M ([StatCan](https://www150.statcan.gc.ca/n1/daily-quotidien/240311/dq240311a-eng.htm)), so square-mile yellow blocks are normal.
2. **Secondary plant: flax in bloom.** Five-petal flowers, usually blue (pale to dark), open in the morning and drop by about midday ([Canadian Encyclopedia via search result](https://thecanadianencyclopedia.ca/en/article/flax)); plants 40-91 cm ([Flax Council growers guide via search result](https://archive.flaxcouncil.ca/wp-content/uploads/2015/02/FCOC-growers-guide-Chapter-4-Growth-and-Development.pdf)). A pale-blue field is the morning look; by afternoon the blue fades.
3. **Bloom dates the drive to July.** Provincial canola flowering was 60% in the week to July 4, 2023 ([SK crop report](https://www.saskatchewan.ca/government/news-and-media/2023/july/06/crop-report-for-the-period-of-june-28-to-july-4-2023)) and 11% in the week to July 1, 2024 (search result summary of the SK crop reports); in a dry 2025 July, canola was already finishing flowering by July 8-14 ([SK crop report](https://www.saskatchewan.ca/government/news-and-media/2025/july/17/crop-report-for-the-period-july-8-to-july-14-2025)). Full bloom lies in roughly the first three weeks of July, swinging one to two weeks by year. Details in section 2.3.
4. **The 1903-2003 sign suggests the drive was in or near 2003 (the centennial year).** Moose Jaw's 1903 city incorporation is UNVERIFIED (memory); the owner's photo metadata, if present, would settle the year and date.
5. **Canola stand is dense and narrow-rowed:** target 5-8 plants/ft2 (about 54-86 plants/m2, COMPUTED), rows 8-12 in (20-30 cm) or narrower ([Canola Council via search result](https://www.canolacouncil.org/media/515841/plant_populations_for_profitability.pdf), [Bayer summary](https://cropscience.bayer.ca/Articles/2021/Canola-Plant-Population)). Flax is far denser: 37-56 plants/ft2 (about 400-600/m2, COMPUTED) ([Manitoba Agriculture](https://gov.mb.ca/agriculture/crops/crop-management/flax-and-solin/index.html)).
6. **Aspen bluffs are parkland, not Moose Jaw.** Trembling aspen is dominant in the aspen parkland, in groves among grassland ([Wikipedia: Aspen parkland](https://en.wikipedia.org/wiki/Aspen_parkland)), a Saskatchewan belt 40-160 km wide (search result). Near Moose Jaw (mixed prairie), trees are mostly farmstead shelterbelts and valley or coulee stands (UNVERIFIED). Still a good tree target: 15-18 m typical height, trembling leaves, clonal sprouting groves ([Wikipedia: Populus tremuloides](https://en.wikipedia.org/wiki/Populus_tremuloides)).
7. **The Prairies are not flat.** Southern Saskatchewan = rolling hills (hummocky till), lake-bed plains, deep meltwater valleys; potholes fill ice-block depressions ([NRCan Geoscape poster](https://bac-lac.wayback.archive-it.org/web/20061103033432/http:/www.geoscape.nrcan.gc.ca/sask/pdf/geoscape_southsask_landscape_e.pdf)). Hummocky slopes generally 4-70% ([CanSIS](https://sis.agr.gc.ca/cansis/nsdb/ecostrat/1999report/surface_form.html), snippet); moraine local relief typically 2-10 m ([USGS I-1420](https://pubs.usgs.gov/imap/i-1420/nm-13/downloads/pdf/I-1420_NM-13Map.pdf), snippet).
8. **The road grid is the scaffold:** 1.6 km sections, 6-mile townships, 24-mile correction lines; 20-30 m road allowances ([Wikipedia: DLS](https://en.wikipedia.org/wiki/Dominion_Land_Survey)).
9. **Highway cross-section reference:** twinned SK highway = 3.7 m lanes, 1.0 m inner and 3.0 m outer shoulders, 32 m median in one variant ([saskatchewan.ca](https://www.saskatchewan.ca/government/public-engagement/past-public-engagement/highway-5-twinning-project)). Canadian lane-marking specs remain a gap (US stand-in: 3 m dash, 9 m gap, 100-150 mm width, [FHWA](https://mutcd.fhwa.dot.gov/HTM/2003/part3/part3a.htm)).
10. **Open calibration data (Open Government Licence - Canada):** HRDEM 1-2 m LiDAR, AAFC Annual Crop Inventory at 30 m (2009 on), National Hydro Network at 1:50,000 or better; section 6.

---

## 2. Plants

### 2.1 Canola (primary)

| Parameter | Value | Status and source |
|---|---|---|
| Flower color / shape | Bright yellow; 4 petals in a cross, alternating with 4 sepals; about 17 mm across | [Wikipedia: Rapeseed](https://en.wikipedia.org/wiki/Rapeseed) |
| Plant height | About 100 cm; canola typically 100-175 cm, SK trial entries 100-117 cm. Use 100-120 cm. | First figure [Rapeseed](https://en.wikipedia.org/wiki/Rapeseed); range and trial from search snippets only (UNVERIFIED in detail) |
| Inflorescence | Indeterminate raceme: opens from the lowest bud upward over days, so a raceme has open flowers in the middle, buds above, young pods below | [Rapeseed](https://en.wikipedia.org/wiki/Rapeseed) |
| Branching | Plants compensate for thin stands by branching; a stand of 1-2 plants/ft2 can yield 60-70% of a 4-8 plants/ft2 stand. Branch count and angle: UNVERIFIED. Starting point for the generator: a main raceme plus 3-6 side racemes in a dense stand. | [Canola Council via search result](https://www.canolacouncil.org/media/515841/plant_populations_for_profitability.pdf) |
| Stand density | 5-8 plants/ft2 target (about 54-86/m2, COMPUTED); advice to aim 7-10/ft2 (75-108/m2); no yield gain above about 8/ft2 | Canola Council, [Bayer](https://cropscience.bayer.ca/Articles/2021/Canola-Plant-Population), search results |
| Row spacing | 8-12 in (20-30 cm); research favors 12 in or narrower | [Bayer row-width summary](https://www.cropscience.bayer.us/articles/bayer/row-width-canola), search result |
| Plant spacing in row | COMPUTED: at 54-86 plants/m2 and 25 cm rows, about 5-8 cm between plants | derived |
| Flowering duration | Whole field 14-21 days; individual plant (napus) about 22 days, juncea up to 30; flowering began 40-49 days after seeding in an SK study | search results incl. [AGRIS record](https://agris.fao.org/search/en/records/65deb9e37c7033e84beb8f99) |
| Open flowers per m2 | NOT sourced. UNVERIFIED. Rough derivation: a few dozen to about 100 open flowers per plant at peak times 54-86 plants/m2 gives roughly 2,000-9,000 per m2. Treat as an order of magnitude; count flowers per known width on the owner's photos instead. | derived |
| Side view | Green stems and leaves below; a thick yellow band in the top 30-50 cm; lower racemes already shed petals and show green pods. UNVERIFIED (matches the owner's "yellow on top of green"). | |
| From above | Near-continuous yellow carpet with small green gaps; rows invisible at bloom. UNVERIFIED. | |
| Wind | Stiff, branched plants move as a low-amplitude shimmer, not the long traveling waves of cereal heads. UNVERIFIED. Lodging resistance varies by variety ([Sask. page](https://www.saskatchewan.ca/business/agriculture-natural-resources-and-industry/agribusiness-farmers-and-ranchers/sask-ag-now/crops/tips-to-selecting-canola-varieties)). | |

Generator note: green stem and leaf column per plant, one main plus several lateral racemes with a bud (top), open yellow flower, young pod (bottom) gradient. Instance flowers as 17 mm four-petal shapes with density from photos.

### 2.2 Flax (secondary)

| Parameter | Value | Status and source |
|---|---|---|
| Flower | 5 petals, usually blue (very light to dark), sometimes white or pale pink; about 3/4 to 1 in (19-25 mm) across (Wikipedia gives 15-25 mm) | [Canadian Encyclopedia](https://thecanadianencyclopedia.ca/en/article/flax), [Minnesota Wildflowers](https://www.minnesotawildflowers.info/flower/common-flax) (search results); [Wikipedia: Flax](https://en.wikipedia.org/wiki/Flax) |
| Daily cycle | Opens early each morning; petals mostly shed by mid-day, so the pale-blue look peaks in the morning | [Flax Council guide](https://archive.flaxcouncil.ca/wp-content/uploads/2015/02/FCOC-growers-guide-Chapter-4-Growth-and-Development.pdf) (search result) |
| Height | 40-91 cm; SK cultivar means 62-73 cm | Flax Council guide; [CFIA variety report](https://active.inspection.gc.ca/english/plaveg/pbrpov/cropreport/fla/app00007690e.shtml) (search results) |
| Branching | Several flowering stems per plant (about 10 in one source); a little flowering continues on late branches | search result |
| Stand | 37-56 plants/ft2 (about 400-600/m2, COMPUTED); seed rate 27-40 lb/acre | [Manitoba Agriculture](https://gov.mb.ca/agriculture/crops/crop-management/flax-and-solin/index.html) |
| Leaves | Slender, lanceolate, 2-4 cm long, about 3 mm wide, glaucous | [Wikipedia: Flax](https://en.wikipedia.org/wiki/Flax) |
| Canopy and wind | Thin wiry stems and fine foliage give a soft blue haze from above and a fast fine shimmer in wind. UNVERIFIED. | |
| Maturity | Bolls turn brown; swath at about 75% brown bolls | [Manitoba Agriculture](https://manitoba.ca/agriculture/crops/crop-management/flax-and-solin/index.html) |

### 2.3 Bloom timing in southern Saskatchewan (dates the drive)

- 2023: canola 60% flowering and flax 56% at stem extension (not yet flowering) in the report week ending July 4; no regional breakdown ([SK crop report](https://www.saskatchewan.ca/government/news-and-media/2023/july/06/crop-report-for-the-period-of-june-28-to-july-4-2023)). By July 10, canola was "beginning to pod" ([report](https://www.saskatchewan.ca/government/news-and-media/2023/july/13/crop-report-for-the-period-of-july-4-to-july-10-2023)). 2023 was an early year.
- 2024: 11% flowering in the week ending July 1 (search result summary).
- 2025: dry-area canola and mustard finishing flowering by July 8-14 ([report](https://www.saskatchewan.ca/government/news-and-media/2025/july/17/crop-report-for-the-period-july-8-to-july-14-2025)).
- 2026: in the week to July 6, some regions showed 34% and 52% flowering (search result; region not matched; [report](https://www.saskatchewan.ca/government/news-and-media/2026/july/09/crop-report-for-the-period-june-30-to-july-6-2026)).
- Synthesis (inference, UNVERIFIED as exact dates): canola **starts late June to early July, peaks about July 5-20, ends late July to early August**, each field blooming 2-3 weeks. Flax lags canola by about one to two weeks (still in stem extension at July 4 in 2023), so **flax bloom peaks about mid to late July**. A photo with canola in full bloom and flax in bloom suggests **about July 10-25**. Exact day needs the photo timestamps. No source gave Moose Jaw-specific dates; southern-region tables are in the full crop report, not fetched.

### 2.4 Grasses and cereals (ditch and pasture vegetation, demoted)

| Plant | Notes | Source |
|---|---|---|
| Barley | Awns up to 160 mm; stems and ears yellow when ripe; SK harvest begins early August (8-17% done mid-August, 2024-2025) | [Wikipedia: Barley](https://en.wikipedia.org/wiki/Barley), [SK crop reports](https://saskatchewan.ca/government/news-and-media/2024/august/15/crop-report-for-the-period-august-6-to-august-12-2024) |
| Smooth brome | 46-91 cm; flowers May-July; introduced | [Wikipedia](https://en.wikipedia.org/wiki/Bromus_inermis) |
| Crested wheatgrass | 30-50 cm; spikes 2-7 cm; widely seeded on marginal land | [Wikipedia](https://en.wikipedia.org/wiki/Crested_wheatgrass) |
| Needle-and-thread | to about 1 m; awn up to 19 cm; dry SW mixed prairie, sandhills | [Wikipedia](https://en.wikipedia.org/wiki/Hesperostipa_comata), [USask](https://teaching.usask.ca/indigenoussk/import/grasses_and_grasslands_native.php) |
| Rough fescue | culms 20-65 cm; SK fescue prairie | [Wikipedia](https://en.wikipedia.org/wiki/Festuca_hallii) |
| Junegrass | 20-70 cm; shiny tan spikelets | [Wikipedia](https://en.wikipedia.org/wiki/Koeleria_macrantha) |
| Foxtail barley | 30-100 cm; greenish or purplish nodding spike; wet ditches | [Wikipedia](https://en.wikipedia.org/wiki/Hordeum_jubatum) |
| Blue grama | burgundy-purple heads at maturity | search result |

Seed-head and straw hex colors: not sourced; sample from the owner's photos.

### 2.5 Aspen bluffs and shelterbelts (next tree target)

- **Species and habit:** trembling aspen, typically 15-18 m tall ([Wikipedia](https://en.wikipedia.org/wiki/Populus_tremuloides)); 50-60 ft per [USask gardening](https://gardening.usask.ca/articles-and-lists/articles-plant-descriptions/trees/trembling-aspen.php); up to 30 m in an Alberta profile (search result). Smooth pale bark with black scars; nearly round leaves on flattened stalks that quiver; spreads by root sprouts into clonal groves; leaves turn yellow in fall. The trembling leaf is an ideal wind-driven shader target.
- **Where:** aspen parkland: groves among prairie grassland, a band no wider than 500 km across the Prairie Provinces, central Saskatchewan and south-central Manitoba, much converted to farmland ([Wikipedia](https://en.wikipedia.org/wiki/Aspen_parkland)). Moose Jaw is south of it (UNVERIFIED).
- **Clump size and spacing:** NOT sourced. Sucker densities 40,000-180,000/ha (mean 80,000/ha), self-thinning by over 65% in four years (search result, region unclear). Mature stem density, bluff area and spacing: UNVERIFIED. Suggested measurement: a canopy height model (HRDEM DSM minus DTM) over a parkland tile gives bluff area, spacing and height distributions.
- **Shelterbelts:** farmers planted tree stands as windbreaks (Wikipedia: Aspen parkland). Species mix and row structure are UNVERIFIED from memory. For the Moose Jaw look, a farmstead shelterbelt is the likelier first tree.

---

## 3. Prairie light and sky

- **Sun angles at 50 N** (COMPUTED from solar declination, no source): noon altitude about 63.4 deg at June 21, 40 deg at equinox, 16.6 deg at December 21. Day length about 16 h at the June solstice, about 8 h at the December one. At 52 N subtract about 2 deg from each. High latitude summer means the sun stays low for a long time near sunrise and sunset, so "golden hour" (altitude under about 6 deg) lasts noticeably longer than at Kansas latitude; cereal harvest-gold light in August arrives with a sun that sets after 8:30 pm local at 50 N (UNVERIFIED, depends on location and time zone).
- **Sky model.** Hillaire, "A Scalable and Production Ready Sky and Atmosphere Rendering Technique," EGSR 2020 / CGF 39(4): LUT-based, composition can change dynamically with no heavy LUT updates, scales mobile to high-end PC by adjusting LUT resolution and ray-march sample counts, reuses a Bruneton-style transmittance table instead of secondary raymarching ([Eurographics](https://diglib.eg.org/handle/10.1111/cgf14050); [SIGGRAPH 2020 slides](https://blog.selfshadow.com/publications/s2020-shading-course/hillaire/s2020_pbs_hillaire_slides.pdf), both via search-result summary; we could not read the PDF text). Author's copy: https://sebh.github.io/publications/egsr2020.pdf (fetch failed, size limit). Community implementations exist: [pl-sky](https://github.com/hoffstadt/pl-sky), [webgpu-sky-atmosphere](https://awesome.ecosyste.ms/projects/github.com%2Fjolifantobambla%2Fwebgpu-sky-atmosphere). Good fit for a WebGPU/TSL compute pass since the LUTs are small textures.
- **Haze and clouds.** Not sourced in this lane. UNVERIFIED from memory: prairie summer skies are dominated by fair-weather cumulus and cumulonimbus anvils; haze is low except with wildfire smoke. Verify with photographs and ECCC cloud climatologies, or ask the owner.
- **Big sky look** comes mostly from the horizon being far (flat or low-relief land plus tall clouds); this is a camera and terrain choice, not a sky-model one.

---

## 4. Landforms

- **Origin.** Ice sheet retreat (about 17,000-8,000 years ago) left a carpet of till; meltwater carved large valleys and left lake-bed plains; buried ice blocks made potholes and sloughs. Southern SK = rolling hills (hummocky till), flat plains (glacial lake floors), long winding valleys such as the Qu'Appelle ([NRCan Geoscape poster](https://bac-lac.wayback.archive-it.org/web/20061103033432/http:/www.geoscape.nrcan.gc.ca/sask/pdf/geoscape_southsask_landscape_e.pdf)).
- **Prairie Pothole Region:** about 800,000 km2 across SK, MB, AB and US states; potholes date to the Wisconsin glaciation, about 10,000 years ago ([Wikipedia](https://en.wikipedia.org/wiki/Prairie_Pothole_Region)). A GIS study of SW Manitoba and SE Saskatchewan found hummocky moraine and till plains hold the most potholes (search snippet from the Esri conference paper: https://proceedings.esri.com/library/userconf/proc98/PROCEED/TO550/PAP524/P524.HTM). Ducks Unlimited gives 2-8 million potholes region-wide, varying with moisture ([DUC](https://www.ducks.ca/places/prairie-pothole-region/), via snippet).
- **Relief and slope.** Hummocky terrain slopes generally 4-70% ([CanSIS](https://sis.agr.gc.ca/cansis/nsdb/ecostrat/1999report/surface_form.html)); local relief of late-Wisconsin moraines typically 2-10 m ([USGS I-1420](https://pubs.usgs.gov/imap/i-1420/nm-13/downloads/pdf/I-1420_NM-13Map.pdf)). Both from search snippets. Hill wavelength (knob-to-knob spacing) is NOT sourced: UNVERIFIED, expect on the order of 100-500 m for hummocky and kilometers for gentle undulating till (from memory). We should MEASURE it from HRDEM (section 5).
- **Pothole density per km2: no source found.** Inference only: tens per km2 in dense hummocky areas (UNVERIFIED). The Water Security Agency, Canadian Wetland Inventory, or a LiDAR-derived wetland layer would give real counts.
- **Large valleys:** Qu'Appelle valley is a meltwater spillway (from the poster). Depth and width not stated; measure from HRDEM.
- **Highways cross it:** Trans-Canada is mostly flat-to-undulating; tight curves are rare (see section 5.1). UNVERIFIED.

---

## 5. Roads and repeating details

### 5.1 Grid and alignment
- DLS: section about 1 mile square; township 36 sections, about 6 miles; baselines about 24 miles apart; correction-line jogs where townships do not align ([Wikipedia](https://en.wikipedia.org/wiki/Dominion_Land_Survey)). Post-1881: a north-south allowance between all sections, east-west only north of sections 7-12, 19-24, 31-36 (so every quarter has access, but east-west roads are 2 miles apart in places).
- Trans-Canada Highway: Highway 1 from Medicine Hat through Regina, Brandon, Portage la Prairie and Winnipeg to Ontario; the Yellowhead (16) crosses a more northerly route through Lloydminster, Saskatoon, Yorkton and meets Highway 1 west of Portage ([Wikipedia](https://en.wikipedia.org/wiki/Trans-Canada_Highway)). That article gives no data on straightness. UNVERIFIED: Highway 1 across southern SK runs largely along survey lines with long tangents and occasional gentle jogs; measure from the National Road Network (section 6).

### 5.2 Highway cross-section
- Twinned SK highway: lanes 3.7 m; inner shoulder 1.0 m; outer shoulder 3.0 m; median 32 m for one option ([saskatchewan.ca](https://www.saskatchewan.ca/government/public-engagement/past-public-engagement/highway-5-twinning-project)). Ditch geometry not in that page.
- Other sources identified but unreadable here: Retzlaff, TAC paper on Saskatchewan lane, shoulder and ditch geometry (https://tac-atc.ca/wp-content/uploads/retzlaff.pdf, fetched, PDF text unreadable), Manitoba TAC supplement index (https://gov.mb.ca/mti/hpd/geometric_design_standards.html), Alberta Highway Geometric Design Guide (https://www.transportation.alberta.ca/Content/docType233/Production/HGDG_chap-a.pdf). A rural grid road document cites an 80 km/h design speed and shoulder elevation 0.8-1.0 m above ground except in cuts ([RM of Corman Park](https://rmcormanpark.ca/DocumentCenter/View/1815/Primary-Grid-Road)). Foreslope (commonly 6:1 on TAC, from memory) is UNVERIFIED.

### 5.3 Lane markings
- Canadian spec not retrieved. TAC publishes MUTCDC, with a 2026 errata (https://www.tac-atc.ca/wp-content/uploads/MUTCDC-Errata-2026.pdf). Ontario's pavement marking spec uses a 10 cm line unit ([Toronto TS 710](https://www.toronto.ca/wp-content/uploads/2024/10/959f-ecs-specs-roadspecs-TS-710-Sep2024.pdf), snippet).
- US analogue: 3 m dashes with 9 m gaps (or similar ratio), normal line 100-150 mm wide ([FHWA](https://mutcd.fhwa.dot.gov/HTM/2003/part3/part3a.htm), snippet). Canadian color convention (yellow centerline, white edge and lane lines) is from memory: UNVERIFIED. Action: obtain MUTCDC Part 3 or a provincial adoption (Sask. or Manitoba) before hard-coding.

### 5.4 Furniture (repeating details)
Grain elevators, fence lines, power poles and field approaches: no sourced dimensions in this lane. UNVERIFIED from memory: wooden poles at 30-50 m spacing, barbed-wire fences with wood posts every few meters along both ditches, shelterbelts on farmsteads on section corners. We should extract from imagery or ask the owner.

---

## 6. Open calibration data (documentation pages only; nothing downloaded)

| Dataset | URL | Resolution / scale | Coverage | License | What to extract |
|---|---|---|---|---|---|
| HRDEM (CanElevation) | https://open.canada.ca/data/en/dataset/957782bf-847c-4644-a757-e383c0057995 | South: 1 m or 2 m LiDAR DTM+DSM, tiles 10 km (1 m) and 20 km (2 m); north: DSM about 2 m. CGVD2013. STAC: https://datacube.services.geo.ca/stac/api/search?collections=hrdem-lidar ; downloads: https://download-telecharger.services.geo.ca/pub/elevation/dem_mne/highresolution_hauteresolution/dtm_mnt/ | Gradual move to full Canada; south of productive forest line | Open Government Licence - Canada | Terrain power spectrum, slope histograms, local relief, hill wavelength, highway-corridor profile, ditch cross-sections (1 m is enough) |
| Annual Crop Inventory (AAFC) | https://open.canada.ca/data/en/dataset/ba2645d5-4458-414d-b196-6303ac06c1c9 | 30 m (2009-2010 maps 56 m); at least 85% overall accuracy target | Prairies from 2009; national from 2011; annual to 2025 | Open Government Licence - Canada | Crop share along the highway, field size and shape distribution, cereal vs oilseed vs grass share (what the driver actually saw) |
| National Hydro Network | https://open.canada.ca/data/en/dataset/a4b190fe-e090-4e6d-881e-b87956c07977 | 1:50,000 or better; GPKG, SHP, FGDB | Canada inland waters | Open Government Licence - Canada | Pothole/slough areas and counts per km2 (lakes and ponds polygons), stream spacing, valley sinuosity |
| National Road Network | not opened this session (the URL tried returned NHN). Search at https://open.canada.ca | UNVERIFIED | UNVERIFIED | UNVERIFIED likely OGL-Canada | Highway tangent lengths, curvature, turn frequency, grid-road spacing |
| CDEM / MRDEM | not opened. UNVERIFIED | | | | Lower-resolution backup |
| Statistics Canada field crops | https://www150.statcan.gc.ca/n1/daily-quotidien/240311/dq240311a-eng.htm | provincial | SK, MB | StatCan open | Crop mix (2024: SK canola 11.8 M ac, wheat 14.2 M, barley 2.8 M; MB canola 3.2 M, wheat 3.3 M, barley 0.40 M) |
| SK Crop Reports | https://saskatchewan.ca/government/news-and-media/2024/august/15/crop-report-for-the-period-august-6-to-august-12-2024 | weekly | SK | Province | Ripening and harvest timeline by week (barley 8-17% harvested mid-August in 2024-2025) |

---

## 7. Calibration table

| Target statistic | Typical value or range | Source | Tunes |
|---|---|---|---|
| Section size / grid spacing | 1.6 km (1 mile); township 9.7 km; road allowance 20 m (post-1881) or 30 m (1871-80 surveys) | [DLS Wikipedia](https://en.wikipedia.org/wiki/Dominion_Land_Survey) | Road/field grid generator, correction-line jogs |
| Correction-line interval | 24 miles (39 km) | same | Road jog generator |
| Lane width | 3.7 m | [SK Hwy 5](https://www.saskatchewan.ca/government/public-engagement/past-public-engagement/highway-5-twinning-project) | Pavement cross-section |
| Shoulders | 1.0 m inner, 3.0 m outer (twinned) | same | Pavement/shoulder mesh |
| Median | 32 m (one option) | same | Divided-highway layout |
| Dash line | 3 m dash / 9 m gap, 100-150 mm width (US value, Canada UNVERIFIED) | [FHWA](https://mutcd.fhwa.dot.gov/HTM/2003/part3/part3a.htm) | Lane-line shader |
| Hummocky slope | 4-70% (class range) | [CanSIS](https://sis.agr.gc.ca/cansis/nsdb/ecostrat/1999report/surface_form.html) | Terrain noise amplitude, upper clamp |
| Moraine local relief | 2-10 m | [USGS](https://pubs.usgs.gov/imap/i-1420/nm-13/downloads/pdf/I-1420_NM-13Map.pdf) | Terrain amplitude |
| Hill wavelength, pothole density, valley depth | MEASURE from HRDEM and NHN (not sourced) | HRDEM, NHN pages above | Terrain frequency, pothole placement |
| Canola plant | about 100-120 cm; flower 17 mm, 4 petals, bright yellow | [Rapeseed](https://en.wikipedia.org/wiki/Rapeseed) | Primary crop plant and flower instances |
| Canola stand | 54-86 plants/m2 (5-8/ft2); rows 20-30 cm | Canola Council, Bayer (search results) | Crop placement density and row layout |
| Canola bloom window | start late June to early July, peak about July 5-20, 2-3 weeks per field | [SK crop report 2023](https://www.saskatchewan.ca/government/news-and-media/2023/july/06/crop-report-for-the-period-of-june-28-to-july-4-2023) and others | Seasonal state, drive date |
| Flax plant | 40-91 cm; flower 19-25 mm, 5 petals, pale to dark blue; opens morning, shed by midday | Flax Council guide, Minnesota Wildflowers (search results) | Secondary crop, time-of-day color |
| Flax stand | 400-600 plants/m2 (37-56/ft2) | [Manitoba Agriculture](https://gov.mb.ca/agriculture/crops/crop-management/flax-and-solin/index.html) | Flax density |
| Aspen tree height | 15-18 m typical | [Wikipedia](https://en.wikipedia.org/wiki/Populus_tremuloides) | Tree generator |
| Aspen clump size and spacing | MEASURE from an HRDEM canopy height model (not sourced) | HRDEM | Bluff placement |
| Barley awn length (field cereal) | up to 160 mm | [Barley](https://en.wikipedia.org/wiki/Barley) | Secondary cereal geometry |
| Needle-and-thread awn | up to 19 cm, stems about 1 m | [Hesperostipa](https://en.wikipedia.org/wiki/Hesperostipa_comata) | Native grass variant |
| Rough fescue | culms 20-65 cm | [Festuca hallii](https://en.wikipedia.org/wiki/Festuca_hallii) | Native grass height |
| Crested wheatgrass | 30-50 cm, spikes 2-7 cm | [Wikipedia](https://en.wikipedia.org/wiki/Crested_wheatgrass) | Roadside grass |
| Smooth brome | 46-91 cm | [Wikipedia](https://en.wikipedia.org/wiki/Bromus_inermis) | Roadside grass |
| Ripening window | Barley harvest begins early Aug; 8-17% done by mid-Aug (2024-2025) | [SK crop report](https://saskatchewan.ca/government/news-and-media/2024/august/15/crop-report-for-the-period-august-6-to-august-12-2024) | Seasonal color timeline (green to gold) |
| Crop mix | SK: wheat 14.2 M, canola 11.8 M, barley 2.8 M acres | [StatCan](https://www150.statcan.gc.ca/n1/daily-quotidien/240311/dq240311a-eng.htm) | Field-type weights |
| Solar noon altitude at 50 N | 63.4 / 40 / 16.6 deg (June / equinox / Dec) | COMPUTED | Sky/sun presets |
| Seed-head hex colors | NOT sourced; measure from reference photographs (we should sample, not guess) | n/a | Gold material |

Gap list for follow-up: MUTCDC Part 3 values; Saskatchewan Highway Design Manual (foreslope, ditch depth); National Road Network page; cloud and haze climatology; pothole density; seed-head color hex values.

---

## 8. Questions for the owner

1. **Do the photos carry date metadata (EXIF) or dated filenames?** It fixes the year and day, so the bloom stage (peak, fading, podding) and the light. It also tests the 2003 guess from the sign.
2. **In the photos, could you see crop rows, or was the canola one continuous yellow carpet?** Sets row visibility and density in the generator.
3. **How tall was the canola against a fence, car or person?** Pins height (100-120 cm assumed).
4. **Was the flax blue all day, or only in the morning?** Flax petals shed by midday, so time of day changes its color.
5. **Sky, driving direction and hour?** Sets sun angle, haze and backlight on the flowers.
6. **Was Highway 1 twinned at Moose Jaw then, and were shelterbelts, farmstead tree rows, grain elevators or power poles in view?** Decides the first tree (shelterbelt vs aspen bluff) and the road furniture.
7. **Did you see aspen bluffs on the wider trip (east into Manitoba or north), or only shelterbelts?** Tells us where aspen belongs.
