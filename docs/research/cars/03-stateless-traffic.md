# Research lane 3: stateless highway traffic

Question: how do we make highway traffic on a long prairie road (Trans-Canada 1) a pure function of
(seed, position, time), with no overlaps, believable spacing, variety of speeds and some passing?

Evidence labels: OPENED = we read the page; SNIPPET = only a search-result summary was seen; UNVERIFIED = from
memory or our own derivation, not checked against a source. Honest summary of coverage: the search returned no
game postmortem describing closed-form traffic, so the game prior art is thin and the main result below is our
own derivation on top of traffic-flow theory. Treat the derivation as UNVERIFIED until the brute-force overlap
scan in section 4 passes.

## 1. Top findings

1. **Nobody we could find ships "traffic as a pure function of t".** Searches for GTA, Cities: Skylines, MSFS and
   demoscene turned up only stateful or spawn-based systems. Game traffic cheats by simulating only near the player:
   GTA III/VC/SA spawned cars at direction-dependent distances and despawned them at 90 m (in sight) or 25 m (out
   of sight), with real physics only within about 20 m. SNIPPET (relayed from a former Rockstar developer's post):
   https://steamcommunity.com/app/12120/discussions/0/2639605226293924135 and
   https://www.shamusyoung.com/twentysidedtale/?p=26762 . So our approach is novel, not a copy.
2. **Ambient game traffic is spline-following with a random speed offset per vehicle**, plus density-target
   spawning (spawn the difference between target and present). SNIPPET:
   https://www.gamedeveloper.com/programming/ai-madness-using-ai-to-bring-open-city-racing-to-life ; patent
   description of per-link density spawn: https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/11684855 .
   The per-vehicle random speed offset is exactly what breaks statelessness (faster cars catch slower ones).
3. **Newell's simplified car-following is a pure space-time shift.** Follower: x_i(t) = min( x_i(t-tau) + v_f*tau,
   x_{i-1}(t-tau) - delta ), with tau = 1/(w*k_j), delta = 1/k_j, w the wave speed, k_j jam density. In free flow
   the follower is the leader's path shifted; in congestion it is the leader's path delayed by tau and offset by
   delta. OPENED: https://en.wikipedia.org/wiki/Newell%27s_car-following_model (secondary; the 2002 report itself
   was not found, so exact equations are UNVERIFIED against Newell). The min() makes position a recursion over
   the leader chain, so cost is the platoon length, not O(1).
4. **Daganzo's reading of Newell: each vehicle takes the most advanced position its free speed allows without
   passing the car ahead; wave speed w = -delta/tau.** SNIPPET (Daganzo 2004 report):
   https://escholarship.org/content/qt16r3w53g/qt16r3w53g.pdf . Newell's model always satisfies FIFO (no passing)
   on one lane; an extension handles multi-lane FIFO violations. SNIPPET: https://its.uci.edu/?p=73945 .
5. **Newell 1993 gives A(x,t) (cumulative count) directly from boundary data without tracing intermediate
   shocks.** That is a statement that LWR with simple boundaries is evaluable at arbitrary (x,t) in closed form.
   SNIPPET: https://econbiz.de/Record/a-simplified-theory-of-kinematic-waves-in-highway-traffic-part-i-general-theory-newell/10005279694 .
   LWR itself is dk/dt + dq/dx = 0 with q = F(k). OPENED: https://en.wikipedia.org/wiki/Traffic_flow .
6. **Headways: M1 exponential is only valid at very low flow; Cowan M3 is a mixture.** A fraction of vehicles are
   free with shifted-exponential headways, the rest are bunched (followers) at a single small headway Delta; M1 is
   M3 with f = 1, Delta = 0; M2 is the shifted exponential. M3 is usable up to moderate-to-heavy flow, not
   congestion. SNIPPET:
   https://estudogeral.sib.uc.pt/bitstream/10316/109842/1/Estimating-the-parameters-of-Cowans-M3-headway-distribution-for-roundabout-capacity-analysesBaltic-Journal-of-Road-and-Bridge-Engineering.pdf
   and https://ir.cwi.nl/pub/6038/6038D.pdf . Primary refs (UNVERIFIED, not opened): Cowan 1975, "Useful
   headway models", Transportation Research 9:371-375; Luttinen 1999, TRR 1678.
7. **Pipes rule: one car length per 10 mph of speed.** OPENED: https://en.wikipedia.org/wiki/Traffic_flow .
   At 30 m/s (67 mph) that is about 6.7 lengths, roughly 30 m, a 1.0 s gap; real highway following is 1.2 to 2 s.
   We use time gaps, not the rule, but it confirms the order of magnitude.
