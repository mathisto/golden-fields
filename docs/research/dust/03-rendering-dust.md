# Rendering a vehicle dust plume as a pure function of time

Scope: how we draw a plume behind a vehicle on a gravel road, 100 m to 3 km from the camera, in three.js WebGPU + TSL, with no state carried between frames.
Tags: rendering, dust, stateless-particles, analytic-volume, soft-particles, phase-function, LOD. Lane 03 of the dust research.

Evidence tags: OPENED = we read the page body; SNIPPET = we saw it only in a search result summary; UNVERIFIED = from memory or inference, no source checked. Honest status: this pass opened no page in full. Every URL below is SNIPPET at best; the recipe math is our own derivation (UNVERIFIED until the bridge shows it). Shadertoy code is CC BY-NC-SA: we take ideas only.

## 1. Top findings

1. A 3D Gaussian integrates in closed form along a ray. Along any line the density is itself a Gaussian, and the integral through it uses the error function. This is what makes one analytic puff cheaper and smoother than a textured sprite. SNIPPET: https://zero-radiance.github.io/post/analytic-media (derives antiderivatives for several radial density functions, Gaussian included); the "line through a Gaussian is a Gaussian" statement also appears in search results for Gaussian shadow-casting work (https://arxiv.org/pdf/2401.06116).
2. Inigo Quilez's sphere-density article gives the template: intersect the ray with a sphere, integrate a quadratic-falloff density over the chord, normalize so a center ray gives 1. We copy the structure, swap in a Gaussian. SNIPPET: https://iquilezles.org/articles/spheredensity/ (no Gaussian variant on that page).
3. Soft particles are a depth-fade: treat the sprite as a camera-aligned volume, use scene depth to get the ray length inside it, and fade by that. SNIPPET: https://developer.download.nvidia.com/presentations/2007/D3DTutorial_Crytek.pdf. The analytic puff does this for free: clip the erf limits at the scene depth instead of a hand-tuned fade distance. Our terrain depth buffer is the only occluder that matters.
4. Henyey-Greenstein is the standard cheap Mie stand-in: efficient, a single anisotropy g, and a sum of two lobes handles dust better than one. SNIPPET: https://www.advances.realtimerendering.com/s2014/wronski/bwronski_volumetric_fog_siggraph2014.pdf (HG is the common choice); https://developer.download.nvidia.com/gameworks/events/GDC2016/Fast%20Flexible%20Physically-Based%20Volumetric%20Light%20Scattering%20-%20Notes.pdf (dust is wide, bleeds around the light, sum several g values).
5. A single HG lobe loses accuracy for fog, clouds, and dust. The HG+Draine blend fixes it, but costs more than we need at 3 km. We stay with two HG lobes. SNIPPET: https://research.nvidia.com/labs/rtr/approximate-mie
6. Wronski's froxel fog (and Frostbite's, which Godot and a three.js WebGPU thread both copy) is a camera-space 3D grid. It solves a different problem (scene-wide fog, many lights). Our plumes are sparse and far, so a froxel grid wastes budget; we rejected it for plumes. SNIPPET: https://docs.godotengine.org/en/stable/tutorials/3d/volumetric_fog.html and https://discourse.threejs.org/t/volumetric-lighting-in-webgpu/87959
7. The older analytic single-scattering model (Sun et al. 2005) gives closed-form airlight for homogeneous media; it is the right idea for aerial perspective between camera and plume, not for the plume itself. SNIPPET: https://www.cs.columbia.edu/%7ebosun/sig05.htm
8. Fogshop (Microsoft Research) renders inhomogeneous single-scattering media from analytic primitives, supporting the "few analytic volumes, not many sprites" direction. SNIPPET: https://microsoft.com/en-us/research/?p=153084
9. Racing and flight games (Forza Horizon, DiRT, MotorStorm dust; Uncharted 4 particle talk; Microsoft Flight Simulator volumetrics; Horizon Zero Dawn clouds) are reported to use GPU-simulated, sorted or weighted-blended sprites lit by a few lobes and a baked-ish shadow term. We found no talk to cite and did not open any. UNVERIFIED: do not rely on these for numbers.
10. Order independence: our puffs share one polyline (the vehicle path), so draw order is known up to a per-plume forward/reverse flag. We do not need OIT. UNVERIFIED (our inference; test with a plume crossing the camera).
11. Cost control is overdraw, not shading. A near puff with sigma 5 m at 100 m covers a large share of 5120x1440 (7.4 M px). We bound the quad to 3 sigma, cap per-plume puff count, and move near plumes to a half-res target if the frame time says so. UNVERIFIED until measured.

