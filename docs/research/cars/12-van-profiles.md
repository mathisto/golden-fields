# Research lane 12: minivan and cargo van side-profile control points

Scope: replace the lane 5 proportion guesses in `LIGHT[3]` (minivan) and `LIGHT[4]` (cargo van) in `src/cars/kits.js` with numbers we measured off dimensioned vector drawings and checked against manufacturer spec sheets. Written 2026-12-02. Coordinates as in lane 11: d is meters back from the front bumper face, z is meters above the road, y is half-width from the centerline. Nothing under `src/` was touched.

## Legend

Evidence labels (same as lane 11): **OPENED** (fetched and read), **SNIPPET** (search summary only), **MEASURED-FROM-DRAWING** (traced off a scaled drawing, method below), **DERIVED** (arithmetic on OPENED or MEASURED inputs), **UNVERIFIED** (a guess or recollection).

## 1. Sources

| ID | Source | Used for | Status |
|---|---|---|---|
| S1 | Ford 2025 Transit Technical Specifications PDF (fromtheroad.ford.com; curl got 403, WebFetch saved the PDF and we ran `pdftotext -layout`), "Exterior dimensions" table, cargo van columns | every Transit number in 3.1 | OPENED |
| S2 | Ford "2014 Transit StackUp" PDF (ophelia.sdsu.edu mirror of Ford's launch kit): a photo composite with printed heights 110.2 / 100.8 / 83.2 in and wheelbases 129.9 / 147.6 in | confirms the 147.6 in wheelbase and the roof-height ladder; the medium roof is 100.8 in on the 2014 body versus 101.3 in on the 2025 sheet | OPENED |
| S3 | Ram ProMaster 2024 brochure PDF (autoipacket CDN, 45 pages), "Specifications" table and tire option list; a second Ram ProMaster brochure PDF (same CDN, model year not stated in its text) agrees on the heights and lengths | ProMaster 159 in high roof body height, length, width, openings, LT225/75R16 | OPENED |
| S4 | dimensions.com scaled vector drawings (SVG, side, front, rear and plan on one sheet, overall length, width, height and wheelbase printed on each): Ford Transit Van XL (598 cm, WB 376 cm, 252 cm tall), Ford Transit Van (559 cm, WB 330 cm, 209 cm), Chrysler Pacifica (517 x 202 x 178, WB 309), Toyota Sienna (517 x 199 x 174, WB 306), Honda Odyssey (516 x 199 x 174, WB 300), Ram ProMaster Van LWB Extended (600 x 204 x 264, WB 404). The site tags every page "Under Development"; the drawings are third-party CAD-style line art, not manufacturer files | all profile traces | OPENED (SVGs downloaded and rendered) |
| S5 | Toyota pressroom 2021 Sienna page (pressroom.toyota.com/toyota-sienna-2021/) | Sienna length, width, heights, wheelbase, track | OPENED |
| S6 | Guide Auto Web, "Minivans Are Back" (2025-07-21): Canadian H1 2025 sales Sienna 6,475, Pacifica 5,451, Grand Caravan 3,291, Kia Carnival 3,126, Odyssey 2,682 | which minivan is the Canadian best seller | OPENED |
| S7 | Ford Authority Canada Transit deliveries (Q2 2024: 4,045; H1 2024: 6,858) and goodcarbadcar.net Canada commercial vans 2021 (Transit 14,329 vs Sprinter 4,072) | which cargo van is the Canadian best seller | SNIPPET |
| S8 | Chrysler Pacifica dimensions on cars.com, autoblog.com, edmunds.com (length about 204.3 in, width 79.6 in, height 69.9 to 71 in, wheelbase 121.6 in, ground clearance 5.1 to 5.4 in, width with mirrors 90.4 in); the autoblog page itself returned 403 | Pacifica overall numbers | SNIPPET |
| S9 | Honda Odyssey 2025 on auto123.com and guideautoweb.com (length 5,212 to 5,251 mm, height 1,767 to 1,768 mm, wheelbase 3,000 mm, track 67.3 / 67.2 in) | Odyssey overall numbers | SNIPPET |
| S10 | Mercedes-Benz Sprinter Body and Equipment Guideline 2024-9 (mbvans.com and the dam.oneweb.mercedes-benz.com redirect): 403 for curl and for WebFetch. Autoblog 2021 Sprinter 2500 standard roof 144 in (length 233.5 in, body height 96.3 in, ground clearance 8.0 in) | Sprinter deltas | UNVERIFIED (BEG), SNIPPET (autoblog) |
| S11 | Ford Transit Body Builders Layout Book (fordpro.com/upfit/publications, script-rendered, no static link) and the Ram ProMaster upfitter guide: not reachable. The NHTSA-hosted 2025 General BBLB (48 pages) is generic: text search found no Transit cowl, belt or side drawings. We did not page through its figures | would have given cab, cowl and ground-line dimensions | UNVERIFIED |
| S12 | Toyota Canada, Chrysler Canada and Honda Canada spec PDFs with front and rear overhang | overhang, tire sizes | not found |

**Method.** Each SVG was rendered with headless Chrome at 4x (4000 px wide, about 3.9 to 4.6 px per cm), thresholded, and read per column (top and bottom profile) and per row (front, rear and plan widths). The horizontal scale comes from the printed overall length (first to last dark pixel of the side view). Checks: Transit XL height read 2.513 m against 2.52 printed; length scale and the printed 376 cm wheelbase agree within 1.3%; the Pacifica reads 1.769 m (roof rails, antenna excluded) against 1.78 printed; the Sienna reads 1.767 m against 1.770 m OPENED with rails. Stroke thickness adds about 0.005 m to every edge. Interior lines (belt, door seams, glass, lamps) were read off the same renders with a 0.1 m by 0.25 m overlay grid. Error: plus or minus 0.02 m on profile points, plus or minus 0.03 m on interior lines. Where the drawing disagrees with a manufacturer number we use the manufacturer number (3.1, 3.2) and say so. The scratch scripts live in the session scratchpad only.

## 2. Which vehicles

**Minivan: Toyota Sienna (primary), Chrysler Pacifica (variant).** Canadian H1 2025 sales (S6, OPENED): Sienna 6,475, Pacifica 5,451, Grand Caravan 3,291, Carnival 3,126, Odyssey 2,682. Sienna leads; the Pacifica body is shared with the Voyager and sold as a Grand Caravan, so its silhouette matters nearly as much. The two profiles agree within 0.05 m on every point except the nose, so `LIGHT[3]` is the Sienna and section 2.5 gives the Pacifica as a drop-in alternate. The Odyssey is a delta only.

**Cargo van: Ford Transit 148 in wheelbase, medium roof (primary).** Transit deliveries in Canada were 4,045 in Q2 2024 and 6,858 in H1 2024, and 14,329 in 2021 against 4,072 for the Sprinter (S7, SNIPPET). Mercedes publishes no Canadian numbers and we found none for the ProMaster, so "Transit is the leader" rests on SNIPPET evidence. It is also the only one of the three whose full spec table we opened, with the 148 in medium-roof column.

## 3. Cargo van

### 3.1 Ford Transit 148 in wheelbase ("Long") medium roof, cargo van (S1, OPENED, inches converted at 0.0254)

| Item | Value | Label |
|---|---|---|
| Wheelbase | 147.6 in = 3.749 m | OPENED |
| Overall length | 235.5 in = 5.982 m | OPENED |
| Overall height, cargo van / passenger van | 101.3 in = 2.573 m / 99.2 in = 2.520 m | OPENED |
| Width without mirrors / with mirrors / mirrors folded | 81.3 / 97.4 / 83.2 in = 2.065 / 2.474 / 2.113 m | OPENED |
| Track front / rear | 68.2 / 68.6 in = 1.732 / 1.742 m | OPENED |
| Front overhang / rear overhang | 40.3 / 47.6 in = 1.024 / 1.209 m (sum with wheelbase gives 235.5) | OPENED |
| Load height at the rear sill, curb | 28.7 in = 0.729 m | OPENED |
| Rear cargo door opening | 61.7 in wide x 64.9 in high = 1.567 x 1.648 m | OPENED |
| Side cargo door opening (sliding or hinged) | 51.2 in wide x 63.0 in high = 1.300 x 1.600 m | OPENED |
| Cargo floor length (front) / belt length / height max | 143.7 / 133.6 / 72.0 in | OPENED |
| Turning circle | 48.5 ft | OPENED |
| Wheels | 16 in (steel or alloy, SRW; DRW 16 in heavy duty) | OPENED |
| Tire size | UNVERIFIED. 235/65R16C gives r = 0.356 m, 225/75R16 gives 0.372 m; the drawing reads 0.369 m including stroke. We use r 0.365 | MEASURED, size UNVERIFIED |
| Ground clearance, approach, departure | not in S1 | not found |
| Roof ladder, same sheet (cargo van) | low 82.2 / 82.9, medium 101.3, high 109.6, extended high 110.4 in | OPENED |

The drawing we trace (S4, "Transit Van XL") is a passenger van at 99.2 in. Its printed 598 cm and 376 cm wheelbase match the OPENED 5.982 m and 3.749 m, and its 252 cm matches the passenger-van height, so the silhouette is the 148 in medium roof. The cargo van is 0.053 m taller (2.573 vs 2.520, both OPENED): we add that along the roof ramp (3.3). We did not find the cause; it could be the cargo springs or a roof vent.

### 3.2 Measured features (Transit XL drawing, d and z in m)

| Feature | d | z | Label |
|---|---|---|---|
| Front axle center | 1.00 (OPENED front overhang 1.024; use 1.02) | 0.37 | MEASURED, OPENED |
| Rear axle center | 4.80 on the drawing (OPENED 1.024 + 3.749 = 4.773; use 4.77) | 0.37 | MEASURED, OPENED |
| Tire outer radius | | 0.369 | MEASURED |
| Hood leading edge (nose corner) | 0.07 | 0.95 | MEASURED |
| Hood top | 0.2 / 0.4 / 0.6 / 0.8 | 1.245 / 1.33 / 1.39 / 1.42 | MEASURED |
| Cowl, windshield base | 0.8 | 1.42 | MEASURED |
| Windshield rake | 0.8 to 1.6 | 1.42 to 2.13, slope 0.89, about 41 deg from horizontal | MEASURED |
| Windshield top (header, a small step in the line) | 1.58 | 2.08 to 2.13 | MEASURED |
| Roof ramp (passenger van, then + 0.053 for the cargo van, see 3.3) | reaches flat at 2.8 | 2.51 passenger, 2.573 cargo | MEASURED, DERIVED |
| Front door | 1.14 to 2.31 (front cut line to rear cut line) | | MEASURED |
| Front door glass | 1.26 to 2.18 | bottom 1.25 at the front, 1.40 at the rear; top 2.03 | MEASURED |
| Sliding door (curb side) | 2.31 to 3.84 | seam vertical | MEASURED |
| Upper sliding-door track slot, visible on the body side | 3.84 to 5.36 | 1.30 to 1.34 | MEASURED |
| Lower guide, a step under the sill | 2.8 to 3.7 | 0.27 to 0.30 | MEASURED |
| Door handles (front and sliding) | 1.75 to 2.0 and 2.45 to 2.75 | 1.15 to 1.2 | MEASURED |
| Body-side crease lines | 1.5 to 4.6 | 0.80 (lower) and 1.2 to 1.3 (upper) | MEASURED |
| Wagon glass band (a cargo van has solid panels here) | 2.46 to 5.49 | 1.43 to 2.14 | MEASURED |
| Rocker, sill bottom | 1.5 to 4.2 | 0.27 to 0.29 | MEASURED |
| Front fascia bottom | 0.06 / 0.2 / 0.4 | 0.365 / 0.31 / 0.285 | MEASURED |
| Rear bumper bottom | 5.38 / 5.63 / 5.98 | 0.316 / 0.334 / 0.376 | MEASURED |
| Roof, flat | 2.8 to 5.7 | 2.513 passenger, 2.573 cargo | MEASURED, OPENED |
| Rear top corner (radius about 0.1) | 5.70 to 5.83 | 2.51 to 2.48 | MEASURED |
| Rear face | 5.83 at z 2.2, 5.88 at 1.3, 5.93 at 0.85, 5.95 at 0.4 | leans back 3.3 deg toward the bottom | MEASURED |
| Door mirror head | 1.19 to 1.33 (center 1.26) | 1.22 to 1.57 (center 1.40), lateral reach 1.237 (OPENED 97.4 in over mirrors) | MEASURED, OPENED |

Plan half-widths (plan view, scale 3.833 px/cm; the body is 1.019 and the fender flares 1.032, OPENED 2.065 m width gives 1.032): d 0: 0.22, 0.02: 0.40, 0.05: 0.63, 0.10: 0.71, 0.15: 0.78, 0.20: 0.83, 0.30: 0.92, 0.40: 0.96, 0.50: 0.99, 0.70: 1.014, 0.90: 1.032, 1.5 to 4.0: 1.019, 5.0: 1.032, 5.5: 1.019, 5.8: 1.011, 5.9: 0.954 (rear corner, the last 0.08 m hidden by the extension line). MEASURED.

Front and rear sections (front view and rear view, the box behind the cab is visible at all heights): half-width 1.03 at z 0.8 to 1.0, 0.946 at z 1.6, 0.886 at z 2.0, 0.866 at 2.1, 0.787 at 2.4, 0.68 at the top corner z 2.47. Tumblehome about 7 deg from vertical over the whole box. Lower body: 0.99 at z 0.3, 1.019 at z 0.5. MEASURED.

### 3.3 Side top line, Transit 148 medium roof, cargo van

Traced from the XL drawing (passenger van), then z + 0.053 smoothly over the roof ramp (d 1.6 to 2.8) so the roof lands at the OPENED 2.573. The ramp shape between 1.6 and 2.8 is DERIVED.

| d | z | Point |
|---|---|---|
| 0.00 | 0.69 | front bumper face |
| 0.03 | 0.75 | |
| 0.06 | 0.88 | |
| 0.08 | 1.01 | hood leading edge |
| 0.12 | 1.14 | |
| 0.20 | 1.245 | |
| 0.40 | 1.33 | |
| 0.60 | 1.39 | |
| 0.80 | 1.42 | cowl, windshield base |
| 1.00 | 1.59 | |
| 1.20 | 1.77 | |
| 1.40 | 1.95 | |
| 1.60 | 2.13 | windshield top |
| 1.80 | 2.30 | roof ramp (drawing 2.265 plus 0.035) |
| 2.00 | 2.41 | (drawing 2.369 plus 0.04) |
| 2.20 | 2.485 | |
| 2.40 | 2.535 | |
| 2.60 | 2.56 | |
| 2.80 | 2.573 | roof flat |
| 5.70 | 2.573 | roof rear edge |
| 5.78 | 2.56 | |
| 5.83 | 2.50 | |
| 5.86 | 1.90 | rear face, leaning back |
| 5.90 | 1.30 | |
| 5.94 | 0.80 | |
| 5.98 | 0.45 | bumper bottom corner |

Hood leading edge is 0.95 to 1.08 m: a short, tall hood (0.8 m long, cowl at 1.42, 0.35 m above the hood front). Compare the sedan's 0.74 and the pickup's 1.13.

### 3.4 `LIGHT[4]`, ready to paste

```js
  // cargo van: Ford Transit 148 in wheelbase, medium roof (12-van-profiles.md section 3). L, axles, w at the body,
  // height and openings are OPENED (Ford 2025 spec PDF); the profile is MEASURED off the dimensions.com Transit XL
  // drawing (wagon, 99.2 in), with the cargo van's +0.053 m roof added along the ramp (DERIVED). r is the measured
  // 0.365 (tire size UNVERIFIED). gh 0.36 is the measured grille height (z 0.75 to 1.11). Tail lamps and headlamps
  // sit where lightVehicle() puts them (ybl-based), not where the van has them: see section 5.
  4: { L: 5.98, r: 0.365, gh: 0.36, axles: [1.02, 4.77],
    yr: [[0, 0.69], [0.03, 0.75], [0.06, 0.88], [0.08, 1.01], [0.12, 1.14], [0.2, 1.245], [0.4, 1.33], [0.6, 1.39], [0.8, 1.42], [1.0, 1.59],
      [1.2, 1.77], [1.4, 1.95], [1.6, 2.13], [1.8, 2.3], [2.0, 2.41], [2.2, 2.485], [2.4, 2.535], [2.6, 2.56], [2.8, 2.573], [5.7, 2.573],
      [5.78, 2.56], [5.83, 2.5], [5.86, 1.9], [5.9, 1.3], [5.94, 0.8], [5.98, 0.45]],
    ybl: [[0, 0.66], [0.03, 0.72], [0.06, 0.85], [0.08, 0.98], [0.12, 1.1], [0.2, 1.21], [0.4, 1.3], [0.6, 1.36], [0.8, 1.39], [1.3, 1.27], [2.2, 1.4], [2.35, 1.2], [3.5, 1.19], [5.9, 1.17]],
    ysh: [[0, 0.5], [0.2, 0.7], [0.9, 0.74], [5.9, 0.8], [5.98, 0.6]],
    yb: [[0, 0.45], [0.06, 0.365], [0.2, 0.31], [0.4, 0.285], [0.55, 0.277], [4.3, 0.27], [5.38, 0.316], [5.98, 0.376]],
    w: [[0, 0.3], [0.02, 0.4], [0.05, 0.63], [0.1, 0.71], [0.15, 0.78], [0.2, 0.83], [0.3, 0.92], [0.4, 0.96], [0.5, 0.99], [0.7, 1.014], [0.9, 1.032],
      [1.5, 1.019], [4.0, 1.019], [5.0, 1.032], [5.5, 1.019], [5.8, 1.011], [5.9, 0.954], [5.98, 0.9]],
    wr: [[0, 0.5], [0.5, 0.82], [1.0, 0.84], [1.6, 0.8], [2.6, 0.78], [5.7, 0.78], [5.98, 0.7]],
    side: [[1.3, 2.2]], top: [[0.8, 1.6]], creases: [0.8, 1.6, 2.8, 5.7, 5.83] },
```

Notes on the entry. `ybl` holds the door glass bottom (1.25 at the front of the door rising to 1.40 at its rear, 2.2), then drops to a box-side value of 1.19 to 1.17 behind the door: the ring math keeps the half-width at about 0.985 w at the belt and lets it narrow to `wr` at the roof, which reproduces the measured box tumblehome (1.03 at z 1.0, 0.946 at 1.6, 0.886 at 2.0, 0.787 at 2.4) within 0.01 m. `wr` 0.78 is the half-width at the roof corner (z 2.40 on the rear view). The cargo van has no side glass behind the cab doors, so `side` covers only the cab door (d 1.3 to 2.2). The rear doors (a full-height barn pair) are the rear face itself; we draw no door seam, which the loft cannot do.

### 3.5 Variants and deltas

**Transit extended length (263.9 in = 6.703 m, OPENED).** Same cab, wheelbase and roof; the rear overhang grows from 47.6 to 76.0 in (1.209 to 1.930 m). Take `L: 6.70`, keep every point at d up to 5.7 and move the rear points back 0.72 m (roof rear edge 6.42 to 6.55, rear face to 6.70). The old `LIGHT[4]` (L 6.7, axles [0.95, 4.2]) combined the extended length with a short wheelbase: its wheelbase was 3.25 m and its rear overhang 2.5 m, neither of which any Transit has.

**Transit roof heights (OPENED).** Low 82.9 in (2.106 m), medium 101.3 in (2.573 m), high 109.6 in (2.784 m), extended-length high 110.4 in (2.804 m). A low roof has no ramp: the windshield top (1.6, 2.13) is the roof (the cargo low roof sits at 2.106, drawing 2.088 for the 130 in wheelbase). The high roof carries the medium roof's ramp up 0.21 m further; its front section and cab are identical (UNVERIFIED shape of the high-roof ramp; no high-roof drawing traced).

**Ram ProMaster 159 in wheelbase, high roof (S3 OPENED, S4 MEASURED).** Overall length 236.3 in = 6.002 m, body height 102.1 in = 2.593 m, width 82.1 in = 2.085 m without mirrors and 112.4 in = 2.855 m with mirrors extended, wheelbase 159 in = 4.039 m (the model name; the table lists it by name), side door opening 47.1 x 69.0 in (1.196 x 1.753 m), rear door opening 61.7 x 70.5 in (1.567 x 1.791 m), load floor "an impressively low 21 inches" (0.533 m), tires LT225/75R16 (r 0.372 m). Measured on the LWB Extended drawing (600 cm, 404 cm wheelbase): front axle at d 0.94 and rear axle at d 4.98 (so overhangs 0.94 and 1.02 m; the Transit's are 1.02 and 1.21), tire center z 0.367. The drawing reads 2.645 m tall against 2.593 OPENED (2% high); the z values below are the drawing's, multiply by 0.98 for the OPENED height. Top line: (0,0.56) (0.04,0.72) (0.08,0.875) (0.1,0.94) (0.15,1.00) (0.2,1.10) (0.3,1.23) (0.4,1.28) (0.6,1.32) cowl at about 0.65, then a steep straight windshield (0.8,1.48) (1.0,1.66) (1.2,1.84) (1.4,2.01) (1.6,2.22) (1.8,2.42) (2.0,2.63), roof flat 2.645 from d 2.0 to 5.75, rear (5.75,2.62) (5.80,2.55) (5.85,2.29) (5.9,2.00) (5.95,1.88) (6.0,0.41). Compared with the Transit: the ProMaster's hood is lower (1.30 vs 1.42), the cowl 0.15 m nearer the nose, the windshield and roof ramp one steep 43 to 45 deg line that reaches the roof at d 2.0 (Transit 2.8), and the rear face leans back 6.5 deg from the top corner (5.75) to the bumper (6.0) over the full height, where the Transit's is 3.3 deg. Body half-width 1.035 at z 0.7 to 0.9, 0.973 at z 1.8, 0.896 at z 2.4, 0.79 at the top corner z 2.62. Cab door seam at d 2.14, sliding door seam at d 3.60, upper track slot at z 1.33 to 1.40 from d 3.62 to 5.14, lower step at z 0.43 to 0.62 from d 1.58 to 4.42, tail lamps z 0.95 to 1.40 (side view, center about 1.15).

**Mercedes Sprinter 144 in (not modeled).** S10 is unreachable (403), so no Sprinter drawing was traced. SNIPPET only: 144 in wheelbase length 233.5 in (5.93 m), standard-roof body height 96.3 in (2.446 m), ground clearance 8.0 in (0.203 m); the 2024 Body and Equipment Guideline (SNIPPET) notes the high roof is listed with the 170 in wheelbase only ("D03 High roof 170 only"), so a 144 in high-roof Sprinter may not exist for current model years: UNVERIFIED. The Sprinter has the shortest, most vertical nose of the three (UNVERIFIED, from the usual photos; not traced). Since Mercedes publishes no Canadian numbers (S7), we treat it as the rarest of the three and let the Transit shape stand in.

### 3.6 Distinctive in silhouette (cargo van)

- Short, tall hood: 0.8 m long, 1.42 m at the cowl, 0.35 m above its own front edge; the A-pillar and windshield are one 41 deg line from d 0.8 to 1.6.
- The roof ramp: after the windshield top at d 1.6 the roof keeps climbing for a further 1.2 m (0.45 m rise) to 2.573 m; most of the van's profile is a flat roof 2.8 to 5.7 m, 3 m long.
- Near-vertical rear doors: the rear face leans back only 3.3 deg (Transit) or 6.5 deg (ProMaster); both have a square top corner (radius about 0.1 m) and no hatch slope.
- Body lines: a lower crease at z 0.80 runs from d 1.5 to 4.6 across both arches; the upper line at z 1.2 to 1.3 behind the door is the slider's upper track slot (d 3.84 to 5.36).
- Mirrors: big arm mirrors standing out to 1.237 m half-width (2.474 m over mirrors, OPENED), at z 1.22 to 1.57; the van's body is 2.065 m, so the mirrors add 0.2 m on each side.
- Sliding door on the curb side only (a left-side slider exists as an option, UNVERIFIED), 1.53 m wide with its frame.

## 4. Minivan

### 4.1 Toyota Sienna (XL40, 2021 on), S5 OPENED unless noted

| Item | Value | Label |
|---|---|---|
| Overall length | 203.7 in = 5.174 m | OPENED |
| Overall width | 78.5 in = 1.994 m | OPENED |
| Overall height with / without roof rails | 69.7 in = 1.770 m / 68.5 in = 1.740 m | OPENED |
| Wheelbase | 120.5 in = 3.061 m | OPENED |
| Track front / rear | 67.7 / 68.5 in = 1.720 / 1.740 m | OPENED |
| Front overhang | 0.96 m = 37.8 in | MEASURED (not printed anywhere we opened) |
| Rear overhang | 5.174 - 0.96 - 3.061 = 1.153 m = 45.4 in | DERIVED |
| Ground clearance | 6.3 in = 0.160 m (6.9 on one trim) | SNIPPET (KBB, iSeeCars); drawing front lip at z 0.17 agrees |
| Tire | r 0.365 m measured; 235/55R19 gives 0.370. Sizes by trim (LE 17 in, Platinum 20 in standard per S5): UNVERIFIED | MEASURED, size UNVERIFIED |
| Width over mirrors | not found | not found |
| Cowl (hood top at the windshield base) | 1.17 m at d 1.0 | MEASURED |
| Windshield | base (1.0, 1.17), top (1.85, 1.59), 29 deg from horizontal | MEASURED |
| Beltline (glass bottom) | 1.12 at d 1.76, 1.16 at 2.45, 1.19 at 3.5, 1.20 at 4.5 (rises 0.08 front to rear) | MEASURED |
| Roof | panel about 1.74, rails to 1.767 at d 3.0 to 3.8; 1.66 at d 2.0, 1.71 at 2.4 (a long, gradual header) | MEASURED, OPENED height |
| Doors | front door d 1.43 to 2.50; sliding door 2.50 to 3.78 at the belt, rear edge leaning forward to 3.50 at the sill | MEASURED |
| Glass | front door 1.5 to 2.45 (z 1.12 to 1.59), slider window 2.62 to 3.50 (z 1.2 to 1.6), quarter window 3.80 to 4.56 (z 1.28 to 1.55) | MEASURED |
| Door handles | front 2.19 to 2.47, slider 2.55 to 2.83, z about 1.05 | MEASURED |
| Sliding door track | none visible; the guide is hidden in the sill and the quarter panel. The slider cut line (3.78 at the belt, 3.50 at z 0.30) is the only evidence | MEASURED, track UNVERIFIED |
| Rocker bottom | 0.22; front lip 0.17 at d 0.5; rear bumper bottom 0.26 at d 4.6 to 0.32 at 5.14 | MEASURED |
| Mirror head | d 1.55 to 1.77, z 1.05 to 1.28 | MEASURED |
| Roof spoiler tip | d 4.85, z 1.62 | MEASURED |
| Backlight | from (4.85, 1.62) to (5.04, 1.25), 63 deg from horizontal | MEASURED |

Scale caveat: the printed 306 cm wheelbase and the 517 cm length do not agree on the drawing (the drawing's axles read 3.02 m apart on the length scale, 1.3% short). We use the length scale for every d here and place the axles by the OPENED wheelbase; the effect is at most 0.04 m.

Plan half-widths (MEASURED, 0.997 body, OPENED 1.994 m width): d 0.02: 0.30, 0.05: 0.61, 0.10: 0.70, 0.15: 0.77, 0.20: 0.83, 0.30: 0.90, 0.40: 0.94, 0.50: 0.96, 0.70: 0.98, 0.90 to 1.1: 0.99, 2.0 to 3.5: 0.983, 4.0: 1.0 (handles), 4.5: 0.98, 4.8: 0.92, 5.0: 0.85, 5.15: 0.40, 5.17: 0.23.

Front section (front view): half 0.98 at z 0.3 to 0.4, 1.0 at z 0.8, 0.971 at z 1.0, 0.848 at z 1.3, 0.815 at 1.4, 0.78 at 1.5, 0.745 at 1.6, 0.725 at 1.65, 0.683 at 1.70, 0.58 at the roof top (1.75). Tumblehome about 22 deg from vertical over the glass (0.85 to 0.70 across z 1.3 to 1.68). MEASURED.

### 4.2 Side top line, Sienna (MEASURED, d and z in m)

| d | z | Point |
|---|---|---|
| 0.00 | 0.55 | nose face |
| 0.04 | 0.90 | hood leading edge |
| 0.10 | 0.97 | |
| 0.20 | 1.03 | |
| 0.30 | 1.065 | |
| 0.50 | 1.12 | |
| 0.70 | 1.15 | |
| 0.90 | 1.167 | |
| 1.00 | 1.173 | cowl, windshield base |
| 1.20 | 1.27 | |
| 1.40 | 1.386 | |
| 1.60 | 1.49 | |
| 1.85 | 1.59 | windshield top |
| 2.00 | 1.66 | header, a long curve |
| 2.40 | 1.71 | |
| 2.80 | 1.74 | |
| 3.00 | 1.76 | roof (rails) |
| 3.80 | 1.76 | |
| 4.20 | 1.74 | |
| 4.40 | 1.74 | roof rear edge, spoiler begins |
| 4.85 | 1.62 | spoiler tip, backlight top |
| 5.05 | 1.25 | backlight bottom |
| 5.08 | 1.15 | tail lamp top |
| 5.12 | 0.70 | |
| 5.17 | 0.42 | bumper |

### 4.3 `LIGHT[3]`, ready to paste (Toyota Sienna)

```js
  // minivan: Toyota Sienna (12-van-profiles.md section 4). L 5.17, the width, the OPENED wheelbase 3.061 (axles
  // 0.96 and 4.02) are Toyota's press numbers; the profile, belt, glass, widths and r 0.365 are MEASURED off the
  // dimensions.com Sienna drawing (+-0.02 m); overhang is measured, ground clearance 0.16 is SNIPPET. The roof 1.76
  // includes the rails (OPENED 1.770 with, 1.740 without). The Pacifica alternate is in section 4.5.
  3: { L: 5.17, r: 0.365, axles: [0.96, 4.02],
    yr: [[0, 0.55], [0.04, 0.9], [0.1, 0.97], [0.2, 1.03], [0.3, 1.065], [0.5, 1.12], [0.7, 1.15], [0.9, 1.167], [1.0, 1.173], [1.2, 1.27], [1.4, 1.386],
      [1.6, 1.49], [1.85, 1.59], [2.0, 1.66], [2.4, 1.71], [2.8, 1.74], [3.0, 1.76], [3.8, 1.76], [4.2, 1.74], [4.4, 1.74], [4.85, 1.62], [5.05, 1.25],
      [5.08, 1.15], [5.12, 0.7], [5.17, 0.42]],
    ybl: [[0, 0.5], [0.04, 0.87], [0.1, 0.94], [0.3, 1.035], [0.6, 1.1], [1.0, 1.14], [1.4, 1.1], [1.76, 1.12], [2.45, 1.16], [3.5, 1.19], [4.5, 1.2],
      [4.85, 1.19], [5.05, 1.17], [5.12, 0.68], [5.17, 0.4]],
    ysh: [[0, 0.35], [0.2, 0.7], [1.0, 0.8], [4.8, 0.8], [5.17, 0.38]],
    yb: [[0, 0.31], [0.1, 0.22], [0.5, 0.17], [0.7, 0.18], [1.5, 0.22], [4.5, 0.22], [4.7, 0.25], [5.0, 0.29], [5.17, 0.32]],
    w: [[0, 0.3], [0.05, 0.6], [0.1, 0.7], [0.2, 0.83], [0.3, 0.9], [0.4, 0.94], [0.5, 0.96], [0.7, 0.98], [1.0, 0.99], [3.0, 0.985], [4.0, 0.995],
      [4.5, 0.98], [4.8, 0.92], [5.0, 0.85], [5.1, 0.62], [5.17, 0.3]],
    wr: [[0, 0.5], [0.5, 0.78], [1.0, 0.8], [1.85, 0.72], [2.4, 0.7], [4.5, 0.7], [4.9, 0.64], [5.1, 0.5], [5.17, 0.45]],
    side: [[1.5, 2.45], [2.62, 3.5], [3.8, 4.56]], top: [[1.0, 1.85], [4.85, 5.05]], creases: [1.0, 1.85, 4.85, 5.05] },
```

### 4.4 Chrysler Pacifica (variant; S8 SNIPPET overall numbers, profile MEASURED off the dimensions.com Pacifica drawing)

SNIPPET: length 204.3 in (5.189 m), width 79.6 in (2.022 m), height 69.9 to 71 in (1.78 to 1.80 m), wheelbase 121.6 in (3.089 m), track 68 to 69 in (1.73 to 1.75 m), ground clearance 5.1 to 5.4 in (0.13 to 0.137 m), width over mirrors 90.4 in (2.296 m). Drawing printed: 517 x 202 x 178 cm, wheelbase 309 cm. Measured on the drawing: front axle d 1.00 (so front overhang 0.99 m, rear 1.10), tire center z 0.375, r 0.37 (235/65R17 gives 0.368, UNVERIFIED size). Features: cowl (1.15, 1.175), windshield top (2.05, 1.63), windshield 27 deg from horizontal (flatter than the Sienna's 29), roof 1.77 with rails, spoiler and tailgate glass top (4.82, 1.66), backlight to (5.07, 1.16), rear face (5.10, 0.60), bumper to 5.19. Belt 1.09 at d 2.0, 1.20 at 3.5, 1.22 at 4.3. Door seams: front door 1.45 to 2.53, sliding door 2.53 to 3.68 at the belt (3.50 at the sill), glass front door 1.45 to 2.5, slider 2.65 to 3.55, quarter 3.75 to 4.6. Rocker 0.20, front lip 0.21, rear bumper bottom 0.235 at d 4.4 to 0.38 at 5.19. Body half-width 1.0 (0.994 to 1.008 at z 0.3 to 0.8; 1.017 at d 4.0), roof corner 0.66 at z 1.70, 0.734 at 1.6, 0.813 at 1.4, 0.849 at 1.3. Handles z 0.98 to 1.0, a body crease line along z 0.95 to 1.0 from d 1.5 to 4.4 (the sliding door handle sits on it).

Pacifica `LIGHT[3]` alternate:

```js
  3: { L: 5.19, r: 0.37, axles: [1.0, 4.09], // Pacifica: profile MEASURED (dimensions.com), L and wheelbase SNIPPET (cars.com, edmunds)
    yr: [[0, 0.52], [0.04, 0.65], [0.08, 0.7], [0.12, 0.82], [0.15, 0.9], [0.2, 0.93], [0.3, 0.97], [0.4, 1.0], [0.6, 1.06], [0.8, 1.11], [1.0, 1.15],
      [1.15, 1.175], [1.3, 1.26], [1.5, 1.37], [1.7, 1.47], [1.9, 1.565], [2.05, 1.63], [2.4, 1.71], [2.8, 1.755], [3.0, 1.767], [3.4, 1.77], [3.8, 1.76],
      [4.2, 1.735], [4.5, 1.7], [4.82, 1.66], [4.87, 1.49], [4.97, 1.325], [5.07, 1.16], [5.1, 0.6], [5.19, 0.53]],
    ybl: [[0, 0.5], [0.04, 0.62], [0.1, 0.72], [0.15, 0.87], [0.3, 0.94], [0.6, 1.03], [1.0, 1.12], [1.15, 1.14], [1.5, 1.1], [2.0, 1.1], [2.5, 1.12],
      [3.5, 1.2], [4.3, 1.22], [4.85, 1.2], [5.07, 1.15], [5.1, 0.58], [5.19, 0.52]],
    ysh: [[0, 0.4], [0.2, 0.7], [1.0, 0.8], [4.8, 0.85], [5.19, 0.45]],
    yb: [[0, 0.36], [0.06, 0.21], [0.6, 0.205], [1.5, 0.2], [3.9, 0.2], [4.4, 0.235], [5.0, 0.325], [5.19, 0.38]],
    w: [[0, 0.3], [0.05, 0.49], [0.1, 0.62], [0.15, 0.73], [0.2, 0.81], [0.3, 0.89], [0.4, 0.925], [0.5, 0.96], [0.7, 1.0], [1.1, 1.01], [3.5, 1.01],
      [4.0, 1.015], [4.5, 0.99], [4.8, 0.92], [5.0, 0.85], [5.1, 0.7], [5.19, 0.3]],
    wr: [[0, 0.5], [0.5, 0.78], [1.15, 0.8], [2.05, 0.72], [2.5, 0.7], [4.5, 0.7], [4.85, 0.64], [5.1, 0.55], [5.19, 0.5]],
    side: [[1.45, 2.5], [2.65, 3.55], [3.75, 4.6]], top: [[1.15, 2.05], [4.82, 5.07]], creases: [1.15, 2.05, 4.82, 5.07] },
```

### 4.5 Honda Odyssey (delta only)

SNIPPET numbers (S9): length 5.21 to 5.25 m, height 1.767 m, wheelbase 3.000 m, track 67.3 / 67.2 in. Drawing printed 516 x 199 x 174, wheelbase 300 cm. Measured top line: (0.1,0.88) (0.3,0.99) (0.5,1.07) (0.7,1.12) cowl about 1.0 (1.16) windshield (1.2,1.26) (1.4,1.37) (1.6,1.47) (1.8,1.56) (2.0,1.64) (2.2,1.68), roof 1.73 at d 2.8 to 3.8, (4.4,1.70). Its hood is 0.05 to 0.09 m lower at the nose than the Sienna's and its roof 0.03 m lower; front half-width at z 1.3 is 0.868 (Sienna 0.848), at 0.9 0.992. The windshield rake is 30 deg. Within tracing error the three minivans differ by under 0.1 m everywhere, so one entry covers the class.

## 5. Lamps, mirrors, and what the kit code does with them

Lateral offsets are half-widths from the centerline; heights are lamp centers. All MEASURED-FROM-DRAWING (the drawings show lamp housings, not lit area), plus or minus 0.03 m.

| Vehicle | Headlamp | Tail lamp | Mirror head |
|---|---|---|---|
| Transit (148 medium) | center z 1.09 (side view 0.97 to 1.21), lateral 0.83; housing about 0.31 wide x 0.2 high; fog lamps z 0.55, lateral 0.83 | tall vertical strips in the rear pillars, side view z 0.75 to 1.40 (center about 1.08), lateral about 0.90 (UNVERIFIED reading of the rear view: two outlines at the corners); small bumper reflectors z 0.44, lateral 0.72 | d 1.26, z 1.40, lateral reach 1.237 (OPENED over-mirror width 2.474 m) |
| Sienna | thin LED sliver along the hood edge, center z 0.90, lateral 0.67; foglamp pocket z 0.40 to 0.70 | wide wrap, z 0.95 to 1.14 (center 1.02), lateral 0.21 to 0.86 (center 0.54) | d 1.55 to 1.77, z 1.05 to 1.28 |
| Pacifica | center z 0.85 (0.78 to 0.93), lateral 0.64, housing 0.36 x 0.18 | z 1.0 to 1.2 (center 1.10), lateral 0.46 to 0.84 (center 0.65) | d 1.6 to 1.7, z 1.1 to 1.28 |
| ProMaster 159 | center z 1.10 to 1.15, lateral 0.69 | side view z 0.95 to 1.40 (center 1.15), lateral about 0.88 (UNVERIFIED) | d 1.2, z 1.2 to 1.55 |

**Finding for the kit code.** `lightVehicle()` places the head lamp at `lateral = lin(w, 0.1) - 0.2` and `z = lin(ybl, 0.1) - 0.1`, and the tail lamp at `lin(w, L - 0.1) - 0.14` and `lin(ybl, L - 0.1) - 0.08`. With the measured, rounder noses, `w(0.1)` is 0.71 (Transit), 0.70 (Sienna), 0.62 (Pacifica), so the head lamps would land at lateral 0.51, 0.50 and 0.42, against the measured 0.83, 0.67 and 0.64. The rear works acceptably (Transit 0.81 against 0.90; Sienna 0.48 against 0.54). The head lamp height lands at 0.95 (Transit, measured 1.09), 0.84 (Sienna, 0.90), 0.62 (Pacifica, 0.85). The cheapest root-cause fix is two optional fields per entry, `hl: [lateral, z]` and `tl: [lateral, z]`, used when present, so these lamps do not depend on how round the nose is; that touches `src/`, so we propose it and did not do it. If we get them, the values to enter are Transit `hl [0.83, 1.09] tl [0.9, 1.08]`, Sienna `hl [0.67, 0.9] tl [0.54, 1.02]`, Pacifica `hl [0.64, 0.85] tl [0.65, 1.1]`.

## 6. Differences from the existing `LIGHT[3]` and `LIGHT[4]`

Minivan (old values in parentheses):
1. Hood and cowl: leading edge 0.97 at d 0.1 (0.86 at 0.08), cowl 1.17 at d 1.0 (1.05 at 1.15), hood about 0.10 m higher at the cowl.
2. Windshield: 29 deg and 0.85 m long, base (1.0, 1.17) to top (1.85, 1.59); the old line was a 36 deg windshield from (1.15, 1.05) to the full roof 1.74 at d 2.1, so it started 0.12 m too low and put the full roof 0.9 m too early.
3. Roof: reaches 1.76 only at d 3.0 and has a long curved header (1.66 at 2.0, 1.71 at 2.4); the old roof was flat from 2.1.
4. Beltline: 1.12 rising to 1.20 (old 1.03 to 1.08), the old glass was 0.08 to 0.12 m too low.
5. Wheel radius 0.365 (0.34); axles 0.96 and 4.02 (0.9 and 3.98), wheelbase 3.06 (3.08, fine).
6. Rear: the roof ends at 4.4, the spoiler tip at 4.85, the steep backlight down to 5.05; the old backlight was 5.06 to 5.17 and the roof ran to 4.8 (the old roof 0.4 m too long, the old backlight 0.2 m too far back).
7. Doors: the sliding door starts at d 2.5, not at the old `side` break 2.4; the window ranges are now three (1.5 to 2.45, 2.62 to 3.5, 3.8 to 4.56) instead of three at 1.25 to 2.3, 2.4 to 3.7 and 3.8 to 4.85.
8. Plan: nose half-width 0.6 at d 0.05 and 0.9 at 0.3 (old 0.86 at d 0), a rounder front corner; the body 0.99 (0.995 old, close).

Cargo van:
1. Hood: cowl 1.42 at d 0.8 (old 1.25 at 0.85 to 1.27 at 1.0), the hood 0.15 to 0.17 m too low.
2. Windshield: d 0.8 to 1.6 and 41 deg (old 1.0 to 1.75, 2.4 to 2.55 over 0.75 m, a 56 deg windshield rising 1.15 m); the roof ramp continues to d 2.8 (old roof full at 2.0).
3. Wheelbase 3.749 m (axles 1.02 and 4.77) against the old 3.25 m (0.95 and 4.2); length 5.98 for the 148 in body (old 6.7, which is the extended length 6.703 m).
4. Belt 1.25 to 1.4 at the door and 1.17 behind it (old 1.25 to 1.3). Shoulder (widest line) 0.74 to 0.8, not 0.95 to 1.0. Roof half-width 0.78 and the box tumbles in from 1.03 at the belt, where the old numbers kept 1.0 to the roof (the old van was a box 0.13 m per side too wide above z 2.0: measured 0.866 at z 2.1 against 1.0 old).
5. Rear: the face leans back 3.3 deg from a square top corner at 5.7; the old rear stopped at 6.7 with a 0.15 m drop and had no lean.
6. Wheel radius 0.365 (0.36); gh 0.36 (0.2, the Transit's grille is a tall trapezoid 0.75 to 1.11).

## 7. Open gaps

- Manufacturer drawings: Ford Transit BBLB and Ram ProMaster upfitter guide (both script-rendered); Mercedes Sprinter 907 BEG (403). If Matt can drop the Transit BBLB and the Sprinter BEG PDFs into `reference/`, the cab and cowl numbers and a Sprinter drawing become exact. Everything here is from third-party scaled drawings checked against OPENED spec numbers.
- Front overhang, ground clearance and tire sizes for the Sienna and Pacifica; ground clearance and tire size for the Transit; Pacifica and Odyssey overall numbers are SNIPPET.
- A Transit high-roof and extended-length drawing (the ramp shape is DERIVED from the medium roof plus the printed heights).
- Honest limits: the dimensions.com drawings are tagged "Under Development" on every page and give no provenance; their printed overall length, width, height and wheelbase matched the manufacturer numbers within 2% on every vehicle we cross-checked (Transit, Sienna, ProMaster), which is why we use them for shape only.
