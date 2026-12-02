# 01: How near canola is drawn, and where the pixels go

Written 2026-12-02 (Track E, `docs/ROADMAP.md`; `docs/BACKLOG.md` "Pixel cost of thin plant geometry"). Code study only: nothing in
`src/` was changed. Tags: **READ** = read in code this session; **MEASURED** = a number from the live page this session;
**COMPUTED** = our arithmetic or model from READ/MEASURED inputs, with the assumptions named; **UNVERIFIED** = a guess.

## 0. TL;DR

1. **Counts.** At the defaults (`plantSpacing` 0.15 m, 44 plants/m2) G1 submits 4,924 + 9,501 + 9,292 plants (near, mid, far) =
   9.4 M triangles, 17 M vertices. F2 submits 14.7 k near plants = 8.2 M triangles. M1 submits 38 k plants = 17.3 M triangles
   (MEASURED counts, COMPUTED triangles). A near or mid plant is 560 triangles, 21% of them degenerate (unused branch axes). For scale: Ghost of
   Tsushima's whole grass draw is about 83,000 blades of 5-13 triangles, about 1 M triangles; G1's canola is roughly 9x that.
2. **Only the canopy top is visible.** Camera eye 1.35 m, canopy top about 1.1 m: at G1 a ray sees a plant's flower layer and
   nothing below it. Every plant past the field edge draws its stems and pods (40% of its triangles) to lose the depth test.
   Nothing in the compute pass tests occlusion, only frustum and fade (`canola.js:183-188`).
3. **Draw order is probably the worst case at F2.** The tile list is never sorted (`tiles.js:41-79`, scan order), and the
   instance order is the list order (`canola.js:225-232`). F2 looks toward -z, so the scan draws far tiles first and every
   nearer fragment passes the depth test. G1 looks along +x, where the scan happens to be front to back. That fits F2 (9.4 ms)
   costing more than G1 (6.75 ms) with fewer plants. Not yet measured as the cause.
4. **The far ring is the worst triangle spend per visible pixel.** 9,292 far plants at G1 are 1.3 M triangles that cover about
   40 k screen pixels (7-8 rows of the frame). Its flowers are the largest quads on screen (about 7 px), stacked 6 deep inside a
   0.14 m cluster.
5. **The shell shades before it discards.** `far-canopy` evaluates its whole color (about 440 WGSL lines) and only then tests
   the canola hole and discards (`canopy.js:245-251`, generated WGSL read from `fields.shader('far-canopy')`).
   `NodeMaterial.maskNode` discards first.
6. **No timings this session.** `fields.bench` on the live page read 40-75 ms at G1 (min 24, max 209), 5-10x the logged 6.75 ms,
   so the GPU was contended or throttled. Counts are valid; every ms figure below is quoted from the docs, not re-measured.
   Re-bench on a quiet machine before trusting any saving.

## 1. Setup facts

| Item | Value | Where |
| --- | --- | --- |
| Renderer MSAA | 4 samples (`antialias: true`); shots and bench render into a HalfFloat target with `samples: 4`; `samples` is one number per renderer, not per material | `gpu.js:43`, `shot.js:13`, three `Renderer.js:360` |
| Alpha to coverage | florets only: `alphaTest 0.5` + `alphaToCoverage`; stems and pods are opaque; the far canopy shell uses plain `alphaTest 0.5` (no A2C); pipeline turns A2C on only if samples > 1 | `canola.js:453-454`, `canopy.js:251`, three `WebGPUPipelineUtils.js:212` |
| Sides | every plant material is `DoubleSide` (no culling) | `canola.js:365,389,461` |
| Opaque draw order | sorted by `renderOrder`, then view z of the object origin, then object id; all canola meshes sit at the origin, so creation order wins: near stems, florets, pods, then mid, then far, then the shell (added later, `world.js:193-198`) | three `RenderList.js:14-34`; `canola.js:365-493` |
| Params at the defaults (live params equal them, MEASURED via `fields.set({})`) | `plantSpacing` 0.15, `branchesMax` 6, `budsPerRaceme` 6, `floretsPerRaceme` 18, `podsPerRaceme` 8, `flowerSize` 0.024, `clusterRadius` 0.035, `lodR0/1/2` 24 / 45 / 90, `canopyInner` 0.55 | `state.js:59-71,215-219` |
| Doc drift | `HARNESS.md:293` and `BACKLOG.md:15,22` quote the 0.09 m spacing (61 k plants); defaults and live are 0.15 (41.5 k plants at G1). Numbers in this file use 0.15 | |

