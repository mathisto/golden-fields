# Insects: synthesis (2026-12-02)

Three lanes: `01-species-and-behavior.md` (what flies over July canola), `02-rendering-fliers.md` (meshes, flaps,
paths, aliasing), `03-integration.md` (where it fits in this codebase).

## Lead review (wins over the drafts)

- **What is there:** honey bees are the visible traffic in blooming canola (about 40-50% of pollinator visits in
  Alberta trials, VERIFIED); butterflies are sparse, about 0.2-1 per 100 m2 (UNVERIFIED guess), mostly cabbage whites,
  sulphurs nearer forage and ditches; green darners patrol slough shores. Flea beetles and diamondback moths are too
  small to draw.
- **How (AUTO):** CPU records each frame like `birds.js` (lane 3: a GPU grid would launch ~86k mostly empty
  instances for a few hundred insects). World-fixed 8 m cells within 38 m (bees 24 m) with a memo of crop and ground.
  Butterflies: three incommensurate sines per axis around an anchor, 12 Hz flaps with a fast downstroke in bursts with
  short glides, a ~25 s perch cycle with wings closed up. Bees: a hashed chain of flower sites, dwell then an eased hop
  with an arc; wings a translucent blur (230 Hz cannot be sampled). Darners: hold, then a 0.35 s dart along the
  shore ring of an open slough. Gates (wind at 1.5 m, daylight: 10% at dawn and dusk) choose which slots fly, never
  where they are. One 16-vertex template, wing shapes and patterns in the fragment, the birds' 1.5 px clamp.
- **Rejected:** flapping bee wings (aliasing), a particle cloud of specks (not yet; lane 1 suggests it for flies).

## Numbers used

| Thing | Value |
| --- | --- |
| Butterflies | ~0.5 per 100 m2 over canola (x0.55 flax and forage, x0.2 other crops), whites 70%, sulphurs 30% (45% over forage) |
| Bees | ~3 per 100 m2 over canola within 24 m |
| Darners | up to 2 per open slough within ~80 m |
| Spans | white 42 mm, sulphur 48 mm, bee wings 20 mm, darner 110 mm |
| Flight | butterflies 0.25-1.3 m over the crop top; bees at the flowers with a 0.3 m hop arc |

## Built

`src/insects.js`, param `insects` (density multiplier, 0 off). Cost within noise (M1 8.26-8.32 ms). At Matt's sunset
sun they are at 10%.
