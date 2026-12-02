# Crepuscular rays: where they plug into the code we have

Status: code study, 2026-12-02. Read-only; nothing was edited or run. Line numbers are from the tree at commit 179ab93.

## 1. How the existing pieces work

**Cloud shadow, `shadowAt` (src/clouds.js:343-350).** One tap, not a march. It projects the surface point along the sun
to the lower third of the slab (`t = (base + 0.3 H - p.y) / sy`, with `sy = max(sunDir.y, 0.05)`), reads `presence()` there
(the blurred dome map), and turns the dome thickness into an optical depth
`tau = smoothstep(0, 0.12, w) * w * H * cloudDensity * 0.012 / sy`. It returns `1 - (1 - e^-tau) * cloudShadowStrength`
(default 0.7, state.js:49). Space: world xz, shifted into cloud space by `cloudSpace(xz) = xz - u.cloudDrift` (:136).
`cloudDrift` is the wind displacement since t = 0 (world.js:257), so the shadows slide with the clouds and need nothing
else. `presence()` (:137-141) is one bilinear tap of the `weather` StorageTexture, and returns 0 outside the window
(`WSIZE`; the window re-centers on a coarse grid, `update()` :406-422). It is a pure expression, so `shade()` inlines it
into every material (light.js:13). Cost: one texture tap plus a few ALU ops. It ignores Earth curvature (about 70 m at
30 km: fine).

**Half-resolution cloud pass.** `prerender()` (:382-398) runs from main.js:164 and shot.js:27/36, before the scene. It
renders a `QuadMesh` (`qMat`, :359-376) into a half-float render target at ceil(w/2) x ceil(h/2), bilinear. The fragment
builds the view ray from `cloudInvProj` / `cloudCamWorld` (:363-364), calls `march()` for the slab and `stormMarch()` for
the two storms, and writes `vec4(rgb = cloud light including the haze in front, a = transmittance)`. `march()` (:162-226)
initializes `out = (0,0,0,1)`, so clear sky writes nothing. It runs only for `dir.y > 0.002` with cover on, and skips
when `tIn >= 60000` m, which cuts it off below about `dir.y = base/60000`. It steps `cloudSteps` (48) times between
`tIn = tFor(base)` and `tOut` (flat-Earth-corrected helpers `heightAt` :147 and `tFor` :149), with a per-step light
estimate of 3 sun-ray taps (:198-205). After the loop it adds the haze in front, `ap = aerial(camPos + dir*tA)` with
`tA` the first cloud hit (:219-222): `cl = L*ap.T + ap.L*skyGain*(1 - T)`.
`overSky(skyCol) = skyCol * c.a + c.rgb` (:400-403) is called from sky.js:64, before `displayKnee` (sky.js:65).
Because the target is half-float, **rgb may be negative**: an additive darkening term is representable.

**Sky-view and aerial LUTs (src/atmosphere.js).** Both are baked by compute whenever the sun, camera height (rounded
to 10 m), `mieG` or `lutScale` change (`update` :257-264). The sky-view LUT (192x108, :209-229) marches 30 quadratic
steps to the ground or top of atmosphere and stores `L * lutScale`. The aerial LUT (32x64x32, :233-253) uses the same
direction mapping (`skyUV`) and stores cumulative in-scatter and mean transmittance at 32 slices of
`d = AP_MAX * w^2`, `AP_MAX = 40` km. Both use the same `scatterStep` (:196-206):
`S = (sR*rayleigh + sM*hgPhase(mieG, cosV)) * T_sun(P) * lit + scat * msAt`, so the aerial LUT's slice-to-slice
increments are exactly the per-segment single-plus-multiple scattering, already attenuated to the camera. `lit` is the
planet-shadow test only; nothing knows about clouds. Lookups:
`skyRadiance(dir) = texture(sky, skyUV) * PI / lutScale` (:269-271);
`aerial(worldPos, camPos)` (:278-287) returns `{ L: s.rgb * near * PI / lutScale, T }`, with the slice
`w = sqrt(dist * 0.001 * hazeScale / AP_MAX)`, so `hazeScale` (state.js:32) scales distance for the LUT.

**`lutScale` and `displayKnee`.** `lutScale` (:104-108) is the CPU-set twilight adaptation: the LUTs are stored times it
so fp16 does not terrace below the horizon, and every lookup divides it back out. Anything built from `skyRadiance` or
`aerial()` is already in surface units; we must never read the LUT textures directly. `displayKnee` (:324-334) is
mesopic color loss, then identity below 0.75 and an exponential shoulder above. It is applied last, per material
(sky.js:65, light.js:21), so a shaft term must be added in linear light before it.

**`shade()` (src/light.js:8-22).** `c = base * lit * exposure`, then
`displayKnee(c * ap.T + ap.L * skyGain)` with `ap = aerial(worldPos, cameraPosition)`. The sun term is multiplied by
`clouds.shadow(worldPos)` (line 13). Several other materials (lakes, slough, dust, roadmesh) repeat the
`c*ap.T + ap.L*skyGain` pattern.

