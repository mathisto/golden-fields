# Prairie power lines: how they look, 5 m to 2 km

Research lane, 2026-12-04. Numbers first. Tags: **OPENED** (read the primary text), **SNIPPET** (search-result line only),
**COMPUTED** (our arithmetic, inputs named), **UNVERIFIED** (memory or reasoning, no source). Code compared: `src/powerlines.js`
(108 lines), `src/state.js:204-206`. `src/roadside.js` draws no poles (grep). `docs/research/landcover/02-farmyards-lines.md` 2.5 already
holds SaskPower's "40-45 ft, ~90 m, 0.5 m inside the allowance" (OPENED there); not repeated except where it changes a number.
Two of the sources are US (NRECA/RUS staking manual, AESO study is Alberta); SaskPower publishes no construction standard, so
anything from RUS is "the same class of line", not proven SaskPower.

## 0. Findings that change the code (read this first)

Pixel scale used below: `state.js:58` fov 30 deg vertical over 1440 px = **0.364 mrad/px** (COMPUTED). Real size / distance /
0.000364 = pixels.

1. **Our pole is 1-2 m too tall and too fat at the top.** `powerlines.js:18` `H = 12.5` m above ground; a 40-45 ft pole set 6.0-6.5 ft
   deep (RUS Table 5.15, OPENED) stands **10.4 m (40 ft) or 11.7 m (45 ft)** above ground (COMPUTED). The cylinder (`:41`) is r 0.13
   top, r 0.17 base: 0.26 / 0.34 m. A class 4 pole is 21 in round at the top and 33.5 in at the groundline (RUS Table 5.8, OPENED):
   **0.17 m top, 0.27 m groundline** (COMPUTED, circumference / pi). Class 5: 19 in / 31 in = 0.154 / 0.251 m. Fix: `H` 10.4 with
   a per-pole 10.4/11.7 pick, r 0.085 top, r 0.135 at the ground. A visibly thinner pole also sells the wire scale.
2. **Our wire is 2.4x too thick near and ~2 px, not 1 px, far.** `:72` half-width `max(0.012, 0.00035 d)` makes a 24 mm ribbon to 34 m,
   then 0.7 mrad = **1.9 px** at every range (COMPUTED), against the comment "one pixel". Real 1/0 ACSR is 10.1 mm and 3/0 is 12.7 mm
   (SNIPPET, Southwire/Prysmian tables), i.e. 1 px at **28 m** and 0.09 px at 300 m (COMPUTED). Use half-width `max(0.005, 0.00018 d)`
   and fade alpha by `trueWidth / drawnWidth` beyond 28 m, as the turbine note does for blades.
3. **No neutral conductor, no insulators, no transformer, no guy, no ground-wire strip.** `:54-75` hangs three equal wires at
   +-1.25 m with the middle +0.45 m up. A North American 25 kV line carries a multi-grounded **neutral 4 ft (1.2 m) below the primary**
   (RUS staking manual, OPENED); SaskPower buys ACSR in 1/0 and 3/0 and a wood moulding "for ground wire" (SaskPower approved list
   2017, OPENED). Items 3-5 of section 3 are the near-range cues and are the whole of LEDGER item 8.
4. **Most poles are single-phase, with no crossarm.** SaskPower builds "single-phase overhead or underground" for low demand and
   three-phase only for higher demand (SaskPower FAQ, OPENED in landcover 2.5). Our poles all carry a 2.8 m three-wire arm
   (`:51`). Beside a grid road a bare pole with one top pin and a neutral below should be the majority; the arm should be the
   minority (UNVERIFIED split; propose 60% single-phase, 30% three-phase, 10% with a transformer or guy at the pole).
5. **The crossarm is the right size and the best far cue; keep it.** SaskPower lists a 6 x 6 x 9 ft wood arm and a 10 ft 3-pin arm
   (OPENED), so 2.74-3.05 m. Ours is 2.8 x 0.11 x 0.11 (`:51`); make the section 0.15 (6 in). At 2 km the arm is 3.8 px long
   (COMPUTED): the T is what survives.
