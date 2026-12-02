# Wind coupling: how each system responds to one shared wind

Lane 3 of 3. Researched 2026-12-02.

Method: read `src/wind.js`, `src/turbines.js` and `src/sky.js`, then web search plus fetches. Tags: **[opened]** means we
fetched the page and read the text; **[search]** means we saw it only in a search result or snippet; **[derived]** is our own
arithmetic; **UNVERIFIED** is memory or inference. Gaps: the NREL 5-MW report PDF (nrel.gov) would not load (host lookup
failed) and the Guerrilla and GDC Vault slide decks returned unreadable PDF bytes, so those numbers come from secondary
pages. Grass physics is not repeated: see `docs/research/grass-wind/05-wind-physics.md`.

## 1. Top findings

1. **Our clocks are not integrals.** `windAt` uses `travel = along - c*time` and `cloudShadow` uses
   `drift = windVec*cloudSpeed*time`. That is correct only while speed is constant. The moment `windSpeed` varies in
   time (it must, for gust envelopes and a veering front), every gust cell, canopy wave and cloud teleports by
   `dU * t`. The fix is a shared **wind clock**: a closed-form displacement `D(t) = integral of U dt` (section 3). This
   is the single most important change for coupling.
2. **Utility turbines are slow, filtered machines.** Reference-turbine numbers: cut-in 3 m/s, rated 11.4 m/s, cut-out
   25 m/s, rotor 6.9 to 12.1 rpm, rotor inertia about 3.9e7 kg m^2 (NREL 5 MW, [search]
   [arXiv 2405.06829](https://arxiv.org/pdf/2405.06829) via snippet, [arXiv 2405.06829 table] and
   [arXiv 1906.07550](https://arxiv.org/pdf/1906.07550)). Rotor speed reaches near its maximum already at about
   10.2 m/s because of a tip-speed-limiting "Region 2.5" ([NREL forum](https://forums.nrel.gov/t/nrel5mw-rotor-speed-data/867)
   [search]). Above rated, pitch holds rpm near constant, so **rpm is flat from about 10 to 25 m/s** and only the
   blade pitch moves.
3. **Rotor inertia gives a time constant of roughly 10 to 20 s [derived]**: J*w/Q = 3.9e7 * 1.27 / 4.2e6 N m is about 12 s,
   with torque from P/w at 5.3 MW. Gusts shorter than about 10 s therefore do not show in rpm. Our current code uses
   the mean wind only, which is the right idea but gives a dead-constant rotor; a slow wobble of a few percent is
   what real farms show.
4. **Yaw is slow, deadbanded and noisy.** Measured on a 5 MW-class turbine: average yaw rate about 0.75 deg/s,
   maneuvers under 30 s, wind vane averaged over 30, 60 or 180 s (60 s used), and about 1.64 maneuvers per 10 minutes
   in normal operation, with 13.7 deg of total yaw travel per 10 minutes ([Rott et al., WES 2023](https://wes.copernicus.org/articles/8/1755/2023/)
   [opened]). Vane readings deviated about 9 deg before a maneuver and overshot 2 to 3 deg after. A patent example gives
   a +/-8 deg deadband ([US 9677540](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/9677540) [search]).
   So at any instant a farm shows **yaw errors of a few degrees, staggered between turbines**, not a perfectly aligned row.
5. **Trees: slow, heavy, well damped, hardly streamlined at our speeds.** Broadleaf natural frequency has no clean
   formula (cantilever fit R^2 = 0.32 for temperate broadleaves). Leaves lower the frequency by about 18% and double
   damping; summer damping ratio was 8.6 +/- 2.2% against 3.9 +/- 1.3% leafless, and one 20 m-class sycamore model
   gave 0.26 Hz ([Jackson et al. 2019, PMC6597771](https://pmc.ncbi.nlm.nih.gov/articles/PMC6597771) [opened]).
   Conifer reviews put damping ratios under 0.05 ([Moore and Maguire 2004](https://www.napier.ac.uk/research-and-innovation/research-search/outputs/natural-sway-frequencies-and-damping-ratios-of-trees-concepts-review-and-synthesis-of) [search]).
6. **Crown drag grows slower than U^2.** Broadleaf drag measured roughly linear in U at low speed, with F proportional
   to about v^(4/5) for open cones; frontal area falls as v^-alpha with alpha from about 1/3 to 3/4, and
   drag coefficient 0.2 to 1 falling with speed ([Role of Crown, arXiv 2101.04202](https://ar5iv.labs.arxiv.org/html/2101.04202)
   [opened]). For a sway amplitude, use a bend proportional to about U^1, not U^2.
7. **Shipped games do the cheap thing.** Ghost of Tsushima keeps "a constant direction" and varies magnitude "from place to
   place using time-varying Perlin noise", with a global wind direction applied to nearly every effect, a large scrolling
   noise pattern plus a small detail texture for grass gusts, and turbulence that rises with sampled wind speed
   ([Game Developer](https://gamedeveloper.com/design/using-vorticles-to-simulate-wind-in-i-ghost-of-tsushima-i-),
   [PlayStation blog](https://blog.playstation.com/?p=345372), both [opened]). Neither gives numbers or mentions clouds.
   Horizon's cloud slides state that wind direction changes with altitude ([Schneider 2015](https://www.advances.realtimerendering.com/s2015/The%20Real-time%20Volumetric%20Cloudscapes%20of%20Horizon%20-%20Zero%20Dawn%20-%20ARTR.pdf) [search]).
   Flight Simulator feeds a real weather grid (about 250 million boxes with wind per box) and 32 cloud layers
   ([PC Gamer](https://www.pcgamer.com/uk/heres-how-microsoft-flight-simulator-creates-its-realistic-weather),
   [80.lv](https://80.lv/articles/microsoft-flight-simulator-2020-redefining-game-production/), [search]).
   We found **no published numbers** for BotW wind or shadow coupling. The consistent pattern: one direction, one
   magnitude field, each consumer filters it differently. That is already our architecture.

## 2. Per system

### 2.1 Turbines (rotor speed, pitch, power)

- Regions (NREL reference turbine, [search]): below 3 m/s parked; Region 2 (about 3 to 10 m/s) tracks constant tip-speed
  ratio, so rpm is proportional to U; Region 2.5 bends rpm to the cap near 10.2 m/s; Region 3 (11.4 to 25 m/s) holds
  rated rpm with pitch; above 25 m/s cut-out, blades feather and the rotor idles at a few rpm (idling value
  UNVERIFIED, we use about 1 rpm).
- Our current model: `rpm = min(TSR*U_hub*60/(pi*D), 11)`, stopped outside 3..25. That matches Regions 2 and 3 but with a
  hard knee. Smooth it: `rpm = rpmMax * smoothMin(U/Urated, 1)` shaped by `1-(1-x)^2`-like roll-off between 8 and 11 m/s.
  (This is our shaping choice, not a published curve.) For our 136 m rotor TSR 7.5 gives 6 rpm at 6 m/s, so the cap of
  11 rpm is reached near 10 m/s. Check against a real large rotor: a 155 m Goldwind class rotor sits at about 8 to 11 rpm
  (our own header: UNVERIFIED).
- Pitch above rated is invisible at farm distance except blade angle; skip, or tilt blade roll a few degrees with
  `max(U-Urated,0)` if the blade mesh allows.
- Inertia: model as a first-order lag with tau 10 to 20 s [derived] on hub-height wind. Gusts at our canopy gust scales
  (tens of meters, advected at about 1.4 to 2 U) pass a rotor in a few seconds and are fully filtered.
- Yaw: rate 0.5 to 0.75 deg/s [opened], trigger near 5 to 10 deg (patent +/-8 [search], Rott measured 9 deg mean deviation),
  vane average 60 s [opened]. A farm in a veering wind: spacing is 7 D downwind, so veer across the farm is small (only
  tenths of a degree per km in a uniform field). Real differences come from per-turbine trigger timing, so we stagger
  maneuvers by hash.
- Veer with height: wind direction changes with height ([Kerr thesis](https://ses.library.usyd.edu.au/bitstream/2123/31392/1/Kerr_EK_Thesis.pdf) [search],
  [Howland et al.](https://arxiv.org/pdf/2008.00873) [search]); the vane reads hub height only. Our wind direction should be
  evaluated at hub height, not canopy.

### 2.2 Trees (aspen, 11 to 16 m)

- Sway frequency: 0.2 to 0.5 Hz plausible for 10 to 20 m broadleaf in leaf. Anchors: 0.26 Hz for one sycamore model
  [opened], leaf factor 1.18 on frequency [opened]. The range for 10 to 20 m is **UNVERIFIED**; the cantilever fit works
  poorly for broadleaves, so take the figure as a prior and tune by eye. Aspen is slender, which Jackson
  describes as pendulum-like (single dominant mode) [opened], so one sinusoid per tree is defensible.
  Height scaling: f proportional to about 1/H for geometric similarity (slenderness above that gives 1/H^2); use f = 0.28 * (14/H) Hz as default,
  hash-varied +/-15% per tree (our choice).
- Damping: zeta about 0.09 in leaf [opened]. Consequence: after a gust the stem rings for only a few cycles (about
  `1/(zeta*2*pi*f)` is about 6 s decay of amplitude to 1/e at 0.28 Hz). So the response is **gust-forced, not
  free-ringing**. Stateless forced response of a damped oscillator to a sinusoid is closed form (amplitude `1/sqrt((1-r^2)^2+(2*zeta*r)^2)`
  at `r = f_forcing/f_n`). At zeta 0.09 the resonance gain is only about 5.5, so no hysteretic blowups.
- Static lean: crown drag `~ U^(0.8 to 1)` [opened], so mean lean angle is about proportional to U (cap, say, 4 to 6 deg at the top
  for a 10 m/s wind; amplitude UNVERIFIED, art choice). Leaf flutter and crown streamlining: leaves align with the flow
  and the projected area drops, so leaf-level motion saturates above about 10 to 11 m/s (the kink the paper
  measured at about 11 m/s [opened]).
- Phase coherence: nearby trees should move together within a gust but with delay. Evaluate the shared gust field at
  the tree base position, delayed by hash of crown height so the crown moves slightly after the base.

### 2.3 Canola and ditch grass (what transfers from 05-wind-physics.md)

- Plants are already driven by `windAt`; per-plant flutter is added locally (L3). What transfers from the tree findings:
  drag scaling sub-quadratic (use bend `~ U`, not `U^2`) and strong damping so that motion follows the gust field
  rather than ringing. Keep the canopy wave (honami) as the only coherent mode in plants.
- Plant natural frequencies are far above the gust forcing band, so plants should be nearly **quasi-static**
  (displacement follows instantaneous local U) plus the L3 flutter. No lag needed.

### 2.4 Clouds and shadows

- Clouds advect with the mean wind in the cloud layer, not the surface wind. In this repo `cloudSpeed` is already a
  separate uniform from `windSpeed`; keep them separate but tie the **direction and the time modulation** together, with
  `cloudSpeed = k * windSpeed`, k about 1.5 to 2.5 (canopy wind is about 3 to 5 m/s while 1.5 to 3.5 km winds on a
  breezy July day are plausibly 8 to 15 m/s; **UNVERIFIED**, no sounding fetched).
- Shadow speed on the ground equals cloud speed for a thin layer (shadow slides at the cloud's horizontal speed;
  projection is exact when the sun is overhead and stretches the shadow along the sun's azimuth otherwise).
  **[derived]** 10 m/s is 36 km/h: a shadow crosses a 1 km farm in 100 s and a 5 km view in about 8 minutes.
- Directional veer: wind turns with height (Horizon slides, [search]). Rotate the cloud drift direction from the surface
  direction by a fixed 20 to 40 deg clockwise (northern hemisphere, UNVERIFIED magnitude). Streaks in the cirrus layer
  already use a separate drift (`cloudSpeed*2.5`), consistent.
- Evolution: individual cumulus vary a lot in lifetime, with a 15-minute-old cloud as likely growing as decaying
  ([search] [PNNL/AMS trade-wind LES via search](https://www.pnnl.gov/publications/role-cloud-cloud-interactions-life-cycle-shallow-cumulus-clouds)).
  Adopt about 10 to 30 min (UNVERIFIED as a number). Add a slow third noise axis: `q = (xz - drift)/scale` plus `t/T_evo`
  with T_evo about 600 s as the z coordinate of the fbm, so shapes morph while moving.
- Consistency: the same `cloudDensity` is sampled for sky and ground (already so). Keep the shadow lookup using the
  same `drift`; any change to drift must hit both through one function `cloudDrift(t)`.

## 3. Stateless response recipe

Everything below is a pure function of `(seed, position, t)`.

**R0. Wind clock (fixes the teleport bug).** Mean speed with slow modulation:
`U(t) = U0 * (1 + sum_i a_i sin(2*pi*t/T_i + phi_i))`, with three terms, T about 90, 300 and 1200 s, a about 0.12, 0.10, 0.08
(our choice, tune by eye). Displacement `D(t) = U0 * (t + sum_i a_i*T_i/(2*pi) * (cos(phi_i) - cos(2*pi*t/T_i + phi_i)))`.
Direction `theta(t) = theta0 + b*sin(2*pi*t/T_theta + phi_theta)`, b about 10 to 15 deg, T_theta about 1800 s, matching the
Rott figure of 13.7 deg per 10 minutes of yaw travel [opened]. Gust travel coordinate becomes
`travel = along - ratio * D(t)` and cloud drift `= k * D(t) * dir_cloud(t)` (direction change makes the cloud integral
a vector integral; for simplicity integrate speed along a fixed `dir_cloud` and apply the slow direction wobble only to
the surface systems, or make `dir_cloud` constant: recommended).

**R1. Turbine inertia (rpm).** Filtered hub speed via exponential-kernel sampling of the gust factor:
`Uf = U_mean_hub * mean_k gust(x_hub, t - s_k)`, `s_k = -tau*ln(1 - (k+0.5)/K)`, K = 4, tau = 15 s
(four equal-weight samples approximate the first-order lag; this is an approximation we chose, not a published method).
`rpm = rpmMax * shape(Uf)` as in 2.1. **Angle**: integrate analytically, not by sampling:
`angle(t) = 2*pi/60 * rpm0 * (t + sum_i eps_i * T_i/(2*pi) * (cos(phi_i) - cos(2*pi*t/T_i + phi_i)))`
with `eps_i = a_i / sqrt(1 + (2*pi*tau/T_i)^2)` (the first-order low-pass gain on each R0 term). The angle is then continuous and stateless, with no
jump when wind changes. Add per-turbine phase `phi_i + hash`. Because the R0 modulation is common, turbines
speed up together; make hub sampling use `gust(x_hub, ...)` only for a +/-3% per-turbine wobble.

**R2. Yaw lag and veer.** Vane average over 60 s: `thetaAvg(t) = mean_{j=0..3} theta(x_hub, t - 20*j)`.
Per-turbine period `Tm = 330 s * (0.6 + 0.8*hash)` (about 1.64 maneuvers per 10 minutes [opened], so our mean Tm 330 s is close
to the measured 365 s) and phase `ph = hash*Tm`. Held angle `held = thetaAvg(t_k)` with `t_k = floor((t-ph)/Tm)*Tm + ph`;
if `|held - thetaAvg(t_k - Tm)| < trigger` use the older one (one-step look-back; chain deeper only if drift is small).
Transition: `yaw = lerp(prev, held, smoothstep(0, |dtheta|/0.6, t - t_k))` with rate 0.6 deg/s [opened: 0.75 avg]. Stateless
two-step chain gives yaw errors of a few degrees and staggered motion between turbines. Add
`+/-2 deg` static per-turbine vane offset (hash), matching measured offsets of 2 to 3 deg [opened].
Cut-out (U above 25) or parked: yaw freezes at the held angle (no look-ahead).

**R3. Tree sway.** Per tree: `f = 0.28*(14/H)*(0.85+0.3*hash)` Hz, `zeta = 0.09`. Static lean toward the wind
`lean = lean_max * clamp(U_local/12, 0, 1)^0.9` (exponent from crown drag 4/5 to 1 [opened], lean_max an art number).
Dynamic sway: drive with the shared gust at the tree base, delayed by crown height `Hc/c`; for one sinusoid per tree
at forcing `omega_g` (hash-picked in 0.1 to 0.5 Hz, matching gust passing frequency `c/lambda`) use the damped forced
gain `G = 1/sqrt((1-r^2)^2 + (2*zeta*r)^2)`, `r = f_g/f_n`; phase `atan2(2*zeta*r, 1-r^2)`. Total sway
`= lean + G * a * (gust-1) + small sin(2*pi*f*t + hash)`. The free term lets trees look alive in calm air.
Crown streamlining: scale leaf-flutter amplitude by `1/(1+(U/11)^2)`.

**R4. Plants.** Quasi-static: `bend = k*U_local^0.9` (gust-field value, no lag) plus existing L3 flutter. Nothing else.

**R5. Cloud drift and shadow.** `drift = cloud_dir * k_c * D(t)` with `k_c` about 2 and `cloud_dir` rotated 20 to 40 deg from the
surface direction. Third noise axis `t/600` for morphing. Shadow reuses the same function. No extra state.
Optionally modulate cloud cover by `1 + 0.05*sin` of R0 so brightness of the whole field pulses with mean wind, which
ties visible gust passage to cloud shadows; amplitude is an art choice.

**R6. Single parameter source.** One struct per frame `{U0, thetaMean, D(t), U(t), theta(t)}` computed on the CPU
(cheap, no state beyond `t`, the uniform `time`) and uploaded; shaders compute only per-pixel pieces. Everything else
(turbine rpm, yaw, tree lean) reads these uniforms. That keeps the "fields, not agents" rule and gives a debug
readout through the `window.fields` bridge.

## 4. Open questions

1. **Tree frequencies**: our 0.2 to 0.5 Hz range and the `0.28*(14/H)` formula are not sourced; we need measured aspen data
   (Jackson's supplementary tables, or Moore and Maguire's broadleaf subset). A video of real aspen sway in a breeze
   could be timed instead.
2. **Cloud-level wind**: need an actual July Saskatchewan sounding (850 and 700 hPa winds) to set `k_c`; ECCC or
   University of Wyoming soundings for CYQR would do. Also the veer between surface and cloud level.
3. **Turbine inertia**: confirm NREL 5-MW inertia, pitch-rate limits and Region 2.5 from the original report
   (NREL/TP-500-38060); our 10 to 20 s time constant is a rough [derived] value, and a 136 m rotor will differ.
4. **Yaw trigger and delay**: the Rott paper does not give a trigger number; the patent's +/-8 deg is one example. Manufacturer
   or Burton's Wind Energy Handbook values would settle the deadband and delay.
5. **Games**: we found no numbers from the Ghost of Tsushima grass talk, BotW or Horizon on cloud-to-surface
   consistency. The GDC Vault "Blowing from the West" and "Procedural Grass in Ghost of Tsushima" videos
   (gdcvault.com/play/1027350, /1027214) are the next place to look, if Matt has access.
6. **Is the wind-clock modulation visible?** Check by eye whether 90 to 1200 s modulation with 8 to 12% amplitude
   reads as living wind or as pumping; may need to drop the 90 s term.
7. **Aero wake**: not part of this lane, but turbine rpm and wake deficit are coupled (waked turbines see lower U);
   whether to feed the wake deficit into R1 is open.
