# Sound 04: the real prairie soundscape and a synthesis model per source

Research lane 04 of the sound study, 2026-12-02. For each thing that makes sound beside the Trans-Canada in a
Saskatchewan July, this lane asks what it really sounds like (spectrum, level at a distance, rhythm, how it moves with
wind, time of day and distance) and the best known way to make it from code. It also covers the outdoor acoustics
that make distance feel right. Lane 01 covers synthesis technique in general, lane 03 the Web Audio runtime; this
lane is the ground truth those recipes get tuned against, the way `reference/README.md` is for color.

Tags: **VERIFIED** means we fetched and read the URL (the fetch tool returns a model summary of the page, so this is
"fetched and queried", as in `storms/01`; PDFs we extracted ourselves with `pdftotext` are read verbatim).
**SOURCE** means a search snippet or abstract only. **UNVERIFIED** means general knowledge or our own inference or
arithmetic. **MEASURED** is a fourth tag this lane adds: we ran our own spectrogram analysis (scipy STFT, peak
frequency per frame, event detection 12-15 dB over the 20th-percentile floor) on a Creative Commons field recording
named in the row. MEASURED numbers come from one or two recordings each, mostly from Minnesota, South Dakota and
California rather than Saskatchewan, so they are good to about 10% in frequency and timing, and they say nothing
about absolute level. We analyzed the recordings to get parameters; we do not ship or store them (the rule is "no
sample files", and they live only in the session scratchpad).

## Bottom line

1. **Distance is mostly a filter, and the filter is known.** ISO 9613-1 air absorption at July conditions is about
   0.1 dB/km at 63 Hz, 1-1.5 at 250 Hz, 4-5 at 1 kHz, 9-11 at 2 kHz, 23-30 at 4 kHz and 80-105 at 8 kHz (UNVERIFIED
   formula, which reproduces the ISO 9613-2 Table 2 row at 20 C / 70% to within 0.2 dB). Over soft farmland add the
   ISO 9613-2 ground term (about 4-5 dB beyond 100 m for a source near the ground, VERIFIED formula) and highways fall
   4.5 dB per doubling, not 3 (VERIFIED, FHWA). Per source: one distance gain, one one-pole or biquad lowpass whose
   cutoff falls with distance, one delay. That alone makes a truck at 2 km sound like a truck at 2 km.
2. **Weather moves levels by 10-20 dB, more than distance does past a few hundred meters.** Upwind shadow zones cut
   up to about 20 dB, downwind and night inversions add about 3-15 dB, worst in the 400-630 Hz band (VERIFIED SFU
   handbook; SOURCE Denali and Phoenix studies; VERIFIED COMSOL >5.5 dB at 500 m at night). This is the single most
   "real" thing we can add: the highway roar and a far train should swell at dusk and when the wind turns toward the
   camera. One per-source gain from (wind component along the path, time of day) does it.
3. **The soundscape's floor is wind in the crop, not silence.** Vegetation noise is broadband, A-weighted energy sits
   in 500 Hz-10 kHz over grassland, and it rises with wind (SOURCE, Boersma; trees about +1.5 dB(A) per m/s, SOURCE).
   Farnell's wind patch (VERIFIED, below) is the right skeleton: one shared wind-speed control signal (slow LFO +
   gust noise at 0.5 Hz + squall noise at 3 Hz, gated) drives every wind-borne voice, each reading it at its own
   delay so a gust visibly and audibly travels across the field. It should be the same gust field the grass shader
   uses (`wind/` research), read at each voice's position.
4. **The highway is the loudest human sound and the model for it exists in the EU directive.** CNOSSOS-EU gives
   per-octave sound power for cars and trucks as a function of speed (VERIFIED table, below). At 110 km/h a car
   is about 107 dB(A) sound power, a heavy truck about 111.5, both peaking in the 1 and 2 kHz octaves (tire-road),
   with trucks adding propulsion energy at 125-500 Hz. A pass-by at 15 m peaks near 75 dB(A) (car) and 80 (truck);
   our July traffic (about 180 vehicles per hour per direction, `cars/SYNTHESIS.md`) gives an LAeq of roughly 58 dB
   at 50 m, 51 at 200 m, 45 at 500 m and 40 at 1 km (UNVERIFIED arithmetic). The published procedural pass-by
   recipe is noise split into one-third-octave bands scaled by the speed regression, an engine model on top, a
   variable delay line for Doppler, an ISO 9613-1 FIR for air and a ground-reflection filter (VERIFIED, TrafficSoundSim).
5. **Saskatchewan-specific corrections to the brief:** Canadian freight horns are three-chime (CN and CPKC use the
   Nathan K-3H/K-3L; the K-3H is a D-sharp minor triad, about 311/370/466 Hz), not the American five-chime K5LA
   (SOURCE/VERIFIED); the crossing signal is long-long-short-long from a whistle post 1/4 mile out (VERIFIED, CROR
   14(l)); crossing bells are 85-105 dB(A) and lights flash 45-65 per minute (VERIFIED, TC handbook). Corona noise is
   negligible because SaskPower's top transmission voltage is 230 kV and corona is "usually not a design issue" at 230
   kV and below (SOURCE + VERIFIED). Wood frogs and boreal chorus frogs breed in April-May, so a July slough is ducks,
   red-winged and yellow-headed blackbirds, not a frog chorus (VERIFIED/SOURCE). Saskatchewan has one common cicada
   and it peaks in June (SOURCE); the July insect sound is bees by day and crickets at night.
6. **Birds are short, high, sparse phrases on a slow clock.** Measured from recordings: western meadowlark song
   about 1.0-1.6 s, 1.4-5.5 kHz, repeated every 8-11 s; vesper sparrow about 2.4-2.6 s, 2.8-5.2 kHz, every ~13 s;
   red-winged blackbird "conk-la-ree" about 0.8 s, 1.9-5 kHz; horned lark about 0.8-0.9 s, 3.6-6.2 kHz; Sprague's
   pipit a 2.4-3.1 s descending series from about 5.2 to 4.4 kHz, sung from 50-100 m up, every ~10 s; killdeer calls
   0.1-0.5 s at 3.4-5 kHz (MEASURED). Song output falls through July (vesper sparrow from 3.5 to 0.3 songs per minute
   after pairing, SOURCE), so a July soundscape is sparser than a June one, concentrated at dawn.
7. **Bird synthesis: Farnell's two-bronchus pulse-oscillator with FM, ring modulation and two tracheal formant
   filters, driven by per-call control tables, is the practical choice** (VERIFIED, Practical 28); a sine with a swept
   frequency and amplitude envelope covers most whistled notes. The Mindlin syrinx model (labial oscillator driven by
   air-sac pressure and labial tension, trachea as a delay line with reflection, an oro-esophageal Helmholtz
   resonator) is the physically right one and runs in real time on a DSP (VERIFIED structure), but fitting its two
   control gestures per species is research, not a build step. We would use it only for one hero bird, if ever.
8. **Thunder is the one sound with a time lag the eye can check:** 2.9 s per km, inaudible past about 16-25 km (heat
   lightning), mean rumble fundamental about 63 Hz, claps 0.2-2 s (SOURCE), and Farnell's thunder patch (strike,
   afterimage, rumble, sub-boom, distance lowpass, a bank of 26 random delay taps for terrain echo) is a ready recipe
   (VERIFIED). Distant rumble needs the same distance filter as everything else.
9. **What we could not ground:** absolute levels of wind in canola specifically, crossing-bell strike rate, the
   K-3L chord, combine exterior levels, bee flight level in dB, and any Saskatchewan rural ambient measurement. These
   are listed with next steps at the end; every one has a tunable default in the sections below.

## 1. Outdoor acoustics: what makes distance feel right

The order of effects for our scene (UNVERIFIED ranking, consistent with the SFU handbook): geometric spreading first,
then refraction by wind and temperature beyond a few hundred meters, then ground effect for low sources, then air
absorption, which matters little in level but is what makes far sounds dull.

**Geometric spreading.** Point source 6 dB per doubling; a continuous highway is a line source at 3 dB per doubling,
and over soft ground (farmland, grass, crops) traffic analyses use 4.5 dB per doubling (VERIFIED, FHWA polguide02).
A single vehicle is a point source near the road and the stream only behaves as a line once we are farther than
about the vehicle spacing over pi; at 180 vehicles per hour per direction and 30 m/s the spacing is about 300 m, so
inside ~100 m we hear separate pass-bys and beyond ~500 m a continuous roar (UNVERIFIED arithmetic).

**Air absorption (ISO 9613-1).** VERIFIED 2026-12-02: every coefficient matches sengpielaudio.com/AirdampingFormula.htm,
and the formula reproduces ISO 9613-2:1996 Table 2 within its rounding (max 0.43 dB/km over six T/RH rows, at the
exact midband frequencies; at nominal 8000 Hz the 20 C / 70% value is 77.6, not 76.6). Original note: we computed the
ISO 9613-1 pure-tone formula (transcribed from memory, so the
formula was UNVERIFIED, but it reproduces the ISO 9613-2 Table 2 row 0.1 / 0.3 / 1.1 / 2.8 / 5.0 / 9.0 / 22.9 / 76.6
dB/km at 20 C, 70% within 0.2 dB, which we also hold from memory). The CCRMA table (VERIFIED) gives larger values at
2-4 kHz (12 and 63 dB/km at 70%); it is older data, so we prefer ISO.

