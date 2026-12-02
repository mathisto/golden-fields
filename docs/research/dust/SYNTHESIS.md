# Grid-road traffic and dust plumes, synthesis

Sources: `01-grid-road-traffic.md` (who drives the gravel grid roads), `02-dust-plumes.md` (plume physics and optics),
`03-rendering-dust.md` (stateless plume rendering). Written 2026-12-02. The lead review at the top wins.

Caveat: sourcing is thin. The 80 km/h default limit and the grid-road cross-section are OPENED (SGI handbook, an RM
road standard); volumes come from classification floors (OPENED) but per-road counts are UNVERIFIED; the plume
numbers are SNIPPET or derived; the rendering recipe is a derivation. Tune against the road-trip photos.

## Lead review (the decisions)

1. **Traffic** (lane 1): pickups mostly, then grain and farm trucks, a few cars; 70-100 km/h for pickups, 60-80 for
   trucks. Real volumes (5-40 vehicles a day) put a vehicle in a 4 km view about one frame in ten; like the trains,
   we run more for the view (AUTO): each grid road, each direction, carries a stream with a vehicle every ~20 km on
   average, so a few plumes are usually in sight. A traffic field like Highway 1's: per road and direction, one
   constant speed and hashed slots, so vehicles never overlap and are a pure function of time.
2. **Placement**: on the section-line grid roads (`landcover` GRID_NS 1.6 km, GRID_EW 3.2 km), driving on the
   right, 2.2 m off the centerline (8.6 m gravel top, lane 1). None in the valley band. Drawn with the car kit.
3. **The plume** (lane 2): released at about the vehicle's height in its wake, it rises and widens (sigma grows
   ~0.2 m/s, the near-surface puff growth for 2-3 m/s winds), drifts with the wind, and thins in two modes: coarse
   grit settling out in seconds, fine dust lasting about a minute. Emission per meter grows with speed and with
   vehicle weight. Color: light tan-gray (tune by photo). Optics: strong forward scattering (Henyey-Greenstein
   g ~0.7, single-scattering albedo ~0.95), so a plume glows when backlit by a low sun and goes flat with the sun
   behind the viewer.
4. **Drawing** (lane 3, adapted): round puffs would bead (a pickup at 22 m/s outruns their growth), so a plume is a
   chain of **capsule segments**, one per second of travel, born on a fixed time grid at the vehicle's past rear
   positions (so the plume is a pure function of time and nothing pops: the newest segment grows from zero length,
   the oldest fades to zero). Each segment is a camera-facing ribbon along its axis; its column density is a Gaussian
   across the ribbon times an erf window along it, so neighbors sum to a continuous trail; seen at a glancing angle
   the path length through the tube grows as 1/sin. Soft depth fade against the ground (three's soft-particle depth
   read), premultiplied-style alpha, segments sorted far to near on the CPU, lit with a two-lobe HG phase and the
   aerial perspective the surfaces use.
5. **Deferred**: dust behind farm machinery in fields, dust on the highway shoulder, grader and gravel trucks,
   wet-day (no dust) weather.

## Adopted and rejected

- Adopted: stateless births on a time grid, analytic Gaussian column density, soft depth fade, HG phase (lane 3);
  growth, two-mode decay and optics constants (lane 2); speeds and geometry (lane 1).
- Rejected: round puffs (beading at highway speeds), particle simulation (state), order-independent transparency
  (one material, sorted segments suffice), real traffic volumes (the view would almost always be empty).

## Open questions

- Plume height, trail length and persistence against the photos (lane 2: 300-600 m, 1-3 min, UNVERIFIED).
- Real July speeds on grid roads (lane 1: undocumented for Saskatchewan).
