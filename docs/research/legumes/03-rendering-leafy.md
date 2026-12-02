# Rendering low, leafy crops and hay near the camera (legumes lane 3)

Scope: peas, lentils, soybeans, alfalfa as near-camera plants, plus windrows and round bales, in our stack (three.js r187 WebGPU + TSL, vertex-built, no assets, deterministic, 5120x1440, about 5 ms frame).

Evidence tags: OPENED = we fetched the page and read it. SNIPPET = seen only in a search snippet or a fetch summary. UNVERIFIED = recalled from general knowledge, no source opened in this session. The web tooling was thin on GDC slide decks (GDC Vault pages are gated, Medium returned 403), so several studio claims stay SNIPPET or UNVERIFIED. Shadertoy code is CC BY-NC-SA: ideas only, none copied.

## 1. Top findings

1. **Cutout foliage plus MSAA needs alpha-to-coverage (A2C), not plain discard.** MSAA only smooths geometry edges; a hard `discard` edge stays aliased. A2C turns fragment alpha into a sample coverage mask, is order independent, and suits dense foliage. With N samples it gives only N+1 alpha levels (4x MSAA = 5 levels), so it quantizes. OPENED: https://en.wikipedia.org/wiki/Alpha_to_coverage ; SNIPPET: https://forums.unrealengine.com/t/msaa-doesnt-affect-edges-of-masked-materials/78818
2. **The WebGPU A2C mask conversion is implementation dependent**, so the same alpha can look different across GPU vendors. SNIPPET: https://github.com/gpuweb/gpuweb/issues/267 . We target one GPU (RTX 5070 Ti), so this is a portability note, not a blocker.
3. **Thin leaves vanish with distance** under alpha test, because mip-averaged alpha drops below the clip threshold. SNIPPET: Unreal forum reports of leaves "almost vanish" at range (https://forums.unrealengine.com/t/is-alpha-to-coverage-in-the-4-16-forward-renderer-looks-like-it-in-dm_chill-foliage/87266). Our case differs: leaves are procedural in the fragment shader, so there are no mips. We control coverage analytically (see 2.3), which removes the problem at the source.
4. **The standard sharpened-alpha trick** (Ben Golus, "Anti-aliased Alpha Test: The Esoteric Alpha To Coverage"): remap alpha with `(a - cutoff) / max(fwidth(a), eps) + 0.5`, then feed that to A2C. Page returned 403, so the formula is UNVERIFIED from this session; it is cited by Wikipedia (OPENED, above) as https://bgolus.medium.com/anti-aliased-alpha-test-the-esoteric-alpha-to-coverage-8b177335ae4f . With an analytic SDF the same idea is simpler: `alpha = saturate(0.5 - sd / fwidth(sd))`.
5. **Ghost of Tsushima draws grass as individual GPU-generated blades**, each with procedural shape and bend, perpendicular-to-camera blades stretched in view space. One secondary source claims about 83,000 blades on screen in about 2.5 ms. SNIPPET (secondary): https://hashnode.com/posts/what-we-can-learn-from-grass-in-ghost-of-tsushima-renders/69e130b2ffbb787634eb9ef4 ; talk page (gated): https://gdcvault.com/play/1027214/contactUs . Lesson for us: blades and leaflets as procedural geometry with view-dependent widening is a proven budget (tens of thousands of elements, low single-digit ms).
6. **Horizon Zero Dawn places all vegetation procedurally on the GPU** (500+ asset types, about 250 per frame while moving) and has a dedicated vegetation GDC talk by Gilbert Saunders (target 30 fps 1080p PS4). SNIPPET: https://www.guerrilla-games.com/media/News/Files/GDC2017_VanMuijden_GPUBasedProceduralPlacementInHorizonZeroDawn.pdf , https://www.gdcvault.com/play/1025530 . Leaf-card details were not retrievable. We already do the equivalent (camera-following grid, seed-hashed placement).
7. **Crossed-quad clumps with many blades baked into one texture** is the classic cheap dense-cover method; distant clumps blend in/out rather than pop, and per-vertex animation keeps a meadow in a handful of draw calls. OPENED: https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-7-rendering-countless-blades-waving-grass (three intersecting quads, back-face culling off, alpha-blended and sorted in that article; we should use A2C or hash instead of sorting).
8. **Shell texturing (fur shells)** stacks concentric copies of a surface, each discarding fragments by height vs. a per-texel random threshold. It suits dense, uniform low canopy (our far "shell at crop height" is already this family). Cost scales linearly with shell count and the main problems are overdraw, visible layer gaps at grazing angles, and the silhouette. OPENED: https://j-2k.github.io/shelltexture ; SNIPPET: https://www.hhoppe.com/fur.pdf (Lengyel et al. 2001), https://developer.download.nvidia.com/SDK/10.5/direct3d/Source/Fur/doc/FurShellsAndFins.pdf . No source gave shell-count LOD numbers; that is on us to measure.
9. **Farming Simulator exposes separate "foliage view distance" and "foliage shadows" knobs** and has a hard limit of 255 crop distance textures, which tells us crops are a dedicated foliage layer with its own LOD distance, not generic props. SNIPPET only: https://www.farming-simulator.com/changelogs/fs22.php , https://steamcommunity.com/app/2300320/discussions/0/4634862623030017454 . Internals (clumps vs cards) not published in anything we found. UNVERIFIED beyond that.
10. **Round bales: 4 ft wide, 4 to 5 ft diameter is the common size**; net wrap needs about 2 spins vs 8 for twine and gives a fine diagonal/crosshatch surface, twine gives widely spaced helical lines. OPENED-level facts from extension snippets: https://spes.vt.edu/content/dam/pubs_ext_vt_edu/442/442-454/BSE-332.pdf (Virginia Tech) and https://ford.ksu.edu/crops-livestock/hay-forages/hay-bales.html . SNIPPET. No source on windrow geometry was found; the windrow numbers in 2.5 are UNVERIFIED and should be checked against Matt's photos.

Not found: Far Cry 5 and RDR2 foliage internals (no technical breakdown surfaced; the RDR2 graphics study at https://imgeself.github.io/posts/2020-06-19-graphics-study-rdr2 was OPENED and says nothing on vegetation except that translucent quads go through a forward pass).

## 2. Per topic

### 2.1 Representation options for a low leafy canopy

| Option | What it is | Pros | Cons | Fit |
|---|---|---|---|---|
| Crossed-quad clump (2-3 quads, star) | Many leaves per card | Few vertices, good from all sides | Visible flat planes up close, overdraw inside the clump | Mid distance (5-30 m) |
| Leaf-cluster card | One quad = one compound leaf (trifoliate, pinnate) | Per-plant variation, real parallax from separate quads | More quads per plant | Near (0-8 m) |
| Single stalk with leaf quads along it | Like our canola/cereal stems | Matches existing code path | Costly for sprawling, tangled crops | Near hero plants only |
| Shell texturing | N offset copies of a patch | Dense uniform look, cheap per shell | Overdraw, silhouette, gaps at grazing | Far-mid; already our far shell |
| Parallax / heightfield ray-march in the shell | Raymarch a leaf-height field per pixel | No extra geometry | Per-pixel cost at 7.4 MP | Possible upgrade for the far shell |
| Individual leaflet geometry | Tens of tris per leaflet | Best silhouette | Too many instances | No |

Legumes are low (peas 0.5-1 m, lentils 0.3-0.5 m, soybeans 0.5-1 m, alfalfa 0.5-0.8 m), planted dense, and from a road-trip eye height (1.5-2 m, looking down at an angle) the viewer sees mostly leaf canopy tops, not stalks. So leaf clusters beat stalk-and-leaf plants: skip the stem as a distinct primitive, put 5-9 leaf-cluster quads on a short random-walk "branch" and let them overlap.

### 2.2 Procedural leaflets in the fragment shader

No texture needed: each leaf quad evaluates a small signed-distance function in quad UV.
- Leaflet = ellipse or rounded egg, `sd = length((uv - c) / radii) - 1`, scaled by `min(radii)` to keep a metric distance for `fwidth`.
- Soybean and alfalfa: trifoliate = 3 leaflets (one terminal, two lateral). Alfalfa leaflets are narrower and toothed at the tip (cheap: clip with a notch term). Pea: 2-3 pairs of oval leaflets plus a tendril (a thin sinusoidal line) and a large stipule. Lentil: 5-8 narrow leaflet pairs on a feathered rachis (fine; this is the hardest to read at distance, so let it degrade to a feather-shaped green blob).
- Alpha = `saturate(0.5 - sd / max(fwidth(sd), 1e-4))`, giving an analytic anti-aliased edge that survives distance without mips (Finding 3/4).
- Midrib and vein: darken a thin band along the leaf axis; per-leaflet tint from `hash(instance, leaflet)`. Underside lighter and more translucent (back-face check via `frontFacing`).
- Cost: a handful of ellipse SDFs per fragment, trivial ALU; the cost is overdraw, not math.

### 2.3 Coverage control at distance (the "thin leaves vanish" problem)

Because the shape is analytic, there are three simple controls:
- Widen leaflet radii with distance so projected area stays roughly constant (the Ghost of Tsushima view-space stretch idea, Finding 5).
- Or keep the SDF as is and let `fwidth(sd)` blur it; as `fwidth` grows the alpha ramps and A2C resolves it as partial coverage, which reads as a soft canopy rather than disappearing.
- Fade the instance to the far shell by distance, with the shell's color/gold response matched to the leaf color (tracks the existing shell-vs-near color-match work).

### 2.4 Transparency strategy: A2C vs alpha test vs hash vs blend

- **Alpha blend + sort:** no. Hundreds of thousands of overlapping quads cannot be sorted per frame and blending kills early-z.
- **Alpha test (discard):** cheap, correct depth, but aliased edges and shimmer under motion.
- **A2C with MSAA:** best edge quality, order independent. Requires an MSAA render target; our three.js WebGPU renderer must be created with `antialias: true` and the material's `alphaToCoverage = true`. SNIPPET risk: post-processing paths bypass the built-in MSAA when rendering to a render target (https://discourse.threejs.org/t/add-post-processing-in-the-context-of-web-gpu-and-use-msaa-anti-aliasing/78274). Check whether our pipeline resolves MSAA correctly. 4x MSAA at 5120x1440 multiplies color+depth bandwidth, which is the real cost (UNVERIFIED, measure).
- **Alpha hash (stochastic) + TAA:** no MSAA needed; relies on temporal accumulation. three.js has an `alphaHash` discussion (SNIPPET: https://discourse.threejs.org/t/alpha-test-vs-alpha-hash/44493). Only worth it if we already run TAA.
- **Recommendation:** A2C if MSAA is already on or affordable; otherwise alpha test with the analytic soft edge plus a dither threshold (`ign(pixel) `-style, cheap interleaved noise) and accept slight shimmer.

### 2.5 Low canopy as a shell (what we already have) and parallax

The far shell at crop height is shell-texturing with one layer. Upgrades, in cost order:
1. Add a fake leaf-height field: the shell samples a procedural leaflet pattern (same SDF code as the near leaves, evaluated in world XZ) so the far shell and near leaves share a look. UNVERIFIED but low risk.
2. Parallax occlusion on that field (4-8 steps) gives depth without geometry. Costs per pixel across the whole screen; measure against the 5 ms frame.
3. Real shells (2-4 layers) only in the transition ring (15-60 m), opaque with discard so depth writes stay on. OPENED guidance: shells suffer overdraw and grazing gaps (https://j-2k.github.io/shelltexture); our low camera angle is exactly the grazing case, so keep layer count low and hide gaps with the leaf-cluster ring in front.

### 2.6 Wind, lighting, and the tangled look

- Wind: one low-frequency scrolling noise sampled at instance origin bends each branch; per-leaf flutter adds a high-frequency sine on the card normal. Sway amplitude small (legumes are stiff compared to grass) so the canopy shimmers rather than waves.
- Lighting: reuse the shared light/grade in docs/STYLE.md. Leaves need a cheap translucency term: `back-lit = saturate(dot(-L, V))` times a leaf-thickness constant, which is the main reason a backlit soybean field glows. Gold-by-angle effect applies to ripe cereal, not green legumes, but ripe/senescing soybean and pea fields turn yellow-brown, so expose a ripeness uniform that shifts the leaf hue.
- Normals: bend card normals toward a global "up" blend (hemisphere normal) so the canopy shades as a mass, not as flat cards. Standard foliage practice, UNVERIFIED as to a specific source.
- Ambient occlusion: darken with height-in-canopy (`ao = mix(0.35, 1.0, heightFrac)`) and with a per-instance random factor. This is the biggest realism win per ALU for dense low crops.

### 2.7 How the studios do it (what we could and could not confirm)

- Ghost of Tsushima: per-blade procedural grass generated on the GPU; talk "Procedural Grass in Ghost of Tsushima" (Eric Wohllaib, GDC 2021). Far LOD method not retrievable. SNIPPET.
- Horizon Zero Dawn: GPU procedural placement; vegetation art/tech talk by Gilbert Saunders (GDC 2018). Details gated. SNIPPET.
- Farming Simulator: separate foliage view distance setting and crop layer limits; internals unpublished in what we found. SNIPPET.
- Far Cry 5, RDR2: no technical source found. UNVERIFIED; do not rely on anything about them.

### 2.8 Hay: windrows and round bales

**Round bale (procedural):**
- Geometry: a capped cylinder, axis horizontal, radius about 0.6-0.75 m (4-5 ft diameter), width about 1.2 m (4 ft) (SNIPPET/OPENED-level extension numbers above). 16-24 radial segments is plenty; cap faces are slightly dished (push the center cap vertices in by 3-5 cm). Rounded edge: bevel ring of 1 extra segment at each end.
- Surface: no texture. Fragment shader in cylinder (angle, axial) coordinates:
  - Hay body: spiral. A rolled bale shows a spiral on the end caps (`r` vs `angle + k*r`), and on the barrel the hay runs in a circumferential direction, so use anisotropic noise stretched along the axis ... for the barrel a fine stripe pattern in the circumferential direction (`noise(axial * 40, angle * 3)`) reads as compressed rolled hay.
  - Net wrap: a diagonal diamond grid, `uv = (axial, angle*R)`, `grid = abs(fract(uv.x*f + uv.y*f) - 0.5)` combined with the opposite diagonal, rendered as thin lighter lines (white/yellowish plastic net). Net covers the barrel and wraps over onto the cap edge by a few cm; caps stay bare hay.
  - Twine: 4-8 helical lines at constant pitch around the barrel (`fract(axial / pitch + noise) < w`), dark-brown or orange-y sisal. Twine spins 8 times vs net 2 (SNIPPET: Virginia Tech, K-State), so net-wrapped bales look uniformly crosshatched while twine bales show visible bare hay between lines.
  - Plastic-wrapped (white, silage/baleage): a smooth, slightly glossy white or pale green barrel with overlapping stripes (layered film seams as a helix) and a nearly black-green variant. Different material, same geometry. Not likely in prairie dry-hay photos; confirm against reference/README.md.
- Instancing: one InstancedMesh for all bales; per-instance random seed gives color (dry gold to bleached), net/twine choice, slight tilt and sink into the stubble (1-3 cm), and rotation about the vertical axis. Bales sit on ground-aligned positions in rough rows along the field edge or on stubble. A few hundred bales visible is nothing at 24x16 segments (about 800 tris each).
- Shadow and contact: a dark contact patch under each bale (cheap projected blob) beats real shadow cost for far bales.

**Windrow:**
- Geometry: a long, low half-cylinder or flat-topped ridge, about 1-1.5 m wide, 0.2-0.4 m high (UNVERIFIED; check reference photos), laid as a ribbon along a path through the field. Sweep a 5-7 point cross-section along the row polyline in the vertex stage (we already build roads and rows from polylines).
- Surface: noisy, fine stalk texture oriented along the row, gold (cut hay dries to pale gold) against green or stubble. Edge fade into the ground with a soft alpha or vertex-color falloff so there is no hard seam.
- Stubble context: cut field = short pale stubble shell with strong row lines from the swather; the windrow is the only elevated feature.
- Variation: gaps where the rake lifted, slight width wobble `w = w0 * (1 + 0.15*noise(s))`, and occasional loose-hay tufts (4-6 instanced thin quads).
- Cost: a ribbon of 6 segments x 50-100 points per row is negligible; the far field just needs a darker/lighter stripe pattern in the shell shader.

## 3. Recipe

Goal: near-camera legumes that read as a dense, tangled, leafy canopy, cheaply, with a smooth hand-off to the existing far shell.

**Geometry per instance (one instance = one plant tuft, not one leaf)**
- Plant tuft = 6-8 leaf-cluster quads (each quad is a compound leaf with 3-9 leaflets drawn by SDF in the fragment shader) around a short central axis, plus a flat stipule/stem quad at 0 height. Soybean/alfalfa: 3-leaflet clusters, 6 quads. Pea/lentil: pinnate clusters, 5-8 quads, bigger quads.
- Vertices: 4 per quad, so 24-32 vertices and 12-16 triangles per tuft. Quad orientation: random yaw, pitch from -10 to 50 degrees up, small roll; length tapered so lower leaves are bigger and nearly horizontal, upper leaves smaller and more upright.
- Vertex-built means: generate the quad corners in the vertex stage from `instanceIndex` + seed hash, no vertex buffer needed beyond quad corner ids.

**Density and area (camera-following grid, as for cereal)**
- Real field density is 20-60 plants/m2 for lentils and peas, 20-40 for soybeans (UNVERIFIED); we do not need real density, we need canopy cover. Target 8-12 tufts per m2 near, each tuft covering about 0.1 m2 of canopy. 0-8 m radius: 12 tufts/m2 on a hex-jittered grid = about 2,400 tufts. 8-25 m: 6 tufts/m2 = about 9,500 tufts (annulus area about 1,600 m2... recompute at build: pi*(25^2-8^2) = about 1,760 m2, x6 = about 10,500). 25-45 m: 2 tufts/m2 with larger quads = about 8,800. Total about 20k tufts, 240k-320k quads at most, roughly 500k triangles. Instanced at this scale is comfortably inside budget on a 5070 Ti; the cost that matters is fragment overdraw.
- Row structure: legumes are drilled in rows (about 15-30 cm apart); jitter along rows so row lines remain visible at 100 m in the far shell and as subtle rows near.

**Distance thinning**
- Hash-based stochastic thinning, deterministic per cell: keep a tuft if `hash(cell) < densityAtDistance(d)`, and scale quads up by `1/sqrt(keepProb)` so canopy area is conserved (same trick used for stylized foliage LOD; UNVERIFIED as a cited source, standard practice).
- Quad count per tuft drops with distance: 8 near, 4 mid, 2 far. Merge by drawing only the first K quads (index test in the vertex stage; extra quads collapse to degenerate).
- Cull beyond about 45 m, cross-fade to the shell over 35-55 m by dithered fade (screen-door by `ign`), not alpha, so depth writes stay on.
- Frustum cull per chunk on the GPU or per grid chunk on the CPU; the 32:9 view is wide, so culling matters (only a fraction of a 360-degree grid is visible).

**Shading**
- Fragment: leaflet SDF to alpha (2.2), A2C or dither threshold (2.4), base color from a shared palette (docs/STYLE.md) with per-tuft hue jitter, vein/midrib darken, underside lighter, AO by height-in-canopy, translucency term backlit, fixed wind bend in the vertex stage. All variation is hash-derived, so determinism is preserved.
- Far shell must sample the same leaf-pattern function and the same palette so the transition does not shift color; fade matches on `ripeness` uniform.
- Hay: bale material per 2.8; windrow ribbon with noise stalk lines; both use the same ground-blend color so they do not float.

**Cost estimate (UNVERIFIED, to be measured, treat as a budget)**
- Vertex: 20k tufts x 8 quads x 4 verts = 640k vertex invocations per frame worst case. Negligible (sub-0.3 ms).
- Fragment: the whole bottom half of a 5120x1440 frame is canopy, about 3.7 MP of covered pixels. Overdraw through the leaf layers is about 3-5x near, falling to about 1-2x mid. Estimate 15-25 MP shaded fragments x about 40 ALU (SDF) = well under 1 ms of raw ALU on a 5070 Ti, but the bandwidth and MSAA resolve are the risk: 4x MSAA at 5120x1440 is about 60 MB of color+depth traffic per pass. Expect 0.8-2 ms total for legumes. That fits the "frame now about 5 ms" budget for 120 fps (8.3 ms) with the near leaf ring on; the Ghost of Tsushima figure (about 83k blades in about 2.5 ms, SNIPPET, console hardware) is a loose upper-bound sanity check, not a target.
- Hay bales and windrows: under 0.2 ms.
- Fallback ladder if over budget: (1) drop MSAA/A2C for dithered alpha test, (2) halve near-ring radius, (3) quads 8 to 5, (4) swap near ring tufts for the far shell with parallax.

**Build order (fastest loop first)**
1. One tuft on a debug plane, SDF pea leaf, alpha-test; look at it in the browser pane.
2. Grid instancing with seed hash; measure frame time and screenshot (bridge numbers).
3. Add AO/translucency/wind; match the shell color.
4. Distance thinning and dithered cross-fade.
5. A2C toggle through the harness; compare shots and frame time.
6. Bales, then windrow ribbon, then stubble shell.

## 4. Open questions

1. Is our renderer MSAA-resolved, and what does 4x MSAA cost at 5120x1440 in the current pipeline? (Gate for A2C. Needs a measurement, not more research.)
2. Does r187 WebGPU with TSL expose `alphaToCoverage` on NodeMaterial and keep it through our post path? Check three.js `Material.alphaToCoverage` docs and test.
3. Do we run TAA? If yes, alpha hash is a better fit than A2C.
4. How much overdraw does the near ring actually generate at eye height 1.5-2 m? Capture with a debug overdraw view before tuning counts.
5. Real legume geometry numbers (plant heights, row spacing, windrow width and height, bale placement) are UNVERIFIED; Matt's reference photos (reference/README.md) should override anything in this note.
6. Is a parallax/raymarched far shell better than 2-4 real shells in the transition ring? Needs an A/B at the grazing angles our camera uses.
7. Do we want plastic-wrapped bales (baleage) in the prairie palette, or only net-wrapped and twine bales?
8. Gaps in this lane: no verified Far Cry 5, RDR2, or Farming Simulator internals, and no cost numbers from Horizon or Tsushima beyond the secondary 83k/2.5 ms claim. If they matter, the next step is opening the gated GDC slide decks by hand (Wohllaib 2021, Saunders 2018).
