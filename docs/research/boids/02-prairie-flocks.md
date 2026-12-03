# Which birds flock over a Saskatchewan July prairie, and how

Scope: species by species, which birds form flocks over the fields, sloughs, and roads of southern Saskatchewan in July
(and into August to October if the world clock moves), what each flock looks like, and what a GPU boids simulation
with live sliders must therefore reproduce. Lane 02 of the boids research. Reads on top of
`docs/research/birds/01-prairie-birds.md` (July species, closed-form flight) and `docs/research/wetlands/01-waterfowl.md`
(slough ducks); those findings are not repeated here except where they are the only source we have.

Tags: **OPENED** = we fetched the page or PDF and read the figure. **SNIPPET** = from a search-result summary only, no
page read. **UNVERIFIED** = our estimate or recollection, no source in hand. Access note: Cornell's All About Birds
returned HTTP 403, Birds of the World is paywalled (only its intro paragraph loaded), Blue Jay journal PDFs were blocked
by a bot filter, and the SORA scans redirected away. So no Cornell, Birds of the World, eBird, or Saskatchewan
Breeding Bird Atlas figure is OPENED. Where we found nothing, the entry says so; nothing is invented. Wikipedia and
Audubon pages are used for wingspans and gross behavior and are thin; treat their behavior lines as orientation, not
measurement. Wingbeat rates and cruise speeds are again the weakest column.

## 1. Top findings

Flock physics (what any boids model of these birds should match):

1. **European starling flocks, the best-measured flocks in the literature.** Ballerini et al. filmed ten winter
   display flocks over Rome: 448 to 2,631 birds, density 0.04 to 0.8 birds per m3, mean nearest-neighbor distance
   0.68 to 1.51 m, flock speed 6.9 to 15.2 m/s, and flocks are thin sheets with aspect ratios of 1 : 2.8 : 5.6 (the
   shortest axis lies nearly vertical). Birds keep a hard-core exclusion distance of 0.19 m (center to center
   about 0.38 m, equal to a wingspan, 0.4 m). Caveat: winter, one city, display flocks, not July transit flocks.
   OPENED: https://arxiv.org/pdf/0802.1667 (Ballerini et al., Anim. Behav. 2008, "An empirical study of large,
   naturally occurring starling flocks").
2. **Interaction is topological: each starling follows about 7 neighbors, not all within a radius.** Result from the
   PNAS 2008 field study. SNIPPET (search summary of the abstract: "six to seven" neighbors, 7 plus or minus 1.5
   across 22 events): https://pmc.ncbi.nlm.nih.gov/articles/PMC2234121 . It keeps the flock together through the
   density changes a predator causes, which is why it is the right neighbor rule for a boids pass.
3. **A turn travels through the flock as a wave of 10 to 20 m/s with almost no damping.** Attanasi et al. tracked
   12 turning flocks at 170 Hz: the turn starts with a few birds, spreads at a "sound" speed of 10 to 20 m/s
   (varies by flock; faster in more ordered flocks), and each bird's lag behind its neighbor is about 25 to 100 ms.
   Wingbeat of a starling in that data: about 10 Hz. Flocks in that run: up to N = 176 birds in the example.
   OPENED: https://arxiv.org/pdf/1303.7097 . This is the number to put on a "turn propagation speed" slider.
4. **Shorebird flocks keep roughly one wingspan of lateral spacing, in compound V shapes.** Corcoran and Hedrick
   filmed 18 flocks of 189 to 1,039 dunlin, dowitchers, avocets, and godwits: mean lateral spacing 1.04 wingspans
   (0.88 to 1.24), median nearest-neighbor distance 0.8 m (dunlin) to 1.8 m (godwit), modal alignment angle 33.7 to
   51.8 degrees (mean 41.2), airspeed about 7.6 m/s (dunlin) to 9.6 m/s (godwit), modeled wingbeat 6.6 to 8.8 Hz,
   and no wingbeat synchronization. Caveat: these are migration or wintering flocks filmed at a few seconds each, and
   the airspeeds are low against radar figures (finding 5). OPENED: https://pmc.ncbi.nlm.nih.gov/articles/PMC6548498
5. **Airspeed by group, from radar:** 138 species, 8 to 23 m/s overall. Ducks and geese 15 to 20 m/s, diving ducks
   fastest (several above 20, to 23), cranes about 15, birds of prey and gulls at the lower end, songbirds low
   to middle; per-species values are in the paper's Protocol S1, which we did not reach. OPENED (group ranges only):
   https://pmc.ncbi.nlm.nih.gov/articles/PMC1914071 (Alerstam, Rosen, Backman, Ericson, Hedenstrom 2007, PLoS Biol.).
