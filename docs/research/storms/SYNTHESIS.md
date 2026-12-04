# Distant thunderstorms, synthesis

Sources: `01-prairie-storms.md` (what July storms look like from afar), `02-rendering-storms.md` (rendering),
`03-lightning.md` (lightning). Written 2026-12-02. The lead review at the top wins.

Caveat: storm geometry beyond the climatology (lightning days, cell lifetimes, flash timing: OPENED) is UNVERIFIED;
the rendering lane opened no slide decks.

## Lead review (the decisions)

**Tenth pass (2026-12-04): a shared extinction volume, the sunset sun checked.** The floor under the refresh's peaks
was one lit sample: 13 full density evaluations (8 sun taps, 3 occlusion, 2 sky), each a 16-lobe smooth union plus
noise. Now, as Frostbite does (Hillaire 2015, "Physically Based and Unified Volumetric Rendering": the medium voxelized once, every light lookup reads the voxels), each bake
first voxelizes the storm's big-billow density times extinction (the level the far taps used anyway) into a 192 x 128
x 48 RGBA16F volume over the storm's box, w along the anvil, c across, from the base to the march's ceiling (~450 x 470
x 300 m at S2, both storms stacked in one 3D texture, 19 MB): one evaluation per voxel, ~0.7 ms, in a frame of its own
at the start of a refresh. The 5 far sun taps, the 2 sky taps, the rain's 3 taps and the lightning's 12 read it (zero
outside the box); the 3 near sun taps and the 3 occlusion taps still see every billow. A lit sample is 6 evaluations.
We stored density, not the transmittance toward the sun, because one cheap volume serves the sun, the sky, the rain and
the 4 flash points, does not depend on the sun (a sun drift needs no rebuild of its own) and builds in one evaluation
per voxel; summing the taps per voxel would save 7 texture reads a sample, which cost little. Measured at S2 with
`fields.stormBench` (compute timestamps around the storm's own passes; the view rendered and finished before each
frame, so the GPU is warm and nothing overlaps; the old code measured the same way reproduced the ninth pass's numbers):
a whole bake 84-99 ms (was 169-183), a refresh median 0.23-0.26 ms a frame, p90 0.54-0.64, p99 0.93-1.0, max 1.16-1.24,
none over 1.5 ms (was 0.43 / 1.20 / 1.75 / 2.32, 27 frames over 1.5), 289-332 ms in all over 1025 frames. Rendering
the view without waiting for it lets the refresh overlap the render's tail and its timestamps swing to 3-9 ms on any
code, so that order is no measure. The refreshed impostor equals a whole bake to 3/255 (`st7-S2-refreshed` vs
`st7-S2-full`). Look (`st7-*-before` vs `st7-*-vol`): the same storm; cast shadows between towers a little softer;
the fine dotted underside at dusk is gone (it was the far taps point-sampling the sheet's sharp skin; faint broad
streaks along the underside remain). Steady state unchanged (7 alternating pairs at 5120x1440: median -0.1 ms, noise
-1.2 to +5.7). Rain: its weight across a shaft was a Gaussian, so from 36 km it read as a blue haze with no edge; it
is flat with ~1 km edges now and streaked at ~350 m as well as ~1 km (`st7-S2-rain2`), still blue-gray by day, as 36
km of air in front carries most of its color. Sunset: the GPU transmittance LUT and the CPU twin the storm's sun tint
comes from agree to 2-4% per channel at 0-3 deg and 0-9 km, and the rendered mammatus carry the sun's hue at 9 km
((1, .71, .58) against (1, .65, .48) at +3 deg; (1, .53, .28) against (1, .50, .24) at +1). So the pale peach at +3 deg
is what the sky model says: the light reaching 8-9 km crosses only the thin air above it; it turns orange by +1 deg
(`st7-S2-el1`), red at 0 (`st7-S2-el0`) and orange-pink at -2 (`st7-S2-dusk`). No change made. Not done: the
lightning's single color (cloud droplets scatter neutrally, so the color differences in photos come from the channel
itself and the air, which a flash point does not model), the translucent tip overhead from downwind (the camera there
sits under the very tip, 25% density and 0.15-0.3 of the anvil's thickness by design; its bright rim is the sheet's
rounded edge lit from behind with forward scattering, real as a silver lining but too even and crisp). Next: the
towers' smooth union in the volume too (a second channel: every evaluation would skip the 16-lobe loop, which could
shorten the refresh's 17 s or raise its budget); measure on the 5070 Ti.

