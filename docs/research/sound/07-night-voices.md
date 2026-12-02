# Sound 07: night voices, the common nighthawk and the coyote chorus (2026-12-02)

Spec cards for the two voices a Highway 1 listener hears after sunset in July, in the form of `06-biological-sources.md`
Part B. They plug into the same kit (K1 harmonic sweep, K2 pulse buzz, K3 click, K4 voiced, K6 wing tone) and the same
record layout (kind 5 `voice`, 14-field records). Sun elevations are 06's Part C for 50.4 N on 15 July (sunset 21:06,
civil dusk 21:50 at -6, nautical dusk 22:50 at -12, nautical dawn 03:20, civil dawn 04:20, sunrise 05:04; minimum -17.9
near 01:05).

Source tags:
- **MEASURED**: our own spectrogram, ridge-track, envelope-modulation or energy-fraction analysis of a downloaded
  recording (analysis only; nothing stored in the repo). IDs are in the tables below.
- **VERIFIED**: read in a primary source we opened (paper, thesis PDF text, abstract page, recording metadata).
- **SOURCE**: a reputable secondary page we opened (Wikipedia, Audubon, Bent's Life Histories).
- **SNIPPET**: seen only in a search snippet; the page refused us or was not read.
- **UNVERIFIED**: our design guess or arithmetic.

## Bottom line

1. **Nighthawk peent**: a buzzy 0.2-0.3 s call, 90% of its energy in 3.4-5.1 kHz (centroid ~4.3 kHz), made of a
   ~225 per second pulse train (MEASURED, 8 recordings), repeated every ~1.8-2.7 s while a bird is on the wing. One K2
   pulse buzz with a moving bandpass; no new generator.
2. **Nighthawk boom**: a 0.4-0.65 s low "vroom", a 300-500 Hz tone pulsed at ~115 per second with overtones at ~2x,
   3x, 4x (to ~2 kHz), at the bottom of a steep dive (MEASURED, 3 recordings; the 0.4-1.0 kHz band is VERIFIED in the
   literature). One K6 wing tone. It is rarer than the peent (about 1 boom per 12 peents in an unattended recording) and
   it is the sound that tells a listener that a male is displaying.
3. **Coyote howl**: F0 starts 370-450 Hz, jumps in ~0.2 s to 670-1140 Hz, peaks at 820-1330 Hz, ends 360-1020 Hz;
   1.1-1.7 s in captive animals at 1 m (VERIFIED, Mitchell 2004, Table 8), 2.5-3.5 s in wild recordings (MEASURED).
   A **yip** is a 0.15-0.4 s bark-like arc, 600-1500 Hz, in trains of ~7-9 per second.
4. **Levels are the weak numbers again.** Coyote howl 93 dB (VERIFIED value, reference unstated). Nighthawk peent and
   boom levels are UNVERIFIED (no calibrated source found; hole 1).
5. **Both are July sounds.** Nighthawks are on territory and displaying through July at 50-55 N (boom peak 24 June to
   14 July, VERIFIED, Hannah et al. 2022); coyotes are in the pup-rearing season (16 May to 15 Sept) with fewer
   spontaneous howls than in winter. Both are rare, hashed events, not beds.

## What we measured, and from what

IDs are xeno-canto (XC) numbers (metadata is the recording's ID3 comment, VERIFIED) or Montana State Acoustic Atlas
(aa) numbers (page text, VERIFIED). Same method as 06: `ffmpeg` to 44.1 kHz mono, STFT 2048-8192 with hop 256-512,
spectrograms read by eye, Hilbert-envelope modulation spectra, ridge tracking. All recordings are from outside
Saskatchewan (Plains states, Rockies, BC, California).

| Voice | Recording | Where, when, type | Used for |
| --- | --- | --- | --- |
| Peent | XC14400, XC55550 | Montezuma Co. CO 2007-07-12 20:45, flight call; Crawford Co. MI 2010-06-14 05:50, call | duration, band, 225 Hz pulses |
| Peent | XC566622 | Richmond BC 2020-06-02 21:30, "boom display and peent call by adult male" | peent run, gaps |
| Peent | XC568582, XC974789, XC370484, XC582239, XC366575 | Pittsburgh 2020-06-14 08:50 (4 min); Grant Co. WA 2023-06-22 18:14 (unattended, 5:38); Konza KS 2017-05-12 05:30; Quilcene WA 2020-07-05 20:32; Kittitas Co. WA 2015-06-27 21:30 | durations (n=5-60 each), gaps, peak contour |
| Boom | XC684354 | Merkel TX 2021-07-19 20:00, peent and boom "right overhead", amplified | boom contour, 115 Hz pulsing |
| Boom | XC658079, XC974789 | Cape Lookout NC 2019-06-23 08:00; Grant Co. WA (distant, clean) | boom duration, ridge, overtones, boom:peent count |
| Coyote | aa0002192 | Blacktail Ponds, Yellowstone, 88 s (CC BY-NC 4.0) | lone howls, chorus structure, yip rate |
| Coyote | aa0000540, aa0000797, aa0001814, aa0002164 | Ouray NWR UT 03:00 spring (Colver; analyzed only, not stored); Mojave 04:40 (NPS); Grand Teton 2005-12-16 (NPS); Malibu CA, distant yips (Urban Coyote Project) | howl contours, yip arcs, chorus density |

## Card N1. Common nighthawk, "peent" flight call

World hook: an unseen or drawn bird over fields, towns and gravel (town edges, flat roofs, street lights and
campfires draw them after dark: Bent, VERIFIED). One emitter per displaying male, moving on a loop at 30-70 m AGL.

| Item | Value | Tag |
| --- | --- | --- |
| Duration | 0.20-0.33 s; per-recording medians 0.20 (Pittsburgh), 0.25, 0.28, 0.31 (Michigan dawn); "short (~0.3 s)" | MEASURED (n = 5-60 per recording); VERIFIED (Knight et al. 2022) |
| Band | 90% of the energy in 3.4-5.1 kHz (10/50/90% energy points 3.4 / 4.3 / 5.0 kHz); 95-99% inside 2.5-5.5 kHz; under 2 kHz below 1%; the "2-5 kHz" and "3-5 kHz" in the papers agree | MEASURED (5 calls); VERIFIED (Knight et al. 2022: 2-5 kHz; Hannah et al. 2022: 3-5 kHz) |
| Contour | a ~5 ms broadband onset click, a rise from ~3.0-4.3 to 4.4-4.9 kHz in the first 40-60 ms, then a fall to 3.4-3.9 kHz by the end (starts 4.1-4.8, ends 3.3-3.9, per-call medians) | MEASURED (peak-track, 8 recordings) |
| Fine structure | a pulse (comb) train: Hilbert-envelope modulation peak 225-233 Hz (213 in one call); the spectrum shows a comb at that spacing: a buzz, not a whistle; the "nasal" quality | MEASURED (5 calls) |
| Gaps | within a flight run: median 1.8-2.7 s per recording (n of gaps 37-52), p10 1.5-1.9 s, p90 3.3-5.9 s; slow dawn call 3.2-4.1 s; runs often break for 10-60 s | MEASURED (XC568582, 974789, 370484, 566622, 14400, 55550) |
| Voice type | a nasal "peent" / "beernt"; a rival-chasing "yap-yap-yap" and a copulation croak exist but are not specced | SOURCE (Bent; Wikipedia) |
| Carry | a recognizer finds peents at over 500 m on a recorder; recall 0.6 for 5 min recordings | VERIFIED (Hannah et al. 2022) |

Level: **86 dB SPL at 1 m** (UNVERIFIED: "loud, sharp" call of a 25 cm bird, set between the meadowlark at 86 and the
killdeer at 92 in 06; no calibrated measurement found, hole 1).
Range to 35 dB SPL: 4 kHz absorption ~30 dB/km (06's L4 row: 25 dB/km at 3.5 kHz, 83 at 8 kHz, so ~30 at 4.2). Solve
86 - 20 log10(r) - 0.030 r = 35: r = 180 m gives 86 - 45.1 - 5.4 = 35.5, so **~185 m**. On a calm night with the 24.5 dB(A)
floor of M10 it is audible to ~300-350 m (r = 330: 86 - 50.4 - 9.9 = 25.7 at the 25 dB mark).
Schedule: see "Activity by sun elevation" below. Per bird, a run of peents is a shifted-exponential gap:
gap = 1.5 s + Exp(mean 0.8 s) (median 2.1, p10 1.6, p90 3.3); a run is 10-40 calls, then a 10-60 s gap. A foraging bird
(non-displaying) peents less: scale the call rate by 0.5.
Recipe (K2 plus K3): K2 pulse buzz, R = 225/s (+-5% per bird, 213-233), raised-cosine pulse duty 0.4, through one
bandpass with a moving centre fc(t): 3.4 kHz at t = 0 rising to 4.7 kHz at 45 ms, then falling 4.7 -> 3.7 kHz to the end
(log curve), Q 2.5 (-3 dB width ~1.7 kHz); duration 0.25 s +-15%; envelope attack 10 ms, release 40 ms; a K3 click
(fc 4.5 kHz, Q 0.7, tau 4 ms, -10 dB) at t = 0; broadband plume share 3% (5.5-9 kHz, -17 dB). Per-call +-3% on fc,
+-1.5 dB level.
Offline check: solo, at 1 m, 60 s: duration 0.18-0.33 s; 90% of the energy inside 3.2-5.3 kHz; envelope modulation
peak in 2.5-5.5 kHz at 225 +-25 Hz; gap median 1.8-2.6 s with p10 above 1.4 s; peak track falling >= 0.5 kHz from the
first 60 ms to the end.

## Card N2. Common nighthawk, wing "boom"

World hook: the male's display dive. The emitter is a bird that drops from a loop altitude to a few meters above the
ground or the female and pulls up; the boom is made by the wings, not the voice.

| Item | Value | Tag |
| --- | --- | --- |
| Mechanism | air through the primaries as the wings are flexed downward at the bottom of a steep dive; a smaller preliminary vibrating sound; intensity roughly proportional to speed; "wings bent downward near the end of the dive" | VERIFIED (Knight et al. 2022; Bent, quoting Miller) |
| Duration | 0.40-0.65 s: 0.65 s (XC684354, onset 0.54-1.19 s), ~0.45 s (XC658079), 0.55 s (XC974789, abrupt onset, flat end) | MEASURED (3 booms) |
| Band | a ridge (two close lines) at 300-520 Hz, the strongest part; the literature gives 0.4-1.0 kHz and 0-1 kHz | MEASURED; VERIFIED (Hannah et al. 2022; Knight et al. 2022) |
| Contour | XC684354: ridge 467 -> 355 -> 341 Hz (a ~25% fall); XC658079: 352 -> 348 Hz flat; XC974789 flat at ~320-500 | MEASURED |
| Fine structure | envelope modulation 113-116 Hz (two booms); a comb of overtones every ~100-115 Hz from 600 Hz to ~1.6 kHz at -25 to -35 dB; clean harmonic lines near 950, 1450 and 2000 Hz in the distant XC974789 boom | MEASURED |
| Description | "muffled wr-r, r, r, r, r-oonk", "guttural woof", "a tense cord set in vibration by a sudden gust of wind", "more of a whoosh" | SOURCE (Bent); SNIPPET (Audubon quote) |
| Level relative to peent | in XC684354 the boom (broadband RMS) is 6 dB below the peent 0.2 s earlier; autogain "amplified", distances unknown | MEASURED (one clip) |
| Dive geometry | steep plunge ending "within a few yards" of the female with an abrupt upward turn; starts "from a height of a hundred feet or more" (Britannica) or slightly above the treetops (Cornell-sourced iNaturalist guide); "to within 1 m of the ground" (Academy page) | VERIFIED (Bent); SNIPPET (the others; all three pages refused us) |

Level: **88 dB SPL at 1 m, peak-RMS of the 0.5 s tone** (UNVERIFIED; the one-clip -6 dB rule would give 80, but a bird
passing within a few meters is louder than the peent flown at 20-50 m; hole 1).
Range to 35 dB SPL: absorption at 400-1000 Hz ~2-4 dB/km (UNVERIFIED, ISO 9613 order of magnitude), take 0.003 dB/m:
88 - 20 log10(r) - 0.003 r = 35. r = 400: 88 - 52.0 - 1.2 = 34.8, so **~400 m**. Heard "at long range" because of the low
frequency (VERIFIED, Knight et al. 2022).
Schedule: one boom per dive. In an unattended 5.6 min recording (XC974789, evening, one or more birds), 5 booms and
60 peents: gaps 49, 25, 43, 35 s, so **a dive every 25-50 s per active male** (gap = 25 s + Exp(mean 12 s)), ~1 boom per
12 peents (MEASURED, one clip; boom timing alone is not in the literature). Active displays last 5-15 min, then a
10-40 min rest (UNVERIFIED). Booming is more likely near the nest, in a booming area of ~25 acres (10 ha), foraging
ranges over 40 sq mi (VERIFIED, Audubon on Knight et al. 2022). The boom travels with the bird: place the dive start
35-60 m AGL on the loop, the bottom 3-5 m AGL, descent 1.5-2.5 s at ~20-25 m/s (UNVERIFIED), emit at the bottom with the
upward velocity; the mixer's Doppler gives +-6%, and the measured fall is 0-25%, so add up to 10% intrinsic fall.
Recipe (K6 plus K3): K6 wing tone with a harmonic stack at f0 = 420 Hz falling to 360 Hz over the boom (random 0-15%
fall per boom), partial gains [1.0, 0.25, 0.18, 0.1] at 1x, 2x, 3x, 4x (the 950/1450/2000 Hz lines), lowpass 2.2 kHz,
amplitude modulation at 115 Hz (+-8%), depth 0.5, a 40 Hz pitch wander; duration 0.5 s (0.4-0.65); attack 15 ms,
release 60 ms; a 60 ms K3 noise swell before the onset (fc 800 Hz, Q 0.5, -18 dB) for the "preliminary vibrating sound".
Offline check: duration 0.40-0.65 s; ridge peak 300-520 Hz holding >= 60% of the 100 Hz-3 kHz energy; envelope
modulation (250-700 Hz band) 100-130 Hz; overtone energy between 0.9 and 2.2 kHz 12-30 dB below the ridge; over a 5 min
render of one male, booms:peents about 1:10 to 1:14 and dive gaps 25-60 s.

### Activity by sun elevation, and July status (nighthawk)

| Item | Value | Tag |
| --- | --- | --- |
| Where, when (50-55 N sites) | peents: primary peak 0-1 h before sunrise, secondary 0-1 h after sunset; booms: primary peak 2 h before sunrise, secondary 0-1 h after sunset; booms highest in civil twilight evening and nautical twilight morning; 11 sites in the 50-55 N group | VERIFIED (Hannah et al. 2022, ACE 17(2):18, 2014 recordings from 1 June to 31 July) |
| Latitude | southern sites have two sharp peaks (sunset, sunrise); above 60 N one broad peak because twilight lasts all night | VERIFIED (same) |
| Season | booms peak 24 June to 14 July at 50-55 N; peents about 29 June | VERIFIED (same) |
| Observation window | displays watched "between 21:30 and 03:30 when birds were active" in northeastern Alberta | VERIFIED (Knight et al. 2022) |
| Dusk, general | "vocalizations peak 30 to 45 minutes after sunset" | SOURCE (Wikipedia) |
| Dawn, example | first peent 3:24 a.m., boomed 4:33, ended 4:46 before sunrise; evening first peent 8:05 p.m.; day flights and peents in very cloudy weather | SOURCE/VERIFIED (Bent, Maine, 20 June 1921) |
| Saskatchewan July | in Canada nighthawks arrive early May to early June, eggs from the 2nd week of May to mid-August, nestlings mid-June to late August, southbound mid-August to mid-September; Saskatoon territories 1 male per 18.6 ha urban, 36.6 ha suburban (fell from 68 to 28 territories 1971-1990); Special Concern nationally | VERIFIED (COSEWIC 2018 chapters 8-9); SNIPPET (Saskatoon figures, Poulin et al. 1996 Blue Jay title only) |

Design mapping to sun elevation e (deg), booms b and peents p, July factor 0.8 (0.5 after 25 July; the display is at
its seasonal peak in early July and falls from mid-July). e falls through the evening, rises toward dawn:

| Window | Clock (15 Jul) | e | peents a_p | booms a_b |
| --- | --- | --- | --- | --- |
| Early evening feeding | 19:50-21:06 | +10 to 0 | 0.3 (foragers) | 0.1 |
| Dusk peak | 21:06-22:06 | 0 to -8 | 1.0 | 1.0 |
| Late dusk | 22:06-23:00 | -8 to -12 | 0.6 | 0.6 |
| Deep night | 23:00-03:00 | -12 to -17.9 to -12 | 0.2 (a floor, light never ends) | 0.25 |
| Pre-dawn boom peak | 03:00-04:00 | -14 to -8 | 0.6 | 1.0 |
| Dawn peent peak | 04:00-05:04 | -8 to 0 | 1.0 | 0.5 |
| Morning | after 05:04 | 0 to +6 | 0.3 falling to 0.05 | 0.1 to 0 |
| Day | | > +6 | 0.02 (0.1 under heavy cloud) | 0 |

The singer count is thinned by hash against a(e) like 06's unseen singers. UNVERIFIED shape from VERIFIED peaks.
Density (UNVERIFIED): ~1 displaying male per 4 km2 of Highway 1 cropland, 1 per 0.2-0.4 km2 at town edges and gravel
roofs.

## Card C1. Coyote, lone howl (and the howl part of a chorus)

World hook: an unseen animal on open prairie 300-1500 m from the listener (a hashed cell at distance, never drawn).

| Item | Value | Tag |
| --- | --- | --- |
| F0 contour, 6 captive coyotes (4 M, 2 F), July 1998 at 1.0 m, 280 howls | start 370-446 Hz; end of the fast rise 673-1141 Hz after 190-270 ms; maximum 818-1326 Hz; start of the fall 671-1172 Hz; end 361-1023 Hz (mostly 480-650); rise slope 1.8-4.2 Hz/ms; final fall 68-156 ms; rise "wavers" of 0-200 Hz in 0.1-0.3 of howls | VERIFIED (Mitchell 2004 PhD, Table 8; our sums) |
| Pooled howl (Table 19) | start 385, end rise 938, max 1090, start fall 972, end 593 Hz; rise 241 ms, end-rise-to-max 380 ms, max-to-fall 645 ms, fall 84 ms | VERIFIED (Mitchell 2004, Table 19) |
| Duration | captive: sum of phases 1.09-1.72 s (mean ~1.4); wild lone howls 2.4-3.4 s; "3-5 s, 500-1500 Hz, much more modulated than wolf" | VERIFIED (arithmetic); MEASURED (aa0002192, aa0000540); SNIPPET (recorder-mapping report) |
| Wild contours | Yellowstone howl 1: ~560 -> 720 (1.3 s in) -> 480-540 Hz over ~3 s; howl 2: 710 -> 630-670 -> fall, 3.4 s; Ouray A: 660 -> 1180 in 0.25 s, 1100-1180 to 1.8 s, falls to 840 by 2.4 s; Ouray B: 1150 falling to ~640, 2.6 s | MEASURED (4 howls, ridge track and spectrogram) |
| Harmonics | h2 -12 dB, h3 -22 dB, h4 -30 dB (read off the spectrogram colors, +-5 dB); visible to ~3 kHz; the power spectrum mean of barks 1.1-1.4 kHz, SD 0.6-0.7 kHz; a howl is "a loud vocalization over 0.3 s", a bark "always under 0.2 s" | MEASURED; VERIFIED (Mitchell definitions, Table 3) |
| Female and male | females rarely howl without the male (solo rate 0.77 vs 3.8 per h); males start 61% of bouts | VERIFIED (Mitchell 2004, Tables 35 and text) |

Level: **93 dB SPL at 1 m** (VERIFIED value: "a relatively high 93 dB" for a howling eastern coyote, principal frequency
500 Hz, Scheifele and Browning, ASA 1997; the reference distance is not stated, so we take 1 m).
Range to 35 dB SPL: 0.5-1.5 kHz absorption ~5 dB/km at night (UNVERIFIED, 0.005 dB/m). 93 - 20 log10(r) - 0.005 r = 35:
r = 600 gives 93 - 55.6 - 3.0 = 34.4, so **~590 m** for one animal. The same paper says a howl should be "strongly
audible" across a typical 4 x 4 km territory (VERIFIED), and howl identity survived re-recording at 10, 500 and 1000 m
(VERIFIED, Mitchell 2004 chapter 3), so 35 dB is conservative; at the 25 dB mark 93 - 20 log10(1000) - 5 = 28 dB
at 1 km and 24.2 dB at 1.3 km, so ~1.2 km on a calm night.
Schedule: see Card C2.
Recipe (K4 voiced): glottal cosine pulse (width 0.4) at F0(t) from the table: start 400, rise to 950 in 0.22 s
(log curve), creep to 1090 over 0.38 s, hold-and-slide to 970 over 0.65 s, fall to 590 in 0.08 s; scale all F0 by the
singer's draw in 0.6-1.2 (the four males span 818-1326 Hz at the maximum) and the total to 1.2-3.4 s by stretching the
slide phase; a 0-120 Hz waver at 6 Hz on the rise with probability 0.3; formant bandpasses at 1.0 kHz (Q 1.5) and
2.0 kHz (Q 2, -10 dB), noise share 5%; attack 40 ms, release 120 ms. One animal = one emitter; do not stack more
than 6 in one record.
Offline check: howl duration 1.0-3.5 s; F0 ridge starts 330-480 Hz, peaks 800-1350 Hz and ends 350-1050 Hz; h2 12 +-6 dB
below h1; ridge fall within the last 0.1 s of at least 200 Hz (Mitchell's final fall slope 2-10 Hz/ms).

## Card C2. Coyote, group yip-howl chorus

World hook: an unseen family at 0.5-1.5 km, one emitter per group (its centroid), a rare event that no one expects
and that is gone in a minute. 2-6 animals.

| Item | Value | Tag |
| --- | --- | --- |
| Structure | a group yip-howl begins when one or more participants switch from howling to continuous high-pitched yipping; a group howl is only howls; the bark in a group howl has more harmonics and a lower minimum frequency than a yip | VERIFIED (Mitchell 2004, ch. 2; Lehner 1978 per Wikipedia) |
| Who | "two or more pack members", given on reunion; the male leads and the female interjects yips and short howls; a small family sounds like many more because of overlapping and echo | SOURCE (Wikipedia; Nature Conservancy page, SNIPPET) |
| Yellowstone, 88 s | lone howl at 17.6 s (3 s), a second at 22.2 s, the chorus joins at ~28 s, dense yipping 30-62 s with 4-6 overlapping contours, tail howls and yips 66-77 s: a bout of ~60 s | MEASURED (aa0002192, one clip) |
| Yip | a short arc of 0.15-0.4 s: ~500-700 Hz up to 1100-1500 Hz and back to 600-900 Hz, with h2 to 2.8 kHz; barks (the bare yip) 109-139 ms, spectral peak 705-919 Hz, mean 1.1-1.4 kHz | MEASURED (aa0002192, aa0002164, 8 s zoom); VERIFIED (Mitchell Table 3) |
| Rate | the chorus envelope shows 3-4 yips per second overall (counted: Mojave 3.4/s, Yellowstone 3.2/s, Grand Teton 4.0/s) with envelope modulation peaks at 7.1, 8.4 and 9.1 Hz (a single animal's train, 7-9 yips per s) and a slower 1.35-1.7 Hz phrase pulse | MEASURED (3 recordings) |
| Animals | up to 4-6 simultaneous contours in Yellowstone, 4-5 in Mojave | MEASURED (visual count) |
| Wolf comparison | wolf howl peak 117 dB re 20 uPa at 1 m, a field measurement | SNIPPET (Frontiers supplement) |

Level: **99 dB SPL at 1 m for a 4-animal group** (UNVERIFIED sum: 93 dB each, incoherent: 93 + 10 log10(4) = 99; use
93 + 10 log10(n_active) for 2-6).
Range to 35 dB SPL: 99 - 20 log10(r) - 0.005 r = 35: r = 1000 gives 99 - 60 - 5 = 34, so **~980 m**; the 25 dB mark is
at ~1.8 km (r = 1800: 99 - 65.1 - 9 = 24.9). Mitchell's playback recordings reached 2 km (VERIFIED, 1500 and 2000 m
recorded, not processed). Wind kills it: coyotes never vocally answered above 5 km/h of wind (VERIFIED, Mitchell
2004, playback data, a hearing effect); we gate bouts at wind > 5 m/s (UNVERIFIED).
Schedule:
- Seasonal: spontaneous howling is most common October-February (dispersal, breeding) and peaks around sunrise and
  sunset (VERIFIED, Mitchell 2004 quoting Laundre 1981, Walsh and Inglis 1989, Gese and Ruff 1998); July is the
  pup-rearing season, 16 May to 15 September; the playback response rate in summer was 22% against 6% overall, and
  July-September is the recommended window for group yip-howl surveys (SNIPPET, Wildlife Biology 19(1)); vocal response
  rates did not vary by season in Mitchell's data (VERIFIED), so rarer spontaneous bouts in July are a design guess.
- Time of night: activity peaks at dusk with a smaller pre-dawn peak (VERIFIED, via Andelt and Gipson 1979 and others);
  playback vocal responses were highest 3 h before to 1 h after sunrise, higher with a bright moon up (VERIFIED), while
  spontaneous group howling correlated negatively with moon brightness (VERIFIED, Bender et al. 1996, secondhand).
  Captive coyotes (Utah, July, 06:15 and 19:45-21:15 sessions) howled 6.5 per hour (males) and 3.5 (females) when
  stimulated by the kennel (VERIFIED, Table 35; captive, not a wild rate).
- Design (UNVERIFIED shape): expected audible bouts per listener cell per July night = 1.5, drawn per 20 min slot by hash.
  Weights by sun elevation: dusk 0 to -10 deg 35%; deep night (-10 to -17.9 to -10) 20%; pre-dawn (-12 to 0) 35%; day
  10% (cloudy only). Bout length 25-60 s; a second distant group answers 40% of the time 10-40 s after the first.
Recipe (K4 voiced, per animal, staggered): lead howl at t = 0 (Card C1 contour, 2-3 s); a second animal's howl at t = 1.5-3
s at a different F0 scale (0.7-1.2); from t = 4-8 s, 1-4 animals yip: each yip is K4 at 0.15-0.35 s, F0 arc 600 -> 1300 ->
700 Hz (scale 0.8-1.25), noise share 25%, formants 900 Hz and 2.0 kHz, trains of 7-9 per second lasting 1-4 s,
phrase-gated at 1.5 per s; the core lasts 15-35 s; a 1-3 howl tail falling from ~700 to 450 Hz; per-animal level -1.5 dB
steps, one emitter at the group centroid (sum the animals in the worklet); total 25-60 s.
Offline check: bout 25-65 s; yip band 500-1600 Hz holding 70% of the core energy, h2 to 2.8 kHz; envelope modulation 6-10
Hz (per-animal yip train) and 1.2-2 Hz (phrase); 3-5 simultaneous F0 ridges in the core; howl durations 1.1-3.5 s;
overall yip count 3-4 per second.

## Holes (what we could not find, and where a next session looks)

1. **Nighthawk source levels (peent and boom) and dive geometry (height, speed, duration)**: no calibrated number
   exists in any page we could open. Next: Birds of the World (Poulin et al., "Sounds and vocal behavior"), Pieplow 2017
   (field guide), Brackenbury 1979 for a size-scaled level; one calibrated field measurement; video photogrammetry of
   a dive.
2. **Saskatchewan-specific July status and boom rate**: the Blue Jay paper (Poulin et al. 1996) and the Saskatchewan
   Breeding Bird Atlas were blocked. Next: eBird July frequency for Regina and Saskatoon grids; Knight et al. 2022
   supplements and WildTrax for per-night boom rates; our 1:12 boom:peent ratio is from one recording.
3. **Coyote vocal measurements are partly captive** (Mitchell's 6 animals, Logan UT, July 1998, 1 m, shotgun mic, 75-animal
   kennel nearby). Lehner 1978 (Animal Behaviour 26:712) and Kershenbaum et al. 2016 (Behavioural Processes 124:149) were
   blocked or paywalled (Cloudflare 403); both hold the lexicon and the howl-type contours. Hallberg 2007 not found.
4. **Yip structure is from choruses**: our yip duration, F0 arc and 7-9 per s train are read off overlapped recordings;
   a clean single-animal yip train was not isolated (Malibu aa0002164 has isolated distant yips but low level). Next:
   Macaulay Library or xeno-canto (no coyote on xeno-canto; try Macaulay) with a single animal and an exported
   spectrogram.
5. **Coyote level 93 dB** is one conference abstract (reference unstated); wolf peak 117 dB at 1 m is SNIPPET. Next: the
   Bioacoustics 2016 wolf-howl SPL paper (doi 10.1080/09524622.2016.1260052) for measured howl levels at 1 m, and the full
   Scheifele and Browning 1996 abstract.
6. **Coyote July bout rate and time distribution** have no wild data we could open (Gese and Ruff 1998, Laundre 1981,
   Walsh and Inglis 1989 paywalled). Next: coyote detections per hour from recorder data in Alberta or Saskatchewan (WildTrax).
7. **Time-of-night weights** for both species are design shapes from VERIFIED peaks; Hannah et al. 2022 has hourly
   curves in figures we could not see.
8. **License note**: aa0000540 (Colver) is all rights reserved and aa0002192 is CC BY-NC; we analyzed and stored nothing
   in the repo. Nothing here ships audio.

## Sources

Opened (page or PDF text read, or recording metadata read)
- Hannah, Leston, Knight, Weeber, In the twilight zone: patterns in Common Nighthawk acoustic signals during the breeding
  season and recommendations for surveys, Avian Conservation and Ecology 17(2):18 (2022). https://www.ace-eco.org/vol17/iss2/art18/ (VERIFIED, via the page text)
- Knight et al., Big Boom Theory: the Common Nighthawk wing-boom display delineates exclusive nesting territories, Ornithology (Auk) 139:ukab066 (2022). https://academic.oup.com/auk/article/139/1/ukab066/6408601 (VERIFIED; first 100,000 characters)
- Audubon, The Big Boom Theory That Could Help Conserve Common Nighthawks (2022). https://www.audubon.org/magazine/big-boom-theory-could-help-conserve-common-nighthawks (SOURCE)
- Bent, Life Histories of North American Birds, common nighthawk. https://www.birdsbybent.com/ch11-20/nighthawk.html (SOURCE)
- COSEWIC Common Nighthawk assessment and status report 2018, chapters 8 and 9. https://www.canada.ca/en/environment-climate-change/services/species-risk-public-registry/cosewic-assessments-status-reports/common-nighthawk/chapter-8.html and https://www.canada.ca/en/environment-climate-change/services/species-risk-public-registry/cosewic-assessments-status-reports/common-nighthawk/chapter-9.html (VERIFIED)
- Wikipedia, Common nighthawk and Coyote (Vocalizations). https://en.wikipedia.org/wiki/Common_nighthawk and https://en.wikipedia.org/wiki/Coyote (SOURCE)
- Mitchell, B. R., Coyote vocal communication and its application to the selective management of problem individuals, PhD thesis, UC Berkeley (2004), chapters 2, 3, 5, 6, appendix, Tables 3, 8, 19, 35; read from the Internet Archive copy of http://www.carnivoreconservation.org/files/thesis/mitchell_2004_phd.pdf (the live host refused connections) (VERIFIED, pdftotext)
- Scheifele and Browning, ASA 133rd meeting abstract 4pAB6 (June 1997), coyote source level 93 dB. https://auditory.org/asamtgs/asa97pen/4pAB/4pAB6.html (VERIFIED)
- Mitchell et al., Information content of coyote barks and howls, Bioacoustics 16:289 (2006), abstract. https://digitalcommons.unl.edu/icwdm_usdanwrc/426 (VERIFIED abstract)
- xeno-canto recordings XC14400, XC55550, XC566622, XC568582, XC974789, XC370484, XC582239, XC366575, XC684354, XC658079, XC818908 (not used for numbers; windy): `https://xeno-canto.org/{id}`, ID3 comments read (VERIFIED metadata, MEASURED analysis)
- Montana State Acoustic Atlas recordings aa0000540, aa0000797, aa0001814, aa0002164, aa0002192. https://acousticatlas.org/item.php?id=2192 (and ids 540, 797, 1814, 2164) (VERIFIED metadata, MEASURED analysis)

Search snippet only (page refused or not read)
- Academy of the All About Birds, Zoom! The aerial display of the common nighthawk. https://academy.allaboutbirds.org/zoom-the-aerial-display-of-the-common-nighthawk/ (403)
- Britannica Kids nighthawk. https://kids.britannica.com/students/article/nighthawk/276096 (403); iNaturalist guide. https://www.inaturalist.org/guide_taxa/182965 (403)
- Poulin, Bradshaw, Graham, Late spring arrival, nesting, and fall departure by Common Nighthawks in Saskatchewan in 1995, Blue Jay (1996). https://www.biodiversitylibrary.org/part/357513 (403)
- Wildlife Biology 19(1), Factors affecting the elicitation of vocal responses from coyotes. https://bioone.org/journals/wildlife-biology/volume-19/issue-1/12-022/Factors-affecting-the-elicitation-of-vocal-responses-from-coyotes/10.2981/12-022.full (empty body)
- Lehner 1978, Coyote vocalizations: a lexicon and comparisons with other canids, Animal Behaviour 26:712. https://www.sciencedirect.com/science/article/abs/pii/0003347278901380 (not opened)
- Kershenbaum et al. 2016, Behavioural Processes 124:149. https://scholarworks.montana.edu/items/97d779fb-6701-4611-8144-11cd90873d11 (PDF refused)
- Frontiers supplement (wolf 117 dB). https://www.frontiersin.org/api/v4/articles/657254/file/Data_Sheet_1.PDF/657254_supplementary-materials_datasheets_1_pdf/1
- Nature Conservancy, The Howling: Why You're Hearing Coyotes This Month. https://blog.nature.org/2019/02/13/the-howling-why-youre-hearing-coyotes-this-month
