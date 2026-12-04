# Prior art 02: albedo audit and shader libraries

2026-12-04. Research lane; nothing in `src/` was changed. Every number below has a URL we opened, or is marked UNVERIFIED.

## TL;DR

- **Our colors are linear albedo, and the conversion is right.** `color(0xRRGGBB)` in three 0.187 TSL linearizes sRGB (checked by running it: `color(0x808080)` gives 0.2159). Raw `vec3(...)` and `[r, g, b]` records are linear by construction. Almost every material then goes through `shade()` in `src/light.js`. At the default sun (35 deg) the light on a flat surface is about 0.93 x albedo (0.4 flat share + 0.6 x (0.75 sin 35 + 0.45), tints taken as 1, UNVERIFIED), so the albedo shows nearly 1:1 on screen.
- **The photo-measured palette entries are screen radiance, not albedo.** They were sampled from photos exposed for the sky (`reference/README.md`), then multiplied by light again in `shade()`. This is the root cause of most verdicts below. Fixing it is one coupled change (lower the albedos to measured values, raise the sun and ambient gains to keep the ground on target), checked against the photo metric. Not a per-color tweak.
- **Measured data says:** asphalt 1.25x too bright and too neutral; ditch grass 2x too dark with a blue channel of 0.005; crop greens about 1.4x too bright; concrete about 2x too bright; barn red 2.3x too bright; chimney brick 1.9x too bright; galvanized base 1.3-1.9x too bright; machinery green 2x too bright; gravel too orange. Canola gold, turbine white, lawn, leaf top and underside, line paint, cattle black, tires, rail ballast, hay and train red are within measured ranges.
- **Dead palette entries:** `aspen`, `skyHorizon`, `skyZenith` have no readers; `cloudBase` is only a bridge swatch. Directive 6 says delete them.
- **GPU Gems and Godot Shaders:** thin yield. Our shaders already do most of what these cover. Four small finds are worth taking (ranked below): jittered cell scatter for the road wildflower lattice (GPU Gems ch. 20), Beer-Lambert shore tint for sloughs (CC0 Godot water, physics is textbook), the standard filter-width box filter (GPU Gems ch. 25), and a Zucconi translucency lobe for leaves (MIT Godot). Godot has nothing for gravel, corrugated metal or rust (searches returned zero or unrelated hits).

## 1. How our colors reach the screen

- `src/palette.js`: hex sRGB. `color(palette.x)` linearizes (checked above).
- `src/light.js` `shade(u, base, N, worldPos, opts)`: `lit = mix(nightFade, sun + moon + amb, lighting)`, `c = base * lit * exposure`, then aerial perspective and `displayKnee`. Defaults in `src/state.js:23-26`: `lighting 0.6`, `sunGain 0.75`, `ambientGain 0.45`, `exposure 1`. So `base` is a linear albedo that sees roughly 0.9-1.1 x of itself at midday. `displayKnee` is a no-op below 0.75; in grade 1 `src/grade.js` does the shoulder instead. Neither changes dark and mid albedos.
- Sun to sky irradiance at defaults is about 1:1 (0.43 : 0.45 on flat ground). A clear sky is roughly 5:1 (UNVERIFIED, general atmospheric physics). This matches the overcast photos and is why a physical albedo and a photo pixel disagree. It is a lighting-tuning choice, not an albedo bug.
- Exceptions that do not use `shade()` for the base color: water (`lakes.js:42,57-59`, `slough.js:240,276`: `water * skyTint * 0.5`, mixed with sky by Fresnel F0 0.02), cars (`cars.js:428-470`: own material table plus env spec), bins and sheds (`farmyards.js:253-266`: mirror and ground reflection added to the base), cattle (`cattle.js:316`, shade plus a rim term).
- Everything else calls `shade()`, including the plants (`plant/canopy.js`, `plant/canola.js`, `cereal.js`, `fartufts.js`, `forage.js`, `hay.js`, `legumes.js`), trees, rail, trains, roads and farmyards.

## 2. Sources opened

