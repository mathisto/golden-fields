# Sound 06: biological sources (2026-12-02)

Spec cards for every animal voice a July Highway 1 listener hears and our world draws (or should), written to fill
what `04-prairie-soundscape.md` (L4) left open: call structure as numbers, schedules, levels, July activity, a synthesis
recipe and an offline check. Milestones served: M5 birds, M6 insects and beds, M9 cattle and waterfowl. Written
against the mixer as built (`src/audio/scene.js` record layout, `src/audio/worklet/mixer.js` kinds 1-4).

Source tags (the lane tags, mapped to the ones asked for):
- **OPENED**: we fetched and read the page, PDF text, or the recording's embedded metadata (ID3 comment).
- **SNIPPET**: a search-result snippet only; the page was not read or was blocked (Cornell Birds of the World, All About
  Birds and xeno-canto pages all refuse automated fetches; the Birds of the World account text is paywalled).
- **MEASURED**: our own spectrogram and modulation analysis of a CC-licensed recording (analysis only, nothing stored in
  the repo, per Matt's rule). Recordings are single examples, almost all from Minnesota, Wyoming, Montana or elsewhere in
  the northern Plains, not Saskatchewan, so a MEASURED contour is one bird's song, not the species' norm.
- **UNVERIFIED**: inference, general knowledge or our arithmetic. Every design value below that is not tagged is one.

## Bottom line

1. **The measured spectrograms say the Farnell syrinx is not needed first.** Our recordings show three structures:
   clean swept whistles with a few harmonics (meadowlark intro, hawk scream, gull, sora, coot, mallard, cow, calf: one
   harmonic-stack generator with per-partial gains and an F0 contour), pulse-train buzzes at a stated rate (clay-colored
   sparrow ~300/s, yellow-headed blackbird ~21/s with finer sub-pulses, red-winged trill ~13/s, swallow rattle ~26/s,
   sora whinny ~8/s: one band-limited pulse generator), and broadband clicks. S-A8's answer (our recommendation,
   UNVERIFIED until Matt listens): build `harmonic sweep` + `pulse buzz` + `click` first for every species; keep the FM
   syrinx only as the fallback for the meadowlark gurgle if the sweep-cluster version sounds thin.
2. **Level is the weak number.** Only the red-winged blackbird has a measured source level here (83.2 dB SPL at 1 m,
   OPENED, Patricelli et al. 2008). Everything else is scaled from it and from body size (Brackenbury's size trend,
   SNIPPET) and is UNVERIFIED. Per-bee level and the canola hum level are still unfound (hole 1).
3. **The high-frequency sparrows are short-range.** Savannah and clay-colored songs sit at 5-9 kHz; air absorption
   (L4 §1, 25 C / 40%) takes 5-8 dB off by 100 m, so they are heard to roughly 50-130 m, not 300 m. The hawk (3 kHz,
   ~98 dB), gull, mallard and cow carry 0.5-1.2 km. This decides which voices get point voices and which fall to beds.
4. **July is the quiet half of the chorus.** Songbird rates fall after pairing (vesper sparrow 3.5 to 0.3 songs/min,
   SNIPPET); the loud July voices are blackbirds at sloughs, gulls over hay, killdeer, ducks and cattle, and from late
   July the first crickets. We give an activity multiplier per species by sun elevation (Part C); the sun is
   62 degrees at noon and never below -18 degrees all night at 50 N, so twilight light lasts through the short night.
5. **Cattle now have measured numbers** (OPENED, Padilla de la Torre et al. 2015, free-ranging beef herd): the loud
   cow call is 94 -> 199 -> 145 Hz over 1.2 s with eight formants 228 ... 3181 Hz; the calf call is 130 -> 153 -> 130 Hz,
   1.4 s, formants 392 ... 5813 Hz. This replaces L4's 120 -> 180 -> 110 Hz guess.

## What we measured, and from what

IDs are xeno-canto (XC) numbers; the metadata is the recording's own ID3 comment (OPENED). Downloads were by
`xeno-canto.org/{id}/download` or Wikimedia Commons; analysis was `ffmpeg` to 44.1 kHz mono, STFT 1024 / hop 128,
spectrogram images read by eye, and Hilbert-envelope modulation spectra (`scratchpad` scripts, not in the repo).

| Voice | Recording | Where, when, type | Used for |
| --- | --- | --- | --- |
| Meadowlark | XC254455 | Custer SD (L4), song | note table |
| Red-winged blackbird | XC177729, XC137775, XC75495 | Minneapolis 2014-05-07 09:16 call+song; MN; Richfield MN 2011-04-09 06:42 call | song, check, slide |
| Yellow-headed | XC361454, XC179677 | Dakota Co. MN 2016-07-04 10:30; Dakota Co. MN 2014-05-25 08:00 (call, 5 birds) | buzz notes |
| Swainson's hawk | XC364809, XC139794 | Verona CA 2017-04-16 09:30 call; Cheyenne WY 2013-05-05 10:00 flight call | scream, series |
| Barn swallow | XC57230, XC564595 | Waukesha Co. WI 2010-07-03 06:00 song; Holt Co. MO 2020-05-12 07:00 call (flock) | warble, rattle, chip |
| Franklin's gull | XC163366 | Benton Lake NWR MT 2011-05-31 08:32 flight call | long call |
| Killdeer | XC62728 | Minnesota Valley NWR 2010-09-26 09:29, flock call | notes |
| Horned lark | XC160395 (also XC191985, SK, not analyzed) | U of Saskatchewan, Saskatoon 2013-05-10 10:14 song | note rate |
| Savannah sparrow | XC137740 | Commons, location not read; song | song |
| Clay-colored sparrow | XC134866, XC134871 | Commons; hedgerow in grassland; 3-note and 2-note songs | buzz |
| Sora | XC21817, XC109542 | Grand Teton WY 2008-06-27 06:50 whinny; MN 2012-09-01 07:23 whinny | ker-wee, whinny |
| American coot | XC767167, XC192186 | Cochise Co. AZ 2022-09-05 18:28; Heritage Marsh SK 2014-05-22 16:36 | grunt train |
| Mallard hen | XC112828 | Minneapolis 2012-11-14 | quack |
| Duckling | XC253204 | Sleepy Hollow NY 2015-06-17 18:00, 1 hen + 19 ducklings | peeps |
| Field cricket | Commons `Field cricket Gryllus pennsylvanicus.ogg` | calling song, temperature not given | carrier, chirp |
| Grasshopper | Commons `Grasshoppers.ogg` | S Finland, July, unidentified, PD | band, AM |