## 2. How a plant is drawn

Everything is vertex-built: no per-plant vertex buffers, a template geometry per part and per-plant records.

- **Per frame on the CPU** (`tiles.js:pickTiles`, `canola.js:setTiles`): frustum-test 16x16-cell tiles (2.4 m at 0.15), assign each
  a ring by its nearest 3D distance `dn` to the camera (`tiles.js:50-54`), 3D so that height above the canopy thins the rings
  (`hAbove`, `:33`). Rings: near `dn` < `lodR0` 24 m, mid < 45 m, far < 90 m.
- **Per frame on the GPU** (`canola.js:159-237`, three compute passes per ring): `rankPass` runs `plantCore` once per plant
  (jittered root, height, wind lean, fade, widen, seed), tests fade and the six frustum planes, prefix-sums the live plants
  of each tile in shared memory; `offsetPass` walks tile counts and writes the indirect draw args; `scatterPass` packs live
  records to `tileOffset + rank`. Output: live plants packed in **tile-list order, then Bayer rank order**, drawn by 9 indirect
  draws (3 rings x stems, florets, pods; `canola.js:509-520`). Cost: 0.07-0.36 ms (MEASURED `computeMs`).
- **Rank decides reach** (`canola.js:94-99`): Bayer ranks < 16 (1/16 of a tile) live to `fadeR2` (90 m), ranks < 64 (1/4) to
  `fadeR1` (45 m), the rest to `fadeR0` (24 m), each times U(0.8, 1.0), with a 15% fade band. Mesh sets draw a prefix of
  the ranks: near 256 per tile, mid 64, far 16 (`RINGS`, `canola.js:39-43`).
