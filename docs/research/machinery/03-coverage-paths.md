# Coverage paths and field state as pure functions of time

Scope: closed-form position of a farm machine covering a rectangular field (800 m quarter section, or 800 x 400 half), and a field state (cut/standing, windrows, spray tracks) that is the same function of t. No simulation state.
Tags: coverage-path-planning, boustrophedon, headland-turns, field-efficiency, schedule, GPU-uniforms.
Claim tags: OPENED = we read the page body; SNIPPET = seen in a search result only; UNVERIFIED = our own derivation or recall. Nothing below is OPENED except where stated; the one paper we tried to open (MDPI AgriEngineering 8(5):181) came back as undecodable PDF bytes, so its formulas are UNVERIFIED.

## 1. Top findings

1. Boustrophedon (back-and-forth lanes) is the standard exact-coverage pattern for a convex field; each cell is covered by parallel sweeps. SNIPPET. Galceran & Carreras 2013, Robotics and Autonomous Systems 61(12):1258-1276, https://doi.org/10.1016/j.robot.2013.09.004 ; Choset & Pignon, https://www.ri.cmu.edu/publications/coverage-path-planning-the-boustrophedon-decomposition
2. A rectangle needs no decomposition: one cell, parallel swaths, so the whole route is an index into a list of swaths. That is what makes a closed form possible. UNVERIFIED (our inference from 1).
3. Fields2Cover splits the job into headland generator, swath generator, route planner, path planner. Route orders offered: boustrophedon (adjacent swaths in sequence), snake (skips one swath at each turn), spiral, custom. Path planner turns are Dubins and Reeds-Shepp, with or without continuous curvature. SNIPPET. https://docs.ros.org/en/rolling/p/fields2cover/ and https://arxiv.org/pdf/2210.07838
4. Turn families named in the literature: semicircle, U-turn, light-bulb (omega), fishtail. A harvesting study derived path length, turn time and headland width for each, and recommended the semicircle for most cases. SNIPPET (formulas not read). https://mdpi-res.com/d_attachment/agriengineering/agriengineering-08-00181/article_deploy/agriengineering-08-00181.pdf
5. Turn choice trades headland width against time: U-turns need the least headland, bulb turns the most. In one auto-steer trial a skip-two-track U-turn was fastest (890 s total) and an omega turn slowest (1522 s). SNIPPET, same sources as 4 plus https://edepot.wur.nl/683852
6. Dubins/Reeds-Shepp paths have curvature jumps, so continuous-curvature (clothoid) variants exist; for us the jump is invisible at 100 m+ viewing distance. SNIPPET. https://edepot.wur.nl/683852 ; headland smoothing, https://arxiv.org/html/2407.05979v4
7. Deere AutoTrac Turn Automation records and replays headland turns; typical patterns are U-turn, skip-row U-turn, and bulb/omega, with a headland pass option. SNIPPET. https://www.deere.com/en/technology-products/precision-ag-technology/guidance/auto-trac-turn-automation
8. Field efficiency (ASABE D497 family, secondary table): boom sprayer 50-80% typical 65% at 6.5 mph; rotary mower 75-90% at 7 mph, sickle mower 75-85% typical 80% at 5 mph; rectangular baler 60-85% typical 75% at 4 mph; large rectangular baler 70-90% typical 80% at 5 mph. SNIPPET. https://ag.arizona.edu:443/crop/equipment/agmgttable3.pdf ; standard preview https://webstore.ansi.org/preview-pages/ASABE/preview_ASAE+D497.7+MAR2011+(R2015).pdf (paywalled, not read).
9. Efficiency in D497 is mostly non-turn loss (refills, unloading, adjustments) plus turns. So our schedule needs turn time plus periodic dwells, not turns alone. UNVERIFIED (reading of the table).
10. Fully computed example (our numbers, section 3): a 36 m boom at 5.5 m/s over 800 m gives 145 s per pass and about 25 s per U-turn, so turns alone are about 15% of time; with a refill every 8 passes, efficiency lands near 75%, plausible against 65%. UNVERIFIED arithmetic.
11. Speeds and widths for our fleet are not sourced: sprayer boom 24-36 m, swather header 9-12 m, baler pickup about 2 m, windrow center about 2 m. UNVERIFIED; check in lane 01 or 02.

## 2. Patterns and turns

Sprayer (tramlines): straight passes at boom width w; tramlines are permanent wheel tracks left by the seeder at the same spacing, so a sprayer pass is always on a tramline. Adjacent-pass U-turns on the headland, since w (24-36 m) is far above 2 R_min. Headland laps first or last is a farm choice. UNVERIFIED; we pick "headland last" for sprayers (tracks visible in the crop while the headland stays unsprayed longer reads as a tell) and "headland first" for windrowers (the first lap makes room to turn). Both choices are cheap to flip with one flag.