## 2. Where the march can live

Recompile facts: `atmosphere.js` or `light.js` edits change every material (about 1.8 s). A change confined to
`march`, `qMat` or a *new* function in clouds.js recompiles only the cloud quad and the sky dome (0.1-0.3 s). Caution:
do not edit the text of `shadowAt` or `presence` themselves, since `shade()` inlines `shadowAt`; add siblings and share
`presence`.

**(a) In the half-res cloud pass, for sky pixels. Recommended first.**
- *What:* a second `If` in the `qMat` fragment (:361-376), outside `march()`'s `dir.y > 0.002` and `tIn < 60000`
  gates: `dir.y > 0` is enough, with `tM = min(tIn, 40000 / hazeScale)`. The march goes from the camera to `tM`, the
  point where the ray reaches cloud base (above that, the air is sunlit by definition: the shadowing slab is below it, so
  nothing to subtract). Sample about 24-32 points; at each, evaluate a `shaftShadow(P)` sibling of `shadowAt`.
- *Writes:* a negative additive delta into rgb, folded into the existing slab output:
  `rgb += -deltaL * skyGain`. The shafts are in front of any cloud, so the delta is added unattenuated by `T`; when the
  ray hits a cloud we use `tM = min(tM, tHit)`. `overSky` needs no change. Clamp
  `delta <= 0.9 * skyRadiance(dir) * skyGain` so a mismatch between the aerial and sky-view LUTs can never push the sky
  negative.
- *Cost:* 32 `presence` taps and 33 `aerial()` lookups on 1.8 MP (2560x720): about 60 M taps, small next to the
  48-step march. Quad-only recompile.
- *Limits:* sky pixels only. The pass runs before the scene (main.js:164) and has no depth, so ground pixels cannot be
  shaded here.
- *Combining with the sky radiance:* it is additive on top of the sky-view LUT, so it equals today's sky exactly when
  every `s_i = 1`.

**(b) Inside `aerial()` for ground pixels.** A per-fragment march there would run for every fragment of every
material, including the canola's heavy overdraw (the displayKnee comment notes about 0.3 ms at G1 for an unbranched
mesopic branch; 32 taps would dwarf it). A per-vertex estimate works only for the few meshes that already pass a
`varying` (cars, trains, nightlights), not terrain or grass. It also forces the full ~1.8 s recompile on every
iteration. Reject.

**(c) A separate compute pass: a screen-space "shaft froxel." Recommended second step, for the ground.**
- A small 3D storage texture (about 96x32x24 over the view frustum, slices at quadratic distance like `AP_MAX`) filled by
  a compute thread per column. Each thread walks the camera ray and accumulates `D(t) = fSS * sum dA_i (1 - s_i)`
  (section 3), writing the cumulative value per slice. A few thousand threads times 24 steps: negligible.
- It is dispatched from `prerender()` next to the quad (it already has `camera`, and `update()` already calls
  `renderer.compute`), using the same `cloudInvProj` / `cloudCamWorld` uniforms.
- Consumption: one `texture3D` tap at `(screenUV, sliceFromDistance)` in `shade()` (and the water and dust copies):
  `displayKnee(c*ap.T + (ap.L - D) * skyGain)`. That edit is one line, but it lives in light.js, so there is a single
  full recompile; after that, iteration is in clouds.js only, because the froxel contents and the shadow function sit
  there.
- The sky quad could read the same froxel (end of ray = `tM`), unifying both uses. Do (a) first, and fold it into (c)
  only if the two ever disagree visibly.
- A depth-aware full-screen post pass is the textbook alternative, but we render the scene directly (no color or depth
  target to read), so it would mean restructuring the frame (and the alpha-to-coverage canola). The froxel gets the same
  result with no scene change, at 5120x1440.

## 3. The physics and a formula that collapses to today's sky

Along a ray from the camera, the sunlit single scattering in segment `i` is
`dS_i = sun * (sR*P_R(cosV) + sM*P_M(cosV)) * T_sun(P_i) * s_i * (attenuation to camera)`, with `s_i` the cloud
transmittance of the sun ray reaching that point. The multiple-scattering/skylight part `scat * msAt` is unaffected by
the shadow (it is diffuse; a cloud shadow patch of a few km still sits in skylight). With the LUT's total increment
`dA_i = dSS_i + dMS_i`:

```
L_shaded(tM) = A(tM) - sum_i  fSS * dA_i * (1 - s_i)
```

- `A(t) = aerial(camPos + dir*t, camPos).L`, in surface units, already `*PI/lutScale`. `dA_i = A(t_{i+1}) - A(t_i)` on a
  grid in `t` (quadratic or log spacing, dense near the camera where the density is).