**Ninth pass (2026-12-04): mammatus at a low sun, and a refresh bounded per frame.** At sunset (+3 deg) every pouch
showed a bright lower cap under a hard horizontal line: a pouch's far sun taps went from its own height and crossed
the anvil sheet's soft skin at one height, so the light switched on below it. A pouch's far taps now go from 300 m
under the anvil (the near three still see the pouches, so each shades itself softly), its sky taps from the anvil's
underside (from its bottom the taps saw open sky) and its daylight through the anvil from there too. The pouches flow
out of the underside (smooth union 700 m, a 450 m soft skin) and are shaded by their roundness, bottoms brighter than
flanks (0.3 to 1.25 of all their light), so by day they show as faint lumps; at 36 km the haze leaves them little to
work with (even black pouches show only faintly). The refresh is resumable per ray: each ray's march state (t,
transmittance, light so far; 48 MB) lives in a storage buffer, each frame every 16th row goes on for a budget of one
lit sample or 8 steps, stores what it has and saves its state, and finished rays are skipped; 64 visits finish every
ray at S2 (32 leave 2%), the lightning's quarter-size bake follows in the second half, 8 rows apart, and the slots
swap after 1024 frames (17 s at 60 fps). The lesson: a frame's cost is the latency of its slowest ray, not its number
of rays (16 rows of whole rays cost 2-7 ms; one row of 2048 rays at 2 steps a visit still ~0.3 ms on an idle GPU), so the per-visit
budget bounds it and fewer rows barely help. Measured with compute timestamps around the refresh alone, the GPU kept
busy rendering the live view between frames (measured on an idle GPU the same frames read ~2.4x higher: its clock
drops): a whole refresh at S2 costs median 0.47 ms a frame, p90 1.19, p99 1.68, max 2.33 (22 of 1024 frames over 1.5
ms, 3 over 2; was +2-7 ms for 64 frames), 611 ms in all against 140-155 ms for a whole bake of the storm (impostor and
lightning; the eighth pass's ~100 ms came from frame-time differences). The refreshed impostor equals a whole bake to
2/255 (`st6-S2-refreshed` vs `st6-S2-full`; a control cut at 8 visits, `st6-S2-trunc`, is off by up to 135/255).
Steady state +0.64 ms (7 alternating pairs, median; noise about +-2 ms). The floor under the peaks is one lit sample's
latency (8 sun taps, 3 occlusion taps, 2 sky taps, each a full density evaluation): a light volume shared by the
samples (Frostbite-style: transmittance toward the sun baked per voxel, in parallel) would cut it and the whole bake.

**Eighth pass (2026-12-04): underside, lightning, rain, shadowed flanks, in the impostor.** Mammatus: pouches
hanging 0.9 of their radius below a mature anvil's underside from the tower to mid-anvil, one in 70% of 3 km cells
(hashed place and size), on the detailed surface only (in the envelope they cost 70 ms of bake through the light
taps). The underside is graded by the daylight through the anvil (exp(-0.0009 m^-1 x the depth above), so darker
where it is thick by the tower) and by the horizon's light, half hidden by the tower close to it; small lumps replace
the wind-stretched fibers there, which streaked when lit from below at dusk. Lightning: in-cloud flashes dominate, so
each storm has 4 fixed flash points (3 in the updraft at 25-75% of its height, one in the anvil's root) and every flash
picks one; a second, quarter-size bake stores each point's unit light through the volume, one per channel (diffusion
through the cloud between, ~1 / (1 + 0.75 (1 - g) tau) with g 0.85, 3 taps with the last beside the flash so its light
must leave its own cloud, and 1 / (1 + (r / 2.5 km)^2)), and the draw scales the flash's channel by its intensity: a
flash lights the billows from inside, strongly at dusk and faintly by day. Rain is now a volume in the bake (extinction
0.0012 /m: 2-3 shafts of differing weight, streaked down, trailing back 0.6 m per m of fall, the edges ending above the
ground) lit by 2 long sun taps (the storm's shadow) and the dark base above; the air in front of it is shaded too. At 36
km by day the haze still limits it to a gray-blue curtain a little darker than the air beside it. Thin scud wisps hang
100-900 m under the base upwind of the updraft (the inflow side); the base is ragged. Shadowed flanks: ambient occlusion
from 3 taps (300 m either way across the view, and up; down on the anvil's underside so the gaps between pouches
darken), and 8 sun taps (25 km) so the anvil and the main tower shade the lower towers; the powder term was not
tried (untested reasoning: the visible skin is ~100 m deep, so it would mostly darken everything evenly). Rings of equal depth on sunlit faces (where a ray
first enters the skin) became grain: each texel's ray starts a hashed fraction of a step in and moves in whole steps;
jittering every step instead split the GPU's lanes and cost +65%. Cost at 5120x1440 on Metal, S2: steady state 9
alternating pairs, median +0.43 ms (on-off medians 44.3 vs 43.6); a full bake ~100 ms per storm (230-260 ms a frame
for both, forced; was ~58 each); a refresh band of 16 rows +2-7 ms a frame for 64 frames (a band costs about its
slowest ray, the long grazing ones through the anvil or the rain, so fewer rows barely help; the anvil's thin sheet
takes double steps and skips the occlusion taps, rain takes 300 m steps). Still CG: the mammatus at sunset (sun +3 deg)
catch the light only on their lower halves and read as bright sequins on a dark underside; by day they barely show; the
underside at dusk has a fine dotted texture; the rain at 36 km is faint; the overhead tip from downwind is still
translucent with a bright rim; the light from a flash is the same color everywhere (no channel through the cloud).

**Seventh pass (2026-12-04, supersedes the billboard of the third pass): a baked volume impostor.** Three billboard
passes read as balloon domes and a slab anvil (`st3-S2`). Each storm is now a volume, as Nubis (Schneider, SIGGRAPH
2015/2017, "Nubis Evolved" 2022, "Nubis Cubed" 2023) and Frostbite (Hillaire 2016) build clouds: an envelope eroded by
billowy noise, so the cauliflower comes from the noise and not from placed spheres. The envelope is one signed
distance: the CPU bubbles swept down to the base as columns (smooth union, k 900 m), the overshooting dome, and the
anvil as a rounded box fanning downwind (0.9 R wide at the tower, opening over its length, its upwind end 0.7 R past
the tower's axis a half-round of the anvil's thickness, so it grows out of the tower as a mass, never a cut). The
erosion is the 3D billow fbm at tiles of 12, 5 and 1.8 km (cells ~3 km, 1.2 km, 450 m; amplitudes 2.2, 1.1, 0.3 km);
the anvil away from its root uses fibers stretched along the wind (8 km tiles) with a little of the middle octave,
and its far tip thins. A compute pass ray-marches the volume once from the camera into an angular window around the
storm (2048x1024 RGBA16F, premultiplied light and transmittance; two slots per storm): up to 260 steps of 50-250 m
that skip empty space by the envelope's distance; 6 doubling taps toward the sun (the near 3 on the full-detail
surface, since the coarse one alone left dark blotches on the sunlit face); multiple scattering as 3 Wrenninge
octaves (a = b = c = 1/2) on a two-lobe phase plus a diffuse term for light deep inside; skylight by height, dimmed
by the cloud over the point (2 taps up) and by depth; ground bounce on the base; the base reddened at sunset and the
Earth's shadow after it; Frostbite's energy-conserving integration. The draw finds the pixel's azimuth and elevation
in the window, samples it, and lays the rain shafts, the lightning glow and the air in front (as the billboard did)
over it, skipping the air where the window shows clear sky. Re-bake: whole and at once when the view jumps (a new
storm in the slot, azimuth > 3 deg, distance > 6%, stage > 0.05, the sun > 3 deg, the camera's height > 300 m), about
58 ms at 2048x1024; on small drifts (azimuth > 0.7 deg, distance > 2%, stage > 0.005, the sun > 1 deg, its tint > 3%)
a refresh bakes the other slot 64 rows a frame and swaps after 16 frames, about +2 ms a frame (worst ~+9 on rows
through the tower). A storm's own drift (~7 m/s) counts as a view change, not a new storm. Expected cadence while
driving: a refresh every ~7 s while a storm grows (stage), every ~25 s from the camera's motion at 60 km, otherwise
rarely; full bakes only on jumps (shots, teleports). Steady state at 5120x1440, S2, 9 alternating off/on pairs of
60-frame medians: median difference -0.02 ms, on-off medians +0.4 ms (42.9 vs 43.3); within the bench's noise (single
pairs read -2.9 to +3.4). By eye it beats `st3-S2` in every view: cauliflower towers, a lumpy lit anvil top growing out
of the tower, proper self-shadowing (`st4-*`). Still CG: the anvil's underside is a smooth pale sheet by day (no
mammatus or scud, its grading weak); at dusk the underside lit from below shows streaky noise; from downwind
(`st4-az-downwind`) the overhead tip is translucent with a thin bright rim; the lightning glow is a smooth 5 km blob
on the plane, not lit through the volume; the towers' shadowed lower flanks are flat blue-gray; the young storm's base
is a ruler-flat line; rain unchanged.

