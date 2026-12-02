# Plume audit: size, opacity, lifetime, exhaust (lane 9)

Scope: audit `src/dust.js` and the `gridDust` weights in `src/cars.js` against what is published on vehicle dust plumes on
dry gravel roads, so a plume reads right from 100 m to 3 km; then decide on diesel exhaust, heat shimmer, and dust from
paved Highway 1. Triggered by Matt (2026-12-02): "one of them was giving off way too much smog behind it", seen in
`.scratch/shots/d1-now.png`. Written 2026-12-02. This audits `SYNTHESIS.md`, `02-dust-plumes.md` and `03-rendering-dust.md`; it
does not redo them.

Evidence legend: **OPENED** = we fetched the page or PDF and read the text (several pages were read through a PDF-to-text
step or a full-text XML mirror, noted per item). **SNIPPET** = a search-result summary only. **UNVERIFIED** = our knowledge
or reasoning. **CALC** = our arithmetic from numbers labeled above (the arithmetic is rerunnable; the inputs carry their own
labels). No photo with measurable scale was found; no peer-reviewed plume height or opacity measurement was found. The
size and opacity targets below are therefore constraints from mass, dispersion and optics, not a fit to photos. Tune them
against Matt's road-trip photos and keep one scalar (`D0`) to do it with.

## Top findings

1. **Our plume is about 3x to 10x too opaque past the first few seconds, and it violates its own calibration table.**
   `02-dust-plumes.md` section 2.5 gives optical depth across the plume of over 2 near the vehicle and 0.1 to 0.5 at 200 m.
   The code gives a side-on optical depth of 0.96 at 200 m behind a pickup (age 10 s) and about 1.9 behind a grain truck,
   before the billow noise (mean about 1x) and the glancing-view path boost (2x to 3x along the trail). CALC from the
   constants below.
2. **The mass is the cause, not the spread.** Our column density at birth is `22 * e` (extinction cross-section per meter of
   trail, m^2/m); at 40 s, 3.6. A mass estimate from the measured emission factor gives about 0.1 to 0.5 m^2/m for
   the persistent PM10 part. That chain has an UNVERIFIED link (mass extinction efficiency, section "Mass check"), so we
   recommend a conservative 3x cut, not the 20x the chain implies.
3. **Lifetime is too long.** A pickup at 22 m/s leaves a visible (tau above 0.1) trail for 54 s, which is 1.2 km of road; tau
   falls under 0.02 only at 66 s (1.45 km). Lane 2's own calibration says 300 to 600 m visible and 15 to 30 s of travel. A
   500 m wall of dust is a 23 s trail; ours is more than twice that.
4. **Visible height is too tall.** Where tau drops to 0.02 above the centerline, our tops are about 21 m at 30 s and 26 m at 50
   s (CALC). The Gaussian and spreading are fine (below); the extra height is the thick tail of a too-heavy plume. Cutting mass
   cuts visible tops to about 9 to 15 m with no change to sigma.
5. **Spread and rise are right.** Sigma 1.5 + 0.3 a^0.85 gives 6.9 m at 30 s; rural Pasquill-Gifford D gives sigma_y of 8 m and sigma_z of
   5.6 m at 100 m downwind, which is about 25 to 30 s at 3 to 4 m/s (SNIPPET and UNVERIFIED, from lane 2). The initial 1.5 m
   matches the injection-height convention (below). Do not touch growth.
6. **Speed scaling is right; weight scaling is a judgment call.** Mass per meter linear in speed is what the TRAKER
   calibration implies (OPENED). Weight: AP-42 and Gillies disagree by 5x, so the 1.8 for grain trucks sits inside a wide
   range; raise it to 2.2 and give trucks a bigger wake.
7. **Wind and surface moisture are not modeled.** Plume residence time is longer in light wind (OPENED, Kacer 2024), and
   emission falls with surface moisture (OPENED, AP-42). Two small additions give both (recommendations 5 and 6).
8. **No visible exhaust.** A 2026 prairie scene needs none at cruise, on Highway 1 or the grid. Heat shimmer from stacks
   is too small to see beyond about 100 m. Skip both. Highway 1 raises no vehicle dust.

## Evidence

### Emission and its dependence on speed, weight and moisture

