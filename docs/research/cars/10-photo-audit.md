# Lane 10: photo audit of Highway 1 vehicles (2026-12-02)

## Status: BLOCKED, no measurements made

**Scope.** Audit every photo in `reference/drive/` for vehicle mix, skirts, colors, distance cues, and the
cab-to-trailer gap (1.1 m vs 1.5 m) for the Lead review v2 (`SYNTHESIS.md`, round 2 open items).

**What happened.** `reference/drive/` does not exist in this checkout (`/Users/mathisto/projects/fields`, the only
worktree). It is gitignored (`.gitignore` line `reference/drive/`), so it lives only on the machine that holds the
originals. `reference/README.md` and `src/metric.js` expect `reference/drive/1.webp` to `8.webp` (served at
`/reference/drive/N.webp`). A search of the repo, `~/projects`, and the home directory for those files found nothing.
No photo was opened, so every number below is absent on purpose: UNVERIFIED means "not looked at", not "estimated".

| Item | Result |
| --- | --- |
| Photos audited | 0 of 8 (README count) |
| Vehicle counts, mix, skirt share, colors | not measured |
| Cab-to-trailer gap | not measured |

## What the README already says (SEEN by an earlier pass, not vehicles)

The eight photos were chosen for the canola, sky, and tree measurements. The README describes none of the vehicles,
so it neither confirms nor rules out a usable side-on semi. Do not read the gap as settled by it.

## What this changes in the Lead review v2

Nothing yet. Keep decision 7 (gap 1.1 m, AUTO), decision 8 (mix from lane 5), and decision 12 (skirts on about 60%
of vans) as written, still labeled pending photo check.

## To finish (one session, about the cost of reading 8 images)

1. Restore the originals to `/Users/mathisto/projects/fields/reference/drive/` (Matt copies them, or says where they
   are; there may be more than eight, and subfolders are in scope).
2. Re-run lane 10 with this method: view each photo locally; count vehicles by type and tractor/trailer kind; note
   skirts, colors, distance; crop to the scratchpad only for pixel measurement and delete the crops after.
3. Gap method: on a side-on semi, measure in pixels the horizontal clear gap between the cab's back wall and the
   trailer nose, and the trailer box height (4.11 m top minus 1.1 m floor = 3.01 m box above the floor line, or 4.11 m
   from ground). The gap is `gap_px / trailer_height_px * 4.11 m`. From behind, scale by the 2.6 m trailer width
   instead. Pixel error of 2 px on a 40 px gap is about 5% (0.05 m); perspective and the angle off true side-on
   dominate, so report a range, and discard shots more than about 15 degrees off side-on.
4. Fill the per-photo table, totals, shares, and the "What this changes" numbers (mix weights, skirt share, gap).