Windrower/swather: either back-and-forth lands (pass width 9-12 m, adjacent U-turn, a swath visibly cut each pass) or around-and-around from the outside in (no U-turns, only 90 degree corners). Back-and-forth is simpler; around-and-around reads well from the road and is cheap here (section 3, headland laps are the same loop with an inset). UNVERIFIED.

Baler: follows the windrows after drying (1 to 3 days later in the schedule, same field). Windrows are one per swather pass (or two merged), baler pass width equals the windrow pitch (single) so each baler pass is on the same lines in the same order or reversed. Bales drop at fixed distance along the pass. UNVERIFIED.

Turn geometry (arc-length parameterized):
- Adjacent U-turn: semicircle radius w/2, length pi*w/2. Valid when w >= 2 R_min.
- Skip-m pattern (snake order, "Fields2Cover snake" in finding 3): when w < 2 R_min, skip m = ceil(2 R_min / w) - 1 passes each turn, giving semicircle radius (m+1)*w/2 and an adjacent-pass fill-in later. For a 6 m header with R_min 5.5 m this is m = 1.
- Bulb (omega): needed to reach the adjacent pass when w < 2 R_min and skipping is not wanted; path is two arcs plus a reverse arc. We precompute its length once with a Dubins CCC solver (or measure a sampled polyline) and treat it as a fixed constant per (w, R_min). UNVERIFIED formula.
- Fishtail: reverse maneuver; we skip it, too slow to read at our distances.

Turn time: T_turn = arc length / v_turn, with v_turn about 0.4 to 0.6 of working speed, plus a 3 to 8 s end-of-row lift/lower pause for implements. UNVERIFIED. Observed real turns of 20 to 60 s per end for sprayer or baler sound right; trial figures from the turn study (finding 5) are for whole fields and not directly checkable.

## 3. Closed-form schedule (pseudocode)

Notation: field has rows along y (pass length L) and passes stacked along x (width Wf). w = pass width, v = working speed, vt = turn speed. All times in machine-working seconds.

```
// ---- per-field constants, computed once from a hash(fieldId) ----
N     = ceil(Wf / w)                      // passes
m     = max(1, ceil(2*Rmin / w) - 1)      // skip; m = 1 -> boustrophedon (adjacent)
Np    = roundUp(N, 2*m)                   // pad; passes >= N are dummies (cost time, draw nothing)
arc   = pi * (m*w) / 2 ... (see note)     // turn arc length; for m=1 -> pi*w/2
tp    = L / v
Tt    = arc / vt + tLift
C     = tp + Tt                           // one pass cycle
K     = refillEvery                       // passes between dwells (0 = none)
Tf    = refillDwell
P     = K*C + Tf                          // block period (K=0: P = inf)
tStartWork = hashStartDay * workLen + hashStartOfs    // in working seconds

// pass visiting order and its inverse (snake with skip m)
order(j):  i = j mod 2m;  b = j - i;  return b + (i>>1) + ((i&1) ? m : 0)    // j-th pass visited
rank(p):   i = p mod 2m;  b = p - i;  return b + ((i < m) ? 2*i : 2*(i-m)+1) // when visited

// ---- time axis: wall clock -> working seconds (window 8:00-20:00) ----
workSecs(t):  d = floor(t / 86400);  tod = t - d*86400
              return d*workLen + clamp(tod - 8*3600, 0, workLen)     // workLen = 12*3600
isWorking(t): tod in [8h, 20h)

// ---- machine state at t ----
function machineAt(t):
    u = workSecs(t) - tStartWork
    if u < 0:            return PARKED_AT_GATE
    // headland laps first (nH laps), then interior; loop is <= 3 iterations
    for j in 0..nH-1:
        lj = lapLen(j)                        // 2*(A-2*(j*w+w/2)) + 2*(B-2*(j*w+w/2)) - (8-2*pi)*rc
        tj = lj / vh                          // vh = working speed on the lap
        if u < tj:  return pointOnRoundedRect(inset(j), u*vh)          // arc-length along loop
        u -= tj
    // interior (shrunk by nH*w each side)
    if K > 0:  b = floor(u / P);  r = u - b*P
               if r >= K*C:  return DWELL(at start of pass b*K + K)       // stopped, refilling
               k = b*K + floor(r / C);  s = r mod C        // careful: r mod C is within the K-block
    else:      k = floor(u / C);  s = u - k*C
    if k >= Np:          return PARKED_AT_EXIT
    p  = order(k);   dir = (k even) ? +1 : -1          // snake alternates direction
    x0 = p * w + w/2
    if s < tp:                                         // straight pass
        y = (dir > 0) ? s*v : L - s*v
        return pose(x0, y, heading = dir)
    a  = (s - tp) / Tt                                  // 0..1 through the turn
    dx = (order(k+1) - p) * w                           // signed lateral jump
    R  = abs(dx) / 2
    th = pi * ease(a)                                   // arc-length param: ease = a (const speed) or smoothstep
    cx = x0 + dx/2;  cy = (dir > 0) ? L : 0
    return pose(cx - (dx/2)*cos(th), cy + dir*R*sin(th), heading = rotate(dir, th*sign(dx)))
```

