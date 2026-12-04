# Sky and clouds, lane 5: modeling gaps (procedural cloudscapes, convective simulation, neural lighting, storm graphics)

Researched 2026-12-04. Fills gaps left by `02-volumetric-clouds.md`, `03-implementations.md` and `../storms/02-rendering-storms.md`.

## TL;DR

- **None of the six requested works changes our renderer.** Our analytic, deterministic, closed-form-in-time design is already
  the cheap end of every trade-off they explore. What they give us is cheap physical *parameters* and a few measured
  numbers, not new machinery.
- **Best find for storms: Stormscapes (Hädrich 2020) and its follow-ups.** The anvil is the product of a temperature
  inversion plus the storm-relative upper wind: under 70 km/h a rain-heavy supercell, 70-110 km/h a classic one, over
  110 km/h the anvil is cut off (low-precipitation). Three closed-form scalars (inversion height, upper wind, age) can give
  us storm "species" and life stages for free. Mammatus is tied to the late, subsiding, precipitating anvil
  (Weatherscapes 2021).
- **Best find for cumulus: Nubis slides, now read in full (they were abstract-only).** The envelope model's ray march fell
  from 4.2 ms to 1.3 ms with distance plus cone-step mapping on a 2D map, and the voxel version cached summed light density
  (0.1-0.2 ms every 8 frames, 40% off the render). Our extinction volume and resumable refresh already mirror the second.
- **Neural cloud lighting (Deep Scattering 2017 -> MRPNN 2023 -> 2026 preprints): nothing for us now.** Even the fastest
  (about 50 k parameters, 5.2 ms at 1024x1024) is static-asset, training-heavy, and does not fit a 2 ms budget at 5120x1440.
- **Two honest gaps.** Several papers were read only by abstract or search snippet (flagged per section), and I found no
  graphics paper that models overshooting tops, fall streaks or the above-anvil cirrus plume specifically.

Tags: READ = I opened the PDF text (downloaded with curl, `pdftotext`) and the numbers below come from it. ABSTRACT = abstract or
publisher page only. SNIPPET = search-result summary only. MEMORY = from memory, unverified. NEW = not in our earlier lanes.

---

## 1. Webanck, Cortial, Guérin, Galin 2018, "Procedural Cloudscapes" (NEW, READ)

- Citation: Computer Graphics Forum 37(2), 431-442 (Eurographics 2018), DOI 10.1111/cgf.13373.
  Page: https://diglib.eg.org/handle/10.1111/cgf13373 . PDF (author copy): https://perso.liris.cnrs.fr/eric.galin/Articles/2018-cloudscapes.pdf .
  Open access (CC BY 4.0), with video and slides: https://hal.archives-ouvertes.fr/hal-01730789 .
- **Problem.** Author whole cloudscapes (all tropospheric types, over hundreds of kilometers) with a compact model, and animate them
  coherently with wind and terrain, without a fluid simulation.
- **Method.** The atmosphere density is a sum over cloud types, a(p,t) = sum of a_i, squashed by the sigmoid x / sqrt(1 + x^2).
  Each type has a shape function s_i = max(phi_i - delta_i, 0): a low-frequency envelope phi minus high-frequency detail delta,
  so the clamp gives compact support (the same erosion idea as Nubis). A control field c_i(p,t), built from sphere primitives,
  says where clouds exist. Growth and death use one coefficient alpha: alpha = 1 fades density (stratiform, cirrus), alpha = 0
  shrinks the support (cumuliform). The paper used alpha = 0.1 for cumulus. Table 2 gives base and thickness per type, for
  example cumulonimbus base 0.8-1.0 km and range 7-12 km, cirrus base 8.6-13 km, altocumulus base 2-6 km. One modeling unit is 100 m.
  Appendix B (given for altostratus and altocumulus only) uses 8-octave cellular and simplex turbulence (frequency 36 and 96, persistence 0.52, lacunarity 2.02).
  Animation: key-frames, with the morph solved as Optimal Transport between primitive sets, and trajectories from an
  Anisotropic Shortest Path whose cost uses terrain elevation and the wind field.
  Source (all of the above): the PDF above.
- **Cost and quality.** Morphing runs "in only a few seconds", once per key-frame pair, with 110 and 460 primitives in the
  two reported scenes. Rendering is offline: a single-scattering GPU ray march took about 10 s per 1280x720 frame on a
  GTX 970. The authors say outright it is too slow for real time. Scenes: 56x56 km for 0.5 h up to 588x120 km for 10 h (an
  8-layer cold front). A 15-person user study found Altostratus and Cumulus rated convincing and Cirrus less so. Limits: no
  extreme weather (cyclones), morphing only within one cloud type, large primitives interact badly with mountains.
  Source: same PDF.