8. **Cellular automata and agent simulation are the wrong tool for us**: they need state stepped forward in time
   (Nagel-Schreckenberg style real-time CA runs in a 500 x 500 m city area, SNIPPET:
   https://www.academia.edu/877411/Real_Time_Traffic_Simulation_Using_Cellular_Automata ). They cannot jump to
   arbitrary t. Reconstruction from boundary states, as in UNC's "traffic reconstruction", is the closest
   published idea to ours. SNIPPET: https://gamma.cs.unc.edu/TRAFFIC_RECON/traffic_recon.pdf .
9. **Our derivation (UNVERIFIED): if every vehicle in a lane follows a time-shifted copy of one trajectory, no
   overlap is possible, for any road length.** This is Newell's free-flow shift with a shared trajectory, and it is
   the stationary / traveling-wave solution of LWR. Details in section 2.3. It is the load-bearing finding.
10. **Per-vehicle random speeds cannot be made overlap-free over long distances.** Two lines x = v1 (t - t1) and
    x = v2 (t - t2) cross whenever the order of speeds and entry times disagree, at distance x* = v1 v2 (t2 - t1) /
    (v2 - v1). With a 3 m/s spread and 60 m gaps that is about 18 km, far shorter than the road. So per-lane
    shared profiles plus lane-speed differences (visible passing without lane changes) is the stable base layer.
11. **Hashing: use an integer hash (PCG-family, lowbias32) on integer keys; never sin-based hashes.** Recommended
    reference: Jarzynski and Olano, "Hash Functions for GPU Rendering", JCGT 2020,
    https://jcgt.org/published/0009/03/02/ . UNVERIFIED (from memory, not opened).
12. **Instance counts are tiny.** At 300 veh/h per direction (a quiet prairie highway, our assumption) there are
    about 3 vehicles per km per direction; a 6 km view window gives well under 100 vehicles, so CPU evaluation
    in float64 per frame is fine. See section 2.5.

## 2. Per topic

### 2.1 Prior art in games and demos

- GTA-family and most open-world games: population is a spawn/despawn ring around the player with density
  targets and physics only nearby. The same cars are not "somewhere" when you are not looking. SNIPPET sources in
  findings 1 and 2.
- AWSIM (autonomous-driving simulator) offers a seed for random traffic and spawn/despawn to a max count, but it
  is stepped simulation that is repeatable only if the whole run is replayed. SNIPPET:
  https://tier4.github.io/AWSIM/Components/Environment/AddNewEnvironment/AddRandomTraffic/AddRandomTraffic/ .
- One dev note says seeded spawning was dropped for timer spawns with jitter (more RNG-driven). SNIPPET:
  https://itch.io/post/12207256 . Lesson: seeds on spawn calls give replay, not time-random-access.
- Houdini procedural traffic caches a simulation and bakes it. SNIPPET:
  https://80.lv/articles/006sdf-houdini-vex-traffic-system-how-it-works/ . Baking is a stateful shortcut we avoid.
- Hybrid continuum/agent traffic for open worlds (UNC): continuum far away, agents near. SNIPPET:
  https://gamma.cs.unc.edu/HYBRID_TRAFFIC/hybrid-traffic-2011.pdf . The continuum half is the LWR idea that our
  field approach shares.
- Not found: any MSFS, Cities: Skylines or demoscene write-up of closed-form traffic. We did not look for
  Google Earth / flight-sim ambient traffic beyond one search; the claim "none exist" is therefore weak
  (UNVERIFIED).

### 2.2 Which traffic-flow models evaluate statelessly at arbitrary t

| Model | Stateless at arbitrary t? | Notes |
|---|---|---|
| Poisson arrivals, constant speeds | Yes, if the arrival process is generated by hashed slots (see 2.3) | Overlaps unless speeds are equal; M1 gives unrealistically short headways. |
| Cowan M3 headways | Yes as a generative rule for slot occupancy | Bunched fraction f, intra-platoon headway Delta, free headways shifted exponential. |
| Pipes / safe-distance | As a constraint on spawn headway only | It is a spacing rule, not a trajectory. |
| Newell car-following | Yes, but recursive in the leader chain | Depth = platoon length. Exact for one lane, FIFO. |
| LWR kinematic wave | Yes for piecewise-linear fundamental diagrams (Newell 1993) | Gives density fields; individual cars are level curves of cumulative count N(x,t). |
| Cellular automata / IDM / Gipps | No | Need stepped state. |

Key identity: in LWR, vehicles are the level sets of the cumulative count N(x,t) = k. Any model where N is a closed
form gives stateless cars; our shared-trajectory streams are the case N(x,t) = index of the last vehicle past x.

### 2.3 Concrete scheme (our derivation, UNVERIFIED)

**Lane streams.** For one direction and lane, define a monotone travel-time function Psi(xi) with xi = x - c*t,
where W(xi) is a lane speed profile with W > c everywhere (c = 0 for a stationary profile; c != 0 for traveling
speed waves). Psi(xi) = integral d(xi) / (W(xi) - c). Vehicle k with slot time t_k then has

    xi_k(t) = Psi^{-1}( t - t_k ),   x_k(t) = xi_k(t) + c*t.

All vehicles are time-shifted copies in the moving frame, so order is preserved. At a fixed t the gap between
consecutive vehicles k, k+1 is Psi^{-1}(s) - Psi^{-1}(s - dt) >= dt * min(W - c), where dt = t_{k+1} - t_k.
Choose the minimum slot gap so that dt_min * min(W - c) >= length_max + safety. That is a proof of no overlap in
the lane for any road length, with no recursion. If the profile is piecewise constant (zones), Psi is piecewise
linear and periodic; Psi^{-1} is a binary search over a small table plus modular arithmetic. Using c != 0 gives
density waves (platoons compressing in slow zones) for free, which reads as real traffic.

**Slots as platoons (Cowan M3 flavor).** Time is cut into slots of width Wslot (say 6 s). Per slot, per lane, hash
(seed, dir, lane, slotIndex) to decide: occupancy (Bernoulli p(t) with p modulated by slow hashed regimes so flow
varies over minutes), cluster size m (1 to 4; 1 mostly), offsets within the slot at intra-headways drawn in
[1.2, 2.5] s (the bunched component, Delta), and an archetype per member. The first member's offset is
u * (Wslot - clusterExtent - hmin) so that clusters never touch across slots. The slot process is a Bernoulli
thinning (discrete shifted-geometric headways ~ Cowan M2) plus a bunched component (M3). Min headway is built in.

**Speed variety without crossings.** (a) Different lanes use different profiles W_lane, so a left-lane car
visibly passes right-lane cars with no lane change. (b) Slowly varying per-slot speed factor is allowed only if
it cannot cause crossings: for x_k = x0 + v(tau_k) (t - tau_k) over a span S the crossing-free condition is
|dv/dtau| < v^2 / S (UNVERIFIED derivation from d/dtau of arrival time). This is only valid for bounded spans,
which is why we prefer shared-trajectory streams for unbounded roads.

**Passing, in increasing order of risk.**
- P0 (free): lane-speed differences between the right and left lane produce overtaking by relative motion.
- P1: cosmetic lane-change excursion. A right-lane vehicle moves laterally (smoothstep, 2 s) into the left lane
  for 8 to 15 s and back, following its own stream trajectory, allowed only if the left stream has no vehicle
  within +-(5 s of its own xi range) during the excursion. The check is a closed-form index-window query on
  the left stream. If the check fails, the excursion is simply not drawn. No overlap by construction. It reads as
  weaving, not passing, so use sparingly.
- P2 (prototype later): slow-vehicle event. A slow archetype (tractor, RV) in the right lane gets a queue behind it
  using Newell's shift (follower trajectory = leader's delayed by tau minus delta, recursion depth capped at 4,
  queue members beyond the cap suppressed at generation). A passer takes a reserved space-time tube in the left
  lane; ordinary left-stream vehicles whose lines intersect any reserved tube in their tile are never generated
  (suppression is by whole trajectory, so no popping). Tubes are placed at hashed (tile, timeBucket) cells so two
  tubes cannot overlap. Cost is a bounded tube-list lookup per tile. This is the only part that needs a
  brute-force validator before trust.