6. **Sag is about 1.7x a cool day's and ~1.3x a hot day's.** `:67` sag = 0.016 x span = 1.44 m at 90 m. RUS states a 60 F final sag
   of "2.7 ft or less in a 325-foot span" (OPENED) = 0.82 m in 99 m = **0.0083 of span** (COMPUTED). Hot (120 F) is larger, perhaps
   0.011-0.012 (UNVERIFIED; ACSR thermal growth). Use **0.010 +- 0.002** per span, and let the neutral (smaller wire, 6.6 mm) sag a little more.
7. **Color: our brown is the new-pole color; most poles on a prairie are gray.** `:28` 0x6b5a48. Untreated wood goes gray in
   6-12 months and "an attractive silvery-grey" where microbial activity is low (Evans, Wood Preservation Canada "Weathering of
   Wood", OPENED); SaskPower says a pole is 30-35 years untreated and over 60 with maintenance (OPENED), so most of the 1.2 million
   are decades old. Propose a three-way tint (section 2); the near cue is the vertical checks and a darker groundline zone, not the hue.
8. **Orange guy markers are a pure far-range color accent.** Every guy gets an 8 ft x 1.25 in orange, reflective-taped guard
   (SaskPower approved list, OPENED). 2.4 m orange at 300 m is 22 px tall and 0.3 px wide (COMPUTED); it reads as a short orange tick
   at corners and dead ends only. Cheap: a thin orange quad at each corner/end pole.
9. **Spans and offsets are fine; the jitter is too regular.** Span 90 m (landcover), jitter +-2 m (`:99`). Real spans are set by
   clearance and terrain: RUS ruling span 325 ft (99 m) with the level-ground maximum 431 ft (131 m) for 35 ft poles (OPENED). Use
   +-15% (60-120 m) and correlate with hills. Offset: a municipal policy puts poles "no closer than 31.5 feet from the centre of the
   existing road allowance" (RM of Gull Lake policy 400-32, OPENED), 9.6 m; a 66 ft allowance is 10.06 m to the edge (landcover),
   so on a grid road the pole stands at the fence line, 5-6 m past the gravel shoulder (COMPUTED). Highway offset stays `poleOffset` 18.

## 1. Line types by road

| Type | Voltage | Structure | Where | Source |
|---|---|---|---|---|
| Rural distribution, single-phase | 14.4/25 kV (UNVERIFIED for the 14.4) | one wood pole, 40-45 ft, one top pin, neutral below | farm service, low-demand grid roads; the most common line beside a grid road | SaskPower FAQ ("distribution at 25 kV and below ... single-pole structures typically made of wood") OPENED; split UNVERIFIED |
| Rural distribution, three-phase | 25 kV | same pole, one crossarm (9 or 10 ft) or pole-top pin + arm | "higher demand" areas; SaskPower "aims to build 3-phase power lines within road allowances" | SaskPower engage FAQ, SNIPPET (landcover); arm sizes OPENED |
| Distribution along a highway | same | same poles at the allowance edge, a permit is needed for any utility in a provincial right-of-way | Hwy 1 line one side, crosses now and then | permit text SNIPPET (saskatchewan.ca); one-side rule UNVERIFIED |
| Transmission 72 kV | 72 kV | wood H-frame (two poles, cross brace) or single pole, shield wire on rebuilds | crosses highways; follows quarter-section lines, not roads | SaskPower: "transmission 72-230 kV ... structures tall and mostly made of metal" OPENED; "72 kV Tisdale-Prairie River" OPENED |
| Transmission 138 kV | 138 kV | wood H-frame, 65 ft poles in the AESO study, "H-frame structures that can span approximately 200 m", 30 m easement, shield wire | rebuilds of old 72 kV lines | SaskPower Tisdale what-we-heard, OPENED; AESO study (Alberta) 65 ft, 220 m, OPENED; single pole with 60-65 ft and 120-150 m "to reflect common usage in road allowance applications", OPENED |
| Transmission 230 kV | 230 kV | **steel H-frame**, single circuit, 40 m right-of-way | new builds, Melfort-Lanigan; "230 kV will use steel H-frame" | SaskPower 2010 description OPENED; engage FAQ OPENED (40 m, H-shaped) |

Lattice towers: only "mostly made of metal" for transmission is sourced; we found no SaskPower lattice dimension or photo text
(UNVERIFIED). Skip lattice; the H-frame (wood at 72/138, steel at 230) is the prairie look. Heights: 138 kV 65 ft pole less 8.5 ft
setting (RUS Table 5.15 for 65 ft, OPENED) = **56.5 ft = 17.2 m**; 240 kV 70 ft less 9 ft = 61 ft = **18.6 m** (COMPUTED from AESO
lengths). Phase spacing and H-pole gap UNVERIFIED (propose 5 m between poles, three arms/conductors in a horizontal row on a
brace line).

## 2. The pole

| Item | Value | Tag |
|---|---|---|
| Species allowed (CSA O15, CSA O80) | lodgepole pine, jack pine, white pine, western red cedar, interior and coastal Douglas fir, western larch, yellow cypress, ponderosa and red pine | OPENED: Wood Preservation Canada specifier guide 2025 |
| Treatments allowed | penta (PCP), creosote, CCA, ACZA, copper naphthenate, ACQ-C/D, CA-B | OPENED, same |
| Cedar butt-only (thermal) treatment | western red cedar and yellow cypress only: treated section is the buried part "extending just above the ground line" | OPENED, same |
| SaskPower: pole count, penta | "over 1.2 million" poles (page); ~800,000 penta-treated of 1 million+ (a 2022 item) | OPENED (count); SNIPPET (penta, CTV) |
| Dominant species in SK | lodgepole pine and cedar | UNVERIFIED |
| Life | 30-35 years untreated, over 60 with inspection and groundline treatment; inspected for decay and carpenter ants; 120,000 poles in 2026 | OPENED: saskpower.com/woodpoles |
| Length / above ground | 40 ft: 34 ft = 10.4 m; 45 ft: 38.5 ft = 11.7 m; 50 ft: 43 ft = 13.1 m | COMPUTED from RUS Table 5.15 (OPENED) |
| Class 4, 40 ft | top 21 in = 0.17 m dia; groundline 33.5 in = 0.27 m; groundline is 6 ft from the butt | OPENED RUS Table 5.8 (ANSI O5.1 class); CSA O15 equality UNVERIFIED |
| Class 5, 40 ft | top 19 in = 0.154 m; groundline 31 in = 0.251 m | OPENED, same |
| Class 4, 45 ft | top 21 in; groundline 34.8 in = 0.281 m | OPENED, same |
| Taper above ground (class 4, 40 ft) | (0.271 - 0.170) / 10.4 = **0.0097 m/m** | COMPUTED |
| Lean | most within 0.5 deg; old and dead-end poles 1-3 deg; ours +-0.34 deg (`:102`) | UNVERIFIED |
| Ground-line look | dark soil/treatment-stained zone to ~0.5 m, longitudinal checks 1-3 cm wide on weathered poles, a white fungal/gray band below | UNVERIFIED; checks as "severe checking" of weathered wood OPENED (Evans) |
| Pole brand / tag | a burned brand (class, length, owner, species/treatment, plant) ~10 ft from the butt = ~1.2 m above the ground, plus a utility inspection tag; BC Hydro tags carry a pre-populated number | brand height UNVERIFIED; tags SNIPPET (BC Hydro, Ameren) |
| Ground wire | one bare copper/aluminum wire to the neutral, covered by a wood moulding, 10 ft long pieces, light wood color | OPENED (item 22700, SaskPower list) |

**Color.** No measured albedo found for weathered pole wood (searched; only qualitative gray). Fresh penta wood is dark brown to
olive-brown (UNVERIFIED). Propose, all UNVERIFIED and to be calibrated against `reference/` photos: new (15%, set within ~10 years)
0x5a4636; mid (35%) 0x6e6155; old (50%) a silver-gray 0x8a857b, the ground zone 0.6x darker, checks drawn as 3 dark vertical lines per
pole in the normal. Our 0x6b5a48 is Y ~0.107 linear (COMPUTED), equal to the "mid" bucket.

## 3. Hardware at the pole top

| Item | Value | Tag |
|---|---|---|
| Crossarm, three-phase | 6 x 6 in x 9 ft wood (0.15 x 0.15 x 2.74 m); 10 ft 3-pin arm (3.05 m); wood; no fiberglass item on the list | OPENED, SaskPower list 2017 |
| Arm gain | a 12 x 6 x 6 in wood gain notch in the pole for the arm | OPENED (item 13286) |
| Arm braces | 1 1/4 x 32 in galvanized flat brace (angled, one each side, ~0.8 m long); 72 in bow brace for double arms | OPENED (items 11932, 11872) |
| Pin insulator | porcelain pin type, 15 kV ANSI class 55-5 (a ~0.18-0.2 m tall bell, ~0.15 m wide) | class OPENED; size and color UNVERIFIED |
| Insulator color | porcelain: brown (iron-oxide glaze) or gray, gray the common US glaze; polymer: gray | SNIPPET (glaze reference, forum); SaskPower choice UNVERIFIED |
| Deadend | 25 kV suspension composite insulator, clevis/tongue end (K-Line KL-28 family), preformed deadend on 1/0 and 3/0 ACSR | OPENED (items 22924, 20175, 20178) |
| Conductor ties | preformed "super top" ties, yellow (1/0) and black (3/0) | OPENED (items 29766, 29768); visual scale ~0.3 m, ignore |
| Single-phase config | one pin on the pole top, neutral on a spool/rack 1.2 m below | RUS A1.1/B1.11/C1.11 assemblies named OPENED; geometry UNVERIFIED |
| Three-phase config | one arm, conductors at ~44 in horizontal separation | RUS VC1.11 24.9/14.4 kV, 44 in OPENED (Table 4.8); center pin on the pole top or all three on the 3-pin arm |
| Vertical neutral spacing | **4 ft** between neutral and primary | OPENED (staking manual) |
| Neutral and phase clearance | basic ground clearance 20 ft phase, 18 ft neutral; staking adds 1 ft | OPENED, Table 2.1 |
| Cutout | 27 kV, 125 kV BIL, 100 A, loadbreak or standard fuse cutouts, on an arm bracket (a tilted gray/brown cylinder ~0.5 m long) | OPENED (items 21262, 13532) |
| Arrester | 18 kV riser-pole arrester (a gray stack ~0.3 m) | OPENED (item 80218) |
| Pole-top transformer | 25-50 kVA typical on a farm; a gray can ~0.65-0.9 m tall x ~0.5 m dia, 210-250 kg for 25 kVA; mounted ~0.5 m under the arm; one every few poles near a yard | weight SNIPPET (outline table 210-250 kg); height/diameter UNVERIFIED; color UNVERIFIED |
| Transformer count | 651 (Strasbourg) to 2,350 (Shaunavon) rural overhead units per service area | OPENED (woodpoles page) |
| Yard light | a luminaire on a pole arm over a farmyard, 100-150 W sodium or LED; SaskPower yard-light spec not found | UNVERIFIED |
| Guy wire | 5/16 in steel, 1:1 lead (45 deg) from 31.75 ft up a 40 ft pole to 32 ft out: 9.7 m up, 9.7 m lead; 1:2 lead 16 ft | OPENED (SaskPower list item 19516; RUS Table 7.1) |
| Guy parts | fiberglass strain insulator (red 15,000 lb / blue 22,500 lb), orange 8 ft guard with reflective tape | OPENED (items 13815, 13822, 13416) |
| Anchor | screw anchor 8 in or 11 5/16 in helix with a 1 in x 7 ft rod; visible only as a rod and eye at the ground | OPENED (items 10137, 10143, 10156) |
| Where guys go | corners, dead ends, junctions, heavy transformer banks; "minimize corner structures, anchors and guy wires" | OPENED (Tisdale); placement UNVERIFIED |

## 4. Conductors

| Item | Value | Tag |
|---|---|---|
| Phase (3-phase) | 3/0 ACSR "Pigeon" 6/1, 12.7 mm (0.501 in), 230 lb/1000 ft; or 1/0 "Raven", 10.1 mm (0.398 in), 145 lb/1000 ft | SNIPPET (Southwire spec 80100 via search); sizes on SaskPower list OPENED |
| Neutral | 2 ACSR typical, 6.6 mm | UNVERIFIED (RUS example uses 2 ACSR neutral OPENED; diameter from memory) |
| Color | bare ACSR is dull gray aluminum, brightening as the oxide builds then dulling to ~mid-gray | UNVERIFIED |
| Span | SaskPower ~90 m (landcover OPENED); RUS ruling 325 ft = 99 m; level-ground maximum 431 ft = 131 m; hills push it to 692 ft (211 m) | OPENED (RUS Table 2.1), COMPUTED conversions |
| Sag | 60 F final <= 2.7 ft in 325 ft = 0.82 m in 99 m; at 90 m: 0.82 x (90/99)^2 = **0.68 m** cool; hot 0.9-1.1 m | OPENED limit; COMPUTED scaling (sag ~ span squared); hot UNVERIFIED |
| Design tension | 1292 lb (45.3%) for a 2 ACSR | OPENED, Table 2.1 |
| Transmission | 138 kV: 477 kcmil Hawk (AESO study), a shield wire on the rebuild | OPENED |
| Sky vs land | thin conductors silhouette dark against bright sky; against a gold field in sun they brighten to a pale gray line; flicker and breakup beyond ~28 m unless coverage-faded | UNVERIFIED; pixel numbers COMPUTED |

## 5. Layout and road geometry

| Item | Value | Tag |
|---|---|---|
| Road allowance | 66 ft = 20.1 m (post-1881 surveys), 99 ft in the older 1871-80 ones | OPENED (landcover 01) |
| Pole offset, grid road | at least 31.5 ft (9.6 m) from the allowance center; at the fence line, 0.5 m inside the edge | OPENED (Gull Lake 400-32; landcover 2.5) |
| Pole offset, highway | at the right-of-way edge; Hwy 1 ROW width not sourced; our `poleOffset` 18 m | UNVERIFIED |
| Which side | "environmental impact, landscape and terrain, road allowance location and other services" decide; SaskPower builds in the allowance whenever possible, easements otherwise | OPENED (SaskPower FAQ) |
| Spacing | 90 m +-15% on a 3-phase/1-phase line; 120-150 m for a 138 kV single pole in an allowance; 200 m on a 138 kV H-frame | SaskPower, AESO, OPENED |
| Crossing a road | the line crosses at ~90 deg with the two poles 1 span apart; neighbors "graded" up about 5 ft each span to the crossing pole; crossing clearance above the road ~ 5.5-6 m | grading OPENED (RUS); road clearance UNVERIFIED |
| Corners | at a section-line corner the line turns 90 deg on a guyed pole; farmyard service drops off a single pole | UNVERIFIED |
| Inspection | poles are inspected by the 100,000; decayed ones get a stub/reinforcement, crossarms replaced, wildfire protection added | OPENED (woodpoles page) |

## 6. What reads at each distance (pixels at 0.364 mrad/px, COMPUTED)

| Feature (size) | 10 m | 40 m | 300 m | 2 km |
|---|---|---|---|---|
| Pole height 10.4 m | off-frame (>1400 px) | 714 px | 95 px | 14 px |
| Pole width, top 0.17 m | 47 px | 12 px | 1.6 px | 0.23 px |
| Pole width, groundline 0.27 m | 74 px | 18 px | 2.5 px | 0.37 px |
| Crossarm length 2.74 m | 753 px | 188 px | 25 px | 3.8 px |
| Crossarm thickness 0.15 m | 41 px | 10 px | 1.4 px | 0.2 px |
| Pin insulator 0.18 m | 49 px | 12 px | 1.6 px | 0.25 px |
| Conductor 10.1 mm | 2.8 px | 0.7 px | 0.09 px | 0.014 px |
| Transformer 0.5 x 0.8 m | 137 x 220 px | 34 x 55 px | 4.6 x 7 px | 0.7 x 1.1 px |
| Guy marker 2.4 m x 0.032 m | 660 x 9 px | 165 x 2 px | 22 x 0.3 px | 3.3 x 0.04 px |

Ranked cues (what to draw, in order of payoff):

1. **Pole as a thin dark vertical with a crossarm T, to 2 km.** The row of poles in perspective is the cue; at 2 km the pole is 14 px
   tall, the arm a 4 px tick. Keep their silhouette crisp and never let them alias: widen to 1 px and fade coverage.
2. **Wires as a coverage-faded line, not a 1.9 px black ribbon** (finding 2). At 40 m to 300 m the wire is the thing that breaks up.
3. **Pole color variation (gray vs brown) and a transformer can** at 300 m to 2 km: a 5 x 7 px blob at 300 m, 1 px at 2 km, the
   one far farmstead tell. Put it at the pole nearest a yard.
4. **Insulators and arm braces** from 40 m in (12 px insulators, braces diagonal 0.8 m): the "hardware" read that LEDGER item 8
   says only shows at range today. Draw brown/gray bells and two diagonal braces under the arm.
5. **Pole checks, groundline stain, ground-wire strip, brand** at 5-40 m: the only things that stop a pole looking like a
   brown tube up close. Normal-map checks and a dark groundline band; a 10 cm light wood strip up the road side.
6. **Guys with orange markers** at corners and dead ends: orange accent visible 5-300 m.
7. **Sag asymmetry and span irregularity**: a 0.7-1.1 m sag reads as a gentle smile at every range; make it per-span.

## 7. What we did not find

- Measured RGB or albedo of weathered distribution poles, porcelain brown vs gray choice, pole-top transformer outline
  dimensions and paint, and the SaskPower yard-light spec. The SaskPower overhead construction standard (an SEP/LS number) was not
  found, so every construction detail rests on RUS (US) or the approved-materials list. Phase spacing and H-frame pole gap for the
  72/138 kV lines are UNVERIFIED. Closest calibration for color: Matt's own photos in `reference/`.
- SaskPower distribution voltage 14.4/25 kV is the common 25 kV class (UNVERIFIED for SaskPower specifically; the list's 27 kV cutouts
  and 25 kV deadends OPENED are consistent).

## Sources

- SaskPower approved material 2017: https://saskpower.com/-/media/saskpower/accounts-and-services/service-requests/turnkey/list-turnkey-approved-material.pdf
- SaskPower, Building distribution power lines FAQ (2021): https://www.saskpower.com/Our-Power-Future/Infrastructure-Projects/Construction-Projects/Current-Projects/Rural-Infrastructure-Investments/-/media/AF91AEF5E757467A893BFBA40D16CEC6.ashx
- SaskPower wood poles: https://www.saskpower.com/woodpoles
- SaskPower Tisdale-Prairie River: https://saskpower.com/-/media/saskpower/our-power-future/construction-projects/guide-construction-tisdale-prairieriver-what-we-heard.pdf
- SaskPower Melfort-Lanigan FAQ: https://engage.saskpower.com/melfort-and-lanigan-area-reinforcement-project/faqs
- SaskPower 230 kV description (2010): https://iaac-aeic.gc.ca/050/documents_staticpost/46277/89411/02-Appendix_A-SaskPower_description_Nov30_2010.pdf
- NRECA, Simplified Staking Manual for Overhead Distribution Lines: https://www.cooperative.com/programs-services/bts/Documents/Reports/SimplifiedStakingManual.pdf
- AESO/CANA High Voltage, loading and cost comparison (2016): https://www.aeso.ca/assets/Uploads/S2-Loading-Cost-Comparison.pdf
- Wood Preservation Canada, Specifier Guide Utility Poles 2025: https://woodpreservation.ca/wp-content/uploads/2025/03/Specifier-Guide-Utility-Poles-2025.pdf
- Wood Preservation Canada, Weathering of Wood (Evans): https://woodpreservation.ca/wp-content/uploads/2022/07/WEATHERING-OF-WOOD.pdf
- RM of Gull Lake, policy 400-32: https://rmgulllake.ca/wp-content/uploads/2023/11/Policy-400-31-to-32-Roads-Pipelines-and-Powerpoles.pdf
- Southwire ACSR spec 80100 (via search): https://cabletechsupport.southwire.com/tile/23/spec/80100/?country=CA