## 2. Techniques

**A. Stateless puff field.** The vehicle path P(t) is closed-form. Pick a birth interval dt. Puff index k is born at tb = k*dt. At time `now`, live puffs are k with 0 <= now - tb < T. Each puff's position, size, opacity and noise seed are pure functions of (k, now, plumeId): position = P(tb) + wind*age + curl(hash(k), age); sigma = s0 + g*sqrt(age); mass M decays with age. Puffs enter at zero opacity ramp and leave at zero, so the set changing causes no pop. No buffer carries over; the instance count per plume is fixed (N = T/dt, rounded up).

**B. Analytic puff (our pick).** Density rho(x) = a*exp(-|x-c|^2 / (2 s^2)). For ray o + t*d with d normalized: tc = dot(c-o, d), b^2 = |c-o|^2 - tc^2. Optical depth over [t0, t1] is
tau = kappa * a * s*sqrt(2*pi) * exp(-b^2/(2 s^2)) * 0.5*(erf((t1-tc)/(s*sqrt2)) - erf((t0-tc)/(s*sqrt2))).
t0 = near plane (or 0), t1 = scene depth along the ray (soft-particle clip). Alpha = 1 - exp(-tau). Cost per pixel: one exp, two erf approximations, a dot. No texture fetch except the depth buffer. The edge is perfectly smooth and cannot show a sprite border or a flat-quad intersection with terrain. Weakness: too clean. We erode it with one 3D value-noise lookup in puff-local space that perturbs b^2 (domain warp), seeded by hash(k), so every puff differs and the plume looks turbulent. SNIPPET sources for the math: see findings 1-2.

**C. Sprite puff with soft depth fade (rejected as primary).** Textured billboard, alpha from a flipbook, fade by (sceneDepth - fragDepth)/range. Cheaper per pixel only if the texture is tiny; costs a texture and an atlas, shows repeat at 3 km, and needs a hand-tuned fade range. Kept as a fallback if erf cost proves high. SNIPPET: Crytek link in finding 3.

**D. One elongated volume per plume (far LOD).** Cone or capsule along the polyline with density exp(-r^2/2s(x)^2) times a longitudinal falloff. Per-pixel needs a short ray march (6-12 steps) with a hash-jittered start. No closed form once s varies with x, so we march. Used only where a plume is under ~40 px wide, where three or four big Gaussians (below) look the same and cost less. UNVERIFIED.

