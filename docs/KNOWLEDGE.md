# Knowledge base

Everything we have learned, so no research is done twice. Each topic folder holds sourced lane files and a
`SYNTHESIS.md` whose "Lead review" section is the decision.

| Topic | Where | Status |
| --- | --- | --- |
| Grass, canola and wind | `docs/research/grass-wind/` | built through M3 first cut; M4 gold tuning open |
| Trees (aspen bluffs, shelterbelts) | `docs/research/trees/` | T0-T3 done (aspen, bluff field and shell, edge-band trees); T4-T5 open; far crown impostors (07) and the Dec 2 shimmer fix |
| `research/trees-near/` | Near aspens: games, techniques, aspen numbers, three.js code; synthesis: self-shadowing by crown chord, backlit glow, one leaf pass | 2026-12-02 |
| One universal wind (boundary layer, gusts, coupling) | `docs/research/wind/` | B built: clock, profile, veer, 4 gust bands, turbines, trees, clouds |
| Physical sky and volumetric clouds | `docs/research/sky-clouds/` | C1-C4 built: LUT atmosphere, aerial perspective, volumetric cumulus, shadows; lane 5 (2026-12-04) fills the paper gaps (Procedural Cloudscapes, Goswami-Neyret, Deep Scattering, Högfeldt, Stormscapes, Nubis decks in full) |
| Cars on Highway 1 | `docs/research/cars/` | D v1 built: traffic field, body template, wheels, shadows; divided highway next |
| Land cover: crops, farmyards, lines | `docs/research/landcover/` | v1 built: crop patchwork on the survey grid, power line; sloughs, grid roads, farmyards next |
| Low crops: peas, lentils, flax, hay | `docs/research/legumes/` | pea and lentil tops, hay (windrows, round bales), morning flax bloom built; soybeans open |
| Valley country (Qu'Appelle-like) | `docs/research/valleys/` | built: valley field, road coulee, lakes, woods and native grass on the walls; real trees near, diagonal descent open |
| Rail line, trains, grain elevators | `docs/research/rail/` | built: two tracks with ties and rails, a trestle over the valley, freight trains as a traffic field, towns with elevators; sidings and intermodal open |
| Birds over the fields | `docs/research/birds/` | built: hawks, swallows, blackbird flocks as a closed-form field; gulls behind machinery, perched birds and dusk roost flights open |
| Farm machinery at work | `docs/research/machinery/` | built: sprayers on the tramlines, aerial applicators, balers with bales on schedule, gulls behind them; windrowers, dust behind machines and spray open |
| Grid-road traffic and dust plumes | `docs/research/dust/` | built: pickups and grain trucks on the gravel grid roads, stateless capsule-segment plumes with forward-scattering light; plume tuning against photos open |
| The prairie night | `docs/research/night/` | built: the ground goes dark, turbine beacons, yard and town lights, stars and the Milky Way turning with the sky; moon, twilight sky brightness, aurora and light domes open |
| Fences and roadside furniture | `docs/research/roadside/` | built: pasture fences (barbed and electric), stop signs and delineators at grid-road crossings; continuous delineators, guide signs, guardrails open |
| Field shelterbelts | `docs/research/trees/06-shelterbelts.md` + trees SYNTHESIS addendum | built: walls on quarter lines; trees near the camera and east-west belts open |
| Distant thunderstorms | `docs/research/storms/` | experimental, off: volumetric storms baked to an impostor with lightning, mammatus, rain; `04-storm-rays.md` (2026-12-04) designs rays through them |
| Twilight and adaptation | `docs/research/twilight/` | built: partial exposure adaptation below the horizon on our measured LUT curve, land below the sky, Earth's shadow on clouds, fp16-safe sky LUTs, mesopic color loss; view T1 |
| Crepuscular rays | `docs/research/rays/` | built (sky): shaded air under the slab loses its in-scatter, marched in the cloud pass; subtle with fair-weather cumulus; ground rays and true-sunset rays open; view C1 |
| Cattle | `docs/research/cattle/` | built: herds on half the grazed pastures as a closed-form field (drifting herd, wandering cows, calves at foot, lying share by sun), one posed template with a pixel clamp; water and shade schedules open; view K1 |
| Wetlands and ditches | `docs/research/wetlands/` | built: waterfowl on the sloughs (dabbling ducks, coots, broods in line) and July ditch wildflowers past the mown strip; views W1, F4 |
| Wet lows: dry sloughs and swales | `docs/research/wet-lows/` | step 1 built: sloughs are open water, wet meadow or dry basin (mud, foxtail, salt); views W1-W3; grassed swales through the crops (`swale.js`). Cropped-through basins next |
| Insects | `docs/research/insects/` | built: cabbage whites and sulphurs over the crops, honey bees at the flowers, green darners over open sloughs (`insects.js`) |
| Sound | `docs/research/sound/` | planned: procedural audio from code (AudioWorklet mixer reading the wind field and system records, ISO 9613 distance, CNOSSOS traffic, Aeolian wires, measured bird timings); M0 harness next |
| Aurora | `docs/research/aurora/` | built, off by default: curtains as analytic sheets (green border, red tops, rays, travelling folds), 0.79 ms on aurora nights; view N3 |
| Night light on the ground | `docs/research/nightlight/` | built: pools under yard and street lights (and on the walls), headlight beams on the road, only when dark; views N4, N5 |

Other records:

- `docs/HARNESS.md`: the loop, the bridge and MCP tool, measured performance history and gotchas.
- `docs/ROADMAP.md`: the plan for the autonomous run.
- `docs/DECISIONS.md`: who decided what (MATT or AUTO).
- `docs/BACKLOG.md`: what to generate next.
- `reference/README.md`: what Matt's photos show, measured colors and shapes (photos never committed).
- `docs/inspiration/README.md`: links and images Matt shared, with takeaways.
- `docs/STYLE.md`: the shared palette, light, grade and variation rules.
| Lighting: ray tracing, GI, storm rays | `docs/research/lighting/` | researched 2026-12-04: no hardware RT in Chrome; ranked plan is storm god rays, terrain sun and sky visibility, canola bounce, relit sky-visibility probes |
