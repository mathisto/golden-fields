# Wind lane 1: boundary layer and prairie wind climate

Lane 1 of 3. Researched 2026-12-02.

Method: about a dozen web searches and 11 page fetches (WebSearch/WebFetch, no binaries kept). Status tags: **OPENED**
means we fetched the URL and read the figure; **SNIPPET** means the figure appeared only in a search-result summary of a
page we did not open; **UNVERIFIED** means memory or textbook knowledge with no URL checked; **derived** means we
computed it from other rows. Several primary sources failed to load (ECCC normals pages returned no station data, Stull
notes and the NREL PDFs were unreachable, two PDFs came back as compressed binary). Climate numbers are therefore thinner
than we wanted; section 4 lists what to pull next.

## 1. Top findings

1. **One closed-form profile covers the canopy up to about 100 m.** Log law with displacement:
   `u(z) = (u*/k) ln((z-d)/z0)`, k = 0.41, d = 2/3 to 3/4 of obstacle height. OPENED:
   https://en.wikipedia.org/wiki/Log_wind_profile
2. **Crop roughness.** Cropland z0 = 0.1-0.25 m (OPENED, same page). A Wageningen crop study gives d = 0.5h, z0 = 0.11h for
   a full-grown crop (SNIPPET: https://edepot.wur.nl/210277; the PDF would not parse). For about 1.2 m flowering canola we
   use d = 0.7 m, z0 = 0.13 m.
3. **Log law wins low, power law wins high.** Log is better below 10-20 m, both are fine at 20-100 m, and the power law is
   better from 100 m toward the top of the layer (neutral). OPENED: Log wind profile page above.
4. **Power law:** `u = u_r (z/z_r)^a`, a = 1/7 (0.143) for neutral open land. OPENED:
   https://en.wikipedia.org/wiki/Wind_profile_power_law. Great Plains tall towers show annual shear exponents well above
   1/7, and fixed-exponent extrapolation underestimates shear below a nocturnal jet (SNIPPET:
   https://www.nrel.gov/docs/fy23osti/82240.pdf). We use a day/night exponent (section 2.2).
5. **Hub-to-10 m ratio is about 1.3 to 1.6 by day.** Derived from findings 1 and 4: log law with d = 0.7, z0 = 0.13 gives
   u(100)/u(10) = 1.55; a = 1/7 gives 1.39. Nights are steeper, about 2.0 (UNVERIFIED; direction of effect SNIPPET from NREL).
6. **The surface layer is only about 10% of the boundary layer.** OPENED: https://en.wikipedia.org/wiki/Planetary_boundary_layer.
   With a 1.5-3 km afternoon layer that is 150-300 m, so the log law holds across the rotor and not much beyond.
7. **Veering is real and bigger at night.** Cross-isobar angle is about 10 deg over water, 30 deg over rough hilly terrain,
   and 40-50 deg over land at night in very light wind (OPENED: PBL page). The ideal Ekman 45 deg is not what is observed
   (5-20 deg, OPENED: https://en.wikipedia.org/wiki/Ekman_layer, written about ocean currents). NREL reports significant
   nocturnal veer in 7086 jet profiles at the Southern Great Plains (SNIPPET). Daytime we adopt about 15 deg between 10 m and
   the layer top (UNVERIFIED), clockwise with height in the northern hemisphere.
8. **Convective layers are well mixed.** The PBL core (0.1-0.7 of depth) is mixed and the entrainment zone is 0.7-1.0
   (OPENED: PBL page). Mixed-layer wind is nearly height-independent, so cloud-level wind is close to the speed at the top
   of the surface layer, not a continued log growth (the "well mixed" wind claim is UNVERIFIED textbook).
9. **Clouds do not move with the surface wind.** Trade cumulus move with cloud-base wind; frontal cumulus with the mean
   in-cloud-layer wind; low-level satellite motion vectors track a layer average, not base or top (SNIPPET:
   https://ntrs.nasa.gov/api/citations/19740018974/downloads/19740018974.pdf and
   https://www.ecmwf.int/sites/default/files/elibrary/2012/9858-atmospheric-motion-vectors-model-simulations-part-ii-interpretation-spatial-and-vertical.pdf).
   For fair-weather prairie cumulus we steer with the mixed-layer mean wind, which is also close to cloud-base wind.
10. **July mean wind is modest.** 1981-2010 Canadian Normals July means: Regina 16.0 km/h (4.4 m/s), Winnipeg 14.6,
    Saskatoon 14.2, Calgary 13.5 km/h. OPENED (secondary site citing Environment Canada):
    https://www.currentresults.com/Weather/Canada/Cities/wind-july.php. These are 10 m anemometer means over all hours.
11. **Summer is the calm season.** Swift Current wind is highest in winter and lowest in summer; spring and summer share a
    directional pattern (SNIPPET, AAFC study 1953-2005, https://core.ac.uk/download/226112992.pdf, returned 403 on fetch).
    Summer flow in neighboring Alberta is west to east (OPENED: https://www1.agric.gov.ab.ca/$department/deptdocs.nsf/all/sag6452).
12. **Gusts.** A draft WMO table for open inland terrain gives a 3 s gust over a 10 min mean of 1.66, and 60 s of 1.21
    (SNIPPET: https://ams.confex.com/ams/pdfpapers/138064.pdf). Gust factor depends on z0, height and duration (SNIPPET: NIST
    Masters et al., https://www.itl.nist.gov/div898/winds/masters/masters_et_al_papersbams2942.1.pdf).

## 2. Per topic

### 2.1 Surface layer: log law over a crop

Equation (OPENED, Log wind profile page): `u(z) = (u*/k) [ln((z-d)/z0) + psi(z/L)]`. Neutral case drops psi.
Height to height: `u(z2) = u(z1) ln((z2-d)/z0) / ln((z1-d)/z0)`.

Values for canola in bloom, h about 1.2 m (flowering height is UNVERIFIED; we take 1.0-1.3 m):

- d = 0.6 h = 0.7 m. Sources span 0.5 h (Wageningen, SNIPPET) to 2/3-3/4 h (Wikipedia, OPENED).
- z0 = 0.1 h = 0.12-0.13 m, inside the 0.1-0.25 m cropland band (OPENED).
- Grass verges and road shoulders: z0 = 0.01-0.05 m (OPENED, "open grassland").
- Hub at 100 m: `ln((100-0.7)/0.13) = 6.64`; at 10 m: `ln(9.3/0.13) = 4.27`; ratio 1.55 (derived).
- Inside the canopy (z below d + z0, about 0.85 m) the log law is undefined. Clamp `zeff = max(z - d, 1.001 z0)`, and below the
  canopy top fade to 0.2-0.4 of the canopy-top speed with an exponential (UNVERIFIED canopy-model habit). The canopy-top
  speed already in `src/wind.js` is the natural anchor: it is `u(h)` in this scheme.
- Stability: July afternoons (4-6 m/s) are slightly unstable. Neutral is only a good approximation when the hourly 10 m wind
  exceeds about 10 m/s (OPENED, Log wind profile page). We capture the flatter daytime profile through the exponent in 2.2
  and skip the full psi correction.

### 2.2 Power law and the day/night profile

`u(z) = u10 (z/10)^a`, neutral open land a = 1/7 (OPENED). Stability dependence (UNVERIFIED, standard wind-energy practice):
unstable daytime 0.10-0.14, neutral 0.14-0.20, stable night 0.25-0.40 over farmland. Great Plains tall-tower exponents
average above 1/7 because nights dominate (SNIPPET, NREL). Our pick:

```
a(t) = mix(0.30, 0.12, day(t))            // day(t) 0..1, see 2.5
u(z) = u10 * (max(z, 2) / 10) ** a(t)     // log law below 20 m, power law above, matched at 20 m
```

a = 0.12 gives u(100)/u(10) = 1.32 by day; a = 0.30 gives 2.0 at night. The log-law value 1.55 is the neutral midpoint.

### 2.3 Wind veer (Ekman turning)

Direction relative to 10 m: `dir(z) = dir10 + veer(t) * (1 - exp(-z / zE))`, positive clockwise (the wind turns right with
height in the northern hemisphere). Values:

- Day, well mixed: 15 deg total from surface to layer top, zE = 300 m. The OPENED PBL page gives 10-30 deg for water to rough
  terrain; mixing reduces the daytime turn, so 15 deg is our judgment (UNVERIFIED).
- Night, stable: 40-50 deg (OPENED, PBL page), zE = 150 m, with a jet maximum at 200-500 m (SNIPPET NREL; no OPENED page
  covers the Great Plains jet itself).
- Across the rotor (20-180 m) that is 2-8 deg by day and 10-25 deg at night. Turbine yaw should follow `dir(hub)`, not the
  10 m direction, which gives a small, correct offset from the canola waves.

### 2.4 Boundary layer depth and cloud-level wind

- Daytime depth: the PBL page (OPENED) gives no prairie value; it quotes 2000 m for a strongly forced trade-wind layer and
  4000 m or more over deserts. Prairie July afternoons: 1.5-3.0 km (UNVERIFIED textbook). Cloud base is about the LCL; a rule
  of thumb is 125 m per kelvin of dew-point depression (SNIPPET: UBC ATSC 113,
  https://eoas.ubc.ca/courses/atsc113/flying/met_concepts/01-met_concepts/01d-ceilings/zlcl.html), so a 15 K spread gives about
  1.9 km. Betts and coauthors call the LCL close to cloud base in the warm season on the Prairies (SNIPPET:
  https://www.frontiersin.org/articles/10.3389/feart.2016.00001/pdf).
- Spec: `zi(t) = 300 + 1900 day(t)` m (2200 m at the peak). Cloud base `zcb = 0.85 zi` (about 1.9 km), tops about `zcb + 1000` m.
  This sits inside the owner's "cumulus at 1-3 km".
- Steering wind: the mean over the mixed layer. With the profile saturating at the surface-layer top,
  `u_steer = u10 * (zm/10)^a`, `zm = 0.1 zi` (about 220 m), then constant above. For a = 0.12 that is `1.45 u10`. A 4.4 m/s Regina
  July mean at 10 m puts clouds near 6-6.5 m/s (derived; consistent with the NASA cloud-layer-mean SNIPPET, not measured).
- Shadows travel at the cloud's velocity because the sun ray projects the cloud onto the ground; the shadow is not tied to
  the surface wind. Cloud direction is `dir10 + veer(t)` at full layer veer, so clouds drift roughly 15-30 deg clockwise of
  the canola waves.
- Cloud tops lag the ambient flow in shear (SNIPPET NASA). We ignore it.

### 2.5 Diurnal cycle

- 10 m: minimum before dawn, maximum 13:00-16:00 local solar time as convective mixing brings momentum down (UNVERIFIED
  textbook; the Swift Current paper SNIPPET only gives the seasonal result).
- 100 m and above: the reverse. Nights are often faster; jets form after midnight with the strongest shear shortly after
  midnight (SNIPPET, NREL ARM SGP study).
- Encoding: `day(t) = smoothstep(6, 11, h) * (1 - smoothstep(17.5, 21, h))`, h = local solar hour.
  `u10(t) = Ubase * (0.70 + 0.30 day(t))`, and `u(z, t)` follows 2.2. With `Ubase = 4.4 m/s` the 04:00 value at 10 m is
  3.1 m/s. If the scene is fixed at afternoon, `day = 1` and this collapses to constants.

### 2.6 Gusts and turbulence

- Gust factor, 3 s over 10 min: 1.66 for open inland (SNIPPET, AMS draft WMO). From a 4.4 m/s mean that is a 7.3 m/s peak.
  A turbulence intensity of about 0.25 at 10 m fits via `g = 1 + 2.5 TI` (the 2.5 peak factor is UNVERIFIED).
- Turbulence intensity falls with height in neutral flow: `TI = 2.5 / ln((z-d)/z0)` gives 0.23 at 10 m, 0.16 at 100 m
  (derived; `sigma_u = 2.5 u*` is UNVERIFIED textbook).
- Encoding: gust amplitude `TI(z) * u(z) * cellNoise(x - c t)`, with advection velocity `c` equal to the wind at that height
  (frozen turbulence). Gust cell size grows with height: about 20-30 m at the canopy, 100-300 m at hub (UNVERIFIED).

### 2.7 Prairie climatology: direction and the one function

We could not read an ECCC station wind rose. What we have: Alberta summer flow is west to east with occasional reversals
under maritime-tropical air (OPENED, Alberta Agriculture), and Swift Current spring and summer direction patterns match
(SNIPPET). For Regina, Brandon and Moose Jaw in July we expect a bimodal rose, southeast and northwest, with northwest
stronger on windy days (UNVERIFIED memory). Start with `dir10 = 300 deg + 40 deg sin(2 pi t / 6 h + phi) + 20 deg hash(seed)`
until the rose is verified.

Putting it together, the universal function is:

```
windAt(x, z, h, t):                       // h = height above ground (m)
  U10  = Ubase * (0.70 + 0.30 day(t))     // mean at 10 m, m/s
  a    = mix(0.30, 0.12, day(t))
  uh   = h < 20 ? logProfile(h, U10, d=0.7, z0=0.13) : U10 * pow(max(h,2)/10, a)
  uh   = min(uh, uSteer)                  // saturate at mixed-layer wind above the surface layer
  dir  = dir10 + veer(t) * (1 - exp(-h / zE(t)))
  gust = TI(h) * uh * cellNoise(x - c*t, h)
  return vec2(cos,sin)(dir) * (uh + gust)
```

Canola reads `h = 1.2` (canopy top), trees `h = 5-20`, turbines `h = 100`, clouds `h = zcb` (which returns `uSteer`).

## 3. Calibration table

| Parameter | Value | Units | Source | Status |
|---|---|---|---|---|
| von Karman constant k | 0.41 | none | Log wind profile | OPENED |
| Canola height h, in bloom | 1.0-1.3 | m | project photos | UNVERIFIED |
| Displacement d | 0.6 h = 0.7 | m | Wikipedia, Wageningen | OPENED / SNIPPET |
| Roughness z0 (canola) | 0.13 | m | cropland 0.1-0.25 | OPENED |
| Roughness z0 (grass verge) | 0.03 | m | grassland 0.01-0.05 | OPENED |
| Power-law exponent, neutral open land | 0.143 | none | Power law page | OPENED |
| Exponent, day / night (ours) | 0.12 / 0.30 | none | Great Plains towers | UNVERIFIED |
| Surface layer depth | 0.10 zi | fraction | PBL page | OPENED |
| PBL depth, July afternoon | 1500-3000 (use 2200) | m | textbook | UNVERIFIED |
| Cloud base | 0.85 zi, about 1.9 | km | LCL rule, Betts | SNIPPET |
| Veer, day | 15 | deg | PBL page range | UNVERIFIED |
| Veer, night | 45 | deg | PBL page | OPENED |
| Veer scale zE, day / night | 300 / 150 | m | ours | UNVERIFIED |
| U10 July, Regina | 4.4 (16.0) | m/s (km/h) | currentresults citing ECCC | OPENED |
| U10 July, Winnipeg / Saskatoon | 4.1 / 3.9 | m/s | same | OPENED |
| U10 night / afternoon | 0.70 | ratio | textbook | UNVERIFIED |
| u(100)/u(10), day / night | 1.3-1.55 / 2.0 | ratio | derived | derived |
| u_steer / U10 | 1.45 | ratio | derived | derived |
| Gust factor, 3 s over 10 min | 1.66 | ratio | AMS draft WMO | SNIPPET |
| TI at 10 m / 100 m | 0.23 / 0.16 | ratio | log law | derived |
| Prevailing direction, July | 300 (NW), SE secondary | deg | Alberta page | UNVERIFIED |

## 4. Open questions

1. What do the ECCC 1991-2020 hourly data say for Regina, Moose Jaw, Swift Current and Brandon (direction frequency, mean,
   max gust, July 14:00 vs 02:00)? Pull the station CSVs. We have only a secondary site for speeds and nothing for
   direction.
2. Daytime veer over cropland: is 15 deg right? Lidar or tall-tower data (Bratt's Lake, ARM SGP) would settle it.
3. Does the nocturnal jet reach southern Saskatchewan strongly enough in July to matter? It only matters if the scene shows night.
4. Canola d and z0: the nearest measurement we found is wheat (Aiken et al. 2003, USDA-ARS,
   https://www.ars.usda.gov/ARSUserFiles/30100000/2003Documents/2003/394%202003%20Aiken%20Agron%20J.pdf, abstract only).
   No canola value located.
5. Should the canola wave field use the canopy-top speed `u(h)` rather than `u10`? We think so. At 1.2 m the log ratio is about
   0.55 of the 10 m value, so the current mean speed in `src/wind.js` may need rescaling.
6. Cloud shadow parallax for sheared tops: probably not worth encoding.
