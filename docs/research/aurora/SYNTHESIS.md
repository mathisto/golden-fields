# Aurora: synthesis and lead review (2026-12-02)

Lanes: `01-appearance.md` (frequency, position, morphology, emission; mostly SOURCE from memory, the geometry derived),
`02-rendering.md` (techniques; Lawlor & Genetti and Baranoski PDFs unread).

## Lead review (this wins over the lanes)

**Built: `src/aurora.js`, an option, off by default** (`aurora` 0). Lane 1: at Regina's ~58 deg geomagnetic latitude a
display needs Kp 4-5 to show on the northern horizon, and July has no astronomical night until mid-month, so summer
aurora is rare, low and dim. Turning it on is Matt's call per scene. View N3.

**Analytic sheets, not a march.** Lane 2 recommends marching the spherical shell (32 jittered steps). We tried a
28-step march first: the curtain is ~1-5 km thick while a step near the horizon is ~80 km, so most samples miss it
and the jitter turned it into heavy grain (no temporal history to average it). Instead each view ray is intersected
with each curtain, a vertical sheet whose base line is z = D + fold(x) (two fixed-point steps), and the light is the
emission profile at the crossing altitude times the slant path through the sheet (folds turned toward us glow, as in
photographs) times thin field-aligned rays. Noise-free, and the curtain spans the right band of sky by geometry: the
95 km green border of a band 500 km north sits ~8 deg up (lane 1), at 300 km ~17 deg.

- Emission (lane 1): a sharp green lower border at ~106-110 km (557.7 nm) fading upward over ~40 km, diffuse red
  above ~200 km (630.0 nm) at about a third of the green.
- Two sheets 60 km apart; folds of ~650 km and ~160 km travelling along the band (minutes), rays drifting, the band's
  brightness waxing and waning in patches hundreds of km long. A pure function of the clock.
- Screen-tuned emission like the stars, gated by `starsOut` (dark enough for stars), seen through the air's
  transmittance toward the horizon, added before the clouds so they cover it. The low-light color shift (twilight
  work) renders it gray-green, as the eye sees a southern display (lane 1's "eye mode").

**Cost:** 0.79 ms at 5120x1440 on an aurora night (4.13 -> 4.92 ms in N3), nothing otherwise (uniform branch).

**Next:** a corona overhead for Kp 7+ (the sheets would need the magnetic zenith), pulsating patches, a camera mode
(saturated green, less low-light shift), and the red-only glow of distant storms below the horizon.
