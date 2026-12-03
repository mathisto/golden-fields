# Wheel tracks: mass, tires, and what the crop does

Scope: wheel tracks for the sprayer, windrower, tractor and baler we already draw, plus headland loops and turn arcs. Written 2026-12-02. Companion to `01-field-operations.md`, `02-machines.md`, `03-coverage-paths.md`, `SYNTHESIS.md`. American spelling, "we".

Tags as in the other lanes: OPENED = we fetched the page and read the number. SNIPPET = search-result summary only. MEASURED = none this lane (no field data of ours). UNVERIFIED = general knowledge or our own judgment, nothing read. AUTO = a value we choose, to tune by eye. "computed" = our arithmetic from tagged inputs, shown so it can be rechecked.

Caveat first: the soil-compaction literature is about soil, not about how a canopy looks from a drone. Nothing we found measures the width or darkness of a flattened strip in canola at bloom. Sections 1, 2 and 4 are sourced; section 3 (crop response) is mostly inference from sources about other crops, and the "Design numbers" are AUTO values built on it.

## 1. Top findings

1. A loaded 120 ft sprayer is about 17.5-21 t on four narrow tires, 0.38 m wide. Each tire carries about 4.4-5.2 t, a ground pressure of about 250-300 kPa (range 190-400). That is the heaviest and narrowest footprint in the fields, and the only one that runs through a standing canopy at bloom. (Table 1; weights OPENED/SNIPPET, pressures computed.)
2. Wheel-track area is a ratio, not a mystery: two tires over a boom. Producer: two 18 in tires on a 90 ft boom is about 3% (OPENED). Our numbers: 2 x 0.38 m / 36.6 m = 2.1% for the tires alone, 2 x 0.6 m / 36.6 m = 3.3% for our 0.6 m strip (computed). The 1-3% rule fits what we already draw.
3. Prairie tramline practice is guidance-driven, not always seeder-set. One Prairie grower (Ruwoldt, OPENED) runs true controlled traffic: 3.048 m (120 in) wheel spacing, 30 ft seeder, 90 ft sprayer, tracks covering 11% of the field versus 40% for uncontrolled traffic. NIAB says uptake in Canada is low (SNIPPET). For canola we assume the tracks the drone sees come from the June in-crop herbicide passes along the same guidance lines, which the bloom fungicide pass then reuses (UNVERIFIED, inference).
4. Headland practice is two passes at each end for turn room (Nebraska extension, SNIPPET; the page errored on our fetch). Our `sprayLinesCpu` already draws one loop (two in 2 fields of 5) at BOOM/2 + i x BOOM inside the edge; that matches the extension advice and the Kentucky film.
5. Self-propelled sprayer turning radius is 7.1-7.5 m (Case Patriot, rear-axle center, OPENED brochure) and about 9.2 m (Deere R4045, SNIPPET-grade third-party listing). A semicircle of radius BOOM/2 = 18.3 m between adjacent passes is 2.4-2.6x the minimum, so the turn is a gentle arc, not a keyhole. Rear tires cut inside the front ones by about 0.5 m on that arc (computed, section 2).
6. Hay: self-propelled swathers mostly run back and forth after 4-6 perimeter rounds; round balers and choppers do not like corners, so they follow straight windrows (forum consensus, SNIPPET, anecdotal). Tracks in cut stubble are faint and short-lived: regrowth hides them, and traffic mostly matters because it snaps the regrowing stems (4-6% yield per day of delay, OPENED).
7. Scaling rule we can use: darkness and width from contact pressure and tire width. Rut depth at fixed load rose about 1.8x when inflation went from 12 to 35 psi (OPENED, exponent about 0.5, computed). So depth ~ sqrt(pressure); we use that for the 0..1 darkness, times a crop factor (canola 1.0, hay stubble 0.3-0.4). Heavier axle load matters for subsoil and for yield, not for what the top of the canopy looks like.

## 2. Machines, masses and tires (question 1)