| Condition | 63 | 125 | 250 | 500 | 1k | 2k | 4k | 8k Hz (dB/km) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 20 C, 70% (ISO reference row) | 0.09 | 0.33 | 1.1 | 2.8 | 5.0 | 9.0 | 23 | 78 |
| 25 C, 40% (July afternoon) | 0.13 | 0.47 | 1.5 | 3.2 | 5.4 | 10.7 | 30 | 106 |
| 15 C, 80% (July night) | 0.09 | 0.34 | 1.1 | 2.4 | 4.2 | 8.3 | 24 | 84 |
| 10 C, 90% (dawn) | 0.10 | 0.34 | 1.0 | 2.0 | 3.5 | 8.2 | 26 | 94 |

Rule of thumb for a voice: at 1 km everything above 4 kHz is 25-100 dB down (bird song gone, tire hiss gone), 1-2 kHz
is 5-10 dB down, and below 500 Hz is untouched. So a one-pole lowpass whose cutoff falls from ~16 kHz at 50 m to
~3 kHz at 1 km and ~1 kHz at 5 km is a fair stand-in (UNVERIFIED fit; a two-band shelf would be closer). The
function we used, short enough to port to JS for a per-voice filter fit:

```python
def alpha_db_per_km(f, Tc, rh, pa=101.325):  # ISO 9613-1, f in Hz, Tc in C, rh in %
    T, T0, T01, pr = Tc + 273.15, 293.15, 273.16, 101.325
    h = rh * 10 ** (-6.8346 * (T01 / T) ** 1.261 + 4.6151) / (pa / pr)
    frO = (pa / pr) * (24 + 4.04e4 * h * (0.02 + h) / (0.391 + h))
    frN = (pa / pr) * (T / T0) ** -0.5 * (9 + 280 * h * math.exp(-4.170 * ((T / T0) ** (-1 / 3) - 1)))
    return 8686 * f * f * (1.84e-11 * (pr / pa) * (T / T0) ** 0.5 + (T / T0) ** -2.5 * (
        0.01275 * math.exp(-2239.1 / T) / (frO + f * f / frO) + 0.1068 * math.exp(-3352 / T) / (frN + f * f / frN)))
```

**Ground effect (ISO 9613-2).** The alternative A-weighted method for porous ground is
`Agr = 4.8 - (2 hm / d)(17 + 300 / d) >= 0 dB`, hm the mean height of the path above ground and d the distance in
meters (VERIFIED formula, CadnaA documentation, which gives Agr = 4.4 dB for a 0.5 m source and 1.5 m receiver in its
example). With the camera at 1.7 m and a source near the ground it reaches about 4 dB at 50 m and 4.8 dB beyond. The
full ISO method splits the path into source, middle and receiver regions with a ground factor G (0 hard, 1 porous;
farmland is G = 1) and is spectral (SOURCE, Arup and CadnaA docs). Physically the dip is interference between the
direct and ground-reflected waves, mainly at 200-600 Hz, and thick grass absorbs up to about 10 dB per 100 m at 2 kHz
(VERIFIED, SFU handbook). Our crop is a thick grass. For synthesis: a gentle notch around 300-500 Hz that deepens
with distance for low sources, on top of the distance gain (UNVERIFIED recipe; TrafficSoundSim does it properly with
a Delany-Bazley reflection filter, VERIFIED).

**Refraction by wind and temperature.** Wind speed grows with height, so sound bends down downwind and up upwind,
leaving an upwind shadow zone that sound enters only by turbulent scattering; by day the air cools with height and
bends sound up everywhere; at dusk and night an inversion bends it down and it carries far (VERIFIED, SFU handbook,
which also gives "differences may be as great as 20 dB" and "matter most beyond a few hundred meters"). Measured and
modeled magnitudes: nighttime inversions in over 30% of night hours at Denali, with 10-15 dB increases in the
400-630 Hz band (SOURCE, JASA 2024); traffic noise about 10-15 dB louder under inversions in Phoenix, dropping soon
after sunrise (SOURCE); a 250 m model gives +3-4 dB(A) for downward refraction and -5 to -10 dB(A) for upward
refraction (SOURCE, Acta Acustica 2022); a COMSOL model of a trumpet at 500 m gives more than 5.5 dB louder at
125-2000 Hz at night (VERIFIED). Wind effects are often larger than temperature effects (SOURCE).

**Ambient floor.** We found no Saskatchewan or Great Plains measurement. The NPS measured natural ambient LAnat of
24.6-26.5 dB by day and 19.8-35.3 at night in Great Basin (SOURCE); ETSU-R-97 and Ontario use quiet-rural floors of
about 28-40 dB(A) at low wind rising to about 51 dB(A) at 10 m/s (SOURCE). On a calm July night with no traffic in
earshot, our floor should be around 20-25 dB(A) and the highway at 1-2 km should be clearly audible over it
(UNVERIFIED expectation, consistent with the arithmetic in section 7).

| Quantity | Value | Tag |
| --- | --- | --- |
| Point / line / line over soft ground | 6 / 3 / 4.5 dB per doubling | VERIFIED |
| Air absorption at 1 kHz / 4 kHz, July | 4-5.5 / 23-30 dB/km | UNVERIFIED formula, matches ISO row |
| Ground term, porous ground, low source | 0 near, ~4-4.8 dB beyond 50-100 m | VERIFIED formula |
| Weather swing beyond a few hundred m | up to ~20 dB | VERIFIED (SFU) |
| Night inversion gain | +5.5 dB at 500 m (model); +10-15 dB at 400-630 Hz (measured) | VERIFIED / SOURCE |
| Downwind / upwind at 250 m | +3-4 / -5 to -10 dB(A) | SOURCE |
| Natural quiet floor (no prairie data) | ~20-26 dB(A) | SOURCE (Great Basin) |
| Speed of sound | 343 m/s at 20 C; thunder lag 2.9 s/km | UNVERIFIED physics |

**Synthesis recipe for propagation (per voice):** distance gain from the right spreading law; ISO-fitted lowpass by
distance; ground notch for low sources; a refraction gain `g(wind along path, stability)` from the wind and sky state
we already have (sun elevation from twilight research gives stability: day unstable, dusk to dawn stable); a delay
line of d / c (which also gives Doppler for free on moving sources and the thunder lag). Lane 03 owns how this maps
onto Web Audio nodes.

## 2. Wind in canola, cereal crops and grass

**What it is.** A broadband rustle from leaves, stems and seed heads rubbing and from flow around them, plus the
microphone-free "whoosh" of air itself, which is not a sound the ear hears in open air except at the ears and from
nearby edges (UNVERIFIED). Over agricultural grassland, the A-weighted spectrum of the natural ambient sits between
500 and 10,000 Hz, and below 100 Hz the band level scales with frequency and wind speed above 3 m/s (SOURCE,
Boersma and Etienne; the exponent was garbled in the snippet, and the IOA PDF has moved). Tree noise rose from about
59 to 79 dB(A) between 0.5 and 7 m/s, about 1.5 dB(A) per m/s between 1 and 6 m/s (SOURCE, IOA tree-noise paper;
these levels look like near-field values, so trust the slope more than the absolute). Fegeant built the first
semi-empirical vegetation noise model and Bolin extended it (dipole sources from flow round branches plus vibration
of canopy elements), validated at five sites up to 8.5 m/s, including the turbulent fluctuation of level (SOURCE,
Bolin 2009 abstract).

**How crops differ (UNVERIFIED, from experience; no source found).** July canola is 1-1.5 m, dense, in flower with
soft green pods: a soft, low hiss with little "crispness". Wheat and barley in July are heading: the heads and awns
tick and hiss higher and drier, more so as they turn. Roadside grass and brome is the thinnest, highest rustle. Dry
late-season crops would be the loudest; July is still green, so the crop is quieter than the same wind in August.
Measuring this from Matt's own phone video audio, if any exists, would close this gap (see open questions).

**Temporal pattern.** Level follows gusts: the wind research gives the gust spectrum and the same field drives the
grass shader. Gusts are visible as waves crossing the canola; audibly the rustle should sweep the same way, near
field first or far field first depending on direction (UNVERIFIED, but it is the property Farnell builds in with
per-voice delays).

**Synthesis.** Farnell Practical 18 (VERIFIED, read from the patch):
- A shared `windspeed` control in 0-1: base = 0.25 (1 + sin(2 pi 0.1 t)); gust = noise lowpassed twice at 0.5 Hz,
  scaled by 50, weighted by (level + 0.5)^2 - 0.125 so gusts grow with the wind; squall = noise lowpassed twice at 3
  Hz, active only when the base exceeds 0.4, squared; sum clipped to 0-1.
- "Tree leaves": noise highpassed at 200 Hz and lowpassed at 4 kHz, level following the wind delayed 3 s and
  smoothed by a 0.07 Hz lowpass.
- "Buildings": noise through an 800 Hz bandpass, Q 1, times (wind + 0.2), so it never goes fully silent.
- Each voice reads the control at its own delay (0, 100, 300, 500, 900, 3000 ms) and is panned equal-power.

