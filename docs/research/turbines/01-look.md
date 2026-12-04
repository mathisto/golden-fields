# Wind turbines: how they look on the prairies, 100 m to 15 km

Research lane, 2026-12-04. Numbers first. Tags: **OPENED** (read the primary text), **SNIPPET** (search-result line only),
**COMPUTED** (our arithmetic, inputs named), **UNVERIFIED** (memory or reasoning, no source). Sound lives in
`docs/research/sound/05-mechanical-sources.md` and beacons in `docs/research/night/03-night-lights.md`; not repeated here
beyond the gaps found against them.

## 0. Findings that change the code (read this first)

1. **Paint is darker than ours.** Canada's day-marking standard accepts RAL 9010 (Y 87.4) through RAL 7035 (Y 57.8), and
   the common manufacturer spec is RAL 7035 at 30 +- 10 gloss units. `palette.turbine` 0xe6e8e6 is Y ~0.79 (COMPUTED),
   closer to white than to the usual 7035, whose linear reflectance 0.578 is about 0xC8C9C8 (COMPUTED). Use ~0xC8 body,
   with the sun-facing side reading near white after the shade() grade.
2. **Our turbines are over 150 m, so they carry mid-tower lights.** Hub 100 m + 68 m blade = 168 m total height. Standard
   621 12.3 puts two CL-864 on the nacelle (one operating) and at least three CL-810 at half the nacelle height (+-10 m,
   i.e. ~40-60 m), flashing at the nacelle's rate. `src/nightlights.js` draws nacelle beacons only (grep: no mid-tower). Gap.
3. **No red tip bands are required in Canada.** Standard 621 12.2(1)(a) asks for white or off-white on the blades, nacelle
   and upper two-thirds of the mast, nothing else. Vestas lists "Aviation Markings on the Blades" only as an option. Keep
   the blades plain.
4. **Blade shape:** real blades are a round cylinder root, widest at ~26% of span, nearly pointed at the tip (0.2 m chord),
   with 25 deg of twist concentrated in the inner third. Ours is a flat plate with linear twist and a 0.7 m tip.
5. **The rotor is not flat:** 5 deg shaft tilt, 3 deg cone, 2.5 m prebend (reference 3.4 MW). Seen from the side the rotor
   is a shallow forward bowl and the blades clear the tower by a margin ours does not show.

## 1. Geometry of the 3-5 MW class