Method for the numbers we computed: load per tire = mass x share on that axle x 9.81 / tires; ground pressure = load / contact area; contact area scaled from a published footprint table where we have one (NTS: 4 x 380/90R46 about 1,040 in2, so 0.168 m2 each; 4 x 650/65R38 1,560 in2, 0.252 m2 each; 4 x LSW800/55R46 2,910 in2, 0.469 m2 each; SNIPPET-grade dealer table, "may vary with pressure and load"). Tire diameter = rim + 2 x aspect x section (computed). Water in the tank is 1 kg/L (4,542 L = 4.5 t).

### Table 1

| Machine | Mass empty / loaded (t) | Wheels carrying it | Tire | Section (m) | Dia. (m) | Contact area per tire (m2) | Ground pressure (kPa), empty / loaded |
|---|---|---|---|---|---|---|---|
| Deere R4045, 120 ft boom, 4,542 L (1200 gal) | 16.4 / about 20.9 | 4 (50/50 AUTO) | 380/105R50 or 480/80R50 option | 0.38 / 0.48 | 2.07 / 1.94 | 0.17 (0.38 m tire) | 240 / 300 |
| Case Patriot 4440, 120 ft, 4,542 L | 13.1 / about 17.6 | 4 (50/50 AUTO) | 380/90R46 (or 320/90R46) | 0.38 / 0.32 | 1.85 | 0.17 | 195 / 260 |
| Either sprayer on flotation | as above | 4 | 650/65R38; LSW800/55R46 | 0.65; 0.80 | 1.6; 1.5 | 0.25; 0.47 | 130 / 170; 70 / 92 (loaded, Patriot) |
| MacDon M1170 windrower + hay header | 5.9 / about 7.3 with a 1.4 t header | 2 drive (80% of mass, header on the front) | 600/65R28 bar (540/65R30 option) | 0.60 | 1.49 | 0.19 (AUTO) | 150 loaded; tail casters (2 x 16.5L-16.1, 0.42 m) about 100 |
| Tractor, JD 6175R class, 175 hp (baling) | 8.3 (shipping) / about 8.8 with baler tongue | rear 2 (60%), front 2 (40%) | rear 480/80R46; front 420/90R30 | 0.48; 0.42 | 1.94; 1.50 | rear 0.20; front 0.14 (AUTO) | rear about 130; front about 115 |
| Round baler, JD 560M class (full bale) | 3.4 / about 4.1 with a 0.7 t bale | 2 (tongue takes 0.4 t) | 14L-16.1 std or 21.5L-16.1 hi-flot | 0.36 / 0.55 | about 1.2-1.4 (UNVERIFIED) | 0.09 / 0.14 (AUTO) | about 195 / 125 |

