# Flocking algorithms and models for GPU birds: the menu, compared

Scope: lane 03. Which flocking model should drive our birds, how its neighbors are found cheaply on a WebGPU
compute shader, which specialized behaviors we add (hawk, V line, landing on wires, terrain, a home range), how to
integrate it deterministically, how it fails, and which sliders Matt should get. Constraints: up to about 64k birds,
about 0.5 ms on an RTX 5070 Ti, same seed and time give the same birds.

Tags: OPENED = we fetched the page or PDF and read the figure. SNIPPET = from a search-result summary only.
UNVERIFIED = our estimate or recollection, no source in hand. OURS = our own derivation or design (math, not a
claim about birds); where OURS rests on a number from a source, the source is named. Sources that returned HTTP
403 or a bot wall are marked SNIPPET. Several PDFs came back as raw bytes from the fetch tool; we saved them and
ran `pdftotext` on them ourselves, which counts as OPENED. The StarDisplay table is from the arXiv preprint; the
published Behavioral Ecology and PLoS ONE versions may differ in a few values (their tables are images or
paywalled; see finding 17).

## 1. Findings

### Reynolds

1. Boids (1987): three rules, separation (avoid crowding), alignment (match the average heading), cohesion (steer
   toward the average position), acting only on flockmates inside a neighborhood defined by a distance and an angle
   from the direction of flight. The page gives no numbers, no weights and no priority scheme. Early versions added
   predictive obstacle avoidance and low-priority goal seeking. The naive search is O(n^2); a spatial data
   structure brings it to nearly O(n). OPENED: https://www.red3d.com/cwr/boids/
2. Steering Behaviors (1999) supplies the formulas. Separation sums `normalize(offset) / |offset|` over neighbors
   (the 1/r falloff is a tuned choice, not fundamental). Cohesion is `average_position - position`. Alignment is
   `average_velocity - velocity`. Flocking normalizes each of the three, scales by a weight, and sums: nine
   parameters (a weight, a distance and an angle per rule). OPENED: https://www.red3d.com/cwr/steer/gdc99/
3. Blending: weighted sum (simple; components can cancel), prioritized dithering (evaluate the top behavior with
   some probability, else the next), and prioritized acceleration allocation (the 1987 scheme: higher priorities
   spend steering budget first, what is left goes to lower ones). The same page says later reimplementations found a
   plain linear combination sufficient. We read that as: use a weighted sum with a clamp on the total. OPENED, same URL.
4. Vehicle model: steering is truncated to `max_force`, velocity to `max_speed` (a kinematic clip, not drag and
   thrust), forward Euler, orientation rebuilt from velocity each step. Also on that page: wander (a persistent
   steering direction nudged each frame, not white noise), containment (predict the future position; if outside,
   steer inward), obstacle avoidance (a cylinder of free space ahead; steer by the negated lateral offset of the
   most threatening sphere), leader following (arrive at a point behind the leader, step aside if in its path, add
   separation), pursuit (seek the predicted position, lookahead `T = D*c`), evasion (flee the predicted position),
   and arrival (speed ramps down inside a slowing radius). OPENED, same URL.

### Other classic models

5. Couzin et al. 2002 is a zone model: a sphere of repulsion `r_r` (top priority; if anyone is in it, only
   repulsion counts), then an orientation shell out to `r_o` and an attraction shell out to `r_a`. With neighbors in
   both shells the desired direction is the mean of the alignment and attraction vectors; with none, keep the
   current heading. A rear blind cone leaves a field of perception `alpha`. Gaussian rotation noise (sigma), then a
   turn clamp `theta*tau` toward the desired direction, at constant speed `s`. Table 1: N 10-100, `r_r` 1,
   `Delta r_o` 0-15, `Delta r_a` 0-15, alpha 200-360 deg, turning rate 10-100 deg/s, speed 1-5 units/s, sigma 0-11.5
   deg (0-0.2 rad), time step 0.1 s ("response latency of fish"). Figure 3 used N 100, `r_r` 1, alpha 270, theta 40,
   s 3, sigma 0.05. Lengths are in body lengths. OPENED:
   https://www.cs.princeton.edu/courses/archive/fall24/cos597C/bib/couzinKJRF.pdf
6. The four collective states and the knobs that switch them (same paper, Fig. 3 and 4). With `r_r` fixed, the
   widths of the orientation zone `Delta r_o` and attraction zone `Delta r_a` decide:
   - **Swarm**: cohesive, low polarization, low rotation. `Delta r_o` near 0 (`r_o` about 1).
   - **Torus (milling)**: ring around an empty core, random handedness, high angular momentum. Small `Delta r_o`,
     large `Delta r_a`; in the hysteresis sweep it appears for `r_o` about 1.5 to 2.5.
   - **Dynamic parallel**: polarized, mobile, members swap places; the bird-flock-like state. Intermediate
     `Delta r_o`, intermediate to high `Delta r_a`.
   - **Highly parallel**: very high polarization, rectilinear, little position exchange. Large `Delta r_o`.
   - Low `Delta r_o` and `Delta r_a` together (region e) fragments the group (over 50% chance).
   - Hysteresis: raising `r_o` goes swarm, torus, polarized; lowering it again leaves the group polarized and never
     forms the torus, until `r_o` drops below about 1.5 and it collapses to a swarm. The same slider value gives
     different flocks depending on history.
   - A full 360 deg field of perception shrinks the torus region to a sliver; narrowing alpha enlarges it, and by
     about 230 deg fragmentation is common everywhere. Faster turning or slower speed "compresses" parameter space
     (patterns form with smaller zones); near-zero noise removes dynamic parallel in favor of highly parallel;
     moderate noise widens dynamic parallel; high noise gives swarm everywhere. OPENED, same URL.
7. Couzin 2002 also shows self-sorting: individuals with higher speed sit nearer the front; higher turning rate,
   nearer the rear; larger `r_r` or `r_o` shifts position in the group. Per-bird variation in speed and
   agility is therefore free structure. OPENED, same URL.
8. Couzin et al. 2005 (leadership): a small informed minority steers the whole group if the informed birds only add
   a preferred direction `g_i` with weight `omega` to the social rules; informed birds do not know they are
   informed. The share needed falls as the group grows, from about 50% at 10 members to under 5% at 200 (Princeton's
   press summary). SNIPPET: https://www.princeton.edu/news/2005/02/03/flocking-together-study-shows-how-animal-groups-find-their-way
9. Vicsek et al. 1995: constant speed `v` (0.03 in their runs), each particle adopts the average heading of
   neighbors within radius `r` plus a random angle scaled by noise `eta`; control parameters are noise and density.
   It has no separation or cohesion, so it describes order, not flocks that hold together. The order of its phase
   transition is disputed in later work (SNIPPET). OPENED (arXiv preprint of the PRL):
   https://arxiv.org/abs/cond-mat/0611743