**Divided highway.** Direction streams are independent (no interaction across the median), so two lanes each way
are four streams. Passing-lane use as a function of relative speed becomes: left lane profile has higher mean W, and
archetype mix is weighted (trucks only in the right lane, fast sedans/pickups mostly left).

**Single two-lane road (undivided).** Overtaking uses the oncoming lane; this needs a cross-direction clearance
check (oncoming gap must exceed the pass distance). It is the same tube idea with the oncoming stream as the
suppressed stream. We recommend dividing the road in the first version (TC1 on the prairie is mostly two lanes
undivided; this is a visual simplification we should confirm with Matt, see section 4).

### 2.4 Newell depth and why we cap it

At position x the arrival time of vehicle k is the max over j <= k of (t_j + x/v_j + (k-j)*h) when each vehicle has
its own speed (derived from the Newell form, UNVERIFIED). The number of j that matter grows with x, because every
extra upstream km lets a slow vehicle hold up more followers, so platoon depth is unbounded on a long road without
passing. The shared-trajectory stream avoids this by giving every vehicle in a lane the same trajectory.

### 2.5 Finding vehicles near the camera

For lane streams the inversion is an interval in k: a vehicle is within [xc - R, xc + R] at time t iff
Psi(xi_lo) <= t - t_k <= Psi(xi_hi) in the moving frame, so

    k in [ ceil( (t - Psi(xi_hi) - jitterMax) / Wslot ), floor( (t - Psi(xi_lo)) / Wslot ) ]

