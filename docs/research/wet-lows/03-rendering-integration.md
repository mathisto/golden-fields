# Wet lows: rendering integration (basin states and swales)

Scope: stateless fields only (pure function of world x, z, a CPU twin, no textures, no simulation). Read-only pass over
the code on 2026-12-02. Line numbers are from that checkout. Nothing was built or measured here.

## Part 1. Prior art: drainage lines without flow simulation

Sources actually read (fetched) are marked READ. Others are search-result summaries only and say so.

| Technique | Source | What it gives | Per-pixel cost at 5120x1440 |
|---|---|---|---|
| Analytic noise derivatives, fed back into the fBm sum (each octave scaled by 1/(1+dot(d,d))) | Quilez, [More Noise](https://iquilezles.org/articles/morenoise/) READ | Flat areas beside rough ones: erosion-like look, plus exact slope for free | Cheap. Derivatives reuse the value computation; the article calls them extremely cheap next to central differences (about 5x slower) |
| Gradient noise with analytic derivatives (2D and 3D) | Quilez, [Gradient Noise Derivatives](https://iquilezles.org/articles/gradientnoise/) READ | The building block for "distance to the zero set": d is about abs(n) / length(grad n) | One noise call, a few extra multiplies |
| Per-point erosion filter: gully stripes aligned to the negative height gradient, cos for height and sin for slope, blended over a cell grid with random pivots, smaller gullies branching off larger | Rune Skovbo Johansen, [Fast and Gorgeous Erosion Filter](https://blog.runevision.com/2026/03/fast-and-gorgeous-erosion-filter.html) READ. Lineage per a search summary: Fewes "Terrain Erosion Noise" and Clay John "Eroded Terrain Noise" on Shadertoy (the Shadertoy page returned 403, so NOT read; license unclear, so write our own) | Branching gully networks, every point independent, GPU friendly | Moderate to expensive: several octaves, each reading the neighboring cells, each octave consuming the previous gradient. The post gives no per-sample numbers. A Rust/WGSL port exists ([bevy_erosion_filter](https://docs.rs/crate/bevy_erosion_filter/latest/source/README.md), search summary only) |
| Domain-warped sine channel (sin of a warped coordinate, then 1 - abs) | Common Shadertoy idiom; no page read | One meandering line family per warp | Cheapest: 1 to 2 noise calls. Parallel stripes, not a network |
| Ridged and billowed noise valleys (1 - abs(n)) | Standard fBm variant; no page read | Valley lines at the zero set of n; closed curves and junction-free | 1 noise per octave; one octave is enough for a swale |
| Worley (cellular) channel networks | Not sourced here. Worley edges (F2 - F1 near 0) give polygon-like ditches, not drainage | Wrong shape for swales (reads as a field-ditch grid) | 9 cell lookups: too dear, rejected |

Verdict for 5120x1440. Rejected: the full erosion filter for swales (it is a heightfield tool; our ground is already
shaped, and a gully is a 5 to 15 m grassed strip, not terrain). Adopted: one octave of ridged noise valley, the zero
set of a low-frequency `gnoise`, with the distance estimate abs(n) / length(grad n). The gradient costs either two
extra `gnoise` taps (finite difference) or an analytic variant written once in `noise.js` and `noise-gpu.js`. The
finite difference is fine for a first cut; swale lines are smooth, so a 2 m step is stable. Domain-warp the input by a
second, lower-frequency `gnoise` so the lines meander (prairie swales bend between sloughs; they do not run straight).

Cost anchor from the brief: a per-pixel valley evaluation once cost about 0.9 ms at 5120x1440 (the valley is a heavier
function than this one). Three `gnoise` taps plus one warp tap is four taps. Our estimate is 0.1 to 0.25 ms in the
shell fragment stage if applied everywhere. UNMEASURED; measure before keeping.

## Part 2. Codebase integration

### Where slough placement lives

- CPU: `sloughCellCpu(p, ci, cj)` at `src/slough.js:26-41`. One slough per `sloughCell` (350 m) cell. It draws
  `r(1..6)` (`:29`), a moisture sample `moist` (`:30`, already the hook: wetter ground gets more sloughs, `:31`), then
  center, radius, aspect, rotation and `id` (`:33-40`).
- GPU twin: `cellFn` at `:57-84`, same hashes (`r(k)` at `:59`), returns signed distance, `1e9` where absent (`:83`).
- `sdFn` at `:85-100` loops over 4 cells (`Loop`, `n = u.cells4`, `:92-95`) and takes the min. `sloughSD(u, xz)`
  (`:101-107`) is the only public GPU entry. The 4-cell cost is the main risk (below).
- Mesh: one instanced disk (`createSloughs`, `:127`). Instance data is two `vec4`s: `r0 = (cx, cz, R, id)` and
  `r1 = (aspect, rot, 0, 0)`; the two spare slots `r1.z`, `r1.w` (`:132`, filled at `:195`) are free for state.
  Water vs reed is chosen per vertex at `:141` (`isWater = din > sloughReed`), the heights at `:148`, the colors at
  `:152-175`.

### Slough state: where it is chosen

Choose per slough, from a fresh hash plus the moisture already computed, so it costs one more `r(7)` and no new noise.

```
// sloughCellCpu, after :40 (and the same lines in cellFn after :66)
const st = r(7) + 0.35 * (moist)        // moist in about [-1, 1]: wetter cells lean toward open water
state = st < p.sloughOpen ? 0 : st < p.sloughOpen + p.sloughMeadow ? 1 : 2   // 0 open, 1 wet meadow, 2 dry basin
```

Prefer a share parameter over fixed thresholds: add `sloughOpen` (default ~0.45) and `sloughMeadow` (~0.3; dry gets
the remainder) next to `sloughDensity` in `src/state.js:137`. Return `state` in the CPU object (`:40`) and write it to
`A1[i*4+2]` in `follow` (`:195`; the cache key at `:185` must gain both params). Visual rule: "sometimes a salt rim"
is a sub-flag of dry: `salt = state === 2 && r(8) < 0.35`, stored in `r1.w`.

Also fold the state into the keep-out. Today everything inside the reed edge is bare of crop and shell
(`canopy.js:231`, `canola.js:112`). Real wet-meadow and dry basins are often farmed through in dry years. Proposed
(settled by Matt, not by us): open water keeps the full keep-out; meadow and dry keep out only the inner part of the
basin (`R * 0.8`) and let the ring of foxtail barley grow in the zone between 0.8 R and R.

### What each state renders

| State | Water disk | Ring and fill (disk mesh) | Crop shell (canopy.js) | Canola plants (canola.js) |
|---|---|---|---|---|
| 0 open water | As now: sky mirror in the center (`:156-168`) | Cattail band as now (`:140`, `:148`) | Hole (`:231`) | Keep-out at `sloughSD > 0.5 + r(106)*1.2` (`canola.js:112`) |
| 1 wet meadow | Off: `isWater` false, y = ground + 0.02 | Green sedge fill (bright, `mix` toward a lush green by `din`), no reed rise: `reedTop` times 0 | Hole stays, but the hole is the disk mesh, so the mesh must paint the meadow | Same keep-out, minus a ragged 0.6 R of margin |
| 2 dry basin | Off | Center: cracked mud (pale tan, a cheap crack term, see below). Ring: foxtail barley (straw-gold, 40 to 60 cm). Optional salt rim: near-white band 0 to 3 m outside the mud | Hole for the mud core only; ring is painted by the mesh | Keep-out to 0.8 R |

Concrete code points:

1. Water vs reed branch, `slough.js:141-150`: gate `isWater` by `state < 0.5`, zero `reedTop` for state > 0.5 (cattails
   stay for state 0; wet meadow can keep a short sedge fringe). Read `state` as `a1.z` (`:131`) and pass it with
   `varying` like `vWater` (`:150`).
2. Colors, `:153-175`: add `meadowC`, `mudC`, `foxtailC`, `saltC` constants beside `water`, `reed` (`:152`); choose by
   `vState` and `din / R` (radial fraction is `1 - f`, already available as `f`, `:133`). Reuse the
   `hash`-per-3-cm facet trick at `:172` for speckle. Cracks: `abs(fract(...) - 0.5)` on a warped cell grid, or the
   existing `gnoiseNode` at two scales with a threshold on the ridge `1 - abs(n)`; band-limit by the pixel footprint
   like the tramlines do (`canopy.js:188-189`).
3. The far shell also needs to see dry basins when the disk mesh is not drawn (the disk is instanced for everything
   within 5 km, `:189`, so the mesh alone suffices; the shell just keeps its hole).
4. Plant keep-outs read `sloughSD` today (`cereal.js:57`, `forage.js:59`, `legumes.js:56`, `cattails.js:54`,
   `canola.js:112`). The simplest change that touches no call site: leave `sloughSD` as the outer edge of the reed
   ring, and add a second export `sloughInner(u, xz)` only if the dry-basin farming margin is wanted.
5. State at the pixel (needed only if the shell, not the disk, colors the ring): extend `cellFn` to return `vec2(sd,
   state)` and `sdFn` to carry the winning state (a `vec2` `toVar`); `sloughSD` returns `.x` so existing callers do not
   change. The cost is one extra select per cell, not a new evaluation. Do not call a second `sdFn` for state.
6. Birds, cattle, waterfowl read `listSloughs` (`birds.js:343`, `cattle.js:210`, `waterfowl.js:131`); they must skip
   `state !== 0` for ducks and keep cattle drinking at open water only. These are CPU-side; the object field is enough.
7. Moisture coupling: wet years and dry years are a global scalar. Add `p.wetness` (0..1) that shifts the thresholds
   above, so one slider turns every open basin into a meadow or mud. That is a uniform; no extra per-pixel cost.

### Swale field

Function: `swaleD(u, xz)` returns signed distance to the swale centerline (meters), 1e9 where none. Put the CPU twin
`swaleDCpu(p, x, z)` and the GPU `Fn` in a new `src/swale.js`, next to `valley.js`, and export both. Shape:

```
// stateless: the zero set of low-frequency noise, warped
q   = xz + 60 * (gnoise2(seed+901, xz / 900))                  // meander
n   = gnoise(seed + 903, q / 520)                                // ~ 0.5 km valley spacing
g   = length( (gnoise(q + e*x) - n, gnoise(q + e*z) - n) / e )   // finite diff (or analytic variant)
d   = abs(n) / max(g, 1e-3)                                      // meters to the line
```

Gating so only some fields carry one: multiply by a per-quarter hash (`fieldFn` already hashes `qi, qj` at
`landcover.js:133-135`; a swale is present where `hash2Node(s + 21, qi, qj) / U32 < p.swaleShare`). Because the line is
the zero set of a continuous noise, it is automatically continuous across field boundaries and passes under the grid
roads, where a culvert is implied (the shell's gravel and ditch masks at `canopy.js:204-210` already win over crop).
Reject near roads, yards, valley, bluffs, and sloughs exactly as `cellFn` does (`slough.js:68-71`), by sampling the
existing `roadClear`, `yardAt` and `valleyClear` instead of duplicating them.

Outputs per pixel: `w = smoothstep(wHalf + fw, wHalf - fw, d)` with `wHalf` about 4 to 9 m (varied by a hash of the
quarter; widens where `n` is flatter). Consumers:

- Crop shell color (`canopy.js:157-218`): after `c0` (`:208`) add `c0 = mix(c0, cNative-ish grass * mot, w * 0.85)` and
  skip tramlines and weed band inside it (`.mul(1 - w)` into `tram` and `weed`, `:189`, `:193`). Only the fragment
  color needs `w`. Do not add it to `opacityNode` (`:230-231`): a grassed swale is not a hole, it is a color change.
- Canola plants (`canola.js:105-112`): one more `fade.mul(step(r(109) * 1.5 + wHalf*0.6, d))`, so the swale is bare of canola
  with a ragged edge. Plants run in the near compute pass only (about 100 to 250 m), so the cost is small there.
- Other crops that draw stems or heads near the camera (`cereal.js:57`, `legumes.js:56`, `forage.js:59`): add the same
  `swaleD` greater-than test, or leave them unchanged and accept crop in the swale (cheaper; recommend leave until
  seen).
- Ground dip: if the terrain `groundH` accepts an additive term, subtract about 0.3 m times `w` (a profile smoothing
  with `smoothstep`) so the swale catches light. We did not find `groundH`'s definition in the files we were pointed
  at; check it first. A dip must leave sloughs' water at ground + 0.15 (`slough.js:148`) coherent.

LOD: the far shell reaches kilometers. Fade the swale to its area average with the pixel footprint
(`fw = abs(dFdx(d)) + abs(dFdy(d))`) and cut the term beyond about 1.5 km (`mix(..., smoothstep(900, 1500, dist))`), as
`mot` fades at `:198`. At that range a 12 m strip is under a pixel anyway.

### Cost risks

- `sloughSD` is already evaluated in the shell opacity stage (`canopy.js:231`) and in the canola compute pass
  (`canola.js:112`) and per stem in four other systems. Each call runs four `cellFn` bodies (`:92-95`), each with a
  `gnoiseNode` for moisture (`:60`), a second for the edge (`:78`), and road and valley calls. Adding `state` to the
  returned vec2 is nearly free; adding a *separate* state call would double it. Do not.
- The shell fragment shader already carries `fieldFn` with valley cover and was split into a `cover:false` variant for
  compile time (`landcover.js:154-155`, `:169`). A swale term inside the fragment stage should be a small `Fn` with a
  uniform-bound Loop-free body; avoid inlining it twice (once in `canopy.js` color and once in `fieldFn`).
- Compile time: this codebase notes a 110-135 ms hot reload (`docs/HARNESS.md:206`). Keep new nodes in their own `Fn`
  with a type signature (the pattern at `slough.js:81-84`) so the compiler emits them once.
- Per-pixel budget: the valley function once cost about 0.9 ms; swale (four taps, no loop) should be a fraction of
  that. Measure with the harness before and after; gate the swale on `p.swaleShare > 0` so the off state is free.
- Mesh facet cost: the slough disk is 9 rings by 64 segments by up to 256 instances; adding cracks per pixel is
  free relative to that.
- Both fields stay stateless and deterministic: the only inputs are `p.seed`, the cell hashes, and the world
  coordinates. The CPU twins mirror them (`sloughCellCpu` and a new `swaleDCpu`), so cattle, birds and any probe agree
  with what the GPU draws.

### Suggested order

1. Add `state` and `salt` to the CPU twin and `follow`; color-only change in the disk mesh (states 1 and 2). Look.
2. Wire `p.sloughOpen`, `p.sloughMeadow`, `p.wetness`; skip water-bird spawns for non-open.
3. Add `src/swale.js` with the finite-difference version, CPU twin first, compare CPU vs GPU numbers through the bridge.
4. Color in the shell, then canola keep-out; measure the frame time at the 5120x1440 view; keep or cut.
