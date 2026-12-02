# Night lights on the southern Saskatchewan prairie (Highway 1, July)

Scope: the man-made lights a driver sees on dark prairie at night, with color, intensity, mount height, how common, on/off times, flash pattern, and range. Tags: OPENED (we fetched and read the page), SNIPPET (seen only in search results), UNVERIFIED (our own prior knowledge or inference, no source seen). Many rows are UNVERIFIED because local sources (yard-light density, elevator lighting, Highway 1 lighting) did not surface. Treat those as render defaults to tune by eye against Matt's photos, not facts.

## 1. Top findings

1. Wind-farm red beacons are CL-864 (medium-intensity, red, flashing), 20-40 flashes per minute (fpm). OPENED: https://tc.canada.ca/en/corporate-services/acts-regulations/list-regulations/canadian-aviation-regulations-sor-96-433/standards/standard-621-obstacle-marking-lighting-canadian-aviation-regulations-cars (Table 4-1, Table 13-2). The standard gives a range, not one rate. We pick 30 fpm (2 s period) as the default; that is UNVERIFIED as the real-world value.
2. Synchronization is mandated: "All CL-864 lighting provided for a wind farm flash simultaneously" (12.2(2)(b)(vi)). OPENED, same URL. Every lit turbine in a farm blinks on the same beat, so a whole ridge pulses together.
3. Only some turbines are lit: perimeter turbines, farm corners, and the tallest interior turbine, with lit turbines spaced about 900 m apart on the perimeter (12.2(2)(b)). OPENED. Interior turbines are dark.
4. Each lit nacelle has one CL-864; turbines over 150 m (up to 315 m) carry two nacelle lights where only one operates at a time, plus mid-tower CL-810 steady red lights that flash at the nacelle rate (12.3(2)). OPENED. So mid-tower lights also pulse in sync on tall machines.
5. Night intensity: CL-864 is 1,500 cd at night (2,000 cd nominal day setting); CL-810 is 32 cd steady. OPENED, Chapter 13, Table 13-2 (read via a summarizer, so treat the exact cells as reasonably but not fully confirmed). Red, so it reads as a saturated red point with a soft halo, not white.
6. SaskPower's own streetlight conversion uses 3000 K warm-white LED, dark-sky compliant, about 76,000 of 100,000+ converted since 2017, with 2023-24 work aimed at towns and villages. OPENED: https://saskpower.com/our-power-future/infrastructure-projects/construction-projects/planning-and-construction-projects/led-streetlights. The page does not mention yard lights or lumens.
7. A 100 W high-pressure sodium (HPS) lamp is about 9,500 lumens at about 2,100 K, 24,000 h life (SNIPPET: https://www.mcmaster.com/products/high-pressure-sodium-light-bulbs). A vendor blog says about 2,200 K (SNIPPET: https://stouchlighting.com/blog/led-vs-hps-lps-high-and-low-pressure-sodium). Old farm yard lights are therefore amber-orange; replacement LEDs are commonly 3000-5000 K (UNVERIFIED for SaskPower yard lights).
8. Wisconsin extension says 30% or more of a yard light's output goes up or sideways rather than to the ground (SNIPPET: https://fyi.extension.wisc.edu/energy/?p=108). That is why a yard light looks like a bright bare lamp from the road, not a pool of light.
9. City glow follows Walker's law: skyglow is proportional to population times distance^-2.5, good to about 50 km, falling faster beyond that. OPENED: https://www.nps.gov/subjects/nightskies/lightpollution.htm. NPS also documents domes at over 200 miles for a very large city (Los Angeles from Mt. Whitney). We found no Regina or Moose Jaw measurement.
10. Rail crossings: the old federal rule was alternating red lamps at 30-50 flashes per minute (SNIPPET: https://lois.justice.gc.ca/eng/regulations/C.R.C.,_c._1183/20060322/P1TT3xt3.html). The 2014 Grade Crossings Regulations point to the Grade Crossings Standards articles 12-16, which we did not read (https://laws.justice.gc.ca/eng/regulations/SOR-2014-275/FullText.html). Use 45 fpm alternating as a default, UNVERIFIED for the current rate.
11. Satellites: ISS peaks at roughly magnitude -4 and crosses in a few minutes as a steady white light; Starlink is mostly mag 3-6 and fresh trains mag 2-3 (SNIPPET: https://go-astronomy.com/satellite-observing.htm, https://orbitalradar.com/brightest-satellites). Iridium flares ended in December 2019 (SNIPPET: https://en.wikipedia.org/wiki/Iridium_flare).
12. Cloud boosts glow: NPS says clouds can brighten a city's sky up to 1,000 times versus clear (OPENED, NPS URL above). Good rule for a hazy July sky: domes are stronger and warmer under haze.

## 2. Per light

### Wind turbine beacons
- Color: aviation red. Intensity 1,500 cd night (CL-864), 32 cd steady (CL-810). Height: nacelle, roughly 80-120 m AGL for modern turbines (UNVERIFIED height).
- Pattern: all lit turbines flash together; 20-40 fpm allowed. For rendering we use one global clock, 30 fpm, flash on-time about 0.2-0.5 s (duty UNVERIFIED; FAA-style strobes are short flashes, and a smooth fade in and out looks better on a screen).
- Which turbines: perimeter, corners, tallest interior, about 900 m apart. In a farm of a few dozen turbines, expect maybe one in three to be lit (UNVERIFIED ratio).
- Visibility: tens of kilometers on clear nights; the flat horizon means the base is hidden by curvature first and the beacon appears to float (geometry, UNVERIFIED for specific range). Several flashing in perfect unison read as a line of red dots.
- Radar-activated lighting (lights off unless aircraft detected) is allowed in some jurisdictions and mentioned in a forum comment (SNIPPET: https://ask.metafilter.com/250906/Lights-on-wind-turbines-all-in-sync-but-how). Not modeled; we assume always-on.
- Also seen: Canada's Standard 621 exempt-style 2020 notice about LIR systems (SNIPPET, status unclear). Ignore for rendering.

### Farm yard lights
- Color: HPS about 2,100-2,200 K (amber-orange), 9,500 lm for 100 W (SNIPPET). Newer LED 3000-5000 K (UNVERIFIED). In 2026 a mix: the oldest yards amber, newer ones whiter.
- Mount: pole 6-9 m (UNVERIFIED). Photocell dusk-to-dawn, so in July on at about 22:00-23:00 and off about 05:00 at 50 degrees N (UNVERIFIED sunset times; they must be computed from the date and latitude).
- Density: roughly one occupied yard per 1-2 sections on mixed farmland, fewer where farms have consolidated (UNVERIFIED). A township is 36 sections (6 mi square), so on the order of 10-30 yards per township, and many yards have several lights (house, shop, bin site).
- Look: a steady point with a small bloom. Flicker: none. Cold HPS lamps ramp up slowly after dark (minutes), not instant (UNVERIFIED).

### Grain elevators, bin yards, towns
- Modern inland terminals and bin yards carry floodlights (LED or HPS, UNVERIFIED) and a red steady beacon on the headhouse (CL-810 style, UNVERIFIED). Few old wooden elevators remain.
- Towns of 500-2,000 people along Highway 1 (Moosomin, Grenfell, Indian Head, Balgonie, Chaplin, Herbert, Swift Current region) read as a low orange-white smudge with a few brights: gas stations, a water tower with red beacon, street grid. Streetlights are mostly 3000 K LED now (OPENED SaskPower) with remaining HPS.
- Truck stops and oil-and-gas lease sites: bright white or sodium floodlights, often 2-10 km off the highway (UNVERIFIED).

### City domes: Regina, Moose Jaw
- Regina (about 230,000 people) sits near Highway 1; Moose Jaw (about 34,000) is 70 km west. Populations are UNVERIFIED here (our recall).
- Walker's law (OPENED NPS): glow scales with population times distance^-2.5, so Regina at 50 km is roughly 30 times fainter than at 15 km, but still the biggest feature on the horizon. On flat ground we expect Regina's dome to be a visible warm-white band from perhaps 80-100 km (UNVERIFIED, no source for Regina specifically).
- Color: mixed. Old sodium gives orange-amber; LED conversions push the dome to a whiter, slightly blue-skewed tone, though SaskPower picked 3000 K to limit that (OPENED). Haze scatters shorter wavelengths more, so a distant dome tends to look warmer and redder at the horizon and gray-white above.
- Dome shape: an irregular dome, brightest at the horizon, fading by about 10-20 degrees elevation (UNVERIFIED).

### Highway 1 lighting
- The Trans-Canada is mostly unlit between towns. Lights at interchanges and key at-grade intersections, typically one or a few tall poles with HPS or LED luminaires (UNVERIFIED; no SK Highways standard fetched). Expect an amber or white pool at major junctions only.
- Vehicle lights dominate: oncoming white or blue-white LED headlights, red taillights, amber truck marker lights. Not covered further here.

### Rail crossings
- Two red lamps flashing alternately, plus LED bell-mast lights; old rule 30-50 fpm (SNIPPET). Only matters when a train comes. Trains: one white headlight and a ditch light pair, and a faint red end-of-train marker (UNVERIFIED).

### Radio and TV towers
- Standard 621 Table 4-1 and section 5.3 (OPENED): above 45 m, at least one CL-864 on top (red, flashing 20-40 fpm), intermediate levels with CL-810 or CL-864 depending on the configuration. Beacons on one structure flash together. Towers 150-300 m tall exist near cities, so a lone red flasher can appear above the horizon where no turbines are. Note: on the same standard, CL-865 white 40 fpm at 2,000 cd at night is the white-by-day alternative.

### Aircraft and satellites
- Aircraft: red/green navigation lights, white strobes at about 1 flash per second (UNVERIFIED, no source seen). Highway 1 sits beneath busy east-west air routes, so we expect a plane every few minutes at 10 km altitude, soundless.
- ISS: steady white, mag about -4, 2-6 minutes per pass (SNIPPET). Starlink: faint (mag 3-6), moves in a line right after launch (SNIPPET).

### How point lights look to the eye
- Eyes at night: pupils open, so bare bulbs sprout starburst and halo from lens scatter, and a bright source also washes out near dark detail. Renderers should use bloom with a long soft tail, not a sharp disk.
- Haze and dust scatter a point into a halo that grows with range; July prairie air is often smoky or dusty, strongest near the ground. Far lights should be dimmer, larger, warmer (blue lost first).
- Red wind-farm lights look larger than their candela suggests because the eye is sensitive to red at night in the periphery only weakly (rods ignore deep red), so a steady stare helps: they look like glowing embers, not stars.
- Beyond about 15-20 km, sharp points merge into clusters on the horizon; curvature clips the base of anything under about 30 m at 20 km (geometry, UNVERIFIED).

## 3. Calibration table

| light | color | intensity | height | pattern | how common | tag |
|---|---|---|---|---|---|---|
| Turbine CL-864 | red | 1,500 cd night | nacelle, about 80-120 m | 20-40 fpm, all in sync | perimeter, corners, tallest; about 900 m apart | OPENED (height UNVERIFIED) |
| Turbine CL-810 mid-tower | red | 32 cd | mid-tower | steady, or flashing with nacelle on over-150 m turbines | tall turbines only | OPENED |
| Yard light, HPS | 2,100-2,200 K amber | about 9,500 lm (100 W) | 6-9 m | steady, dusk to dawn | about 10-30 yards per township | SNIPPET (density UNVERIFIED) |
| Yard light, LED | 3000-5000 K | about 4,000-8,000 lm | 6-9 m | steady, dusk to dawn | growing share | UNVERIFIED |
| Town streetlight | 3000 K LED, some HPS | UNVERIFIED | 8-10 m | steady | towns and villages, converting through 2023-24 | OPENED (color only) |
| Radio tower top | red | CL-864 about 1,500 cd | 60-300 m | 20-40 fpm | a few per region | OPENED (standard) / UNVERIFIED (count) |
| Rail crossing | red | UNVERIFIED | 3-4 m | alternate, 30-50 fpm (old rule) | each road crossing the line | SNIPPET |
| Highway interchange | HPS amber or LED white | UNVERIFIED | 10-15 m | steady | major junctions only | UNVERIFIED |
| Regina dome | white-orange mix | Walker: pop x d^-2.5 | sky | steady | one, to the west or east | OPENED (law) / UNVERIFIED (range) |
| Aircraft strobe | white | UNVERIFIED | 10 km altitude | about 1 Hz | one every few minutes | UNVERIFIED |
| ISS | white | mag about -4 | orbit | steady, crosses in minutes | a few per week | SNIPPET |

## 4. Open questions

- Flash rate and duty actually used on Saskatchewan farms: the standard gives 20-40 fpm; check a real wind farm on video (Blue Hill, Chaplin, Centennial) for exact period and flash length.
- Whether Saskatchewan wind farms use radar-triggered lighting (ADLS); if so, lights may be mostly off.
- Table 13-1 and 13-2 were read through a summarizer; re-read the primary table before hard-coding candela values.
- SaskPower yard-light program: lamp type, wattage and color of current rentals, and photocell on/off thresholds. We found nothing.
- Local density of yard lights per township: measure from VIIRS night-lights or a census of farm residences.
- Regina and Moose Jaw dome range and color: find a published SQM or satellite measurement, or photograph from Highway 1 on a July night.
- Highway 1 lighting standard (Saskatchewan Highways), and any lighting at the Highway 1 and 6 or 39 interchanges.
- Rail-crossing flash rate in the current Grade Crossings Standards articles 12-16.
- Aircraft strobe rates and ISS pass frequency at 50 degrees N in July (twilight passes may be common in July because the sun stays near the horizon).
