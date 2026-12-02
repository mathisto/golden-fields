# Wet lows: synthesis (2026-12-02)

Three lanes: `01-seasonal-wetlands.md` (what July potholes look like), `02-swales-and-waterways.md` (the green strips
through the crop), `03-rendering-integration.md` (stateless fields, code pointers). Driving reference: Matt's five
prairie photos (`docs/inspiration/README.md`, 2026-12-02): "a few dark green wet depressions inside the yellow",
"a green drainage swale cutting through the canola", sloughs "some holding water".

## Lead review (wins over the drafts)

- **The gap is real.** Every slough we draw holds open water with a cattail rim. In July most basins by count are dry
  or drying (lane 1 estimate ~75%; class III seasonal basins are "typically dry by midsummer", VERIFIED). The ones we
  place are the larger visible ones (R 15-55 m), which hold water more often, so we do not copy 75%.
- **Decision (AUTO): three slough states, chosen per slough from one more hash plus the moisture already sampled.**
  0 open water (as now), 1 wet meadow (no water: a lush green sedge island, darker at the center, a short sedge rim),
  2 dry basin (cracked pale mud at the center, a straw foxtail-barley ring, a white salt rim on about a third of them).
  Shares `sloughOpen` 0.45, `sloughMeadow` 0.35, dry the rest; wetter cells lean toward water.
- **Keep-outs unchanged for now.** Crops stay out of every basin (the disk mesh paints it). Cropped-through basins
  (25-30% of dry ones, VERIFIED share of tilled wetlands) are a later step; they need a per-pixel state in `sdFn`.
- **Wildlife follows the water:** ducks and coots only on open sloughs; cattle drink only there.
- **Swales second, measured.** One octave of warped ridged noise (lane 3), color-only in the crop shell plus a canola
  keep-out, ~1 per square mile, 10-20 m wide (VERIFIED construction minimums: 3 m bottom, 1:4 sides). Only if the frame
  cost stays under ~0.2 ms; gated off by a share of 0.
- **Rejected:** a full erosion filter (it shapes terrain; a swale is a vegetation strip), Worley channel networks
  (reads as a ditch grid, 9 lookups).

## Numbers used (all sRGB estimates from lane 1, UNVERIFIED as measured colors)

| Thing | Value |
| --- | --- |
| Wet meadow green / sedge center | #4F7A3A / #3B5A32 |
| Cracked mud / salt crust | #A89F8A / #E8E4D8 |
| Foxtail-barley ring | straw-gold, the outer ~35% of a dry basin |
| Salt rim | 30% of dry basins, a pale band between mud and ring |

## Built

- **Step 1 (2026-12-02): slough states.** `sloughCellCpu` and the GPU `cellFn` pick 0 open / 1 wet meadow / 2 dry from
  one more hash, the cell moisture, and size (bigger basins hold water more often: -0.25 per 40 m of radius). Around the
  hero area 22 open, 15 meadow, 11 dry of 48. The disk mesh draws a meadow as a sedge rim and a green island, a dry
  basin as a foxtail ring around damp-to-dry mud with cracks and weed patches, a pale salt band on 30% of dry ones.
  `sloughSD(u, xz, { openOnly })` gives cattails the open ones only; ducks, coots and drinking cattle follow open water.
  Params `sloughOpen`, `sloughMeadow`. Goldens: W1 now aims at an open slough (its old one is a dry basin, kept as W2);
  W3 a wet meadow.
- **Step 2 (2026-12-02): grassed swales.** `src/swale.js`: the zero set of one warped gradient-noise octave (~520 m),
  distance |n|/|grad n| by finite differences, a regional mask (`swaleShare` 0.35: about 1% of the land, ~0.7 km of
  swale per km2) tapering the ends, half-width `swaleWidth` 7 m breathing +-30%. The crop shell paints a green strip
  with a frayed edge (evaluated per vertex as a signed distance and interpolated: per pixel it cost ~0.4 ms in a swale
  region), keeps its shell over the strip inside the canola hole, and canola plants keep out with a ragged edge. Cost:
  M1 (in a swale region) 7.93 -> 8.26 ms, other views within noise. Reads like the reference from the air; from eye
  height the canola hides it until you are close.
- Swale grass near the camera: rank tufts with seed heads from the forage grid.
- **Step 3 (2026-12-02): cropped-through lows.** A fourth slough state (`sloughCropped` 0.12; meadow 0.35 -> 0.3): no
  slough mesh, crops do not keep out; the crop shell paints the basin late green (canola: few flowers), greener toward
  the middle, from a per-vertex single-cell lookup (`sloughCellSD`). From the air they are the photo's "dark green wet
  depressions inside the yellow"; near the camera the canola plants stand as usual (thinning them cost a second slough
  lookup per plant). View W4; W2 moved to the nearest dry basin.
- Cost: M1 7.93 -> ~8.4 ms over the three steps (more canola where basins became cropped, swales); clouds are 1.4 ms of
  M1 and the next place to look for a saving.
