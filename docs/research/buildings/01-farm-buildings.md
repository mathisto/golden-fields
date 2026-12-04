# Buildings research 01: how prairie farm and small-town buildings look

Lane: what Saskatchewan / prairie farmhouses, trim, roofs, sheds, barns and bins look like from 2 m to 2 km, and which cues
our renderer (`src/farmyards.js`) lacks. Read first, not repeated: `landcover/02-farmyards-lines.md` (yard layout, bin
capacity bands), `rail/03-elevators.md`, `polish/2026-12-03-distance.md`.

Status tags: OPENED = we read the page or PDF text and the number is on it. SNIPPET = from a search summary only.
UNVERIFIED = trade knowledge or our inference, no source in hand (treat as a design number, not a fact). OURS = our
arithmetic. Honest coverage note: the web is thin on this. Official sources (heritage branches, manufacturers) give
types, colors and a few numbers; nearly all wall/trim/window dimensions below are UNVERIFIED standard practice. Several
manufacturer PDFs (AGI Westeel, CMHC 1949-52 plan books, Alberta "Farm Home Designs 1989", GAF/CRRC directory) returned
404, 403 or HTML instead of PDF and could not be read.

## 0. Top findings

1. Our house is one shape (12x9 m bungalow-ish, 28 deg gable). The prairie reads as a mix: a steep 1.5-storey or square
   2.5-storey "four-square" on pre-1930 yards, bungalows after, low ranch and trailers later. Silhouette variety is the
   top cue to add, and it costs only parameters on the existing box + gable kit.
2. Our shingle courses are ~6 cm; real exposure is ~13-14 cm (UNVERIFIED, standard), so ours are twice as fine and alias
   at ~100 m instead of ~230 m. Real conventional dark shingle albedo is 0.05-0.10 aged (OPENED, LBNL); ours is ~0.16.
3. Steel colors come in a known prairie palette with measured solar reflectance (OPENED, Robertson ag chart): white
   0.52-0.65, tan 0.46-0.48, red 0.33-0.36, charcoal/green/brown/burgundy 0.28, Galvalume ~0.68. Not many greens, and
   "Melchers green" is a named stock color.
4. Fascia, corner boards and window casings are 9-19 cm features (UNVERIFIED): 16 px at 30 m, 1.6 px at 300 m, so
   they are a close-range shader detail that must fade into a mean tone, and the eave line (shadow + fascia) is the
   300 m cue.
5. From 300 m-2 km a yard is (a) a dark shelterbelt block with (b) a few bright slabs in front of it (white/cream wall
   faces, galvanized bins, one red or white roof). Value contrast against the belt beats hue. Bins subtend 1.6 deg at
   300 m, houses 2.3 deg wide but only 0.6 deg tall (OURS).

## 1. Farmhouses, 1910-1990

### 1.1 What the sources say (types and sequence)

- Manitoba Historic Resources Branch, Brandon-area (Elton-Cornwallis) study, OPENED, read as text from
  https://www.gov.mb.ca/chc/hrb/internal_reports/pdfs/southern_ontraio_farm_buildings_houses.pdf :
  - "the small-scale 1.5 storey house was the most prevalent house-type for the first fifty years of settlement."
  - Pre-1900: rectangular plan, gable roof "of medium slope", wood frame with wood siding (balloon framing before 1890,
    platform after). Two plans: Ontario-Gothic (front on the long side, central door, central gable, symmetrical
    facade) and a side-hall plan.
  - The American Four-Square: a "2.5 storey square block ... large truncated pyramidal roof", three second-floor
    windows lined up above a more elaborate ground floor, larger stained-glass windows in drawing and dining rooms, a
    wood porch with wrought-iron cresting; brick veneer on frame for wealthier farmers; L- or T-plan 2.5-storey
    houses with "overhanging eaves" and a truncated hip roof, brick string courses at storey level.
  - After 1930 (monetary limits, new roof technology, "stylistic preferences that favoured a bungalow form") farm
    houses became more modest. Those foursquare/L/T houses "marked the climax of pre-1930 house construction".
