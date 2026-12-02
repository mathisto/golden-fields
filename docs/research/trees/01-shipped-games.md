# Trees: how shipped games render forests at scale

Lane 1 of 6. Researched 2026-12-02.

Method note. We used WebSearch and WebFetch. Each claim below cites a page we opened in this session, unless it is marked UNVERIFIED (search snippet or secondhand coverage only).

- **Read in full or in part:** GPU Gems 3 chapters 6 and 16; SpeedTree runtime and Modeler 10 pages (LOD, wind, GPU performance, Games and VFX wind); Epic's Nanite Foliage docs; PlayStation Blog posts on Tsushima, Yotei, Far Cry 5 and Witcher 4; 80.lv on Impostor Baker and on Horizon placement.
- **Too large for WebFetch (10 MB limit), not read:** the Guerrilla GDC 2017 placement deck, Serious Sam 4 (GDC 2019), the Far Cry 5 SIGGRAPH 2018 notes, and the Frostbite BF3 GDC 2012 deck.
- **Blocked (HTTP 403):** Epic's Fortnite Nanite Chapter 4 blog and the UE 5.7 release notes.
- **Opened but empty:** the Impostor Baker post on shaderbits.com (navigation only).
- **Gated or listing-only:** GDC Vault pages, which showed overviews or required login.
- **Not found:** an RDR2 vegetation talk. The Rockstar "rockstar-files" pages are speculative and we did not use them.
- **Secondhand only:** Digital Foundry analysis of the Witcher 4 demo, the Ghost of Tsushima grass numbers, and leaf-normal practice.

## 1. Top findings

