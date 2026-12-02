# Research lane 11: side-profile control points from dimension drawings

Scope: replace the UNVERIFIED side-profile polylines, hood, cowl and beltline heights in `05-fleet-silhouettes.md` with numbers we scaled off manufacturer drawings and body-builder data, for the pickup, the compact crossover, the sedan, the aero tractor and the dry van. Written 2026-12-02. Coordinates: x is meters back from the front bumper face, z is meters above the road, y is half-width from the centerline.

## Legend

Evidence labels: **OPENED** (fetched and read), **SNIPPET** (search summary only), **MEASURED-FROM-DRAWING** (traced off a dimensioned figure, method below), **DERIVED** (arithmetic on OPENED or MEASURED numbers, inputs named), **UNVERIFIED**.

Sources (all fetched this session; PDFs were pulled to the scratchpad and read with `pdftotext`, figures with `pdftoppm`):

| ID | Source | Used for |
|---|---|---|
| S1 | Ford 2024 F-150 Technical Specs PDF (fromtheroad.ford.com), exterior dimensions table | F-150 numbers, OPENED |
| S2 | GM Upfitter 2024 Silverado 5W4 Specification Guide (gmupfitter.com), pp. 13-15: spec table plus dimensioned side, top and rear line drawings of the crew cab short box | pickup profile, MEASURED-FROM-DRAWING |
| S3 | Honda Japan CR-V spec list PDF (honda.co.jp/CR-V/common/pdf/cr-v_spec_list.pdf): 寸法イメージ図 (vector line drawing: front, side, top; 4700 x 1865 x 1690, wheelbase 2700, ground clearance 210) | crossover, MEASURED-FROM-DRAWING |
| S4 | Honda Japan Accord spec list PDF (honda.co.jp/ACCORD/common/pdf/accord_spec_list.pdf): same figure type, 4975 x 1860 x 1450, wheelbase 2830, ground clearance 135 | sedan, MEASURED-FROM-DRAWING |
| S5 | Toyota UK RAV4 Tech Specs 241127 (OPENED); Toyota Canada 2025 RAV4 brochure PDF (OPENED, the plug-in hybrid column) | RAV4 numbers |
| S6 | Honda Information Center 2022 Civic Sedan specs (OPENED); Honda Philippines Civic brochure 2025 (OPENED) | Civic numbers |
| S7 | Peterbilt Heavy Duty Body Builder Manual Rev D (peterbilt.com), section 3: overall dimensions figs 3-3 to 3-6, sleepers table 3-2, frame heights, ground clearance table 3-23, cab height table 3-24, fuel tanks tables 3-25/3-26, frame space page 3-55 | Model 579 tractor, OPENED plus MEASURED-FROM-DRAWING |
| S8 | Daimler Truck Australia Freightliner Body Builder Book (daimlertruck.com.au), pp. 2-3: Cascadia 116 and 126 tables and a side drawing | Cascadia, OPENED plus MEASURED-FROM-DRAWING |
| S9 | Utility dry van brochure, "Size Specifications" spread (utilityne.com/images/pdf/Dryvan_brochure.pdf, p. 4 of the PDF) | 53 ft van, OPENED plus MEASURED-FROM-DRAWING |
| S10 | Transport & Environment "Ever higher bonnets" report (June 2025) and IIHS 2023 front-end release | bonnet leading edge context, OPENED / SNIPPET |
| S11 | Dealer listings for Lode King and Doepker Super B units (truckpaper.com, farms.com) | Super B, SNIPPET only |

**How the drawings were measured.** Each figure was rendered at 220-600 dpi, the outline taken as the first and last dark pixel per column or row (dimension lines and mirrors masked), and scaled from two dimensions printed on the same figure: overall length and wheelbase (side and top views), overall height (side and front views), overall width (top view). The Honda and GM figures are line art with true vector outlines; the Peterbilt and Freightliner figures are shaded renders. Several figures are slightly anisotropic (horizontal and vertical scales differ by 1-3% between their own printed dimensions), so each axis was calibrated separately. Error: plus or minus 0.02-0.03 m on cars, plus or minus 0.05 m on tractors. The scratch scripts are in the session scratchpad only; nothing here is committed.

**Not reachable, so not used.** The Ford F-150 Body Builders Layout Book (fordbbas.com redirects to fordpro.com/upfit/publications, a script-rendered page with no static PDF links; the NHTSA-hosted file is only the General BBLB, which has no F-150 drawings). The Ram 1500 body builder guide (ramtruck.ca, script-rendered). The Kenworth T680 body builder manual (kenworth.com returns 403). Great Dane 53 ft spec sheet (only dealer listings found). Lode King and Doepker drawing packages (dealer listings only). Where a vehicle depends on one of those, the table says so.

## 1. Pickup: F-150 SuperCrew 5.5 ft box (Silverado crew cab short box drawing as the template)

Sourced overall numbers (S1, OPENED; inches converted at 0.0254):

| Item | F-150 SuperCrew 5.5 ft 4x2 | 4x4 | Source |
|---|---|---|---|
| Wheelbase | 145.4 in = 3.693 m | same | S1 |
| Overall length | 232.0 in = 5.893 m | same | S1 |
| Cab height (overall height) | 75.4 in = 1.915 m | 77.1 in = 1.958 m (Tremor 79.3 in = 2.014 m) | S1 |
| Width without mirrors / with mirrors / tow mirrors | 79.9 / 95.7 / 105.9 in = 2.029 / 2.431 / 2.690 m | same | S1 |
| Track front / rear | 67.9 / 68.3 in = 1.725 / 1.735 m | same | S1 |
| Front overhang / rear overhang | 37.4 / 49.2 in = 0.950 / 1.250 m | same | S1 |
| Ground clearance | 8.2 in = 0.208 m | 9.8 in = 0.249 m | S1 |
| Approach / departure / ramp breakover | 21.0 / 18.6 / 17.1 deg | 24.2 / 21.0 / 19.8 deg | S1 |
| Open tailgate to ground | 32.9 in = 0.836 m | 34.9 in = 0.886 m | S1 |
| Front bumper to back of cab | 155.6 in = 3.952 m | same | S1 |
| Box, inside: length at floor / between wheelhouses / height | 67.1 / 50.6 / 21.4 in = 1.704 / 1.285 / 0.544 m | same | S1 |

