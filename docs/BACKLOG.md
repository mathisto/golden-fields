# Backlog: things to generate

**Superseded (2026-12-02): `docs/ROADMAP.md` is the plan and its handoff table lists what is built; most of the
"Later" list below has been built since.**

Started 2026-12-02 from Matt's references (`docs/inspiration/README.md`, `reference/README.md`). Each system follows
README decision 6: it gets researched, built and tuned to a written bar before we move on, and it reads the shared
fields (height, moisture, landcover, wind) instead of knowing about its neighbors. Facts marked UNVERIFIED are from
memory and need a source before they become numbers in code.

## Built

- Canola plant, field, LOD tiles, far canopy (M1, M2 first cut).
- Wind field and plant bending (M3 first cut).
- Road with shoulder and ditch, as a field.
- Sky: Preetham atmosphere, world-space cumulus and cirrus, cloud shadows, sky haze.
- Wind turbines: farms as a field on the prevailing-wind grid, rotors yaw into the wind and spin from it.
- Per-plant compute pass + draws trimmed to the slots in use: mid-field at 0.09 m spacing 13.8 -> 8.1 ms.
- GPU culling with deterministic compaction and indirect draws: 40k of 61k plants drawn, ~7.9 ms, byte-identical.

## Next up (rough order, Matt decides)

| Item | What it needs | Notes |
| --- | --- | --- |
| Pixel cost of thin plant geometry | fewer, larger far-ring shapes; coverage handoff to the far canopy earlier; maybe 2x MSAA for plants | The frame is now mostly pixels: 2.0 ms at 1/16 resolution vs 7.9 ms full (mid-field, 0.09 m spacing) |
| Gold effect tuning (M4) | B1-B4 against the photos; decide the lean sign (S8) | Matt set lean -> gold to -0.81 live; to be confirmed |
| Ditch grass (M5) | blade function on the same plant plumbing | Verge is painted today |

## Later

| Item | What it needs | Notes |
| --- | --- | --- |
| Trees: aspen bluffs | researched 2026-12-02: `docs/research/trees/SYNTHESIS.md` (T0-T8) | The dark clumps on every horizon in Matt's photos |
| Trees: shelterbelts | rows along field edges and farmyards | Reference 1: a dense wall along the field |
| Sloughs (prairie potholes) | moisture field from terrain; water surface; grass ring; canola avoids them | References 1 and 4 |
| Patchwork parcels | landcover field on the survey grid; second and third crop (green cereal, pasture) | References 3 and 4; Dominion Land Survey grid (06-real-prairie.md 5.1) |
| Grain bins | small procedural cylinders + cones, farmyard placement | Reference 2 |
| Power poles and lines | poles every 30-50 m along roads (UNVERIFIED spacing), catenary wires | Photo 2 of the drive, reference 3 |
| Divided highway | two carriageways + grass median, as a road-field variant | Reference 1; Saskatchewan twinned highways have a wide median (06-real-prairie.md 5.2) |
| Gravel service roads, grid roads | road-field variants without paint | Reference 1 |
| Sprayer tracks in canola | built 2026-12-02: paired wheel tracks, plants and shell | Reference 1 |
| Valley terrain | coulees and valleys with aspen slopes, where roads curve | Reference 3 |
| Flax fields | built 2026-12-02: cereal-style heads, blue morning bloom | Drive photo 6 |