10. Cucker-Smale 2007: every bird adjusts its velocity by a distance-weighted average of velocity differences with
    all others; the weight decays as a power law with rate `beta`. Result: for `beta` < 1/2 the flock converges to
    a common velocity from any start; for `beta` >= 1/2 only under conditions on the initial state. Pure alignment
    again, with global (all-pairs) interaction, so it is a theory tool for us, not a model. We recall the kernel as
    `K / (sigma^2 + d^2)^beta` (UNVERIFIED; the symbols were stripped in our text extraction, the abstract and
    result statement were readable). OPENED: https://people.mpi-inf.mpg.de/~mehlhorn/SeminarEvolvability/CuckerSmale.pdf

### Topological versus metric neighbors, and cheap k-nearest on a GPU

11. Ballerini et al. 2008 (stereo photography of starling flocks up to 2600 birds over the Rome roost): each bird
    interacts with a fixed number of neighbors, `n_c = 6.5 +- 0.9`, not with all within a distance. Across 10 flocks the
    nearest-neighbor distance `r1` ran from 0.68 m (densest) to 1.51 m (sparsest); `n_c` did not correlate with
    sparseness (R^2 = 0.0002) while the metric range did (R^2 = 0.78). In the same paper a metric self-propelled
    model hit by a simulated predator most often broke into 5 pieces; the topological version most often stayed in
    1. Metric interaction lets stragglers "evaporate" because force vanishes past the range. OPENED:
    https://arxiv.org/abs/0709.1916
12. Same group's benchmark paper: birds keep a minimum distance comparable to their wingspan, and the flock is much
    denser at the edge than in the interior; flocks are thin, slide parallel to the ground, and keep nearest-neighbor distance independent of flock size (up to 2700 birds). OPENED
    (abstract and results): https://arxiv.org/abs/0802.1667