Template numbers (S2, OPENED, Silverado crew cab short box): wheelbase 147.43 in = 3.745 m, length 5.885 m, width 81.24 in = 2.063 m, height 75.51 in = 1.918 m, bumper to back of cab 150.9 in = 3.833 m, box inside length 69.9 in = 1.776 m, inside height 22.4 in = 0.569 m. The drawing itself prints hood 50 in long (1.27 m) and "53.5 in" from the nose to the windshield base (1.36 m).

The F-150 cab is 0.07 m longer than the Silverado cab (3.952 vs 3.88 to 3.89 m measured) and the bed 0.04 m shorter; the F-150 rows below are the measured Silverado points with x remapped piecewise (0 to 3.88 to 5.865 becomes 0 to 3.952 to 5.893) and z kept for the 4x2 (multiply z by 1.022 for the 4x4 at 1.958 m). That remap is DERIVED; the shape is MEASURED-FROM-DRAWING (S2). We have no F-150 drawing, so the F-150 hood and cowl could differ from a Silverado's by a few centimeters; the F-150 and Silverado numbers agree on every OPENED dimension that both publish (height, bumper to back of cab within 0.07 m, width within 2%).

### 1.1 Side top line (F-150, 4x2)

| x | z | Point | Label |
|---|---|---|---|
| 0.07 | 1.13 | hood leading edge (front fascia top) | MEASURED-FROM-DRAWING (S2), DERIVED remap |
| 0.15 | 1.24 | | same |
| 0.28 | 1.30 | | same |
| 0.47 | 1.35 | | same |
| 0.68 | 1.37 | | same |
| 1.22 | 1.41 | cowl, highest point of the hood | same |
| 1.36 | 1.40 | windshield base | same (S2 prints 53.5 in = 1.36 m) |
| 1.86 | 1.71 | windshield, 30.4 deg from horizontal | same |
| 2.18 | 1.90 | windshield top | same |
| 2.21 | 1.91 | roof front edge | same |
| 3.83 | 1.90 | roof, flat to here (crown under 0.02 m) | same |
| 3.95 | 1.83 | cab back top corner, 0.1 m radius | same |
| 3.96 | 1.36 | cab back, vertical, down to the bed rail | same |
| 5.82 | 1.36 | bed rail (flat); box floor about 0.80 (rail 1.36 minus the 0.544 inside height minus about 0.02 floor) | same; floor DERIVED |
| 5.87 | 1.38 | tailgate top cap | same |
| 5.89 | 1.15 | tailgate face, vertical | same |

Front fascia, top to bottom (MEASURED, S2, x not remapped): (0.07, 1.13), (0.07, 1.04), (0.04, 0.64) grille and bumper face is near-vertical at x 0.04 to 0.14; bumper top about (0.05, 0.68) at the lower edge of the grille; (0.10, 0.41); valance steps back to x 0.28 at z 0.34, bottom lip z 0.27 for x 0.3 to 0.65.

Glazing (MEASURED, S2): beltline (bottom of side glass) z 1.32 to 1.34 from x 1.9 to 3.85 (the beltline, the cowl at 1.41 and the bed rail at 1.36 sit within 0.09 m of each other); top of side glass z 1.79 to 1.81; cab back glass top 1.81, bottom 1.52 at x 3.3.

### 1.2 Side bottom line (F-150)

| x | z | Point | Label |
|---|---|---|---|
| 0.28 to 0.65 | 0.27 | front valance bottom | MEASURED (S2) |
| 1.00 | 0.77 tire top, 0.95 arch crown, 1.05 flare lip | front wheel center x 1.006 (S2 gives 1.006 m, S1 front overhang 0.95 m to center) | MEASURED (S2) |
| 1.55 to 4.20 | 0.38 | sill / door bottom line (underbody hidden above the 0.21 to 0.25 clearance) | MEASURED (S2) |
| 4.76 | 0.77 / 0.95 / 1.04 | rear wheel center x 4.757 (wheelbase 3.744 in S2; use 3.693 for F-150: center at 0.95 + 3.693 = 4.64) | DERIVED |
| 5.14 to 5.82 | 0.41 | rear bumper bottom (z 0.36 at x 5.14, curving up into the arch) | MEASURED (S2) |
| any | 0.208 (4x2) / 0.249 (4x4) | minimum underbody clearance | OPENED (S1) |

Wheel radius 0.385 m on the Silverado drawing (30.1 in tire); F-150 tires 265/70R17 to 275/60R20 are 0.79 to 0.81 m diameter (UNVERIFIED sizes, lane 5).

### 1.3 Plan half-widths (F-150)

Measured on the Silverado top view (S2), scaled to the F-150's 2.029 m width (factor 0.9835, DERIVED). The Silverado reads about 0.99 at the body and 1.016 at the fender flares on a nominal 1.032.

| x | y | Point |
|---|---|---|
| 0.05 | 0.49 | nose corner |
| 0.10 | 0.70 | |
| 0.19 | 0.80 | |
| 0.27 | 0.90 | |
| 0.36 | 0.96 | |
| 0.45 | 0.99 | front fender flare |
| 0.9 to 1.6 | 0.975 | body between flares |
| 1.75 | 0.999 | rear of front flare |
| 1.9 to 4.1 | 0.975 | cab and bed (cab belt) |
| 4.25 to 5.24 | 0.97 to 0.935 | bed narrows to the tailgate |
| 5.41 to 5.58 | 0.999 | rear flare and bumper wing |
| 5.74 to 5.89 | 0.975 | rear |