with xi_lo/hi = xc +- R - c*t. This is a handful of slots (R = 4 km at 30 m/s is about 270 s of slots at 6 s per
slot: roughly 45 slots per lane, each probably empty), so about 180 hash lookups for four lanes. That is trivial
on the CPU; do it in JS, write an instance buffer, and draw instanced meshes. Doing it in a TSL compute pass is
possible but not needed. Vehicle count in view: at about 3 per km per direction and a 6 km window, expect 40 to
80 vehicles; budget 256 instances. Far vehicles (beyond 1.5 km) can drop to a light-only impostor (two tail or
head lights), which matters at night.

### 2.6 Determinism pitfalls

- Never evaluate t * v in float32 with t large: 1e5 s needs 17 bits, leaving about 8 ms resolution. Keep t as a
  float64 (JS number) and pass camera-relative positions to the GPU. Split slot index (int32) from fractional time.
- Positions up to hundreds of km: float32 spacing at 5e5 m is 0.06 m, visible jitter. Compute in float64, subtract
  camera position, then upload float32.
- Hash on int32 keys using Math.imul (JS) with the same constants on any GPU port; avoid floor(sin()) hashes
  (driver-dependent). Keep slot index within int32 (t up to 1e9 s at 6 s slots is 1.7e8, fine).
- Division and floor of negatives: use Math.floor, not truncation, so slot index is consistent for t < 0.
- Table inversion (Psi^{-1}) must be bit-identical across calls: use exactly the same period arithmetic
  (modular remainder of integer period counts, not accumulating floats).
- Float edge cases at slot boundaries: compute cluster extents from integer-millisecond offsets so a vehicle never
  flips in and out of the window between frames.

## 3. Recipe

