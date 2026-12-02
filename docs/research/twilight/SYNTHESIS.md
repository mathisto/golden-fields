# Twilight: synthesis and lead review (2026-12-02)

Lanes: `01-photometry.md` (illuminance and sky luminance by sun elevation), `02-adaptation.md` (engine exposure and
night tone mapping), `03-look.md` (what prairie dusk looks like, with checkable targets).

## Lead review (this wins over the lanes)

**The problem was exposure, not physics.** Measured at G1 after the fp16 fix below, our LUT sky falls
log10 -0.31 at -1 deg, -0.98 at -3, -2.39 at -6, -3.98 at -9, -5.10 at -12 and -6.61 at -15 against the sun at the
horizon. Schlyter's clear-sky illuminance (lane 1, VERIFIED) falls -4.97 by -12 deg, so the atmosphere is right
through nautical twilight and goes dark about 3 deg early (it has no airglow or starlight floor). The ozone keeps the
deep-twilight sky blue-violet, as Hulburt said it should. At a fixed exposure all of that is black by -4 deg, and
the flat palette share kept the land lit, so the field read brighter than the sky: an inverted dusk.

**What we built** (CPU side, `world.js` sunTints, plus two small shader changes):

1. **Adaptation.** `adapt = rel^-adaptation` (0.8), capped at `adaptMaxEV` (15 stops), where `rel` is the table
   above, interpolated. Applied to the radiance uniforms (`skyGain`, `sunGain`, `ambientGain`, the cloud and cirrus
   sun tints). With the sun up nothing changes. This is lane 2's partial adaptation (Frostbite, Unreal and HDRP all
   clamp and under-compensate; Jensen et al. 2000 argue the viewer is adapted to the display, so night must stay
   darker). We did not adopt lane 2's soft-knee formula `S = N(1 - exp(-x/N))`: the power law on our own measured
   curve is simpler and hits the lane 3 targets.
2. **The land goes below the sky.** The land falls a further `landDusk * sqrt(depression)` stops (1.1), and the flat
   palette share follows the adapted land instead of its old fixed ramp. Measured land against the horizon sky:
   2.8 stops at -4 deg, 3.1 at -6, 4.4 at -9, land near-black at -12 (lane 3 targets: 2-3, 3-4, 4-5, near-black).
3. **The Earth's shadow.** The ground's sun is gone by 0.6 deg depression; the cumulus slab by ~1.6 deg and the
   cirrus by ~3 deg (`acos(R / (R + h))`, lane 3). Without it a tiny leftover transmittance was amplified 10^4 times
   and lit the clouds red at -12.
4. **fp16 precision.** The sky-view and aerial LUTs are RGBA16F; below about -9 deg their values fell into
   subnormals and the gain turned the steps into hard magenta and cyan blocks. They are now baked x `lutScale` (the
   adaptation) and read back / `lutScale`; the multiple-scattering LUT is stored x 1024.
5. **Low-light color.** In the display curve, dim pixels move toward their luminance in a scotopic blue
   (0.72, 1, 1.86; lane 2 derives ~0.71, 0.99, 1.97 from Jensen's target), strength `mesopic` 0.6 from -2 to
   -10 deg, fading out for bright pixels so lamps and beacons keep their color; a uniform branch skips it by day.
   The skylight on the land also turns zenith-blue (`duskBlue`).

**Stars, the moon and artificial lights are not adapted.** Lane 2 recommends adapting everything (lamps then look
brighter against the dark automatically). Ours were tuned on screen against a black night sky, so we keep them at
display level; revisit if the grade layer lands.

**Results.** -4 deg: a mauve sky with dark cloud undersides, a warm band low on the sun side, red beacons, the
field olive-gray. -9: navy over a near-silhouette land, first stars. -12: sky 17,15,27 sRGB (target 8-30), land
black, lights carry the scene. G1 (sun 0.3 deg) is unchanged but for 2 pixels of 1.8 M (fp16 rounding in the
rescaled LUT). Cost: none measurable at G1 (6.4 ms with and without, A/B on fresh loads).

**Open, for Matt:** the strength of every curve is a taste call (adaptation 0.8, landDusk 1.1, mesopic 0.6). The
twilight is now photographic (a blue-hour exposure), not the eye's full adaptation. The night sky has no floor
between -15 and -18 deg (airglow, about 1e-3 lux); stars carry it.
