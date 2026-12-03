# Sound 05: mechanical sources, build-ready cards

Research lane 05 of the sound study, 2026-12-02. L4 §6-§9 says what each mechanical source sounds like; this lane fills
the gaps it left so M4 (traffic), M7 (trains), M8 (turbines) and M9 (machinery) can be built without more research: per
source the physics, a synthesis recipe with numbers, a level with a reference distance, directivity, the dependence on
speed or rpm or load, and an offline check that `fields.listen` can run.

Tags, per source: **OPENED** (we fetched the document and read the numbers; PDFs through `pdftotext`, pages through the
fetch tool's summary, so "OPENED (page)" means the summary, not verbatim text), **SNIPPET** (a search result or
abstract only), **UNVERIFIED** (general knowledge, memory, or our own arithmetic or design). "Our arithmetic" on
OPENED inputs is UNVERIFIED as a result, but the inputs are named. All levels are dB(A) unless a band table says
otherwise; octave bands are 63 Hz-8 kHz. The calculations behind every computed number are in the session
scratchpad (`calc.py`, `t.py`, `am2.py`, plain numpy), not in the repo; the formulas are written out below so the
build can reproduce them.

## Bottom line

1. **Traffic: CNOSSOS-EU is the right engine and its table is now cross-checked.** The JRC reference report (OPENED)
   carries the same category 1 and 3 coefficients L4 read from the Directive, so the table is stable; category 2 is
   new here. One vehicle is 8 band-noise sources whose gains come from `(category, speed)` inside the worklet.
   A light car is 106.9 dB(A) and a heavy truck 111.5 at 110 km/h, giving 75.4 and 80.0 dB(A) at 15 m. The only US
   measurement we could open (Colorado 1995, OPENED) puts cars 3 dB lower (72.4) and heavy trucks 3.8 dB higher
   (83.8), so **A9 should be read as car 72-76, truck 80-84**, not +-3 around 75 and 80.
2. **The far highway is a sum over the vehicles we already draw.** `trafficAt` returns every vehicle within 3 km
   (`trafficRange`). Vehicles past the near-voice radius (~400 m) go into two sector beds by energy sum, per band, from
   the same list, so a truck swells the roar as it approaches with no random modulation to invent. The mean flow gives
   LAeq 60 / 51 / 44 / 36 / 27 dB at 50 / 200 / 500 / 1,000 / 2,000 m (our ISO 9613-2 run, July afternoon), within 3 dB
   of L4's table everywhere except 1 km (-3.6), which weather moves more than that.
3. **Grid-road gravel is a texture, not a gain.** Gravel is +2-4 dB over asphalt at 7.5 m (Leipus 2010, OPENED); +2.5 dB
   means the crunch carries 78% as much energy as the asphalt rolling noise at 0.5-4 kHz. It reuses the aspen Poisson-tap
   generator already in the mixer.
4. **Trains: the horn is much louder than the minimum and is not a clean chord.** The 1993 FRA/Volpe study (OPENED)
   measured a Nathan K5LA at 114.6-115.4 dB(A) at 30.5 m on axis, chimes at 311/370/415/494/622 Hz, peak levels at
   800-2,500 Hz (harmonics, "essentially broadband"), 5.0 / 6.0 / 2.75 / 5.88 s for the long-long-short-long, 4.9 dB per
   distance doubling, and the front 5 dB above the sides. A10's "96 dB" is the legal minimum, not the level; default
   110 dB(A) at 30 m (the 2005 US cap).
5. **Turbines: the real spectrum is low-frequency heavy and a shear-only AM model gives 0.1 dB.** The Vestas V136 octave
   table (OPENED) gives 105.5 dB(A) with 126 dB at 31.5 Hz; A-weighted the energy sits at 125 Hz-2 kHz. Summing three
   blades over a power-law wind profile yields under 0.1 dB of modulation (our calculation, after Makarewicz 2013,
   OPENED); the 2-3 dB "swish" has to come from a sharp per-blade directivity lobe, so AM depth is a parameter
   (2 dB day, 5 dB stable evening) with a lobe sharpness derived from it, not from shear.
6. **Machinery has no exterior levels in the literature we could reach.** Tractors at road speed, 7.5 m, are 70-77
   dB(A) (BAFU 2024, OPENED, converted by us); forage harvesters 80. Sprayer 74 and tractor-baler 75 at 7.5 m are
   design values bracketed by those. The aerial applicator is analog arithmetic (Cessna 208, OPENED, scaled): about 111
   dB(A) directly under at 4.5 m, a 0.16 s wide burst at 55 m/s. Everything in §4 is UNVERIFIED for level and needs
   Matt's ear.

## 0. Shared conventions and how cards fit the engine

**Mixer today** (`src/audio/worklet/mixer.js`, `scene.js`): point records are 16 floats `[id, kind, x, y, z, vx, vy,
vz, dB SPL at 1 m, freq, on - t, off - t, height, a]` (14 used; two spare), kinds `tone 1, noise 2, aeolian 3, aspen
4`. A tonal voice loses its own `alpha(f) * r` exactly, noise voices get the fitted one-poles. Retarded time, Doppler
(phasor turned by the emission-time step), ground term and weather are per voice. Beds are `VOICES x [bearing, kind,
dB, brightness]` blocks.