6. **Starling transit speed 60 to 80 km/h (17 to 22 m/s) on migration, with rapid wingbeats alternating with brief
   glides**, and a "whooshing" flock sound audible hundreds of meters off. OPENED (Wikipedia, so low weight):
   https://en.wikipedia.org/wiki/Common_starling . A radar record shows the same flap-and-rest alternation for a
   single starling, with no Hz value: https://ntrs.nasa.gov/api/citations/19720017422/downloads/19720017422.pdf (OPENED).
7. **Predator response is a menu of collective maneuvers, not one.** Storms et al. 2019 (182 hunting sequences at two
   Rome roosts, falcons on 20,000 and 60,000 starlings) catalog seven escape types (795 collective events, 210 attacks), including blackening (flock darkens, most common, N = 289),
   flash expansion (rapid dilation, only ever after an attack, more likely after fast attacks from above), wave
   (pulses crossing the flock, 3.5 s long with about 2.9 pulses 0.86 s apart, more likely after medium-speed attacks),
   split, flock dilution, and vacuole (rarest, N = 5). Flocks stayed whole after 78.3% of flash expansions. Attacks came from above 121 times, the side 36, below 18. OPENED:
   https://pmc.ncbi.nlm.nih.gov/articles/PMC6404399 . Procaccini et al. 2011: agitation waves start at the predator's
   position and always travel away from it, at about 13.4 m/s (SNIPPET, quoted second-hand), and correlate with lower
   predation success: https://research.buaa.edu.cn/en/publications/propagating-waves-in-starling-sturnus-vulgaris-flocks-under-preda/
   Zoratto et al. 2010, 328 falcon sequences, 23.1% overall success, surprise attack most successful (SNIPPET, same search).
