# Land cover: the July patchwork along Highway 1, synthesis

Sources: `01-crop-mosaic.md` (crop shares, survey grid, sloughs, July look), `02-farmyards-lines.md` (farmyards, bins,
shelterbelts, power lines, grid roads), `03-rendering-patchwork.md` (rendering recipe). Written 2026-12-02. The lead
review at the top wins.

## Lead review (the decisions)

1. **A landcover field function** `cropAt(x, z)`, CPU and GPU twins, pure in (seed, position): quarter sections of
   805 m on a north-south grid (Dominion Land Survey, lane 1 OPENED); each quarter is whole (60%) or split in halves
   north-south (20%) or east-west (20%) (field sizes UNVERIFIED); a crop per field by a weighted hash.
2. **Crop weights for v1** blend the Regina plains and the east (lane 1, crop-insurance districts, one year): canola
   0.34, spring wheat, barley and oats 0.24, durum 0.14, lentils 0.10, peas 0.06, flax 0.04, pasture and hay 0.08.
   Summerfallow is nearly gone (lane 1 OPENED), so none. A `cropMix` slider goes from all canola (0) to this mix (1).
3. **The golden views stay canola**: the quarters east of the highway around the origin are forced canola, because
   the photos and the pixel metric are canola views (AUTO).
4. **Rendering v1** (lane 3 recipe, steps 1-3): canola keeps its plants and shell. Other crops are shell-only for now,
   with the shell at the crop's height, a per-field tint, band-limited tramlines (about 24 m, faded by the pixel
   footprint, Quilez's filtering) and a darker weedy band along every field edge. The shell reaches in to the camera in
   non-canola fields, so they have no near hole. New plant kinds (cereal, low legume) are the next step.
5. **Canola plants and tiles** skip non-canola fields (CPU tile skip when a whole tile lies in another crop; the compute
   pass masks per plant). That also saves pixel cost wherever another crop stands.
6. **Deferred:** grid roads (every mile north-south, every 2 miles east-west, 20.1 m allowances), sloughs (about 25 per
   km2 in Saskatchewan's inventory, mean 0.4 ha; lane 1), farmyards with bins and shelterbelts (lane 2 PFRA rules),
   cereal and legume plant kinds, crop colors calibrated against photos (all hex values UNVERIFIED).

## Adopted and rejected

- Adopted: survey-grid quarters, hashed subdivision modes, Horizon-style deterministic placement from a density
  function, band-limited stripes with derivatives instead of mipmaps.
- Rejected for now: a compute-built landcover texture (the function is cheap and needs no window logic), a rotation
  rule that forbids equal neighbors (real neighbors often share a crop), summerfallow.

## Open

- Field-size distribution (a public Prairie field-boundary dataset exists, not downloaded).
- Crop colors and heights in July: measured from photos when Matt has some of non-canola fields.
- Which way Highway 1 runs: the real road runs east-west; our world's road runs north-south (z). The survey grid is
  aligned either way; the sun direction relative to the road is what changes.