**Third pass (2026-12-02, supersedes the march in items 2 and 5): storms are lit billboards.** A storm stands 18-190
km away, where parallax is nil, so each is a vertical plane through its center facing the camera, drawn in the cloud
pass: a 2D smooth union of the CPU bubbles projected onto the plane, each bubble the top of a column standing on the
flat base; the edge pushed into billows by two noise octaves (~5 px wide at any distance, so the half-resolution pass
does not stair-step); a lens-shaped anvil, thickest over the tower and frayed downwind; rain streaks under the
downwind side. Shading on the plane's frame: sphere normals per bubble plus lobes from the gradient of two noise
scales (one strong cellular scale shaded as a golf ball), wrapped diffuse from the sun at 9 km (pink at sunset), the
lower tower in its own shadow, a silver rim when backlit, skylight by height, lightning glow. No grain (no march),
0.065 ms with a storm in view (S2). Still off by default (`storms` 0): on, they would join Matt's G1 horizon, and that
is his call. Night (checked on screen): the tops leave the Earth's shadow ~3 deg after sunset (the tint is cut and
lifted by the twilight adaptation), so at -2 deg the thunderhead glows orange over a dusky land and by -10 it is a
silhouette among the stars; in-cloud lightning lights the body from inside, ~5 km wide, through the billows (the
first version was a white disc that read as the moon). Next: mammatus under the anvil, an overshooting dome.

