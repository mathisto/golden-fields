# Cars on Highway 1: synthesis

Sources: `01-highway1-traffic.md` (geometry, volumes, mix, speeds, colors), `02-procedural-vehicles.md` (dimensions,
body template), `03-stateless-traffic.md` (traffic as a pure function of time), `04-car-rendering.md` (paint, glass,
LOD, shadows). Written 2026-12-02. The lead review at the top wins.

## Lead review (the decisions)

1. **Traffic is a field.** Per lane, every vehicle follows a time-shifted copy of one trajectory (lane 3): position
   `z = +-(t - t_k) W`. Vehicles in one stream can never overlap, any frame at any t is a pure function, and the
   vehicles near the camera come from an index window found by inverting position to entry time. CPU float64 builds the
   records each frame (40-80 vehicles in view); the GPU shapes and shades them.
2. **v1 runs on our existing two-lane road** (one stream per direction, constant lane speed, no passing). Real Highway
   1 in Saskatchewan and Manitoba is four-lane divided (lane 1, OPENED). The divided highway is the follow-up, and it
   is also what makes passing cheap (lane 3: lanes at different speeds pass by relative motion, no lane changes).
3. **Volumes and mix from the counts** (lane 1): July about 130% of AADT, about 6,300 vehicles a day at the Manitoba
   border, trucks about 35% (single 53 ft vans about 2:1 over B-trains), light vehicles about 55% cars and 45% pickups,
   SUVs and vans. Default `trafficDensity` 0.3 of 9 s slots, clusters of 1-3 at 1.8-2.8 s, about 180 vehicles per hour
   per direction. Speed 110 km/h (posted; spot means 112 cars, 104 trucks).
4. **Bodies are one lofted superellipse template** (16 stations x 16 ring vertices) shaped in the vertex shader from
   per-archetype presets (lane 2): sedan, crossover, crew-cab pickup, minivan, cargo van, sleeper tractor, 53 ft van,
   grain hopper, travel trailer. Vehicles are chains of bodies (semi = tractor + van; B-train = tractor + 2 hoppers;
   pickup + RV). Wheels are a second instanced mesh, spun by distance / radius; a soft blob shadow sits under each body.
5. **Shading** (lane 4): `shade()` plus one hand-written clearcoat lobe (Schlick F0 0.04, the sky in the mirror
   direction from the atmosphere LUT, a sharp sun glint that gives cars away at range), opaque dark glass, dust on the
   lower body, grille and lamps as masks. No `MeshPhysicalNodeMaterial`.
6. **Paint** from 2025 North American shares (lane 1): white 30, black 20, gray 21, silver 9, blue 9, red 7; trailers
   white, silver, red or blue; hoppers galvanized.
7. **Deferred:** the divided highway and passing, LODs and impostors (0.3 ms now, not needed), headlight cones at
   dusk, brake lights, articulation on curves (the road's curve is gentle), motorcycles.

## Adopted and rejected

- Adopted: Newell-style shared trajectories (closed form, no overlaps), Cowan-like clusters, superellipse loft from
  presets, instanced wheels, analytic clearcoat lobe.
- Rejected: agent simulation and spawn/despawn rings (state; breaks byte-identical frames), per-car random speeds in
  one lane (they catch each other), MeshPhysicalNodeMaterial (full physical lighting path for one lobe), copying
  Shadertoy car code (license).

## Open

- Median and lane widths of the divided highway (lane 1 found none).
- Grain trailer and tractor dimensions beyond the provincial limits (lane 2, UNVERIFIED).
- Platoon size behind trucks and passing frequency (no source).
