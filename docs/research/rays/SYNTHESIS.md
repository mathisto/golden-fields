# Crepuscular rays: synthesis and lead review (2026-12-02)

Lanes: `01-appearance.md` (what rays look like and when), `02-techniques.md` (real-time methods; written from memory,
sources tagged SOURCE, re-check before quoting numbers), `03-integration.md` (a read of our clouds, atmosphere, sky
and light code).

## Lead review (this wins over the lanes)

**Built: rays in the sky, in the half-resolution cloud pass** (`clouds.js` shaftLoss). The sky's in-scatter assumes
sunlit air all the way; below the slab, air in a cloud's shadow only gives the multiply scattered part. The aerial
LUT's increments along the view ray are each segment's in-scatter, already attenuated to the camera (lane 3), so the
loss is `rays * sum (1 - shadow_i) * dA_i`, marched from the camera to the cloud base (or 39 km) in 24 stratified
quadratic steps with the cloud march's per-pixel jitter, and subtracted from the cloud pass's color (half float, so
it may go negative; `overSky` adds it). The loss is not scaled by the clouds' transmittance: the segment below the
base is counted once either way, in the sky through a gap or in the haze in front of a cloud. That is the lane 2
formula with the lane 3 integration point; radial blur, epipolar sampling and froxel fog were rejected for the
reasons in lane 2 (no sun on screen, no shadow map to accelerate, no temporal history).

**What it looks like, and why it is subtle.** With fair-weather cumulus the result is a low sun's glow that dims
where the air under the clouds is shaded (under 55% cover at 8 deg: mean 19 levels darker around the sun), not
distinct beams. That is the physics: a view ray 3 deg off the sun at 7 deg sun elevation sweeps its shadow lookups
~7 km across the slab, so with 1-2 km cumulus it averages several clouds; coherent beams survive only within 1-2 deg
of the sun, behind the cloud that hides it. Lane 1 agrees that strong rays come from towering cumulus and
cumulonimbus (Van Den Broeke et al. 2010). Our storms (experimental) would be the place for dramatic beams.

**Gated by the sun: on from 3 to 5 deg, off by 30 deg.** Below 3 deg the shadow lookup's projection (clamped at
3 deg in `shadowAt`) is wrong and the shading clouds lie hundreds of km sunward, outside the 128 km weather window.
So Matt's G1 sunset (0.3 deg) is byte-identical with rays on or off; at 0.3 deg the effect would need a far, sun-side
weather strip (next step).

**Cost.** C1 (sun 8 deg ahead, cover 0.55): 5.18 ms off, 5.24-5.31 on (+0.1 ms). G1: nothing (uniform branch).
A rays edit recompiles only the cloud quad and the sky.

**Not built, next:** rays over the ground (lane 3: a small screen-space froxel pass dispatched from `prerender`, read
with one tap in `shade()`; one full rebuild), the far sun-side weather strip for true-sunset beams, and beams from the
storms. Also open: the single-scattering share is a constant (`rays` 0.8); a single-scatter-only aerial LUT would
make it exact (lane 3, item 6).
