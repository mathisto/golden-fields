// Shared palette (docs/STYLE.md). First values are the measured photo colors from reference/README.md (sRGB hex).
// Photo exposure was set by the sky, so these read darker than the eye saw them; tune by ratio and hue.
export const palette = {
  canolaGold: 0xb7a014, // distant band flowers, hue ~52, sat ~0.9
  canolaGap: 0x4c4701, // dark olive between flower clusters
  ditchGreen: 0x454c0f,
  pasture: 0x858844,
  // July crops other than canola (landcover.js). UNVERIFIED guesses from crop descriptions (research landcover lane 1);
  // tune against photos of those fields when we have some
  cropWheat: 0x667c34, // spring wheat, barley, oats: green, heading
  cropDurum: 0x6f8048, // durum: a bluer, paler green
  cropLentils: 0x8a8e44, // low, pale yellow-green
  cropPeas: 0x4f7f2a, // bright green, flowering
  cropFlax: 0x5f7448, // gray-green (blue flowers close by midday)
  flaxBloom: 0x7d8fc4, // flax petals, pale blue-violet (lane 2: Wikipedia, eSask); UNVERIFIED as a measured color
  cropPasture: 0x8a8650, // tan-green hay and pasture
  // hay (docs/research/legumes/SYNTHESIS.md, lane 2): UNVERIFIED, no measured colors in any source; tune against photos
  nativeGrass: 0x8c8a58, // mixed-grass prairie on the dry valley walls in July: tan-green (lane 2, UNVERIFIED color)
  hayStanding: 0x5d7a35, // alfalfa and tame hay at bud: a deep, slightly blue green
  hayStubble: 0x9a985c, // cut field: pale stubble with green regrowth
  hayWindrow: 0x7f7546, // cut hay drying in the windrow: olive tan
  hayBale: 0xb09a68, // dry round bale: tan gold, grays with weather
  baleNet: 0xdedbd0, // net wrap
  aspen: 0x0e140d,
  cloudBase: 0x5d7a8d,
  asphalt: 0x737370,
  // plant parts: placeholders, not measured (photos show stalks only blurred and in shadow)
  stalkGreen: 0x4d6b22,
  podGreen: 0x5c7a2a,
  budGreen: 0x9fa232,
  gravel: 0xa38f76, // photo 1 shoulder, motion-blurred median (2026-12-02)
  lineWhite: 0xd9d9d2, // not measured
  lineYellow: 0xc9a227, // not measured; Canadian centerline color UNVERIFIED
  turbine: 0xc8c9c8, // RAL 7035 light gray, the common nacelle/tower/blade spec (turbines research 2: Y 57.8, neutral)
  // aspen (July): leaf top dark green, underside paler (NRCan); bark pale greenish white (NRCan). Placeholders, tuned
  // against the measured bluff values in reference/README.md (bluff ~0.10 of sky luminance at photo exposure)
  aspenLeaf: 0x3d5a24,
  aspenLeafUnder: 0x8a9a62,
  aspenBark: 0xc9c9b4,
  skyHorizon: 0xc4ced6, // placeholder, not measured
  skyZenith: 0x6d8fb4, // placeholder, not measured
};