For us: replace the LFO and gust noise with the scene's wind field sampled at a ring of points around the camera
(each ring point a stereo- or HRTF-panned rustle voice with crop-specific filter: canola lower and softer, cereal
higher and brighter, grass highest), level in dB proportional to about 1.5 x wind speed in m/s (SOURCE slope), plus
a small random "grain" amplitude modulation at 5-20 Hz for the ticking of heads (UNVERIFIED). Lane 01 notes the same
family (filtered noise with stochastic amplitude control).

| Quantity | Value | Tag |
| --- | --- | --- |
| A-weighted band of vegetation noise | 500 Hz-10 kHz | SOURCE |
| Level slope with wind | ~1.5 dB(A) per m/s (trees, 1-6 m/s) | SOURCE |
| Model validity | up to 8.5 m/s | SOURCE |
| Farnell gust / squall filters | 0.5 Hz / 3 Hz lowpassed noise; squall above 0.4 | VERIFIED |
| Leaf band | 200 Hz-4 kHz | VERIFIED (Farnell) |

## 3. Quaking aspen

Aspen bluffs are in our scene (`trees/SYNTHESIS.md`). The flattened petiole lets the leaves quake (oscillate and
roll) in very light wind (SOURCE, 1981 Plant Physiology). The dominant flutter frequency is about 3-5 Hz in 2-4 m/s
wind (VERIFIED, as cited in a 2017 PMC paper from Roden and Pearcy 1993; we did not read the original); a model
cottonwood leaf rose to about 4.5 Hz at 16 knots, went chaotic near 23 knots (VERIFIED, same paper). Field
recordings exist but no spectral analysis (SOURCE, Acoustic Atlas).

**Sound (UNVERIFIED):** a bright patter of leaf-on-leaf taps, higher and more "liquid" than grass, audible at lower
wind than any other plant, so a bluff is the first thing you hear when the wind picks up. **Synthesis:** a dense
stream of tiny clicks (a few ms, bandpassed 2-8 kHz) whose rate follows wind speed, amplitude-modulated at the 3-5 Hz
flutter rate with per-leaf-group phase jitter so the modulation smears into shimmer; a PhISEM-style stochastic
event model (lane 01) is the natural fit. Bluff = one voice per bluff within ~300 m, distance-filtered.

## 4. Wind in power lines and fences (Aeolian tones)

**Physics.** A cylinder in a cross flow sheds vortices at f = St U / D with St about 0.2 over a wide Reynolds range
(VERIFIED, Wikipedia; Strouhal's own data gave 0.185, SOURCE); each doubling of wind speed raises the tone an octave,
so gusty wind sweeps it over octaves (VERIFIED). The wire "sings" loudly only when the shedding frequency locks onto
one of the wire's own string modes; otherwise it is a faint whistle (UNVERIFIED; lock-in is standard but we read no
source). Stockbridge dampers on transmission lines exist to stop this (SOURCE).

**Our wires (UNVERIFIED diameters).** Barbed and fence wire about 2.5 mm: 200 Hz at 2.5 m/s, 400 Hz at 5, 800 Hz at
10. Distribution conductor about 10-15 mm: 35-50 Hz at 2.5 m/s, 70-100 Hz at 5, 130-200 Hz at 10. Telephone or guy
wire about 6 mm: about 170 Hz at 5 m/s. So fences whine in the mid range, power lines moan low.

**Synthesis.** Farnell's "branches/wires" voice is a resonant bandpass (vcf~, Q 60) on white noise with center 600 +
400 x wind and level (wind + 0.12)^2 (VERIFIED); a physical version uses the Strouhal formula directly: per wire, a
narrow bandpass (Q 30-100) on noise at St U / D, gain rising steeply with U and boosted when the frequency nears a
string mode (f_n = n/(2L) sqrt(T/mu); UNVERIFIED tension values). Selfridge, Moffat, Reiss and Avital built a
real-time physical model of an Aeolian harp on exactly this basis (SOURCE, IOA). Only within ~30 m of a fence or under
a line.

| Quantity | Value | Tag |
| --- | --- | --- |
| Strouhal number, circular cylinder | ~0.2 (0.185 Strouhal 1878) | VERIFIED / SOURCE |
| Octave per doubling of wind | yes | VERIFIED |
| Fence wire 2.5 mm at 5 m/s | ~400 Hz | UNVERIFIED arithmetic |
| Conductor 12 mm at 5 m/s | ~85 Hz | UNVERIFIED arithmetic |

## 5. Power-line corona and transformer hum

**Corona.** Corona is a design issue for extra-high-voltage lines (345-765 kV) and "usually not a design issue for
power lines rated at 230 kV and lower"; in fair weather it can barely be heard on higher-voltage lines; in wet weather
water drops on the conductor raise corona so a crackling or humming sound may be heard near the line (VERIFIED, PG&E
Delta PEA chapter 16). That document's line computes 46.6-49.6 dB(A) within the right-of-way in wet weather and
21.6-24.6 dB(A) in fair weather, against 41-63 dB(A) measured in rain generally (VERIFIED). SaskPower's transmission
runs at 230, 138 and 72 kV with nothing higher found (SOURCE), and roadside distribution is probably 14.4/25 kV
(`landcover/02`, UNVERIFIED). **So: no corona sound in July fair weather; at most a faint crackle-hiss under a 230 kV
line in rain, masked by the rain itself.** Not worth a voice.

**Transformer hum.** Magnetostriction in the core vibrates at twice the line frequency, 120 Hz in North America, with
harmonics at 240, 360, 480 Hz; even harmonics dominate in theory, but measured spectra show 360 Hz too, and the number
and level of harmonics rise with flux density (SOURCE, several). Farmyard pole-top transformers are small and audible
only within a few meters (UNVERIFIED); a substation by a town would be audible at tens of meters (UNVERIFIED).
**Synthesis:** additive sines at 120, 240, 360, 480 Hz with fixed ratios (roughly 0, -6, -10, -14 dB, UNVERIFIED),
a slow 0.1-0.5 dB level wobble. Cheap; only near yards and substations.

## 6. Wind turbines

**Where.** Wind farms on or near the Trans-Canada in Saskatchewan: Centennial (83 turbines, south of the highway
between Rush Lake and Waldeck, about 25 km SE of Swift Current), Morse (10 turbines along the highway), SunBridge near
Gull Lake (2002), and the Blue Hill project south of the highway between Herbert and Neidpath (SOURCE). Whether our
stretch shows turbines is a lead and landcover decision.

**Levels.** A Vestas V90-2.0 MW, typical of these farms, has a maximum sound power of 104 dB(A) on an 80 m hub
(SOURCE, Vestas spec). Health Canada's study found calculated outdoor levels at homes up to 46 dB(A) at 8 m/s for
homes 0.25-11.22 km from turbines, annoyance rising above 35 dB(A), low-frequency levels 24-63 dB(C) highly
correlated with dB(A) (r = 0.94), and infrasound measurable to 10 km but often below background, falling about 3 dB
per doubling beyond 1 km downwind (VERIFIED). Our arithmetic for one 104 dB(A) turbine (hemispherical spreading, air
absorption, no ground term): about 42 dB(A) at 300 m, 37 at 500 m, 33 at 700 m, 28 at 1 km, 22 at 1.5 km, 17 at 2 km
(UNVERIFIED); a farm of N audible turbines adds about 10 log N.

**Character.** Broadband aerodynamic noise, mainly trailing-edge noise with energy at 250-2000 Hz (770 Hz-2 kHz for
the trailing edge) (VERIFIED, Stone 2016 synthesis); one 2 MW model study puts the maxima between 300 Hz and 1 kHz
(SOURCE). The "swish" is amplitude modulation at the blade-passing frequency, usually 0.5-1.5 Hz (VERIFIED, Stone),
with the 0.6-1 Hz range used in detection methods (VERIFIED); infrasound is generally not modulated (VERIFIED).
Typical depth 2-3 dB, peaks near 5 dB (SOURCE, Dunbabin), ETSU-R-97 allows "as much as 3 dB(A)" and 3 dB is the
perceptibility threshold (VERIFIED, Stone); 8 dB swings in 250-400 Hz bands and an extreme 25 dB case are reported
(SOURCE). AM is stronger in a stable atmosphere (evening and night), partly because the ground-level wind and its
masking noise drop (VERIFIED, Stone). Turbine noise rises more slowly with wind than vegetation noise, so turbines are
most audible in light wind at the ground with wind aloft: the July evening case (VERIFIED, Stone).

