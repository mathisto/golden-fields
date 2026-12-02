# The rail line, its trains and the grain elevators, synthesis

Sources: `01-track.md` (the CP main line and its roadbed), `02-trains.md` (trains and rolling stock), `03-elevators.md`
(elevators and the towns around them), `04-rendering.md` (how to draw rails, ties and a 2.6 km train). Written
2026-12-02. The lead review at the top wins.

## Lead review (the decisions)

1. **The line** runs north-south 650 m west of Highway 1 (lane 1: 0.4-2 km, UNVERIFIED), behind every golden view.
   It is single track with CTC and long passing sidings (lane 1, OPENED); we draw it as **two tracks 4.3 m apart**
   (AUTO) so trains in both directions can pass anywhere without a meet schedule; a siding is exactly that look.
2. **Grade line**: the track rides 1 m above the natural prairie at its centerline (the hill field without the
   valley), so it is never in a cut and follows the land loosely (lane 1 prefers <= 0.5%; ours reaches ~2% on the
   steeper swells, accepted). Where the valley drops away under that line, the track stays up: a **steel trestle**
   carries it across (towers every 30 m from the valley floor to a plate-girder deck), as the prairie viaducts do.
3. **Roadbed and track** (lane 1: TxDOT and AREMA practice): ballast prism ~5 m wide per track at the top, 2:1
   slopes down to the ground; timber ties 2.6 m long at 0.5 m; 136 RE rail (0.19 m tall) at 1.435 m gauge. The
   right-of-way (+-15 m) is native grass in land cover, so no crop grows on the line.
4. **Drawing** (lane 4): one vertex-built ribbon per 8 m segment carries the ballast, the deck where the trestle
   holds it, and the ties as a band-limited stripe pattern; rails are thin opaque ribbons whose width is clamped to
   ~1.2 px and whose color fades toward the ballast by their true coverage (no transparency, no shimmer).
5. **Trains** (lane 2): a traffic field like the cars: train j on a track has its head at z0 + v t - j P (one track
   northbound, one southbound), cars at fixed offsets behind it; no simulation. A grain unit train is 2 head
   locomotives, ~70 covered hoppers, a mid-train remote, ~70 more hoppers (~2.6 km, OPENED); some trains carry gray
   potash hoppers instead. 89 km/h (55 mph limit, SNIPPET). Real traffic is ~23 trains a day (SNIPPET); we run one
   every 20 minutes per direction (AUTO, for the view) so one is often in sight.
6. **Rolling stock from code**: locomotives 22.3 x 3.0 x 4.7 m (OPENED), red with a white band on the hood and a
   dark cab glass band (colors only, no logos); hoppers 18 x 3.2 x 4.6 m with a rounded roof and sloped ends, in
   brown, orange, red, silver, blue and gray, weathered (lane 2: the old government cars; colors only). Headlights
   at dusk as the cars' lamp glows.
7. **Elevators and towns** (lane 3): a town every 14 km along the line (12-16 km, OPENED), with 1-4 wooden
   elevators beside the siding: a 9 x 9 m crib ~22 m to the eave, gable roof, cupola, an annex and a driveway
   (sizes partly derived, UNVERIFIED), painted old CPR red, white, silver or orange and weathered; a handful of
   houses on a grid behind. Built from the farmyard kit. The nearest town sits 2.6 km south of the origin.
8. **Deferred**: real sidings and meets, intermodal and tank trains, the town's main street and church, wheels and
   trucks in detail.
9. **Level crossings** (built 2026-12-02, `src/crossings.js`): at each E-W grid road on the open prairie, the road
   climbs 14 m to the grade line on grassed 2:1 fill, rubber panels and flangeways between the rails; a crossbuck and
   "2" plate on each approach, or (60%, UNVERIFIED) a mast with two 300 mm red lights each way alternating at 55 per
   minute and a bell, half of those with 6 m striped gates. Warning 25 s before the nose (TC: at least 20 s), gates
   down 4 s later over 10 s, up 8 s after the tail clears. No crossing on a valley wall or the trestle.

## Adopted and rejected

- Adopted: the traffic-field schedule and per-car records (lane 4, our cars), coverage-clamped rails, ties as a
  filtered pattern, the trestle as a consequence of a grade line that ignores the valley.
- Rejected: 3D ballast stones and instanced ties at every distance (lane 4: cost), simulating meets on a single
  track (cost in logic for a view nobody can check).

## Open questions

- The real highway-to-rail offset near the hero stretch (an OpenStreetMap measurement, lane 1).
- Measured elevator footprints and colors (Val Marie, Inglis; lane 3).
