# Roadmap (autonomous run to Friday 2026-12-04, 14:00)

Matt's brief (2026-12-02): keep polishing fields into the most beautiful, feature-rich little engine we can, without
waiting on him. Decisions made on his behalf are logged in `docs/DECISIONS.md` (tag **AUTO**) so he can reverse them.
Research and findings live in the knowledge base (`docs/KNOWLEDGE.md` indexes it).

## Paused 2026-12-04 (Matt): code cleanup first

No feature work until the cleanup in `docs/CLEANUP.md` is through. All four phases are done (2026-12-04, c8cd265);
its short "Left" list is open. Feature tracks below resume when Matt lifts the pause.

## Direction from 2026-12-03 (Matt)

Sound is paused. No new generators: polish what we have, first buildings and ordinary grass, above all from a
distance. The one new system is boids (track H): research birds heavily, then tweakable boids.

### H. Boids (plan: `docs/research/boids/SYNTHESIS.md`)
Research fan (flocking biology and data, algorithms, GPU and three.js, games and art) -> synthesis and lead review
-> GPU boids with live sliders -> replaces the closed-form blackbird flocks where it looks better. Shots stay
deterministic: a flock is simulated at a fixed step from a seeded start, so the same time gives the same birds.
- **M1 done 2026-12-03** (`src/boids.js`, `boids` 1 by default, panel folder "Boids"). Bars at B1 t = 60, 16 flocks,
  693 birds: polarization 0.94, nearest neighbor 0.95 m, long/thick 5.8, median bank 24 deg. Determinism: same hash
  twice, after a dirty live drag, and from a clean time path. Cost on hopper: about 0.035 ms a step for 16 flocks
  (live play is one step a frame); a full replay (up to 7,200 steps) takes about 250 ms. Bridge:
  `boids('bars' | 'list' | 'replay', {overrides})`.
- **M2 done 2026-12-03.** `boids('track' | 'track-median', {overrides})` replays to the live time, flies 20 s more
  read back at 20 Hz (the live loop holds), and returns per flock and the median: `swap` (share of each bird's 7
  nearest kept after 3 s) and the turn wave (`waveMs`, a least-squares slope of meters from the first five to turn
  against onset, in the turn event's 3 s or else the sharpest; `waveR2`; `crossS`, the 10th-90th percentile onset
  spread; `init`, the most initiators at once). Plain alignment made no wave (0.8 m/s, R2 0.25): the scattered informed
  birds bent the flock all at once. Now: **turn events** (`boidTurnEvery` 20 s, `boidTurnDeg` 90, `boidTurnInit` 8: the
  birds farthest out along a hashed direction wheel and hold 2.5 s) carried by the **inertial spin model**
  (`boidSpinJ` 150, `boidSpinEta` 6), with separation from the nearest bird only (`boidSepOne`) and a retune. B1 t 60:
  wave 19.2 m/s (starlings 9.4-21.3), R2 0.5, crosses in 0.32 s; swap 0.75; polarization 0.99-1.0 (starlings 0.96 +-
  0.03, at the top); NND 1.4 m; long/thick 7.1; median bank 6 deg (25 before: flight is level between turns).
  **Not judged in motion yet** (a still cannot show a wave): play B1 from t 60; flock 0's event is at about t 69.
  Per-flock wave speeds scatter 4-44 m/s (small flocks, 20 Hz sampling); more turns per run would steady the median.
- A shot after a scrub or a hot reload hitches ~250 ms per replay (fine for shots, felt live: chunk a replay across
  frames if it bothers).
