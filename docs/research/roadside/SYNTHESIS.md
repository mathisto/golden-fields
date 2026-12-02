# Fences and roadside furniture, synthesis

Sources: `01-highway-furniture.md` (Highway 1's roadside), `02-fences.md` (prairie fences), `03-rendering-thin.md`
(wires, posts, retroreflectors, stroke text). Written 2026-12-02. The lead review at the top wins.

Caveat: Saskatchewan's highway sign and design manuals were unreadable to the lanes (certificate errors, 404s), so
most roadside numbers are borrowed (US MUTCD, Alberta) and UNVERIFIED; the fence spec is better (Saskatchewan's
fencing-costs page OPENED, BC rangeland spec OPENED). Matt's road-trip photos show green ditches, a gravel shoulder
and the white edge line, and no fence or delineator worth noting, so the hero views stay as they are.

## Lead review (the decisions)

1. **Fences go where the cattle are** (lane 2): around pasture and most hay fields, not cropland (UNVERIFIED but
   consistent with every source), and not along the highway in front of crops (a fence near the right-of-way is a
   private, permitted thing on pasture frontage, SNIPPET). So the golden canola views keep their open ditch.
2. **Two kinds** (lane 2, OPENED): barbed wire, 4 strands at 107 / 79 / 61 / 42 cm on weathered wood line posts
   5 m apart (~1.2 m tall, 9 cm), with a heavier brace post every ~400 m and at corners; and electric high-tensile,
   the most common pasture fence in Saskatchewan, 2 strands on thinner posts 9.75 m apart. AUTO: 60% barbed, 40%
   electric, per field.
3. **Drawing** (lane 3): posts instanced from CPU records (no ground function in the shader: the power-line lesson),
   rebuilt as the camera moves; wires as ribbons clamped to ~1 px with their opacity cut to their true coverage
   (a 3 mm wire is sub-pixel beyond ~8 m), drawn to ~250 m; posts to ~700 m.
4. **Grid-road crossings of Highway 1** (lane 1): on each side road a stop sign (a red octagon with a white border
   and "STOP" in our own stroke font: no font files, no copied glyphs) and three crossroad delineators beside it
   (SGI handbook, OPENED: three delineators by the stop sign; their color UNVERIFIED; AUTO: white posts with amber reflectors). Retroreflection at night from our own headlights is deferred.
5. **Deferred**: continuous delineators along Highway 1 (no Saskatchewan evidence), guide and distance signs with
   place names (legibility needs ~8 px cap height, ~50 m: only near the camera, and the text would be invented),
   guardrails at structures, cattle guards, gates.

## Adopted and rejected

- Adopted: coverage-clamped wires, CPU post records, stroke-segment text with fwidth prefiltering (lane 3); fence
  geometry and spacing (lane 2); stop sign and crossroad delineators at side roads (lane 1).
- Rejected: Hershey font data (we draw our own four letters), a highway right-of-way fence (no evidence, and it
  would change the hero composition), cable median barrier (no evidence on Highway 1).

## Open questions

- Whether Highway 1 has tangent delineators and what color (a Street View check).
- The share of section sides fenced in a township (a satellite count).
