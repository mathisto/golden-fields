# Trees: papers on generation and real-time rendering

Lane 2 of 6. Researched 2026-12-02.

Method note. We opened each source this session with WebFetch or WebSearch. Several PDFs (Weber and Penn, Palubicki, Pirk, Habel, Eloy's full text via the PDF) exceeded the fetch size limit or came back as compressed binary, so for those we used the publisher or project landing page and the search snippet. Every claim below carries a status. VERIFIED means we read the claim in a page we opened. ABSTRACT means only the abstract or landing page was readable. SNIPPET means only a search-result summary, which we did not open. UNVERIFIED means memory with no source this session. Numbers come only from VERIFIED sources.

## 1. Top findings

1. **Leonardo's rule gives a seeded, per-branch radius rule with a checkable exponent.** Eloy's model has a mother branch of diameter d split into daughters so that d^D = sum(d_i^D), with D = 2 in Leonardo's version. Field data cited suggest 1.8 < D < 2.3. The model yields 1.93 < D < 2.21 for infinite branching, and it reproduces the rule when the probability of wind fracture is constant per rank. Source: https://ar5iv.labs.arxiv.org/html/1105.2591 (VERIFIED). Transfers: the vertex shader can derive each child radius from the parent radius with one power-sum, no stored mesh. Use D as a per-species knob (aspen can sit near the lower end; check this, see open questions).

2. **Eloy's wind-load model is cheap enough to bake into a seed.** Leaf drag and branch drag coefficients are both 1. Wind direction changes in 45 degree steps. Bending and shear stresses are compared with sigma_bend/sigma_shear = 5, and the simulated tree has K = 10 branch ranks. Source: https://ar5iv.labs.arxiv.org/html/1105.2591 (VERIFIED). Transfers: a per-branch "stress ratio" can be computed on the CPU at seed time and stored as a per-branch attribute, which the GPU reads for sway amplitude and for radius choice.

3. **Pipe model and elastic similarity are contested, so keep radius rules as parameters.** Eloy argues the pipe model (identical vessels) is weak because sapwood can be about 5 percent of a mature branch cross-section, and that elastic similarity is artificial. Source: https://ar5iv.labs.arxiv.org/html/1105.2591 (VERIFIED). Shinozaki's 1964 pipe model says sapwood area tracks the leaf area above it. Sources: https://pmc.ncbi.nlm.nih.gov/articles/PMC9652016 (SNIPPET, review) and https://www.jstage.jst.go.jp/article/seitai/14/3/14_KJ00001775191/_article (SNIPPET, 1964 paper record). Transfers: a pipe-like rule (radius from leaf count above) is a good default for crown mass; Leonardo's exponent is the wind-facing variant.

4. **Space colonization gives crown shape from two controls, but it is a poor fit for per-vertex GPU build.** Runions, Lane and Prusinkiewicz (2007) grow branches toward attraction points, with competition for space. Shape is controlled by attraction point density and influence radius. Source: https://algorithmicbotany.org/papers/colonization.egwnp2007.html (ABSTRACT). Transfers: run the colonization offline at seed time to produce a skeleton, then store it as a compact array. Do not run it per frame. Aspen bluffs (clonal clumps) and shelterbelts (rows) can use simpler, seeded skeletons.

5. **Self-organizing models (Palubicki 2009) add light-driven pruning, but parameters are not in the abstract.** Buds and branches compete for light or space, and internal signals steer growth. Source: https://www.algorithmicbotany.org/papers/selforg.sig2009.html (ABSTRACT). Transfers: the paper is for an offline skeleton, the same as item 4. Read the full PDF before adopting numeric defaults.

6. **Inverse modeling (Stava 2014) lets us fit our parameters to photographs of real aspen.** The method fits a parametric generator to a polygonal tree using MCMC. Inputs included interactive models, scans and developmental models. Source: https://graphics.uni-konstanz.de/publikationen/Stava2014InverseProceduralModelling/index.html (ABSTRACT). Transfers: a fitting step for the aspen and shelterbelt parameter set from a handful of reference trees, run offline and checked into the repo as constants.

7. **Far aspen clumps need impostors or billboard clouds, not geometry.** Decoret et al. (2003) approximate a model with planes carrying texture and transparency maps, chosen greedily from a density function under a geometric error threshold. Source: https://graphics.cs.yale.edu/publications/billboard-clouds-extreme-model-simplification (ABSTRACT). Behrendt et al. (2005) use dynamically changing billboard sets per plant, with spherical harmonics lighting, and shell textures for the background landscape, which they say is cheaper than billboards for the far field. Source: https://graphics.uni-konstanz.de/publikationen/Behrendt2005Realisticrealtime/index.html (ABSTRACT). Transfers: a clump at 100 m to 5 km can become one textured quad set (billboard cloud) generated from the seed, so the far aspen bluffs cost one draw each.

8. **Forest LOD with per-tree switching and merged low-detail leaves saves about 63 percent of vertices.** A recent open-source forest tool (2022, arXiv 2208.01471) uses a quadtree, two-edge cross-sections and merged leaves at low detail, with an average vertex cut of 63 percent. Its tree generator is parametric, stochastic L-systems with tropism. Its reference frame times were 62.7 ms (low quality) and 214.9 ms (high quality) on a GTX 1050 Ti, so it is far from our 120 fps target, but the LOD rules transfer. Source: https://ar5iv.labs.arxiv.org/html/2208.01471 (VERIFIED). Transfers: the quadtree and merged-leaf LOD map onto our compute culling pass, where each cell chooses a level and emits an indirect draw.

9. **Leaf translucency is a shading cost worth paying only on near foliage.** Habel, Kusternig and Wimmer (2007) present a physically based real-time translucency model for leaves, rendered with the lit back side. Source for the title and authorship: https://www.cg.tuwien.ac.at/research/publications/2007/Habel_2007_RTT (SNIPPET). Transfers: a cheap two-sided, wrap-lit term for aspen leaves within a few meters. The far field uses a flat average.

10. **Bruneton and Neyret (2012) split the forest into near trees and a shader-mapped far field.** They combine z-fields and shader maps with a smooth transition, so trees are drawn individually near and the terrain shader handles the subpixel result far away. Source: https://diglib.eg.org/handle/10.1111/v31i2pp373-382 (SNIPPET, record only; the artis PDF failed to fetch). Transfers: the same split can be our "near geometry, far texture" boundary between the GPU tree pass and a terrain or horizon shader. Mark this as needing the full paper.

11. **Volumetric textures (Neyret 1998) can stand in for foliage mass at distance.** Repeated texels define the volume near a surface and are prefiltered like mip-maps, so one ray per pixel gives low aliasing. Source: https://evasion.inrialpes.fr/Publications/1998/Ney98 (SNIPPET). Transfers: a canopy density field sampled from the shared fields, which keeps the "fields, not agents" rule.

12. **Weber and Penn (1995) remain the classic parameter reference for procedural trees.** The abstract (SNIPPET) says the paper also reduces tree geometry at long range so large forests can be drawn. The far-field method itself is not verified here. Sources: https://history.siggraph.org/?p=118727 (SNIPPET) and https://graphics.stanford.edu/courses/cs348c-95-fall/reader/creation/ (SNIPPET, reader). The full PDF at https://courses.cs.duke.edu/fall02/cps124/resources/p119-weber.pdf returned compressed binary, so its parameter list is UNVERIFIED here. Transfers: use the structure of the Weber and Penn parameter set (levels, split, angle, taper, length per level) as our schema, then fit it.

## 2. Per source

### 2.1 Weber and Penn, 1995, "Creation and Rendering of Realistic Trees"
- Authors: Jason Weber and Joseph Penn. SIGGRAPH 1995, pp. 119-128.
- URL: https://courses.cs.duke.edu/fall02/cps124/resources/p119-weber.pdf (PDF, not readable through our fetch). Also https://history.siggraph.org/?p=118727 (SNIPPET).
- Method (UNVERIFIED from memory of the paper): a tree is a hierarchy of levels; each level has parameters for branch count, split, angle to parent, taper, length and curvature; leaves are placed as cards. Long-range trees are reduced to simpler geometry.
- Parameters and numbers: not verified.
- Transfers: the hierarchical level schema is the right shape for a seed-derived, vertex-built tree. We build each branch from (level, index, seed) with the same per-level parameters. Taper and length rules become vertex-shader functions.

### 2.2 Prusinkiewicz and Lindenmayer, "The Algorithmic Beauty of Plants" (1990)
- Authors: Przemyslaw Prusinkiewicz and Aristid Lindenmayer. Springer.
- URL of chapter 2 (listed, not opened): https://algorithmicbotany.org/papers/abop/abop-ch2.pdf (SNIPPET).
- Method (SNIPPET, from the chapter 2 search summary): Honda's 1971 branching model uses straight segments, ignores girth, and splits each mother segment into two; one branch angle at zero gives a monopodial trunk.
- Transfers: an L-system is a good seed-time language for the aspen clump skeleton. Use the monopodial variant for the aspen stem, which is a single straight trunk with lateral branches.

### 2.3 Honda, 1971 (branching model); Honda 1982 perpendicular-plane follow-up
- Source: https://harvardforest1.fas.harvard.edu/publications/pdfs/Honda_AnnalsBotany_1982.pdf (SNIPPET; the 1982 paper contrasts a perpendicular-plane bifurcation with a horizontal-plane model from 1971).
- Method (SNIPPET): a few branching parameters generate three-dimensional branching patterns.
- Divergence values cited in a 2019 plant paper: 90 degrees and 45 degrees for opposite branching; 137.5 degrees for alternate phyllotaxis. Source: https://link.springer.com/article/10.1007/s10265-019-01107-9 (SNIPPET). The 137.5-degree divergence is the golden angle, but the snippet does not say so.
- Transfers: alternate phyllotaxis at 137.5 degrees is a cheap, deterministic leaf and bud placement in a vertex shader (angle = index * 2.39996 rad). Aspen leaves are alternate, so this is the right default. Honda's 90/45 is the opposite-branch case for shelterbelt poplars, if needed.

### 2.4 Runions, Lane and Prusinkiewicz, 2007, "Modeling Trees with a Space Colonization Algorithm"
- Authors: Adam Runions, Brendan Lane, Przemyslaw Prusinkiewicz. Eurographics Workshop on Natural Phenomena 2007, pp. 63-70. DOI 10.2312/NPH/NPH07/063-070.
- URL: https://algorithmicbotany.org/papers/colonization.egwnp2007.html (ABSTRACT).
- Method: attraction points fill the crown volume; branches grow toward nearby points within an influence radius; points are removed when reached. Competition for space, not a recursive rule, sets the form.
- Parameters: attraction point density and radius of influence. Numeric defaults not verified.
- Transfers: offline only. Store the result as a skeleton array of segments with parent index and radius. The GPU then builds the tubes and leaves from the array. This keeps the hot path deterministic and seed-driven.

### 2.5 Palubicki et al., 2009, "Self-organizing tree models for image synthesis"
- Authors: Wojciech Palubicki, Kipp Horel, Steven Longay, Adam Runions, Brendan Lane, Radomir Mech, Przemyslaw Prusinkiewicz. ACM TOG 28(3), article 58, SIGGRAPH 2009. DOI 10.1145/1531326.1531364.
- URL: https://www.algorithmicbotany.org/papers/selforg.sig2009.html (ABSTRACT). PDF at https://www.algorithmicbotany.org/papers/selforg.sig2009.small.pdf (not opened).
- Method: buds and shoots compete for light; internal hormone-like signals (apical dominance) set which buds grow; interactive pruning and bending.
- Parameters: not verified. The fetch returned the abstract only.
- Transfers: apical dominance is a good rule for aspen's single-leader form. Use it offline at seed time, with the output stored as a skeleton. Read the full PDF before fixing numbers.

### 2.6 Stava et al., 2014, "Inverse Procedural Modeling of Trees"
- Authors: Ondrej Stava, Soren Pirk, Julian Kratt, Baoquan Chen, Radomir Mech, Oliver Deussen, Bedrich Benes. Computer Graphics Forum 33(6), pp. 118-131. DOI 10.1111/cgf.12282.
- URL: https://graphics.uni-konstanz.de/publikationen/Stava2014InverseProceduralModelling/index.html (ABSTRACT). Also https://diglib.eg.org/items/4c6abd53-959e-4336-af65-3eb719b9c1c3 (record).
- Method: a new parametric tree model, fitted to a polygonal input with Markov chain Monte Carlo.
- Parameters and timings: not in the abstract.
- Transfers: an offline fitting step that turns a few reference photographs or meshes into a parameter set for our seed generator. The output is constants in code, which keeps the world deterministic.

### 2.7 Pirk et al., 2012, "Plastic Trees: Interactive Self-Adapting Botanical Tree Models"
- Authors: Soren Pirk, Ondrej Stava, Julian Kratt, Michel Abdul Said, Bernd Neubert, Radomir Mech, Bedrich Benes, Oliver Deussen. ACM TOG 31(4), SIGGRAPH 2012.
- URL: https://storage.googleapis.com/pirk.io/projects/plastic_trees/index.html (ABSTRACT). Record: https://cs.purdue.edu/cgvlab/www/publications/Pirk12ToG (SNIPPET).
- Method: skeleton-based trees adapt to light distribution and nearby obstacles through biologically motivated transformations, applied only where needed.
- Parameters and timings: not in the abstract. The authors say the method is faster than open L-systems or space colonization.
- Transfers: a post-generation adaptation step (for example, a shelterbelt trimmed by a field edge). Keep it offline or at seed time.

### 2.8 Pirk et al., 2014, "Windy Trees: Computing Stress Response for Developmental Tree Models"
- Authors: Soren Pirk, Ondrej Stava, Julian Kratt, Michel Abdul Said, Bernd Neubert, et al. (as listed on the project page). ACM TOG 33(6), SIGGRAPH Asia 2014.
- URL: https://storage.googleapis.com/pirk.io/projects/windy_trees/index.html (ABSTRACT).
- Method: trees react to fast wind fluctuations and adapt to sustained wind over time; the wind field is simulated with SPH on the GPU; the model covers branch breaking, bud abrasion and drying. Interactive for scenes of up to about 20 trees.
- Numbers: none in the abstract.
- Transfers: a precomputed per-branch stress value (from the seed and a prevailing-wind direction) is the cheap version. Full SPH wind is out of budget. Aspen's trembling leaves suggest a high-frequency term on leaf petioles, which is a shader function of time and a per-leaf phase from the seed.

### 2.9 Eloy, 2011, "Leonardo's Rule, Self-Similarity, and Wind-Induced Stresses in Trees"
- Author: Christophe Eloy. Physical Review Letters 107, 258101 (2011). arXiv 1105.2591.
- URL: https://ar5iv.labs.arxiv.org/html/1105.2591 (VERIFIED, numbers below). PDF: https://arxiv.org/pdf/1105.2591 (binary, not readable).
- Method: a self-similar skeleton with branch diameters set so that each rank has the same fracture probability under wind, with a Weibull model. Simulated over K = 10 ranks; branching angles theta1 = -15 deg and theta2 = 30 deg, gamma = 120 deg, r1 = r2 = 0.75 (deterministic case, D = 2.41); stochastic case with 1000 realizations, angle standard deviation 10 deg, r standard deviation 0.1, D = 2.85.
- Wind: uniform horizontal, speed U about 40 m/s, leaf and branch drag coefficients 1, sigma_bend/sigma_shear = 5, sigma_0,bend = 20 MPa, C_Y = 1e-4.
- Transfers: seed-time radius and branch-count rules, with the numeric defaults as a starting point for our aspen and poplar stems. The 120-degree and 30-degree angles are a model case, not a species fit, so we tune them.

### 2.10 Habel, Kusternig and Wimmer, 2007, leaf translucency (and 2009 thesis)
- URLs: https://www.cg.tuwien.ac.at/research/publications/2007/Habel_2007_RTT (SNIPPET); https://www.cg.tuwien.ac.at/research/publications/2009/Habel_2009_PhD/ (SNIPPET, thesis "Real-time Rendering and Animation of Vegetation"). The search also listed "Physically Guided Animation of Trees" (Eurographics 2009) by Habel and Kusternig, not opened.
- Note: the lead author on the translucency paper is Habel; we did not find a Kopf co-authorship in our search, so treat the earlier author list as wrong.
- Method (SNIPPET): a physically based model for subsurface light on the lit, translucent side of leaves in real time.
- Transfers: a two-sided wrap-light term on aspen leaves near the camera, plus a per-tree tree-animation scheme from the 2009 work. Numbers not verified.

### 2.11 Decoret, Durand, Sillion and Dorsey, 2003, "Billboard Clouds for Extreme Model Simplification"
- URL: https://graphics.cs.yale.edu/publications/billboard-clouds-extreme-model-simplification (ABSTRACT). Also https://core.ac.uk/download/50452664.pdf (returned HTTP 403, not read).
- Method: density function in plane space, greedy selection of nearly tangent planes under a geometric error threshold, textures and transparency maps, no connectivity needed.
- Transfers: the generator for far aspen bluffs. Run offline per seeded clump, store the planes as a small static asset, and draw each as one quad. The error threshold sets the LOD distance.

### 2.12 Behrendt, Colditz, Franzke, Kopf and Deussen, 2005, "Realistic Real-time Rendering of Landscapes Using Billboard Clouds"
- URL: https://graphics.uni-konstanz.de/publikationen/Behrendt2005Realisticrealtime/index.html (ABSTRACT). Journal record: CGF 24(3), pp. 507-516.
- Method: plants are sets of billboards that change dynamically; spherical harmonics for lighting; shell textures for the background landscape.
- Numbers: none on the page.
- Transfers: the spherical harmonic lighting for plants fits our shared light field. The background shell idea is the same logic as our far-field terrain shader.

### 2.13 Bruneton and Neyret, 2012, "Real-time Realistic Rendering and Lighting of Forests"
- Authors: Eric Bruneton, Fabrice Neyret. Computer Graphics Forum 31(2). DOI 10.1111/j.1467-8659.2012.03016.x.
- URLs: https://diglib.eg.org/handle/10.1111/v31i2pp373-382 (SNIPPET). The PDF at https://artis.inrialpes.fr/Publications/2011/BN11a/more_details.pdf failed to fetch (connection refused).
- Method (SNIPPET): z-fields and shader maps with a smooth transition; a light and height field renders near trees individually, while the terrain shader handles subpixel light and shadow.
- Transfers: the near/far boundary. Needs the full text before we rely on the numbers.

### 2.14 Neyret, 1998, "Modeling, Animating, and Rendering Complex Scenes using Volumetric Textures"
- Author: Fabrice Neyret. IEEE TVCG 4(1), pp. 55-70.
- URL: https://evasion.inrialpes.fr/Publications/1998/Ney98 (SNIPPET). Interactive version: Meyer and Neyret 1998 (SNIPPET).
- Method (SNIPPET): texels define a volume near a surface; prefiltered like mip-maps; one ray per pixel.
- Transfers: a canopy density field, shared with other systems, that the GPU samples for far foliage.

### 2.15 Shinozaki et al., 1964, pipe model (and review)
- Source: https://www.jstage.jst.go.jp/article/seitai/14/3/14_KJ00001775191/_article (SNIPPET record). Review: https://pmc.ncbi.nlm.nih.gov/articles/PMC9652016 (SNIPPET, Lehnebach et al. 2018 summary).
- Finding (SNIPPET): sapwood area at a height scales with leaf area above it; the square of crown-base diameter scales with leaf amount. Heartwood is ignored in the basic form.
- Transfers: a default trunk-to-crown radius rule. Use together with Eloy's exponent as the species knob.

## 3. Open questions

1. What are Weber and Penn's actual per-level parameter names and ranges? Their PDF did not open. Next step: find a text copy (course reader pages at graphics.stanford.edu, or a library mirror).
2. What is the Leonardo exponent for Populus tremuloides? The 1.8 to 2.3 range is across species. We need an aspen-specific value, or accept a fitted value from Stava's method.
3. Does Palubicki 2009 have numeric defaults for light sensitivity and pruning that we can reuse? Read the full PDF.
4. Does Bruneton and Neyret 2012 report frame times or memory for a far-field tree proxy at 5120x1440? Its PDF did not open.
5. For the GPU build, is a seed-time skeleton array (offline colonization) fast enough to regenerate per session? We need a measured load-time figure.
6. Should aspen clumps share one stem skeleton with per-stem jitter (clonal look), or be individual trees? Biology suggests clonal, which argues for one seed per clump.
7. What is the cheapest billboard-cloud generation we can run at seed time, and how many quads per clump keep the 120 fps target? Decoret's error threshold needs a measurement.
8. Eloy's wind model assumes uniform wind at 40 m/s. Prairie winds differ. Do we use a field sampled from the shared wind field, which keeps the "fields, not agents" rule?
9. Honda's 137.5-degree phyllotaxis is the golden angle. Is aspen alternate at that angle, or is the spiral closer to 2/5 or 3/8? Check against field photographs before fixing the constant.
10. We have no 2023-2024 forest rendering paper beyond a 2024 bachelor thesis. Next step: search the I3D and Eurographics proceedings for vegetation LOD from 2023 onward.