All MEASURED-FROM-DRAWING (S2), DERIVED scale. Mirrors extend the width to 2.431 m (S1, OPENED), 1.215 m half-width.

### 1.4 Front section (F-150)

| z | y | Point | Label |
|---|---|---|---|
| 0.4 | 0.95 | sill line, UNVERIFIED inset of about 0.04 m from the body side | UNVERIFIED |
| 0.5 to 1.1 | 1.015 | doors, slab-sided (rear view shows 1.046 including tires on the 2.063 m Silverado, so 1.03 body) | MEASURED (S2), scaled |
| 1.32 | 1.00 | beltline (door skin top) | MEASURED (S2), scaled |
| 1.60 | 0.88 | glass | MEASURED rear view (S2), scaled by 0.9835 |
| 1.70 | 0.83 | glass | same |
| 1.80 | 0.79 | glass | same |
| 1.91 | 0.745 | roof edge | same |

Tumblehome from beltline to roof: about 24.6 degrees from vertical (slope 0.457 between z 1.6 and z 1.9 on the Silverado rear view). Lane 5 had about 20.

Bonnet context (S10): Euro NCAP-based report puts the Ram TRX leading edge near 1.30 m, the Land Rover Defender at 1.15 m and a VW Golf at 0.75 m; IIHS splits at 30, 35 and 40 in (0.76, 0.89, 1.02 m). The 1.13 m F-150 hood leading edge read off the Silverado drawing sits between the Defender and the TRX, which is consistent. RAM 1500 hood and cowl numbers: not sourced (BBG unreachable); the RAM is blunter and about 0.05 to 0.08 m taller at the leading edge by the TRX anchor, UNVERIFIED.

## 2. Compact crossover: CR-V measured, RAV4 derived

Sourced overall numbers:

| Item | CR-V (Honda Japan, e:HEV RS, 4WD) | RAV4 UK (5th gen) | RAV4 Canada PHEV |
|---|---|---|---|
| Length | 4700 | 4600 | 4596 |
| Width | 1865 | 1855 | 1854 |
| Height | 1690 (1680 FWD) | 1685 | 1702 |
| Wheelbase | 2700 | 2690 | 2690 |
| Track front / rear | 1610 / 1625 | 1610 / 1640 | not printed |
| Front / rear overhang | not printed (drawing: axle at x 1.002, rear 0.998) | 910 / 1000 | not printed |
| Ground clearance | 210 (200 FWD) | 195 | 206 |
| Approach / departure | not printed | 17.5 / 20 deg | 19 / 21 deg |
| Source | S3, OPENED | S5, OPENED | S5, OPENED |

US 2023 CR-V (SNIPPET, Honda spec sheet via search): ground clearance 7.8 / 8.2 in (FWD / AWD), approach 17.7 deg, departure 21.3 / 22.1 deg, length 184.8 in, width 73.5 in, height 66.2 in. RAV4 US 2025 (SNIPPET, KBB): 180.9 x 73 x 67 in, clearance 8.4 / 8.6 in.

### 2.1 Side top line (CR-V, MEASURED-FROM-DRAWING S3)

| x | z | Point |
|---|---|---|
| 0.03 | 0.90 | hood leading edge, front fascia top |
| 0.17 | 1.00 | |
| 0.62 | 1.11 | |
| 1.09 | 1.16 | hood |
| 1.25 | 1.15 | cowl and windshield base (the wiper trough) |
| 1.74 | 1.45 | windshield |
| 1.94 | 1.55 | |
| 2.08 | 1.60 | |
| 2.33 | 1.65 | windshield top and roof front, rounded |
| 2.52 | 1.67 | |
| 2.78 | 1.68 | roof peak |
| 3.33 | 1.67 | |
| 3.87 | 1.64 | roof rail dips toward the rear |
| 3.99 | 1.69 | spoiler and antenna top (matches the printed 1690) |
| 4.07 | 1.62 | spoiler trailing edge |
| 4.39 | 1.58 | spoiler lip |
| 4.55 | 1.31 | rear glass, steep |
| 4.66 | 1.19 | tailgate shoulder (rear face top) |
| 4.67 | 1.17 | |

Windshield: about 29 degrees from horizontal over its lower part, about 33 degrees near the header. Beltline (the line under the side glass): z 1.155 over the doors, rising to about 1.22 over the rear quarter. Greenhouse (side glass) top z about 1.64.

Front fascia: (0.03, 0.90) to (0.03, 0.73) to (0.06, 0.62) vertical grille face at x 0.03 to 0.06, then (0.0, 0.58) down to (0.0, 0.41), lip (0.06, 0.31) and (0.3, 0.23). Rear face: vertical at x 4.64 to 4.70 from z 1.19 to 0.46; rear bumper bottom (4.64, 0.37), (4.59, 0.34).

### 2.2 Side bottom line (CR-V, MEASURED S3)

| x | z | Point |
|---|---|---|
| 0.1 / 0.3 / 0.5 | 0.29 / 0.23 / 0.21 | front valance and splitter, rising |
| 1.00 | wheel center; tire radius 0.354 m on the drawing (235/55R19, 0.367 m nominal), arch crown about 0.96 | front axle at x 1.002 |
| 1.5 to 3.3 | 0.29 | rocker bottom (door bottom edge at 0.378); underbody line at 0.188 |
| 3.70 | wheel center | rear axle (x 3.702) |
| 4.1 to 4.65 | 0.33 to 0.38 | rear bumper bottom, exhaust finisher |

### 2.3 Plan half-widths (CR-V, MEASURED S3, top view; scale 295.5 px/m from the 4700 length; width scale 293.3 px/m from the 1865 width, so the two agree within 1%)