### Machines in Saskatchewan and Alberta (what is actually there)
| Farm | Machines | Source |
|---|---|---|
| Golden South (Assiniboia, 2022, 200 MW, 50 turbines) | Goldwind; one database lists 40 x GW155/4500 + 10 x GW136/4200 (downrated), another "50 GW4S" | SNIPPET: [CBC](https://www.cbc.ca/lite/story/1.6488967), [thewindpower](https://www.thewindpower.net/windfarm_en_31447_golden-south.php), [SaskPower](https://saskpower.com/our-power-future/our-electricity/electrical-system/system-map/golden-south-wind-facility) |
| Centennial (Swift Current, 2005, 150 MW) | 83 x Vestas V80 1.8 MW (an old, small design: 80 m rotor) | SNIPPET: [SaskPower brochure](https://saskpower.com/-/media/saskpower/our-power-future/our-electricity/brochure-centennialwindfacility.pdf) |
| Cypress (Gull Lake) | 16 small V47-class machines, 11 MW | SNIPPET: same brochure family |
| Blue Hill (south of Herbert, 175 MW, 2022) | turbine model and count not found | SNIPPET: search results |
| Riverhurst | nothing found | UNVERIFIED |

So a modern Saskatchewan farm is 4 MW-class, 136-155 m rotors. Province-wide, 8 farms and 615 MW net in 2024 (SNIPPET: [CER profile](https://neb-one.gc.ca/en/data-analysis/energy-markets/province-territory-energy-profiles/saskatchewan.html)).

### Reference numbers
| Item | Value | Source |
|---|---|---|
| Vestas V136-3.45: rotor, swept | 136 m, 14,527 m2 | OPENED: [Vestas 4 MW brochure](https://www.vestas.com/content/dam/vestas-com/global/en/brochures/onshore/4MW_Platform_Brochure.pdf.coredownload.inline.pdf) (same facts in the EDF spec excerpt) |
| V136 blade | 66.7 m long, **max chord 4.1 m**, transport weight 70 t for the set | OPENED, same |
| V136 nacelle | 12.8 m long, 4.2 m wide, **6.9 m high installed (incl. CoolerTop radiator)**, 3.4 m for transport | OPENED, same |
| V136 hub (transport box) | 3.8 m x 3.8 m x 5.5 m | OPENED, same |
| V136 hub heights | 82, 105, 112, **132**, 142, 149, 166 m; tower "steel, tubular, up to 7 sections" at 132 m | OPENED: Vestas brochure + [EDF spec](https://www.edf-re.com/wp-content/uploads/Appendix-B-Draft-Spec-Report_Municipal-.pdf) |
| V136 rotor speed | **5.6 to 15.3 rpm** (STE variant) | OPENED: EDF spec |
| V136 control | cut-in 3 m/s, rated 11.5 m/s, cut-out 22.5 m/s, full-blade feathering | OPENED: EDF spec, Vestas brochure |
| V136 tower | "Large Diameter Steel Tower": larger bottom section for tall hubs; diameters not published in anything found | OPENED (text) / diameters UNVERIFIED |
| SG 4.5-145 | rotor 145 m, 71 m blades, 16,513 m2, hub 107.5-157.5 m, max ~10.8 rpm, tip ~82 m/s | [brochure](https://en.wind-turbine.com/cms/storage/uploads/2021/11/16/siemensgamesaonshorewindturbinesg45145en_uid_6193dae36a732.pdf) OPENED for 145 m/71 m; rpm and hub heights SNIPPET from [wind-turbine-models](https://en.wind-turbine-models.com/turbines/1894-siemens-gamesa-sg-4.5-145) |
| Enercon E-138 EP3 | rotor 138.25 m, hubs 81-160 m, conical steel or hybrid tower | SNIPPET: [Enercon](https://www.enercon.de/en/turbines/e-138-ep3); tower and nacelle shapes UNVERIFIED |
| Road limit on tower sections | ~4.3 m diameter (14 ft) for truck transport under bridges; 80 m tower = 3 sections (patent text); flange bolt circle ~4.0 m, 144 bolts for a 3 MW | SNIPPET: [FARO](https://insights.faro.com/buildit-software/gd-t-in-wind-power-position-tolerances-in-wind-turbine-tower-flanges?lang=fr), [patent](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/10145138) |

### Reference blade and tower, fully tabulated (use this as the shape)
IEA Wind Task 37 land-based **3.4 MW, 130 m rotor, 110 m hub** (the only openly published full geometry in the class;
[NREL/TP-73492](https://www.osti.gov/servlets/purl/1529216), OPENED, Tables 2, 7, 19, 20, 45 and A.1). Blade root radius
1.3 m; blade length ~63.7 m. Station = fraction eta of blade length from the root:

| eta | chord (m) | twist (deg) | rel. thickness | prebend (m) |
|---|---|---|---|---|
| 0 to 0.02 | 2.60 (round root) | 20.0 | 100% (circle) | 0 |
| 0.10 | 3.40 | 17.9 | 65% | 0 |
| 0.20 | 4.18 | 11.8 | 41% | 0.03 |
| **0.26** | **4.30 (max)** | 8.7 | 37% | 0.06 |
| 0.40 | 3.80 | 3.2 | 33% | 0.18 |
| 0.60 | 2.51 | 0.6 | 27% | 0.53 |
| 0.80 | 1.90 | -0.75 | 22% | 1.20 |
| 0.90 | 1.65 | -1.7 | 21% | 1.73 |
| 0.96 | 1.01 | -3.1 | 21% | 2.15 |
| 1.00 | **0.20** | -4.6 | 21% | **2.50** |

Rotor: **shaft tilt 5 deg, cone 3 deg**, max tip speed 80 m/s, rotor speed 3.8-12.9 rpm, rated TSR 8.2 at 11.75 rpm,
max yaw rate **0.25 deg/s** (Tables 2 and 7 and text). Blade thickness at max chord 1.6 m (absolute): from the side the
blade near the root is a 1.6-1.7 m thick airfoil, 0.35 m at 90% span, 0.04 m at the tip.
Tower (Table 45): conical sections, piecewise linear diameter, wall steps at each flange; this optimizer design is 5.99 m
at the base staying near 5.9 m to 60% height, then 5.1, 4.4, 3.6, **3.0 m at the top**. Use it only for the top half:
a 5.9 m base cannot be trucked in one piece (4.3 m limit above), so a Vestas-style tower (4.3 m base shell sections or
split-shell large diameter base) is more representative of 4 MW farms. Our 4.3 m base / 2.7 m top is in the right range.
Wall thickness 57 mm at the base falling to 22-27 mm up top (not visible).

### Our turbine against these (src/turbines.js: hub 100, rotor 136, tower 4.3 m to 2.7 m, nacelle box 3.8 x 3.9 x 11 m)
| Part | Ours | Real | Cost to fix |
|---|---|---|---|
| Blade chord | 2.6 to 4.2 at 20% span, linear to 0.7 at tip | peak 4.1-4.3 at 26%, 1.9 at 80%, 0.2 at the very tip | change 3 numbers in the chord expression |
| Root | flat plate, 2.6 chord | round cylinder, 2.6 m, first ~3% of span | stub tube of 8 sides |
| Twist | 17 deg linear root to tip | 20 deg at root, 0 by mid span, -4.6 at the tip | `twist = 20*exp(-s*5) - 4.6*s^3` style curve |
| Prebend, cone, tilt | none | 2.5 m, 3 deg, 5 deg (3.4 MW ref) | z += 2.5 s^2.6; cone 3 deg; tilt the rotor and nacelle 5 deg about x |
| Nacelle | 11 m box | 12.8 m long, 4.2 m wide, tapered nose, raised radiator box at the rear to 6.9 m | add a second box (2.5 x 1.5 x 4 m) on the rear roof |
| Spinner | cone r 2.0, 3.6 long | blunt ogive roughly 3.8-4 m across, ~5.5 m long with hub | a rounded cone: add 1 ring |

## 2. Paint and surfaces

- **Colour.** Standard 621 Table 12-1 accepts, with CIE xy and luminance factor Y: RAL 9010 pure white (0.320, 0.338, Y 87.4),
  RAL 9016 traffic white (Y 88.5), RAL 9002 grey-white (Y 68.8), RAL **7035 light grey (0.312, 0.333, Y 57.8)**; "off-white"
  must have Y >= 0.57, white >= 0.80. OPENED: [Standard 621](https://tc.canada.ca/en/corporate-services/acts-regulations/list-regulations/canadian-aviation-regulations-sor-96-433/standards/standard-621-obstacle-marking-lighting-canadian-aviation-regulations-cars), 12.2(1) and Table 12-1. Note 7035 sits right at the legal floor. Manufacturer documents name RAL 7035 for nacelle, tower and blades; alternatives RAL 7038 or 9016 (SNIPPET: German permit documents, e.g. [Enercon/eno Farbgebung](https://uvp-verbund.de/documents-ige-ng/igc_nw/0c02f827-5d90-48cb-a03a-3a0b6b113952/4.12-D0185200_16.0_de_TB_Farbgebung.pdf)). No source found for RAL 9010 on blades.
- **Neutral.** 7035 chromaticity is within 0.003 of the equal-energy point: a neutral gray, not warm and not blue.
  The look comes from lighting: sunlit side ~white, shaded side picks up the sky's blue.
- **Which parts must be painted.** Only blades, nacelle and the *upper two-thirds* of the mast (621 12.2(1)(a)). The lower
  third is free. Enercon towers are known for a green gradient at the base (UNVERIFIED, memory); we leave it out.
- **Gloss.** Manufacturer specs ask for matt: gloss "below 30 +- 10 GU" per ISO 2813, 7035 "as low-gloss as technically
  sensible" (SNIPPET: same permit documents). Scottish guidance says the same: matt or light-absorbent finishes, paint reflection
  minimized (OPENED: [SNH Siting and Designing Wind Farms, 2.9](https://tethys.pnnl.gov/sites/default/files/publications/SNH-2017-Siting-Designing-Wind.pdf)).
  Consequence: roughness ~0.5 on a GGX-like lobe, no mirror flashes. A blade glint is a *broad soft sheen* when the blade's
  chord plane reflects the sun toward us; at 30 GU it peaks at grazing. Visible sparkles on blades are rare. (Glint
  frequency: UNVERIFIED.)
- **Light grey reads bright in some light and fades against grey sky.** SNH: "Pale grey turbines will look bright in certain
  light conditions"; "light grey ... best balance ... when seen against the sky, although this works less well when viewed
  against the land"; light turbines against a land backdrop can be more prominent than light or dark against sky. OPENED, SNH 2.9.
- **Leading-edge erosion and dirt.** Erosion is mainly from rain (also sand, hail), confined to the leading edge of the outer
  part of the rotor; dirt and insects stick to the leading edges; heavy erosion cuts AEP up to ~5%, delamination ~25%. SNIPPET:
  [Sandia](https://energy.sandia.gov/programs/renewable-energy/wind-power/leading-edge-erosion/). Visual: a darker, rougher
  band along the leading edge of the outer third (UNVERIFIED, reasoning). From 1 km this is a ~0.1 m strip: sub-pixel, so
  it only darkens the leading edge by ~5% on the outer 30%.
- **Oil streaks.** No source found for how they look. Practical: gearbox/hydraulic leaks are on some machines near the nacelle
  rear and run down the tower as a dark vertical strip, a few percent of machines (UNVERIFIED). Cheap: per-turbine hash picks
  ~10% with a 2-3 m wide dark streak at 0.3 alpha under the nacelle.
- **Tower seams.** Sections are conical, joined by bolted flanges: a slight kink in the silhouette every 18-27 m (7 sections at
  132 m, 3 at 80 m) and a faint horizontal seam line; each section is also rolled from plate "cans" with girth welds every
  ~2-4 m (UNVERIFIED on can length). Too fine to see past ~500 m. Gradient: darker toward the base (road/field dust), UNVERIFIED.

## 3. Motion

| Quantity | Value | Source |
|---|---|---|
| Rotor speed range | V136: 5.6-15.3 rpm; 3.4 MW ref: 3.8-12.9; SG 4.5-145: to 10.8 | OPENED / SNIPPET above |
| Blade-pass frequency | 3 x rpm / 60 = 0.30 Hz at 6 rpm, 0.55 at 11, 0.77 at 15.3 | COMPUTED |
| Tip speed | 80-109 m/s; 71 m/s at 10 rpm on 136 m | COMPUTED from rpm, D |
| Angle per frame at 60 fps | 0.6 deg (6 rpm), 1.0 (10), 1.5 (15.3) | COMPUTED: no aliasing, no blur needed |
| Yaw rate | max 0.25 deg/s: a 90 deg wind shift takes 6 min | OPENED, NREL/TP-73492 text |
| Cut-in / cut-out | 3-4 m/s / 22.5-25 m/s; blades feather then; shaft idles ~1-2 rpm or stops | OPENED |
| Rotor shape in rotation | one revolution is 4 s at 15 rpm, 10 s at 6 rpm | COMPUTED |

- **Looks like:** at 1-5 km the blades look slow, ~1 revolution per 6 s, despite an 80 m/s tip: tip angular speed at 5 km
  is 0.94 deg/s (COMPUTED). The eye sees a lazy pinwheel, not a blur; there is no motion blur from the eye. The flicker of
  blades passing in front of the sun or a bright sky is the blade-pass rate, 0.5 Hz, i.e. slow pulses of light and dark. Do
  not add blur to blades at 60 fps. Whatever blur shows, it comes from a film-shutter model: skip it.
- **Phases.** Neighboring rotors are independent: different phases and rpm within a few percent, and some are stopped for
  maintenance or curtailment. A farm where every rotor is in sync, or all stopped, reads fake. We already have per-turbine
  phase; add a per-turbine rpm factor (0.95-1.05) and a ~5% parked fraction (UNVERIFIED rates).
- **Yaw.** Rotors face the wind within a few degrees. Ours: jitter +-0.06 rad (+-3.4 deg), reasonable. After a front passes
  the rotors yaw slowly (0.25 deg/s), not in step; adding a per-turbine lag (3-8 min for 90 deg) is cheap. Seen side-on
  (wind across the view) the rotor is edge-on: three blades read as a single thin vertical stroke, a "+" or "Y" at best.
- **Shadow flicker.** Frequency = blade-pass rate, 0.3-0.8 Hz, well under the 3 Hz epilepsy guideline (Harding 2008:
  three flashes per second = 60 rpm for three blades; SNIPPET: [Epilepsia](https://www.ncbi.nlm.nih.gov/pubmed/18397297)).
  Reach on flat ground (COMPUTED, 168 m tip height): sun at 5 deg: 1.9 km; 10 deg: 950 m; 20 deg: 460 m; 45 deg: 170 m. The
  blade's sharp umbra disappears where the sun's 0.53 deg disc is bigger than the chord, roughly 107 x chord: 4.2 m chord by
  450 m, 1.9 m outer chord by 200 m. Beyond that it is a soft dip in brightness, 10-30% (UNVERIFIED depth), strongest on
  clear days and zero under cloud (Smedley et al.: greatest contrast in clean, cloud-free air; SNIPPET above).
  Render: a soft dark ellipse stretched along the sun azimuth, pulsing at blade-pass, 450 m max, only at sun elevation < 20 deg.

## 4. Distance appearance

Angular size in arcmin (3438 x size / distance, COMPUTED); human acuity ~1 arcmin; our 5120 px at 90 deg horizontal field is ~1.05 arcmin/px.

| Distance | Tower base 4.3 m | Tower top 3.0 m | Blade max chord 4.2 m | Blade at 80% span 1.9 m | Blade at 96% 0.65 m | Rotor dia (deg) | Tower+blade 168 m (deg) |
|---|---|---|---|---|---|---|---|
| 1 km | 14.8 | 10.3 | 14.4 | 6.5 | 2.2 | 7.8 | 9.6 |
| 3 km | 4.9 | 3.4 | 4.8 | 2.2 | 0.74 | 2.6 | 3.2 |
| 8 km | 1.85 | 1.29 | 1.8 | 0.82 | 0.28 | 0.97 | 1.2 |
| 15 km | 0.99 | 0.69 | 0.96 | 0.44 | 0.15 | 0.52 | 0.64 |

- **What vanishes first.** The outer third of each blade (chord 0.65-1.9 m) crosses 1 arcmin between 2.2 and 6.5 km and 0.5 arcmin between
  4.5 and 13 km, while the tower (3-4.3 m) stays above 1 arcmin to ~12-15 km. So from ~5 km the blades look like three hairlines thinner
  than the tower; from ~10 km only the inner blades remain; by 15 km the nacelle and a hairline remain, the tower is ~1 px.
  Do not drop the blades: keep them at coverage-correct subpixel width (see cue 6 below) so they fade rather than flicker.
- **Aerial perspective.** Contrast of a dark object against the horizon sky falls as exp(-3.912 d / V) (Koschmieder, COMPUTED; V = meteorological range):

| d | V = 50 km (clean) | V = 25 km (fair) | V = 10 km (haze) |
|---|---|---|---|
| 1 km | 0.93 | 0.86 | 0.68 |
| 3 km | 0.79 | 0.63 | 0.31 |
| 8 km | 0.54 | 0.29 | 0.04 |
| 15 km | 0.31 | 0.10 | 0.003 |

  For light-grey (not dark) paint the intrinsic contrast against bright sky is already low (Y 0.58 vs a sky of Y ~1), so
  turbines on the horizon band are *closer to the airlight* than a dark object: in the sunlit direction a pale turbine can
  nearly vanish into the horizon glow, while the shaded side stays visible; the tower base against the land shows more
  than the blades against the sky (SNH 2.9; the "land versus sky" compromise). Our `shade()` haze already applies the extinction
  to everything; check the turbine does not use a *separate* contrast curve.
- **Earth curvature.** An observer at 1.7 m eye height on flat ground has a 5 km horizon; the tower is cut by ground
  curvature d^2/(2 x 7/6 x 6371 km) (COMPUTED): 4 m at 8 km, 15 m at 15 km, 42 m at 25 km, 108 m at 40 km. At 15 km
  the base is hidden by 15 m of ground drop, in practice shelterbelts hide more. The tip is still above the horizon past 40 km.
- **Sunset silhouette.** Backlit, the sunward side goes near black against the glowing sky from sun elevation ~ -2 deg, the
  rim catches a thin warm edge on the sunward flank, blades read as thin dark strokes; the sky near the horizon sets the haze colour
  and the turbine takes it: a farm at 8-15 km becomes a row of faint blue-mauve verticals (UNVERIFIED; see `twilight/03-look.md`
  item 6). Against dusk, rotation keeps blades visible after the tower vanishes.
- **Night.** Already in `night/03-night-lights.md`. Standard 621 re-checked: CL-864 red, **20-40 flashes/min** (we use 30),
  all lights of a farm flash simultaneously (12.2(2)(b)(vi)), perimeter ~900 m apart, corners lit, plus the dominant turbine
  (12.2(2)(b)(i)-(iii)); nominal intensity 2000 cd, 1500 cd at night in the Table 13-2 row. OPENED, Standard 621. Intensity-reduction
  lighting (LIR) may drop CL-864 to 30% between 5 and 10 km visibility, 10% above 10 km (Table 16-1). New: >150 m turbines add
  the **mid-tower CL-810 flashing with the nacelle** (12.3(2)(b)), and the nacelle carries two CL-864 one above the other, one operating.

## 5. Layout

- **Spacing.** Rule of thumb ~5-9 D along the prevailing wind and ~3-5 D across (SNIPPET: [industry brochure, RESDM](https://cdn.asp.events/CLIENT_Innovati_94A26F7C_B3C0_752F_CC179EFAFD17992A/sites/Innovation-Zero-2023/media/libraries/exhibitor-brochures/19552-Windfarm-Cluster-Spacing-JM.pdf)); Altamont rows 6.8-10.2 D, average 8.5 D (SNIPPET: NREL-authored). Ours 7 D x 3.5 D: inside the common band. 136 m x 7 = 950 m, 136 x 3.5 = 476 m.
  Real Prairie farms are looser than a grid: strings along property or road-allowance lines, spacing irregular within ~20%
  (UNVERIFIED; the grid with 35%/25% jitter already approximates it).
- **Farm size.** Golden South 50 turbines for 200 MW; Centennial 83. A farm covers several km, so 3-5 turbines in a view
  band at 3 km and a half-dozen rows to the horizon is the right count. Farms are separated by open prairie; the 900 m beacon
  spacing is why every second turbine on the edge flashes.
- **Base.** Gravel pad and a short access spur (graded, about 5-6 m wide; UNVERIFIED), a crane hardstand of a few 10s of m (UNVERIFIED),
  a buried foundation 20-25 m across under a gravel/grass circle (UNVERIFIED), a door at 1 m height, a small padmount
  transformer beside the tower unless it is inside (SNH 2.10 sourced the "inside the tower or separate" choice). Draw: a 25 m
  gravel-tan disc under every turbine, a 5 m strip to the nearest road allowance. Cheap and visible from the road.
- **Substation.** Fenced gravel yard with a few boxes and a lattice take-off structure; in the farm, collector lines are usually
  buried (UNVERIFIED), so no poles appear between turbines. Not a priority.

## 6. Eight cues renderers get wrong, ranked by visual payoff

1. **Subpixel blade coverage.** Thin geometry aliases into flicker at 3-15 km; real blades fade smoothly (pixel scale ~1 arcmin
   above). Cheap: in the vertex shader widen the blade chord to a minimum of one pixel at the current distance and multiply alpha
   (or color toward sky) by `trueChord / minChord`; same for the tower top. Zero extra geometry.
2. **Paint value and sheen.** Y 0.58 and gloss ~30 GU, not Y 0.79 white: change `palette.turbine` to ~0xC8C9C8; add a soft
   lobe `pow(max(dot(n, h), 0), 8) * 0.12` and a stronger term when the blade normal faces the sun at grazing. Matte, not chrome.
3. **Blade planform.** Round root, peak chord at 26%, 4.2 m chord to 0.2 m tip, twist concentrated at the root. Three numbers in
   `rotorGeometry`; the silhouette instantly reads as "modern blade", not "plank".
4. **Rotor geometry: tilt, cone, prebend.** 5 deg tilt, 3 deg cone, 2.5 m prebend (z += 2.5 s^2.6). Visible from the side; also
   removes the "flat disc" look. Needed for tower clearance at the lowest blade (see 7).
5. **Per-turbine variation in a farm.** rpm +-5%, ~5% parked with blades feathered, yaw lag. Without it the farm reads as a
   single instanced mesh. Cheap: per-instance hash multiplies the shared angle rate.
6. **Night: mid-tower flashers, synchronized.** >150 m machines carry CL-810 at ~50 m plus CL-864 on the nacelle, all flashing on
   the same clock, 2000 cd nominal. Extra point light per lit turbine at y = 50 on the same flash pulse; one more sprite per beacon.
7. **Tower: conical sections with kinks, dirt gradient, lower-third freedom.** Tower base ring flange and a darker lowest 15 m (dust);
   the kinks every 18-27 m are visible only as a 1 degree silhouette break, so do them in the normal not the mesh.
8. **Nacelle silhouette and the sun's shadow.** Cooler-top box at the rear roof (6.9 m installed height vs 3.4 m body) and tapered nose break
   the "toaster" shape; and the long low-sun shadow with 0.5 Hz flicker (450 m max beyond which it is a soft dip). One added box plus a
   soft stretched ellipse on the ground shader.

Open items for the next session: wind-farm substation and pad geometry, the Enercon base paint and the green gradient, a real
V136/GW155 tower diameter table (Vestas site/UVP PDFs were behind bot checks), and a photo check of oil streak prevalence and glint frequency
against `reference/` (Matt's photos), since those are UNVERIFIED here.
