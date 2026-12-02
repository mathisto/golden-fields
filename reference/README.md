# Reference material

Private reference for tuning generators. **Never published or committed to a public remote:** `drive/` holds Matt's
personal photos. Nothing in here ships in the world.

## `drive/` — Trans-Canada road trip photos (Highway 1, Saskatchewan/Manitoba)

Eight photos shared 2026-12-01. No camera metadata survived (no EXIF dates). One shows the Moose Jaw sign
"Celebrating 100 Years 1903-2003", so the drive was in 2003 or later.

**What they show**

- The "sea of gold" is **canola in full bloom**: yellow flower clusters on top of a green crop. That is the
  "golden tips" memory. One field is **flax in bloom** (pale blue-violet). Both bloom in midsummer, so the drive
  was likely around July (research lane 6 is confirming bloom dates).
- Ditches and verges are green grass with scattered yellow wildflowers; a gravel shoulder and a white edge line
  border the asphalt.
- Dead-flat horizons broken by clumps of trees (aspen bluffs and shelterbelts), power lines, and transmission
  towers. Skies are big and layered: stratocumulus decks and cumulus fields, often overcast with blue gaps.

**Measured colors** (median and percentile sRGB from cropped regions; camera exposure was set by the bright sky,
so foregrounds read darker than the eye saw them; use ratios and hue, not absolute brightness)

| Sample | Color | Notes |
| --- | --- | --- |
| Canola, distant band, flowers | `#b7a014` | hue ~52, saturation ~0.9 |
| Canola, distant band, median | `#a5900f` | 97-98% of pixels are bright yellow |
| Canola, near, flowers | `#605804`-`#877003` | only 0-45% bright yellow: stems and shadow show through |
| Canola, near, gaps | `#2e2d04`-`#4c4701` | dark olive between flower clusters |
| Ditch grass | `#454c0f` | |
| Pasture grass (sunlit) | `#858844` | |
| Aspen bluff | `#0e140d` | nearly black against the sky |
| Overcast cloud base | `#5d7a8d` | |
| Asphalt | `#737370` | |

**How "bright yellow" was counted:** a pixel counts as bright yellow when its HSV hue is between 40 and 65
degrees, saturation is above 0.6, and value is above 0.45 (sRGB, no linearization). Regions were cropped by
fractional boxes per photo. The original script was a throwaway; the harness rebuilt it (2026-12-01) as
`src/metric.js` (`await fields.photos()`), with reconstructed crops, and it reproduces the numbers above: distant
bands 98.2% and 99.6%, near crops 0.0% and 1.4%, mid crops 50-66%. See `docs/HARNESS.md`.

**The rendering lesson:** distance and viewing angle decide the color. At a grazing angle you only see flower
tops, so the field reads as solid gold. Looking down into it, the green stems and the shadows between plants show.
Wind that tilts the canopy changes how much gap shows, so gusts should appear as moving darker and brighter bands.
The plant generator needs a green stalk with a flower cluster on top, and the field shader needs view-angle-dependent
coverage.

**Matt confirmed this from memory (2026-12-01):** the field looked perfectly yellow only from certain angles; when
the wind bent the plants it showed more green stalk, and the gold seemed to ripple and appear before him like a wave.
This is the north-star effect for the first build.

## Trees measured from the photos (2026-12-02, tree research T0)

Medians from cropped regions; same exposure caveat as above (the sky set the exposure, so use ratios and hue).

| Sample | Color | Luminance vs sky beside it | Notes |
| --- | --- | --- | --- |
| Round aspen bluff, photo 4 (whole mass) | `#0d120d` | 0.065 vs 0.62: about 0.10 | nearly black; hue ~120, sat ~0.3 |
| Same bluff, upper crown | `#111810` | 0.084 | crown top lighter than the base |
| Same bluff, lower band | `#0a0e0a` | 0.049 | stems and shade at the foot |
| Distant tree lines, photos 2, 4 (right), 5 | `#1c251c` to `#2e3926` | 0.14 to 0.21 vs 0.62 to 0.70: 0.2 to 0.3 | aerial perspective: farther lines read lighter |

**Bluff shape (photo 4):** height about 0.4 of width. The top edge rises over only about 10 to 20% of the width on
each side (steep, rounded shoulders), then runs nearly flat with small lumps (about 4% of the bluff height). If the
trees are 12 to 15 m tall, that bluff is about 30 to 37 m wide. Bluffs read as walls with a flat lumpy top, not domes.

