# Performance synthesis (2026-12-04)

TL;DR. Matt's M1 Max read "GPU 99 ms at 51 fps" in the Sunset view. The 99 was a timer artifact: on a tiled GPU the
timestamp sum counts overlapping passes twice (V1: 91 ms by timestamps, 38 by wall clock). By wall clock, at 5120x1440
on the M1 Max, the frame was 39-50 ms, and **half of it did not depend on pixels at all**: at 1/16 of the pixels the
same views still took 22-28 ms. That fixed half was camera-centered grids drawing all 360 degrees (6-14 M vertices
each, most of them dead tufts behind the camera). Culling those to the frustum is done and took 4-9 ms off; the rest of
the plan is the pixel half: the canola, the far canopy shell and the clouds.

Sources: `01-visibility.md` (what not to draw), `02-lod-impostors-baking.md` (which version to draw by distance),
`03-pixels-resolution-apple.md` (resolution and the Apple GPU), and the measurements below.

## How to measure

- `fields.bench()` now returns `wallMs`: 8 frames back to back, queue drained, divided by 8. On Apple rank by it, not by
  `gpuMsMedian`. Noise is about +-1-2 ms at full size, with occasional bimodal runs (a 5-run median helps).
- Fixed cost (vertex, compute, passes) shows at 1/16 size: `bench({size: [1280, 360]})`. A/B there for vertex work;
  at full size the tiled GPU overlaps it with pixel work and hides it.
- Ablation: turn one system off, bench, subtract. Scripts used this session (scratchpad, worth promoting to `tools/`
  if we keep using them): per-system ablation at a size, wall-clock medians per view.

## Where the time went (M1 Max, wall clock, before this session's changes)

Full size 5120x1440 (ms a system costs, by turning it off):

| View | Frame | plants | farCanopy | clouds | other > 3 ms |
|---|---|---|---|---|---|
| Sunset | 46 | 15.2 | 11.9 | 13.6 | sloughs 6.9, cattails 5.7, ditchGrass 3.6, valley 3.3, cattle 3.1 |
| Midday | 48 | 18.8 | 11.0 | 9.1 | cattails 7.3, road 5.4, ditchGrass 4.8, cereal 4.6, farmyards 3.1 |
| F3 | 49 | 23.8 | 15.3 | 5.7 | sloughs 7.4, ditchGrass 4.1, bluffs 3.2 |
| V1 | 39 | 5.0 | 4.0 | 8.1 | valley 9.9, ditchGrass 6.9, farTrees 4.7, road 3.8, gridRoads 3.4, fences 3.2 |

1/16 size (the fixed half): Midday 29 ms of which plants 10.1, ditchGrass 8.6, cattails 7.9, sloughs 7.7, road 4.6,
cereal 3.8; F3 29 (plants 9.9, sloughs 8.0, ditchGrass 5.6, cattails 4.7, farCanopy 4.1); V1 22 (ditchGrass 6.8,
valley 6.6, plants 4.2, trees 3.8, cereal 3.2). Everything off: 2.3-4.7 ms.

The lake reflector read 37 ms in V1 by timestamps and ~0 by wall clock.

## Done (commits on master, 2026-12-04)

| Change | Wall clock effect |
|---|---|
| `wallMs` in bench | the honest number |
| Render Scale setting (100/75/50/35%, a viewer pref) | headless page 29 to 38 fps at 50% |
| Sky dome drawn last (early depth skips it under ground) | F3 49.8 to 47.4 |
| No MSAA on the canvas output pass | within noise; drops a screen-sized 4x buffer |
| Ditch grass: frustum rows only, median verges only when divided | Midday 47.4 to 42.1, F3 49.3 to 46.0 |
| Sloughs: frustum-culled disks; none in view skips the mirror split | F3 46.0 to 44.0, V1 37.6 to 36.0 |
| Cattails: grid shrunk to the rims in view | Sunset 45.3 to 37.4, F3 44.0 to 41.7 |
| Cereal, legumes, forage: grid shrunk to the part in view (`cull.js gridInView`) | 1/16 size: Midday 27.0 to 21.4, K1 16.9 to 14.4 |

Net, full size: Sunset 46 to ~38, Midday 48 to ~40, F3 50 to ~42, V1 39 to ~36.

Tried and reverted: canopy shell drawn before the terrain (V1 38.2 to 45.6, F3 47.4 to 49.4).

## Next, ranked (gain ESTIMATES unless measured)

1. **FSR 1 upscale on Render Scale, then an Auto (dynamic) scale** (S, then M). three 0.187 ships `FSR1Node`. Live only;
   shots and bench stay native. Matt's ~6.5 Mpx at 75% is ~0.56x the pixels; with the pixel half of the frame that is
   ~-8-10 ms on the M1.
2. **Distance branches in the far canopy shell and terrain fragments** (S-M, lane 2 item 2): wrap each fine-term family
   in `If(fade > 0.01)` after hoisting derivatives. farCanopy is 11-15 ms at full size. Then the far-tree lobe loop.
3. **Canola flowers in the mid and far rings opaque** (M, lane 3 item 4): A2C and discard cost the tiled GPU its hidden
   surface removal. Changes the petal look at 3-7 px: needs Matt's eye. plants is 15-24 ms.
4. **Clouds** (6-14 ms): the march is already half size per axis; next is the smooth sky work (aurora, cirrus) into the
   same pass (lane 3 item 5), then a cheaper march at distance.
5. **Remaining 360-degree systems**: road (4.6 ms fixed at Midday), terrain (641k vertices, a clipmap: lane 2 item 4),
   trains and cars (frustum-cull bodies; small), far tufts (97k instances, real frustum planes: lane 1 item 2).
6. **Ground-albedo clipmap** for shell and terrain past ~60 m (L, lane 2 item 3): the big structural pixel win.
7. **Per-pass timings bridge method** (lane 3 item 0) so the pixel half splits by pass, not by ablation.

Open: the 5070 Ti numbers (needs Matt's OK to drive that page); whether Matt's "3362x1934" is DPR 2 of a 1681x967
window (it is the canvas size, so yes, device pixels).