13. GPU precedent: Erra et al. built Reynolds' model in CUDA with a uniform grid, radix sort to bin birds by cell, and
    only the 7 nearest neighbors per bird; they report about 100K boids at 60 fps including rendering (G8x-era
    hardware) and up to 1M interactive. OPENED: https://iris.unibas.it/bitstream/11563/13335/1/casa.pdf .
    Hoetzlein (GTC 2014) replaces the sort with a counting sort (atomic bin counts, prefix sum, reorder) and reports
    about 11x over the radix baseline (SNIPPET): https://ramakarl.com/pdfs/2014_Hoetzlein_FastFixedRadius_Neighbors.pdf .
    Reynolds' PS3 paper claims 15,000 characters at 60 fps with a spatial hash (SNIPPET; one secondary source says the
    simulation ran at about 10 fps): https://unpaywall.org/10.1145%2F1183316.1183333 . Flock2 finds its 7
    topological neighbors with a grid for 5,000 to 20,000 birds (OPENED, finding 20). Practical Unity and CUDA
    write-ups find a grid loses to brute force below about 20,000 boids (SNIPPET, a student repo:
    https://github.com/IwakuraRein/CIS-565-1-CUDA-Flocking).
14. Cheap approximations to k-nearest, ordered by how much we trust them for this project (OURS unless tagged):
    - **A. Flock-scoped tiled all-pairs.** Our birds already come in flocks (tens to a few hundred in July). Give a
      flock a contiguous index range; a workgroup of 256 loads 256 positions into shared memory and every bird
      scans them, keeping the 7 best `(d^2, index)` in registers; larger flocks loop over tiles. Exact, no grid, no
      sort, and bit-deterministic because the scan order is fixed. Cost is `N_flock` pair tests per bird: 256 for a
      typical flock. Good to about 1-2k birds per flock; past that, use C.
    - **B. Adaptive radius** (StarDisplay's trick, finding 15): each bird holds a radius `R_i` and nudges it every
      reaction step so the count inside it hovers near `n_c`. No top-k registers, only a count and the sums; tuned
      in the paper to 6.5 +- 1 neighbors. Approximate count, exact kernel.
    - **C. Uniform grid with counting sort** for the rare single huge flock (a 10k+ murmuration): cell size about
      2-3 nearest-neighbor distances, 27-cell scan, take the best 7. The integer atomics make order inside a cell
      nondeterministic unless we sort by `(cell, id)`; use a stable key or sort the 27-cell candidates by `(d^2, id)`
      before taking 7.
    - **D. Persistent neighbor lists** refreshed by candidates: the previous 7, their neighbors (49), plus 3-4
      hash-chosen random birds of the same flock, keep the best 7. This is the NN-descent idea (a neighbor's
      neighbor is likely a neighbor; Dong, Charikar and Li, 2011) applied to a slowly changing flock. No grid, 7 ints
      of state per bird. Not tested for flocking by anyone we found, so treat as a later optimization. SNIPPET for
      NN-descent: https://www.cs.princeton.edu/cass/papers/www11.pdf
    - **E. Stagger the work.** Steering needs refreshing only at the reaction time (50-76 ms); refresh one third of
      the birds per 60 Hz step (`i % 3 == step % 3`). This cuts neighbor search by 3x and evens frame cost. (OURS,
      from findings 15 and 32.)

### StarDisplay in detail

15. Hildenbrandt, Carere and Hemelrijk 2010 (the starling model) combines their fish-school model with starling
    traits. Each bird has mass `m`, velocity, a local frame (`e_x` forward, `e_y` side, `e_z` up) and four force
    families summed into the net force: social (separation, cohesion, alignment), speed control, roost attraction,
    a random force, plus flight (lift, drag, thrust, gravity). Interaction is topological: each bird adapts a metric
    range `R_i` (interpolation factor `s` = 0.1, never above `R_max` = 100 m) so about `n_c` = 6.5 birds fall inside it.
    Steering is recomputed every reaction time `Delta u` = 50 ms, integration runs every `Delta t` = 5 ms with
    semi-implicit Euler (`v += F/m dt`, then `r += v dt`). OPENED (arXiv preprint):
    https://arxiv.org/abs/0908.2677
16. The flight model (it is small; this is the part Reynolds lacks):
    - Speed control: `f_tau = (m / tau) * (v0 - v) . e_x`, tau = 1 s. A spring back to cruise speed.
    - Lift balances weight at cruise: `L0 = m g`. At other speeds `L = (v / v0)^2 L0`. Drag is `D = (C_D / C_L) L`,
      and default thrust `T0 = D0 = L0 * C_D / C_L` (0.24 N for an 80 g bird, lift/drag 3.3). Flight force:
      `F_flight = L e_z - D e_x + T0 e_x + m g`. Climbing costs speed, diving gains it, no air density or wing area
      needed.
    - Banked turns: the lateral acceleration `a_l = (F_steer . e_y) e_y / m` drives a roll-in
      (`tan(beta_in) = w_in * a_l * dt`) and a roll-out toward level (`tan(beta_out) = w_out * sin(beta) * dt`);
      `beta` accumulates both. Banking tilts the lift vector; an extra `|a_l| sin(beta)` term keeps the bird from
      losing all vertical lift in a turn. The ratio `w_in / w_out` (10 / 1) sets how fast it rolls in and recovers.
    OPENED, same URL.
17. The StarDisplay parameter table, verbatim from the arXiv preprint (units as published; the preprint prints
    `w_RoostV` as "0.2 N" and we suspect N per meter, UNVERIFIED). Equivalent accelerations use m = 0.08 kg (OURS):

    | Symbol | Meaning | Default | As acceleration (OURS) |
    |---|---|---|---|
    | `Delta t` | integration step | 5 ms | |
    | `Delta u` | reaction time (steering refresh) | 50 ms | |
    | `v0` | cruise speed | 10 m/s | |
    | `m` | mass | 80 g | |
    | `C_L / C_D` | lift-to-drag | 3.3 | |
    | `L0`, `D0`=`T0` | default lift, drag/thrust | 0.78 N, 0.24 N | |
    | `w_beta_in`, `w_beta_out` | banking control | 10, 1 | |
    | `tau` | speed relaxation | 1 s | |
    | `R_max` | max perception radius | 100 m | |
    | `n_c` | topological range | 6.5 | |
    | `s` | interpolation factor | 0.1 `Delta u` | |
    | `r_h` | hard sphere (max separation, no cohesion) | 0.2 m | |
    | `r_sep` | separation radius | 4 m | |
    | `sigma` | Gaussian width of separation falloff | 1.37 m (force 0.01 at `r_sep`) | |
    | `w_s` | separation weight | 1 N | 12.5 m/s^2 |
    | blind angle | rear cone, cohesion and alignment only | 2 x 45 deg | |
    | `w_a` | alignment weight | 0.5 N | 6.25 m/s^2 |
    | `w_c` | cohesion weight | 1 N | 12.5 m/s^2 |
    | `C_c` | critical centrality (below: interior) | 0.35 | |
    | `w_xi` | random force | 0.01 N | 0.125 m/s^2 |
    | `R_Roost` | roost boundary radius | 150 m | |
    | `w_RoostH` | horizontal roost weight | 0.01 N/m | |
    | `w_RoostV` | vertical roost weight | 0.2 N | |

    A weight near 1 N is on purpose: the paper scales the social forces to "around 1 Newton, the order of magnitude
    of the physical forces of flight". So at full weight the steering equals about 1.3 g of lateral acceleration,
    which is a bank of about 52 degrees (OURS: `atan(12.5 / 9.81)`). Later work from the same group runs a
    default nearest-neighbor distance of 1.3 m with `r_sep` = 2 m and 2000 birds (Hemelrijk 2015, finding 23). OPENED.
18. The social forces. Separation is all-round (they dropped the blind angle for it, to match the measured bearing
    of nearest neighbors) and weighted by `g(d) = 1` inside `r_h` and a halved Gaussian outside, so it is bounded:
    `f_s = -(w_s / |N|) * sum g(d_ij) * dir_ij`. Cohesion points to the centroid of the topological neighbors
    outside the rear blind cone and outside `r_h`, multiplied by the bird's centrality `C_i` (length of the mean
    unit vector to neighbors within `2 R_i`: about 0 in the interior, 0.5-0.75 at the border), so edge birds cohere
    harder, producing the dense edge seen in real flocks. Alignment is `w_a` times the unit vector of
    `sum(e_xj) - e_xi` over the same neighbors. Roost: a horizontal force along the bird's lateral axis, scaled by
    `1/2 + (e_x . n)/2` where `n` is the outward boundary normal (so it is strong only when heading out), plus a
    vertical spring to a preferred height. OPENED, same URL.
19. What the model needs, from its own ablations: banking, group size, maximal repulsion inside the wingspan, extra
    attraction at the border, and all-round repulsion each matter to reproduce real flock shape. A follow-up (PLoS
    ONE 2011) reports that without banking flocks stay oblong and do not resemble starlings; rolling in a turn
    reduces flock volume and lowers altitude; fewer interaction partners and larger groups make shape more variable;
    low speed variability (coefficient of variation about 0.01-0.015) makes birds swap positions in turns. Both
    OPENED (the 2011 page text only; its Table 1 is an image): https://arxiv.org/abs/0908.2677 and
    https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0022479

### Newer models worth stealing from

20. Flock2 (Hoetzlein, 2024). Social rules become desired turns instead of forces. Each term (avoid the nearest
    neighbor, align to the mean velocity, cohere to the centroid, plus a boundary term) is projected onto the bird's
    own sphere of vision as a yaw and pitch angle; the sum is a target orientation; the heading rotates toward it at
    `dt / k_r`; an aerodynamic model (lift, drag, thrust, gravity, an angle-of-attack lookup) then moves the bird and
    only those forces change velocity. Reasons given: speed is "stiffer" than heading in birds, and social terms
    are perceptual, not mechanical work. The boundary term replaces the roost: a bird with few neighbors (density
    `n_i / B`, B = 20) turns toward the flock centroid. Without it the three rules give snake-like formations.
    Spontaneous orientation waves appear with no predator. Values: avoid 0.02, align 0.60, cohere 0.004, boundary
    0.10, 7 topological neighbors, field of view 290 deg, mass 0.08 kg, wing area 0.0224 m^2, `C_L` 0.5714,
    `C_D` 0.1731 (L/D 3.3), `k_r` 250 ms, dynamic stability 70%, initial speed 10, min 5, max 18 m/s, `dt` 10 ms;
    5,000 to 20,000 birds; horizontal wrap-around plus ground and ceiling avoidance; grid-accelerated 7-nearest.
    OPENED: https://arxiv.org/abs/2404.17804
21. Inertial spin model (Cavagna, Attanasi et al.). Second-order dynamics so that a turn travels through the flock
    as an undamped wave rather than diffusing. State per bird: direction `v` (speed fixed `v0`), spin `s` (the
    curvature of the path, `R ~ v0 chi / |s|`):
    `dv/dt = (1/chi) s x v`; `ds/dt = v x [(J/v0^2) sum_j n_ij v_j - (eta/v0^2) dv/dt + xi/v0]`.
    `chi` is spin inertia, `eta` friction on the spin, `J` alignment strength, `n_c` = 6 neighbors in their runs. The wave speed in
    the underdamped limit is `c_s = a * sqrt(n_c J / chi)`; high `eta^2/chi` (overdamped) is Vicsek-like and
    the turn dies out, possibly splitting the flock; low `eta^2/chi` carries the turn through the whole flock. Measured
    in 12 starling flocks (speeds 7-12 m/s), the turn signal travels 10-20 m/s with negligible attenuation. OPENED:
    https://ar5iv.labs.arxiv.org/html/1403.1202 and https://arxiv.org/abs/1303.7097
22. Projection model (Pearce et al. 2014): flocks self-organize to the density at which a bird can just see out
    of the flock (marginal opacity), and birds respond to the flock's visual projection. It needs a per-bird view
    rasterization, which we judge too costly for 64k birds. SNIPPET: https://arxiv.org/abs/1407.2414

### Specialized behaviors

23. Predator, observed. Storms et al. 2019 analyzed 182 hunting sequences (210 falcon attacks) at two Rome roosts
    (up to 20,000 and 60,000 starlings). Escape patterns, counts and timing: blackening (the flock densifies; most
    common, 289, within 4 s before to 2 s after an attack), wave events (mainly after medium-speed attacks; 3.5 s
    long, 2.9 pulses, 0.86 s between pulses), flash expansion (only after attacks, never before; likelier for fast
    attacks from above), split (after only 21.7% of flash expansions), merge, flock dilution, cordon, vacuole
    (rare, 5). OPENED: https://pmc.ncbi.nlm.nih.gov/articles/PMC6404399 . Wave speed averaged 13.4 m/s in the
    original study, close to the falcon's 11-15 m/s (SNIPPET via Hemelrijk 2015, original not reached:
    https://research.buaa.edu.cn/en/publications/propagating-waves-in-starling-sturnus-vulgaris-flocks-under-preda/ ).
24. Predator, modeled. Hemelrijk, van Zuidam and Hildenbrandt 2015 get agitation waves in StarDisplay by one rule:
    the attacked bird performs an escape manoeuvre (a "zig": roll to one side and back, 0.25 s out plus 0.30 s back,
    force weight 1 N, 1 s refractory), and each bird repeats the manoeuvre when any of its nearest 2-7 neighbors does,
    after a reaction time of 0.076 s plus 0.05 s cue identification. Without repetition, or with speed-up-forward as the
    manoeuvre, there is no wave. Wave speed (3.7-25 m/s) rises with repetition range and spacing and falls with
    reaction time; it does not depend on flock size; flock 2000 birds, nearest-neighbor distance 1.3 m. The
    predator is not simulated: the hindmost bird is simply made to escape first. OPENED:
    https://pmc.ncbi.nlm.nih.gov/articles/PMC4564680
25. Hawk, the chaser. Peregrines fly terminal attacks on proportional navigation with median `N` about 2.6 against
    stationary targets (near the missile optimum of 3). Harris's hawks chasing an erratic lure in clutter fit a
    mixed law `gamma_dot = N * lambda_dot(t - tau) - K * delta(t - tau)` with `N` = 0.7, `K` = 1.2 s^-1, `tau` = 0.09 s,
    median prediction error 0.34 m; `K` = 0 is pure PN, `N` = 0 is pure pursuit. The authors argue low `N` suits close pursuit
    through clutter and `N` near 3 open-field interception. OPENED (the 2019 paper; falcon `N` is quoted from it):
    https://pmc.ncbi.nlm.nih.gov/articles/PMC6560099 ; the 2017 falcon paper is SNIPPET:
    https://pubmed.ncbi.nlm.nih.gov/29203660 . For a cheaper story Reynolds' pursuit (aim at the quarry's predicted
    position) and evasion (flee the predicted position) are enough (finding 4).