- **Cumulonimbus.** Only as a layer type and as the last stage of a scripted cold front (cirrus, cirrostratus, altostratus,
  altocumulus, stratocumulus, cumulus congestus, then cumulonimbus capillatus). No anvil or storm model; the authors list
  storms as future work. Source: same PDF.
- **What we could take.**
  1. *Shrink, do not fade, for cumulus death.* Their growth/death term subtracts a time-varying amount from the density so a
     dissolving cumulus retreats to its core instead of thinning to a ghost. It is one subtraction in our weather-map sample, and our
     cumulus lifecycle (if we add one) should use it. Cost: near zero.
  2. *A scripted front as the day's sky.* The cold-front sequence is a ready script for "weather arrives over a day" as a
     pure function of (seed, time), tying cumulus coverage to storm onset. Medium effort, mostly content.
  3. *Table 2 as a sanity check* on type altitudes in `SYNTHESIS.md` item 8.
  4. Nothing from Optimal Transport or the path solver: our world is closed-form in time, there are no key-frames to morph.

## 2. Goswami and Neyret 2017, and follow-ups (NEW, READ)

- Citation: P. Goswami and F. Neyret, "Real-time landscape-size convective clouds simulation and rendering", VRIPHYS 2017
  (Eurographics), pp. 1-8, DOI 10.2312/vriphys.20171078. Page: https://diglib.eg.org/handle/10.2312/vriphys20171078 .
  PDF: https://diglib.eg.org/bitstream/handle/10.2312/vriphys20171078/001-008.pdf (the WebFetch tool got a 403 on the
  `diglib7` mirror; plain curl on this URL worked). HAL copy: https://hal.univ-grenoble-alpes.fr/hal-03748553v2 .
- **Problem.** Cumulus at landscape scale without a grid: Eulerian fluid sims need to sample the transparent air, which
  limits the domain.
- **Method.** A two-scale model. Coarse Lagrangian *parcels* (thermals) carry temperature and water, are pushed by buoyancy
  from an implicit environment given as piecewise-linear potential temperature and humidity profiles, mix with that environment
  (entrainment and detrainment) and with each other (SPH pressure and drag). Then each parcel is rendered as a sphere clamped by
  the condensation-level plane, with a hypertexture (noise) shell whose thickness follows a "filling ratio" f, so decay erodes
  the cloud into a sponge. Validated against aerology (skew-T) diagrams: the dry lapse is about -10 C/km and the saturated
  ascent about -5 C/km. Domain 10x10x10 km. Source: PDF above.
- **Numbers.** GTX 970, 730x545 window: 8 parcels 128 fps (235 without finite-difference normals), 14 parcels 77 (160),
  34 parcels 24 (63), 85 parcels 7 (21). Physics is 6-9% of the frame on the CPU, rendering 80-90%. They say a few
  parcels already cover a landscape (14 in Fig. 6). Future work: billowing. Source: PDF above, Table 1.
- **Follow-ups.**
  - Goswami 2019, "Interactive animation of single-layer cumulus clouds using cloud map", STAG 2019, pp. 71-78,
    DOI 10.2312/stag.20191365. https://diglib.eg.org/handle/10.2312/stag20191365 , PDF
    https://diglib.eg.org/bitstream/handle/10.2312/stag20191365/071-078.pdf (READ). Drops 3D amplification inside parcels.
    A handful of parcels (12 in the tests) is still simulated in 3D, but each frame its tuple (covered, height, fill density) is
    projected into a 2D texture laid over a pre-generated noise "cloud map", and a ray caster reads that. About 200 fps.
    This is a Nubis-style weather map driven by a thermal model.
  - Goswami, Cheddad, Junede, Asp 2023, "Interactive landscape-scale cloud animation using DCGAN", Frontiers in Computer Science 5,
    https://www.frontiersin.org/articles/10.3389/fcomp.2023.957920 (read through the page summary). A GAN trained on 13
    cumulus videos makes 256x256 cloud maps, 3.02 ms a frame against 1.64 ms for the base renderer; cumulus only, unstable
    training, the animation loops.
  - Duarte and Gomes 2017, "Real-time simulation of cumulus clouds through SkewT/LogP diagrams", Computers & Graphics 67,
    103-114. Abstract level (SNIPPET): physics from public sounding data without solving the motion equations.
    Thesis: https://ubibliorum.ubi.pt/bitstreams/a58728a6-4507-4306-95c5-9afa809bcec6/download (not opened).
  - No Neyret or Goswami cloud paper from 2022-2024 turned up in two searches; absence of evidence only.
- **What we could take.**
  1. *Cumulus lifecycle driven by a few deterministic thermals.* Write a parcel's rise as a closed-form ODE solution from the
     lapse rates (we do not need SPH or a solver), emit parcels from hash(seed, cell, time bucket), and let their (height, fill)
     tuples modulate the weather map's coverage and top. Growth, mature and decay then come out coherent in space and time, which
     scrolling noise cannot do. Medium effort, and it gives cumulus the same age concept our storms already have.
  2. Nothing from the SPH, hypertexture or GAN parts: we already have Nubis-style density, and the GAN loops.
  3. Their skew-T validation is a useful offline check for our base and top choices in `04-prairie-sky.md` (MEMORY: the
     lifting condensation level is roughly 125 m per degree of dewpoint depression; unverified).

