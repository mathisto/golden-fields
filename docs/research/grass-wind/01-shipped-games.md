# Shipped games: how grass fields and vegetation are rendered at scale

Lane 1 of 6. Researched 2026-12-01. Every claim carries a URL that was opened this session. Items marked UNVERIFIED come from memory or from search-snippet text only and were not confirmed against a page.

Method note: the Ghost of Tsushima (GoT) slides are not public. The GDC Vault page is members-only (https://gdcvault.com/play/1027033/Advanced-Graphics-Summit-Procedural-Grass) and lists no slide link. We got the full talk from the official GDC YouTube upload (https://www.youtube.com/watch?v=Ibe1JBF5i5Y, 26 min) via `yt-dlp --write-auto-subs` and read the auto-caption transcript end to end. Auto-captions garble some words ("altera", "fizz meshes", "lotting out" for LOD-ing out); where a figure depends on a garbled word we say so. We have not seen the slides, so slide-only numbers (tile sizes in meters, blade width values, parameter counts) are missing.

---

## 1. Top findings

1. **GoT's scale is modest and the budget is explicit.** The scene considers just over 1 million blades and renders about 83,000, each individually animated, at about 2.5 ms end to end. (GoT talk transcript, https://www.youtube.com/watch?v=Ibe1JBF5i5Y.) A "sea of gold" with millions of visible blades is far beyond what the north-star game drew. Our density has to come from per-blade width and fullness tricks and LOD thinning, not raw count.
2. **Per-tile compute, one 16-float record per surviving blade.** One compute dispatch per render tile; each lane takes a grid cell, jitters it with a hash, culls (distance, frustum, then late-added occlusion), samples the tile's textures (grass type, height), drops null or zero-height blades, and writes 16 floats of instance data. A second one-wavefront compute copies the count into indirect draw args. This is already "fields, not agents": a blade is a pure function of position and sampled fields. (Same transcript.)
3. **The blade is one cubic Bezier, expanded in the vertex shader with no vertex buffers.** 15 vertices for high LOD, 7 for low; the draw is instanced and indexed, with positions derived from vertex ID and instance ID. Control points come from tilt, bend, facing and height; normals come from the curve derivative. Short grass folds the same verts into two blades to double density. (Same transcript.)
4. **LOD is tile doubling with constant blade count per tile.** A low-LOD tile is twice the size of a high-LOD tile with the same blade count, so each LOD step drops 3 of every 4 blades. The high LOD blends its verts toward the low-LOD shape as it nears the switch, to hide popping. Wohllaib names the coupling of tile size to dropped blades as the thing he would change. (Same transcript.)
5. **Clumping is what makes it read as a field, not as lawn.** More per-blade randomness "just looked random". A jittered-grid Voronoi (nearest 9 points) assigns each blade to a clump; clump id and distance to the clump center drive height, facing, pull toward the center and outward-facing normals. Color variation is per clump (the U coordinate of the color texture), not per blade, and is authored very small. (Same transcript.)
6. **Wind is deliberately simple: scrolling 2D Perlin noise times a direction vector, sampled the same way on CPU and GPU.** Facing is bent by wind in the compute stage; the vertex stage only adds a hashed sine bob. A separate vorticle system adds local gusts (sums run to hundreds). The authors say it is volume over accuracy, with no real fluid dynamics. (GoT transcript; Game Developer, https://gamedeveloper.com/design/using-vorticles-to-simulate-wind-in-i-ghost-of-tsushima-i-.) God of War did the opposite and runs a 3D GPU fluid sim (listing: https://gdcvault.com/play/1025972/Wind-Simulation-in-God-of), which we have not read in detail.
7. **Fullness tricks beat more blades.** Two cheap GoT tricks are directly portable: (a) tilt vertex normals outward for a rounded look; (b) when a blade is edge-on to the view, shift its verts sideways in view space so it thickens, which fills the field and avoids rasterizing hairline triangles. (GoT transcript.)
8. **Distance specular and glitter are the hard shading problem.** Glossy grass in rain or sun aliased badly at mid to far range. GoT's fix: lerp the output normal toward a per-clump normal with distance, and reduce gloss with distance. A gold prairie under a low sun is exactly this case. (GoT transcript.)
9. **Do not render the grass into the shadow map.** GoT raises terrain verts to the grass height and writes dithered depth into the shadow map as a proxy, then covers fine detail with screen-space shadows. Full grass shadow casting exists but is "very expensive" and was used rarely. AO is baked into the blade as a constant ramp (dark at base, light at tip) because the grass writes no velocity, so temporal SSAO would be a splotchy mess. (GoT transcript.)
10. **The far field is a texture, not geometry.** GoT never solved distant grass with geometry. They render an artist-authored terrain texture in the distance, which also keeps red flower fields red instead of fading to green. Horizon Zero Dawn likewise drives everything from 0.5 to 2 m world-data maps. For us the equivalent is a far-color layer on the terrain, generated from the same moisture, clump and height fields. (GoT transcript; Horizon deck, https://www.guerrilla-games.com/media/News/Files/GDC2017_VanMuijden_GPUBasedProceduralPlacementInHorizonZeroDawn.pdf.)

Extra decision-relevant items: Horizon proves density-map-then-dither placement is deterministic and cheap (about 250 microseconds average GPU load for 100,000+ objects, deck above). GoT's stealth grass height was flattened to a constant per grass type because raw sampled height was inconsistent for gameplay. Unreal's Nanite Foliage is experimental and its wind has no collision or near-field physics, so it is not a template for us.

---

## 2. Per source

### 2.1 Procedural Grass in Ghost of Tsushima (the key source)

- **Author, studio, year:** Eric Wohllaib, Sucker Punch Productions, GDC 2021 (Advanced Graphics Summit).
- **URLs opened:** transcript from https://www.youtube.com/watch?v=Ibe1JBF5i5Y (official GDC channel; auto-captions). Vault listing https://gdcvault.com/play/1027033/Advanced-Graphics-Summit-Procedural-Grass and https://gdcvault.com/play/1027214/contactUs (description only, members-only).
- **Type and trust:** shipped-game talk, primary. High for what it states; the transcript is machine-captioned and the slides were not seen.

**Why not grass cards (stated reasons):** animation tied to a whole card limited wind expression, and overdraw was too high at the intended density. They credit a blog post on procedural grass rendering, transcribed as "altera" (author unverified; see open questions).

**Numbers stated in the talk:**
- Scene considers just over 1,000,000 blades, renders about 83,000, about 2.5 ms end to end.
- The world is cut into tiles carrying 512 x 512 textures (terrain height, terrain material, grass type, grass height); one texel is about 39 cm, so a parent tile is about 200 m on a side (our arithmetic: 512 x 0.39 m). Render tiles are subdivisions that sample a sub-rectangle of their parent's textures. The render-tile edge length was not stated in the audio.
- Instance data: 16 floats per blade: position 3, facing 2, wind strength, a position-based hash, grass type, clump info, and shape parameters.
- The instance buffer holds 8 tiles of data. Four tiles run compute while the previous four are drawn (double buffering), so memory stays bounded and the GPU stays busy.
- One draw call per tile, indirect, instanced and indexed, no vertex streams.
- 15 vertices per high-LOD blade, 7 per low-LOD blade. Verts are not evenly spaced along the blade; an artist parameter rescales their distribution because curvature is uneven. The low-LOD blade has no tip, since a pointed low-poly tip was too noticeable.
- LOD tiles: the low-LOD tile is twice the size with the same blade count, so three of every four blades are dropped per step.
- The grass-type texture is an 8-bit index per texel into an array of artist parameter sets. Indices cannot be bilinearly filtered, so they use a 4-texel gather and a random weighted pick by position relative to the texel centers, giving a dithered transition instead of hard texel edges.
- Placed assets (pampas grass, spider lilies, rice crops) come from the same compute pass writing the same stream format the "growth system" uses; the nearest 3 x 3 tiles are kept in memory.

**Blade shape and animation:**
- Cubic Bezier. Tip position from tilt plus facing; midpoint from a bend parameter (0 puts it on the base-tip line); split blades are pushed apart. World position = Bezier(t); width steps along a normal perpendicular to facing and tapers toward the tip; vertex normal = cross(derivative, side normal).
- Wind bends facing in the compute shader; the vertex shader adds a sine bob whose phase depends on the per-blade hash and position along the blade.
- Warning from the author: Bezier arc length is hard to control and varies as the blade bends; this is invisible only while the animation stays "relatively constrained". Keep bend amplitudes small.

**Clumping:** jittered-grid Voronoi over the nearest 9 points. Clump id and distance control height, shared pointing direction, pull toward center, and facing away from center, singly or combined. Motivation: real fields vary because of shade, nitrogen and so on, so emulate that with correlated regions.

**Shading and lighting:**
- Deferred G-buffer output. Gloss: a 1D texture across blade width, repeated along the length. Diffuse: a vein and width-variation texture plus a 2D color texture where V runs base to tip (dark base, light tip) and U is chosen by clump.
- Translucency and AO are constants that vary along blade length (low translucency and dark AO at the thick base, higher toward the tip). No velocity is written, so no temporal SSAO; the author expects temporal AO would be splotchy anyway.
- Normals are tilted outward for roundness; far normals lerp toward the clump normal; gloss falls with distance.
- View-space edge-on thickening, as in finding 7.

**Other systems:**
- Gameplay: tiles also run a compute pass copying heights to CPU-friendly textures, which build collision proxies. Each grass type is flagged "stealth" or "decorative" and returns a constant height.
- Shadows: see top finding 9.
- Far LOD: they tried clump-driven view-dependent terrain shading, found it too expensive, and it would also have broken once authored flowers were added. Shipped answer: an authored distant terrain texture.

**What the author said was hard or wants changed:** far LOD; the tie between tile size and dropped blades (wants to decouple so grass distance can extend); no grass on artist-authored assets, causing floating or poking-out blades (wants "grass surface" geometry); wants other dense foliage (ferns, leaves, small rocks) on the same Bezier approach. He thanks a colleague for "endlessly tweaking" the parameters, which says artist tuning cost was large (name is machine-transcribed; omitted).

**Techniques worth adopting (ours):** per-tile compute that culls then appends; compact instance record (we may need fewer floats because we sample fields on the fly); Bezier with tilt and bend; folded two-blade trick for short grass; clump Voronoi; per-clump color; view-edge thickening; normal and gloss distance fade; baked AO ramp in the material; dithered terrain-proxy shadows plus screen-space shadow detail; far-field color from fields.

### 2.2 Ghost of Tsushima wind: vorticles

- **Article:** "Using vorticles to simulate wind in Ghost of Tsushima" (Game Developer), summarizing Bill Rockenbeck's GDC talk "Blowing from the West: Simulating Wind in Ghost of Tsushima".
- **URLs:** https://gamedeveloper.com/design/using-vorticles-to-simulate-wind-in-i-ghost-of-tsushima-i- (opened); talk listing https://gdcvault.com/play/1027350/Blowing-from-the-West-Simulating (not read).
- **Type and trust:** write-up of a shipped-game talk; medium-high.
- **Says:** the base wind is one vector with constant direction and a magnitude that varies over the map via time-varying Perlin noise, making visible gusts across grass. Vorticles (invisible particles with position, orientation, radius, direction) model swirls, linear gusts and outward blasts and are summed from one global array. Grass, foliage and particles take inputs for local disturbances such as footfalls. Terrain heightmap is sampled several times to lift wind over slopes.
- **Warnings:** the model is simple; "not doing any real modeling of fluid dynamics". Wind is generally not routed around mountains.
- **Adopt:** wind as a sampled scalar plus direction field, plus an additive list of local disturbances. Same shape as our shared fields. Details go to the wind lane.

### 2.3 Ghost of Yotei tech write-up

- **URL:** https://blog.playstation.com/?p=411201 (PlayStation Blog, "Ghost of Yotei - tech deep dive"; opened).
- **Type and trust:** official studio-adjacent blog; medium.
- **Says:** the GPU compute renderer's grass and renderable-item budget was doubled (no absolute number). Grass and flowers are generated at runtime in GPU compute. Grass and small plants deform with wind and character motion. A weapon sweep is drawn into a "cut buffer" that cuttable geometry samples to spawn particles. In a distant shot over a million trees, rocks and bushes are culled to about 60,000 rendered items.
- **Adopt:** the cut buffer is a field that plants sample, which matches our principles.

### 2.4 Horizon Zero Dawn: GPU-based procedural placement

- **Author, studio, year:** Jaap van Muijden, Guerrilla Games, GDC 2017.
- **URL:** https://www.guerrilla-games.com/media/News/Files/GDC2017_VanMuijden_GPUBasedProceduralPlacementInHorizonZeroDawn.pdf (downloaded to scratch, text extracted with pdftotext; slides are image-heavy so some figures appear only as titles).
- **Type and trust:** shipped-game talk, primary; high.
- **Numbers on slides:** 500+ asset types, 100,000+ objects in scene, about 250 microseconds average busy GPU load (the "s" unit is garbled by extraction; the search summary also reads it as microseconds), about 4 MB per km2 of world data. The generate and placement passes show small per-dispatch figures in the slide text (about 10 and 7, unit lost in extraction). World-data list: terrain and object height at 0.5 m 16-bit; placement maps at 1 m or 2 m BC7; variance maps at 1 to 2 m; ecotope maps at 2 m; erosion and flow maps at 0.5 m.
- **Technique:** density-based placement. Artists author or generate 2D world-data maps; a per-layer graph is flattened and compiled; a DENSITYMAP step evaluates a density texture; a GENERATE step discretizes it with a dither pattern that also handles collision and spacing; a PLACEMENT step builds the basis and bounds; output is a point cloud copied to CPU memory. Collisions between layers of the same footprint use "layered dithering" (two values per density map, two-sided threshold test); different footprints need read-back and dependencies. The pattern tool maximizes 2D distance between thresholds. The pipeline is instantiated 64 times and the slides call out flush overheads.
- **Properties the author wants:** quick iteration, art directable, data driven, deterministic, locally stable. Nature assets were made by 3 people and ecotopes by 1.
- **Adopt:** density field plus dither discretization is the deterministic placement we want; "ecotope" is a good model for a field-driven biome selector (moisture, height, slope).
- **Note:** Horizon places discrete objects (trees, bushes, plants), not single blades. Blade-level rendering is not in this deck.

### 2.5 Crysis vegetation (GPU Gems 3, ch. 16)

- **Author, studio, year:** Tiago Sousa, Crytek, 2008, "Vegetation Procedural Animation and Shading in Crysis".
- **URL:** https://developer.nvidia.com/gpugems/GPUGems3/gpugems3_ch16.html (opened).
- **Type and trust:** primary, shipped game; high but dated (DX9/10 era).
- **Says:** wind is gathered per instance as a world-space vector from nearby sources with attenuation. Main bend scales movement by normalized height and rescales positions to a sphere to limit stretch. Detail bending uses four triangle waves smoothed with cubic interpolation, cheaper than sines; "good frequencies" given as 1.975, 0.793, 0.375, 0.193. Vertex color channels carry edge stiffness, per-leaf phase, leaf stiffness and baked AO. Grass is shaded per vertex because it is fill-rate heavy; foliage uses alpha test, grass alpha blend; subsurface is approximated per vertex.
- **Warnings:** too much bending ruins the illusion; alpha-test edges were a known artifact without alpha-to-coverage; edge smoothing works only on opaque geometry. No overdraw numbers.
- **Adopt:** triangle-wave detail motion as a cheap alternative to sines; "stiffness" as a per-blade-height weight; per-vertex lighting for grass remains a valid fill-rate trade.

### 2.6 GPU Gems 1, ch. 7: Rendering Countless Blades of Waving Grass

- **Year:** 2004. Author not shown on the fetched summary (believed to be Kurt Pelzer; UNVERIFIED).
- **URL:** https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-7-rendering-countless-blades-waving-grass (opened).
- **Type and trust:** canonical older reference; high for history, low for modern relevance.
- **Says:** three intersecting quads per grass object (a star), alpha blended and sorted back to front. Wind variants: per cluster (CPU, can look synchronized), per vertex (ripple, but distorts texture), per object center (little distortion, local variety). No LOD or triangle budgets.
- **Why include:** this is the card approach GoT rejected for wind expressiveness and overdraw.

### 2.7 Responsive Real-Time Grass Rendering for General 3D Scenes

- **Authors, year:** Klemens Jahrmann and Michael Wimmer, TU Wien, I3D 2017.
- **URL:** https://www.cg.tuwien.ac.at/research/publications/2017/JAHRMANN-2017-RRTG/JAHRMANN-2017-RRTG-draft.pdf (downloaded; read abstract and conclusion only).
- **Type and trust:** peer-reviewed paper, not a shipped game; high.
- **Says:** each blade is a three-control-point Bezier with dynamic tessellation; a per-blade physical model (gravity, wind, collisions, recovery); orientation, distance and occlusion culling remove up to about 75 percent of blades in a standard frame without a significant density drop. The authors state rendering the remaining blades is still the bottleneck and list LOD as future work.
- **Adopt:** per-blade recovery after a collision, with recovery time depending on original displacement. That is the decay rule for our trample field.

### 2.8 AMD GPUOpen: procedural grass with mesh shaders

- **Authors:** Carsten Faber, Bastian Kuth, Quirin Meyer, Max Oberberger (from search results; not re-confirmed on the page).
- **URL:** https://gpuopen.com/learn/mesh_shaders/mesh_shaders-procedural_grass_rendering/ (opened).
- **Type and trust:** vendor tutorial, not a shipped game; medium.
- **Says:** quadratic Bezier blades, 8 vertices and 6 primitives per blade, up to 32 blades per patch (mesh-shader 256-vertex cap), thread group 128. Count-based LOD: blade count falls with distance and the remaining blades are widened to compensate. No ms numbers. Wind: sine waves with Perlin noise added to time; the authors cite Horizon's wind talk.
- **Caveat:** mesh shaders are not in WebGPU, so this is background only. The article's code has inconsistent variable names, so do not copy it.

### 2.9 Zelda: Breath of the Wild grass

- **Finding:** no primary technical source found. Searches returned only fan recreations and forum guesses (for example https://forums.unrealengine.com/t/ue4-breath-of-the-wild-grass-shader-recreation-wip/123753, listing only, not read).
- **Verified:** Nintendo Life reports that Hyrule Warriors: Age of Calamity's art director said finishing the grass took about half of development time, and that Nintendo shared BotW's grass methods in detail yet the team still doubted it could reproduce them. https://nintendolife.com/news/2022/01/hyrule-warriors-age-of-calamitys-development-was-a-real-pain-in-the-grass (opened).
- **Takeaway:** grass look is an artistic-tuning sink even when the method is in hand. Budget iteration time for the look. Nothing about BotW's technique is claimed here: UNVERIFIED.

### 2.10 Flower (thatgamecompany, 2009)

- **Finding:** only marketing-level facts: about 200,000 animated blades, described as using the PS3's Cell SPUs. https://www.engadget.com/2009-03-18-flowers-power-exclusive-to-ps3-200k-grass-blades-and-counting.html (found via search; the figure comes from the search summary of this page and was not read directly, so medium confidence).
- **Takeaway:** an early precedent for "wind-driven field as the whole game" at 200k blades. No technique detail found. A SIGGRAPH archive entry exists (https://history.siggraph.org/learning/immersive-and-impressive-the-impressionistic-look-of-flower-on-the-ps3) but we did not open it.

### 2.11 Far Cry 5

- **Finding:** two relevant GDC 2018 sessions exist: "Terrain Rendering in Far Cry 5" (Jeremy Moore, GPU-compute LOD, culling and stitching of a height-field terrain; https://gdcvault.com/play/1025261/contactUs) and "Procedural World Generation of Far Cry 5" (Etienne Carrier, https://gdcvault.com/play/1025557/contactUs). Listings only. A PlayStation Blog piece says terrain humidity is reflected in the grasses and grass assets are oriented on a wind vector map: https://blog.playstation.com/2018/03/22/the-procedural-world-generation-of-far-cry-5/ (from search snippet; not opened). We found no source on Far Cry 5's per-blade rendering.
- **Takeaway:** a shipped precedent for "moisture field drives grass" and "wind vector map orients grass", on a heightfield terrain with GPU-compute LOD. UNVERIFIED beyond the listings.

### 2.12 God of War (2018) wind and vegetation

- **URLs:** https://80.lv/articles/santa-monica-studio-showed-how-interactive-wind-and-vegetation-were-made-for-god-of-war (opened); listings https://gdcvault.com/play/1025972/Wind-Simulation-in-God-of and https://gdcvault.com/play/1026036/Interactive-Wind-and-Vegetation-in (from search results, not opened).
- **Type and trust:** secondary summary; low detail.
- **Says:** the team wanted wind direction and speed variation readable by the player and rejected "if wind, then wiggle". Wind uses a fluid simulation with "wind motors" and "wind receivers", plus character collision and LODs. No numbers.
- **Takeaway:** wind legibility as a design goal (the player can read a gust front crossing a field) matches our sea-of-gold goal.

### 2.13 Unreal Engine 5.7: Nanite Foliage (2025)

- **URL:** https://dev.epicgames.com/documentation/en-us/unreal-engine/nanite-foliage (opened).
- **Type and trust:** official docs; high for facts, but the feature is experimental.
- **Says:** three parts: Assemblies (up to 65k part instances each), Voxels (clusters of up to 128 bricks of 4 x 4 x 4 voxels, used when voxel simplification error is lower than triangles), Skinning (bone-driven animation, about 0.1 ms GPU for 100,000 updating bones). Witcher 4 demo: 500k instances of dozens of tree variants; one tree 41 million triangles; one asset 3.5 GB down to about 29 MB with assemblies. Epic says to use caution when shipping with it. The Dynamic Wind plugin supports a global wind direction only, with no near-field physics and no collision.
- **Takeaway:** the state of the art for hero trees, not for prairie grass. Its wind is weaker than GoT's shipped system. The voxel-at-distance idea (a normal distribution per voxel) is the nearest thing to a principled far-field representation, but it is built around authored meshes and is not usable for us. UE 5.7 release coverage also calls PCG production-ready (https://www.unrealengine.com/news/unreal-engine-5-7-is-now-available, search snippet only).

### 2.14 Ark: Survival Ascended foliage interaction (GDC 2024)

- **URL:** https://gdcvault.com/play/1034799/Technical-Artist-Summit-GPU-Based (listing opened; slides not).
- **Says:** Mark Mihelich and Patrick Schuler (Studio Wildcard) describe a GPU force-injection system that writes forces from players, NPCs, weapons and effects into volumetric render targets, so many Nanite trees and grass respond in real time; includes dynamic memory allocation.
- **Takeaway:** the same structure as our trample field: inject forces into a texture or volume, plants sample it.

### 2.15 Community implementations that cite GoT (secondary)

Trust: forum or blog; useful only as sanity checks.
- Hashnode post quoting 83,000 blades and 2.5 ms (preview only): https://hashnode.com/posts/what-we-can-learn-from-grass-in-ghost-of-tsushima-renders/69e130b2ffbb787634eb9ef4. We trust the numbers because they match the primary transcript.
- A GoT-math experiment reporting 500k blades at 60 fps on an M3 Air: https://x.com/emportent/status/2047687198795858379 (search-result text only; one anonymous claim).
- A forum claim, seen in search results, that GoT makes blades "twice as wide for half as many blades" at distance does not match the primary transcript (tile size doubles at constant blade count, three of four blades dropped). Treat it as a paraphrase error. The AMD article does use a widen-to-compensate scheme, and GoT does fatten edge-on blades.
- Reimplementations (not opened): https://github.com/2Retr0/GodotGrass, https://cainrademan.github.io/Unity-Grass/, https://github.com/harlan0103/Grass-Rendering-in-Modern-Game-Engine (the last one opened; it adds nothing beyond the talk).

---

## 3. Open questions

1. **GoT numbers we lack.** Render-tile edge length in meters, blade width and height ranges, and the count of artist parameters. No public deck found. If Matt has a GDC Vault login, the slides would settle it; otherwise we derive our own values by measurement.
2. **The "altera" blog.** The talk credits a post on procedural grass rendering as the source of the "fold verts into two blades for short grass" idea. We could not identify it; the Jahrmann and Wimmer paper and the AMD article are related but are not it. We need the spelling and URL.
3. **How many visible blades do we need for a sea of gold?** GoT renders about 83k and still reads as full. Our prairie wants a flatter, longer view. Measure blades per screen pixel at 50 m, 200 m and 1 km on a WebGPU target, and find where the far-field texture should take over.
4. **WebGPU specifics.** GoT relies on indirect instanced draws, compute-written draw args and vertex-ID-driven geometry. Does three.js WebGPURenderer with TSL expose indirect instanced draws and storage-buffer counters without vertex buffers? Flag for the integration lane.
5. **Wind legibility at prairie scale.** Gusts that read as traveling waves need spatial coherence across kilometers. Is scrolled Perlin enough, or do we want a second, slower, longer-wavelength layer plus vorticle-like local gusts? Hand to the wind lane.
6. **Shadow proxy for open terrain.** GoT's dithered terrain-height shadow proxy needs a shadow-map pipeline we can reproduce in TSL. What is the cheapest readable grass shadow under a low sun? Do we need grass shadows at all if self-shadow is a baked AO ramp?
7. **Gloss and glint control.** With gold-tipped blades and a low sun, is distance-faded gloss plus clump-normal lerp enough, or do we need pre-filtered normal variance (Toksvig-style)? Needs an experiment, not a source.
8. **Overdraw numbers.** No source gave a quad-overdraw or rasterizer-efficiency figure. Measure fragments per pixel for 7-vertex versus 15-vertex blades on our target hardware.
9. **Gameplay queries.** GoT quantizes grass height to constants for stealth. If we ever need "is the player hidden", define a coarse field and never read per-blade data.
10. **Decoupling LOD from tile size.** GoT's stated regret. We could use a continuous density function (blade count by distance, a stochastic keep test on a hashed blade id, then widen survivors) instead of fixed 4:1 steps. Needs a popping test.
11. **Unread talks worth a second pass** (listings only so far): God of War wind and vegetation, Far Cry 5 terrain, Ark foliage interaction, Flower's SIGGRAPH entry, and Matt Pullman's "Samurai Landscapes" on the GoT growth systems (named in the GoT talk).
