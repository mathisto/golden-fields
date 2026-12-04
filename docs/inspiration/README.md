# Inspiration log

Every link Matt drops in chat goes here, newest first, after it has been looked at (watched or read, not just
titled). Each entry gets a date, the link, tags for which system it feeds, and a short takeaway in our own words.
Tags: `grass` `wind` `terrain` `water` `caves` `trees` `roads` `structures` `sky` `light` `texture` `workflow` `look`.

Shorts and music-only videos have no transcript; those entries say "read from title and description" when the
frames were not inspected.

When an entry turns into real research or a decision, link it from the topic's folder under `docs/research/`.

---

## 2026-12-04 — "Very fast procedural ocean" (afl_ext, Shadertoy MdXyzX, MIT)

`water` `texture` · code read from Matt's paste and a public MIT gist of its 2023 revision; the Shadertoy page itself
returned 403 to our fetcher, frames not inspected. Researched in `docs/research/buildings/02-procedural-materials.md`
(Water).

- **What it does:** a sum of exp(sin) waves, each octave's position dragged by the last one's slope, so crests sharpen
  and troughs widen; raymarched as a heightfield, normals by finite differences, Schlick Fresnel.
- **For us:** the wave sum, aimed by our wind and sized by each pond's fetch, in place of the sloughs' and lake's two
  noise taps; not its raymarch. MIT, so code can be reused with the notice. Not built.

## 2026-12-04 — "Wall and chimney" (Tambako, Shadertoy 4dK3zc, CC BY-NC-SA 3.0)

`structures` `texture` · code read from Matt's paste; the page returned 403, frames not inspected. Researched in
`docs/research/buildings/02-procedural-materials.md`.

- **What it does:** a raymarched brick wall and a metal flue: running-bond bricks with per-brick depth jitter and tone,
  texture-driven wear and soot, noisy mortar, soft shadows, SDF ambient occlusion, blurred flue reflections.
- **For us:** its surface half (per-brick tone, wear, mortar recess, analytic bump) fits our chimney and, more usefully,
  siding, roofs and gravel; its geometry, shadows and reflections do not. Non-commercial share-alike: learn, do not copy.

## 2026-12-03 — "What I Did To Optimize My Game's Grass" (Acerola, YouTube PNvlqsXdQic, 8 min, Jan 2022)

`grass` `workflow` · auto-caption transcript read in full, frames not inspected. Already a source in
`docs/research/grass-wind/SYNTHESIS.md` (2.2, 2.3, 2.4). Unity, GTX 1660, one 300 m field of 7.3 million stored blades.

- **What it does:** splits the field into 25 chunks, each with its own GPU-culled position buffer. Far chunks swap to a
  one-triangle blade. Blades past a cutoff distance are dropped, with fog to hide the edge. Frame rate went from
  about 64 to 82 to 100 fps.
- **The cost:** 28 bytes per stored blade, so 204 MB, plus a second buffer for the compacted visible blades, about
  408 MB of VRAM in all.
- **For us:** nothing new. We already shipped all three steps: 16-cell tiles culled on the CPU by frustum and
  distance (`src/plant/tiles.js`), LOD rings drawn as prefixes of a Bayer-ordered list, and the far canopy shader in
  place of a fog cutoff. We also avoid his memory cost, because each plant is derived from `(seed, cell, index)` and
  nothing is stored. The one idea still open is his GPU compaction (a compute pass that culls and appends survivors),
  which SYNTHESIS defers behind spikes S2 and S6.

## 2026-12-02 — "Canola - Fields of Gold" (University of Kentucky CAFE, YouTube WiL_-gIEKxQ, 98 s drone film)

`grass` `wind` `look` `texture` · watched in full (360p, then 1080p after the yt-dlp upgrade). Frames and clips
in `.scratch/inspiration/WiL/`, never committed. Kentucky winter canola at peak bloom (spring), not a July
Saskatchewan field: denser and yellower than Matt's drive photos.

- **Wheel tracks are everywhere, and they are narrow dark creases, not bands.** Top-down (0:13-0:17, 1:04) a
  tramline is a thin dark line where the canopy parts over shaded soil and stems, the crop closing over it from both
  sides. Our tramlines from 12 m up read as wide brown soil bands.
- **Headland passes.** The aerial at 1:06 shows two loops of tracks running round the field just inside its edge,
  and the straight passes ending in curved turns that join them (also 0:18-0:27 by the barn: several overlapping
  curved sets). We draw only the straight tramlines. Matt's reference photo 1 shows the same curved sprayer tracks.
