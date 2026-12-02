# Night light facts: yard lights, streetlights, headlights

Purpose: numbers for the light these sources throw on the ground in the night pass.

**Tag honesty.** No web fetch was run for this pass, so nothing is tagged VERIFIED. Tags mean:
SOURCE = figure comes from a named standard or manufacturer class, recalled and not re-fetched;
DERIVED = we computed it here (formulas given, check them);
UNVERIFIED = plausible, needs a spec sheet or a real photo.
Before locking a number, spot-check it against one SaskPower or co-op sheet and one manufacturer IES file.

Units: lux = lm/m2 (1 fc = 10.76 lux). Ground luminance L = E * rho / pi (rho = ground reflectance).
Point source over flat ground: E(d) = I(theta) * cos^3(theta) / h^2, d = horizontal distance.

## 1. Farm yard lights (dusk-to-dawn "barn lights")

| Item | Value | Tag |
|---|---|---|
| Pole / mount height | 20-30 ft wood pole, so 6-9 m; use 7.5 m | SOURCE (co-op rental programs, 25 ft class) |
| Older lamp | Mercury vapor 175 W (~7,000-8,000 lm), bluish-white ~4000 K, CRI ~20; 400 W exists | SOURCE |
| Common until ~2020 | HPS 100 W (~9,000 lm), 150 W (~16,000 lm), 250 W (~27,000 lm); ~2000 K amber-orange | SOURCE |
| Lamp today | LED area or barn light 40-100 W, ~5,000-12,000 lm, 4000-5000 K (some 3000 K); utilities now install LED | SOURCE / UNVERIFIED for the Sask. rental spec |
| Rental fixture | Photocell, single lamp, 100 W-class HPS or ~50 W LED equivalent | UNVERIFIED (no rate sheet read) |
| Fixture style | Often unshielded or a plain open dish; the bulb is visible from all sides. Cutoff cobraheads are the exception on farms | SOURCE |

**Light under the pole.** Our model: 100 W HPS, ~9,500 lm, h = 7.5 m, dish reflector, ~1,500 cd peak (0-30 deg), ~600 cd at 70 deg, ~250 cd above 80 deg.

| Distance from pole | 0 m | 10 m | 20 m | 40 m |
|---|---|---|---|---|
| Horizontal lux (DERIVED) | ~25 | ~4 | ~0.5 | ~0.04 |
| Fraction of peak | 1 | 0.16 | 0.02 | 0.002 |

- A 50 W LED (~6,500 lm, downward-biased) lands in the same band: 25-40 lux at 0, ~0.3 lux at 20 m. DERIVED.
- Reference levels: full moon ~0.1-0.3 lux, starlight ~0.001, civil twilight ~3, a clearly lit yard ~1-5. SOURCE (IES handbook ranges).
- **Visible pool radius:** where light falls under ~0.3 lux (moonlight) is ~18-25 m. A 250 W HPS or 100 W LED stretches that to ~30-35 m. Soft edge, no rim. DERIVED.
- Ground luminance under the pole: grass (rho 0.1-0.2) ~1-1.5 cd/m2; gravel or dirt (0.2-0.3) 2-3; fresh snow (0.8) ~7. DERIVED.
- Barn walls, sheds and trucks within 15 m get 3-10 lux on their lamp-facing sides and read brighter than the ground.
- Bare HPS arc tube luminance ~10^6 cd/m2: a tiny glaring point, visible from kilometers when unshielded.

## 2. Town streetlights, residential streets

| Item | Value | Tag |
|---|---|---|
| Mount height | 8-10 m (25-33 ft) pole; arm 1.5-2.5 m | SOURCE |
| Spacing | 40-60 m (130-200 ft); small towns often one per intersection or block | SOURCE / UNVERIFIED for Sask. |
| Lamp | Cobrahead 70-100 W HPS (6,300-9,500 lm) older; LED 30-60 W (~3,500-6,500 lm), 3000-4000 K now | SOURCE |
| IES RP-8 residential | avg ~3 lux (0.3 fc), avg:min about 6:1; collectors ~6-9 lux | SOURCE (RP-8-18 class, recalled) |
| Peak under lamp | ~10-20 lux; mid-span 0.5-1.5 lux | DERIVED |
| Distribution | Type II or III, thrown to the street side; reaches ~2 mounting heights each way, pools ~20 m radius, overlapping into a chain | SOURCE |
| Road surface | Asphalt rho ~0.07-0.12; concrete ~0.25 | SOURCE |

Look: a row of orange (HPS) or warm-white (LED) pools ~50 m apart with darker gaps. Cobraheads are mostly cutoff, so the bare lamp is hidden from the side; the lens shows as a glowing bowl.

## 3. Headlights on the highway

Standards: FMVSS 108 / SAE J1383 (North America), ECE R112 (Europe). Highways here are divided, with a median of roughly 15-30 m, so oncoming lamps are glare points, not lit surfaces.

| Item | Value | Tag |
|---|---|---|
| Height / spacing | Cars 0.6-0.8 m, lamps 1.1-1.5 m apart; pickups ~0.9-1.0 m; semis ~1.0-1.3 m, ~1.9 m apart, plus amber and red clearance lights | SOURCE |
| Flux per low beam | Halogen ~1,000-1,350 lm; HID/LED ~2,000-3,500 lm | SOURCE |
| Color | Halogen ~3200 K; HID/LED 4300-6500 K, slightly blue-white | SOURCE |
| Low beam shape | Cutoff just under horizon (SAE gradient ~0.4 deg down on the left, lifted on the right so shoulder and signs are lit). ECE has the asymmetric "15-degree kink". Both are brighter to the right of lane center for right-hand traffic | SOURCE |
| Low beam intensity | Hot spot ~20,000-40,000 cd per lamp, just below horizon and slightly right | SOURCE / UNVERIFIED on exact numbers |
| High beam intensity | FMVSS 108 caps 75,000 cd per lamp (150,000 per pair); ECE total cap ~430,000 cd | SOURCE |
| Reach | IIHS: good low beams light ~100 m, weak ones ~50-60 m; good high beams ~150-200 m. Our targets: low ~50 m, high ~130 m (0.3 lux threshold) | SOURCE (IIHS ratings) / UNVERIFIED for threshold |
| Width | Low beam about +/-10 deg at road level, more to the right; high beam core +/-5 deg with spill to +/-15 deg | SOURCE |

