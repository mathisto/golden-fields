# Boids on the GPU: three.js 0.187 TSL implementation, neighbor search, fixed-step replay

Scope: lane 04. How we run a seeded, fixed-step flocking simulation on the GPU in three.js WebGPU + TSL, draw it with the
instanced bird in `src/birds.js`, and keep shots byte-identical. Behavior (which rules, what biology) is other lanes.
Tags: `gpu` `compute` `tsl` `determinism` `neighbor-search` `replay` `rendering` `budget`.
Claim tags: OPENED = we read the source this session (files in `node_modules/three`, the r187 example HTML fetched from
GitHub, the webgpu-samples WGSL). SNIPPET = from a search-result summary only. UNVERIFIED = our arithmetic, recall or
design, not checked. **Every cost number below is a hand estimate (UNVERIFIED): we ran nothing on the GPU this
session** (the dev server was down). M0 in the recipe is the benchmark that replaces them. Hardware basis: RTX 5070 Ti
= 70 SMs, 8,960 FP32 lanes, 2.45 GHz boost, 896 GB/s, 43.9 TFLOPS peak (SNIPPET, NVIDIA product page and Tom's Hardware
review via search); that is about 2.2e10 lane-instructions per ms, and we assume 50 percent of it for pair loops.

## 1. Top findings

1. **Per-flock brute force in one workgroup, many steps per dispatch, is the right shape for us.** One workgroup per
   flock, one thread per bird, the whole flock in shared memory, a `Loop` over steps inside the kernel with a
   `workgroupBarrier()` per step. A flock of 128 costs about 4 us per step (estimate); every flock runs on its own SM,
   so 1k, 4k and 16k agents all cost about the same per step (4 to 8 us), 64k about 20 us. Replaying 120 s at 60 Hz
   (7,200 steps) is **one dispatch of about 30 to 60 ms** instead of 7,200 dispatches. No atomics, fixed loop order,
   so it is bit-reproducible. Limit: a flock is at most the workgroup size (256 default; our `gpu.js` raises it to
   the adapter's, typically 1,024). Sources: `src/plant/canola.js` (same pattern in this repo), arithmetic in 2.3 and 2.5.
2. **A global neighbor structure (grid or sort) cannot replay cheaply in three.** WebGPU has no grid-wide barrier, so
   a step needs about 6 to 8 dispatches (clear, count, scan, scatter, step, ...), 7,200 steps is 50k dispatches, and
   `renderer.compute()` creates a command encoder, a compute pass and **one `queue.submit` per call**
   (`WebGPUBackend.beginCompute` and `finishCompute`, OPENED). Estimated 1.5 to 5 s of JS for one shot. Use a grid
   only if a single flock must exceed about 1,024 birds, and then replay from checkpoints (2.4). File:
   `node_modules/three/src/renderers/webgpu/WebGPUBackend.js` lines 1878 to 2025.
3. **The stock three.js example is the design we must not copy.** `webgpu_compute_birds` (r187) is O(n squared) over
   global memory (8,192 birds, every thread loops all 8,192), uses a variable `deltaTime` from `performance.now()`,
   `Math.random()` init, and **updates velocity in place while other threads read it** (a data race: nondeterministic
   even with a fixed step). It also needs `requiredLimits: { maxStorageBuffersInVertexStage: 3 }`. What it is good for:
   the TSL idioms (`instancedArray`, `Fn().compute(BIRDS)`, `Loop` with `Continue`, reading storage in
   `positionNode`/`vertexNode`). Source: https://raw.githubusercontent.com/mrdoob/three.js/r187/examples/webgpu_compute_birds.html (OPENED).
4. **Everything we need exists in 0.187 and `canola.js` already uses most of it.** `computeKernel(node, [wg])` plus
   `.dispatchSize`, `attributeArray`, `storage().toReadOnly()`, `workgroupArray`, `workgroupBarrier`, `localId`,
   `workgroupId`, `IndirectStorageBufferAttribute` + `geometry.setIndirect`, `renderer.getArrayBufferAsync`. Two
   traps: a barrier in the kernel switches off three's automatic `if (index >= count) return;` guard
   (`BarrierNode.js` line 37 sets `allowEarlyReturns = false`), and the loop around a barrier must have a bound that is
   uniform across the workgroup. Exact imports in 2.2.
5. **Render by extrapolation, not by a second state buffer.** The sim holds two `vec4` per bird (position + phase,
   velocity + filtered bank). At draw time a small kernel writes the three `vec4` records that `birds.js` already reads
   (`r0 r1 r2`), with `pos + vel * alpha * DT` for the sub-step fraction. The existing vertex shader, pixel clamp and
   coverage fade are reused unchanged, on a second mesh so the CPU's whole-buffer `needsUpdate` cannot clobber
   GPU-written records (`WebGPUAttributeUtils.js` line 282, OPENED).
6. **A shot at time t is `seek(t)`: reset from the seed, replay `floor(t / DT)` steps, extrapolate by the remainder.**
   Live play steps forward. Slider changes inside a shot are forbidden by construction (params are in the reset key).
   Checkpoints every 10 s make live scrubbing cheap. See 2.4.
7. **Sound and stats need almost no readback.** The flock's centroid is its closed-form anchor path (known on the CPU);
   the count is known on the CPU. A tiny per-flock reduction kernel plus an async `ReadbackBuffer` copy, polled without
   `await` in the frame, gives centroid, mean velocity and polarization 2 to 3 frames late for the HUD. See 2.6.
8. **No shadows for birds.** The scene has no shadow maps (only cloud shadows through `u.clouds.shadow`, applied by
   `shade()`); a 0.37 m bird at 6 to 22 m is a sub-pixel shadow. Birds already receive the cloud shadow. (Our reading
   of `src/light.js`, OPENED.)

## 2. Per topic

### 2.1 What the three.js and WebGPU examples actually do

**`webgpu_compute_birds`, r187** (OPENED, raw file fetched; 493 lines):
- State: three `instancedArray`s, `positionStorage` vec3, `velocityStorage` vec3, `phaseStorage` float; 8,192 birds.
  Each is `.setPBO(true)` (only for the WebGL2 fallback, which we do not use).
- Two kernels per frame: `computeVelocity` (`Fn(...)().compute(BIRDS)`, default workgroup 64) and `computePosition`
  (integrates `pos += vel * dt * 15` and advances the wingbeat phase from speed and climb). Dispatched with
  `renderer.compute(computeVelocity); renderer.compute(computePosition);` then `renderer.render`. That is two submits per
  frame.
- Neighbor search: every thread loops `i = 0..BIRDS` over global storage (`Loop({start: uint(0), end: uint(BIRDS), type:
  'uint', condition: '<'}, ({i}) => ...)`), with `If(...).ElseIf(...).Else(...)` zones: separation, alignment
  (cosine ramp), cohesion (Reynolds-style zone radii from three sliders). So 67M pair tests per frame, no tiling.
- The race: `velocityStorage.element(birdIndex).assign(velocity)` while other threads read
  `velocityStorage.element(i)` in the same dispatch. Order depends on scheduling.
- Draw: `birdMaterial.vertexNode = Fn(...)()`, reads `positionStorage.element(instanceIndex)` and
  `velocityStorage...`; wings flap by `If(vertexIndex.equal(4).or(vertexIndex.equal(7)), ...)`
  `position.y = sin(phase) * 5`; orientation from the normalized velocity by two `mat3`s (yaw, pitch; no bank).
  `InstancedMesh` of a 9-vertex geometry, `frustumCulled = false`, `maxStorageBuffersInVertexStage: 3`.
- Sliders: `uniform(15)` separation, `uniform(20)` alignment, `uniform(20)` cohesion bound to the Inspector GUI with
  `gui.add(effectController.separation, 'value', 0, 100, 1)`. That is the live-slider pattern we want: uniforms, no
  shader rebuild.
- Cost: not measured by us. UNVERIFIED; the example runs 8,192 birds in a browser, which is consistent with 67M
  pair tests (about 0.2 ms of pure ALU at our basis, more with uncoalesced global reads).

**`webgl_gpgpu_birds`, r187** (OPENED, 677 lines): WebGL, `GPUComputationRenderer` (ping-pong float render targets),
`WIDTH = 32` so 1,024 birds; each velocity texel's fragment shader loops all `WIDTH x WIDTH` texels with
`texture2D`. Same Reynolds zone model. The comment says the width is the knob, and it is O(n squared) in fetches.
Nothing to port; its only use is as the origin of the zone model the WebGPU example copied.
https://raw.githubusercontent.com/mrdoob/three.js/r187/examples/webgl_gpgpu_birds.html

**WebGPU samples `computeBoids`** (OPENED, `sample/computeBoids/updateSprites.wgsl`, 83 lines): 1,500 boids in 2D, two
ping-pong storage buffers (`particlesA` read-only, `particlesB` read-write, swapped by frame parity), `@workgroup_size(64)`,
one dispatch of `ceil(1500 / 64)` per frame, every thread loops all `arrayLength(&particlesA.particles)`. Three rules
accumulated in one pass (center of mass within `rule1Distance`, push-away within `rule2Distance`, velocity match within
`rule3Distance`), then clamp speed and wrap at +-1. The render pass uses the same buffer as an instance-stepped vertex
buffer (`VERTEX | STORAGE` usage). Takeaways: (a) ping-pong with read-only input is the race-free pattern; (b) it is
also all-pairs over global memory. https://github.com/webgpu/webgpu-samples/tree/main/sample/computeBoids

**Three's own sorting addons** (OPENED, `node_modules/three/examples/jsm/gpgpu/`): `CountingSort.js` (271 lines:
reset, histogram with `atomicAdd`, a **single-thread** prefix `Loop` over bins, scatter with `atomicAdd` as write
cursor; its docs say elements in one bin end in "an unspecified relative order", so **nondeterministic**) and
`BitonicSort.js` (722 lines: global flip and disperse passes, local `workgroupArray` swaps with `workgroupBarrier`,
`infoStorage` step bookkeeping on the GPU; comparison network, so deterministic for unique keys).

