# Birds over the fields, synthesis

Sources: `01-prairie-birds.md` (which birds a driver sees in a Saskatchewan July, and how they fly) and
`02-flock-rendering.md` (how to draw birds as a pure function of time). Written 2026-12-02. The lead review at the
top wins.

Caveat: lane 2 had no web access, so every source it names is UNVERIFIED (Ballerini 2008, Cavagna 2010, Reynolds'
boids, the Journey and Ghost of Tsushima talks). Its ideas are standard and we only use the ones we can check by
looking: closed-form paths, delayed copies of a leader, a pixel-size clamp.

## Lead review (the decisions)

1. **A field, not agents.** Birds live in world-anchored cells around the camera; a cell's hash says whether it
   holds birds, which kind and its path parameters, and every bird's position is a closed-form function of time.
   The same bird is in the same place on every run and from every camera. No boids, no state (lane 2).
2. **Three kinds for July** (lane 1):
   - **Swainson's hawk**: one per ~1.2 km cell in about a third of cells, soaring circles R 40-90 m at 60-220 m
     above the ground, ~11 m/s, banked by atan(v^2 / gR) (about 10-15 deg), wings in a slight dihedral with a slow
     rock; the circle's center wanders a few hundred meters over minutes. Pale belly and wing linings, dark flight
     feathers, as seen from below (lane 1, OPENED: wingspan 117-137 cm; circle radius and height UNVERIFIED).
   - **Barn swallows**: 1-3 per 150 m cell near the camera (within ~600 m), darting low over the ditches and the
     crop at 0.8-3 m, ~11 m/s, on a sum of incommensurate sines (snap turns from the higher terms), flapping in
     bursts of a few beats at ~8 Hz with short glides. Steel-blue back, buff belly, forked tail (lane 1, OPENED:
     wingspan 32-34.5 cm, ~5 up to 7-9 Hz, 11 m/s).
   - **Blackbird flocks**: a flock in about a quarter of 500 m cells (within ~2 km), 15-80 birds (July: tens, not
     murmurations; lane 1 finding 4), flying a looping leader path at 5-25 m, ~12 m/s. Members are hashed offsets
     in the leader's frame that follow the leader **delayed by their distance behind it**, so a turn sweeps back
     through the flock as a wave (lane 2's delay trick). Undulating flight: a burst of wingbeats at ~12 Hz, then a
     bound with the wings folded (lane 1 finding 2; Hz UNVERIFIED).
3. **Deferred**: Franklin's gulls behind machinery (we have no machinery yet), ducks, meadowlarks on posts, birds on
   the wires, dusk roost streams to the sloughs (no July source), flushing from the camera (not a pure function).
4. **Drawing**: one instanced mesh for every bird: a body, a tail (forked for swallows) and two wings in two
   segments hinged at ~45% of the half-span. The CPU writes each bird's center, heading, bank, wing angles and
   fold per frame (closed-form; a few hundred birds), and the vertex shader shapes it. Below ~1.5 px the bird is
   drawn at 1.5 px and its opacity falls with its true coverage, so a hawk 2 km off is a faint dark tick, never a
   shimmering sub-pixel (lane 2; the same rule as the rails).
5. **Ground**: heights are above the ground under the bird (the CPU twin, sampled per flock leader, per swallow and
   per hawk center), so birds follow the valley down.
6. **Time of day**: birds are out by day and at dusk; they thin out from 2 deg below the horizon and are gone by
   -6 deg (AUTO).

## Adopted and rejected

- Adopted: cell-hashed flocks (persistence), delayed leader copies (waves without state), a 4-quad bird with a
  two-joint wing, coverage-faded pixel clamp (lane 2); kinds, speeds, wingspans and behaviors (lane 1).
- Rejected: integrated boids and GPU simulation (not a pure function of time); murmurations (out of season in
  July, lane 1); point sprites for far birds (the pixel clamp on the real mesh does the same job with one mesh).

## Open questions

- Swainson's soaring circle radius and height: tuning values, unsourced (lane 1).
- Blackbird wingbeat rate: from the Pennycuick regression when someone checks it (lane 1).