## 3. Kallweit et al. 2017, "Deep Scattering", and real-time successors (NEW, READ)

- Citation: S. Kallweit, T. Müller, B. McWilliams, M. Gross, J. Novák, "Deep Scattering: Rendering Atmospheric Clouds with
  Radiance-Predicting Neural Networks", ACM TOG 36(6), Article 231 (SIGGRAPH Asia 2017), DOI 10.1145/3130800.3130880
  (the search listings disagree on issue 4 versus 6; the Webanck 2018 reference list says 6). arXiv https://arxiv.org/abs/1709.05418 ,
  PDF https://jannovak.info/publications/DeepScattering/DeepScattering.pdf , dataset subset linked from
  https://www.disneyresearch.com/publication/deep-scattering (as stated in the paper footnote).
- **Problem.** Multiple scattering in clouds (thousands of bounces, albedo near 1) needs tens of hours of path tracing per
  image; diffusion approximations lose the silver lining.
- **Method.** A radiance-predicting neural network (RPNN) outputs the in-scattered radiance at a shading point from a
  hierarchical stencil of density samples (5x5x9 points per level, 10 levels, the levels growing outward, expressed in
  mean free paths, in a frame whose z axis points at the light) plus the angle to the view ray. The levels feed
  progressively into 10 two-layer residual blocks plus 3 plain layers (23 layers, 200 nodes, about 1.4 M parameters). It is
  trained on about 15 M Monte Carlo samples from 75 clouds using a Lorenz-Mie phase function that is chopped (forward peak
  removed) after the first bounce. At render time free-path sampling and single scattering are classical Monte Carlo and the
  network supplies the multi-scattered remainder. Sun and sky light are handled by evaluating the network for several light
  directions.
- **Numbers.** Titan X (Pascal). Against the path-traced reference at equal variance: up to about 2500x faster under one
  directional light (front-lit 685-2532x, back-lit only 30-69x because single scattering is not accelerated), 2.3-36.6x for
  sun and sky, 2.9-31x for environment maps. The teaser compares "RPNN (9 min)" against a day-class reference. It beat
  flux-limited diffusion in bias and was temporally stable. Not real time. Limits: cannot capture distant hard shadows, brightness
  is overestimated on non-cloud shapes, fixed phase function (retraining to change it).
  Source: PDF above, Table 1 and Section 7.
- **Successors (NEW).**
  - Hu, Yu, Liu, Yan, Wu, Jin, "Deep Real-time Volumetric Rendering Using Multi-feature Fusion" (MRPNN), SIGGRAPH 2023.
    PDF https://sites.cs.ucsb.edu/~lingqi/publications/paper_mrpnn.pdf (READ). Adds cheap *transmittance fields* (mipmapped
    density integrals) as inputs, which shrinks the net to about 50 k parameters and lets the phase function (g) and albedo be
    parameters. 1024x1024 at about 40 Hz: the table row for one cloud reads 5.2 ms against 597.5 ms for RPNN (114.9x), same
    bias order. Training took about 4 days on an RTX 2080 and used 1024^3 volumes. The paper does not state the inference
    GPU in the text I read. Limits: mipmaps bias fragmented volumes, and stochastic sampling and denoisers are off.
  - Olajos, Doggett, Goswami, "Environmental Volumetric Neural Shading of Clouds for Real-Time Rendering", PACM CGIT, DOI
    10.1145/3820020 (the abstract is on https://dlnext.acm.org/doi/full/10.1145/3820020 ; the fetch was refused, so SNIPPET
    only; slides https://www.highperformancegraphics.org/2026/_assets/slides/environmental_volumetric_neural_shading_of_clouds_for_real-time_rendering.pdf).
    A relightable neural asset: a mesh plus triplane features shaded by an MLP in a rasterization pipeline.
  - Leonard and Westermann, "Real-Time Volumetric Light Transport Inference without a Path", arXiv 2611.12103 (9 Nov 2026).
    https://arxiv.org/abs/2611.12103 (ABSTRACT): an attention-augmented image-to-image network infers pixel radiance from
    cheap primary-ray features; claims real time on cloud scenes but I found no numbers.
  - Also seen (not a cloud paper): "Real-time Neural Six-way Lightmaps", arXiv 2604.03748 (smoke; inference grows with light
    count). SNIPPET.
  - No shipped game uses any of these that I could confirm.
- **What we could take.** Nothing, because (a) every one is trained per asset family on offline path-traced data, our clouds
  change with wind and weather every frame and have no training set, (b) MRPNN's 5.2 ms is for 1 M pixels, and our half-res
  pass has 1.8 M pixels against a roughly 2 ms cloud budget, (c) we would have to run MLPs in WebGPU compute with no existing path
  for it. The two *ideas* are already ours: MRPNN's transmittance field is our extinction volume (and Nubis Cubed's cached summed
  density, section 6), and the chopped-phase trick is the Wrenninge octave scheme from lane 2.

