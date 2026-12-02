# 03 Creators: YouTube, interviews, demoscene, and the AI-built three.js wave

Lane: YouTube creators, developer interviews and articles, the demoscene tradition, and the late-2026 AI-built no-asset three.js worlds.
Compiled 2026-12-01. Every claim carries a URL that was opened in this session. Anything from memory is marked UNVERIFIED.

Method notes. YouTube transcripts were pulled with yt-dlp auto-captions and read in full (timestamps below are from those captions; auto-captions garble names). X posts were read through the fxtwitter mirror (`api.fxtwitter.com`), because x.com itself returns HTTP 402. Several sites returned 403 (Codrops, besthub, GitHub blob pages) and were not read.

Trust tiers: **A** = primary (the author's own repo, docs, talk, or video), **B** = reputable secondary or a practitioner's own account, **C** = aggregator or single unverified claim.

---

## 1. Top findings

1. **The grass recipe is stable across every source: a jittered grid, one blade mesh with a curve, per-blade hash for variation, a base-to-tip gradient, and wind as a scrolling noise field.** SimonDev's reimplementation of the Ghost of Tsushima talk reaches "millions of blades" at about 1.5 ms of GPU time with exactly this recipe (SimonDev, 8:00-8:13, https://www.youtube.com/watch?v=bp7REZBV4P4). Nothing exotic is needed.
2. **Wind is a field, not an agent, and Sucker Punch said so too.** Ambient wind is one authored vector whose magnitude varies across the world with time-varying Perlin noise, which produces visible gusts rolling over grass fields (https://gamedeveloper.com/design/using-vorticles-to-simulate-wind-in-i-ghost-of-tsushima-i-). That is the "sea of gold" effect. Sucker Punch added local disturbances as opt-in inputs on top, not as simulation.
3. **A "wind lines" brightness mask sells billowing more than geometry motion does.** Woodbound's grass motion is a stock sway node, and the billowy sheen is a world-aligned noise texture panning over time and lerping between two diffuse colors (https://80.lv/articles/woodbound-making-a-living-world-with-wind-in-ue4/). For gold-tipped prairie this is probably the cheapest high-return trick: the wave is visible even when blades are tiny.
4. **Chunking makes LOD, culling and field sampling cheap.** Acerola gets LOD "for free" by dividing the field into chunks and checking chunk distance, and he found that with chunks his 1660 averaged about 100 fps over a 300 m field (Acerola, 3:15-4:55, https://www.youtube.com/watch?v=PNvlqsXdQic). Our heightfield and shared fields already want this tiling.
5. **Memory, not draw cost, was the surprise.** 7.3 million stored blades at 28 bytes each, doubled by a compaction buffer, cost 408 MB of VRAM (Acerola, 5:55-7:05, same video). The answer is to not store blades at all. Blendi's `touch-grass` block derives each blade's position, height, lean, color and kind from its world cell, so a blade is identical when you return (https://patch.gg/blendi/touch-grass). This matches "seed + code = world" and "blades never know about each other" directly.
6. **Four camera-following rings with distance-fading beat uniform LOD.** `touch-grass`: about 230,000 single 8-row blades out to 6 m, then fewer wider blades, then tufts to 120 m, then the ground itself takes the grass color; blades fade between rings at a random distance per blade so the seam never reads as a line (https://patch.gg/blendi/touch-grass).
7. **Atmosphere and color do more work for "organic" than geometry does.** Inigo Quilez's whole landscape painting is one noise-sum terrain, exponential per-channel (RGB) fog, a sky-light term at about 1:10 of sunlight, a warm bounce light, and tinted noise-driven color variation (https://www.youtube.com/watch?v=BFld4EBO2RE). His fog article gives the formula and the blue-to-yellow sun-scatter blend (https://iquilezles.org/articles/fog/).
8. **For the AI-built wave, references plus a numeric bar plus fresh-context critics produced the best results.** Leon Lin's Athenaion: 9 reference images, a "99.9%" match target, 55 subagents in 9 rounds, about 45 h wall clock (https://github.com/Leonxlnx/athenaion, https://api.fxtwitter.com/LexnLin/status/2116662591363690999). The video analysis says almost none of the viral scenes were a single prompt (Surkov, 3:45-4:33, https://www.youtube.com/watch?v=NH2pyPoNbG8).
9. **The viral AI worlds mostly look good by committing to a style, not by solving realism.** Painted/oil strokes (Blendi, Castle Valley), pastel-and-pencil film (Chetaslua's "bide"), woodblock print mode (the Tea Ride). Realistic grass was not what won attention. Ghost of Tsushima-grade realism is harder; a stylized look (painterly gold) is the shortest route to "reads as art."
10. **Do not trust stroke or fps claims at face value, and do not trust the "Fable 5.2 / Opus 5.5" attributions beyond the authors' own words.** Blendi's 1.5 M strokes at 200 fps was measured on an RTX 4090 at 1080p with about 4.5 ms frames; his own page gives that for the Oil Paint/wood scene (https://patch.gg/blendi/oil-paint). Mid-range GPUs will not match.

---

## 2. Per source

### 2.1 YouTube

#### SimonDev, "How do Major Video Games Render Grass?"
- Creator: SimonDev. Date: not retrieved by yt-dlp (the title is confirmed; the video is from 2023 per a third-party citation, UNVERIFIED for exact date). Length 9:33.
- URL: https://www.youtube.com/watch?v=bp7REZBV4P4. Type: video, transcript read in full. Trust: A (practitioner reimplementing a primary GDC talk) for what he did; B for what the talk said.
- What it teaches. He walks through the Sucker Punch GDC talk and rebuilds it in three.js/JavaScript:
  - 0:08-0:42: world is chopped into tiles that drive parameters; a compute pass generates per-blade data (position, bend) consumed by the vertex shader.
  - 0:44-1:20: build a blade from vertex IDs in the vertex shader; instance it; place blades on a jittered grid (even spacing plus a small random offset) for uniform coverage. Sucker Punch also used Voronoi noise for clumping; he skipped it as not essential.
  - 2:09-3:09: Ghost of Tsushima models each blade as a cubic Bezier with tilt and bend; he substituted a simple rotation of vertices about X by height and a per-blade random curve, and found it looks "really similar."
  - 3:09-3:39: rounded blade normals (an artist normal map in the game); he faked it with two rotated normals blended across the width.
  - 3:47-4:41: a subtle view-space thickening so blades facing edge-on do not vanish; he feeds the dot of view direction and grass normal through an easing function and ramps it to zero at perpendicular, otherwise a crisscross appears.
  - 4:43-5:50: color by base-to-tip gradient (dark green base, yellowish tip); blend the normal toward up with distance for specular, to avoid aliasing; a cheap AO term from overall density remapped and adjusted by height.
  - 5:52-7:06: wind from Perlin noise sampled at grass position, scrolled with time, added on the blade curve; then two more noise samples read as wind direction (mapped to 0-360 degrees) and wind strength, applied as a rotation. His first attempt came out stiffer than the "flappy" look the game has.
  - 7:27-8:30: two LODs in the game (15 vertices and 7); he used a single quad far away, hot-swapped. The game swaps 4 high-LOD tiles for 1 low-LOD tile, more aggressive than his.
  - 8:00-8:13: "somewhere in the millions" of blades at about 1.5 ms on GPU.
  - 8:34-8:40: the game uses thinner blades that bend a lot, to catch specular.
- Techniques to adopt: jittered grid; per-blade hash; blade shape from a few parameters; view-space thickening with a perpendicular ramp; distance-based normal-to-up blend; two-LOD swap with tile merging.
- Pitfalls: stiff wind if wind is only a rotation of a rigid blade (use curve plus noise); crisscross artifacts if the thickening is not ramped down; he admits no artistic vision, so tune by eye.
- Note: he says he is not using WebGPU (1:55) for compatibility; our stack is WebGPU/TSL, so his "per-blade data from a compute shader" step applies directly.

#### Acerola, "How Do Games Render So Much Grass?"
- Creator: Acerola. Date: not retrieved. Length 15:52. URL: https://www.youtube.com/watch?v=Y0Ko0kvwfgA. Type: video, transcript read in full. Trust: A (practitioner, Unity project).
- Teaches: billboard grass done well, with GPU instancing driven by a compute shader.
  - 0:58-1:14: claims 1.2 million animated grass meshes at 500 fps (one grass object per half meter in a 300 by 300 m plane, three quads each).
  - 4:36-5:35: instancing keeps the data on the GPU; a compute shader writes positions straight into a buffer from thread IDs, so the CPU copies nothing.
  - 6:18-6:40: arithmetic: 2 objects per meter, 12 vertices and 6 triangles each, 300 m squared gives 2,160,000 triangles per frame; the cost note is that the first-order cost is vertex count, so trim vertex-shader instructions (13:36-14:04).
  - 7:19-7:43: break uniformity by jittering positions and by driving height with simplex noise so tall grass groups with tall grass.
  - 8:41-10:09: animation faked in the vertex shader by trig oscillators; per-instance hash picks a slightly different frequency; taller grass gets lower frequency; the cosine is squared and its amplitude reduced.
  - 10:20-10:34: grass reads the same height map as the terrain by converting world position to UV.
  - 11:01-11:44: "old vs young" color: reuse the height-noise to push the tips yellow. Taller equals older equals yellower. This is directly relevant to gold tips.
  - 14:20-14:28: the weakness: billboards look like squares when viewed from above.
- Adopt: color-by-height-noise for gold tips; sampling the terrain height field at the blade's world position; vertex-count budgeting.
- Pitfalls: billboards fail from above; fixed-camera games get away with them.

#### Acerola, "Modern Foliage Rendering"
- URL: https://www.youtube.com/watch?v=jw00MbIJcrk. Length 11:02. Date not retrieved. Type: video. Trust: A.
- Teaches: replacing quads with a 15-vertex blade mesh (1:49-1:57), colored entirely in the fragment shader with two gradient colors, an AO color for the base, and an additive tip color (2:57-3:11), and no texture.
  - 3:34-5:48: wind as a scrolling texture on the grass field. He builds a "marble-style" flow field: a sine wave of (x, y) where noise has been added to x and y first; noise amplitude controls the twist and noise frequency controls how quickly the turbulence changes. This is a cheap way to get a "sea" pattern.
  - 6:28-6:50: with real geometry the same field covered 32 by 32 m instead of 300 by 300 m for the same cost, a roughly 90% drop. Real per-blade geometry is about 10 times the cost of billboards.
  - 7:50-9:21: GPU frustum culling needs scan-and-compact because instanced buffers must be contiguous. A vote buffer, a prefix sum, and a compact pass, every frame.
- Pitfalls: culling alone did not scale (9:40); he says so, and the next video fixes it with chunks.

#### Acerola, "What I Did To Optimize My Game's Grass"
- URL: https://www.youtube.com/watch?v=PNvlqsXdQic. Length 8:13. Date not retrieved. Type: video. Trust: A.
- Teaches (read in full):
  - 1:09-2:21: the limit was a GPU culling pass that only worked to 262,000 blades; chunking fixes it. Divide the 300 m area into 5 by 5 = 25 chunks, each with its own position buffer and its own culling run (2:37-2:52).
  - 3:15-4:05: LOD by chunk distance, with a one-triangle low model; no second position buffer needed. He painted low-detail grass red to prove it switched. LOD raised the average from 64 to 82 fps.
  - 4:31-4:55: cutting grass off at a distance and hiding it with fog took it to about 100 fps on a GTX 1660.
  - 5:55-7:05: memory. 7.3 M blades; 7 floats (28 bytes) each; 204 MB; times two with the compacted copy; 408 MB; about 8% of a 6 GB card.
- Adopt: chunk grid; fog-hidden cutoff; compute positions on demand rather than storing them.
- Pitfall: stored per-blade buffers do not scale; derive blades from cell hash instead (see touch-grass below).

#### Daniel Ilett, "Six Grass Rendering Techniques in Unity"
- URL: https://www.youtube.com/watch?v=uHDmqfdVkak. Length 24:10. Date not retrieved. Type: video. Trust: A.
- Teaches a comparison: mesh prefabs (easy, reactive, does not scale), geometry/tessellation shaders (flexible but rigid, rebuilt every frame, unsupported on some GPUs, 5:44-7:30), procedural indirect rendering with a compute shader writing transform matrices once (14:00-14:15 "savagely efficient"; weak at fancy animation, 14:33), billboards (cheap far away, clip through each other up close, 15:30-17:48), terrain-system details, and impostors (swap a texture atlas captured from many angles; a 424-vertex tuft becomes a quad; a 400,000-vertex tree reduced by a factor of about 100,000, 22:15-22:51).
- His recommended mix (23:05-23:37): full mesh up close, impostors at middle range for large objects, billboards for the far distance.
- Relevance: in WebGPU/TSL the "procedural indirect" model maps directly to compute plus instanced draw. The geometry-shader approach does not exist in WebGPU. For a prairie viewed from walking height, impostors matter less than the ring scheme in touch-grass.

#### Daniel Ilett, "Making Zelda: Breath of the Wild Stylised Grass in Unity URP"
- URL: https://www.youtube.com/watch?v=MeyW_aYE82s. Length 17:52. Date not retrieved. Type: video. Trust: A (based on Roystan's article).
- Teaches: a geometry-shader grass (blade width, height and bend randomized in ranges, segments in a loop with a curve), a grass-map texture to mask where grass exists with a smoothstep falloff so grass shortens at edges (8:49-9:56), a scrolling wind flow-map converted from colors to directions (10:55-11:09), and a rule: do not bend the two base vertices or they clip through the floor (11:21-11:29). Shadows: multiply the blade texture by the lighting term and add 0.25 ambient (16:38-16:41).
- Pitfalls: Unity wind zones do not work for shaders; he resorted to the flow-map (10:39-10:55). The same lesson applies to us: write our own wind field and sample it.

#### Sebastian Lague, "Coding Adventure: Hydraulic Erosion"
- URL: https://www.youtube.com/watch?v=eaXk97ujbPQ. Length 5:19. Date not retrieved. Type: video. Trust: A.
- Teaches: particle-droplet erosion. Droplets run downhill with inertia, pick up sediment from capacity (speed and water), deposit when overloaded or climbing, and evaporate (0:21-3:20). Pitfalls: first attempt produced deep pits; fix was to bound erosion to no more than the height difference to the neighboring cell (1:50-2:36) and to give droplets inertia. Result: crisp ridges, grooves, flat regions from 70,000 droplets on a 255 by 255 map in about 0.75 s (3:50-4:20). A grass/rock shader blended by slope finishes it (4:25-4:38).
- Relevance: prairie is mostly gentle, so full erosion may be overkill; a light pass could add drainage swales and wetlands that feed the moisture field. UNVERIFIED whether the later Coding Adventure terrain videos change these numbers (not read).

#### Inigo Quilez, "I painted a Landscape with Mathematics"
- URL: https://www.youtube.com/watch?v=BFld4EBO2RE. Length 42:00. Date not retrieved. Type: video. Trust: A.
- Teaches the "everything from code" method as a single function from (x, y) to color.
  - 0:48-3:05: terrain as a piecewise cubic per unit tile, with coefficients hashed from tile corners and zero derivatives at tile edges so neighbors match; 4:19-6:00 sum scaled and rotated copies (a 3-4-5 rotation) at rising frequency; the rotation prevents aligned features.
  - 6:03-6:17: scale so one unit is about 1 m (domain by 2,000, range by 600).
  - 6:35-8:58: light from analytic derivatives; sun is a dot with the normal; soft shadows from a distance-to-surface estimate along the sun ray with a smoothstep.
  - 9:40-10:56: atmosphere: exponential decay with distance mixing toward gray, and separate decay constants for red, green and blue so mid-distance goes blue before going gray. This is what gives scale.
  - 16:15-16:48: a sky-light term from the normal's vertical component times sky blue; a sun-to-sky ratio of about 10:1 "produces realistic lighting."
  - 17:10-17:42: a warm bounce light in the opposite direction, tinted by the terrain's brown. This is the same idea as Ghost of Tsushima's warm fill.
  - 18:34-19:15: filter out the bands of terrain frequencies that are vegetation scale (about 64 m down to half a meter) so the ground reads as flat enough for plants. 
  - 19:15-21:13: plant one object per tile by tiling space, using the tile index as a hash for jitter (plus or minus half a meter in a 2 m tile).
  - 23:21-24:50: vary tree height and width with decorrelated hashes. Story at Pixar: changing the random constant changed approved shots overnight, so once chosen, commit to the seed. (Directly relevant to "seed + code = world".)
  - 25:29-25:49: "illusion of trees," not botany: do not dive into branch systems.
  - 26:07-27:33: leak the terrain normal into plant normals (a 2:1 mix) so the plant carpet still shows the hills underneath; add a rim highlight.
  - 28:19-29:44: color variation through three layers: per-instance random tint, low-octave noise driving ochre mix, and a near-binary noise for a second species.
  - 32:48-33:12: global grade: raise channels to powers (1, 0.9, 1) to pull greens up and make vegetation feel translucent and lush.
  - 33:19-34:30: sun glare and a vignette.
  - 37:00-37:11: soften lighting by computing gradients with only 4 noise octaves while shape uses all (a cheap low-pass).
- Adopt: per-channel fog; the sun:sky ratio and a bounce term; normal leakage from terrain into grass; filtering terrain bands by vegetation scale; commit to seeds; decorrelated hashes.

#### Inigo Quilez fBM, noise derivative and fog articles (written, not video)
- fBM: https://iquilezles.org/articles/fbm/. Detune the octave multiplier (2.01 or 1.99) so peaks do not line up, and rotate between octaves; G=0.5 matches measured mountain silhouettes; about 24 octaves covers Earth down to about 2 m. Trust A.
- Noise with derivatives: https://iquilezles.org/articles/morenoise/. Divide each octave by (1 + |accumulated slope|^2) to get an erosion-like look (flat regions beside rough ones); analytic derivatives about 5 times faster than central differences; use a quintic fade, not cubic, to avoid second-derivative artifacts. Trust A.
- Fog: https://iquilezles.org/articles/fog/. Height fog by exponential density falloff, integrated analytically; sun-scatter blend (0.5,0.6,0.7) toward (1.0,0.9,0.7) with exponent 8 on dot(view, sun); separate extinction and inscattering. "Simple and controllable is the win." Trust A. For a prairie at low sun this blue-to-gold shift is the "sea of gold" haze.
- Terrain marching: https://iquilezles.org/articles/terrainmarching/. Step size grows with distance (about 0.01 times t); soft shadows by smoothstep of how deep a shadow ray goes under terrain; altitude and slope color with noisy thresholds. Trust A. The page did not discuss Elevated itself.

#### Ben Cloward, "Efficient Grass With PCG"
- URL: https://www.youtube.com/watch?v=jL8-C2VvpxY. Length 42:04. Date not retrieved. Trust: A. Only the first about 9 minutes were read.
- Teaches (Unreal specific): runtime GPU point spawning in grid tiles around the player (points behind removed, points ahead added) is the pattern for grass, while large rocks and trees use static offline points (0:25-2:33). Rule: once a pipeline stage is on the GPU, stay on the GPU to avoid CPU-GPU round trips (6:04-6:52). Same architecture as our compute-per-tile approach.

#### Nikandr Surkov, the survey video (published as "Three.js + Claude = CRAZY GOOD"; the brief called it "AI Just Changed Everything in Three.js")
- URL: https://www.youtube.com/watch?v=NH2pyPoNbG8. Date 2026-11-28. Length about 6:00. Type: video, transcript read in full (en-orig auto captions). Trust: B (a survey of posts on X; numbers are his, "as of Nov 28, 2026").
- Teaches:
  - 0:00-0:41: "a hand-painted world made of 1.5 million brush strokes, which Claude Fable 5.2 built in under an hour"; he went through 800 posts from the three.js X account since Oct 10.
  - 0:41-1:23: "for an AI a 3D world in 3JS is just text. It writes one file, opens it in a browser, looks at it, and fixes it": the loop that matters for our agent. About 38 million weekly npm downloads; Claude credited on 26 of mrdoob's own changes in the latest release.
  - 1:41-1:58: share of posts saying "made with AI" rose from about 1 in 4 mid-October to more than 4 in 10 in the week Fable 5.2 shipped (Nov 9). Models named: Opus 5.5 46 times, Fable 34, Gemini 4 Neon 25, GPT 6.2 Astra 12.
  - 2:01-2:09: Leon Lin's Greek world. 2:35-2:42: Blendi's painted world, "less than an hour," about 1.5 M strokes at 200 fps. 2:42-2:45: Chetaslua's world with no outside assets.
  - 3:45-4:33: the catch: "almost none of this is one prompt." The most-watched post used Opus plus three AI tools plus Blender. The Greek prompt says iterate as long as it takes, and its 4K video was rendered offline frame by frame for over a day. Meng To's apartment took close to three days; Chetaslua's world 12 hours (4:22-4:26, matches the brief's figure); one eyeball took 7 days and 161 commits.
  - 4:33-5:07: two blind-vote boards disagree on the best model (Artificial Analysis: GPT-6.2 Astra first, then Fable 5.2; Arena: Fable 5.2 first, Opus second). Cost per scene: about $27 with Fable, under $7 with Neon (his estimate from published token data).
  - 5:07-5:32: builders now share setups as skills that install with one command; bills run from $15 (robot dog) to $2,000 (a month-long game).
- Pitfall for us: the headline "one hour" claims describe the final successful run on top of an author's accumulated library and taste; treat as upper bound of speed, not a plan.

### 2.2 The AI-built scenes

#### Leon Lin, Athenaion (ancient Greek world)
- Posts: https://api.fxtwitter.com/LexnLin/status/2111582260818239777 (2026-10-17: "no assets were used! everything you see here is made with code"); repo https://github.com/Leonxlnx/athenaion; prompt https://raw.githubusercontent.com/Leonxlnx/athenaion/main/docs/PROMPT.md. Trust: A for the repo and prompt; B for the cost figures.
- Workflow, from the README: (1) engine first (render harness, atmosphere, sky, shadows, accumulation); (2) art bible and a module contract in `docs/`; (3) a specialist round of 12 parallel agents (terrain, water, sky, architecture, trees, flora, props and so on), each rendering, comparing to the references and fixing in a loop; (4) refinement rounds with director, look-dev and module agents, using side-by-side comparisons and color statistics against every reference; (5) final video rendered frame by frame at 4 or 8 samples with motion blur.
- Numbers: about 45 h wall clock; about 27 h of building across 9 multi-agent rounds; 55 subagents (up to 12 in parallel), about 147 agent-hours; about 45k lines of JavaScript in 168 modules; about 13 h GPU for the final render; 149k trees and shrubs; heavy terrain/statue geometry is baked (`tools/bake.mjs`) and not committed, so first load is slow; hardware was an integrated Radeon 780M.
- The prompt itself: 9 attached reference images; "zero external assets"; match composition, scale, materials and especially color; avoid both oversaturated and gray; individual care for trees and rocks so detail reads from a distance; render stills first and wait for approval before video; a stated runtime budget for modest hardware.
- Grass/wind: the README says "ivy, grass, and flowers" and gives no method (https://github.com/Leonxlnx/athenaion). Not described.

#### Leon Lin, "How I prompt AI to build good looking demos"
- Post: https://api.fxtwitter.com/LexnLin/status/2116662591363690999 (2026-10-31; a long-form X article; the mirror gave a section summary, not verbatim text). Trust: B (the author's own advice, read through a mirror summary).
- Eleven lessons, in my words: short prompt plus 9 to 12 strong reference images (images carry light, color and materials better than words); generate a target image first and have the model build it in code; set a number for the bar (a "99.9%" match, acknowledging it is unrealistic) and calibrate against your own score because models overrate themselves; give it time (a minimum of 8 hours for a demo; hard caps for small jobs); prevent early stopping with a recursive "unlazy" skill; render stills in rounds and approve before the expensive video; let a fresh-context agent or a different model judge; zero external assets, though code-made sound has been weaker; ban slop patterns by name; give feedback as targets (his most common complaint: 3D builds look too gray; also timecodes, marked screenshots, distant detail); tell the agent to ask all questions up front.
- Packaged as `/cook`: https://github.com/Leonxlnx/cook. Its README: one intake, then an autonomous loop of build, render stills at the reference shots, compare side by side, score with fresh-context critics, fix the weakest dimension, log each round in `cook/ROUNDS.md`; approval gate before final render; 8 h minimum, under 2 h flagged as a fault. Trust: A for what the skill claims; effectiveness unverified.

#### Chetaslua, the no-assets world (about 12 hours)
- The 12 h figure is from Surkov (https://www.youtube.com/watch?v=NH2pyPoNbG8, 4:24). I could not identify which specific repo or post that refers to. Candidates by the same author, all claiming zero assets:
  - "The Tea Ride", an 81.6 s film in one HTML file: https://github.com/ChetasLua/the-tea-ride. Three.js r180 only; meshes, textures, notes and sounds all made at load; SDF modeling kit; terrain, plants and sky; woodblock-print post mode; one score drives synth and picture; adaptive resolution; capture rig of a headless Chrome daemon, frame-cost probes and a frame-exact renderer. The README does not describe grass methods.
  - "Crimson Loong", a 90 s dragon film: https://github.com/ChetasLua/crimson-loong. Karst spires from displaced parametric surfaces; clouds ray-marched and baked into drifting layers; "every frame is a pure function of film time"; plants, dust and stones react to passing bodies or shock fronts without a physics engine (this is the "fields, not agents" pattern); 60 fps at up to 3.7 MP on an Apple-silicon laptop with automatic resolution scaling.
  - "bide": https://github.com/ChetasLua/bide, posted 2026-11-24 as "Prompt and code" (https://api.fxtwitter.com/chetaslua/status/2125288023327912329). A 2:32 song with a hand-drawn pastel and graphite film at 12 drawings per second, a WebGL2 engine, "made with Claude Opus 5.5 and a crew of subagents." Every random choice is seeded so builds are reproducible. Note this is Python-generated audio and a different style from a prairie.
- Open: which one Surkov means; the prompt for it was not found.

#### Blendi, painted worlds (1.5 million strokes, about 200 fps)
- Claim and attribution: Surkov 2:35-2:42 (above) and https://vibegamer.io/blog/open-source-browser-games (Oil Paint by @BlendiByl; about 1.5 M strokes per frame at 200 fps in a browser tab; the page lists Painted Valley and Patchwork Quilt as made with Claude Fable 5.2). I could not open Blendi's X post (X blocked) and the vibegamer page says "build time less than an hour" in its other article (https://vibegamer.io/blog/threejs-examples-games). Trust: B for attributions, A for the technique pages below.
- Oil Paint, technique page: https://patch.gg/blendi/oil-paint. Everything is a "dab": one brush touch in one mixed color pinned to a world point and oriented along a world direction. Three color mixes per object (light, half-tone, shade). Colors written without tone mapping. A brush sheet of eight procedural marks. About 3,100 trees and about 570,000 leaf dabs in the wood scene; about 4.5 to 4.6 ms per frame on an RTX 4090 at 1080p. LOD: dab size clamped on screen; at distance one dab in four is drawn larger to stand in for neighbors, and shrinks back up close. Ordering: draw order must not depend on camera position or paint "crawls"; far things are drawn in fixed far-to-near order. Shadows: static ones computed once and each dab takes its shade whole; moving ones applied as a per-pixel glaze, because per-dab shade would flicker. WebGL2 only, not WebGPU.
- Painted Valley, technique page: https://patch.gg/blendi/painted-valley. Meadow is "one slow green with thin strokes that follow the slope"; far ground has no fine pattern "because it would shimmer"; a Kuwahara pass rounds the image into strokes; quality levels draw fewer blades and drop seed fluff; first load about 8 s and about 13 MB on a 4090; the page gives no fps figure and names no AI model; some assets are CC0 (MakeHuman, Quaternius animation, ambientCG). So "no outside assets" does not hold for this scene.
- Castle Valley (Tommy D. Rossi, Claude Fable 5.2 per vibegamer): https://github.com/remorses/castle-valley and https://vibegamer.io/blog/threejs-examples-games. About 2.5 M instanced dab cards; dabs never move so paint stays on surfaces; "face" dabs follow direction (leaves, grass, cloud) and "lie" dabs follow surface grain; each dab has a fixed rank and distant ones grow to cover neighbors so strokes never swap; color ramps measured from a reference video; grass painted as flicks and gusts bend grass in bands. License: none, so read only. Trust: A for the repo contents.
- A transferable lesson: the painted look hides the hardest realism problems (specular, translucency, shadows on blades). It still needs a strict rule: "draw order and LOD must not depend on camera position."

#### Blendi, `touch-grass` (the most directly useful artifact in this lane)
- URL: https://patch.gg/blendi/touch-grass. Type: project page. Trust: A. Author-measured on one machine (RTX 4090). WebGL2 with GLSL ShaderMaterial; will not draw on WebGPURenderer without porting. License not checked (the other Blendi pages list MIT; verify before reuse).
- Details: four camera-following rings; nearest about 230,000 single blades with 8 vertex rows out to 6 m; farther rings use fewer wider blades, then tufts to 120 m, then the ground takes the grass color. Blades are not stored; position, height, lean, color and kind (leaf or seeding stalk) are derived from the blade's world cell. Wind via `setWind(angle, metresPerSecond)`, default 3.5 m/s. Bending and trample by `bend(x, z, radius, dx, dz, amount)` and six "pusher" slots; flattened grass recovers over 70 s. Blades fade between rings at a random distance per blade. Density slider only; "nothing else adapts automatically." Lighting is its own function, not three.js lights; shading depends on height, clump and a drifting cloud shadow; no shadows cast on or by grass. A memory square tracks trample and cuts at a fixed 256 m (about 56 MB CPU and 30 MB GPU). Ground baking calls the height and paint functions about a million times and is sliced to keep the page responsive.
- Pitfalls it states: mid-distance grass looks thin viewed from high above; smoke is the weakest visual; fire needs a 0.5 m bare strip to stop at any wind speed tested.

### 2.3 Interviews, magazine pieces, talks

#### Ghost of Tsushima, wind (Game Developer, GDC 2021 recap)
- URL: https://gamedeveloper.com/design/using-vorticles-to-simulate-wind-in-i-ghost-of-tsushima-i- (speaker Bill Rockenbeck, July 23, 2021). Trust: B (a trade writeup of a primary talk).
- Teaches: volume over accuracy; no fluid dynamics; a single authored main wind vector with time-varying Perlin noise magnitude (gusts across grass fields); curl noise on particles for debris swirl; local disturbances accepted as inputs by grass, foliage and particles (footfalls); "vorticles" are invisible wind-making particles whose contributions are summed by brute force over a small global array (hundreds work), and only emitters that opt in sample it. Global wind does not bend around mountains, so particles sample the height map several steps ahead and rise early.
- Adopt: the layered design (global vector times noise gust field, plus opt-in local sources) maps onto "fields, not agents": the wind field is a shared function, local sources just add to it. The hundreds-of-vorticles brute force is a fine upper bound for a compute-pass accumulation.

#### Ghost of Tsushima, grass (GDC 2021, Eric Wohllaib)
- Session page: https://gdcvault.com/play/1027214/contactUs (summary only). Slides and video were not accessible to me. Everything above on Bezier blades, tiles, jittered grid, Voronoi clumping and LODs comes from SimonDev's reading of the talk (video above), not from the talk. The figure "about 83,000 blades on screen at 2.5 ms" (https://hashnode.com/posts/what-we-can-learn-from-grass-in-ghost-of-tsushima-renders/69e130b2ffbb787634eb9ef4) is a single secondary claim: UNVERIFIED.

#### Ghost of Yotei, tech deep dive (PlayStation Blog and GamingBolt)
- URLs: https://blog.playstation.com/?p=411201 and https://gamingbolt.com/ghost-of-yotei-devs-explain-how-they-made-its-vast-reactive-world-run-fast-on-ps5. Trust: B (developer statements in press).
- Teaches: the GPU-compute renderer was doubled for grass and renderable items to support longer sightlines; scenes with over a million trees, rocks and bushes cull to about 60,000 items; GPU chains run occlusion culling, memory allocation, then draw record fill, with minimal CPU readback; distant mountains are baked to textures; a per-frame "cut buffer" written by weapon sweeps lets cuttable grass sample it and spawn particles (a field, not an agent); the stated worry is keeping frame rate while extending sightlines.
- Adopt: the "cut buffer" and our trample field are the same idea; everything reacts by sampling a shared buffer. Also: bake far mountains (our far terrain) into textures.

#### Woodbound wind (80.lv, UE4)
- URL: https://80.lv/articles/woodbound-making-a-living-world-with-wind-in-ue4/. Trust: B.
- Covered in finding 3. Also a pitfall: hiding grass by dropping opacity leaves the geometry and causes overdraw; displace blades below ground instead.

#### Other 80.lv pieces found but not read
- UNVERIFIED relevance: "procedural tech in vegetation generation", "vegetation generation in ghost recon wildlands", "building procedural 2d grass with gpu compute", "realistic plant collision logic implemented in unity". Titles came from search results only (https://80.lv/articles/procedural-tech-in-vegetation-generation and neighbors). Candidates for a follow-up.

### 2.4 Demoscene and "everything from code"

- **.kkrieger (Farbrausch / .theprodukkt, 2004).** About 97 KB total. Textures are stored as their creation history and regenerated at load; meshes are boxes and cylinders deformed (box modeling); music is a software synth driven by MIDI; the cost is a long loading time because all assets are rebuilt at start (https://en.wikipedia.org/wiki/.kkrieger). The tool, Werkkzeug, uses operator trees: noise, cloud, distort (twirl, ripple), blur, blend, subdivision to smooth rough surfaces; a "store" node caches subtrees for reuse (https://llg.cubic.org/docs/farbrauschDemos/). Trust: B (Wikipedia and a hobbyist history page). The history page does not explain how the organic look was reached; I found no primary write-up. Lesson for us: the "operator graph with cached stores" model maps to TSL node graphs and baked fields, and load-time generation cost is real (Athenaion also notes slow first load).
- **Elevated (4 KB, 2009).** The brief called for it; I could not retrieve a readable primary source. IQ's slides PDF is image heavy and the fetch could not extract text (saved locally by the harness). The IQ articles above (terrain marching, fbm, noise derivatives, fog) are the nearest primary material. Elevated's own breakdown is UNVERIFIED here.
- **Quilez landscape video** (above) is the best primary description of how code-only nature reads as organic: scale-appropriate noise, per-channel atmosphere, sun/sky/bounce lighting, decorrelated hashed variation, and a global grade.
- Seed discipline: Quilez's Pixar story (23:55-24:50 in his video) is the strongest argument for versioned, frozen hash constants.

---

## 3. Workflow lessons for an AI agent iterating on a three.js world

1. **Close the visual loop with a deterministic, headless render and a fixed set of reference shots.** Athenaion's `tools/render.mjs`, Chetaslua's capture daemon and frame-exact render, and Surkov's "writes one file, opens it in a browser, looks at it, and fixes it" all do this (https://github.com/Leonxlnx/athenaion, https://github.com/ChetasLua/the-tea-ride, https://www.youtube.com/watch?v=NH2pyPoNbG8). For us: fixed camera positions with a fixed seed, fixed time and fixed wind phase, so before/after shots are comparable.
2. **Write the art direction into docs before building.** Athenaion made an art bible and module contract first, then ran parallel specialists against it. We have no reference photos for the prairie yet; get 9 to 12 (real prairie photographs, Ghost of Tsushima stills as the stated north star) before the first grass pass. Lin's strongest advice is that images beat words.
3. **Give a numeric bar and calibrate the model's self-scores against yours.** Lin warns the agent rates its own work too high; use fresh-context critics, and measure objectively where possible: color histograms and statistics against references (Athenaion), pixel diffs, a frame-cost probe (Crimson Loong's `perf.py`/`tris.py` probes).
4. **Stills before expensive output; approval gates.** Render stills each round; do not render video until approved (Athenaion PROMPT.md, `/cook`).
5. **Make every frame a pure function of (seed, time).** Crimson Loong calls this out; it lets any frame render alone and any bug reproduce. Fits our principle 1 exactly.
6. **Give the agent a cost probe from the start.** Adaptive resolution (Tea Ride, Crimson Loong) and quality tiers (Blendi's `?quality=low`) were built in. Our WebGPU path needs a frame-time readout in the bridge so the agent sees regressions.
7. **Expect color to be the recurring complaint.** Lin says "too gray" is his most common correction and he has the model use color statistics against references; his brief demands neither oversaturated nor gray. For gold prairie, a palette target (measured from reference photos, as Castle Valley measured ramps from a reference video) will likely matter more than blade geometry.
8. **Ban named failure patterns in the prompt.** Lin lists slop to avoid. Adopt a short list for terrain/grass: uniform tiling, flat lighting, bright ground under dense cover, hard LOD seams, banding in fog.
9. **Parallel specialists need a module contract.** Athenaion ran 12 agents at once against a written contract, with a director round to harmonize. For us, one module per field (terrain, moisture, clump, wind, trample, sky/atmosphere, grass, post), each exposing a TSL function with a fixed signature.
10. **Baking is a legitimate escape hatch, but note the cost.** Athenaion bakes terrain and statues and does not commit them, which makes first load slow; Chetaslua generates detail maps at load. Decide early what is baked at load versus computed per frame.
11. **Honest limits.** The "under an hour" and "12 hours" figures are final-run durations on top of an author's iteration; Lin's own number is about 45 h for the full-quality case. Use the time-estimation skill, not these figures, for our own plan.
12. **Shared skills exist but I could not inspect the three.js one.** Surkov says builders share skills installable with one command (5:15). I found `/cook` (above), and a three.js "skills" repo reported at https://www.besthub.dev/articles/three-js-gets-its-own-ai-skills-making-3d-coding-no-longer-a-headache-3d9d38124905 (403, unread). Another candidate, https://github.com/nicksonthc/ghibli-threejs (agent skills for a Ghibli-style world), appeared in search results and was not opened.

---

## 4. Open questions

1. **Which Chetaslua scene is the "no outside assets, about 12 hours" world, and is its prompt public?** Only "bide" is explicitly "Prompt and code." Check the three.js account's posts around Nov 9-24 and the repos above.
2. **Blendi's post and prompt.** I could not read the original post (X blocked) or find a prompt. Is there a public skill or a log for the "under an hour" build?
3. **Exact Ghost of Tsushima grass numbers.** Blade geometry, tile size, LOD tile merge ratio, and clump handling are only known second-hand. The GDC Vault slides or video should be located (the vault page is paywalled).
4. **Wind in an all-compute WebGPU path.** Which representation: a scrolling 2D noise field with a global vector (Sucker Punch, Acerola, Blendi) versus a baked flow texture (Ilett's BotW)? A scrolling analytic field avoids textures and matches "code only"; worth a spike.
5. **Do we want painterly or physical shading?** The wave of viral AI worlds is painterly. Blendi's pages state it "can't be layered over a finished game." If the north star is Ghost of Tsushima's look, we need specular on thin bent blades; if gold painterly, dabs work. This is a creative decision for the owner.
6. **Can the ring/LOD scheme from `touch-grass` be ported to TSL compute without storing blades?** Its source was not read; the page is WebGL2/GLSL. Another lane (04-code) may cover prior art in code.
7. **Erosion or not for the prairie?** Lague's droplet erosion is cheap (0.75 s for a 255 by 255 map), but prairie relief is mostly glacial rolling terrain, not eroded slopes; a drainage/moisture pass may be enough.
8. **Elevated's technique write-up** (IQ's slides) could not be extracted; if needed, read the saved PDF with a PDF tool.
9. **Do the 80.lv procedural vegetation interviews contain developer worries about repetition and tiling?** Titles only; not read.
10. **Verify model names and dates** (Opus 5.5, Fable 5.2, Gemini 4 Neon): they come from the authors and Surkov's survey; I did not check Anthropic's release notes.

---

## 5. Queries and sources opened (for repeat or widening)

- Searches: "Leon Lin ancient Greek world three.js no assets Claude Opus prompt"; "Chetaslua three.js world no outside assets 12 hours Claude"; "Blendi hand-painted three.js world 1.5 million brush strokes 200 fps"; "Blendi painted world three.js Fable 5.2"; "SimonDev How do Major Video Games Render Grass transcript"; "Acerola How Games Render Grass Ghost of Tsushima"; "Sucker Punch Ghost of Tsushima grass GDC Eric Wohllaib"; "Elevated 4k intro ..."; "80.lv interview procedural grass wind vegetation ..."; ".kkrieger Farbrausch ... operator stack".
- yt-dlp auto-captions (json3) for: bp7REZBV4P4, Y0Ko0kvwfgA, PNvlqsXdQic, jw00MbIJcrk, NH2pyPoNbG8, BFld4EBO2RE, uHDmqfdVkak, MeyW_aYE82s, eaXk97ujbPQ, jL8-C2VvpxY (first 9 minutes only). YouTube throttled with HTTP 429 several times; pacing with 30 s back-off worked.
- Not fetched or blocked: x.com (402), codrops (403), besthub (403), GitHub llms.txt (503), Elevated slides PDF (no text extractable).
