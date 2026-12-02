# Insects: integration study (lane 3)

Scope: cabbage whites and sulphurs, honey bees over blooming canola and the ditch, dragonflies at open sloughs, all within ~40 m of the camera, as a stateless field ("fields, not agents"). Line numbers are from the tree at 2114417. No source was edited.

## Verdict in one paragraph

Use the CPU-record instanced field (the `birds.js` pattern), not a camera-following GPU grid. Cache the per-cell world facts (crop, ground height) in a memo, so the per-frame CPU work is only the closed-form pose of 200-600 insects. Everything is a hash of (seed, cell, slot, hop number), so the world stays stable as the camera moves. Estimated cost: ~0.1 ms CPU, ~0.05 ms GPU, a 28 KB upload.

## 1. CPU records vs a GPU grid

| | CPU records (birds, waterfowl, cattle) | GPU grid (ditchgrass, forage) |
|---|---|---|
| Fit for sparse things | Good: only live insects exist | Poor: ditchgrass launches `NA*NX*4` = 86k instances and ~80% die in the vertex stage; M1 lost 0.7 ms to that (`ditchgrass.js:21-23,54-56,118`) |
| Needs crop and bloom test | `fieldAtCpu` / `fieldsOfQuarterMemo`, cacheable | Per-vertex `fieldAt` WGSL: heavy (`landcover.js:131-168`) |
| Needs wind, ground height, slough list | CPU twins exist (`windClock`, `groundYcpu`, `listSloughs`) | `windAt` per vertex is the whole gust-band stack (`wind.js:73-108`) |
| Perch and hop schedule | Easy in JS (branches, a few hashes) | Branchy per-vertex hashes |
| Cost at 200-600 | ~0.1 ms CPU | GPU cost fixed by the grid size, not the insect count |

A grid wins only when elements number in the tens of thousands (grass). At ~300 it loses on every axis. Birds already write ~hundreds of records per frame this way (`birds.js:146-156,372-373`), the buffer being 3 `attributeArray` vec4 per instance (`birds.js:70-72`), with `MAXB = 1024` (`birds.js:18`). Use `MAXI = 1024`.

## 2. Record layout (3 x vec4, same shape as birds)

```
r0 = (x, y, z, size)                 size = wingspan m (the pixel clamp reads it)
r1 = (fwd.x, fwd.y, fwd.z, roll)     forward unit vector (the shader normalizes, birds.js:82) and bank
r2 = (wingAngle, kind, fold, variant)
```

`kind` 0 cabbage white, 1 sulphur, 2 honey bee, 3 dragonfly. `fold` is 0 open to 1 closed (butterfly at rest, wings vertical over the back; dragonflies perch wings flat, so fold stays 0 for them). `variant` is a 0..1 hash for color and size jitter. Write with a `put()` like `birds.js:146`. The `stats.near` pattern (`birds.js:140,154-155`) gives the bridge a camera target.

Template (one mesh, like `birdGeometry`, `birds.js:39-59`): a body strip along z plus 4 wing panels (fore and hind, both sides) tagged in `position.y`. Butterflies fold the 2 hind panels into the fore ones (chord scale in the shader). Bees use only a blur-angle pair of tiny translucent wings. The dragonfly uses all four, held nearly flat and slightly flickering. Shader hinge math is `birds.js:93-105`: replace the two-segment wing with one hinge per panel.

Wingbeats are far above frame rate (bee ~200 Hz, dragonfly ~30 Hz, butterfly ~10-12 Hz), so aliasing is the main hazard. Drive the angle on the CPU as `A * sin(2*pi*f_eff*t + phase)`, with `f_eff` a deliberately slow 6-9 Hz. For bees, hold the wings at a fixed blurred-looking angle and fade their opacity; do not animate them.

## 3. Placement: which cells, which flowers

Cells are world-fixed squares of 8 m (`i = floor(x/8)`). Eligible cells hold a flowering resource:

- Canola (crop 0): the main one. Crop from `fieldAtCpu(p,cx,cz).crop` (`landcover.js:23-43`), or the rect list of `fieldsOfQuarterMemo` (`landcover.js:104-109`). Skip when `p.plants` is off or `floretsPerRaceme` is 0 (`state.js:69`).
- Flax (5), peas (4), lentils (3): flowering, low weight (0.3). Flax bloom already has its own param (`cereal.js:73`).
- Pasture (6) with `hay <= 1` (grazed or standing): clover, weight 0.4. Skip cut and baled fields (`landcover.js:68`).
- Ditch verge: cells with lateral distance under `fieldEdge + 8` from `roadCenterXcpu(p,z)` (`landcover.js:8`, `ditchgrass.js:44`). Weight 0.6 for butterflies. `roadFlowers` is 0 right now (`state.js:122`), so these are sparse dandelion-and-clover butterflies, not stalks.
- Open slough edge (dragonflies), section 6.

