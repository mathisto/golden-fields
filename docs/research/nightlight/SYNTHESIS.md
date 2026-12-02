# Night light on the ground: synthesis and lead review (2026-12-02)

Lanes: `01-facts.md` (yard lights, streetlights, headlamps; recalled standards and spec classes, nothing VERIFIED),
`02-integration.md` (where the CPU knows the lamps and how to light the ground without touching light.js).

## Lead review (this wins over the lanes)

**Built: `src/nightpool.js`** plus feeds in `nightlights.js` (lamps) and `cars.js` (headlamps).

- **Pools.** The 16 nearest yard lights and town streetlights within 1.2 km, as uniform arrays refreshed each frame
  from the CPU lamp list; per pixel a point-light falloff normalized to 1 at the foot of a 9 m pole, the cosine with
  the surface normal (so walls facing the lamp catch it: lane 1, from the highway a ground pool is a sliver and the lit
  walls are what read), a smooth window at 30 m (yard sodium, `#FFB04A`-ish), 26 m (yard LED, white) and 22 m
  (streetlights). On the terrain, the far canopy, the pavement and the farm buildings.
- **Headlights.** The 12 nearest vehicles within 300 m: a trapezoid widening ahead of the lead body (half-width
  1.2 + 0.17 x along), bright near and gone by ~70 m (lane 1: low beams light 40-60 m), on the road strip, which
  includes the shoulder and the ditch.
- **Blend.** After `shade()` (which applies the display knee, and which we do not edit: a light.js change rebuilds
  every material), `s + (1 - s)(1 - exp(-E albedo))`: plain addition on dark ground, gentle under the knee, and
  exactly `s` when there is no lamp (G1 stays byte-identical; verified on fresh loads, 4db60ff5 both ways).
- **Only when dark.** Ground light fades in from -1 to -4 deg (the lamps themselves come on earlier); counts are 0 by
  day, so the loops never run.

**Cost:** night G1 +0.07 ms (7.34 -> 7.41), a close road view +0.2 ms; nothing by day.

**Next:** headlight glare on the beams in dust or haze (lane 1: a faint cone), shadows under tree belts, pools on
near crop plants (they stay dark), the yard light on the hedge walls (the hedges do take it).