**Fourth pass (2026-12-04, polish ledger "Storms"): shape and air.** The side view was a flat-bottomed box, a plank
anvil the tower poked through and three identical turrets floating on flat bottoms. Now: the main updraft is 8
bubbles narrow at the base and swelling upward (leaning downwind), only the lowest a column on the base, crowned at
the tropopause; the anvil is a fan in plan (0.9 R at the tower, opening downwind) projected exactly at any azimuth, a
wedge in thickness (Th at the tower, a sheet beyond a third) and a lens across the wind, with a flat top, the
overshooting dome over the updraft, an undulating underside and fibrous see-through tip, smooth-unioned with the tower
so it flares into it. The anvil's depth shows: each point scales by t / (t + depth), so a receding anvil narrows and
sinks toward the horizon and an approaching one spreads overhead; its underside faces down, lit by the ground and the
horizon only. The flanking line is 4 towers of hashed size and spacing stepping down upwind, each a column plus an
offset crown on the shared base. Rain: soft streaked shafts under the downwind base, virga edges. Light: the sun at
2.5 km relative to 9 km reddens and dims the base at sunset; the base and lower tower are dark; creases darken the
billows (noise gradients as normals shaded leopard spots). Air: beyond the 39 km table, Rayleigh (8 km) and haze
(1.5 km) along the ray's own heights fade the base into the horizon while the tops stay crisp, toward the sky behind;
the air in the storm's shadow loses its in-scatter (a small effect in clean air). Cost +1-3 ms at 5120x1440 on the
M1 Max with two storms in view (the ROADMAP's 0.065 ms and the ledger's 95 ms were both misreadings; the old billboard
measured below noise). View S2 moved to t 13200, yaw 167: a mature storm 36 km off with a second 97 km behind it (at
t 600 its storm was a young tower).

