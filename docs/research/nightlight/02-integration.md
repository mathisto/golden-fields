# Night light pools: integration study (2026-12-02)

Read-only study. Goal: yard lights and town streetlights light the ground near them, and headlights light the pavement
ahead of cars, at zero cost by day, with no edit to `src/light.js` (a WGSL change there recompiles every material,
~2.1 s; `docs/HARNESS.md:180`). All costs below are estimates until measured with `fields.compileStats()` and the frame
bridge.

## 1. What the CPU already knows

- **Yard and town lights.** `nightlights.js` `follow()` (`:75-120`) builds one vec4 record per light (x, y, z, kind) in
  `attributeArray(MAXL = 4096)` (`:19, :32, :83-86`). Kinds: 0 beacon, 1 sodium yard, 2 LED yard, 3 town (`:22-28`, color and
  HDR gain per kind). Yards: pole near the lot middle, 9 m up (`:98-100`), ~70% of yards, from `yardOfCpu`
  (`landcover.js:108`; one 170 m lot per 805 m quarter, `Q`/`YARD`). Town: three streets, one light per 60 m, 8 m up
  (`:109-113`), so ~25-40 lights per rail town; towns are 14 km apart (`landcover.js:71`). Beacons are red and give ~0 on
  the ground: leave them out.
- **Cadence.** Records rebuild only when the camera crosses a 400 m cell or a layout param changes (`:78-82`), over a 9 km
  radius. They reach the GPU only as glow sprites (storage buffer, `:33`). No JS-side list is kept except the Float32Array
  `arr.value.array` (`:83`), which is enough for us to scan.
- **Counts near the camera.** Sixteen slots cover a whole town street (16 x 60 m = ~1 km of lamps) or every yard within
  ~1 km (about one yard per 1-2 quarters, so 0-3 in view). Pools of 35-45 m radius beyond the nearest 16 are small dim patches
  in haze: dropping them is invisible if we fade by rank (section 2).
- **Cars.** `cars.js` `follow()` (`:378-461`) fills `b0` (x, y, z, yaw) per body (`:398-401`) and `b1.z` flags: bit 1 = lead
  body (has headlamps), bit 2 = last body (taillamps) (`:400`; read at `:313`). Forward is f = (sin yaw, cos yaw)
  (`:244`, `:384`). Vehicles come from `trafficAt` (highway) and `gridTrafficAt` (gravel roads, `:129-160`), `MAXB = 256`
  (`:21`). Lamp sprites already exist (`:330-368`) and key on `u.lightsOn` (0 day .. 1 at ~0 deg sun, `world.js:303`), which
  rises before `u.nightLights` (`world.js:313`, from +3 deg).
- **Uniforms today.** Only scalars: `u.nightLights`, `u.lightsOn` (`world.js:121-123`, declared with `??=`) and `mesopicU`
  (`atmosphere.js:322`). No light list reaches any ground material. Array uniforms have precedent: `uniformArray(..., 'vec4')`
  with items mutated per frame (`clouds.js:233`, `storms.js:79`).

## 2. Design: N-nearest point lights as uniform arrays

New module `src/nightpool.js` (one definition shared by the three materials, so light.js stays untouched).

**CPU, in `nightlights.js` `follow()` (after the cell-rebuild early return, so every frame while night):**
1. During the rebuild also copy kinds 1-3 into a plain `Float32Array` `cand` (x, y, z, kind) with count `nc`.
2. Each frame (<= ~3000 candidates, one dx/dz distance each, partial selection of 16: ~20-50 us) pick the 16 nearest the
   camera. Write `u.poolA.array[i].set(x, y, z, R)` and `u.poolB.array[i].set(r, g, b, 0)`, color = `KINDS[k][0] * KINDS[k][1]
   * weight`. Set `u.poolN.value = n`. Weight = `1 - smoothstep(0.7, 1, d / dMax)`, `dMax` = distance of the 16th candidate
   (or 2 km), so a light entering or leaving the list never pops.