## 4. Högfeldt 2016, "Convincing Cloud Rendering" (NEW, READ)

- Citation: R. Högfeldt, "Convincing Cloud Rendering: An Implementation of Real-Time Dynamic Volumetric Clouds in Frostbite",
  master's thesis, Chalmers University of Technology and University of Gothenburg, 2016 (supervisor Erik Sintorn, examiner
  Ulf Assarsson). Page https://odr.chalmers.se/handle/20.500.12380/241770 , PDF
  https://publications.lib.chalmers.se/records/fulltext/241770/241770.pdf .
  Hillaire's 2016 Frostbite talk credits it for the volumetric clouds
  (https://www.slideshare.net/DICEStudio/physically-based-sky-atmosphere-and-cloud-rendering-in-frostbite, SNIPPET).
- **Problem.** Replace Frostbite's static sky layers with dynamic volumetric clouds that fit a shipped engine (it shows up in
  Battlefield 4 in the appendix).
- **Method.** Schneider 2015 in an engine. Shape texture 128x32x128 RGBA8 (Perlin plus three Worley; y is smaller
  because clouds repeat less vertically), detail 32^3 RGB8, weather 1024^2 RGB8 (coverage, height, starting altitude), 13.5 MB
  with two half-res (960x540) RGBA16 targets. Step size is draw distance over a fixed step count, so near clouds get finer steps.
  Four sun taps at exponentially growing spacing. Linear ambient gradient from base to top. Henyey-Greenstein phase.
  Early exit at transmittance < 0.01. Temporal upsampling with a different start offset each frame. High-transmittance early
  exit using the previous frame (skip a pixel whose last result was empty, then force it next frame; a checkerboard would even
  out the cost).
- **Negative results worth keeping.** (1) A tabulated Mie phase function (from MiePlot) gave oscillating back-scatter, banding
  when looking along the sun direction, and a speed loss, so they dropped it for HG. (2) A distance field stored with the 2D weather
  texture (midpoint circle search) sped some views and slowed others, so it was removed. Untried: a precomputed sun-shadow
  lookup that updates only when the sun moves.
- **Numbers.** Hardware: Radeon HD 7870 and Xeon E5-1650 (both 2012). The timings are only in figures (cost against atmosphere depth
  and draw distance); I did not read any millisecond values, and the text says low coverage is much faster because of the
  early exit. Limits: no overlapping layers (the weather texture holds one altitude), no cloud shadows on the world, no fog
  or aerial perspective yet, no god rays.
- **What we could take.** Nothing new for the renderer, because it is Schneider 2015 and we already have lane 2. Three cheap
  confirmations: do not try a Mie LUT (documented banding along the sun), the "shadow lookup that updates when the sun moves" idea
  is what Nubis Cubed shipped and what our extinction volume does, and a 2D weather-map distance field is a risky bet (it lost
  for them; compare section 6 where distance plus cone stepping won).

## 5. Cumulonimbus, anvils, mammatus and fall streaks in graphics

Honest scope note: **I found no graphics paper on overshooting tops, fall streaks (virga) or the above-anvil cirrus plume.**
The mammatus and anvil mechanisms below come from the simulation papers. Anvil and plume physics beyond them are MEMORY.

### 5.1 Stormscapes (Hädrich et al. 2020) (NEW, READ)

- Citation: T. Hädrich, M. Makowski, W. Pałubicki, D. Banuti, S. Pirk, D. Michels, "Stormscapes: Simulating Cloud Dynamics in
  the Now", ACM TOG 39(6), Article 175 (SIGGRAPH Asia 2020), DOI 10.1145/3414685.3417801.
  PDF https://computationalsciences.org/publications/haedrich-2020-stormscapes/haedrich-2020-stormscapes-hr.pdf ,
  page https://research.google/pubs/stormscapes-simulating-cloud-dynamics-in-the-now/ .
- **Method.** A grid fluid solver (CUDA, double precision) with vapor, cloud water and rain (Kessler) and potential
  temperature, rising thermals under isentropic expansion, a few high-level parameters. Atmosphere: lapse rate Gamma and an
  *inversion* height z1 (the scenes use Gamma = -6.5 K/km and z1 = 8 km): a thermal that reaches the inversion stops rising and
  spreads, which is the anvil.
- **Supercell species from storm-relative upper wind.** Under 70 km/h: a high-precipitation supercell. 70-110 km/h: the classic
  supercell. Over 110 km/h: the anvil is cut off and you get a low-precipitation supercell (Fig. 17 caption).
