# Prairie sky in July: what the real sky does, in numbers

Lane 4 of 4. Researched 2026-12-02.

**Method.** WebSearch plus WebFetch against primary sources where they would open. Status tags used below:
VERIFIED = we opened the URL and read the number; DERIVED = we computed it (formula and inputs stated);
UNVERIFIED = a search snippet or memory only, never opened. Honest gaps: no source we could open gave a Saskatchewan
July cumulus-base climatology, a prairie July AOD mean, or an Environment Canada sky-cover normal. Several PDFs
(Betts et al. prairie papers, the BOREAS sunphotometer guide, Preetham et al.) came back as compressed streams the
fetcher could not decode, so their numbers are not used as verified. The owner's private photos were not used; only
the notes in `reference/README.md` were read.

## 1. Top findings

1. **Cumulus base rises about 1 km to about 2 km across the day, and cover peaks early.** The only multi-year
   radar and ceilometer record we could read (ARM Southern Great Plains, five summers, fair-weather days) shows base
   about 0.8-1.1 km at 10:00 CST, about 1.8-2.3 km by 15:00-18:00, tops about 2.0-2.7 km, cloud fraction about 0.2-0.4
   peaking 12:00-14:00 then falling. That is Oklahoma, so treat it as an analog for the prairies, not a measurement.
2. **Fair-weather cumulus are small and exponentially distributed.** Chord length follows F = A exp(-B l) with B about
   0.93-1.1 per km, so mean width about 1 km, most clouds under 1.5 km, a long tail to 4-6 km. Thickness divided by
   width (aspect ratio) mostly 0.25-2, so typical clouds are 0.3-1.5 km thick and roughly as tall as they are wide.
3. **Cloud streets are real and predictable.** Roll spacing is about 3 times the boundary-layer depth (observed range
   2 to 6, sometimes 10), aligned with the mean boundary-layer wind shear. A 1.5-2 km deep layer gives streets about
   4-6 km apart.
4. **Lightning is common but not constant.** Regina averages 30.1 days a year with lightning within 25 km
   (1999-2018); Winnipeg 32.1, Brandon 32.8, Saskatoon 27.0, Swift Current 31.0. July is the national lightning peak.
   Roughly one afternoon in six to eight in July has an anvil somewhere in view; most are fair-weather or stratiform days.
5. **High cloud (cirrus) sits at 5-13 km in temperate latitudes** (WMO Cloud Atlas), low cloud from the surface to 2 km,
   mid cloud 2-7 km. Our cumulus layer lives entirely in the low band.
6. **Sun geometry at Regina in July:** noon elevation 62.7 degrees on July 1, 58 degrees on July 31; sunrise azimuth
   about 51 to 59 degrees (northeast), sunset mirrored (northwest); day length 16.4 h falling to 15.4 h. In early July
   astronomical night never arrives: civil twilight about 45 min, nautical about 110 min, and the north stays glowing all night.
7. **The air is usually clean, except when smoke arrives.** Clean-continental turbidity fits T about 2-3
   (Preetham scale). Wildfire smoke is now the main air-quality problem in western Canada, so a smoke-haze preset is
   worth building as a separate mood, not a default.

## 2. Per topic

### 2.1 Cloud cover climatology
- **Average July cloud fraction, Regina: about 53 percent** (1991-2020), but that figure is modeled by NASA POWER,
  not observed; the page says so. Treat as a rough central value, not an Environment Canada normal.
  https://www.climate-zone.com/climate/ca/regina (VERIFIED as read; weak as a source). A competing 23 percent figure
  from whereandwhen.net could not be reconciled and is discarded (UNVERIFIED).
- Betts et al. use 55 years of hourly visual opaque cloud (tenths) at 11 prairie stations. In the warm season (May-Sept)
  total opaque cloud peaks 14-16 LST; July and August have less cloud than May-June; the low-cloud maximum comes about
  an hour before the 15 LST temperature maximum. https://www.frontiersin.org/articles/10.3389/feart.2016.00001 (VERIFIED,
  figure values not extractable).
- The owner's photos show decks and fields with blue gaps, which fits a monthly mean near 0.5 with high day-to-day spread.
  Practical split for a day generator (our assumption, not sourced): clear-to-scattered 35 percent, broken cumulus or
  stratocumulus 40 percent, overcast or storm 25 percent.