3. Declare in `world.js` beside `:121-123`: `u.poolA ??= uniformArray(16 x Vector4(0,-1e6,0,1), 'vec4')`, `u.poolB`
   likewise, `u.poolN ??= uniform(0)`. `follow()` already returns early when `u.nightLights` is ~0 (`:76`); set
   `u.poolN = 0` there so the shader branch closes.

**GPU: `poolLight(u, p, N)` returns vec3 irradiance (an `Fn`, so one WGSL function per material):**
```
If(u.poolN.greaterThan(0), () => {          // uniform branch: by day all of it is skipped
  Loop(u.poolN, ({ i }) => {                // uniform-bound loop, as the coulee search (HARNESS.md:206)
    const a = u.poolA.element(i), L = a.xyz.sub(p), d2 = dot(L, L), R2 = a.w.mul(a.w);
    If(d2.lessThan(R2), () => {             // R ~45 m yard, ~35 m street
      const k = d2.div(R2), win = square(saturate(float(1).sub(k.mul(k))));  // smooth cutoff, zero slope at R
      const att = float(1).div(d2.add(16));                                  // inverse square, softened (h0 = 4 m)
      const cosT = max(dot(N, L.mul(inverseSqrt(d2))), 0);
      E.addAssign(u.poolB.element(i).xyz.mul(att.mul(win).mul(cosT)));
    });
  });
});
```

**Combining with shade().** `shade()` ends in `displayKnee(c.mul(ap.T).add(ap.L.mul(u.skyGain)))` (`light.js:144`; knee in
`atmosphere.js:324-334`: 0.75 shoulder plus the mesopic blue shift). We cannot add before the knee from outside without
editing light.js, so add after it with a screen blend that stays in the knee's range and never clips:
`out = 1 - (1 - s) * exp(-E)` per channel, `E = poolLight(...) * albedo * u.poolGain * T`. On dark ground (s ~ 0.02) this is
`s + E`; on bright pixels it saturates softly. `albedo` is the base the material passed to `shade()` (split each call site into
`const alb = ...; const s = shade(u, alb, N, p);`). `T` = `u.atmo.aerial(p, cameraPosition).T`, a second call (calls compile
separately, `HARNESS.md:208`): do it inside the `If(poolN > 0)` branch so day pays nothing, or use `exp(-dist / 6000)` as a
cheaper stand-in (UNVERIFIED match). Open calibration: how `u.exposure` and the twilight adaptation (`world.js:331-349`,
which overwrites `u.nightFade`) scale night pixels. Tune E by eye against the existing glow sprites (HDR 2.2-3.2 at the lamp),
do not derive it.

**Where exactly (no light.js edit):**
- **Terrain**, `world.js:173`: `return shade(u, mix(mix(base, lawn...), vYard), floorC, vWoods), N, positionWorld)`. Split into
  `const alb = mix(mix(base, lawn.mul(...), vYard), floorC, vWoods)`, then
  `return nightPool(u, shade(u, alb, N, positionWorld), alb, N, positionWorld)`. N is the vertex-interpolated `vN` (`:146`).
  The yard lawn is this same material (`vYard`), so lot ground gets its pool here. Biggest win: most of the screen.
- **Far canopy**, `plant/canopy.js:~186`, the final `return shade(u, c0, normalize(mix(N, nWoods, ...)), p, {translucent})`: same
  split, albedo `c0`. Shell height is mid-crop (~0.5-1 m), fine for a light 9 m up.
- **Road**, `roadmesh.js:96` (`const lit = shade(u, c, N, p);`), before the mirage `mix` at `:106-107`: albedo `c`, N from
  dFdx/dFdy (`:63-64`). Streetlights add here, plus the headlight term (section 3).
- Phase 2, only if a shot shows the gap: ditch grass (`ditchgrass.js:93`), farmyard buildings (`farmyards.js:75`; walls and roofs
  beside a yard light read dark otherwise), near plants. Each is its own pipeline (~100 ms even when trivial,
  `HARNESS.md:221-224`). Near canola plants inside a pool stay dark in v1: accept.

## 3. Headlights as spotlights (road material only)