- **Numbers.** GTX 1080. 128x48x128 cells in 0.04 s per frame (cumulus to cumulonimbus, time step 1 min), 192x96x96 in 0.12 s,
  384x192x192 in 0.25 s (classic supercell), 288x48x288 in 0.19 s, domains up to about 20x20 km (the ACM abstract says 20 km, the
  Google page says 10 km; the PDF text says 20). Rendering is plain GLSL volume ray casting.
  Limits: no ice phase (so no cirrus, and cumulonimbus capillatus versus incus is only touched), no ground-air heat feedback.
- **What we could take.** *Storm species as three closed-form scalars.* (1) Inversion or tropopause height sets the anvil
  altitude (we use about 9.5-11.5 km already). (2) Upper wind speed relative to the storm sets anvil length and whether it
  exists: low wind gives a rounded top (capillatus), moderate a classic fan, strong a stunted anvil. (3) Age sets the life stage. Today we
  have a fixed anvil recipe; a wind-driven length and an "anvil present" gate cost a few multiplies in the envelope, and give
  storms visible variety without any new noise. Honest limit: their numeric thresholds are for supercells in an
  idealized profile, so treat 70/110 km/h as tuning anchors, not Saskatchewan truth.

### 5.2 Weatherscapes (Amador Herrera et al. 2021) (NEW, READ)

- Citation: J. A. Amador Herrera, T. Hädrich, W. Pałubicki, D. Banuti, S. Pirk, D. Michels, "Weatherscapes: Nowcasting Heat
  Transfer and Water Continuity", ACM TOG 40(6), Article 204 (SIGGRAPH Asia 2021), DOI 10.1145/3478513.3480532.
  PDF https://storage.googleapis.com/pirk.io/papers/Amador-Herrera.etal.2021-Weatherscapes.pdf ,
  page https://research.google/pubs/weatherscapes-nowcasting-heat-transfer-and-water-continuity/ .
- **Method and mammatus.** Adds ice, snow, graupel and the Wegener-Bergeron-Findeisen process to the Stormscapes solver
  (Kessler-type), plus ground heat and soil water. For mammatus the paper's explanation: a cumulonimbus anvil gradually subsides
  as it spreads, the differential warming destabilizes it, latent cooling from rain, snow and graupel fallout adds to that, and
  the overturn gives a lumpy base. They *prescribed* precipitation and heat conditions taken from published mammatus
  observations rather than letting it emerge, and say the exact mechanism is still debated. Hole-punch (fallstreak
  hole) clouds come from sudden nucleation in a supercooled layer.
- **Numbers.** Per-frame times of 0.03-0.17 s on small grids (the mammatus scene is listed at 0.11 s; its grid size is garbled in the text
  extract, so I do not quote it). Rendered offline-style; no real-time render claims for the visuals.
- **What we could take.** *Tie mammatus strength to storm age.* Our pouches (ninth pass) are always on; the paper says they
  belong to the late, subsiding, precipitating anvil. A weight that rises from zero in the growing stage to full in the
  dissipating stage, multiplied by the anvil's subsidence, is one closed-form function of age and uses state we already have. Fall
  streaks (virga) under the anvil follow the same precipitation-fallout logic (MEMORY), which our rain shafts already approximate.
  Hole-punch clouds: rare, a thin altocumulus feature, not worth it.

### 5.3 Thunderscapes (Hao et al. 2025) (NEW, READ)

- Citation: T. Hao, J. Pan, Y. Xiang, X. Shen, X. Li, Y. Zhang, "Thunderscapes: Simulating the Dynamics of Mesoscale Convective
  System", Proc. ACM Comput. Graph. Interact. Tech. 8(1), Article 7 (May 2025), DOI 10.1145/3728312, arXiv
  https://arxiv.org/abs/2412.00703 (PDF read).
- **Method.** Grabowski-style microphysics (vapor, cloud water, cloud ice, rain, snow), hydrometeor electrification, and lightning
  channels grown with the dielectric breakdown model, with a suppression factor that lowers flash probability as the storm
  dissipates. Four storm types: single cell, multicell, squall line, supercell. OpenCL on an RTX A6000: for example 500x376x500 cells
  in 0.81 s per frame, 450x301x450 in 0.48 s. Rendering is Houdini (offline).
- **Claim about the anvil.** The authors say Stormscapes does not reproduce the anvil's solid look, sharp edges and downwind
  spread, because Kessler has no ice phase. That is consistent with the "scallop edge, thin translucent tip" findings already in our
  storms lane. Source: the same arXiv PDF, evaluation section.
- **What we could take.** The storm-type list (single cell, multicell, squall line, supercell) maps to our existing
  "flanking line" and tower count as a hash-chosen type. Flash rate as a function of age with a decay term is
  the one reusable idea; check `03-lightning.md` before adding it. Nothing computational.