Not analyzed but noted from metadata (OPENED metadata; the species label comes from a search snippet, SNIPPET): a coot call at 23:04 on 2013-06-17 near Foam Lake SK (XC163731, a night
call); a barn swallow in a city sang aloud two hours before dawn (XC663434, Taiwan, recordist's note).

## Part A: the synthesis kit

Six generators, all pure functions of (seed, emitter, sample index) like the existing voices. Each costs a few
multiply-adds per sample; a note table is data, so per-singer variation is a seeded perturbation of the table.

| Kit | What | Parameters | Covers |
| --- | --- | --- | --- |
| K1 harmonic sweep | phase = 2 pi integral of f(t); sum of partials a_k sin(k phase); raised-cosine attack 6-10 ms, release 10-20 ms; optional vibrato (rate, depth) | `[t0, dur, f0, f1, curve p, partial gains, vib]`; log sweep f = f0 (f1/f0)^(u^p) | meadowlark whistles, hawk, gull, sora, killdeer, horned lark, mallard F0, cow, calf, coot |
| K2 pulse buzz | band-limited impulse or raised-cosine pulse train at rate R, duty d, through a bandpass (fc, Q) | `[t0, dur, fc, Q, R, d, R slope]` | clay-colored, yellow-headed, swallow rattle, red-winged trill, sora whinny, cricket pulses, grasshopper |
| K3 click | white noise x exp(-t/tau) through one or two bandpasses | `[t0, fc, Q, tau]` | red-winged "check", coot "puhk", meadowlark gurgle onsets, crepitation |
| K4 voiced | glottal pulse train (cosine pulse, width w) at F0(t) through parallel formant bandpasses, plus a noise share | `[F0 contour, formant list, bandwidths, noise share]` | cattle (8 formants), calf, coot, mallard, gull body |
| K5 orthoptera | carrier sine fc gated by a pulse envelope inside a chirp, chirp period from temperature | `[fc, pulses per chirp, pulse period, chirp period]` | field cricket |
| K6 wing tone | sawtooth or harmonic stack at wingbeat f, lowpass, a few Hz of wander, AM by hop path | `[f, wander, LP]` | bees, mosquitoes |

**Record layout.** The mixer's records carry `[id, kind, x, y, z, vx, vy, vz, dB at 1 m, freq, on - t, off - t, height, a]`.
Add kind 5 `voice` (K1-K4 note tables) and kind 6 `insect` (K2, K5, K6), with `freq` = species id and `a` = a seed offset;
the worklet derives the song schedule from `rand(seed, bout index)`, so a song is a pure function of time and an emitter
can be evaluated at retarded time. `scene.js` decides which hashed singers exist (activity from sun elevation, Part C)
and thins them by comparing the hash with the activity, so a singer appears and disappears monotonically with the sun and
nothing flickers. Drawn animals (hawks, swallows, gulls, ducks, herds) take position and velocity from their `xxxAt()`
records; unseen singers (meadowlarks on posts, sparrows in the ditch, crickets) take a hashed cell.

**Level rule.** `dB at 1 m` = the loudest note's RMS on axis, dB SPL re 20 uPa. Songs are directional (red-winged song
front-to-back difference ~7 dB, OPENED), so an optional 3 dB cosine bias toward the bird's heading is cheap; skip it
first. Spreading, ISO absorption and ground come from the existing distance chain; the table in each card gives the
range to 35 dB SPL (a call that is easy to hear in a calm 30 dB(A) field) from spreading plus the L4 absorption row for
25 C / 40%, ignoring ground and masking (UNVERIFIED arithmetic; real ranges are shorter in wind).