1. **Near 3D, mid impostor, far terrain is the shipped pattern.** Serious Sam 4 layers its renderer as bare terrain, forest impostors, near trees, plants, then grass; far forest is splatted into the terrain material beyond impostor range (slide summary via [GDC Vault listing](https://gdcvault.com/play/1025815) and [GPUOpen PDF, unread](https://gpuopen.com/gdc-presentations/2019/gdc-2019-agtd2-4-million-acres-serious-sam-4.pdf); secondhand, UNVERIFIED). For our bluffs seen at 5 km, a terrain-side representation is the cheap end of the chain.

2. **SpeedTree's real-time wind gives independent motion to only one or two branch levels.** The Games wind page says this is "for performance reasons," with trunks usually driven by shared motion. Speed ordering is shared < branch < leaf. Source: [SpeedTree Modeler 10, Games wind](https://docs.unity.com/en-us/speedtree-modeler/10/wind-games). This maps directly to aspen: a few big stems move, and the leaves carry the flutter.

3. **Bend weights live in vertex color, and a few shader terms carry the look.** Crysis (GPU Gems 3 ch. 16) uses R = leaf edge stiffness, G = per-leaf phase, B = leaf stiffness, A = baked AO. It replaces sine with a smoothed triangle wave, and uses a painted low-res subsurface map to drive back-lighting. Source: [GPU Gems 3, ch. 16](https://developer.nvidia.com/gpugems/GPUGems3/gpugems3_ch16.html). We would generate these weights from the seed rather than paint them.

4. **Overdraw, not triangles, is the forest limit to plan for.** SpeedTree's GPU guidance says overdraw "can grow quickly in dense forests," to trim interior leaf triangles, keep leaf shaders minimal, and render front to back. Source: [SpeedTree runtime, GPU performance](https://docs.unity.com/en-us/speedtree-runtime-sdk/10/gpu-performance). At 5120x1440 this argues for cards with few layers and a cap on alpha passes.

5. **Forest LOD is the largest single frame-rate lever, and billboard count grows fast with distance.** The same page: "No other single adjustment will impact the frame rate as much as scaling the LOD parameters down." Billboards "grow exponentially with draw distance." Source: same page. We should expose a draw-distance scalar early and measure the instance count it produces.

6. **Octahedral impostors are the mature far-tree answer, and Fortnite used them.** Ryan Brucks' Impostor Baker lays out views in an octahedral layout, which the article says uses texture space better than the older UE4 method. Its billboard mode is a 3x3 frame set (8 side views and 1 top). Smooth parallax needs "significantly more than 9 frames." Impostors sit inside Fortnite LOD actors. Source: [80.lv, Impostor Baker for UE4](https://80.lv/articles/impostor-baker-for-ue4/). Blending the three nearest views is the usual smoothing step (UNVERIFIED, [Zucconi shader showcase](https://www.alanzucconi.com/2018/08/25/shader-showcase-saturday-7/) snippet only).

7. **Nanite Foliage's far representation is voxels, not impostors, and it is marked experimental.** Epic's page describes voxelizing clusters into at most 128 bricks of 4x4x4 voxels, used only when that gives lower error than triangles. Voxel clusters use a separate raster shader and are sorted front to back. Source: [Epic docs, Nanite Foliage](https://dev.epicgames.com/documentation/unreal-engine/nanite-foliage). Note the version conflict: this page calls the feature "an experimental set of Unreal Engine 5.9 systems," while search coverage says 5.7 (UNVERIFIED). Stated limits: masked materials "don't work well," WPO is a poor fit, and dynamic wind is global direction only.

8. **Wind through bones, not WPO, is Epic's explicit choice for Nanite.** Epic says WPO forces conservative bounds and adds overdraw, and that bone hierarchies keep cluster bounds tight. Source: same Epic page. This supports our approach of computing bend in a shader from a seed, provided our cull bounds include the sway amplitude.

9. **GPU-driven instance processing at Yotei scale: over a million items culled to about 60,000.** Sucker Punch says distant mountains hold "over one million trees, rocks, and bushes," culled "down to about sixty thousand" for G-buffer rendering. Compute handles occlusion culling, allocation, and draw-record filling; the CPU only assembles command lists. Source: [PlayStation Blog, Ghost of Yotei tech deep dive](https://blog.playstation.com/?p=411201). This is the closest published match to our compute-culled, indirect-draw design.

10. **Tsushima replaced per-tree particle systems with one biome-driven system.** The shared wind inputs drive trees, grass, and cloth. The gust noise used on grass was reused on trees and bushes so they moved together. A biome map let one camera-following particle system replace "hundreds of grown systems" in typical places. Source: [PlayStation Blog, Ghost of Tsushima VFX (Matt Vainio)](https://blog.playstation.com/?p=345372). This is the "fields, not agents" pattern in a shipped title.

11. **Far Cry 5 places vegetation from species rules that compete for ground.** Each species has growing conditions; where several match, they compete. Forests are denser on north slopes because the soil stays humid. Grass orientation follows a wind vector map. Source: [PlayStation Blog, Far Cry 5 procedural world](https://blog.playstation.com/2018/03/22/the-procedural-world-generation-of-far-cry-5/). Our moisture and wind fields could do the same job for aspen bluffs and shelterbelts.

12. **Crown shading by sphere-shaped normals is an artist workaround, not a documented engine feature.** Practitioners rewrite leaf normals toward a proxy sphere so a crown shades as one soft volume; a forum tip suggests a cone-like variant so underside normals do not point down (UNVERIFIED, [Unreal forums thread](https://forums.unrealengine.com/t/spherical-normals-for-trees-blender/98732) and [Superhive add-on](https://superhivemarket.com/products/foliage-prep), search snippets only). Pair this with bent normals and AO; a bent normal is the average unoccluded direction ([Klehm et al., TU Delft](https://publications.graphics.tudelft.nl/rails/active_storage/blobs/redirect/eyJfcmFpbHMiOnsibWVzc2FnZSI6IkJBaHBBb2tLIiwiZXhwIjpudWxsLCJwdXIiOiJibG9iX2lkIn19--cbea9875cddf8ade0f43981a43487a4956718496/Bent%20Normals%20and%20Cones%20in%20Screen-space.pdf), UNVERIFIED beyond snippet).

## 2. Per source

### SpeedTree (Unity/IDV), runtime and Modeler 10
- **Wind hierarchy (VFX mode):** up to four discrete branch levels, trunk usually on shared motion, two leaf groups (foliage and rigid, e.g. fruit), fronds share one group. Leaf curves should rise faster than branch curves. VFX wind "isn't currently supported in any real-time engines." Source: [SpeedTree Modeler 10, VFX wind](https://docs.unity.com/en-us/speedtree-modeler/10/wind-vfx).
- **Wind (Games mode):** one or two independent branch levels, "for performance reasons." Ripple motion moves leaf vertices along normals with noise. Gusts can be forced; the page gives no numeric defaults. Source: [SpeedTree Modeler 10, Games wind](https://docs.unity.com/en-us/speedtree-modeler/10/wind-games).
- **LOD state:** a float from 1.0 (full wind, geometry, effects) down to 0.0 (lowest 3D), then 0.0 to -1.0 is the billboard fade, ending with the 3D model no longer drawn. With alpha-to-coverage the fade is smooth. Source: [SpeedTree runtime, LOD](https://docs.unity.com/en-us/speedtree-runtime-sdk/10/level-of-detail).
- **Per-vertex LOD hints:** branches and fronds lerp between a full and a reduced position using a CPU LOD value; leaf cards shrink or grow per vertex, with fewer, larger leaf instances at distance. Same source.
- **Billboards:** the shader selects one image by camera azimuth combined with instance rotation. Billboards take dynamic lights, with no baked lighting. An overhead billboard cross-fades in at high camera angles and casts better shadows. Same source.
- **GPU guidance:** prefer few unique models (the example is 3 to 5 models randomly scaled and rotated), trim interior leaf triangles, keep leaf shaders minimal, use a depth pre-pass when cascaded shadows are on, and keep billboard draw distance short. Source: [SpeedTree runtime, GPU performance](https://docs.unity.com/en-us/speedtree-runtime-sdk/10/gpu-performance). No numeric budgets are given.
- **Transfer:** the hierarchy and the one-or-two-level wind rule fit aspen directly. The billboard fade and the leaf-count drop at distance are the model for our bluff-to-impostor handoff. We would build our own generator, since the SDK is not ours.

### Epic Games, Nanite Foliage (UE 5.9 docs, experimental)
- **Parts:** Assemblies (reusable branches or fronds, up to 65k part instances), Voxels (distance representation), Skinning (bones instead of WPO). Source: [Epic docs, Nanite Foliage](https://dev.epicgames.com/documentation/unreal-engine/nanite-foliage).
- **Voxels:** clusters voxelized into bricks of at most 128 4x4x4 bricks; used only when lower error than triangles; separate raster permutation; normals stored as a per-voxel distribution and sampled stochastically per pixel.
- **Numbers on the page:** a sample tree with 41 million triangles, 12 part types, 2,160 part instances, and 850 bones; the largest tree's asset dropped from 3.5 GB to about 29 MB; a 500k-instance demo of dozens of tree variants; 100,000 bones update in about 0.1 ms on the GPU; skinning stops below 0.1 screen size by default.
- **Limits:** masked materials are expensive; WPO is a poor fit; Virtual Shadow Map cost means animation should be off at distance; dynamic wind is global direction only, with no collision.
- **Transfer:** the voxel idea (a volume-preserving far form) is worth a prototype, but it is a UE-only, experimental path. Our Godot port makes it a non-starter as a dependency. The bone-based wind and bounds argument is portable.

### Epic Games, Fortnite Chapter 4 Nanite blog
- Not read. The page returned HTTP 403. The search snippet says Epic's early experiments used masked materials and cards for trees (UNVERIFIED).

### Ryan Brucks, Impostor Baker and octahedral impostors (Epic / Fortnite)
- **Source read:** [80.lv, Impostor Baker for UE4](https://80.lv/articles/impostor-baker-for-ue4/). Modes: full sphere, upper hemisphere, traditional billboards. Octahedral layout. Billboard shader options: dither, pixel depth offset, POM. Tree impostors are built into LOD actors in Fortnite.
- **Original post:** [shaderbits.com/blog/octahedral-impostors](https://shaderbits.com/blog/octahedral-impostors) opened but returned no article text. Secondhand summaries say it covers impostors "in Fortnite and Unreal Engine" (UNVERIFIED).
- **Transfer:** an octahedral bake is code-generable: render the seed-defined tree from N directions into an atlas, then sample it in a shader. This fits "no painted textures" if the bake is a pass in our own code. Open question: the view count and atlas size needed for aspen clumps, which have a strong top-down silhouette.

### Guerrilla Games, Horizon Zero Dawn (GDC 2017 placement; GDC 2018 vegetation)
- **Placement deck (GDC 2017, Jaap van Muijden):** [GPU-based procedural placement PDF](https://www.guerrilla-games.com/media/News/Files/GDC2017_VanMuijden_GPUBasedProceduralPlacementInHorizonZeroDawn.pdf). Not read; over the 10 MB limit. A secondhand 80.lv write-up (Jan 2020) confirms the talk moved placement from CPU to real time, with artist logic graphs, and gives no numbers ([80.lv](https://80.lv/articles/real-time-procedural-placement-in-horizon-zero-dawn/)).
- **Vegetation talk (GDC 2018, Gilbert Sanders, "Between Tech and Art"):** [GDC Vault, 1025530](https://www.gdcvault.com/play/1025530). Only the overview was reached. A third-party transcript is not reliable (UNVERIFIED).
- **Transfer:** the GPU-placement pattern is the one we already use. Ask for the slides before we copy any number.

### Sucker Punch, Ghost of Tsushima (PlayStation Blog, Matt Vainio)
- Grass: the first approach, particle displacement in overlapping arcs, "looked wrong on trees and bushes and cost more than the budget allowed." The second uses two procedural gust layers, a scrolling noise and a terrain-scrolling detail texture. Source: [PlayStation Blog, Tsushima](https://blog.playstation.com/?p=345372).
- Trees: plants are rigged with joints that respond to local wind speed; trunks and branches have separate controls; layered noise adds ripples on leaves. Same source.
- Leaves: "tens of thousands of leaves on screen" as discs that rotate on ground contact. Same source.
- Not covered in the article: GPU or compute use, LOD, and tree shadows.
- Search-only, UNVERIFIED: GDC 2021 "Procedural Grass in Ghost of Tsushima" (Eric Wohllaib, [GDC Vault 1027214](https://gdcvault.com/play/1027214/contactUs)) and "Blowing from the West" (Bill Rockenbeck, [GDC Vault 1027350](https://gdcvault.com/play/1027350/Blowing-from-the-West-Simulating)). A secondhand Hashnode post claims about 83,000 blades at 2.5 ms; we could not verify it.

### Sucker Punch, Ghost of Yotei (PlayStation Blog, Adrian Bentley)
- Distant mountains: over a million trees, rocks, and bushes culled to about 60,000 for G-buffer rendering. Compute handles culling, allocation, and draw records; the CPU reads back only what it needs for command lists. Source: [PlayStation Blog, Yotei tech deep dive](https://blog.playstation.com/?p=411201).
- Loads only the mips and mesh LODs needed for the first frame, one read per element. Same source.
- Procedural-assisted authoring creates the instance data. Same source.
- Tree wind parameters, LOD distances, and draw distance numbers are not given.

### Ubisoft, Far Cry 5 (PlayStation Blog)
- Procedural tools in Houdini and Houdini Engine generated freshwater, cliffs, and vegetation. Biome recipes react to land features. Source: [PlayStation Blog, Far Cry 5 procedural world](https://blog.playstation.com/2018/03/22/the-procedural-world-generation-of-far-cry-5/).
- Species compete by growing condition; grass reflects humidity; grass is oriented by a wind vector map. Same source.
- The SIGGRAPH 2018 notes PDF is over 10 MB and was not read; it is the place to look for draw and LOD numbers.

### Croteam, Serious Sam 4 (GDC 2019, Alen Ladavac)
- Talk title "Four Million Acres, Seriously: GPU-Based Procedural Terrains" (listing: [GDC Vault, 1025815](https://gdcvault.com/play/1025815/Advanced-Graphics-Techniques-Tutorial-Four)). Layer order and far-forest splatting are from snippets (UNVERIFIED). Deck: [GPUOpen PDF](https://gpuopen.com/gdc-presentations/2019/gdc-2019-agtd2-4-million-acres-serious-sam-4.pdf), over 10 MB, not read.
- Map size figures from secondary sources conflict (UNVERIFIED): 16,384 km2 from PCGH, and 128x128 km from a forum relay.
- Transfer: the layer stack and GPU-generated terrain are the closest published analogue to our procedural world, which makes this deck the top priority to read in full.

### NVIDIA, GPU Gems 3 ch. 6 and ch. 16 (Crytek/Crysis, Tiago Sousa)
- **Ch. 6, GPU wind for trees** ([link](https://developer.nvidia.com/gpugems/GPUGems3/gpugems3_ch06.html)): wind as a 2D vector field, per-branch data (origin, axis, stiffness, parent). Each vertex is skinned with its own branch and the one above. Branch and leaf motion are blended from periodic and noise functions. The method is "not physically accurate." Cost table is ambiguous in extraction, so no number is quoted.
- **Ch. 16, Crysis vegetation** ([link](https://developer.nvidia.com/gpugems/GPUGems3/gpugems3_ch16.html)): main bend scaled by normalized height, with the displaced position renormalized to the original radius (`vPos = normalize(vNewPos) * fLength`). Detail bend moves leaf edges and leaves up and down. Shading: wrapped diffuse for back-lit leaves, a view-dependent back term, hemisphere ambient, and a painted subsurface map that can be 128x128. Grass is per-vertex for fill rate.
- **Transfer:** the renormalized bend is cheap and keeps aspen stems from stretching. The wrapped back-light term is the practical start for leaf translucency. Both are 2008-era but still sound.

### Numbers at a glance (all from pages read in this session)
- **Yotei:** over 1,000,000 distant items in, about 60,000 out to the G-buffer. Source: [PS Blog, Yotei](https://blog.playstation.com/?p=411201).
- **Nanite Foliage sample tree:** 41M triangles, 12 part types, 2,160 part instances, 850 bones. Source: [Epic docs](https://dev.epicgames.com/documentation/unreal-engine/nanite-foliage).
- **Nanite Foliage asset size:** largest tree 3.5 GB down to about 29 MB; one tree's streaming memory in one view about 36 MB down to about 2.7 MB. Same source.
- **Nanite bone updates:** 100,000 bones in about 0.1 ms on the GPU. Same source.
- **Nanite voxel bricks:** at most 128 bricks per cluster, each 4x4x4. Same source.
- **Impostor Baker billboard:** 9 frames (3x3, 8 sides and 1 top); a 9-card cross is 72 to 81 vertices. Source: [80.lv, Impostor Baker](https://80.lv/articles/impostor-baker-for-ue4/).
- **SpeedTree unique models:** example 3 to 5 models per species, randomly scaled and rotated. Source: [SpeedTree GPU performance](https://docs.unity.com/en-us/speedtree-runtime-sdk/10/gpu-performance).
- **SpeedTree branch levels:** 1 or 2 with independent motion in Games mode; up to 4 in VFX mode. Sources: [Games wind](https://docs.unity.com/en-us/speedtree-modeler/10/wind-games), [VFX wind](https://docs.unity.com/en-us/speedtree-modeler/10/wind-vfx).
- **Crysis subsurface map:** can be 128x128 (artist-painted). Source: [GPU Gems 3 ch. 16](https://developer.nvidia.com/gpugems/GPUGems3/gpugems3_ch16.html).
- **GPU Gems 3 ch. 6 cost table:** about 38 ms for 1,000 instances (80,000 branches) on a GeForce 8800 GTX, column mapping unclear (UNVERIFIED mapping). Source: [GPU Gems 3 ch. 6](https://developer.nvidia.com/gpugems/GPUGems3/gpugems3_ch06.html).
- **Tsushima leaves:** "tens of thousands" on screen. Source: [PS Blog, Tsushima](https://blog.playstation.com/?p=345372).
- **Not found anywhere we read:** frame-time budgets for a forest, draw-call counts per forest, overdraw targets in ms, and tree shadow costs. These are the gaps to measure ourselves.

### Unreal, SpeedTree and leaf-normal practice (secondary)
- Crown sphere normals, cone variant, and bent normals: search-only, UNVERIFIED (see top finding 12).

### Rockstar (RDR2), Frostbite (BF3/BF2042), Witcher 4, Unity HDRP
- **RDR2:** no vegetation-specific GDC or SIGGRAPH talk found. Bauer's SIGGRAPH 2019 talk covers atmospherics. Not usable.
- **Frostbite:** the GDC 2012 Battlefield 3 terrain deck (QuadTree payloads, mask-driven placement of trees, rocks, and grass) is the closest. [PDF](https://media.contentapi.ea.com/content/dam/eacom/frostbite/files/gdc12-terrain-in-battlefield3.pdf) was not read. Mentioned for context only.
- **Witcher 4:** the UE 5.6 tech demo used a modular forest built with Nanite Foliage and was not gameplay (search coverage, UNVERIFIED). [PlayStation Blog](https://blog.playstation.com/?p=405351) states "lush trees with individual branches that sway in the wind" and no numbers beyond 60 fps on PS5 for the whole demo.
- **Unity HDRP:** not researched in this lane; SpeedTree-in-Unity docs above cover the Unity side.

## 3. Open questions

1. **Impostor or voxel for the far aspen?** Octahedral impostors are proven and bake from code, but they cost a bake pass and atlas memory. Nanite-style voxels are experimental and UE-only. Should we prototype a baked octahedral atlas first, and measure against a 5120x1440 frame budget?
2. **Bake from the seed or per session?** A seed-only pipeline means impostors are regenerated at load. What load-time budget do we accept for the bluff atlases?
3. **What is the aspen leaf-count budget at 1 to 5 km?** At that range, leaf flutter is sub-pixel. Do we drop leaf motion entirely past a distance, following the SpeedTree one-or-two-level rule?
4. **Can one shared wind field drive trees and grass?** Yotei and Tsushima both share one wind input across grass and trees. Can our wind field do the same without per-tree state?
5. **Overdraw cap.** What alpha or layer budget per pixel do we allow in a dense shelterbelt at 120 fps? We have no measured number yet.
6. **Shadows from distant trees.** Do the far bluffs cast shadows at all, or only near farmyard trees? This affects whether impostors need a shadow-specific card.
7. **Slides we still need.** Read in full: Guerrilla GDC 2017 placement, Serious Sam 4 (Four Million Acres), Far Cry 5 SIGGRAPH 2018 notes, and the GDC 2018 HZD vegetation talk. Each is 10 MB or gated, so we need a downloaded copy or manual reading. Per the research rule, downloads need owner approval, so please say whether we should fetch them.
8. **Version conflict on Nanite Foliage.** Epic's cached doc says 5.9 experimental, and press says 5.7. Before we cite it for a decision, we should read the current release notes.
9. **Leaf motion past a distance.** Do we switch leaves to a static or ripple-only mode at a set range, as SpeedTree does with its leaf-count drop, or keep the full wind to the horizon?
10. **Crown normals from the seed.** Can we derive a crown-sphere normal from the seed's crown radius and height, so each bluff shades as one volume without a painted proxy?
11. **Moisture-driven density.** Far Cry 5 uses humidity and aspect (north slopes denser). Do we bind aspen clump density to our moisture field and aspect, and what is the test for it?
12. **Shelterbelt rows.** Farmyard shelterbelts are rows, not clumps. Do they need their own placement rule (a line sampler with a field-driven width), or can clumps cover them?

## Candidate adoption list (for discussion, not decided)

- Adopt: the SpeedTree rule of one or two wind levels for independent motion, with shared motion on the trunk.
- Adopt: the shared gust field across trees and grass (Tsushima), so one wind input drives everything.
- Adopt: GPU culling to a small draw set with compute-side allocation (Yotei), which matches our compute pass.
- Adopt for study: octahedral impostors baked from our own code (Brucks/Fortnite), with a 9-frame budget as the first test.
- Study, do not adopt yet: Nanite voxel far forms. Experimental, UE-only, version unclear.
- Reject for now: per-tree particle systems and grown emitter placement (Tsushima's own early experience).
- Reject for now: WPO-based sway if we later want conservative bounds; prefer computed bounds from the sway amplitude.
- Measure first: overdraw in ms at 5120x1440 for a dense shelterbelt, before choosing the alpha layer cap.
- Measure first: impostor atlas memory and bake time per species, before choosing a view count.
- Watch: Nanite Foliage's move out of experimental status, since it may make a voxel far form portable to our Godot port.
- Watch: the Ghost of Tsushima and Yotei talks at GDC Vault, if we obtain their slides, for numbers we could not confirm here.
