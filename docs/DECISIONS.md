# Decision log

Every decision that shapes the world goes here. **MATT** = Matt decided. **AUTO** = made on Matt's behalf during the
autonomous run (authorized 2026-12-02); reverse any AUTO line by saying so. Newest first within each section.

## Settled by Matt

| Date | Decision |
| --- | --- |
| 2026-12-02 | Autonomous iteration until Fri 2026-12-04 14:00; log AUTO decisions here; Sonnet research fans per feature |
| 2026-12-02 | Wind is one universal field for canola, trees, turbines and clouds |
| 2026-12-02 | Trees: camera walks up to a bluff's edge (~5 m) but never inside; aspen bluffs before shelterbelts |
| 2026-12-02 | Performance: 60 fps floor, 120 fps goal also in tree-heavy views |
| 2026-12-02 | Commit after every working step; no attribution lines |
| 2026-12-01 | WebGPU only; 32:9 at 5120x1440; 60 fps floor, 120 goal (README) |
| 2026-12-01 | Golden shots byte-identical on Matt's GPU; cross-GPU identity not required |

## AUTO (made on Matt's behalf; easy to change)

| Date | Decision | Where | How to change |
| --- | --- | --- | --- |
| 2026-12-02 | Bluffs: one per 500 m cell at density 0.35 (weighted to low ground), radius 12-45 m, up to 2.5:1 elongated, half aligned to the survey grid; canola keeps a 2 m skirt | `state.js` bluff*, `bluff.js` | Aspen bluffs panel |
| 2026-12-02 | Bluff shell value 0.2, base 0.4 (photo: bluff ~0.10 of sky). We reach 0.23 of sky; the floor is our fog adding haze to dark objects, left for track C's aerial perspective | `state.js`, `bluffmesh.js` | Aspen bluffs panel |
| 2026-12-02 | Trees are July only (canola bloom); autumn later | trees SYNTHESIS lead review | ask for a season system |
| 2026-12-02 | No download of large GDC/SIGGRAPH decks for trees | trees SYNTHESIS lead review | approve a download |
| 2026-12-02 | Bluffs render as an opaque crown shell with walls first; impostors only if spike S-T1 wins | trees SYNTHESIS | spike result |
| 2026-12-02 | Tree budget goal 1.0 ms (trees on minus off), not a gate | trees SYNTHESIS | `bench` deltas |
| 2026-12-02 | Aspen height 11-16 m to start (forest tables say 20-25 m; prairie bluffs shorter) | `state.js` treeHeight* | panel sliders |
| 2026-12-02 | Wind turbines: 100 m hub, 136 m rotor (Golden South SK), TSR 7.5, max 11 rpm, farms on a 7D x 3.5D grid along a westerly prevailing wind (farmDir 100) | `state.js`, `turbines.js` | panel sliders |
| 2026-12-02 | Turbine paint light gray `#e6e8e6` (UNVERIFIED) | `palette.js` | palette |
| 2026-12-02 | Sky: Preetham model with a sky-only Reinhard rolloff until a grade layer exists | `sky.js` | track C replaces it |
| 2026-12-02 | Clouds: one world-space field (cumulus at cloudAlt + cirrus) that also casts the ground shadows | `sky.js` | track C |
| 2026-12-02 | Road: two-lane, straight with a gentle 30 m curve over 1.6 km; yellow dashed centerline (Canadian convention UNVERIFIED); canola starts 19 m from the centerline | `state.js`, `roadmesh.js` | Road panel |
| 2026-12-02 | Canola LOD rings 24/45/90 m by default (Matt's live session uses 12/30/60) | `state.js` | Canola panel |
| 2026-12-02 | Plant culling is deterministic (ordered prefix sum), not atomic append | `canola.js` | none: required for byte-identical shots |
| 2026-12-02 | Far canopy: lean toward the viewer shows more green (tiltEffect -0.81 is Matt's live tweak, unconfirmed as the S8 answer) | live state | confirm or flip the slider |

## Open (needs Matt eventually, not blocking)

- Photographic vs painterly look (the grade layer keeps it reversible).
- Lean-sign answer for the gold effect (spike S8).