- Saskatchewan Foursquare (Historic Places 5826, OPENED): 2 storeys, square, hip roof with iron cresting and a small
  triangular dormer, symmetrical front (north) facade, irregular elsewhere, offset chimney, later 1-storey additions.
  Motherwell House (id 3342): 2-storey square block, truncated hip roof, bracketed eaves, 2-storey gabled porch, rear
  gable wing with dormer. https://historicplaces.ca/en/rep-reg/place-lieu.aspx?id=5826 and ...?id=3342
- American Foursquare (OPENED): 2.5 storeys, hipped roof, center dormer (1 to 4), large front porch with wide stairs,
  mid-1890s to 1930s. https://en.wikipedia.org/wiki/American_Foursquare
- Kit and catalogue houses (SNIPPET): Eaton's sold 40+ plans, most commonly the 1.5-storey "semi-bungalow", until 1932;
  Canadian Aladdin to 1952 (https://www.grainews.ca/2017/11/22/mail-order-catalogue-houses-the-eakinton). An Eaton's
  Earlsfield has a "double-gambrel" roof, enclosed porch, later Insulbrick (fake-brick roll siding, 1940s-50s)
  (https://www.bigdoer.com/?p=68163). Wartime "Victory houses": a small bungalow or a 1.5-storey; one is listed at 731 sq ft.
- Manufactured homes: "10-foot-wide home" introduced 1956; later units wider and longer; a "decorative skirt" hides
  the chassis; each section has permanent wheels. OPENED (Wikipedia), U.S. context.
  https://en.wikipedia.org/wiki/Manufactured_housing
- Prairie dry-climate note: Saskatchewan farmhouses are mostly wood frame, so siding paint is the visible aging layer.
  UNVERIFIED but not controversial.

### 1.2 Working numbers per type (all dimensions UNVERIFIED unless a source tag is given)

| type | years | footprint (m) | eave wall height | roof | overhang | siding / colors |
|---|---|---|---|---|---|---|
| homestead 1.5-storey, gable end to street | 1900-1940 | 7x9 to 7.3x10 (24x30 ft) | 3.0 m to eave, knee wall ~1.2 m | gable, steep 10:12-12:12 (40-50 deg); dormer(s) | 0.2-0.3 m | painted wood lap, white, cream, pale yellow, gray-green, trim a contrast color; wood or asphalt roof |
| foursquare 2.5-storey | 1905-1930 | 7.3-8.5 square | 6.0-6.5 m to eave | hip or truncated pyramid, 6:12-8:12 (27-34 deg), one center dormer; (OPENED: hip, dormer) | 0.45-0.6 m (OPENED: "overhanging eaves"/bracketed) | lap (4-5 in exposure), or brick veneer for wealthy farms (OPENED); full-width front porch ~2.4 m deep |
| post-war bungalow | 1945-1965 | 7.3x9.8 to 8x12 (24x32 to 26x40 ft) | 2.5 m wall + 0.4-0.9 m foundation above grade | gable or hip, 4:12-5:12 (18-23 deg), asphalt shingle | 0.3-0.45 m | wood lap, stucco, asbestos or Insulbrick (SNIPPET), later aluminum |
| ranch / split-level | 1965-1985 | 8x14 to 9x18; attached garage 6x7 | 2.5 m (split: two levels offset 1.2 m) | low 3.5:12-4.5:12 (16-20 deg) | 0.5-0.6 m | aluminum or vinyl, brick or stone veneer on the front, big picture window |
| single-wide mobile | 1960-1990 | 3.6-4.9 wide x 15-23 long (12/14/16 ft x 50-76 ft) | 2.4 m | very low 1:12-3:12, often metal | 0.2-0.3 m | metal or vinyl siding, white with colored stripe, metal skirting, wood steps |
| double-wide / modular | 1975+ | 7.3-8.5 wide x 15-23 long | 2.5 m | 3:12-4:12 | 0.3-0.45 m | vinyl; skirting; deck |

Our house: 12x9 m, wall 3.2 m, roof rise 2.4 m over a 4.5 m half-span (28 deg, 5.9:12), overhang 0.3 m. That is a
plausible bungalow/ranch footprint (108 m2, 1,160 sq ft) but a tall wall (3.2 vs ~2.5 m plus foundation).

Share by yard (our design, not a survey): ~35% bungalow/ranch, ~25% 1.5-storey, ~10% foursquare, ~10% mobile/modular,
~20% no house or ruin. Prairie yards also commonly keep a second, older house beside the new one. UNVERIFIED.

### 1.3 Siding, color and weathering

- Wood lap (clapboard): bevel boards overlap; vinyl "usually produced in units twice as high as clapboard"; older
  vinyl "fade, crack, and buckle"; aluminum siding came in 4, 6, 8, 10 in panels. OPENED, Wikipedia "Siding".
  https://en.wikipedia.org/wiki/Siding_(construction)
- Lap exposure 4-6 in (100-150 mm); vinyl double-4 / double-5 reads as 2 courses of 100-125 mm. UNVERIFIED standard.
  At 5120 px / 90 deg (57 px/deg) a 0.12 m course is below 2 px past ~230 m (OURS). Past that it is only a mean tone
  plus a faint horizontal luminance stripe.
- Palette, observed in heritage photos and used on real prairie yards (UNVERIFIED): whites, creams and pale yellow;
  gray-green and sage; pale blue; 1970s harvest gold, avocado and turquoise aluminum; brown or green trim; the faded
  teal trim on a Saskatchewan four-square is a documented example (OPENED, https://www.prairiepast.com/blog/explore-3/foursquare-teal-house-606).
- Weathering (UNVERIFIED): wood paint chalks and flakes first on the sun side (south and west), peeling to silver-gray
  boards; vinyl chalks (matte, lighter than new) and fades unevenly on the south wall; Insulbrick is dull red-brown
  or green with a brick-pattern; grime and soil splash a 0.3-0.6 m dark band at the foot. Our grime and run-offs
  already exist (polish doc); what is missing is the south/west fade asymmetry.
### 1.4 Windows, doors, porches, chimneys, antennas

UNVERIFIED unless noted (standard dimensions, not prairie-sourced):

- Door 0.9x2.03 m (3x6'8"). Head height of doors and windows ~2.0-2.1 m on a bungalow; sill ~0.9 m above the floor.
- Windows: double-hung 0.8-0.9 m wide x 1.2-1.5 m high (bedrooms), picture window 1.8-2.4 m x 1.2-1.4 m (living
  room, 1950s-70s), basement windows 0.8x0.4 m at grade. On a 12 m wall expect 2 windows + a picture window + the door,
  not an even 3.2 m grid; our even rhythm reads as a catalog house.
- Older houses: tall narrow double-hung (0.8x1.6 m), symmetrical on the front, irregular on the sides (OPENED:
  symmetrical front, irregular elsewhere).
- Porches and steps: foursquare front porch with shed roof or flat roof on posts, ~2.4 m deep; bungalow: concrete
  stoop or 3-5 wood steps (0.9-1.2 m), later a wood deck (3x4 m) on the back; enclosed porch/mudroom addition at the
  kitchen door (OPENED/SNIPPET: Earlsfield "enclosed porch ... useful in cold winters").
- Chimney: brick or block 0.5-0.6 m square, rising 0.6-0.9 m above the ridge at the gable end (our 0.7 m box:
  fine, but 3.3 m tall from y 0 to 3.3 on a ridge at 5.6 m reads short; check it clears the ridge). Metal flue
  caps on newer houses.
- TV antennas: roof tripod/mast 3-6 m above the ridge (1950s-90s); satellite dishes 0.6-0.9 m on a pole or wall, aimed
  roughly south-southeast. UNVERIFIED.

## 2. Trim, eave and the view from 30 m and 300 m

All numbers UNVERIFIED standard practice:

- Fascia: 1x6 to 2x8 board, 0.14-0.19 m tall, white or brown on most houses, aluminum-capped on 1970s+. Soffit:
  horizontal underside 0.3-0.6 m deep, vented, white or brown. Rake (gable-end) overhang 0.2-0.3 m with a rake board.
- Corner boards 1x4 (0.09 m) vertical at every corner, lap siding butts against them; window and door casing 0.06-0.09
  m, with a sill ~0.04 m deeper and a drip cap on top; trim is usually white or a dark contrast to the siding color.
- Eave shadow: with a 0.4 m overhang and a sun 60 deg up the shadow falls 0.7 m down the wall (OURS), about 22% of a
  3.2 m wall. The shadow plus fascia is the darkest, most legible horizontal line on a house from the road.
- 30 m: fascia ~16 px tall (at 57 px/deg); casings ~10 px. Readable as bands. 100 m: fascia ~5 px. 300 m: 1.6 px,
  so a one-pixel light or dark line at the roof/wall seam. Beyond ~300 m the fascia is only a tint of the top wall
  row. Window glass is a dark rectangle (sky reflection or interior dark) with a light casing frame inside ~150 m.
- Roof edge seen from 300 m: the overhang's underside is a 0.3 m shadowed strip (a darker line), the shingle edge
  a thin lighter-than-wall or darker-than-wall line depending on shingle color, usually darker.

## 3. Roofs

### 3.1 Asphalt shingles

- Measured albedo (OPENED, LBNL Phase 1 final report, Levinson et al. 2016, text extracted from
  https://escholarship.org/uc/item/2t3602nt ): "conventional dark high-slope roofing product (SR 0.05 - 0.10)";
  "conventional gray roofing ... aged SR 0.20" is the cool-roof minimum; bare dark granules S = 0.06; prototype dark
  red, green and brown cool shingles 0.24-0.29, light ones up to 0.62; ENERGY STAR steep-slope minimum initial 0.25.
  CRRC aged values are weathered 3 years in 3 U.S. climates; in the study shingles with very low initial SR tend to
  rise slightly with age (SNIPPET from CRRC/LBNL summaries). So prairie asphalt: charcoal ~0.05-0.08, brown ~0.08-0.12,
  weathered gray ~0.12-0.20. Our roof is 0.18/0.16/0.15 (visible linear), so 2x too bright for a dark shingle.
- Exposure and tabs (UNVERIFIED, standard): Canadian metric 3-tab ~336x1000 mm with 143 mm (5-5/8 in) exposure, tabs
  ~333 mm wide with 10 mm slots; US 5 in. Our shingle courses are ~6 cm, a factor of 2.2-2.4 too fine. Architectural
  (laminated) shingles, the common type since ~1990, show no slots, a shadow-line pattern and a thicker 0.3 m
  random stagger. Ridge cap: 0.3 m-wide tabs folded over, 0.2 m exposure, a darker thin ridge line.
- Colors in use (UNVERIFIED): charcoal/black (most common), gray, brown ("driftwood", "weathered wood"), dark green,
  rare red; pre-1970 wood shakes silver-gray, and 1940s-70s roll roofing in red, green or gray.
- Lifespan 15-18 years (3-tab), 24-30 (architectural) (OPENED, https://en.wikipedia.org/wiki/Asphalt_shingle). Old prairie
  roofs are patchy: curled and missing tabs (dark felt showing), a bleached south slope, black algae streaks only on shaded
  slopes. Moss and lichen are minor in a dry climate (zinc strips every 4-6 ft prevent them, OPENED).
- Pitch: shingles are limited to 2:12 and up (OPENED, Wikipedia). Common 4:12-8:12 (18-34 deg). Our 28 deg is fine
  for a bungalow; 1.5-storey houses should be 40-50 deg.

### 3.2 Steel roofs and walls (sheds, quonsets, newer houses)

- Panel profile: corrugated galvanized sheet has had "nearly all ... the same pitch of 3 inches (76 mm)" (OPENED,
  https://en.wikipedia.org/wiki/Corrugated_galvanised_iron); our quonset ribs at 7.6 cm match. Ribbed ag panels (SNIPPET,
  ABC Metal agricultural brochure): Monarch Rib 36 in coverage, 9 in (230 mm) rib spacing; Imperial Rib 36 in, 3/4
  in rib. Robertson's ag profiles list Stormproof, Perma-Clad, 7/8 in Wide Rib, Regal Rib, Ameri-Drain, Monarch Rib,
  Rugged Rib (OPENED, the 2013 catalogue PDF text). Rib spacing 150-230 mm (6-9 in) on ag panel, 76 mm on corrugated,
  so ag rib is visible to ~300-450 m and corrugation to ~120 m (OURS at 57 px/deg).
- Colors, Canadian: Westform (OPENED, color chart text, https://cdn.shopify.com/s/files/1/1033/4101/files/Westform-Colour-Chart-Aug2019.pdf):
  whites (Polar, Cambridge, Brite, Bone, Antique Linen, Ivory), Buckskin, Tan, greys (Stone, Regent, Charcoal), Black,
  browns (Metro, Dark, Black Coffee), reds (Colonial, Dark, Brite, Tile, Burgundy, Terra Cotta), greens (Dark, Deep Water,
  Melchers, Brite), Tahoe Blue, Dark Bronze, Weathered Copper, Silver Metallic. "Melchers Green" is the classic prairie roof
  and trim color (Home Depot Canada lists "Westman Steel Tough Rib - Melchers Green", SNIPPET).
- Measured solar reflectance of the Robertson ag line (OPENED, SR/SRI, same catalogue): Polar White .58/69, Ivory
  .65/78, Regal White .52/61, Light Stone .50/58, Saddle Tan .48/56, Gray .46/53, Desert Sand .42/48, Rustic Red .36/40,
  Buckskin .34/38, Crimson Red .33/36, Hawaiian Blue .32/35, and .28 for Charcoal Gray, Coal Black, Burnished Slate,
  Burgundy, Ivy Green, Koko Brown, Cobalt Blue; Galvalume Plus .68/56 (the last row's name/value order is ambiguous).
  Total solar SR includes near-IR; visible albedo of dark colors is lower. Renderer values (our conversion, UNVERIFIED):
  white 0.7, red 0.12-0.2, green 0.06-0.1, brown 0.06-0.1, charcoal 0.05, buff 0.35-0.45, new galvanized 0.4-0.55.
- Roof vs wall: ag buildings very often have a different roof color from the wall: white/tan wall with green or
  brown or charcoal roof, or red wall with white trim and a gray roof (UNVERIFIED). Ours uses a fixed gray 0.5 roof.
- Weathering: pre-painted steel chalks and fades (reds fade and pink on the south wall); bare galvanized dulls to
  matte gray and soils; white rust at laps; red rust at cut edges, fasteners and the bottom 0.5 m (splash) of walls.
  Painted metal "retains 95% of initial reflectance" but initial high SR "can be degraded by natural soiling and
  weathering" (SNIPPET, Heat Island Group/ORNL summaries). Dents from hail are a real cue on prairie roofs. UNVERIFIED.

## 4. Machine sheds, quonsets, pole barns, red barns, garages

### 4.1 Machine sheds and pole barns

- Size: farm shop "at least 8.4 m wide and 10.8 m long, with the main door at one end" (SNIPPET, a Canada/Saskatchewan
  plan). Machine shed ~18x30 m (60x100 ft) is our earlier design number (UNVERIFIED); real ones run 40-80 ft wide,
  80-200 ft long; one central Alberta farm planned 80x160 ft (SNIPPET).
- Doors: machinery doors 600 mm wider and 150 mm higher than the biggest machine (SNIPPET); vendor guidance: 13-15 ft
  doors suit most equipment; 12-row combines need 40 ft wide, 16-18 ft high; bifold and overhead doors steal 2-3 ft
  of clearance; bifold favored for oversize machines (SNIPPET, vendor/forum sources). So the main door is a
  big end-wall opening 10-12 m wide x 4.3-5 m high, either a bifold/overhead (a lined panel, framed) or two sliding
  panels with a top track and a header, plus a 1x2.1 m walk door in a corner. Our shed: 5.5 m wall. A full-height door
  would take most of the gable end (unlike ours, a door set inside a wall).
- Pole barn: wood posts at 2.4-3.7 m, steel skin; lean-to side sheds 4-6 m deep along one long wall are very common
  (UNVERIFIED). Wainscot: a darker or different-color lower 0.9-1.2 m band (a "kick panel"), often brown under tan
  or red under white; trim (corner, door frame, eave) in white or a dark contrast (UNVERIFIED).
- Heights: wall 4.9-6.1 m (16-20 ft), roof 3:12-4:12 (14-18 deg). Our rise 2.2 m over 9 m half-span = 13.7 deg, good.

### 4.2 Quonsets (arch sheds)

- Original Quonset hut: 16x36 ft, 8 ft radius (semicircle); most common model 20x48 ft; also 20x40 and 40x100 ft;
  galvanized corrugated sides, plywood ends with doors and windows (OPENED, https://en.wikipedia.org/wiki/Quonset_hut).
  Surplus huts became "outbuildings, businesses, or homes". The Encyclopedia of Saskatchewan says Quonsets "would
  later become ubiquitous as farm storage sheds" (OPENED, https://esask.uregina.ca/entry/architecture.html).
- Farm arch buildings run 30-60 ft wide x 60-200 ft long; centre height about 0.45-0.5 x width; ends in wood
  frame with plywood or steel, a large door (sliding/bifold) at one end and a walk door and window at the other
  (UNVERIFIED, plus the earlier SNIPPETs). Ours is 14-20 m (46-66 ft) wide x 30-50 m long and a true semicircle, so a
  little large; 9-12 m (30-40 ft) wide x 18-30 m is the commoner shop quonset.
- Finish: galvanized (mat gray, bright in sun) or painted tan/white; sometimes a painted roof half only; end walls
  often a different color (wood stained brown, red steel). Rust bleeds at the base and at ribs. UNVERIFIED.

### 4.3 Red barns, gambrel and hip-roof barns

- Barn evolution in the Brandon area (OPENED, Manitoba Historic Resources Branch barn report,
  https://www.gov.mb.ca/chc/hrb/internal_reports/pdfs/southern_ontario_farm_buildings_barns.pdf): a gambrel roof
  "provided a larger loft capacity" and replaced the moderately pitched gable roof; one barn had a hipped gable
  instead; early frame barns sat on fieldstone foundations rising "seven feet above grade" on the stable side;
  horizontal siding; plank-framed gambrel barns later. The gambrel was "considered by many barn builders to be the
  better roof profile".
- Weyburn Dutch barn built 1906, living quarters 6 m deep, two storeys; English barns as small as 16.8 x 7.6 m
  (OPENED, https://thecanadianencyclopedia.ca/en/article/barns). Motherwell's barn: large L-shaped, three-storey, gambrel.
  Gambrel's lower slope is steep, upper shallow (OPENED, Wikipedia Gambrel). A Weyburn-area barn is described as
  "the most common style of barn on the Canadian prairies in the early 20th century" (SNIPPET).
- Numbers (UNVERIFIED): gambrel barn 9-12 m wide x 15-30 m long, eave 4.9-5.5 m, ridge 9-10.5 m; lower slope ~60 deg
  (3.7 m tall), upper ~25 deg; one or two ridge ventilators or a cupola 0.8-1.2 m wide; a hay hood on a gable.
  Colors: barn red with white trim at doors, corners and windows, or unpainted silver-gray board; steel or cedar-shingle
  roof. Red fades to a dull chalky brick, orange-brown on the sun side; unpainted barns read as a mid-value warm gray.
- Garages (UNVERIFIED): detached 6x7.3 to 7.3x8.5 m (20x24 to 24x28 ft), 2.4 m walls, 4-5:12 gable, a 4.9x2.1 m
  overhead door (white or house color, paneled) on the gable end, or 2 single doors 2.4x2.1 m; a side walk door and
  one window. Attached garages on ranch houses read as a lower wing with a 3:12 roof set 0.3-0.6 m below the main
  ridge.

## 5. Grain bins

- Hopper bins (SNIPPET, a cone-bin brochure, brand not stated, https://www.slideshare.net/slideshow/cone-shaped-grain-storage-bin/247432506):
  14/16/18 ft diameters (steep cone 18/21/24 ft); roof 35 deg; hopper angle 40-55 deg (grain 40-45); fit height 18'8"
  to 50'8" by ring count (18 ft: 20'9" to 45'9"); 4 legs on small, 6 on large; each has a ladder with a safety grip
  and a 29 in vented lid. AGI hopper brochure (SNIPPET): 30 deg roof, G-115 galvanizing on outer roof sheets; MAG1204F
  12'6" dia, 15'1" overall, eave 11'2".
- Flat bottoms (SNIPPET): Westeel 3607 24,740 bu, 35'7" overall; 3609 31,030 bu, 42'11" (2023 Co-op sheet,
  https://issuu.com/fcl-co-op/docs/2023_co-op_grain_fertilizer_storage_event); AGI: 36-48 ft diameters most popular, full-floor
  aeration, 15 in round or gooseneck roof vents; stiffened bins have vertical external stiffeners.
- Rings: corrugated horizontal rings ~0.9-1.0 m tall (UNVERIFIED; the earlier note's "3 ft" agrees). Bin roof panels
  radiate from a center peak cap with a vent; a ladder runs up one side (a thin dark strip, 0.4 m wide, cage on
  taller ones); a manway hatch near the eave. Aeration: on flat-bottom bins a centrifugal fan (0.5-0.8 m housing)
  sits beside the bin on a pad with a short duct into the lower ring (UNVERIFIED location); hopper bins usually have
  none. A transition auger/leg at one side; a roadside bin often has a steel-pipe fill auger parked beside it.
- Placement: 15 m or more from power lines (SNIPPET, SaskPower); rows of 2-8 hopper bins, big flat bottoms on the open
  side (UNVERIFIED), on concrete rings or timber pads 0.3-0.5 m above grade.
- Galvanized in sun: bright specular streaks that run vertically on the cylinder and break into dashes against horizontal
  corrugation; the lit side shows the sky and sun, the shadow side the ground and nearby bins (a warm gray from lit
  grass, darker blue-gray under cloud); the roof cone is the brightest shape in direct sun (cone normal ~ 30-35 deg
  from the horizontal, so it mirrors the sun low in the sky). New zinc spangle SR ~0.5-0.7 (Robertson Galvalume 0.68,
  see 3.2), a decade of dust and weathering gets it to ~0.3-0.4 and matte (UNVERIFIED). Our bins are 0.42-0.46 albedo
  with metal 1: sensible.
- Rust: orange-brown streaks below roof seams and eave lips, at the bottom ring (splash, fertilizer), around bolts
  and on legs and ladders; old bins show a mottled dull gray. Some newer bins are white or pale-painted (UNVERIFIED).

## 6. What makes a yard read from the highway, 300 m to 2 km

Angular sizes at 57 px/deg (5120 px across 90 deg; a narrower lens multiplies this), OURS:

| object | 100 m | 300 m | 1 km | 2 km |
|---|---|---|---|---|
| house 12 m wide | 410 px | 130 px | 40 px | 20 px |
| house wall 3.2 m tall | 105 px | 35 px | 10 px | 5 px |
| hopper bin 8 m dia | 260 px | 90 px | 26 px | 13 px |
| 5.5 m machine shed wall | 180 px | 60 px | 18 px | 9 px |
| shingle course 14 cm | 4.6 px | 1.5 px | 0.5 | 0.2 |
| lap course 12 cm | 4 px | 1.3 px | 0.4 | 0.2 |
| 3 in corrugation | 2.5 px | 0.8 | 0.25 | 0.12 |
| fascia 15 cm | 4.9 px | 1.6 px | 0.5 | 0.25 |

Cues, in the order they survive distance (inference, UNVERIFIED from a source but consistent with the numbers above):

1. The shelterbelt block: up to five rows on the north and west sides, 2-3 on the east and south, 30 m or more of
   open lawn between trees and buildings (OPENED, PFRA via landcover note). From the highway one sees a dark, ragged
   green mass 12-18 m tall; the yard is the lighter pocket in front or beside it. Value contrast between sunlit
   white/cream walls (0.5-0.8) and shaded spruce (0.03-0.06, our belt rows) is >10:1: the strongest cue to 2 km.
2. Roof/wall tone pairs. A white or light house against dark belt reads as a bright speck; a dark shingle roof reads as
   a thin dark cap on it. Red or green steel roofs add a hue notch against green/gold fields but at 1 km only if lit.
3. Bins: bright galvanized cylinders in a row on the open side give the strongest specular glints in low sun, a cluster
   of 3-6 bright cones and vertical streaks; at 2 km a 4-8 px bright dot group, brighter than anything but a white wall.
4. The long low machine shed or quonset: a horizontal sliver (10-25 px tall at 1 km), light steel or red/white; a
   quonset is a rounded sliver with a bright top when the sun is high.
5. Verticals: power poles (12-14 m every 90 m, OPENED), yard-light pole (a single 7-9 m pole with a lamp on an arm
   at the yard's center; 175 W mercury vapor ~876 kWh/yr, SNIPPET, https://fyi.extension.wisc.edu/energy/?p=108),
   windbreak gaps, a TV mast or windmill, a tall elevator in town. Poles are also a color-neutral value dash.
6. At night the yard light is the cue: one blue-white (mercury vapor) or amber (sodium) point with a halo, 2-4 warm
   windows. UNVERIFIED but standard; links to the nightlight lane.
7. An abandoned yard reads as a belt with a gray roof sticking up and no bright speck.

## 7. The 10 most valuable cues we are missing, ranked

1. **Silhouette variety.** One house shape everywhere. Add per-yard types: steep 1.5-storey with a dormer, 2.5-storey
   foursquare (hip + dormer), bungalow, long low ranch with an attached-garage wing, mobile home, plus an L-shaped
   second box + gable. Geometry: the existing box + gable kits with params (pitch 4:12-12:12, storeys, footprint).
   Biggest unlock; silhouette survives to 2 km.
2. **Condition and age mix.** Every yard is neat. Add ruin yards (dark empty windows, a roof panel tilted 8-15 deg, gray
   bare wood), second old houses, per-building fade/chalk (south wall), patchy roofs. Instance noise + tilt params.
3. **Gambrel red barn, white trim, cupola.** The one red mass at distance. Geometry: a two-slope roof (gable kit with a
   kink), cupola box + tiny gable, hay hood; 4-6 panels; trim fades to wall by 150 m.
4. **Trim in a contrast tone (shader).** Fascia band (0.15 m), corner boards (0.09), casings (0.08), dark soffit line,
   shed wainscot (lower 1 m, darker). Per-pixel masks from wall uv, each faded to the mean tone by its 2 px distance
   (fascia ~300 m, casings ~150 m). Closes "no fascia or trim boards".
5. **Porch, steps, deck, add-on volumes.** Shed-roof porch on posts, 3-5 steps, 3x4 m deck, mudroom/garage box.
   Geometry, drawn within ~250 m; also breaks the 300 m silhouette.
6. **Shingle exposure and albedo.** Courses 6 -> 13-14 cm, architectural-shingle shadow lines on half the roofs, albedo
   0.05-0.12 dark / 0.12-0.2 weathered, bleached south slope, algae north slope, missing tabs. Shader-only.
7. **Window and door layout.** Break the 3.2 m grid: paired 0.8x1.4 m windows, a 2 m picture window, off-center door
   with a stoop, basement windows. Per-building shader layout; glass darker with a sky gradient at grazing angles.
8. **Bin detail.** Vertical streak + corrugation banding, a dark ladder strip at one azimuth, roof-peak vent, fan box
   + duct on one flat-bottom, rust at the foot and under eave seams, a smoother brighter roof cone than the wall.
9. **Yard clutter at scale.** Propane tanks (1.2x4 m white), fuel tanks on stands, round-bale stacks (1.8 m), old
   machinery, a truck, woodpile, fence and gate. Instanced from existing bin and hedge kinds.
10. **Yard-light pole, TV mast, dish, night lit windows.** 8 m pole with a lamp arm (thin box), a mast and 0.7 m dish on
    a few houses, a lamp sprite with halo and 2-4 warm window emissives at night; the biggest night-side recognition cue.

## 8. Open items

- Not readable (404/403/HTML): CMHC small-house plan books (NH17-62-1949, NH17-64-1952), Alberta "Farm Home Designs 1989",
  AGI/Westeel brochures (ring count, eave/peak), CRRC directory. Open them in a browser for plan dimensions and bin tables.
- The `reference/drive/` road-trip photos (do not publish) are the best check of house mix and trim colors; compare
  against 1.2 before building. House-type shares in 1.2 are a design number, not a survey.