- **AP-42 13.2.2 (Nov 2006), OPENED** (PDF from the fetch tool, text via pdftotext). Public-road Eq. 1b: E = k (s/12)^a (S/30)^d /
  (M/0.5)^c - C. PM10: k 1.8, a 1, c 0.2, d 0.5; PM30 (TSP): k 6.0, a 1, c 0.3, d 0.3. Speed S in mph, silt s in %, moisture M
  in %. Tested range: 16 to 88 km/h, 1.4 to 2.7 Mg, surface moisture 0.03 to 13%. 1 lb/VMT = 281.9 g/VKT. Eq. 2 scales
  annual emission by (365 - P)/365 for P wet days. Roads "dry quickly after a rainfall or watering, because of
  traffic-enhanced natural evaporation".
  CALC, silt 10%, 80 km/h (50 mph), M 1%: PM10 about 475 g/VKT, TSP about 1,330 g/VKT. Silt 5% to 15% spans 240 to 710 g/VKT PM10.
  Moisture 0.5% to 2%: PM10 x 0.76. Speed 70 to 90 km/h: x 1.13 (d = 0.5).
- **Kacer et al. 2024, Environ. Sci.: Atmos., Iowa gravel road, OPENED** (Europe PMC full-text XML; the publisher page returned
  403). Inverse-modeled PM10 emission factor 444 g/VKT against 795 g/VKT from AP-42 for the same site (road traffic, 80 km/h
  assumed). A photometer 15 m from the centerline and 1.5 m high recorded 147 plumes from passing cars, all measured at
  least 3 days after rain. Geometric means: average 4,278 ug/m^3, peak 18,743 ug/m^3, time to peak 8.2 s, residence time
  7.4 s (our reading of the table). Speed and wind speed were significant for concentration and mass; speed was not
  significant for the time variables; residence time was longer in low wind and when the wind ran along the road. Single-vehicle
  peaks can exceed 10,000 ug/m^3. Plume meander starts under 2 m/s.
- **Etyemezian et al., TRAKER slides, OPENED** (gaftp.epa.gov EI14 presentation, via pdftotext). TRAKER signal T goes as speed
  to the 2.96 (Treasure Valley) and 2.75 (Ft. Bliss); unpaved emission factor = 8.36 T^(1/3) g/veh-km; paved = 0.33 T^(1/3).
  CALC: emission factor per vehicle-km goes as speed^0.92 to 0.99, so mass per meter of road is linear in speed.
- **Gillies et al. 2005, Atmos. Environ., SNIPPET** (ScienceBase abstract and search summary): strong linear dependence on speed and
  weight; emission factors from about 0.8 x speed (km/h) for a 1,200 kg car to 48 x speed for an 18,000 kg vehicle; wake size
  grows roughly linearly with vehicle height; injection height matters most under stable air and least under unstable air.
  CALC: 1,200 to 18,000 kg with a factor of 60 means a weight exponent near 1.5. AP-42 industrial roads use 0.45.

### Plume size and persistence

- **Etyemezian, EI12 paper on transportable fraction, OPENED** (gaftp.epa.gov, via pdftotext). "Initially, the dust cloud is very
  dense, sometimes to the point of being opaque", then dispersed by mechanical mixing and buoyant eddies. Near-source region
  (hundreds of meters): rapidly expanding vertically; far downwind: concentration nearly invariant with height. sigma_z0 is
  half the injection height. ISC3, neutral: at 200 m downwind the concentration at 1 m is 6% of the near-road value while
  90% of the particles are still airborne. Gillies 2002: no measurable PM10 removal by 100 m (unstable, sparse cover);
  Veranth 2003: 85% removed over 95 m at night over rough terrain. Read: in July daytime the dust thins by spreading, not by
  falling out.
- **Iowa DNR haul-road guidance, SNIPPET:** plume top = 1.7 x vehicle height, release at half that. With sigma_z0 = top/2 this
  gives sigma_z0 of about 0.85 x vehicle height: pickup (1.9 m) 1.6 m; car (1.45 m) 1.2 m; semi (4 m) 3.4 m.
- **Alaska DEC field guide, SNIPPET:** "large, nearly opaque clouds lofted behind vehicles can quickly obscure a driver's vision for
  several seconds or longer"; hot dry roads need water every 20 to 25 minutes for sight distance. Qualitative.