**Synthesis (UNVERIFIED recipe from the above).** Pink-ish noise bandpassed 250 Hz-2 kHz (peak ~500-800 Hz), times
(1 + m sin(2 pi f_bp t + phase)) per turbine with f_bp = 3 x rotor rpm / 60 (about 0.8 Hz for a V90 at ~16 rpm,
UNVERIFIED rpm), m giving 2-3 dB depth by day and up to ~5-6 dB in a stable evening; slightly detuned rotors so a farm
beats slowly; then the distance chain. A faint thump is optional and random, not periodic (VERIFIED: "thumping has
been shown to be random").

| Quantity | Value | Tag |
| --- | --- | --- |
| Sound power, 2 MW class | 104 dB(A) | SOURCE |
| Level at homes, Health Canada | up to 46 dB(A); annoyance > 35 | VERIFIED |
| Level at 500 m / 1 km (one turbine) | ~37 / ~28 dB(A) | UNVERIFIED arithmetic |
| Modulated band | 250-2000 Hz | VERIFIED |
| Blade-pass (AM) rate | 0.5-1.5 Hz | VERIFIED |
| AM depth | 2-3 dB typical, ~5 peak, 3 = perceptible | SOURCE / VERIFIED |

## 7. Highway traffic

**Our traffic** (from `cars/SYNTHESIS.md`): 110 km/h posted (spot means 112 cars, 104 trucks), about 6,300 vehicles a
day in July, trucks about 35%, about 180 vehicles per hour per direction.

**Source model: CNOSSOS-EU (VERIFIED table).** Directive (EU) 2015/996, Appendix F, Table F-1, read from the Council
cover note PDF. Rolling noise `L_WR = A_R + B_R lg(v / 70)`, propulsion `L_WP = A_P + B_P (v - 70) / 70`, per octave,
summed energetically (the formulas and v_ref = 70 km/h are from memory, UNVERIFIED, but they are the ones the table's
column names belong to).

| Cat., coeff. | 63 | 125 | 250 | 500 | 1k | 2k | 4k | 8k |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 (light) A_R | 79.7 | 85.7 | 84.5 | 90.2 | 97.3 | 93.9 | 84.1 | 74.3 |
| 1 B_R | 30 | 41.5 | 38.9 | 25.7 | 32.5 | 37.2 | 39 | 40 |
| 1 A_P | 94.5 | 89.2 | 88 | 85.9 | 84.2 | 86.9 | 83.3 | 76.1 |
| 1 B_P | -1.3 | 7.2 | 7.7 | 8 | 8 | 8 | 8 | 8 |
| 3 (heavy) A_R | 87 | 91.7 | 94.1 | 100.7 | 100.8 | 94.3 | 87.1 | 82.5 |
| 3 B_R | 30 | 33.5 | 31.3 | 25.4 | 31.8 | 37.1 | 38.6 | 40.6 |
| 3 A_P | 104.4 | 100.6 | 101.7 | 101 | 100.1 | 95.9 | 91.3 | 85.3 |
| 3 B_P | 0 | 3 | 4.6 | 5 | 5 | 5 | 5 | 5 |

Evaluated (UNVERIFIED arithmetic): at 110 km/h a car is LwA 106.9 dB (rolling 106.5, propulsion 96.3), A-weighted
octaves 68/81/87/93/104/103/94/83; a heavy truck is 111.5 (rolling 109.7, propulsion 106.9). Tire-road noise dominates
cars at speed (SOURCE, UBA: "tyre/road noise is dominating for cars in free flowing traffic"); heavy trucks are more
propulsion-heavy at 125-500 Hz (table). Pass-by peak, point source over ground: car 75 dB(A) at 15 m, 65 at 50 m,
59 at 100 m, 49 at 300 m; truck 80 / 70 / 64 / 54 (UNVERIFIED arithmetic: Lp = LwA - 20 lg d - 8 for a point
source over reflecting ground; no measured pass-by level was read to check it). Stream LAeq at our flow over soft ground with ISO
ground and 1 kHz air absorption: 67 dB at 15 m, 58 at 50 m, 54 at 100 m, 51 at 200 m, 45 at 500 m, 40 at 1 km, ~32 at
2 km (UNVERIFIED arithmetic; at 2-5 km the broadband A-weighted air term overstates the loss because the 125-500 Hz
truck energy survives, which is exactly the far "roar").

**Pass-by envelope and Doppler (UNVERIFIED physics).** Level follows 10 lg of 1/(d0^2 + (v t)^2) with a forward bias
(the 800 Hz tire contour is biased to the front of the car, SOURCE, NAP); pitch of any tonal part shifts by
c / (c - v cos theta), at 31 m/s about +/-9%, about 1.5 semitones each way, which tire noise (broadband) hides and
engine harmonics, truck tire whine and a reefer unit show. A variable delay line of d / c produces both the Doppler
and the correct arrival time with no extra code (VERIFIED, TrafficSoundSim).

**Trucks and engine brakes.** Compression-release brakes give a "growling", "machine gun" or "jackhammer" exhaust
sound, worst without mufflers (VERIFIED, Wikipedia); Jacobs' own brochure lists an unmuffled truck at 96-101 dB(A) at
50 ft (SOURCE, interested party); a BBN report says brakes can but need not raise conventional metrics and can be up
to 5 dB more annoying; a 2013 SAE paper says on current muffled trucks it is "no longer an issue" (SOURCE). The pulse
rate is the cylinder firing rate: a six-cylinder four-stroke at 1,800 rpm gives 90 releases per second (UNVERIFIED
arithmetic), which is why it sounds like a low buzz-rattle. On our flat straight highway they would be rare: decelerating
into a town or an approach, not cruising (UNVERIFIED). Rumble strips on the shoulder (300-400 mm wide, 200-300 mm
spacing, `roadside/01`) give a 100-150 Hz drone at 110 km/h when a tire drifts onto them (UNVERIFIED arithmetic).

**Synthesis (VERIFIED as published practice).** TrafficSoundSim (2024): rolling noise is white noise split into 27
one-third-octave bands, 25 Hz-10 kHz, each scaled by the Harmonoise speed regression referenced to 70 km/h; engine
noise from the Baldan four-stroke physical model (intake, cylinder, exhaust), power-matched to Harmonoise; two point
sources per vehicle at 0.01 m and 0.3 m (cars) or 0.75 m (trucks) with 0.8 / 0.2 power split; propagation by variable
delay lines with interpolation (Doppler emerges); air absorption as an ISO 9613-1 FIR; one ground reflection with a
Delany-Bazley impedance turned into a time-varying FIR; horizontal directivity as an 800-6300 Hz bandpass. Fu's York
thesis found procedural pass-bys as plausible as granular ones in ABX and MUSHRA tests (VERIFIED abstract). For us,
eight octave bandpasses per vehicle with gains from the CNOSSOS table are cheaper and carry the same numbers; the near
two or three vehicles get full voices, the rest of the stream is one "roar" voice whose spectrum is the CNOSSOS sum
with distance filtering (UNVERIFIED design; lane 03 owns the budget). Farnell Practical 22 has four-stroke engine
patches (quarter-cycle offset cylinders, delay-line intake/exhaust resonances, jitter) for the engine part (VERIFIED).

| Quantity | Value | Tag |
| --- | --- | --- |
| Car / truck sound power at 110 km/h | 106.9 / 111.5 dB(A) | UNVERIFIED arithmetic on VERIFIED table |
| Spectral peak | 1-2 kHz octaves (tire); trucks add 125-500 Hz | same |
| Pass-by peak at 15 m | car ~75, truck ~80 dB(A) | UNVERIFIED |
| Stream LAeq at 50 / 200 / 500 / 1000 m | ~58 / 51 / 45 / 40 dB | UNVERIFIED |
| Soft-ground falloff of the stream | 4.5 dB per doubling | VERIFIED |
| Doppler at 31 m/s | about +/-9% (1.5 semitones) | UNVERIFIED physics |
| Engine brake, unmuffled, 50 ft | 96-101 dB(A) | SOURCE (manufacturer) |

## 8. Trains

**Our trains** (`rail/SYNTHESIS.md`): CP main line, grain unit trains of 2 head locomotives, ~70 hoppers, a mid-train
remote, ~70 more (~2.6 km), 89 km/h, ~23 trains a day really.

**Horn.** Canada requires at least 96 dB within a 30 m radius; the US 92-110 dB at 100 ft (VERIFIED, Wikipedia). CN
and CPKC use the Nathan K-3H, "one of the most common train horns in Canada", and the K-3L; the K5H and K3H used a
D-sharp minor chord because of Canadian regulations; the K5LA's "A" means American tuning (VERIFIED, Wikipedia).
The K-3H plays a D-sharp minor triad, D#, F#, A# (SOURCE, fan wiki), which at concert pitch is about 311, 370 and 466
Hz (UNVERIFIED arithmetic; real castings drift, SOURCE). A Trains forum post says the K3L or a variant is most common
on CN (SOURCE); we found no K3L chord. Canadian passenger units carry the K5CA-LS, three chimes soft and five loud
(VERIFIED). **The crossing signal, CROR rule 14(l):** long, long, short, long; above 44 mph sounded at the whistle post
1/4 mile before the crossing, at 44 mph or less timed for 20 s warning, "prolonged or repeated until the crossing is
fully occupied"; the bell (rule 13) rings from 1/4 mile where 14(l) does not apply (VERIFIED, Transport Canada). Rule
14 gives no durations, only that intensity and duration be "proportionate to the distance" (VERIFIED); typical long
blasts are about 2-3 s and shorts about 1 s (UNVERIFIED). Whistling can be eliminated at specific crossings by
special instruction (VERIFIED/SOURCE). At 89 km/h the post is 16 s before the crossing, so one 14(l) cycle takes the
train to the crossing.

**Horn synthesis (UNVERIFIED recipe).** Three detuned sawtooth-ish oscillators (each chime is a reed-driven horn with
strong odd and even harmonics), slight per-chime pitch drift of a few cents, a 50-100 ms attack with a pitch scoop
as air pressure builds, a slower release, and the propagation chain. A horn at 1-3 km over the prairie at dusk is the
signature sound of the place; it must carry the inversion gain from section 1.

**Wayside rumble.** Wheel-rail rolling noise scales as 20-40 lg(speed), use 30 if unknown; reference 79 dB(A) peak at
25 m for a disc-braked coal freight at 70 km/h, varying about 10 dB by rolling stock (SOURCE, IOA Hemsworth). At 89 km/h
that is about 82 dB(A) at 25 m (UNVERIFIED arithmetic). Rolling noise of the wagons is the main railway source for
freight; at full throttle wheel-rail noise only overtakes the locomotive above about 50 mph (SOURCE, FRA 1976). Low
frequency peaks follow wheel roughness wavelengths of 0.04-0.06 m (SOURCE), so at 24.7 m/s the roughness band is
about 400-600 Hz (UNVERIFIED arithmetic). A 2.6 km train is a moving finite line source: the level at the camera
rises as the head approaches, holds for the ~100 s the consist takes to pass, then falls (UNVERIFIED). Locomotive
diesel firing: a 4-stroke 12-cylinder at about 1,050 rpm in notch 8 fires about 105 times a second, a 2-stroke
16-cylinder at about 900 rpm about 240 (UNVERIFIED arithmetic, engine types UNVERIFIED). Continuous welded rail on
main lines means few joint clicks (UNVERIFIED); wheel flats give a periodic thump at wheel rotation rate, about 8 Hz
for a 0.9 m wheel at 89 km/h (UNVERIFIED arithmetic).

**Crossing bells.** Transport Canada: loud-tone bells 85-105 dB(A), soft-tone 75-85; a bell runs for the same
duration as the lights; lights alternate at 45-65 flashes per minute; warning time at least 20 s plus clearance terms
(VERIFIED, Grade Crossings Handbook). Strike rate not found (UNVERIFIED: modern electronic bells strike about 2-4
times a second). **Synthesis:** a modal bell (Farnell telephone-bell patch: 3 partials at 521/732/934 Hz with 0.8 s
ring as a minimal model, or 15 ratios from a 465 Hz base, struck by a 10 ms noise burst; VERIFIED patch values) at a
fixed strike rate, with the flashing lights' timing from the same clock.

| Quantity | Value | Tag |
| --- | --- | --- |
| Horn minimum (Canada) | 96 dB within 30 m | VERIFIED |
| Freight horn chord (K-3H) | D#-F#-A#, ~311/370/466 Hz | SOURCE + UNVERIFIED Hz |
| Crossing signal | long-long-short-long, 1/4 mile, 20 s rule | VERIFIED |
| Wayside, freight 70 km/h at 25 m | ~79 dB(A), +30 lg(v) | SOURCE |
| Crossing bell level | 85-105 dB(A) loud, 75-85 soft | VERIFIED |
| Crossing light flash rate | 45-65 per minute | VERIFIED |

## 9. Farm machinery

July field work in our scene is mostly spraying and haying (`machinery/` research); harvest starts in August. We
found operator-ear levels only: combines 85-90 dB(A) without a cab, 76-83 with one (SOURCE, several), a closed modern
cab about 73 dB(A) (SOURCE, New Holland). No exterior level at 7 m was found; ISO 5130/5131 are the likely
standards (SOURCE suggestion). **Expectation (UNVERIFIED):** a tractor or self-propelled sprayer at working load is
roughly a heavy truck at low speed, 70-80 dB(A) at 15 m, dominated by a diesel firing tone (a 6-cylinder at 2,000 rpm
fires 100 Hz) and its harmonics, plus a cooling fan and hydraulic whine. **Synthesis:** reuse the truck engine voice
(Farnell four-stroke model) with a slower, steadier rpm, a fan noise band, and the same distance chain. At 1 km over
the crop it is a faint low drone that rises and falls as the machine turns at the headlands; that rhythm (minutes per
pass) is the recognizable part.

## 10. Cattle

Cattle vocalize "minimally and mainly when there is reason to" (VERIFIED, Frontiers 2025 review; their own data were
barn recordings). Two call types: low-frequency nasal, closed-mouth contact calls (F0 about 81 Hz) and high-frequency
open-mouth calls when separated or aroused (F0 about 153 Hz); beef high-frequency calls average 1.2 s with formants
between 228 and 3,181 Hz; general range 50-1,250 Hz, mean F0 120-180 Hz, peak call energy 350-420 Hz (VERIFIED, same
review citing Padilla de la Torre 2015 and others). Historic range: F0 50-800 Hz, durations 0.1-2.8 s (SOURCE, Kiley
1972). Bulls: bellows to about 114 Hz, bugles 800-1,125 Hz (SOURCE). No level found; a moo is clearly audible at a few
hundred meters on a still day (UNVERIFIED).

**Synthesis.** Farnell's mammal patch (VERIFIED, Practical 29): a glottal pulse source (phasor-driven cosine pulse with
width, ripple and breath-noise controls), F0 base and range, a bank of eight bandpass formant filters spaced by a
factor 1.414 from a base, a vocal-tract length control, and a rise-and-fall articulation envelope of 100-3000 ms; the
audio demo includes a cow. For a moo: F0 gliding 120 -> 180 -> 110 Hz over about 1.2 s, formants starting nasal (low)
and opening, slight jitter. Rare events: a pasture with 30 head might produce a call every few minutes (UNVERIFIED).