- **Motion.** Ground level (0:01-0:09, a slow glide) the raceme tips above the canopy sway on their own, coherent
  over a few plants and falling off within about a meter; no travelling gust band was resolvable (the drone's
  parallax swamps it). At 1080p the near-still top-down clip (1:04-1:06) puts the raceme sway near 1 Hz: 49% of the
  motion energy in 0.8-1.5 Hz (2 s windows, 0.5 Hz bins), consistent with our 1.2 Hz. Our aerial view showed regular,
  high-contrast wind stripes across the whole field; the video's aerials show none (fixed 12-02: the far canopy now
  leans with the gusts only).
- **Color at bloom.** Median frame color (162, 137, 6) at ground level and top-down alike. Ours: (96, 104, 25) at
  G4 and (66, 77, 15) looking straight down. Our reference README (Matt's July photos) says looking down shows the
  green, so the stage differs; but our top-down is darker than either source suggests. Worth a look.
- Takeaway: Matt's idea from this film, tracks left by the machines (crop matted by their wheels, by mass), plus
  headland loops and turn arcs in the static tracks.

## 2026-12-02 — Prairie sunset over canola (pasted image, stock photography, not saved)

`sky` `light` `look` · looked at in full

- Sun on the horizon in a molten orange band; purple-gray cumulus overhead with their undersides lit orange; a few
  high wisps; the canola field in front gone dark green, flowers barely reading, a thin black line of trees and poles
  on the horizon.
- Test for the sky model: Preetham gives the orange band and the glow; the field must darken when backlit (ambient
  falls with the sun). Cloud undersides lit from below at sunset are not modeled yet (our clouds are a 2D layer).

## 2026-12-02 — Five prairie reference photos (pasted images, stock photography, not saved)

`look` `sky` `roads` `terrain` `trees` `structures` `water` · looked at in full. Takeaways only; the images stay out
of the repo (one carries an Alamy watermark).

1. **Aerial, divided highway beside canola.** Twinned carriageways with a wide grass median, a parallel gravel
   service road, a dense shelterbelt tree row walling off the field, curved sprayer tracks across the canola, a few
   dark green wet depressions inside the yellow. Sky: fair-weather cumulus on deep blue, flattening into a hazy
   layer at the horizon.
2. **Grain bin on the horizon.** A single silver bin, a green drainage swale cutting through the canola, a grass
   strip in front. Sky: one big cumulus plus long cirrus streaks; very saturated blue.
3. **Valley country (Qu'Appelle-like).** Rolling green hills covered in aspen, a patchwork of green and yellow
   fields on the slopes, a highway curving along the valley side with power poles and a yellow centerline. This is
   where prairie roads wind; on the flat they run straight.
4. **Aerial, straight road to the horizon.** Canola on both sides broken by green sloughs (prairie potholes),
   some holding water; field edges at different crops; horizon haze.
5. **Wind turbines over canola.** Tall white three-blade turbines spread across a flat canola horizon under a
   cloudless deep blue sky; up close the canopy is a dense layer of flowers on top.

What it changes for us:
- **Sky is half of every picture.** Deep blue, fair-weather cumulus, cirrus streaks, haze at the horizon. Our flat
  gradient is the weakest part of the frame now.
- **Sloughs.** Low spots in the terrain hold water and stay green; canola grows around them. A moisture field from
  the terrain (SYNTHESIS 3.1) gives these for free.
- **Patchwork.** Fields of different crops (canola, green cereal, pasture) on the survey grid: the `landcover` field.
- **Vertical accents.** Shelterbelts and bluffs, grain bins, power poles, wind turbines. All in `docs/BACKLOG.md`.
- **Road variants.** Divided highway with a median, gravel service roads, curves only in valleys.

## 2026-12-02 — Rapeseed close-up photo (pasted image, no link)

`grass` `look` · looked at in full

- A stock-style macro of rapeseed racemes in a sunlit field, shallow depth of field. Matt's verdict against our
  first plant: the stalks are right (maybe a little less dense); the flowers are too flat, real ones are cupped,
  though that will not read at field scale.
- What our plant lacks: **pods run a long way down each raceme** (20-30 cm, ladder-like), each a long thin silique
  (5-8 cm) on a short stalk, **arching upward** at 40-60 degrees from the stem. Ours are short and bunched near the
  top. The open flowers are a **loose cluster** at the very top with a few buds above, not a dense dome.
- Stems and pods are a clean bright green in full sun; the field behind dissolves into pure yellow. Backlit petals
  glow (translucency matters in G7).
- Follow-ups: pod zone length and pod curvature as parameters; cupped petals only if a close view ever needs them.

## 2026-12-01 — "Three.js Particle-Based Fluids" (Dan Greenheck, 2026-09-28)

<https://www.youtube.com/watch?v=LF8G4DJAgV0> · demo <https://dgreenheck.github.io/threejs-particle-fluids/> ·
source <https://github.com/dgreenheck/threejs-particle-fluids> · `water` · read from description

- Open-source particle fluid simulation in three.js. Candidate prior art for water at the hydrology milestone
  (puddles, prairie potholes, ditch runoff after rain). Check its license before reading closely.

## 2026-12-01 — "I Built an Interactive 3D Buddha & Bodhi Tree in ONE HTML File" (The Aparajita Group, 2026-11-16)

<https://www.youtube.com/watch?v=OG9Ol7hpN3g> · `trees` `sky` · read from description

- A ~23 KB single HTML file: procedural tree with 750 instanced leaves (lathe, tube and sphere geometry), lanterns,
  lotuses, and a GLSL sky you can scrub from night to golden dawn. Paid template; the takeaway is how little code a
  convincing small scene needs, and the time-of-day sky as one shader.

## 2026-12-01 — "Add an Interactive 3D Model to Your Website" (Dan Greenheck, 2023-06-24)

<https://www.youtube.com/watch?v=aOQuuotM-Ww> · `workflow` · read from description

- A beginner tutorial on loading a downloaded glTF model (a Sketchfab Millennium Falcon). The asset-import route we
  are deliberately not taking; low priority.

## 2026-12-01 — "Optimizing a Procedural Cyberpunk City in Three.js" (Simone Andreotti, 2026-07-16, short)

<https://www.youtube.com/shorts/dv_31S6hkdc> · sandbox <https://lab.simone-dev.com> · `structures` · read from
description

- A whole city generated on the fly from asset-free code, with improved building generation, physical streetlights
  and big rendering optimizations. Reference for towns along the highway (Moose Jaw, Regina) much later.

## 2026-12-01 — "This Ink Painting Is a 3D Game" (Trân Nguyễn, 2026-12-01, short)

<https://www.youtube.com/shorts/sDU7r8JfKCg> · `look` `sky` · read from description

- A live three.js scene turned into an ink-wash painting by **one full-screen shader**: noise brush streaks on the
  cliffs, ink lines wherever the depth buffer jumps (edge detection), every color drained except red, low-pooling
  distance mist, then paper fibers and a vignette. The 36 stone pillars are generated from noise, with no textures.
- Takeaway for `docs/STYLE.md`: proof that the final look can live in a single grade/post pass over an otherwise
  neutral world. That is how we keep "photographic vs painterly vs stylized" reversible. Also worth stealing:
  mist that pools low, for prairie mornings and river valleys.

## 2026-12-01 — img2threejs: photo of an object → code-only three.js model (two videos + repo)

<https://www.youtube.com/watch?v=PxEK-k6Efi0> (DesignCourse demo, 2026-07-21) ·
<https://www.youtube.com/watch?v=Nyj1AOQEdz8> (auto-generated repo podcast, 2026-08-18) · repo
<https://github.com/hoainho/img2threejs> (Apache-2.0, ~22k stars, v2.0.1, pushed 2026-12-01; README read) ·
gallery <https://img2threejs.io/> · `structures` `workflow` `look`

- An agent skill (works under Claude Code) that takes one reference image and writes a TypeScript `THREE.Group`
  factory that rebuilds the object from primitives, procedural shaders and generated geometry: no meshes, no
  downloads. Output is code with pivots, sockets and colliders, ready to animate. Matt's reaction: "HOLY SHIT".
- **How it works is the part to steal for our own harness:** staged build passes (blockout, structure, form,
  material, surface, lighting, interaction, optimization), each rendered from controlled cameras and
  vision-reviewed against the reference, self-correcting until gates pass. Deterministic Python scripts do the
  validation and gating; model tokens go only to visual judgment and code. Same shape as our golden-view loop.
- **Where it fits fields:** man-made props from Matt's photos (the air seeder in `reference/drive/3.webp`, grain
  elevators, road signs, power poles). Caveat: it rebuilds *one* object; our world wants *families* (every elevator
  a little different), so a reconstruction would be the starting point that we then parameterize by seed.
- Before installing: security check per the tool-belt rule (it runs `npx` and Python scripts), and decide it at the
  props milestone, not now.

## 2026-12-01 — "Zooming past 100km mountains build in Three.js + webgpu" (KennyCreates, 2025-08-14)

<https://www.youtube.com/watch?v=yf-iwefyCNI> · `terrain` · read from title and description

- Fly-through of 100 km-scale mountains from "a quadtree, two textures, and a fly camera" in three.js WebGPU.
- Takeaway: a **quadtree** is the standard way to stream huge terrain: the ground is split into squares that
  subdivide near the camera and merge far away. Our prairie drive is long, so terrain needs this; note it for the
  terrain milestone. A drive across a province is a 100 km problem.

## 2026-12-01 — "Procedurally Generating Planets with Three.js" (Dan Greenheck, 2023-12-10)

<https://www.youtube.com/watch?v=SA1JQORFPlI> · demo <https://dgreenheck.github.io/threejs-procedural-planets/> ·
source <https://github.com/dgreenheck/threejs-procedural-planets> · `terrain` · read from description

- Open-source planet generator (noise-layered terrain on a sphere). Planet scale is not our plan; useful mainly as
  readable reference for layered-noise terrain.

## 2026-12-01 — "I Suck At Art So I Made An Open Source Procedural Tree Generator" (Dan Greenheck, 2024-07-18)

<https://www.youtube.com/watch?v=8zMbJmuwEUc> · demo <https://dgreenheck.github.io/tree-js/> · source
<https://github.com/dgreenheck/tree-js> · `trees` · read from description; 19-minute video with captions

- EZ-Tree: an open-source procedural tree generator for three.js, the same one used in the Grassworks forest demo.
  Greenheck also wrote the WebGPU/TSL Claude skill noted in `04-code.md` and runs Three.js Roadmap.
- **To do when trees start:** read the full transcript and the source (check its license), and treat it as the
  main prior art for shelterbelt and aspen generation.

## 2026-12-01 — "This Forest Has Zero 3D Models" (Trân Nguyễn, 2026-11-27, short)

<https://www.youtube.com/shorts/G1J2fo84JfA> · `trees` · read from description

- Spruces from code: a tapered tube for the trunk, branches in rings rotated by the golden angle (137.5 degrees),
  instanced so ten trees cost six draw calls.
- Takeaway: the golden angle is how real plants space leaves and branches (phyllotaxis). Use it for canola's
  branching and flower spiral too, not only trees.

## 2026-12-01 — "How to create leaves in Three.js" (Bruno Simon, 2025-01-17, short)

<https://www.youtube.com/shorts/sgIv5nlIjGk> · `trees` `texture` · read from title and description

- Leaves in TSL from the author of Three.js Journey. **To do when trees start:** watch it frame by frame.

## 2026-12-01 — "Procedural Generation in Threejs - trees, rocks, stones, grass and terrain" (Lambda Games, 2026-04-19)

<https://www.youtube.com/watch?v=Zg81murknG0> · `trees` `terrain` `texture` · read from title and description

- In-house three.js tools that generate trees, rocks, stones, grass, flowers, textures and terrain for a browser
  game. Same ambition as ours; no detail in the description. Worth a frame-by-frame look for rocks and textures.

## 2026-12-01 — "Building a Real-Time Woodland Stream in Three.js" (Alex Vainshtein, 2026-11-16)

<https://www.youtube.com/watch?v=HMLfLwvJg4c> · `water` `look` · read from title and description

- A custom three.js environment engine: camera path down a trail to a waterfall, with rocks, riverbanks, vegetation
  and lighting in the browser. A quality bar for water and riverbanks when hydrology comes.

## 2026-12-01 — "Procedural Planet Generation (WebGL)" (Sergii Filiuk Dev, 2025-03-12)

<https://www.youtube.com/watch?v=uONT7vek3Yo> · `terrain` · read from title and description (no detail given)

- A procedural planet demo. Planet-scale is not our plan (we are a flat-ish prairie), so this is low priority.

## 2026-12-01 — Three.js Grassworks, three more videos (Muhammad Bilal Khan, Oct 2026)

<https://www.youtube.com/watch?v=3Q9x-51x_OE> (v1.1.0) · <https://www.youtube.com/watch?v=KOwpj7d-R_M> (color
maps preview) · <https://www.youtube.com/watch?v=ywhGEeOQwvA> (forest demo) · `grass` · read from descriptions