| x | y |
|---|---|
| 0.005 | 0.18 |
| 0.03 | 0.37 |
| 0.05 | 0.48 |
| 0.09 | 0.62 |
| 0.15 | 0.70 |
| 0.21 | 0.78 |
| 0.28 | 0.84 |
| 0.35 | 0.88 |
| 0.49 | 0.91 |
| 0.62 | 0.93 |
| 0.7 to 4.4 | 0.933 constant (max body width, 1.866 m) |
| 4.45 to 4.70 | rounds to about 0.66 at the rear face, 0.27 m corner radius; ESTIMATED from the image, the extension lines hide the true edge |

### 2.4 Front section (CR-V, MEASURED S3)

| z | y | Point |
|---|---|---|
| 0.05 to 0.45 | 0.93 | tires and lower body (tires 0.245 m wide) |
| 0.6 to 1.1 | 0.94 to 0.925 | doors, slab-sided |
| 1.155 | 0.92 to 0.82 | beltline: door skin 0.92, glass bottom edge about 0.82 (top view); a 0.10 m shoulder crease |
| 1.30 | 0.78 | greenhouse, front view silhouette |
| 1.47 | 0.715 | |
| 1.55 | 0.676 | |
| 1.63 | 0.623 | |
| 1.673 | 0.59 | roof edge with rails (top view: roof panel edge 0.61) |

Tumblehome from the glass bottom edge (0.82 at z 1.155) to the roof edge (0.61 at z 1.64): about 23 degrees from vertical. Lane 5 had 22. Hood width (top view): about 1.45 m at the cowl is UNVERIFIED; the drawing shows the hood panel at about 0.76 half-width.

### 2.5 RAV4 (DERIVED from the CR-V points)

x remapped piecewise through front axle and rear axle (CR-V 0, 1.002, 3.702, 4.70 becomes RAV4 0, 0.910, 3.600, 4.60, from the UK overhang 910 and wheelbase 2690), z scaled by 1.685 / 1.690. Top line: (0.03,0.90) (0.15,1.00) (0.56,1.11) (1.00,1.16) (1.16,1.15) (1.65,1.45) (1.84,1.55) (1.98,1.60) (2.23,1.65) (2.42,1.67) (2.68,1.68) (3.23,1.67) (3.77,1.64) (3.89,1.69) (3.96,1.68) (3.97,1.62) (4.29,1.58) (4.45,1.31) (4.56,1.19) (4.57,1.17). Plan half-width scales by 0.995 (1.855 vs 1.866). The RAV4's real hood is blockier and the beltline a little higher than a CR-V's; we have no RAV4 drawing, so treat this as the crossover class shape with RAV4 dimensions (UNVERIFIED as a RAV4-specific shape).

## 3. Sedan: Accord measured, Civic and Camry derived

Sourced overall numbers:

| Item | Civic sedan 2022 (US) | Camry 2025 | Accord e:HEV (Honda Japan) |
|---|---|---|---|
| Length | 183.3 in = 4.656 m (Honda Philippines lists 4681 mm) | 193.5 in = 4.915 m (SNIPPET, KBB; Australia 4920) | 4975 mm (S4, OPENED) |
| Width | 70.9 in = 1.801 m | 1.840 m (SNIPPET) | 1860 mm |
| Height | 55.7 in = 1.415 m | 56.9 in = 1.445 m (SNIPPET) | 1450 mm |
| Wheelbase | 107.7 in = 2.736 m | 111.2 in = 2.825 m (SNIPPET) | 2830 mm |
| Track front / rear | 60.9 / 62.0 in = 1.547 / 1.575 m | not found | 1590 / 1615 mm |
| Ground clearance | 134 mm (S6, Honda PH, OPENED) | 5.4 in = 0.137 m (SNIPPET) | 135 mm |
| Source | S6, OPENED | SNIPPET only | S4, OPENED |

We found no manufacturer drawing for the Civic sedan or the Camry. The Accord drawing (S4) is the closest vector figure: a Honda fastback sedan with proportions almost equal to the Camry (4.975 x 1.860 x 1.450, wheelbase 2.830 vs 4.915 x 1.840 x 1.445, 2.825) and in the same family as the Civic. The Civic and Camry rows below are the Accord points with x remapped through the axles and z scaled by height ratio. DERIVED and a proxy: the Camry's trunk deck and C-pillar may sit differently from the Accord's.

### 3.1 Side top line (Accord, MEASURED-FROM-DRAWING S4, z normalized by 1.450 / 1.48 so the roof peak equals the printed height)

| x | z | Point |
|---|---|---|
| 0.07 | 0.75 | hood leading edge |
| 0.23 | 0.84 | |
| 0.50 | 0.91 | |
| 0.85 | 0.96 | |
| 1.25 | 1.00 | cowl |
| 1.39 | 0.99 | windshield base |
| 1.80 | 1.22 | windshield |
| 2.12 | 1.37 | |
| 2.39 | 1.43 | roof front |
| 2.74 | 1.45 | roof peak |
| 3.12 | 1.44 | |
| 3.51 | 1.40 | |
| 3.71 | 1.36 | backlight start |
| 4.07 | 1.24 | backlight (fastback, about 24 degrees below horizontal) |
| 4.49 | 1.08 | deck front |
| 4.75 | 1.04 | |
| 4.89 | 1.03 | deck rear lip |
| 4.92 | 0.94 | tail |
| 4.93 | 0.62 | rear face, vertical to the bumper |

Beltline z about 1.00 to 1.05 (the line under the side glass: 1.005 at the front door, about 1.04 at the rear door). Front axle at x 1.022, rear axle at 3.852. Rocker bottom about 0.18, underbody line 0.147 (printed ground clearance 0.135). Front fascia: x 0.0 at z 0.52 to 0.33, splitter lip (0.12, 0.24), (0.47, 0.19). Rear bumper bottom (4.97, 0.42), (4.94, 0.34), (4.9, 0.32), (4.61, 0.25).