Source notes per row (tags):
- R4045: total weight 16,400 kg with a 120 ft boom (15,444 kg carbon-fiber; 15,945 kg on the RDO listing); tires 380/105 R50, 420/95 R50, 480/80 R50, flotation 620/70 R46 or 800/55 R46; tread 3.05-4.06 m (120-160 in), hydraulic; crop clearance 1.47 m (58 in); wheelbase 4.30 m; turning radius 9.2 m ("garbled in the source"). CodeReady listing OPENED (third-party aggregator); RDO listing and the weight spread SNIPPET. Loaded mass assumes the listed weight is "dry" with fluids at shipping level (UNVERIFIED), so 20.9 t may be 0.5-1 t high.
- Patriot 4440: weight with widest boom 13,109 kg (28,900 lb), tank 4,542 L, wheel track 3.05-3.99 m (120-157 in), crop clearance 1.35 m (53 in), turning radius 7.5 m (24 ft 9 in) from the center of the rear axle, max 48 km/h, from the CNH brochure PDF (OPENED, read locally with pdftotext after the fetch tool could not decode it). Tire options 320/90R46, 380/90R46, 650/65R38, 620/70R38 are SNIPPET (Ritchie page for the 4430, hidden spec values for 4440).
- Tire load rating: a standard 380/90R46 is rated 9,645 lb (4.37 t) at 58 psi (400 kPa) for 25-30 mph; a VF version 14,330 lb (6.5 t) at 64 psi (SNIPPET). So a 4.4-5.2 t loaded corner is at or past the standard rating; sprayers that run loaded in canola use VF/IF tires at 55-65 psi, which puts true contact pressure near 400 kPa and the contact area near 0.11-0.13 m2. We therefore carry loaded sprayer pressure as 250-400 kPa (hole 1); 300 is the middle.
- Windrower: 5,942 kg (13,100 lb) with 600-65R28 bar tires and 16.5L-16.1 suspended tail wheels; wheelbase 4.29 m; field speed up to 29 km/h; tread 2.93-3.29 m front, 2.67-3.66 m rear (column assignment inferred by our fetch tool). MacDon M1 page OPENED. Tire package adds about 522 kg (SNIPPET). Header mass: a 13-16 ft hay header is not on the page; 1.4 t is borrowed from an R1 rotary disc header at 1,364 kg (SNIPPET), and 02-machines gives 2.45-2.63 t for the 40 ft draper (SNIPPET), so use 1.4-2.5 t.
- Tractor: shipping weight 8,299 kg, wheelbase 2.79 m, width 2.55 m (tractordata, OPENED); tires 480/80R46 rear, 420/90R30 front (SNIPPET, same as 02-machines); OECD test mass 8,391 kg (SNIPPET).
- Baler 560M: shipping 3,389 kg (silage model; precutter 4,239 kg), width 2.26 m with std tires, 2.85 m on hi-flotation, pickup 1.8 m, bale 1.57 m wide, 0.81-1.83 m diameter, tires 14L-16.1 8PR or 21.5L-16.1 10-ply (SNIPPET, sources disagree). Vermeer 605N: 3.9 t fully optioned (SNIPPET), same class.

Geometry we can use directly (computed):
- Windrower: wheel centers 3.0 m apart (tread 2.93-3.29), tires 0.6 m wide, so the inner edges are 2.4 m apart and the 1.5-2 m windrow passes between them. Drive tracks run on cut stubble on both sides of the windrow, not through standing crop; only the tail casters run in the windrow's lee.
- Sprayer track in a curve: rear-axle path radius = sqrt(R^2 - L^2) for wheelbase L = 4.3-4.47 m. At R = 18.3 m the rear tire runs 0.51 m inside the front tire; at R = 7.5 m, 1.36 m. So the crease in a turn is a doubled band about 0.5 m wider than on the straight, for a front-steer machine (UNVERIFIED which of the three have rear or all-wheel steer).

## 3. Headland practice (question 2)

Sprayers in canola:
- Two headland passes at each end for slow-down, turn and speed-up room; where there are no rows, start with two rounds on three sides (Nebraska G1570, SNIPPET). Field borders get more overlap, skips and compaction from turning (same source).
- Wide boom means the headland loop is itself a spray pass: with the boom reaching the edge, the first loop's wheel line sits BOOM/2 = 18.3 m inside it; a second loop adds one BOOM. A grower may also run "one pass all the way around" and let section control cut the overlaps (Western Producer, SNIPPET).
- Turns: with a 36.6 m boom and 7-9 m minimum radius, adjacent-pass U-turns are semicircles of 18.3 m (our current lane 3 choice); skip-one or skip-two patterns are a time optimization (03-coverage-paths). Keyhole/loop turns are for narrow booms; with a 120 ft boom the headland's job is room, not radius. UK practice leaves a headland tramline for turning so the crop is not turned in repeatedly (Bayer UK, SNIPPET).
- Who makes the tracks: seeded tramlines (GPS, hydraulic closer on the seeder; a split row of about 14 in in the Australian example, SNIPPET) versus first-pass tracks of the sprayer. Prairie canola is mostly sown at 7.5-12 in rows with a 30-60 ft drill and sprayed on RTK lines; tramlines "set at seeding" are the exception outside the controlled-traffic growers (Ruwoldt, OPENED; NIAB uptake note, SNIPPET). Either way the lines come in multiples of the seeder width so passes meet without gaps.
- From the air (the Kentucky film and our brief): narrow dark creases where the canopy parts and closes over, not bare bands; two loops just inside the field edge; arcs joining pass pairs at the ends. Matches `trackDist`.

