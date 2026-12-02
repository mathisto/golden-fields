# Backlog: things to generate

Started 2026-12-02 from Matt's references (`docs/inspiration/README.md`, `reference/README.md`). Each system follows
README decision 6: it gets researched, built and tuned to a written bar before we move on, and it reads the shared
fields (height, moisture, landcover, wind) instead of knowing about its neighbors. Facts marked UNVERIFIED are from
memory and need a source before they become numbers in code.

## Built

- Canola plant, field, LOD tiles, far canopy (M1, M2 first cut).
- Wind field and plant bending (M3 first cut).
- Road with shoulder and ditch, as a field.

## Next up (rough order, Matt decides)

| Item | What it needs | Notes |
| --- | --- | --- |
| Per-plant compute pass | compute once per plant per frame, vertices read a buffer | Headroom for density; plants are vertex-bound today |
| Sky | sky model + cloud layers (cumulus, cirrus, haze), sun | Half of every reference photo; ours is a flat gradient |
| Gold effect tuning (M4) | B1-B4 against the photos; decide the lean sign (S8) | Matt set lean -> gold to -0.81 live; to be confirmed |
| Ditch grass (M5) | blade function on the same plant plumbing | Verge is painted today |

## Later

| Item | What it needs | Notes |
| --- | --- | --- |
| **Wind turbines** | tower + nacelle + three blades from code; placement on ridges/grid; rotor turns from the wind field | Requested 2026-12-02. Typical utility turbine: hub ~80-100 m, rotor ~90-120 m across, white, ~10-20 rpm (UNVERIFIED). Saskatchewan and Alberta have prairie wind farms (UNVERIFIED which). Great use of the shared wind field. |
| Trees: aspen bluffs | tree generator; bluff placement in low, moist spots | The dark clumps on every horizon in Matt's photos |
| Trees: shelterbelts | rows along field edges and farmyards | Reference 1: a dense wall along the field |
| Sloughs (prairie potholes) | moisture field from terrain; water surface; grass ring; canola avoids them | References 1 and 4 |
| Patchwork parcels | landcover field on the survey grid; second and third crop (green cereal, pasture) | References 3 and 4; Dominion Land Survey grid (06-real-prairie.md 5.1) |
| Grain bins | small procedural cylinders + cones, farmyard placement | Reference 2 |
| Power poles and lines | poles every 30-50 m along roads (UNVERIFIED spacing), catenary wires | Photo 2 of the drive, reference 3 |
| Divided highway | two carriageways + grass median, as a road-field variant | Reference 1; Saskatchewan twinned highways have a wide median (06-real-prairie.md 5.2) |
| Gravel service roads, grid roads | road-field variants without paint | Reference 1 |
| Sprayer tracks in canola | parallel tramlines as a mask in the canopy field | Reference 1 |
| Valley terrain | coulees and valleys with aspen slopes, where roads curve | Reference 3 |
| Flax fields | third plant kind (pale blue) | Drive photo 6; deferred until after M5 (SYNTHESIS Q7) |