## 11. Prairie birds

Song frequency and timing measured from CC recordings (MEASURED; event = contiguous energy 15 dB over floor in 0.6-10
kHz, gaps under 120 ms merged; "peak f" is the 5th-95th percentile of the per-frame spectral peak). Recording
locations: meadowlark Santa Clara CA (XC550994) and Custer SD mixed-grass prairie (XC254455); red-winged blackbird
(XC177729, high-passed urban; XC75495 Minnesota); vesper sparrow Grey Cloud Dunes MN (XC102960) and sandy prairie
(XC175259, not analyzed); horned lark (Commons 964066, location not given); killdeer Minnesota Valley NWR (XC62728);
Sprague's pipit (XC373365, recordist M. Wistrand, location not checked); mallard female Minneapolis (XC112828).

| Species | Song or call | Duration | Peak frequency | Repeat | Tag |
| --- | --- | --- | --- | --- | --- |
| Western meadowlark | short intro note (~2.0 or ~4.2 kHz), then a 0.75-1.05 s flute-like jumble, descending at the end | 1.0-1.6 s total | 1.4-5.5 kHz, median ~3-3.7 kHz | every 8-11 s while singing | MEASURED |
| Western meadowlark (lit.) | 1-2 s (mean 1.46 s), 0.6-5.5 kHz, usually ends in 3 descending notes, 7-12 song types per male | | | | SOURCE (birdfact) |
| Red-winged blackbird | "conk-la-ree": short notes then a trill | ~0.8 s | 1.9-5.0 kHz, median ~3.3 kHz | every 6-9 s | MEASURED |
| Red-winged blackbird call | "check" | 0.13-0.24 s | 4.3-5.0 kHz | every 1.5-2.5 s | MEASURED |
| Red-winged blackbird (lit.) | at 1.5 m, sound carries best below ~4.5 kHz; distant songs converge on a 2.5-4.0 kHz band in the trill | | | | SOURCE |
| Vesper sparrow | two low slurred whistles, two higher, then a descending series of trills (mean 4.8 trills) | 2.4-2.6 s | 2.8-5.2 kHz, median ~3.8-4 kHz | every ~13-14 s | MEASURED; structure SOURCE |
| Horned lark | high tinkling notes, speeding up and rising, stopping abruptly | 0.8-0.9 s | 3.6-6.2 kHz, median 4.5 kHz | every few s | MEASURED; structure SOURCE |
| Sprague's pipit | descending series of 7-12 slurred, harmonic-rich syllables, sung while circling 50-100 m up, flights can last 30 min | 2.4-3.1 s (lit. 2-3 s) | 3.7-7 kHz, median ~4.8 kHz, contour falls ~5.2 -> 4.4 kHz | every ~10 s | MEASURED; structure SOURCE |
| Killdeer | "kill-deer" / "dee" calls in a series, often in low flight | 0.1-0.5 s each | 3.4-5.0 kHz, median 4.2 kHz | 0.15-0.6 s apart in a series | MEASURED |
| Mallard (female) | descending series of quacks | 0.1-0.4 s each | strongest partial 1.3-2.0 kHz (buzzy, harmonic-rich) | 0.23-0.39 s apart | MEASURED |
| Yellow-headed blackbird | hoarse harsh scraping song; colony calls "oka-wee-wee" and "kruck" | | | colonies in cattail sloughs | VERIFIED (Audubon) |

**Seasonal and daily pattern.** Song rates fall through the season and after pairing; vesper sparrow from 3.5 songs
per minute before pairing to 0.3 after (SOURCE, Wilson Journal); LeConte's sparrow sings most before sunrise and less
from early June to late July (SOURCE). So July mornings have a dawn burst (roughly 30 min before to 2 h after
sunrise, UNVERIFIED) and the rest of the day is sparse: a meadowlark every so often from a fence post, blackbirds
around sloughs, a pipit overhead somewhere. Bird research (`birds/SYNTHESIS.md`) already has Swainson's hawks (a
thin descending scream, UNVERIFIED), barn swallows (twittering) and blackbird flocks; their calls should come from
the drawn birds' positions.

