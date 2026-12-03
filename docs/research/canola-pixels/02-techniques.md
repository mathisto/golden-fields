# 02: How shipped games and papers cut the pixel cost of dense thin foliage

Written 2026-12-02 for Track E. Companion: `01-code-study.md` (what our canola draws and where the pixels go). Design judgments are
ours; where a source says something, the status tag says how we know.

**Source status.** OPENED = the page or document was fetched and read this session (the fetch tool returns a model-written
summary of the page, so quotes are paraphrases of what the tool reported). OPENED-L1 = opened by lane 1 on 2026-12-01
(`docs/research/grass-wind/01-shipped-games.md`), not re-read today. SNIPPET = search-result text only. UNVERIFIED = from memory or inference.
Fetches that failed: Ben Golus's alpha-to-coverage article (HTTP 403), Karis's Nanite SIGGRAPH 2021 deck (over the 10 MB fetch
limit), the Far Cry 5 SIGGRAPH 2018 deck (over the limit; a direct download timed out). Those are SNIPPET or UNVERIFIED below.

## 1. The cost model we are fighting

| Fact | Status | Source |
| --- | --- | --- |
| Pixel shaders run in 2x2 quads; helper lanes shade pixels the triangle does not cover. Quads on triangle edges waste 25-75% of the shading; for small triangles most shaded pixels are helpers. Hardware cannot merge quads across triangles | OPENED | Giesen, "A trip through the graphics pipeline 2011, part 8", https://fgiesen.wordpress.com/2011/07/10/a-trip-through-the-graphics-pipeline-2011-part-8/ |
| Writing depth or `discard` in the shader defeats early-Z and hierarchical Z for that draw (the page names output depth as the slowest path; a discarding batch is "dragged along" unless every pixel dies) | OPENED | same |
| Sub-pixel triangles can cost up to 4x their area in shaded pixels; hardware efficiency for tiny triangles is "roughly 25%" | SNIPPET (secondary: Habr 10-pixel-quad analysis, a Medium Nanite overview) | https://habr.com/ru/articles/655105/ , https://medium.com/@sarah.hyperdense/understanding-nanite-when-to-use-it-and-when-to-skip-it-b7fcfadc3058 |
| Nanite's software rasterizer is about 3x the hardware pipeline on average, more for micropolygons; it switches to compute below roughly 32 px edges | SNIPPET (CuRast paper citing it; a Medium overview for the 32 px figure; not confirmed in Karis's deck) | https://www.cg.tuwien.ac.at/research/publications/2026/SCHUETZ-2026-CURAST/SCHUETZ-2026-CURAST-paper.pdf |
| Masked materials are "fairly expensive compared to Opaque"; "masked-out pixels cost nearly as much as drawn pixels"; dense forests "render much slower" than the same triangle count of solid meshes; foliage is hole-filled so many depth layers build up before anything blocks what is behind; overdraw view is the main diagnostic | OPENED | Epic, "Working with Nanite-enabled content" https://dev.epicgames.com/documentation/en-us/unreal-engine/working-with-naniteenabled-content |
| On a Mali port of a Nanite scene, masked materials and WPO were the main bottlenecks: disabling masking raised fps from about 25 to almost 40; `MinPixelsPerEdgeHW` 64 vs 8 saved about 1 ms; `MaxPixelsPerEdge` 1 / 3 / 10 gave 21.9 / 33.7 / 41.1 fps | OPENED | Arm, "From Mori to Nanite" https://developer.arm.com/community/arm-community-blogs/b/mobile-graphics-and-gaming-blog/posts/mori-to-nanite-billions-of-triangles-on-mobile |
| With MSAA on, a Qualcomm answer says alpha-tested fragments fall back to a late Z test (bandwidth), losing early rejection; a Khronos answer says alpha to coverage avoids discard so early depth can stay on. Both are vendor and driver specific | SNIPPET (forum threads; mobile) | https://developer.qualcomm.com/forum/qdn-forums/software/adreno-gpu-sdk/68788 , https://community.khronos.org/t/is-there-anything-to-ignore-discard-glsl-instructions-to-improve-depth-buffer-performance/108948 |
| A Mesa/radeonsi bug report (Arma 3) had A2C depth landing in the wrong samples: A2C is a driver-correctness risk to test on the target GPU | SNIPPET | https://lore.kernel.org/all/bug-101739-502-tgYnc7RIF2@http.bugs.freedesktop.org%2F/T/ |

