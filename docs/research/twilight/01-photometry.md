# Twilight photometry: how dark the world gets, and what the eye does about it

Research for the eye/exposure adaptation work (2026-12-02). Goal: numbers we can use to drive an adaptation factor
so a sun below the horizon does not render black at fixed exposure.

Tags: **VERIFIED** (we read it in the source text or a PDF we extracted), **SOURCE** (quoted secondhand through a
search summary or another page), **UNVERIFIED** (plausible, no source in hand), **COMPUTED** (we derived it here from
verified numbers; formula given).

Search limits: Rozenberg 1966, Bond & Henderson 1963, Kimball, Seidelmann and the IESNA handbook are paywalled or
scanned; we could not read them. Several publishers (Ken Rockwell, Photography Life) refused automated fetches.

## 1. Horizontal illuminance under a clear sky vs sun elevation

Primary table: Paul Schlyter, "Radiometry and photometry in astronomy FAQ", table "Solar illumination on
horizontal surface at various solar altitudes above the horizon" (0.5 degree steps, 90 to -18). VERIFIED (read in
full, https://stjarnhimlen.se/comp/radfaq.html). The page gives no credit line for the table. IALA Guideline 1038
Ed. 3.0 (Dec 2016), Table 3, p. 7, is a near-identical but coarser table (VERIFIED, extracted from the PDF,
https://www.iala.int/content/uploads/2017/03/1038-Ed3-Methods-and-Ambient-Light-Levels-for-the-Activation-of-AtoN-lights_December-2016.pdf).
Both are clear-sky, no Moon, no artificial light. The two agree within about 4% (e.g. -5 degrees: 10.4 vs 10.8 lx;
-6: 3.41 vs 3.4; -12: 0.00806 vs 0.00831; -18: 0.000645 vs 0.000651; 0: 759 vs 732), so we treat them as one lineage
and not as independent confirmation. Neither names its origin.

Caution: IALA Table 2 on p. 6 of the same document lists "typical illumination" of 600 / 6 / 0.06 / 0.0006 lux at
sunset / -6 / -12 / -18, which contradicts its own Table 3 (3.4 / 0.0083 / 0.00065) by 2 to 100 times. We use Table 3
because it matches Schlyter. VERIFIED.

| Sun elev (deg) | E (lux) | log10 E | Stops vs 0 deg (COMPUTED) | Incident EV100 (COMPUTED) |
|---:|---:|---:|---:|---:|
| +10 | 11100 | 4.05 | +3.9 | 12.1 |
| +5 | 4540 | 3.66 | +2.6 | 10.8 |
| +2 | 1920 | 3.28 | +1.3 | 9.6 |
| +1 | 1270 | 3.10 | +0.7 | 9.0 |
| 0 | 759 | 2.88 | 0 | 8.2 |
| -1 | 405 | 2.61 | -0.9 | 7.3 |
| -2 | 189 | 2.28 | -2.0 | 6.2 |
| -3 | 79.1 | 1.90 | -3.3 | 5.0 |
| -4 | 29.9 | 1.48 | -4.7 | 3.6 |
| -5 | 10.4 | 1.02 | -6.2 | 2.1 |
| -6 | 3.41 | 0.53 | -7.8 | 0.4 |
| -7 | 1.09 | 0.04 | -9.4 | -1.2 |
| -8 | 0.348 | -0.46 | -11.1 | -2.8 |
| -9 | 0.116 | -0.93 | -12.7 | -4.4 |
| -10 | 0.0421 | -1.38 | -14.1 | -5.9 |
| -12 | 0.00806 | -2.09 | -16.5 | -8.3 |
| -14 | 0.00292 | -2.54 | -18.0 | -9.7 |
| -16 | 0.00144 | -2.84 | -19.0 | -10.8 |
| -18 | 0.000645 | -3.19 | -20.2 | -11.9 |

Incident EV100 = log2(E / 2.5) (the standard ISO 100 incident-meter relation with C = 250). COMPUTED, not from a source.

Shape of the curve (COMPUTED from the table): not a straight line in log10 E.
- +10 to +5 degrees: about 0.08 decades per degree; 0 to +5: about 0.16.
- 0 to -2: about 0.3 decades per degree (1 stop per degree); -2 to -5: about 0.42 (1.4 stops).
- -6 to -9 degrees: about 0.49 decades per degree (1.6 stops per degree). The steepest stretch.
- -12 to -18: flattens to about 0.18 decades per degree as the sky approaches the night floor.

No published closed-form fit was found (Kimball and Seidelmann unread). Interpolate linearly in log10 E between table
rows. That is accurate to the table's own precision.

Other points, for sanity:
- Wikipedia Lux: 3.4 lux as the dark limit of civil twilight under a clear sky. SOURCE (search summary; matches the table).
- Daylight article: about 400 lux at sunrise or sunset on a clear day. SOURCE. It sits between the table's -0.5 (562) and -1 degree (405) rows, so the common "sunset is 400 lux" figure is really a sun about 1 degree below the horizon, not the disc touching it (IALA: 600 lx at -0.25 degrees, 453 lx at -0.8).
- Full moon on a clear night: 0.25 lux, starlight about 0.001 lux. SOURCE (Wikipedia illuminance orders of magnitude; Sci. Rep. 6:26756 gives 0.2 lux moonlight, 0.001 starlight, VERIFIED in the article intro).
- Hence the sun's scattered light falls below full-moon level (0.25 lux) near -7.5 to -8 degrees, and below
  starlight (0.001 lux) near -17 degrees. COMPUTED from the table.
- Rozenberg (1966), via National Academies chapter: ambient illuminance nearly independent of solar position until the
  sun is within 5 to 10 degrees of the horizon; at 12 degrees below it is scotopic, under 0.003 footcandle (about
  0.03 lux). SOURCE (search summary only; the page itself would not load). The 0.03 lux figure is 4 times Schlyter's
  0.008 lux at -12, which is plausible given different sites and sky clarity. UNVERIFIED beyond that.
- Urban skies break the table: in Philadelphia the spectra are dominated by light pollution from about -8 degrees, and
  rural irradiance at night is about 100 times dimmer than city. VERIFIED (Sci. Rep. 6:26756 / PMC4895134, Results).
  Our prairie has no city glow, so the clear-sky table applies.

## 2. Sky luminance (cd/m^2)

### Zenith

Best quantitative source: Patat, Ugolnikov and Postylyakov 2006, "UBVRI twilight sky brightness at ESO-Paranal",
A&A 455, 385; arXiv:astro-ph/0604128. VERIFIED (we extracted the PDF text). Over more than 2000 FORS1 frames, sun
zenith distance 94 to 112 degrees. Table 1, V band, fit valid for zenith distance 95 to 105 degrees:

    V(mag/arcsec^2) = 11.84 + 1.518 (z - 95) - 0.057 (z - 95)^2,  z = 90 + sun depression, degrees

Other filters in Table 1: U 11.78, 1.376, -0.039; B 11.84, 1.411, -0.041; R 11.40, 1.567, -0.064; I 10.93, 1.470, -0.062.
Slope over 95 to 100 degrees: V 1.14 mag per degree; U 1.23; I 0.94 (VERIFIED). At equinox Paranal this is a decline of
0.22 (I) to 0.28 (U) mag per minute, comparable with Tyson and Gal 1993's 0.23 +/- 0.02. VERIFIED.
The night-sky floor is reached at about z = 105 to 106 degrees (-15 to -16 degrees). VERIFIED. Paranal is a
2.6 km high, low-aerosol site, and V twilight there is about 30% fainter than at a low-altitude site. VERIFIED (abstract).

Conversion to luminance uses cd/m^2 = 1.08e5 x 10^(-0.4 V) (Unihedron conversion quoted on https://hnsky.org/sqm_twilight.htm,
SOURCE). V band is a good but not exact proxy for photopic luminance; the twilight sky is blue, so true luminance is
a little higher than this. COMPUTED:

| Sun elev (deg) | V (mag/arcsec^2) | Zenith L (cd/m^2) | Stops vs -5 deg |
|---:|---:|---:|---:|
| -5 | 11.84 | 1.98 | 0 |
| -6 | 13.30 | 0.52 | -1.9 |
| -7 | 14.65 | 0.149 | -3.7 |
| -8 | 15.88 | 0.048 | -5.4 |
| -9 | 17.00 | 0.0171 | -6.9 |
| -10 | 18.00 | 0.0068 | -8.2 |
| -11 | 18.90 | 0.0030 | -9.4 |
| -12 | 19.67 | 0.00146 | -10.4 |
| -13 | 20.34 | 0.00079 | -11.3 |
| -14 | 20.89 | 0.00048 | -12.0 |
| -15 | 21.32 | 0.00032 | -12.6 |

The fit does not go above -5 degrees (z < 95), and we did not find a verified zenith luminance for the sun at 0 to
-4 degrees. Extrapolating the quadratic to z = 90 gives about 8000 cd/m^2; treat that as UNVERIFIED (outside the fitted range).

Cross-check, COMPUTED: zenith luminance falls 8.2 stops from -5 to -10 degrees while ground illuminance falls 7.9
stops, so scene luminance and horizontal illuminance track each other closely and one curve can drive both.

The night floor: natural zenith about 21.9 mag/arcsec^2, up to about 21.0 in extreme cases (Wikipedia, Sky brightness,
SOURCE), which is 0.00023 cd/m^2 at 21.75 (hnsky.org, SOURCE).

### Horizon

Schlyter's "natural light sources" table, sky luminance in nit at the horizon, no direction given. VERIFIED (same page):
- clear daytime sky 10000; overcast daytime 1000
- clear sky 15 min after sunset: **1**; 30 min after sunset: **0.1**
- moonless clear night: 0.001; dark country zenith between stars: 3e-5

At mid-latitudes the sun drops about 0.25 degree per minute at equinox (derived from Patat's d(z)/dt = 0.23 deg/min at the
equator-ish case, VERIFIED), so 15 min is about -3.5 degrees and 30 min about -7 degrees. COMPUTED. That puts the
horizon (twilight arch side, toward the sun) at about 1 cd/m^2 at -3.5 and 0.1 at -7, which is a similar scale to the
zenith figures above (1.98 at -5, 0.15 at -7). The horizon toward the sun is therefore about as bright as, or a
little brighter than, the zenith; this is a single-source result, UNVERIFIED as a ratio.

Toward vs away from the sun: no tabulated numbers found. Qualitatively, Wikipedia (Sky brightness) says that below
-6 degrees 99% of the atmosphere in the zenith direction is in Earth's shadow, while 35% of the atmosphere along the
sunset-side line of sight is still directly lit until -12 degrees. VERIFIED (read). So the sun-side horizon stays
the brightest region, and the antisolar side is the darkest, which is what we should render.

### Models are daylight only

CIE standard general sky (ISO 15469 / CIE S 011) and Kittler / Perez clear-sky luminance distributions are defined for
solar altitude above about 0 to +5 degrees. We did not retrieve them and make no claim about their extrapolation.
Use Patat's fit and Schlyter's table below 0 degrees, not the CIE formulas. UNVERIFIED for the CIE details.

## 3. Twilight colors

### Why the zenith stays blue (Chappuis ozone absorption)

- Hulburt 1953, "Explanation of the Brightness and Color of the Sky, Particularly the Twilight Sky", J. Opt. Soc. Am.
  43, 113-118. At sun zenith angle 90 degrees, one third of the zenith sky's blueness comes from Rayleigh scattering and
  two thirds from ozone absorption (assumed column 240 DU). SOURCE (as reported by Lange et al.; Hulburt itself unread).
- Lange et al. 2023, ACP 23, 14829-14839, radiative-transfer check: at SZA 90 degrees at the zenith, ozone contributes
  66% of the blue (column 300 DU). 60% at 240 DU, 76% at 500 DU, 39% at 100 DU, 53% with heavy stratospheric aerosol.
  The Chappuis bands are centered around 600 nm. VERIFIED (read in the article, Sect. 3, Fig. 4f).
- Ozone's share grows as the sun sinks: 3% at SZA 10 degrees, 8% at 70, 15% at 80 at the zenith. VERIFIED (same).
- Mechanism: as the light path through the ozone layer lengthens, Chappuis filtering removes green, yellow and orange,
  enriching short wavelengths; this is the "blue hour". VERIFIED (Sci. Rep. 6:26756, Introduction; no numbers there).
- Measured chromaticity: x and y both dip during twilight, minimum near -12 degrees in rural spectra and near -6 in the
  city. VERIFIED (same paper, Results).
- Colors of the sky (Patat, Fig. 8, VERIFIED): the Sun is B-V 0.65, V-R 0.52; the night sky is B-V 1.03, V-R 0.74.
  The zenith twilight gets bluer as the sun sinks because multiple scattering favors short wavelengths, until night-sky
  glow takes over near z about 102+. U-B and V-R barely change; B-V and V-I change a lot.
- Hulburt's mechanism needs the zenith sky to be lit at all. Below -6 degrees the zenith is in Earth's shadow at low
  levels, so what remains is light scattered from the high, ozone-rich layer. SOURCE (Wikipedia), consistent with
  Patat's finding that single scattering drops out after about z = 95 to 97 and multiple scattering takes over. VERIFIED.

### Earth's shadow and the Belt of Venus

- The Belt of Venus is a pinkish arch on the antisolar horizon, roughly 10 to 20 degrees above it; Earth's shadow (the
  twilight wedge) is the dark blue-gray band beneath it, and the two have no defined line between them. VERIFIED
  (Wikipedia: Belt of Venus, Earth's shadow). The shadow is visible during civil twilight over a clear low horizon and
  looks sharper from height. VERIFIED. The pink is red sunset light backscattered by particles; more vivid in winter
  (Wikipedia, "citation needed"). SOURCE.
- Angular height of the shadow top versus sun depression: no source gave numbers. Our rule of thumb is that the edge of
  the shadow climbs roughly 1:1 with sun depression, so about 5 to 8 degrees at -5 and about 10 degrees at -8, shrinking
  the pink band as it goes. UNVERIFIED (our geometry, not checked against a source or a calculation).

### Purple light

- Purple light is a broad purple glow on the sun's side of the sky, strongest with the sun about 2 to 5 degrees below
  the horizon (meteoros.de, SOURCE; an EPFL entry gives 2 to 6 degrees, SOURCE; read page says 2 to 5).
- Cause: sunlight scattered by fine particles in the high atmosphere, with red remaining from the low path and ozone-tinted
  blue from the high path; much stronger after volcanic eruptions and big fires. SOURCE (atoptics, meteoros.de search
  summaries). Lee and Hernandez-Andres 2003 (Appl. Opt.) say pastel purples often dominate the solar sky during clear
  twilights even in volcanically quiet periods. SOURCE (search summary).

## 4. Photographic exposure values (EV100)

Metered, fully adapted: EV100 of the scene = log2(L x 100 / K). With K = 12.5 for a reflected meter this is
log2(8 L); we use L of a mid-gray scene, so these are COMPUTED guides. Incident EV100 from Section 1 (log2(E/2.5)):

| Moment | Sun elev | Incident EV100 (COMPUTED) |
|---|---:|---:|
| Sun a few degrees up, still golden | +5 | 10.8 |
| Sunset (disc on horizon) | 0 | 8.2 |
| Sun 2 below | -2 | 6.2 |
| End of "golden afterglow" | -4 | 3.6 |
| End of civil twilight | -6 | 0.4 |
| Nautical, mid | -9 | -4.4 |
| End of nautical | -12 | -8.3 |
| Astronomical end | -18 | -11.9 |
| Full moon, clear | n/a | about -2.7 (0.25 lux; COMPUTED) |
| Starlight | n/a | about -11.3 (0.001 lux; COMPUTED) |

Photographic tables, which describe scenes (reflective meter on the lit land and sky), not horizontal illuminance
(Wikipedia "Exposure value", Table 2, ISO 100): just before sunset 12 to 14, at sunset 12, just after sunset 9 to 11;
full moon (moon above 40 degrees) -3 to -2, quarter moon -6. VERIFIED (read). Those scene EVs sit about 4 stops above our
incident values for the same moment (sunset: 12 vs 8.2) because a scene meter reads a bright sky and sun, not a
horizontal gray card. Photography Life's chart (search summary only, page paywalled): middle of blue hour EV 2,
late blue hour EV 1, end of blue hour EV 0, full-moon landscape EV -2. SOURCE; we could not read it ourselves.
Ken Rockwell's light-value page (LV 7 ten minutes after sunset) was also unreadable. SOURCE.

Fully adapted vs how photos are exposed: a cinematographer or photographer holds a "blue hour" shot about 2 to 3 stops
brighter than a true metered value so it reads as dusk rather than night, and a "day for night" or "moonlit" look is
held far above the true EV. Specific numbers for this: UNVERIFIED (no reliable source found). The eye does the same:
the sky at -9 degrees looks "dim blue" not "black" because rod vision adapts through about 4 to 5 decades.

## 5. What this means for us

### Recommended adaptation curve

Use the sun elevation d (degrees, negative below the horizon) to drive scene brightness relative to sun at 0 degrees.
Illuminance and zenith luminance track within a stop or so over the range (Section 2 cross-check), so one curve serves both.
Relative luminance = E(d) / 759 lux, from Schlyter (VERIFIED table) with the 0.5 to 1 degree gaps filled by linear
interpolation of log10 E.

| Sun elev (deg) | Relative to sun at 0 | Stops below | What an eye adapts to |
|---:|---:|---:|---|
| +10 | 14.6 | +3.9 | day |
| +5 | 6.0 | +2.6 | day |
| 0 | 1 | 0 | sunset |
| -2 | 0.25 | -2.0 | dusk |
| -4 | 0.039 | -4.7 | late civil |
| -6 | 0.0045 | -7.8 | end of civil, photopic to mesopic |
| -8 | 0.00046 | -11.1 | nautical, mesopic |
| -10 | 0.000055 | -14.1 | nautical, deep blue |
| -12 | 0.0000106 | -16.5 | end of nautical, scotopic |
| -15 | 0.0000027 | -18.5 | astronomical, near the floor |
| -18 | 0.00000085 | -20.2 | night (sun irrelevant) |

The amount of exposure adaptation we should apply is not the full table. The eye's pupil, rod/cone transition and
neural gain compensate for roughly 4 to 5 decades (14 to 17 stops) of the 20 stops above, UNVERIFIED as an exact
number (a typical figure from vision science; we did not source it here). Proposal: apply adaptation as

    exposure_boost(d) = clamp( 0.7 x stops_below(d), 0, ~12 )  -- 12 stops at most

with a soft knee so the render stays dark enough to read as dusk. At -6 degrees (7.8 stops down) this restores about
5.5 stops, leaving the picture about 2 stops under day: a clearly dim but readable dusk. At -12 (16.5 down) it restores
about 11.5, and the render looks like a dim night with a blue cast. The 0.7 and 12-stop cap are our own tuning
numbers, UNVERIFIED; they are meant to be tuned by looking, with Matt's reference photos as the target.

### What to render, qualitatively (all in line with the sources above)

1. Keep the zenith blue through nautical twilight: put an ozone term in the sky LUT (the Chappuis band, centered near
   600 nm) so the zenith does not go gray as the sun sinks. This is exactly Hulburt's two thirds. We already model
   ozone, so check that its optical depth enters the twilight path.
2. Make the sun-side horizon the brightest region and the antisolar sky the darkest, with a dark blue band (Earth's
   shadow) climbing from the antisolar horizon and a pink Belt of Venus above it, 10 to 20 degrees up while the sun is
   at -2 to -8.
3. Let hue shift from warm to blue as luminance falls (Purkinje, chromaticity dip near -6 to -12 in the rural data of
   the Sci. Rep. paper): at the end of civil twilight, land colors should lose chroma and go blue-gray.
4. Fade the sun-driven light to a floor of about 3e-4 cd/m^2 for the sky and about 0.001 lux of starlight on the land
   (SOURCE values: night zenith 0.00023 cd/m^2, starlight 0.001 lux). Moonlight (0.25 lux) would dominate below -8
   degrees if a moon is up.

### Uncertainty

- The illuminance table has an unknown origin and is for a clear, unpolluted sky at sea level. Real values vary with
  ozone, aerosol load, altitude and the Moon; Rozenberg's -12 degree value is about 4 times higher than Schlyter's.
  We would give each point about +/- 0.3 decades (a factor of 2) in the deep twilight, and +/- 0.1 near sunset.
- Patat's fit is one high, clean site; Paranal V is about 30% darker than a low site, and the fit stops at -5 degrees.
- Zenith luminance for -4 to +5 degrees has no verified number. Horizon-side values come from one coarse table.
- Exposure adaptation parameters (0.7, 12 stops) are our tuning guess, not sourced.
- Prior art not found: no published "adaptation curve versus sun elevation" for game engines turned up; the
  closest are the Sci. Rep. paper's spectra and the IALA lux table.

## Sources

- Schlyter, https://stjarnhimlen.se/comp/radfaq.html (illuminance table, natural light luminances). VERIFIED.
- IALA Guideline 1038 Ed. 3.0 (2016), p. 7 Table 3. VERIFIED.
- Patat, Ugolnikov, Postylyakov 2006, A&A 455, 385, https://arxiv.org/abs/astro-ph/0604128, Table 1, Fig. 8. VERIFIED.
- Lange et al. 2023, ACP 23, 14829, https://acp.copernicus.org/articles/23/14829/2023/acp-23-14829-2023.html. VERIFIED.
- Hulburt 1953, J. Opt. Soc. Am. 43, 113-118, doi:10.1364/JOSA.43.000113. SOURCE only.
- Sci. Rep. 6:26756, https://pmc.ncbi.nlm.nih.gov/articles/PMC4895134, spectra and chromaticity vs elevation. VERIFIED.
- Rozenberg, Twilight, Plenum 1966, via https://nap.nationalacademies.org/read/1037/chapter/3. SOURCE only.
- Wikipedia: Exposure value, Sky brightness, Belt of Venus, Earth's shadow, Lux, Daylight. Read or SOURCE as marked.
- hnsky.org/sqm_twilight.htm (conversion constants, SQM readings). SOURCE.
- meteoros.de/purpur (purple light, 2 to 5 degrees). SOURCE.
- Not read: Bond and Henderson 1963; Kimball; Seidelmann; IESNA handbook; Photography Life; Ken Rockwell.
