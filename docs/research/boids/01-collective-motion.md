# Collective motion in real bird flocks: what a simulated flock must get right

Scope: the measured science of how real flocks move (interaction rule, correlations, turns, shape, predator escape,
V formations), so a GPU boids flock in fields looks like a real flock from a distance and not like a naive blob. Lane
01 of the boids research. Written 2026-12-03. Tags: OPENED = we read the full text (arXiv or PMC PDF, or a PMC page);
EXTRACT = we opened the page but only through a fetch summarizer, so numbers are as it reported them; SNIPPET = from a
search-result summary only; DERIVED = our arithmetic on opened numbers; UNVERIFIED = our recollection or estimate,
no source in hand. PNAS, Nature, Animal Behaviour and the Auk PDFs returned 403 or a login redirect, so every PNAS
paper below was read as its arXiv preprint; published numbers may differ slightly. Almost all hard data is for
winter European starlings at dusk over a Rome roost (122 to 4268 birds, 3D stereo photography). Nothing we found
measures a July prairie flock of 15 to 80 blackbirds, so scaling down is our inference (see open questions).
Starling body length 0.2 m, wingspan 0.4 m (OPENED, Ballerini SM); red-winged blackbird wingspan 31 to 40 cm (lane
birds/01), so starling numbers transfer to our birds in meters.

## 1. Top findings

### A. The interaction rule

1. **Each bird interacts with about 6 to 7 neighbors, counted, not measured in meters.** STARFLAG reconstructed 10
   roost flocks of 448 to 2631 starlings. The interaction range, measured as the neighbor rank where the anisotropy of
   the neighbor distribution falls to its isotropic value (g = 1/3), is n_c = 6.5 +- 0.9 SE. Across flocks whose
   sparseness varied twofold (r1 0.68 to 1.51 m), n_c did not correlate with sparseness (R2 = 0.0002, P = 0.97) while
   the metric range r_c did (R2 = 0.78, P = 0.0007). A topological rule wins. OPENED:
   https://arxiv.org/abs/0709.1916 (PDF https://arxiv.org/pdf/0709.1916; published PNAS 105:1232, 2008,
   DOI 10.1073/pnas.0711437105).
2. **Neighbors are anisotropic: there are almost none directly ahead or behind.** The map of each bird's nearest
   neighbor, in the flock's frame, shows a "striking lack" of neighbors along the direction of motion, and a
   distant-neighbor map is uniform, so the hole comes from the interaction. The anisotropy is stable in the flock
   frame; Ballerini et al. read it as a vision effect. OPENED: same paper. Hildenbrandt et al. 2010 reproduce it only
   when separation has no rear blind angle (a rear blind angle puts neighbors exactly ahead and behind, tau = -0.11
   against data). OPENED: https://arxiv.org/abs/0908.2677
3. **Density is a hard spacing, not a soft one.** Nearest-neighbor distance r1 = 0.68 to 1.51 m across the ten
   flocks, which is 3.4 to 7.5 body lengths (BL 0.2 m) or 1.7 to 3.8 wingspans. The densest flocks sit at about
   3.5 BL and 1.7 WS (Ballerini SM quote: "r1 ~ 3.5BL and r1 ~ 1.7WS"). The nearest-neighbor distance histogram
   changes at about a wingspan (0.4 m) and is skewed to the right (skew +0.36 and +0.39 in two flocks), as if each
   bird carried a hard sphere of wingspan diameter. OPENED: Ballerini SM and Hildenbrandt 2010 (above).
4. **Why topological: it keeps cohesion when density changes.** In a self-propelled-particle test with an imposed
   predator-like perturbation, metric flocks most often break into 5 pieces (modal M = 5); topological flocks most
   often stay whole (modal M = 1), and the result held for flat and 1/distance weights. OPENED: Ballerini 2008. The
   authors link 6 to 7 to the pigeon subitizing limit (below 7 objects); that is their hypothesis, not data.
5. **The maximum-entropy view agrees.** Bialek et al. built the minimal model that matches measured neighbor
   correlations (it is mathematically a Heisenberg magnet, J aligning each bird with its n_c nearest neighbors).
   Fitting 21 flocks gives n_c = 21.2 +- 1.7 raw; calibrating against the model's finite-size bias gives a true
   interaction range of 7.8, "in reasonable agreement" with 7.0 +- 0.6 from Ballerini. n_c, not r_c, is the
   density-independent number. The model, with no free parameters, predicts the scale-free correlation length.
   OPENED: https://arxiv.org/abs/1107.0604 (PNAS 109:4786, 2012). A follow-up fits speed control too and finds that
   even a factor of two change in the variance of the speeds would break the observed correlations; the data panel
   labels the fractional speed variance of one flock snapshot at about 0.0049 (SD about 7% of mean speed; DERIVED
   from a figure label in the text extraction, treat as approximate). OPENED: https://arxiv.org/abs/1307.5563
   (PNAS 111:7212, 2014).

