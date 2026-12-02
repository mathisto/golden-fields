# fields

Working name. An open world where everything is grown from code: no hand-made meshes, no painted textures.
"Fields" twice over: the math kind every system reads, and the prairie kind we are building first.

## First target: the sea of gold

A Saskatchewan/Manitoba prairie: fields of canola in bloom (gold flower clusters over green stalks) moving in
waves under a big sky, grassy ditches, aspen bluffs, and a road running through it. See `reference/README.md`
for what Matt's drive photos actually show. Ghost of Tsushima's grass is the technical north star; the Trans-Canada drive is the
visual one. Trees come next.

## Settled decisions (2026-12-01)

1. **Seed + code = world.** Every world, and every frame from a fixed camera, is a pure function of its seed and
   parameters. That makes our screenshots diffable, so the edit-look loop can be automated.
2. **Fields, not agents.** Nothing knows about its neighbors. Blades, plants, roads and water sample shared fields
   (height, normal, moisture, soil, clump, wind, trample) and react. Interaction happens through the fields.
3. **Heightfield terrain, caves carved later.** The ground is a heightfield behind a field interface, so a later
   cave/overhang layer (SDF carve-outs) can be added without a rewrite.
4. **three.js WebGPU + TSL first, Godot 4 later.** Browser-first for the fastest loop and a shareable link; port to
   Godot when it becomes a real game. Unity, Unreal and Bevy are out.
5. **Real-world data tunes the generators; it never ships.** Open elevation, hydrology and road data are used to
   measure what a prairie looks like (hill wavelength, river spacing, road curvature), and the generators are
   tuned to match those statistics.

6. **Depth over breadth, one system at a time.** Each system (grass and wind first) gets as long as it needs: research,
   prototype, tune, polish. It moves on when it meets a written bar (a reference, a measured target, golden views),
   not when a clock runs out. Systems are built as shared infrastructure, so depth spent on one carries into the next.

7. **The loop is the product (founding principle, Matt).** The tightest possible edit-and-look loop beats
   everything else. No test suites, CI, or build gates for now: flimsy and breakable is fine. When something
   breaks, we find where and fix it. Tests come later, only if their absence starts costing more than they would.
   Any slow step in the loop is the next thing to fix, and any tool that tightens the loop gets proposed and
   installed.
8. **Targets: 32:9 (5120x1440), 60 fps floor, 120 fps goal, on an RTX 5070 Ti. WebGPU only.** Browsers without
   WebGPU get a clear "needs a WebGPU browser" message, no fallback path.

## Layout

- `docs/research/` — prior-art research, one folder per topic, so it is never redone.
- `docs/HARNESS.md` — the iteration harness (M0): how to run it, the `window.fields` bridge, measured loop times.
- `docs/BACKLOG.md` — what to generate next (sky, trees, wind turbines, sloughs, parcels, grain bins, power lines).
- `src/` — the app (Vite + three.js WebGPU + TSL). `npm run dev`, then <http://localhost:5199>.
