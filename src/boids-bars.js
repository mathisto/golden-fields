// Boids measurement (docs/research/boids/SYNTHESIS.md bars): per-flock GPU readbacks and the replay / track runs the
// bridge's `boids(...)` calls. createBars takes the flock buffers and the follow function from createBoids (boids.js).
const TAU = Math.PI * 2;
const DT = 1 / 60;

export function createBars({ Pb, Vb, Sb, Wb, FL, slots, stats, N, follow }) {
  // the bars (SYNTHESIS): per live flock, from a GPU readback: birds up, centroid, height over the ground, speed,
  // polarization (|mean heading|), mean nearest-neighbor distance, and the shape's axes (sqrt of the covariance's
  // eigenvalues, longest first)
  async function probe(renderer) {
    const [P, V, S] = await Promise.all([Pb, Vb, Sb].map((b) => renderer.getArrayBufferAsync(b.value).then((x) => new Float32Array(x))));
    const out = [];
    slots.forEach((Sl, s) => {
      if (!Sl) return;
      const up = [];
      for (let b = 0; b < Sl.c.count; b++) { const i = (s * N + b) * 4; if (P[i + 3] < 0.5 && P[i + 1] > S[i + 3] + 0.9) up.push(i); }
      const r = { slot: s, cell: [Sl.c.i, Sl.c.j], tEp: +(Sl.k * DT).toFixed(1), count: Sl.c.count, up: up.length };
      if (up.length > 1) {
        const m = [0, 1, 2].map((k) => up.reduce((a, i) => a + P[i + k], 0) / up.length);
        const h = [0, 1, 2].map((k) => up.reduce((a, i) => a + V[i + k] / Math.hypot(V[i], V[i + 1], V[i + 2]), 0) / up.length);
        let nnd = 0;
        for (const i of up) { let d = Infinity; for (const j of up) if (j !== i) d = Math.min(d, Math.hypot(P[i] - P[j], P[i + 1] - P[j + 1], P[i + 2] - P[j + 2])); nnd += d; }
        const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
        for (const i of up) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) C[a][b] += (P[i + a] - m[a]) * (P[i + b] - m[b]) / up.length;
        Object.assign(r, { at: m.map(Math.round), agl: +(m[1] - up.reduce((a, i) => a + S[i + 3], 0) / up.length).toFixed(1),
          speed: +(up.reduce((a, i) => a + Math.hypot(V[i], V[i + 1], V[i + 2]), 0) / up.length).toFixed(1),
          bankDeg: +(up.reduce((a, i) => a + Math.abs(V[i + 3]), 0) / up.length * 180 / Math.PI).toFixed(0),
          polar: +Math.hypot(...h).toFixed(3), nnd: +(nnd / up.length).toFixed(2), axes: eig3(C).map((e) => +Math.sqrt(Math.max(e, 0)).toFixed(1)) });
      }
      out.push(r);
    });
    const med = (k, f = (r) => r[k]) => { const v = out.filter((r) => r.polar !== undefined).map(f).sort((x, y) => x - y); return v.length ? +v[v.length >> 1].toFixed(2) : null; };
    out.median = { polar: med('polar'), nnd: med('nnd'), bankDeg: med('bankDeg'), agl: med('agl'), speed: med('speed'),
      long: med(0, (r) => r.axes[0]), thick: med(0, (r) => r.axes[2]), longOverThick: med(0, (r) => r.axes[0] / Math.max(r.axes[2], 0.05)) };
    return out;
  }
  // a full replay of every live flock, timed (wall clock until the bars' readback lands), and its bars; `before` runs
  // after the queue drains and right before the replay (in one task, so no live frame can land between them)
  async function replay(renderer, camera, p, t, before) {
    await renderer.getArrayBufferAsync(FL.value);
    before?.();
    for (const S of slots) if (S) S.dirty = true;
    const t0 = performance.now();
    follow(camera, p, t, renderer, true);
    const r = { steps: stats.steps, flocks: stats.flocks, birds: stats.birds, cpuMs: +(performance.now() - t0).toFixed(1) };
    const bars = await probe(renderer); // its readback is encoded now, before any live frame
    return { ms: +(performance.now() - t0).toFixed(1), ...r, ...bars.median };
  }
  // the bars over time (SYNTHESIS M2), from a replay to t and then `dur` s (20: a turn event per flock) of steps read back at `hz`:
  // - swap: per bird, the share of its 7 nearest still among them 3 s later (frozen offsets score 1; starlings'
  //   border birds turn theirs over in 0.8-2.5 s, 01 finding 15)
  // - turn wave: in each flock's sharpest turn (mean heading, at least 25 deg over 3 s), each bird's onset (the time it
  //   has turned half the flock's turn), and the wave speed: meters from the first five to turn against onset time,
  //   a least-squares slope (starlings 9.4-21.3 m/s, linear, 01 finding 10)
  async function track(renderer, camera, p, t, before, dur = 20, hz = 20) {
    await renderer.getArrayBufferAsync(FL.value);
    before?.();
    for (const S of slots) if (S) S.dirty = true;
    const fr = [];
    for (let i = 0; i <= dur * hz; i++) {
      follow(camera, p, t + i / hz, renderer, i === 0);
      const [P, V, S, W] = await Promise.all([Pb, Vb, Sb, Wb].map((b) => renderer.getArrayBufferAsync(b.value).then((x) => new Float32Array(x))));
      fr.push({ P, V, S, W, k: slots.map((Sl) => Sl?.k) });
    }
    const out = [];
    slots.forEach((Sl, s) => {
      if (!Sl) return;
      const ids = [];
      for (let b = 0; b < Sl.c.count; b++) {
        const i = (s * N + b) * 4;
        if (fr.every((f) => f.P[i + 3] < 0.5 && f.P[i + 1] > f.S[i + 3] + 0.9)) ids.push(i);
      }
      const r = { slot: s, up: ids.length, tEp: +(fr[0].k[s] * DT).toFixed(1) };
      // turn events: the most initiators at once, and when (s after t)
      fr.forEach((f, n) => { let c = 0; for (let b = 0; b < Sl.c.count; b++) c += f.W[(s * N + b) * 4 + 3] > 50; if (c > (r.init ?? 0)) { r.init = c; r.initAt = n / hz; } });
      out.push(r);
      if (ids.length < 12) return;
      const d2 = (f, i, j) => (f.P[i] - f.P[j]) ** 2 + (f.P[i + 1] - f.P[j + 1]) ** 2 + (f.P[i + 2] - f.P[j + 2]) ** 2;
      const knn = (f, i) => ids.filter((j) => j !== i).sort((a, b) => d2(f, i, a) - d2(f, i, b)).slice(0, 7);
      const f3 = fr[Math.min(3 * hz, fr.length - 1)];
      r.swap = +(ids.reduce((a, i) => { const n3 = new Set(knn(f3, i)); return a + knn(fr[0], i).filter((j) => n3.has(j)).length / 7; }, 0) / ids.length).toFixed(2);
      // twitch: each bird's bank and heading against their own moving average over +-5 samples (1/6 s at 60 Hz): the
      // RMS wobble above ~5 Hz, in degrees. A smooth turn is ~0; a bird rocking at the 20 Hz steering refresh is not
      const jit = (g) => { let q = 0, m = 0; for (const i of ids) { const a = fr.map((f) => g(f, i));
        for (let n = 1; n < a.length; n++) a[n] -= TAU * Math.round((a[n] - a[n - 1]) / TAU);
        for (let n = 5; n + 5 < a.length; n++) { let mu = 0; for (let k = -5; k <= 5; k++) mu += a[n + k]; const d = a[n] - mu / 11; q += d * d; m++; } }
        return +(Math.sqrt(q / Math.max(m, 1)) * 180 / Math.PI).toFixed(2); };
      r.bankJit = jit((f, i) => f.V[i + 3]);
      r.headJit = jit((f, i) => Math.atan2(f.V[i + 2], f.V[i]));
      // the flock's heading (unwrapped), and its sharpest 3 s turn
      const hd = (f, i) => Math.atan2(f.V[i + 2], f.V[i]);
      const unwrap = (a) => { for (let n = 1; n < a.length; n++) a[n] -= TAU * Math.round((a[n] - a[n - 1]) / TAU); return a; };
      const th = unwrap(fr.map((f) => Math.atan2(ids.reduce((a, i) => a + f.V[i + 2], 0), ids.reduce((a, i) => a + f.V[i], 0))));
      const w = 3 * hz;
      // the turn event's 3 s from its start, if one starts in the record, else the flock's sharpest 3 s
      let i0 = 0;
      const ev = fr.findIndex((f) => { for (let b = 0; b < Sl.c.count; b++) if (f.W[(s * N + b) * 4 + 3] > 50) return true; return false; });
      if (ev >= 0 && ev + w < th.length) i0 = ev;
      else for (let n = 0; n + w < th.length; n++) if (Math.abs(th[n + w] - th[n]) > Math.abs(th[i0 + w] - th[i0])) i0 = n;
      r.event = ev >= 0 && i0 === ev;
      const turn = th[i0 + w] - th[i0];
      r.turnDeg = Math.round(turn * 180 / Math.PI);
      if (Math.abs(turn) < 25 * Math.PI / 180) return;
      const on = [];
      for (const i of ids) {
        const a = unwrap(fr.slice(i0, i0 + w + 1).map((f) => hd(f, i)));
        const n = a.findIndex((x) => (x - a[0]) * Math.sign(turn) >= Math.abs(turn) / 2);
        if (n > 0) { const x0 = (a[n - 1] - a[0]) * Math.sign(turn), x1 = (a[n] - a[0]) * Math.sign(turn); on.push({ i, t: (n - 1 + (Math.abs(turn) / 2 - x0) / Math.max(x1 - x0, 1e-6)) / hz }); }
      }
      if (on.length < 12) return;
      on.sort((a, b) => a.t - b.t);
      const fm = fr[i0 + (w >> 1)];
      const c = [0, 1, 2].map((k) => on.slice(0, 5).reduce((a, o) => a + fm.P[o.i + k], 0) / 5);
      const xs = on.map((o) => o.t), ys = on.map((o) => Math.hypot(fm.P[o.i] - c[0], fm.P[o.i + 1] - c[1], fm.P[o.i + 2] - c[2]));
      const mx = xs.reduce((a, x) => a + x, 0) / xs.length, my = ys.reduce((a, y) => a + y, 0) / ys.length;
      const sxy = xs.reduce((a, x, n) => a + (x - mx) * (ys[n] - my), 0), sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0), syy = ys.reduce((a, y) => a + (y - my) ** 2, 0);
      r.waveMs = +(sxy / Math.max(sxx, 1e-9)).toFixed(1);
      r.waveR2 = +(sxy * sxy / Math.max(sxx * syy, 1e-9)).toFixed(2);
      r.crossS = +(xs[Math.floor(xs.length * 0.9)] - xs[Math.floor(xs.length * 0.1)]).toFixed(2); // 10th to 90th percentile onset
      r.spanM = +Math.max(...ys).toFixed(1);
    });
    const med = (k) => { const v = out.filter((r) => r[k] !== undefined).map((r) => r[k]).sort((x, y) => x - y); return v.length ? v[v.length >> 1] : null; };
    return { median: { swap: med('swap'), waveMs: med('waveMs'), waveR2: med('waveR2'), crossS: med('crossS'), turns: out.filter((r) => r.waveMs !== undefined).length }, flocks: out };
  }
  return { probe, replay, track };
}

