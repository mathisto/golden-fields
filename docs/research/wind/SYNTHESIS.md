# One universal wind: synthesis

Sources: `01-boundary-layer.md` (profile, veer, climate), `02-gusts-spectra.md` (spectra, gust bands, advection),
`03-coupling.md` (turbines, trees, clouds, the wind clock). Written 2026-12-02. The lead review at the top wins.

## Lead review (the decisions)

1. **One wind clock.** The CPU computes the mean canopy-top speed `U(t) = windSpeed * (1 + windPulse * sum a_i sin(2 pi
   t / T_i + phi_i))` with T = 90, 300, 1200 s, a = 0.12, 0.10, 0.08 and phases from the seed, and its closed-form
   integral `D(t)` (meters traveled). Every advected pattern (gust bands, honami crests, clouds and their shadows) moves
   by `k * D(t)`, never by `k * U * t`, so a changing speed never teleports a pattern (lane 3, finding 1). Uniforms:
   `windNow = U(t)`, `windTravel = D(t)`.
2. **Direction is one constant** (Matt: "The wind direction should just be one universal constant"). No direction
   wobble. Height only veers it: `dir(h) = windDir + windVeer * (1 - exp(-h / 300 m))`, windVeer 15 deg clockwise
   (lane 1, 2.3; daytime value UNVERIFIED). Turbines yaw to `dir(hub)`; clouds use the full veer. Below 20 m the veer
   is under 1 deg and is skipped.
3. **Height profile, anchored at the canopy top.** `windSpeed` stays the canopy-top speed Uh. From 1.2 m to 20 m a log
   law scaled so `U10 = windU10Ratio * Uh` (2.5, between lane 1's log-law 3.2 and lane 2's 2.5); above 20 m a power law
   with exponent `windShear` 0.12 (daytime, lane 1, 2.2), saturating at the surface-layer top (220 m), which is also the
   cloud steering wind (lane 1, 2.4). At the defaults: hub (100 m) is 3.6 Uh, cloud level 3.9 Uh.
4. **Gusts: four anisotropic bands, not one round fbm** (lane 2, 3.2). Wavelengths 400 / 80 / 20 / 4 m along the
   wind, cross-wind 4:1 for the large bands and 6:1 for the small, each one octave of unit-variance noise (our gnoise
   has std 0.30, measured). Bands advect at their own speeds, fastest for the large ones (3.3, 2.7, 2.2, 1.6 times the
   canopy travel), which makes the summed pattern evolve with no extra noise dimension. Weights 0.45 / 0.54 / 0.48 /
   0.43 near the ground, shifting to 0.65 / 0.5 / 0.32 / 0.2 by 10 m. Overall `sigma/U = gustStrength * 0.9` at the
   canopy top (0.4 at the default 0.45), falling to half by 12 m. `gustSize` scales every wavelength.
5. **Honami** keeps its physics (c = waveSpeedRatio * Uh, lambda = c / f0) but uses the mean speed for lambda and
   `D(t)` for travel, so lambda never changes in time (a time-varying lambda would make far crests race), and its
   amplitude is gated by the two small bands only, so waves show on local gust crests (lane 2, 3.6).
6. **Consumers.** Canola: quasi-static, unchanged bend law (speed squared, Matt's tuning). Far canopy: the two large
   bands only (it is per pixel). Trees: sample at 0.7 H, lean proportional to `U^0.9` (crown drag, lane 3, R3) plus a
   small free sway at `treeSwayHz * 14 / H`. Turbines: hub wind from the profile, rpm low-passed analytically with a
   15 s rotor time constant, and the rotor angle integrated in closed form (lane 3, R1). Clouds: drift
   `cloudVec * cloudLevelRatio * D(t)`, cirrus 2.5 times that.
7. **Removed:** `cloudSpeed` (now derived), `hubWindFactor` (now the profile), `gustScale` (now `gustSize`).
   `treeBend` becomes `treeLean` (radians at 10 m/s).
8. **Deferred:** rare EOG gust events (lane 2, 3.5), turbine yaw lag (lane 3, R2: pointless while direction is
   constant), cloud morphing in time (lane 3, R5: needs 3D noise), diurnal cycle and night jet (lane 1, 2.5: the scene
   is a July afternoon), the FFT spectrum texture (lane 2, 3.7, only if the band sum looks blobby).

## What we adopted and what we rejected

- Adopted: the Kaimal band weights and 22 z peak (lane 2), IEC anisotropy and coherence as aspect ratios (lane 2),
  Taylor/mixing-layer ordering of advection speeds (lane 2, a design inference), log plus power profile and veer
  (lane 1), the wind clock and closed-form rotor angle (lane 3). Ghost of Tsushima's architecture (one direction, one
  magnitude field, each consumer filters it) is what we already had (lane 3, finding 7).
- Rejected: the Mann FFT box (3D, not a closed-form function, breaks "fields, not agents" cost), stateful yaw
  controllers, per-frame integration (any state breaks byte-identical shots at an arbitrary t).

## Open (from the lanes)

- No measured prairie record: `sigma_u/U` at canopy top (0.4) and `Uh/U10` are interpolations. A Saskatchewan 1 Hz
  anemometer record would pin both.
- ECCC July wind rose for Regina and Brandon (direction frequencies) is unread; windDir stays Matt's choice.
- Tree sway frequency for aspen is unsourced (0.28 Hz at 14 m is a prior).