What this says about our case: a 1.2-1.6 px stem ribbon makes every pixel an edge quad; our flowers are alpha-cut quads with
discard and A2C; the canopy is dense (many layers per pixel at grazing angles). We have the three conditions the sources warn
about. The ALU share of that is small by our own probe (-0.8 ms with all shading stripped, F2); the rest is fixed function,
sample bandwidth and overdraw, which is where the sources put the cost too.

## 2. Ghost of Tsushima grass (Wohllaib, GDC 2021)

Status: OPENED-L1 (transcript from the GDC channel, `01-shipped-games.md` 2.1; slides not seen).

- **Cards rejected for overdraw**: "animation tied to a whole card limited wind expression, and overdraw was too high at the intended density."
- **Blades are real geometry, tiny**: 15 vertices per high LOD blade (13 triangles), 7 per low LOD (5 triangles), no tip on the
  low one. About 1 M blades considered, **about 83,000 drawn**, about 2.5 ms end to end (COMPUTED: about 1 M triangles drawn
  at most). Our G1 submits 9.4 M triangles of canola, about 9x GoT's whole grass.
- **LOD is 4:1 tile steps** (low LOD tile twice the size, same blade count, so three of four blades dropped). The author
  names the tile-size coupling as his regret. We already have continuous per-plant fade (better).
- **Deferred G-buffer**, so no MSAA; the thin blades are made visible by **view-space thickening of edge-on blades**
  (OPENED-L1 finding 7), which keeps triangles from becoming hairlines.
- **Far LOD**: they tried clump-driven view-dependent terrain shading ("too expensive"), shipped an authored distant terrain texture.
  Our shell is that same idea, with the per-pixel cost problem the author describes (`01-code-study.md` 3.3).
- Transfers: thickening to a minimum pixel width; drop geometry in steps; accept a texture-like far field. Does not transfer: the
  deferred renderer (we are forward MSAA), and the scale (we draw 9x more triangles).

## 3. Horizon Zero Dawn and Forbidden West

- **Forbidden West: "deferred texturing"** (McLaren, GDC 2022): a loosely tiled system that draws a visibility buffer as a
  pre-pass, then does analysis and shading in compute, built specifically "to speed up foliage and alpha-tested geometry"; it
  runs on the compute pipes so it overlaps with G-buffer and shadow-cascade work; software variable rate shading too. Status:
  OPENED (the abstract only; no numbers, no mention of how alpha test is handled) https://www.guerrilla-games.com/read/adventures-with-deferred-texturing-in-horizon-forbidden-west