### 5.4 The older line: Miyazaki, Dobashi, Barbosa, Neyret, McLoughlin, Vimont

- **Miyazaki, Yoshida, Dobashi, Nishita 2001**, "A method for modeling clouds based on atmospheric fluid dynamics", Pacific
  Graphics 2001, pp. 363-372 (reference as listed in Webanck 2018). ABSTRACT: I could not open the paper; a Stanford student
  project says it uses coupled map lattices (https://graphics.stanford.edu/courses/cs348b-competition/cs348b-05/clouds/index.html,
  SNIPPET) and a 2002 short paper by the same group, "Simulation of cumuliform clouds based on computational fluid dynamics"
  (Eurographics 2002 Short Presentations, 405-410), covers cumulus and cumulonimbus (https://diglib.eg.org/items/ebb0bc5f-bbd8-4fde-925a-bfc910b3fdf9,
  SNIPPET). Grid sims, offline. Nothing to take.
- **Dobashi, Kusumoto, Nishita, Yamamoto 2008**, "Feedback control of cumuliform cloud formation based on computational fluid dynamics",
  ACM TOG 27(3), Article 94 (SIGGRAPH 2008). https://history.siggraph.org/?p=112899 (ABSTRACT) and
  https://ime.ist.hokudai.ac.jp/~doba/projects/cloud_control/cloud_control.htm (the connection was refused; SNIPPET).
  A user gives a target shape and the method adjusts parameters (a later paper says the latent-heat coefficient and the added vapor
  amount) during the run so the simulated cloud matches it. The paper's reference list includes PID texts, so a PID-style loop
  is likely, but I did not confirm it. Nothing to take: our analytic envelope *is* the target, with no solver to steer.
- **Barbosa, Dobashi, Yamamoto 2015**, "Adaptive cloud simulation using position based fluids", Computer Animation and Virtual
  Worlds 26(3-4), 367-375. Particles only, adaptive split and merge, on the GPU. https://ime.ist.hokudai.ac.jp/~doba/projects/particle_cloud_simulation/particle_cloud_simulation.htm
  (SNIPPET). I found nothing confirming cumulonimbus in it. Nothing to take.
- **Neyret 1997**, "Qualitative simulation of convective cloud formation and evolution", EWAS 1997: model a convective cloud's *surface*,
  not its volume (https://www.dgp.toronto.edu/~neyret/EWAS97.html, ABSTRACT); the page names cumulus only. Nothing to take.
- **McLoughlin 2012** (PhD, Bournemouth), "Realistic Natural Atmospheric Phenomena and Weather Effects for Interactive Virtual
  Environments", https://eprints.bournemouth.ac.uk/20990/1/McLOUGHLIN%2C%20Leigh_Ph.D._2012.pdf (NEW, READ in part). The
  earliest graphics work I found with cold-water and precipitation categories in the solver: it states earlier graphics work could only do
  vapor and cloud water and therefore could not produce cumulonimbus. Shows anvil, softer ice-top, rain, rainbow and glory
  renderings against photos. Simulation 96x32x96 at 4.2 updates per second (2.8 ms for the water terms, 60.6 ms for the
  dynamics) on a GeForce 480, rendered on a second GPU. It also summarizes the Byers and Braham 1948 Thunderstorm Project cell
  life cycle: a growing cumulus stage, a mature stage, a dissipating stage, cells lasting one to three hours, cells 1.5-8 km across.
  That life cycle is the textbook source for the age model in 5.1 and 5.2.
- **Vimont et al. 2020**, "Interactive meso-scale simulation of skyscapes", Eurographics 2020 (CGF 39(2)).
  PDF https://people.cs.uct.ac.za/~Jgain/wp-content/papercite-data/pdf/vimont2020.pdf (READ). A layered Eulerian model (layers of
  tunable resolution) plus a cloud-form taxonomy to upsample cells into volumes; 2-7 s per frame for 256^2-512^2 grids.
  Not real time. It lists cumulonimbus as a very high, towering, lumpy class. Nothing to take.
- **Nubis superstorms** are in section 6, since they are the only real-time, shipped Cb-class approach.

## 6. 2022-2026 (what is new to us)

### 6.1 Nubis Evolved (2022), slides now read (was abstract-only) (READ)

- Citation: A. Schneider, "Nubis, Evolved: Real-time Volumetric Clouds for Skies, Environments, and VFX", SIGGRAPH 2022 Advances.
  Slides: https://advances.realtimerendering.com/s2022/SIGGRAPH2022-Advances-NubisEvolved-NoVideos.pdf (49 MB; curl works, the
  fetch tool does not). Companion: "The Real-Time Volumetric Superstorms of Horizon Forbidden West", GDC 2022,
  https://gdcvault.com/play/1028023/The-Real-Time-Volumetric-Superstorms (ABSTRACT only; the slides' extract appears to cover the
  same material).
