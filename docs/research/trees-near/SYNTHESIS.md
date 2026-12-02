# Near trees: synthesis and lead review (2026-12-02)

Lanes: `01-games.md` (shipped games and engines), `02-techniques.md` (papers and techniques), `03-aspen.md` (aspen
facts and numbers), `04-code.md` (open-source three.js and WebGL foliage). Triggered by Matt's feedback on the near
aspens ("look like shit", shimmer, flat). Several lane sources were recalled, not fetched; treat their links as leads.

## Lead review (this wins over the lanes)

All four lanes agree on the order: volume lighting first (crown-aware normals, self-shadowing, transmission), then
band-limited leaf detail, then a calm motion hierarchy; individual leaf geometry only if the cards still fall short
inside ~10 m, and only after measuring fill cost.

**Already in place before this research** (`src/trees.js`): crown-ellipsoid normals blended with the card normal
(`crownNormals` 0.7), crown-depth darkening (`crownAO` 0.7), footprint fade of the painted leaves to one soft blob
below ~2.5 px with alpha to coverage, a calm hierarchy (tree sway, branch sway, card quake only within 60 m at
`leafFlutter` 0.12 rad), per-leaf static tilts, gust silvering as a smooth share.

**Built now:**
1. **Self-shadowing without a shadow map** (lane 2 item 1): per card, the sun ray's path to the crown ellipsoid's
   surface, `exp(-k L)` with `crownDensity` k = 0.25/m (~20% light left after a 6.5 m crown; the stand passes ~30%,
   lane 3), plus stable sunflecks on ~12% of cards. Fed into `shade()` as `sunMul`. Per card, so it cannot shimmer.
2. **Backlit glow** (lanes 1, 2): an opt-in `transmit` term in `shade()`, a pow-4 forward-scatter lobe toward the sun
   (Crysis, GPU Gems 3 ch. 16), on near leaves (`leafGlow` 1.2) and far crowns (x0.6). Materials that do not pass it
   compile the same code as before, so no other golden moved.
3. **One leaf pass:** color and coverage computed together, empty pixels discarded before lighting: the near-bluff view
   went 8.45 -> 7.86 ms, which paid for 1 and 2.

**Rejected for now:** Nanite-style voxels, full subsurface models, whole-leaf tumble (lane 1 item 8), texture-map
leaves (lane 4). **Deferred:** instanced individual leaves inside ~10-20 m (lane 2 item 7): measure overdraw first.

**Built after the first pass:** ~9 cm leaves (9 x 9 per card; footprint fades scaled; crown pixels changing per frame
in wind 12% -> 9%), and an opt-in hemispheric ambient (`shade()` `hemi`) on leaves, bark and far crowns. Near bluff at
40 m: 8.06 ms (the 120 fps line; G1 unchanged at 6.6 ms).

**Open, in order (first two done):**
- Leaf size: ours are ~17 cm, real aspen blades 3-7 cm (lane 3). Smaller leaves need the footprint fade to start
  closer; try ~9 cm with the fade measured by the flicker metric (crown pixels changing per frame).
- Hemispheric ambient (sky from above, ground bounce from below, by normal y) so crown tops and undersides differ, and
  backlit trunks darken (they stay chalk-white against the sun because the ambient is uniform).
- Leaf flutter at aspen's 3-5 Hz (lane 3, Roden 2003) with an amplitude capped by a pixel-per-frame budget (lane 2).

**Tried and reverted (2026-12-02):** folding each leaf card along its diagonal (opposite corners lifted off its plane)
to break the flat-sheet look: subtle in shots, but crown pixels changing per frame in wind went 9% -> 13% and +0.2 ms;
an earlier edge-on fade (from ~75 deg instead of ~82 deg) made it 14%, as quaking cards blinked across the threshold.
The flicker metric (crown pixels changing by > 30/255 between frames 1/30 s apart, inside a bluff) is the gate for
any leaf change.

**Built (2026-12-02, deferred item 7): real leaves near the camera.** The 12 nearest trees within 16 m (picked every
frame on the CPU, after the records rebuild) get 56 real leaves on each of their 372 cards: each leaf on its card's
still frame (no quake), at its own depth in the cluster (~0.4 card-sizes), tilted up to ~55 deg off the card and spun,
a round-ovate blade with a short point (`nearLeafSize` 0.085 m), fluttering about its own petiole at the card's quake
rate. Each card and its leaves swap whole at the card's own distance between 12 and 16 m (an alpha cross-fade
dithered both into ghosts). Only the trees in a slot run the leaf shader (If), so the cost is ~0.1 ms per near tree;
looking up into a grove at 6 m, crown flicker 25.6% with or without them (it was 34% while the leaves orbited their
quaking card). `nearLeaves` 0 returns to cards only.

**Sprigs (2026-12-02):** four thin twigs per near card (1.2 cm tapering, bark-dark, camera-facing) from its attachment
out through the leaf cluster, so the real leaves hang on something; same per-card swap as the leaves; crown flicker
24.5% looking up into a grove (unchanged).

**Cards lean toward the camera (2026-12-02):** at 34 m (TP1) cards near edge-on had a huge pixel footprint, so they
switched to the sub-pixel blob, which foreshortened into long dark "giant leaf" blades; and the edge-on fade keyed off
the bent shading normal, so it half-faded cards that were not edge-on into pale gray ovals. Now each card's plane is
n' = normalize(n + K view), K = `cardFace` 1.1 ramped in from 10 to 30 m: continuous in the normal and the view (no
pops), every card at least ~0.43 facing, the frame turned by the smallest rotation; the shading normal and the fade
use the right planes. Crowns read fuller (the cards that faded now draw): TG2 4.9 -> 5.9 ms, R2 6.8 -> 7.9 ms; crown
flicker unchanged (TP4 13.3%, TG2 1.1%). `cardFace` 0 returns the free orientation.

**Bluffs at 250 m without fish scales (2026-12-02):** a crown at blob distance read as overlapping round discs with pale
crescents. The crescents were the gust flip (each card silvers as a whole disc); the discs, perfect circles each lit
by its own normal. As blobs now: the card's lobed outline, a shading normal blended 60% toward the crown's, the flip
at 40%, and no sunflecks past ~40-80 m. TG1 flicker 0.2%; R2 7.93 ms (6.95 with `cardFace` 0): the closest golden to
the 8.3 ms goal after F2.
