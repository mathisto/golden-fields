// Shared palette (docs/STYLE.md), sRGB hex; color() linearizes, and shade() lights it at ~0.9-1.1x by day, so each
// entry is a visible albedo. Canola, pasture and lawn are the photo-matched ones; the rest were set against measured
// reflectances (docs/research/prior-art/02-albedo-and-shader-libraries.md, 2026-12-04).
export const palette = {
  canolaGold: 0xb7a014, // distant band flowers, hue ~52, sat ~0.9
  canolaGap: 0x4c4719, // dark olive between flower clusters
  ditchGreen: 0x505930, // measured grass Y 0.13 with a real blue channel (B/G ~0.3); was half that and pure yellow
  pasture: 0x858844,
  // July crops other than canola (landcover.js). UNVERIFIED guesses from crop descriptions (research landcover lane 1);
  // tune against photos of those fields when we have some. Luminance scaled to measured green canopy (Y 0.13-0.19,
  // prior-art 02); the hues are still the guesses
  cropWheat: 0x56692b, // spring wheat, barley, oats: green, heading
  cropDurum: 0x5c6a3b, // durum: a bluer, paler green
  cropWheatRipe: 0x9a8046, // winter wheat at harvest ripeness: golden straw, heads bowed (Y ~0.24, ESTIMATE)
  cropStubble: 0xa69c76, // combined cereal: pale straw stubble ~20 cm, chaff spread over it (ESTIMATE)
  cropLentils: 0x797d3b, // low, pale yellow-green
  cropPeas: 0x487426, // bright green, flowering
  cropFlax: 0x586b42, // gray-green (blue flowers close by midday)
  flaxBloom: 0x7d8fc4, // flax petals, pale blue-violet (lane 2: Wikipedia, eSask); UNVERIFIED as a measured color
  cropPasture: 0x8a8650, // tan-green hay and pasture
  // hay (docs/research/legumes/SYNTHESIS.md, lane 2): UNVERIFIED, no measured colors in any source; tune against photos
  nativeGrass: 0x8c8a58, // mixed-grass prairie on the dry valley walls in July: tan-green (lane 2, UNVERIFIED color)
  hayStanding: 0x536d2f, // alfalfa and tame hay at bud: a deep, slightly blue green
  hayStubble: 0x9a985c, // cut field: pale stubble with green regrowth
  hayWindrow: 0x7f7546, // cut hay drying in the windrow: olive tan
  hayBale: 0xb09a68, // dry round bale: tan gold, grays with weather
  baleNet: 0xdedbd0, // net wrap
  asphalt: 0x69655d, // aged asphalt (0.14, 0.13, 0.11): Toronto roads median, LBNL aged AC
  // plant parts: placeholders, not measured (photos show stalks only blurred and in shadow)
  stalkGreen: 0x4d6b22,
  podGreen: 0x5c7a2a,
  budGreen: 0x9fa232,
  gravel: 0x847c6a, // crushed rock (0.23, 0.20, 0.145): Raleigh rocks, chip seal 0.20 (the photo median was lit radiance)
  lineWhite: 0xd9d9d2, // not measured
  lineYellow: 0xc9a227, // not measured; Canadian centerline color UNVERIFIED
  turbine: 0xc8c9c8, // RAL 7035 light gray, the common nacelle/tower/blade spec (turbines research 2: Y 57.8, neutral)
  // aspen (July): leaf top dark green, underside paler (NRCan); bark pale greenish white (NRCan). Placeholders, tuned
  // against the measured bluff values in reference/README.md (bluff ~0.10 of sky luminance at photo exposure)
  aspenLeaf: 0x3d5a24,
  aspenLeafUnder: 0x8a9a62,
  aspenBark: 0xc9c9b4,
  // greens and straws the near and far plant systems share (canopy, forage, fartufts, world's lawn); the straw itself is STRAW_AXIS[0] (landcover.js)
  lawn: 0x56682f, // a farmyard's mown lawn
  woodsFloor: 0x55702f, // the aspen woods' floor: understory in shade (canopy's shell, forage's mat)
  understoryLeaf: 0x4c6e2a, // snowberry and rose leaves (UNVERIFIED)
  cerealHead: 0xc8bd80, // bleached heads and tips of a seeded crop or grass (UNVERIFIED)
};
