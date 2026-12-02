# 07: Far tree impostors (300 m to 6 km)

Written 2026-12-02 from the research brief. Fast pass (about 15 minutes). No web fetches were made in this pass, so
nothing here is tagged VERIFIED. Tags: SOURCE = a named talk, paper or doc we know and recall well, but did not
re-open today; UNVERIFIED = recalled or inferred, check before relying on it. Design judgments are ours.

## 1. How shipped games draw distant trees

| Approach | Who | What it is | Fits us? |
|---|---|---|---|
| Camera-facing billboard, one baked texture (SOURCE) | SpeedTree "billboard" LOD, most engines since 2000 | Cross-fade the last mesh LOD to one quad, textured from a bake (albedo, normal, sometimes AO) | No: needs a bake |
| 360 billboards, N baked views (SOURCE) | SpeedTree 8+ "360 billboards": 8-16 pre-rendered views, blended by view angle | Fixes the flat look when walking around a tree; costs atlas memory | No: baked |
| Horizontal billboard (SOURCE) | SpeedTree: a second quad lying flat, for top-down views | Only matters for aerial cameras | Skip: ground-level camera |
| Octahedral impostors (SOURCE) | Ryan Brucks, "Octahedral Impostors" (shaderbits.com, 2018); UE4 Impostor Baker; used for Fortnite-scale foliage | Bake a hemi-octahedral grid of views (e.g. 12x12), pick the 3 nearest, blend, optionally reconstruct depth for parallax and shadowing | Best idea, but baked; we could bake at load by rendering our own geometry aspens once |
| Procedural impostor in the pixel shader | Not a named shipped method that we know of | Evaluate a few analytic shapes per quad | Yes: this is our plan |
| Horizon Zero / Forbidden West (SOURCE: Sanders, "Between Tech and Art: The Vegetation of Horizon Zero Dawn", GDC 2017; van Muijden, GPU-driven placement, GDC 2017) | Guerrilla | Authored LOD chains, per-species billboards and impostors, heavy GPU placement. Forbidden West details: UNVERIFIED | Takeaway: placement is cheap, the LOD art is the cost |
| Ghost of Tsushima (UNVERIFIED) | Sucker Punch | Known for hand-tuned stylized crowns, wind-synced distant foliage; no distant-tree talk we can cite | Takeaway: color and value grouping beat detail |
| Red Dead 2 (UNVERIFIED) | Rockstar | Long forests read as dark masses with lit crown tops and heavy aerial perspective (Digital Foundry style analyses, not re-read) | Same takeaway |
| Far Cry 5 (UNVERIFIED) | Ubisoft Montreal | Forested hills in Hope County; terrain and vegetation talks exist (GDC 2018, procedural world generation) but we did not confirm the tree LOD details | Placement rules matter more than the impostor |
| MS Flight Simulator 2020 (UNVERIFIED) | Asobo | Autogen trees placed from Bing data; far trees are cheap crossed quads or low-poly proxies; ground-level look is not its strength | Counter-example: great scale, weak trees at 300 m |

