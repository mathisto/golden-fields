# How shipped games, films and artists make flocks look alive, and what separates convincing from fake

Scope: lane 05 of the boids research. Film, games, creative coding, the visual signatures of real flocks at a distance,
the behaviors that sell a flock, the sliders artists expose, the tells of a fake, and what we can measure in a rendered
shot. Context: fields, a prairie viewed mostly from the highway and from above at 32:9; the camera sees small flocks
(tens of birds in July) at tens of meters to a couple of kilometers.
Tags: `boids` `flocking` `visual-signatures` `sliders` `metrics` `behaviors` `fakes`.
Claim tags: OPENED = we read the page, paper or transcript this session (a fetch tool summarized some pages; we say so
where that limits the claim). SNIPPET = only a search-result summary of the source. UNVERIFIED = not opened, or
searched for and not found. Numbering is global across sections so other lanes can cite "05 #n".
Downloads (YouTube subtitles, PDFs as text) are under `.scratch/boids-subs/`.

Honest status: the science and the creative-coding sources are well covered. The game sources are thin: Rockstar,
Ubisoft, Guerrilla, Microsoft and Sucker Punch have published no bird-flock internals that we could find, so every
claim about how RDR2, Ghost of Tsushima, Assassin's Creed, Horizon, Far Cry and Flight Simulator flocks work is
UNVERIFIED and lives in section 2.1 only as "searched, nothing public". Journey's sand talk is not a flock source and
we did not open it.

## 1. Top findings

1. **Real flocks are thin, with fixed proportions.** In 3D reconstructions of 10 starling flocks (N 400 to 2700),
   the two longer dimensions over the shortest are I2/I1 = 2.8 ± 0.4 and I3/I1 = 5.6 ± 1.0, independent of
   flock size. The flock slides roughly parallel to the ground, and in a turn it banks as a whole and its
   orientation changes relative to its velocity ("what was the front becomes the side"). Individual birds keep a
   minimum spacing of about 0.38 m, comparable to wingspan (0.4 m), and density is higher at the border than in the
   core, with a lack of neighbors along the direction of motion. This is the best single spec for "what a flock
   looks like": a flat sheet with a sharp edge, not a ball. OPENED (read locally, arXiv PDF).
   https://arxiv.org/pdf/0802.1667 (Cavagna et al., "An empirical study of large, naturally occurring starling flocks")
2. **Dark bands are an orientation effect, not density.** In StarDisplay, a wave of "zig" rolls (birds roll sideways
   and back) produces a travelling dark band because projected wing area peaks when a bird is rolled 90 degrees to
   the observer. With birds drawn as spheres no band appears, and the text says "There are no visible changes in
   density in the flock during an agitation wave". A speed-up wave (a true density wave) produces no visible band.
   Empirical wave speed averaged 13.4 m/s (range 3.66 to 25.24) against a flock speed of 10.6 m/s; copying from only
   2 to 7 neighbors is enough to make a wave. OPENED (PMC full text).
   https://pmc.ncbi.nlm.nih.gov/articles/PMC4564680
3. **Observed darkness also depends on distance and wing exposure, and rolling in sharp turns lowers it.** A 2022
   StarDisplay study found perceived darkness depends mainly on the observer's distance and the wing surface facing
   them, and appears to drop when birds roll in sharp turns; flock orientation and density had no noticeable effect.
   Only the abstract was readable (paraphrased by the page). SNIPPET.
   https://research.rug.nl/en/publications/causes-of-variation-of-darkness-in-flocks-of-starlings-a-computat/
4. **Banking is what makes a bird flock a bird flock.** Hemelrijk and Hildenbrandt: "Rolling into a turn is essential
   for creating both the reduction in volume and the loss in altitude in our model"; without banking the flock
   "resembles that of a fish school", staying elongated along the movement direction and static. Sharp turns happen
   because birds outside the roost are pulled back toward it. OPENED (first 100k characters of PMC full text).
   https://pmc.ncbi.nlm.nih.gov/articles/PMC3150374
