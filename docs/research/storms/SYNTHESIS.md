# Distant thunderstorms, synthesis

Sources: `01-prairie-storms.md` (what July storms look like from afar), `02-rendering-storms.md` (rendering),
`03-lightning.md` (lightning). Written 2026-12-02. The lead review at the top wins.

Caveat: storm geometry beyond the climatology (lightning days, cell lifetimes, flash timing: OPENED) is UNVERIFIED;
the rendering lane opened no slide decks.

## Lead review (the decisions)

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
5120x1440 on the M1 Max, S2 with three storms in view, 40-frame medians: off 46.3 / 46.3 / 43.7 ms, on 50.1 / 49.7 /
49.8 ms, so +3.4 to +6.1 ms (about +4; up from +1-3 before this pass).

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
5. **Status: EXPERIMENTAL, off by default** (`storms` 0). 2026-12-04: shape variety, flanking bases, sunset light
   and cost are done (fourth and fifth passes above; ledger verdict weak, was bad); still open: the anvil underside is a
   uniform gray slab with a hashed, see-through far edge; the end-on upwind anvil is a geometric trapezoid; the tower
   interior is still soft; faint rain at 36 km; no mammatus; lightning not re-checked; the cost grew to about +4 ms. Earlier notes: By day from the side it reads as a storm; from downwind
   it reads as a mushroom, and at sunset as a flat salmon panel with hard edges. Needed before it is on by default:
   real shape variety (several turrets, not one cylinder), a much finer march near the skin (or an impostor rendered
   once and reused, since a storm barely changes in seconds), proper sunset lighting of the anvil vs a dark base,
   and lightning checked on screen (not yet looked at). Second pass (same day): the towers are now a smooth union of
   12 CPU-placed bubbles with a noise-displaced surface (real cauliflower billows); still to do: flanking towers need
   bases (stack bubbles down to the cloud base), and the fine noise still sparkles at the march's step length.

## Open questions

- Storm motion and base/top heights for southern Saskatchewan (lane 1: an image-only PDF to OCR).
- Whether to render storms as a cached impostor (lane 2).