Hay:
- Swather: round-and-round suits sickle and disc mowers; self-propelled windrowers are mostly run back and forth. Typical hand-off: 4-6 perimeter rounds first for turn room, then straight passes on the long axis (forum threads, SNIPPET, anecdotal, no standard).
- Rake and baler: straight windrows are preferred because round balers and choppers feed badly in corners; one operator rakes one windrow around the field and then back and forth so the baler can leave the end of a windrow without a sharp corner. The baler follows the windrow at the field's own lines (our existing design).
- Tracks in hay: swather wheels on stubble either side of the windrow; baler tractor tires straddle the windrow about 1 m off the center line (UNVERIFIED).

## 4. Crop response (question 3)

Canola at bloom (1.0-1.5 m, branched, interlocked):
- No source we opened reports the width, depth or recovery of canola run over by a sprayer at bloom. Every yield study we found is wheat, corn or alfalfa. Treat the following as inference.
- Sources that bear on it: canola compensates for lost flowers and broken stems; green, bendable stems partly straighten after lodging, otherwise sclerotinia risk rises; in very wet conditions ground sprayers leave deep ruts and destroy the crop in the tracks (Canola Council, SNIPPET, pages returned 403). Agronomists reported "fewer sprayer tracks than expected" given sclerotinia risk, meaning tracks are an everyday thing in the Canola Council's reading (SNIPPET).
- Yield loss: no canola number. Area rule above (tire / boom) gives 2.1-3.3% for our geometry; field-scale studies in other crops give 1.6% (corn, 100 ft boom, SNIPPET), 1.6-5% (wheat, tire width and boom, OPENED Grainews: 18 in tires on a 60 ft boom 8 ac trampled versus 2.5 ac for 9.5 in on 100 ft; the article's own dimensions do not match a quarter section, so the percentages are estimates), up to 4% when spraying is delayed to tillering (OPENED Top Crop Manager). "Bell effect" (loss in rows beside the track, from compaction) is a commercial claim (OPENED Producer, no figure).
- Why the line looks like a crease (inference): at bloom the tire is 0.38 m wide and the axle legs and frame sweep stems aside over a width of about 0.6 m (tire plus about 0.1 m each side; clearance 1.35-1.47 m exceeds a 1.2 m canopy, so the legs, not the axle, do the pushing). Branches from both sides lean back over the gap within a few weeks, so what the drone sees is a shadowed slot 0.25-0.4 m wide (AUTO), not 0.6 m of bare soil. A pass made at bloom matts the plants more than a June pass (more mass, rigid flowering stems; later passes always do more damage, OPENED Top Crop Manager, wheat), and flattened plants stay down; one done in the rosette stage recovers and is already a slot by bloom.
- Persistence: tracks from narrow tires "remain visible at harvest" when the crop reaches about 7 in (OPENED Top Crop Manager, wheat). We therefore keep canola creases for the whole season; a pass made today adds to a line that already exists.
- Appearance depends on angle: looking along the row or from above shows the slot; at grazing angles the standing canopy hides it. Our canopy shader already does this (`trk` times `1 - 0.75 grazing^2`, half-width 0.3 m, mixed to `gap x 0.8`).

Hay stubble (alfalfa/grass, 8-10 cm after cutting):
- Stubble that short does not flatten much; what shows is bent and broken regrowth after about 3-5 days, soil exposed where the stubble is thin, and in damp soil a smear. UNVERIFIED for appearance. The yield literature is about regrowth: traffic breaks regrowing stems, losing 4-6% of the next cutting per day of delay after mowing, about 22% at 5 days; up to 70% of a field is driven on per cutting (OPENED Ohio State, same Wisconsin work). 5-7% less if traffic is within 1 day on dry firm ground, over 30% on wet ground (Nebraska, SNIPPET).
- Light and dark (UNVERIFIED; the same optics as lawn striping): flattened or bent stems that lie away from the viewer reflect the lit tips and read lighter; leaning toward the viewer, we see more shaded stem and gaps and it reads darker. So a track is light from one side and dark from the other. This is the same gold-by-angle logic as `reference/README.md`.
- Recovery: no source gave days. In a dry July first-cut regrowth is slow; we assume 7-14 days to a faint line and 21+ to gone (AUTO).
- Grass pasture: no source read. Tires on 20-40 cm grass leave a slightly lighter or darker band 0.3-0.6 m wide that recovers in days (UNVERIFIED); we give it the hay numbers.

## 5. Tracks by mass (question 4)

What we found:
- Contact pressure is about tire inflation plus 1-2 psi (7-14 kPa) for stiff farm tires; load per wheel / contact area (OPENED Penn State).
- Topsoil compaction tracks contact pressure; subsoil compaction tracks axle load. Axles over 10 t compact deeply under moist conditions; below 5 t it is unlikely; over 6 t is the Swedish threshold (OPENED, same). Our 4-wheel sprayer loaded has 8.8-10.4 t per axle (computed from 17.6-20.9 t split over 2 axles), at the limit; the windrower about 5.9 t on its drive axle; the baler tractor rear about 5 t.
- Rut depth for the same 3.6 t tire load: 2.01 in at 35 psi, 1.14 in at 12 psi (OPENED Penn State, table; peak stress at 14 in depth 28 versus 18 psi). That gives depth ~ pressure^0.5 (computed). Bekker sinkage laws give z ~ p^(1/n) with n usually 0.5-1, so exponent 1-2 by that route; the table says 0.5 because contact area also changes with inflation. Treat the exponent as unknown between 0.5 and 1 (hole 4).
- Lower pressure helps: field studies find larger tires and lower inflation reduce soil displacement (SNIPPET). The same reasoning is why flotation machines leave wide faint bands while narrow row-crop tires leave narrow, deeper creases.

Scaling rule for "heavier looks darker and wider":

```
d = crop_k * clamp( sqrt(GP / 300 kPa), 0, 1.2 )      // darkness 0..1; GP = ground pressure
w = tire_width + 2 * sweep                              // metres; sweep 0.10 m (legs/axle) for the sprayer, 0 for hay machines
w_turn = w + off_track(R, wheelbase)                    // turns, off_track = R - sqrt(R^2 - L^2)
crop_k: canola 0.85, hay stubble 0.30, pasture 0.20 (AUTO)
```

At d = 1 the canola crease is the `gap` color. Loaded sprayer GP = 300 gives sqrt = 1.0; empty ones 0.9; the windrower 0.7 and the baler tractor 0.65, times the hay factor 0.30 gives 0.2.

## 6. Rendering notes (question 5)

- Farming Simulator 25: deformation works on a 12.5 cm grid, stored as a sparse density map (tiles only where something was deformed); inputs are ground firmness and viscosity, wetness, vehicle weight, tire width and speed; slower vehicles sink faster; distant deformation is baked into the terrain texture with a normal map (GIANTS article, OPENED). FS community mods say narrow wheels are excluded from crop destruction in the base game and describe per-wheel rectangular footprints that accumulate into trails (mod pages, SNIPPET).
- Trail-map technique (generic): a top-down texture centered on the camera, stamped by wheels, blurred each frame so tracks soften and age; the trail mask drives vertex displacement and color (patent text and Godot shader, SNIPPET). Unreal practice for static tracks: remove the procedural grass instances through a local render target (forum, SNIPPET).
- Ghost of Tsushima: the GDC 2021 talks cover procedural grass blades (view-space stretching) and a vorticle wind sim; we found nothing on vehicle trails there (SNIPPET; both Vault pages are paywalled).
- For us none of that is needed. Tracks are a closed-form function of position (`trackDist`) and the machines are a closed-form function of time (`sprayLinesCpu`, `machinery.js`), so "where the sprayer has been" is the same schedule. Cost is one function, no state. The only new piece is a per-line time gate, so a hay track appears behind the machine and fades while a canola crease is permanent.

## 7. Design numbers (paste-ready; AUTO unless marked)

| Machine / crop | Tire width (m) | Crushed strip, straight (m) | Visible crease (m) | Turn arc strip (m) | Darkness 0..1 | Persistence |
|---|---|---|---|---|---|---|
| Sprayer, canola, bloom (R4045 / Patriot class, GP 300) | 0.38 (computed from tires) | 0.6 | 0.3 (current code half-width 0.3 = 0.6 m; narrow it) | 0.6 + 0.5 off-track at R = 18.3; headland loops same | 0.85 (shadow slot, not bare soil) | all season; a pass today adds to existing line |
| Sprayer, canola, rosette/June pass (the track we see in July) | 0.38 | 0.6 | 0.3 | as above | 0.7 | season |
| Windrower M1170, hay stubble (drive tires) | 0.60 | 0.6 | 0.4 | + 0.3 | 0.20 | fades over 7-14 days, gone at 21+ |
| Tractor 6175R, rear tires | 0.48 | 0.5 | 0.35 | + 0.3 | 0.20 | 7-14 days |
| Round baler 560M | 0.36-0.55 | 0.45 | 0.35 | + 0.3 | 0.15 | 7-14 days |
| Pasture (any of the above on grass) | as machine | as machine | as machine | as machine | 0.10 | 3-7 days |

Strip counts: two per machine, GAUGE apart. Sprayer 3.05 m (current `GAUGE`, matches R4045 tread 3.05-4.06 and Patriot 3.05-3.99, OPENED); windrower 3.0 m; tractor 1.9-2.3 m (UNVERIFIED); baler about 2.0 m.

Headland loops (already built): nL = 1 (2 in 2 of 5 fields); wheel-line centers BOOM/2 + i x BOOM = 18.3 m, 54.9 m from the edge; U-turn radius 18.3 m; corner radius 9 m. Sources agree on two headland passes; the Kentucky film shows two loops.

Hay field patterns (for the cut-line work later): windrower 4-6 perimeter rounds then straight passes (forum, SNIPPET); baler on straight windrows.

## 8. Holes

1. Loaded sprayer contact pressure: we have a 0.17 m2 footprint table value and a 400 kPa load-rated inflation. Resolve with a tire maker's load-inflation-footprint table (Michelin, Firestone, Titan) for 380/105R50 or 380/90R46 VF at 4.4-5.2 t. Matters little for visuals.
2. The sprayer's front/rear weight split (50/50 assumed) and whether the listed weight includes fluids.
3. Canola at bloom: no measured crushed width, recovery or yield loss in canola anywhere we read. Candidate sources: the Canola Council (403 to our fetcher, open in a browser), SaskCanola agronomy, an AAFC Lethbridge sprayer-tire study (the old Alberta archive page errored on our fetch).
4. Rut depth versus ground pressure exponent: one table (Penn State) gave 0.5; the Bekker route gives 1-2. For a visual, sqrt is safe. Söhne's contact-area equations were not found.
5. Whether Prairie canola tramlines are seeder-set or sprayer-made: no Prairie canola source read; only the Ruwoldt controlled-traffic grower (OPENED) and general notes. Sprayer steering type (front-steer or all-wheel) matters for off-tracking and was not confirmed.
6. Hay patterns rest on forum posts (SNIPPET, anecdotal); no extension standard.
7. Hay and pasture track appearance (light/dark by direction, days to recover) is from optics and judgment, no source.
8. Windrower header mass for 13-16 ft hay headers, baler tire size (the sources disagree: 14L-16.1 vs 21.5L-16.1), tractor tread width.
9. Nebraska G1570 (headland passes) and the Alberta wheel-track trial were not openable by our fetcher; the wording comes from search summaries.
10. Ghost of Tsushima vehicle and grass-interaction details are not in public pages; the talks are on the GDC Vault.

## 9. Sources

Opened (read the page or PDF):
- Case IH Patriot brochure (3240/3340/4440), https://preview.thenewsmarket.com/Previews/CNHA/DocumentAssets/461040.pdf (read locally: weights, track, turning radius, clearance, tank)
- Deere R4045 listing, https://www.codeready.org/sprayers/john-deere-sprayers/john-deere-r4045-sprayer (aggregator)
- MacDon M1 series windrowers, https://www.macdon.com/en/products/m1-series-windrowers
- John Deere 6175R dimensions, https://www.tractordata.com/farm-tractors/009/4/8/9480-john-deere-6175r-dimensions.html
- NTS Tire Supply, sprayer tire footprints, https://www.ntstiresupply.com/products/sprayer-flotation-tires (flat-plate areas; estimated by the seller)
- Western Producer, "Protect your crop from tire tracks", https://www.producer.com/crops/protect-your-crop-from-tire-tracks
- Grainews, "Narrow tires cut yield loss", https://www.grainews.ca/news/narrow-tires-cut-yield-loss
- Top Crop Manager, "The cost of trampling your crop", https://www.topcropmanager.com/the-cost-of-trampling-your-crop-895/
- Top Crop Manager, "Making tracks in reducing losses", https://www.topcropmanager.com/making-tracks-in-reducing-losses-555/
- Grainews, Ruwoldt controlled traffic, https://www.grainews.ca/features/ruwoldt-drives-on-the-same-tracks-always
- Penn State Extension, "Avoiding soil compaction", https://extension.psu.edu/avoiding-soil-compaction
- Ohio State, alfalfa wheel traffic, https://agcrops.osu.edu/newsletter/corn-newsletter/wheel-traffic-effect-alfalfa-yield-%E2%80%93-soil-compaction-or-crownshoot-damage
- GIANTS Software, FS25 ground deformation, https://www.farming-simulator.com/newsArticle.php?news_id=569
- Wikipedia, Headland (agriculture), https://en.wikipedia.org/wiki/Headland_(agriculture) (no passes or tramlines in it)
- Internal: `docs/research/machinery/01-03`, `SYNTHESIS.md`, `src/landcover.js` (`sprayLinesCpu`, `trackDist`), `src/plant/canopy.js` (`trk`).

Snippet-only (search summary, not opened or the fetch failed):
- Nebraska Extension G1570, https://extensionpubs.unl.edu/publication/g1570/html/view (fetch errored)
- Alberta wheel-track trial (archived), https://bac-lac.wayback.archive-it.org/web/20061207184900/http://www1.agric.gov.ab.ca/$department/deptdocs.nsf/all/eng3154 (fetch errored)
- Manitoba Agriculture, wheel ruts and corn yield, https://gov.mb.ca/agriculture/crops/seasonal-reports/pubs/wheel-ruts-corn-yields.pdf
- Canola Council pages (403): https://canolacouncil.org/?p=25819 (tracks, compensation, lodging), ?p=10235, ?p=11018
- Ritchie Specs, Patriot 4430/4440, https://www.ritchiespecs.com/model/case-ih-patriot-4440-sprayer (values hidden); RDO R4045 listing, https://checkout.rdoequipment.com/new-john-deere-r4045-sprayer-4045rn/
- Sloan Implement and Papé Machinery 560M listings; Vermeer Iowa 605N page, https://www.vermeeriowa.com/equipment/605n-baler/
- Wisconsin Extension alfalfa wheel-traffic pages, https://fyi.extension.wisc.edu/forage/effect-of-wheel-traffic-on-alfalfa
- Hay pattern forum threads, https://forums.yesterdaystractors.com/threads/hay-cutting-pattern.1472680/ and https://forums.yesterdaystractors.com/threads/haying-pattern-in-field.377823/
- Bayer UK headland article, https://cropscience.bayer.co.uk/blog/articles/2023/07/how-to-avoid-headland-headaches
- NIAB, CTF in Canada, https://niab.com/sites/default/files/imce_uploads/VirtualEvents/10.%20CTF%20in%20Canada.pdf; GRDC CTF in practice
- Farming Simulator mod pages (Realistic Tire Crop Destruction, FS25), trail-map patent and Godot shader pages, Unreal forum thread on static tracks
- Ghost of Tsushima GDC 2021 talks, https://gdcvault.com/play/1027214 and https://gdcvault.com/play/1027350
