# Cattle: synthesis and lead review (2026-12-02)

Lanes: `01-facts.md` (stocking, coats, behavior; most Saskatchewan numbers UNVERIFIED, the provincial PDFs did not
parse), `02-rendering.md` (low-poly quadrupeds, procedural animation, pixel clamp, deterministic herd motion; largely
from memory, tagged), `03-integration.md` (where a herd system plugs into our code).

## Lead review (this wins over the lanes)

**Built** (`src/cattle.js`, a field, not agents):

- **Where.** Grazed pasture only (`HAY.pasture`, always fenced); hayland is cut or baled in July (lane 3). Half the
  pastures carry a herd today (lane 1: 40-60%, rotational grazing), at 0.8 head per hectare, cows and calves
  (lane 1: 20-40 pairs a native quarter). 16 m inside the field so they stand within the wire; none within 40 m of
  the highway.
- **Motion, closed form in t.** The herd center wanders the pasture on two slow sines per axis (2.5-4 h periods,
  ~0.1 m/s); each cow keeps a place in a disc (radius 6 + 4.5 sqrt(n) m, so grazing neighbors sit ~4-12 m apart, lane
  1) and circles it slowly (3-9 m, 4-12 min a turn), heading along its path; a walking bout every ~15-25 min. Calves at
  foot, 2-5 m off the cow's shoulder. Lying share follows the sun: 12% at a low sun, ~50% at midday (lane 1); lying
  animals are anchored in place, not carried by the herd's drift, so nothing slides.
- **Mesh and pose.** One template (~170 triangles: a ten-sided barrel rounding off at rump and chest, neck and a head
  narrowing to the muzzle, ears, four legs, a tail), each vertex carrying its part's pivot; the vertex shader pitches
  the head down to graze, swings the legs in diagonal pairs when walking, flicks the tail, folds the legs and sinks
  the body when lying. Rounded normals from the rest pose (facet normals made every box face a plane) and a coat
  sheen along the back (what shapes a black cow in sunlight).
- **Coats** (lane 1, UNVERIFIED shares): Black Angus 53%, Red Angus 17%, black baldy 15%, Charolais 10%, Hereford 5%;
  a herd is mostly one coat with a fifth mixed in.
- **Distance.** Below 1.2 px an animal is drawn at 1.2 px with its coverage as opacity (alpha to coverage), so a
  herd at 300 m-3 km reads as a row of dots and does not flicker. Lane 2's three-LOD split and alpha blending were not
  needed at these counts.

**Rejected:** vertex animation textures and skeletons (lane 2: assets, clip cuts), boids and crowd simulation
(state), lane 2's waypoint day schedule (water at midday, shade, bedding) for now: our time of day is the sun param,
not t, so a schedule in t would fight it. Since built: toward midday (sun 30-52 deg) a herd's center is drawn to the
near shore of a slough inside its pasture (85% of the way), so herds gather at water when the sun is high. Next:
shade at bluffs, cattle on the valley's native range (never PASTURE today).

**Numbers.** CPU follow 0.09 ms; GPU nothing measurable (K1 4.85 ms on, 5.11 off: the animals hide some grass).
G1 byte-identical (no herd in its frame). Hot add of the system 118 ms.

**Template rebuilt (2026-12-02):** the boxes and the octagonal sausage read as toys at 3-5 m (K1). Every part is now a
loft of superellipse rings with its own normals: a flat-backed barrel with hips, pin bones and thighs down to the hocks,
a deep brisket, a neck with a dewlap, a head narrowing to a broad muzzle, flat ears, legs with knee, hock, fetlock and a
flared hoof, and a tail with a switch hanging against the rump (~830 triangles, was ~110). K1 cost unchanged within noise.