// eigenvalues of a symmetric 3x3 (the closed form for real roots), largest first
function eig3(A) {
  const p1 = A[0][1] ** 2 + A[0][2] ** 2 + A[1][2] ** 2, q = (A[0][0] + A[1][1] + A[2][2]) / 3;
  if (p1 < 1e-12) return [A[0][0], A[1][1], A[2][2]].sort((a, b) => b - a);
  const p2 = (A[0][0] - q) ** 2 + (A[1][1] - q) ** 2 + (A[2][2] - q) ** 2 + 2 * p1, p = Math.sqrt(p2 / 6);
  const B = A.map((row, i) => row.map((v, j) => (v - (i === j ? q : 0)) / p));
  const det = B[0][0] * (B[1][1] * B[2][2] - B[1][2] * B[2][1]) - B[0][1] * (B[1][0] * B[2][2] - B[1][2] * B[2][0]) + B[0][2] * (B[1][0] * B[2][1] - B[1][1] * B[2][0]);
  const phi = Math.acos(Math.min(1, Math.max(-1, det / 2))) / 3;
  const e1 = q + 2 * p * Math.cos(phi), e3 = q + 2 * p * Math.cos(phi + (2 * Math.PI) / 3);
  return [e1, 3 * q - e1 - e3, e3];
}
