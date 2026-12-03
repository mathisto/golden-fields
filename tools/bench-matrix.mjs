#!/usr/bin/env node
// The canola pixel-cost ablation matrix (research canola-pixels 02, step 0): fields.bench at F2, G1 and M1, full size,
// for the baseline and each piece left out, as ms and delta. Run it with the page open on the target GPU (the 5070 Ti):
//   node tools/bench-matrix.mjs [frames=20] [views=F2,G1,M1]
const BASE = process.env.FIELDS_URL || 'http://localhost:5199';
const frames = +(process.argv[2] || 20), views = (process.argv[3] || 'F2,G1,M1').split(',');
const all = (k) => [0, 1, 2].map((r) => [r, k]);
const ROWS = [
  ['baseline', {}],
  ['plants 0', { set: { plants: 0 } }],
  ['farCanopy 0', { set: { farCanopy: 0 } }],
  ['florets hidden', { hide: all(1) }],
  ['stems hidden', { hide: all(0) }],
  ['pods hidden', { hide: all(2) }],
  ['mid+far rings hidden', { hide: [1, 2].flatMap((r) => [[r, 0], [r, 1], [r, 2]]) }],
  ['msaa 2', { set: { msaa: 2 } }],
];
async function bench(golden, o) {
  const r = await fetch(`${BASE}/__fields/rpc`, { method: 'POST', body: JSON.stringify({ method: 'bench', args: [{ golden, size: 'full', frames, ...o }], timeoutMs: 300000 }) });
  const j = await r.json();
  if (!j.ok) throw new Error(j.error);
  return j.value;
}
const pages = await (await fetch(`${BASE}/__fields/rpc`)).json();
console.log(`pages: ${pages.map((p) => p.href).join(', ')} (the call goes to the focused one)`);
for (const g of views) {
  const base = await bench(g, {});
  console.log(`\n${g}  baseline ${base.gpuMsMedian} ms (min ${base.gpuMsMin}, max ${base.gpuMsMax}), cpu ${base.cpuMsMedian}, ${base.mVertsDrawn} M verts drawn`);
  for (const [name, o] of ROWS.slice(1)) {
    const v = await bench(g, o);
    console.log(`  ${name.padEnd(22)} ${String(v.gpuMsMedian).padStart(8)} ms  ${(v.gpuMsMedian - base.gpuMsMedian >= 0 ? '+' : '') + (v.gpuMsMedian - base.gpuMsMedian).toFixed(2)}`);
  }
}
