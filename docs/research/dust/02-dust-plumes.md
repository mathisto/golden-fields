# Dust plumes behind a vehicle on a dry gravel road

Scope: size, persistence, drift, and appearance of a vehicle-generated dust plume, in numbers a pure function of time can use.
Tags: OPENED = we read the page body; SNIPPET = search-result excerpt only; UNVERIFIED = recollection or inference;
CALC = we computed it here from standard formulas. Tool limits this session: AP-42 and DTIC PDFs returned 403 or
unreadable binary, so almost nothing is OPENED. Treat every number as a starting value to tune by eye.

## 1. Top findings

1. Emission per vehicle-km scales roughly linearly with speed in the Gillies et al. tower study, and as a steeper power
   (about speed^2.75 to speed^3) in TRAKER signal regressions. SNIPPET.
   https://www.sciencebase.gov/catalog/item/4f4e49cae4b07f02db5d7b54 and
   https://www3.epa.gov/ttnchie1/conference/ei12/fugdust/kuhns.pdf
2. Emission also rises with vehicle weight (Gillies 2005: "strong linear dependence on speed and vehicle weight"). SNIPPET. Same links.
3. Wake size grows roughly linearly with vehicle height (Gillies 2005). A car wake is therefore about 1.5 to 2 m tall at
   birth, a truck about 3 to 4 m. SNIPPET (the proportionality); the meter values are UNVERIFIED inference.
4. Injection height matters most under stable air, least under unstable air (Gillies 2005). Under unstable midday
   July air, convective mixing lifts the plume fast; at dusk it stays low and ribbon-like. SNIPPET.
5. AP-42 13.2.2 (Nov 2006) form: E = k (s/12)^a (W/3)^b, PM10 k=1.5 a=0.9 b=0.45 lb/VMT (industrial roads), then a wet-day
   factor. Public-road Eq. 1b uses k=1.8, a=1, with speed-like c, d terms. Moisture is a multiplier on emission, so July dryness means
   the dry limit. SNIPPET (via search summary). https://www.epa.gov/sites/default/files/2020-10/documents/13.2.2_unpaved_roads.pdf
6. A 2024 gravel-road study measured individual vehicle plumes at receptors: speed and wind speed were the significant
   drivers of peak and mean PM, and short plume peaks far exceed hourly averages. SNIPPET.
   https://pubs.rsc.org/en/content/articlehtml/2024/ea/d4ea00055b
7. Downwind, PM10 mass decays roughly exponentially with distance and coarse particles carry over 95% of PM10 mass out to
   200 m (PNNL, vegetated and barren surfaces). SNIPPET. https://www.pnnl.gov/publications/evaluation-surface-roughness-effect-suspended-particle-deposition-near-unpaved-roads
8. Dispersion: Pasquill-Gifford / Briggs coefficients give sigma_y and sigma_z that grow roughly linearly with distance near
   the source. Neutral rural values below. SNIPPET plus UNVERIFIED for rural sigma_z.
   https://faculty.washington.edu/markbenj/CEE357/CEE%20357%20air%20dispersion%20models.pdf
9. Optics: observed coarse-influenced mineral dust has g about 0.7 at 520 nm and SSA about 0.94 to 0.97 (field-derived,
   preprint). Coarse particles raise extinction and cut backscatter. SNIPPET.
   https://egusphere.copernicus.org/preprints/2025/egusphere-2025-2571/egusphere-2025-2571.pdf
10. Shape (nonsphericity) changes the phase function and g more than it changes SSA; Mie-sphere results overstate sharp
    forward peaks. SNIPPET. Same link as 9.
11. Settling of the coarse fraction is fast; see Stokes numbers in section 2. CALC.

## 2. Details

### 2.1 Geometry and time (starting values, UNVERIFIED unless noted)
We found no source that gives plume height versus time for a car at 80 km/h, so the following is a physically reasoned model
to be tuned against the road-trip photos.
- Birth: the wake sweeps up the surface dust over the full vehicle width, so initial width is about the vehicle width plus
  wheel tracks (2 to 3 m), initial height is about the vehicle height (1.5 to 4 m).
- Near-field growth: vehicle wake turbulence and the thermal mixing layer lift the cloud. In dry midday July air we expect
  the visible top to reach 5 to 10 m within 10 to 20 s, and a few tens of meters in a long-lived tail with faint density.
- Length: at 80 km/h (22 m/s) the vehicle leaves a trail 22 m long per second. A visible trail of 300 to 600 m behind a
  vehicle (15 to 30 s of travel) is common in photographs; density falls with age t as roughly exp(-t/tau), tau about 15 to 25 s.
  Lingering faint haze for 1 to 3 minutes in near-calm air.
- Drift with crosswind u: the cloud center moves at about u (with u about 0.7 of the 10 m wind near the surface). With a 3 m/s crosswind it
  shifts 3 m per second off the road line, so a 30 s old puff sits about 90 m downwind of the road. This sets the angle of the
  curtain relative to the road.

### 2.2 Dispersion coefficients (neutral class D, x in meters)
- Urban Briggs D: sigma_y = 0.16 x (1+0.0004 x)^-1/2; sigma_z = 0.14 x (1+0.0003 x)^-1/2. CALC from SNIPPET: x=100: 15.7 m and 13.8 m;
  x=1000: 135 m and 123 m.
- Rural Pasquill-Gifford D fit (Turner): sigma_y about 8 m at 100 m, about 68 m at 1000 m. SNIPPET.
- Rural Briggs D sigma_z = 0.06 x (1+0.0015 x)^-1/2: about 5.6 m at 100 m, about 38 m at 1000 m. UNVERIFIED (recalled).
- Time form for a puff in a crosswind: replace x by u t. For a prairie (rural, open) a good start is
  sigma_y = 0.08 u t and sigma_z = 0.06 u t for t up to about 60 s, capped near 25 to 40 m by the mixed layer.
  UNVERIFIED, derived from the rural numbers above.