- Five Grassworks videos in the log now, so it is clearly the most visible three.js grass system. It is paid and
  closed source, so we study its feature list rather than its code. Its v1.1.0 fixes read as a checklist of the hard
  parts: smooth LOD transitions with less popping, billboard grass in the far field, and recovery after trampling.
- The forest demo mixes procedural grass with EZ-Tree trees and a downloaded Sketchfab house: a good look, but not
  all from code.

## 2026-12-01 — "Build a playable Three.js game with GPT-6 Astra on PixVerse" (PixVerse, 2026-09-18, short)

<https://www.youtube.com/shorts/YZYXBSjHzec> · `workflow` · read from description

- The scene and character were made by an image/video generation model, then wrapped in a three.js game. This is
  the opposite of our approach (generated assets, not code), useful as a contrast.

## 2026-12-01 — "This Castle Builds Itself" (Wawa Sensei, 2026-11-21, short)

<https://www.youtube.com/shorts/DXXD4lLsNzM> · `structures` `workflow` · read from title and description; the
short has no transcript

- Every castle is different, generated by wave function collapse (WFC) in three.js. The full video is "The Algorithm
  That Generates Infinite Worlds" on the same channel; worth reading if we use WFC.
- WFC assembles a structure from tiles, each tile allowed only beside compatible neighbors. It fits the *built* world
  later: farmsteads, towns, grain-elevator sites, fence and shelterbelt layouts. Watch-out for our rules: WFC is
  usually fed hand-made tile meshes; our tiles would have to be generated too.