### 2.2 Cumulus base and depth
- Rule of thumb: LCL about 125 m per degree C of dew-point depression (DERIVED, textbook formula, no URL opened). A
  July afternoon with 27 C and 40 percent relative humidity (dew point about 12 C) gives about 1.9 km. Dry prairie
  afternoons can reach 3 km; humid canola country after rain can sit near 1.2 km.
- Betts and coauthors use LCL as a proxy for cloud base, note cropping instead of summer fallow lowered cloud base and
  raised humidity, and find a drought-to-wet cloud-cover swing of about 7 percent. Same Frontiers URL plus the abstract
  hits from the search (the PDF itself was unreadable: UNVERIFIED detail).
- ARM SGP summers 2000-2004, fair-weather days selected by: little cloud early, base 1-3 km, top under 6 km. Hourly
  composites: base about 0.8-1.1 km at 10 CST rising to about 1.6-2.3 km at 15-17 CST; tops 1.5-2.1 km at 10 CST rising to
  2.3-2.7 km by 13 CST then flat; so thickness shrinks through the day. Cloud fraction 0.2-0.4.
  https://arm.gov/publications/proceedings/conf16/extended_abs/berg_lk.pdf (VERIFIED, read from the rendered pages).
- Forced versus active cumulus: forced clouds are thinner than 300 m; active clouds are 2-3 times deeper and wider and
  appear in 56-58 percent of the early afternoon but 36 percent late; mean cumulus cover at SGP is about 12.5 percent.
  (UNVERIFIED: search snippet of https://www.arm.gov/research/highlights/630, page returned 404 on fetch.)

### 2.3 Sizes, spacing, shape
- Chord length fit parameter B = 0.93 to 1.1 per km by year (2000-2004), A about 1; mean chord about 1 km. Diurnal mean
  chord 0.6-0.9 km at 10 CST, 1.0-1.5 km midday, roughly constant after. Same Berg PDF (VERIFIED).
- Joint distribution: peak density near 0.3-0.6 km wide and 0.3-0.7 km thick; tail to 3 km wide and 2 km thick.
  Aspect ratio 2.5-3 at 10:00 falling to about 1 by 16:00 (clouds get relatively flatter). Same PDF (VERIFIED).
- Smallest clouds are about 100 m across. https://www.arm.gov/news/facility/post/54471 (VERIFIED).
- Streets: wavelength about 3 times boundary-layer depth, aligned with the shear vector; over land the narrow mode has
  aspect ratio 1-4. https://glossary.ametsoc.org/wiki/Horizontal_convective_rolls (403 on fetch, so UNVERIFIED snippet);
  range 2:1 to 6:1 from the Wikipedia article, https://en.wikipedia.org/wiki/Horizontal_convective_rolls (UNVERIFIED, snippet).
- Spacing between clouds follows from cover: at 0.2-0.4 cover and 1 km mean width, centers are roughly 1.5-2.5 km apart
  (DERIVED, assuming near-circular footprints).

### 2.4 Cirrus and other levels
- WMO Cloud Atlas Table 6: temperate high 5-13 km, middle 2-7 km, low surface to 2 km. Tropical high is 6-18 km.
  https://cloudatlas.wmo.int/en/some-useful-concepts-levels.html (VERIFIED). The WMO observing guide gives 6-12 km as a
  rounder temperate high band (UNVERIFIED snippet).
- Our reference photos show cirrus streaks; use 8-10 km, thin (0.5-1.5 km), mostly ice, with strong sun glow near the
  disk. These are our choices inside the verified band.

### 2.5 Diurnal cycle
- Morning: clear or residual stratiform, boundary layer growing, first forced cumulus around 10:00 local standard time
  with base near 1 km (SGP). Cover peaks 12:00-14:00 CST (SGP). Opaque cloud (all types, prairie stations) peaks 14-16 LST.
  Evening: cover falls after 15:00; Regina daylight saving time is not used, so civil clock equals CST all year
  (DERIVED from the sun path: solar noon 13:00 clock at Regina, see 2.8).
- Dissipation: thermals fade as the sun gets low; the sheared remnants flatten into thin sheets that catch orange light
  from below the cloud deck, which matches the sunset reference.

### 2.6 Thunderstorms
- Days with lightning within 25 km (1999-2018): Regina 30.1, Winnipeg 32.1, Brandon 32.8, Saskatoon 27.0, Swift Current
  31.0. https://www.canada.ca/en/environment-climate-change/services/lightning/statistics/activity-canadian-cities.html
  (VERIFIED). Prairie season May-September, July peak nationally (UNVERIFIED snippet, same ECCC site). Southern
  Saskatchewan and Manitoba are the northern extension of the Great Plains lightning area (UNVERIFIED snippet).
- Renderer use: 1 in 6 to 1 in 8 July days gets a tall cumulonimbus (base 1.5-2 km, top 10-12 km, anvil) in the
  late afternoon; the rest never exceed about 3 km tops. Anvil height is our inference from the WMO band.

### 2.7 Haze, smoke, aerosol
- **No verified prairie AOD mean.** Bratt's Lake (50.2 N, 104.2 W, 600 m) has a sunphotometer record 2001-2012 in EBAS, but
  the file we opened held metadata and no values. https://thredds.nilu.no/thredds/ncml/ebas_doi/3Q/TV/M7/3QTV-M7ZE.nc
  (VERIFIED metadata only).
- A BOREAS campaign (northern Saskatchewan and Manitoba, 1994-96) reports median 500 nm optical thickness about 0.12 in a
  low-fire year. Source is a search snippet; the guide PDF would not decode. UNVERIFIED.
  https://daac.ornl.gov/BOREAS/guides/RSS11_Sun_Photo.html (page opened; AOT table not readable).
- Smoke: NASA reports increasing wildfire smoke in the western provinces since the 2010s, with peak Canadian AOD in 2023
  (UNVERIFIED snippet). Treat AOD 0.1-0.2 as a clean day, 0.3-0.6 as ordinary smoke haze, 1.0 or more as an orange-sun
  episode (our working bands from general knowledge, UNVERIFIED).
- Sky model parameter: Preetham turbidity T is usable from about 1.7 (exceptionally clear) to 10; a renderer's default
  is 2.0, and the model breaks below 1.3. https://courses.cs.duke.edu/fall01/cps124/resources/p91-preetham.pdf (opened,
  not decodable; numbers from search snippets of renderer docs, UNVERIFIED). Prairie default: T = 2.5.