- **Widen** (`:118`): `1 + smoothstep(0.8 R0, R0, d) + 2 smoothstep(0.8 R1, R1, d)`, so survivors are 1x, 2x, 4x wide
  (and the far ring's flowers get another 1.7x, `canola.js:~436`). Density per m2: 44.4 within 24 m, 11.1 to 45 m, 2.8 to 90 m.
- **Skipped plants** are still counted in the tile list but get `fade = 0` in `plantCore` (road, ditch, bluff, other crops,
  wheel tracks, grid roads, sloughs, swales, yards: `canola.js:100-117`) and are removed by the rank pass.

### Triangles and vertices per plant (READ, matches MEASURED `vertsPerPlant` 1022 and 238)

| Part | Near and mid (seg 8, 24 floret slots, 8 pods) | Far (seg 4, 6 big flowers, no pods) | Material |
| --- | --- | --- | --- |
| Stems: camera-facing ribbons along quadratic Beziers, 7 axes | 126 verts, 112 tris | 7 x 4 x 2 = 56 tris, 70 verts | opaque, `shade()` |
| Florets: 6 buds + 18 open flowers per axis, one quad each | 672 verts, 336 tris | 7 x 6 quads = 84 tris, 168 verts | A2C + alphaTest, `shade()` with translucency |
| Pods: ribbons, 8 per axis | 224 verts, 112 tris | none | opaque, `shade()` |
| **Total** | **1022 verts, 560 tris** | **238 verts, 140 tris** | |

The axis count is set by `branchesMax` (7 drawn), but each plant has `nb = floor(mix(3, 6.999, r))` side branches
(`canola.js:276`), so 3 to 6, average 4.5, and unused axes get zero size (`:313`, `active`). Live triangles are 5.5 / 7 = 79%
of those submitted: 21% are degenerate but still pay vertex shading. The floret vertex shader also recomputes
`P.axis(a)` (control points, Bezier) for every one of its 672 vertices (`:399`), not once per axis.

### Where overdraw comes from, by source

| Source | Mechanism | Size |
| --- | --- | --- |
| Flower quads | 24 per axis x 5.5 live axes = 132 quads per plant; open-flower mask area about 55% of the quad; at the plant density the quads add up to about 1.5 layers of canopy seen from above, and about 1.5 / sin(elevation) layers along a grazing ray | dominant |
| Stems (`canola.js:374-375`) | 1.2-1.6 px wide at every G1 distance (main stem 0.009 m x widen; widen grows as the distance grows, so the pixel width stays near-constant); every covered pixel is an edge pixel in a 2x2 quad | about 35% of the estimated fragment invocations (model below) |
| Pods | ribbons 0.0032 m wide x widen, under the flowers | hidden at grazing angles (photos: full bloom hides the pod layer, `SYNTHESIS.md` Lead review item 6) |
| Branch spread | tips sit `branchSpread` 0.14 m from the stem, not scaled by widen, so far plants' branch clusters overlap their neighbors | adds to the layering |
| The shell | `far-canopy` is drawn after the plants at canopy height under everything past `inner`; where flowers leave gaps its fragment shader runs | see 3.3 |
| Far-ring cluster stacking | 6 flowers of 0.163 m inside a 0.14 m radius cluster: about 2.6x overlap inside one raceme | far ring only |

## 3. The ring handoff and the far canopy

### 3.1 Where it happens

- Plants fade out at their own reach (24 / 45 / 90 m, times 0.8-1.0, 15% band: `canola.js:94-99`), ring seams hide behind this
  random per-plant fade (`SYNTHESIS.md` 2.4, touch-grass).
- The far canopy is a camera-centered annulus of 280 x 384 segments (215 k triangles) from 0.3 m to 6 km at canopy height (0.86 x
  mean plant height, `canopy.js:26-27,60-64,68`). Inside `inner` it is cut out over canola fields: `inner = lodR2 x
  canopyInner` = 49.5 m, shrunk by camera height x 2.5 (`canopy.js:52-56`), and the cut is `canolaHole` (`:243-250`).
- So the plants run to 90 m while the shell starts at 49.5 m: **a 40 m overlap** where ring-2 plants stand on the shell, and
  ring-2 plants at 45-49.5 m have no shell under them.
- Camera above the canopy (aerial views, M1 at 2.2 m): rings use 3D distance, so the plants thin and the shell comes in sooner
  (`canopy.js:49-56`).

### 3.2 Why it is built this way (from the code comments and the plan)

- The plants alone are sparser than a real canopy and show ground at grazing angles, so the shell is a dense floor the
  flower tops stand on (`canopy.js:46-50`).
- Hiding the seam: both layers read the same wind and the same coverage ideas so a gust crosses the seam as one gust
  (`canopy.js:1-9`); the fade is randomized per plant, not a ring edge.
- 90 m is "a few pixels per plant" (`canola.js:36-37`); it is a tuned number, not derived from pixel size.

### 3.3 Cost notes on the shell (READ, plus the generated WGSL)

`canopy.js` sets the color with `colorNode` and the hole with `opacityNode` (`:245-251`). three evaluates `colorNode` first and the
alpha test last (`NodeMaterial.js:835-899`). The generated fragment WGSL confirms it: `DiffuseColor` is assigned at about line
1355 of 1382 and `discard` sits at line 1365, after the field lookup, the noises, the wind sample at two bands, the tram, tracks,
swale, gravel and valley blends and `shade()`. Inside `inner` over canola, every shell fragment that passes the depth test is
discarded after all of that. `maskNode` (`NodeMaterial.js:825-829`) discards before the color. The shell is hidden entirely at
F1/F2 (`canopy.js:255`, patch layouts), so this affects G1, M1 and any aerial view.

## 4. Estimates per ring at G1, F2 and M1

### 4.1 Plants and triangles (MEASURED counts of live plants drawn, COMPUTED triangles)

Counts are the `drawn` field of `fields.bench` this session (a GPU readback of live plants). F2's mid and far counts in the raw
output are stale readbacks from the previous view, so they are dropped here.

| View | Near plants | Mid plants | Far plants | Triangles submitted | Live (non-degenerate) | Vertices |
| --- | --- | --- | --- | --- | --- | --- |
| G1 | 4,924 | 9,501 | 9,292 | 2.76 M + 5.32 M + 1.30 M = **9.4 M** | 7.4 M | 16.95 M (MEASURED `mVertsDrawn`) |
| F2 (patch) | 14,719 | 0 | 0 | **8.2 M** | 6.5 M | 15.0 M |
| M1 | 19,217 | 9,368 | 9,245 | 10.76 M + 5.25 M + 1.29 M = **17.3 M** | 13.6 M | 31.4 M (MEASURED) |

F2 is a layout-2 patch: no distance fades (`fadeR* = 1e6`, `canola.js:585-587`), 8 x 8 tiles = 19.2 m square, every plant near
density. It is the walking-into-the-field worst case, not a camera the LOD rings ever see in the world, except that M1 and
any walk in a field reach the same near-ring density within 24 m.

### 4.2 Covered pixels and quad sizes (COMPUTED; pinhole, 1440 rows for 30 degrees, f = 2687 px per unit at 1 m, 48 rows per degree)

G1 (eye 1.35 m, canopy top 1.1 m, canola begins about 17.5 m off, calibrated so the model reproduces the measured near ring):

| Zone (what the ray hits first) | Screen rows | Approx. pixels | Plants submitted | Triangles per covered pixel |
| --- | --- | --- | --- | --- |
| Ring 0 (front wall of the field, rows 36-197 below horizon, plus the top band) | up to 169 rows | 0.6-0.8 M | 4.9 k | about 3.5 |
| Ring 1 (24-45 m), canopy top only: ray hits the top at d = 0.25 m / tan(depression) = 687 / row | rows 15-29 | about 0.25 M (incl. the side wall) | 9.5 k | about 21 |
| Ring 2 (45-90 m) | rows 7.6-15 | about 0.04 M | 9.3 k | about 33 |
| Shell only (90 m to the horizon) | rows 0-7.6 | about 0.04 M | none | |

The far rings put most of their geometry under a few rows of the frame: each mid or far plant shows a sliver of its flower
layer at best. Camera 0.25 m above the canopy top is the extreme case; a ray at 0.7 degrees depression crosses the flower
layer (about 0.3 m thick) over about 24 m of horizontal path.

Flower quad size on screen (0.024 m x widen x f / d): 10.7 px at 6 m (F2 front), 6.4 px at 10 m, 3.2 px at 20 m (widen 1),
4.3 px at 30 m (widen 2), 5.2 px at 50 m (widen 4); far ring (x1.7 more) 7.3 px at 60 m, 4.9 px at 90 m. **Quads get bigger, not
smaller, going out**, because widen preserves coverage by size, and the far ring's are the largest on G1's screen.
Stem widths: 4 px at 6 m, 1.2 px at 20 m, 1.6 px at 30 and 60 m.

### 4.3 Fragment model (COMPUTED, crude; assumptions: 5.5 live axes, mask area 0.55, grazing tilt factor 0.5, 2x2 quad cost of a
quad of s pixels = 4 (s/2 + 1)^2 x 0.6 invocations, stems at 2.5x their pixel area; no depth rejection, i.e. the invocation count
before the depth test)