## 2026-12-01 — "Three.js world from code: a tiny Paris builds in eight stages" (xar, 2026-11-06, short)

<https://www.youtube.com/shorts/d9oKbhAnfRM> · live demo <https://globetrot.mulualem.com> · `workflow` `terrain`
`roads` · read from title and description

- A no-modeling three.js world (React Three Fiber, WebGPU with a WebGL2 fallback) whose generator runs in eight
  ordered stages: height field, terrain, roads, parcels, buildings, props, vegetation, water. AI agents wrote the
  scripts; the author directed and judged every result. That is our working model exactly.
- Takeaway for us: an explicit, ordered **generation pipeline** where each stage reads the fields the earlier
  stages wrote. For the prairie: height, hydrology, survey grid and roads, field parcels (crop per square-mile
  section), shelterbelts and farmsteads, then plants. Their water comes last; ours should come early, since
  moisture decides what grows.
- The Eiffel truss was grown by a Blender script. Code, but it produces a stored mesh; we prefer generating at
  runtime.

## 2026-12-01 — "GPT-6 Astra + Three.js Creates 3D Trains with Code" (CodeWithRameshAI, 2026-09-11, short)

<https://www.youtube.com/shorts/3b2ALzycwDk> · `structures` · read from title and description

- Trains built at runtime from dimensions and cross-section profiles (profile-based modeling), with code-driven
  wheel animation and explode/reassemble effects.