5. **Turns travel as waves with a constant speed.** In 12 flocks (50 to 595 birds) the turn spreads "linearly in time
   with negligible attenuation", at about 10 to 20 m/s (Table I: 9.41 to 21.32 m/s), from a spatially localized
   origin, and the turn lasts 1.8 to 12.9 s. The time to cross one nearest-neighbor spacing is 25 to 100 ms (mean about
   50 ms), so at about 1 m spacing that is 0.05 to 0.1 s per meter, the same range as our lane 2 delay constant k
   (0.05 to 0.15 s/m). A search
   snippet quoted 20 to 40 m/s; the paper text says 10 to 20, so we use the paper. OPENED (ar5iv).
   https://ar5iv.arxiv.org/html/1303.7097 (Attanasi et al., Nature Physics 2014)
6. **A flock model that adds flight mechanics makes the right shapes without tuning.** Flock2 (Hoetzlein 2024)
   turns social rules into turn targets (not forces), lets only lift, drag, thrust and gravity move the bird, and uses
   7 topological neighbors, a 290 degree field of view, a 250 ms reaction time, a 5 to 18 m/s speed range, and
   avoidance/alignment/cohesion strengths of -0.02/0.60/0.004. It reports mini-flocks and globular shapes where
   Reynolds' boids "converge to a single large, homogeneous flock", and reproduces dark-band waves and perimeter birds
   but not shape morphing. This is the best published recipe for what the sliders should drive.
   OPENED (fetch tool summary of the arXiv HTML).
   https://arxiv.org/html/2404.17804v2
7. **The flush is a three-state machine with contagion, and Reynolds shipped it in 2000.** "Pigeons in the Park"
   (Sony, PS2, 60 Hz, 280 birds): a slow car makes pigeons walk off its path, a close or fast one makes them panic
   and fly; each bird is sensitive to the percentage of neighbors that recently took off (flybys do not count), so
   one scared bird in a dense crowd starts "a wave of alarm"; a bird's annoyance value ratchets up at each startle
   and decays, so a second startle flies farther; flight has an ascent time and a time before descent to land;
   behavior "thinks" at 10 Hz and physics smooths between. This is the template for flushing from a field when a car
   passes. OPENED (PDF read locally).
   https://www.cs.princeton.edu/courses/archive/spr01/cs598b/papers/reynolds00.pdf
8. **ABZU flocked about 11,000 fish and was limited by animation cost, not flocking.** In the GDC 2017 talk Matt Nava
   shows a scene with "about 11,000" large fish (the subtitles say "giant Rivoli's", probably trevally), each with a unique swim phase, which only worked
   because they wrote a static-mesh instancing system with a vertex-shader swim cycle (side-to-side translation,
   yaw, and rotations panned along the spine masked to the back half); the skeletal version "only could get like 30
   fish on the screen". Tail motion is driven by speed, not acceleration, "or you'll have these kind of flickers of the
   tail". Behavior: each fish aware of all others, spatially sorted so nearby fish are near in memory, with simple
   align and avoid rules; "spiraling" emerged. The "about 10,000 fish" claim holds: the slide count was about 11,000.
   OPENED (auto-subtitles, read locally).
   https://www.youtube.com/watch?v=l9NX06mvp2E
9. **The canonical demos are fakes in specific, listable ways.** The three.js `webgpu_compute_birds` example has 8192
   birds, three sliders (separation 15, alignment 20, cohesion 20; each 0 to 100), an all-pairs 67-million-check loop,
   a constant speed cap of 9, no roll, identical birds, a weak pull toward the origin that makes a central blob, and a
   flap rate tied to speed. Unity's ECS Boids sample steers every boid in a cell by that cell's averaged alignment and
   separation (cell radius 8, weights 1/1/2, constant move speed 25), so boids sharing a cell move identically.
   Both OPENED (source read).
   https://github.com/mrdoob/three.js/blob/dev/examples/webgpu_compute_birds.html ,
   https://github.com/Unity-Technologies/EntityComponentSystemSamples/tree/master/EntitiesSamples/Assets/Boids
10. **Predator events have a vocabulary we can implement.** From 795 collective events at Rome roosts under falcon
    attack: blackening (most common), wave events (about 3.5 s, about 2.9 pulses), split, flash expansion (starlings
    move radially outward; more likely with a fast attack from above), cordon (two parts joined by a thin string), vacuole
    (a hole; the rarest, 5 events). Waves were most likely with medium-speed attacks. OPENED (PMC full text).
    https://pmc.ncbi.nlm.nih.gov/articles/PMC6404399