### 2.2 TSL compute API in 0.187, exact names

All paths under `node_modules/three/src/`. Everything below is OPENED unless marked.

| Need | Import (`three/tsl` unless noted) | Defined in | Notes |
| --- | --- | --- | --- |
| Kernel with explicit workgroup | `computeKernel(node, [x, y, z])` | `nodes/gpgpu/ComputeNode.js` | Set `.dispatchSize = [gx, gy, gz]` (workgroup count, not threads). Use this with barriers. |
| Kernel over N threads | `Fn(...)().compute(count, [wg])` or `compute(node, count, wg)` | same | Default workgroup `[64]`. With a numeric count three injects `if (instanceIndex >= count) return;` unless a barrier is present (`allowEarlyReturns`, `nodes/gpgpu/BarrierNode.js` l.37, `WGSLNodeBuilder.js` l.353). `.setName('boids.step')` labels it. |
| Storage you write | `attributeArray(count, 'vec4')`, `instancedArray(count \| typedArray, type)` | `nodes/accessors/Arrays.js` | Same thing except the attribute class (`StorageBufferAttribute` vs `StorageInstancedBufferAttribute`). `attributeArray(n,'vec3')` pads to 16 bytes, so use `vec4`. |
| Read-only view for draw | `storage(attr, 'vec4', n).toReadOnly().element(instanceIndex)` | `nodes/accessors/StorageBufferNode.js` l.267 | What `birds.js` does today. |
| Atomic storage | `.toAtomic()`, `atomicAdd/Sub/Min/Max/And/Or/Xor/Load/Store` | `StorageBufferNode.js` l.292; `nodes/gpgpu/AtomicFunctionNode.js` l.228-330 | We avoid them in the step. |
| Shared memory | `workgroupArray('vec4', N)` then `.element(i).assign(...)` | `nodes/gpgpu/WorkgroupInfoNode.js` l.277 | Size limit `maxComputeWorkgroupStorageSize` (16 KiB default; `gpu.js` raises it). |
| Barriers | `workgroupBarrier()`, `storageBarrier()`, `textureBarrier()` | `nodes/gpgpu/BarrierNode.js` l.90-112 | `.toStack()` already applied: call as a statement. |
| Thread ids | `localId`, `workgroupId`, `globalId`, `numWorkgroups`, `invocationLocalIndex`, `instanceIndex` | `nodes/gpgpu/ComputeBuiltinNode.js` l.182-224; `nodes/core/IndexNode.js` l.161, 228 | `instanceIndex` in a compute kernel is the global id. |
| Loops | `Loop({start, end, type:'uint', name:'j', condition:'<', update:'+= 1'}, ({j}) => ...)`, `Break()`, `Continue()` | `nodes/utils/LoopNode.js` l.351-369 | Name nested loop variables explicitly (see `CountingSort.js` l.169). JS `for` loops unroll at build time (as `canola.js` does). |
| Subgroups | `subgroupAdd`, `subgroupExclusiveAdd`, `subgroupShuffle`, ... | `nodes/gpgpu/SubgroupFunctionNode.js` | Needs the `subgroups` feature (`WGSLNodeBuilder.js` l.1774). Order of float adds is implementation-defined: integers only. |
| Run | `renderer.compute(node \| [nodes], dispatchSize?)`, `await renderer.computeAsync(...)` | `renderers/common/Renderer.js` l.3218, 3343 | An array shares one pass and one submit; each node gets its own dispatch. `computeAsync` only awaits `init()`, then calls `compute`; it does not wait for the GPU. |
| Indirect dispatch | pass an `IndirectStorageBufferAttribute` as `dispatchSize` | `renderers/common/IndirectStorageBufferAttribute.js`; `WebGPUBackend.js` l.1948 | `dispatchWorkgroupsIndirect(buffer, 0)`. |
| Indirect draw | `geometry.setIndirect(attr, byteOffset \| [offsets])` | `core/BufferGeometry.js` l.253; `WebGPUBackend.js` l.2181-2217 | `drawIndexedIndirect`/`drawIndirect`, one call per offset. `canola.js` l.538 uses it. `firstInstance` needs the `indirect-first-instance` feature: three requests every feature the adapter has (`WebGPUBackend.js` l.231) but we have not checked the 5070 Ti run grants it (UNVERIFIED; `fields.status().features`). |
| Readback | `await renderer.getArrayBufferAsync(attr, target?, byteOffset, byteCount)`, `new ReadbackBuffer(maxBytes)`, `.release()` | `Renderer.js` l.2420; `renderers/common/ReadbackBuffer.js`; `WebGPUAttributeUtils.js` l.465 | Offset and count multiples of 4. With `target = null` a new staging buffer is created and destroyed per call. With a `ReadbackBuffer` the staging buffer is reused but must be `release()`d before the next call (it throws otherwise). `canola.js` l.585 uses the plain form. |
| Timing | `renderer.resolveTimestampsAsync('compute')` | `Renderer.js` l.3369 | The harness already enables `trackTimestamp`; the compute pass gets its own timestamp group. |
| Hash | `hash(seed)` in `nodes/math/Hash.js` (PCG, float in [0,1)); our `mix32` in `src/plant/canola.js` l.47 | | Seed RNG from `(seed, flock, agent, step)` integers: pure, no state. |

