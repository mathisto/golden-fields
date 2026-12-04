# Polish ledger (started 2026-12-04)

TL;DR: one row per thing in the world: its research, how it has been judged near (< 30 m), mid (30-300 m) and far
(> 300 m), and what still breaks. Built from a sweep of 31 goldens (`.scratch/shots/sw-<G>.png`, hopper M1 Max,
pinned seed 1, hillAmp 6, hillWavelength 420). Fix worst first; strike a defect when a shot proves it.
Next session starts at the first unstruck item under "Worst first".

Judged: **ok** reads right, **weak** reads as CG, **bad** breaks the look, **-** not judged.

## Worst first

1. ~~**Cattle (K1)**~~ partly fixed 2026-12-04 (`k1-coat`, `k1-body`): Angus black, not gray (the sheen was 5x the
   coat's albedo), baldie faces on the front only, a sagging barrel. Coat and form (`ct-K1-a` -> `ct-K1-c`): hair streaks
   laid tail-ward (faded under a pixel), mud low on legs and belly, a velvet rim edge-on; the body, head and legs are
   Catmull-Rom splines through their key rings (body 10 -> 28 rings, 14 -> 20 sides), so the barrel is round, not
   faceted. The rump is square (`ct-K1-d`: hind rings boxier, out to the hooks). Legs (`ct-K1-e`): forearm and gaskin
   muscle, a knobbed knee, a pointed hock, thin cannons, fetlocks and a forward pastern. Still: no udder or sheath.
2. ~~**Slough margins (W1, W3)**~~ fixed 2026-12-04 (`w1-belt2`, `w3-belt`): a paler sedge margin outside
   the cattails, stems striped round the rim in ~0.2 m and ~0.9 m clumps, brown heads, the belt's height in clumps.
   Water's edge (`sl-W1-a` -> `sl-W1-d`): the belt's width varies +-35% round the rim in bays and points ~10 m apart,
   one scaling inside every basin distance (mesh, cattails, mirror, CPU twin), so the water line wanders. Far belt top
   (`sl-W1-e`): a second clump octave ~3 m apart (+-20%) on a 192-step rim, so the top heaves in clumps. Far fringe
   (`sl-W1-f`): a second cattail tier, 60-200 m on 1.2 m cells, one tuft each, its tips and brown heads standing out of
   the band's top; cost within noise (W1 24.0 ms with, 25.1 without, M1 Max).
3. ~~**Broken cumulus at a low sun (C1)**~~ partly fixed 2026-12-04 (`cl-C1-a` -> `cl-C1-c`, midday `cl-sky-a` ->
   `cl-sky-b`): the felt was the lighting, which marches only the smooth weather field; the billows now shade
   themselves (crevices 0.55x, lobes 1.25x), a second erosion octave (85 m) under the 260 m one, and the base lifts in
   lumps, so clouds break into separate heaps with gaps. Cover reads ~0.1 lower for the same `cloudCover`; ground
   shadows still come from the un-eroded field (a little larger than their clouds). Still: no photo to judge the
   low-sun bodies against; the bright rims toward the horizon remain streaky.
4. ~~**Dry slough (W2)**~~ fixed 2026-12-04 (`dry1` -> `dry1h`, `dry2b`, `dry-top4`): the dry basin's zones never drew (its
   varyings read positionLocal after positionNode replaced it, so the whole basin was mud with a square-grid crack
   pattern); now a foxtail ring, pale mud drying toward it, a damp center, weeds creeping in; Worley mud polygons with
   a second generation and curled rims; no terrain holes (floor 15 cm up), no dark outline (ring starts at shell
   height). W2 golden re-aimed at the dry basin (-872, 1328): it had drifted onto open pasture.