26. V and echelon formations (Bajec and Heppner 2009 review). Line formations belong to big birds (geese,
    pelicans, cormorants, ducks); cluster formations to pigeons, starlings, blackbirds. Canada geese in a V: leg angle
    34 +- 6 deg, body spacing 4.1 +- 0.8 m, flock size 18 +- 12 (Gould and Heppner 1974); radar saw 38-124 deg, varying 5-40 deg
    between sweeps; pelicans 67 +- 8 deg, in Vs only about 10% of the time; single staggered lines (echelons) are more
    common than Vs among Canada geese (104 formations). Lissaman and Shollenberger predicted 120 deg and a 71% range
    gain; revisions say 51%, field flocks about 2-36%. Vision hypothesis: a V of 58 deg or wider lets every bird see
    every other bird, because the goose has a 29-deg blind cone each side of the tail line. In pigeon turns of 8-11
    birds, flight paths cross: after a 180 deg turn the former leader is at the back, so a persistent front-runner is
    not what real flocks do. OPENED: https://lrss.fri.uni-lj.si/people/ilbajec/papers/ilb_ab09.pdf
27. Nathan and Barbosa 2008: three distributed rules (seek the nearest bird; else seek the nearest position with
    an unobstructed forward view; stay in the gap while the effort to keep up is lower in the upwash) produce V-like
    shapes. Search angle `alpha/2` each side, `alpha` 180 deg gives the cleanest V; the aerodynamically best lateral
    offset is `lambda = (pi/4 - 1) w / 2`, about -0.107 wingspans (wings overlap by about a tenth of a span); simulated
    flocks of 15-35 on a 2D grid with fixed lateral and longitudinal steps. At `alpha` 170 deg stabilization is
    slower and fragmented lines are likelier. OPENED: https://arxiv.org/abs/cs/0611032 . Ibis wingtips flap in phase
    when offset sideways (upwash) and in anti-phase when directly behind (SNIPPET, Portugal et al. 2014):
    https://www.nature.com/articles/nature12939