### 2.8 Sun and twilight at Regina (50.45 N)
- Our calculation (NOAA low-order declination series, refraction -0.833 degree, node script): July 1 noon elevation 62.7,
  day 16.39 h, sunrise azimuth 51; July 15 noon 61.2, 16.05 h, azimuth 53; July 31 noon 58.0, 15.38 h, azimuth 59.
  Twilight after sunset: civil 45/43/40 min, nautical 112/104/92 min; astronomical twilight does not end until
  late July (164 min on July 31). DERIVED.
- Cross-check: Gaisma sun-path chart for Regina gives June solstice sunrise 04:47 az 50, sunset 21:14 az 309, noon
  about 62 degrees; July 21 sunrise 05:11 az 55, sunset 20:58 az 304, noon about 59 degrees, day length about 15 h 47 m.
  https://www.gaisma.com/en/location/regina.html (VERIFIED, agrees with our numbers within 1-2 degrees).
- Regina solar noon is about 13:00 clock time (same source); the 12:47 solar noon on Dec 2 comes from
  https://www.timeanddate.com/astronomy/canada/regina (VERIFIED, winter equation-of-time only).

### 2.9 How observers describe it
- No verified citation. The owner's own notes say layered cumulus and stratocumulus with blue gaps and dead-flat
  horizons. For the renderer, the 50 km horizon is the key: a flat plain shows cumulus bases converging toward a vanishing
  line, so base height must stay constant across the sky and cloud tops grow with perspective, with no hills to interrupt.

## 3. Calibration table