5. ~~**Dust plumes (D1, W3)**~~ fixed 2026-12-04 (`du-D1-a` -> `du-D1-d`, `du-D1-z` -> `du-D1-z5`): the curtain was a bug:
   the segment loop's `k` shadowed the dryness `k`, so a segment's density grew with its index and the plume was densest
   ~30 s (600 m) back. Now densest at the vehicle and thinning per the audit (D0 7); per-kind initial wake (audit rec. 3:
   pickup 1.5, crossover 1.4, sedan 1.2, grain truck 2.2, tractor-hopper 2.6 m); the edge heaves in lumps 3 widths long;
   billows no longer stretched along a foreshortened trail; the foot meets the road (no fade over a whole sigma).
   Still: no photo to set height and length against (audit lane 2).
6. ~~**Houses**~~ partly fixed 2026-12-04 (`hq0`-`hq4`, `ht3-y90`): five types by era (bungalow, 1.5-storey with a
   gable dormer and upper gable windows, foursquare with a hip roof, dormer and porch, ranch with a garage wing,
   single-wide), dark asphalt roofs (albedo 0.065-0.14), shingle courses 14.3 cm along the slope, whole window cells
   only. Research `buildings/01-farm-buildings.md`. Trim (`tr1`, `tr2`, `tr0`, `tr3air2`): white fascia, rake boards, soffits and corner boards; each wall's windows fit its own length (gable ends clipped them). Age (`ruin2c`, `ruin6`): ~15% of yards abandoned and ~30% of the rest keep the old homestead house beside the new, gray or faded boards, black window holes, shingles gone in patches; gable windows whole and centered under the ridge (`hq1d`). Steps and a garage door (`st-hq0`, `st-r4`): concrete steps to the front door, which now sits 0.55 m up over them; the ranch's garage wing in the house's siding with a white sectional door (no windows). Barns (`barn3c`, `barn-300`, `barn2`): a gambrel barn on ~45% of yards, red board (most), white or gray, weathered like the elevators, end doors and a loft door; `status().houses[5]` is the nearest. Gable-end walls no longer take the eave shadow (`eb-barn`, `eb-hq1`). `status().houses` lists the nearest house of each type.
   Yards near, 2026-12-04: glass with curtains, painted cased doors, brick chimneys, splash grime (`jh-f90c`); quonset
   end doors and streaks (`jq-a1`); sheds clad vertically with contrasting trim (`jb-a2`); ground shadows from every
   building (`jq-s1`, `jq-s3`); the lawn's grain, mow stripes and dry patches (`jl-a7f`, `jl-b1`); gravel stones, ruts
   and weeds with a crisp edge (`jg-a3f`). Trees, belts and bluffs shadow the ground (`treeshadow.js`, 2026-12-04:
   `jt-dbg18` the map from above, `jt-e9`/`jt-e10` the yard belt's shadow swinging with the sun); like the buildings'
   they take ~13% off the ground, the most Matt's `lighting` 0.6 mix leaves to the sun. Still: building shadows do not
   fall on other buildings, nor tree shadows on trees or buildings; the shadow passes are unmeasured on the 5070 Ti (within noise on hopper).
   Fixed 2026-12-04 (`jb-a2` -> `jb-a4`): gable roofs sit low by their rise over the overhang, so the underside meets
   the wall top (a 7 cm crack under every gable showed the roof's underside), and the soffit spans the walls only (it
   stuck out under the rake as a gray shelf across every gable end). The crop shell slopes down to a lot's line as
   to a field's edge (`jg-r1` -> `jg-r2`: cut sheer, the gap under it drew a dark rim round every lot from above; a
   hairline is left, the crop's 0.2 m floor). Every lot's outer corner faces its grid road (a north-south one bounds
   one x edge of every quarter; east-west ones half the z edges), and the lane runs in from that road's gravel through
   a gap in the belt rows to the working yard (`jy-l1`, `jy-l2`; it ran out the back to the field, and half the yards
   faced no road at all); the barn moved south of it. Ground shadows, building and tree alike, read faint at eye level (~13%): stronger needs a lower `lighting` flat
   share in daylight, Matt's call.
7. ~~**Shelterbelt poplars near (S1)**~~ fixed 2026-12-04 (`s1-before` -> `s1-open`): belt trees grow open: crown base at
   10-22% of the height (bluff aspen keep 40-55%), crowns a little narrower; flagged by a negative record.
8. ~~**Power poles near (G1, G2)**~~ fixed 2026-12-04 (`pl-row-a` -> `pl-row-c`, `pl-top-e`, `pl-foot-f`): research `powerlines/01-look.md`. Poles 10.4 or 11.7 m (were 12.5), 0.17 m top and 0.27 m at the ground (were 0.26 / 0.34), new brown / mid / silver-gray by age with checks, grain and a stained foot; a 0.15 m arm with pin insulators (gray, some brown) at 44 in, a pole-top pin, galvanized braces, a neutral on a spool 1.2 m below; spans +-15% with their own sag (0.010 +- 0.002, was 0.016); wires as thin as the real 12.7 mm, at least a pixel wide with the rest as coverage, dark gray. Transformers (`pl-xf-b`): a gray can, lid, primary bushing and
   hanger on the pole nearest each farmyard within 800 m of the line, hung on the yard's side (`status().power`). Still:
   no jumper or service drop from it; single-phase lines on the grid roads and the H-frame transmission line (new
   placements: wait on Matt under "no new generators"). Guys: the highway line has no corner, dead end or junction in
   range (its bends are <= 2.4 deg a pole), so none belong on it; they come with the grid-road lines' corners.
9. ~~**Aspen bark near (TG2)**~~ fixed 2026-12-04 (`bk-TG2-a` -> `bk-TG2-f`): lenticel rows staggered, each dash slid in
   its cell with its own length, thickness and darkness; branch scars are dark eyes (pointed at the sides), each its own
   size and place, not one tall diamond.
10. ~~**Elevators near**~~ judged ok 2026-12-04 (`el-c`): the corner boards carry the edges and the roofs overhang;
    company names on the head house by paint (POOL, PIONEER, FEDERAL, SEARLE, UGG).
11. ~~**Turbines**~~ partly fixed 2026-12-04 (`tb-near` -> `tb2-near`, `tb2-hub`, `tb2-n`, `tb2-s`, `tb-night-0.1`): the IEA
    3.4 MW reference blade (round root, 4.3 m max chord at 26%, near-pointed tip, twist and prebend tables) as an
    airfoil tube, 3 deg cone, 5 deg tilt, a 12.8 m nacelle with its cooler, an ogive spinner, RAL 7035 paint;
    mid-tower CL-810s flashing with the nacelle. Wear (`tb3-tower`, `tb3-top`): flange seams between four tower
    sections (coverage-faded under a pixel), dust on the lowest 15 m, an oil streak 35 m down the lee side on ~1 in 10,
    a dull band on the outer third's leading edge. Still: the oil streak not yet seen in a shot (none on the near one).

12. ~~**Spruce belts far**~~ partly fixed 2026-12-04 (`fy-se800` -> `fy-se800b`): each side of a cone has its own
    outline (long branches out, gaps in), the leader a thin spire. Still one flat dark tone per tree. Was: identical smooth cones, all one height and outline, edges
    clean as cut paper; real white spruce rows are ragged, uneven in height, with a drooping, irregular leader. Through a
    30 deg lens they are a few pixels and read fine.
13. ~~**Grain hopper cars mid**~~ fixed 2026-12-04 (`fy-se300` -> `tr-se300c`): a truck is its parts only (0.46 m
    wheels, the side frame, the bolster and its post up to the floor, which it now meets); the rest is air. Was: the trucks are black boxes with wheels painted on, with
    a visible gap between them and the body; the body's ribs read well.
14. **Far grass shrub lumps (grass-far/01 C4)**: not built. Research says shrubs are the far cue that lasts longest
    (snowberry, wolf willow, 1-2.5 m lumps on ~1% of pasture). It is a new instanced system, so it waits for Matt's
    yes under "no new generators".

## Entities

| Entity | Module | Research | Near | Mid | Far | Open |
|---|---|---|---|---|---|---|
| Canola | `plant/canola.js`, `plant/canopy.js` | `canola-pixels/`, `grass-wind/` | ok (G1, G4) | ok | ok (G2, sheen) | - |
| Cereal | `cereal.js`, `plant/canopy.js` | `landcover/` | ok | ok | ok (in motion 2026-12-04) | 2026-12-04 (`fb-base` -> `fb-c4` durum, `fw-old` -> `fw-new` wheat): the stems' band ended in a line at ~25 m: every cereal's stems took wheat's green (durum's shell is paler and bluer), without the field's tint, and they sank into the shell on one 18-30 m ramp while each ends at its own 20-30 m, so the early ones stood ~0.15 m over it; now each crop's own color and tint, sinking and fading to the shell over each stem's own last ~15 m. At the band's edge durum reads (129,143,90) against the shell's (133,143,100), was (108,130,58). Beyond the band the shell drew durum as horizontal streaks (its 1.6 m mottle at +-35%, squeezed by the grazing view); crops now keep 40% of it edge-on, grass all of it (`fb-c4` -> `fb-c5`; G1, G2 within 3 levels on <0.05% of pixels, gold share unchanged). Open: the band still reads as texture against a smooth shell at a grazing view |
| Lentils, peas | `legumes.js` | `legumes/` | ok (2026-12-04, `jl-down-e`, `jp-eye-b`) | ok (TG1) | ok | lentil quads are clusters of ~6 cm leaves (they were 0.25-0.4 m fronds), the shell under the tufts is the shaded interior (lentils: a leaflet pattern); pea flowers 2.5 cm. Pea and lentil colors still UNVERIFIED (no photo) |
| Hay, windrows, bales | `hay.js` | `machinery/` | ok (M3) | ok (M4) | ok | windrow feet frayed at two scales, clumps and stalks (`wr-tele-b` -> `c`, 2026-12-04) |
| Pasture, forage | `forage.js`, `landcover.js` | `landcover/`, `roadside/`, `grass-far/01` | ok (K1, F3) | ok (2026-12-04, `gf-past-e`) | ok (`gf-air-e`) | the dead-leaf share in 1.6-85 m octaves, footprint-faded (lateral CV 4-6% flat -> 4% at 20 m rising to 10% at 150-300 m); near blades take the same share. Far tufts 20-300 m (`fartufts.js`, C2): fine contrast 0.2-1% -> 4-4.6% from 35 m to the horizon (`gf-past-k`, `gf-K1-k`, `gf-F3-k`); the 20-35 m hand-off from the blades is the thinnest band. Not done: shrub lumps (C4), motion check of ring pops; no pasture photo to set contrast against |
| Ditch grass | `ditchgrass.js`, `roadside.js` | `roadside/` | ok (W1, T1) | ok | ok | - |
| Ditch flowers | `ditchflowers.js` | `wetlands/02` | fair (2026-12-04, `jc-7t`: drooping pea florets on round-shaded racemes, trifoliate leaves; Matt to judge) | ok (`jf-G1e`: a yellow haze over the clover's top half, alfalfa purple dots) | ok (thinned by distance) | still off by default (Matt, 12-02: the racemes read as floating blocks); each clover card is now a crown patch of 4 x 3 cells with a tilted raceme or a leaf sprig in most and a peduncle below, thinned toward the rim. 2026-12-04 (`jf-n3` -> `jf-n4`): racemes are a scalloped spike on a solid core (were a checker of alternate dots), green buds at the tip, each its own shade; leaflets a lighter bluish green (were dark clubs). 2026-12-04 (`jc-0` -> `jc-7`, `jc-7t` at 10 deg fov): florets are pea flowers hanging down and out on both sides of the axis (were a flat wedge with dots on one edge); each floret shades as a dome, a raceme as a cylinder, each sprig's leaflets tilt their own way, and the bush darkens inward and down (all faced the camera flat, so a bush lit as one sheet); seen small a raceme is a spindle; leaves are three narrow leaflets (were round lily pads); the bright hairlines through the bushes were fwidth taken after discards (now taken once at the top). Cost: about +1-2 ms over the old clover at a view filled with clover at 5120x1440 on hopper (69.7 against ~67.7 ms; noisy), florets skipped where racemes are spindles. Plants are 1.2-1.9 m (were 1-1.6, about the ditch grass's own height, so from the road they hid in it; `jc-G1` -> `jc-G1h`). From the road the far plants read as bare poles under a few dashes: the crown now runs from 0.42 H (was 0.6), leaves from 0.3 H and larger, the main stem stops at 0.62 H inside the crown, and small racemes are at least ~1 px wide (`jc-G1i` -> `jc-G1k`). Open: from the road the far plants are still airy and sparse next to the photos' haze; Matt to re-judge before it goes on |
| Highway, grid roads | `road.js`, `roadmesh.js`, `crossings.js`, `plant/canopy.js`, `forage.js` | `roadside/` | ok (T1, X1; grid roads 2026-12-04: `jd-canola5`, `jd-ditch4`) | ok | ok | grid roads up close were broken: the gravel stood at the next field's height (a meter up beside canola, rolling with the edge ramp) and the ditch was a near-black bare plane; now both lie on the ground with the crop rising past them over the field-edge ramp, a verge-colored floor and forage blades in the ditch. A lake stretch had also turned the plain native ~850 m past the valley rim (D1's whole scene) |
| Aspen bluffs | `trees.js`, `bluff*.js`, `fartrees.js` | `trees/`, `trees-near/` | ok (TG2, 2026-12-04) | ok | ok (fixed 2026-12-03) | - |
| Shelterbelts | `shelterbelts.js`, `fartrees.js` | `trees/` | ok (S1, 2026-12-04) | ok | ok | yard spruce rows from the road (2026-12-04, `fy-400` -> `fy-400c`, `fy-950u`): each cone was two flat halves meeting at a hard seam, one fill, a paper cut-out; now a round cone, a darker blue-green, drooping whorls (lit lower lip, shade under the tier above, the tier line wandering) with branch clumps along each tier, faded once a tier is under ~2 px. At ~150 m the whorls were big smooth waves: a frond octave (~0.8 m sprays with dark gaps) now mottles them, gone once a spray is under ~2 px (`fy-120c` -> `fy-120d`). The deciduous yard crowns read as smooth green hills at 150 m: near, their rims break into finer clusters and a third octave of round leaf clusters (staggered jittered grid, lit on top, dark gaps) shades them, only where a cluster is over ~2 px (`fy-120d` -> `fy-120g`; 400 m `fy-400c` -> `fy-400d`, 4.5% of pixels). Cost unresolved: a frame filled with the belt at 150 m, 5120x1440 on hopper, reads 80-86 ms with or without it (+-3 ms noise); the 5070 Ti should settle it |
| Valley, lakes | `valley.js`, `lakes.js` | `valleys/` | ok (V3) | ok (V2) | ok | lake mirrors the trestle, walls, trees (2026-12-04, `tres6`, `v3-mirror6`) |
| Sloughs, cattails | `slough.js`, `cattails.js`, `swale.js` | `wetlands/`, `wet-lows/` | ok (W1, W2) | ok (`sl-W1-f`) | ok (W4) | #2, #4; water mirrors its belt, the crop and far scene from the frame (`w1-m1d`, `w1-low2-m1`), wind ripples with cat's paws and a glassy lee (`w1rip2-*`) |
| Farmhouses, sheds, quonsets, bins | `farmyards.js` | `buildings/` | ok (glass, curtains, painted cased doors, brick chimneys, splash grime: jh-f90c, jh-t1..t4; quonset doors and streaks jq-a1; shed vertical cladding and trim jb-a2; ground shadows jq-s1, jq-s3; lawn jl-a7f, jl-b1; gravel jg-a3f) | ok | ok | #6; 2026-12-04 bins from the road (`fb-0a` -> `fb-0e` backlit at 400 m, `fb-270n` -> `fb-270n3` side-lit at 120 m): roofs pitched by the radius (34 deg; they rose with the wall height, 37-44 deg), a crease at the eave and the hopper rim (the lathe's smoothed normals made wall and roof one tone and lit a glint under every bin), far walls mirror the ribs' average with the prairie below the horizon (sky at ~20 deg everywhere made every far bin one flat pale tone), radial roof ribs, the lip's shadow line and the fill cap. Quonset end walls clad in vertical ribbed panels (`fb-r` -> `fb-r2`). Ladders up every bin and over its roof (`fb-270n5`); a grain auger leaning on one bin per row, ~30 deg up to the fill cap on a wheeled frame (`fb-270n8`). Open: no leg (bucket elevator) or spouts; tires are boxes (fine past ~150 m); no photo of a bin row to set tone against |
| Elevators, towns | `farmyards.js` | `buildings/` | ok (`el-c`) | ok (R3) | ok | - |
| Wind turbines | `turbines.js` | `turbines/01-look.md` | ok (tb2-hub) | ok (tb2-600) | ok | #11 |
| Power lines | `powerlines.js` | `powerlines/01-look.md` | ok (2026-12-04) | ok (T1, N1) | ok | grid-road single-phase lines, transformers, guys, H-frame transmission |
| Rail, trestle, trains | `rail.js`, `trains.js` | `rail/` | ok (2026-12-04, `jr-near-b`, `jr-front`, `jr-hop-b`) | ok (R1, R2) | ok | locomotive: frame, walkways, ~2 m hood, cab, low nose, handrails; hoppers: the cylindrical government car with four pockets. Potash trains share the cylinder (real potash cars are shorter, angular 3-bay); no roof hatches, ladders or end platforms |
| Cars, semis | `cars.js`, `cars/` | `cars/` | ok (garage `jg-pickup34`, `jg-semi34`, 2026-12-04) | ok (T1) | ok | night trailer roof judged right (`nt-e`, 2026-12-04): at -12 deg it has only skylight while the road beside it takes the truck's own headlight spill; at -4 deg roof 46 > road 39; amber side markers show from above |
| Machinery | `machinery.js` | `machinery/` | ok (2026-12-04: `jm-bal-b`, `jm-wr-b`, `jm-M2b`) | ok (M1-M4) | ok | glass cabs on the sprayer, tractor and windrower; the spray plane's tail boom tapers; standing hay's cut edge is straight (shell ramp by `cutHayDist`); thin parts keep their pixel share far off; M4 re-aimed at the windrower |
| Dust | `dust.js` | `dust/` | ok (2026-12-04, `jd-near3`: a grain truck passing at 15 m, the plume rolling off its trailer) | ok (D1, 2026-12-04) | ok | no photo for height and length |
| Cattle | `cattle.js` | `cattle/` | ok (K1, `ct-K1-e`) | ok (`jk-150`) | ok (`jk-400b`: dark specks behind the fence) | udder, sheath; fence posts far now keep their pixel share (they were white pickets at 400 m) |
| Waterfowl | `waterfowl.js` | `wetlands/01` | ok (2026-12-04, `jw-tele-2470b`) | ok (W1, re-aimed: `jw-W1e`) | ok (coverage-faded under a pixel) | birds float on the water under each one (they sank on the upslope side); lofted duck (boat body, upturned tail, low round head, flat bill); coots share the duck's shape scaled, no frontal shield shape. Sloughs keep clear of grid roads now; W3, W4 re-aimed |
| Birds, boids | `birds.js`, `boids.js` | `birds/`, `boids/` | ok (follow) | ok (B1) | ok | voice offset (sound paused) |
| Insects | `insects.js` | `insects/` | ok (2026-12-04, `ji-b10`, `ji-bee2`, `ji-d1`) | ok (`ji-n1` canola at 3 m, `ji-d2` darner from the shore at 6 m) | ok (none past 38 m: a 4 cm wing is 3 px there, faded from 32 m) | the body never drew on any kind (abs taken per vertex put both body edges at 1, so every body fragment was discarded); butterfly wings were half as deep as a cabbage white's and read as blades, now a swept forewing and a round hindwing with a notch, dark apex on the upperside and the forewing spot; the underside is picked from the wing's own face, not the body's up; blended with depth writes (alpha-to-coverage stippled the clear wings). Open: bee body is two crossed slivers (no fuzz), darner abdomen as thick as its thorax; no venation |
| Sky, sun, grade | `sky.js`, `atmosphere.js`, `grade.js` | `sky-clouds/`, `grade/` | n/a | n/a | ok | - |
| Clouds | `clouds.js` | `sky-clouds/` | n/a | n/a | ok (2026-12-04, `cl-C1-c`, `cl-sky-b`) | #3 rims; shadows from the un-eroded field |
| Twilight, night, stars | `stars.js`, `nightlights.js`, `nightpool.js` | `twilight/`, `night/`, `nightlight/` | ok (N4) | ok (T1, N5) | ok (N1) | - |
| Aurora | `aurora.js` | `aurora/` | n/a | n/a | ok (2026-12-04, N3: `ja-N3` -> `ja-N3h`) | off by default. The lower border rose over 11 km (1.6 deg at 380 km): a soft edge with dark sky under it read as a hill against lit sky; now a 3 km rise with a bright 6 km band at the border, rays above. Open: naked-eye color is graded to a gray teal (photos show saturated green; the eye sees less, UNVERIFIED which to match) |
| Storms | `storms.js`, `clouds.js` | `storms/` | n/a | n/a | fair (2026-12-04, tenth pass: `st7-S2`, `st7-S2-sunset`, `st7-S2-el1`, `st7-S2-el0`, `st7-S2-dusk`, `st7-S2-lightning-dusk`, `st7-az-east`, `st7-az-downwind`, `st7-S2-rain2`; volume vs before: `st7-S2-vol`, `st7-S2-dusk-vol`, `st7-S2-sunset-vol`, `st7-S2-lightning-dusk-vol`, `st7-az-downwind-vol` vs the `-before` of each; refresh check `st7-S2-refreshed` vs `st7-S2-full`; before: `st6-S2` (fair), `st4-S2` (impostor, fair), `st3-S2` (billboard, weak); was bad: `js-S2`) | off by default and stays off. Each storm is a volume (Nubis-style envelope eroded by billow noise) baked into a 2048x1024 impostor at its true azimuth, with mammatus, a graded underside, lightning lit through the volume from 4 fixed flash points, rain and scud as volumes, occluded billows in shadow; the refresh is resumable per ray. Tenth pass: each bake first voxelizes the storm's big-billow extinction (192 x 128 x 48 over its box, one evaluation per voxel, ~0.7 ms) and the far sun taps, sky taps, rain and lightning taps read it (Frostbite / Hillaire 2016), so a lit sample is 6 density evaluations, not 13; the dotted underside at dusk went with it; rain shafts have ~1 km edges and finer streaks. The sunset color was checked, not changed: the sky's transmittance LUT and the storm's CPU sun tint agree to 2-4%, and the rendered mammatus carry the sun's hue at 9 km (pale peach at +3 deg, orange at +1, red at 0, orange-pink at -2), so +3 deg is pale by the sky model. Still CG: by day the mammatus are faint lumps; rain at 36 km a blue-gray curtain; from downwind the overhead tip is translucent with an even, crisp bright rim; a flash's light is one color everywhere; faint broad streaks on the underside at dusk. Cost at 5120x1440 on Metal, S2 (`fields.stormBench`, compute timestamps of the storm's passes, the view rendered and finished before each frame): a whole bake 84-99 ms per storm (was 169-183 measured the same way), only on jumps; a refresh median 0.23-0.26 ms a frame, p90 0.54-0.64, p99 0.93-1.0, max 1.16-1.24, none over 1.5 (was 0.43 / 1.20 / 1.75 / 2.32), 17 s at 60 fps; the result equal to a whole bake to 3/255; steady state below noise (7 alternating pairs, median -0.1 ms). Next: the towers' smooth union in the volume too (every evaluation skips the 16-lobe loop: a shorter refresh), measure on the 5070 Ti |
| Terrain, ground | `world.js`, `landcover.js` | `landcover/`, `valleys/` | ok | ok | ok | - |