Memoize per cell: `Map<i*65536+j, {crop, weight, gy}>`, cleared when the same signature `fieldMemoFrame` uses changes (`landcover.js:96-103`) plus `road`, `grassHeight`, `sloughs`. Per frame we then only iterate cached cells within `RANGE + wander` and do no `fieldAtCpu`, `valleyCpu` or `groundYcpu` call. (A 4 m camera-cell key re-probe like `forage.js:141-157` also works, but the persistent memo is simpler and has no gate flicker.)

## 4. Flight height

- Canola plants are 1.0-1.2 m (`state.js:61-62`; per plant `mix(min,max,r)`, `canola.js:124`). The far shell sits at mean height x `canopyLift` = 1.1 x 0.86 = 0.95 m (`canopy.js:72`, `state.js:209`). Fly relative to the plant top, not the shell: `top = mix(plantHeightMin, plantHeightMax, 0.5)`.
- Other crop tops come from the inline table at `canopy.js:78-82` (wheat/durum 0.85, lentils 0.35, peas 0.55, flax 0.6, pasture 0.3 / 0.55 / 0.08). Export it as a small CPU function `cropTopCpu(crop, hayState)` so insects and canopy share one table (an edit to `canopy.js`, one mechanical change).
- Butterflies cruise at `top + 0.25 .. 1.6 m`, perch at `top + 0.03`. Bees forage at `top + 0.05 .. 0.5` and land on the flower layer. Both hop between sites (section 5). Over the ditch use `groundYcpu + p.grassHeight` (`state.js:156`) as the top.
- Dragonflies: 0.6-2 m above the rim (section 6).
- Sea-level `groundYcpu(p,x,z)` (`birds.js:13,145`) is a noise evaluation: call it once per cell, cache `gy`, and add a per-insect offset. Hills are smooth over 8 m.

## 5. Stateless hashed schedule: hop chains

One insect = one slot `k` of one cell. Slot count per cell: `n = floor(lambda_kind * weight * density * rankKeep)`, with the fraction decided by a hash (like `birds.js:205`, `floor(h01*4.2*out)-1`).

```js
const P  = 6 + 10*h(1);                  // seconds per hop cycle (butterfly 8-16, bee 3-6)
const u  = t/P + h(2);  const n = Math.floor(u), f = u - n;
const S  = (m) => [ox + W*(h01(cell,k,m*7+3)-.5), oz + W*(h01(cell,k,m*7+4)-.5)]; // site m, W ~ 6 m
const A = S(n), B = S(n+1);              // the end of cycle n is the start of cycle n+1: continuous
const dwell = 0.15 + 0.5*h(3);           // perched fraction (butterfly ~0.25, bee ~0.7)
f < dwell ?  pos = A, perched
          :  s = smoothstep((f-dwell)/(1-dwell)); pos = mix(A,B,s) + arc/wobble
```