- Two cloud models: a *vertical profile* model (sky, evolves) and an *envelope* model for orographic and flight clouds: density
  profile = bottom gradient (power 2) x top gradient (power 1.5) x edge gradient, blended wispy to billowy by height.
  Ray-march cost slides read 4.2 ms and then 1.3 ms for the envelope model after the distance-plus-cone-step change (the slide
  lists the two numbers; that the second follows the optimization is my reading).
- **Superstorms (the Cb-class content).** The anvil is a cirrus data field with a vertical gradient centered on the storm
  center. The mesocyclone is noise sampled in concentric rings rotated at different speeds with a skew per ring. Internal glow
  is added to the light: glow = (1 - d/R)^12 x height gradient x (1 - saturate(5 x density)) with no extra marching.
  Lightning: a flash position plus a stable mask multiplied by an animated intensity, with intra-cloud flashes building
  to a ground discharge.
- **Temporal question from lane 2 (open question 1).** The slides contain reprojection code that offsets each cloud sample by
  the cloud's own motion (rotation about the storm center, scroll) before computing the previous-frame UV, i.e. motion-compensated
  reprojection for fast-moving clouds. The abstract's "without temporal upscaling" evidently refers to the base sky. We cannot use
  history, so this is background only.
- **Budgets.** PS4: 960x540, 6 light samples, 60-90 view samples, noise MIP 1, at most 4 ms. PS5: 1920x1080, 10 light samples,
  96-180 view samples, MIP 0, 2-3 ms. Same slides.
- **What we could take.** The glow term as a zero-tap fallback for far lightning (ours reads the extinction volume 12 times). Low
  value, because the reads are cheap, but it could be the LOD for the storms farther than we now bake. The distance plus
  cone-step map is item 2 of the ranked list.

### 6.2 Nubis Cubed (2023), slides now read (was abstract-only) (READ)

- Citation: A. Schneider, "Nubis^3: Methods (and madness) to model and render immersive real-time voxel-based clouds", SIGGRAPH
  2023 Advances. Slides https://advances.realtimerendering.com/s2023/Nubis%20Cubed%20(Advances%202023).pdf , course page
  https://advances.realtimerendering.com/s2023/index.html . The Nubis Voxel Cloud Pack (two NVDFs, noise generator, TGA and VDB) is
  announced at https://mastodon.gamedev.place/@AndrewSchneider/110856522965559844 (SNIPPET).
- **NVDF** = Nubis Voxel Data Field: 512x512x64 voxels at 8 m, BC6, about 16.8 MB, holding dimensional profile, detail
  type and density scale, plus a separately stored signed distance field (BC1-compressed, decoded with one dot product).
  Density is "up-rezzed" from the coarse profile by value-eroding it with a 128^3 four-channel "alligator" noise, giving 0.5 m
  precision without storing it. Memory per cloudscape: 0.54 MB (vertical profile), 9.4 MB (envelope), 25.2 MB (voxel).
  Dense-grid density sampling would cost 30+ ms at 960x540; the up-rez sampler is about 10 ms before the optimizations below.
- **Lighting.** Light = direct + ambient + secondary. A sparse "summed density" cache gives long-distance shadows and ambient
  occlusion; its amortized cost is 0.1-0.2 ms every 8 frames and it cuts render time by about 40%. Multi-scatter is a cheap
  term, ms = profile x exp(-summed sun density x remap(sun dot, ..., remap(distance to cloud surface, -128..0, 0.05..0.25))). Dark edges
  and glow come from the same distance field.
- **March.** Step = max(SDF distance, 0.08 x sqrt(camera distance)) plus a jitter that is animated near the camera (under 250 m) and
  static far away; density is sampled only when the SDF is negative. Cost 2.2-4.0 ms (three test scenes went 10 to 6.1 to 2.2,
  12 to 8.2 to 4.0, 10 to 8.0 to 4.0 ms as voxel lighting and then the adaptive-plus-SDF march were added). Two passes: under
  200 m at 480x270 and beyond at 960x540, saving about 50%; 30 Hz mode 4 ms, 40/60 Hz mode 2.1 ms.
- **What we could take.** Mostly confirmation: our extinction volume plus resumable refresh is the same
  "cache the light, amortize across frames" move, and the storm march's SDF-guided skip (`1caaaee`) matches the SDF march. New: the
  near/far two-pass split by distance (relevant only if our cumulus pass gets costly), and the surface-distance-modulated
  multi-scatter term for dark edges. Voxel authoring (Frankenclouds) is not for us.

### 6.3 Unreal Engine 5.x clouds (thin)