- `s_i = 1 - (1 - exp(-tau_i)) * shaftStrength`, from the same `tau` as `shadowAt`, evaluated at `P_i`. Using
  `u.cloudShadowStrength` would couple the sky to the ground-darkness slider, so a separate `shaftStrength` uniform is
  better.
- `fSS` is the single-scatter share of an increment: `fSS = P1 / (P1 + Pms)`, per channel, with
  `P1 = (sR*rayleighPhase(cosV) + sM*hg(mieG, cosV)) * Tsun` and `Pms = (sR + sM) * psi`, where `psi` is the isotropic
  multiple-scatter radiance per unit sun (about 0.05-0.15; one tunable uniform at first). Everything needed is already
  available: `mieG` (state.js:36), the Henyey-Greenstein `hg()` at clouds.js:154 (call `hg(u.mieG, cosT)`; it is a JS
  number there, so a uniform needs a node version), Rayleigh phase `3/(16 PI)(1 + c^2)`, the sun tint from `u.sunTint` /
  `u.cloudSunTint`, and the aerial LUT. Per channel it turns the shadowed air blue and leaves the lit shafts warm at
  sunset, which is physically right. Looking toward the sun, `P1` dominates (`hg(0.8, ~1)` is large), so beams are
  strongest there and fade away from it.
- Check: with every `s_i = 1` the sum is zero, so the output is exactly `A(tM)`, i.e. today's sky and ground. No
  renormalization is needed. `lutScale`, `hazeScale` (scale `t` by `hazeScale` in the `w` mapping, as `aerial()` does)
  and the fp16 handling all cancel because we only use `aerial()` outputs.
- Fade by sun elevation (a `smoothstep` over `sunDir.y` around the horizon): below it the LUT's `lit` term already
  darkens the single-scatter part, and our `fSS` would over-subtract.
- *Exact alternative if `psi` proves fudgy:* bake the single-scatter-only aerial slices into a second 3D texture inside
  `apK` (one more `textureStore`, about 5 lines in atmosphere.js, a one-time full recompile). Then
  `L_shaded = A_ms(tM) + sum dA_ss,i * s_i` has no `fSS` guess, at the price of one more `texture3D` tap per step. We
  would try `fSS` first and bake this only if the look is wrong.
- Limitations: `fSS` ignores the height dependence of the Mie share (Mie scale height is 1.2 km, so most of the signal
  is in the lowest 3 km, near the camera's own height, where a constant is fair). A ray inside or above the slab is not
  subtracted from, because we stop at `tM`.

## 4. Determinism and banding

We have no history, so every frame is a pure function of its inputs and noise cannot be averaged out over time. The
cloud march's start offset is `hash(uint(x) + uint(y) * 8191)` (clouds.js:171-175): a per-pixel white-noise hash. The
comment above it records that interleaved gradient noise was tried and dropped for its diagonal lines, so we do not
have true IGN today. Implications for beams:
- A shaft is a thin, high-contrast feature. At 5120 px wide and about 90 degrees, one pixel is about 0.017 degrees: a
  300 m beam at 10 km spans several pixels, but the shadow edge (`smoothstep(0, 0.12, w)` on 125 m texels) is only a few
  hundred meters soft. With 24 uniform steps over 20 km (spacing about 800 m) a beam can be hit by zero or one sample:
  stair-stepped banding along the ray. Uniform steps are the worst case.
- Jitter matters, and the same hash gives it for free: `t_i = tM * ((i + jit)/N)^2` (stratified, quadratic; reuse the
  cloud march's `jit` or a second decorrelated hash). It turns banding into grain, which the half-res bilinear upsample
  and `displayKnee` soften. Expected noise: one sample is about `fSS/N` of the shaft strength, so 32 steps give about 3%
  per-sample grain, visible only in thin beams; 24 is the floor.
- A cheaper way to choose the step count: the sun ray from every point on the view ray lands on a straight line in the
  weather map (a plane, with a fixed sun direction), so a pixel's shadow profile is a 1D slice of the map. Sampling that
  line with dense jittered taps costs the same, and sets the step count directly from "map texels crossed".
- The froxel (c) has no per-pixel hash. Give each column a fixed `hash(ix, iy)` start offset and keep the grid at least
  about 128 columns across; beams then blur at the grid scale, which is acceptable because the shaft term is smooth.
- No `Math.random` and no time-based phase: the only input that changes is `cloudDrift`, so the pattern is reproducible
  in the harness for a given time of day, which is what `shot` needs.

## Recommendation

1. Build (a) in clouds.js only: a `shaftShadow` sibling function and a delta term in the `qMat` fragment, 24-32 jittered
   quadratic steps, `L - fSS * sum dA (1 - s)`, clamped to the sky. Iteration costs 0.1-0.3 s per edit.
2. Add (c) later for the ground, with one line in `shade()` (and the water and dust copies); one full 1.8 s recompile.
3. Reject (b).