### 3.2 Civic and Camry top lines (DERIVED from 3.1)

Civic (x remap 0, 1.022, 3.852, 4.975 to 0, 0.905, 3.641, 4.656 with front overhang 0.905 UNVERIFIED; z times 1.415 / 1.48): `(0.06,0.74) (0.20,0.82) (0.44,0.89) (0.75,0.94) (1.13,0.98) (1.26,0.97) (1.66,1.20) (1.97,1.34) (2.23,1.40) (2.57,1.41) (2.93,1.41) (3.31,1.37) (3.50,1.33) (3.84,1.21) (4.22,1.05) (4.45,1.01) (4.58,1.00) (4.61,0.92) (4.62,0.60)`.

Camry (axle remap to 0, 0.97, 3.795, 4.915, front overhang 0.97 UNVERIFIED; z times 1.445 / 1.48): `(0.07,0.75) (0.22,0.84) (0.47,0.91) (0.81,0.96) (1.20,1.00) (1.34,0.99) (1.75,1.22) (2.07,1.37) (2.34,1.43) (2.68,1.45) (3.06,1.44) (3.45,1.40) (3.65,1.36) (4.01,1.24) (4.43,1.07) (4.69,1.03) (4.83,1.03) (4.86,0.94) (4.87,0.62)`.

### 3.3 Plan half-widths (Accord, MEASURED S4 top view, x scale 302.6 px/m, y scale 308.1 px/m from 1860; scale to 1.801 for the Civic by 0.968, to 1.840 for the Camry by 0.989)

| x | y |
|---|---|
| 0.02 | 0.28 |
| 0.06 | 0.47 |
| 0.10 | 0.56 |
| 0.14 | 0.63 |
| 0.18 | 0.69 |
| 0.22 | 0.74 |
| 0.26 | 0.78 |
| 0.30 | 0.80 |
| 0.42 | 0.85 |
| 0.58 | 0.90 |
| 0.78 | 0.925 |
| 1.2 to 4.7 | 0.93 (max) |
| 4.8 to 4.975 | rounds to about 0.6 at the tail with a 0.3 m corner radius, ESTIMATED from the image (extension lines hide the edge) |

### 3.4 Front section (Accord, MEASURED S4 front view; the front view's horizontal scale was 3% below the plan view's, so half-widths are multiplied by 1.033 to meet the plan maximum 0.93)

| z | y | Point |
|---|---|---|
| 0.05 to 0.9 | 0.93 | lower body (fenders, doors) |
| 1.13 | 0.78 | greenhouse base seen from the front |
| 1.18 | 0.755 | |
| 1.28 | 0.695 | |
| 1.39 | 0.62 | |
| 1.44 | 0.38 | roof crown |

Tumblehome: about 24 degrees from vertical over the glass (0.78 to 0.62 across z 1.13 to 1.39), plus a 0.15 m shoulder. Lane 5 had 30 for the Civic.

## 4. Aero tractor: Peterbilt 579 and Freightliner Cascadia

### 4.1 Sourced numbers (OPENED)

| Item | Value | Source |
|---|---|---|
| 579-124 day cab: BBC / bumper to front axle (BFA) / front axle to back of cab | 124 in = 3.150 m / 48.6 in = 1.234 m / 74.1 in = 1.882 m | S7 fig 3-4 |
| 579-118 day cab: BBC / front axle to back of cab | 118 in = 2.997 m / 68.2 in = 1.732 m | S7 p.3-56 |
| Cab height above the bottom of the frame rail: figure value / "top of standard cab roof" Y | 80.8 in = 2.052 m / 83.7 in = 2.126 m (579, 567); 81.8 in (589) | S7 fig 3-4, table 3-24 |
| Cab floor above the bottom of the frame rail | 20.8 in = 0.528 m | S7 fig 3-4 |
| Width, mirror to mirror | 120.6 in = 3.063 m | S7 fig 3-4 front view |
| Width, top view, hood and fenders | 94 in = 2.388 m | S7 fig 3-4 top view |
| Sleeper roof above the bottom of the frame rail (579, 567): 44 in low / 58 in low / 58 in high / 72 in high / 80 in high | 83.7 / 85.5 / 101.8 / 101.8 / 103.8 in = 2.126 / 2.172 / 2.586 / 2.586 / 2.637 m | S7 table 3-2 |
| Sleeper length: 44 / 58 / 72 / 80 in | 36 / 48 / 63 / 69 in = 0.914 / 1.219 / 1.600 / 1.753 m | S7 table 3-2 |
| Cab to sleeper gap | 1.8 in = 0.046 m | S7 table 3-2 |
| Frame height: frame bottom (from the drawing, tire bottom to frame bottom) | 0.79 m; the manual's formula (A+B+C+D)/2 with a 9.3 in front spring, 11 in rear and 20 in static loaded radii gives 30.2 in = 0.77 m | S7 fig 3-29 (MEASURED), table 3-3 and 3-5 (OPENED) |
| Frame top | 0.79 plus a 10.5 in rail = 1.06 m; Freightliner AU: cab height 1965 above the frame vs 3030 overall gives 1.065 m, rear frame height 1025 mm laden | S7, S8 |
| Fuel tank diameters / bottom below the frame bottom | 20 in (0.51 m) 12.4 in / 23 in (0.58 m) 15.2 in / 26 in (0.66 m) 18.0 in; so bottoms at z 0.47 / 0.40 / 0.33 | S7 tables 3-23, 3-25 |
| Fuel tank length, 26 in tank: 60 / 80 / 100 / 120 / 150 gal useable | 31.5 / 41.0 / 50.5 / 60.0 / 74.0 in = 0.80 / 1.04 / 1.28 / 1.52 / 1.88 m | S7 table 3-26 |
| Fuel tank position, 579-124, 26 in tank, back of tank from the front axle centerline ("A"): 100 gal / 120 gal / 150 gal | 84.8 / 94.2 / 108.1 in = 2.154 / 2.393 / 2.746 m | S7 p.3-55 |
| Frame-mounted ladder step bottom below the frame bottom | 13.9 in = 0.353 m, so z 0.44 | S7 table 3-23 |
| Battery or tool box bottom below the frame bottom | 15.4 in = 0.391 m, so z 0.40 | S7 table 3-23 |
| Cascadia 126 (AU): BBC day / 36 / 48 / 60 in XT | 3,220 / 3,920 / 4,220 / 4,520 mm | S8 p.3 |
| Cascadia 126: front overhang (bumper to front axle) | 1,315 mm | S8 |
| Cascadia 126: overall height day / XT no aero / XT with aero / raised roof | 3,030 / 3,455 / 4,065 / 4,065 mm (cab height above the frame 1,965 / 2,390 / 2,390 / 3,000) | S8 |
| Cascadia 126: axle spread (AirLiner) | 1,295 mm | S8 |
| Cascadia 116: BBC day / 36 / 48 in | 2,970 / 3,670 / 3,970 mm; wheelbase 4,325 / 4,825 / 5,125 mm | S8 p.2 |