28. Leaders and followers beyond Reynolds: in homing pigeons a hierarchical leader network can be read from time
    delays between birds; the average position in the flock correlates with rank (Nagy et al. 2010, SNIPPET:
    https://pubmed.ncbi.nlm.nih.gov/20376149/ ). With finding 8, our hybrid is "a few informed birds carry the goal;
    everyone follows social rules; no one is the permanent leader".
29. Ground, terrain and obstacles in the literature: Reynolds' predictive cylinder (finding 4); Flock2 adds ground and
    ceiling avoidance, no detail given (finding 20); none of the models we read has real terrain. The nearest idea is
    StarDisplay's vertical spring to a preferred height (finding 18). Our design is in section 6, item 7 (OURS).
30. Home range without walls: StarDisplay's roost force acts only on outward heading and only lateral, so the
    flock turns back before it leaves rather than being pulled to a point (finding 18); Flock2 wraps horizontally
    (a visible pop for a camera that sees the edge) and uses a density-based boundary term for cohesion, not for range
    (finding 20); Reynolds' containment predicts the position and steers inward (finding 4). Couzin 2005 steers the
    group with a goal direction on a few informed birds (finding 8).
31. Landing and take-off. Pigeons landing on a perch hold the rate of change of tau (time to contact) constant,
    not time to contact itself (Lee, Davies, Green, van der Weel 1993; SNIPPET, the PDF returned 403):
    https://cob.silverchair.com/jeb/article-pdf/3412323/jexbio_180_1_85.pdf . OURS: a constant deceleration to a
    stop at the perch is `tau_dot = -1/2` (`d = v^2/(2a)`, `tau = d/v = v/(2a)`), so the controller below targets a
    speed of `sqrt(2 a_brake d)` as Reynolds' arrival does. Flock landing has been modeled as a collective
    decision: each bird carries a landing intent with an Ising-like coupling to neighbors, and the coupling makes the
    switch sharper and more synchronized than independent birds (SNIPPET: https://arxiv.org/pdf/1202.3037 and
    https://arxiv.org/pdf/1007.4453 ). Birds on a wire sit nearly evenly spaced, closer when the flock is larger,
    "like people in a movie line" (a news report of a Rutgers-Camden study, no distances; OPENED:
    https://www.ajc.com/lifestyles/environment/birds-perching-wires-allow-personal-space/S8w05zpT6Rq9nghiAtzN2L ).
    We found no measurements of wire spacing in meters, of take-off cascades on wires, or of a songbird's approach
    speed to a perch. UNVERIFIED everywhere below.

### Integration, noise and clamps

32. Time scales in the literature: Couzin 0.1 s step (fish latency); StarDisplay 5 ms integration with 50 ms
    steering refresh; Flock2 10 ms; Reynolds one step per frame. A starling's startle reaction time is 76 ms to light
    and 81 ms to sound (Pomeroy and Heppner 1977; SNIPPET: https://digitalcommons.uri.edu/bio_facpubs/360 ). So
    a steering refresh at 20 Hz is already faster than the animal.
33. Noise in the literature: Vicsek a uniform random angle; Couzin a Gaussian rotation, sigma 0.05 rad (0-0.2
    tested), and noise at either extreme kills the interesting states (finding 6); StarDisplay a random unit vector at
    0.01 N, "10% of the steering force", each steering update (white); Reynolds warns that per-frame random forces
    look jittery and uses a persistent wander (findings 4, 15).
34. Clamps in the literature: Reynolds truncates force and velocity; Couzin clamps the turn angle per step; Flock2 clamps speed
    to 5-18 m/s around 10 and lets the aerodynamics do the rest; StarDisplay clamps nothing explicitly and relies on bounded forces
    plus the lift/speed coupling (finding 16).
35. Determinism on WebGPU. WGSL does not specify a rounding mode for f32 and lets implementations reassociate operations and
    fuse multiply-adds when the result is at least as accurate. So identical code on a different GPU or driver can
    give different bits, and a chaotic flock amplifies that. OPENED: https://www.w3.org/TR/WGSL/#floating-point-accuracy .
    OURS: replay is exact per machine and driver, not across machines; avoid float atomics and order-dependent
    reductions, break k-nearest ties by index, and drive all noise from an integer hash of `(seed, bird id, step)`
    rather than a stateful generator. Cross-machine bit equality is a non-goal; statistical equality (same look)
    is what the shots need.

## 2. The menu compared

| Model | Rules and state per bird | Neighbors | What it gives | Why it is or is not for us |
|---|---|---|---|---|
| Reynolds 1987/1999 | 3 vector rules, summed; position, velocity | metric radius + angle | Simple, a hundred lines | Metric neighbors split flocks; no flight physics, so no banking or sink; the three rules alone make snakes and need a cap on force |
| Couzin 2002 | repulsion, orientation, attraction zones, hard priority | metric zones | Four named states; one clean artist slider (`Delta r_o`) | Hysteresis and fragmentation near the edges; no flight model; zone widths are metric, so density changes break it. Borrow the state map |
| Vicsek 1995 | alignment + noise, fixed speed | metric | Order transition | No cohesion; theory only |
| Cucker-Smale 2007 | alignment weighted by distance, all pairs | all | A convergence proof | O(n^2); theory only |
| StarDisplay 2010 | forces: separation (hard sphere), cohesion (centrality), alignment, speed spring, roost; lift/drag, banking | topological 6.5 | Looks like starlings; fixed-step, bounded, SI units; known parameter table | Needs a home attractor; roost force is the weakest part; Euler-angle-free bank is cheap. **Core** |
| Flock2 2024 | rules become desired yaw and pitch, then turn-rate-limited aerodynamics | topological 7 | Smoother, banked turns; spontaneous waves; boundary term from density, not a roost | Quaternions and an angle-of-attack lookup cost more per bird; same ideas fit a simpler form. **Borrow** the turn-target idea and the density boundary |
| Inertial spin | second-order direction (spin and inertia) | topological 6 | Turn waves at 10-20 m/s without a predator | One extra vec3 of state per bird; tuning `eta^2/chi`; a good slider pair. **Optional tier** |
| Projection (Pearce) | respond to visual silhouette | visual | Explains marginal opacity | Per-bird rasterization; skip |
| Closed form (today's `birds.js`) | delayed copies of a looping leader | none | Free; random access in time | No splitting, merging, predator or perch; Matt reversed this decision |

## 3. Failure modes and fixes

| Symptom | Cause | Fix |
|---|---|---|
| Jitter, buzzing | Force jumps at zone edges; steering recomputed each step from noisy neighbors; white noise each step; step too long for the closing speed | Bounded smooth kernels (StarDisplay's halved Gaussian, finding 18); refresh steering at 20 Hz, integrate at 60 Hz (finding 15); wander as an Ornstein-Uhlenbeck process, not white (finding 4); clamp acceleration to `g tan(bank max)`; time step <= 1/60 s so closing speed times `dt` stays under the hard-sphere radius |
| Collapse into a ball, overlaps | Cohesion beats separation; no hard core; weak repulsion in tight packing | Maximal separation inside the wingspan and no cohesion inside it (finding 18); topological cohesion; slider floors on `r_h` |
| Orbiting, milling (torus) | Couzin: small orientation zone with large attraction zone; also a point attractor with constant speed gives circles | Keep alignment width above about 2 body lengths; wider rear-free field of perception (finding 6); the home force acts on heading only when going out (finding 18) |
| Endless uniform cruising | Stationary statistics: no events | A moving goal on a few informed birds (finding 8); the hawk and alarm layer; orientation waves (finding 20-21); slow modulation of alignment weight; per-bird speed variation (finding 7) |
| Splitting forever | Metric neighbors with changing density; no reason to rejoin | Topological neighbors (finding 11); weak long-range cohesion to the flock centroid; home range; a merge rule for two flocks within `r` of each other and moving similarly |
| Boundary pile-up or pop | Hard walls, reflection, wrap-around | Soft heading-dependent home force (finding 18); containment by prediction (finding 4); never wrap |
| Stalling, speed collapse | Drag without thrust; climbing too hard | Lift/drag coupling plus speed spring (finding 16); `v_min` of 0.5 `v0` |
| Crash into terrain | No look-ahead | Section 6, item 7 |
| Flocks drift out of the area | No anchor | Home range, finding 30 |
| Different result on replay | Float atomics, order, stateful RNG | Finding 35 |

## 4. Sliders, units and ranges

Raw parameters are expressive but not equally so. We expect five macro sliders to carry most of the look, each
mapping to two or three raw values, with the raw table in an "advanced" fold. The macro mapping is OURS.

| Macro slider | Moves | What Matt sees |
|---|---|---|
| Tightness | `r_sep`, `w_c`, centrality gain | sparse ribbon to dense ball |
| Order | `w_a`, noise, per-bird variation | ragged cloud to parallel sheet (Couzin's four states) |
| Agility | turn time constant, bank max | lazy goose arcs to snappy starling swerves |
| Wander | home radius, goal weight, informed fraction | hangs about versus commutes |
| Alarm | hawk rate, flee gain, repetition range | calm to wave-and-flash |

Raw parameters. "Source" gives what the default and range stand on; OURS means a judgment call from the sources
named. Accelerations, not forces, so mass drops out; `g` is 9.81 m/s^2.

| Parameter (unit) | Songbird 20-40 cm (starling/blackbird, 50-80 g, wingspan 0.3-0.4 m): default (range) | Goose (Canada, 3.9 kg, wingspan 1.3-1.8 m): default (range) | Source |
|---|---|---|---|
| Cruise speed `v0` (m/s) | 11 (8-16) | 14 (11-20) | starling 10 (StarDisplay, Flock2); wind tunnel 8-18 (SNIPPET: https://cob.silverchair.com/jeb/article/198/6/1259/6940/Neuromuscular-control-and-kinematics-of); Attanasi flocks 7-12; goose cruise 13.9 m/s (SNIPPET: https://cob.silverchair.com/jeb/article-pdf/175/1/317/3380952/jexbio_175_1_317.pdf) |
| Speed clamp (x `v0`) | 0.5-1.5 | 0.6-1.4 | Flock2 5-18 around 10; OURS |
| Topological neighbors `n_c` | 7 (3-12) | 3 (2-5) | Ballerini 6.5; goose UNVERIFIED (one or two predecessors in a line) |
| Target nearest-neighbor spacing (m) | 1.2 (0.6-3) | 4 (2.5-8) | Ballerini 0.68-1.51; goose 4.1 +- 0.8 (Gould and Heppner via Bajec) |
| Separation radius `r_sep` (m) | 2.5 (1-8) | 8 (4-16) | StarDisplay 4 m at spacing about 1 m, 2 m at 1.3 m (Hemelrijk 2015); ratio about 1.5-3 times spacing, UNVERIFIED |
| Hard radius `r_h` (m) | 0.2 (0.1-0.4) | 0.8 (0.5-1.2) | about half a wingspan: StarDisplay 0.2 for starling; goose OURS |
| Separation `w_s` (m/s^2) | 12 (4-20) | 5 (2-8) | StarDisplay 12.5; goose OURS, capped by its bank limit |
| Alignment `w_a` (m/s^2) | 6 (1-12) | 2.5 (0.5-5) | StarDisplay 6.25 |
| Cohesion `w_c` (m/s^2) | 12 (2-20) | 4 (1-8) | StarDisplay 12.5; Flock2 cohere weight is 150x smaller than align, so wide range |
| Rear blind cone (deg, total) | 90 (0-120) | 58 (0-90) | StarDisplay 2 x 45; goose 29 each side (Heppner 1985 via Bajec) |
| Turn response time (s) | 0.25 (0.1-1.0) | 0.6 (0.3-2.0) | Flock2 `k_r` 250 ms; startle reaction 76 ms; goose OURS |
| Max bank (deg) | 50 (25-70) | 35 (20-45) | OURS; see the turn table below |
| Wander noise (m/s^2), correlation time (s) | 0.15 (0-1), 0.7 | 0.05 (0-0.3), 1.5 | StarDisplay 0.125; correlation time OURS |
| Home radius (m) | 250 (50-1000) | 800 (200-3000) | StarDisplay 150 m for a roost, scaled; OURS |
| Preferred height above ground (m) | 12 (2-60) | 40 (10-150) | birds plan: blackbirds 5-25 m (lane 1, UNVERIFIED); goose OURS |
| Flock size | 60 (8-400) | 15 (4-50) | lane 1: July flocks of tens; goose 18 +- 12 (Gould and Heppner) |
| Informed fraction, goal weight `omega` | 10% (0-50%), 0.3 (0-1) | 15% (0-50%), 0.4 (0-1) | Couzin 2005: 5% at 200, 50% at 10 |
| V leg angle (deg), echelon share | n/a | 45 (20-120), 0.5 (0-1) | 34 +- 6, 38-124, singles more common than Vs (Bajec) |
| Per-bird speed variation (CV) | 0.03 (0-0.1) | 0.03 (0-0.1) | StarDisplay about 0.01-0.015 gives position swapping; Couzin sorting |
| Alarm radius (m) | 40 (10-120) | 100 (30-300) | UNVERIFIED |

Level-turn kinematics for choosing the bank and turn-rate limits (OURS, physics: `a = g tan(phi)`,
`omega = a / v`, `r = v^2 / a`, load factor `1 / cos(phi)`):

| Bird | Speed | Bank | Lateral accel | Turn rate | Radius | Load |
|---|---|---|---|---|---|---|
| songbird | 12 m/s | 30 deg | 5.7 m/s^2 | 27 deg/s | 25 m | 1.15 g |
| songbird | 12 m/s | 45 deg | 9.8 m/s^2 | 47 deg/s | 15 m | 1.41 g |
| songbird | 12 m/s | 60 deg | 17.0 m/s^2 | 81 deg/s | 8.5 m | 2.0 g |
| goose | 14 m/s | 30 deg | 5.7 m/s^2 | 23 deg/s | 35 m | 1.15 g |
| goose | 14 m/s | 45 deg | 9.8 m/s^2 | 40 deg/s | 20 m | 1.41 g |

Two warnings for the artist surface. First, Couzin's hysteresis (finding 6): dragging a slider up and back down does
not restore the earlier flock. The panel needs a "reseed" button, and a baked shot must fix the slider values for the
whole run (or record the slider timeline). Second, the best single slider for dramatic effect in the Couzin map is the
orientation-zone width, which in our topological model is the alignment weight `w_a` against separation spacing; show
the four state names next to its range.

## 5. Recommended rule set

Decision: **StarDisplay's flight and social core, in SI accelerations, with flock-scoped exact topological neighbors,
Flock2's turn-target idea and density boundary only if banking looks wrong, Couzin 2005's informed fraction for the
goal, a bounded hawk layer, and a small perch state machine.** Reasoning:

- Topological k nearest, because metric flocks shatter under attack and when density changes (finding 11), and because
  it makes slider values mean the same thing at 10 birds and at 300.
- StarDisplay over plain Reynolds because the lift/speed coupling and banked turns are what make a flock read as birds
  (finding 19), they cost about 20 flops per bird, and every parameter has a SI default.
- No Euler-angle singularities: orientation is rebuilt from the velocity and a single bank angle `beta` per bird.
- A moving goal on a few birds rather than a roost spring, because flocks in the countryside travel (finding 8, 28, 30);
  the goal is the existing closed-form looping leader path from `birds.js`, so the flock stays near a path we can draw
  and cull by cell.
- Flock-scoped all-pairs neighbors because our flocks are small and we need bit-for-bit replay on one machine
  (findings 14A, 35). Estimated cost (OURS, UNVERIFIED until measured): 64k birds, one third refreshed per step,
  256 candidates each, is about 5.5 million pair tests per step, a small fraction of a millisecond on a 5070 Ti; the
  risk is dispatch overhead and shared-memory barriers, not arithmetic.
- Optional second-order turning (inertial spin) as a later tier if turns do not propagate well enough (finding 21).

Per-bird state (about 64 bytes): `pos` vec3, `vel` vec3, `bank`, `steer` vec3 (held between refreshes), `wander` vec3,
`mode` (fly, approach, perched, takeoff, flee timer), `flock id`. Per-flock uniforms: the parameter set, goal path
parameters, seed, home center and radius.

```
// fixed step dt = 1/60 s; steering refresh every 3rd step per bird (staggered by id)
fn step(i, n):
  P = params[flock[i]]
  if (n + i) % 3 == 0:
    nb = knn_tiled(i, P.nc)                       // finding 14A: top-nc by (d2, index), same flock only
    sep = coh = ali = 0
    for j in nb:
      d = pos[j] - pos[i]; r = |d|; u = d / r
      sep -= (r <= P.rh ? 1 : exp(-((r - P.rh) / P.sigma)^2)) * u       // all-round, bounded
      if !in_rear_cone(i, u, P.blind):
        if r > P.rh: coh += u
        ali += unit(vel[j]) - unit(vel[i])
    sep = P.ws * sep / len(nb)
    coh = P.wc * centrality(i) * unit(coh)                              // edge birds cohere harder
    ali = P.wa * unit(ali)
    goal   = informed(i) ? P.omega * P.wg * unit(goalDir(i) - fwd(i)) : 0   // closed-form leader path
    home   = P.wh * heading_out(i) * toward_inside(i)                   // soft, only when heading out
    alt    = -P.wz * (agl(i) - P.hpref) * up + terrain_lookahead(i)     // section 6, item 7
    flee   = sum over hawks within P.alarm: away_from_predicted(hawk)   // hawk layer below
    wander = ou_noise(i, n)                                             // hash(seed, i, n), tau_c ~0.7 s
    steer[i] = clamp_len(sep + coh + ali + goal + home + alt + flee + wander, P.amax)

  // every step: flight model (finding 16)
  f = unit(vel[i]); s = unit(cross(up_world, f)); u = cross(f, s)
  a_lat = dot(steer[i], s)
  bank[i] = clamp(bank[i] + dt * (P.win * a_lat - P.wout * sin(bank[i])), -P.bankmax, P.bankmax)
  up_b = u * cos(bank[i]) + s * sin(bank[i])                            // lift axis rolled by the bank
  v = |vel[i]|; k = (v / P.v0)^2
  a  = steer[i]                                                         // social part
  a += g * k * up_b - g * up_world                                      // lift minus gravity
  a += (g / P.LD) * (1 - k) * f                                         // thrust minus drag
  a += (P.v0 - v) / P.tau * f                                           // cruise speed spring
  vel2 = vel[i] + a * dt
  vel2 = clamp_turn(vel[i], vel2, g * tan(P.bankmax) / v * dt)          // turn-rate clamp
  vel2 = clamp_speed(vel2, P.vmin, P.vmax)
  pos[i] += vel2 * dt; vel[i] = vel2                                    // semi-implicit Euler
  ground_guard(i)                                                       // push up if under terrain + 0.5 m
```

Sanity check of the force balance (OURS): at cruise `k = 1`, level, no bank: lift `g` up cancels gravity, thrust
equals drag, the speed spring is zero, so the bird flies straight at `v0`. In a bank the vertical lift falls to
`g cos(bank)`, the bird sinks unless the climb term pays for it; the lift compensation term in finding 16 is the
paper's fix and should be added if sinking in turns looks too strong.

**Noise.** `ou_noise` is `n <- n e^(-dt/tau_c) + sigma sqrt(1 - e^(-2 dt/tau_c)) xi`, with `xi` three floats
from a PCG-style hash of `(seed, id, step)`. This is Reynolds' persistent wander (finding 4) in closed form and is
stateless except for `n`.

**Informed birds.** `informed(i)` is `hash(seed, flock, id) < informed_fraction`. `goalDir` points to a lookahead point on
the flock's closed-form path (a few seconds ahead of the flock centroid's projection on it). All birds still obey
the social rules, so no bird leads for long (finding 26).

**V and echelon (geese).** No search is needed. Each follower has a fixed `parent` index and `side` chosen at spawn
(chain: bird 2 behind and to the right of bird 1, bird 3 behind and to the left of bird 1, bird 4 behind bird 2 on the same side,
and so on). Target offset `o = R(parent heading) * (-back, lat)` with `lat` about 0.9 wingspans and `back` about
`spacing * cos(half leg angle)`; a PD term toward `parent.pos + o` replaces cohesion and alignment weights for that bird
while separation stays. Two chains meeting at the leader give a V; a single chain gives an echelon (the common case,
finding 26); `echelon share` picks one chain or two. The goal is carried by the first bird. Optionally keep wing phase
locked to the parent's when offset sideways and in anti-phase when directly behind (finding 27). OURS from findings
26-27; Nathan and Barbosa's search rules are a research tool and we do not need them.

**Hawk and alarm.** A few predator records (`pos`, `vel`, `state`), CPU-written per frame or simulated alongside.
States: soar (circle, as in `birds.js` today), stalk (fly toward the nearest flock centroid at cruise), stoop (the mixed
law of finding 25 toward a chosen bird, `N = 0.7`, `K = 1.2`, `tau = 0.09 s`; in open ground use `N` near 2.6), break off after 3-8 s or at the
target (a catch is rare, so it is optional and we would not render one). A bird within `alarm` of a hawk adds a flee
term (Reynolds evasion, finding 4), and sets `mode = flee` with a timer. The wave: a bird that reads any of its nearest
`rep` (2-7) neighbors in flee mode starts its own zig (a 0.55 s roll out and back, finding 24) after `0.076 + 0.05 s`
(so after about three 20 Hz steps), with a 1 s refractory timer. That one rule, plus the hawk coming from above,
gives the wave, the flash expansion (alarm radius times a high-speed attack) and the splits of finding 23, from
state we already have.

**Perch (power lines).** Per-bird `mode` is a small state machine, driven by a perch table of slots (the existing
`powerlines.js` supplies the catenary; slots sit on the wire at spacing `s_wire`, which we make a function of flock
size to follow the "closer when larger" observation, UNVERIFIED).
- fly to approach: when the flock's `landing intent` (a per-flock scalar rising on a slow schedule, and per-bird
  hash jitter) crosses a threshold; each bird claims a free slot by `hash`-ordered preference (deterministic;
  no atomics), then steers to a point 6-10 m before the slot and 1-2 m above the wire.
- approach: commanded speed `sqrt(2 a_brake d)` with `a_brake` 4-6 m/s^2 (songbird, UNVERIFIED), floor 2-3 m/s at
  contact (UNVERIFIED), pitch up in the last meter (flare), then `mode = perched`, position pinned to the slot, wings
  folded. Intent coupling: a bird's landing intent also rises with the number of its neighbors that have landed
  (finding 31).
- perched: no social terms. Take-off triggers: a flee alarm within its radius; or the fraction of its two wire neighbors
  departing times a gain exceeds a hash threshold (a cascade down the wire at the speed of reaction, 0.08-0.2 s per
  bird); or the flock's schedule.
- take-off: a ballistic drop of 0.3-0.5 m and a climb at 3-5 m/s for about 0.5 s (UNVERIFIED), wire treated as an
  obstacle (steer under, not over, for the first second), then the flock rules resume, goal pointing away from the
  wire.

## 6. For fields

1. **Adopt StarDisplay's core with flock-scoped tiled all-pairs k-nearest.** Order of work: (a) one flock of 64
   birds, 60 Hz integration with steering at 20 Hz, no goal, no hawk, to check that spacing, banking and the speed
   spring give a stable flock for 60 s; (b) per-flock workgroups at 3,000 flocks of 21 to confirm the cost; (c) add the
   goal, home, altitude and terrain terms; (d) the hawk; (e) perch; (f) geese chains. Each is one commit and one shot.
2. **Keep the output interface identical to today's.** `birdsAround` hands the renderer `x, y, z, kind, vx, vy, vz,
   roll, wing angles, fold, id, count`. The sim writes `pos`, `vel`, `bank` per bird; wing angles and fold stay
   closed-form per bird id and time (flap bursts gated by climb and bank; glides in dives), so the renderer, pixel
   clamp, sound and the per-flock voice count do not change.
3. **Replay.** State at time `t` is the sim from the flock's birth at its fixed 60 Hz grid, so a shot at an arbitrary
   `t` costs `t * 60` steps. Hide that with flock epochs of 60-120 s: a flock is born at an epoch boundary from
   `(seed, cell, epoch)` outside the visible range or with a fly-in, run for the epoch, and fades out; the replay for any
   shot is at most 3,600 to 7,200 steps, and only flocks within view are replayed, which a workgroup-resident flock can do
   in one dispatch with an inner loop (OURS; cost UNVERIFIED, one 256-bird flock is 256 x 256 x 7,200 = 470 million
   pair tests, so we should refresh at 20 Hz during replay and measure). Live runs just step with time. The per-flock
   workgroup design is what makes this tractable; a grid would not.
4. **Sliders.** Five macro sliders (Tightness, Order, Agility, Wander, Alarm), the raw table behind an "advanced" fold,
   a reseed button (Couzin hysteresis), an explicit species switch that swaps the whole default column (songbird,
   goose). Panel values go into the replay key, or the shot is not reproducible.
5. **Delete, per directive 6, when this ships:** the leader-delay machinery for blackbird flocks in `birds.js`, once
   the sim replaces it where it looks better. Keep the hawk and swallow closed forms (they are single birds).
6. **Slider hot reload.** Parameters are uniforms; no recompile on drag.
7. **Terrain sampling (OURS).** `terrain_lookahead`: sample the ground height 1.5 s ahead along the
   velocity (at `v0` 11 m/s that is 16 m, matching a 15 m turn radius at 45 deg bank) and one point to each side; steer
   by the vertical error to `hpref` and, if the ahead sample is above the flight altitude minus a margin, add a
   climb command proportional to the overshoot. Cost is two or three ground evaluations per steering refresh, so
   about 64k ground samples per step at 64k birds (a third of them refresh, times three). The TSL ground height (`makeGround` in `road.js`) is the thing to call; ask
   the GPU lane whether it can be sampled inside a compute pass. Obstacles (shelterbelts, wires, grain bins): circles
   from the cell hash, steered with Reynolds' lateral rule. The ground guard of last resort is a clamp.
8. **Hawk (OURS).** Hawks can stay closed-form soaring circles until a flock is within about 400 m, then
   hand over to the stalk and stoop states; the existing circles give the stalk a natural start point.

## 7. Open questions

- GPU API in three.js 0.187: workgroup shared arrays, `workgroupBarrier`, indirect dispatch, and how many storage
  buffers a TSL compute node can bind. Lane 04 should answer; our all-pairs design needs shared memory (about 8 KB per
  256 positions) and barriers inside a node. Fallback: B or C (finding 14) with storage-only reads.
- Real wingbeat and flap-glide statistics per species for the renderer; not our lane.
- A starling flock's measured turn rates, bank angles and roll rates (we found no numbers in the papers we reached;
  Attanasi et al. have trajectories at 170 Hz and report radial acceleration but we read only the abstract and the
  results text, not the supplementary table). Without it, the bank table in section 4 stays OURS.
- How a songbird approaches and leaves a wire: speed at contact, spacing in meters, whether a departure cascades by
  imitation or by a common cue. We found no measurement. A short video study or a visit to a real wire would settle it.
- Whether our July flocks should include a murmuration at all (birds lane, finding 4): it decides if grid C is ever
  used.
- Goose parameters are mostly OURS. If goose flocks stay a minor feature, the songbird column is the one to tune
  first.
- The StarDisplay published table versus the arXiv preprint: check `r_sep`, `w_*` and `w_beta_*` against the Behavioral
  Ecology paper before trusting 12.5 m/s^2 as a default; we set our own defaults by eye anyway.
- Do the topological slider semantics survive the 20 Hz staggered refresh? Measure by logging flock polarization
  (Couzin eq. 4) and nearest-neighbor distance (Ballerini `r1`) against the targets in finding 11 and 17.
- Exact `tau_dot` that pigeons hold when landing and the ideal `a_brake` for a 50 g bird: Lee et al. 1993 full text.