**E. Blending.** Premultiplied alpha over: color = L*alpha already folded in, out = src + dst*(1-alpha). Additive is wrong for dust (it only glows, never darkens against a bright sky) so we reject it. Because the order is along the path, we pick forward or reverse per plume from the sign of dot(P'(t), viewDir) on the CPU, once per frame. Weighted blended OIT stays in reserve for plumes whose own path loops toward the camera. UNVERIFIED.

**F. Lighting per puff.** Radiance = ambient + sunRGB * phase(cosTheta) * sunTransmit. Phase = mix(HG(g=0.75), HG(g=-0.2), 0.8): strong forward lobe gives the golden backlit glow when the plume sits between us and the sun, the small back lobe keeps it from going black from the side. Sun transmittance through the puff itself is also analytic: the half-line from puff center toward the sun has tau_sun = kappa*a*s*sqrt(pi/2); we use exp(-tau_sun * 0.5) as a per-puff shadow, plus a multi-scatter floor (max with 0.25 * ambient). Younger, denser puffs near the vehicle therefore render darker and browner than aged ones, which is how real plumes read. Self-shadowing between puffs is ignored. SNIPPET sources: finding 4. Everything else here is UNVERIFIED.

**G. Aerial perspective.** At 1-3 km, mix the lit puff color toward the sky/haze color by 1 - exp(-distance * hazeDensity), the same factor the terrain uses (our fog function in the shared grade; STYLE.md). Plume contrast must fall at the same rate as the land behind it or it floats. SNIPPET: Sun et al. (finding 7).

**H. LOD by projected size.** Choose puff spacing so adjacent puffs are about 1/3 of their projected diameter apart, and keep sigma >= 0.6 * spacing so the Gaussian sum is smooth. Far plumes get big spacing (a handful of puffs, N 4-8), near plumes get dense spacing (N 30-60). Because births are on a fixed grid k*dt, switching dt per plume must be a stepped choice (dt doubles at distance bands) with a cross-fade on the band edge; otherwise the field pops. UNVERIFIED.

## 3. Recipe

Per plume, one instanced quad draw (InstancedMesh with a TSL node material, count = Nmax; extra instances collapse to zero area). No storage buffer, no compute.

```
// uniforms: now, camPos, sunDir, sunRGB, ambRGB, hazeRGB, hazeK, wind, T, plume params
// per instance i (0..N-1), CPU gives plume.k0 = floor((now - T)/dt) + 1
k      = plume.k0 + i
tb     = k * dt
age    = now - tb                       // 0..T by construction
if age < 0 or age > T: collapse quad
u      = age / T
h      = hash3(plumeId, k)              // 3 deterministic randoms
P0     = vehiclePath(plumeId, tb)       // closed form
c      = P0 + wind*age + turb(h, age)   // small curl-like drift
s      = s0 + g*sqrt(age)               // sigma grows
M      = M0 * smoothstep(0,0.05,u) * (1-u)^2   // mass: ramp in, fade out
a      = M / (s^3 * 15.75)              // 15.75 = (2*pi)^1.5, keeps mass conserved
// vertex: camera-facing quad centered on c, half-size 3.2*s
// fragment, per pixel:
d      = normalize(worldPos - camPos); oc = c - camPos
tc     = dot(oc, d);  b2 = dot(oc,oc) - tc*tc
b2    += noiseWarp(h, (worldPos - c)/s) * s*s * 0.35   // erode edge
t1     = min(sceneDepthAlongRay, 1e5);  t0 = near
e      = 0.5*(erf((t1-tc)/(s*1.414)) - erf((t0-tc)/(s*1.414)))
tau    = kappa * a * s*2.5066 * exp(-b2/(2*s*s)) * e
alpha  = 1 - exp(-tau)
cosT   = dot(d, sunDir)                 // forward lobe when looking toward the sun
phase  = mix(HG(cosT, 0.75), HG(cosT, -0.2), 0.8)
selfSh = exp(-0.5 * kappa * a * s*1.2533)   // half-line toward sun
L      = ambRGB*albedo + sunRGB*albedo*phase*selfSh*sunVisible(c)
L      = max(L, 0.25*ambRGB*albedo)
L      = mix(L, hazeRGB, 1 - exp(-hazeK*length(oc)))
out    = vec4(L*alpha, alpha)           // premultiplied; blend: ONE, ONE_MINUS_SRC_ALPHA
// erf(x) ~ sign(x)*sqrt(1-exp(-x*x*(4/pi + 0.147*x*x)/(1 + 0.147*x*x)))  // Winitzki
```

Settings to try first (all UNVERIFIED until measured): T = 25 s; dt = 0.25 s near, 0.5 s mid, 1.0 s far; s0 = 1.5 m, g = 1.2 m/sqrt(s); kappa tuned so a puff at 20 percent of its life reads at tau about 0.8; sun visibility from the terrain/cloud shadow term (docs/STYLE.md) sampled at c; plume albedo from the measured road-dust color in reference/README.md. Dust color must be sampled from the road material, not invented.

Draw order: opaque terrain, then plumes far to near by plume distance, each plume forward or reverse by the per-plume flag.

Budget plan: 40 plumes visible x average 12 puffs = 480 quads. Screen cost is only near plumes: cap near puffs at 30 per plume and quad radius at 3 sigma. If the pass exceeds about 0.8 ms, render plumes inside 400 m to a half-res target and upsample with depth-aware compositing. Verify with the bridge frame time at 5120x1440, not by estimate.

## 4. Open questions

1. How much does the noise warp cost versus a single sprite lookup, and does the warp alone give enough "billowy" look at 100-300 m? Needs a shot at M-views with the same seed, warp on and off.
2. Is the smooth Gaussian sum visible as a banded tube when the plume is seen end-on? Test with spacing = 1.5 sigma versus 0.6 sigma.
3. Sun and cloud shadow on the plume: do we sample the same shadow field the terrain uses (cheap, consistent), or ignore it beyond 1 km?
4. Does the depth read force a depth-copy pass in three.js WebGPU, or can the fragment read the depth texture bound as a sampled texture in the same pass? Check the renderer behavior before committing to soft clipping.
5. Wind is a uniform here. If the world has a spatial wind field, the drift integral wind*age is no longer closed form; we would sample it at birth and keep it constant per puff (acceptable).
6. Mass conservation versus art direction: M*(1-u)^2 is a guess. A real plume lingers longer when the air is still; link T to a wind-speed uniform.
7. Several sources the brief named were not read: GDC and SIGGRAPH talks on Forza, DiRT, MotorStorm, Uncharted 4, Flight Simulator, Horizon. One follow-up pass should open them (talk slides on the GDC Vault, Advances in Real-Time Rendering archive) and replace finding 9 with cited numbers.