**Fifth pass (2026-12-04): shelf anvil and hard turrets.** The anvil read as a contrail off the tower top. Now it is a
broad shelf: thick near the tower (2.5-4 km, a top of 10-12 km), thinning only far downwind, and across the wind its
near rim stands closer and higher, so from 30-60 km it shows a lit upper rim over a dark flat underside, ground-lit
with no sun, the air under it losing its in-scatter. The towers' cauliflower is a union of spheres on jittered 2 km
and 0.7 km grids weighted to the silhouette, each sphere at its own hashed depth (so the creases between domes curve),
with sphere normals, a crease darkening and one extra lookup toward the sun for cast shadows in the gaps; the free
specks are gone. After sunset the Earth's shadow line climbs the towers, so the low flanking line goes dark at -2 deg
while the anvil rim and upper tower stay orange. A young storm (stage < 0.5) keeps round heads with no anvil. Cost at
5120x1440 on the M1 Max, S2 with both storms in view, 40-frame medians: off 46.3 / 46.3 / 43.7 ms, on 50.1 / 49.7 /
49.8 ms, so +3.4 to +6.1 ms (about +4; up from +1-3 before this pass).

**Sixth pass (2026-12-04): the anvil's form, one mass, cost.** The fifth pass's anvil read as a translucent gray box:
a flat slab, a vertical cut over the tower, a hatched see-through underside. Now the anvil is a slab with rounded
ends (corner radius half its thickness), and over the updraft it grows out of the tower's top: the tower's domes
continue into its upwind end, so that end is a billowing mass under the overshooting dome. It is opaque except a
soft fade in fibers stretched along the wind at the far tip. The line between its lit face and its underside is soft
km-scale lumps; the underside is ground-lit and graded, darkest under the thick shelf by the tower and lighter where
the sheet thins, and the air under it loses its in-scatter over a longer stretch (the near rim's distance plus 15 km).
The circular step in the underside was the 39 km switch between the aerial table and the formula beyond it, which
did not agree; the shaded stretch is now the table's part plus the part beyond. Seen along the wind (|cph| > 0.6-0.85)
height picks the downwind distance, and there the fan's sides bow out and its far end rounds off, so from upwind it is
a rounded fan, not a trapezoid. Domes: a soft maximum (log-sum-exp) of caps whose shape blends from a smooth bump
(no rim, so overlapping caps draw no circles) inside the towers to a sphere at the silhouette, the sunlit flank and
the anvil's root, with the crease softness k from a third of the cell to 3%; the tower reads as one billowing mass
inside with hard turrets at its edges. The 5 km noise's gradient as a normal (2.5x) made the leopard dapples; it is
0.5x now. Cost: the tower test was |uu| < 5.5 R, wider than the whole frame at 36 km, so every sky pixel below the
cut ran the bubbles and shading; storms.js now passes the towers' reach across (the lobes' furthest edge plus 2.5 km),
the expensive part runs only near the anvil's slab or the towers, the domes look up 2x2 cells (radii up to 0.65 cell,
exact), and the second storm's copy of the shader (two inlined bodies cost 2 ms more than one, though the far storm
is small on screen) became a loop over both storms with their uniforms in two arrays. At 5120x1440 on the M1 Max, S2,
12 alternating off/on pairs of 60-frame medians: off 47.0 ms, on 49.1 ms, median difference +2.1 ms (was about +3.5
measured the same way). The storms-off baseline is bimodal (44 or 47 ms) run to run, so single pairs read +0.3 to
+5.3.