- No source gave plume height versus time, visible trail length, or opacity at 50, 200 and 1,000 m. Say so plainly: the
  lane 2 rows for these remain UNVERIFIED. The numbers below are constrained, not measured.

### Mass check (opacity), CALC with an UNVERIFIED link

Let D be extinction cross-section per meter of trail (m^2/m); side-on optical depth through a round Gaussian tube of sigma s
is tau = D / (s sqrt(2 pi)); the shader uses exactly this.
- Mass per meter, persistent part: 0.44 to 0.8 g/m of PM10 (Kacer inverse model to AP-42 at their site; our AP-42 pass at 10%
  silt gives 0.48).
- Mass extinction efficiency, UNVERIFIED (Mie, density 2,650 kg/m^3): about 0.1 to 0.2 m^2/g for 5 to 10 um coarse dust, 1 to 2
  m^2/g for the PM2.5 tenth. A PM10 mix of about 0.3 m^2/g (range 0.15 to 0.6).
- D = 0.13 to 0.5 m^2/m for the PM10 part; a larger TSP load (3.3x PM10 by the ratio of AP-42 k, 6.0 to 1.8) falls out in seconds and extinguishes
  little. Near the wheels the airborne mass is much higher than the downwind emission factor, which is why the first
  seconds can be opaque (OPENED, Etyemezian). No source quantifies it.
- Kacer cross-check: peak 18.7 mg/m^3 at 15 m x 0.3 m^2/g = 0.0056 per meter; across a 10 m wide plume tau is about 0.06
  (0.03 to 0.11), or 0.1 to 0.3 if the photometer under-reads coarse dust 3x. Plume age at 15 m and 3 m/s crosswind is about
  5 s. Our model at 5 s: tau 1.8 for a pickup.
- Result: our D is 10x to 50x above the mass estimate at 10 to 40 s and about 5x to 15x above the Kacer-derived tau at 5 s. The
  chain is soft (efficiency, plume width), so we recommend 3x, a fraction of the gap, and a tuning scalar.

## Our current parameters (exact, from `src/dust.js` and `src/cars.js`)

| Item | Code |
|---|---|
| Segment spacing, AGE, segments | `DT` 1 s, `AGE` 70 s, `NSEG` 71, `MAXS` 1024 (14 plumes max) |
| Wind advection | `W = 1.6 * windSpeed` m/s (default 3 gives 4.8); drift = W * age |
| sigma | `sg = 1.5 + 0.3 a^0.85` (m) for all vehicles; same value across and up |
| Center height | `lift = max(1.5 + 0.12 a, 0.8 sg)` above ground |
| Mass modes | `m = 0.55 exp(-a/4) + 0.45 exp(-a/40)`; `fade = clamp((70 - a)/12, 0, 1)` |
| Column density | `dens = 22 * e * m * fade`; tau = dens / (sg sqrt(2 pi)) side-on; billow multiplier `max(0.85 n + 1, 0.1)` |
| Weight `e` | `GRID_KINDS.dust * v / 22`: pickup 1 (60% of traffic), crossover 0.8 (14%), tractor+hopper 1.8 (20%), sedan 0.7 (6%) |
| Speeds | per road and direction `v = 19 + 6 r` m/s (68 to 90 km/h), the same for every kind in the stream |
| Visibility | `p.dust > 0.5 && p.traffic > 0.5 && p.gridRoads > 0.5`: on or off |

## Table: current vs evidence vs recommended

Side-on tau for a pickup at 22 m/s, tau = D/(sg sqrt(2 pi)), CALC. Recommended uses D0 = 7, AGE 55, fade 10 s, modes
`0.65 exp(-a/3.5) + 0.35 exp(-a/30)`, same sigma.

| Age (s) | Trail behind (m) | sigma (m) | Current tau | Recommended tau | Evidence for the target |
|---|---|---|---|---|---|
| 0 | 0 | 1.5 | 5.9 | 1.9 | near-wake "sometimes opaque" (OPENED); lane 2: over 2 (UNVERIFIED) |
| 2 | 44 | 2.0 | 3.3 | 0.95 | 02 section 2.5; Alaska "nearly opaque ... several seconds" (SNIPPET) |
| 5 | 110 | 2.7 | 1.8 | 0.47 | Kacer-derived 0.06 to 0.3 at about 5 s (CALC) |
| 10 | 220 | 3.6 | 0.96 | 0.22 | lane 2 at 200 m: 0.1 to 0.5 |
| 20 | 440 | 5.3 | 0.46 | 0.10 | lane 2 visible trail 300 to 600 m |
| 30 | 660 | 6.9 | 0.27 | 0.05 | mass estimate about 0.02 to 0.1 (CALC) |
| 40 | 880 | 8.4 | 0.17 | 0.03 | |
| 50 | 1,100 | 9.8 | 0.11 | 0.01 | |
| 60 | 1,320 | 11.2 | 0.07 | 0 | |