Note: with m > 1 the turns alternate +m and -(m-1) passes, so radii differ; we use the larger arc time for every turn and shrink the smaller radius arc on screen (the machine just moves slower on it). The error is under a few seconds and invisible. UNVERIFIED; if it shows, make Tt depend on k mod 2.

Field state as the same function. Define progress of the schedule as a continuous pass counter:

```
function progress(t):                 // returns (nHDone, kDone, frac, dir, phase)
    u = workSecs(t) - tStartWork
    ... same lap/pass decode as machineAt, but return counts instead of a pose:
    kDone = number of fully completed interior passes (0..Np)
    frac  = s*v / L in [0,1] while on a straight pass (1 during turn/dwell, 0 before)
    k     = current pass index; dir = its direction

function isDone(px, py, t):           // per-pixel/per-blade, used for GPU and for CPU props
    if inHeadlandBand(px,py):  return lapProgress(px,py) <= headlandProgress(t)
    p  = floor(px_local / w)
    r  = rank(p)                       // when this pass is visited
    if r <  k:  return true
    if r == k:  return (dir > 0) ? (py <= frac*L) : (py >= L*(1-frac))
    return false
```

Operation mapping, all from the same function with different lags:
- Windrower: cut = isDone(.) ; windrow line is laid at x0 for passes r <= k, with length trimmed by frac on the current pass.
- Sprayer: tramline at x0 darkens when isDone(.) (wet/darker or fine tint); lagged at a day-scale fade by (t - tPass) so passes made hours ago have dried. Per-pass time tPass(r) = tStartWork + closed-form cumulative time of pass r, so fade is also pure: tPass(r) = (floor(r/K)*P) + (r mod K)*C + headland time.
- Baler: same schedule, lag tStartWork_baler = tStartWork_cut + endOfCut + dryDays*workLen (hash dryDays 1 to 3). A windrow is "standing" until its baler rank passes, then vanishes; bales: nBales(pass) = floor(frac*L / baleSpacing), at y_j = j*baleSpacing, so each bale's existence is `isBaledAt(p, j, t)` with no state.

Cheap and deterministic:
- Everything depends on `t` and per-field hash constants only; integer ops plus one floor/mod. CPU cost O(1) (plus at most 3 headland iterations) per machine; we evaluate only machines whose field is within, say, 3 km of the camera, a few dozen per frame.
- The GPU needs one small uniform struct per visible field: `{ origin.xy, size.xy, w, m, k, frac, dir, nH, headlandProgress, tPassBase }` (about 12 floats). The fragment code runs `rank(p)` (an integer mod and select) and the comparison from `isDone`. No per-field textures, no per-frame buffers beyond these uniforms. UNVERIFIED but standard.
- Day roll-over: workSecs is monotone in t, flat overnight, so the machine is parked in place (draw it at the headland or in the yard) and the cut boundary holds still. Fully done fields keep isDone = true until a lifecycle rule (stubble, plowing) takes over.
- Seeking time (scrub in the harness): works for any t including negative or far future, because nothing accumulates.

Worked numbers (our design; UNVERIFIED): sprayer w 36 m, L 800 m, v 5.5 m/s, vt 2.5 m/s: tp 145 s, arc 56.5 m, Tt 22.6 + 5 = 28 s, C 173 s, N = 23 passes, K 8, Tf 420 s: field time 23*173 + 2*420 = 4.8 ks = 1.3 h of work; field efficiency about 75% from turns and refills against 65% typical (finding 8). A 12-hour day then covers about 9 quarter sections for one sprayer, so a farm needs a handful of fields staggered by hash; windrower with w 10 m (N = 80, v 3 m/s: tp 267 s) takes 80*(267+25) = 6.5 h per quarter, about one a day.

## 4. Open questions

1. Real fleet specs for the scene (boom widths, header widths, speeds, R_min) need a sourced table from the machine-model lanes; the numbers here are placeholders.
2. Headland-first versus last per operation: we found nothing authoritative; sprayer practice may differ by region (Saskatchewan versus Iowa). We should show the flag, then choose by looks.
3. Bulb turn length: we want the closed form from the MDPI AgriEngineering paper or a Dubins CCC derivation; the fetch gave binary. Fetch the DOI page (https://doi.org/10.3390/agriengineering8050181) in the browser pane and read the Methods section.
4. ASABE D497 current numbers are paywalled; the Arizona and Iowa State tables are secondary. Acceptable for a visual sim; confirm only if we publish figures.
5. Does the camera ever see two machines on one field (two swathers)? If so, split passes into interleaved halves with the same function and an offset index; cheap, not yet designed.
6. Rotated fields (road grid is not always axis-aligned) are one rigid transform at the uniform level; field shapes with non-rectangular corners (sloughs, shelterbelts) would break the closed form and need clipping instead.
7. Turning speed easing: constant speed along the arc looks robotic; a smoothstep on `a` is fine if we keep arc-length proportional timing, to be judged in the harness.