- Position is a pure function of (seed, cell id, slot, floor(t/P), t). No state, so it is exact for any `t` (the shot/bench tools can jump) and for any camera path.
- Continuity at the cell border: site offsets reach `W` beyond the anchor, so scan cells out to `RANGE + W`. An insect belongs to its anchor cell wherever it flies, so crossing 8 m lines never duplicates or drops it.
- Hash: reuse the integer `h01(a,b,c)` copy (`birds.js:31-35`; waterfowl has the same one, `waterfowl.js:26-30`) and the seed mix `(p.seed|0)*101 + 7` (`birds.js:172`). The pop-free wander is the `sines()` helper (`birds.js:62-66`), which also returns velocity and acceleration for heading and bank.
- Flight path: horizontal blend plus butterfly flutter (lateral zigzag ~0.4 m at 2 Hz, vertical bob 0.15 m at 3 Hz via `sines`). Heading is the derivative of the path (finite difference over 0.05 s, or `sines` velocities). While perched, use the previous heading (hash it) and `fold = 1`, and flex the wings open/closed slowly.
- Bees: `dwell 0.7`, short hops (`W = 3 m`), a figure-eight hover on the flower while "perched" (hover amplitude 3 cm), `y = top + 0.1 + hover`.
- Day gate and wind gate go through opacity and rank, never through position, because a gate that changes the position teleports every insect that straddles the threshold:
  - `act = sm(8, 25, p.sunElevation)` (birds use `sm(-6,-2,p.sunElevation)` for dusk, `birds.js:171`); butterflies need a warm bright sun, so fade them out at low sun.
  - wind: no CPU `windAt` exists. Use `Ueff = windClock(p,t).U * windProfileCpu(p, 1.5) * (1 + 0.5*p.gustStrength)` (`wind.js:38-49,52-56`). Calm factor `calm = 1 - sm(4, 6.5, Ueff)` for butterflies (user's ~5 m/s), `1 - sm(8, 11, Ueff)` for bees, `1 - sm(9, 13, Ueff)` for dragonflies. Each insect has a rank `hr = h(5)` and is live when `hr < calm*act`; its opacity is `sm(0, 0.15, calm*act - hr)`. In rising wind insects thin out over a few seconds as if settling into the crop. At the default `windSpeed 3` (`state.js:76`) nearly all fly; at 6 m/s only the sturdy few remain. Gust-resolved gating would need a CPU copy of the gust bands, not worth it.
  - Distance rank: `keep = 1, 0.5, 0.25` at 0-15, 15-28, 28-40 m (the `ditchgrass.js:47-48` idea, with the survivors drawn larger by the pixel clamp), and the edge fade `1 - sm(RANGE-6, RANGE, d)` so nothing pops at the radius.

## 6. Dragonflies at sloughs

Reuse the waterfowl slough path almost verbatim:

- `listSloughs(p, cx, cz, range, out)` (`slough.js:51-62`) memoized by a coarse key (`waterfowl.js:131-132`, `birds.js:343-344`). Use `range = 40 + b.R*b.aspect`.
- Only `b.state === 0` (open water; `slough.js:46`, `waterfowl.js:146`) with `b.R - p.sloughReed >= 6` (`waterfowl.js:148`).
- Slough hash `r(k) = h01(b.id, k, seed + salt)` (`waterfowl.js:147`). Count `1 + floor(r(1)*3)` per slough, plus a perching share.
- Path: a patrol back and forth along the rim: `th = th0 + A*sin(w*t)`, point from the waterfowl `onWater(b,p,th,inset)` (`waterfowl.js:120-126`; export it or copy), with a small inset so the dragonfly flies over the reeds, at 3-5 m/s, hover-reversals at the end. `y = groundYcpu + 0.15 + 0.7 + 0.8*sin(...)` (water level is `groundYcpu + 0.15`, `waterfowl.js:151`). Perch: 30% of the cycle on a reed top (hop chain as in section 5, with `top` set from the cattail height in `cattails.js`; not read, assume ~1.6 m, UNVERIFIED).
- The `kk` memo key (`birds.js:343`) includes the slough params; copy the list.
- Dragonflies also visit the canola edge near sloughs in July, but keep v1 at the water.

## 7. Pixel clamp, with real numbers

Copy the birds formula (`birds.js:86-90,107,132`):

```
wpp  = dist*2 / (proj.y * screenSize.y);  px = size/wpp
grow = max(1, 1.5/px);   span *= grow;    opacity = min(1, px/1.5)
```

At the project camera (`fov 30` deg vertical, `state.js:52`; target 1440 px high) `proj.y = 3.73`, so `wpp = 0.000372 * dist`:

| insect | span | px at 10 m | px at 25 m | px at 40 m |
|---|---|---|---|---|
| cabbage white / sulphur | 0.05 m | 13 | 5.4 | 3.4 |
| honey bee (body 1.2 cm, span 2.5 cm) | 0.025 m | 6.7 | 2.7 | 1.7 |
| dragonfly (darner ~9 cm) | 0.09 m | 24 | 9.7 | 6 |

(Assumes the render height equals the 1440 px target; the shader reads the true `screenSize`.) So at 40 m butterflies and dragonflies are real shapes, and only the bee's thin body drops under the clamp. The clamp thickens the bee about 1.5x at 40 m; coverage opacity (`vA`, `birds.js:107,132`) keeps it from turning into a bright dot. Use `transparent:true, depthWrite:false, DoubleSide` like `birds.js:74` and `renderOrder = 1` (`birds.js:137`). Waterfowl uses `alphaToCoverage` instead and a 1.2 px clamp (`waterfowl.js:70,78`); birds' approach reads better for thin wings. Bees range to ~35 m, butterflies and dragonflies to 45-60 m (cheap, they are still 2-3 px), then the edge fade.

Lighting: `shade(u, col, N, p)` with the derivative normal (`birds.js:109-112,130`) and `{translucent: 0.35}` (`ditchgrass.js:104`, `light.js:8-11`) so wings catch backlight. Colors: cabbage white off-white with a dark forewing tip (reads against the yellow field); sulphur lemon yellow with dark margin (camouflaged over canola; best seen against grass and sky); bee amber-brown with dark bands; dragonfly a blue-green or red body (a darner or a meadowhawk) with clear wings.

## 8. Wiring (world.js, state.js, panel.js)

New file `src/insects.js` with `createInsects(u)` returning `{ group, follow, dispose, stats }`, the same shape as `createBirds` (`birds.js:68,377`).

- `world.js`: `import { createInsects } from './insects.js'` near `world.js:34`. Construct next to the birds: `const insects = hot(createInsects, D, () => createInsects(u));` (after `world.js:213`). `scene.add(insects.group);` after `world.js:238`. In `follow`, `insects.follow(camera, lastParams, lastT);` after `world.js:442`. Add `insects` to the `release` list (`world.js:462`) and to the returned object (`world.js:469`) so the bridge can read `stats`. There is no `apply` call needed: the module reads params in `follow`, as birds do (`birds.js:165`). `hot()` caches the system per module (`hot.js:9`).
- `state.js`: next to `birds: 1` (`state.js:130`) add `insects: 1, // butterflies, bees and dragonflies (insects.js; 0 = none)` and `insectDensity: 1`. Keep the comment convention.
- `panel.js`: next to `panel.js:81` add `road.add(p, 'insects', { off: 0, on: 1 }).name('insects').onChange(on);` and next to `panel.js:90` `add(road, 'insectDensity', 0, 2, 0.05).name('insect density');`.
- `follow` gate: `group.visible = (p.insects ?? 1) > 0.5 && p.plants > 0.5` first (like `birds.js:165-166`).
- Mind the pause: `lastT` is the same clock for all fields, so insects freeze with the rest.

## 9. Cost estimate

CPU (per frame, JS): cell scan ~200 cells x O(1) from the memo = ~10 us. Per insect ~12 `h01`, 2-3 `sines`, one mix = ~1.5 us. At 600 live records that is ~0.9 ms worst case, ~0.2-0.3 ms typical (300). Reduce by computing the site hashes only once per cycle (cache `n` per slot in a small `Float32Array`, recompute only when `floor(u)` changes): then ~0.1 ms. That is the same order as the existing birds loop. Upload: 3 vec4 x 600 x 4 B = 28 KB per frame (`needsUpdate`, `birds.js:372`). GPU: ~600 instances x ~30 verts = 18k vertices, with a heavy-ish vertex shader (it matches birds) and tiny fragment area. Estimate ~0.05 ms at 5120x1440, since insects cover far under 0.1% of the pixels.

Check by running the bridge `metrics` before and after, as the other fields did (`docs/HARNESS.md`).

## 10. Risks and open items

- Yellow butterflies over yellow canola: low contrast. Use whites in canola and show sulphurs near green verges and slough edges (fine, it is also the real distribution).
- Temporal aliasing of sub-2-px bees at 120 fps. Mitigation: slow `f_eff`, the 1.5 px clamp, fade past 35 m. If it still shimmers, draw bees past 25 m as a still dot cloud.
- Ground heights cached per cell go stale if hills change; the memo signature must include `hillAmp, hillWavelength, valley*`, which `FIELD_KEYS` already holds (`landcover.js:96-97`).
- `plantHeightMin/Max` and `canopyLift` live-edit in the panel (`panel.js:52-53,190`): read them each frame, not in the memo.
- Unverified: cattail height at the rim; real bee density (1 bee per ~20 m2 in bloom is a placeholder and a panel knob, not a measurement); butterfly count in practice (July cabbage whites are common; sulphurs less so). Do a research pass (lane 1 or 2 of this folder) before pinning the defaults.
- Rails and valley: `fieldAtCpu` already folds in the valley cover and the rail right-of-way (`landcover.js:39-41`), so no extra masks are needed. Yards are not excluded; add `yardOfCpu` (`landcover.js:115`) to drop the cells inside a farmyard lot.