| Quantity | Current | Evidence | Recommended |
|---|---|---|---|
| Time tau above 0.1 / above 0.05 / above 0.02 | 54 / 62 / 66 s | lane 2: visible 15 to 30 s, 1 to 3 min faint in calm (UNVERIFIED) | 19 / 31 / 46 s |
| Visible trail (tau above 0.05) at 22 m/s | 1.4 km | lane 2: 300 to 600 m (UNVERIFIED) | 0.7 km |
| Visible top, tau above 0.02 at 30 s | about 21 m | lane 2: 5 to 10 m at 15 s (UNVERIFIED); Iowa top 3 m at birth (SNIPPET) | about 15 m |
| `AGE` | 70 s | residence 7 to 15 s at a point, longer in low wind (OPENED Kacer) | 55 s at windSpeed 3; see wind scaling |
| Fade width | 12 s | none | 10 s |
| Column density `dens` | `22 * e * m` | sections above | `7 * e * m` (call it `D0`) |
| Mode split / taus | 0.55/0.45, 4 s / 40 s | 02 section 2.3: coarse 4 s, fine 30 to 60 s (CALC Stokes) | 0.65/0.35, 3.5 s / 30 s |
| sigma growth | 1.5 + 0.3 a^0.85 | Briggs rural D 8 m / 5.6 m at 100 m (SNIPPET, UNVERIFIED) | keep |
| Center height | max(1.5 + 0.12 a, 0.8 sg) | ground-reflected Gaussian centroid about 0.8 sigma_z | keep |
| Initial sigma and height | 1.5 m, 1.5 m, all kinds | Iowa: sigma_z0 about 0.85 x vehicle height; Gillies: linear in height | per kind: pickup 1.5, crossover 1.4, sedan 1.2, truck 2.6 |
| Speed scaling | linear (`v / 22`) | TRAKER: linear (OPENED); AP-42 1b: speed^0.3 to 0.5 | keep |
| Weight, tractor+hopper | 1.8 | AP-42 b = 0.45: 2.1x (empty, about 14 t) to 3.7x (loaded, about 50 t); Gillies exponent 1.5: 10x or more | 2.2 |
| Weight, crossover / sedan | 0.8 / 0.7 | AP-42 1b has no weight term; Gillies gives 0.4 to 0.75 for a 1.2 t car | keep |
| Wind effect on lifetime | none | longer residence in low wind (OPENED Kacer) | `AGE` scaled by wind |
| Surface moisture, rain | `p.dust` on/off | PM10 goes as M^-0.2 (OPENED); roads dry fast (OPENED) | `p.dust` as a continuous 0 to 1 multiplier |

Perf side effect: `AGE` 55 cuts segments per plume from 71 to 56, so `MAXS` 1024 holds 18 plumes instead of 14.

## Exhaust

Evidence:
- 2007 U.S. heavy-duty PM standard 0.01 g/bhp-hr, 90% below the 1994 limit of 0.1; manufacturers met it with a
  diesel particulate filter; the 2010 NOx standard added SCR. ACES testing: PM 86% below the standard. SNIPPET.
- Active DPF regeneration on a parked 2007 truck showed "faint gray smoke" at the start of soot combustion; a 2010 truck
  emitted far less. SNIPPET (a NIOSH-described study).
- Non-road diesel (tractors, 174 hp and up) reached Tier 4 Final, with DPF or SCR, in 2014 to 2015. SNIPPET.
- Canadian on-road rules follow the U.S. 2007 and 2010 standards, so model year 2007 and later trucks sold in Canada are
  DPF-equipped. UNVERIFIED (our knowledge, not opened here).
- Older farm trucks and pre-2014 tractors have no DPF and smoke black under hard acceleration or lugging. UNVERIFIED.
  Share of such trucks on a Saskatchewan grid road in July: unknown; a third to a half of farm trucks is a guess.