- **Horizon Zero Dawn vegetation** (Sanders, GDC 2017/2018) and placement (van Muijden, GDC 2017: 500+ asset types, about 250 per
  frame in motion): SNIPPET only for the placement figure; the vegetation talk's overdraw and LOD content was not
  found or opened. UNVERIFIED that it uses a foliage depth prepass; a secondary blog attributes one to Decima without a primary
  source (https://app.cinevva.com/blog/2026-05-11-foliage-overdraw, OPENED, treat as opinion).
- Takeaway for us: the shipped answer to "foliage shading cost" at the top of the industry is to make shading once per pixel
  (visibility buffer), which is only worth it if shading is the bottleneck. Ours is not (section 8).

## 4. Far Cry 5 and Dunia

Status: UNVERIFIED for grass rendering. We found two GDC 2018 listings (terrain rendering; procedural world generation) and a
PlayStation Blog note that grass is oriented on a wind vector map and tinted by terrain humidity (SNIPPET). The SIGGRAPH 2018
deck "The Challenges of Rendering an Open World in Far Cry 5" exists
(https://www.advances.realtimerendering.com/s2018/The%20Challenges%20of%20Rendering%20an%20Open%20World%20in%20Far%20Cry%205%20(With%20Notes).pdf)
but we could not open it. No claim about its vegetation LOD is made here. Open item: someone with a download path reads it.

## 5. UE5 Nanite foliage and its problems

- Foliage with Nanite is Beta; geometry foliage beats card foliage (Epic says both Nanite cards and non-Nanite cards), card foliage is
  not guaranteed faster; **Preserve Area** keeps canopies from thinning with distance; dense hole-filled foliage causes overdraw
  and is a known weak spot; WPO cost rises with vertex count and clamping its displacement keeps cluster bounds tight. OPENED
  (Epic docs above).
- Nanite supports Opaque and Masked only, **no MSAA**, and masked-out pixels cost nearly as much as drawn ones (OPENED). Voxel
  far-field and assemblies (OPENED-L1, `01-shipped-games.md` 2.13): the far representation is a statistical stand-in, not
  thinned geometry.
- Mobile finding: masked + WPO were the bottleneck; a patch made programmable-material meshes eligible for the software rasterizer
  (OPENED, Arm).
- Transfers to us: (a) keep the far representation a cheap statistical surface, not more of the same plants; (b) clamp or drop
  vertex work that cannot be seen (our stems and pods beyond the flower layer); (c) the overdraw view is the right first
  diagnostic, and we do not have one yet (step 0 below). Does not transfer: software rasterization (no compute raster path we
  can afford in WebGPU for this), cluster hierarchies.

## 6. Visibility buffers and prepasses

| Approach | What it buys | Evidence it helps foliage | Fit for us |
| --- | --- | --- | --- |
| Visibility buffer / deferred texturing | shade once per pixel, small-triangle geometry stays cheap to shade | Burns and Hunt (JCGT 2013) SNIPPET; Guerrilla HFW (OPENED abstract); Epic's Nanite (OPENED docs) | No: our shading ALU is about 0.8 ms of F2, a second pass would add per-instance reads and we would lose MSAA |
| Counter-evidence on WebGPU | measured on an Apple M-series at about 1080p with grass cards over 80 m: visibility buffer 4.13 vs forward 5.51 ms at 50 k instances, break-even at 100 k, forward 44% faster (5.44 vs 7.80 ms) at 200 k; the second pass cost about 4 ms of incoherent reads; author says it may invert on discrete GPUs. Single anecdotal source, tile-based GPU | OPENED | https://app.cinevva.com/blog/2026-05-06-open-world-browser-part-21-visibility-buffer; treat as a caution, not a measurement of our case |
| Depth prepass with alpha test, then color with depth-equal | reduces shading to one run per pixel; the article claims 10-15 shader runs down to 1; attributed to UE, Frostbite and Decima | secondary, unsourced numbers | Weak for us: it re-runs our vertex work (about 2 ms floor, `HARNESS.md:293-311`) and our shading is not the cost |
| Front-to-back sort of instances | lets hierarchical Z reject back fragments (no numbers given) | secondary (the same Cinevva article, citing Persson and Giesen) | **Yes: free for us, and we are not doing it** (`01` holes, item 1) |
| GPU cluster culling with Hi-Z occlusion (Assassin's Creed Unity, Haar and Aaltonen, SIGGRAPH 2015: 20-40% of triangles culled) | removes hidden geometry before raster | SNIPPET via the same article | Yes in spirit: our records pass already culls plants by frustum; a canopy-occlusion rule is the same idea (see experiments) |

## 7. Opaque, alpha test, alpha to coverage

| Option | Early-Z | Edge quality | Cost notes | Where used |
| --- | --- | --- | --- | --- |
| Opaque geometry (shape is the triangles) | full, including hierarchical Z | MSAA edges at geometry resolution | cheapest per fragment; more triangles | GoT blades; our stems and pods |
| Alpha test (`discard`) | test early, write late; hierarchical Z often disabled; masked-out pixels still cost nearly full price (Epic) | aliased, crawls without TAA | our shell | |
| Alpha to coverage | MSAA required; levels = samples + 1 (4x: 5 levels, 2x: 3, 8x: 9; Wikipedia summary of Golus, SNIPPET); depth write after the shader on some GPUs (vendor forums, SNIPPET) | smooth when alpha is a real gradient, dithered otherwise; our alpha is a binary step (`01` hole 4) | needs MSAA bandwidth | our florets, trees, cattle |
| Hashed alpha (Wyman and McGuire 2017) | like alpha test | stable only with TAA or many samples | | not for us (no TAA) |
| Alpha blend | none (sorting) | smooth | catastrophic overdraw for grass (Unity forum summary, SNIPPET) | no |

For flowers 3-7 px across, the petal mask does almost nothing visible; an **opaque square** at the same area is a different
silhouette at a pixel scale nobody can read. That converts discard plus A2C into plain opaque, and returns early-Z.
UNVERIFIED for the look; it is experiment 4.

## 8. MSAA sample count for foliage

- A2C quality tracks the sample count (levels = samples + 1). At 2x: three levels (0, 1/2, 1), so thin flowers shimmer more and
  petal edges look half-tone; at 4x: five levels (what we have).
- Cost: MSAA multiplies depth and color samples; compression only helps pixels fully covered by one triangle, and foliage is all edges.
  5120 x 1440 x 4 samples x (8 B HalfFloat color + 4 B depth) is 354 MB per frame touched (COMPUTED), before the resolve.
  UNVERIFIED that this is our bottleneck; the probe is one line (`samples: 2` in `shot.js:13` and `gpu.js:43`).
- three.js gives one `samples` per renderer (`Renderer.js:360`) and per render target; a different count for the plants alone
  needs a second target and a composite, which costs a full-screen pass and resolve of its own. Not a quick option.
- Shipped games here are deferred with TAA (GoT: deferred G-buffer, OPENED-L1); Nanite has no MSAA (OPENED). There is
  little shipped precedent for 4x MSAA on a 5120x1440 dense foliage pass, so no number to borrow. We measure.

## 9. LOD by screen-space size, impostors, clusters, earlier handoff

- **Screen-space rule.** Our rings are distance bands with density by rank and size by widen. By size, ring 1 and ring 2 flowers
  are 4-7 px, larger than ring 0's at 20 m (3.2 px, `01-code-study.md` 4.2). A size-based rule would say: below about 3 px per
  flower stop drawing flowers individually and draw one cluster per raceme or per plant. GoT's equivalent is a minimum width
  and fewer segments; Nanite's is `MaxPixelsPerEdge` (OPENED, Arm: 1 to 3 to 10 gave 21.9, 33.7, 41.1 fps on Mali).
- **Clusters and billboards.** One quad per raceme with the flower pattern in the fragment shader (the far tree impostor idea in
  `docs/research/trees/07-far-impostors.md`, UNVERIFIED there too) trades per-flower geometry for a procedural pattern; a 0.3 m
  cluster of six flowers is below a few pixels past 60 m. Cards were rejected for grass at near and mid range (GoT, overdraw),
  but a far cluster is a different case: it replaces 42 overlapping quads by 7, not a blade by a card.
- **Earlier handoff to the shell.** GoT shipped the texture for far grass and tried the view-dependent shading, finding it expensive:
  our shell has that cost. Moving the handoff in costs plant detail at 45-90 m (the far ring, 14% of G1's triangles and about 27% of
  its estimated fragments, `01-code-study.md` 4.3) and moves work to the shell, whose per-pixel cost is not small either
  (shell discards after shading, `01` 3.3), so fix that first or together.
- **Occlusion at grazing angles.** The canopy is a thin flower layer on top of a dense mass seen almost edge on; below the flowers
  nothing is visible past the field edge. A per-plant rule (draw stems and pods only when the camera looks down steeply, or for
  plants near the canopy's front edge) is the plant version of Hi-Z culling. The photos show solid yellow with no pod layer at full
  bloom (`SYNTHESIS.md` Lead review item 6), so the look cost is small.

## 10. What transfers

| Idea | Ours already? | Verdict |
| --- | --- | --- |
| Per-instance GPU records and indirect draws (GoT) | yes (`canola.js:159-237`) | done |
| Minimum pixel width, fade not alias (GoT, Epic `MaxPixelsPerEdge`) | no: stems sit at 1.2-1.6 px | partial, experiment 5 |
| Front-to-back submission (Persson/Giesen via secondary) | no | experiment 1 |
| Occlusion/Hi-Z culling of hidden geometry (AC Unity, Nanite) | frustum only | experiment 5 (cheap form) |
| Cheap statistical far field (GoT texture, Nanite voxels) | yes (shell) | tune the handoff, experiment 3; fix the shell shading order |
| Visibility buffer / deferred texturing (Horizon FW) | no | skip: shading is small; MSAA lost; WebGPU anecdote is a caution |
| Depth prepass | no | skip for now: doubles vertex work |
| Opaque instead of masked (Epic: avoid masked) | stems/pods yes; florets no | experiment 4 |
| Software rasterization of tiny triangles | no | not available |

## 11. Experiments, ranked

**Built 2026-12-02 (look checked on hopper; savings wait for the 5070 Ti):**
- Experiment 1, tiles front to back:
  - A packed `Uint32` key sort, so the CPU cost sits inside the noise (G1 1.28-1.34 -> 1.29-1.48 ms).
  - Golden diffs: at most 0.11% of pixels change, mean 1 level, all equal-depth ties; gold share identical at nine views.
- The shell discards before it shades: `maskNode` instead of opacity + `alphaTest`. The discard now sits 32 lines into
  `main`, ahead of the color code.
- Experiment 5 tested and dropped: its premise does not hold in our render. Rings 1-2 lost their stems and pods
  below 12 deg over the canopy top at the ring's inner edge, against always drawing them:
  - G1, G2, G4, M1 and W1 changed 5-20% of pixels by ~19 levels, and gold share rose 4-13% (G1 0.069 -> 0.079).
  - The green stems do show between the flowers at grazing views.
  - It would be a look change (a more golden mid field), Matt's call, not a free saving. Bench `hide` measures its cost.
- Step 0 is one command: `node tools/bench-matrix.mjs` (bench `hide` and the `msaa` param).
  - Its `samples 1` row cannot run: WebGPU rejects alpha-to-coverage pipelines without MSAA.
  - Look cost for experiment 2: at `msaa` 2, G1's gold share falls from 0.069 to 0.038, because A2C at 3 coverage
    levels thins the flowers.


Step 0 first, because the evidence does not say where the 5.9 ms goes. It costs about an hour and sets the real expected savings.

**Step 0 (probe, not a fix): an ablation matrix.** On a quiet GPU (this session's bench was 5-10x slow), `fields.bench` at F2, G1
and M1 (full size, 20 frames), each with: baseline; `plants: 0`; `farCanopy: 0`; florets hidden; stems hidden; pods hidden;
mid and far rings hidden; `samples` 2 and 1. Hiding a ring's mesh is `app.world.canola.rings[i].meshes[k].visible = false`
(meshes are `[stems, florets, pods]`, `canola.js:494`); keep `fields.set` for params. Output one table of
ms and delta from baseline per view. The result decides whether experiments 2, 3 and 6 are worth more than 4 and 5.

### 1. Sort the tile list front to back (highest value for effort)

- **Change:** at the end of `pickTiles` (`tiles.js:~79`), sort each ring's list by `dn` (`l.data[o + 2]`), ascending. About
  five lines; a sort of up to a few thousand tiles per frame, well inside the 1.3-2.1 ms CPU budget. Order is preserved by the
  compute pass (`canola.js:225-232` packs in list order).
- **Why:** today the draw order is scan order (`tiles.js:41-79`). F2 looks toward -z, so the scan draws the farthest tiles first
  and each nearer fragment passes the depth test and is shaded and written. G1 looks along +x, where the scan is already front to
  back. M1 is mixed. The cost order F2 > M1 > F1 > G1 matches this, which is suggestive, not proof.
- **Expected saving:** bounded by the shading we can skip plus the ROP and bandwidth of discarded depth passes: F2 0.3-1.5 ms
  (the shading probe says the ALU share is 0.8), M1 0.1-0.5, G1 about 0. Only the stems (opaque) are certain to early-reject;
  the florets depend on how this GPU treats A2C (UNVERIFIED, section 1). Fragment-per-pixel shading drops from "all of them" toward ln(n).
- **Risk to the look:** none by design. Shots change only where depth ties flip (flower quads at equal depth); the goldens move once.
- **Measure:** `fields.bench` at F2, M1, G1 before and after; `fields.diff` of a golden shot to see the tie flips; and the Step 0
  stems-hidden number to see how much of F2 the stems carry.

### 2. MSAA 4x to 2x, as a global probe

- **Change:** `samples: 2` in `shot.js:13` (the bench and shots target) and in the renderer (`gpu.js:43`, `samples: 2` replaces
  `antialias: true`). One line each, global (every material), probe only.
- **Why:** thin geometry makes nearly every canola pixel an edge pixel, which defeats MSAA compression (section 8). If the
  frame is sample bandwidth bound this is the single biggest lever and tells us whether any per-ring trick is worth the code.
- **Expected saving:** UNVERIFIED, 0.5-1.5 ms at F2 and M1 (if bandwidth bound); about 0 if not. The step 0 `samples` row measures it.
- **Risk to the look:** A2C drops from 5 to 3 coverage levels, so flowers shimmer and soften more; sky, cloud and car edges lose
  smoothness. Matt's call after seeing it; if it wins big we look at keeping 4x only where it matters.
- **Measure:** bench at F2, G1, M1; `fields.shot` of G1 at 2560x720 both ways; Matt looks at flower shimmer in motion.

### 3. Move the handoff in (parameters only, no code)

- **Change:** `fields.bench` with `set` for `lodR2` 90 -> 60, `canopyInner` 0.55 -> 0.8 (shell from about 48 m, past the end of
  ring 1 at 45 m); then `lodR1` 45 -> 36. The sliders exist (`state.js:215-219`).
- **Expected saving:** far ring plants scale with (R2^2 - R1^2): 90 -> 60 leaves 26% of the plants (9,292 -> about 2,400 at G1,
  -1.0 M triangles of 9.4 M, about -27% of the estimated fragments, COMPUTED). G1 and M1 about 0.3-0.8 ms; F2 none (patch layout).
- **Risk to the look:** the seam between plants and shell becomes more visible: the shell has to carry the gold share and the
  texture from 48 m. Measure the gold share, the sheen and the diff with `fields.metrics` and `fields.diff` at G1, G2 and M1.
  Matt decides what he can see.
- **Measure:** bench and gold share at G1, G2, M1 for each setting; one shot pair at 5120x1440 to flip between.

### 4. Opaque florets past ring 0 (no alpha test, no A2C)

- **Change:** a second floret material for rings 1 and 2 (`canola.js:389-454`): no `opacityNode`, no `alphaTest`, no A2C; scale
  the quad by the mean mask (`sqrt(0.55)`, about 0.74) so area, and the gold share, hold. Keep the petal mask in ring 0, where a
  flower is 6-10 px.
- **Why:** removes the discard and the A2C coverage write from two thirds of the florets (mid and far rings are 19 k of 24 k
  plants at G1) and restores early-Z for them, which also makes experiment 1 pay off on florets (Epic: masked-out pixels cost nearly
  as much as drawn ones; Qualcomm: MSAA plus alpha test loses early rejection, SNIPPET).
- **Expected saving:** 0.3-1.0 ms at G1 and M1 (UNVERIFIED: depends on step 0's florets row and how the GPU treats A2C). F2 none.
- **Risk to the look:** ring 1 flowers at 3.6-5.4 px and ring 2 at 4.9-7 px become squares instead of petal discs; at this size
  the silhouette is below what a person reads, but the cluster loses its petal-gap texture and the A2C edge softness. Check
  at G1 and M1 in motion.
- **Measure:** bench at G1, M1; diff of a G1 shot; the gold-share metric unchanged within noise.

### 5. Stems and pods only where they can be seen

- **Change:** per frame on the CPU, set `visible` on each ring's stem and pod meshes from the camera's elevation over the ring: for
  ring 1 (and ring 2's stems), draw stems and pods only when `atan((camY - canopyTop) / ringMidDistance)` exceeds a threshold such
  as 12 degrees (G3 and aerial views keep them, G1 and M1 at 2.2 m lose them). Optionally raise the minimum stem width
  to 2 px with the extra width faded in alpha-free (width only) so they stop being 1.2 px hairlines.
- **Why:** at 0.25 m above the canopy top a ray crosses 24 m of flower layer before it sees anything below (`01` 4.2); a plant's body
  is hidden behind nearer plants' flowers. Stems and pods are 40% of the near and mid triangles (224 of 560) and about 35% of the
  estimated fragment invocations.
- **Expected saving:** G1 about -2.1 M triangles (of 9.4 M) and roughly a third of the mid ring's fragment work: 0.3-0.7 ms. M1 a similar amount.
  F2 almost none for a per-ring switch, but a per-plant "not at the field edge" rule in the record pass would help F2 (the front
  wall needs stems, the interior does not); that is more code and a second compaction.
- **Risk to the look:** the field's front edge in ring 1 (lateral parts of G1) loses its stem wall: it shows the shell or ground
  color under the flowers. Photos show solid yellow tops at full bloom, so the risk is small at grazing angles; top-down views
  keep the geometry by the elevation rule.
- **Measure:** bench at G1, M1, G3; shot diffs at G1 and M1; look at the field edge.

### 6. Rebuild the far ring as flower-only cluster quads

- **Change:** `RINGS[2]` (`canola.js:42`): no stems; 1-2 quads per raceme (about 0.3 m) with the flower-dome pattern computed in the
  fragment shader instead of 6 overlapping 0.163 m quads. Plant cost goes from 140 triangles to about 11-22.
- **Why:** the far ring is 14% of G1's triangles for under 1% of its covered pixels, and its six flowers per axis stack 2.6x inside
  one cluster (`01` 2). It is also the ring the shell can carry best.
- **Expected saving:** G1 and M1 about 0.3-0.8 ms (the ring's share of the estimated fragments is about 27%); 0 at F2.
  Overlaps experiment 3 (moving the handoff in also removes plants): do 3 first, decide whether 6 is still worth it.
- **Risk to the look:** the far field's grain changes; it needs a new pattern that matches ring 1 at the seam and the gold-by-angle
  behavior. The most code of the six.
- **Measure:** bench at G1, M1; gold share and sheen at G1, G2; seam shots at 45-60 m.

### Also worth doing, off the ranked list

- **Shell `maskNode` (one line, byte-identical shots).** Move the hole, road, bluff, slough and yard test from `opacityNode` to
  `maskNode` (`canopy.js:245-251`; three discards before the color, `NodeMaterial.js:825-829`). Affects G1, M1 and aerial views,
  where the shell passes the depth test in the gaps between flowers (flower coverage looking down is 35%,
  `canopyCovDown`); no effect at F1/F2 (no shell). The Step 0 `farCanopy: 0` row bounds the possible saving.
- **Dedupe axes.** Bucket plants by their branch count (`canola.js:276`) so each draw covers only live axes (21% of triangles
  are degenerate), or write the axis control points once per plant in the record pass (the floret vertex shader recomputes each axis
  for 672 vertices, `:399`). Reduces the vertex side of the 2.0 ms floor. Larger change; only if Step 0 shows the floor is the problem.
- **Analytic petal alpha** for A2C (`01` hole 4): a look improvement at 4x, not a saving.

### What we recommend not doing

A visibility buffer, a depth prepass, and a software rasterizer. The evidence in sections 1, 3 and 6 says they pay off when
shading is the cost; our probe says shading is 0.8 ms at F2 and 0.2 at G1. Revisit only if step 0 contradicts that.
