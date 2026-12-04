// Deterministic stream compaction for an instanced grid: which instances are alive, packed in index order, and an
// indirect draw over exactly them. The camera-centered grids (ditch grass, cereal, forage, legumes, cattails) kill
// most of their instances in the vertex shader (distance thinning, masks), and a dead instance still ran every vertex:
// at 1/16 of the pixels the ditch grass alone cost the M1 Max 4-6 ms. The canola record pass's method without the
// plant (canola.js createRecordPass), and no atomics, so the draw order and every shot stay byte-identical:
//   1. rank     256 threads a group: alive(i) per instance, a shared-memory prefix sum ranks the live ones in order
//   2. offsets  one thread sums the group totals and writes the indirect draw's instance count
//   3. scatter  live instance i goes to ids[groupOffset + rank]
// The vertex shader takes its grid instance as `ids.element(instanceIndex)`.
import { IndirectStorageBufferAttribute } from 'three/webgpu';
import {
  Fn, If, Loop, uint, select, uniform, storage, attributeArray, computeKernel, workgroupArray, workgroupBarrier,
  localId, workgroupId, globalId, instanceIndex,
} from 'three/tsl';

const P = 256, DEAD = 0xffffffff;

export function createCompactor(capacity, alive, indexCount = 0) {
  const cap = Math.ceil(capacity / P) * P, maxG = cap / P;
  const rank = attributeArray(cap, 'uint'), ids = attributeArray(cap, 'uint');
  const gCount = attributeArray(maxG, 'uint'), gOff = attributeArray(maxG, 'uint');
  const n = uniform(0, 'uint'), nG = uniform(0, 'uint'), ic = uniform(indexCount, 'uint');
  const indirect = new IndirectStorageBufferAttribute(5, 1);
  const args = storage(indirect, 'uint', 5);

  const rankPass = computeKernel(Fn(() => {
    const id = globalId.x, lid = localId.x;
    const live = id.lessThan(n).and(alive(id));
    const sh = workgroupArray('uint', P);
    sh.element(lid).assign(select(live, uint(1), uint(0)));
    workgroupBarrier();
    for (let d = 1; d < P; d <<= 1) { // inclusive prefix sum (Hillis-Steele)
      const has = lid.greaterThanEqual(uint(d));
      const v = select(has, sh.element(select(has, lid.sub(uint(d)), uint(0))), uint(0)).toVar();
      workgroupBarrier();
      sh.element(lid).addAssign(v);
      workgroupBarrier();
    }
    const incl = sh.element(lid).toVar();
    rank.element(id).assign(select(live, incl.sub(uint(1)), uint(DEAD)));
    If(lid.equal(uint(P - 1)), () => { gCount.element(workgroupId.x).assign(incl); });
  })(), [P]);

  const offsetPass = computeKernel(Fn(() => {
    const run = uint(0).toVar();
    Loop({ start: uint(0), end: nG, type: 'uint', condition: '<' }, ({ i }) => {
      gOff.element(i).assign(run);
      run.addAssign(gCount.element(i));
    });
    args.element(uint(0)).assign(ic);
    args.element(uint(1)).assign(run);
    args.element(uint(2)).assign(uint(0));
    args.element(uint(3)).assign(uint(0));
    args.element(uint(4)).assign(uint(0));
  })(), [1]);
  offsetPass.dispatchSize = [1, 1, 1];

  const scatterPass = Fn(() => {
    const id = instanceIndex.toUint();
    const rk = rank.element(id);
    If(rk.notEqual(uint(DEAD)), () => { ids.element(gOff.element(id.div(uint(P))).add(rk)).assign(id); });
  })().compute(cap);

  const nodes = [rankPass, offsetPass, scatterPass];
  return {
    indirect,
    // the drawn geometry: its indirect args and index count (geometry built after the shader that reads ids)
    attach(geo) { geo.setIndirect(indirect); ic.value = geo.index.count; },
    ids: storage(ids.value, 'uint', cap).toReadOnly(),
    // the grid's instance count this frame; returns the compute nodes to dispatch before the draw
    run(count) {
      const g = Math.ceil(Math.min(count, cap) / P);
      n.value = Math.min(count, cap); nG.value = g;
      rankPass.dispatchSize = [Math.max(g, 1), 1, 1];
      scatterPass.count = Math.max(g, 1) * P;
      return nodes;
    },
  };
}