**Variation rule.** Per singer, +-5% pitch, +-10% note timing, +-1.5 dB level (L4's rule), and a repertoire of the
stated number of song types, each a different note list from the same family. Per song: +-3% on every note frequency.

**Offline check (the A12 line, per card).** Render the voice solo at 1 m with the harness (`fields.listen`), STFT 1024 at
48 kHz with hop 128, then assert: song duration within +-15% of the table; the 5th to 95th percentile of the per-frame
spectral peak inside the stated band; named ridge values within +-8%; pulse or modulation rate (Hilbert envelope
spectrum) within +-10%; the repeat gap drawn from the stated range over a 60 s render. These are bars on character, not
a substitute for Matt's ear (SYNTHESIS lead review).

## Part B: spec cards

Common to every card: **Tags** in the table rows; **Level** is dB SPL at 1 m; **Range** is to 35 dB SPL.

### B1. Western meadowlark (hero singer; unseen, fence posts)

World hook: unseen singers over fence lines and pasture (`fieldAtCpu`, fences), not drawn.
Habitat: native and tame pasture, hayland edges, fence posts and wires; 0.1-0.4 pairs/ha in good grass, far fewer in
cropland (UNVERIFIED).

| Item | Value | Tag |
| --- | --- | --- |
| Song | 1.0-1.6 s (mean 1.46 s), 0.6-5.5 kHz, ends in descending notes; flute-like then gurgled, two phrases | SNIPPET (birdfact, National Geographic, Audubon) |
| Repertoire | 3-12 song types per male (mean 6); each type repeated in bouts, cycling the repertoire | SNIPPET (Horn and Falls 1988; Condor) |
| Song rate | one song per 8-11 s on a perch (L4); 10-20 per minute in intense countersinging, species label unconfirmed | MEASURED / SNIPPET |
| Example song, start at the first note | see table below | MEASURED (XC254455) |

Example song (t from first note, kHz, K1 unless noted): n1 0.00-0.04 flat 3.6; n2 0.02-0.10 flat 4.3 -> 4.1; n3 0.19-0.37
falling 3.85 -> 3.60 (the clean whistle, +3 dB); n4 0.45-0.57 rising 3.9 -> 5.0 (+3 dB); then the gurgle as K1 sweep
clusters with three simultaneous tracks (4.4 / 3.5 / 3.0 kHz) and weak noise share (15%): g1 0.62-0.72 sweeping 4.4 -> 3.0,
g2 0.82-0.97 a broadband 5.5 -> 2.2 sweep (loudest), g3 1.00-1.17 a 2.5 kHz tone with 4.0 and 3.2 companions; end note
1.19-1.27 falling 2.0 -> 1.8. Total 1.27 s; median peak 3-3.7 kHz (L4). Whistles carry h2 at -14 dB, h3 at -22 dB.
Partial gains in the gurgle: 1, 0.6, 0.3.

Level: 86 dB (UNVERIFIED: between the red-winged 83 and a larger, louder bird). Range ~200 m (L4 absorption at 3.5 kHz
is 25 dB/km).
Schedule: a song every 8-11 s while singing; a singer sings in bouts of 20-60 songs with 1-5 min quiet; each bout repeats
one song type 3-6 times before switching (UNVERIFIED structure from SNIPPET).
July: still sings, fewer songs than May (post-pairing decline; UNVERIFIED for this species); strong dawn burst and an
evening one. Activity curve in Part C.
Recipe: K1 whistles plus K1 gurgle clusters; per-singer 4-9 song types composed as 2-4 whistles then 3-5 gurgle
sweeps then a low end note.
Offline check: duration 1.0-1.6 s; peak band 1.4-5.5 kHz, median 3.0-3.7 kHz; gap 8-11 s; n3 ridge 3.85 -> 3.60 +-8%.

### B2. Red-winged blackbird ("konk-la-ree", "check")

World hook: flocks (`birds.js` BLACKBIRD) and sloughs; males on cattails and fence posts near water; a flock of 15-80
makes call chorus rather than song.

| Item | Value | Tag |
| --- | --- | --- |
| Song, "konk-la-ree" | n1 0.00-0.04 at 2.3 kHz; n2 0.15-0.26 flat at 2.0 kHz; trill 0.29-0.93 s (0.64 s) of broadband syllables at ~13 per s (Hilbert modulation peak 13 Hz, harmonics 26 and 38), each 2.4-5.3 kHz with peaks near 3.3 and 4.9 kHz; total ~0.95 s | MEASURED (XC177729, high-passed) |
| Song gap | 3.4-7.7 s, mean ~6 s (6 songs); L4: every 6-9 s | MEASURED |
| Level and peak frequency | maximum amplitude 83.2 dB SPL at 1 m, range 81.6-85.0 over 14 song types; peak frequency 2.85 kHz (2.48-3.22); front-to-back difference 6.9 dB | OPENED (Patricelli, Dantzker, Bradbury 2008, Animal Behaviour 76) |
| "check" | broadband click (2-7 kHz, ~5 ms), then a 4.3 -> 3.2 kHz drop in 60-80 ms, then a 3.2 kHz tail to ~0.3 s; every 2.4-3.2 s; L4's short form: 0.13-0.24 s at 4.3-5.0 kHz every 1.5-2.5 s | MEASURED (XC137775) |
| Scold slide | 0.47 s, 5.3 -> 3.2 kHz glide with rapid pulse texture, every ~2.5 s | MEASURED (XC75495) |
| July | males still territorial around nests and fledglings; "check" and scold calls dominate; song thins as young fledge | UNVERIFIED |

Level: song 83 dB (OPENED); check 78 (UNVERIFIED, 5 dB under song); slide 80. Range of the song ~170 m.
Recipe: K1 for n1 and n2 (h2 -10 dB); K2 for the trill (R 13/s ramping to 16/s, duty 0.5, bandpass fc 3.3 kHz Q 1.2 plus a
second band at 4.9 kHz at -6 dB, 0.64 s, envelope fast attack, 70 ms release); K3 for the check click, then a K1 sweep
4.3 -> 3.2 over 70 ms and a decaying 3.2 kHz tail with weak noise.
Flock behavior: 15-80 birds each calling every 1.5-3 s at random phase is a hiss of checks; render a flock as a K3
Poisson stream at (count / 2.2 s) with the flock's centroid as one emitter (a bed class "blackbird flock"), not N voices.
Offline check: song 0.8-1.1 s; trill modulation 11-16 Hz; centroid 3.0 +-0.4 kHz; check ridge 4.3 -> 3.2 kHz +-8%.

### B3. Yellow-headed blackbird (sloughs, colonies in cattails)

World hook: sloughs with cattails (`cattails.js`, `slough.js`); no yellow-headed drawn yet (the flocks are blackbird
generic). Colony near open water, mixed with red-winged.

| Item | Value | Tag |
| --- | --- | --- |
| Voice | "grating of a rusty hinge"; males have a lower "accent song" (carries through reeds) and a higher "buzz song"; females give a buzz song; both give harsh calling notes | OPENED (Wikipedia, 2026) |
| Buzz notes | series of 2-6 pulsed notes, each 0.25-0.45 s, 0.15-0.25 s apart; dense band 1.9-4.0 kHz (strongest 2.4-3.5 kHz) with a plume to ~9 kHz about 15 dB down; pulse rate ~21 per s (modulation peak 21 Hz) with finer sub-pulses at ~140 per s | MEASURED (XC361454, 4 July, adults and juveniles) |
| Long buzz | 0.9-1.1 s at 3.5-4.1 kHz rising a little, with a second band at ~1.9 kHz (-10 dB); AM striations ~30 per s | MEASURED (XC179677, 5 birds) |
| Song structure per field guides | a few short notes then a long descending grating buzz; "oka-wee-wee", "kruck" | SNIPPET (Audubon, via L4) |
| July | colonies active through July (young in nests); calling by day all day | UNVERIFIED |

Level: 88 dB (UNVERIFIED: loudest blackbird in the marsh). Range ~250 m.
Recipe: K2 with a noisy carrier: bandpass noise at fc 3.0 kHz (Q 1.5) plus a 1.9 kHz band at -8 dB and a 6-9 kHz band at
-15 dB, pulse rate 21/s duty 0.6; notes 0.3 s with a 70 ms attack; "buzz song" = one 0.9 s note with the centroid
rising 3.5 -> 4.1 kHz; "accent song" = the same shifted down 0.5 octave.
Offline check: notes 0.25-0.45 s; band 1.9-4.0 kHz holding 80% of the energy; modulation 18-25 Hz.

### B4. Swainson's hawk (drawn: `birds.js` HAWK; soaring, 60-220 m up)

| Item | Value | Tag |
| --- | --- | --- |
| Scream | 1.5-1.8 s: onset rise F0 1.2 -> 1.7 kHz in ~0.12 s, plateau F0 1.5 -> 1.35 kHz, end drop to ~0.9 kHz in the last 0.1 s; partial 2 is strongest (3.0 -> 2.6 kHz, ending 2.2); partial 3 at 4.4, 4 at 5.9, 5 at 7.4 kHz; faint inter-partials at 1.5 F0 about 20 dB down | MEASURED (XC364809, adult, CA) |
| Repeat | every 2.1-7.5 s in the recording (14 screams in 66 s) | MEASURED |
| Wobble | a wavering FM of ~3.7 Hz and +-3% at partial 2 in a flying bird's scream; the flight screams are described as "more wavering" | MEASURED (XC758811, species not confirmed) / SNIPPET (Macaulay, Montana 1961) |
| Series | bouts of ~7 notes of 0.15-0.3 s spaced 0.4-0.7 s: arches 2.3-3.3 kHz with a 4.5 kHz tail | MEASURED (XC139794, flight call WY) |
| Partial gains | [0.6, 1.0, 0.5, 0.4, 0.2] for partials 1-5, relative | MEASURED |

Level: 98 dB (UNVERIFIED: a 1.2 m raptor; a bittern boom is 101 dB RMS, SNIPPET). Range ~480 m, and the tone sits
where absorption is gentle (20 dB/km), so it is the best-carrying bird on the road.
Schedule: a soaring hawk screams rarely, perhaps once per 2-10 minutes, more near a nest or when a second raptor or a
person is near (UNVERIFIED). Use 1 scream per ~3 min per drawn hawk, hashed; the hawks drawn over the mowing (birds.js)
scream twice as often.
July: nestlings, fledging 38-46 days after hatch (OPENED, Wikipedia); hawks follow mowing and haying (OPENED).
Doppler from the circling hawk (~11 m/s, +-3%) is automatic from the record's velocity.
Recipe: K1 with the five-partial gains, F0 contour above, 3.7 Hz vibrato depth 2% only when the hawk banks (use the
record's roll), attack 8 ms then the onset rise. This is the single clearest whistle in the set and the best first test.
Offline check: duration 1.4-1.9 s; partial 2 at 2.9 +-0.15 kHz mid-call; partial ratio 1 : 2 : 3 : 4 within 3%.

### B5. Barn swallow (drawn: `birds.js` SWALLOW; also nests under bridges and culverts)

| Item | Value | Tag |
| --- | --- | --- |
| Song | continuous warble of upsweeping notes, ~9-12 notes per s, each 40-100 ms rising from 2.0-3.5 to 3.5-5.3 kHz (some to 6 kHz, harmonics to 9 kHz), a 3.8-4.0 s run ending in a "grating" rattle | MEASURED (XC57230) |
| Rattle | 0.4 s, broadband 1.5-9 kHz, pulse rate ~26 per s (modulation peak 25.7 Hz, harmonics 51.6, 77.6), preceded by ~0.3 s of a rising comb of sweeps | MEASURED |
| Published | song ~6 s long at 2-5 kHz, grating notes about every 6 s (1971 Auk study); "cheep" 3-7 kHz and "churee" whistle 2.5-5 kHz (1980s study) | SNIPPET (sora.unm.edu Auk 88:839; Condor 86:433) |
| Flight chips | flock at a colony: chaotic 40-100 ms chirps, centroid ~4 kHz, band 3-5.5 kHz, a rattle at ~3 s | MEASURED (XC564595) |
| Dawn | sings far ahead of dawn: a city bird sang 2 h before sunrise | OPENED (XC663434 comment) |

Level: 78 dB (UNVERIFIED). Range ~100 m; swallows move at 11 m/s so Doppler is +-3% and they pass fast.
Schedule: the drawn swallows (1-3 low over ditches and crop) give flight chips: a single 3-5 kHz chirp 60-90 ms with a
small upsweep every 1.5-3 s, plus a short twitter burst (0.5-1.2 s of warble) every ~20-40 s when two are close;
the full song (4 s + rattle, repeated with 0.4-1.3 s gaps) is for a perched or dawn singer.
Recipe: K1 notes from a table: upsweep A (2.0 -> 3.7, 70 ms), B (3.0 -> 5.3, 60 ms, h2 -8 dB), C (2.4 -> 3.2, 40 ms);
draw a note every 83 +-25 ms by seeded choice; end the run with K2 (R 26/s, band 1.5-9 kHz, 0.4 s). Chips are K1 B at
80 ms, gain -4 dB.
Offline check: note rate 9-12 per s; rattle 0.3-0.5 s and 22-30 pulses per s; band 2-6 kHz holding 85% of the energy.

### B6. Franklin's gull (drawn: `birds.js` GULL; behind balers, over hay, colonial marshes)

| Item | Value | Tag |
| --- | --- | --- |
| Long call | 0.8-0.95 s: F0 1.1 kHz arching 1.0 -> 1.15 -> 0.9; partials 2 (2.1 kHz) and 3 (3.2 kHz) strongest; harmonics to ~8 kHz, weakly decreasing; slow pitch fall of ~10% through the call | MEASURED (XC163366, MT, 31 May) |
| Repeat | three calls in 3.4 s (1.0-1.4 s gaps) when calling; short 0.15-0.3 s "ha" notes in series | MEASURED / SNIPPET ("strident repeated ha-ha, higher and more nasal than laughing gull") |
| Spread | span 85-95 cm (OPENED, Wikipedia); a colony is loud near the marsh | OPENED |

Level: 95 dB (UNVERIFIED). Range ~500 m.
Schedule: foraging gulls behind a baler call every 5-20 s each (UNVERIFIED); a loafing flock overhead, 3-8 birds, gives a
call every 2 s from the flock as a whole.
Recipe: K1 with F0 contour above, partial gains [0.5, 1.0, 0.8, 0.4, 0.3, 0.2, 0.15], h5-h7 dropping to -20 dB, a 6 Hz
2% vibrato, 6% noise share; "ha" = the same at 0.2 s and F0 1.3 kHz.
Offline check: call 0.7-1.1 s; F0 1.0-1.2 kHz; ratio partial 2 : partial 1 within +-3 dB; harmonics seen to 6 kHz.

### B7. Killdeer (any hour; gravel roads, field approaches, sloughs)

| Item | Value | Tag |
| --- | --- | --- |
| Call | "dee" notes 0.1-0.45 s, dominant 4.0-4.7 kHz, a sliding 4.7 -> 4.4 kHz, with a weak partial near 2.3 and strong 6.0-7.0 kHz companions; broken "kill-dee" pairs, the higher note at 4.4-4.7 | MEASURED (XC62728, flock) |
| Series | 0.15-0.6 s apart; a rapid trill of 0.1-0.15 s notes when alarmed ("dee-dee-dee") | MEASURED |
| Night | calls at any hour; a call labeled coot was recorded at 23:04 in June near Foam Lake SK | UNVERIFIED (killdeer); OPENED metadata (coot) |

Level: 92 dB (UNVERIFIED). Range ~250 m.
Schedule: nest-area pairs: a series of 3-10 notes every 20-90 s; alarm series when a vehicle slows within 40 m.
Recipe: K1 flat 4.5 kHz notes 0.18 s, h2 -6 dB; two-note "kill-dee" = 3.6 kHz 0.12 s then 4.5 kHz 0.25 s with a 4.7 -> 4.4 slide.
Offline check: note 0.1-0.45 s; band 3.4-5.0 kHz; median 4.2 kHz (L4).

### B8. Horned lark (cropland and gravel roads; ground and flight song)

| Item | Value | Tag |
| --- | --- | --- |
| Song | high tinkling notes speeding up and rising, stopping abruptly; 0.8-0.9 s, 3.6-6.2 kHz, median 4.5 kHz; individual notes 50-150 ms, ~8-10 per s in an example | MEASURED (L4; XC160395 note rate); structure SNIPPET (Audubon) |
| Gap | every few s | MEASURED (L4) |
| Aerial song | circling 100+ m up (UNVERIFIED) |  |

Level: 78 dB (UNVERIFIED). Range ~95 m.
Schedule: ground singer every 4-9 s during a bout of 1-3 min.
Recipe: K1 note stream: 10-14 notes of 60-100 ms, f alternating 3.8 -> 4.5 and 4.2 -> 5.2 with rising mean 3.9 -> 5.5 kHz
and shrinking gaps (120 -> 40 ms); a final slurred note.
Offline check: 0.7-1.0 s; band 3.6-6.2 kHz; rising median; note rate rising from ~6 to ~12 per s.

### B9. Savannah sparrow (hayland, ditch grass, edges of pasture)

| Item | Value | Tag |
| --- | --- | --- |
| Song | 1.7-2.3 s: 3-5 intro "tsip" down-slurs 9 -> 7.5 kHz (~0.1 s, 0.25 s apart), a buzzy trill 0.5 s across 4.5-7 kHz, a short 8 -> 6 kHz note, a "tsit" at 3.8 kHz about 0.3 s | MEASURED (XC137740) |
| Published | short intro, then buzzy trill; four-segment learned song; trill centered near 8 kHz | SNIPPET (Kent Island papers; Macaulay note) |
| Gap | 4-17 s in the recording | MEASURED |

Level: 74 dB (UNVERIFIED). The 7-9 kHz content is absorbed at 83 dB/km, so range ~55 m; a car passing at 100 km/h hears
it for under 2 s.
Recipe: K1 down-slurs (9.0 -> 7.5 kHz, 90 ms) x 4 at 0.24 s; K2 trill (fc 5.8 kHz Q 2, R 90/s noise-like, 0.5 s); K1 tail
notes. Offline check: 1.5-2.5 s; two energy zones, 7-9 kHz and 3.8 kHz; trill 4.5-7 kHz.

### B10. Clay-colored sparrow (shrubby hedges, caragana shelterbelts)

| Item | Value | Tag |
| --- | --- | --- |
| Song | 2-5 flat buzzes (two-note and three-note songs recorded); the three-buzz song: 0.58, 0.45, 0.50 s with 0.1 s gaps, 1.65 s total; band 3.5-7 kHz centered 5.2 kHz, noise-like, pulsed at ~300 per s (modulation 298-306 Hz) | MEASURED (XC134866, XC134871) |
| Gap | 2.5-7 s, mean ~5.5 s | MEASURED |
| Published | "a distinctive dry series of short buzzes"; 2-3 buzz songs, occasionally 5+ | SNIPPET (All About Birds; Macaulay notes) |

Level: 74 dB (UNVERIFIED). Range ~65 m.
Recipe: K2: band-limited impulse train at 300/s through a bandpass at 5.2 kHz Q 3; three notes 0.55 / 0.45 / 0.5 s, 0.1 s
gaps, 10 ms ramps. Variants: 2 buzzes of 0.8 s, or 4-5 of 0.3 s.
Offline check: note 0.3-0.8 s; centroid 5.2 +-0.4 kHz; modulation 280-320 Hz; gap 2.5-7 s.

### B11. Vesper sparrow (pasture edges, gravel shoulders)

L4 holds the MEASURED row (2.4-2.6 s, 2.8-5.2 kHz, every ~13-14 s, median 3.8-4 kHz; two low slurred whistles, two
higher, then descending trills of ~5 trills; XC102960). No new analysis. Level 80 dB (UNVERIFIED), range ~120 m.
Evening song is a known feature (UNVERIFIED), so the activity curve has a strong dusk bump. Recipe: K1 whistles
2 + 2 (3.0 -> 2.8, 3.2 -> 3.0, then 4.0 -> 3.8, 4.2 -> 3.9, each 0.2 s), then 4-5 K2 trills falling 4.8 -> 3.2 kHz at R 18/s,
0.3 s each. Offline check: L4 windows.

### B12. Sora and marsh calls (sloughs; unseen)

| Item | Value | Tag |
| --- | --- | --- |
| "ker-wee" | 0.3 s: F0 1.05 kHz flat for ~0.1 s, then rising to 1.5 kHz over ~0.12 s; partial 2 (2.1 -> 3.0 kHz) is the strongest; repeated every 0.9-1.2 s in a series of 10-25 | MEASURED (XC21817, WY, 06:50) |
| Whinny | 2-4 s series of pulses at ~8.4 per s (modulation 8.4 Hz, harmonics 17, 26, 35) with the 2.2-3.3 kHz tone falling 3.2 -> 2.3 kHz in the first ~1.2 s then holding ~2.3 kHz; F0 ~1.1 kHz below; "loud, squeaking, decelerates and descends in pitch" | MEASURED (XC109542); OPENED (Wikipedia) |
| Nesting | peak May to early July, activity from late April to early August | OPENED (Wikipedia) |

Level: 85 dB (UNVERIFIED), range ~210 m. Schedule: dawn and dusk series 10-40 calls, then silence; a whinny after a
loud noise (UNVERIFIED). Recipe: ker-wee = K1 F0 contour above with partial gains [0.3, 1.0, 0.2]; whinny = K2 pulse train
with a K1 carrier at 2.2-3.3 kHz and the pulse rate easing 9 -> 8/s. Offline check: ker-wee partial 2 rises 2.1 -> 3.0 +-8%
in 0.12 s; whinny pulse rate 7-10/s.
Marsh wren, Virginia rail and sedge wren are heard at the same sloughs (a sedge wren is in XC361454's background) but
we have no analysis; see "Not specced".

### B13. American coot (sloughs; drawn: `waterfowl.js` kind 1)

| Item | Value | Tag |
| --- | --- | --- |
| Grunt train | notes 0.15-0.17 s every ~0.33 s; F0 430 -> 730 Hz (rising across the train); harmonic stack to ~3.5 kHz; formant bumps at 0.9-1.7 kHz and 2.8-3.1 kHz; the train builds in loudness over ~2 s and ends in a louder 0.8 s burst | MEASURED (XC767167, AZ) |
| SK recordings | XC192186 (Heritage Marsh, 16:36, May) shows pulsed grunt trains mixed with a sora whinny | MEASURED, low confidence in the attribution |
| Published | "burrup, hicup, honk"; a recognition call "puhk" | SNIPPET (Arizona marsh guide; Macaulay) |

Level: 88 dB (UNVERIFIED). Range ~360 m (the low 1 kHz band carries; wind masks it).
Schedule: a coot calls every 10-60 s while swimming; a train of 4-10 grunts on a contact event; night calls exist.
Recipe: K4 voiced: F0 contour 430 -> 600 Hz over the note, formants at 600 / 1400 / 2900 Hz (Q 4), noise 10%, 150 ms
notes at 330 ms spacing, a short "puhk" = K3 click at 800 Hz Q 2 tau 20 ms.
Offline check: note 0.12-0.2 s; F0 400-750 Hz; period 0.28-0.38 s.

### B14. Mallard hen and ducklings (drawn: `waterfowl.js` kind 0 and 2)

| Item | Value | Tag |
| --- | --- | --- |
| Hen quack | series of 0.1-0.4 s quacks 0.23-0.39 s apart (L4); each a buzzy voiced note, F0 near 200-230 Hz (Hilbert modulation peaks 202 and 230 Hz), formant band 1.4-1.9 kHz strongest, harmonics visible to 5 kHz; decrescendo series of 4-8 | MEASURED (L4; XC112828) |
| Drake in July | eclipse plumage; drakes give soft rasping "raeb" calls (UNVERIFIED) | UNVERIFIED |
| Duckling peep | two types: a flat tone at 3.7-3.8 kHz 0.15-0.2 s with a weak 7.5 kHz partial, and a falling whistle 3.0 -> 2.0 kHz 0.2 s; one every 0.5-2 s per duckling; hen warning quacks now and then | MEASURED (XC253204, hen + 19 ducklings, very low level) |

Levels: hen quack 98 dB (UNVERIFIED); duckling peep 55 dB (UNVERIFIED; "soft whistles", noise floor in the recording).
Ranges: quack ~700 m, peep ~10 m. A brood of 4-9 is a bed of peeps: sum of Poisson K1 chirps at (n / 1.2 s), one emitter
following the hen.
Recipe: quack = K4 voiced: F0 230 Hz sagging 8% over 0.25 s, formant band 1.6 kHz (Q 2.5) plus 3.2 kHz (-12 dB), 20% noise,
fast attack; a series = 4-8 quacks at 0.3 s with level falling 1.5 dB per quack. Peep = K1 3.75 kHz 0.17 s flat, or 3.0 -> 2.0
0.2 s. Offline check: quack 0.15-0.4 s, strongest partial 1.3-2.0 kHz (L4 window), gap 0.23-0.39 s.

### B15. Honey bee (drawn: `insects.js` bees; hum over canola)

| Item | Value | Tag |
| --- | --- | --- |
| Wingbeat | ~230 Hz (180-260); the swarm shows peaks near 174, 237, 358, 487, 672 Hz, energy 150-600 Hz | SNIPPET / MEASURED (L4) |
| Level | no flight level found in dB; a hive quoted above 65 dB queenless; a dancing bee's particle velocity reaches 70 cm/s p-p at the wing | SNIPPET (beeculture; JEB 2008) |

Per-bee level is a hole (hole 1). The area-integral for a field hum is closed form: with density rho (per m2) around the
listener out to R, the incoherent sum is L1 + 10 log10(2 pi rho ln(R / r0)) relative to one bee at 1 m, which for the
drawn 3 per 100 m2 within 24 m is about one bee at 1 m (-2 dB), so a single-bee level of 10 dB SPL puts the bed well
under the hearing threshold at 230 Hz (~25 dB SPL) and the hum would be inaudible. A canola field is audible in a
calm in real life, so either per-bee level is closer to 35-40 dB SPL at 1 m or real bee density near hives is higher than
the drawn density (UNVERIFIED reasoning). Make `beeLevel` a param (start 36 dB SPL at 1 m per bee) and tune by ear.
Recipe: K6: sawtooth at 230 Hz (+-20 Hz wander at 1.2 Hz, seeded), lowpass 1 kHz, AM by hop path distance; the bed =
2-3 detuned K6 voices (174, 237, 358 Hz partial weights from the swarm) per blooming-canola sector, level from the area
integral above, with density from `insects.js`. Offline check: energy in 150-600 Hz >= 85%; peaks at 230 +-20 Hz and 2f.
Gate: warm, sunny, wind < ~6 m/s; the existing `insects.js` gate (10% at dawn and dusk) is the activity curve.

### B16. Field cricket (Gryllus pennsylvanicus) and Dolbear

July reality: the fall field cricket overwinters as eggs and the first adults appear in late July to early August
(OPENED, SINA), so in a July view the cricket is a late-month and August sound, mostly dusk and night. A spring field
cricket sings in May and June (UNVERIFIED for Saskatchewan).

| Item | Value | Tag |
| --- | --- | --- |
| Carrier | 4.64 +-0.21 kHz (4.16-5.11) in Ontario males at 28 +-2 C; 4.7 kHz at 24.4 C (Tennessee); 4.82 kHz in the Commons recording | OPENED (PLoS One 2013, PMC3720581; SINA 489a); MEASURED |
| Chirp | 112 +-13 ms, pulse period 57.7 +-3.2 ms, interchirp 918 ms in the lab at 28 C; the Commons recording shows 0.22-0.25 s chirps of ~5 pulses at ~25 pulses/s, period 0.37-0.40 s (2.6 chirps/s) | OPENED / MEASURED |
| Tick | courtship song has 10 ms ticks peaking near 12 kHz | OPENED (SINA) |
| Temperature | chirp rate rises with temperature, interchirp falls; carrier does not follow it (G. firmus); Dolbear T(C) = 5 + chirps per 8 s over 5-30 C (tree-cricket formula) | SNIPPET / OPENED (L4) |

Chirp rate r(T) = (T - 5) / 8 per s (Dolbear; anchored by the Commons recording at ~25 C, UNVERIFIED for this species).
At 25 C: 2.5 chirps/s; at 15 C: 1.25; at 11 C (a prairie night): 0.75; stop below ~9 C (UNVERIFIED).
Level: 60 dB SPL at 1 m for one male (UNVERIFIED, from ~5 cm and 90 dB scaled by spreading, SNIPPET-level memory), range
~16 m for one male; a ditch chorus is a bed. Recipe: K5 (carrier 4.7 kHz +-0.1, 4 pulses at 45 ms period shaped as raised
cosines, chirp 0.18 s, level jitter 1 dB); a chorus bed = N detuned K5 with chirp phases free-running, sector by sector.
Offline check: carrier 4.3-5.1 kHz; chirp rate within 10% of (T - 5) / 8; pulse modulation 20-30 Hz.

### B17. Grasshoppers (Melanoplus, band-wings, Carolina)

| Item | Value | Tag |
| --- | --- | --- |
| Stridulation | continuous buzz band 7-11 kHz centered ~8.7 kHz, AM striations ~40-50 per s; weak below 6 kHz (a Finnish July recording of unidentified species) | MEASURED (Commons, PD) |
| Crepitation | band-winged species (Arphia; Carolina grasshopper in flight) make crackling snaps, each a broadband click with most energy 3-8 kHz | SNIPPET (1969 Arphia study) |
| Slant-faced stridulation | broad spectra, often peaking above 20 kHz, so much is inaudible to us | SNIPPET (ZooKeys 2024, via L4) |
| Chorthippus curtipennis | a thesis section "Stridulation and Acoustics" exists with oscillograms; no values read | SNIPPET (McGill) |

Level: stridulation ~50 dB at 1 m, crepitation clicks ~65 dB peak at 1 m (both UNVERIFIED). The 8.7 kHz band is absorbed at
106 dB/km so a stridulator is heard to ~5 m; crepitation (3-8 kHz) reaches ~15 m.
Recipe: crepitation = K3 click stream: bursts of 15-40 clicks at 120-200 per s, fc 5 kHz Q 1.5, tau 0.5 ms, only while
a grasshopper is flying (a simple record: position and velocity, flight 1-3 s, every 5-20 s per animal within 8 m);
stridulation = K2 (fc 8.7 kHz, band 7-11 kHz, R 45/s) in 2-6 s phrases, daytime, sun > +20 degrees and T > 20 C.
Offline check: crepitation band 3-8 kHz; stridulation centroid 8-9.5 kHz.

### B18. Mosquitoes (sloughs, ditches at dusk and dawn)

| Item | Value | Tag |
| --- | --- | --- |
| Female wingbeat | Aedes vexans 377.6 +-26 Hz (n 714 recordings, 21 females); Culex tarsalis 395 +-112; Culex pipiens 408 +-41; Culex restuans 342 +-29; mated females, 23 C, 60% RH, optical sensor | OPENED (Scientific Reports 2021, PMC8113239) |
| Temperature | female fundamental rises about 8-13 Hz per C (Ae. aegypti) | SNIPPET |
| Males | higher flight tone (approx. 600 Hz vs 400 Hz in Ae. aegypti); not a biter, near swarms | SNIPPET (Cornell) |
| Harmonics | seven harmonics of the flight tone can be measured | SNIPPET (Ae. aegypti/albopictus) |

Level: a single biter at 10 cm ~30 dB SPL, i.e. audible only within ~0.3-0.5 m (UNVERIFIED); it matters only when the
camera is at a body or a bluff edge. Distance rule: a flier within 1.5 m of the listener gets a voice; otherwise nothing,
and a cloud at dusk is a faint band at 380 Hz plus harmonics (a bed with wide wander).
Schedule: dusk (sun +5 to -6 degrees) and dawn (-6 to +8), wind < 3 m/s, T > 12 C, within ~150 m of sloughs.
Recipe: K6 with a sawtooth at 380 Hz (+-1.5% wander at 3 Hz), harmonics 2-4 at -6/-12/-18 dB, bandpass 300-1500 Hz, level
rises as it nears (the 'whine' approach), glissando on a pass. Offline check: fundamental 350-420 Hz.

### B19. Cattle (drawn: `cattle.js` herds)

All numbers OPENED: Padilla de la Torre et al. 2015, Applied Animal Behaviour Science 163:58-68, a free-ranging
crossbred beef herd (Nottinghamshire; recorded at 8-30 m), pdftotext of the paper, Table 2.

| Parameter | Cow high-frequency call (HFC, loud) | Calf call | Cow low-frequency call (LFC, close contact) |
| --- | --- | --- | --- |
| Context | cow separated from her calf, precedes nursing | calf separated from the cow, precedes suckling | in the first 3-4 weeks, mother and calf close, mouth closed |
| Duration | 1.2 s | 1.4 s | 1.3 s |
| F0 start / mean / end | 94 / 153 / 145 Hz | 130 / 143 / 130 Hz | 76 / 81 / 80 Hz |
| F0 min / max | 91 / 199 Hz; peak at 74% of the call | 121 / 153 Hz; peak at 65% | 75 / 85 Hz |
| F0 modulation | 2.1 per s, +-97 Hz; AM 9.5 per s | 1.2 per s, +-46 Hz; AM 2.9 per s | 1.7 per s, +-10 Hz; AM 2.3 per s |
| Formants F1...F8 mean | 228, 645, 1073, 1478, 1889, 2319, 2743, 3181 Hz | 392, 1162, 1939, 2722, 3499, 4280, 5050, 5813 Hz | NA, 634, 1064, 1513, 1930, 2384, 2819, 3224 Hz |
| Formant spacing; vocal tract | 414 Hz; 42 cm | 764 Hz; 23 cm | 426 Hz; 41 cm |
| Energy quartiles Q25 / Q50 / Q75 | 173 / 291 / 596 Hz | 260 / 543 / 1103 Hz | 113 / 353 / 1227 Hz |
| Audibility | "clearly audible in the field" | similar to HFC | "noticeable by ear only within 8-10 m" |

Also: typical range 50-1,250 Hz with peak call energy 350-420 Hz; bulls bellow to ~114 Hz and bugle at 800-1,125 Hz
(L4, SOURCE). Calf age lowers formants over time (calves 1-52 days: formants fall with age).
Level (UNVERIFIED): HFC 100 dB SPL at 1 m (range ~1.2 km on a calm day); calf 90 dB (~420 m); LFC ~60 dB (the paper's
8-10 m audibility, assuming a ~40 dB threshold, UNVERIFIED), so LFC is a near-voice only, below the camera's reach.
Schedule (UNVERIFIED, from L4's "a call every few minutes per herd" and herd size): a herd of 30 pairs: HFC or calf calls
cluster when a cow and calf are apart; give 1 call per herd per 2-6 min at random, plus a reply from the calf within
1-3 s of a cow HFC 60% of the time; calls cluster at dawn and in the evening and are rarer in midday heat.
Recipe: K4 voiced. Glottal pulse (cosine, width 0.35) at F0(t): cow HFC F0 = 94 rising to 199 at 74% of the call then
falling to 145 (a smooth log curve, rise 0.89 s, fall 0.31 s); jitter 0.04%, FM 2.1 per s at +-8% depth (the paper's +-97 Hz
is the F0 excursion, so keep it); eight parallel bandpass formants at the cow's means, widths ~80-150 Hz for F1-F3 and
200 Hz above, with the formant frequencies rising slightly (nasal to open) over the first 0.3 s (UNVERIFIED shape); AM at
9.5 per s, depth 4 dB; noise 6%. Calf: F0 130 -> 153 at 65% -> 130; formants at the calf means; AM 2.9 per s.
Offline check: duration 1.0-1.5 s; F0 ridge 90 -> 200 -> 145 Hz +-10% at 0%, 74%, 100%; harmonic spacing equals F0; Q50
energy 250-350 Hz for the cow; formant peaks in the spectral envelope within +-12% of the table.

### Not specced (a Highway 1 listener also hears these; follow-up lane)

Mourning dove, western kingbird, brown-headed cowbird, Brewer's blackbird, American crow and black-billed magpie, marsh
and sedge wren, upland sandpiper, marbled godwit, Wilson's snipe (winnowing), willet, common nighthawk (dusk "peent"),
house sparrow near yards, Canada goose near water (a XC62728 background sound). Each is UNVERIFIED as a July
roadside sound; the first three to add by weight are the kingbird, the cowbird and the magpie/crow, since all call by day
along the highway.

## Part C: July at 50 degrees north

Place and date: 50.4 N, 104.6 W (the Highway 1 corridor near Regina), 15 July, Saskatchewan standard time (CST, UTC-6, no
daylight time). Computed with the NOAA solar-position formulas (UNVERIFIED, our arithmetic; the world's
`sunElevation` and azimuth are what the mixer reads, so the elevation column is the one to use).

| Event | Elevation | Clock (CST) |
| --- | --- | --- |
| Solar midnight, minimum | about -17.9 | about 01:05 |
| Nautical dawn | -12 | 03:20 |
| Civil dawn | -6 | 04:20 |
| Sunrise | 0 | 05:04 |
| Sun at +5 / +10 / +30 | | 05:48 / 06:22 / 08:30 |
| Solar noon, maximum | 61.2 | 13:04 |
| Sun at +30 / +10 / +5 | | 17:40 / 19:48 / 20:24 |
| Sunset | 0 | 21:06 |
| Civil dusk | -6 | 21:50 |
| Nautical dusk | -12 | 22:50 |

The sun stays within a degree of astronomical twilight all night (minimum -17.9 vs -18), so true dark never comes; the
sky glow is north all night. Near the horizon the sun moves 0.12 degree per minute, about 8.5 minutes per degree.
The fields params `sunElevation` 0-3 for sunset, and azimuth < 180 for morning, tell dawn from dusk.

### Dawn chorus and dusk, by sun elevation (all UNVERIFIED design values unless a tag is shown)

Principle: each species starts at a fixed light level before sunrise, the order is repeatable, and perch height and eye
size move the onset earlier (SNIPPET: All About Birds "Who sings first"; a 2007 Ecuador study and a Welsh study, Springer
2023; a Swiss alpine study found onset 77 to 2,793 s before sunrise, mean ~1,923 s). None of the retrieved studies covers
prairie grassland birds, so the onsets below are design values, not data (hole 3). A barn swallow in a city sang 2 h before
sunrise (OPENED, XC663434).

Activity a in [0, 1] multiplies the song or call rate (the singer count is thinned by the hash; a singer's own schedule
does not change). Columns: dawn onset elevation e_on (sun rising); the plateau where a is 1; midday floor; dusk plateau
and level; the evening end elevation. July factor scales every row (post-pairing decline): meadowlark and grassland
sparrows 0.5, blackbirds 0.8, ducks and coots 1.0, killdeer 1.0, gulls 1.0.

| Species | Dawn onset (deg) | Dawn plateau (deg) | Midday floor | Dusk plateau and level | Ends (deg) |
| --- | --- | --- | --- | --- | --- |
| Barn swallow (song) | -14 | -9 to +8 | 0.2 (chips only) | -2 to +8, 0.4 | -6 |
| Horned lark | -11 | -6 to +20 | 0.3 | +12 to -2, 0.4 | -8 |
| Meadowlark | -9 | -4 to +25 | 0.2 | +18 to -3, 0.5 | -7 |
| Savannah and clay-colored sparrow | -8 | -3 to +15 | 0.15 | +10 to -2, 0.35 | -5 |
| Vesper sparrow | -8 | -3 to +15 | 0.1 | +12 to -3, 0.7 (evening singer) | -6 |
| Red-winged blackbird | -7 | -2 to +30 | 0.3 | +20 to -2, 0.5 | -4 |
| Yellow-headed blackbird | -7 | -2 to +30 | 0.4 | +20 to -2, 0.5 | -4 |
| Killdeer, coot | any | any | 0.4 | 0.5 | any (floor 0.15 at night) |
| Sora, marsh calls | -12 | -8 to +5 | 0.2 | +5 to -8, 0.6 | -10 (a night floor 0.2) |
| Mallard, ducklings | -8 | -4 to +10 | 0.25 | +8 to -4, 0.6 | -6 |
| Swainson's hawk (scream) | +5 | +20 to +60 | 1.0 midday | +25 to +5 | -2 |
| Franklin's gull | +3 | +15 to +55 | 1.0 midday | +25 to +3 | -3 |
| Cattle | -4 | -4 to +12 | 0.25 | +10 to -2, 0.5 | -4 |
| Honey bee | +10 | +25 to +60 | the plateau | +25 to +10 | +8 (and T > 13 C) |
| Grasshopper | +20 | +30 to +60 and T > 20 C | the plateau | +30 to +15 | +10 |
| Mosquito (near water, wind < 3 m/s, T > 12 C) | -8 | -6 to +8 | 0 | +8 to -6, 1.0 | -9 |
| Field cricket (late July) | evening: sun < +10 | evening -4 to dawn -6 | 0 | | rising sun > +15, T > 9 C |

Time-line reading, July 15 (clock from the table above):
- 03:20-04:20 (-12 to -6): nautical to civil dawn. Swallow song and sora and killdeer calls; horned lark and meadowlark
  open at -11 to -9 (about 03:45-04:00); ducks start low.
- 04:20-05:04 (-6 to 0): the main burst: meadowlark, sparrows, blackbirds in full voice, RWBL/YHBL checks, cattle and
  sloughs awake; in July the volume is about half a June chorus.
- 05:04-08:30 (0 to +30): song thins fast after ~2 h (a ~0.3 level by +30); the hawks start screaming from +5; gull
  flocks begin to range; bees and butterflies begin at +10 when T allows.
- 08:30-17:40 (+30 to 61 to +30): the midday floor: a meadowlark every so often, hawk and gull voices, killdeer, grasshopper
  stridulation and crepitation in warm grass, bee hum over canola, a cow now and then.
- 17:40-21:06 (+30 to 0): a second, smaller chorus; vesper sparrow at its best; blackbirds roost; cattle drift to water.
- 21:06-22:50 (0 to -12): dusk: blackbirds and sparrows stop by about -4 to -6; mosquitoes at sloughs; the first crickets
  from late July; sora and duck calls; killdeer and nighthawk (UNVERIFIED) overhead.
- 22:50-03:20: the short twilight night: crickets (late July), killdeer and coot calls, a coyote now and then
  (UNVERIFIED), mosquitoes only with calm.
The world's `birds.js` thins birds out between -2 and -6 degrees (the "out" factor); keep the sound's gates compatible
with that, or the bird is silent while visible. Swainson's hawk, gulls and swallows are drawn by `birds.js` and gated by it;
unseen singers use this table.

## Part D: build plan and holes

**Order (fits SYNTHESIS milestones).**
- M5: K1 + K3 generators in the mixer (kind 5), note tables in `src/audio/species.js` (data only), `scene.js` unseen-singer
  hash and the activity function. First voices in this order, each with Matt listening: hawk scream (cleanest, best
  carrier), meadowlark, red-winged song and check, barn swallow chips and song, killdeer, Franklin's gull, then yellow-headed,
  sparrows and horned lark. S-A8: compare K1+K2 against one Farnell-syrinx variant of the meadowlark gurgle only.
- M6: K5 cricket and K6 bee as kind 6; class x sector beds for the cricket chorus and bee hum; mosquito near-voice.
- M9: K4 voiced for cattle (HFC then calf), coot, mallard and the duckling bed; grasshopper crepitation with it.

**Holes filed (fill or ignore with a reason; none silently dropped).**
1. Per-bee flight level and the canola hum level; per-species source levels other than the red-winged blackbird
   (Brackenbury 1979, J Exp Biol 78:163, Table 1 lists dB at 1 m for 18 European species; paywalled, not read; the Brumm
   et al. 2025 J Ornithology dataset has source levels for 17 European songbirds, 59.8-87.6 dB(A) mean song amplitude).
   Next: open the Dryad dataset and the arXiv 2409.10957 per-species table; or take one calibrated field measurement.
2. All MEASURED contours are single recordings from outside Saskatchewan (Plains states, California). Next: SK
   recordings from xeno-canto (the horned lark XC191985 and XC160395, coots XC192186 and XC163731 are SK and are in this
   lane's list) analyzed the same way, and one pass over meadowlark and vesper song types for a repertoire.
3. Dawn-chorus onsets for prairie species are not from data. Next: a prairie dawn-song paper (not found by search) or
   our own pass over a long CC dawn recording from the Plains.
4. The Swainson's juvenile begging call (a thin, repeated "kleee", Commons XC493363) and the Franklin's gull colony call
   mix were not analyzed.
5. Grasshopper species identification: no Saskatchewan Melanoplus or Camnula spectrum found (SINA covers crickets and
   katydids only). Our band is one Finnish July recording.
6. Cricket timing in Saskatchewan (dusk vs night, first adults) and the G. pennsylvanicus pulse structure (our recording
   shows 25 pulses/s and 0.22 s chirps; the Ontario lab 17 pulses/s and 0.11 s at 28 C) disagree; verify with a field
   recording at a known temperature.
7. Cattle level at 1 m, and the herd call schedule, are not measured.
8. Pitch-shifted copies of our recordings could clear an offline fit, but nothing here ships audio: all numbers above
   are model parameters.

## Sources

Opened (page or PDF text read, or recording metadata read)
- Padilla de la Torre, Briefer, Reader, McElligott, Acoustic analysis of cattle (Bos taurus) mother-offspring contact calls from a source-filter theory perspective, Applied Animal Behaviour Science 163 (2015) 58-68, Table 2. https://ecology.nottingham.ac.uk/tomreader//assets/pdf/Padilla de la Torre-mother-offspring contact calls cattle-2015.pdf (OPENED, pdftotext)
- Patricelli, Dantzker, Bradbury, Differences in acoustic directionality among vocalizations of the male red-winged blackbird, Animal Behaviour 76 (2008) 1389-1401, Table 1. https://patricellilab.faculty.ucdavis.edu/wp-content/uploads/sites/147/2014/12/Patricelli-Directionality-of-RWBB-songs-AB-2008.pdf (OPENED, pdftotext)
- Singing Insects of North America, Gryllus pennsylvanicus. https://orthsoc.org/sina/489a.htm (OPENED)
- Gryllus pennsylvanicus call parameters in Ontario males, PLoS One 8 (2013) e69247. https://pmc.ncbi.nlm.nih.gov/articles/PMC3720581 (OPENED, first 100k characters)
- Mosquito wingbeat frequencies by optical sensor, Scientific Reports 2021. https://pmc.ncbi.nlm.nih.gov/articles/PMC8113239 (OPENED, Table 1)
- Wikipedia: Yellow-headed blackbird, Swainson's hawk, Franklin's gull, Sora. https://en.wikipedia.org/wiki/Yellow-headed_blackbird and the others (OPENED)
- Recordings, with their ID3 metadata: xeno-canto downloads `xeno-canto.org/{id}/download` for the XC numbers in the table; Wikimedia Commons for XC254455, XC177729 (xeno-canto IDs mirrored), XC137775, XC128396, XC137740, XC134866, XC134871, Field cricket Gryllus pennsylvanicus.ogg, Grasshoppers.ogg. Licenses CC BY, CC BY-SA or public domain; analysis only. https://xeno-canto.org/364809 (pattern)
- Our own arithmetic (UNVERIFIED): sun position by NOAA formulas; range tables from the L4 absorption row; the bee area integral.

Snippets (not opened)
- Birdfact and National Geographic Western meadowlark; Audubon field guides for meadowlark, yellow-headed blackbird and others. https://www.birdfact.com/birds/western-meadowlark
- Horn and Falls 1988, Repertoires and countersinging in western meadowlarks; Condor v091n01 p208; Lanyon song repertoires. https://sora.unm.edu/sites/default/files/journals/condor/v091n01/p0208-p0210.pdf
- Auk 88:839 barn swallow vocal behavior (1971); Condor 86:433 (1984). https://sora.unm.edu/sites/default/files/journals/auk/v088n04/p0839-p0855.pdf
- Wilkins et al. 2018 barn swallow song dataset (warble and rattle terms). https://figshare.com/articles/Data_and_Song_Files_for_Global_song_divergence_in_barn_swallows_Hirundo_rustica_exploring_the_roles_of_genetic_geographic_and_climatic_distance_in_sympatry_and_allopatry_/5866926
- Savannah sparrow song structure: Kent Island studies (Lohr et al. 2013; Wheelwright). https://www.bowdoin.edu/profiles/faculty/nwheelwr/pdf/wheelwright-savs-cultural-evol-2013.pdf
- Brackenbury 1979, J Exp Biol 78:163; Brumm et al. 2025 (J Ornithology) and arXiv 2409.10957 on source levels. https://arxiv.org/html/2409.10957v1 (the arXiv page was opened: wren 87, blackcap 88, wood pigeon 85 dB at 1 m derived by our subtraction of 11 dB; European species)
- Brewer's sparrow and vesper sparrow song rates after pairing, Wilson Journal of Ornithology. https://www.tandfonline.com/doi/ref/10.1676/20-00068
- Dawn chorus: Who sings first (All About Birds); Springer J Ornithology 2023; Swiss alpine study. https://www.allaboutbirds.org/news/?p=16332
- Aedes aegypti flight tone, temperature coupling and harmonics (Cornell; PubMed 7966173). https://pubmed.ncbi.nlm.nih.gov/7966173/
- Honey bee sound: UCANR, American Bee Journal, JEB 211:686. https://cob.silverchair.com/jeb/article-pdf/211/5/686/1265860/686.pdf
- Grasshopper crepitation and stridulation: Arphia 1969; ZooKeys 2024; McGill thesis on Chorthippus curtipennis. https://groups.csail.mit.edu/mac/projects/psyche/76/76-280.html

Unverified (general knowledge or inference, no source read)
- All species level numbers except the red-winged blackbird; all densities; all dawn-chorus onsets and activity curves; cricket and bee level; the K1-K6 synthesis defaults and note-table gains beyond the measured contours; the schedule structures for hawks, gulls, killdeer, swallows, cattle and coots.