| View | Ring 0 | Ring 1 | Ring 2 | Total | Mask-weighted quad area, per covered pixel |
| --- | --- | --- | --- | --- | --- |
| G1 | 19 M | 42 M | 23 M | 84 M | about 12 layers (12.3 M px2 over about 1 M px) |
| F2 | 121 M | | | 121 M | about 5 layers (12.3 M px2 over about 2.6 M px) |

Reading: if early depth rejection does not work, every covered pixel is shaded tens of times; an ideal front-to-back order
cuts that to about 1-2 shaded fragments per pixel (random order: about ln(n) + 0.6, the harmonic number; back to front: all of
them). Stems are about 35% of the invocations because a 1.2-1.6 px ribbon makes every pixel an edge quad (Giesen: edge quads
waste 25-75% of shading). This model reproduces the measured ring populations within about 6% (mid 10.1 k vs 9.5 k, far 9.8 k vs
9.3 k) but the fragment figures are an order of magnitude, not a prediction.

## 5. What the existing probes do and do not say

- **1/16 pixels: 2.0 ms; full: 7.9 ms (mid-field, `HARNESS.md:293-311`).** That is the whole scene: sky and cloud composite,
  atmosphere, terrain, the shell, trees, cars, plus the canola. Cost that scales with pixels is about 5.9 ms for everything.
  The share that is canola is not isolated by this test. The 2.0 ms floor is vertex and triangle work for the canola
  (17 M vertices at G1) plus everything else that is not per pixel.