**Synthesis.** Three options, cheapest first:
1. **Swept sine with envelopes** (Bruce Land's Cornell project, VERIFIED): a sine whose frequency sweeps per note
   (linear, quadratic or log), e.g. 1.4 -> 4.6 kHz over 0.2 s notes with 0.05-0.3 s gaps, plus an optional spectral
   bump for resonance. Covers whistled notes (meadowlark, vesper sparrow intro, pipit) well.
2. **Farnell's syrinx patch** (VERIFIED, Practical 28): a variable-pulse oscillator for the pessulus at a base
   frequency (~900 Hz in the stored data) plus FM (depth ~850), ring modulation between two bronchus signals, then
   two parallel resonant filters for the trachea (formants ~3.1-3.6 kHz and ~4.5-4.9 kHz), all parameters read from
   1024-point tables over one call's duration (10-1000 ms). FM plus a glide gives trills, buzzes and the harsh
   blackbird and duck sounds; a sound designer notes small glissandi are hard with plain FM (SOURCE), which the
   per-call tables handle. A noisy variant ("non-oscine") adds grain to the modulation for ducks and gulls.
3. **Mindlin's syrinx model** (VERIFIED structure, PMC3878432 and PMC3263773): labia as a nonlinear oscillator
   (dx/dt = y; m dy/dt = -k(x) x - (b(y) + c x^2) y + a_lab p_av), a van der Pol-like system with a Hopf onset,
   driven by two slow gestures, air-sac pressure alpha(t) and labial tension beta(t); output pressure
   P_i(t) = alpha(t) x(t) - r P_i(t - T) through a 3.5 cm trachea (resonances ~2.5 and 7 kHz) and an oro-esophageal
   Helmholtz resonator tuned near 4 kHz; it ran in real time on a DSP driven by a live bird's air-sac pressure. The
   commonly used normal form is dx/dt = y, dy/dt = -alpha gamma^2 - beta gamma^2 x - gamma^2 x^3 - gamma x^2 y +
   gamma^2 x^2 - gamma x y with gamma about 24,000 (UNVERIFIED, from memory of Sitt et al. 2008 and Amador et al.
   2013; the papers we fetched give the equations as images). Physically right and cheap per sample, but each song
   needs fitted alpha(t), beta(t) gestures; we have no fitted gestures for prairie species.

Our choice for a first build (UNVERIFIED design): option 1 for whistled songs and option 2 for buzzes, trills and
calls, each species a small table of notes (start f, end f, curve, duration, gap) drawn from the MEASURED rows, with
per-singer random variation of +/-5% pitch and timing and a repertoire of a few song types per bird.

## 12. Insects

**What is out in July.** Honey bees dominate visits to flowering canola (`insects/SYNTHESIS.md`). Saskatchewan's one
listed common cicada is Okanagana canadensis, June-July, peaking in June (SOURCE, Cicada Mania); the page we fetched
lists only that species (VERIFIED). So no cicada drone in a July canola field. Grasshoppers are abundant on the July
prairie (UNVERIFIED); band-winged grasshoppers crepitate in flight, a crackling snap from flexing hind wings, each
pulse a broadband click with most energy at 3-8 kHz (SOURCE, 1969 study of Arphia); many slant-faced species stridulate
femur on wing with broad spectra, often peaking above 20 kHz (SOURCE, ZooKeys 2024), so much of their song is
inaudible to us and the audible part is a soft dry rasp. Field crickets (Gryllus) sing from late July into fall,
mostly at dusk and night (UNVERIFIED for Saskatchewan timing).

**Bees.** Hover wingbeat about 230 Hz with about 90 deg stroke (SOURCE, Caltech via UCANR); buzz fundamental 180-260 Hz
with harmonics at integer multiples (SOURCE, patent); European honey bees 210-240 Hz (SOURCE). Our own measurement of a
swarm among flowers (Finland, Commons, CC BY 3.0) shows prominent peaks at about 174, 237, 358, 487 and 672 Hz, energy
concentrated at 150-600 Hz (MEASURED). No flight level in dB found. **Synthesis:** Farnell's bee is two 600 Hz
phasors thresholded into pulses, frequency wandering with 1 Hz lowpassed noise, bandpassed (VERIFIED); simpler and
closer to the measurement: a sawtooth at 220-240 Hz, a lowpass near 1 kHz, a few Hz of random pitch wander and an
amplitude that follows the bee's distance on its flower-hop path (the drawn bees already have paths). A field of bees
is a dense chorus of these, which at 5-20 m becomes the warm hum one hears in a blooming canola field (UNVERIFIED).

**Crickets and Dolbear.** Dolbear's law: T(F) = 40 + chirps in 15 s; T(C) = 5 + chirps in 8 s, "fairly accurate"
5-30 C; the formulas are for the snowy tree cricket and are integer approximations (VERIFIED, Wikipedia; the per-minute
forms on the page are garbled). Snowy tree cricket: T(F) = 50 + (N60 - 92) / 4.7 (SOURCE). For field crickets, chirp
and syllable rate rise linearly with temperature over 12-30 C by factors of 4 and 2 while the carrier does not change
(G. firmus, SOURCE); the carrier equals the tooth-impact rate, 3.0 kHz at 15 C to 4.6 kHz at 32 C in one study
(SOURCE); pulse rate about 45-50 per second (SOURCE). **Synthesis** (VERIFIED, Farnell Practical 27): cricket chirp =
a ~4.5 kHz carrier gated at 1.43 Hz chirp rate with a shaped envelope; a "scratch" version uses 17 ms pulses through
very narrow bandpasses at 4.5-4.6 kHz (Q 1200). We drive the chirp rate from the scene's air temperature with
Dolbear, which gives us a free, true detail: crickets slow as the night cools.

| Quantity | Value | Tag |
| --- | --- | --- |
| Bee wingbeat / buzz fundamental | ~230 Hz; 180-260 Hz | SOURCE |
| Bee swarm spectrum | peaks ~174, 237, 358, 487, 672 Hz; energy 150-600 Hz | MEASURED |
| Dolbear (C) | T = 5 + chirps per 8 s, 5-30 C | VERIFIED |
| Field cricket carrier | ~3.0-4.6 kHz, temperature-independent in G. firmus | SOURCE |
| Grasshopper crepitation | broadband clicks, 3-8 kHz | SOURCE |
| SK cicada | O. canadensis, peaks June | SOURCE |

## 13. Sloughs: frogs, ducks, water

**Frogs are a spring sound.** Wood frogs are explosive breeders, among the first amphibians to breed right after
snowmelt, many populations finishing in about a week, calling with "duck-like quacking" (VERIFIED, Wikipedia); in our
analysis of one recording (XC893146) the clucks are 0.1-0.5 s with energy at 0.8-2 kHz, peak ~1.5 kHz (MEASURED, low
SNR). Boreal chorus frogs breed from late February to about April once it warms, males call April through September
(VERIFIED, Wikipedia), calling may stop for a week or more in cool weather and the call carries about a kilometer
(SOURCE, Canadian Wildlife Federation); a Saskatchewan recording (XC445575, Wollaston Lake) shows the "creek" call at
2.8-3.0 kHz, rising slightly, about 0.7-1.2 s (MEASURED, faint). So in July: an occasional chorus frog after rain at
most, no wood frogs. **Synthesis:** Farnell's frogs are noise through two very narrow bandpasses (450 and 510 Hz,
Q 220) with random gating (VERIFIED); for a chorus frog, a pulse train of about 10-20 pulses rising over ~1 s through
a 3 kHz resonance (UNVERIFIED pulse count; our recording was too faint to count them).

**What a July slough sounds like** (UNVERIFIED synthesis of the above): red-winged and yellow-headed blackbirds from
the cattails (section 11), duck quacks and wing whistles, a sora's whinny or a marsh wren rattle now and then
(UNVERIFIED species list; wetlands research has the waterfowl), and very little water sound: prairie sloughs are still
water, so water only "sounds" as a faint lap on the downwind shore in wind (UNVERIFIED). Farnell's running-water and
bubble patches exist if we need lapping (VERIFIED list).

## 14. Thunder and rain

**Thunder.** Audible to about 25 km depending on wind (VERIFIED, Wikibooks), normally about 16 km (VERIFIED in
`storms/03` via NWS); beyond that, silent heat lightning. The loudest frequency follows f_max = c0 sqrt(p0 / E0) with
E0 about 50 kJ/m channel energy, the shock relaxes to acoustic within meters, and about 80% of the acoustic energy of a
tortuous channel segment leaves within 30 deg of the plane perpendicular to it, so segments facing the listener make
the loud claps (VERIFIED, Wikibooks). The mean rumble fundamental is about 63 Hz (SOURCE); claps are 0.2-2 s and
contain higher pitches (SOURCE); propagation removes highs without moving a sub-100 Hz peak (SOURCE). Our measurement
of one Commons thunder recording (Bengaluru, consumer gear likely rolled off below ~100 Hz) shows energy peaking at
100-200 Hz, falling about 7-10 dB per octave above, with a 35 s envelope of several claps 3-8 s apart (MEASURED,
low-frequency end unreliable). Lag is 2.9 s per km (physics); the duration of rumble is the difference between the
nearest and farthest channel distances over c, so a 5 km long channel seen side-on gives about 15 s of rumble
(UNVERIFIED arithmetic, the standard Few-style geometric model).

