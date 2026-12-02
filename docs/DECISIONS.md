# Decision log

Every decision that shapes the world goes here. **MATT** = Matt decided. **AUTO** = made on Matt's behalf during the
autonomous run (authorized 2026-12-02); reverse any AUTO line by saying so. Newest first within each section.

## Settled by Matt

| Date | Decision |
| --- | --- |
| 2026-12-02 | Autonomous iteration until Fri 2026-12-04 14:00; log AUTO decisions here; Sonnet research fans per feature |
| 2026-12-02 | Wind is one universal field for canola, trees, turbines and clouds |
| 2026-12-02 | Trees: camera walks up to a bluff's edge (~5 m) but never inside; aspen bluffs before shelterbelts |
| 2026-12-02 | Performance: 60 fps floor, 120 fps goal also in tree-heavy views |
| 2026-12-02 | Commit after every working step; no attribution lines |
| 2026-12-01 | WebGPU only; 32:9 at 5120x1440; 60 fps floor, 120 goal (README) |
| 2026-12-01 | Golden shots byte-identical on Matt's GPU; cross-GPU identity not required |

## AUTO (made on Matt's behalf; easy to change)

| Date | Decision | Where | How to change |
| --- | --- | --- | --- |
| 2026-12-02 | After Matt's feedback (distant trees read as green lumps): distant bluffs, field belts and farmyard rows get lit crown impostors (~9k, out to 5.5 km); the bluff shells drop to 45% (the edge trees stand at the outline, trunks in front), belt walls to 70% and yard hedges to 60% as fill under them | `fartrees.js`, `bluffmesh.js`, `shelterbelts.js`, `farmyards.js` | farTrees 0 restores the shells and walls |
| 2026-12-02 | After Matt's feedback (the crowns strobed): leaf quake 0.35 -> 0.12 rad and only within ~60 m; the pale underside shows only in gust silvering, as a smooth share; leaf disks antialiased (alpha to coverage, no alpha test) and merged into one opaque blob per card when below ~2 px; leaf cards 1.4 m (fuller crowns). Live params leafFlutter and leafCardSize set to match | `trees.js`, state | leafFlutter, leafCardSize, leafSilver |
| 2026-12-02 | Lamps light the ground once it is dark (-1 to -4 deg): 16 nearest yard/street lights within 1.2 km, 12 nearest headlights within 300 m; added after shade() so light.js is untouched | `nightpool.js` | nightLights 0 |
| 2026-12-02 | Aurora as an option, off by default (rare in July this far south); curtains as analytic sheets, not lane 2's march (it grained) | `aurora.js` | aurora 0..4, auroraDist km |
| 2026-12-02 | July ditch wildflowers past the mown 4 m strip: sweet clover bands (~1/3 of the ditch), rare alfalfa, scattered forbs. **This changes G1** (its ditch is in a clover band, ~1.5% of pixels) | `ditchflowers.js` | roadFlowers 0 restores G1 exactly |
| 2026-12-02 | Waterfowl on 45% of sloughs: 2-11 brown (eclipse) dabblers near the rim, 0-8 diving coots, a brood on one in six; numbers from recall (UNVERIFIED) | `waterfowl.js` FOWL | waterfowl param (0 = none) |
| 2026-12-02 | Storms redrawn as lit billboards (a crisp silhouette with pseudo-3D shading) instead of a ray march; still off by default because they would join G1's horizon | `clouds.js` stormMarch | storms 0..1 (share of storm cells) |
| 2026-12-02 | Cattle on half the grazed pastures at 0.8 head/ha (UNVERIFIED), coats 53% black, 17% red, 15% baldy, 10% Charolais, 5% Hereford; none on hayland in July; lying share 12% at low sun to ~50% at midday | `cattle.js` CATTLE, COATS | cattle param (0 = none, 2 = twice the herds) |
| 2026-12-02 | Crepuscular rays in the sky: shaded air below the slab loses 0.8 of its in-scatter; on from 3-5 deg of sun, off by 30 (G1 at 0.3 deg unchanged); sky only, not over the ground yet | `clouds.js` shaftLoss | rays 0 = off |
| 2026-12-02 | East-west field shelterbelts on the east-west quarter lines, on ~1 line in 10 (north-south ones stay at 1 in 6); they stop short of the highway right-of-way and the rail; G1 gains a far belt line on its horizon | `shelterbelts.js` beltsAt | the 0.1 share in the E-W loop |
| 2026-12-02 | The valley woods' crown layer settles onto the slope where the camera looks up at it more steeply than ~2 deg (it is a shell with no trunks: from below, it hung in the sky) | `plant/canopy.js` | the smoothstep(0.02, 0.06) on upSlope |
| 2026-12-02 | Twilight exposure adaptation: below the horizon the scene is lifted by rel^-0.8 (rel = our measured sky curve), capped at 15 stops; nothing changes with the sun up | `world.js` twilightAdapt | adaptation 0 = fixed exposure; adaptMaxEV |
| 2026-12-02 | At dusk the land falls 1.1 x sqrt(depression) stops below the sky (2.8 stops at -4 deg, 4.4 at -9); the flat palette share follows it | `world.js` | landDusk |
| 2026-12-02 | Low-light color loss: dim pixels drift to a cool gray from -2 to -10 deg (strength 0.6), bright lamps exempt; the land's skylight turns blue | `atmosphere.js` displayKnee, `world.js` | mesopic, duskBlue (0 = off) |
| 2026-12-02 | Stars, moon and artificial lights stay at display level (not adapted), unlike lane 2's advice | `world.js` | adapt them via adaptNow.A |
| 2026-12-02 | The canvas is opaque and shots write alpha 255 (alpha-to-coverage edges showed the page through the canola); G1 hash rebased once | `gpu.js`, `shot.js` | alpha: true |
| 2026-12-02 | Deferred lighting not done in this run: 47 distinct programs (~1 MB WGSL) recompile on a shared edit (~1.8 s); merging same-code materials gains nothing (three already shares them) | `docs/HARNESS.md` | a deferred-lite pass, later |
| 2026-12-02 | Windrowers cut about half of the standing-hay fields: 15 km/h, a 9 m header, one windrow per pass on the same lines the windrowed fields use; behind the cut line the nearest such field reads as stubble and windrows | `hay.js` CUTTER, `canopy.js` cutHay, `machinery.js` | CUTTER.share, v, busy |
| 2026-12-02 | Swainson's hawks circle over fields being mowed (they hunt the exposed rodents) | `birds.js` | the cutterPlan branch in the hawk field |
| 2026-12-02 | The CP line runs 650 m west of Highway 1 (behind the golden views), drawn as two tracks 4.3 m apart although the real line is single track with sidings | `rail.js`, state railX | railX; TRACK_SEP |
| 2026-12-02 | The track's grade line ignores the valley, so a steel trestle carries it across (towers every 30 m) | `rail.js` | deckAt in rail.js |
| 2026-12-02 | Trains every 20 minutes each way (real ~23 a day) at 89 km/h: grain trains of ~140 hoppers with head and mid locomotives, one in three potash | `trains.js` | trainHeadway; consist() |
| 2026-12-02 | A rail town every 14 km (the nearest 2.6 km south of the origin) with 1-3 wooden elevators, ~18 houses, a church and shelterbelts | `landcover.js` townCpu, `farmyards.js` | TOWN_* in landcover.js |
| 2026-12-02 | Valley woods near the camera are real aspens on a 7 m jittered grid: all within 60 m, edge trees only to 140 m; heights 9-13 m; a dark forest floor under them | `trees.js` follow, `world.js` terrain | RW and G in trees.js |
| 2026-12-02 | A Qu'Appelle-like valley north of the hero quarters (z 3.9 km, 120 m deep, 2 km wide, 800 m floor), lakes on its floor, coulees every ~1.1 km | `valley.js`, `lakes.js` | Land panel: valley; valleyZ/Depth/Width/Floor |
| 2026-12-02 | Highway 1 crosses the valley in a road coulee at a 5.5% grade instead of curving down the wall | `valley.js` GRADE, ROAD_* | a diagonal descent is the alternative (SYNTHESIS 4) |
| 2026-12-02 | Valley walls: north-facing aspen woods, south-facing native grass; no crops on the walls | `landcover.js` valleyCover, `canopy.js` | the rule in landcover.js |
| 2026-12-02 | Sprayer wheel tracks in canola: pairs 3.05 m apart every 36.6 m (120 ft boom, UNVERIFIED), with the field's seeding direction; no plants in a ~0.6 m track; far, dark lines that fade at grazing angles | `landcover.js` trackDist, `canola.js`, `canopy.js` | BOOM and GAUGE in landcover.js |
| 2026-12-02 | Flax blooms in the morning: open while the sun is east of ~190 deg azimuth, gone by 230 (lane 2: petals drop by early afternoon); near, two stems in three carry a blue cap; far, a lavender haze that thickens at grazing angles. Matt's live azimuth 195 shows a partial bloom | `world.js` flaxBloom, `cereal.js`, `canopy.js` | the azimuth ramp in sunTints |
| 2026-12-02 | Car lamps: daytime running lights by day (Canada), heads and tails full on as the sun drops below 10 deg; additive glow sprites at least ~2 px so distant traffic reads as paired lights | `cars.js`, `world.js` lightsOn | the ramp in sunTints; glow size in cars.js |
| 2026-12-02 | Clouds are lit by the sun's color at their own height (transmittance from the slab's middle; cirrus from 8.5 km), so at sunset they stay bright and orange after the fields dim; their skylight is view-independent (zenith + horizon all around); cirrus softened to 3 octaves | `world.js` sunTints, `clouds.js` skyAmbient, `sky.js` | revert to `u.sunTint` in `clouds.js`/`sky.js` |
| 2026-12-02 | Hay: forage fields are pasture 35%, standing hay 15%, windrows 25%, baled 25%; windrows every 9 m, 1.8 x 0.45 m; bales every 90-150 m along the lines, to 4 km | `landcover.js` hay(), `hay.js` | Land panel: hay; the shares in hay() |
| 2026-12-02 | Bluff and slough cell searches are real loops with a uniform bound: shared-shading reloads 2x faster, +0.2 ms per frame at G1 | `bluff.js`, `slough.js` sdFn | unroll the loop again (JS `for`) |
| 2026-12-02 | Legume tops: peas semi-leafless (stipules, tendrils, white flowers), lentils pinnate (pale blue flowers); 0.3 m grid to 26 m, 6 SDF quads per tuft, A2C; tufts ride 3-12 cm above the shell | `legumes.js` | Land panel: legumes |
| 2026-12-02 | Clouds: volumetric cumulus slab 1.9-2.8 km, cover 0.35, feature scale 700 m, 48 steps marched at half resolution before the scene; dome heights from an edge-distance estimate (round shoulders, no cones); white-noise per-pixel offsets, no history | `clouds.js` | Sky panel |
| 2026-12-02 | Cloud shadows: one tap of the same dome map projected along the sun; their contrast is limited by Matt's `lighting` 0.67 mix | `clouds.js` shadowAt | cloud shadows, lighting |
| 2026-12-02 | Cirrus stays a 2D layer at 8.5 km | `sky.js` | later |
| 2026-12-02 | Sky: Hillaire 2020 LUTs in TSL compute (our own port, no dependency); aerial perspective by direction and distance replaces fog (`fogDensity` removed) | `atmosphere.js` | sky SYNTHESIS |
| 2026-12-02 | Sky radiance x pi x `skyGain` 3 against the ground: tuned so the horizon reads ~0.85 luminance like the photos (zenith #5e83b6, horizon #bfdae5 at 35 deg sun). Renamed from skyExposure so the Preetham value no longer applies | `state.js` | Sky panel |
| 2026-12-02 | One display curve for sky and surfaces: identity below 0.75 linear, exponential shoulder above (canola and the pixel metric untouched) | `atmosphere.js` displayKnee | change the knee |
| 2026-12-02 | Sun tint = CPU transmittance toward the sun, normalized to a zenith sun | `atmosphere.js` sunTintCpu | none |
| 2026-12-02 | Wind: one clock (slow 90/300/1200 s pulses of 12/10/8 %, integrated travel D(t)) moves every pattern; direction is one constant, veered 15 deg clockwise with height | `wind.js` | Wind panel: slow pulses, veer |
| 2026-12-02 | Wind profile: U10 = 2.5 x canopy top, shear exponent 0.12 above 20 m, saturating at 220 m (hub 3.6x, clouds 3.9x canopy top) | `wind.js`, `state.js` | Wind panel |
| 2026-12-02 | Gusts: four bands (400/80/20/4 m, 4:1 and 6:1 stretched along the wind) replace the round 45 m cells; far canopy takes the two large bands | `wind.js` | gusts, gust size |
| 2026-12-02 | Clouds drift at the physical cloud-level wind (`cloudSpeed` removed; `cloudWindScale` exaggerates it). Matt's live cloudSpeed 31 was about 4x physical | `world.js`, `sky.js` | cloud wind x physical |
| 2026-12-02 | Trees lean 0.04 rad at 10 m/s (U^0.9), free sway 0.28 Hz at 14 m scaling 1/H; canola keeps its speed-squared bend (Matt's tuning) | `trees.js`, `state.js` | Trees panel |
| 2026-12-02 | Deferred: gust events, turbine yaw lag, cloud morphing, diurnal cycle | wind SYNTHESIS | ask |
| 2026-12-03 | Trees T4 (walk-up): aspen bark with lenticel dashes, branch scars and a rough base; the bluff interior gets dappled foliage mottling within ~80 m. The camera inside a bluff stays unsupported (Matt: never inside) | `trees.js`, `bluffmesh.js` | none |
| 2026-12-03 | Hot reload keeps unchanged systems (cache keyed by factory function and shared deps, persistent uniforms, counted disposal): leaf edits 0.1-0.2 s, shared-module edits 0.8 s | `hot.js`, `world.js` | delete hot() wrappers |
| 2026-12-02 | Cereal heads: upper stems and green July heads of wheat, durum and flax on a camera-following 0.15 m grid to 30 m, sinking into the shell toward the edge; ~0.15 ms where none draws. Golden canola region widened to 4 km east, 5 km along the road; grid road lines offset half a period so none runs under the highway or out of the golden views | `cereal.js`, `landcover.js` | cereal heads toggle |
| 2026-12-02 | Grid roads: gravel on section lines, north-south every mile and east-west every two miles, 9 m of gravel and grassy ditches to 10 m, drawn by the far shell (color only) with plants kept out | `landcover.js` gridDist, `canopy.js` | grid roads toggle |
| 2026-12-02 | Farmyards: ~1 quarter in 10 (from ~13 farms per township), a 170 m lot in a hashed corner; three-row shelterbelt on the two outer sides (spruce 16-20 m, deciduous 12-15 m, caragana 4.5 m), 4-7 hopper bins plus 1-2 flat-bottom bins, a quonset, a house and a colored machine shed; bin and shed sizes SNIPPET; golden quarters stay open | `farmyards.js`, `landcover.js` | Road panel: farmyards, farm density |
| 2026-12-02 | Sloughs: one visible pothole per 350 m cell at 0.35 chance weighted to low ground, R 15-55 m, a 5 m cattail ring rising to 1.6 m, open water following the ground with a sky mirror and sun glint; crops keep out | `slough.js` | Road panel: sloughs |
| 2026-12-02 | Land cover v1: quarter sections (805 m) whole or halved, crops by the Regina-plains/east July mix (canola 34, wheat/barley/oats 24, durum 14, lentils 10, peas 6, flax 4, pasture 8 %); other crops are shell-only with height, tint, tramlines, edge weeds, head sheen and wind; quarters east of the road at the origin forced canola for the goldens; crop colors UNVERIFIED | `landcover.js`, `canopy.js` | crop mix slider; landcover SYNTHESIS |
| 2026-12-02 | Power line along the east carriageway: 12.5 m wood poles every 90 m (SaskPower rural), crossarm with three sagging conductors, 18 m out from the carriageway center (offset UNVERIFIED for Hwy 1) | `powerlines.js` | Road panel |
| 2026-12-02 | Highway 1 is four-lane divided (research lane 1): two carriageways of our two-lane cross-section at +-19.7 m, a 30 m depressed grass median with one swale (width UNVERIFIED), white lane dividers, yellow median edge lines; right lane 104 km/h with everything, passing lane 117 km/h light vehicles; road golden views moved 19.7 m out | `road.js`, `roadmesh.js`, `cars.js`, `cameras.js` | Road panel: highway, median |
| 2026-12-02 | Traffic v1 on the existing two-lane road (real Highway 1 is four-lane divided; that is the follow-up), one constant-speed stream per direction, 110 km/h, density 0.3 (~180 veh/h per direction), trucks ~35% | `cars.js` | Road panel; build the divided highway |
| 2026-12-02 | Cars: one superellipse body template from presets, chains for semis and B-trains, instanced wheels, blob shadows, analytic clearcoat and sun glint; 0.3 ms | `cars.js` | cars SYNTHESIS |
| 2026-12-02 | Ditch grass (M5): Tsushima blades in 7-blade tufts on a 0.3 m road-space grid, +-70 m around the camera, thinning at 15/30/50 m; olive base, straw only on the tallest tips, greener in the wet ditch; 0.46 ms at G1 | `ditchgrass.js` | Road panel |
| 2026-12-02 | Bluff shadows on canola: computed per plant in the compute pass (3 sun-ray taps of the bluff field below the edge crown), packed into the plant record; only plants within shadow reach pay. Not on the far canopy shell (beyond the plant rings) | `canola.js`, `light.js` sunMul | none |
| 2026-12-02 | Far canopy closes in under an elevated camera (inner radius uses 2.5x the height), fixing the bare disk when flying | `canopy.js` | canopyInner |
| 2026-12-02 | Trees T5 (first piece): gust silvering, up to 80% of leaves flip to the pale underside when the local gust exceeds 1.0-1.45x the mean, with a ripple running along the wind | `trees.js` | gust silvering slider |
| 2026-12-02 | Trees T3: real aspens in two edge-band rows (1.5 and 5.5 m inside, 3.5 m apart) out to 350 m, heights from the shell profile; within range the shell steps 7 m inward and keeps a low shrub skirt. CPU records, not compute culling (the count is small); 0.5 ms at 5120x1440 | `trees.js`, `bluffmesh.js` | Trees panel |
| 2026-12-02 | Bluffs: one per 500 m cell at density 0.35 (weighted to low ground), radius 12-45 m, up to 2.5:1 elongated, half aligned to the survey grid; canola keeps a 2 m skirt | `state.js` bluff*, `bluff.js` | Aspen bluffs panel |
| 2026-12-02 | Bluff shell value 0.2, base 0.4 (photo: bluff ~0.10 of sky). Under fog we reached 0.23 of sky; with physical aerial perspective 0.17 | `state.js`, `bluffmesh.js` | Aspen bluffs panel |
| 2026-12-02 | Trees are July only (canola bloom); autumn later | trees SYNTHESIS lead review | ask for a season system |
| 2026-12-02 | No download of large GDC/SIGGRAPH decks for trees | trees SYNTHESIS lead review | approve a download |
| 2026-12-02 | Bluffs render as an opaque crown shell with walls first; impostors only if spike S-T1 wins | trees SYNTHESIS | spike result |
| 2026-12-02 | Tree budget goal 1.0 ms (trees on minus off), not a gate | trees SYNTHESIS | `bench` deltas |
| 2026-12-02 | Aspen height 11-16 m to start (forest tables say 20-25 m; prairie bluffs shorter) | `state.js` treeHeight* | panel sliders |
| 2026-12-02 | Wind turbines: 100 m hub, 136 m rotor (Golden South SK), TSR 7.5, max 11 rpm, farms on a 7D x 3.5D grid along a westerly prevailing wind (farmDir 100) | `state.js`, `turbines.js` | panel sliders |
| 2026-12-02 | Turbine paint light gray `#e6e8e6` (UNVERIFIED) | `palette.js` | palette |
| 2026-12-02 | Road: two-lane, straight with a gentle 30 m curve over 1.6 km; yellow dashed centerline (Canadian convention UNVERIFIED); canola starts 19 m from the centerline | `state.js`, `roadmesh.js` | Road panel |
| 2026-12-02 | Canola LOD rings 24/45/90 m by default (Matt's live session uses 12/30/60) | `state.js` | Canola panel |
| 2026-12-02 | Plant culling is deterministic (ordered prefix sum), not atomic append | `canola.js` | none: required for byte-identical shots |
| 2026-12-02 | Far canopy: lean toward the viewer shows more green (tiltEffect -0.81 is Matt's live tweak, unconfirmed as the S8 answer) | live state | confirm or flip the slider |
| 2026-12-02 | Birds: three July kinds only (Swainson's hawk, barn swallow, red-winged blackbird flocks of 15-80); no gulls, ducks, perched birds or murmurations | `birds.js`, `docs/research/birds/SYNTHESIS.md` | add kinds in `birds.js` |
| 2026-12-02 | Bird densities: a hawk in 34% of 1.2 km cells, 0-3 swallows per 150 m cell within 450 m, a flock in 25% of 500 m cells within 1.8 km; circle radius 40-90 m at 60-220 m (UNVERIFIED) | `birds.js` | constants at the top of each block |
| 2026-12-02 | Birds thin out from 2 deg below the horizon and are gone by -6 deg | `birds.js` follow | `sm(-6, -2, ...)` |
| 2026-12-02 | Twilight clouds left physically dim (no boost): the fix is exposure adaptation in the grade layer | `world.js` sunTints | — |
| 2026-12-02 | Farm machinery: sprayers on canola tramlines first (one canola field in eight, at work 45% of the time, 20 km/h, generic paint), then an aerial applicator and a baler; windrowers deferred | `machinery.js`, `docs/research/machinery/SYNTHESIS.md` | `machinery` param off |
| 2026-12-02 | Aerial applicator: a yellow or white Air Tractor-class plane in ~1.5% of canola fields, a third of the time; 55 m/s, 4.5 m over the crop, 20 m swath, passes in a skip-7 order so each turn is a ~70 m pull-up semicircle (to ~50 m) | `machinery.js` | constants in the plane block |
| 2026-12-02 | Balers: half of the windrowed hay fields are being baled (10 km/h, line by line, a ~11 h cycle, busy 60%); bales appear at their drop time (GPU, no CPU rebuild); near windrow ribbons end on baled lines for the nearest baling field only; the far shell keeps its stripes | `hay.js` balerPlan, `machinery.js` | `BALER` in `hay.js` |
| 2026-12-02 | Franklin's gulls (12-40) wheel low behind every working baler; per-quarter field lists are memoized (cleared when a field param changes) so machinery and birds scan quarters cheaply (machinery 0.52 -> 0.13 ms CPU) | `birds.js`, `landcover.js` fieldsOfQuarterMemo | — |
| 2026-12-02 | Grid-road traffic for the view: a stream per grid road and direction, a vehicle every ~20 km (real roads: 5-40 a day), 68-90 km/h, pickups 60%, grain trucks 20%; none in the valley | `cars.js` gridTrafficAt | `GSLOT`, `GPRES` |
| 2026-12-02 | Dust plumes as capsule segments (1 s each, 70 s long), Gaussian across, erf along; wake sigma 1.5 m growing ~0.3 m/s^0.85, rising to ~10 m; coarse/fine decay 4 s / 40 s; no depth read (it split the render pass and broke the GPU timer): a fade toward the ground under each segment instead | `dust.js` | `dust` param off; constants in `follow` |
| 2026-12-02 | Power-line pole bases come from the CPU twins (records), with CPU hashes for the jitter, lean and tint: pole positions moved slightly; shade()'s sun and skylight gains became params with the same values | `powerlines.js`, `light.js` | — |
| 2026-12-02 | Night: below -0.5 deg the skylight floor (0.22) and the flat palette share of `lighting` fade to ~2% by -12 deg (`u.nightFade`); sunset views (Matt's 0.3 deg) are byte-identical | `world.js` sunTints, `light.js` | the ramp in sunTints |
| 2026-12-02 | Night lights: red beacons on perimeter turbines flashing together at 30/min (Standard 621 allows 20-40); a yard light in 70% of farmyards (70% amber sodium, 30% white LED); three rows of warm streetlights in each rail town; on from 3 deg above the horizon to fully on at -2 (photocells; so Matt's 0.3 deg sunset shows them at ~56%) | `nightlights.js`, `world.js` sunTints | `nightLights` param off |
| 2026-12-02 | Aerial applicators never dip below their field's ground in a turn over the valley | `machinery.js` | — |
| 2026-12-02 | Stars and Milky Way: procedural, ~15k stars to mag 7, Gaussian 0.65 px, B-V tints, twinkle near the horizon; the sky turns at the sidereal rate from 17.6 h (galactic center due south at t = 0); stars come out from -4 to -11 deg, the Milky Way from -10 to -16 (our twilight sky renders too dark to gate them by its radiance alone); skipped by a uniform branch by day | `stars.js`, `sky.js`, `world.js` | `stars` param off; `starGain`, `milkyWayGain`, `siderealHours` |
| 2026-12-02 | Fences around grazed pasture always and 60% of hayland, never cropland; 60% barbed (4 strands, posts 5 m, braces at corners and every 400 m) and 40% electric (2 strands, posts 9.75 m); a side on a grid road insets 12 m, a side on Highway 1 follows the right-of-way edge; posts to 700 m, wires to 260 m | `roadside.js` | `fences` param off |
| 2026-12-02 | Stop sign (our own stroke letters) and three delineators (white, amber reflector) on each side road where a grid road meets Highway 1, none in the road coulee or the valley; no continuous highway delineators (no Saskatchewan evidence) | `roadside.js` | — |
| 2026-12-02 | Cloud skylight split by height: tops take mostly the zenith, bases mostly the horizon ring (was one blend for the whole cloud); subtle at Matt's sunset (the sun's multiple-scattering term dominates there; purple-gray sunset bodies would need that term retuned, left for Matt) | `clouds.js` skyAmbientSplit | use `skyAmbient` in the march |
| 2026-12-02 | Water mirrors the cloud deck: the reflected ray meets the slab's lower third and reads the weather map there (no march), colored by the cloud base's light; lakes and sloughs | `clouds.js` reflect, `lakes.js`, `slough.js` | drop the `cl` mix |
| 2026-12-02 | Distant thunderstorms built but OFF by default (`storms` 0): from downwind they read as a mushroom and at sunset as a flat panel; see docs/research/storms/SYNTHESIS.md item 5 for what they need | `storms.js`, `clouds.js` stormMarch | set `storms` 0.6 to look |
| 2026-12-02 | Field shelterbelts: single rows on ~1 north-south quarter line in 6, full or partial, species caragana 30% / ash-elm 40% / poplar 18% / spruce 12%; instanced walls (no trees near the camera yet) | `shelterbelts.js`, docs/research/trees/SYNTHESIS.md addendum | `shelterbelts` param (0 off) |
| 2026-12-02 | The moon by params (phase, elevation, azimuth; default new = none, so no view changes): a Lommel-Seeliger sphere with maria, earthshine, a haze halo, lit limb toward the sun; moonlight a weak shadowless second light in shade() (~1/7 of full at a quarter) | `stars.js` moonSky, `light.js`, `world.js` | `moonPhase` 0 |
| 2026-12-02 | Hot-road mirage: on pavement at view angles under ~0.4 deg below the horizon, beyond ~70-220 m, with a high sun (12-35 deg ramp), the road shows the sky in the mirror direction with a wavering edge (angles UNVERIFIED; no objects mirrored) | `roadmesh.js` | `mirage` param 0 |
| 2026-12-02 | Ash and poplar belts within the tree range are real trees (3.5 m apart, staggered, 8% missing; aspen geometry stands in for both) over a low skirt of the wall; caragana and spruce keep their wall | `trees.js`, `shelterbelts.js` | `treeRange`; drop the belt block in trees.js |

- AUTO 2026-12-02: far canopy 256 rings instead of 96 (+0.26 ms at Matt's view, G1 6.49 ms) to remove the valley
  woods' sawteeth; reverse by setting NR back in `src/plant/canopy.js`.
- AUTO 2026-12-02: far tree cards tilt toward the camera from the air and stand one crown radius in front of their
  trunk; near leaf cards use two leaf layers and fade when edge-on (`src/fartrees.js`, `src/trees.js`).

## Open (needs Matt eventually, not blocking)

- Photographic vs painterly look (the grade layer keeps it reversible).
- Lean-sign answer for the gold effect (spike S8).