| Parameter | Value | Units | Source | Status |
| --- | --- | --- | --- | --- |
| Cumulus base height, morning | 0.8-1.1 | km AGL | ARM SGP Berg 2006 | VERIFIED (analog) |
| Cumulus base height, afternoon | 1.6-2.3 | km AGL | ARM SGP Berg 2006 | VERIFIED (analog) |
| Base height rule | 125 x (T - Td) | m | textbook LCL rule | DERIVED |
| Cumulus top height | 2.0-2.7 | km AGL | ARM SGP Berg 2006 | VERIFIED (analog) |
| Layer thickness (renderer slab) | 0.3-1.5 | km | Berg aspect ratio 0.25-2 | DERIVED |
| Forced cumulus thickness | < 0.3 | km | ARM highlight 630 | UNVERIFIED |
| Cloud width, mean | 1.0 | km | Berg fit, B about 1/km | VERIFIED |
| Cloud width, exponential rate B | 0.93-1.1 | 1/km | Berg 2006 Table 1 | VERIFIED |
| Cloud width, minimum | 0.1 | km | ARM news 54471 | VERIFIED |
| Aspect ratio (thickness / width) | 0.25-2, mean about 1 | none | Berg 2006 | VERIFIED |
| Cloud cover, fair-weather peak | 0.2-0.4 | fraction | Berg 2006 | VERIFIED (analog) |
| Cloud cover, July mean | 0.5 | fraction | NASA POWER via climate-zone | VERIFIED but modeled |
| Cumulus cover peak hour | 12:00-14:00 | clock CST | Berg 2006 | VERIFIED (analog) |
| Total opaque cloud peak | 14-16 | LST hours | Betts 2016 | VERIFIED |
| Cloud street spacing | 3 x boundary-layer depth (2-6) | km | AMS glossary / Wikipedia | UNVERIFIED |
| Street orientation | along mean shear vector | - | AMS glossary | UNVERIFIED |
| Cirrus height | 8-10 (band 5-13) | km | WMO Cloud Atlas | VERIFIED band |
| Mid cloud (altocumulus) band | 2-7 | km | WMO Cloud Atlas | VERIFIED |
| Days with lightning, Regina | 30.1 | days/year | ECCC 1999-2018 | VERIFIED |
| Cb day frequency, July | 0.12-0.18 | fraction of days | our inference | DERIVED |
| Solar noon elevation, July 1 | 62.7 | degrees | node computation | DERIVED |
| Solar noon elevation, July 31 | 58.0 | degrees | node computation | DERIVED |
| Sunrise / sunset azimuth, July 1 | 51 / 309 | degrees from N | node computation, Gaisma | DERIVED, cross-checked |
| Day length, July 1 / 31 | 16.4 / 15.4 | hours | node computation | DERIVED |
| Civil / nautical twilight, July 1 | 45 / 112 | minutes | node computation | DERIVED |
| Aerosol optical depth, clean day | 0.1-0.15 | at 500 nm | BOREAS snippet | UNVERIFIED |
| Aerosol optical depth, smoke | 0.3-1.0+ | at 500 nm | our band | UNVERIFIED |
| Preetham turbidity, default | 2.5 (valid 1.7-10) | none | renderer docs | UNVERIFIED |
| Mie density multiplier | AOD / 0.1, so 1.0 clean, 3-10 smoke | none | mapping | DERIVED |

**Mapping to renderer parameters.**
- Coverage: draw cover from the day type, 0.2-0.4 for fair-weather cumulus, 0.8-1.0 for stratocumulus decks.
- Base height: 1.0 km at 09:00 rising to about 1.9 km at 15:00; stratocumulus deck 0.8-1.5 km.
- Layer thickness: slab 0.3-1.5 km, thinner late in the day; cumulonimbus is a separate tall slab.
- Cloud scale: noise feature size 1 km mean with an exponential size spread; streets 3 x layer depth.
- Turbidity and Mie: T = 2.5 and Mie density 1.0 default; smoke preset T 6+ and Mie 3-10 with warmer sun color.

## 4. Open questions

1. **A real prairie base-height record.** Betts et al. prairie papers (Frontiers 2016, JGR 2014) and ECCC station
   ceiling data would replace the Oklahoma analog. We could not read them; the next lane should open the PDFs with a
   proper text extractor or pull ECCC hourly ceilings for Regina and Winnipeg July.
2. **Prairie AOD.** Pull Bratt's Lake AERONET monthly July means (500 nm AOD and Angstrom exponent) from the AERONET
   site; EBAS held metadata only. Without them our clean-air AOD is a snippet.
3. **Sky-cover normals.** ECCC Climate Normals 1991-2020 does not list cloud cover in an obvious table; confirm whether
   the NASA POWER 53 percent is a fair stand-in, or use ISCCP or MODIS monthly cloud fraction near 50 N, 104 W.
4. **Day mix.** Our 35/40/25 split of clear, broken and overcast days is an assumption. A fraction-of-days source
   (ECCC sky condition tenths, or MODIS) would settle it.
5. **Cirrus coverage and optical depth.** We have the height band only; cirrus frequency over the prairies in July is not
   sourced.
6. **Turbidity scale.** Confirm Preetham T against a decodable copy of the paper and decide whether we use Hosek-Wilkie
   (its replacement) for the sky dome.
7. **Photographers' view.** No verified observer or photographer source on the "Land of Living Skies" look yet; the
   owner's reference notes are the only evidence.
