# Valley country: a Qu'Appelle-like meltwater valley, synthesis

Sources: `01-valley-shape.md` (dimensions, lakes, coulees), `02-slopes-cover.md` (what covers the walls and floor),
`03-valley-roads.md` (grades and how highways get down), `04-procedural-valleys.md` (the analytic recipe). Written
2026-12-02 for Matt's reference 3 ("valley country"). The lead review at the top wins.

## Lead review (the decisions)

1. **One closed-form valley field** (`src/valley.js`), CPU and GPU twins, folded into the ground twins in `road.js`,
   so everything that stands on the ground follows it. It runs east-west north of the hero quarters (centerline
   z = 3900 m plus two sines, amplitude 260 and 70 m, wavelengths 7.4 and 2.3 km), with the iq distance estimate to
   the curve and no search (lane 4). The golden views look east and south; G1 sees at most a distant sliver.
2. **Shape** (lane 1): 120 m deep (Qu'Appelle ~140 m, sources 120-180), 2 km rim to rim (1.6-2 km), an 800 m flat
   floor at an absolute level (the walls blend the prairie down to it), walls on a smoothstep^0.8 profile peaking
   near 17 deg (lane 1 derives 13-25 deg; UNVERIFIED). Side coulees every ~1.1 km on each wall (lane 1: few, 1-3 km
   apart, UNVERIFIED), V-notches whose bottoms ramp out 800 m into the prairie.
3. **Lakes** (lane 1: the chain of lakes fills the floor, 1.6-1.7 km wide, 5-16 km long): stretches where the floor
   drops 5 m below a flat water level; elsewhere it sits ~1 m above with a few marshy dips. One water strip along
   the floor (`src/lakes.js`, slough water shading); the depth test makes the shorelines.
4. **The highway** (lane 3: 5-6% working grade in valley country, broad bends, no hairpins): instead of bending the
   straight Highway 1 we carve a road coulee along it, a grade-limited ramp at 5.5% over the full depth (about 2.6 km
   each side) with ~260 m side slopes. The road prism already takes its height from the ground at its centerline,
   so it descends at a road grade and the coulee sides are its cuts. Power poles and traffic follow for free. A
   diagonal descent along the wall (lane 3's preferred layout) is the next step if Matt wants curves.
5. **Cover** (lane 2): the walls are not cropped (fields stop near 8.5 deg, UNVERIFIED): north-facing walls are aspen
   woods with grassy openings, south-facing walls native grass with wooded draws (OPENED: Encyclopedia of
   Saskatchewan, Aspen Parkland). Fields run on the floor and the gentle rims. Land cover gains two classes, NATIVE (7)
   and WOODS (8); the far canopy draws woods as a crown layer ~11 m up with bluff-style shading (canopy seen from
   outside, crown mottling, faceted crown normal), from smooth masks so there are no sawteeth between its vertices.
6. **Exclusions**: farmyards, sloughs, bluffs and turbines keep out of the valley band (and yards out of the road
   coulee), by a cheap band test on both twins.
7. **Cost**: G1 5.9 ms (unchanged after two fixes: the far canopy reads its cover masks from the vertex stage, and
   the ground evaluates the road prism, with its centerline valley, only near the road). The valley views bench
   5.9-6.0 ms.
8. **Deferred**: woods as real trees near the camera (the crown layer reads as a smooth mass within ~150 m), a river
   channel on the floor, a causeway or bridge where a road meets a lake, the diagonal road descent, slumps and
   terracettes on the walls.

## Adopted and rejected

- Adopted: closed-form centerline and distance (lane 4), absolute floor level with a blended wall, coulees as
  hashed V-notches, a flat lake plane with depth-tested shores (lane 4), aspect rules from lane 2.
- Rejected: a segment-search river network (Génevaux 2013; lane 4) as too costly per vertex for one valley; bending
  the highway's centerline into hairpins (lane 3: no hairpins on these descents).

## Open questions

- Real wall angles, coulee spacing and the floor width outside the lakes: lane 1 suggests an HRDEM pull near Fort
  Qu'Appelle (50.76 N, 103.79 W).
- Real grades on Highway 10 or 35 descents (lane 3 found none published).