8. **The small falcon and the harrier hunt differently, so the flock reaction should differ.** Merlins "fly fast and
   low, typically less than 1 m above the ground, using trees and large shrubs to take prey by surprise", capture most
   prey in the air by tail-chasing startled birds, hunt in pairs with one flushing for the other, and take larks,
   pipits, finches, sparrows (OPENED, https://en.wikipedia.org/wiki/Merlin_(bird)). Northern harriers hunt by
   surprise "flying low to the ground", hugging the contours, long wings in a shallow V, and take sparrows, larks,
   pipits, small shorebirds, and young waterfowl (OPENED, https://en.wikipedia.org/wiki/Northern_harrier). A Merlin
   recording shows a flock of about 50 flushing as it approached, and a Raptor Research note says a Merlin attacked a
   blackbird flushed by a Swainson's hawk (SNIPPET: https://macaulaylibrary.org/asset/82458711 and
   https://sora.unm.edu/sites/default/files/journals/jrr/v025n04/p00127-p00131.pdf). Blackbirds and swallows
   sometimes chase hawks and eagles; mobbing is "the most frequently observed overt antipredator strategy" and is
   most intense on breeding grounds (OPENED: https://web.stanford.edu/group/stanfordbirds/text/uessays/uMobbing.html).
   In a North Dakota sunflower drone study, blackbird flocks were no flightier after threatening playback (p = 0.988)
   but first flushed at larger distances, and larger flocks flushed earlier (OPENED poster text, p-values only:
   https://www.sunflowernsa.com/uploads/178/2_noahwilson.pdf).
9. **Vehicles: birds flush at a distance set by the road's speed limit, not the car's speed.** 134 flight-initiation
   distances from 21 species in France at 20, 50, 90, and 110 km/h limits: distance rose with the posted limit,
   car speed had no effect (p = 0.219), heavier species and birds on the road flushed farther, autumn and winter
   flushed farther than spring and summer. OPENED: https://pmc.ncbi.nlm.nih.gov/articles/PMC3971678 . One figure
   from the same study, about 75 m at a 110 km/h limit, is SNIPPET only. No Saskatchewan or blackbird-specific
   number found. For pelicans the only data: on two Saskatchewan lakes they "became attentive but did not flush or
   move away unless directly approached" by humans (OPENED, quoting prior work: Gaudet and Somers,
   https://benthamopenarchives.com/contents/pdf/TOOENIJ/TOOENIJ-7-1.pdf).

Season and place (what is actually in the sky in July):

10. **Blackbird flocks: July is parents and fledglings; the big flocks come mid-August to harvest.** Red-winged
    blackbird flight is "Direct Flight, Undulating"; nonbreeding flocks gather in farm fields, pastures, feedlots,
    often mixed with other blackbirds and starlings, and "sometimes roost in huge concentrations" (OPENED, Audubon:
    https://www.audubon.org/field-guide/bird/red-winged-blackbird). Sunflower damage in the Dakotas runs mid-August to
    harvest and is worst within about 5 miles of roosts (SNIPPET, USDA APHIS summary, not reopened). Day roosts sit in
    sunflower fields and night roosts in cattail marshes, with morning departures and evening arrivals recorded by
    acoustic units; the roost study ran September to November, and most blackbirds had left night roosts by 29 October to
    3 November (OPENED poster text: https://sunflowernsa.com/uploads/161/3.michellestagl.pdf). Resident birds gather in
    wetlands after nesting as molt begins in July (SNIPPET, 1965 southern roost study, https://sora.unm.edu/sites/default/files/journals/wilson/v077n03/p0217-p0228.pdf).
    So for late July: tens to low hundreds, from our July estimate in 01 finding 3; for fall: thousands.
11. **Starling juveniles appear in flocks in summer; the classic murmuration is autumn and winter.** Juveniles are
    "seen in flocks in summer" (OPENED, Audubon: https://www.audubon.org/field-guide/bird/european-starling);
    "immense flocks" in fall and winter (same page). In a midwestern study juvenile flocks formed in late June and
    flocks then dipped through July, possibly from molt (SNIPPET, Illinois paper, not Canadian prairie). No Saskatchewan
    July starling flock size found.
12. **Franklin's gulls: colonies on prairie lakes, aerial insect feeding, and an early exit.** Wingspan 85 to 95 cm;
    colonial in marsh and prairie lakes; "feed aerially on swarming insects" in breeding season (OPENED, Wikipedia:
    https://en.wikipedia.org/wiki/Franklin%27s_gull); follows plows in farm fields (Audubon, from 01 finding 11).
    Burger's banding study (Agassiz refuge, Minnesota) has juveniles leaving the colony between 5 and 23 July, most
    before 12 July, mostly moving south (SNIPPET: https://sora.unm.edu/sites/default/files/journals/jfo/v043n04/p0267-p0275.pdf).
    The Canadian Wildlife Service survey of Prairie colonies was done in July, after fledging (SNIPPET,
    https://publications.gc.ca/collections/collection_2015/ec/CW69-5-504-eng.pdf; the fetch returned only an archive
    notice). Inference: Franklin's gulls over a Saskatchewan July field are real but the fledged-juvenile peak at
    colonies is early July; by late July they are dispersing (UNVERIFIED for Saskatchewan).
13. **American white pelicans have boomed in Saskatchewan, and July is feeding season far from the colony.**
    Provincial breeding pairs rose from about 4,500 in the mid-1970s to over 30,000 in 2006; Last Mountain Lake held
    about 1,600 nesting pairs in 2007 (OPENED: Gaudet and Somers 2014,
    https://benthamopenarchives.com/contents/pdf/TOOENIJ/TOOENIJ-7-1.pdf). Their lake counts 16 May to 7 August 2007:
    Last Mountain Lake 0 to 519 pelicans, median 200; Buffalo Pound Lake (no colony, foraging birds all spring and
    summer, near Regina) 0 to 72, median 20. Most pelicans sat within 0.5 km of shore, in shallow water. Elsewhere,
    pelicans "routinely fly 50 to 100 km from their nesting islands to feed", up to 50 km/h, and nocturnal foraging is
    common in the breeding season, so daytime travel can use thermals (OPENED, B.C. species account:
    https://www.env.gov.bc.ca/wld/frpa/iwms/documents/Birds/b_americanwhitepelican.pdf). Pelicans
    soaring between foraging and breeding sites fly mainly in the middle of the thermal layer; pelicans wandering near
    feeding water stay in the lower layer; they start soaring as soon as conditions allow (OPENED abstract, Shannon et
    al. 2002, Condor 104: https://personal.ems.psu.edu/~young/hp/abstract/con2002.htm). Feeding birds line up to drive
    fish toward shallows; wingspan 2.5 to 2.9 m; "flap/glide, soaring, formation flying" (OPENED, Audubon:
    https://www.audubon.org/field-guide/bird/american-white-pelican).
14. **Pelican formation flight saves energy, which is why they fly in lines low over water.** Great white pelicans
    trained to fly in V: trailing birds beat their wings at lower frequency than a leader or a solitary bird, with
    about 11 to 14% energy saving, from Weimerskirch et al. 2001 (SNIPPET, secondary summary:
    https://link.springer.com/article/10.1038/35099670; a different pelican species). Brown pelicans gain about 49%
    drag reduction when gliding in ground effect, and flap and glide in formation (SNIPPET, Hainsworth 1988,
    https://cob.silverchair.com/jeb/article-pdf/135/1/431/3283256/jexbio_135_1_431.pdf).
15. **Wilson's phalarope staging is a mid-July event in the Great Basin, and Saskatchewan is small and late.** The
    2019 to 2020 coordinated survey: peak counts in mid-July (337,698 at Great Salt Lake, 11 to 17 July 2019), few
    Wilson's phalaropes at Chaplin Lake in June or early July (18 or fewer), and a 2020 Chaplin peak of 370 on 7
    August. Females arrive at staging lakes first (mid-June historically). OPENED:
    https://www.southbayrestoration.org/sites/default/files/documents/phalaropes_staging_sites_report_final.pdf .
    Wilson's phalaropes feed by spinning on the water (35 to 38 cm wingspan; OPENED, Wikipedia). Takeaway: tight
    phalarope clouds are real in Saskatchewan but only hundreds, and mostly August on saline lakes, not July sloughs.
16. **Killdeer and other plovers: adults leave breeding areas after mid-July, migration peaks August to September.**
    Killdeer feed "almost exclusively in fields" with short vegetation, cattle, or standing water, and forage at night
    under a full moon outside the breeding season; wingspan 59 to 63 cm (OPENED, Wikipedia:
    https://en.wikipedia.org/wiki/Killdeer). Yellowlegs and peeps: we found no Saskatchewan July flock size
    (UNVERIFIED; adult shorebirds do begin southbound in early July, from our knowledge, not sourced here).
17. **Swallows: colonial species feed far from the colony and meet at dusk.** Cliff swallow colonies reach over 2,000
    nests, forage "high (usually 50 m or higher)" over fields and marshes, up to about 10 miles from the colony, and
    return at dusk "in a tightly coordinated flock overhead" that can "appear as one large organism" (OPENED:
    https://en.wikipedia.org/wiki/Cliff_swallow). Bank swallow: quick, jerky flight, wingspan 26.5 to 29 cm,
    colonies of a dozen to many hundred pairs, nightly roost counts "increase enormously" in August (OPENED:
    https://en.wikipedia.org/wiki/Bank_swallow). Barn and tree swallow (low foraging, flap-glide, wire rows, tree
    swallow premigratory flocks) stay as in 01 findings 6 to 8. These are loose foraging aggregations, not aligned flocks.
18. **Canada geese cannot fly from late June through July.** The molt takes about six weeks and the synchronous loss of
    flight feathers keeps them on or near large water, wary of people (OPENED, a popular-press page, low weight:
    https://www.birdsoutsidemywindow.org/2023/06/14/canada-geese-cant-fly-in-july/ ; the Canadian handbook says
    four to six weeks, SNIPPET). Parents lead goslings in a line; crèches form (OPENED, Wikipedia). Flying geese are
    therefore a late-August onward feature: V formation, front bird rotated because it spends the most energy (OPENED,
    https://en.wikipedia.org/wiki/Canada_goose ). Canada goose wingbeat 2.6 per second from one old low-flying
    observation (SNIPPET: https://sora.unm.edu/sites/default/files/journals/condor/v050n04/p0148-p0151.pdf).
19. **Sandhill cranes are a fall spectacle in Saskatchewan, not a July one.** "The large migrant flocks which are so
    visible, particularly in the fall" stop at the Quill Lakes and Last Mountain Lake; a rare breeder at scattered
    marshes (OPENED: https://esask.uregina.ca/entry/cranes.html). Up to 50,000 at Last Mountain Lake at peak, 10,000
    gathered there on 29 August in an old record (SNIPPET: https://datazone.birdlife.org/site/factsheet/last-mountain-lake-national-wildlife-area-iba-canada/text
    and a Blue Jay note). Non-breeders and juveniles roam in nomadic flocks until paired (OPENED, Wikipedia:
    https://en.wikipedia.org/wiki/Sandhill_crane ); cranes soar on thermals for hours; wingspan 1.65 to 2.3 m.
20. **Snow geese: ruled out for July.** They breed north of the timberline in the Arctic from late May to mid-August
    (OPENED: https://en.wikipedia.org/wiki/Snow_goose ). Their Saskatchewan passage is autumn; that page gives no dates,
    so the September to October window is UNVERIFIED. Wingspan 135 to 165 cm.
21. **Brown-headed cowbirds feed in flocks and commute to roosts.** A Forest Service summary has cowbirds commuting up
    to 6.7 km to feeding sites, flocks up to 30 at feeding areas, and breeding-season roosts in woodland or cattail
    marshes in the northern Great Plains (SNIPPET: https://www.fs.usda.gov/database/feis/animals/bird/moat/all.html).
    They follow grazing animals; wingspan 36 cm (OPENED, Wikipedia). Brewer's blackbirds forage in shallow water and
    fields, flock outside nesting, and follow vehicles plowing fields to catch the insects it turns up; wingspan 39 cm
    (OPENED, Wikipedia: https://en.wikipedia.org/wiki/Brewer%27s_blackbird). Common grackles: wingspan 36 to 46 cm,
    nest in colonies, a group is a "plague"; we found no flock-size or roost data (OPENED, Wikipedia).
22. **Mourning doves and horned larks: not flock sources in July.** Mourning dove wingspan 37 to 45 cm, "capable of
    speeds up to 88 km/h", wings whistle on takeoff and landing, communal roosts outside the breeding season (OPENED,
    Wikipedia: https://en.wikipedia.org/wiki/Mourning_dove). Horned larks: 30 to 34 cm wingspan, open ground including
    farmland and prairie (OPENED, Wikipedia). Neither page gives flock size or season. Sky-line placement of doves on
    wires is in the closed-form pass anyway; we treat both as UNVERIFIED for flock behavior and leave them out.

## 2. Per species

Cruise speeds and wingbeat rates are from the findings above when tagged; otherwise they are our placeholders
(UNVERIFIED) and each should be a slider. "Altitude" is height above ground. Finding numbers in brackets.

**Red-winged blackbird.** July: parents and fledglings, small groups; flocks of tens to low hundreds late July;
thousands by mid-August (10). Wingspan 31 to 40 cm. Undulating flap-bound; wingbeat about 10 to 14 Hz (UNVERIFIED;
starling is 10 Hz, finding 3). Altitude 1 to 20 m; transit 12 to 16 m/s (UNVERIFIED). Formation: loose cluster in
transit, dense and shape-shifting when pressured (7). Takes off in a body when a Merlin shows (8). Roosts in cattail
marshes at dusk; day roosts in sunflower or other crop fields from August (10). Over the grain and cattail margins of
sloughs; distance to roost under about 8 km (5 miles) is where damage concentrates (10).

**Yellow-headed blackbird.** Marsh nester; feeds in flocks after breeding, often mixed with other blackbirds, in a
"rolling" formation where rear birds leapfrog to the front (01). Wingspan 42 to 44 cm. Roosts in cattails and
bulrushes. Over wet margins and grain. No flock size found for July (UNVERIFIED). Same maneuver set as red-wings.

**Brewer's blackbird.** Wingspan 39 cm. Feeds in short grass, shallow water, and behind plowing vehicles (21);
flocks outside nesting; follows tractors and mowers as an insect source, so it is the right blackbird for a "field
cluster behind a machine". Flock size not found (UNVERIFIED).

**Common grackle.** Wingspan 36 to 46 cm; keel-tailed in flight; colonial nester; the largest blackbird in a mixed
flock. No Saskatchewan flock data found (21). Treat as a bigger, slower red-wing (UNVERIFIED).

**Brown-headed cowbird.** Wingspan 36 cm. Small feeding flocks (up to 30) at feedlots, pastures, grazing livestock;
commutes up to 6.7 km to feed; roosts in woodland or cattails (21). Join mixed flocks in fall (Wikipedia).

**European starling.** Wingspan 31 to 40 cm. Juveniles flock in summer; large flocks and murmurations are fall and
winter; transit 17 to 22 m/s, display flocks 7 to 15 m/s, wingbeat about 10 Hz, flap and glide (1, 3, 6, 11). In
July over prairie, expect juvenile flocks of tens to a couple of hundred around farmyards, pastures, and cut hay
(UNVERIFIED). Formation: topological k of about 7, thin sheet, hard-core 0.4 m (1, 2). Falcon response is the best
documented of any species here (7). Roosts in cattails and trees at dusk; no July prairie roost size found.

**Franklin's gull.** Wingspan 85 to 95 cm. Colonial on prairie lakes; follows plows, catches swarming insects
in the air, hovers (12; 01 finding 11). Field flocks of 10 to 200; altitude 2 to 30 m over fields, higher when
catching insects, and "buoyant" flap-glide (UNVERIFIED, 01). Cruise about 8 to 12 m/s (UNVERIFIED; a gull page gives
a most efficient loiter speed of about 22 mph = 9.8 m/s, OPENED: https://web.stanford.edu/group/stanfordbirds/text/essays/How_Fast ).
Wingbeat about 3 to 4 Hz (UNVERIFIED). Roost: on water at dusk (UNVERIFIED). Reaction: flushes as a unit; no sourced
data. Land cover: grain, hay, summerfallow, and mown fields near prairie marshes (UNVERIFIED for July).

**Ring-billed and California gulls.** Wingspan of ring-billed 105 to 117 cm (OPENED, Wikipedia); it gathers in large groups at
parking lots, beaches, and feeding sites; California gull was not researched; no flocking data and no Saskatchewan July figure found. A Manitoba ring-billed study
puts a maximum foraging radius near 45 km (SNIPPET, Dog Lake). Treat as the "big white gull" variant of the
Franklin's flock when the world has a lake shore (UNVERIFIED); not worth separate modeling.

**Swallows (barn, tree, cliff, bank).** Loose foraging aggregations at insect hotspots (17; 01 findings 6 to 8).
Barn 32 to 34.5 cm, about 11 m/s, 2.5 to 8.5 Hz, 0.5 to 3 m up (01). Cliff swallows forage at 50 m and above, to about
10 miles from colony, and return at dusk as one coordinated cloud (17). Bank 26.5 to 29 cm, jerky flight (17). Late
July to August: families to premigratory wire rows, and nightly roost gatherings that "increase enormously" in
August (17). Over water, ditches, hay, and road verges. Reaction: mob hawks (8); no vehicle data beyond that
they follow tractors and people (01).

**Killdeer, yellowlegs, peeps.** July: killdeer in small groups in short-grass fields (16); adult shorebirds migrate south
from July (UNVERIFIED), small flashing flocks at slough mud and field puddles; peeps and yellowlegs mostly August
(UNVERIFIED). When they flock: 7 to 10 m/s filmed airspeed, 6.6 to 8.8 Hz, lateral spacing about 1 wingspan (4).
Takeoff: explosive, calling; killdeer wingspan 59 to 63 cm. Altitude 3 to 30 m (UNVERIFIED).

**Wilson's phalarope.** 35 to 38 cm wingspan. Spin-feeding in tight groups on saline lakes; Saskatchewan counts
small in July (18 or fewer at Chaplin by early July) and up to 370 by 7 August in 2020 (15). Rapid-wingbeat direct
flight (OPENED, Audubon). Tight flocks lift together, circle low, and drop back onto the water.

**Mallard, teal, other ducks.** Small groups, pairs to a dozen, in July mostly hens and broods, drakes flightless (01
finding 12, wetlands/01-waterfowl). Cruise 15 to 20 m/s by group (5); GPS migratory medians mallard 82.5 km/h
(23 m/s), pintail 79 km/h, gadwall 70.6 km/h, cinnamon teal 63.5 km/h (SNIPPET: https://www.publish.csiro.au/WR/fulltext/WR19028);
hunting sources put sustained teal at about 30 mph (13 m/s) (SNIPPET). Wingbeat 4 to 9 Hz (UNVERIFIED; one wind-tunnel
teal paper exists, not opened). Altitude 10 to 50 m. Formation: line, loose V, or tight blob for teal (UNVERIFIED).
Mallards do not outrun a car well: a 2024 test found delayed margins of safety as speed rose (SNIPPET).

**Canada goose.** Wingspan 127 to 185 cm. Flightless late June to July (18): not a flying flock in July. From late
August, V or line of 5 to 50 at 30 to 100 m to feed on stubble and roost on water, speed 15 to 20 m/s (5), wingbeat
about 2.6 Hz (18, one observation). Families walk in line in July (18). Leaders rotate (18).

**American white pelican.** Wingspan 2.4 to 3 m. Colonies on lakes (Last Mountain, about 1,600 pairs in 2007, OPENED; Redberry, 1,060 pairs in 1996, SNIPPET: https://datazone.birdlife.org/site/factsheet/redberry-lake-iba-canada/text ); July is
feeding season, 50 to 100 km from colony or at lakes like Buffalo Pound (13). Daytime thermal soaring in the middle of
the thermal layer when going cross-country, a lower wandering flight near feeding water; lines and Vs low over water
or high in thermals (13, 14). Speed up to 50 km/h = 14 m/s (13). Wingbeat slow, about 1.5 to 2.5 Hz (UNVERIFIED).
Group sizes: 5 to 60 in flight (UNVERIFIED), hundreds at a lake (13). Lands and takes off on water, with a run
across it. Reaction to boats: attentive, not flushed unless approached (9, 13). Over lakes, large sloughs, and
open thermals above grain land; nocturnal foraging means dawn and dusk transits to feeding water (13).

**Sandhill crane.** Fall feature (19). Wingspan 1.65 to 2.3 m; thermal soaring in kettle spirals; fall flocks of
hundreds to thousands, V or loose line, evening roost flights to shallow water (19; UNVERIFIED for formation angle and
Saskatchewan roost times). Cruise about 15 m/s (5). Reaction: wary of vehicles in fields (UNVERIFIED).

**Snow goose.** Ruled out for July (20); fall V's of hundreds to thousands, September to October (UNVERIFIED).

**Horned lark, mourning dove.** Not flocks in July (22); doves sit on wires in pairs and small groups and fly
fast and direct with whistling wings; larks flush from gravel roadsides in small family groups. Both UNVERIFIED.

## 3. Calibration table (for the boids sliders)

| Flock type | Species | N in July | Altitude | Cruise (m/s) | Wingbeat Hz | Spacing | Tag |
|---|---|---|---|---|---|---|---|
| Mixed passerine sheet | red-winged, Brewer's, starling, grackle, cowbird | 20-150; 100-500 by mid-Aug | 3-25 m | 12-16 transit, 7-15 display | about 10 (starling), 10-14 guess | NN 0.7-1.5 m, hard core 0.4 m | speed, Hz, NN, hard core OPENED (starling); rest UNVERIFIED |
| Insect-hunting aggregation | swallows | 2-30 | 0.5-3 m barn; to 50 m cliff | about 11, burst 20 | 2.5-8.5 | no alignment | OPENED (01) / SNIPPET |
| Tight wader flash flock | killdeer, peeps, phalaropes | 10-100 early July; hundreds by August | 3-30 m | 7-10 filmed, to 15-20 by radar | 6.6-8.8 | 1 wingspan lateral | OPENED (4, 5); N UNVERIFIED |
| Field gull cloud | Franklin's | 10-200 | 2-30 m | 8-12 | 3-4 | loose, wingspan 85-95 cm | wingspan OPENED; rest UNVERIFIED |
| Soaring and line flock | white pelican | 5-60 per group | 100-1000 m thermal; 1-10 m over water | up to 14 | 1.5-2.5 | wing-tip to wing-tip, V angle about 40 (shorebird measurement, applied as a guess) | speed OPENED; rest UNVERIFIED |
| Waterfowl line | ducks (July), geese (from late Aug) | 2-12 ducks; 5-50 geese | 10-100 m | 15-20 | 4-9 duck; about 2.6 goose | line or V | group speed OPENED; rest UNVERIFIED |
| Crane kettle and line | sandhill | hundreds to thousands (fall) | 100-1000 m | about 15 | 2-3 | kettle in thermals | cruise OPENED (group); rest UNVERIFIED |

## 4. Late summer into fall (if the world clock moves)

Our best dated sequence, with tags: early July, juvenile starlings and Franklin's gull juveniles dispersing (11, 12;
SNIPPET); mid-July, adult shorebirds and Wilson's phalaropes peak at staging lakes (15; OPENED, Chaplin small); late
July, Canada geese regain flight (18; SNIPPET for end of July, OPENED for "late June until August"); August, swallow
roosts "increase enormously" (17), killdeer migration builds August to September (16), phalaropes to 370 at Chaplin
by 7 August (15), blackbird flocks hit crops from mid-August (10), cranes begin gathering at Last Mountain Lake, with
10,000 on 29 August in an old record (19), pelicans migrate south "by September or October" (13, OPENED Wikipedia:
https://en.wikipedia.org/wiki/American_white_pelican ); September to November, blackbird night roosts in cattails
and day roosts in sunflowers (10), starling murmurations from September (01 finding 4), snow goose and crane
passage (19, 20; UNVERIFIED dates). Dawn and dusk are the active times for foraging flights and roost commutes
(10, 13, 17); no Saskatchewan roost departure time (minutes before or after sunset) was found.

## 5. For fields

**Which flocks to simulate (rank by visual payoff, then cost):**

1. **Mixed blackbird and starling "transit sheet."** Always present in July in small numbers, grows through August,
   the only flock type with a real predator-response literature, and the one that gives the shape-shifting a driver
   notices. Pair it with a dusk roost stream to cattail sloughs and a daytime feeding cluster in a hayfield or stubble
   (UNVERIFIED as to July sizes).
2. **American white pelicans, kettle and line.** Visible from kilometers: 2.4 to 3 m span, white with dark trailing
   edges; a handful of birds reads where 100 blackbirds would not. Population is booming in Saskatchewan (13). Two
   sub-types: a midday thermal kettle (circling, rising, then streaming off), and a low V or line over a lake at dawn
   or dusk (ground effect, 14).
3. **Franklin's gull field cloud**, white against green and gold, with an insect-catching hover. Needs a machine or a
   mowed field as an attractor; with no machinery yet, anchor it to hay cut (Swainson's hawks follow the same, 01).
4. **Shorebird or phalarope flash flock** over a slough margin: small N, high visual drama if the bird shading
   flips on the turn. Honest limit: July numbers are small and most of the effect is August (15).
5. **Sandhill crane and goose V's** only if the clock reaches late August onward (18, 19).

Swallows, doves, and larks stay in the closed-form birds pass; swallows lack the alignment that boids add.

**Boid parameters, with real values to start from (our design numbers where marked):**

- Neighbor rule: topological, k = 7 (2), not a radius. Use this for the sheet and the wader flock.
- Separation: hard-core 0.4 m center to center for starling-sized birds (1). Rendering at this scale is below one
  pixel past a few hundred meters, so scale separation up visually with a "visual exaggeration" slider (design).
- Nearest-neighbor target: 0.7 to 1.5 m (1) for the sheet; 0.8 to 1.8 m, about one wingspan lateral (4), for waders.
- Cruise: sheet 12 to 16 m/s transit, 7 to 15 m/s display (1, 6); waders 8 to 10 m/s (4); pelican up to 14 m/s
  (13); ducks 15 to 20 m/s (5).
- Wingbeat: starling 10 Hz (3), flap-and-bound, with per-bird phase random and no synchronization (waders show
  none, 4). Blackbird and gull Hz are placeholders.
- Turning: bank-limited turning, with bank 45 to 60 degrees giving a turn radius of about v^2 / (g tan bank), so
  about 15 to 25 m at 14 m/s and 45 degrees (our physics; slider for max bank).
- Turn propagation: let the lag between a bird and its neighbor be 25 to 100 ms (3), giving a wave of 10 to 20 m/s.
- Shape prior for a roosting-display flock: a thin sheet, aspect 1 : 2.8 : 5.6 (1), but keep the transit flock
  as an elongated cluster; both are sliders.
- Compound-V formation for waders: lateral spacing 1 wingspan, alignment angle 34 to 52 degrees, mean 41 (4).
- Predator events, to drive from the world's hawk, harrier, and falcon agents (not a flock simulation of its own):
  `blackening` (increase density), `flash expansion` (rapid dilation, after fast attacks from above), `wave`
  (agitation pulses of about 3.5 s with 3 pulses, traveling away from the attacker at about 13 m/s), `split`, `dilution`,
  `vacuole` (rare) (7). Merlin and harrier (low, along ground contour, 8) should trigger low-level flush and a
  tail-chase, Swainson's and red-tailed hawk circling should cause a calmer dilation. Mobbing is a separate
  attraction behavior (8) for blackbirds and swallows near perched hawks.
- Vehicle and tractor reaction: flush distance set by the road's speed limit and not by the car (9); pick a
  distance of 20 to 75 m for small birds as a slider (our range; one 75 m figure at a 110 km/h limit is SNIPPET),
  and treat doves, larks, and blackbirds as the "flush ahead of the car" group; gulls and Brewer's blackbirds as a
  follow-the-machine group; pelicans as non-flushers.
- Attractors, in the state machine: dawn feeding cluster, day cluster, dusk transit to the cattail slough roost,
  roost settle. Add a "hot spot" attractor for insect-hunting swallows and gulls (mowing, hatch over water).
- Thermal field for pelican kettles: a vertical-wind field with a drifting plume, entry at the lower layer and
  exit at the top for cross-country glides (13), circle radius unsourced (UNVERIFIED).

**Counts.** Per scene, our recommendation is at most 3 flocks within 1 km of the camera: one blackbird sheet of 40 to
150, one wader or gull cluster of 20 to 100, one pelican group of 5 to 20 in the middle distance; scale up for
murmuration-style fall sky shows only when the clock is past mid-August.

## 6. Open questions

- **No Birds of the World, Cornell, eBird, or Saskatchewan atlas pages were read.** The next lead is the eBird bar
  chart and flock-size histogram for Regina, Moose Jaw, and Saskatoon in July, and the Saskatchewan Breeding Bird
  Atlas species accounts for red-winged, yellow-headed, and Brewer's blackbird, Franklin's gull, and white pelican.
- **Blackbird roost departure and arrival timing relative to sunset in July**: none found; the Stagl poster (10) is for
  September to November, and the Linz and Homan telemetry work and the 1991 Prairie Naturalist roost marking paper
  (https://digitalcommons.unl.edu/cgi/viewcontent.cgi?article=1380&context=tpn ) are the next to open.
- **Wingbeat rates** for blackbirds, gulls, pelicans, doves, and cranes: Pennycuick 1996 (J. Exp. Biol. 199,
  1613) and Bruderer et al. 2010 (Ibis 152, 272) have species tables, but both returned blocked pages. Either use
  the Pennycuick formula from body mass, wingspan, and wing area, or measure from video.
- **Per-species airspeeds** (starling, blackbird, gull, pelican): Bruderer and Boldt 2001 (Ibis 143, 178) and Alerstam
  2007 Protocol S1 hold them; not opened.
- **Pelican kettle radius, group size, and V angle**: no source; the nearest numbers are for dunlin and dowitcher V
  geometry (4) and great white pelican heart rate and wingbeat (14).
- **Franklin's gull behind July machinery** and field behavior after fledging: still no Saskatchewan July source.
  The 2005 to 2007 CWS Prairie survey is the likely home.
- **Whether July Saskatchewan starlings form real murmurations** (01 open question) is unresolved; Illinois data show a
  July lull (11).
- **Flight initiation distances for blackbirds, gulls, and doves** at prairie gravel-road speeds: not found;
  the France study (9) is the best proxy.
- **Matt's call:** the ranking in section 5 is ours. If pelicans are drawn as 2.4 to 3 m birds, a kettle of 12 reads
  from 2 km; check whether a thermal system exists in the world before building the kettle behavior.