**New generator kinds these cards need (proposals; the exact numbering is the builder's):**

| Kind | What | Params in the record | Cards |
| --- | --- | --- | --- |
| `veh` | 8 octave-band noise voices, band gains = CNOSSOS rolling + propulsion at `(class, speed)`, per-band exact `alpha_i * r`, optional gravel texture | `freq` = speed km/h, `a` = class (1/2/3) + 10 for gravel | T1, T6 |
| `stack` | harmonic stack on one phasor (Chebyshev recurrence, one sine per quantum), per-harmonic gains from a shape id, optional broadband band, Doppler on f0 | `freq` = f0 Hz, `a` = shape id, p14 = noise share | T3, T4, R3, M1, M2, M3 |
| `chime` | 5 detuned stacks plus an envelope schedule (attack, scoop, release) | `freq` = horn id, `a` = scoop, p14 = signal-start time | R1 |
| `turb` | band-passed noise with per-blade lobe AM, phase locked to the drawn rotor | `freq` = blade pass Hz, `a` = lobe kappa, p14 = phase (cycles) at the record time | W1, W2 |
| `bed8` | two sector beds of 8 band gains each, fed by the vehicle sum (new snapshot block) | per sector: bearing, 8 dB values | T5 |

**Level convention.** The record's dB is SPL at 1 m with hemispherical radiation over ground, so
`SPL(1 m) = L_W - 8` per band (`L_p = L_W - 20 lg r - 8`, UNVERIFIED but it is the formula that reproduces L4's
75.4 dB(A) at 15 m). Every "L_W" below is a sound power level in dB re 1 pW.

**A-weighting for octaves** used in every sum: -26.2, -16.1, -8.6, -3.2, 0, +1.2, +1.0, -1.1 dB at 63 ... 8 kHz.

**Air absorption** used in the distance checks (ISO 9613-1 as in `mixer.js`), dB/km at 63 ... 8 kHz, July afternoon
25 C / 40%: 0.1 / 0.5 / 1.5 / 3.2 / 5.4 / 10.7 / 30.3 / 105.9. **Ground** in the checks: the ISO 9613-2 general method,
porous ground (G = 1), written from memory (UNVERIFIED): per region `-1.5` at 63 Hz, `-1.5 + a'(h)`, `b'`, `c'`, `d'` at
125-1 k, `-1.5 (1-G)` above, regions added for source and receiver, the middle region zero for G = 1. The runtime
keeps the alternative formula L3 verified; these checks only compare shapes.

**Checks never play a tone to Matt.** Every check below is an offline `fields.listen` render read as numbers.

## 1. Highway traffic (M4)

### T1. One vehicle: tire/road rolling plus propulsion (CNOSSOS-EU)

**Physics.** Rolling noise (tire/road interaction plus aerodynamics, which CNOSSOS folds into it) grows as
`B_R lg(v / 70)`, 30-40 dB per decade of speed; propulsion (engine, exhaust, gears, intake) grows linearly in v
(`B_P (v - 70) / 70`). Tire/road dominates cars above ~40 km/h and trucks are propulsion-heavy at 63-500 Hz
(UBA via L4, SOURCE; table below).

**Coefficients (OPENED).** JRC CNOSSOS-EU Reference Report V3, 22 Sept 2011, Appendix III-A Tables III.A.1-3
(circabc.europa.eu), equations (III-2), (III-6), (III-8): `L_WR = A_R + B_R lg(v / 70)`,
`L_WP = A_P + B_P (v - 70) / 70`, `L_W = 10 lg(10^(L_WR/10) + 10^(L_WP/10))`, v_ref 70 km/h, valid 20-130 km/h, reference
surface the average of dense asphalt 0/11 and SMA 0/11 aged 2-7 years, dry, 20 C, flat, no studs. **Cat. 1 and 3 match
L4's Directive 2015/996 Table F-1 numbers exactly (all 32 values of each, compared by eye), which is why we trust the 2011 draft
for cat. 2, which L4 did not carry. The Directive text itself was not reachable (EUR-Lex and legislation.gov.uk
returned a bot challenge); a cat. 2 check against it is open.**

| Cat., coeff. | 63 | 125 | 250 | 500 | 1k | 2k | 4k | 8k |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 light A_R | 79.7 | 85.7 | 84.5 | 90.2 | 97.3 | 93.9 | 84.1 | 74.3 |
| 1 B_R | 30 | 41.5 | 38.9 | 25.7 | 32.5 | 37.2 | 39 | 40 |
| 1 A_P | 94.5 | 89.2 | 88 | 85.9 | 84.2 | 86.9 | 83.3 | 76.1 |
| 1 B_P | -1.3 | 7.2 | 7.7 | 8 | 8 | 8 | 8 | 8 |
| 2 medium A_R | 84.0 | 88.7 | 91.5 | 96.7 | 97.4 | 90.9 | 83.8 | 80.5 |
| 2 B_R | 30 | 35.8 | 32.6 | 23.8 | 30.1 | 36.2 | 38.3 | 40.1 |
| 2 A_P | 101.0 | 96.5 | 98.8 | 96.8 | 98.6 | 95.2 | 88.8 | 82.7 |
| 2 B_P | -1.9 | 4.7 | 6.4 | 6.5 | 6.5 | 6.5 | 6.5 | 6.5 |
| 3 heavy A_R | 87.0 | 91.7 | 94.1 | 100.7 | 100.8 | 94.3 | 87.1 | 82.5 |
| 3 B_R | 30 | 33.5 | 31.3 | 25.4 | 31.8 | 37.1 | 38.6 | 40.6 |
| 3 A_P | 104.4 | 100.6 | 101.7 | 101.0 | 100.1 | 95.9 | 91.3 | 85.3 |
| 3 B_P | 0 | 3 | 4.6 | 5 | 5 | 5 | 5 | 5 |

Temperature (OPENED, III-16): `dL = K (20 - T)` on rolling noise, K = 0.08 dB/C light, 0.04 heavy, all bands. At our
25 C that is -0.4 dB (cars): ignore, but the param is one line.

**Evaluated (our arithmetic on the table, UNVERIFIED).** Total L_W, then A-weighted total (dB(A)):

| Speed | Cat. 1 rolling / propulsion / total | Cat. 2 total | Cat. 3 rolling / propulsion / total |
| --- | --- | --- | --- |
| 60 km/h | 97.5 / 90.7 / 98.3 | 102.9 | 101.4 / 103.4 / 105.5 |
| 80 | 101.8 / 92.9 / 102.3 | 105.4 | 105.3 / 104.8 / 108.1 |
| 90 | 103.5 / 94.1 / 104.0 | 106.6 | 106.9 / 105.5 / 109.3 |
| 110 | 106.5 / 96.3 / 106.9 | 108.9 | 109.7 / 106.9 / 111.5 |

Octave L_W at 110 km/h (unweighted): cat. 1 94.4 / 96.6 / 95.3 / 96.5 / 103.8 / 101.6 / 93.2 / 84.5; cat. 3 104.7 /
103.8 / 105.8 / 107.9 / 108.5 / 103.4 / 97.4 / 92.5. A-weighted the car peaks at 1-2 kHz (103.8 / 102.8) and the truck
at 1 kHz (108.5), with 500 Hz (104.7) and 2 kHz (104.6) close behind.

**Recipe.** One `veh` voice: white noise (the existing seeded generator) through 8 octave band-passes (the same
constant-peak biquads the aeolian voice uses, Q ~ 1.4), gain_i = the band's level `L_W,i(v) - 8` dB re 20 uPa at 1 m, so the
sum has the table's levels. Two radiating heights for the ground term: 80% of the power at 0.01 m and 20% at 0.3 m
(light) or 0.75 m (heavy) (TrafficSoundSim practice via L4, VERIFIED there). Air absorption per band exactly, `alpha_i * r`
(octave-band vehicles never need S-A4). Doppler moves nothing audible for broadband noise; it matters for T2-T4.
Mixture mapping from `cars.js` kinds: sedan, crossover, pickup, minivan, van, RV with trailer = cat. 1; tractor with
van, hopper or flatbed = cat. 3; cat. 2 is unused until a straight truck is built (the table is here for it).

**Level.** 106.9 / 108.9 / 111.5 dB(A) at 110 km/h. Pass-by at 15 m, point source over reflecting ground
(`L_p = L_WA - 20 lg d - 8`): car 75.4, medium 77.4, heavy 80.0 dB(A); at 7.5 m 81.4 / 83.4 / 86.0; at 50 m 64.9 / 66.9 /
69.6; at 100 m 58.9 / 60.9 / 63.5 (UNVERIFIED arithmetic).

**Cross-check against measurement.** Colorado DOT report CDOT-R-TG-95-6, February 1995 (OPENED, pdftotext): national
REMEL regressions at 50 ft (15 m), `L0 = a + b lg S` with S in mph: autos 19.78 + 28.68 lg S, medium trucks
27.18 + 28.74 lg S, heavy trucks 31.01 + 28.77 lg S. At 110 km/h (68.4 mph): **72.4 / 79.9 / 83.8 dB(A)**. Measured
means, 64-70 mph: autos 71.8, medium 81.7, heavy 83.3. So CNOSSOS is +3.0 above Colorado cars and -3.8 below Colorado
heavy trucks. Causes we cannot separate: 1995 versus now, American versus European fleets (cat. 3 reference is 4 axles
on 11 t/axle vehicles; Highway 1's 5-6 axle tractor-trailers and Super B hoppers are heavier), pavement. FHWA's TNM
REMEL values were not reachable; the TNM handbook page we opened has headings only. **Decision for the builder: keep
CNOSSOS (shape and speed law are the verified part), do not tune the level toward either, and read A9 as a band.**
Metric note: both are Lmax at 15 m, mic 1.5 m.

**Directivity.** Omni for noise (CNOSSOS and the JRC draft say omni is adequate for mapping, OPENED). The 800 Hz tire
contour leans forward (SOURCE via L4); optional +1.5 dB forward on the 1-2 kHz bands, UNVERIFIED, skip first.

**Speed dependence.** Free: the table. A 20% speed change moves a car 2.5-3 dB; the engine layer T3 moves with
rpm = k v.

**Check.** Solo car at 110 km/h, 15 m on a flat view: LAmax 75.4 +-1.5; octave Leq matches `L_W,i - 8 - 20 lg 15` within 1 dB; LAmax(v) slope 30 lg(v) +-4 (car) from
60 to 110. Heavy: 80.0 +-1.5. Pass-by shape: `L(t) = L_max - 10 lg(1 + (v t / d0)^2)`: -3 dB at +-d0 / v = +-0.48 s at
15 m and 31 m/s. Arrival delay and the Doppler ratio are A7's job and need no new check.

### T2. Tire whine hump (1 kHz region)

**Physics.** Tread blocks strike the road at `f = v / p`, p the pitch length; manufacturers randomize the pitch
sequence (3-9 pitch lengths) so the tone spreads into a hump (patent literature, SNIPPET: the fundamental depends on
block count and speed, designers spread the noise over a wide band). For p = 25-38 mm: at 110 km/h 800-1,230 Hz; at
80 km/h 590-890 Hz; at 60 km/h 440-670 Hz (our arithmetic). That is the 1 kHz octave peak in the CNOSSOS table.

**Recipe (UNVERIFIED design).** Inside the `veh` voice, add a narrow band-pass (Q 6) on the same noise at
`f = v / 0.030 m` (1,018 Hz at 110 km/h), +4 dB over the surrounding 1 kHz octave band, taking its energy from that band,
no extra loudness. Because the band-pass center scales with the voice's own speed, the hump rises and falls with the
Doppler of a pass-by only if the filter center is scaled by `c / (c + v_r)`: do it, it is the one cue that makes a
passing car sound like a car and costs one biquad retune per quantum. Trucks: same at 0.035 m (heavier, coarser
tread; 1 kHz at 88 km/h).

**Level.** Share of the 1 kHz band, not additive. **Check:** a `listen` solo car at 110 km/h shows a spectral
peak (the analyzer's 1/3 octave) at 1,018 Hz +-8%; peak moves +-9% in frequency across the pass at 31 m/s.

### T3. Truck engine and exhaust (four-stroke diesel)

**Physics.** A six-cylinder four-stroke fires three times per crank revolution, `f_fire = 3 rpm / 60`: 75 Hz at
1,500 rpm. Heavy trucks cruise at 1,400-1,700 rpm in top gear at 100-110 km/h (UNVERIFIED knowledge: 13-speed overdrive,
about 1,500 rpm at 110 km/h; rpm = 13.6 v for v in km/h, so 1,360 at 100). The exhaust is a pulse train at the firing
rate, strong at orders 1-8 (75-600 Hz) with a stack resonance (one-quarter-wave of a ~2 m stack is ~43 Hz, a
stack-plus-muffler formant near 120-180 Hz); the cat. 3 propulsion table holds 100-108 dB per band at 63-1,000 Hz at
110 km/h, which is the level reference.

**Recipe (UNVERIFIED shape on VERIFIED level).** One `stack` voice per truck (cat. 3, within the near-voice radius):
f0 = 3 rpm / 60 with rpm = 13.6 v; harmonics k = 1..10 with gains `1/k^0.7` shaped by a formant at 150 Hz (Q 1.5);
a 0.5-1.5% random per-cycle jitter on cylinder timing (Farnell 22's four-stroke practice via L4, VERIFIED there) so it
does not sound like a synth; plus one broadband band of the propulsion noise already in T1. Energy split: replace 50% of
the cat. 3 propulsion energy in 63-500 Hz in the `veh` voice with the stack (the band gains of the `veh` voice drop by
3 dB there), so loudness is unchanged and only character is added. Doppler on f0: +10% / -8% at 31 m/s.
Engine brake (compression release, a 90 Hz buzz at 1,800 rpm, 96-101 dB(A) at 50 ft unmuffled) stays deferred (L4).

**Check.** Solo truck at 100 km/h: spectral line at 3 x 13.6 x 100 / 60 = 68 Hz (analysis band 63 +- 1/3 oct), with
harmonics at 2 f0 and 3 f0 within 10 dB; A-weighted energy in 63-500 Hz within 1 dB of cat. 3 propulsion at 100 km/h.

### T4. Light-vehicle engine

**Physics.** A four-cylinder four-stroke at 2,500 rpm (6th gear at 110 km/h, rpm = 22.7 v km/h, UNVERIFIED) fires at
`2 rpm / 60 = 83 Hz`; cat. 1 propulsion is 96.3 dB(A) against 106.5 rolling at 110 km/h, so the engine is 10 dB under the
tires and nearly inaudible at speed.

**Recipe.** Optional, near voices only (<60 m): a `stack` at f0 = 2 rpm / 60, harmonics 1..6, level so the stack total
is 10 dB under the vehicle's rolling noise; skip for the mid LOD. Take the energy from the 125-250 Hz bands of the `veh`
voice. **Check:** none beyond T1; this is character.

### T5. The distant roar (per road direction)

**Physics.** `L_W'` per band of a stream (CNOSSOS III-5): `L_W' = L_W,0 + 10 lg(Q / (1000 v))`, dB per meter, Q veh/h, v
km/h. Our flow (cars.js: ~180 veh/h per direction, both directions, 35% heavy at v ~ 104-112): per-band `L_W'` =
76.1 / 75.6 / 76.8 / 78.8 / 81.0 / 77.4 / 70.2 / 63.8 dB/m, A-weighted total 84.1 dB(A)/m (UNVERIFIED arithmetic).

**Recipe (UNVERIFIED design).** Two `bed8` sector beds, each 8 band-noise gains. Each frame `scene.js` takes the
`trafficAt` vehicles (range 3,000 m, nothing new to query) with slant range over the near-voice radius R_pv (~400 m), and
for each adds its energy per band: `W_i(veh) * 10^(-(20 lg r + 8 + alpha_i r + A_gr,i) / 10)` with the two-height
ground term, into the sector (left or right of the foot point of the listener on the road) it lies in; the sector's
bearing is the energy-weighted bearing. Near vehicles (<R_pv) are point voices; the bed excludes them, no double count,
and a vehicle crosses R_pv with a 30 ms cross-fade (point voice out, bed share in). Beyond 3 km, add the closed-form mean tail only when the weather
gain is large (night): `L_p = L_W' - 3 - 10 lg d` for a half-infinite remainder (UNVERIFIED). The beds are 8 biquads each,
independent of vehicle count. Weather gain and the ramp from `mixer.js` apply to the bed's own bearing.

**Level (our run of the above for the mean flow, hot dry July afternoon, receiver 1.5 m, G = 1; weather not included).**

| Distance | LAeq | A-weighted octaves 63 ... 8 kHz |
| --- | --- | --- |
| 15 m | 68.8 | 39 / 46 / 50 / 56 / 66 / 65 / 57 / 47 |
| 50 m | 60.2 | 33 / 38 / 36 / 42 / 56 / 57 / 48 / 35 |
| 200 m | 51.4 | 27 / 30 / 26 / 30 / 48 / 49 / 36 / 11 |
| 500 m | 43.9 | 23 / 21 / 21 / 24 / 41 / 41 / 22 / -27 |
| 1,000 m | 36.4 | 20 / 14 / 17 / 19 / 35 / 31 / 2 / -84 |
| 2,000 m | 26.5 | 16 / 10 / 12 / 12 / 25 / 16 / -32 / -195 |

Against L4 (58 / 51 / 45 / 40 at 50 / 200 / 500 / 1,000 m): +2.2, +0.4, -1.1, -3.6. Two honest caveats. The ISO general
ground term with a 1 cm source puts a deep dip at 250-500 Hz, so the roar is a 1-2 kHz hiss out to 1 km and nothing
below 2 km without weather, while real far highways are rumbly; the weather gain (+5-15 dB at night, strongest 400-630
Hz) and refraction fill the dip, and we expect to add a 63-250 Hz floor by ear. And the table assumes G = 1 (soft
farmland); the verified alternative formula in the mixer gives a smoother result. Tune at the highway ditch golden by ear.

**Check (offline).** Bed alone at the highway ditch (15 m) with the near radius set to 0 (the bed carries every
vehicle): LAeq 68.8 +-2.5; at 500 m and 1 km +-3 against the table; band balance 1 kHz >= 2 kHz >
500 Hz at 200-1,000 m.

### T6. Gravel crunch on grid roads (68-90 km/h pickups and Super B)

**Physics.** Loose gravel adds stone-on-tire impacts and stones thrown against the underbody. Measured: passenger car,
roads of regional significance, 7.5 m, open terrain (Leipus, Butkus, Januševičius 2010, Baltic J. Road and Bridge Eng.,
OPENED): **gravel is higher by 3-4 dB(A) than asphalt at 50 km/h, 3 dB(A) in summer, 2 dB at 70 km/h**; speed 50 to 70
km/h raises noise 5-7 dB(A) on asphalt and 4-8 dB(A) on gravel; at 7.5 to 50 m the level drops 12-17 dB(A). A 2014
review cites 2-5 dB(A) (SNIPPET); a Lithuanian study (SNIPPET) gives about 0.5 dB(A) per mm of surface unevenness,
1.7-2 per mm for loose gravel.

**Recipe (UNVERIFIED design on OPENED level).** In the `veh` voice: class `a + 10`. (1) Keep CNOSSOS rolling and
propulsion for the vehicle (cat. 1 for pickups and crossovers, cat. 3 for Super B), and **add 2.5 dB** (+-1) to rolling
noise in the 500 Hz-4 kHz bands. (2) Make that increment a *texture*: +2.5 dB is 78% more energy, so the added energy in
those bands comes from a Poisson tap generator (the aspen kind-4 generator with the flutter off: taps with 1.5 ms decay
through 1.5-6 kHz, `lam` taps per second) instead of smooth noise. Rate `lam = 5,000 (v / 22 m/s)` per second (UNVERIFIED);
at the rate of a few thousand per second individual taps merge into a crunch; add 3-8 louder, isolated "pings" per
second (stone against the wheel arch, 2-4 kHz, 6 dB above the texture, random). (3) A Super B hopper's crunch sits ~3 dB over a pickup's (more weight on stones), UNVERIFIED. Rate and level scale with speed as the table.

**Level.** At 75 km/h, 7.5 m: asphalt car 75.8 dB(A), gravel 78.3 (our arithmetic: cat. 1 LwA about 101.3 at 75 km/h, plus
2.5). Gravel traffic is sparse (`GPRES = 0.25` per 240 s slot), so there is never a bed.

**Check.** Solo pickup at 22 m/s on a grid road at 7.5 m: LAmax = the asphalt value + 2.5 +-1.5; the 0.5-4 kHz
bands carry >= 40% of their energy in the tap texture (the generator's own accounting); crest factor (peak over RMS in
the 2-4 kHz band) 6-9 dB higher than the asphalt render.

## 2. Trains (M7)

### R1. Horn: Nathan K5LA (and K3H) at the lead locomotive

**What we found (OPENED).** FRA/Volpe, *Safety of Highway-Railroad Grade Crossings: Study of Acoustic Characteristics
of Railroad Horn Systems*, July 1993 (pdftotext of the metro.net archive copy): the Nathan K-5-LA tested on a Dash-8
had chimes at **311, 370, 415, 494, 622 Hz** (other five-chime sets in the field: 255/311/370/440/554; three-chime sets
255/311/440, 311/370/480, 311/370/494). Wikipedia's Nathan page (OPENED, page summary) agrees: K-5LA is a B major 6th
(D#, F#, G#, B, D#), K-3H a D# minor triad (D#, F#, A#, about 311 / 370 / 470 Hz), K-5H D# F# A# C D#. Equal temperament:
311.1 / 370.0 / 415.3 / 493.9 / 622.3 Hz.

**Spectrum and level (OPENED, Volpe Section 6.3).** Continuous signal at 61 m, 0 degrees: "the dominant frequency
components ... occur throughout the region above and including the 315 Hz band, encompassing the fundamental
frequencies of each chime and several harmonics"; **peak sound levels occur from 800 Hz to 2,500 Hz; there is no dominant
tone, the spectrum is essentially broadband**; levels below 250 Hz are mainly locomotive engine. Signaling cycle at
0 degrees, 30.5 m, slow scale: **long 114.6 dB(A) 5.00 s; long 115.4 dB(A) 6.00 s; short 111.9 dB(A) 2.75 s (about 3 dB low
from the 2 s averaging); long 115.1 dB(A) 5.88 s**. Drop-off 4.9 dB per doubling (30.5 to 61 m, which includes the ground).
Directivity on a Dash-8 (horn mid-hood): the front (0-45 degrees) about 5 dB above the sides (45-90 degrees).
Law: Canada 96 dB minimum within 30 m (OPENED, Wikipedia); US 92-110 dB at 100 ft since the 2005 rule (OPENED,
Wikipedia). A 1993 horn at 115 exceeds today's US cap; modern horns are typically at 105-110.

**Recipe.** A `chime` voice per horn: five detuned stacks, each chime a reed-driven horn (sawtooth-like; harmonics k to
about 12 at `1/k^0.5`) so the A-weighted spectrum is broad at 315 Hz-2.5 kHz; a formant bump at 1.2 kHz (Q 1) to put the
A-weighted peak at 800-2,500 Hz; each chime 0-3 cents of drift and a 50-100 ms attack with a pitch scoop from -3% to the
target (air pressure building), 120 ms release; the engine's low band is the locomotive (R3), not the horn. Chime gains
equal except the 311 Hz chime at -4 dB (Volpe found the 311 Hz chime of a Leslie three-chime less efficient; we copy
that, UNVERIFIED for the K5LA). Per-train choice by hash: 70% K5LA, 30% K3H (311 / 370 /
470) (UNVERIFIED mix: L4 found the K-3H/K-3L on CN; we found no K3L chord). Doppler at 24.7 m/s: x1.078 approaching,
x0.933 receding (about 1.3 semitones each way, the whole chord slides).

**Level (default).** **110 dB(A) at 30.5 m on axis** (the 2005 US maximum; Volpe's 114.6-115.4 is the 1993 reading;
`param.hornLevel`); sides -5 dB; rear -8 dB (UNVERIFIED; Volpe measured the front-to-side only). Record dB at 1 m:
110 + 20 lg 30.5 = 139.7 dB(A). At 1 km on axis the arithmetic gives ~70 dB(A) before weather (110 - 30.3 spreading
- ~10 air for 0.8-2.5 kHz); at 5 km ~30 dB(A) before the 5-15 dB dusk gain. L4 says "carries at dusk"; this puts numbers on it.

**Check.** Offline at 30.5 m on axis: LAmax 110 +-2; the 1/3-octave peak within 800-2,500 Hz; chime lines at 311.1 /
370.0 / 415.3 / 493.9 / 622.3 Hz +-0.5%; at 1 km 68-73 dB(A) at 25 C / 40%; Doppler ratio 1.078 / 0.933 +-0.5%
(A7 covers the machinery).

### R2. The crossing signal: schedule and timing

**Rule (OPENED, Transport Canada via L4; Volpe for the durations).** CROR 14(l): long, long, short, long, above 44 mph
from the whistle post 1/4 mile (402 m) before the crossing, 20 s warning at 44 mph or less, "prolonged or repeated until
the crossing is fully occupied". Volpe's manual "typical" cycle: 2 longs (~5 s), one short (1-2 s), one long, "each
separated by a short pause" (OPENED); measured 5.0 / 6.0 / 2.75 / 5.88 s (Section 6.3.2). Common usage: long 3-10 s, short
under 2 s (SNIPPET, Strasburg). At 89 km/h (24.7 m/s) the post is 16.3 s before the crossing; a full 5-6-2.75-5.88 cycle
with pauses is ~22 s, so it cannot finish before the lead loco arrives.

**Recipe.** A pure function of time per train: with `T = 402 / v` and `g = 0.7 s` pauses, blasts
`L1 = 3.5, L2 = 3.5, S = 1.2, L3 = T - (3.5 + 3.5 + 1.2 + 3 g)`, so the last long ends when the lead locomotive's nose
reaches the crossing (L3 = 6.0 s at 89 km/h, matching Volpe's 5.88 s). The `chime` record carries the train, the
crossing, v, and the seed; the worklet evaluates "was the horn on at emission time t_e". After L3 ends: silent, the train
is across and the horn stays off (the rule's "fully occupied" is met at the nose). If a train is slower than 70 km/h, `T`
is 20 s and blasts scale the same way. One horn cycle per grid-road crossing, +- 0.5 s seeded jitter on every edge,
crossings from `GRID_NS` / `GRID_EW` where they meet the rail (none drawn yet; L4's gap, bells wait for drawn signals).

**Check.** Edge times within 5 ms of the formula; total on-time ~14 s of 16.3 s; a render at 3 km shows the first blast
arriving 8.7 s after its emission (retarded time, A7).

### R3. Locomotive engine at throttle

**Physics.** Diesel firing frequency: four-stroke `f = (cyl / 2) rpm / 60`, two-stroke `f = cyl rpm / 60`. GE GEVO-12 /
ES44AC class (four-stroke 12-cylinder, 450 idle to 1,050 rpm max): 6 firings per revolution, 45 Hz at idle, **105 Hz at
1,050 rpm** (SNIPPET for the rpm range, thedieselshop.us ET44AC and ES44DC; our arithmetic). EMD 16-710 class
(two-stroke 16-cylinder, ~200 rpm idle to 904 rpm, UNVERIFIED memory): **241 Hz at 904 rpm**, 53 Hz at idle. At notch 8
and at idle the exhaust and the radiator cooling fan were the main sources of a GE C36-7 (BBN, SNIPPET); wheel/rail
noise contributes little to the wayside spectrum under power at throttle 8 (BBN, SNIPPET), and on an SD40-2 below 50 mph
a moving locomotive's spectrum matches a stationary one's (FRA, SNIPPET). In a cab study 99% of the energy was at and
below 250 Hz (SNIPPET, interior).

**Level (OPENED, 49 CFR Part 210 App. A via Cornell, fetch summary).** Locomotives built after 31 Dec 1979 at 30 m:
stationary idle 70 dB(A) Lmax slow, other throttle settings 87, **moving 90 dB(A) Lmax fast** (pre-1980 units 73 / 93 / 96).
These are limits; the typical in-service moving level we could not find. **Default 86 dB(A) at 30 m under power
(UNVERIFIED, 4 dB under the limit)** = `L_W = 86 + 10 lg(2 pi 30^2) = 123.5 dB(A)`; at idle 66 dB(A).

**Recipe.** Per locomotive (two head, one mid-train remote: the same engine, notch from the train record, default N6;
`param.notch`), a `stack` voice: `rpm(N) = 450 + 75 N` (GE, linear interpolation of the SNIPPET range, UNVERIFIED) or
`200 + 88 N` (EMD), `f0 = f_fire`, harmonics k = 1..14 with gains `1/k^0.8` (exhaust pulse train), plus the half-order
and first-order engine lines (-14 dB at f_fire / 2 and f_fire / 6) for cylinder-to-cylinder variation, UNVERIFIED;
broadband fan band, noise through 125-500 Hz (Q 0.7) at -6 dB under the stack; rpm glides with a 4 s time constant when
notch changes (a train leaving a crossing: skip). Per-train hash picks GE (75%) or EMD (25%), UNVERIFIED mix. The mixer
uses the hash for the rpm detune of the trailing locos (+-1.5%) so two units beat at ~1-2 Hz: the signature of an
"idling pair" and why a 2-unit consist has a warble.

**Directivity.** Omni for the engine (the exhaust is roof-mounted), UNVERIFIED.

**Check.** Wayside at 30 m with only the lead loco: LAmax 86 +-3; spectral line at 6 rpm / 60 (a GE at N6: 90 Hz) within 1
Hz, harmonics to 600 Hz; fan band centroid 250 +-100 Hz; two units 1.5% apart beat at ~1.4 Hz.

### R4. Wayside rolling noise: a moving finite line

**Physics.** Freight wheel/rail rolling noise follows 30 lg(v) (SOURCE via L4: 79 dB(A) peak at 25 m at 70 km/h for a
disc-braked freight, IOA Hemsworth, SNIPPET; "20-40 lg(speed), use 30 if unknown"). At 89 km/h: **82 dB(A) at 25 m**
(L4 arithmetic, UNVERIFIED). The legal ceiling for rail cars at 30 m is 88 dB(A) at 45 mph or less and 93 dB(A) above 45
mph, Lmax slow (OPENED, 49 CFR 210 App. A), so 82 sits 11 dB below it; a measured typical was not found. Low-frequency
roughness wavelengths 0.04-0.06 m give 410-620 Hz at 24.7 m/s (L4); on the rail the dominant band is 400-1,000 Hz, with
the wheel above 1,250 Hz (Southampton separation study, SNIPPET, high-speed wheel). A freight spectrum shape for the
A-weighted octaves relative to the total (UNVERIFIED): 125 -14, 250 -8, 500 -2, 1 k 0, 2 k -2, 4 k -7, 8 k -15 dB.
Wheel rotation 8.6 Hz for a 0.914 m wheel at 89 km/h (arithmetic); axle spacing in a bogie 1.83 m gives 13.5 Hz; bogie
spacing ~12.8 m gives 1.9 Hz; car pitch 18.3 m gives 1.35 Hz (hopper L = 18 m, `trains.js`, OPENED lane 2, UNVERIFIED
bogie spacing). Rail joints (39 ft rail, 11.9 m) would give 2.1 Hz per axle where jointed; main lines are continuous
welded rail (UNVERIFIED), so clicks occur at insulated joints and diamonds only.

**Recipe.** Line level: with the listener at distance d from a long incoherent line, `L_p = L_W' - 3 - 10 lg d`
(a sum of hemispherical point sources over an infinite line, our derivation). 82 dB(A) at 25 m needs `L_W' = 82 + 3 + 14 = 99 dB(A)/m`,
so a 2.6 km consist has `L_W = 99 + 34 = 133 dB(A)`; a loco pass at 86 dB(A) at 30 m is louder than the cars, as in
life. Discretize the consist into 8-10 `noise` (band-shaped) point voices placed along the consist at
`s_k = d0 sinh(0.9 k)`, k = -4..4, with weights equal to the segment each represents and positions clipped to the
consist; ids stable by k so voices glide. Each voice is a noise voice through the freight band shape above,
high-passed at 300 Hz, `a` = amplitude modulation depth by distance: `m = clamp(1 - r / 150, 0, 0.5)`, applied as the
bogie rhythm: `1 + m (cos(2 pi 1.93 t) + 0.5 cos(2 pi 13.5 t))` shaped by `v` (all rates are `v / spacing`, so they
stretch with speed and Doppler). Wheel-flat thumps: 1 wheel in 60 gets a thump at `v / (pi 0.914)` = 8.6 Hz for
0.6 s as it passes the nearest voice, UNVERIFIED rate. Speed law: `L = 82 + 30 lg(v / 24.7)`.

**Directivity.** Omni (UNVERIFIED), ground absorption by the mixer. **Doppler:** none for noise; the thump and bogie
rhythm are scaled by the emission-time rate.

**Check.** Offline at 25 m beside the track at 89 km/h with a 2.6 km train: LAmax of the cars' plateau 82 +-3 (excluding
locos), plateau duration ~(2,600 m + 50 m) / 24.7 = 107 s +-5 s at the level within 3 dB; band centroid 700-1,200
Hz; at 500 m the same plateau 82 - 26 = 56 +-4 dB(A) before air (~54).

### R5. Crossing bell

**What is known.** Bells run for the same time as the lights (45-65 flashes per minute, 85-105 dB(A) loud, 75-85 soft,
OPENED via L4). A vendor electronic bell is rated 85 dB(A) at 50 ft with **125 rings per minute** (SNIPPET, PowerRail
spec). No bell frequency or measured level at distance was found.

**Recipe (UNVERIFIED, placeholder until drawn signals exist; tune by ear).** Modal bell, a `stack` with inharmonic
partials: Farnell's 521 / 732 / 934 Hz ratios (1 : 1.405 : 1.793, L4 VERIFIED patch) scaled to a fundamental of 1,900 Hz
(a starting guess; the clear "ding" of the real device is higher than Farnell's telephone bell) with decays 0.25 / 0.18
/ 0.12 s, struck by a 3 ms noise burst, at 2.1 strikes per second (125 per minute), steady (an electronic bell does not
decelerate), on a seeded 1.5% jitter. Active 20 s before a train reaches the crossing until the tail leaves. Level: 90
dB(A) at 15 m (the loud class), UNVERIFIED. **Check:** strike rate 2.08 Hz +-2%; partial ratios +-1%; level at 15 m 90
+-4.

## 3. Turbines (M8)

### W1. Level and spectrum

**Sound power.** Vestas V136-3.45 MW (136 m rotor, our rotor diameter): DNV GL document 10021083-CAMO-R-06, Table 3-1,
Mode 0 (OPENED, pdftotext of the EDF Appendix B PDF): **L_WA 105.5 dB(A)**, serrated trailing edge, hub 132 m, 3
blades, 5.6-15.3 rpm, cut-in 3 m/s, nominal 11.5 m/s; Mode 1 104.4, Mode 2 103.5 (a sound-power-optimized mode
trades ~1-2 dB). Octave L_W (unweighted):

| Octave | 31.5 | 63 | 125 | 250 | 500 | 1k | 2k | 4k | 8k |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Mode 0 L_W | 126.1 | 119.6 | 114.2 | 103.4 | 101.2 | 100.2 | 96.1 | 89.8 | 74.4 |
| A-weighted | (-) | 93.4 | 98.1 | 94.8 | 98.0 | 100.2 | 97.3 | 90.8 | 73.3 |

The A-weighted bands sum to 105.4 dB(A), matching the table's 105.5. So the audible spectrum is flat to +-4 dB from 125
Hz to 2 kHz with a skirt to 4 kHz, not L4's "250-2,000 Hz peaking at 500-800 Hz": the 125 Hz band is as strong as 1 kHz
(trailing-edge noise 0.5-2 kHz plus mechanical and low-frequency aeroacoustic content), and 31.5-63 Hz is a loud
unweighted rumble (126 and 120 dB) that is infrasound-adjacent and mostly inaudible at the ears. The mixer's existing
default of 104 dB(A) is within 1.5 dB of Mode 0; we keep it as a param and take the **shape** from this table.

**Wind dependence.** Makarewicz and Gołębiewski, "Amplitude modulation of wind turbine noise", arXiv 1306.2752
(OPENED, pdftotext): measured data follow `L_WA = 10 n lg(V_hub / 1 m/s) + B` with the sound-power parameter
**1 < n < 4** by turbine and mode: 2 to 8 dB between 5 and 8 m/s (n = 1 to 4: 2.0, 4.1, 6.1, 8.2 dB). The DNV table holds
105.5 flat across 6-10 m/s (it reports the maximum, conservatively). **Rule:** `L_WA(V) = L_WA,max + 30 lg(min(V_hub,
V_rated) / V_rated)` with n = 3 (UNVERIFIED middle of the range), V_rated 11.5 m/s: 6.1 dB under at 5.7 m/s; no emission
below cut-in 3 m/s (rotor stopped, `rpmOf` already returns 0). This keeps L4's observation that turbines are most
audible in light ground wind with wind aloft: the ground-level rustle falls with ground wind, the turbine falls with the
hub wind that `windProfileCpu(hubHeight)` supplies.

**Recipe.** A `turb` voice per turbine within 600 m (individual), the farm bed beyond: noise through the 8 octave
band-passes with the A-weighted gains above (record level at 1 m = `L_W,i - 11` per band for an elevated free-field source; the check run used `20 lg r + 11` with the
ISO ground term, and the mixer's convention (its own ground formula) should land within ~1 dB, verify), times the AM
envelope W2. Source height 100 m (`hubHeight`): the ground term uses h_s = 100, so no 300-500 Hz dip appears (in the
ISO general method the source region adds ~0 dB at 125 Hz-1 kHz for a source this high). Per-rotor detune is free: each rotor's blade pass is its own
`rotorAngle` evaluation.

**Level at distance (our run of the above, hub 100 m, receiver 1.5 m, G = 1, 25 C / 40%, L_WA 105.5 / 104):**

| d | 200 | 300 | 500 | 700 | 1,000 | 1,500 | 2,000 | 3,000 m |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 105.5 dB(A) | 45.4 | 41.9 | **36.8** | 33.2 | **29.2** | 24.7 | 21.6 | 17.3 |
| 104 dB(A) | 43.9 | 40.4 | 35.3 | 31.7 | 27.7 | 23.2 | 20.1 | 15.8 |

L4's 37 at 500 m and 28 at 1 km sit on these (A11 holds for the 105.5 case). A-weighted bands at 1 km (105.5): 25 / 22 /
15 / 19 / 23 / 16 / -11 / -104: the far turbine is a 63-1,000 Hz thud-hum, the high bands go first (the 2 kHz band is 15.6 at
1 km, the 4 kHz is gone).

**Check.** One turbine, `listen` at 500 m: LAeq 36.8 +-3 and 1 km 29.2 +-3; the A-weighted band balance falls ~6 dB from the
125 Hz to the 2 kHz band at 1 km; two turbines 3 dB over one.

### W2. Amplitude modulation: the "swish"

**What the literature says.** Blade-pass rate: 3 x rpm / 60; our drawn rotor 6-11 rpm gives 0.3-0.55 Hz and a V136 at its
rated 15.3 rpm 0.77 Hz (arithmetic; L4's range 0.5-1.5 Hz VERIFIED there). Cause: the strict directivity of trailing-edge
noise combined with convective amplification, so the noise reaching the ground comes mainly from the downward-moving
blade (Makarewicz and Gołębiewski, citing Oerlemans, OPENED page 3). "Thump" in the far field comes from wind shear (the
van den Berg effect), not from the swish mechanism (OPENED). Typical depth 2-3 dB, 3 dB perceptible (L4). Occurrence
and depth rise in stable atmospheres, at night and in the morning and evening (SNIPPET: Larsson and Öhlund 2014, JASA,
year-long measurements at 1 km, depth often above 3 dB; their meteorological effects grow between 400 and 1,000 m);
beyond about 500 m the depth does not change much with distance (SNIPPET, a modelling paper); and a farm's turbines
desynchronize, so the combined depth falls roughly as `1 / sqrt(N)` for N comparable turbines at random phase
(UNVERIFIED, our argument).

**What we computed (UNVERIFIED but reproducible).** Three blades 120 degrees apart over the power-law profile
`V(z) = V_h (z / h)^beta`, per-blade power `~ V^n`, tip 68 m on a 100 m hub (script `t.py`): modulation of the sum is
**0.06 dB at beta 0.14 and 0.03 dB at beta 0.4 (n = 3)**; it reaches 1 dB only for beta ~ 0.8 with n = 5, 3 dB at beta 2.
A 3-blade sum cancels the 1P and 2P parts; only the 3P part is left and it is tiny. A convective-amplification factor
`(1 - M sin phi)^-4` with tip Mach 0.23 (11 rpm) adds only 0.6-0.9 dB. Conclusion: shear and convective effects alone
cannot produce the observed 2-3 dB swish; the per-blade directivity must be sharp (a lobe a few tens of degrees wide
around the blade's downward sweep).

**Recipe.** Blade lobe `g(phi) = exp(kappa (cos(phi - phi0) - 1))` per blade; sum three blades; amplitude =
`10^(L(t)/20)`; calibrate kappa so the **peak-to-trough depth** is the parameter `m` (our numerical fit):

| depth m | 1 dB | 2 | 3 | 5 | 8 dB |
| --- | --- | --- | --- | --- | --- |
| kappa | 1.60 | 2.20 | 2.72 | 3.68 | 5.07 |
| lobe -3 dB half-width | 55 deg | 47 | 42 | 36 | 30 |

The sum produces the asymmetric "fast rise, slow fall" shape automatically only if phi0 is offset from the
observer's azimuth; implement phi0 = 0 for the first build and add the downward bias (a 20-30 degree offset toward the
down-going side, UNVERIFIED) if the swish sounds symmetric. Modulation runs on **retarded rotor angle**: the
emission-time angle `theta(t_e)` from the closed-form `rotorAngle` (stateless, evaluates at any t_e) with
`phi = theta + 2 pi k / 3`, so every turbine's pulse arrives with the delay `d / c` (1 km: 2.9 s) and the farm
desynchronizes naturally. Per record: p9 = blade pass Hz, `a` = kappa, p14 = phase in cycles at the record time; the
mixer advances the phase by blade pass Hz x quantum between snapshots.

**Depth rule (UNVERIFIED, with SNIPPET support).** `m = 2 dB` by day (sun elevation above ~5 degrees, `windProfile`-measured
shear below 0.2), rising to `m = 5 dB` in a stable evening or night (sun below 0, ground wind under ~3 m/s, hub
wind above rated), and an optional `m = 8` extreme; blend with a smoothstep over the 30 minutes after sunset and
before sunrise. Distance: flat beyond 500 m; fall to 60% of `m` inside 200 m where the lobe is smeared (UNVERIFIED).
Farm: `m_eff = m / sqrt(N_audible)` clipped at 1 dB for N > ~10 comparable voices, so a distant farm hums rather than
swishes unless the depth is evening-high.

**Check.** One turbine at 500 m: the 1-2 kHz band-envelope spectrum has a line at 3 x rpm / 60 +-3% and a second at
twice that (sharp lobe); peak-to-trough 2.0 +-0.5 dB by day and 5.0 +-1 at evening; 3 turbines at different rpm show a
beating (no common line); the envelope is positive-skewed (rise faster than fall) +-.

### W3. Infrasound and farm bed

A farm of N audible turbines adds 10 lg N (L4); beyond 600 m a farm bed from the farm's centroid and N. The 31.5-63 Hz
unweighted levels (126 / 120 dB L_W) are inaudible at the ears (the A-weighted sum ignores them) but matter on a subwoofer
rig: low-pass them with a 40 Hz biquad into the bed, free, optional. L4: infrasound is generally not modulated
(VERIFIED there).

## 4. Machinery (M9)

### M1. Tractor and self-propelled sprayer at field work

**What we found.** No exterior level for a sprayer or a baler in field work. A Swiss study of tractors (B+S for BAFU,
9 January 2024, OPENED, pdftotext) measured **9 tractors (75-217 kW) at 7.5 m, 1.2 m high, constant speed**; source value
`L_qr` (one pass per hour at 1 m, the sonROAD18 form `L_qr = L_E - 10 lg 3600 + 10 lg 7.5`) was **47.5-53.1 dB(A) at 20 km/h
and 50.0-54.3 at 40 km/h**, no significant dependence on power, trailers +2 dB; **corn forage harvesters (430 and 570
kW) 58 dB(A) at 10 and 30 km/h, 4-7 dB above tractors**. Converting (our arithmetic): `L_E(7.5 m) = L_qr + 26.8 dB`, and for
a point source passing at v and distance d, `L_max = L_E - 10 lg(pi d / v)`: a tractor at 40 km/h (11.1 m/s) is ~77 dB(A)
Lmax at 7.5 m, at 20 km/h ~70; a forage harvester at 30 km/h 80 dB(A). These are road runs with light engine load.
EU type-approval tables of L_pA(7.5 m) show 73-97 dB(A) (SNIPPET, 1980s tractors). Operator-ear levels: combines 76-90
dB(A) (L4). Self-propelled sprayers (Cummins 6.7 L or Deere six-cylinder class) are in the 190-300 hp range and run
1,800-2,200 rpm under field load (UNVERIFIED).

**Physics and recipe.** A six-cylinder four-stroke at 2,000 rpm fires at **100 Hz** (`3 rpm / 60`; 90-110 Hz over
1,800-2,200 rpm), a strong exhaust order stack plus a cooling-fan band; a viscous fan adds a swoosh at ~10-20 Hz
rate that rises with engine temperature (skip). `stack` voice, f0 = 3 rpm / 60 with the rpm set by load state (idle at
the headland, 1,800 mid-pass, 2,100 at the turn's exit, a 1-2 s slew), harmonics k = 1..12 at `1/k`, fan noise 200-800 Hz
at -8 dB under the stack, hydraulic whine (a 1.8 kHz narrow band at -22 dB, UNVERIFIED) only on the sprayer. Pump and
boom: nothing audible beyond 30 m.

**Level (design values).** Sprayer **74 dB(A) at 7.5 m (+-4)**, `L_W = 74 + 20 lg 7.5 + 8 = 99.5 dB(A)`; tractor-baler
**75 at 7.5 m**, `L_W` 100.5 (the baler adds chain, belt and bearing noise, M2); both bracketed by the BAFU tractor
(77) and harvester (80) at road speed. L_p at 15 m 68-69; at 1 km the mean arithmetic is `99.5 - 8 - 60 - 5 (air)
= 26.5` with the 100 Hz tone's A-weighted share low: expect **~22-28 dB(A) at 1 km** (UNVERIFIED), a faint low drone
just above the 20-25 dB night floor, as L4 expected. The rhythm of the far drone is the pass timetable: `machinery.js`
records give position and heading, so the drone rises and falls as the machine turns toward and away.

**Directivity.** Omni plus -3 dB behind the cab (UNVERIFIED). **Doppler:** the stack carries it (v 5.6 m/s: +-1.6%).

**Check.** Offline: 7.5 m, sprayer on a tramline: LAmax 74 +-4, spectral line at 3 rpm / 60 +-2%, harmonics to 1.2 kHz; at
1,000 m LAeq 22-28 dB(A) in a calm view.

### M2. Round baler cycle

**What we found.** No noise data. A baler with a net-wrap cycle: net feed takes at least 5 s on conventional balers
and film binding over 10 s (Kverneland brochure, SNIPPET); 2 to 4 layers of net (patent literature, SNIPPET); the
tailgate opens and closes by two hydraulic cylinders and the bale drops out (Goweil/Kverneland brochures, SNIPPET).
`hay.js` runs the baler at 2.8 m/s (10 km/h) along windrow lines and drops a bale each 90-150 m (32-54 s), and does
not stop for wrapping, so the cycle is timed to the bale-drop time `t_d` that `hay.js` already computes.

**Recipe (UNVERIFIED, a scripted event cycle on a steady drone).** The drone: the tractor engine (M1) at 2,000 rpm,
PTO 540 rpm (9 Hz) with a pickup rotor and the chamber's belts and rollers adding a 40-90 Hz "rumble" noise
whose level rises with bale size (+4 dB over the cycle), chain or gear mesh lines at 9 Hz x tooth count (a 30-tooth
sprocket: 270 Hz, UNVERIFIED), and a tine "tick" at the pickup pass rate (8-12 Hz, soft). Events, a pure function of
time against `t_d`:
- `t_d - 14 s`: bale-full alarm, three beeps (0.18 s on, 0.18 s off) at 2.8 kHz, 78 dB(A) at 7.5 m (UNVERIFIED; most
  tractors beep).
- `t_d - 10 s` to `t_d - 2 s`: net wrap: a 2-8 kHz friction hiss (noise through 2-8 kHz) rising over 1 s to 70 dB(A) at 7.5 m, a
  tick every 0.4 s for 3 layers, the rumble drops as the bale stops turning.
- `t_d`: tailgate hydraulic pump whine at 400 Hz +- 20% for 2.5 s (+8 dB over the drone), then the bale rolls out
  (a soft low thump, 80 Hz, 0.3 s decay, 78 dB at 7.5 m) at `t_d + 1.5 s`.
- `t_d + 3.5 s`: tailgate close: a metal clunk (modal burst at 600-1,400 Hz, 0.15 s) and the drone resumes.

**Level.** Drone 75 dB(A) at 7.5 m as M1; events as above. **Check:** the event times reproduce `hay.js`'s drop slot to 10
ms; the drone's LAeq at 7.5 m 75 +-4; the spectrum shows the 9 Hz harmonics.

### M3. Air Tractor crop duster (PT6A turboprop) at 4.5 m

**What we found.** Air Tractor 2019 full-line brochure (OPENED, pdftotext): AT-502B **P&W PT6A-34AG, 750 shp at 2,200
rpm, Hartzell HC-B3TN-3D three-blade propeller**; AT-502XP PT6A-140AG 867 shp at 1,900 rpm, four-blade ("quiet 4-blade
propeller ideal for working in noise-sensitive areas"); AT-602 PT6A-60AG 1,050 shp at 1,700 rpm, five-blade; **AT-802A
PT6A-65AG 1,295 shp at 1,700 rpm, five-blade Hartzell HC-B5MP-3F**, optional 1,350 shp. The PT6A-34's 33,000 rpm free
turbine through a 15:1 reduction gives 2,200 rpm (our arithmetic matches the brochure; the engine facts are
UNVERIFIED memory). Propeller diameter not found: 2.4-2.6 m for the HC-B3TN-3D is our estimate (UNVERIFIED). No
Air Tractor entry exists in FAA AC 36-1H (OPENED, searched; the closest analog it carries is a Cessna 208 with a PT6A-114,
600 shp, Hartzell three-blade 100 in at 1,900 rpm: **Appendix F flyover 72.8 dB(A) measured, 71.7 corrected, at the
1,000 ft (305 m) overhead point**). The AT-502B has 25% more power and a 14% higher tip speed than that Cessna.

**Physics.** Blade-pass frequency `B rpm / 60`: **AT-502B 110 Hz** (three blades, 2,200 rpm), AT-502XP 126.7 Hz, AT-802A
141.7 Hz (five blades, 1,700 rpm). Helical tip Mach at 55 m/s: 0.85 (AT-502B, tip speed 288 m/s at 2.5 m), 0.72-0.74
(four- and five-blade): transonic-regime prop noise on the AT-502B, which is why it is the loud one and why the four- and
five-blade versions are sold as quieter. Prop noise is tonal at the blade-pass harmonics; the engine adds a turbine
exhaust roar and a compressor/gearbox whine at several kHz (UNVERIFIED shape).

**Recipe (UNVERIFIED).** One `stack` voice, f0 = BPF (110 Hz default; `param.plane` 502B / 802A), harmonics k = 1..16
with gains `1.0, 0.9, 0.7, 0.5, 0.4, 0.3, 0.22 ...` (the loading and thickness noise of a high-tip-Mach prop is rich in
harmonics 2-6), a sub-harmonic at the shaft rate (36.7 Hz, -14 dB, from blade-to-blade differences), plus (1) a jet roar,
noise 100-1,000 Hz at -6 dB under the stack, bearing behind the plane (+3 dB aft), and (2) a whine band, noise at 6-14 kHz
at -26 dB (audible only inside ~50 m after air absorption). Per-pass jitter: rpm +-1.5% (governor); the stack voices
carry the Doppler automatically. **At 55 m/s: f x 1.19 approaching (131 Hz), x 0.86 receding (95 Hz); the
whole pass is one slide of 2.6 semitones, ~0.16 s wide (-3 dB points +-0.08 s) at 4.5 m: it arrives as a 0.2 s slap.**
Propeller directivity: dipole with a null on the axis and a maximum at 60-120 degrees; for a pass-by the plane goes
nose-on to side to tail-on, so the front-on part is quieter by ~6 dB and the departure is louder: skip it first,
the Doppler glide carries the experience.

**Level.** Analogy arithmetic (UNVERIFIED): C208 flyover 72.8 dB(A) at 305 m with ground reflection gives `L_W ~ 72.8 +
20 lg 305 + 8 = 130.5 dB(A)`; the AT-502B higher tip Mach adds ~+3.6 dB (`60 lg(0.85 / 0.74)`), so `L_W ~ 134 dB(A)`.
Overhead at 4.5 m that is **~113 dB(A)**; with a 2 dB margin for the near-field extent, **default 111 dB(A) at 4.5 m,
`param.planeLevel`, +-4**. Record dB at 1 m = 111 + 20 lg 4.5 = 124 dB(A). At 91 m lateral: ~87 dB(A); 200 m: ~80; 1 km:
~60 (before air and weather); at 5 km ~35: an ag plane is heard from a long way, which the 5-15 dB dusk gain extends.
Unweighted the BPF stack is ~16 dB above its A-weighted value: the HDR window and the limiter are what keep a 124 dB
at-1 m record from clipping.

**Check.** Offline at 4.5 m underneath: LAmax 111 +-4 over a 0.16 s +-0.05 s window; BPF 110 Hz +-1% stationary and
131 / 95 Hz at the pass; the 2nd to 5th harmonics within 6 dB of the BPF; at 200 m lateral LAmax 80 +-4.

### M4. Windrower disc header (added 2026-12-02, Sonnet lane)

- **Header type.** MacDon sells R1/R2 rotary disc headers (13 and 16 ft) and A40-D sickle auger headers for hay.
  Disc is assumed as the prairie default (GUESS: no Saskatchewan share data; extension guides say hay has moved
  from sickle to disc).
- **Disc header.** R2 16 ft: 10 discs at 1,800-2,650 rpm, tip speed 301 km/h (READ, macdon.com R2 page). R85 13 ft:
  8 discs, 2 blades each, 1,800-2,600 rpm, conditioner rolls 730-1,040 rpm (READ, R85 manual on manualslib). So the
  disc turns at 30-44 Hz and the knife passes at 60-88 Hz. Neighbouring discs counter-rotate out of phase, so the
  hum is rough and beating (GUESS from geometry).
- **Sickle (A40-D).** 1,450-1,900 strokes/min, 76 mm stroke (READ, macdon.com A-series), so 24-32 Hz with a clattery
  train of harmonics (GUESS).
- **Levels.**
  - M205 cab, ISO 5131: 70.1-73.1 dB(A) (SNIPPET).
  - R85 on a windrower: 79 dB(A) at the operator station, depending on disc speed and crop (READ, R85 manual p. 6).
  - A Claas Disco mower on a tractor: 94 dB(A) window open against 89 for the tractor alone (SNIPPET).
  - No octave-band data was found for any mower-conditioner.
- **Synthesis (mixer shape 5).**
  - The knife pass sits at 0.8x firing (80 Hz), plus a 0.812x partner that beats at about 1 Hz, and lines at 1.6x
    and 2.4x, all 10-14 dB(A) under the engine.
  - The whir and crop rush is a 700 Hz band 1 dB(A) under the engine and carries most of the header's energy.
  - So the header about equals the engine, and the windrower is 78 dB(A) at 7.5 m.
  - Shape 6 is the header lifted at a headland, with the rush 8 dB lower and the drive still engaged (GUESS).
  - All the levels are design values, UNVERIFIED.
- Sources: https://macdon.com/products/rotary-disc-headers/r2-series ;
  https://www.manualslib.com/manual/2899383/Macdon-R85.html ; https://www.macdon.com/products/auger-header/a-series ;
  https://www.manualslib.com/manual/2483232/Macdon-R85.html ; https://issuu.com/heydownloads/docs/claasd_1/s/14273869 ;
  https://fyi.extension.wisc.edu/forage/getting-the-most-from-the-mower-conditioner

## Bars: suggested changes to SYNTHESIS (the lead decides)

| Bar | Current | Suggested | Why |
| --- | --- | --- | --- |
| A9 | ~75 car / ~80 truck LAmax at 15 m, all +-3 | car 72-76, truck 80-84; stream LAeq 60 / 51 / 44 / 36 dB at 50 / 200 / 500 / 1,000 m +-3 (+-5 at 1 km) | CNOSSOS 75.4 / 80.0; CDOT 1995 72.4 / 83.8; our ISO run |
| A10 | horn partials 311/370/466, >= 96 dB within 30 m; wayside 82 at 25 m | horn partials 311.1/370.0/415.3/493.9/622.3 (K5LA; K3H 311/370/470), 110 dB(A) at 30.5 m on axis (96 is the minimum), peak 800-2,500 Hz; wayside 82 +-3 at 25 m; loco 86 +-3 at 30 m | Volpe 1993 |
| A11 | ~37 at 500 m, ~28 at 1 km; AM 2-3 dB, 3x rotor | add: 125 Hz to 2 kHz A-weighted bands within 4 dB of one another; AM peak-to-trough 2 +-0.5 day, 5 +-1 evening, line at 3 rpm / 60 and 6 rpm / 60 | DNV spectrum; our AM model |
| A15 (new) | none | sprayer / tractor-baler 74-75 +-4 at 7.5 m, drone 22-28 at 1 km; plane 111 +-4 at 4.5 m, 0.16 s wide, 131 / 95 Hz at the pass | design values bracketed by BAFU 2024 and the Cessna 208 analog |

## Holes (filed, not fixed)

1. **No Canadian or Saskatchewan pass-by measurements** for cars or trucks; CNOSSOS is the European fleet, Colorado 1995
   the only US one we opened. If Matt has road-trip video of a passing truck, an offline band analysis would settle A9's width.
2. **Not reachable:** the Directive 2015/996 text (bot challenge), so cat. 2 and the CNOSSOS source heights (0.05 m
   and 0.75 m) are from the 2011 JRC draft and TrafficSoundSim via L4; FHWA TNM REMEL values (the handbook page truncated
   at 100 kB); FTA 2018 manual reference SELs for locomotives and freight cars (403); the 1976 FRA locomotive report (403).
   Each is a plain download for Matt's browser; the reference spectra there would replace our UNVERIFIED shapes for R3 and R4.
3. **Rail:** no measured wayside octave spectrum for freight cars or a moving locomotive; the joint and flat-spot rates, the
   bell's frequency and level at distance (only a vendor's 125 rings per minute) are UNVERIFIED. R5 should wait for drawn
   signals anyway.
4. **Turbines:** the per-blade lobe (kappa) and its depth law are ours; AM depth versus distance and stability is SNIPPET
   only (we could not open Larsson and Öhlund 2014, the Acta Acustica 2023 paper or Yelland). The V136 table is one
   site's modes; our `maxRpm` 11 is below the V136's 15.3 (for the 155 m Goldwind class 6-11 is right), so blade pass is
   0.55 Hz, not 0.77: acceptable, it is the drawn rotor, but the farm spectrum belongs to a 3 MW machine.
5. **Machinery:** sprayer and baler levels are inferred from road-speed tractors (BAFU) and not from field load; the
   baler events, the alarm and the pump whine are our design. The aerial level is an analog from a lighter turboprop
   with a slower prop; the PT6A internals and prop diameter are memory.
6. **The ISO general ground term is written from memory;** the far-highway dip at 250-500 Hz in T5 may be overstated for
   a stream (the standard says to treat road sources specially); compare with the verified alternative in the mixer and tune by ear.
7. **T2's tire hump and T6's tap rate are design values** with no measured reference; both need Matt's ear first.
8. Nothing here has been played; no number was heard. `fields.listen` renders are numbers only (no test tones).

## Numbers used

| Thing | Value | Tag |
| --- | --- | --- |
| CNOSSOS coefficients, cat. 1-3 | tables in T1, v_ref 70 km/h, 20 C, K 0.08 / 0.04 dB per C | OPENED (JRC 2011 draft); cat. 1 and 3 cross-checked against Directive values in L4 |
| LwA at 110 km/h | car 106.9, medium 108.9, heavy 111.5 | UNVERIFIED arithmetic |
| Pass-by LAmax at 15 m | 75.4 / 77.4 / 80.0 | UNVERIFIED arithmetic |
| Colorado REMEL at 110 km/h, 15 m | autos 72.4, medium 79.9, heavy 83.8; measured 64-70 mph bin 71.8 / 81.7 / 83.3 | OPENED (CDOT-R-TG-95-6) |
| Stream LAeq | 60.2 / 51.4 / 43.9 / 36.4 / 26.5 at 50 / 200 / 500 / 1,000 / 2,000 m | UNVERIFIED arithmetic |
| Gravel over asphalt | +3-4 at 50 km/h, +3 summer, +2 at 70 km/h (7.5 m, open); 5-7 dB per 50 to 70 km/h | OPENED (Leipus 2010) |
| Tire pitch tone | v / p; 800-1,230 Hz at 110 km/h for p 25-38 mm | UNVERIFIED (SNIPPET: patents) |
| K5LA chimes | 311 / 370 / 415 / 494 / 622 Hz; LAmax 114.6 / 115.4 / 111.9 / 115.1 at 30.5 m; 5.00 / 6.00 / 2.75 / 5.88 s; 4.9 dB per doubling; front +5 dB | OPENED (Volpe 1993) |
| Horn rule | 96 dB minimum within 30 m (Canada); 92-110 dB at 100 ft (US) | OPENED (page) |
| Locomotive limits at 30 m | idle 70, other stationary 87, moving 90 dB(A); rail cars 88 (<= 45 mph) / 93 | OPENED (49 CFR 210 App. A, fetch summary) |
| GE / EMD firing | 105 Hz at 1,050 rpm (12-cyl 4-stroke); 241 Hz at 904 rpm (16-cyl 2-stroke) | SNIPPET (GE rpm) / UNVERIFIED |
| Wayside | 82 dB(A) at 25 m at 89 km/h; 30 lg v; L_W' 99 dB(A)/m | SNIPPET (IOA) + UNVERIFIED |
| Bell | 125 rings per minute; 85 dB(A) at 50 ft | SNIPPET (vendor) |
| V136-3.45 MW | LwA 105.5 (Mode 0); octaves 126.1 / 119.6 / 114.2 / 103.4 / 101.2 / 100.2 / 96.1 / 89.8 / 74.4 (31.5 ... 8 kHz) | OPENED (DNV GL 10021083-CAMO-R-06) |
| Turbine wind law | `L_WA = 10 n lg V`, 1 < n < 4 | OPENED (arXiv 1306.2752) |
| Turbine at distance | 36.8 at 500 m, 29.2 at 1 km (105.5 dB(A), hub 100 m) | UNVERIFIED arithmetic |
| AM | shear-only 0.06 dB at beta 0.14; lobe kappa 2.2 / 2.7 / 3.7 for 2 / 3 / 5 dB | UNVERIFIED (our computation) |
| Tractors, BAFU | L_qr 47.5-53.1 dB(A) at 20 km/h, 50.0-54.3 at 40 km/h; harvesters 58; measured at 7.5 m, 1.2 m | OPENED (BAFU 2024) |
| Air Tractor | 502B PT6A-34AG 750 shp at 2,200 rpm, 3 blades; 802A PT6A-65AG 1,295 shp at 1,700 rpm, 5 blades | OPENED (brochure 2019) |
| Cessna 208 flyover | 72.8 measured / 71.7 corrected dB(A), Appendix F | OPENED (AC 36-1H) |
| Plane level, Doppler | 111 dB(A) at 4.5 m, +-4; x1.19 / x0.86 at 55 m/s | UNVERIFIED arithmetic |

## Sources

OPENED (read; pdftotext unless noted):
- JRC, *CNOSSOS-EU Reference Report V3*, 22 Sept 2011, circabc.europa.eu (Appendix III-A, III.2.x road source equations).
- Colorado DOT, CDOT-R-TG-95-6, *Reference Energy Mean Emission Levels Used in STAMINA 2.0*, Feb 1995, rosap.ntl.bts.gov dot/93736.
- Leipus, Butkus, Januševičius, *Research on motor transport produced noise on gravel and asphalt roads*, Baltic J. Road and Bridge Eng. 5(3), 2010, bjrbe-journals.rtu.lv.
- FRA/Volpe, *Safety of Highway-Railroad Grade Crossings: Study of Acoustic Characteristics of Railroad Horn Systems*, July 1993 (libraryarchives.metro.net archive copy).
- 49 CFR Part 210 Appendix A (Cornell LII, fetch summary); Wikipedia "Nathan Manufacturing" and "Train horn" (fetch summaries).
- DNV GL document 10021083-CAMO-R-06, Draft Specification Report Appendix B (EDF Renewables), Vestas V136-3.45 MW STE tables 3-1 to 3-3.
- R. Makarewicz and R. Gołębiewski, *Amplitude modulation of wind turbine noise*, arXiv 1306.2752.
- B+S AG for BAFU, *Laerm-Emissionen von landwirtschaftlichen Fahrzeugen*, 9 Jan 2024, bafu.admin.ch.
- Air Tractor Inc., 2019 full-line brochure, airtractor.com; FAA AC 36-1H (Appendix F table, Cessna 208 line only).

SNIPPET (search result only):
- Tire pitch sequencing patents (US 4474223 and others); Strasburg Railroad blast lengths; PowerRail electronic bell spec; thedieselshop.us ET44AC and ES44DC rpm; BBN GE C36-7 and FRA SD40-2 reports (DOT-FRA-ORD-76-142, 1976); Southampton rail/wheel separation; Larsson and Öhlund, JASA 2014; Kverneland, Goweil and net-wrap patents; EU 80/1269 and 74/151 tractor tables; Baltic J. 2014 gravel review and a Lithuanian unevenness study.

UNVERIFIED: the ISO 9613-2 general ground coefficients; PT6A and prop internals; GE and EMD notch rpm schedules; all synthesis recipes and the level choices marked design values.
