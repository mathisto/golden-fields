// S-A4: air-absorption filter for broadband voices. Stdlib only, 48 kHz.
// Structure: RBJ resonant low-pass biquad (fc, Q(d)) -> bilinear one-pole (f1). 3 numbers per distance.
// buildAirTable(alphaAt) runs on the main thread when T/RH change (~0.3 s), posts the table to the worklet.
// airFilter(d, tab) is the per-quantum lookup (log-d interpolation, no trig except 2 sin/cos/tan).
const FS = 48000, TAU = 2 * Math.PI, D0 = 10, D1 = 5000, THR = 30; // band exclusion: target < 30 dB (40 is unreachable between 270-470 m)
const Q = d => d <= 1500 ? 1.3 : 1.3 * (0.5 / 1.3) ** (Math.log(Math.min(d, D1) / 1500) / Math.log(D1 / 1500));
const lpCoef = (fc, q) => { const w = TAU * Math.min(fc, 23900) / FS, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
  return [(1 - c) / 2 / a0, (1 - c) / a0, (1 - c) / 2 / a0, -2 * c / a0, (1 - al) / a0]; };
const opCoef = fc => { const K = Math.tan(Math.PI * Math.min(fc, 23900) / FS); return [K / (1 + K), (K - 1) / (K + 1)]; }; // g, a1
function airFilter(d, tab, out = {}) { // tab = {d:[], p:[[ln fc, ln f1],...]}
  const D = tab.d, n = D.length; d = Math.min(Math.max(d, D[0]), D[n - 1]);
  let i = 0; while (i < n - 2 && d > D[i + 1]) i++;
  const u = Math.log(d / D[i]) / Math.log(D[i + 1] / D[i]), p = tab.p;
  const s = lpCoef(Math.exp(p[i][0] * (1 - u) + p[i + 1][0] * u), Q(d)), o = opCoef(Math.exp(p[i][1] * (1 - u) + p[i + 1][1] * u));
  out.b0 = s[0]; out.b1 = s[1]; out.b2 = s[2]; out.a1 = s[3]; out.a2 = s[4]; out.g = o[0]; out.pa = o[1]; return out; }
// per-sample (state z1,z2 biquad transposed DF2; x1,y1 one-pole). Keep state in the voice.
//   const v = b0*x + z1; z1 = b1*x - a1*v + z2; z2 = b2*x - a2*v;      // biquad
//   y = g*(v + x1) - pa*y1; x1 = v; y1 = y;                            // one-pole (bilinear, zero at Nyquist)
// ---- offline fit ----
const bands = [63, 125, 250, 500, 1000, 2000, 4000, 8000].map(c => Array.from({ length: 16 }, (_, i) => c * 2 ** (-0.5 + (i + .5) / 16)));
function sdb(s, f) { const w = TAU * f / FS, c1 = Math.cos(w), s1 = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
  const nr = s[0] + s[1] * c1 + s[2] * c2, ni = s[1] * s1 + s[2] * s2, dr = 1 + s[3] * c1 + s[4] * c2, di = s[3] * s1 + s[4] * s2; return 10 * Math.log10((nr * nr + ni * ni) / (dr * dr + di * di)); }
function bandErr(fc, f1, d, tgt, soft) { const s = lpCoef(fc, Q(d)), g = opCoef(f1), o = [g[0], g[0], 0, g[1], 0]; let m = 0, sp = 0;
  for (let b = 0; b < 8; b++) if (tgt[b] < THR) { let a = 0; for (const f of bands[b]) a -= sdb(s, f) + sdb(o, f); const e = Math.abs(a / 16 - tgt[b]); m = Math.max(m, e); sp += e ** 8; } return soft ? sp ** .125 : m; }
const targets = (d, alphaAt) => bands.map(fs => fs.reduce((a, f) => a + alphaAt(f) * d, 0) / 16);
function nm(f, x0, step, iters) { const n = x0.length; let S = [x0]; for (let i = 0; i < n; i++) { const x = x0.slice(); x[i] += step; S.push(x); } let F = S.map(f);
  for (let it = 0; it < iters; it++) { const o = F.map((v, i) => i).sort((a, b) => F[a] - F[b]); S = o.map(i => S[i]); F = o.map(i => F[i]);
    const c = S[0].map((_, j) => (S[0][j] + S[1][j]) / 2), at = t => c.map((v, j) => v + t * (S[n][j] - v)), xr = at(-1), fr = f(xr);
    if (fr < F[0]) { const xe = at(-2), fe = f(xe); S[n] = fe < fr ? xe : xr; F[n] = Math.min(fe, fr); } else if (fr < F[n - 1]) { S[n] = xr; F[n] = fr; }
    else { const xc = at(fr < F[n] ? -.5 : .5), fc = f(xc); if (fc < Math.min(fr, F[n])) { S[n] = xc; F[n] = fc; } else for (let i = 1; i <= n; i++) { S[i] = S[0].map((v, j) => v + .5 * (S[i][j] - v)); F[i] = f(S[i]); } } }
  let b = 0; for (let i = 1; i <= n; i++) if (F[i] < F[b]) b = i; return S[b]; }
