# fields: agent instructions

A code-only open world in three.js WebGPU + TSL. Start here:

- `README.md` — settled decisions. They are constraints.
- `docs/research/grass-wind/SYNTHESIS.md` — the build plan. The "Lead review" at the top wins over the draft below it.
- `reference/README.md` — what Matt's road-trip photos show, measured colors, the gold-by-angle effect, and the
  pixel-metric definition.
- `docs/HARNESS.md` — the iteration harness: run it, drive it through `window.fields`, read shots from
  `.scratch/shots/`.
- `docs/ROADMAP.md` — the current plan; `docs/DECISIONS.md` — who decided what (MATT or AUTO); `docs/KNOWLEDGE.md`
  — index of all research.
- `docs/STYLE.md` — the living style guide (shared palette, light, grade, variation).
- `docs/inspiration/README.md` — when Matt drops a link, look at it and log it there with tags and a takeaway.

## The loop is the product

- Keep the edit-and-look loop as tight as possible: edit, hot reload, look in the browser pane, read numbers from
  the in-page bridge, repeat.
- No test suites, CI, or build gates for now. Flimsy and breakable is fine. When something breaks, find where and
  fix it. Do not write tests unless Matt asks.
- Never wait on a slow step. If any step of the loop takes more than a couple of seconds, fixing that is the next
  task.
- If a tool, MCP server, harness, or browser link would tighten the loop, propose it to Matt with what it buys; he
  will install it. (The global tool-belt rule still applies: security check, pinned version, official source.)
- Measure as well as look: the bridge returns numbers (gold share, frame time), and screenshots are files we can
  compare.

## Targets

32:9 at 5120x1440, 60 fps floor, 120 fps goal, RTX 5070 Ti. WebGPU only; no fallback, just a clear message.

## Rules

- American spelling; write as "we", never first-person singular for Matt.
- Commit early and often (Matt, 2026-12-02): every step that works gets a commit, not just milestones. It is a
  "super Ctrl+S": a snapshot we can revert to and a record of progress. Commits are authored as Matt and carry no
  attribution line (no Co-Authored-By, no "Generated with", no Claude or Anthropic identity).
- `reference/drive/` holds Matt's personal photos: never commit, publish, or upload them.
- Deploy to a mattkelly.io subdomain only when Matt says so.
- Prose linting (Vale) is deferred until the project has docs worth gating; do not add it to the loop.
