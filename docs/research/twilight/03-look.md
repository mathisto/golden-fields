# Twilight look: what dusk on the prairie reads like, and how to grade it

Scope: sun elevation 0 to -12 deg, flat open land (Saskatchewan: canola, wheat, shelterbelts, turbines, elevators, Highway 1).
Goal: get the LOOK right, with checkable targets for screenshots.

Tags: VERIFIED = read on a page fetched this session, or derived by us from geometry. SOURCE = standard, widely quoted
(reference given, not re-fetched today). UNVERIFIED = our recollection or estimate; treat as a starting value to tune
against Matt's reference photos, not as a fact. All hex values are ESTIMATES unless stated.

## Sources

- Earth's shadow and Belt of Venus (Les Cowley, atoptics): https://www.atoptics.co.uk/atoptics/earshad.htm (fetched; qualitative only, no angles)
- Twilight definitions (civil 0-6, nautical 6-12, astronomical 12-18): https://en.wikipedia.org/wiki/Twilight (fetched; no lux values on the page)
- Twilight sky color, ozone (Chappuis) blue: https://www.atoptics.co.uk/atoptics/twilight.htm; Hulburt 1953 (not fetched)
- Blue hour: https://en.wikipedia.org/wiki/Blue_hour
- Day for night: https://en.wikipedia.org/wiki/Day_for_night
- Noctilucent clouds: https://www.atoptics.co.uk/atoptics/noctilu.htm
- Game dusk (not fetched, from memory of public talks and breakdowns): Rockstar RDR2 sky/cloud talks, Sucker Punch
  Ghost of Tsushima GDC talks, Playground Games Forza Horizon posts.

## 1. What dusk looks like by phase (flat land, clear to partly cloudy)

Common to all phases: the prairie horizon is a long unbroken line, so the sky gradient is most of the picture and the
land is a dark band below it. Stops are relative to the sky at the horizon in the same direction.

### Sun 0 (sunset)
- Sun side: bright orange-yellow core (hue about 30-40 deg), washing to salmon, then pale blue overhead. [SOURCE]
- Antisolar side: bright but desaturated blue-gray, with a faint pink band low (Belt of Venus starting). [SOURCE]
- Land: still directly lit, warm, long shadows. Within 1-2 stops of the sun-side sky. Not yet a silhouette. [UNVERIFIED]
- Ground illuminance about 400 lux. [SOURCE, order of magnitude]
- Lights: no effect; yard lights and beacons are dots.

### Sun -2 (end of golden)
- Sun-side horizon band is the brightest thing: orange to coral, narrowing; yellow-green at its lowest edge in clean air. [UNVERIFIED]
- Earth shadow appears as a blue-gray wedge on the antisolar horizon with the pink Belt just above it. [VERIFIED qualitatively: atoptics says the shadow rises from the horizon as the sun sinks]
- Land is lit only by sky: about 3 stops below the sun-side sky, 1.5-2 below the antisolar horizon. [UNVERIFIED]
- Lights: red tower beacons start to be noticed because they are saturated, not bright.

### Sun -4 (mid civil, "golden to blue")
- Blue hour proper. Zenith deep saturated blue; sun-side horizon holds a narrow warm band (orange, pale yellow, then teal) a few degrees tall. [UNVERIFIED]
- Earth shadow is a clear blue-gray band; its top edge sits a few degrees up, with the pink Belt above. Rough rule we adopt: shadow top elevation is about the sun depression in degrees. [UNVERIFIED]
- Land is 2-3 stops below the horizon sky. Silhouettes of belts, elevators and turbine towers form on the sun side. Canola yellow goes olive-ocher, wheat goes tan-gray. [UNVERIFIED]
- Lights: yard lights and headlights are clearly visible with halos but do not yet light the ground.

### Sun -6 (end of civil)
- About 3-4 lux. [SOURCE, commonly quoted ~3.4 lux]
- Sun-side glow is a thin dull peach band; the rest is a smooth gradient from pale teal at the horizon to dark navy at the zenith. Horizon still sharp; brightest stars and planets show. [SOURCE: Wikipedia Twilight, civil definition]
- Land 3-4 stops below horizon sky. Field color largely gone (Purkinje shift: blues and greens read relatively brighter than reds). Silhouettes firm. [UNVERIFIED]
- Lights: artificial lights dominate local contrast. Yard lights make visible pools; road traffic reads as white and red points; headlights throw cones on the road.
- Earth shadow top edge blurs, Belt fades. [SOURCE: atoptics, qualitative]

