# Wetlands and ditches: synthesis and lead review (2026-12-02)

Lanes: `01-waterfowl.md` (species, numbers, behavior; written from recall, nothing VERIFIED: re-check before tuning),
`02-wildflowers.md` (July roadside flowers; the mowing schedule VERIFIED from saskatchewan.ca, densities UNVERIFIED),
`03-integration.md` (where both plug into our code).

## Lead review (this wins over the lanes)

### Waterfowl (built: `src/waterfowl.js`)

- **Who and where.** 45% of sloughs carry birds seen from the road (lane 1: 30-50%). Dabbling ducks, 2-11 per slough,
  in July's brown eclipse plumage (no green heads: lane 1), circulate slowly (0.05-0.25 m/s) 3-12 m inside the
  cattail rim, drifting in and out, and tip up to feed a few seconds in every half minute. Coots (0-8) sit further out
  on open water and dive for 10-30 s at a time (gone from view). On about one occupied slough in six a hen leads a
  line of 4-9 ducklings (lane 1), each where the hen was a few seconds earlier: follow-the-leader in closed form.
- **Drawing.** Its own small template (a ringed body riding low, neck, head and bill, tail), not the flat bird
  template (lane 3: a swimmer drawn with it vanishes edge-on). Rounded normals, a darker back, the coot's white bill.
  Pixel clamp at 1.2 px with coverage as opacity.
- **Flying (birds.js, kind DUCK):** each slough has a route to its nearest neighbor within 1.5 km; every 4-10 min a
  pair or a few take off along it at 17-21 m/s, rising to 9-15 m and settling again, wings beating ~6 Hz (lane 1:
  60-90 km/h, 3-15 m up). One far duck shows on G1's horizon (1 pixel).
- **Not yet:** V-wakes behind swimmers (lane 3: a separate transparent mesh), geese, grebes.
- **Numbers.** 141 birds on 13 sloughs within 1.6 km of G1; CPU 0.25 ms (the slough edge noise, two calls per bird;
  cache per slough if it grows); GPU nothing measurable; G1 byte-identical. View W1.

### Wildflowers (built: `src/ditchflowers.js`)

Built as below: a 0.6 m grid on all four verges, +-150 m along the road, from 3.6 m past the gravel (the mown strip)
to the crop edge; one plant = a stem and two crossed head cards with flowers cut out in the fragment (racemes as
beaded spikes, leaflets as small ovals, the grid coarsening with distance so dots stay >= ~2 px). Sweet clover in
bands (value noise along the road, ~a third of the ditch, yellow or white by stretch), rare alfalfa patches near the
crop edge, scattered gaillardia, coneflower and oxeye. GPU cost not measurable at G1 (6.42 ms on and off). **G1
changes** (~1.5% of its pixels): its ditch lies in a clover band; `roadFlowers` 0 restores it exactly. View F4.

Original plan:

Lane 2's verified fact sets the layout: Saskatchewan mows a 4 m strip beside the shoulder of Highway 1 from June 7 to
July 15, and four-lane ditches full width after that. So in July the flowers start 4-8 m out: sweet clover (yellow
`#E8D44D`, white `#F2F0E2`, 1-1.8 m) in 40-400 m bands on the foreslope and ditch bottom, alfalfa (`#7A5BB5`) in
patches near field approaches, scattered gaillardia, coneflower and oxeye on the backslope. Lane 3: a new material
(`ditchflowers.js`) on a sparse grid, not a branch in the ditch grass (6 M grass vertices would pay for it).

**Cattails (2026-12-02):** the reed belt was a smooth band rising to 1.6 m at the water; from 30-80 m it read as a flat
green plate around the pond and from eye level as a box. `cattails.js` stands blades out of it within 65 m: strap leaves
1-2 cm wide, tallest at the water (to ~2.3 m), sedges finer and greener at the outer edge, and one stem in six in the
inner belt carrying the brown head (15-20 cm, ~2.5 cm thick) with the spent male spike above; stiff in the wind. Near
the camera the band sinks to 40% under them. Sizes from general botany, UNVERIFIED against photos.