**On the asphalt.** Incidence is grazing, so E_h = I * h / d^3 (DERIVED, pair, h = 0.7 m):

| Range | 15 m | 30 m | 60 m | 100 m |
|---|---|---|---|---|
| Low beam (lux) | ~4 | ~0.8 | ~0.04 | ~0.01 |
| High beam (lux) | ~8 | ~3 | ~0.7 | ~0.25 |

- Dark asphalt at 3 lux is only ~0.08 cd/m2: a pale gray trapezoid, bright near the car, fading fast. Retroreflective lines, signs, delineators and the gravel shoulder look far brighter than the pavement. Wet road gives a glossy glare streak.
- From a following car: your own beams paint a trapezoid with a sharp upper cutoff, brighter on the right; the car ahead is two red tail lamps with a faintly lit bumper.
- From the roadside: an approaching car is two white points with halos. The beam shows as a wedge only in dust, snow, fog or rain, and as a lit patch on nearby grass and gravel.
- Prairie dust and haze make the beam a faint volumetric cone: a cheap cue, worth faking with an additive cone.

## 4. How they read from a distance (highway viewer, 300 m to 3 km)

- At eye height ~1.5 m the ground is seen at a grazing angle, so a pool of radius R at range D is squashed to about R * 1.5 / D deep. At 300 m a 25 m pool is ~0.12 m of apparent depth, a sliver (DERIVED). **A soft disk of light on the grass is not visible from the highway.** What reads: (a) the lamp as a point, (b) a glow around it, (c) lit vertical surfaces (barn wall, trees, parked trucks), much brighter than the ground.
- Halos come from eye scatter and the atmosphere. A bare HPS arc shows a halo of roughly 0.3-1 deg, larger in humid or dusty air; LED points are tighter, whiter and have fewer rays. SOURCE (veiling-glare physics) / UNVERIFIED on the angle.
- Apparent illuminance of a 1,500 cd yard light at 1 km is 1,500 / 10^6 = ~0.0015 lux at the eye, still easily seen by a dark-adapted eye (point-source limit ~10^-6 lux), hence yard lights show from 10-20 km on flat prairie. DERIVED.
- HPS is a saturated amber-orange; white LED looks slightly blue-white beside it. Haze, fog and snow enlarge the glow and soften the color.
- Only from above (drone, overview camera) is the pool a disk. For ground cameras use a lamp point plus glow billboard.

## 5. Targets for us (measurable)

1. **Yard pool radius:** 0.3 lux contour at ~20-25 m (100 W HPS or 50 W LED), ~30-35 m for 250 W; smooth cos^3 falloff, no rim.
2. **Falloff:** 25 lux at the pole, 4 at 10 m, 0.5 at 20 m, 0.04 at 40 m (ratios 1 : 0.16 : 0.02 : 0.002).
3. **Ground luminance at the pole:** grass 1-1.5 cd/m2, gravel 2-3. On screen this is dark and saturated; do not paint a bright disk.
4. **Approximate sRGB tints (multiply albedo):** HPS yard or street ~ #FFB04A (2000 K, push toward #FF9A3C for the lamp itself); LED yard ~ #F2F4FF (4500-5000 K); LED street ~ #FFE8C8 (3000-3500 K); mercury ~ #D8E8FF; halogen headlight ~ #FFE9C8; LED headlight ~ #F4F7FF; tail lamp ~ #FF1A1A; semi clearance ~ #FFAA20.
5. **Lamp point:** emissive, 3-4x brighter than any lit surface (above the bloom threshold), halo radius ~0.5-1 deg; unshielded yard lights show from every side.
6. **Streets:** poles 8-10 m, spacing ~50 m, pool radius ~20 m, mean 2-3 lux, peak 10-15 lux, soft overlapping chain.
7. **Headlights:** low-beam reach ~50 m, high ~130 m; a trapezoid on the road with a sharp upper cutoff, +/-10 deg wide, right side ~1.5-2x brighter; high beam core narrower and ~4x brighter at 60 m. Lit-road luminance only ~0.05-0.1 cd/m2 at 15-30 m, so let lines, signs and gravel carry the brightness.
8. **Distance cue:** from the highway, show yard lights as halo points plus lit vertical walls and vehicles; no visible ground disk beyond ~100 m. Add a faint additive cone for headlights, stronger in dust or haze.
9. **Budget:** at 5120x1440, avoid many real shadow-casting lights; use analytic cos^3 pool decals for yard and street lights and a spot cone for nearby vehicles.

## Where to verify next

- IES Lighting Handbook 10th ed., RP-8-18 (roadway), RP-33 (exterior) for illuminance tables.
- A SaskPower or US co-op "yard light" or "security light" rate sheet for wattage and lumens.
- Manufacturer IES files (100 W HPS and 50 W LED area lights) in a photometric viewer, to replace our intensity table.
- FMVSS 108 (beam test points), SAE J1383, UN ECE R112, and the IIHS headlight test protocol for reach and thresholds.