### Sun -9
- Well under 1 lux (order 0.1). [UNVERIFIED]
- Sky: dark blue zenith, dim teal-gray glow low on the sun side with a trace of warmth. Nearly monochrome. Horizon hard to separate from land away from the glow. [SOURCE: nautical twilight, horizon hard to see]
- Land 4-5 stops below the glow, nearly black; only large value differences survive (gravel road lighter than field). Belts are solid black.
- Lights fully dominate: yard-light halos, red turbine beacons (flashing roughly 20-30 per minute, synchronized across a farm). [UNVERIFIED exact Canadian marking spec]

### Sun -12 (end of nautical)
- Order 0.01 lux. [UNVERIFIED]
- Faint dark blue-green glow low on the sun side, many stars. Land and sky merge except at the glow edge. Color nearly absent: blue-gray at very low value. [SOURCE: horizon indistinct, stars visible]
- Only lights and the glow edge give shape. It reads as night but with a navy sky, not black.

### Event timeline (all thresholds UNVERIFIED, consistent with civil/nautical definitions)
| Event | Sun depression |
|---|---|
| Land leaves direct light, ground goes cool | 0 to -1 |
| Silhouettes of belts and towers firm | -3 to -4 |
| Ground color mostly gone | -5 to -7 |
| Lights dominate local contrast | -5 to -8 |
| Horizon fades on the antisolar side | -9 to -12 |

## 2. Colors (ESTIMATES; sRGB hex)

Why blue: sunlight no longer reaches the low air; the zenith is lit by scattered light that has passed through the ozone
layer, which absorbs orange and red (Chappuis band) and leaves a deep blue. [SOURCE: Hulburt 1953; atoptics]

| Element | -2 | -4 | -6 | -9 | -12 |
|---|---|---|---|---|---|
| Sun-side horizon glow | #f0a070 | #d89070 | #a07890 | #405870 | #202c3c |
| Sun side, 15 deg up | #7090b8 | #4a6c9c | #324c78 | #1c2c4c | #101828 |
| Zenith | #3a5a90 | #243c70 | #162850 | #0c1630 | #070c1c |
| Antisolar horizon | #7088a8 | #50688c | #34486c | #1e2c48 | #101a2c |
| Belt of Venus (pink) | #d8a0a8 | #b88898 | #8c7088 | faint | gone |
| Earth shadow band | #506890 | #384e78 | #26385c | #18243c | merges |
| Ground, sun side (fields) | #5a5030 | #3c3a30 | #242830 | #12161c | #0a0d12 |
| Ground, antisolar side | #3c4030 | #282c2c | #181c24 | #0c1016 | #07090d |

Notes:
- Shadow band hue about 220-240 deg, desaturated. Belt hue about 340-0 deg (pink to salmon), low saturation, centered
  roughly 10-20 deg above the antisolar horizon around -3 to -4. Atoptics gives no angles. [UNVERIFIED]
- Green and yellow crops lose saturation first under cold sky light; canola looks pale cream-gray by -6. [UNVERIFIED]
- A green-teal band between orange and blue appears in very clean air. [SOURCE: common observation]

## 3. How cinematography and games make dusk and night read

### Film: day for night [SOURCE: Wikipedia "Day for night"; ASC articles]
- Shoot day exteriors, underexpose about 1.5-2.5 stops, preferably backlit or overcast, avoid or grade the sky; grade cool
  (blue shift, about 3200 K balance on a daylight scene) and reduce saturation.
- Keep a few highlights: practicals, specular glints, bright sky, cloud edges. Crush shadows but lift blacks slightly toward blue, never pure black.
- Night reads from relative values: small warm bright areas in a cool dark surround. Warm-versus-cool contrast does more than absolute darkness.

### Blue hour photography [SOURCE: general practice]
- Exposing for the sky puts land 2-4 stops under. Photographers bracket and blend; our renderer should keep the wide ratio and not auto-expose the land back up.
- White balance 3500-4500 K deepens the blue sky while warm lights stay orange.