### B. Correlations: what makes a flock one animal

6. **Order is very high.** Polarization Phi (length of the mean unit velocity) is 0.96 +- 0.03 SD over 24 flocks
   of 122 to 4268 birds (range 0.844 to 0.995; mean 0.9645 DERIVED). A polarization of 0.96 is a typical angular
   spread of about 16 degrees RMS (DERIVED from Phi = 1 - <theta^2>/2); the range 0.91 to 0.99 is 8 to 24 degrees.
   Measured at 170 Hz in later work Phi is lower, 0.757 to 0.959, because wingbeat zigzag and noise count
   (Attanasi, finding 9). OPENED: https://arxiv.org/abs/0911.4393 (Cavagna et al., PNAS 107:11865, 2010).
7. **Correlation length scales with flock size: scale-free.** The distance at which velocity-fluctuation
   correlation crosses zero is xi = 0.35 L (Pearson r = 0.98, n = 24), where L is the flock's longest extent
   (9.1 to 85.7 m in the data). So correlated heading domains are about a third of the flock, in every flock, and each
   domain has an anti-correlated partner: "just two domains (the minimum number) span the entire system." The
   asymptotic decay exponent is tiny (gamma = 0.19 +- 0.08, compatible with 0): "two birds 1 m apart in a 10 m wide
   flock are as strongly correlated as two birds 10 m apart in a 100 m wide flock." Speed fluctuations are
   scale-free too (gamma = 0.19 +- 0.11). A synthetic exponential-decay correlation gives small independent domains
   instead. OPENED: Cavagna 2010 (above). Our fit to its Table S1 (24 flocks): L = 0.56 N^0.61 m, r = 0.88 in log
   space (DERIVED; the data span N = 122 to 4268, so anything below ~100 birds is extrapolation).
8. **Models with a fixed metric alignment radius cannot make this.** Hemelrijk and Hildenbrandt tested their
   StarDisplay model for the correlation-length slope: with 6.5 interaction partners the slope is 0.44 (real birds
   0.35); with 50 partners it is 0.79 and the flock is also tighter, more polarized and constant in shape. More
   partners make a stiffer, rounder, less alive flock. EXTRACT: https://pmc.ncbi.nlm.nih.gov/articles/PMC3150374
   (PLoS ONE 6:e22479, 2011; the fetch read characters 0 to 100,000 of 113,832).
9. **Opacity is a density rule: flocks sit at "marginal opacity".** Pearce et al. define opacity as the fraction of
   sky a distant observer sees obscured by the flock. In their images it is intermediate: UK starling flocks give a
   Gaussian fit mean 0.30 (variance 0.059, n = 118 uncorrelated measurements, 2D projections); public-domain
   photos give mean 0.41 (variance 0.012); their stated overall range is 0.25 to 0.6. A mean-field estimate
   P_sky = exp(-rho b^(d-1) R) shows opacity is violently sensitive: halving spacing and size takes opacity from
   50% to 94% in 3D. Models with metric density control become fully opaque for flocks above about 100 birds.
   Their hybrid projection model (each bird turns toward the boundaries between dark and light in its view,
   plus alignment with 4 neighbors) holds opacity steady for any N. OPENED: https://arxiv.org/abs/1407.2414
   (PNAS 111:10422, 2014, DOI 10.1073/pnas.1402202111). The opacity figures are 2D, brightness-dependent image
   estimates, not 3D measurements; the authors say tracking in dense 3D flocks is biased.

### C. Turning

