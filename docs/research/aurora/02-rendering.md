# Aurora: rendering research

Scope: how we draw an aurora in the sky dome (`src/sky.js`), deterministic, no temporal history, 5120x1440.
Tags: VERIFIED (we read it or computed it), SOURCE (a primary source states it, not re-read in full), UNVERIFIED
(from memory or secondary reports; check before relying on it).

## 1. Prior art

Aurora is optically thin emission, so every real-time method is "march, accumulate `density x color x step`, add to
the sky". The differences are the curtain field, the vertical profile and the cost.

| Technique | What it does | Curtain / vertical / motion | Tag |
|---|---|---|---|
| nimitz, Shadertoy ["Auroras"](https://www.shadertoy.com/view/XtGGRt) (2017) | About 50 planar slices above the viewer, each sampled with a 2D triangle-wave noise (`triNoise2d`), summed with a color ramp over slice index. | Curtain = noise on a plane, shaped into ribbons. No altitude profile, only a ramp. Motion = scrolling the noise. Flat ceiling, so no true horizon behavior. | SOURCE (ports confirm the structure; the exact step count was not confirmed on the original page) |
| Godot / Unity / CodePen ports of nimitz | Same loop; a Godot [port](https://godotshaders.com/shader/aurora-sky-shader/) uses 30 jittered iterations to cut cost. | Same. Shows 30 jittered slices is an accepted floor. | VERIFIED (search results) |
| Lawlor and Genetti, ["Interactive Volume Rendering Aurora on the GPU"](https://otik.zcu.cz/bitstream/11025/1242/1/Lawlor.pdf), J. WSCG 19(1), 2011 | Emissive volume ray marched on the GPU from any viewpoint, inside or outside the atmosphere, 20-80 fps on 2011 consumer cards. | Field-aligned sheet with a vertical emission profile, animated sheet. The PDF host was unreachable, so details are from memory. | Abstract VERIFIED; details UNVERIFIED |
| Baranoski et al., ["Simulating the Aurora"](https://researchr.org/publication/BaranoskiRSTB03/bibtex), JVCA 14(1), 2003 (Pacific Graphics 2000 version) | Physically based: electron precipitation along field lines, per-line spectral emission (557.7 nm green, 630.0 nm red, 427.8 nm blue), integrated per ray. | The key idea we keep: a separate altitude profile per emission line. Offline-grade. | Citation VERIFIED; altitudes SOURCE (textbook values) |
| Baranoski, Wan et al., ["Simulating the Dynamics of Auroral Phenomena"](https://cs.uwaterloo.ca/~jwlwan/papers/BaranoskiWanETAL05.pdf), ACM TOG 2005 | Adds a fluid-like simulation of the sheet (folds, rays, drift). | Folds and rays come from sheet dynamics. Needs history; we imitate with closed-form warps. | Citation VERIFIED; content UNVERIFIED |
| Games (Skyrim, The Long Dark, others) and Unreal/Unity sky packs | Believed to be scrolling textured layers or nimitz-style shaders. | We found no technical write-ups. | UNVERIFIED, nothing adopted |

**Existing work:** nimitz-style accumulation is the baseline; we do not rebuild it from scratch.
**Better angle:** march true spherical shells and evaluate a sheet field in ground coordinates, instead of planar
slices. That gives correct low-horizon curtains (8-25 degrees up, see 2) and a real altitude profile.
**Measure first:** the cost estimate in 4, on the harness, before choosing the step count.

## 2. Projection

Earth radius R = 6371 km, camera at the ground (|o| = R). Two spheres: r1 = R + 95 km, r2 = R + 300 km. For an upward
ray, `b = dot(o,d)`, `c = |o|^2 - r^2`, `t = -b + sqrt(b^2 - c)`.

- The camera is inside both spheres, so the ray crosses each exactly once and [t1, t2] is the whole shell path. No
  re-entry, no branching. VERIFIED (a line starting inside a sphere leaves it once).
- Path length: horizon ray t1 about 1100 km, t2 about 1960 km (`sqrt(2 R h)` for h = 95 and 300 km); zenith 95 to 300 km.
  VERIFIED (geometry).
- A curtain base at 100 km, 400-700 km away (the usual arc to the north), sits at about 8-14 degrees elevation and its top
  (200 km) at 16-27 degrees. That band has to look best; zenith "corona" views are rarer.
- Skip rays below the geometric horizon. Cap t2 where horizontal distance exceeds about 1000 km: beyond it extinction
  (3) and foreshortening hide the aurora anyway, and the horizon path drops from about 860 km to about 450 km.

**Steps.** March by distance across [t1, min(t2, tCap)], N = 32: spacing 6-15 km at normal angles, up to about 27 km
near the horizon. 24 is the floor, 48 the "beauty" setting. We march by distance, not altitude slices, because the sheet
is thin horizontally: an 8 km altitude spacing at 5 degrees elevation is about 90 km along the ray, much wider than a
10 km sheet, so slices stripe. (UNVERIFIED reasoning; check on the harness.)

**Sheet narrower than the step.** Widen it: `w_eff = max(w, 0.7 * stepLength)` and scale density by `w / w_eff` to
conserve energy. This is a footprint filter for the sheet; it loses only far, thin curtains that are near sub-pixel.

**Jitter with no history.** Offset the first sample by `ign(pixel) * step`, with Jimenez interleaved gradient noise
([Jimenez 2014, Call of Duty: Advanced Warfare post processing](https://advances.realtimerendering.com/s2014/)), SOURCE.
It is a pure function of the pixel coordinate, so frames stay deterministic and screenshot diffs stay valid. The price
is grain instead of bands; at half resolution the bilinear upsample averages it a little, and a 2x2 tent blur in the
composite handles the rest. Do not rotate the pattern per frame; that needs history to resolve.

**Half resolution.** The aurora is low-frequency except for rays, which are soft in any real exposure, so a 2x bilinear
upsample reads as natural. 2560x720 = 1.84 Mpx. Reuse the cloud pass's half-resolution target and sampler plumbing.

## 3. Pipeline interaction

- **Before the clouds.** The aurora is at 100+ km, cumulus at a few km, so clouds cover it. In `sky.js` the star block
  (line ~48) sits just before `u.clouds.overSky(col)` (line ~64). Add the aurora into `col` in that block, after the
  stars, before `overSky`. The cloud transmittance then hides it with no extra composite.
- **Stars behind it.** Emission is optically thin, so add; do not dim the stars.
- **Extinction toward the horizon.** Reuse the `trans` already passed to `starSky(u, dir, col, trans)`. Sanity check
  (UNVERIFIED, standard astronomy numbers): about 0.2 mag per air mass in V, air mass about 10 at 5 degrees, so
  transmission is about 0.16 there and about 0.55 at 20 degrees. The per-channel `trans` already encodes red passing
  better than green.
- **Exposure.** Twilight adaptation scales radiance by sun elevation. Stars and the Milky Way are screen-tuned emission
  gated by `u.starsOut` and bypass it; the aurora is the same kind of thing. Tune display values directly and gate by
  `u.starsOut`, never by the sun-elevation scale. Starting targets in display linear light (UNVERIFIED, hand-tune): faint
  arc peak 0.05-0.10 green, strong display 0.3-0.5, never above the brightest cloud-lit sky. Fade by about half at full
  moon.
- **Cloud glow.** Aurora-lit cloud undersides are real; we skip them (it needs a second light in the cloud pass).

## 4. Recommendation

**Algorithm.** One half-resolution fullscreen pass, run only when `u.auroraOut > 0.0001`, writing RGB emission to a
`rgba16float` target. The sky adds `auroraTex(uv) * trans` where it adds the stars. Per pixel: reject below the
horizon; t1 and t2 for r1, r2 (two sqrt); cap at 1000 km; march N = 32 jittered samples; at each, evaluate the sheet and
the altitude profile; accumulate.

**Coordinates.** At sample p (km, origin at the camera, Y up): `x = p.x` (east), `z = p.z` (north),
`h = |p + (0,R,0)| - R`. Flat horizontal coordinates are good to a couple of percent out to 1000 km. VERIFIED (arc vs
chord). Field lines tilt toward the pole (inclination about 76-78 degrees on the prairies), so the footprint shifts with
altitude: `zs = z - (h - 100) * 0.25`. That gives the correct convergent perspective of rays.

**Curtain field, closed form in `t` seconds** (starting values to tune, UNVERIFIED):

```
zc(x,t) = Z0 + 60*sin(x/180 + 0.050*t + p1)
             + 25*sin(x/ 70 - 0.083*t + p2)
             + 10*sin(x/ 27 + 0.130*t + p3)       // km; folds where the slope exceeds 1
xw   = x + 35*sin(z/90 + 0.03*t)                   // warp so the sheet drapes
d    = (zs - zc(xw,t)) / w_eff                     // w about 8 km
sheet = exp(-d*d)
ray   = 0.35 + 0.65 * vnoise1(xw/2.2 + 0.6*t + h/400) * (0.6 + 0.4*vnoise1(xw/0.8 - 0.9*t))
pulse = 0.6 + 0.4 * sin(xw/60 - 0.35*t)            // brightness waves along the arc
dens  = sheet * ray * pulse
```

Two or three curtains at Z0 = 450, 520, 640 km with different phases, combined as `1 - exp(-sum)`. The slope bound
60/180 + 25/70 + 10/27 = 1.06 exceeds 1, so folds appear. Use incommensurate rates; `t` up to 1e5 s keeps phases near
5e3 rad, fine in float32 (ulp about 5e-4).

**Color by altitude** (h in km, linear weights). Textbook peaks: 557.7 nm green near 100-120 km, 630.0 nm red above
about 200 km, N2+ blue and pink at the lower edge (SOURCE for the general figures; UNVERIFIED in the papers we could
not open):

```
G(h) = smoothstep(95,108,h) * exp(-max(h-110,0)/22)         // sharp bottom, soft top
R(h) = smoothstep(150,220,h) * exp(-sq((h-240)/60)) * 0.30  // scaled by an activity uniform
P(h) = smoothstep(85,93,h) * (1 - smoothstep(93,103,h))     // lower fringe
color = G*(0.12,1.00,0.30) + R*(1.00,0.08,0.05) + P*(0.55,0.20,0.90)
```

Accumulate `sum(dens * color * step * k)`, `k` the screen-tuning gain (`u.aurora`). Higher activity raises the red weight
and lowers its onset altitude for the occasional red-topped storm.

**Cost (UNVERIFIED estimate, measure it).** 1.84 Mpx x 32 steps = 59 M samples at about 80-120 ALU each (3 sin, 2 hash
noises, the profile) is 5-7 GFLOP, an ideal 0.2-0.3 ms on a 5070 Ti; allow 0.4-0.8 ms. If over 0.5 ms: 24 steps, one ray
octave, or skip the part of the ray outside the curtain band (precompute the `z` range of the band and the t interval
where `zs` falls inside it; that typically halves the march).

**Zero cost by day.** `u.auroraOut = u.starsOut * u.aurora * moonFade`. On the JS side, do not issue the half-resolution
pass when `auroraOut <= 0.0001`. In the sky shader wrap the fetch in `If(u.auroraOut.greaterThan(0.0001), ...)` beside the
star branch, so no texture read happens by day. Default off, like the storms, until tuned.

**Harness.** Expose `window.fields.aurora = {on, intensity, activity, seed}`, add a north-facing view (15 degrees pitch,
night), shoot 24 / 32 / 48 steps and diff for banding and grain before fixing N.

**Adopted:** nimitz's accumulate loop and jitter, Baranoski's per-line altitude profile, Jimenez IGN.
**Rejected:** the 2005 fluid dynamics (needs history); planar slices (stripe at the horizon); a full-resolution pass (4x
the cost for detail exposure blur hides); baked aurora textures (not a pure function of time).
