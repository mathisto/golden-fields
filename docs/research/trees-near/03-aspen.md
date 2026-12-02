# Trembling aspen (Populus tremuloides): measurable look at 5-60 m

Research lane for the procedural aspen. Scope: Saskatchewan aspen parkland, July. Metric throughout. Items we could not
confirm from a primary source are marked UNVERIFIED. Several USDA Silvics fields (crown form, bark, leaf size) are simply
not in that chapter, so we lean on NRCan, Flora of North America, and extension sources for them.

## 1. Size and crown

- Mature stands are 20-25 m tall; the best trees reach about 36 m; stand mean dbh 18-30 cm, best 137 cm
  ([USDA Silvics](https://research.fs.usda.gov/silvics/quaking-aspen); the page prints "in" where it means m).
- Nova Scotia woodlot guide: average mature tree 12-18 m at 40-60 years
  ([NS Natural Resources](https://novascotia.ca/natr/Education/woodlot/modules/module1/3tremblingaspen.asp)). Parkland
  bluffs sit at the dry, short end of the species, so 10-18 m is the plausible band for us (UNVERIFIED for Saskatchewan
  specifically).
- NRCan: height up to 25 m, trunk up to 40 cm, maximum age about 80 years, long cylindrical trunk with little taper,
  lower trunk free of branches, "crown is short and rounded" for forest-grown trees
  ([NRCan factsheet](https://tidcf.nrcan.gc.ca/en/trees/factsheet/58)).
- Open-grown crown width 6-9 m (20-30 ft listed by [NDSU Tree Handbook](https://www.ag.ndsu.edu/trees/handbook/th-3-103.pdf);
  the PDF text could not be extracted, so this figure came via a search snippet, treat as UNVERIFIED).
- Young trees narrow and conical, mature trees rounder
  ([UConn plant database](https://plantdatabase.uconn.edu/detail.php?pid=344)).
- Crown shifts from vertical to lateral expansion as aspen mature; open-grown crowns are larger than dominants, which are
  larger than suppressed trees ([NE British Columbia destructive-sampling study](https://bvbvf1.bib-bvb.de/vufind/PrimoRecord/cdi_proquest_miscellaneous_20722260)).
- Self-pruning is "excellent" where side shade exists, and BC calls it probably the highest among its hardwoods
  ([USDA Silvics](https://research.fs.usda.gov/silvics/quaking-aspen),
  [BC compendium](https://www2.gov.bc.ca/gov/content/industry/forestry/managing-our-forest-resources/silviculture/tree-species-selection/tree-species-compendium-index/trembling-aspen)).
- Crown length fraction: no aspen-specific figure found. One mixedwood table gives live crown ratio about 0.89 for young
  pure aspen (UNVERIFIED, wrong age class for us). General principle: stand-grown crowns end where shade starts; open-grown
  trees keep live branches near the ground
  ([Forests 2021](https://mdpi.com/1999-4907/12/2/211)).
  Our working guess: stand-grown 25-40% of height, edge trees 45-65%, isolated open-grown 70-90% (our estimate, UNVERIFIED).
- Branch angles: no measured values found. Brittle branches, rounded crown
  ([NDSU](https://www.ag.ndsu.edu/trees/handbook/th-3-103.pdf)). Working guess: branches leave the trunk at 40-60 degrees
  and arch outward and slightly down at the tips (UNVERIFIED).

## 2. Leaves

- Flora of North America: blade roughly circular to ovate, typically 3-7 cm long by 3-7 cm wide (extremes 1-12 by 0.5-10.5),
  width/length near 1; petiole 1-6 cm (extremes 0.7), about equal to the blade, flattened at a right angle to the blade
  ([FNA text mirrored on SEINet](https://biokic3.rc.asu.edu/seinet/ecoflora/portal/taxa/index.php?tid=6190)).
- NRCan: blade 3-7 cm, broadly oval to kidney-shaped, short sharp tip, rounded base, 20-30 fine irregular teeth per side,
  hairless, petiole slender, flattened, usually longer than the blade; late "neoformed" leaves have round petioles
  ([NRCan](https://tidcf.nrcan.gc.ca/en/trees/factsheet/58)).
- Color: deep green above, paler below (NRCan, same page). Leaf size and shape vary by clone
  ([Silvics](https://research.fs.usda.gov/silvics/quaking-aspen)).
- Gloss: the upper surface is glossy, the underside dull (common dendrology description; no measured specularity found,
  UNVERIFIED as a number). We use roughness 0.35-0.5 on top, 0.7-0.8 underneath (our choice).
- Reflectance and transmittance RGB: no aspen-specific measured numbers found. USGS has aspen reflectance spectra
  ([USGS spectral library](https://pubs.usgs.gov/of/2003/ofr-03-395/DESCRIPT/V/aspen_aspen-2.html)) and BOREAS has leaf
  hemispherical reflectance and transmittance for adaxial and abaxial sides, 400-1000 nm
  ([ORNL DAAC](https://data.ornldaac.earthdata.nasa.gov/public/boreas/TE/te6bmflg/comp/te13_boreas_canopy.pdf)); we did not
  pull the values. Sun leaves transmit less visible and NIR light than shade leaves
  ([Castro and Sanchez-Azofeifa 2008](https://mdpi.com/1424-8220/8/1/51)). Typical broadleaf values, UNVERIFIED for aspen:
  green reflectance 10-15%, transmittance 5-12% with a yellow-green tint (red and green pass more than blue).

## 3. Leaf quaking

- The flattened petiole lets leaves oscillate and roll in low wind
  ([Plant Physiology 1981](https://pmc.ncbi.nlm.nih.gov/articles/PMC425873)).
- Frequency: Roden and Pearcy report flutter causing 3-5 Hz variation in light in poplar canopies
  ([summary via search of Oecologia 1993](https://link.springer.com/doi/10.1007/BF00317672)); Roden's aspen model
  simulates flutter as a 3 Hz arc rotation ([Trees 2003](https://springerlink.bibliotecabuap.elogim.com/doi/10.1007/s00468-002-0213-3)).
  A wind-tunnel study of a cherry tree finds leaf torsional frequency 6 +/- 1 Hz, critical flutter wind 1.35 m/s, saturation
  about 2.6 m/s ([Leung et al. 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC6000177)). That is not aspen, so we only use it
  for the wind threshold shape.
- Angular amplitude: no measured aspen value found (UNVERIFIED). We use +/-20-35 degrees rotation about the petiole axis,
  gated by local wind above roughly 1 m/s.
- Effect on the look: flutter makes light interception more uniform and the canopy glitter at 3-5 Hz
  ([Roden 2003](https://springerlink.bibliotecabuap.elogim.com/doi/10.1007/s00468-002-0213-3)). Visible from distance as
  shimmer between pale underside and dark top, not as individual leaf motion.

## 4. Foliage density and sky

- LAI in Saskatchewan aspen: 2.44 +/- 0.30 optical and litterfall (Old Aspen, 1994-2003, [Barr et al. via Aspen Bibliography](https://digitalcommons.usu.edu/aspen_bib/1431));
  max 2.4 after clumping and wood correction, Prince Albert National Park
  ([BOREAS/AmeriFlux search results](https://ameriflux.lbl.gov/?p=5028)); 1.4-2.3 over three Hogg sites (as reported via
  search, UNVERIFIED source link). Overstory aspen LAI is thus 1.4-2.5, below dense conifer, which is why the understory is
  full of hazelnut (LAI 2-3.3).
- Sky showing through a single crown: not measured as a number we found. From LAI 2.4 and Beer's law with a leaf angle
  factor near 0.5, a vertical beam passes the whole canopy with about exp(-0.5*2.4) = 30% (our calculation, not a
  measurement). So from below, a bluff is open and dappled, not a closed roof. From the side at 20-60 m, single crowns read
  as airy with visible branches in the lower half (UNVERIFIED qualitative).

## 5. Bark

- Young bark smooth, waxy, pale green to nearly white; darkens with age; old bark furrowed into long flat-topped ridges;
  diamond-shaped marks about 1 cm across; oval lenticels on twigs ([NRCan](https://tidcf.nrcan.gc.ca/en/trees/factsheet/58)).
- Cream to yellowish-white to light green, dark and rough near the base
  ([search summary of Virginia Tech dendrology](https://dendro.cnre.vt.edu/dendrology/syllabus/factsheet.cfm?ID=160)).
- A white powdery bloom of dead periderm cells masks the green on exposed trees
  ([Covington 1975, via Aspen Bibliography](https://digitalcommons.usu.edu/aspen_bib/7145)). Bark stays thin for years so
  light reaches a photosynthetic cortex
  ([Pearson and Lawrence, PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC542186)).
- Black scars: dark horizontal lenticel clusters and branch scars (also described by [Northern Woodlands](https://northernwoodlands.org/outside_story/article/quaking-aspen),
  not fully checked). Measured color: none found. Working palette (ours, UNVERIFIED): trunk upper 0.80-0.88 / 0.82-0.86 /
  0.74-0.80 linear-ish pale cream-green; scars near-black; basal 1-2 m grey-brown-black with furrows.

## 6. Whole-tree sway

- Broadleaf trees follow a simple pendulum model better than the cantilever; leaves lower both frequency and damping; taller
  trees sway slower ([Jackson et al. 2019, 163 broadleaf trees](https://pubmed.ncbi.nlm.nih.gov/31164076/),
  [full text](https://discovery.ucl.ac.uk/10078184/1/Jackson%20et%20al%20%282019%29%20An%20architectural%20understanding%20of%20natural%20sway%20frequencies%20in%20trees%20-%20accepted.pdf)).
- A sycamore model gave f0 0.26 Hz (same source). No aspen value found. For 12-18 m we use 0.3-0.7 Hz (UNVERIFIED;
  scale with 1/height), with 0.5-3 degrees of top-of-trunk lean amplitude in a moderate breeze (our estimate).
- Aspen stems are slender with little taper, so we expect the whole stem to bend and the crown to whip more than a
  conifer (UNVERIFIED).

## 7. Clones and bluff edges

- A clone is stems from one root system; east of the Rockies clones cover up to a few tenths of a hectare, Rockies far
  larger; suckers form from shallow roots 2-10 cm below the surface; 25,000-75,000 suckers/ha after disturbance
  ([USDA Silvics](https://research.fs.usda.gov/silvics/quaking-aspen)).
- Parkland bluffs are small clones, often round or oval, with grass or shrub rings (snowberry, rose, willow) at the edge.
  Edge height gradient: a Manitoba thesis profiles stem height from clone center to edge, expanding clones have shorter young
  stems at the leading edge ([Lastra, U Manitoba](https://mspace.lib.umanitoba.ca/bitstreams/37398301-be8b-4f81-87af-820c2bc3d934/download));
  we did not read the numbers, so the dome is UNVERIFIED as a measured shape. We use center 1.0 H falling to 0.3-0.5 H at
  the outer 3-5 m, with dense 1-4 m suckers fronting the edge and edge trees keeping crowns to the ground.
- Self-pruned interiors: spindly white trunks with crowns high up, so a bluff looks like a green roof on white posts from
  within and a green wall from outside.

## Numbers for us

| Parameter | Value / range | Source |
|---|---|---|
| Mature tree height, parkland | 10-18 m (25 m max) | [NS](https://novascotia.ca/natr/Education/woodlot/modules/module1/3tremblingaspen.asp), [NRCan](https://tidcf.nrcan.gc.ca/en/trees/factsheet/58) |
| Trunk dbh | 15-30 cm (40 cm max) | NRCan; Silvics |
| Open-grown crown width | 6-9 m | [NDSU](https://www.ag.ndsu.edu/trees/handbook/th-3-103.pdf) (UNVERIFIED) |
| Live crown fraction, stand / edge / open | 0.25-0.40 / 0.45-0.65 / 0.70-0.90 | our estimate, UNVERIFIED |
| Branch angle from trunk | 40-60 deg, tips arch down | UNVERIFIED |
| Leaf blade | 3-7 cm long, 3-7 cm wide, ratio about 1 | [FNA](https://biokic3.rc.asu.edu/seinet/ecoflora/portal/taxa/index.php?tid=6190), NRCan |
| Petiole | 1-6 cm, about equal to blade, flat, perpendicular to blade | FNA, NRCan |
| Leaf color | deep green above, paler (about 1.3-1.6x brighter) below | NRCan (ratio UNVERIFIED) |
| Leaf reflectance / transmittance | 10-15% / 5-12%, yellow-green | UNVERIFIED typical broadleaf |
| Overstory LAI | 1.4-2.5 (mean 2.4 central Sask.) | [Barr et al.](https://digitalcommons.usu.edu/aspen_bib/1431) |
| Vertical sky fraction, whole stand | about 30% (computed) | our calculation |
| Leaf flutter frequency | 3-5 Hz, onset about 1.3 m/s wind | [Roden 2003](https://springerlink.bibliotecabuap.elogim.com/doi/10.1007/s00468-002-0213-3), [Leung 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC6000177) |
| Flutter amplitude | +/-20-35 deg | UNVERIFIED |
| Whole-tree sway | 0.3-0.7 Hz, 0.5-3 deg lean | [Jackson 2019](https://pubmed.ncbi.nlm.nih.gov/31164076/) (values UNVERIFIED) |
| Bark | cream-white to pale green, powdery bloom, dark lenticel scars, dark furrowed base | NRCan, Covington 1975 |
| Bluff edge | dense 1-4 m suckers; height dome 1.0 H center to 0.3-0.5 H at edge | [Silvics](https://research.fs.usda.gov/silvics/quaking-aspen), UNVERIFIED shape |
| Sucker density, young stand | 25,000-75,000 per ha | Silvics |
