# Swales, grassed waterways and drainage ditches in prairie cropland

Question: what are the linear green features that cut across prairie crop fields ("a green drainage swale cutting
through the canola"), and how do they look in July?

Tags: VERIFIED = we read the page or PDF text; SOURCE = from a search snippet only; UNVERIFIED = our inference or
general knowledge, no source read. Research date 2026-12-02. Few sources describe the *look* of these features; the
appearance section is mostly UNVERIFIED and is marked as such. No Saskatchewan-specific waterway design standard
turned up; the numbers below are Alberta, Ontario and US NRCS.

## 1. What the features are

Three things get called "the green line across the field". They differ in origin, and a renderer can treat them as
one feature with parameters.

| Feature | Origin | Usual state |
|---|---|---|
| Grassed waterway | Built or shaped by a farmer on a concentrated-flow path | Seeded grass, shallow, wide, crossable |
| Natural swale / draw | Shallow linear low in the till surface that carries snowmelt between sloughs | Left in grass or hay, sometimes cropped through |
| Surface drainage ditch | Dug between depressions to a road ditch or creek | Narrower, steeper sides, ragged grass and weeds |

### Grassed waterways (engineered)

- Alberta Agriculture's construction guide (agdex 795): standard bottom width 3 m, minimum depth 0.30 m at that
  width, side slopes no steeper than 1:4 (25 percent), flatter if machinery must cross; level bottom so water
  spreads; seed grass (cover crop of fall rye, heavy fertilizer); do not graze when wet. VERIFIED
  https://www1.agric.gov.ab.ca/$department/deptdocs.nsf/all/agdex795
- Alberta guidance, as summarized by search: top width at least about 5 m, bottom at least 3 m, depth at least
  0.30 m; "20 to 60 m or more" wide waterways are "not uncommon" on large fields. SOURCE (search snippet; the
  60 m claim is not verified at its origin)
- USDA NRCS Practice 412 is set per state. Iowa: trapezoidal bottom at least 10 ft (3 m); parabolic top width at
  least 30 ft (9 m) where equipment crosses. Illinois: parabolic top-width-to-depth ratio at least 24 where
  equipment crosses; 8:1 or flatter side slopes where crossed (Minnesota same), 4:1 commonly where not crossed;
  Wisconsin: 2:1 maximum, trapezoid bottom under 100 ft (30 m) unless divided. SOURCE (search snippets of
  efotg.sc.egov.usda.gov state standards; PDFs not opened)
- New Brunswick: 6:1 to 8:1 for crossability, depth at least 0.3 m. SOURCE
- Ontario OMAFRA: waterways should not stay wet; if they do, grass cover suffers and crossing ruts; fix with tile
  parallel to the centerline. SOURCE (page returned 403 to fetch; snippet only)
  https://www.ontario.ca/page/grassed-waterways
- Rule of thumb implied by the T/d >= 24 ratio: a 0.4 m deep crossable parabola is about 10 m wide at the top.
  UNVERIFIED arithmetic from SOURCE ratio.

### Natural swales, draws and coulees

- The Canadian Prairie landscape is glacial depressions, "closed catchments" with "a lack of connection amongst
  them"; areas with internal drainage are non-contributing areas (Godwin and Martin 1975). VERIFIED
  https://research-groups.usask.ca/hydrology/documents/reports/chrpt02_prairie-hydrology-review_oct07.pdf
  (section 4)
- The same review mentions "drainage channels" and "coulees" as snow traps, at Bad Lake, Saskatchewan; a brush
  coulee gained 85 mm of snow in one winter. VERIFIED (same PDF). This confirms linear shrubby lows exist in
  cropland-adjacent terrain; it gives no width.
- Swales are the surface path of fill-and-spill (section 3). Their dimensions have no source here. UNVERIFIED
  guess: 10 to 40 m wide, 0.3 to 1.5 m deep, side slopes 1:10 to 1:30, because the till relief is gentle.

### Ditches between potholes

- A modeling paper describes how farmers drain the region: remove woody vegetation, infill and level, then "ditches
  are dug between each depression to their maximum depth, following the local grade" toward "the closest
  intermittent streambed or road ditch". VERIFIED (HESS 26, 5555, 2022, Methods 2.4)
  https://hess.copernicus.org/articles/26/5555/2022/hess-26-5555-2022.pdf
  This is the Prairie Pothole Region drainage practice; it creates exactly the linear features in question, but
  gives no width or depth.
- Saskatchewan requires Water Security Agency approval for all drainage works, including existing ones; WSA
  prefers gated culverts for controlled drainage. SOURCE
  https://wsask.ca/ag-water-management/drainage-approvals/drainage-approvals-guide/
  Consequence for a renderer: many ditches are unapproved or legacy; none of that changes how they look.

How common: no per-square-mile count found. UNVERIFIED.

Grass or crop through them: grassed waterways are by definition left in perennial grass (VERIFIED, Alberta guide
and the NRCS purpose). Natural swales are either left as hay or grass strips, or cropped across when dry enough.
That second case has no source read. UNVERIFIED.

## 2. Appearance in July

Honest status: no source read describes July color or crop edge effects on a prairie waterway. Everything below is
UNVERIFIED reasoning from agronomy, to be checked against Matt's own road-trip photos (`reference/`).

- Grass strip vs canola in bloom: canola in July is saturated yellow (bloom) or, after petal drop, a flat mid
  green pod canopy; the waterway grass is a cooler, darker, finer-textured green with seed heads at hay height.
  Edge is sharp at tillage or seeder width because the field is seeded to the line. UNVERIFIED
- Vs wheat in July: wheat is green going to straw; a green waterway stays green longest, so it reads as a
  darker green stripe against yellowing wheat late in the month. UNVERIFIED
- Wet or saline lows: Ontario guidance says waterways that stay wet suffer weak grass and rutting. VERIFIED only
  as a general statement from a snippet (SOURCE). Weeds and rushes or cattail in the wettest centers, with a
  brown or bare ring if salt shows, are UNVERIFIED.
- Crop lodging or thinning at the edge: heavy growth and standing water in the bottom may thin or flatten crop on
  the margins. No source. UNVERIFIED
- From the air: a waterway reads as a smooth, slightly sinuous, uniform-width green ribbon (often tapering)
  linking two sloughs or running to a road ditch, unlike field boundaries, which are straight. Because it follows
  the flow path, it bends gently; engineered ones are straightened or arced to the field. UNVERIFIED

## 3. How hummocky terrain sets the layout

- HESS 2022 describes the Prairie Pothole Region as a "poorly integrated drainage network populated with millions
  of depressions that are hydrologically isolated from one another, except during rare periods of connectivity".
  Ponds range from ephemeral to permanent; in wet periods they "fill and spill, or fill and merge", creating
  intermittent surface connections. VERIFIED (same HESS PDF, Introduction)
- Hydrology review: depression size from 1 m2 to 100 km2; fill-and-spill means flow does not start until the
  depression storage is full; snowmelt gives 80 percent or more of annual runoff; some basins never contribute
  to streamflow. VERIFIED (usask review, summary and section 4)
- Hummocky moraine has the most potholes among till landforms; one Manitoba/Saskatchewan study described a
  hummocky upland as a dense network of ponded water with poorly integrated drainage. SOURCE (search snippet)
- The same snippet source states terrain retention capacity ranges from a few mm on moraine to tens of mm on
  stagnant-ice moraine. SOURCE (Hydrological Processes 2019, "Quantifying terrain controls on runoff retention and
  routing in the Northern Prairies")
- Wetland drainage raises connectivity and runoff response. SOURCE (HESS/WSA snippets)
- Hummock relief, depression density per km2, lag between lows: not found. UNVERIFIED. Typical values from
  general knowledge of Prairie Pothole topography: local relief 1 to 5 m, a pothole every 100 to 300 m, so about
  10 to 40 per square mile (2.59 km2 = 258 ha; at 8 potholes per 100 ha that is about 20). UNVERIFIED

Flow geometry that follows: a swale is the spill path from the lip of a full basin to the next lower basin. It
starts and ends in a depression and has no upstream catchment of its own, so it should not run uphill, should
not run for kilometers, and should not have tributaries. UNVERIFIED but follows from the VERIFIED fill-and-spill
mechanism.

## What this means for rendering

All numbers are starting values. Those marked V come from a verified source; the rest are design guesses.

- Types and shares of linear lows per square mile (about 2.6 km2): 0 to 3. Grassed waterway or swale, tens of
  meters to 800 m long, about 1 per square mile on average. UNVERIFIED density.
- Width, crossable grassed waterway: 10 to 20 m typical (top width), up to 30 to 60 m on large fields; bottom 3 m
  minimum (V, Alberta); parabolic.
- Depth: 0.3 to 0.6 m (V: 0.3 m minimum); up to 1.5 m for natural draws.
- Side slope: 1:4 steepest (V), 1:8 or flatter for crossable (V, NRCS state standards); in a heightfield that is
  a gentle trough, not a ditch; at 20 m wide and 0.4 m deep the edge is almost invisible in shading and is read
  by the vegetation change alone.
- Sinuosity: arc length / chord length 1.05 to 1.25 for natural swales; engineered 1.0 to 1.1. UNVERIFIED. Gentle
  radius of curvature of 100 to 400 m, no sharp bends; ends in a slough or a road ditch.
- Connection rule: each swale joins two depressions (spill point of the upper to the rim of the lower); a
  maximum of 1 to 2 per depression. V: connections are intermittent, so some are dry grass, some carry standing
  water at the ends.
- Land cover: grass strip within the field boundary, sown to the seeder line; a hard edge, a soft 0.5 to 1 m
  ragged margin where the crop thins. Cool dark green, finer texture, taller seed heads than adjacent crop in
  July. UNVERIFIED. Crossings: farm approaches that cut the grass strip every 200 to 800 m are plausible but
  UNVERIFIED.
- Wet center (optional): the lowest 20 to 40 percent of length gets a damp patch, rushes or cattail, and a
  darker, bluer green; salt-crust and a bare ring only for flagged saline lows. UNVERIFIED.
- Drainage ditches: 2 to 5 m wide, 1 to 2 m deep, 1:2 to 1:3 sides, near-straight (sinuosity 1.0 to 1.05),
  following the local grade between ponds to the nearest road ditch; ragged grass and weeds. UNVERIFIED shape,
  VERIFIED practice (HESS 2022).

## Open items

- Find a Saskatchewan or Manitoba extension page or aerial photograph study that gives actual waterway widths and
  the field look. Candidates: Saskatchewan Ministry of Agriculture, Manitoba Agriculture "grassed waterway" fact
  sheets, Ducks Unlimited Canada, PFRA publications. None was opened.
- Count depressions per km2 from a LiDAR DEM or from Hodge and Sauchyn work on hummocky terrain, to replace the
  guessed 10 to 40 per square mile.
- Check `reference/` photos for the color contrast of waterway grass vs canola and wheat.

## Sources read

- usask Hydrology: Canadian Prairie hydrology review, PDF text read (summary, sections 3 and 4)
- HESS 26, 5555 (2022), PDF text read (introduction, methods)
- Alberta Agriculture agdex 795, page read
- WSA drainage approvals guide, Ontario waterways, NRCS 412 state standards: search snippets only
