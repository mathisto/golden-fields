# Night sky over southern Saskatchewan in July (about 50 N): numbers for the renderer

Scope: what a clear, moonless July night looks like at a dark rural prairie site near 50 N, 107 W (Grasslands National Park is at 49.15 N), expressed as quantities a procedural renderer can use. Lane 01 of the night research. Tags: **OPENED** = we fetched the page and read it this session; **SNIPPET** = seen only in a search-result summary; **UNVERIFIED** = from our own knowledge or arithmetic, not checked against a source. Several fetches went through a summarizing tool, so OPENED means "page read through that tool", not verbatim reading. The Jensen et al. PDF came back as binary and could not be read, so every number we attribute to that paper is UNVERIFIED.

## 1. Top findings

1. **The sky never gets fully dark in early July; it only just does by mid-July.** The sun's altitude at solar midnight is lat + dec - 90. At 50 N on the solstice (dec 23.44) that is -16.6 deg, inside astronomical twilight (18 deg limit). The 48.56 N threshold for "astronomical twilight lasts all night" is OPENED (https://en.wikipedia.org/wiki/Twilight); the 50 N figures are our arithmetic from it. UNVERIFIED for the dates below.
2. **Date table (our arithmetic, UNVERIFIED):** dec 23.4 (Jun 21) gives -16.6 deg; dec 22.0 (about Jul 10) gives -18.0 deg; dec 21.5 (Jul 15) gives -18.5 deg; dec 18 (Jul 31) gives -22 deg. At 49.15 N subtract 0.85 deg. So at the default render date (mid-July) true astronomical darkness exists but only for a short window around midnight, and the northern horizon never loses its glow. Late June to about Jul 8 is "grey night" all night.
3. **Twilight definitions:** civil 0 to -6 deg, nautical -6 to -12, astronomical -12 to -18; illumination "nearly zero" at -18; roughly 6th-magnitude stars become visible at astronomical dusk. OPENED (https://en.wikipedia.org/wiki/Twilight). The page gives no mag/arcsec^2 values.
4. **Bortle classes:** class 2 has NELM 7.1-7.5 and SQM 21.6-21.75; class 3 has NELM 6.6-7.0 and SQM 21.3-21.6; class 1 is SQM 21.76-22.0. Class 2 skies show faint airglow near the horizon and a richly detailed summer Milky Way. A 2014 study suggests real observers see about 6.0-6.5 where the scale says more. OPENED (https://en.wikipedia.org/wiki/Bortle_scale). Target for the prairie: Bortle 2-3, zenith about 21.6 mag/arcsec^2 (about 0.2 mcd/m^2, UNVERIFIED conversion).
5. **Grasslands National Park** was designated an RASC dark-sky preserve on 2 October 2009; the page gives no Bortle or SQM figure. OPENED (https://en.wikipedia.org/wiki/Grasslands_National_Park). The RASC DSP guidelines page was not fetched; do not quote its thresholds.
6. **Naked-eye limit:** about 6 in relatively clear air, about 7 in dark rural sites far from cities; Crumey's model: limiting magnitude 5.0 at SQM 18.5 and 6.0 at SQM 21.5, about 0.3-0.4 mag per SQM unit. OPENED (https://en.wikipedia.org/wiki/Limiting_magnitude). The same page gives about 250 stars at limit 4.0 as a tenth of the perfectly-dark count.
7. **Star counts:** about 2,500 per hemisphere visible at once near limit 6 (about 5,000 to 6,000 all-sky, whole sphere, at 6.5 about 9,000). UNVERIFIED (standard figures, not fetched). Cumulative counts N(<m) grow about 2.5-3x per magnitude (UNVERIFIED rule of thumb); see the table in section 3. Atmospheric extinction near the horizon cuts the usable count further.
8. **Milky Way surface brightness:** the Milky Way is only visible if the sky is darker than about 20.2 mag/arcsec^2; the band is about 30 deg wide. OPENED (https://en.wikipedia.org/wiki/Milky_Way). The galactic center is at RA 17h45m40s, Dec -29 deg 00' 28" (OPENED, same page). At 50 N the center culminates at altitude 90 - 50 - 29 = 11 deg, due south (our arithmetic, UNVERIFIED). Sagittarius and Scorpius are thus very low, the brightest and widest bulge is in the haze, and the best bright band is overhead through Cygnus/Cassiopeia.
9. **Airglow:** about V = 22 mag/arcsec^2 at a high-altitude moonless site; fairly uniform but brightest about 10 deg above the horizon (more path through the layer, then extinction wins lower). Bluish at night (Wikipedia wording); green 557.7 nm is the main visible line. OPENED (https://en.wikipedia.org/wiki/Airglow). Red 630 nm and rayleigh values are not on that page; they are UNVERIFIED.
10. **Moonlight:** full moon about 0.05-0.1 lux on the ground (up to 0.32 lux supermoon from the tropics); albedo 13.6%; the sky brightening reduces contrast; the apparent bluish look is the Purkinje effect, the spectrum is close to sunlight with slightly more red. OPENED (https://en.wikipedia.org/wiki/Moonlight). Full-moon magnitude about -12.7 is UNVERIFIED.
11. **Noctilucent clouds:** northern season mid-May to mid-August; seen at about 50-65 N; altitude 76-85 km; pale blue or colorless; best when the sun is 6-16 deg below the horizon; very faint. OPENED (https://en.wikipedia.org/wiki/Noctilucent_cloud). At 50 N in mid-July the sun is 16-18 deg below the horizon at midnight, so NLCs sit at the bright edge of their window around midnight and show best in the evening twilight (2-3 hours after sunset) and before dawn. No frequency figure for southern Saskatchewan was found.
12. **Aurora:** no nights-per-year figure for southern Saskatchewan was found. Saskatchewan tourism puts the best months at Feb-Apr and Sep-Oct; one travel page estimates magnetic latitude near 59-60 deg for Saskatoon and a visible oval at about Kp 3, another says Kp 2 (secondary, conflicting). SNIPPET (https://www.tourismsaskatchewan.com/blog/how-to-see-northern-lights). In July the short darkness makes it rare; treat it as an occasional low northern arc, not a default.
13. **Jensen et al. 2001** (SIGGRAPH, "A Physically-Based Night Sky Model") models moon (geometry lit by sun and earthshine), zodiacal light, galactic light, airglow and atmospheric scattering, uses a photograph for the Milky Way with bright stars removed, and treats star light with a simple constant model. SNIPPET (https://graphics.ucsd.edu/~henrik/papers/nightsky/ and companion report UUCS-00-016). The numbers inside were not read.

## 2. Details

**Twilight and the northern glow at midnight.** At -17 to -18.5 deg the sun is beyond nautical twilight, so the remaining glow is a faint arch on the north-northwest to north-northeast horizon, strongest low and fading by about 20-30 deg altitude (UNVERIFIED shape). Its color is a desaturated, slightly greenish-blue to white-grey, because the Chappuis ozone band tints the high twilight blue and airglow adds a green cast (UNVERIFIED). Zenith twilight brightness at -18 deg is near the natural dark floor; at -12 deg it is about 2-3 mag/arcsec^2 brighter than dark sky (UNVERIFIED). For the renderer: model midnight sky as the Bortle 2-3 floor plus a north-centered gaussian arch with horizon brightness of about 19-20 mag/arcsec^2 at the horizon decaying to the floor by 30 deg (UNVERIFIED, tune by eye against photographs).

**Zodiacal light and gegenschein.** Zodiacal light is sunlight scattered by dust, with a solar spectrum; at mid-northern latitudes it shows best in the west after dusk in spring and the east before dawn in autumn. OPENED (https://en.wikipedia.org/wiki/Zodiacal_light). In July the ecliptic is shallow in the evening and the light is lost in the twilight arch, so we keep only a faint base contribution. Gegenschein is a faint oval opposite the sun; in July at midnight it is low in the south near the galactic center.

**Stars.** Colors range from blue-white (B-V about -0.3) through white (0) and yellow (0.6-0.8) to orange-red (1.5+). Most naked-eye stars are A to K types, B-V about 0 to 1.0 (UNVERIFIED). Brightest July stars at 50 N: Vega (0.03) nearly overhead, Arcturus (-0.05) west, Altair (0.77), Deneb (1.25), Antares (about 1.0) low in the south; Saturn/Jupiter positions depend on year and are not stated here. Scintillation: the amplitude grows roughly with airmass^1.5 (UNVERIFIED, Young's formula); stars below 20 deg altitude twinkle strongly and shift color. Extinction: about 0.2-0.3 mag per airmass at a good site in V (UNVERIFIED; Wikipedia's page only says it is lowest at the zenith and highest at the horizon, OPENED). Airmass X = 1/(cos z + 0.025 e^(-11 cos z)) (Kasten-Young style, UNVERIFIED). At 10 deg altitude X is about 5.6, so a star dims about 1.1-1.7 mag, and at 5 deg about 2 mag or more. Blue extinction is larger, so low stars redden.

**Milky Way geometry in July.** The galactic plane crosses the sky from the south horizon (Sagittarius, Scorpius, the center at altitude about 11 deg) up through Aquila, Cygnus (near the zenith to northern sky), to Cassiopeia and down in the northeast (UNVERIFIED path; shape from standard charts). The Great Rift (Cygnus Rift) splits the band from Cygnus south toward Ophiuchus; it is a prominent dark lane in Bortle 2-3 skies. Class 2 and 3 pages both say the summer Milky Way is richly detailed (OPENED, Bortle page). Surface brightness: the visible band is about 20-21 mag/arcsec^2 over a floor of about 21.6, so the contrast is small, 10-30% above the sky background (UNVERIFIED). Brightest regions (Scutum star cloud, Sagittarius) reach about 19 (UNVERIFIED). The band is about 30 deg wide in the page's wording, but the bright core is 10-15 deg.

**The moon.** Reflectance 13.6%, full-moon ground illuminance 0.05-0.1 lux (OPENED). Typical values by phase (UNVERIFIED rule of thumb): first/last quarter about 0.01 lux (roughly 10x lower than full because of the phase function, not 2x); crescent under 0.002 lux; new moon about 0.001 lux, starlight plus airglow only. Full-moon sky brightness at 30-90 deg from the moon is about 18-19 mag/arcsec^2, enough to drop the Milky Way and stars fainter than about 4-5 (UNVERIFIED). Also in July at 50 N the full moon is low in the south (declination near -20), and rises and sets within about 6-7 hours. The new moon is the baseline to render first.

**Airglow and ground light.** Airglow is a global sky floor, brightest about 10 deg above the horizon (OPENED), and with the van Rhijn effect it adds roughly a factor of two at 10-15 deg altitude (UNVERIFIED). On a Bortle-2 night the ground is lit by starlight plus airglow at about 0.002-0.003 lux (UNVERIFIED; the Jensen report lists values we could not read). Most of the cloud-free prairie therefore reads as dark, with a visible horizon only because the sky is brighter than the ground.

**Satellites, fireflies.** A few satellites cross per minute at naked-eye brightness at dusk, ISS-like passes are bright (about -3 mag, UNVERIFIED), Starlink trains are common after dusk in July at 50 N because the sun is only slightly below the horizon for satellites at 500 km (UNVERIFIED). Fireflies: prairie Saskatchewan has very few; we recommend none (UNVERIFIED, no source found). Meteors: July has the Delta Aquariids (peak around Jul 29) at about 15-20 per hour from a low southern radiant; background sporadics about 5-8 per hour (UNVERIFIED). Perseids start late July.

## 3. Calibration table

| Quantity | Value to use | Tag |
|---|---|---|
| Sun altitude at local midnight, Jun 21 / Jul 10 / Jul 15 / Jul 31 (50 N) | -16.6 / -18.0 / -18.5 / -22 deg | UNVERIFIED (arithmetic; formula basis OPENED) |
| Zenith sky brightness, Bortle 2 / 3 | 21.6-21.75 / 21.3-21.6 mag/arcsec^2 | OPENED |
| NELM, Bortle 2 / 3 | 7.1-7.5 / 6.6-7.0 (practical about 6.5) | OPENED |
| Dark-site sky floor in V | about 21.6 (0.2 mcd/m^2) | OPENED / UNVERIFIED conversion |
| Airglow V brightness, high dark site | about 22 | OPENED |
| Airglow peak elevation | about 10 deg | OPENED |
| Airglow color | green 557.7 nm dominant, bluish overall | OPENED (partial) |
| Milky Way visibility threshold | sky darker than 20.2 | OPENED |
| Galactic center | RA 17h45.7m, Dec -29.0; altitude at transit about 11 deg (50 N) | OPENED / arithmetic |
| Milky Way band width | about 30 deg | OPENED |
| Full moon ground illuminance | 0.05-0.1 lux | OPENED |
| Quarter moon / new moon | about 0.01 / about 0.001 lux | UNVERIFIED |
| Moon albedo | 13.6% | OPENED |
| NLC altitude, season, sun depression for best view | 76-85 km, mid-May to mid-Aug, 6-16 deg | OPENED |
| Extinction per airmass (V) | 0.2-0.3 mag | UNVERIFIED |
| Airmass at altitude 10 deg / 5 deg | about 5.6 / about 10 | UNVERIFIED |
| Naked-eye stars, all-sky cumulative N(<m), m = 1 / 2 / 3 / 4 / 5 / 6 / 6.5 | about 13 / 40 / 140 / 450 / 1,500 / 5,000 / 9,000 | UNVERIFIED |
| Half-sky visible at once, m <= 6 | about 2,500 (less near the horizon) | UNVERIFIED |
| Star colors B-V | -0.3 to 1.8, median about 0.6 | UNVERIFIED |
| Meteors, sporadic per hour | about 5-8 | UNVERIFIED |
| Aurora frequency, southern SK, July | rare; not quantified | SNIPPET (qualitative) |

## 4. Open questions

- Jensen et al. 2001 and UUCS-00-016 irradiance table (starlight, zodiacal, airglow, moonlight in lux or W/m^2). The PDF fetched as binary; saved to the session tool-results directory. Run pdftotext on the Utah report and fill the table with OPENED figures.
- Measured SQM data for Grasslands National Park and for the Val Marie area, plus the RASC Dark-Sky Preserve guideline limits. Neither was fetched.
- Twilight brightness in mag/arcsec^2 by solar depression and azimuth (Patat et al. 2006, "Optical sky brightness during twilight") is the right source; not fetched.
- Aurora frequency for southern Saskatchewan: needs a NOAA/Canadian Space Weather figure or the University of Saskatchewan aurora record; we did not find a nights-per-year number.
- NLC frequency at 50 N: need the NASA AIM or the Saskatoon-area observation record; the Wikipedia page gives none.
- Check the star-count table against the Yale Bright Star Catalogue or Hipparcos (by magnitude bins) before it is baked into the star field.
- Check whether the default render date (mid-July) is a firm choice; the midnight darkness changes from -16.6 to -22 deg across July and that is visible in the north glow.
