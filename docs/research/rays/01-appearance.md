# Crepuscular and anticrepuscular rays: how they look

Research for the fields renderer (2026-12-02). Scope: appearance and visibility only, not the rendering method.

Labels: **VERIFIED** = read on the page named. **SOURCE** = secondhand (a search summary or a source we did not open).
**UNVERIFIED** = physics reasoning or recollection with no source read. **ESTIMATE** = our own number, derived, to be
tuned against screenshots.

Coverage note: several atoptics.co.uk pages (crep.htm, crepray.htm) returned HTTP 500 and old.atoptics.co.uk did not
resolve. We read the atoptics anticrepuscular pages, the atoptics blog page on crepuscular rays, the WMO Cloud Atlas
entry, and the Van Den Broeke et al. abstract, all through a page summarizer (not raw HTML). We did not open Lynch &
Livingston, Minnaert, or the full MWR paper. **No source we found gives a measured luminance contrast for the beams.**
Every contrast number below is an ESTIMATE.

## 1. When the rays are visible

- **Mechanism.** The rays are cloud (or terrain) shadows cutting through illuminated, particle-laden air. Gaps in the
  cloud let sunlight through; airborne dust, droplets, and ice crystals scatter it so the beam can be seen.
  VERIFIED: [atoptics fz961](https://atoptics.co.uk/fz961.htm), [atoptics blog](https://atoptics.co.uk/blog/crepuscular-rays/).
- **Shadow bands are the visible thing.** The WMO Cloud Atlas describes dark bluish streaks that are shadows of clouds at
  or below the horizon, with pale blue or whitish beams between them, usually from cumulus or cumulonimbus.
  VERIFIED: [WMO Cloud Atlas](https://cloudatlas.wmo.int/en/crepuscular-rays.html).
- **Low sun.** Best at sunrise and sunset; a low sun makes the rays longer and more striking. VERIFIED:
  [atoptics blog](https://atoptics.co.uk/blog/crepuscular-rays/). The WMO page ties them to twilight light, and says the
  term also covers shadowed bands cast by clouds at any time of day. VERIFIED.
  No page we read gives a hard elevation limit. ESTIMATE: beams are strongest with the sun below about 15 deg and still
  visible to roughly 30 deg; antisolar rays tolerate a higher sun (below).
- **Cloud type.** In the Oklahoma sunset study, the most intense rays came from towering cumulus and cumulonimbus to the
  west, after hot days with light winds; terrain east of the Rockies caused a few. VERIFIED (abstract):
  [Van Den Broeke, Beasley & Richman, MWR 2010](https://digitalcommons.unl.edu/geosciencefacpub/303),
  DOI 10.1175/2010MWR3162.1. The paper's best prediction equation reportedly explains about 28 percent of variance, so
  the authors treat the displays as hard to predict. SOURCE (via Fstoppers).
  UNVERIFIED but physical: fair-weather cumulus and stratocumulus give rays when the layer is broken with gaps; a
  continuous overcast gives none because there is no sunlit air to see.
- **Thin versus thick cloud.** The atoptics blog says thin clouds let more light through, giving more pronounced rays,
  and thick clouds can block them. VERIFIED (as that page's claim; a general-audience page).
- **Haze and aerosol: the tension.** Scattering particles are required (VERIFIED, above). But the MWR study reportedly
  found rays most frequent and intense when visibility is relatively high, because contrast falls when aerosol optical
  thickness is high. SOURCE (via [Fstoppers](https://fstoppers.com/landscapes/crepuscular-rays-why-these-beautiful-beams-happen-and-how-be-standing-there-904323);
  not in the abstract we read). Our reading: some aerosol is needed, but heavy haze fills the shadow bands with multiply
  scattered light and washes out contrast. A moderate load is the sweet spot. UNVERIFIED as a quantitative statement.
- **Observer position.** The viewer must look along or across the sunlit and shadowed corridors, so a cloud (or a gap)
  sits between the sun and the line of sight, or the shadowing cloud is near the horizon and the shadows read as long
  bands crossing the sky (WMO: clouds at or below the horizon, VERIFIED). ESTIMATE: for a viewer under the cloud layer,
  the strongest view is toward a sun just beside or behind a cloud edge.
- **Why they converge on the sun.** The beams are nearly parallel; they appear to fan out from the sun by perspective,
  like a road's edges or ploughed furrows. VERIFIED: [atoptics blog](https://atoptics.co.uk/blog/crepuscular-rays/),
  [atoptics fz500](https://atoptics.co.uk/fz500.htm) ("nearly parallel").
- **Why anticrepuscular rays converge on the antisolar point.** The same parallel shadows continue across the sky and
  appear to meet at the point opposite the sun, below the horizon, like railway tracks. VERIFIED:
  [atoptics fz654](https://atoptics.co.uk/fz654.htm),
  [atoptics OPOD](https://atoptics.co.uk/blog/anticrepuscular-antisolar-rays-opod/). The WMO page says beams and
  shadows can cross the sky and reappear at the antisolar point. VERIFIED.
- **Antisolar rays at higher sun.** Unlike crepuscular rays, they can be seen with the sun comparatively high.
  VERIFIED (OPOD, fz961). Wikipedia stresses sunrise and sunset; the sources differ in emphasis. SOURCE.
- **Geometry that follows (our math, not a quote).** Parallel lines in 3D project to great circles through the sun's
  direction and the antisolar direction. UNVERIFIED (standard projective geometry).

## 2. How strong, what color

- **No measured contrast found.** We found no photometric paper with beam/shadow luminance ratios. The MWR study rates
  intensity on a relative observer scale, not in photometric units. VERIFIED (abstract). All numbers here are ESTIMATE.
- **Why strongest near the sun.** Aerosol-size particles scatter mostly forward, and larger particles scatter more
  forward relative to backward. SOURCE (search summary of
  [NASA ACD Rayleigh/Mie notes](https://acd-ext.gsfc.nasa.gov/anonftp/acd/daac_ozone/Lecture4/Text/Lecture_4/raymie.html)
  and a lecture deck). Applied to beams: in-scatter along a lit path peaks near the sun and falls toward 90 deg, so the
  lit-versus-shadowed difference is largest near the sun. UNVERIFIED as applied to beams.
- **Rayleigh component.** Molecules scatter nearly symmetrically (1 + cos^2 shape), so they give a weaker beam/shadow
  difference with no sharp forward peak. UNVERIFIED (standard result).
- **Toward the antisolar point.** The shadow corridors are seen end-on, so the shadowed air looks deeper and the shadows
  darken near the antisolar point. VERIFIED: [atoptics fz654](https://atoptics.co.uk/fz654.htm). Mie backscatter is
  weak, so the lit air is also dim there. ESTIMATE: absolute contrast is lowest in that regime.
- **Contrast estimates (ours, to be tuned).** Define C = (L_beam - L_shadow) / L_local_sky.
  - Within about 20 deg of the sun: C about 0.10 to 0.30 under modest haze. ESTIMATE.
  - Near 90 deg from the sun: C about 0.03 to 0.08. ESTIMATE.
  - Near the antisolar point: C about 0.02 to 0.06. ESTIMATE.
  Shadowed air still receives skylight and multiple scattering, so L_shadow never reaches zero.
- **Color at sunset.** Low-sun light is reddened by the long path, so beams near a low sun are warm (orange, gold,
  pink). SOURCE (Wikipedia summary of Rayleigh reddening). Shadow bands pick up the sky's blue and read blue-gray or
  purple. VERIFIED wording for twilight (WMO): dark bluish streaks, beams pale blue or whitish, against purple light.
  With the sun just above the horizon we expect gold beams instead. ESTIMATE.
- **Angular width and extent.** No source gives numbers. ESTIMATE: individual beams a few degrees wide, set by gap size
  over distance (a 500 m gap seen at 5 km spans about 6 deg); a fan may span 60 to 120 deg and reach the zenith.
  Antisolar bands can cross the whole sky (VERIFIED qualitatively: WMO, atoptics).
- **Fast change.** Intensity and shape can change within moments. VERIFIED (atoptics blog).

## 3. Rays over the ground (sunbeams hitting the field)

- The same physics applies in the lower air: sunlight through a gap lights a column of hazy air between cloud base and
  ground, and a bright patch on the field. The WMO page includes sunbeams through gaps in a low cloud layer under the
  term, when water or dust particles make them visible. VERIFIED.
- **Beam air versus shadowed air.** No source gives numbers. ESTIMATE: lit air shows single-scatter radiance
  (irradiance times phase times scattering coefficient); shadowed air is lit only by sky and cloud-base light. At low
  sun looking toward the sun, beam to shadow is about 2:1 to 5:1 in the lowest few km; looking across or away, about
  1.2:1 to 1.5:1. UNVERIFIED.
- Under broken cloud the ground shows bright warm patches of direct light versus cooler sky-lit cloud-shadowed ground,
  with the same pattern as the aerial shafts. UNVERIFIED but consistent with the geometry.

## 4. Prairie notes

- A flat horizon and big sky give long sight lines to distant clouds at or below the horizon, which is the WMO shadow
  source condition (VERIFIED condition; the prairie inference is ours).
- Oklahoma plains evidence: strongest summer sunset rays came from towering cumulus and cumulonimbus to the west after
  hot, light-wind days. VERIFIED (MWR abstract). Southern Saskatchewan in July has afternoon convection that can leave
  late-day towering cloud in the west. UNVERIFIED for Saskatchewan itself.
- Smoke and dust haze in July (wildfire smoke, tillage and harvest dust) adds scattering; the Met Office text names
  dust, smoke, and dry particles. SOURCE (search summary of the
  [Met Office optical effects page](https://weather.metoffice.gov.uk/learn-about/weather/optical-effects)). Heavy smoke
  lowers contrast (section 1). ESTIMATE: default haze light to moderate, with heavy smoke as a separate look.
- Our cumulus slab (1.9 to 2.8 km): at low sun its shadows land far away, about height / tan(elevation): 2.8 km at
  15 deg is about 10 km, at 10 deg about 16 km. ESTIMATE (geometry).

## 5. Targets for us (checkable in screenshots)

1. Beams appear only when a gap or cloud edge lies between the sun and the lit air; with the clouds removed, no streaks
   remain. Basis: VERIFIED mechanism.
2. Crepuscular beams are strongest with sun elevation below about 15 deg and fade by about 30 deg; the antisolar fan
   may persist higher. ESTIMATE (antisolar part VERIFIED qualitatively).
3. Extend beam edge lines on a shot toward the sun: they meet at the sun's screen position. VERIFIED (perspective).
4. Looking away from the sun, bands converge toward the antisolar point below the horizon, yet stay parallel in world
   space (constant spacing measured on the ground plane). VERIFIED.
5. Contrast C: 10 to 30 percent of local sky luminance within 20 deg of the sun; 3 to 8 percent near 90 deg; 2 to 6
   percent near the antisolar point. ESTIMATE.
6. Shadow bands read blue-gray or purple; beams read orange or gold at sunset. Sample hues and check the beam is
   clearly warmer. VERIFIED wording (WMO) plus ESTIMATE.
7. Shadow bands darken toward the antisolar point (end-on corridors). VERIFIED (atoptics fz654).
8. Beam angular width a few degrees; the fan reaches high elevation with the sun low. ESTIMATE.
9. Over the field: lit air columns between cloud base and ground are brighter than neighboring shadowed air, with
   matching bright ground patches; the ratio is largest looking toward the sun. ESTIMATE.
10. More haze helps visibility up to a point, then lowers contrast: light to moderate default; heavy smoke gives a flat,
    warm, low-contrast look with a strong sun glow. SOURCE for the falloff, ESTIMATE for the shape.

## Sources

- atoptics.co.uk: [fz654](https://atoptics.co.uk/fz654.htm), [fz961](https://atoptics.co.uk/fz961.htm),
  [fz500](https://atoptics.co.uk/fz500.htm), [crepuscular blog](https://atoptics.co.uk/blog/crepuscular-rays/),
  [antisolar OPOD](https://atoptics.co.uk/blog/anticrepuscular-antisolar-rays-opod/).
- [WMO International Cloud Atlas, crepuscular rays](https://cloudatlas.wmo.int/en/crepuscular-rays.html).
- [Van Den Broeke, Beasley & Richman 2010, MWR](https://digitalcommons.unl.edu/geosciencefacpub/303) (abstract only).
- [Wikipedia: Crepuscular rays](https://en.wikipedia.org/wiki/Crepuscular_rays), Met Office pages, Fstoppers: secondary.
- Not read: Lynch & Livingston, *Color and Light in Nature*; Minnaert, *Light and Colour in the Open Air*. Follow-up:
  check them for the section 2 numbers and the sun-elevation limits.