### Games [UNVERIFIED in detail]
- Red Dead Redemption 2: warm sun side, strong blue ambient; night has blue moon ambient, blue-tinted fog, and warm campfire/lamp islands. Sky stays navy.
- Ghost of Tsushima: heavy grade, blue-violet shadows, warm rim along the horizon, grass picks up sky color.
- Forza Horizon: thin bright orange horizon, blue-purple sky, headlights as the dominant local light, roads mid-value from sky reflection.
- Pattern: ambient blue and mid-low (never zero), a horizon-to-zenith gradient always, warm local lights with bloom, distance desaturated.

### What makes it read as night without going black (checklist)
1. Sky never below about 8-12 per channel at -12; still a blue gradient.
2. A bright horizon band persists on the sun side.
3. Ground-to-sky contrast 3-5 stops, not 8+.
4. Cool ambient on surfaces, warm point lights with falloff.
5. Slight overall desaturation; the remaining saturation lives in lights and the horizon.
6. Bloom and halos on lights; haze around yard lights.

## 4. Clouds after sunset

Geometry (derived by us, VERIFIED as geometry): a cloud directly overhead at height h enters Earth's shadow when
cos(delta) = R/(R+h), so delta is about sqrt(2h/R), R = 6371 km.

| Layer height h | delta overhead |
|---|---|
| 1 km (low stratocumulus) | 1.0 deg |
| 2 km (cumulus deck) | 1.4 deg |
| 5 km (altocumulus) | 2.3 deg |
| 8 km (low cirrus) | 2.9 deg |
| 12 km (high cirrus) | 3.5 deg |
| 80 km (noctilucent) | 9.0 deg |

Clouds toward the sun at ground distance d stay lit longer by about d/R radians (0.9 deg per 100 km); clouds away from the sun go dark earlier.

Practical meaning:
- A 2 km cumulus deck overhead goes dark at about -1.5 deg; toward the sunset at 200 km it is lit to about -3. [derived]
- High cirrus keeps an underlit pink/orange overhead to about -3.5, and toward the sunset horizon (300 km) to about -6. [derived]
- Order of events: low cloud darkens first, then mid, then cirrus. The lit region shrinks toward the sun-side horizon as the shadow rises. [VERIFIED qualitatively via atoptics]
- Clouds lit from below by the horizon glow keep warm pink/orange lower edges; shadowed ones go gray-blue; against a still-bright sun-side horizon they become silhouettes. Thin clouds in shadow can look lighter than the dark zenith from scattered skyglow. [UNVERIFIED]
- Refraction and scattering-layer thickness extend these by a fraction of a degree. [UNVERIFIED]

## 5. Targets for us (checkable in screenshots)

1. At 0 the land is within 2 stops of the sun-side horizon sky and carries visible warm light. [UNVERIFIED]
2. Land median is 2-3 stops below the horizon sky at -4, 3-4 at -6, 4-5 at -9. [UNVERIFIED]
3. At -4 and -6 the sun-side horizon band is the brightest region, warm (hue 10-45 deg), under about 15 deg tall. [UNVERIFIED]
4. Zenith is saturated blue from -2 to -6, going dark navy but not below about 8/255 per channel at -12. [UNVERIFIED numbers]
5. Antisolar: blue-gray shadow band with top edge about equal to the sun depression (about 4 deg at -4), pink Belt above it, strongest -3 to -5, centered 10-20 deg up, nearly gone by -9. [UNVERIFIED angles; existence VERIFIED]
6. Belts, elevators, turbine towers are firm silhouettes against the glow from -4; field saturation roughly halves between -2 and -6. [UNVERIFIED]
7. Overhead 2 km cumulus goes shadow-gray near -1.5; cirrus keeps warm underlit pink to -3.5 overhead and to -5 or -6 toward the sunset. [derived]
8. Red tower beacons visible by -3 to -4, yard-light pools on the ground by -6, lights are the brightest non-glow pixels by -9; beacons flash about 20-30 times per minute. [UNVERIFIED]
9. At -12 the frame is not black: sky 8-30 per channel, ground within a few levels of black away from lights, visible horizon on the glow side. [UNVERIFIED]
10. Overall grade cool (about 4000 K feel), saturation reduced, highlights (glow, lights) kept; mean image hue 210-240 deg from -4 to -12. [UNVERIFIED]

## Next steps

- Compare these estimates with the measured colors in reference/README.md (reference/drive/ was not touched).
- Treat every UNVERIFIED line as a tunable; replace with calibrated prairie blue-hour references when found.