1. **What**: one or two cumulonimbus 30-190 km off: a broad tower to 11-13 km, a flanking line of smaller towers
   upwind, a thin flat anvil streaming downwind, an overshooting dome, a rain curtain under the downwind side
   (lane 1). Storm cells live ~90 min (supercells 2-4 h), drift toward the east-northeast (lane 1, UNVERIFIED).
2. **How**: a field of storm cells on a 70 km grid with lifecycles (a pure function of time); the CPU passes the two
   nearest to the half-resolution cloud pass, which marches an analytic density inside each storm's bounding
   cylinder, behind the low cumulus slab (lane 2). Two stages: a coarse search for the cloud's skin, then a fine
   march from there (long jittered steps sparkled).
3. **Light**: the sun's transmittance at ~9 km (the anvil stays lit after the ground goes dark), a low extinction
   toward the sun (light scatters deep into a storm), sky light by height, aerial perspective to 40 km plus a
   gentle fade beyond (lane 2).
4. **Lightning** (lane 3): a hashed flash schedule per storm (0.2 s bins), 3-4 return strokes ~50-90 ms apart with
   fast decay, glowing inside the cloud at a hashed point (in-cloud flashes dominate at 50 N).
5. **Status: EXPERIMENTAL, off by default** (`storms` 0). 2026-12-04, seventh to tenth passes: a baked volume
   impostor (above) with mammatus, a graded underside, lightning lit through the volume, rain and scud as volumes,
   occluded billows in shadow, the light taps read from a shared extinction volume; steady cost below noise at
   5120x1440, a whole bake 84-99 ms per storm on jumps, a refresh resumable per ray on drifts (median 0.23-0.26 ms a
   frame, p99 0.93-1.0, max 1.16-1.24, over 1025 frames). Still open: by day the mammatus are only faint lumps; the
   refresh takes 17 s at 60 fps, one storm at a time; rain at 36 km is a blue-gray curtain; a translucent overhead tip
   with a bright rim from downwind; a flash lights everything one color; faint broad streaks on the underside at dusk. Not measured on the 5070 Ti. Sixth pass and before (billboard, superseded): Earlier notes: By day from the side it reads as a storm; from downwind
   it reads as a mushroom, and at sunset as a flat salmon panel with hard edges. Needed before it is on by default:
   real shape variety (several turrets, not one cylinder), a much finer march near the skin (or an impostor rendered
   once and reused, since a storm barely changes in seconds), proper sunset lighting of the anvil vs a dark base,
   and lightning checked on screen (not yet looked at). Second pass (same day): the towers are now a smooth union of
   12 CPU-placed bubbles with a noise-displaced surface (real cauliflower billows); still to do: flanking towers need
   bases (stack bubbles down to the cloud base), and the fine noise still sparkles at the march's step length.

## Open questions

- Storm motion and base/top heights for southern Saskatchewan (lane 1: an image-only PDF to OCR).
- Whether to render storms as a cached impostor (lane 2).
