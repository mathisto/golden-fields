# Farm machinery at work, synthesis

Sources: `01-field-operations.md` (what is in the fields in mid-July), `02-machines.md` (shapes and sizes),
`03-coverage-paths.md` (closed-form coverage schedules). Written 2026-12-02. The lead review at the top wins.

Caveat: sourcing is thin. The Saskatchewan crop reports (haying progress) and the Air Tractor dimensions are OPENED;
sprayer and baler sizes are SNIPPET; speeds, flight heights, turn times and how many machines a driver sees are
UNVERIFIED. Every number below is a tuning value until someone opens the spec sheets the lanes list.

## Lead review (the decisions)

1. **What works in July** (lane 1): fungicide on canola at 20-50% bloom (ground sprayers, and fixed-wing aerial
   applicators, which dominate Western Canadian aerial spraying) and first-cut haying (about 10-40% of hay baled by
   mid-July, 20-29% lying in swath; OPENED crop reports). No combines in July, no canola swathing (August).
2. **A field, not agents** (lane 3): a field's hash says whether a machine works it; where the machine is at t is a
   closed-form schedule (straight passes on the field's own lines, semicircle U-turns of radius w/2 on the headland,
   a periodic cycle with idle time so machines come and go). The same function can later drive field state.
3. **Sprayer** (built first): a self-propelled high-clearance sprayer with a 120 ft (36.6 m) boom drives the canola
   tramlines the canopy already shows (`landcover.trackDist`: same spacing and per-field phase), ~20 km/h, about an
   hour a quarter (lane 1 arithmetic). Wheelbase 4.47 m, 3.05 m track, 1.5 m clearance, ~1000 gal tank (lane 2,
   SNIPPET). Generic paint (red, green, yellow, white), no livery. About one canola field in eight has a sprayer,
   working 45% of the time (AUTO).
4. **Aerial applicator**: an Air Tractor-class plane (15.9-18.1 m span, 10.2-11 m long; OPENED) flying passes
   ~4 m over the canopy at ~55 m/s with a ~20 m swath, pulling up to ~60 m for a procedure turn at each end
   (UNVERIFIED); yellow or white. Rare: a plane in about one 8 km cell in four, at work a third of the time (AUTO).
5. **Baler**: a tractor and round baler following the windrows of a field in the windrow state at ~10 km/h, dropping
   a bale every 90-150 m behind it; the bales of the lines it has passed appear as it goes (the same per-line hash
   as the static bales), and the near windrow ribbons end where it has been. The far shell keeps its stripes (AUTO:
   invisible at that distance).
6. **Drawing** (lane 2): one instanced box family shaped in the vertex shader (a rounded drum for tanks and bales)
   plus instanced wheels whose spin is distance traveled over radius; thin parts (booms) clamped to a pixel.
7. **Deferred**: windrowers cutting standing hay (needs a per-field cut line in the shell), rakes, bale haulers,
   dust plumes, visible spray, gulls following the machines (lane 1 of the birds), and a day clock that gates work
   to mornings and evenings (we have no clock; the sun angle is a parameter).

8. **Wheel tracks** (lane 4, `04-wheel-tracks.md`): darkness d = crop_k x sqrt(GP / 300 kPa), crop_k 0.85 canola,
   0.30 hay, 0.20 pasture (AUTO on lane 4's sqrt rule). Canola: the static sprayer lines (`landcover.sprayLinesCpu`,
   one or two headland loops, U-turn arcs) read as a ~0.3 m crease where the plants are culled, not a soil band.
   Hay: `landcover.hayTracks` draws the windrower pair (3.0 m tread) behind the cut line and the tractor-baler pair
   (2.0 m) behind the baler, on the same passes and W/2 turn arcs the machines drive, pressed into the stubble.
   The sprayer drives its inner headland loop first, then a quarter turn of radius BOOM/2 onto pass 0; the canola
   beside a track leans in over it (to 0.2 m), so the strip reads as a crease.
9. **Sloughs** (AUTO): a machine never enters the contour DRY = 6 m outside a basin. Each field's whole path is
   walked once (cached; 2 m steps near a basin, skipping ahead by the distance to its circle elsewhere) for the
   stretches inside a contour; each is driven on the contour the shorter way, progress warped evenly over 1.5x the
   stretch + 10 m each side. A pass ending at a slough turns there along the ring, as farmers do; a path starting or
   ending inside waits at the contour. Measured over 7 sites x 8000 s: 0 of 113,844 machine samples in water,
   0 jumps, peak speed 1.21x (sprayer), 1.18x (windrower), 1.03x (baler); 0.04 ms a call warm, at most 10 ms once
   per field on first sight.

## Adopted and rejected

- Adopted: boustrophedon passes with semicircle turns, an idle share in each cycle (lane 3); tramline-locked
  sprayer passes (our own tracks); generic colors (lane 2).
- Rejected: bulb and fishtail turns (too slow to read at our distances, lane 3); simulated fleets.

## Open questions

- Sprayer cab height and overall height; aerial application height and speed (lane 2 lists the PDFs to open).
- The share of canola fungicide applied by air versus ground (lane 1).