## 2. Per topic

### 2.1 Film and games

11. **Boids in film.** Reynolds lists Batman Returns (1992) as the first feature film to use the model, with bat swarms
    and penguin flocks made "with modified boids software from Symbolics", The Lion King (1994) wildebeest stampede,
    and the first boids animation, "Stanley and Stella in: Breaking the Ice" (1987). Wikipedia confirms Batman Returns
    and Stanley and Stella; it does not mention The Lion King. Neither source says what the films' animators tuned.
    OPENED (fetch-tool summaries). https://www.red3d.com/cwr/boids/ , https://en.wikipedia.org/wiki/Boids
12. **Reynolds' own account of what makes it read as alive.** The 1987 paper is about simulation instead of scripting
    each path ("simulated birds being the particles"); the full text did not load, only the abstract. The boids page
    stresses limited perception (a distance and an angle from the direction of flight) and "unpredictability over
    moderate time scales". His GDC 99 steering article adds the cues: momentum as a low-pass filter on steering, wander
    as a random walk on the previous steering direction (pure random each frame "looks twitchy and never sustains a
    turn"), banking from the blend of steering acceleration, gravity and the previous up vector (the previous up damps
    sudden roll), and no lateral steering at zero speed. OPENED. https://www.red3d.com/cwr/steer/gdc99/
13. **Games, what we could and could not verify.**
    - ABZU: see finding 8. OPENED.
    - Ghost of Tsushima: the Guiding Wind talk (Bill Rockenbeck, GDC 2021) is about a wind vector and "vorticles"
      (invisible wind particles that other particles sample; leaves, fauna scared by arrows); grass gusts come from a main
      wind vector modulated by time-varying Perlin noise. The article says nothing about birds or flocks. The guide bird
      is a black-naped oriole chosen for being visually distinct. We found no public description of how the birds flock
      or lead. OPENED for the vorticle article, SNIPPET for the oriole.
      https://gamedeveloper.com/design/using-vorticles-to-simulate-wind-in-i-ghost-of-tsushima-i-
    - Red Dead Redemption 2: an Audubon birder confirms behaviors only from play ("ravens flush from an alpine meadow",
      ducks flush from riverbanks, vultures descend on carcasses, birds are not always present, "you're never guaranteed
      to see anything", and the species are "crafted with accurate field marks and habits"). No Rockstar technical
      source. Mechanism UNVERIFIED. https://www.audubon.org/news/birding-its-1899-inside-blockbuster-american-west-video-game
    - Assassin's Creed, Horizon, Far Cry, Journey, Microsoft Flight Simulator 2020/2024 birds, "Flight of Nature":
      searched, no developer source found. The forum posts we saw suggest MSFS birds are injected objects tied to
      fauna points of interest, with a large FPS cost at 750 AI birds (SNIPPET); a third-party add-on has birds scatter
      from the aircraft on the ground and dive out of the way in the air (SNIPPET). Nothing here is reliable enough to
      design from. UNVERIFIED.
    - Flock (Hollow Ponds): flocks of at most 30 creatures follow a spline trailing the player, mixed sizes and colors
      make 30 read as much larger, "30 felt nearly identical to 50", and the flock drops back during fast flight so it
      does not block the view. A different problem (companions) but a useful note: the cap was chosen by how it reads,
      not by cost. OPENED. https://gamedeveloper.com/design/better-together-making-sense-of-the-frenetic-floating-fleets-in-flock
    - Half-Life's Xen creatures reportedly use boids; the only source is a search snippet that cites it. SNIPPET.
    - Unity ECS Boids: finding 9. Niagara boids: community systems use Niagara's Neighbor Grid 3D (Girardot's UE 5.3
      "Boids 2.0" for fish, with tunable parameters), and the docs are thin. SNIPPET.
      https://80.lv/articles/check-out-a-new-niagara-based-boids-system-set-up-in-ue5-3

### 2.2 Creative coding