| Source | What we took | License |
| --- | --- | --- |
| https://physicallybased.info/ and https://api.physicallybased.info/v2/materials (header says schema 2.2, updated 2026-11-03) | measured linear sRGB color, roughness, IOR for asphalt, brick, concrete, grass, rust, sand, tire, water | CC0 1.0 (JSON header `license`) |
| https://spectraldb.com/ (Design for Climate and Comfort Lab; pages `/measurements/00001/` to `/01299/`, all 1,294 read) | spectrophotometer RGB and V(lambda) reflectance of real exterior materials: Toronto asphalt, grass, foliage, concrete, brick; Berkeley set from Greg Ward (1995); Raleigh rocks, leaves, bark, straw | page footer: copyright the lab; reuse terms not stated, UNVERIFIED. We use it as validation data only and ship nothing from it |
| LBNL-49283, Pomerantz et al.: https://eta-publications.lbl.gov/sites/default/files/lbnl-49283.pdf | field albedo (ASTM E1918 pyranometer): fresh asphalt concrete 0.05; aged AC 0.09-0.12; chip seal 0.20 falling to 0.12 over 5 years; Portland cement concrete 0.18-0.35, mean 0.26 | report |
| Kriner, Miller, Desjarlais (ORNL, 2001): https://web.ornl.gov/sci/buildings/conf-archive/2001%20B8%20papers/115_Kriner.pdf | solar reflectance of roofing: white PVDF steel 0.64, off-white polyester 0.62, asphalt shingle 0.09, bronze PVDF 0.07, built-up roof 0.05; unpainted galvanized 0.66 new, 0.32 after 30 days, minimum at six months then rising | paper |
| Dexter, SFU MSc thesis (Bratt's Lake, Saskatchewan, 2001): https://summit.sfu.ca/_flysystem/fedora/sfu_migrate/7699/b37147675.pdf | wheat field broadband albedo: litter-covered stubble 0.161-0.173, tilled bare soil 0.093-0.109, plateau 0.17 at heading (July 8), rising again at senescence | thesis |
| Yates and Steven 1987, J. Agric. Sci. 109(3): https://www.cambridge.org/core/journals/journal-of-agricultural-science/article/reflexion-and-absorption-of-solar-radiation-by-flowering-canopies-of-oilseed-rape-brassica-napus-l/0559A3B96D1022C9C39AB97AFA61F682 (abstract only) | oilseed rape PAR (400-700 nm) reflectivity 0.047 vegetative, 0.195 at full flower, flower cover up to 74% | abstract |
| RAL light reflectance values, https://www.ralcolorchart.com/ral-classic/ral-7035-light-grey (and 9016, 9003, 1023, 3009, 6001, 1018 pages) | LRV (visible Y): 7035 58.34, 9016 87.27, 9003 84.54, 1023 54.24, 3009 8.50, 6001 13.54, 1018 63.81 | third-party chart; matches the manufacturer fan deck only to the extent the site is right |
| GPU Gems 1, 2, 3 tables of contents and the chapters named in section 5 | technique summaries | text (c) NVIDIA, all rights reserved; GPU Gems 3 page says the book is free online and the CD code is downloadable, no code license stated |
| godotshaders.com pages named in section 5 | license line on each page | per shader, quoted below |

Search results seen but not opened (treat as UNVERIFIED): the LBNL heat-island page (HTTP 500), Qian/Liu 2022 Landsat crop albedo (abstract only: lentils, peas and canola brighter than wheat and flax), Davidson and Wang MODIS Canada albedo papers, the BOREAS TE-08 aspen bark and TE-12 leaf spectra (documentation read; the data files were not found).

## 3. Materials audit

Linear values are three-decimal linear sRGB. "Y" is relative luminance (Rec. 709 weights). Verdicts compare visible reflectance, which is all an RGB albedo can be: the broadband albedo studies (Dexter, LBNL) include near infrared and are only used for ratios and for dark neutral materials where visible and broadband agree.

Medians used below, from spectraldb: Toronto asphalt roads and lots (n=10) (0.145, 0.134, 0.113); Toronto grass (n=11) (0.117, 0.145, 0.042); Toronto tree foliage (n=4) (0.114, 0.148, 0.054); Toronto concrete sidewalks (n=5) (0.217, 0.188, 0.144); Raleigh rocks (n=14) (0.198, 0.175, 0.125).

### 3.1 Ground, road, rail

| Material | file:line | our linear (sRGB hex), Y | measured reference | verdict | suggested linear |
| --- | --- | --- | --- | --- | --- |
| asphalt | `palette.js:26`, used `roadmesh.js:53` | 0.171 neutral (0x737370), Y 0.171 | fresh 0.043 (PBI Asphalt Fresh, from Ward spectrum #117); aged AC 0.09-0.12 (LBNL-49283); Toronto roads median (0.145, 0.134, 0.113); Berkeley old asphalt #118 V 0.124 | too bright 1.25x, too neutral (measured R/B is 1.28, ours 1.05) | (0.14, 0.13, 0.11) = 0x69655d |
| gravel shoulder | `palette.js:31`, `roadmesh.js:54`, `world.js:173`, `canopy.js:155` | (0.366, 0.275, 0.181) 0xa38f76, Y 0.287 | Raleigh rocks median (0.198, 0.175, 0.125); chip-seal aggregate 0.20 (LBNL-49283); PBI Sand (0.44, 0.386, 0.231) is the bright dry-sand end | too bright 1.4x, too orange (ours R/G 1.33, R/B 2.0; rocks 1.13, 1.6) | (0.23, 0.20, 0.145) |
| line white | `palette.js:32` | (0.694, 0.694, 0.644), Y 0.69 | new street paint V 0.64 (Berkeley #123); worn 0.39 (#124); RAL 9016 traffic white 0.873 | ok (between new and worn) | keep |
| line yellow | `palette.js:33` | (0.584, 0.361, 0.020), Y 0.384 | old yellow street paint (0.505, 0.287, 0.053) V 0.33 (#126); RAL 1023 0.542 | ok | keep |
| rail ballast | `rail.js:58,105` | (0.254, 0.227, 0.188) 0x8a8378, Y 0.23 | Raleigh rocks Y 0.12-0.34, median 0.18 | ok, slightly bright for soot-weathered ballast | optional (0.21, 0.19, 0.15) |
| rail ties, girder, steel | `rail.js:58,105,158` | Y 0.048 / 0.075 / 0.067 | wooden telephone pole V 0.106 (#122); aged redwood 0.087 (#119) | ties dark but plausible (creosote); girder and steel UNVERIFIED | keep |
| slough/lake mud | `slough.js:385` | (0.159, 0.133, 0.093) Y 0.136 and (0.342, 0.296, 0.216) Y 0.30 | wet soil V 0.032 (Raleigh #340); sand 0.357; Dexter tilled soil 0.09-0.11, stubble 0.16-0.17 (broadband) | ok for dry-to-damp mud; a wet edge band at 0.04-0.06 is missing | add a wet band (UNVERIFIED value) |
| alkali salt crust | `slough.js:396` | (0.807, 0.776, 0.687) | PBI Salt color is 1.0 (transparent crystal, not useful); no crust measurement found | UNVERIFIED | keep |
| water body | `lakes.js:42`, `slough.js:240` | (0.023, 0.042, 0.045) x skyTint x 0.5, F0 0.02 | PBI Water IOR 1.3325 gives F0 = 0.0203; body color is turbidity-dependent, no prairie measurement opened | F0 ok; body UNVERIFIED | keep |
| canola ground gap | `palette.js:5`, `world.js:190` | (0.072, 0.063, 0.000) 0x4c4701 | Dexter tilled soil 0.09-0.11 broadband; Yates-Steven vegetative canopy PAR 0.047 | ok (a dark canopy floor); blue 0.000 is below real soil (about 0.05) | blue to 0.01 |
| forest floor | `world.js:174` | (0.025, 0.036, 0.010) 0x2c3519 | wet soil V 0.032 (#340), Y 0.032 | ok | keep |

### 3.2 Vegetation

| Material | file:line | our linear (hex), Y | measured reference | verdict | suggested linear |
| --- | --- | --- | --- | --- | --- |
| ditch grass | `palette.js:6`, `ditchgrass.js:101`, `forage.js:121`, `canopy.js:151` | (0.060, 0.072, 0.005) 0x454c0f, Y 0.065 | Toronto grass median (0.117, 0.145, 0.042) Y 0.13; PBI Grass (0.105, 0.133, 0.041) from spectraldb #01110 and #00633 | too dark 2x (rank grass and thatch justify some of it), blue 0.005 is a pure yellow that real grass never is (B/G 0.29 measured) | (0.08, 0.10, 0.03) = 0x505930 |
| lawn | `world.js:172`, `forage.js:121` | (0.093, 0.138, 0.028) 0x56682f, Y 0.121 | Toronto grass Y 0.13 | ok | keep |
| pasture, sunlit | `palette.js:7`, `roadmesh.js:56` | (0.235, 0.246, 0.058), Y 0.23 | between green grass Y 0.13 and straw Y 0.29 (Raleigh "Straw From Broom" #468 (0.384, 0.273, 0.089)); cured July prairie sits between | ok | keep |
| spring wheat | `palette.js:10`, `cereal.js:110`, `canopy.js:149`, `fartufts.js:47` | (0.133, 0.202, 0.034) 0x667c34, Y 0.175 | green grass Y 0.13; vegetative canopy PAR 0.047 (Yates-Steven, rape); Dexter broadband 0.17 is mostly near infrared and cannot be compared | too bright about 1.4x | (0.093, 0.141, 0.024) = 0x56692b |
| durum | `palette.js:11` | (0.159, 0.216, 0.065), Y 0.193 | same | too bright 1.5x | scale Y to 0.13, keep the bluer hue |
| lentils | `palette.js:12` | (0.254, 0.270, 0.058), Y 0.252 | Qian/Liu 2022 snippet: lentils, peas, canola brighter than wheat and flax (UNVERIFIED, abstract only) | order right; absolute too bright about 1.3x | scale Y to 0.19 |
| peas | `palette.js:13` | (0.078, 0.212, 0.023), Y 0.170 | green grass Y 0.13 | slightly bright | scale Y to 0.14 |
| flax | `palette.js:14` | (0.114, 0.175, 0.065), Y 0.154 | same | slightly bright | scale Y to 0.13 |
| flax bloom | `palette.js:15` | (0.205, 0.275, 0.552), Y 0.280 | no measured blue flower; Raleigh magenta flower #348 V 0.51, buttercup #347 V 0.33 | UNVERIFIED | keep |
| alfalfa/tame hay standing | `palette.js:19`, `forage.js:121`, `fartufts.js:50` | (0.109, 0.195, 0.036), Y 0.165 | green grass Y 0.13 | slightly bright | scale Y to 0.13 |
| hay stubble | `palette.js:20` | (0.323, 0.314, 0.107), Y 0.30 | straw Y 0.29 (#468) | ok | keep |
| windrow | `palette.js:21`, `hay.js:153` | (0.212, 0.178, 0.061), Y 0.177 | between green and straw | ok | keep |
| round bale | `palette.js:22`, `hay.js:212` | (0.434, 0.323, 0.138), Y 0.333 | straw (0.384, 0.273, 0.089) Y 0.29; paper bag #467 Y 0.27 | ok (a little bright and pale-yellow; weathered bales gray) | keep |
| bale net | `palette.js:23`, `hay.js:212` | (0.730, 0.708, 0.631), Y 0.71 | no measured net wrap | UNVERIFIED | keep |
| straw axis, bleached heads | `landcover.js:407`, `canopy.js:157`, `fartufts.js:120` | (0.434, 0.371, 0.138), (0.578, 0.509, 0.216) | straw Y 0.29 | tips (Y 0.50) bright for stalks; UNVERIFIED | cap tips at Y 0.35 |
| canola flower | `palette.js:4`, `canola.js:377`, `world.js:141`, `roadmesh.js:59` | (0.474, 0.352, 0.007) 0xb7a014, Y 0.353 | rape canopy PAR 0.195 at 74% flower cover, extrapolates to about 0.25 at 100% cover (UNVERIFIED linear extrapolation); Raleigh buttercup (0.468, 0.314, 0.0) V 0.33, marigold yellow (0.60, 0.35, 0.0) V 0.39 | ok (photo-measured, matches measured yellow petals) | keep |
| canola bud green | `palette.js:30`, `canola.js:378` | (0.347, 0.361, 0.032), Y 0.334 | no bud measurement; leaves 0.08-0.16 | UNVERIFIED, likely bright | UNVERIFIED |
| canola stalk, pod | `palette.js:28,29` | Y 0.122, 0.164 | green leaves Y 0.08-0.16 (Raleigh leaves #330-344) | ok | keep |
| aspen leaf top | `palette.js:37`, `trees.js:231`, `fartrees.js:78`, `bluffmesh.js:104`, `shelterbelts.js:147` | (0.047, 0.102, 0.018) 0x3d5a24, Y 0.084 | single-leaf tops: Singapore leaf top #1060 (0.069, 0.092, 0.040); Raleigh maple/tree leaves (0.062-0.10, 0.10, 0.012-0.04), Y 0.085-0.09; canopy-scale Toronto foliage Y 0.13-0.15 | ok for a leaf; canopy outer foliage reads brighter (G 0.148) | optional G to 0.12 |
| aspen leaf underside | `palette.js:38`, `trees.js:232` | (0.254, 0.323, 0.122), Y 0.294 | Singapore leaf backs #1061, #1063: (0.227, 0.266, 0.112), (0.25, 0.293, 0.115), V 0.25-0.27 | ok | keep |
| aspen bark | `palette.js:39`, `trees.js:230` | (0.584, 0.584, 0.456), Y 0.575 | every measured bark in spectraldb is V 0.04-0.21 (none aspen; #350-354, #1069-1072, #1094); BOREAS TE-08 has Saskatchewan aspen bark spectra, not read | UNVERIFIED; 3x brighter than any measured bark | try Y 0.40 = (0.40, 0.40, 0.32), then read TE-08 |
| cattails, reeds, sedge | `cattails.js:101`, `slough.js:240,347-367` | Y 0.07-0.16 | green leaves Y 0.08-0.16 | ok | keep |

### 3.3 Buildings, metal, vehicles, animals

| Material | file:line | our linear, Y | measured reference | verdict | suggested linear |
| --- | --- | --- | --- | --- | --- |
| house white siding | `farmyards.js:739` | (0.82, 0.80, 0.74), Y 0.80 | white painted wall V 0.80-0.82 (Singapore #1, #8); RAL 9003 0.845 new; white PVDF steel solar 0.64 (Kriner) | ok new; aged farm siding is lower | keep; weather in shader |
| other house colors | `farmyards.js:739,885` | Y 0.6-0.8 | same | ok | keep |
| barn and elevator red | `farmyards.js:757,860` | (0.43, 0.14, 0.10), Y 0.199 | RAL 3009 oxide red LRV 8.5; Singapore red wall #1058 (0.238, 0.066, 0.067) Y 0.11 | too bright 2x | (0.27, 0.07, 0.05) = 0x8e4b3f |
| chimney brick | `farmyards.js:662` | (0.42, 0.20, 0.15), Y 0.243 | PBI Brick (0.262, 0.095, 0.061) Y 0.13; Toronto red brick #1153 (0.351, 0.130, 0.054), #1138 (0.130, 0.097, 0.074) | too bright 1.9x | (0.30, 0.12, 0.07) = 0x95614b |
| concrete steps, deck, foundation | `farmyards.js:659` (0.56, 0.55, 0.51), `:678` (0.5, 0.48, 0.44), `:371` (0.5, 0.49, 0.46) | Y 0.55, 0.48, 0.49 | PBI Concrete 0.51 (Lagarde; a clean light concrete); outdoor pavements 0.18-0.35, mean 0.26 (LBNL-49283); Toronto sidewalk median (0.217, 0.188, 0.144) | too bright about 2x | (0.28, 0.25, 0.20) = 0x90897c |
| roofs, asphalt shingle | `farmyards.js:645` | 0.065-0.14 | shingle 0.09, bronze PVDF 0.07, built-up roof 0.05 (Kriner) | ok | keep |
| galvanized bins, quonset, sheds (diffuse base) | `farmyards.js:770` (0.36), `:785` (0.42-0.44), `:803` (0.4) | 0.36-0.46 | aged galvanized V 0.22 (Berkeley #130 (0.204, 0.222, 0.219)); Kriner 0.32 at 30 days then rising; mirror and sheen added separately at `:192-266` | too bright 1.3-1.9x on the diffuse term | (0.28, 0.285, 0.29) |
| turbine tower and blades | `palette.js:34`, `turbines.js:199` | (0.578, 0.584, 0.578), Y 0.582 | RAL 7035 LRV 58.34 | ok, exact | keep |
| machinery green | `machinery.js:499` | (0.16, 0.34, 0.14), Y 0.287 | RAL 6001 emerald LRV 13.54 (UNVERIFIED that Deere green maps to it) | too bright about 2x | (0.07, 0.17, 0.07) = 0x4b734b |
| machinery yellow | `machinery.js:499,518` | (0.78, 0.62, 0.12), Y 0.62 | RAL 1018 zinc yellow 63.81 | ok | keep |
| machinery red | `machinery.js:499` | (0.55, 0.12, 0.08), Y 0.21 | Singapore red paint #647 (0.581, 0.063, 0.061) V 0.22 | ok | keep |
| train locomotive red | `trains.js:26` | (0.62, 0.11, 0.08), Y 0.216 | same #647 V 0.223 | ok | keep |
| train hopper colors, potash | `trains.js:24-25` | Y 0.17-0.55 | no source | UNVERIFIED | keep |
| car paint white/gray/red/blue | `cars.js:140-144` | white 0.70, black 0.010, gray 0.26 | already sourced in `cars/` lane 7 (Guenther fits); Berkeley new white paint 0.64 agrees | ok | keep |
| trailer paint | `cars.js:155` | 0.55-0.68 white, aluminum (0.60, 0.61, 0.62) | Toronto aluminum cladding V 0.648 (#1111) | ok | keep |
| tires, rubber | `cars.js:434-437` | 0.03 | PBI Tire 0.023 | ok | keep |
| power pole wood | `powerlines.js:52` | Y 0.068 / 0.125 / 0.236 | wooden telephone pole V 0.106 (#122), (0.117, 0.104, 0.076); aged redwood 0.087 | classes 1-2 ok; weathered gray class 2x bright | class 3 to about (0.13, 0.12, 0.10) |
| conductors, hardware | `powerlines.js:93,146` | Y 0.24-0.32 | aged galvanized V 0.22; aluminum cladding 0.65 | ok | keep |
| cattle black | `cattle.js:29,33` | (0.03, 0.027, 0.025) | brown hair V 0.043-0.056 (#411, #416); black wall 0.045; tire 0.023 | ok | keep |
| cattle red | `cattle.js:30` | (0.2, 0.07, 0.035), Y 0.10 | brown hair (0.077, 0.050, 0.033) V 0.056; red rubber (0.20, 0.072, 0.048) | slightly bright for hair | (0.12, 0.045, 0.025) |
| cattle white face, Charolais | `cattle.js:32,300` | Y 0.63-0.71 | no hide measurement; white paper-like ranges 0.6-0.85 | UNVERIFIED | keep |

### 3.4 Palette cleanup (directive 6)

`palette.aspen` (`palette.js:24`), `skyHorizon` and `skyZenith` (`:40-41`) have no readers (grep over `src/`). `cloudBase` (`:25`) is only a `bridge.js:140` swatch. Delete them in the commit that retunes the palette.

## 4. Cross-cutting findings

1. **Illumination counted twice.** See TL;DR. The suggested albedos above are measured; applying them alone darkens the ground by 10-40%. Plan: write a before/after shot set and the `fields.photos()` metric, apply the new albedos, then raise `sunGain` and `ambientGain` (or a ground-only exposure) until mean ground luminance and the gold share match the photos again. Doing it in the other order hides the effect.
2. **RGB albedo is visible-only.** All broadband studies (Dexter 0.17 for heading wheat, MODIS) include near infrared, where green canopy is bright. Do not use 0.17-0.25 "prairie albedo" as an RGB target: a green canopy is about 0.12-0.13 Y in the visible (Toronto grass, PBI Grass, rape vegetative PAR 0.047). Dark neutrals (asphalt, tires) are the exception, where visible and broadband agree.
3. **Blue channels are too low in the vegetation palette.** Measured grass, foliage, leaves have B/G of 0.25-0.35; `ditchGreen` is 0.07, `canolaGap` 0.0. Low blue makes the ground read as saturated yellow-olive under any sky.
4. **Dust, weathering, hue.** The farmyard shaders already multiply weathering on top of vertex albedos (`farmyards.js:352-396`); bring the base values down before judging the grime.

## 5. GPU Gems and Godot finds, ranked by value to us

Costs are ESTIMATES (UNVERIFIED), against our 120 fps goal at 5120x1440.

| # | Find | Target file | What changes on screen | Effort | Cost ESTIMATE | License |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | GPU Gems 1 ch. 20, Texture Bombing (https://developer.nvidia.com/gpugems/gpugems/part-iii-materials/chapter-20-texture-bombing): jitter a feature inside its grid cell, check the 4 neighbor cells, per-cell priority | `src/roadmesh.js:76-80` (wildflower dots sit dead-center of 0.22 m cells, a visible lattice), `src/ditchflowers.js`, `src/slough.js` salt and mud flecks | Ditch wildflowers and gravel flecks stop lining up in a grid at grazing angles | S | under 0.05 ms (4 extra hashes per road pixel) | text (c) NVIDIA; technique is a decades-old idea, re-derive it |
| 2 | Beer-Lambert depth tint for shallow water, as in Godot "Realistic Water with Traced and Simple Reflection and Refraction (V2)" by smallcableboi (https://godotshaders.com/shader/realistic-water-with-traced-and-simple-reflection-and-refraction-v2/): refracted color times `absorption^(depth x k)` | `src/slough.js:240,276`, `src/lakes.js:42,59` (the body is one constant) | Slough edges show mud and shallows through, brown-green at the rim, dark blue-green in the middle | M (needs a depth from the slough height profile) | under 0.05 ms | CC0 (page statement); the formula is textbook |
| 3 | GPU Gems 1 ch. 25, Fast Filter-Width Estimates (https://developer.nvidia.com/gpugems/gpugems/part-iv-image-processing/chapter-25-fast-filter-width-estimates-texture-maps): box-filtered step and stripe via `BUMPINT`, using `fwidth` instead of the mip trick | siding laps, roof ribs, brick courses, rail ties in `farmyards.js`, `rail.js` (each hand-rolls a distance fade) | Same stripes, fewer ad-hoc fades, no shimmer at 32:9 | S (one helper, then adopt per shader) | neutral to slightly cheaper | text (c) NVIDIA; the formula is in the chapter, re-derive |
| 4 | Foliage translucency from Alex Zucconi's method, Godot "Simple Foliage/Subsurface Scattering Shader" by int_45h (https://godotshaders.com/shader/simple-foliage-subsurface-scattering-shader/): `pow(saturate(dot(V, -(L + N s))), p)` | `src/light.js:19-22` (our transmit is a pow-4 lobe on the view-sun angle only) | Aspen crowns glow from the normal-distorted lobe, not only when looking straight at the sun | S | under 0.03 ms | MIT (page statement) |
| 5 | Triplanar stochastic sampling, Godot "Triplanar Stochastic Terrain Shader" by DevUndead (https://godotshaders.com/shader/triplanar-stochastic-terrain-shader/): skewed triangle grid, hashed offsets, barycentric blend | `src/world.js` ground and `gnoiseNode` fields, if we ever see tiling in noise bands | none today (no textures); only if a noise layer shows repetition | M | under 0.1 ms | MIT |
| 6 | Dirt and wear mask, Godot "Procedural Dirt or Swamp" by George_AR (https://godotshaders.com/shader/procedural-dirt-or-swamp/): two triplanar noise octaves, down-facing mask, dirt color (0.72, 0.65, 0.52) | `src/farmyards.js:352-396` grime, `src/cars.js:444` dust | only if the current grime reads flat up close; ours already weathers | S | under 0.03 ms | CC0 |
| 7 | GPU Gems 3 ch. 24, The Importance of Being Linear (https://developer.nvidia.com/gpugems/gpugems3/part-iv-image-effects/chapter-24-importance-being-linear) | audit only | none: our pipeline already linearizes hex and encodes sRGB once in `grade.js`; this lane confirmed it | none | none | page states no license |
| 8 | GPU Gems 1 ch. 1, Effective Water Simulation (https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models): Gerstner sum of sines | `src/lakes.js` ripples | little: our open water is small ponds; the afl_ext drag-wave note in `docs/research/buildings/02-procedural-materials.md` fits better | M | n/a | text (c) NVIDIA |
| 9 | GPU Gems 2 ch. 1, Toward Photorealism in Virtual Botany (https://developer.nvidia.com/gpugems/gpugems2/part-i-geometric-complexity/chapter-1-toward-photorealism-virtual-botany): per-clump tints, ground-normal lighting, planting-time shadow rays | already done in `plant/canopy.js`, `treeshadow.js` | nothing new | none | none | text (c) NVIDIA |
| 10 | Godot Wood Planks, flynsarmy (https://godotshaders.com/shader/wood-planks/, CC0, wood (0.564, 0.356, 0.192) gap (0.353, 0.176, 0.07)) and Procedural Grain Wood, arlez80 (https://godotshaders.com/shader/procedural-grain-wood-shader/, MIT) | `farmyards.js` elevator board siding, `powerlines.js` poles | none that our lap siding lacks; the per-plank random offset and darkness are the same trick | S | n/a | CC0 and MIT |

Skipped, with reasons: GPU Gems 1 ch. 18 Spatial BRDFs (per-texel lobes, needs textures; the page says it does not address aliasing at distance), GPU Gems 2 ch. 12 tile-based texture mapping (Wang tiles of textures), GPU Gems 2 ch. 28 mip measurement (texture streaming), GPU Gems 2 ch. 16 atmospheric scattering (superseded by our Hillaire LUT sky), GPU Gems 3 ch. 16 (already in `light.js`). Godot Shaders: searches for corrugated and gravel returned no results; "rust" and "metal" returned only stylized or unrelated shaders; the water, grass and sky listings are toon or 2D and add nothing over what we already draw. Automotive Paint (https://godotshaders.com/shader/automotive-paint/, CC0, ChefC: flake texture plus clearcoat plus a Fresnel albedo blend) is covered by our lane 7 material table. "Water with foam and depth" (MIT) needs scene depth and our prairie has no surf.

## 6. Open gaps (filed, not fixed)

- BOREAS TE-08 aspen bark spectra (Saskatchewan, 1994): documentation read, data files not located (`data.ornldaac.earthdata.nasa.gov/public/boreas/TE/te08bopt/comp/TE08_Bark_Optic.txt` is the readme only). Pull them to settle `aspenBark` and `aspenLeaf`.
- Field canola, flax and lentil visible reflectance: no open source found. Yates and Steven is the only canola number. The Liu et al. 2022 paper (doi 10.1016/j.jenvman.2021.113938) may have crop albedos; full text not read.
- Cured prairie grass and hay: only a broom-straw sample. ECOSTRESS or USGS splib07 dry-grass spectra would settle `pasture`, `nativeGrass`, `hayStubble`; we did not pull them.
- Barn paint after chalking, hide color of Hereford and Charolais, train hopper paint, line paint under beads: no measurements.
- The coupled recalibration in section 4, item 1.