- Takeaway: **profiles swept along paths** are the cheap way to make man-made objects from code. The same idea
  builds our road (a cross-section swept along the road curve), rails, fences, and grain-elevator walls. Prairie
  railways run beside the highway; a passing grain train would sell the place.

## 2026-12-01 — "Three.js Grassworks v1.2.0 | Color Maps and More" (Muhammad Bilal Khan, 2026-10-28)

<https://www.youtube.com/watch?v=PDGQAODcI30> · `grass` `texture` · read from description (32 s, no speech)

- The paid three.js grass system (already in research lane 4, `04-code.md`) adds color maps: grass color varies
  across the world, with an in-scene painting tool and texture export.
- Takeaway: a color map is the right idea, but for us it is a **generated field**, not a painted texture: color from
  moisture, soil, crop type, bloom stage and per-clump hash. Same output, no painting.

## 2026-12-01 — "AI Just Changed Everything in Three.js" (Nikandr Surkov, 2026-11-28)

<https://www.youtube.com/watch?v=NH2pyPoNbG8> · `workflow` `look`

- A survey of ~800 three.js posts since Oct 10, 2026. Many no-asset, code-only worlds built with Claude: Leon Lin's
  ancient Greek city (prompt reportedly public), Chetaslua's world (~12 hours), Blendi's painterly world of ~1.5M
  brush strokes at ~200 fps (Fable 5.2, under an hour).
- Why three.js suits an agent: the world is just text; write, open in a browser, look, fix. No engine install.
- The catch that matters for us: the standout pieces were hours or days of a person steering, not one prompt.
  That is our plan: a tight loop with Matt's eye on it.
- Follow-up: lane 3 of the grass/wind research is tracking down those builds' prompts and techniques.