```
// constants (per lane L of direction D): profile zones W_L[i] (m/s) with lengths Z_L[i] (m), period Lambda_L,
// wave speed c_L (0 for stationary), slot width Wslot, minimum slot gap hmin,
// intra-cluster headway range [h1, h2] s, vehicle length max Lmax.
// Guarantee: hmin * (min(W_L) - c_L) >= Lmax + 6 m  (verify at startup; assert in the dev build).

function PsiTable(L):          // built once per lane
  cum[0] = 0
  for i in zones: cum[i+1] = cum[i] + Z_L[i] / (W_L[i] - c_L)      // seconds per period = T_L
  return cum, T_L

function Psi(L, xi):           // xi may be large and negative; periodic in xi with period Lambda_L
  n = floor(xi / Lambda_L); r = xi - n * Lambda_L; i = zoneIndex(r)
  return n * T_L + cum[i] + (r - zoneStart[i]) / (W_L[i] - c_L)

function PsiInv(L, s):         // monotone inverse
  n = floor(s / T_L); r = s - n * T_L; i = binarySearch(cum, r)
  return n * Lambda_L + zoneStart[i] + (r - cum[i]) * (W_L[i] - c_L)

function slotContents(seed, dir, lane, k):   // pure; k is an int32 slot index
  h = pcg(seed, dir, lane, k)
  p = flow(dir, lane, k * Wslot) * Wslot     // flow(): Cox rate from hashed 5 to 15 min regimes, veh/s
  if rand01(h, 0) >= p: return []            // empty slot
  m = 1 + (rand01(h, 1) < pBunch ? geometric(h, 2, cap=3) : 0)
  offsets = [0]; for j in 1..m-1: offsets[j] = offsets[j-1] + lerp(h1, h2, rand01(h, 3 + j))
  extent = offsets[m-1]
  start = rand01(h, 8) * (Wslot - extent - hmin)    // slot-local, keeps clusters from touching
  for j in 0..m-1:
     arch = pickArchetype(h, 10 + j, lane)           // weights: trucks right lane only; cars both
     yield { id: (k, j), tk: k*Wslot + start + offsets[j], arch, latJitter: small hashed lane offset }
  // Overlap proof needs: gap between the last member of slot k and first of slot k+1 >= hmin.

function trafficAt(seed, t, camX):           // returns instances
  out = []
  for dir in {0,1}: for lane in {0,1}:
    L = laneParams(dir, lane)
    xiLo = camX - R_back - c_L*t ; xiHi = camX + R_front - c_L*t     // directional: flip x for dir 1
    kMax = floor((t - Psi(L, xiLo)) / Wslot) ; kMin = ceil((t - Psi(L, xiHi) - Wslot) / Wslot)
    for k in kMin..kMax:
      for v in slotContents(seed, dir, lane, k):
        s = t - v.tk ; if s < 0: continue
        xi = PsiInv(L, s) ; x = xi + c_L*t
        if |x - camX| > R: continue
        speed = W_L[zoneIndex(xi mod Lambda_L)]            // vehicle speed = profile speed in the moving frame + wave term
        heading = roadHeading(x, dir) ; pos = roadPoint(x, dir, laneOffset(lane) + v.latJitter)
        wheelAngle = (distance travelled)/(wheelRadius): integrate analytically = Psi-based path length,
                     or simply (x + c_L*t) / wheelRadius mod 2*pi — x already encodes distance
        out.push({ pos, heading, speed, lane, arch: v.arch, wheelAngle })
  out += excursions(seed, t, out)       // P1: lateral lane-change excursions with closed-form clearance
  out += slowEvents(seed, t, camX)      // P2: queue behind a slow vehicle, tube-suppressed left stream
  return out

function excursion(v):                  // P1, cosmetic only
  if hashed(v.id) selects an excursion and the neighbor-lane window is empty:
     dy = smoothstep over 2 s to the left lane, hold 8-15 s, smoothstep back; heading adds atan(dy'/speed)
  neighbor-lane window empty means no vehicle in the left stream with |xi_k(t') - xi_v(t')| < 40 m
  for t' in [t0, t0 + T]; closed form: compare tk differences, since time shifts of the same trajectory
  mean |gap| is monotone in |tk - tk'| (use the left lane's gap formula with its own profile).
```

Notes: wheel angle is distance divided by wheel radius, and distance is just x (position along the road), so the
wheels are consistent at any t with no state. Heading comes from the road curve plus lateral velocity during
excursions. Speed is for audio and motion blur, not integration.

## 4. Open questions

- **Divided or undivided?** Real TC1 on the prairie is largely two-lane undivided with passing lanes. Do we draw
  that, or accept a divided four-lane road for the first version? The undivided case needs the oncoming-gap
  tube check (P2 in section 2.3). Asking Matt.
- **Is the derivation right?** Build a brute-force scanner (not a test suite; a dev script): sample t over hours,
  sweep all streams, check bumper gaps in each lane and across excursions and tubes. The no-overlap claim for
  shared-trajectory streams is simple enough to trust, P2 is not.
- **Do shared-trajectory lanes look dull?** All cars in a lane move with the same speed profile. Mitigations to try:
  more zones, c != 0 waves, per-lane regime changes, archetype-dependent profiles W_arch (needs separate lanes or
  streams, hence conflicts). A second per-archetype stream in the same lane re-introduces overlaps and would need
  tubes. How much speed variety do the photos in `reference/` actually show? Unchecked.
- **Flow level and headways.** Our 300 veh/h per direction, 1.2 to 2.5 s intra-platoon headways, and cluster
  probabilities are assumptions. Ideally calibrate from Saskatchewan or Alberta traffic counts for TC1 (not
  searched).
- **Primary-source gaps.** Newell 2002 (the original report) and Cowan 1975 were not opened; the Newell formula
  comes from the Wikipedia summary. If any of this ends up in a doc as "how Newell does it", fetch the report first
  (UC Berkeley ITS reprint, CA 2002 report).
- **GPU port.** Everything above is CPU float64. If we ever want vehicle placement in a TSL compute pass we need
  to recheck float32 precision for t and x and port the integer hash. Not planned.
- **Headlights and distance impostors.** Out of scope for this lane; the instance count suggests it is cheap.
- **Wave speed sign.** c > 0 or c < 0 for density waves relative to the road: need W > c everywhere, so a
  backward-moving wave is always legal while a forward wave must be slower than the slowest zone.