14. **Robert Hodgin.** His "Murmuration" page says the system aims to "capture the aesthetic qualities of starlings in
    flight", has been reworked for about two decades, ran as a CPU boids sim at about 1,000 objects, then on the GPU at
    about 40,000, then in compute shaders at over a million flockers at 30+ fps (a friend's port), and most recently in
    Houdini at 200,000 to 500,000 flockers. The page gives no rules, parameters or rendering choices, so we cannot say
    what he tuned. OPENED. https://roberthodgin.com/project/murmuration
15. **Sebastian Lague, "Coding Adventure: Boids".** The knobs he exposes: radius of vision, view angle (so a boid
    "can't see directly behind itself"), the three rule weights, and ray-cast obstacle avoidance using points on a
    sphere spaced by the golden ratio, tried at increasing angles until a clear path is found. Observations worth
    keeping: cohesion alone "can cause them to form that all swirling patterns" (the orbiting tell); he found the
    plain all-pairs loop in a compute shader faster than the CPU spatial partition he wrote. He then reused the
    sim for fish with a vertex-wiggle shader. OPENED (auto-subtitles, read locally).
    https://www.youtube.com/watch?v=bqtqltqcQhw
16. **Shiffman, Nature of Code ch. 5.** Weights 1.5/1.0/1.0 (separation/alignment/cohesion), neighbor distance 50 which
    "could vary from boid to boid", O(N^2) means 100,000,000 operations at 10,000 boids, bin-lattice or quadtree to fix
    it; exercises for a line-of-sight alignment, Flake's "view" rule (move laterally away from a boid that blocks the
    view), and varying the weights over time with noise or sliders. OPENED (fetch-tool summary).
    https://natureofcode.com/autonomous-agents/
17. **Dennis Hlynsky** is not a simulator but the artist whose "frame stacking" (several frames shown at once so each
    bird leaves a trail, at real speed) is the best way to see what a flock is doing. His starling-on-wire clips
    show the first liftoff is "not sequential" and "crowd reactive". SNIPPET (press and an interview summary).
    https://labocine.com/spotlight/94 , https://gizmodo.com/spectacular-video-shows-birds-suddenly-flying-away-from-1695244611
18. **Inigo Quilez** has no flock-specific article that we know of; his warp article was cited in lane 2 for stateless
    shape variation. Not needed for this lane. UNVERIFIED.