**Thunder synthesis** (VERIFIED, Farnell Practical 17, read from the patch): a strike (noise with a decaying envelope
through two bandpasses, about 100-1300 Hz and half that), an "afterimage" (noise AM'd by 3 Hz noise, bandpassed at 333
Hz, 6 s decay, 200 ms delayed), a rumble (sample-and-hold noise, highpassed 100 Hz, 50 ms attack, 8 s decay), a
sub-boom (noise lowpassed at 80 Hz, highpassed 15 Hz, clipped, 2 s rise, 20 s fall, 1 s delayed), a distance stage
(cascaded lowpass whose cutoff falls with distance) and a "box of delays": 26 random-tap delay units up to 12 s,
band-limited at 1 kHz and panned, for terrain echo. The better physical approach for us, since we know the bolt's
geometry from `storms/03` (UNVERIFIED design): sum N-wave pulses from each channel segment with delay = distance / c,
amplitude by segment orientation (the 30 deg rule), each through the distance filter. That makes the thunder match
the drawn bolt.

**Rain.** No airborne dB(A) data for rain rates found. Underwater, small drops ring bubbles at 13-25 kHz (the famous 14
kHz peak), medium drops are quiet, very large drops are broadband impacts (SOURCE, NASA), which does not transfer to
rain on crops. Corona hiss in rain is covered in section 5. **Synthesis** (VERIFIED, Farnell Practical 15 and the
SuperCollider transcription): drops as short percussive pulses (about 0.5 ms) at Gaussian or Poisson-distributed
times; rain on leaves as parabolic pulses from Gaussian noise, highpassed at 500 Hz; impulse rain from thresholded
band-limited noise, the threshold setting density, highpassed at 2 kHz; rain on water as sine droplets with random
pitch and a short decay. For a canola field: dense impulse rain highpassed ~1-2 kHz plus a soft leaf-patter layer,
density from rain rate (UNVERIFIED mapping), and the wind voices still running underneath.

## 15. Night

What changes after dark (UNVERIFIED unless tagged): wind usually drops near the ground as the boundary layer
stabilizes, so the vegetation floor falls toward 20-25 dB(A); the inversion makes the highway, trains and any turbines
carry 5-15 dB farther (section 1); turbine swish deepens (section 6, VERIFIED mechanism); songbirds stop by about 6
deg below the horizon (the drawn birds already do, `birds/SYNTHESIS.md`) while field crickets start at dusk;
common nighthawks "peent" and boom over the prairie at dusk, coyotes chorus now and then, and a killdeer may call at
any hour (all UNVERIFIED; worth a small follow-up lane). Frogs only after rain (section 13). The night recipe is
therefore mostly propagation plus crickets plus a few rare events: the sound of distance itself.

## Open questions and holes (filed, not fixed)

1. **Wind in canola specifically:** no measurement of level or spectrum for canola, wheat or grass by wind speed. Next:
   the Boersma and Etienne IOA paper and the Bolin 2009 paper (both moved or paywalled; try the KTH thesis PDF), or
   our own: if Matt's road-trip video has usable audio of the fields, MEASURE it with the same script.
2. **Saskatchewan rural ambient day and night:** none found. Next: Saskatchewan or Alberta wind-farm environmental
   assessments (they always include baseline LA90 by wind speed) and NPS Grasslands-type park acoustic reports.
3. **K-3L chord, crossing-bell strike rate, horn blast durations in practice:** next: Nathan catalog, AREMA C&S manual
   section 3.2.60, a CN crossing video measured with the script.
4. **Combine, sprayer and tractor exterior levels at 7-15 m:** next: ISO 5131 summaries or EU outdoor-machinery
   (2000/14/EC) declarations.
5. **Bee flight sound level and canola-field hum level:** none found.
6. **Mindlin normal-form equations as text** and fitted gesture data for any prairie species: none found; the equations
   in this doc are from memory.
7. **Formula transcription risk:** the ISO 9613-1 absorption formula and the CNOSSOS rolling/propulsion formulas are
   from memory; both are cross-checked against tables we hold (the ISO row, the CNOSSOS coefficients), but the
   standard texts were not read.
8. **Recordings used for MEASURED rows are not from Saskatchewan** except the chorus frog. Next: Saskatchewan
   recordings from xeno-canto (downloads work at `xeno-canto.org/{id}/download`; the search pages sit behind a bot
   challenge we did not bypass) once someone has IDs.

## Sources

Outdoor acoustics
- FHWA, Highway Traffic Noise: Analysis and Abatement Guidance, ch. 2. https://www.fhwa.dot.gov/environMent/noise/regulations_and_guidance/polguide/polguide02.cfm (VERIFIED)
- SFU Handbook for Acoustic Ecology, Sound Propagation. https://www.sfu.ca/sonic-studio-webdav/handbook/Sound_Propagation.html (VERIFIED)
- J. O. Smith, Air Absorption, CCRMA PASP. https://ccrma.stanford.edu/~jos/pasp/Air_Absorption.html (VERIFIED)
- CadnaA documentation, Effect of Ground Absorption (ISO 9613-2 alternative method). https://doku.datakustik.com/CadnaA/en/Immissionspunkt-Effect-of-Ground-Absorption.html (VERIFIED)
- Arup Strutt help, Environmental ground attenuation. https://strutt.arup.com/help/Environmental_Noise/EnviroGroundAtten.htm (SOURCE)
- COMSOL blog, Why Sounds Travel Farther at Night. https://www.comsol.com/blogs/why-sounds-travel-farther-at-night (VERIFIED)
- Denali inversion study (JASA 2024), via EBSCO summary. https://www.ebsco.com/articles/history/c06f1ee8-5bb9-5b5d-94e7-6705bf02e670/ (SOURCE)
- Acta Acustica 2022 meteorological effects at 250 m. https://acta-acustica.edpsciences.org/articles/aacus/pdf/2022/01/aacus210007.pdf (SOURCE, 403 on fetch)
- NPS RM #47 ch. 3 and Great Basin report (natural ambient). https://www.nps.gov/subjects/sound/rm47-part-3_characterizing.htm , https://www.npshistory.com/publications/grba/sr-2026-438.html (SOURCE)

Wind, vegetation, aspen, wires
- Farnell, Designing Sound, MIT Press companion patches: wind (Practical 18), thunder (17), rain (15), cars (22), insects (27), birds (28), mammals (29). https://mitp-content-server.mit.edu/books/content/sectbyfn/books_pres_0/8375/designing_sound.zip/index.html and practicalNN.html (VERIFIED)
- Designing Sound in SuperCollider (Wikibooks), print version. https://en.wikibooks.org/wiki/Designing_Sound_in_SuperCollider/Print_version (VERIFIED)
- Boersma and Etienne, Characterization of the natural ambient sound environment, IOA. https://www.ioa.org.uk/system/files/proceedings/hf_boersma_rs_etienne_characterization_of_the_natural_ambient_sound_environment.pdf (SOURCE, 404)
- IOA, Noise emitted by deciduous trees blown by the wind. https://www.ioa.org.uk/system/files/publications/CM%20READING%20NOISE%20EMITTED%20BY%20DECIDUOUS%20TREES%20BLOWN%20BY%20THE%20WIND.pdf (SOURCE, 404)
- Bolin, Prediction Method for Wind-Induced Vegetation Noise, Acta Acustica 2009. https://www.ingentaconnect.com/contentone/dav/aaua/2009/00000095/00000004/art00003 (SOURCE)
- PMC5234829 (leaf flutter energy harvesting; aspen 3-5 Hz citing Roden and Pearcy 1993). https://pmc.ncbi.nlm.nih.gov/articles/PMC5234829 (VERIFIED)
- PMC425873 (1981 aspen leaf quaking and gas exchange). https://pmc.ncbi.nlm.nih.gov/articles/PMC425873 (SOURCE)
- Acoustic Atlas aspen recordings. https://acousticatlas.org/item.php?id=3139 (SOURCE)
- Wikipedia, Aeolian sound. https://en.wikipedia.org/wiki/Aeolian_sound (VERIFIED)
- Harvard Science Demonstrations, Vortex shedding in air; Benard on Strouhal (arXiv 1712.07039). https://sciencedemonstrations.fas.harvard.edu/presentations/vortex-shedding-air (SOURCE)
- Selfridge, Moffat, Reiss, Avital, Real-time physical model of an Aeolian harp, IOA. https://www.ioa.org.uk/system/files/publications/R%20SELFRIDGE%20DJ%20MOFFAT%20JD%20REISS%20EJ%20AVITAL%20REAL-TIME%20PHYSICAL%20MODEL%20OF%20AN%20AEOLIAN%20HARP.pdf (SOURCE)