Reasoning: all our traffic drives at a constant speed (`v` fixed per stream), so there is no acceleration or lugging to put
smoke on. A black puff from a 2 m stack is 1 m wide: at 110 degrees horizontal field of view on 5,120 px, about 1.2 px per meter
at 1.5 km and 6 px per meter at 300 m (CALC, UNVERIFIED field of view). It is invisible at the distances we show vehicles.

Heat shimmer from a stack: the exhaust is hot only for a few meters behind the pipe; any shimmer is under a few meters
wide and visible within about 100 m, which a driver of Highway 1 would only see on a truck within view for seconds. Skip it.
A ground mirage over hot asphalt (a far-field shimmer band on Highway 1 at 1 to 3 km) is a larger realism lever than
anything from a tailpipe, and is an atmosphere item, not a vehicle item.

Recommendation: no visible exhaust, no stack shimmer, on any vehicle. If Matt later adds stops, hills or acceleration
zones, add a short thin dark puff (1 to 3 s) for pre-2007 farm trucks only (hash on vehicle id, about 30%).

## Paved Highway 1

No vehicle dust at cruise. Evidence: TRAKER paved emission factor = 0.33 T^(1/3) against unpaved 8.36 T^(1/3) (OPENED); Lake Tahoe
paved-road PM10 flux-tower factors 229 to 735 mg/km (OPENED, same slides) against about 444 to 800 g/VKT on gravel (OPENED
Kacer; AP-42), a ratio of about 600 to 3,500. Under a gram per kilometer does not make a plume. Exceptions, none
in the July scene: harvest mud track-out near field approaches (September and October, localized); a vehicle
dropping a wheel onto a gravel shoulder (rare, over in seconds); a gravel construction detour (add if Matt asks for
construction). Tilled-field wind dust is weather, not traffic. Keep `dust` gated to the grid roads, as now.

## Recommendations

1. **Cut mass.** `dens = 22 * e * m * fade` to `D0 * e * m * fade` with `D0 = 7`, and expose `D0` (a `dustDensity` panel slider,
   range 1 to 22) so Matt can tune against photos. Target: tau about 0.2 at 200 m behind a pickup, 0.05 at 30 s.
2. **Shorten.** `AGE` 70 to 55; fade width 12 to 10; modes `0.65 exp(-a/3.5) + 0.35 exp(-a/30)`.
3. **Per-kind wake.** Add `s0` (initial sigma and height) next to `dust` in `GRID_KINDS`: pickup 1.5, crossover 1.4, sedan 1.2,
   tractor+hopper 2.6; use it in `at(tb)` in place of the constants 1.5 (`sg`) and 1.5 (`lift`). Truck weight 1.8 to 2.2.
   Net: a truck plume is bigger and denser than a pickup's (tau at birth 2.4 against 1.9) but no longer a wall.
4. **Keep** sigma growth, center-height rule, linear speed scaling, the HG lighting, and the capsule structure.
5. **Wind scaling (optional, one line).** Effective age limit `AGE_eff = clamp(70 - 5 * windSpeed, 40, 70)`: 55 s at the
   default 3 m/s, 70 s in calm, 40 s at 6 m/s or more; apply it in `fade`. UNVERIFIED shape; the direction is OPENED (Kacer).
6. **Wet roads.** Make `p.dust` a continuous multiplier on `e` (group visible when above 0.05) so a future rain or wetness
   parameter can ramp dust down after rain and back up over hours (roads dry fast under traffic: OPENED, AP-42; moisture 0.5%
   to 2% gives x 0.76, a modest effect, so a 0 right after rain and full by next day is a defensible curve). Humidity itself has
   no direct effect on emission.
7. **No exhaust, no shimmer, no highway dust** (above). Proposal for Matt: a far-field road mirage on Highway 1 as an
   atmosphere item.
8. **Check.** Reshoot D1 and a 200 m view behind a passing pickup and a grain truck with the new values; compare to the
   current `d1-now.png`. Open items still on lane 2's list: plume height and trail length from Matt's road-trip photos, and
   the backlit-to-front-lit ratio. The dust color `(0.62, 0.56, 0.47)` in a bright sky may also be reading as smog:
   check it against the photos' measured road-dust color before touching anything else.