19. **Craig Reynolds on scale.** "Big Fast Crowds on PS3" (2006) uses spatial hashing; a secondary source says 15,000
    boids, with conflicting frame rates (60 fps simulation and display, or a 10 fps simulation). We did not open the
    paper. SNIPPET. His 2000 paper's measured saving: behavior at 10 Hz, graphics at 60 Hz, and spatial subdivision
    taking neighbor search from O(n^2) to near O(n). OPENED (finding 7's PDF).

### 2.3 What a flock looks like from far away

20. **Edge and density.** Starlings form "sharp-bordered" flocks; low flocks (under 100 m) are compact with sharp edges
    and "performed a random walk above the roost, keeping the same global features for quite long time scales", while
    high flocks (over 200 m, tens of thousands) are columnar, "visible from very far away, due to their size, altitude
    and change in density". Border birds are packed more tightly than the core. OPENED (finding 1's PDF). The border
    result is the opposite of what many sims produce (dense center, ragged edge), and one search snippet had
    it backward. Check any claim about it against Cavagna Fig. 6.
21. **Spacing in pixels at our camera (our arithmetic).** At 0.34 mrad per pixel (lane 2's 5120 px over about 100
    degrees; confirm the real FOV): a starling or blackbird with 0.4 m wingspan is 1 px at 1.2 km. The exclusion
    distance 0.38 m is 1 px at about 1.1 km, so past about 1 km neighbors merge and the flock becomes a grain texture
    (a gray cloud whose darkness is the sum of coverage), and past about 2 km (sub-pixel birds, nearest-neighbor spacing
    0.7 to 1.5 m under 1 px) it is a smooth faint blob. Real photographs of flocks at that range keep their shape and
    dark bands but lose individuals, so the cheap far representation is the density field, not the dot. UNVERIFIED as
    a perceptual claim; the numbers are arithmetic from opened sources.
22. **The shimmer.** The orientation effect in 2 and 3 is also the base shimmer: each bird's projected area depends on
    its roll and the view direction, so a flock with varied roll sparkles, and a coordinated roll wave moves a dark
    band. Add per-bird wingbeat phase offsets on top (lane 2) so the flock is never in lockstep. The mechanism is
    OPENED (findings 2, 3); that wingbeat flicker adds to it is our inference (UNVERIFIED).
23. **Shape morphing.** Real shape change comes from local differences in movement: Hemelrijk and Hildenbrandt find
    shape is more variable with larger flocks, fewer interaction partners, stronger turns and rolling. Turning distorts
    the longest-over-shortest ratio most, while thickness barely changes. Speed variability in their bird model is tiny
    (coefficient of variation about 0.01 to 0.015); in their fish model, increasing it raises elongation from about 1.1
    to about 3.5. Flock2 reports mini-flocks and globular shapes but not morphing, so a morph is a two-part effect of
    turn rate and neighbor count, not a separate animation. OPENED (finding 4's page, partial).
24. **Sky versus field.** We found no source that studies flocks against a bright sky versus over a field. From
    optics: against a bright sky a flock is a dark silhouette whose contrast is the wing area, so dark bands read
    strongly; over a field the bird's back and the crop have similar luminance, so the flock reads by motion and by the
    light underside only when low. The 2022 darkness paper used an observer on the ground looking up, which is a
    sky background, not a field background. UNVERIFIED (our inference). Practical consequence: judge flocks over the
    field by motion and edge, and test the dark-band metric only against sky.

### 2.4 Behaviors that sell it

25. **Flushing from a field.** Mechanism: finding 7. Real distance: flight-initiation distance (FID). A video-playback
    study found cowbirds' FID stayed roughly constant across vehicle speeds, so warning time shrinks as speed rises
    (above 120 km/h they could not initiate flight in time), and a European study found birds adjust flight distance to
    the speed limit; for waterbirds, motor vehicles drew shorter FIDs than walkers; Canada geese fled at greater
    distances from head-on than tangential approaches, except when a companion group could see the vehicle. For a
    highway camera: flush radius should scale up with approach speed and directness, and be small compared to a
    pedestrian's. SNIPPET (search summaries; Blumstein's walkers-at-0.5 m/s method is the base).
    https://pmc.ncbi.nlm.nih.gov/articles/PMC3867343/ , https://pmc.ncbi.nlm.nih.gov/articles/PMC4308997
26. **Perching on wires and taking off in waves.** Reynolds' neighbor-percentage contagion (finding 7) produces a wave
    from one trigger; Hlynsky's footage says the real first liftoff is not a clean domino chain but crowd-reactive,
    with occasional dominoes. So: a per-bird threshold on the fraction of neighbors that recently took off, plus a
    small random individual lag, gives both looks. One lone bird often stays and leaves late (NPR's account).
    SNIPPET (press), OPENED (the Reynolds mechanism).
27. **Landing ripples.** We found no source on how real landings ripple through a flock. Our only
    sourced rule is Reynolds' timed descent: a time to ascend and a time before descending to a landing, modulated by
    annoyance, with flocking and obstacle avoidance applying all the way down so paths are "rarely a simple arc up and
    then down". The ripple itself is UNVERIFIED; implement as staggered descent times by distance from the landing
    point (our design).
28. **A hawk through a flock.** Finding 10. The flock does not scatter uniformly: it blackens, waves, expands from the
    point of attack, splits and rejoins. Waves travel away from the predator (finding 2). For a Swainson's hawk
    (lane 1) stooping at a blackbird flock: trigger a flash expansion centered on the attack point, then a wave of
    zig rolls moving away at 13 m/s, then a split into two or three subflocks that merge again. OPENED for the
    vocabulary; the mapping is our design.
29. **Wheeling and dropping into a slough or roost at dusk.** Birds pre-roost in flocks that wheel over the roost until
    dark, held there by attraction to the roost, which is what makes the sharp U-turns (finding 4). Dusk blackbird
    roosts in cattail sloughs follow the same logic, but we have no source for blackbirds specifically (lane 1 found
    none for July). Roost attraction is OPENED for starlings; the blackbird transfer is UNVERIFIED.

### 2.5 What artists expose as sliders

30. **The sets.** Reynolds' article lists max force, max speed, mass; for flocking a weight, distance and angle per rule
    (nine numbers); wander radius and rate; look-ahead for obstacles; follow-offset for leaders; plus a probability for
    "prioritized dithering" (evaluate only some behaviors per frame). three.js exposes three (separation, alignment,
    cohesion). Unity exposes cell radius, separation, alignment, target, obstacle aversion distance, move speed. Lague:
    vision radius, view angle, three weights, avoidance rays. Shiffman: three weights, max force and max speed.
    Flock2: nine in its appendix. All OPENED.
31. **Which knobs change the look most.** There is no source that ranks them; this ranking is our synthesis, with the
    evidence for each:
    1. Neighbor model (topological 7 versus a metric radius): sets whether density changes break the flock; Flock2 and
       Ballerini 2008 (n_c = 6.5 ± 0.9 neighbors; OPENED, PMC2234121).
    2. Turn rate / banking and its coupling to speed and altitude: sets the bird-versus-fish look (finding 4).
    3. Alignment weight relative to cohesion: Flock2 uses 0.60 against 0.004, so alignment dominates; this is the
       slider that moves a flock from jittery cloud to coherent sheet.
    4. Separation distance in wingspans: fixes density and the pixel-scale at distance (finding 1, 21).
    5. A boundary/roost attraction: sets flock shape over time, turning and the U-turn rhythm (finding 4).
    6. Reaction time and neighbor count: set the wave speed (finding 2: faster with more neighbors copied and larger
       spacing, slower with longer reaction time).
    7. Field of view (290 degrees, blind spot behind) and speed range: second order.
    The Flock2 values are in that paper's own units and need unit conversion; do not paste them.

### 2.6 Common fakes and tells

32. **The list, each with its evidence.**
    - Too uniform: identical birds, size, flap phase and color (three.js example, OPENED). Counter: per-bird variation
      in size, speed (a few percent), wingbeat phase, and Flock's lesson that mixed sizes make a small flock read bigger.
    - Constant speed: the Unity sample moves every boid at one MoveSpeed and the three.js example clamps all to 9. But
      real flock speed is nearly constant too (CV 0.01 to 0.015 in the bird model; flock about 10.6 to 11 m/s), so
      constant speed across the flock is not the tell. The tell is no speed change during banked turns (birds lose
      lift and altitude in a roll, finding 4) and no flap-glide cycle in individuals. Revised from the brief.
    - No banking: three.js example, no roll (OPENED). Fixed by Reynolds' banking rule or Flock2's lift model.
    - Orbiting a center: a weak pull to the origin gives a blob (three.js), cohesion alone makes swirls (Lague). Real
      flocks travel straight and turn sharply back at a boundary, with random-walk over the roost (finding 4, 20).
    - Jitter: per-frame random steering (Reynolds GDC 99), no momentum low-pass, or boids updated in a race
      (the three.js shader reads and writes the same buffer in one dispatch; OPENED).
    - One big homogeneous flock: Reynolds boids "converge to a single large, homogeneous flock" (Flock2, OPENED).
      Real ones split, merge, and send out a cordon.
    - Cell-averaged steering: the Unity sample's boids in a cell all steer alike (OPENED); visible as grid-aligned
      lumps in a flock.
    - Fixed shape: a sphere or ellipsoid with a dense center. Real flocks are flat (I1 << I2 < I3) with a dense edge.
    - Swim or flap tied to speed instead of effort; ABZU drove tail by speed deliberately for fish (finding 8), but
      birds flap in bursts and glide, so a flap rate proportional to speed reads as a toy. Our inference.
    - Orientation from velocity only: yaw and pitch from the velocity, no roll, produces a rigid "cutout" look
      (three.js example).

### 2.7 Measurable signatures in a rendered shot

All thresholds below are from the opened sources above. They need frames over time, from the `window.fields` bridge
or a recorded burst. Several need a rendered "truth" (a per-bird ID or heading buffer) to separate cause from effect.

33. **Flock silhouette aspect over time.** Segment the flock (threshold against sky, or an ID mask), take the PCA of
    the silhouette pixels, track the long/short axis ratio and the angle between the long axis and the velocity.
    Target: in 3D, I3/I1 = 5.6 ± 1.0, I2/I1 = 2.8 ± 0.4; a roughly level-sliding flock seen from the side should show
    a wide, flat silhouette (long axis near horizontal); during a turn the angle between the long axis and velocity
    should swing toward 90 degrees and back, and the horizontal aspect (I3/I2) stays near 4/3 (event 32-06). Fail:
    a constant aspect or a ratio near 1. Applicability to 15 to 80 bird blackbird flocks is UNVERIFIED (Cavagna's
    flocks had N over 400).
34. **Turn wave.** Log heading versus time per bird (from the sim) and the onset time of each bird's turn; regress onset
    versus distance from the first turning bird. Target: a straight line (undamped), slope 10 to 20 m/s, the
    turn lasting 2 to 13 s, the wavefront splitting the flock into two heading groups (Attanasi). In pixels, the same
    check is a time-lag cross-correlation of the silhouette's edge motion along the axis. Fail: a simultaneous turn
    (slope infinite) or a curve with strong decay.
35. **Dark band.** Compute mean luminance (or coverage) of the flock mask along its long axis over time. A band is a
    local minimum of luminance traveling along the axis at 3.7 to 25 m/s (mean 13.4) from the attacked side, lasting
    about 3.5 s and 2 to 3 pulses (Storms). Control: in the same sim, check that local bird density along the axis is
    flat while luminance moves (the orientation signature; if it moves with density, it is a density wave, which
    the research says is not visible). Test against sky only (finding 24).
36. **Nearest-neighbor and edge density.** From the sim: nearest-neighbor distance should show an exclusion zone about
    0.38 m (about 1 wingspan), a Poisson-like distribution above it, and smaller r1 at the border than the core
    (Cavagna Fig. 6, 7). From the picture: radial coverage profile from the silhouette edge inward should be highest
    near the edge.
37. **Dot density and sub-pixel behavior.** Coverage fraction per pixel inside the flock mask versus distance; the
    flock's total darkness should fall smoothly with distance (no popping as birds cross the 1.5 px clamp) and the
    perceived darkness should rise with exposed wing area. Count of birds above 1 px per flock as a function of
    distance; it should match section 2.3 #21's arithmetic.
38. **Speed and altitude in turns.** From the sim: speed coefficient of variation across the flock under about 0.015;
    a drop in altitude during banked turns. Roll angle distribution during turns skewed toward the inside of the turn.
39. **Frame-stack check.** Hlynsky's method as a harness tool: stack N frames of the flock shot with a max or min
    filter so each bird leaves a trail. The trails should be smooth curves with local parallelism and a few crossings,
    not parallel straight lines (too uniform) nor tangles (jitter). A visual check that costs one image. Our proposal.

## 3. For fields

These are decisions for Matt, with the reason. Nothing here is built.

1. **Spec the flock from Cavagna, not from the canonical demo.** Make the initial shape a flat sheet with aspect
   about 5.6:2.8:1, a dense edge, spacing about one wingspan (0.38 to 0.4 m for blackbirds at 0.37 m span, from
   lane 1), 7 topological neighbors. This is finding 1 and 6; it is what the viewer's eye keys on first.
2. **Make roll a first-class state, then draw it.** Per bird, bank from the turn rate and let the instanced mesh render
   the real orientation. That alone gives the shimmer and the dark band for free (findings 2, 3, 22), because our birds
   are flat triangles; lane 2's mesh already has wings hinged at 45% of the half-span. Without roll the flock looks like
   a fish school (finding 4).
3. **Social rules steer turn targets; flight limits do the rest.** Follow Flock2: avoidance/alignment/cohesion set a
   desired yaw and pitch, and a light lift/drag/thrust model with a 5 to 18 m/s range (blackbirds about 12 m/s per lane
   1) updates the velocity. Speed drops and altitude sags in banked turns (finding 4, 6). Reaction time about 250 ms.
4. **Roost or perch attraction instead of a world-origin pull.** A soft boundary to a target (slough, wire, field edge)
   produces straight legs and sharp U-turns instead of orbits (findings 4, 20). The target moves slowly and is
   a slider.
5. **Waves through delay and reaction.** A coupling that copies the heading change of the 2 to 7 nearest neighbors
   with a reaction time gives the 10 to 20 m/s turn wave without extra code (finding 5); the lane 2 delay constant
   k of 0.05 to 0.1 s per meter matches it. The dark-band wave is a separate "zig" roll trigger (finding 2).
6. **The flush: Reynolds' three-state machine with an FID that grows with the camera's approach speed.** States walk,
   fly, land; neighbor-percentage contagion with a threshold; annoyance that ratchets and decays; ascent time and
   descend-after time as parameters; behavior thinks at 10 Hz and physics at 60 or more (finding 7, 25).
   The camera on the highway is the "car"; the tractor and other vehicles are triggers too. This is stateful by nature,
   so it sits in the GPU sim, not in the closed-form cell field of lane 2; the closed form can stay as the far-field
   representation.
7. **Predator event as a slider set.** A hawk can trigger flash expansion, a wave, a split and a re-merge (finding 10,
   28). Sliders: attack speed, attack angle (from above makes expansion more likely), pulses, and a vacuole chance.
8. **Sliders worth building first (our ranking, finding 31):** neighbor count, alignment strength, separation
   in wingspans, turn rate limit and bank gain, roost pull and distance, reaction time, speed range, wave "zig" gain,
   flush radius and speed scaling, annoyance decay. Also the per-bird variation amounts (size, speed, phase), so
   the tells in finding 32 can be turned on and off in the same sim for an A/B.
9. **Far field: render the density, not the dots, past about 1 to 2 km (finding 21).** A flock past that range is a
   blob with a dark-band signal; a per-flock coverage quad (lane 2) is enough and keeps dark bands visible.
10. **Harness additions:** a frame-stack shot (finding 39), and bridge numbers for silhouette aspect, onset-versus-distance
    slope, band speed, and the radial coverage profile (section 2.7). They give the loop numbers to match, which is how
    this project works.
11. **Keep per-bird jitter out.** The momentum low-pass and the previous-up banking trick (finding 12) are the cheapest
    insurance against twitchy turns; they sit in the sim step, not in the shader.

## 4. Open questions

- Do we have a real clip of the target look? Hlynsky's frame-stack videos or a few seconds of a prairie blackbird flock
  would give us a reference for the metrics in 2.7 (Matt's road-trip photos in `reference/` may already hold one; check
  before searching further).
- Cavagna's and Hemelrijk's numbers come from large starling flocks (hundreds to thousands) at roosts. Do they hold
  for 15 to 80 blackbirds in July? Unknown; the thin-sheet aspect may soften for small N. Needs a blackbird source
  (lane 1 or 6) or we calibrate by eye.
- The 2022 darkness paper's abstract says rolling lowers darkness while the 2015 paper says rolling raises it. The first
  is about overall flock darkness during sharp turns, the second about wing area facing the observer; we have not read
  the 2022 text to reconcile them. If a bird's roll is a free parameter, test both in the shot.
- Rockstar, Ubisoft, Guerrilla, Sucker Punch and Microsoft: a GDC Vault search of each studio's talks (the
  Ghost of Tsushima exploration talk by Parker Hamilton might cover the guide bird) could fill section 2.1. Is it worth the
  time while the sound and buildings come first (git log direction)? Our lean: no, boids are the exception and
  the science is enough.
- Whether the real FOV makes the pixel scale in finding 21 hold; confirm 0.34 mrad.
- The border-versus-center density claim should be confirmed against Cavagna's Fig. 6 itself, not only the text,
  since one search snippet got it backwards.
- Landing ripples and perching waves have no scientific source here; if they matter on screen, look for work on
  collective departure and arrival in blackbirds and starlings, or film a clip.
- Compute budget: ABZU's lesson is that animation, not flocking, was the cost; confirm that for WebGPU where the
  boids sim plus instanced draw at a few thousand birds is the budget (lane 06 or 07, whichever covers GPU
  neighbor search).
- Check every SNIPPET and UNVERIFIED tag before it drives a decision; in particular the FID studies in finding 25
  and the Niagara and MSFS notes.