Uniforms are written with `device.queue.writeBuffer` per bind-group update (`WebGPUBindingUtils.js` l.205-281, OPENED).
So changing a uniform between two `renderer.compute()` calls is correct (each call is its own submit, and queue writes are
ordered against submits), but changing it between dispatches **inside one array call** is not: all dispatches in that
submit see the last value. Per-step values inside a multi-dispatch submit must come from a GPU-side counter.

WGSL rules that bite (WGSL spec, https://www.w3.org/TR/WGSL/#uniformity, UNVERIFIED recall): `workgroupBarrier()` must be
in uniform control flow; a loop bounded by a `var<uniform>` value is uniform, a loop bounded by a storage read is not;
a `return` before a barrier for out-of-range threads is illegal. So: ghost lanes (flocks smaller than the workgroup) stay
in the kernel and carry weight 0.

### 2.3 Neighbor search options, with costs and determinism

Cost model (UNVERIFIED): a pair test (load neighbor position and velocity from shared memory, distance, compare, three
accumulations) is about 25 lane-instructions. Peak 2.2e10 lane-instr per ms gives 8.8e8 pairs per ms; assume 50 percent,
so 4.4e8 pairs per ms. Small dispatches are latency-bound, not throughput-bound: a thread looping n neighbors with little
parallelism to hide latency costs about n x 60 cycles (1,000 iterations = 60k cycles = 24 us).
Dispatch launch plus pass overhead is about 5 to 10 us each on the GPU (UNVERIFIED).

Costs per simulation step, GPU time only (the dispatch count is the separate replay problem):

| Option | 1k | 4k | 16k | 64k | Dispatches per step |
| --- | --- | --- | --- | --- | --- |
| A. Global brute force, shared-memory tiling | 0.03 ms | 0.1 ms | 0.6 to 1 ms | about 10 ms | 1 |
| B. Uniform grid, counting sort (cell = interaction radius, 27 cells, about 200 candidates per bird) | 0.06 ms | 0.08 ms | 0.1 to 0.2 ms | 0.3 to 0.6 ms | 6 to 8 |
| C. Sort-based spatial hash, bitonic on (cell, index) keys | 0.15 ms | 0.25 ms | 0.45 ms | 0.8 to 1 ms | about 10 + 8 to 55 sort passes |
| C'. Same with an LSD radix sort (16-bit keys, 4-bit digits: 4 x 3 kernels) | 0.1 ms | 0.12 ms | 0.25 ms | 0.5 ms | about 12 + 6 |
| D. Per-flock brute force, N <= 256 in shared memory, one workgroup per flock | 4 us | 4 to 5 us | 6 to 8 us | about 20 us | 1 per step, or **1 per thousands of steps** |

Basis for the rows:
- A: n squared pairs; 16k is 268M pairs (0.6 ms at 4.4e8 pairs/ms); 64k is 4.3G (about 10 ms). 1k and 4k are
  latency-bound.
- B: candidates per bird about 27 cells x occupancy, about 6.4x the sphere count; 30 interacting neighbors gives about
  200 candidates. The pair work is small; the sort pipeline (clear grid, histogram, scan in 2 to 3 dispatches, scatter,
  gather/reorder) dominates at about 0.1 ms. Calibration (SNIPPET): Simon Green's CUDA Particles used exactly this
  (27 cells, sort by cell hash) at ">100 fps for 65K interacting particles on 8800 GT" (GDC 2008 slides, 2008 hardware at
  about 0.3 TFLOPS; the 5070 Ti is about 130x that, so 64k at 0.3 to 0.6 ms is conservative).
  https://developer.download.nvidia.com/assets/cuda/files/particles.pdf and
  https://developer.download.nvidia.com/presentations/2008/GDC/GDC08_ParticleFluids.pdf
- C: bitonic is `log2n (log2n + 1) / 2` compare-exchange passes of n/2 each; with three's `BitonicSort` local tiling
  (workgroup 64, local sort of 128 keys) the global passes drop to about 54 dispatches at 64k, 35 at 16k, 20 at 4k, 10
  at 1k (our count from `_getSwapOpCount`, `BitonicSort.js` l.254, UNVERIFIED). Radix: a published native number
  (SNIPPET) is a stable key-value radix sort of 16-bit keys at 11.6 billion pairs/s on NVIDIA through Vulkan with
  wgpu_sort/wgpu-primitives (https://github.com/samjsui/wgpu-primitives); a browser WebGPU port will be slower and we
  have no browser figure. Neither exists in three; both are code we write.
- D: N = 128: 128 iterations x 60 cycles = 7.7k cycles = 3.1 us, plus barriers, about 4 us. Flocks occupy separate SMs
  (70 of them) until about 70 x (several resident workgroups) flocks; at 512 flocks of 128 (64k birds) the SMs are
  throughput-bound: 64k x 128 pairs = 8.4M pairs, about 20 us.

Determinism of each (the part that decides the choice):
- **A, D (tiled/all-pairs, per-thread sequential loop).** Each thread sums its neighbors in the loop order `j = 0..N-1`,
  a fixed order, so floating-point sums are bit-reproducible on one GPU and driver. No atomics. Requirements: double
  read-only snapshot (the shared-memory copy is the snapshot; never read the buffer being written), no cross-thread
  float reductions in a scheduling-dependent order, integer RNG keyed by `(seed, flock, agent, step)`.
- **B (grid with atomic counting sort).** The histogram is exact and order-independent (integer `atomicAdd` counts
  commute) and the prefix sum is exact, **but the slot a bird gets is the `atomicAdd` return value, which depends on
  thread scheduling.** Then each bird's neighbor loop visits candidates in that nondeterministic order, and float sums
  differ in the last bits, which chaotic flocking amplifies into visible differences within seconds. Three
  fixes, cheapest first:
  1. After the scatter, one thread per cell insertion-sorts its (short, about 5 to 30) slot list by bird index. Slot
     order is then (cell, index), deterministic. Cap occupancy per cell and say so (overflow birds are dropped in
     index order, also deterministic).
  2. Replace atomic scatter by a **sort of (cell << 16 | index) keys**: keys are unique, so any correct sort (bitonic,
     radix) returns one total order (option C).
  3. Make the reduction order-independent: accumulate contributions as **fixed-point int32** (`round(x * 2^16)` per
     neighbor, exact integer adds in any order), or use min/max with an (distance, index) lexicographic tie-break for
     k-nearest selection. The per-neighbor float-to-int is itself deterministic, so only the sum order is removed.
  Also never use float atomics (not in WGSL core) and never use `subgroupAdd` on floats.
- **C (sort-based).** Deterministic when keys are unique (include the bird index in the key). Radix sorts are stable;
  their per-workgroup histograms use integer atomics (exact), so also deterministic if the scatter ranks are computed
  stably (not by `atomicAdd` return values).
- **Floating-point reduction order** matters in two more places: any flock statistic (centroid) must be a fixed tree in
  shared memory, not an atomic float or a subgroup float reduction; and `canola.js` already shows the rule in this repo:
  its ordered prefix sum is the deterministic alternative to atomic append (`docs/DECISIONS.md` row 2026-12-02).
- **Across GPUs, drivers and shader edits the bits change** (transcendentals are implementation-defined; Tint/driver
  may contract FMAs differently). The pillar is "same GPU" (`ROADMAP.md` pillar 2), so this is fine, but a baseline hash
  must be retaken after any edit to the step kernel. UNVERIFIED recall of WGSL accuracy rules.

### 2.4 Fixed-step replay: cost and design

Rules for a shot at time t: `DT = 1/60` exactly; `k = floor(t / DT + 1e-6)`; the state is the pure function
`S_k = step^k(S_0(seed, params))`; the draw uses `alpha = t / DT - k`. Params that feed the sim (every slider, the seed,
the anchor paths) form a `simKey`; a change in `simKey` or `k < simStep` triggers a reset and replay.

Three ways to replay k steps, with 120 s at 60 Hz = 7,200 steps:

| Way | GPU time | JS and submit cost | Verdict |
| --- | --- | --- | --- |
| Megakernel: one dispatch, `Loop` over `u.steps` steps inside (option D) | 7,200 x 4 to 8 us = 30 to 60 ms (flocks in parallel) | 1 call | **Use.** Fits inside the shot path's 145 ms (`HARNESS.md`). |
| Loop of `renderer.compute(stepNode)` per step | 7,200 x (4 us + launch gap) | 7,200 encoders and submits, est. 20 to 100 us JS each, so 0.15 to 0.7 s | Acceptable only for a single small step in live play. UNVERIFIED; M0 measures it. |
| Global grid, 7 kernels per step in one array call | 50k dispatches x about 5 us = 0.25 s GPU floor | one pass, but 50k dispatch calls in JS (est. 1.5 to 5 s), and per-step uniforms must come from a GPU counter | Avoid. |

Megakernel details:
- The step index lives in the loop: `stepIdx = u.step0 + i`, used as an RNG key and as `tt = stepIdx * DT` for the
  closed-form anchor path. Nothing else changes per step, so no per-step uniforms.
- A watchdog limit: one dispatch that runs seconds can trip the browser's GPU watchdog (UNVERIFIED, Chrome's GPU
  process kills long-running work at a few seconds). Cap each dispatch at about 2,000 steps (10 to 16 ms); a 7,200-step
  replay is 4 dispatches. The result is identical because the state is in storage between dispatches.
- Live budget: 0.5 ms per frame at 8 us per step is about 60 steps, so live catch-up of a newly spawned flock is
  chunked, `steps = min(todo, 48)` per frame (about 2 s to catch up 120 s of sim at 60 fps, 1 s at 120 fps; hide it by
  spawning flocks beyond sight, 2 km).
- Checkpoints: every 600 steps (10 s) copy `P` and `V` into a ring buffer slot (`copyBufferToBuffer` is not exposed
  in TSL; use a copy kernel, 128 KB for 4k birds). Seeking to k restores the nearest checkpoint at or before k and replays
  at most 599 steps (5 ms). Checkpoints are keyed by `simKey` and dropped when it changes.
- A finite-memory shortcut if the 120 s replay measures too slow: flocks pulled toward a closed-form anchor forget their
  start in a few seconds, so seed each flock at `t0 = max(0, t - W)` with `W = 20 s` aligned to a W grid. State is then a
  pure function of `(seed, t)` with a 1,200-step replay regardless of t. Costs a pop at each W boundary, so it is only
  for new entrants and shots, never for a flock already in view. Our idea, UNVERIFIED.
- Hot reloads recreate the system (`hot(createBirds, ...)` in `world.js`), which resets `simStep`; the next `follow`
  replays. Fine.

Per-step overhead in three, itemized (OPENED, `Renderer.compute`, l.3218-3330): `backend.beginCompute` creates a command
encoder and a pass; per node, `updateBeforeForCompute`, `updateForCompute`, `bindings.updateForCompute`,
`pipelines.getForCompute` (Map lookups, plus a `writeBuffer` per changed uniform), then `dispatchWorkgroups`;
`finishCompute` ends the pass and submits. We estimate 20 to 100 us of JS per call (UNVERIFIED). The fix is not to make
calls cheaper but to make them rare (megakernel).

### 2.5 Rendering

**Instancing from storage.** `birds.js` already does it: `storage(a.value, 'vec4', MAXB).toReadOnly().element(instanceIndex)`
for three records (`r0` = x y z span, `r1` = forward xyz + roll, `r2` = inner wing angle, outer wing angle, kind, fold), a
single 15-triangle template, and a pixel clamp. The sim writes the same three records from a render-prep kernel; the
vertex and fragment code does not change. It needs a second `THREE.Mesh` over the same geometry and material code with
the boid record buffers, because `follow()` in `birds.js` calls `needsUpdate = true` on its CPU-written attributes, which
re-uploads the whole array (`WebGPUAttributeUtils.js` l.282 when `updateRanges` is empty). The simplest refactor is to
make the material a function of the three record nodes: `birdMaterial(u, [r0, r1, r2])`.

**Vertex stage storage limits.** Each bird draw reads 3 storage buffers in the vertex stage (the boid mesh reads its own
3). The example asks for `maxStorageBuffersInVertexStage: 3`; that limit is not in `gpu.js`'s `RAISE` list, and
`birds.js` works today with 3, so the second mesh is fine. Adding any more vertex-stage buffers (per-flock origin, ids)
should add `'maxStorageBuffersInVertexStage'` to `RAISE` first (UNVERIFIED: the default in current Chrome).

**Bank and heading from velocity.**
- Heading = `normalize(vel)`, already what `r1.xyz` is.
- Bank is a state, not recomputed in the draw: in the step, `aLat = dot(a, right)`, `right = normalize(cross(v, up))`,
  `bankTarget = atan(aLat / g)` (coordinated turn: `tan(bank) = v^2 / (g R)`, the same formula as `bank()` in
  `birds.js`), and `bank += (bankTarget - bank) * (1 - exp(-DT / tau))` with `tau` about 0.25 s, clamped to +-60 degrees.
  Stored in `V.w`. Filtering inside the step makes it deterministic and replayed for free.
- Roll rate cap: also clamp `|dbank/dt|` so a murmuration does not strobe.

**Wingbeat phase per bird.** `P.w` (cycles) integrates in the step: `phase += (f0 + kS * speed + kC * max(climb, 0)) *
DT`, wrapped by `fract`. The draw kernel turns it into the two wing angles with the same burst/glide gate as the blackbird
code (`gate = smoothstep(-0.35, 0.05, sin(TAU * (1.1 + 0.3 q7) * t + TAU * q8))`, `th1 = gate * 0.7 * sin(ph) -
(1 - gate) * 0.1`, `th2 = gate * 0.9 * sin(ph - 0.5) - (1 - gate) * 0.15`; `birds.js` l.164-167). The gate uses the
render time `t` and a per-bird hash, so it needs no state.

**Sub-pixel birds.** Already solved in `birds.js`: `wpp = dist * 2 / (proj[1][1] * screenSize.y)`, `px = span / wpp`,
`grow = max(1, 1.5 / px)`, `opacity = min(1, px / 1.5)`. At our 30 degree vertical FOV, one pixel is `dist * 3.7e-4` m, so a
0.37 m blackbird is 1.5 px at about 660 m. Ghost lanes (flocks smaller than the workgroup) get `span = 0`: change
`grow` to `min(max(1, 1.5 / max(px, 1e-6)), 1e4)` so a zero span is a zero-area triangle with opacity 0, not NaN.

**LOD for distant flocks.**
- Up to about 4k birds, none: 4k x 15 triangles = 60k triangles is below 0.1 ms and the cost is overdraw and 2x2 quad
  waste on sub-pixel triangles, which a distance-bin does not fix. (`02-flock-rendering.md` 2.5, UNVERIFIED.)
- Beyond that, per-flock culling: a kernel per flock tests the frustum and a distance bin, and writes `drawIndexedIndirect`
  args (instance count N or 0, `firstInstance = flock * N`). `canola.js` l.538 and `createCulling` show the exact
  pattern (`IndirectStorageBufferAttribute`, `geometry.setIndirect(buf, offsets)`). The `firstInstance` form needs
  the `indirect-first-instance` feature (check it); without it, compact live records with the ordered prefix sum as
  `canola.js` does (deterministic, no atomics).
- Far LOD: past about 660 m the pixel clamp already makes birds 1.5 px quads, so a 3-vertex template mesh would cut
  vertex work 5x. Only worth it after measuring.

**Shadows.** No. There are no shadow maps in this scene (`grep shadowMap src/` hits only `panel.js`, `clouds.js`,
`state.js`, all cloud shadows). Birds receive `u.clouds.shadow(worldPos)` through `shade()` in `birds.js`'s `colorNode`
already.

### 2.6 Getting data out without stalling

- Flock statistics kernel, after the last step of a frame: one workgroup per flock, a fixed tree reduction in
  `workgroupArray('vec4', N)` (halving loop with a barrier per level; unrolled in JS) producing `(centroid.xyz, count)`,
  and a second tree for mean velocity (polarization = |mean v| / mean speed). Write `F` x 2 `vec4` into a
  `StorageBufferAttribute`. Deterministic (fixed tree) and cheap (log2 N barriers).
- Readback without a stall: `getArrayBufferAsync` copies to a `MAP_READ` buffer and `mapAsync`s it; `mapAsync` resolves after
  the queue reaches that submit, and the frame never waits on it. Poll, do not await:
  ```js
  const rb = new ReadbackBuffer(F * 32);               // 'three/webgpu'
  let pending = false, latest = new Float32Array(F * 8);
  function poll(renderer) {
    if (pending) return;
    pending = true;
    renderer.getArrayBufferAsync(statsAttr, rb, 0, F * 32).then((b) => {
      latest.set(new Float32Array(b.buffer)); b.release(); pending = false;
    });
  }
  ```
  Latency is 2 to 3 frames at 60 fps; at one readback in flight at a time the cost is one extra `submit` and one 32 x F
  byte copy per frame. For the offline shot path, `await` once after the replay.
- Sound does not need it: `birdSources()` (`birds.js` l.287) wants a position, velocity and head count per flock. The
  flock's centroid is its closed-form anchor plus a small offset, and the head count is known on the CPU, so the sound
  system keeps calling the CPU anchor function (same math as the GPU kernel's `anchorAt`, in JS). If the offset matters,
  use the 2 to 3 frame old readback; `listen` shots are offline and can `await`. Open question below on whether the
  anchor is close enough to the true centroid for 3D audio.
- Readback of `totals` already works this way in `canola.js` (`readDrawn`, l.583-588).

## 3. For fields: recommended architecture

**Algorithm: option D, per-flock brute force in a workgroup, many steps per dispatch.** It is the only option whose replay
cost does not scale with the step count in three, it needs no atomics, no sort and no grid (so determinism is by
construction), and it hits the 0.5 ms budget by a wide margin (a few tens of microseconds per frame at 60 Hz sim, 1 to 2
steps per rendered frame).

**Files and shape (one new module, one small refactor):**
- `src/boids.js` (new): `createBoids(u, H, renderer)` returning `{ group, follow(camera, p, t), computeNodes, stats,
  dispose }`, the same shape as `createBirds`. `H` is `groundH` (as for `canola`) for the ground-avoidance term
  (a soft floor at `groundH(p.xz) + clearance`, one noise call per bird per step, small next to the neighbor loop).
- `src/birds.js`: extract `birdMaterial(u, [r0, r1, r2])` and the zero-span fix; the CPU bird path stays for hawks,
  swallows, gulls and ducks. Blackbird flocks move to `boids.js` once it looks better ("replaces the closed-form blackbird
  flocks where it looks better", `ROADMAP.md` H).

**Buffers (F flocks x N birds; start F = 32, N = 128):**
```js
import * as THREE from 'three/webgpu';
import {
  Fn, If, Loop, uniform, uint, float, vec3, vec4, select, min, max, clamp, mix, sin, cos, atan, exp, length, normalize,
  cross, dot, smoothstep, fract, instanceIndex, attributeArray, storage, computeKernel,
  workgroupArray, workgroupBarrier, localId, workgroupId,
} from 'three/tsl';

const DT = 1 / 60, TAU = Math.PI * 2;
const F = 32, N = 128;                                     // flocks x birds per flock (= workgroup size)
const P = attributeArray(F * N, 'vec4');                   // xyz position (flock frame), w = wingbeat phase (cycles)
const V = attributeArray(F * N, 'vec4');                   // xyz velocity, w = filtered bank (rad)
const meta = attributeArray(F, 'vec4');                    // origin xyz (cell center), count (live birds)
const path = attributeArray(F * 3, 'vec4');                // anchor path params, as lead() in birds.js
const rec = [0, 1, 2].map(() => attributeArray(F * N, 'vec4'));  // r0 r1 r2 for the draw
const s = {                                                // sliders: uniforms, no rebuild (`light.js` does this)
  steps: uniform(0, 'uint'), step0: uniform(0, 'uint'), seed: uniform(0, 'uint'),
  sepR: uniform(3), aliR: uniform(10), cohR: uniform(25),
  sepK: uniform(4), aliK: uniform(1.2), cohK: uniform(0.35), anchorK: uniform(0.15),
  vMin: uniform(8), vMax: uniform(14), aMax: uniform(18),
  alpha: uniform(0), t: uniform(0),
};
```
**Init (pure function of seed and ids), one dispatch:**
```js
const init = Fn(() => {
  const id = instanceIndex.toUint(), flock = id.div(N);
  const h = (k) => toUnit(mix32(s.seed.add(id.mul(0x9e3779b1)).add(uint(k * 0x632be5ab))));   // canola.js idiom
  const p = vec3(h(1).sub(0.5), h(2).sub(0.5).mul(0.3), h(3).sub(0.5)).mul(2 * 12);          // a flattened ball
  P.element(id).assign(vec4(p, h(4)));
  V.element(id).assign(vec4(normalize(vec3(h(5).sub(0.5), 0.05, h(6).sub(0.5))).mul(11), 0));
})().compute(F * N, [N]).setName('boids.init');
```
**The step megakernel (N birds, S steps per dispatch):**
```js
const sP = workgroupArray('vec4', N), sV = workgroupArray('vec4', N);
const stepK = computeKernel(Fn(() => {
  const lid = localId.x, flock = workgroupId.x;
  const id = flock.mul(N).add(lid);
  const n = meta.element(flock).w.toUint();                           // live birds; the rest are ghosts
  const p = P.element(id).xyz.toVar(), ph = P.element(id).w.toVar();
  const v = V.element(id).xyz.toVar(), bank = V.element(id).w.toVar();
  Loop({ start: uint(0), end: s.steps, type: 'uint', name: 'k', condition: '<' }, ({ k }) => {   // bound is a uniform: legal around barriers
    const stepIdx = s.step0.add(k);
    sP.element(lid).assign(vec4(p, ph)); sV.element(lid).assign(vec4(v, 0));
    workgroupBarrier();                                               // everyone published; sP is the snapshot
    const sep = vec3(0).toVar(), ali = vec3(0).toVar(), coh = vec3(0).toVar();
    const na = float(0).toVar(), nc = float(0).toVar();
    Loop({ start: uint(0), end: uint(N), type: 'uint', name: 'j', condition: '<' }, ({ j }) => {  // fixed order j = 0..N-1
      const q = sP.element(j).xyz, d = q.sub(p), r2 = dot(d, d);
      If(j.lessThan(n).and(j.notEqual(lid)).and(r2.lessThan(s.cohR.mul(s.cohR))).and(r2.greaterThan(1e-6)), () => {
        coh.addAssign(d); nc.addAssign(1);
        If(r2.lessThan(s.aliR.mul(s.aliR)), () => { ali.addAssign(sV.element(j).xyz); na.addAssign(1); });
        If(r2.lessThan(s.sepR.mul(s.sepR)), () => { sep.subAssign(d.div(r2)); });
      });
    });
    const a = sep.mul(s.sepK)
      .add(select(na.greaterThan(0), ali.div(max(na, 1)).sub(v).mul(s.aliK), vec3(0)))
      .add(select(nc.greaterThan(0), coh.div(max(nc, 1)).mul(s.cohK), vec3(0)))
      .add(anchorAt(flock, float(stepIdx).mul(DT)).sub(p).mul(s.anchorK))   // closed-form target, as lead() in birds.js
      .add(groundPush(p, flock));                                           // soft floor from groundH
    const aL = a.mul(min(1, s.aMax.div(max(length(a), 1e-3))));             // clamp the acceleration
    v.addAssign(aL.mul(DT));
    const sp = clamp(length(v), s.vMin, s.vMax);  v.assign(normalize(v).mul(sp));
    p.addAssign(v.mul(DT));
    const right = normalize(cross(v, vec3(0, 1, 0)));
    bank.addAssign(atan(dot(aL, right).div(9.81)).sub(bank).mul(1 - Math.exp(-DT / 0.25)));
    ph.assign(fract(ph.add(sp.mul(0.9).add(max(v.y, 0).mul(1.5)).add(8).mul(DT))));   // wingbeat phase, cycles
    workgroupBarrier();                                               // reads done before the next publish overwrites sP
  });
  P.element(id).assign(vec4(p, ph)); V.element(id).assign(vec4(v, bank));
})(), [N]);
stepK.dispatchSize = [F, 1, 1];
stepK.setName('boids.step');
```
(`anchorAt` is the TSL twin of `lead()` in `birds.js`: a sum of sines evaluated at `tt`, so the flock is pulled to a
closed-form path. `groundPush` is a smoothstep of `groundH(p.xz + origin.xz)` against `p.y`. Both are pure.) To halve
barriers, ping-pong two shared arrays by step parity so only the publish barrier remains. The wing and bank constants
are placeholders: behavior is other lanes'.

Topological (7 nearest) neighbors, if lane 01 or 02 wants them: replace the radius test with an insertion into 7 scalar
slots (JS-unrolled `for` over `k` building `If(r2 < d[k])` shifts, tie-break on `j`), cost about 2x the metric loop,
still deterministic because the (distance, index) order is total.

**Draw-prep kernel, once per rendered frame after the steps:**
```js
const prep = Fn(() => {
  const id = instanceIndex.toUint(), flock = id.div(N), lid = id.mod(N);
  const a = P.element(id), b = V.element(id), m = meta.element(flock);
  const live = lid.lessThan(m.w.toUint());
  const pos = a.xyz.add(b.xyz.mul(s.alpha.mul(DT))).add(m.xyz);        // extrapolate the sub-step, back to world
  const q = (k) => toUnit(mix32(id.mul(0x7feb352d).add(uint(k * 0x846ca68b))));
  const gate = smoothstep(-0.35, 0.05, sin(s.t.mul(TAU * 1.3).add(q(1).mul(TAU))));  // as birds.js l.164
  const w = a.w.mul(TAU);
  rec[0].element(id).assign(vec4(pos, select(live, 0.37, 0)));          // span 0 = ghost (needs the grow clamp)
  rec[1].element(id).assign(vec4(normalize(b.xyz), b.w));
  rec[2].element(id).assign(vec4(
    gate.mul(0.7).mul(sin(w)).sub(float(1).sub(gate).mul(0.1)),
    gate.mul(0.9).mul(sin(w.sub(0.5))).sub(float(1).sub(gate).mul(0.15)),
    2 /* BLACKBIRD */, float(1).sub(gate)));
})().compute(F * N).setName('boids.prep');
```
**Driver (`follow`), called where `birds.follow` is:**
```js
function follow(renderer, p, t) {
  const k = Math.floor(t / DT + 1e-6);
  const key = simKey(p);                                  // seed + every sim slider + flock layout
  if (key !== simKeyNow || k < simStep) { renderer.compute(init); simStep = 0; simKeyNow = key; }
  for (let todo = k - simStep, chunk; todo > 0; todo -= chunk) {
    chunk = Math.min(todo, live ? 48 : 2000);             // live: the 0.5 ms budget; shot: watchdog-safe bursts
    s.step0.value = simStep; s.steps.value = chunk;
    renderer.compute(stepK);                              // own submit, so the uniform write above is ordered
    simStep += chunk;
  }
  s.alpha.value = t / DT - k; s.t.value = t;
  renderer.compute(prep);
}
```
In a shot (`measure()` in `bridge.js` calls `world.apply` then `world.follow`, then `capture`) there is no budget:
`live = false`, so `follow` replays everything before the capture's render. A live frame with `live = true` may be behind
real time for a few frames after a seek; that is the catch-up chunking. The harness's `fields.determinism()` stays
valid: same seed and `t` replay the same steps.

**Streaming flocks to the camera** (one open design point): flock slots are bound to the cells that today's blackbird code
hashes (500 m cells, about a quarter occupied within 2 km). A new cell entering range gets a free slot, `meta` and
`path` written from the CPU (one small upload), the slot is reset and caught up in `live` chunks, and its `span` stays 0
until `simStep` reaches the present. Because the anchor is closed-form the flock is already in the right place.

**Costs (all UNVERIFIED until M0):** live step 1 to 2 per rendered frame x 4 to 8 us = under 20 us; draw-prep 4k threads
about 5 us; draw 4k birds x 15 triangles under 0.1 ms; total under 0.15 ms against the 0.5 ms budget, with headroom to
grow to about 16k birds (see the table). Shot replay of 120 s: 30 to 60 ms in 4 dispatches.

**Milestones:**
1. **M0, measure first (about 1 hour, one throwaway script through the bridge):** (a) 1,000 empty `renderer.compute` calls
   (JS cost per call and submit); (b) the megakernel at N = 128 and 256, F = 8, 32, 128, S = 100 and 1,000, with
   timestamp queries (`renderer.resolveTimestampsAsync('compute')`); (c) `fields.status().features` and `limits` for
   `indirect-first-instance`, `maxComputeWorkgroupStorageSize`, `maxStorageBuffersInVertexStage`. Replace this note's
   estimates with the numbers.
2. **M1:** one flock, init + step + prep + second mesh, sliders on the panel. Exit: hash of G1-style shot equal twice and
   after a page reload at t = 0, 30, 120 s.
3. **M2:** F flocks, cell streaming, catch-up chunking, flock stats readback to the HUD.
4. **M3 (only if a single flock above 1,024 birds is wanted):** a grid with ordered cell lists (fix 1 above) and
   checkpoint replay.

## 4. Open questions

- **Max flock size we want.** D caps one flock at the workgroup size (256 by default, about 1,024 with the adapter's raised
  limit if shared memory allows: 1,024 x 32 B = 32 KiB, over the 16 KiB default, so `gpu.js` must have raised
  `maxComputeWorkgroupStorageSize`). The July blackbird flocks are 15 to 80 (`birds.js` l.147), so D fits; a starling
  murmuration of thousands would need option B and checkpointed replay. Lane 01 and the lead decide.
- **Ghost lanes versus fixed N per kind.** Flocks of 15 to 80 in a 128 workgroup waste lanes (still about 4 us per step, so
  cheap), and draw ghost instances (zero-area triangles, still 15 vertices each of vertex work). Alternative: three
  kernels at N = 32, 64, 128 with their own meshes. Measure before splitting.
- **Is `indirect-first-instance` granted on the 5070 Ti in the browser pane?** Decides per-flock indirect draws versus
  canola-style compaction.
- **Does the closed-form anchor stay close enough to the true flock centroid for 3D audio**, or do we read back the stats
  buffer for sound? (Offline `listen` can await; live audio needs a retarded, interpolated stream.)
- **What does the sim do with the camera?** Flush-on-approach makes the state depend on the camera path, which breaks
  "same seed and time, same pixels" unless the camera is also an input of the replay. Default: birds ignore the camera.
- **Live slider drags.** A drag changes `simKey`, so the sim resets and replays (60 ms for 120 s) on every change. Options:
  debounce to 100 ms; replay only the last W seconds (finite-memory shortcut) while dragging; or let live play continue
  from the current state (history-dependent) and make only shots reset. We recommend the last: live continues, shots
  reset, and the panel shows a "differs from a clean replay" marker.
- **Float32 at distance from the origin.** The sim runs in the flock frame (origin = cell center) to keep 32-bit
  precision; confirm `groundH` accepts world coordinates there (add `origin` before the call).
- **Pairing with the grass/wind lane:** a shared `windAt(x, z, t)` could add a drift term to the step; it must be a pure
  function of (position, step time) to keep replay pure.
- **GPU timestamp for the compute pass in the harness:** `fields.bench()` reports per-stage frame timings; confirm the
  `compute` group is included, else boids time is invisible to the budget pass.