Power lines, turbines
- PG&E Delta Distribution Planning Area PEA, ch. 16 Corona. https://ia.cpuc.ca.gov/Environment/info/aspen/deltasub/pea/16_corona_and_induced_currents.pdf (VERIFIED, pdftotext)
- SaskPower transmission voltages (Wikipedia and training manual, via search). https://en.wikipedia.org/wiki/SaskPower (SOURCE)
- Transformer hum: Siemens Simcenter blog; electrical-engineering-portal substation noise; ABB. https://blogs.sw.siemens.com/simcenter/why-are-power-transformers-so-noisy/ (SOURCE)
- Health Canada, Wind Turbine Noise and Health Study: Summary of Results. https://www.canada.ca/en/health-canada/services/environmental-workplace-health/noise/wind-turbine-noise/wind-turbine-noise-health-study-summary-results.html (VERIFIED)
- N. Stone, A Synthesis of Approaches for Wind Turbine Amplitude Modulation Data Analysis, U. Minnesota 2016. https://conservancy.umn.edu/server/api/core/bitstreams/ffed4963-5288-4f22-b448-d6b67f0ff27b/content (VERIFIED, pdftotext)
- Dunbabin, An investigation of blade swish from wind turbines, IOA; van den Berg, Why is wind turbine noise noisier; Yelland, fundamentals of AM. https://www.ioa.org.uk/system/files/proceedings/p_dunbabin_an_investigation_of_blade_swish_from_wind_turbines.pdf (SOURCE, 404)
- Vestas V90-2.0 MW product page and general specification. https://vestas.com/en/pages/backup-2-mw-platform/V90-2-0-MW (SOURCE)
- Saskatchewan wind farms near Hwy 1 (CKOM, Producer, saskatchewan.ca, SaskPower maps). https://saskpower.com/-/media/saskpower/our-power-future/map-centennialwindfacility.pdf (SOURCE)

Traffic
- CNOSSOS-EU annex, Appendix F Table F-1 (Council doc 5159/15 ADD 3). https://www.parlament.gv.at/dokument/XXV/EU/52347/imfname_10522800.pdf (VERIFIED, pdftotext)
- TrafficSoundSim (PMC11446978). https://pmc.ncbi.nlm.nih.gov/articles/PMC11446978 (VERIFIED)
- Y. Fu, Auralisation of Traffic Flow, York PhD 2021. https://etheses.whiterose.ac.uk/28802/ (VERIFIED abstract)
- Umweltbundesamt report on road vehicle noise limits. https://www.umweltbundesamt.de/system/files/medien/publikation/long/3092.pdf (SOURCE)
- FORCE Technology, Has car noise changed over time. https://forcetechnology.com/en/insights/articles/has-car-noise-changed-over-time (VERIFIED, no levels in text)
- National Academies, pass-by contours chapter. https://nap.nationalacademies.org/read/24703/chapter/10 (SOURCE)
- Wikipedia, Compression release engine brake. https://en.wikipedia.org/wiki/Compression_release_engine_brake (VERIFIED)
- Jacobs noise brochure and BBN/SAE notes via Vermont legislature filing. https://legislature.vermont.gov/Documents/2026/Workgroups/Senate%20Transportation/Bills/S.66/Public%20Comment/S.66~Mark%20Bevis~Jacob's%20Noise%20Brochure~2-27-2025.pdf (SOURCE)

Rail
- Transport Canada, CROR Signals - General (rules 13 and 14). https://tc.canada.ca/en/rail-transportation/rules/canadian-rail-operating-rules/signals-general (VERIFIED)
- Transport Canada, Grade Crossings Handbook, warning system design. https://tc.canada.ca/en/rail-transportation/grade-crossings/grade-crossings-handbook/part-warning-system-design (VERIFIED)
- Wikipedia, Nathan Manufacturing. https://en.wikipedia.org/wiki/Nathan_Manufacturing (VERIFIED)
- Wikipedia, Train horn. https://en.wikipedia.org/wiki/Train_horn (VERIFIED)
- K3H chord: Locomotive Wiki (fandom), soundtraxx airhorn history, Trains forum. https://soundtraxx.com/reference/locomotive-airhorn-history/ (SOURCE)
- Hemsworth, Prediction of noise from trains, IOA. https://www.ioa.org.uk/system/files/publications/B%20HEMSWORTH%20PREDICTION%20OF%20NOISE%20FROM%20TRAINS.pdf (SOURCE)
- FRA, An Assessment of Railroad Locomotive Noise, 1976. https://railroads.dot.gov/sites/fra.dot.gov/files/fra_net/15033/DOT-FRA-ORD-76-142-1976-An%20Assessment%20of%20Railroad%20Locomotive%20Noise.pdf (SOURCE)

Animals
- B. Land, bird song synthesizer, Cornell ECE. https://people.ece.cornell.edu/land/PROJECTS/Bird_Song_synth/bird_synth.html (VERIFIED)
- Amador et al., syrinx model and song premotor neurons (PMC3878432). https://pmc.ncbi.nlm.nih.gov/articles/PMC3878432 (VERIFIED)
- Arneodo et al. 2012, real-time vocal prosthesis (PMC3263773). https://pmc.ncbi.nlm.nih.gov/articles/PMC3263773 (VERIFIED)
- Sitt et al., physiologically driven avian vocal synthesizer. https://core.ac.uk/download/276286948.pdf (SOURCE, 403)
- Assaneo and Trevisan 2013, two-mass vocal fold model (arXiv 1312.2950; human, not bird). https://arxiv.org/pdf/1312.2950v1 (VERIFIED, not used for numbers)
- Birdfact, Western Meadowlark. https://www.birdfact.com/birds/western-meadowlark (SOURCE)
- Audubon field guides: Western Meadowlark, Sprague's Pipit, Vesper Sparrow, Horned Lark, Yellow-headed Blackbird. https://www.audubon.org/field-guide/bird/yellow-headed-blackbird (VERIFIED for yellow-headed; others SOURCE)
- Robbins 1998, Sprague's Pipit song, Wilson Bulletin 110(3). https://sora.unm.edu/sites/default/files/journals/wilson/v110n03/p0435-p0438.pdf (SOURCE, redirects)
- Brenowitz 1982, red-winged blackbird song transmission (Springer). https://link.springer.com/article/10.1007/BF00296393 (SOURCE)
- Kroodsma and Wilson Bulletin vesper sparrow song papers. https://sora.unm.edu/sites/default/files/journals/wilson/v084n02/p0173-p0178.pdf (SOURCE)
- Vesper sparrow song rate and pairing, Wilson Journal of Ornithology. https://www.tandfonline.com/doi/ref/10.1676/20-00068 (SOURCE)
- LeConte's sparrow song timing. https://www.rarebirdalert.co.uk/v2/Content/LeContes_Sparrow_sings_most_before_sunrise_and_least_after_it.aspx (SOURCE)
- Frontiers in Veterinary Science 2025, cattle vocalization. https://frontiersin.org/journals/veterinary-science/articles/10.3389/fvets.2025.1549100/full (VERIFIED)
- Wikipedia, Dolbear's law. https://en.wikipedia.org/wiki/Dolbear%27s_law (VERIFIED)
- Field cricket temperature coupling (JEB; PMC3720581). https://cob.silverchair.com/jeb/article/114/1/17/4546/Temperature-Coupling-and-Trade-Off-Phenomena-in (SOURCE)
- Honey bee wingbeat: UCANR Bug Squad; bee-monitoring and species patents. https://ucanr.edu/blog/bug-squad/article/and-bee-beat-goes (SOURCE)
- Cicada Mania, the one cicada that lives in Saskatchewan. https://cicadamania.com/cicadas/the-one-cicada-that-lives-in-saskatchewan-canada (VERIFIED)
- Grasshopper crepitation (Arphia 1969; ZooKeys 2024). https://groups.csail.mit.edu/mac/projects/psyche/76/76-280.html (SOURCE)
- Wikipedia, Boreal chorus frog; Wood frog. https://en.wikipedia.org/wiki/Boreal_chorus_frog , https://en.wikipedia.org/wiki/Wood_frog (VERIFIED)
- Canadian Wildlife Federation, chorus frogs. https://www.hww.ca/wildlife/fish-amphibians-reptiles/chorus-frogs (SOURCE)

Thunder and rain
- Wikibooks, Engineering Acoustics/Thunder acoustics. https://en.wikibooks.org/wiki/Engineering_Acoustics/Thunder_acoustics (VERIFIED)
- Thunder rumble 63 Hz and clap durations (Colombo archive; NMT thesis). https://archive.cmb.ac.lk/items/2d490745-be2f-49f6-8521-ae3dcefa1628 (SOURCE)
- NASA Earth Observatory, How do raindrops make sound underwater. https://earthobservatory.nasa.gov/features/Rain/rain_2.php (SOURCE)

Recordings analyzed (MEASURED rows; CC licensed, analysis only, not stored in the repo)
- Wikimedia Commons: Sturnella neglecta XC550994 and XC254455; Agelaius phoeniceus XC177729 and XC75495; Pooecetes
  gramineus XC102960; Eremophila alpestris 964066.wav; Charadrius vociferus XC62728; Anas platyrhynchos XC112828;
  263673 ylearkisto honey bee swarm (Finland, CC BY 3.0); Thunder.wav (Bengaluru, CC BY-SA 4.0).
  https://commons.wikimedia.org/wiki/File:Sturnella_neglecta_-_Western_Meadowlark_XC254455.mp3 (pattern for all)
- xeno-canto: XC373365 Sprague's pipit; XC445575 boreal chorus frog (Wollaston Lake, SK); XC893146 wood frog.
  https://xeno-canto.org/373365