10. **A turn starts with a few birds and sweeps through the flock at 10 to 20 m/s with no loss.** At 170 Hz, 12
    turning flocks of 50 to 595 birds: the first birds to turn are physically close to each other (the mean
    distance among the first five does not scale with flock size), and the turn spreads linearly in time like
    sound, x = c_s t, with c_s = 9.41 to 21.32 m/s across flocks (Table I; mean about 15, DERIVED). Peak radial
    acceleration barely decays from first to last bird. The rank curve scales as r(t) ~ t^3.2, so distance x ~
    r^(1/3) ~ t^1.07. The same paper reports c_s rising with order: c_s ~ 1/sqrt(1 - Phi) (R2 = 0.74, P = 3.1e-4,
    12 flocks), which the authors derive from a conserved "spin" (behavioral inertia). The carried quantity is
    heading, not density; density does not wave during a turn. A 50 ms average pairwise lag is within physiological
    bird reaction time. OPENED: https://arxiv.org/abs/1303.7097 (v1, 28 Mar 2013, titled "Superfluid transport of
    information in turning flocks of starlings"; we believe the published version is Nature Physics 10:691, 2014,
    "Information transfer and behavioural inertia in starling flocks", UNVERIFIED, so published numbers may differ).
11. **Turns are equal-radius turns: trajectories cross, speed stays constant.** All birds follow paths of about the
    same radius of curvature, not parallel paths, so inner and outer birds do not speed up or slow down and
    "trajectories cross." Starlings also flap at about 10 Hz (the trajectory zigzag in the paper's inset).
    OPENED: Attanasi (above). Hildenbrandt/Hemelrijk's model reproduces it, and the consequence is visible: after
    a turn each bird is in a different place inside a flock whose shape is preserved but whose orientation to the
    heading has changed; with banking and a roost attractor, flock shape swings during turns. OPENED:
    https://arxiv.org/abs/0908.2677

### D. Murmuration shape and the StarDisplay model

12. **Real flocks are flat sheets, not oblong blobs.** Empirical shape for ten roost flocks (as tabulated in
    Hildenbrandt 2010 from Ballerini 2008b; N = 448 to 2631): thickness I1 = 5.2 to 19.0 m, medium axis I2/I1 =
    1.9 to 3.6, long axis I3/I1 = 4.0 to 6.9, volume 930 to 33,487 m3 (voxel count; from the table). The shortest
    axis is nearly vertical (|I1.G| = 0.92 +- 0.06), the center-of-mass velocity is nearly horizontal (|V.G| =
    0.13 +- 0.06) and lies in the flock's plane (|V.I1| = 0.19 +- 0.11). They are "seldom oblong in the movement
    direction," unlike fish schools. Density (N / voxel volume, DERIVED) is 0.05 to 0.84 birds/m3, lower in the
    larger flocks. Border is denser than interior in real data (the model gets this slightly wrong).
    OPENED (second-hand for the empirical column): https://arxiv.org/abs/0908.2677 Table 2.
13. **StarDisplay (Hildenbrandt, Carere, Hemelrijk 2010) is the reference model, and its parameters are public.**
    Time step 5 ms, steering reaction 50 ms, cruise speed 10 m/s, mass 80 g, lift/drag 3.3, topological range 6.5
    (interaction radius adapts: R_i(t+du) = (1-s) R_i + s (Rmax - Rmax N_i/n_c), s = 0.1), max radius 100 m, hard
    sphere r_h = 0.2 m, separation radius r_sep 1.6 to 5.4 m (tuned to r1), separation weight 1 N with a halved
    Gaussian, rear blind angle 2 x 45 degrees for alignment and cohesion only, alignment 0.5 N, cohesion 1 N
    (strongest at the border, centrality C_c = 0.35), random force 0.01 N (about 10% of steering), speed
    relaxation tau 1 s, roll-in weight 10 and roll-out 1, roost radius 150 m, horizontal roost pull 0.01 N/m,
    vertical roost spring 0.2 N. Fixed-wing lift/drag gives altitude loss while banking. It reproduced 10 of 18
    statistical tests against Rome data. It fails on absolute volume and thickness (too small), border density,
    and altitude variation (too level). OPENED: https://arxiv.org/abs/0908.2677 Table 1.
14. **What the model needs, found by switching each part off.** Banking while turning, attraction to a roost
    region, a hard sphere of wingspan, a big flock (>500 birds), and all-round repulsion are all required.
    Without banking the flock stays long and oblong and circles the roost edge; without the roost pull it flies
    straight and thick; without the vertical spring it is thick. Aspect ratios and volume vary mostly during turns
    (the flock compresses and its shape swings, thickness barely changes). A 200-bird flock is more spherical and
    varies less than a 2000-bird flock; lengths about 20 m versus 50 m. OPENED: Hildenbrandt 2010; EXTRACT: Hemelrijk
    and Hildenbrandt 2011 (PMC3150374), which adds that fewer interaction partners, sharper turns and banking all
    increase shape variability, and that higher speed variability reduced it (contrary to expectation; model speed
    CV only 0.01 to 0.015).
15. **Birds swap places continuously: super-diffusion.** In the flock frame, birds move faster than Brownian
    walkers: diffusion exponent alpha = 1.73 +- 0.07 (6 flocks, 239 to 1246 birds), anisotropic. Neighbors change
    only through this random motion. Time for a bird to leave its neighborhood, border birds: about 0.8 s
    (diffusive estimate) to 2.5 s (measured exponential fit, flock 69-10). OPENED: https://arxiv.org/abs/1206.4434
    (Cavagna et al., 2013). Hemelrijk and Hildenbrandt 2015 matched this better by having each bird avoid only its
    single nearest neighbor (diffusion coefficient D 1.49 to 2.85, against 0.22 to 0.29 when avoiding 6 or 7;
    empirical alpha = 1.70, model 1.68 to 1.76) while still aligning and attracting at 6 to 7. EXTRACT:
    https://pmc.ncbi.nlm.nih.gov/articles/PMC4436282

### E. Predator escape

16. **A falcon attack produces a handful of named patterns, and one dominates.** 182 hunting sequences of
    peregrines on starlings at two Rome roosts (up to 20,000 starlings at Termini, about 60,000 at the other), 67
    analyzed in detail, 795 collective events, 210 attacks, filmed at 30 fps. Counts: blackening (the flock or
    part of it darkens) 289, the most common; split 119; merge 68; wave events 200 (as a table n); flash expansion
    60; flock dilution 35; vacuole 5, the rarest. Cordon is defined (two large parts joined by a thin string of
    birds) but not tallied in the text we read. OPENED: https://pmc.ncbi.nlm.nih.gov/articles/PMC6404399
    (Storms et al., Behav Ecol Sociobiol 73:10, 2019). The Results say seven types and the Discussion six, and
    attack counts disagree between sections (175 versus 200); the paper is internally inconsistent in places.
17. **Flash expansion is fast, rare, and rarely ends in a split.** Birds move radially outward from the flock; it
    follows an attack "four to ten times faster than any other pattern"; 25% of attacks were followed by one and
    83.3% of flash expansions were directly preceded by an attack; 78.3% had no subsequent split. It is more likely
    after fast attacks and attacks from above. Flock dilution (the flock spreads and lightens) lasts about
    15.0 +- 2.4 s after an attack. OPENED: Storms (above). Attack geometry counts: from above 121, side 36, below 18;
    attack speed medium 144, low 16, high 15.
18. **Agitation waves: dark bands moving away from the predator, about 3 s, about 3 pulses.** In Storms' sample a
    wave event lasts 3.5 +- 0.23 s with 2.88 +- 0.19 pulses (133 in total) and 0.86 +- 0.44 s between pulses
    (about 1.2 pulses/s); waves peak at medium attack speed and occurred 12.6 s after and 13.9 s before an attack.
    OPENED: Storms. Speed: Procaccini et al. 2011 report a mean wave speed of 13.4 m/s with a range of 3.66 to
    25.24 m/s (OPENED, as quoted in Hemelrijk et al. 2015 https://pmc.ncbi.nlm.nih.gov/articles/PMC4564680, which
    cites Procaccini et al. 2011, Animal Behaviour 82:759, ScienceDirect page not opened). A search-result summary
    of the abstract says single pulses reach about 25 m/s, 0.7 to 2 pulses per second, waves always travel away from
    the predator, and wave formation correlates with lower predation success (SNIPPET).
19. **The dark band is an orientation wave, not a density wave.** In StarDisplay a "skitter" (zigzag: roll sideways
    and back, a half zigzag gives one band, a full zigzag two) copied by the 6 to 7 nearest neighbors produces
    bands; a forward speed-up gives none; with birds drawn as spheres no band appears because the effect is wing
    planform area toward the observer changing as birds bank. Model wave speed 3.83 to 25.02 m/s, independent of
    flock size, rising with copy range and nearest-neighbor distance, falling with reaction time (mean 0.076 s, cue
    identification 0.05 s). Flock sizes tested 500 to 8000, default NND 1.3 m. EXTRACT: PMC4564680. Our arithmetic:
    about one hop of 1.3 m per 0.05 + 0.038 = 0.088 s gives about 15 m/s (DERIVED).
20. **Pulses fade out with distance from the attack because the roll angle shrinks, not because fewer birds copy.**
    16 wave events with 44 pulses in 5 Rome flocks: luminance amplitude is larger at the start location than at the
    end (W = 108, p = 0.007 per wave; n = 44 pulses at pulse level). In the model, decay appears only when each
    successive copy uses a smaller maximum bank angle (reduction 0 to 4% per copy); lowering the copy probability
    from 1.0 to 0.4 did not reproduce it. OPENED: Hemelrijk, Costanzo, Hildenbrandt, Carere 2019,
    https://link.springer.com/article/10.1007/s00265-019-2734-4 (read as the Springer PDF).

### F. Other species and formations

21. **Jackdaws switch rules by context.** High-speed 3D tracking in Cornwall (60 fps, 60 x 60 m at 50 m height,
    uncertainty 0.04 m). Transit flocks (6 flocks of 25 to 330 birds, 30,498 samples) interact topologically with 7
    to 8 neighbors and are "nearly perfectly polarized regardless of the density." Mobbing flocks (10 flocks of 4
    to 120, 154 subgroups) interact metrically within about 5 m (about 14 body sizes, our inference), speed about
    10 m/s, and order rises with density as a power law, phi ~ rho^0.37, with density 0.002, 0.008 and 0.014 per m3;
    neighbor-exchange time under 2 s. OPENED: https://pmc.ncbi.nlm.nih.gov/articles/PMC6858344 (Ling et al., Nature
    Communications 10:5174, 2019). Takeaway: a traveling flock is a topological flock; a loose, unmotivated
    foraging or mobbing group can be metric and disordered. That is a switch we can expose.
