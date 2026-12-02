# Low crops: peas, lentils, flax and hay near the camera, synthesis

Sources: `01-pea-lentil-look.md` (what peas, lentils and soybeans look like in July), `02-flax-hay-pasture.md` (flax,
alfalfa and tame hay, pasture), `03-rendering-leafy.md` (rendering recipe for low leafy canopy, bales and windrows).
Written 2026-12-02. The lead review at the top wins.

## Lead review (the decisions)

1. **One plant kind for both pulses** (`src/legumes.js`): a camera-following 0.3 m grid (snapped, world-stable), one
   tuft per cell, 6 leaf-cluster quads per tuft, thinned by distance (all, 1/2, 1/4 at 8, 16 and 26 m) with
   `1/sqrt(keep)` widening, sinking into the shell toward 26 m. This is lane 3's recipe at a smaller radius (26 m, not
   45 m) because the shell already carries the far canopy and the cereal heads proved the hand-off at that range (AUTO).
2. **Peas are semi-leafless** (lane 1, SaskPulse OPENED: nearly all Saskatchewan varieties): the quads draw paired
   stipules and looping tendrils, no compound leaflets, plus white flowers in July (flowering from 40-50 days, lasting
   2-4 weeks, OPENED). **Lentils** draw a pinnate leaf: five pairs of leaflets on a midrib (9-15 leaflets, CFIA OPENED),
   with small pale blue-white flowers.
3. **Heights**: peas 0.55 m (vine length 0.75-1.3 m, OPENED, lodged into a lower mat, inferred), lentils 0.35 m
   (20-75 cm range, OPENED). The tufts ride 3-12 cm above the shell, like the cereal heads, so the shell stays the
   mass and the tufts are only what shows above it.
4. **Leaf shapes are analytic SDFs in the fragment shader** (lane 3, 2.2): no textures and no mips, so the
   "thin leaves vanish at distance" problem does not arise. Coverage is `saturate(0.5 - sd / fwidth(sd))` (lane 3,
   finding 4, Golus's sharpened alpha in SDF form), fed to alpha-to-coverage with an alpha test at 0.5 (AUTO).
5. **Wind**: the shared `windAt` at 0.5 m, a small lean plus a slow per-cluster rock. Lane 1 notes that the tangle
   braces pea stands, so they move as one low mat; we keep the motion small (AUTO, UNVERIFIED by source).
6. **Measured**: the pea field view at 5120x1440 benches 4.26 ms median, inside the 120 fps goal; determinism
   identical.
7. **Deferred**: soybeans (Manitoba only, and not in the crop mix yet), blue flax flowers that open in the morning
   and drop by early afternoon (lane 2, eSask OPENED; a time-of-day effect), and hay: windrows and net-wrapped round
   bales in the pasture-and-hay fields (lane 2 sizes, lane 3 recipe). Hay is the next candidate because it is the
   only cover that adds new silhouettes.

## Adopted and rejected

- Adopted: procedural leaf-cluster quads from `instanceIndex` and `vertexIndex` (lane 3 recipe), hash thinning with
  area-preserving widening, SDF coverage with A2C.
- Rejected: crossed-quad clumps with baked textures (GPU Gems 7, OPENED) because we have no textures and the SDF quads
  are cheaper to vary; shell stacks in the near ring (lane 3, 2.5) because the near ring is exactly where shells show
  layer gaps at grazing angles; alpha blending with sorting, which A2C makes unnecessary.
- Rejected for now: per-tuft quad-count LOD (8, 4, 2). Thinning by tuft already holds the frame inside budget.

## Open questions

- Pea and lentil colors are UNVERIFIED (no measured values in any source); the road-trip photos in `reference/`
  should set them.
- Row structure: drilled rows (15-30 cm) are not visible once a canopy closes; we skip them near and keep the shell's
  tramlines far.
