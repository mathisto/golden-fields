# Near deciduous foliage in shipped games and engines

Lane: shipped games and engines. Question: how do games make foliage at 5-60 m look good, and what do we take for
near aspens (real branches plus 1.4 m leaf cards painted in the fragment shader, A2C on 4x MSAA, no TAA)?

Method note. Primary sources for near-foliage shading are thin: most GDC Vault pages are paywalled and the large
studios (Rockstar, CD Projekt, Ubisoft) published little on leaf shading. Every claim below carries a link. Items
marked UNVERIFIED are things we know from folklore or a search snippet but could not confirm in a readable source.
Fetched = we read the page. Snippet = only a search-result summary.

## 1. CryEngine / Crysis (the best primary source we have)

Source: [GPU Gems 3 ch. 16, Sousa, "Vegetation Procedural Animation and Shading in Crysis"](https://developer.nvidia.com/gpugems/GPUGems3/gpugems3_ch16.html) (fetched).

- Geometry: alpha-tested leaf cards on branch geometry; grass uses alpha blend. A test-plus-blend two-pass approach
  was tried and rejected as poor quality per cost.
- Shading is split: foliage per-pixel, grass fully per-vertex (fill rate), trunks plain Lambert plus Phong.
  All lighting in world space.
- Two-sided foliage: front face uses the normal plus Phong. Back face flips the normal, uses a wrapped diffuse
  `saturate(dot(-N,L)*0.6+0.4)` and adds a view-dependent term (`pow(E.L, 4)`) with an artist weight. That is the
  cheap translucency: light seen through the leaf when looking toward the sun.
- Translucency also multiplies N.L and E.L by an artist-painted "subsurface" texture (about 128x128) holding
  thickness, veins and inner branches.
- AO: baked into vertex color alpha, applied last. Ambient is a hemisphere term, `lerp(0.5, 1, N.z*0.5+0.5)`.
- Vertex color channels drive animation: R edge stiffness, G per-leaf phase offset, B overall leaf stiffness, A AO.
- Wind: main bending displaces XY by height and renormalizes to a sphere. Detail bending uses four smoothed triangle
  waves (cubic `x*x*(3-2x)`) with frequency multipliers 1.975, 0.793, 0.375, 0.193. Two waves drive leaf-edge motion
  along the normal, two drive branch and leaf up/down flutter.
- Aliasing: alpha test gives hard edges. A2C was not available on the hardware then. Crytek instead ran a depth-based
  edge-smoothing post pass, which "works only on opaque geometry", so it does not help alpha-tested leaves.
- Press note only (not technical): [PC Gamer](https://www.pcgamer.com/games/crytek-went-so-overboard-on-the-crysis-tech-it-created-a-whole-blushing-system-implemented-nose-shadows-and-sent-devs-to-photograph-leaves-in-haiti-to-get-the-translucency-right-we-went-over-bonkers-on-this-one) says devs photographed real leaves for translucency (snippet).

## 2. SpeedTree (Unity-owned; Witcher 3, many others)

Sources: SpeedTree Modeler 10 docs, fetched or snippet as noted.

- Geometry: leaves are authored as leaf meshes (single leaves or batched), cards (clusters of leaves painted on a
  quad, via the [card generator](https://docs.unity.com/en-us/speedtree-modeler/10/card-generator-properties)) and
  fronds. Real-time trees mix them by LOD. How many leaves per card is an art choice (UNVERIFIED as a standard).
- Normals are the main lever. The
  [lighting page](https://docs.unity.com/en-us/speedtree-modeler/10/lighting-leaves-and-fronds) (fetched) says the
  Modeler rewrites vertex normals of leaves and fronds. "Global lighting" is the real-time default since Modeler 9.4.0
  and edits many generators at once. Normals can be relative to the model's anatomy.
- From the
  [leaf generator](https://docs.unity3d.com/speedtree-modeler/manual/leaf-generator-properties.html) and
  [card generator](https://docs.unity.com/en-us/speedtree-modeler/10/card-generator-properties) docs (snippet):
  global smoothing points normals along the vector from a reference point (crown center) to the leaf, giving a smooth
  lighting gradient across the crown. Local smoothing uses a point along the parent branch, giving a staggered
  gradient. A "Puffiness" slider blends toward a sphere around the leaf pivot. A "Range" clamp stops leaves getting
  straight-down normals. On cards, a Generation value of 1.0 aligns each normal with anchor-to-vertex.
- Caveat on pure spherical normals: backsides can look wrong, and a blend of sphere normal and flat normal is the
  usual compromise
  ([Polycount](https://polycount.com/discussion/comment/2757319), [UE forum](https://forums.unrealengine.com/t/leaves-cards-too-flat/74192), both snippets).
- Wind ([Modeler wind docs](https://docs.unity.com/en-us/speedtree-modeler/10/wind-games), snippet): layered. Global
  sway (slowest, usually the only layer on the trunk), per-level branch sway through a branch hierarchy, then leaf
  ripple (vertices oscillate, cheap, noise-driven in Games mode) and leaf tumble (rotates whole leaves about their
  anchor, "significantly more expensive"). Games mode is the preferred real-time wind from v9.
- Subsurface in Unity HDRP: transmission via a diffusion profile plus a thickness map
  ([HDRP docs](https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@17.2/manual/skin-and-diffusive-surfaces-subsurface-scattering.html),
  [SpeedTree HDRP note](https://store.speedtree.com/?p=461728), snippets). A forum thread reports SpeedTree 8
  subsurface is heavy and hard to tune ([Unity forum](https://discussions.unity.com/t/speedtree-8-shaders-incorrect-lighting-when-not-using-ss/768111), snippet).
- GPU Gems 3 ch. 4
  ([Next-Generation SpeedTree Rendering](https://developer.nvidia.com/gpugems/GPUGems3/gpugems3_ch04.html), snippet)
  stresses smooth per-vertex normals for silhouettes, but that is about trunks and fins, not leaves.

## 3. Horizon Zero Dawn (Guerrilla)

Primary talk: Gilbert Sanders, ["Between Tech and Art: The Vegetation of Horizon Zero Dawn", GDC 2018](https://www.gdcvault.com/play/1025530)
(paywalled; slides not found). We only have an unofficial machine transcript
([cnblogs mirror](https://www.cnblogs.com/cainiao001/p/10635721.html), fetched). It is garbled, so treat numbers as
UNVERIFIED; the qualitative points are consistent.

- Foliage is planes (cards), triangle counts crushed hard, authored from baked high-res branch and leaf sculpts and
  SpeedTree data converted to vertex data by an in-house tool.
- Normals on card geometry: the shader uses the absolute value of the vertex normal, so no normal faces away from the
  camera. Grass normals are biased toward up to hide the flat cards.
- Translucency comes from vertex alpha plus a texture-controlled amount. Specular F0 fixed at 4%. Precomputed AO in a
  vertex channel. Base textures averaged to one color per object and tinted.
- Wind: a global 3D wind field, highest resolution near the player. Trees have three levels: trunk by height, branches
  by distance from trunk, leaves small-scale. Vertex colors store per-object phase and AO.
- LOD can strip shader features per tier (no animation in distant trees). Alpha test in the depth-only pass was
  called out as expensive.
- Shadows: vegetation only in cascades 0 and 1, with a fixed shadow LOD per cascade (not per distance) to avoid popping;
  shadow casters are separate, cheaper geometry.

## 4. Ghost of Tsushima (Sucker Punch)

- Grass is GPU-generated blades ([GDC 2021 Wohllaib](https://gdcvault.com/play/1027214/contactUs), snippet). That talk is
  grass, not tree canopy.
- Wind is a global vector whose magnitude varies by time-varying Perlin noise (gusts), with vorticle particles for
  swirling and local disturbances ([Game Developer](https://gamedeveloper.com/design/using-vorticles-to-simulate-wind-in-i-ghost-of-tsushima-i-), fetched). No tree-leaf figures given.
- Tree canopy shading and LOD: not found. UNVERIFIED anything specific. The wind talk
  ([Rockenbeck, GDC 2021](https://gdcvault.com/play/1027350/Blowing-from-the-West-Simulating)) is the place to look
  but is paywalled.
- Ghost of Yotei coverage ([80.lv](https://80.lv/articles/sucker-punch-breaks-down-tech-that-brought-ghost-of-y-tei-s-world-to-life), fetched) has nothing on foliage rendering.

## 5. Red Dead Redemption 2 (Rockstar)

Nothing technical on tree shading is public that we could find. A fan graphics study exists
([imgeself](https://imgeself.github.io/posts/2020-06-19-graphics-study-rdr2), snippet; foliage content not seen) and
the SIGGRAPH 2019 talk by Bauer covers clouds, shadows and volumetrics, not leaves
([summary](https://dtf.ru/id17412/62607-kak-v-red-dead-redemption-2-ustroeny-vizualnye-effekty), snippet).
Leaf cards, normals, translucency, LOD: UNVERIFIED. Do not cite RDR2 techniques as fact.

## 6. Far Cry 4/5/6 (Ubisoft Dunia)

- Far Cry 4: improved lighting and vegetation, plus "flip quad" supersampling, per the
  [GDC 2015 talk listing](https://gamedeveloper.com/programming/see-the-world-of-i-far-cry-4-i-deconstructed-at-gdc-2015)
  (fetched; no technique detail). What flip quad does exactly: UNVERIFIED.
- Far Cry 5: [SIGGRAPH 2018 Advances deck](https://www.advances.realtimerendering.com/s2018/The%20Challenges%20of%20Rendering%20an%20Open%20World%20in%20Far%20Cry%205%20(With%20Notes).pdf)
  exists but our fetch failed (over 10 MB). We did not read it. Foliage content: UNVERIFIED.
- Far Cry 6 lists tree bending and dynamic wetness on vegetation
  ([Ubisoft](https://www.ubisoft.com/en-us/company/how-we-make-games/technologies/articles/simulating-tropical-weather-in-far-cry-6), snippet).

## 7. The Witcher 3 (REDengine 3)

Used SpeedTree middleware ([80.lv interview](https://80.lv/articles/the-witcher-3-interview-a-deeper-look-into-redengine-3/), snippet).
The [SIGGRAPH 2015 talk](https://history.siggraph.org/learning/the-rendering-features-of-the-witcher-3-wild-hunt)
exists but we did not read its content. Leaf shading specifics: UNVERIFIED. Treat it as "SpeedTree defaults" (section 2).

## 8. Unreal Engine 4/5

- Two Sided Foliage shading model (UE 4.7): a cheap subsurface model for thin leaves, needs light to read, typically
  with Masked blend ([UE forum, snippets](https://forums.unrealengine.com/t/foliage-shading-in-4-7/17527/10)).
  Forum diagnosis for sparkle on thin masked cards: the foliage shading model on sub-pixel leaves, contact shadows, or
  shadow-cache/TSR interaction
  ([thread](https://forums.unrealengine.com/t/the-leaves-of-the-plant-model-are-twinkling/2845231), snippet, community
  opinion not Epic).
- Nanite Foliage (experimental, 5.9) ([Epic docs](https://dev.epicgames.com/documentation/en-us/unreal-engine/nanite-foliage), fetched):
  - No alpha masking, no WPO wind, no LOD meshes. Real triangle leaves, repeated parts (branches, fronds) instanced as
    micro-instances (Nanite Assemblies, up to 65k per assembly).
  - Distance LOD: clusters become near-pixel voxels (4x4x4 bricks), so the tree stays volumetric without billboards.
  - Normals: each voxel stores a normal distribution, one normal picked stochastically per pixel into the GBuffer;
    full-distribution shading planned. That is a principled version of "spherical crown normals".
  - Wind: skinned bone hierarchy (about 0.1 ms for 100k bones), stops below a screen-size threshold.
  - Shadows: animation off for distant trees to keep virtual shadow maps cheap.
  - Translucency: not covered by the page. The Witcher 4 demo is the showcase
    ([PC Gamer](https://www.pcgamer.com/hardware/the-witcher-4s-leafy-glory-is-all-down-to-epics-nanite-foliage-and-largely-so-is-the-fact-it-can-run-ray-traced-at-60-fps-on-a-lowly-ps5), headline only).
- Electric Dreams / PCG trees: searched, no usable source found. UNVERIFIED.

## 9. Cross-cutting anti-shimmer practice (not tied to one game)

- Alpha-to-coverage is the standard answer for alpha-tested leaves without TAA, but mip levels lose alpha coverage so
  leaves thin out with distance. Fix: rescale alpha per mip to preserve test coverage
  ([Castano, Computing Alpha Mipmaps](https://ludicon.com/castano/blog/articles/computing-alpha-mipmaps/), snippet) and
  sharpen A2C alpha with screen derivatives
  ([Golus, Medium](https://bgolus.medium.com/anti-aliased-alpha-test-the-esoteric-alpha-to-coverage-8b177335ae4f), fetch 403, from search summary only).
- Hashed alpha testing is the stochastic alternative, but needs temporal accumulation to look clean
  ([Wyman and McGuire 2017](https://research.nvidia.com/sites/default/files/pubs/2017-02_Hashed-Alpha-Testing/Wyman2017Hashed.pdf), snippet). Not a fit without TAA.
- Our cards paint leaves procedurally in the fragment shader, so there is no mip chain to lose coverage. The shimmer
  risk is instead sub-pixel ellipse aliasing. The same remedy applies: fade the high-frequency leaf pattern toward
  a smooth coverage value by pixel footprint (our inference, not a quoted source).
- Wind-induced shimmer: Crysis and SpeedTree both keep fine leaf motion (ripple, edge bend) small and normal-axis
  based, with per-leaf phase from vertex data. Whole-leaf tumbling is the expensive, shimmer-prone layer.

## What this means for us

Ranked by expected visual payoff for near aspens, given no TAA, WebGPU/TSL, painted-leaf cards.

1. **Crown-center (bent) normals on cards, blended with the card normal.** SpeedTree global lighting, "Puffiness",
   Nanite normal distributions, Horizon's abs-normal. Set each card's normal from crown center to the card, then lerp
   with the geometric normal (about 60-80% crown). Single biggest fix for "card-like and flat": it makes the whole
   crown shade as one rounded volume with a light-to-dark gradient instead of 1.4 m flat planes. Clamp the vertical
   range so undersides do not point straight down. Sources: sections 2, 3, 8.
2. **Two-sided foliage with back-face transmission.** Crysis wrapped diffuse plus `pow(E.L,4)` view term on the back
   face; Unreal Two Sided Foliage. Gives the glowing backlit green-gold that aspens are known for, and cures "too
   dark". Add a per-leaf thickness variation from the painted pattern in place of Crysis's subsurface texture. Source: section 1.
3. **Baked or analytic AO in a per-vertex channel, strongest toward crown center and low branches.** Crysis (vertex
   alpha) and Horizon (precomputed AO channel). Cheap, and it restores depth and self-shadowing that no shadow map
   will give at leaf scale. Compute at build time from crown radius and card height. Sources: sections 1, 3.
4. **Fade the leaf pattern by footprint, keep A2C, sharpen with derivatives.** No TAA means we must kill sub-pixel
   detail ourselves. Replace the two ellipse grids with a coverage value once leaf ellipses drop below about 1.5
   pixels, and use the derivative-sharpened A2C alpha. Sources: section 9 (Castano, Golus; inference for painted leaves).
5. **Layered, small-amplitude wind driven by vertex data.** Three layers, as in Crysis, SpeedTree and Horizon: trunk
   sway by height, branch sway by branch depth, leaf flutter as per-card ripple with a per-card phase (Crysis green
   channel). Keep leaf flutter on the card normal axis and low amplitude; avoid whole-card rotation (the costly,
   shimmering layer). Aspen leaves flutter at higher frequency than most trees, so push the flutter frequency up
   (our inference; the numeric frequency set 1.975/0.793/0.375/0.193 is Crysis's, from section 1). Sources: sections 1, 2, 3.
6. **Shade variation per card and per leaf (hue and value jitter, tint toward the average color).** Horizon averages
   textures to one color and tints; this keeps near trees from reading as one flat green. Pair with a subtle sky
   hemisphere ambient (Crysis `N.z` lerp) so crown tops and sides differ. Sources: sections 1, 3.
7. **Shadow strategy: separate cheap casters, fixed shadow LOD per cascade.** Horizon renders vegetation only in the
   first two cascades with fixed shadow LOD to avoid popping. Do the same for aspen shadow maps and let normals plus AO
   carry detail at leaf scale. Source: section 3.
8. **Hold back from: Nanite-style voxels or per-leaf geometry, full SSS, whole-leaf tumble.** Nanite Foliage is
   experimental even in Unreal 5.9 and depends on a GPU-driven cluster pipeline we do not have. SpeedTree 8
   transmission is reported heavy. Revisit real leaf geometry only for the nearest ring (under about 10 m) if cards
   still fall short after items 1-4.

Open gaps worth a follow-up lane: the Sanders slides or video (HZD vegetation), Rockenbeck's wind talk (Ghost of
Tsushima), the Far Cry 5 deck (fetch with a larger limit), Witcher 3 SIGGRAPH deck, and any Naughty Dog or Insomniac
foliage talks we did not search.