Cab step and mirror positions: no step height is printed in any source we could open. From the Peterbilt drawing the cab floor sits at z 1.32 and the frame step at z 0.44, so a two-step ladder (frame step, cab floor) rises about 0.44 to 0.88 to 1.32 (DERIVED). The door mirror on the Freightliner drawing sits at x 2.2, z 2.04 to 2.54, and the hood mirror at x 0.36 to 0.6, z 1.78 to 2.04 on both drawings; mirror to mirror 3.063 m (S7), so each mirror head reaches y 1.53.

### 4.2 Side top line, day cab (Peterbilt 579-124, MEASURED-FROM-DRAWING S7 fig 3-4; scale 179.9 px/m, ground at the tire bottom, check: cab roof lands at 2.87 against 2.92 from the Y table)

| x | z | Point |
|---|---|---|
| 0.02 | 0.42 to 1.45 | front face, nearly vertical |
| 0.08 | 1.66 | hood leading edge |
| 0.11 | 1.71 | |
| 0.31 | 1.75 | hood mirrors stand up here to z 2.0 (x 0.36 to 0.45) |
| 0.49 | 1.82 | |
| 0.76 | 1.92 | |
| 1.02 | 1.99 | |
| 1.29 | 2.06 | |
| 1.42 | 2.08 | cowl |
| 1.57 | 2.08 | windshield base |
| 1.60 | 2.17 | |
| 1.69 | 2.35 | |
| 1.78 | 2.54 | |
| 1.87 | 2.72 | |
| 1.98 | 2.87 | header and roof front (roof height reads 2.83 to 2.89; 2.92 from the table) |
| 3.15 | 2.87 | roof to the back of cab (BBC 3.150, OPENED) |

Windshield: 64 degrees from horizontal (26 from vertical). Bottom line: bumper bottom z 0.37 to 0.40 at x 0.02 to 0.09, the fender arch over the front wheel (front axle at x 1.234), frame bottom 0.79, cab floor 1.32, step 0.44.

### 4.3 Side top line, Cascadia 126, 36 in XT with roof fairing (MEASURED-FROM-DRAWING S8 p.3; scale 217.5 px/m, checked against the printed 1,315 overhang and the 1,295 axle spread within 1%; the figure is labeled "not to scale", so the same calibration check applies)

| x | z | Point |
|---|---|---|
| 0.02 | 0.76 to 0.90 | front face |
| 0.14 | 1.59 | hood leading edge |
| 0.27 | 1.71 | |
| 0.43 | 1.77 | |
| 0.62 | 1.83 | hood mirror stands at x 0.4 to 0.6, z to 2.04 |
| 1.49 | 2.06 | cowl and windshield base (hood rises at about 15 degrees) |
| 1.54 | 2.14 | |
| 1.61 | 2.15 | |
| 1.98 | 2.78 | windshield top (windshield about 68 degrees from horizontal) |
| 1.70 to 2.10 | 2.90 to 3.00 | sun visor and roof front |
| 2.09 | 3.00 | day cab roof (OPENED 3.030) |
| 2.34 | 3.23 | roof fairing starts |
| 2.66 | 3.36 | |
| 2.83 | 3.60 | |
| 3.29 | 3.86 | |
| 3.74 | 4.06 | peak (OPENED overall height with aero 4.065) |
| 3.79 | 4.00 | |
| 3.93 | 3.92 | sleeper rear face, BBC 3.92 (OPENED) |

Behind the sleeper: back face vertical at x 3.93 from z 3.9 down to about 1.2; frame top 1.06; two fuel tanks (cylinders 0.65 m, x 3.0 to 4.7 on the drawing); drive tandems at x 5.0 and 6.3 (spread 1.295).

For a longer sleeper, keep the front above (x 0 to 2.09) and move the fairing: the rise to 4.065 m (raised roof, OPENED 3,000 mm above the frame top) runs over the sleeper length, and the rear face sits at the BBC (4.22, 4.52 m for the 48 and 60 in XT). Lane 5's sleeper roof of 4.08 at x 4.75 is consistent with the 60 in raised roof (BBC 4.52 plus a 0.2 m top radius); the rise from the visor to the peak should be a long wedge over x 2.1 to 4.4, not a step.

### 4.4 Plan half-widths and front section (579, MEASURED-FROM-DRAWING S7 fig 3-4; horizontal scales taken from the 94 in and 120.6 in dimensions printed on the figure)

Plan (top view, x scale 177.5 px/m, y scale 182.2 px/m):

