# Boids: synthesis and lead review (2026-12-03)

Lanes: `01-collective-motion.md` (the science of real flocks), `02-prairie-flocks.md` (which birds flock over the July
prairie), `03-algorithms.md` (the model menu, StarDisplay's table, sliders), `04-gpu.md` (TSL compute, neighbor search,
determinism, replay), `05-games-and-art.md` (what sells a flock, what fakes it). Matt asked for heavy research, then
tweakable boids (DECISIONS 2026-12-03); this reverses the birds plan's "no boids, no state" for flocks.

## Lead review: the calls

1. **Model: StarDisplay's core in SI accelerations** (03 sec. 5): topological neighbors, all-round bounded separation
   with a hard core, cohesion scaled by centrality (edge birds cohere harder, the dense edge of 05 finding 1), alignment,
   a cruise-speed spring, lift and drag coupled to speed, banked turns with roll-in 10 / roll-out 1. Banking is not
   optional: it is what makes the shape vary (01 finding 14) and the roll is what draws the dark bands and agitation
   waves (01, 05: an orientation effect, not density).
2. **Neighbors: exact k = 7 nearest within the flock** (01: 6.5 +- 0.9; 03: metric flocks shatter). Flocks are small
   (July: tens; 02), so one workgroup per flock, all pairs from shared memory, a 7-slot insertion keyed on
   (distance, index): deterministic by construction, no atomics, no grid (04 option D).
3. **Steering refresh at 20 Hz, staggered by bird; integration at 60 Hz** (01 item 6, 03 finding 15): the reaction lag
   that carries a turn wave across a 15 m flock in about a second, and less jitter.
4. **Goal: the closed-form leader path that `birds.js` already flies** carried by ~10% informed birds (Couzin 2005,
   03), plus a soft home pull that acts only when heading out (StarDisplay's roost rule). No walls, no wrap.
5. **Episodes bound the replay.** Each flock cell flies episodes of `boidEpisode` s (default 120): it flushes up out of
   the crop, flies, and drops back into it; birds under the crop top are not drawn, so an episode boundary never pops.
   A shot at time t replays at most one episode from a seeded start (at most 7,200 steps, one megakernel loop per
   2,000 steps; 04 sec. 2.4). Same seed, params and t give the same pixels.
6. **Live slider drags apply to the running flocks at once** (no replay hitch), which makes the live state history-
   dependent (Couzin hysteresis, 03); the next shot replays exactly. The panel gets a reseed button (03 sec. 4).
7. **Draw with the existing bird** (`birdMesh` in `birds.js`, refactored 12-03, pixel-identical): a prep kernel writes
   the three records with wing roll, so shimmer comes for free; a second mesh so the CPU birds' uploads never overwrite
   the GPU's records.
8. **Replace the closed-form blackbird flocks** (`boids` 1); the closed-form path stays as the toggle's other side
   until Matt has looked, then it is deleted (directive 6) in the commit that proves the replacement.

Deferred, in order: (M3) the hawk and alarm layer: flee term, zig waves copied by 2-7 neighbors after ~0.1 s, flash
expansion (01 item 10, 03 sec. 5); (M4) perching on the power lines and taking off in waves (03 perch state machine;
05 Reynolds' Pigeons in the Park), and flushing when a car passes (05 finding 4); (M5) more kinds by season: Franklin's
gull field clouds, pelican kettles and lines, shorebird flash flocks over sloughs, crane and goose Vs from late August
(02 ranking). V formations need no search (03: parent chains).

Rejected: the three.js `webgpu_compute_birds` example as a base (O(n^2) over global memory, variable dt, an in-place
read/write race; 04); a global grid with atomic counting sort (nondeterministic slot order, 6-8 dispatches a step,
50k dispatches to replay 120 s in three; 04); metric-radius neighbors (01, 03).

## Bars (measured on `window.fields`, targets from 01)

| Bar | Target | Why |
| --- | --- | --- |
| Polarization | about 0.96 (0.9-0.99) | real flocks; a blob is lower |
| Nearest-neighbor distance | 0.7-1.5 m (3.5-7 body lengths) | starlings; slider-dependent |
| Shape | thickness the shortest axis, long axis 3-7x it, mostly horizontal | thin sheets (01, 05) |
| Neighbor swapping | fraction of the 7 nearest kept after 3 s well under 1 | frozen-offset flocks score ~1 (01 item 8) |
| Determinism | same hash twice, and after a reload, at t = 0, 30, 120 s | pillar 2 |
| Cost | sim + prep + draw under 0.5 ms at 5120x1440 on the 5070 Ti | budget (measure on Matt's GPU) |

## Milestones

- **M1** one module `src/boids.js`: flock slots from the blackbird cells, init, step megakernel, prep, draw, panel
  sliders, stats. Exit: B1 shows flocks that bank and swap; determinism hash; cost on hopper noted.
- **M2** bars on `window.fields` (polarization, NND, shape axes, swapping), tune defaults against them.
- **M3-M5** as deferred above.