- Stable night air: smaller sigma_z (class E/F, about 3 times smaller), so the plume stays a thin low sheet. UNVERIFIED.

### 2.3 Settling (Stokes, particle density 2650 kg/m3, air viscosity 1.8e-5 Pa s) CALC
- 10 micron: 0.008 m/s (about 0.5 m/min). Stays aloft for minutes.
- 30 micron: 0.07 m/s (4 m/min). Falls out of a 10 m cloud in about 2 to 3 minutes.
- 100 micron: about 0.6 to 0.8 m/s (Stokes overshoots; real value near 0.6). Drops out in seconds, only seen right at the wheels.
- Consequence: the dense near-field is coarse and drops quickly; the long faint tail is fine (under 20 micron). Model
  density as two modes: coarse fast-decay (tau about 4 s) and fine slow-decay (tau about 30 to 60 s).

### 2.4 Dependence on speed, weight, moisture
- Emission rate per second (what the plume sees) = emission per km times speed, so mass per second scales like speed^2 to
  speed^4 when the per-km value is linear to cubic in speed. For a 60 versus 80 km/h comparison expect roughly 1.8x to 2.4x. UNVERIFIED (derived).
- Weight: AP-42 weight exponent 0.45, so a 3 t truck versus 1.5 t car emits about 1.37x. SNIPPET (exponent), CALC (ratio).
- Moisture: dry July means the AP-42 wet-day correction is at its maximum (no reduction). Dust loading also builds up after dry days.

### 2.5 Appearance
- Color: prairie gravel dust is light tan to pale gray-brown, close to the road surface color; against blue sky it reads
  warm gray. Near the vehicle the cloud is dense and nearly opaque (optical depth over 2 across the plume); at 200 m it is
  translucent (0.1 to 0.5). UNVERIFIED, from the usual visual impression.
- Scattering: coarse mineral dust, SSA about 0.9 to 0.97, so almost no darkening by absorption. Brightness is set by phase
  function. g about 0.7 as a single Henyey-Greenstein lobe is a fair approximation; use two lobes (g1 about 0.8 forward, g2 about -0.3 back,
  weights 0.85/0.15) to keep some side scatter. UNVERIFIED (the lobe fit is ours).
- Backlit low sun: H-G at g=0.7 with scattering angle 15 degrees (cos 0.97) gives p about 10.7 per steradian-normalized, while 150 degrees
  (cos -0.87) gives about 0.07. A ratio of roughly 150 to 1 between a backlit and a sun-behind-viewer view. CALC. Hence the dust
  glows gold and bright against a low sun and looks dull, flat tan with the sun behind the camera. Multi-scatter in thick
  cores softens this to maybe 20 to 50 to 1 in photographs. UNVERIFIED.
- Edge cue: a plume lit from behind has bright rims where thin and a darker core where thick (self-shadowing).

## 3. Calibration table

| Quantity | Value | Tag |
|---|---|---|
| Initial height | vehicle height, 1.5 to 4 m | SNIPPET (proportional) / UNVERIFIED |
| Initial width | 2 to 3 m | UNVERIFIED |
| Height at 15 s | 5 to 10 m (midday unstable) | UNVERIFIED |
| Visible trail length at 80 km/h | 300 to 600 m | UNVERIFIED |
| Density decay tau, coarse / fine | 4 s / 30 to 60 s | UNVERIFIED |
| Total persistence, calm | 1 to 3 min | UNVERIFIED |
| Cloud drift speed | about 0.7 x 10 m wind | UNVERIFIED |
| sigma_y, sigma_z at 100 m rural D | 8 m, 5.6 m | SNIPPET / UNVERIFIED |
| sigma_y, sigma_z at 1000 m rural D | 68 m, 38 m | SNIPPET / UNVERIFIED |
| Speed exponent, per-km emission | 1 (Gillies) to 2.75 (TRAKER signal) | SNIPPET |
| Weight exponent | 0.45 | SNIPPET |
| PM10 coarse mass fraction out to 200 m | over 95% | SNIPPET |
| Stokes settling 10 / 30 / 100 micron | 0.008 / 0.07 / about 0.6 m/s | CALC |
| Asymmetry g, coarse dust | 0.7 (0.65) at 520 nm | SNIPPET |
| SSA, coarse-influenced dust | 0.94 to 0.97 | SNIPPET |
| Backlit versus front-lit radiance ratio | about 150 single scatter; 20 to 50 observed | CALC / UNVERIFIED |
| Optical depth across plume, near / 200 m | over 2 / 0.1 to 0.5 | UNVERIFIED |

## 4. Open questions

- Get readable text for AP-42 13.2.2 (the PDF saved by the fetch tool is compressed; a local text extractor would open it) and
  the Gillies 2005 full text for tower concentration versus height at 7, 50, 100 m. Both would turn SNIPPET to OPENED.
- Plume height versus time for a moving vehicle has no source in hand; try Veranth et al. (wind tunnel and field plume
  work) and Etyemezian EI14 slides at https://gaftp.epa.gov/Air/nei/ei_conference/EI14/session7/etyemezian_pres.pdf.
- Verify rural Briggs sigma_z coefficients against a primary table (EPA, Turner workbook).
- Photo calibration: pick two or three reference photos from reference/ and measure trail length, top height, and the
  backlit-to-front-lit brightness ratio to replace the UNVERIFIED rows.
- Whether to use a single or double H-G lobe for the shader; test by eye against the backlit photos.