| x | y |
|---|---|
| 0.01 | 0.20 |
| 0.06 | 0.60 |
| 0.10 | 0.80 |
| 0.15 | 0.91 |
| 0.19 | 0.985 |
| 0.24 | 1.03 |
| 0.28 | 1.06 |
| 0.34 | 1.09 |
| 0.51 | 1.14 |
| 0.7 to 1.9 | 1.19 (fender flares, the printed 94 in overall) |
| 2.0 to 3.15 | 1.02 cab body at the belt (front view); the cab roof seen from above is 0.94 (74 in) |

Front view (half-widths from the 120.6 in mirror dimension, 4.91 px/in): fenders and bumper 1.17; hood sides at the fender crown 1.02 (z 1.35 to 1.68); cab at the header 1.01 (2.02 m); cab sides nearly vertical (under 3 degrees of tumblehome); mirror heads at 1.53. Heights in the front view are the side-view heights above; the front figure's vertical scale could not be verified (it reads 3% low against the cab height), so treat front-view z values as plus or minus 0.08 m.

## 5. 53 ft dry van (Utility, S9, OPENED; every number printed on the drawing)

| Item | Value | Label |
|---|---|---|
| Overall length / inside length | 53 ft = 16.15 m / 52 ft 6 5/8 in = 16.02 m | OPENED |
| Overall width / inside width at the wearband | 102 3/8 in = 2.600 m / 101 in = 2.565 m | OPENED |
| Overall height | 13 ft 6 in = 4.115 m | OPENED |
| Inside clear height | 110 3/4 in = 2.813 m (roof structure and floor add about 0.054 m) | OPENED |
| Fifth wheel height (kingpin plate underside) | 46 1/2 in = 1.181 m | OPENED |
| Deck (floor top) height, unladen | 49 1/8 in = 1.248 m | OPENED |
| Kingpin from the nose | 36 in = 0.914 m | OPENED |
| Landing gear from the kingpin | 105 in = 2.667 m, so 3.581 m from the nose (matches lane 5's 3.58) | OPENED |
| Landing gear front-view spacing between legs | 78 7/8 in = 2.003 m | OPENED |
| Slider tandem center to the rear | 70 in = 1.778 m (closest) to 166 in = 4.216 m, in 6 in steps (96 in of travel) | OPENED |
| Track (dual-pair center to dual-pair center) | 77 1/2 in = 1.969 m (interpretation; the over-tire width then comes to about 2.6 m) | OPENED, reading UNVERIFIED |
| Rear door opening | 98 3/8 in wide x 110 1/2 in high = 2.499 x 2.807 m | OPENED |
| Front 47 in and rear 27 in of the floor are steel (front floor and treadplate threshold) | 1.194 m / 0.686 m | OPENED |
| Aluminum composite wall; front corner radius | 0.12 m (lane 5, OPENED from Utility) | OPENED |

Side profile (MEASURED-FROM-DRAWING S9, 39 px/m native resolution, plus or minus 0.03 m): box front wall at x 0, roof flat at z 4.115, rear at x 16.15, floor top 1.248; the drawing shows a thin bottom rail band and a slightly deeper floor structure at the underside from z 1.18 to 1.25, then a pocket where the approach plate meets the kingpin at about x 0.35 to 1.0; a single-leg landing gear with a splayed gusset bracket (a trapezoid about 0.8 m wide at the top, apex at the leg) at x 3.58, the leg and a 0.25 m foot reaching the ground; two slider rails between x 11.8 and 15.0 with the dual axles under them; the rear bumper and ICC bar at the rear. The side-profile drawing does not dimension door hardware, skirts, mud flaps or the ICC bar height, so those stay at lane 5's UNVERIFIED values (lane 5, section 4.5).

Great Dane 53 ft: not found (listings only: 53 x 102 in x 13 ft 6 in, SNIPPET). The Utility drawing stands in for the class.

## 6. Super B (not reachable at spec-sheet level)

Dealer listings only (S11, SNIPPET): Lode King lead trailer 28 ft 6 in (8.69 m), pup 30 ft (9.14 m) or 30 ft 5 in, width 102 in, sidewall height 82 to 84 in (2.08 to 2.13 m), kingpin "setting" 24 in on one lead (0.61 m), 30 in lead / 18 in pup on another (0.76 / 0.46 m), two-speed landing gear, five axles (tridem lead plus tandem pup), Doepker 84.2 m3 and tare 9,480 kg. No wheelbase, axle positions, hopper geometry or overall height were found. The fifth-wheel and axle layout in lane 5 section 4.8 and 6.4 remains DERIVED and UNVERIFIED.

## 7. Differences from lane 5

1. **Pickup hood and cowl are 0.7 m too far back.** Lane 5 put the cowl at x 2.05 (hood 2.05 m) and the windshield top at x 2.80. The GM drawing prints the hood at 50 in (1.27 m) and the windshield base at 53.5 in (1.36 m), measured 1.34 to 1.36; the windshield runs x 1.36 to 2.18 and the roof starts at x 2.21. The F-150 rows above use x 1.36 and 2.21. This is the largest error in lane 5.
2. **Pickup hood is lower, the roof is flatter and 0.04 m lower.** Hood leading edge 1.13 (lane 5 1.30), hood top 1.37 to 1.41 (lane 5 1.36 to 1.46), cowl 1.41 (lane 5 1.46), roof 1.90 to 1.91 on the 4x2 (lane 5 1.95; 1.958 on the 4x4). Windshield 30 degrees from horizontal (lane 5 38).
3. **Pickup beltline is 1.32 (0.69 H), lane 5 had 1.40 (0.72 H).** Bed rail 1.36 and tailgate cap 1.38 hold; the three still sit within about 0.09 m of each other.
4. **Pickup cab length and bed.** Cab back at x 3.95 (OPENED BBC 155.6 in, lane 5 3.92 to 3.97, agrees). Bed rail starts 0.01 m behind the cab; box floor about 0.80.
5. **Pickup tumblehome is 24.6 degrees (lane 5 about 20) and the front fascia is near-vertical** (x 0.04 to 0.14 from z 0.4 to 1.13). Plan half-width is 0.975 at the body with 0.999 flares (lane 5 1.015 with a 0.80 nose); the nose corner is rounder (0.49 at x 0.05, 0.96 at x 0.36).
6. **Crossover beltline 1.155 (0.68 H), lane 5 1.05 (0.62 H).** Cowl 1.15 to 1.16 at x 1.1 to 1.25 (lane 5 1.02 at x 1.15; the windshield base is at x 1.25, not 2.10). Windshield top 1.60 at x 2.08 (lane 5 1.67), roof peak 1.68 at x 2.5 to 3.3 (lane 5 1.69, good). Roof ends at x 4.07 and a spoiler lip runs to 4.39 at z 1.58 (lane 5 roof to 4.40, similar). The rear face is a steep glass from (4.55, 1.31) to the tailgate shoulder at (4.66, 1.19) then vertical to z 0.46 (lane 5 had (4.62,1.08) (4.65,0.90), about 0.1 lower).
7. **Crossover plan.** Constant 0.933 from x 0.7 to 4.4, front corner rounder than lane 5's fractions (0.18 at x 0, 0.62 at x 0.09, 0.91 at x 0.49).
8. **Crossover tumblehome 23 degrees about right; the shoulder crease is real** (door skin 0.92 at the belt, glass bottom 0.82). Lane 5's single 0.90-to-0.65 slope hides it.
9. **Sedan hood and cowl are about 0.12 m higher.** Civic hood leading edge 0.74 (lane 5 0.70), cowl 0.97 to 0.98 (lane 5 0.85), deck 1.00 to 1.05 (lane 5 0.97). Roof front, peak and backlight start agree within 0.1 m. Windshield base x 1.26, not 1.00.
10. **Tractor hood is higher and the cowl is much closer.** Hood leading edge 1.66 to 1.71 at x 0.08 to 0.11 on the 579 (lane 5 1.60 at 0.20) and 1.59 at 0.14 on the Cascadia; hood at x 1.0 is 1.99 on the 579 and about 1.95 on the Cascadia (lane 5 1.78); cowl at x 1.42 to 1.50, z 2.06 to 2.08 (lane 5 x 1.95, z 1.98).
11. **Windshield top is 0.5 m forward and about 0.4 m lower.** Windshield top (1.98, 2.78 to 2.87) on both drawings (lane 5 (2.50, 3.25)); the sun visor line and roof front sit at z 2.9 to 3.0 at x 1.7 to 2.1.
12. **Day cab roof 2.87 to 3.03** (579 measured 2.87, table 2.92; Cascadia OPENED 3.03), lane 5 3.03, fine. The roof fairing (or a raised roof) climbs in one long wedge from x 2.1 to the sleeper rear face, to 4.06 to 4.075; lane 5's end points agree, its intermediate points were close.
13. **Front overhang** is 1.234 m on the 579 (BFA 48.6 in) and 1.315 m on the Cascadia (1,315 mm AU), lane 5 used the VNL's 1.364. Use 1.23 to 1.36 by brand.
14. **Frame bottom is 0.79 m and frame top 1.06 m, not 0.35 and 1.00.** Lane 5's "chassis rails z 0.35 to 1.00" mixed tank bottoms (0.33 to 0.47) with the rail. Bumper bottom 0.37 to 0.40 and the cab floor at 1.32, the frame step at 0.44.
15. **Fuel tank positions** are now sourced: 26 in diameter (0.66 m), tank bottom z 0.33 and top 0.99, lengths 0.80 to 1.88 m, back of the tank 2.15 to 2.75 m behind the front axle (on the 579-124, x 3.39 to 3.98 from the bumper), front of the tank at about x 2.1 for every size. Lane 5's "cylinders 0.65, x 2.6 to 4.5, z 0.35 to 1.00" is close; z should be 0.33 to 0.99.
16. **Tractor widths.** Peterbilt: cab 2.02 to 2.04 m wide, hood and fenders 2.39 m (94 in) at the flares, mirrors 3.063 m overall (1.53 per side). Lane 5's body width 2.10 for the cab is within 4%; its fender half-width 1.00 to 1.12 is 0.07 to 0.19 low against 1.19.
17. **Dry van floor and pin heights.** Floor top 1.248 and kingpin plate underside 1.181 (lane 5: floor top about 1.20, underside 1.10, derived from the plate alone). The box bottom rail band sits at about 1.18 to 1.25; the dark underside gap under the van is 1.18 m, not 1.10.
18. **Dry van numbers that already agree**: kingpin 0.914 m, landing gear 3.581 m from the nose (36 + 105 in), 4.115 m overall height, 2.60 m width, and the slider travel (96 in).
19. **Super B kingpin setting.** Lane 5 gives 0.30 m for both trailers from a "30 cm kingpin" snippet. Dealer listings say a "24 in" or "30 in" kingpin setting on the lead and 18 in on the pup (0.61, 0.76 and 0.46 m). Treat 0.30 m as unsupported until a drawing is found; this changes the chain positions in lane 5 section 6.4 by 0.15 to 0.46 m.

## 8. Open gaps (each needs a source we could not open)

- The F-150 BBLB cab and box drawings (cowl, belt, ground line), the Ram 1500 body builder guide, and the Kenworth T680 manual (403): a login or a human browser session. If Matt can drop the 2025 F-150 BBLB PDF into `reference/` we can replace the Silverado template in one pass.
- A Toyota-specific RAV4 drawing and any Civic sedan or Camry drawing: none found as vector line art; Toyota Japan and Honda Americas catalogs are the next place to look.
- A step height and the NA Cascadia widths: no body-builder page we opened prints them.
- Great Dane and Lode King / Doepker drawings (axle positions, hopper geometry, overall height): dealer listings only.
- Mirror positions on the F-150 are only the published widths (2.431 m, 2.690 m with tow mirrors); the heights and x of the mirror heads are not sourced.