22. **Shorebirds in cluster flocks keep a one-wingspan lateral spacing.** 18 flocks of dunlin, dowitcher, avocet
    and godwit (56 to 370 g, wingspans 0.34 to 0.78 m, 100 to 1000 birds): the nearest neighbor in the same
    horizontal plane (mean 56% of nearest neighbors) most often sits about 1.04 wingspans to the side (range
    0.88 to 1.24) and 0.5 to 1.5 wingspans back, independent of species and nearest-neighbor distance; the rule
    builds a "compound-V" shape over the whole flock. Godwit simple Vs (4 formations of 16 to 44 birds) have
    modal lateral 0.8 wingspans and trailing 0.5. OPENED: https://elifesciences.org/articles/45071 (Corcoran and
    Hedrick, eLife 2019; read as the CDN PDF). Contrast: starling structure exists only within 6 neighbors (1.2 to
    2.7 wingspans, same paper citing Ballerini).
23. **Goose V angles are narrower and looser than the aerodynamic optimum.** Lissaman and Shollenberger (1970)
    predicted about 120 degrees between the legs and 71% more range for 25 birds. Measured: Canada goose mean angle
    34 +- 6 degrees (N = 5 flocks), body spacing 4.1 +- 0.8 m (N = 3), flock size 18 +- 12 (Gould and Heppner 1974);
    radar range 38 to 124 degrees with 5 to 40 degrees of change within one formation between sweeps (Williams et
    al. 1976); white pelicans 24 to 122 degrees, V mean 67 +- 8 (N = 12) and J mean 70 +- 5 (N = 33), with V
    formations less common than single lines (O'Malley and Evans). Heppner et al. 1985: a V of 128 degrees would put
    the leader on each follower's visual axis; a blind cone of 29 degrees behind each goose means a V of 58 degrees or
    more lets every bird see every other bird. All OPENED second-hand from the review Bajec and Heppner 2009 (Anim.
    Behav. 78:777), https://lrss.fri.uni-lj.si/people/ilbajec/papers/ilb_ab09.pdf; the primary Auk PDFs were
    blocked (403). The aerodynamic wingtip spacing optimum is about 1/4 wingspan (Ehrlich, Dobkin and Wheye popular
    essay, https://web.stanford.edu/group/stanfordbirds/text/essays/Flying_in_Vee.html; theoretical, not observed).
    Observed wingtip spacing varies widely and Hainsworth found no evidence of spacing for aerodynamic optimum in
    brown pelicans (Bajec and Heppner). Heart rate was 11 to 15% lower in pelicans flying in formation behind a
    boat (Weimerskirch et al. 2001, via the review).
24. **Flap phase in a V follows the wake.** Portugal et al. tracked 14 northern bald ibises (GPS 5 Hz plus
    accelerometer wingbeat counting) on a human-led migration; analyzed segments were 43 min according to a
    search-result summary and one 7-minute clean segment according to a Scientific American page, so the amount is
    unclear. Birds diagonally behind another flapped spatially in phase (upwash capture across the whole stroke);
    birds directly behind another flapped in spatial anti-phase (reduces downwash). Positions mostly followed the
    aerodynamic prediction but birds often moved to suboptimal spots. SNIPPET (Nature page redirected to login):
    https://www.nature.com/articles/nature12939 ; https://www.scientificamerican.com/article/migrating-birds-use-preci/
    (OPENED, qualitative). No formation spacing or flap-frequency numbers reached us (UNVERIFIED).

## 2. Calibration table (measured values)

| Quantity | Value | Source |
|---|---|---|
| Neighbors interacted with | 6.5 +- 0.9 (starling); 7.0 +- 0.6 (maxent); 7 to 8 (jackdaw transit) | findings 1, 5, 21 |
| Nearest-neighbor distance | 0.68 to 1.51 m = 3.4 to 7.5 BL = 1.7 to 3.8 WS (starling BL 0.2, WS 0.4) | finding 3 |
| NND histogram | rises near 0.4 m (one wingspan), right-skewed | finding 3 |
| Shorebird lateral spacing | 1.04 WS (0.88 to 1.24) | finding 22 |
| Speed of flock | 6.8 to 19.2 m/s (mean about 11.5), Rome starlings | Cavagna Table S1 |
| Speed variation inside a flock | SD about 7% of mean (one flock, approximate); model 1 to 1.5% | findings 5, 14 |
| Polarization | 0.96 +- 0.03 (10 Hz); 0.76 to 0.96 (170 Hz) | findings 6, 10 |
| Correlation length | 0.35 x flock length | finding 7 |
| Opacity (distant view) | 0.25 to 0.6; mean 0.30 to 0.41 | finding 9 |
| Flock length L | 9 to 86 m for N = 122 to 4268; fit 0.56 N^0.61 | finding 7 |
| Flock thickness | 5.2 to 19 m | finding 12 |
| Aspect ratios | I2/I1 1.9 to 3.6; I3/I1 4.0 to 6.9 | finding 12 |
| Density | 0.05 to 0.84 birds/m3 | finding 12 |
| Turn wave speed | 9.4 to 21.3 m/s (mean about 15), linear, no decay | finding 10 |
| Reaction time | about 50 ms (pairwise lag) to 76 ms mean (model) | findings 10, 19 |
| Wingbeat (starling) | about 10 Hz | finding 11 |
| Agitation wave | 3.5 s, 2.9 pulses, 0.86 s apart, 3.7 to 25 m/s (mean 13.4) | findings 18 |
| Flock dilution after attack | about 15 s | finding 17 |
| Neighbor turnover | about 0.8 to 2.5 s for border birds; alpha = 1.73 | finding 15 |
| Flock sizes | 122 to 4268 (measured); roosts 20,000 to 60,000; Pearce quote "up to 300,000" | findings 16, 9 |
| V angle | geese 34 +- 6 (N = 5; 38 to 124 in radar data); pelicans 67 +- 8 | finding 23 |

## 3. Real flock versus naive boids: signatures we can measure in a shot or in sim

| Signature | Real starling flock | Naive boids (metric radius, rear blind angle, fixed speed) | How we measure |
|---|---|---|---|
| Neighbor rule | about 7 nearest, any distance | all within a radius; sparse flocks lose birds | sim: count neighbors used |
| Density vs N | NND roughly constant for N = 100 to 5000 (about 1 m) | NND depends on N and radius | sim: mean NND vs N |
| Nearest-neighbor angle | hole ahead and behind | clump in line (queueing) when a rear blind angle is used | sim: cos(angle) histogram |
| Shape | flat sheet, |I1.G| about 0.9, I3/I1 4 to 7, not elongated along heading | sphere or a comet | PCA of positions |
| Opacity | 0.25 to 0.6 | tends to 1 as N grows | shot: bird pixels inside the flock outline |
| Polarization | 0.96 | whatever the alignment weight gives, often 0.99 or 0.5 | sim |
| Correlation length | 0.35 L, in every size | a constant (alignment radius), independent of L | sim: C(r) zero crossing |
| Speed | within about 5 to 7% | locked | sim |
| Turn | starts at a few birds, travels 10 to 20 m/s, equal-radius banked turns, shape rotates | everyone turns at once, or a smear | sim: turn-time rank vs distance |
| Neighbor swapping | alpha = 1.7, turnover in 1 to 3 s | frozen members (leader/follower offsets) | sim: neighbor-set overlap vs time |
| Banking and altitude | flock tilts into turns, loses height | flat, level, no roll | shot: wing silhouette changes |
| Under threat | blackening, waves, flash expansion, split/merge | nothing, or scatter | sim: event log |

## 4. For fields

These apply to a seeded, fixed-step GPU flock of blackbird- and starling-sized birds. They follow the science above
and StarDisplay's published parameters; none is a tuned value for our renderer.

1. **Rule.** Align and cohere with a topological k = 6 or 7. Cheap version: keep a per-bird radius R_i, nudged each
   steering tick toward the count k (Hildenbrandt eq. 2: R_i <- (1-s) R_i + s (Rmax - Rmax N_i / k), s = 0.1),
   using a grid hash for the neighbor count. That avoids an exact k-nearest search. Separate from the single
   nearest neighbor with a hard-sphere floor at one wingspan (0.31 to 0.40 m for our birds), and give separation no
   rear blind angle (finding 2); the 2015 diffusion result says nearest-neighbor-only separation fits neighbor
   swapping better (finding 15). Alignment and cohesion keep a 2 x 45 degree rear blind cone.
2. **Spacing.** Target NND of 3.5 to 7 body lengths (0.7 to 1.5 m at starling size). Because the radius is tuned,
   expose r_sep, as StarDisplay does (r_sep 1.6 to 5.4 m gave NND 0.69 to 1.54 m in the Rome match).
3. **Steering is banked and fixed-wing.** Cruise speed relaxation tau about 1 s; speed SD 3 to 7% of mean (the model
   uses 1 to 1.5%; one empirical estimate is about 7%, UNVERIFIED). Turns are equal-radius banks, so roll angle
   follows lateral acceleration (roll-in weight 10, roll-out 1) and altitude dips during banks. This is the main
   source of shape variation, according to the switching-off experiments (finding 14). Per-bird roll must exist
   in the instance data (it does in birds.js) for the dark-band signature to appear.
4. **An attractor makes it turn.** A real flock only turns in the model because a roost pulls it back. Give each
   flock a soft attractor (a slough, a field, a roost) with a horizontal pull that grows when the bird heads
   outward (StarDisplay: 0.01 N/m times (1/2 + 1/2 cos)) and a vertical spring to a preferred altitude (0.2 N) to
   keep it flat. Without them, the flock flies straight forever.
5. **Flock-size dependence.** The science is for N >= 120 with L about 0.56 N^0.61 m; our July flocks are 15 to 80.
   Expect rounder, steadier flocks below about 200 (Hildenbrandt: N = 200 more spherical, less variation), so shape
   swing will be small. For N below k + 1 use k = N - 1. If we want murmuration character we need N in the hundreds
   in a hero flock (lane 02 budget decides). Our fit for N = 30, 60, 100, 300 gives L about 4.5, 7, 9, 18 m
   (DERIVED, extrapolated below the data).
6. **Timesteps (our engineering inference, UNVERIFIED).** The model integrates at 5 ms and updates steering every
   50 ms. A fixed sim step of 1/60 s with a social update every third step (20 Hz) keeps reaction lag near 50 ms,
   and makes turn waves of 10 to 20 m/s cross a 15 m flock in about 1 s. Wingbeat (10 Hz) and wing-roll zigzag
   stay in the render shader as closed-form functions of time and bird id, not in the simulation.
7. **Make it tweakable (sliders worth having).** n_c (1 to 50, default 7), r_sep or target NND, hard-sphere radius,
   alignment/cohesion/separation weights, speed tau and speed noise, roll-in and roll-out, attractor pull and
   altitude spring, random-force weight (about 10% of steering), reaction interval, and a metric/topological
   switch (finding 21). Hemelrijk 2011's finding that 50 partners make a rigid, round flock is a useful
   demonstration for Matt: slide n_c up and the flock dies.
8. **Metrics to expose on `window.fields`** (all cheap on CPU or a small GPU reduction; each distinguishes real from
   naive): polarization (target 0.96); mean NND in body lengths (3.5 to 7); PCA axis ratios (I2/I1 about 2.5, I3/I1
   about 5, thickness shortest, vertical); opacity from a shot (0.3 to 0.4; the one measurement that works from
   the picture); correlation-length-to-size ratio (0.35, computed from velocity fluctuations at one snapshot);
   speed SD / mean; the fraction of a bird's 7 nearest neighbors that remain after 1 s and 3 s (low means real
   swapping; frozen leader/follower offsets, our present approach, score near 1).
9. **The closed-form flocks in birds.js do not have these signatures.** Members at fixed offsets following a
   delayed leader (SYNTHESIS item 2) cannot swap neighbors or show a correlation length; they are a stand-in until
   the simulated flock replaces them. Delete the closed-form version in the commit that proves the replacement.
10. **Predator and waves are optional, and cheap if wanted.** A falcon is not planned. If it is, the minimum set:
    blackening as the default under threat; an agitation wave as a "skitter" (a half-zigzag roll lasting a few
    steps) started by the bird nearest the predator and copied by its 6 to 7 neighbors after about 0.09 s, with the
    roll amplitude reduced 0 to 4% per copy (about 3 s, about 3 pulses, 0.9 s apart, away from the falcon);
    flash expansion rare (about 25% of attacks, faster and from above) with a 15 s dilution and re-cohesion;
    splits and merges by the topological rule without extra code. The wave only shows if wings are drawn with roll
    (finding 19).
11. **V formations: probably not for July.** We have no source that Canada geese or pelican lines are present in
    July prairie skies (UNVERIFIED; Canada geese are flightless while molting in early to mid summer, our
    recollection only). If wanted anyway: angle about 34 degrees with a standard deviation of 6 (geese) up to 67
    (pelicans), body spacing about 4 m for geese, ragged with +-10 degrees wobble, a lead bird and arms of unequal
    length, position changes, flap in phase for diagonal followers and in anti-phase for the bird directly behind
    (finding 24). Corcoran and Hedrick suggest a staggered cluster at 1 wingspan lateral and 0.5 to 1.5 trailing for
    shorebird-like flocks.
12. **Cost check (not in this lane).** Alignment, cohesion and a grid-hash neighbor count for a few thousand birds in
    one compute pass is well inside 0.5 ms on this GPU in our experience (UNVERIFIED); lane 03 owns the budget.

## 5. Open questions

- No quantitative data for blackbird flocks or flocks below 100 birds. Do the 0.35 L correlation scaling,
  polarization of 0.96, and 7-neighbor rule hold at N = 15 to 80? Jackdaw transit flocks (25 to 330, 7 to 8
  neighbors) are the nearest evidence. Next step: look for work on small flocks (Nagy et al. 2010 pigeons; red-winged
  blackbird or cowbird tracking) and for sparrow or finch 3D tracking (Fraser lab).
- Empirical speed variation inside a flock: we only have a figure label (variance about 0.005, one flock) and the
  model's 1 to 1.5%. Need the Bialek et al. 2014 or Cavagna 2018 tables.
- Roll angle and wingbeat numbers for turning starlings: no figure found; the models tune to video qualitatively.
- Time scales of shape change (how fast I2/I1, volume and opacity change): shown only in plots (Hildenbrandt
  Figs. 8, 9; Pearce Fig. 3b,c, where opacity changes "within a few seconds" of rapid acceleration). No numbers.
- Camperi et al. 2012 ("spatially balanced topological interaction", Interface Focus) was not opened; it may give a
  better neighbor-selection rule (balanced in angle) than plain k-nearest for cohesion in a GPU grid.
- Published versions of the arXiv numbers (Attanasi 2014, Cavagna 2010, Pearce 2014, Bialek 2012/2014) were not
  checked against the final PNAS and Nature Physics text.
- Procaccini et al. 2011 was not opened; the 13.4 m/s mean and 3.66 to 25.24 m/s range came through Hemelrijk 2015,
  and the 0.7 to 2 pulses/s and 25 m/s maximum are a search snippet.
- Portugal et al. 2014: spacing, flap frequency and phase lag numbers were not reachable (paywall).
- Primary Canada goose angle papers (Gould and Heppner 1974, Badgerow 1988) were blocked; we have the angle numbers
  only through a review.
- Do murmurations and V formations occur in a Saskatchewan July? Lane birds/01 says murmurations are out of season;
  the same question applies to geese and pelicans. An eBird check is still the best test.
- How much of the model's too-small volume and thickness comes from the hard sphere radius? Hildenbrandt note the
  gap (modeled thickness smaller than empirical) and do not resolve it; for fields, tune to the table in finding 12.