**CPU, in `cars.js` `follow()` after the body loops, before the `needsUpdate` line (`:456`):** for each lead body
(`flags & 1`, `A1[nb*4+2]`), lamp point = `(x, y + 0.7, zc) + f * (Lb/2)` with `f = (sin yaw, cos yaw)`. Grid cars have `v.hx,
v.hz` directly (`:432-436`). Take the 12 nearest the camera within ~250 m (beyond that a beam is under a pixel). Write
`u.carA.array[i].set(x, y, z, 0)` and `u.carB.array[i].set(fx, fz, intensity, 0)`, `u.carN.value = n` (declare in `world.js`
with `??=`). Tractors intensity 0.6, others 1. Gate on `u.lightsOn > 0.5`.

**GPU, road fragment only, per car, pavement point g:**
```
const d = g.xz.sub(a.xz), along = dot(d, f), lat = dot(d, vec2(f.y.negate(), f.x));  // right axis as cars.js:149
const w = float(1.4).add(along.mul(0.17));                                   // half width: trapezoid, ~10 deg spread
const side = smoothstep(w, w.mul(0.45), abs(lat.sub(along.mul(0.04))));      // soft edge; low beam dips right
const lon = smoothstep(1.5, 5, along)                                        // nothing under the bumper
  .mul(float(1).div(float(1).add(along.div(14).pow(2))))                     // bright near, ~1/r^2 beyond
  .mul(smoothstep(75, 35, along));                                           // low-beam reach
E += warmWhite * (side * lon * intensity * gain)
```
No normal term: the pavement is flat and the longitudinal falloff stands in for the grazing cosine (raw `I h / r^3` with
h = 0.7 m is too spiky). The two lamps merge into one source (1.2 m apart is below the trapezoid width). Twelve beams is
plenty: highway streams are sparse (`cars.js:79-92`) and oncoming cars light their own lane. The ditch and verge are part of
the same road strip (`roadmesh.js:80-93`), so they get the beam for free; the separate ditch-grass blades do not (phase 2).
Same screen blend and same `If(carN > 0)` branch as section 2.

## 4. Cost, compile impact, params

- **By day:** one uniform compare per fragment (`poolN > 0`, `carN > 0`), both 0, so loops and the aerial call are skipped.
  `displayKnee` uses the same trick (`atmosphere.js:325`, ~0.3 ms saved on canola).
- **At night (estimates):** terrain and canopy: 16 lights x ~30 ops, but the `d2 < R2` branch rejects most per pixel (pools
  are 35-45 m), so typically 0-3 pass. Expect +0.05-0.15 ms at 5120x1440, worst case in a town ~0.4 ms. Road: 12 beams on a thin
  strip, +0.05 ms. CPU: ~50 us per frame for the two selections. Measure frame time before and after on N1 and a town view.
- **Compile:** `Fn` + loop adds ~2-3 KB WGSL to each of terrain, canopy and road. Estimated +30-80 ms per pipeline cold, overlapping
  in a reload (`HARNESS.md:221-224`), so +0.1-0.2 s on a full reload, versus 2.1 s for touching light.js. Editing
  `nightpool.js` later recompiles only those three. Total WGSL is 483 KB today; +9 KB is ~2%.
- **Params (panel, near `panel.js:82` and `:223`):** `nightPool` (0/1, default 1), `poolGain` (0..3, default 1), `poolRadius`
  (0.5..2 x), `headlights` (0/1), `headlightGain` (0..3), `headlightReach` (m, default 70). Gains and radii are uniforms (no
  rebuild); the two toggles set `poolN`/`carN` to 0 (no rebuild either).
- **Risks:** (1) the blend runs after the mesopic shift, so pools stay warm (wanted); (2) pop at the list edge: handled by the
  rank fade; (3) the far canopy normal is blended, so the cosine is soft: use `max(cosT, 0.35)` there if pools look flat;
  (4) no shadowing: a pool under a belt of trees is not shaded (v1, accept); (5) check `fields.status().shaderErrors` after
  wiring (`HARNESS.md:161`): `uniformArray.element(i)` inside `Loop` + `If` is the one new construct.
- **Order:** (a) `nightpool.js` + terrain + a town view; (b) road with streetlights; (c) headlights; (d) canopy; (e) calibrate
  gains against N-series shots; commit after each step.