- **No shading: -0.8 ms at F2, -0.2 ms at G1.** Shading ALU is small. What remains is fixed function and memory: triangle
  setup, coverage at 4 samples, depth and color writes at 4x HalfFloat, the 2x2 quad structure, and discards that block
  early depth writes. We cannot tell which from these probes. The missing probes are in `02-techniques.md` section 11, step 0.
- **A hypothesis worth testing first:** 4x MSAA with thin geometry makes nearly every canola pixel an edge pixel, so the color and
  depth compression that makes MSAA cheap on large triangles does not apply, and the 5120x1440 x 4 sample x (8 B + 4 B) = 354 MB
  framebuffer is written (and the color resolved) every frame. UNVERIFIED; one line to test (`samples: 2` in `shot.js:13` and `gpu.js:43`).

## 6. Holes found (each is either in the experiments in 02 or filed here)

1. Tile list unsorted (`tiles.js:41-79`); the file's header says "sorted into rings" but only the ring split exists. Fix: sort each
   list by `dn` ascending at the end of `pickTiles`.
2. Shell color before discard (`canopy.js:245-251`). Fix: `mat.maskNode` for the hole and the road, bluff, slough and yard
   masks; byte-identical shots.
3. 21% of plant triangles are degenerate branch axes (`canola.js:276,313`); the floret and pod vertex shaders recompute each
   axis for every vertex. Possible fixes: draw four buckets by `nb` with exact axis counts, or write the 7 axis control points
   per plant in the record pass. Not tried.
4. Petal alpha is a binary step (`canola.js:445-452`), and three's A2C path turns it into `smoothstep(0.5, 0.5 + fwidth(a), a)`
   (`NodeMaterial.js:894`): at 4x that gives edge coverage of mostly 0, 1/2 or 1, not the five levels A2C could give. An
   analytic soft edge (`clamp((petalR - rr) / fwidth(rr) + 0.5)`) would. This is a look issue, not a cost; UNVERIFIED that it is visible.
5. Doc drift: spacing 0.09 in `HARNESS.md` and `BACKLOG.md` vs 0.15 live; the budget-pass numbers (F2 9.4, M1 8.45, F1 7.9) do not say which
   spacing they used.
6. The F1/F2 gold-share and cost numbers in the docs have no ring breakdown; `fields.bench` already returns it
   (`bridge.js:218-219`).
7. Bench timing was unusable this session (40-75 ms at G1). If it happens again, check whether another process holds the GPU or
   the page was throttled (hidden tab) before blaming a change.