- Nothing substantive on cloud algorithm changes found. Epic's docs describe two shadow modes: ray-marched volume shadows (costlier,
  handle ground-to-space transitions) and Beer shadow maps built from cascaded shadow maps (cheaper, no volumetric self-shadow
  color): https://dev.epicgames.com/documentation/en-us/unreal-engine/volumetric-cloud-component-in-unreal-engine (SNIPPET).
  Forum reports tie 5.6 temporal artifacts to a reworked volumetric render-target reconstruction and say fixes sat in main (Epic staff, per the search
  summary): https://forums.unrealengine.com/t/volumetric-cloud-temporal-artifacts-from-volumetric-render-target-reconstruction/2649937 .
  A 5.5 thread shows the sky atmosphere shadowed by the cloud shadow map: https://forums.unrealengine.com/t/cloud-shadows-artifact-sky-atmosphere/2666618 .
  We already chose Beer shadow maps (lane 2 item 8), and the forum reports are a reminder to keep a sky-atmosphere term out of the cloud shadow map. Nothing to take.

### 6.4 Everything else seen, mostly nothing for us

- Neural cloud lighting 2023-2026: section 3.
- "Machine Learning-Driven Volumetric Cloud Rendering ... in Unreal Engine", arXiv 2502.08107: a Unreal shader paper with double
  scattering only (SNIPPET). Nothing.
- Gaussian-splat volumetrics (6DGS, ICLR 2025, https://www.alphaxiv.org/abs/2410.04974; GSCache arXiv 2507.19718): general volume
  methods, no cloud-specific method found (SNIPPET). Nothing: our density is procedural, not captured.
- "Volumetric Cloud Field Reconstruction", arXiv 2311.17657 (SNIPPET: title only). Not opened; satellite or multi-view
  capture is not our problem.
- A 2026 blog (https://app.cinevva.com/blog/2026-05-04-volumetric-clouds-and-weather) attributes a REDengine 4 cloud pipeline to a
  Hillaire GDC 2025 talk. I could not verify it, and our storms lane already judged this blog unreliable. Not used.
- Nothing newer from Schneider than Nubis Cubed turned up.

---

## Ranked: worth doing for fields (max 5)

1. **Storm species and life stage from three closed-form scalars** (inversion height, upper wind, age). Anvil extent and
   presence from upper wind (rounded top, classic fan, stunted anvil; Stormscapes' 70 and 110 km/h as tuning anchors), mammatus
   weight from age and anvil subsidence (Weatherscapes, with the Byers-Braham stages from McLoughlin 2012), flash rate falling
   with age (Thunderscapes). Why first: it unlocks storm variety, the thing we cannot get from more noise, at the cost of a few
   multiplies in the envelope and no new passes. Sections 5.1-5.3.
2. **Distance map plus cone-step skipping for the cumulus march, measured first.** Nubis cut the envelope march from 4.2 to 1.3
   ms this way, and Nubis Cubed's SDF march is the same idea in 3D. Högfeldt's 2D weather-distance field lost, so treat it as a bet
   with a measurement gate in `fields.stormBench`-style compute timestamps. Why: our half-res cumulus is the steady cost in every
   frame, not just refreshes. Sections 4, 6.1, 6.2.
3. **Cumulus lifecycle by shrinking, optionally driven by a few deterministic thermals.** Subtract a time-varying term instead of fading
   (Webanck, one line), then, if it reads well, emit closed-form parcels that raise coverage and top in the weather map
   (Goswami 2019). Why: it gives cumulus the growth, mature and decay stages storms already have, still a pure function of
   (seed, time). Sections 1 and 2.
4. **Scripted frontal passage as the day's sky** (Webanck's cold-front sequence): coverage and type progressing from cirrus to
   cumulus to a Cb arriving, as a function of time. Why: it ties the cumulus layer and the storms together instead of two independent
   systems; content work, not rendering. Section 1.
5. **Zero-tap internal glow as the far-lightning LOD** (Nubis Evolved: a power-12 falloff times a height gradient times a pseudo
   attenuation). Why last: saving is small because our 12 volume reads are cheap; worth it only if we raise the storm count.
   Section 6.1.

**Not worth doing:** neural lighting (section 3), voxel clouds and Frankencloud authoring (6.2), GAN or SPH cloud maps, Optimal
Transport morphing, grid fluid simulation of any kind. Each of those trades our determinism or budget for something we do not need
at 30-150 km view distance.

## Open and unverified (to fill or file)

- Stormscapes' rendering section and the ACM abstract's hypertexture mention were not both confirmed; the PDF says GLSL volume
  ray casting.
- The Nubis Evolved 4.2 to 1.3 ms reading, and the claim that GDC 2022 slides match the SIGGRAPH 2022 superstorm slides, are
  inferences.
- Miyazaki 2001/2002, Dobashi 2008 internals, Barbosa 2015, Duarte and Gomes 2017, the Olajos paper and Leonard and Westermann were
  not read past abstract or snippet.
- Any threshold from the supercell literature (70 and 110 km/h) is untested on our storm scale; calibrate with
  the harness before trusting it.