Which fits "procedural, code-only, no baked textures": a pixel-shader impostor that carries the same crown recipe as
the near geometry aspens (same palette, same lobe layout from the tree's seed). An octahedral bake is the
fallback if the analytic look stalls. A load-time bake would still be code-only, but adds an atlas, view
blending, and pop between views, so we start without it.

## 2. What makes a far tree line read as trees

Observations from the reference approach (our photos, `reference/README.md`) plus standard landscape-painting
practice (`04-composition-drawing.md`). None of this is from a measured source; it is the checklist we will judge shots by.

1. **Silhouette bumps with sky gaps.** The top edge is a row of rounded lobes, each 3-8 m across, with notches
   that show sky between crowns. A smooth shell fails here first. Gaps need real alpha holes, not just color.
2. **Value contrast inside the crown.** One sun side lit, the other side much darker. The shadow side can be
   about 2 to 3 stops down from the lit side at midday. Our "lump" look is mostly flat value.
3. **Tree-to-tree variation.** Hue shifts (yellow-green to blue-green), value shifts, height and width
   changes of about 20 to 30 percent. A row of identical lobes reads as a hedge or a pattern.
4. **Dark base and understory.** Below the crown the bottom third goes dark (shade, trunk stubs, shrubs), with
   a hard-ish bottom edge against the field. This anchors the tree and separates it from the grass.
5. **Haze.** Contrast, saturation and darkness all fall toward the sky color with distance. By 5 km a
   bluff is a soft blue-green band, the lobe bumps survive only as a slightly ragged top edge.
6. **How it changes with range.**
   - 300 to 800 m: individual crowns, leaf texture gone, lit/shadow sides obvious, trunks visible under crowns.
   - 800 m to 2 km: crowns merge into clumps; the lobed top edge and the sunlit-side highlights remain.
   - 2 to 6 km: one band; value gradient top to bottom, top edge ragged, color pulled toward the haze.

## 3. Lighting tricks for flat impostors

- **Sphere / ellipsoid normals per lobe (SOURCE for the general idea: foliage normals bent toward a proxy volume,
  see Sousa, "Vegetation Procedural Animation and Shading in Crysis", GPU Gems 3, ch. 16; Horizon and many
  engines do "proxy normals"; exact recipes UNVERIFIED).** For each lobe: `n = normalize(vec3(uv_in_lobe, sqrt(1 - r^2)))`
  rotated to face the camera frame; light with the sun vector. Take the max or weighted blend across lobes
  by nearest-surface (smallest depth offset), not an average, or the lobes cancel to a ball.
- **Wrap lighting.** `diffuse = saturate((n.l + w) / (1 + w))` with w around 0.3 to 0.5 for leaves. Softens
  the terminator so the shadow side keeps a little color rather than going black.
- **Translucency for backlit crowns (SOURCE: GPU Gems 3 ch. 16; Barré-Brisebois and Bouchard, "Approximating
  Translucency for a Fast, Cheap and Convincing Subsurface Scattering Look", GDC 2011).** Add
  `pow(saturate(dot(view, -sun)), k) * thickness * leafColor * sunColor` with k about 4 to 8 and a warm
  yellow-green tint. This gives the glow-through crown at low sun, and the bright rim at the edges.
- **Ambient occlusion by construction.** Darken toward the crown center (`ao = mix(0.35, 1, radial^0.7)`),
  toward the bottom of the crown and toward the ground (height ramp). Real foliage gets dark inside; this is what
  breaks the cotton-ball look.
- **Sky-lit tops.** Add hemisphere ambient: `mix(groundBounce, skyColor, n.y*0.5+0.5)`. Tops pick up pale sky
  color, which separates crowns from the darker mass behind.
- **Avoiding cotton balls.** Cotton comes from smooth gradients, perfect circles, uniform edges and white-ish
  highlights. Counter: (a) noise-perturb the lobe radius and the normal (a coarse 2D noise at about 2 to 4 cells per lobe),
  (b) a ragged outline from a second, higher-frequency noise in the alpha, (c) value breaks (dark pockets between
  lobes), (d) never exceed 1 in lit value; keep the lit side a muted yellow-green, not near-white,
  (e) lobes of different sizes (one big, 2 to 4 medium, a few small), not equal spheres.
- **Aerial perspective last.** Apply our existing fog/haze after lighting so the same shader works to 6 km.

## 4. Pixel stability without TAA

No TAA means every sub-pixel feature will shimmer when the camera or wind moves. Rules we will hold:

- **Minimum on-screen size.** Clamp each quad's pixel height to at least about 4 px (about 2 px wide) and fade
  its alpha by area below that, so it dims instead of flickering. At 5120x1440 with our FOV, 4 px is about
  25 to 40 m of tree at 5 km, so most far trees are already at the limit: we need clumps there, not single trees.
- **Alpha to coverage (SOURCE: Ben Golus, "Anti-aliased Alpha Test: The Esoteric Alpha To Coverage", 2017;
  WebGPU supports `alphaToCoverageEnabled` on the pipeline, which needs MSAA; we must check whether our
  pipeline renders to an MSAA target: UNVERIFIED).** If MSAA is not available, use analytic edge AA:
  `alpha = saturate((sdf) / fwidth(sdf) + 0.5)` on each lobe's signed distance, fully deterministic and stable.
- **Hashed or stochastic alpha is out** (SOURCE: Wyman and McGuire, "Hashed Alpha Testing", HPG 2017, needs
  TAA to resolve noise): it will crawl without temporal filtering.
- **Fade lobes into one mass below a few pixels.** For lobe i of radius r_i (in pixels), weight
  `w = smoothstep(1.0, 3.0, r_i_px)`. Lobes below 1 px contribute zero, and the crown SDF is replaced with
  a union blended toward one ellipse, whose size is the crown's overall extent. Net effect: far trees become
  one soft bump, never sparkle.
- **Deterministic jitter.** Per-tree variation comes from a hash of world position, never of screen position or
  frame, so a tree looks the same from frame to frame.
- **Wind** on far impostors: only a slow, tiny sway of the crown top (under 1 px at 2 km) or none.

## 5. Recommendation for us

**Representation.** One instanced camera-facing quad per tree out to about 1.2 km, then one quad per clump of
3 to 6 trees from 1.2 km to 6 km (the clump is a lobe union with more lobes and a wider footprint). Quads rotate
about the vertical axis only (cylindrical billboard), so crowns do not lean when the camera pitches. Draw over a
lowered shell (shell top at about 60 to 70 percent of crown height) so the shell is the dark understory band,
and the impostor supplies the crown top and gaps.

**Crown SDF.** 5 lobes for single trees (1 main, 3 medium, 1 small cap), 7 for clumps; centers from a hash of the tree seed.
Lobe radii 0.35 to 0.55 of the half-width. Bottom 15 percent is a trunk stub (2 to 4 px wide at 300 m, a dark
rectangle with small canopy skirt) that hides beyond about 1.5 km.

**Shading formula (per pixel, nearest-lobe normal):**
```
n      = nearest lobe sphere normal, with noise tilt
diff   = saturate((dot(n, sun) + 0.4) / 1.4)
trans  = pow(saturate(dot(view, -sun)), 6) * (1 - ao) * 0.6        // backlit glow
rim    = pow(1 - saturate(dot(n, viewFacing)), 3) * backlit * 0.5
ao     = mix(0.35, 1.0, radial^0.7) * mix(0.45, 1.0, heightInCrown)
amb    = mix(groundBounce, skyColor, n.y * 0.5 + 0.5) * 0.5
color  = leaf * (sunColor * diff + amb) * ao + trans * warmLeaf * sunColor + rim * sunColor
color  = mix(color, haze, 1 - exp(-dist * k))
```
Per-tree hue and value offset from hash (about plus or minus 6 percent value, plus or minus 8 degrees hue).

**Fade distances (starting values, tune in the harness):**
- 350 to 500 m: cross-fade from geometry aspens to full impostor (dither-free: fade the impostor alpha in
  while the geometry stays solid until covered, then pop the geometry off behind it).
- 500 m to 1.2 km: single-tree impostors, full lobes.
- 1.2 to 3 km: clumps, lobes faded below 3 px, trunk gone.
- 3 to 6 km: clumps become one soft lobe band; lighting reduces to value gradient plus haze.

**Counts and cost (estimates, UNVERIFIED until we measure).** Single trees: about 4,000 within 1.2 km.
Clumps: about 3,000 from 1.2 to 6 km. 7,000 instanced quads, each covering 10 to 60 px wide at 5120x1440 is
a small fill load (a few percent of a frame). Vertex cost trivial; the fragment shader is 5 to 7 SDF
evaluations plus noise, so keep it to one texture-free pass with early-out at the quad corners. Cull per
tile on the CPU or in a compute pass, keep quads sorted far-to-near only if we blend (we do not: use
coverage AA and depth write).

**Do first, measure first.** (1) Build one impostor row at 600 m, compare against a geometry aspen row in the
same frame. (2) Pixel-metric the top-edge raggedness and the lit/shadow value ratio against the reference photos.
(3) Only then add clumps and haze tuning. If the analytic crown still reads as cotton after step 2, bake an
octahedral atlas from our own geometry aspens at load time (a code-only bake) and blend that in at 300 to 1,200 m.

## Open items
- Confirm whether our WebGPU pipeline can use alpha-to-coverage (MSAA target) or we use analytic edge AA only.
- Re-open the GDC/SIGGRAPH talks above and upgrade tags to VERIFIED where we can quote a number.