function buildAirTable(alphaAt, ST = 1.2, IT = 220, pen = .05) { // continuation walk from 1 km outward, penalty keeps the smooth branch
  const fit = (d, starts, p0) => { const t = targets(d, alphaAt); let best, bv = 1e9; for (const s of starts) { const r = nm(q => { const e = bandErr(Math.exp(q[0]), Math.exp(q[1]), d, t, 1); return isFinite(e) ? e + (p0 ? pen * ((q[0] - p0[0]) ** 2 + (q[1] - p0[1]) ** 2) : 0) : 1e9; }, s, .12, IT);
    const v = bandErr(Math.exp(r[0]), Math.exp(r[1]), d, t, 1); if (v < bv) { bv = v; best = r; } } return best; };
  const ln = Math.log, row = { d: [1000], p: [fit(1000, [[ln(2000), ln(480)], [ln(1500), ln(600)], [ln(3000), ln(900)], [ln(900), ln(300)]], null)] };
  const push = (d, dir) => { const q = row.p[dir > 0 ? row.p.length - 1 : 0], r = fit(d, [q, [q[0] + .1, q[1] + .1], [q[0] - .1, q[1] - .1]], q); if (dir > 0) { row.d.push(d); row.p.push(r); } else { row.d.unshift(d); row.p.unshift(r); } };
  for (let d = 1000 * ST; d < D1 * ST * .999; d *= ST) push(Math.min(d, D1), 1);
  for (let d = 1000 / ST; d > D0 / ST * 1.001; d /= ST) push(Math.max(d, D0), -1);
  return row; }
module.exports = { airFilter, buildAirTable, alphaDbPerM: null };
// ---- selftest: node airfilter.js ----
if (require.main === module) {
  const alpha = (Tc, rh, pa = 101.325) => f => { const T = Tc + 273.15, T0 = 293.15, T01 = 273.16, pr = 101.325, h = rh * 10 ** (-6.8346 * (T01 / T) ** 1.261 + 4.6151) / (pa / pr),
    frO = (pa / pr) * (24 + 4.04e4 * h * (0.02 + h) / (0.391 + h)), frN = (pa / pr) * (T / T0) ** -0.5 * (9 + 280 * h * Math.exp(-4.170 * ((T / T0) ** (-1 / 3) - 1)));
    return 8.686 * f * f * (1.84e-11 * (pr / pa) * (T / T0) ** 0.5 + (T / T0) ** -2.5 * (0.01275 * Math.exp(-2239.1 / T) / (frO + f * f / frO) + 0.1068 * Math.exp(-3352 / T) / (frN + f * f / frN))); };
  const resp = (c, f) => -(sdb([c.b0, c.b1, c.b2, c.a1, c.a2], f) + sdb([c.g, c.g, 0, c.pa, 0], f));
  const bandAvg = (c, b) => bands[b].reduce((a, f) => a + resp(c, f), 0) / 16;
  for (const [T, rh] of [[25, 45], [15, 80], [10, 90], [30, 35], [20, 70]]) { const a = alpha(T, rh), t0 = Date.now(), tab = buildAirTable(a), ms = Date.now() - t0; const c = {}; let w20 = 0, w30 = 0, w40 = 0, at = [];
    for (let i = 0; i <= 300; i++) { const d = D0 * (D1 / D0) ** (i / 300); airFilter(d, tab, c); const tg = targets(d, a); let e20 = 0, e30 = 0, e40 = 0; tg.forEach((t, b) => { const e = Math.abs(bandAvg(c, b) - t); if (t < 20) e20 = Math.max(e20, e); if (t < 30) e30 = Math.max(e30, e); if (t < 40) e40 = Math.max(e40, e); }); w20 = Math.max(w20, e20); w30 = Math.max(w30, e30); w40 = Math.max(w40, e40); }
    for (const d of [10, 30, 100, 300, 1000, 2000, 5000]) { airFilter(d, tab, c); const tg = targets(d, a); let e = 0; tg.forEach((t, b) => { if (t < 40) e = Math.max(e, Math.abs(bandAvg(c, b) - t)); }); at.push(e.toFixed(2)); }
    console.log(`${T}C/${rh}%`.padEnd(9), `build ${ms} ms, ${tab.d.length} knots | fine-grid max err: <20 dB bands ${w20.toFixed(2)}, <30 dB ${w30.toFixed(2)}, <40 dB bands ${w40.toFixed(2)} | at 7 distances (<40): ${at.join(' ')}`); } }