- **Closed-form blackbird members deleted 2026-12-03** (Matt: "looks right, delete"); `birds.js` keeps the cells and
  paths (`blackbirdCells`) and voices each flock on its path. **Open:** that voice sits on the path, but the flock
  trails it by up to ~85 m (the path runs up to 27 m/s against the flock's 16.5 m/s cap). Fix: slow the path to
  blackbird speeds (8-14 m/s), or voice the flock at its simulated centroid (a GPU readback, a frame late).
- **Found in passing (not boids):** G1 is not deterministic: two shots in a row differ with `boids` 0, while B1 and
  the flock views match. Cause unknown; look before trusting G1 hashes.

### I. Polish: buildings and grass at distance
After H. Shots of farmyards, bins and ditch/forage grass from 50 m to 2 km, find what breaks the look, fix in order.
Pass 1 (2026-12-04), fixed: the yard's elm/ash row is real trees up close (cards read as wavy cloth); barn paint
peels along the boards; spruce cards break into noise sprays with sky holes at the silhouette; far-tree trunks sit
in their crowns' shade and fade by their width on screen (pale pickets under every bluff at 300-600 m); grid-road
ditches keep far tufts to 300 m (a flat olive band past 25 m); real trunks take `u.treeSun`/`u.treeAmb`.
Checked and fine: yards and bins at 600 m, 1 km and 2 km (also through a 2-3 deg lens, midday and golden hour);
the highway verge past the ditch grass. Open, in order:
1. The valley woods from the highway: done (dcdc224): the floor off the terrain and understory green, a closed
   canopy's shadow and sky occlusion, and the flat share of `lighting` hidden with the sky under trees. The understory
   (35fb765): leafy shrub and sucker clumps to 25 m (`forage.js` kind 7), leaf mounds to 190 m (`fartufts.js`).
   Shrub domes past 25 m in three greens with leaf clusters. Open: a seam at 20-25 m where forage's leaves meet the
   domes (different shapes, the same greens). Real aspens and shadows share one list (woodsAspens); the sunlit
   floor left is canopy gaps and the edge facing the road (correct with the sun on that side).
2. Spruce cards from inside a yard row (~5 m) still show flat; a real spruce (trunk and whorls of branch cards)
   in `trees.js` is the fix if the camera goes there.
3. Pasture blotches at 20 m are the grazing patches (`canopy.js` patchNoise), left as is; durum's pale mint, as is.

### J. Harvest and machines (Matt, 2026-12-04)
Done: ride the farm machines (double-click), ripe winter wheat, the combine's cut on every field at any distance
(`harvest.js`), the combine (`machinery.js combine`, research `docs/research/machinery/combine.md`). Next, in order:
1. Sprayer rebuilt (`machinery.js sprayer`, research `docs/research/machinery/sprayer.md`, Deere R4045 manual
   numbers): stilts with 1.45 m under the frame, 2.0 m tires on dual struts, the glass cab, the stainless tank, a
   stepped triangular truss boom with nozzles that bounces per wing. Open: spray haze when backlit, tire dust on
   dry headlands, the boom raised in headland turns, the cab seen from inside (no pillars or dash: back faces are
   culled, the combine too), the far boom beyond ~1 km unchecked.
2. Windrowers cut visibly on every standing-hay field, not just the nearest (`u.cutRect` holds one field): port
   `hay.js cutterPlan` to a GPU twin as `harvest.js` did for the combine.
3. Explorer mode, built (`explorer.js`; I or the panel's button). Open: bales and single birds are not picked
   (a bale reads as its hay field, a flock as sky), the elevators and the power line have no card of their own, and
   bluff crowns use one mean height for the ray (a pick can land behind a short bluff's top).
4. Combine polish: round the headland corners (the machine pivots at them), keep it off sloughs (machinery's
   detours), the grain cart and truck unloading on the go, chaff dust behind it (`dust.js`), the cut edge ramp on
   the headland rounds too (lands only now), and a measured cost (the GPU cut test runs per vertex and per pixel on
   ripe fields: not benched yet, the machine was loaded).

## Pillars (they win over any feature; boids bend pillar 3 by Matt's call)

1. **The loop is the product.** Edit, hot reload (~0.5 s), shot, numbers. Any step slower than a couple of seconds
   is the next task. New systems must not slow hot reloads (watch `fields.compileStats()`).
2. **Seed + code = world.** Golden shots byte-identical on Matt's GPU (`fields.determinism()`); no atomics or
   history-dependent effects in shots; time is an input.
3. **Fields, not agents.** Systems sample shared fields (height, road, bluff, wind, cloud); nothing knows its
   neighbors. Cars are a field too (positions are a function of seed and time, not a simulation).
4. **Measure, then build.** Every feature: research, synthesis with a lead review, milestones with exit checks,
   `fields.bench()` deltas at 5120x1440, commit each working step.
5. **Budget.** 60 fps floor, 120 fps goal (8.3 ms) at 5120x1440 on the RTX 5070 Ti.

## How each feature is done

1. **Research fan:** 3 to 6 Sonnet agents in parallel, one lane each (shipped games, papers, code, real-world data,
   rendering tech, art), each writing `docs/research/<topic>/0N-<lane>.md` with sourced claims and UNVERIFIED marks.
2. **Synthesis** (one Sonnet agent) to `SYNTHESIS.md`: adopted/rejected/deferred, architecture, bars, milestones,
   spikes. **Lead review** at its top: final calls, AUTO decisions copied to `docs/DECISIONS.md`.
3. **Build** milestone by milestone; shots and numbers at each exit check; commit each step.
4. **Record**: harness numbers in `docs/HARNESS.md`, new knowledge in the topic's research folder, backlog updated.

## Tracks, in order

### A. Trees (plan: `docs/research/trees/SYNTHESIS.md`)
Status 12-02: T1-T6 shipped (see Handoff); T7 budget pass needs the 5070 Ti's numbers; T8 waits on Matt's review.
T1 finish the aspen (crown fill, contact sheet, counts) → T2 bluff field with CPU/GPU twins and the opaque crown
shell with walls; canola and the far canopy keep out → T3 mid tier with compute records and indirect draws → T4 near
edge band (walk-up to ~5 m) → T5 light (crown normals, AO, translucency, gust silvering, bluff ground shadow) → T6
shelterbelts and farmyards → T7 budget pass → T8 golden review.

### B. One wind (Matt: "one universal constant")
Status 12-02: shipped, exit checked (below).
One `wind.js` is the only source of wind for every system: canola, trees, ditch grass, turbines, clouds.
- Direction and mean speed are one pair of params; already shared by canola, far canopy, turbines (yaw) and cloud
  drift. Make it explicit and remove the separate cloud speed.
- Research lane first: atmospheric boundary layer (log-law and power-law profile, wind veering with height, gust
  spectra: Kaimal, von Karman; the grass plan's open item 10).
- Build: `windAt(xz, height, t)` with a height profile; turbines read hub-height wind and its gusts (rotor inertia
  smooths them); clouds drift with the wind at cloud altitude (veered); trees and grass read near-ground wind.
- Exit: one gust front visibly crosses canola, a bluff, a turbine row and the cloud shadows coherently (strip
  cross-correlation, as in the wave tool).
- Exit, checked 2026-12-02: canola, the far canopy, crops, ditch grass, cattails and trees all read `windAt` on the one
  clock (the CPU twin matches the GPU within 0.0055 m/s over 256 points, `fields.windTwin()`), so a gust front is
  shared by construction. Turbines do not take spatial gusts, by R1: their 15 s inertia passes the 400 m band (about
  40 s at a point) at 0.39, about +-5% rpm between neighbors, so they turn with the clock's slow pulses only. Cloud
  shadows move with the cloud-level wind, as they should. No wave tool exists; the image-strip cross-correlation was
  not built (the shared field makes it redundant).

### C. Physical sky and volumetric clouds
Status 12-02: shipped (Hillaire LUTs, cumulus, shadows, rays, twilight); the sky/light rebuild is Matt's call.
- Research fan: Hillaire 2020 (precomputed transmittance, multiple-scattering, sky-view and aerial-perspective LUTs),
  Bruneton 2008/2017, Nubis (Horizon Zero Dawn / Forbidden West cloud talks), Frostbite physically based clouds
  (Hillaire 2016), three.js/WebGPU implementations, Rayleigh/Mie/ozone data.
- Build order: physical atmosphere LUTs replacing Preetham (Rayleigh, Mie, ozone; real sunset colors; aerial
  perspective for every surface from the same LUT) → volumetric cumulus ray-marched at reduced resolution and
  upsampled, deterministic (fixed blue-noise per pixel, no temporal history in shots) → cloud shadows from the
  volume → cloud lighting at low sun (lit undersides like Matt's sunset photo) → the grade layer (tone mapping) that
  the physical sky needs.
- Budget: sky + clouds under about 1.5 ms at 5120x1440 (PROPOSED).

### D. Cars on Highway 1
Status 12-02: shipped; the photo checks need `reference/drive/` on hopper.
- Research fan: vehicle proportions and classes on Saskatchewan highways (traffic counts, share of trucks and
  semis), procedural vehicle generation from code, headlights and dusk, motion without simulation.
- Build: traffic as a field. Each lane has deterministic vehicles: position(t) = phase(seed, i) + speed * t along
  the road curve, with spacing rules that never overlap. A kit of procedural vehicles from code (sedans, pickups,
  SUVs, semis with trailers, farm trucks, grain trucks), paint from a palette field, headlights at dusk, dust on
  gravel later. LOD by distance; compute-culled like the plants.

### E. Canola pixel cost and the gold effect
Status 12-02: spike S8 rendered (geometry says lean toward the viewer -> more gold at grazing views: the sign of
the default +0.8; strength is a look call, grass-wind SYNTHESIS). Experiment 1 (tiles front to back) and the shell's discard-first
are built, with the look checked; the ablation matrix is one command (`tools/bench-matrix.mjs`) waiting for the 5070 Ti
page, which decides experiments 2-6. Gold tuning B1-B4 needs `reference/drive/`.
The frame is pixel-bound (2.0 ms at 1/16 pixels vs 7.9 ms full mid-field). Larger far-ring shapes, earlier handoff to
the shell, plant MSAA options; then M4 gold tuning against the photos (B1-B4) and the lean-sign spike S8.

### F. Ditch grass (M5), then the backlog
Status 12-02: shipped, backlog included (`docs/BACKLOG.md` superseded by the Handoff).
Ditch grass blades on the plant plumbing; then sloughs, parcels/patchwork, power poles, grain bins, divided highway
(`docs/BACKLOG.md`).

### G. Sound (plan: `docs/research/sound/SYNTHESIS.md`)
Paused 2026-12-03 (Matt).
Status 12-02: M0-M10 shipped with the machinery tones; left A2 (a live drive, plays audio aloud) and A14 (Matt's ear).
Every sound synthesized from code (Matt, 2026-12-02: recordings only for offline tuning). M0 the harness
(`fields.listen` audio shots, MCP `listen`, gesture and mute, hot swap) -> M1 wind bed from the one wind -> M2 voice
pool and distance chain -> M3 wires and aspen -> M4 traffic -> M5 birds -> M6 insects and beds -> M7 trains -> M8
turbines -> M9 machinery, cattle, waterfowl -> M10 night and polish. Bars A1-A14; Matt's ear at every milestone.

## Order of work for the run
1. Finish trees T1-T2 (bluffs on the horizon are the biggest visual gap).
2. One wind (B): small, high-value, unblocks clouds and turbines.
3. Physical sky + volumetric clouds (C), research first.
4. Cars (D), research first.
5. Trees T3-T5, canola pixel cost (E), ditch grass (F) as time allows.
Stop starting big work near the deadline; leave everything committed with a handoff note.

## Handoff (updated late 2026-12-02, during the run)

**Shipped** (each is a commit; numbers are `fields.bench` at 5120x1440 on the RTX 5070 Ti):

| Track | What | Cost / result |
| --- | --- | --- |
| A trees | T2 bluff field and crown shell (canola and canopy keep out); T3 real aspens in the edge band within 350 m, the shell steps back and keeps a shrub skirt; T4 walk-up bark and dappled bluff interiors; T5 gust silvering and bluff shadows on the canola | trees 0.5 ms near a bluff; bluff/sky value 0.17 (photo 0.10) |
| B wind | one wind: a clock (integrated travel, no teleporting gusts), height profile and veer, four Kaimal gust bands; turbines read hub wind (6.7 m/s, 6.8 rpm), trees sample at 0.7 H, clouds drift at the cloud-level wind | canola compute 0.13 ms |
| C sky | Hillaire LUT atmosphere and aerial perspective (replaces Preetham and fog); volumetric cumulus at half resolution; cloud shadows from the same weather map; clouds lit by the sun's color at their own height (bright and orange at sunset after the fields dim), view-independent skylight, soft cirrus | near-bluff view 8.8 -> 5.3 ms; clouds 2.3 ms in a sky-heavy view |
| F ditch grass | Tsushima blades in tufts on the verge, one wind | 0.46 ms at G1 |
| D cars | traffic field (no overlaps, any t), 8 kinds incl. semis and B-trains, wheels, shadows, clearcoat and glints; the four-lane divided highway with a grass median and a passing lane; daytime running lights, and at dusk headlights and taillights with glow sprites so distant traffic reads as paired lights | 0.3 ms |
| Land cover | a July crop patchwork on the survey grid (canola, wheat, durum, lentils, peas, flax, pasture and hay), sloughs with reeds and open water, farmyards (shelterbelts, bins, quonset, house, shed), gravel grid roads on the section lines, a power line along the highway | G2 5.6 ms |
| Near crops | cereal heads (wheat, durum, flax) within 30 m; pea and lentil leaf tufts within 26 m (SDF leaflets, alpha-to-coverage); hay: forage fields grazed, standing, in windrows or baled, windrow ribbons within 150 m, net-wrapped round bales with shadows to 4 km | pea field 4.3 ms; bale view 4.2 ms |
| Field detail | sprayer wheel tracks in canola (plants and far canopy); flax blooms blue in the morning (azimuth stands in for the clock); soft, patchy cirrus | G1 5.8 ms |
| Valley country | a Qu'Appelle-like valley (real aspens in its woods near the camera, a forest floor under them), north of the hero quarters (120 m deep, 2 km wide), side coulees, lakes on the floor, aspen woods on the north-facing walls and native grass on the south-facing ones, Highway 1 descending in a 5.5% road coulee; yards, sloughs, bluffs and turbines keep out; views V1 (the descent) and V2 (the lake) | valley views 5.9-6.0 ms; G1 unchanged at 5.9 ms |
| Rail | the CP line 650 m west of the highway (two tracks, ballast, ties, coverage-clamped rails, a grass right-of-way), a steel trestle over the valley, freight trains every 20 min each way (locomotives, grain and potash hoppers, headlights at dusk), a town every 14 km with wooden grain elevators, houses and a church; views R1-R3 | train view 5.8 ms; G1 unchanged |
| Birds | a field, not agents: Swainson's hawks soaring in banked circles 60-220 m up (pale belly, dark flight feathers), barn swallows darting low over the ditches in flap bursts, July blackbird flocks (15-80) whose members follow a looping leader delayed by their place in it, so turns sweep through the flock; one instanced mesh with two-segment wings, a 1.5 px clamp with coverage fade, thinning after sunset; view B1 | G1 6.0 ms (birds are inside the noise) |
| Machinery | July field work as closed-form schedules: self-propelled sprayers drive the canola tramlines (120 ft boom, truss clamped to a pixel); Air Tractor-class applicators fly skip-pattern passes 4.5 m over the canola with banked pull-up turns; tractors and round balers work the windrows line by line, bales appearing behind them at their drop time (GPU) and the near windrows ending where they have been; Franklin's gulls wheel behind the balers; views M1-M3 | G1 6.1-6.2 ms; machinery 0.13 ms CPU, birds 0.6 ms CPU |
| Grid roads and dust | pickups, crossovers and grain trucks on the gravel section-line roads (a traffic field like the highway's), each trailing a stateless dust plume: capsule segments born at its past positions that drift, rise, widen and settle, Gaussian across and erf along so the trail is continuous, billowing noise that rides with the dust, forward-scattering light; view D1 | D1 5.6 ms; G1 6.2 ms |
| Night | the ground goes dark after sunset; red beacons on wind-farm edges flashing in sync, amber and white yard lights, town streetlights; procedural stars (to mag 7, flux-conserving, B-V tints, twinkling low) and the Milky Way with the Great Rift, turning with the sidereal sky; view N1 | stars skipped by day (G1 6.0 ms); ~0.45 ms per half-frame of night sky |
| Fences and crossings | barbed and electric fences around pasture and most hayland (posts from CPU records, coverage-clamped wires), following the right-of-way along the highway; a stop sign with our own stroke lettering and three delineators on each side road at grid-road crossings; views X1, F3 | G1 unchanged 6.1 ms |
| Road mirage | on a sunny day the far pavement turns into a wavering pool of sky (inferior mirage), gone at sunset | G1 unchanged |
| Moon | a moon by params (phase, place; off by default), shaded with maria and earthshine, a halo, weak moonlight on the land; view N2 | goldens unchanged |
| Shelterbelts | field shelterbelts on the north-south quarter lines (caragana, ash, poplar, spruce; full or partial quarters, gappy), drawn as instanced walls with lumpy crowns on CPU ground profiles; east-west belts too (fewer, stopping at the highway and the rail); water mirrors the cloud deck; distant storms built but off (experimental) | G1 6.1 ms |
| Windrowers | about half the standing hay is being cut: a self-propelled windrower works line by line with U-turns at the headlands, the field turning to stubble and windrows behind it; hawks hunt over the mowing; view M4 | G1 6.1 ms; determinism holds |
| Twilight | the sun can set: below the horizon the exposure adapts on our measured sky curve, the land goes below the sky, clouds fall into the Earth's shadow, the sky LUTs keep fp16 precision, and dim colors drift to a cool gray, so blue hour reads mauve and navy over silhouettes with beacons and yard lights; canvas and shots opaque (white specks gone); view T1 | G1 6.4 ms with and without (A/B); G1 unchanged but 2 px |
| Rays | crepuscular rays in the sky: the air under the cumulus loses its in-scattered light where clouds shade it, so a low sun's glow dims and breaks up under broken cloud (subtle with fair-weather cumulus, as in nature); east-west shelterbelts; view C1 | +0.1 ms when active; G1 unchanged |
| Cattle | herds on the grazed pastures: a drifting herd of black, red, baldy and Charolais cows grazing heads-down with calves at foot, some lying (more at midday), legs swinging on a walking bout, tails flicking; a row of dots from the highway; view K1 | 0.09 ms CPU; GPU nothing measurable; G1 unchanged |
| Storms | distant cumulonimbus redrawn as lit billboards: billowed towers on a flat dark base, flanking turrets, a lens anvil streaming downwind, rain streaks, pink at sunset; ready but off by default (`storms`); view S2 | 0.065 ms with a storm in view |
| Waterfowl | the sloughs come alive: brown July ducks circulating along the cattails and tipping up to feed, coots diving out on the water, a hen leading a line of ducklings, pairs flying low from slough to slough; view W1 | 0.25 ms CPU; G1 unchanged |
| Wildflowers | July ditches: sweet clover in long yellow and white bands past the mown strip, purple alfalfa patches, scattered gaillardia, coneflower and oxeye, swaying in the shared wind; G1's ditch now has clover (roadFlowers 0 restores it); view F4 | not measurable at G1 |
| Aurora | northern lights for dark nights (off by default): rayed green curtains with red tops low over the northern horizon, folds travelling along the band; view N3 | 0.79 ms when on |
| Lamplight | after dark the yard lights pool on lawns and light the farm buildings, town streets glow under their lamps, and headlights sweep the lane ahead of every car and semi; views N4, N5 | night G1 +0.07 ms |
| Trees (Matt's feedback) | near aspens stop strobing (calm, near-only leaf quake; smooth gust silvering; antialiased leaf edges; blobs, not glitter, at range; fuller crowns); distant bluffs, belts, yard rows and valley woods become ~24k lit crowns over lowered shells, so the skyline reads as trees. Second pass: two leaf layers with rims and tilts, edge-on cards fade, far cards in front of belt walls and tilted from the air, whole-crown hand-over (no ghosts), near bluffs open between the trunks, valley woods without sawteeth (far canopy 256 rings) | +0.07 ms at G1; pass 2: near bluff 7.8 ms, G1 6.5 ms |
| Polish (late 12-02) | farmyard and spruce rows draw crowns at every distance (spruce with branch tiers, mottled hedges under them); valley woods crowns on the side and road coulee walls too, off the road and rail; far-tree refreshes ~6 ms instead of ~70-100 ms (chunked woods, cached bluff trees); valley walls patchy native grass, and no dark wedges where the terrain poked through the canopy; ditch wildflowers OFF by default (Matt: up close they read as floating yellow blocks) | G1 6.5 ms; determinism holds |
| Pasture and cattle (12-02 morning) | cattle rebuilt from lofted, rounded parts (hips, brisket and dewlap, a tapered head, legs with knees, hocks and hooves, a tail with a switch); grass blades out of pastures, standing hay, stubble and native grass within 25 m (rank tufts the cattle left); ditch flowers cheaper when on; `duskLit` (opt-in); the valley woods' shell settles to a forest floor near the camera, so the wooded walls show crowns and trunks down to the slope instead of a dark band; leaf cards lean toward the camera so none draws as an edge-on blade or a gray oval; far crowns no longer stipple (a hashed varying) and show leaf clusters; cattails with brown spikes on the slough rims; the verge ground under the ditch grass is smooth shaded thatch (it tiled in 25 cm cells); locomotives get a fuel tank between the trucks, wheels, hood doors, cab windows and a radiator grille; cereal heads, legume tops and forage grass no longer grow out over slough water; the crop shell reaches in to 0.3 m (a dark disc around the camera in every non-canola crop); wheat and durum heads are slim spindles with spikelets (they were wedges, green bars), flax flowers round five-petal stars on thin stalks (squares on cones), and the flax bloom sheet stays beyond the drawn flowers; hopper bins stand on galvanized cones and legs (a dark box stood in); farmhouses get mullions, a foundation and a chimney; farmyard lawns get short mown blades; sloughs in July states: open water, wet meadow, or dry basin with cracked mud (research fan wet-lows); grassed swales meander through the crops; cropped-through wet lows show as dark green patches in the canola; butterflies, bees and darners (research fan insects) | K1 5.3 -> 5.44 ms, V1 5.8, canola views 0; trees TG2 4.9 -> 5.9, R2 6.8 -> 7.6; W1 6.2 -> 6.6; M1 7.93 -> ~8.4 (swales, cropped lows; clouds 1.4 ms of it) |
| Trees, third pass (research `trees-near/`) | crowns shade themselves away from the sun (crown chord, `crownDensity`); backlit leaves glow (`leafGlow`, an opt-in forward-scatter lobe in `shade()`); ~9 cm leaves (were ~17 cm); sky-above/ground-below ambient on leaves and bark; one leaf pass (color + coverage); valley woods as wide closed-canopy clumps, rows broken, real aspens at half density 60-140 m into the woods; a card fold tried and reverted (flicker 9% -> 13%) | near bluff 8.1 ms; R2 7.4 ms; G1 6.6 ms; crown flicker 8.3% of pixels per frame in wind |
| Detail pass (late 12-02) | far land below the horizon (no navy sea band from the air); houses with lap siding, trim and doors; corrugated bins and sheds with streaked highlights and seams; car wheels with rims, no sky glow under semis | G1 6.69 ms |
| Bluff walk-up (late 12-02) | within ~30 m of a bluff, at eye level, the crown shell sinks away (its underside hung overhead as a dark plank); the real edge trees, with real leaves on the nearest, make the grove | near bluff 7.9 ms |
| Real near leaves (late 12-02) | the 12 nearest trees within 16 m get individual leaves (56 per card, own depth, tilt and petiole flutter) instead of painted cards, swapping card by card at 12-16 m | ~0.1 ms per near tree; flicker unchanged |
| GPU vertex savings (late 12-02) | ditch grass, cereal heads and legume tops ran their whole vertex shader (ground, wind, field lookup) for every instance, though most are thinned away or outside their crop: cheap tests first, the rest in a branch | M1 8.45 -> 7.86 ms; G1 6.75 -> 5.96 ms; same pixels. Ditch flowers too (off by default): their cost when on, G1 +0.72 -> +0.59 ms, F4 +0.39 ms; byte-identical |
| CPU | the canola tile picker ran four crop and four road lookups for each of ~7000 tiles every frame (~6 ms of CPU, invisible to the GPU bench): now frustum first and cached per tile until a param changes; `bench` reports `cpuMsMedian` | live page 64 -> 115 fps at Matt's view; CPU 1.6-1.9 ms |
| Vehicle overhaul (12-02) | every vehicle a part kit built once on the CPU from measured drawings (research lanes 5, 8, 11, 12): aero sleeper, day cab, reefer, combo flatbed, Super B hoppers from Doepker's numbers, sedan, crossover, crew-cab pickup, minivan, cargo van, travel trailer; lathed tires; measured paint albedos and lamp positions; night lamps per kit; rear conspicuity tape; ride camera (`fields.ride`); garage views | traffic 0.3 ms |
| Grade layer (12-02) | `grade.js` owns the output pass (HalfFloat 4x MSAA target, one quad) for the live view, shots and benches; `grade` 1 moves the display knee out of every material into it (peak-preserving shoulder); default still 0, Matt's call | pixels unchanged at grade 0 |
| Sound (track G, M0-M9) | everything synthesized in one worklet mixer from the same pure functions the picture draws with: wind bed (Matt-tuned), point voices at retarded time with ISO 9613-1 air and ground, wires and aspen, traffic (CNOSSOS-EU, octave noise tables), drawn birds and unseen singers by habitat, turbines (swish AM), trains (K5LA/K3H horn at crossings, locomotives, wayside line), insects (bees, Dolbear crickets, grasshoppers, a dusk mosquito), cattle and waterfowl calls, machinery (diesels, the baler's bale cycle, the ag plane's propeller); offline `listen` shots are deterministic | G1 all sound 457 us per 128-sample quantum (budget 800); 113 voices |
| Fixes | template coordinates from `positionGeometry` (a `positionLocal` varying carries world coordinates once `positionNode` is set): car and bale shadows, bale shading, pole normals, turbine haze; the terrain grid follows the camera | golden hash unchanged by the terrain move |

Whole frame (5120x1440, latest; CPU 1.6-1.9 ms per frame on top, `cpuMsMedian`): G1 5.96 ms (late 12-02), pea field 4.3 ms, bale field 4.2 ms, near a bluff 5.6 ms, C1 (rays)
5.3 ms, K1 (cattle) 4.9 ms, S2 (storm) 3.8 ms: all inside the 120 fps goal (8.3 ms). Golden shots byte-identical on
repeat (`fields.determinism`) after every system; take a new baseline hash from a fresh page load (`docs/HARNESS.md`).

**Open AUTO decisions worth Matt's eye** (all in `docs/DECISIONS.md`): `skyGain` 3 (sky tuned to the photos'
horizon brightness), cloud drift at the physical wind (his live `cloudSpeed` 31 was ~4x; use `cloudWindScale`),
gust bands stretched 4:1 along the wind (the far canopy now shows streaks, not blobs), the divided highway's 30 m
median (UNVERIFIED width), `lighting` 0.67 limits cloud-shadow contrast and keeps the field bright at sunset, the hay
state shares and windrow/bale sizes (UNVERIFIED), the bluff and slough cell searches as loops (+0.2 ms for faster
reloads), clouds lit at their own height.

**Note on Matt's live session:** his saved URL still carries old params (`sunElevation` 0.3, `cloudScale` 1100,
`bluffValue` 0.38). New params take their defaults; "reset params" in the panel shows the run's defaults.

**Loop (the open pillar breach):** an edit inside one system reloads in ~100-170 ms (`src/hot.js` keeps every other
system and its pipelines). An edit to shared shading that changes the WGSL (`light.js`, `atmosphere.js`, `wind.js`,
the ground) rebuilds every material: **2.1 s at G1** (1.87 s of it pipeline compiles; 1.82 s before today's systems); remeasured late 2026-12-02 with a WGSL-changing edit to `shade()`: **1.49 s** (1.15 s compiles, already `compileAsync` in parallel), so the deferred-lite pass is still the only route to ~0.5 s.
There are 47 distinct programs (~1 MB of WGSL); materials with the same code already share a pipeline, so merging
them buys nothing. The only fix that reaches ~0.5 s for `light.js`/`atmosphere.js` edits is a deferred-lite pass
(materials write albedo, normal and flags; one full-screen pass lights and adds aerial perspective). It touches every
material, alpha-to-coverage and transparency, so it is left for Matt to approve (AUTO row in DECISIONS). Ground and
wind edits would still rebuild every vertex shader.

**Known issues:** (2026-12-02, open: G1/G2 shots are not always byte-identical on hopper's M1 Max. ±1 level on 0.02-0.05% of
pixels, scattered olive ground in the mid band (y 426-714 of 720), mostly on the first shot after a param change but
sometimes on repeats; it persists with plants 0, insects and birds 0, cloud cover 0 or cloud shadows 0, and predates
the grade pass (the old output path flickers between the same hashes, G1 `84033ad7`/`9dcdf08c`, G2
`ed5679ae`/`908e64c2`); T1, N1 and C1 hold. Bisected late 2026-12-02 with a throwaway bridge method that renders one view N times inside one
shot (no live frames between) and hides meshes by `layers` (systems reset `visible` in `follow`): it is not history,
not the live loop, not queue sync (`onSubmittedWorkDone` before each render changes nothing) and no one system. It
happens inside a single render, at random, ±1-3 in one channel: every render at `msaa` 4 at 2560x720 differs on
20-1100 pixels; `msaa` 2 flips on 2 of 38; the terrain alone (one opaque mesh) flips 2-4 pixels in 3 of 11; the sky
alone never; 640x180 flips as often as 2560x720, so it is not passes split under load. Our inputs are identical
every time, which points at the M1 Max's MSAA path (Dawn on Metal), not our code (UNVERIFIED: no GPU capture).
Next: the same N-render check on Lovelace's 5070 Ti; if it is deterministic there, close this as an Apple-only artifact
and compare hopper shots by `diff` with a ±3-level tolerance.) (2026-12-02: the valley lakes' floor relief is warped now, so from ~1 km up the marsh around them reads as curving dapples, not diagonal stripes; no crop grows on that floor.) (fixed 2026-12-02: the dark ribbons in the sky from inside the road coulee were the far canopy's
woods crown layer seen from below; the crowns now settle onto the slope where the camera looks up at them; and no
fence post stands within 9 m of a section line, so grid roads no longer run through fence corners at T-junctions.)

**Budget pass, rerun late 2026-12-02 after the tree, detail and sky passes:** F2 9.4 ms, M1 8.45 (over the 8.3 goal by ~0.15; was 8.2), F1 7.9, X1 7.9, T1 7.8, N2 7.7, R2 7.5, V1 7.2, TG1 7.1, G1 6.75; CPU 1.3-2.1 ms. Next saving to look for: the sprayer view's boom and the near canola under it.

**Budget pass (2026-12-02, all goldens at 5120x1440 with Matt's live params):** every view is inside 8.3 ms except
F2 (the synthetic full-screen plant patch, 9.2 ms); M1 (sprayer) 8.2 ms, X1 7.7, F1 7.6, T1 7.5; CPU 1.1-2.5 ms. A
probe that stripped all shading from the canola flowers and stems bought only 0.8 ms at F2 and 0.2 ms at G1, so
per-vertex cloud shadows or aerial perspective for plants are not worth it: the near canola is geometry and coverage
bound (alpha to coverage on MSAA), which is where Track E should look next.

**Next, in order (refreshed at night 2026-12-02):** done since the last refresh: sound M10 with the grassland singers,
crepitation, rail level crossings with lights, gates and bells, the night voices (nighthawk, coyotes), and the whole
car fleet (Turnpike doubles, long-hood, tankers, pot, grain truck, end and bottom dumps); then, from the Kentucky
drone film, wheel tracks (canola sprayer lines with headland loops and turn arcs as thin creases; windrower and baler
pairs in the hay behind the machines), grid roads down the coulee walls to the rim, and no wave stripes on the far
canopy. Left: sound A2 (a live
5-minute drive) and A14 (Matt's ear on M4-M10, every level has a slider); the cars' photo checks (need
`reference/drive/` on hopper; not there 12-02); Track E needs the 5070 Ti. Known: the frame cost of the per-pixel slough lookup the tracks now do is
unmeasured off the 5070 Ti. Then the list below.

**Earlier list (2026-12-02 morning):**
1. Matt's verdict on the trees (near leaves, bluff walk-up, far crowns, glow, and the morning's fixes: cards leaning
   toward the camera, no fish scales at 250 m, no stipple in far crowns): every piece has a slider (`nearLeaves`,
   `leafGlow`, `crownDensity`, `farTrees`, `cardFace`) for a quick A/B.
2. Leaf flutter: measured, not changed. A flutter edge moves ~1.3 px per frame at 5120x1440, inside a sane budget;
   flutter is half of the single-tree flicker (TP4 13%: 6% without it), branch sway none. Lower `leafFlutter` if Matt
   still sees shimmer.
3. The shared-shading reload (1.49 s): the deferred-lite pass, Matt's call (AUTO row in DECISIONS).
4. The ditch wildflowers: rebuilt late 12-02 (spikes of florets on stalks, leaf clusters, forb heads), still OFF until
   Matt says yes (`roadFlowers` 1 to try; +0.6 ms in a ditch view when on).
5. Sunset lighting, Matt's call: at his 0.3 deg sun the flat share of `lighting` (0.67) keeps the field and the near
   trees lit like noon under a dim red sky. `duskLit` 1 (panel: "shaded light at sunset") fades that share out below
   10 deg so crowns go to silhouettes; it darkens twilight too. Off by default.
6. The diagonal road descent if Matt wants curves; soybeans for a Manitoba stretch; the grade layer.
