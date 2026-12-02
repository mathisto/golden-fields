We're starting the build of **fields**, a code-only open world in three.js WebGPU + TSL. Read `CLAUDE.md`, `README.md`, the "Lead review" at the top of `docs/research/grass-wind/SYNTHESIS.md` (plus its sections 4.3 and 5, M0), and `reference/README.md` before writing code.

Your job is **M0: the iteration harness.** This is the loop every later system (canola, wind, the gold effect) is built in, so loop speed beats everything. No tests, no CI, no gates: flimsy is fine, fix what breaks.

Build:

1. **App:** Vite + three.js (latest stable, check the version; the research assumed r187) with `WebGPURenderer` and TSL. Fail loudly with a clear on-page message if the backend is not WebGPU. Request raised `requiredLimits` at device creation. Hot reload must keep state: the seed, camera, and parameters live in the URL or in module state that survives HMR, so an edit never sends us back to a default view.
2. **A placeholder world** to exercise the loop: a rolling heightfield from a seeded noise function and a flat gold-to-green test material. No canola yet.
3. **Deterministic clock:** time is an input, never `Date.now()`. We can pause, step, and set time.
4. **Live parameter panel** for Matt to tweak (pick a small, well-known library; say which and why).
5. **`window.fields` bridge** so the agent can drive everything in one `javascript_tool` call: `set(params)`, `camera(goldenId)`, `time(t)`, `render()`, `metrics()` (frame time, gold share), and `shot(name)`.
6. **Shots to disk:** a tiny Vite dev-server endpoint that receives canvas PNGs from `shot()` and writes them under a gitignored `.scratch/shots/` with a JSON of the metrics, so the agent can `Read` and compare images without screenshots of the whole pane.
7. **Golden cameras** G1-G4 from SYNTHESIS 4.3 as named presets, using the corrected camera height (car window, about 1.2-1.5 m) from the Lead review. Shots render at 32:9.
8. **Frame-time readout** on screen and in `metrics()`, from GPU timestamp queries if three.js exposes them, otherwise CPU frame time (say which).
9. **Pixel metric:** the bright-yellow classifier exactly as defined in `reference/README.md` (HSV hue 40-65 degrees, saturation above 0.6, value above 0.45, sRGB). Run it on the reference photos in `reference/drive/` first and confirm it reproduces the numbers in that README; then run it on the canvas.
10. **Launch config:** `.claude/launch.json` so `preview_start` brings the dev server up in the built-in browser pane.

Early spikes to fold in (SYNTHESIS section 6):
- **S14:** confirm the built-in browser pane runs WebGPU on the RTX 5070 Ti (log the adapter info) and that canvas readback is color-accurate. If the pane can't do it, stop and tell Matt; Claude in Chrome is the fallback.
- **S1:** render the same shot twice and after a reload, and hash the PNGs.

**Done when:** Matt can open the app, drag a parameter, and see the change instantly; the agent can call one bridge function and get a shot on disk plus numbers back; and the pixel metric matches the photo numbers.

Then report:
- what you built
- how long one edit-to-measured-shot loop takes
- what would make that loop tighter: anything Matt could install, MCP servers, custom harnesses

Run `git init` and commit when M0 works (commit messages carry no attribution line). Do not commit `reference/drive/`.
